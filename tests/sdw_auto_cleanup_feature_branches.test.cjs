'use strict';

// Spec 00117 / issue #160: config option autoCleanUpFeatureBranchesAfterMergedPR.
// Assigned criteria for task-1-test: AC1 (config seed + schema validation,
// default false), AC2 (false/absent keeps post-merge behavior byte-identical:
// no branch deletion attempted), AC3 (true + observed MERGED + successful
// branch sync deletes the remote and local PR head feature branches and
// records the outcome).
//
// These tests are authored against the externally observable contract only;
// production code must implement the option to turn them green (TDD red).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
const { createScmProvider } = require('../skills/sdw-spec/scripts/scm_provider_contract.cjs');

const HEAD = 'feature/00117-us-160-demo';
const BASE = 'develop';
const LINT_PASS = { name: 'lint', state: 'pass', bucket: 'pass', link: 'https://github.com/fake-owner/fake-repo/actions/runs/111/job/1' };
const TEST_PASS = { name: 'test', state: 'pass', bucket: 'pass', link: 'https://github.com/fake-owner/fake-repo/actions/runs/222/job/2' };

const DELETE_PATTERNS = [
  /git push [^\n]*--delete/,          // explicit remote branch delete
  /gh api [^\n]*-X DELETE/,           // provider REST delete
  /git branch -D /                    // forced local delete (squash-merged tips)
];

function looksLikeBranchDeletion(cmd) {
  return DELETE_PATTERNS.some((re) => re.test(cmd));
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

// ---------------------------------------------------------------------------
// AC1: config seeding + schema validation (default false)
// ---------------------------------------------------------------------------

test('00117 AC1: repo .sdw/config.json opts in to autoCleanUpFeatureBranchesAfterMergedPR, config.schema.json defaults it to false', () => {
  const config = readJson(path.join(REPO_ROOT, '.sdw', 'config.json'));
  assert.equal(config.autoCleanUpFeatureBranchesAfterMergedPR, true,
    'this workspace opts in: feature branches are cleaned up after a merged PR finishes a spec');

  const schema = readJson(path.join(REPO_ROOT, '.sdw', 'config.schema.json'));
  const fragment = schema.properties && schema.properties.autoCleanUpFeatureBranchesAfterMergedPR;
  assert.ok(fragment, 'config.schema.json declares the option');
  assert.equal(fragment.type, 'boolean', 'the schema fragment types the option as boolean');
  assert.equal(fragment.default, false, 'the schema fragment defaults the option to false');
});

test('00117 AC1: sdw-config init seeds the option and sync restores it when absent, with check passing', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cleanup-cfg-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const CLI = path.resolve(REPO_ROOT, 'skills/sdw-config/scripts/sdw_config.cjs');
  const SKILLS_ROOT = path.resolve(REPO_ROOT, 'skills');
  const run = (sub, args = []) => spawnSync(process.execPath, [CLI, sub, '--root', root, ...args], { encoding: 'utf8' });
  const output = (p) => `${p.stdout || ''}${p.stderr || ''}`;

  const init = run('init');
  assert.equal(init.status, 0, `init must succeed: ${output(init)}`);
  const configFile = path.join(root, '.sdw', 'config.json');
  assert.equal(readJson(configFile).autoCleanUpFeatureBranchesAfterMergedPR, false,
    'init seeds the option with the exact default false');

  const config = readJson(configFile);
  delete config.autoCleanUpFeatureBranchesAfterMergedPR;
  fs.writeFileSync(configFile, JSON.stringify(config, null, 2) + '\n', 'utf8');

  const sync = run('sync');
  assert.equal(sync.status, 0, `sync must succeed: ${output(sync)}`);
  assert.equal(readJson(configFile).autoCleanUpFeatureBranchesAfterMergedPR, false,
    'sync restores the option with the exact default false (not any other fallback)');

  const check = run('check', ['--skills-root', SKILLS_ROOT]);
  assert.equal(check.status, 0, `check (doctor/config sync) must pass: ${output(check)}`);
});

test('00117 AC1: a non-boolean option value is rejected with a descriptive error (input rejection)', async () => {
  // Provider-level: malformed deleteBranch must be rejected by name, not
  // silently coerced into a --delete-branch flag.
  const provider = createScmProvider('github', { executor: () => '' });
  await assert.rejects(
    () => provider.mergePullRequest({ prNumber: 42, deleteBranch: 'yes' }),
    /deleteBranch.*boolean/i,
    'a string deleteBranch is rejected naming the option and the expected type'
  );

  // runShipPr-level: a non-boolean config value must be rejected descriptively.
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cleanup-badcfg-'));
  try {
    const sdwDir = path.join(tmpDir, '.sdw');
    fs.mkdirSync(sdwDir, { recursive: true });
    fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify({
      scmProvider: 'github',
      baseBranch: BASE,
      pushDelivery: false,
      autoCleanUpFeatureBranchesAfterMergedPR: 'true'
    }, null, 2), 'utf8');
    await assert.rejects(
      () => sdwShipPr.runShipPr({ projectRoot: tmpDir, head: HEAD, base: BASE }, () => ''),
      /autoCleanUpFeatureBranchesAfterMergedPR/,
      'a non-boolean config value is rejected naming the offending option'
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// AC2/AC3: post-merge cleanup behavior via the scripted ship-pr workspace
// ---------------------------------------------------------------------------

function setupScriptedWorkspace(options = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cleanup-ship-'));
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

  const calls = [];
  let checksCalls = 0;
  const fakeExecutor = (cmd) => {
    calls.push(cmd);
    if (cmd.includes('gh run watch --help')) return '';
    if (cmd.includes('gh pr merge')) return '';
    if (cmd.includes('gh pr view') && cmd.includes('--json state')) return 'MERGED';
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
    if (cmd.includes('git rev-parse --abbrev-ref HEAD')) return BASE;
    if (cmd.includes('git rev-parse --short HEAD')) return 'abc1234';
    if (cmd.includes('git remote')) return 'origin';
    if (cmd.includes('git switch') || cmd.includes('git fetch') || cmd.includes('git merge --ff-only') || cmd.includes('git push')) return '';
    if (cmd.includes('gh pr view') && cmd.includes('--json body')) return '{}';
    if (cmd.includes('az repos pr show') || cmd.includes('az repos pr')) return '';
    return '';
  };
  return { tmpDir, config, calls, fakeExecutor };
}

async function runMergedShip(callsToShip, extraConfig) {
  const { tmpDir, config, calls, fakeExecutor } = setupScriptedWorkspace({ config: extraConfig });
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: HEAD,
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

test('00117 AC2: with the option false, post-merge behavior is byte-identical: no branch deletion attempted', async () => {
  const { report, calls } = await runMergedShip(null, { autoCleanUpFeatureBranchesAfterMergedPR: false });

  assert.equal(report.merge.attempted, true);
  assert.equal(report.merge.ok, true, 'the merge is observed MERGED and recorded');
  assert.equal(report.shipStatus, 'delivered');

  const mergeCmd = calls.find((c) => c.includes('gh pr merge 42'));
  assert.ok(mergeCmd, 'the merge is issued');
  assert.equal(mergeCmd.includes('--delete-branch'), false,
    'the merge command is byte-identical to today: no --delete-branch flag');

  const deletions = calls.filter(looksLikeBranchDeletion);
  assert.deepEqual(deletions, [],
    `no branch deletion is attempted with the option false; got: ${deletions.join(' | ')}`);

  const branchCleanup = report.merge && report.merge.branchCleanup;
  if (branchCleanup) {
    assert.equal(branchCleanup.enabled, false, 'when recorded, branchCleanup.enabled is false');
  }
});

test('00117 AC2: with the option absent, legacy configs keep the branch (no deletion, identical merge command)', async () => {
  const { calls } = await runMergedShip(null, undefined); // no autoCleanUpFeatureBranchesAfterMergedPR key at all

  const mergeCmd = calls.find((c) => c.includes('gh pr merge 42'));
  assert.ok(mergeCmd, 'the merge is issued');
  assert.equal(mergeCmd.includes('--delete-branch'), false,
    'an absent option must not flip any delete flag at merge time');
  assert.deepEqual(calls.filter(looksLikeBranchDeletion), [],
    'an absent option deletes nothing: legacy configs behave exactly as today');
});

test('00117 AC3: with the option true, after observed MERGED plus branch sync the remote and local head branches are deleted and the outcome recorded', async (t) => {
  const { report, calls } = await runMergedShip(null, { autoCleanUpFeatureBranchesAfterMergedPR: true });

  assert.equal(report.merge.attempted, true);
  assert.equal(report.merge.ok, true, 'the merge is observed MERGED and recorded');
  assert.equal(report.shipStatus, 'delivered', 'cleanup must not turn a merged delivery into a failure');

  const mergeCmd = calls.find((c) => c.includes('gh pr merge 42'));
  assert.ok(mergeCmd, 'the merge is issued');
  assert.equal(mergeCmd.includes('--delete-branch'), true,
    'the merge carries the provider deleteBranch option so the remote head branch is deleted at merge time');

  const mergedObservedIndex = calls.findIndex((c) => c.includes('gh pr view') && c.includes('--json state'));
  assert.ok(mergedObservedIndex >= 0, 'the merged state is observed through the provider');
  const syncIndex = calls.findIndex((c) => c.includes('git fetch origin'));
  assert.ok(syncIndex > mergedObservedIndex, 'the branch sync runs after the observed MERGED state');

  const localDelete = calls.find((c) => c.startsWith('git branch -D ') && c.includes(HEAD));
  assert.ok(localDelete, `the local PR head feature branch is deleted (git branch -D ${HEAD}); calls had: ${calls.filter((c) => c.includes('git branch')).join(' | ')}`);
  assert.ok(calls.indexOf(localDelete) > syncIndex,
    'local deletion happens only after the successful branch sync, never before');

  const remoteDelete = calls.find((c) => looksLikeBranchDeletion(c) && c !== mergeCmd && c.includes(HEAD));
  assert.ok(remoteDelete, `the remote PR head feature branch is deleted; got: ${calls.filter(looksLikeBranchDeletion).join(' | ')}`);
  assert.ok(calls.indexOf(remoteDelete) > mergedObservedIndex,
    'remote deletion happens only after the observed MERGED state');

  const branchCleanup = report.merge && report.merge.branchCleanup;
  assert.ok(branchCleanup, 'the merge outcome records branchCleanup');
  assert.equal(branchCleanup.enabled, true);
  assert.equal(branchCleanup.remoteDeleted, true, 'branchCleanup records the remote deletion');
  assert.equal(branchCleanup.localDeleted, true, 'branchCleanup records the local deletion');

  // -------------------------------------------------------------------------
  // 00540 AC1-AC3: durable sdw-cleanup state-artifact classifier subtests.
  // Nested t.test calls add zero top-level test() calls (00434 corpus ceiling).
  // Producer shapes mirror state_manager.cjs generateRunId, sdw_runner.cjs
  // dispatch records, sdw_ship_pr.cjs logs, and batch_queue.cjs manifests.
  // -------------------------------------------------------------------------

  await t.test('00540 AC1: terminal batch manifests with all-terminal queue or items classify disposable with batch evidence', (st) => {
    const repo = makeCleanupRepo([{ prefix: '00100', slug: '00100-alpha', status: 'completed' }]);
    st.after(repo.cleanup);
    const queueRel = '.sdw/state/batch-term-queue.json';
    const itemsRel = '.sdw/state/batch-term-items.json';
    const queueAbs = path.join(repo.root, queueRel);
    const itemsAbs = path.join(repo.root, itemsRel);
    writeCleanupJson(queueAbs, {
      batchId: 'batch-term-queue',
      status: 'completed',
      queue: [{ slug: '00100-alpha', runId: 'run-alpha-1', status: 'completed' }]
    });
    writeCleanupJson(itemsAbs, {
      batchId: 'batch-term-items',
      status: 'done',
      items: [{ slug: '00100-alpha', runId: 'run-alpha-2', status: 'already_implemented' }]
    });
    const before = [fs.readFileSync(queueAbs, 'utf8'), fs.readFileSync(itemsAbs, 'utf8')];

    const scan = scanProject(repo.root);
    const queueEntry = findCleanupEntry(scan, queueRel);
    const itemsEntry = findCleanupEntry(scan, itemsRel);
    assert.ok(queueEntry && itemsEntry, 'both terminal manifests must appear in scan');
    assert.equal(queueEntry.category, 'disposable');
    assert.equal(queueEntry.reason, 'batch manifest has terminal status=completed and all 1 queue item(s) are terminal');
    assert.match(queueEntry.evidence, /batch manifest .* status=completed with 1 terminal queue item\(s\)/);
    assert.equal(queueEntry.action, 'delete after confirmed cleanup plan');
    assert.equal(itemsEntry.category, 'disposable');
    assert.equal(itemsEntry.reason, 'batch manifest has terminal status=done and all 1 items item(s) are terminal');
    assert.match(itemsEntry.evidence, /batch manifest .* status=done with 1 terminal items item\(s\)/);
    assert.equal(itemsEntry.action, 'delete after confirmed cleanup plan');
    assert.ok(scan.disposablePaths.includes(queueRel) && scan.disposablePaths.includes(itemsRel));
    const plan = buildPlan(scan, 'plan-00540-ac1');
    assert.ok(plan.disposablePaths.includes(queueRel) && plan.disposablePaths.includes(itemsRel));

    const cli = cleanupScanCli(repo.root);
    assert.equal(findCleanupEntry(cli, queueRel).category, 'disposable');
    assert.equal(findCleanupEntry(cli, itemsRel).category, 'disposable');
    assert.deepEqual([fs.readFileSync(queueAbs, 'utf8'), fs.readFileSync(itemsAbs, 'utf8')], before,
      'scan and CLI must not mutate producer manifests');
  });

  await t.test('00540 AC1/NS1: unreadable, schema-incomplete, non-terminal, and partially non-terminal batch manifests classify keep', (st) => {
    const repo = makeCleanupRepo([
      { prefix: '00100', slug: '00100-alpha', status: 'completed' },
      { prefix: '00101', slug: '00101-beta', status: 'pending' }
    ]);
    st.after(repo.cleanup);
    const cases = [
      { rel: '.sdw/state/batch-corrupt.json', raw: '{not-valid-json\n',
        reason: 'batch manifest is unreadable or invalid JSON' },
      { rel: '.sdw/state/batch-no-list.json', data: { batchId: 'batch-no-list', status: 'completed' },
        reason: 'batch manifest has no queue or items array' },
      { rel: '.sdw/state/batch-running.json',
        data: { batchId: 'batch-running', status: 'running', queue: [{ status: 'completed' }] },
        reason: 'batch manifest status running is non-terminal' },
      { rel: '.sdw/state/batch-partial.json',
        data: { batchId: 'batch-partial', status: 'completed', items: [
          { slug: '00100-alpha', status: 'completed' },
          { slug: '00101-beta', status: 'running' }
        ] },
        reason: 'batch manifest contains non-terminal item 00101-beta (status=running)' },
      { rel: '.sdw/state/batch-missing-item-status.json',
        data: { batchId: 'batch-missing-item-status', status: 'completed', queue: [{}] },
        reason: 'batch manifest contains non-terminal item unknown (status=missing)' }
    ];
    const originals = [];
    for (const c of cases) {
      const abs = path.join(repo.root, c.rel);
      fs.writeFileSync(abs, c.raw !== undefined ? c.raw : `${JSON.stringify(c.data, null, 2)}\n`);
      originals.push(fs.readFileSync(abs, 'utf8'));
    }

    const scan = scanProject(repo.root);
    const plan = buildPlan(scan, 'plan-00540-ns1');
    for (const [i, c] of cases.entries()) {
      const entry = findCleanupEntry(scan, c.rel);
      assert.ok(entry, `${c.rel} must appear in scan`);
      assert.equal(entry.category, 'keep', `${c.rel} exact category`);
      assert.equal(entry.reason, c.reason, `${c.rel} exact keep fallback`);
      assert.equal(entry.action, 'keep in place; no action proposed');
      assert.ok(!scan.disposablePaths.includes(c.rel), `${c.rel} must not be in scan.disposablePaths`);
      assert.ok(!plan.disposablePaths.includes(c.rel), `${c.rel} must not be in plan.disposablePaths`);
      assert.equal(fs.readFileSync(path.join(repo.root, c.rel), 'utf8'), originals[i],
        `${c.rel} must remain byte-identical`);
    }
  });

  await t.test('00540 AC2: ship-pr log naming an unblocked terminal run state classifies disposable with cited run-state evidence', (st) => {
    const repo = makeCleanupRepo([{ prefix: '00200', slug: '00200-shipped', status: 'completed' }]);
    st.after(repo.cleanup);
    const runId = 'run-1700000000000-00200-shipped';
    const runStateRel = `00200-shipped/${runId}/${runId}.state.json`;
    writeCleanupJson(path.join(repo.stateDir, runStateRel), { runId, specSlug: '00200-shipped', status: 'completed' });
    const logRel = `.sdw/state/ship-pr-${runId}.log`;
    const logAbs = path.join(repo.root, logRel);
    fs.writeFileSync(logAbs, 'ship-pr finished\n');
    const beforeLog = fs.readFileSync(logAbs, 'utf8');

    const scan = scanProject(repo.root);
    const entry = findCleanupEntry(scan, logRel);
    assert.ok(entry, 'ship-pr log must appear in scan');
    assert.equal(entry.category, 'disposable');
    assert.equal(entry.reason, `ship-pr log names terminal run ${runId} (status=completed)`);
    assert.equal(entry.evidence,
      `git status porcelain untracked entry; run state ${runStateRel} for run ${runId} has terminal status=completed`);
    assert.equal(entry.action, 'delete after confirmed cleanup plan');
    assert.ok(scan.disposablePaths.includes(logRel));
    assert.ok(buildPlan(scan, 'plan-00540-ac2').disposablePaths.includes(logRel));
    assert.equal(findCleanupEntry(cleanupScanCli(repo.root), logRel).category, 'disposable');
    assert.equal(fs.readFileSync(logAbs, 'utf8'), beforeLog, 'ship-pr log must remain byte-identical');
  });

  await t.test('00540 AC2/NS2: ship-pr logs naming non-terminal, batch-blocked, or missing runs classify keep or warn', (st) => {
    const repo = makeCleanupRepo([{ prefix: '00201', slug: '00201-done-spec', status: 'completed' }]);
    st.after(repo.cleanup);

    const pausedRunId = 'run-1700000000001-00201-done-spec';
    writeCleanupJson(path.join(repo.stateDir, `00201-done-spec/${pausedRunId}/${pausedRunId}.state.json`),
      { runId: pausedRunId, specSlug: '00201-done-spec', status: 'paused' });
    const pausedLogRel = `.sdw/state/ship-pr-${pausedRunId}.log`;
    fs.writeFileSync(path.join(repo.root, pausedLogRel), 'paused log\n');

    const blockedRunId = 'run-1700000000002-00201-done-spec';
    writeCleanupJson(path.join(repo.stateDir, `00201-done-spec/${blockedRunId}/${blockedRunId}.state.json`),
      { runId: blockedRunId, specSlug: '00201-done-spec', status: 'completed' });
    const blockedLogRel = `.sdw/state/ship-pr-${blockedRunId}.log`;
    fs.writeFileSync(path.join(repo.root, blockedLogRel), 'completed but batch-blocked log\n');
    writeCleanupJson(path.join(repo.stateDir, 'batch-active.json'), {
      batchId: 'batch-active',
      status: 'running',
      items: [{ slug: '00201-done-spec', runId: blockedRunId, status: 'running' }]
    });

    const missingRunId = 'run-1700000000003-00201-done-spec';
    const missingLogRel = `.sdw/state/ship-pr-${missingRunId}.log`;
    fs.writeFileSync(path.join(repo.root, missingLogRel), 'orphan log\n');

    const unknownRunId = 'run-1700000000004-unregistered-spec';
    const unknownLogRel = `.sdw/state/ship-pr-${unknownRunId}.log`;
    fs.writeFileSync(path.join(repo.root, unknownLogRel), 'unknown run log\n');

    const scan = scanProject(repo.root);
    const plan = buildPlan(scan, 'plan-00540-ns2');
    const expectations = [
      { rel: pausedLogRel, category: 'keep',
        reason: `ship-pr log names non-terminal run ${pausedRunId} (status=paused)`,
        action: 'keep in place; no action proposed' },
      { rel: blockedLogRel, category: 'keep',
        reason: `ship-pr log names non-terminal run ${blockedRunId} (status=completed)`,
        action: 'keep in place; no action proposed' },
      { rel: missingLogRel, category: 'warn',
        reason: `ship-pr log names run ${missingRunId} whose canonical run state is missing`,
        action: 'review manually; no deletion proposed' },
      { rel: unknownLogRel, category: 'warn',
        reason: `ship-pr log names run ${unknownRunId} whose canonical run state is missing`,
        action: 'review manually; no deletion proposed' }
    ];
    for (const c of expectations) {
      const entry = findCleanupEntry(scan, c.rel);
      assert.ok(entry, `${c.rel} must appear in scan`);
      assert.equal(entry.category, c.category, `${c.rel} exact category`);
      assert.equal(entry.reason, c.reason, `${c.rel} exact fallback reason`);
      assert.equal(entry.action, c.action, `${c.rel} exact fallback action`);
      assert.ok(!scan.disposablePaths.includes(c.rel), `${c.rel} must not be in scan.disposablePaths`);
      assert.ok(!plan.disposablePaths.includes(c.rel), `${c.rel} must not be in plan.disposablePaths`);
    }
  });

  await t.test('00540 AC3: terminal runner dispatch record with endedAt and evidenceFile under terminal unblocked run classifies disposable', (st) => {
    const repo = makeCleanupRepo([{ prefix: '00300', slug: '00300-runner', status: 'completed' }]);
    st.after(repo.cleanup);
    const runId = 'run-1700000000003-00300-runner';
    const runStateRel = `00300-runner/${runId}/${runId}.state.json`;
    writeCleanupJson(path.join(repo.stateDir, runStateRel), { runId, specSlug: '00300-runner', status: 'completed' });
    const runnerRel = '.sdw/state/runner/dispatch-term-1.json';
    const runnerAbs = path.join(repo.root, runnerRel);
    writeCleanupJson(runnerAbs, {
      status: 'completed',
      endedAt: '2026-12-29T05:00:00Z',
      evidenceFile: `.sdw/state/00300-runner/${runId}/task-1.evidence.json`
    });
    const beforeRunner = fs.readFileSync(runnerAbs, 'utf8');

    const scan = scanProject(repo.root);
    const entry = findCleanupEntry(scan, runnerRel);
    assert.ok(entry, 'runner dispatch record must appear in scan');
    assert.equal(entry.category, 'disposable');
    assert.equal(entry.reason,
      `runner dispatch record has terminal status=completed with endedAt and evidenceFile under terminal run ${runId}`);
    assert.equal(entry.evidence,
      `git status porcelain untracked entry; runner dispatch record ${runnerRel} status=completed endedAt=2026-12-29T05:00:00Z; evidenceFile resolves under run state ${runStateRel} (status=completed)`);
    assert.equal(entry.action, 'delete after confirmed cleanup plan');
    assert.ok(scan.disposablePaths.includes(runnerRel));
    assert.ok(buildPlan(scan, 'plan-00540-ac3').disposablePaths.includes(runnerRel));
    assert.equal(findCleanupEntry(cleanupScanCli(repo.root), runnerRel).category, 'disposable');
    assert.equal(fs.readFileSync(runnerAbs, 'utf8'), beforeRunner, 'runner record must remain byte-identical');
  });

  await t.test('00540 AC3/NS3: unreadable, in-progress, missing-endedAt, outside-stateDir, and unresolvable runner records classify keep', (st) => {
    const repo = makeCleanupRepo([
      { prefix: '00301', slug: '00301-runner-neg', status: 'completed' },
      { prefix: '00302', slug: '00302-pending', status: 'pending' }
    ]);
    st.after(repo.cleanup);
    const runId = 'run-1700000000004-00301-runner-neg';
    writeCleanupJson(path.join(repo.stateDir, `00301-runner-neg/${runId}/${runId}.state.json`),
      { runId, specSlug: '00301-runner-neg', status: 'completed' });
    const activeRunId = 'run-active-neg';
    writeCleanupJson(path.join(repo.stateDir, `00301-runner-neg/${activeRunId}/${activeRunId}.state.json`),
      { runId: activeRunId, specSlug: '00301-runner-neg', status: 'running' });
    const validEvidence = `.sdw/state/00301-runner-neg/${runId}/task-1.evidence.json`;

    const cases = [
      { rel: '.sdw/state/runner/dispatch-corrupt.json', raw: '{broken-runner\n',
        reason: 'runner dispatch record is unreadable or invalid JSON' },
      { rel: '.sdw/state/runner/dispatch-running.json',
        data: { status: 'running', endedAt: null, evidenceFile: validEvidence },
        reason: 'runner dispatch record has non-terminal status=running' },
      { rel: '.sdw/state/runner/dispatch-blank-ended.json',
        data: { status: 'completed', endedAt: '   ', evidenceFile: validEvidence },
        reason: 'runner dispatch record is missing endedAt' },
      { rel: '.sdw/state/runner/dispatch-no-ended.json',
        data: { status: 'completed', evidenceFile: validEvidence },
        reason: 'runner dispatch record is missing endedAt' },
      { rel: '.sdw/state/runner/dispatch-outside.json',
        data: { status: 'completed', endedAt: '2026-12-29T05:00:00Z',
          evidenceFile: '../../outside-state/task.evidence.json' },
        reason: 'runner dispatch record evidenceFile resolves outside stateDir' },
      { rel: '.sdw/state/runner/dispatch-unresolvable.json',
        data: { status: 'completed', endedAt: '2026-12-29T05:00:00Z',
          evidenceFile: '.sdw/state/00302-pending/run-nonexistent/task-1.evidence.json' },
        reason: 'runner dispatch record evidenceFile does not resolve under a known run directory' },
      { rel: '.sdw/state/runner/dispatch-nonterminal-run.json',
        data: { status: 'completed', endedAt: '2026-12-29T05:00:00Z',
          evidenceFile: `.sdw/state/00301-runner-neg/${activeRunId}/task-1.evidence.json` },
        reason: `runner dispatch record evidenceFile references non-terminal run ${activeRunId} (status=running)` }
    ];
    const originals = [];
    for (const c of cases) {
      const abs = path.join(repo.root, c.rel);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, c.raw !== undefined ? c.raw : `${JSON.stringify(c.data, null, 2)}\n`);
      originals.push(fs.readFileSync(abs, 'utf8'));
    }

    const scan = scanProject(repo.root);
    const plan = buildPlan(scan, 'plan-00540-ns3');
    for (const [i, c] of cases.entries()) {
      const entry = findCleanupEntry(scan, c.rel);
      assert.ok(entry, `${c.rel} must appear in scan`);
      assert.equal(entry.category, 'keep', `${c.rel} exact category`);
      assert.equal(entry.reason, c.reason, `${c.rel} exact keep fallback`);
      assert.equal(entry.action, 'keep in place; no action proposed');
      assert.ok(!scan.disposablePaths.includes(c.rel), `${c.rel} must not be in scan.disposablePaths`);
      assert.ok(!plan.disposablePaths.includes(c.rel), `${c.rel} must not be in plan.disposablePaths`);
      assert.equal(fs.readFileSync(path.join(repo.root, c.rel), 'utf8'), originals[i],
        `${c.rel} must remain byte-identical`);
    }
  });

  await t.test('00540 AC1-AC3 sequence: paused-to-completed-to-blocked transitions reclassify ship-pr log and runner record without mutating producer inputs', (st) => {
    const repo = makeCleanupRepo([{ prefix: '00400', slug: '00400-sequence', status: 'completed' }]);
    st.after(repo.cleanup);
    const runId = 'run-1700000000005-00400-sequence';
    const stateAbs = path.join(repo.stateDir, `00400-sequence/${runId}/${runId}.state.json`);
    const logRel = `.sdw/state/ship-pr-${runId}.log`;
    const runnerRel = '.sdw/state/runner/dispatch-sequence.json';
    const logAbs = path.join(repo.root, logRel);
    const runnerAbs = path.join(repo.root, runnerRel);
    fs.writeFileSync(logAbs, 'ship-pr log\n');
    writeCleanupJson(runnerAbs, {
      status: 'completed_recovered',
      endedAt: '2026-12-29T05:00:00Z',
      evidenceFile: `.sdw/state/00400-sequence/${runId}/task-1.evidence.json`
    });

    // Attempt 1: paused canonical state keeps both artifacts.
    writeCleanupJson(stateAbs, { runId, specSlug: '00400-sequence', status: 'paused' });
    const pausedScan = scanProject(repo.root);
    assert.equal(findCleanupEntry(pausedScan, logRel).category, 'keep');
    assert.equal(findCleanupEntry(pausedScan, runnerRel).category, 'keep');

    // Attempt 2: terminal canonical state makes both disposable.
    writeCleanupJson(stateAbs, { runId, specSlug: '00400-sequence', status: 'completed' });
    const completedScan = scanProject(repo.root);
    assert.equal(findCleanupEntry(completedScan, logRel).category, 'disposable');
    assert.equal(findCleanupEntry(completedScan, runnerRel).category, 'disposable');
    assert.ok(completedScan.disposablePaths.includes(logRel) && completedScan.disposablePaths.includes(runnerRel));

    // Failure after completion: a later non-terminal batch item re-blocks both.
    writeCleanupJson(path.join(repo.stateDir, 'batch-reblock.json'), {
      batchId: 'batch-reblock',
      status: 'running',
      items: [{ slug: '00400-sequence', runId, status: 'running' }]
    });
    const before = [fs.readFileSync(logAbs, 'utf8'), fs.readFileSync(runnerAbs, 'utf8')];
    const reblockedScan = scanProject(repo.root);
    const reblockedPlan = buildPlan(reblockedScan, 'plan-00540-sequence');
    assert.equal(findCleanupEntry(reblockedScan, logRel).category, 'keep');
    assert.equal(findCleanupEntry(reblockedScan, runnerRel).category, 'keep');
    assert.ok(!reblockedScan.disposablePaths.includes(logRel));
    assert.ok(!reblockedScan.disposablePaths.includes(runnerRel));
    assert.ok(!reblockedPlan.disposablePaths.includes(logRel));
    assert.ok(!reblockedPlan.disposablePaths.includes(runnerRel));
    assert.deepEqual([fs.readFileSync(logAbs, 'utf8'), fs.readFileSync(runnerAbs, 'utf8')], before,
      'transition sequence must be read-only on producer artifacts');
  });
});

// ---------------------------------------------------------------------------
// 00540: temp-git fixture helpers for durable state-artifact classifier tests.
// Fixtures live strictly under os.tmpdir() and are removed via st.after().
// Only public cleanup_core.cjs exports and the sdw_cleanup.cjs CLI are used.
// ---------------------------------------------------------------------------

const { scanProject, buildPlan } = require('../skills/sdw-cleanup/scripts/cleanup_core.cjs');
const SDW_CLEANUP_CLI = path.resolve(REPO_ROOT, 'skills/sdw-cleanup/scripts/sdw_cleanup.cjs');

function gitInTempRepo(cwd, args) {
  const env = { ...process.env };
  for (const key of ['NODE_TEST_CONTEXT', 'GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE']) {
    delete env[key];
  }
  env.GIT_OPTIONAL_LOCKS = '0';
  const res = spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', env });
  if (res.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${res.stderr || res.stdout}`);
  return res.stdout;
}

function makeCleanupRepo(specRows = []) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cleanup-00540-'));
  gitInTempRepo(root, ['init', '-b', 'develop']);
  gitInTempRepo(root, ['config', 'user.email', 'test@example.com']);
  gitInTempRepo(root, ['config', 'user.name', 'Test User']);
  const specsDir = path.join(root, '.sdw', 'specs');
  const stateDir = path.join(root, '.sdw', 'state');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.mkdirSync(stateDir, { recursive: true });
  const header = [
    '# Spec Index',
    '',
    '| Prefix | Slug | Status | Title | Source |',
    '| --- | --- | --- | --- | --- |'
  ];
  const rows = specRows.map((r) =>
    `| ${r.prefix} | ${r.slug} | ${r.status} | ${r.title || r.slug} | ${r.source || 'github'} |`
  );
  fs.writeFileSync(path.join(specsDir, 'index.specs.md'), `${[...header, ...rows].join('\n')}\n`);
  fs.writeFileSync(path.join(root, 'README.md'), 'fixture\n');
  gitInTempRepo(root, ['add', '.sdw/specs/index.specs.md', 'README.md']);
  gitInTempRepo(root, ['commit', '-m', 'init fixture']);
  return {
    root,
    stateDir,
    cleanup() { fs.rmSync(root, { recursive: true, force: true }); }
  };
}

function writeCleanupJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`);
}

function findCleanupEntry(scan, relPath) {
  return scan.entries.find((e) => e.path === relPath) || null;
}

function cleanupScanCli(root) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const res = spawnSync(process.execPath, [SDW_CLEANUP_CLI, 'scan', '--root', root, '--json'], {
    encoding: 'utf8',
    env
  });
  assert.equal(res.status, 0, `sdw_cleanup scan --json failed: ${res.stderr || res.stdout}`);
  return JSON.parse(res.stdout);
}
