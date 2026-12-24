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
const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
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
  if (typeof process.getuid === 'function' && process.getuid() === 0) {
    t.skip('chmod-based persist failure cannot be triggered when running as root');
    return;
  }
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

test('CR-001 (round 4): status supersedes untagged sdw-ship-pr Step 8 failure on merge.ok but preserves push advisory', (t) => {
  const root = makeProject(t);
  const runId = 'run-ship-pr-untagged-step8';
  const shipGateError = '[sdw-ship-pr] pre-PR gate failed: ack-prepare forwarding unavailable';
  const pushError = 'git push failed: remote rejected';
  const state = writeDeliveredButFailedState(root, runId, 'status-ship-pr-untagged-fixture');
  // Exactly as the sdw-ship-pr success path leaves disk: steps[8] overwritten
  // fresh (no pinned error), merge.ok recorded, pre-tag failure entry untagged.
  delete state.steps[8].error;
  state.steps[8].output = {
    ...DELIVERED_STEP8_OUTPUT,
    merge: { ok: true, status: 'merged', sha: DELIVERED_STEP8_OUTPUT.merge.sha }
  };
  const now = new Date().toISOString();
  state.errors = [
    { step: 8, timestamp: now, error: shipGateError },
    { step: 8, timestamp: now, error: pushError },
    { step: 8, timestamp: now, error: 'step 8 warning history', warning: true }
  ];
  stateManager.saveRunState(root, state);

  const human = captureConsole(() => sdwRun.cmdStatus({ root, runId }));
  const humanOutput = human.logs.join('\n');
  assert.equal(human.code, 0, humanOutput);
  assert.match(humanOutput, /Status:\s+completed/);
  assert.ok(!humanOutput.includes(shipGateError), 'the stale sdw-ship-pr gate error is superseded on merge.ok');
  assert.ok(humanOutput.includes(pushError), 'the untagged git push advisory stays visible');

  const json = captureConsole(() => sdwRun.cmdStatus({ root, runId, json: true }));
  assert.equal(json.code, 0, json.logs.join('\n'));
  const reported = JSON.parse(json.logs.join('\n'));
  assert.equal(reported.status, 'completed');
  assert.ok(!(reported.errors || []).some((entry) => entry.error === shipGateError), 'JSON status clears the ship gate error');
  assert.ok((reported.errors || []).some((entry) => entry.error === pushError), 'JSON status keeps the push advisory');
  assert.ok((reported.errors || []).some((entry) => entry.warning), 'warning history is preserved');

  const persisted = readRawState(root, runId);
  assert.equal(persisted.status, 'completed');
  assert.ok(!(persisted.errors || []).some((entry) => entry.error === shipGateError), 'the ship gate error is cleared on disk');
  assert.ok((persisted.errors || []).some((entry) => entry.error === pushError), 'the push advisory is preserved on disk');
});

test('CR-002 (round 4): status persist preserves updatedAt and mtime so older delivered run stays out of second-pass base', (t) => {
  const root = makeProject(t);
  const slug = 'shared-delivery-fixture';
  const olderRunId = 'run-A-firstpass';
  const newerRunId = 'run-B-secondpass';
  const olderUpdatedAt = '2026-01-01T00:00:00.000Z';
  const newerUpdatedAt = '2026-06-01T00:00:00.000Z';

  const writeRaw = (runId, mutate) => {
    const file = stateManager.getStateFilePath(root, runId);
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    mutate(raw);
    fs.writeFileSync(file, JSON.stringify(raw, null, 2) + '\n', 'utf8');
    return file;
  };
  const priorDeliveryByUpdatedAt = () => [olderRunId, newerRunId]
    .map((id) => readRawState(root, id))
    .filter((run) => run.status === 'completed' && run.deliveryCommit)
    .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))[0].deliveryCommit;

  writeDeliveredButFailedState(root, olderRunId, slug);
  const olderFile = writeRaw(olderRunId, (raw) => {
    raw.status = 'completed';
    raw.deliveryCommit = 'aaaa111';
    raw.updatedAt = olderUpdatedAt;
    delete raw.retroCommand;
    delete raw.steps[8].error;
    raw.errors = [];
  });
  writeDeliveredButFailedState(root, newerRunId, slug);
  writeRaw(newerRunId, (raw) => {
    raw.status = 'completed';
    raw.deliveryCommit = 'bbbb222';
    raw.updatedAt = newerUpdatedAt;
    raw.retroCommand = `node skills/sdw-run/scripts/sdw_run.cjs run --run-id ${newerRunId}`;
    delete raw.steps[8].error;
    raw.errors = [];
  });

  const backdated = new Date(Date.now() - 60 * 60 * 1000);
  fs.utimesSync(olderFile, backdated, backdated);
  const mtimeBefore = fs.statSync(olderFile).mtimeMs;
  assert.equal(priorDeliveryByUpdatedAt(), 'bbbb222', 'precondition: newer delivered run is the second-pass base');

  const { code, logs } = captureConsole(() => sdwRun.cmdStatus({ root, runId: olderRunId }));
  assert.equal(code, 0, logs.join('\n'));

  const persisted = readRawState(root, olderRunId);
  assert.equal(typeof persisted.retroCommand, 'string', 'precondition for the bug: reconcile persisted (retroCommand added) even though already completed');
  assert.equal(persisted.updatedAt, olderUpdatedAt, 'inspecting must not bump updatedAt');
  assert.equal(fs.statSync(olderFile).mtimeMs, mtimeBefore, 'inspecting must not bump file mtime');
  assert.equal(priorDeliveryByUpdatedAt(), 'bbbb222', 'inspecting the older run must not flip the second-pass base');
});

test('CR-001 (round 5): failed ship attempt after Step 8 completes downgrades status and survives cmdStatus', async (t) => {
  const root = makeProject(t);
  const runId = 'run-post-completion-ship-failure';
  stateManager.createRunState({ root, slug: 'status-post-completion-ship-fixture', runId, overwrite: true });
  completeStepsBeforeStep8(root, runId);
  stateManager.updateStepState(root, runId, 8, 'completed', {
    shipStatus: 'review_pending',
    pullRequest: { number: 9, url: 'https://example.invalid/pull/9', state: 'OPEN' }
  });
  let persisted = readRawState(root, runId);
  assert.equal(persisted.status, 'completed', 'precondition: run completed through Step 8');
  assert.equal(persisted.steps[8].status, 'completed');

  const config = {
    scmProvider: 'none',
    baseBranch: 'master',
    pushDelivery: false,
    scmCodeReviewEnabled: false,
    requiredBuild: false,
    runAllTests: false,
    securityChecksEnabled: false,
    prePrCommand: 'node -e "process.exit(1)"'
  };
  await assert.rejects(
    async () => {
      await sdwShipPr.runShipPr({ projectRoot: root, config, head: 'develop', base: 'master', runId });
    },
    /prePrCommand failed/
  );

  persisted = readRawState(root, runId);
  assert.equal(persisted.status, 'failed', 'the later failed ship attempt downgrades the run status');
  assert.equal(persisted.steps[8].status, 'failed', 'the later failed ship attempt downgrades Step 8');
  assert.equal(persisted.steps[8].output.shipStatus, 'review_pending', 'the prior Step 8 output is preserved');
  const tagged = (persisted.errors || []).filter((entry) => entry.step === 8 && entry.stepFailure);
  assert.equal(tagged.length, 1, 'exactly one tagged Step 8 failure is recorded');
  const taggedError = tagged[0].error;
  assert.match(taggedError, /prePrCommand failed/);
  assert.equal(persisted.steps[8].error, taggedError, 'the Step 8 record carries the failed attempt error');

  const human = captureConsole(() => sdwRun.cmdStatus({ root, runId }));
  const humanOutput = human.logs.join('\n');
  assert.equal(human.code, 0, humanOutput);
  assert.match(humanOutput, /Status:\s+failed/, 'cmdStatus must not reconcile the post-completion failure back to completed');
  assert.match(humanOutput, /\[Step 8\].*: failed/, 'cmdStatus shows Step 8 as failed');
  assert.match(humanOutput, /Recorded Errors:/, 'cmdStatus reports the recorded failure');
  assert.ok(humanOutput.includes(taggedError), 'the tagged post-completion failure stays visible in human status');

  const json = captureConsole(() => sdwRun.cmdStatus({ root, runId, json: true }));
  assert.equal(json.code, 0, json.logs.join('\n'));
  const reported = JSON.parse(json.logs.join('\n'));
  assert.equal(reported.status, 'failed', 'JSON status stays failed after the later ship failure');
  assert.ok(
    (reported.errors || []).some((entry) => entry.step === 8 && entry.stepFailure && entry.error === taggedError),
    'the tagged failure survives JSON status'
  );

  persisted = readRawState(root, runId);
  assert.equal(persisted.status, 'failed', 'cmdStatus must not persist a reconciled completed status');
  assert.ok(
    (persisted.errors || []).some((entry) => entry.step === 8 && entry.stepFailure && entry.error === taggedError),
    'the tagged failure survives cmdStatus on disk'
  );
});

test('CR-001 (round 5): only step failures recorded at or before completedAt are superseded (reconcile and writer paths)', (t) => {
  const root = makeProject(t);

  // Reconcile path (cmdStatus): a tagged entry timestamped after the step
  // completedAt belongs to a later attempt and must survive, while an
  // earlier tagged attempt is superseded by the completion.
  const runId = 'run-timestamp-guard-reconcile';
  const state = writeDeliveredButFailedState(root, runId, 'status-timestamp-guard-fixture');
  state.steps[8].completedAt = '2026-01-01T00:00:00.000Z';
  state.errors = [
    { step: 8, timestamp: '2025-12-31T00:00:00.000Z', error: SUPERSEDED_ERROR, stepFailure: true },
    { step: 8, timestamp: '2026-01-02T00:00:00.000Z', error: 'post-completion ship failure', stepFailure: true }
  ];
  stateManager.saveRunState(root, state);

  const reconciled = stateManager.reconcileCompletedState(stateManager.loadRunState(root, runId));
  assert.equal(reconciled, true);
  // reconcileCompletedState mutates the loaded copy; persist via cmdStatus below.
  const json = captureConsole(() => sdwRun.cmdStatus({ root, runId, json: true }));
  assert.equal(json.code, 0, json.logs.join('\n'));
  const reported = JSON.parse(json.logs.join('\n'));
  assert.ok(
    !(reported.errors || []).some((entry) => entry.error === SUPERSEDED_ERROR),
    'the pre-completion tagged attempt is superseded'
  );
  assert.ok(
    (reported.errors || []).some((entry) => entry.error === 'post-completion ship failure' && entry.stepFailure),
    'the post-completion tagged attempt survives cmdStatus reconcile'
  );
  let persisted = readRawState(root, runId);
  assert.ok(
    (persisted.errors || []).some((entry) => entry.error === 'post-completion ship failure'),
    'the post-completion tagged attempt survives on disk'
  );

  // Writer path (updateStepState): completing a step supersedes tagged
  // attempts recorded before the new completedAt, but not a tagged entry
  // timestamped after it.
  const runId2 = 'run-timestamp-guard-writer';
  stateManager.createRunState({ root, slug: 'status-timestamp-guard-writer-fixture', runId: runId2, overwrite: true });
  completeStepsBeforeStep8(root, runId2);
  stateManager.recordError(root, runId2, 8, SUPERSEDED_ERROR);
  const withLater = readRawState(root, runId2);
  const laterTimestamp = new Date(Date.now() + 60 * 1000).toISOString();
  withLater.errors.push({ step: 8, timestamp: laterTimestamp, error: 'post-completion ship failure', stepFailure: true });
  stateManager.saveRunState(root, withLater);

  stateManager.updateStepState(root, runId2, 8, 'completed', DELIVERED_STEP8_OUTPUT);

  persisted = readRawState(root, runId2);
  assert.equal(persisted.steps[8].status, 'completed');
  assert.ok(
    !(persisted.errors || []).some((entry) => entry.error === SUPERSEDED_ERROR),
    'the earlier tagged attempt is superseded by the writer path'
  );
  assert.ok(
    (persisted.errors || []).some((entry) => entry.error === 'post-completion ship failure' && entry.stepFailure),
    'the later tagged attempt survives the writer path'
  );
});

test('CR-001 (round 6): ship-pr Step 8 rewrite without completedAt still supersedes tagged failure at or before its timestamp', (t) => {
  const root = makeProject(t);
  const runId = 'run-shippr-timestamp-fallback';
  stateManager.createRunState({ root, slug: 'status-shippr-timestamp-fallback-fixture', runId, overwrite: true });
  completeStepsBeforeStep8(root, runId);

  // Rewrite steps[8] exactly as the sdw-ship-pr success path did before
  // round 6: status completed, timestamp set, no completedAt, and no
  // merge.ok ( PR left review_pending, so errors were not cleared there).
  const state = readRawState(root, runId);
  const shipTimestamp = '2026-01-01T00:00:00.000Z';
  state.steps[8] = {
    step: 8,
    name: 'pr_preparation',
    status: 'completed',
    timestamp: shipTimestamp,
    artifact: null,
    output: {
      pullRequest: { number: 9, url: 'https://example.invalid/pull/9', state: 'OPEN' },
      shipStatus: 'review_pending',
      merge: null
    }
  };
  state.status = 'failed';
  state.errors = [
    { step: 8, timestamp: '2025-12-31T00:00:00.000Z', error: '[sdw-ship-pr] pre-PR gate failed: ack-prepare forwarding unavailable', stepFailure: true },
    { step: 8, timestamp: '2026-01-02T00:00:00.000Z', error: 'post-completion ship failure', stepFailure: true }
  ];
  stateManager.saveRunState(root, state);
  assert.equal(readRawState(root, runId).steps[8].completedAt, undefined, 'precondition: ship-pr rewrite carries no completedAt');

  const json = captureConsole(() => sdwRun.cmdStatus({ root, runId, json: true }));
  assert.equal(json.code, 0, json.logs.join('\n'));
  const reported = JSON.parse(json.logs.join('\n'));
  assert.equal(reported.status, 'completed', 'cmdStatus reconciles via the step timestamp fallback');
  assert.ok(
    !(reported.errors || []).some((entry) => entry.error.includes('pre-PR gate failed')),
    'the pre-ship tagged attempt is superseded by the timestamp fallback'
  );
  assert.ok(
    (reported.errors || []).some((entry) => entry.error === 'post-completion ship failure' && entry.stepFailure),
    'the tagged attempt timestamped after the ship timestamp survives'
  );

  const persisted = readRawState(root, runId);
  assert.equal(persisted.steps[8].completedAt, undefined, 'the fallback does not invent a completedAt on disk');
  assert.ok(
    !(persisted.errors || []).some((entry) => entry.error.includes('pre-PR gate failed')),
    'the superseded entry is cleared on disk'
  );
});

test('CR-002 (round 6): distinct updateStepState error attempts are tagged and all cleared on completion, untagged advisory survives', (t) => {
  const root = makeProject(t);
  const runId = 'run-updatestepstate-attempts';
  stateManager.createRunState({ root, slug: 'status-updatestepstate-attempts-fixture', runId, overwrite: true });
  for (let s = 1; s <= 4; s++) {
    stateManager.updateStepState(root, runId, s, 'completed', {});
  }

  stateManager.updateStepState(root, runId, 5, 'in_progress');
  stateManager.updateStepState(root, runId, 5, 'reimplementation_needed', {}, 'judge attempt one failed');
  stateManager.updateStepState(root, runId, 5, 'reimplementation_needed', {}, 'judge attempt two failed');

  let persisted = readRawState(root, runId);
  const attempts = (persisted.errors || []).filter((entry) => entry.step === 5);
  assert.equal(attempts.length, 2, 'both distinct failed attempts are recorded');
  assert.ok(
    attempts.every((entry) => entry.stepFailure === true),
    'updateStepState tags error-parameter attempts like recordError does'
  );

  // Untagged advisory recorded outside either step-failure writer.
  const withAdvisory = readRawState(root, runId);
  withAdvisory.errors.push({ step: 8, timestamp: new Date().toISOString(), error: 'git push failed: network unreachable' });
  stateManager.saveRunState(root, withAdvisory);

  stateManager.updateStepState(root, runId, 5, 'completed', { score: 10, passed: true });

  persisted = readRawState(root, runId);
  assert.equal(persisted.steps[5].status, 'completed');
  assert.ok(
    !(persisted.errors || []).some((entry) => entry.error === 'judge attempt one failed'),
    'the earlier distinct attempt is cleared on completion'
  );
  assert.ok(
    !(persisted.errors || []).some((entry) => entry.error === 'judge attempt two failed'),
    'the latest attempt is cleared on completion'
  );
  assert.ok(
    (persisted.errors || []).some((entry) => entry.step === 8 && String(entry.error).startsWith('git push failed:')),
    'the untagged git push advisory survives step completion'
  );

  for (let s = 6; s <= 8; s++) {
    stateManager.updateStepState(root, runId, s, 'completed', {});
  }
  const json = captureConsole(() => sdwRun.cmdStatus({ root, runId, json: true }));
  assert.equal(json.code, 0, json.logs.join('\n'));
  const reported = JSON.parse(json.logs.join('\n'));
  assert.equal(reported.status, 'completed');
  assert.ok(
    (reported.errors || []).some((entry) => entry.step === 8 && String(entry.error).startsWith('git push failed:')),
    'the untagged git push advisory still survives reconcile on a completed run'
  );
  assert.ok(
    !(reported.errors || []).some((entry) => entry.error === 'judge attempt one failed' || entry.error === 'judge attempt two failed'),
    'no stale judge attempt is reported on the completed run'
  );
});

test('CR-001 (round 7): successful review_pending re-ship refreshes Step 8 completedAt and supersedes intervening tagged failure; a later failure survives', async (t) => {
  const root = makeProject(t);
  const runId = 'run-reship-completedat-refresh';
  stateManager.createRunState({ root, slug: 'status-reship-fixture', runId, overwrite: true });
  completeStepsBeforeStep8(root, runId);
  stateManager.updateStepState(root, runId, 8, 'completed', {
    shipStatus: 'review_pending',
    pullRequest: { number: 9, url: 'https://example.invalid/pull/9', state: 'OPEN' }
  });

  // T1: backdate the Step 8 completion so the wall-clock stamps of the
  // attempts below (T2/T3/T4) land strictly after it.
  const t1 = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
  const initial = readRawState(root, runId);
  initial.steps[8].completedAt = t1;
  initial.steps[8].timestamp = t1;
  initial.score = 10;
  stateManager.saveRunState(root, initial);
  assert.equal(readRawState(root, runId).steps[8].completedAt, t1, 'precondition: Step 8 completedAt is T1');

  const failingConfig = {
    scmProvider: 'none',
    baseBranch: 'master',
    pushDelivery: false,
    scmCodeReviewEnabled: false,
    requiredBuild: false,
    runAllTests: false,
    securityChecksEnabled: false,
    prePrCommand: 'node -e "process.exit(1)"'
  };

  // T2: a failed ship attempt after Step 8 completed (tagged stepFailure).
  await assert.rejects(
    async () => {
      await sdwShipPr.runShipPr({ projectRoot: root, config: failingConfig, head: 'develop', base: 'master', runId });
    },
    /prePrCommand failed/
  );
  let persisted = readRawState(root, runId);
  assert.equal(persisted.status, 'failed', 'the T2 failure downgrades the run');
  assert.equal(persisted.steps[8].status, 'failed', 'the T2 failure downgrades Step 8');
  assert.equal(persisted.steps[8].completedAt, t1, 'precondition: the failure path preserves the T1 completedAt');
  const t2Entry = (persisted.errors || []).find((entry) => entry.step === 8 && entry.stepFailure);
  assert.ok(t2Entry, 'the T2 failure is recorded as a tagged step failure');
  const t2 = t2Entry.timestamp;
  const t2Error = t2Entry.error;
  assert.ok(t2 > t1, 'precondition: T2 is after T1');

  // T3: a successful review_pending re-ship. Wait for the next millisecond
  // so the ship stamp is strictly after T2.
  while (Date.now() <= Date.parse(t2)) {}
  const fakeExecutor = (cmd) => {
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh pr list')) {
      return JSON.stringify([{ number: 9, url: 'https://example.invalid/pull/9', headRefName: 'develop', baseRefName: 'master' }]);
    }
    if (cmd.includes('pr checks')) {
      return JSON.stringify([{ name: 'review', state: 'pending', bucket: 'pending' }]);
    }
    if (cmd.includes('reviewThreads')) {
      return JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes: [] } } } } });
    }
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    return '';
  };
  const shipConfig = {
    scmProvider: 'github',
    baseBranch: 'master',
    pushDelivery: false,
    scmCodeReviewEnabled: true,
    requiredBuild: false,
    runAllTests: false,
    securityChecksEnabled: false
  };
  const report = await sdwShipPr.runShipPr({
    projectRoot: root,
    config: shipConfig,
    head: 'develop',
    base: 'master',
    runId,
    maxIterations: 1,
    pollIntervalMs: 0
  }, fakeExecutor);
  assert.equal(report.shipStatus, 'review_pending', 'the re-ship succeeds as review_pending');

  persisted = readRawState(root, runId);
  assert.equal(persisted.steps[8].status, 'completed', 'the re-ship completes Step 8 again');
  assert.ok(persisted.steps[8].completedAt > t2, 'the successful re-ship refreshes completedAt beyond the T2 failure instead of preserving T1');
  assert.ok(
    (persisted.errors || []).some((entry) => entry.step === 8 && entry.stepFailure && entry.error === t2Error),
    'precondition: review_pending success (no merge.ok) leaves the T2 entry on disk for reconcile to supersede'
  );
  const t3 = persisted.steps[8].completedAt;

  const json = captureConsole(() => sdwRun.cmdStatus({ root, runId, json: true }));
  assert.equal(json.code, 0, json.logs.join('\n'));
  const reported = JSON.parse(json.logs.join('\n'));
  assert.equal(reported.status, 'completed', 'cmdStatus reconciles the re-shipped run to completed');
  assert.ok(
    !(reported.errors || []).some((entry) => entry.error === t2Error),
    'reconcile supersedes the T2 entry because it is at or before the refreshed completedAt (T3)'
  );
  persisted = readRawState(root, runId);
  assert.equal(persisted.status, 'completed', 'the reconciled completed status is persisted');
  assert.ok(
    !(persisted.errors || []).some((entry) => entry.error === t2Error),
    'the superseded T2 entry is cleared on disk'
  );
  assert.equal(persisted.steps[8].completedAt, t3, 'reconcile does not rewrite the refreshed completedAt');

  // T4: a failure recorded after the T3 success must survive and downgrade.
  while (Date.now() <= Date.parse(t3)) {}
  await assert.rejects(
    async () => {
      await sdwShipPr.runShipPr({ projectRoot: root, config: failingConfig, head: 'develop', base: 'master', runId });
    },
    /prePrCommand failed/
  );
  persisted = readRawState(root, runId);
  assert.equal(persisted.status, 'failed', 'the T4 failure downgrades the run status');
  assert.equal(persisted.steps[8].status, 'failed', 'the T4 failure downgrades Step 8');
  assert.equal(persisted.steps[8].completedAt, t3, 'the failure path preserves the refreshed T3 completedAt');
  const t4Entries = (persisted.errors || []).filter((entry) => entry.step === 8 && entry.stepFailure);
  assert.equal(t4Entries.length, 1, 'only the T4 tagged failure remains');
  assert.ok(t4Entries[0].timestamp > t3, 'T4 is recorded after the T3 completedAt');
  const t4Error = t4Entries[0].error;

  const jsonAfterFailure = captureConsole(() => sdwRun.cmdStatus({ root, runId, json: true }));
  assert.equal(jsonAfterFailure.code, 0, jsonAfterFailure.logs.join('\n'));
  const reportedAfterFailure = JSON.parse(jsonAfterFailure.logs.join('\n'));
  assert.equal(reportedAfterFailure.status, 'failed', 'cmdStatus does not reconcile the post-success T4 failure back to completed');
  assert.ok(
    (reportedAfterFailure.errors || []).some((entry) => entry.step === 8 && entry.stepFailure && entry.error === t4Error),
    'the T4 failure survives cmdStatus reconcile'
  );
  persisted = readRawState(root, runId);
  assert.equal(persisted.status, 'failed', 'cmdStatus does not persist a reconciled completed status after T4');
  assert.ok(
    (persisted.errors || []).some((entry) => entry.step === 8 && entry.stepFailure && entry.error === t4Error),
    'the T4 failure survives on disk'
  );
});
