# Conformance judge — 00120-us-171-retro-retro-102-sdw-run-resume-m

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (1)
- AC1: The system shall deliver requirements for remote work item #171: Retro RETRO-102: sdw-run resume must re-drive ship convergence/merge for review_pending runs

## Code diff (2 file(s), 23465 byte(s))

### Touched files
- skills/sdw-run/scripts/sdw_run.cjs
- tests/sdw_run_resume_review_pending.test.cjs

```diff
diff --git a/skills/sdw-run/scripts/sdw_run.cjs b/skills/sdw-run/scripts/sdw_run.cjs
index 3087300..72a5e47 100644
--- a/skills/sdw-run/scripts/sdw_run.cjs
+++ b/skills/sdw-run/scripts/sdw_run.cjs
@@ -577,6 +577,25 @@ function isAutonomousDelivery(config) {
   return automation.autoShip === true && automation.autoMerge === true;
 }
 
+// Spec 00120 (issue #171, RETRO-102): a run whose steps all resolved can
+// still have undelivered Step 8 work. Producers record the pending facts at
+// top level and in steps[8].output (sdw-run Step 8 re-applies prPayload at
+// top level after updateStepState; sdw-ship-pr writes both in one save):
+// shipStatus review_pending/awaiting_merge, or a merge that was requested
+// but never observed (merge.requested with merge.ok !== true, the shape
+// sdw-batch awaiting-merge reconciliation also reads via state.merge.ok).
+// Legacy records predating both markers carry no proven pending delivery.
+function hasPendingShipDelivery(state) {
+  if (!state || typeof state !== 'object') return false;
+  const sources = [state, state.steps && state.steps[8] && state.steps[8].output];
+  return sources.some((source) => {
+    if (!source || typeof source !== 'object') return false;
+    if (source.shipStatus === 'review_pending' || source.shipStatus === 'awaiting_merge') return true;
+    const merge = source.merge;
+    return Boolean(merge && typeof merge === 'object' && merge.requested === true && merge.ok !== true);
+  });
+}
+
 // Spec 00071 AC4: fail closed. When any delivery gate fails, the orchestrator
 // must not attempt ship or merge and must record which gate blocked delivery
 // in the run state (state.blockedGate), a field the parent can read back.
@@ -2870,10 +2889,20 @@ function cmdRun(options) {
   const hasShipPr = fs.existsSync(shipPrScript);
 
   const refineSkipShip = refineMode && state.deliveryCommitCreated === false;
+  // Spec 00120 (issue #171): resume on a completed review_pending /
+  // awaiting_merge (or requested-but-unobserved merge) run re-drives Step 8
+  // instead of declaring workflow-completed; delivered+observed-merge and
+  // legacy no-marker runs keep the exact no-op fallback.
+  const pendingShipDelivery = hasPendingShipDelivery(state);
+  const redriveStep8 = pendingShipDelivery && !refineSkipShip
+    && (state.steps[8].status === 'completed' || state.steps[8].status === 'skipped');
   if (refineSkipShip && state.steps[8].status !== 'completed' && state.steps[8].status !== 'skipped') {
     console.log('[Step 8: PR Preparation] Second pass produced no new commit; nothing to ship.');
     state = stateManager.updateStepState(targetRoot, state.runId, 8, 'skipped', { reason: 'second pass produced no code to ship' });
-  } else if (startStep <= 8 && state.steps[8].status !== 'completed' && !options.skipPr) {
+  } else if (startStep <= 8 && (state.steps[8].status !== 'completed' || redriveStep8) && !options.skipPr) {
+    if (redriveStep8) {
+      console.log(`[sdw-run Step 8] Re-driving ship convergence/merge for pending delivery (shipStatus: ${state.shipStatus || (state.steps[8].output && state.steps[8].output.shipStatus) || 'pending'}).`);
+    }
     state = stateManager.updateStepState(targetRoot, state.runId, 8, 'in_progress');
 
     // If sdw-ship-pr is available and no unit-test fixer hooks are passed, delegate pre-PR gates to sdw-ship-pr as single owner
@@ -3087,9 +3116,11 @@ function cmdRun(options) {
         // false), ship, converge, and merge ride in this same invocation.
         // Otherwise the flags below are exactly the legacy behavior (no merge).
         const autonomous = isAutonomousDelivery(config);
-        const wantPush = Boolean(options.push || config.pushDelivery || autonomous);
-        const wantPoll = Boolean(pollPr || autonomous);
-        const wantMerge = Boolean(autonomous);
+        // Spec 00120: a pending-delivery re-drive converges and merges like
+        // the manual sdw-ship-pr workaround, regardless of autonomous config.
+        const wantPush = Boolean(options.push || config.pushDelivery || autonomous || pendingShipDelivery);
+        const wantPoll = Boolean(pollPr || autonomous || pendingShipDelivery);
+        const wantMerge = Boolean(autonomous || pendingShipDelivery);
         if (autonomous) {
           console.log(`[sdw-run Step 8] Autonomous delivery enabled: invoking sdw-ship-pr with --push --poll-pr --merge.`);
         }
@@ -5223,6 +5254,7 @@ module.exports = {
   resolveSpecPath,
   collectDeliveryFiles,
   isAutonomousDelivery,
+  hasPendingShipDelivery,
   failedDeliveryGates,
   recordBlockedGate,
   clearBlockedGate,
diff --git a/tests/sdw_run_resume_review_pending.test.cjs b/tests/sdw_run_resume_review_pending.test.cjs
new file mode 100644
index 0000000..bc1c9a8
--- /dev/null
+++ b/tests/sdw_run_resume_review_pending.test.cjs
@@ -0,0 +1,412 @@
+'use strict';
+
+// Spec 00120 (issue #171, Retro RETRO-102) AC1: `sdw-run resume` must
+// re-drive Step 8 ship convergence/merge for a run whose steps all
+// resolved but whose delivery never landed: `shipStatus: review_pending`
+// (producer: sdw-ship-pr reports it when convergence has not settled), or
+// a merge that was requested but never observed MERGED
+// (`merge.requested` with `merge.ok !== true`; producer shape:
+// `shipStatus: awaiting_merge`, and the delivered-but-refused merge the
+// sdw-batch awaiting-merge reconciliation consumes via `state.merge.ok`).
+// A run with `shipStatus: delivered` and an observed merge stays a no-op.
+//
+// Expected (issue #171):
+// - completed + review_pending -> resume invokes sdw-ship-pr instead of
+//   declaring "Workflow completed successfully" without shipping;
+// - completed + delivered/observed-merge -> resume is a no-op (exact
+//   fallback: zero ship invocations, Step 8 timestamp untouched);
+// - legacy completed records predating the shipStatus/merge markers ->
+//   same exact no-op fallback (no marker, no proven pending delivery).
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('fs');
+const path = require('path');
+const os = require('os');
+
+const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
+const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
+
+const SLUG = 'resume-review-pending-demo';
+const SPEC_CONTENT = [
+  '---',
+  `slug: ${SLUG}`,
+  `title: ${SLUG}`,
+  '---',
+  `# ${SLUG}`,
+  '',
+  '## Acceptance Criteria',
+  '',
+  '- AC1: The orchestrator shall re-drive ship convergence on resume for review_pending runs.',
+  ''
+].join('\n');
+
+const STEP_COMPLETED_AT = {
+  1: '2026-01-01T00:00:01.000Z',
+  2: '2026-01-01T00:00:02.000Z',
+  3: '2026-01-01T00:00:03.000Z',
+  4: '2026-01-01T00:00:04.000Z',
+  5: '2026-01-01T00:00:05.000Z',
+  6: '2026-01-01T00:00:06.000Z',
+  7: '2026-01-01T00:00:07.000Z',
+  8: '2026-01-01T00:00:08.000Z'
+};
+const STEPS_1_TO_7_COMPLETED_AT = [1, 2, 3, 4, 5, 6, 7].map((s) => STEP_COMPLETED_AT[s]);
+
+const PR_OPEN = { number: 9, url: 'https://example.invalid/pull/9', state: 'OPEN' };
+const PR_MERGED = { number: 9, url: 'https://example.invalid/pull/9', state: 'MERGED' };
+const MERGE_OBSERVED = {
+  requested: true, attempted: true, ok: true, status: 'merged',
+  sha: '8d3b33e0000000000000000000000000000000'
+};
+
+// Reports in the real sdw-ship-pr shape (sdw_ship_pr.cjs): a settled delivery
+// whose merge was observed MERGED, and a still-pending one.
+function deliveredMergedReport() {
+  return {
+    success: true,
+    shipStatus: 'delivered',
+    blocking: false,
+    pushed: true,
+    head: `feature/${SLUG}`,
+    pullRequest: PR_MERGED,
+    merge: MERGE_OBSERVED,
+    reviewConvergence: { enabled: true, converged: true, activeThreads: 0, failingChecks: [] }
+  };
+}
+
+function reviewPendingReport() {
+  return {
+    success: false,
+    shipStatus: 'review_pending',
+    blocking: false,
+    nonBlocking: true,
+    pushed: false,
+    pullRequest: PR_OPEN,
+    merge: { requested: true, attempted: false, ok: false, reason: 'review did not converge' },
+    reviewConvergence: { enabled: true, converged: false, activeThreads: 0, failingChecks: [] }
+  };
+}
+
+function captureAll(fn) {
+  const chunks = [];
+  const originals = { log: console.log, warn: console.warn, error: console.error };
+  console.log = (...args) => chunks.push(args.join(' '));
+  console.warn = (...args) => chunks.push(args.join(' '));
+  console.error = (...args) => chunks.push(args.join(' '));
+  try {
+    return { result: fn(), output: chunks.join('\n') };
+  } finally {
+    console.log = originals.log;
+    console.warn = originals.warn;
+    console.error = originals.error;
+  }
+}
+
+// Fake skills root: real skills linked through, sdw-ship-pr replaced by a
+// stub that appends its argv (one JSON line per invocation) and answers the
+// per-invocation report from `reports` (last one repeats).
+function installFakeShipPr(root, reports) {
+  const realSkillsRoot = path.join(__dirname, '..', 'skills');
+  const fakeRoot = path.join(root, 'fake-skills');
+  fs.mkdirSync(fakeRoot, { recursive: true });
+  for (const entry of fs.readdirSync(realSkillsRoot)) {
+    if (!entry.startsWith('sdw-')) continue;
+    const realEntry = path.join(realSkillsRoot, entry);
+    if (!fs.statSync(realEntry).isDirectory()) continue;
+    if (entry === 'sdw-ship-pr') continue;
+    fs.symlinkSync(realEntry, path.join(fakeRoot, entry), 'dir');
+  }
+  const fakeShipDir = path.join(fakeRoot, 'sdw-ship-pr', 'scripts');
+  fs.mkdirSync(fakeShipDir, { recursive: true });
+  fs.writeFileSync(path.join(fakeRoot, 'sdw-ship-pr', 'SKILL.md'), '# sdw-ship-pr (fake)\n', 'utf8');
+  const argvFile = path.join(root, 'ship-argv.jsonl');
+  fs.writeFileSync(path.join(fakeShipDir, 'sdw_ship_pr.cjs'), [
+    "'use strict';",
+    "const fs = require('fs');",
+    `const argvFile = ${JSON.stringify(argvFile)};`,
+    `const reports = ${JSON.stringify(reports)};`,
+    'let idx = 0;',
+    'try {',
+    "  if (fs.existsSync(argvFile)) idx = fs.readFileSync(argvFile, 'utf8').split('\\n').filter(Boolean).length;",
+    "  fs.appendFileSync(argvFile, JSON.stringify(process.argv) + '\\n');",
+    '} catch (e) {}',
+    'console.log(JSON.stringify(reports[Math.min(idx, reports.length - 1)]));',
+    ''
+  ].join('\n'), 'utf8');
+  return {
+    fakeRoot,
+    readArgvs() {
+      if (!fs.existsSync(argvFile)) return [];
+      return fs.readFileSync(argvFile, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
+    }
+  };
+}
+
+// A run state exactly as the first Step 8 left it: every step completed,
+// header status completed, and the ship facts recorded both at top level
+// and in steps[8].output (the two places sdw-run/sdw-ship-pr persist them).
+function writeCompletedRun(root, { runId, shipStatus, merge, pullRequest = PR_OPEN }) {
+  stateManager.createRunState({
+    root, slug: SLUG, runId, specPath: `.sdw/specs/${SLUG}.md`, overwrite: true
+  });
+  for (let s = 1; s <= 7; s++) {
+    stateManager.updateStepState(root, runId, s, 'completed', s === 5 ? { score: 10, passed: true } : {});
+  }
+  const step8Output = { pullRequest };
+  if (shipStatus !== undefined) step8Output.shipStatus = shipStatus;
+  if (merge !== undefined) step8Output.merge = merge;
+  stateManager.updateStepState(root, runId, 8, 'completed', step8Output);
+
+  const state = stateManager.loadRunState(root, runId);
+  state.status = 'completed';
+  state.currentStep = 8;
+  state.score = 10;
+  state.pullRequest = pullRequest;
+  if (shipStatus !== undefined) state.shipStatus = shipStatus;
+  if (merge !== undefined) state.merge = merge;
+  for (let s = 1; s <= 8; s++) state.steps[s].completedAt = STEP_COMPLETED_AT[s];
+  return stateManager.saveRunState(root, state);
+}
+
+function makeProject(t, { config = {}, reports, initial }) {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-run-resume-review-pending-'));
+  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
+
+  const specsDir = path.join(root, '.sdw', 'specs');
+  fs.mkdirSync(specsDir, { recursive: true });
+  fs.writeFileSync(path.join(specsDir, `${SLUG}.md`), SPEC_CONTENT, 'utf8');
+  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
+    scmProvider: 'none',
+    ...config
+  }, null, 2), 'utf8');
+
+  const ship = installFakeShipPr(root, reports);
+  const runId = `run-${Date.now()}-${SLUG}`;
+  writeCompletedRun(root, { runId, ...initial });
+
+  return {
+    root,
+    runId,
+    readArgvs: ship.readArgvs,
+    state: () => stateManager.loadRunState(root, runId),
+    resume() {
+      const { result: code, output } = captureAll(() => sdwRun.cmdResume({
+        root,
+        runId,
+        skillsRoot: ship.fakeRoot
+      }));
+      return { code, output };
+    }
+  };
+}
+
+const AUTONOMOUS = { automation: { autoShip: true, autoMerge: true } };
+
+test('AC1: resume on a completed review_pending run re-drives ship convergence/merge for the existing PR', (t) => {
+  const ctx = makeProject(t, {
+    config: AUTONOMOUS,
+    reports: [deliveredMergedReport()],
+    initial: {
+      shipStatus: 'review_pending',
+      merge: { requested: true, attempted: false, ok: false, reason: 'review did not converge' }
+    }
+  });
+
+  const { code, output } = ctx.resume();
+
+  assert.equal(code, 0, output);
+  const argvs = ctx.readArgvs();
+  assert.equal(argvs.length, 1, `resume must invoke sdw-ship-pr exactly once for a review_pending run; output:\n${output}`);
+  assert.equal(argvs[0][argvs[0].indexOf('--run-id') + 1], ctx.runId, 'the re-drive targets the existing run');
+  assert.equal(argvs[0][argvs[0].indexOf('--spec') + 1], SLUG, 'the re-drive targets the existing spec/PR');
+  assert.ok(argvs[0].includes('--push'), `the re-drive pushes like the manual ship workaround; argv: ${JSON.stringify(argvs[0])}`);
+  assert.ok(argvs[0].includes('--poll-pr'), `the re-drive polls review convergence; argv: ${JSON.stringify(argvs[0])}`);
+  assert.ok(argvs[0].includes('--merge'), `the re-drive merges once checks are green; argv: ${JSON.stringify(argvs[0])}`);
+
+  const state = ctx.state();
+  assert.equal(state.status, 'completed', 'the run completes through the re-driven Step 8');
+  assert.equal(state.shipStatus, 'delivered', 'the re-drive records the delivered ship outcome');
+  assert.equal(state.steps[8].output.shipStatus, 'delivered', 'Step 8 output records the delivered outcome');
+  // The facts sdw-batch awaiting-merge reconciliation reads (state.merge.ok):
+  assert.equal(state.merge && state.merge.ok, true, 'the observed merge is recorded for batch reconciliation');
+  assert.equal(state.pullRequest && state.pullRequest.number, 9, 'the existing PR is kept');
+
+  assert.deepEqual(
+    [1, 2, 3, 4, 5, 6, 7].map((s) => state.steps[s].completedAt),
+    STEPS_1_TO_7_COMPLETED_AT,
+    'steps 1-7 are read-only inputs to the re-drive and keep their exact timestamps'
+  );
+  assert.ok(state.steps[8].completedAt > STEP_COMPLETED_AT[8], 'Step 8 is re-executed, so its completedAt advances');
+  assert.equal(
+    fs.readFileSync(path.join(ctx.root, '.sdw', 'specs', `${SLUG}.md`), 'utf8'),
+    SPEC_CONTENT,
+    'the spec file is a read-only input to resume'
+  );
+});
+
+test('AC1: resume re-drives ship convergence for a review_pending run even without autonomous delivery config', (t) => {
+  const ctx = makeProject(t, {
+    reports: [deliveredMergedReport()],
+    initial: { shipStatus: 'review_pending', merge: null }
+  });
+
+  const { code, output } = ctx.resume();
+
+  assert.equal(code, 0, output);
+  const argvs = ctx.readArgvs();
+  assert.equal(argvs.length, 1, `resume must re-invoke ship-pr for a review_pending run regardless of automation config; output:\n${output}`);
+  assert.equal(argvs[0][argvs[0].indexOf('--run-id') + 1], ctx.runId, 'the re-drive targets the existing run');
+  assert.equal(ctx.state().shipStatus, 'delivered', 'the re-drive outcome is recorded');
+});
+
+test('AC1: resume re-drives merge when shipStatus is awaiting_merge (merge requested, not observed)', (t) => {
+  const ctx = makeProject(t, {
+    config: AUTONOMOUS,
+    reports: [deliveredMergedReport()],
+    initial: {
+      shipStatus: 'awaiting_merge',
+      merge: {
+        requested: true, attempted: true, ok: false, status: 'awaiting_merge',
+        error: 'merge for PR #9 was accepted but the MERGED state was not observed'
+      }
+    }
+  });
+
+  const { code, output } = ctx.resume();
+
+  assert.equal(code, 0, output);
+  const argvs = ctx.readArgvs();
+  assert.equal(argvs.length, 1, `resume must re-invoke sdw-ship-pr for an awaiting_merge run; output:\n${output}`);
+  assert.ok(argvs[0].includes('--merge'), `the re-drive requests the merge again; argv: ${JSON.stringify(argvs[0])}`);
+  const state = ctx.state();
+  assert.equal(state.shipStatus, 'delivered', 'the re-drive records the delivered outcome');
+  assert.equal(state.merge && state.merge.ok, true, 'the observed merge is recorded');
+});
+
+test('AC1: resume re-drives a delivered-status run whose requested merge was refused (batch awaiting-merge shape)', (t) => {
+  // Producer shape recorded by sdw-run Step 8 in the batch evidence: the ship
+  // report says delivered, but the merge was requested and refused, so
+  // state.merge.ok stays false and sdw-batch pauses as awaiting_merge.
+  const ctx = makeProject(t, {
+    config: AUTONOMOUS,
+    reports: [deliveredMergedReport()],
+    initial: {
+      shipStatus: 'delivered',
+      merge: { requested: true, attempted: true, ok: false, reason: 'merge refused: checks pending' }
+    }
+  });
+
+  const { code, output } = ctx.resume();
+
+  assert.equal(code, 0, output);
+  const argvs = ctx.readArgvs();
+  assert.equal(argvs.length, 1, `a requested-but-unobserved merge is resumable Step 8 work; output:\n${output}`);
+  assert.ok(argvs[0].includes('--merge'), `the re-drive requests the merge again; argv: ${JSON.stringify(argvs[0])}`);
+  const state = ctx.state();
+  assert.equal(state.shipStatus, 'delivered', 'the re-drive records the delivered outcome');
+  assert.equal(state.merge && state.merge.ok, true, 'the observed merge is recorded');
+});
+
+test('AC1: repeated resumes re-drive each time while pending, then stop exactly at the observed merge', (t) => {
+  const ctx = makeProject(t, {
+    config: AUTONOMOUS,
+    reports: [reviewPendingReport(), deliveredMergedReport()],
+    initial: {
+      shipStatus: 'review_pending',
+      merge: { requested: true, attempted: false, ok: false, reason: 'review did not converge' }
+    }
+  });
+
+  const first = ctx.resume();
+  assert.equal(first.code, 0, first.output);
+  assert.equal(ctx.readArgvs().length, 1, 'first resume re-drives ship once');
+  let state = ctx.state();
+  assert.equal(state.status, 'completed', 'a still-pending re-drive keeps the Step 8 completed semantics');
+  assert.equal(state.shipStatus, 'review_pending', 'the first re-drive is still pending (checks not settled yet)');
+  assert.equal(state.merge && state.merge.ok, false, 'no merge is observed on the pending attempt');
+
+  const second = ctx.resume();
+  assert.equal(second.code, 0, second.output);
+  assert.equal(ctx.readArgvs().length, 2, 'second resume re-drives ship again while still pending');
+  state = ctx.state();
+  assert.equal(state.shipStatus, 'delivered', 'the second re-drive lands the delivery');
+  assert.equal(state.merge && state.merge.ok, true, 'the merge is observed on the second attempt');
+
+  const third = ctx.resume();
+  assert.equal(third.code, 0, third.output);
+  assert.equal(ctx.readArgvs().length, 2, 'once delivered with an observed merge, resume is a no-op');
+  assert.deepEqual(
+    [1, 2, 3, 4, 5, 6, 7].map((s) => ctx.state().steps[s].completedAt),
+    STEPS_1_TO_7_COMPLETED_AT,
+    'steps 1-7 keep their exact timestamps across every attempt'
+  );
+});
+
+test('AC1: failure recorded after completion does not pin the run; resume re-drives ship and clears the tagged failures', (t) => {
+  const ctx = makeProject(t, {
+    config: AUTONOMOUS,
+    reports: [deliveredMergedReport()],
+    initial: {
+      shipStatus: 'review_pending',
+      merge: { requested: true, attempted: false, ok: false, reason: 'review did not converge' }
+    }
+  });
+  stateManager.recordError(ctx.root, ctx.runId, 8, 'post-completion ship attempt A failed: checks still red');
+  stateManager.recordError(ctx.root, ctx.runId, 8, 'post-completion ship attempt B failed: review threads still open');
+  const failed = ctx.state();
+  assert.equal(failed.status, 'failed', 'precondition: the post-completion failures downgrade the run');
+  assert.equal(failed.steps[8].status, 'failed', 'precondition: Step 8 is failed after the later attempts');
+
+  const { code, output } = ctx.resume();
+
+  assert.equal(code, 0, output);
+  assert.equal(ctx.readArgvs().length, 1, 'resume re-drives ship after the post-completion failures');
+  const state = ctx.state();
+  assert.equal(state.status, 'completed', 'the successful re-drive completes the run');
+  assert.equal(state.shipStatus, 'delivered', 'the re-drive records the delivered outcome');
+  assert.equal(state.merge && state.merge.ok, true, 'the observed merge is recorded');
+  assert.equal(
+    (state.errors || []).filter((e) => e.step === 8 && e.stepFailure).length,
+    0,
+    'both distinct post-completion tagged failures are superseded by the successful re-drive'
+  );
+});
+
+test('AC1 negative: a delivered run with an observed merge is an exact no-op on resume', (t) => {
+  const ctx = makeProject(t, {
+    config: AUTONOMOUS,
+    reports: [deliveredMergedReport()],
+    initial: { shipStatus: 'delivered', merge: MERGE_OBSERVED, pullRequest: PR_MERGED }
+  });
+
+  const { code, output } = ctx.resume();
+
+  assert.equal(code, 0, output);
+  assert.equal(ctx.readArgvs().length, 0, 'exact fallback: sdw-ship-pr is never invoked for a delivered run');
+  const state = ctx.state();
+  assert.equal(state.status, 'completed', 'the exact fallback status is completed');
+  assert.equal(state.shipStatus, 'delivered', 'the exact fallback shipStatus is delivered');
+  assert.equal(state.merge && state.merge.ok, true, 'the exact fallback merge.ok is true');
+  assert.equal(state.steps[8].completedAt, STEP_COMPLETED_AT[8], 'Step 8 keeps its exact completedAt (not re-executed)');
+});
+
+test('AC1 negative: a legacy completed run predating the shipStatus/merge markers is an exact no-op on resume', (t) => {
+  const ctx = makeProject(t, {
+    config: AUTONOMOUS,
+    reports: [deliveredMergedReport()],
+    initial: {}
+  });
+  const before = ctx.state();
+  assert.equal(before.shipStatus, undefined, 'precondition: legacy record carries no shipStatus marker');
+  assert.equal(before.merge, undefined, 'precondition: legacy record carries no merge marker');
+
+  const { code, output } = ctx.resume();
+
+  assert.equal(code, 0, output);
+  assert.equal(ctx.readArgvs().length, 0, 'exact fallback: no marker means no proven pending delivery, so ship-pr is never invoked');
+  const state = ctx.state();
+  assert.equal(state.status, 'completed', 'the exact fallback status is completed');
+  assert.equal(state.shipStatus, undefined, 'the exact fallback leaves shipStatus absent');
+  assert.equal(state.steps[8].completedAt, STEP_COMPLETED_AT[8], 'Step 8 keeps its exact completedAt (not re-executed)');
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
