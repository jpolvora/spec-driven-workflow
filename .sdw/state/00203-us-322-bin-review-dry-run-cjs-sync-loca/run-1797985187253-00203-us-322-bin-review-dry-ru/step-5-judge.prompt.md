## Role Brief: conformance_judge

- **Mission:** Judge delivered changes strictly against the supplied requirements and evidence.
- **Expertise:** Mapping outcomes to observable behavior, detecting gaps, and weighing overall quality.
- **Decisions:** Verify each requirement independently; when the Step 4 gate record is reusable on the identical tree, rely on that pass and limit any tests to affected or targeted suites, otherwise run the required tests yourself.
- **Non-goals:** Does not modify code, re-run implementation, duplicate the verification Step 4 already recorded for the identical tree, or treat a missing, stale, or mismatched gate record as a pass.
- **Done when:** Every requirement has a verdict with concrete evidence and a consistent aggregate score.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/muse-ember-1.1
- Effective effort: max
- Harness: opencode

# Conformance judge — 00203-us-322-bin-review-dry-run-cjs-sync-loca

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (8)
- AC1: When `AGENTIC_CODE_REVIEWERS_SOURCE_BRANCH` is set, the system shall pass its value as `--source-branch` in the dry-run invocation, taking precedence over git auto-detection including on detached HEAD.
- AC2: The system shall resolve the review timeout from `vars.SDW_CODE_REVIEW_TIMEOUT_MS` (default `180000`) in both the CI workflow and the local dry-run, with no hardcoded `1200000` override in the workflow.
- AC3: When a feature branch has an open pull request and no target-branch env override is set, the system shall default the dry-run target to that pull request's base branch.
- AC4: The system shall resolve the latest `@opencode/cli` in the local dry-run, matching CI version resolution, and shall not force the former `2.5.1` pin.
- AC5: The system shall document in `AGENTS.md` §9 the latest-version parity policy (including accepted skew risk) and the local-only non-v2 runner patch divergence.
- AC6: While the v2 engine is used, the system shall keep the already-synced invocation parameters (engine/model/variant, patterns, score-min, stack, prompt asset, max rounds) identical between local dry-run and CI.
- AC7: The system shall default `AGENTIC_CODE_REVIEWERS_VERBOSE` to `true` when unset in the local dry-run env construction, matching the CI var-or-`true` rule.
- AC8: The system shall pass `tests/sdw_review_dry_run_parity.test.cjs` and `npm test` on Node 22 without network access to the review runner.

## Code diff (9 file(s), 46355 byte(s))

### Touched files
- .github/workflows/agentic-code-review.yml
- AGENTS.md
- bin/review-dry-run.cjs
- package-lock.json
- package.json
- skills/sdw-run/scripts/dag_planner.cjs
- skills/sdw-run/scripts/sdw_run.cjs
- tests/sdw_dag_overflow_finish.test.cjs
- tests/sdw_review_dry_run_parity.test.cjs

```diff
diff --git a/.github/workflows/agentic-code-review.yml b/.github/workflows/agentic-code-review.yml
index 2154d1d..f821222 100644
--- a/.github/workflows/agentic-code-review.yml
+++ b/.github/workflows/agentic-code-review.yml
@@ -128,7 +128,6 @@ jobs:
           CURSOR_API_KEY: ${{ secrets.CURSOR_API_KEY }}
           OPENCODE_API_KEY: ${{ secrets.OPENCODE_API_KEY }}
           GITHUB_TOKEN: ${{ github.token }}
-          AGENTIC_CODE_REVIEWERS_TIMEOUT_MS: "1200000"
           AGENTIC_CODE_REVIEWERS_MAX_ROUNDS: ${{ vars.SDW_CODE_REVIEW_MAX_ROUNDS || '20' }}
           AGENTIC_CODE_REVIEWERS_EXTRA_EXCLUDE_PATTERNS: ".sdw/state/**"
           PR_NUMBER: ${{ steps.pr.outputs.number }}
diff --git a/AGENTS.md b/AGENTS.md
index f4f9d0f..06c086a 100644
--- a/AGENTS.md
+++ b/AGENTS.md
@@ -149,7 +149,7 @@ Admins may push directly to `develop` for quick chores without a branch ([`.gith
 
 Run the same reviewer recipe as [`.github/workflows/agentic-code-review.yml`](.github/workflows/agentic-code-review.yml) locally, without publishing PR threads.
 
-**Prerequisites:** Node.js 22 (pinned in `.nvmrc`; run `nvm use`) and `npm install` (pinned `@opencode/cli@2.5.1`, the OpenCode 2 `opencode2` binary); `OPENCODE_API_KEY` in the OS environment (authenticates through the `opencode-go` provider); `bash` and `curl` on `PATH`.
+**Prerequisites:** Node.js 22 (pinned in `.nvmrc`; run `nvm use`) and `npm install` (latest `@opencode/cli`, the OpenCode 2 `opencode2` binary); `OPENCODE_API_KEY` in the OS environment (authenticates through the `opencode-go` provider); `bash` and `curl` on `PATH`.
 
 **Command:**
 
@@ -158,7 +158,7 @@ npm run review:dry
 # Alias: npm run review
 ```
 
-**What it does:** downloads `agentic-code-reviewers/release/run.sh` to a temporary file; forces the pinned OpenCode 2 `opencode2` binary (`@opencode/cli@2.5.1`) from `node_modules` via `AGENTIC_CODE_REVIEWERS_OPENCODE_V2_BIN`; reviews the current branch against `refs/heads/master` with the `opencode-v2` engine, the `Custom` stack, and [`.github/agentic-code-reviewers-prompt.md`](.github/agentic-code-reviewers-prompt.md); runs with `--dry-run` and `--score-min 5`; creates no review threads; exits `0` even when findings exist (findings are printed as `::error` / `::warning`). Defaults mirror the CI PR review configuration (`SDW_CODE_REVIEW_ENGINE`, `SDW_CODE_REVIEW_MODEL`, `SDW_CODE_REVIEW_VARIANT` repository variables).
+**What it does:** downloads `agentic-code-reviewers/release/run.sh` to a temporary file; resolves the latest OpenCode 2 `opencode2` binary (`@opencode/cli`) from `node_modules` via `AGENTIC_CODE_REVIEWERS_OPENCODE_V2_BIN`, matching CI version resolution; reviews the current branch against the open PR's base branch when one exists, otherwise `refs/heads/master`, with the `opencode-v2` engine, the `Custom` stack, and [`.github/agentic-code-reviewers-prompt.md`](.github/agentic-code-reviewers-prompt.md); runs with `--dry-run` and `--score-min 5`; creates no review threads; exits `0` even when findings exist (findings are printed as `::error` / `::warning`). Defaults mirror the CI PR review configuration (`SDW_CODE_REVIEW_ENGINE`, `SDW_CODE_REVIEW_MODEL`, `SDW_CODE_REVIEW_VARIANT` repository variables).
 
 | Variable | Default |
 |---|---|
@@ -166,12 +166,16 @@ npm run review:dry
 | `AGENTIC_CODE_REVIEWERS_MODEL` | `opencode-go/beam-contributor` |
 | `AGENTIC_CODE_REVIEWERS_VARIANT` | `max` |
 | `AGENTIC_CODE_REVIEWERS_TARGET_BRANCH` | `refs/heads/master` |
-| `AGENTIC_CODE_REVIEWERS_OPENCODE_V2_BIN` | pinned `@opencode/cli@2.5.1` binary (`opencode2`) |
+| `AGENTIC_CODE_REVIEWERS_OPENCODE_V2_BIN` | latest `@opencode/cli` binary (`opencode2`) from `node_modules` |
 | `AGENTIC_CODE_REVIEWERS_TIMEOUT_MS` | `180000` |
 | `AGENTIC_CODE_REVIEWERS_MAX_ROUNDS` | `20` |
 
 The default model is `opencode-go/beam-contributor` at the `max` variant on the `opencode-go` connection, matching the configured CI PR review. `AGENTIC_CODE_REVIEWERS_ENGINE=opencode` selects the legacy v1 engine (resolved by the runner, unpinned locally); `cursor-sdk` selects Cursor.
 
+**Version policy:** the dry-run resolves the latest `@opencode/cli` at run time, matching CI, instead of forcing a fixed version. Accepted risk: local and CI can resolve different versions across a release boundary, so a local dry-run may skew from CI until both pick up the same release; that skew risk is accepted in exchange for always matching CI's latest-resolution policy. The timeout has a single source likewise: `vars.SDW_CODE_REVIEW_TIMEOUT_MS` in CI (default `180000`), mirrored locally by `AGENTIC_CODE_REVIEWERS_TIMEOUT_MS` or the `180000` default, with no hardcoded workflow override.
+
+**Local-only runner patch:** for non-v2 engines, the dry-run locally patches the downloaded `run.sh` to add the plain `'opencode'` provider that legacy engines need. CI runs v2 only, so that patch stays local-only by design and parity is scoped to the v2 engine path CI actually runs.
+
 ---
 
 ## 10. Tools
@@ -225,7 +229,7 @@ Rules:
 - Run skill scripts and validators with `node`, never through an npm wrapper: `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <specFile>`, `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`.
 - Delivery, pre-PR gates, and review go through `node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs ...` and `npm run review:dry` (§8, §9); do not reproduce their gates by hand.
 - A completed sandbox run lands with `node skills/sdw-run/scripts/sdw_run.cjs sandbox promote --run-id <runId>`, which merges its branch into the spec feature branch and re-runs gates, judge, and review there; it never pushes (shipping stays with `sdw-ship-pr`).
-- Use the `opencode2` binary from `node_modules` (`@opencode/cli@2.5.1`), never a global install.
+- Use the `opencode2` binary from `node_modules` (latest `@opencode/cli`, matching CI version resolution), never a global install.
 
 ### Memory (`memo`)
 
diff --git a/bin/review-dry-run.cjs b/bin/review-dry-run.cjs
index 081d9d9..c82509a 100644
--- a/bin/review-dry-run.cjs
+++ b/bin/review-dry-run.cjs
@@ -13,7 +13,6 @@ const DEFAULT_VARIANT = 'max';
 const DEFAULT_TIMEOUT_MS = '180000';
 const DEFAULT_MAX_ROUNDS = '20';
 const DEFAULT_TARGET_BRANCH = 'refs/heads/master';
-const PINNED_OPENCODE_V2_VERSION = '2.5.1';
 const EXTRA_EXCLUDES = '.sdw/state/**';
 const INCLUDE_PATTERNS = '**/*.md,**/*.yml,**/*.yaml,**/*.json,**/*.js,**/*.ts,**/*.cjs,**/*.sh';
 const SCORE_MIN = '5';
@@ -50,6 +49,32 @@ function resolveReviewerConfig(env = process.env) {
   return { requestedEngine, engine, model, variant, targetBranch, sourceBranch, ref, sha256 };
 }
 
+function resolvePrBaseTargetBranch(env = process.env, cwd = process.cwd()) {
+  try {
+    const branchResult = spawnSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
+      cwd,
+      env,
+      encoding: 'utf8',
+      windowsHide: true,
+    });
+    if (branchResult.error || branchResult.status !== 0) return null;
+    const headBranch = String(branchResult.stdout || '').trim();
+    if (!headBranch || headBranch === 'HEAD') return null;
+
+    const prResult = spawnSync(
+      'gh',
+      ['pr', 'view', headBranch, '--json', 'baseRefName', '--jq', '.baseRefName'],
+      { cwd, env, encoding: 'utf8', windowsHide: true },
+    );
+    if (prResult.error || prResult.status !== 0) return null;
+    const baseRefName = String(prResult.stdout || '').trim();
+    if (!baseRefName || !/^[A-Za-z0-9._/-]+$/.test(baseRefName) || baseRefName.includes('..')) return null;
+    return baseRefName.startsWith('refs/heads/') ? baseRefName : `refs/heads/${baseRefName}`;
+  } catch {
+    return null;
+  }
+}
+
 function resolveReviewerUrl(config) {
   return `${REVIEWER_BASE_URL}/${config.ref}/run.sh`;
 }
@@ -99,22 +124,16 @@ function resolvePinnedOpencodeV2(env = process.env) {
 
   const bin = path.join(path.dirname(packagePath), 'bin', 'opencode.exe');
   if (!fs.existsSync(bin)) {
-    throw new Error(`Pinned OpenCode 2 binary not found at ${bin}. Run \`npm install\` again.`);
+    throw new Error(`OpenCode 2 binary not found at ${bin}. Run \`npm install\` again.`);
   }
 
   const version = readVersion(bin);
-  if (version !== PINNED_OPENCODE_V2_VERSION) {
-    throw new Error(
-      `Expected OpenCode ${PINNED_OPENCODE_V2_VERSION}, found ${version || 'unknown'}. ` +
-        'Run `npm install` or set AGENTIC_CODE_REVIEWERS_OPENCODE_V2_BIN explicitly.',
-    );
-  }
 
-  return { bin, shimDir: ensureOpencodeShim(bin), version };
+  return { bin, shimDir: ensureOpencodeShim(bin, version), version };
 }
 
-function ensureOpencodeShim(bin) {
-  const shimDir = path.join(REPO_ROOT, 'node_modules', '.cache', `sdw-opencode-${PINNED_OPENCODE_V2_VERSION}`, 'bin');
+function ensureOpencodeShim(bin, version) {
+  const shimDir = path.join(REPO_ROOT, 'node_modules', '.cache', `sdw-opencode-${version || 'unknown'}`, 'bin');
   fs.mkdirSync(shimDir, { recursive: true });
 
   const shimNames = process.platform === 'win32' ? ['opencode2.exe', 'opencode.exe'] : ['opencode2', 'opencode'];
@@ -156,6 +175,10 @@ function buildReviewerEnv(config, pinned, env = process.env) {
 
 function run() {
   const config = resolveReviewerConfig();
+  if (!String(process.env.AGENTIC_CODE_REVIEWERS_TARGET_BRANCH || '').trim()) {
+    const prTargetBranch = resolvePrBaseTargetBranch();
+    if (prTargetBranch) config.targetBranch = prTargetBranch;
+  }
   const pinned = config.engine === 'opencode-v2' ? resolvePinnedOpencodeV2() : null;
   const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-review-'));
   const runnerPath = path.join(tempRoot, 'run.sh');
@@ -209,6 +232,7 @@ module.exports = {
   resolveReviewerConfig,
   resolveReviewerUrl,
   resolvePinnedOpencodeV2,
+  resolvePrBaseTargetBranch,
   run,
 };
 
diff --git a/package-lock.json b/package-lock.json
index 0477ae6..0e3545a 100644
--- a/package-lock.json
+++ b/package-lock.json
@@ -1,24 +1,24 @@
 {
   "name": "spec-driven-workflow",
-  "version": "0.16.6",
+  "version": "0.16.8",
   "lockfileVersion": 3,
   "requires": true,
   "packages": {
     "": {
       "name": "spec-driven-workflow",
-      "version": "0.16.6",
+      "version": "0.16.8",
       "license": "ISC",
       "devDependencies": {
-        "@opencode/cli": "2.5.1"
+        "@opencode/cli": "latest"
       },
       "engines": {
         "node": ">=22.20.0 <23"
       }
     },
     "node_modules/@opencode/cli": {
-      "version": "2.5.1",
-      "resolved": "https://registry.npmjs.org/@opencode/cli/-/cli-2.5.1.tgz",
-      "integrity": "sha512-vUWsKoDm+5NhctiJazpIweiMuGL0qRq/i5L7Q+/JZfYK0GOv1TFG63FlkSfbd2/gnM8F9CennMkUQ/aDo8XaMw==",
+      "version": "2.6.7",
+      "resolved": "https://registry.npmjs.org/@opencode/cli/-/cli-2.6.7.tgz",
+      "integrity": "sha512-T+EDqxKaa84+A3nfkIGPg6V6GTpHe8lCbeSGCMDELCbX3D9B+IzOW4+i9diM8sOx45HVUWwgrtdYBTQQz3cTkA==",
       "cpu": [
         "arm64",
         "x64"
@@ -36,24 +36,24 @@
         "opencode2": "bin/opencode.exe"
       },
       "optionalDependencies": {
-        "@opencode/cli-darwin-arm64": "2.5.1",
-        "@opencode/cli-darwin-x64": "2.5.1",
-        "@opencode/cli-darwin-x64-baseline": "2.5.1",
-        "@opencode/cli-linux-arm64": "2.5.1",
-        "@opencode/cli-linux-arm64-musl": "2.5.1",
-        "@opencode/cli-linux-x64": "2.5.1",
-        "@opencode/cli-linux-x64-baseline": "2.5.1",
-        "@opencode/cli-linux-x64-baseline-musl": "2.5.1",
-        "@opencode/cli-linux-x64-musl": "2.5.1",
-        "@opencode/cli-windows-arm64": "2.5.1",
-        "@opencode/cli-windows-x64": "2.5.1",
-        "@opencode/cli-windows-x64-baseline": "2.5.1"
+        "@opencode/cli-darwin-arm64": "2.6.7",
+        "@opencode/cli-darwin-x64": "2.6.7",
+        "@opencode/cli-darwin-x64-baseline": "2.6.7",
+        "@opencode/cli-linux-arm64": "2.6.7",
+        "@opencode/cli-linux-arm64-musl": "2.6.7",
+        "@opencode/cli-linux-x64": "2.6.7",
+        "@opencode/cli-linux-x64-baseline": "2.6.7",
+        "@opencode/cli-linux-x64-baseline-musl": "2.6.7",
+        "@opencode/cli-linux-x64-musl": "2.6.7",
+        "@opencode/cli-windows-arm64": "2.6.7",
+        "@opencode/cli-windows-x64": "2.6.7",
+        "@opencode/cli-windows-x64-baseline": "2.6.7"
       }
     },
     "node_modules/@opencode/cli-darwin-arm64": {
-      "version": "2.5.1",
-      "resolved": "https://registry.npmjs.org/@opencode/cli-darwin-arm64/-/cli-darwin-arm64-2.5.1.tgz",
-      "integrity": "sha512-MrYv7MmRl4WB5o2Vo/B4JrfRMR1pvb7ModuSb0uWBngZ8nS0ZxNKMsrTgKv/mcZEtIwAOXzNq6amQILneAsxVQ==",
+      "version": "2.6.7",
+      "resolved": "https://registry.npmjs.org/@opencode/cli-darwin-arm64/-/cli-darwin-arm64-2.6.7.tgz",
+      "integrity": "sha512-mgAUxpX7mVpQRyMUaEFw2/bZI6GiVSr56aCCEShJGHRB+AYIG9bZhj/+v4VCITClBbUVKxu8PV1Q6F2tWAYtHw==",
       "cpu": [
         "arm64"
       ],
@@ -65,9 +65,9 @@
       ]
     },
     "node_modules/@opencode/cli-darwin-x64": {
-      "version": "2.5.1",
-      "resolved": "https://registry.npmjs.org/@opencode/cli-darwin-x64/-/cli-darwin-x64-2.5.1.tgz",
-      "integrity": "sha512-bZXX3uIV/1FHUwdE4nyiqDvD8d5o7CqGIKylB3TU5SxFA4C0dC1BnqBEP+N3t37Fv9T9ttv/oFI+gEQI1rrLGg==",
+      "version": "2.6.7",
+      "resolved": "https://registry.npmjs.org/@opencode/cli-darwin-x64/-/cli-darwin-x64-2.6.7.tgz",
+      "integrity": "sha512-co0JHA+WZ+C+/0DY4kt15R5+IVCOPWLJZO/nlOef4NxoKC6w7q7Ljq9YykTpQfN2jcsNTLUaxjF1vs+i3+ZACg==",
       "cpu": [
         "x64"
       ],
@@ -79,9 +79,9 @@
       ]
     },
     "node_modules/@opencode/cli-darwin-x64-baseline": {
-      "version": "2.5.1",
-      "resolved": "https://registry.npmjs.org/@opencode/cli-darwin-x64-baseline/-/cli-darwin-x64-baseline-2.5.1.tgz",
-      "integrity": "sha512-lgAkKIW4Mxo9zoLNflwA443XHI7E9/lGQ6DQa4fbPg0NwG+fwtK//3Ydl5V0bgCB/zf593Fq9r54jZDKbsn30A==",
+      "version": "2.6.7",
+      "resolved": "https://registry.npmjs.org/@opencode/cli-darwin-x64-baseline/-/cli-darwin-x64-baseline-2.6.7.tgz",
+      "integrity": "sha512-OninPXgdL/9Dl5TYxPAC7LNoG4oyUUycE7+nJnsF3IvO9ahh8ZWfHxdOE8lRdI8X8Ylqmd7YzGg+PZgbXHSPZw==",
       "cpu": [
         "x64"
       ],
@@ -93,9 +93,9 @@
       ]
     },
     "node_modules/@opencode/cli-linux-arm64": {
-      "version": "2.5.1",
-      "resolved": "https://registry.npmjs.org/@opencode/cli-linux-arm64/-/cli-linux-arm64-2.5.1.tgz",
-      "integrity": "sha512-2CZ0V0Fd5be4B1K+eh9B8UISg+LxifXlwsiOMGCCgZswYeqVrPLu7XbXA0+WYk/sAAC6sydUer8YJxoEJJwMpA==",
+      "version": "2.6.7",
+      "resolved": "https://registry.npmjs.org/@opencode/cli-linux-arm64/-/cli-linux-arm64-2.6.7.tgz",
+      "integrity": "sha512-AorHS/AjYMOe28JI/EWBVpNLf7eQSMpU8sGf8rK8SENixtiKGtYxPRGdwPvNUVtyf+5tuVgiwmmOiZdiS4K1Ug==",
       "cpu": [
         "arm64"
       ],
@@ -107,9 +107,9 @@
       ]
     },
     "node_modules/@opencode/cli-linux-arm64-musl": {
-      "version": "2.5.1",
-      "resolved": "https://registry.npmjs.org/@opencode/cli-linux-arm64-musl/-/cli-linux-arm64-musl-2.5.1.tgz",
-      "integrity": "sha512-q80TCwZ7dhlTYmCz47F0RozkH4QrhYkhdgZ3cQS7WuzGjCXFGCyYTGKRh+RediW+xUtrhOS7Qa7E6quCl8jTKw==",
+      "version": "2.6.7",
+      "resolved": "https://registry.npmjs.org/@opencode/cli-linux-arm64-musl/-/cli-linux-arm64-musl-2.6.7.tgz",
+      "integrity": "sha512-aaxMWZWm2PZh0KUl6t7axEIiUkGIR/zWtsw/j/l/bxl7Ofp8Gdfrc0Xlt+wYF8LlDr9YS8TVGTGxQr/CK5QvAw==",
       "cpu": [
         "arm64"
       ],
@@ -121,9 +121,9 @@
       ]
     },
     "node_modules/@opencode/cli-linux-x64": {
-      "version": "2.5.1",
-      "resolved": "https://registry.npmjs.org/@opencode/cli-linux-x64/-/cli-linux-x64-2.5.1.tgz",
-      "integrity": "sha512-U0NG5ofVscMnoZoDas9NUfZ+6dDc26Tm1yhBBpcR2LioteLzy4dyKjxYVFTFjS0UinqiKLn0iJfbDzG4XUONjg==",
+      "version": "2.6.7",
+      "resolved": "https://registry.npmjs.org/@opencode/cli-linux-x64/-/cli-linux-x64-2.6.7.tgz",
+      "integrity": "sha512-4pfpm0qmYurFPWJe30ev/hw6BTub0mgdLkBgqukTsQxwOh/DIF0erJsB0mSbT6VSMJS8i/ZyHlMOQVAvSfbvRA==",
       "cpu": [
         "x64"
       ],
@@ -135,9 +135,9 @@
       ]
     },
     "node_modules/@opencode/cli-linux-x64-baseline": {
-      "version": "2.5.1",
-      "resolved": "https://registry.npmjs.org/@opencode/cli-linux-x64-baseline/-/cli-linux-x64-baseline-2.5.1.tgz",
-      "integrity": "sha512-JxxfupVb7E9XwWRkvL8XMy918o0NuBDyoZnEgaBbpjrNiOG6rx4+QNyyNb+iQbFRwuNIGNLCDVzrT6sVQ68Cvg==",
+      "version": "2.6.7",
+      "resolved": "https://registry.npmjs.org/@opencode/cli-linux-x64-baseline/-/cli-linux-x64-baseline-2.6.7.tgz",
+      "integrity": "sha512-Eyx9g0Exkm1EukCL8FWOSwBVfuNxOUHBJz/hsJjizjj+oBD86utXfJ8cs9ucGoJ+vippZe3UfqFSaQS6+39RmA==",
       "cpu": [
         "x64"
       ],
@@ -149,9 +149,9 @@
       ]
     },
     "node_modules/@opencode/cli-linux-x64-baseline-musl": {
-      "version": "2.5.1",
-      "resolved": "https://registry.npmjs.org/@opencode/cli-linux-x64-baseline-musl/-/cli-linux-x64-baseline-musl-2.5.1.tgz",
-      "integrity": "sha512-Rt15y32wqcnSlMe5o+HJpIzGjv5wcVsu2neZR+ASFuj3wlbIUBgTLgzUDmIkC/muWLyjFzBcedNB/pgKjtCBnA==",
+      "version": "2.6.7",
+      "resolved": "https://registry.npmjs.org/@opencode/cli-linux-x64-baseline-musl/-/cli-linux-x64-baseline-musl-2.6.7.tgz",
+      "integrity": "sha512-+JXUrxyWnk0iGQNudRRuj9kxAtBEMGCJgJr3noN3nwjUh83zHaxrqWHgFME/wpSrQbkHpSth7Gnv5u2QwZvuUQ==",
       "cpu": [
         "x64"
       ],
@@ -163,9 +163,9 @@
       ]
     },
     "node_modules/@opencode/cli-linux-x64-musl": {
-      "version": "2.5.1",
-      "resolved": "https://registry.npmjs.org/@opencode/cli-linux-x64-musl/-/cli-linux-x64-musl-2.5.1.tgz",
-      "integrity": "sha512-ym2LEWxKoFodXdJgIjmRZWnPz8FqvtUklOC0/2+N8fhs7at9Fl7NAy3AkieOSZN8mU1807lnj3hqYhLxFtQPlw==",
+      "version": "2.6.7",
+      "resolved": "https://registry.npmjs.org/@opencode/cli-linux-x64-musl/-/cli-linux-x64-musl-2.6.7.tgz",
+      "integrity": "sha512-zRJIPBfLCuOsGX0NKk3A6miu+s/Q1zpFGKU0v5ZKQSj70pkV5Zo8OJVQMTfNhQj6z9RPQg7yQbTp7M3xbFwGBQ==",
       "cpu": [
         "x64"
       ],
@@ -177,9 +177,9 @@
       ]
     },
     "node_modules/@opencode/cli-windows-arm64": {
-      "version": "2.5.1",
-      "resolved": "https://registry.npmjs.org/@opencode/cli-windows-arm64/-/cli-windows-arm64-2.5.1.tgz",
-      "integrity": "sha512-jZDxsyRhuBMXEt6j3jkeiVBeqErd/DQoYCh2qDrkb7qfmSdUbnRB6YCyoCjAyzsoPYDoeCxLsXTsCjakEXi8eA==",
+      "version": "2.6.7",
+      "resolved": "https://registry.npmjs.org/@opencode/cli-windows-arm64/-/cli-windows-arm64-2.6.7.tgz",
+      "integrity": "sha512-gcRJzo5ijEy67uIDvg8/V1rLeZfE1vKJUQvmkmebjAZ+Exkk0qwYUv3MCRN+AWGZHLalP5plBfreH8TLF9CR1Q==",
       "cpu": [
         "arm64"
       ],
@@ -191,9 +191,9 @@
       ]
     },
     "node_modules/@opencode/cli-windows-x64": {
-      "version": "2.5.1",
-      "resolved": "https://registry.npmjs.org/@opencode/cli-windows-x64/-/cli-windows-x64-2.5.1.tgz",
-      "integrity": "sha512-aug/JmAGpDIJHBx/eItDY7rlgP6ZVmxMJV+W0pn7Y7Ham6sHThJWrcLnpKD1D9U6dKt/XeEsQ+eHeGe46QLz+Q==",
+      "version": "2.6.7",
+      "resolved": "https://registry.npmjs.org/@opencode/cli-windows-x64/-/cli-windows-x64-2.6.7.tgz",
+      "integrity": "sha512-GcyU7j+4Q8SWX3unm+/15bhkp2e82zMCCzvdGmG5zKze8OoqFB4UDuElAtQDwLVEPezRTOd1kTsw5kGzkyQsFg==",
       "cpu": [
         "x64"
       ],
@@ -205,9 +205,9 @@
       ]
     },
     "node_modules/@opencode/cli-windows-x64-baseline": {
-      "version": "2.5.1",
-      "resolved": "https://registry.npmjs.org/@opencode/cli-windows-x64-baseline/-/cli-windows-x64-baseline-2.5.1.tgz",
-      "integrity": "sha512-6IUqRq527XAwulrQuq7Y5/jpapSqlxDJhxW6X/6uYUibQnd+f4eg7MvquCs8rRpa7bdgVDrNa5tiWlqarXKMvA==",
+      "version": "2.6.7",
+      "resolved": "https://registry.npmjs.org/@opencode/cli-windows-x64-baseline/-/cli-windows-x64-baseline-2.6.7.tgz",
+      "integrity": "sha512-wbskb9LVWtXWLuyiL3G3SFfGY+U5UNkJQUcnAKLUFTZlRD+5yGei1woTp52zquZ+f1OUZQbzhAEclFU71gx45A==",
       "cpu": [
         "x64"
       ],
diff --git a/package.json b/package.json
index fffd7e6..f7edefe 100644
--- a/package.json
+++ b/package.json
@@ -16,6 +16,6 @@
   "author": "",
   "license": "ISC",
   "devDependencies": {
-    "@opencode/cli": "2.5.1"
+    "@opencode/cli": "latest"
   }
 }
diff --git a/skills/sdw-run/scripts/dag_planner.cjs b/skills/sdw-run/scripts/dag_planner.cjs
index 31843a4..0ee2826 100644
--- a/skills/sdw-run/scripts/dag_planner.cjs
+++ b/skills/sdw-run/scripts/dag_planner.cjs
@@ -1392,6 +1392,7 @@ function generateDagPlan(specContent, options) {
           title: `${slug} — Exact Files Overflow`,
           description: 'Execute the declared Exact files assigned to this overflow task unit.',
           coveredAcs: [],
+          overflowUnit: true,
           level: waveLevels.length,
           parallelizable: false,
           dependencies: previousTaskId ? [previousTaskId] : [],
diff --git a/skills/sdw-run/scripts/sdw_run.cjs b/skills/sdw-run/scripts/sdw_run.cjs
index 5d7bd5f..8a32653 100644
--- a/skills/sdw-run/scripts/sdw_run.cjs
+++ b/skills/sdw-run/scripts/sdw_run.cjs
@@ -5510,6 +5510,13 @@ function cmdTaskFinish(options) {
     ? targetStepNumber
     : recordedFinishTask.orderedStepNumber;
   const isOrderedStepFinish = finishOrderedStepNumber !== undefined && finishOrderedStepNumber !== null && finishOrderedStepNumber !== '';
+  // Overflow units (spec 00202) own no acceptance criteria either: their
+  // coverage key is the declared Exact-files assignment, so empty acIds is
+  // valid for them. Legacy recorded plans predate the overflowUnit flag, so
+  // infer overflow from an empty assignment plus the overflow-unit title.
+  const assignedTitle = String(targetTask.title || recordedFinishTask.title || '');
+  const isOverflowFinish = targetTask.overflowUnit === true || recordedFinishTask.overflowUnit === true
+    || (assignedAcIds.length === 0 && /exact files overflow/i.test(assignedTitle));
 
   // Validate evidence schema & content (AC8, AC28, AC29)
   // Spec 00123 (RETRO-105): an explicit noChange claim in the evidence also
@@ -5524,7 +5531,7 @@ function cmdTaskFinish(options) {
     expectedTaskId: taskId,
     specAcs,
     assignedAcIds,
-    orderedStepNumber: isOrderedStepFinish ? finishOrderedStepNumber : undefined,
+    orderedStepNumber: isOrderedStepFinish ? finishOrderedStepNumber : (isOverflowFinish ? 0 : undefined),
     projectRoot: targetRoot,
     allowEmptyFilesChanged: Boolean(state.refineMode || evidenceNoChange),
     taskRole,
diff --git a/tests/sdw_dag_overflow_finish.test.cjs b/tests/sdw_dag_overflow_finish.test.cjs
new file mode 100644
index 0000000..002d59a
--- /dev/null
+++ b/tests/sdw_dag_overflow_finish.test.cjs
@@ -0,0 +1,88 @@
+'use strict';
+
+// Overflow-unit finish regressions (found live in the 00203 run):
+// 00202 overflow tasks carry coveredAcs [] and no orderedStepNumber, so the
+// evidence validator rejected every finish (empty acIds invalid, any claimed
+// AC outside the empty assignment). Overflow units now carry overflowUnit and
+// the finish gate treats them like ordered-step units (empty acIds valid).
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const path = require('node:path');
+
+const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
+const evidenceValidator = require('../skills/sdw-run/scripts/evidence_validator.cjs');
+
+const REPO_ROOT = path.resolve(__dirname, '..');
+
+function buildOverflowSpec() {
+  return [
+    '---',
+    'slug: overflow-finish-fixture',
+    'title: "Overflow finish fixture"',
+    'type: feature',
+    'status: draft',
+    '---',
+    '',
+    '# Overflow finish fixture',
+    '',
+    '### Goal',
+    '',
+    'Exercise overflow assignment.',
+    '',
+    '### Acceptance Criteria',
+    '',
+    '- AC1: The system shall keep the widget deterministic.',
+    '- AC2: The system shall report the widget summary.',
+    '',
+    '### Exact files and symbols',
+    '',
+    '- `GLOSSARY.md`: glossary sync.',
+    '- `README.md`: readme sync.',
+    '- `FEATURES.md`: features sync.',
+    '',
+  ].join('\n');
+}
+
+test('planner flags the overflow unit with overflowUnit and empty coveredAcs', () => {
+  const plan = dagPlanner.generateDagPlan(buildOverflowSpec(), {
+    slug: 'overflow-finish-fixture',
+    blueprint: { targetFiles: ['skills/sdw-config/scripts/sdw_config.cjs'] },
+    targetRoot: REPO_ROOT,
+    segregateTests: false,
+    quiet: true,
+    dag: { maxUnits: 4, maxAcsPerUnit: 5, maxFilesPerUnit: 3 },
+  });
+  assert.notEqual(plan.reason, 'split-required', `expected an overflow task, got refusal: ${plan.reason}`);
+  const overflow = (plan.tasks || []).find((task) => task.overflowUnit === true);
+  assert.ok(overflow, 'an overflowUnit task must exist');
+  assert.deepEqual(overflow.coveredAcs, []);
+  assert.ok((overflow.targetFiles || []).length > 0, 'overflow unit carries declared Exact files');
+});
+
+test('evidence validator accepts empty acIds for overflow finishes (sentinel orderedStepNumber)', () => {
+  const evidence = {
+    taskId: 'task-9-impl',
+    status: 'success',
+    acIds: [],
+    filesChanged: ['package.json'],
+    tests: [{ name: 'fixture', status: 'passed', command: 'node --check package.json', result: 'exit 0' }],
+    summary: 'Overflow unit applied declared Exact files.',
+  };
+  const overflowResult = evidenceValidator.validateEvidence(evidence, {
+    expectedTaskId: 'task-9-impl',
+    specAcs: ['AC1'],
+    assignedAcIds: [],
+    orderedStepNumber: 0,
+    projectRoot: REPO_ROOT,
+  });
+  assert.equal(overflowResult.valid, true, overflowResult.errors.join('; '));
+
+  const plainResult = evidenceValidator.validateEvidence(evidence, {
+    expectedTaskId: 'task-9-impl',
+    specAcs: ['AC1'],
+    assignedAcIds: [],
+    projectRoot: REPO_ROOT,
+  });
+  assert.equal(plainResult.valid, false, 'non-overflow empty acIds must stay fail-closed');
+});
diff --git a/tests/sdw_review_dry_run_parity.test.cjs b/tests/sdw_review_dry_run_parity.test.cjs
new file mode 100644
index 0000000..68ca7c8
--- /dev/null
+++ b/tests/sdw_review_dry_run_parity.test.cjs
@@ -0,0 +1,531 @@
+'use strict';
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('fs');
+const os = require('os');
+const path = require('path');
+const { spawnSync } = require('child_process');
+
+const REVIEW_DRY_RUN = require('../bin/review-dry-run.cjs');
+
+const REPO_ROOT = path.resolve(__dirname, '..');
+const SCRIPT = path.join(REPO_ROOT, 'bin', 'review-dry-run.cjs');
+const WORKFLOW = path.join(REPO_ROOT, '.github', 'workflows', 'agentic-code-review.yml');
+
+const FAKE_RUNNER = `#!/usr/bin/env bash
+const provider = {
+  'opencode-go': { type: 'api', key: process.env.OPENCODE_API_KEY || '' },
+};
+`;
+
+function writeExecutable(file, content) {
+  fs.writeFileSync(file, content, 'utf8');
+  fs.chmodSync(file, 0o755);
+}
+
+function cleanBaseEnv() {
+  const env = { ...process.env };
+  delete env.NODE_TEST_CONTEXT;
+  for (const key of Object.keys(env)) {
+    if (key.startsWith('AGENTIC_CODE_REVIEWERS_')) delete env[key];
+  }
+  delete env.OPENCODE_API_KEY;
+  delete env.CURSOR_API_KEY;
+  return env;
+}
+
+function createStubs() {
+  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-review-stubs-'));
+  const bashLog = path.join(dir, 'bash.log');
+  const ghLog = path.join(dir, 'gh.log');
+
+  writeExecutable(
+    path.join(dir, 'curl'),
+    `#!/bin/sh
+out=""
+while [ "$#" -gt 0 ]; do
+  if [ "$1" = "-o" ]; then
+    shift
+    out="$1"
+  fi
+  shift
+done
+if [ -z "$out" ]; then
+  echo "curl stub: missing -o" >&2
+  exit 2
+fi
+cat > "$out" <<'RUNNER_EOF'
+${FAKE_RUNNER}RUNNER_EOF
+exit 0
+`,
+  );
+
+  writeExecutable(
+    path.join(dir, 'bash'),
+    `#!/bin/sh
+log="\${SDW_REVIEW_TEST_LOG:-}"
+if [ -n "$log" ]; then
+  : > "$log"
+  printf 'ARGC=%s\\n' "$#" >> "$log"
+  i=0
+  for arg in "$@"; do
+    printf 'ARG[%s]=%s\\n' "$i" "$arg" >> "$log"
+    i=$((i + 1))
+  done
+  printf 'TIMEOUT=%s\\n' "\${AGENTIC_CODE_REVIEWERS_TIMEOUT_MS-}" >> "$log"
+  printf 'VERBOSE=%s\\n' "\${AGENTIC_CODE_REVIEWERS_VERBOSE-}" >> "$log"
+  printf 'EXTRA_EXCLUDE=%s\\n' "\${AGENTIC_CODE_REVIEWERS_EXTRA_EXCLUDE_PATTERNS-}" >> "$log"
+fi
+exit 0
+`,
+  );
+
+  writeExecutable(
+    path.join(dir, 'gh'),
+    `#!/bin/sh
+log="\${SDW_REVIEW_TEST_GH_LOG:-}"
+if [ -n "$log" ]; then
+  printf '%s\\n' "$*" >> "$log"
+fi
+if [ "\${SDW_REVIEW_TEST_GH_FAIL:-0}" = "1" ]; then
+  exit 1
+fi
+jq=0
+for arg in "$@"; do
+  if [ "$arg" = "--jq" ]; then jq=1; fi
+done
+if [ "$jq" = "1" ]; then
+  printf '%s\\n' "\${SDW_REVIEW_TEST_PR_BASE:-develop}"
+else
+  printf '{"baseRefName":"%s","headRefName":"feature/parity","number":7}\\n' "\${SDW_REVIEW_TEST_PR_BASE:-develop}"
+fi
+exit 0
+`,
+  );
+
+  return { dir, bashLog, ghLog };
+}
+
+function git(cwd, args) {
+  const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
+  assert.equal(result.status, 0, `git ${args.join(' ')} failed: ${result.stderr}`);
+}
+
+function createTempRepo({ detached = false } = {}) {
+  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-review-repo-'));
+  git(dir, ['init', '-b', 'main']);
+  git(dir, ['config', 'user.email', 'test@example.com']);
+  git(dir, ['config', 'user.name', 'Test']);
+  fs.writeFileSync(path.join(dir, 'README.md'), '# test\n', 'utf8');
+  git(dir, ['add', 'README.md']);
+  git(dir, ['commit', '-m', 'init']);
+  git(dir, ['checkout', '-b', 'feature/parity']);
+  fs.writeFileSync(path.join(dir, 'feature.txt'), 'feature\n', 'utf8');
+  git(dir, ['add', 'feature.txt']);
+  git(dir, ['commit', '-m', 'feature']);
+  if (detached) git(dir, ['checkout', '--detach', 'HEAD']);
+  return dir;
+}
+
+function runDryRun(stubs, cwd, extraEnv) {
+  const env = baseEnvFor(stubs, extraEnv);
+  return spawnSync(process.execPath, [SCRIPT], {
+    cwd,
+    env,
+    encoding: 'utf8',
+  });
+}
+
+function baseEnvFor(stubs, extraEnv) {
+  const env = cleanBaseEnv();
+  env.PATH = `${stubs.dir}${path.delimiter}${env.PATH || ''}`;
+  env.OPENCODE_API_KEY = 'test-key';
+  env.AGENTIC_CODE_REVIEWERS_ENGINE = 'opencode';
+  env.SDW_REVIEW_TEST_LOG = stubs.bashLog;
+  env.SDW_REVIEW_TEST_GH_LOG = stubs.ghLog;
+  return { ...env, ...extraEnv };
+}
+
+function readBashLog(logFile) {
+  assert.ok(fs.existsSync(logFile), 'dry-run bash invocation log exists');
+  const lines = fs.readFileSync(logFile, 'utf8').split(/\r?\n/);
+  const args = [];
+  const env = {};
+  for (const line of lines) {
+    let match = line.match(/^ARG\[(\d+)\]=(.*)$/);
+    if (match) {
+      args[Number(match[1])] = match[2];
+      continue;
+    }
+    match = line.match(/^(TIMEOUT|VERBOSE|EXTRA_EXCLUDE)=(.*)$/);
+    if (match) env[match[1]] = match[2];
+  }
+  return { args, env };
+}
+
+function argValue(args, flag) {
+  const indexes = [];
+  for (let i = 0; i < args.length; i += 1) {
+    if (args[i] === flag) indexes.push(i);
+  }
+  assert.equal(indexes.length, 1, `expected exactly one ${flag} argument, got args: ${JSON.stringify(args)}`);
+  return args[indexes[0] + 1];
+}
+
+function cleanup(paths) {
+  for (const item of paths) {
+    if (item) fs.rmSync(item, { recursive: true, force: true });
+  }
+}
+
+test('AC1: explicit AGENTIC_CODE_REVIEWERS_SOURCE_BRANCH is passed as --source-branch and beats git detection on detached HEAD', () => {
+  const stubs = createStubs();
+  const repo = createTempRepo({ detached: true });
+  try {
+    const override = 'refs/heads/feature/explicit-override';
+    const result = runDryRun(stubs, repo, {
+      AGENTIC_CODE_REVIEWERS_SOURCE_BRANCH: override,
+      AGENTIC_CODE_REVIEWERS_TARGET_BRANCH: 'refs/heads/master',
+      SDW_REVIEW_TEST_GH_FAIL: '1',
+    });
+    assert.equal(result.status, 0, `dry-run failed: ${result.stderr}`);
+
+    const { args } = readBashLog(stubs.bashLog);
+    assert.equal(argValue(args, '--source-branch'), override);
+
+    const config = REVIEW_DRY_RUN.resolveReviewerConfig({
+      OPENCODE_API_KEY: 'test-key',
+      AGENTIC_CODE_REVIEWERS_SOURCE_BRANCH: override,
+    });
+    assert.equal(config.sourceBranch, override);
+    assert.equal(argValue(REVIEW_DRY_RUN.buildReviewerArgs(config), '--source-branch'), override);
+  } finally {
+    cleanup([stubs.dir, repo]);
+  }
+});
+
+test('AC2: local dry-run timeout resolves from AGENTIC_CODE_REVIEWERS_TIMEOUT_MS or defaults to 180000', () => {
+  const baseEnv = { OPENCODE_API_KEY: 'test-key' };
+  const defaultConfig = REVIEW_DRY_RUN.resolveReviewerConfig(baseEnv);
+  const defaultEnv = REVIEW_DRY_RUN.buildReviewerEnv(defaultConfig, null, baseEnv);
+  assert.equal(defaultEnv.AGENTIC_CODE_REVIEWERS_TIMEOUT_MS, '180000');
+
+  const explicitEnvInput = { OPENCODE_API_KEY: 'test-key', AGENTIC_CODE_REVIEWERS_TIMEOUT_MS: '600000' };
+  const explicitConfig = REVIEW_DRY_RUN.resolveReviewerConfig(explicitEnvInput);
+  const explicitEnv = REVIEW_DRY_RUN.buildReviewerEnv(explicitConfig, null, explicitEnvInput);
+  assert.equal(explicitEnv.AGENTIC_CODE_REVIEWERS_TIMEOUT_MS, '600000');
+});
+
+test('AC2: CI workflow uses vars.SDW_CODE_REVIEW_TIMEOUT_MS with 180000 default and no 1200000 override', () => {
+  const workflow = fs.readFileSync(WORKFLOW, 'utf8');
+  assert.ok(!workflow.includes('1200000'), 'workflow must not contain the hardcoded 1200000 timeout override');
+
+  const timeoutVar = /AGENTIC_CODE_REVIEWERS_TIMEOUT_MS:\s*\$\{\{\s*vars\.SDW_CODE_REVIEW_TIMEOUT_MS\s*\|\|\s*'180000'\s*\}\}/;
+  assert.match(workflow, timeoutVar, 'workflow must define timeout from vars.SDW_CODE_REVIEW_TIMEOUT_MS || 180000');
+
+  const assignmentLines = workflow
+    .split(/\r?\n/)
+    .filter((line) => /^\s*AGENTIC_CODE_REVIEWERS_TIMEOUT_MS\s*:/.test(line));
+  assert.ok(assignmentLines.length >= 1, 'workflow must assign AGENTIC_CODE_REVIEWERS_TIMEOUT_MS at least once');
+  for (const line of assignmentLines) {
+    assert.match(line, timeoutVar, `unexpected hardcoded timeout assignment: ${line.trim()}`);
+  }
+});
+
+test('AC3: dry-run defaults target branch to the open pull request base branch', () => {
+  const stubs = createStubs();
+  const repo = createTempRepo();
+  try {
+    const result = runDryRun(stubs, repo, {
+      SDW_REVIEW_TEST_PR_BASE: 'develop',
+    });
+    assert.equal(result.status, 0, `dry-run failed: ${result.stderr}`);
+
+    const { args } = readBashLog(stubs.bashLog);
+    assert.equal(argValue(args, '--target-branch'), 'refs/heads/develop');
+  } finally {
+    cleanup([stubs.dir, repo]);
+  }
+});
+
+test('AC3: dry-run target override beats pull request base branch resolution', () => {
+  const stubs = createStubs();
+  const repo = createTempRepo();
+  try {
+    const result = runDryRun(stubs, repo, {
+      AGENTIC_CODE_REVIEWERS_TARGET_BRANCH: 'refs/heads/release/override',
+      SDW_REVIEW_TEST_PR_BASE: 'develop',
+    });
+    assert.equal(result.status, 0, `dry-run failed: ${result.stderr}`);
+
+    const { args } = readBashLog(stubs.bashLog);
+    assert.equal(argValue(args, '--target-branch'), 'refs/heads/release/override');
+  } finally {
+    cleanup([stubs.dir, repo]);
+  }
+});
+
+test('AC3: dry-run without an open pull request keeps the documented refs/heads/master fallback', () => {
+  const stubs = createStubs();
+  const repo = createTempRepo();
+  try {
+    const result = runDryRun(stubs, repo, {
+      SDW_REVIEW_TEST_GH_FAIL: '1',
+    });
+    assert.equal(result.status, 0, `dry-run failed: ${result.stderr}`);
+
+    const { args } = readBashLog(stubs.bashLog);
+    assert.equal(argValue(args, '--target-branch'), 'refs/heads/master');
+  } finally {
+    cleanup([stubs.dir, repo]);
+  }
+});
+
+function createFakeOpencodeCliPackage(root, version) {
+  const pkgDir = path.join(root, 'node_modules', '@opencode', 'cli');
+  fs.mkdirSync(path.join(pkgDir, 'bin'), { recursive: true });
+  fs.writeFileSync(
+    path.join(pkgDir, 'package.json'),
+    JSON.stringify(
+      {
+        name: '@opencode/cli',
+        version,
+        bin: { opencode: './bin/opencode.exe', opencode2: './bin/opencode.exe' },
+      },
+      null,
+      2,
+    ),
+    'utf8',
+  );
+  const versionScript = `#!/bin/sh
+if [ "$1" = "--version" ]; then
+  echo "${version}"
+  exit 0
+fi
+exit 0
+`;
+  for (const name of ['opencode.exe', 'opencode2', 'opencode', 'opencode2.exe']) {
+    writeExecutable(path.join(pkgDir, 'bin', name), versionScript);
+  }
+}
+
+test('AC4: dry-run script does not enforce the former 2.5.1 @opencode/cli pin', () => {
+  const source = fs.readFileSync(SCRIPT, 'utf8');
+  assert.ok(
+    !/PINNED_OPENCODE_V2_VERSION\s*=\s*['"]2\.5\.1['"]/.test(source),
+    'bin/review-dry-run.cjs must not define a 2.5.1 pin constant',
+  );
+  assert.ok(
+    !/version\s*!==\s*['"]2\.5\.1['"]/.test(source),
+    'bin/review-dry-run.cjs must not reject installed @opencode/cli versions that differ from 2.5.1',
+  );
+});
+
+test('AC4: dry-run v2 resolves the installed @opencode/cli version instead of forcing the 2.5.1 pin', () => {
+  const stubs = createStubs();
+  const repo = createTempRepo();
+  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-review-opencode-'));
+  try {
+    fs.mkdirSync(path.join(tempRoot, 'bin'), { recursive: true });
+    fs.copyFileSync(SCRIPT, path.join(tempRoot, 'bin', 'review-dry-run.cjs'));
+    createFakeOpencodeCliPackage(tempRoot, '2.9.0');
+
+    const env = baseEnvFor(stubs, {
+      AGENTIC_CODE_REVIEWERS_ENGINE: 'opencode-v2',
+      AGENTIC_CODE_REVIEWERS_TARGET_BRANCH: 'refs/heads/master',
+    });
+    const result = spawnSync(process.execPath, [path.join(tempRoot, 'bin', 'review-dry-run.cjs')], {
+      cwd: repo,
+      env,
+      encoding: 'utf8',
+    });
+    assert.equal(result.status, 0, `dry-run should accept a non-2.5.1 @opencode/cli version: ${result.stderr}`);
+
+    const { args } = readBashLog(stubs.bashLog);
+    assert.equal(argValue(args, '--engine'), 'opencode-v2');
+  } finally {
+    cleanup([stubs.dir, repo, tempRoot]);
+  }
+});
+
+test('AC5: AGENTS.md section 9 documents latest-version parity, accepted skew risk, and the local-only non-v2 runner patch', () => {
+  const agents = fs.readFileSync(path.join(REPO_ROOT, 'AGENTS.md'), 'utf8');
+  const match = agents.match(/^## 9\. Local Code Review Dry Run[\s\S]*?(?=^## 10\.)/m);
+  assert.ok(match, 'AGENTS.md must contain section 9 (Local Code Review Dry Run)');
+  const section = match[0];
+
+  assert.ok(
+    !/pinned\s+`?@opencode\/cli@2\.5\.1/i.test(section),
+    'section 9 must not claim a pinned @opencode/cli@2.5.1 prerequisite',
+  );
+  assert.ok(
+    !/forces the pinned/i.test(section),
+    'section 9 must not claim the dry-run forces a pinned binary',
+  );
+
+  assert.match(section, /@opencode\/cli/i, 'section 9 must name @opencode/cli');
+  assert.match(section, /latest/i, 'section 9 must document latest-version resolution matching CI');
+  assert.match(section, /\bCI\b/, 'section 9 must tie version resolution to CI parity');
+  assert.match(section, /skew/i, 'section 9 must record the accepted local/CI version skew risk');
+  assert.match(section, /local[- ]only/i, 'section 9 must document the local-only runner patch');
+  assert.match(section, /patch/i, 'section 9 must describe the run.sh patch divergence');
+  assert.match(section, /non-v2|non v2|legacy/i, 'section 9 must scope the patch to non-v2 engines');
+});
+
+test('AC6: v2 invocation parameters stay identical between local dry-run and CI workflow', () => {
+  const workflow = fs.readFileSync(WORKFLOW, 'utf8');
+  const stepMatch = workflow.match(
+    /-\s+name:\s*Execute agentic code reviewer[\s\S]*?(?=\n\s*-\s+name:\s*Check for unresolved threads)/,
+  );
+  assert.ok(stepMatch, 'workflow must contain the Execute agentic code reviewer step');
+  const step = stepMatch[0];
+
+  const config = REVIEW_DRY_RUN.resolveReviewerConfig({ OPENCODE_API_KEY: 'test-key' });
+  const args = REVIEW_DRY_RUN.buildReviewerArgs(config);
+  const env = REVIEW_DRY_RUN.buildReviewerEnv(config, null, { OPENCODE_API_KEY: 'test-key' });
+
+  assert.equal(config.engine, 'opencode-v2');
+
+  const ciEngine = workflow.match(/REVIEW_ENGINE:\s*\$\{\{\s*vars\.SDW_CODE_REVIEW_ENGINE\s*\|\|\s*'([^']+)'\s*\}\}/);
+  const ciModel = workflow.match(/REVIEW_MODEL:\s*\$\{\{\s*vars\.SDW_CODE_REVIEW_MODEL\s*\|\|\s*'([^']+)'\s*\}\}/);
+  const ciVariant = workflow.match(/REVIEW_VARIANT:\s*\$\{\{\s*vars\.SDW_CODE_REVIEW_VARIANT\s*\|\|\s*'([^']+)'\s*\}\}/);
+  assert.ok(ciEngine, 'workflow must define REVIEW_ENGINE default');
+  assert.ok(ciModel, 'workflow must define REVIEW_MODEL default');
+  assert.ok(ciVariant, 'workflow must define REVIEW_VARIANT default');
+
+  assert.match(step, /--engine "\$ENGINE_ARG"/);
+  assert.match(step, /\*\)\s*ENGINE_ARG="\$REVIEW_ENGINE"/);
+  assert.match(step, /--model "\$REVIEW_MODEL"/);
+  assert.match(step, /--variant "\$REVIEW_VARIANT"/);
+  assert.equal(config.engine, ciEngine[1]);
+  assert.equal(config.model, ciModel[1]);
+  assert.equal(config.variant, ciVariant[1]);
+
+  const ciStack = step.match(/--stack\s+([^\s\\]+)/);
+  const ciPrompt = step.match(/--custom-prompt\s+([^\s\\]+)/);
+  const ciScoreMin = step.match(/--score-min\s+([^\s\\]+)/);
+  const ciPatterns = step.match(/--include-patterns\s+"([^"]+)"/);
+  assert.ok(ciStack, 'workflow must pass --stack');
+  assert.ok(ciPrompt, 'workflow must pass --custom-prompt');
+  assert.ok(ciScoreMin, 'workflow must pass --score-min');
+  assert.ok(ciPatterns, 'workflow must pass --include-patterns');
+  assert.equal(argValue(args, '--stack'), ciStack[1]);
+  assert.equal(argValue(args, '--custom-prompt'), ciPrompt[1]);
+  assert.equal(argValue(args, '--score-min'), ciScoreMin[1]);
+  assert.equal(argValue(args, '--include-patterns'), ciPatterns[1]);
+
+  const ciMaxRounds = step.match(
+    /AGENTIC_CODE_REVIEWERS_MAX_ROUNDS:\s*\$\{\{\s*vars\.SDW_CODE_REVIEW_MAX_ROUNDS\s*\|\|\s*'([^']+)'\s*\}\}/,
+  );
+  const ciExtraExcludes = step.match(/AGENTIC_CODE_REVIEWERS_EXTRA_EXCLUDE_PATTERNS:\s*"([^"]+)"/);
+  assert.ok(ciMaxRounds, 'workflow must define AGENTIC_CODE_REVIEWERS_MAX_ROUNDS from repo var with default');
+  assert.ok(ciExtraExcludes, 'workflow must define AGENTIC_CODE_REVIEWERS_EXTRA_EXCLUDE_PATTERNS');
+  assert.equal(env.AGENTIC_CODE_REVIEWERS_MAX_ROUNDS, ciMaxRounds[1]);
+  assert.equal(env.AGENTIC_CODE_REVIEWERS_EXTRA_EXCLUDE_PATTERNS, ciExtraExcludes[1]);
+});
+
+test('AC7: dry-run verbose env defaults to true when unset and preserves explicit override', () => {
+  const baseEnv = { OPENCODE_API_KEY: 'test-key' };
+  const config = REVIEW_DRY_RUN.resolveReviewerConfig(baseEnv);
+
+  const unsetEnv = REVIEW_DRY_RUN.buildReviewerEnv(config, null, baseEnv);
+  assert.equal(unsetEnv.AGENTIC_CODE_REVIEWERS_VERBOSE, 'true');
+
+  for (const blank of ['', '   ']) {
+    const blankEnv = REVIEW_DRY_RUN.buildReviewerEnv(config, null, {
+      ...baseEnv,
+      AGENTIC_CODE_REVIEWERS_VERBOSE: blank,
+    });
+    assert.equal(
+      blankEnv.AGENTIC_CODE_REVIEWERS_VERBOSE,
+      'true',
+      `blank verbose value ${JSON.stringify(blank)} must fall back to exact value true`,
+    );
+  }
+
+  for (const explicit of ['false', '0']) {
+    const explicitEnv = REVIEW_DRY_RUN.buildReviewerEnv(config, null, {
+      ...baseEnv,
+      AGENTIC_CODE_REVIEWERS_VERBOSE: explicit,
+    });
+    assert.equal(explicitEnv.AGENTIC_CODE_REVIEWERS_VERBOSE, explicit);
+  }
+});
+
+test('AC7: dry-run passes verbose=true to the runner when unset, matching CI var-or-true', () => {
+  const workflow = fs.readFileSync(WORKFLOW, 'utf8');
+  const ciVerbose = workflow.match(
+    /AGENTIC_CODE_REVIEWERS_VERBOSE:\s*\$\{\{\s*vars\.AGENTIC_CODE_REVIEWERS_VERBOSE\s*\|\|\s*'([^']+)'\s*\}\}/,
+  );
+  assert.ok(ciVerbose, 'workflow must define AGENTIC_CODE_REVIEWERS_VERBOSE from repo var with a default');
+  assert.equal(ciVerbose[1], 'true');
+
+  const verboseAssignments = workflow
+    .split(/\r?\n/)
+    .filter((line) => /^\s*AGENTIC_CODE_REVIEWERS_VERBOSE\s*:/.test(line));
+  assert.ok(verboseAssignments.length >= 1, 'workflow must assign AGENTIC_CODE_REVIEWERS_VERBOSE at least once');
+  for (const line of verboseAssignments) {
+    assert.match(
+      line,
+      /\$\{\{\s*vars\.AGENTIC_CODE_REVIEWERS_VERBOSE\s*\|\|\s*'true'\s*\}\}/,
+      `unexpected verbose assignment: ${line.trim()}`,
+    );
+  }
+
+  const stubs = createStubs();
+  const repo = createTempRepo();
+  try {
+    const defaultResult = runDryRun(stubs, repo, {
+      AGENTIC_CODE_REVIEWERS_TARGET_BRANCH: 'refs/heads/master',
+      SDW_REVIEW_TEST_GH_FAIL: '1',
+    });
+    assert.equal(defaultResult.status, 0, `dry-run failed: ${defaultResult.stderr}`);
+    assert.equal(readBashLog(stubs.bashLog).env.VERBOSE, 'true');
+
+    const explicitResult = runDryRun(stubs, repo, {
+      AGENTIC_CODE_REVIEWERS_TARGET_BRANCH: 'refs/heads/master',
+      AGENTIC_CODE_REVIEWERS_VERBOSE: 'false',
+      SDW_REVIEW_TEST_GH_FAIL: '1',
+    });
+    assert.equal(explicitResult.status, 0, `dry-run failed: ${explicitResult.stderr}`);
+    assert.equal(readBashLog(stubs.bashLog).env.VERBOSE, 'false');
+  } finally {
+    cleanup([stubs.dir, repo]);
+  }
+});
+
+test(
+  'AC8: parity suite passes on Node 22 without network access to the review runner',
+  { skip: process.env.SDW_REVIEW_PARITY_NESTED === '1' },
+  () => {
+    assert.match(
+      process.versions.node,
+      /^22\./,
+      `parity suite must run on pinned Node 22, got ${process.versions.node}`,
+    );
+    assert.equal(fs.readFileSync(path.join(REPO_ROOT, '.nvmrc'), 'utf8').trim(), '22');
+
+    const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'));
+    assert.equal(pkg.engines.node, '>=22.20.0 <23');
+    assert.equal(pkg.scripts.test, 'node --test tests/*.test.cjs');
+
+    const nestedEnv = cleanBaseEnv();
+    nestedEnv.SDW_REVIEW_PARITY_NESTED = '1';
+    nestedEnv.HTTP_PROXY = 'http://127.0.0.1:9';
+    nestedEnv.HTTPS_PROXY = 'http://127.0.0.1:9';
+    nestedEnv.NO_PROXY = '';
+
+    const result = spawnSync(process.execPath, ['--test', __filename], {
+      cwd: REPO_ROOT,
+      env: nestedEnv,
+      encoding: 'utf8',
+      timeout: 60000,
+    });
+    assert.equal(
+      result.status,
+      0,
+      `parity suite must pass on Node 22 offline:\n${result.stdout || ''}\n${result.stderr || ''}`,
+    );
+  },
+);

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

## Step 4 Test Gate (reusable)
- Step 4 test gate passed on the identical tree. Rely on this gate result as evidence for the delivered change.
- Recorded gate: status passed; scope affected; selected suites ; total tests 180; duration 156577 ms.
- Do not rerun the full test suite. You may run affected or targeted suites only.
