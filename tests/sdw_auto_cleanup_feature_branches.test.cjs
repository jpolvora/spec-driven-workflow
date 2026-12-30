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
    assertTokens(queueEntry.reason, [/batch/i, /\bcompleted\b/i, /\bterminal\b/i, /\b1\b/, /\bqueue\b/i], `${queueRel} reason`);
    assertTokens(queueEntry.evidence, [queueRel, /batch/i, /\bcompleted\b/i, /\bterminal\b/i, /\b1\b/, /\bqueue\b/i], `${queueRel} evidence`);
    assert.equal(queueEntry.action, 'delete after confirmed cleanup plan');
    assert.equal(itemsEntry.category, 'disposable');
    assertTokens(itemsEntry.reason, [/batch/i, /\bdone\b/i, /\bterminal\b/i, /\b1\b/, /\bitems\b/i], `${itemsRel} reason`);
    assertTokens(itemsEntry.evidence, [itemsRel, /batch/i, /\bdone\b/i, /\bterminal\b/i, /\b1\b/, /\bitems\b/i], `${itemsRel} evidence`);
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
        reasonTokens: [/batch/i, /unreadable|invalid|parse|json/i] },
      { rel: '.sdw/state/batch-no-list.json', data: { batchId: 'batch-no-list', status: 'completed' },
        reasonTokens: [/batch/i, /\bqueue\b/i, /\bitems\b/i] },
      { rel: '.sdw/state/batch-running.json',
        data: { batchId: 'batch-running', status: 'running', queue: [{ status: 'completed' }] },
        reasonTokens: [/batch/i, /\brunning\b/i, /non-terminal/i] },
      { rel: '.sdw/state/batch-partial.json',
        data: { batchId: 'batch-partial', status: 'completed', items: [
          { slug: '00100-alpha', status: 'completed' },
          { slug: '00101-beta', status: 'running' }
        ] },
        reasonTokens: [/batch/i, /non-terminal/i, '00101-beta', /\brunning\b/i] },
      { rel: '.sdw/state/batch-missing-item-status.json',
        data: { batchId: 'batch-missing-item-status', status: 'completed', queue: [{}] },
        reasonTokens: [/batch/i, /non-terminal/i, /missing|unknown/i] }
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
      assertTokens(entry.reason, c.reasonTokens, `${c.rel} keep reason`);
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
    assertTokens(entry.reason, [/ship-pr/i, /\bterminal\b/i, runId, /\bcompleted\b/i], `${logRel} reason`);
    assertTokens(entry.evidence, [/run state/i, runStateRel, runId, /\bterminal\b/i, /\bcompleted\b/i], `${logRel} evidence`);
    assert.equal(entry.action, 'delete after confirmed cleanup plan');
    assert.ok(scan.disposablePaths.includes(logRel));
    assert.ok(buildPlan(scan, 'plan-00540-ac2').disposablePaths.includes(logRel));
    assert.equal(findCleanupEntry(cleanupScanCli(repo.root), logRel).category, 'disposable');
    assert.equal(fs.readFileSync(logAbs, 'utf8'), beforeLog, 'ship-pr log must remain byte-identical');
  });

  // 00547 AC1/AC2: missing-run-state cases are isolated in their own repos
  // with no blocking batch or non-terminal run state for the same slug, so
  // the verdict proves the missing-state contract itself (00539 registry-
  // completed fallback) rather than a same-slug blocker.
  await t.test('00547 AC1: ship-pr log with missing canonical run state and no blocking batch classifies disposable via registry-completed fallback for a completed specification', (st) => {
    const repo = makeCleanupRepo([{ prefix: '00200', slug: '00200-done', status: 'completed' }]);
    st.after(repo.cleanup);
    // Isolation: no canonical run state and no batch manifest are written.
    const runId = 'run-1700000000000-00200-done';
    const logRel = `.sdw/state/ship-pr-${runId}.log`;
    const logAbs = path.join(repo.root, logRel);
    fs.writeFileSync(logAbs, 'orphan log for completed spec\n');
    const beforeLog = fs.readFileSync(logAbs, 'utf8');

    const scan = scanProject(repo.root);
    const entry = findCleanupEntry(scan, logRel);
    assert.ok(entry, 'ship-pr log must appear in scan');
    assert.equal(entry.category, 'disposable', `${logRel} must classify disposable via the registry-completed fallback`);
    assertTokens(entry.reason, [/ship-pr/i, /registry-completed fallback/i, /\bcompleted\b/i, '00200-done', runId, /no canonical run state/i], `${logRel} reason`);
    assertTokens(entry.evidence, [/registry-completed fallback/i, /index\.specs\.md/, /status=completed/i, '00200-done', runId, /no canonical run state/i], `${logRel} evidence`);
    assert.equal(entry.action, 'delete after confirmed cleanup plan');
    assert.ok(scan.disposablePaths.includes(logRel));
    assert.ok(buildPlan(scan, 'plan-00547-ac1').disposablePaths.includes(logRel));
    assert.equal(findCleanupEntry(cleanupScanCli(repo.root), logRel).category, 'disposable');
    assert.equal(fs.readFileSync(logAbs, 'utf8'), beforeLog, 'ship-pr log must remain byte-identical');
  });

  await t.test('00547 AC2/NS2: ship-pr logs with missing canonical run state for pending or unknown specifications classify warn with no blocking artifact', (st) => {
    const repo = makeCleanupRepo([
      { prefix: '00201', slug: '00201-pend', status: 'pending' },
      { prefix: '00202', slug: '00202-done-spec', status: 'completed' }
    ]);
    st.after(repo.cleanup);
    // Isolation: no canonical run states and no batch manifests are written,
    // so warn cannot be produced by a same-slug blocker (AC2).
    const pendingRunId = 'run-1700000000001-00201-pend';
    const pendingLogRel = `.sdw/state/ship-pr-${pendingRunId}.log`;
    fs.writeFileSync(path.join(repo.root, pendingLogRel), 'pending orphan log\n');

    const unknownRunId = 'run-1700000000004-unregistered-spec';
    const unknownLogRel = `.sdw/state/ship-pr-${unknownRunId}.log`;
    fs.writeFileSync(path.join(repo.root, unknownLogRel), 'unknown run log\n');

    const scan = scanProject(repo.root);
    const plan = buildPlan(scan, 'plan-00547-ac2-missing');
    const expectations = [
      { rel: pendingLogRel, runId: pendingRunId },
      { rel: unknownLogRel, runId: unknownRunId }
    ];
    for (const c of expectations) {
      const entry = findCleanupEntry(scan, c.rel);
      assert.ok(entry, `${c.rel} must appear in scan`);
      assert.equal(entry.category, 'warn', `${c.rel} exact category`);
      assertTokens(entry.reason, [/ship-pr/i, c.runId, /canonical run state/i, /missing/i], `${c.rel} reason`);
      assert.equal(entry.action, 'review manually; no deletion proposed', `${c.rel} exact action`);
      assert.ok(!scan.disposablePaths.includes(c.rel), `${c.rel} must not be in scan.disposablePaths`);
      assert.ok(!plan.disposablePaths.includes(c.rel), `${c.rel} must not be in plan.disposablePaths`);
    }
  });

  await t.test('00547 AC2/NS2: ship-pr log naming a paused run state classifies keep in an isolated repo with no batch', (st) => {
    const repo = makeCleanupRepo([{ prefix: '00201', slug: '00201-done-spec', status: 'completed' }]);
    st.after(repo.cleanup);
    const pausedRunId = 'run-1700000000001-00201-done-spec';
    writeCleanupJson(path.join(repo.stateDir, `00201-done-spec/${pausedRunId}/${pausedRunId}.state.json`),
      { runId: pausedRunId, specSlug: '00201-done-spec', status: 'paused' });
    const pausedLogRel = `.sdw/state/ship-pr-${pausedRunId}.log`;
    fs.writeFileSync(path.join(repo.root, pausedLogRel), 'paused log\n');

    const scan = scanProject(repo.root);
    const entry = findCleanupEntry(scan, pausedLogRel);
    assert.ok(entry, 'paused ship-pr log must appear in scan');
    assert.equal(entry.category, 'keep');
    assertTokens(entry.reason, [/ship-pr/i, /non-terminal/i, pausedRunId, /\bpaused\b/i], `${pausedLogRel} reason`);
    assert.equal(entry.action, 'keep in place; no action proposed');
    assert.ok(!scan.disposablePaths.includes(pausedLogRel));
    assert.ok(!buildPlan(scan, 'plan-00547-ac2-paused').disposablePaths.includes(pausedLogRel));
  });

  await t.test('00547 AC2/NS2: batch-blocked completed ship-pr log classifies keep and never disposable in an isolated repo', (st) => {
    const repo = makeCleanupRepo([{ prefix: '00201', slug: '00201-done-spec', status: 'completed' }]);
    st.after(repo.cleanup);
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

    const scan = scanProject(repo.root);
    const entry = findCleanupEntry(scan, blockedLogRel);
    assert.ok(entry, 'batch-blocked ship-pr log must appear in scan');
    assert.equal(entry.category, 'keep');
    assertTokens(entry.reason, [/ship-pr/i, /non-terminal|blocked/i, blockedRunId, /\bcompleted\b/i], `${blockedLogRel} reason`);
    assert.equal(entry.action, 'keep in place; no action proposed');
    assert.ok(!scan.disposablePaths.includes(blockedLogRel), 'batch-blocked log must never be disposable');
    assert.ok(!buildPlan(scan, 'plan-00547-ac2-blocked').disposablePaths.includes(blockedLogRel));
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
    assertTokens(entry.reason, [/runner/i, /\bterminal\b/i, /\bcompleted\b/i, /endedAt/i, /evidenceFile/i, runId], `${runnerRel} reason`);
    assertTokens(entry.evidence, [/runner/i, runnerRel, /\bcompleted\b/i, '2026-12-29T05:00:00Z', /evidenceFile/i, runStateRel], `${runnerRel} evidence`);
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
        reasonTokens: [/runner/i, /unreadable|invalid|parse|json/i] },
      { rel: '.sdw/state/runner/dispatch-running.json',
        data: { status: 'running', endedAt: null, evidenceFile: validEvidence },
        reasonTokens: [/runner/i, /non-terminal/i, /\brunning\b/i] },
      { rel: '.sdw/state/runner/dispatch-blank-ended.json',
        data: { status: 'completed', endedAt: '   ', evidenceFile: validEvidence },
        reasonTokens: [/runner/i, /endedAt/i, /missing|empty|no\b/i] },
      { rel: '.sdw/state/runner/dispatch-no-ended.json',
        data: { status: 'completed', evidenceFile: validEvidence },
        reasonTokens: [/runner/i, /endedAt/i, /missing|empty|no\b/i] },
      { rel: '.sdw/state/runner/dispatch-outside.json',
        data: { status: 'completed', endedAt: '2026-12-29T05:00:00Z',
          evidenceFile: '../../outside-state/task.evidence.json' },
        reasonTokens: [/runner/i, /evidenceFile/i, /outside/i, /stateDir/i] },
      { rel: '.sdw/state/runner/dispatch-unresolvable.json',
        data: { status: 'completed', endedAt: '2026-12-29T05:00:00Z',
          evidenceFile: '.sdw/state/00302-pending/run-nonexistent/task-1.evidence.json' },
        reasonTokens: [/runner/i, /evidenceFile/i, /resolv|match|known|canonical/i, /\brun\b/i] },
      { rel: '.sdw/state/runner/dispatch-nonterminal-run.json',
        data: { status: 'completed', endedAt: '2026-12-29T05:00:00Z',
          evidenceFile: `.sdw/state/00301-runner-neg/${activeRunId}/task-1.evidence.json` },
        reasonTokens: [/runner/i, /evidenceFile/i, /non-terminal/i, activeRunId, /\brunning\b/i] }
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
      assertTokens(entry.reason, c.reasonTokens, `${c.rel} keep reason`);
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

  await t.test('00540 AC4: scm-created receipts resolving uniquely by slug, provider-id, or title classify disposable', (st) => {
    const repo = makeCleanupRepo([
      { prefix: '00500', slug: '00500-done', status: 'completed', title: 'Done Spec', source: 'github' },
      { prefix: '00501', slug: '00501-archived', status: 'archived', title: 'Archived Spec', source: 'github' }
    ]);
    st.after(repo.cleanup);
    const slugRel = '.sdw/state/scm-created/receipt-slug.json';
    const providerRel = '.sdw/state/scm-created/receipt-provider.json';
    const titleRel = '.sdw/state/scm-created/receipt-title.json';
    const slugAbs = path.join(repo.root, slugRel);
    const providerAbs = path.join(repo.root, providerRel);
    const titleAbs = path.join(repo.root, titleRel);
    writeCleanupJson(slugAbs, { specSlug: '00500-done', provider: 'github', id: '500', title: 'Done Spec' });
    // Producer shape from skills/sdw-spec/scripts/spec_creator.cjs finalizeRecordedRemoteIssue.
    writeCleanupJson(providerAbs, {
      version: 2, provider: 'github', title: 'Archived Spec', body: 'issue body',
      status: 'created', itemTitle: 'Archived Spec', id: '501', url: '', state: 'closed',
      createdAt: '2026-12-29T00:00:00.000Z'
    });
    writeCleanupJson(titleAbs, {
      version: 2, provider: 'gitlab', title: 'Done Spec', body: 'other body',
      status: 'created', itemTitle: 'Done Spec', id: '999999', url: '', state: 'open',
      createdAt: '2026-12-29T00:00:00.000Z'
    });
    const before = [fs.readFileSync(slugAbs, 'utf8'), fs.readFileSync(providerAbs, 'utf8'), fs.readFileSync(titleAbs, 'utf8')];

    const scan = scanProject(repo.root);
    const plan = buildPlan(scan, 'plan-00540-ac4');
    const slugEntry = findCleanupEntry(scan, slugRel);
    const providerEntry = findCleanupEntry(scan, providerRel);
    const titleEntry = findCleanupEntry(scan, titleRel);
    assert.ok(slugEntry && providerEntry && titleEntry, 'all three receipts must appear in scan');
    assert.equal(slugEntry.category, 'disposable');
    assertTokens(slugEntry.reason, [/scm-created/i, /\bcompleted\b/i, '00500-done', /registry/i], `${slugRel} reason`);
    assertTokens(slugEntry.evidence, [slugRel, /\bslug\b/i, '00500-done', /index\.specs\.md|registry/i, /\bcompleted\b/i], `${slugRel} evidence`);
    assert.equal(slugEntry.action, 'delete after confirmed cleanup plan');
    assert.equal(providerEntry.category, 'disposable');
    assertTokens(providerEntry.reason, [/scm-created/i, /\barchived\b/i, '00501-archived', /registry/i], `${providerRel} reason`);
    assertTokens(providerEntry.evidence, [providerRel, /\bgithub\b/i, /\b501\b/, '00501-archived', /index\.specs\.md|registry/i, /\barchived\b/i], `${providerRel} evidence`);
    assert.equal(providerEntry.action, 'delete after confirmed cleanup plan');
    assert.equal(titleEntry.category, 'disposable');
    assertTokens(titleEntry.reason, [/scm-created/i, /\bcompleted\b/i, '00500-done', /registry/i], `${titleRel} reason`);
    assertTokens(titleEntry.evidence, [titleRel, /\btitle\b/i, '00500-done', /index\.specs\.md|registry/i, /\bcompleted\b/i], `${titleRel} evidence`);
    assert.equal(titleEntry.action, 'delete after confirmed cleanup plan');
    for (const rel of [slugRel, providerRel, titleRel]) {
      assert.ok(scan.disposablePaths.includes(rel) && plan.disposablePaths.includes(rel), `${rel} must be in scan and plan disposablePaths`);
      assert.equal(findCleanupEntry(cleanupScanCli(repo.root), rel).category, 'disposable');
    }
    assert.deepEqual([fs.readFileSync(slugAbs, 'utf8'), fs.readFileSync(providerAbs, 'utf8'), fs.readFileSync(titleAbs, 'utf8')], before,
      'scan, buildPlan, and CLI must not mutate producer receipts');
  });

  await t.test('00540 AC4/NS4: unreadable, stale-slug, pending, and blocked receipts classify keep; unresolvable or ambiguous receipts classify warn', (st) => {
    const repo = makeCleanupRepo([
      { prefix: '00510', slug: '00510-complete', status: 'completed', title: 'Complete Ten', source: 'github' },
      { prefix: '00511', slug: '00511-pending', status: 'pending', title: 'Pending Eleven', source: 'github' },
      { prefix: '00514', slug: '00514-dup-a', status: 'completed', title: 'Unique A', source: 'github' },
      { prefix: '00514', slug: '00514-dup-b', status: 'completed', title: 'Unique B', source: 'github' },
      { prefix: '00520', slug: '00520-dup-title-a', status: 'completed', title: 'Shared Title', source: 'github' },
      { prefix: '00521', slug: '00520-dup-title-b', status: 'completed', title: 'Shared Title', source: 'github' }
    ]);
    st.after(repo.cleanup);
    const blockedRunId = 'run-1700000000010-00510-complete';
    writeCleanupJson(path.join(repo.stateDir, `00510-complete/${blockedRunId}/${blockedRunId}.state.json`),
      { runId: blockedRunId, specSlug: '00510-complete', status: 'running' });
    const cases = [
      { rel: '.sdw/state/scm-created/receipt-corrupt.json', raw: '{bad-receipt\n',
        category: 'keep',
        reasonTokens: [/scm-created/i, /unreadable|invalid|parse|json/i],
        evidenceTokens: (rel) => [rel, /scm-created/i, /parse|unreadable|invalid/i],
        action: 'keep in place; no action proposed' },
      { rel: '.sdw/state/scm-created/receipt-pending.json',
        data: { specSlug: '00511-pending', provider: 'github', id: '511' },
        category: 'keep',
        reasonTokens: [/scm-created/i, /non-terminal/i, '00511-pending', /\bpending\b/i],
        evidenceTokens: (rel) => [rel, /\bslug\b/i, '00511-pending', /index\.specs\.md|registry/i, /\bpending\b/i],
        action: 'keep in place; no action proposed' },
      { rel: '.sdw/state/scm-created/receipt-blocked.json',
        data: { specSlug: '00510-complete' },
        category: 'keep',
        reasonTokens: [/scm-created/i, '00510-complete', /non-terminal|blocked/i, /\brun\b/i],
        evidenceTokens: (rel) => [rel, /\bslug\b/i, '00510-complete', /\bcompleted\b/i, /blocked|non-terminal/i],
        action: 'keep in place; no action proposed' },
      { rel: '.sdw/state/scm-created/receipt-missing-slug.json',
        data: { specSlug: '00999-stale', provider: 'github', id: '999', title: 'No Such Spec' },
        category: 'keep',
        reasonTokens: [/scm-created/i, /missing|absent/i, '00999-stale'],
        evidenceTokens: (rel) => [rel, '00999-stale', /index\.specs\.md|registry/i],
        action: 'keep in place; no action proposed' },
      { rel: '.sdw/state/scm-created/receipt-no-ref.json',
        data: { version: 2, provider: 'github', status: 'created', createdAt: '2026-12-29T00:00:00.000Z' },
        category: 'warn',
        reasonTokens: [/scm-created/i, /unresolvable|no resolvable|no .*reference/i],
        evidenceTokens: (rel) => [rel, /scm-created/i, /index\.specs\.md|registry/i],
        action: 'review manually; no deletion proposed' },
      { rel: '.sdw/state/scm-created/receipt-ambiguous-id.json',
        data: { provider: 'github', id: '514' },
        category: 'warn',
        reasonTokens: [/scm-created/i, /\bgithub\b/i, /\b514\b/, /multiple|ambiguous/i],
        evidenceTokens: (rel) => [rel, /\bgithub\b/i, /\b514\b/, /multiple|ambiguous/i, /\b2\b/],
        action: 'review manually; no deletion proposed' },
      { rel: '.sdw/state/scm-created/receipt-ambiguous-title.json',
        data: { title: 'Shared Title' },
        category: 'warn',
        reasonTokens: [/scm-created/i, /\btitle\b/i, /multiple|ambiguous/i],
        evidenceTokens: (rel) => [rel, /\btitle\b/i, /multiple|ambiguous/i, /\b2\b/],
        action: 'review manually; no deletion proposed' }
    ];
    const originals = [];
    for (const c of cases) {
      const abs = path.join(repo.root, c.rel);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, c.raw !== undefined ? c.raw : `${JSON.stringify(c.data, null, 2)}\n`);
      originals.push(fs.readFileSync(abs, 'utf8'));
    }

    const scan = scanProject(repo.root);
    const plan = buildPlan(scan, 'plan-00540-ns4');
    const cli = cleanupScanCli(repo.root);
    for (const [i, c] of cases.entries()) {
      const entry = findCleanupEntry(scan, c.rel);
      assert.ok(entry, `${c.rel} must appear in scan`);
      assert.equal(entry.category, c.category, `${c.rel} exact category`);
      assertTokens(entry.reason, c.reasonTokens, `${c.rel} fallback reason`);
      if (c.evidenceTokens) assertTokens(entry.evidence, c.evidenceTokens(c.rel), `${c.rel} evidence`);
      assert.equal(entry.action, c.action, `${c.rel} exact fallback action`);
      assert.equal(findCleanupEntry(cli, c.rel).category, c.category, `${c.rel} CLI category`);
      assert.ok(!scan.disposablePaths.includes(c.rel), `${c.rel} must not be in scan.disposablePaths`);
      assert.ok(!plan.disposablePaths.includes(c.rel), `${c.rel} must not be in plan.disposablePaths`);
      assert.equal(fs.readFileSync(path.join(repo.root, c.rel), 'utf8'), originals[i],
        `${c.rel} must remain byte-identical`);
    }
  });

  await t.test('00540 AC4 sequence: pending-to-completed-to-blocked-to-unblocked receipt transitions without mutating the receipt', (st) => {
    const repo = makeCleanupRepo([{ prefix: '00530', slug: '00530-live', status: 'pending', title: 'Live Thirty', source: 'github' }]);
    st.after(repo.cleanup);
    const indexAbs = path.join(repo.root, '.sdw', 'specs', 'index.specs.md');
    const receiptRel = '.sdw/state/scm-created/receipt-sequence.json';
    const receiptAbs = path.join(repo.root, receiptRel);
    const stateAbs = path.join(repo.stateDir, '00530-live/run-seq-1/run-seq-1.state.json');
    writeCleanupJson(receiptAbs, { specSlug: '00530-live' });
    const before = fs.readFileSync(receiptAbs, 'utf8');

    // Attempt 1: pending registry row keeps the receipt.
    const pendingEntry = findCleanupEntry(scanProject(repo.root), receiptRel);
    assert.equal(pendingEntry.category, 'keep');
    assertTokens(pendingEntry.reason, [/scm-created/i, /non-terminal/i, '00530-live', /\bpending\b/i], 'pending receipt reason');

    // Attempt 2: completed registry row makes the receipt disposable.
    fs.writeFileSync(indexAbs, fs.readFileSync(indexAbs, 'utf8').replace('| pending |', '| completed |'));
    const completedEntry = findCleanupEntry(scanProject(repo.root), receiptRel);
    assert.equal(completedEntry.category, 'disposable');
    assertTokens(completedEntry.reason, [/scm-created/i, /\bcompleted\b/i, '00530-live', /registry/i], 'completed receipt reason');

    // Failure after completion: a non-terminal run re-blocks the receipt.
    writeCleanupJson(stateAbs, { runId: 'run-seq-1', specSlug: '00530-live', status: 'running' });
    const blocked = scanProject(repo.root);
    const blockedEntry = findCleanupEntry(blocked, receiptRel);
    assert.equal(blockedEntry.category, 'keep');
    assertTokens(blockedEntry.reason, [/scm-created/i, '00530-live', /non-terminal|blocked/i, /\brun\b/i], 'blocked receipt reason');
    assert.ok(!blocked.disposablePaths.includes(receiptRel));
    assert.ok(!buildPlan(blocked, 'plan-00540-ac4-seq').disposablePaths.includes(receiptRel));

    // Attempt 3: canonical terminal run state unblocks it again.
    writeCleanupJson(stateAbs, { runId: 'run-seq-1', specSlug: '00530-live', status: 'completed' });
    const unblocked = scanProject(repo.root);
    assert.equal(findCleanupEntry(unblocked, receiptRel).category, 'disposable');
    assert.ok(unblocked.disposablePaths.includes(receiptRel));
    assert.equal(fs.readFileSync(receiptAbs, 'utf8'), before,
      'receipt transition sequence must be read-only on the producer receipt');
  });

  await t.test('00540 AC5/NS5: stateDir symlinks escaping the project root classify warn and applyPlan refuses deletion without modifying external targets', (st) => {
    const repo = makeCleanupRepo([{ prefix: '00600', slug: '00600-done', status: 'completed' }]);
    st.after(repo.cleanup);
    const external = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cleanup-00540-external-'));
    st.after(() => fs.rmSync(external, { recursive: true, force: true }));
    const targetAbs = path.join(external, 'outside-target.json');
    const targetContent = '{"do":"not delete"}\n';
    fs.writeFileSync(targetAbs, targetContent);
    const links = [
      '.sdw/state/batch-done.json',
      '.sdw/state/ship-pr-run-1.log',
      '.sdw/state/runner/dispatch-escape.json',
      '.sdw/state/scm-created/receipt-escape.json'
    ];
    for (const rel of links) {
      const abs = path.join(repo.root, rel);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.symlinkSync(targetAbs, abs);
    }

    const scan = scanProject(repo.root);
    const cli = cleanupScanCli(repo.root);
    for (const rel of links) {
      const entry = findCleanupEntry(scan, rel);
      assert.ok(entry, `${rel} must appear in scan`);
      assert.equal(entry.category, 'warn', `${rel} exact category`);
      assertTokens(entry.reason, [/symlink/i, /outside/i, /root/i], `${rel} reason`);
      assertTokens(entry.evidence, [/symlink/i, /outside/i, /root/i], `${rel} evidence`);
      assert.equal(entry.action, 'review manually; no deletion proposed', `${rel} exact action`);
      assert.equal(findCleanupEntry(cli, rel).category, 'warn', `${rel} CLI category`);
      assert.ok(!scan.disposablePaths.includes(rel), `${rel} must not be in scan.disposablePaths`);
    }

    const craftedEntries = links.map((rel) => ({
      path: rel, category: 'disposable', reason: 'crafted', evidence: 'crafted',
      action: 'delete after confirmed cleanup plan', proposedAction: 'delete after confirmed cleanup plan'
    }));
    const crafted = writePlan({
      planId: 'plan-00540-ac5-escape', entries: craftedEntries,
      disposablePaths: craftedEntries.map((e) => e.path)
    }, repo.stateDir);
    assertCleanupRefusal(
      () => applyPlan(crafted, { yes: true }, { root: repo.root, stateDir: repo.stateDir, scan: scanProject(repo.root) }),
      [links[0], /refused/i, /\bwarn\b/i, /symlink/i]
    );
    assert.equal(fs.readFileSync(targetAbs, 'utf8'), targetContent, 'external target stays byte-identical');
    for (const rel of links) {
      assert.equal(fs.lstatSync(path.join(repo.root, rel)).isSymbolicLink(), true, `${rel} symlink must stay intact`);
    }

    // Even if a caller supplies a scan misclassifying the symlinks as disposable,
    // applyPlan's confinement gate refuses the deletion.
    const spoofedScan = {
      ...scanProject(repo.root),
      entries: craftedEntries.map((e) => ({ ...e, risk: 'low: disposable with positive evidence' }))
    };
    assertCleanupRefusal(
      () => applyPlan(crafted, { yes: true }, { root: repo.root, stateDir: repo.stateDir, scan: spoofedScan }),
      [links[0], /refused/i, /symlink/i, /confinement|outside/i]
    );
    assert.equal(fs.readFileSync(targetAbs, 'utf8'), targetContent, 'external target stays byte-identical');
  });

  await t.test('00540 AC6/NS6/INV3: repeated scanProject JSON is byte-identical, POSIX-sorted, and never classifies unknown, old-mtime, cleanup-plans, or verify entries disposable', (st) => {
    const repo = makeCleanupRepo([
      { prefix: '00700', slug: '00700-done', status: 'completed', title: 'Done Seven', source: 'github' }
    ]);
    st.after(repo.cleanup);
    const oldBatchRel = '.sdw/state/batch-old.json';
    const terminalBatchRel = '.sdw/state/batch-terminal.json';
    const planRel = '.sdw/state/cleanup-plans/plan-00540-ac6.json';
    const logRel = '.sdw/state/ship-pr-run-1700000000007.log';
    const unknownRel = '.sdw/state/unknown-legacy.dat';
    const verifyRel = '.sdw/verify/verify-report.json';
    const writeFixture = (rel, content) => {
      const abs = path.join(repo.root, rel);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, content);
      return abs;
    };
    const oldBatchAbs = writeFixture(oldBatchRel, '{"batchId":"batch-old","status":"running","queue":[{"status":"running"}]}\n');
    const terminalBatchAbs = writeFixture(terminalBatchRel, '{"batchId":"batch-terminal","status":"completed","queue":[{"status":"completed"}]}\n');
    writeFixture(planRel, '{"planId":"plan-00540-ac6","entries":[]}\n');
    writeCleanupJson(path.join(repo.stateDir, '00700-done/run-1700000000007/run-1700000000007.state.json'),
      { runId: 'run-1700000000007', specSlug: '00700-done', status: 'completed' });
    writeFixture(logRel, 'ship-pr log\n');
    const unknownAbs = writeFixture(unknownRel, 'legacy unknown\n');
    writeFixture(verifyRel, '{"ok":true}\n');
    const oldMtime = new Date('2000-01-01T00:00:00Z');
    for (const abs of [oldBatchAbs, terminalBatchAbs, unknownAbs, path.join(repo.root, planRel), path.join(repo.root, verifyRel)]) {
      fs.utimesSync(abs, oldMtime, oldMtime);
    }

    const first = scanProject(repo.root);
    const second = scanProject(repo.root);
    const firstJson = JSON.stringify(first);
    assert.equal(firstJson, JSON.stringify(second), 'unchanged repo produces byte-identical scan JSON');
    assert.equal(cleanupScanCliRaw(repo.root), `${JSON.stringify(first, null, 2)}\n`,
      'sdw_cleanup scan --json emits byte-identical output to scanProject');

    const paths = first.entries.map((e) => e.path);
    assert.deepEqual(paths, [...paths].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
      'scan entries are sorted by project-relative POSIX path');
    assert.ok(paths.every((p) => !p.includes('\\')), 'scan paths use POSIX separators');
    const fixtureSet = new Set([oldBatchRel, terminalBatchRel, planRel, logRel, unknownRel, verifyRel]);
    assert.deepEqual(paths.filter((p) => fixtureSet.has(p)),
      [oldBatchRel, terminalBatchRel, planRel, logRel, unknownRel, verifyRel],
      'POSIX ordering is independent of backdated mtimes and directory traversal order');

    const expectations = [
      { rel: oldBatchRel, category: 'keep',
        reasonTokens: [/batch/i, /\brunning\b/i, /non-terminal/i],
        action: 'keep in place; no action proposed' },
      { rel: planRel, category: 'keep',
        reasonTokens: [/cleanup plan/i, /cleanup-plans/i],
        action: 'keep in place; no action proposed' },
      { rel: unknownRel, category: 'warn',
        reasonTokens: [/unknown|no known/i, /disposable/i],
        action: 'review manually; no deletion proposed' },
      { rel: verifyRel, category: 'warn',
        reasonTokens: [/untracked|no known/i, /disposable/i],
        action: 'review manually; no deletion proposed' }
    ];
    const plan = buildPlan(first, 'plan-00540-ac6');
    for (const c of expectations) {
      const entry = findCleanupEntry(first, c.rel);
      assert.ok(entry, `${c.rel} must appear in scan`);
      assert.equal(entry.category, c.category, `${c.rel} exact category`);
      assertTokens(entry.reason, c.reasonTokens, `${c.rel} reason`);
      assert.equal(entry.action, c.action, `${c.rel} exact action`);
      assert.ok(!first.disposablePaths.includes(c.rel), `${c.rel} must never classify disposable`);
      assert.ok(!plan.disposablePaths.includes(c.rel), `${c.rel} must not appear in the plan`);
    }
    assert.ok(first.disposablePaths.includes(terminalBatchRel) && first.disposablePaths.includes(logRel),
      'positive-evidence artifacts remain disposable with backdated neighbors');

    // Invert relative mtimes without changing content: JSON stays byte-identical.
    const recentMtime = new Date('2099-01-01T00:00:00Z');
    fs.utimesSync(unknownAbs, recentMtime, recentMtime);
    fs.utimesSync(terminalBatchAbs, oldMtime, oldMtime);
    assert.equal(JSON.stringify(scanProject(repo.root)), firstJson,
      'changing mtimes cannot affect scan JSON bytes, order, or categories');
    assert.equal(cleanupScanCliRaw(repo.root), `${JSON.stringify(first, null, 2)}\n`,
      'CLI scan JSON stays byte-identical after mtime inversion');
  });

  // -------------------------------------------------------------------------
  // 00540 AC7/NS7/INV5: stale-plan refusal and partial-apply replay.
  // -------------------------------------------------------------------------

  await t.test('00540 AC7/NS7/INV5: a plan written before a run-state or batch status transition refuses the apply before deleting any path', (st) => {
    const repo = makeCleanupRepo([{ prefix: '00800', slug: '00800-alpha', status: 'completed' }]);
    st.after(repo.cleanup);
    const runId = 'run-1700000000800-00800-alpha';
    const runStateRel = `00800-alpha/${runId}/${runId}.state.json`;
    const runStateProjectRel = `.sdw/state/${runStateRel}`;
    const runStateAbs = path.join(repo.stateDir, runStateRel);
    const terminalRunState = { runId, specSlug: '00800-alpha', status: 'completed' };
    const runningRunState = { runId, specSlug: '00800-alpha', status: 'running' };
    writeCleanupJson(runStateAbs, terminalRunState);
    const logRel = `.sdw/state/ship-pr-${runId}.log`;
    const logAbs = path.join(repo.root, logRel);
    fs.writeFileSync(logAbs, 'ship-pr finished\n');
    const logBefore = fs.readFileSync(logAbs, 'utf8');
    const batchRel = '.sdw/state/batch-transition.json';
    const batchAbs = path.join(repo.root, batchRel);
    const terminalBatch = {
      batchId: 'batch-transition',
      status: 'completed',
      queue: [{ slug: '00800-alpha', runId, status: 'completed' }]
    };
    const runningBatch = {
      batchId: 'batch-transition', status: 'running',
      items: [{ slug: '99999-unrelated', status: 'running' }]
    };
    writeCleanupJson(batchAbs, terminalBatch);
    const batchBefore = fs.readFileSync(batchAbs, 'utf8');

    const plan = writePlan(buildPlan(scanProject(repo.root), 'plan-00540-ac7-transition'), repo.stateDir);
    assert.deepEqual(plan.disposablePaths, [runStateProjectRel, batchRel, logRel],
      'canonical run state, terminal batch manifest, and ship-pr log are all planned for deletion');
    const planRel = '.sdw/state/cleanup-plans/plan-00540-ac7-transition.json';
    assert.equal(fs.existsSync(path.join(repo.root, planRel)), true, 'writePlan persists the confirmed plan artifact');

    // Run-state transition after the plan was written: completed -> running.
    writeCleanupJson(runStateAbs, runningRunState);
    const afterRunTransition = scanProject(repo.root);
    assert.equal(findCleanupEntry(afterRunTransition, logRel).category, 'keep', 'ship-pr log reclassifies away from disposable');
    assertTokens(findCleanupEntry(afterRunTransition, logRel).reason,
      [/ship-pr/i, /non-terminal/i, runId, /\brunning\b/i], 'reclassified ship-pr log reason');
    assertTokens(findCleanupEntry(afterRunTransition, runStateProjectRel).reason,
      [/non-terminal/i, /run state/i, '00800-alpha'], 'reclassified canonical run state reason');
    assertCleanupRefusal(
      () => applyPlan(plan, { yes: true }, { root: repo.root, stateDir: repo.stateDir }),
      [/refused/i, runStateProjectRel, /\bkeep\b/i, '00800-alpha']
    );
    assert.equal(fs.readFileSync(logAbs, 'utf8'), logBefore, 'reclassified log stays byte-identical');
    assert.equal(fs.readFileSync(batchAbs, 'utf8'), batchBefore, 'other planned disposable file is not deleted either');
    assert.equal(fs.readFileSync(runStateAbs, 'utf8'), `${JSON.stringify(runningRunState, null, 2)}\n`,
      'transitioned run state stays intact');
    assert.equal(findCleanupEntry(scanProject(repo.root), planRel).category, 'keep',
      'cleanup-plans artifact stays keep under stateDir');

    // Batch status transition after the plan was written: completed -> running.
    writeCleanupJson(runStateAbs, terminalRunState);
    writeCleanupJson(batchAbs, runningBatch);
    const afterBatchTransition = scanProject(repo.root);
    assert.equal(findCleanupEntry(afterBatchTransition, batchRel).category, 'keep', 'batch manifest reclassifies away from disposable');
    assertTokens(findCleanupEntry(afterBatchTransition, batchRel).reason,
      [/batch/i, /\brunning\b/i, /non-terminal/i], 'reclassified batch manifest reason');
    assert.equal(findCleanupEntry(afterBatchTransition, logRel).category, 'disposable',
      'ship-pr log stays disposable before the refusal');
    assertCleanupRefusal(
      () => applyPlan(plan, { yes: true }, { root: repo.root, stateDir: repo.stateDir }),
      [/refused/i, batchRel, /\bkeep\b/i, /\brunning\b/i]
    );
    assert.equal(fs.readFileSync(batchAbs, 'utf8'), `${JSON.stringify(runningBatch, null, 2)}\n`,
      'reclassified batch manifest stays byte-identical');
    assert.equal(fs.readFileSync(logAbs, 'utf8'), logBefore, 'still-disposable planned log is not deleted by the refusal');
    assert.equal(fs.readFileSync(runStateAbs, 'utf8'), `${JSON.stringify(terminalRunState, null, 2)}\n`,
      'canonical run state stays byte-identical');
  });

  await t.test('00540 AC7/NS7/INV5: a new untracked state entry appearing before applyPlan refuses the plan and CLI apply with zero deletions', (st) => {
    const repo = makeCleanupRepo([{ prefix: '00801', slug: '00801-beta', status: 'completed' }]);
    st.after(repo.cleanup);
    const batchRel = '.sdw/state/batch-new-entry.json';
    const batchAbs = path.join(repo.root, batchRel);
    writeCleanupJson(batchAbs, {
      batchId: 'batch-new-entry',
      status: 'completed',
      queue: [{ slug: '00801-beta', runId: 'run-beta-1', status: 'completed' }]
    });
    const batchBefore = fs.readFileSync(batchAbs, 'utf8');
    const plan = writePlan(buildPlan(scanProject(repo.root), 'plan-00540-ac7-new-entry'), repo.stateDir);
    assert.deepEqual(plan.disposablePaths, [batchRel], 'the original terminal batch manifest is planned');

    // A new keep entry appears after the plan is written.
    const newKeepRel = '.sdw/state/batch-appeared-running.json';
    const newKeepAbs = path.join(repo.root, newKeepRel);
    writeCleanupJson(newKeepAbs, { batchId: 'batch-appeared-running', status: 'running', items: [] });
    const newKeepBefore = fs.readFileSync(newKeepAbs, 'utf8');
    assertCleanupRefusal(
      () => applyPlan(plan, { yes: true }, { root: repo.root, stateDir: repo.stateDir }),
      [/refused/i, newKeepRel, /\bkeep\b/i, 'plan-00540-ac7-new-entry']
    );
    assert.equal(fs.readFileSync(batchAbs, 'utf8'), batchBefore, 'planned disposable file is not deleted');
    assert.equal(fs.readFileSync(newKeepAbs, 'utf8'), newKeepBefore, 'new untracked entry stays intact');
    fs.rmSync(newKeepAbs);

    // A new disposable entry appears after the plan is written.
    const newDispRel = '.sdw/state/batch-appeared-done.json';
    const newDispAbs = path.join(repo.root, newDispRel);
    writeCleanupJson(newDispAbs, {
      batchId: 'batch-appeared-done',
      status: 'done',
      items: [{ slug: '00801-beta', runId: 'run-beta-2', status: 'already_implemented' }]
    });
    const newDispBefore = fs.readFileSync(newDispAbs, 'utf8');
    assertCleanupRefusal(
      () => applyPlan(plan, { yes: true }, { root: repo.root, stateDir: repo.stateDir }),
      [/refused/i, newDispRel, /\bdisposable\b/i, 'plan-00540-ac7-new-entry']
    );
    assert.equal(fs.readFileSync(batchAbs, 'utf8'), batchBefore, 'planned disposable file still not deleted');
    assert.equal(fs.readFileSync(newDispAbs, 'utf8'), newDispBefore, 'new disposable entry stays intact');

    // The sdw_cleanup.cjs CLI consumer enforces the same stale-plan refusal.
    const cli = cleanupCleanCli(repo.root, 'plan-00540-ac7-new-entry');
    assert.equal(cli.status, 1, 'CLI clean --plan --yes fails closed on a stale plan');
    assertTokens(cli.stderr, [/refused/i, newDispRel, 'plan-00540-ac7-new-entry'],
      'CLI stale-plan refusal');
    assert.equal(fs.readFileSync(batchAbs, 'utf8'), batchBefore, 'CLI refusal deletes nothing');
    assert.equal(fs.readFileSync(newDispAbs, 'utf8'), newDispBefore, 'CLI refusal leaves the new entry intact');
  });

  await t.test('00540 AC7/NS7/INV5: re-applying a confirmed plan after a partial deletion reports already-removed paths in skipped without error', (st) => {
    const repo = makeCleanupRepo([{ prefix: '00802', slug: '00802-gamma', status: 'completed' }]);
    st.after(repo.cleanup);
    const firstRel = '.sdw/state/batch-replay-a.json';
    const secondRel = '.sdw/state/batch-replay-b.json';
    const keepRel = '.sdw/state/batch-replay-active.json';
    writeCleanupJson(path.join(repo.root, firstRel), {
      batchId: 'batch-replay-a', status: 'completed',
      queue: [{ slug: '00802-gamma', runId: 'run-gamma-1', status: 'completed' }]
    });
    writeCleanupJson(path.join(repo.root, secondRel), {
      batchId: 'batch-replay-b', status: 'done',
      items: [{ slug: '00802-gamma', runId: 'run-gamma-2', status: 'already_implemented' }]
    });
    writeCleanupJson(path.join(repo.root, keepRel), {
      batchId: 'batch-replay-active', status: 'running', items: []
    });
    const keepAbs = path.join(repo.root, keepRel);
    const keepBefore = fs.readFileSync(keepAbs, 'utf8');

    const plan = writePlan(buildPlan(scanProject(repo.root), 'plan-00540-ac7-replay'), repo.stateDir);
    assert.deepEqual(plan.disposablePaths, [firstRel, secondRel], 'both terminal manifests are in the plan');

    assertCleanupRefusal(
      () => applyPlan(plan, { yes: false }, { root: repo.root, stateDir: repo.stateDir }),
      [/refused/i, 'plan-00540-ac7-replay', /--yes/i]
    );
    assert.equal(fs.existsSync(path.join(repo.root, firstRel)), true, 'unconfirmed apply keeps first planned file');
    assert.equal(fs.existsSync(path.join(repo.root, secondRel)), true, 'unconfirmed apply keeps second planned file');

    // Failure-after-partial-success: the first planned path is already gone.
    fs.rmSync(path.join(repo.root, firstRel));
    const firstApply = applyPlan(plan, { yes: true }, { root: repo.root, stateDir: repo.stateDir });
    assert.equal(firstApply.ok, true, 'partial-apply replay succeeds without error');
    assert.deepEqual(firstApply.deleted, [secondRel], 'remaining planned path is deleted');
    assert.deepEqual(firstApply.skipped, [firstRel], 'already-removed path is reported in skipped');
    assert.deepEqual(firstApply.failed, [], 'no failed paths');
    assert.equal(fs.existsSync(path.join(repo.root, secondRel)), false, 'remaining planned file deleted');
    assert.equal(fs.readFileSync(keepAbs, 'utf8'), keepBefore, 'keep entry stays byte-identical');

    // Repeated confirmed apply of the same plan reports both paths as skipped.
    const secondApply = applyPlan(plan, { yes: true }, { root: repo.root, stateDir: repo.stateDir });
    assert.equal(secondApply.ok, true, 're-applying a confirmed plan after full deletion succeeds');
    assert.deepEqual(secondApply.deleted, [], 'nothing left to delete');
    assert.deepEqual(secondApply.skipped, [firstRel, secondRel], 'both already-removed paths reported in skipped');
    assert.deepEqual(secondApply.failed, [], 'no failed paths on replay');
    assert.equal(fs.readFileSync(keepAbs, 'utf8'), keepBefore, 'keep entry remains byte-identical');
    assert.equal(fs.existsSync(path.join(repo.stateDir, 'cleanup-plans', 'plan-00540-ac7-replay.json')), true,
      'cleanup plan artifact stays in place');
  });

  await t.test('00540 CR-001: semantic diagnostic assertions survive cosmetic internal prose refactors while still rejecting missing evidence tokens', (st) => {
    const repo = makeCleanupRepo([{ prefix: '00900', slug: '00900-durable', status: 'completed', title: 'Durable Nine', source: 'github' }]);
    st.after(repo.cleanup);
    const runId = 'run-1700000000900-00900-durable';
    const runStateRel = `00900-durable/${runId}/${runId}.state.json`;
    writeCleanupJson(path.join(repo.stateDir, runStateRel), { runId, specSlug: '00900-durable', status: 'completed' });
    const batchRel = '.sdw/state/batch-durable.json';
    const logRel = `.sdw/state/ship-pr-${runId}.log`;
    const runnerRel = '.sdw/state/runner/dispatch-durable.json';
    const receiptRel = '.sdw/state/scm-created/receipt-durable.json';
    writeCleanupJson(path.join(repo.root, batchRel), {
      batchId: 'batch-durable', status: 'completed',
      queue: [{ slug: '00900-durable', runId, status: 'completed' }]
    });
    fs.writeFileSync(path.join(repo.root, logRel), 'ship-pr finished\n');
    writeCleanupJson(path.join(repo.root, runnerRel), {
      status: 'completed', endedAt: '2026-12-29T05:00:00Z',
      evidenceFile: `.sdw/state/00900-durable/${runId}/task-1.evidence.json`
    });
    writeCleanupJson(path.join(repo.root, receiptRel), { specSlug: '00900-durable' });

    const scan = scanProject(repo.root);
    const batchEntry = findCleanupEntry(scan, batchRel);
    const logEntry = findCleanupEntry(scan, logRel);
    const runnerEntry = findCleanupEntry(scan, runnerRel);
    const receiptEntry = findCleanupEntry(scan, receiptRel);

    // Rephrased diagnostic prose keeping the external contract tokens must pass.
    const batchReasonTokens = [/batch/i, /\bcompleted\b/i, /\bterminal\b/i, /\b1\b/, /\bqueue\b/i];
    const batchEvidenceTokens = [batchRel, /batch/i, /\bcompleted\b/i, /\bterminal\b/i, /\b1\b/, /\bqueue\b/i];
    assertTokens(batchEntry.reason.replace('has terminal status=', 'reached terminal status='), batchReasonTokens, 'rephrased batch reason');
    assertTokens(batchEntry.evidence.replace('with 1 terminal queue item(s)', 'carrying 1 terminal queue entries'), batchEvidenceTokens, 'rephrased batch evidence');
    assertTokens(logEntry.reason.replace('names terminal run', 'references finished terminal run'),
      [/ship-pr/i, /\bterminal\b/i, runId, /\bcompleted\b/i], 'rephrased ship-pr reason');
    assertTokens(runnerEntry.reason.replace('has terminal status=', 'reached terminal status='),
      [/runner/i, /\bterminal\b/i, /\bcompleted\b/i, /endedAt/i, /evidenceFile/i, runId], 'rephrased runner reason');
    assertTokens(receiptEntry.reason.replace('names completed specification', 'resolves to completed spec'),
      [/scm-created/i, /\bcompleted\b/i, '00900-durable', /registry/i], 'rephrased receipt reason');
    assertCleanupRefusal(
      () => { throw new Error(`refused: planned entry ${batchRel} reclassified to keep (stale plan); nothing deleted`); },
      [/refused/i, batchRel, /\bkeep\b/i, /stale/i, /nothing deleted/i]
    );

    // Dropping a required evidence token must still fail non-vacuously.
    assert.throws(() => assertTokens('batch manifest reached terminal state with 1 queue entry', batchReasonTokens, 'missing status'),
      assert.AssertionError);
    assert.throws(() => assertTokens('ship-pr log references terminal run (completed)', [/ship-pr/i, /\bterminal\b/i, runId, /\bcompleted\b/i], 'missing runId'),
      assert.AssertionError);
    assert.throws(() => assertCleanupRefusal(() => { throw new Error('refused: stale plan'); }, [/refused/i, batchRel, /nothing deleted/i]),
      assert.AssertionError);

    // Anti-regression guard: the durable 00540 block must not assert exact equality on .reason or .evidence prose.
    const selfSource = fs.readFileSync(__filename, 'utf8');
    const blockStart = selfSource.indexOf('// 00540 AC1-AC3:');
    const blockEnd = selfSource.indexOf('// 00540: temp-git fixture helpers');
    assert.ok(blockStart > 0 && blockEnd > blockStart, '00540 block markers must exist');
    const block00540 = selfSource.slice(blockStart, blockEnd);
    const exactProsePattern = new RegExp('assert\\.(?:strictEqual|equal)\\s*\\([^;]*\\.(?:reason|evidence)\\b');
    assert.equal(exactProsePattern.test(block00540), false,
      '00540 top-level subtests must assert semantic evidence tokens, never exact .reason/.evidence equality');
  });

  await t.test('00540 CR-002: refusal assertions enforce the external refusal contract and survive internal refusal-prose rewrites', () => {
    const planId = 'plan-00540-cr002';
    const targetRel = '.sdw/state/batch-cr002.json';

    // Rewritten internal refusal prose keeping external contract tokens (refused, path/planId/category/--yes) must pass.
    assertCleanupRefusal(
      () => { throw new Error(`refused: planned path ${targetRel} is now keep (batch status running); plan hash is out-of-date, regenerate the plan and approve it again; no paths removed`); },
      [/refused/i, targetRel, /\bkeep\b/i]
    );
    assertCleanupRefusal(
      () => { throw new Error(`refused: fresh re-scan detected entry ${targetRel} (disposable) absent from cleanup plan "${planId}"; plan hash is out-of-date, regenerate the plan and approve it again; no paths removed`); },
      [/refused/i, targetRel, /\bdisposable\b/i, planId]
    );
    assertCleanupRefusal(
      () => { throw new Error(`refused: cleanup plan "${planId}" requires --plan <id> --yes approval; no paths removed`); },
      [/refused/i, planId, /--yes/i]
    );
    assertTokens(
      `refused: fresh re-scan detected entry ${targetRel} absent from cleanup plan "${planId}"; no paths removed`,
      [/refused/i, targetRel, planId],
      'rewritten CLI refusal stderr'
    );

    // Missing external-contract tokens must still fail non-vacuously.
    assert.throws(
      () => assertCleanupRefusal(() => { throw new Error(`refused: cleanup plan "${planId}" requires approval; no paths removed`); }, [/refused/i, planId, /--yes/i]),
      assert.AssertionError
    );
    assert.throws(
      () => assertCleanupRefusal(() => { throw new Error('refused: plan hash is out-of-date; no paths removed'); }, [/refused/i, targetRel, /\bkeep\b/i]),
      assert.AssertionError
    );

    // Anti-regression guard: live 00540 AC1-AC7 refusal checks must not pin internal refusal prose tokens.
    const selfSource = fs.readFileSync(__filename, 'utf8');
    const acStart = selfSource.indexOf('// 00540 AC1-AC3:');
    const cr001Start = selfSource.indexOf("await t.test('00540 CR-001:");
    assert.ok(acStart > 0 && cr001Start > acStart, '00540 AC1-AC7 block markers must exist');
    const blockAc = selfSource.slice(acStart, cr001Start);
    const coupledRefusalProse = new RegExp('/(?:stale|nothing deleted|confirm|write a new plan|fresh re-scan found|confinement)/i');
    assert.equal(coupledRefusalProse.test(blockAc), false,
      '00540 AC1-AC7 refusal assertions must not pin internal refusal prose words (/stale/i, /nothing deleted/i, /confirm/i)');
  });

  await t.test('00548 AC1/NS1: runner evidenceFile traversing a symlink directory or file outside the project root classifies keep', (st) => {
    const repo = makeCleanupRepo([{ prefix: '00548', slug: '00548-symlink-runner', status: 'completed' }]);
    st.after(repo.cleanup);
    const external = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cleanup-00548-external-'));
    st.after(() => fs.rmSync(external, { recursive: true, force: true }));
    const runId = 'run-1700000000100-00548-symlink-runner';
    const runDirAbs = path.join(repo.stateDir, '00548-symlink-runner', runId);
    writeCleanupJson(path.join(runDirAbs, `${runId}.state.json`),
      { runId, specSlug: '00548-symlink-runner', status: 'completed' });
    const externalDir = path.join(external, 'evidence');
    fs.mkdirSync(externalDir);
    const externalFile = path.join(externalDir, 'task-1.evidence.json');
    fs.writeFileSync(externalFile, '{"external":true}\n');
    const externalDirectFile = path.join(external, 'direct.evidence.json');
    fs.writeFileSync(externalDirectFile, '{"external":true}\n');
    fs.symlinkSync(externalDir, path.join(runDirAbs, 'linkdir'));
    fs.symlinkSync(externalDirectFile, path.join(runDirAbs, 'direct.evidence.json'));

    const cases = [
      { rel: '.sdw/state/runner/dispatch-00548-linkdir.json',
        evidenceFile: `.sdw/state/00548-symlink-runner/${runId}/linkdir/task-1.evidence.json` },
      { rel: '.sdw/state/runner/dispatch-00548-linkfile.json',
        evidenceFile: `.sdw/state/00548-symlink-runner/${runId}/direct.evidence.json` }
    ];
    for (const c of cases) {
      writeCleanupJson(path.join(repo.root, c.rel), {
        status: 'completed', endedAt: '2026-12-30T05:00:00Z', evidenceFile: c.evidenceFile
      });
    }
    const before = cases.map((c) => fs.readFileSync(path.join(repo.root, c.rel), 'utf8'));

    const scan = scanProject(repo.root);
    const plan = buildPlan(scan, 'plan-00548-ac1');
    const cli = cleanupScanCli(repo.root);
    for (const [i, c] of cases.entries()) {
      const entry = findCleanupEntry(scan, c.rel);
      assert.ok(entry, `${c.rel} must appear in scan`);
      assert.equal(entry.category, 'keep', `${c.rel} exact category`);
      assert.equal(entry.action, 'keep in place; no action proposed', `${c.rel} exact action`);
      assert.ok(!scan.disposablePaths.includes(c.rel), `${c.rel} must not be in scan.disposablePaths`);
      assert.ok(!plan.disposablePaths.includes(c.rel), `${c.rel} must not be in plan.disposablePaths`);
      assert.equal(findCleanupEntry(cli, c.rel).category, 'keep', `${c.rel} CLI category`);
      assert.equal(fs.readFileSync(path.join(repo.root, c.rel), 'utf8'), before[i], `${c.rel} unchanged`);
    }
    assert.equal(fs.readFileSync(externalFile, 'utf8'), '{"external":true}\n', 'external evidence unchanged');
  });

  await t.test('00548 AC2/AC3/NS2: symlink-resolved evidenceFile inside stateDir stays disposable while dangling symlink segments fail closed to keep', (st) => {
    const repo = makeCleanupRepo([{ prefix: '00549', slug: '00549-inside-link', status: 'completed' }]);
    st.after(repo.cleanup);
    const runId = 'run-1700000000101-00549-inside-link';
    const runDirAbs = path.join(repo.stateDir, '00549-inside-link', runId);
    writeCleanupJson(path.join(runDirAbs, `${runId}.state.json`),
      { runId, specSlug: '00549-inside-link', status: 'completed' });
    const internalDir = path.join(runDirAbs, 'inside-evidence');
    fs.mkdirSync(internalDir);
    fs.writeFileSync(path.join(internalDir, 'task-1.evidence.json'), '{"inside":true}\n');
    const linkDirAbs = path.join(runDirAbs, 'evidencelink');
    const runnerRel = '.sdw/state/runner/dispatch-00549-inside.json';
    const runnerAbs = path.join(repo.root, runnerRel);
    writeCleanupJson(runnerAbs, {
      status: 'completed',
      endedAt: '2026-12-30T05:10:00Z',
      evidenceFile: `.sdw/state/00549-inside-link/${runId}/evidencelink/task-1.evidence.json`
    });
    const beforeRunner = fs.readFileSync(runnerAbs, 'utf8');

    fs.symlinkSync(internalDir, linkDirAbs);
    const insideScan = scanProject(repo.root);
    assert.equal(findCleanupEntry(insideScan, runnerRel).category, 'disposable',
      'symlink-resolved evidenceFile inside stateDir under a terminal unblocked run stays disposable');
    assert.equal(findCleanupEntry(cleanupScanCli(repo.root), runnerRel).category, 'disposable');
    assert.ok(buildPlan(insideScan, 'plan-00548-ac2').disposablePaths.includes(runnerRel));

    const external = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cleanup-00548-missing-'));
    st.after(() => fs.rmSync(external, { recursive: true, force: true }));
    fs.unlinkSync(linkDirAbs);
    fs.symlinkSync(path.join(external, 'missing-evidence'), linkDirAbs);
    const danglingScan = scanProject(repo.root);
    const danglingPlan = buildPlan(danglingScan, 'plan-00548-ns2');
    const entry = findCleanupEntry(danglingScan, runnerRel);
    assert.ok(entry, 'runner record must appear in scan');
    assert.equal(entry.category, 'keep', 'dangling symlink segment fails closed to keep');
    assert.equal(entry.action, 'keep in place; no action proposed');
    assert.ok(!danglingScan.disposablePaths.includes(runnerRel));
    assert.ok(!danglingPlan.disposablePaths.includes(runnerRel));
    assert.equal(findCleanupEntry(cleanupScanCli(repo.root), runnerRel).category, 'keep');
    assert.equal(fs.readFileSync(runnerAbs, 'utf8'), beforeRunner, 'runner record unchanged');

    fs.unlinkSync(linkDirAbs);
    fs.symlinkSync(internalDir, linkDirAbs);
    assert.equal(findCleanupEntry(scanProject(repo.root), runnerRel).category, 'disposable',
      'restored inside-stateDir symlink returns to disposable');
  });

  await t.test('00548 AC3: cleanup protocol documents that symlink-resolved evidenceFile escape paths fail safe to keep', () => {
    const protocol = fs.readFileSync(path.join(REPO_ROOT, 'skills/sdw-cleanup/references/cleanup_protocol.md'), 'utf8');
    const runnerLine = protocol.split(/\r?\n/).find((line) => /\*\*Runner dispatch records/i.test(line));
    assert.ok(runnerLine, 'cleanup_protocol.md must document runner dispatch records');
    assertTokens(runnerLine,
      [/symlink/i, /evidenceFile/i, /keep/i, /(?:fail[- ]?safe|fails? safe|fail closed|fall[s]? back)/i],
      'runner dispatch record protocol wording');
  });

  await t.test('00540 AC8: all new durable coverage stays nested in this top-level block inside the 00434 corpus ceiling', () => {
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const res = spawnSync(process.execPath, [
      path.join(REPO_ROOT, 'skills/sdw-run/scripts/conformance_tests.cjs'), 'audit', '--check', '--root', REPO_ROOT
    ], { encoding: 'utf8', env });
    assert.equal(res.status, 0, `conformance audit --check must pass: ${res.stderr || res.stdout}`);
    const { summary } = JSON.parse(res.stdout);
    assert.equal(summary.fileCount, 87, 'zero new top-level test files');
    assert.equal(summary.testCallCount, 1938, 'zero new top-level test() calls');
    assert.deepEqual(summary.exceedsCeiling, { files: false, testCalls: false }, 'within the 100-file / 1,938-call ceiling');
    assert.deepEqual(summary.unexplainedCandidates, [], 'no unexplained legacy candidates');
  });
});

// ---------------------------------------------------------------------------
// 00540: temp-git fixture helpers for durable state-artifact classifier tests.
// Fixtures live strictly under os.tmpdir() and are removed via st.after().
// Only public cleanup_core.cjs exports and the sdw_cleanup.cjs CLI are used.
// ---------------------------------------------------------------------------

const { scanProject, buildPlan, writePlan, applyPlan } = require('../skills/sdw-cleanup/scripts/cleanup_core.cjs');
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

function cleanupScanCliRaw(root) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const res = spawnSync(process.execPath, [SDW_CLEANUP_CLI, 'scan', '--root', root, '--json'], {
    encoding: 'utf8',
    env
  });
  assert.equal(res.status, 0, `sdw_cleanup scan --json failed: ${res.stderr || res.stdout}`);
  return res.stdout;
}

function cleanupScanCli(root) {
  return JSON.parse(cleanupScanCliRaw(root));
}

function cleanupCleanCli(root, planId) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return spawnSync(process.execPath, [SDW_CLEANUP_CLI, 'clean', '--root', root, '--plan', planId, '--yes'], {
    encoding: 'utf8',
    env
  });
}

function assertTokens(text, tokens, label) {
  assert.equal(typeof text, 'string', `${label} must be a string`);
  for (const token of tokens) {
    if (token instanceof RegExp) {
      assert.match(text, token, `${label} must match ${token}`);
    } else {
      assert.ok(text.includes(token), `${label} must include "${token}"; got: ${text}`);
    }
  }
}

function assertCleanupRefusal(fn, tokens) {
  assert.throws(fn, (err) => {
    const msg = String((err && err.message) || err);
    assertTokens(msg, tokens, 'cleanup refusal');
    return true;
  });
}
