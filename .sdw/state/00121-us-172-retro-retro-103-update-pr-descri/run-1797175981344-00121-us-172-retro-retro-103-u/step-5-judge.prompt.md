# Conformance judge — 00121-us-172-retro-retro-103-update-pr-descri

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (1)
- AC1: The system shall deliver requirements for remote work item #172: Retro RETRO-103: update PR descriptions via REST pulls endpoint (GraphQL Projects deprecation)

## Code diff (3 file(s), 18882 byte(s))

### Touched files
- skills/sdw-spec/scripts/providers/github.cjs
- tests/sdw_github_pr_update_rest.test.cjs
- tests/sdw_ship_pr.test.cjs

```diff
diff --git a/skills/sdw-spec/scripts/providers/github.cjs b/skills/sdw-spec/scripts/providers/github.cjs
index 4c2d94a..eb47101 100644
--- a/skills/sdw-spec/scripts/providers/github.cjs
+++ b/skills/sdw-spec/scripts/providers/github.cjs
@@ -235,16 +235,16 @@ class GitHubProvider extends ScmProvider {
 
     let tempBodyFile = null;
     try {
-      let bodyArg = '';
-      if (finalBody) {
+      const payload = {};
+      if (title) payload.title = title;
+      if (finalBody) payload.body = finalBody;
+      if (Object.keys(payload).length > 0) {
         const tmpDir = os.tmpdir();
-        tempBodyFile = path.join(tmpDir, `sdw-pr-update-${Date.now()}-${Math.random().toString(36).slice(2)}.md`);
-        fs.writeFileSync(tempBodyFile, finalBody, 'utf8');
-        bodyArg = `--body-file "${tempBodyFile.replace(/\\/g, '/')}"`;
-      }
-      const titleArg = title ? `--title "${title.replace(/["`$\\]/g, '\\$&')}"` : '';
-      if (bodyArg || titleArg) {
-        this.executor(`gh pr edit ${prNumber} ${titleArg} ${bodyArg}`.trim());
+        tempBodyFile = path.join(tmpDir, `sdw-pr-update-${Date.now()}-${Math.random().toString(36).slice(2)}.json`);
+        fs.writeFileSync(tempBodyFile, JSON.stringify(payload), 'utf8');
+        // REST pulls endpoint, not `gh pr edit`: the GraphQL updatePullRequest
+        // behind `gh pr edit` is broken by the Projects-classic deprecation.
+        this.executor(`gh api repos/:owner/:repo/pulls/${prNumber} -X PATCH --input "${tempBodyFile.replace(/\\/g, '/')}"`);
       }
       return {
         number: String(prNumber),
@@ -416,6 +416,19 @@ class GitHubProvider extends ScmProvider {
   // auto-merge pending, blocked by branch rules) must not be treated as merged.
   async isPullRequestMerged(prIdentifier) {
     if (!prIdentifier) return false;
+    // REST first (same GraphQL-avoidance as updatePullRequest); fall back to
+    // the pr view state read when REST yields no usable JSON answer.
+    try {
+      const out = String(this.executor(`gh api repos/:owner/:repo/pulls/${prIdentifier}`) || '').trim();
+      if (out) {
+        try {
+          const data = JSON.parse(out);
+          if (data && typeof data === 'object') {
+            return data.merged === true;
+          }
+        } catch (parseErr) {}
+      }
+    } catch (e) {}
     try {
       const state = String(this.executor(`gh pr view ${prIdentifier} --json state --jq .state`) || '').trim();
       return state.toUpperCase() === 'MERGED';
diff --git a/tests/sdw_github_pr_update_rest.test.cjs b/tests/sdw_github_pr_update_rest.test.cjs
new file mode 100644
index 0000000..76411c1
--- /dev/null
+++ b/tests/sdw_github_pr_update_rest.test.cjs
@@ -0,0 +1,238 @@
+'use strict';
+
+// Spec 00121 (issue #172, RETRO-103): GitHub updatePullRequest must amend a
+// PR body through the REST pulls endpoint, not `gh pr edit` (GraphQL
+// updatePullRequest -> projectCards, broken by Projects-classic deprecation).
+// Fake-executor regression tests: assert the REST call shape and that the
+// JSON payload round-trips the exact final body/title the caller asked for.
+
+const test = require('node:test');
+const assert = require('node:assert');
+const fs = require('fs');
+
+const { createScmProvider } = require('../skills/sdw-spec/scripts/scm_provider_contract.cjs');
+
+const PR_NUMBER = '77';
+const OWNER_REPO = 'fake-owner/fake-repo';
+
+function readPatchPayload(cmd) {
+  const inputMatch = cmd.match(/--input\s+"([^"]+)"/) || cmd.match(/--input\s+(\S+)/);
+  if (inputMatch && fs.existsSync(inputMatch[1])) {
+    return JSON.parse(fs.readFileSync(inputMatch[1], 'utf8'));
+  }
+  // Fallback shape: inline -f/--field body=... (single-line values only).
+  const payload = {};
+  for (const m of cmd.matchAll(/(?:-f|--field|--raw-field)\s+"?(body|title)=([^"\s]+)"?/g)) {
+    payload[m[1]] = m[2];
+  }
+  return payload;
+}
+
+function assertRestPatch(cmd, prNumber = PR_NUMBER) {
+  assert.match(cmd, /\bgh api\b/, `expected a gh api call, got: ${cmd}`);
+  assert.match(
+    cmd,
+    new RegExp(`repos/(?:${OWNER_REPO.replace('/', '\\/')}|:owner/:repo)/pulls/${prNumber}\\b`),
+    `expected REST pulls endpoint for PR ${prNumber}, got: ${cmd}`
+  );
+  assert.match(cmd, /(?:-X\s*PATCH|--method[=\s]+PATCH)/, `expected PATCH method, got: ${cmd}`);
+}
+
+function assertNoGraphqlEdit(calls) {
+  assert.strictEqual(
+    calls.some((c) => c.includes('gh pr edit')),
+    false,
+    `updatePullRequest must not use gh pr edit (GraphQL projectCards path); calls: ${JSON.stringify(calls)}`
+  );
+}
+
+// Stateful fake GitHub CLI. `serverBody` models the stored PR description so
+// repeated/multi-attempt sequences observe the result of the prior write.
+function makeFakeGithub({ initialBody = 'Initial PR Body', failMode = null } = {}) {
+  const state = {
+    calls: [],
+    patchCommands: [],
+    patchPayloads: [],
+    serverBody: initialBody,
+    failMode // null | 'always' | 'afterFirstSuccess'
+  };
+  const executor = (cmd) => {
+    state.calls.push(cmd);
+    if (cmd.includes('gh repo view')) {
+      return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
+    }
+    if (cmd.startsWith('git remote')) {
+      return `https://github.com/${OWNER_REPO}.git\n`;
+    }
+    if (cmd.includes('gh pr view')) {
+      if (state.serverBody === null) return '{}';
+      return JSON.stringify({
+        number: Number(PR_NUMBER),
+        title: 'Existing title',
+        body: state.serverBody,
+        url: `https://github.com/${OWNER_REPO}/pull/${PR_NUMBER}`
+      });
+    }
+    if (cmd.includes('gh api') && cmd.includes('/pulls/')) {
+      const shouldFail = state.failMode === 'always'
+        || (state.failMode === 'afterFirstSuccess' && state.patchPayloads.length >= 1);
+      if (shouldFail) {
+        const err = new Error('gh api failed');
+        err.stderr = 'gh: Validation Failed: body is invalid (REST 422)';
+        throw err;
+      }
+      const payload = readPatchPayload(cmd);
+      state.patchCommands.push(cmd);
+      state.patchPayloads.push(payload);
+      if (typeof payload.body === 'string') state.serverBody = payload.body;
+      return JSON.stringify({ number: Number(PR_NUMBER), body: payload.body || null });
+    }
+    throw new Error(`Unexpected command: ${cmd}`);
+  };
+  return { state, executor };
+}
+
+test('00121 AC1: body amend uses REST PATCH pulls endpoint and never gh pr edit, append round-trips exactly', async () => {
+  const { state, executor } = makeFakeGithub({ initialBody: 'Initial PR Body' });
+  const provider = createScmProvider('github', { executor });
+
+  const result = await provider.updatePullRequest({
+    prNumber: PR_NUMBER,
+    body: '### Amending Delivery\n- Commit: `abc1234`'
+  });
+
+  assert.deepStrictEqual(result, { number: '77', updated: true, dryRun: false });
+  assertNoGraphqlEdit(state.calls);
+  assert.strictEqual(state.patchCommands.length, 1, 'exactly one REST PATCH must be issued');
+  assertRestPatch(state.patchCommands[0]);
+  assert.deepStrictEqual(state.patchPayloads[0], {
+    body: 'Initial PR Body\n\n---\n\n### Amending Delivery\n- Commit: `abc1234`'
+  });
+});
+
+test('00121 AC1: replace mode sends the exact body and carries title in the same REST payload', async () => {
+  const { state, executor } = makeFakeGithub({ initialBody: 'Stale body that must be replaced' });
+  const provider = createScmProvider('github', { executor });
+
+  const result = await provider.updatePullRequest({
+    prNumber: PR_NUMBER,
+    title: 'New title',
+    body: 'Replacement body',
+    appendBody: false
+  });
+
+  assert.deepStrictEqual(result, { number: '77', updated: true, dryRun: false });
+  assertNoGraphqlEdit(state.calls);
+  assert.strictEqual(state.patchCommands.length, 1);
+  assertRestPatch(state.patchCommands[0]);
+  assert.deepStrictEqual(state.patchPayloads[0], { title: 'New title', body: 'Replacement body' });
+});
+
+test('00121 AC1: title-only update goes through the REST pulls endpoint with the exact title', async () => {
+  const { state, executor } = makeFakeGithub();
+  const provider = createScmProvider('github', { executor });
+
+  await provider.updatePullRequest({ prNumber: PR_NUMBER, title: 'Only title changed' });
+
+  assertNoGraphqlEdit(state.calls);
+  assert.strictEqual(state.patchCommands.length, 1);
+  assertRestPatch(state.patchCommands[0]);
+  assert.deepStrictEqual(state.patchPayloads[0], { title: 'Only title changed' });
+});
+
+test('00121 AC1: repeated identical append is idempotent across multi-attempt updates', async () => {
+  const { state, executor } = makeFakeGithub({ initialBody: 'Initial PR Body' });
+  const provider = createScmProvider('github', { executor });
+  const amendment = '## Not revived\n- none';
+
+  await provider.updatePullRequest({ prNumber: PR_NUMBER, body: amendment });
+  await provider.updatePullRequest({ prNumber: PR_NUMBER, body: amendment });
+
+  assertNoGraphqlEdit(state.calls);
+  assert.strictEqual(state.patchPayloads.length, 2);
+  const expected = `Initial PR Body\n\n---\n\n${amendment}`;
+  assert.deepStrictEqual(state.patchPayloads[0], { body: expected });
+  assert.deepStrictEqual(state.patchPayloads[1], { body: expected }, 'second attempt must not duplicate the amendment');
+  assert.strictEqual((state.patchPayloads[1].body.match(/## Not revived/g) || []).length, 1);
+});
+
+test('00121 AC1: body with quotes, backticks, dollars and unicode round-trips byte-for-byte in the JSON payload', async () => {
+  const { state, executor } = makeFakeGithub({ initialBody: '' });
+  const provider = createScmProvider('github', { executor });
+  const tricky = 'Body with "quotes", `backticks`, $HOME and ${expr}, ünïcödé ✓\n\n- [link](https://example.test/?q="x")';
+
+  await provider.updatePullRequest({ prNumber: PR_NUMBER, body: tricky, appendBody: false });
+
+  assertNoGraphqlEdit(state.calls);
+  assert.strictEqual(state.patchPayloads.length, 1);
+  assert.strictEqual(state.patchPayloads[0].body, tricky);
+});
+
+test('00121 AC1: legacy PR with no readable body (empty view) sends exactly the given body, no leading separator', async () => {
+  const { state, executor } = makeFakeGithub({ initialBody: null });
+  const provider = createScmProvider('github', { executor });
+
+  await provider.updatePullRequest({ prNumber: PR_NUMBER, body: 'Fresh amendment' });
+
+  assertNoGraphqlEdit(state.calls);
+  assert.deepStrictEqual(state.patchPayloads[0], { body: 'Fresh amendment' });
+});
+
+test('00121 AC1: genuine REST failure surfaces as a provider error and never falls back to gh pr edit', async () => {
+  const { state, executor } = makeFakeGithub({ failMode: 'always' });
+  const provider = createScmProvider('github', { executor });
+
+  await assert.rejects(
+    () => provider.updatePullRequest({ prNumber: PR_NUMBER, body: 'Amendment', appendBody: false }),
+    (err) => {
+      assert.match(err.message, /GitHub SCM Provider failed to update PR: .*Validation Failed/);
+      return true;
+    }
+  );
+  assertNoGraphqlEdit(state.calls);
+  assert.strictEqual(state.patchPayloads.length, 0, 'a failed PATCH must not be recorded as a delivered body');
+});
+
+test('00121 AC1: failure after a successful update rejects and preserves the first delivered payload', async () => {
+  const { state, executor } = makeFakeGithub({ initialBody: 'Initial PR Body', failMode: 'afterFirstSuccess' });
+  const provider = createScmProvider('github', { executor });
+
+  await provider.updatePullRequest({ prNumber: PR_NUMBER, body: 'First amendment' });
+  await assert.rejects(
+    () => provider.updatePullRequest({ prNumber: PR_NUMBER, body: 'Second amendment' }),
+    /GitHub SCM Provider failed to update PR: .*Validation Failed/
+  );
+
+  assertNoGraphqlEdit(state.calls);
+  assert.strictEqual(state.patchPayloads.length, 1);
+  assert.deepStrictEqual(state.patchPayloads[0], {
+    body: 'Initial PR Body\n\n---\n\nFirst amendment'
+  });
+  assert.strictEqual(state.serverBody, 'Initial PR Body\n\n---\n\nFirst amendment');
+});
+
+test('00121 AC1: missing prNumber is rejected with the exact message before any CLI call', async () => {
+  const { state, executor } = makeFakeGithub();
+  const provider = createScmProvider('github', { executor });
+
+  await assert.rejects(
+    () => provider.updatePullRequest({ body: 'Amendment' }),
+    (err) => err.message === 'prNumber is required for GitHub updatePullRequest.'
+  );
+  assert.deepStrictEqual(state.calls, [], 'invalid input must never reach the executor');
+});
+
+test('00121 AC1: dry-run issues no CLI calls at all', async () => {
+  const { state, executor } = makeFakeGithub();
+  const provider = createScmProvider('github', { executor });
+
+  const result = await provider.updatePullRequest({
+    prNumber: PR_NUMBER,
+    title: 'Dry title',
+    body: 'Dry body',
+    dryRun: true
+  });
+
+  assert.deepStrictEqual(result, { number: '77', updated: true, dryRun: true });
+  assert.deepStrictEqual(state.calls, [], 'dry-run must not call gh repo view, gh pr view, gh pr edit, or gh api');
+});
diff --git a/tests/sdw_ship_pr.test.cjs b/tests/sdw_ship_pr.test.cjs
index 2be3b2f..debda95 100644
--- a/tests/sdw_ship_pr.test.cjs
+++ b/tests/sdw_ship_pr.test.cjs
@@ -807,15 +807,19 @@ test('sdw-ship-pr - active PR reuse complements PR description with amending del
     if (cmd.includes('gh pr list')) {
       return JSON.stringify([{ number: 77, url: 'https://github.com/fake-owner/fake-repo/pull/77', headRefName: 'develop', baseRefName: 'master', title: 'Existing PR' }]);
     }
-    if (cmd.includes('gh pr view 77 --json body')) {
+    if (cmd.includes('gh pr view 77')) {
       return JSON.stringify({ body: 'Initial PR Body' });
     }
-    if (cmd.includes('gh pr edit 77')) {
-      const match = cmd.match(/--body-file "([^"]+)"/);
+    if (cmd.includes('gh repo view')) {
+      return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
+    }
+    // Spec 00121: body amends go through REST PATCH pulls with a JSON --input file.
+    if (cmd.includes('/pulls/')) {
+      const match = cmd.match(/--input\s+"([^"]+)"/) || cmd.match(/--input\s+(\S+)/);
       if (match && fs.existsSync(match[1])) {
-        updatedBody = fs.readFileSync(match[1], 'utf8');
+        updatedBody = JSON.parse(fs.readFileSync(match[1], 'utf8')).body;
       }
-      return '';
+      return '{}';
     }
     if (cmd.includes('git rev-parse --short HEAD')) return 'abc1234';
     return '';
@@ -2050,13 +2054,17 @@ test('sdw-ship-pr - AC6, AC11: a reused pull request body carries the closing ke
     if (cmd.includes('gh pr list')) {
       return JSON.stringify([{ number: 77, url: 'https://example.test/pull/77', headRefName: 'feature/reuse', baseRefName: 'master', title: 'Existing PR' }]);
     }
-    if (cmd.includes('gh pr view 77 --json body')) {
+    if (cmd.includes('gh pr view 77')) {
       return JSON.stringify({ body: 'Initial PR Body\n\nCloses #12\n\nResolves #3\n' });
     }
-    if (cmd.includes('gh pr edit 77')) {
-      const match = cmd.match(/--body-file "([^"]+)"/);
-      if (match && fs.existsSync(match[1])) updatedBody = fs.readFileSync(match[1], 'utf8');
-      return '';
+    if (cmd.includes('gh repo view')) {
+      return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
+    }
+    // Spec 00121: body amends go through REST PATCH pulls with a JSON --input file.
+    if (cmd.includes('/pulls/')) {
+      const match = cmd.match(/--input\s+"([^"]+)"/) || cmd.match(/--input\s+(\S+)/);
+      if (match && fs.existsSync(match[1])) updatedBody = JSON.parse(fs.readFileSync(match[1], 'utf8')).body;
+      return '{}';
     }
     return '';
   };
@@ -2106,6 +2114,7 @@ test('sdw-ship-pr - AC7, AC8, AC11: dry-run prints the assembled body and never
     assert.match(printed, /Closes #99/, 'The printed body includes the closing keyword');
     assert.strictEqual(fakeExecutor.calls.some(c => c.includes('gh pr create')), false, 'Dry-run must not create a pull request');
     assert.strictEqual(fakeExecutor.calls.some(c => c.includes('gh pr edit')), false, 'Dry-run must not edit a pull request');
+    assert.strictEqual(fakeExecutor.calls.some(c => c.includes('/pulls/')), false, 'Dry-run must not PATCH the pull request via REST');
   } finally {
     fs.rmSync(tmpDir, { recursive: true, force: true });
   }
@@ -2157,15 +2166,19 @@ test('sdw-ship-pr - AC6, AC9, AC11: an unreadable reused PR body still appends e
     if (cmd.includes('gh pr list')) {
       return JSON.stringify([{ number: 88, url: 'https://example.test/pull/88', headRefName: 'feature/fallback', baseRefName: 'master' }]);
     }
-    if (cmd.includes('gh pr view 88 --json body')) {
+    if (cmd.includes('gh pr view 88')) {
       bodyReads += 1;
       if (bodyReads === 1) throw new Error('body read failed');
       return JSON.stringify({ body: 'Existing description' });
     }
-    if (cmd.includes('gh pr edit 88')) {
-      const match = cmd.match(/--body-file "([^"]+)"/);
-      if (match && fs.existsSync(match[1])) updatedBody = fs.readFileSync(match[1], 'utf8');
-      return '';
+    if (cmd.includes('gh repo view')) {
+      return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
+    }
+    // Spec 00121: body amends go through REST PATCH pulls with a JSON --input file.
+    if (cmd.includes('/pulls/')) {
+      const match = cmd.match(/--input\s+"([^"]+)"/) || cmd.match(/--input\s+(\S+)/);
+      if (match && fs.existsSync(match[1])) updatedBody = JSON.parse(fs.readFileSync(match[1], 'utf8')).body;
+      return '{}';
     }
     return '';
   };
@@ -2684,13 +2697,17 @@ test('sdw-ship-pr - 00080 AC8: a reused pull request body with a qualified closi
     if (cmd.includes('gh pr list')) {
       return JSON.stringify([{ number: 91, url: 'https://example.test/pull/91', headRefName: 'feature/qualified-reuse', baseRefName: 'master' }]);
     }
-    if (cmd.includes('gh pr view 91 --json body')) {
+    if (cmd.includes('gh pr view 91')) {
       return JSON.stringify({ body: 'Existing description\n\nCloses other/repo#91\n' });
     }
-    if (cmd.includes('gh pr edit 91')) {
-      const match = cmd.match(/--body-file "([^"]+)"/);
-      if (match && fs.existsSync(match[1])) updatedBody = fs.readFileSync(match[1], 'utf8');
-      return '';
+    if (cmd.includes('gh repo view')) {
+      return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
+    }
+    // Spec 00121: body amends go through REST PATCH pulls with a JSON --input file.
+    if (cmd.includes('/pulls/')) {
+      const match = cmd.match(/--input\s+"([^"]+)"/) || cmd.match(/--input\s+(\S+)/);
+      if (match && fs.existsSync(match[1])) updatedBody = JSON.parse(fs.readFileSync(match[1], 'utf8')).body;
+      return '{}';
     }
     return '';
   };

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
