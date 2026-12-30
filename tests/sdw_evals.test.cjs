'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SKILLS_DIR = path.join(ROOT, 'skills');
const VALIDATOR = path.join(ROOT, 'scripts', 'validate_evals.cjs');

const CASE_KEYS = ['assertions', 'expected_output', 'id', 'prompt'];
const FIXTURE_SKILL = 'fixture-skill';

function productSkills() {
  assert.ok(fs.existsSync(SKILLS_DIR), 'skills/ exists');
  const dirs = fs.readdirSync(SKILLS_DIR, { withFileTypes: true })
    .filter(e => e.isDirectory() && fs.existsSync(path.join(SKILLS_DIR, e.name, 'SKILL.md')))
    .map(e => e.name);
  assert.ok(dirs.length >= 1, 'at least one product skill directory exists');
  return dirs;
}

function evalFile(skill) {
  return path.join(SKILLS_DIR, skill, 'evals', 'evals.json');
}

function liveEvals() {
  return productSkills().map(skill => {
    const file = evalFile(skill);
    assert.ok(fs.existsSync(file), `${skill}: eval file exists (${path.relative(ROOT, file)})`);
    return { skill, data: JSON.parse(fs.readFileSync(file, 'utf8')) };
  });
}

function loadValidator() {
  let mod;
  try {
    mod = require(VALIDATOR);
  } catch (err) {
    assert.fail(`scripts/validate_evals.cjs must be loadable: ${err.message}`);
  }
  assert.equal(typeof mod.validateEvals, 'function', 'exports validateEvals({ root })');
  return mod;
}

function runValidator(root) {
  return loadValidator().validateEvals({ root });
}

function errorsText(result) {
  assert.ok(Array.isArray(result.errors), 'validator reports an errors array');
  return result.errors.map(e => (typeof e === 'string' ? e : JSON.stringify(e))).join('\n');
}

function assertRejected(root, phrase) {
  const result = runValidator(root);
  assert.equal(result.ok, false, `ok is false for "${phrase}"`);
  assert.ok(errorsText(result).includes(phrase), `errors mention "${phrase}", got: ${errorsText(result)}`);
}

function fixtureRoot(options = {}) {
  const skillName = options.skillName || FIXTURE_SKILL;
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-evals-'));
  const skillDir = path.join(root, 'skills', skillName);
  fs.mkdirSync(path.join(skillDir, 'evals'), { recursive: true });
  const extraFrontmatter = options.frontmatter ? `${options.frontmatter}\n` : '';
  fs.writeFileSync(
    path.join(skillDir, 'SKILL.md'),
    `---\nname: ${skillName}\ndescription: fixture\n${extraFrontmatter}---\n# ${skillName}\n`,
    'utf8'
  );
  return root;
}

function withFixture(content, fn, options = {}) {
  const root = fixtureRoot(options);
  try {
    if (content !== undefined) {
      const file = path.join(root, 'skills', options.skillName || FIXTURE_SKILL, 'evals', 'evals.json');
      const body = typeof content === 'string' ? content : `${JSON.stringify(content, null, 2)}\n`;
      fs.writeFileSync(file, body, 'utf8');
    }
    fn(root);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

function baseEvals(skillName = FIXTURE_SKILL) {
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

// --- 00087 AC3-AC5 helpers: invocation, envelope, and assertable-case rules ---

// The assertable-case rule: every assertion of the second eval case must share
// at least one significant word (>= 4 chars, stopwords excluded) with that
// case's own prompt or expected_output.
const ASSERTABLE_STOPWORDS = new Set([
  'the', 'and', 'with', 'that', 'this', 'from', 'when', 'then', 'than', 'into',
  'only', 'also', 'must', 'have', 'will', 'shall', 'your', 'their', 'they',
  'them', 'over', 'each', 'such', 'more', 'most', 'some', 'any', 'all', 'for',
  'are', 'was', 'were', 'been', 'being', 'has', 'had', 'its', 'can', 'may',
  'should', 'would', 'could', 'while', 'where', 'which', 'what', 'who', 'whom',
  'whose', 'after', 'before', 'under', 'about', 'above', 'below', 'between',
  'other', 'same', 'very', 'just', 'does', 'done', 'not', 'but', 'you', 'our',
  'out', 'per', 'via'
]);

function significantTokens(text) {
  return new Set(
    String(text)
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(word => word.length >= 4 && !ASSERTABLE_STOPWORDS.has(word))
  );
}

function ungroundedAssertions(item) {
  const context = significantTokens(`${item.prompt} ${item.expected_output}`);
  return item.assertions.filter(assertion => {
    const words = significantTokens(assertion);
    return ![...words].some(word => context.has(word));
  });
}

function readInvocationNames(skill) {
  const skillMd = path.join(SKILLS_DIR, skill, 'SKILL.md');
  const content = fs.readFileSync(skillMd, 'utf8');
  const frontmatter = content.match(/^---\s*\n([\s\S]*?)\n---/);
  const names = [];
  if (frontmatter) {
    const lines = frontmatter[1].split('\n');
    for (let i = 0; i < lines.length; i++) {
      const inline = lines[i].match(/^invocation_names:\s*\[(.*)\]\s*$/);
      if (inline) {
        names.push(...inline[1].split(',').map(v => v.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean));
        continue;
      }
      if (/^invocation_names:\s*$/.test(lines[i])) {
        for (let j = i + 1; j < lines.length; j++) {
          const item = lines[j].match(/^\s+-\s*(.+?)\s*$/);
          if (!item) break;
          names.push(item[1].replace(/^['"]|['"]$/g, ''));
        }
      }
    }
  }
  return names.length > 0 ? names : [skill];
}

const SUBAGENT_DISPATCHING_SKILLS = [
  'sdw-batch',
  'sdw-code-review',
  'sdw-fixer',
  'sdw-retro',
  'sdw-run',
  'sdw-ship-pr'
];

const ENVELOPE_ASSERTION = /model|effort|current/i;

// --- Live tree: AC1 - AC6 ---

test('AC1: every product skill directory under skills/ provides evals/evals.json', () => {
  const skills = productSkills();
  for (const skill of skills) {
    assert.ok(fs.existsSync(evalFile(skill)), `${skill}: evals/evals.json exists`);
  }
});

test('AC2: each eval file declares skill_name equal to the folder and a non-empty evals array', () => {
  for (const { skill, data } of liveEvals()) {
    assert.deepEqual(Object.keys(data).sort(), ['evals', 'skill_name'], `${skill}: only skill_name and evals keys`);
    assert.equal(typeof data.skill_name, 'string', `${skill}: skill_name is a string`);
    assert.equal(data.skill_name, skill, `${skill}: skill_name matches the folder name`);
    assert.ok(Array.isArray(data.evals), `${skill}: evals is an array`);
    assert.ok(data.evals.length > 0, `${skill}: evals is non-empty`);
  }
});

test('AC3: each eval case declares exactly id, prompt, expected_output, and assertions', () => {
  for (const { skill, data } of liveEvals()) {
    data.evals.forEach((item, i) => {
      assert.deepEqual(
        Object.keys(item).sort(),
        CASE_KEYS,
        `${skill} case ${i}: exactly id, prompt, expected_output, assertions`
      );
      assert.equal(typeof item.prompt, 'string', `${skill} case ${i}: prompt is a string`);
      assert.ok(item.prompt.trim(), `${skill} case ${i}: prompt is non-empty`);
      assert.equal(typeof item.expected_output, 'string', `${skill} case ${i}: expected_output is a string`);
      assert.ok(item.expected_output.trim(), `${skill} case ${i}: expected_output is non-empty`);
      assert.ok(Array.isArray(item.assertions), `${skill} case ${i}: assertions is an array`);
    });
  }
});

test('AC4: every skill has at least two eval cases', () => {
  for (const { skill, data } of liveEvals()) {
    assert.ok(data.evals.length >= 2, `${skill}: at least 2 eval cases (got ${data.evals.length})`);
  }
});

test('AC5: every eval case has at least three non-empty assertions', () => {
  for (const { skill, data } of liveEvals()) {
    data.evals.forEach((item, i) => {
      assert.ok(item.assertions.length >= 3, `${skill} case ${i}: at least 3 assertions (got ${item.assertions.length})`);
      item.assertions.forEach((a, j) => {
        assert.equal(typeof a, 'string', `${skill} case ${i} assertion ${j}: is a string`);
        assert.ok(a.trim(), `${skill} case ${i} assertion ${j}: is non-empty`);
      });
    });
  }
});

test('AC6: ids are unique integers starting at 1 within each eval file', () => {
  for (const { skill, data } of liveEvals()) {
    const ids = data.evals.map(item => item.id);
    ids.forEach((id, i) => assert.ok(Number.isInteger(id), `${skill} case ${i}: integer id (got ${JSON.stringify(id)})`));
    assert.equal(new Set(ids).size, ids.length, `${skill}: ids are unique`);
    assert.deepEqual(
      [...ids].sort((a, b) => a - b),
      ids.map((_, i) => i + 1),
      `${skill}: ids start at 1 and run consecutively`
    );
  }
});

// --- CLI: AC7 ---

test('AC7: node scripts/validate_evals.cjs validates every eval file and prints the count', () => {
  assert.ok(fs.existsSync(VALIDATOR), 'scripts/validate_evals.cjs exists');
  const expectedFiles = productSkills().filter(skill => fs.existsSync(evalFile(skill))).length;
  const out = execFileSync(process.execPath, [VALIDATOR], { cwd: ROOT, encoding: 'utf8' });
  const match = /Validated (\d+) eval files across (\d+) skills/.exec(out);
  assert.ok(match, `prints "Validated <N> eval files across <M> skills", got: ${out.trim()}`);
  assert.equal(Number(match[1]), expectedFiles, 'validated file count matches the eval files on disk');
  assert.ok(Number(match[2]) >= 1, 'reports at least one skill');
});

// --- Control: a compliant fixture is accepted ---

test('control: a contract-compliant eval file passes validateEvals', () => {
  withFixture(baseEvals(), root => {
    const result = runValidator(root);
    assert.equal(result.ok, true, `compliant fixture accepted, got: ${result.ok ? '' : errorsText(result)}`);
  });
});

// --- Negative fixtures: AC1 - AC6 enforcement ---

test('AC1 (negative): missing skills/sdw-run/evals/evals.json fails with "missing eval file"', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-evals-'));
  try {
    const skillDir = path.join(root, 'skills', 'sdw-run');
    fs.mkdirSync(skillDir, { recursive: true });
    fs.writeFileSync(path.join(skillDir, 'SKILL.md'), '---\nname: sdw-run\ndescription: fixture\n---\n# sdw-run\n', 'utf8');
    assertRejected(root, 'missing eval file');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC1 (negative): malformed eval JSON is rejected', () => {
  withFixture('{ not json', root => {
    const result = runValidator(root);
    assert.equal(result.ok, false, 'fails closed on bad JSON');
    assert.ok(errorsText(result).includes('evals.json'), 'names the eval file');
  });
});

test('AC2 (negative): skill_name that differs from the folder fails with "skill_name mismatch"', () => {
  const data = baseEvals();
  data.skill_name = 'other-skill';
  withFixture(data, root => assertRejected(root, 'skill_name mismatch'));
});

test('AC2 (negative): an empty evals array fails', () => {
  const data = baseEvals();
  data.evals = [];
  withFixture(data, root => {
    const result = runValidator(root);
    assert.equal(result.ok, false, 'empty evals rejected');
  });
});

test('AC3 (negative): an unknown key inside an eval case fails with "unknown key"', () => {
  const data = baseEvals();
  data.evals[0].notes = 'extra';
  withFixture(data, root => assertRejected(root, 'unknown key'));
});

test('AC4 (negative): a single eval case fails with "fewer than 2 eval cases"', () => {
  const data = baseEvals();
  data.evals = data.evals.slice(0, 1);
  withFixture(data, root => assertRejected(root, 'fewer than 2 eval cases'));
});

test('AC5 (negative): two assertions fail with "fewer than 3 assertions"', () => {
  const data = baseEvals();
  data.evals[0].assertions = ['only one'];
  withFixture(data, root => assertRejected(root, 'fewer than 3 assertions'));
});

test('AC5 (negative): an empty assertion fails with "empty assertion"', () => {
  const data = baseEvals();
  data.evals[0].assertions[1] = '   ';
  withFixture(data, root => assertRejected(root, 'empty assertion'));
});

test('AC6 (negative): duplicate ids fail with "invalid id"', () => {
  const data = baseEvals();
  data.evals[1].id = 1;
  withFixture(data, root => assertRejected(root, 'invalid id'));
});

test('AC6 (negative): a non-integer id fails with "invalid id"', () => {
  const data = baseEvals();
  data.evals[0].id = '1';
  withFixture(data, root => assertRejected(root, 'invalid id'));
});

test('AC6 (negative): a zero id fails with "invalid id"', () => {
  const data = baseEvals();
  data.evals[0].id = 0;
  withFixture(data, root => assertRejected(root, 'invalid id'));
});

// --- AC8: CLI failures exit non-zero and name the file and failing field ---

function runValidatorCli(args) {
  try {
    const stdout = execFileSync(process.execPath, [VALIDATOR, ...args], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe']
    });
    return { status: 0, stdout, stderr: '' };
  } catch (err) {
    return {
      status: typeof err.status === 'number' ? err.status : 1,
      stdout: err.stdout || '',
      stderr: err.stderr || ''
    };
  }
}

function fixtureSkillOnlyRoot() {
  const root = fixtureRoot();
  fs.rmSync(path.join(root, 'skills', FIXTURE_SKILL, 'evals'), { recursive: true, force: true });
  return root;
}

test('AC8: a missing eval file exits non-zero and names the file and "file" field', () => {
  const root = fixtureSkillOnlyRoot();
  try {
    const result = runValidatorCli(['--root', root]);
    assert.notEqual(result.status, 0, 'missing eval file exits non-zero');
    assert.ok(
      result.stderr.includes(`skills/${FIXTURE_SKILL}/evals/evals.json`),
      `names the missing eval file, got: ${result.stderr.trim()}`
    );
    assert.match(result.stderr, /evals\.json: file:/, 'names the failing field');
    assert.match(result.stderr, /missing eval file/, 'reports the reason');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC8: an unreadable eval file exits non-zero and names the file', t => {
  if (typeof process.getuid === 'function' && process.getuid() === 0) {
    t.skip('running as root; permission bits cannot make a file unreadable');
    return;
  }
  const root = fixtureRoot();
  try {
    const file = path.join(root, 'skills', FIXTURE_SKILL, 'evals', 'evals.json');
    fs.writeFileSync(file, `${JSON.stringify(baseEvals(), null, 2)}\n`, 'utf8');
    fs.chmodSync(file, 0o000);
    const result = runValidatorCli(['--root', root]);
    assert.notEqual(result.status, 0, 'unreadable eval file exits non-zero');
    assert.ok(
      result.stderr.includes(`skills/${FIXTURE_SKILL}/evals/evals.json`),
      `names the unreadable file, got: ${result.stderr.trim()}`
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC8: a contract violation exits non-zero and names the file, field, and key', () => {
  const data = baseEvals();
  data.evals[0].notes = 'extra';
  withFixture(data, root => {
    const result = runValidatorCli(['--root', root]);
    assert.notEqual(result.status, 0, 'contract violation exits non-zero');
    assert.ok(
      result.stderr.includes(`skills/${FIXTURE_SKILL}/evals/evals.json`),
      `names the offending file, got: ${result.stderr.trim()}`
    );
    assert.match(result.stderr, /evals\[0\]: notes: unknown key/, 'names the failing field and key');
  });
});

test('AC8: violations in every offending file are named in one pass', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-evals-'));
  try {
    for (const skill of ['alpha-skill', 'beta-skill']) {
      const skillDir = path.join(root, 'skills', skill);
      fs.mkdirSync(path.join(skillDir, 'evals'), { recursive: true });
      fs.writeFileSync(path.join(skillDir, 'SKILL.md'), `---\nname: ${skill}\ndescription: fixture\n---\n# ${skill}\n`, 'utf8');
      const data = baseEvals();
      data.skill_name = skill;
      data.evals[0].notes = 'extra';
      fs.writeFileSync(path.join(skillDir, 'evals', 'evals.json'), `${JSON.stringify(data, null, 2)}\n`, 'utf8');
    }
    const result = runValidatorCli(['--root', root]);
    assert.notEqual(result.status, 0, 'both violations make the run fail');
    assert.match(result.stderr, /alpha-skill\/evals\/evals\.json/, 'names the first offending file');
    assert.match(result.stderr, /beta-skill\/evals\/evals\.json/, 'names the second offending file');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// --- AC9: verify_skills runs eval validation and fails packaging ---

function runVerifyCli(args) {
  try {
    const stdout = execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'verify_skills.cjs'), ...args], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe']
    });
    return { status: 0, stdout, stderr: '' };
  } catch (err) {
    return {
      status: typeof err.status === 'number' ? err.status : 1,
      stdout: err.stdout || '',
      stderr: err.stderr || ''
    };
  }
}

function verifyFixtureRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-verify-'));
  const skillDir = path.join(root, 'skills', FIXTURE_SKILL);
  fs.mkdirSync(path.join(skillDir, 'references'), { recursive: true });
  fs.mkdirSync(path.join(skillDir, 'scripts'), { recursive: true });
  fs.writeFileSync(
    path.join(skillDir, 'SKILL.md'),
    [
      '---',
      `name: ${FIXTURE_SKILL}`,
      'description: fixture skill',
      'invocation_names:',
      `  - ${FIXTURE_SKILL}`,
      '---',
      `# ${FIXTURE_SKILL}`,
      '',
      `> When this skill is loaded, output "${FIXTURE_SKILL} loaded."`,
      '> Version: read `version` from `package.json` and render it as `v<version>`.',
      ''
    ].join('\n'),
    'utf8'
  );
  return root;
}

test('AC9: verify_skills verify reports eval validation before its PASS line', () => {
  const result = runVerifyCli(['verify']);
  assert.equal(result.status, 0, `live verify passes, got exit ${result.status}: ${result.stderr.trim()}`);
  assert.match(result.stdout, /eval/i, 'verify output mentions eval validation');
  assert.match(result.stdout, /\d+/, 'verify output includes the validated eval count');
});

test('AC9: verify_skills fails packaging when a skill eval file is missing', () => {
  const root = verifyFixtureRoot();
  try {
    const plain = runVerifyCli(['--root', root]);
    assert.notEqual(plain.status, 0, 'plain packaging invocation fails on missing evals');
    assert.match(plain.stderr, /eval/i, `error names the eval violation, got: ${plain.stderr.trim()}`);
    const result = runVerifyCli(['verify', '--root', root]);
    assert.notEqual(result.status, 0, 'missing evals fails packaging verification');
    assert.match(result.stderr, /eval/i, `error names the eval violation, got: ${result.stderr.trim()}`);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC9: verify_skills fails packaging when a skill eval file is malformed', () => {
  const root = verifyFixtureRoot();
  try {
    const skillDir = path.join(root, 'skills', FIXTURE_SKILL);
    fs.mkdirSync(path.join(skillDir, 'evals'), { recursive: true });
    const data = baseEvals();
    data.evals = data.evals.slice(0, 1);
    fs.writeFileSync(path.join(skillDir, 'evals', 'evals.json'), `${JSON.stringify(data, null, 2)}\n`, 'utf8');
    const result = runVerifyCli(['verify', '--root', root]);
    assert.notEqual(result.status, 0, 'malformed evals fails packaging verification');
    assert.match(result.stderr, /evals\/evals\.json/, 'error names the eval file');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// --- AC10: --json emits structured results ---

function parseJsonStdout(result) {
  try {
    return JSON.parse(result.stdout);
  } catch (err) {
    assert.fail(`--json must emit parseable JSON on stdout: ${err.message}; got: ${result.stdout.trim()}`);
  }
}

test('AC10: node scripts/validate_evals.cjs --json emits ok, files, skills, and errors', () => {
  const expectedFiles = productSkills().filter(skill => fs.existsSync(evalFile(skill))).length;
  const result = runValidatorCli(['--json']);
  assert.equal(result.status, 0, `live JSON validation exits 0, got: ${result.stderr.trim()}`);
  const payload = parseJsonStdout(result);
  assert.equal(payload.ok, true, 'ok is true on the live tree');
  assert.equal(typeof payload.files, 'number', 'files is a number');
  assert.equal(payload.files, expectedFiles, 'files counts the validated eval files');
  assert.equal(typeof payload.skills, 'number', 'skills is a number');
  assert.equal(payload.skills, productSkills().length, 'skills counts the product skills');
  assert.ok(Array.isArray(payload.errors), 'errors is an array');
  assert.equal(payload.errors.length, 0, 'errors is empty when validation passes');
});

test('AC10: --json reports violating files in errors and exits non-zero', () => {
  const data = baseEvals();
  data.skill_name = 'other-skill';
  withFixture(data, root => {
    const result = runValidatorCli(['--root', root, '--json']);
    assert.notEqual(result.status, 0, 'violations exit non-zero in JSON mode');
    const payload = parseJsonStdout(result);
    assert.equal(payload.ok, false, 'ok is false');
    assert.equal(payload.files, 1, 'files counts the inspected eval file');
    assert.equal(payload.skills, 1, 'skills counts the skill directories');
    assert.ok(Array.isArray(payload.errors) && payload.errors.length > 0, 'errors is non-empty');
    const text = payload.errors.map(e => (typeof e === 'string' ? e : JSON.stringify(e))).join('\n');
    assert.match(text, /skill_name mismatch/, 'errors carry the failing reason');
  });
});

// --- AC11: harness-neutral prompts, outputs, and assertions ---

const FORBIDDEN_EVAL_PATTERNS = [
  { name: 'absolute POSIX consumer path', re: /(^|[\s"'(])\/(?:home|Users|root|tmp|var|opt|mnt|Volumes)\// },
  { name: 'absolute Windows consumer path', re: /[A-Za-z]:[\\/]/ },
  { name: 'model or harness name', re: /\b(?:claude|chatgpt|gpt-[0-9]|deepseek|gemini|llama|copilot|windsurf|opencode|cursor)\b/i },
  { name: 'product version number', re: /\bv?\d+\.\d+\.\d+\b/ }
];

test('AC11: eval prompts and assertions stay harness-neutral', () => {
  for (const { skill, data } of liveEvals()) {
    data.evals.forEach((item, i) => {
      const text = [item.prompt, item.expected_output, ...item.assertions].join('\n');
      for (const { name, re } of FORBIDDEN_EVAL_PATTERNS) {
        assert.ok(!re.test(text), `${skill} case ${i}: contains a forbidden ${name}`);
      }
    });
  }
});

test('AC11: eval text uses project-relative placeholders rather than host paths', () => {
  for (const { skill, data } of liveEvals()) {
    data.evals.forEach((item, i) => {
      const text = [item.prompt, item.expected_output, ...item.assertions].join('\n');
      assert.ok(!/(^|\s)~\/|\$HOME/.test(text), `${skill} case ${i}: uses a host home path`);
    });
  }
});

// --- AC12: doctor documentation and link ---

const EVALS_DOC = path.join(ROOT, 'skills', 'sdw-doctor', 'references', 'evals.md');

test('AC12: skills/sdw-doctor/references/evals.md documents location, contract, and authoring rules', () => {
  assert.ok(fs.existsSync(EVALS_DOC), 'skills/sdw-doctor/references/evals.md exists');
  const doc = fs.readFileSync(EVALS_DOC, 'utf8');
  assert.match(doc, /evals\/evals\.json/, 'documents the eval file location');
  for (const field of ['skill_name', 'evals', 'assertions', 'expected_output', 'id']) {
    assert.match(doc, new RegExp(field), `documents the ${field} field`);
  }
  assert.match(doc, /hand[- ]author|by hand/i, 'documents hand-authoring');
  assert.match(doc, /no (?:bulk )?generator|never (?:use|run) a (?:bulk )?generator/i, 'documents the generator prohibition');
});

test('AC12: skills/sdw-doctor/SKILL.md links references/evals.md', () => {
  const skill = fs.readFileSync(path.join(ROOT, 'skills', 'sdw-doctor', 'SKILL.md'), 'utf8');
  assert.match(skill, /references\/evals\.md/, 'doctor skill links the eval authoring reference');
});

// --- AC13: no bulk eval generator ---

const GENERATOR_NAME = /eval[^/]*(?:generate|generator|regen|refresh|scaffold|sync|rewrite|write|update)|(?:generate|generator|regen|refresh|scaffold|rewrite)[^/]*eval/i;

test('AC13: repository scripts expose no bulk eval generator', () => {
  const scriptDirs = [path.join(ROOT, 'scripts'), path.join(ROOT, 'bin')];
  for (const dir of scriptDirs) {
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir)) {
      assert.ok(!GENERATOR_NAME.test(name), `${path.relative(ROOT, path.join(dir, name))} looks like a bulk eval generator`);
    }
  }
});

test('AC13: skill scripts expose no bulk eval generator', () => {
  for (const skill of productSkills()) {
    const dir = path.join(SKILLS_DIR, skill, 'scripts');
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir)) {
      assert.ok(!GENERATOR_NAME.test(name), `skills/${skill}/scripts/${name} looks like a bulk eval generator`);
    }
  }
});

test('AC13: package.json defines no eval generation command and the validator exports no generator', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  for (const [name, command] of Object.entries(pkg.scripts || {})) {
    const text = `${name} ${command}`;
    const evalGenerator = /eval/i.test(text) && /(generate|regen|refresh|scaffold|rewrite|write)/i.test(text);
    assert.ok(!evalGenerator, `package.json script "${name}" looks like a bulk eval generator`);
  }
  const mod = loadValidator();
  for (const exportName of Object.keys(mod)) {
    assert.ok(
      !/(generate|regen|refresh|scaffold|rewrite|write)/i.test(exportName),
      `validate_evals.cjs export "${exportName}" looks like a bulk eval generator`
    );
  }
});

// --- 00087 AC3: eval case prompts must name an invocation entry ---

test('00087-AC3: a case prompt that names no invocation entry fails with "missing invocation"', () => {
  const data = baseEvals();
  data.evals[0].prompt = 'Handle the primary flow without naming the skill.';
  withFixture(data, root => assertRejected(root, 'missing invocation'));
});

test('00087-AC3: the second case is checked as well as the first', () => {
  const data = baseEvals();
  data.evals[1].prompt = 'Hold the request and report the deferral.';
  withFixture(data, root => assertRejected(root, 'missing invocation'));
});

test('00087-AC3: a prompt naming any declared invocation entry is accepted', () => {
  const data = baseEvals();
  data.evals[0].prompt = 'Ask fixture-run to run its primary flow.';
  withFixture(
    data,
    root => {
      const result = runValidator(root);
      assert.equal(result.ok, true, `invocation entry accepted, got: ${errorsText(result)}`);
    },
    { frontmatter: 'invocation_names:\n  - fixture-skill\n  - fixture-run' }
  );
});

test('00087-AC3: the folder name is the invocation fallback when none is declared', () => {
  withFixture(baseEvals('plain-skill'), root => {
    const result = runValidator(root);
    assert.equal(result.ok, true, `folder-name fallback accepted, got: ${errorsText(result)}`);
  }, { skillName: 'plain-skill' });
});

test('00087-AC3 (live): every eval case prompt names one of its skill invocation entries', () => {
  const offenders = [];
  for (const { skill, data } of liveEvals()) {
    const entries = readInvocationNames(skill);
    for (const item of data.evals) {
      if (!entries.some(entry => item.prompt.includes(entry))) {
        offenders.push(`${skill} case ${item.id}: ${item.prompt}`);
      }
    }
  }
  assert.deepEqual(offenders, [], 'every eval prompt must name an invocation entry');
});

// --- 00087 AC4: subagent-dispatching skills assert their dispatch envelope ---

test('00087-AC4: a dispatching skill without an envelope assertion fails with "missing envelope assertion"', () => {
  const data = baseEvals('sdw-run');
  withFixture(data, root => assertRejected(root, 'missing envelope assertion'), { skillName: 'sdw-run' });
});

test('00087-AC4: an assertion naming the envelope model satisfies the rule', () => {
  const data = baseEvals('sdw-run');
  data.evals[0].assertions.push('Honors the model and effort resolved in the dispatch envelope');
  withFixture(data, root => {
    const result = runValidator(root);
    assert.equal(result.ok, true, `envelope assertion accepted, got: ${errorsText(result)}`);
  }, { skillName: 'sdw-run' });
});

test('00087-AC4: an assertion naming "current" satisfies the rule', () => {
  const data = baseEvals('sdw-fixer');
  data.evals[0].assertions.push('Uses the current model and effort when the dispatch envelope omits them');
  withFixture(data, root => {
    const result = runValidator(root);
    assert.equal(result.ok, true, `current envelope accepted, got: ${errorsText(result)}`);
  }, { skillName: 'sdw-fixer' });
});

test('00087-AC4 (live): every subagent-dispatching skill asserts its dispatch envelope', () => {
  const offenders = [];
  for (const skill of SUBAGENT_DISPATCHING_SKILLS) {
    const file = evalFile(skill);
    assert.ok(fs.existsSync(file), `${skill}: eval file exists`);
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    const assertions = data.evals.flatMap(item => item.assertions);
    if (!assertions.some(assertion => ENVELOPE_ASSERTION.test(assertion))) offenders.push(skill);
  }
  assert.deepEqual(offenders, [], 'dispatching skills must assert model, effort, or current');
});

// --- 00087 AC5: second cases only assert what their own prompt can trigger ---

test('00087-AC5: an ungrounded assertion in the second case fails as not assertable', () => {
  const data = baseEvals();
  data.evals[1].assertions.push('Changes no files');
  withFixture(data, root => {
    const result = runValidator(root);
    assert.equal(result.ok, false, 'ungrounded second-case assertion is rejected');
    const text = errorsText(result);
    assert.match(text, /evals\[1\]/, `error names the second case, got: ${text}`);
    assert.match(text, /assertable/i, `error names the assertable rule, got: ${text}`);
  });
});

test('00087-AC5: the rule applies to the second case only', () => {
  const data = baseEvals();
  data.evals[0].assertions.push('Changes no files');
  withFixture(data, root => {
    const result = runValidator(root);
    assert.equal(result.ok, true, `first case is out of scope, got: ${errorsText(result)}`);
  });
});

test('00087-AC5 (live): every second eval case only asserts what its prompt or expected output triggers', () => {
  const offenders = [];
  for (const { skill, data } of liveEvals()) {
    const second = data.evals.find(item => item.id === 2);
    assert.ok(second, `${skill}: has a second eval case`);
    for (const assertion of ungroundedAssertions(second)) {
      offenders.push(`${skill} case 2: ${assertion}`);
    }
  }
  assert.deepEqual(offenders, [], 'second-case assertions must share a word with their own prompt or expected output');
});

// --- 00087 AC6: ids are unique integers that start at 1 and run consecutively ---

test('00087-AC6: a gap in the id sequence fails with "invalid id"', () => {
  const data = baseEvals();
  data.evals[1].id = 3;
  withFixture(data, root => assertRejected(root, 'invalid id'));
});

test('00087-AC6: ids that do not start at 1 fail with "invalid id"', () => {
  const data = baseEvals();
  data.evals.forEach((item, index) => {
    item.id = index + 2;
  });
  withFixture(data, root => assertRejected(root, 'invalid id'));
});

test('00087-AC6: a compliant 1..N sequence is accepted', () => {
  const data = baseEvals();
  data.evals.push({
    id: 3,
    prompt: `Ask ${FIXTURE_SKILL} to report its third case.`,
    expected_output: 'The third case is reported.',
    assertions: ['Reports the third case', 'Uses the consecutive id', 'Keeps the sequence intact']
  });
  withFixture(data, root => {
    const result = runValidator(root);
    assert.equal(result.ok, true, `consecutive 1..3 accepted, got: ${errorsText(result)}`);
  });
});

// --- 00087 AC9: the doctor reference documents the three authoring rules ---

test('00087-AC9: evals.md documents the invocation-name rule', () => {
  assert.ok(fs.existsSync(EVALS_DOC), 'skills/sdw-doctor/references/evals.md exists');
  const doc = fs.readFileSync(EVALS_DOC, 'utf8');
  assert.match(doc, /invocation_names/, 'names the invocation_names frontmatter key');
  assert.match(doc, /prompt/i, 'states the rule applies to the case prompt');
});

test('00087-AC9: evals.md documents the consecutive-id rule', () => {
  const doc = fs.readFileSync(EVALS_DOC, 'utf8');
  assert.match(doc, /consecutive/i, 'states that ids run consecutively');
  assert.match(doc, /start(?:s|ing)? at 1/i, 'states that ids start at 1');
});

test('00087-AC9: evals.md documents the assertable-case rule', () => {
  const doc = fs.readFileSync(EVALS_DOC, 'utf8');
  assert.match(doc, /assertable/i, 'names the assertable-case rule');
  assert.match(doc, /second case/i, 'states that the rule applies to the second case');
});
