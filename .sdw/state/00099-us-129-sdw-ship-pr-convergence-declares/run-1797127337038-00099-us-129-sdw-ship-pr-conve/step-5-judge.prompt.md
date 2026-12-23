# Conformance judge — 00099-us-129-sdw-ship-pr-convergence-declares

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (1)
- AC1: The system shall deliver requirements for remote work item #129: sdw-ship-pr convergence declares success before CI checks finish

## Code diff (4 file(s), 16775 byte(s))

### Touched files
- skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
- skills/sdw-spec/scripts/providers/ado.cjs
- skills/sdw-spec/scripts/providers/github.cjs
- tests/sdw_ship_pr_convergence_checks.test.cjs

```diff
diff --git a/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs b/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
index 59ae7f5..0bcd5cb 100644
--- a/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
+++ b/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
@@ -1469,6 +1469,14 @@ async function runShipPr(options = {}, customExecutor = null) {
         const checksStartIntervalMs = options.checksStartIntervalMs === undefined
           ? 5000
           : (Number.isFinite(Number(options.checksStartIntervalMs)) ? Math.max(10, Number(options.checksStartIntervalMs)) : 5000);
+        // Keep the earliest successful detection as the checksStart evidence:
+        // a later settle wait (for example the spec 00099 confirmation wait)
+        // must not erase how long detection first took.
+        const recordChecksStart = (record) => {
+          const previous = report.reviewConvergence.checksStart;
+          if (previous && previous.detected && record.detected) return;
+          report.reviewConvergence.checksStart = record;
+        };
         const awaitChecksToStart = async () => {
           if (dryRun || pollIntervalMs <= 0 || checksStartTimeoutMs <= 0 || !prResult.number) return;
           const startedAt = Date.now();
@@ -1484,14 +1492,14 @@ async function runShipPr(options = {}, customExecutor = null) {
             }
             const waitedMs = Date.now() - startedAt;
             if (observed > 0) {
-              report.reviewConvergence.checksStart = { detected: true, waitedMs, polls };
+              recordChecksStart({ detected: true, waitedMs, polls });
               if (waitedMs >= 1000) {
                 log(`[sdw-ship-pr] ${observed} check(s) reported after ${waitedMs}ms; watching the pipeline.`);
               }
               return;
             }
             if (waitedMs + checksStartIntervalMs > checksStartTimeoutMs) {
-              report.reviewConvergence.checksStart = { detected: false, waitedMs, polls };
+              recordChecksStart({ detected: false, waitedMs, polls });
               warn(`[sdw-ship-pr] No check run started within ${checksStartTimeoutMs}ms; continuing with ${nativeWatch ? 'the native check watch' : 'the poll interval'}.`);
               return;
             }
@@ -1546,11 +1554,14 @@ async function runShipPr(options = {}, customExecutor = null) {
         const bucketOf = c => String(c.bucket || '').toLowerCase();
         const isFailedCheck = c => !isSupersededCheck(c) && (FAILED_CHECK_STATES.has(stateOf(c)) || FAILED_CHECK_STATES.has(bucketOf(c)));
         const isSupersededCheck = c => SUPERSEDED_CHECK_STATES.has(stateOf(c)) || SUPERSEDED_CHECK_STATES.has(bucketOf(c));
+        // Only known terminal pass states classify as passed (spec 00099);
+        // an unknown/non-terminal state stays pending, never passed.
+        const PASSED_CHECK_STATES = new Set(['pass', 'passed', 'success', 'successful', 'succeeded', 'neutral', 'skipped', 'skipping']);
         const checkClassOf = c => {
           if (isFailedCheck(c)) return 'failed';
           if (isSupersededCheck(c)) return 'superseded';
-          if (PENDING_CHECK_STATES.has(stateOf(c)) || PENDING_CHECK_STATES.has(bucketOf(c))) return 'pending';
-          return 'passed';
+          if (PASSED_CHECK_STATES.has(stateOf(c)) || PASSED_CHECK_STATES.has(bucketOf(c))) return 'passed';
+          return 'pending';
         };
         const maxPreemptions = Number.isFinite(Number(options.maxPreemptions ?? config.maxPreemptions))
           ? Math.max(0, Number(options.maxPreemptions ?? config.maxPreemptions))
@@ -1574,16 +1585,33 @@ async function runShipPr(options = {}, customExecutor = null) {
           }
 
           // Check CI and policies
-          const status = await provider.checkPrStatus(prResult.number);
-          const reviewThreads = await provider.listReviewThreads(prResult.number);
+          let status = await provider.checkPrStatus(prResult.number);
+          let reviewThreads = await provider.listReviewThreads(prResult.number);
 
           report.reviewConvergence.activeThreads = reviewThreads.activeCount;
 
           if (status.allPassed && reviewThreads.activeCount === 0) {
-            log('[sdw-ship-pr] All checks passed and 0 active review threads detected. Review converged successfully.');
-            converged = true;
-            report.reviewConvergence.converged = true;
-            break;
+            // Spec 00099: an all-pass snapshot can predate a check that is
+            // not associated with the PR head yet (a fast check passes while
+            // a slower Actions run has not appeared). Confirm stability
+            // after one settle wait (checks-start poll, native watch, or
+            // poll interval) and only converge when the confirmation
+            // snapshot still passes; otherwise fall through and process the
+            // confirmation snapshot as this round's status.
+            log('[sdw-ship-pr] All checks passed and 0 active review threads detected; confirming stability before declaring convergence.');
+            await waitForNextRound();
+            const confirmedStatus = await provider.checkPrStatus(prResult.number);
+            const confirmedThreads = await provider.listReviewThreads(prResult.number);
+            report.reviewConvergence.activeThreads = confirmedThreads.activeCount;
+            if (confirmedStatus.allPassed && confirmedThreads.activeCount === 0) {
+              log('[sdw-ship-pr] All checks passed and 0 active review threads detected. Review converged successfully.');
+              converged = true;
+              report.reviewConvergence.converged = true;
+              break;
+            }
+            warn('[sdw-ship-pr] Confirmation snapshot did not pass (late-associated or non-terminal checks); continuing convergence rounds.');
+            status = confirmedStatus;
+            reviewThreads = confirmedThreads;
           }
 
           const activeList = reviewThreads.threads.filter(t => !t.isResolved);
diff --git a/skills/sdw-spec/scripts/providers/ado.cjs b/skills/sdw-spec/scripts/providers/ado.cjs
index f20f6e2..a03b304 100644
--- a/skills/sdw-spec/scripts/providers/ado.cjs
+++ b/skills/sdw-spec/scripts/providers/ado.cjs
@@ -307,20 +307,10 @@ class AzureDevOpsProvider extends ScmProvider {
         return s === 'rejected' || s === 'broken' || s === 'failed';
       }).length;
 
-      let allPassed = policies.length > 0 && pendingCount === 0 && failedCount === 0;
-
-      // If no explicit policies, verify PR is active
-      if (policies.length === 0) {
-        try {
-          const showCmd = `az repos pr show --id ${prIdentifier} --output json`;
-          const showStdout = this.executor(showCmd);
-          const prData = JSON.parse(showStdout || '{}');
-          const status = String(prData.status || '').toLowerCase();
-          allPassed = status === 'active';
-        } catch (e) {
-          throw new Error(`Azure DevOps checkPrStatus could not verify PR ${prIdentifier}: ${e.message}`);
-        }
-      }
+      // Spec 00099: no policy associated with the PR yet is pending, not
+      // passed (mirrors the GitHub no-checks contract), even while the PR
+      // itself is active.
+      const allPassed = policies.length > 0 && pendingCount === 0 && failedCount === 0;
 
       return {
         checks: policies.map(p => ({
@@ -331,7 +321,7 @@ class AzureDevOpsProvider extends ScmProvider {
         allPassed,
         pendingCount,
         failedCount,
-        completed: pendingCount === 0
+        completed: policies.length > 0 && pendingCount === 0
       };
     } catch (err) {
       throw cliFailure('Azure DevOps checkPrStatus', err);
diff --git a/skills/sdw-spec/scripts/providers/github.cjs b/skills/sdw-spec/scripts/providers/github.cjs
index 2b28cd1..97968a3 100644
--- a/skills/sdw-spec/scripts/providers/github.cjs
+++ b/skills/sdw-spec/scripts/providers/github.cjs
@@ -304,7 +304,6 @@ class GitHubProvider extends ScmProvider {
           return { name: parts[0] || 'check', state: parts[1] || 'unknown', bucket: parts[1] || 'unknown' };
         });
       }
-      const pendingStates = new Set(['pending', 'in_progress', 'queued', 'waiting']);
       const failedStates = new Set([
         'fail',
         'failure',
@@ -314,12 +313,28 @@ class GitHubProvider extends ScmProvider {
         'action_required',
         'startup_failure'
       ]);
+      // Only known terminal pass states count as passed (spec 00099): an
+      // unknown/non-terminal state is pending, never a pass. Skipped and
+      // neutral are terminal GitHub conclusions that do not fail a check.
+      const passedStates = new Set([
+        'pass',
+        'passed',
+        'success',
+        'successful',
+        'succeeded',
+        'neutral',
+        'skipped',
+        'skipping'
+      ]);
       const checkState = c => String(c.state || '').toLowerCase();
       const checkBucket = c => String(c.bucket || '').toLowerCase();
+      const isFailedCheck = c => failedStates.has(checkState(c)) || failedStates.has(checkBucket(c));
+      const isPassedCheck = c => !isFailedCheck(c) && (passedStates.has(checkState(c)) || passedStates.has(checkBucket(c)));
 
-      const pendingCount = checks.filter(c => pendingStates.has(checkState(c)) || pendingStates.has(checkBucket(c))).length;
       // A cancelled check is not a passing check: count it as failed so allPassed cannot become true.
-      const failedCount = checks.filter(c => failedStates.has(checkState(c)) || failedStates.has(checkBucket(c))).length;
+      const failedCount = checks.filter(isFailedCheck).length;
+      const passedCount = checks.filter(isPassedCheck).length;
+      const pendingCount = checks.length - failedCount - passedCount;
       const allPassed = checks.length > 0 && pendingCount === 0 && failedCount === 0;
 
       return {
diff --git a/tests/sdw_ship_pr_convergence_checks.test.cjs b/tests/sdw_ship_pr_convergence_checks.test.cjs
new file mode 100644
index 0000000..cd57166
--- /dev/null
+++ b/tests/sdw_ship_pr_convergence_checks.test.cjs
@@ -0,0 +1,145 @@
+'use strict';
+
+// Spec 00099 / issue #129: sdw-ship-pr declared "All checks passed ... Review
+// converged successfully" ~6s after PR creation, while the Actions `test`
+// check was still running and later failed. Convergence must wait until the
+// checks associated with the PR head reach a terminal state; a snapshot taken
+// before a check is associated (or one reporting a non-terminal state) is
+// pending, not passed.
+
+const test = require('node:test');
+const assert = require('node:assert');
+const fs = require('fs');
+const path = require('path');
+const os = require('os');
+
+const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
+const { createScmProvider } = require('../skills/sdw-spec/scripts/scm_provider_contract.cjs');
+
+function setupTestWorkspace() {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ship-convergence-'));
+  const sdwDir = path.join(tmpDir, '.sdw');
+  fs.mkdirSync(path.join(sdwDir, 'state'), { recursive: true });
+  const config = {
+    scmProvider: 'github',
+    baseBranch: 'master',
+    pushDelivery: false,
+    scmCodeReviewEnabled: true,
+    requiredBuild: false,
+    runAllTests: false,
+    securityChecksEnabled: false
+  };
+  fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify(config, null, 2), 'utf8');
+  return { tmpDir, config };
+}
+
+// Fake SCM executor whose `gh pr checks` snapshots follow `script` in call
+// order (clamped at the last entry). Native watch stays off (the probe
+// returns no --exit-status help), so every snapshot comes from policy
+// polling: round reads and checksStart polls consume the script in order.
+function setupScriptedChecksWorkspace(script) {
+  const { tmpDir, config } = setupTestWorkspace();
+  const calls = [];
+  let call = 0;
+  const fakeExecutor = (cmd) => {
+    calls.push(cmd);
+    if (cmd.includes('pr checks --help')) return '';
+    if (cmd.includes('pr checks')) {
+      return JSON.stringify(script[Math.min(call++, script.length - 1)]);
+    }
+    if (cmd.includes('reviewThreads')) {
+      const fileMatch = cmd.match(/--input\s+"([^"]+)"/);
+      if (fileMatch && fs.existsSync(fileMatch[1])) {
+        const fileContent = fs.readFileSync(fileMatch[1], 'utf8');
+        if (!fileContent.includes('reviewThreads')) return '';
+      }
+      return JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes: [] } } } } });
+    }
+    if (cmd.includes('gh repo view')) {
+      return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
+    }
+    if (cmd.includes('gh pr list')) {
+      return JSON.stringify([{ number: 42, url: 'https://github.com/fake-owner/fake-repo/pull/42', headRefName: 'develop', baseRefName: 'master' }]);
+    }
+    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
+    if (cmd.includes('gh auth status')) return 'Logged in';
+    return '';
+  };
+  return { tmpDir, config, calls, fakeExecutor };
+}
+
+test('00099 AC1: convergence does not declare success before a late-associated check reaches a terminal state', async () => {
+  const lintPass = { name: 'lint', state: 'pass', bucket: 'pass', link: 'https://github.com/fake-owner/fake-repo/actions/runs/111/job/1' };
+  const testPending = { name: 'test', state: 'pending', bucket: 'pending', link: 'https://github.com/fake-owner/fake-repo/actions/runs/222/job/2' };
+  const testFail = { name: 'test', state: 'fail', bucket: 'fail', link: 'https://github.com/fake-owner/fake-repo/actions/runs/222/job/2' };
+  // Snapshot timeline (one entry per `gh pr checks` call, in order):
+  //   0: no check associated with the PR head yet (just after PR creation)
+  //   1: checksStart poll sees only the fast `lint` check
+  //   2: convergence round reads the pass-only snapshot; the `test` Actions
+  //      run is not associated yet, so this snapshot must not converge
+  //   3: `test` appears, still running
+  //   4: `test` reaches a terminal failed state
+  const script = [
+    [],
+    [lintPass],
+    [lintPass],
+    [lintPass, testPending],
+    [lintPass, testFail]
+  ];
+  const { tmpDir, config, fakeExecutor } = setupScriptedChecksWorkspace(script);
+  try {
+    const report = await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: 'develop',
+      base: 'master',
+      maxIterations: 4,
+      pollIntervalMs: 5,
+      checksStartTimeoutMs: 1000,
+      checksStartIntervalMs: 10
+    }, fakeExecutor);
+
+    assert.strictEqual(report.reviewConvergence.converged, false, 'A pass-only snapshot taken before the test check is associated must not converge');
+    assert.strictEqual(report.success, false, 'Delivery must not succeed while the late-associated test check failed');
+    assert.strictEqual(report.shipStatus, 'review_pending', 'The failing late-associated check leaves the PR pending review, not delivered');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00099 AC1: Azure DevOps checkPrStatus treats an empty policy list as pending, not passed', async () => {
+  const provider = createScmProvider('ado', {
+    executor: (cmd) => {
+      if (cmd.includes('policy list')) return '[]';
+      if (cmd.includes('pr show')) return JSON.stringify({ status: 'active' });
+      throw new Error(`Unexpected command: ${cmd}`);
+    }
+  });
+
+  const status = await provider.checkPrStatus(42);
+  assert.deepStrictEqual(status.checks, [], 'No policy is associated with the PR yet');
+  assert.strictEqual(status.allPassed, false, 'No associated policy yet is pending, not passed (mirrors the GitHub no-checks contract)');
+  assert.strictEqual(status.completed, false, 'No associated policy yet has not reached a terminal state');
+});
+
+test('00099 AC1: convergence does not pass a check whose state is not a known terminal pass', async () => {
+  const { tmpDir, config, fakeExecutor } = setupScriptedChecksWorkspace([
+    [{ name: 'test', state: 'unknown', bucket: 'unknown', link: 'https://github.com/fake-owner/fake-repo/actions/runs/222/job/2' }]
+  ]);
+  try {
+    const report = await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: 'develop',
+      base: 'master',
+      maxIterations: 2,
+      pollIntervalMs: 0
+    }, fakeExecutor);
+
+    assert.strictEqual(report.reviewConvergence.converged, false, 'An unknown/non-terminal check state must not converge as passed');
+    assert.strictEqual(report.success, false);
+    assert.strictEqual(report.shipStatus, 'review_pending');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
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
