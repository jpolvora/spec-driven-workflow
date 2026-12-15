'use strict';

// Spec 00138 (issue #208): fail fast when the test suite or an sdw-run
// verification gate starts under a Node outside the pinned range
// `>=22.20.0 <23`. The shared check is
// skills/sdw-run/scripts/node_version_check.cjs, wired into the
// package.json `pretest` lifecycle script (npm runs it before `test`, so
// `node --test` never starts under a wrong Node), the sdw_run.cjs
// CLI entry, and runVerificationGates(). Wrong-version cases inject the
// version (pure-function argument, or a --require preload that redefines
// process.version in a child process), never the runner host Node.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const {
  checkNodeVersion,
  findDeclaredRange
} = require('../skills/sdw-run/scripts/node_version_check.cjs');

const REPO_ROOT = path.join(__dirname, '..');
const HELPER_SCRIPT = path.join(REPO_ROOT, 'skills/sdw-run/scripts/node_version_check.cjs');
const SDW_RUN_SCRIPT = path.join(REPO_ROOT, 'skills/sdw-run/scripts/sdw_run.cjs');
const REQUIRED_RANGE = '>=22.20.0 <23';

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

function assertSingleActionableError(proc, label) {
  assert.notEqual(proc.status, 0, `${label}: expected a non-zero exit, got ${proc.status}`);
  const lines = String(proc.stderr || '').split('\n').filter((line) => line.trim().length > 0);
  assert.equal(lines.length, 1, `${label}: expected exactly one error line, got: ${JSON.stringify(proc.stderr)}`);
  assert.match(lines[0], />=22\.20\.0 <23/, `${label}: error must name the required range`);
  assert.match(lines[0], /nvm use/, `${label}: error must name the nvm use fix`);
}

test('AC4: checkNodeVersion rejects a wrong-major version with the actionable message', () => {
  for (const version of ['v26.14.0', 'v21.7.3', 'v23.0.0', 'v22.19.9']) {
    const error = checkNodeVersion(version);
    assert.equal(typeof error, 'string', `${version}: expected an error message`);
    assert.match(error, />=22\.20\.0 <23/, `${version}: message must name the required range`);
    assert.match(error, /nvm use/, `${version}: message must name the nvm use fix`);
    assert.ok(error.includes(version), `${version}: message must name the actual version`);
  }
});

test('AC4: checkNodeVersion accepts a 22.x version without depending on the host Node', () => {
  for (const version of ['v22.20.0', 'v22.23.5', 'v22.99.0']) {
    assert.equal(checkNodeVersion(version), null, `${version}: expected acceptance`);
  }
});

test('AC4: the declared range is read from package.json engines.node', () => {
  assert.equal(findDeclaredRange(REPO_ROOT), REQUIRED_RANGE);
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

test('AC1: the package.json pretest gate fails with one actionable line and runs zero tests under a wrong-major Node', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-node-ac1-'));
  try {
    const mock = writeVersionMock(tmpDir, 'v26.14.0');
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
    assertSingleActionableError(proc, 'npm test under Node 26');
    const combined = `${proc.stdout || ''}\n${proc.stderr || ''}`;
    assert.ok(!combined.includes('TAP version'), 'no test file may execute under a wrong-major Node');
    assert.ok(!/# pass \d+/.test(combined), 'no TAP summary may be produced under a wrong-major Node');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC1: the shared helper exits quietly under a mocked 22.x Node', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-node-ac1-ok-'));
  try {
    const mock = writeVersionMock(tmpDir, 'v22.23.5');
    const proc = spawnSync(process.execPath, ['--require', mock, HELPER_SCRIPT], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      timeout: 15000,
      env: cleanEnv()
    });
    assert.equal(proc.status, 0, `expected exit 0, got ${proc.status}: ${proc.stderr}`);
    assert.equal(proc.stdout, '', 'passing check must print nothing to stdout');
    assert.equal(proc.stderr, '', 'passing check must print nothing to stderr');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC2: runVerificationGates fails before any gate work under a mocked wrong-major Node', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-node-ac2-'));
  try {
    const mock = writeVersionMock(tmpDir, 'v26.14.0');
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
    assertSingleActionableError(proc, 'runVerificationGates under Node 26');
    assert.ok(!(proc.stdout || '').includes('GATE-RAN'), 'gate test command must not run');
    assert.ok(!(proc.stdout || '').includes('GATE-DONE'), 'gate must not complete');
    assert.ok(!(proc.stdout || '').includes('Verification Gate'), 'no gate step may start');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC3: runVerificationGates runs normally under a mocked 22.x Node', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-node-ac3-'));
  try {
    const mock = writeVersionMock(tmpDir, 'v22.23.5');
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
    assert.equal(proc.status, 0, `expected exit 0, got ${proc.status}: ${proc.stderr}`);
    assert.ok((proc.stdout || '').includes('GATE-DONE passed=true'), `gate must pass under Node 22: ${proc.stdout}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC2: the sdw_run CLI fails with one actionable line under a mocked wrong-major Node', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-node-ac2-cli-'));
  try {
    const mock = writeVersionMock(tmpDir, 'v26.14.0');
    const proc = spawnSync(process.execPath, ['--require', mock, SDW_RUN_SCRIPT, '--help'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      timeout: 15000,
      env: cleanEnv()
    });
    assertSingleActionableError(proc, 'sdw_run CLI under Node 26');
    assert.equal(proc.stdout, '', 'CLI must fail before printing help or starting any work');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC3: the sdw_run CLI works normally under a mocked 22.x Node', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-node-ac3-cli-'));
  try {
    const mock = writeVersionMock(tmpDir, 'v22.23.5');
    const proc = spawnSync(process.execPath, ['--require', mock, SDW_RUN_SCRIPT, '--help'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      timeout: 15000,
      env: cleanEnv()
    });
    assert.equal(proc.status, 0, `expected exit 0, got ${proc.status}: ${proc.stderr}`);
    assert.ok((proc.stdout || '').length > 0, 'help output must print under Node 22');
    assert.equal(proc.stderr, '', 'passing check must print nothing to stderr');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
