'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const specGrilling = require('../skills/sdw-run/scripts/spec_grilling.cjs');
const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');

// Spec 027: wire the deterministic judge stub for unattended runs past Step 4.
require('./fixtures/judge_env.cjs').installJudgeEnv();

function setupTestRepo() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-refine-test-'));
  execSync('git init', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.name "SDW Tester"', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.email "tester@sdw.org"', { cwd: tmpDir, stdio: 'ignore' });

  // Baseline SDW workspace
  sdwConfig.cmdInit({ root: tmpDir, force: true });
  fs.writeFileSync(path.join(tmpDir, '.gitignore'), '.sdw/state/*\n!.sdw/state/.gitkeep\n.sdw/worktrees/\n', 'utf8');

  // Configure command mode implementation so tasks execute and advance through pipeline
  const cfgPath = path.join(tmpDir, '.sdw', 'config.json');
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  cfg.implementation = {
    mode: 'command',
    segregateTests: false,
    command: 'node -e "const fs = require(\'fs\'); const ev = { taskId: process.env.SDW_TASK_ID, acIds: [\'AC1\'], filesChanged: [\'package.json\'], summary: \'task done\' }; fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify(ev)); const pkg = JSON.parse(fs.readFileSync(\'package.json\', \'utf8\')); pkg.updated = true; fs.writeFileSync(\'package.json\', JSON.stringify(pkg, null, 2));"'
  };
  fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');

  // Initial commit
  fs.writeFileSync(path.join(tmpDir, 'package.json'), JSON.stringify({ name: 'test-project', version: '1.0.0' }, null, 2), 'utf8');
  execSync('git add -A', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git commit -m "initial commit"', { cwd: tmpDir, stdio: 'ignore' });

  return tmpDir;
}

function createDummySpec(repoRoot, slug) {
  const specsDir = path.join(repoRoot, '.sdw', 'specs');
  if (!fs.existsSync(specsDir)) fs.mkdirSync(specsDir, { recursive: true });

  const specPath = path.join(specsDir, `${slug}.md`);
  const content = `---
id: null
slug: ${slug}
title: "Test Feature ${slug}"
source: local

status: draft
specDate: 2026-10-19
---

# Test Feature ${slug}

Goal: Architectural intent for test feature ${slug}.

This is a test feature specification for verification testing.
Affects file: skills/${slug}/scripts/worker.cjs

### Design Intent
Architectural intent for test feature ${slug}.

## Implementation Plan

## Acceptance Criteria
- AC1: The system shall execute primary verification logic.

## Notes
Implementation notes.

## Out of Scope
| Feature | Reason |
|---|---|
| None | None |

## Assumptions & Open Questions
| Assumption | Chosen default | Rationale | Confirmed |
|---|---|---|---|
| None | None | None | y |

## Definition of Ready (DoR)
| Readiness Item | Requirement | Verification Method |
|---|---|---|
| Ready | Valid | Check |

## Validation & Observation Notes
### Telemetry & Observable Signals
Signals for ${slug}.

### Negative & Failing Test Scenarios
- Scenario 1: Fails when input is missing.
`;

  fs.writeFileSync(specPath, content, 'utf8');
  return specPath;
}

test('sdw-refinement-gates - AC1, AC2: Step 2 Refinement naming and structured blueprint output', () => {
  const repoRoot = setupTestRepo();
  try {
    const state = stateManager.createRunState({ root: repoRoot, slug: 'test-refine' });
    // AC1: Step 2 designated as 'refinement'
    assert.strictEqual(state.steps[2].name, 'refinement');

    const specPath = createDummySpec(repoRoot, 'test-refine');
    const specContent = fs.readFileSync(specPath, 'utf8');

    // Grilling produces blueprint
    const grilling = specGrilling.analyzeSpecificationGaps(specContent, { slug: 'test-refine' });
    assert.ok(grilling.blueprint);
    assert.ok(Array.isArray(grilling.blueprint.targetFiles));
    assert.ok(grilling.blueprint.architecturalApproach.includes('Architectural intent for test feature test-refine'));
    assert.ok(grilling.blueprint.testPlan.includes('Fails when input is missing'));

    // Execute run through orchestrator
    const runId = `run-${Date.now()}-test-refine`;
    const res = sdwRun.cmdRun({
      specPath,
      root: repoRoot,
      runId,
      newRun: true, // the scaffold state above is inspected, not resumed
      skipSecurity: true,
      skipReview: true,
      unattended: true,
      minScore: 0
    });
    assert.strictEqual(res, 0);

    const savedState = stateManager.loadRunState(repoRoot, runId);
    assert.strictEqual(savedState.steps[2].name, 'refinement');
    assert.strictEqual(savedState.steps[2].status, 'completed');
    assert.ok(savedState.steps[2].output.blueprint);
    assert.deepStrictEqual(savedState.steps[2].output.blueprint.targetFiles, grilling.blueprint.targetFiles);
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

test('sdw-refinement-gates - AC3: Step 3 DAG generation ingests blueprint and warns on fallback', () => {
  const specContent = `---
slug: test-dag
---
- AC1: The system shall perform task one.
- AC2: The system shall perform task two.
`;

  // Blueprint provided
  const bp = {
    targetFiles: ['lib/alpha.cjs', 'lib/beta.cjs'],
    architecturalApproach: 'Custom architecture blueprint',
    testPlan: 'Unit test alpha and beta'
  };

  const dagWithBp = dagPlanner.generateDagPlan(specContent, { slug: 'test-dag', blueprint: bp, segregateTests: false });
  assert.strictEqual(dagWithBp.tasks[0].targetFiles[0], 'lib/alpha.cjs');
  assert.strictEqual(dagWithBp.tasks[0].architecturalApproach, 'Custom architecture blueprint');
  assert.strictEqual(dagWithBp.tasks[0].testPlan, 'Unit test alpha and beta');
  assert.ok(dagWithBp.tasks[0].contextPrompt.includes('Custom architecture blueprint'));
  assert.ok(dagWithBp.tasks[0].contextPrompt.includes('Unit test alpha and beta'));

  // Missing blueprint fallback with warning
  let warned = false;
  const originalWarn = console.warn;
  console.warn = (msg) => {
    if (msg.includes('Step 2 refinement blueprint missing')) warned = true;
  };
  try {
    const dagFallback = dagPlanner.generateDagPlan(specContent, { slug: 'test-dag', segregateTests: false });
    assert.ok(warned);
    assert.ok(dagFallback.tasks.length > 0);
  } finally {
    console.warn = originalWarn;
  }
});

test('sdw-refinement-gates - AC4, AC13: requiredBuild and runAllTests config schema, defaults & validation', () => {
  // Schema and defaults
  assert.strictEqual(sdwConfig.DEFAULT_CONFIG.requiredBuild, false);
  assert.strictEqual(sdwConfig.DEFAULT_CONFIG.runAllTests, false);
  assert.strictEqual(sdwConfig.DEFAULT_CONFIG.verification.buildCommand, null);
  assert.strictEqual(sdwConfig.DEFAULT_CONFIG.verification.testCommand, null);
  assert.strictEqual(sdwConfig.DEFAULT_CONFIG.buildCommand, undefined);
  assert.strictEqual(sdwConfig.DEFAULT_CONFIG.testCommand, undefined);
  assert.strictEqual(sdwConfig.DEFAULT_CONFIG.prePrCommand, '');
  assert.strictEqual(sdwConfig.DEFAULT_CONFIG.prePrInstructions, '');

  const schema = sdwConfig.DEFAULT_SCHEMA;
  assert.ok(schema.properties.requiredBuild);
  assert.strictEqual(schema.properties.requiredBuild.type, 'boolean');
  assert.ok(schema.properties.runAllTests);
  assert.strictEqual(schema.properties.runAllTests.type, 'boolean');
  assert.strictEqual(schema.properties.buildCommand, undefined);
  assert.strictEqual(schema.properties.testCommand, undefined);

  // Type validation
  const valid = sdwConfig.validateConfigSchema({
    specsDir: '.sdw/specs',
    requiredBuild: true,
    runAllTests: true,
    verification: { buildCommand: 'npm run custom-build', testCommand: 'npm run custom-test' },
    prePrCommand: 'node scripts/bump.cjs',
    prePrInstructions: 'Bump version in package.json'
  });
  assert.strictEqual(valid.valid, true);

  // The removed top-level command keys are rejected and name their replacement.
  const legacy = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', buildCommand: 'npm run build' });
  assert.strictEqual(legacy.valid, false);
  assert.ok(legacy.errors.some(e => e.includes('verification.buildCommand')));
  const legacyTest = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', testCommand: 'npm test' });
  assert.strictEqual(legacyTest.valid, false);
  assert.ok(legacyTest.errors.some(e => e.includes('verification.testCommand')));

  const invalid = sdwConfig.validateConfigSchema({
    specsDir: '.sdw/specs',
    requiredBuild: 'yes',
    runAllTests: 123
  });
  assert.strictEqual(invalid.valid, false);
  assert.ok(invalid.errors.some(e => e.includes('requiredBuild')));
  assert.ok(invalid.errors.some(e => e.includes('runAllTests')));
});

test('sdw-refinement-gates - AC5, AC6: Step 8 executes buildCommand and testCommand when enabled', () => {
  const repoRoot = setupTestRepo();
  try {
    const buildMarker = path.join(repoRoot, 'build.marker').replace(/\\/g, '/');
    const testMarker = path.join(repoRoot, 'test.marker').replace(/\\/g, '/');

    // Update config to enable requiredBuild and runAllTests
    const configPath = path.join(repoRoot, '.sdw', 'config.json');
    const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    cfg.requiredBuild = true;
    cfg.runAllTests = true;
    cfg.enableTestingFeatures = true;
    cfg.verification = {
      ...(cfg.verification || {}),
      buildCommand: `node -e "require('fs').writeFileSync('${buildMarker}', 'built')"`,
      testCommand: `node -e "require('fs').writeFileSync('${testMarker}', 'tested')"`
    };
    fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2), 'utf8');

    const specPath = createDummySpec(repoRoot, 'test-build-test');
    const runId = `run-${Date.now()}-test-build-test`;
    const res = sdwRun.cmdRun({
      specPath,
      root: repoRoot,
      runId,
      skipSecurity: true,
      skipReview: true,
      unattended: true,
      minScore: 0
    });

    assert.strictEqual(res, 0);
    assert.ok(fs.existsSync(buildMarker), 'build marker must be created');
    assert.strictEqual(fs.readFileSync(buildMarker, 'utf8'), 'built');
    assert.ok(fs.existsSync(testMarker), 'test marker must be created');
    assert.strictEqual(fs.readFileSync(testMarker, 'utf8'), 'tested');
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

test('sdw-refinement-gates - AC7, AC14: Step 8 skips build/test when false and evaluates without remote push', () => {
  const repoRoot = setupTestRepo();
  try {
    const configPath = path.join(repoRoot, '.sdw', 'config.json');
    const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    cfg.requiredBuild = false;
    cfg.runAllTests = false;
    cfg.pushDelivery = false;
    fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2), 'utf8');

    const specPath = createDummySpec(repoRoot, 'test-skip-gates');
    const runId = `run-${Date.now()}-test-skip-gates`;
    const res = sdwRun.cmdRun({
      specPath,
      root: repoRoot,
      runId,
      skipSecurity: true,
      skipReview: true,
      unattended: true,
      minScore: 0
    });

    assert.strictEqual(res, 0);
    const savedState = stateManager.loadRunState(repoRoot, runId);
    assert.strictEqual(savedState.steps[8].status, 'completed');
    assert.strictEqual(savedState.pushedBranch, undefined);
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

test('sdw-refinement-gates - AC8, AC10: Failed build/test triggers fix loop and halts after max attempts', () => {
  const repoRoot = setupTestRepo();
  try {
    // Failing build script
    const buildScript = path.join(repoRoot, 'build.cjs');
    fs.writeFileSync(buildScript, 'process.exit(1);\n', 'utf8');

    const configPath = path.join(repoRoot, '.sdw', 'config.json');
    const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    cfg.requiredBuild = true;
    cfg.verification = { ...(cfg.verification || {}), buildCommand: 'node build.cjs' };
    fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2), 'utf8');

    const specPath = createDummySpec(repoRoot, 'test-build-fail');
    const runId = `run-${Date.now()}-test-build-fail`;
    const res = sdwRun.cmdRun({
      specPath,
      root: repoRoot,
      runId,
      skipSecurity: true,
      skipReview: true,
      unattended: true,
      minScore: 0
    });

    // Halts with code 1
    assert.strictEqual(res, 1);
    const savedState = stateManager.loadRunState(repoRoot, runId);
    assert.strictEqual(savedState.status, 'failed');
    assert.ok(savedState.errors.some(e => e.error.includes('Build verification failed')));
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

test('sdw-refinement-gates - AC8: Successful automated fix resolves test failure and records fix commit', () => {
  const repoRoot = setupTestRepo();
  try {
    // Test script initially fails
    const testScript = path.join(repoRoot, 'test.cjs');
    fs.writeFileSync(testScript, 'process.exit(1);\n', 'utf8');
    execSync('git add -A && git commit -m "add test.cjs"', { cwd: repoRoot, stdio: 'ignore' });

    const configPath = path.join(repoRoot, '.sdw', 'config.json');
    const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    cfg.runAllTests = true;
    cfg.enableTestingFeatures = true;
    cfg.verification = { ...(cfg.verification || {}), testCommand: 'node test.cjs' };
    fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2), 'utf8');

    const specPath = createDummySpec(repoRoot, 'test-fix-success');
    const runId = `run-${Date.now()}-test-fix-success`;
    let fixerCalled = 0;

    const res = sdwRun.cmdRun({
      specPath,
      root: repoRoot,
      runId,
      skipSecurity: true,
      skipReview: true,
      unattended: true,
      minScore: 0,
      testFixer: (root, attempt) => {
        fixerCalled++;
        // Fix test.cjs on attempt 1
        fs.writeFileSync(path.join(root, 'test.cjs'), 'process.exit(0);\n', 'utf8');
      }
    });

    assert.strictEqual(res, 0);
    assert.strictEqual(fixerCalled, 1);

    // Verify fix commit was created in git history
    const log = execSync('git log -n 3 --oneline', { cwd: repoRoot, encoding: 'utf8' });
    assert.ok(log.includes('fix(test-fix-success): resolve test failure (attempt 1)'));
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

test('sdw-refinement-gates - AC9: Secret leak check rejects fix commit if automated fix introduces secret', () => {
  const repoRoot = setupTestRepo();
  try {
    const testScript = path.join(repoRoot, 'test.cjs');
    fs.writeFileSync(testScript, 'process.exit(1);\n', 'utf8');
    execSync('git add -A && git commit -m "add test.cjs"', { cwd: repoRoot, stdio: 'ignore' });

    const configPath = path.join(repoRoot, '.sdw', 'config.json');
    const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    cfg.securityChecksEnabled = true;
    cfg.runAllTests = true;
    cfg.enableTestingFeatures = true;
    cfg.verification = { ...(cfg.verification || {}), testCommand: 'node test.cjs' };
    fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2), 'utf8');

    const specPath = createDummySpec(repoRoot, 'test-fix-leak');
    const runId = `run-${Date.now()}-test-fix-leak`;
    const res = sdwRun.cmdRun({
      specPath,
      root: repoRoot,
      runId,
      skipSecurity: false,
      skipReview: true,
      unattended: true,
      minScore: 0,
      testFixer: (root, attempt) => {
        // Introduce a high-severity GitHub token leak
        const leakContent = 'const token = "ghp_' + '123456789012345678901234567890123456";\nprocess.exit(0);\n';
        fs.writeFileSync(path.join(root, 'test.cjs'), leakContent, 'utf8');
      }
    });

    assert.strictEqual(res, 1);
    const savedState = stateManager.loadRunState(repoRoot, runId);
    assert.strictEqual(savedState.status, 'failed');
    assert.ok(savedState.errors.some(e => e.error.includes('secret leak detected')));
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

test('sdw-refinement-gates - AC11, AC12: Project pre-PR commands stage changes, verify leaks, and commit', () => {
  const repoRoot = setupTestRepo();
  try {
    const configPath = path.join(repoRoot, '.sdw', 'config.json');
    const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    cfg.prePrInstructions = 'Bump package.json version to 1.1.0';
    cfg.prePrDiscovery = 'warn';
    cfg.prePrCommand = 'node -e "const p = JSON.parse(require(\'fs\').readFileSync(\'package.json\')); p.version = \'1.1.0\'; require(\'fs\').writeFileSync(\'package.json\', JSON.stringify(p, null, 2));"';
    fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2), 'utf8');

    const specPath = createDummySpec(repoRoot, 'test-pre-pr');
    const runId = `run-${Date.now()}-test-pre-pr`;
    const res = sdwRun.cmdRun({
      specPath,
      root: repoRoot,
      runId,
      skipSecurity: true,
      skipReview: true,
      unattended: true,
      minScore: 0
    });

    assert.strictEqual(res, 0);

    // Verify package.json was updated
    const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
    assert.strictEqual(pkg.version, '1.1.0');

    // Verify commit in git log
    const log = execSync('git log -n 3 --oneline', { cwd: repoRoot, encoding: 'utf8' });
    assert.ok(log.includes('chore(test-pre-pr): apply pre-pr requirements'));
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00152 affected-file test selection foundation (AC1-AC3, TDD red)
//
// Contract pinned here (from spec 00152 steps 2-3):
// - skills/sdw-run/scripts/test_selection.cjs exports selectAffectedTests({ root, changed })
//   returning { selected: [{ file, reason }], total, mode, fallbackReason } and never throws.
// - runVerificationGates with verification.testScope 'affected' + affectedTestCommand
//   containing '{files}' executes the affected command (quotePath-quoted selected list)
//   and records gates.test { scope, fallbackReason, selected, total, durationMs, selectorMs }.
// ---------------------------------------------------------------------------

function setupAffectedRepo() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-affected-test-'));
  execSync('git init', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.name "SDW Tester"', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.email "tester@sdw.org"', { cwd: tmpDir, stdio: 'ignore' });
  fs.mkdirSync(path.join(tmpDir, 'src'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, 'tests'), { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'package.json'), JSON.stringify({ name: 'affected-probe', version: '1.0.0' }, null, 2), 'utf8');
  fs.writeFileSync(path.join(tmpDir, 'src', 'alpha.cjs'), 'module.exports = { alpha: () => 1 };\n', 'utf8');
  fs.writeFileSync(path.join(tmpDir, 'src', 'beta.cjs'), 'const { alpha } = require(\'./alpha\');\nmodule.exports = { beta: () => alpha() + 1 };\n', 'utf8');
  fs.writeFileSync(path.join(tmpDir, 'src', 'gamma.cjs'), 'module.exports = { gamma: () => 3 };\n', 'utf8');
  fs.writeFileSync(path.join(tmpDir, 'src', 'lonely.cjs'), 'module.exports = { lonely: () => 9 };\n', 'utf8');
  for (const n of ['alpha', 'beta', 'gamma']) {
    fs.writeFileSync(path.join(tmpDir, 'tests', `${n}.test.cjs`), `require('../src/${n}.cjs');\n`, 'utf8');
  }
  execSync('git add -A', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git commit -m "baseline"', { cwd: tmpDir, stdio: 'ignore' });
  return tmpDir;
}

function writeAffectedRecorder(repoRoot, markerPath) {
  const rec = path.join(repoRoot, 'affected_recorder.cjs');
  fs.writeFileSync(rec, 'const fs = require(\'fs\');\nfs.appendFileSync(' + JSON.stringify(markerPath) + ', process.argv.slice(2).join(\' \') + \'\\n\');\n', 'utf8');
  execSync('git add -A', { cwd: repoRoot, stdio: 'ignore' });
  execSync('git commit -m "add affected recorder"', { cwd: repoRoot, stdio: 'ignore' });
  return rec;
}

function fullMarkerCommand(markerPath) {
  return `node -e "require('fs').writeFileSync('${markerPath}', 'full')"`;
}

test('00152-AC1: Step 4 affected gate runs only selected tests and records selection manifest', () => {
  const repoRoot = setupAffectedRepo();
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-affected-mark-'));
  try {
    const fullMarker = path.join(scratch, 'full.marker');
    const affectedMarker = path.join(scratch, 'affected.marker');
    const recorder = writeAffectedRecorder(repoRoot, affectedMarker);
    fs.writeFileSync(path.join(repoRoot, 'src', 'alpha.cjs'), 'module.exports = { alpha: () => 2 };\n', 'utf8');

    const config = {
      enableTestingFeatures: true,
      runAllTests: true,
      verification: {
        testCommand: fullMarkerCommand(fullMarker),
        testScope: 'affected',
        affectedTestCommand: `node ${JSON.stringify(recorder)} {files}`
      }
    };
    const before = JSON.parse(JSON.stringify(config));
    const res = sdwRun.runVerificationGates(repoRoot, config, { runAllTests: true });

    assert.strictEqual(res.passed, true);
    const tg = res.gates.test;
    assert.strictEqual(tg.status, 'passed');
    assert.strictEqual(tg.scope, 'affected');
    assert.strictEqual(tg.fallbackReason, null);
    assert.ok(Array.isArray(tg.selected));
    assert.strictEqual(tg.total, 3);
    assert.ok(tg.selected.length < tg.total, 'affected run must select a strict subset');
    for (const s of tg.selected) {
      assert.ok(typeof s.file === 'string' && s.file.length > 0, 'each selection needs a file');
      assert.ok(typeof s.reason === 'string' && s.reason.length > 0, 'each selection needs a reason');
    }
    assert.ok(typeof tg.durationMs === 'number', 'execution duration must be recorded');
    assert.ok(typeof tg.selectorMs === 'number', 'selector duration must be recorded');
    assert.ok(fs.existsSync(affectedMarker), 'affected command must run');
    const got = fs.readFileSync(affectedMarker, 'utf8');
    assert.ok(got.includes('alpha.test.cjs'), 'selection must cover the changed file');
    assert.ok(!got.includes('beta.test.cjs') && !got.includes('gamma.test.cjs'), 'selection must exclude untouched files');
    assert.ok(!fs.existsSync(fullMarker), 'full suite must not run on a narrow delta');
    assert.deepStrictEqual(config, before, 'gate inputs are read-only');
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
    fs.rmSync(scratch, { recursive: true, force: true });
  }
});

test('00152-AC1: fix-attempt loop re-runs selection as the delta grows, with distinct errors per attempt', () => {
  const repoRoot = setupAffectedRepo();
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-affected-retry-'));
  try {
    const log = path.join(scratch, 'affected.log');
    const countFile = path.join(scratch, 'count');
    const fullMarker = path.join(scratch, 'full.marker');
    const prog = path.join(repoRoot, 'affected_flaky.cjs');
    fs.writeFileSync(prog,
      'const fs = require(\'fs\');\n' +
      `const log = ${JSON.stringify(log)};\n` +
      `const countFile = ${JSON.stringify(countFile)};\n` +
      'let n = 0;\ntry { n = Number(fs.readFileSync(countFile, \'utf8\')) || 0; } catch (e) {}\n' +
      'n += 1;\nfs.writeFileSync(countFile, String(n));\n' +
      'fs.appendFileSync(log, \'attempt\' + n + \': \' + process.argv.slice(2).join(\' \') + \'\\n\');\n' +
      'if (n < 3) { console.error(\'error-attempt-\' + n); process.exit(1); }\n', 'utf8');
    for (const n of ['delta1', 'delta2', 'delta3', 'delta4', 'delta5']) {
      fs.writeFileSync(path.join(repoRoot, 'src', `${n}.cjs`), `module.exports = { ${n}: () => 1 };\n`, 'utf8');
      fs.writeFileSync(path.join(repoRoot, 'tests', `${n}.test.cjs`), `require('../src/${n}.cjs');\n`, 'utf8');
    }
    execSync('git add -A', { cwd: repoRoot, stdio: 'ignore' });
    execSync('git commit -m "add flaky affected runner"', { cwd: repoRoot, stdio: 'ignore' });
    fs.writeFileSync(path.join(repoRoot, 'src', 'alpha.cjs'), 'module.exports = { alpha: () => 2 };\n', 'utf8');

    const config = {
      enableTestingFeatures: true,
      runAllTests: true,
      verification: {
        testCommand: fullMarkerCommand(fullMarker),
        testScope: 'affected',
        affectedTestCommand: `node ${JSON.stringify(prog)} {files}`
      }
    };
    const res = sdwRun.runVerificationGates(repoRoot, config, {
      runAllTests: true,
      testFixer: (root, attempt) => {
        const target = attempt === 1 ? 'beta' : 'gamma';
        const p = path.join(root, 'src', `${target}.cjs`);
        fs.writeFileSync(p, `// fix ${attempt}\n` + fs.readFileSync(p, 'utf8'), 'utf8');
      }
    });

    assert.strictEqual(res.passed, true, 'third attempt passes');
    assert.strictEqual(res.gates.test.status, 'passed');
    assert.ok(fs.existsSync(log), 'affected command must run on every attempt');
    const lines = fs.readFileSync(log, 'utf8').trim().split('\n');
    assert.strictEqual(lines.length, 3, 'selection must re-run per attempt, never cached');
    assert.ok(lines[0].includes('alpha.test.cjs') && !lines[0].includes('beta.test.cjs'), 'attempt 1 covers only the initial delta');
    assert.ok(lines[1].includes('alpha.test.cjs') && lines[1].includes('beta.test.cjs'), 'attempt 2 selection grows with the fix delta');
    assert.ok(lines[2].includes('gamma.test.cjs'), 'attempt 3 selection grows again');
    assert.ok(!fs.existsSync(fullMarker), 'no spurious widening to full across retries');
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
    fs.rmSync(scratch, { recursive: true, force: true });
  }
});

test('00152-AC2: shared-delta change runs the full suite with exact fallbackReason shared-delta', () => {
  const repoRoot = setupAffectedRepo();
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-affected-shared-'));
  try {
    const fullMarker = path.join(scratch, 'full.marker');
    const affectedMarker = path.join(scratch, 'affected.marker');
    const recorder = writeAffectedRecorder(repoRoot, affectedMarker);
    const pkgPath = path.join(repoRoot, 'package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    pkg.version = '1.0.1';
    fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2), 'utf8');

    const config = {
      enableTestingFeatures: true,
      runAllTests: true,
      verification: {
        testCommand: fullMarkerCommand(fullMarker),
        testScope: 'affected',
        affectedTestCommand: `node ${JSON.stringify(recorder)} {files}`
      }
    };
    const res = sdwRun.runVerificationGates(repoRoot, config, { runAllTests: true });

    assert.strictEqual(res.passed, true);
    assert.strictEqual(res.gates.test.status, 'passed');
    assert.strictEqual(res.gates.test.fallbackReason, 'shared-delta');
    assert.ok(fs.existsSync(fullMarker), 'shared delta must run the full suite');
    assert.ok(!fs.existsSync(affectedMarker), 'affected command must not run on a shared delta');
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
    fs.rmSync(scratch, { recursive: true, force: true });
  }
});

test('00152-AC2: broad selection runs the full suite with fallbackReason selection-too-broad', () => {
  const repoRoot = setupAffectedRepo();
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-affected-broad-'));
  try {
    const fullMarker = path.join(scratch, 'full.marker');
    const affectedMarker = path.join(scratch, 'affected.marker');
    const recorder = writeAffectedRecorder(repoRoot, affectedMarker);
    for (const n of ['alpha', 'beta', 'gamma']) {
      fs.writeFileSync(path.join(repoRoot, 'src', `${n}.cjs`), `module.exports = { ${n}: () => 2 };\n`, 'utf8');
    }

    const config = {
      enableTestingFeatures: true,
      runAllTests: true,
      verification: {
        testCommand: fullMarkerCommand(fullMarker),
        testScope: 'affected',
        affectedTestCommand: `node ${JSON.stringify(recorder)} {files}`
      }
    };
    const res = sdwRun.runVerificationGates(repoRoot, config, { runAllTests: true });

    assert.strictEqual(res.passed, true);
    assert.strictEqual(res.gates.test.status, 'passed');
    assert.strictEqual(res.gates.test.fallbackReason, 'selection-too-broad');
    assert.ok(res.gates.test.selected.length > 0, 'broad fallback keeps the non-empty selection in the manifest');
    assert.ok(fs.existsSync(fullMarker), 'broad selection must run the full suite');
    assert.ok(!fs.existsSync(affectedMarker), 'affected command must not run on a broad selection');
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
    fs.rmSync(scratch, { recursive: true, force: true });
  }
});

test('00152-AC2: retry attempts re-run the full suite while the grown delta stays too broad', () => {
  const repoRoot = setupAffectedRepo();
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-affected-broad-retry-'));
  try {
    const affectedMarker = path.join(scratch, 'affected.marker');
    const countFile = path.join(scratch, 'count');
    const recorder = writeAffectedRecorder(repoRoot, affectedMarker);
    const flakyFull = path.join(repoRoot, 'flaky_full.cjs');
    fs.writeFileSync(flakyFull,
      'const fs = require(\'fs\');\n' +
      `const countFile = ${JSON.stringify(countFile)};\n` +
      'let n = 0;\ntry { n = Number(fs.readFileSync(countFile, \'utf8\')) || 0; } catch (e) {}\n' +
      'n += 1;\nfs.writeFileSync(countFile, String(n));\n' +
      'if (n < 2) { console.error(\'full-fail-attempt-\' + n); process.exit(1); }\n', 'utf8');
    execSync('git add -A', { cwd: repoRoot, stdio: 'ignore' });
    execSync('git commit -m "add flaky full runner"', { cwd: repoRoot, stdio: 'ignore' });
    for (const n of ['alpha', 'beta', 'gamma']) {
      fs.writeFileSync(path.join(repoRoot, 'src', `${n}.cjs`), `module.exports = { ${n}: () => 2 };\n`, 'utf8');
    }

    const config = {
      enableTestingFeatures: true,
      runAllTests: true,
      verification: {
        testCommand: `node ${JSON.stringify(flakyFull)}`,
        testScope: 'affected',
        affectedTestCommand: `node ${JSON.stringify(recorder)} {files}`
      }
    };
    const res = sdwRun.runVerificationGates(repoRoot, config, {
      runAllTests: true,
      testFixer: (root) => {
        const p = path.join(root, 'src', 'alpha.cjs');
        fs.writeFileSync(p, '// broad-fix\n' + fs.readFileSync(p, 'utf8'), 'utf8');
      }
    });

    assert.strictEqual(res.passed, true, 'second full attempt passes');
    assert.strictEqual(res.gates.test.status, 'passed');
    assert.strictEqual(res.gates.test.fallbackReason, 'selection-too-broad');
    assert.strictEqual(Number(fs.readFileSync(countFile, 'utf8')), 2, 'both attempts must run the full command');
    assert.ok(!fs.existsSync(affectedMarker), 'retry attempts must not run the affected command on a broad selection');
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
    fs.rmSync(scratch, { recursive: true, force: true });
  }
});

test('00152-AC3: unset affectedTestCommand runs the full suite with exact fallbackReason no-affected-command', () => {
  const repoRoot = setupAffectedRepo();
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-affected-nocmd-'));
  try {
    const fullMarker = path.join(scratch, 'full.marker');
    fs.writeFileSync(path.join(repoRoot, 'src', 'alpha.cjs'), 'module.exports = { alpha: () => 2 };\n', 'utf8');

    const config = {
      enableTestingFeatures: true,
      runAllTests: true,
      verification: {
        testCommand: fullMarkerCommand(fullMarker),
        testScope: 'affected'
      }
    };
    const res = sdwRun.runVerificationGates(repoRoot, config, { runAllTests: true });

    assert.strictEqual(res.passed, true);
    assert.strictEqual(res.gates.test.status, 'passed');
    assert.strictEqual(res.gates.test.fallbackReason, 'no-affected-command');
    assert.ok(fs.existsSync(fullMarker), 'full suite must run when no affected command is configured');
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
    fs.rmSync(scratch, { recursive: true, force: true });
  }
});

test('00152-AC1/AC2: selector direct mapping selects the changed test file and its covering tests', () => {
  const selector = require('../skills/sdw-run/scripts/test_selection.cjs');
  const repoRoot = setupAffectedRepo();
  try {
    const direct = selector.selectAffectedTests({ root: repoRoot, changed: ['src/alpha.cjs'] });
    assert.strictEqual(direct.mode, 'affected');
    assert.strictEqual(direct.fallbackReason, null);
    assert.ok(direct.total >= 3);
    const files = direct.selected.map(s => s.file);
    assert.ok(files.some(f => f.includes('alpha.test.cjs')), 'direct basename coverage');
    assert.ok(files.some(f => f.includes('beta.test.cjs')), 'transitive import closure (beta requires alpha)');
    assert.ok(!files.some(f => f.includes('gamma.test.cjs')), 'untouched file excluded');
    for (const s of direct.selected) {
      assert.ok(typeof s.reason === 'string' && s.reason.length > 0);
    }

    const testFile = selector.selectAffectedTests({ root: repoRoot, changed: ['tests/gamma.test.cjs'] });
    assert.strictEqual(testFile.mode, 'affected');
    assert.ok(testFile.selected.some(s => s.file.includes('gamma.test.cjs')), 'changed test file selected via testPatterns');
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

test('00152-AC2: selector widens to full with exact fallbackReason shared-delta on shared infrastructure', () => {
  const selector = require('../skills/sdw-run/scripts/test_selection.cjs');
  const repoRoot = setupAffectedRepo();
  try {
    const r = selector.selectAffectedTests({ root: repoRoot, changed: ['package.json'] });
    assert.strictEqual(r.mode, 'full');
    assert.strictEqual(r.fallbackReason, 'shared-delta');
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

test('00152-AC2: selector widens to full with exact fallbackReason empty-selection when nothing covers the delta', () => {
  const selector = require('../skills/sdw-run/scripts/test_selection.cjs');
  const repoRoot = setupAffectedRepo();
  try {
    const r = selector.selectAffectedTests({ root: repoRoot, changed: ['src/lonely.cjs'] });
    assert.strictEqual(r.mode, 'full');
    assert.strictEqual(r.fallbackReason, 'empty-selection');
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

test('00152-AC2: selector widens to full with exact fallbackReason selection-too-broad when most of the suite is covered', () => {
  const selector = require('../skills/sdw-run/scripts/test_selection.cjs');
  const repoRoot = setupAffectedRepo();
  try {
    const r = selector.selectAffectedTests({ root: repoRoot, changed: ['src/alpha.cjs', 'src/beta.cjs', 'src/gamma.cjs'] });
    assert.strictEqual(r.mode, 'full');
    assert.strictEqual(r.fallbackReason, 'selection-too-broad');
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

test('00152-AC2: selector never throws and returns exact fallbackReason selector-error on git failure', () => {
  const selector = require('../skills/sdw-run/scripts/test_selection.cjs');
  const plainDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-selector-nogit-'));
  try {
    let r;
    assert.doesNotThrow(() => {
      r = selector.selectAffectedTests({ root: plainDir, changed: null });
    }, 'selector must never throw');
    assert.strictEqual(r.mode, 'full');
    assert.strictEqual(r.fallbackReason, 'selector-error');
    assert.ok(Array.isArray(r.selected));
    assert.ok(typeof r.total === 'number');
  } finally {
    fs.rmSync(plainDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00164: dynamic-specifier signal must ignore require()/import() embedded in
// string literals, template-literal text, and comments (issue #242). Genuine
// dynamic specifiers in code still widen to full with shared-delta. The signal
// is module-internal, so every assertion observes it through
// selectAffectedTests; one test additionally pins the runVerificationGates
// consumer named by the spec's invariant sweep.
// ---------------------------------------------------------------------------

function writeAffectedFixture(repoRoot, rel, body) {
  const abs = path.join(repoRoot, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, body, 'utf8');
}

test('00164-AC1: changed test file with string-embedded require() selects itself (affected, null)', () => {
  const selector = require('../skills/sdw-run/scripts/test_selection.cjs');
  const repoRoot = setupAffectedRepo();
  try {
    // Only require( occurrences live inside a single-quoted string (escaped
    // quotes) and comments. No genuine dynamic specifier exists in code.
    const body = [
      "'use strict';",
      String.raw`const escaped = 'node -e "const fs = require(\'fs\'); console.log(fs)"';`,
      "// require(someVariable) in a line comment is not a dynamic specifier",
      "/* import(otherVariable) in a block comment is not a dynamic specifier */",
      "module.exports = { escaped };",
      ""
    ].join("\n");
    writeAffectedFixture(repoRoot, 'tests/embedded_require.test.cjs', body);

    const r = selector.selectAffectedTests({ root: repoRoot, changed: ['tests/embedded_require.test.cjs'] });
    assert.strictEqual(r.mode, 'affected', 'string-embedded require must not widen to full');
    assert.strictEqual(r.fallbackReason, null, 'string-embedded require must have no fallback');
    assert.ok(
      r.selected.some(s => s.file === 'tests/embedded_require.test.cjs'),
      'the changed test file must appear in selected'
    );
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

test('00164-AC1: runVerificationGates runs the affected command for a string-embedded require() test delta', () => {
  const repoRoot = setupAffectedRepo();
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00164-gate-'));
  try {
    const fullMarker = path.join(scratch, 'full.marker');
    const affectedMarker = path.join(scratch, 'affected.marker');
    const recorder = writeAffectedRecorder(repoRoot, affectedMarker);
    writeAffectedFixture(repoRoot, 'tests/gamma.test.cjs', [
      "'use strict';",
      String.raw`const escaped = 'node -e "const fs = require(\'fs\'); console.log(fs)"';`,
      "module.exports = { escaped };",
      ""
    ].join("\n"));

    const config = {
      enableTestingFeatures: true,
      runAllTests: true,
      verification: {
        testCommand: fullMarkerCommand(fullMarker),
        testScope: 'affected',
        affectedTestCommand: `node ${JSON.stringify(recorder)} {files}`
      }
    };
    const res = sdwRun.runVerificationGates(repoRoot, config, { runAllTests: true });

    assert.strictEqual(res.passed, true);
    assert.strictEqual(res.gates.test.status, 'passed');
    assert.strictEqual(res.gates.test.scope, 'affected');
    assert.strictEqual(res.gates.test.fallbackReason, null, 'string-embedded require must not force a full-suite fallback');
    assert.ok(fs.existsSync(affectedMarker), 'affected command must run');
    assert.ok(fs.readFileSync(affectedMarker, 'utf8').includes('gamma.test.cjs'), 'changed test file must be selected');
    assert.ok(!fs.existsSync(fullMarker), 'full suite must not run for a string-embedded require delta');
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
    fs.rmSync(scratch, { recursive: true, force: true });
  }
});

test('00164-AC2: genuine require(variable) widens to full with exact fallbackReason shared-delta', () => {
  const selector = require('../skills/sdw-run/scripts/test_selection.cjs');
  const repoRoot = setupAffectedRepo();
  try {
    writeAffectedFixture(repoRoot, 'src/dynamic_require.cjs',
      "const dep = process.env.DEP;\nmodule.exports = require(dep);\n");
    const r = selector.selectAffectedTests({ root: repoRoot, changed: ['src/dynamic_require.cjs'] });
    assert.strictEqual(r.mode, 'full');
    assert.strictEqual(r.fallbackReason, 'shared-delta');
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

test('00164-AC2: dynamic import(variable) widens to full with exact fallbackReason shared-delta', () => {
  const selector = require('../skills/sdw-run/scripts/test_selection.cjs');
  const repoRoot = setupAffectedRepo();
  try {
    writeAffectedFixture(repoRoot, 'src/dynamic_import.cjs',
      "const spec = './gamma.cjs';\nPromise.resolve(import(spec));\n");
    const r = selector.selectAffectedTests({ root: repoRoot, changed: ['src/dynamic_import.cjs'] });
    assert.strictEqual(r.mode, 'full');
    assert.strictEqual(r.fallbackReason, 'shared-delta');
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

test('00164-AC2: string-embedded require plus a genuine dynamic require stays shared-delta', () => {
  const selector = require('../skills/sdw-run/scripts/test_selection.cjs');
  const repoRoot = setupAffectedRepo();
  try {
    const body = [
      String.raw`const embedded = 'node -e "const fs = require(\'fs\')"';`,
      "const realDep = process.env.DEP;",
      "module.exports = { embedded, loaded: require(realDep) };",
      ""
    ].join("\n");
    writeAffectedFixture(repoRoot, 'src/mixed_dynamic.cjs', body);
    const r = selector.selectAffectedTests({ root: repoRoot, changed: ['src/mixed_dynamic.cjs'] });
    assert.strictEqual(r.mode, 'full', 'the genuine dynamic specifier must win');
    assert.strictEqual(r.fallbackReason, 'shared-delta');
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

test('00164-AC2: template-literal interpolation keeps a genuine dynamic require detected', () => {
  const selector = require('../skills/sdw-run/scripts/test_selection.cjs');
  const repoRoot = setupAffectedRepo();
  try {
    // Literal text contains require(\'fs\'); the ${...} expression contains a
    // real require(dep) that must survive stripping as code.
    writeAffectedFixture(repoRoot, 'src/template_dynamic.cjs',
      "const t = `literal require(\\'fs\\') ${require(dep)}`;\nmodule.exports = t;\n");
    const r = selector.selectAffectedTests({ root: repoRoot, changed: ['src/template_dynamic.cjs'] });
    assert.strictEqual(r.mode, 'full');
    assert.strictEqual(r.fallbackReason, 'shared-delta');
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

test('00164-AC2: unterminated string around require() stays fail-closed (shared-delta)', () => {
  const selector = require('../skills/sdw-run/scripts/test_selection.cjs');
  const repoRoot = setupAffectedRepo();
  try {
    writeAffectedFixture(repoRoot, 'src/unterminated.cjs',
      "const s = 'unterminated require(\\'fs\\') here\nconst dep = process.env.DEP;\nmodule.exports = require(dep);\n");
    const r = selector.selectAffectedTests({ root: repoRoot, changed: ['src/unterminated.cjs'] });
    assert.strictEqual(r.mode, 'full', 'fail closed rather than narrowing incorrectly');
    assert.strictEqual(r.fallbackReason, 'shared-delta');
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

test('00164-AC3: existing affected-selection fixtures keep their exact fallbackReason values', () => {
  const selector = require('../skills/sdw-run/scripts/test_selection.cjs');
  const repoRoot = setupAffectedRepo();
  try {
    const direct = selector.selectAffectedTests({ root: repoRoot, changed: ['src/alpha.cjs'] });
    assert.strictEqual(direct.mode, 'affected');
    assert.strictEqual(direct.fallbackReason, null);
    assert.ok(direct.selected.some(s => s.file.includes('beta.test.cjs')), 'transitive closure still present');

    assert.strictEqual(selector.selectAffectedTests({ root: repoRoot, changed: ['package.json'] }).fallbackReason, 'shared-delta');
    assert.strictEqual(selector.selectAffectedTests({ root: repoRoot, changed: ['src/lonely.cjs'] }).fallbackReason, 'empty-selection');
    assert.strictEqual(
      selector.selectAffectedTests({ root: repoRoot, changed: ['src/alpha.cjs', 'src/beta.cjs', 'src/gamma.cjs'] }).fallbackReason,
      'selection-too-broad'
    );

    const plainDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00164-nogit-'));
    try {
      assert.strictEqual(selector.selectAffectedTests({ root: plainDir, changed: null }).fallbackReason, 'selector-error');
    } finally {
      fs.rmSync(plainDir, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(repoRoot, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00152 affected-file test selection foundation (AC4: Step 8 exactly-once full)
//
// Contract pinned here (from spec 00152 step 4):
// - The Step 8 ship gate runs the full suite exactly once under `runAllTests`,
//   in both the internal (pre-PR branch) and delegated (sdw-ship-pr)
//   configurations, regardless of `verification.testScope`.
// - The same run still uses the affected scope at during-run gates, so the
//   affected probe must fire while the full probe fires exactly once.
// ---------------------------------------------------------------------------

function setupStep8Repo() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-step8-test-'));
  execSync('git init', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.name "SDW Tester"', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.email "tester@sdw.org"', { cwd: tmpDir, stdio: 'ignore' });
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-step8-mark-'));
  const fullMarker = path.join(scratch, 'full.marker');
  const affectedMarker = path.join(scratch, 'affected.marker');
  fs.mkdirSync(path.join(tmpDir, 'src'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, 'tests'), { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'package.json'), JSON.stringify({ name: 'step8-probe', version: '1.0.0' }, null, 2), 'utf8');
  fs.writeFileSync(path.join(tmpDir, 'src', 'alpha.cjs'), 'module.exports = { alpha: () => 1 };\n', 'utf8');
  fs.writeFileSync(path.join(tmpDir, 'src', 'beta.cjs'), 'const { alpha } = require(\'./alpha\');\nmodule.exports = { beta: () => alpha() + 1 };\n', 'utf8');
  fs.writeFileSync(path.join(tmpDir, 'src', 'gamma.cjs'), 'module.exports = { gamma: () => 3 };\n', 'utf8');
  for (const n of ['alpha', 'beta', 'gamma']) {
    fs.writeFileSync(path.join(tmpDir, 'tests', `${n}.test.cjs`), `require('../src/${n}.cjs');\n`, 'utf8');
  }
  fs.writeFileSync(path.join(tmpDir, 'impl.cjs'),
    'const fs = require(\'fs\');\n' +
    'const ev = { taskId: process.env.SDW_TASK_ID, acIds: [\'AC1\'], filesChanged: [\'src/alpha.cjs\'], summary: \'task done\' };\n' +
    'fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify(ev));\n' +
    'fs.appendFileSync(\'src/alpha.cjs\', \'// task implementation\\n\');\n', 'utf8');
  const affectedProbe = path.join(tmpDir, 'affected_probe.cjs');
  fs.writeFileSync(affectedProbe,
    'const fs = require(\'fs\');\n' +
    `fs.appendFileSync(${JSON.stringify(affectedMarker)}, 'affected ' + process.argv.slice(2).join(' ') + '\\n');\n`, 'utf8');

  sdwConfig.cmdInit({ root: tmpDir, force: true });
  fs.writeFileSync(path.join(tmpDir, '.gitignore'), '.sdw/state/*\n!.sdw/state/.gitkeep\n.sdw/worktrees/\n', 'utf8');

  const cfgPath = path.join(tmpDir, '.sdw', 'config.json');
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  cfg.implementation = { mode: 'command', segregateTests: false, command: 'node impl.cjs' };
  cfg.requiredBuild = false;
  cfg.runAllTests = true;
  cfg.enableTestingFeatures = true;
  cfg.pushDelivery = false;
  cfg.scmProvider = 'none';
  const fullMarkerFwd = fullMarker.replace(/\\/g, '/');
  cfg.verification = {
    ...(cfg.verification || {}),
    testCommand: `node -e "require('fs').appendFileSync('${fullMarkerFwd}', 'full\\n')"`,
    testScope: 'affected',
    affectedTestCommand: `node ${JSON.stringify(affectedProbe)} {files}`
  };
  fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');

  const specPath = createDummySpec(tmpDir, 'test-step8-ship');
  execSync('git add -A', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git commit -m "baseline"', { cwd: tmpDir, stdio: 'ignore' });
  return { tmpDir, scratch, fullMarker, affectedMarker, specPath };
}

function countMarkerLines(markerPath) {
  if (!fs.existsSync(markerPath)) return 0;
  const content = fs.readFileSync(markerPath, 'utf8').trim();
  if (!content) return 0;
  return content.split('\n').length;
}

test('00152-AC4: Step 8 internal branch runs the full suite exactly once with testScope affected', () => {
  const { tmpDir, scratch, fullMarker, affectedMarker, specPath } = setupStep8Repo();
  try {
    const runId = `run-${Date.now()}-step8-internal`;
    // A testFixer hook forces the internal pre-PR branch (never invoked: probes exit 0).
    const res = sdwRun.cmdRun({
      specPath,
      root: tmpDir,
      runId,
      skipSecurity: true,
      skipReview: true,
      unattended: true,
      minScore: 0,
      testFixer: () => {}
    });

    assert.strictEqual(res, 0, 'delivery must succeed');
    assert.strictEqual(countMarkerLines(fullMarker), 1, 'Step 8 internal gate must run the full suite exactly once');
    assert.deepStrictEqual(fs.readFileSync(fullMarker, 'utf8').trim().split('\n'), ['full']);
    assert.ok(countMarkerLines(affectedMarker) >= 1, 'during-run gates must still use the affected scope');
    const affectedLines = fs.readFileSync(affectedMarker, 'utf8').trim().split('\n');
    assert.ok(affectedLines.some(l => l.includes('alpha.test.cjs')), 'affected selection must cover the changed file');
    assert.ok(affectedLines.every(l => !l.includes('gamma.test.cjs')), 'affected selection must exclude untouched files');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(scratch, { recursive: true, force: true });
  }
});

test('00152-AC4: Step 8 delegated branch runs the full suite exactly once with testScope affected', () => {
  const { tmpDir, scratch, fullMarker, affectedMarker, specPath } = setupStep8Repo();
  try {
    const runId = `run-${Date.now()}-step8-delegated`;
    // No fixer hooks: Step 8 delegates to sdw-ship-pr as the single full gate.
    const res = sdwRun.cmdRun({
      specPath,
      root: tmpDir,
      runId,
      skipSecurity: true,
      skipReview: true,
      unattended: true,
      minScore: 0
    });

    assert.strictEqual(res, 0, 'delivery must succeed');
    assert.strictEqual(countMarkerLines(fullMarker), 1, 'Step 8 delegated gate must run the full suite exactly once');
    assert.deepStrictEqual(fs.readFileSync(fullMarker, 'utf8').trim().split('\n'), ['full']);
    assert.ok(countMarkerLines(affectedMarker) >= 1, 'during-run gates must still use the affected scope');
    const affectedLines = fs.readFileSync(affectedMarker, 'utf8').trim().split('\n');
    assert.ok(affectedLines.some(l => l.includes('alpha.test.cjs')), 'affected selection must cover the changed file');
    assert.ok(affectedLines.every(l => !l.includes('gamma.test.cjs')), 'affected selection must exclude untouched files');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(scratch, { recursive: true, force: true });
  }
});
