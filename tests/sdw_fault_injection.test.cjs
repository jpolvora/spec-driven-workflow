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

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_fault_injection_governance.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// Spec 00116 (fault-injection gate) AC7-AC9: delivery gates, config sync, and the
// auditable non-revival of archived spec 00018. Test-authoring only; no production code.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { assertConfigSchemaSync } = require('./fixtures/config_schema_sync.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const CLI = path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'fault_injection.cjs');
const DOCTOR_CLI = path.join(REPO_ROOT, 'skills', 'sdw-rules', 'scripts', 'sdw_rules.cjs');
const SPEC_PATH =
  path.join(REPO_ROOT, '.sdw', 'specs', '00116-us-157-fault-injection-gate-prove-tests.md');
const CONFIG_PATH = path.join(REPO_ROOT, '.sdw', 'config.json');
const SCHEMA_PATH = path.join(REPO_ROOT, '.sdw', 'config.schema.json');
const REF_SCHEMA_PATH =
  path.join(REPO_ROOT, 'skills', 'sdw-config', 'references', 'config.schema.json');
const DIRECTORY_STRUCTURE_PATH = path.join(REPO_ROOT, '.sdw', 'directory-structure.md');
const SKILL_PATH = path.join(REPO_ROOT, 'skills', 'sdw-run', 'SKILL.md');
const RUN_CLI_PATH = path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs');
const SITE_INDEX_PATH = path.join(REPO_ROOT, 'docs', 'index.html');

function cleanEnv(extra = {}) {
  const env = { ...process.env, ...extra };
  delete env.NODE_TEST_CONTEXT;
  return env;
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function spawnNode(args, extraEnv = {}) {
  const proc = spawnSync(process.execPath, args, {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    timeout: 120000,
    maxBuffer: 16 * 1024 * 1024,
    env: cleanEnv(extraEnv)
  });
  assert.equal(proc.error, undefined, proc.error ? proc.error.message : '');
  return { status: proc.status, stdout: proc.stdout || '', stderr: proc.stderr || '',
    output: `${proc.stdout || ''}\n${proc.stderr || ''}` };
}

function listFilesRecursive(dir) {
  const files = [];
  for (const name of fs.readdirSync(dir).sort()) {
    const abs = path.join(dir, name);
    if (fs.lstatSync(abs).isDirectory()) files.push(...listFilesRecursive(abs));
    else files.push(path.relative(REPO_ROOT, abs));
  }
  return files;
}

test('00116 AC7: sdw-rules doctor passes with exit exactly 0', () => {
  const result = spawnNode([DOCTOR_CLI, 'doctor']);
  assert.equal(result.status, 0, result.output);
  assert.match(result.output, /sdw-rules doctor passed/, result.output);
  assert.match(result.output, /0 violations/, result.output);
});

// CR-003 regression: the gate already runs the suite, so AC7 asserts the
// wiring instead of re-running the whole suite recursively from inside it.
test('00116 AC7: npm test wiring points at the full suite and doctor passes (no nested suite)', () => {
  // The AC7 entry point itself must be the suite it claims to run.
  const pkg = readJson(path.join(REPO_ROOT, 'package.json'));
  assert.equal(pkg.scripts.test, 'node --test tests/*.test.cjs');

  const result = spawnNode([DOCTOR_CLI, 'doctor']);
  assert.equal(result.status, 0, result.output);
  assert.match(result.output, /sdw-rules doctor passed/, result.output);

  const ownSource = fs.readFileSync(__filename, 'utf8');
  assert.doesNotMatch(ownSource, /spawnSync\s*\(\s*npmBin/,
    'governance suite must not spawn a nested npm test run');
});

test('00116 AC8: every .sdw/config.json key is synced in both config schemas', () => {
  assertConfigSchemaSync({
    configPath: CONFIG_PATH,
    schemaPath: SCHEMA_PATH,
    refSchemaPath: REF_SCHEMA_PATH,
    labels: {
      schema: '.sdw/config.schema.json',
      ref: 'skills/sdw-config/references/config.schema.json'
    }
  });
});

test('00377 AC1: fault-injection config keys are synced across config.json and both schema copies', () => {
  const config = readJson(CONFIG_PATH);
  assert.equal(
    typeof (config.verification && config.verification.faultInjectionEnabled),
    'boolean',
    '.sdw/config.json must declare verification.faultInjectionEnabled as a boolean'
  );
  assert.equal(
    typeof (config.verification && config.verification.faultInjectionCatalog),
    'string',
    '.sdw/config.json must declare verification.faultInjectionCatalog as a string'
  );
  assert.ok(
    config.verification.faultInjectionCatalog.trim().length > 0,
    '.sdw/config.json must set verification.faultInjectionCatalog to a non-empty string'
  );

  for (const [label, file] of [['.sdw/config.schema.json', SCHEMA_PATH],
    ['skills/sdw-config/references/config.schema.json', REF_SCHEMA_PATH]]) {
    const schema = readJson(file);
    const verification = schema.properties && schema.properties.verification;
    const properties = verification && verification.properties;
    assert.ok(properties, `${label} must declare verification properties`);
    assert.equal(
      properties.faultInjectionEnabled && properties.faultInjectionEnabled.type,
      'boolean',
      `${label} verification.faultInjectionEnabled must be boolean`
    );
    assert.equal(
      properties.faultInjectionEnabled && properties.faultInjectionEnabled.default,
      false,
      `${label} verification.faultInjectionEnabled must default to exactly false`
    );
    assert.equal(
      properties.faultInjectionCatalog && properties.faultInjectionCatalog.type,
      'string',
      `${label} verification.faultInjectionCatalog must be string`
    );
    assert.equal(
      properties.faultInjectionCatalog && properties.faultInjectionCatalog.default,
      '.sdw/faults.json',
      `${label} verification.faultInjectionCatalog must default to exactly ".sdw/faults.json"`
    );
    assert.equal(verification.additionalProperties, false, `${label} verification stays closed`);
  }
});

test('00116 AC8: directory-structure and the owning CLI sync the faults.json artifact', () => {
  assert.ok(fs.existsSync(CLI), 'owning CLI anchor exists at skills/sdw-run/scripts/fault_injection.cjs');
  const structure = fs.readFileSync(DIRECTORY_STRUCTURE_PATH, 'utf8');
  for (const needle of ['.sdw/config.json', '.sdw/config.schema.json', '.sdw/faults.json',
    'skills/sdw-run/scripts/fault_injection.cjs']) {
    assert.ok(structure.includes(needle), `.sdw/directory-structure.md must mention ${needle}`);
  }

  const help = spawnNode([CLI, '--help']);
  assert.equal(help.status, 0, help.output);
  assert.ok(help.stdout.includes('<root>/.sdw/faults.json'),
    `CLI help must document the default catalog path .sdw/faults.json: ${help.output}`);
});

test('00116 AC9: the spec lists exactly what was not revived from spec 00018, and why', () => {
  assert.ok(fs.existsSync(SPEC_PATH), 'spec 00116 exists');
  const spec = fs.readFileSync(SPEC_PATH, 'utf8');
  for (const item of ['verifier agent', 'scratch-worktree lifecycle', '`audit` command',
    'ship-blocking verdicts']) {
    assert.ok(spec.includes(item), `spec must explicitly list the not-revived item: ${item}`);
  }
  assert.ok(spec.includes('not** a revival'), 'spec must frame 00116 as not a revival of 00018');
  assert.ok(spec.includes('lean successor'), 'spec must name the lean-successor rationale');
  assert.ok(spec.includes('excluded from the lean baseline because'),
    'spec must state why 00018 was excluded from the lean baseline');
});

test('00116 AC9: no 00018 surface was revived in config, scripts, or the CLI', () => {
  for (const [label, file] of [['.sdw/config.json', CONFIG_PATH],
    ['.sdw/config.schema.json', SCHEMA_PATH],
    ['skills/sdw-config/references/config.schema.json', REF_SCHEMA_PATH]]) {
    const parsed = readJson(file);
    const properties = label.endsWith('config.json') ? parsed : (parsed.properties || {});
    assert.equal(properties.freshVerifyEnabled, undefined,
      `${label} must not revive the freshVerifyEnabled key from spec 00018`);
  }

  const scriptsDir = path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts');
  const revived = listFilesRecursive(scriptsDir)
    .filter((file) => /fresh|verif|audit/i.test(path.basename(file)));
  assert.deepEqual(revived, [], `no fresh-verify/verifier/audit script may be revived; found: ${revived.join(', ')}`);

  const help = spawnNode([CLI, '--help']);
  assert.equal(help.status, 0, help.output);
  assert.doesNotMatch(help.stdout, /worktree|verdict|ship-blocking|fresh/i,
    `CLI help must not revive scratch-worktree lifecycle or ship-blocking verdicts: ${help.output}`);

  // Repeated attempts: both forms are rejected fail-closed with distinct messages (exit exactly 2).
  const positional = spawnNode([CLI, 'audit']);
  assert.equal(positional.status, 2, positional.output);
  assert.match(positional.output, /unknown argument audit/, positional.output);
  const option = spawnNode([CLI, '--audit']);
  assert.equal(option.status, 2, option.output);
  assert.match(option.output, /unknown option --audit/, option.output);
});

// CR-002 regression: fault-injection documents a direct CLI anchor, so it
// must not sit under "Subcommands" (every entry there is a sdw_run.cjs
// subcommand). It lives under "Standalone Tools" and the published site
// island carries the same placement.
test('00116 CR-002: fault-injection bullet is a standalone tool, not a sdw_run.cjs subcommand', () => {
  const skill = fs.readFileSync(SKILL_PATH, 'utf8');
  const subcommandsStart = skill.indexOf('## Subcommands');
  const standaloneStart = skill.indexOf('## Standalone Tools');
  assert.ok(subcommandsStart !== -1, 'SKILL.md carries a Subcommands section');
  assert.ok(standaloneStart > subcommandsStart, 'SKILL.md carries a Standalone Tools section after Subcommands');

  const subcommandsSection = skill.slice(subcommandsStart, standaloneStart);
  assert.doesNotMatch(subcommandsSection, /`fault-injection/,
    'fault-injection must not be listed as a sdw_run.cjs subcommand');

  const standaloneSection = skill.slice(standaloneStart, skill.indexOf('## One Specification Per Run'));
  assert.match(standaloneSection, /`fault-injection/,
    'fault-injection is documented under Standalone Tools');
  assert.ok(standaloneSection.includes('node skills/sdw-run/scripts/fault_injection.cjs'),
    'standalone bullet names the direct CLI anchor');
  assert.ok(standaloneSection.includes('not a `sdw_run.cjs` subcommand'),
    'standalone bullet states it is not a sdw_run.cjs subcommand');

  // The documented anchor is the direct CLI; sdw_run.cjs has no such subcommand.
  const help = spawnNode([CLI, '--help']);
  assert.equal(help.status, 0, help.output);
  const viaRun = spawnNode([RUN_CLI_PATH, 'fault-injection']);
  assert.equal(viaRun.status, 1, viaRun.output);
  assert.match(viaRun.output, /Unknown subcommand: "fault-injection"/, viaRun.output);

  const html = fs.readFileSync(SITE_INDEX_PATH, 'utf8');
  assert.ok(html.includes('\\n## Standalone Tools\\n\\n- `fault-injection'),
    'docs/index.html island places the fault-injection bullet directly under Standalone Tools');
});

// ---------------------------------------------------------------------------
// Spec 00377 AC10: documentation, config/schema copies, ship evidence contract,
// and generated site claims stay synchronized with the opt-in Step 4 gate.
// ---------------------------------------------------------------------------

const ORCHESTRATOR_PATH = path.join(REPO_ROOT, 'skills', 'sdw-run', 'references', 'orchestrator_protocol.md');
const SHIP_PROTOCOL_PATH = path.join(REPO_ROOT, 'skills', 'sdw-ship-pr', 'references', 'ship_protocol.md');
const CONFIG_SPEC_PATH = path.join(REPO_ROOT, 'skills', 'sdw-config', 'references', 'config_spec.md');
const README_PATH = path.join(REPO_ROOT, 'README.md');
const FEATURES_PATH = path.join(REPO_ROOT, 'FEATURES.md');
const CONFIG_CLI_PATH = path.join(REPO_ROOT, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');

function sliceBetween(text, startMarker, endMarker) {
  const start = text.indexOf(startMarker);
  assert.ok(start !== -1, `missing section start: ${startMarker}`);
  const end = endMarker ? text.indexOf(endMarker, start + startMarker.length) : -1;
  assert.ok(!endMarker || end !== -1, `missing section end: ${endMarker}`);
  return text.slice(start, end === -1 ? undefined : end);
}

function readSkillsDataIsland(html) {
  const match = html.match(/<script[^>]*type=["']application\/json["'][^>]*\bid=["']skills-data["'][^>]*>([\s\S]*?)<\/script>/i)
    || html.match(/<script[^>]*\bid=["']skills-data["'][^>]*>([\s\S]*?)<\/script>/i);
  assert.ok(match, 'docs/index.html carries the generated skills-data island');
  return JSON.parse(match[1].trim());
}

test('00377 AC10: sdw-run SKILL.md Step 4 and Standalone Tools document the opt-in Step 4 fault-injection gate', () => {
  const skill = fs.readFileSync(SKILL_PATH, 'utf8');
  const step4 = sliceBetween(skill, '4. **Implementation Execution', '5. **Evaluate Conformance Score');
  assert.match(step4, /fault[- ]injection/i, 'SKILL.md Step 4 must document the opt-in fault-injection substep');
  assert.ok(step4.includes('faultInjectionEnabled'), 'Step 4 must name verification.faultInjectionEnabled');
  assert.ok(step4.includes('faultInjectionCatalog'), 'Step 4 must name verification.faultInjectionCatalog');
  assert.ok(step4.includes('.sdw/faults.json'), 'Step 4 must name the default catalog .sdw/faults.json');
  assert.match(step4, /default[^\n]{0,12}false/i, 'Step 4 must document the default-off setting');
  assert.match(step4, /gates\.faultInjection|gate\.faultInjection|step 4[^\n]{0,40}fault/i,
    'Step 4 must document the recorded gate entry');
  assert.ok(step4.includes('step-4-fault-injection.json'), 'Step 4 must name the Step 4 fault-injection artifact');
  assert.match(step4, /blockedGate[^\n]{0,100}faultInjection|faultInjection[^\n]{0,100}blockedGate/i,
    'Step 4 must document faultInjection failure mapping');

  const standaloneStart = skill.indexOf('## Standalone Tools');
  const standaloneEnd = skill.indexOf('## One Specification Per Run');
  assert.ok(standaloneStart !== -1 && standaloneEnd > standaloneStart, 'Standalone Tools section exists');
  const standalone = skill.slice(standaloneStart, standaloneEnd);
  assert.match(standalone, /`?fault-injection/, 'standalone fault-injection bullet stays in Standalone Tools');
  assert.match(standalone, /opt-in[^\n]{0,120}Step 4|Step 4[^\n]{0,120}opt-in/i,
    'standalone bullet must state the CLI is also the opt-in Step 4 substep');
  assert.ok(standalone.includes('faultInjectionEnabled'),
    'standalone bullet must name verification.faultInjectionEnabled for the opt-in wiring');

  assert.doesNotMatch(skill, /not a default `sdw-run` gate in this delivery/i,
    'SKILL.md must drop the stale "not a default gate in this delivery" claim');
  assert.doesNotMatch(skill, /Standalone-first: not a default/i,
    'SKILL.md must drop the stale standalone-only claim');
});

test('00377 AC10: orchestrator_protocol documents precedence, ordering, report/artifact, failure mapping, and node_modules isolation', () => {
  const protocol = fs.readFileSync(ORCHESTRATOR_PATH, 'utf8');
  const gateSection = sliceBetween(protocol, '### Build & Test Verification Gates', '### LLM-Judge Conformance Scoring');
  const faultSection = sliceBetween(protocol, '#### Fault Injection Gate', '### LLM-Judge Conformance Scoring');

  assert.match(gateSection, /fault[- ]injection/i, 'Build & Test Verification Gates must mention the fault-injection substep');
  assert.ok(gateSection.includes('verification.faultInjectionEnabled'),
    'Build & Test Verification Gates must name verification.faultInjectionEnabled');
  assert.ok(gateSection.includes('verification.faultInjectionCatalog'),
    'Build & Test Verification Gates must name verification.faultInjectionCatalog');

  for (const needle of [
    'verification.faultInjectionEnabled',
    'verification.faultInjectionCatalog',
    '.sdw/faults.json',
    'gates.faultInjection',
    'artifactPath',
    'treeHash',
    'blockedGate',
    'faultInjection',
    'disabled',
    'enableTestingFeatures is false',
    'test-gate-not-passed',
    'node_modules'
  ]) {
    assert.ok(faultSection.includes(needle), `Fault Injection Gate subsection must document "${needle}"`);
  }
  assert.match(faultSection, /after[^\n]{0,100}test gate|after the existing test/i,
    'gate ordering must run after the test gate');
  assert.match(faultSection, /before[^\n]{0,80}Step 4|before[^\n]{0,80}returns/i,
    'gate ordering must finish within Step 4 before it completes');
  assert.ok(faultSection.includes('step-4-fault-injection.json'),
    'Fault Injection Gate subsection must name the Step 4 artifact file');
  assert.match(faultSection, /failedDeliveryGates|deliver[^\n]{0,60}prevent|prevent[^\n]{0,60}deliver/i,
    'failure must map through delivery blocking');
  assert.match(faultSection, /ship/i, 'failure must note shipping prevention');
  assert.match(faultSection, /preserv[^\n]{0,80}exit|exit[^\n]{0,80}preserv|standalone exit/i,
    'standalone exit code provenance must be documented');
  assert.match(faultSection, /symlink|junction/i, 'node_modules isolation must name symlink/junction exposure');
  assert.match(faultSection, /read-?only/i, 'node_modules isolation must state read-only exposure');
  assert.match(faultSection, /module-resolution/i, 'node_modules isolation must retain the module-resolution rule');
  assert.match(faultSection, /undetected/i, 'module-resolution failures must remain undetected');
  assert.match(faultSection, /node skills\/sdw-run\/scripts\/fault_injection\.cjs/,
    'standalone CLI anchor remains documented');

  assert.doesNotMatch(protocol, /Fault injection is \*\*not\*\* a default `sdw-run` gate/i,
    'orchestrator protocol must drop the stale no Step 4 wiring claim');
  assert.doesNotMatch(protocol, /no Step 4\/5 wiring/i, 'orchestrator protocol must drop the stale no-wiring note');
  assert.doesNotMatch(protocol, /therefore fails to load in the copy/i,
    'orchestrator protocol must drop the stale node_modules-excluded failure expectation');
});

test('00377 AC10: config schema/defaults, root config copies, config_spec, ship_protocol, and directory-structure stay synced', () => {
  const config = readJson(CONFIG_PATH);
  assert.equal(typeof config.verification.faultInjectionEnabled, 'boolean');
  assert.equal(typeof config.verification.faultInjectionCatalog, 'string');
  assert.ok(config.verification.faultInjectionCatalog.trim().length > 0);
  assert.equal(
    fs.readFileSync(SCHEMA_PATH, 'utf8'),
    fs.readFileSync(REF_SCHEMA_PATH, 'utf8'),
    '.sdw/config.schema.json and skills/sdw-config/references/config.schema.json must stay byte-identical'
  );
  for (const file of [CONFIG_SPEC_PATH]) {
    const text = fs.readFileSync(file, 'utf8');
    assert.ok(text.includes('faultInjectionEnabled'), `${path.relative(REPO_ROOT, file)} must document faultInjectionEnabled`);
    assert.ok(text.includes('faultInjectionCatalog'), `${path.relative(REPO_ROOT, file)} must document faultInjectionCatalog`);
    assert.ok(text.includes('.sdw/faults.json'), `${path.relative(REPO_ROOT, file)} must document the .sdw/faults.json default`);
  }
  const shipProtocol = fs.readFileSync(SHIP_PROTOCOL_PATH, 'utf8');
  assert.ok(shipProtocol.includes('faultInjection'), 'ship_protocol must surface faultInjection evidence');
  assert.ok(shipProtocol.includes('blockedGate'), 'ship_protocol must surface blockedGate failure state');
  assert.match(shipProtocol, /Step 4[^\n]{0,120}failed|failed[^\n]{0,120}Step 4/i,
    'ship_protocol must note a failed fault-injection gate leaves Step 4 failed');
  assert.match(shipProtocol, /refuses shipping|refuse shipping/i,
    'ship_protocol must state shipping refuses through the Step 4 check');

  // Validate the repository config without depending on host SCM credentials:
  // copy the config into a temp project with scmProvider "none" so the check
  // stays deterministic in CI where the SCM CLI is unauthenticated.
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00377-config-'));
  try {
    const tmpSdw = path.join(tmpRoot, '.sdw');
    fs.mkdirSync(path.join(tmpSdw, 'specs'), { recursive: true });
    fs.copyFileSync(
      path.join(REPO_ROOT, '.sdw', 'config.schema.json'),
      path.join(tmpSdw, 'config.schema.json')
    );
    fs.copyFileSync(
      path.join(REPO_ROOT, '.sdw', 'directory-structure.md'),
      path.join(tmpSdw, 'directory-structure.md')
    );
    const configForCheck = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    configForCheck.scmProvider = 'none';
    fs.writeFileSync(path.join(tmpSdw, 'config.json'), JSON.stringify(configForCheck, null, 2), 'utf8');

    const check = spawnNode([
      CONFIG_CLI_PATH,
      'check',
      '--root',
      tmpRoot,
      '--skills-root',
      path.join(REPO_ROOT, 'skills'),
      '--json'
    ]);
    assert.equal(check.status, 0, `sdw-config check must pass with the synced config/schema:\n${check.output}`);
    assert.match(check.output, /"valid":\s*true/, `sdw-config check must report valid: true:\n${check.output}`);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  // Chosen design adds only a file inside the existing artifacts directory and
  // reuses .sdw/faults.json, so directory-structure needs no new layout.
  const structure = fs.readFileSync(DIRECTORY_STRUCTURE_PATH, 'utf8');
  assert.ok(structure.includes('.sdw/faults.json'), 'directory-structure keeps documenting .sdw/faults.json');
  assert.match(structure, /\{slug\}\/\{runId\}\//, 'directory-structure documents the existing per-run artifact tree');
});

test('00377 AC10: README, FEATURES, docs/index.html prose and skills-data island carry the opt-in Step 4 claims', () => {
  const readme = fs.readFileSync(README_PATH, 'utf8');
  assert.ok(readme.includes('faultInjectionEnabled'), 'README.md must name verification.faultInjectionEnabled');
  assert.ok(readme.includes('faultInjectionCatalog'), 'README.md must name verification.faultInjectionCatalog');
  assert.ok(readme.includes('.sdw/faults.json'), 'README.md must name the .sdw/faults.json catalog default');
  assert.match(readme, /opt-in[^\n]{0,120}fault[- ]injection|fault[- ]injection[^\n]{0,120}opt-in/i,
    'README.md must describe the opt-in fault-injection gate');
  assert.match(readme, /Step 4/i, 'README.md must place fault injection in Step 4');

  const features = fs.readFileSync(FEATURES_PATH, 'utf8');
  assert.ok(features.includes('faultInjectionEnabled'), 'FEATURES.md must name verification.faultInjectionEnabled');
  assert.ok(features.includes('faultInjectionCatalog'), 'FEATURES.md must name verification.faultInjectionCatalog');
  assert.ok(features.includes('.sdw/faults.json'), 'FEATURES.md must name the .sdw/faults.json catalog default');
  assert.match(features, /opt-in[^\n]{0,120}Step 4|Step 4[^\n]{0,120}opt-in/i,
    'FEATURES.md must describe the opt-in Step 4 gate');
  assert.match(features, /node_modules/i, 'FEATURES.md must document node_modules isolation');
  assert.doesNotMatch(features, /not as a default `sdw-run` gate/i,
    'FEATURES.md must drop the stale not-a-default-gate claim');

  const html = fs.readFileSync(SITE_INDEX_PATH, 'utf8');
  const island = readSkillsDataIsland(html);
  const islandText = island['sdw-run'] || '';
  assert.ok(islandText.includes('faultInjectionEnabled'), 'skills-data island must carry the updated sdw-run fault-injection docs');
  assert.ok(islandText.includes('faultInjectionCatalog'), 'skills-data island must carry the catalog key');
  assert.ok(islandText.includes('.sdw/faults.json'), 'skills-data island must carry the catalog default');
  assert.ok(islandText.includes('step-4-fault-injection.json'), 'skills-data island must carry the Step 4 artifact name');
  assert.doesNotMatch(islandText, /not a default `sdw-run` gate in this delivery/i,
    'skills-data island must not carry the stale standalone-only claim');

  const prose = html.replace(/<script[^>]*\bid=["']skills-data["'][^>]*>[\s\S]*?<\/script>/i, '');
  assert.ok(prose.includes('faultInjectionEnabled'), 'docs/index.html prose must name verification.faultInjectionEnabled');
  assert.match(prose, /opt-in[^\n]{0,160}fault[- ]injection|fault[- ]injection[^\n]{0,160}opt-in/i,
    'docs/index.html prose must describe the opt-in fault-injection gate');
  assert.match(prose, /Step 4/i, 'docs/index.html prose must place the gate in Step 4');
});
}

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_fault_injection_step4.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// Spec 00377 AC1-AC4: opt-in fault-injection Step 4 gate configuration,
// precedence, catalog isolation, and timeout behavior. Test-authoring only.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(REPO_ROOT, '.sdw', 'config.json');
const SCHEMA_PATH = path.join(REPO_ROOT, '.sdw', 'config.schema.json');
const REF_SCHEMA_PATH = path.join(
  REPO_ROOT,
  'skills',
  'sdw-config',
  'references',
  'config.schema.json'
);

const LIB_SOURCE = `'use strict';
function isAllowed(score, min) { return score >= min; }
module.exports = { isAllowed };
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
  testCommand: 'node --test lib.test.cjs',
  requirement: 'REQ-score-gate: equal scores pass'
};

function git(cwd, args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function createProject(t, options = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-377-step4-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, '.sdw', 'state'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'lib.js'), LIB_SOURCE, 'utf8');
  fs.writeFileSync(path.join(dir, 'lib.test.cjs'), LIB_TEST_SOURCE, 'utf8');
  fs.writeFileSync(path.join(dir, 'README.md'), '# fixture\n', 'utf8');
  if (options.catalog !== undefined) {
    const raw = typeof options.catalog === 'string'
      ? options.catalog
      : `${JSON.stringify({ faults: options.catalog }, null, 2)}\n`;
    fs.writeFileSync(path.join(dir, '.sdw', 'faults.json'), raw, 'utf8');
  }
  git(dir, ['init', '-q']);
  git(dir, ['config', 'user.email', 'test@example.com']);
  git(dir, ['config', 'user.name', 'SDW Test']);
  git(dir, ['add', '-A']);
  git(dir, ['commit', '-qm', 'fixture']);
  return dir;
}

function createState(project, slug) {
  return stateManager.createRunState({
    root: project,
    specPath: '.sdw/specs/00377-fixture.md',
    slug
  });
}

function baseConfig(verification = {}, overrides = {}) {
  return {
    enableTestingFeatures: true,
    ...overrides,
    runAllTests: true,
    verification: {
      testCommand: 'node -e "process.exit(0)"',
      testScope: 'full',
      timeoutMs: 120000,
      ...verification
    },
    implementation: {
      testPatterns: ['tests/**', '**/*.test.*', '**/*.spec.*']
    }
  };
}

function captureConsole(fn) {
  const logs = [];
  const origLog = console.log;
  const origError = console.error;
  const origWarn = console.warn;
  console.log = (...args) => logs.push(args.join(' '));
  console.error = (...args) => logs.push(args.join(' '));
  console.warn = (...args) => logs.push(args.join(' '));
  try {
    return { result: fn(), logs };
  } finally {
    console.log = origLog;
    console.error = origError;
    console.warn = origWarn;
  }
}

function runGate(t, project, config, options = {}) {
  let artifactsDir = options.artifactsDir;
  if (!artifactsDir) {
    artifactsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-377-artifacts-'));
    t.after(() => fs.rmSync(artifactsDir, { recursive: true, force: true }));
  }
  const { result, logs } = captureConsole(() => sdwRun.runVerificationGates(project, config, {
    ...options,
    artifactsDir
  }));
  return { result, logs, artifactsDir };
}

function listFaultArtifacts(dirs) {
  const found = [];
  const walk = (dir) => {
    if (!dir || !fs.existsSync(dir)) return;
    for (const name of fs.readdirSync(dir)) {
      const abs = path.join(dir, name);
      const stat = fs.lstatSync(abs);
      if (stat.isSymbolicLink()) continue;
      if (stat.isDirectory()) {
        if (name === '.git') continue;
        walk(abs);
      } else if (name.endsWith('-step-4-fault-injection.json')) {
        found.push(abs);
      }
    }
  };
  for (const dir of dirs) walk(dir);
  return found;
}

function markerFaults(markerFile) {
  return [{
    id: 'marker-fault',
    file: 'lib.js',
    anchor: 'score >= min',
    replacement: 'score < min',
    testCommand: `node -e "require('fs').writeFileSync(process.argv[1], 'fault-ran')" ${JSON.stringify(markerFile)}`,
    requirement: 'REQ-marker: running the fault CLI writes a marker'
  }];
}

test('00377 AC1: config, published schemas, and embedded defaults expose the opt-in keys with exact defaults', () => {
  const config = readJson(CONFIG_PATH);
  assert.equal(
    typeof config.verification.faultInjectionEnabled,
    'boolean',
    '.sdw/config.json must declare verification.faultInjectionEnabled as a boolean'
  );
  assert.equal(
    typeof config.verification.faultInjectionCatalog,
    'string',
    '.sdw/config.json must declare verification.faultInjectionCatalog as a string'
  );
  assert.ok(
    config.verification.faultInjectionCatalog.trim().length > 0,
    '.sdw/config.json must set verification.faultInjectionCatalog to a non-empty string'
  );

  for (const [label, file] of [
    ['.sdw/config.schema.json', SCHEMA_PATH],
    ['skills/sdw-config/references/config.schema.json', REF_SCHEMA_PATH]
  ]) {
    const schema = readJson(file);
    const verification = schema.properties.verification;
    const enabled = verification.properties.faultInjectionEnabled;
    const catalog = verification.properties.faultInjectionCatalog;
    assert.ok(enabled, `${label} must declare verification.faultInjectionEnabled`);
    assert.equal(enabled.type, 'boolean', `${label} faultInjectionEnabled type`);
    assert.equal(enabled.default, false, `${label} faultInjectionEnabled default`);
    assert.ok(catalog, `${label} must declare verification.faultInjectionCatalog`);
    assert.equal(catalog.type, 'string', `${label} faultInjectionCatalog type`);
    assert.equal(catalog.default, '.sdw/faults.json', `${label} faultInjectionCatalog default`);
    assert.equal(verification.additionalProperties, false, `${label} verification stays closed`);
  }
  assert.equal(
    fs.readFileSync(SCHEMA_PATH, 'utf8'),
    fs.readFileSync(REF_SCHEMA_PATH, 'utf8'),
    'both published schema copies must remain byte-identical'
  );

  assert.equal(
    sdwConfig.DEFAULT_CONFIG.verification.faultInjectionEnabled,
    false,
    'DEFAULT_CONFIG.verification.faultInjectionEnabled must default to exactly false'
  );
  assert.equal(
    sdwConfig.DEFAULT_CONFIG.verification.faultInjectionCatalog,
    '.sdw/faults.json',
    'DEFAULT_CONFIG.verification.faultInjectionCatalog must default to exactly ".sdw/faults.json"'
  );
  const embedded = sdwConfig.DEFAULT_SCHEMA.properties.verification.properties;
  assert.equal(embedded.faultInjectionEnabled.type, 'boolean');
  assert.equal(embedded.faultInjectionEnabled.default, false);
  assert.equal(embedded.faultInjectionCatalog.type, 'string');
  assert.equal(embedded.faultInjectionCatalog.default, '.sdw/faults.json');
});

test('00377 AC1: validateConfigSchema rejects non-boolean faultInjectionEnabled and non-string or empty faultInjectionCatalog naming the dotted keys', () => {
  const valid = sdwConfig.validateConfigSchema({
    specsDir: '.sdw/specs',
    verification: {
      faultInjectionEnabled: true,
      faultInjectionCatalog: 'catalogs/faults.json'
    }
  });
  assert.equal(valid.valid, true, `valid fault-injection config must pass: ${valid.errors.join('; ')}`);

  for (const value of ['true', 1, null]) {
    const result = sdwConfig.validateConfigSchema({
      specsDir: '.sdw/specs',
      verification: { faultInjectionEnabled: value }
    });
    assert.equal(result.valid, false, `faultInjectionEnabled=${JSON.stringify(value)} must be rejected`);
    assert.ok(
      result.errors.some((entry) => entry.includes('verification.faultInjectionEnabled')),
      `error must name verification.faultInjectionEnabled; got: ${result.errors.join('; ')}`
    );
  }

  for (const value of [42, '', '   ', null]) {
    const result = sdwConfig.validateConfigSchema({
      specsDir: '.sdw/specs',
      verification: { faultInjectionCatalog: value }
    });
    assert.equal(result.valid, false, `faultInjectionCatalog=${JSON.stringify(value)} must be rejected`);
    assert.ok(
      result.errors.some((entry) => entry.includes('verification.faultInjectionCatalog')),
      `error must name verification.faultInjectionCatalog; got: ${result.errors.join('; ')}`
    );
  }
});

test('00377 AC1: catalog defaults to project-relative .sdw/faults.json and an explicit relative catalog resolves against the project root', (t) => {
  const defaultProject = createProject(t, { catalog: [DETECTED_FAULT] });
  const defaultRun = runGate(t, defaultProject, baseConfig({ faultInjectionEnabled: true }));
  assert.ok(defaultRun.result.gates.faultInjection, 'Step 4 must record gates.faultInjection');
  assert.equal(defaultRun.result.gates.faultInjection.status, 'passed');
  assert.equal(
    defaultRun.result.gates.faultInjection.catalog,
    '.sdw/faults.json',
    'omitting verification.faultInjectionCatalog must resolve to exactly .sdw/faults.json'
  );

  const relativeProject = createProject(t, { catalog: '{ not valid json\n' });
  fs.mkdirSync(path.join(relativeProject, 'catalogs'), { recursive: true });
  fs.writeFileSync(
    path.join(relativeProject, 'catalogs', 'faults.json'),
    `${JSON.stringify({ faults: [DETECTED_FAULT] }, null, 2)}\n`,
    'utf8'
  );
  const relativeRun = runGate(
    t,
    relativeProject,
    baseConfig({ faultInjectionEnabled: true, faultInjectionCatalog: 'catalogs/faults.json' })
  );
  assert.ok(relativeRun.result.gates.faultInjection, 'Step 4 must record gates.faultInjection');
  assert.equal(relativeRun.result.gates.faultInjection.status, 'passed');
  assert.equal(
    relativeRun.result.gates.faultInjection.catalog,
    'catalogs/faults.json',
    'explicit relative catalog must resolve against the project root and display project-relative'
  );
});

test('00377 AC1: verification.timeoutMs is the fallback fault timeout and a per-fault timeoutMs overrides it', (t) => {
  const slowFailingCommand = (delayMs) =>
    `exec node -e "setTimeout(() => { console.log('not ok 1 - inverted gate'); process.exit(1); }, ${delayMs})"`;

  const fallbackProject = createProject(t, {
    catalog: [{ ...DETECTED_FAULT, testCommand: slowFailingCommand(1500) }]
  });
  const fallbackStart = Date.now();
  const fallbackRun = runGate(
    t,
    fallbackProject,
    baseConfig({ faultInjectionEnabled: true, timeoutMs: 400 })
  );
  const fallbackElapsed = Date.now() - fallbackStart;
  assert.ok(fallbackRun.result.gates.faultInjection, 'Step 4 must record gates.faultInjection');
  assert.equal(
    fallbackRun.result.gates.faultInjection.status,
    'failed',
    'the 1500ms fault command must be cut off by the 400ms verification.timeoutMs fallback'
  );
  assert.equal(fallbackRun.result.gates.faultInjection.exitCode, 1);
  assert.equal(fallbackRun.result.gates.faultInjection.faults[0].detected, false);
  assert.match(
    fallbackRun.result.gates.faultInjection.faults[0].error || '',
    /did not complete|ETIMEDOUT|timeout/i
  );
  assert.ok(
    fallbackElapsed < 1300,
    `fallback timeout must stop the fault near 400ms, not wait the 1500ms command; elapsed ${fallbackElapsed}ms`
  );

  const overrideProject = createProject(t, {
    catalog: [{ ...DETECTED_FAULT, testCommand: slowFailingCommand(900), timeoutMs: 5000 }]
  });
  const overrideStart = Date.now();
  const overrideRun = runGate(
    t,
    overrideProject,
    baseConfig({ faultInjectionEnabled: true, timeoutMs: 400 })
  );
  const overrideElapsed = Date.now() - overrideStart;
  assert.ok(overrideRun.result.gates.faultInjection, 'Step 4 must record gates.faultInjection');
  assert.equal(
    overrideRun.result.gates.faultInjection.status,
    'passed',
    'per-fault timeoutMs 5000 must override the 400ms verification.timeoutMs fallback'
  );
  assert.equal(overrideRun.result.gates.faultInjection.exitCode, 0);
  assert.equal(overrideRun.result.gates.faultInjection.faults[0].detected, true);
  assert.ok(
    overrideElapsed >= 850,
    `per-fault timeout must let the 900ms command finish; elapsed ${overrideElapsed}ms`
  );
});

test('00377 AC2: default-off records skipped disabled repeatedly without reading the catalog, invoking fault work, or writing an artifact', (t) => {
  const markerDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-377-marker-'));
  t.after(() => fs.rmSync(markerDir, { recursive: true, force: true }));
  const marker = path.join(markerDir, 'ran.txt');
  const project = createProject(t, { catalog: '{ this is not valid json\n' });
  const artifactsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-377-artifacts-'));
  t.after(() => fs.rmSync(artifactsDir, { recursive: true, force: true }));
  const slug = '00377-default-off';
  const state = createState(project, slug);

  // Attempt 1: faultInjectionEnabled absent; malformed default catalog must not be read.
  const absent = runGate(t, project, baseConfig(), {
    slug,
    runId: state.runId,
    artifactsDir
  });
  assert.ok(absent.result.gates.faultInjection, 'Step 4 must record gates.faultInjection');
  assert.deepEqual(absent.result.gates.faultInjection, { status: 'skipped', reason: 'disabled' });
  assert.equal(absent.result.passed, true, 'default-off must leave Step 4 passing');
  assert.deepEqual(
    listFaultArtifacts([project, artifactsDir]),
    [],
    'default-off must create no fault-injection artifact'
  );

  // Attempt 2: explicit false; valid marker catalog must not invoke the CLI.
  fs.writeFileSync(
    path.join(project, '.sdw', 'faults.json'),
    `${JSON.stringify({ faults: markerFaults(marker) }, null, 2)}\n`,
    'utf8'
  );
  const explicitFalse = runGate(
    t,
    project,
    baseConfig({ faultInjectionEnabled: false }),
    { slug, runId: state.runId, artifactsDir }
  );
  assert.ok(explicitFalse.result.gates.faultInjection, 'Step 4 must record gates.faultInjection');
  assert.deepEqual(explicitFalse.result.gates.faultInjection, { status: 'skipped', reason: 'disabled' });
  assert.equal(explicitFalse.result.passed, true, 'explicit false must leave Step 4 passing');
  assert.equal(
    fs.existsSync(marker),
    false,
    'disabled fault injection must not invoke the fault-injection CLI'
  );
  assert.deepEqual(
    listFaultArtifacts([project, artifactsDir]),
    [],
    'explicit false must create no fault-injection artifact'
  );
});

test('00377 AC3: enableTestingFeatures false records the testing-features skip reason and reads no catalog even when fault injection is enabled', (t) => {
  const markerDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-377-marker-'));
  t.after(() => fs.rmSync(markerDir, { recursive: true, force: true }));
  const marker = path.join(markerDir, 'ran.txt');
  const project = createProject(t, { catalog: '{ this is not valid json\n' });
  const artifactsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-377-artifacts-'));
  t.after(() => fs.rmSync(artifactsDir, { recursive: true, force: true }));
  const slug = '00377-testing-off';
  const state = createState(project, slug);

  // fault toggle on, testing off: testing-features reason wins and malformed catalog is untouched.
  const enabledFault = runGate(
    t,
    project,
    baseConfig(
      { faultInjectionEnabled: true, faultInjectionCatalog: '.sdw/faults.json' },
      { enableTestingFeatures: false }
    ),
    { slug, runId: state.runId, artifactsDir }
  );
  assert.equal(enabledFault.result.gates.test.status, 'skipped');
  assert.equal(enabledFault.result.gates.test.reason, 'enableTestingFeatures is false');
  assert.ok(enabledFault.result.gates.faultInjection, 'Step 4 must record gates.faultInjection');
  assert.deepEqual(enabledFault.result.gates.faultInjection, {
    status: 'skipped',
    reason: 'enableTestingFeatures is false'
  });
  assert.deepEqual(
    listFaultArtifacts([project, artifactsDir]),
    [],
    'enableTestingFeatures false must create no fault-injection artifact'
  );

  // Both toggles off with a valid marker catalog must not invoke the CLI.
  fs.writeFileSync(
    path.join(project, '.sdw', 'faults.json'),
    `${JSON.stringify({ faults: markerFaults(marker) }, null, 2)}\n`,
    'utf8'
  );
  const bothOff = runGate(
    t,
    project,
    baseConfig({ faultInjectionEnabled: false }, { enableTestingFeatures: false }),
    { slug, runId: state.runId, artifactsDir }
  );
  assert.ok(bothOff.result.gates.faultInjection, 'Step 4 must record gates.faultInjection');
  assert.deepEqual(bothOff.result.gates.faultInjection, {
    status: 'skipped',
    reason: 'enableTestingFeatures is false'
  });
  assert.equal(
    fs.existsSync(marker),
    false,
    'enableTestingFeatures false must never invoke the fault-injection CLI'
  );
  assert.deepEqual(
    listFaultArtifacts([project, artifactsDir]),
    [],
    'both toggles off must create no fault-injection artifact'
  );
});

test('00377 AC4: enabled with a failing test gate records failed test-gate-not-passed and does not run fault injection', (t) => {
  const markerDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-377-marker-'));
  t.after(() => fs.rmSync(markerDir, { recursive: true, force: true }));
  const marker = path.join(markerDir, 'ran.txt');
  const project = createProject(t, { catalog: markerFaults(marker) });
  const artifactsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-377-artifacts-'));
  t.after(() => fs.rmSync(artifactsDir, { recursive: true, force: true }));
  const slug = '00377-test-failed';
  const state = createState(project, slug);

  const run = runGate(
    t,
    project,
    baseConfig({
      faultInjectionEnabled: true,
      testCommand: 'node -e "process.exit(1)"'
    }),
    { slug, runId: state.runId, artifactsDir }
  );
  assert.equal(run.result.passed, false, 'a failed test gate must keep Step 4 failed');
  assert.equal(run.result.gates.test.status, 'failed');
  assert.ok(run.result.gates.faultInjection, 'Step 4 must record gates.faultInjection');
  assert.deepEqual(
    run.result.gates.faultInjection,
    { status: 'failed', reason: 'test-gate-not-passed' }
  );
  assert.equal(
    fs.existsSync(marker),
    false,
    'fault injection must not run after a failed test gate'
  );
  assert.deepEqual(
    listFaultArtifacts([project, artifactsDir]),
    [],
    'test-gate-not-passed must create no fault-injection artifact'
  );
});

test('00377 AC4: enabled with a missing test gate or failed build fails closed with test-gate-not-passed', (t) => {
  const cases = [
    {
      label: 'missing test gate (runAllTests false)',
      config: baseConfig({ faultInjectionEnabled: true }),
      options: { runAllTests: false }
    },
    {
      label: 'failed build',
      config: baseConfig({
        faultInjectionEnabled: true,
        buildCommand: 'node -e "process.exit(1)"'
      }, { requiredBuild: true }),
      options: {}
    }
  ];

  for (const scenario of cases) {
    const markerDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-377-marker-'));
    t.after(() => fs.rmSync(markerDir, { recursive: true, force: true }));
    const marker = path.join(markerDir, 'ran.txt');
    const project = createProject(t, { catalog: markerFaults(marker) });
    const artifactsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-377-artifacts-'));
    t.after(() => fs.rmSync(artifactsDir, { recursive: true, force: true }));
    const slug = '00377-not-passed';
    const state = createState(project, slug);

    const run = runGate(t, project, scenario.config, {
      slug,
      runId: state.runId,
      artifactsDir,
      ...scenario.options
    });
    assert.equal(run.result.passed, false, `${scenario.label}: Step 4 must fail closed`);
    assert.ok(run.result.gates.faultInjection, `${scenario.label}: Step 4 must record gates.faultInjection`);
    assert.deepEqual(
      run.result.gates.faultInjection,
      { status: 'failed', reason: 'test-gate-not-passed' },
      `${scenario.label}: exact fail-closed record`
    );
    assert.equal(
      fs.existsSync(marker),
      false,
      `${scenario.label}: fault injection must not run without a passed test gate`
    );
    assert.deepEqual(
      listFaultArtifacts([project, artifactsDir]),
      [],
      `${scenario.label}: no fault-injection artifact may be written`
    );
  }
});

// ---------------------------------------------------------------------------
// Spec 00377 AC9/AC11: the Step 5 judge prompt, envelope, and score derivation
// remain unchanged whether the Step 4 fault-injection gate is skipped or passed.
// ---------------------------------------------------------------------------

const JUDGE_STUB = path.join(__dirname, 'fixtures', 'judge_stub.cjs');

const AC9_SPEC = `---
slug: 00377-ac9-judge
id: "377"
title: "AC9 judge preservation fixture"
source: local
status: ready-to-implement
specDate: 2026-12-24
type: feature
---
# AC9 judge preservation fixture

Goal: keep Step 5 judge prompt, envelope, and score output unchanged when fault injection is skipped or passed.
Why: pin AC9 regression behavior.
User-visible change: none.
Scope: fixture only.
Out of scope: production behavior changes.
Human-owned decisions: none.

## Implementation Plan

### Acceptance Criteria

- AC1: The system shall preserve the judge prompt.
- AC2: The system shall preserve the judge envelope.
- AC3: The system shall preserve score derivation.
`;

const SKIPPED_FAULT_GATE = { status: 'skipped', reason: 'disabled' };
const PASSED_FAULT_GATE = {
  status: 'passed',
  exitCode: 0,
  summary: { detected: 1, undetected: 0, invalid: 0, total: 1 },
  faults: [{
    id: 'invert-gate',
    file: 'lib.js',
    anchor: 'score >= min',
    replacement: 'score < min',
    testCommand: 'node --test lib.test.cjs',
    detected: true,
    status: 'detected',
    restored: true
  }],
  catalog: '.sdw/faults.json',
  artifactPath: '.sdw/state/00377-ac9-judge/run-00377-ac9/00377-ac9-judge-step-4-fault-injection.json',
  durationMs: 12,
  treeHash: 'a'.repeat(64)
};

function createJudgePreservationProject(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-377-ac9-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    stateDir: '{projectRoot}/.sdw/state',
    enableTestingFeatures: true,
    runAllTests: true,
    scoreMin: 9,
    useFeatureBranches: false,
    useWorktrees: false,
    pushDelivery: false,
    scmProvider: 'none',
    scoring: { judgeMode: 'subagent' },
    verification: {
      testCommand: 'npm test',
      affectedTestCommand: 'node --test {files}',
      faultInjectionEnabled: false,
      faultInjectionCatalog: '.sdw/faults.json'
    }
  }, null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(root, '.sdw', 'specs', '00377-ac9-judge.md'), AC9_SPEC, 'utf8');
  fs.writeFileSync(path.join(root, 'app.cjs'), "'use strict';\nmodule.exports = { ok: true };\n", 'utf8');
  fs.writeFileSync(path.join(root, '.gitignore'), '.sdw/state/\n', 'utf8');
  git(root, ['init', '-q']);
  git(root, ['config', 'user.email', 'test@example.com']);
  git(root, ['config', 'user.name', 'SDW Test']);
  git(root, ['add', '-A']);
  git(root, ['commit', '-qm', 'baseline']);
  const baseCommit = git(root, ['rev-parse', 'HEAD']);
  fs.appendFileSync(path.join(root, 'app.cjs'), "module.exports.judged = true;\n", 'utf8');
  return { root, baseCommit, slug: '00377-ac9-judge', runId: 'run-00377-ac9' };
}

function prepareStep5State(fixture, faultRecord) {
  const state = stateManager.createRunState({
    root: fixture.root,
    specPath: `.sdw/specs/${fixture.slug}.md`,
    slug: fixture.slug,
    runId: fixture.runId,
    overwrite: true
  });
  const fingerprint = sdwRun.computeTreeFingerprint(fixture.root);
  assert.ok(fingerprint, 'fixture sanity: tree fingerprint computes for the AC9 fixture');
  const completedAt = '2026-12-24T00:00:00.000Z';
  for (const step of [1, 2, 3]) {
    state.steps[step].status = 'completed';
    state.steps[step].completedAt = completedAt;
  }
  state.steps[4] = {
    ...state.steps[4],
    status: 'completed',
    completedAt,
    tasks: {
      'task-1': {
        id: 'task-1',
        status: 'completed',
        acIds: ['AC1', 'AC2', 'AC3'],
        filesChanged: ['app.cjs'],
        summary: 'fixture task'
      }
    },
    gates: {
      test: {
        status: 'passed',
        exitCode: 0,
        durationMs: 1234,
        scope: 'full',
        fallbackReason: null,
        selected: ['tests/sdw_run.test.cjs'],
        total: 42,
        treeFingerprint: fingerprint
      },
      faultInjection: faultRecord
    }
  };
  state.dagTasks = [{
    id: 'task-1',
    title: 'Fixture task',
    coveredAcs: ['AC1', 'AC2', 'AC3'],
    dependencies: [],
    status: 'completed',
    filesChanged: ['app.cjs']
  }];
  state.baseCommit = fixture.baseCommit;
  state.status = 'in_progress';
  for (const step of [6, 7, 8]) {
    state.steps[step].status = 'completed';
    state.steps[step].completedAt = completedAt;
  }
  state.steps[5].status = 'pending';
  delete state.steps[5].output;
  state.score = null;
  stateManager.saveRunState(fixture.root, state);
  return state;
}

function runPreparedStep5(t, fixture, faultRecord, judgeCommandEnv) {
  prepareStep5State(fixture, faultRecord);
  const previousCommand = process.env.SDW_JUDGE_COMMAND;
  if (judgeCommandEnv === null) delete process.env.SDW_JUDGE_COMMAND;
  else process.env.SDW_JUDGE_COMMAND = judgeCommandEnv;
  try {
    const { result, logs } = captureConsole(() => sdwRun.cmdResume({
      root: fixture.root,
      runId: fixture.runId,
      skipReview: true,
      skipPr: true
    }));
    const state = stateManager.loadRunState(fixture.root, fixture.runId);
    const promptPath = state.steps[5] && state.steps[5].output && state.steps[5].output.judgePromptPath;
    const prompt = promptPath ? fs.readFileSync(path.join(fixture.root, promptPath), 'utf8') : null;
    return { result, logs, state, prompt };
  } finally {
    if (previousCommand === undefined) delete process.env.SDW_JUDGE_COMMAND;
    else process.env.SDW_JUDGE_COMMAND = previousCommand;
  }
}

test('00377 AC9: skipped and passed fault-injection gates leave the Step 5 judge prompt and envelope unchanged', (t) => {
  const fixture = createJudgePreservationProject(t);
  const skipped = runPreparedStep5(t, fixture, SKIPPED_FAULT_GATE, null);
  assert.equal(skipped.result, 5, `subagent judge dispatch pauses at exit 5:\n${skipped.logs}`);
  assert.ok(skipped.prompt, 'skipped run writes the Step 5 judge prompt');
  const skippedEnvelope = skipped.state.steps[5].output.envelope;
  assert.ok(skippedEnvelope && typeof skippedEnvelope === 'object', 'skipped run records the judge envelope');

  const passed = runPreparedStep5(t, fixture, PASSED_FAULT_GATE, null);
  assert.equal(passed.result, 5, `subagent judge dispatch pauses at exit 5:\n${passed.logs}`);
  assert.ok(passed.prompt, 'passed run writes the Step 5 judge prompt');
  const passedEnvelope = passed.state.steps[5].output.envelope;
  assert.ok(passedEnvelope && typeof passedEnvelope === 'object', 'passed run records the judge envelope');

  assert.equal(passed.prompt, skipped.prompt, 'judge prompt bytes must be identical for skipped and passed fault injection');
  assert.deepEqual(passedEnvelope, skippedEnvelope, 'judge envelope must be identical for skipped and passed fault injection');
  assert.doesNotMatch(skipped.prompt, /faultInjection|fault-injection/i, 'judge prompt stays fenced to criteria plus diff and test gate');
  assert.ok(!JSON.stringify(skippedEnvelope).includes('faultInjection'), 'judge envelope carries no fault-injection payload');
  for (const key of ['type', 'role', 'slug', 'runId', 'model', 'promptFile', 'verdictFile', 'submitCommand']) {
    assert.ok(Object.prototype.hasOwnProperty.call(skippedEnvelope, key), `judge envelope keeps "${key}"`);
  }
});

test('00377 AC9/AC11: skipped and passed fault-injection gates leave Step 5 score derivation unchanged (exact rounded score 3)', (t) => {
  const fixture = createJudgePreservationProject(t);
  const judgeCommand = `node "${JUDGE_STUB}" {promptFile} {verdictFile} first`;

  const skipped = runPreparedStep5(t, fixture, SKIPPED_FAULT_GATE, judgeCommand);
  assert.equal(skipped.result, 2, `below-threshold derived score returns 2:\n${skipped.logs}`);
  assert.ok(skipped.prompt, 'skipped run writes the Step 5 judge prompt');
  assert.equal(skipped.state.steps[5].status, 'reimplementation_needed');
  assert.equal(skipped.state.score, 3, 'round(1 verified / 3 total * 10) must derive exactly 3');
  assert.equal(skipped.state.steps[5].output.score, 3, 'score report records exactly 3');
  assert.equal(skipped.state.steps[5].output.verifiedCount, 1);
  assert.equal(skipped.state.steps[5].output.totalAcs, 3);
  assert.equal(skipped.state.steps[5].output.failingCount, 2);
  assert.equal(skipped.state.steps[5].output.judge.scoreMismatch, false);

  const passed = runPreparedStep5(t, fixture, PASSED_FAULT_GATE, judgeCommand);
  assert.equal(passed.result, 2, `below-threshold derived score returns 2:\n${passed.logs}`);
  assert.ok(passed.prompt, 'passed run writes the Step 5 judge prompt');
  assert.equal(passed.state.steps[5].status, 'reimplementation_needed');
  assert.equal(passed.state.score, 3, 'exact derived score stays 3 when fault injection passed');
  assert.equal(passed.state.steps[5].output.score, 3);
  assert.equal(passed.state.steps[5].output.verifiedCount, 1);
  assert.equal(passed.state.steps[5].output.totalAcs, 3);
  assert.equal(passed.state.steps[5].output.failingCount, 2);
  assert.equal(passed.state.steps[5].output.judge.scoreMismatch, false);

  assert.equal(passed.prompt, skipped.prompt, 'judge prompt is byte-identical when score is derived');
  const strip = (output) => {
    const copy = { ...output };
    delete copy.judgedAt;
    return copy;
  };
  assert.deepEqual(strip(passed.state.steps[5].output), strip(skipped.state.steps[5].output),
    'Step 5 score report is identical for skipped and passed fault injection');
});
}
