'use strict';

// Spec 00143 (issue #217): re-delegating a failed turbo run must never
// re-enter the full DAG/judge path while `state.mode` stays locked turbo.
// Covers AC1 (batch delegates failed turbo via `sdw-run resume`), AC2
// (re-entry keeps Steps 3/5/7 skipped-turbo keyed on the locked mode),
// AC3 (no judge dispatch while `score submit` refuses), AC4 (full-mode
// failed re-delegation unchanged), and AC5 (both regression paths).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const queue = require('../skills/sdw-batch/scripts/batch_queue.cjs');
const { installJudgeEnv } = require('./fixtures/judge_env.cjs');

installJudgeEnv();

function specContent(slug) {
  return `---\nslug: ${slug}\n---\n# ${slug}\n\nExercises turbo re-entry.\n\n## Implementation Plan\n\n## Acceptance Criteria\n\n- AC1: The system shall store a greeting in \`src/app.cjs\`.\n- AC2: The system shall read the greeting from \`src/app.cjs\`.\n- AC3: The system shall print the greeting from \`src/app.cjs\`.\n\n## Definition of Ready (DoR)\n\n| Readiness Item | Requirement | Verification Method |\n|----------------|-------------|---------------------|\n| Specification schema | YAML frontmatter and EARS acceptance criteria present | Run validate_spec.cjs in authoring mode |\n`;
}

function setupRepo(withBatchConfig = false) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-turbo-reentry-'));
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(path.join(root, 'src'), { recursive: true });
  fs.mkdirSync(specsDir, { recursive: true });
  const specPath = path.join(specsDir, 'turbo-demo.md');
  fs.writeFileSync(specPath, specContent('turbo-demo'));
  fs.writeFileSync(path.join(root, 'src', 'app.cjs'), '// baseline\n');
  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
  execSync('git add .sdw src', { cwd: root, stdio: 'ignore' });
  execSync('git commit -qm "baseline"', { cwd: root, stdio: 'ignore' });
  if (withBatchConfig) {
    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({ turboBatch: 'auto' }), 'utf8');
  }
  return { root, specPath, specRel: '.sdw/specs/turbo-demo.md' };
}

function captureLogs(fn) {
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

// Drives a real turbo run to dispatch, accepts its synthetic task, then
// records the live failure shape: Steps 5/7 skipped-turbo, Step 8 failed.
function driveTurboRunToStep8Failure(root, specRel) {
  const first = captureLogs(() => sdwRun.cmdRun({
    root, specPath: specRel, turbo: true, turboAuto: true, segregateTests: false
  }));
  assert.equal(first.result, 4, 'turbo dispatch pauses like a full run');
  const dispatched = stateManager.findLatestRunState(root);
  const runId = dispatched.runId;
  assert.equal(dispatched.mode, 'turbo');

  fs.appendFileSync(path.join(root, 'src', 'app.cjs'), '// turbo work\n');
  const evidencePath = path.join(root, `${runId}.evidence.json`);
  fs.writeFileSync(evidencePath, JSON.stringify({
    taskId: 'task-turbo',
    status: 'success',
    acIds: ['AC1', 'AC2', 'AC3'],
    filesChanged: ['src/app.cjs'],
    acEvidence: { AC1: 'src/app.cjs', AC2: 'src/app.cjs::work', AC3: 'src/app.cjs:2' },
    tests: [],
    summary: 'turbo implementation'
  }), 'utf8');
  const finished = captureLogs(() => sdwRun.cmdTaskFinish({ root, runId, taskId: 'task-turbo', evidencePath }));
  assert.equal(finished.result, 0, 'turbo task finish accepts complete evidence');

  const state = stateManager.loadRunState(root, runId);
  assert.equal(state.steps[4].status, 'completed');
  state.status = 'failed';
  state.steps[5] = { ...state.steps[5], status: 'skipped', output: { reason: 'turbo', mode: 'turbo' } };
  state.steps[6] = { ...state.steps[6], status: 'completed' };
  state.steps[7] = { ...state.steps[7], status: 'skipped', output: { reason: 'turbo', mode: 'turbo' } };
  state.steps[8] = { ...state.steps[8], status: 'failed', output: { error: 'step 8 exploded' } };
  stateManager.saveRunState(root, state);
  return runId;
}

function assertTurboSkipsKept(root, runId) {
  const state = stateManager.loadRunState(root, runId);
  assert.equal(state.mode, 'turbo', 'mode stays locked turbo');
  assert.equal(state.steps[3].status, 'skipped', 'Step 3 stays skipped');
  assert.equal(state.steps[3].output.reason, 'turbo');
  assert.equal(state.steps[5].status, 'skipped', 'Step 5 stays skipped');
  assert.deepEqual(state.steps[5].output, { reason: 'turbo', mode: 'turbo' });
  assert.equal(state.steps[7].status, 'skipped', 'Step 7 stays skipped');
  assert.equal(state.steps[7].output.reason, 'turbo');
  assert.deepEqual(state.dagTasks.map(t => t.id), ['task-turbo'], 'DAG is never regenerated');
  return state;
}

function assertNoJudgeOrDagLogs(logs) {
  const text = logs.join('\n');
  assert.doesNotMatch(text, /Generated \d+ task\(s\)/, 'no full DAG regeneration');
  assert.doesNotMatch(text, /Dispatched fresh-context judge/, 'no judge dispatch');
  assert.doesNotMatch(text, /awaiting_judgment/, 'no judge pause');
}

test('AC1/AC5: sdw-batch resume delegates a failed turbo run via sdw-run resume and re-drives Step 8', () => {
  const { root, specPath } = setupRepo(true);
  try {
    const runId = driveTurboRunToStep8Failure(root, '.sdw/specs/turbo-demo.md');
    const config = queue.loadConfig(root);
    const manifest = queue.createManifest({ specs: [specPath], options: { batchId: 'batch-turbo-failed' }, config });
    manifest.status = 'halted';
    manifest.queue[0].status = 'failed';
    manifest.queue[0].runId = runId;
    manifest.queue[0].error = 'step 8 exploded';
    manifest.queue[0].modeDecision = { mode: 'turbo', basis: 'config-auto', forced: false, acCount: 3, targetFileCount: 1 };
    queue.saveManifest(config, manifest);
    // Step 6 already synced the registry; the failed run must not mask as implemented.
    fs.writeFileSync(path.join(root, '.sdw', 'specs', 'index.specs.md'), [
      '# Specification Index', '',
      '| Prefix | Slug | Title | Status | Source | Spec Date | Validation | Archival Date |',
      '|---|---|---|---|---|---|---|---|',
      '| turbo-demo | turbo-demo | turbo-demo | completed | local | 2026-12-15 | PASS | - |', ''
    ].join('\n'), 'utf8');

    const calls = [];
    const { result, logs } = captureLogs(() => queue.resumeBatch('batch-turbo-failed', {
      root,
      noSync: true,
      _invoke: ({ runId: invokedRunId, resume, turboDecision, runState }) => {
        calls.push({
          runId: invokedRunId, resume,
          decisionMode: turboDecision && turboDecision.mode,
          basis: turboDecision && turboDecision.basis,
          priorMode: runState && runState.mode,
          priorStatus: runState && runState.status
        });
        // Stand in for the spawned `sdw-run resume` CLI (skip-pr keeps the
        // fixture off the network); the batch verb choice is what is proven.
        return sdwRun.cmdResume({ root, runId: invokedRunId, turbo: true, turboAuto: true, skipPr: true });
      }
    }));

    assert.equal(result, 0, 'the resumed turbo run completes the queue item');
    assert.deepEqual(calls, [{
      runId, resume: true, decisionMode: 'turbo', basis: 'config-auto', priorMode: 'turbo', priorStatus: 'failed'
    }], 'failed turbo run delegates via resume with recorded turbo flags, never a fresh run');
    assert.match(logs.join('\n'), /Resuming from step 8\/8/, 're-entry resumes at Step 8, not Step 1');
    assertNoJudgeOrDagLogs(logs);

    const state = assertTurboSkipsKept(root, runId);
    assert.equal(state.steps[3].output.tasks[0].id, 'task-turbo', 'Step 3 output still holds the synthetic task');

    const updated = queue.loadManifest(config, 'batch-turbo-failed');
    assert.equal(updated.queue[0].status, 'completed');
    assert.notEqual(updated.queue[0].status, 'already_implemented', 'failed run is never masked as implemented');
    assert.equal(updated.queue[0].runId, runId);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC2/AC3/AC5: sdw-run run --run-id <existing turbo run> neither regenerates the DAG nor dispatches the judge', () => {
  const { root, specRel } = setupRepo();
  try {
    const runId = driveTurboRunToStep8Failure(root, specRel);
    const { result, logs } = captureLogs(() => sdwRun.cmdRun({
      root, specPath: specRel, runId, turbo: true, turboAuto: true, skipPr: true, segregateTests: false
    }));
    assert.equal(result, 0, 're-entry on the locked turbo run completes');
    assertNoJudgeOrDagLogs(logs);
    assertTurboSkipsKept(root, runId);

    const score = captureLogs(() => sdwRun.cmdScoreSubmit({ root, runId, verdictPath: 'verdict.json' }));
    assert.equal(score.result, 1, 'score submit still refuses the turbo run');
    assert.match(score.logs.join('\n'), /turbo run.*Step 5.*skipped/i, 'dispatch and refusal never co-fire: no judge was dispatched above');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC2/AC3: a corrupted legacy turbo state (Step 3 completed, Step 5 awaiting) is repaired by the lock on re-entry', () => {
  const { root, specRel } = setupRepo();
  try {
    const runId = driveTurboRunToStep8Failure(root, specRel);
    const corrupted = stateManager.loadRunState(root, runId);
    corrupted.steps[3] = {
      ...corrupted.steps[3],
      status: 'completed',
      output: { complexity: { level: 'standard' }, totalTasks: 2, tasks: [{ id: 'task-a' }, { id: 'task-b' }] }
    };
    corrupted.steps[5] = { ...corrupted.steps[5], status: 'awaiting_judgment', output: null };
    corrupted.status = 'failed';
    stateManager.saveRunState(root, corrupted);

    const { result, logs } = captureLogs(() => sdwRun.cmdRun({
      root, specPath: specRel, runId, turbo: true, turboAuto: true, skipPr: true, segregateTests: false
    }));
    assert.equal(result, 0, 're-entry completes under the turbo lock');
    assertNoJudgeOrDagLogs(logs);
    const state = assertTurboSkipsKept(root, runId);
    assert.equal(state.steps[3].output.mode, 'turbo', 'completed Step 3 repaired to skipped-turbo');

    const score = captureLogs(() => sdwRun.cmdScoreSubmit({ root, runId, verdictPath: 'verdict.json' }));
    assert.equal(score.result, 1);
    assert.match(score.logs.join('\n'), /turbo run.*Step 5.*skipped/i);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC4: a failed full-mode run keeps the existing re-delegation (fresh run, recorded runId, never already_implemented)', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-full-failed-'));
  try {
    const specsDir = path.join(root, '.sdw', 'specs');
    fs.mkdirSync(specsDir, { recursive: true });
    const specPath = path.join(specsDir, '00001-alpha.md');
    fs.writeFileSync(specPath, '---\nslug: 00001-alpha\ntitle: "00001-alpha"\n---\n# 00001-alpha\n\nFixture specification.\n\n## Implementation Plan\n\n## Acceptance Criteria\n\n- AC1: The system shall exist.\n', 'utf8');
    fs.writeFileSync(path.join(specsDir, 'index.specs.md'), [
      '# Specification Index', '',
      '| Prefix | Slug | Title | Status | Source | Spec Date | Validation | Archival Date |',
      '|---|---|---|---|---|---|---|---|',
      '| 00001 | 00001-alpha | 00001-alpha | completed | local | 2026-10-21 | PASS | - |', ''
    ].join('\n'), 'utf8');
    const stateDir = path.join(root, '.sdw', 'state');
    fs.mkdirSync(stateDir, { recursive: true });
    fs.writeFileSync(path.join(stateDir, 'run-full-failed.state.json'), JSON.stringify({
      runId: 'run-full-failed', status: 'failed', mode: 'full', specSlug: '00001-alpha', deliveryCommit: null, branch: 'develop'
    }, null, 2), 'utf8');

    const config = queue.loadConfig(root);
    const manifest = queue.createManifest({ specs: [specPath], options: { batchId: 'batch-full-failed' }, config });
    manifest.status = 'halted';
    manifest.queue[0].status = 'failed';
    manifest.queue[0].runId = 'run-full-failed';
    manifest.queue[0].error = 'step 8 exploded';
    queue.saveManifest(config, manifest);

    const calls = [];
    const { result } = captureLogs(() => queue.resumeBatch('batch-full-failed', {
      root,
      noSync: true,
      _invoke: ({ runId, resume }) => {
        calls.push({ runId, resume });
        fs.writeFileSync(path.join(stateDir, 'run-full-failed.state.json'), JSON.stringify({
          runId, status: 'completed', mode: 'full', specSlug: '00001-alpha', deliveryCommit: 'full-done', branch: 'develop'
        }, null, 2), 'utf8');
        return 0;
      }
    }));

    assert.equal(result, 0);
    assert.deepEqual(calls, [{ runId: 'run-full-failed', resume: false }],
      'full-mode failed run keeps the fresh-run re-delegation with its recorded runId');
    const updated = queue.loadManifest(config, 'batch-full-failed');
    assert.equal(updated.queue[0].status, 'completed');
    assert.notEqual(updated.queue[0].status, 'already_implemented');
    assert.equal(updated.queue[0].runId, 'run-full-failed');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
