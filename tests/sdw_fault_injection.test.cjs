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
const { normalizeFault, structuralError, extractFailingTests } = require(CLI);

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

function runFaultInjection(fixtureDir, catalog, extraArgs = [], envOverrides = null) {
  assert.ok(fs.existsSync(CLI), `CLI anchor exists at skills/sdw-run/scripts/fault_injection.cjs`);
  const spawnOptions = { cwd: fixtureDir, encoding: 'utf8', timeout: 120000 };
  if (envOverrides) {
    const env = { ...process.env, ...envOverrides };
    delete env.NODE_TEST_CONTEXT;
    spawnOptions.env = env;
  }
  const proc = spawnSync(
    process.execPath,
    [CLI, '--root', fixtureDir, '--faults', catalog, ...extraArgs],
    spawnOptions
  );
  assert.equal(proc.error, undefined, proc.error ? proc.error.message : '');
  const stdout = proc.stdout || '';
  const stderr = proc.stderr || '';
  return { status: proc.status, stdout, stderr, output: `${stdout}\n${stderr}` };
}

const DEP_LIB_SOURCE = `'use strict';
const tinydep = require('tinydep');
function isAllowed(score, min) { return tinydep.compare(score, min); }
module.exports = { isAllowed };
`;

const DEP_TEST_SOURCE = `'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const tinydep = require('tinydep');
const { isAllowed } = require('./lib.js');
test('dependency gate allows equal score', () => {
  assert.equal(tinydep.compare(8, 8), true);
  assert.equal(isAllowed(8, 8), true);
});
test('dependency gate rejects below-min score', () => {
  assert.equal(isAllowed(7, 8), false);
});
`;

const LINK_TEST_SOURCE = `'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const expected = fs.readFileSync('node-modules-target.txt', 'utf8').trim();
test('isolated copy exposes node_modules through a read-only link', () => {
  const linkPath = path.resolve('node_modules');
  const stat = fs.lstatSync(linkPath);
  assert.equal(stat.isSymbolicLink(), true, 'node_modules link is exposed in the isolated copy');
  assert.equal(fs.realpathSync(linkPath), expected, 'the link resolves to the original node_modules');
});
`;

const DEPENDENCY_FAULT = {
  id: 'invert-dep-gate',
  file: 'lib.js',
  anchor: 'tinydep.compare(score, min)',
  replacement: '!tinydep.compare(score, min)',
  testCommand: 'node --test lib.test.cjs link.test.cjs',
  expectTest: 'dependency gate allows equal score',
  requirement: 'REQ-dep-gate: dependency-backed score comparison stays intact'
};

function createDependencyFixture(faults, options = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-fault-injection-deps-'));
  try {
    fs.writeFileSync(path.join(dir, 'lib.js'), DEP_LIB_SOURCE, 'utf8');
    fs.writeFileSync(path.join(dir, 'lib.test.cjs'), DEP_TEST_SOURCE, 'utf8');
    fs.writeFileSync(path.join(dir, 'link.test.cjs'), LINK_TEST_SOURCE, 'utf8');
    fs.writeFileSync(path.join(dir, 'README.md'), '# dependency fixture\n', 'utf8');
    fs.writeFileSync(path.join(dir, 'faults.json'), JSON.stringify({ faults }, null, 2) + '\n', 'utf8');
    const depDir = path.join(dir, 'node_modules', 'tinydep');
    fs.mkdirSync(depDir, { recursive: true });
    fs.writeFileSync(path.join(depDir, 'package.json'),
      JSON.stringify({ name: 'tinydep', version: '1.0.0', main: 'index.js' }) + '\n', 'utf8');
    fs.writeFileSync(path.join(depDir, 'index.js'),
      "'use strict';\nmodule.exports = { compare: (a, b) => a >= b };\n", 'utf8');
    fs.writeFileSync(path.join(dir, 'node-modules-target.txt'),
      `${fs.realpathSync(path.join(dir, 'node_modules'))}\n`, 'utf8');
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

function withPrivateTmp(fn) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-fault-injection-tmp-'));
  try {
    return fn(tmp);
  } finally {
    removeTree(tmp);
  }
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

// CR-001 regression: an absent dependency is genuinely unresolvable even when
// node_modules exists, so a test file requiring it fails to load. That
// module-resolution failure must be undetected, never a false-positive
// detected.
test('00116 CR-001: module-load failure from a genuinely missing dependency is undetected, not detected', () => {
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
const dep = require('missingdep');
test('dependency loads', () => { assert.equal(dep.value, 42); });
`;
    fs.writeFileSync(path.join(fx.dir, 'dep.test.cjs'), depTest, 'utf8');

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
  const dep = require('missingdep');
  assert.equal(dep.value, 42);
});
`;
    fs.writeFileSync(path.join(fx.dir, 'dep-body.test.cjs'), depBodyTest, 'utf8');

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

// Regression (PR #161): falsy or wrong-type raw values (timeoutMs "abc"/-5/0,
// expectTest 0/""/false, and the same defect class on every other field) were
// silently dropped by `||` normalization or never validated. Normalization
// must preserve the first defined raw value (null only when undefined) so
// structuralError fails closed on it; alias-only and explicit-null shapes and
// the empty-string replacement (fault deletion) stay valid.
test('00116 regression: malformed timeoutMs/expectTest and same-class wrong-type fields fail structural validation', () => {
  const base = { ...DETECTED_FAULT };
  const validCases = [
    base,
    { ...base, replacement: '' },
    { ...base, expectTest: null, requirement: null, timeoutMs: null },
    {
      name: 'alias-only',
      path: 'lib.js',
      match: 'score >= min',
      replace: 'score < min',
      command: 'node --test lib.test.cjs',
      expect_test: 'gate allows equal score',
      timeout_ms: 60000
    }
  ];
  for (const raw of validCases) {
    assert.equal(structuralError(normalizeFault(raw)), null,
      `valid shape must pass structural validation: ${JSON.stringify(raw)}`);
  }

  assert.equal(normalizeFault({ ...base, expectTest: 0 }).expectTest, 0,
    'falsy expectTest is preserved through normalization, not dropped to null');
  assert.equal(normalizeFault({ ...base, timeoutMs: 0 }).timeoutMs, 0,
    'falsy timeoutMs is preserved through normalization, not dropped to null');
  assert.equal(normalizeFault(base).timeoutMs, null,
    'absent timeoutMs normalizes to null');
  assert.equal(normalizeFault(base).expectTest, null,
    'absent expectTest normalizes to null');

  const invalidCases = [
    [{ ...base, timeoutMs: 'abc' }, /timeoutMs/],
    [{ ...base, timeoutMs: -5 }, /timeoutMs/],
    [{ ...base, timeoutMs: 0 }, /timeoutMs/],
    [{ ...base, timeoutMs: '5000' }, /timeoutMs/],
    [{ ...base, timeoutMs: Infinity }, /timeoutMs/],
    [{ ...base, timeoutMs: NaN }, /timeoutMs/],
    [{ ...base, timeoutMs: true }, /timeoutMs/],
    [{ ...base, timeoutMs: {} }, /timeoutMs/],
    [{ ...base, timeout_ms: 'abc' }, /timeoutMs/],
    [{ ...base, timeoutMs: 0, timeout_ms: 60000 }, /timeoutMs/],
    [{ ...base, expectTest: 0 }, /expectTest/],
    [{ ...base, expectTest: '' }, /expectTest/],
    [{ ...base, expectTest: false }, /expectTest/],
    [{ ...base, expectTest: 42 }, /expectTest/],
    [{ ...base, expectTest: {} }, /expectTest/],
    [{ ...base, expect_test: 0 }, /expectTest/],
    [{ ...base, expectTest: 0, expect_test: 'gate allows equal score' }, /expectTest/],
    [{ ...base, requirement: 42 }, /requirement/],
    [{ ...base, requirement: '' }, /requirement/],
    [{ ...base, requirement: 0 }, /requirement/],
    [{ ...base, requirement: false }, /requirement/],
    [{ ...base, id: 123 }, /"id"/],
    [{ ...base, id: '', name: 'alias-id' }, /"id"/],
    [{ ...base, id: 0, name: 'alias-id' }, /"id"/],
    [{ ...base, file: '', path: 'lib.js' }, /"file"/],
    [{ ...base, file: 0, path: 'lib.js' }, /"file"/],
    [{ ...base, file: 123 }, /"file"/],
    [{ ...base, testCommand: '', command: 'node --test lib.test.cjs' }, /testCommand/],
    [{ ...base, testCommand: 0, command: 'node --test lib.test.cjs' }, /testCommand/],
    [{ ...base, testCommand: 42 }, /testCommand/],
    [{ ...base, anchor: '', match: 'score >= min' }, /anchor/],
    [{ ...base, anchor: 0, match: 'score >= min' }, /anchor/],
    [{ ...base, replacement: 0, replace: 'score < min' }, /replacement/],
    [{ ...base, replacement: null }, /replacement/],
    [{ ...base, replacement: false }, /replacement/],
    [null, /"id"/],
    ['not-an-object', /"id"/],
    [42, /"id"/],
    [['array-entry'], /"id"/],
    [{}, /"id"/]
  ];
  for (const [raw, pattern] of invalidCases) {
    const error = structuralError(normalizeFault(raw));
    assert.match(error || '', pattern,
      `malformed shape must fail structural validation naming the field: ${JSON.stringify(raw)}`);
  }
});

test('00116 regression: malformed per-fault timeoutMs and falsy expectTest exit 2 invalid and mutate nothing', () => {
  const faults = [
    { ...DETECTED_FAULT, id: 'bad-timeout-string', timeoutMs: 'abc' },
    { ...DETECTED_FAULT, id: 'bad-timeout-negative', timeoutMs: -5 },
    { ...DETECTED_FAULT, id: 'bad-timeout-numeric-string', timeoutMs: '5000' },
    { ...DETECTED_FAULT, id: 'bad-expect-test-zero', expectTest: 0 },
    { ...DETECTED_FAULT, id: 'bad-expect-test-empty', expectTest: '' },
    { ...DETECTED_FAULT, id: 'bad-requirement-type', requirement: 42 }
  ];
  const fx = createFixture(faults);
  try {
    const libBefore = sha256(fs.readFileSync(path.join(fx.dir, 'lib.js')));
    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
    assert.equal(result.status, 2, result.output);
    const report = parseJsonStdout(result);
    const entries = faultEntries(report);
    assert.equal(entries.length, faults.length, `every malformed fault is reported: ${result.output}`);
    const byId = new Map(entries.map((entry) => [entry.id, entry]));
    for (const fault of faults) {
      const entry = byId.get(fault.id);
      assert.ok(entry, `report carries malformed fault ${fault.id}`);
      assert.equal(entry.status, 'invalid', `fault ${fault.id} is invalid`);
      assert.equal(entry.detected, false, `fault ${fault.id} is not detected`);
    }
    assert.match(byId.get('bad-timeout-string').error || '', /timeoutMs/, 'error names timeoutMs');
    assert.match(byId.get('bad-timeout-negative').error || '', /timeoutMs/, 'error names timeoutMs');
    assert.match(byId.get('bad-timeout-numeric-string').error || '', /timeoutMs/, 'error names timeoutMs');
    assert.match(byId.get('bad-expect-test-zero').error || '', /expectTest/, 'error names expectTest');
    assert.match(byId.get('bad-expect-test-empty').error || '', /expectTest/, 'error names expectTest');
    assert.match(byId.get('bad-requirement-type').error || '', /requirement/, 'error names requirement');
    assert.deepEqual(summaryCounts(report), { detected: 0, undetected: 0, invalid: faults.length });
    assert.equal(sha256(fs.readFileSync(path.join(fx.dir, 'lib.js'))), libBefore, 'malformed faults mutated lib.js');
  } finally {
    removeTree(fx.dir);
  }
});

test('00116 regression: non-object fault entries and alias-shadowed malformed primaries exit 2 invalid', () => {
  const faults = [
    null,
    'not-an-object',
    42,
    { ...DETECTED_FAULT, id: 'shadowed-test-command', testCommand: '', command: 'node --test lib.test.cjs' },
    { ...DETECTED_FAULT, id: 'shadowed-file', file: 0, path: 'lib.js' }
  ];
  const fx = createFixture(faults);
  try {
    const libBefore = sha256(fs.readFileSync(path.join(fx.dir, 'lib.js')));
    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
    assert.equal(result.status, 2, result.output);
    const report = parseJsonStdout(result);
    const entries = faultEntries(report);
    assert.equal(entries.length, faults.length, `every entry is reported: ${result.output}`);
    for (const entry of entries) {
      assert.equal(entry.status, 'invalid', `entry ${JSON.stringify(entry.id)} is invalid: ${entry.error}`);
      assert.equal(entry.detected, false);
    }
    const byId = new Map(entries.map((entry) => [entry.id, entry]));
    assert.match(byId.get('shadowed-test-command').error || '', /testCommand/, 'error names testCommand');
    assert.match(byId.get('shadowed-file').error || '', /"file"/, 'error names file');
    assert.deepEqual(summaryCounts(report), { detected: 0, undetected: 0, invalid: faults.length });
    assert.equal(sha256(fs.readFileSync(path.join(fx.dir, 'lib.js'))), libBefore, 'malformed entries mutated lib.js');
  } finally {
    removeTree(fx.dir);
  }
});

test('00116 regression: duplicate fault ids exit 2 invalid and mutate nothing', () => {
  const fx = createFixture([DETECTED_FAULT, { ...DETECTED_FAULT }]);
  try {
    const libBefore = sha256(fs.readFileSync(path.join(fx.dir, 'lib.js')));
    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
    assert.equal(result.status, 2, result.output);
    const report = parseJsonStdout(result);
    const entries = faultEntries(report);
    assert.equal(entries.length, 2, `both duplicate entries are reported: ${result.output}`);
    for (const entry of entries) {
      assert.equal(entry.id, 'invert-gate');
      assert.equal(entry.status, 'invalid', `duplicate entry is invalid: ${entry.error}`);
      assert.equal(entry.detected, false);
      assert.match(entry.error || '', /duplicate fault id "invert-gate"/, `error names the duplicate id: ${entry.error}`);
    }
    assert.deepEqual(summaryCounts(report), { detected: 0, undetected: 0, invalid: 2 });
    assert.equal(sha256(fs.readFileSync(path.join(fx.dir, 'lib.js'))), libBefore, 'duplicate-id run mutated lib.js');
  } finally {
    removeTree(fx.dir);
  }
});

test('00116 regression: malformed top-level catalog shapes exit 2 invalid and mutate nothing', () => {
  const fx = createFixture([DETECTED_FAULT]);
  try {
    const libBefore = sha256(fs.readFileSync(path.join(fx.dir, 'lib.js')));
    const shapes = [
      '"just a string"',
      '42',
      'null',
      'true',
      '{}',
      '{"faults":{}}',
      '{"faults":"nope"}',
      '{"faults":null}',
      '{"faults":[]}',
      JSON.stringify({ faults: 'nope', ...DETECTED_FAULT })
    ];
    for (const text of shapes) {
      fs.writeFileSync(fx.catalog, text, 'utf8');
      const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
      assert.equal(result.status, 2, `catalog shape ${text} must exit 2: ${result.output}`);
      assert.match(result.output, /invalid fault catalog/, `catalog shape ${text} is named invalid: ${result.output}`);
      assert.equal(sha256(fs.readFileSync(path.join(fx.dir, 'lib.js'))), libBefore,
        `catalog shape ${text} mutated lib.js`);
    }
  } finally {
    removeTree(fx.dir);
  }
});

test('00116 regression: alias-only faults, explicit-null optionals, empty replacement, and bare-array catalogs still pass', () => {
  const aliasFault = {
    name: 'alias-detected',
    path: 'lib.js',
    match: 'score >= min',
    replace: 'score < min',
    command: 'node --test lib.test.cjs',
    expect_test: 'gate allows equal score',
    timeout_ms: 60000
  };
  const nullOptionalsFault = {
    ...DETECTED_FAULT,
    id: 'null-optionals',
    expectTest: null,
    requirement: null,
    timeoutMs: null
  };
  const emptyReplacementFault = { ...DETECTED_FAULT, id: 'empty-replacement', replacement: '' };
  const fx = createFixture([aliasFault, nullOptionalsFault, emptyReplacementFault]);
  try {
    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
    assert.equal(result.status, 0, result.output);
    const report = parseJsonStdout(result);
    assert.deepEqual(summaryCounts(report), { detected: 3, undetected: 0, invalid: 0 });

    fs.writeFileSync(fx.catalog, `${JSON.stringify([DETECTED_FAULT], null, 2)}\n`, 'utf8');
    const bare = runFaultInjection(fx.dir, fx.catalog, ['--json']);
    assert.equal(bare.status, 0, bare.output);
    assert.deepEqual(summaryCounts(parseJsonStdout(bare)), { detected: 1, undetected: 0, invalid: 0 });
  } finally {
    removeTree(fx.dir);
  }
});

test('00147 AC3: extractFailingTests ignores spec-reporter headings and keeps test names', () => {
  const namedFailure = [
    '✖ gate allows equal score (3.5715ms)',
    '✔ another test (1.0ms)',
    '✖ failing tests:',
    'test at lib.test.cjs:5:1',
    '✖ gate allows equal score (3.5715ms)',
    'ℹ pass 1'
  ].join('\n');
  assert.deepEqual(extractFailingTests(namedFailure), ['gate allows equal score']);

  const loadFailure = [
    '✖ lib.test.cjs (86.68ms)',
    '✖ failing tests:',
    'test at lib.test.cjs:1:1',
    '✖ lib.test.cjs (86.68ms)',
    'ℹ fail 1'
  ].join('\n');
  assert.deepEqual(extractFailingTests(loadFailure), ['lib.test.cjs']);

  const tapFailure = [
    'TAP version 13',
    'not ok 1 - gate allows equal score',
    'not ok 2 - lib.test.cjs'
  ].join('\n');
  assert.deepEqual(extractFailingTests(tapFailure), ['gate allows equal score', 'lib.test.cjs']);
});

// Spec 00377 AC12: when the project root contains node_modules, the isolated
// copy exposes it through a symlink/junction without mutating the original
// tree, a dependency-importing consumer can now detect a real behavior fault,
// and module-resolution failures (covered above with missingdep) remain
// undetected. The link must be removed before the temp tree is deleted.
test('00377 AC12: dependency-importing fixture resolves linked node_modules, detects a real fault, and preserves the original tree', () => {
  const fx = createDependencyFixture([DEPENDENCY_FAULT], { dirty: true });
  try {
    const before = snapshotTree(fx.dir);
    const depHashBefore = sha256(fs.readFileSync(path.join(fx.dir, 'node_modules', 'tinydep', 'index.js')));
    const nodeModulesStatBefore = fs.lstatSync(path.join(fx.dir, 'node_modules'));

    withPrivateTmp((tmpDir) => {
      const result = runFaultInjection(fx.dir, fx.catalog, ['--json'], {
        TMPDIR: tmpDir,
        TMP: tmpDir,
        TEMP: tmpDir
      });
      assert.equal(result.status, 0, `dependency-backed fault must be detected (exit 0): ${result.output}`);
      const report = parseJsonStdout(result);
      const entries = faultEntries(report);
      assert.equal(entries.length, 1);
      assert.equal(entries[0].id, DEPENDENCY_FAULT.id);
      assert.equal(entries[0].status, 'detected');
      assert.equal(entries[0].detected, true);
      assert.equal(entries[0].exitCode, 1, 'the failing test command exits non-zero');
      assert.ok(
        entries[0].failingTests.includes('dependency gate allows equal score'),
        `failingTests names the dependency-backed failing test: ${JSON.stringify(entries[0].failingTests)}`
      );
      assert.equal(entries[0].restored, true);
      assert.deepEqual(report.summary, { detected: 1, undetected: 0, invalid: 0, total: 1 });

      const after = snapshotTree(fx.dir);
      assert.deepEqual(after, before, 'the original tree (including node_modules and dirty files) must stay byte-identical');
      assert.equal(
        sha256(fs.readFileSync(path.join(fx.dir, 'node_modules', 'tinydep', 'index.js'))),
        depHashBefore,
        'original node_modules dependency bytes must stay unchanged'
      );
      assert.equal(
        fs.lstatSync(path.join(fx.dir, 'node_modules')).isDirectory(),
        nodeModulesStatBefore.isDirectory(),
        'original node_modules must remain a real directory, not replaced by a link'
      );
      assert.deepEqual(fs.readdirSync(tmpDir), [],
        'the isolated temp tree and its node_modules symlink must be removed after the run');
    });
  } finally {
    removeTree(fx.dir);
  }
});

test('00377 AC12: node_modules link creation failure is an isolation failure (exit 2, fail closed) with no leftover temp link', () => {
  const fx = createDependencyFixture([DEPENDENCY_FAULT]);
  const stubDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-symlink-stub-'));
  try {
    const before = snapshotTree(fx.dir);
    const stubPath = path.join(stubDir, 'deny-symlink.cjs');
    fs.writeFileSync(stubPath, `'use strict';
const fs = require('fs');
fs.symlinkSync = function denySymlink() {
  const err = new Error('simulated symlink denial');
  err.code = 'EACCES';
  throw err;
};
`, 'utf8');

    withPrivateTmp((tmpDir) => {
      const env = {
        ...process.env,
        NODE_OPTIONS: `--require=${stubPath}`,
        TMPDIR: tmpDir,
        TMP: tmpDir,
        TEMP: tmpDir
      };
      delete env.NODE_TEST_CONTEXT;
      const proc = spawnSync(
        process.execPath,
        [CLI, '--root', fx.dir, '--faults', fx.catalog, '--json'],
        { cwd: fx.dir, encoding: 'utf8', timeout: 120000, env }
      );
      assert.equal(proc.error, undefined, proc.error ? proc.error.message : '');
      const output = `${proc.stdout || ''}\n${proc.stderr || ''}`;
      assert.equal(proc.status, 2, `link failure must exit exactly 2 (fail closed): ${output}`);
      const report = JSON.parse((proc.stdout || '').trim());
      const entries = faultEntries(report);
      assert.equal(entries.length, 1);
      assert.equal(entries[0].status, 'invalid');
      assert.equal(entries[0].invalid, true);
      assert.equal(entries[0].detected, false);
      assert.equal(entries[0].unverified, true);
      assert.match(entries[0].error || '', /node_modules/i, `error names node_modules: ${entries[0].error}`);
      assert.match(entries[0].error || '', /fail closed|no mutations/i, `error states fail closed: ${entries[0].error}`);
      assert.deepEqual(summaryCounts(report), { detected: 0, undetected: 0, invalid: 1 });
      assert.deepEqual(snapshotTree(fx.dir), before, 'link failure must not mutate the original tree');
      assert.deepEqual(fs.readdirSync(tmpDir), [],
        'the isolated temp tree must be removed even when linking node_modules fails');
    });
  } finally {
    fs.rmSync(stubDir, { recursive: true, force: true });
    removeTree(fx.dir);
  }
});

test('00377 AC12: HELP documents the read-only node_modules link and undetected module-resolution failures', () => {
  const help = spawnSync(process.execPath, [CLI, '--help'], { cwd: REPO_ROOT, encoding: 'utf8', timeout: 30000 });
  const output = `${help.stdout || ''}\n${help.stderr || ''}`;
  assert.equal(help.status, 0, output);
  assert.match(output, /node_modules/, 'help documents node_modules exposure');
  assert.match(output, /symlink|junction/i, 'help names the symlink/junction exposure');
  assert.match(output, /read-?only|never written|not written|unmodified/i, 'help states node_modules is exposed read-only');
  assert.match(output, /module-resolution/i, 'help keeps the module-resolution rule');
  assert.match(output, /undetected/i, 'help states module-resolution failures remain undetected');
});
