'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { execFileSync, spawnSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const CLI = path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'fault_injection.cjs');

function sha256(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function git(cwd, args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
}

function removeTree(dir) {
  if (!dir) return;
  try {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  } catch (e) {}
}

const LIB_SOURCE = `'use strict';
function isAllowed(score, min) { return score >= min; }
module.exports = { isAllowed };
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

const DETECTED_FAULT = {
  id: 'invert-gate',
  file: 'lib.js',
  anchor: 'score >= min',
  replacement: 'score < min',
  testCommand: 'node --test lib.test.cjs'
};

const UNDETECTED_FAULT = {
  id: 'change-unused-label',
  file: 'unused.js',
  anchor: "'original'",
  replacement: "'mutated'",
  testCommand: 'node --test lib.test.cjs'
};

// Fixture is a committed git repo (so filesystem-copy and git-worktree/clone
// isolation both work) plus, optionally, unrelated dirty files added after
// the commit. The catalog is committed as part of the fixture.
function createFixture(faults, options = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-fault-injection-'));
  try {
    fs.writeFileSync(path.join(dir, 'lib.js'), LIB_SOURCE, 'utf8');
    fs.writeFileSync(path.join(dir, 'unused.js'), UNUSED_SOURCE, 'utf8');
    fs.writeFileSync(path.join(dir, 'lib.test.cjs'), LIB_TEST_SOURCE, 'utf8');
    fs.writeFileSync(path.join(dir, 'README.md'), '# fixture\n', 'utf8');
    fs.writeFileSync(path.join(dir, 'faults.json'), JSON.stringify({ faults }, null, 2) + '\n', 'utf8');
    git(dir, ['init', '-q']);
    git(dir, ['config', 'user.email', 'test@example.com']);
    git(dir, ['config', 'user.name', 'Test']);
    git(dir, ['add', '-A']);
    git(dir, ['commit', '-qm', 'init']);
    if (options.dirty) {
      fs.appendFileSync(path.join(dir, 'README.md'), 'unrelated dirty change\n', 'utf8');
      fs.writeFileSync(path.join(dir, 'unrelated.txt'), 'unrelated dirty file\n', 'utf8');
    }
    return { dir, catalog: path.join(dir, 'faults.json') };
  } catch (err) {
    removeTree(dir);
    throw err;
  }
}

function snapshotTree(root) {
  const files = [];
  const walk = (absDir, relDir) => {
    const names = fs.readdirSync(absDir).sort();
    for (const name of names) {
      if (!relDir && name === '.git') continue;
      const rel = relDir ? `${relDir}/${name}` : name;
      const abs = path.join(absDir, name);
      const stat = fs.lstatSync(abs);
      if (stat.isDirectory()) {
        walk(abs, rel);
      } else if (stat.isFile()) {
        files.push(`${rel}:${sha256(fs.readFileSync(abs))}`);
      } else if (stat.isSymbolicLink()) {
        files.push(`${rel}:link:${fs.readlinkSync(abs)}`);
      }
    }
  };
  walk(root, '');
  return {
    files,
    status: git(root, ['status', '--porcelain']),
    head: git(root, ['rev-parse', 'HEAD'])
  };
}

function runFaultInjection(fixtureDir, catalog, extraArgs = []) {
  assert.ok(fs.existsSync(CLI), `CLI anchor exists at skills/sdw-run/scripts/fault_injection.cjs`);
  const proc = spawnSync(
    process.execPath,
    [CLI, '--root', fixtureDir, '--faults', catalog, ...extraArgs],
    { cwd: fixtureDir, encoding: 'utf8', timeout: 120000 }
  );
  assert.equal(proc.error, undefined, proc.error ? proc.error.message : '');
  const stdout = proc.stdout || '';
  const stderr = proc.stderr || '';
  return { status: proc.status, stdout, stderr, output: `${stdout}\n${stderr}` };
}

function faultEntries(report) {
  assert.ok(report && Array.isArray(report.faults), '--json report carries a faults array');
  return report.faults;
}

function summaryCounts(report) {
  assert.ok(report && report.summary && typeof report.summary === 'object',
    '--json report carries a summary object');
  const { detected, undetected, invalid } = report.summary;
  assert.equal(typeof detected, 'number', 'summary.detected is a number');
  assert.equal(typeof undetected, 'number', 'summary.undetected is a number');
  assert.equal(typeof invalid, 'number', 'summary.invalid is a number');
  return { detected, undetected, invalid };
}

function entryContainsValue(entry, expected) {
  const stack = [entry];
  while (stack.length > 0) {
    const value = stack.pop();
    if (value === expected) return true;
    if (value && typeof value === 'object') {
      for (const child of Object.values(value)) stack.push(child);
    }
  }
  return false;
}

function parseJsonStdout(result) {
  assert.doesNotMatch(result.output, /Cannot find module/, 'failure must not be the missing CLI module');
  return JSON.parse(result.stdout.trim());
}

test('00116 AC1: CLI anchor exists and --help documents exit codes 0/1/2', () => {
  assert.ok(fs.existsSync(CLI), 'CLI anchor exists at skills/sdw-run/scripts/fault_injection.cjs');
  const help = spawnSync(process.execPath, [CLI, '--help'], { cwd: REPO_ROOT, encoding: 'utf8', timeout: 30000 });
  const output = `${help.stdout || ''}\n${help.stderr || ''}`;
  assert.equal(help.status, 0, output);
  assert.match(output, /0[^\n]*all faults detected/i, 'exit 0 documented as all faults detected');
  assert.match(output, /1[^\n]*at least one fault undetected/i, 'exit 1 documented as at least one fault undetected');
  assert.match(output, /2[^\n]*(invalid|isolation)[^\n]*fail closed/i, 'exit 2 documented as invalid/isolation, fail closed');
  assert.match(output, /--json/, 'help documents --json');
  assert.match(output, /--faults/, 'help documents --faults');
  assert.match(output, /--root/, 'help documents --root');
});

test('00116 AC1: a detected fault exits 0', () => {
  const fx = createFixture([DETECTED_FAULT]);
  try {
    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
    assert.equal(result.status, 0, result.output);
  } finally {
    removeTree(fx.dir);
  }
});

test('00116 AC1: an undetected fault exits 1 with detected exactly false and no failing tests', () => {
  const fx = createFixture([UNDETECTED_FAULT]);
  try {
    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
    assert.equal(result.status, 1, result.output);
    const entries = faultEntries(parseJsonStdout(result));
    assert.equal(entries.length, 1);
    assert.equal(entries[0].id, 'change-unused-label');
    assert.equal(entries[0].detected, false);
    assert.deepEqual(entries[0].failingTests, []);
  } finally {
    removeTree(fx.dir);
  }
});

test('00116 AC1: an invalid fault (missing anchor field) exits exactly 2, names the fault and field, and mutates nothing', () => {
  const broken = {
    id: 'invalid-no-anchor',
    file: 'lib.js',
    replacement: 'score < min',
    testCommand: 'node --test lib.test.cjs'
  };
  const fx = createFixture([broken]);
  try {
    const libBefore = sha256(fs.readFileSync(path.join(fx.dir, 'lib.js')));
    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
    assert.equal(result.status, 2, result.output);
    assert.ok(result.output.includes('invalid-no-anchor'), `message names the invalid fault: ${result.output}`);
    assert.match(result.output, /anchor/i, `message names the missing anchor field: ${result.output}`);
    assert.equal(sha256(fs.readFileSync(path.join(fx.dir, 'lib.js'))), libBefore, 'invalid fault mutated lib.js');
  } finally {
    removeTree(fx.dir);
  }
});

test('00116 AC1: malformed options are rejected with exit exactly 2 and a descriptive message, mutating nothing', () => {
  const fx = createFixture([DETECTED_FAULT]);
  try {
    const libBefore = sha256(fs.readFileSync(path.join(fx.dir, 'lib.js')));
    const result = runFaultInjection(fx.dir, fx.catalog, ['--json', '--bogus-option']);
    assert.equal(result.status, 2, result.output);
    assert.match(result.output, /--bogus-option|unknown/i, `message names the malformed option: ${result.output}`);
    assert.equal(sha256(fs.readFileSync(path.join(fx.dir, 'lib.js'))), libBefore, 'malformed option mutated lib.js');
  } finally {
    removeTree(fx.dir);
  }
});

test('00116 AC2: --json report carries the per-fault schema, restored:true with hash check, and batch summary', () => {
  const fx = createFixture([DETECTED_FAULT, UNDETECTED_FAULT]);
  try {
    const libHash = sha256(fs.readFileSync(path.join(fx.dir, 'lib.js')));
    const unusedHash = sha256(fs.readFileSync(path.join(fx.dir, 'unused.js')));
    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
    assert.equal(result.status, 1, result.output);

    const report = parseJsonStdout(result);
    const entries = faultEntries(report);
    assert.equal(entries.length, 2, JSON.stringify(entries));
    const byId = new Map(entries.map((entry) => [entry.id, entry]));

    const detected = byId.get('invert-gate');
    assert.ok(detected, 'report carries the detected fault entry');
    assert.equal(detected.file, 'lib.js');
    assert.equal(detected.anchor, 'score >= min');
    assert.equal(detected.replacement, 'score < min');
    assert.equal(detected.testCommand, 'node --test lib.test.cjs');
    assert.equal(detected.exitCode, 1, 'detected fault records the failing test command exit code');
    assert.ok(Array.isArray(detected.failingTests), 'failingTests is an array');
    assert.ok(detected.failingTests.includes('gate allows equal score'), `failingTests names the failing test: ${JSON.stringify(detected.failingTests)}`);
    assert.equal(detected.detected, true);
    assert.equal(detected.restored, true);
    assert.ok(typeof detected.durationMs === 'number' && detected.durationMs >= 0, `durationMs recorded: ${detected.durationMs}`);
    assert.ok(entryContainsValue(detected, libHash), 'detected entry carries the pre-fault/restored hash check value for lib.js');

    const undetected = byId.get('change-unused-label');
    assert.ok(undetected, 'report carries the undetected fault entry');
    assert.equal(undetected.file, 'unused.js');
    assert.equal(undetected.anchor, "'original'");
    assert.equal(undetected.replacement, "'mutated'");
    assert.equal(undetected.testCommand, 'node --test lib.test.cjs');
    assert.equal(undetected.exitCode, 0, 'undetected fault records the passing test command exit code');
    assert.deepEqual(undetected.failingTests, []);
    assert.equal(undetected.detected, false);
    assert.equal(undetected.restored, true);
    assert.ok(typeof undetected.durationMs === 'number' && undetected.durationMs >= 0, `durationMs recorded: ${undetected.durationMs}`);
    assert.ok(entryContainsValue(undetected, unusedHash), 'undetected entry carries the pre-fault/restored hash check value for unused.js');

    assert.deepEqual(summaryCounts(report), { detected: 1, undetected: 1, invalid: 0 });
  } finally {
    removeTree(fx.dir);
  }
});

function assertByteIdenticalAfterRun(faults, expectedStatus) {
  const fx = createFixture(faults, { dirty: true });
  try {
    const before = snapshotTree(fx.dir);
    assert.match(before.status, /README\.md/, 'fixture sanity: tracked dirty file present');
    assert.match(before.status, /unrelated\.txt/, 'fixture sanity: untracked dirty file present');
    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
    assert.equal(result.status, expectedStatus, result.output);
    const after = snapshotTree(fx.dir);
    assert.deepEqual(after, before, 'working tree changed bytes, dirty files, or HEAD across the run');
  } finally {
    removeTree(fx.dir);
  }
}

test('00116 AC3: working tree is byte-identical after a detected run with unrelated dirty files present', () => {
  assertByteIdenticalAfterRun([DETECTED_FAULT], 0);
});

test('00116 AC3: working tree is byte-identical after an undetected run with unrelated dirty files present', () => {
  assertByteIdenticalAfterRun([UNDETECTED_FAULT], 1);
});

test('00116 AC3: working tree is byte-identical after an invalid run with unrelated dirty files present', () => {
  const absentAnchor = { ...DETECTED_FAULT, id: 'absent-anchor', anchor: 'score > min' };
  assertByteIdenticalAfterRun([absentAnchor], 2);
});

// CR-001 regression: node_modules is excluded from the isolated copy, so a
// test file requiring an installed dependency fails to load there. That
// file-level load failure must be undetected, never a false-positive detected.
test('00116 CR-001: module-load failure from excluded node_modules is undetected, not detected', () => {
  const fault = {
    id: 'unused-label-dep',
    file: 'unused.js',
    anchor: "'original'",
    replacement: "'mutated'",
    testCommand: 'node --test dep.test.cjs'
  };
  const fx = createFixture([fault]);
  try {
    const depTest = `'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const dep = require('tinydep');
test('dependency loads', () => { assert.equal(dep.value, 42); });
`;
    fs.writeFileSync(path.join(fx.dir, 'dep.test.cjs'), depTest, 'utf8');
    const depDir = path.join(fx.dir, 'node_modules', 'tinydep');
    fs.mkdirSync(depDir, { recursive: true });
    fs.writeFileSync(path.join(depDir, 'package.json'),
      JSON.stringify({ name: 'tinydep', version: '1.0.0', main: 'index.js' }) + '\n', 'utf8');
    fs.writeFileSync(path.join(depDir, 'index.js'), "'use strict';\nmodule.exports = { value: 42 };\n", 'utf8');

    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
    assert.equal(result.status, 1, result.output);
    const report = parseJsonStdout(result);
    const entries = faultEntries(report);
    assert.equal(entries.length, 1);
    assert.equal(entries[0].id, 'unused-label-dep');
    assert.equal(entries[0].status, 'undetected');
    assert.equal(entries[0].detected, false);
    assert.equal(entries[0].exitCode, 1, 'the copy test command fails to load, yet proves nothing');
    assert.deepEqual(report.summary, { detected: 0, undetected: 1, invalid: 0, total: 1 });
    assert.match(entries[0].error || '', /module-resolution failure/, `error names the load failure: ${entries[0].error}`);
  } finally {
    removeTree(fx.dir);
  }
});

// Regression (PR #161, third thread): a module-resolution failure raised
// inside a named test body (not at file load) records a named TAP failure
// plus 'Cannot find module' in the output. It is still never a named test
// failure: with an unrelated fault target it must be undetected, exit 1.
test('00116 regression: module-resolution failure inside a named test body is undetected, not detected', () => {
  const fault = {
    id: 'unused-label-dep-in-body',
    file: 'unused.js',
    anchor: "'original'",
    replacement: "'mutated'",
    testCommand: 'node --test dep-body.test.cjs'
  };
  const fx = createFixture([fault]);
  try {
    const depBodyTest = `'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
test('dependency loads inside test body', () => {
  const dep = require('tinydep');
  assert.equal(dep.value, 42);
});
`;
    fs.writeFileSync(path.join(fx.dir, 'dep-body.test.cjs'), depBodyTest, 'utf8');
    const depDir = path.join(fx.dir, 'node_modules', 'tinydep');
    fs.mkdirSync(depDir, { recursive: true });
    fs.writeFileSync(path.join(depDir, 'package.json'),
      JSON.stringify({ name: 'tinydep', version: '1.0.0', main: 'index.js' }) + '\n', 'utf8');
    fs.writeFileSync(path.join(depDir, 'index.js'), "'use strict';\nmodule.exports = { value: 42 };\n", 'utf8');

    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
    assert.equal(result.status, 1, result.output);
    const report = parseJsonStdout(result);
    const entries = faultEntries(report);
    assert.equal(entries.length, 1);
    assert.equal(entries[0].id, 'unused-label-dep-in-body');
    assert.equal(entries[0].status, 'undetected');
    assert.equal(entries[0].detected, false);
    assert.equal(entries[0].exitCode, 1, 'the copy test command fails inside the test body, yet proves nothing');
    assert.ok(
      entries[0].failingTests.includes('dependency loads inside test body'),
      `fixture sanity: the named test failed on the missing module: ${JSON.stringify(entries[0].failingTests)}`
    );
    assert.equal(entries[0].restored, true);
    assert.deepEqual(report.summary, { detected: 0, undetected: 1, invalid: 0, total: 1 });
    assert.match(entries[0].error || '', /module-resolution failure/, `error names the module-resolution failure: ${entries[0].error}`);
  } finally {
    removeTree(fx.dir);
  }
});

// Regression (post-CR-001): a fault that breaks syntax in the mutated
// file makes node --test report the test file itself as failed
// (`not ok 1 - lib.test.cjs`) with a SyntaxError, not a named test
// failure. That load-time failure must be undetected (spec 00116
// detection rule), while a normal behavior fault is still detected via
// a genuine named assertion failure.
test('00116 regression: syntax-breaking fault is undetected and names the requirement unverified', () => {
  const requirement = 'REQ-SYNTAX: lib.js gate comparison remains syntactically valid';
  const fault = {
    id: 'syntax-breaking-gate',
    file: 'lib.js',
    anchor: 'score >= min',
    replacement: 'score >= min ===',
    testCommand: 'node --test lib.test.cjs',
    requirement
  };
  const fx = createFixture([fault]);
  try {
    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
    assert.equal(result.status, 1, result.output);
    const report = parseJsonStdout(result);
    const entries = faultEntries(report);
    assert.equal(entries.length, 1);
    assert.equal(entries[0].id, 'syntax-breaking-gate');
    assert.equal(entries[0].status, 'undetected');
    assert.equal(entries[0].detected, false);
    assert.equal(entries[0].unverified, true);
    assert.equal(entries[0].requirement, requirement);
    assert.equal(entries[0].exitCode, 1, 'the copy test command fails to load, yet proves nothing');
    assert.equal(entries[0].restored, true);
    assert.ok(
      entries[0].failingTests.length > 0 && entries[0].failingTests.every((n) => /\.cjs$/.test(n)),
      `failing entry is the test file itself, not a named test: ${JSON.stringify(entries[0].failingTests)}`
    );
    assert.deepEqual(report.summary, { detected: 0, undetected: 1, invalid: 0, total: 1 });
    assert.match(entries[0].error || '', /load-time failure/, `error names the load-time failure: ${entries[0].error}`);
    assert.ok(result.output.includes(requirement), `report names the requirement: ${result.output}`);
    assert.match(result.output, /unverified/i, `report names the requirement as unverified: ${result.output}`);
  } finally {
    removeTree(fx.dir);
  }
});

// Regression (PR #161 sweep): a generic top-level throw in the mutated
// file makes node --test report only the test file itself as failed
// (`not ok 1 - lib.test.cjs`), with no SyntaxError/ReferenceError/module
// text. A file-level failure is not a named test failure for any error
// class, so it must be undetected, never detected.
test('00116 regression: generic file-level load/run failure is undetected, not detected', () => {
  const fault = {
    id: 'generic-load-boom',
    file: 'lib.js',
    anchor: 'score >= min',
    replacement: 'score < min',
    testCommand: 'node --test lib.test.cjs'
  };
  const fx = createFixture([fault]);
  try {
    fs.writeFileSync(path.join(fx.dir, 'lib.js'), `'use strict';
throw new Error('load boom');
function isAllowed(score, min) { return score >= min; }
module.exports = { isAllowed };
`, 'utf8');
    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
    assert.equal(result.status, 1, result.output);
    const report = parseJsonStdout(result);
    const entries = faultEntries(report);
    assert.equal(entries.length, 1);
    assert.equal(entries[0].id, 'generic-load-boom');
    assert.equal(entries[0].status, 'undetected');
    assert.equal(entries[0].detected, false);
    assert.equal(entries[0].exitCode, 1, 'the copy test command fails to load, yet proves nothing');
    assert.ok(
      entries[0].failingTests.length > 0 && entries[0].failingTests.every((n) => /\.cjs$/.test(n)),
      `failing entry is the test file itself, not a named test: ${JSON.stringify(entries[0].failingTests)}`
    );
    assert.match(entries[0].error || '', /load-time failure/, `error names the load-time failure: ${entries[0].error}`);
    assert.deepEqual(report.summary, { detected: 0, undetected: 1, invalid: 0, total: 1 });
  } finally {
    removeTree(fx.dir);
  }
});

// Regression (PR #161 sweep): a generic file-level failure in one test
// file must not suppress a genuine named failure in another: detection
// rests on the named failure alone.
test('00116 regression: genuine named failure is still detected alongside a generic file-level failure', () => {
  const fault = {
    ...DETECTED_FAULT,
    id: 'invert-gate-mixed-failure',
    testCommand: 'node --test lib.test.cjs broken.test.cjs'
  };
  const fx = createFixture([fault]);
  try {
    fs.writeFileSync(path.join(fx.dir, 'broken.test.cjs'),
      "'use strict';\nthrow new Error('broken load');\n", 'utf8');
    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
    assert.equal(result.status, 0, result.output);
    const report = parseJsonStdout(result);
    const entries = faultEntries(report);
    assert.equal(entries.length, 1);
    assert.equal(entries[0].id, 'invert-gate-mixed-failure');
    assert.equal(entries[0].status, 'detected');
    assert.equal(entries[0].detected, true);
    assert.ok(entries[0].failingTests.includes('gate allows equal score'), `failingTests names the genuine failure: ${JSON.stringify(entries[0].failingTests)}`);
    assert.ok(entries[0].failingTests.some((n) => /\.cjs$/.test(n)), `failingTests also carries the file-level entry: ${JSON.stringify(entries[0].failingTests)}`);
    assert.deepEqual(report.summary, { detected: 1, undetected: 0, invalid: 0, total: 1 });
  } finally {
    removeTree(fx.dir);
  }
});

test('00116 regression: normal behavior-breaking fault is still detected via a named test failure', () => {
  const fault = { ...DETECTED_FAULT, id: 'invert-gate-still-detected' };
  const fx = createFixture([fault]);
  try {
    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
    assert.equal(result.status, 0, result.output);
    const report = parseJsonStdout(result);
    const entries = faultEntries(report);
    assert.equal(entries.length, 1);
    assert.equal(entries[0].id, 'invert-gate-still-detected');
    assert.equal(entries[0].status, 'detected');
    assert.equal(entries[0].detected, true);
    assert.ok(entries[0].failingTests.includes('gate allows equal score'), `failingTests names the failing test: ${JSON.stringify(entries[0].failingTests)}`);
    assert.deepEqual(report.summary, { detected: 1, undetected: 0, invalid: 0, total: 1 });
  } finally {
    removeTree(fx.dir);
  }
});

// Regression (PR #161 expectTest pinning): the pinned name must appear
// among the failures (n.includes(expectTest)). A long pinned name that
// merely contains a shorter failing test name must not satisfy the pin,
// or the gate exits 0 although the pinned test never failed.
test('00116 regression: expectTest pinning is undetected when only a shorter failing test name appears inside the pinned name', () => {
  const pinned = 'gate allows equal score at the production threshold';
  const fault = { ...DETECTED_FAULT, id: 'expect-test-substring-trap', expectTest: pinned };
  assert.ok(pinned.includes('gate allows equal score'), 'fixture sanity: pinned name contains the short failing test name');
  const fx = createFixture([fault]);
  try {
    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
    assert.equal(result.status, 1, result.output);
    const report = parseJsonStdout(result);
    const entries = faultEntries(report);
    assert.equal(entries.length, 1);
    assert.equal(entries[0].id, 'expect-test-substring-trap');
    assert.equal(entries[0].status, 'undetected');
    assert.equal(entries[0].detected, false);
    assert.equal(entries[0].expectTest, pinned);
    assert.ok(entries[0].failingTests.includes('gate allows equal score'), `failingTests names the short failing test: ${JSON.stringify(entries[0].failingTests)}`);
    assert.deepEqual(report.summary, { detected: 0, undetected: 1, invalid: 0, total: 1 });
  } finally {
    removeTree(fx.dir);
  }
});

test('00116 regression: expectTest pinning is detected when the pinned test appears among the failures', () => {
  const fault = { ...DETECTED_FAULT, id: 'expect-test-matching', expectTest: 'gate allows equal score' };
  const fx = createFixture([fault]);
  try {
    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
    assert.equal(result.status, 0, result.output);
    const report = parseJsonStdout(result);
    const entries = faultEntries(report);
    assert.equal(entries.length, 1);
    assert.equal(entries[0].id, 'expect-test-matching');
    assert.equal(entries[0].status, 'detected');
    assert.equal(entries[0].detected, true);
    assert.ok(entries[0].failingTests.includes('gate allows equal score'), `failingTests names the pinned test: ${JSON.stringify(entries[0].failingTests)}`);
    assert.deepEqual(report.summary, { detected: 1, undetected: 0, invalid: 0, total: 1 });
  } finally {
    removeTree(fx.dir);
  }
});

// CR-005 regression: the schema helpers read only the documented faults /
// summary keys; alias shapes must fail instead of silently passing AC2.
test('00116 CR-005: report schema helpers reject alias keys and read faults/summary directly', () => {
  assert.throws(() => faultEntries({ results: [] }), /faults array/);
  assert.throws(() => faultEntries({ perFault: [] }), /faults array/);
  assert.throws(() => summaryCounts({ counts: { detected: 0, undetected: 0, invalid: 0 } }), /summary object/);
  const report = {
    faults: [{ id: 'x' }],
    summary: { detected: 1, undetected: 0, invalid: 0, total: 1 }
  };
  assert.deepEqual(faultEntries(report), [{ id: 'x' }]);
  assert.deepEqual(summaryCounts(report), { detected: 1, undetected: 0, invalid: 0 });
});
