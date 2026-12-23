# Conformance judge — 00095-fix-sdw-batch-to-await-pull-request-conv

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (8)
- AC1: When `automation.autoMerge` is enabled and a delegated run completes with an open pull request, the system shall record the queue item as `awaiting_merge`, pause the batch manifest, and shall not delegate the next queued spec.
- AC2: When `sdw-batch resume` runs, the system shall reconcile each `awaiting_merge` item against the observed pull-request state, and an observed `MERGED` state shall clear the item without re-executing its run.
- AC3: When the batch delegates the next spec after a merge, the system shall create its feature branch from the synchronized work-branch tip containing every previously merged queue item.
- AC4: If the awaited pull request has failing required checks, unresolved blocking review threads, or a refused merge, then the system shall keep the item in `awaiting_merge` (or halt the queue under the failure policy) naming the pull request and the blocking reason, and shall not advance silently.
- AC5: While `automation.autoMerge` is disabled, the system shall advance on run completion as today, recording the open pull request number and state on the queue item.
- AC6: The system shall record the Step 8 merge attempt outcome (requested, attempted, ok, reason) and the observed merged state in run state, so batch reconciliation reads recorded facts instead of re-deriving them.
- AC7: The batch summary and `sdw-batch status` shall show `awaiting_merge` items with their pull request number and observed state.
- AC8: The sdw-batch test suites shall cover the `awaiting_merge` pause, resume-after-merge advancement with a synced base for the next branch, halt on failed checks or refused merge, and autoMerge-disabled advancement, and the full `npm test` suite shall pass.

## Code diff (6 file(s), 75012 byte(s))

### Touched files
- skills/sdw-batch/SKILL.md
- skills/sdw-batch/references/batch_protocol.md
- skills/sdw-batch/scripts/batch_queue.cjs
- skills/sdw-batch/scripts/sdw_batch.cjs
- skills/sdw-run/scripts/sdw_run.cjs
- tests/sdw_batch_awaiting_merge.test.cjs

```diff
diff --git a/skills/sdw-batch/SKILL.md b/skills/sdw-batch/SKILL.md
index 22a662c..5b596fa 100644
--- a/skills/sdw-batch/SKILL.md
+++ b/skills/sdw-batch/SKILL.md
@@ -28,7 +28,8 @@ Coordinates a queue of specifications. Each item runs through the complete `sdw-
 - One delegated run at a time: `sdw-run run <spec>` and wait for its exit code.
 - Specs recorded as `completed` or `archived` in `index.specs.md` are skipped (`already_implemented`) before delegation, including on resume. `sdw-batch` never refines; a delivered spec is refined only by an explicit `sdw-run run <spec> --second-pass`.
 - Exit `0` completes the item and advances; exit `4` or `5` pauses the queue with the item's `runId` recorded.
-- `resume` continues the paused run through `sdw-run resume --run-id`; a run that already completed is reconciled without re-execution.
+- With `automation.autoMerge` enabled, exit `0` with an open pull request does not complete the item: it is recorded as `awaiting_merge` (with pull request number and state), the manifest pauses, and the next spec is not delegated. A pull request already observed `MERGED` advances normally.
+- `resume` continues the paused run through `sdw-run resume --run-id`; a run that already completed is reconciled without re-execution. An `awaiting_merge` item is reconciled against the observed pull-request state: `MERGED` clears it without re-execution, then the work branch is fast-forwarded to the synchronized integration tip before the next spec is delegated from that tip. Failing required checks, unresolved blocking review threads, a refused merge, or an unrecognized pull-request state keep the item `awaiting_merge`, naming the pull request and the blocking reason.
 - A failed item halts the queue unless `--continue-on-error` is supplied.
 - After an item completes, the follow-up stage reads its `state.retro` report under `retro.followUp` (default `queue`): `critical`/`high` candidates become draft specs appended after the remaining items, `record` writes one follow-up report, and `none` reads no report. Follow-up items carry `followUpDepth: 1`: their own candidates are summarized but never queued. The stage never prompts, and a creation failure is recorded without halting the queue.
 - No step logic is duplicated: implementation, scoring, delivery commit, review, PR, and convergence stay in `sdw-run`.
diff --git a/skills/sdw-batch/references/batch_protocol.md b/skills/sdw-batch/references/batch_protocol.md
index 8688a67..5c71f04 100644
--- a/skills/sdw-batch/references/batch_protocol.md
+++ b/skills/sdw-batch/references/batch_protocol.md
@@ -22,6 +22,8 @@ The child process inherits stdio and is awaited. Its exit code is the queue deci
 
 Exit `3` (`--abort-on-gaps` grilling cancellation) is not a batch pause: the queue delegates unattended and never requests that flag, so a `3` is handled as a failure.
 
+With `automation.autoMerge` enabled (or `--auto-merge`), exit `0` completes an item only when its pull request is already observed `MERGED`. An open pull request instead records the item as `awaiting_merge` (with `pullRequest`, `prNumber`, and `prState` copied from the run state), pauses the manifest, exits `1`, and does not delegate the next spec. `resume` reconciles each `awaiting_merge` item against the observed pull-request state before delegating anything: `MERGED` clears the item without re-executing its run, fast-forwards the work branch (`branching.workBranch`) to the synchronized integration tip (`branching.integrationBranch`, or the recorded `branchingSync` branches), and only then delegates the next spec, whose feature branch therefore starts from a base containing every merged queue item. Failing required checks, unresolved blocking review threads, a refused merge (`state.merge.ok === false`), a closed pull request, or an unrecognized observed state keep the item `awaiting_merge` with the manifest `paused`, naming the pull request and the blocking reason in `error`/`blockingReason` and in the output; a work branch that cannot fast-forward pauses the same way naming the divergent branch. There is no busy-wait inside one invocation: an operator or CI event merges, then `sdw-batch resume` observes `MERGED` and advances. With autoMerge disabled the queue advances on run completion as before, recording the open pull request on the item.
+
 The host agent owns the paused single run: `task next`, `task finish`, `score submit`, then `sdw-batch resume`.
 
 ### 1.1 Zero Work Loss in Batch Queues
@@ -77,9 +79,9 @@ Path: `.sdw/state/batch-{batchId}.json` (gitignored run state).
 }
 ```
 
-Statuses: `pending`, `already_implemented`, `in_progress`, `awaiting_implementation`, `awaiting_judgment`, `completed`, `failed`.
+Statuses: `pending`, `already_implemented`, `in_progress`, `awaiting_implementation`, `awaiting_judgment`, `awaiting_merge`, `completed`, `failed`.
 Manifest statuses: `in_progress`, `paused`, `halted`, `completed`, `completed_with_errors`.
-Item fields: `retroFollowUp` records the follow-up outcome of a completed item; `followUpDepth: 1` and `origin` mark a queued follow-up item.
+Item fields: `retroFollowUp` records the follow-up outcome of a completed item; `followUpDepth: 1` and `origin` mark a queued follow-up item. An `awaiting_merge` item also carries `pullRequest`, `prNumber`/`pullRequestNumber`, `prState`/`pullRequestState`/`observedPrState` and `prMerged`, plus `blockingReason` (mirrored in `error`) while it waits and `workBranchSync`/`syncedWorkBranchTip` after the post-merge sync.
 
 ### Already-implemented skip
 
@@ -115,6 +117,7 @@ A failed specification creation is recorded as `{ candidateId, error }` in `fail
 ## 4. Resume Rules
 
 - Resume skips items that are `completed` or `already_implemented`; neither is delegated again.
+- Resume reconciles `awaiting_merge` items first (see §1): observed `MERGED` clears the item without re-executing its run and syncs the work branch before the next delegation; any other observed state keeps the item `awaiting_merge`, pauses the manifest, and exits `1` without delegating.
 - Resume starts at the first item that is not `completed`.
 - If the item records a `runId` whose state is `paused` or `in_progress`, delegate `sdw-run resume` with that exact id (never a new run).
 - If the recorded state is already `completed`, reconcile the item (copy delivery commit and branch) and advance without re-executing.
@@ -125,7 +128,7 @@ A failed specification creation is recorded as `{ candidateId, error }` in `fail
 
 - Default: the item is marked `failed`, the manifest becomes `halted`, remaining items stay `pending`, and the command exits `1`.
 - `--continue-on-error`: the failure is recorded and the queue advances; the final manifest becomes `completed_with_errors` and the command exits `1`.
-- Batch exit codes are `0` (completed), `1` (failure or finished with errors), `4`/`5` (propagated pauses). A delegated failure code is recorded in `error`, never re-emitted, so no caller can mistake a failure for a pause.
+- Batch exit codes are `0` (completed), `1` (failure, finished with errors, or paused on `awaiting_merge`), `4`/`5` (propagated pauses). A delegated failure code is recorded in `error`, never re-emitted, so no caller can mistake a failure for a pause.
 - Resuming a batch whose manifest is `completed_with_errors` returns `1` and leaves the manifest unchanged; it never re-labels the batch as `completed`.
 
 ## 6. Summary
diff --git a/skills/sdw-batch/scripts/batch_queue.cjs b/skills/sdw-batch/scripts/batch_queue.cjs
index a842b5f..d9a2aae 100644
--- a/skills/sdw-batch/scripts/batch_queue.cjs
+++ b/skills/sdw-batch/scripts/batch_queue.cjs
@@ -56,7 +56,9 @@ function loadConfig(targetRoot) {
     root,
     specsDir: expand(raw.specsDir, path.join(root, '.sdw', 'specs')),
     stateDir: expand(raw.stateDir, path.join(root, '.sdw', 'state')),
-    retro: raw.retro && typeof raw.retro === 'object' && !Array.isArray(raw.retro) ? raw.retro : {}
+    retro: raw.retro && typeof raw.retro === 'object' && !Array.isArray(raw.retro) ? raw.retro : {},
+    automation: raw.automation && typeof raw.automation === 'object' && !Array.isArray(raw.automation) ? raw.automation : {},
+    branching: raw.branching && typeof raw.branching === 'object' && !Array.isArray(raw.branching) ? raw.branching : {}
   };
 }
 
@@ -148,7 +150,10 @@ function createManifest({ specs, options, config }) {
     status: 'in_progress',
     policy: {
       continueOnError: Boolean(options.continueOnError),
-      syncIndex: options.noSync ? false : true
+      syncIndex: options.noSync ? false : true,
+      autoMerge: typeof options.autoMerge === 'boolean'
+        ? options.autoMerge
+        : Boolean(config.automation && config.automation.autoMerge === true)
     },
     total: queue.length,
     currentIndex: 0,
@@ -495,11 +500,299 @@ function invokeOrchestrator({ config, runId, specPath, resume }) {
   return typeof result.status === 'number' ? result.status : 1;
 }
 
+const RECOGNIZED_PR_STATES = new Set(['OPEN', 'MERGED', 'CLOSED']);
+
+function normalizePrState(value) {
+  return value === null || value === undefined || value === '' ? null : String(value).trim().toUpperCase();
+}
+
+function resolveAutoMerge(config, options, manifest) {
+  if (options && typeof options.autoMerge === 'boolean') return options.autoMerge;
+  if (manifest && manifest.policy && typeof manifest.policy.autoMerge === 'boolean') return manifest.policy.autoMerge;
+  return Boolean(config && config.automation && config.automation.autoMerge === true);
+}
+
+function pullRequestOf(source) {
+  if (!source || typeof source !== 'object') return null;
+  if (source.pullRequest && typeof source.pullRequest === 'object') return source.pullRequest;
+  if (source.number !== undefined || source.state !== undefined || source.merged !== undefined || source.url !== undefined) return source;
+  return null;
+}
+
+function prNumberOf(source) {
+  const pr = pullRequestOf(source);
+  const value = (pr && (pr.number ?? pr.prNumber ?? pr.pullRequestNumber))
+    ?? (source && (source.prNumber ?? source.pullRequestNumber));
+  return value === null || value === undefined ? null : value;
+}
+
+function isMergedPr(source) {
+  const pr = pullRequestOf(source);
+  if (!pr) return false;
+  const state = normalizePrState(pr.state ?? pr.prState ?? pr.pullRequestState);
+  if (state && !RECOGNIZED_PR_STATES.has(state)) return false;
+  return state === 'MERGED' || pr.merged === true || pr.prMerged === true;
+}
+
+// Record the pull-request facts carried by a run state (or an observed PR
+// object) on the queue item, so resume reconciles recorded facts.
+function recordPullRequest(item, source) {
+  if (!item || !source) return null;
+  const pr = pullRequestOf(source);
+  if (!pr) return null;
+  item.pullRequest = item.pullRequest && typeof item.pullRequest === 'object'
+    ? { ...item.pullRequest, ...pr }
+    : pr;
+  const number = prNumberOf(pr);
+  if (number !== null && number !== undefined) {
+    item.prNumber = number;
+    item.pullRequestNumber = number;
+  }
+  const state = normalizePrState(pr.state);
+  if (state) {
+    item.prState = state;
+    item.pullRequestState = state;
+    item.observedPrState = state;
+  }
+  if (pr.merged !== undefined || pr.prMerged !== undefined || state) {
+    const merged = isMergedPr(pr);
+    item.merged = merged;
+    item.prMerged = merged;
+  }
+  return pr;
+}
+
+function normalizeObserved(result, item) {
+  if (result === null || result === undefined) return null;
+  if (typeof result === 'boolean') {
+    return { merged: result, state: result ? 'MERGED' : 'OPEN', number: prNumberOf(item) };
+  }
+  if (typeof result === 'string') {
+    return { merged: normalizePrState(result) === 'MERGED', state: result, number: prNumberOf(item) };
+  }
+  if (typeof result === 'object' && !Array.isArray(result)) return result;
+  return null;
+}
+
+// Observed pull-request state seam (mirrors the _invoke injection pattern):
+// any one alias may supply the live observation; otherwise the recorded run
+// state is the observation fallback in reconcileAwaitingMerge.
+function observePullRequest(options, item, state) {
+  if (!options || typeof options !== 'object') return null;
+  const context = {
+    item,
+    state: state || null,
+    pullRequest: pullRequestOf(state) || pullRequestOf(item),
+    prNumber: prNumberOf(item) ?? prNumberOf(state),
+    runId: item && item.runId ? item.runId : (state && state.runId) || null
+  };
+  const fnNames = [
+    '_observePullRequest', '_observePrState', '_getPullRequestState',
+    '_pullRequestStateProvider', '_prStateProvider',
+    'observePullRequest', 'getPullRequestState'
+  ];
+  for (const name of fnNames) {
+    const fn = options[name];
+    if (typeof fn !== 'function') continue;
+    try {
+      const observed = normalizeObserved(fn(context), item);
+      if (observed) return observed;
+    } catch (e) {
+      // A failing observer alias must not mask the remaining seams.
+    }
+  }
+  if (typeof options._isPullRequestMerged === 'function') {
+    try {
+      const observed = normalizeObserved(options._isPullRequestMerged(context), item);
+      if (observed) return observed;
+    } catch (e) {
+      // Fall through to the provider aliases.
+    }
+  }
+  for (const name of ['_scmProvider', '_provider', 'scmProvider', 'provider']) {
+    const provider = options[name];
+    if (!provider || typeof provider !== 'object') continue;
+    try {
+      if (typeof provider.checkPrStatus === 'function') {
+        const observed = normalizeObserved(provider.checkPrStatus(context), item);
+        if (observed) return observed;
+      }
+      if (typeof provider.isPullRequestMerged === 'function') {
+        const observed = normalizeObserved(provider.isPullRequestMerged(context), item);
+        if (observed) return observed;
+      }
+      if (typeof provider.getPullRequestState === 'function') {
+        const observed = normalizeObserved(provider.getPullRequestState(context), item);
+        if (observed) return observed;
+      }
+    } catch (e) {
+      // Try the next provider alias.
+    }
+  }
+  return null;
+}
+
+function blockingReasons({ observed, state } = {}) {
+  const reasons = [];
+  const push = value => {
+    if (typeof value !== 'string' || !value.trim()) return;
+    const reason = value.trim();
+    if (!reasons.includes(reason)) reasons.push(reason);
+  };
+  const collect = source => {
+    if (!source || typeof source !== 'object') return;
+    push(source.blockingReason);
+    const failing = source.failingChecks ?? source.failingRequiredChecks ?? source.failedChecks;
+    if (Array.isArray(failing) && failing.length > 0) push(`failing required checks: ${failing.join(', ')}`);
+    else if (typeof failing === 'string' && failing.trim()) push(`failing required checks: ${failing.trim()}`);
+    const threads = source.activeThreads ?? source.unresolvedThreads ?? source.blockingThreads ?? source.openThreads;
+    if (typeof threads === 'number' && threads > 0) push(`unresolved blocking review threads: ${threads}`);
+    else if (typeof threads === 'string' && threads.trim() && threads !== '0') push(`unresolved blocking review threads: ${threads.trim()}`);
+    if (source.passing === false && !failing) push('failing required checks');
+    if (source.converged === false && !failing && !(typeof threads === 'number' && threads > 0)) {
+      // Convergence without specifics is recorded by the merge reason below.
+    }
+  };
+  const collectMerge = merge => {
+    if (!merge || typeof merge !== 'object') return;
+    if (merge.ok === false) push(merge.reason || merge.error || 'merge refused');
+    else if (merge.requested === true && merge.ok !== true) push(merge.reason || merge.error);
+  };
+  collect(observed);
+  collect(state && state.reviewConvergence);
+  collect(observed && observed.reviewConvergence);
+  collectMerge(observed && observed.merge);
+  collectMerge(state && state.merge);
+  // An observed object may itself be the merge record.
+  if (observed && (observed.requested !== undefined || observed.ok !== undefined)) collectMerge(observed);
+  push(observed && observed.reason);
+  const stateValue = normalizePrState((observed && observed.state) || (state && state.pullRequest && state.pullRequest.state));
+  const number = prNumberOf(observed) ?? prNumberOf(state);
+  if (stateValue && !RECOGNIZED_PR_STATES.has(stateValue)) {
+    push(`unrecognized pull request state: ${stateValue}`);
+  } else if (stateValue === 'CLOSED') {
+    push(`pull request${number !== null && number !== undefined ? ` #${number}` : ''} is CLOSED without merging`);
+  }
+  return reasons;
+}
+
+function runGit(config, args) {
+  const result = spawnSync('git', args, { cwd: config.root, encoding: 'utf8' });
+  return {
+    ok: result.status === 0,
+    status: result.status,
+    stdout: String(result.stdout || '').trim(),
+    stderr: String(result.stderr || '').trim(),
+    error: result.error || null
+  };
+}
+
+function verifyCommit(config, ref) {
+  const result = runGit(config, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]);
+  return result.ok ? result.stdout : null;
+}
+
+// Fast-forward the work branch to the integration branch tip so the next
+// feature branch starts from a base containing every merged queue item.
+// A non-git workspace (or a missing branch) is skipped, never a halt; a
+// divergent work branch in a real repository refuses the fast-forward.
+function syncWorkBranchAfterMerge(config, { item, state, options } = {}) {
+  const branching = (config && config.branching) || {};
+  const syncState = (state && state.branchingSync) || (item && item.branchingSync) || {};
+  const pr = pullRequestOf(state) || pullRequestOf(item) || {};
+  const workBranch = syncState.workBranch || branching.workBranch || 'develop';
+  const integrationBranch = syncState.integrationBranch || branching.integrationBranch || pr.base || workBranch;
+  if (branching.syncWorkBranchAfterMerge === false || (options && options.syncWorkBranchAfterMerge === false)) {
+    return { status: 'skipped', reason: 'syncWorkBranchAfterMerge is disabled', workBranch, integrationBranch };
+  }
+  if (!config || !config.root) return { status: 'skipped', reason: 'no project root', workBranch, integrationBranch };
+  if (!runGit(config, ['rev-parse', '--git-dir']).ok) {
+    return { status: 'skipped', reason: 'not a git repository', workBranch, integrationBranch };
+  }
+  if (runGit(config, ['remote', 'get-url', 'origin']).ok) {
+    runGit(config, ['fetch', '-q', 'origin', integrationBranch]);
+  }
+  let targetRef = null;
+  let targetSha = null;
+  for (const candidate of [`origin/${integrationBranch}`, integrationBranch]) {
+    const sha = verifyCommit(config, candidate);
+    if (sha) { targetRef = candidate; targetSha = sha; break; }
+  }
+  if (!targetSha) {
+    return { status: 'skipped', reason: `integration branch "${integrationBranch}" not found`, workBranch, integrationBranch };
+  }
+  const workRef = `refs/heads/${workBranch}`;
+  const workSha = verifyCommit(config, workRef);
+  if (!workSha) {
+    return { status: 'skipped', reason: `work branch "${workBranch}" not found locally`, workBranch, integrationBranch };
+  }
+  if (workSha === targetSha) {
+    return { status: 'synced', workBranch, integrationBranch, sha: workSha, target: targetSha };
+  }
+  const ancestor = runGit(config, ['merge-base', '--is-ancestor', workRef, targetRef]);
+  if (!ancestor.ok) {
+    return {
+      status: 'failed',
+      workBranch,
+      integrationBranch,
+      target: targetSha,
+      reason: `cannot fast-forward work branch "${workBranch}" to synchronized "${integrationBranch}" tip ${targetSha}: the work branch has diverged (divergent branch "${workBranch}")`
+    };
+  }
+  const currentBranch = runGit(config, ['branch', '--show-current']).stdout;
+  let syncResult;
+  if (currentBranch === workBranch) {
+    syncResult = runGit(config, ['merge', '--ff-only', targetRef]);
+  } else {
+    const checkout = runGit(config, ['checkout', workBranch]);
+    syncResult = checkout.ok
+      ? runGit(config, ['merge', '--ff-only', targetRef])
+      : runGit(config, ['update-ref', workRef, targetSha]);
+  }
+  if (!syncResult.ok) {
+    return {
+      status: 'failed',
+      workBranch,
+      integrationBranch,
+      target: targetSha,
+      reason: `cannot fast-forward work branch "${workBranch}" to synchronized "${integrationBranch}" tip ${targetSha}: ${syncResult.stderr || syncResult.stdout || 'git merge --ff-only failed'}`
+    };
+  }
+  return {
+    status: 'synced',
+    workBranch,
+    integrationBranch,
+    sha: verifyCommit(config, workRef) || targetSha,
+    target: targetSha
+  };
+}
+
+// Reconcile one awaiting_merge item against the observed pull-request state.
+// The observer seam wins when it reports a state; the recorded run state is
+// the fallback. Failing checks, blocking threads, a refused merge, a closed
+// or unrecognized state all keep the item awaiting with a named reason.
+function reconcileAwaitingMerge({ config, options, item, state }) {
+  const observed = observePullRequest(options, item, state);
+  if (state) recordPullRequest(item, state);
+  if (observed) recordPullRequest(item, observed);
+  const mergeObject = state && state.merge ? state.merge : null;
+  if (mergeObject) item.merge = mergeObject;
+  const authoritative = [observed, state && state.pullRequest, item.pullRequest]
+    .find(candidate => candidate && (candidate.state !== undefined || candidate.merged !== undefined || candidate.prMerged !== undefined));
+  const merged = authoritative ? isMergedPr(authoritative) : false;
+  const reasons = blockingReasons({ observed, state });
+  return { merged, observed: observed || null, reasons, prNumber: prNumberOf(observed) ?? prNumberOf(state) ?? prNumberOf(item) };
+}
+
 function applyRunState(item, state) {
   if (!state) return;
   item.runId = state.runId || item.runId;
   item.branch = state.branch || item.branch || null;
   item.deliveryCommit = state.deliveryCommit || item.deliveryCommit || null;
+  recordPullRequest(item, state);
+  if (state.merge) item.merge = state.merge;
+  if (state.reviewConvergence) item.reviewConvergence = state.reviewConvergence;
+  if (state.branchingSync) item.branchingSync = state.branchingSync;
 }
 
 function printSummary(manifest, options = {}) {
@@ -522,7 +815,11 @@ function printSummary(manifest, options = {}) {
     const status = String(item.status || 'unknown').padEnd(11);
     const duration = item.durationMs ? `${(item.durationMs / 1000).toFixed(1)}s`.padEnd(8) : '-       ';
     const commit = item.deliveryCommit ? String(item.deliveryCommit).slice(0, 12) : '-';
-    console.log(`${index}| ${slug} | ${status} | ${duration} | ${commit}`);
+    const prNumber = prNumberOf(item);
+    const prLabel = prNumber !== null && prNumber !== undefined
+      ? ` PR #${prNumber}${item.prState ? ` ${item.prState}` : ''}`
+      : '';
+    console.log(`${index}| ${slug} | ${status} | ${duration} | ${commit}${prLabel}`);
   });
   // Follow-up outcomes stay visible: queued specs and creation failures are
   // the operator's only signal that the retrospective changed the queue.
@@ -583,6 +880,63 @@ function executeQueue(manifest, config, options) {
       say(options, `[sdw-batch] Skipping completed specification [${item.index + 1}/${manifest.total}]: ${item.slug}`);
       continue;
     }
+    // An awaiting_merge item is reconciled against the observed pull-request
+    // state before anything else: a MERGED observation clears it without
+    // re-executing its run, anything else keeps the queue paused and named.
+    if (item.status === 'awaiting_merge') {
+      manifest.currentIndex = i;
+      const awaitingState = readRunState(config, item.runId);
+      if (awaitingState) applyRunState(item, awaitingState);
+      const recon = reconcileAwaitingMerge({ config, options, item, state: awaitingState });
+      const prLabel = recon.prNumber !== null && recon.prNumber !== undefined ? `#${recon.prNumber}` : 'unknown';
+      if (!resolveAutoMerge(config, options, manifest)) {
+        item.status = 'completed';
+        item.error = null;
+        item.blockingReason = null;
+        applyRetroFollowUp({ config, manifest, item, options, deps: options._retroDeps });
+        say(options, `[sdw-batch] "${item.slug}" advanced on run completion for pull request ${prLabel} (autoMerge disabled).`);
+        saveManifest(config, manifest);
+        if (syncIndex) triggerSpecSync(config);
+        continue;
+      }
+      if (!recon.merged) {
+        const reasonText = recon.reasons.length > 0
+          ? recon.reasons.join('; ')
+          : `pull request ${prLabel} is not merged`;
+        item.status = 'awaiting_merge';
+        item.blockingReason = reasonText;
+        item.error = reasonText;
+        manifest.status = 'paused';
+        saveManifest(config, manifest);
+        say(options, `[sdw-batch] "${item.slug}" remains awaiting_merge for pull request ${prLabel}: ${reasonText}.`);
+        say(options, `[sdw-batch] The queue is paused; the next specification is not delegated. Merge pull request ${prLabel} and resume with: sdw-batch resume ${manifest.batchId}`);
+        printSummary(manifest, options);
+        return 1;
+      }
+      const sync = syncWorkBranchAfterMerge(config, { item, state: awaitingState, options });
+      item.workBranchSync = sync;
+      const hasNextItem = manifest.queue.slice(i + 1).some(next => next.status !== 'completed' && next.status !== 'already_implemented');
+      if (sync.status === 'failed' && hasNextItem) {
+        item.status = 'awaiting_merge';
+        item.blockingReason = sync.reason;
+        item.error = sync.reason;
+        manifest.status = 'paused';
+        saveManifest(config, manifest);
+        say(options, `[sdw-batch] "${item.slug}" remains awaiting_merge for pull request ${prLabel}: ${sync.reason}.`);
+        say(options, `[sdw-batch] The queue is paused; the next specification is not delegated. Resume with: sdw-batch resume ${manifest.batchId}`);
+        printSummary(manifest, options);
+        return 1;
+      }
+      if (sync.sha) item.syncedWorkBranchTip = sync.sha;
+      item.status = 'completed';
+      item.error = null;
+      item.blockingReason = null;
+      applyRetroFollowUp({ config, manifest, item, options, deps: options._retroDeps });
+      say(options, `[sdw-batch] Pull request ${prLabel} for "${item.slug}" is MERGED; cleared awaiting_merge without re-executing its run${sync.status === 'synced' ? ` and synchronized work branch "${sync.workBranch}" to ${sync.sha}` : ''}.`);
+      saveManifest(config, manifest);
+      if (syncIndex) triggerSpecSync(config);
+      continue;
+    }
     // Re-check the registry per item so a spec completed since the manifest was
     // created is never implemented twice, including on resume.
     if (item.status !== 'already_implemented' && implemented.has(item.slug)) {
@@ -634,8 +988,50 @@ function executeQueue(manifest, config, options) {
         continue;
       }
       applyRunState(item, finalState);
+      // With autoMerge enabled an open pull request is not completion: the
+      // item pauses as awaiting_merge until resume observes MERGED. A PR
+      // already merged at completion advances, after the work-branch sync.
+      if (resolveAutoMerge(config, options, manifest)) {
+        const openPr = finalState.pullRequest && !isMergedPr(finalState.pullRequest)
+          ? finalState.pullRequest
+          : null;
+        if (openPr) {
+          const reasons = blockingReasons({ observed: null, state: finalState });
+          const reasonText = reasons.length > 0
+            ? reasons.join('; ')
+            : `pull request #${openPr.number ?? ''} is not merged`;
+          item.status = 'awaiting_merge';
+          item.blockingReason = reasonText;
+          item.error = reasonText;
+          manifest.status = 'paused';
+          saveManifest(config, manifest);
+          say(options, `[sdw-batch] "${item.slug}" completed with open pull request #${openPr.number ?? ''} (${normalizePrState(openPr.state) || 'OPEN'}): ${reasonText}.`);
+          say(options, `[sdw-batch] Recording awaiting_merge and pausing the queue; the next specification is not delegated. Merge pull request #${openPr.number ?? ''} and resume with: sdw-batch resume ${manifest.batchId}`);
+          printSummary(manifest, options);
+          return 1;
+        }
+        if (finalState.pullRequest && isMergedPr(finalState.pullRequest)) {
+          const sync = syncWorkBranchAfterMerge(config, { item, state: finalState, options });
+          const hasNextItem = manifest.queue.slice(i + 1).some(next => next.status !== 'completed' && next.status !== 'already_implemented');
+          if (sync.status === 'failed' && hasNextItem) {
+            item.status = 'awaiting_merge';
+            item.blockingReason = sync.reason;
+            item.error = sync.reason;
+            item.workBranchSync = sync;
+            manifest.status = 'paused';
+            saveManifest(config, manifest);
+            say(options, `[sdw-batch] "${item.slug}" remains awaiting_merge for pull request #${prNumberOf(finalState.pullRequest) ?? ''}: ${sync.reason}.`);
+            say(options, `[sdw-batch] The queue is paused; the next specification is not delegated. Resume with: sdw-batch resume ${manifest.batchId}`);
+            printSummary(manifest, options);
+            return 1;
+          }
+          item.workBranchSync = sync;
+          if (sync.sha) item.syncedWorkBranchTip = sync.sha;
+        }
+      }
       item.status = 'completed';
       item.error = null;
+      item.blockingReason = null;
       applyRetroFollowUp({ config, manifest, item, options, deps: options._retroDeps });
       const followUp = item.retroFollowUp || {};
       const queued = Array.isArray(followUp.queued) ? followUp.queued.length : 0;
@@ -748,29 +1144,39 @@ function formatStatus(manifest) {
     'Queue:'
   ];
   manifest.queue.forEach(item => {
-    lines.push(`  [${item.index + 1}] ${item.slug}: ${item.status}${item.runId ? ` (${item.runId})` : ''}`);
+    const prNumber = prNumberOf(item);
+    const prLabel = prNumber !== null && prNumber !== undefined
+      ? ` PR #${prNumber}${item.prState ? ` ${item.prState}` : ''}`
+      : '';
+    lines.push(`  [${item.index + 1}] ${item.slug}: ${item.status}${prLabel}${item.runId ? ` (${item.runId})` : ''}`);
   });
   return lines.join('\n');
 }
 
 module.exports = {
   applyRetroFollowUp,
+  blockingReasons,
   createManifest,
   executeQueue,
   formatStatus,
   generateRunId,
   inferSlug,
   invokeOrchestrator,
+  isMergedPr,
   loadConfig,
   loadManifest,
   manifestFilePath,
+  observePullRequest,
   printSummary,
   readRunState,
+  reconcileAwaitingMerge,
   recoverFollowUps,
+  resolveAutoMerge,
   resolveSpec,
   resumeBatch,
   runBatch,
   saveManifest,
+  syncWorkBranchAfterMerge,
   triggerSpecSync,
   validateSpecs
 };
diff --git a/skills/sdw-batch/scripts/sdw_batch.cjs b/skills/sdw-batch/scripts/sdw_batch.cjs
index 20555cc..a57b279 100644
--- a/skills/sdw-batch/scripts/sdw_batch.cjs
+++ b/skills/sdw-batch/scripts/sdw_batch.cjs
@@ -17,6 +17,8 @@ Options:
   --root <path>           Target workspace project root
   --batch-id <id>         Explicit batch identifier
   --continue-on-error     Continue the queue when a specification fails
+  --auto-merge            Await pull-request merge between specs (default: automation.autoMerge)
+  --no-auto-merge         Advance on run completion even with an open pull request
   --no-sync               Skip sdw-spec sync after a completed specification
   --dry-run               Validate the specification list and print the plan only
   --json                  Print the manifest as JSON
@@ -36,6 +38,8 @@ function parseArgs(argv) {
     const arg = argv[i];
     if (arg === '--json') options.json = true;
     else if (arg === '--continue-on-error') options.continueOnError = true;
+    else if (arg === '--auto-merge') options.autoMerge = true;
+    else if (arg === '--no-auto-merge') options.autoMerge = false;
     else if (arg === '--no-sync') options.noSync = true;
     else if (arg === '--dry-run') options.dryRun = true;
     else if (arg === '--root') options.root = argv[++i];
diff --git a/skills/sdw-run/scripts/sdw_run.cjs b/skills/sdw-run/scripts/sdw_run.cjs
index f803ea6..e94f2da 100644
--- a/skills/sdw-run/scripts/sdw_run.cjs
+++ b/skills/sdw-run/scripts/sdw_run.cjs
@@ -3092,6 +3092,16 @@ function cmdRun(options) {
             state.branchingSync = shipResult.branchingSync;
             prPayload.branchingSync = shipResult.branchingSync;
           }
+          // Spec 00095 AC6: record the merge attempt outcome and convergence
+          // facts both in the Step 8 output (prPayload) and at state top
+          // level, so batch reconciliation reads recorded facts.
+          if (shipResult.merge) {
+            state.merge = shipResult.merge;
+            prPayload.merge = shipResult.merge;
+          }
+          if (shipResult.reviewConvergence) {
+            state.reviewConvergence = shipResult.reviewConvergence;
+          }
           prPayload.reviewConvergence = shipResult.reviewConvergence;
         }
       } catch (shipErr) {
@@ -3106,6 +3116,15 @@ function cmdRun(options) {
     }
 
     state = stateManager.updateStepState(targetRoot, state.runId, 8, 'completed', prPayload);
+    // Spec 00095 AC6: updateStepState reloads run state from disk, discarding
+    // the in-memory Step 8 assignments above; re-apply the recorded facts at
+    // top level so they persist alongside steps[8].output.
+    if (prPayload.pullRequest) state.pullRequest = prPayload.pullRequest;
+    if (prPayload.merge) state.merge = prPayload.merge;
+    if (prPayload.reviewConvergence) state.reviewConvergence = prPayload.reviewConvergence;
+    if (prPayload.branchingSync) state.branchingSync = prPayload.branchingSync;
+    if (prPayload.shipStatus !== undefined) state.shipStatus = prPayload.shipStatus;
+    state = stateManager.saveRunState(targetRoot, state);
     // Spec 00071 AC4: a delivered run must not keep a stale blockedGate marker.
     state = clearBlockedGate(targetRoot, state);
 
diff --git a/tests/sdw_batch_awaiting_merge.test.cjs b/tests/sdw_batch_awaiting_merge.test.cjs
new file mode 100644
index 0000000..7a1f8dc
--- /dev/null
+++ b/tests/sdw_batch_awaiting_merge.test.cjs
@@ -0,0 +1,934 @@
+'use strict';
+
+// Spec 00095 AC1-AC8: sdw-batch shall await pull-request convergence and
+// merge before starting the next queued spec. An item is not done because
+// its run exited 0; with automation.autoMerge enabled it is done when its
+// pull request landed. The batch records awaiting_merge, pauses, and on
+// resume reconciles the observed pull-request state before advancing.
+// With autoMerge disabled it advances on run completion, recording the
+// open pull request (AC5); Step 8 records the merge outcome in run state
+// (AC6); summary/status show awaiting_merge items (AC7).
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('fs');
+const path = require('path');
+const os = require('os');
+const { spawnSync } = require('child_process');
+
+const queue = require('../skills/sdw-batch/scripts/batch_queue.cjs');
+const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
+const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
+const CLI = path.join(__dirname, '..', 'skills', 'sdw-batch', 'scripts', 'sdw_batch.cjs');
+
+// Spec 027: Step 5 delegates scoring to a judge; wire the deterministic stub
+// so the AC6 sdw-run integration test runs unattended past Step 4.
+require('./fixtures/judge_env.cjs').installJudgeEnv();
+const JUDGE_STUB = path.resolve(__dirname, 'fixtures', 'judge_stub.cjs');
+function judgeScoring(mode = 'all') {
+  return { judgeCommand: `node "${JUDGE_STUB}" {promptFile} {verdictFile} ${mode}` };
+}
+
+function writeSpec(root, name, slug) {
+  const specsDir = path.join(root, '.sdw', 'specs');
+  fs.mkdirSync(specsDir, { recursive: true });
+  const file = path.join(specsDir, name);
+  fs.writeFileSync(file, `---\nslug: ${slug}\ntitle: "${slug}"\n---\n# ${slug}\n\n## Acceptance Criteria\n\n- AC1: The system shall exist.\n`, 'utf8');
+  return file;
+}
+
+function writeConfig(root, { autoMerge = true, branching } = {}) {
+  fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
+  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
+    automation: { autoShip: autoMerge, autoMerge },
+    branching: branching || {
+      workBranch: 'develop',
+      integrationBranch: 'develop',
+      syncWorkBranchAfterMerge: true,
+      featurePrefix: 'feature/'
+    },
+    scmProvider: 'github'
+  }, null, 2), 'utf8');
+}
+
+function setupProject(options) {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-await-'));
+  const alpha = writeSpec(root, '00001-alpha.md', '00001-alpha');
+  const beta = writeSpec(root, '00002-beta.md', '00002-beta');
+  writeConfig(root, options);
+  return { root, specs: [alpha, beta] };
+}
+
+function openPr(number = 122, extra = {}) {
+  return {
+    number,
+    url: `https://example.invalid/pull/${number}`,
+    state: 'OPEN',
+    merged: false,
+    head: 'feature/00001-alpha',
+    base: 'develop',
+    ...extra
+  };
+}
+
+function mergedPr(number = 122, extra = {}) {
+  return {
+    number,
+    url: `https://example.invalid/pull/${number}`,
+    state: 'MERGED',
+    merged: true,
+    head: 'feature/00001-alpha',
+    base: 'develop',
+    ...extra
+  };
+}
+
+function mergeRefused(extra = {}) {
+  return {
+    requested: true,
+    attempted: true,
+    ok: false,
+    reason: 'merge refused: checks pending',
+    error: 'merge refused: checks pending',
+    ...extra
+  };
+}
+
+function writeRunState(root, runId, extra = {}) {
+  const stateDir = path.join(root, '.sdw', 'state');
+  fs.mkdirSync(stateDir, { recursive: true });
+  const state = {
+    runId,
+    status: 'completed',
+    specSlug: 'fixture',
+    deliveryCommit: null,
+    branch: 'feature/00001-alpha',
+    shipStatus: 'delivered',
+    pullRequest: null,
+    merge: null,
+    branchingSync: null,
+    reviewConvergence: null,
+    ...extra
+  };
+  fs.writeFileSync(path.join(stateDir, `${runId}.state.json`), JSON.stringify(state, null, 2), 'utf8');
+  return state;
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
+// The batch may expose the observed-state seam under any one of these names
+// (mirroring the existing _invoke/_retroDeps injection pattern); every alias
+// returns the same observed pull-request state.
+function observerOptions(observed) {
+  const observe = () => observed;
+  const merged = observed.state === 'MERGED' || observed.merged === true;
+  const provider = {
+    isPullRequestMerged: () => merged,
+    checkPrStatus: () => ({
+      state: observed.state,
+      merged,
+      number: observed.number,
+      passing: merged,
+      failingChecks: observed.failingChecks || [],
+      activeThreads: observed.activeThreads || 0
+    })
+  };
+  return {
+    _observePullRequest: observe,
+    _observePrState: observe,
+    _getPullRequestState: observe,
+    _pullRequestStateProvider: observe,
+    _prStateProvider: observe,
+    _isPullRequestMerged: () => merged,
+    _scmProvider: provider,
+    _provider: provider
+  };
+}
+
+function itemPrNumber(item) {
+  if (!item) return null;
+  const value = item.prNumber ?? item.pullRequestNumber
+    ?? (item.pullRequest && item.pullRequest.number)
+    ?? (item.pr && item.pr.number);
+  return value === null || value === undefined ? null : String(value);
+}
+
+function itemPrState(item) {
+  if (!item) return null;
+  const value = item.prState ?? item.pullRequestState ?? item.observedPrState
+    ?? (item.pullRequest && item.pullRequest.state)
+    ?? (item.pr && item.pr.state);
+  return value === null || value === undefined ? null : String(value);
+}
+
+function itemShowsMerged(item) {
+  if (!item) return false;
+  if (itemPrState(item) === 'MERGED') return true;
+  if (item.prMerged === true || item.merged === true) return true;
+  if (item.pullRequest && item.pullRequest.merged === true) return true;
+  return false;
+}
+
+function combinedText(output, manifest, item) {
+  return [output || '', JSON.stringify(manifest || {}), JSON.stringify(item || {})].join('\n');
+}
+
+function awaitingManifest(root, specs, runId, { prNumber = 122, prState = 'OPEN' } = {}) {
+  const config = queue.loadConfig(root);
+  const manifest = queue.createManifest({ specs, options: { batchId: 'batch-pr-wait' }, config });
+  const item = manifest.queue[0];
+  item.status = 'awaiting_merge';
+  item.runId = runId;
+  item.deliveryCommit = 'commit-1';
+  item.branch = 'feature/00001-alpha';
+  item.pullRequest = { number: prNumber, state: prState, url: `https://example.invalid/pull/${prNumber}` };
+  item.prNumber = prNumber;
+  item.prState = prState;
+  manifest.status = 'paused';
+  queue.saveManifest(config, manifest);
+  return { config, manifest };
+}
+
+function resumeAwaiting({ observed, stateExtra }) {
+  const { root, specs } = setupProject({ autoMerge: true });
+  const runId = 'run-pr-122';
+  const { config, manifest } = awaitingManifest(root, specs, runId);
+  writeRunState(root, runId, {
+    deliveryCommit: 'commit-1',
+    pullRequest: openPr(122),
+    merge: mergeRefused(),
+    branchingSync: {
+      status: 'skipped',
+      reason: 'pull request not observed as MERGED',
+      workBranch: 'develop',
+      integrationBranch: 'develop'
+    },
+    ...stateExtra
+  });
+  const calls = [];
+  const { result, output } = captureAll(() => queue.resumeBatch(manifest.batchId, {
+    root,
+    noSync: true,
+    autoMerge: true,
+    ...observerOptions(observed),
+    _invoke: (args) => {
+      calls.push(args);
+      writeRunState(root, args.runId, {
+        deliveryCommit: 'commit-2',
+        pullRequest: mergedPr(123, { head: 'feature/00002-beta' })
+      });
+      return 0;
+    }
+  }));
+  const after = queue.loadManifest(config, manifest.batchId);
+  return { root, config, after, calls, result, output, item: after.queue[0] };
+}
+
+test('AC1: autoMerge enabled and a completed run with an open pull request records awaiting_merge, pauses, and does not delegate the next spec', () => {
+  const { root, specs } = setupProject({ autoMerge: true });
+  try {
+    const calls = [];
+    const { result, output } = captureAll(() => queue.runBatch(specs, {
+      root,
+      noSync: true,
+      autoMerge: true,
+      _invoke: ({ runId, specPath }) => {
+        calls.push({ runId, specPath });
+        writeRunState(root, runId, {
+          deliveryCommit: 'commit-1',
+          pullRequest: openPr(122),
+          merge: mergeRefused(),
+          branchingSync: {
+            status: 'skipped',
+            reason: 'pull request not observed as MERGED',
+            workBranch: 'develop',
+            integrationBranch: 'develop'
+          }
+        });
+        return 0;
+      }
+    }));
+
+    assert.notEqual(result, 0, 'awaiting_merge must not report the batch as successfully completed');
+    assert.equal(calls.length, 1, 'the next queued spec is not delegated while PR #122 is open');
+
+    const manifest = queue.loadManifest(queue.loadConfig(root));
+    assert.equal(manifest.status, 'paused', 'the batch manifest pauses on awaiting_merge');
+    assert.equal(manifest.queue[0].status, 'awaiting_merge');
+    assert.equal(manifest.queue[1].status, 'pending');
+    assert.equal(itemPrNumber(manifest.queue[0]), '122', 'the awaiting item records the open pull request number');
+    assert.ok(combinedText(output, manifest, manifest.queue[0]).includes('122'), 'the pause names PR #122');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('AC1: a pull request already observed MERGED at run completion does not pause the queue', () => {
+  const { root, specs } = setupProject({ autoMerge: true });
+  try {
+    const calls = [];
+    const { result } = captureAll(() => queue.runBatch(specs, {
+      root,
+      noSync: true,
+      autoMerge: true,
+      _invoke: ({ runId }) => {
+        calls.push(runId);
+        writeRunState(root, runId, {
+          deliveryCommit: `commit-${calls.length}`,
+          pullRequest: mergedPr(calls.length === 1 ? 122 : 123),
+          merge: { requested: true, attempted: true, ok: true, reason: null },
+          branchingSync: { status: 'synced', workBranch: 'develop', integrationBranch: 'develop' }
+        });
+        return 0;
+      }
+    }));
+
+    assert.equal(result, 0);
+    assert.equal(calls.length, 2, 'both specs are delegated when each pull request already landed');
+    const manifest = queue.loadManifest(queue.loadConfig(root));
+    assert.deepEqual(manifest.queue.map(item => item.status), ['completed', 'completed']);
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('AC2: resume reconciles an awaiting_merge item against the observed MERGED state and clears it without re-executing its run', () => {
+  const { root, specs } = setupProject({ autoMerge: true });
+  const runId = 'run-pr-122';
+  const { config, manifest } = awaitingManifest(root, specs, runId);
+  writeRunState(root, runId, {
+    deliveryCommit: 'commit-1',
+    pullRequest: mergedPr(122),
+    merge: { requested: true, attempted: true, ok: true, reason: null },
+    branchingSync: { status: 'synced', workBranch: 'develop', integrationBranch: 'develop' }
+  });
+  try {
+    const calls = [];
+    const { result } = captureAll(() => queue.resumeBatch(manifest.batchId, {
+      root,
+      noSync: true,
+      autoMerge: true,
+      ...observerOptions({ number: 122, state: 'MERGED', merged: true }),
+      _invoke: (args) => {
+        calls.push(args);
+        writeRunState(root, args.runId, {
+          deliveryCommit: 'commit-2',
+          pullRequest: mergedPr(123, { head: 'feature/00002-beta' })
+        });
+        return 0;
+      }
+    }));
+
+    assert.equal(result, 0, 'the queue advances and completes after the merge is observed');
+    assert.equal(calls.length, 1, 'only the next spec is delegated; the merged item is not re-executed');
+    assert.notEqual(calls[0].runId, runId, 'the cleared item run is never delegated again');
+
+    const after = queue.loadManifest(config, manifest.batchId);
+    assert.ok(
+      ['completed', 'merged'].includes(after.queue[0].status),
+      `the merged item is cleared, got status ${after.queue[0].status}`
+    );
+    assert.equal(after.queue[0].runId, runId);
+    assert.equal(after.queue[0].deliveryCommit, 'commit-1');
+    assert.ok(itemShowsMerged(after.queue[0]), 'the cleared item records the observed MERGED state');
+    assert.equal(after.queue[1].status, 'completed');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('AC3: after a merge the next spec is delegated from the synchronized work-branch tip containing the merged queue item', () => {
+  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-ac3-'));
+  const root = path.join(parent, 'repo');
+  const origin = path.join(parent, 'origin.git');
+  fs.mkdirSync(root, { recursive: true });
+  const git = (...args) => {
+    const run = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
+    if (run.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${run.stderr}`);
+    return String(run.stdout || '').trim();
+  };
+  try {
+    git('init', '-q');
+    git('config', 'user.email', 'batch-test@example.invalid');
+    git('config', 'user.name', 'Batch Test');
+    git('config', 'commit.gpgsign', 'false');
+    fs.writeFileSync(path.join(root, 'base.txt'), 'base\n', 'utf8');
+    git('add', '-A');
+    git('commit', '-q', '-m', 'base');
+    git('branch', '-M', 'main');
+
+    writeSpec(root, '00001-alpha.md', '00001-alpha');
+    writeSpec(root, '00002-beta.md', '00002-beta');
+    writeConfig(root, {
+      autoMerge: true,
+      branching: {
+        workBranch: 'develop',
+        integrationBranch: 'main',
+        syncWorkBranchAfterMerge: true,
+        featurePrefix: 'feature/'
+      }
+    });
+    git('add', '-A');
+    git('commit', '-q', '-m', 'fixture specs');
+    git('branch', 'develop');
+    git('init', '-q', '--bare', origin);
+    git('remote', 'add', 'origin', origin);
+    git('push', '-q', 'origin', 'main', 'develop');
+
+    fs.writeFileSync(path.join(root, 'merged.txt'), 'merged queue item\n', 'utf8');
+    git('add', '-A');
+    git('commit', '-q', '-m', 'merged queue item');
+    git('push', '-q', 'origin', 'main');
+    const mergedSha = git('rev-parse', 'main');
+    // Local develop stays at the fixture commit: it does not yet contain
+    // the merged queue item until the batch syncs it before delegating.
+
+    const specs = [
+      path.join(root, '.sdw', 'specs', '00001-alpha.md'),
+      path.join(root, '.sdw', 'specs', '00002-beta.md')
+    ];
+    const runId = 'run-pr-122';
+    const { config, manifest } = awaitingManifest(root, specs, runId);
+    writeRunState(root, runId, {
+      deliveryCommit: 'commit-1',
+      pullRequest: mergedPr(122, { base: 'main' }),
+      merge: { requested: true, attempted: true, ok: true, reason: null },
+      branchingSync: {
+        status: 'skipped',
+        reason: 'pull request not observed as MERGED',
+        workBranch: 'develop',
+        integrationBranch: 'main'
+      }
+    });
+
+    const calls = [];
+    let captured = null;
+    const { result } = captureAll(() => queue.resumeBatch(manifest.batchId, {
+      root,
+      noSync: true,
+      autoMerge: true,
+      ...observerOptions({ number: 122, state: 'MERGED', merged: true }),
+      _invoke: (args) => {
+        calls.push(args);
+        const { config: _ignored, ...rest } = args;
+        const ancestor = spawnSync('git', ['merge-base', '--is-ancestor', mergedSha, 'develop'], { cwd: root, encoding: 'utf8' });
+        captured = {
+          specPath: args.specPath,
+          argsText: JSON.stringify(rest),
+          developTip: git('rev-parse', 'develop'),
+          developContainsMerged: ancestor.status === 0
+        };
+        writeRunState(root, args.runId, {
+          deliveryCommit: 'commit-2',
+          pullRequest: mergedPr(123, { head: 'feature/00002-beta', base: 'main' })
+        });
+        return 0;
+      }
+    }));
+
+    assert.equal(result, 0);
+    assert.equal(calls.length, 1, 'the merged item is cleared without re-execution and only the next spec runs');
+    assert.ok(captured, 'the next spec was delegated');
+    assert.ok(captured.specPath.includes('00002-beta'), 'the delegated spec is the next queued item');
+
+    const after = queue.loadManifest(config, manifest.batchId);
+    assert.equal(after.queue[1].status, 'completed');
+    const viaGitSync = captured.developContainsMerged && captured.developTip === mergedSha;
+    const viaInvokeBase = captured.argsText.includes(mergedSha);
+    const viaManifestBase = JSON.stringify(after.queue[1]).includes(mergedSha);
+    assert.ok(
+      viaGitSync || viaInvokeBase || viaManifestBase,
+      `next feature branch must start from the synchronized develop tip ${mergedSha} containing the merged item; `
+      + `develop at delegation was ${captured.developTip}, containsMerged=${captured.developContainsMerged}`
+    );
+  } finally {
+    fs.rmSync(parent, { recursive: true, force: true });
+  }
+});
+
+test('AC4: failing required checks keep the item awaiting_merge naming the pull request and the blocking reason', () => {
+  const reason = 'failing required checks: test';
+  const { root, after, calls, result, output, item } = resumeAwaiting({
+    observed: {
+      number: 122, state: 'OPEN', merged: false,
+      failingChecks: ['test'], activeThreads: 0,
+      blockingReason: reason, reason
+    },
+    stateExtra: {
+      reviewConvergence: { converged: false, failingChecks: ['test'], activeThreads: 0 },
+      merge: mergeRefused({ reason, error: 'merge refused: required checks failing' })
+    }
+  });
+  try {
+    assert.notEqual(result, 0, 'the batch must not report success while checks fail');
+    assert.equal(calls.length, 0, 'no spec is delegated while PR #122 has failing checks');
+    assert.equal(item.status, 'awaiting_merge');
+    assert.equal(after.queue[1].status, 'pending', 'the queue does not advance silently');
+    assert.ok(['paused', 'halted'].includes(after.status), `manifest pauses or halts, got ${after.status}`);
+    const text = combinedText(output, after, item);
+    assert.ok(text.includes('122'), 'the blocking report names PR #122');
+    assert.match(text, /check/i, 'the blocking report names the failing checks');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('AC4: unresolved blocking review threads keep the item awaiting_merge naming the pull request and the blocking reason', () => {
+  const reason = 'unresolved blocking review threads: 3';
+  const { root, after, calls, result, output, item } = resumeAwaiting({
+    observed: {
+      number: 122, state: 'OPEN', merged: false,
+      failingChecks: [], activeThreads: 3, unresolvedThreads: 3,
+      blockingReason: reason, reason
+    },
+    stateExtra: {
+      reviewConvergence: { converged: false, failingChecks: [], activeThreads: 3 },
+      merge: mergeRefused({ reason, error: 'merge refused: unresolved review threads' })
+    }
+  });
+  try {
+    assert.notEqual(result, 0);
+    assert.equal(calls.length, 0, 'no spec is delegated while blocking threads remain');
+    assert.equal(item.status, 'awaiting_merge');
+    assert.equal(after.queue[1].status, 'pending');
+    assert.ok(['paused', 'halted'].includes(after.status), `manifest pauses or halts, got ${after.status}`);
+    const text = combinedText(output, after, item);
+    assert.ok(text.includes('122'), 'the blocking report names PR #122');
+    assert.match(text, /thread|review/i, 'the blocking report names the unresolved review threads');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('AC4: a refused merge keeps the item awaiting_merge naming the pull request and the blocking reason', () => {
+  const reason = 'merge refused by branch protection: required approval missing';
+  const { root, after, calls, result, output, item } = resumeAwaiting({
+    observed: {
+      number: 122, state: 'OPEN', merged: false,
+      blockingReason: reason, reason,
+      merge: { requested: true, attempted: true, ok: false, error: reason }
+    },
+    stateExtra: {
+      merge: mergeRefused({ reason, error: reason }),
+      reviewConvergence: { converged: true, failingChecks: [], activeThreads: 0 }
+    }
+  });
+  try {
+    assert.notEqual(result, 0);
+    assert.equal(calls.length, 0, 'no spec is delegated after a refused merge');
+    assert.equal(item.status, 'awaiting_merge');
+    assert.equal(after.queue[1].status, 'pending');
+    assert.ok(['paused', 'halted'].includes(after.status), `manifest pauses or halts, got ${after.status}`);
+    const text = combinedText(output, after, item);
+    assert.ok(text.includes('122'), 'the blocking report names PR #122');
+    assert.match(text, /refused|branch protection|approval/i, 'the blocking report names the refused merge');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('AC4/AC2: an unrecognized observed pull-request state is rejected descriptively and never treated as merged', () => {
+  const { root, after, calls, result, output, item } = resumeAwaiting({
+    observed: { number: 122, state: 'SOME_FUTURE_STATE', merged: false },
+    stateExtra: {
+      pullRequest: openPr(122, { state: 'SOME_FUTURE_STATE' }),
+      reviewConvergence: { converged: false, failingChecks: [], activeThreads: 0 }
+    }
+  });
+  try {
+    assert.notEqual(result, 0);
+    assert.equal(calls.length, 0, 'an unrecognized state must not delegate the next spec');
+    assert.equal(item.status, 'awaiting_merge');
+    assert.equal(after.queue[1].status, 'pending');
+    const text = combinedText(output, after, item);
+    assert.ok(text.includes('122'), 'the rejection names PR #122');
+    assert.ok(
+      text.includes('SOME_FUTURE_STATE') || /unknown|unrecognized|unexpected|unrecognised/i.test(text),
+      'the rejection describes the unrecognized observed state'
+    );
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+// ---------------------------------------------------------------------------
+// AC5: with automation.autoMerge disabled the batch advances on run
+// completion as today, recording the open pull request number and state.
+// ---------------------------------------------------------------------------
+
+test('AC5: autoMerge disabled in config advances on run completion with an open pull request, recording its number and state', () => {
+  const { root, specs } = setupProject({ autoMerge: false });
+  try {
+    const calls = [];
+    const { result } = captureAll(() => queue.runBatch(specs, {
+      root,
+      noSync: true,
+      // Deliberately no options.autoMerge: the disabled config decides.
+      _invoke: ({ runId }) => {
+        calls.push(runId);
+        writeRunState(root, runId, {
+          deliveryCommit: `commit-${calls.length}`,
+          pullRequest: openPr(calls.length === 1 ? 122 : 123, calls.length === 1 ? {} : { head: 'feature/00002-beta' })
+        });
+        return 0;
+      }
+    }));
+
+    assert.equal(result, 0, 'with autoMerge disabled the queue completes on run completion');
+    assert.equal(calls.length, 2, 'the next spec is delegated without waiting for the open pull request');
+    const manifest = queue.loadManifest(queue.loadConfig(root));
+    assert.equal(manifest.status, 'completed');
+    assert.deepEqual(manifest.queue.map(item => item.status), ['completed', 'completed']);
+    assert.equal(itemPrNumber(manifest.queue[0]), '122', 'the advanced item records the open pull request number');
+    assert.equal(itemPrState(manifest.queue[0]), 'OPEN', 'the advanced item records the open pull request state');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('AC5: autoMerge disabled by option (--no-auto-merge) overrides an enabled config and advances, recording the open pull request', () => {
+  const { root, specs } = setupProject({ autoMerge: true });
+  try {
+    const calls = [];
+    const { result } = captureAll(() => queue.runBatch(specs, {
+      root,
+      noSync: true,
+      autoMerge: false,
+      _invoke: ({ runId }) => {
+        calls.push(runId);
+        writeRunState(root, runId, {
+          deliveryCommit: `commit-${calls.length}`,
+          pullRequest: openPr(calls.length === 1 ? 122 : 123, calls.length === 1 ? {} : { head: 'feature/00002-beta' })
+        });
+        return 0;
+      }
+    }));
+
+    assert.equal(result, 0);
+    assert.equal(calls.length, 2, 'no awaiting_merge pause when auto-merge is disabled by option');
+    const manifest = queue.loadManifest(queue.loadConfig(root));
+    assert.equal(manifest.queue[0].status, 'completed');
+    assert.equal(itemPrNumber(manifest.queue[0]), '122');
+    assert.equal(itemPrState(manifest.queue[0]), 'OPEN');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('AC5: resume with autoMerge disabled clears an awaiting_merge item on its recorded open pull request and advances', () => {
+  const { root, specs } = setupProject({ autoMerge: false });
+  const runId = 'run-pr-122';
+  const { config, manifest } = awaitingManifest(root, specs, runId);
+  writeRunState(root, runId, {
+    deliveryCommit: 'commit-1',
+    pullRequest: openPr(122),
+    merge: mergeRefused()
+  });
+  try {
+    const calls = [];
+    const { result } = captureAll(() => queue.resumeBatch(manifest.batchId, {
+      root,
+      noSync: true,
+      autoMerge: false,
+      _invoke: (args) => {
+        calls.push(args);
+        writeRunState(root, args.runId, {
+          deliveryCommit: 'commit-2',
+          pullRequest: openPr(123, { head: 'feature/00002-beta' })
+        });
+        return 0;
+      }
+    }));
+
+    assert.equal(result, 0, 'a disabled autoMerge resume advances instead of waiting for the merge');
+    assert.equal(calls.length, 1, 'only the next spec is delegated; the delivered item is not re-executed');
+    assert.notEqual(calls[0].runId, runId);
+    const after = queue.loadManifest(config, manifest.batchId);
+    assert.equal(after.queue[0].status, 'completed');
+    assert.equal(itemPrNumber(after.queue[0]), '122', 'the open pull request number stays recorded');
+    assert.equal(itemPrState(after.queue[0]), 'OPEN', 'the open pull request state stays recorded');
+    assert.equal(after.queue[1].status, 'completed');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+// ---------------------------------------------------------------------------
+// AC6: Step 8 records the merge attempt outcome (requested, attempted,
+// ok, reason) and the observed merged state in run state, and batch
+// reconciliation reads those recorded facts.
+// ---------------------------------------------------------------------------
+
+test('AC6: sdw-run Step 8 records the ship-pr merge outcome and convergence facts in run state', () => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-ac6-'));
+  const priorArgvFile = process.env.SDW_FAKE_SHIP_ARGV;
+  try {
+    const specDir = path.join(root, '.sdw', 'specs');
+    const stateDir = path.join(root, '.sdw', 'state');
+    fs.mkdirSync(specDir, { recursive: true });
+    fs.mkdirSync(stateDir, { recursive: true });
+    const slug = 'merge-recording';
+    fs.writeFileSync(path.join(specDir, `${slug}.md`), [
+      '---',
+      `slug: ${slug}`,
+      `title: ${slug}`,
+      '---',
+      `# ${slug}`,
+      '',
+      '## Acceptance Criteria',
+      '',
+      '- AC1: The system shall record the merge outcome.',
+      ''
+    ].join('\n'), 'utf8');
+    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
+      automation: { autoShip: true, autoMerge: true },
+      scmProvider: 'none'
+    }, null, 2), 'utf8');
+
+    // Fake skills root: every real skill is linked through, except
+    // sdw-ship-pr, which is replaced by a stub reporting a refused merge
+    // for open PR #122 (the real ship-pr report shape: no PR state field).
+    const realSkillsRoot = path.join(__dirname, '..', 'skills');
+    const fakeRoot = path.join(root, 'fake-skills');
+    fs.mkdirSync(fakeRoot, { recursive: true });
+    for (const entry of fs.readdirSync(realSkillsRoot)) {
+      if (!entry.startsWith('sdw-')) continue;
+      const realEntry = path.join(realSkillsRoot, entry);
+      if (!fs.statSync(realEntry).isDirectory()) continue;
+      if (entry === 'sdw-ship-pr') continue;
+      fs.symlinkSync(realEntry, path.join(fakeRoot, entry), 'dir');
+    }
+    const fakeShipDir = path.join(fakeRoot, 'sdw-ship-pr', 'scripts');
+    fs.mkdirSync(fakeShipDir, { recursive: true });
+    fs.writeFileSync(path.join(fakeRoot, 'sdw-ship-pr', 'SKILL.md'), '# sdw-ship-pr (fake)\n', 'utf8');
+    const argvFile = path.join(root, 'ship-argv.json');
+    process.env.SDW_FAKE_SHIP_ARGV = argvFile;
+    fs.writeFileSync(path.join(fakeShipDir, 'sdw_ship_pr.cjs'), [
+      "'use strict';",
+      "const fs = require('fs');",
+      "if (process.env.SDW_FAKE_SHIP_ARGV) { try { fs.writeFileSync(process.env.SDW_FAKE_SHIP_ARGV, JSON.stringify(process.argv)); } catch (e) {} }",
+      'const report = {',
+      '  success: true,',
+      "  shipStatus: 'delivered',",
+      '  blocking: false,',
+      '  pushed: false,',
+      "  pullRequest: { number: 122, url: 'https://example.invalid/pull/122', head: 'feature/merge-recording', base: 'develop', reused: false, dryRun: false },",
+      "  merge: { requested: true, attempted: true, ok: false, reason: 'merge refused: checks pending', error: 'merge refused: checks pending' },",
+      "  branchingSync: { status: 'skipped', reason: 'pull request not observed as MERGED', workBranch: 'develop', integrationBranch: 'develop' },",
+      "  reviewConvergence: { enabled: true, converged: false, rounds: 1, resolvedThreads: 0, activeThreads: 0, pendingThreads: [], failingChecks: ['test'], issuesFixed: [] }",
+      '};',
+      'console.log(JSON.stringify(report));',
+      ''
+    ].join('\n'), 'utf8');
+
+    const runId = `run-${Date.now()}-${slug}`;
+    const { result: exitCode } = captureAll(() => sdwRun.cmdRun({
+      root,
+      specPath: `.sdw/specs/${slug}.md`,
+      runId,
+      skillsRoot: fakeRoot,
+      minScore: 0,
+      skipReview: true,
+      skipPr: false,
+      implementation: {
+        mode: 'command',
+        segregateTests: false,
+        command: `node -e "const fs = require('fs'); fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({ taskId: process.env.SDW_TASK_ID, acIds: ['AC1'], filesChanged: ['.sdw/specs/${slug}.md'], summary: 'merge recording done' }));"`
+      },
+      scoring: judgeScoring()
+    }));
+
+    assert.equal(exitCode, 0, 'a single run still reports delivered when its merge attempt was refused (fire-and-forget unchanged)');
+    assert.ok(fs.existsSync(argvFile), 'the fake sdw-ship-pr was invoked through the skills root');
+    const shipArgv = JSON.parse(fs.readFileSync(argvFile, 'utf8'));
+    assert.ok(shipArgv.includes('--merge'), 'autonomous delivery requests the merge from sdw-ship-pr');
+
+    const state = stateManager.loadRunState(root, runId);
+    assert.equal(state.status, 'completed');
+    const recordedMerge = state.merge;
+    assert.ok(recordedMerge && typeof recordedMerge === 'object', 'run state top level records the Step 8 merge outcome (state.merge)');
+    assert.equal(recordedMerge.requested, true, 'the merge outcome records requested');
+    assert.equal(recordedMerge.attempted, true, 'the merge outcome records attempted');
+    assert.equal(recordedMerge.ok, false, 'the merge outcome records ok=false for a refused merge');
+    assert.match(String(recordedMerge.reason || recordedMerge.error || ''), /merge refused/i, 'the merge outcome records the refusal reason');
+    assert.ok(state.pullRequest, 'run state records the pull request');
+    assert.equal(state.pullRequest.number, 122);
+    const step8Merge = state.steps && state.steps[8] && state.steps[8].output && state.steps[8].output.merge;
+    assert.ok(step8Merge && typeof step8Merge === 'object', 'steps[8] output records the merge outcome');
+    assert.equal(step8Merge.ok, false);
+    assert.equal(step8Merge.requested, true);
+    assert.equal(step8Merge.attempted, true);
+    assert.deepEqual(
+      state.reviewConvergence && state.reviewConvergence.failingChecks,
+      ['test'],
+      'run state top level records the convergence facts batch reconciliation reads'
+    );
+    const observedNotMerged = (state.branchingSync && state.branchingSync.status === 'skipped')
+      || (state.steps[8].output.branchingSync && state.steps[8].output.branchingSync.status === 'skipped')
+      || recordedMerge.ok === false;
+    assert.ok(observedNotMerged, 'run state records that the pull request was not observed as MERGED');
+  } finally {
+    if (priorArgvFile === undefined) delete process.env.SDW_FAKE_SHIP_ARGV;
+    else process.env.SDW_FAKE_SHIP_ARGV = priorArgvFile;
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('AC6: batch reconciliation reads recorded facts with no observer: a recorded refused merge keeps awaiting_merge and names the reason', () => {
+  const { root, specs } = setupProject({ autoMerge: true });
+  const runId = 'run-pr-122';
+  const { config, manifest } = awaitingManifest(root, specs, runId);
+  writeRunState(root, runId, {
+    deliveryCommit: 'commit-1',
+    pullRequest: openPr(122),
+    merge: mergeRefused({ reason: 'merge refused: checks pending' }),
+    reviewConvergence: { converged: false, failingChecks: ['test'], activeThreads: 2 },
+    branchingSync: {
+      status: 'skipped',
+      reason: 'pull request not observed as MERGED',
+      workBranch: 'develop',
+      integrationBranch: 'develop'
+    }
+  });
+  try {
+    const calls = [];
+    // No observer seam at all: only the recorded run state can name the block.
+    const { result, output } = captureAll(() => queue.resumeBatch(manifest.batchId, {
+      root,
+      noSync: true,
+      autoMerge: true,
+      _invoke: (args) => { calls.push(args); return 0; }
+    }));
+
+    assert.notEqual(result, 0);
+    assert.equal(calls.length, 0, 'no spec is delegated on recorded refused facts alone');
+    const after = queue.loadManifest(config, manifest.batchId);
+    const item = after.queue[0];
+    assert.equal(item.status, 'awaiting_merge');
+    assert.equal(after.queue[1].status, 'pending');
+    assert.equal(after.status, 'paused');
+    assert.equal(itemPrNumber(item), '122');
+    const text = combinedText(output, after, item);
+    assert.ok(text.includes('122'), 'the recorded-fact pause names PR #122');
+    assert.match(text, /merge refused/i, 'the pause names the recorded merge refusal');
+    assert.match(text, /test/, 'the pause names the recorded failing check');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('AC6: batch reconciliation reads recorded facts with no observer: a recorded MERGED state clears the item without re-execution', () => {
+  const { root, specs } = setupProject({ autoMerge: true });
+  const runId = 'run-pr-122';
+  const { config, manifest } = awaitingManifest(root, specs, runId);
+  writeRunState(root, runId, {
+    deliveryCommit: 'commit-1',
+    pullRequest: mergedPr(122),
+    merge: { requested: true, attempted: true, ok: true, reason: null },
+    branchingSync: { status: 'synced', workBranch: 'develop', integrationBranch: 'develop' }
+  });
+  try {
+    const calls = [];
+    const { result } = captureAll(() => queue.resumeBatch(manifest.batchId, {
+      root,
+      noSync: true,
+      autoMerge: true,
+      _invoke: (args) => {
+        calls.push(args);
+        writeRunState(root, args.runId, {
+          deliveryCommit: 'commit-2',
+          pullRequest: mergedPr(123, { head: 'feature/00002-beta' })
+        });
+        return 0;
+      }
+    }));
+
+    assert.equal(result, 0, 'the recorded MERGED fact clears the item and completes the queue');
+    assert.equal(calls.length, 1, 'only the next spec is delegated');
+    assert.notEqual(calls[0].runId, runId, 'the cleared item is never re-executed');
+    const after = queue.loadManifest(config, manifest.batchId);
+    assert.ok(['completed', 'merged'].includes(after.queue[0].status));
+    assert.ok(itemShowsMerged(after.queue[0]), 'the cleared item records the observed MERGED state');
+    assert.equal(itemPrNumber(after.queue[0]), '122');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+// ---------------------------------------------------------------------------
+// AC7: the batch summary and `sdw-batch status` show awaiting_merge items
+// with their pull request number and observed state.
+// ---------------------------------------------------------------------------
+
+function pausedAwaitingProject() {
+  const { root, specs } = setupProject({ autoMerge: true });
+  const { result, output } = captureAll(() => queue.runBatch(specs, {
+    root,
+    noSync: true,
+    autoMerge: true,
+    _invoke: ({ runId }) => {
+      writeRunState(root, runId, {
+        deliveryCommit: 'commit-1',
+        pullRequest: openPr(122),
+        merge: mergeRefused(),
+        branchingSync: {
+          status: 'skipped',
+          reason: 'pull request not observed as MERGED',
+          workBranch: 'develop',
+          integrationBranch: 'develop'
+        }
+      });
+      return 0;
+    }
+  }));
+  assert.notEqual(result, 0, 'fixture: the batch pauses awaiting_merge');
+  const manifest = queue.loadManifest(queue.loadConfig(root));
+  assert.equal(manifest.queue[0].status, 'awaiting_merge', 'fixture: item 1 is awaiting_merge');
+  return { root, manifest, output };
+}
+
+test('AC7: the batch summary shows the awaiting_merge item with its pull request number and observed state', () => {
+  const { root, manifest, output } = pausedAwaitingProject();
+  try {
+    assert.match(output, /SDW Batch Execution Summary/, 'the pause prints the batch summary');
+    const line = output.split('\n').find(l => l.includes('awaiting_merge') && l.includes('00001-alpha'));
+    assert.ok(line, 'the summary has a row for the awaiting_merge item');
+    assert.ok(line.includes('122'), `the summary row names PR #122 (row: ${line})`);
+    assert.ok(line.includes('OPEN'), `the summary row shows the observed state OPEN (row: ${line})`);
+    assert.equal(itemPrNumber(manifest.queue[0]), '122');
+    assert.equal(itemPrState(manifest.queue[0]), 'OPEN');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('AC7: sdw-batch status shows the awaiting_merge item with its pull request number and observed state', () => {
+  const { root, manifest } = pausedAwaitingProject();
+  try {
+    const run = spawnSync(process.execPath, [CLI, 'status', manifest.batchId, '--root', root], {
+      cwd: root,
+      encoding: 'utf8'
+    });
+    assert.equal(run.status, 0, `sdw-batch status exits 0 (stderr: ${run.stderr})`);
+    const line = String(run.stdout || '').split('\n').find(l => l.includes('awaiting_merge'));
+    assert.ok(line, `status output has a line for the awaiting_merge item (stdout: ${run.stdout})`);
+    assert.ok(line.includes('122'), `the status line names PR #122 (line: ${line})`);
+    assert.ok(line.includes('OPEN'), `the status line shows the observed state OPEN (line: ${line})`);
+    assert.match(String(run.stdout), new RegExp(manifest.batchId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), 'status names the batch');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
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
