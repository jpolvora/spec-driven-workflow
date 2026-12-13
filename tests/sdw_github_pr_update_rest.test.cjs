'use strict';

// Spec 00121 (issue #172, RETRO-103): GitHub updatePullRequest must amend a
// PR body through the REST pulls endpoint, not `gh pr edit` (GraphQL
// updatePullRequest -> projectCards, broken by Projects-classic deprecation).
// Fake-executor regression tests: assert the REST call shape and that the
// JSON payload round-trips the exact final body/title the caller asked for.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');

const { createScmProvider } = require('../skills/sdw-spec/scripts/scm_provider_contract.cjs');

const PR_NUMBER = '77';
const OWNER_REPO = 'fake-owner/fake-repo';

function readPatchPayload(cmd) {
  const inputMatch = cmd.match(/--input\s+"([^"]+)"/) || cmd.match(/--input\s+(\S+)/);
  if (inputMatch && fs.existsSync(inputMatch[1])) {
    return JSON.parse(fs.readFileSync(inputMatch[1], 'utf8'));
  }
  assert.fail(`expected a gh api --input JSON payload, got: ${cmd}`);
}

function assertRestPatch(cmd, prNumber = PR_NUMBER) {
  assert.match(cmd, /\bgh api\b/, `expected a gh api call, got: ${cmd}`);
  assert.match(
    cmd,
    new RegExp(`repos/(?:${OWNER_REPO.replace('/', '\\/')}|:owner/:repo)/pulls/${prNumber}\\b`),
    `expected REST pulls endpoint for PR ${prNumber}, got: ${cmd}`
  );
  assert.match(cmd, /(?:-X\s*PATCH|--method[=\s]+PATCH)/, `expected PATCH method, got: ${cmd}`);
}

function assertNoGraphqlEdit(calls) {
  assert.strictEqual(
    calls.some((c) => c.includes('gh pr edit')),
    false,
    `updatePullRequest must not use gh pr edit (GraphQL projectCards path); calls: ${JSON.stringify(calls)}`
  );
}

// Stateful fake GitHub CLI. `serverBody` models the stored PR description so
// repeated/multi-attempt sequences observe the result of the prior write.
function makeFakeGithub({ initialBody = 'Initial PR Body', failMode = null } = {}) {
  const state = {
    calls: [],
    patchCommands: [],
    patchPayloads: [],
    serverBody: initialBody,
    failMode // null | 'always' | 'afterFirstSuccess'
  };
  const executor = (cmd) => {
    state.calls.push(cmd);
    if (cmd.includes('gh repo view')) {
      return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    }
    if (cmd.startsWith('git remote')) {
      return `https://github.com/${OWNER_REPO}.git\n`;
    }
    if (cmd.includes(`gh pr view ${PR_NUMBER} --json body`)) {
      if (state.serverBody === null) return '{}';
      return JSON.stringify({
        number: Number(PR_NUMBER),
        title: 'Existing title',
        body: state.serverBody,
        url: `https://github.com/${OWNER_REPO}/pull/${PR_NUMBER}`
      });
    }
    if (cmd.includes('gh api') && cmd.includes(`/pulls/${PR_NUMBER}`) && cmd.includes('-X PATCH')) {
      const shouldFail = state.failMode === 'always'
        || (state.failMode === 'afterFirstSuccess' && state.patchPayloads.length >= 1);
      if (shouldFail) {
        const err = new Error('gh api failed');
        err.stderr = 'gh: Validation Failed: body is invalid (REST 422)';
        throw err;
      }
      const payload = readPatchPayload(cmd);
      state.patchCommands.push(cmd);
      state.patchPayloads.push(payload);
      if (typeof payload.body === 'string') state.serverBody = payload.body;
      return JSON.stringify({ number: Number(PR_NUMBER), body: payload.body || null });
    }
    throw new Error(`Unexpected command: ${cmd}`);
  };
  return { state, executor };
}

test('00121 AC1: body amend uses REST PATCH pulls endpoint and never gh pr edit, append round-trips exactly', async () => {
  const { state, executor } = makeFakeGithub({ initialBody: 'Initial PR Body' });
  const provider = createScmProvider('github', { executor });

  const result = await provider.updatePullRequest({
    prNumber: PR_NUMBER,
    body: '### Amending Delivery\n- Commit: `abc1234`'
  });

  assert.deepStrictEqual(result, { number: '77', updated: true, dryRun: false });
  assertNoGraphqlEdit(state.calls);
  assert.strictEqual(state.patchCommands.length, 1, 'exactly one REST PATCH must be issued');
  assertRestPatch(state.patchCommands[0]);
  assert.deepStrictEqual(state.patchPayloads[0], {
    body: 'Initial PR Body\n\n---\n\n### Amending Delivery\n- Commit: `abc1234`'
  });
});

test('00121 AC1: replace mode sends the exact body and carries title in the same REST payload', async () => {
  const { state, executor } = makeFakeGithub({ initialBody: 'Stale body that must be replaced' });
  const provider = createScmProvider('github', { executor });

  const result = await provider.updatePullRequest({
    prNumber: PR_NUMBER,
    title: 'New title',
    body: 'Replacement body',
    appendBody: false
  });

  assert.deepStrictEqual(result, { number: '77', updated: true, dryRun: false });
  assertNoGraphqlEdit(state.calls);
  assert.strictEqual(state.patchCommands.length, 1);
  assertRestPatch(state.patchCommands[0]);
  assert.deepStrictEqual(state.patchPayloads[0], { title: 'New title', body: 'Replacement body' });
});

test('00121 AC1: title-only update goes through the REST pulls endpoint with the exact title', async () => {
  const { state, executor } = makeFakeGithub();
  const provider = createScmProvider('github', { executor });

  await provider.updatePullRequest({ prNumber: PR_NUMBER, title: 'Only title changed' });

  assertNoGraphqlEdit(state.calls);
  assert.strictEqual(state.patchCommands.length, 1);
  assertRestPatch(state.patchCommands[0]);
  assert.deepStrictEqual(state.patchPayloads[0], { title: 'Only title changed' });
});

test('00121 AC1: repeated identical append is idempotent across multi-attempt updates', async () => {
  const { state, executor } = makeFakeGithub({ initialBody: 'Initial PR Body' });
  const provider = createScmProvider('github', { executor });
  const amendment = '## Not revived\n- none';

  await provider.updatePullRequest({ prNumber: PR_NUMBER, body: amendment });
  await provider.updatePullRequest({ prNumber: PR_NUMBER, body: amendment });

  assertNoGraphqlEdit(state.calls);
  assert.strictEqual(state.patchPayloads.length, 2);
  const expected = `Initial PR Body\n\n---\n\n${amendment}`;
  assert.deepStrictEqual(state.patchPayloads[0], { body: expected });
  assert.deepStrictEqual(state.patchPayloads[1], { body: expected }, 'second attempt must not duplicate the amendment');
  assert.strictEqual((state.patchPayloads[1].body.match(/## Not revived/g) || []).length, 1);
});

test('00121 AC1: body with quotes, backticks, dollars and unicode round-trips byte-for-byte in the JSON payload', async () => {
  const { state, executor } = makeFakeGithub({ initialBody: '' });
  const provider = createScmProvider('github', { executor });
  const tricky = 'Body with "quotes", `backticks`, $HOME and ${expr}, ünïcödé ✓\n\n- [link](https://example.test/?q="x")';

  await provider.updatePullRequest({ prNumber: PR_NUMBER, body: tricky, appendBody: false });

  assertNoGraphqlEdit(state.calls);
  assert.strictEqual(state.patchPayloads.length, 1);
  assert.strictEqual(state.patchPayloads[0].body, tricky);
});

test('00121 AC1: legacy PR with no readable body (empty view) sends exactly the given body, no leading separator', async () => {
  const { state, executor } = makeFakeGithub({ initialBody: null });
  const provider = createScmProvider('github', { executor });

  await provider.updatePullRequest({ prNumber: PR_NUMBER, body: 'Fresh amendment' });

  assertNoGraphqlEdit(state.calls);
  assert.deepStrictEqual(state.patchPayloads[0], { body: 'Fresh amendment' });
});

test('00121 AC1: genuine REST failure surfaces as a provider error and never falls back to gh pr edit', async () => {
  const { state, executor } = makeFakeGithub({ failMode: 'always' });
  const provider = createScmProvider('github', { executor });

  await assert.rejects(
    () => provider.updatePullRequest({ prNumber: PR_NUMBER, body: 'Amendment', appendBody: false }),
    (err) => {
      assert.match(err.message, /GitHub SCM Provider failed to update PR: .*Validation Failed/);
      return true;
    }
  );
  assertNoGraphqlEdit(state.calls);
  assert.strictEqual(state.patchPayloads.length, 0, 'a failed PATCH must not be recorded as a delivered body');
});

test('00121 AC1: failure after a successful update rejects and preserves the first delivered payload', async () => {
  const { state, executor } = makeFakeGithub({ initialBody: 'Initial PR Body', failMode: 'afterFirstSuccess' });
  const provider = createScmProvider('github', { executor });

  await provider.updatePullRequest({ prNumber: PR_NUMBER, body: 'First amendment' });
  await assert.rejects(
    () => provider.updatePullRequest({ prNumber: PR_NUMBER, body: 'Second amendment' }),
    /GitHub SCM Provider failed to update PR: .*Validation Failed/
  );

  assertNoGraphqlEdit(state.calls);
  assert.strictEqual(state.patchPayloads.length, 1);
  assert.deepStrictEqual(state.patchPayloads[0], {
    body: 'Initial PR Body\n\n---\n\nFirst amendment'
  });
  assert.strictEqual(state.serverBody, 'Initial PR Body\n\n---\n\nFirst amendment');
});

test('00121 AC1: missing prNumber is rejected with the exact message before any CLI call', async () => {
  const { state, executor } = makeFakeGithub();
  const provider = createScmProvider('github', { executor });

  await assert.rejects(
    () => provider.updatePullRequest({ body: 'Amendment' }),
    (err) => err.message === 'prNumber is required for GitHub updatePullRequest.'
  );
  assert.deepStrictEqual(state.calls, [], 'invalid input must never reach the executor');
});

// CR-001 regression: spec 00121 scopes the REST change to updatePullRequest
// body/title writes. Merge observation keeps its original read
// (`gh pr view --json state --jq .state`); it must not probe the REST pulls
// endpoint first (nor swallow that probe's failures in a bare catch).
function makeMergedFake({ state = null, failRead = false } = {}) {
  const calls = [];
  const executor = (cmd) => {
    calls.push(cmd);
    if (cmd === `gh pr view ${PR_NUMBER} --json state --jq .state`) {
      if (failRead) throw new Error('state read failed');
      return state;
    }
    throw new Error(`Unexpected command: ${cmd}`);
  };
  return { calls, executor };
}

test('00121 CR-001: isPullRequestMerged observes MERGED through gh pr view --json state only, never gh api', async () => {
  const { calls, executor } = makeMergedFake({ state: 'MERGED' });
  const provider = createScmProvider('github', { executor });

  assert.strictEqual(await provider.isPullRequestMerged(PR_NUMBER), true);
  assert.deepStrictEqual(calls, [`gh pr view ${PR_NUMBER} --json state --jq .state`]);
});

test('00121 CR-001: isPullRequestMerged returns false for an open PR through the same state read', async () => {
  const { calls, executor } = makeMergedFake({ state: 'OPEN' });
  const provider = createScmProvider('github', { executor });

  assert.strictEqual(await provider.isPullRequestMerged(PR_NUMBER), false);
  assert.deepStrictEqual(calls, [`gh pr view ${PR_NUMBER} --json state --jq .state`]);
});

test('00121 CR-001: isPullRequestMerged returns false (no REST probe) when the state read fails or the id is missing', async () => {
  const failing = makeMergedFake({ failRead: true });
  const failingProvider = createScmProvider('github', { executor: failing.executor });
  assert.strictEqual(await failingProvider.isPullRequestMerged(PR_NUMBER), false);
  assert.deepStrictEqual(failing.calls, [`gh pr view ${PR_NUMBER} --json state --jq .state`]);

  const idle = makeMergedFake({ state: 'MERGED' });
  const idleProvider = createScmProvider('github', { executor: idle.executor });
  assert.strictEqual(await idleProvider.isPullRequestMerged(''), false);
  assert.deepStrictEqual(idle.calls, []);
});

test('00121 AC1: dry-run issues no CLI calls at all', async () => {
  const { state, executor } = makeFakeGithub();
  const provider = createScmProvider('github', { executor });

  const result = await provider.updatePullRequest({
    prNumber: PR_NUMBER,
    title: 'Dry title',
    body: 'Dry body',
    dryRun: true
  });

  assert.deepStrictEqual(result, { number: '77', updated: true, dryRun: true });
  assert.deepStrictEqual(state.calls, [], 'dry-run must not call gh repo view, gh pr view, gh pr edit, or gh api');
});
