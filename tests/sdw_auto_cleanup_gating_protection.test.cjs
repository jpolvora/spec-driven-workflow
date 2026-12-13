'use strict';

// Spec 00117 / issue #160 — task-2-test: AC4 (protected refs are never
// deleted under any configuration, proven per protected name), AC5 (cleanup
// does not run for open / closed-unmerged / awaiting_merge PRs or a failed
// branch sync, and cleanup failure after merge warns without failing the
// delivery), AC6 (dry-run deletes nothing and records the intended-but-skipped
// cleanup).
//
// Tests assert only the externally observable contract; production code was
// implemented by task-1-impl. No production file is modified here.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const REPO_ROOT = path.resolve(__dirname, '..');
const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');

const HEAD = 'feature/00117-us-160-demo';
const BASE = 'develop';
const LINT_PASS = { name: 'lint', state: 'pass', bucket: 'pass', link: 'https://github.com/fake-owner/fake-repo/actions/runs/111/job/1' };
const TEST_PASS = { name: 'test', state: 'pass', bucket: 'pass', link: 'https://github.com/fake-owner/fake-repo/actions/runs/222/job/2' };

const {
  isProtectedBranchRef,
  cleanupFeatureBranchAfterMerge
} = sdwShipPr;

function makeRecorder(overrides = {}) {
  const calls = [];
  const executor = (cmd) => {
    calls.push(cmd);
    if (overrides.throwFor && overrides.throwFor.some((needle) => cmd.includes(needle))) {
      throw new Error(`simulated failure for: ${cmd}`);
    }
    for (const [needle, reply] of Object.entries(overrides.replies || {})) {
      if (cmd.includes(needle)) return reply;
    }
    return '';
  };
  return { calls, executor };
}

function deletionCommands(calls) {
  return calls.filter((c) =>
    /git push [^\n]*--delete/.test(c) ||
    /gh api [^\n]*-X DELETE/.test(c) ||
    c.startsWith('git branch -D '));
}

// ---------------------------------------------------------------------------
// AC4 — protected refs are never deleted, per protected name (unit level)
// ---------------------------------------------------------------------------

const PROTECTED_NAMES = [
  'develop',
  'main',
  'master',
  'staging',
  'release/1.0',
  'release/2026.12',
  'hotfix/2.3',
  'hotfix/critical-fix'
];

for (const name of PROTECTED_NAMES) {
  test(`00117 AC4: the protected ref "${name}" is never deleted by post-merge cleanup`, () => {
    assert.equal(isProtectedBranchRef(name), true,
      `"${name}" must classify as protected`);

    const { calls, executor } = makeRecorder();
    const outcome = cleanupFeatureBranchAfterMerge({
      executor,
      head: name,
      base: BASE,
      branching: { workBranch: BASE, integrationBranch: BASE },
      syncEnabled: true,
      syncStatus: 'synced',
      mergeDeletedRemote: false
    });

    assert.equal(outcome.enabled, true);
    assert.equal(outcome.remoteDeleted, false, `no remote deletion for "${name}"`);
    assert.equal(outcome.localDeleted, false, `no local deletion for "${name}"`);
    assert.match(outcome.skippedReason, /protected branch/,
      `the skip reason for "${name}" names the protected-branch guard`);
    assert.match(outcome.skippedReason, new RegExp(`"${name}"`),
      `the skip reason names the offending ref "${name}"`);
    assert.deepEqual(deletionCommands(calls), [],
      `no deletion command may run for "${name}"; got: ${calls.join(' | ')}`);
  });
}

test('00117 AC4: configured work and integration lanes and the base branch are never deleted', () => {
  const lanes = { workBranch: 'work-lane', integrationBranch: 'integration-lane' };
  for (const head of ['work-lane', 'integration-lane', 'trunk-base']) {
    const { calls, executor } = makeRecorder();
    const outcome = cleanupFeatureBranchAfterMerge({
      executor,
      head,
      base: 'trunk-base',
      branching: lanes,
      integrationBranch: 'trunk-base',
      syncEnabled: true,
      syncStatus: 'synced',
      mergeDeletedRemote: false
    });
    assert.equal(outcome.remoteDeleted, false, `"${head}" (configured lane/base) is not deleted`);
    assert.equal(outcome.localDeleted, false, `"${head}" (configured lane/base) is not deleted`);
    assert.match(outcome.skippedReason, /protected branch/);
    assert.deepEqual(deletionCommands(calls), []);
  }
});

test('00117 AC4: an empty or missing head ref is treated as protected and deletes nothing', () => {
  for (const head of ['', '   ', null, undefined]) {
    const { calls, executor } = makeRecorder();
    const outcome = cleanupFeatureBranchAfterMerge({
      executor,
      head,
      base: BASE,
      syncEnabled: true,
      syncStatus: 'synced',
      mergeDeletedRemote: false
    });
    assert.equal(outcome.remoteDeleted, false);
    assert.equal(outcome.localDeleted, false);
    assert.match(outcome.skippedReason, /protected branch/);
    assert.deepEqual(deletionCommands(calls), []);
  }
});

test('00117 AC4 control: a non-protected feature head IS deleted by the same unit harness', () => {
  const { calls, executor } = makeRecorder({ replies: { 'git rev-parse --abbrev-ref HEAD': HEAD } });
  const outcome = cleanupFeatureBranchAfterMerge({
    executor,
    head: HEAD,
    base: BASE,
    syncEnabled: true,
    syncStatus: 'synced',
    mergeDeletedRemote: false
  });
  assert.equal(outcome.remoteDeleted, true);
  assert.equal(outcome.localDeleted, true);
  assert.ok(calls.some((c) => c === `git push origin --delete ${HEAD}`));
  assert.ok(calls.some((c) => c === `git branch -D ${HEAD}`));
});

test('00117 AC4: a protected head never carries the provider delete flag at merge time (ship level)', async () => {
  const { report, calls } = await runMergedShip({ autoCleanUpFeatureBranchesAfterMergedPR: true }, null, 'release/1.0');

  const mergeCmd = calls.find((c) => c.includes('gh pr merge 42'));
  assert.ok(mergeCmd, 'the merge is issued');
  assert.equal(mergeCmd.includes('--delete-branch'), false,
    'a protected head must never carry the merge-time delete flag');
  assert.deepEqual(deletionCommands(calls), [],
    `no deletion is executed for the protected head; got: ${deletionCommands(calls).join(' | ')}`);
  const branchCleanup = report.merge && report.merge.branchCleanup;
  assert.ok(branchCleanup, 'branchCleanup is recorded');
  assert.equal(branchCleanup.remoteDeleted, false);
  assert.equal(branchCleanup.localDeleted, false);
  assert.match(branchCleanup.skippedReason, /protected branch/);
});

// ---------------------------------------------------------------------------
// AC5 — gating: cleanup never runs for unmerged/unsynced outcomes; cleanup
// failure after merge warns without failing delivery
// ---------------------------------------------------------------------------

test('00117 AC5: cleanup does not run when the PR is still OPEN (observed not MERGED)', async () => {
  const { report, calls } = await runMergedShip({ autoCleanUpFeatureBranchesAfterMergedPR: true }, null, HEAD, 'OPEN');

  assert.equal(report.merge.status, 'awaiting_merge');
  assert.equal(report.shipStatus, 'awaiting_merge');
  assert.deepEqual(deletionCommands(calls), [],
    'an OPEN PR must not trigger any branch deletion');
  const branchCleanup = report.merge && report.merge.branchCleanup;
  assert.ok(branchCleanup, 'branchCleanup is recorded even when skipped');
  assert.equal(branchCleanup.remoteDeleted, false);
  assert.equal(branchCleanup.localDeleted, false);
  assert.match(branchCleanup.skippedReason, /not observed as MERGED/);
});

test('00117 AC5: cleanup does not run when the PR is closed-unmerged', async () => {
  const { report, calls } = await runMergedShip({ autoCleanUpFeatureBranchesAfterMergedPR: true }, null, HEAD, 'CLOSED');

  assert.equal(report.merge.status, 'awaiting_merge');
  assert.deepEqual(deletionCommands(calls), [],
    'a closed-unmerged PR must not trigger any branch deletion');
  const branchCleanup = report.merge && report.merge.branchCleanup;
  assert.ok(branchCleanup);
  assert.match(branchCleanup.skippedReason, /not observed as MERGED/);
});

test('00117 AC5: a merge accepted without an observed MERGED state is awaiting_merge and deletes nothing', async () => {
  // The provider reports a state that is neither MERGED nor terminal-merged:
  // the merge command "succeeds" but the MERGED observation never lands.
  const { report, calls } = await runMergedShip({ autoCleanUpFeatureBranchesAfterMergedPR: true }, null, HEAD, 'OPEN');

  assert.equal(report.merge.ok, false,
    'without an observed MERGED state the merge outcome is not ok');
  assert.equal(report.merge.status, 'awaiting_merge');
  assert.deepEqual(deletionCommands(calls), []);
  assert.equal((report.merge.branchCleanup || {}).remoteDeleted, false);
  assert.equal((report.merge.branchCleanup || {}).localDeleted, false);
});

test('00117 AC5: cleanup does not run when the post-merge branch sync is blocked', async () => {
  const { report, calls } = await runMergedShip(
    { autoCleanUpFeatureBranchesAfterMergedPR: true, branching: { strategy: 'trunk', syncWorkBranchAfterMerge: true, workBranch: BASE } },
    { throwFor: ['git merge --ff-only'] });

  assert.equal(report.merge.ok, true, 'the merge itself is observed MERGED');
  assert.equal(report.branchingSync.status, 'blocked', 'the sync is blocked');
  assert.deepEqual(deletionCommands(calls), [],
    'a blocked branch sync must gate cleanup: no deletion may run');
  const branchCleanup = report.merge && report.merge.branchCleanup;
  assert.ok(branchCleanup);
  assert.equal(branchCleanup.remoteDeleted, false);
  assert.equal(branchCleanup.localDeleted, false);
  assert.match(branchCleanup.skippedReason, /branch sync did not succeed/);
});

test('00117 AC5 unit: cleanup skips with a named reason when syncStatus is not synced', () => {
  const { calls, executor } = makeRecorder();
  const outcome = cleanupFeatureBranchAfterMerge({
    executor, head: HEAD, base: BASE, syncEnabled: true, syncStatus: 'blocked', mergeDeletedRemote: false
  });
  assert.equal(outcome.remoteDeleted, false);
  assert.equal(outcome.localDeleted, false);
  assert.match(outcome.skippedReason, /branch sync did not succeed/);
  assert.match(outcome.skippedReason, /blocked/);
  assert.deepEqual(deletionCommands(calls), []);
});

test('00117 AC5 unit: cleanup skips when its own sync fetch fails (sync disabled)', () => {
  const { calls, executor } = makeRecorder({ throwFor: ['git fetch origin'] });
  const outcome = cleanupFeatureBranchAfterMerge({
    executor, head: HEAD, base: BASE, syncEnabled: false, mergeDeletedRemote: false
  });
  assert.equal(outcome.remoteDeleted, false);
  assert.equal(outcome.localDeleted, false);
  assert.match(outcome.skippedReason, /branch sync fetch failed/);
  assert.deepEqual(deletionCommands(calls), []);
});

test('00117 AC5 unit: a failed remote deletion is recorded as a warning reason, not thrown', () => {
  const { executor } = makeRecorder({ throwFor: ['git push origin --delete'] });
  const outcome = cleanupFeatureBranchAfterMerge({
    executor, head: HEAD, base: BASE, syncEnabled: true, syncStatus: 'synced', mergeDeletedRemote: false
  });
  assert.equal(outcome.remoteDeleted, false);
  assert.equal(outcome.localDeleted, true, 'the local deletion still runs after a remote failure');
  assert.match(outcome.skippedReason, /remote branch deletion failed/);
});

test('00117 AC5: a cleanup failure after merge warns without failing the delivery (ship level)', async () => {
  const { report, calls } = await runMergedShip(
    { autoCleanUpFeatureBranchesAfterMergedPR: true },
    { throwFor: ['git branch -D '] });

  assert.equal(report.merge.ok, true, 'the merge stays ok');
  assert.equal(report.shipStatus, 'delivered',
    'a cleanup failure must never turn a merged delivery into a failure');
  const branchCleanup = report.merge && report.merge.branchCleanup;
  assert.ok(branchCleanup);
  assert.equal(branchCleanup.enabled, true);
  assert.equal(branchCleanup.remoteDeleted, true,
    'the remote deletion (via the merge delete flag) succeeded');
  assert.equal(branchCleanup.localDeleted, false, 'the local deletion failed');
  assert.match(branchCleanup.skippedReason, /local branch deletion failed/,
    'the failure is recorded as a warning reason on the outcome');
  assert.ok(calls.some((c) => c.startsWith('git branch -D ')),
    'the local deletion was attempted, not silently skipped');
});

// ---------------------------------------------------------------------------
// AC6 — dry-run deletes nothing and records the intended-but-skipped cleanup
// ---------------------------------------------------------------------------

test('00117 AC6: dry-run performs no deletion and records the intended cleanup as skipped', async () => {
  const { report, calls } = await runShipDryRun({ autoCleanUpFeatureBranchesAfterMergedPR: true });

  assert.deepEqual(deletionCommands(calls), [],
    `dry-run must execute no deletion command; got: ${deletionCommands(calls).join(' | ')}`);
  assert.equal(calls.some((c) => c.includes('gh pr merge')), false,
    'dry-run issues no merge command at all');

  const branchCleanup = report.branchCleanup || (report.merge && report.merge.branchCleanup);
  assert.ok(branchCleanup, 'dry-run reports the intended branch cleanup');
  assert.equal(branchCleanup.enabled, true, 'the report marks the cleanup as enabled (intended)');
  assert.equal(branchCleanup.remoteDeleted, false);
  assert.equal(branchCleanup.localDeleted, false);
  assert.equal(branchCleanup.skippedReason, 'dry-run',
    'the exact fallback reason pins that the deletion was skipped because of dry-run');
});

// ---------------------------------------------------------------------------
// Ship-level scripted harness (mirrors tests/sdw_auto_cleanup_feature_branches)
// ---------------------------------------------------------------------------

function setupScriptedWorkspace(options = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cleanup-gate-'));
  const sdwDir = path.join(tmpDir, '.sdw');
  fs.mkdirSync(sdwDir, { recursive: true });
  const config = {
    scmProvider: 'github',
    baseBranch: BASE,
    pushDelivery: false,
    scmCodeReviewEnabled: true,
    requiredBuild: false,
    runAllTests: false,
    securityChecksEnabled: false,
    ...(options.config || {})
  };
  fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify(config, null, 2), 'utf8');

  const prState = options.prState || 'MERGED';
  const calls = [];
  const throwFor = options.throwFor || [];
  const fakeExecutor = (cmd) => {
    calls.push(cmd);
    if (throwFor.some((needle) => cmd.includes(needle))) {
      throw new Error(`simulated failure for: ${cmd}`);
    }
    if (cmd.includes('gh run watch --help')) return '';
    if (cmd.includes('gh pr merge')) return '';
    if (cmd.includes('gh pr view') && cmd.includes('--json state')) return prState;
    if (cmd.includes('pr checks --help')) return '';
    if (cmd.includes('pr checks')) {
      return JSON.stringify([[LINT_PASS, TEST_PASS]].flat());
    }
    if (cmd.includes('reviewThreads')) {
      return JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes: [] } } } } });
    }
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    if (cmd.includes('gh pr list')) {
      return JSON.stringify([{ number: 42, url: 'https://github.com/fake-owner/fake-repo/pull/42', headRefName: HEAD, baseRefName: BASE }]);
    }
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('git status --porcelain')) return '';
    if (cmd.includes('git rev-parse --abbrev-ref HEAD')) return prState === 'MERGED' ? BASE : HEAD;
    if (cmd.includes('git rev-parse --short HEAD')) return 'abc1234';
    if (cmd.includes('git remote')) return 'origin';
    if (cmd.includes('git switch') || cmd.includes('git fetch') || cmd.includes('git merge --ff-only') || cmd.includes('git push')) return '';
    if (cmd.includes('gh pr view') && cmd.includes('--json body')) return '{}';
    if (cmd.includes('az repos pr show') || cmd.includes('az repos pr')) return '';
    return '';
  };
  return { tmpDir, config, calls, fakeExecutor };
}

async function runMergedShip(extraConfig, overrides, head = HEAD, prState = 'MERGED') {
  const { tmpDir, config, calls, fakeExecutor } = setupScriptedWorkspace(
    { config: extraConfig, ...(overrides || {}), prState });
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head,
      base: BASE,
      maxIterations: 1,
      pollIntervalMs: 0,
      merge: true,
      mergePollIntervalMs: 5,
      mergeSettleTimeoutMs: 5000
    }, fakeExecutor);
    return { report, calls };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function runShipDryRun(extraConfig) {
  const { tmpDir, config, calls, fakeExecutor } = setupScriptedWorkspace({ config: extraConfig });
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: HEAD,
      base: BASE,
      dryRun: true,
      maxIterations: 1,
      pollIntervalMs: 0
    }, fakeExecutor);
    return { report, calls };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}
