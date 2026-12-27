'use strict';

// Spec 00099 / issue #129: sdw-ship-pr declared "All checks passed ... Review
// converged successfully" ~6s after PR creation, while the Actions `test`
// check was still running and later failed. Convergence must wait until the
// checks associated with the PR head reach a terminal state; a snapshot taken
// before a check is associated (or one reporting a non-terminal state) is
// pending, not passed.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');

const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
const { createScmProvider } = require('../skills/sdw-spec/scripts/scm_provider_contract.cjs');

function setupTestWorkspace() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ship-convergence-'));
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

// Fake SCM executor whose `gh pr checks` snapshots follow `script` in call
// order (clamped at the last entry). Native watch stays off (the probe
// returns no --exit-status help), so every snapshot comes from policy
// polling: round reads and checksStart polls consume the script in order.
function setupScriptedChecksWorkspace(script) {
  const { tmpDir, config } = setupTestWorkspace();
  const calls = [];
  let call = 0;
  const fakeExecutor = (cmd) => {
    calls.push(cmd);
    if (cmd.includes('pr checks --help')) return '';
    if (cmd.includes('pr checks')) {
      return JSON.stringify(script[Math.min(call++, script.length - 1)]);
    }
    if (cmd.includes('reviewThreads')) {
      const fileMatch = cmd.match(/--input\s+"([^"]+)"/);
      if (fileMatch && fs.existsSync(fileMatch[1])) {
        const fileContent = fs.readFileSync(fileMatch[1], 'utf8');
        if (!fileContent.includes('reviewThreads')) return '';
      }
      return JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes: [] } } } } });
    }
    if (cmd.includes('gh repo view')) {
      return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    }
    if (cmd.includes('gh pr list')) {
      return JSON.stringify([{ number: 42, url: 'https://github.com/fake-owner/fake-repo/pull/42', headRefName: 'develop', baseRefName: 'master' }]);
    }
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    return '';
  };
  return { tmpDir, config, calls, fakeExecutor };
}

test('00099 AC1: convergence does not declare success before a late-associated check reaches a terminal state', async () => {
  const lintPass = { name: 'lint', state: 'pass', bucket: 'pass', link: 'https://github.com/fake-owner/fake-repo/actions/runs/111/job/1' };
  const testPending = { name: 'test', state: 'pending', bucket: 'pending', link: 'https://github.com/fake-owner/fake-repo/actions/runs/222/job/2' };
  const testFail = { name: 'test', state: 'fail', bucket: 'fail', link: 'https://github.com/fake-owner/fake-repo/actions/runs/222/job/2' };
  // Snapshot timeline (one entry per `gh pr checks` call, in order):
  //   0: no check associated with the PR head yet (just after PR creation)
  //   1: checksStart poll sees only the fast `lint` check
  //   2: convergence round reads the pass-only snapshot; the `test` Actions
  //      run is not associated yet, so this snapshot must not converge
  //   3: `test` appears, still running
  //   4: `test` reaches a terminal failed state
  const script = [
    [],
    [lintPass],
    [lintPass],
    [lintPass, testPending],
    [lintPass, testFail]
  ];
  const { tmpDir, config, fakeExecutor } = setupScriptedChecksWorkspace(script);
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 4,
      pollIntervalMs: 5,
      checksStartTimeoutMs: 1000,
      checksStartIntervalMs: 10
    }, fakeExecutor);

    assert.strictEqual(report.reviewConvergence.converged, false, 'A pass-only snapshot taken before the test check is associated must not converge');
    assert.strictEqual(report.success, false, 'Delivery must not succeed while the late-associated test check failed');
    assert.strictEqual(report.shipStatus, 'review_pending', 'The failing late-associated check leaves the PR pending review, not delivered');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00099 AC1: Azure DevOps checkPrStatus treats an empty policy list as pending, not passed', async () => {
  const provider = createScmProvider('ado', {
    executor: (cmd) => {
      if (cmd.includes('policy list')) return '[]';
      if (cmd.includes('pr show')) return JSON.stringify({ status: 'active' });
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });

  const status = await provider.checkPrStatus(42);
  assert.deepStrictEqual(status.checks, [], 'No policy is associated with the PR yet');
  assert.strictEqual(status.allPassed, false, 'No associated policy yet is pending, not passed (mirrors the GitHub no-checks contract)');
  assert.strictEqual(status.completed, false, 'No associated policy yet has not reached a terminal state');
});

test('00099 AC1: convergence does not pass a check whose state is not a known terminal pass', async () => {
  const { tmpDir, config, fakeExecutor } = setupScriptedChecksWorkspace([
    [{ name: 'test', state: 'unknown', bucket: 'unknown', link: 'https://github.com/fake-owner/fake-repo/actions/runs/222/job/2' }]
  ]);
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 2,
      pollIntervalMs: 0
    }, fakeExecutor);

    assert.strictEqual(report.reviewConvergence.converged, false, 'An unknown/non-terminal check state must not converge as passed');
    assert.strictEqual(report.success, false);
    assert.strictEqual(report.shipStatus, 'review_pending');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00099 CR-001: native-watch confirmation settle is bounded even when the watch returns immediately', async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const lintPass = { name: 'lint', state: 'pass', bucket: 'pass', link: 'https://github.com/fake-owner/fake-repo/actions/runs/111/job/1' };
  const testPending = { name: 'test', state: 'pending', bucket: 'pending', link: 'https://github.com/fake-owner/fake-repo/actions/runs/222/job/2' };
  const calls = [];
  let firstChecksAt = null;
  const checksNow = () => {
    if (firstChecksAt === null) firstChecksAt = Date.now();
    // The slower `test` run is associated with the PR head only 400 ms
    // after the first snapshot; a confirmation taken immediately (native
    // watch on the already-finished lint run) would miss it.
    return Date.now() - firstChecksAt < 400 ? [lintPass] : [lintPass, testPending];
  };
  const fakeExecutor = (cmd) => {
    calls.push(cmd);
    if (cmd.includes('gh run watch --help')) return 'FLAGS\n      --exit-status   Exit with non-zero status if run fails\n      --interval      Refresh interval';
    if (cmd.includes('gh run watch')) return '';
    if (cmd.includes('pr checks --help')) return '';
    if (cmd.includes('pr checks')) return JSON.stringify(checksNow());
    if (cmd.includes('reviewThreads')) {
      return JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes: [] } } } } });
    }
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    if (cmd.includes('gh pr list')) return JSON.stringify([{ number: 42, url: 'https://github.com/fake-owner/fake-repo/pull/42', headRefName: 'develop', baseRefName: 'master' }]);
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    return '';
  };
  try {
    const startedAt = Date.now();
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 3,
      pollIntervalMs: 50,
      checksStartTimeoutMs: 1000,
      checksStartIntervalMs: 10
    }, fakeExecutor);
    const elapsedMs = Date.now() - startedAt;

    assert.ok(calls.some(c => c.includes('gh run watch') && c.includes('--exit-status')), 'The native-watch path must be exercised');
    assert.ok(elapsedMs >= 900, `Confirmation settle must elapse before the confirmation snapshot (elapsed ${elapsedMs}ms)`);
    assert.strictEqual(report.reviewConvergence.converged, false, 'A late-associated pending check must not converge as passed');
    assert.strictEqual(report.success, false);
    assert.strictEqual(report.shipStatus, 'review_pending');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00099 CR-003: a later checksStart timeout does not overwrite an earlier detection', async () => {
  const pending = [{ name: 'review', state: 'pending', bucket: 'pending', link: 'https://github.com/fake-owner/fake-repo/actions/runs/111/job/1' }];
  const pass = [{ name: 'review', state: 'pass', bucket: 'pass', link: 'https://github.com/fake-owner/fake-repo/actions/runs/111/job/1' }];
  // Snapshot timeline (one entry per `gh pr checks` call, in order):
  //   0: round 1 reads a pending check
  //   1: checksStart detects it (detected: true)
  //   2: round 2 reads all-pass and enters confirmation
  //   3..: confirmation checksStart polls see no checks and time out
  //        (detected: false must not overwrite the earlier detection);
  //        the clamped tail reads pending so the loop ends unconfirmed.
  const script = [pending, pending, pass, [], [], [], [], [], [], pending, pending];
  const { tmpDir, config, fakeExecutor } = setupScriptedChecksWorkspace(script);
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 2,
      pollIntervalMs: 5,
      checksStartTimeoutMs: 50,
      checksStartIntervalMs: 10,
      maxPreemptions: 0
    }, fakeExecutor);

    assert.strictEqual(report.reviewConvergence.converged, false, 'The unconfirmed snapshot must not converge');
    assert.strictEqual(report.success, false);
    assert.strictEqual(report.reviewConvergence.checksStart.detected, true, 'Earliest successful detection is kept; a later timeout does not overwrite it');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00099 CR-004: Azure DevOps approved/notApplicable policies are terminal pass states', async () => {
  const provider = createScmProvider('ado', {
    executor: (cmd) => {
      if (cmd.includes('policy list')) return JSON.stringify([
        { id: 1, status: 'approved', configuration: { type: { displayName: 'build' } } },
        { id: 2, status: 'notApplicable', configuration: { type: { displayName: 'work-item-linking' } } }
      ]);
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });

  const status = await provider.checkPrStatus(42);
  assert.strictEqual(status.allPassed, true, 'approved and notApplicable policies pass');
  assert.strictEqual(status.pendingCount, 0);
  assert.strictEqual(status.failedCount, 0);

  const unknownProvider = createScmProvider('ado', {
    executor: (cmd) => {
      if (cmd.includes('policy list')) return JSON.stringify([
        { id: 3, status: 'mysteryState', configuration: { type: { displayName: 'build' } } }
      ]);
      throw new Error(`Unexpected command: ${cmd}`);
    }
  });
  const unknownStatus = await unknownProvider.checkPrStatus(42);
  assert.strictEqual(unknownStatus.allPassed, false, 'An unknown ADO policy state is pending, not passed');
  assert.strictEqual(unknownStatus.pendingCount, 1);
});

test('00099 CR-004: an approved check replaced by a queued run triggers preemption adaptation', async () => {
  const script = [
    [
      { name: 'policy', state: 'approved', bucket: 'approved' },
      { name: 'ci', state: 'pending', bucket: 'pending' }
    ],
    [
      { name: 'policy', state: 'pending', bucket: 'pending' },
      { name: 'ci', state: 'pending', bucket: 'pending' }
    ],
    [
      { name: 'policy', state: 'pass', bucket: 'pass' },
      { name: 'ci', state: 'pass', bucket: 'pass' }
    ]
  ];
  const { tmpDir, config, fakeExecutor } = setupScriptedChecksWorkspace(script);
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 2,
      pollIntervalMs: 0
    }, fakeExecutor);

    assert.strictEqual(report.reviewConvergence.preemptions, 1, 'approved (passed) to pending is a replacement run and resets the window');
    assert.strictEqual(report.reviewConvergence.converged, true, 'The replacement run is followed to convergence');
    assert.strictEqual(report.success, true);
    assert.strictEqual(report.shipStatus, 'delivered');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// Spec 00137 / issue #207: a polling loop over `gh pr checks --json
// bucket,name --jq ...` printed an empty bucket on every poll and never
// matched a terminal state. The wait must map the real bucket values
// explicitly and fail loudly (raw output + stderr attached) after bounded
// retries on an empty or bucket-missing rollup, never loop as pending.

test('00137 AC1: GitHub checkPrStatus maps pass/fail/pending/skipping/cancel buckets explicitly', async () => {
  const cases = [
    { bucket: 'pass', allPassed: true, completed: true, pendingCount: 0, failedCount: 0 },
    { bucket: 'fail', allPassed: false, completed: true, pendingCount: 0, failedCount: 1 },
    { bucket: 'pending', allPassed: false, completed: false, pendingCount: 1, failedCount: 0 },
    { bucket: 'skipping', allPassed: true, completed: true, pendingCount: 0, failedCount: 0 },
    { bucket: 'cancel', allPassed: false, completed: true, pendingCount: 0, failedCount: 1 }
  ];
  for (const expected of cases) {
    const provider = createScmProvider('github', {
      executor: (cmd) => {
        if (cmd.includes('pr checks')) {
          return JSON.stringify([{ name: 'ci', state: expected.bucket, bucket: expected.bucket, link: '' }]);
        }
        throw new Error(`Unexpected command: ${cmd}`);
      }
    });
    const status = await provider.checkPrStatus(42);
    assert.strictEqual(status.rollupMalformed, false, `bucket "${expected.bucket}" is a valid gh bucket`);
    assert.strictEqual(status.allPassed, expected.allPassed, `bucket "${expected.bucket}" allPassed`);
    assert.strictEqual(status.completed, expected.completed, `bucket "${expected.bucket}" is ${expected.completed ? 'terminal' : 'the only non-terminal bucket'}`);
    assert.strictEqual(status.pendingCount, expected.pendingCount, `bucket "${expected.bucket}" pendingCount`);
    assert.strictEqual(status.failedCount, expected.failedCount, `bucket "${expected.bucket}" failedCount`);
  }
  assert.deepStrictEqual([...sdwShipPr.GH_TERMINAL_BUCKETS].sort(), ['cancel', 'fail', 'pass', 'skipping']);
  assert.ok(sdwShipPr.GH_PASS_BUCKETS.has('pass') && sdwShipPr.GH_PASS_BUCKETS.has('skipping'), 'pass/skipping are the terminal pass buckets');
  assert.ok(sdwShipPr.GH_FAIL_BUCKETS.has('fail') && sdwShipPr.GH_FAIL_BUCKETS.has('cancel'), 'fail/cancel are the terminal fail buckets');
  assert.ok(sdwShipPr.GH_PENDING_BUCKETS.has('pending') && !sdwShipPr.GH_TERMINAL_BUCKETS.has('pending'), 'pending is explicit and non-terminal');
});

test('00137 AC2/AC3: bucket-missing, empty, and malformed-JSON rollups are flagged with raw output and stderr', async () => {
  const missingBucket = createScmProvider('github', {
    executor: () => JSON.stringify([{ name: 'test', state: '', bucket: '', link: '' }])
  });
  const missingStatus = await missingBucket.checkPrStatus(42);
  assert.strictEqual(missingStatus.rollupMalformed, true, 'A bucket-missing row is malformed, not pending');
  assert.strictEqual(missingStatus.allPassed, false);
  assert.strictEqual(missingStatus.completed, false);
  assert.match(missingStatus.rollupError, /missing a bucket value/, 'The error names the missing bucket');
  assert.match(missingStatus.rollupError, /raw output:.*test/, 'The error attaches the raw rollup output');
  assert.match(missingStatus.rollupError, /stderr:/, 'The error carries the stderr section');

  const malformedJson = createScmProvider('github', {
    executor: () => {
      const err = new Error('exit 1');
      err.stdout = 'not-json-xyz';
      err.stderr = 'gh boom stderr';
      throw err;
    }
  });
  const malformedStatus = await malformedJson.checkPrStatus(42);
  assert.strictEqual(malformedStatus.rollupMalformed, true, 'Malformed JSON is malformed, not a line-parsed pending check');
  assert.match(malformedStatus.rollupError, /not-json-xyz/, 'Malformed JSON attaches the raw stdout');
  assert.match(malformedStatus.rollupError, /gh boom stderr/, 'Malformed JSON does not suppress stderr');

  const emptyOutput = createScmProvider('github', { executor: () => '' });
  const emptyStatus = await emptyOutput.checkPrStatus(42);
  assert.strictEqual(emptyStatus.rollupMalformed, true, 'Empty stdout is an empty rollup, not a valid snapshot');
  assert.match(emptyStatus.rollupError, /empty check rollup output/, 'The error names the empty rollup');

  const noChecksYet = createScmProvider('github', { executor: () => '[]' });
  const emptyArrayStatus = await noChecksYet.checkPrStatus(42);
  assert.strictEqual(emptyArrayStatus.rollupMalformed, false, 'A valid empty array stays a pre-association snapshot for the bounded checks-start wait');
  assert.strictEqual(emptyArrayStatus.allPassed, false);
  assert.strictEqual(emptyArrayStatus.completed, false);
});

test('00137 AC2/AC5: an empty rollup on every poll terminates the wait with a clear bounded error', async () => {
  const { tmpDir, config, fakeExecutor } = setupScriptedChecksWorkspace([[]]);
  try {
    const startedAt = Date.now();
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 5,
      pollIntervalMs: 100,
      checksStartTimeoutMs: 120,
      checksStartIntervalMs: 10
    }, fakeExecutor);
    const elapsedMs = Date.now() - startedAt;

    assert.ok(elapsedMs < 5000, `The empty-rollup wait terminates at its bound instead of looping (elapsed ${elapsedMs}ms)`);
    assert.ok(report.reviewConvergence.rounds < 5, `The wait stops before the round ceiling (rounds ${report.reviewConvergence.rounds})`);
    assert.strictEqual(report.reviewConvergence.converged, false);
    assert.strictEqual(report.success, false);
    assert.strictEqual(report.shipStatus, 'review_pending');
    assert.strictEqual(report.reviewConvergence.checksStart.detected, false, 'No check ever started');
    assert.ok(report.reviewConvergence.checksStart.polls >= 2, 'The empty rollup was retried a bounded number of times');
    assert.match(report.reviewConvergence.rollupError, /Malformed or empty check rollup after \d+ poll attempt\(s\)/, 'The terminal error names the bounded retry exhaustion');
    assert.match(report.reviewConvergence.rollupError, /raw output: \[\]/, 'The terminal error attaches the raw empty rollup');
    assert.strictEqual(report.error, report.reviewConvergence.rollupError, 'The report carries the same clear error');
    assert.strictEqual(report.blocking, true, 'An empty rollup blocks delivery loudly, not as a healthy pending wait');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00137 AC2/AC5/AC3: a bucket-missing rollup on every poll terminates the wait with raw output attached', async () => {
  const { tmpDir, config, fakeExecutor } = setupScriptedChecksWorkspace([
    [{ name: 'test', state: '', bucket: '', link: '' }]
  ]);
  try {
    const startedAt = Date.now();
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 5,
      pollIntervalMs: 100,
      checksStartTimeoutMs: 120,
      checksStartIntervalMs: 10
    }, fakeExecutor);
    const elapsedMs = Date.now() - startedAt;

    assert.ok(elapsedMs < 5000, `The bucket-missing wait terminates at its bound instead of looping (elapsed ${elapsedMs}ms)`);
    assert.ok(report.reviewConvergence.rounds < 5, `The wait stops before the round ceiling (rounds ${report.reviewConvergence.rounds})`);
    assert.strictEqual(report.reviewConvergence.converged, false);
    assert.strictEqual(report.success, false);
    assert.strictEqual(report.shipStatus, 'review_pending');
    assert.match(report.reviewConvergence.rollupError, /missing a bucket value/, 'The terminal error names the bucket-missing row');
    assert.match(report.reviewConvergence.rollupError, /raw output:.*test/, 'The terminal error attaches the raw rollup output');
    assert.match(report.reviewConvergence.rollupError, /stderr:/, 'The terminal error carries the stderr section');
    assert.strictEqual(report.error, report.reviewConvergence.rollupError);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// 00137 review regression: a malformed round snapshot that is still below the
// bounded-poll cap must gate the round (wait and retry) instead of falling
// through to the failing-checks fixer on broken data. The snapshot mixes a
// bucket-missing row with a fail row; the marker reviewFixCommand must never
// be invoked, and the wait must terminate via the bounded rollup error.
test('00137 review: sub-cap malformed round snapshot never reaches the failing-checks fixer', async () => {
  const lintPass = { name: 'lint', state: 'pass', bucket: 'pass', link: 'https://github.com/fake-owner/fake-repo/actions/runs/111/job/1' };
  const malformedWithFail = [
    { name: 'test', state: '', bucket: '', link: '' },
    { name: 'lint', state: 'fail', bucket: 'fail', link: 'https://github.com/fake-owner/fake-repo/actions/runs/111/job/1' }
  ];
  const { tmpDir, config, calls, fakeExecutor } = setupScriptedChecksWorkspace([
    [],                  // checks-start: nothing associated yet
    [lintPass],          // checks-start detects the fast check
    malformedWithFail    // round snapshots (clamped): malformed + failing
  ]);
  try {
    const startedAt = Date.now();
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 5,
      pollIntervalMs: 50,
      checksStartTimeoutMs: 1000,
      checksStartIntervalMs: 10,
      reviewFixCommand: 'MARKER_FIXER_COMMAND'
    }, fakeExecutor);
    const elapsedMs = Date.now() - startedAt;

    assert.ok(!calls.includes('MARKER_FIXER_COMMAND'), 'The fixer must never run on a malformed rollup snapshot');
    assert.ok(elapsedMs < 10000, `The bounded malformed wait terminates (elapsed ${elapsedMs}ms)`);
    assert.strictEqual(report.reviewConvergence.converged, false);
    assert.strictEqual(report.success, false);
    assert.match(report.reviewConvergence.rollupError, /Malformed or empty check rollup after \d+ poll attempt\(s\)/, 'The sub-cap malformed polls exhaust a bounded cap');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// 00137 review round 2 regression: the confirmation snapshot is gated like a
// round snapshot. A malformed confirmation snapshot (bucket-missing row plus
// a fail row) after an all-pass round must not fall through to the
// failing-checks fixer, and must terminate via the bounded rollup cap.
test('00137 review: malformed confirmation snapshot never reaches the failing-checks fixer', async () => {
  const lintPass = { name: 'lint', state: 'pass', bucket: 'pass', link: 'https://github.com/fake-owner/fake-repo/actions/runs/111/job/1' };
  const malformedWithFail = [
    { name: 'test', state: '', bucket: '', link: '' },
    { name: 'lint', state: 'fail', bucket: 'fail', link: 'https://github.com/fake-owner/fake-repo/actions/runs/111/job/1' }
  ];
  const { tmpDir, config, calls, fakeExecutor } = setupScriptedChecksWorkspace([
    [],                  // checks-start: nothing associated yet
    [lintPass],          // checks-start detects the fast check
    [lintPass],          // round snapshot: all pass -> confirmation path
    malformedWithFail    // confirmation snapshot (clamped): malformed + failing
  ]);
  try {
    const startedAt = Date.now();
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 5,
      pollIntervalMs: 50,
      checksStartTimeoutMs: 1000,
      checksStartIntervalMs: 10,
      reviewFixCommand: 'MARKER_FIXER_COMMAND'
    }, fakeExecutor);
    const elapsedMs = Date.now() - startedAt;

    assert.ok(!calls.includes('MARKER_FIXER_COMMAND'), 'The fixer must never run on a malformed confirmation snapshot');
    assert.ok(elapsedMs < 10000, `The bounded malformed wait terminates (elapsed ${elapsedMs}ms)`);
    assert.strictEqual(report.reviewConvergence.converged, false);
    assert.strictEqual(report.success, false);
    assert.match(report.reviewConvergence.rollupError, /Malformed or empty check rollup after \d+ poll attempt\(s\)/, 'The malformed confirmation polls exhaust a bounded cap');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_ship_pr_help.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync, spawnSync } = require('child_process');

const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');

const SCRIPT_PATH = path.resolve(__dirname, '../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');

// AC1 bundle: subcommands and representative current options must appear in usage.
const EXPECTED_SUBCOMMANDS = ['list-threads', 'resolve-thread', 'check-status', 'dirty-plan'];
const EXPECTED_OPTIONS = ['--spec', '--run-id', '--push', '--poll-pr', '--merge', '--dry-run', '--json', '--help'];

function git(tmpDir, args) {
  return execSync(`git ${args}`, { cwd: tmpDir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

// A temp git repo with a dirty worktree and a run-state file, plus fake
// `gh`/`az` executables on PATH logging every invocation to a temp file.
// Real provider CLIs are never invoked in these tests.
function setupFixture() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ship-pr-help-'));
  const binDir = path.join(tmpDir, 'bin');
  const logPath = path.join(tmpDir, 'provider-calls.log');
  fs.mkdirSync(binDir, { recursive: true });
  for (const exe of ['gh', 'az']) {
    const fakePath = path.join(binDir, exe);
    fs.writeFileSync(fakePath, `#!/bin/sh\necho "${exe} $@" >> "${logPath}"\nexit 0\n`, { encoding: 'utf8', mode: 0o755 });
  }

  git(tmpDir, 'init -q -b main');
  git(tmpDir, 'config user.email "help-test@example.com"');
  git(tmpDir, 'config user.name "help-test"');
  fs.writeFileSync(path.join(tmpDir, 'tracked.txt'), 'clean\n', 'utf8');
  git(tmpDir, 'add tracked.txt');
  git(tmpDir, 'commit -q -m init');

  // Dirty worktree + run state that help/error paths must leave untouched.
  fs.writeFileSync(path.join(tmpDir, 'tracked.txt'), 'clean\ndirty-change\n', 'utf8');
  fs.writeFileSync(path.join(tmpDir, 'untracked.txt'), 'untracked\n', 'utf8');
  const stateDir = path.join(tmpDir, '.sdw', 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  const statePath = path.join(stateDir, 'run-help.state.json');
  const stateBefore = `${JSON.stringify({ runId: 'run-help', status: 'in_progress' }, null, 2)}\n`;
  fs.writeFileSync(statePath, stateBefore, 'utf8');

  const snapshot = () => ({
    status: git(tmpDir, 'status --porcelain -uall'),
    tracked: fs.readFileSync(path.join(tmpDir, 'tracked.txt'), 'utf8'),
    untracked: fs.readFileSync(path.join(tmpDir, 'untracked.txt'), 'utf8'),
    state: fs.readFileSync(statePath, 'utf8'),
    stateBefore,
    log: fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf8') : ''
  });

  return { tmpDir, binDir, logPath, statePath, snapshot };
}

function runCli(fixture, args) {
  const env = { ...process.env, PATH: `${fixture.binDir}${path.delimiter}${process.env.PATH}` };
  delete env.NODE_TEST_CONTEXT;
  return spawnSync(process.execPath, [SCRIPT_PATH, ...args], {
    cwd: fixture.tmpDir,
    env,
    encoding: 'utf8'
  });
}

function assertNoSideEffects(fixture, before) {
  const after = fixture.snapshot();
  assert.strictEqual(after.log, '', 'no fake gh/az invocation may be logged');
  assert.strictEqual(after.status, before.status, 'worktree status unchanged');
  assert.strictEqual(after.tracked, before.tracked, 'tracked file content unchanged');
  assert.strictEqual(after.untracked, before.untracked, 'untracked file content unchanged');
  assert.strictEqual(after.state, before.state, 'run state unchanged');
}

test('AC1/AC2/AC5: --help prints usage naming subcommands and options, exits 0, with zero side effects', () => {
  const fixture = setupFixture();
  try {
    const before = fixture.snapshot();
    const result = runCli(fixture, ['--help']);
    assert.strictEqual(result.status, 0, `expected exit 0, stderr: ${result.stderr}`);
    for (const subcommand of EXPECTED_SUBCOMMANDS) {
      assert.ok(result.stdout.includes(subcommand), `usage names subcommand ${subcommand}`);
    }
    for (const option of EXPECTED_OPTIONS) {
      assert.ok(result.stdout.includes(option), `usage names option ${option}`);
    }
    assertNoSideEffects(fixture, before);
  } finally {
    fs.rmSync(fixture.tmpDir, { recursive: true, force: true });
  }
});

test('AC1/AC2/AC5: -h prints usage and exits 0 with zero side effects', () => {
  const fixture = setupFixture();
  try {
    const before = fixture.snapshot();
    const result = runCli(fixture, ['-h']);
    assert.strictEqual(result.status, 0, `expected exit 0, stderr: ${result.stderr}`);
    assert.ok(result.stdout.includes('list-threads'), 'usage names subcommands');
    assert.ok(result.stdout.includes('--dry-run'), 'usage names options');
    assertNoSideEffects(fixture, before);
  } finally {
    fs.rmSync(fixture.tmpDir, { recursive: true, force: true });
  }
});

test('AC3/AC5: unknown flag --bogus errors naming the flag, exits non-zero, with zero side effects', () => {
  const fixture = setupFixture();
  try {
    const before = fixture.snapshot();
    const result = runCli(fixture, ['--bogus']);
    assert.notStrictEqual(result.status, 0, 'expected a non-zero exit');
    assert.ok(`${result.stdout}\n${result.stderr}`.includes('--bogus'), 'error names --bogus');
    assertNoSideEffects(fixture, before);
  } finally {
    fs.rmSync(fixture.tmpDir, { recursive: true, force: true });
  }
});

test('AC3/AC5: typo flag --dry-runn is refused instead of falling through to shipping', () => {
  const fixture = setupFixture();
  try {
    const before = fixture.snapshot();
    const result = runCli(fixture, ['--dry-runn']);
    assert.notStrictEqual(result.status, 0, 'expected a non-zero exit');
    assert.ok(`${result.stdout}\n${result.stderr}`.includes('--dry-runn'), 'error names --dry-runn');
    assertNoSideEffects(fixture, before);
  } finally {
    fs.rmSync(fixture.tmpDir, { recursive: true, force: true });
  }
});

test('AC3/AC5: trailing --spec with no value errors naming --spec, with zero side effects', () => {
  const fixture = setupFixture();
  try {
    const before = fixture.snapshot();
    const result = runCli(fixture, ['--spec']);
    assert.notStrictEqual(result.status, 0, 'expected a non-zero exit');
    assert.ok(`${result.stdout}\n${result.stderr}`.includes('--spec'), 'error names --spec');
    assertNoSideEffects(fixture, before);
  } finally {
    fs.rmSync(fixture.tmpDir, { recursive: true, force: true });
  }
});

test('AC3/AC5: --spec followed by another flag (--dry-run) errors naming --spec', () => {
  const fixture = setupFixture();
  try {
    const before = fixture.snapshot();
    const result = runCli(fixture, ['--spec', '--dry-run']);
    assert.notStrictEqual(result.status, 0, 'expected a non-zero exit');
    assert.ok(`${result.stdout}\n${result.stderr}`.includes('--spec'), 'error names --spec');
    assertNoSideEffects(fixture, before);
  } finally {
    fs.rmSync(fixture.tmpDir, { recursive: true, force: true });
  }
});

test('AC3: unknown flag after a valid subcommand is refused before dispatch', () => {
  const fixture = setupFixture();
  try {
    const before = fixture.snapshot();
    const result = runCli(fixture, ['list-threads', '--pr', '3', '--bogus']);
    assert.notStrictEqual(result.status, 0, 'expected a non-zero exit');
    assert.ok(`${result.stdout}\n${result.stderr}`.includes('--bogus'), 'error names --bogus');
    assertNoSideEffects(fixture, before);
  } finally {
    fs.rmSync(fixture.tmpDir, { recursive: true, force: true });
  }
});

test('AC1/AC3/AC4 (unit): parseArgs sets help for --help/-h and records unknown and missing-value args', () => {
  assert.strictEqual(sdwShipPr.parseArgs(['--help']).help, true);
  assert.strictEqual(sdwShipPr.parseArgs(['-h']).help, true);
  assert.deepStrictEqual(sdwShipPr.parseArgs(['--bogus']).unknownArgs, ['--bogus']);
  assert.deepStrictEqual(sdwShipPr.parseArgs(['--dry-runn']).unknownArgs, ['--dry-runn']);
  assert.deepStrictEqual(sdwShipPr.parseArgs(['--spec']).unknownArgs, ['--spec']);
  assert.deepStrictEqual(sdwShipPr.parseArgs(['--spec', '--dry-run']).unknownArgs, ['--spec']);
  assert.deepStrictEqual(sdwShipPr.parseArgs(['--dirty-files']).unknownArgs, ['--dirty-files']);
});

test('AC4 (unit): parseArgs preserves existing results for valid flags, aliases, and subcommands', () => {
  const plain = sdwShipPr.parseArgs(['--dry-run']);
  assert.strictEqual(plain.dryRun, true);
  assert.strictEqual(plain.help, false);
  assert.deepStrictEqual(plain.unknownArgs, []);

  const aliased = sdwShipPr.parseArgs([
    'resolve-thread',
    '--pr-number', '7',
    '--thread-id', 'T1',
    '--comment', 'Fixed it.',
    '--model=anthropic/claude-sonnet-4',
    '--dirty-files=dirty.json',
    '--allow-merge',
    '--poll-pr',
    '--json'
  ]);
  assert.strictEqual(aliased.subcommand, 'resolve-thread');
  assert.strictEqual(aliased.pr, '7');
  assert.strictEqual(aliased.threadId, 'T1');
  assert.strictEqual(aliased.comment, 'Fixed it.');
  assert.strictEqual(aliased.model, 'anthropic/claude-sonnet-4');
  assert.strictEqual(aliased.dirtyFilesPath, 'dirty.json');
  assert.strictEqual(aliased.merge, true);
  assert.strictEqual(aliased.pollPr, true);
  assert.strictEqual(aliased.json, true);
  assert.deepStrictEqual(aliased.unknownArgs, []);

  const ship = sdwShipPr.parseArgs(['--spec', '00210-example', '--run-id', 'run-1', '--push', '--max-iterations', '2']);
  assert.strictEqual(ship.spec, '00210-example');
  assert.strictEqual(ship.runId, 'run-1');
  assert.strictEqual(ship.push, true);
  assert.strictEqual(ship.maxIterations, 2);
  assert.deepStrictEqual(ship.unknownArgs, []);
});
}

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_ship_pr_merge_settle.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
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
}

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_ship_pr_delivery_summary.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// Spec 00175: a generated pull-request body must carry a delivery summary
// derived from the specification, ahead of the commit list. These tests pin
// AC1-AC3 through the public sdw-ship-pr surfaces and stay silent on AC4-AC6,
// which other tasks own.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');

const GOAL = 'Deterministic delivery summaries make generated pull request bodies self describing. Reviewers no longer open the specification to recover intent.';
const BULLETS = [
  'Reviewers scan goal prose before commit hashes.',
  'User-visible behaviour moves into the generated body.',
  'Acceptance criteria count becomes visible at a glance.',
  'Split provenance names the parent specification.',
  'Commit hashes stay available below the summary.',
  'Sixth user-visible bullet must not be rendered.',
  'Seventh user-visible bullet must not be rendered.'
];
const AC_LINES = [
  '- AC1: render a delivery summary before the commit list.',
  '- AC2: state goal, bullets, AC count, and tracker id.',
  '- AC3: name the parent for a split child.',
  '- AC4: omit absent sections without an empty heading.',
  '- AC5: bound the section to twelve lines or eight hundred characters.',
  '- AC6: keep an explicit body verbatim apart from keyword and turbo.'
];

function setupWorkspace() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ship-summary-'));
  fs.mkdirSync(path.join(tmpDir, '.sdw', 'specs'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, '.sdw', 'state'), { recursive: true });
  const config = {
    scmProvider: 'none',
    baseBranch: 'master',
    pushDelivery: false,
    scmCodeReviewEnabled: false,
    requiredBuild: false,
    runAllTests: false,
    securityChecksEnabled: false
  };
  fs.writeFileSync(path.join(tmpDir, '.sdw', 'config.json'), JSON.stringify(config, null, 2), 'utf8');
  return { tmpDir, config };
}

function writeSpec(tmpDir, slug, { title, goal = GOAL, bullets = [], acLines = [], extraFrontmatter = '' }) {
  const spec = [
    '---',
    'id: "265"',
    `slug: ${slug}`,
    `title: "${title}"`,
    'source: github',
    'sourceIssue: 265',
    'type: feature',
    'status: ready-to-implement',
    extraFrontmatter,
    '---',
    `# Specification — ${title}`,
    '',
    '## Part 1 — For humans',
    '',
    '### Goal',
    '',
    goal,
    '',
    '### User-visible change',
    '',
    ...bullets.map((b) => `- ${b}`),
    '',
    '### Why',
    '',
    'The generated body currently shows only mechanics.',
    '',
    '## Part 2 — For the implementing agent',
    '',
    '### Acceptance Criteria',
    '',
    ...acLines,
    ''
  ].filter((line) => line !== undefined).join('\n');
  fs.writeFileSync(path.join(tmpDir, '.sdw', 'specs', `${slug}.md`), spec, 'utf8');
}

function gitExecutor() {
  return (cmd) => {
    if (cmd.startsWith('git log')) {
      return 'a1b2c3d4e5f6\x1fa1b2c3d\x1ffeat(summary): ship delivery prose\x1fSDW Tester\x1f2026-12-16';
    }
    if (cmd.startsWith('git diff')) return 'M\tskills/sdw-ship-pr/scripts/sdw_ship_pr.cjs';
    return '';
  };
}

async function generatedBody(tmpDir, config, specSlug, executor = gitExecutor(), runId) {
  const lines = [];
  const originalLog = console.log;
  console.log = (...args) => { lines.push(args.map(String).join(' ')); };
  try {
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: 'feature/delivery-summary', base: 'master', specSlug, dryRun: true, runId
    }, executor);
  } finally {
    console.log = originalLog;
  }
  return lines.join('\n');
}

function summarySection(body) {
  const start = body.indexOf('## Summary');
  const end = body.indexOf('## Commits');
  assert.ok(start >= 0, 'the generated body has a ## Summary block');
  assert.ok(end > start, 'the generated body has a ## Commits block after the summary');
  return body.slice(start, end);
}

test('00175 AC1: a generated body renders spec-derived delivery prose before the commit list', async () => {
  const { tmpDir, config } = setupWorkspace();
  const slug = '00990-delivery-summary-basic';
  writeSpec(tmpDir, slug, {
    title: 'Basic delivery summary',
    bullets: BULLETS.slice(0, 3),
    acLines: AC_LINES.slice(0, 3)
  });
  try {
    const body = await generatedBody(tmpDir, config, slug);
    const summary = summarySection(body);
    assert.match(summary, /self describing/i, 'the spec goal prose is rendered into the summary region');
    assert.match(summary, /no longer open the specification/i, 'the second goal sentence is rendered too');
    assert.ok(body.indexOf('self describing') < body.indexOf('## Commits'), 'the summary precedes the commit list');
    assert.match(body, /^-\s+`a1b2c3d` feat\(summary\): ship delivery prose/m, 'the commit list is still present');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 AC2: the summary states goal, up to five bullets, the AC count/range, and the tracker id', async () => {
  const { tmpDir, config } = setupWorkspace();
  const slug = '00991-delivery-summary-full';
  writeSpec(tmpDir, slug, { title: 'Full delivery summary', bullets: BULLETS, acLines: AC_LINES });
  try {
    const summary = summarySection(await generatedBody(tmpDir, config, slug));

    assert.match(summary, /self describing/i, 'the goal is stated in one or two sentences');
    assert.match(summary, /no longer open the specification/i, 'the goal keeps both sentences');

    const bulletMarker = /\b(Reviewers scan|User-visible behaviour|Acceptance criteria count|Split provenance|Commit hashes stay|Sixth user-visible|Seventh user-visible)\b/;
    const renderedBullets = summary.split(/\r?\n/)
      .filter((line) => /^\s*[-*]\s+/.test(line) && bulletMarker.test(line));
    assert.ok(renderedBullets.length >= 1 && renderedBullets.length <= 5,
      `the summary renders between one and five user-visible bullets (got ${renderedBullets.length})`);
    assert.doesNotMatch(summary, /Sixth user-visible bullet/, 'a sixth user-visible bullet is not rendered');
    assert.doesNotMatch(summary, /Seventh user-visible bullet/, 'a seventh user-visible bullet is not rendered');

    assert.ok(
      /(?:acceptance criteria|AC count|ACs)\D{0,60}\b6\b/i.test(summary) || /\b6\s+(?:acceptance criteria|ACs)\b/i.test(summary),
      'the summary states the acceptance-criteria count (6)'
    );
    assert.ok(
      /AC\s*1\s*[-–—,]\s*AC?\s*6/i.test(summary) || /\bAC\s*1\b[\s\S]{0,160}\bAC\s*6\b/i.test(summary),
      'the summary carries a compact AC list or range covering AC1 through AC6'
    );

    const nonClosingLines = summary.split(/\r?\n/)
      .filter((line) => !/^\s*(Closes|Fixes|Resolves)\b/i.test(line.trim()));
    assert.ok(nonClosingLines.some((line) => /\b265\b/.test(line)),
      'the linked tracker item id is stated in the summary prose, not only in the closing keyword');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 AC3: a split child names its parent specification and the delivered parent AC range', async () => {
  const { tmpDir, config } = setupWorkspace();
  const slug = '00992-split-child-summary';
  const splitGoal = 'This split delivers parent specification 00888-normal-spec AC3-AC7, renumbered locally AC1-AC5. ' + GOAL;
  writeSpec(tmpDir, slug, {
    title: 'Split child delivery summary',
    goal: splitGoal,
    bullets: BULLETS.slice(0, 2),
    acLines: AC_LINES.slice(0, 5)
  });
  try {
    const summary = summarySection(await generatedBody(tmpDir, config, slug));
    assert.match(summary, /00888/, 'the parent specification is named in the delivery summary');
    assert.match(summary, /AC\s*3\s*[-–—]\s*AC?\s*7/i, 'the delivered parent AC range AC3-AC7 is named');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 AC1: repeated dry-run ships render the same spec-derived summary', async () => {
  const { tmpDir, config } = setupWorkspace();
  const slug = '00993-delivery-summary-repeat';
  writeSpec(tmpDir, slug, {
    title: 'Repeatable delivery summary',
    bullets: BULLETS.slice(0, 4),
    acLines: AC_LINES
  });
  try {
    const first = summarySection(await generatedBody(tmpDir, config, slug));
    const second = summarySection(await generatedBody(tmpDir, config, slug));
    assert.strictEqual(second, first, 're-shipping the same spec re-renders a byte-identical summary');
    assert.match(first, /self describing/i, 'the stable summary is derived from the specification');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 AC1: the GitHub pull-request creation path sends the spec-derived summary in the body', async () => {
  const { tmpDir, config } = setupWorkspace();
  config.scmProvider = 'github';
  config.pushDelivery = true;
  const slug = '00994-delivery-summary-gh';
  writeSpec(tmpDir, slug, {
    title: 'GitHub delivery summary',
    bullets: BULLETS.slice(0, 3),
    acLines: AC_LINES
  });

  let createdBody = null;
  const executor = (cmd) => {
    if (cmd.startsWith('git log')) return gitExecutor()(cmd);
    if (cmd.startsWith('git diff')) return gitExecutor()(cmd);
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    if (cmd.includes('gh pr list')) return '[]';
    if (cmd.includes('--body-file')) {
      const match = cmd.match(/--body-file\s+"([^"]+)"/);
      if (match && fs.existsSync(match[1])) createdBody = fs.readFileSync(match[1], 'utf8');
    }
    if (cmd.includes('gh pr create')) return 'https://example.test/pull/94\n';
    return '';
  };

  try {
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: 'feature/delivery-summary-gh', base: 'master', specSlug: slug
    }, executor);
    assert.ok(createdBody, 'the GitHub create path supplied a body file');
    assert.match(createdBody, /self describing/i, 'the created PR body carries the spec-derived goal prose');
    assert.ok(createdBody.indexOf('self describing') < createdBody.indexOf('## Commits'),
      'the summary appears before the commit list in the created PR body');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00427 AC1: a run body places the datasheet between the delivery summary and commits, leaving the summary unchanged', async () => {
  const { tmpDir, config } = setupWorkspace();
  const slug = '00990-delivery-summary-basic';
  writeSpec(tmpDir, slug, {
    title: 'Basic delivery summary',
    bullets: BULLETS.slice(0, 3),
    acLines: AC_LINES.slice(0, 3)
  });
  const runId = 'run-delivery-datasheet-1';
  const step = (name, status) => ({
    name, status, startedAt: '2026-01-01T00:00:00.000Z', completedAt: '2026-01-01T00:00:10.000Z', output: {}
  });
  fs.writeFileSync(path.join(tmpDir, '.sdw', 'state', `${runId}.state.json`), JSON.stringify({
    runId,
    specSlug: slug,
    specPath: `.sdw/specs/${slug}.md`,
    mode: 'full',
    score: 9,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:01:00.000Z',
    steps: {
      4: step('implementation', 'completed'),
      6: step('delivery_commit', 'completed'),
      7: step('code_review', 'completed')
    }
  }, null, 2), 'utf8');
  try {
    const withoutRun = summarySection(await generatedBody(tmpDir, config, slug));
    const body = await generatedBody(tmpDir, config, slug, gitExecutor(), runId);
    const delivery = body.indexOf('## Delivery summary');
    const datasheet = body.indexOf('## Run datasheet');
    const commits = body.indexOf('## Commits');
    assert.ok(delivery >= 0 && datasheet > delivery && commits > datasheet,
      'datasheet sits between delivery summary and commits');
    assert.match(body.slice(datasheet, commits), new RegExp(`Run id: ${runId}`), 'datasheet names the run');
    assert.ok(body.includes(withoutRun), 'the delivery summary renders byte-identically alongside the datasheet');
    assert.match(withoutRun, /self describing/i, 'baseline summary still carries the goal prose');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 CR-004: the goal joins its first two sentences with a single space', async () => {
  const { tmpDir, config } = setupWorkspace();
  const slug = '00995-goal-sentence-spacing';
  writeSpec(tmpDir, slug, {
    title: 'Goal sentence spacing',
    bullets: BULLETS.slice(0, 1),
    acLines: AC_LINES.slice(0, 1)
  });
  try {
    const summary = summarySection(await generatedBody(tmpDir, config, slug));
    assert.ok(summary.includes(GOAL), 'the first two goal sentences render as exact prose with a single space between them');
    assert.doesNotMatch(summary, /self describing\.\s{2,}Reviewers/, 'the sentence join does not emit a double space');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 CR-001: the delivery-summary contract is documented in the protocol, FEATURES, and site copy', () => {
  const repoRoot = path.resolve(__dirname, '..');
  const protocol = fs.readFileSync(path.join(repoRoot, 'skills', 'sdw-ship-pr', 'references', 'ship_protocol.md'), 'utf8');
  assert.match(protocol, /## Delivery summary/i, 'ship_protocol.md names the delivery summary section');
  assert.match(protocol, /between `## Summary` and `## Commits`/i, 'ship_protocol.md states the placement');
  assert.match(protocol, /### Goal/i, 'ship_protocol.md names the Goal source');
  assert.match(protocol, /### User-visible change/i, 'ship_protocol.md names the User-visible change source');
  assert.match(protocol, /acceptance-criteria count/i, 'ship_protocol.md names the AC count');
  assert.match(protocol, /compact list or contiguous range/i, 'ship_protocol.md documents the AC list/range');
  assert.match(protocol, /tracker item id/i, 'ship_protocol.md names the tracker item id');
  assert.match(protocol, /parent specification/i, 'ship_protocol.md documents split parent provenance');
  assert.match(protocol, /12 lines and 800 characters/i, 'ship_protocol.md documents the line/character bound');
  assert.match(protocol, /omitted without leaving an empty/i, 'ship_protocol.md documents absent-section omission');
  assert.match(protocol, /explicit pull-request body[\s\S]{0,120}verbatim/i, 'ship_protocol.md preserves explicit bodies verbatim');

  const features = fs.readFileSync(path.join(repoRoot, 'FEATURES.md'), 'utf8');
  assert.match(features, /Spec-Derived Delivery Summary/i, 'FEATURES.md carries the ship-pr delivery-summary entry');
  const html = fs.readFileSync(path.join(repoRoot, 'docs', 'index.html'), 'utf8');
  assert.match(html, /Generated PR bodies include a spec-derived delivery summary/i, 'docs/index.html mentions the PR-body delivery summary');
});
}

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_ship_pr_delivery_summary_integration.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// Spec 00175, task 2: AC4-AC6 of the delivery-summary feature.
// AC1-AC3 are owned by tests/sdw_ship_pr_delivery_summary.test.cjs; these tests
// stay on degradation (AC4), the documented size bound (AC5) and verbatim
// explicit-body preservation (AC6), exercised through the dry-run and GitHub
// create paths so they cover the consumers named in the specification.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');

const HEAD = 'feature/delivery-summary';
const BASE = 'master';
const SINGLE_SENTENCE_GOAL = 'Deterministic delivery summaries make generated pull request bodies self describing.';
const BULLETS = [
  'Reviewers scan goal prose before commit hashes.',
  'User-visible behaviour moves into the generated body.',
  'Acceptance criteria count becomes visible at a glance.',
  'Split provenance names the parent specification.',
  'Commit hashes stay available below the summary.',
  'Sixth user-visible bullet must not be rendered.',
  'Seventh user-visible bullet must not be rendered.'
];
const AC_LINES = [
  '- AC1: render a delivery summary before the commit list.',
  '- AC2: state goal, bullets, AC count, and tracker id.',
  '- AC3: name the parent for a split child.',
  '- AC4: omit absent sections without an empty heading.',
  '- AC5: bound the section to twelve lines or eight hundred characters.',
  '- AC6: keep an explicit body verbatim apart from keyword and turbo.'
];

function setupWorkspace() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ship-summary-int-'));
  fs.mkdirSync(path.join(tmpDir, '.sdw', 'specs'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, '.sdw', 'state'), { recursive: true });
  const config = {
    scmProvider: 'none',
    baseBranch: 'master',
    pushDelivery: false,
    scmCodeReviewEnabled: false,
    requiredBuild: false,
    runAllTests: false,
    securityChecksEnabled: false
  };
  fs.writeFileSync(path.join(tmpDir, '.sdw', 'config.json'), JSON.stringify(config, null, 2), 'utf8');
  return { tmpDir, config };
}

function writeSpec(tmpDir, slug, sections, frontmatter = []) {
  const content = [
    '---',
    'id: "265"',
    `slug: ${slug}`,
    'title: "Delivery summary integration"',
    ...frontmatter,
    '---',
    `# Specification — ${slug}`,
    '',
    ...sections
  ].join('\n');
  fs.writeFileSync(path.join(tmpDir, '.sdw', 'specs', `${slug}.md`), content, 'utf8');
}

function gitExecutor() {
  return (cmd) => {
    if (cmd.startsWith('git log')) {
      return 'a1b2c3d4e5f6\x1fa1b2c3d\x1ffeat(summary): ship delivery prose\x1fSDW Tester\x1f2026-12-16';
    }
    if (cmd.startsWith('git diff')) return 'skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs';
    return '';
  };
}

async function dryRunBody(tmpDir, config, specSlug, explicitBody, runId) {
  const lines = [];
  const originalLog = console.log;
  console.log = (...args) => { lines.push(args.map(String).join(' ')); };
  try {
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: HEAD, base: BASE,
      specSlug, body: explicitBody, dryRun: true, runId
    }, gitExecutor());
  } finally {
    console.log = originalLog;
  }
  const header = '[sdw-ship-pr] (dry-run) Assembled pull request body:';
  const start = lines.indexOf(header);
  assert.ok(start >= 0, 'dry-run printed the assembled body header');
  const end = lines.findIndex((line, i) => i > start && line.startsWith('[sdw-ship-pr]'));
  return lines.slice(start + 1, end < 0 ? lines.length : end).join('\n');
}

function deliverySection(body) {
  const start = body.indexOf('## Delivery summary');
  if (start < 0) return null;
  const commits = body.indexOf('## Commits', start);
  assert.ok(commits > start, 'the delivery summary section is followed by the commit list');
  return body.slice(start, commits).replace(/\s+$/, '');
}

function deliveryContent(body) {
  const section = deliverySection(body);
  if (!section) return null;
  return section.split(/\r?\n/).slice(1).join('\n').replace(/^\n+|\n+$/g, '');
}

function githubCreateExecutor() {
  let createdBody = null;
  const base = gitExecutor();
  const executor = (cmd) => {
    if (cmd.startsWith('git log') || cmd.startsWith('git diff')) return base(cmd);
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    if (cmd.includes('gh pr list')) return '[]';
    if (cmd.includes('--body-file')) {
      const match = cmd.match(/--body-file\s+"([^"]+)"/);
      if (match && fs.existsSync(match[1])) createdBody = fs.readFileSync(match[1], 'utf8');
    }
    if (cmd.includes('gh pr create')) return 'https://example.test/pull/175\n';
    return '';
  };
  return { executor, createdBody: () => createdBody };
}

test('00175 AC4: a missing specification degrades to the unchanged body with no empty delivery heading', async () => {
  const { tmpDir, config } = setupWorkspace();
  const slug = '00995-missing-spec';
  const expected = [
    '## Summary',
    `Automated delivery \`${HEAD}\` → \`${BASE}\`.`,
    `- Spec: \`${slug}\``,
    '- Commits: 1',
    '- Files changed: 1',
    '',
    '## Commits',
    '- `a1b2c3d` feat(summary): ship delivery prose (SDW Tester, 2026-12-16)',
    '',
    '## Features',
    '### Features',
    '- `a1b2c3d` feat(summary): ship delivery prose',
    '',
    '## Files changed',
    '- skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs',
    '',
    '## Verification',
    '- Security checks: disabled'
  ].join('\n');
  try {
    const first = await dryRunBody(tmpDir, config, slug);
    const second = await dryRunBody(tmpDir, config, slug);
    assert.strictEqual(first, expected, 'a missing spec renders the exact pre-feature body');
    assert.strictEqual(second, first, 'repeated ships keep the same degraded body');
    assert.doesNotMatch(first, /## Delivery summary/, 'no empty delivery-summary heading is left behind');
    assert.doesNotMatch(first, /self describing|Acceptance criteria:/, 'no spec-derived prose leaks into the degraded body');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 AC4: a legacy spec without Part 1 sections adds no delivery heading', async () => {
  const { tmpDir, config } = setupWorkspace();
  const slug = '00996-legacy-sectionless';
  writeSpec(tmpDir, slug, [
    '## Part 1 — For humans',
    '',
    'This specification predates the dual-layer format.',
    ''
  ]);
  try {
    const body = await dryRunBody(tmpDir, config, slug);
    assert.doesNotMatch(body, /## Delivery summary/, 'no headings for absent Goal, bullets or AC sections');
    assert.match(body, /## Commits/, 'the conventional body is intact');
    assert.match(body, /- `a1b2c3d` feat\(summary\): ship delivery prose/, 'the commit list is complete');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 AC4: only the sections that exist render, with no empty marker lines', async () => {
  const { tmpDir, config } = setupWorkspace();
  const slug = '00997-goal-only';
  writeSpec(tmpDir, slug, [
    '## Part 1 — For humans',
    '',
    '### Goal',
    '',
    SINGLE_SENTENCE_GOAL,
    '',
    '### Why',
    '',
    'The generated body currently shows only mechanics.',
    ''
  ]);
  try {
    const body = await dryRunBody(tmpDir, config, slug);
    assert.strictEqual(deliverySection(body), `## Delivery summary\n\n${SINGLE_SENTENCE_GOAL}`,
      'the goal-only spec renders exactly the goal and nothing for the absent parts');
    assert.doesNotMatch(body, /Acceptance criteria:|Parent:|Tracker item:/, 'absent meta sections add no placeholder lines');
    assert.match(body, /- `a1b2c3d` feat\(summary\): ship delivery prose/, 'the commit list is untouched');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 AC4: an unreadable specification degrades without throwing or an empty heading', async () => {
  const { tmpDir, config } = setupWorkspace();
  const slug = '00998-unreadable-spec';
  fs.mkdirSync(path.join(tmpDir, '.sdw', 'specs', `${slug}.md`));
  try {
    const body = await dryRunBody(tmpDir, config, slug);
    assert.doesNotMatch(body, /## Delivery summary/, 'an unreadable spec leaves no delivery heading');
    assert.match(body, /## Summary/, 'the summary block still renders');
    assert.match(body, /- `a1b2c3d` feat\(summary\): ship delivery prose/, 'the commit list still renders');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 AC4: the GitHub create path omits the delivery section when the spec is missing', async () => {
  const { tmpDir, config } = setupWorkspace();
  config.scmProvider = 'github';
  config.pushDelivery = true;
  const slug = '00999-missing-spec-gh';
  const { executor, createdBody } = githubCreateExecutor();
  try {
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: HEAD, base: BASE, specSlug: slug
    }, executor);
    const body = createdBody();
    assert.ok(body, 'the GitHub create path supplied a body file');
    assert.doesNotMatch(body, /## Delivery summary/, 'the created PR body has no empty delivery heading');
    assert.match(body, /## Commits/, 'the created PR body keeps the conventional sections');
    assert.match(body, /- `a1b2c3d` feat\(summary\): ship delivery prose/, 'the created PR body keeps the commit list');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 AC5: an oversized specification keeps the delivery summary within 12 lines and 800 characters', async () => {
  const { tmpDir, config } = setupWorkspace();
  const slug = '01000-oversized-spec';
  const longSentence = (word) => `${Array.from({ length: 90 }, () => word).join(' ')}. `;
  const oversizedGoal = longSentence('delivery') + longSentence('reviewers');
  writeSpec(tmpDir, slug, [
    '## Part 1 — For humans',
    '',
    '### Goal',
    '',
    oversizedGoal,
    '',
    '### User-visible change',
    '',
    ...BULLETS.map((b) => `- ${b}`),
    '',
    '## Part 2 — For the implementing agent',
    '',
    '### Acceptance Criteria',
    '',
    ...AC_LINES
  ], ['sourceIssue: 265']);
  try {
    const body = await dryRunBody(tmpDir, config, slug);
    const content = deliveryContent(body);
    assert.ok(content !== null, 'an oversized spec still renders a delivery summary section');
    const lineCount = content.split(/\r?\n/).length;
    assert.ok(lineCount <= 12, `the delivery summary is bounded to at most 12 lines (got ${lineCount})`);
    assert.ok(content.length <= 800, `the delivery summary is bounded to at most 800 characters (got ${content.length})`);
    assert.match(body, /- `a1b2c3d` feat\(summary\): ship delivery prose/, 'the commit list stays complete despite the bound');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 AC6: an explicit dry-run body is preserved byte for byte', async () => {
  const { tmpDir, config } = setupWorkspace();
  const slug = '01001-explicit-dry-run';
  const explicit = 'Hand-written delivery notes.\n\nSecond paragraph, with `code` and a trailing line.\n';
  try {
    const body = await dryRunBody(tmpDir, config, slug, explicit);
    assert.strictEqual(body, explicit, 'the explicit body is shipped verbatim, with no keyword or turbo disclosure added');
    assert.doesNotMatch(body, /## Delivery summary/, 'the explicit path does not append a generated summary');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 AC6: the GitHub create path sends the explicit body byte for byte', async () => {
  const { tmpDir, config } = setupWorkspace();
  config.scmProvider = 'github';
  config.pushDelivery = true;
  const slug = '01002-explicit-gh';
  const explicit = 'Reviewer notes line one.\nLine two stays exactly as authored.\n';
  const { executor, createdBody } = githubCreateExecutor();
  try {
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: HEAD, base: BASE, specSlug: slug, body: explicit
    }, executor);
    assert.strictEqual(createdBody(), explicit, 'the created PR keeps the explicit body verbatim');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00427 AC7: repeated run dry-runs render exactly one datasheet and keep the delivery section', async () => {
  const { tmpDir, config } = setupWorkspace();
  const slug = '01004-datasheet-repeat';
  writeSpec(tmpDir, slug, [
    '## Part 1 — For humans',
    '',
    '### Goal',
    '',
    SINGLE_SENTENCE_GOAL,
    '',
    '### Why',
    '',
    'The generated body currently shows only mechanics.',
    ''
  ]);
  const runId = 'run-datasheet-repeat-1';
  const step = (name) => ({
    name, status: 'completed',
    startedAt: '2026-01-01T00:00:00.000Z', completedAt: '2026-01-01T00:00:10.000Z', output: {}
  });
  fs.writeFileSync(path.join(tmpDir, '.sdw', 'state', `${runId}.state.json`), JSON.stringify({
    runId,
    specSlug: slug,
    specPath: `.sdw/specs/${slug}.md`,
    mode: 'full',
    score: 9,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:01:00.000Z',
    steps: { 4: step('implementation'), 6: step('delivery_commit'), 7: step('code_review') }
  }, null, 2), 'utf8');
  try {
    const first = await dryRunBody(tmpDir, config, slug, undefined, runId);
    const second = await dryRunBody(tmpDir, config, slug, undefined, runId);
    assert.strictEqual(second, first, 'repeated run ships render a byte-identical body');
    assert.strictEqual((first.match(/^## Run datasheet$/gm) || []).length, 1, 'exactly one datasheet renders');
    const delivery = first.indexOf('## Delivery summary');
    const datasheet = first.indexOf('## Run datasheet');
    const commits = first.indexOf('## Commits');
    assert.ok(delivery >= 0 && datasheet > delivery && commits > datasheet,
      'datasheet sits between delivery summary and commits');
    assert.match(first, new RegExp(`Run id: ${runId}`), 'datasheet names the run');
    assert.match(first, /- `a1b2c3d` feat\(summary\): ship delivery prose/, 'commit list is untouched');
    const explicit = await dryRunBody(tmpDir, config, slug, 'Hand-written notes.', runId);
    assert.strictEqual(explicit, 'Hand-written notes.', 'explicit run body stays verbatim with no datasheet');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00175 AC6: closing keyword and turbo disclosure are the only additions to an explicit body', () => {
  const explicit = 'Curated delivery notes.\n\nA second paragraph.';
  const body = sdwShipPr.buildPrBody({
    explicit,
    specSlug: '01003-explicit-turbo',
    head: HEAD,
    base: BASE,
    commits: [],
    files: [],
    issueLink: { present: true, keyword: 'Closes #265', id: '265', provider: 'github' },
    turbo: true
  });
  assert.ok(body.startsWith(explicit), 'the explicit text is preserved verbatim as the body prefix');
  assert.ok(body.includes(`\n\n## Turbo delivery\n${sdwShipPr.TURBO_DISCLOSURE}`), 'the turbo disclosure is appended');
  assert.ok(body.endsWith('\n\nCloses #265'), 'the closing keyword is appended at the end');
  assert.strictEqual((body.match(/^Closes /gm) || []).length, 1, 'the closing keyword appears exactly once');
});
}

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_ship_pr_wait_progress.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// Spec 00132 / issue #197 (Retro RETRO-006): sdw-ship-pr's convergence waits
// logged entry into the native check watch and the fallback warning, then
// waited silently. Poll-interval sleeps (20 s default), the confirmation
// settle (>= 20 s), native watches (minutes), and the preceding local `npm
// test` gate (~2 min) produced no elapsed/progress lines, so a healthy
// bounded wait looked like a hang and was interrupted mid-settle.
//
// Contract asserted here:
// - AC1: a poll sleep longer than one poll interval emits periodic progress
//   lines with elapsed time and the current check summary; no wait means no
//   progress lines; the native watch path announces its bounded-wait budget
//   before the watch blocks.
// - AC2: the pre-PR test gate announces that the gate is running, with an
//   expected duration, before the test command is executed.
// - AC3: adding progress logging preserves the existing settle bounds:
//   maximum rounds, the non-zero confirmation settle, and the merge settle
//   timeout.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const os = require('os');

const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');

const PENDING_CHECK = { name: 'test', state: 'pending', bucket: 'pending', link: 'https://github.com/fake-owner/fake-repo/actions/runs/222/job/2' };
const PASS_CHECK = { name: 'test', state: 'pass', bucket: 'pass', link: 'https://github.com/fake-owner/fake-repo/actions/runs/222/job/2' };

function setupTestWorkspace(overrides = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ship-wait-progress-'));
  const sdwDir = path.join(tmpDir, '.sdw');
  fs.mkdirSync(path.join(sdwDir, 'state'), { recursive: true });
  const config = {
    scmProvider: 'github',
    baseBranch: 'master',
    pushDelivery: false,
    scmCodeReviewEnabled: true,
    requiredBuild: false,
    runAllTests: false,
    securityChecksEnabled: false,
    ...overrides
  };
  fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify(config, null, 2), 'utf8');
  return { tmpDir, config };
}

// Captures console.log lines and every executor call into one ordered event
// list so a test can assert that a log line was emitted before a command ran.
function startCapture() {
  const events = [];
  const originalLog = console.log;
  const originalWarn = console.warn;
  console.log = (...args) => { events.push({ type: 'log', line: args.join(' ') }); };
  console.warn = (...args) => { events.push({ type: 'warn', line: args.join(' ') }); };
  return {
    events,
    logLines: () => events.filter(e => e.type === 'log' || e.type === 'warn').map(e => e.line),
    restore: () => { console.log = originalLog; console.warn = originalWarn; }
  };
}

// Fake SCM executor: `gh pr checks` snapshots follow `script` in call order
// (clamped at the last entry); native watch is exercised only when asked.
function fakeChecksExecutor(script, events, options = {}) {
  let checksCalls = 0;
  return (cmd) => {
    events.push({ type: 'call', cmd });
    if (cmd.includes('gh run watch --help')) {
      return options.nativeWatch
        ? 'FLAGS\n      --exit-status   Exit with non-zero status if run fails\n      --interval      Refresh interval'
        : '';
    }
    if (cmd.includes('gh run watch')) return '';
    if (cmd.includes('pr checks --help')) return '';
    if (cmd.includes('pr checks')) return JSON.stringify(script[Math.min(checksCalls++, script.length - 1)]);
    if (cmd.includes('reviewThreads')) {
      return JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes: [] } } } } });
    }
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    if (cmd.includes('gh pr list')) return JSON.stringify([{ number: 42, url: 'https://github.com/fake-owner/fake-repo/pull/42', headRefName: 'develop', baseRefName: 'master' }]);
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    return '';
  };
}

// A convergence heartbeat: a ship-pr line carrying elapsed time and some
// current check summary (state names or a check count). Round-boundary lines
// ("Convergence round N/M") do not qualify; the line must describe a wait.
const ELAPSED_RE = /(elapsed|waited|waiting\s+for|after)\b[^\n]*\b\d+(\.\d+)?\s*(ms|s|sec|secs|second|seconds|m|min|mins|minute|minutes)\b/i;
const SUMMARY_RE = /(\b\d+\s+checks?\b|\bchecks?\b|\bpending\b|\bpass\w*\b|\bfail\w*\b)/i;

function isProgressLine(line) {
  if (!/\[sdw-ship-pr\]/i.test(line)) return false;
  if (/Convergence round \d+\/\d+/i.test(line)) return false;
  return ELAPSED_RE.test(line) && SUMMARY_RE.test(line);
}

test('00132 AC1: a poll sleep beyond the poll interval emits progress lines with elapsed time and the check summary', { timeout: 30000 }, async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const capture = startCapture();
  const fakeExecutor = fakeChecksExecutor([[PENDING_CHECK]], capture.events);
  try {
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 2,
      pollIntervalMs: 100,
      checksStartTimeoutMs: 1000,
      checksStartIntervalMs: 10
    }, fakeExecutor);

    // maxIterations: 2 with a still-pending check waits once (round 2 is the
    // last round, so it does not settle again): one 100ms poll sleep.
    const progress = capture.logLines().filter(isProgressLine);
    assert.ok(progress.length >= 1, `The 100ms poll sleep beyond one poll interval must log a progress line (found ${progress.length})`);
    for (const line of progress) {
      assert.match(line, ELAPSED_RE, `The progress line reports elapsed time: ${line}`);
      assert.match(line, SUMMARY_RE, `The progress line reports the current check summary: ${line}`);
    }
  } finally {
    capture.restore();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00132 AC1: progress lines follow the poll cadence instead of spamming round boundaries', { timeout: 30000 }, async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const capture = startCapture();
  const fakeExecutor = fakeChecksExecutor([[PENDING_CHECK]], capture.events);
  try {
    const startedAt = Date.now();
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 2,
      pollIntervalMs: 100,
      checksStartTimeoutMs: 1000,
      checksStartIntervalMs: 10
    }, fakeExecutor);
    const elapsedMs = Date.now() - startedAt;

    // One wait of one poll interval: at least one heartbeat, and no more than
    // a few (a per-interval cadence, not a hot loop).
    const progress = capture.logLines().filter(isProgressLine);
    assert.ok(elapsedMs >= 90, `The poll-interval sleep must actually elapse (elapsed ${elapsedMs}ms)`);
    assert.ok(progress.length >= 1, `The bounded wait emits at least one progress line (found ${progress.length})`);
    assert.ok(progress.length <= 3, `Progress lines stay on the poll cadence rather than spamming (found ${progress.length})`);
  } finally {
    capture.restore();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00132 AC1: no poll sleep means no convergence progress lines', { timeout: 30000 }, async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const capture = startCapture();
  const fakeExecutor = fakeChecksExecutor([[PENDING_CHECK]], capture.events);
  try {
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 2,
      pollIntervalMs: 0
    }, fakeExecutor);

    const progress = capture.logLines().filter(isProgressLine);
    assert.strictEqual(progress.length, 0, 'Without a wait beyond one poll interval there is nothing to report as progress');
  } finally {
    capture.restore();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00132 AC1: the native check watch announces its bounded-wait budget before the watch blocks', { timeout: 30000 }, async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const capture = startCapture();
  const fakeExecutor = fakeChecksExecutor([[PENDING_CHECK]], capture.events, { nativeWatch: true });
  try {
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 100,
      checksStartTimeoutMs: 1000,
      checksStartIntervalMs: 10
    }, fakeExecutor);

    const watchIndex = capture.events.findIndex(e => e.type === 'call' && e.cmd.includes('gh run watch'));
    assert.ok(watchIndex > 0, 'The native check watch path is exercised');
    const budgetLine = capture.events.slice(0, watchIndex).some(e =>
      (e.type === 'log' || e.type === 'warn')
      && /watch/i.test(e.line)
      && /\b\d+(\.\d+)?\s*(ms|s|sec|secs|second|seconds|min|mins|minute|minutes)\b/i.test(e.line)
    );
    assert.ok(budgetLine, 'The native watch logs its expected wait budget before blocking, so a healthy watch is distinguishable from a hang');
  } finally {
    capture.restore();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00132 AC1 (judge round 2): the native check watch emits an elapsed+summary heartbeat before the watch blocks', { timeout: 30000 }, async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const capture = startCapture();
  const fakeExecutor = fakeChecksExecutor([[PENDING_CHECK]], capture.events, { nativeWatch: true });
  try {
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 2,
      pollIntervalMs: 100,
      checksStartTimeoutMs: 1000,
      checksStartIntervalMs: 10
    }, fakeExecutor);

    // The real watch command (not the --help capability probe) blocks until
    // the run settles, so a progress heartbeat must be visible before it.
    const watchIndex = capture.events.findIndex(e => e.type === 'call' && e.cmd.includes('gh run watch') && e.cmd.includes('--exit-status'));
    assert.ok(watchIndex > 0, 'The native check watch path executes the gh run watch command');
    const heartbeat = capture.events.slice(0, watchIndex)
      .filter(e => e.type === 'log' || e.type === 'warn')
      .map(e => e.line)
      .filter(isProgressLine)
      .find(line => /native/i.test(line));
    assert.ok(heartbeat, 'An elapsed+summary heartbeat naming the native watch is emitted before the watch blocks');
    assert.ok(!capture.logLines().some(line => /falling back to the poll interval/i.test(line)), 'A successful native watch keeps its exit semantics: no poll-interval fallback sleep');
  } finally {
    capture.restore();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00132 AC1 (judge round 3): the segmented native watch logs elapsed+summary between timeout-killed chunks', { timeout: 30000 }, async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const capture = startCapture();
  const baseExecutor = fakeChecksExecutor([[PENDING_CHECK]], capture.events, { nativeWatch: true });
  const watchTimeouts = [];
  let watchSegments = 0;
  // Simulate the production execSync watch: segments 1-2 are killed by
  // their segment timeout (ETIMEDOUT/SIGTERM, exactly what execSync
  // throws and the GitHub provider translates into a timed-out entry),
  // segment 3 completes. A setInterval heartbeat can never tick while
  // execSync blocks the event loop, so progress must appear between
  // segments, where the loop is free again.
  const fakeExecutor = (cmd, opts) => {
    if (cmd.includes('gh run watch') && cmd.includes('--exit-status')) {
      watchSegments += 1;
      watchTimeouts.push(opts && opts.timeout);
      capture.events.push({ type: 'call', cmd });
      if (watchSegments <= 2) {
        const err = new Error('command timed out');
        err.code = 'ETIMEDOUT';
        err.killed = true;
        err.signal = 'SIGTERM';
        throw err;
      }
      return '';
    }
    return baseExecutor(cmd, opts);
  };
  try {
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 2,
      pollIntervalMs: 100,
      checksStartTimeoutMs: 1000,
      checksStartIntervalMs: 10
    }, fakeExecutor);

    assert.strictEqual(watchSegments, 3, 'The timeout-killed chunks re-watch until the completing chunk, instead of one unbounded blocking watch');
    const segmentIndices = capture.events
      .map((e, i) => (e.type === 'call' && e.cmd.includes('gh run watch') && e.cmd.includes('--exit-status') ? i : -1))
      .filter(i => i >= 0);
    assert.strictEqual(segmentIndices.length, 3, 'Three watch segments are recorded in the ordered event stream');
    const segmentMs = Math.max(1000, 100);
    assert.ok(watchTimeouts.every(t => t === segmentMs), `Each chunk watch timeout is one poll cadence (${segmentMs}ms), got ${JSON.stringify(watchTimeouts)}`);
    assert.ok(watchSegments <= Math.ceil(600000 / segmentMs), 'Watch segments stay bounded by the existing 600000ms native watch budget divided by the cadence');

    let betweenProgress = 0;
    for (let s = 0; s + 1 < segmentIndices.length; s++) {
      const gap = capture.events.slice(segmentIndices[s] + 1, segmentIndices[s + 1])
        .filter(e => e.type === 'log' || e.type === 'warn')
        .map(e => e.line)
        .filter(line => isProgressLine(line) && /native/i.test(line));
      assert.ok(gap.length >= 1, `An elapsed+summary native-watch progress line is emitted between segments ${s + 1} and ${s + 2}`);
      betweenProgress += gap.length;
    }
    assert.ok(betweenProgress >= 2, `At least two progress lines appear between watch segments (found ${betweenProgress})`);
    assert.ok(!capture.logLines().some(line => /falling back to the poll interval/i.test(line)), 'The completing chunk keeps its success semantics: no poll-interval fallback');
  } finally {
    capture.restore();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00132 AC1 (judge round 2): a poll sleep emits its first heartbeat at wait start, not only at its end', { timeout: 30000 }, async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const capture = startCapture();
  const fakeExecutor = fakeChecksExecutor([[PENDING_CHECK]], capture.events);
  try {
    await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 2,
      pollIntervalMs: 100,
      checksStartTimeoutMs: 1000,
      checksStartIntervalMs: 10
    }, fakeExecutor);

    const progress = capture.logLines().filter(isProgressLine);
    assert.ok(progress.length >= 1, 'The poll sleep emits progress lines');
    const firstElapsed = Number(progress[0].match(/elapsed\s+(\d+)\s*ms/i)[1]);
    assert.ok(firstElapsed < 50, `The first heartbeat is an entry heartbeat at wait start (elapsed ${firstElapsed}ms), well before the 100ms sleep ends`);
  } finally {
    capture.restore();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00132 AC1 (judge round 2): the merge settle poll logs progress like the convergence poll sleep', { timeout: 30000 }, async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const capture = startCapture();
  const mergeEvents = [];
  const baseExecutor = fakeChecksExecutor([[PASS_CHECK], [PASS_CHECK], [PENDING_CHECK]], capture.events);
  const fakeExecutor = (cmd) => {
    if (cmd.includes('gh pr merge')) {
      mergeEvents.push(cmd);
      capture.events.push({ type: 'call', cmd });
      return '';
    }
    return baseExecutor(cmd);
  };
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 0,
      merge: true,
      mergePollIntervalMs: 1000,
      mergeSettleTimeoutMs: 1200
    }, fakeExecutor);

    const mergeIndex = capture.events.findIndex(e => e.type === 'call' && e.cmd.includes('gh pr merge'));
    assert.ok(mergeIndex > 0, 'The merge settle loop runs and the merge gate is attempted');
    const mergeProgress = capture.events.slice(0, mergeIndex)
      .filter(e => e.type === 'log' || e.type === 'warn')
      .map(e => e.line)
      .filter(line => /waiting for merge/i.test(line) && isProgressLine(line));
    assert.ok(mergeProgress.length >= 1, 'The merge settle sleep emits elapsed+summary progress lines before the merge attempt');
    assert.strictEqual(mergeEvents.length, 1, 'The merge gate is attempted exactly once');
    assert.strictEqual(report.merge.status, 'awaiting_merge', 'Unsettled required checks at the bound stay awaiting_merge');
  } finally {
    capture.restore();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00132 AC2: the pre-PR test gate announces itself with an expected duration before the test command runs', { timeout: 30000 }, async () => {
  const { tmpDir, config } = setupTestWorkspace({
    runAllTests: true,
    verification: { testCommand: 'npm test', timeoutMs: 1000 }
  });
  const capture = startCapture();
  const fakeExecutor = fakeChecksExecutor([[PASS_CHECK]], capture.events);
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 0
    }, fakeExecutor);

    const testCallIndex = capture.events.findIndex(e => e.type === 'call' && e.cmd === 'npm test');
    assert.ok(testCallIndex > 0, 'The pre-PR test gate executed the configured test command');
    const announcement = capture.events.slice(0, testCallIndex).find(e =>
      (e.type === 'log' || e.type === 'warn')
      && /(runAllTests|test gate|test suite|running tests)/i.test(e.line)
      && /(expect\w*|approx\w*|about|typically|usually|up to|budget|minute|mins?\b|seconds?\b|secs?\b)/i.test(e.line)
    );
    assert.ok(announcement, 'The gate logs that it is running, with an expected duration, before executing the test command');
    assert.ok(report.prePrBoard.some(row => row.check === 'tests' && row.status === 'pass'), 'The annotated gate still records its real outcome');
  } finally {
    capture.restore();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00132 AC3: progress logging preserves the maximum convergence rounds bound', { timeout: 30000 }, async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const capture = startCapture();
  const fakeExecutor = fakeChecksExecutor([[PENDING_CHECK]], capture.events);
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 2,
      pollIntervalMs: 50,
      checksStartTimeoutMs: 1000,
      checksStartIntervalMs: 10
    }, fakeExecutor);

    assert.strictEqual(report.reviewConvergence.rounds, 2, 'Convergence stops at the configured maximum rounds');
    assert.strictEqual(report.reviewConvergence.converged, false, 'Pending checks never converge');
    assert.strictEqual(report.shipStatus, 'review_pending');
  } finally {
    capture.restore();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00132 AC3: progress logging preserves the non-zero confirmation settle', { timeout: 30000 }, async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const capture = startCapture();
  const fakeExecutor = fakeChecksExecutor([[PASS_CHECK]], capture.events);
  try {
    const startedAt = Date.now();
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 50,
      checksStartTimeoutMs: 1000,
      checksStartIntervalMs: 10
    }, fakeExecutor);
    const elapsedMs = Date.now() - startedAt;

    assert.strictEqual(report.reviewConvergence.converged, true, 'A stable all-pass snapshot converges');
    assert.ok(elapsedMs >= 900, `The confirmation settle still waits at least max(pollIntervalMs, 1000) ms before the confirmation snapshot (elapsed ${elapsedMs}ms)`);
  } finally {
    capture.restore();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00132 AC3: progress logging preserves the bounded merge settle timeout', { timeout: 30000 }, async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const capture = startCapture();
  const mergeEvents = [];
  const baseExecutor = fakeChecksExecutor([[PASS_CHECK], [PASS_CHECK], [PENDING_CHECK]], capture.events);
  const fakeExecutor = (cmd) => {
    if (cmd.includes('gh pr merge')) {
      mergeEvents.push(cmd);
      capture.events.push({ type: 'call', cmd });
      return '';
    }
    return baseExecutor(cmd);
  };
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
      mergePollIntervalMs: 1000,
      mergeSettleTimeoutMs: 1200
    }, fakeExecutor);
    const elapsedMs = Date.now() - startedAt;

    assert.ok(elapsedMs < 15000, `The merge settle wait stays bounded by mergeSettleTimeoutMs (elapsed ${elapsedMs}ms)`);
    assert.strictEqual(mergeEvents.length, 1, 'The merge gate is reached and attempted once');
    assert.strictEqual(report.merge.status, 'awaiting_merge', 'Unsettled required checks at the bound stay awaiting_merge');
    assert.strictEqual(report.shipStatus, 'awaiting_merge');
    assert.strictEqual(report.success, false);
  } finally {
    capture.restore();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00137 AC4/AC5: the bounded poll emits segmented attempt progress on an empty rollup and then terminates', { timeout: 30000 }, async () => {
  const { tmpDir, config } = setupTestWorkspace();
  const capture = startCapture();
  const fakeExecutor = fakeChecksExecutor([[]], capture.events);
  try {
    const startedAt = Date.now();
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config,
      head: 'develop',
      base: 'master',
      maxIterations: 5,
      pollIntervalMs: 100,
      checksStartTimeoutMs: 120,
      checksStartIntervalMs: 10
    }, fakeExecutor);
    const elapsedMs = Date.now() - startedAt;

    assert.ok(elapsedMs < 5000, `The empty-rollup poll terminates at its bound (elapsed ${elapsedMs}ms)`);
    const progress = capture.logLines().filter(isProgressLine);
    assert.ok(progress.length >= 2, `Each bounded poll segment logs elapsed+summary progress (found ${progress.length})`);
    const segments = progress.filter(line => /Waiting for checks to start/.test(line));
    assert.ok(segments.length >= 2, `Segmented poll progress lines are emitted per attempt (found ${segments.length})`);
    assert.ok(segments.every(line => /attempt \d+/.test(line) && /checks-start timeout 120ms/.test(line)),
      `Progress lines carry the attempt count and the timeout bound: ${segments[0] || ''}`);
    assert.ok(report.reviewConvergence.rounds < 5, 'The wait terminates instead of consuming every convergence round');
    assert.match(report.reviewConvergence.rollupError, /Malformed or empty check rollup/, 'The terminated wait carries the clear rollup error');
    assert.strictEqual(report.reviewConvergence.converged, false);
    assert.strictEqual(report.shipStatus, 'review_pending');
  } finally {
    capture.restore();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
}

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_ship_pr_run_datasheet.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// Spec 00427: generated PR bodies for a run carry an informative
// `## Run datasheet` between Delivery summary and Commits. These tests pin
// placement, fields, mode/origin, role resolution, the privacy allowlist,
// fail-open degradation, and idempotent reuse.

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');

const SLUG = '00427-run-datasheet';
const ROLES = ['implement', 'test', 'judge', 'reviewer', 'fixer', 'ship', 'retro', 'refine'];

function setupWorkspace() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ship-datasheet-'));
  fs.mkdirSync(path.join(tmpDir, '.sdw', 'specs'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, '.sdw', 'state'), { recursive: true });
  const config = datasheetConfig();
  fs.writeFileSync(path.join(tmpDir, '.sdw', 'config.json'), JSON.stringify(config, null, 2), 'utf8');
  fs.writeFileSync(path.join(tmpDir, '.sdw', 'specs', `${SLUG}.md`), [
    '---',
    'id: "427"',
    `slug: ${SLUG}`,
    'title: "Run datasheet"',
    'source: github',
    'sourceIssue: 427',
    '---',
    '# Specification — Run datasheet',
    '',
    '### Goal',
    '',
    'Reviewers see one technical datasheet in every generated pull request body. The datasheet stays informative only.',
    '',
    '### User-visible change',
    '',
    '- A datasheet section sits between delivery summary and commits.',
    '',
    '### Acceptance Criteria',
    '',
    '- AC1: place the datasheet section.',
    ''
  ].join('\n'), 'utf8');
  return { tmpDir, config };
}

function datasheetConfig() {
  const profiles = {};
  for (const role of ROLES) {
    profiles[role] = { agent: 'opencode', model: `provider/${role}-model`, effort: role === 'implement' ? 'max' : 'high' };
  }
  return {
    scmProvider: 'github',
    baseBranch: 'master',
    pushDelivery: false,
    scmCodeReviewEnabled: true,
    requiredBuild: true,
    runAllTests: true,
    securityChecksEnabled: true,
    enableTestingFeatures: true,
    enableMultiAgent: true,
    scoreMin: 9,
    automation: { autoShip: true, autoMerge: false },
    useWorktrees: true,
    enableParallelDAG: true,
    parallelDagMinAcs: 6,
    turboBatch: 'auto',
    turboGuardrailMaxAcs: 20,
    turboGuardrailMaxTargetFiles: 12,
    strictMode: false,
    autoResolveGaps: true,
    prePrDiscovery: 'block',
    implementation: { mode: 'subagent', command: 'SENTINEL_IMPL_CMD' },
    verification: { testScope: 'affected', testCommand: 'npm test' },
    dag: { maxUnits: 7, maxAcsPerUnit: 8, maxFilesPerUnit: 5 },
    constitution: { enabled: true },
    changelogEnabled: true,
    activeProfile: 'opencode',
    profiles: { opencode: profiles },
    harness: { adapter: 'opencode' },
    // Non-allowlisted sentinels that must never reach the datasheet.
    judgeCommand: 'SENTINEL_JUDGE_CMD',
    ['api' + 'Key']: 'SENTINEL_API_KEY',
    apiToken: 'SENTINEL_TOKEN',
    ['pass' + 'word']: 'SENTINEL_PASSWORD',
    contactEmail: 'alice' + '@corp.local',
    customHome: `${['', 'ho' + 'me', 'alice'].join('/')}/secret-dir`,
    scoring: { judgeCommand: 'SENTINEL_SCORING_CMD', judgeApiEndpoint: 'https://sentinel-endpoint.example.test/api' },
    codeReview: { command: 'SENTINEL_REVIEW_CMD' },
    prePrCommand: 'SENTINEL_PREPR_CMD',
    prePrInstructions: 'SENTINEL_PREPR_INSTRUCTIONS',
    reviewFixCommand: 'SENTINEL_REVIEW_FIX_CMD'
  };
}

function completedSteps() {
  const step = (name, status, startedAt, completedAt, output) => ({
    name, status, startedAt, completedAt, output: output || {}
  });
  return {
    1: step('derivation', 'skipped', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:05.000Z', { reason: 'turbo' }),
    2: step('refinement', 'completed', '2026-01-01T00:00:05.000Z', '2026-01-01T00:00:10.000Z'),
    3: step('dag_generation', 'completed', '2026-01-01T00:00:10.000Z', '2026-01-01T00:00:15.000Z', { guardrail: 'pass', tasks: [] }),
    4: step('implementation', 'completed', '2026-01-01T00:00:15.000Z', '2026-01-01T00:00:45.000Z'),
    5: step('scoring', 'completed', '2026-01-01T00:00:45.000Z', '2026-01-01T00:00:50.000Z'),
    6: step('delivery_commit', 'completed', '2026-01-01T00:00:50.000Z', '2026-01-01T00:00:52.000Z'),
    7: step('code_review', 'completed', '2026-01-01T00:00:52.000Z', '2026-01-01T00:00:58.000Z')
  };
}

function runState(overrides = {}) {
  return {
    runId: 'run-datasheet-1',
    specSlug: SLUG,
    specPath: `.sdw/specs/${SLUG}.md`,
    mode: 'full',
    turboForced: false,
    turboAuto: false,
    turboFallback: null,
    refineMode: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:01:00.000Z',
    score: 9,
    worktrees: [],
    worktreeSkipReason: null,
    steps: completedSteps(),
    ...overrides
  };
}

function writeRunState(tmpDir, state) {
  fs.writeFileSync(
    path.join(tmpDir, '.sdw', 'state', `${state.runId}.state.json`),
    JSON.stringify(state, null, 2),
    'utf8'
  );
}

function gitExecutor() {
  return (cmd) => {
    if (cmd.startsWith('git log')) {
      return 'a1b2c3d4e5f6\x1fa1b2c3d\x1ffeat(datasheet): add run datasheet\x1fSDW Tester\x1f2026-01-01';
    }
    if (cmd.startsWith('git diff')) return 'M\tskills/sdw-ship-pr/scripts/sdw_ship_pr.cjs';
    return '';
  };
}

function datasheetSection(body) {
  const start = body.indexOf('## Run datasheet');
  assert.ok(start >= 0, 'body has a run datasheet section');
  const end = body.indexOf('## Commits', start);
  assert.ok(end > start, 'datasheet section is followed by commits');
  return body.slice(start, end);
}

function buildBody(tmpDir, config, state) {
  return sdwShipPr.buildPrBody({
    projectRoot: tmpDir,
    specSlug: SLUG,
    specTitle: 'Run datasheet',
    head: 'feature/datasheet',
    base: 'master',
    commits: [{ hash: 'a1b2c3d4e5f6', short: 'a1b2c3d', subject: 'feat(datasheet): add run datasheet', author: 'SDW Tester', date: '2026-01-01' }],
    files: ['skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs'],
    config,
    runId: state.runId
  });
}

test('00427 AC1/AC2: a run body carries the datasheet between delivery summary and commits with spec, run, duration, and step timings', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const state = runState();
    writeRunState(tmpDir, state);
    const body = buildBody(tmpDir, config, state);
    const delivery = body.indexOf('## Delivery summary');
    const datasheet = body.indexOf('## Run datasheet');
    const commits = body.indexOf('## Commits');
    assert.ok(delivery >= 0 && datasheet > delivery && commits > datasheet,
      'datasheet sits between delivery summary and commits');
    const section = datasheetSection(body);
    assert.match(section, new RegExp(`Spec file: ${SLUG}\\.md`), 'spec file name is reported');
    assert.match(section, new RegExp(`Spec slug: ${SLUG}`), 'spec slug is reported');
    assert.match(section, /Run id: run-datasheet-1/, 'run id is reported');
    assert.match(section, /Total duration: 1m 0s/, 'total duration is reported');
    assert.match(section, /\| 1 \| `derivation` \| `skipped` \| 5s \|/, 'skipped step timing is reported');
    assert.match(section, /\| turbo \|/, 'step skip reason is reported');
    assert.match(section, /\| 4 \| `implementation` \| `completed` \| 30s \|/, 'step duration is reported');
    assert.match(section, /\| 8 \| `pr_preparation` \| `n\/a` \| n\/a \|/, 'absent step renders n/a without a fabricated duration');
    assert.match(body, /## Commits/, 'existing commits section is preserved');
    assert.match(body, /## Verification/, 'existing verification section is preserved');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00427 AC3: mode and origin cover full, turbo, batch, second-pass, sandbox, standalone, and parallel/worktree execution', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const linesFor = (state) => {
      writeRunState(tmpDir, state);
      return sdwShipPr.buildRunDatasheetLines({
        projectRoot: tmpDir, specSlug: SLUG, runId: state.runId, config
      }).join('\n');
    };

    const full = linesFor(runState({ runId: 'run-full-1' }));
    assert.match(full, /Mode: full/, 'full mode is reported');
    assert.match(full, /Origin: standalone sdw-run/, 'standalone origin is the fallback');
    assert.match(full, /Execution: sequential/, 'sequential execution is reported without worktrees');

    const turbo = linesFor(runState({
      runId: 'run-turbo-1',
      mode: 'turbo',
      turboAuto: true,
      steps: { ...completedSteps(), 3: { name: 'dag_generation', status: 'skipped', output: { reason: 'turbo', guardrail: 'pass', tasks: [] } } }
    }));
    assert.match(turbo, /Mode: turbo \(auto; guardrail: pass\)/, 'turbo mode carries auto and guardrail detail');

    fs.writeFileSync(path.join(tmpDir, '.sdw', 'state', 'batch-777.json'), JSON.stringify({
      batchId: 'batch-777',
      total: 3,
      queue: [
        { index: 0, slug: 'a', runId: 'run-other-1' },
        { index: 1, slug: SLUG, runId: 'run-batch-1' },
        { index: 2, slug: 'c', runId: 'run-other-2' }
      ]
    }), 'utf8');
    const batch = linesFor(runState({ runId: 'run-batch-1' }));
    assert.match(batch, /Origin: batch-777 item 2\/3/, 'batch id and 1-based item position are reported');

    const secondPass = linesFor(runState({ runId: 'run-second-1', refineMode: true }));
    assert.match(secondPass, /Origin: second-pass/, 'second-pass origin is reported');

    const sandbox = linesFor(runState({
      runId: 'run-sandbox-1',
      sandbox: { enabled: true, path: `${['', 'ho' + 'me', 'alice'].join('/')}/clone` }
    }));
    assert.match(sandbox, /Origin: sandbox/, 'sandbox origin is reported');
    assert.doesNotMatch(sandbox, new RegExp(['', 'ho' + 'me', 'alice'].join('/')), 'sandbox absolute path is not rendered');

    const parallel = linesFor(runState({
      runId: 'run-parallel-1',
      worktrees: [{ path: `${['', 'ho' + 'me', 'alice'].join('/')}/worktree-1` }]
    }));
    assert.match(parallel, /Execution: parallel\/worktree \(1 worktree\(s\)\)/, 'parallel/worktree execution is reported');
    assert.doesNotMatch(parallel, /worktree-1/, 'worktree paths are not rendered');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00427 AC4: each role reports resolved agent, model, and effort with active profile and harness adapter', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const section = sdwShipPr.buildRunDatasheetLines({
      projectRoot: tmpDir, specSlug: SLUG, runId: 'run-roles-1', config,
      state: runState({ runId: 'run-roles-1' })
    }).join('\n');
    assert.match(section, /Active profile: opencode/, 'active profile is reported');
    assert.match(section, /Harness adapter: opencode/, 'harness adapter is reported');
    for (const role of ROLES) {
      const effort = role === 'implement' ? 'max' : 'high';
      assert.match(
        section,
        new RegExp(`\\| \`${role}\` \\| \`opencode\` \\| \`provider/${role}-model\` \\| \`${effort}\` \\|`),
        `${role} resolved agent/model/effort is reported`
      );
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00427 AC5: only allowlisted config keys render and secrets, endpoints, commands, emails, and home paths stay out of the datasheet', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const state = runState({ specPath: `${['', 'ho' + 'me', 'alice'].join('/')}/specs/00427-run-datasheet.md` });
    writeRunState(tmpDir, state);
    const section = datasheetSection(buildBody(tmpDir, config, state));
    for (const sentinel of [
      'SENTINEL_JUDGE_CMD', 'SENTINEL_API_KEY', 'SENTINEL_TOKEN', 'SENTINEL_PASSWORD',
      'SENTINEL_IMPL_CMD', 'SENTINEL_SCORING_CMD', 'SENTINEL_REVIEW_CMD',
      'SENTINEL_PREPR_CMD', 'SENTINEL_PREPR_INSTRUCTIONS', 'SENTINEL_REVIEW_FIX_CMD',
      'sentinel-endpoint.example.test', 'alice' + '@corp.local', ['', 'ho' + 'me', 'alice'].join('/')
    ]) {
      assert.ok(!section.includes(sentinel), `datasheet must not contain ${sentinel}`);
    }
    for (const driver of [
      '| `scoreMin` | `9` |', '| `scmProvider` | `github` |', '| `useWorktrees` | `true` |',
      '| `enableParallelDAG` | `true` |', '| `implementation.mode` | `subagent` |',
      '| `verification.testScope` | `affected` |', '| `dag.maxUnits` | `7` |',
      '| `automation.autoShip` | `true` |', '| `constitution.enabled` | `true` |',
      '| `harness.adapter` | `opencode` |'
    ]) {
      assert.ok(section.includes(driver), `allowlisted driver renders: ${driver}`);
    }
    assert.match(section, new RegExp(`Spec file: ${SLUG}\\.md`), 'home-path spec path collapses to its basename');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00427 AC6: explicit bodies stay verbatim without a datasheet, missing run state fails open, and standalone ships omit the section', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const explicit = sdwShipPr.buildPrBody({
      explicit: 'Hand-written notes.',
      projectRoot: tmpDir, specSlug: SLUG, head: 'feature/x', base: 'master',
      commits: [], files: [], config, runId: 'run-missing-1'
    });
    assert.strictEqual(explicit, 'Hand-written notes.', 'explicit body is preserved verbatim');
    assert.doesNotMatch(explicit, /## Run datasheet/, 'explicit body gains no datasheet');

    const missing = buildBody(tmpDir, config, runState({ runId: 'run-missing-state' }));
    const section = datasheetSection(missing);
    assert.match(section, /Run id: run-missing-state/, 'missing state still names the run');
    assert.match(section, /Total duration: n\/a/, 'missing timestamps render n/a');
    assert.match(section, /\| 1 \| `derivation` \| `n\/a` \| n\/a \|/, 'missing steps render n/a');
    assert.match(section, /Mode: full/, 'missing state defaults to full mode without throwing');

    const standalone = sdwShipPr.buildPrBody({
      projectRoot: tmpDir, specSlug: SLUG, head: 'feature/x', base: 'master',
      commits: [{ hash: 'a1b2c3d4e5f6', short: 'a1b2c3d', subject: 'feat(x): y', author: 'T', date: '2026-01-01' }],
      files: ['a.cjs'], config
    });
    assert.doesNotMatch(standalone, /## Run datasheet/, 'standalone ship without a run omits the datasheet');
    assert.match(standalone, /## Commits/, 'standalone body keeps existing sections');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00427 AC7: generation is repeatable and stripped reuse content keeps exactly one datasheet without losing foreign content', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const state = runState();
    writeRunState(tmpDir, state);
    const first = buildBody(tmpDir, config, state);
    const second = buildBody(tmpDir, config, state);
    assert.strictEqual(second, first, 'repeated generation is byte-identical');
    assert.strictEqual((first.match(/^## Run datasheet$/gm) || []).length, 1, 'generated body has one datasheet');

    const foreign = 'Reviewer notes\n\n## Run datasheet\n\n- Run id: stale-run\n\n## Notes\nKeep this paragraph.';
    const stripped = sdwShipPr.stripRunDatasheetSections(foreign);
    assert.doesNotMatch(stripped, /stale-run/, 'stale datasheet section is removed');
    assert.match(stripped, /Keep this paragraph\./, 'foreign content after the stale section survives');
    const combined = `${first}\n\n---\n\n${stripped}`;
    assert.strictEqual((combined.match(/^## Run datasheet$/gm) || []).length, 1, 'combined reuse body has exactly one datasheet');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00427 AC7: reused pull-request update carries one datasheet and preserves existing foreign content', async () => {
  const { tmpDir, config } = setupWorkspace();
  config.scmProvider = 'github';
  config.securityChecksEnabled = false;
  config.requiredBuild = false;
  config.runAllTests = false;
  config.scmCodeReviewEnabled = false;
  config.prePrCommand = '';
  config.prePrInstructions = '';
  config.constitution.enabled = false;
  const state = runState({ runId: 'run-reuse-1' });
  writeRunState(tmpDir, state);
  let updatedBody = null;
  const executor = (cmd) => {
    if (cmd.startsWith('git log')) return gitExecutor()(cmd);
    if (cmd.startsWith('git diff')) return gitExecutor()(cmd);
    if (cmd.startsWith('git rev-parse --short HEAD')) return 'a1b2c3d';
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo', visibility: 'PRIVATE' });
    if (cmd.includes('gh pr list')) {
      return JSON.stringify([{ number: 88, url: 'https://example.test/pull/88', headRefName: 'feature/datasheet', baseRefName: 'master', title: 'Existing PR' }]);
    }
    if (cmd.includes('gh pr view 88 --json body')) {
      return JSON.stringify({ body: 'Foreign reviewer notes\n\n## Run datasheet\n\n- Run id: stale-run\n\n## Notes\nKeep me.' });
    }
    if (cmd.includes('gh api') && cmd.includes('/pulls/') && cmd.includes('-X PATCH')) {
      const match = cmd.match(/--input\s+"([^"]+)"/) || cmd.match(/--input\s+(\S+)/);
      if (match && fs.existsSync(match[1])) updatedBody = JSON.parse(fs.readFileSync(match[1], 'utf8')).body;
      return '{}';
    }
    return '';
  };
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: 'feature/datasheet', base: 'master',
      specSlug: SLUG, runId: 'run-reuse-1'
    }, executor);
    assert.strictEqual(report.success, true);
    assert.strictEqual(report.pullRequest.reused, true);
    assert.ok(updatedBody, 'reused PR body was rewritten');
    assert.strictEqual((updatedBody.match(/^## Run datasheet$/gm) || []).length, 1, 'updated body has exactly one datasheet');
    assert.match(updatedBody, /Run id: run-reuse-1/, 'fresh datasheet carries the current run');
    assert.doesNotMatch(updatedBody, /stale-run/, 'stale datasheet content is gone');
    assert.match(updatedBody, /Foreign reviewer notes[\s\S]*Keep me\./, 'existing foreign content is preserved');
    assert.match(updatedBody, /## Commits/, 'commits section survives reuse');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00436 AC1/NS1: stale updatedAt earlier than Step 8 completedAt never renders a total shorter than the step span', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const state = runState({
      runId: 'run-stale-1',
      updatedAt: '2026-01-01T00:01:00.000Z',
      steps: {
        ...completedSteps(),
        8: { name: 'pr_preparation', status: 'completed', startedAt: '2026-01-01T00:00:50.000Z', completedAt: '2026-01-01T00:10:00.000Z', output: {} }
      }
    });
    const section = sdwShipPr.buildRunDatasheetLines({
      projectRoot: tmpDir, specSlug: SLUG, runId: state.runId, config, state
    }).join('\n');
    assert.match(section, /Total duration: 10m 0s/, 'total duration extends to the latest step end timestamp');
    assert.match(section, /\| 8 \| `pr_preparation` \| `completed` \| 9m 10s \|/, 'step duration is reported');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00436 AC1/NS4: missing timestamps render total duration n/a without fabricating elapsed time', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const noTimestamps = sdwShipPr.buildRunDatasheetLines({
      projectRoot: tmpDir, specSlug: SLUG, runId: 'run-no-ts-1', config,
      state: runState({ runId: 'run-no-ts-1', createdAt: undefined, updatedAt: undefined, steps: {} })
    }).join('\n');
    assert.match(noTimestamps, /Total duration: n\/a/, 'no usable timestamps render n/a');
    assert.match(noTimestamps, /\| 8 \| `pr_preparation` \| `n\/a` \| n\/a \|/, 'absent step renders n/a');

    const createdOnly = sdwShipPr.buildRunDatasheetLines({
      projectRoot: tmpDir, specSlug: SLUG, runId: 'run-created-only-1', config,
      state: runState({ runId: 'run-created-only-1', updatedAt: undefined, steps: {} })
    }).join('\n');
    assert.match(createdOnly, /Total duration: n\/a/, 'createdAt alone fabricates no elapsed time');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00436 AC2/AC3/NS2/NS3: retry after a failed Step 8 refreshes one datasheet to completed and updates updatedAt', async () => {
  const { tmpDir, config } = setupWorkspace();
  config.scmProvider = 'github';
  config.securityChecksEnabled = false;
  config.requiredBuild = false;
  config.runAllTests = false;
  config.scmCodeReviewEnabled = false;
  config.prePrCommand = '';
  config.prePrInstructions = '';
  config.constitution.enabled = false;
  const staleUpdatedAt = '2026-01-01T00:01:00.000Z';
  const state = runState({
    runId: 'run-retry-1',
    updatedAt: staleUpdatedAt,
    steps: {
      ...completedSteps(),
      8: { name: 'pr_preparation', status: 'failed', startedAt: '2026-01-01T00:00:50.000Z', completedAt: '2026-01-01T00:01:30.000Z', output: {} }
    }
  });
  writeRunState(tmpDir, state);
  let storedBody = 'Foreign reviewer notes\n\n## Run datasheet\n\n- Run id: stale-run\n\n## Notes\nKeep me.';
  const patchBodies = [];
  const executor = (cmd) => {
    if (cmd.startsWith('git log')) return gitExecutor()(cmd);
    if (cmd.startsWith('git diff')) return gitExecutor()(cmd);
    if (cmd.startsWith('git rev-parse --short HEAD')) return 'a1b2c3d';
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo', visibility: 'PRIVATE' });
    if (cmd.includes('gh pr list')) {
      return JSON.stringify([{ number: 88, url: 'https://example.test/pull/88', headRefName: 'feature/datasheet', baseRefName: 'master', title: 'Existing PR' }]);
    }
    if (cmd.includes('gh pr view 88 --json body')) {
      return JSON.stringify({ body: storedBody });
    }
    if (cmd.includes('gh api') && cmd.includes('/pulls/') && cmd.includes('-X PATCH')) {
      const match = cmd.match(/--input\s+"([^"]+)"/) || cmd.match(/--input\s+(\S+)/);
      if (match && fs.existsSync(match[1])) {
        storedBody = JSON.parse(fs.readFileSync(match[1], 'utf8')).body;
        patchBodies.push(storedBody);
      }
      return '{}';
    }
    return '';
  };
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir, config, head: 'feature/datasheet', base: 'master',
      specSlug: SLUG, runId: 'run-retry-1'
    }, executor);
    assert.strictEqual(report.success, true);
    assert.strictEqual(report.pullRequest.reused, true);
    assert.ok(patchBodies.length > 0, 'reused PR body was rewritten');
    const finalBody = patchBodies[patchBodies.length - 1];
    assert.strictEqual((finalBody.match(/^## Run datasheet$/gm) || []).length, 1, 'final body has exactly one datasheet');
    assert.doesNotMatch(finalBody, /\| 8 \| `pr_preparation` \| `failed`/, 'superseded failed Step 8 is not retained');
    assert.match(finalBody, /\| 8 \| `pr_preparation` \| `completed` \|/, 'final completed Step 8 is rendered');
    assert.match(finalBody, /Foreign reviewer notes[\s\S]*Keep me\./, 'existing foreign content is preserved');
    assert.match(finalBody, /## Commits/, 'commits section survives retry');

    const persisted = JSON.parse(fs.readFileSync(
      path.join(tmpDir, '.sdw', 'state', 'run-retry-1.state.json'), 'utf8'));
    assert.strictEqual(persisted.steps[8].status, 'completed', 'persisted Step 8 is completed');
    assert.ok(persisted.updatedAt && persisted.updatedAt !== staleUpdatedAt,
      'persisted updatedAt is refreshed, not the stale failed-attempt value');
    assert.ok(Date.parse(persisted.updatedAt) >= Date.parse(persisted.steps[8].completedAt),
      'persisted updatedAt reaches the Step 8 completion time');
    assert.ok(finalBody.includes(persisted.steps[8].completedAt),
      'final body carries the persisted Step 8 completion timestamp');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00427 AC9: ship_protocol.md documents the datasheet fields, allowlist, placement, and fail-open behavior', () => {
  const repoRoot = path.resolve(__dirname, '..');
  const protocol = fs.readFileSync(path.join(repoRoot, 'skills', 'sdw-ship-pr', 'references', 'ship_protocol.md'), 'utf8');
  assert.match(protocol, /### 3\.3 Run Datasheet Section/, 'protocol names the datasheet subsection');
  assert.match(protocol, /between `## Delivery summary` and `## Commits`/, 'protocol states the placement');
  assert.match(protocol, /total duration/i, 'protocol names the total duration field');
  assert.match(protocol, /skip reason/, 'protocol names step skip reasons');
  assert.match(protocol, /batch-<id> item <n>\/<total>/, 'protocol names the batch origin form');
  assert.match(protocol, /second-pass/, 'protocol names second-pass origin');
  assert.match(protocol, /standalone sdw-run/, 'protocol names the standalone fallback');
  assert.match(protocol, /`judgeCommand`/, 'protocol names excluded custom command text');
  assert.match(protocol, /fail-open/, 'protocol states fail-open rendering');
  assert.match(protocol, /informative only/, 'protocol states the datasheet never changes gates');
  assert.match(protocol, /exactly one datasheet/, 'protocol states idempotent reuse');
});

test('00437 AC1/NS1: durations rounding to 60 seconds carry into minutes and never render 60s', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const base = Date.parse('2026-01-01T00:00:00.000Z');
    const stepRowFor = (ms, runId) => {
      const state = runState({
        runId,
        steps: {
          ...completedSteps(),
          4: {
            name: 'implementation', status: 'completed',
            startedAt: new Date(base).toISOString(),
            completedAt: new Date(base + ms).toISOString(),
            output: {}
          }
        }
      });
      const lines = sdwShipPr.buildRunDatasheetLines({
        projectRoot: tmpDir, specSlug: SLUG, runId, config, state
      });
      const row = lines.find((line) => line.startsWith('| 4 |'));
      assert.ok(row, `step 4 row renders for ${ms}ms`);
      return { row, section: lines.join('\n') };
    };

    for (const [ms, expected] of [
      [119499, '1m 59s'],
      [119500, '2m 0s'],
      [119999, '2m 0s'],
      [3599999, '60m 0s'],
      [59999, '1m 0s']
    ]) {
      const { row, section } = stepRowFor(ms, `run-00437-ac1-${ms}`);
      assert.ok(row.includes(`| ${expected} |`), `${ms}ms renders ${expected}: ${row}`);
      assert.ok(!row.includes('60s'), `${ms}ms must not render 60s: ${row}`);
      assert.doesNotMatch(section, /60s/, `${ms}ms datasheet must not contain 60s`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00437 AC2/NS2: sub-minute, exact-minute, and normal minute-plus-second formatting is preserved', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const base = Date.parse('2026-01-01T00:00:00.000Z');
    const stepRowFor = (ms, runId) => {
      const state = runState({
        runId,
        steps: {
          ...completedSteps(),
          4: {
            name: 'implementation', status: 'completed',
            startedAt: new Date(base).toISOString(),
            completedAt: new Date(base + ms).toISOString(),
            output: {}
          }
        }
      });
      const lines = sdwShipPr.buildRunDatasheetLines({
        projectRoot: tmpDir, specSlug: SLUG, runId, config, state
      });
      const row = lines.find((line) => line.startsWith('| 4 |'));
      assert.ok(row, `step 4 row renders for ${ms}ms`);
      return row;
    };

    for (const [ms, expected] of [
      [500, '500ms'],
      [5000, '5s'],
      [59500, '59.5s'],
      [60000, '1m 0s'],
      [61000, '1m 1s'],
      [90000, '1m 30s']
    ]) {
      const row = stepRowFor(ms, `run-00437-ac2-${ms}`);
      assert.ok(row.includes(`| ${expected} |`), `${ms}ms renders ${expected}: ${row}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00437 AC3/NS3: missing or negative step durations render n/a', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const base = Date.parse('2026-01-01T00:00:00.000Z');
    const negative = runState({
      runId: 'run-00437-negative',
      steps: {
        ...completedSteps(),
        4: {
          name: 'implementation', status: 'completed',
          startedAt: new Date(base + 1000).toISOString(),
          completedAt: new Date(base).toISOString(),
          output: {}
        }
      }
    });
    const negativeLines = sdwShipPr.buildRunDatasheetLines({
      projectRoot: tmpDir, specSlug: SLUG, runId: negative.runId, config, state: negative
    });
    const negativeRow = negativeLines.find((line) => line.startsWith('| 4 |'));
    assert.ok(negativeRow && negativeRow.includes('| n/a |'), `negative duration renders n/a: ${negativeRow}`);

    const missing = runState({ runId: 'run-00437-missing', steps: {} });
    const missingLines = sdwShipPr.buildRunDatasheetLines({
      projectRoot: tmpDir, specSlug: SLUG, runId: missing.runId, config, state: missing
    });
    const missingRow = missingLines.find((line) => line.startsWith('| 4 |'));
    assert.ok(missingRow && missingRow.includes('| n/a |'), `missing duration renders n/a: ${missingRow}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00445 AC3/NS3: Step 4 with null startedAt derives start and duration from task dispatchedAt', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const dispatchedAt = '2026-12-27T05:44:31.959Z';
    const taskCompletedAt = '2026-12-27T05:47:02.326Z';
    const stepCompletedAt = '2026-12-27T05:47:05.773Z';
    const state = runState({
      runId: 'run-00445-step4',
      createdAt: '2026-12-27T05:44:18.791Z',
      updatedAt: '2026-12-27T05:47:31.607Z',
      steps: {
        ...completedSteps(),
        3: { name: 'dag_generation', status: 'skipped', startedAt: null, completedAt: '2026-12-27T05:44:31.934Z', output: { reason: 'turbo' } },
        4: {
          name: 'implementation', status: 'completed', startedAt: null, completedAt: stepCompletedAt, output: {},
          tasks: { 'task-turbo': { dispatchedAt, completedAt: taskCompletedAt } },
          gates: { test: { status: 'passed', durationMs: 2291 } }
        }
      }
    });
    const lines = sdwShipPr.buildRunDatasheetLines({ projectRoot: tmpDir, specSlug: SLUG, runId: state.runId, config, state });
    const row4 = lines.find((line) => line.startsWith('| 4 |'));
    assert.ok(row4 && row4.includes('| 2m 34s |'), `Step 4 duration derives from task dispatchedAt: ${row4}`);
    assert.ok(row4.includes(`| ${dispatchedAt} |`), `Step 4 started renders task dispatchedAt ahead of preceding-step evidence: ${row4}`);

    const gateState = runState({
      runId: 'run-00445-gate',
      steps: {
        ...completedSteps(),
        4: {
          name: 'implementation', status: 'completed', startedAt: null, completedAt: stepCompletedAt, output: {},
          tasks: { 'task-turbo': { completedAt: taskCompletedAt } },
          gates: { test: { status: 'passed', durationMs: 2291 } }
        }
      }
    });
    const gateLines = sdwShipPr.buildRunDatasheetLines({ projectRoot: tmpDir, specSlug: SLUG, runId: gateState.runId, config, state: gateState });
    const gateRow4 = gateLines.find((line) => line.startsWith('| 4 |'));
    const gateDerivedStart = new Date(Date.parse(stepCompletedAt) - 2291).toISOString();
    assert.ok(gateRow4 && gateRow4.includes('| 2.3s |'), `Step 4 duration derives from gate durationMs: ${gateRow4}`);
    assert.ok(gateRow4.includes(`| ${gateDerivedStart} |`), `Step 4 started derives from gate durationMs: ${gateRow4}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00445 AC2/NS2: skipped steps with null startedAt derive start from preceding step completedAt', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const state = runState({
      runId: 'run-00445-skipped',
      steps: {
        ...completedSteps(),
        3: { name: 'dag_generation', status: 'skipped', startedAt: null, completedAt: '2026-01-01T00:00:15.000Z', output: { reason: 'turbo' } },
        5: { name: 'scoring', status: 'skipped', startedAt: null, completedAt: '2026-01-01T00:00:50.000Z', output: { reason: 'turbo' } },
        7: { name: 'code_review', status: 'skipped', startedAt: null, completedAt: '2026-01-01T00:00:58.000Z', output: { reason: 'turbo' } }
      }
    });
    const lines = sdwShipPr.buildRunDatasheetLines({ projectRoot: tmpDir, specSlug: SLUG, runId: state.runId, config, state });
    const rowFor = (n) => lines.find((line) => line.startsWith(`| ${n} |`));
    assert.ok(rowFor(3).includes('| 5s | 2026-01-01T00:00:10.000Z |'), `skipped Step 3 derives start from Step 2 completedAt: ${rowFor(3)}`);
    assert.ok(rowFor(5).includes('| 5s | 2026-01-01T00:00:45.000Z |'), `skipped Step 5 derives start from Step 4 completedAt: ${rowFor(5)}`);
    assert.ok(rowFor(7).includes('| 6s | 2026-01-01T00:00:52.000Z |'), `skipped Step 7 derives start from Step 6 completedAt: ${rowFor(7)}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00445 AC3: legacy missing start falls back to state-file createdAt and mtime evidence', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const created = runState({
      runId: 'run-00445-created',
      steps: { 1: { name: 'derivation', status: 'completed', startedAt: null, completedAt: '2026-01-01T00:00:05.000Z', output: {} } }
    });
    const createdLines = sdwShipPr.buildRunDatasheetLines({ projectRoot: tmpDir, specSlug: SLUG, runId: created.runId, config, state: created });
    const createdRow = createdLines.find((line) => line.startsWith('| 1 |'));
    assert.ok(createdRow.includes('| 5s | 2026-01-01T00:00:00.000Z |'), `Step 1 derives start from state createdAt: ${createdRow}`);

    const mtimeState = runState({
      runId: 'run-00445-mtime',
      steps: { 1: { name: 'derivation', status: 'completed', startedAt: null, completedAt: '2026-01-01T00:00:05.000Z', output: {} } }
    });
    writeRunState(tmpDir, mtimeState);
    const stateFile = path.join(tmpDir, '.sdw', 'state', 'run-00445-mtime.state.json');
    const mtime = new Date('2026-01-01T00:00:02.000Z');
    fs.utimesSync(stateFile, mtime, mtime);
    const mtimeLines = sdwShipPr.buildRunDatasheetLines({ projectRoot: tmpDir, specSlug: SLUG, runId: mtimeState.runId, config });
    const mtimeRow = mtimeLines.find((line) => line.startsWith('| 1 |'));
    assert.ok(mtimeRow.includes('| 3s | 2026-01-01T00:00:02.000Z |'), `Step 1 derives start from state-file mtime: ${mtimeRow}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00445 AC4/NS4: step with no timing evidence renders n/a duration and - started without fabrication', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const state = runState({
      runId: 'run-00445-untimestamped',
      createdAt: undefined,
      updatedAt: undefined,
      steps: { 4: { name: 'implementation', status: 'completed', startedAt: null, completedAt: '2026-01-01T00:00:05.000Z', output: {} } }
    });
    const lines = sdwShipPr.buildRunDatasheetLines({ projectRoot: tmpDir, specSlug: SLUG, runId: state.runId, config, state });
    const row4 = lines.find((line) => line.startsWith('| 4 |'));
    assert.ok(row4.includes('| n/a | - | 2026-01-01T00:00:05.000Z |'), `untimestamped Step 4 renders n/a and -: ${row4}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00445 review: gate duration exceeding completedAt epoch falls through instead of emitting a negative ISO timestamp', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const completedAt = '2026-01-01T00:00:10.000Z';
    const oversizedDurationMs = Date.parse(completedAt) + 60_000;
    const state = runState({
      runId: 'run-00445-oversized-gate',
      createdAt: undefined,
      updatedAt: undefined,
      steps: {
        4: {
          name: 'implementation',
          status: 'completed',
          startedAt: null,
          completedAt,
          gates: { test: { status: 'passed', durationMs: oversizedDurationMs } },
          tasks: { 'task-1': { status: 'completed', completedAt: '2026-01-01T00:00:04.000Z' } }
        }
      }
    });
    const lines = sdwShipPr.buildRunDatasheetLines({ projectRoot: tmpDir, specSlug: SLUG, runId: state.runId, config, state });
    const row4 = lines.find((line) => line.startsWith('| 4 |'));
    assert.ok(row4.includes('| 6s | 2026-01-01T00:00:04.000Z |'), `oversized gate duration falls through to task completedAt: ${row4}`);
    assert.ok(!row4.includes('1969-'), `must not emit pre-epoch ISO timestamp: ${row4}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
}

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_scoped_commit.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const evidenceValidator = require('../skills/sdw-run/scripts/evidence_validator.cjs');

// Spec 027: wire the deterministic judge stub for unattended runs past Step 4.
require('./fixtures/judge_env.cjs').installJudgeEnv();

function setupTestRepo() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-scoped-'));
  execSync('git init', { cwd: tmpDir, stdio: 'ignore' });
  require('child_process').execFileSync('git', ['config', 'user.name', 'SDW Tester'], { cwd: tmpDir, stdio: 'ignore' });
  require('child_process').execFileSync('git', ['config', 'user.email', 'tester@example.com'], { cwd: tmpDir, stdio: 'ignore' });

  sdwConfig.cmdInit({ root: tmpDir, force: true });
  fs.writeFileSync(path.join(tmpDir, '.gitignore'), '.sdw/state/*\n!.sdw/state/.gitkeep\n.sdw/worktrees/\n', 'utf8');

  const cfgPath = path.join(tmpDir, '.sdw', 'config.json');
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  cfg.implementation = {
    mode: 'command',
    segregateTests: false,
    command: 'node -e "const fs = require(\'fs\'); const ev = { taskId: process.env.SDW_TASK_ID, acIds: [\'AC1\'], filesChanged: [\'tracked.txt\'], summary: \'task done\' }; fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify(ev)); fs.appendFileSync(\'tracked.txt\', \'\\n# update for \' + process.env.SDW_TASK_ID);"'
  };
  fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');

  fs.writeFileSync(path.join(tmpDir, 'tracked.txt'), '# tracked\n', 'utf8');
  fs.writeFileSync(path.join(tmpDir, 'README.md'), '# Test Project\n', 'utf8');
  execSync('git add -A', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git commit -m "initial commit"', { cwd: tmpDir, stdio: 'ignore' });

  return tmpDir;
}

function createDummySpec(repoDir, slug) {
  const specPath = path.join(repoDir, '.sdw', 'specs', `${slug}.md`);
  const content = `---
slug: ${slug}
title: Dummy ${slug} Spec
---
# Dummy ${slug} Spec

Scoped commit test spec.

## Implementation Plan

## Acceptance Criteria
- AC1: The system shall pass standard execution.
## Notes
None
## Out of Scope
| Feature | Reason |
|---|---|
| None | None |
## Assumptions & Open Questions
| Assumption | Chosen default | Rationale | Confirmed |
|---|---|---|---|
| None | None | None | y |
## Definition of Ready (DoR)
| Readiness Item | Requirement | Verification Method |
|---|---|---|
| None | None | None |
## Validation & Observation Notes
### Telemetry & Observable Signals
None
### Negative & Failing Test Scenarios
None
`;
  fs.writeFileSync(specPath, content, 'utf8');
  return specPath;
}

test('scoped commits: dirty tree never blocks execution', () => {
  const tmpDir = setupTestRepo();
  try {
    const specPath = createDummySpec(tmpDir, 'scoped-dirty-run');
    fs.writeFileSync(path.join(tmpDir, 'unrelated.txt'), 'do not touch', 'utf8');
    fs.appendFileSync(path.join(tmpDir, 'README.md'), '\n# unrelated local edit\n');

    const code = sdwRun.cmdRun({
      specPath,
      root: tmpDir,
      minScore: 0,
      skipReview: true,
      skipPr: true
    });
    assert.strictEqual(code, 0, 'Run must succeed despite dirty tree');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('scoped commits: delivery stages only evidence files, leaves unrelated dirt', () => {
  const tmpDir = setupTestRepo();
  try {
    const specPath = createDummySpec(tmpDir, 'scoped-delivery');
    fs.writeFileSync(path.join(tmpDir, 'unrelated.txt'), 'do not commit', 'utf8');
    fs.appendFileSync(path.join(tmpDir, 'README.md'), '\n# unrelated edit\n');

    const code = sdwRun.cmdRun({
      specPath,
      root: tmpDir,
      minScore: 0,
      skipReview: true,
      skipPr: true
    });
    assert.strictEqual(code, 0);

    const status = execSync('git status --porcelain', { cwd: tmpDir, encoding: 'utf8' }).trim();
    assert.ok(status.includes('unrelated.txt'), 'Unrelated untracked file must remain uncommitted');
    assert.ok(status.includes('README.md'), 'Unrelated README edit must remain uncommitted');

    const headNames = execSync('git show --name-only --pretty=format: HEAD', { cwd: tmpDir, encoding: 'utf8' });
    const headFiles = headNames.split('\n').map(l => l.trim()).filter(Boolean);
    assert.ok(!headFiles.includes('unrelated.txt'), 'Delivery must not sweep unrelated.txt');
    assert.ok(!headFiles.includes('README.md'), 'Delivery must not sweep unrelated README.md edit');
    assert.ok(headFiles.includes('tracked.txt'), 'Delivery must include evidence file tracked.txt');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('scoped commits: collectDeliveryFiles tracks evidence plus index only', () => {
  const tmpDir = setupTestRepo();
  try {
    fs.writeFileSync(path.join(tmpDir, '.sdw', 'specs', 'index.specs.md'), '# Specification Index\n', 'utf8');
    const fakeState = {
      steps: {
        4: {
          tasks: {
            'task-1': { status: 'completed', filesChanged: ['tracked.txt', 'unrelated.txt'] },
            'task-2': { status: 'pending', filesChanged: ['should-ignore.txt'] }
          }
        }
      }
    };
    const files = sdwRun.collectDeliveryFiles(tmpDir, 'scoped-spec', fakeState);
    assert.ok(files.includes('tracked.txt'), 'Includes completed evidence files');
    assert.ok(files.includes('unrelated.txt'), 'Includes all completed evidence entries verbatim');
    assert.ok(!files.includes('should-ignore.txt'), 'Excludes pending task files');
    assert.ok(files.includes('.sdw/specs/index.specs.md'), 'Always includes spec index');
    assert.ok(!files.some(f => f.startsWith('.sdw/state/')), 'Never includes run state');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('scoped commits: stageAndCommitOnly leaves unrelated changes behind', () => {
  const tmpDir = setupTestRepo();
  try {
    fs.writeFileSync(path.join(tmpDir, 'keep.txt'), 'keep me dirty', 'utf8');
    fs.appendFileSync(path.join(tmpDir, 'tracked.txt'), '\n# scoped change\n');
    const res = sdwRun.stageAndCommitOnly(tmpDir, ['tracked.txt'], 'feat(scoped): scoped commit');
    assert.strictEqual(res.committed, true);
    const status = execSync('git status --porcelain', { cwd: tmpDir, encoding: 'utf8' }).trim();
    assert.ok(status.includes('keep.txt'), 'Unrelated file left uncommitted');
    assert.ok(!status.includes('tracked.txt'), 'Scoped file committed');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('scoped commits: evidence accepts git-tracked deletions', () => {
  const tmpDir = setupTestRepo();
  try {
    const doomed = path.join(tmpDir, 'doomed.txt');
    fs.writeFileSync(doomed, 'to be deleted', 'utf8');
    execSync('git add -A && git commit -m "add doomed"', { cwd: tmpDir, stdio: 'ignore' });
    fs.rmSync(doomed);

    const validation = evidenceValidator.validateEvidence({
      taskId: 'task-1',
      acIds: ['AC1'],
      filesChanged: ['doomed.txt'],
      summary: 'deleted file'
    }, { expectedTaskId: 'task-1', specAcs: ['AC1'], projectRoot: tmpDir });
    assert.strictEqual(validation.valid, true, 'Git-tracked deletion must validate');

    const res = sdwRun.stageAndCommitOnly(tmpDir, ['doomed.txt'], 'feat(scoped): delete doomed');
    assert.strictEqual(res.committed, true, 'Deletion must commit');
    assert.strictEqual(fs.existsSync(doomed), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// 00223 AC3/AC4: with includeStateArtifacts false (default), delivery commits
// exclude stateDir artifacts from filesChanged and leave them uncommitted.
test('00223 AC3/AC4: collectDeliveryFiles excludes state artifacts from completed filesChanged', () => {
  const tmpDir = setupTestRepo();
  try {
    const cfgPath = path.join(tmpDir, '.sdw', 'config.json');
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    cfg.includeStateArtifacts = false;
    fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');
    fs.writeFileSync(path.join(tmpDir, '.sdw', 'specs', 'index.specs.md'), '# Specification Index\n', 'utf8');
    const fakeState = {
      steps: { 4: { tasks: { 'task-1': { status: 'completed',
        filesChanged: ['tracked.txt', '.sdw/state/run-1.state.json', '.sdw/state/run-1/evidence.json', '.sdw/stateful/keep.js'] } } } }
    };
    const files = sdwRun.collectDeliveryFiles(tmpDir, 'scoped-spec', fakeState);
    assert.ok(files.includes('tracked.txt'), 'Includes implementation evidence file');
    assert.ok(files.includes('.sdw/stateful/keep.js'), 'Sibling-prefix path is not a state artifact');
    assert.ok(!files.some(f => f === '.sdw/state' || f.startsWith('.sdw/state/')),
      `Delivery collection contains no stateDir path: ${files.join(', ')}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00223 AC3/AC4: stageAndCommitOnly leaves a tracked state artifact modification uncommitted', () => {
  const tmpDir = setupTestRepo();
  try {
    const cfgPath = path.join(tmpDir, '.sdw', 'config.json');
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    delete cfg.includeStateArtifacts; // absent reads as false
    fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');

    const stateRel = '.sdw/state/run-3/evidence.txt';
    fs.mkdirSync(path.join(tmpDir, '.sdw', 'state', 'run-3'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, stateRel), 'baseline\n', 'utf8');
    execSync('git add -f -- .sdw/state/run-3/evidence.txt && git commit -qm "track state baseline"', { cwd: tmpDir, stdio: 'ignore' });

    fs.appendFileSync(path.join(tmpDir, 'tracked.txt'), '\n# impl change\n');
    fs.writeFileSync(path.join(tmpDir, stateRel), 'dirty state\n', 'utf8');

    const res = sdwRun.stageAndCommitOnly(tmpDir, ['tracked.txt', stateRel], 'feat(scoped): impl only, no state');
    assert.strictEqual(res.committed, true, 'Implementation delivery commits');
    const headFiles = execSync('git show --name-only --pretty=format: HEAD', { cwd: tmpDir, encoding: 'utf8' })
      .split('\n').map(l => l.trim()).filter(Boolean);
    assert.deepStrictEqual(headFiles, ['tracked.txt'], 'Delivery commit contains exactly the implementation file');
    const status = execSync('git status --porcelain -uall', { cwd: tmpDir, encoding: 'utf8' });
    assert.ok(status.includes(stateRel), 'Tracked state artifact modification remains uncommitted');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
}
