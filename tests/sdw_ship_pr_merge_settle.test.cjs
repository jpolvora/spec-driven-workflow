'use strict';

// Spec 00108 / issue #146 (Retro RETRO-002): sdw-ship-pr's `--merge` issued
// `gh pr merge` immediately after convergence and recorded a policy refusal
// (`ok: false`, "add the `--auto` flag") under an unqualified `delivered`
// verdict while required checks (`test`, `review`) had not yet settled.
//
// Contract asserted here (AC1):
// - Before merging, ship-pr gates on required-check settlement: it polls
//   `provider.checkPrStatus` until the required checks for the PR head are
//   terminal, including checks that associate only after convergence.
//   The settle wait is bounded by `mergeSettleTimeoutMs` and spaced by
//   `mergePollIntervalMs` (falling back to `pollIntervalMs`).
// - For GitHub, the merge prefers auto-merge: `mergePullRequest({ auto:
//   true })` issues `gh pr merge <n> --merge --auto`, and ship-pr passes
//   `auto: true`. A plain `--merge` without `--auto` is never issued by
//   ship-pr. Success is recorded only after the merged state is observed
//   (`isPullRequestMerged`), not when the merge command is merely accepted.
// - A refused merge, checks that never settle, or an auto-merge that is
//   not yet observed MERGED maps to `awaiting_merge`
//   (`report.shipStatus === 'awaiting_merge'` and
//   `report.merge.status === 'awaiting_merge'`, `report.success === false`),
//   never to an unqualified `delivered`/`completed` verdict.
// - Malformed merge options are rejected with descriptive errors.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');

const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
const { createScmProvider } = require('../skills/sdw-spec/scripts/scm_provider_contract.cjs');

const LINT_PASS = { name: 'lint', state: 'pass', bucket: 'pass', link: 'https://github.com/fake-owner/fake-repo/actions/runs/111/job/1' };
const TEST_PASS = { name: 'test', state: 'pass', bucket: 'pass', link: 'https://github.com/fake-owner/fake-repo/actions/runs/222/job/2' };
const TEST_PENDING = { name: 'test', state: 'pending', bucket: 'pending', link: 'https://github.com/fake-owner/fake-repo/actions/runs/222/job/2' };

function setupTestWorkspace() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ship-merge-settle-'));
  const sdwDir = path.join(tmpDir, '.sdw');
  fs.mkdirSync(path.join(sdwDir, 'state'), { recursive: true });
  const config = {
    scmProvider: 'github',
    baseBranch: 'master',
    pushDelivery: false,
    scmCodeReviewEnabled: true,
    requiredBuild: false,
    runAllTests: false,
    securityChecksEnabled: false
  };
  fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify(config, null, 2), 'utf8');
  return { tmpDir, config };
}

function writeRunState(tmpDir, runId, state) {
  const stateFilePath = path.join(tmpDir, '.sdw', 'state', `${runId}.state.json`);
  fs.writeFileSync(stateFilePath, JSON.stringify(state, null, 2), 'utf8');
  return stateFilePath;
}

// `pr checks` snapshots follow `script` in call order (clamped at the last
// entry). With pollIntervalMs: 0 the convergence loop reads exactly two
// snapshots (round + confirmation) before declaring convergence, so script
// entries from index 2 onward are what a merge gate observes. Native watch
// stays off (the probe returns no --exit-status help).
function setupScriptedWorkspace(script, options = {}) {
  const { tmpDir, config } = setupTestWorkspace();
  const calls = [];
  const mergeEvents = [];
  let checksCalls = 0;
  const fakeExecutor = (cmd) => {
    calls.push(cmd);
    if (cmd.includes('gh run watch --help')) return '';
    if (cmd.includes('gh pr merge')) {
      mergeEvents.push({ cmd, checksCalls });
      if (options.mergeFailure) {
        const err = new Error(options.mergeFailure);
        err.stderr = options.mergeFailure;
        throw err;
      }
      return '';
    }
    if (cmd.includes('gh pr view') && cmd.includes('--json state')) {
      return options.prState || 'MERGED';
    }
    if (cmd.includes('pr checks --help')) return '';
    if (cmd.includes('pr checks')) {
      return JSON.stringify(script[Math.min(checksCalls++, script.length - 1)]);
    }
    if (cmd.includes('reviewThreads')) {
      const fileMatch = cmd.match(/--input\s+"([^"]+)"/);
      if (fileMatch && fs.existsSync(fileMatch[1])) {
        const fileContent = fs.readFileSync(fileMatch[1], 'utf8');
        if (!fileContent.includes('reviewThreads')) return '';
      }
      return JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes: [] } } } } });
    }
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    if (cmd.includes('gh pr list')) return JSON.stringify([{ number: 42, url: 'https://github.com/fake-owner/fake-repo/pull/42', headRefName: 'develop', baseRefName: 'master' }]);
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    return '';
  };
  return { tmpDir, config, calls, mergeEvents, fakeExecutor };
}

// CR-201/CR-202/CR-203 regression scripted ADO workspace. Policy snapshots
// follow `policyScript` in call order (clamped at the last entry): index 0 is
// the convergence round and index 1 the confirmation snapshot (pollIntervalMs
// 0 still pays the >=1000ms confirmation settle), so index 2 onward is what
// the merge settle gate observes. An existing active PR #42 is reused, which
// also exercises the reused-PR description update path; only the completing
// `az repos pr update --status completed` counts as a merge event.
const ADO_POLICY_PASS = { id: 1, status: 'approved', configuration: { type: { displayName: 'build' } } };
const ADO_POLICY_PENDING = { id: 1, status: 'queued', configuration: { type: { displayName: 'build' } } };

function setupAdoScriptedWorkspace(policyScript, options = {}) {
  const { tmpDir, config: githubConfig } = setupTestWorkspace();
  const config = { ...githubConfig, scmProvider: 'ado' };
  const calls = [];
  const mergeEvents = [];
  let policyCalls = 0;
  const fakeExecutor = (cmd) => {
    calls.push(cmd);
    if (cmd.includes('command -v az') || cmd.includes('where az')) return '/usr/bin/az';
    if (cmd.includes('az account show')) return '';
    if (cmd.includes('az repos pr policy list')) {
      return JSON.stringify(policyScript[Math.min(policyCalls++, policyScript.length - 1)]);
    }
    if (cmd.includes('az repos pr update') && cmd.includes('--status completed')) {
      mergeEvents.push({ cmd, policyCalls });
      if (options.mergeFailure) {
        const err = new Error(options.mergeFailure);
        err.stderr = options.mergeFailure;
        throw err;
      }
      return '';
    }
    if (cmd.includes('az repos pr show') && cmd.includes('--query status')) {
      return options.prState || 'completed';
    }
    if (cmd.includes('az repos pr show')) return '';
    if (cmd.includes('pullRequestThreads')) return JSON.stringify({ value: [] });
    if (cmd.includes('az repos pr list')) {
      return JSON.stringify([{
        pullRequestId: 42,
        url: 'https://dev.azure.com/fake-org/fake-project/_pullRequest/42',
        sourceRefName: 'refs/heads/develop',
        targetRefName: 'refs/heads/master',
        title: 'feat: fake ADO pull request'
      }]);
    }
    if (cmd.includes('az repos pr create')) {
      return JSON.stringify({ pullRequestId: 42, url: 'https://dev.azure.com/fake-org/fake-project/_pullRequest/42' });
    }
    return '';
  };
  return { tmpDir, config, calls, mergeEvents, fakeExecutor };
}

test('00108 AC1: GitHub mergePullRequest with auto:true enables GitHub auto-merge (--auto)', async () => {
  const issued = [];
  const provider = createScmProvider('github', { executor: (cmd) => { issued.push(cmd); return ''; } });

  await provider.mergePullRequest({ prNumber: 42, auto: true });
  assert.strictEqual(issued[0], 'gh pr merge 42 --merge --auto', 'auto:true appends --auto so GitHub merges once branch rules are satisfied');

  await provider.mergePullRequest({ prNumber: 7, method: 'squash', auto: true });
  assert.strictEqual(issued[issued.length - 1], 'gh pr merge 7 --squash --auto', 'auto:true combines with the requested merge method');

  const dryProvider = createScmProvider('github', { executor: () => { throw new Error('must not run'); } });
  const dryResult = await dryProvider.mergePullRequest({ prNumber: 42, auto: true, dryRun: true });
  assert.strictEqual(dryResult.dryRun, true, 'Dry-run never invokes the CLI, with or without auto');
});

test('00108 AC1: mergePullRequest rejects malformed options with descriptive errors', async () => {
  const provider = createScmProvider('github', { executor: () => '' });

  await assert.rejects(
    () => provider.mergePullRequest({ prNumber: 42, auto: 'yes' }),
    /auto.*boolean/i,
    'A non-boolean auto option is rejected by name'
  );

  await assert.rejects(
    () => provider.mergePullRequest({ prNumber: 42, method: 'bogus' }),
    /method/i,
    'An unknown merge method is rejected instead of silently falling back to --merge'
  );

  await assert.rejects(
    () => provider.mergePullRequest({ prNumber: '42; echo injected', auto: true }),
    /prNumber.*numeric/i,
    'A non-numeric PR number is rejected even with auto enabled'
  );
});

test('00108 AC1: merge waits for a late-associating required check to settle, prefers --auto, and records success only once MERGED is observed', async () => {
  const script = [
    [LINT_PASS],               // convergence round
    [LINT_PASS],               // confirmation snapshot -> converged
    [LINT_PASS, TEST_PENDING], // merge gate: required `test` check appears late, still running
    [LINT_PASS, TEST_PENDING], // merge gate: still running
    [LINT_PASS, TEST_PASS]     // merge gate: settled terminal pass
  ];
  const { tmpDir, config, calls, mergeEvents, fakeExecutor } = setupScriptedWorkspace(script, { prState: 'MERGED' });
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 0,
      merge: true,
      mergePollIntervalMs: 5,
      mergeSettleTimeoutMs: 5000
    }, fakeExecutor);

    assert.strictEqual(report.reviewConvergence.converged, true, 'Review converged before the merge gate');
    assert.strictEqual(mergeEvents.length, 1, 'Exactly one merge attempt is issued');
    assert.ok(
      mergeEvents[0].checksCalls >= 5,
      `Merge is attempted only after the gate polled through the pending snapshots to the settled one (issued after ${mergeEvents[0].checksCalls} check poll(s))`
    );
    assert.match(mergeEvents[0].cmd, /gh pr merge 42 /, 'The merge targets the converged PR');
    assert.ok(mergeEvents[0].cmd.includes('--auto'), 'ship-pr prefers GitHub auto-merge (--auto) for the merge attempt');

    const mergeIndex = calls.indexOf(mergeEvents[0].cmd);
    const observedIndex = calls.findIndex((c, i) => i > mergeIndex && c.includes('gh pr view') && c.includes('--json state'));
    assert.ok(observedIndex > mergeIndex, 'The merged state is observed after the merge command, before success is recorded');

    assert.strictEqual(report.merge.attempted, true);
    assert.strictEqual(report.merge.ok, true, 'Observed MERGED records merge success');
    assert.strictEqual(report.shipStatus, 'delivered');
    assert.strictEqual(report.success, true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00108 AC1: a refused merge maps to awaiting_merge in the report and run state, never unqualified delivered/completed', async () => {
  const refusal = 'the base branch policy prohibits the merge: add the `--auto` flag to enable auto-merge';
  const { tmpDir, config, mergeEvents, fakeExecutor } = setupScriptedWorkspace(
    [[LINT_PASS, TEST_PASS]],
    { mergeFailure: refusal }
  );
  const runId = 'run-merge-refusal';
  const stateFilePath = writeRunState(tmpDir, runId, {
    runId,
    status: 'in_progress',
    score: 9,
    steps: {
      4: { step: 4, name: 'code_review', status: 'completed' },
      6: { step: 6, name: 'conformance_score', status: 'completed' },
      7: { step: 7, name: 'delegated_review', status: 'completed' },
      8: { step: 8, name: 'pr_preparation', status: 'in_progress' }
    }
  });
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      runId,
      maxIterations: 1,
      pollIntervalMs: 0,
      merge: true,
      mergePollIntervalMs: 5,
      mergeSettleTimeoutMs: 5000
    }, fakeExecutor);

    assert.strictEqual(mergeEvents.length, 1, 'The settled merge was attempted once');
    assert.strictEqual(report.merge.attempted, true);
    assert.strictEqual(report.merge.ok, false, 'The refusal is recorded');
    assert.match(report.merge.error, /base branch policy/, 'The provider refusal is preserved for audit');

    assert.strictEqual(report.merge.status, 'awaiting_merge', 'A refused merge is awaiting_merge, not a silent ok:false');
    assert.strictEqual(report.shipStatus, 'awaiting_merge', 'A refused merge must not coexist with an unqualified delivered verdict');
    assert.strictEqual(report.success, false, 'A refused merge is not a successful delivery');

    const saved = JSON.parse(fs.readFileSync(stateFilePath, 'utf8'));
    assert.strictEqual(saved.steps[8].output.shipStatus, 'awaiting_merge', 'Run state records awaiting_merge for the refused merge');
    assert.strictEqual(saved.steps[8].output.merge.status, 'awaiting_merge', 'Run state merge output records awaiting_merge');
    assert.notStrictEqual(saved.status, 'completed', 'Run state must not be completed while the merge was refused');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00108 AC1: an accepted auto-merge that is not yet observed MERGED stays awaiting_merge', async () => {
  const { tmpDir, config, calls, mergeEvents, fakeExecutor } = setupScriptedWorkspace(
    [[LINT_PASS, TEST_PASS]],
    { prState: 'OPEN' }
  );
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 0,
      merge: true,
      mergePollIntervalMs: 5,
      mergeSettleTimeoutMs: 5000
    }, fakeExecutor);

    assert.strictEqual(mergeEvents.length, 1, 'The settled merge was attempted once');
    assert.ok(mergeEvents[0].cmd.includes('--auto'), 'ship-pr prefers GitHub auto-merge (--auto) for the merge attempt');
    const mergeIndex = calls.indexOf(mergeEvents[0].cmd);
    assert.ok(
      calls.some((c, i) => i > mergeIndex && c.includes('gh pr view') && c.includes('--json state')),
      'The merged state is observed after the merge command'
    );

    assert.notStrictEqual(report.merge.ok, true, 'An accepted but unobserved merge is not recorded as success');
    assert.strictEqual(report.merge.status, 'awaiting_merge', 'Auto-merge pending observation is awaiting_merge');
    assert.strictEqual(report.shipStatus, 'awaiting_merge', 'Unobserved auto-merge must not be delivered');
    assert.strictEqual(report.success, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00108 AC1: required checks that never settle within the bound map to awaiting_merge without a plain merge', { timeout: 30000 }, async () => {
  const script = [
    [LINT_PASS],               // convergence round
    [LINT_PASS],               // confirmation snapshot -> converged
    [LINT_PASS, TEST_PENDING]  // merge gate: required check never settles (clamped)
  ];
  const { tmpDir, config, mergeEvents, fakeExecutor } = setupScriptedWorkspace(script, { prState: 'OPEN' });
  try {
    const startedAt = Date.now();
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 0,
      merge: true,
      mergePollIntervalMs: 10,
      mergeSettleTimeoutMs: 300
    }, fakeExecutor);
    const elapsedMs = Date.now() - startedAt;

    assert.ok(elapsedMs < 15000, `The merge settle wait is bounded by mergeSettleTimeoutMs (elapsed ${elapsedMs}ms)`);
    assert.strictEqual(report.merge.status, 'awaiting_merge', 'Unsettled required checks at the bound are awaiting_merge');
    assert.strictEqual(report.shipStatus, 'awaiting_merge', 'Unsettled required checks must not be delivered');
    assert.strictEqual(report.success, false);
    assert.notStrictEqual(report.merge.ok, true);
    for (const event of mergeEvents) {
      assert.ok(event.cmd.includes('--auto'), 'No plain merge is issued while required checks are unsettled; only --auto may be enabled');
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// CR-002 regression: a zero (or sub-second) merge poll interval is floored
// to 1000ms, mirroring the convergence confirmation settle, so the merge
// gate cannot hot-loop `gh pr checks` calls for the whole settle window.
test('00108 CR-002: explicit mergePollIntervalMs 0 is floored to 1000ms (no hot poll loop)', { timeout: 30000 }, async () => {
  const script = [
    [LINT_PASS],               // convergence round
    [LINT_PASS],               // confirmation snapshot -> converged
    [LINT_PASS, TEST_PENDING]  // merge gate: required check never settles (clamped)
  ];
  const { tmpDir, config, mergeEvents, fakeExecutor } = setupScriptedWorkspace(script, { prState: 'OPEN' });
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 0,
      merge: true,
      mergePollIntervalMs: 0,
      mergeSettleTimeoutMs: 2500
    }, fakeExecutor);

    assert.strictEqual(mergeEvents.length, 1, 'The floored settle gate still attempts the --auto merge once');
    // 2 convergence polls + 3 floored merge-gate polls (t=0, 1000, 2000)
    // fit a 2500ms window; a 0ms hot loop would poll hundreds of times.
    assert.ok(
      mergeEvents[0].checksCalls <= 6,
      `mergePollIntervalMs 0 is floored so the gate polls at most a few times in 2500ms (issued after ${mergeEvents[0].checksCalls} check poll(s))`
    );
    assert.strictEqual(report.merge.status, 'awaiting_merge', 'Unsettled required checks at the bound are awaiting_merge');
    assert.strictEqual(report.shipStatus, 'awaiting_merge');
    assert.strictEqual(report.success, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00108 CR-002: pollIntervalMs 0 fallback is floored to 1000ms for the merge gate', { timeout: 30000 }, async () => {
  const script = [
    [LINT_PASS],               // convergence round
    [LINT_PASS],               // confirmation snapshot -> converged
    [LINT_PASS, TEST_PENDING]  // merge gate: required check never settles (clamped)
  ];
  const { tmpDir, config, mergeEvents, fakeExecutor } = setupScriptedWorkspace(script, { prState: 'OPEN' });
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 0,
      merge: true,
      mergeSettleTimeoutMs: 2500
    }, fakeExecutor);

    assert.strictEqual(mergeEvents.length, 1, 'The floored fallback settle gate still attempts the --auto merge once');
    assert.ok(
      mergeEvents[0].checksCalls <= 6,
      `pollIntervalMs 0 fallback is floored so the gate polls at most a few times in 2500ms (issued after ${mergeEvents[0].checksCalls} check poll(s))`
    );
    assert.strictEqual(report.merge.status, 'awaiting_merge', 'Unsettled required checks at the bound are awaiting_merge');
    assert.strictEqual(report.shipStatus, 'awaiting_merge');
    assert.strictEqual(report.success, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// CR-201 regression: an ADO PR whose branch policies settle to an empty set
// at the merge gate has nothing to wait for. `checkPrStatus` reports
// `completed: false` and `pendingCount: 0` for zero policies (spec 00099), so
// the gate must treat that empty set as vacuously settled and issue the
// completing merge instead of burning the settle bound in awaiting_merge.
test('00108 CR-201: ADO merge gate treats zero policies as settled and completes the pull request', { timeout: 30000 }, async () => {
  const policyScript = [
    [ADO_POLICY_PASS], // convergence round
    [ADO_POLICY_PASS], // confirmation snapshot -> converged
    []                 // merge gate: no policies remain; nothing to wait for
  ];
  const { tmpDir, config, calls, mergeEvents, fakeExecutor } = setupAdoScriptedWorkspace(policyScript, { prState: 'completed' });
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 0,
      merge: true,
      mergePollIntervalMs: 5,
      mergeSettleTimeoutMs: 5000
    }, fakeExecutor);

    assert.strictEqual(report.reviewConvergence.converged, true, 'Review converged before the ADO merge gate');
    assert.strictEqual(mergeEvents.length, 1, 'The zero-policy ADO pull request is completed exactly once');
    assert.strictEqual(mergeEvents[0].cmd, 'az repos pr update --id 42 --status completed --output json', 'ADO completion is issued with no settle wait');
    assert.ok(calls.some((c) => c.includes('az repos pr show') && c.includes('--query status')), 'The completed state is observed after the merge command');
    assert.strictEqual(report.merge.settled, true, 'An empty check set with pendingCount 0 is vacuously settled');
    assert.strictEqual(report.merge.attempted, true, 'The merge command was issued');
    assert.strictEqual(report.merge.ok, true, 'Observed completed records merge success');
    assert.strictEqual(report.merge.status, 'merged');
    assert.strictEqual(report.shipStatus, 'delivered');
    assert.strictEqual(report.success, true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// 00137 review regression: on GitHub, an empty rollup at merge settle after
// convergence already observed real checks is anomalous, not a vacuous
// settle. It must exhaust the bounded malformed-poll cap and never merge,
// while a genuinely checkless PR (CR-201 ADO shape) still settles vacuously.
test('00137 review: GitHub merge gate fails loudly on empty rollup after checks were observed', { timeout: 30000 }, async () => {
  const script = [
    [LINT_PASS], // convergence round
    [LINT_PASS], // confirmation snapshot -> converged
    []           // merge gate: checks vanish (clamped empty thereafter)
  ];
  const { tmpDir, config, mergeEvents, fakeExecutor } = setupScriptedWorkspace(script, { prState: 'OPEN' });
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 0,
      merge: true,
      mergePollIntervalMs: 5,
      mergeSettleTimeoutMs: 8000
    }, fakeExecutor);

    assert.strictEqual(mergeEvents.length, 0, 'No merge is attempted on an empty rollup after checks were observed');
    assert.strictEqual(report.merge.settled, false, 'The settle gate does not report settled');
    assert.strictEqual(report.merge.status, 'awaiting_merge');
    assert.strictEqual(report.shipStatus, 'awaiting_merge');
    assert.strictEqual(report.success, false);
    assert.match(String(report.merge.rollupError || report.merge.error || ''), /empty check rollup/i, 'The bounded empty-rollup failure is reported');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// CR-202 + CR-203 regression: a non-GitHub PR whose required checks are still
// pending at the settle bound never issues a merge command, so the audit
// record must say `attempted: false`. With `--run-id` and an active PR, the
// same awaiting_merge outcome pauses Step 8 (`completed` step, preserved
// shipStatus) instead of recording a step failure, matching sdw-run.
test('00108 CR-202/CR-203: unsettled ADO checks record attempted false and pause Step 8 as awaiting_merge', { timeout: 30000 }, async () => {
  const policyScript = [
    [ADO_POLICY_PASS],   // convergence round
    [ADO_POLICY_PASS],   // confirmation snapshot -> converged
    [ADO_POLICY_PENDING] // merge gate: required policy never settles (clamped)
  ];
  const { tmpDir, config, mergeEvents, fakeExecutor } = setupAdoScriptedWorkspace(policyScript, { prState: 'active' });
  const runId = 'run-ado-unsettled-merge';
  const stateFilePath = writeRunState(tmpDir, runId, {
    runId,
    status: 'in_progress',
    score: 9,
    steps: {
      4: { step: 4, name: 'code_review', status: 'completed' },
      6: { step: 6, name: 'conformance_score', status: 'completed' },
      7: { step: 7, name: 'delegated_review', status: 'completed' },
      8: { step: 8, name: 'pr_preparation', status: 'in_progress' }
    }
  });
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      runId,
      maxIterations: 1,
      pollIntervalMs: 0,
      merge: true,
      mergePollIntervalMs: 5,
      mergeSettleTimeoutMs: 300
    }, fakeExecutor);

    assert.strictEqual(mergeEvents.length, 0, 'No plain ADO completion is issued while required policies are pending');
    assert.strictEqual(report.merge.settled, false, 'The pending policy never settled within the bound');
    assert.strictEqual(report.merge.attempted, false, 'No merge command was issued, so attempted must be false');
    assert.strictEqual(report.merge.ok, false);
    assert.strictEqual(report.merge.status, 'awaiting_merge');
    assert.strictEqual(report.shipStatus, 'awaiting_merge');
    assert.strictEqual(report.success, false, 'The standalone CLI still reports not delivered');

    const saved = JSON.parse(fs.readFileSync(stateFilePath, 'utf8'));
    assert.strictEqual(saved.steps[8].status, 'completed', 'awaiting_merge with an active PR pauses Step 8 instead of failing it');
    assert.strictEqual(saved.steps[8].output.shipStatus, 'awaiting_merge', 'Run state preserves the awaiting_merge verdict');
    assert.strictEqual(saved.steps[8].output.merge.status, 'awaiting_merge');
    assert.strictEqual(saved.steps[8].output.merge.attempted, false, 'Run state merge output records that no merge was attempted');
    assert.notStrictEqual(saved.status, 'completed', 'Run state must not be completed while the merge is awaiting');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
