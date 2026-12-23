# Conformance judge — 00101-us-131-run-state-status-stays-failed-af

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (1)
- AC1: The system shall deliver requirements for remote work item #131: Run state status stays failed after successful direct ship and merge

## Code diff (3 file(s), 11932 byte(s))

### Touched files
- skills/sdw-run/scripts/sdw_run.cjs
- skills/sdw-run/scripts/state_manager.cjs
- tests/sdw_run_status_reconcile.test.cjs

```diff
diff --git a/skills/sdw-run/scripts/sdw_run.cjs b/skills/sdw-run/scripts/sdw_run.cjs
index 1213813..bd7eae1 100644
--- a/skills/sdw-run/scripts/sdw_run.cjs
+++ b/skills/sdw-run/scripts/sdw_run.cjs
@@ -4218,6 +4218,21 @@ function cmdStatus(options) {
     }
   }
 
+  // Spec 00101 (issue #131): a run whose steps all completed (e.g. via a
+  // direct ship/merge redelivery) reconciles to completed even when an
+  // earlier Step 8 error is still recorded; persist the reconciled status,
+  // cleared superseded errors, and retroCommand so resume guards and
+  // auto-retro see the delivered outcome.
+  if (stateManager.reconcileCompletedState) {
+    const beforeReconcile = JSON.stringify(state);
+    if (stateManager.reconcileCompletedState(state) && !state.retroCommand) {
+      state.retroCommand = retroCommandFor(targetRoot, state.runId);
+    }
+    if (JSON.stringify(state) !== beforeReconcile) {
+      state = stateManager.saveRunState(targetRoot, state);
+    }
+  }
+
   if (options.json) {
     console.log(JSON.stringify(state, null, 2));
     return 0;
diff --git a/skills/sdw-run/scripts/state_manager.cjs b/skills/sdw-run/scripts/state_manager.cjs
index a6ab666..0fa5fc5 100644
--- a/skills/sdw-run/scripts/state_manager.cjs
+++ b/skills/sdw-run/scripts/state_manager.cjs
@@ -205,6 +205,35 @@ function recordStepArtifact(targetRoot, runId, stepNum, artifactRelPath) {
   return saveRunState(targetRoot, state);
 }
 
+// Spec 00101 (issue #131): when every step is completed/skipped, the run is
+// delivered regardless of an earlier recorded error for a step that was later
+// redelivered. Reconcile the terminal status to 'completed' and clear the
+// superseded errors (and stale step errors) for completed/skipped steps.
+// Warning entries are history and are preserved. Returns true when the
+// state is terminal-completed (whether or not anything changed).
+function reconcileCompletedState(state) {
+  if (!state || !state.steps) return false;
+  const totalSteps = state.totalSteps || 8;
+  for (let s = 1; s <= totalSteps; s++) {
+    const stepObj = state.steps[s];
+    if (!stepObj || (stepObj.status !== 'completed' && stepObj.status !== 'skipped')) {
+      return false;
+    }
+  }
+  state.status = 'completed';
+  for (let s = 1; s <= totalSteps; s++) {
+    if (state.steps[s].error) delete state.steps[s].error;
+  }
+  if (Array.isArray(state.errors)) {
+    state.errors = state.errors.filter((entry) => {
+      if (!entry || entry.warning) return true;
+      const stepObj = state.steps[entry.step];
+      return !(stepObj && (stepObj.status === 'completed' || stepObj.status === 'skipped'));
+    });
+  }
+  return true;
+}
+
 function updateStepState(targetRoot, runId, stepNum, status, outputData, error, options) {
   const state = loadRunState(targetRoot, runId);
   const now = new Date().toISOString();
@@ -248,6 +277,12 @@ function updateStepState(targetRoot, runId, stepNum, status, outputData, error,
     stepObj.error = error;
     state.errors.push({ step: stepNum, timestamp: now, error: String(error) });
     state.status = 'failed';
+  } else {
+    // A step that now completes supersedes any earlier error recorded on it.
+    if ((status === 'completed' || status === 'skipped') && stepObj.error) {
+      delete stepObj.error;
+    }
+    reconcileCompletedState(state);
   }
 
   state.currentStep = stepNum;
@@ -289,6 +324,7 @@ module.exports = {
   recordError,
   recordWarning,
   recordStepArtifact,
+  reconcileCompletedState,
   updateStepState,
   updateTaskState,
   updateGateState
diff --git a/tests/sdw_run_status_reconcile.test.cjs b/tests/sdw_run_status_reconcile.test.cjs
new file mode 100644
index 0000000..7be2a74
--- /dev/null
+++ b/tests/sdw_run_status_reconcile.test.cjs
@@ -0,0 +1,183 @@
+'use strict';
+
+// Spec 00101-us-131 (remote work item #131): run state status stays "failed"
+// after a successful direct ship and merge, even though all 8 steps completed
+// and the score is 10/10. AC1 requires successful redelivery (e.g. the direct
+// sdw-ship-pr workaround) to reconcile the terminal run status so status,
+// resume guards, and auto-retro reflect the delivered outcome, instead of the
+// first Step 8 gate error pinning the run to "failed".
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('fs');
+const os = require('os');
+const path = require('path');
+const { execSync } = require('child_process');
+
+const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
+const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
+const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
+
+const SUPERSEDED_ERROR = 'Step 8 gate failed: ack-prepare forwarding unavailable';
+const DELIVERED_STEP8_OUTPUT = {
+  shipStatus: 'merged',
+  pullRequest: { number: 9, url: 'https://example.invalid/pull/9', state: 'MERGED' },
+  merge: { status: 'merged', sha: '8d3b33e0000000000000000000000000000000' }
+};
+
+function makeProject(t) {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-run-status-reconcile-'));
+  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
+  execSync('git init', { cwd: root, stdio: 'ignore' });
+  execSync('git config user.name "SDW Status Reconcile Tester"', { cwd: root, stdio: 'ignore' });
+  execSync('git config user.email "status-reconcile@sdw.org"', { cwd: root, stdio: 'ignore' });
+  sdwConfig.cmdInit({ root, force: true });
+  return root;
+}
+
+function captureConsole(fn) {
+  const logs = [];
+  const errors = [];
+  const originalLog = console.log;
+  const originalWarn = console.warn;
+  const originalError = console.error;
+  console.log = (...args) => logs.push(args.join(' '));
+  console.warn = (...args) => logs.push(args.join(' '));
+  console.error = (...args) => errors.push(args.join(' '));
+  try {
+    return { code: fn(), logs, errors };
+  } finally {
+    console.log = originalLog;
+    console.warn = originalWarn;
+    console.error = originalError;
+  }
+}
+
+function readRawState(root, runId) {
+  return JSON.parse(fs.readFileSync(stateManager.getStateFilePath(root, runId), 'utf8'));
+}
+
+// A run state exactly as described in the issue evidence: header status
+// "failed", score 10/10, all 8 steps completed, the first Step 8 gate error
+// still recorded (and pinned on Step 8), and retro still null.
+function writeDeliveredButFailedState(root, runId, slug) {
+  const state = stateManager.createRunState({ root, slug, runId, overwrite: true });
+  const now = new Date().toISOString();
+  state.status = 'failed';
+  state.score = 10;
+  state.deliveryCommit = DELIVERED_STEP8_OUTPUT.merge.sha;
+  state.branch = `feature/${slug}`;
+  state.retro = null;
+  for (let s = 1; s <= state.totalSteps; s++) {
+    state.steps[s].status = 'completed';
+    state.steps[s].startedAt = now;
+    state.steps[s].completedAt = now;
+  }
+  state.steps[5].output = { score: 10, passed: true };
+  state.steps[8].output = DELIVERED_STEP8_OUTPUT;
+  state.steps[8].error = SUPERSEDED_ERROR;
+  state.errors = [{ step: 8, timestamp: now, error: SUPERSEDED_ERROR }];
+  return stateManager.saveRunState(root, state);
+}
+
+function completeStepsBeforeStep8(root, runId) {
+  for (let s = 1; s <= 7; s++) {
+    stateManager.updateStepState(root, runId, s, 'completed', s === 5 ? { score: 10, passed: true } : {});
+  }
+}
+
+test('AC1: status reports completed when all steps completed despite superseded Step 8 error', (t) => {
+  const root = makeProject(t);
+  const runId = 'run-delivered-but-failed';
+  writeDeliveredButFailedState(root, runId, 'status-reconcile-fixture');
+
+  const { code, logs } = captureConsole(() => sdwRun.cmdStatus({ root, runId }));
+  const output = logs.join('\n');
+
+  assert.equal(code, 0, output);
+  assert.match(output, /Status:\s+completed/, 'status derives the delivered outcome from the completed steps');
+  assert.doesNotMatch(output, /Status:\s+failed/, 'the superseded Step 8 error must not pin the run to failed');
+});
+
+test('AC1: status persists reconciled completed status and clears superseded Step 8 error', (t) => {
+  const root = makeProject(t);
+  const runId = 'run-persisted-reconcile';
+  writeDeliveredButFailedState(root, runId, 'status-persist-fixture');
+
+  captureConsole(() => sdwRun.cmdStatus({ root, runId }));
+
+  const persisted = readRawState(root, runId);
+  assert.equal(persisted.status, 'completed', 'resume guards reading the state file see the delivered outcome');
+  assert.ok(
+    !(persisted.errors || []).some((entry) => entry.error === SUPERSEDED_ERROR),
+    'the superseded Step 8 error is cleared from recorded errors'
+  );
+  assert.ok(!persisted.steps[8].error, 'the superseded Step 8 error is cleared from the step record');
+});
+
+test('AC1: status --json reports reconciled completed status', (t) => {
+  const root = makeProject(t);
+  const runId = 'run-json-reconcile';
+  writeDeliveredButFailedState(root, runId, 'status-json-fixture');
+
+  const { code, logs } = captureConsole(() => sdwRun.cmdStatus({ root, runId, json: true }));
+
+  assert.equal(code, 0, logs.join('\n'));
+  const reported = JSON.parse(logs.join('\n'));
+  assert.equal(reported.status, 'completed', 'JSON status output reconciles like the human-readable report');
+});
+
+test('AC1: marking Step 8 completed after a recorded Step 8 error clears failed terminal status', (t) => {
+  const root = makeProject(t);
+  const runId = 'run-redelivered-step8';
+  stateManager.createRunState({ root, slug: 'status-redelivery-fixture', runId, overwrite: true });
+  completeStepsBeforeStep8(root, runId);
+
+  // First Step 8 attempt fails its gate (the recorded error from the issue).
+  stateManager.recordError(root, runId, 8, SUPERSEDED_ERROR);
+  assert.equal(readRawState(root, runId).status, 'failed');
+
+  // Successful redelivery: Step 8 completes with the delivery facts.
+  stateManager.updateStepState(root, runId, 8, 'completed', DELIVERED_STEP8_OUTPUT);
+
+  const persisted = readRawState(root, runId);
+  assert.equal(persisted.steps[8].status, 'completed');
+  assert.equal(persisted.status, 'completed', 'successful redelivery reconciles the terminal status');
+  assert.ok(
+    !(persisted.errors || []).some((entry) => entry.error === SUPERSEDED_ERROR),
+    'the superseded Step 8 error is cleared after redelivery'
+  );
+});
+
+test('AC1: reconciled completed run carries retroCommand so auto-retro reflects the delivery', (t) => {
+  const root = makeProject(t);
+  const runId = 'run-retro-reconcile';
+  writeDeliveredButFailedState(root, runId, 'status-retro-fixture');
+
+  captureConsole(() => sdwRun.cmdStatus({ root, runId }));
+
+  const persisted = readRawState(root, runId);
+  assert.equal(persisted.status, 'completed');
+  assert.equal(typeof persisted.retroCommand, 'string', 'reconciliation records the retro command like normal completion');
+  assert.ok(persisted.retroCommand.includes(`run --run-id ${runId}`), 'retroCommand names this run');
+});
+
+test('AC1: status stays failed when Step 8 genuinely failed (not all steps completed)', (t) => {
+  const root = makeProject(t);
+  const runId = 'run-genuinely-failed';
+  stateManager.createRunState({ root, slug: 'status-genuine-failure-fixture', runId, overwrite: true });
+  completeStepsBeforeStep8(root, runId);
+  stateManager.recordError(root, runId, 8, SUPERSEDED_ERROR);
+
+  const { code, logs } = captureConsole(() => sdwRun.cmdStatus({ root, runId }));
+  const output = logs.join('\n');
+
+  assert.equal(code, 0, output);
+  assert.match(output, /Status:\s+failed/, 'a run whose Step 8 never completed stays failed');
+  const persisted = readRawState(root, runId);
+  assert.equal(persisted.status, 'failed');
+  assert.ok(
+    (persisted.errors || []).some((entry) => entry.error === SUPERSEDED_ERROR),
+    'a genuine failure keeps its recorded error'
+  );
+});

```

## Qualitative evaluation instructions (sdw-rules harness)
Load and apply the `sdw-rules` skill (located at `skills/sdw-rules/SKILL.md` or `.agents/skills/sdw-rules/SKILL.md`) and its anti-patterns reference (`skills/sdw-rules/references/anti_patterns.md`).
Conduct an in-depth qualitative evaluation across the following dimensions:
1. Strict Acceptance Criteria verification against actual diff and touched files (verify each criterion independently with concrete file and diff citations).
2. Code quality, correctness, and implementation soundness.
3. Best practices, idioms, and design consistency.
4. Performance efficiency and unnecessary computational overhead.
5. Redundancy, duplicated logic, and repeated function calls.
6. Simplicity and anti-overengineering (enforce YAGNI; flag excessive abstractions or single-use patterns per sdw-rules).
7. File organization and modular structure.

## Output contract
Reply with JSON only, no prose around it:
```json
{
  "score": 0,
  "verdicts": [
    { "id": "AC1", "verdict": "verified", "evidence": "path/to/file:line" }
  ],
  "qualitativeFindings": {
    "quality": "assessment of code quality and correctness",
    "simplicity": "YAGNI compliance assessment",
    "performance": "efficiency assessment"
  },
  "notes": "optional short justification"
}
```

## Rules
- `score` is an integer from 0 to 10 and must equal round(verified criteria / total criteria * 10).
- Every criterion above appears exactly once in `verdicts`, with `verdict` set to `verified` or `failed`.
- `evidence` cites a file path from the diff; when failing, state the missing behaviour instead.
- Judge the criteria and the diff only. Never assume work that is not visible in the diff.
- When the diff is truncated, judge only what is visible and say so in `notes`.
