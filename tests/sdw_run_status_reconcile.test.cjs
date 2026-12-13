'use strict';

// Spec 00101-us-131 (remote work item #131): run state status stays "failed"
// after a successful direct ship and merge, even though all 8 steps completed
// and the score is 10/10. AC1 requires successful redelivery (e.g. the direct
// sdw-ship-pr workaround) to reconcile the terminal run status so status,
// resume guards, and auto-retro reflect the delivered outcome, instead of the
// first Step 8 gate error pinning the run to "failed".

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execSync } = require('child_process');

const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');

const SUPERSEDED_ERROR = 'Step 8 gate failed: ack-prepare forwarding unavailable';
const DELIVERED_STEP8_OUTPUT = {
  shipStatus: 'merged',
  pullRequest: { number: 9, url: 'https://example.invalid/pull/9', state: 'MERGED' },
  merge: { status: 'merged', sha: '8d3b33e0000000000000000000000000000000' }
};

function makeProject(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-run-status-reconcile-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  execSync('git init', { cwd: root, stdio: 'ignore' });
  execSync('git config user.name "SDW Status Reconcile Tester"', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email "status-reconcile@sdw.org"', { cwd: root, stdio: 'ignore' });
  sdwConfig.cmdInit({ root, force: true });
  return root;
}

function captureConsole(fn) {
  const logs = [];
  const errors = [];
  const originalLog = console.log;
  const originalWarn = console.warn;
  const originalError = console.error;
  console.log = (...args) => logs.push(args.join(' '));
  console.warn = (...args) => logs.push(args.join(' '));
  console.error = (...args) => errors.push(args.join(' '));
  try {
    return { code: fn(), logs, errors };
  } finally {
    console.log = originalLog;
    console.warn = originalWarn;
    console.error = originalError;
  }
}

function readRawState(root, runId) {
  return JSON.parse(fs.readFileSync(stateManager.getStateFilePath(root, runId), 'utf8'));
}

// A run state exactly as described in the issue evidence: header status
// "failed", score 10/10, all 8 steps completed, the first Step 8 gate error
// still recorded (and pinned on Step 8), and retro still null.
function writeDeliveredButFailedState(root, runId, slug) {
  const state = stateManager.createRunState({ root, slug, runId, overwrite: true });
  const now = new Date().toISOString();
  state.status = 'failed';
  state.score = 10;
  state.deliveryCommit = DELIVERED_STEP8_OUTPUT.merge.sha;
  state.branch = `feature/${slug}`;
  state.retro = null;
  for (let s = 1; s <= state.totalSteps; s++) {
    state.steps[s].status = 'completed';
    state.steps[s].startedAt = now;
    state.steps[s].completedAt = now;
  }
  state.steps[5].output = { score: 10, passed: true };
  state.steps[8].output = DELIVERED_STEP8_OUTPUT;
  state.steps[8].error = SUPERSEDED_ERROR;
  state.errors = [{ step: 8, timestamp: now, error: SUPERSEDED_ERROR }];
  return stateManager.saveRunState(root, state);
}

function completeStepsBeforeStep8(root, runId) {
  for (let s = 1; s <= 7; s++) {
    stateManager.updateStepState(root, runId, s, 'completed', s === 5 ? { score: 10, passed: true } : {});
  }
}

test('AC1: status reports completed when all steps completed despite superseded Step 8 error', (t) => {
  const root = makeProject(t);
  const runId = 'run-delivered-but-failed';
  writeDeliveredButFailedState(root, runId, 'status-reconcile-fixture');

  const { code, logs } = captureConsole(() => sdwRun.cmdStatus({ root, runId }));
  const output = logs.join('\n');

  assert.equal(code, 0, output);
  assert.match(output, /Status:\s+completed/, 'status derives the delivered outcome from the completed steps');
  assert.doesNotMatch(output, /Status:\s+failed/, 'the superseded Step 8 error must not pin the run to failed');
});

test('CR-001 (round 2): status persists reconciled completed state without bumping mtime or flipping latest run', (t) => {
  const root = makeProject(t);
  const runId = 'run-persisted-reconcile';
  writeDeliveredButFailedState(root, runId, 'status-persist-fixture');
  const newerRunId = 'run-persist-newer-inprogress';
  stateManager.createRunState({ root, slug: 'status-persist-newer-fixture', runId: newerRunId, overwrite: true });
  const stateFile = stateManager.getStateFilePath(root, runId);
  const backdated = new Date(Date.now() - 60 * 60 * 1000);
  fs.utimesSync(stateFile, backdated, backdated);
  fs.utimesSync(stateManager.getStateFilePath(root, newerRunId), new Date(), new Date());
  assert.equal(stateManager.findLatestRunState(root).runId, newerRunId, 'precondition: newer run is latest');
  const mtimeBefore = fs.statSync(stateFile).mtimeMs;

  const { code, logs } = captureConsole(() => sdwRun.cmdStatus({ root, runId }));
  const output = logs.join('\n');

  assert.equal(code, 0, output);
  assert.match(output, /Status:\s+completed/, 'the displayed view reconciles to the delivered outcome');
  assert.equal(fs.statSync(stateFile).mtimeMs, mtimeBefore, 'persisting the reconcile must restore the previous mtime');
  assert.equal(
    stateManager.findLatestRunState(root).runId,
    newerRunId,
    'inspecting the older run must not make it the latest/resume target'
  );
  const persisted = readRawState(root, runId);
  assert.equal(persisted.status, 'completed', 'the reconciled terminal state is persisted so the run stops reporting failed');
  assert.ok(!persisted.steps[8].error, 'the superseded Step 8 step error is cleared on disk');
  assert.ok(
    !(persisted.errors || []).some((entry) => entry.error === SUPERSEDED_ERROR),
    'the superseded Step 8 recorded error is cleared on disk'
  );
  assert.equal(typeof persisted.retroCommand, 'string', 'the reconciled retroCommand is persisted with the terminal state');
});

test('AC1: status --json reports reconciled completed status', (t) => {
  const root = makeProject(t);
  const runId = 'run-json-reconcile';
  writeDeliveredButFailedState(root, runId, 'status-json-fixture');

  const { code, logs } = captureConsole(() => sdwRun.cmdStatus({ root, runId, json: true }));

  assert.equal(code, 0, logs.join('\n'));
  const reported = JSON.parse(logs.join('\n'));
  assert.equal(reported.status, 'completed', 'JSON status output reconciles like the human-readable report');
});

test('AC1: marking Step 8 completed after a recorded Step 8 error clears failed terminal status', (t) => {
  const root = makeProject(t);
  const runId = 'run-redelivered-step8';
  stateManager.createRunState({ root, slug: 'status-redelivery-fixture', runId, overwrite: true });
  completeStepsBeforeStep8(root, runId);

  // First Step 8 attempt fails its gate (the recorded error from the issue).
  stateManager.recordError(root, runId, 8, SUPERSEDED_ERROR);
  assert.equal(readRawState(root, runId).status, 'failed');

  // Successful redelivery: Step 8 completes with the delivery facts.
  stateManager.updateStepState(root, runId, 8, 'completed', DELIVERED_STEP8_OUTPUT);

  const persisted = readRawState(root, runId);
  assert.equal(persisted.steps[8].status, 'completed');
  assert.equal(persisted.status, 'completed', 'successful redelivery reconciles the terminal status');
  assert.ok(
    !(persisted.errors || []).some((entry) => entry.error === SUPERSEDED_ERROR),
    'the superseded Step 8 error is cleared after redelivery'
  );
});

test('AC1: reconciled completed run carries retroCommand in the displayed view (advisory, CR-004)', (t) => {
  const root = makeProject(t);
  const runId = 'run-retro-reconcile';
  writeDeliveredButFailedState(root, runId, 'status-retro-fixture');

  const { code, logs } = captureConsole(() => sdwRun.cmdStatus({ root, runId, json: true }));

  assert.equal(code, 0, logs.join('\n'));
  const reported = JSON.parse(logs.join('\n'));
  assert.equal(reported.status, 'completed');
  assert.equal(typeof reported.retroCommand, 'string', 'the displayed view carries the retro command like normal completion');
  assert.ok(reported.retroCommand.includes(`run --run-id ${runId}`), 'retroCommand names this run');
});

test('AC1: status stays failed when Step 8 genuinely failed (not all steps completed)', (t) => {
  const root = makeProject(t);
  const runId = 'run-genuinely-failed';
  stateManager.createRunState({ root, slug: 'status-genuine-failure-fixture', runId, overwrite: true });
  completeStepsBeforeStep8(root, runId);
  stateManager.recordError(root, runId, 8, SUPERSEDED_ERROR);

  const { code, logs } = captureConsole(() => sdwRun.cmdStatus({ root, runId }));
  const output = logs.join('\n');

  assert.equal(code, 0, output);
  assert.match(output, /Status:\s+failed/, 'a run whose Step 8 never completed stays failed');
  const persisted = readRawState(root, runId);
  assert.equal(persisted.status, 'failed');
  assert.ok(
    (persisted.errors || []).some((entry) => entry.error === SUPERSEDED_ERROR),
    'a genuine failure keeps its recorded error'
  );
});

test('CR-001: reconciling to completed clears stale blockedGate (display and writer path)', (t) => {
  const root = makeProject(t);
  const runId = 'run-blocked-gate-reconcile';
  const state = writeDeliveredButFailedState(root, runId, 'status-blocked-gate-fixture');
  state.blockedGate = { gate: 'convergence', step: 8, detail: 'ship failed', at: new Date().toISOString() };
  stateManager.saveRunState(root, state);

  const { code, logs } = captureConsole(() => sdwRun.cmdStatus({ root, runId, json: true }));
  assert.equal(code, 0, logs.join('\n'));
  const reported = JSON.parse(logs.join('\n'));
  assert.equal(reported.status, 'completed');
  assert.equal(reported.blockedGate, undefined, 'a completed run must not keep reporting a blocking gate');

  // Writer path: redelivering Step 8 persists the cleared gate.
  const runId2 = 'run-blocked-gate-writer';
  stateManager.createRunState({ root, slug: 'status-blocked-gate-writer-fixture', runId: runId2, overwrite: true });
  completeStepsBeforeStep8(root, runId2);
  stateManager.recordError(root, runId2, 8, SUPERSEDED_ERROR);
  const blocked = readRawState(root, runId2);
  blocked.blockedGate = { gate: 'convergence', step: 8, detail: 'ship failed', at: new Date().toISOString() };
  stateManager.saveRunState(root, blocked);
  stateManager.updateStepState(root, runId2, 8, 'completed', DELIVERED_STEP8_OUTPUT);
  const persisted = readRawState(root, runId2);
  assert.equal(persisted.status, 'completed');
  assert.equal(persisted.blockedGate, undefined, 'redelivery completion clears the stale blockedGate on disk');
});

test('CR-002: status on an older delivered run does not flip findLatestRunState / resume target', (t) => {
  const root = makeProject(t);
  const olderRunId = 'run-older-delivered-direct';
  const newerRunId = 'run-newer-inprogress';
  writeDeliveredButFailedState(root, olderRunId, 'status-older-fixture');
  stateManager.createRunState({ root, slug: 'status-newer-fixture', runId: newerRunId, overwrite: true });

  const olderFile = stateManager.getStateFilePath(root, olderRunId);
  const backdated = new Date(Date.now() - 60 * 60 * 1000);
  fs.utimesSync(olderFile, backdated, backdated);
  // Ensure the newer run is strictly the most recently modified file.
  const newerFile = stateManager.getStateFilePath(root, newerRunId);
  fs.utimesSync(newerFile, new Date(), new Date());

  assert.equal(stateManager.findLatestRunState(root).runId, newerRunId, 'precondition: newer run is latest');

  const { code } = captureConsole(() => sdwRun.cmdStatus({ root, runId: olderRunId }));
  assert.equal(code, 0);
  assert.equal(
    stateManager.findLatestRunState(root).runId,
    newerRunId,
    'inspecting the older run must not make it the resume target'
  );
});

test('CR-003: completing a step clears its superseded recorded error but preserves warnings', (t) => {
  const root = makeProject(t);
  const runId = 'run-superseded-step3-error';
  stateManager.createRunState({ root, slug: 'status-step3-error-fixture', runId, overwrite: true });
  stateManager.recordError(root, runId, 3, 'step 3 blew up');
  stateManager.recordWarning(root, runId, 3, 'step 3 warning history');

  stateManager.updateStepState(root, runId, 3, 'completed', {});

  const persisted = readRawState(root, runId);
  assert.equal(persisted.steps[3].status, 'completed');
  assert.ok(!persisted.steps[3].error, 'the completed step record loses its superseded error');
  assert.ok(
    !(persisted.errors || []).some((entry) => !entry.warning && entry.step === 3),
    'the superseded non-warning recorded error is cleared for the completed step'
  );
  assert.ok(
    (persisted.errors || []).some((entry) => entry.warning && entry.step === 3),
    'warning entries are history and are preserved'
  );
});

test('CR-002 (round 2): non-superseded error on a completed step stays visible in status (human and JSON)', (t) => {
  const root = makeProject(t);
  const runId = 'run-non-superseded-push-error';
  const state = writeDeliveredButFailedState(root, runId, 'status-push-error-fixture');
  const now = new Date().toISOString();
  state.errors = [
    { step: 8, timestamp: now, error: SUPERSEDED_ERROR },
    { step: 8, timestamp: now, error: 'git push failed: remote rejected' },
    { step: 8, timestamp: now, error: 'step 8 warning history', warning: true }
  ];
  stateManager.saveRunState(root, state);

  const human = captureConsole(() => sdwRun.cmdStatus({ root, runId }));
  const humanOutput = human.logs.join('\n');
  assert.equal(human.code, 0, humanOutput);
  assert.match(humanOutput, /Status:\s+completed/);
  assert.match(humanOutput, /Recorded Errors:/, 'a non-superseded error on a completed step must be reported');
  assert.match(humanOutput, /git push failed: remote rejected/, 'the push failure stays visible in human status');
  assert.doesNotMatch(humanOutput, new RegExp(SUPERSEDED_ERROR.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), 'the superseded gate error is cleared');

  const json = captureConsole(() => sdwRun.cmdStatus({ root, runId, json: true }));
  assert.equal(json.code, 0, json.logs.join('\n'));
  const reported = JSON.parse(json.logs.join('\n'));
  assert.equal(reported.status, 'completed');
  assert.ok(
    (reported.errors || []).some((entry) => entry.error === 'git push failed: remote rejected'),
    'the push failure stays visible in JSON status'
  );
  assert.ok(
    !(reported.errors || []).some((entry) => entry.error === SUPERSEDED_ERROR),
    'the superseded gate error is cleared from JSON status'
  );
  assert.ok(
    (reported.errors || []).some((entry) => entry.warning && entry.error === 'step 8 warning history'),
    'warning entries are preserved'
  );
  const persisted = readRawState(root, runId);
  assert.equal(persisted.status, 'completed');
  assert.ok(
    (persisted.errors || []).some((entry) => entry.error === 'git push failed: remote rejected'),
    'the push failure is preserved on disk after reconcile'
  );
});

test('CR-002 (round 2): completing Step 8 preserves a non-superseded error recorded for Step 8', (t) => {
  const root = makeProject(t);
  const runId = 'run-push-error-writer';
  stateManager.createRunState({ root, slug: 'status-push-error-writer-fixture', runId, overwrite: true });
  completeStepsBeforeStep8(root, runId);
  stateManager.recordError(root, runId, 8, SUPERSEDED_ERROR);
  const withPush = readRawState(root, runId);
  withPush.errors.push({ step: 8, timestamp: new Date().toISOString(), error: 'git push failed: remote rejected' });
  stateManager.saveRunState(root, withPush);

  stateManager.updateStepState(root, runId, 8, 'completed', DELIVERED_STEP8_OUTPUT);

  const persisted = readRawState(root, runId);
  assert.equal(persisted.status, 'completed');
  assert.ok(!persisted.steps[8].error, 'the superseded Step 8 step error is cleared');
  assert.ok(
    !(persisted.errors || []).some((entry) => entry.error === SUPERSEDED_ERROR),
    'the superseded gate error is cleared by the writer path'
  );
  assert.ok(
    (persisted.errors || []).some((entry) => entry.error === 'git push failed: remote rejected'),
    'a non-superseded error attached to the completed step is preserved by the writer path'
  );
});

test('CR-001 (round 3): status displays reconciled state when the state file is read-only', (t) => {
  const root = makeProject(t);
  const runId = 'run-readonly-status';
  writeDeliveredButFailedState(root, runId, 'status-readonly-fixture');
  const stateFile = stateManager.getStateFilePath(root, runId);
  fs.chmodSync(stateFile, 0o444);
  t.after(() => {
    try { fs.chmodSync(stateFile, 0o644); } catch (e) {}
  });

  let result;
  try {
    result = captureConsole(() => sdwRun.cmdStatus({ root, runId }));
  } finally {
    fs.chmodSync(stateFile, 0o644);
  }
  const output = result.logs.join('\n');

  assert.equal(result.code, 0, output);
  assert.match(output, /Status:\s+completed/, 'status displays the in-memory reconciled state despite the failed persist');
  assert.match(output, /reconciled state not persisted/, 'the persist failure is warned, not thrown as a stack trace');
});

test('CR-002 (round 3): completion clears every tagged recordError attempt but preserves an untagged push error', (t) => {
  const root = makeProject(t);
  const runId = 'run-multi-attempt-step8';
  const secondAttempt = 'Step 8 build verification failed: compile error';
  stateManager.createRunState({ root, slug: 'status-multi-attempt-fixture', runId, overwrite: true });
  completeStepsBeforeStep8(root, runId);

  stateManager.recordError(root, runId, 8, SUPERSEDED_ERROR);
  stateManager.recordError(root, runId, 8, secondAttempt);
  // Untagged entry (e.g. a git push failure appended outside recordError)
  // is not a step failure and must survive completion.
  const withPush = readRawState(root, runId);
  withPush.errors.push({ step: 8, timestamp: new Date().toISOString(), error: 'git push failed: remote rejected' });
  stateManager.saveRunState(root, withPush);

  stateManager.updateStepState(root, runId, 8, 'completed', DELIVERED_STEP8_OUTPUT);

  const persisted = readRawState(root, runId);
  assert.equal(persisted.steps[8].status, 'completed');
  assert.equal(persisted.status, 'completed');
  assert.ok(!persisted.steps[8].error, 'the completed Step 8 record loses its pinned error');
  assert.ok(
    !(persisted.errors || []).some((entry) => entry.error === SUPERSEDED_ERROR),
    'the first tagged attempt error is cleared on completion'
  );
  assert.ok(
    !(persisted.errors || []).some((entry) => entry.error === secondAttempt),
    'the second tagged attempt error is cleared on completion'
  );
  assert.ok(
    (persisted.errors || []).some((entry) => entry.error === 'git push failed: remote rejected' && !entry.stepFailure),
    'the untagged non-superseded push error survives completion'
  );

  const json = captureConsole(() => sdwRun.cmdStatus({ root, runId, json: true }));
  assert.equal(json.code, 0, json.logs.join('\n'));
  const reported = JSON.parse(json.logs.join('\n'));
  assert.equal(reported.status, 'completed');
  assert.ok(
    !(reported.errors || []).some((entry) => entry.error === SUPERSEDED_ERROR || entry.error === secondAttempt),
    'status clears all tagged attempts from the displayed view'
  );
  assert.ok(
    (reported.errors || []).some((entry) => entry.error === 'git push failed: remote rejected'),
    'status still shows the untagged push error'
  );
});
