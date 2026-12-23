# Conformance judge — 00108-us-146-retro-retro-002-sdw-ship-pr-merg

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (1)
- AC1: The system shall deliver requirements for remote work item #146: Retro RETRO-002: sdw-ship-pr merge must wait for required checks to settle (auto-merge semantics)

## Code diff (7 file(s), 35061 byte(s))

### Touched files
- skills/sdw-run/references/orchestrator_protocol.md
- skills/sdw-ship-pr/SKILL.md
- skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
- skills/sdw-spec/scripts/providers/github.cjs
- tests/sdw_retro_autonomous_candidates.test.cjs
- tests/sdw_ship_pr.test.cjs
- tests/sdw_ship_pr_merge_settle.test.cjs

```diff
diff --git a/skills/sdw-run/references/orchestrator_protocol.md b/skills/sdw-run/references/orchestrator_protocol.md
index 1a9f789..cdfb4b7 100644
--- a/skills/sdw-run/references/orchestrator_protocol.md
+++ b/skills/sdw-run/references/orchestrator_protocol.md
@@ -240,7 +240,7 @@ Step 8 delegates all final PR verification gates, remote publishing, SCM submiss
   - Remote branch pushing (`pushDelivery` or `--push`).
   - Pull request creation and idempotent reuse across SCM providers (`github`, `ado`, `none`). The PR base is `branching.integrationBranch`; an explicit `--base` and the legacy fallbacks keep lower priority.
   - Post-PR review convergence loop, remote CI polling, cooperative defect class fixing, and thread resolution.
-  - Opt-in merge after convergence (`--merge` / `--allow-merge`): one SCM merge command, fire and forget. The outcome is recorded in `steps[8].output.merge` and never changes the delivery result, because permissions, approvals, and branch rules are operator concerns.
+  - Opt-in merge after convergence (`--merge` / `--allow-merge`): settle-gated (provider checks terminal within the bound), GitHub `--auto` preferred, success only on observed MERGED. The outcome is recorded in `steps[8].output.merge`; a refused, unsettled, or unobserved merge records `awaiting_merge` (`shipStatus: "awaiting_merge"`, `success: false`) instead of an unqualified delivered verdict.
   - Post-merge synchronization when the pull request reaches `MERGED` and `branching.syncWorkBranchAfterMerge` is `true`: switch to the work lane, fast-forward it to the integration lane, then push it when `branching.pushSyncedWorkBranch` is `true`. A dirty tree or a non-fast-forward leaves every local branch untouched and records `branchingSync.status: "blocked"` with the reason; the delivery still succeeds.
 - **Orchestrator Lifecycle Finalization:**
   - Consumes structured JSON report from `sdw-ship-pr`.
diff --git a/skills/sdw-ship-pr/SKILL.md b/skills/sdw-ship-pr/SKILL.md
index d18ffe5..23aebe0 100644
--- a/skills/sdw-ship-pr/SKILL.md
+++ b/skills/sdw-ship-pr/SKILL.md
@@ -38,7 +38,7 @@ Parameters:
 - `--body <string>`: Custom PR description body.
 - `--push`: Force push active branch to remote origin before PR creation. A dirty working tree is committed first (`chore(delivery): include pending working-tree changes`, override with `dirtyCommitMessage` in config) so the pushed branch carries the delivered work.
 - `--poll-pr`: Enable post-PR review polling and convergence loop.
-- `--merge` / `--allow-merge`: After review convergence, ask the SCM CLI to merge the pull request (`gh pr merge <n> --merge` or `az repos pr update --id <n> --status completed`). Fire and forget: the outcome is recorded but never fails the delivery, because permissions, pending approvals, and branch rules are outside this skill's contract. Default: off.
+- `--merge` / `--allow-merge`: After review convergence, gate on required-check settlement (bounded by `--merge-settle-timeout`, default `30000`, spaced by `--merge-poll-interval`, default `--poll-interval`), then merge preferring GitHub auto-merge (`gh pr merge <n> --merge --auto`; ADO completes the PR). Success is recorded only once MERGED is observed; a refusal, unsettled checks, or an unobserved merge maps to `awaiting_merge` instead of delivered. Default: off.
 - `--max-iterations <n>`: Review convergence ceiling (default `3`).
 - `--poll-interval <ms>`: Fallback wait between convergence rounds when native watch is unavailable (default `20000`).
 - `--checks-start-timeout <ms>`: How long to wait for the provider to report the first check run after a push before falling back to watch/polling (default `30000`, `0` disables the wait).
@@ -105,11 +105,11 @@ When the working tree is dirty, the host agent (LLM) selects what belongs to thi
 3. **Concurrent-push adaptation:** Cancelled/superseded CI checks (`cancelled`, `cancel`) are waited out, never treated as failures; terminal states (`timed_out`, `startup_failure`) stay on the fixer/blocker path. When a newer run replaces the observed one, the loop resets its round window (up to `--max-preemptions` times) and follows the latest status instead of halting.
 - Done when: Active threads resolved with explanatory comments after push and CI checks green, or iteration ceiling reached with status recorded.
 
-### Step 5b: Optional Merge (opt-in, fire and forget)
+### Step 5b: Optional Merge (opt-in, settle-gated)
 1. Apply only when `--merge` / `--allow-merge` is passed, the review converged, and a pull request exists.
-2. Call `provider.mergePullRequest({ prNumber })` once and record `merge: { requested, attempted, ok, reason, error, durationMs }` in the report and in `steps[8].output.merge` when a run state is used.
-3. Never throw, retry, or fail delivery on a merge error: missing permissions, pending approvals, or unmet branch rules are the operator's concern. Skip with a recorded reason when the merge cannot apply (dry-run, no PR, review did not converge, SCM provider disabled).
-- Done when: The merge was attempted at most once and its outcome or skip reason is recorded.
+2. Poll `provider.checkPrStatus(prNumber)` until the reported checks are terminal, bounded by `--merge-settle-timeout` (default `30000`) and spaced by `--merge-poll-interval` (default `--poll-interval`); late-associating required checks are included in that wait. Then call `provider.mergePullRequest({ prNumber, auto: true })` once on GitHub (ADO receives no `auto`) and observe the result with `provider.isPullRequestMerged(prNumber)`.
+3. Record `merge: { requested, attempted, ok, status, settled, reason, error, durationMs }` in the report and in `steps[8].output.merge` when a run state is used. Observed MERGED records `status: "merged"` and `ok: true`; a refused merge, checks unsettled at the bound, or an accepted merge not yet observed MERGED records `status: "awaiting_merge"`, `shipStatus: "awaiting_merge"`, and `success: false`. Skip with a recorded reason when the merge cannot apply (dry-run, no PR, review did not converge or is disabled, SCM provider disabled); a skip never changes the delivery result.
+- Done when: The merge was attempted at most once after the settle gate and its observed outcome or skip reason is recorded.
 
 ### Step 6: Delivery Outcome & State Persistence
 1. Record PR URL, PR number, ship status, and review convergence results.
diff --git a/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs b/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
index b4846fe..dc63dae 100644
--- a/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
+++ b/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
@@ -434,6 +434,12 @@ function parseArgs(args) {
     } else if (arg === '--checks-start-interval' && args[i + 1]) {
       const parsedStartInterval = parseInt(args[++i], 10);
       options.checksStartIntervalMs = Number.isFinite(parsedStartInterval) && parsedStartInterval >= 0 ? parsedStartInterval : 5000;
+    } else if (arg === '--merge-settle-timeout' && args[i + 1]) {
+      const parsedTimeout = parseInt(args[++i], 10);
+      options.mergeSettleTimeoutMs = Number.isFinite(parsedTimeout) && parsedTimeout >= 0 ? parsedTimeout : 30000;
+    } else if (arg === '--merge-poll-interval' && args[i + 1]) {
+      const parsedInterval = parseInt(args[++i], 10);
+      options.mergePollIntervalMs = Number.isFinite(parsedInterval) && parsedInterval >= 0 ? parsedInterval : 20000;
     } else if (arg === '--max-preemptions' && args[i + 1]) {
       const parsedPreemptions = parseInt(args[++i], 10);
       options.maxPreemptions = Number.isFinite(parsedPreemptions) && parsedPreemptions >= 0 ? parsedPreemptions : 3;
@@ -1932,11 +1938,13 @@ async function runShipPr(options = {}, customExecutor = null) {
       }
     }
 
-    // Step 4.5: Optional merge (opt-in, fire and forget)
-    // `--merge` / `--allow-merge` asks the SCM CLI to merge the converged pull
-    // request. The outcome is advisory: missing permissions, approvals, or
-    // unmet branch rules are outside this skill's contract and must never fail
-    // the delivery.
+    // Step 4.5: Optional merge (opt-in, spec 00108)
+    // `--merge` / `--allow-merge` merges the converged pull request only after
+    // its required checks settle (bounded wait on provider checkPrStatus).
+    // GitHub prefers `--auto` so branch rules queue the merge instead of
+    // refusing it outright. Success is recorded only once the MERGED state is
+    // observed; a refusal, unsettled checks, or an unobserved merge maps to
+    // `awaiting_merge` and is never an unqualified delivered verdict.
     if (options.merge) {
       const mergePrNumber = report.pullRequest ? report.pullRequest.number : null;
       const convergedOk = Boolean(report.reviewConvergence && report.reviewConvergence.converged);
@@ -1957,14 +1965,80 @@ async function runShipPr(options = {}, customExecutor = null) {
         const mergeStartedAt = Date.now();
         try {
           const mergeProvider = providerEarly || scmContract.createScmProvider(scmProviderName, { executor });
-          const mergeResult = await mergeProvider.mergePullRequest({ prNumber: mergePrNumber });
-          report.merge.ok = true;
-          report.merge.result = mergeResult;
-          log(`[sdw-ship-pr] Merge command accepted for PR #${mergePrNumber} (fire and forget).`);
+          const isGitHubProvider = ['github', 'gh'].includes(String(scmProviderName || '').toLowerCase());
+          const mergePollIntervalMs = options.mergePollIntervalMs !== undefined && Number.isFinite(Number(options.mergePollIntervalMs))
+            ? Math.max(0, Number(options.mergePollIntervalMs))
+            : (options.pollIntervalMs !== undefined && Number.isFinite(Number(options.pollIntervalMs))
+              ? Math.max(0, Number(options.pollIntervalMs))
+              : 20000);
+          const mergeSettleTimeoutMs = options.mergeSettleTimeoutMs !== undefined && Number.isFinite(Number(options.mergeSettleTimeoutMs))
+            ? Math.max(0, Number(options.mergeSettleTimeoutMs))
+            : 30000;
+          // Required-check settlement: the provider reports every check for the
+          // PR head in a terminal state (none pending), including checks that
+          // associate only after convergence declared the PR delivered-ready.
+          const checksTerminal = (status) => {
+            if (!status || !Array.isArray(status.checks) || status.checks.length === 0) return false;
+            if (typeof status.completed === 'boolean') return status.completed;
+            if (typeof status.pendingCount === 'number') return status.pendingCount === 0;
+            return status.allPassed === true;
+          };
+          let settled = false;
+          const settleStartedAt = Date.now();
+          while (true) {
+            let status = null;
+            try {
+              status = await mergeProvider.checkPrStatus(mergePrNumber);
+            } catch (statusErr) {
+              status = null;
+            }
+            if (checksTerminal(status)) {
+              settled = true;
+              break;
+            }
+            if (Date.now() - settleStartedAt + mergePollIntervalMs > mergeSettleTimeoutMs) break;
+            await new Promise(r => setTimeout(r, mergePollIntervalMs));
+          }
+          report.merge.settled = settled;
+          if (!settled && !isGitHubProvider) {
+            // No auto-merge equivalent to queue behind unsettled checks: never
+            // issue a plain complete while required checks are still running.
+            report.merge.ok = false;
+            report.merge.status = 'awaiting_merge';
+            report.merge.error = `required checks did not settle within ${mergeSettleTimeoutMs}ms`;
+            warn(`[sdw-ship-pr] Merge for PR #${mergePrNumber} is awaiting_merge: ${report.merge.error}.`);
+          } else {
+            const mergeResult = await mergeProvider.mergePullRequest({
+              prNumber: mergePrNumber,
+              ...(isGitHubProvider ? { auto: true } : {})
+            });
+            let observedMerged = false;
+            if (mergeProvider && typeof mergeProvider.isPullRequestMerged === 'function') {
+              try {
+                observedMerged = Boolean(await mergeProvider.isPullRequestMerged(mergePrNumber));
+              } catch (observeErr) {
+                observedMerged = false;
+              }
+            }
+            report.merge.result = mergeResult;
+            if (observedMerged) {
+              report.merge.ok = true;
+              report.merge.status = 'merged';
+              log(`[sdw-ship-pr] Merge observed MERGED for PR #${mergePrNumber}.`);
+            } else {
+              report.merge.ok = false;
+              report.merge.status = 'awaiting_merge';
+              report.merge.error = settled
+                ? `merge for PR #${mergePrNumber} was accepted but the MERGED state was not observed`
+                : `required checks did not settle within ${mergeSettleTimeoutMs}ms and the MERGED state was not observed`;
+              warn(`[sdw-ship-pr] Merge for PR #${mergePrNumber} is awaiting_merge: ${report.merge.error}.`);
+            }
+          }
         } catch (mergeErr) {
           report.merge.ok = false;
+          report.merge.status = 'awaiting_merge';
           report.merge.error = mergeErr.message;
-          warn(`[sdw-ship-pr] Merge attempt for PR #${mergePrNumber} did not complete (${mergeErr.message}). Ignored by design: permissions, approvals, and branch rules are outside this skill's contract.`);
+          warn(`[sdw-ship-pr] Merge attempt for PR #${mergePrNumber} did not complete (${mergeErr.message}); recorded as awaiting_merge.`);
         }
         report.merge.durationMs = Date.now() - mergeStartedAt;
       }
@@ -1972,6 +2046,10 @@ async function runShipPr(options = {}, customExecutor = null) {
       if (report.merge.reason) {
         log(`[sdw-ship-pr] Merge skipped: ${report.merge.reason}.`);
       }
+      if (report.merge.status === 'awaiting_merge') {
+        report.shipStatus = 'awaiting_merge';
+        report.success = false;
+      }
     }
 
     // Step 4.6: Post-merge work-lane synchronization (spec 00040 AC12/AC13).
diff --git a/skills/sdw-spec/scripts/providers/github.cjs b/skills/sdw-spec/scripts/providers/github.cjs
index f947bbf..38506f7 100644
--- a/skills/sdw-spec/scripts/providers/github.cjs
+++ b/skills/sdw-spec/scripts/providers/github.cjs
@@ -619,11 +619,18 @@ class GitHubProvider extends ScmProvider {
   }
 
   /**
-   * Merges a pull request with the GitHub CLI. Callers treat the outcome as
-   * advisory: permissions and branch protection are outside this contract.
+   * Merges a pull request with the GitHub CLI, optionally enabling GitHub
+   * auto-merge (`auto: true` appends `--auto`). Callers verify the result
+   * with isPullRequestMerged: an accepted command is not proof of a merge.
    */
   async mergePullRequest(options = {}) {
-    const { prNumber, method = 'merge', deleteBranch = false, dryRun = false } = options;
+    const { prNumber, method = 'merge', deleteBranch = false, auto = false, dryRun = false } = options;
+    if (typeof auto !== 'boolean') {
+      throw new Error(`auto must be a boolean for GitHub merge: ${auto}`);
+    }
+    if (!['merge', 'squash', 'rebase'].includes(method)) {
+      throw new Error(`Invalid merge method "${method}": expected "merge", "squash", or "rebase".`);
+    }
     if (!prNumber) {
       throw new Error('prNumber is required to merge a GitHub pull request.');
     }
@@ -632,12 +639,13 @@ class GitHubProvider extends ScmProvider {
     }
     const strategy = method === 'squash' ? '--squash' : (method === 'rebase' ? '--rebase' : '--merge');
     if (dryRun) {
-      return { merged: true, dryRun: true, prNumber: Number(prNumber), method };
+      return { merged: true, dryRun: true, prNumber: Number(prNumber), method, auto };
     }
+    const autoFlag = auto ? ' --auto' : '';
     const deleteFlag = deleteBranch ? ' --delete-branch' : '';
     try {
-      this.executor(`gh pr merge ${prNumber} ${strategy}${deleteFlag}`);
-      return { merged: true, dryRun: false, prNumber: Number(prNumber), method };
+      this.executor(`gh pr merge ${prNumber} ${strategy}${autoFlag}${deleteFlag}`);
+      return { merged: true, dryRun: false, prNumber: Number(prNumber), method, auto };
     } catch (err) {
       throw cliFailure('GitHub mergePullRequest', err);
     }
diff --git a/tests/sdw_retro_autonomous_candidates.test.cjs b/tests/sdw_retro_autonomous_candidates.test.cjs
index 3c1f4ab..57a0741 100644
--- a/tests/sdw_retro_autonomous_candidates.test.cjs
+++ b/tests/sdw_retro_autonomous_candidates.test.cjs
@@ -658,6 +658,7 @@ test('AC9: when sdw-ship-pr completes a pull request merge and updates run state
         }
       }
     }
+    if (cmd.includes('gh pr view') && cmd.includes('--json state')) return 'MERGED';
     if (cmd.includes('pr checks')) return JSON.stringify([{ name: 'ci/build', state: 'pass', bucket: 'pass' }]);
     if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
     if (cmd.includes('gh pr list')) {
diff --git a/tests/sdw_ship_pr.test.cjs b/tests/sdw_ship_pr.test.cjs
index 8ac2b01..a12fc54 100644
--- a/tests/sdw_ship_pr.test.cjs
+++ b/tests/sdw_ship_pr.test.cjs
@@ -938,6 +938,7 @@ function setupMergeWorkspace(options = {}) {
         }
       }
     }
+    if (cmd.includes('gh pr view') && cmd.includes('--json state')) return 'MERGED';
     if (cmd.includes('pr checks')) return JSON.stringify([{ name: 'ci/build', state: 'pass', bucket: 'pass' }]);
     if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
     if (cmd.includes('gh pr list')) {
@@ -1032,7 +1033,7 @@ test('sdw-ship-pr - --merge merges the PR after convergence and records the outc
     assert.strictEqual(report.merge.attempted, true, 'Merge is attempted once converged');
     assert.strictEqual(report.merge.ok, true);
     assert.strictEqual(report.merge.reason, null);
-    assert.ok(calls.some(c => c === 'gh pr merge 42 --merge'), 'The SCM merge command was issued');
+    assert.ok(calls.some(c => c.startsWith('gh pr merge 42') && c.includes('--auto')), 'The SCM merge command was issued with --auto');
     assert.strictEqual(report.success, true, 'Delivery stays successful');
     assert.strictEqual(report.shipStatus, 'delivered');
   } finally {
@@ -1115,7 +1116,7 @@ test('sdw-ship-pr - CR-001 (round 4): failure path tags the Step 8 entry stepFai
   }
 });
 
-test('sdw-ship-pr - a failing merge is recorded but never fails the delivery', async () => {
+test('sdw-ship-pr - a failing merge is recorded as awaiting_merge, not delivered (00108 AC1)', async () => {
   const { tmpDir, config, calls, fakeExecutor } = setupMergeWorkspace({ mergeFailure: 'Pull request is not mergeable: required status check pending' });
   try {
     const report = await sdwShipPr.runShipPr({
@@ -1131,8 +1132,9 @@ test('sdw-ship-pr - a failing merge is recorded but never fails the delivery', a
     assert.strictEqual(report.merge.attempted, true);
     assert.strictEqual(report.merge.ok, false, 'The failure is recorded');
     assert.match(report.merge.error, /not mergeable/, 'The CLI message is preserved for audit');
-    assert.strictEqual(report.success, true, 'Fire and forget: delivery still succeeds');
-    assert.strictEqual(report.shipStatus, 'delivered');
+    assert.strictEqual(report.success, false, 'A refused merge is not a successful delivery');
+    assert.strictEqual(report.merge.status, 'awaiting_merge', 'A refused merge maps to awaiting_merge');
+    assert.strictEqual(report.shipStatus, 'awaiting_merge', 'A refused merge must not coexist with an unqualified delivered verdict');
     assert.ok(calls.some(c => c.startsWith('gh pr merge')), 'The merge was still attempted');
   } finally {
     fs.rmSync(tmpDir, { recursive: true, force: true });
diff --git a/tests/sdw_ship_pr_merge_settle.test.cjs b/tests/sdw_ship_pr_merge_settle.test.cjs
new file mode 100644
index 0000000..2cad2fb
--- /dev/null
+++ b/tests/sdw_ship_pr_merge_settle.test.cjs
@@ -0,0 +1,307 @@
+'use strict';
+
+// Spec 00108 / issue #146 (Retro RETRO-002): sdw-ship-pr's `--merge` issued
+// `gh pr merge` immediately after convergence and recorded a policy refusal
+// (`ok: false`, "add the `--auto` flag") under an unqualified `delivered`
+// verdict while required checks (`test`, `review`) had not yet settled.
+//
+// Contract asserted here (AC1):
+// - Before merging, ship-pr gates on required-check settlement: it polls
+//   `provider.checkPrStatus` until the required checks for the PR head are
+//   terminal, including checks that associate only after convergence.
+//   The settle wait is bounded by `mergeSettleTimeoutMs` and spaced by
+//   `mergePollIntervalMs` (falling back to `pollIntervalMs`).
+// - For GitHub, the merge prefers auto-merge: `mergePullRequest({ auto:
+//   true })` issues `gh pr merge <n> --merge --auto`, and ship-pr passes
+//   `auto: true`. A plain `--merge` without `--auto` is never issued by
+//   ship-pr. Success is recorded only after the merged state is observed
+//   (`isPullRequestMerged`), not when the merge command is merely accepted.
+// - A refused merge, checks that never settle, or an auto-merge that is
+//   not yet observed MERGED maps to `awaiting_merge`
+//   (`report.shipStatus === 'awaiting_merge'` and
+//   `report.merge.status === 'awaiting_merge'`, `report.success === false`),
+//   never to an unqualified `delivered`/`completed` verdict.
+// - Malformed merge options are rejected with descriptive errors.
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
+const LINT_PASS = { name: 'lint', state: 'pass', bucket: 'pass', link: 'https://github.com/fake-owner/fake-repo/actions/runs/111/job/1' };
+const TEST_PASS = { name: 'test', state: 'pass', bucket: 'pass', link: 'https://github.com/fake-owner/fake-repo/actions/runs/222/job/2' };
+const TEST_PENDING = { name: 'test', state: 'pending', bucket: 'pending', link: 'https://github.com/fake-owner/fake-repo/actions/runs/222/job/2' };
+
+function setupTestWorkspace() {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ship-merge-settle-'));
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
+function writeRunState(tmpDir, runId, state) {
+  const stateFilePath = path.join(tmpDir, '.sdw', 'state', `${runId}.state.json`);
+  fs.writeFileSync(stateFilePath, JSON.stringify(state, null, 2), 'utf8');
+  return stateFilePath;
+}
+
+// `pr checks` snapshots follow `script` in call order (clamped at the last
+// entry). With pollIntervalMs: 0 the convergence loop reads exactly two
+// snapshots (round + confirmation) before declaring convergence, so script
+// entries from index 2 onward are what a merge gate observes. Native watch
+// stays off (the probe returns no --exit-status help).
+function setupScriptedWorkspace(script, options = {}) {
+  const { tmpDir, config } = setupTestWorkspace();
+  const calls = [];
+  const mergeEvents = [];
+  let checksCalls = 0;
+  const fakeExecutor = (cmd) => {
+    calls.push(cmd);
+    if (cmd.includes('gh run watch --help')) return '';
+    if (cmd.includes('gh pr merge')) {
+      mergeEvents.push({ cmd, checksCalls });
+      if (options.mergeFailure) {
+        const err = new Error(options.mergeFailure);
+        err.stderr = options.mergeFailure;
+        throw err;
+      }
+      return '';
+    }
+    if (cmd.includes('gh pr view') && cmd.includes('--json state')) {
+      return options.prState || 'MERGED';
+    }
+    if (cmd.includes('pr checks --help')) return '';
+    if (cmd.includes('pr checks')) {
+      return JSON.stringify(script[Math.min(checksCalls++, script.length - 1)]);
+    }
+    if (cmd.includes('reviewThreads')) {
+      const fileMatch = cmd.match(/--input\s+"([^"]+)"/);
+      if (fileMatch && fs.existsSync(fileMatch[1])) {
+        const fileContent = fs.readFileSync(fileMatch[1], 'utf8');
+        if (!fileContent.includes('reviewThreads')) return '';
+      }
+      return JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes: [] } } } } });
+    }
+    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
+    if (cmd.includes('gh pr list')) return JSON.stringify([{ number: 42, url: 'https://github.com/fake-owner/fake-repo/pull/42', headRefName: 'develop', baseRefName: 'master' }]);
+    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
+    if (cmd.includes('gh auth status')) return 'Logged in';
+    return '';
+  };
+  return { tmpDir, config, calls, mergeEvents, fakeExecutor };
+}
+
+test('00108 AC1: GitHub mergePullRequest with auto:true enables GitHub auto-merge (--auto)', async () => {
+  const issued = [];
+  const provider = createScmProvider('github', { executor: (cmd) => { issued.push(cmd); return ''; } });
+
+  await provider.mergePullRequest({ prNumber: 42, auto: true });
+  assert.strictEqual(issued[0], 'gh pr merge 42 --merge --auto', 'auto:true appends --auto so GitHub merges once branch rules are satisfied');
+
+  await provider.mergePullRequest({ prNumber: 7, method: 'squash', auto: true });
+  assert.strictEqual(issued[issued.length - 1], 'gh pr merge 7 --squash --auto', 'auto:true combines with the requested merge method');
+
+  const dryProvider = createScmProvider('github', { executor: () => { throw new Error('must not run'); } });
+  const dryResult = await dryProvider.mergePullRequest({ prNumber: 42, auto: true, dryRun: true });
+  assert.strictEqual(dryResult.dryRun, true, 'Dry-run never invokes the CLI, with or without auto');
+});
+
+test('00108 AC1: mergePullRequest rejects malformed options with descriptive errors', async () => {
+  const provider = createScmProvider('github', { executor: () => '' });
+
+  await assert.rejects(
+    () => provider.mergePullRequest({ prNumber: 42, auto: 'yes' }),
+    /auto.*boolean/i,
+    'A non-boolean auto option is rejected by name'
+  );
+
+  await assert.rejects(
+    () => provider.mergePullRequest({ prNumber: 42, method: 'bogus' }),
+    /method/i,
+    'An unknown merge method is rejected instead of silently falling back to --merge'
+  );
+
+  await assert.rejects(
+    () => provider.mergePullRequest({ prNumber: '42; echo injected', auto: true }),
+    /prNumber.*numeric/i,
+    'A non-numeric PR number is rejected even with auto enabled'
+  );
+});
+
+test('00108 AC1: merge waits for a late-associating required check to settle, prefers --auto, and records success only once MERGED is observed', async () => {
+  const script = [
+    [LINT_PASS],               // convergence round
+    [LINT_PASS],               // confirmation snapshot -> converged
+    [LINT_PASS, TEST_PENDING], // merge gate: required `test` check appears late, still running
+    [LINT_PASS, TEST_PENDING], // merge gate: still running
+    [LINT_PASS, TEST_PASS]     // merge gate: settled terminal pass
+  ];
+  const { tmpDir, config, calls, mergeEvents, fakeExecutor } = setupScriptedWorkspace(script, { prState: 'MERGED' });
+  try {
+    const report = await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: 'develop',
+      base: 'master',
+      maxIterations: 1,
+      pollIntervalMs: 0,
+      merge: true,
+      mergePollIntervalMs: 5,
+      mergeSettleTimeoutMs: 5000
+    }, fakeExecutor);
+
+    assert.strictEqual(report.reviewConvergence.converged, true, 'Review converged before the merge gate');
+    assert.strictEqual(mergeEvents.length, 1, 'Exactly one merge attempt is issued');
+    assert.ok(
+      mergeEvents[0].checksCalls >= 5,
+      `Merge is attempted only after the gate polled through the pending snapshots to the settled one (issued after ${mergeEvents[0].checksCalls} check poll(s))`
+    );
+    assert.match(mergeEvents[0].cmd, /gh pr merge 42 /, 'The merge targets the converged PR');
+    assert.ok(mergeEvents[0].cmd.includes('--auto'), 'ship-pr prefers GitHub auto-merge (--auto) for the merge attempt');
+
+    const mergeIndex = calls.indexOf(mergeEvents[0].cmd);
+    const observedIndex = calls.findIndex((c, i) => i > mergeIndex && c.includes('gh pr view') && c.includes('--json state'));
+    assert.ok(observedIndex > mergeIndex, 'The merged state is observed after the merge command, before success is recorded');
+
+    assert.strictEqual(report.merge.attempted, true);
+    assert.strictEqual(report.merge.ok, true, 'Observed MERGED records merge success');
+    assert.strictEqual(report.shipStatus, 'delivered');
+    assert.strictEqual(report.success, true);
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00108 AC1: a refused merge maps to awaiting_merge in the report and run state, never unqualified delivered/completed', async () => {
+  const refusal = 'the base branch policy prohibits the merge: add the `--auto` flag to enable auto-merge';
+  const { tmpDir, config, mergeEvents, fakeExecutor } = setupScriptedWorkspace(
+    [[LINT_PASS, TEST_PASS]],
+    { mergeFailure: refusal }
+  );
+  const runId = 'run-merge-refusal';
+  const stateFilePath = writeRunState(tmpDir, runId, {
+    runId,
+    status: 'in_progress',
+    score: 9,
+    steps: {
+      4: { step: 4, name: 'code_review', status: 'completed' },
+      6: { step: 6, name: 'conformance_score', status: 'completed' },
+      7: { step: 7, name: 'delegated_review', status: 'completed' },
+      8: { step: 8, name: 'pr_preparation', status: 'in_progress' }
+    }
+  });
+  try {
+    const report = await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: 'develop',
+      base: 'master',
+      runId,
+      maxIterations: 1,
+      pollIntervalMs: 0,
+      merge: true,
+      mergePollIntervalMs: 5,
+      mergeSettleTimeoutMs: 5000
+    }, fakeExecutor);
+
+    assert.strictEqual(mergeEvents.length, 1, 'The settled merge was attempted once');
+    assert.strictEqual(report.merge.attempted, true);
+    assert.strictEqual(report.merge.ok, false, 'The refusal is recorded');
+    assert.match(report.merge.error, /base branch policy/, 'The provider refusal is preserved for audit');
+
+    assert.strictEqual(report.merge.status, 'awaiting_merge', 'A refused merge is awaiting_merge, not a silent ok:false');
+    assert.strictEqual(report.shipStatus, 'awaiting_merge', 'A refused merge must not coexist with an unqualified delivered verdict');
+    assert.strictEqual(report.success, false, 'A refused merge is not a successful delivery');
+
+    const saved = JSON.parse(fs.readFileSync(stateFilePath, 'utf8'));
+    assert.strictEqual(saved.steps[8].output.shipStatus, 'awaiting_merge', 'Run state records awaiting_merge for the refused merge');
+    assert.strictEqual(saved.steps[8].output.merge.status, 'awaiting_merge', 'Run state merge output records awaiting_merge');
+    assert.notStrictEqual(saved.status, 'completed', 'Run state must not be completed while the merge was refused');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00108 AC1: an accepted auto-merge that is not yet observed MERGED stays awaiting_merge', async () => {
+  const { tmpDir, config, calls, mergeEvents, fakeExecutor } = setupScriptedWorkspace(
+    [[LINT_PASS, TEST_PASS]],
+    { prState: 'OPEN' }
+  );
+  try {
+    const report = await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: 'develop',
+      base: 'master',
+      maxIterations: 1,
+      pollIntervalMs: 0,
+      merge: true,
+      mergePollIntervalMs: 5,
+      mergeSettleTimeoutMs: 5000
+    }, fakeExecutor);
+
+    assert.strictEqual(mergeEvents.length, 1, 'The settled merge was attempted once');
+    assert.ok(mergeEvents[0].cmd.includes('--auto'), 'ship-pr prefers GitHub auto-merge (--auto) for the merge attempt');
+    const mergeIndex = calls.indexOf(mergeEvents[0].cmd);
+    assert.ok(
+      calls.some((c, i) => i > mergeIndex && c.includes('gh pr view') && c.includes('--json state')),
+      'The merged state is observed after the merge command'
+    );
+
+    assert.notStrictEqual(report.merge.ok, true, 'An accepted but unobserved merge is not recorded as success');
+    assert.strictEqual(report.merge.status, 'awaiting_merge', 'Auto-merge pending observation is awaiting_merge');
+    assert.strictEqual(report.shipStatus, 'awaiting_merge', 'Unobserved auto-merge must not be delivered');
+    assert.strictEqual(report.success, false);
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00108 AC1: required checks that never settle within the bound map to awaiting_merge without a plain merge', { timeout: 30000 }, async () => {
+  const script = [
+    [LINT_PASS],               // convergence round
+    [LINT_PASS],               // confirmation snapshot -> converged
+    [LINT_PASS, TEST_PENDING]  // merge gate: required check never settles (clamped)
+  ];
+  const { tmpDir, config, mergeEvents, fakeExecutor } = setupScriptedWorkspace(script, { prState: 'OPEN' });
+  try {
+    const startedAt = Date.now();
+    const report = await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: 'develop',
+      base: 'master',
+      maxIterations: 1,
+      pollIntervalMs: 0,
+      merge: true,
+      mergePollIntervalMs: 10,
+      mergeSettleTimeoutMs: 300
+    }, fakeExecutor);
+    const elapsedMs = Date.now() - startedAt;
+
+    assert.ok(elapsedMs < 15000, `The merge settle wait is bounded by mergeSettleTimeoutMs (elapsed ${elapsedMs}ms)`);
+    assert.strictEqual(report.merge.status, 'awaiting_merge', 'Unsettled required checks at the bound are awaiting_merge');
+    assert.strictEqual(report.shipStatus, 'awaiting_merge', 'Unsettled required checks must not be delivered');
+    assert.strictEqual(report.success, false);
+    assert.notStrictEqual(report.merge.ok, true);
+    for (const event of mergeEvents) {
+      assert.ok(event.cmd.includes('--auto'), 'No plain merge is issued while required checks are unsettled; only --auto may be enabled');
+    }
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
