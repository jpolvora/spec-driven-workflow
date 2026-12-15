'use strict';

// Round-2 regression test for review finding CR-005
// (spec 00152-affected-file-test-selection-foundation-, step-7 review round 2).
// A changed-file read failure (faulty `git status --porcelain`) during
// review-fix verification must fail closed to the full suite with a
// selector-error fallback, never to an affected command with empty {files}.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');

function setupShipRepo() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-r2-ship-'));
  execSync('git init', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.name "SDW Tester"', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.email "tester@sdw.org"', { cwd: tmpDir, stdio: 'ignore' });
  fs.mkdirSync(path.join(tmpDir, 'src'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, 'tests'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, '.sdw'), { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'src', 'alpha.cjs'), 'module.exports = { alpha: () => 1 };\n', 'utf8');
  for (const n of ['alpha', 'beta', 'gamma']) {
    fs.writeFileSync(path.join(tmpDir, 'tests', `${n}.test.cjs`), `require('../src/${n}.cjs');\n`, 'utf8');
  }
  execSync('git add -A', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git commit -m "affected fixture"', { cwd: tmpDir, stdio: 'ignore' });
  return tmpDir;
}

function shipConfig() {
  return {
    scmProvider: 'github',
    baseBranch: 'master',
    pushDelivery: false,
    scmCodeReviewEnabled: true,
    requiredBuild: false,
    runAllTests: true,
    enableTestingFeatures: true,
    securityChecksEnabled: false,
    verification: {
      testCommand: 'npm test',
      testScope: 'affected',
      affectedTestCommand: 'node affected_check.cjs {files}'
    }
  };
}

// CR-005: a changed-path read failure during review-fix verification must fail
// closed to the full suite with a selector-error fallback, never to an
// affected command over an empty file list.
test('CR-005: review-fix changed-read failure runs the full suite with selector-error', async () => {
  const tmpDir = setupShipRepo();
  const executed = [];
  const fixMarker = { applied: false };
  const executor = (cmd) => {
    executed.push(cmd);
    if (cmd.includes('git status --porcelain')) throw new Error('forced git status failure');
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    if (cmd.includes('gh pr list')) {
      return JSON.stringify([{ number: 42, url: 'https://github.com/fake-owner/fake-repo/pull/42', headRefName: 'develop', baseRefName: 'master' }]);
    }
    if (cmd.includes('pr checks')) return JSON.stringify([{ name: 'ci/test', state: 'fail', bucket: 'fail' }]);
    if (cmd.includes('node fix_script.cjs')) {
      fixMarker.applied = true;
      return '';
    }
    if (cmd.includes('git diff --name-only')) return '';
    return '';
  };
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config: shipConfig(),
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 0,
      reviewFixCommand: 'node fix_script.cjs'
    }, executor);
    assert.ok(!executed.some(c => c.includes('affected_check.cjs')),
      `changed-read failure must not run the affected command, got: ${JSON.stringify(executed)}`);
    assert.ok(executed.some(c => c === 'npm test'),
      `changed-read failure must run the full testCommand, got: ${JSON.stringify(executed)}`);
    const manifest = report.reviewConvergence && report.reviewConvergence.testSelection;
    assert.ok(manifest, 'review-fix verification must record a selection manifest');
    assert.strictEqual(manifest.fallbackReason, 'selector-error');
    assert.strictEqual(manifest.command, 'npm test');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
