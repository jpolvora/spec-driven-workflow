# Conformance judge — 00109-us-147-retro-retro-003-close-verified-d

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (1)
- AC1: The system shall deliver requirements for remote work item #147: Retro RETRO-003: close verified-delivered tracker issues on integration-branch merge

## Code diff (6 file(s), 50788 byte(s))

### Touched files
- skills/sdw-batch/scripts/batch_queue.cjs
- skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
- skills/sdw-spec/scripts/providers/ado.cjs
- skills/sdw-spec/scripts/providers/base.cjs
- skills/sdw-spec/scripts/providers/github.cjs
- tests/sdw_close_delivered_issues.test.cjs

```diff
diff --git a/skills/sdw-batch/scripts/batch_queue.cjs b/skills/sdw-batch/scripts/batch_queue.cjs
index ed1b4ec..c41a9a6 100644
--- a/skills/sdw-batch/scripts/batch_queue.cjs
+++ b/skills/sdw-batch/scripts/batch_queue.cjs
@@ -655,6 +655,138 @@ function readScmPullRequestState(config, prNumber) {
   return null;
 }
 
+// Spec 00109 (RETRO-003): on awaiting-merge reconciliation, discharge the
+// same source-issue closure sdw-ship-pr records: MERGED closes the spec's
+// tracker item once with a delivery reference, anything else records the
+// exact skipped fallback on the item. Batch reconciliation is synchronous,
+// so this shells out to the same SCM CLIs readScmPullRequestState queries
+// (gh / az) instead of the async provider contract.
+function closureProviderLabel(name) {
+  const norm = String(name || '').trim().toLowerCase();
+  if (norm === 'github' || norm === 'gh') return 'github';
+  if (norm === 'ado' || norm === 'azure-devops' || norm === 'azure_devops' || norm === 'az') return 'ado';
+  return null;
+}
+
+const BATCH_CLOSURE_MISSING_RE = /could not resolve|not found|does not exist/i;
+
+function batchFrontmatterValue(content, key) {
+  const match = String(content || '').match(new RegExp(`^${key}:\\s*(.*)$`, 'm'));
+  if (!match) return null;
+  const raw = match[1].trim().replace(/^["']|["']$/g, '');
+  return raw && raw !== 'null' && raw !== '~' ? raw : null;
+}
+
+function resolveBatchIssueLink(config, item, state) {
+  const candidates = [
+    state && state.issueLink,
+    item && item.issueLink
+  ].filter(candidate => candidate && typeof candidate === 'object');
+  for (const candidate of candidates) {
+    if (candidate.sourceIssue || candidate.id || candidate.provider || candidate.source) {
+      return {
+        id: candidate.id || null,
+        provider: candidate.provider || candidate.source || null,
+        sourceIssue: candidate.sourceIssue || null,
+        sourceRepo: candidate.sourceRepo || null
+      };
+    }
+  }
+  try {
+    if (item && item.spec) {
+      const specPath = resolveSpec(item.spec, config);
+      if (specPath && fs.existsSync(specPath)) {
+        const content = fs.readFileSync(specPath, 'utf8').split(/\r?\n/).slice(0, 25).join('\n');
+        return {
+          id: batchFrontmatterValue(content, 'id'),
+          provider: batchFrontmatterValue(content, 'source'),
+          sourceIssue: batchFrontmatterValue(content, 'sourceIssue'),
+          sourceRepo: batchFrontmatterValue(content, 'sourceRepo')
+        };
+      }
+    }
+  } catch (e) {}
+  return {};
+}
+
+function runScmCli(config, args) {
+  const result = spawnSync(args[0], args.slice(1), { cwd: config.root, encoding: 'utf8' });
+  const text = String(result.stderr || '').trim()
+    || String(result.stdout || '').trim()
+    || (result.error ? result.error.message : '');
+  return { ok: !result.error && result.status === 0, stdout: String(result.stdout || ''), text };
+}
+
+function reconcileBatchIssueClosure({ config, item, state, merged, prNumber, prUrl }) {
+  const rawPrNumber = prNumber !== null && prNumber !== undefined
+    ? prNumber
+    : (prNumberOf(item) ?? prNumberOf(state));
+  const prNum = rawPrNumber !== null && rawPrNumber !== undefined && /^\d+$/.test(String(rawPrNumber).trim())
+    ? Number(String(rawPrNumber).trim())
+    : (rawPrNumber ?? null);
+  const record = (status, issueId, provider, reason) => ({ status, issueId, provider, prNumber: prNum, reason });
+  try {
+    const link = resolveBatchIssueLink(config, item, state);
+    const rawIssueId = link.sourceIssue || link.id;
+    const issueId = rawIssueId && /^\d+$/.test(String(rawIssueId).trim()) ? String(rawIssueId).trim() : null;
+    const linkProviderRaw = link.provider || link.source || null;
+    const trackerProvider = linkProviderRaw
+      ? closureProviderLabel(linkProviderRaw)
+      : closureProviderLabel(config && config.scmProvider);
+    if (!issueId || !trackerProvider) {
+      return record('skipped', null, null, 'specification has no tracker-backed source issue');
+    }
+    const providerLabel = closureProviderLabel(config && config.scmProvider) || trackerProvider;
+    if (!merged) {
+      return record('skipped', issueId, providerLabel, 'pull request not observed as MERGED');
+    }
+    const deliveryComment = prUrl ? `Delivered by ${prUrl}` : `Delivered by pull request #${prNum}`;
+    const repo = providerLabel === 'github' ? (link.sourceRepo || null) : null;
+    // Fetch first so an already-closed or missing item is recorded without
+    // issuing a duplicate close mutation.
+    if (providerLabel === 'github') {
+      const view = runScmCli(config, ['gh', 'issue', 'view', issueId, ...(repo ? ['--repo', repo] : []), '--json', 'number,title,body,url,state,labels']);
+      if (!view.ok) {
+        if (BATCH_CLOSURE_MISSING_RE.test(view.text)) return record('missing', issueId, providerLabel, view.text);
+      } else {
+        try {
+          const parsed = JSON.parse(view.stdout);
+          if (String(parsed.state || '').trim().toUpperCase() === 'CLOSED') {
+            return record('already_closed', issueId, providerLabel, null);
+          }
+        } catch (e) {}
+      }
+      const close = runScmCli(config, ['gh', 'issue', 'close', issueId, ...(repo ? ['--repo', repo] : []), '--comment', deliveryComment]);
+      if (!close.ok) {
+        return record(BATCH_CLOSURE_MISSING_RE.test(close.text) ? 'missing' : 'failed', issueId, providerLabel, close.text || 'GitHub closeIssue failed');
+      }
+      return record('closed', issueId, providerLabel, null);
+    }
+    if (providerLabel === 'ado') {
+      const view = runScmCli(config, ['az', 'boards', 'work-item', 'show', '--id', issueId, '--output', 'json']);
+      if (!view.ok) {
+        if (BATCH_CLOSURE_MISSING_RE.test(view.text)) return record('missing', issueId, providerLabel, view.text);
+      } else {
+        try {
+          const parsed = JSON.parse(view.stdout);
+          const fields = (parsed && parsed.fields) || {};
+          if (String(fields['System.State'] || '').trim().toLowerCase() === 'closed') {
+            return record('already_closed', issueId, providerLabel, null);
+          }
+        } catch (e) {}
+      }
+      const close = runScmCli(config, ['az', 'boards', 'work-item', 'update', '--id', issueId, '--state', 'Closed', '--discussion', deliveryComment]);
+      if (!close.ok) {
+        return record(BATCH_CLOSURE_MISSING_RE.test(close.text) ? 'missing' : 'failed', issueId, providerLabel, close.text || 'Azure DevOps closeIssue failed');
+      }
+      return record('closed', issueId, providerLabel, null);
+    }
+    return record('failed', issueId, providerLabel, `closeIssue is not available for provider "${providerLabel}"`);
+  } catch (err) {
+    return record('failed', null, null, err && err.message ? err.message : String(err));
+  }
+}
+
 function blockingReasons({ observed, state } = {}) {
   const reasons = [];
   const push = value => {
@@ -999,6 +1131,14 @@ function executeQueue(manifest, config, options) {
         item.status = 'awaiting_merge';
         item.blockingReason = reasonText;
         item.error = reasonText;
+        item.issueClosure = reconcileBatchIssueClosure({
+          config,
+          item,
+          state: awaitingState,
+          merged: false,
+          prNumber: recon.prNumber,
+          prUrl: (item.pullRequest && item.pullRequest.url) || null
+        });
         manifest.status = 'paused';
         saveManifest(config, manifest);
         say(options, `[sdw-batch] "${item.slug}" remains awaiting_merge for pull request ${prLabel}: ${reasonText}.`);
@@ -1026,6 +1166,14 @@ function executeQueue(manifest, config, options) {
         printSummary(manifest, options);
         return 1;
       }
+      item.issueClosure = reconcileBatchIssueClosure({
+        config,
+        item,
+        state: awaitingState,
+        merged: true,
+        prNumber: recon.prNumber,
+        prUrl: (item.pullRequest && item.pullRequest.url) || null
+      });
       if (sync.sha) item.syncedWorkBranchTip = sync.sha;
       item.status = 'completed';
       item.error = null;
@@ -1320,6 +1468,7 @@ module.exports = {
   readScmPullRequestState,
   readRunState,
   reconcileAwaitingMerge,
+  reconcileBatchIssueClosure,
   recoverFollowUps,
   resolveAutoMerge,
   resolveSpec,
diff --git a/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs b/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
index 8863614..1f431a8 100644
--- a/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
+++ b/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
@@ -162,6 +162,78 @@ function resolveIssueLink(projectRoot, specSlug) {
   return empty;
 }
 
+// Spec 00109 (RETRO-003): close the spec's source tracker item once its pull
+// request is observed MERGED (any target branch). GitHub only auto-closes
+// closing-keyword issues on merge to the default branch, so an
+// integration-branch merge left delivered work open. The record is exactly
+// { status, issueId, provider, prNumber, reason }: closed/already_closed
+// carry reason null; skipped carries an exact reason and never mutates the
+// tracker; missing/failed name the error without rewriting the landed merge.
+function normalizeClosureProvider(name) {
+  const norm = String(name || '').trim().toLowerCase();
+  if (norm === 'github' || norm === 'gh') return 'github';
+  if (norm === 'ado' || norm === 'azure-devops' || norm === 'azure_devops' || norm === 'az') return 'ado';
+  return null;
+}
+
+const CLOSURE_MISSING_RE = /could not resolve|not found|does not exist/i;
+
+async function reconcileIssueClosure({ issueLink, scmProviderName, prNumber, prUrl, dryRun, merged, provider, createProvider }) {
+  const record = (status, issueId, providerLabel, reason) => ({ status, issueId, provider: providerLabel, prNumber, reason });
+  try {
+    const rawIssueId = issueLink && (issueLink.sourceIssue || issueLink.id);
+    const issueId = rawIssueId && /^\d+$/.test(String(rawIssueId).trim()) ? String(rawIssueId).trim() : null;
+    const trackerProvider = normalizeClosureProvider(issueLink && issueLink.provider);
+    if (!issueId || !trackerProvider) {
+      return record('skipped', null, null, 'specification has no tracker-backed source issue');
+    }
+    const providerLabel = normalizeClosureProvider(scmProviderName) || trackerProvider;
+    if (dryRun) {
+      return record('skipped', issueId, providerLabel, 'dry-run');
+    }
+    if (!merged) {
+      return record('skipped', issueId, providerLabel, 'pull request not observed as MERGED');
+    }
+    let closureProvider = provider || null;
+    if (!closureProvider && typeof createProvider === 'function') {
+      try { closureProvider = createProvider(); } catch (e) { closureProvider = null; }
+    }
+    if (!closureProvider || typeof closureProvider.closeIssue !== 'function') {
+      return record('failed', issueId, providerLabel, `closeIssue is not available for provider "${providerLabel}"`);
+    }
+    if (typeof closureProvider.fetchWorkItem === 'function') {
+      try {
+        const item = await closureProvider.fetchWorkItem(issueId);
+        const state = String((item && item.state) || '').trim().toLowerCase();
+        if (state === 'closed') {
+          return record('already_closed', issueId, providerLabel, null);
+        }
+      } catch (fetchErr) {
+        if (CLOSURE_MISSING_RE.test(fetchErr && fetchErr.message ? fetchErr.message : String(fetchErr))) {
+          return record('missing', issueId, providerLabel, fetchErr.message);
+        }
+        // Any other fetch failure does not block the close attempt below.
+      }
+    }
+    const comment = prUrl
+      ? `Delivered by ${prUrl}`
+      : `Delivered by pull request #${prNumber}`;
+    const repo = trackerProvider === 'github' ? (issueLink.sourceRepo || undefined) : undefined;
+    try {
+      await closureProvider.closeIssue({ issueId, repo, comment });
+      return record('closed', issueId, providerLabel, null);
+    } catch (closeErr) {
+      const message = closeErr && closeErr.message ? closeErr.message : String(closeErr);
+      return record(CLOSURE_MISSING_RE.test(message) ? 'missing' : 'failed', issueId, providerLabel, message);
+    }
+  } catch (err) {
+    const rawIssueId = issueLink && (issueLink.sourceIssue || issueLink.id);
+    const issueId = rawIssueId && /^\d+$/.test(String(rawIssueId).trim()) ? String(rawIssueId).trim() : null;
+    const providerLabel = issueId ? (normalizeClosureProvider(scmProviderName) || normalizeClosureProvider(issueLink && issueLink.provider)) : null;
+    return record('failed', issueId, providerLabel, err && err.message ? err.message : String(err));
+  }
+}
+
 function stripClosingKeywordLines(text) {
   return String(text || '')
     .split(/\r?\n/)
@@ -1029,6 +1101,7 @@ async function runShipPr(options = {}, customExecutor = null) {
     merge: options.merge
       ? { requested: true, attempted: false, ok: null, reason: 'delivery did not reach merge step' }
       : null,
+    issueClosure: null,
     branchingSync: null,
     reviewConvergence: {
       enabled: scmCodeReviewEnabled,
@@ -2108,6 +2181,28 @@ async function runShipPr(options = {}, customExecutor = null) {
       }
     }
 
+    // Step 4.7: Source-issue closure on observed MERGED (spec 00109).
+    // Discharge uses only observations already made above: this run's own
+    // --merge observation (mergeAccepted) or the sync observer's read of a
+    // later maintainer merge (prMerged). A closure failure is recorded on
+    // the report and never rewrites the landed delivery.
+    if (report.pullRequest && report.pullRequest.number !== null && report.pullRequest.number !== undefined && String(report.pullRequest.number).trim() !== '') {
+      const rawPrNumber = report.pullRequest.number;
+      const closurePrNumber = /^\d+$/.test(String(rawPrNumber).trim()) ? Number(String(rawPrNumber).trim()) : rawPrNumber;
+      report.issueClosure = await reconcileIssueClosure({
+        issueLink,
+        scmProviderName,
+        prNumber: closurePrNumber,
+        prUrl: report.pullRequest.url || null,
+        dryRun,
+        merged: Boolean(mergeAccepted || prMerged),
+        provider: providerEarly || mergeObserver || null,
+        createProvider: () => (scmContract && typeof scmContract.createScmProvider === 'function' && scmProviderName && scmProviderName !== 'none')
+          ? scmContract.createScmProvider(scmProviderName, { executor })
+          : null
+      });
+    }
+
     // Step 5: State Persistence (never in dry-run: AC13 forbids writing run state)
     if (options.runId && !dryRun) {
       const stateFilePath = locateStateFile(projectRoot, options.runId, specSlug, config);
@@ -2136,6 +2231,7 @@ async function runShipPr(options = {}, customExecutor = null) {
               adaptedActivePr: Boolean(report.adaptedActivePr),
               pushedBranch: report.pushed ? head : null,
               merge: report.merge || null,
+              issueClosure: report.issueClosure || null,
               branchingSync: report.branchingSync || null,
               reviewConvergence: report.reviewConvergence
             }
diff --git a/skills/sdw-spec/scripts/providers/ado.cjs b/skills/sdw-spec/scripts/providers/ado.cjs
index 0f1b4c8..a235fb5 100644
--- a/skills/sdw-spec/scripts/providers/ado.cjs
+++ b/skills/sdw-spec/scripts/providers/ado.cjs
@@ -10,7 +10,8 @@ const {
   htmlToMarkdown,
   assertResolutionComment,
   extractAcceptanceCriteria,
-  cliFailure
+  cliFailure,
+  validateCloseIssueInput
 } = require('./base.cjs');
 
 // Spec 00080: both Azure DevOps URL shapes carry the organization and project,
@@ -465,6 +466,24 @@ class AzureDevOpsProvider extends ScmProvider {
       throw cliFailure('Azure DevOps mergePullRequest', err);
     }
   }
+
+  /**
+   * Completes a work item (state Closed) with an optional delivery-reference
+   * discussion comment.
+   */
+  async closeIssue(options = {}) {
+    const { issueId, comment, dryRun } = validateCloseIssueInput(options);
+    if (dryRun) {
+      return { closed: true, dryRun: true, issueId };
+    }
+    const commentArg = comment ? ` --discussion "${comment.replace(/(["\\$`])/g, '\\$1')}"` : '';
+    try {
+      this.executor(`az boards work-item update --id ${issueId} --state Closed${commentArg}`);
+      return { closed: true, dryRun: false, issueId };
+    } catch (err) {
+      throw cliFailure('Azure DevOps closeIssue', err);
+    }
+  }
 }
 
 /**
diff --git a/skills/sdw-spec/scripts/providers/base.cjs b/skills/sdw-spec/scripts/providers/base.cjs
index 082fc88..943a1bf 100644
--- a/skills/sdw-spec/scripts/providers/base.cjs
+++ b/skills/sdw-spec/scripts/providers/base.cjs
@@ -77,6 +77,45 @@ class ScmProvider {
   async mergePullRequest(options = {}) {
     throw new Error('mergePullRequest must be implemented by provider.');
   }
+
+  async closeIssue(options = {}) {
+    validateCloseIssueInput(options);
+    throw new Error('closeIssue must be implemented by provider.');
+  }
+}
+
+// Shared closeIssue input contract (spec 00109): a numeric issueId is
+// required, repo coordinates must be owner/repo when supplied, and a
+// supplied comment must be a non-empty string. Validation runs before any
+// CLI call (and before dry-run short-circuits) so bad input never mutates.
+function validateCloseIssueInput(options = {}) {
+  const { issueId, repo, comment } = options || {};
+  if (issueId === undefined || issueId === null || String(issueId).trim() === '') {
+    throw new Error('issueId is required for closeIssue.');
+  }
+  if (!/^\d+$/.test(String(issueId).trim())) {
+    throw new Error(`issueId must be numeric for closeIssue: ${issueId}`);
+  }
+  let repoValue = null;
+  if (repo !== undefined && repo !== null && String(repo).trim() !== '') {
+    repoValue = String(repo).trim();
+    if (!/^[^\s#/?]+\/[^\s#/?]+$/.test(repoValue)) {
+      throw new Error(`repo must be in owner/repo form for closeIssue: ${repo}`);
+    }
+  }
+  let commentValue = null;
+  if (comment !== undefined && comment !== null) {
+    if (typeof comment !== 'string' || comment.trim() === '') {
+      throw new Error('comment must be a non-empty string for closeIssue.');
+    }
+    commentValue = comment.trim();
+  }
+  return {
+    issueId: String(issueId).trim(),
+    repo: repoValue,
+    comment: commentValue,
+    dryRun: Boolean(options && options.dryRun)
+  };
 }
 
 /**
@@ -165,5 +204,6 @@ module.exports = {
   htmlToMarkdown,
   assertResolutionComment,
   extractAcceptanceCriteria,
-  cliFailure
+  cliFailure,
+  validateCloseIssueInput
 };
diff --git a/skills/sdw-spec/scripts/providers/github.cjs b/skills/sdw-spec/scripts/providers/github.cjs
index 38506f7..56df2cc 100644
--- a/skills/sdw-spec/scripts/providers/github.cjs
+++ b/skills/sdw-spec/scripts/providers/github.cjs
@@ -9,7 +9,8 @@ const {
   assertSafeRef,
   assertResolutionComment,
   extractAcceptanceCriteria,
-  cliFailure
+  cliFailure,
+  validateCloseIssueInput
 } = require('./base.cjs');
 
 // Spec 00080: the item URL carries the repository that owns the issue, so the
@@ -650,6 +651,26 @@ class GitHubProvider extends ScmProvider {
       throw cliFailure('GitHub mergePullRequest', err);
     }
   }
+
+  /**
+   * Closes a GitHub issue, optionally in an explicit owner/repo and with a
+   * delivery-reference comment. Callers observe the merge first; an
+   * accepted close command is the mutation, never a merge proof.
+   */
+  async closeIssue(options = {}) {
+    const { issueId, repo, comment, dryRun } = validateCloseIssueInput(options);
+    if (dryRun) {
+      return { closed: true, dryRun: true, issueId };
+    }
+    const repoArg = repo ? ` --repo ${repo}` : '';
+    const commentArg = comment ? ` --comment "${comment.replace(/(["\\$`])/g, '\\$1')}"` : '';
+    try {
+      this.executor(`gh issue close ${issueId}${repoArg}${commentArg}`);
+      return { closed: true, dryRun: false, issueId };
+    } catch (err) {
+      throw cliFailure('GitHub closeIssue', err);
+    }
+  }
 }
 
 /**
diff --git a/tests/sdw_close_delivered_issues.test.cjs b/tests/sdw_close_delivered_issues.test.cjs
new file mode 100644
index 0000000..3cfd814
--- /dev/null
+++ b/tests/sdw_close_delivered_issues.test.cjs
@@ -0,0 +1,698 @@
+'use strict';
+
+// Spec 00109 (issue 147), AC1: Retro RETRO-003 — close verified-delivered
+// tracker issues on integration-branch merge.
+//
+// Observed failure (spec Description): GitHub only auto-closes issues for
+// closing keywords on merge to the *default* branch, so issues delivered
+// through PRs merged to the integration branch (`develop`) stayed OPEN
+// (#129-#134) until the operator closed them manually. Child PR bodies are
+// not re-parsed on the later `develop -> master` promotion either.
+//
+// Red-phase contract for the implementation task. Tests assert public
+// behavior only:
+// - The SCM provider contract gains `closeIssue({ issueId, repo, comment,
+//   dryRun })` for both providers (GitHub `gh issue close`, Azure DevOps
+//   `az boards work-item update --state Closed`), with descriptive input
+//   rejection, dry-run without mutation, and CLI failures surfaced.
+// - sdw-ship-pr records `report.issueClosure` whenever a pull request is
+//   observed MERGED (its own `--merge` observation or a maintainer merging
+//   later, observed on a re-run): the spec's source tracker item is closed
+//   exactly once with a delivery-reference comment naming the merged PR.
+//   The record is exactly `{ status, issueId, provider, prNumber, reason }`:
+//   `closed`/`already_closed` carry `reason: null`; `skipped` carries the
+//   exact reasons pinned below and never mutates the tracker; a missing
+//   item or a failed close is recorded (`missing`/`failed`) without
+//   rewriting the truth that the merge itself landed.
+// - sdw-batch awaiting-merge reconciliation discharges the same closure
+//   when resume observes MERGED, and records the exact `skipped` fallback
+//   on the manifest item while the PR is still open.
+// - Local/`null` source specs are a no-op. Legacy specs predating
+//   `sourceIssue`/`sourceRepo` close through their persisted `id`.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('fs');
+const path = require('path');
+const os = require('os');
+
+const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
+const { createScmProvider, ScmProvider } = require('../skills/sdw-spec/scripts/scm_provider_contract.cjs');
+const queue = require('../skills/sdw-batch/scripts/batch_queue.cjs');
+
+const SPEC_SLUG = '00109-close-delivered';
+const PR_NUMBER = 42;
+const PR_URL = 'https://github.com/fake-owner/fake-repo/pull/42';
+const SOURCE_REPO = 'jpolvora/spec-driven-workflow';
+
+// ---------------------------------------------------------------------------
+// Provider contract: closeIssue
+// ---------------------------------------------------------------------------
+
+test('00109 AC1: GitHub closeIssue closes via gh issue close with repo and delivery-reference comment', async () => {
+  const issued = [];
+  const provider = createScmProvider('github', { executor: (cmd) => { issued.push(cmd); return ''; } });
+
+  const result = await provider.closeIssue({
+    issueId: 147,
+    repo: SOURCE_REPO,
+    comment: `Delivered by ${PR_URL}`
+  });
+
+  assert.strictEqual(result.closed, true);
+  assert.strictEqual(result.dryRun, false);
+  assert.strictEqual(String(result.issueId), '147');
+  const closeCalls = issued.filter((cmd) => cmd.startsWith('gh issue close 147'));
+  assert.strictEqual(closeCalls.length, 1, 'exactly one gh issue close is issued');
+  assert.ok(closeCalls[0].includes(`--repo ${SOURCE_REPO}`), 'cross-repository items close in the owning repository');
+  assert.ok(issued.join('\n').includes(PR_URL), 'the delivery-reference comment names the merged pull request');
+
+  // Legacy shape: no repo recorded on the spec, so no --repo coordinate is invented.
+  const legacyIssued = [];
+  const legacy = createScmProvider('github', { executor: (cmd) => { legacyIssued.push(cmd); return ''; } });
+  await legacy.closeIssue({ issueId: '97' });
+  const legacyClose = legacyIssued.filter((cmd) => cmd.startsWith('gh issue close 97'));
+  assert.strictEqual(legacyClose.length, 1);
+  assert.ok(!legacyClose[0].includes('--repo'), 'no --repo flag without a persisted sourceRepo');
+});
+
+test('00109 AC1: GitHub closeIssue rejects invalid inputs without issuing commands and surfaces CLI failures', async () => {
+  const issued = [];
+  const provider = createScmProvider('github', { executor: (cmd) => { issued.push(cmd); return ''; } });
+
+  await assert.rejects(() => provider.closeIssue({}), /issueId is required/, 'missing issueId is rejected');
+  await assert.rejects(() => provider.closeIssue({ issueId: 'issue-147' }), /issueId must be numeric/, 'non-numeric issueId is rejected');
+  await assert.rejects(
+    () => provider.closeIssue({ issueId: 147, repo: 'notowner' }),
+    /repo must be in owner\/repo form/,
+    'a malformed repo coordinate is rejected by name'
+  );
+  await assert.rejects(
+    () => provider.closeIssue({ issueId: 147, comment: '   ' }),
+    /comment must be a non-empty string/,
+    'a blank comment is rejected'
+  );
+  assert.deepStrictEqual(issued, [], 'invalid input never reaches the CLI');
+
+  const failing = createScmProvider('github', {
+    executor: () => { const err = new Error('Resource not accessible by integration'); err.stderr = 'Resource not accessible by integration'; throw err; }
+  });
+  await assert.rejects(
+    () => failing.closeIssue({ issueId: 147 }),
+    /GitHub closeIssue failed: Resource not accessible by integration/,
+    'CLI failures are reported, not swallowed'
+  );
+});
+
+test('00109 AC1: Azure DevOps closeIssue completes the work item, honours dry-run, and rejects invalid input', async () => {
+  const issued = [];
+  const provider = createScmProvider('ado', { executor: (cmd) => { issued.push(cmd); return ''; } });
+
+  const result = await provider.closeIssue({ issueId: 512, comment: `Delivered by pull request #${PR_NUMBER}` });
+  assert.strictEqual(result.closed, true);
+  assert.strictEqual(result.dryRun, false);
+  assert.strictEqual(String(result.issueId), '512');
+  const joined = issued.join('\n');
+  assert.ok(joined.includes('az boards work-item update'), 'the Azure CLI work-item update is issued');
+  assert.ok(/--id 512\b/.test(joined), 'the update targets the delivered work item');
+  assert.ok(joined.includes('--state Closed'), 'the work-item state transition is Closed');
+  assert.ok(joined.includes(`pull request #${PR_NUMBER}`), 'the delivery-reference comment reaches the tracker');
+
+  const dryProvider = createScmProvider('ado', { executor: () => { throw new Error('must not run'); } });
+  const dryResult = await dryProvider.closeIssue({ issueId: 512, dryRun: true });
+  assert.strictEqual(dryResult.closed, true);
+  assert.strictEqual(dryResult.dryRun, true, 'dry-run returns the planned closure without invoking the CLI');
+
+  const guarded = [];
+  const guardedProvider = createScmProvider('ado', { executor: (cmd) => { guarded.push(cmd); return ''; } });
+  await assert.rejects(() => guardedProvider.closeIssue({ issueId: 'AB-512' }), /issueId must be numeric/);
+  assert.deepStrictEqual(guarded, [], 'invalid input never reaches the CLI');
+
+  const failing = createScmProvider('ado', {
+    executor: () => { const err = new Error('work item not found'); err.stderr = 'work item not found'; throw err; }
+  });
+  await assert.rejects(() => failing.closeIssue({ issueId: 512 }), /Azure DevOps closeIssue failed: work item not found/);
+
+  const base = new ScmProvider({ executor: () => '' });
+  await assert.rejects(() => base.closeIssue({ issueId: 512 }), /closeIssue must be implemented by provider\./);
+});
+
+test('00109 AC1: GitHub closeIssue dry-run never invokes the executor', async () => {
+  const provider = createScmProvider('github', { executor: () => { throw new Error('must not run'); } });
+  const result = await provider.closeIssue({ issueId: 147, repo: SOURCE_REPO, comment: `Delivered by ${PR_URL}`, dryRun: true });
+  assert.strictEqual(result.closed, true);
+  assert.strictEqual(result.dryRun, true);
+  assert.strictEqual(String(result.issueId), '147');
+});
+
+// ---------------------------------------------------------------------------
+// sdw-ship-pr reconciliation on observed MERGED
+// ---------------------------------------------------------------------------
+
+function writeShipSpec(tmpDir, { id = '147', source = 'github', sourceIssue = '147', sourceRepo = SOURCE_REPO } = {}) {
+  const specsDir = path.join(tmpDir, '.sdw', 'specs');
+  fs.mkdirSync(specsDir, { recursive: true });
+  const lines = [
+    '---',
+    `id: ${id === null ? 'null' : JSON.stringify(String(id))}`,
+    `slug: ${SPEC_SLUG}`,
+    'title: "close delivered issues on integration merge"',
+    `source: ${source}`
+  ];
+  if (sourceIssue !== null) lines.push(`sourceIssue: ${sourceIssue}`);
+  if (sourceRepo !== null) lines.push(`sourceRepo: ${sourceRepo}`);
+  lines.push('status: draft', '---', '', `# Specification — ${SPEC_SLUG}`, '');
+  fs.writeFileSync(path.join(specsDir, `${SPEC_SLUG}.md`), lines.join('\n'), 'utf8');
+}
+
+function cliError(message) {
+  const err = new Error(message);
+  err.stderr = message;
+  return err;
+}
+
+function setupShipWorkspace(options = {}) {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-close-delivered-'));
+  fs.mkdirSync(path.join(tmpDir, '.sdw', 'state'), { recursive: true });
+  const config = {
+    scmProvider: 'github',
+    baseBranch: 'develop',
+    pushDelivery: false,
+    scmCodeReviewEnabled: true,
+    requiredBuild: false,
+    runAllTests: false,
+    securityChecksEnabled: false,
+    ...(options.branching ? { branching: options.branching } : {})
+  };
+  fs.writeFileSync(path.join(tmpDir, '.sdw', 'config.json'), JSON.stringify(config, null, 2), 'utf8');
+  writeShipSpec(tmpDir, options.spec || {});
+
+  const calls = [];
+  let closeAttempts = 0;
+  let issueState = options.issueState || 'OPEN';
+  const notFound = `GraphQL: Could not resolve to an issue or pull request with the number ${options.issueNumber || 147}.`;
+
+  const fakeExecutor = (cmd) => {
+    calls.push(cmd);
+    if (cmd.includes('--input')) {
+      const match = cmd.match(/--input\s+"([^"]+)"/);
+      if (match && fs.existsSync(match[1])) {
+        const payload = fs.readFileSync(match[1], 'utf8');
+        if (payload.includes('reviewThreads')) {
+          return JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes: [] } } } } });
+        }
+      }
+      return '{}';
+    }
+    if (cmd.startsWith('gh issue close')) {
+      closeAttempts += 1;
+      if (options.missingIssue) throw cliError(notFound);
+      if (closeAttempts <= (options.failCloseTimes || 0)) throw cliError('temporary failure closing issue (503)');
+      issueState = 'CLOSED';
+      return '';
+    }
+    if (cmd.startsWith('gh issue view')) {
+      if (options.missingIssue) throw cliError(notFound);
+      if (cmd.includes('--jq')) return issueState;
+      const numMatch = cmd.match(/gh issue view\s+(\d+)/);
+      return JSON.stringify({
+        number: numMatch ? Number(numMatch[1]) : 147,
+        title: 'Retro RETRO-003',
+        body: '',
+        url: `https://github.com/${SOURCE_REPO}/issues/${numMatch ? numMatch[1] : 147}`,
+        state: issueState,
+        labels: []
+      });
+    }
+    if (cmd.includes('gh pr view') && cmd.includes('--json state')) return options.prState || 'MERGED';
+    if (cmd.includes('gh pr view') && cmd.includes('body')) return JSON.stringify({ body: '' });
+    if (cmd.includes('gh pr view')) {
+      return JSON.stringify({ number: PR_NUMBER, state: options.prState || 'MERGED', url: PR_URL });
+    }
+    if (cmd.includes('pr checks')) return JSON.stringify([{ name: 'ci/build', state: 'pass', bucket: 'pass' }]);
+    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
+    if (cmd.includes('gh pr list')) {
+      return JSON.stringify([{
+        number: PR_NUMBER,
+        url: PR_URL,
+        headRefName: `feature/${SPEC_SLUG}`,
+        baseRefName: 'develop'
+      }]);
+    }
+    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
+    if (cmd.includes('gh auth status')) return 'Logged in';
+    if (cmd.includes('gh pr merge')) {
+      if (options.mergeFailure) throw cliError(options.mergeFailure);
+      return '';
+    }
+    return '';
+  };
+
+  return {
+    tmpDir,
+    config,
+    calls,
+    fakeExecutor,
+    closeCalls: () => calls.filter((cmd) => cmd.startsWith('gh issue close')),
+    runShip: (extra = {}) => sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      spec: SPEC_SLUG,
+      head: `feature/${SPEC_SLUG}`,
+      base: 'develop',
+      maxIterations: 1,
+      pollIntervalMs: 0,
+      merge: true,
+      ...extra
+    }, fakeExecutor)
+  };
+}
+
+function cleanupShip(ws) {
+  fs.rmSync(ws.tmpDir, { recursive: true, force: true });
+}
+
+test('00109 AC1: a PR observed MERGED on the integration branch closes the source issue once with a delivery reference', async () => {
+  const ws = setupShipWorkspace();
+  try {
+    const report = await ws.runShip();
+
+    assert.strictEqual(report.merge.ok, true, 'premise: the integration-branch merge is observed');
+    assert.strictEqual(report.success, true);
+    assert.strictEqual(report.shipStatus, 'delivered');
+    assert.strictEqual(ws.closeCalls().length, 1, 'the source issue is closed exactly once');
+    assert.ok(ws.closeCalls()[0].includes('147'), 'the close targets the persisted sourceIssue');
+    assert.ok(ws.closeCalls()[0].includes(`--repo ${SOURCE_REPO}`), 'the close targets the owning repository');
+    assert.ok(ws.calls.join('\n').includes(PR_URL), 'a delivery-reference comment names the merged pull request');
+    assert.deepStrictEqual(report.issueClosure, {
+      status: 'closed',
+      issueId: '147',
+      provider: 'github',
+      prNumber: PR_NUMBER,
+      reason: null
+    });
+  } finally {
+    cleanupShip(ws);
+  }
+});
+
+test('00109 AC1: a merge that is accepted but not observed MERGED never closes the issue', async () => {
+  const ws = setupShipWorkspace({ prState: 'OPEN' });
+  try {
+    const report = await ws.runShip();
+
+    assert.strictEqual(report.merge.status, 'awaiting_merge', 'premise: MERGED was not observed');
+    assert.deepStrictEqual(ws.closeCalls(), [], 'no tracker mutation before the merge is observed');
+    assert.deepStrictEqual(report.issueClosure, {
+      status: 'skipped',
+      issueId: '147',
+      provider: 'github',
+      prNumber: PR_NUMBER,
+      reason: 'pull request not observed as MERGED'
+    }, 'the exact fallback records why the still-open source issue was left alone');
+  } finally {
+    cleanupShip(ws);
+  }
+});
+
+test('00109 AC1: a maintainer merge observed on a later ship run (sync path) closes the source issue', async () => {
+  const ws = setupShipWorkspace({
+    branching: {
+      strategy: 'gitflow',
+      workBranch: 'develop',
+      integrationBranch: 'develop',
+      syncWorkBranchAfterMerge: true,
+      pushSyncedWorkBranch: false
+    }
+  });
+  try {
+    // No merge:true — this run did not issue the merge; it only observes it.
+    const report = await ws.runShip({ merge: undefined });
+
+    assert.strictEqual(report.success, true);
+    assert.strictEqual(ws.closeCalls().length, 1, 'a later-observed merge still discharges the closure');
+    assert.deepStrictEqual(report.issueClosure, {
+      status: 'closed',
+      issueId: '147',
+      provider: 'github',
+      prNumber: PR_NUMBER,
+      reason: null
+    });
+  } finally {
+    cleanupShip(ws);
+  }
+});
+
+test('00109 AC1: a local specification is a no-op closure with the exact skipped record', async () => {
+  const ws = setupShipWorkspace({ spec: { id: null, source: 'local', sourceIssue: null, sourceRepo: null } });
+  try {
+    const report = await ws.runShip();
+
+    assert.strictEqual(report.merge.ok, true, 'premise: the merge landed');
+    assert.strictEqual(report.success, true, 'local specs still deliver');
+    assert.deepStrictEqual(ws.closeCalls(), [], 'no tracker item exists to close');
+    assert.deepStrictEqual(report.issueClosure, {
+      status: 'skipped',
+      issueId: null,
+      provider: null,
+      prNumber: PR_NUMBER,
+      reason: 'specification has no tracker-backed source issue'
+    });
+  } finally {
+    cleanupShip(ws);
+  }
+});
+
+test('00109 AC1: dry-run never closes the issue and records the exact dry-run skip', async () => {
+  const ws = setupShipWorkspace();
+  try {
+    const report = await ws.runShip({ dryRun: true });
+
+    assert.strictEqual(report.success, true);
+    assert.deepStrictEqual(ws.closeCalls(), [], 'dry-run performs no remote mutation');
+    assert.strictEqual(report.issueClosure.status, 'skipped');
+    assert.strictEqual(report.issueClosure.issueId, '147');
+    assert.strictEqual(report.issueClosure.provider, 'github');
+    assert.strictEqual(report.issueClosure.reason, 'dry-run');
+  } finally {
+    cleanupShip(ws);
+  }
+});
+
+test('00109 AC1: an already-closed source issue is recorded without a duplicate close mutation', async () => {
+  const ws = setupShipWorkspace({ issueState: 'CLOSED' });
+  try {
+    const report = await ws.runShip();
+
+    assert.strictEqual(report.success, true, 'an already-closed item does not fail a landed delivery');
+    assert.deepStrictEqual(ws.closeCalls(), [], 'no duplicate close (and no duplicate comment) is issued');
+    assert.deepStrictEqual(report.issueClosure, {
+      status: 'already_closed',
+      issueId: '147',
+      provider: 'github',
+      prNumber: PR_NUMBER,
+      reason: null
+    });
+  } finally {
+    cleanupShip(ws);
+  }
+});
+
+test('00109 AC1: a missing source issue is discoverable in the record without rewriting the landed merge', async () => {
+  const ws = setupShipWorkspace({ missingIssue: true });
+  try {
+    const report = await ws.runShip();
+
+    assert.strictEqual(report.merge.ok, true, 'premise: the merge landed; the tracker item is gone');
+    assert.strictEqual(report.success, true, 'the landed merge stays delivered');
+    assert.strictEqual(report.shipStatus, 'delivered');
+    assert.strictEqual(report.issueClosure.status, 'missing');
+    assert.strictEqual(report.issueClosure.issueId, '147');
+    assert.strictEqual(report.issueClosure.provider, 'github');
+    assert.strictEqual(report.issueClosure.prNumber, PR_NUMBER);
+    assert.match(report.issueClosure.reason, /Could not resolve|not found/i, 'the record names the missing item instead of hiding it');
+  } finally {
+    cleanupShip(ws);
+  }
+});
+
+test('00109 AC1: a failed close after completion is recorded as failed, and the next run retries to closed', async () => {
+  const ws = setupShipWorkspace({ failCloseTimes: 1 });
+  try {
+    const first = await ws.runShip();
+    assert.strictEqual(first.merge.ok, true, 'premise: the merge landed before the closure failed');
+    assert.strictEqual(first.success, true, 'a post-merge closure failure does not rewrite the delivery');
+    assert.strictEqual(first.issueClosure.status, 'failed');
+    assert.strictEqual(first.issueClosure.issueId, '147');
+    assert.match(first.issueClosure.reason, /temporary failure closing issue/, 'the failure is recorded for the retry, with its distinct error');
+
+    const second = await ws.runShip();
+    assert.strictEqual(second.issueClosure.status, 'closed', 'the still-open issue is retried on the next run');
+    assert.strictEqual(ws.closeCalls().length, 2, 'one failed attempt and one successful retry, never more');
+  } finally {
+    cleanupShip(ws);
+  }
+});
+
+test('00109 AC1: a repeated ship run after a successful close issues no second close', async () => {
+  const ws = setupShipWorkspace();
+  try {
+    const first = await ws.runShip();
+    assert.strictEqual(first.issueClosure.status, 'closed');
+
+    const second = await ws.runShip();
+    assert.strictEqual(second.issueClosure.status, 'already_closed', 'the second observation sees the closed state');
+    assert.strictEqual(ws.closeCalls().length, 1, 'repeated attempts do not duplicate the close or its comment');
+  } finally {
+    cleanupShip(ws);
+  }
+});
+
+test('00109 AC1: a legacy spec predating sourceIssue/sourceRepo closes through its persisted id', async () => {
+  const ws = setupShipWorkspace({
+    spec: { id: '97', source: 'github', sourceIssue: null, sourceRepo: null },
+    issueNumber: 97
+  });
+  try {
+    const report = await ws.runShip();
+
+    assert.strictEqual(report.success, true);
+    assert.strictEqual(ws.closeCalls().length, 1);
+    assert.ok(ws.closeCalls()[0].startsWith('gh issue close 97'), 'the legacy id is the close target');
+    assert.ok(!ws.closeCalls()[0].includes('--repo'), 'no repository coordinate is invented for a legacy record');
+    assert.deepStrictEqual(report.issueClosure, {
+      status: 'closed',
+      issueId: '97',
+      provider: 'github',
+      prNumber: PR_NUMBER,
+      reason: null
+    });
+  } finally {
+    cleanupShip(ws);
+  }
+});
+
+// ---------------------------------------------------------------------------
+// sdw-batch awaiting-merge reconciliation (named consumer in the spec)
+// ---------------------------------------------------------------------------
+
+const BATCH_PR = 122;
+const BATCH_GH_STUB = [
+  '#!/usr/bin/env node',
+  "'use strict';",
+  'const fs = require("fs");',
+  'const args = process.argv.slice(2);',
+  'if (process.env.SDW_STUB_GH_LOG) fs.appendFileSync(process.env.SDW_STUB_GH_LOG, args.join(" ") + "\\n");',
+  'if (process.env.SDW_STUB_GH_FAIL) process.exit(1);',
+  "if (args[0] === 'pr' && args[1] === 'view') {",
+  '  const numArg = args.find(a => /^\\d+$/.test(a));',
+  "  const state = process.env.SDW_STUB_GH_STATE || 'OPEN';",
+  '  const number = numArg ? Number(numArg) : 122;',
+  "  console.log(JSON.stringify({ number, state, mergedAt: state === 'MERGED' ? '2026-12-12T00:00:00Z' : null, url: 'https://github.com/fake-owner/fake-repo/pull/' + number }));",
+  '  process.exit(0);',
+  '}',
+  "if (args[0] === 'issue' && args[1] === 'view') {",
+  '  const numArg = args.find(a => /^\\d+$/.test(a));',
+  "  console.log(JSON.stringify({ number: numArg ? Number(numArg) : 147, state: process.env.SDW_STUB_GH_ISSUE_STATE || 'OPEN', title: 'Retro RETRO-003', body: '', labels: [] }));",
+  '  process.exit(0);',
+  '}',
+  "if (args[0] === 'issue' && args[1] === 'close') process.exit(0);",
+  'process.exit(1);',
+  ''
+].join('\n');
+
+function writeBatchSpec(root, name, slug, frontmatterLines) {
+  const specsDir = path.join(root, '.sdw', 'specs');
+  fs.mkdirSync(specsDir, { recursive: true });
+  const file = path.join(specsDir, name);
+  fs.writeFileSync(file, `---\n${frontmatterLines.join('\n')}\n---\n# ${slug}\n\n## Acceptance Criteria\n\n- AC1: The system shall exist.\n`, 'utf8');
+  return file;
+}
+
+function setupBatchProject() {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-close-'));
+  const alpha = writeBatchSpec(root, '00001-alpha.md', '00001-alpha', [
+    'id: "147"',
+    'slug: 00001-alpha',
+    'title: "alpha"',
+    'source: github',
+    'sourceIssue: 147',
+    `sourceRepo: ${SOURCE_REPO}`
+  ]);
+  const beta = writeBatchSpec(root, '00002-beta.md', '00002-beta', [
+    'id: null',
+    'slug: 00002-beta',
+    'title: "beta"',
+    'source: local'
+  ]);
+  fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
+  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
+    automation: { autoShip: true, autoMerge: true },
+    branching: {
+      workBranch: 'develop',
+      integrationBranch: 'develop',
+      syncWorkBranchAfterMerge: true,
+      featurePrefix: 'feature/'
+    },
+    scmProvider: 'github'
+  }, null, 2), 'utf8');
+  return { root, specs: [alpha, beta] };
+}
+
+function writeBatchRunState(root, runId, extra = {}) {
+  const stateDir = path.join(root, '.sdw', 'state');
+  fs.mkdirSync(stateDir, { recursive: true });
+  const issueLink = {
+    id: '147',
+    provider: 'github',
+    keyword: `Closes ${SOURCE_REPO}#147`,
+    present: true,
+    sourceRepo: SOURCE_REPO,
+    sourceIssue: '147'
+  };
+  const state = {
+    runId,
+    status: 'completed',
+    specSlug: '00001-alpha',
+    deliveryCommit: 'commit-1',
+    branch: 'feature/00001-alpha',
+    shipStatus: 'awaiting_merge',
+    pullRequest: {
+      number: BATCH_PR,
+      url: `https://github.com/fake-owner/fake-repo/pull/${BATCH_PR}`,
+      state: 'OPEN',
+      merged: false,
+      head: 'feature/00001-alpha',
+      base: 'develop'
+    },
+    merge: { requested: true, attempted: true, ok: false, reason: 'merge refused: checks pending', error: 'merge refused: checks pending' },
+    issueLink,
+    ...extra
+  };
+  fs.writeFileSync(path.join(stateDir, `${runId}.state.json`), JSON.stringify(state, null, 2), 'utf8');
+  return state;
+}
+
+function setupAwaitingBatch(root, specs) {
+  const config = queue.loadConfig(root);
+  const manifest = queue.createManifest({ specs, options: { batchId: 'batch-close-147' }, config });
+  const item = manifest.queue[0];
+  item.status = 'awaiting_merge';
+  item.runId = 'run-pr-122';
+  item.deliveryCommit = 'commit-1';
+  item.branch = 'feature/00001-alpha';
+  item.pullRequest = { number: BATCH_PR, state: 'OPEN', url: `https://github.com/fake-owner/fake-repo/pull/${BATCH_PR}` };
+  item.prNumber = BATCH_PR;
+  item.prState = 'OPEN';
+  manifest.status = 'paused';
+  queue.saveManifest(config, manifest);
+  return { config, manifest };
+}
+
+function withBatchGhStub(root, state, fn) {
+  const binDir = path.join(root, '.stub-bin');
+  fs.mkdirSync(binDir, { recursive: true });
+  const stubFile = path.join(binDir, 'gh');
+  fs.writeFileSync(stubFile, BATCH_GH_STUB, { mode: 0o755 });
+  fs.chmodSync(stubFile, 0o755);
+  const logFile = path.join(root, 'gh-calls.log');
+  const previousPath = process.env.PATH;
+  const previousState = process.env.SDW_STUB_GH_STATE;
+  const previousLog = process.env.SDW_STUB_GH_LOG;
+  process.env.PATH = binDir + path.delimiter + (previousPath || '');
+  process.env.SDW_STUB_GH_STATE = state;
+  process.env.SDW_STUB_GH_LOG = logFile;
+  try {
+    const result = fn();
+    const log = fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8') : '';
+    return { result, log };
+  } finally {
+    if (previousPath === undefined) delete process.env.PATH; else process.env.PATH = previousPath;
+    if (previousState === undefined) delete process.env.SDW_STUB_GH_STATE; else process.env.SDW_STUB_GH_STATE = previousState;
+    if (previousLog === undefined) delete process.env.SDW_STUB_GH_LOG; else process.env.SDW_STUB_GH_LOG = previousLog;
+  }
+}
+
+function captureBatch(fn) {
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
+test('00109 AC1: batch resume observing MERGED closes the source issue and records the closure on the item', () => {
+  const { root, specs } = setupBatchProject();
+  try {
+    const { config, manifest } = setupAwaitingBatch(root, specs);
+    writeBatchRunState(root, 'run-pr-122');
+    const calls = [];
+    const { result, log } = withBatchGhStub(root, 'MERGED', () => captureBatch(() => queue.resumeBatch(manifest.batchId, {
+      root,
+      noSync: true,
+      autoMerge: true,
+      _invoke: (args) => {
+        calls.push(args);
+        writeBatchRunState(root, args.runId, {
+          specSlug: '00002-beta',
+          pullRequest: { number: 123, state: 'MERGED', merged: true, url: 'https://github.com/fake-owner/fake-repo/pull/123' }
+        });
+        return 0;
+      }
+    })).result);
+
+    assert.strictEqual(result, 0);
+    const after = queue.loadManifest(config, manifest.batchId);
+    assert.strictEqual(after.queue[0].status, 'completed', 'premise: MERGED clears the awaiting item');
+    assert.deepStrictEqual(after.queue[0].issueClosure, {
+      status: 'closed',
+      issueId: '147',
+      provider: 'github',
+      prNumber: BATCH_PR,
+      reason: null
+    });
+    const closeLines = log.split('\n').filter((line) => line.startsWith('issue close 147'));
+    assert.strictEqual(closeLines.length, 1, 'the batch reconciliation closes the source issue exactly once');
+    assert.ok(log.includes(`${BATCH_PR}`), 'the delivery reference names the merged pull request');
+    assert.strictEqual(calls.length, 1, 'only the next spec is delegated after the closure');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00109 AC1: batch resume while the PR is still open records the exact skipped closure and closes nothing', () => {
+  const { root, specs } = setupBatchProject();
+  try {
+    const { config, manifest } = setupAwaitingBatch(root, specs);
+    writeBatchRunState(root, 'run-pr-122');
+    const calls = [];
+    const { result, log } = withBatchGhStub(root, 'OPEN', () => captureBatch(() => queue.resumeBatch(manifest.batchId, {
+      root,
+      noSync: true,
+      autoMerge: true,
+      _invoke: (args) => { calls.push(args); return 0; }
+    })).result);
+
+    assert.strictEqual(result, 1, 'the queue stays paused while the PR is open');
+    const after = queue.loadManifest(config, manifest.batchId);
+    assert.strictEqual(after.queue[0].status, 'awaiting_merge');
+    assert.deepStrictEqual(after.queue[0].issueClosure, {
+      status: 'skipped',
+      issueId: '147',
+      provider: 'github',
+      prNumber: BATCH_PR,
+      reason: 'pull request not observed as MERGED'
+    }, 'the exact fallback keeps the still-open source issue discoverable on the item');
+    assert.ok(!log.split('\n').some((line) => line.startsWith('issue close')), 'no tracker mutation while the PR is open');
+    assert.strictEqual(calls.length, 0, 'the next spec is not delegated');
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
