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

function fixtureRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-evals-'));
  const skillDir = path.join(root, 'skills', FIXTURE_SKILL);
  fs.mkdirSync(path.join(skillDir, 'evals'), { recursive: true });
  fs.writeFileSync(
    path.join(skillDir, 'SKILL.md'),
    `---\nname: ${FIXTURE_SKILL}\ndescription: fixture\n---\n# ${FIXTURE_SKILL}\n`,
    'utf8'
  );
  return root;
}

function withFixture(content, fn) {
  const root = fixtureRoot();
  try {
    if (content !== undefined) {
      const file = path.join(root, 'skills', FIXTURE_SKILL, 'evals', 'evals.json');
      const body = typeof content === 'string' ? content : `${JSON.stringify(content, null, 2)}\n`;
      fs.writeFileSync(file, body, 'utf8');
    }
    fn(root);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

function baseEvals() {
  return {
    skill_name: FIXTURE_SKILL,
    evals: [
      {
        id: 1,
        prompt: 'Invoke the skill with its primary flow.',
        expected_output: 'The primary flow completes and reports its gate.',
        assertions: ['Loads the skill', 'Runs the gate', 'Reports the outcome']
      },
      {
        id: 2,
        prompt: 'Hold the request and report the deferral.',
        expected_output: 'The request is refused and the deferral is reported.',
        assertions: ['Refuses the hold', 'Reports deferred actions', 'Changes no files']
      }
    ]
  };
}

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
