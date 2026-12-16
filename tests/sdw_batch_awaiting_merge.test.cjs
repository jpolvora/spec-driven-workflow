'use strict';

// Spec 00095 AC1-AC8: sdw-batch shall await pull-request convergence and
// merge before starting the next queued spec. An item is not done because
// its run exited 0; with automation.autoMerge enabled it is done when its
// pull request landed. The batch records awaiting_merge, pauses, and on
// resume reconciles the observed pull-request state before advancing.
// With autoMerge disabled it advances on run completion, recording the
// open pull request (AC5); Step 8 records the merge outcome in run state
// (AC6); summary/status show awaiting_merge items (AC7).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const queue = require('../skills/sdw-batch/scripts/batch_queue.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const CLI = path.join(__dirname, '..', 'skills', 'sdw-batch', 'scripts', 'sdw_batch.cjs');

// Spec 027: Step 5 delegates scoring to a judge; wire the deterministic stub
// so the AC6 sdw-run integration test runs unattended past Step 4.
require('./fixtures/judge_env.cjs').installJudgeEnv();
const JUDGE_STUB = path.resolve(__dirname, 'fixtures', 'judge_stub.cjs');
function judgeScoring(mode = 'all') {
  return { judgeCommand: `node "${JUDGE_STUB}" {promptFile} {verdictFile} ${mode}` };
}

function writeSpec(root, name, slug) {
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const file = path.join(specsDir, name);
  fs.writeFileSync(file, `---\nslug: ${slug}\ntitle: "${slug}"\n---\n# ${slug}\n\nFixture specification.\n\n## Implementation Plan\n\n## Acceptance Criteria\n\n- AC1: The system shall exist.\n`, 'utf8');
  return file;
}

function writeConfig(root, { autoMerge = true, branching } = {}) {
  fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    automation: { autoShip: autoMerge, autoMerge },
    branching: branching || {
      workBranch: 'develop',
      integrationBranch: 'develop',
      syncWorkBranchAfterMerge: true,
      featurePrefix: 'feature/'
    },
    scmProvider: 'github'
  }, null, 2), 'utf8');
}

function setupProject(options) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-await-'));
  const alpha = writeSpec(root, '00001-alpha.md', '00001-alpha');
  const beta = writeSpec(root, '00002-beta.md', '00002-beta');
  writeConfig(root, options);
  return { root, specs: [alpha, beta] };
}

function openPr(number = 122, extra = {}) {
  return {
    number,
    url: `https://example.invalid/pull/${number}`,
    state: 'OPEN',
    merged: false,
    head: 'feature/00001-alpha',
    base: 'develop',
    ...extra
  };
}

function mergedPr(number = 122, extra = {}) {
  return {
    number,
    url: `https://example.invalid/pull/${number}`,
    state: 'MERGED',
    merged: true,
    head: 'feature/00001-alpha',
    base: 'develop',
    ...extra
  };
}

function mergeRefused(extra = {}) {
  return {
    requested: true,
    attempted: true,
    ok: false,
    reason: 'merge refused: checks pending',
    error: 'merge refused: checks pending',
    ...extra
  };
}

function writeRunState(root, runId, extra = {}) {
  const stateDir = path.join(root, '.sdw', 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  const state = {
    runId,
    status: 'completed',
    specSlug: 'fixture',
    deliveryCommit: null,
    branch: 'feature/00001-alpha',
    shipStatus: 'delivered',
    pullRequest: null,
    merge: null,
    branchingSync: null,
    reviewConvergence: null,
    ...extra
  };
  fs.writeFileSync(path.join(stateDir, `${runId}.state.json`), JSON.stringify(state, null, 2), 'utf8');
  return state;
}

function captureAll(fn) {
  const chunks = [];
  const originals = { log: console.log, warn: console.warn, error: console.error };
  console.log = (...args) => chunks.push(args.join(' '));
  console.warn = (...args) => chunks.push(args.join(' '));
  console.error = (...args) => chunks.push(args.join(' '));
  try {
    return { result: fn(), output: chunks.join('\n') };
  } finally {
    console.log = originals.log;
    console.warn = originals.warn;
    console.error = originals.error;
  }
}

// Resume observes the pull request through the production SCM query path:
// a stub `gh`/`az` CLI on PATH answers `pr view`/`repos pr show` from env
// vars, so the tests exercise the same command the CLI runs in production.
const GH_STUB = [
  '#!/usr/bin/env node',
  "'use strict';",
  'const args = process.argv.slice(2);',
  'if (process.env.SDW_STUB_GH_FAIL) process.exit(1);',
  "if (args[0] === 'pr' && args[1] === 'view') {",
  '  const numArg = args.find(a => /^\\d+$/.test(a));',
  "  const state = process.env.SDW_STUB_GH_STATE || 'OPEN';",
  '  const number = numArg ? Number(numArg) : 122;',
  "  console.log(JSON.stringify({ number, state, mergedAt: state === 'MERGED' ? '2026-12-12T00:00:00Z' : null, url: 'https://example.invalid/pull/' + number }));",
  '  process.exit(0);',
  '}',
  'process.exit(1);',
  ''
].join('\n');

const AZ_STUB = [
  '#!/usr/bin/env node',
  "'use strict';",
  'const args = process.argv.slice(2);',
  'if (process.env.SDW_STUB_AZ_FAIL) process.exit(1);',
  "if (args[0] === 'repos' && args[1] === 'pr' && args[2] === 'show') {",
  '  const idArg = args.find(a => /^\\d+$/.test(a));',
  "  const status = process.env.SDW_STUB_AZ_STATUS || 'completed';",
  '  const number = idArg ? Number(idArg) : 122;',
  "  console.log(JSON.stringify({ pullRequestId: number, status, url: 'https://example.invalid/pull/' + number }));",
  '  process.exit(0);',
  '}',
  'process.exit(1);',
  ''
].join('\n');

function withStubBin(root, files, env, fn) {
  const binDir = path.join(root, '.stub-bin');
  fs.mkdirSync(binDir, { recursive: true });
  for (const [name, script] of Object.entries(files)) {
    const file = path.join(binDir, name);
    fs.writeFileSync(file, script, { mode: 0o755 });
    fs.chmodSync(file, 0o755);
  }
  const previous = {};
  for (const key of Object.keys(env)) previous[key] = process.env[key];
  const previousPath = process.env.PATH;
  process.env.PATH = binDir + path.delimiter + (previousPath || '');
  for (const [key, value] of Object.entries(env)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    return fn();
  } finally {
    if (previousPath === undefined) delete process.env.PATH;
    else process.env.PATH = previousPath;
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

function withGhStub(root, { state = 'OPEN', fail = false } = {}, fn) {
  return withStubBin(root, { gh: GH_STUB }, {
    SDW_STUB_GH_STATE: state,
    SDW_STUB_GH_FAIL: fail ? '1' : undefined
  }, fn);
}

function itemPrNumber(item) {
  if (!item) return null;
  const value = item.prNumber ?? item.pullRequestNumber
    ?? (item.pullRequest && item.pullRequest.number)
    ?? (item.pr && item.pr.number);
  return value === null || value === undefined ? null : String(value);
}

function itemPrState(item) {
  if (!item) return null;
  const value = item.prState ?? item.pullRequestState ?? item.observedPrState
    ?? (item.pullRequest && item.pullRequest.state)
    ?? (item.pr && item.pr.state);
  return value === null || value === undefined ? null : String(value);
}

function itemShowsMerged(item) {
  if (!item) return false;
  if (itemPrState(item) === 'MERGED') return true;
  if (item.prMerged === true || item.merged === true) return true;
  if (item.pullRequest && item.pullRequest.merged === true) return true;
  return false;
}

function combinedText(output, manifest, item) {
  return [output || '', JSON.stringify(manifest || {}), JSON.stringify(item || {})].join('\n');
}

function awaitingManifest(root, specs, runId, { prNumber = 122, prState = 'OPEN' } = {}) {
  const config = queue.loadConfig(root);
  const manifest = queue.createManifest({ specs, options: { batchId: 'batch-pr-wait' }, config });
  const item = manifest.queue[0];
  item.status = 'awaiting_merge';
  item.runId = runId;
  item.deliveryCommit = 'commit-1';
  item.branch = 'feature/00001-alpha';
  item.pullRequest = { number: prNumber, state: prState, url: `https://example.invalid/pull/${prNumber}` };
  item.prNumber = prNumber;
  item.prState = prState;
  manifest.status = 'paused';
  queue.saveManifest(config, manifest);
  return { config, manifest };
}

function resumeAwaiting({ observed, stateExtra }) {
  const { root, specs } = setupProject({ autoMerge: true });
  const runId = 'run-pr-122';
  const { config, manifest } = awaitingManifest(root, specs, runId);
  writeRunState(root, runId, {
    deliveryCommit: 'commit-1',
    pullRequest: openPr(122),
    merge: mergeRefused(),
    branchingSync: {
      status: 'skipped',
      reason: 'pull request not observed as MERGED',
      workBranch: 'develop',
      integrationBranch: 'develop'
    },
    ...stateExtra
  });
  const calls = [];
  const { result, output } = withGhStub(root, { state: observed.state || 'OPEN' }, () => captureAll(() => queue.resumeBatch(manifest.batchId, {
    root,
    noSync: true,
    autoMerge: true,
    _invoke: (args) => {
      calls.push(args);
      writeRunState(root, args.runId, {
        deliveryCommit: 'commit-2',
        pullRequest: mergedPr(123, { head: 'feature/00002-beta' })
      });
      return 0;
    }
  })));
  const after = queue.loadManifest(config, manifest.batchId);
  return { root, config, after, calls, result, output, item: after.queue[0] };
}

test('AC1: autoMerge enabled and a completed run with an open pull request records awaiting_merge, pauses, and does not delegate the next spec', () => {
  const { root, specs } = setupProject({ autoMerge: true });
  try {
    const calls = [];
    const { result, output } = captureAll(() => queue.runBatch(specs, {
      root,
      noSync: true,
      autoMerge: true,
      _invoke: ({ runId, specPath }) => {
        calls.push({ runId, specPath });
        writeRunState(root, runId, {
          deliveryCommit: 'commit-1',
          pullRequest: openPr(122),
          merge: mergeRefused(),
          branchingSync: {
            status: 'skipped',
            reason: 'pull request not observed as MERGED',
            workBranch: 'develop',
            integrationBranch: 'develop'
          }
        });
        return 0;
      }
    }));

    assert.notEqual(result, 0, 'awaiting_merge must not report the batch as successfully completed');
    assert.equal(calls.length, 1, 'the next queued spec is not delegated while PR #122 is open');

    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.equal(manifest.status, 'paused', 'the batch manifest pauses on awaiting_merge');
    assert.equal(manifest.queue[0].status, 'awaiting_merge');
    assert.equal(manifest.queue[1].status, 'pending');
    assert.equal(itemPrNumber(manifest.queue[0]), '122', 'the awaiting item records the open pull request number');
    assert.ok(combinedText(output, manifest, manifest.queue[0]).includes('122'), 'the pause names PR #122');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC1: a pull request already observed MERGED at run completion does not pause the queue', () => {
  const { root, specs } = setupProject({ autoMerge: true });
  try {
    const calls = [];
    const { result } = captureAll(() => queue.runBatch(specs, {
      root,
      noSync: true,
      autoMerge: true,
      _invoke: ({ runId }) => {
        calls.push(runId);
        writeRunState(root, runId, {
          deliveryCommit: `commit-${calls.length}`,
          pullRequest: mergedPr(calls.length === 1 ? 122 : 123),
          merge: { requested: true, attempted: true, ok: true, reason: null },
          branchingSync: { status: 'synced', workBranch: 'develop', integrationBranch: 'develop' }
        });
        return 0;
      }
    }));

    assert.equal(result, 0);
    assert.equal(calls.length, 2, 'both specs are delegated when each pull request already landed');
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.deepEqual(manifest.queue.map(item => item.status), ['completed', 'completed']);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC2: resume reconciles an awaiting_merge item against the observed MERGED state and clears it without re-executing its run', () => {
  const { root, specs } = setupProject({ autoMerge: true });
  const runId = 'run-pr-122';
  const { config, manifest } = awaitingManifest(root, specs, runId);
  // Real ship-pr shape: the recorded pull request carries no state/merged,
  // so only the live stubbed `gh pr view` observation can clear the item.
  writeRunState(root, runId, {
    deliveryCommit: 'commit-1',
    pullRequest: { number: 122, url: 'https://example.invalid/pull/122', head: 'feature/00001-alpha', base: 'develop', reused: false, dryRun: false },
    merge: mergeRefused(),
    branchingSync: {
      status: 'skipped',
      reason: 'pull request not observed as MERGED',
      workBranch: 'develop',
      integrationBranch: 'develop'
    }
  });
  try {
    const calls = [];
    const { result } = withGhStub(root, { state: 'MERGED' }, () => captureAll(() => queue.resumeBatch(manifest.batchId, {
      root,
      noSync: true,
      autoMerge: true,
      _invoke: (args) => {
        calls.push(args);
        writeRunState(root, args.runId, {
          deliveryCommit: 'commit-2',
          pullRequest: mergedPr(123, { head: 'feature/00002-beta' })
        });
        return 0;
      }
    })));

    assert.equal(result, 0, 'the queue advances and completes after the merge is observed');
    assert.equal(calls.length, 1, 'only the next spec is delegated; the merged item is not re-executed');
    assert.notEqual(calls[0].runId, runId, 'the cleared item run is never delegated again');

    const after = queue.loadManifest(config, manifest.batchId);
    assert.equal(after.queue[0].status, 'completed', `the merged item is cleared, got status ${after.queue[0].status}`);
    assert.equal(itemPrState(after.queue[0]), 'MERGED', 'the live observed state is recorded on the item');
    assert.equal(after.queue[0].runId, runId);
    assert.equal(after.queue[0].deliveryCommit, 'commit-1');
    assert.ok(itemShowsMerged(after.queue[0]), 'the cleared item records the observed MERGED state');
    assert.equal(after.queue[1].status, 'completed');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC2: the single synchronous observePullRequest seam overrides the SCM query', () => {
  const { root, specs } = setupProject({ autoMerge: true });
  const runId = 'run-pr-122';
  const { config, manifest } = awaitingManifest(root, specs, runId);
  writeRunState(root, runId, {
    deliveryCommit: 'commit-1',
    pullRequest: openPr(122),
    merge: mergeRefused()
  });
  try {
    const calls = [];
    // The stubbed SCM CLI fails, so only the seam can clear the item.
    const { result } = withGhStub(root, { fail: true }, () => captureAll(() => queue.resumeBatch(manifest.batchId, {
      root,
      noSync: true,
      autoMerge: true,
      observePullRequest: () => ({ number: 122, state: 'MERGED', merged: true }),
      _invoke: (args) => {
        calls.push(args);
        writeRunState(root, args.runId, {
          deliveryCommit: 'commit-2',
          pullRequest: mergedPr(123, { head: 'feature/00002-beta' })
        });
        return 0;
      }
    })));
    assert.equal(result, 0);
    assert.equal(calls.length, 1, 'only the next spec is delegated');
    const after = queue.loadManifest(config, manifest.batchId);
    assert.equal(after.queue[0].status, 'completed');
    assert.equal(itemPrState(after.queue[0]), 'MERGED');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC2: async observer results and legacy observer aliases are ignored in favour of the SCM query', () => {
  const { root, specs } = setupProject({ autoMerge: true });
  const runId = 'run-pr-122';
  const { config, manifest } = awaitingManifest(root, specs, runId);
  writeRunState(root, runId, {
    deliveryCommit: 'commit-1',
    pullRequest: openPr(122),
    merge: mergeRefused()
  });
  try {
    const calls = [];
    const open = () => ({ number: 122, state: 'OPEN', merged: false });
    const { result } = withGhStub(root, { state: 'MERGED' }, () => captureAll(() => queue.resumeBatch(manifest.batchId, {
      root,
      noSync: true,
      autoMerge: true,
      observePullRequest: async () => open(),
      _observePullRequest: open,
      _isPullRequestMerged: () => false,
      _scmProvider: { isPullRequestMerged: async () => false },
      _invoke: (args) => {
        calls.push(args);
        writeRunState(root, args.runId, {
          deliveryCommit: 'commit-2',
          pullRequest: mergedPr(123, { head: 'feature/00002-beta' })
        });
        return 0;
      }
    })));
    assert.equal(result, 0, 'the live SCM observation (MERGED) wins over async/alias results');
    assert.equal(calls.length, 1, 'only the next spec is delegated');
    const after = queue.loadManifest(config, manifest.batchId);
    assert.equal(after.queue[0].status, 'completed');
    assert.equal(itemPrState(after.queue[0]), 'MERGED');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC2: readScmPullRequestState maps an Azure DevOps completed PR to MERGED', () => {
  const { root } = setupProject({ autoMerge: true });
  try {
    const config = { ...queue.loadConfig(root), scmProvider: 'ado' };
    const observed = withStubBin(root, { az: AZ_STUB }, { SDW_STUB_AZ_STATUS: 'completed' },
      () => queue.readScmPullRequestState(config, 122));
    assert.equal(observed.state, 'MERGED');
    assert.equal(observed.merged, true);
    assert.equal(observed.number, 122);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC3: after a merge the next spec is delegated from the synchronized work-branch tip containing the merged queue item', () => {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-ac3-'));
  const root = path.join(parent, 'repo');
  const origin = path.join(parent, 'origin.git');
  fs.mkdirSync(root, { recursive: true });
  const git = (...args) => {
    const run = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
    if (run.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${run.stderr}`);
    return String(run.stdout || '').trim();
  };
  try {
    git('init', '-q');
    git('config', 'user.email', 'batch-test@example.invalid');
    git('config', 'user.name', 'Batch Test');
    git('config', 'commit.gpgsign', 'false');
    // Test artifacts under the repo root are not a dirty tree for the sync.
    fs.writeFileSync(path.join(root, '.gitignore'), '.stub-bin/\n.sdw/state/\n', 'utf8');
    fs.writeFileSync(path.join(root, 'base.txt'), 'base\n', 'utf8');
    git('add', '-A');
    git('commit', '-q', '-m', 'base');
    git('branch', '-M', 'main');

    writeSpec(root, '00001-alpha.md', '00001-alpha');
    writeSpec(root, '00002-beta.md', '00002-beta');
    writeConfig(root, {
      autoMerge: true,
      branching: {
        workBranch: 'develop',
        integrationBranch: 'main',
        syncWorkBranchAfterMerge: true,
        featurePrefix: 'feature/'
      }
    });
    git('add', '-A');
    git('commit', '-q', '-m', 'fixture specs');
    git('branch', 'develop');
    git('init', '-q', '--bare', origin);
    git('remote', 'add', 'origin', origin);
    git('push', '-q', 'origin', 'main', 'develop');

    fs.writeFileSync(path.join(root, 'merged.txt'), 'merged queue item\n', 'utf8');
    git('add', '-A');
    git('commit', '-q', '-m', 'merged queue item');
    git('push', '-q', 'origin', 'main');
    const mergedSha = git('rev-parse', 'main');
    // Local develop stays at the fixture commit: it does not yet contain
    // the merged queue item until the batch syncs it before delegating.

    const specs = [
      path.join(root, '.sdw', 'specs', '00001-alpha.md'),
      path.join(root, '.sdw', 'specs', '00002-beta.md')
    ];
    const runId = 'run-pr-122';
    const { config, manifest } = awaitingManifest(root, specs, runId);
    writeRunState(root, runId, {
      deliveryCommit: 'commit-1',
      pullRequest: mergedPr(122, { base: 'main' }),
      merge: { requested: true, attempted: true, ok: true, reason: null },
      branchingSync: {
        status: 'skipped',
        reason: 'pull request not observed as MERGED',
        workBranch: 'develop',
        integrationBranch: 'main'
      }
    });

    const calls = [];
    let captured = null;
    const { result } = withGhStub(root, { state: 'MERGED' }, () => captureAll(() => queue.resumeBatch(manifest.batchId, {
      root,
      noSync: true,
      autoMerge: true,
      _invoke: (args) => {
        calls.push(args);
        const ancestor = spawnSync('git', ['merge-base', '--is-ancestor', mergedSha, 'develop'], { cwd: root, encoding: 'utf8' });
        captured = {
          specPath: args.specPath,
          developTip: git('rev-parse', 'develop'),
          developContainsMerged: ancestor.status === 0
        };
        writeRunState(root, args.runId, {
          deliveryCommit: 'commit-2',
          pullRequest: mergedPr(123, { head: 'feature/00002-beta', base: 'main' })
        });
        return 0;
      }
    })));

    assert.equal(result, 0);
    assert.equal(calls.length, 1, 'the merged item is cleared without re-execution and only the next spec runs');
    assert.ok(captured, 'the next spec was delegated');
    assert.ok(captured.specPath.includes('00002-beta'), 'the delegated spec is the next queued item');

    const after = queue.loadManifest(config, manifest.batchId);
    assert.equal(after.queue[0].status, 'completed');
    assert.equal(after.queue[1].status, 'completed');
    assert.ok(
      captured.developContainsMerged && captured.developTip === mergedSha,
      `next feature branch must start from the synchronized develop tip ${mergedSha} containing the merged item; `
      + `develop at delegation was ${captured.developTip}, containsMerged=${captured.developContainsMerged}`
    );
  } finally {
    fs.rmSync(parent, { recursive: true, force: true });
  }
});

test('AC3: syncWorkBranchAfterMerge refuses a dirty tree without switching branches or moving the work branch', () => {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-ac3-dirty-'));
  const root = path.join(parent, 'repo');
  fs.mkdirSync(root, { recursive: true });
  const git = (...args) => {
    const run = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
    if (run.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${run.stderr}`);
    return String(run.stdout || '').trim();
  };
  try {
    git('init', '-q');
    git('config', 'user.email', 'batch-test@example.invalid');
    git('config', 'user.name', 'Batch Test');
    git('config', 'commit.gpgsign', 'false');
    fs.writeFileSync(path.join(root, 'base.txt'), 'base\n', 'utf8');
    git('add', '-A');
    git('commit', '-q', '-m', 'base');
    git('branch', '-M', 'main');
    git('branch', 'develop');
    git('checkout', '-q', '-b', 'feature/x');
    // Advance main so develop could fast-forward to it.
    git('checkout', '-q', 'main');
    fs.writeFileSync(path.join(root, 'merged.txt'), 'merged queue item\n', 'utf8');
    git('add', '-A');
    git('commit', '-q', '-m', 'merged queue item');
    const mainSha = git('rev-parse', 'main');
    const developBefore = git('rev-parse', 'develop');
    git('checkout', '-q', 'feature/x');
    // Unowned unstaged edit to a file identical on both lanes: switching
    // to develop would carry it onto the work branch.
    fs.writeFileSync(path.join(root, 'base.txt'), 'dirty edit\n', 'utf8');

    const config = {
      root,
      branching: { workBranch: 'develop', integrationBranch: 'main', syncWorkBranchAfterMerge: true }
    };
    const sync = queue.syncWorkBranchAfterMerge(config, {
      item: { pullRequest: { number: 122, base: 'main' } },
      state: { pullRequest: { number: 122, base: 'main' } },
      options: {}
    });

    assert.equal(sync.status, 'failed', 'a dirty tree blocks the sync');
    assert.match(sync.reason, /dirty/, 'the refusal names the dirty tree');
    assert.equal(git('branch', '--show-current'), 'feature/x', 'the checked-out branch is unchanged');
    assert.equal(git('rev-parse', 'develop'), developBefore, 'the work branch did not move');
    assert.notEqual(git('rev-parse', 'develop'), mainSha);
    assert.equal(fs.readFileSync(path.join(root, 'base.txt'), 'utf8'), 'dirty edit\n', 'the unowned edit stays put');
  } finally {
    fs.rmSync(parent, { recursive: true, force: true });
  }
});

test('AC3: syncWorkBranchAfterMerge refreshes origin/<integration> instead of trusting a stale remote-tracking ref', () => {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-ac3-stale-'));
  const root = path.join(parent, 'repo');
  const bare = path.join(parent, 'origin.git');
  fs.mkdirSync(root, { recursive: true });
  const git = (cwd, ...args) => {
    const run = spawnSync('git', args, { cwd, encoding: 'utf8' });
    if (run.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${run.stderr}`);
    return String(run.stdout || '').trim();
  };
  try {
    git(root, 'init', '-q');
    git(root, 'config', 'user.email', 'batch-test@example.invalid');
    git(root, 'config', 'user.name', 'Batch Test');
    git(root, 'config', 'commit.gpgsign', 'false');
    fs.writeFileSync(path.join(root, 'base.txt'), 'base\n', 'utf8');
    git(root, 'add', '-A');
    git(root, 'commit', '-q', '-m', 'base');
    const baseSha = git(root, 'rev-parse', 'HEAD');
    git(root, 'branch', '-M', 'develop');
    git(root, 'clone', '-q', '--bare', root, bare);
    git(root, 'remote', 'add', 'origin', bare);
    git(root, 'fetch', '-q', 'origin', '+refs/heads/develop:refs/remotes/origin/develop');
    // Advance origin/develop past the local work branch, then rewind the
    // remote-tracking ref to the stale base sha.
    fs.writeFileSync(path.join(root, 'merged.txt'), 'merged queue item\n', 'utf8');
    git(root, 'add', '-A');
    git(root, 'commit', '-q', '-m', 'merged queue item');
    const mergedSha = git(root, 'rev-parse', 'HEAD');
    git(root, 'push', '-q', 'origin', 'develop');
    git(root, 'update-ref', 'refs/remotes/origin/develop', baseSha);
    git(root, 'update-ref', 'refs/heads/develop', baseSha);
    git(root, 'reset', '--hard', '-q', baseSha);
    git(root, 'checkout', '-q', '-b', 'feature/x', baseSha);

    const config = {
      root,
      branching: { workBranch: 'develop', integrationBranch: 'develop', syncWorkBranchAfterMerge: true }
    };
    const sync = queue.syncWorkBranchAfterMerge(config, {
      item: { pullRequest: { number: 125, base: 'develop' } },
      state: { pullRequest: { number: 125, base: 'develop' } },
      options: {}
    });

    assert.equal(sync.status, 'synced', `sync must fast-forward past the stale ref: ${JSON.stringify(sync)}`);
    assert.equal(sync.sha, mergedSha, 'synced sha is the freshly fetched integration tip');
    assert.equal(git(root, 'rev-parse', 'develop'), mergedSha, 'work branch moved to the fetched tip');
    assert.equal(git(root, 'rev-parse', 'origin/develop'), mergedSha, 'remote-tracking ref was refreshed by the fetch');
  } finally {
    fs.rmSync(parent, { recursive: true, force: true });
  }
});

test('AC4: failing required checks keep the item awaiting_merge naming the pull request and the blocking reason', () => {
  const reason = 'failing required checks: test';
  const { root, after, calls, result, output, item } = resumeAwaiting({
    observed: {
      number: 122, state: 'OPEN', merged: false,
      failingChecks: ['test'], activeThreads: 0,
      blockingReason: reason, reason
    },
    stateExtra: {
      reviewConvergence: { converged: false, failingChecks: ['test'], activeThreads: 0 },
      merge: mergeRefused({ reason, error: 'merge refused: required checks failing' })
    }
  });
  try {
    assert.notEqual(result, 0, 'the batch must not report success while checks fail');
    assert.equal(calls.length, 0, 'no spec is delegated while PR #122 has failing checks');
    assert.equal(item.status, 'awaiting_merge');
    assert.equal(after.queue[1].status, 'pending', 'the queue does not advance silently');
    assert.ok(['paused', 'halted'].includes(after.status), `manifest pauses or halts, got ${after.status}`);
    const text = combinedText(output, after, item);
    assert.ok(text.includes('122'), 'the blocking report names PR #122');
    assert.match(text, /check/i, 'the blocking report names the failing checks');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC4: unresolved blocking review threads keep the item awaiting_merge naming the pull request and the blocking reason', () => {
  const reason = 'unresolved blocking review threads: 3';
  const { root, after, calls, result, output, item } = resumeAwaiting({
    observed: {
      number: 122, state: 'OPEN', merged: false,
      failingChecks: [], activeThreads: 3, unresolvedThreads: 3,
      blockingReason: reason, reason
    },
    stateExtra: {
      reviewConvergence: { converged: false, failingChecks: [], activeThreads: 3 },
      merge: mergeRefused({ reason, error: 'merge refused: unresolved review threads' })
    }
  });
  try {
    assert.notEqual(result, 0);
    assert.equal(calls.length, 0, 'no spec is delegated while blocking threads remain');
    assert.equal(item.status, 'awaiting_merge');
    assert.equal(after.queue[1].status, 'pending');
    assert.ok(['paused', 'halted'].includes(after.status), `manifest pauses or halts, got ${after.status}`);
    const text = combinedText(output, after, item);
    assert.ok(text.includes('122'), 'the blocking report names PR #122');
    assert.match(text, /thread|review/i, 'the blocking report names the unresolved review threads');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC4: a refused merge keeps the item awaiting_merge naming the pull request and the blocking reason', () => {
  const reason = 'merge refused by branch protection: required approval missing';
  const { root, after, calls, result, output, item } = resumeAwaiting({
    observed: {
      number: 122, state: 'OPEN', merged: false,
      blockingReason: reason, reason,
      merge: { requested: true, attempted: true, ok: false, error: reason }
    },
    stateExtra: {
      merge: mergeRefused({ reason, error: reason }),
      reviewConvergence: { converged: true, failingChecks: [], activeThreads: 0 }
    }
  });
  try {
    assert.notEqual(result, 0);
    assert.equal(calls.length, 0, 'no spec is delegated after a refused merge');
    assert.equal(item.status, 'awaiting_merge');
    assert.equal(after.queue[1].status, 'pending');
    assert.ok(['paused', 'halted'].includes(after.status), `manifest pauses or halts, got ${after.status}`);
    const text = combinedText(output, after, item);
    assert.ok(text.includes('122'), 'the blocking report names PR #122');
    assert.match(text, /refused|branch protection|approval/i, 'the blocking report names the refused merge');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC4/AC2: an unrecognized observed pull-request state is rejected descriptively and never treated as merged', () => {
  const { root, after, calls, result, output, item } = resumeAwaiting({
    observed: { number: 122, state: 'SOME_FUTURE_STATE', merged: false },
    stateExtra: {
      pullRequest: openPr(122, { state: 'SOME_FUTURE_STATE' }),
      reviewConvergence: { converged: false, failingChecks: [], activeThreads: 0 }
    }
  });
  try {
    assert.notEqual(result, 0);
    assert.equal(calls.length, 0, 'an unrecognized state must not delegate the next spec');
    assert.equal(item.status, 'awaiting_merge');
    assert.equal(after.queue[1].status, 'pending');
    const text = combinedText(output, after, item);
    assert.ok(text.includes('122'), 'the rejection names PR #122');
    assert.ok(
      text.includes('SOME_FUTURE_STATE') || /unknown|unrecognized|unexpected|unrecognised/i.test(text),
      'the rejection describes the unrecognized observed state'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// AC5: with automation.autoMerge disabled the batch advances on run
// completion as today, recording the open pull request number and state.
// ---------------------------------------------------------------------------

test('AC5: autoMerge disabled in config advances on run completion with an open pull request, recording its number and state', () => {
  const { root, specs } = setupProject({ autoMerge: false });
  try {
    const calls = [];
    const { result } = captureAll(() => queue.runBatch(specs, {
      root,
      noSync: true,
      // Deliberately no options.autoMerge: the disabled config decides.
      _invoke: ({ runId }) => {
        calls.push(runId);
        writeRunState(root, runId, {
          deliveryCommit: `commit-${calls.length}`,
          pullRequest: openPr(calls.length === 1 ? 122 : 123, calls.length === 1 ? {} : { head: 'feature/00002-beta' })
        });
        return 0;
      }
    }));

    assert.equal(result, 0, 'with autoMerge disabled the queue completes on run completion');
    assert.equal(calls.length, 2, 'the next spec is delegated without waiting for the open pull request');
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.equal(manifest.status, 'completed');
    assert.deepEqual(manifest.queue.map(item => item.status), ['completed', 'completed']);
    assert.equal(itemPrNumber(manifest.queue[0]), '122', 'the advanced item records the open pull request number');
    assert.equal(itemPrState(manifest.queue[0]), 'OPEN', 'the advanced item records the open pull request state');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC5: autoMerge disabled by option (--no-auto-merge) overrides an enabled config and advances, recording the open pull request', () => {
  const { root, specs } = setupProject({ autoMerge: true });
  try {
    const calls = [];
    const { result } = captureAll(() => queue.runBatch(specs, {
      root,
      noSync: true,
      autoMerge: false,
      _invoke: ({ runId }) => {
        calls.push(runId);
        writeRunState(root, runId, {
          deliveryCommit: `commit-${calls.length}`,
          pullRequest: openPr(calls.length === 1 ? 122 : 123, calls.length === 1 ? {} : { head: 'feature/00002-beta' })
        });
        return 0;
      }
    }));

    assert.equal(result, 0);
    assert.equal(calls.length, 2, 'no awaiting_merge pause when auto-merge is disabled by option');
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.equal(manifest.queue[0].status, 'completed');
    assert.equal(itemPrNumber(manifest.queue[0]), '122');
    assert.equal(itemPrState(manifest.queue[0]), 'OPEN');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC5: resume with autoMerge disabled clears an awaiting_merge item on its recorded open pull request and advances', () => {
  const { root, specs } = setupProject({ autoMerge: false });
  const runId = 'run-pr-122';
  const { config, manifest } = awaitingManifest(root, specs, runId);
  writeRunState(root, runId, {
    deliveryCommit: 'commit-1',
    pullRequest: openPr(122),
    merge: mergeRefused()
  });
  try {
    const calls = [];
    const { result } = withGhStub(root, { fail: true }, () => captureAll(() => queue.resumeBatch(manifest.batchId, {
      root,
      noSync: true,
      autoMerge: false,
      _invoke: (args) => {
        calls.push(args);
        writeRunState(root, args.runId, {
          deliveryCommit: 'commit-2',
          pullRequest: openPr(123, { head: 'feature/00002-beta' })
        });
        return 0;
      }
    })));

    assert.equal(result, 0, 'a disabled autoMerge resume advances instead of waiting for the merge');
    assert.equal(calls.length, 1, 'only the next spec is delegated; the delivered item is not re-executed');
    assert.notEqual(calls[0].runId, runId);
    const after = queue.loadManifest(config, manifest.batchId);
    assert.equal(after.queue[0].status, 'completed');
    assert.equal(itemPrNumber(after.queue[0]), '122', 'the open pull request number stays recorded');
    assert.equal(itemPrState(after.queue[0]), 'OPEN', 'the open pull request state stays recorded');
    assert.equal(after.queue[1].status, 'completed');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC5: autoMerge disabled with the real sdw-ship-pr pull request shape observes and records the live pull request state', () => {
  const { root, specs } = setupProject({ autoMerge: false });
  try {
    const calls = [];
    // sdw-ship-pr records {number,url,head,base,reused,dryRun} with no
    // state/merged, so only the live stubbed `gh pr view` observation
    // (MERGED here, while the recorded merge outcome is absent and the
    // OPEN fallback would otherwise apply) can record the state.
    const { result } = withGhStub(root, { state: 'MERGED' }, () => captureAll(() => queue.runBatch(specs, {
      root,
      noSync: true,
      autoMerge: false,
      _invoke: ({ runId }) => {
        calls.push(runId);
        const number = calls.length === 1 ? 122 : 123;
        writeRunState(root, runId, {
          deliveryCommit: `commit-${calls.length}`,
          pullRequest: {
            number,
            url: `https://example.invalid/pull/${number}`,
            head: calls.length === 1 ? 'feature/00001-alpha' : 'feature/00002-beta',
            base: 'develop',
            reused: false,
            dryRun: false
          }
        });
        return 0;
      }
    })));

    assert.equal(result, 0, 'with autoMerge disabled the queue completes on run completion');
    assert.equal(calls.length, 2, 'the next spec is delegated without waiting for the pull request');
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.deepEqual(manifest.queue.map(item => item.status), ['completed', 'completed']);
    assert.equal(itemPrNumber(manifest.queue[0]), '122', 'the advanced item records the pull request number');
    assert.equal(itemPrState(manifest.queue[0]), 'MERGED', 'the advanced item records the live observed pull request state');
    assert.equal(manifest.queue[0].prMerged, true, 'the advanced item records the merged flag');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// AC6: Step 8 records the merge attempt outcome (requested, attempted,
// ok, reason) and the observed merged state in run state, and batch
// reconciliation reads those recorded facts.
// ---------------------------------------------------------------------------

test('AC6: sdw-run Step 8 records the ship-pr merge outcome and convergence facts in run state', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-ac6-'));
  const priorArgvFile = process.env.SDW_FAKE_SHIP_ARGV;
  try {
    const specDir = path.join(root, '.sdw', 'specs');
    const stateDir = path.join(root, '.sdw', 'state');
    fs.mkdirSync(specDir, { recursive: true });
    fs.mkdirSync(stateDir, { recursive: true });
    const slug = 'merge-recording';
    fs.writeFileSync(path.join(specDir, `${slug}.md`), [
      '---',
      `slug: ${slug}`,
      `title: ${slug}`,
      '---',
      `# ${slug}`,
      '',
      'Fixture specification.',
      '',
      '## Implementation Plan',
      '',
      '## Acceptance Criteria',
      '',
      '- AC1: The system shall record the merge outcome.',
      ''
    ].join('\n'), 'utf8');
    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
      automation: { autoShip: true, autoMerge: true },
      scmProvider: 'none'
    }, null, 2), 'utf8');

    // Fake skills root: every real skill is linked through, except
    // sdw-ship-pr, which is replaced by a stub reporting a refused merge
    // for open PR #122 (the real ship-pr report shape: no PR state field).
    const realSkillsRoot = path.join(__dirname, '..', 'skills');
    const fakeRoot = path.join(root, 'fake-skills');
    fs.mkdirSync(fakeRoot, { recursive: true });
    for (const entry of fs.readdirSync(realSkillsRoot)) {
      if (!entry.startsWith('sdw-')) continue;
      const realEntry = path.join(realSkillsRoot, entry);
      if (!fs.statSync(realEntry).isDirectory()) continue;
      if (entry === 'sdw-ship-pr') continue;
      fs.symlinkSync(realEntry, path.join(fakeRoot, entry), 'dir');
    }
    const fakeShipDir = path.join(fakeRoot, 'sdw-ship-pr', 'scripts');
    fs.mkdirSync(fakeShipDir, { recursive: true });
    fs.writeFileSync(path.join(fakeRoot, 'sdw-ship-pr', 'SKILL.md'), '# sdw-ship-pr (fake)\n', 'utf8');
    const argvFile = path.join(root, 'ship-argv.json');
    process.env.SDW_FAKE_SHIP_ARGV = argvFile;
    fs.writeFileSync(path.join(fakeShipDir, 'sdw_ship_pr.cjs'), [
      "'use strict';",
      "const fs = require('fs');",
      "if (process.env.SDW_FAKE_SHIP_ARGV) { try { fs.writeFileSync(process.env.SDW_FAKE_SHIP_ARGV, JSON.stringify(process.argv)); } catch (e) {} }",
      'const report = {',
      '  success: true,',
      "  shipStatus: 'delivered',",
      '  blocking: false,',
      '  pushed: false,',
      "  pullRequest: { number: 122, url: 'https://example.invalid/pull/122', head: 'feature/merge-recording', base: 'develop', reused: false, dryRun: false },",
      "  merge: { requested: true, attempted: true, ok: false, reason: 'merge refused: checks pending', error: 'merge refused: checks pending' },",
      "  branchingSync: { status: 'skipped', reason: 'pull request not observed as MERGED', workBranch: 'develop', integrationBranch: 'develop' },",
      "  reviewConvergence: { enabled: true, converged: false, rounds: 1, resolvedThreads: 0, activeThreads: 0, pendingThreads: [], failingChecks: ['test'], issuesFixed: [] }",
      '};',
      'console.log(JSON.stringify(report));',
      ''
    ].join('\n'), 'utf8');

    const runId = `run-${Date.now()}-${slug}`;
    const { result: exitCode } = captureAll(() => sdwRun.cmdRun({
      root,
      specPath: `.sdw/specs/${slug}.md`,
      runId,
      skillsRoot: fakeRoot,
      minScore: 0,
      skipReview: true,
      skipPr: false,
      implementation: {
        mode: 'command',
        segregateTests: false,
        command: `node -e "const fs = require('fs'); fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({ taskId: process.env.SDW_TASK_ID, acIds: ['AC1'], filesChanged: ['.sdw/specs/${slug}.md'], summary: 'merge recording done' }));"`
      },
      scoring: judgeScoring()
    }));

    assert.equal(exitCode, 0, 'a single run still reports delivered when its merge attempt was refused (fire-and-forget unchanged)');
    assert.ok(fs.existsSync(argvFile), 'the fake sdw-ship-pr was invoked through the skills root');
    const shipArgv = JSON.parse(fs.readFileSync(argvFile, 'utf8'));
    assert.ok(shipArgv.includes('--merge'), 'autonomous delivery requests the merge from sdw-ship-pr');

    const state = stateManager.loadRunState(root, runId);
    assert.equal(state.status, 'completed');
    const recordedMerge = state.merge;
    assert.ok(recordedMerge && typeof recordedMerge === 'object', 'run state top level records the Step 8 merge outcome (state.merge)');
    assert.equal(recordedMerge.requested, true, 'the merge outcome records requested');
    assert.equal(recordedMerge.attempted, true, 'the merge outcome records attempted');
    assert.equal(recordedMerge.ok, false, 'the merge outcome records ok=false for a refused merge');
    assert.match(String(recordedMerge.reason || recordedMerge.error || ''), /merge refused/i, 'the merge outcome records the refusal reason');
    assert.ok(state.pullRequest, 'run state records the pull request');
    assert.equal(state.pullRequest.number, 122);
    const step8Merge = state.steps && state.steps[8] && state.steps[8].output && state.steps[8].output.merge;
    assert.ok(step8Merge && typeof step8Merge === 'object', 'steps[8] output records the merge outcome');
    assert.equal(step8Merge.ok, false);
    assert.equal(step8Merge.requested, true);
    assert.equal(step8Merge.attempted, true);
    assert.deepEqual(
      state.reviewConvergence && state.reviewConvergence.failingChecks,
      ['test'],
      'run state top level records the convergence facts batch reconciliation reads'
    );
    const observedNotMerged = (state.branchingSync && state.branchingSync.status === 'skipped')
      || (state.steps[8].output.branchingSync && state.steps[8].output.branchingSync.status === 'skipped')
      || recordedMerge.ok === false;
    assert.ok(observedNotMerged, 'run state records that the pull request was not observed as MERGED');
  } finally {
    if (priorArgvFile === undefined) delete process.env.SDW_FAKE_SHIP_ARGV;
    else process.env.SDW_FAKE_SHIP_ARGV = priorArgvFile;
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC6: batch reconciliation reads recorded facts when the SCM CLI is unavailable: a recorded refused merge keeps awaiting_merge and names the reason', () => {
  const { root, specs } = setupProject({ autoMerge: true });
  const runId = 'run-pr-122';
  const { config, manifest } = awaitingManifest(root, specs, runId);
  writeRunState(root, runId, {
    deliveryCommit: 'commit-1',
    pullRequest: openPr(122),
    merge: mergeRefused({ reason: 'merge refused: checks pending' }),
    reviewConvergence: { converged: false, failingChecks: ['test'], activeThreads: 2 },
    branchingSync: {
      status: 'skipped',
      reason: 'pull request not observed as MERGED',
      workBranch: 'develop',
      integrationBranch: 'develop'
    }
  });
  try {
    const calls = [];
    // No observer seam and the SCM CLI fails: only the recorded run state
    // can name the block (the offline fallback path).
    const { result, output } = withGhStub(root, { fail: true }, () => captureAll(() => queue.resumeBatch(manifest.batchId, {
      root,
      noSync: true,
      autoMerge: true,
      _invoke: (args) => { calls.push(args); return 0; }
    })));

    assert.notEqual(result, 0);
    assert.equal(calls.length, 0, 'no spec is delegated on recorded refused facts alone');
    const after = queue.loadManifest(config, manifest.batchId);
    const item = after.queue[0];
    assert.equal(item.status, 'awaiting_merge');
    assert.equal(after.queue[1].status, 'pending');
    assert.equal(after.status, 'paused');
    assert.equal(itemPrNumber(item), '122');
    const text = combinedText(output, after, item);
    assert.ok(text.includes('122'), 'the recorded-fact pause names PR #122');
    assert.match(text, /merge refused/i, 'the pause names the recorded merge refusal');
    assert.match(text, /test/, 'the pause names the recorded failing check');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC6: batch reconciliation reads recorded facts when the SCM CLI is unavailable: a recorded MERGED state clears the item without re-execution', () => {
  const { root, specs } = setupProject({ autoMerge: true });
  const runId = 'run-pr-122';
  const { config, manifest } = awaitingManifest(root, specs, runId);
  writeRunState(root, runId, {
    deliveryCommit: 'commit-1',
    pullRequest: mergedPr(122),
    merge: { requested: true, attempted: true, ok: true, reason: null },
    branchingSync: { status: 'synced', workBranch: 'develop', integrationBranch: 'develop' }
  });
  try {
    const calls = [];
    const { result } = withGhStub(root, { fail: true }, () => captureAll(() => queue.resumeBatch(manifest.batchId, {
      root,
      noSync: true,
      autoMerge: true,
      _invoke: (args) => {
        calls.push(args);
        writeRunState(root, args.runId, {
          deliveryCommit: 'commit-2',
          pullRequest: mergedPr(123, { head: 'feature/00002-beta' })
        });
        return 0;
      }
    })));

    assert.equal(result, 0, 'the recorded MERGED fact clears the item and completes the queue');
    assert.equal(calls.length, 1, 'only the next spec is delegated');
    assert.notEqual(calls[0].runId, runId, 'the cleared item is never re-executed');
    const after = queue.loadManifest(config, manifest.batchId);
    assert.equal(after.queue[0].status, 'completed');
    assert.ok(itemShowsMerged(after.queue[0]), 'the cleared item records the observed MERGED state');
    assert.equal(itemPrNumber(after.queue[0]), '122');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// AC7: the batch summary and `sdw-batch status` show awaiting_merge items
// with their pull request number and observed state.
// ---------------------------------------------------------------------------

function pausedAwaitingProject() {
  const { root, specs } = setupProject({ autoMerge: true });
  const { result, output } = captureAll(() => queue.runBatch(specs, {
    root,
    noSync: true,
    autoMerge: true,
    _invoke: ({ runId }) => {
      writeRunState(root, runId, {
        deliveryCommit: 'commit-1',
        pullRequest: openPr(122),
        merge: mergeRefused(),
        branchingSync: {
          status: 'skipped',
          reason: 'pull request not observed as MERGED',
          workBranch: 'develop',
          integrationBranch: 'develop'
        }
      });
      return 0;
    }
  }));
  assert.notEqual(result, 0, 'fixture: the batch pauses awaiting_merge');
  const manifest = queue.loadManifest(queue.loadConfig(root));
  assert.equal(manifest.queue[0].status, 'awaiting_merge', 'fixture: item 1 is awaiting_merge');
  return { root, manifest, output };
}

test('AC7: the batch summary shows the awaiting_merge item with its pull request number and observed state', () => {
  const { root, manifest, output } = pausedAwaitingProject();
  try {
    assert.match(output, /#\s*\|\s*Spec\s*\|\s*Status/, 'the pause prints the unified closing table');
    const line = output.split('\n').find(l => l.includes('awaiting_merge') && l.includes('00001-alpha'));
    assert.ok(line, 'the summary has a row for the awaiting_merge item');
    assert.ok(line.includes('122'), `the summary row names PR #122 (row: ${line})`);
    assert.ok(line.includes('OPEN'), `the summary row shows the observed state OPEN (row: ${line})`);
    assert.equal(itemPrNumber(manifest.queue[0]), '122');
    assert.equal(itemPrState(manifest.queue[0]), 'OPEN');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC7: sdw-batch status shows the awaiting_merge item with its pull request number and observed state', () => {
  const { root, manifest } = pausedAwaitingProject();
  try {
    const run = spawnSync(process.execPath, [CLI, 'status', manifest.batchId, '--root', root], {
      cwd: root,
      encoding: 'utf8'
    });
    assert.equal(run.status, 0, `sdw-batch status exits 0 (stderr: ${run.stderr})`);
    const line = String(run.stdout || '').split('\n').find(l => l.includes('awaiting_merge'));
    assert.ok(line, `status output has a line for the awaiting_merge item (stdout: ${run.stdout})`);
    assert.ok(line.includes('122'), `the status line names PR #122 (line: ${line})`);
    assert.ok(line.includes('OPEN'), `the status line shows the observed state OPEN (line: ${line})`);
    assert.match(String(run.stdout), new RegExp(manifest.batchId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), 'status names the batch');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
