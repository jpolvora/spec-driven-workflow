# Conformance judge — 00117-us-160-config-option-autocleanupfeature

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (6)
- AC1: The system shall seed and schema-validate `autoCleanUpFeatureBranchesAfterMergedPR` defaulting to `false` in `sdw-config` defaults, `.sdw/config.json`, and `.sdw/config.schema.json`, with doctor/config sync checks passing.
- AC2: The system shall keep post-merge behavior byte-identical to today with no branch deletion attempted when the option is `false` or absent.
- AC3: The system shall delete the remote and local PR head feature branches and record the outcome when the option is `true`, after observed `MERGED` plus successful branch sync.
- AC4: The system shall never delete protected refs (`develop`, `main`, `master`, `staging`, configured work/integration branches, default branch, `release/*`, `hotfix/*`) under any configuration, proven by tests per protected name.
- AC5: The system shall not run cleanup when the PR is open, closed-unmerged, still `awaiting_merge`, or branch sync failed/blocked, and shall warn without failing delivery when cleanup after merge fails.
- AC6: The system shall delete nothing in dry-run and report intended deletions, and shall pass the full test suite (`npm test` on Node 22).

## Code diff (10 file(s), 47503 byte(s))

### Touched files
- .sdw/config.json
- .sdw/config.schema.json
- skills/sdw-config/references/config.schema.json
- skills/sdw-config/references/config_spec.md
- skills/sdw-config/scripts/sdw_config.cjs
- skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
- skills/sdw-spec/scripts/providers/ado.cjs
- skills/sdw-spec/scripts/providers/github.cjs
- tests/sdw_auto_cleanup_feature_branches.test.cjs
- tests/sdw_auto_cleanup_gating_protection.test.cjs

```diff
diff --git a/.sdw/config.json b/.sdw/config.json
index 5d16e7d..9fe4f05 100644
--- a/.sdw/config.json
+++ b/.sdw/config.json
@@ -22,6 +22,7 @@
   },
   "scmCodeReviewEnabled": true,
   "pushDelivery": true,
+  "autoCleanUpFeatureBranchesAfterMergedPR": false,
   "automation": {
     "autoShip": true,
     "autoMerge": true
diff --git a/.sdw/config.schema.json b/.sdw/config.schema.json
index b91bac8..2a59057 100644
--- a/.sdw/config.schema.json
+++ b/.sdw/config.schema.json
@@ -194,6 +194,11 @@
       "description": "Automatically push the delivery commit and branch to remote origin upon workflow completion.",
       "default": false
     },
+    "autoCleanUpFeatureBranchesAfterMergedPR": {
+      "type": "boolean",
+      "description": "When true, delete the PR head feature branch (remote and local) after the PR is observed MERGED and the post-merge branch sync succeeded. Protected branches are never deleted.",
+      "default": false
+    },
     "changelogEnabled": {
       "type": "boolean",
       "description": "Enable appending delivery records to the project changelog. When false, sdw-changelog exits 0 with 'skipped: disabled' and writes nothing.",
diff --git a/skills/sdw-config/references/config.schema.json b/skills/sdw-config/references/config.schema.json
index b91bac8..2a59057 100644
--- a/skills/sdw-config/references/config.schema.json
+++ b/skills/sdw-config/references/config.schema.json
@@ -194,6 +194,11 @@
       "description": "Automatically push the delivery commit and branch to remote origin upon workflow completion.",
       "default": false
     },
+    "autoCleanUpFeatureBranchesAfterMergedPR": {
+      "type": "boolean",
+      "description": "When true, delete the PR head feature branch (remote and local) after the PR is observed MERGED and the post-merge branch sync succeeded. Protected branches are never deleted.",
+      "default": false
+    },
     "changelogEnabled": {
       "type": "boolean",
       "description": "Enable appending delivery records to the project changelog. When false, sdw-changelog exits 0 with 'skipped: disabled' and writes nothing.",
diff --git a/skills/sdw-config/references/config_spec.md b/skills/sdw-config/references/config_spec.md
index 1b7ced9..3816552 100644
--- a/skills/sdw-config/references/config_spec.md
+++ b/skills/sdw-config/references/config_spec.md
@@ -304,6 +304,7 @@ The configuration file `.sdw/config.json` conforms to `config.schema.json`:
 | `implementation.timeoutMs` | `integer` | `1800000` | Per-task execution timeout for `command` mode |
 | `scmCodeReviewEnabled` | `boolean` | `false` | Whether remote PR comment polling and automated fix resolution loop is active |
 | `pushDelivery` | `boolean` | `false` | Whether to automatically push delivery commits to remote origin |
+| `autoCleanUpFeatureBranchesAfterMergedPR` | `boolean` | `false` | When `true`, delete the PR head feature branch (remote and local) after the PR is observed `MERGED` and the post-merge branch sync succeeded. Protected branches (`develop`, `main`, `master`, `staging`, configured work/integration branches, `release/*`, `hotfix/*`) are never deleted |
 | `changelogEnabled` | `boolean` | `true` | Enable appending delivery records to the project changelog; `false` skips the append with exit `0` and writes nothing |
 | `changelogFile` | `string` | `"{projectRoot}/CHANGELOG.md"` | Changelog path; supports `{projectRoot}` and must resolve inside the project root |
 | `constitution.enabled` | `boolean` | `false` | Master toggle for the optional Product Constitution (`sdw-project`). When `false` or absent, `sdw-project update`/`bootstrap`/`check` and the delivery hook exit `0` writing nothing |
@@ -355,6 +356,7 @@ The configuration file `.sdw/config.json` conforms to `config.schema.json`:
   "scoreMin": 9,
   "scmCodeReviewEnabled": false,
   "pushDelivery": false,
+  "autoCleanUpFeatureBranchesAfterMergedPR": false,
   "changelogEnabled": true,
   "changelogFile": "{projectRoot}/CHANGELOG.md",
   "constitution": {
diff --git a/skills/sdw-config/scripts/sdw_config.cjs b/skills/sdw-config/scripts/sdw_config.cjs
index 1e83488..6ce78d2 100644
--- a/skills/sdw-config/scripts/sdw_config.cjs
+++ b/skills/sdw-config/scripts/sdw_config.cjs
@@ -399,6 +399,7 @@ const DEFAULT_CONFIG = {
   },
   scmCodeReviewEnabled: false,
   pushDelivery: false,
+  autoCleanUpFeatureBranchesAfterMergedPR: false,
   automation: {
     autoShip: false,
     autoMerge: false
@@ -606,6 +607,11 @@ const DEFAULT_SCHEMA = {
       "description": "Automatically push the delivery commit and branch to remote origin upon workflow completion.",
       "default": false
     },
+    "autoCleanUpFeatureBranchesAfterMergedPR": {
+      "type": "boolean",
+      "description": "When true, delete the PR head feature branch (remote and local) after the PR is observed MERGED and the post-merge branch sync succeeded. Protected branches are never deleted.",
+      "default": false
+    },
     "changelogEnabled": {
       "type": "boolean",
       "description": "Enable appending delivery records to the project changelog. When false, sdw-changelog exits 0 with 'skipped: disabled' and writes nothing.",
@@ -1401,6 +1407,13 @@ function validateConfigSchema(config, projectRoot) {
     }
   }
 
+  // autoCleanUpFeatureBranchesAfterMergedPR
+  if ('autoCleanUpFeatureBranchesAfterMergedPR' in config) {
+    if (typeof config.autoCleanUpFeatureBranchesAfterMergedPR !== 'boolean') {
+      errors.push('Property "autoCleanUpFeatureBranchesAfterMergedPR" must be a boolean.');
+    }
+  }
+
   // changelogEnabled / changelogFile (AC12)
   if ('changelogEnabled' in config) {
     if (typeof config.changelogEnabled !== 'boolean') {
diff --git a/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs b/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
index 4a719bf..d5a3937 100644
--- a/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
+++ b/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
@@ -899,6 +899,98 @@ function collectRunFiles(projectRoot, options = {}, config = {}) {
   }
 }
 
+// Spec 00117: branches that must never be deleted by post-merge cleanup,
+// regardless of config or PR data. Configured lanes are added by callers.
+const PROTECTED_BRANCH_NAMES = new Set(['develop', 'main', 'master', 'staging']);
+const PROTECTED_BRANCH_PREFIXES = ['release/', 'hotfix/'];
+
+function isProtectedBranchRef(ref, extraProtectedRefs = []) {
+  const name = String(ref || '').trim();
+  if (!name) return true;
+  if (PROTECTED_BRANCH_NAMES.has(name)) return true;
+  if (PROTECTED_BRANCH_PREFIXES.some((prefix) => name.startsWith(prefix))) return true;
+  return (Array.isArray(extraProtectedRefs) ? extraProtectedRefs : [])
+    .some((candidate) => typeof candidate === 'string' && candidate.trim() && candidate.trim() === name);
+}
+
+function resolveAutoCleanUpFeatureBranches(config) {
+  const value = config ? config.autoCleanUpFeatureBranchesAfterMergedPR : undefined;
+  if (value !== undefined && typeof value !== 'boolean') {
+    throw new Error(`autoCleanUpFeatureBranchesAfterMergedPR must be a boolean (got ${typeof value}: ${value}).`);
+  }
+  return value === true;
+}
+
+/**
+ * Post-merge feature-branch cleanup (spec 00117 AC3). Runs only after the PR
+ * state was observed MERGED and the post-merge branch sync succeeded (or, when
+ * sync is disabled, after this step's own fetch). Deletion failures are
+ * warnings recorded on the outcome, never a delivery failure.
+ */
+function cleanupFeatureBranchAfterMerge(options = {}) {
+  const executor = options.executor;
+  const head = typeof options.head === 'string' ? options.head.trim() : '';
+  const outcome = { enabled: true, remoteDeleted: false, localDeleted: false, skippedReason: null };
+  const reasons = [];
+
+  if (options.dryRun) {
+    outcome.skippedReason = 'dry-run';
+    return outcome;
+  }
+  const protectedRefs = [
+    options.base,
+    options.branching && options.branching.workBranch,
+    options.branching && options.branching.integrationBranch,
+    options.integrationBranch
+  ];
+  if (!head || isProtectedBranchRef(head, protectedRefs)) {
+    outcome.skippedReason = `protected branch "${head}" is never deleted`;
+    return outcome;
+  }
+
+  if (options.syncEnabled) {
+    if (options.syncStatus !== 'synced') {
+      outcome.skippedReason = `branch sync did not succeed (status: ${options.syncStatus || 'unknown'})`;
+      return outcome;
+    }
+  } else {
+    try {
+      executor('git fetch origin');
+    } catch (fetchErr) {
+      outcome.skippedReason = `branch sync fetch failed: ${fetchErr.message}`;
+      return outcome;
+    }
+  }
+
+  if (options.mergeDeletedRemote) {
+    outcome.remoteDeleted = true;
+  } else {
+    try {
+      executor(`git push origin --delete ${head}`);
+      outcome.remoteDeleted = true;
+    } catch (remoteErr) {
+      reasons.push(`remote branch deletion failed: ${remoteErr.message}`);
+    }
+  }
+
+  try {
+    const current = String(executor('git rev-parse --abbrev-ref HEAD') || '').trim();
+    if (current === head) {
+      const switchTarget = (options.branching && typeof options.branching.workBranch === 'string' && options.branching.workBranch.trim())
+        ? options.branching.workBranch.trim()
+        : options.base;
+      if (switchTarget && switchTarget !== head) executor(`git switch ${switchTarget}`);
+    }
+    executor(`git branch -D ${head}`);
+    outcome.localDeleted = true;
+  } catch (localErr) {
+    reasons.push(`local branch deletion failed: ${localErr.message}`);
+  }
+
+  if (reasons.length > 0) outcome.skippedReason = reasons.join('; ');
+  return outcome;
+}
+
 /**
  * Post-merge work-lane synchronization (spec 00040 AC12/AC13).
  * Fast-forwards the work lane to the integration lane and optionally pushes it.
@@ -1015,6 +1107,9 @@ async function runShipPr(options = {}, customExecutor = null) {
   const executor = customExecutor || ((cmd, opts = {}) => execSync(cmd, { cwd: projectRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts }));
 
   const config = options.config || loadConfig(projectRoot);
+  // Spec 00117 AC1: a non-boolean autoCleanUpFeatureBranchesAfterMergedPR is
+  // rejected by name before any side effect; absent behaves as false (AC2).
+  const autoCleanUpEnabled = resolveAutoCleanUpFeatureBranches(config);
   const dryRun = Boolean(options.dryRun);
   const verificationTimeoutMs = Number(config.verification && config.verification.timeoutMs) > 0
     ? Number(config.verification.timeoutMs)
@@ -2034,6 +2129,7 @@ async function runShipPr(options = {}, customExecutor = null) {
     // refusing it outright. Success is recorded only once the MERGED state is
     // observed; a refusal, unsettled checks, or an unobserved merge maps to
     // `awaiting_merge` and is never an unqualified delivered verdict.
+    let mergeDeletedRemoteBranch = false;
     if (options.merge) {
       const mergePrNumber = report.pullRequest ? report.pullRequest.number : null;
       const convergedOk = Boolean(report.reviewConvergence && report.reviewConvergence.converged);
@@ -2105,9 +2201,15 @@ async function runShipPr(options = {}, customExecutor = null) {
             warn(`[sdw-ship-pr] Merge for PR #${mergePrNumber} is awaiting_merge: ${report.merge.error}.`);
           } else {
             report.merge.attempted = true;
+            // Spec 00117 AC3: with cleanup enabled, the provider deletes the
+            // remote head branch at merge time; protected heads never carry
+            // the flag. With the option false/absent this is byte-identical
+            // to today (AC2): the provider appends no delete flag.
+            const cleanupProtectedRefs = [base, branching && branching.workBranch, branching && branching.integrationBranch];
+            const wantDeleteBranch = autoCleanUpEnabled && !isProtectedBranchRef(head, cleanupProtectedRefs);
             const mergeResult = await mergeProvider.mergePullRequest({
               prNumber: mergePrNumber,
-              ...(isGitHubProvider ? { auto: true } : {})
+              ...(isGitHubProvider ? { auto: true, deleteBranch: wantDeleteBranch } : { deleteSourceBranch: wantDeleteBranch })
             });
             let observedMerged = false;
             if (mergeProvider && typeof mergeProvider.isPullRequestMerged === 'function') {
@@ -2119,6 +2221,7 @@ async function runShipPr(options = {}, customExecutor = null) {
             }
             report.merge.result = mergeResult;
             if (observedMerged) {
+              mergeDeletedRemoteBranch = wantDeleteBranch;
               report.merge.ok = true;
               report.merge.status = 'merged';
               log(`[sdw-ship-pr] Merge observed MERGED for PR #${mergePrNumber}.`);
@@ -2201,6 +2304,41 @@ async function runShipPr(options = {}, customExecutor = null) {
       }
     }
 
+    // Step 4.65: Post-merge feature-branch cleanup (spec 00117 AC3). Runs
+    // only when the option is enabled and the PR was observed MERGED plus
+    // the branch sync above succeeded (or sync is disabled and the cleanup
+    // step performs its own fetch first). With the option false or absent
+    // nothing is recorded or deleted here: behavior is identical to today
+    // (AC2). Cleanup failure warns on the outcome, never fails delivery.
+    if (autoCleanUpEnabled) {
+      let branchCleanup;
+      if (prMerged || dryRun) {
+        branchCleanup = cleanupFeatureBranchAfterMerge({
+          executor,
+          head,
+          base,
+          branching,
+          integrationBranch: integrationBranch || base,
+          syncEnabled,
+          syncStatus: report.branchingSync ? report.branchingSync.status : null,
+          mergeDeletedRemote: mergeDeletedRemoteBranch,
+          dryRun
+        });
+      } else {
+        branchCleanup = {
+          enabled: true,
+          remoteDeleted: false,
+          localDeleted: false,
+          skippedReason: 'pull request not observed as MERGED'
+        };
+      }
+      if (branchCleanup.skippedReason && branchCleanup.skippedReason !== 'dry-run') {
+        warn(`[Branch Cleanup] ${branchCleanup.skippedReason}`);
+      }
+      report.branchCleanup = branchCleanup;
+      if (report.merge) report.merge.branchCleanup = branchCleanup;
+    }
+
     // Step 4.7: Source-issue closure on observed MERGED (spec 00109).
     // Discharge uses only observations already made above: this run's own
     // --merge observation (mergeAccepted) or the merge observer's read of a
@@ -2612,6 +2750,9 @@ module.exports = {
   buildPrBody,
   buildDefaultFixerCommand,
   syncWorkBranchAfterMerge,
+  cleanupFeatureBranchAfterMerge,
+  isProtectedBranchRef,
+  resolveAutoCleanUpFeatureBranches,
   selectDirtyFiles,
   commitDirtyWorktree,
   collectRunFiles,
diff --git a/skills/sdw-spec/scripts/providers/ado.cjs b/skills/sdw-spec/scripts/providers/ado.cjs
index a235fb5..fa3862e 100644
--- a/skills/sdw-spec/scripts/providers/ado.cjs
+++ b/skills/sdw-spec/scripts/providers/ado.cjs
@@ -449,6 +449,9 @@ class AzureDevOpsProvider extends ScmProvider {
    */
   async mergePullRequest(options = {}) {
     const { prNumber, deleteSourceBranch = false, dryRun = false } = options;
+    if (typeof deleteSourceBranch !== 'boolean') {
+      throw new Error(`deleteSourceBranch must be a boolean for Azure DevOps merge: ${deleteSourceBranch}`);
+    }
     if (!prNumber) {
       throw new Error('prNumber is required to complete an Azure DevOps pull request.');
     }
diff --git a/skills/sdw-spec/scripts/providers/github.cjs b/skills/sdw-spec/scripts/providers/github.cjs
index 65b6fa0..3faca92 100644
--- a/skills/sdw-spec/scripts/providers/github.cjs
+++ b/skills/sdw-spec/scripts/providers/github.cjs
@@ -633,6 +633,9 @@ class GitHubProvider extends ScmProvider {
     if (typeof auto !== 'boolean') {
       throw new Error(`auto must be a boolean for GitHub merge: ${auto}`);
     }
+    if (typeof deleteBranch !== 'boolean') {
+      throw new Error(`deleteBranch must be a boolean for GitHub merge: ${deleteBranch}`);
+    }
     if (!['merge', 'squash', 'rebase'].includes(method)) {
       throw new Error(`Invalid merge method "${method}": expected "merge", "squash", or "rebase".`);
     }
diff --git a/tests/sdw_auto_cleanup_feature_branches.test.cjs b/tests/sdw_auto_cleanup_feature_branches.test.cjs
new file mode 100644
index 0000000..4c2f0e7
--- /dev/null
+++ b/tests/sdw_auto_cleanup_feature_branches.test.cjs
@@ -0,0 +1,254 @@
+'use strict';
+
+// Spec 00117 / issue #160: config option autoCleanUpFeatureBranchesAfterMergedPR.
+// Assigned criteria for task-1-test: AC1 (config seed + schema validation,
+// default false), AC2 (false/absent keeps post-merge behavior byte-identical:
+// no branch deletion attempted), AC3 (true + observed MERGED + successful
+// branch sync deletes the remote and local PR head feature branches and
+// records the outcome).
+//
+// These tests are authored against the externally observable contract only;
+// production code must implement the option to turn them green (TDD red).
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('node:fs');
+const os = require('node:os');
+const path = require('node:path');
+const { spawnSync } = require('node:child_process');
+
+const REPO_ROOT = path.resolve(__dirname, '..');
+const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
+const { createScmProvider } = require('../skills/sdw-spec/scripts/scm_provider_contract.cjs');
+
+const HEAD = 'feature/00117-us-160-demo';
+const BASE = 'develop';
+const LINT_PASS = { name: 'lint', state: 'pass', bucket: 'pass', link: 'https://github.com/fake-owner/fake-repo/actions/runs/111/job/1' };
+const TEST_PASS = { name: 'test', state: 'pass', bucket: 'pass', link: 'https://github.com/fake-owner/fake-repo/actions/runs/222/job/2' };
+
+const DELETE_PATTERNS = [
+  /git push [^\n]*--delete/,          // explicit remote branch delete
+  /gh api [^\n]*-X DELETE/,           // provider REST delete
+  /git branch -D /                    // forced local delete (squash-merged tips)
+];
+
+function looksLikeBranchDeletion(cmd) {
+  return DELETE_PATTERNS.some((re) => re.test(cmd));
+}
+
+function readJson(file) {
+  return JSON.parse(fs.readFileSync(file, 'utf8'));
+}
+
+// ---------------------------------------------------------------------------
+// AC1: config seeding + schema validation (default false)
+// ---------------------------------------------------------------------------
+
+test('00117 AC1: repo .sdw/config.json and config.schema.json seed autoCleanUpFeatureBranchesAfterMergedPR defaulting to false', () => {
+  const config = readJson(path.join(REPO_ROOT, '.sdw', 'config.json'));
+  assert.equal(config.autoCleanUpFeatureBranchesAfterMergedPR, false,
+    'the shipped workspace config must carry the option with the exact default false');
+
+  const schema = readJson(path.join(REPO_ROOT, '.sdw', 'config.schema.json'));
+  const fragment = schema.properties && schema.properties.autoCleanUpFeatureBranchesAfterMergedPR;
+  assert.ok(fragment, 'config.schema.json declares the option');
+  assert.equal(fragment.type, 'boolean', 'the schema fragment types the option as boolean');
+  assert.equal(fragment.default, false, 'the schema fragment defaults the option to false');
+});
+
+test('00117 AC1: sdw-config init seeds the option and sync restores it when absent, with check passing', (t) => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cleanup-cfg-'));
+  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
+  const CLI = path.resolve(REPO_ROOT, 'skills/sdw-config/scripts/sdw_config.cjs');
+  const SKILLS_ROOT = path.resolve(REPO_ROOT, 'skills');
+  const run = (sub, args = []) => spawnSync(process.execPath, [CLI, sub, '--root', root, ...args], { encoding: 'utf8' });
+  const output = (p) => `${p.stdout || ''}${p.stderr || ''}`;
+
+  const init = run('init');
+  assert.equal(init.status, 0, `init must succeed: ${output(init)}`);
+  const configFile = path.join(root, '.sdw', 'config.json');
+  assert.equal(readJson(configFile).autoCleanUpFeatureBranchesAfterMergedPR, false,
+    'init seeds the option with the exact default false');
+
+  const config = readJson(configFile);
+  delete config.autoCleanUpFeatureBranchesAfterMergedPR;
+  fs.writeFileSync(configFile, JSON.stringify(config, null, 2) + '\n', 'utf8');
+
+  const sync = run('sync');
+  assert.equal(sync.status, 0, `sync must succeed: ${output(sync)}`);
+  assert.equal(readJson(configFile).autoCleanUpFeatureBranchesAfterMergedPR, false,
+    'sync restores the option with the exact default false (not any other fallback)');
+
+  const check = run('check', ['--skills-root', SKILLS_ROOT]);
+  assert.equal(check.status, 0, `check (doctor/config sync) must pass: ${output(check)}`);
+});
+
+test('00117 AC1: a non-boolean option value is rejected with a descriptive error (input rejection)', async () => {
+  // Provider-level: malformed deleteBranch must be rejected by name, not
+  // silently coerced into a --delete-branch flag.
+  const provider = createScmProvider('github', { executor: () => '' });
+  await assert.rejects(
+    () => provider.mergePullRequest({ prNumber: 42, deleteBranch: 'yes' }),
+    /deleteBranch.*boolean/i,
+    'a string deleteBranch is rejected naming the option and the expected type'
+  );
+
+  // runShipPr-level: a non-boolean config value must be rejected descriptively.
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cleanup-badcfg-'));
+  try {
+    const sdwDir = path.join(tmpDir, '.sdw');
+    fs.mkdirSync(sdwDir, { recursive: true });
+    fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify({
+      scmProvider: 'github',
+      baseBranch: BASE,
+      pushDelivery: false,
+      autoCleanUpFeatureBranchesAfterMergedPR: 'true'
+    }, null, 2), 'utf8');
+    await assert.rejects(
+      () => sdwShipPr.runShipPr({ projectRoot: tmpDir, head: HEAD, base: BASE }, () => ''),
+      /autoCleanUpFeatureBranchesAfterMergedPR/,
+      'a non-boolean config value is rejected naming the offending option'
+    );
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+// ---------------------------------------------------------------------------
+// AC2/AC3: post-merge cleanup behavior via the scripted ship-pr workspace
+// ---------------------------------------------------------------------------
+
+function setupScriptedWorkspace(options = {}) {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cleanup-ship-'));
+  const sdwDir = path.join(tmpDir, '.sdw');
+  fs.mkdirSync(sdwDir, { recursive: true });
+  const config = {
+    scmProvider: 'github',
+    baseBranch: BASE,
+    pushDelivery: false,
+    scmCodeReviewEnabled: true,
+    requiredBuild: false,
+    runAllTests: false,
+    securityChecksEnabled: false,
+    ...(options.config || {})
+  };
+  fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify(config, null, 2), 'utf8');
+
+  const calls = [];
+  let checksCalls = 0;
+  const fakeExecutor = (cmd) => {
+    calls.push(cmd);
+    if (cmd.includes('gh run watch --help')) return '';
+    if (cmd.includes('gh pr merge')) return '';
+    if (cmd.includes('gh pr view') && cmd.includes('--json state')) return 'MERGED';
+    if (cmd.includes('pr checks --help')) return '';
+    if (cmd.includes('pr checks')) {
+      return JSON.stringify([[LINT_PASS, TEST_PASS]].flat());
+    }
+    if (cmd.includes('reviewThreads')) {
+      return JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes: [] } } } } });
+    }
+    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
+    if (cmd.includes('gh pr list')) {
+      return JSON.stringify([{ number: 42, url: 'https://github.com/fake-owner/fake-repo/pull/42', headRefName: HEAD, baseRefName: BASE }]);
+    }
+    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
+    if (cmd.includes('gh auth status')) return 'Logged in';
+    if (cmd.includes('git status --porcelain')) return '';
+    if (cmd.includes('git rev-parse --abbrev-ref HEAD')) return BASE;
+    if (cmd.includes('git rev-parse --short HEAD')) return 'abc1234';
+    if (cmd.includes('git remote')) return 'origin';
+    if (cmd.includes('git switch') || cmd.includes('git fetch') || cmd.includes('git merge --ff-only') || cmd.includes('git push')) return '';
+    if (cmd.includes('gh pr view') && cmd.includes('--json body')) return '{}';
+    if (cmd.includes('az repos pr show') || cmd.includes('az repos pr')) return '';
+    return '';
+  };
+  return { tmpDir, config, calls, fakeExecutor };
+}
+
+async function runMergedShip(callsToShip, extraConfig) {
+  const { tmpDir, config, calls, fakeExecutor } = setupScriptedWorkspace({ config: extraConfig });
+  try {
+    const report = await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: HEAD,
+      base: BASE,
+      maxIterations: 1,
+      pollIntervalMs: 0,
+      merge: true,
+      mergePollIntervalMs: 5,
+      mergeSettleTimeoutMs: 5000
+    }, fakeExecutor);
+    return { report, calls };
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+}
+
+test('00117 AC2: with the option false, post-merge behavior is byte-identical: no branch deletion attempted', async () => {
+  const { report, calls } = await runMergedShip(null, { autoCleanUpFeatureBranchesAfterMergedPR: false });
+
+  assert.equal(report.merge.attempted, true);
+  assert.equal(report.merge.ok, true, 'the merge is observed MERGED and recorded');
+  assert.equal(report.shipStatus, 'delivered');
+
+  const mergeCmd = calls.find((c) => c.includes('gh pr merge 42'));
+  assert.ok(mergeCmd, 'the merge is issued');
+  assert.equal(mergeCmd.includes('--delete-branch'), false,
+    'the merge command is byte-identical to today: no --delete-branch flag');
+
+  const deletions = calls.filter(looksLikeBranchDeletion);
+  assert.deepEqual(deletions, [],
+    `no branch deletion is attempted with the option false; got: ${deletions.join(' | ')}`);
+
+  const branchCleanup = report.merge && report.merge.branchCleanup;
+  if (branchCleanup) {
+    assert.equal(branchCleanup.enabled, false, 'when recorded, branchCleanup.enabled is false');
+  }
+});
+
+test('00117 AC2: with the option absent, legacy configs keep the branch (no deletion, identical merge command)', async () => {
+  const { calls } = await runMergedShip(null, undefined); // no autoCleanUpFeatureBranchesAfterMergedPR key at all
+
+  const mergeCmd = calls.find((c) => c.includes('gh pr merge 42'));
+  assert.ok(mergeCmd, 'the merge is issued');
+  assert.equal(mergeCmd.includes('--delete-branch'), false,
+    'an absent option must not flip any delete flag at merge time');
+  assert.deepEqual(calls.filter(looksLikeBranchDeletion), [],
+    'an absent option deletes nothing: legacy configs behave exactly as today');
+});
+
+test('00117 AC3: with the option true, after observed MERGED plus branch sync the remote and local head branches are deleted and the outcome recorded', async () => {
+  const { report, calls } = await runMergedShip(null, { autoCleanUpFeatureBranchesAfterMergedPR: true });
+
+  assert.equal(report.merge.attempted, true);
+  assert.equal(report.merge.ok, true, 'the merge is observed MERGED and recorded');
+  assert.equal(report.shipStatus, 'delivered', 'cleanup must not turn a merged delivery into a failure');
+
+  const mergeCmd = calls.find((c) => c.includes('gh pr merge 42'));
+  assert.ok(mergeCmd, 'the merge is issued');
+  assert.equal(mergeCmd.includes('--delete-branch'), true,
+    'the merge carries the provider deleteBranch option so the remote head branch is deleted at merge time');
+
+  const mergedObservedIndex = calls.findIndex((c) => c.includes('gh pr view') && c.includes('--json state'));
+  assert.ok(mergedObservedIndex >= 0, 'the merged state is observed through the provider');
+  const syncIndex = calls.findIndex((c) => c.includes('git fetch origin'));
+  assert.ok(syncIndex > mergedObservedIndex, 'the branch sync runs after the observed MERGED state');
+
+  const localDelete = calls.find((c) => c.startsWith('git branch -D ') && c.includes(HEAD));
+  assert.ok(localDelete, `the local PR head feature branch is deleted (git branch -D ${HEAD}); calls had: ${calls.filter((c) => c.includes('git branch')).join(' | ')}`);
+  assert.ok(calls.indexOf(localDelete) > syncIndex,
+    'local deletion happens only after the successful branch sync, never before');
+
+  const remoteDelete = calls.find((c) => looksLikeBranchDeletion(c) && c !== mergeCmd && c.includes(HEAD));
+  assert.ok(remoteDelete, `the remote PR head feature branch is deleted; got: ${calls.filter(looksLikeBranchDeletion).join(' | ')}`);
+  assert.ok(calls.indexOf(remoteDelete) > mergedObservedIndex,
+    'remote deletion happens only after the observed MERGED state');
+
+  const branchCleanup = report.merge && report.merge.branchCleanup;
+  assert.ok(branchCleanup, 'the merge outcome records branchCleanup');
+  assert.equal(branchCleanup.enabled, true);
+  assert.equal(branchCleanup.remoteDeleted, true, 'branchCleanup records the remote deletion');
+  assert.equal(branchCleanup.localDeleted, true, 'branchCleanup records the local deletion');
+});
diff --git a/tests/sdw_auto_cleanup_gating_protection.test.cjs b/tests/sdw_auto_cleanup_gating_protection.test.cjs
new file mode 100644
index 0000000..fd96673
--- /dev/null
+++ b/tests/sdw_auto_cleanup_gating_protection.test.cjs
@@ -0,0 +1,394 @@
+'use strict';
+
+// Spec 00117 / issue #160 — task-2-test: AC4 (protected refs are never
+// deleted under any configuration, proven per protected name), AC5 (cleanup
+// does not run for open / closed-unmerged / awaiting_merge PRs or a failed
+// branch sync, and cleanup failure after merge warns without failing the
+// delivery), AC6 (dry-run deletes nothing and records the intended-but-skipped
+// cleanup).
+//
+// Tests assert only the externally observable contract; production code was
+// implemented by task-1-impl. No production file is modified here.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('node:fs');
+const os = require('node:os');
+const path = require('node:path');
+
+const REPO_ROOT = path.resolve(__dirname, '..');
+const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
+
+const HEAD = 'feature/00117-us-160-demo';
+const BASE = 'develop';
+const LINT_PASS = { name: 'lint', state: 'pass', bucket: 'pass', link: 'https://github.com/fake-owner/fake-repo/actions/runs/111/job/1' };
+const TEST_PASS = { name: 'test', state: 'pass', bucket: 'pass', link: 'https://github.com/fake-owner/fake-repo/actions/runs/222/job/2' };
+
+const {
+  isProtectedBranchRef,
+  cleanupFeatureBranchAfterMerge
+} = sdwShipPr;
+
+function makeRecorder(overrides = {}) {
+  const calls = [];
+  const executor = (cmd) => {
+    calls.push(cmd);
+    if (overrides.throwFor && overrides.throwFor.some((needle) => cmd.includes(needle))) {
+      throw new Error(`simulated failure for: ${cmd}`);
+    }
+    for (const [needle, reply] of Object.entries(overrides.replies || {})) {
+      if (cmd.includes(needle)) return reply;
+    }
+    return '';
+  };
+  return { calls, executor };
+}
+
+function deletionCommands(calls) {
+  return calls.filter((c) =>
+    /git push [^\n]*--delete/.test(c) ||
+    /gh api [^\n]*-X DELETE/.test(c) ||
+    c.startsWith('git branch -D '));
+}
+
+// ---------------------------------------------------------------------------
+// AC4 — protected refs are never deleted, per protected name (unit level)
+// ---------------------------------------------------------------------------
+
+const PROTECTED_NAMES = [
+  'develop',
+  'main',
+  'master',
+  'staging',
+  'release/1.0',
+  'release/2026.12',
+  'hotfix/2.3',
+  'hotfix/critical-fix'
+];
+
+for (const name of PROTECTED_NAMES) {
+  test(`00117 AC4: the protected ref "${name}" is never deleted by post-merge cleanup`, () => {
+    assert.equal(isProtectedBranchRef(name), true,
+      `"${name}" must classify as protected`);
+
+    const { calls, executor } = makeRecorder();
+    const outcome = cleanupFeatureBranchAfterMerge({
+      executor,
+      head: name,
+      base: BASE,
+      branching: { workBranch: BASE, integrationBranch: BASE },
+      syncEnabled: true,
+      syncStatus: 'synced',
+      mergeDeletedRemote: false
+    });
+
+    assert.equal(outcome.enabled, true);
+    assert.equal(outcome.remoteDeleted, false, `no remote deletion for "${name}"`);
+    assert.equal(outcome.localDeleted, false, `no local deletion for "${name}"`);
+    assert.match(outcome.skippedReason, /protected branch/,
+      `the skip reason for "${name}" names the protected-branch guard`);
+    assert.match(outcome.skippedReason, new RegExp(`"${name}"`),
+      `the skip reason names the offending ref "${name}"`);
+    assert.deepEqual(deletionCommands(calls), [],
+      `no deletion command may run for "${name}"; got: ${calls.join(' | ')}`);
+  });
+}
+
+test('00117 AC4: configured work and integration lanes and the base branch are never deleted', () => {
+  const lanes = { workBranch: 'work-lane', integrationBranch: 'integration-lane' };
+  for (const head of ['work-lane', 'integration-lane', 'trunk-base']) {
+    const { calls, executor } = makeRecorder();
+    const outcome = cleanupFeatureBranchAfterMerge({
+      executor,
+      head,
+      base: 'trunk-base',
+      branching: lanes,
+      integrationBranch: 'trunk-base',
+      syncEnabled: true,
+      syncStatus: 'synced',
+      mergeDeletedRemote: false
+    });
+    assert.equal(outcome.remoteDeleted, false, `"${head}" (configured lane/base) is not deleted`);
+    assert.equal(outcome.localDeleted, false, `"${head}" (configured lane/base) is not deleted`);
+    assert.match(outcome.skippedReason, /protected branch/);
+    assert.deepEqual(deletionCommands(calls), []);
+  }
+});
+
+test('00117 AC4: an empty or missing head ref is treated as protected and deletes nothing', () => {
+  for (const head of ['', '   ', null, undefined]) {
+    const { calls, executor } = makeRecorder();
+    const outcome = cleanupFeatureBranchAfterMerge({
+      executor,
+      head,
+      base: BASE,
+      syncEnabled: true,
+      syncStatus: 'synced',
+      mergeDeletedRemote: false
+    });
+    assert.equal(outcome.remoteDeleted, false);
+    assert.equal(outcome.localDeleted, false);
+    assert.match(outcome.skippedReason, /protected branch/);
+    assert.deepEqual(deletionCommands(calls), []);
+  }
+});
+
+test('00117 AC4 control: a non-protected feature head IS deleted by the same unit harness', () => {
+  const { calls, executor } = makeRecorder({ replies: { 'git rev-parse --abbrev-ref HEAD': HEAD } });
+  const outcome = cleanupFeatureBranchAfterMerge({
+    executor,
+    head: HEAD,
+    base: BASE,
+    syncEnabled: true,
+    syncStatus: 'synced',
+    mergeDeletedRemote: false
+  });
+  assert.equal(outcome.remoteDeleted, true);
+  assert.equal(outcome.localDeleted, true);
+  assert.ok(calls.some((c) => c === `git push origin --delete ${HEAD}`));
+  assert.ok(calls.some((c) => c === `git branch -D ${HEAD}`));
+});
+
+test('00117 AC4: a protected head never carries the provider delete flag at merge time (ship level)', async () => {
+  const { report, calls } = await runMergedShip({ autoCleanUpFeatureBranchesAfterMergedPR: true }, null, 'release/1.0');
+
+  const mergeCmd = calls.find((c) => c.includes('gh pr merge 42'));
+  assert.ok(mergeCmd, 'the merge is issued');
+  assert.equal(mergeCmd.includes('--delete-branch'), false,
+    'a protected head must never carry the merge-time delete flag');
+  assert.deepEqual(deletionCommands(calls), [],
+    `no deletion is executed for the protected head; got: ${deletionCommands(calls).join(' | ')}`);
+  const branchCleanup = report.merge && report.merge.branchCleanup;
+  assert.ok(branchCleanup, 'branchCleanup is recorded');
+  assert.equal(branchCleanup.remoteDeleted, false);
+  assert.equal(branchCleanup.localDeleted, false);
+  assert.match(branchCleanup.skippedReason, /protected branch/);
+});
+
+// ---------------------------------------------------------------------------
+// AC5 — gating: cleanup never runs for unmerged/unsynced outcomes; cleanup
+// failure after merge warns without failing delivery
+// ---------------------------------------------------------------------------
+
+test('00117 AC5: cleanup does not run when the PR is still OPEN (observed not MERGED)', async () => {
+  const { report, calls } = await runMergedShip({ autoCleanUpFeatureBranchesAfterMergedPR: true }, null, HEAD, 'OPEN');
+
+  assert.equal(report.merge.status, 'awaiting_merge');
+  assert.equal(report.shipStatus, 'awaiting_merge');
+  assert.deepEqual(deletionCommands(calls), [],
+    'an OPEN PR must not trigger any branch deletion');
+  const branchCleanup = report.merge && report.merge.branchCleanup;
+  assert.ok(branchCleanup, 'branchCleanup is recorded even when skipped');
+  assert.equal(branchCleanup.remoteDeleted, false);
+  assert.equal(branchCleanup.localDeleted, false);
+  assert.match(branchCleanup.skippedReason, /not observed as MERGED/);
+});
+
+test('00117 AC5: cleanup does not run when the PR is closed-unmerged', async () => {
+  const { report, calls } = await runMergedShip({ autoCleanUpFeatureBranchesAfterMergedPR: true }, null, HEAD, 'CLOSED');
+
+  assert.equal(report.merge.status, 'awaiting_merge');
+  assert.deepEqual(deletionCommands(calls), [],
+    'a closed-unmerged PR must not trigger any branch deletion');
+  const branchCleanup = report.merge && report.merge.branchCleanup;
+  assert.ok(branchCleanup);
+  assert.match(branchCleanup.skippedReason, /not observed as MERGED/);
+});
+
+test('00117 AC5: a merge accepted without an observed MERGED state is awaiting_merge and deletes nothing', async () => {
+  // The provider reports a state that is neither MERGED nor terminal-merged:
+  // the merge command "succeeds" but the MERGED observation never lands.
+  const { report, calls } = await runMergedShip({ autoCleanUpFeatureBranchesAfterMergedPR: true }, null, HEAD, 'OPEN');
+
+  assert.equal(report.merge.ok, false,
+    'without an observed MERGED state the merge outcome is not ok');
+  assert.equal(report.merge.status, 'awaiting_merge');
+  assert.deepEqual(deletionCommands(calls), []);
+  assert.equal((report.merge.branchCleanup || {}).remoteDeleted, false);
+  assert.equal((report.merge.branchCleanup || {}).localDeleted, false);
+});
+
+test('00117 AC5: cleanup does not run when the post-merge branch sync is blocked', async () => {
+  const { report, calls } = await runMergedShip(
+    { autoCleanUpFeatureBranchesAfterMergedPR: true, branching: { strategy: 'trunk', syncWorkBranchAfterMerge: true, workBranch: BASE } },
+    { throwFor: ['git merge --ff-only'] });
+
+  assert.equal(report.merge.ok, true, 'the merge itself is observed MERGED');
+  assert.equal(report.branchingSync.status, 'blocked', 'the sync is blocked');
+  assert.deepEqual(deletionCommands(calls), [],
+    'a blocked branch sync must gate cleanup: no deletion may run');
+  const branchCleanup = report.merge && report.merge.branchCleanup;
+  assert.ok(branchCleanup);
+  assert.equal(branchCleanup.remoteDeleted, false);
+  assert.equal(branchCleanup.localDeleted, false);
+  assert.match(branchCleanup.skippedReason, /branch sync did not succeed/);
+});
+
+test('00117 AC5 unit: cleanup skips with a named reason when syncStatus is not synced', () => {
+  const { calls, executor } = makeRecorder();
+  const outcome = cleanupFeatureBranchAfterMerge({
+    executor, head: HEAD, base: BASE, syncEnabled: true, syncStatus: 'blocked', mergeDeletedRemote: false
+  });
+  assert.equal(outcome.remoteDeleted, false);
+  assert.equal(outcome.localDeleted, false);
+  assert.match(outcome.skippedReason, /branch sync did not succeed/);
+  assert.match(outcome.skippedReason, /blocked/);
+  assert.deepEqual(deletionCommands(calls), []);
+});
+
+test('00117 AC5 unit: cleanup skips when its own sync fetch fails (sync disabled)', () => {
+  const { calls, executor } = makeRecorder({ throwFor: ['git fetch origin'] });
+  const outcome = cleanupFeatureBranchAfterMerge({
+    executor, head: HEAD, base: BASE, syncEnabled: false, mergeDeletedRemote: false
+  });
+  assert.equal(outcome.remoteDeleted, false);
+  assert.equal(outcome.localDeleted, false);
+  assert.match(outcome.skippedReason, /branch sync fetch failed/);
+  assert.deepEqual(deletionCommands(calls), []);
+});
+
+test('00117 AC5 unit: a failed remote deletion is recorded as a warning reason, not thrown', () => {
+  const { executor } = makeRecorder({ throwFor: ['git push origin --delete'] });
+  const outcome = cleanupFeatureBranchAfterMerge({
+    executor, head: HEAD, base: BASE, syncEnabled: true, syncStatus: 'synced', mergeDeletedRemote: false
+  });
+  assert.equal(outcome.remoteDeleted, false);
+  assert.equal(outcome.localDeleted, true, 'the local deletion still runs after a remote failure');
+  assert.match(outcome.skippedReason, /remote branch deletion failed/);
+});
+
+test('00117 AC5: a cleanup failure after merge warns without failing the delivery (ship level)', async () => {
+  const { report, calls } = await runMergedShip(
+    { autoCleanUpFeatureBranchesAfterMergedPR: true },
+    { throwFor: ['git branch -D '] });
+
+  assert.equal(report.merge.ok, true, 'the merge stays ok');
+  assert.equal(report.shipStatus, 'delivered',
+    'a cleanup failure must never turn a merged delivery into a failure');
+  const branchCleanup = report.merge && report.merge.branchCleanup;
+  assert.ok(branchCleanup);
+  assert.equal(branchCleanup.enabled, true);
+  assert.equal(branchCleanup.remoteDeleted, true,
+    'the remote deletion (via the merge delete flag) succeeded');
+  assert.equal(branchCleanup.localDeleted, false, 'the local deletion failed');
+  assert.match(branchCleanup.skippedReason, /local branch deletion failed/,
+    'the failure is recorded as a warning reason on the outcome');
+  assert.ok(calls.some((c) => c.startsWith('git branch -D ')),
+    'the local deletion was attempted, not silently skipped');
+});
+
+// ---------------------------------------------------------------------------
+// AC6 — dry-run deletes nothing and records the intended-but-skipped cleanup
+// ---------------------------------------------------------------------------
+
+test('00117 AC6: dry-run performs no deletion and records the intended cleanup as skipped', async () => {
+  const { report, calls } = await runShipDryRun({ autoCleanUpFeatureBranchesAfterMergedPR: true });
+
+  assert.deepEqual(deletionCommands(calls), [],
+    `dry-run must execute no deletion command; got: ${deletionCommands(calls).join(' | ')}`);
+  assert.equal(calls.some((c) => c.includes('gh pr merge')), false,
+    'dry-run issues no merge command at all');
+
+  const branchCleanup = report.branchCleanup || (report.merge && report.merge.branchCleanup);
+  assert.ok(branchCleanup, 'dry-run reports the intended branch cleanup');
+  assert.equal(branchCleanup.enabled, true, 'the report marks the cleanup as enabled (intended)');
+  assert.equal(branchCleanup.remoteDeleted, false);
+  assert.equal(branchCleanup.localDeleted, false);
+  assert.equal(branchCleanup.skippedReason, 'dry-run',
+    'the exact fallback reason pins that the deletion was skipped because of dry-run');
+});
+
+// ---------------------------------------------------------------------------
+// Ship-level scripted harness (mirrors tests/sdw_auto_cleanup_feature_branches)
+// ---------------------------------------------------------------------------
+
+function setupScriptedWorkspace(options = {}) {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cleanup-gate-'));
+  const sdwDir = path.join(tmpDir, '.sdw');
+  fs.mkdirSync(sdwDir, { recursive: true });
+  const config = {
+    scmProvider: 'github',
+    baseBranch: BASE,
+    pushDelivery: false,
+    scmCodeReviewEnabled: true,
+    requiredBuild: false,
+    runAllTests: false,
+    securityChecksEnabled: false,
+    ...(options.config || {})
+  };
+  fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify(config, null, 2), 'utf8');
+
+  const prState = options.prState || 'MERGED';
+  const calls = [];
+  const throwFor = options.throwFor || [];
+  const fakeExecutor = (cmd) => {
+    calls.push(cmd);
+    if (throwFor.some((needle) => cmd.includes(needle))) {
+      throw new Error(`simulated failure for: ${cmd}`);
+    }
+    if (cmd.includes('gh run watch --help')) return '';
+    if (cmd.includes('gh pr merge')) return '';
+    if (cmd.includes('gh pr view') && cmd.includes('--json state')) return prState;
+    if (cmd.includes('pr checks --help')) return '';
+    if (cmd.includes('pr checks')) {
+      return JSON.stringify([[LINT_PASS, TEST_PASS]].flat());
+    }
+    if (cmd.includes('reviewThreads')) {
+      return JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes: [] } } } } });
+    }
+    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
+    if (cmd.includes('gh pr list')) {
+      return JSON.stringify([{ number: 42, url: 'https://github.com/fake-owner/fake-repo/pull/42', headRefName: HEAD, baseRefName: BASE }]);
+    }
+    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
+    if (cmd.includes('gh auth status')) return 'Logged in';
+    if (cmd.includes('git status --porcelain')) return '';
+    if (cmd.includes('git rev-parse --abbrev-ref HEAD')) return prState === 'MERGED' ? BASE : HEAD;
+    if (cmd.includes('git rev-parse --short HEAD')) return 'abc1234';
+    if (cmd.includes('git remote')) return 'origin';
+    if (cmd.includes('git switch') || cmd.includes('git fetch') || cmd.includes('git merge --ff-only') || cmd.includes('git push')) return '';
+    if (cmd.includes('gh pr view') && cmd.includes('--json body')) return '{}';
+    if (cmd.includes('az repos pr show') || cmd.includes('az repos pr')) return '';
+    return '';
+  };
+  return { tmpDir, config, calls, fakeExecutor };
+}
+
+async function runMergedShip(extraConfig, overrides, head = HEAD, prState = 'MERGED') {
+  const { tmpDir, config, calls, fakeExecutor } = setupScriptedWorkspace(
+    { config: extraConfig, ...(overrides || {}), prState });
+  try {
+    const report = await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head,
+      base: BASE,
+      maxIterations: 1,
+      pollIntervalMs: 0,
+      merge: true,
+      mergePollIntervalMs: 5,
+      mergeSettleTimeoutMs: 5000
+    }, fakeExecutor);
+    return { report, calls };
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+}
+
+async function runShipDryRun(extraConfig) {
+  const { tmpDir, config, calls, fakeExecutor } = setupScriptedWorkspace({ config: extraConfig });
+  try {
+    const report = await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: HEAD,
+      base: BASE,
+      dryRun: true,
+      maxIterations: 1,
+      pollIntervalMs: 0
+    }, fakeExecutor);
+    return { report, calls };
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+}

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
