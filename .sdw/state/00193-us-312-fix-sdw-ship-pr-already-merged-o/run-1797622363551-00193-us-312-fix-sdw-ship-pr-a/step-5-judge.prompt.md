## Role Brief: conformance_judge

- **Mission:** Judge delivered changes strictly against the supplied requirements and evidence.
- **Expertise:** Mapping outcomes to observable behavior, detecting gaps, and weighing overall quality.
- **Decisions:** Verify each requirement independently; when the Step 4 gate record is reusable on the identical tree, rely on that pass and limit any tests to affected or targeted suites, otherwise run the required tests yourself.
- **Non-goals:** Does not modify code, re-run implementation, duplicate the verification Step 4 already recorded for the identical tree, or treat a missing, stale, or mismatched gate record as a pass.
- **Done when:** Every requirement has a verdict with concrete evidence and a consistent aggregate score.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/subq-savant-1.4-free
- Effective effort: high
- Harness: opencode

# Conformance judge — 00193-us-312-fix-sdw-ship-pr-already-merged-o

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (5)
- AC1: When an OPEN pull request and a MERGED pull request both exist for the same head and base, the system shall reuse and converge the OPEN pull request instead of reporting the MERGED pull request as delivered.
- AC2: When no OPEN pull request exists and the merged pull request head commit equals current HEAD, the system shall report the merged delivery and exit 0 without calling createPullRequest.
- AC3: When current HEAD differs from the merged pull request head commit, the system shall continue through the pre-PR gates and the create/reuse flow instead of reporting delivered.
- AC4: When multiple MERGED rows match the head and base, the GitHub adapter `findMergedPullRequest` shall return the row with the latest `mergedAt`, including its `headRefOid`.
- AC5: The full `npm test` suite shall pass on Node 22.

## Code diff (4 file(s), 23587 byte(s))

### Touched files
- skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
- skills/sdw-spec/scripts/providers/github.cjs
- tests/sdw_scm_provider.test.cjs
- tests/sdw_ship_pr.test.cjs

```diff
diff --git a/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs b/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
index bd4f018..c6f39d2 100644
--- a/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
+++ b/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
@@ -1676,21 +1676,64 @@ async function runShipPr(options = {}, customExecutor = null) {
     // landed: report it and exit 0 instead of failing in createPullRequest on
     // a branch that has no new commits. OPEN/CLOSED-unmerged and no-PR paths
     // keep the existing gates and create/reuse flow unchanged.
+    // Spec 00193: an OPEN PR for the same head/base outranks a historical MERGED
+    // row, and a MERGED row only describes the current delivery while its head
+    // oid still equals HEAD.
     if (scmProviderName !== 'none' && scmContract) {
-      let mergedPr = null;
+      let observationProvider = null;
       try {
-        const observationProvider = scmContract.createScmProvider(scmProviderName, { executor });
-        if (typeof observationProvider.findMergedPullRequest === 'function') {
+        observationProvider = scmContract.createScmProvider(scmProviderName, { executor });
+      } catch (observationErr) {
+        observationProvider = null;
+      }
+
+      // Read the active PR first: spec 00193 AC1 gives it precedence over any
+      // historical merged observation for the same head/base pair.
+      let activePr = null;
+      if (observationProvider && typeof observationProvider.findActivePullRequest === 'function') {
+        try {
+          activePr = await observationProvider.findActivePullRequest({ head, base });
+        } catch (activeErr) {
+          // A failed active read is treated as no active observation; the
+          // existing fail-closed gates decide, matching today's posture.
+          activePr = null;
+        }
+      }
+
+      let mergedPr = null;
+      if (observationProvider && typeof observationProvider.findMergedPullRequest === 'function') {
+        try {
           mergedPr = await observationProvider.findMergedPullRequest({ head, base });
+        } catch (observationErr) {
+          // A failed read is not a false MERGED observation; the existing path runs.
+          mergedPr = null;
         }
-      } catch (observationErr) {
-        // A failed read is not a false MERGED observation; the existing path runs.
-        mergedPr = null;
       }
 
-      if (mergedPr) {
+      if (mergedPr && !activePr) {
         let canExitMerged = true;
-        if (options.runId && !dryRun) {
+        let headMismatch = false;
+
+        // Spec 00193 AC2/AC3: when the merged row carries a head oid, only
+        // report it as delivered while that oid still equals current HEAD.
+        // Providers whose rows lack headRefOid (ADO, older mocks) keep the
+        // spec 00180 early exit.
+        const mergedHeadOid = mergedPr.headRefOid;
+        if (mergedHeadOid) {
+          let currentHead = null;
+          try {
+            currentHead = String(executor('git rev-parse HEAD') || '').trim();
+          } catch (headErr) {
+            currentHead = null;
+          }
+          if (!currentHead || currentHead !== String(mergedHeadOid).trim()) {
+            canExitMerged = false;
+            headMismatch = true;
+            log(`[sdw-ship-pr] Pull request #${mergedPr.number} is MERGED but its head ${mergedHeadOid} differs from current HEAD (${currentHead || 'unresolved'}); continuing with the pre-PR gates.`);
+          }
+        }
+
+        if (canExitMerged && options.runId && !dryRun) {
           // A missing run state still fails closed through the existing gate.
           try {
             const statePath = locateStateFile(projectRoot, options.runId, specSlug, config);
@@ -1721,7 +1764,11 @@ async function runShipPr(options = {}, customExecutor = null) {
           persistShipState();
           return report;
         }
-        log(`[sdw-ship-pr] Pull request #${mergedPr.number} is MERGED, but run state for "${options.runId}" is missing; continuing with the fail-closed pre-PR gates.`);
+        if (!headMismatch) {
+          log(`[sdw-ship-pr] Pull request #${mergedPr.number} is MERGED, but run state for "${options.runId}" is missing; continuing with the fail-closed pre-PR gates.`);
+        }
+      } else if (activePr) {
+        log(`[sdw-ship-pr] Active pull request #${activePr.number} exists for ${head} -> ${base}; converging the open PR instead of reporting a historical MERGED delivery.`);
       }
     }
 
diff --git a/skills/sdw-spec/scripts/providers/github.cjs b/skills/sdw-spec/scripts/providers/github.cjs
index 3df955d..d928b3c 100644
--- a/skills/sdw-spec/scripts/providers/github.cjs
+++ b/skills/sdw-spec/scripts/providers/github.cjs
@@ -208,7 +208,7 @@ class GitHubProvider extends ScmProvider {
     if (base) assertSafeRef(base, 'base');
 
     const baseFlag = base ? `--base "${base}"` : '';
-    const checkCmd = `gh pr list --head "${head}" ${baseFlag} --state all --json number,url,title,headRefName,baseRefName,state,mergedAt`;
+    const checkCmd = `gh pr list --head "${head}" ${baseFlag} --state all --json number,url,title,headRefName,baseRefName,state,mergedAt,headRefOid`;
     let existing;
     try {
       existing = JSON.parse(this.executor(checkCmd) || '[]');
@@ -216,14 +216,23 @@ class GitHubProvider extends ScmProvider {
       return null;
     }
     if (!Array.isArray(existing)) return null;
-    const pr = existing.find((row) => {
+    const matches = existing.filter((row) => {
       if (!row || typeof row !== 'object') return false;
       if (row.headRefName && row.headRefName !== head) return false;
       if (base && row.baseRefName && row.baseRefName !== base) return false;
       return String(row.state || '').toUpperCase() === 'MERGED'
         || Boolean(row.mergedAt) || row.merged === true || row.prMerged === true;
     });
-    if (!pr) return null;
+    if (matches.length === 0) return null;
+    // Spec 00193 AC4: reused head/base pairs carry several historical merges
+    // (e.g. every develop -> master release). Select the newest by mergedAt,
+    // not the first array entry, so the observation describes the latest merge.
+    const mergeTime = (value) => {
+      const ms = Date.parse(value || '');
+      return Number.isFinite(ms) ? ms : 0;
+    };
+    const pr = matches.reduce((latest, row) =>
+      mergeTime(row.mergedAt) > mergeTime(latest.mergedAt) ? row : latest);
     return {
       number: String(pr.number),
       url: pr.url || '',
@@ -231,7 +240,8 @@ class GitHubProvider extends ScmProvider {
       base: pr.baseRefName || (base || 'main'),
       title: pr.title || '',
       state: 'MERGED',
-      mergedAt: pr.mergedAt || null
+      mergedAt: pr.mergedAt || null,
+      headRefOid: pr.headRefOid || null
     };
   }
 
diff --git a/tests/sdw_scm_provider.test.cjs b/tests/sdw_scm_provider.test.cjs
index ecf96cf..ddec4d5 100644
--- a/tests/sdw_scm_provider.test.cjs
+++ b/tests/sdw_scm_provider.test.cjs
@@ -1351,3 +1351,90 @@ test('sdw-scm-provider - 00172 AC4: none and unsupported providers are refused w
   assert.ok(unknownError, '00172 AC4: createScmProvider must refuse an unsupported provider');
   assert.match(unknownError.message, /gitlab/, 'the refusal must name the unsupported provider');
 });
+
+// ---------------------------------------------------------------------------
+// 00193 AC4: findMergedPullRequest (GitHub adapter) must select the MERGED row
+// with the latest mergedAt among several rows for the same head/base pair and
+// carry that row's headRefOid back to the ship-pr observation block.
+// TDD RED against baseline: the adapter uses `existing.find(...)`, i.e. the
+// first matching row, so a newer merge deeper in the list is never selected.
+// ---------------------------------------------------------------------------
+
+function mergedPrRow(number, mergedAt, headRefOid, overrides = {}) {
+  return Object.assign({
+    number,
+    url: `https://github.com/fake-owner/fake-repo/pull/${number}`,
+    title: `chore(release): release ${number}`,
+    headRefName: 'develop',
+    baseRefName: 'master',
+    state: 'MERGED',
+    mergedAt,
+    headRefOid
+  }, overrides);
+}
+
+function githubMergedLookupProvider(rows) {
+  const commands = [];
+  const provider = createScmProvider('github', {
+    executor: (cmd) => {
+      commands.push(cmd);
+      if (cmd.includes('gh pr list') && cmd.includes('--state all')) return JSON.stringify(rows);
+      throw new Error(`Unexpected command: ${cmd}`);
+    }
+  });
+  return { provider, commands };
+}
+
+test('sdw-scm-provider - 00193 AC4: findMergedPullRequest returns the latest-merged row with its headRefOid', async () => {
+  const { provider, commands } = githubMergedLookupProvider([
+    mergedPrRow(298, '2026-10-01T00:00:00Z', 'a'.repeat(40)),
+    mergedPrRow(306, '2026-12-18T00:00:00Z', 'b'.repeat(40)),
+    mergedPrRow(303, '2026-11-01T00:00:00Z', 'c'.repeat(40))
+  ]);
+
+  const pr = await provider.findMergedPullRequest({ head: 'develop', base: 'master' });
+
+  assert.ok(pr, 'AC4: a matching MERGED row must be found');
+  assert.strictEqual(pr.number, '306', 'AC4: the latest mergedAt row wins, not the first array entry (#298)');
+  assert.strictEqual(pr.mergedAt, '2026-12-18T00:00:00Z', 'AC4: the selected row keeps its mergedAt');
+  assert.strictEqual(pr.headRefOid, 'b'.repeat(40), 'AC4: the selected row headRefOid is returned');
+  assert.ok(commands.some(c => c.includes('headRefOid')), 'AC4: the gh pr list request asks for headRefOid');
+});
+
+test('sdw-scm-provider - 00193 AC4: latest-merged selection ignores other bases and is not array-position dependent', async () => {
+  const { provider } = githubMergedLookupProvider([
+    mergedPrRow(400, '2026-12-31T00:00:00Z', 'd'.repeat(40), { baseRefName: 'release/1.0' }),
+    mergedPrRow(298, '2026-10-01T00:00:00Z', 'a'.repeat(40)),
+    mergedPrRow(306, '2026-12-18T00:00:00Z', 'b'.repeat(40))
+  ]);
+
+  const pr = await provider.findMergedPullRequest({ head: 'develop', base: 'master' });
+
+  assert.ok(pr);
+  assert.strictEqual(pr.number, '306',
+    'AC4: a newer MERGED row for another base must not win; the latest matching row wins even when it is last');
+  assert.strictEqual(pr.headRefOid, 'b'.repeat(40), 'AC4: the selected matching row headRefOid is returned');
+});
+
+test('sdw-scm-provider - 00193 AC4: a legacy merged row without headRefOid maps headRefOid to null', async () => {
+  const { provider } = githubMergedLookupProvider([
+    mergedPrRow(298, '2026-10-01T00:00:00Z', undefined)
+  ]);
+
+  const pr = await provider.findMergedPullRequest({ head: 'develop', base: 'master' });
+
+  assert.ok(pr);
+  assert.strictEqual(pr.number, '298');
+  assert.strictEqual(pr.headRefOid, null, 'AC4 fallback: a legacy row without headRefOid maps it to exactly null');
+});
+
+test('sdw-scm-provider - 00193 AC4: no matching MERGED row returns exactly null', async () => {
+  const { provider } = githubMergedLookupProvider([
+    mergedPrRow(298, '2026-10-01T00:00:00Z', 'a'.repeat(40), { baseRefName: 'release/1.0' }),
+    Object.assign(mergedPrRow(311, null, null), { state: 'OPEN', mergedAt: null })
+  ]);
+
+  const pr = await provider.findMergedPullRequest({ head: 'develop', base: 'master' });
+
+  assert.strictEqual(pr, null, 'AC4 fallback: no matching MERGED row yields exactly null');
+});
diff --git a/tests/sdw_ship_pr.test.cjs b/tests/sdw_ship_pr.test.cjs
index 5270249..6685360 100644
--- a/tests/sdw_ship_pr.test.cjs
+++ b/tests/sdw_ship_pr.test.cjs
@@ -3352,4 +3352,272 @@ test('sdw-ship-pr - 00178 AC6: a failed Step 4 gate never skips the test command
   }
 });
 
+// ---------------------------------------------------------------------------
+// 00193 (issue #312): the spec 00180 "already MERGED" observation block runs
+// before the pre-PR gates. On reused head branches (develop -> master releases)
+// a historical MERGED row for the same head/base pair shadows the current OPEN
+// PR, so the run reports delivered and exits 0 while the real PR stays open.
+// These tests pin active-over-merged precedence and the head-commit guard.
+// TDD RED against baseline: the observation block early-exits on any MERGED row
+// without reading the active PR or comparing headRefOid to current HEAD.
+// ---------------------------------------------------------------------------
+
+const OBS_PRE_PR_MARKER = 'echo 00193_PRE_PR_GATE_RAN';
+const OBS_OPEN_PR = {
+  number: 311,
+  url: 'https://github.com/fake-owner/fake-repo/pull/311',
+  title: 'chore(release): release v0.16.3',
+  headRefName: 'develop',
+  baseRefName: 'master',
+  state: 'OPEN'
+};
+
+function obsMergedPr(headRefOid) {
+  const row = {
+    number: 306,
+    url: 'https://github.com/fake-owner/fake-repo/pull/306',
+    title: 'chore(release): release v0.16.2',
+    headRefName: 'develop',
+    baseRefName: 'master',
+    state: 'MERGED',
+    mergedAt: '2026-12-01T00:00:00Z'
+  };
+  // A legacy row (ADO today, older mocks) predates headRefOid and keeps the
+  // spec 00180 early exit behind the active-precedence check.
+  if (headRefOid !== undefined) row.headRefOid = headRefOid;
+  return row;
+}
+
+function setupMergedObservationWorkspace({ openPr, mergedPr, headOid }) {
+  const { tmpDir, config } = setupTestWorkspace();
+  config.scmProvider = 'github';
+  config.baseBranch = 'master';
+  config.scmCodeReviewEnabled = false;
+  config.prePrCommand = OBS_PRE_PR_MARKER;
+  const calls = [];
+  const state = { headOid: headOid || 'c'.repeat(40) };
+  const executor = (cmd) => {
+    calls.push(cmd);
+    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
+    if (cmd.includes('gh auth status')) return 'Logged in';
+    if (cmd.includes('--state all')) return JSON.stringify(mergedPr ? [mergedPr] : []);
+    if (cmd.includes('--state open')) return JSON.stringify(openPr ? [openPr] : []);
+    if (/^git rev-parse HEAD$/.test(cmd.trim())) return state.headOid;
+    if (cmd.includes('gh pr create')) return 'https://github.com/fake-owner/fake-repo/pull/312\n';
+    if (cmd.includes('gh pr view') && cmd.includes('--json body')) return JSON.stringify({ body: 'Existing PR Body' });
+    if (cmd.includes('gh api') && cmd.includes('/pulls/') && cmd.includes('-X PATCH')) return '{}';
+    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
+    return '';
+  };
+  return { tmpDir, config, calls, executor, state };
+}
+
+test('00193 AC1: an OPEN PR shadows a historical MERGED PR on the same head/base and is converged', async () => {
+  const { tmpDir, config, calls, executor } = setupMergedObservationWorkspace({
+    openPr: OBS_OPEN_PR,
+    mergedPr: obsMergedPr('b'.repeat(40)),
+    headOid: 'c'.repeat(40)
+  });
+  try {
+    const report = await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: 'develop',
+      base: 'master'
+    }, executor);
+
+    assert.notStrictEqual(report.mergedPrObserved, true,
+      'AC1: an active PR must suppress the already-MERGED early exit');
+    assert.notStrictEqual(report.pullRequest && report.pullRequest.merged, true,
+      'AC1: the open PR must not be reported as an already-merged delivery');
+    assert.ok(calls.includes(OBS_PRE_PR_MARKER),
+      'AC1: the run proceeds through the pre-PR gates instead of early-exiting');
+    assert.strictEqual(report.pullRequest.number, '311',
+      'AC1: the OPEN PR (#311) is the one reused and converged, not the historical #306');
+    assert.strictEqual(report.pullRequest.reused, true,
+      'AC1: the open PR is reused, not recreated');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00193 AC2: merged-only with head commit equal to HEAD reports delivered without createPullRequest', async () => {
+  const headOid = 'a'.repeat(40);
+  const { tmpDir, config, calls, executor } = setupMergedObservationWorkspace({
+    openPr: null,
+    mergedPr: obsMergedPr(headOid),
+    headOid
+  });
+  try {
+    const report = await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: 'develop',
+      base: 'master'
+    }, executor);
+
+    assert.strictEqual(report.success, true, 'AC2: a genuine merged delivery succeeds');
+    assert.strictEqual(report.shipStatus, 'delivered', 'AC2: the merged delivery is reported');
+    assert.strictEqual(report.mergedPrObserved, true, 'AC2: the merged observation is reported');
+    assert.strictEqual(report.pullRequest.number, '306', 'AC2: the merged PR is the reported delivery');
+    assert.strictEqual(report.pullRequest.merged, true, 'AC2: the reported PR is marked merged');
+    assert.strictEqual(calls.includes(OBS_PRE_PR_MARKER), false,
+      'AC2: no pre-PR gate runs when the merged head equals current HEAD');
+    assert.strictEqual(calls.some(c => c.includes('gh pr create')), false,
+      'AC2: createPullRequest is never called');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00193 AC3: merged-only with an advanced HEAD proceeds through the gates and create/reuse flow', async () => {
+  const { tmpDir, config, calls, executor } = setupMergedObservationWorkspace({
+    openPr: null,
+    mergedPr: obsMergedPr('b'.repeat(40)),
+    headOid: 'c'.repeat(40)
+  });
+  try {
+    const report = await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: 'develop',
+      base: 'master'
+    }, executor);
+
+    assert.notStrictEqual(report.mergedPrObserved, true,
+      'AC3: a stale merged observation must not be reported as delivered');
+    assert.notStrictEqual(report.pullRequest && report.pullRequest.merged, true,
+      'AC3: the merged PR must not be reported once HEAD advanced beyond it');
+    assert.ok(calls.includes(OBS_PRE_PR_MARKER),
+      'AC3: the pre-PR gates run instead of the merged early exit');
+    assert.ok(calls.some(c => c.includes('gh pr create')),
+      'AC3: the create/reuse flow runs for the new head commit');
+    assert.strictEqual(report.success, true,
+      'AC3: the new delivery succeeds through the normal flow');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00193 legacy: a merged row without headRefOid keeps the spec 00180 early exit when no open PR exists', async () => {
+  const { tmpDir, config, calls, executor } = setupMergedObservationWorkspace({
+    openPr: null,
+    mergedPr: obsMergedPr(undefined),
+    headOid: 'c'.repeat(40)
+  });
+  try {
+    const report = await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: 'develop',
+      base: 'master'
+    }, executor);
+
+    assert.strictEqual(report.mergedPrObserved, true,
+      'a legacy merged row without headRefOid preserves the 00180 delivered report');
+    assert.strictEqual(report.shipStatus, 'delivered');
+    assert.strictEqual(calls.includes(OBS_PRE_PR_MARKER), false,
+      'a legacy merged row still skips the gates behind the active-precedence check');
+    assert.strictEqual(calls.some(c => c.includes('gh pr create')), false,
+      'a legacy merged row still never calls createPullRequest');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00193 sequence: a genuine merged delivery turns into a new ship once HEAD advances', async () => {
+  const { tmpDir, config, calls, executor, state } = setupMergedObservationWorkspace({
+    openPr: null,
+    mergedPr: obsMergedPr('a'.repeat(40)),
+    headOid: 'a'.repeat(40)
+  });
+  try {
+    calls.length = 0;
+    const first = await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: 'develop',
+      base: 'master'
+    }, executor);
+    assert.strictEqual(first.mergedPrObserved, true, 'first attempt on the merged head reports delivered');
+    assert.strictEqual(calls.includes(OBS_PRE_PR_MARKER), false, 'first attempt skips the gates');
+
+    // New commits land on develop; the same merged row no longer describes HEAD.
+    state.headOid = 'd'.repeat(40);
+    calls.length = 0;
+    const second = await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: 'develop',
+      base: 'master'
+    }, executor);
+    assert.notStrictEqual(second.mergedPrObserved, true,
+      'second attempt must not reuse the stale merged delivery');
+    assert.ok(calls.includes(OBS_PRE_PR_MARKER), 'second attempt runs the gates');
+    assert.ok(calls.some(c => c.includes('gh pr create')), 'second attempt ships the advanced HEAD');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+// 00193 AC4 consumer: the ship-pr observation block is the named consumer of
+// findMergedPullRequest. With several MERGED rows for develop -> master it must
+// honor the adapter's latest-merged selection (headRefOid included). The older
+// row's head equals HEAD, so a first-match reader wrongly reports delivered;
+// only the latest row's newer head is allowed to trigger a delivered report.
+// TDD RED against baseline: the adapter returns the first (older) row.
+test('00193 AC4 consumer: observation honors the latest-merged row selected by the GitHub adapter', async () => {
+  const olderOid = 'a'.repeat(40);
+  const latestOid = 'b'.repeat(40);
+  const older = Object.assign(obsMergedPr(olderOid), {
+    number: 298,
+    url: 'https://github.com/fake-owner/fake-repo/pull/298',
+    mergedAt: '2026-10-01T00:00:00Z',
+    title: 'chore(release): older release'
+  });
+  const latest = Object.assign(obsMergedPr(latestOid), {
+    number: 306,
+    url: 'https://github.com/fake-owner/fake-repo/pull/306',
+    mergedAt: '2026-12-18T00:00:00Z',
+    title: 'chore(release): latest release'
+  });
+
+  const { tmpDir, config } = setupTestWorkspace();
+  config.scmProvider = 'github';
+  config.baseBranch = 'master';
+  config.scmCodeReviewEnabled = false;
+  config.prePrCommand = OBS_PRE_PR_MARKER;
+  const calls = [];
+  const executor = (cmd) => {
+    calls.push(cmd);
+    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
+    if (cmd.includes('gh auth status')) return 'Logged in';
+    if (cmd.includes('--state all')) return JSON.stringify([older, latest]);
+    if (cmd.includes('--state open')) return JSON.stringify([]);
+    // HEAD equals only the OLDER merge's head oid; the latest row is newer.
+    if (/^git rev-parse HEAD$/.test(cmd.trim())) return olderOid;
+    if (cmd.includes('gh pr create')) return 'https://github.com/fake-owner/fake-repo/pull/312\n';
+    if (cmd.includes('gh pr view') && cmd.includes('--json body')) return JSON.stringify({ body: 'Existing PR Body' });
+    if (cmd.includes('gh api') && cmd.includes('/pulls/') && cmd.includes('-X PATCH')) return '{}';
+    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
+    return '';
+  };
+
+  try {
+    const report = await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: 'develop',
+      base: 'master'
+    }, executor);
+
+    assert.notStrictEqual(report.mergedPrObserved, true,
+      'AC4 consumer: the older merge must not be reported as delivered just because it is first');
+    assert.ok(calls.includes(OBS_PRE_PR_MARKER),
+      'AC4 consumer: the latest row head mismatch sends the run through the pre-PR gates');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
 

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
- Recorded gate: status passed; scope affected; selected suites ; total tests 164; duration 161611 ms.
- Do not rerun the full test suite. You may run affected or targeted suites only.
