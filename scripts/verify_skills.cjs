#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const builtinModules = require('module').builtinModules;
const { validateEvals } = require('./validate_evals.cjs');

const ALLOWED_BUILTINS = new Set(builtinModules.map(m => m.replace(/^node:/, '')));

function findProjectRoot(startDir) {
  let curr = path.resolve(startDir || process.cwd());
  while (true) {
    if (fs.existsSync(path.join(curr, 'skills')) && fs.existsSync(path.join(curr, 'package.json'))) {
      return curr;
    }
    if (fs.existsSync(path.join(curr, 'skills')) && fs.existsSync(path.join(curr, '.sdw'))) {
      return curr;
    }
    const parent = path.dirname(curr);
    if (parent === curr) break;
    curr = parent;
  }
  return path.resolve(startDir || process.cwd());
}

function stripMatchingSurroundingQuotes(value) {
  const trimmed = String(value == null ? '' : value).trim();
  if (trimmed.length >= 2) {
    const first = trimmed[0];
    const last = trimmed[trimmed.length - 1];
    if ((first === '"' || first === "'") && first === last) {
      return trimmed.slice(1, -1);
    }
  }
  return trimmed;
}

function parseFrontmatter(text) {
  const normalized = String(text || '').replace(/\r\n?/g, '\n');
  const match = normalized.match(/^---\s*\n([\s\S]*?)\n---\s*\n?/);
  if (!match) return null;
  const values = {};
  for (const line of match[1].split('\n')) {
    const item = line.trim().match(/^([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/);
    if (item) {
      let val = stripMatchingSurroundingQuotes(item[2]);
      values[item[1]] = val;
    }
  }
  return values;
}

function extractReferences(content, dirName, skillName) {
  const refs = new Set();
  const re = new RegExp('(?:skills\\/([A-Za-z0-9_-]+)\\/)?' + dirName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\/([^\\s\\)\\]\\}\'"`]+)', 'g');
  let m;
  while ((m = re.exec(content)) !== null) {
    const matchedSkill = m[1];
    if (matchedSkill && skillName && matchedSkill !== skillName) {
      continue;
    }
    let ref = m[2].replace(/[.,;:]+$/, '');
    ref = ref.split('#')[0].split('?')[0];
    if (ref) refs.add(ref);
  }
  return [...refs];
}

function scanRequires(jsCode) {
  const reqs = [];
  const re = /require\(\s*['"]([^'"]+)['"]\s*\)/g;
  let m;
  while ((m = re.exec(jsCode)) !== null) {
    reqs.push(m[1]);
  }
  const impRe = /import\s+(?:[^'"]+\s+from\s+)?['"]([^'"]+)['"]/g;
  while ((m = impRe.exec(jsCode)) !== null) {
    reqs.push(m[1]);
  }
  return reqs;
}

function verifySkills(options = {}) {
  const root = path.resolve(options.root || findProjectRoot(process.cwd()));
  const skillsDir = path.join(root, 'skills');
  const errors = [];
  const skills = [];

  if (!fs.existsSync(skillsDir) || !fs.statSync(skillsDir).isDirectory()) {
    return {
      ok: false,
      root: root.replace(/\\/g, '/'),
      skillsChecked: 0,
      skills: [],
      evals: { files: 0, skills: 0 },
      errors: [{ skill: '(skills)', message: 'skills/ directory not found' }]
    };
  }

  const entries = fs.readdirSync(skillsDir, { withFileTypes: true })
    .filter(e => e.isDirectory())
    .map(e => e.name)
    .sort();

  if (entries.length === 0) {
    return {
      ok: false,
      root: root.replace(/\\/g, '/'),
      skillsChecked: 0,
      skills: [],
      evals: { files: 0, skills: 0 },
      errors: [{ skill: '(skills)', message: 'no distributable skills found under skills/' }]
    };
  }

  for (const skillName of entries) {
    const skillDir = path.join(skillsDir, skillName);
    const skillRel = 'skills/' + skillName;
    const info = { name: skillName, lineCount: 0, references: 0, scripts: 0 };
    const skillMdPath = path.join(skillDir, 'SKILL.md');

    if (!fs.existsSync(skillMdPath)) {
      errors.push({ skill: skillName, message: 'Missing Tier 1 entrypoint: ' + skillRel + '/SKILL.md' });
      continue;
    }

    const content = fs.readFileSync(skillMdPath, 'utf8');
    const lines = content.split(/\r?\n/);
    info.lineCount = lines.length;

    const fm = parseFrontmatter(content);
    if (!fm) {
      errors.push({ skill: skillName, message: 'Broken frontmatter: missing or invalid YAML frontmatter in SKILL.md' });
      continue;
    }
    if (!fm.name || !String(fm.name).trim()) {
      errors.push({ skill: skillName, message: 'Broken frontmatter: missing required "name" in SKILL.md' });
    }
    if (!fm.description || !String(fm.description).trim()) {
      errors.push({ skill: skillName, message: 'Broken frontmatter: missing required "description" in SKILL.md' });
    }
    if (fm.version) {
      errors.push({ skill: skillName, message: 'Hardcoded version: remove "version" from SKILL.md frontmatter; the product version is read from package.json' });
    }
    if (!/read\s+`version`\s+from\s+`package\.json`/i.test(content)) {
      errors.push({ skill: skillName, message: 'Missing version directive: SKILL.md must tell the LLM to read `version` from `package.json` and render `v<version>`' });
    }

    if (!/>\s*When this skill is loaded,\s*output/i.test(content)) {
      errors.push({ skill: skillName, message: 'Tier 1 violation: missing announcement header (> When this skill is loaded, output "... loaded.")' });
    }

    // Tier 1 line limit (sdw-rules: 80 : 150 for every other skill).
    const maxLines = skillName === 'sdw-rules' ? 80 : 150;
    if (lines.length > maxLines) {
      errors.push({ skill: skillName, message: 'Tier 1 violation: SKILL.md exceeds ' + maxLines + ' lines (' + lines.length + ' lines)' });
    }

    const localDupPath = path.join(root, '.agents', 'skills', skillName, 'SKILL.md');
    if (fs.existsSync(localDupPath)) {
      errors.push({ skill: skillName, message: 'Duplicate local skill: remove .agents/skills/' + skillName + '/SKILL.md; skills/' + skillName + ' is the canonical source' });
    }

    const refsDir = path.join(skillDir, 'references');
    if (!fs.existsSync(refsDir) || !fs.statSync(refsDir).isDirectory()) {
      errors.push({ skill: skillName, message: 'Tier 2 violation: missing references/ directory in ' + skillRel });
    } else {
      const refFiles = extractReferences(content, 'references', skillName);
      for (const ref of refFiles) {
        const refPath = path.join(refsDir, ref);
        if (!fs.existsSync(refPath)) {
          errors.push({ skill: skillName, message: 'Tier 2 violation: referenced file missing: ' + skillRel + '/references/' + ref });
        }
      }
      info.references = refFiles.length;
    }

    const scriptsDir = path.join(skillDir, 'scripts');
    if (!fs.existsSync(scriptsDir) || !fs.statSync(scriptsDir).isDirectory()) {
      errors.push({ skill: skillName, message: 'Tier 3 violation: missing scripts/ directory in ' + skillRel });
    } else {
      const scriptRefs = extractReferences(content, 'scripts', skillName).filter(f => f.endsWith('.cjs'));
      for (const ref of scriptRefs) {
        const refPath = path.join(scriptsDir, ref);
        if (!fs.existsSync(refPath)) {
          errors.push({ skill: skillName, message: 'Tier 3 violation: referenced script missing: ' + skillRel + '/scripts/' + ref });
        }
      }
      const onDiskScripts = fs.readdirSync(scriptsDir).filter(f => f.endsWith('.cjs'));
      info.scripts = onDiskScripts.length;
      for (const scriptFile of onDiskScripts) {
        const code = fs.readFileSync(path.join(scriptsDir, scriptFile), 'utf8');
        const reqs = scanRequires(code);
        for (const req of reqs) {
          if (req.startsWith('.') || req.startsWith('/') || req.startsWith('node:')) {
            const bare = req.replace(/^node:/, '');
            if (req.startsWith('.') || req.startsWith('/')) continue;
            if (ALLOWED_BUILTINS.has(bare) || ALLOWED_BUILTINS.has(req)) continue;
          }
          const bare = req.replace(/^node:/, '').split('/')[0];
          if (!ALLOWED_BUILTINS.has(bare) && !ALLOWED_BUILTINS.has(req)) {
            errors.push({ skill: skillName, message: 'Zero-dependency violation: external module "' + req + '" required by ' + skillRel + '/scripts/' + scriptFile });
          }
        }
      }
    }

    skills.push(info);
  }

  // Eval validation is part of packaging verification: exported callers and the
  // CLI must fail on the same gate, so it runs here rather than only in main().
  const evalResult = validateEvals({ root });
  for (const message of evalResult.errors) {
    errors.push({ skill: 'evals', message });
  }

  return {
    ok: errors.length === 0,
    root: root.replace(/\\/g, '/'),
    skillsChecked: skills.length + errors.filter(e => e.skill !== 'evals' && !skills.find(s => s.name === e.skill)).length,
    skills,
    evals: { files: evalResult.files, skills: evalResult.skills },
    errors
  };
}

function printUsage() {
  console.log('Usage: node scripts/verify_skills.cjs [verify] [--verify] [--root <dir>] [--json]');
  console.log('');
  console.log('Deterministic packaging verification for npx skills (vercel-labs/skills) compatibility.');
  console.log('Validates three-tier architecture (SKILL.md / references/ / scripts/) with zero external deps.');
}

function main() {
  const argv = process.argv.slice(2);
  let root = null;
  let json = false;
  let showHelp = false;
  let subcommand = null;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--json') json = true;
    else if (arg === '--help' || arg === '-h') showHelp = true;
    else if (arg === '--root') root = argv[++i];
    else if (arg.startsWith('--root=')) root = arg.slice(7);
    else if (arg === '--verify' || arg === 'verify') subcommand = 'verify';
    else if (!arg.startsWith('-') && !subcommand) subcommand = arg;
    else {
      console.error('Unknown argument: ' + arg);
      process.exit(1);
    }
  }

  if (showHelp) {
    printUsage();
    process.exit(0);
  }

  if (subcommand && subcommand !== 'verify') {
    console.error('Unknown subcommand: "' + subcommand + '". Did you mean "verify"?');
    process.exit(1);
  }

  const result = verifySkills({ root });

  if (json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log('[verify_skills] Audited ' + result.skillsChecked + ' skill(s) under skills/:');
    for (const s of result.skills) {
      console.log('  + ' + s.name + ' (SKILL.md: ' + s.lineCount + ' lines, refs: ' + s.references + ', scripts: ' + s.scripts + ')');
    }
    if (result.evals) {
      console.log('[verify_skills] eval validation: ' + result.evals.files + ' eval files across ' + result.evals.skills + ' skills');
    }
    if (result.ok) {
      console.log('[verify_skills] PASS: all skills adhere to the three-tier architecture with zero external dependencies.');
    } else {
      for (const e of result.errors) {
        console.error('[verify_skills] ERROR [' + e.skill + ']: ' + e.message);
      }
      console.error('[verify_skills] FAIL: ' + result.errors.length + ' violation(s) found.');
    }
  }

  process.exit(result.ok ? 0 : 1);
}

if (require.main === module) {
  main();
}

module.exports = {
  verifySkills,
  findProjectRoot,
  parseFrontmatter
};
