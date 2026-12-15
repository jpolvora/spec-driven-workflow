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

test('00117 AC3: with the option true, after observed MERGED plus branch sync the remote and local head branches are deleted and the outcome recorded', async () => {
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
});
