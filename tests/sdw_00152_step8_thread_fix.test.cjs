'use strict';

// Step-8 thread-fix regression tests for PR #238 review finding
// (spec 00152-affected-file-test-selection-foundation-, step-8 thread fix).
// Changed-file discovery in the Step 4 gate and the sdw-ship-pr review-fix
// flows must be fail-closed on git errors: a faulty git state widens to the
// full suite with a selector-error fallback, never to an affected command
// with an empty {files} list.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');

function setupAffectedRepo() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-tf-affected-'));
  execSync('git init', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.name "SDW Tester"', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.email "tester@sdw.org"', { cwd: tmpDir, stdio: 'ignore' });
  fs.mkdirSync(path.join(tmpDir, 'src'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, 'tests'), { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'src', 'alpha.cjs'), 'module.exports = { alpha: () => 1 };\n', 'utf8');
  for (const n of ['alpha', 'beta', 'gamma']) {
    fs.writeFileSync(path.join(tmpDir, 'tests', `${n}.test.cjs`), `require('../src/${n}.cjs');\n`, 'utf8');
  }
  execSync('git add -A', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git commit -m "baseline"', { cwd: tmpDir, stdio: 'ignore' });
  return tmpDir;
}

function affectedGateConfig(scratch) {
  const fullMarker = path.join(scratch, 'full.marker');
  const affectedMarker = path.join(scratch, 'affected.marker');
  return {
    markers: { fullMarker, affectedMarker },
    config: {
      enableTestingFeatures: true,
      runAllTests: true,
      verification: {
        testCommand: `node -e "require('fs').writeFileSync('${fullMarker}', 'full')"`,
        testScope: 'affected',
        affectedTestCommand: `node -e "require('fs').appendFileSync('${affectedMarker}', process.argv.slice(2).join(' ') + '\\n')" {files}`
      }
    }
  };
}

// Installs a PATH shim where bare `git status --porcelain` (the exact
// invocation used by getStatusFiles) fails, while every other git command
// (including the -z form used by computeChangedFiles) delegates to real git.
function installStatusPorcelainShim() {
  const realGit = execSync('command -v git', { encoding: 'utf8' }).trim();
  const shimDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-tf-gitshim-'));
  const shimPath = path.join(shimDir, 'git');
  fs.writeFileSync(shimPath, '#!/bin/sh\n' +
    'has_status=0; has_porcelain=0; has_z=0\n' +
    'for a in "$@"; do\n' +
    '  [ "$a" = "status" ] && has_status=1\n' +
    '  [ "$a" = "--porcelain" ] && has_porcelain=1\n' +
    '  [ "$a" = "-z" ] && has_z=1\n' +
    'done\n' +
    'if [ $has_status = 1 ] && [ $has_porcelain = 1 ] && [ $has_z = 0 ]; then\n' +
    '  echo "simulated git status failure" >&2; exit 1\n' +
    'fi\n' +
    `exec ${JSON.stringify(realGit)} "$@"\n`, 'utf8');
  fs.chmodSync(shimPath, 0o755);
  const prevPath = process.env.PATH || '';
  process.env.PATH = `${shimDir}${path.delimiter}${prevPath}`;
  return () => {
    process.env.PATH = prevPath;
    fs.rmSync(shimDir, { recursive: true, force: true });
  };
}

// PR238-T1: a git failure in Step 4 working-tree discovery must fail closed
// to the full suite with selector-error, never to an affected run.
test('PR238-T1: Step 4 git status failure runs the full suite with selector-error', () => {
  const repoRoot = setupAffectedRepo();
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-tf-t1-'));
  const restore = installStatusPorcelainShim();
  try {
    fs.writeFileSync(path.join(repoRoot, 'src', 'alpha.cjs'), 'module.exports = { alpha: () => 2 };\n', 'utf8');
    const { markers, config } = affectedGateConfig(scratch);
    const res = sdwRun.runVerificationGates(repoRoot, config, { runAllTests: true });
    assert.strictEqual(res.passed, true);
    const tg = res.gates.test;
    assert.strictEqual(tg.status, 'passed');
    assert.strictEqual(tg.scope, 'affected');
    assert.strictEqual(tg.fallbackReason, 'selector-error', `git failure must widen with selector-error, got: ${tg.fallbackReason}`);
    assert.ok(fs.existsSync(markers.fullMarker), 'git failure must run the full testCommand');
    assert.ok(!fs.existsSync(markers.affectedMarker), 'git failure must not run the affected command');
  } finally {
    restore();
    fs.rmSync(repoRoot, { recursive: true, force: true });
    fs.rmSync(scratch, { recursive: true, force: true });
  }
});

function setupShipRepo() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-tf-ship-'));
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

// Executor whose FIRST `git status --porcelain` call (the beforeSet baseline
// capture) throws, while later status reads succeed and report the fix delta.
function beforeSetFailingExecutor(executed, fixMarker, extraStubs) {
  let statusCalls = 0;
  return (cmd) => {
    executed.push(cmd);
    if (cmd.includes('git status --porcelain')) {
      statusCalls += 1;
      if (statusCalls === 1) throw new Error('forced beforeSet status failure');
      return fixMarker.applied ? ' M src/alpha.cjs\0' : '';
    }
    if (extraStubs) {
      const extra = extraStubs(cmd);
      if (extra !== undefined) return extra;
    }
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
}

// PR238-T3: a beforeSet capture failure on the failing-checks review-fix
// path must fail closed to the full suite with selector-error.
test('PR238-T3: ship-pr check-fix beforeSet failure runs the full suite with selector-error', async () => {
  const tmpDir = setupShipRepo();
  const executed = [];
  const fixMarker = { applied: false };
  try {
    const report = await sdwShipPr.runShipPr({
      projectRoot: tmpDir,
      config: shipConfig(),
      head: 'develop',
      base: 'master',
      maxIterations: 1,
      pollIntervalMs: 0,
      reviewFixCommand: 'node fix_script.cjs'
    }, beforeSetFailingExecutor(executed, fixMarker));
    assert.ok(!executed.some(c => c.includes('affected_check.cjs')),
      `beforeSet failure must not run the affected command, got: ${JSON.stringify(executed)}`);
    assert.ok(executed.some(c => c === 'npm test'),
      `beforeSet failure must run the full testCommand, got: ${JSON.stringify(executed)}`);
    const manifest = report.reviewConvergence && report.reviewConvergence.testSelection;
    assert.ok(manifest, 'review-fix verification must record a selection manifest');
    assert.strictEqual(manifest.fallbackReason, 'selector-error');
    assert.strictEqual(manifest.command, 'npm test');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// PR238-T4: a beforeSet capture failure on the active-thread review-fix
// path must fail closed to the full suite with selector-error.
test('PR238-T4: ship-pr thread-fix beforeSet failure runs the full suite with selector-error', async () => {
  const tmpDir = setupShipRepo();
  const executed = [];
  const fixMarker = { applied: false };
  const threadNodes = [{
    id: 'PRRT_1',
    isResolved: false,
    path: 'src/alpha.cjs',
    line: 1,
    comments: { nodes: [{ id: 'c1', databaseId: 1, body: 'please fix', author: { login: 'reviewer' }, createdAt: '2026-01-01T00:00:00Z' }] }
  }];
  const graphqlStub = (cmd) => {
    if (!cmd.includes('gh api graphql')) return undefined;
    const m = cmd.match(/--input\s+"([^"]+)"/);
    let payload = {};
    try {
      payload = m ? JSON.parse(fs.readFileSync(m[1], 'utf8')) : {};
    } catch (e) { payload = {}; }
    if (String(payload.query || '').includes('resolveReviewThread(input:')) {
      return JSON.stringify({ data: { resolveReviewThread: { thread: { isResolved: true } } } });
    }
    return JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes: threadNodes } } } } });
  };
  const executor = beforeSetFailingExecutor(executed, fixMarker, (cmd) => {
    const gql = graphqlStub(cmd);
    if (gql !== undefined) return gql;
    if (cmd.includes('pr checks')) return JSON.stringify([{ name: 'ci/test', state: 'success', bucket: 'pass' }]);
    return undefined;
  });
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
      `beforeSet failure must not run the affected command, got: ${JSON.stringify(executed)}`);
    assert.ok(executed.some(c => c === 'npm test'),
      `beforeSet failure must run the full testCommand, got: ${JSON.stringify(executed)}`);
    const manifest = report.reviewConvergence && report.reviewConvergence.testSelection;
    assert.ok(manifest, 'review-fix verification must record a selection manifest');
    assert.strictEqual(manifest.fallbackReason, 'selector-error');
    assert.strictEqual(manifest.command, 'npm test');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
