'use strict';

// Round-1 regression tests for review findings CR-001..CR-004
// (spec 00152-affected-file-test-selection-foundation-, step-7 review round 1).
// Each test reproduces its finding's probe and pins the fixed behavior.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');
const Module = require('module');

const selector = require('../skills/sdw-run/scripts/test_selection.cjs');
const gateRecord = require('../skills/sdw-run/scripts/gate_record.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
const sandbox = require('../skills/sdw-run/scripts/sandbox.cjs');

function setupAffectedRepo() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-r1-affected-'));
  execSync('git init', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.name "SDW Tester"', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.email "tester@sdw.org"', { cwd: tmpDir, stdio: 'ignore' });
  fs.mkdirSync(path.join(tmpDir, 'src'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, 'tests'), { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'src', 'alpha.cjs'), 'module.exports = { alpha: () => 1 };\n', 'utf8');
  fs.writeFileSync(path.join(tmpDir, 'src', 'beta.cjs'), 'module.exports = { beta: () => 2 };\n', 'utf8');
  fs.writeFileSync(path.join(tmpDir, 'src', 'gamma.cjs'), 'module.exports = { gamma: () => 3 };\n', 'utf8');
  for (const n of ['alpha', 'beta', 'gamma']) {
    fs.writeFileSync(path.join(tmpDir, 'tests', `${n}.test.cjs`), `require('../src/${n}.cjs');\n`, 'utf8');
  }
  execSync('git add -A', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git commit -m "baseline"', { cwd: tmpDir, stdio: 'ignore' });
  return tmpDir;
}

// CR-001: a committed run delta (task checkpoint) must be visible to Step 4
// selection when the run base commit is supplied; the affected gate must run
// the covering test instead of passing an empty {files} list.
test('CR-001: committed run delta is visible to selection via baseCommit', () => {
  const repoRoot = setupAffectedRepo();
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-r1-cr001-'));
  try {
    const baseCommit = execSync('git rev-parse HEAD', { cwd: repoRoot, encoding: 'utf8' }).trim();
    // Simulate a task checkpoint: modify a production file and commit it.
    fs.writeFileSync(path.join(repoRoot, 'src', 'alpha.cjs'), 'module.exports = { alpha: () => 2 };\n', 'utf8');
    execSync('git add -A', { cwd: repoRoot, stdio: 'ignore' });
    execSync('git commit -m "checkpoint task"', { cwd: repoRoot, stdio: 'ignore' });

    assert.deepStrictEqual(selector.computeChangedFiles(repoRoot), [], 'uncommitted delta is empty after the checkpoint commit');
    const committed = selector.computeChangedFiles(repoRoot, { baseCommit });
    assert.ok(committed.includes('src/alpha.cjs'), 'committed delta must be visible with baseCommit');

    const sel = selector.selectAffectedTests({ root: repoRoot, changed: [], baseCommit });
    assert.strictEqual(sel.mode, 'affected', 'committed delta must select, not widen');
    assert.ok(sel.selected.some(s => s.file.includes('alpha.test.cjs')), 'selection must cover the committed change');

    const fullMarker = path.join(scratch, 'full.marker');
    const affectedMarker = path.join(scratch, 'affected.marker');
    const recorder = path.join(repoRoot, 'affected_recorder.cjs');
    fs.writeFileSync(recorder, 'const fs = require(\'fs\');\nfs.appendFileSync(' + JSON.stringify(affectedMarker) + ', process.argv.slice(2).join(\' \') + \'\\n\');\n', 'utf8');
    const config = {
      enableTestingFeatures: true,
      runAllTests: true,
      verification: {
        testCommand: `node -e "require('fs').writeFileSync('${fullMarker}', 'full')"`,
        testScope: 'affected',
        affectedTestCommand: `node ${JSON.stringify(recorder)} {files}`
      }
    };
    const res = sdwRun.runVerificationGates(repoRoot, config, { runAllTests: true, baseCommit });
    assert.strictEqual(res.passed, true);
    assert.strictEqual(res.gates.test.status, 'passed');
    const got = fs.existsSync(affectedMarker) ? fs.readFileSync(affectedMarker, 'utf8') : '';
    assert.ok(got.includes('alpha.test.cjs'), `affected command must run the covering test, got: ${JSON.stringify(got)}`);
    assert.ok(got.trim().length > 0, 'affected command must not run with an empty file list');
    assert.ok(!fs.existsSync(fullMarker), 'narrow committed delta must not run the full suite');
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
    fs.rmSync(scratch, { recursive: true, force: true });
  }
});

function setupShipRepo() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-r1-ship-'));
  execSync('git init', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.name "SDW Tester"', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.email "tester@sdw.org"', { cwd: tmpDir, stdio: 'ignore' });
  fs.mkdirSync(path.join(tmpDir, 'src'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, 'tests'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, '.sdw'), { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'src', 'alpha.cjs'), 'module.exports = { alpha: () => 1 };\n', 'utf8');
  fs.writeFileSync(path.join(tmpDir, 'tests', 'alpha.test.cjs'), "require('../src/alpha.cjs');\n", 'utf8');
  fs.writeFileSync(path.join(tmpDir, 'tests', 'beta.test.cjs'), 'void 0;\n', 'utf8');
  fs.writeFileSync(path.join(tmpDir, 'tests', 'gamma.test.cjs'), 'void 0;\n', 'utf8');
  execSync('git add -A', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git commit -m "affected fixture"', { cwd: tmpDir, stdio: 'ignore' });
  return tmpDir;
}

function shipConfig() {
  return {
    scmProvider: 'github',
    baseBranch: 'master',
    pushDelivery: false,
    scmCodeReviewEnabled: true,
    requiredBuild: false,
    runAllTests: true,
    enableTestingFeatures: true,
    securityChecksEnabled: false,
    verification: {
      testCommand: 'npm test',
      testScope: 'affected',
      affectedTestCommand: 'node affected_check.cjs {files}'
    }
  };
}

function shipExecutor(executed, fixMarker) {
  return (cmd) => {
    executed.push(cmd);
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    if (cmd.includes('gh pr list')) {
      return JSON.stringify([{ number: 42, url: 'https://github.com/fake-owner/fake-repo/pull/42', headRefName: 'develop', baseRefName: 'master' }]);
    }
    if (cmd.includes('pr checks')) return JSON.stringify([{ name: 'ci/test', state: 'fail', bucket: 'fail' }]);
    if (cmd.includes('node fix_script.cjs')) {
      fixMarker.applied = true;
      return '';
    }
    if (cmd.includes('git status --porcelain')) return fixMarker.applied ? ' M src/alpha.cjs\0' : '';
    if (cmd.includes('git diff --name-only')) return '';
    return '';
  };
}

// CR-002: a selector load failure during review-fix verification must fail
// closed to the full suite with a selector-error fallback, never to an
// affected command over raw production paths.
test('CR-002: review-fix selector failure runs the full suite with selector-error', async () => {
  const tmpDir = setupShipRepo();
  const executed = [];
  const fixMarker = { applied: false };
  const origLoad = Module._load;
  Module._load = function (request, ...rest) {
    if (String(request).includes('test_selection.cjs')) throw new Error('forced selector load failure');
    return origLoad.call(this, request, ...rest);
  };
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config: shipConfig(),
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 0,
      reviewFixCommand: 'node fix_script.cjs'
    }, shipExecutor(executed, fixMarker));
    assert.ok(executed.some(c => c === 'npm test'), `selector failure must run the full testCommand, got: ${JSON.stringify(executed)}`);
    assert.ok(!executed.some(c => c.includes('affected_check.cjs')), `selector failure must not run the affected command, got: ${JSON.stringify(executed)}`);
    const manifest = report.reviewConvergence && report.reviewConvergence.testSelection;
    assert.ok(manifest, 'review-fix verification must record a selection manifest');
    assert.strictEqual(manifest.fallbackReason, 'selector-error');
  } finally {
    Module._load = origLoad;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// CR-003: review-fix verification must record the AC1 selection manifest
// (selected/total/selectorMs/fallbackReason/scope) on the convergence report.
test('CR-003: review-fix verification records the selection manifest', async () => {
  const tmpDir = setupShipRepo();
  const executed = [];
  const fixMarker = { applied: false };
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config: shipConfig(),
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 0,
      reviewFixCommand: 'node fix_script.cjs'
    }, shipExecutor(executed, fixMarker));
    assert.ok(executed.some(c => c.includes('affected_check.cjs') && c.includes('alpha.test.cjs')),
      `narrow fix delta must run the affected command over the covering test, got: ${JSON.stringify(executed)}`);
    const manifest = report.reviewConvergence && report.reviewConvergence.testSelection;
    assert.ok(manifest, 'reviewConvergence.testSelection must be recorded');
    assert.strictEqual(manifest.scope, 'affected');
    assert.strictEqual(manifest.fallbackReason, null);
    assert.ok(Array.isArray(manifest.selected) && manifest.selected.length > 0, 'manifest must list the selected tests');
    assert.ok(manifest.selected.every(s => typeof s.file === 'string' && s.file.length > 0), 'each selection needs a file');
    assert.strictEqual(typeof manifest.total, 'number');
    assert.strictEqual(typeof manifest.selectorMs, 'number');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// CR-004: a recorded run-state verification.fullTests override must reach
// sandbox promotion evaluation, running the full suite instead of affected.
test('CR-004: sandbox promote honors the run-state fullTests override', () => {
  const src = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-r1-src-'));
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-r1-sbx-'));
  try {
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
      enableTestingFeatures: true,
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

    const runId = 'run-1-probe-spec';
    const meta = sandbox.createSandbox({ sourceRoot: src, runId, slug: 'probe-spec', specPath: path.join(src, '.sdw', 'specs', 'probe-spec.md') });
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
      verification: { fullTests: true },
      steps: {
        4: { status: 'completed', tasks: { 'task-1': { status: 'completed' } }, gates: { test: { status: 'passed' } } },
        5: { status: 'completed' },
        7: { status: 'completed', output: { passed: true, blockingCount: 0, findings: [] } }
      }
    }, null, 2), 'utf8');

    const res = sandbox.promoteSandbox(src, runId, undefined, {});
    assert.strictEqual(res.promoteStatus, 'ship-ready', 'promotion must succeed');
    assert.ok(fs.existsSync(fullMarker), 'fullTests override must run the full suite');
    assert.ok(!fs.existsSync(affectedMarker), 'fullTests override must not run the affected command');
    assert.strictEqual(res.gates.test.fallbackReason, 'full-mode');
  } finally {
    fs.rmSync(src, { recursive: true, force: true });
    fs.rmSync(scratch, { recursive: true, force: true });
  }
});

// Spec 00178 AC1/AC2/AC4/AC6: Step 4 writes a durable, tree-keyed gate record
// and a later tree change invalidates reuse.
test('00178 AC1/AC2/AC4: a passing Step 4 gate writes a tree-keyed gate record', () => {
  const repoRoot = setupAffectedRepo();
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-r1-gate-pass-'));
  try {
    stateManager.createRunState({ root: repoRoot, slug: 'probe-spec', runId: 'run-1-probe-spec' });
    const marker = path.join(scratch, 'passed.marker');
    const config = {
      enableTestingFeatures: true,
      runAllTests: true,
      requiredBuild: false,
      verification: {
        testCommand: `node -e "require('fs').writeFileSync('${marker}', 'ok')"`,
        testScope: 'full'
      }
    };
    const res = sdwRun.runVerificationGates(repoRoot, config, {
      runAllTests: true,
      runId: 'run-1-probe-spec',
      slug: 'probe-spec'
    });
    assert.strictEqual(res.gates.test.status, 'passed');
    assert.ok(fs.existsSync(marker));

    const file = path.join(repoRoot, '.sdw', 'state', 'probe-spec.gate-record.json');
    assert.ok(fs.existsSync(file), 'Step 4 must write the gate record');
    const record = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.strictEqual(record.version, 1);
    assert.strictEqual(record.gate, 'test');
    assert.strictEqual(record.status, 'passed');
    assert.strictEqual(record.runId, 'run-1-probe-spec');
    assert.strictEqual(record.specSlug, 'probe-spec');
    assert.match(record.treeHash, /^[0-9a-f]{64}$/);
    assert.strictEqual(record.treeHash, gateRecord.computeTreeHash(repoRoot));
    assert.strictEqual(record.head, gateRecord.readHead(repoRoot));
    assert.strictEqual(res.gates.test.treeHash, record.treeHash);

    const unchanged = gateRecord.shouldReuseTestGate(record, gateRecord.computeTreeHash(repoRoot), 'probe-spec');
    assert.deepStrictEqual(unchanged, { reuse: true, reason: null });
    fs.writeFileSync(path.join(repoRoot, 'tests', 'added.test.cjs'), 'void 0;\n', 'utf8');
    const changed = gateRecord.shouldReuseTestGate(record, gateRecord.computeTreeHash(repoRoot), 'probe-spec');
    assert.strictEqual(changed.reuse, false);
    assert.strictEqual(changed.reason, 'tree-hash-mismatch');
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
    fs.rmSync(scratch, { recursive: true, force: true });
  }
});

test('00178 AC1/AC6: a failed Step 4 gate records failed and never enables reuse', () => {
  const repoRoot = setupAffectedRepo();
  try {
    stateManager.createRunState({ root: repoRoot, slug: 'probe-spec', runId: 'run-1-probe-spec' });
    const config = {
      enableTestingFeatures: true,
      runAllTests: true,
      requiredBuild: false,
      verification: { testCommand: 'node -e "process.exit(1)"', testScope: 'full' }
    };
    const res = sdwRun.runVerificationGates(repoRoot, config, {
      runAllTests: true,
      runId: 'run-1-probe-spec',
      slug: 'probe-spec'
    });
    assert.strictEqual(res.gates.test.status, 'failed');
    const record = JSON.parse(fs.readFileSync(
      path.join(repoRoot, '.sdw', 'state', 'probe-spec.gate-record.json'), 'utf8'
    ));
    assert.strictEqual(record.status, 'failed');
    assert.notStrictEqual(record.status, 'passed');
    const decision = gateRecord.shouldReuseTestGate(record, gateRecord.computeTreeHash(repoRoot), 'probe-spec');
    assert.strictEqual(decision.reuse, false);
    assert.strictEqual(decision.reason, 'gate-not-passed');
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Spec 00407 AC1: product discovery and affected selection exclude
// tests/conformance/** while isTestFile keeps recognizing conformance files
// as tests for implementation.testPatterns consumers.
// TDD RED against baseline: walkFiles + isTestFile match tests/**, so a
// conformance file is discovered and selected as a product test today.
// ---------------------------------------------------------------------------

function addConformanceFixture(repoRoot, slug = 'probe-spec') {
  const dir = path.join(repoRoot, 'tests', 'conformance', slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'conf.test.cjs'), 'void 0;\n', 'utf8');
  return `tests/conformance/${slug}/conf.test.cjs`;
}

test('00407 AC1: discoverTestFiles excludes tests/conformance/** from product discovery', () => {
  const repoRoot = setupAffectedRepo();
  try {
    addConformanceFixture(repoRoot);
    const patterns = ['tests/**', '**/*.test.*', '**/*.spec.*'];
    const files = selector.discoverTestFiles(repoRoot, patterns);
    assert.deepStrictEqual(
      files.filter(f => f.includes('tests/conformance/')),
      [],
      `product discovery must return zero conformance paths, got: ${JSON.stringify(files)}`
    );
    assert.ok(files.some(f => f.includes('tests/alpha.test.cjs')), 'product tests must still be discovered');
    // The exclusion must hold for the configured default patterns too.
    const defaults = selector.discoverTestFiles(repoRoot, selector.DEFAULT_TEST_PATTERNS);
    assert.deepStrictEqual(
      defaults.filter(f => f.includes('tests/conformance/')),
      [],
      'default-pattern discovery must also exclude tests/conformance/**'
    );
    // isTestFile itself keeps recognizing conformance files as tests (spec 00407 step 3).
    assert.strictEqual(
      selector.isTestFile('tests/conformance/probe-spec/conf.test.cjs', patterns),
      true,
      'isTestFile must still recognize conformance files for implementation.testPatterns consumers'
    );
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

test('00407 AC1: selectAffectedTests never selects a changed conformance file as an affected product test', () => {
  const repoRoot = setupAffectedRepo();
  try {
    const confFile = addConformanceFixture(repoRoot);
    const patterns = ['tests/**', '**/*.test.*', '**/*.spec.*'];

    const conformanceSelection = selector.selectAffectedTests({
      root: repoRoot,
      changed: [confFile],
      testPatterns: patterns
    });
    assert.deepStrictEqual(
      conformanceSelection.selected.filter(s => s.file.includes('tests/conformance/')),
      [],
      `a changed conformance file must not be selected as an affected product test, got: ${JSON.stringify(conformanceSelection.selected)}`
    );

    // Positive control: a real product change still selects its covering test.
    const productSelection = selector.selectAffectedTests({
      root: repoRoot,
      changed: ['src/alpha.cjs'],
      testPatterns: patterns
    });
    assert.ok(
      productSelection.selected.some(s => s.file.includes('tests/alpha.test.cjs')),
      `product selection must keep working, got: ${JSON.stringify(productSelection.selected)}`
    );
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Spec 00407 AC3: Step 4 runs the active spec's conformance tests and records
// gates.conformance with status, command, files, and duration.
// TDD RED against baseline: runVerificationGates never sets gates.conformance.
// ---------------------------------------------------------------------------

test('00407 AC3: Step 4 records gates.conformance with status, command, files, and duration', () => {
  const repoRoot = setupAffectedRepo();
  try {
    const activeFile = addConformanceFixture(repoRoot, 'probe-spec');
    // A failing conformance suite for a different spec must never execute:
    // only the active spec's files may be selected by the Step 4 gate.
    const otherDir = path.join(repoRoot, 'tests', 'conformance', 'other-spec');
    fs.mkdirSync(otherDir, { recursive: true });
    fs.writeFileSync(
      path.join(otherDir, 'conf.test.cjs'),
      "'use strict';\nconst test = require('node:test');\ntest('other-spec must not run', () => { throw new Error('other-spec conformance executed'); });\n",
      'utf8'
    );
    // The active spec's conformance test must actually execute and pass.
    fs.writeFileSync(
      path.join(repoRoot, 'tests', 'conformance', 'probe-spec', 'conf.test.cjs'),
      "'use strict';\nconst test = require('node:test');\ntest('probe-spec conformance passes', () => {});\n",
      'utf8'
    );

    const marker = path.join(repoRoot, 'product-marker.txt');
    const config = {
      enableTestingFeatures: true,
      runAllTests: true,
      requiredBuild: false,
      verification: {
        testCommand: `node -e "require('fs').writeFileSync('${marker}', 'ran')"`,
        testScope: 'full'
      }
    };
    // No verification.conformanceTestCommand in this legacy config: the gate
    // must fall back to the default template (spec 00407 step 2 default).
    const res = sdwRun.runVerificationGates(repoRoot, config, {
      runAllTests: true,
      slug: 'probe-spec'
    });

    assert.strictEqual(res.gates.test.status, 'passed', 'existing Step 4 product gate behavior must be unchanged');
    assert.ok(fs.existsSync(marker), 'product test command must still run');

    const gate = res.gates.conformance;
    assert.ok(gate, 'Step 4 must record gates.conformance for a spec with conformance tests');
    assert.strictEqual(gate.status, 'passed');
    assert.strictEqual(typeof gate.command, 'string');
    assert.ok(gate.command.length > 0, 'gates.conformance.command must be non-empty');
    assert.ok(gate.command.includes('node --test'), `command must use the default template, got: ${gate.command}`);
    assert.ok(
      gate.command.includes('tests/conformance/probe-spec') || gate.command.includes('{files}'),
      `command must target the active spec's files (substituted path or documented template token), got: ${gate.command}`
    );
    assert.ok(Array.isArray(gate.files), 'gates.conformance.files must be an array');
    assert.ok(
      gate.files.some(f => f.endsWith(activeFile)),
      `files must record the active spec conformance file, got: ${JSON.stringify(gate.files)}`
    );
    assert.ok(
      gate.files.every(f => f.includes('tests/conformance/probe-spec/')),
      `files must contain only the active spec's conformance files, got: ${JSON.stringify(gate.files)}`
    );
    assert.strictEqual(typeof gate.durationMs, 'number');
    assert.ok(gate.durationMs >= 0, 'duration must be a non-negative number');
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Spec 00407 AC4: an active spec with no conformance directory records
// gates.conformance as skipped with reason `no-conformance-tests` and must
// not fail the Step 4 gate, invoke a conformance command, or block delivery.
// ---------------------------------------------------------------------------

test('00407 AC4: no conformance directory records skipped no-conformance-tests without failing the gate', () => {
  const repoRoot = setupAffectedRepo();
  try {
    const marker = path.join(repoRoot, 'product-marker.txt');
    const confMarker = path.join(repoRoot, 'conformance-ran.txt');
    const config = {
      enableTestingFeatures: true,
      runAllTests: true,
      requiredBuild: false,
      verification: {
        testCommand: `node -e "require('fs').writeFileSync('${marker}', 'ran')"`,
        testScope: 'full',
        // Evidence-producing conformance command: with no conformance
        // directory the gate must invoke nothing at all.
        conformanceTestCommand: `node -e "require('fs').writeFileSync('${confMarker}', 'ran')"`
      }
    };
    const res = sdwRun.runVerificationGates(repoRoot, config, {
      runAllTests: true,
      slug: 'probe-spec'
    });

    // Exact fallback pin: the skip record is exactly status + reason.
    assert.deepStrictEqual(
      res.gates.conformance,
      { status: 'skipped', reason: 'no-conformance-tests' },
      'a spec without a conformance directory must record the exact skip record'
    );
    // The gate must not fail...
    assert.strictEqual(res.passed, true, 'Step 4 must not fail when the spec has no conformance tests');
    assert.strictEqual(res.gates.test.status, 'passed', 'existing Step 4 product gate behavior must be unchanged');
    // ...and must not block delivery: Step 6 refuses only gates that are
    // neither passed nor skipped, so a skipped conformance gate must never
    // appear in the blocking list.
    assert.deepStrictEqual(
      sdwRun.failedDeliveryGates(res.gates),
      [],
      'a skipped conformance gate must not appear in the blocking gate list'
    );
    // No conformance command may have spawned.
    assert.ok(!fs.existsSync(confMarker), 'no conformance command may run when the directory is absent');
    assert.ok(fs.existsSync(marker), 'product test command must still run');
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

test('00407 AC4: the skip is per active spec — another spec’s conformance directory does not count', () => {
  const repoRoot = setupAffectedRepo();
  try {
    // Another spec HAS a conformance directory whose test would fail loudly
    // and leave evidence if it ever executed for the active spec.
    const otherDir = path.join(repoRoot, 'tests', 'conformance', 'other-spec');
    fs.mkdirSync(otherDir, { recursive: true });
    const otherMarker = path.join(repoRoot, 'other-spec-ran.txt');
    fs.writeFileSync(
      path.join(otherDir, 'conf.test.cjs'),
      `'use strict';\nconst test = require('node:test');\nconst fs = require('fs');\ntest('other-spec conformance', () => {\n  fs.writeFileSync(${JSON.stringify(otherMarker)}, 'ran');\n  throw new Error('other-spec conformance executed');\n});\n`,
      'utf8'
    );

    const config = {
      enableTestingFeatures: true,
      runAllTests: true,
      requiredBuild: false,
      verification: {
        testCommand: 'node -e "process.exit(0)"',
        testScope: 'full'
      }
    };
    const res = sdwRun.runVerificationGates(repoRoot, config, {
      runAllTests: true,
      slug: 'probe-spec'
    });

    assert.deepStrictEqual(
      res.gates.conformance,
      { status: 'skipped', reason: 'no-conformance-tests' },
      'the active spec without its own directory must record the exact skip record'
    );
    assert.strictEqual(res.passed, true, 'another spec’s conformance directory must not fail the active gate');
    assert.ok(
      !fs.existsSync(otherMarker),
      'another spec’s conformance test must never execute for the active spec'
    );
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Spec 00407 AC5: a failing active-spec conformance test fails the
// conformance gate, fails Step 4, and blocks delivery through the existing
// failed-gate path (blocking-gate predicate + run-state step-4 error).
// ---------------------------------------------------------------------------

test('00407 AC5: a failing conformance test fails the conformance gate and blocks delivery', () => {
  const repoRoot = setupAffectedRepo();
  try {
    const confDir = path.join(repoRoot, 'tests', 'conformance', 'probe-spec');
    fs.mkdirSync(confDir, { recursive: true });
    const confFile = path.join(confDir, 'conf.test.cjs');
    const confBody = "'use strict';\nconst test = require('node:test');\ntest('probe-spec conformance must fail', () => { throw new Error('probe-spec conformance failure'); });\n";
    fs.writeFileSync(confFile, confBody, 'utf8');

    stateManager.createRunState({ root: repoRoot, slug: 'probe-spec', runId: 'run-1-probe-spec' });

    const marker = path.join(repoRoot, 'product-marker.txt');
    const config = {
      enableTestingFeatures: true,
      runAllTests: true,
      requiredBuild: false,
      verification: {
        testCommand: `node -e "require('fs').writeFileSync('${marker}', 'ran')"`,
        testScope: 'full'
      }
    };
    const res = sdwRun.runVerificationGates(repoRoot, config, {
      runAllTests: true,
      runId: 'run-1-probe-spec',
      slug: 'probe-spec'
    });

    const gate = res.gates.conformance;
    assert.ok(gate, 'Step 4 must record gates.conformance for a spec with conformance tests');
    assert.strictEqual(gate.status, 'failed', 'a failing conformance test must fail the conformance gate');
    assert.notStrictEqual(gate.exitCode, 0, 'the conformance gate must record a non-zero exit code');
    assert.ok(
      String(gate.error).includes('Conformance verification failed'),
      `gate error must name the conformance failure, got: ${gate.error}`
    );
    assert.ok(
      Array.isArray(gate.files) && gate.files.some(f => f.includes('tests/conformance/probe-spec/')),
      `gate must record the offending active-spec files, got: ${JSON.stringify(gate.files)}`
    );

    // Step 4 fails as a whole while the product gate stays green: the
    // conformance failure is what blocks, not the product suite.
    assert.strictEqual(res.passed, false, 'a failing conformance test must fail the Step 4 gate');
    assert.strictEqual(res.gates.test.status, 'passed', 'existing Step 4 product-gate behavior must be unchanged');
    assert.ok(fs.existsSync(marker), 'product test command must still run');

    // Delivery block: conformance must appear in the blocking gate list —
    // the exact predicate Step 6 evaluates before creating the delivery
    // commit (status must be 'passed' or 'skipped' to proceed).
    assert.ok(
      sdwRun.failedDeliveryGates(res.gates).includes('conformance'),
      `failed conformance gate must block delivery, got: ${JSON.stringify(sdwRun.failedDeliveryGates(res.gates))}`
    );

    // Run-state consumer (state_manager.recordError): the failure is
    // recorded as a step-4 error and the run is marked failed.
    const state = stateManager.loadRunState(repoRoot, 'run-1-probe-spec');
    assert.strictEqual(state.status, 'failed', 'the run state must be marked failed');
    const step4Error = (state.errors || []).find(
      e => e.step === 4 && String(e.error).includes('Conformance verification failed')
    );
    assert.ok(step4Error, `the conformance failure must be recorded as a step 4 run-state error, got: ${JSON.stringify(state.errors)}`);

    // Read-only input: the gate must not rewrite the conformance test file.
    assert.strictEqual(
      fs.readFileSync(confFile, 'utf8'),
      confBody,
      'conformance test files are read-only inputs to the gate'
    );
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

test('00407 AC5 sequence: pass, distinct repeated failures, then recovery across Step 4 runs', () => {
  const repoRoot = setupAffectedRepo();
  try {
    const confDir = path.join(repoRoot, 'tests', 'conformance', 'probe-spec');
    fs.mkdirSync(confDir, { recursive: true });
    const confFile = path.join(confDir, 'conf.test.cjs');
    const passing = "'use strict';\nconst test = require('node:test');\ntest('probe-spec conformance passes', () => {});\n";
    const failingA = "'use strict';\nconst test = require('node:test');\ntest('first conformance failure', () => { throw new Error('first-conformance-failure'); });\n";
    const failingB = "'use strict';\nconst test = require('node:test');\ntest('second conformance failure', () => { throw new Error('second-conformance-failure'); });\n";

    stateManager.createRunState({ root: repoRoot, slug: 'probe-spec', runId: 'run-1-probe-spec' });
    const config = {
      enableTestingFeatures: true,
      runAllTests: true,
      requiredBuild: false,
      verification: {
        testCommand: 'node -e "process.exit(0)"',
        testScope: 'full'
      }
    };
    const runGate = () => sdwRun.runVerificationGates(repoRoot, config, {
      runAllTests: true,
      runId: 'run-1-probe-spec',
      slug: 'probe-spec'
    });
    const conformanceErrors = (state) => (state.errors || []).filter(
      e => e.step === 4 && String(e.error).includes('Conformance verification failed')
    );

    // Attempt 1 (completion): passing conformance, gate green.
    fs.writeFileSync(confFile, passing, 'utf8');
    const first = runGate();
    assert.strictEqual(first.gates.conformance.status, 'passed');
    assert.strictEqual(first.passed, true);

    // Attempt 2 (failure-after-success): break the conformance test.
    fs.writeFileSync(confFile, failingA, 'utf8');
    const second = runGate();
    assert.strictEqual(second.gates.conformance.status, 'failed', 'a conformance edit after a passing gate must fail the re-run');
    assert.strictEqual(second.passed, false);
    assert.ok(sdwRun.failedDeliveryGates(second.gates).includes('conformance'), 'the failing gate must block delivery');
    assert.strictEqual(conformanceErrors(stateManager.loadRunState(repoRoot, 'run-1-probe-spec')).length, 1,
      'the first failure must be recorded as a step 4 error');

    // Attempt 3: a distinct failure — the fix attempt replaced the failing
    // conformance file with a different one, so the command (and therefore
    // the recorded error) differs from attempt 2 while both stay red.
    fs.rmSync(confFile, { force: true });
    const confFileB = path.join(confDir, 'conf-b.test.cjs');
    fs.writeFileSync(confFileB, failingB, 'utf8');
    const third = runGate();
    assert.strictEqual(third.gates.conformance.status, 'failed');
    assert.notStrictEqual(
      third.gates.conformance.error,
      second.gates.conformance.error,
      'repeated failing attempts over distinct files must record distinct errors'
    );
    assert.ok(
      String(third.gates.conformance.error).includes('conf-b.test.cjs'),
      `the second failure must name its own file, got: ${third.gates.conformance.error}`
    );
    const afterThird = stateManager.loadRunState(repoRoot, 'run-1-probe-spec');
    const errors = conformanceErrors(afterThird);
    assert.strictEqual(errors.length, 2, `each failing attempt must add its own step 4 error, got: ${JSON.stringify(errors)}`);
    assert.notStrictEqual(errors[0].error, errors[1].error, 'recorded errors must be distinct across attempts');

    // Recovery: fix the conformance suite (drop the failing file, restore
    // the passing one); the gate passes again and no longer blocks.
    fs.rmSync(confFileB, { force: true });
    fs.writeFileSync(confFile, passing, 'utf8');
    const fourth = runGate();
    assert.strictEqual(fourth.gates.conformance.status, 'passed', 'a fixed conformance test must pass on re-run');
    assert.strictEqual(fourth.passed, true);
    assert.deepStrictEqual(sdwRun.failedDeliveryGates(fourth.gates), [], 'a recovered gate must not block delivery');
    assert.strictEqual(
      fs.readFileSync(confFile, 'utf8'),
      passing,
      'conformance test files are read-only inputs across repeated runs'
    );
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});
