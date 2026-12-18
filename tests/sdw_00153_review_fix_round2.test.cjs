'use strict';

// Spec 00153 Step 7 fix round 2: regression tests for review findings.
// CR-001: absent verification.testScope announcement must be reachable through
// the REAL loaded-config path (loadConfig merges the 'affected' default, so
// absence is preserved via config.testScopeAbsent), not just for in-memory
// configs. CR-002: sandbox promote must treat an ABSENT enableTestingFeatures
// key as legacy behavior (gates run) while an EXPLICIT false skips with zero
// selector calls. Add-only; no existing assertions are modified.

const assert = require('node:assert/strict');
const { execSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const sandbox = require('../skills/sdw-run/scripts/sandbox.cjs');
const testSelection = require('../skills/sdw-run/scripts/test_selection.cjs');
const { canonicalSpec } = require('./fixtures/canonical_spec.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');

function captureConsole(fn) {
  const logs = [];
  const origLog = console.log;
  const origErr = console.error;
  console.log = (...args) => logs.push(args.join(' '));
  console.error = (...args) => logs.push(args.join(' '));
  try {
    return { result: fn(), logs };
  } finally {
    console.log = origLog;
    console.error = origErr;
  }
}

function initRepoWithConfig(configObj) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-153-r2-'));
  execSync('git init -q', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.email "test@example.com"', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.name "SDW Test"', { cwd: tmpDir, stdio: 'ignore' });
  fs.mkdirSync(path.join(tmpDir, '.sdw', 'specs'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, '.sdw', 'state'), { recursive: true });
  fs.writeFileSync(path.join(tmpDir, '.sdw', 'config.json'), JSON.stringify(configObj, null, 2), 'utf8');
  fs.writeFileSync(path.join(tmpDir, '.sdw', 'specs', 'probe.md'), canonicalSpec({ slug: 'probe', title: 'Probe fixture' }), 'utf8');
  execSync('git add -A', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git commit -qm base', { cwd: tmpDir, stdio: 'ignore' });
  return tmpDir;
}

function dryRunContext(tmpDir, config, options) {
  return {
    targetRoot: tmpDir,
    resolvedSpec: path.join(tmpDir, '.sdw', 'specs', 'probe.md'),
    specSlug: 'probe',
    config,
    options: options || {},
    branching: {
      strategy: 'trunk', featurePrefix: 'feature/', workBranch: null,
      integrationBranch: null, updateWorkBranch: false, syncWorkBranchAfterMerge: false,
      pushSyncedWorkBranch: false, source: 'test'
    }
  };
}

// ---------------------------------------------------------------------------
// CR-001: absent testScope through the real loadProjectConfig path announces.
// ---------------------------------------------------------------------------

test('CR-001 r2: loaded config with absent testScope announces resolution to affected in dry-run', () => {
  const tmpDir = initRepoWithConfig({
    implementation: { testPatterns: ['tests/**'] },
    verification: {
      testCommand: 'node -e "process.exit(0)"',
      affectedTestCommand: 'node -e "process.exit(0)" {files}'
    }
  });
  try {
    const config = sdwRun.loadProjectConfig(tmpDir, {});
    assert.strictEqual(config.verification.testScope, 'affected', 'merged config resolves to the affected default');
    assert.strictEqual(config.testScopeAbsent, true, 'absence must survive the defaults merge');
    const { result, logs } = captureConsole(
      () => sdwRun.printRunDryRunPlan(dryRunContext(tmpDir, config, {}))
    );
    assert.strictEqual(result, 0, 'dry-run on a valid spec must exit 0');
    const output = logs.join('\n');
    assert.match(
      output,
      /testScope resolved to affected \(absent verification\.testScope\)/,
      'dry-run must announce the absent-to-affected resolution from a real config file'
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('CR-001 r2: absent testScope with --full-tests announces resolution and names the override', () => {
  const tmpDir = initRepoWithConfig({
    implementation: { testPatterns: ['tests/**'] },
    verification: {
      testCommand: 'node -e "process.exit(0)"',
      affectedTestCommand: 'node -e "process.exit(0)" {files}'
    }
  });
  try {
    const config = sdwRun.loadProjectConfig(tmpDir, {});
    const { result, logs } = captureConsole(
      () => sdwRun.printRunDryRunPlan(dryRunContext(tmpDir, config, { fullTests: true }))
    );
    assert.strictEqual(result, 0, 'dry-run on a valid spec must exit 0');
    const output = logs.join('\n');
    assert.match(
      output,
      /testScope resolved to affected \(absent verification\.testScope\)/,
      'absent config must still announce resolution to affected under --full-tests'
    );
    assert.match(output, /--full-tests: true/, 'the override state must be printed');
    assert.match(output, /fallbackReason: full-mode/, 'the full-mode fallback must be printed');
    assert.ok(!/testScope: full/.test(output), 'absent config must not print the explicit-scope shape');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('CR-001 r2: explicit testScope values do not announce absence', () => {
  const tmpAffected = initRepoWithConfig({
    implementation: { testPatterns: ['tests/**'] },
    verification: { testCommand: 'node -e "process.exit(0)"', testScope: 'affected' }
  });
  const tmpFull = initRepoWithConfig({
    implementation: { testPatterns: ['tests/**'] },
    verification: { testCommand: 'node -e "process.exit(0)"', testScope: 'full' }
  });
  try {
    const cfgAffected = sdwRun.loadProjectConfig(tmpAffected, {});
    assert.strictEqual(cfgAffected.testScopeAbsent, false, 'explicit affected must not be absent');
    const { logs: logsAffected } = captureConsole(
      () => sdwRun.printRunDryRunPlan(dryRunContext(tmpAffected, cfgAffected, {}))
    );
    assert.match(logsAffected.join('\n'), /testScope: affected/, 'explicit affected prints the explicit shape');
    assert.ok(!/absent verification\.testScope/.test(logsAffected.join('\n')), 'explicit affected must not announce absence');

    const cfgFull = sdwRun.loadProjectConfig(tmpFull, {});
    assert.strictEqual(cfgFull.testScopeAbsent, false, 'explicit full must not be absent');
    const { logs: logsFull } = captureConsole(
      () => sdwRun.printRunDryRunPlan(dryRunContext(tmpFull, cfgFull, {}))
    );
    assert.match(logsFull.join('\n'), /testScope: full/, 'explicit full prints the explicit shape');
    assert.ok(!/absent verification\.testScope/.test(logsFull.join('\n')), 'explicit full must not announce absence');
  } finally {
    fs.rmSync(tmpAffected, { recursive: true, force: true });
    fs.rmSync(tmpFull, { recursive: true, force: true });
  }
});

test('CR-001 r2: Step 4 gate on loaded absent config logs the absent-resolution line', () => {
  const tmpDir = initRepoWithConfig({
    enableTestingFeatures: true,
    runAllTests: true,
    implementation: { testPatterns: ['tests/**'] },
    verification: {
      testCommand: 'node -e "process.exit(0)"',
      affectedTestCommand: 'node -e "process.exit(0)" {files}'
    }
  });
  try {
    const config = sdwRun.loadProjectConfig(tmpDir, {});
    assert.strictEqual(config.testScopeAbsent, true, 'absence must survive the defaults merge');
    const { result, logs } = captureConsole(
      () => sdwRun.runVerificationGates(tmpDir, config, { runAllTests: true, slug: 'r2-absent-gate' })
    );
    assert.strictEqual(result.passed, true, 'the gate must pass');
    const output = logs.join('\n');
    assert.match(
      output,
      /verification\.testScope absent, resolved to affected/,
      'the gate must log the absent-resolution line for a real config file'
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// CR-002: absent enableTestingFeatures preserves legacy promote behavior.
// ---------------------------------------------------------------------------

function setupPromoteRepo(scratch, configObj) {
  const src = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-153-r2-src-'));
  execSync('git init', { cwd: src, stdio: 'ignore' });
  execSync('git config user.name "SDW Tester"', { cwd: src, stdio: 'ignore' });
  execSync('git config user.email "tester@sdw.org"', { cwd: src, stdio: 'ignore' });
  fs.mkdirSync(path.join(src, 'src'), { recursive: true });
  fs.mkdirSync(path.join(src, 'tests'), { recursive: true });
  fs.mkdirSync(path.join(src, '.sdw', 'specs'), { recursive: true });
  fs.writeFileSync(path.join(src, 'src', 'alpha.cjs'), 'module.exports = { alpha: () => 1 };\n', 'utf8');
  for (const n of ['alpha', 'beta', 'gamma']) {
    fs.writeFileSync(path.join(src, 'tests', `${n}.test.cjs`), "require('../src/alpha.cjs');\n", 'utf8');
  }
  const gateMarker = path.join(scratch, 'gate.marker');
  const judgeScript = path.join(src, 'judge_write.cjs');
  fs.writeFileSync(judgeScript, 'const fs = require(\'fs\');\nconst f = process.env.SDW_JUDGE_VERDICT;\nfs.writeFileSync(f, JSON.stringify({ score: 10, verdicts: [{ id: \'AC1\', verdict: \'verified\', evidence: \'diff shows change\' }] }));\n', 'utf8');
  const cfg = {
    runAllTests: true,
    requiredBuild: false,
    scoreMin: 9,
    verification: {
      testCommand: `node -e "require('fs').appendFileSync('${gateMarker}', 'gate')"`,
      testScope: 'affected',
      affectedTestCommand: `node -e "require('fs').appendFileSync('${gateMarker}', 'affected')" {files}`
    },
    scoring: { judgeMode: 'command', judgeCommand: `node ${JSON.stringify(judgeScript)}` },
    codeReview: { mode: 'command', command: 'node -e "process.exit(0)"' },
    ...configObj
  };
  fs.writeFileSync(path.join(src, '.sdw', 'config.json'), JSON.stringify(cfg, null, 2), 'utf8');
  fs.writeFileSync(path.join(src, '.sdw', 'specs', 'probe-spec.md'), '---\nslug: probe-spec\ntitle: probe\n---\n# probe\n- AC1: thing works\n', 'utf8');
  fs.writeFileSync(path.join(src, '.gitignore'), '.sdw/state/*\n!.sdw/state/.gitkeep\n.sdw/sandbox/\n.sdw/worktrees/\n', 'utf8');
  execSync('git add -A', { cwd: src, stdio: 'ignore' });
  execSync('git commit -m "baseline"', { cwd: src, stdio: 'ignore' });
  return { src, gateMarker };
}

function seedSandboxWork(src) {
  const runId = 'run-1-probe-spec';
  const meta = sandbox.createSandbox({
    sourceRoot: src, runId, slug: 'probe-spec',
    specPath: path.join(src, '.sdw', 'specs', 'probe-spec.md')
  });
  const clone = meta.absoluteRoot;
  fs.writeFileSync(path.join(clone, 'src', 'alpha.cjs'), 'module.exports = { alpha: () => 2 };\n', 'utf8');
  execSync('git add src/alpha.cjs', { cwd: clone, stdio: 'ignore' });
  execSync('git commit -m "sandbox work"', { cwd: clone, stdio: 'ignore' });
  const stateDir = path.join(clone, '.sdw', 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  fs.writeFileSync(path.join(stateDir, `${runId}.state.json`), JSON.stringify({
    runId,
    specSlug: 'probe-spec',
    status: 'completed',
    baseCommit: meta.baseCommit,
    score: 10,
    verification: { fullTests: false },
    steps: {
      4: { status: 'completed', tasks: { 'task-1': { status: 'completed' } }, gates: { test: { status: 'passed' } } },
      5: { status: 'completed' },
      7: { status: 'completed', output: { passed: true, blockingCount: 0, findings: [] } }
    }
  }, null, 2), 'utf8');
  return runId;
}

test('CR-002 r2: sandbox promote with absent enableTestingFeatures still runs the test gate (legacy)', () => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-153-r2-sbx-'));
  const { src, gateMarker } = setupPromoteRepo(scratch, {});
  assert.ok(!('enableTestingFeatures' in JSON.parse(fs.readFileSync(path.join(src, '.sdw', 'config.json'), 'utf8'))),
    'fixture must omit enableTestingFeatures');
  try {
    const runId = seedSandboxWork(src);
    const res = sandbox.promoteSandbox(src, runId, undefined, {});
    assert.strictEqual(res.promoteStatus, 'ship-ready', 'promotion must still succeed');
    assert.strictEqual(res.gates.test.status, 'passed', 'the promote test gate must run and pass');
    assert.ok(fs.existsSync(gateMarker), 'the configured test gate command must execute');
  } finally {
    fs.rmSync(src, { recursive: true, force: true });
    fs.rmSync(scratch, { recursive: true, force: true });
  }
});

test('CR-002 r2: sandbox promote with explicit enableTestingFeatures:false skips without selector calls', () => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-153-r2-dis-'));
  const { src, gateMarker } = setupPromoteRepo(scratch, { enableTestingFeatures: false });
  const origResolve = testSelection.resolveTestScope;
  const origSelect = testSelection.selectAffectedTests;
  const calls = { resolveTestScope: 0, selectAffectedTests: 0 };
  testSelection.resolveTestScope = (...args) => { calls.resolveTestScope++; return origResolve(...args); };
  testSelection.selectAffectedTests = (...args) => { calls.selectAffectedTests++; return origSelect(...args); };
  try {
    const runId = seedSandboxWork(src);
    const res = sandbox.promoteSandbox(src, runId, undefined, {});
    assert.strictEqual(res.promoteStatus, 'ship-ready', 'promotion must still succeed');
    assert.deepStrictEqual(
      res.gates.test,
      { status: 'skipped', reason: 'enableTestingFeatures is false' },
      'the promote test gate must record the existing skipped reason'
    );
    assert.deepStrictEqual(calls, { resolveTestScope: 0, selectAffectedTests: 0 }, 'the selector must never be invoked');
    assert.ok(!fs.existsSync(gateMarker), 'the test gate command must not execute');
  } finally {
    testSelection.resolveTestScope = origResolve;
    testSelection.selectAffectedTests = origSelect;
    fs.rmSync(src, { recursive: true, force: true });
    fs.rmSync(scratch, { recursive: true, force: true });
  }
});

test('CR-002 r2: sandbox dry-run plan includes the test gate when the key is absent', () => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-153-r2-dry-'));
  const { src } = setupPromoteRepo(scratch, {});
  try {
    const runId = seedSandboxWork(src);
    const res = sandbox.promoteSandbox(src, runId, undefined, { dryRun: true });
    assert.strictEqual(res.status, 'dry-run', 'the dry run must report dry-run status');
    assert.ok(res.plannedGates.some((g) => String(g).startsWith('test:')), 'the plan must include a test gate for absent key');
  } finally {
    fs.rmSync(src, { recursive: true, force: true });
    fs.rmSync(scratch, { recursive: true, force: true });
  }
});
