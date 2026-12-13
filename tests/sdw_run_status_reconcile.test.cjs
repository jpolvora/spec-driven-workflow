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

test('AC1: status persists reconciled completed status and clears superseded Step 8 error', (t) => {
  const root = makeProject(t);
  const runId = 'run-persisted-reconcile';
  writeDeliveredButFailedState(root, runId, 'status-persist-fixture');

  captureConsole(() => sdwRun.cmdStatus({ root, runId }));

  const persisted = readRawState(root, runId);
  assert.equal(persisted.status, 'completed', 'resume guards reading the state file see the delivered outcome');
  assert.ok(
    !(persisted.errors || []).some((entry) => entry.error === SUPERSEDED_ERROR),
    'the superseded Step 8 error is cleared from recorded errors'
  );
  assert.ok(!persisted.steps[8].error, 'the superseded Step 8 error is cleared from the step record');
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

test('AC1: reconciled completed run carries retroCommand so auto-retro reflects the delivery', (t) => {
  const root = makeProject(t);
  const runId = 'run-retro-reconcile';
  writeDeliveredButFailedState(root, runId, 'status-retro-fixture');

  captureConsole(() => sdwRun.cmdStatus({ root, runId }));

  const persisted = readRawState(root, runId);
  assert.equal(persisted.status, 'completed');
  assert.equal(typeof persisted.retroCommand, 'string', 'reconciliation records the retro command like normal completion');
  assert.ok(persisted.retroCommand.includes(`run --run-id ${runId}`), 'retroCommand names this run');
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
