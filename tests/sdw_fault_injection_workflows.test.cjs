'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const CLI = path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'fault_injection.cjs');
const DOGFOOD_CATALOG = path.join(REPO_ROOT, '.sdw', 'faults.json');
const DOGFOOD_GUARD = 'SDW_FAULT_INJECTION_DOGFOOD';

function sha256(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function removeTree(dir) {
  if (!dir) return;
  try {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  } catch (_) {}
}

function countOccurrences(haystack, needle) {
  let count = 0;
  let idx = haystack.indexOf(needle);
  while (idx !== -1) {
    count += 1;
    idx = haystack.indexOf(needle, idx + 1);
  }
  return count;
}

const LIB_SOURCE = `'use strict';
function isAllowed(score, min) { return score >= min; }
module.exports = { isAllowed };
`;

const AMBIGUOUS_SOURCE = `'use strict';
function isAllowed(score, min) { return score >= min; }
function isAllowedAgain(score, min) { return score >= min; }
module.exports = { isAllowed, isAllowedAgain };
`;

const UNUSED_SOURCE = `'use strict';
module.exports = { label: 'original' };
`;

const LIB_TEST_SOURCE = `'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { isAllowed } = require('./lib.js');
test('gate allows equal score', () => { assert.equal(isAllowed(8, 8), true); });
test('gate rejects below-min score', () => { assert.equal(isAllowed(7, 8), false); });
`;

function createFixture(faults, files = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-fault-injection-workflows-'));
  try {
    const all = {
      'lib.js': LIB_SOURCE,
      'unused.js': UNUSED_SOURCE,
      'lib.test.cjs': LIB_TEST_SOURCE,
      'README.md': '# fixture\n',
      ...files
    };
    for (const [name, content] of Object.entries(all)) {
      fs.writeFileSync(path.join(dir, name), content, 'utf8');
    }
    fs.writeFileSync(path.join(dir, 'faults.json'), `${JSON.stringify({ faults }, null, 2)}\n`, 'utf8');
    return { dir, catalog: path.join(dir, 'faults.json') };
  } catch (err) {
    removeTree(dir);
    throw err;
  }
}

function snapshotTree(root) {
  const entries = [];
  const walk = (absDir, relDir) => {
    for (const name of fs.readdirSync(absDir).sort()) {
      const rel = relDir ? `${relDir}/${name}` : name;
      const abs = path.join(absDir, name);
      if (fs.lstatSync(abs).isDirectory()) walk(abs, rel);
      else entries.push(`${rel}:${sha256(fs.readFileSync(abs))}`);
    }
  };
  walk(root, '');
  return entries;
}

function runFaultInjection(root, catalog, extraArgs = [], extraEnv = {}) {
  assert.ok(fs.existsSync(CLI), 'CLI anchor exists at skills/sdw-run/scripts/fault_injection.cjs');
  const env = { ...process.env, ...extraEnv };
  delete env.NODE_TEST_CONTEXT;
  const proc = spawnSync(process.execPath, [CLI, '--root', root, '--faults', catalog, ...extraArgs], {
    cwd: root,
    encoding: 'utf8',
    timeout: 120000,
    env
  });
  assert.equal(proc.error, undefined, proc.error ? proc.error.message : '');
  const stdout = proc.stdout || '';
  const stderr = proc.stderr || '';
  return { status: proc.status, stdout, stderr, output: `${stdout}\n${stderr}` };
}

function parseJsonStdout(result) {
  assert.doesNotMatch(result.output, /Cannot find module/, 'failure must not be the missing CLI module');
  return JSON.parse(result.stdout.trim());
}

function faultEntries(report) {
  assert.ok(report && Array.isArray(report.faults), '--json report carries a faults array');
  return report.faults;
}

test('00116 AC4: absent anchor exits 2, is invalid, and changes no file', () => {
  const fault = {
    id: 'absent-anchor',
    file: 'lib.js',
    anchor: 'score > min-absent',
    replacement: 'score < min-absent',
    testCommand: 'node --test lib.test.cjs'
  };
  const fx = createFixture([fault]);
  try {
    const beforeContent = fs.readFileSync(path.join(fx.dir, 'lib.js'), 'utf8');
    assert.equal(countOccurrences(beforeContent, fault.anchor), 0, 'fixture sanity: anchor is absent');
    const beforeTree = snapshotTree(fx.dir);
    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
    assert.equal(result.status, 2, result.output);
    const entries = faultEntries(parseJsonStdout(result));
    assert.equal(entries.length, 1);
    assert.equal(entries[0].id, 'absent-anchor');
    assert.equal(entries[0].status, 'invalid');
    assert.equal(entries[0].detected, false);
    assert.equal(entries[0].restored, true);
    assert.match(entries[0].error || '', /absent-anchor/, `error names the fault: ${entries[0].error}`);
    assert.match(entries[0].error || '', /anchor/i, `error names the anchor problem: ${entries[0].error}`);
    assert.match(entries[0].error || '', /0 times/, `error reports 0 occurrences: ${entries[0].error}`);
    assert.equal(fs.readFileSync(path.join(fx.dir, 'lib.js'), 'utf8'), beforeContent);
    assert.deepEqual(snapshotTree(fx.dir), beforeTree, 'absent-anchor run changed a file byte');
  } finally {
    removeTree(fx.dir);
  }
});

test('00116 AC4: ambiguous anchor (2 occurrences) exits 2, is invalid, and changes no file', () => {
  const fault = {
    id: 'ambiguous-anchor',
    file: 'lib.js',
    anchor: 'score >= min',
    replacement: 'score < min',
    testCommand: 'node --test lib.test.cjs'
  };
  const fx = createFixture([fault], { 'lib.js': AMBIGUOUS_SOURCE });
  try {
    const beforeContent = fs.readFileSync(path.join(fx.dir, 'lib.js'), 'utf8');
    assert.equal(countOccurrences(beforeContent, fault.anchor), 2, 'fixture sanity: anchor occurs twice');
    const beforeTree = snapshotTree(fx.dir);
    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
    assert.equal(result.status, 2, result.output);
    const entries = faultEntries(parseJsonStdout(result));
    assert.equal(entries.length, 1);
    assert.equal(entries[0].id, 'ambiguous-anchor');
    assert.equal(entries[0].status, 'invalid');
    assert.equal(entries[0].detected, false);
    assert.equal(entries[0].restored, true);
    assert.match(entries[0].error || '', /ambiguous-anchor/, `error names the fault: ${entries[0].error}`);
    assert.match(entries[0].error || '', /anchor/i, `error names the anchor problem: ${entries[0].error}`);
    assert.match(entries[0].error || '', /2 times/, `error reports 2 occurrences: ${entries[0].error}`);
    // In particular the first occurrence must not have been mutated.
    assert.equal(fs.readFileSync(path.join(fx.dir, 'lib.js'), 'utf8'), beforeContent);
    assert.deepEqual(snapshotTree(fx.dir), beforeTree, 'ambiguous-anchor run changed a file byte');
  } finally {
    removeTree(fx.dir);
  }
});

const UNVERIFIED_REQUIREMENT = "REQ-AC5: unused.js label remains 'original'";

test('00116 AC5: undetected fault exits 1 and names the requirement as unverified in the --json report', () => {
  const fault = {
    id: 'undetected-unused-label',
    file: 'unused.js',
    anchor: "'original'",
    replacement: "'mutated'",
    testCommand: 'node --test lib.test.cjs',
    requirement: UNVERIFIED_REQUIREMENT
  };
  const fx = createFixture([fault]);
  try {
    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
    assert.equal(result.status, 1, result.output);
    const report = parseJsonStdout(result);
    const entries = faultEntries(report);
    assert.equal(entries.length, 1);
    const entry = entries[0];
    assert.equal(entry.id, 'undetected-unused-label');
    assert.equal(entry.status, 'undetected');
    assert.equal(entry.detected, false);
    assert.equal(entry.exitCode, 0, 'the fixture test command genuinely passes despite the fault');
    assert.deepEqual(entry.failingTests, []);
    assert.equal(entry.unverified, true);
    assert.equal(entry.requirement, UNVERIFIED_REQUIREMENT);
    assert.equal(report.summary.undetected, 1);
    assert.ok(result.output.includes(UNVERIFIED_REQUIREMENT), `report names the requirement: ${result.output}`);
    assert.match(result.output, /unverified/i, `report names the requirement as unverified: ${result.output}`);
  } finally {
    removeTree(fx.dir);
  }
});

test('00116 AC5: undetected fault exits 1 and names the requirement as unverified on the console', () => {
  const fault = {
    id: 'undetected-unused-label',
    file: 'unused.js',
    anchor: "'original'",
    replacement: "'mutated'",
    testCommand: 'node --test lib.test.cjs',
    requirement: UNVERIFIED_REQUIREMENT
  };
  const fx = createFixture([fault]);
  try {
    const result = runFaultInjection(fx.dir, fx.catalog, []);
    assert.equal(result.status, 1, result.output);
    assert.ok(
      result.stdout.includes(`UNVERIFIED: requirement unverified: ${UNVERIFIED_REQUIREMENT}`),
      `console names the requirement as unverified: ${result.output}`
    );
    assert.match(result.stdout, /summary: detected=0 undetected=1 invalid=0/, `console summary: ${result.output}`);
  } finally {
    removeTree(fx.dir);
  }
});

test('00116 AC5: a non-zero test exit with no named failing test is undetected and unverified', () => {
  const fault = {
    id: 'exit-without-failing-test',
    file: 'unused.js',
    anchor: "'original'",
    replacement: "'mutated'",
    testCommand: 'node -e "process.exit(3)"',
    requirement: UNVERIFIED_REQUIREMENT
  };
  const fx = createFixture([fault]);
  try {
    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
    assert.equal(result.status, 1, result.output);
    const entries = faultEntries(parseJsonStdout(result));
    assert.equal(entries.length, 1);
    assert.equal(entries[0].id, 'exit-without-failing-test');
    assert.equal(entries[0].status, 'undetected');
    assert.equal(entries[0].detected, false);
    assert.equal(entries[0].exitCode, 3);
    assert.deepEqual(entries[0].failingTests, []);
    assert.equal(entries[0].unverified, true);
    assert.ok(result.output.includes(UNVERIFIED_REQUIREMENT), `report names the requirement: ${result.output}`);
    assert.match(result.output, /unverified/i, `report names the requirement as unverified: ${result.output}`);
  } finally {
    removeTree(fx.dir);
  }
});

test('00116 AC6: dogfood catalog (.sdw/faults.json) has at least 4 faults, each proven detected by the existing suite', {
  skip: process.env[DOGFOOD_GUARD] ? 'nested dogfood run: fault-injection test commands may re-enter this suite' : false,
  timeout: 1560000
}, () => {
  assert.ok(
    fs.existsSync(DOGFOOD_CATALOG),
    'dogfood catalog exists at .sdw/faults.json (the CLI default --faults path)'
  );
  const parsed = JSON.parse(fs.readFileSync(DOGFOOD_CATALOG, 'utf8'));
  const faults = Array.isArray(parsed) ? parsed : parsed.faults;
  assert.ok(Array.isArray(faults), 'dogfood catalog carries a faults array (or is a bare array)');
  assert.ok(faults.length >= 4, `dogfood catalog seeds at least 4 faults, found ${faults.length}`);

  const ids = new Set();
  const targetHashesBefore = new Map();
  for (const fault of faults) {
    for (const field of ['id', 'file', 'anchor', 'replacement', 'testCommand']) {
      assert.equal(typeof fault[field], 'string', `fault ${fault.id || '(no id)'}: field "${field}" is a string`);
      assert.ok(fault[field].length > 0, `fault ${fault.id}: field "${field}" is non-empty`);
    }
    assert.ok(!ids.has(fault.id), `dogfood fault ids are distinct, duplicate: ${fault.id}`);
    ids.add(fault.id);
    const targetAbs = path.join(REPO_ROOT, ...fault.file.split('/'));
    assert.ok(fs.existsSync(targetAbs), `dogfood fault ${fault.id}: target file exists: ${fault.file}`);
    const content = fs.readFileSync(targetAbs, 'utf8');
    assert.equal(
      countOccurrences(content, fault.anchor),
      1,
      `dogfood fault ${fault.id}: anchor occurs exactly once in ${fault.file}`
    );
    if (!targetHashesBefore.has(fault.file)) targetHashesBefore.set(fault.file, sha256(content));
  }

  assert.ok(fs.existsSync(CLI), 'CLI anchor exists at skills/sdw-run/scripts/fault_injection.cjs');
  const env = { ...process.env, [DOGFOOD_GUARD]: '1' };
  delete env.NODE_TEST_CONTEXT;
  const proc = spawnSync(process.execPath, [CLI, '--root', REPO_ROOT, '--faults', DOGFOOD_CATALOG, '--json'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    timeout: 1500000,
    env
  });
  assert.equal(proc.error, undefined, proc.error ? proc.error.message : '');
  const output = `${proc.stdout || ''}\n${proc.stderr || ''}`;
  assert.equal(proc.status, 0, output);

  const report = JSON.parse((proc.stdout || '').trim());
  const entries = faultEntries(report);
  assert.equal(entries.length, faults.length, `report covers every catalog fault: ${output}`);
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  for (const fault of faults) {
    const entry = byId.get(fault.id);
    assert.ok(entry, `report carries dogfood fault ${fault.id}`);
    assert.equal(entry.detected, true, `dogfood fault ${fault.id} is proven detected`);
    assert.equal(entry.status, 'detected', `dogfood fault ${fault.id} status is detected`);
    assert.equal(entry.restored, true, `dogfood fault ${fault.id} restored with hash check`);
    assert.ok(
      Array.isArray(entry.failingTests) && entry.failingTests.length > 0,
      `dogfood fault ${fault.id} records named failing tests: ${JSON.stringify(entry.failingTests)}`
    );
    assert.ok(
      typeof entry.exitCode === 'number' && entry.exitCode !== 0,
      `dogfood fault ${fault.id} test command exited non-zero: ${entry.exitCode}`
    );
  }
  assert.equal(report.summary.detected, faults.length);
  assert.equal(report.summary.undetected, 0);
  assert.equal(report.summary.invalid, 0);

  for (const [file, hashBefore] of targetHashesBefore) {
    const after = sha256(fs.readFileSync(path.join(REPO_ROOT, ...file.split('/')), 'utf8'));
    assert.equal(after, hashBefore, `dogfood run left ${file} byte-identical`);
  }
});

// CR-004 regression (overlap): 'aa' occurs twice (overlapping) in 'aaa', so
// the anchor is ambiguous and must be invalid, not silently counted once.
test('00116 CR-004: overlapping anchor occurrences count as ambiguous and exit 2', () => {
  const fault = {
    id: 'overlapping-anchor',
    file: 'overlap.js',
    anchor: 'aa',
    replacement: 'b',
    testCommand: 'node --test lib.test.cjs'
  };
  const overlapSource = "'use strict';\nmodule.exports = 'aaa';\n";
  const fx = createFixture([fault], { 'overlap.js': overlapSource });
  try {
    assert.equal(countOccurrences(overlapSource, 'aa'), 2, 'fixture sanity: overlapping occurrences are 2');
    const beforeTree = snapshotTree(fx.dir);
    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
    assert.equal(result.status, 2, result.output);
    const entries = faultEntries(parseJsonStdout(result));
    assert.equal(entries.length, 1);
    assert.equal(entries[0].id, 'overlapping-anchor');
    assert.equal(entries[0].status, 'invalid');
    assert.equal(entries[0].detected, false);
    assert.match(entries[0].error || '', /2 times/, `error reports 2 occurrences: ${entries[0].error}`);
    assert.deepEqual(snapshotTree(fx.dir), beforeTree, 'overlapping-anchor run changed a file byte');
  } finally {
    removeTree(fx.dir);
  }
});

// CR-004 regression (literal replacement): '$$' and '$&' in the replacement
// must stay literal. The fixture test expects the literal mutated token, so
// a literal replacement passes there (undetected); String.replace pattern
// semantics would mutate it to '$-ORIGINAL', fail the test, and falsely
// count the fault as detected.
const TOKEN_SOURCE = "'use strict';\nmodule.exports = { token: 'ORIGINAL' };\n";
const TOKEN_TEST_SOURCE = `'use strict';
const test = require("node:test");
const assert = require("node:assert/strict");
const { token } = require("./token.js");
test('token keeps literal dollar patterns', () => { assert.equal(token, "$$-$&"); });
`;

test('00116 CR-004: replacement dollar patterns are applied literally, not as replace patterns', () => {
  const fault = {
    id: 'literal-dollar-replacement',
    file: 'token.js',
    anchor: 'ORIGINAL',
    replacement: '$$-$&',
    testCommand: 'node --test token.test.cjs'
  };
  const fx = createFixture([fault], { 'token.js': TOKEN_SOURCE, 'token.test.cjs': TOKEN_TEST_SOURCE });
  try {
    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
    assert.equal(result.status, 1, result.output);
    const entries = faultEntries(parseJsonStdout(result));
    assert.equal(entries.length, 1);
    assert.equal(entries[0].id, 'literal-dollar-replacement');
    assert.equal(entries[0].status, 'undetected');
    assert.equal(entries[0].detected, false);
    assert.equal(entries[0].exitCode, 0, 'literal $$-$& satisfies the fixture test, so the fault is undetected');
    assert.deepEqual(entries[0].failingTests, []);
  } finally {
    removeTree(fx.dir);
  }
});
