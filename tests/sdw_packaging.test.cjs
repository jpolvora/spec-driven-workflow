'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync, execFileSync, spawnSync } = require('child_process');

const verifyModule = require('../scripts/verify_skills.cjs');

const ROOT = path.resolve(__dirname, '..');
const SKILLS_DIR = path.join(ROOT, 'skills');
const VERIFY_SCRIPT = path.join(ROOT, 'scripts', 'verify_skills.cjs');

// --- 00087 AC1-AC2 fixtures: a packaging gate that includes eval validation ---

function compliantEvals(skillName) {
  return {
    skill_name: skillName,
    evals: [
      {
        id: 1,
        prompt: `Run ${skillName} through its primary flow.`,
        expected_output: 'The primary flow completes and reports its gate.',
        assertions: ['Loads the skill', 'Runs the gate', 'Reports the outcome']
      },
      {
        id: 2,
        prompt: `Ask ${skillName} to hold the request and report the deferral.`,
        expected_output: 'The request is held and the deferral is reported.',
        assertions: ['Holds the request', 'Reports the deferral', 'Leaves the request unprocessed']
      }
    ]
  };
}

function addSkill(root, name, options = {}) {
  const dir = path.join(root, 'skills', name);
  fs.mkdirSync(path.join(dir, 'references'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
  const lines = [
    '---',
    `name: ${name}`,
    'description: fixture skill',
    'invocation_names:',
    `  - ${name}`,
    '---',
    `# ${name}`,
    '',
    `> When this skill is loaded, output "${name} loaded."`,
    '> Version: read `version` from `package.json` and render it as `v<version>`.',
    ''
  ];
  fs.writeFileSync(path.join(dir, 'SKILL.md'), lines.join('\n'), 'utf8');
  if (options.writeEvals) {
    fs.mkdirSync(path.join(dir, 'evals'), { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'evals', 'evals.json'),
      `${JSON.stringify(compliantEvals(name), null, 2)}\n`,
      'utf8'
    );
  }
  return dir;
}

function verifyFixture(skills) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-pack-evals-'));
  for (const spec of skills) addSkill(root, spec.name, spec);
  return root;
}

function errorText(result) {
  return (result.errors || [])
    .map(e => (typeof e === 'string' ? e : `${e.skill}: ${e.message}`))
    .join('\n');
}

const DOCTOR_SCRIPT = path.join(ROOT, 'skills', 'sdw-doctor', 'scripts', 'sdw_doctor.cjs');
const MATRIX_DOC = path.join(ROOT, 'skills', 'sdw-rules', 'references', 'skill_source_of_truth.md');
const RULES_SCRIPT = path.join(ROOT, 'skills', 'sdw-rules', 'scripts', 'sdw_rules.cjs');
const AUDIT_SCRIPT = path.join(ROOT, 'skills', 'sdw-run', 'scripts', 'conformance_tests.cjs');
const README_DOC = path.join(ROOT, 'README.md');

function cleanEnv() {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return env;
}

function nodeCliStatus(script, args = [], cwd = ROOT) {
  try {
    execFileSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8', stdio: 'pipe', env: cleanEnv() });
    return { status: 0, output: '' };
  } catch (err) {
    return { status: err.status, output: `${err.stdout || ''}${err.stderr || ''}` };
  }
}

function auditCorpus(root) {
  const res = spawnSync(process.execPath, [AUDIT_SCRIPT, 'audit', '--check', '--root', root], {
    encoding: 'utf8',
    env: cleanEnv()
  });
  return { status: res.status, report: JSON.parse(res.stdout) };
}

// Offline mirror of `npx --yes skills add . --list` (vercel-labs/skills):
// scans skills/ and .agents/skills/, excluding entries whose frontmatter
// declares `metadata.internal: true` unless INSTALL_INTERNAL_SKILLS=1.
// Mirrors listDiscoverableSkills00500 in tests/sdw_config.test.cjs.
function discoverSkills(root, includeInternal = false) {
  const found = new Set();
  for (const base of [path.join(root, 'skills'), path.join(root, '.agents', 'skills')]) {
    if (!fs.existsSync(base)) continue;
    for (const entry of fs.readdirSync(base, { withFileTypes: true }).filter(e => e.isDirectory())) {
      const md = path.join(base, entry.name, 'SKILL.md');
      if (!fs.existsSync(md)) continue;
      const fm = verifyModule.parseFrontmatter(fs.readFileSync(md, 'utf8'));
      const isInternal = Boolean(fm && fm.metadata
        && (fm.metadata.internal === true || fm.metadata.internal === 'true'));
      if (includeInternal || !isInternal) found.add(entry.name);
    }
  }
  return [...found].sort();
}

function verifyCliStatus(root) {
  try {
    execSync(`node "${VERIFY_SCRIPT}" --root "${root}"`, { encoding: 'utf8', stdio: 'pipe' });
    return 0;
  } catch (err) {
    return err.status;
  }
}

function doctorCli(root) {
  const parseFindings = stdout => {
    try {
      return JSON.parse(stdout || '{}').findings || [];
    } catch (e) {
      return [];
    }
  };
  try {
    const stdout = execSync(`node "${DOCTOR_SCRIPT}" check --root "${root}" --home "${root}" --json`, { encoding: 'utf8', stdio: 'pipe' });
    return { status: 0, output: stdout, findings: parseFindings(stdout) };
  } catch (err) {
    return {
      status: err.status,
      output: `${err.stdout || ''}${err.stderr || ''}`,
      findings: parseFindings(err.stdout)
    };
  }
}

function frontmatterFixture(mutate, options = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-pack-front-'));
  try {
    fs.mkdirSync(path.join(root, 'scripts'), { recursive: true });
    fs.writeFileSync(path.join(root, 'scripts', 'verify_skills.cjs'), '', 'utf8');
    const pkg = options.packageJson === undefined ? {} : options.packageJson;
    fs.writeFileSync(path.join(root, 'package.json'), `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');
    const skillName = options.skillName || 'alpha-skill';
    const dir = addSkill(root, skillName, { writeEvals: true });
    const skillMd = path.join(dir, 'SKILL.md');
    let content = fs.readFileSync(skillMd, 'utf8');
    if (mutate) content = mutate(content, { root, dir, skillName });
    fs.writeFileSync(skillMd, content, 'utf8');
    return root;
  } catch (err) {
    fs.rmSync(root, { recursive: true, force: true });
    throw err;
  }
}

function liveSkillsFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-pack-doctor-'));
  try {
    fs.cpSync(SKILLS_DIR, path.join(root, 'skills'), { recursive: true });
    fs.mkdirSync(path.join(root, 'scripts'), { recursive: true });
    fs.writeFileSync(path.join(root, 'scripts', 'verify_skills.cjs'), '', 'utf8');
    fs.writeFileSync(path.join(root, 'package.json'), '{}', 'utf8');
    return root;
  } catch (err) {
    fs.rmSync(root, { recursive: true, force: true });
    throw err;
  }
}

function replaceFrontmatterLine(content, key, replacement) {
  const lines = content.split('\n');
  const idx = lines.findIndex(line => line.startsWith(`${key}:`));
  assert.notEqual(idx, -1, `fixture frontmatter has ${key}`);
  lines.splice(idx, 1, ...replacement);
  return lines.join('\n');
}

test('AC1: distributable skills organized under skills/ with valid frontmatter', () => {
  assert.ok(fs.existsSync(SKILLS_DIR), 'skills/ directory exists');
  const entries = fs.readdirSync(SKILLS_DIR, { withFileTypes: true }).filter(e => e.isDirectory());
  assert.ok(entries.length >= 4, 'at least canonical skills present');
  for (const entry of entries) {
    const mdPath = path.join(SKILLS_DIR, entry.name, 'SKILL.md');
    assert.ok(fs.existsSync(mdPath), `SKILL.md exists for ${entry.name}`);
    const content = fs.readFileSync(mdPath, 'utf8');
    const fm = verifyModule.parseFrontmatter(content);
    assert.ok(fm, `${entry.name}: frontmatter parses`);
    assert.ok(fm.name && String(fm.name).trim(), `${entry.name}: frontmatter has name`);
    assert.ok(fm.description && String(fm.description).trim(), `${entry.name}: frontmatter has description`);
    assert.equal(fm.version, undefined, `${entry.name}: frontmatter must not hardcode a version`);
    assert.match(content, /read `version` from `package\.json`/i, `${entry.name}: SKILL.md must reference the package.json version`);
  }
});

test('AC2 & AC3: npx skills discovery layout (flat skills/<name>/SKILL.md, --skill filtering)', () => {
  const entries = fs.readdirSync(SKILLS_DIR, { withFileTypes: true }).filter(e => e.isDirectory());
  for (const entry of entries) {
    assert.ok(fs.existsSync(path.join(SKILLS_DIR, entry.name, 'SKILL.md')), `flat layout for ${entry.name}`);
  }
  const result = verifyModule.verifySkills({ root: ROOT });
  assert.equal(result.ok, true);
  const names = result.skills.map(s => s.name).sort();
  assert.ok(names.includes('sdw-router'), 'sdw-router discoverable');
  assert.ok(names.includes('sdw-spec'), 'sdw-spec discoverable');
  const single = result.skills.find(s => s.name === 'sdw-router');
  assert.ok(single, 'targeted --skill sdw-router resolves to single folder');
});

test('AC4: deterministic packaging verification script with zero external deps', () => {
  assert.ok(fs.existsSync(VERIFY_SCRIPT), 'scripts/verify_skills.cjs exists');
  const code = fs.readFileSync(VERIFY_SCRIPT, 'utf8');
  assert.ok(code.includes("'use strict'"), 'CommonJS strict mode');
  const reqs = [...code.matchAll(/require\(['"]([^'"]+)['"]\)/g)].map(m => m[1]);
  const builtins = new Set(require('module').builtinModules.map(m => m.replace(/^node:/, '')));
  for (const req of reqs) {
    if (req.startsWith('.') || req.startsWith('/')) continue;
    const bare = req.replace(/^node:/, '').split('/')[0];
    assert.ok(builtins.has(bare) || builtins.has(req), `only Node stdlib required, found "${req}"`);
  }
  assert.ok(!code.includes('axios') && !code.includes('express'), 'no external runtime deps');
});

test('AC5: verify flag validates three-tier architecture', () => {
  const out = execSync(`node "${VERIFY_SCRIPT}" verify`, { encoding: 'utf8' });
  assert.ok(out.includes('PASS'), 'verify subcommand passes');
  const out2 = execSync(`node "${VERIFY_SCRIPT}" --verify`, { encoding: 'utf8' });
  assert.ok(out2.includes('PASS'), '--verify flag passes');
  const result = verifyModule.verifySkills({ root: ROOT });
  assert.equal(result.ok, true);
  for (const s of result.skills) {
    const limit = s.name === 'sdw-rules' ? 80 : 150;
    assert.ok(s.lineCount <= limit, `${s.name} Tier 1 line budget <= ${limit} (got ${s.lineCount})`);
    const content = fs.readFileSync(path.join(SKILLS_DIR, s.name, 'SKILL.md'), 'utf8');
    assert.ok(/>\s*When this skill is loaded,\s*output/i.test(content), `${s.name} has announcement header`);
    assert.ok(fs.existsSync(path.join(SKILLS_DIR, s.name, 'references')), `${s.name} has references/`);
    assert.ok(fs.existsSync(path.join(SKILLS_DIR, s.name, 'scripts')), `${s.name} has scripts/`);
  }

  const verifyFixtureLines = (name, lineCount) => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-pack-lines-'));
    try {
      const dir = path.join(tmp, 'skills', name);
      fs.mkdirSync(path.join(dir, 'references'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'evals'), { recursive: true });
      const lines = [
        '---',
        `name: ${name}`,
        'description: line budget fixture',
        'invocation_names:',
        `  - ${name}`,
        '---',
        `# ${name}`,
        '> Version: read `version` from `package.json` and render it as `v<version>`.',
        `> When this skill is loaded, output "${name} loaded."`
      ];
      while (lines.length < lineCount) lines.push(`Line ${lines.length}`);
      fs.writeFileSync(path.join(dir, 'SKILL.md'), lines.join('\n'), 'utf8');
      fs.writeFileSync(path.join(dir, 'evals', 'evals.json'), `${JSON.stringify(compliantEvals(name), null, 2)}\n`, 'utf8');
      return verifyModule.verifySkills({ root: tmp });
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  };

  const pass121 = verifyFixtureLines('normal-skill', 121);
  assert.equal(pass121.ok, true, `a 121-line non-sdw-rules skill passes verifySkills: ${errorText(pass121)}`);

  const fail151 = verifyFixtureLines('bloated-skill', 151);
  assert.equal(fail151.ok, false, 'a 151-line non-sdw-rules skill fails verifySkills');
  assert.ok(errorText(fail151).includes('150 lines'), `error names the 150-line budget: ${errorText(fail151)}`);

  const failRules81 = verifyFixtureLines('sdw-rules', 81);
  assert.equal(failRules81.ok, false, 'an 81-line sdw-rules skill fails verifySkills');
  assert.ok(errorText(failRules81).includes('80 lines'), `error names the 80-line sdw-rules cap: ${errorText(failRules81)}`);
});

test('AC6: missing SKILL.md aborts with exit 1', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-pack-missing-'));
  try {
    fs.mkdirSync(path.join(tmp, 'skills', 'broken-skill'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'package.json'), '{}', 'utf8');
    const result = verifyModule.verifySkills({ root: tmp });
    assert.equal(result.ok, false, 'fails closed on missing SKILL.md');
    assert.ok(result.errors.some(e => e.skill === 'broken-skill'), 'reports broken skill');
    let code = 0;
    try {
      execSync(`node "${VERIFY_SCRIPT}" --root "${tmp}"`, { encoding: 'utf8', stdio: 'pipe' });
    } catch (err) {
      code = err.status;
    }
    assert.equal(code, 1, 'CLI exits 1 on missing file');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('AC6: broken frontmatter aborts with exit 1', async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-pack-front-'));
  try {
    const dir = path.join(tmp, 'skills', 'bad-skill');
    fs.mkdirSync(path.join(dir, 'references'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'SKILL.md'), '---\nname: \ndescription: \n---\n# Bad\n', 'utf8');
    fs.writeFileSync(path.join(tmp, 'package.json'), '{}', 'utf8');
    const result = verifyModule.verifySkills({ root: tmp });
    assert.equal(result.ok, false, 'fails closed on broken frontmatter');
    let code = 0;
    try {
      execSync(`node "${VERIFY_SCRIPT}" --root "${tmp}"`, { encoding: 'utf8', stdio: 'pipe' });
    } catch (err) {
      code = err.status;
    }
    assert.equal(code, 1, 'CLI exits 1 on broken frontmatter');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  await t.test('frontmatter and package metadata conformance matrix', () => {
    const doc = fs.readFileSync(MATRIX_DOC, 'utf8');
    const skillNames = fs.readdirSync(SKILLS_DIR, { withFileTypes: true })
      .filter(e => e.isDirectory() && fs.existsSync(path.join(SKILLS_DIR, e.name, 'SKILL.md')))
      .map(e => e.name)
      .sort();
    assert.equal(skillNames.length, 20, '20 canonical shipped skills present');
    for (const name of skillNames) {
      assert.ok(doc.includes(name), `conformance matrix mentions ${name}`);
    }
    for (const pathToken of [
      '.agents/skills/sdw-release/SKILL.md',
      '.agents/skills/ws-memo/SKILL.md',
      'package.json',
      'skills-lock.json'
    ]) {
      assert.ok(doc.includes(pathToken), `conformance matrix covers ${pathToken}`);
    }
    for (const field of [
      'name', 'description', 'invocation_names', 'metadata', 'license',
      'compatibility', 'allowed-tools', 'version', 'author', 'repository',
      'homepage', 'bugs', 'keywords', 'files', 'skills'
    ]) {
      assert.ok(doc.includes(field), `conformance matrix covers field ${field}`);
    }
    assert.match(doc, /\bpresent\b/i, 'matrix records present dispositions');
    assert.match(doc, /\bfixed\b/i, 'matrix records fixed dispositions');
    assert.match(doc, /intentional/i, 'matrix records intentional exceptions');
    // CR-004 (round 2): sdw-spec carries 8 invocation_names, so the matrix
    // range is 1-8 entries, not 1-7.
    assert.match(doc, /Top-level list \(1-8 entries\)/, 'matrix records the 1-8 invocation_names range');
    assert.doesNotMatch(doc, /Top-level list \(1-7 entries\)/, 'matrix must not claim a 1-7 invocation_names range');
    const specFm = verifyModule.parseFrontmatter(fs.readFileSync(path.join(SKILLS_DIR, 'sdw-spec', 'SKILL.md'), 'utf8'));
    assert.equal(specFm.invocation_names.length, 8, 'sdw-spec carries 8 invocation_names entries');
  });

  await t.test('live package.json declares complete identity metadata', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    assert.equal(pkg.name, 'spec-driven-workflow');
    assert.ok(String(pkg.author || '').trim(), 'author is non-empty');
    const nonEmpty = value => typeof value === 'string'
      ? value.trim().length > 0
      : Boolean(value && typeof value.url === 'string' && value.url.trim());
    assert.ok(nonEmpty(pkg.repository), 'repository is non-empty');
    assert.ok(nonEmpty(pkg.homepage), 'homepage is non-empty');
    assert.ok(nonEmpty(pkg.bugs), 'bugs is non-empty');
    assert.ok(String(pkg.license || '').trim(), 'license is non-empty');
    assert.ok(Array.isArray(pkg.keywords) && pkg.keywords.length > 0
      && pkg.keywords.every(k => String(k || '').trim()), 'keywords is a non-empty list');
    assert.equal(Object.keys(pkg.dependencies || {}).length, 0, 'zero runtime dependencies');
    assert.equal(pkg.files, undefined, 'files is intentionally omitted');
    assert.equal(pkg.skills, undefined, 'skills is intentionally omitted');
  });

  await t.test('shipped skills declare canonical frontmatter for downstream consumers', () => {
    const doctorParser = require(DOCTOR_SCRIPT).parseFrontmatter;
    const entries = fs.readdirSync(SKILLS_DIR, { withFileTypes: true })
      .filter(e => e.isDirectory())
      .map(e => e.name)
      .sort();
    assert.equal(entries.length, 20, '20 shipped skills');
    for (const name of entries) {
      const content = fs.readFileSync(path.join(SKILLS_DIR, name, 'SKILL.md'), 'utf8');
      const fm = doctorParser(content);
      assert.ok(fm, `${name}: frontmatter parses`);
      assert.equal(fm.name, name, `${name}: name matches directory`);
      const description = String(fm.description || '');
      assert.equal(description, description.split('\n')[0], `${name}: description is single-line scalar`);
      assert.ok(!(fm.__multiline && fm.__multiline.description), `${name}: description has no multiline continuation`);
      assert.doesNotMatch(description, /^[>|][0-9+-]*(?:\s+#.*)?$/, `${name}: description is not a YAML block scalar`);
      assert.ok(Array.isArray(fm.invocation_names) && fm.invocation_names.length > 0,
        `${name}: top-level invocation_names list is non-empty`);
      assert.equal(fm.version, undefined, `${name}: no hardcoded version`);
    }
  });

  await t.test('verifySkills exits 1 on noncanonical shipped-skill frontmatter', () => {
    const cases = [
      ['missing invocation_names', c => c.replace(/^invocation_names:\n(?:  - .+\n)+/m, '')],
      ['empty invocation_names', c => c.replace(/^invocation_names:\n(?:  - .+\n)+/m, 'invocation_names:\n')],
      ['mismatched name', c => replaceFrontmatterLine(c, 'name', ['name: wrong-skill'])],
      ['folded multiline description', c => replaceFrontmatterLine(c, 'description', ['description: >-', '  Folded multiline fixture description.'])],
      ['literal multiline description', c => replaceFrontmatterLine(c, 'description', ['description: |', '  Literal multiline fixture description.'])],
      ['empty flow invocation_names', c => c.replace(/^invocation_names:\n(?:  - .+\n)+/m, 'invocation_names: []\n')],
      ['quoted-empty invocation_names item', c => c.replace(/^invocation_names:\n(?:  - .+\n)+/m, 'invocation_names:\n  - ""\n')],
      ['bare-dash invocation_names item', c => c.replace(/^invocation_names:\n(?:  - .+\n)+/m, 'invocation_names:\n  -\n')],
      ['scalar invocation_names', c => c.replace(/^invocation_names:\n(?:  - .+\n)+/m, 'invocation_names: alpha-skill\n')],
      ['indented literal description', c => replaceFrontmatterLine(c, 'description', ['description: |2', '  Indented literal fixture description.'])],
      ['commented folded description', c => replaceFrontmatterLine(c, 'description', ['description: >- # folded', '  Folded multiline fixture description.'])],
      ['flow-list name', c => replaceFrontmatterLine(c, 'name', ['name: [alpha-skill]'])],
      ['block-list name', c => replaceFrontmatterLine(c, 'name', ['name:', '  - alpha-skill'])],
      ['flow-list description', c => replaceFrontmatterLine(c, 'description', ['description: [fixture skill]'])],
      ['block-list description', c => replaceFrontmatterLine(c, 'description', ['description:', '  - fixture skill'])],
      ['quoted-empty description', c => replaceFrontmatterLine(c, 'description', ['description: ""'])],
      ['block-like description with trailing text', c => replaceFrontmatterLine(c, 'description', ['description: >- trailing junk', '  Folded multiline fixture description.'])],
      ['plain multiline description', c => replaceFrontmatterLine(c, 'description', ['description: first line', '  second line'])],
      ['double-quoted multiline description', c => replaceFrontmatterLine(c, 'description', ['description: "first line', '  second line"'])],
      ['single-quoted multiline description', c => replaceFrontmatterLine(c, 'description', ["description: 'first line", "  second line'"])],
      ['plain multiline name', c => replaceFrontmatterLine(c, 'name', ['name: alpha-skill', '  continued'])],
      ['invocation_names item continuation', c => c.replace(/^  - alpha-skill\n/m, '  - alpha-skill\n    continued\n')],
      ['hardcoded version', c => replaceFrontmatterLine(c, 'description', ['description: fixture skill', 'version: 9.9.9'])]
    ];
    for (const [label, mutate] of cases) {
      const root = frontmatterFixture(mutate);
      try {
        const result = verifyModule.verifySkills({ root });
        assert.equal(result.ok, false, `verifySkills fails closed on ${label}: ${errorText(result)}`);
        assert.equal(verifyCliStatus(root), 1, `verify_skills.cjs exits 1 on ${label}`);
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }
    // CR-002 (round 2): a quoted YAML scalar that merely looks like a block
    // indicator is a valid single-line scalar and must pass; the unquoted
    // forms above still fail.
    for (const [label, mutate] of [
      ['double-quoted block-like description', c => replaceFrontmatterLine(c, 'description', ['description: ">-"'])],
      ['single-quoted block-like description', c => replaceFrontmatterLine(c, 'description', ["description: '|-'"])]
    ]) {
      const root = frontmatterFixture(mutate);
      try {
        const result = verifyModule.verifySkills({ root });
        assert.equal(result.ok, true, `verifySkills accepts ${label}: ${errorText(result)}`);
        assert.equal(verifyCliStatus(root), 0, `verify_skills.cjs exits 0 on ${label}`);
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }
  });

  await t.test('sdw-doctor check exits 1 on multiline description and missing invocation_names', () => {
    const cases = [
      ['missing invocation_names', c => c.replace(/^invocation_names:\n(?:  - .+\n)+/m, ''), 'skill-frontmatter-key'],
      ['folded multiline description', c => replaceFrontmatterLine(c, 'description', ['description: >-', '  Folded multiline fixture description.']), 'skill-frontmatter-key'],
      ['literal multiline description', c => replaceFrontmatterLine(c, 'description', ['description: |', '  Literal multiline fixture description.']), 'skill-frontmatter-key'],
      ['indented literal description', c => replaceFrontmatterLine(c, 'description', ['description: |2', '  Indented literal fixture description.']), 'skill-frontmatter-key'],
      ['commented folded description', c => replaceFrontmatterLine(c, 'description', ['description: >- # folded', '  Folded multiline fixture description.']), 'skill-frontmatter-key'],
      ['hardcoded version', c => replaceFrontmatterLine(c, 'description', ['description: fixture skill', 'version: 9.9.9']), 'skill-frontmatter-key'],
      ['empty flow invocation_names', c => c.replace(/^invocation_names:\n(?:  - .+\n)+/m, 'invocation_names: []\n'), 'skill-frontmatter-key'],
      ['quoted-empty invocation_names item', c => c.replace(/^invocation_names:\n(?:  - .+\n)+/m, 'invocation_names:\n  - ""\n'), 'skill-frontmatter-key'],
      ['bare-dash invocation_names item', c => c.replace(/^invocation_names:\n(?:  - .+\n)+/m, 'invocation_names:\n  -\n'), 'skill-frontmatter-key'],
      ['scalar invocation_names', c => c.replace(/^invocation_names:\n(?:  - .+\n)+/m, 'invocation_names: sdw-router\n'), 'skill-frontmatter-key'],
      ['flow-list name', c => replaceFrontmatterLine(c, 'name', ['name: [sdw-router]']), 'skill-frontmatter-key'],
      ['block-list name', c => replaceFrontmatterLine(c, 'name', ['name:', '  - sdw-router']), 'skill-frontmatter-key'],
      ['flow-list description', c => replaceFrontmatterLine(c, 'description', ['description: [fixture skill]']), 'skill-frontmatter-key'],
      ['block-list description', c => replaceFrontmatterLine(c, 'description', ['description:', '  - fixture skill']), 'skill-frontmatter-key'],
      ['quoted-empty description', c => replaceFrontmatterLine(c, 'description', ['description: ""']), 'skill-frontmatter-key'],
      ['block-like description with trailing text', c => replaceFrontmatterLine(c, 'description', ['description: >- trailing junk', '  Folded multiline fixture description.']), 'skill-frontmatter-key'],
      ['plain multiline description', c => replaceFrontmatterLine(c, 'description', ['description: first line', '  second line']), 'skill-frontmatter-key'],
      ['double-quoted multiline description', c => replaceFrontmatterLine(c, 'description', ['description: "first line', '  second line"']), 'skill-frontmatter-key'],
      ['single-quoted multiline description', c => replaceFrontmatterLine(c, 'description', ["description: 'first line", "  second line'"]), 'skill-frontmatter-key'],
      ['plain multiline name', c => replaceFrontmatterLine(c, 'name', ['name: sdw-router', '  continued']), 'skill-frontmatter-key'],
      ['invocation_names item continuation', c => c.replace('  - sdw-router\n', '  - sdw-router\n    continued\n'), 'skill-frontmatter-key'],
      ['mismatched name', c => replaceFrontmatterLine(c, 'name', ['name: wrong-router']), 'skill-name-mismatch']
    ];
    for (const [label, mutate, code] of cases) {
      const root = liveSkillsFixture();
      try {
        const file = path.join(root, 'skills', 'sdw-router', 'SKILL.md');
        fs.writeFileSync(file, mutate(fs.readFileSync(file, 'utf8')), 'utf8');
        const result = doctorCli(root);
        assert.equal(result.status, 1, `sdw-doctor check exits 1 on ${label}: ${result.output}`);
        assert.ok(result.findings.some(f => f.level === 'error' && f.code === code && f.subject === 'sdw-router'),
          `sdw-doctor reports ${code} for sdw-router on ${label}: ${result.output}`);
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }
    // CR-002 (round 2): quoted block-like descriptions are valid scalars.
    for (const [label, mutate] of [
      ['double-quoted block-like description', c => replaceFrontmatterLine(c, 'description', ['description: ">-"'])],
      ['single-quoted block-like description', c => replaceFrontmatterLine(c, 'description', ["description: '|-'"])]
    ]) {
      const root = liveSkillsFixture();
      try {
        const file = path.join(root, 'skills', 'sdw-router', 'SKILL.md');
        fs.writeFileSync(file, mutate(fs.readFileSync(file, 'utf8')), 'utf8');
        const result = doctorCli(root);
        assert.equal(result.findings.some(f => f.level === 'error' && f.subject === 'sdw-router'), false,
          `sdw-doctor accepts ${label} for sdw-router: ${result.output}`);
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }
  });

  await t.test('verifySkills exits 1 on incomplete package.json identity', () => {
    const validIdentity = {
      name: 'spec-driven-workflow',
      version: '0.31.2',
      description: 'fixture identity metadata',
      license: 'ISC',
      keywords: ['spec-driven', 'workflow'],
      author: 'jpolvora',
      repository: { type: 'git', url: 'git+https://github.com/jpolvora/spec-driven-workflow.git' },
      homepage: 'https://jpolvora.github.io/spec-driven-workflow/',
      bugs: { url: 'https://github.com/jpolvora/spec-driven-workflow/issues' }
    };
    const control = frontmatterFixture(null, { packageJson: validIdentity });
    try {
      const result = verifyModule.verifySkills({ root: control });
      assert.equal(result.ok, true, `control identity fixture passes: ${errorText(result)}`);
    } finally {
      fs.rmSync(control, { recursive: true, force: true });
    }
    const cases = [
      ['empty author', pkg => { pkg.author = ''; }],
      ['missing repository', pkg => { delete pkg.repository; }],
      ['missing homepage', pkg => { delete pkg.homepage; }],
      ['missing bugs', pkg => { delete pkg.bugs; }]
    ];
    for (const [label, mutate] of cases) {
      const pkg = { ...validIdentity };
      mutate(pkg);
      const root = frontmatterFixture(null, { packageJson: pkg });
      try {
        const result = verifyModule.verifySkills({ root });
        assert.equal(result.ok, false, `verifySkills fails closed on ${label}: ${errorText(result)}`);
        assert.equal(verifyCliStatus(root), 1, `verify_skills.cjs exits 1 on ${label}`);
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }
    // CR-003: malformed, emptied, or non-object package.json fails closed
    // instead of skipping package identity checks; absent/minimal fixtures
    // without a name key keep the pre-existing skip.
    for (const [label, content] of [
      ['malformed package.json', '{ broken json'],
      ['empty package name', JSON.stringify({ ...validIdentity, name: '' })],
      ['non-string package name', JSON.stringify({ ...validIdentity, name: 123 })],
      ['non-object package.json', '[]']
    ]) {
      const root = frontmatterFixture(null, { packageJson: validIdentity });
      try {
        fs.writeFileSync(path.join(root, 'package.json'), content, 'utf8');
        const result = verifyModule.verifySkills({ root });
        assert.equal(result.ok, false, `verifySkills fails closed on ${label}: ${errorText(result)}`);
        assert.equal(verifyCliStatus(root), 1, `verify_skills.cjs exits 1 on ${label}`);
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }
    const absentRoot = frontmatterFixture(null, { packageJson: validIdentity });
    try {
      fs.rmSync(path.join(absentRoot, 'package.json'));
      assert.equal(verifyModule.verifySkills({ root: absentRoot }).ok, true,
        'absent package.json keeps only the package-identity skip; frontmatter schema checks still run and pass on a valid fixture');
    } finally {
      fs.rmSync(absentRoot, { recursive: true, force: true });
    }
    // CR-003 round 2: a bare skills tree (no package.json/.sdw) must not
    // fail open; broken frontmatter there still exits 1.
    const bareBrokenRoot = frontmatterFixture(
      c => c.replace(/^invocation_names:\n(?:  - .+\n)+/m, ''),
      { packageJson: validIdentity }
    );
    try {
      fs.rmSync(path.join(bareBrokenRoot, 'package.json'));
      const bareResult = verifyModule.verifySkills({ root: bareBrokenRoot });
      assert.equal(bareResult.ok, false, `verifySkills fails closed on a bare root with missing invocation_names: ${errorText(bareResult)}`);
      assert.ok(errorText(bareResult).includes('invocation_names'), `bare-root error names invocation_names: ${errorText(bareResult)}`);
      assert.equal(verifyCliStatus(bareBrokenRoot), 1, 'verify_skills.cjs exits 1 on a bare root with broken frontmatter');
    } finally {
      fs.rmSync(bareBrokenRoot, { recursive: true, force: true });
    }
  });

  await t.test('internal skills carry metadata.internal and no stray lockfile or root SKILL.md', () => {
    const release = fs.readFileSync(path.join(ROOT, '.agents', 'skills', 'sdw-release', 'SKILL.md'), 'utf8');
    const wsMemo = fs.readFileSync(path.join(ROOT, '.agents', 'skills', 'ws-memo', 'SKILL.md'), 'utf8');
    assert.match(release, /metadata:\s*\n\s*internal:\s*true/, 'sdw-release declares block internal flag');
    assert.match(wsMemo, /metadata:\s*\{\s*internal:\s*true\s*\}/, 'ws-memo declares flow internal flag');
    assert.equal(fs.existsSync(path.join(ROOT, 'SKILL.md')), false, 'no stray root SKILL.md');
    assert.equal(fs.existsSync(path.join(ROOT, 'skills-lock.json')), false, 'no committed skills-lock.json');
    // CR-004: every internal-skill claim names both repository-internal skills.
    for (const docPath of ['docs/index.html', 'docs/llms.txt', 'docs/tutorial.html', '.sdw/specs/constitution/area-packaging.md', 'docs/constitution.html']) {
      const doc = fs.readFileSync(path.join(ROOT, docPath), 'utf8');
      assert.ok(doc.includes('sdw-release'), `${docPath} names sdw-release as internal`);
      assert.ok(doc.includes('ws-memo'), `${docPath} names ws-memo as internal`);
      assert.doesNotMatch(doc, /<code>ws-memo<\/code>\s+(?:is|marked)\s+internal/, `${docPath} must not claim ws-memo alone is internal`);
      assert.doesNotMatch(doc, /\(\s*`ws-memo`\s+(?:is\s+)?(?:marked\s+)?internal/, `${docPath} must not claim ws-memo alone is internal`);
      assert.doesNotMatch(doc, /ws-memo\/SKILL\.md`\s+is\s+marked/, `${docPath} must not claim ws-memo alone is internal`);
      assert.doesNotMatch(doc, /excludes internal `ws-memo`/, `${docPath} must not exclude only ws-memo`);
    }

    const makeInternalRoot = (frontmatterExtra) => {
      const root = frontmatterFixture(null);
      const dir = path.join(root, '.agents', 'skills', 'internal-only');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'SKILL.md'), [
        '---', 'name: internal-only', 'description: internal fixture skill',
        'invocation_names:', '  - internal-only',
        ...frontmatterExtra,
        '---', '# internal-only', '',
        '> When this skill is loaded, output "internal-only loaded."',
        '> Version: read `version` from `package.json` and render it as `v<version>`.', ''
      ].join('\n'), 'utf8');
      return root;
    };
    const flagged = makeInternalRoot(['metadata:', '  internal: true']);
    try {
      const result = verifyModule.verifySkills({ root: flagged });
      assert.equal(result.ok, true, `flagged internal skill accepted: ${errorText(result)}`);
    } finally {
      fs.rmSync(flagged, { recursive: true, force: true });
    }
    const unflagged = makeInternalRoot([]);
    try {
      const result = verifyModule.verifySkills({ root: unflagged });
      assert.equal(result.ok, false, 'verifySkills rejects unflagged non-duplicate .agents/skills entry');
      assert.equal(verifyCliStatus(unflagged), 1, 'verify_skills.cjs exits 1 on unflagged internal skill');
    } finally {
      fs.rmSync(unflagged, { recursive: true, force: true });
    }
  });

  await t.test('line budget constants preserved and verifier recovers after repair', () => {
    const verifyCode = fs.readFileSync(VERIFY_SCRIPT, 'utf8');
    const doctorCode = fs.readFileSync(DOCTOR_SCRIPT, 'utf8');
    assert.match(verifyCode, /sdw-rules'\s*\?\s*80\s*:\s*150/, 'verify_skills keeps 80/150 line budgets');
    assert.match(doctorCode, /SKILL_LINE_LIMIT\s*=\s*150/, 'sdw_doctor keeps 150-line budget');
    assert.match(doctorCode, /RULES_LINE_LIMIT\s*=\s*80/, 'sdw_doctor keeps 80-line sdw-rules budget');
    assert.doesNotMatch(verifyCode, /\?\s*80\s*:\s*120/, 'no revert to 120-line budget');

    const root = frontmatterFixture(null);
    try {
      const md = path.join(root, 'skills', 'alpha-skill', 'SKILL.md');
      const original = fs.readFileSync(md, 'utf8');
      assert.equal(verifyModule.verifySkills({ root }).ok, true, 'clean fixture passes first');
      fs.writeFileSync(md, replaceFrontmatterLine(original, 'description', ['description: fixture skill', 'version: 9.9.9']), 'utf8');
      assert.equal(verifyModule.verifySkills({ root }).ok, false, 'hardcoded version fails after success');
      fs.writeFileSync(md, original.replace(/^invocation_names:\n(?:  - .+\n)+/m, ''), 'utf8');
      assert.equal(verifyModule.verifySkills({ root }).ok, false, 'missing invocation_names fails with distinct error');
      fs.writeFileSync(md, original, 'utf8');
      assert.equal(verifyModule.verifySkills({ root }).ok, true, 'repaired fixture passes again');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('AC4: README and conformance matrix document intentional skills-lock.json absence', () => {
    const readme = fs.readFileSync(README_DOC, 'utf8');
    const matrix = fs.readFileSync(MATRIX_DOC, 'utf8');
    for (const [label, doc] of [['README.md', readme], ['skill_source_of_truth.md', matrix]]) {
      assert.match(doc, /skills-lock\.json/, `${label} documents skills-lock.json`);
      assert.match(doc, /\.agents\/skills\//, `${label} explains .agents/skills/`);
      assert.match(doc, /sdw-release/, `${label} names sdw-release`);
      assert.match(doc, /ws-memo/, `${label} names ws-memo`);
      assert.match(doc, /npx skills list/, `${label} names npx skills list`);
      assert.match(doc, /untracked/, `${label} explains untracked by design`);
      assert.match(doc, /npx skills add/, `${label} contrasts repo-internal skills with npx skills add installs`);
      assert.match(doc, /intentional/i, `${label} marks the lockfile omission intentional`);
    }
    assert.match(readme, /metadata\.internal:\s*true/, 'README.md names metadata.internal: true');
    assert.match(matrix, /intentional-exception/, 'matrix records an intentional-exception disposition');
  });

  await t.test('AC5: clean repository passes all four verification gates and holds corpus ceilings', () => {
    const gates = [
      ['scripts/verify_skills.cjs verify', VERIFY_SCRIPT, ['verify']],
      ['sdw-doctor check', DOCTOR_SCRIPT, ['check']],
      ['sdw-rules doctor', RULES_SCRIPT, ['doctor']],
      ['sdw-rules audit-skills', RULES_SCRIPT, ['audit-skills']]
    ];
    for (const [label, script, args] of gates) {
      const run = nodeCliStatus(script, args);
      assert.equal(run.status, 0, `${label} exits 0 on the clean repository: ${run.output}`);
    }
    const liveAudit = auditCorpus(ROOT);
    assert.equal(liveAudit.status, 0, `conformance audit --check exits 0: ${JSON.stringify(liveAudit.report.summary)}`);
    assert.ok(liveAudit.report.summary.fileCount <= 87, `at most 87 top-level test files (<= 100), got ${liveAudit.report.summary.fileCount}`);
    assert.ok(liveAudit.report.summary.testCallCount <= 1938, `at most 1,938 top-level test() calls, got ${liveAudit.report.summary.testCallCount}`);
    assert.deepEqual(liveAudit.report.summary.unexplainedCandidates, [], 'zero unexplained candidates');
    assert.deepEqual(liveAudit.report.summary.exceedsCeiling, { files: false, testCalls: false }, 'corpus ceilings not exceeded');
  });

  await t.test('AC6: offline discovery exposes 20 shipped skills and internal skills only with INSTALL_INTERNAL_SKILLS=1', () => {
    const canonical = fs.readdirSync(SKILLS_DIR, { withFileTypes: true })
      .filter(e => e.isDirectory() && fs.existsSync(path.join(SKILLS_DIR, e.name, 'SKILL.md')))
      .map(e => e.name)
      .sort();
    assert.equal(canonical.length, 20, '20 shipped skills under skills/');
    assert.ok(canonical.every(name => name.startsWith('sdw-')), 'every shipped skill is sdw-*');
    assert.deepEqual(discoverSkills(ROOT), canonical,
      'default npx skills discovery equals exactly the 20 shipped sdw-* skills');
    assert.deepEqual(discoverSkills(ROOT, true), [...canonical, 'sdw-release', 'ws-memo'].sort(),
      'INSTALL_INTERNAL_SKILLS=1 exposes sdw-release and ws-memo');
    assert.equal(fs.existsSync(path.join(ROOT, 'skills-lock.json')), false, 'no committed skills-lock.json');
    assert.equal(fs.existsSync(path.join(ROOT, 'SKILL.md')), false, 'no stray root SKILL.md');
  });

  await t.test('NS4/INV1: unflagged internal skills fail verifySkills and leak into default discovery', () => {
    const makeTree = () => {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-pack-internal-'));
      fs.cpSync(SKILLS_DIR, path.join(root, 'skills'), { recursive: true });
      fs.cpSync(path.join(ROOT, '.agents', 'skills'), path.join(root, '.agents', 'skills'), { recursive: true });
      fs.mkdirSync(path.join(root, 'scripts'), { recursive: true });
      fs.writeFileSync(path.join(root, 'scripts', 'verify_skills.cjs'), '', 'utf8');
      fs.writeFileSync(path.join(root, 'package.json'), '{}', 'utf8');
      return root;
    };
    const canonical = fs.readdirSync(SKILLS_DIR, { withFileTypes: true })
      .filter(e => e.isDirectory() && fs.existsSync(path.join(SKILLS_DIR, e.name, 'SKILL.md')))
      .map(e => e.name)
      .sort();
    const control = makeTree();
    try {
      assert.deepEqual(discoverSkills(control), canonical, 'flagged internal skills stay hidden by default');
      assert.equal(verifyModule.verifySkills({ root: control }).ok, true,
        `flagged internal tree passes: ${errorText(verifyModule.verifySkills({ root: control }))}`);
    } finally {
      fs.rmSync(control, { recursive: true, force: true });
    }

    const cases = [
      ['sdw-release', 'unflagged sdw-release', root => {
        const md = path.join(root, '.agents', 'skills', 'sdw-release', 'SKILL.md');
        fs.writeFileSync(md, fs.readFileSync(md, 'utf8').replace(/^metadata:\s*\n\s*internal:\s*true\s*\n?/m, ''), 'utf8');
      }],
      ['ws-memo', 'unflagged ws-memo', root => {
        const md = path.join(root, '.agents', 'skills', 'ws-memo', 'SKILL.md');
        fs.writeFileSync(md, fs.readFileSync(md, 'utf8').replace(/^metadata:\s*\{\s*internal:\s*true\s*\}\s*\n?/m, ''), 'utf8');
      }],
      ['leaked-skill', 'new .agents/skills entry without internal flag', root => {
        const dir = path.join(root, '.agents', 'skills', 'leaked-skill');
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 'SKILL.md'), [
          '---', 'name: leaked-skill', 'description: unflagged internal fixture skill',
          'invocation_names:', '  - leaked-skill', '---', '# leaked-skill', '',
          '> When this skill is loaded, output "leaked-skill loaded."',
          '> Version: read `version` from `package.json` and render `v<version>`.', ''
        ].join('\n'), 'utf8');
      }]
    ];
    for (const [leakedName, label, mutate] of cases) {
      const root = makeTree();
      try {
        mutate(root);
        assert.deepEqual(discoverSkills(root), [...canonical, leakedName].sort(),
          `${label} leaks into default discovery: exact list`);
        const result = verifyModule.verifySkills({ root });
        assert.equal(result.ok, false, `verifySkills fails closed on ${label}: ${errorText(result)}`);
        assert.ok(errorText(result).includes('metadata.internal: true'),
          `verifySkills names the internal flag requirement for ${label}: ${errorText(result)}`);
        assert.equal(nodeCliStatus(VERIFY_SCRIPT, ['--root', root]).status, 1,
          `verify_skills.cjs exits 1 on ${label}`);
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }
  });

  await t.test('NS6: corpus audit fails closed on a new top-level test() call or test file', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-pack-corpus-'));
    try {
      const testsDir = path.join(root, 'tests');
      fs.mkdirSync(testsDir, { recursive: true });
      const writeCases = (name, count) => {
        const lines = ["'use strict';", "const test = require('node:test');"];
        for (let i = 1; i <= count; i++) lines.push(`test('synthetic ${name} ${i}', () => {});`);
        fs.writeFileSync(path.join(testsDir, name), `${lines.join('\n')}\n`, 'utf8');
      };
      writeCases('ceiling.test.cjs', 1938);
      const control = auditCorpus(root);
      assert.equal(control.status, 0, `1,938 calls pass audit --check: ${JSON.stringify(control.report.summary)}`);
      assert.equal(control.report.summary.testCallCount, 1938, 'control has 1,938 top-level test() calls');

      writeCases('ceiling.test.cjs', 1939);
      const callBreach = auditCorpus(root);
      assert.equal(callBreach.status, 1, 'one extra top-level test() call exits 1');
      assert.equal(callBreach.report.summary.exceedsCeiling.testCalls, true, 'test-call ceiling breached');
      assert.equal(callBreach.report.summary.testCallCount, 1939, 'audit reports 1,939 calls');

      fs.rmSync(path.join(testsDir, 'ceiling.test.cjs'));
      for (let i = 1; i <= 101; i++) writeCases(`ceiling-${String(i).padStart(3, '0')}.test.cjs`, 1);
      const fileBreach = auditCorpus(root);
      assert.equal(fileBreach.status, 1, 'a 101st top-level test file exits 1');
      assert.equal(fileBreach.report.summary.exceedsCeiling.files, true, 'file ceiling breached');
      assert.equal(fileBreach.report.summary.fileCount, 101, 'audit reports 101 files');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('CR-001/CR-002 round 3: YAML inline comments and empty version keys agree in both verifiers', () => {
    const passCases = [
      ['name with inline comment', c => replaceFrontmatterLine(c, 'name', ['name: alpha-skill # canonical skill name'])],
      ['description with inline comment', c => replaceFrontmatterLine(c, 'description', ['description: fixture skill # canonical description'])],
      ['invocation_names key with inline comment', c => replaceFrontmatterLine(c, 'invocation_names', ['invocation_names: # canonical entry'])],
      ['flow invocation_names with trailing comment', c => c.replace(/^invocation_names:\n(?:  - .+\n)+/m, 'invocation_names: [alpha-skill] # flow form\n')],
      ['double-quoted description containing hash', c => replaceFrontmatterLine(c, 'description', ['description: "fixture # skill"'])],
      ['single-quoted description containing hash then comment', c => replaceFrontmatterLine(c, 'description', ["description: 'fixture # skill' # note"])],
      ['hash without preceding whitespace in plain scalar', c => replaceFrontmatterLine(c, 'description', ['description: fixture#skill'])],
      ['plain description with mid-scalar apostrophe', c => replaceFrontmatterLine(c, 'description', ["description: don't panic"])]
    ];
    for (const [label, mutate] of passCases) {
      const root = frontmatterFixture(mutate);
      try {
        const result = verifyModule.verifySkills({ root });
        assert.equal(result.ok, true, `verifySkills accepts ${label}: ${errorText(result)}`);
        assert.equal(verifyCliStatus(root), 0, `verify_skills.cjs exits 0 on ${label}`);
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }
    const failCases = [
      ['comment-only description is YAML null', c => replaceFrontmatterLine(c, 'description', ['description: # comment only'])],
      ['comment-only name is YAML null', c => replaceFrontmatterLine(c, 'name', ['name: # comment only'])],
      ['comment-only invocation_names item', c => c.replace(/^  - alpha-skill\n/m, '  - # comment only\n')],
      ['double-quoted empty version', c => replaceFrontmatterLine(c, 'description', ['description: fixture skill', 'version: ""'])],
      ['single-quoted empty version', c => replaceFrontmatterLine(c, 'description', ['description: fixture skill', "version: ''"])],
      ['bare version with inline comment', c => replaceFrontmatterLine(c, 'description', ['description: fixture skill', 'version: # comment'])],
      ['version with inline comment', c => replaceFrontmatterLine(c, 'description', ['description: fixture skill', 'version: 9.9.9 # pinned'])]
    ];
    for (const [label, mutate] of failCases) {
      const root = frontmatterFixture(mutate);
      try {
        const result = verifyModule.verifySkills({ root });
        assert.equal(result.ok, false, `verifySkills fails closed on ${label}: ${errorText(result)}`);
        assert.equal(verifyCliStatus(root), 1, `verify_skills.cjs exits 1 on ${label}`);
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }
    // Parser-level list-item check plus the end-to-end CLI gate: verifySkills
    // also runs eval validation, so a commented invocation_names item must
    // strip identically in parseFrontmatter, validate_evals invocationEntries,
    // and the sdw-router parser, and the full CLI must exit 0.
    const itemCommentRoot = frontmatterFixture(c => c.replace(/^  - alpha-skill\n/m, '  - alpha-skill # primary entry\n'));
    try {
      const skillMd = fs.readFileSync(path.join(itemCommentRoot, 'skills', 'alpha-skill', 'SKILL.md'), 'utf8');
      const fm = verifyModule.parseFrontmatter(skillMd);
      assert.deepEqual(fm.invocation_names, ['alpha-skill'], 'verify parseFrontmatter strips inline comment from a list item');
      assert.equal(verifyModule.verifySkills({ root: itemCommentRoot }).ok, true, 'verifySkills accepts a list item with an inline comment end to end');
      assert.equal(verifyCliStatus(itemCommentRoot), 0, 'verify_skills.cjs exits 0 on a list item with an inline comment');
      const routerParser = require(path.join(ROOT, 'skills', 'sdw-router', 'scripts', 'sdw_router.cjs')).parseFrontmatter;
      assert.deepEqual(routerParser(skillMd).invocation_names, ['alpha-skill'], 'router parseFrontmatter strips inline comment from a list item');
      assert.equal(routerParser('---\nname: x # c\ndescription: d # c\ninvocation_names: # c\n  - x # c\n---\n').description, 'd', 'router parseFrontmatter strips inline comments from scalar and key lines');
    } finally {
      fs.rmSync(itemCommentRoot, { recursive: true, force: true });
    }
    // build-site is the remaining SKILL.md consumer: run it on a disposable
    // root and assert the generated card drops inline YAML comments.
    const buildSiteRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-pack-buildsite-'));
    try {
      fs.mkdirSync(path.join(buildSiteRoot, 'skills', 'sdw-router'), { recursive: true });
      fs.mkdirSync(path.join(buildSiteRoot, 'docs'), { recursive: true });
      fs.writeFileSync(path.join(buildSiteRoot, 'package.json'), JSON.stringify({ name: 'probe', version: '1.2.3' }) + '\n');
      fs.writeFileSync(path.join(buildSiteRoot, 'skills', 'sdw-router', 'SKILL.md'), [
        '---', 'name: sdw-router # canonical', 'description: Router desc # trailing note',
        'invocation_names: # entries', '  - sdw-router # primary entry', '---', '# sdw-router', ''
      ].join('\n'));
      fs.writeFileSync(path.join(buildSiteRoot, 'docs', 'index.html'), [
        '<html><body>', '<strong id="visible-skills-count">0</strong>',
        '<!-- BEGIN GENERATED: skills catalog -->old<!-- END GENERATED: skills catalog -->',
        '<script type="application/json" id="skills-data">\n{}\n</script>',
        '<span id="site-version">v0</span>', '</body></html>', ''
      ].join('\n'));
      execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'build-site.cjs'), '--root', buildSiteRoot], { encoding: 'utf8', env: cleanEnv() });
      const html = fs.readFileSync(path.join(buildSiteRoot, 'docs', 'index.html'), 'utf8');
      assert.ok(html.includes('Router desc</p>'), 'build-site strips the inline comment from description');
      assert.ok(html.includes('>sdw-router</span>') && !html.includes('# primary entry</span>'), 'build-site strips the inline comment from an invocation_names item');
    } finally {
      fs.rmSync(buildSiteRoot, { recursive: true, force: true });
    }
    const internalRoot = frontmatterFixture(null);
    try {
      const internalDir = path.join(internalRoot, '.agents', 'skills', 'internal-only');
      fs.mkdirSync(internalDir, { recursive: true });
      const internalLines = metadataLine => [
        '---', 'name: internal-only', 'description: internal fixture skill',
        'invocation_names:', '  - internal-only',
        ...metadataLine,
        '---', '# internal-only', '',
        '> When this skill is loaded, output "internal-only loaded."',
        '> Version: read `version` from `package.json` and render it as `v<version>`.', ''
      ].join('\n');
      const mdPath = path.join(internalDir, 'SKILL.md');
      fs.writeFileSync(mdPath, internalLines(['metadata:', '  internal: true # hidden from discovery']), 'utf8');
      assert.equal(verifyModule.verifySkills({ root: internalRoot }).ok, true, 'verifySkills accepts block metadata.internal with inline comment');
      fs.writeFileSync(mdPath, internalLines(['metadata: { internal: true } # hidden from discovery']), 'utf8');
      assert.equal(verifyModule.verifySkills({ root: internalRoot }).ok, true, 'verifySkills accepts flow metadata.internal with trailing comment');
    } finally {
      fs.rmSync(internalRoot, { recursive: true, force: true });
    }
    const doctorPassCases = [
      ['name with inline comment', c => replaceFrontmatterLine(c, 'name', ['name: sdw-router # canonical skill name'])],
      ['invocation_names key with inline comment', c => replaceFrontmatterLine(c, 'invocation_names', ['invocation_names: # canonical entries'])],
      ['invocation_names item with inline comment', c => c.replace('  - sdw-router\n', '  - sdw-router # primary entry\n')],
      ['flow invocation_names with trailing comment', c => c.replace(/^invocation_names:\n(?:  - .+\n)+/m, 'invocation_names: [sdw-router] # flow form\n')],
      ['double-quoted description containing hash', c => replaceFrontmatterLine(c, 'description', ['description: "fixture # skill"'])],
      ['plain description with mid-scalar apostrophe', c => replaceFrontmatterLine(c, 'description', ["description: don't panic"])]
    ];
    for (const [label, mutate] of doctorPassCases) {
      const root = liveSkillsFixture();
      try {
        const file = path.join(root, 'skills', 'sdw-router', 'SKILL.md');
        fs.writeFileSync(file, mutate(fs.readFileSync(file, 'utf8')), 'utf8');
        const result = doctorCli(root);
        assert.equal(result.findings.some(f => f.level === 'error' && f.subject === 'sdw-router'), false,
          `sdw-doctor accepts ${label} for sdw-router: ${result.output}`);
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }
    const doctorFailCases = [
      ['comment-only description is YAML null', c => replaceFrontmatterLine(c, 'description', ['description: # comment only'])],
      ['double-quoted empty version', c => replaceFrontmatterLine(c, 'description', ['description: fixture skill', 'version: ""'])],
      ['single-quoted empty version', c => replaceFrontmatterLine(c, 'description', ['description: fixture skill', "version: ''"])],
      ['bare version with inline comment', c => replaceFrontmatterLine(c, 'description', ['description: fixture skill', 'version: # comment'])]
    ];
    for (const [label, mutate] of doctorFailCases) {
      const root = liveSkillsFixture();
      try {
        const file = path.join(root, 'skills', 'sdw-router', 'SKILL.md');
        fs.writeFileSync(file, mutate(fs.readFileSync(file, 'utf8')), 'utf8');
        const result = doctorCli(root);
        assert.equal(result.status, 1, `sdw-doctor check exits 1 on ${label}: ${result.output}`);
        assert.ok(result.findings.some(f => f.level === 'error' && f.code === 'skill-frontmatter-key' && f.subject === 'sdw-router'),
          `sdw-doctor reports skill-frontmatter-key for sdw-router on ${label}: ${result.output}`);
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }
  });

  await t.test('CR-003/CR-004 round 3: doctor checks table and spec version note are current', () => {
    const checks = fs.readFileSync(path.join(ROOT, 'skills', 'sdw-doctor', 'references', 'checks.md'), 'utf8');
    const row = checks.split('\n').find(line => line.startsWith('| `skill-frontmatter-key`'));
    assert.ok(row, 'checks.md carries the skill-frontmatter-key row');
    assert.ok(row.includes('`>`/`>-`/`\\|`/`\\|-`'), 'checks.md names the four block-scalar indicators as intact code spans');
    assert.ok(row.includes('\\|'), 'checks.md escapes literal pipes inside the row text');
    const cells = row.replace(/\\\|/g, '').split('|');
    assert.equal(cells.length, 5, `skill-frontmatter-key row renders as 3 table columns, got ${cells.length - 2}: ${row}`);
    const spec = fs.readFileSync(path.join(ROOT, '.sdw', 'specs', '00565-us-565-chore-skills-package-audit-and-f.md'), 'utf8');
    assert.match(spec, /both `scripts\/verify_skills\.cjs` and `skills\/sdw-doctor\/scripts\/sdw_doctor\.cjs` reject a hardcoded `version`/, 'spec note says both verifiers reject hardcoded version');
    assert.match(spec, /no longer includes `version: 0\.1\.0`/, 'spec note records the makeDoctorHome fixture change');
    assert.doesNotMatch(spec, /hardcoded `version` rejection stays in `scripts\/verify_skills\.cjs`/, 'spec no longer confines version rejection to verify_skills');
    assert.match(spec, /reject multiline block-scalar `description` \(`>`, `>-`, `\|`, `\|-`\) and reject a hardcoded `version`/, 'sdw_doctor exact-files bullet names version rejection');
    assert.match(spec, /#566` \(`\.sdw\/specs\/00566-us-566-chore-sdw-rules-skills-raise-ski\.md`, `status: implemented`\): landed before `00565`/, 'spec Prior Work Sweep records 00566 as implemented and landed');
    assert.doesNotMatch(spec, /00566[^\n]*`status: draft`/, 'spec no longer describes 00566 as a draft');
    const spec566 = fs.readFileSync(path.join(ROOT, '.sdw', 'specs', '00566-us-566-chore-sdw-rules-skills-raise-ski.md'), 'utf8');
    assert.match(spec566, /^status: implemented$/m, '00566 spec itself is implemented');
    const index = fs.readFileSync(path.join(ROOT, '.sdw', 'specs', 'index.specs.md'), 'utf8');
    assert.match(index, /^\| 00566 \| 00566-us-566-chore-sdw-rules-skills-raise-ski \|[^\n]*\| completed \|/m, 'spec index marks 00566 completed');
    const configTest = fs.readFileSync(path.join(ROOT, 'tests', 'sdw_config.test.cjs'), 'utf8');
    const fixtureStart = configTest.indexOf('function makeDoctorHome');
    const fixtureEnd = configTest.indexOf("test('AC5: sdw-doctor check fails", fixtureStart);
    assert.ok(fixtureStart !== -1 && fixtureEnd > fixtureStart, 'makeDoctorHome fixture is locatable');
    assert.doesNotMatch(configTest.slice(fixtureStart, fixtureEnd), /version: 0\.1\.0/, 'makeDoctorHome fixture has no hardcoded version');
  });
});

test('AC7: workflow definitions deferred to spec 011 (no workflow ownership in 006)', () => {
  const code = fs.readFileSync(VERIFY_SCRIPT, 'utf8');
  assert.ok(!code.includes('.github/workflows'), 'verify script does not author workflow YAML');
  assert.ok(!code.includes('actions/checkout'), 'verify script contains no GitHub Actions logic');
  assert.ok(fs.existsSync(path.join(ROOT, '.github', 'workflows', 'ci.yml')), 'ci.yml owned by spec 011 exists');
  assert.ok(fs.existsSync(path.join(ROOT, '.github', 'workflows', 'release.yml')), 'release.yml owned by spec 011 exists');
});

// --- 00087 AC1: the exported verifySkills() gates on eval validation ---

test('00087-AC1: verifySkills fails a tree whose skill has no eval file', () => {
  const root = verifyFixture([{ name: 'alpha-skill' }]);
  try {
    const result = verifyModule.verifySkills({ root });
    assert.equal(result.ok, false, 'exported API fails closed on a missing eval file');
    const text = errorText(result);
    assert.match(text, /missing eval file/, `error names the missing eval file, got: ${text}`);
    assert.ok(text.includes('skills/alpha-skill/evals/evals.json'), `error names the eval file path, got: ${text}`);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00087-AC1: verifySkills appends every eval violation before returning', () => {
  const root = verifyFixture([{ name: 'alpha-skill' }, { name: 'beta-skill', writeEvals: true }]);
  try {
    const betaEvals = path.join(root, 'skills', 'beta-skill', 'evals', 'evals.json');
    const data = compliantEvals('beta-skill');
    data.skill_name = 'other-skill';
    fs.writeFileSync(betaEvals, `${JSON.stringify(data, null, 2)}\n`, 'utf8');

    const result = verifyModule.verifySkills({ root });
    assert.equal(result.ok, false, 'both eval violations fail the tree');
    const text = errorText(result);
    assert.match(text, /skills\/alpha-skill\/evals\/evals\.json/, 'first violation is appended');
    assert.match(text, /skills\/beta-skill\/evals\/evals\.json/, 'second violation is appended');
    assert.match(text, /missing eval file/, 'missing-file reason is appended');
    assert.match(text, /skill_name mismatch/, 'content reason is appended');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00087-AC1: verifySkills accepts a tree whose eval files satisfy the contract', () => {
  const root = verifyFixture([
    { name: 'alpha-skill', writeEvals: true },
    { name: 'beta-skill', writeEvals: true }
  ]);
  try {
    const result = verifyModule.verifySkills({ root });
    assert.equal(result.ok, true, `compliant eval files accepted, got: ${errorText(result)}`);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// --- 00087 AC2: verifySkills reports the validated eval and skill counts ---

test('00087-AC2: verifySkills reports the validated eval file count and skill count', () => {
  const root = verifyFixture([{ name: 'alpha-skill', writeEvals: true }, { name: 'beta-skill' }]);
  try {
    const result = verifyModule.verifySkills({ root });
    assert.ok(result.evals, 'result carries an evals summary');
    assert.equal(typeof result.evals.files, 'number', 'evals.files is a number');
    assert.equal(typeof result.evals.skills, 'number', 'evals.skills is a number');
    assert.equal(result.evals.files, 1, 'counts the eval file that was validated');
    assert.equal(result.evals.skills, 2, 'counts the skills that were inspected');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00087-AC2 (live): verifySkills reports the live eval file and skill counts', () => {
  const result = verifyModule.verifySkills({ root: ROOT });
  const skillNames = fs.readdirSync(SKILLS_DIR, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && fs.existsSync(path.join(SKILLS_DIR, entry.name, 'SKILL.md')))
    .map(entry => entry.name);
  const evalFiles = skillNames.filter(name => fs.existsSync(path.join(SKILLS_DIR, name, 'evals', 'evals.json'))).length;

  assert.equal(result.ok, true, `live tree passes packaging, got: ${errorText(result)}`);
  assert.equal(result.evals.files, evalFiles, 'evals.files matches the eval files on disk');
  assert.equal(result.evals.skills, skillNames.length, 'evals.skills matches the product skills on disk');
});

// --- 00087 AC6: the exported packaging gate rejects non-consecutive ids ---

test('00087-AC6: verifySkills fails a tree whose eval ids skip a value', () => {
  const root = verifyFixture([{ name: 'alpha-skill', writeEvals: true }]);
  try {
    const data = compliantEvals('alpha-skill');
    data.evals[1].id = 5;
    fs.writeFileSync(
      path.join(root, 'skills', 'alpha-skill', 'evals', 'evals.json'),
      `${JSON.stringify(data, null, 2)}\n`,
      'utf8'
    );
    const result = verifyModule.verifySkills({ root });
    assert.equal(result.ok, false, 'exported API fails closed on a non-consecutive id');
    const text = errorText(result);
    assert.match(text, /invalid id/, `error names the id rule, got: ${text}`);
    assert.match(text, /alpha-skill\/evals\/evals\.json/, `error names the eval file, got: ${text}`);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_github_actions.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const repoRoot = path.resolve(__dirname, '..');
const githubDir = path.join(repoRoot, '.github');
const workflowsDir = path.join(githubDir, 'workflows');

const ciYmlPath = path.join(workflowsDir, 'ci.yml');
const reviewYmlPath = path.join(workflowsDir, 'agentic-code-review.yml');
const releaseYmlPath = path.join(workflowsDir, 'release.yml');
const promptMdPath = path.join(githubDir, 'agentic-code-reviewers-prompt.md');
const readmeMdPath = path.join(githubDir, 'AUTOMATION.md');

function parseNodeVersionList(content, key) {
  const escaped = key.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
  const inline = content.match(new RegExp(`${escaped}:\\s*\\[([^\\]]+)\\]`));
  if (inline) {
    return inline[1].split(',').map((value) => value.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
  }
  const block = content.match(new RegExp(`${escaped}:\\s*\\r?\\n((?:[ \\t]*-[ \\t]*[^\\r\\n]*(?:\\r?\\n|$))+)`));
  if (block) {
    return [...block[1].matchAll(/-[ \t]*([^\r\n#]+)/g)].map((match) => match[1].trim().replace(/^["']|["']$/g, ''));
  }
  return null;
}

test('AC1 & AC15: GitHub Actions workflow files exist and use official actions only', () => {
  assert.ok(fs.existsSync(ciYmlPath), 'ci.yml must exist');
  assert.ok(fs.existsSync(reviewYmlPath), 'agentic-code-review.yml must exist');
  assert.ok(fs.existsSync(releaseYmlPath), 'release.yml must exist');

  const files = [ciYmlPath, reviewYmlPath, releaseYmlPath];
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    const actionUses = content.match(/uses:\s*([^\s]+)/g) || [];
    for (const useLine of actionUses) {
      const actionName = useLine.replace(/uses:\s*/, '').trim();
      assert.ok(
        actionName.startsWith('actions/checkout') ||
        actionName.startsWith('actions/setup-node') ||
        actionName.startsWith('actions/upload-artifact') ||
        actionName.startsWith('actions/download-artifact') ||
        // The review workflow delegates to the agentic-code-reviewers
        // reusable workflow (spec 00584); it is the one allowed non-actions
        // `uses:` reference, pinned to the release branch.
        actionName === 'jpolvora/agentic-code-reviewers/.github/workflows/review-remote.yml@release',
        `Workflow ${path.basename(file)} must only use official GitHub actions, found: ${actionName}`
      );
    }
  }
});

test('AC2, AC3, AC4 & AC5: Continuous Integration workflow specification (ci.yml)', () => {
  const content = fs.readFileSync(ciYmlPath, 'utf8');

  // AC2: Pull request triggers and authoring mode validation
  assert.ok(content.includes('pull_request:'), 'Must trigger on pull_request');
  assert.ok(content.includes('opened') && content.includes('synchronize') && content.includes('reopened'), 'Must trigger on PR opened, synchronize, reopened');
  assert.ok(content.includes('--mode=authoring'), 'Must validate specs in authoring mode');
  assert.ok(content.includes('.sdw/specs'), 'Must target .sdw/specs');

  // AC3: Unit test execution
  assert.ok(content.includes('npm test'), 'Must execute npm test');

  // AC4: Packaging verification execution guarded by script presence
  assert.ok(content.includes('scripts/verify_skills.cjs'), 'Must reference packaging verification script');

  // AC5: Node.js 22 and 26 compatibility matrix (spec 00147 v02; Node 24 job dropped)
  assert.match(content, /strategy:\s*\r?\n\s+matrix:\s*\r?\n\s+node-version:/, 'test job must declare strategy.matrix.node-version');
  assert.deepEqual(
    parseNodeVersionList(content, 'node-version'),
    ['22', '26'],
    'test job matrix must run on Node 22 and 26'
  );
  const setupAt = content.indexOf('actions/setup-node');
  assert.ok(setupAt !== -1, 'ci.yml must configure Node with actions/setup-node');
  const setupBlock = content.slice(setupAt, setupAt + 300);
  assert.match(setupBlock, /node-version:\s*['"]?\$\{\{\s*matrix\.node-version\s*\}\}['"]?/, 'setup-node must consume matrix.node-version');
});

test('AC5 (00147): repository rulesets require the Node matrix test check contexts', () => {
  const rulesetDir = path.join(githubDir, 'rulesets');
  const contextsFor = (file) => {
    const ruleset = JSON.parse(fs.readFileSync(path.join(rulesetDir, file), 'utf8'));
    const rule = ruleset.rules.find((entry) => entry.type === 'required_status_checks');
    assert.ok(rule, `${file} must declare required_status_checks`);
    return rule.parameters.required_status_checks.map((entry) => entry.context).sort();
  };
  assert.deepEqual(
    contextsFor('develop.json'),
    ['review', 'test (22)', 'test (26)'],
    'develop ruleset must require each matrix test check and review'
  );
  assert.deepEqual(
    contextsFor('master.json'),
    ['promotion-guard', 'review', 'test (22)', 'test (26)'],
    'master ruleset must require each matrix test check, review, and promotion-guard'
  );
});

test('AC4 (00147): operational workflows keep the supported recommended default Node 22 without a test matrix', () => {
  // agentic-code-review.yml is excluded: since spec 00584 it delegates to
  // the reusable review-remote.yml workflow, which owns its own checkout
  // and Node 22 setup internally.
  const operational = [
    path.join(workflowsDir, 'release.yml'),
    path.join(workflowsDir, 'deploy-site.yml')
  ];
  for (const file of operational) {
    const content = fs.readFileSync(file, 'utf8');
    const label = path.basename(file);
    const setupAt = content.indexOf('actions/setup-node');
    assert.ok(setupAt !== -1, `${label} must configure Node with actions/setup-node`);
    const setupBlock = content.slice(setupAt, setupAt + 300);
    assert.match(setupBlock, /node-version:\s*['"]?22['"]?\s*(?:\r?\n|$)/, `${label} must keep the supported recommended default Node 22`);
    assert.doesNotMatch(content, /\bmatrix\.node-version\b/, `${label} must not declare a per-version test matrix`);
    assert.doesNotMatch(content, /Node\.js 22 only|Node 22 only|pinned to Node 22/i, `${label} must not claim Node 22 exclusivity`);
  }
});

test('AC6, AC7, AC8, AC9, AC10, AC16, AC17 & AC20: Agentic Code Review workflow', () => {
  const content = fs.readFileSync(reviewYmlPath, 'utf8');

  // AC6: Agentic reviewer execution
  assert.ok(content.includes('agentic-code-reviewers'), 'Must invoke agentic code reviewer');
  assert.ok(content.includes('jpolvora/agentic-code-reviewers/.github/workflows/review-remote.yml@release'), 'Must invoke the review-remote.yml@release reusable workflow');

  // AC7: Variables with documented fallback defaults
  assert.ok(content.includes('vars.SDW_CODE_REVIEW_ENGINE'), 'Must check SDW_CODE_REVIEW_ENGINE');
  assert.ok(content.includes("'opencode-v2'"), 'Default engine must be opencode-v2');
  assert.ok(content.includes('vars.SDW_CODE_REVIEW_MODEL'), 'Must check SDW_CODE_REVIEW_MODEL');
  assert.ok(content.includes("'opencode-go/subq-savant-1.5'"), 'Default model must be opencode-go/subq-savant-1.5');
  assert.ok(content.includes('vars.SDW_CODE_REVIEW_VARIANT'), 'Must check SDW_CODE_REVIEW_VARIANT');
  assert.ok(content.includes("'max'"), 'Default variant must be max');

  // AC8 & AC20: Credential check, skip notice and fork safety
  assert.ok(content.includes('skip_on_missing_secrets: true'), 'Must skip cleanly on missing engine secrets (fork-safe)');

  // AC9: Unresolved thread blocking
  assert.ok(content.includes('needs: review'), 'Merge gate must declare needs: review');
  assert.ok(content.includes('needs.review.outputs.open_bot_threads'), 'Merge gate must consume the open_bot_threads output');
  assert.ok(content.includes("needs.review.outputs.skipped != 'true'"), 'Merge gate must skip cleanly when the review was skipped');
  assert.ok(content.includes('unresolved review thread(s)'), 'Must block merge with actionable error when threads exist');

  // AC10: Review prompt asset usage
  assert.ok(content.includes('stack: Custom'), 'Must use Custom stack');
  assert.ok(content.includes('custom_prompt: .github/agentic-code-reviewers-prompt.md'), 'Must pass review prompt asset');

  // AC16: Minimal permissions
  assert.ok(content.includes('contents: read'), 'Must request contents: read');
  assert.ok(content.includes('pull-requests: write'), 'Must request pull-requests: write');

  // AC17: Manual PR dispatch resolution
  assert.ok(content.includes('workflow_dispatch:'), 'Must support workflow_dispatch');
  assert.ok(content.includes('github.event.inputs.pr_number'), 'Must pass pr_number from workflow_dispatch to review-remote.yml');
});

test('AC11: Review prompt asset encoding SDW conformance checks', () => {
  assert.ok(fs.existsSync(promptMdPath), 'Prompt markdown file must exist');
  const content = fs.readFileSync(promptMdPath, 'utf8');

  // SDW conformance checks the reviewer must still enforce
  assert.ok(content.includes('harness'), 'Must check harness/vendor coupling');
  assert.ok(content.includes('Runtime dependency'), 'Must check zero external runtime dependencies');
  assert.ok(content.includes('git commit'), 'Must check version control operations safety');
  assert.ok(content.includes('Acceptance criterion'), 'Must check acceptance criteria conformance');

  // Behavioral gating and noise control
  assert.ok(content.includes('Maximum 6 findings'), 'Must cap findings per review');
  assert.ok(content.includes('ONE thread'), 'Must require one thread per defect class');
  assert.ok(content.includes('Documentation wording'), 'Must exclude documentation wording churn');
});

test('AC12, AC13, AC14 & AC18: Release and distribution workflow', () => {
  const content = fs.readFileSync(releaseYmlPath, 'utf8');

  // AC12: Trigger on v*.*.* tags
  assert.ok(content.includes("'v*.*.*'"), 'Must trigger on semantic version tags');
  assert.ok(content.includes('--mode=authoring'), 'Must validate specifications');
  assert.ok(content.includes('npm test'), 'Must execute unit test suite');
  assert.ok(content.includes('scripts/verify_skills.cjs'), 'Must check packaging verification');

  // AC13: Manual dispatch with verify_only option
  assert.ok(content.includes('workflow_dispatch:'), 'Must support manual dispatch');
  assert.ok(content.includes('verify_only'), 'Must provide verify_only input');

  // AC18: Distribution via npx skills without build artifacts
  assert.ok(content.includes('gh release create'), 'Must create GitHub release');
  assert.ok(!content.includes('upload-artifact') || !content.includes('dist/'), 'Must not publish build artifacts for npx skills distribution');
});

test('AC19: Documentation asset (.github/AUTOMATION.md)', () => {
  assert.ok(fs.existsSync(readmeMdPath), 'AUTOMATION.md must exist in .github/');
  const content = fs.readFileSync(readmeMdPath, 'utf8');

  assert.ok(content.includes('ci.yml'), 'Must document ci.yml');
  assert.ok(content.includes('agentic-code-review.yml'), 'Must document agentic-code-review.yml');
  assert.ok(content.includes('release.yml'), 'Must document release.yml');
  assert.ok(content.includes('SDW_CODE_REVIEW_ENGINE'), 'Must document review engine variable');
  assert.ok(content.includes('OPENCODE_API_KEY') && content.includes('CURSOR_API_KEY'), 'Must document required secrets');
  assert.ok(content.includes('Branch Protection'), 'Must document branch protection recommendations');
  assert.ok(content.includes('npx skills'), 'Must document skills distribution via npx skills');
});
}
