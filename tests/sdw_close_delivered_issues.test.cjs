'use strict';

// Spec 00109 (issue 147), AC1: Retro RETRO-003 — close verified-delivered
// tracker issues on integration-branch merge.
//
// Observed failure (spec Description): GitHub only auto-closes issues for
// closing keywords on merge to the *default* branch, so issues delivered
// through PRs merged to the integration branch (`develop`) stayed OPEN
// (#129-#134) until the operator closed them manually. Child PR bodies are
// not re-parsed on the later `develop -> master` promotion either.
//
// Red-phase contract for the implementation task. Tests assert public
// behavior only:
// - The SCM provider contract gains `closeIssue({ issueId, repo, comment,
//   dryRun })` for both providers (GitHub `gh issue close`, Azure DevOps
//   `az boards work-item update --state Closed`), with descriptive input
//   rejection, dry-run without mutation, and CLI failures surfaced.
// - sdw-ship-pr records `report.issueClosure` whenever a pull request is
//   observed MERGED (its own `--merge` observation or a maintainer merging
//   later, observed on a re-run): the spec's source tracker item is closed
//   exactly once with a delivery-reference comment naming the merged PR.
//   The record is exactly `{ status, issueId, provider, prNumber, reason }`:
//   `closed`/`already_closed` carry `reason: null`; `skipped` carries the
//   exact reasons pinned below and never mutates the tracker; a missing
//   item or a failed close is recorded (`missing`/`failed`) without
//   rewriting the truth that the merge itself landed.
// - sdw-batch awaiting-merge reconciliation discharges the same closure
//   when resume observes MERGED, and records the exact `skipped` fallback
//   on the manifest item while the PR is still open.
// - Local/`null` source specs are a no-op. Legacy specs predating
//   `sourceIssue`/`sourceRepo` close through their persisted `id`.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
const { createScmProvider, ScmProvider } = require('../skills/sdw-spec/scripts/scm_provider_contract.cjs');
const queue = require('../skills/sdw-batch/scripts/batch_queue.cjs');

const SPEC_SLUG = '00109-close-delivered';
const PR_NUMBER = 42;
const PR_URL = 'https://github.com/fake-owner/fake-repo/pull/42';
const SOURCE_REPO = 'jpolvora/spec-driven-workflow';

// ---------------------------------------------------------------------------
// Provider contract: closeIssue
// ---------------------------------------------------------------------------

test('00109 AC1: GitHub closeIssue closes via gh issue close with repo and delivery-reference comment', async () => {
  const issued = [];
  const provider = createScmProvider('github', { executor: (cmd) => { issued.push(cmd); return ''; } });

  const result = await provider.closeIssue({
    issueId: 147,
    repo: SOURCE_REPO,
    comment: `Delivered by ${PR_URL}`
  });

  assert.strictEqual(result.closed, true);
  assert.strictEqual(result.dryRun, false);
  assert.strictEqual(String(result.issueId), '147');
  const closeCalls = issued.filter((cmd) => cmd.startsWith('gh issue close 147'));
  assert.strictEqual(closeCalls.length, 1, 'exactly one gh issue close is issued');
  assert.ok(closeCalls[0].includes(`--repo ${SOURCE_REPO}`), 'cross-repository items close in the owning repository');
  assert.ok(issued.join('\n').includes(PR_URL), 'the delivery-reference comment names the merged pull request');

  // Legacy shape: no repo recorded on the spec, so no --repo coordinate is invented.
  const legacyIssued = [];
  const legacy = createScmProvider('github', { executor: (cmd) => { legacyIssued.push(cmd); return ''; } });
  await legacy.closeIssue({ issueId: '97' });
  const legacyClose = legacyIssued.filter((cmd) => cmd.startsWith('gh issue close 97'));
  assert.strictEqual(legacyClose.length, 1);
  assert.ok(!legacyClose[0].includes('--repo'), 'no --repo flag without a persisted sourceRepo');
});

test('00109 AC1: GitHub closeIssue rejects invalid inputs without issuing commands and surfaces CLI failures', async () => {
  const issued = [];
  const provider = createScmProvider('github', { executor: (cmd) => { issued.push(cmd); return ''; } });

  await assert.rejects(() => provider.closeIssue({}), /issueId is required/, 'missing issueId is rejected');
  await assert.rejects(() => provider.closeIssue({ issueId: 'issue-147' }), /issueId must be numeric/, 'non-numeric issueId is rejected');
  await assert.rejects(
    () => provider.closeIssue({ issueId: 147, repo: 'notowner' }),
    /repo must be in owner\/repo form/,
    'a malformed repo coordinate is rejected by name'
  );
  await assert.rejects(
    () => provider.closeIssue({ issueId: 147, comment: '   ' }),
    /comment must be a non-empty string/,
    'a blank comment is rejected'
  );
  assert.deepStrictEqual(issued, [], 'invalid input never reaches the CLI');

  const failing = createScmProvider('github', {
    executor: () => { const err = new Error('Resource not accessible by integration'); err.stderr = 'Resource not accessible by integration'; throw err; }
  });
  await assert.rejects(
    () => failing.closeIssue({ issueId: 147 }),
    /GitHub closeIssue failed: Resource not accessible by integration/,
    'CLI failures are reported, not swallowed'
  );
});

test('00109 AC1: Azure DevOps closeIssue completes the work item, honours dry-run, and rejects invalid input', async () => {
  const issued = [];
  const provider = createScmProvider('ado', { executor: (cmd) => { issued.push(cmd); return ''; } });

  const result = await provider.closeIssue({ issueId: 512, comment: `Delivered by pull request #${PR_NUMBER}` });
  assert.strictEqual(result.closed, true);
  assert.strictEqual(result.dryRun, false);
  assert.strictEqual(String(result.issueId), '512');
  const joined = issued.join('\n');
  assert.ok(joined.includes('az boards work-item update'), 'the Azure CLI work-item update is issued');
  assert.ok(/--id 512\b/.test(joined), 'the update targets the delivered work item');
  assert.ok(joined.includes('--state Closed'), 'the work-item state transition is Closed');
  assert.ok(joined.includes(`pull request #${PR_NUMBER}`), 'the delivery-reference comment reaches the tracker');

  const dryProvider = createScmProvider('ado', { executor: () => { throw new Error('must not run'); } });
  const dryResult = await dryProvider.closeIssue({ issueId: 512, dryRun: true });
  assert.strictEqual(dryResult.closed, true);
  assert.strictEqual(dryResult.dryRun, true, 'dry-run returns the planned closure without invoking the CLI');

  const guarded = [];
  const guardedProvider = createScmProvider('ado', { executor: (cmd) => { guarded.push(cmd); return ''; } });
  await assert.rejects(() => guardedProvider.closeIssue({ issueId: 'AB-512' }), /issueId must be numeric/);
  assert.deepStrictEqual(guarded, [], 'invalid input never reaches the CLI');

  const failing = createScmProvider('ado', {
    executor: () => { const err = new Error('work item not found'); err.stderr = 'work item not found'; throw err; }
  });
  await assert.rejects(() => failing.closeIssue({ issueId: 512 }), /Azure DevOps closeIssue failed: work item not found/);

  const base = new ScmProvider({ executor: () => '' });
  await assert.rejects(() => base.closeIssue({ issueId: 512 }), /closeIssue must be implemented by provider\./);
});

test('00109 AC1: GitHub closeIssue dry-run never invokes the executor', async () => {
  const provider = createScmProvider('github', { executor: () => { throw new Error('must not run'); } });
  const result = await provider.closeIssue({ issueId: 147, repo: SOURCE_REPO, comment: `Delivered by ${PR_URL}`, dryRun: true });
  assert.strictEqual(result.closed, true);
  assert.strictEqual(result.dryRun, true);
  assert.strictEqual(String(result.issueId), '147');
});

// Round-1 regression (CR-001): the already-closed pre-check must inspect the
// repository that owns the issue, the same coordinate closeIssue receives.
test('00109 round1 CR-001: GitHub fetchWorkItem qualifies the view with --repo and keeps the legacy shape without one', async () => {
  const issued = [];
  const payload = JSON.stringify({
    number: 147,
    title: 'Retro RETRO-003',
    body: '',
    url: `https://github.com/${SOURCE_REPO}/issues/147`,
    state: 'OPEN',
    labels: []
  });
  const provider = createScmProvider('github', { executor: (cmd) => { issued.push(cmd); return payload; } });

  const item = await provider.fetchWorkItem('147', { repo: SOURCE_REPO });
  assert.strictEqual(item.state, 'open');
  assert.strictEqual(issued.length, 1);
  assert.ok(issued[0].startsWith('gh issue view 147'), 'the view targets the persisted issue id');
  assert.ok(issued[0].includes(`--repo ${SOURCE_REPO}`), 'the pre-check reads the owning repository, not the shipping cwd repo');

  issued.length = 0;
  await provider.fetchWorkItem('97');
  assert.strictEqual(issued.length, 1);
  assert.ok(!issued[0].includes('--repo'), 'legacy single-argument fetch invents no repository coordinate');
});

// Round-1 regression (CR-003): a repo coordinate carrying shell metacharacters
// must be rejected before any command is built, on both close and fetch.
test('00109 round1 CR-003: shell-metacharacter repo coordinates are rejected without issuing commands', async () => {
  const issued = [];
  const provider = createScmProvider('github', { executor: (cmd) => { issued.push(cmd); return ''; } });

  for (const repo of ['$(id)/b', 'owner/$(id)', 'owner/repo;id', 'owner name/repo', 'owner/repo/extra']) {
    await assert.rejects(
      () => provider.closeIssue({ issueId: 147, repo }),
      /repo must be in owner\/repo form/,
      `closeIssue rejects ${repo}`
    );
    await assert.rejects(
      () => provider.fetchWorkItem('147', { repo }),
      /repo must be in owner\/repo form/,
      `fetchWorkItem rejects ${repo}`
    );
  }
  assert.deepStrictEqual(issued, [], 'a rejected repository coordinate never reaches the CLI');

  const valid = createScmProvider('github', {
    executor: (cmd) => (cmd.startsWith('gh issue view')
      ? JSON.stringify({ number: 147, title: 't', body: '', url: 'https://github.com/my-org/my.repo_1/issues/147', state: 'OPEN', labels: [] })
      : '')
  });
  const fetched = await valid.fetchWorkItem('147', { repo: 'my-org/my.repo_1' });
  assert.strictEqual(fetched.state, 'open', 'dots, hyphens, and underscores remain valid repository coordinates');
  const closed = await valid.closeIssue({ issueId: 147, repo: 'my-org/my.repo_1' });
  assert.strictEqual(closed.closed, true);
});

// ---------------------------------------------------------------------------
// sdw-ship-pr reconciliation on observed MERGED
// ---------------------------------------------------------------------------

function writeShipSpec(tmpDir, { id = '147', source = 'github', sourceIssue = '147', sourceRepo = SOURCE_REPO } = {}) {
  const specsDir = path.join(tmpDir, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const lines = [
    '---',
    `id: ${id === null ? 'null' : JSON.stringify(String(id))}`,
    `slug: ${SPEC_SLUG}`,
    'title: "close delivered issues on integration merge"',
    `source: ${source}`
  ];
  if (sourceIssue !== null) lines.push(`sourceIssue: ${sourceIssue}`);
  if (sourceRepo !== null) lines.push(`sourceRepo: ${sourceRepo}`);
  lines.push('status: draft', '---', '', `# Specification — ${SPEC_SLUG}`, '');
  fs.writeFileSync(path.join(specsDir, `${SPEC_SLUG}.md`), lines.join('\n'), 'utf8');
}

function cliError(message) {
  const err = new Error(message);
  err.stderr = message;
  return err;
}

function setupShipWorkspace(options = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-close-delivered-'));
  fs.mkdirSync(path.join(tmpDir, '.sdw', 'state'), { recursive: true });
  const config = {
    scmProvider: 'github',
    baseBranch: 'develop',
    pushDelivery: false,
    scmCodeReviewEnabled: true,
    requiredBuild: false,
    runAllTests: false,
    securityChecksEnabled: false,
    ...(options.branching ? { branching: options.branching } : {})
  };
  fs.writeFileSync(path.join(tmpDir, '.sdw', 'config.json'), JSON.stringify(config, null, 2), 'utf8');
  writeShipSpec(tmpDir, options.spec || {});

  const calls = [];
  let closeAttempts = 0;
  let issueState = options.issueState || 'OPEN';
  const notFound = `GraphQL: Could not resolve to an issue or pull request with the number ${options.issueNumber || 147}.`;

  const fakeExecutor = (cmd) => {
    calls.push(cmd);
    if (cmd.includes('--input')) {
      const match = cmd.match(/--input\s+"([^"]+)"/);
      if (match && fs.existsSync(match[1])) {
        const payload = fs.readFileSync(match[1], 'utf8');
        if (payload.includes('reviewThreads')) {
          return JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes: [] } } } } });
        }
      }
      return '{}';
    }
    if (cmd.startsWith('gh issue close')) {
      closeAttempts += 1;
      if (options.missingIssue) throw cliError(notFound);
      if (closeAttempts <= (options.failCloseTimes || 0)) throw cliError('temporary failure closing issue (503)');
      issueState = 'CLOSED';
      return '';
    }
    if (cmd.startsWith('gh issue view')) {
      if (options.missingIssue) throw cliError(notFound);
      if (options.repoAwareIssueView) {
        const repoMatch = cmd.match(/--repo\s+(\S+)/);
        if (!repoMatch || repoMatch[1] !== SOURCE_REPO) throw cliError(notFound);
      }
      if (cmd.includes('--jq')) return issueState;
      const numMatch = cmd.match(/gh issue view\s+(\d+)/);
      return JSON.stringify({
        number: numMatch ? Number(numMatch[1]) : 147,
        title: 'Retro RETRO-003',
        body: '',
        url: `https://github.com/${SOURCE_REPO}/issues/${numMatch ? numMatch[1] : 147}`,
        state: options.repoIssueState || issueState,
        labels: []
      });
    }
    if (cmd.startsWith('az boards work-item show')) {
      return JSON.stringify({
        id: 512,
        fields: {
          'System.Title': 'ADO delivered item',
          'System.State': options.adoIssueState || 'Active',
          'System.TeamProject': 'Platform'
        },
        _links: { html: { href: 'https://dev.azure.com/contoso/Platform/_workitems/edit/512' } },
        url: 'https://dev.azure.com/contoso/Platform/_apis/wit/workItems/512'
      });
    }
    if (cmd.startsWith('az boards work-item update')) return '';
    if (cmd.includes('gh pr view') && cmd.includes('--json state')) return options.prState || 'MERGED';
    if (cmd.includes('gh pr view') && cmd.includes('body')) return JSON.stringify({ body: '' });
    if (cmd.includes('gh pr view')) {
      return JSON.stringify({ number: PR_NUMBER, state: options.prState || 'MERGED', url: PR_URL });
    }
    if (cmd.includes('pr checks')) return JSON.stringify([{ name: 'ci/build', state: 'pass', bucket: 'pass' }]);
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    if (cmd.includes('gh pr list')) {
      return JSON.stringify([{
        number: PR_NUMBER,
        url: PR_URL,
        headRefName: `feature/${SPEC_SLUG}`,
        baseRefName: 'develop'
      }]);
    }
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh pr merge')) {
      if (options.mergeFailure) throw cliError(options.mergeFailure);
      return '';
    }
    return '';
  };

  return {
    tmpDir,
    config,
    calls,
    fakeExecutor,
    closeCalls: () => calls.filter((cmd) => cmd.startsWith('gh issue close')),
    azCloseCalls: () => calls.filter((cmd) => cmd.startsWith('az boards work-item update')),
    runShip: (extra = {}) => sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      spec: SPEC_SLUG,
      head: `feature/${SPEC_SLUG}`,
      base: 'develop',
      maxIterations: 1,
      pollIntervalMs: 0,
      merge: true,
      ...extra
    }, fakeExecutor)
  };
}

function cleanupShip(ws) {
  fs.rmSync(ws.tmpDir, { recursive: true, force: true });
}

test('00109 AC1: a PR observed MERGED on the integration branch closes the source issue once with a delivery reference', async () => {
  const ws = setupShipWorkspace();
  try {
    const report = await ws.runShip();

    assert.strictEqual(report.merge.ok, true, 'premise: the integration-branch merge is observed');
    assert.strictEqual(report.success, true);
    assert.strictEqual(report.shipStatus, 'delivered');
    assert.strictEqual(ws.closeCalls().length, 1, 'the source issue is closed exactly once');
    assert.ok(ws.closeCalls()[0].includes('147'), 'the close targets the persisted sourceIssue');
    assert.ok(ws.closeCalls()[0].includes(`--repo ${SOURCE_REPO}`), 'the close targets the owning repository');
    assert.ok(ws.calls.join('\n').includes(PR_URL), 'a delivery-reference comment names the merged pull request');
    assert.deepStrictEqual(report.issueClosure, {
      status: 'closed',
      issueId: '147',
      provider: 'github',
      prNumber: PR_NUMBER,
      reason: null
    });
  } finally {
    cleanupShip(ws);
  }
});

test('00109 AC1: a merge that is accepted but not observed MERGED never closes the issue', async () => {
  const ws = setupShipWorkspace({ prState: 'OPEN' });
  try {
    const report = await ws.runShip();

    assert.strictEqual(report.merge.status, 'awaiting_merge', 'premise: MERGED was not observed');
    assert.deepStrictEqual(ws.closeCalls(), [], 'no tracker mutation before the merge is observed');
    assert.deepStrictEqual(report.issueClosure, {
      status: 'skipped',
      issueId: '147',
      provider: 'github',
      prNumber: PR_NUMBER,
      reason: 'pull request not observed as MERGED'
    }, 'the exact fallback records why the still-open source issue was left alone');
  } finally {
    cleanupShip(ws);
  }
});

test('00109 AC1: a maintainer merge observed on a later ship run (sync path) closes the source issue', async () => {
  const ws = setupShipWorkspace({
    branching: {
      strategy: 'gitflow',
      workBranch: 'develop',
      integrationBranch: 'develop',
      syncWorkBranchAfterMerge: true,
      pushSyncedWorkBranch: false
    }
  });
  try {
    // No merge:true — this run did not issue the merge; it only observes it.
    const report = await ws.runShip({ merge: undefined });

    assert.strictEqual(report.success, true);
    assert.strictEqual(ws.closeCalls().length, 1, 'a later-observed merge still discharges the closure');
    assert.deepStrictEqual(report.issueClosure, {
      status: 'closed',
      issueId: '147',
      provider: 'github',
      prNumber: PR_NUMBER,
      reason: null
    });
  } finally {
    cleanupShip(ws);
  }
});

// Round-2 regression: the later-observed merge observer must not be gated
// on post-merge branch sync. With sync disabled and no --merge requested,
// a reused PR observed MERGED on a later run still closes the source issue.
test('00109 round2: later-observed merge closes the source issue when branch sync is disabled (reused PR, no merge requested)', async () => {
  const ws = setupShipWorkspace({
    branching: {
      strategy: 'gitflow',
      workBranch: 'develop',
      integrationBranch: 'develop',
      syncWorkBranchAfterMerge: false,
      pushSyncedWorkBranch: false
    }
  });
  try {
    const report = await ws.runShip({ merge: undefined });

    assert.strictEqual(report.success, true);
    assert.strictEqual(report.pullRequest.reused, true, 'premise: the existing pull request is reused');
    assert.strictEqual(String(report.pullRequest.number), String(PR_NUMBER));
    assert.strictEqual(report.branchingSync, null, 'branch sync stays off; only the closure observation is independent of it');
    assert.strictEqual(ws.closeCalls().length, 1, 'a later-observed merge still discharges the closure without sync');
    assert.deepStrictEqual(report.issueClosure, {
      status: 'closed',
      issueId: '147',
      provider: 'github',
      prNumber: PR_NUMBER,
      reason: null
    });
  } finally {
    cleanupShip(ws);
  }
});

test('00109 round2: with sync disabled and no merge requested, a still-open PR never closes the source issue', async () => {
  const ws = setupShipWorkspace({
    prState: 'OPEN',
    branching: {
      strategy: 'gitflow',
      workBranch: 'develop',
      integrationBranch: 'develop',
      syncWorkBranchAfterMerge: false,
      pushSyncedWorkBranch: false
    }
  });
  try {
    const report = await ws.runShip({ merge: undefined });

    assert.deepStrictEqual(ws.closeCalls(), [], 'the widened observer still fires closure only on observed MERGED');
    assert.deepStrictEqual(report.issueClosure, {
      status: 'skipped',
      issueId: '147',
      provider: 'github',
      prNumber: PR_NUMBER,
      reason: 'pull request not observed as MERGED'
    });
  } finally {
    cleanupShip(ws);
  }
});

test('00109 round2: dry-run with sync disabled and no merge requested records the dry-run skip and closes nothing', async () => {
  const ws = setupShipWorkspace({
    branching: {
      strategy: 'gitflow',
      workBranch: 'develop',
      integrationBranch: 'develop',
      syncWorkBranchAfterMerge: false,
      pushSyncedWorkBranch: false
    }
  });
  try {
    const report = await ws.runShip({ merge: undefined, dryRun: true });

    assert.strictEqual(report.success, true);
    assert.deepStrictEqual(ws.closeCalls(), [], 'dry-run performs no remote mutation');
    assert.strictEqual(report.issueClosure.status, 'skipped');
    assert.strictEqual(report.issueClosure.issueId, '147');
    assert.strictEqual(report.issueClosure.provider, 'github');
    assert.strictEqual(report.issueClosure.reason, 'dry-run');
  } finally {
    cleanupShip(ws);
  }
});

test('00109 AC1: a local specification is a no-op closure with the exact skipped record', async () => {
  const ws = setupShipWorkspace({ spec: { id: null, source: 'local', sourceIssue: null, sourceRepo: null } });
  try {
    const report = await ws.runShip();

    assert.strictEqual(report.merge.ok, true, 'premise: the merge landed');
    assert.strictEqual(report.success, true, 'local specs still deliver');
    assert.deepStrictEqual(ws.closeCalls(), [], 'no tracker item exists to close');
    assert.deepStrictEqual(report.issueClosure, {
      status: 'skipped',
      issueId: null,
      provider: null,
      prNumber: PR_NUMBER,
      reason: 'specification has no tracker-backed source issue'
    });
  } finally {
    cleanupShip(ws);
  }
});

test('00109 AC1: dry-run never closes the issue and records the exact dry-run skip', async () => {
  const ws = setupShipWorkspace();
  try {
    const report = await ws.runShip({ dryRun: true });

    assert.strictEqual(report.success, true);
    assert.deepStrictEqual(ws.closeCalls(), [], 'dry-run performs no remote mutation');
    assert.strictEqual(report.issueClosure.status, 'skipped');
    assert.strictEqual(report.issueClosure.issueId, '147');
    assert.strictEqual(report.issueClosure.provider, 'github');
    assert.strictEqual(report.issueClosure.reason, 'dry-run');
  } finally {
    cleanupShip(ws);
  }
});

test('00109 AC1: an already-closed source issue is recorded without a duplicate close mutation', async () => {
  const ws = setupShipWorkspace({ issueState: 'CLOSED' });
  try {
    const report = await ws.runShip();

    assert.strictEqual(report.success, true, 'an already-closed item does not fail a landed delivery');
    assert.deepStrictEqual(ws.closeCalls(), [], 'no duplicate close (and no duplicate comment) is issued');
    assert.deepStrictEqual(report.issueClosure, {
      status: 'already_closed',
      issueId: '147',
      provider: 'github',
      prNumber: PR_NUMBER,
      reason: null
    });
  } finally {
    cleanupShip(ws);
  }
});

test('00109 AC1: a missing source issue is discoverable in the record without rewriting the landed merge', async () => {
  const ws = setupShipWorkspace({ missingIssue: true });
  try {
    const report = await ws.runShip();

    assert.strictEqual(report.merge.ok, true, 'premise: the merge landed; the tracker item is gone');
    assert.strictEqual(report.success, true, 'the landed merge stays delivered');
    assert.strictEqual(report.shipStatus, 'delivered');
    assert.strictEqual(report.issueClosure.status, 'missing');
    assert.strictEqual(report.issueClosure.issueId, '147');
    assert.strictEqual(report.issueClosure.provider, 'github');
    assert.strictEqual(report.issueClosure.prNumber, PR_NUMBER);
    assert.match(report.issueClosure.reason, /Could not resolve|not found/i, 'the record names the missing item instead of hiding it');
  } finally {
    cleanupShip(ws);
  }
});

test('00109 AC1: a failed close after completion is recorded as failed, and the next run retries to closed', async () => {
  const ws = setupShipWorkspace({ failCloseTimes: 1 });
  try {
    const first = await ws.runShip();
    assert.strictEqual(first.merge.ok, true, 'premise: the merge landed before the closure failed');
    assert.strictEqual(first.success, true, 'a post-merge closure failure does not rewrite the delivery');
    assert.strictEqual(first.issueClosure.status, 'failed');
    assert.strictEqual(first.issueClosure.issueId, '147');
    assert.match(first.issueClosure.reason, /temporary failure closing issue/, 'the failure is recorded for the retry, with its distinct error');

    const second = await ws.runShip();
    assert.strictEqual(second.issueClosure.status, 'closed', 'the still-open issue is retried on the next run');
    assert.strictEqual(ws.closeCalls().length, 2, 'one failed attempt and one successful retry, never more');
  } finally {
    cleanupShip(ws);
  }
});

test('00109 AC1: a repeated ship run after a successful close issues no second close', async () => {
  const ws = setupShipWorkspace();
  try {
    const first = await ws.runShip();
    assert.strictEqual(first.issueClosure.status, 'closed');

    const second = await ws.runShip();
    assert.strictEqual(second.issueClosure.status, 'already_closed', 'the second observation sees the closed state');
    assert.strictEqual(ws.closeCalls().length, 1, 'repeated attempts do not duplicate the close or its comment');
  } finally {
    cleanupShip(ws);
  }
});

test('00109 AC1: a legacy spec predating sourceIssue/sourceRepo closes through its persisted id', async () => {
  const ws = setupShipWorkspace({
    spec: { id: '97', source: 'github', sourceIssue: null, sourceRepo: null },
    issueNumber: 97
  });
  try {
    const report = await ws.runShip();

    assert.strictEqual(report.success, true);
    assert.strictEqual(ws.closeCalls().length, 1);
    assert.ok(ws.closeCalls()[0].startsWith('gh issue close 97'), 'the legacy id is the close target');
    assert.ok(!ws.closeCalls()[0].includes('--repo'), 'no repository coordinate is invented for a legacy record');
    assert.deepStrictEqual(report.issueClosure, {
      status: 'closed',
      issueId: '97',
      provider: 'github',
      prNumber: PR_NUMBER,
      reason: null
    });
  } finally {
    cleanupShip(ws);
  }
});

// Round-1 regression (CR-001): the pre-check must read the owning repository.
// The fake view resolves only with `--repo SOURCE_REPO`; without the coordinate
// it throws the same "Could not resolve" a missing current-repo issue produces.
test('00109 round1 CR-001: cross-repository pre-check reads the owning repo and still closes the open source issue', async () => {
  const ws = setupShipWorkspace({ repoAwareIssueView: true });
  try {
    const report = await ws.runShip();

    assert.strictEqual(report.success, true);
    const viewCalls = ws.calls.filter((cmd) => cmd.startsWith('gh issue view 147'));
    assert.ok(viewCalls.length >= 1, 'the already-closed pre-check ran');
    assert.ok(viewCalls.some((cmd) => cmd.includes(`--repo ${SOURCE_REPO}`)), 'the pre-check qualifies the owning repository');
    assert.deepStrictEqual(report.issueClosure, {
      status: 'closed',
      issueId: '147',
      provider: 'github',
      prNumber: PR_NUMBER,
      reason: null
    }, 'an open issue in the owning repo is closed, not recorded missing from the shipping repo');
    assert.strictEqual(ws.closeCalls().length, 1);
    assert.ok(ws.closeCalls()[0].includes(`--repo ${SOURCE_REPO}`));
  } finally {
    cleanupShip(ws);
  }
});

test('00109 round1 CR-001: a closed issue in the owning repo is already_closed even when the shipping repo issue is open', async () => {
  const ws = setupShipWorkspace({ repoAwareIssueView: true, repoIssueState: 'CLOSED' });
  try {
    const report = await ws.runShip();

    assert.strictEqual(report.success, true);
    assert.deepStrictEqual(report.issueClosure, {
      status: 'already_closed',
      issueId: '147',
      provider: 'github',
      prNumber: PR_NUMBER,
      reason: null
    });
    assert.deepStrictEqual(ws.closeCalls(), [], 'no duplicate close is issued against either repository');
  } finally {
    cleanupShip(ws);
  }
});

// Round-1 regression (CR-002): the closure targets the spec's tracker, not the
// workspace SCM provider. The PR lane stays GitHub (config); the source item
// is Azure DevOps (spec frontmatter), so only the `az` work-item update may run.
test('00109 round1 CR-002: an azure-devops source issue closes through ADO in a github workspace', async () => {
  const ws = setupShipWorkspace({
    spec: { id: '512', source: 'azure-devops', sourceIssue: '512', sourceRepo: null }
  });
  try {
    const report = await ws.runShip();

    assert.strictEqual(report.merge.ok, true, 'premise: the integration-branch merge is observed');
    assert.deepStrictEqual(report.issueClosure, {
      status: 'closed',
      issueId: '512',
      provider: 'ado',
      prNumber: PR_NUMBER,
      reason: null
    }, 'the record names the spec tracker provider, not the configured SCM provider');
    assert.strictEqual(ws.azCloseCalls().length, 1, 'the Azure work item is completed exactly once');
    assert.ok(ws.azCloseCalls()[0].includes('--id 512'));
    assert.ok(ws.azCloseCalls()[0].includes('--state Closed'));
    assert.deepStrictEqual(ws.closeCalls(), [], 'no gh issue close is issued against the shipping repository');
  } finally {
    cleanupShip(ws);
  }
});

// ---------------------------------------------------------------------------
// sdw-batch awaiting-merge reconciliation (named consumer in the spec)
// ---------------------------------------------------------------------------

const BATCH_PR = 122;
const BATCH_GH_STUB = [
  '#!/usr/bin/env node',
  "'use strict';",
  'const fs = require("fs");',
  'const args = process.argv.slice(2);',
  'if (process.env.SDW_STUB_GH_LOG) fs.appendFileSync(process.env.SDW_STUB_GH_LOG, args.join(" ") + "\\n");',
  'if (process.env.SDW_STUB_GH_FAIL) process.exit(1);',
  "if (args[0] === 'pr' && args[1] === 'view') {",
  '  const numArg = args.find(a => /^\\d+$/.test(a));',
  "  const state = process.env.SDW_STUB_GH_STATE || 'OPEN';",
  '  const number = numArg ? Number(numArg) : 122;',
  "  console.log(JSON.stringify({ number, state, mergedAt: state === 'MERGED' ? '2026-12-12T00:00:00Z' : null, url: 'https://github.com/fake-owner/fake-repo/pull/' + number }));",
  '  process.exit(0);',
  '}',
  "if (args[0] === 'issue' && args[1] === 'view') {",
  '  const numArg = args.find(a => /^\\d+$/.test(a));',
  "  console.log(JSON.stringify({ number: numArg ? Number(numArg) : 147, state: process.env.SDW_STUB_GH_ISSUE_STATE || 'OPEN', title: 'Retro RETRO-003', body: '', labels: [] }));",
  '  process.exit(0);',
  '}',
  "if (args[0] === 'issue' && args[1] === 'close') process.exit(0);",
  'process.exit(1);',
  ''
].join('\n');

function writeBatchSpec(root, name, slug, frontmatterLines) {
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const file = path.join(specsDir, name);
  fs.writeFileSync(file, `---\n${frontmatterLines.join('\n')}\n---\n# ${slug}\n\n## Acceptance Criteria\n\n- AC1: The system shall exist.\n`, 'utf8');
  return file;
}

function setupBatchProject() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-close-'));
  const alpha = writeBatchSpec(root, '00001-alpha.md', '00001-alpha', [
    'id: "147"',
    'slug: 00001-alpha',
    'title: "alpha"',
    'source: github',
    'sourceIssue: 147',
    `sourceRepo: ${SOURCE_REPO}`
  ]);
  const beta = writeBatchSpec(root, '00002-beta.md', '00002-beta', [
    'id: null',
    'slug: 00002-beta',
    'title: "beta"',
    'source: local'
  ]);
  fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    automation: { autoShip: true, autoMerge: true },
    branching: {
      workBranch: 'develop',
      integrationBranch: 'develop',
      syncWorkBranchAfterMerge: true,
      featurePrefix: 'feature/'
    },
    scmProvider: 'github'
  }, null, 2), 'utf8');
  return { root, specs: [alpha, beta] };
}

function writeBatchRunState(root, runId, extra = {}) {
  const stateDir = path.join(root, '.sdw', 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  const issueLink = {
    id: '147',
    provider: 'github',
    keyword: `Closes ${SOURCE_REPO}#147`,
    present: true,
    sourceRepo: SOURCE_REPO,
    sourceIssue: '147'
  };
  const state = {
    runId,
    status: 'completed',
    specSlug: '00001-alpha',
    deliveryCommit: 'commit-1',
    branch: 'feature/00001-alpha',
    shipStatus: 'awaiting_merge',
    pullRequest: {
      number: BATCH_PR,
      url: `https://github.com/fake-owner/fake-repo/pull/${BATCH_PR}`,
      state: 'OPEN',
      merged: false,
      head: 'feature/00001-alpha',
      base: 'develop'
    },
    merge: { requested: true, attempted: true, ok: false, reason: 'merge refused: checks pending', error: 'merge refused: checks pending' },
    issueLink,
    ...extra
  };
  fs.writeFileSync(path.join(stateDir, `${runId}.state.json`), JSON.stringify(state, null, 2), 'utf8');
  return state;
}

function setupAwaitingBatch(root, specs) {
  const config = queue.loadConfig(root);
  const manifest = queue.createManifest({ specs, options: { batchId: 'batch-close-147' }, config });
  const item = manifest.queue[0];
  item.status = 'awaiting_merge';
  item.runId = 'run-pr-122';
  item.deliveryCommit = 'commit-1';
  item.branch = 'feature/00001-alpha';
  item.pullRequest = { number: BATCH_PR, state: 'OPEN', url: `https://github.com/fake-owner/fake-repo/pull/${BATCH_PR}` };
  item.prNumber = BATCH_PR;
  item.prState = 'OPEN';
  manifest.status = 'paused';
  queue.saveManifest(config, manifest);
  return { config, manifest };
}

function withBatchGhStub(root, state, fn) {
  const binDir = path.join(root, '.stub-bin');
  fs.mkdirSync(binDir, { recursive: true });
  const stubFile = path.join(binDir, 'gh');
  fs.writeFileSync(stubFile, BATCH_GH_STUB, { mode: 0o755 });
  fs.chmodSync(stubFile, 0o755);
  const logFile = path.join(root, 'gh-calls.log');
  const previousPath = process.env.PATH;
  const previousState = process.env.SDW_STUB_GH_STATE;
  const previousLog = process.env.SDW_STUB_GH_LOG;
  process.env.PATH = binDir + path.delimiter + (previousPath || '');
  process.env.SDW_STUB_GH_STATE = state;
  process.env.SDW_STUB_GH_LOG = logFile;
  try {
    const result = fn();
    const log = fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8') : '';
    return { result, log };
  } finally {
    if (previousPath === undefined) delete process.env.PATH; else process.env.PATH = previousPath;
    if (previousState === undefined) delete process.env.SDW_STUB_GH_STATE; else process.env.SDW_STUB_GH_STATE = previousState;
    if (previousLog === undefined) delete process.env.SDW_STUB_GH_LOG; else process.env.SDW_STUB_GH_LOG = previousLog;
  }
}

function captureBatch(fn) {
  const chunks = [];
  const originals = { log: console.log, warn: console.warn, error: console.error };
  console.log = (...args) => chunks.push(args.join(' '));
  console.warn = (...args) => chunks.push(args.join(' '));
  console.error = (...args) => chunks.push(args.join(' '));
  try {
    return { result: fn(), output: chunks.join('\n') };
  } finally {
    console.log = originals.log;
    console.warn = originals.warn;
    console.error = originals.error;
  }
}

test('00109 AC1: batch resume observing MERGED closes the source issue and records the closure on the item', () => {
  const { root, specs } = setupBatchProject();
  try {
    const { config, manifest } = setupAwaitingBatch(root, specs);
    writeBatchRunState(root, 'run-pr-122');
    const calls = [];
    const { result, log } = withBatchGhStub(root, 'MERGED', () => captureBatch(() => queue.resumeBatch(manifest.batchId, {
      root,
      noSync: true,
      autoMerge: true,
      _invoke: (args) => {
        calls.push(args);
        writeBatchRunState(root, args.runId, {
          specSlug: '00002-beta',
          issueLink: { id: null, provider: 'local', keyword: null, present: false },
          pullRequest: { number: 123, state: 'MERGED', merged: true, url: 'https://github.com/fake-owner/fake-repo/pull/123' }
        });
        return 0;
      }
    })).result);

    assert.strictEqual(result, 0);
    const after = queue.loadManifest(config, manifest.batchId);
    assert.strictEqual(after.queue[0].status, 'completed', 'premise: MERGED clears the awaiting item');
    assert.deepStrictEqual(after.queue[0].issueClosure, {
      status: 'closed',
      issueId: '147',
      provider: 'github',
      prNumber: BATCH_PR,
      reason: null
    });
    const closeLines = log.split('\n').filter((line) => line.startsWith('issue close 147'));
    assert.strictEqual(closeLines.length, 1, 'the batch reconciliation closes the source issue exactly once');
    assert.ok(log.includes(`${BATCH_PR}`), 'the delivery reference names the merged pull request');
    assert.strictEqual(calls.length, 1, 'only the next spec is delegated after the closure');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00109 AC1: batch resume while the PR is still open records the exact skipped closure and closes nothing', () => {
  const { root, specs } = setupBatchProject();
  try {
    const { config, manifest } = setupAwaitingBatch(root, specs);
    writeBatchRunState(root, 'run-pr-122');
    const calls = [];
    const { result, log } = withBatchGhStub(root, 'OPEN', () => captureBatch(() => queue.resumeBatch(manifest.batchId, {
      root,
      noSync: true,
      autoMerge: true,
      _invoke: (args) => { calls.push(args); return 0; }
    })).result);

    assert.strictEqual(result, 1, 'the queue stays paused while the PR is open');
    const after = queue.loadManifest(config, manifest.batchId);
    assert.strictEqual(after.queue[0].status, 'awaiting_merge');
    assert.deepStrictEqual(after.queue[0].issueClosure, {
      status: 'skipped',
      issueId: '147',
      provider: 'github',
      prNumber: BATCH_PR,
      reason: 'pull request not observed as MERGED'
    }, 'the exact fallback keeps the still-open source issue discoverable on the item');
    assert.ok(!log.split('\n').some((line) => line.startsWith('issue close')), 'no tracker mutation while the PR is open');
    assert.strictEqual(calls.length, 0, 'the next spec is not delegated');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// Round-1 regression (CR-002, batch sibling): batch reconciliation must close
// through the spec's tracker provider even when config.scmProvider differs.
// The stubs log argv and answer the ADO view/update only; a GitHub close would
// be visible in the log and leave the ADO item untouched.
test('00109 round1 CR-002: batch closure targets the spec azure-devops tracker in a github workspace', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-close-ado-'));
  const binDir = path.join(root, '.stub-bin');
  fs.mkdirSync(binDir, { recursive: true });
  const azStub = [
    '#!/usr/bin/env node',
    "'use strict';",
    'const fs = require("fs");',
    'const args = process.argv.slice(2);',
    'if (process.env.SDW_STUB_AZ_LOG) fs.appendFileSync(process.env.SDW_STUB_AZ_LOG, "az " + args.join(" ") + "\\n");',
    "if (args[0] === 'boards' && args[1] === 'work-item' && args[2] === 'show') {",
    '  console.log(JSON.stringify({ id: 512, fields: { "System.State": "Active" } }));',
    '  process.exit(0);',
    '}',
    "if (args[0] === 'boards' && args[1] === 'work-item' && args[2] === 'update') process.exit(0);",
    'process.exit(1);',
    ''
  ].join('\n');
  const ghStub = [
    '#!/usr/bin/env node',
    "'use strict';",
    'const fs = require("fs");',
    'const args = process.argv.slice(2);',
    'if (process.env.SDW_STUB_AZ_LOG) fs.appendFileSync(process.env.SDW_STUB_AZ_LOG, "gh " + args.join(" ") + "\\n");',
    "if (args[0] === 'issue' && args[1] === 'view') { console.log(JSON.stringify({ number: 512, state: 'OPEN' })); process.exit(0); }",
    'process.exit(0);',
    ''
  ].join('\n');
  for (const [name, body] of [['az', azStub], ['gh', ghStub]]) {
    const stubFile = path.join(binDir, name);
    fs.writeFileSync(stubFile, body, { mode: 0o755 });
    fs.chmodSync(stubFile, 0o755);
  }
  const logFile = path.join(root, 'scm-calls.log');
  const previousPath = process.env.PATH;
  const previousLog = process.env.SDW_STUB_AZ_LOG;
  process.env.PATH = binDir + path.delimiter + (previousPath || '');
  process.env.SDW_STUB_AZ_LOG = logFile;
  try {
    const record = queue.reconcileBatchIssueClosure({
      config: { root, scmProvider: 'github' },
      item: {},
      state: { issueLink: { id: '512', provider: 'azure-devops', sourceIssue: '512' } },
      merged: true,
      prNumber: BATCH_PR,
      prUrl: `https://github.com/fake-owner/fake-repo/pull/${BATCH_PR}`
    });
    const log = fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8') : '';

    assert.deepStrictEqual(record, {
      status: 'closed',
      issueId: '512',
      provider: 'ado',
      prNumber: BATCH_PR,
      reason: null
    });
    assert.ok(log.includes('az boards work-item update --id 512'), 'the batch closure completes the ADO work item');
    assert.ok(!log.includes('gh issue close'), 'the batch closure never closes a GitHub issue for an ADO source');
  } finally {
    if (previousPath === undefined) delete process.env.PATH; else process.env.PATH = previousPath;
    if (previousLog === undefined) delete process.env.SDW_STUB_AZ_LOG; else process.env.SDW_STUB_AZ_LOG = previousLog;
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Round-2 regressions: later-observed merges under disabled gates
// ---------------------------------------------------------------------------

const LOCAL_ISSUE_LINK = { id: null, provider: 'local', keyword: null, present: false };

function batchCloseLines(log) {
  return log.split('\n').filter((line) => line.startsWith('issue close 147'));
}

// A repository whose work branch (develop) has diverged from the integration
// branch (main), so the batch work-branch sync fails by ancestry.
function initDivergentBatchRepo(root) {
  const git = (...args) => {
    const r = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${r.stderr || r.stdout}`);
    return String(r.stdout || '').trim();
  };
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 'batch-close@example.invalid');
  git('config', 'user.name', 'Batch Close');
  git('config', 'commit.gpgsign', 'false');
  fs.writeFileSync(path.join(root, 'base.txt'), 'base\n', 'utf8');
  git('add', 'base.txt', '.sdw/specs', '.sdw/config.json');
  git('commit', '-q', '-m', 'base');
  git('branch', 'develop');
  git('checkout', '-q', 'develop');
  fs.writeFileSync(path.join(root, 'develop-only.txt'), 'develop\n', 'utf8');
  git('add', 'develop-only.txt');
  git('commit', '-q', '-m', 'develop only');
  git('checkout', '-q', 'main');
  fs.writeFileSync(path.join(root, 'main-only.txt'), 'main\n', 'utf8');
  git('add', 'main-only.txt');
  git('commit', '-q', '-m', 'main only');
}

const DIVERGENT_SYNC_STATE = {
  status: 'skipped',
  reason: 'pull request not observed as MERGED',
  workBranch: 'develop',
  integrationBranch: 'main'
};

test('00109 round2: batch awaiting_merge with autoMerge disabled closes the source issue when recon observed MERGED', () => {
  const { root, specs } = setupBatchProject();
  try {
    const { config, manifest } = setupAwaitingBatch(root, specs);
    writeBatchRunState(root, 'run-pr-122');
    const calls = [];
    const { result, log } = withBatchGhStub(root, 'MERGED', () => captureBatch(() => queue.resumeBatch(manifest.batchId, {
      root,
      noSync: true,
      autoMerge: false,
      _invoke: (args) => {
        calls.push(args);
        writeBatchRunState(root, args.runId, {
          specSlug: '00002-beta',
          issueLink: LOCAL_ISSUE_LINK,
          pullRequest: { number: 123, state: 'MERGED', merged: true, url: 'https://github.com/fake-owner/fake-repo/pull/123' }
        });
        return 0;
      }
    })).result);

    assert.strictEqual(result, 0, 'autoMerge disabled still advances on completion');
    const after = queue.loadManifest(config, manifest.batchId);
    assert.strictEqual(after.queue[0].status, 'completed');
    assert.deepStrictEqual(after.queue[0].issueClosure, {
      status: 'closed',
      issueId: '147',
      provider: 'github',
      prNumber: BATCH_PR,
      reason: null
    }, 'the observed MERGED discharges the closure even though autoMerge is off');
    assert.strictEqual(batchCloseLines(log).length, 1, 'the source issue is closed exactly once');
    assert.strictEqual(calls.length, 1, 'only the next spec is delegated');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00109 round2: batch awaiting_merge with autoMerge disabled records the exact skipped closure while the PR is open', () => {
  const { root, specs } = setupBatchProject();
  try {
    const { config, manifest } = setupAwaitingBatch(root, specs);
    writeBatchRunState(root, 'run-pr-122');
    const calls = [];
    const { result, log } = withBatchGhStub(root, 'OPEN', () => captureBatch(() => queue.resumeBatch(manifest.batchId, {
      root,
      noSync: true,
      autoMerge: false,
      _invoke: (args) => {
        calls.push(args);
        writeBatchRunState(root, args.runId, {
          specSlug: '00002-beta',
          issueLink: LOCAL_ISSUE_LINK,
          pullRequest: { number: 123, state: 'OPEN', merged: false, url: 'https://github.com/fake-owner/fake-repo/pull/123' }
        });
        return 0;
      }
    })).result);

    assert.strictEqual(result, 0, 'autoMerge disabled advances without waiting for the merge');
    const after = queue.loadManifest(config, manifest.batchId);
    assert.strictEqual(after.queue[0].status, 'completed');
    assert.deepStrictEqual(after.queue[0].issueClosure, {
      status: 'skipped',
      issueId: '147',
      provider: 'github',
      prNumber: BATCH_PR,
      reason: 'pull request not observed as MERGED'
    });
    assert.strictEqual(batchCloseLines(log).length, 0, 'no tracker mutation while the PR is open');
    assert.strictEqual(calls.length, 1, 'only the next spec is delegated');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

function runFreshAlphaBatch(root, specs, { autoMerge, prState, mergedFlag, mergeOk }) {
  const calls = [];
  return withBatchGhStub(root, prState, () => captureBatch(() => queue.runBatch([specs[0]], {
    root,
    noSync: true,
    autoMerge,
    _invoke: ({ runId }) => {
      calls.push(runId);
      writeBatchRunState(root, runId, {
        pullRequest: {
          number: BATCH_PR,
          state: prState,
          merged: mergedFlag,
          url: `https://github.com/fake-owner/fake-repo/pull/${BATCH_PR}`,
          head: 'feature/00001-alpha',
          base: 'develop'
        },
        merge: mergeOk
          ? { requested: true, attempted: true, ok: true, reason: null }
          : { requested: true, attempted: true, ok: false, reason: 'merge refused: checks pending', error: 'merge refused: checks pending' }
      });
      return 0;
    }
  })).result);
}

test('00109 round2: fresh batch completion with autoMerge disabled closes the source issue when the PR is MERGED', () => {
  const { root, specs } = setupBatchProject();
  try {
    const { result, log } = runFreshAlphaBatch(root, specs, { autoMerge: false, prState: 'MERGED', mergedFlag: true, mergeOk: true });

    assert.strictEqual(result, 0);
    const after = queue.loadManifest(queue.loadConfig(root));
    assert.strictEqual(after.queue[0].status, 'completed');
    assert.deepStrictEqual(after.queue[0].issueClosure, {
      status: 'closed',
      issueId: '147',
      provider: 'github',
      prNumber: BATCH_PR,
      reason: null
    }, 'a merged PR at fresh completion discharges the closure without an awaiting_merge resume');
    assert.strictEqual(batchCloseLines(log).length, 1);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00109 round2: fresh batch completion with autoMerge enabled closes the source issue when the PR is MERGED', () => {
  const { root, specs } = setupBatchProject();
  try {
    const { result, log } = runFreshAlphaBatch(root, specs, { autoMerge: true, prState: 'MERGED', mergedFlag: true, mergeOk: true });

    assert.strictEqual(result, 0);
    const after = queue.loadManifest(queue.loadConfig(root));
    assert.strictEqual(after.queue[0].status, 'completed');
    assert.deepStrictEqual(after.queue[0].issueClosure, {
      status: 'closed',
      issueId: '147',
      provider: 'github',
      prNumber: BATCH_PR,
      reason: null
    }, 'a merged PR at fresh completion discharges the closure in the same invocation');
    assert.strictEqual(batchCloseLines(log).length, 1);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00109 round2: fresh batch completion with autoMerge disabled records the exact skipped closure while the PR is open', () => {
  const { root, specs } = setupBatchProject();
  try {
    const { result, log } = runFreshAlphaBatch(root, specs, { autoMerge: false, prState: 'OPEN', mergedFlag: false, mergeOk: false });

    assert.strictEqual(result, 0);
    const after = queue.loadManifest(queue.loadConfig(root));
    assert.strictEqual(after.queue[0].status, 'completed');
    assert.deepStrictEqual(after.queue[0].issueClosure, {
      status: 'skipped',
      issueId: '147',
      provider: 'github',
      prNumber: BATCH_PR,
      reason: 'pull request not observed as MERGED'
    });
    assert.strictEqual(batchCloseLines(log).length, 0, 'no tracker mutation while the PR is open');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00109 round2: fresh batch completion with autoMerge enabled records the exact skipped closure on the awaiting_merge pause', () => {
  const { root, specs } = setupBatchProject();
  try {
    const { result, log } = runFreshAlphaBatch(root, specs, { autoMerge: true, prState: 'OPEN', mergedFlag: false, mergeOk: false });

    assert.strictEqual(result, 1, 'the queue pauses while the PR is open');
    const after = queue.loadManifest(queue.loadConfig(root));
    assert.strictEqual(after.queue[0].status, 'awaiting_merge');
    assert.deepStrictEqual(after.queue[0].issueClosure, {
      status: 'skipped',
      issueId: '147',
      provider: 'github',
      prNumber: BATCH_PR,
      reason: 'pull request not observed as MERGED'
    });
    assert.strictEqual(batchCloseLines(log).length, 0, 'no tracker mutation while the PR is open');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00109 round2: batch awaiting_merge sync failure pauses after discharging the closure for the observed MERGED PR', () => {
  const { root, specs } = setupBatchProject();
  try {
    initDivergentBatchRepo(root);
    const { config, manifest } = setupAwaitingBatch(root, specs);
    writeBatchRunState(root, 'run-pr-122', { branchingSync: DIVERGENT_SYNC_STATE });
    const calls = [];
    const { result, log } = withBatchGhStub(root, 'MERGED', () => captureBatch(() => queue.resumeBatch(manifest.batchId, {
      root,
      noSync: true,
      autoMerge: true,
      _invoke: (args) => { calls.push(args); return 0; }
    })).result);

    assert.strictEqual(result, 1, 'the divergent sync still pauses the queue');
    const after = queue.loadManifest(config, manifest.batchId);
    assert.strictEqual(after.queue[0].status, 'awaiting_merge');
    assert.match(after.queue[0].blockingReason || '', /diverged|fast-forward/i, 'the pause names the sync failure');
    assert.deepStrictEqual(after.queue[0].issueClosure, {
      status: 'closed',
      issueId: '147',
      provider: 'github',
      prNumber: BATCH_PR,
      reason: null
    }, 'the observed MERGED discharges the closure before the sync pause returns');
    assert.strictEqual(batchCloseLines(log).length, 1);
    assert.strictEqual(calls.length, 0, 'the next spec is not delegated while sync is blocked');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00109 round2: fresh batch completion sync failure pauses after discharging the closure for the observed MERGED PR', () => {
  const { root, specs } = setupBatchProject();
  try {
    initDivergentBatchRepo(root);
    const calls = [];
    const { result, log } = withBatchGhStub(root, 'MERGED', () => captureBatch(() => queue.runBatch(specs, {
      root,
      noSync: true,
      autoMerge: true,
      _invoke: ({ runId }) => {
        calls.push(runId);
        writeBatchRunState(root, runId, {
          pullRequest: {
            number: BATCH_PR,
            state: 'MERGED',
            merged: true,
            url: `https://github.com/fake-owner/fake-repo/pull/${BATCH_PR}`,
            head: 'feature/00001-alpha',
            base: 'develop'
          },
          merge: { requested: true, attempted: true, ok: true, reason: null },
          branchingSync: DIVERGENT_SYNC_STATE
        });
        return 0;
      }
    })).result);

    assert.strictEqual(result, 1, 'the divergent sync still pauses the queue');
    const after = queue.loadManifest(queue.loadConfig(root));
    assert.strictEqual(after.queue[0].status, 'awaiting_merge');
    assert.strictEqual(after.queue[1].status, 'pending');
    assert.deepStrictEqual(after.queue[0].issueClosure, {
      status: 'closed',
      issueId: '147',
      provider: 'github',
      prNumber: BATCH_PR,
      reason: null
    }, 'the observed MERGED discharges the closure before the sync pause returns');
    assert.strictEqual(batchCloseLines(log).length, 1);
    assert.strictEqual(calls.length, 1, 'the next spec is not delegated while sync is blocked');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
