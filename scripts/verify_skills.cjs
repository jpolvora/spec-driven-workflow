#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const builtinModules = require('module').builtinModules;
const { validateEvals } = require('./validate_evals.cjs');

const ALLOWED_BUILTINS = new Set(builtinModules.map(m => m.replace(/^node:/, '')));
// Node 22.x exposes node:sqlite as a built-in without listing it in module.builtinModules.
ALLOWED_BUILTINS.add('node:sqlite');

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

function stripYamlComment(value) {
  const text = String(value == null ? '' : value);
  let quote = null;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (quote === '"' && ch === '\\') { i++; continue; }
      if (ch === quote) {
        if (quote === "'" && text[i + 1] === "'") { i++; continue; }
        quote = null;
      }
      continue;
    }
    if ((ch === '"' || ch === "'") && (i === 0 || /[\s:[,\-]/.test(text[i - 1]))) {
      quote = ch;
      continue;
    }
    if (ch === '#' && (i === 0 || /\s/.test(text[i - 1]))) {
      return text.slice(0, i);
    }
  }
  return text;
}

function hasUnclosedQuote(value) {
  // Only a scalar that starts with a quote can be an unclosed quoted
  // scalar; a mid-scalar apostrophe in a plain scalar stays literal.
  const text = String(value == null ? '' : value).trim();
  const quote = text[0];
  if (quote !== '"' && quote !== "'") return false;
  for (let i = 1; i < text.length; i++) {
    const ch = text[i];
    if (quote === '"' && ch === '\\') { i++; continue; }
    if (ch === quote) {
      if (quote === "'" && text[i + 1] === "'") { i++; continue; }
      return false;
    }
  }
  return true;
}

function parseFrontmatter(text) {
  const normalized = String(text || '').replace(/\r\n?/g, '\n');
  const match = normalized.match(/^---\s*\n([\s\S]*?)\n---\s*\n?/);
  if (!match) return null;
  const values = {};
  values.__blockScalars = {};
  values.__multiline = {};
  let currentList = null;
  let currentScalar = null;
  let lastListKey = null;
  let inMetadata = false;
  for (const line of match[1].split('\n')) {
    if (!line.trim() || !stripYamlComment(line).trim()) continue;
    const listItem = line.match(/^\s*-\s+(.+)$/) || line.match(/^\s*-\s*$/);
    if (listItem && currentList) {
      const rawItem = listItem[1] ? stripYamlComment(listItem[1]) : '';
      values[currentList].push(listItem[1] ? stripMatchingSurroundingQuotes(rawItem) : '');
      if (hasUnclosedQuote(rawItem)) values.__multiline[currentList] = true;
      currentScalar = null;
      lastListKey = currentList;
      continue;
    }
    const nested = line.match(/^\s+([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/);
    if (nested && inMetadata) {
      const nestedVal = stripMatchingSurroundingQuotes(stripYamlComment(nested[2]));
      if (!values.metadata || typeof values.metadata !== 'object') values.metadata = {};
      values.metadata[nested[1]] = nestedVal === 'true' ? true : nestedVal;
      currentScalar = null;
      lastListKey = null;
      continue;
    }
    // Indented non-list, non-metadata content after a scalar (or a list
    // item) is a YAML plain/quoted continuation, not a new key: flag the
    // owning key so callers can reject multiline scalars instead of
    // silently truncating them to the first line.
    if (/^\s+\S/.test(line) && (currentScalar || lastListKey)) {
      values.__multiline[currentScalar || lastListKey] = true;
      continue;
    }
    const item = line.match(/^([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/);
    if (!item) continue;
    currentScalar = null;
    lastListKey = null;
    const key = item[1];
    const rawVal = stripYamlComment(item[2]).trim();
    const val = stripMatchingSurroundingQuotes(rawVal);
    inMetadata = key === 'metadata';
    currentList = null;
    if (key === 'metadata') {
      const flow = rawVal.match(/\binternal\s*:\s*(true|false)\b/);
      values.metadata = flow ? { internal: flow[1] === 'true' } : {};
      continue;
    }
    if (/^[>|]/.test(rawVal)) {
      // Preserve the block-scalar indicator so callers can reject
      // multiline descriptions (folded/literal) on shipped skills.
      // The flag is captured from the raw (still-quoted) value, so a
      // quoted scalar such as ">-" is not misclassified as a block scalar.
      values.__blockScalars[key] = true;
      values[key] = rawVal;
    } else if (rawVal === '') {
      values[key] = [];
      currentList = key;
      if (key === 'metadata') values.metadata = {};
    } else if (Array.isArray(values[key]) || (rawVal.startsWith('[') && rawVal.endsWith(']'))) {
      const inner = rawVal.slice(1, -1).trim();
      values[key] = inner ? inner.split(',').map(part => stripMatchingSurroundingQuotes(stripYamlComment(part))) : [];
      currentScalar = key;
    } else {
      values[key] = val;
      currentScalar = key;
      if (hasUnclosedQuote(rawVal)) values.__multiline[key] = true;
    }
  }
  return values;
}

function hasInternalMetadata(fm) {
  return Boolean(fm && fm.metadata && (fm.metadata.internal === true || fm.metadata.internal === 'true'));
}

function readPackageJson(root) {
  const pkgPath = path.join(root, 'package.json');
  if (!fs.existsSync(pkgPath)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { parseError: 'package.json must contain a JSON object' };
    }
    return parsed;
  } catch (e) {
    return { parseError: e.message };
  }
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
    if (typeof fm.name !== 'string' || !fm.name.trim()) {
      errors.push({ skill: skillName, message: 'Broken frontmatter: missing required "name" in SKILL.md' });
    }
    if (typeof fm.description !== 'string' || !fm.description.trim()) {
      errors.push({ skill: skillName, message: 'Broken frontmatter: missing required "description" in SKILL.md' });
    }
    if (Object.prototype.hasOwnProperty.call(fm, 'version')) {
      errors.push({ skill: skillName, message: 'Hardcoded version: remove "version" from SKILL.md frontmatter; the product version is read from package.json' });
    }
    // Canonical frontmatter schema (00565 AC2) applies to every parsed
    // skill, regardless of filesystem shape (package.json/.sdw presence
    // must not fail open on a bare skills tree).
    if (typeof fm.name === 'string' && fm.name.trim() && fm.name.trim() !== skillName) {
      errors.push({ skill: skillName, message: 'Broken frontmatter: "name" "' + fm.name.trim() + '" does not match directory "' + skillName + '"' });
    }
    if (fm.__blockScalars && fm.__blockScalars.description) {
      errors.push({ skill: skillName, message: 'Broken frontmatter: "description" must be a single-line scalar, not a YAML block scalar (>, >-, |, |-)' });
    }
    for (const multilineKey of ['name', 'description', 'invocation_names']) {
      if (fm.__multiline && fm.__multiline[multilineKey]) {
        errors.push({ skill: skillName, message: 'Broken frontmatter: "' + multilineKey + '" must be a single-line scalar, not a multiline scalar' });
      }
    }
    const invocationNames = fm.invocation_names;
    if (!Array.isArray(invocationNames) || invocationNames.length === 0 || invocationNames.some(v => typeof v !== 'string' || !v.trim())) {
      errors.push({ skill: skillName, message: 'Broken frontmatter: missing or empty top-level "invocation_names" list in SKILL.md' });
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

  // Upstream package identity (00565 AC3): only a root whose package.json
  // is this product must carry complete identity metadata; minimal
  // fixtures with a different (or no) package name stay unaffected.
  const pkg = readPackageJson(root);
  if (pkg && pkg.parseError) {
    errors.push({ skill: 'package.json', message: 'Invalid package.json: ' + pkg.parseError });
  } else if (pkg && 'name' in pkg && (typeof pkg.name !== 'string' || !pkg.name.trim())) {
    errors.push({ skill: 'package.json', message: 'Missing package identity: "name" must be a non-empty string in package.json' });
  }
  if (pkg && pkg.name === 'spec-driven-workflow') {
    const nonEmptyString = v => typeof v === 'string' && v.trim().length > 0;
    const nonEmptyUrl = v => nonEmptyString(v) || Boolean(v && typeof v === 'object' && nonEmptyString(v.url));
    if (!nonEmptyString(pkg.author)) {
      errors.push({ skill: 'package.json', message: 'Missing package identity: "author" must be a non-empty string in package.json' });
    }
    if (!nonEmptyUrl(pkg.repository)) {
      errors.push({ skill: 'package.json', message: 'Missing package identity: "repository" (or repository.url) must be non-empty in package.json' });
    }
    if (!nonEmptyString(pkg.homepage)) {
      errors.push({ skill: 'package.json', message: 'Missing package identity: "homepage" must be a non-empty string in package.json' });
    }
    if (!nonEmptyUrl(pkg.bugs)) {
      errors.push({ skill: 'package.json', message: 'Missing package identity: "bugs" (or bugs.url) must be non-empty in package.json' });
    }
    if (!nonEmptyString(pkg.license)) {
      errors.push({ skill: 'package.json', message: 'Missing package identity: "license" must be a non-empty string in package.json' });
    }
    if (!Array.isArray(pkg.keywords) || pkg.keywords.length === 0 || pkg.keywords.some(k => !nonEmptyString(k))) {
      errors.push({ skill: 'package.json', message: 'Missing package identity: "keywords" must be a non-empty list in package.json' });
    }
  }

  // Internal skills (00565 INV1, from #564): when .agents/skills/ sits
  // alongside skills/, every non-duplicate entry must declare
  // metadata.internal: true (block or flow YAML) so it stays hidden from
  // default npx skills discovery. Duplicates of canonical skills are
  // already reported per-skill above and are skipped here.
  const agentsSkillsDir = path.join(root, '.agents', 'skills');
  if (fs.existsSync(agentsSkillsDir) && fs.statSync(agentsSkillsDir).isDirectory()) {
    const canonical = new Set(entries);
    const internalNames = fs.readdirSync(agentsSkillsDir, { withFileTypes: true })
      .filter(e => e.isDirectory())
      .map(e => e.name)
      .sort();
    for (const internalName of internalNames) {
      if (canonical.has(internalName)) continue;
      const internalMdPath = path.join(agentsSkillsDir, internalName, 'SKILL.md');
      if (!fs.existsSync(internalMdPath)) continue;
      const internalFm = parseFrontmatter(fs.readFileSync(internalMdPath, 'utf8'));
      if (!hasInternalMetadata(internalFm)) {
        errors.push({ skill: internalName, message: 'Internal skill missing metadata.internal: true in .agents/skills/' + internalName + '/SKILL.md; unflagged internal skills leak into default discovery' });
      }
    }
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
