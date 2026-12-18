'use strict';

// Spec 00153 Step 7 fix round 1: regression tests for review findings
// CR-001 (absent-testScope announcement) and CR-002 (testing-disabled
// selector invocation in sandbox promote). Add-only; no existing assertions
// are modified.

const assert = require('node:assert/strict');
const { execSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const sandbox = require('../skills/sdw-run/scripts/sandbox.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const testSelection = require('../skills/sdw-run/scripts/test_selection.cjs');
const { canonicalSpec } = require('./fixtures/canonical_spec.cjs');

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

function setupGateRepo() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-153-r1-'));
  execSync('git init -q', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.email "test@example.com"', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.name "SDW Test"', { cwd: tmpDir, stdio: 'ignore' });
  fs.mkdirSync(path.join(tmpDir, 'lib'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, '.sdw', 'state'), { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'lib', 'a.cjs'), "'use strict';\n");
  execSync('git add -A', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git commit -qm base', { cwd: tmpDir, stdio: 'ignore' });
  return tmpDir;
}

// CR-001: the Step 4 gate line with absent testScope + --full-tests must
// announce the configured resolution to affected (not claim absent resolved
// to full) and name the full override.
test('CR-001: gate line announces affected resolution with the full override named', () => {
  const tmpDir = setupGateRepo();
  try {
    const config = {
      enableTestingFeatures: true,
      runAllTests: true,
      verification: {
        testCommand: 'node -e "process.exit(0)"',
        affectedTestCommand: 'node -e "process.exit(0)"'
      },
      implementation: { testPatterns: ['tests/**'] }
    };
    const { result, logs } = captureConsole(
      () => sdwRun.runVerificationGates(tmpDir, config, { runAllTests: true, fullTests: true, slug: 'r1-absent-full' })
    );
    assert.strictEqual(result.passed, true, 'the forced gate must pass');
    assert.strictEqual(result.gates.test.scope, 'full', 'the override must run the full scope');
    assert.strictEqual(result.gates.test.fallbackReason, 'full-mode', 'the override must record full-mode');
    const output = logs.join('\n');
    assert.match(output, /resolved to affected/, 'the gate line must announce resolution to affected');
    assert.match(output, /full override forced/, 'the gate line must name the full override');
    assert.ok(!/resolved to full/.test(output), 'the gate line must not claim absent resolved to full');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// CR-001: dry-run with absent testScope + --full-tests must announce the
// absent-to-affected resolution alongside the override state (the banner
// shares this producer, so the run banner carries the same announcement).
test('CR-001: dry-run announces absent-to-affected resolution under --full-tests', (t) => {
  const repoRoot = path.resolve(__dirname, '..');
  const stateDir = path.join(repoRoot, '.sdw', 'state');
  const beforeFiles = new Set(fs.readdirSync(stateDir));
  const tmpSpec = path.join(os.tmpdir(), `sdw-153-r1-spec-${process.pid}-${Date.now()}.md`);
  fs.writeFileSync(tmpSpec, canonicalSpec({ slug: '00153-affected-file-test-selection-completion-', title: 'Affected file test selection fixture' }), 'utf8');
  t.after(() => fs.rmSync(tmpSpec, { force: true }));
  const context = {
    targetRoot: repoRoot,
    resolvedSpec: tmpSpec,
    specSlug: '00153-affected-file-test-selection-completion-',
    config: {
      scoreMin: 9,
      pushDelivery: false,
      scmProvider: 'none',
      useFeatureBranches: true,
      useWorktrees: false,
      branching: { strategy: 'gitflow' },
      implementation: { testPatterns: ['tests/**'] },
      verification: { testCommand: 'node -e "process.exit(0)"' }
    },
    options: { turbo: false, fullTests: true },
    branching: {
      strategy: 'gitflow', featurePrefix: 'feature/', workBranch: 'develop',
      integrationBranch: 'develop', updateWorkBranch: true, syncWorkBranchAfterMerge: false,
      pushSyncedWorkBranch: false, source: 'test'
    }
  };
  const { result, logs } = captureConsole(() => sdwRun.printRunDryRunPlan(context));
  assert.strictEqual(result, 0, 'dry-run on a valid spec must exit 0');
  const output = logs.join('\n');
  assert.match(
    output,
    /testScope resolved to affected \(absent verification\.testScope\)/,
    'dry-run must announce the absent-to-affected resolution even under --full-tests'
  );
  assert.match(output, /--full-tests: true/, 'dry-run must still print the override state');
  assert.match(output, /fallbackReason: full-mode/, 'dry-run must still print the full-mode fallback');
  assert.deepStrictEqual(new Set(fs.readdirSync(stateDir)), beforeFiles, 'dry-run must not write run state');
});

// CR-002 fixture: sandbox promote with enableTestingFeatures:false,
// runAllTests:true, and affected selection configured. Mirrors the CR-004
// fixture shape (judge/review command stubs) with testing disabled.
function setupDisabledPromoteRepo(scratch) {
  const src = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-153-r1-src-'));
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
  const fullMarker = path.join(scratch, 'full.marker');
  const affectedMarker = path.join(scratch, 'affected.marker');
  const judgeScript = path.join(src, 'judge_write.cjs');
  fs.writeFileSync(judgeScript, 'const fs = require(\'fs\');\nconst f = process.env.SDW_JUDGE_VERDICT;\nfs.writeFileSync(f, JSON.stringify({ score: 10, verdicts: [{ id: \'AC1\', verdict: \'verified\', evidence: \'diff shows change\' }] }));\n', 'utf8');
  const cfg = {
    runAllTests: true,
    enableTestingFeatures: false,
    requiredBuild: false,
    scoreMin: 9,
    verification: {
      testCommand: `node -e "require('fs').appendFileSync('${fullMarker}', 'full\\n')"`,
      testScope: 'affected',
      affectedTestCommand: `node -e "require('fs').appendFileSync('${affectedMarker}', process.argv.slice(2).join(' ') + '\\n')" {files}`
    },
    scoring: { judgeMode: 'command', judgeCommand: `node ${JSON.stringify(judgeScript)}` },
    codeReview: { mode: 'command', command: 'node -e "process.exit(0)"' }
  };
  fs.writeFileSync(path.join(src, '.sdw', 'config.json'), JSON.stringify(cfg, null, 2), 'utf8');
  fs.writeFileSync(path.join(src, '.sdw', 'specs', 'probe-spec.md'), '---\nslug: probe-spec\ntitle: probe\n---\n# probe\n- AC1: thing works\n', 'utf8');
  fs.writeFileSync(path.join(src, '.gitignore'), '.sdw/state/*\n!.sdw/state/.gitkeep\n.sdw/sandbox/\n.sdw/worktrees/\n', 'utf8');
  execSync('git add -A', { cwd: src, stdio: 'ignore' });
  execSync('git commit -m "baseline"', { cwd: src, stdio: 'ignore' });
  return { src, fullMarker, affectedMarker };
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

// CR-002: sandbox promote must never invoke the selector while testing is
// disabled; the test gate records the existing skipped reason and neither
// the full nor the affected command executes.
test('CR-002: sandbox promote skips the test gate without selector invocation when testing is disabled', () => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-153-r1-sbx-'));
  const { src, fullMarker, affectedMarker } = setupDisabledPromoteRepo(scratch);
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
    assert.ok(!fs.existsSync(fullMarker), 'the full test command must not execute');
    assert.ok(!fs.existsSync(affectedMarker), 'the affected test command must not execute');
  } finally {
    testSelection.resolveTestScope = origResolve;
    testSelection.selectAffectedTests = origSelect;
    fs.rmSync(src, { recursive: true, force: true });
    fs.rmSync(scratch, { recursive: true, force: true });
  }
});

// CR-002: the sandbox dry-run promotion plan must not plan a test gate while
// testing is disabled.
test('CR-002: sandbox dry-run plan omits the test gate when testing is disabled', () => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-153-r1-dry-'));
  const { src } = setupDisabledPromoteRepo(scratch);
  try {
    const runId = seedSandboxWork(src);
    const res = sandbox.promoteSandbox(src, runId, undefined, { dryRun: true });
    assert.strictEqual(res.status, 'dry-run', 'the dry run must report dry-run status');
    assert.ok(!res.plannedGates.some((g) => String(g).startsWith('test:')), 'the plan must not include a test gate');
    assert.match(res.plan, /none configured|build:/, 'the plan must not promise a test run');
  } finally {
    fs.rmSync(src, { recursive: true, force: true });
    fs.rmSync(scratch, { recursive: true, force: true });
  }
});

assert.ok(typeof stateManager.createRunState === 'function', 'stateManager import sanity');
