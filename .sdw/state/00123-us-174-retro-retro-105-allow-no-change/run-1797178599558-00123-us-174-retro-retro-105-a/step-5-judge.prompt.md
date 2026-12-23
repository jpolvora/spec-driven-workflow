# Conformance judge — 00123-us-174-retro-retro-105-allow-no-change

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (1)
- AC1: The system shall deliver requirements for remote work item #174: Retro RETRO-105: allow no-change task completion in task finish for already-satisfied tasks

## Code diff (3 file(s), 13475 byte(s))

### Touched files
- skills/sdw-run/scripts/evidence_validator.cjs
- skills/sdw-run/scripts/sdw_run.cjs
- tests/sdw_run_no_change_finish.test.cjs

```diff
diff --git a/skills/sdw-run/scripts/evidence_validator.cjs b/skills/sdw-run/scripts/evidence_validator.cjs
index 9d3b739..dc3f09f 100644
--- a/skills/sdw-run/scripts/evidence_validator.cjs
+++ b/skills/sdw-run/scripts/evidence_validator.cjs
@@ -140,9 +140,32 @@ function validateEvidence(evidence, options = {}) {
     }
   }
 
-  // 3. filesChanged (a second-pass refinement may honestly change nothing)
-  if (!Array.isArray(evidence.filesChanged) || (evidence.filesChanged.length === 0 && !allowEmptyFilesChanged)) {
-    errors.push(allowEmptyFilesChanged
+  // 3. filesChanged (a second-pass refinement may honestly change nothing;
+  // spec 00123: a non-refine task may also finish with filesChanged: [] when
+  // it explicitly claims noChange with a non-empty noChangeReason, a
+  // passing named verifying test, and no non-success status)
+  const isNoChangeClaim = evidence.noChange === true;
+  const noChangeReasonValid = typeof evidence.noChangeReason === 'string' && evidence.noChangeReason.trim().length > 0;
+  const hasPassingNamedTest = Array.isArray(evidence.tests) && evidence.tests.some((t) => (
+    t && typeof t === 'object' && typeof t.name === 'string' && t.name.trim().length > 0 && t.status === 'passed'
+  ));
+  const noChangeStatusOk = evidence.status === undefined || evidence.status === null
+    || String(evidence.status).trim().toLowerCase() === 'success';
+  if (isNoChangeClaim) {
+    if (!noChangeReasonValid) {
+      errors.push('"noChangeReason" must be a non-empty string when "noChange" is true: state why the criteria were already satisfied.');
+    }
+    if (!hasPassingNamedTest) {
+      errors.push('"tests" must name at least one passing verifying test for a "noChange" completion.');
+    }
+    if (!noChangeStatusOk) {
+      errors.push('"status" must be "success" for a "noChange" completion.');
+    }
+  }
+  const noChangeEligible = isNoChangeClaim && noChangeReasonValid && hasPassingNamedTest && noChangeStatusOk;
+  const effectiveAllowEmptyFilesChanged = Boolean(allowEmptyFilesChanged) || noChangeEligible;
+  if (!Array.isArray(evidence.filesChanged) || (evidence.filesChanged.length === 0 && !effectiveAllowEmptyFilesChanged)) {
+    errors.push(effectiveAllowEmptyFilesChanged
       ? '"filesChanged" must be an array of project-relative file paths.'
       : '"filesChanged" must be a non-empty array of project-relative file paths.');
   } else {
diff --git a/skills/sdw-run/scripts/sdw_run.cjs b/skills/sdw-run/scripts/sdw_run.cjs
index 3ccbdd2..860e3fa 100644
--- a/skills/sdw-run/scripts/sdw_run.cjs
+++ b/skills/sdw-run/scripts/sdw_run.cjs
@@ -1903,8 +1903,12 @@ function cmdRun(options) {
 
         const evidenceData = evValidation.data;
 
-        // Verify changes exist (AC14, AC15)
-        const hasChanges = implementationRunner.checkTaskChanges(
+        // Verify changes exist (AC14, AC15); spec 00123 noChange evidence
+        // was already validated and needs no corroborated edits.
+        const commandNoChange = evidenceData.noChange === true
+          && Array.isArray(evidenceData.filesChanged)
+          && evidenceData.filesChanged.length === 0;
+        const hasChanges = commandNoChange || implementationRunner.checkTaskChanges(
           targetRoot,
           wtInfo ? wtInfo.worktreeAbs : null,
           useWorktrees,
@@ -1922,7 +1926,7 @@ function cmdRun(options) {
         }
 
         let commitSha = null;
-        if (useWorktrees && wtInfo) {
+        if (useWorktrees && wtInfo && !commandNoChange) {
           try {
             const intRes = implementationRunner.integrateTaskWorktree({
               targetRoot,
@@ -1952,7 +1956,7 @@ function cmdRun(options) {
 
         const taskRole = task.role || (task.id.endsWith('-impl') ? 'implementation' : (task.id.endsWith('-test') ? 'test_author' : undefined));
         let checkpointTag = null;
-        if (taskRole === 'test_author' && !options.noTaskCheckpoint && !state.refineMode) {
+        if (taskRole === 'test_author' && !options.noTaskCheckpoint && !state.refineMode && !commandNoChange) {
           try {
             const checkpoint = checkpointTask(targetRoot, {
               specSlug,
@@ -1983,6 +1987,7 @@ function cmdRun(options) {
           checkpointTag,
           filesChanged: evidenceData.filesChanged,
           acIds: evidenceData.acIds,
+          ...(commandNoChange ? { noChange: true, noChangeReason: evidenceData.noChangeReason } : {}),
           completedAt: new Date().toISOString()
         };
         completedTaskIds.add(task.id);
@@ -3824,12 +3829,20 @@ function cmdTaskFinish(options) {
   const assignedAcIds = [...new Set([...baseAssignedAcIds])];
 
   // Validate evidence schema & content (AC8, AC28, AC29)
+  // Spec 00123 (RETRO-105): an explicit noChange claim in the evidence also
+  // allows empty filesChanged; the validator still requires its reason,
+  // named passing tests, and a success status.
+  let evidenceNoChange = false;
+  try {
+    const peekedEvidence = JSON.parse(fs.readFileSync(evidenceFileAbs, 'utf8'));
+    evidenceNoChange = Boolean(peekedEvidence && peekedEvidence.noChange === true);
+  } catch (e) {}
   const evValidation = evidenceValidator.validateEvidenceFile(evidenceFileAbs, {
     expectedTaskId: taskId,
     specAcs,
     assignedAcIds,
     projectRoot: targetRoot,
-    allowEmptyFilesChanged: Boolean(state.refineMode),
+    allowEmptyFilesChanged: Boolean(state.refineMode || evidenceNoChange),
     taskRole,
     testPatterns,
     ...sandboxFenceOptionsFor(targetRoot, options)
@@ -3868,7 +3881,13 @@ function cmdTaskFinish(options) {
     && Array.isArray(evidenceData.filesChanged)
     && evidenceData.filesChanged.length === 0;
 
-  const hasChanges = refineNoChange || implementationRunner.checkTaskChanges(
+  // Spec 00123: an explicit evidence noChange completion (already validated
+  // above) likewise needs no corroborated edits, checkpoint, or integration.
+  const noChangeCompletion = evidenceData.noChange === true
+    && Array.isArray(evidenceData.filesChanged)
+    && evidenceData.filesChanged.length === 0;
+
+  const hasChanges = refineNoChange || noChangeCompletion || implementationRunner.checkTaskChanges(
     targetRoot,
     effectiveUseWorktrees ? taskWorktreeAbs : null,
     effectiveUseWorktrees,
@@ -3888,7 +3907,7 @@ function cmdTaskFinish(options) {
   // secret scan. It runs before integration and before the checkpoint commit, over
   // the tree that holds the task's change, so a leak is rejected before any commit
   // or cherry-pick exists. The task stays dispatched for a clean retry.
-  if (!options.noTaskCheckpoint && !state.refineMode && config.securityChecksEnabled && !options.skipSecurity) {
+  if (!options.noTaskCheckpoint && !state.refineMode && !noChangeCompletion && config.securityChecksEnabled && !options.skipSecurity) {
     const scanRoot = effectiveUseWorktrees ? taskWorktreeAbs : targetRoot;
     const scanResult = runSecurityGate(scanRoot, { staged: false });
     if (scanResult.exitCode !== 0) {
@@ -3908,7 +3927,7 @@ function cmdTaskFinish(options) {
 
   // Integrate worktree if used (AC10, AC11)
   let checkpointTag = null;
-  if (effectiveUseWorktrees) {
+  if (effectiveUseWorktrees && !noChangeCompletion) {
     try {
       const intRes = implementationRunner.integrateTaskWorktree({
         targetRoot,
@@ -3938,7 +3957,7 @@ function cmdTaskFinish(options) {
   // commit and aggregates whatever this checkpoint did not already commit.
   // Second-pass runs are excluded: their explicit `refine(...)` Step 6 commit is
   // the save, and `deliveryCommitCreated` must still describe it.
-  if (!options.noTaskCheckpoint && !state.refineMode) {
+  if (!options.noTaskCheckpoint && !state.refineMode && !noChangeCompletion) {
     try {
       const checkpoint = checkpointTask(targetRoot, {
         specSlug: state.specSlug,
@@ -3961,7 +3980,7 @@ function cmdTaskFinish(options) {
       console.error(`Error: Failed to checkpoint task "${taskId}": ${cpErr.message}`);
       return 1;
     }
-  } else if (!effectiveUseWorktrees) {
+  } else if (!effectiveUseWorktrees || noChangeCompletion) {
     commitSha = getBaseCommit(targetRoot);
   }
 
@@ -3981,6 +4000,7 @@ function cmdTaskFinish(options) {
     acIds: evidenceData.acIds,
     summary: evidenceData.summary,
     evidenceStatus: 'success',
+    ...(noChangeCompletion ? { noChange: true, noChangeReason: evidenceData.noChangeReason } : {}),
     completedAt: new Date().toISOString()
   };
 
diff --git a/tests/sdw_run_no_change_finish.test.cjs b/tests/sdw_run_no_change_finish.test.cjs
new file mode 100644
index 0000000..0f0b531
--- /dev/null
+++ b/tests/sdw_run_no_change_finish.test.cjs
@@ -0,0 +1,115 @@
+'use strict';
+
+// Spec 00123-us-174-retro-retro-105-allow-no-change (issue #174, retro RETRO-105)
+// `task finish` must accept an explicit no-change completion for a non-refine
+// task when the evidence records `filesChanged: []` plus a non-empty
+// reason/summary stating the criteria were already satisfied (verified by
+// named tests). Genuine failures still fail closed.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('fs');
+const path = require('path');
+
+const { validateEvidence } = require('../skills/sdw-run/scripts/evidence_validator.cjs');
+
+const ROOT = path.resolve(__dirname, '..');
+
+function noChangeEvidence(overrides = {}) {
+  return {
+    taskId: 'task-2-impl',
+    status: 'success',
+    acIds: ['AC1'],
+    filesChanged: [],
+    noChange: true,
+    noChangeReason: 'AC1 criteria were already satisfied by task-1-impl; verified by tests/sdw_run_evidence_schema.test.cjs',
+    tests: [
+      { name: 'AC1 already satisfied', status: 'passed', command: 'node --test tests/sdw_run_evidence_schema.test.cjs', result: 'exit 0' }
+    ],
+    summary: 'No production change needed: criteria already satisfied, verified by named tests.',
+    ...overrides
+  };
+}
+
+function validate(evidence, overrides = {}) {
+  return validateEvidence(evidence, {
+    expectedTaskId: 'task-2-impl',
+    specAcs: ['AC1'],
+    assignedAcIds: ['AC1'],
+    projectRoot: ROOT,
+    taskRole: 'implementation',
+    ...overrides
+  });
+}
+
+test('accepts no-change completion with reason and named tests for non-refine task', () => {
+  const result = validate(noChangeEvidence());
+  assert.deepEqual(result.errors, [], `unexpected errors: ${result.errors.join('; ')}`);
+  assert.equal(result.valid, true, 'no-change evidence must validate for a non-refine (implementation) task');
+});
+
+test('rejects empty filesChanged without a no-change reason (exact fallback message)', () => {
+  const result = validate(noChangeEvidence({ noChange: false, noChangeReason: undefined }));
+  assert.equal(result.valid, false, 'empty filesChanged without no-change marker must fail closed');
+  assert.ok(
+    result.errors.includes('"filesChanged" must be a non-empty array of project-relative file paths.'),
+    `expected the exact legacy fallback error, got: ${JSON.stringify(result.errors)}`
+  );
+});
+
+test('rejects no-change completion with empty reason (reason required)', () => {
+  const result = validate(noChangeEvidence({ noChangeReason: '   ', summary: 'No change.' }));
+  assert.equal(result.valid, false, 'no-change without a non-empty reason must be rejected');
+  assert.ok(
+    result.errors.some((e) => /noChangeReason|reason/i.test(e)),
+    `expected a reason-required error, got: ${JSON.stringify(result.errors)}`
+  );
+});
+
+test('rejects no-change completion with no named tests (verification still required)', () => {
+  const result = validate(noChangeEvidence({ tests: [] }));
+  assert.equal(result.valid, false, 'no-change must still name the verifying tests');
+  assert.ok(
+    result.errors.some((e) => /test/i.test(e)),
+    `expected a tests-required error, got: ${JSON.stringify(result.errors)}`
+  );
+});
+
+test('failure-after-completion: non-success status still fails closed even with no-change', () => {
+  const result = validate(noChangeEvidence({ status: 'failed' }));
+  assert.equal(result.valid, false, 'failed evidence must never finish a task, no-change or not');
+});
+
+test('legacy records predating the no-change marker still validate unchanged', () => {
+  const legacy = {
+    taskId: 'task-2-impl',
+    status: 'success',
+    acIds: ['AC1'],
+    filesChanged: ['package.json'],
+    summary: 'regular change'
+  };
+  const result = validate(legacy);
+  assert.deepEqual(result.errors, [], `legacy evidence must stay valid: ${result.errors.join('; ')}`);
+  assert.equal(result.valid, true);
+});
+
+// Consumer-derived contract (named consumer: `task finish` in
+// skills/sdw-run/scripts/sdw_run.cjs, outside the spec's own files): the
+// finish handler must compute the empty-files allowance not only from
+// refineMode but also from the evidence's explicit no-change record.
+test('consumer contract: task finish allowance considers refineMode and no-change evidence', () => {
+  const source = fs.readFileSync(
+    path.join(ROOT, 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs'),
+    'utf8'
+  );
+  assert.match(
+    source,
+    /allowEmptyFilesChanged\s*:[^;\n]*refineMode/,
+    'task finish passes allowEmptyFilesChanged from refineMode'
+  );
+  assert.match(
+    source,
+    /noChange/i,
+    'task finish wires the no-change allowance (evidence.noChange) into evidence validation'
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
