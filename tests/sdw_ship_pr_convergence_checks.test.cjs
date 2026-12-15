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
