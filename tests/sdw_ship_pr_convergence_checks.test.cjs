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
