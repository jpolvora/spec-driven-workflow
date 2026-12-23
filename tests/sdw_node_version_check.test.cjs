'use strict';

// Spec 00138 (issue #208): fail fast when the test suite or an sdw-run
// verification gate starts under an unsupported Node version.
// Spec 00147 v02 (issue #222) widens the supported range to `>=22.20.0` with
// no upper bound across Node 22.x, 23.x, 24.x, and 26.x. The shared check is
// skills/sdw-run/scripts/node_version_check.cjs, wired into the
// package.json `pretest` lifecycle script (npm runs it before `test`, so
// `node --test` never starts under an unsupported Node), the sdw_run.cjs
// CLI entry, and runVerificationGates(). Version cases inject the version
// (pure-function argument, or a --require preload that redefines
// process.version in a child process), never the runner host Node.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const {
  FALLBACK_RANGE,
  checkNodeVersion,
  findDeclaredRange
} = require('../skills/sdw-run/scripts/node_version_check.cjs');

const REPO_ROOT = path.join(__dirname, '..');
const HELPER_SCRIPT = path.join(REPO_ROOT, 'skills/sdw-run/scripts/node_version_check.cjs');
const SDW_RUN_SCRIPT = path.join(REPO_ROOT, 'skills/sdw-run/scripts/sdw_run.cjs');
const REQUIRED_RANGE = '>=22.20.0';

function cleanEnv(extra = {}) {
  const env = { ...process.env, ...extra };
  delete env.NODE_TEST_CONTEXT;
  return env;
}

function writeVersionMock(dir, version) {
  const file = path.join(dir, `mock-node-${version.replace(/[^0-9.]/g, '')}.cjs`);
  fs.writeFileSync(file, `Object.defineProperty(process, 'version', { value: ${JSON.stringify(version)} });\n`);
  return file;
}

function assertActionableMessage(message, version, label) {
  assert.equal(typeof message, 'string', `${label}: expected an error message`);
  const lines = String(message || '').split('\n').filter((line) => line.trim().length > 0);
  assert.equal(lines.length, 1, `${label}: expected exactly one error line, got: ${JSON.stringify(message)}`);
  assert.match(lines[0], />=22\.20\.0/, `${label}: error must name the supported range`);
  assert.doesNotMatch(lines[0], /<23/, `${label}: error must not keep the retired <23 ceiling`);
  assert.match(lines[0], /supported range/i, `${label}: error must name the supported range wording`);
  assert.doesNotMatch(lines[0], /pinned range/i, `${label}: error must not use the retired pinned range wording`);
  assert.match(lines[0], /nvm use/, `${label}: error must name the nvm use fix`);
  assert.ok(lines[0].includes(version), `${label}: error must name the actual version ${version}`);
}

function assertSingleActionableError(proc, label, version) {
  assert.notEqual(proc.status, 0, `${label}: expected a non-zero exit, got ${proc.status}`);
  const lines = String(proc.stderr || '').split('\n').filter((line) => line.trim().length > 0);
  assert.equal(lines.length, 1, `${label}: expected exactly one error line, got: ${JSON.stringify(proc.stderr)}`);
  assertActionableMessage(lines[0], version, label);
}

test('AC1: checkNodeVersion rejects below-floor versions with one actionable message', () => {
  for (const version of ['v22.19.9', 'v22.0.0', 'v21.7.3', 'v20.20.2']) {
    const error = checkNodeVersion(version);
    assertActionableMessage(error, version, version);
  }
});

test('AC1: checkNodeVersion accepts 22.20.0+ through 23.x, 24.x, and 26.x without depending on the host Node', () => {
  for (const version of [
    'v22.20.0', 'v22.23.5', 'v22.99.0',
    'v23.0.0',
    'v24.0.0', 'v24.23.0',
    'v26.0.0', 'v26.14.0',
    'v99.0.0'
  ]) {
    assert.equal(checkNodeVersion(version), null, `${version}: expected acceptance (no upper bound)`);
  }
});

test('AC1: the declared range is read from package.json engines.node', () => {
  assert.equal(findDeclaredRange(REPO_ROOT), REQUIRED_RANGE);
  const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.engines.node, REQUIRED_RANGE, 'package.json engines.node must declare >=22.20.0');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-node-range-'));
  try {
    const nested = path.join(tmpDir, 'a', 'b');
    fs.mkdirSync(nested, { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, 'package.json'),
      JSON.stringify({ engines: { node: '>=20.0.0 <21' } })
    );
    assert.equal(findDeclaredRange(nested), '>=20.0.0 <21');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC1: the fallback range is exactly >=22.20.0 with no upper bound', () => {
  assert.equal(FALLBACK_RANGE, '>=22.20.0');
  assert.equal(FALLBACK_RANGE, REQUIRED_RANGE);
  for (const version of ['v22.20.0', 'v24.0.0', 'v26.14.0']) {
    assert.equal(checkNodeVersion(version, FALLBACK_RANGE), null, `${version}: fallback range must accept it`);
  }
  const error = checkNodeVersion('v22.19.9', FALLBACK_RANGE);
  assertActionableMessage(error, 'v22.19.9', 'fallback range');
  assert.ok(error.includes(FALLBACK_RANGE), 'fallback error must name the exact declared fallback');
});

test('AC1: the package.json pretest gate fails with one actionable line and runs zero tests under a below-floor Node', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-node-ac1-'));
  try {
    const version = 'v22.19.9';
    const mock = writeVersionMock(tmpDir, version);
    const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'));
    assert.equal(pkg.scripts.test, 'node --test tests/*.test.cjs',
      'the test script stays the exact full-suite command');
    assert.match(pkg.scripts.pretest || '', /node_version_check\.cjs/,
      'npm lifecycle pretest must run the shared Node version check first');
    // npm runs pretest before test and aborts on a non-zero pretest exit;
    // compose that lifecycle order explicitly so the mock child fails
    // before the suite starts (no nested npm run, no recursion).
    const lifecycle = `${pkg.scripts.pretest} && ${pkg.scripts.test}`;
    const proc = spawnSync('sh', ['-c', lifecycle], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      timeout: 30000,
      env: cleanEnv({ NODE_OPTIONS: `--require ${mock}` })
    });
    assertSingleActionableError(proc, 'npm test under Node 22.19.9', version);
    const combined = `${proc.stdout || ''}\n${proc.stderr || ''}`;
    assert.ok(!combined.includes('TAP version'), 'no test file may execute under a below-floor Node');
    assert.ok(!/# pass \d+/.test(combined), 'no TAP summary may be produced under a below-floor Node');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC1: the shared helper exits quietly under mocked supported Node versions', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-node-ac1-ok-'));
  try {
    for (const version of ['v22.20.0', 'v22.23.5', 'v23.0.0', 'v24.0.0', 'v26.14.0']) {
      const mock = writeVersionMock(tmpDir, version);
      const proc = spawnSync(process.execPath, ['--require', mock, HELPER_SCRIPT], {
        cwd: REPO_ROOT,
        encoding: 'utf8',
        timeout: 15000,
        env: cleanEnv()
      });
      assert.equal(proc.status, 0, `${version}: expected exit 0, got ${proc.status}: ${proc.stderr}`);
      assert.equal(proc.stdout, '', `${version}: passing check must print nothing to stdout`);
      assert.equal(proc.stderr, '', `${version}: passing check must print nothing to stderr`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC2: runVerificationGates fails before any gate work under a mocked below-floor Node', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-node-ac2-'));
  try {
    const version = 'v22.19.9';
    const mock = writeVersionMock(tmpDir, version);
    const runner = path.join(tmpDir, 'run-gates.cjs');
    fs.writeFileSync(runner, [
      `const sdwRun = require(${JSON.stringify(SDW_RUN_SCRIPT)});`,
      `const result = sdwRun.runVerificationGates(${JSON.stringify(REPO_ROOT)}, { enableTestingFeatures: true, verification: { testCommand: 'echo GATE-RAN' } }, { runAllTests: true });`,
      `console.log('GATE-DONE passed=' + result.passed);`,
      ''
    ].join('\n'));
    const proc = spawnSync(process.execPath, ['--require', mock, runner], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      timeout: 15000,
      env: cleanEnv()
    });
    assertSingleActionableError(proc, 'runVerificationGates under Node 22.19.9', version);
    assert.ok(!(proc.stdout || '').includes('GATE-RAN'), 'gate test command must not run');
    assert.ok(!(proc.stdout || '').includes('GATE-DONE'), 'gate must not complete');
    assert.ok(!(proc.stdout || '').includes('Verification Gate'), 'no gate step may start');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC3: runVerificationGates runs normally under mocked supported Node versions', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-node-ac3-'));
  try {
    const runner = path.join(tmpDir, 'run-gates.cjs');
    fs.writeFileSync(runner, [
      `const sdwRun = require(${JSON.stringify(SDW_RUN_SCRIPT)});`,
      `const result = sdwRun.runVerificationGates(${JSON.stringify(REPO_ROOT)}, { enableTestingFeatures: true, verification: { testCommand: 'echo GATE-RAN' } }, { runAllTests: true });`,
      `console.log('GATE-DONE passed=' + result.passed);`,
      ''
    ].join('\n'));
    for (const version of ['v22.23.5', 'v24.0.0', 'v26.14.0']) {
      const mock = writeVersionMock(tmpDir, version);
      const proc = spawnSync(process.execPath, ['--require', mock, runner], {
        cwd: REPO_ROOT,
        encoding: 'utf8',
        timeout: 15000,
        env: cleanEnv()
      });
      assert.equal(proc.status, 0, `${version}: expected exit 0, got ${proc.status}: ${proc.stderr}`);
      assert.ok((proc.stdout || '').includes('GATE-DONE passed=true'), `${version}: gate must pass: ${proc.stdout}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC2: the sdw_run CLI fails with one actionable line under a mocked below-floor Node', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-node-ac2-cli-'));
  try {
    const version = 'v22.19.9';
    const mock = writeVersionMock(tmpDir, version);
    const proc = spawnSync(process.execPath, ['--require', mock, SDW_RUN_SCRIPT, '--help'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      timeout: 15000,
      env: cleanEnv()
    });
    assertSingleActionableError(proc, 'sdw_run CLI under Node 22.19.9', version);
    assert.equal(proc.stdout, '', 'CLI must fail before printing help or starting any work');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC3: the sdw_run CLI works normally under mocked supported Node versions', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-node-ac3-cli-'));
  try {
    for (const version of ['v22.23.5', 'v24.0.0', 'v26.14.0']) {
      const mock = writeVersionMock(tmpDir, version);
      const proc = spawnSync(process.execPath, ['--require', mock, SDW_RUN_SCRIPT, '--help'], {
        cwd: REPO_ROOT,
        encoding: 'utf8',
        timeout: 15000,
        env: cleanEnv()
      });
      assert.equal(proc.status, 0, `${version}: expected exit 0, got ${proc.status}: ${proc.stderr}`);
      assert.ok((proc.stdout || '').length > 0, `${version}: help output must print under a supported Node`);
      assert.equal(proc.stderr, '', `${version}: passing check must print nothing to stderr`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
