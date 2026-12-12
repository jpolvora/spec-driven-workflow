'use strict';

// Spec 00095 AC1-AC4: sdw-batch shall await pull-request convergence and
// merge before starting the next queued spec. An item is not done because
// its run exited 0; with automation.autoMerge enabled it is done when its
// pull request landed. The batch records awaiting_merge, pauses, and on
// resume reconciles the observed pull-request state before advancing.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const queue = require('../skills/sdw-batch/scripts/batch_queue.cjs');

function writeSpec(root, name, slug) {
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const file = path.join(specsDir, name);
  fs.writeFileSync(file, `---\nslug: ${slug}\ntitle: "${slug}"\n---\n# ${slug}\n\n## Acceptance Criteria\n\n- AC1: The system shall exist.\n`, 'utf8');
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

// The batch may expose the observed-state seam under any one of these names
// (mirroring the existing _invoke/_retroDeps injection pattern); every alias
// returns the same observed pull-request state.
function observerOptions(observed) {
  const observe = () => observed;
  const merged = observed.state === 'MERGED' || observed.merged === true;
  const provider = {
    isPullRequestMerged: () => merged,
    checkPrStatus: () => ({
      state: observed.state,
      merged,
      number: observed.number,
      passing: merged,
      failingChecks: observed.failingChecks || [],
      activeThreads: observed.activeThreads || 0
    })
  };
  return {
    _observePullRequest: observe,
    _observePrState: observe,
    _getPullRequestState: observe,
    _pullRequestStateProvider: observe,
    _prStateProvider: observe,
    _isPullRequestMerged: () => merged,
    _scmProvider: provider,
    _provider: provider
  };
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
  const { result, output } = captureAll(() => queue.resumeBatch(manifest.batchId, {
    root,
    noSync: true,
    autoMerge: true,
    ...observerOptions(observed),
    _invoke: (args) => {
      calls.push(args);
      writeRunState(root, args.runId, {
        deliveryCommit: 'commit-2',
        pullRequest: mergedPr(123, { head: 'feature/00002-beta' })
      });
      return 0;
    }
  }));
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
  writeRunState(root, runId, {
    deliveryCommit: 'commit-1',
    pullRequest: mergedPr(122),
    merge: { requested: true, attempted: true, ok: true, reason: null },
    branchingSync: { status: 'synced', workBranch: 'develop', integrationBranch: 'develop' }
  });
  try {
    const calls = [];
    const { result } = captureAll(() => queue.resumeBatch(manifest.batchId, {
      root,
      noSync: true,
      autoMerge: true,
      ...observerOptions({ number: 122, state: 'MERGED', merged: true }),
      _invoke: (args) => {
        calls.push(args);
        writeRunState(root, args.runId, {
          deliveryCommit: 'commit-2',
          pullRequest: mergedPr(123, { head: 'feature/00002-beta' })
        });
        return 0;
      }
    }));

    assert.equal(result, 0, 'the queue advances and completes after the merge is observed');
    assert.equal(calls.length, 1, 'only the next spec is delegated; the merged item is not re-executed');
    assert.notEqual(calls[0].runId, runId, 'the cleared item run is never delegated again');

    const after = queue.loadManifest(config, manifest.batchId);
    assert.ok(
      ['completed', 'merged'].includes(after.queue[0].status),
      `the merged item is cleared, got status ${after.queue[0].status}`
    );
    assert.equal(after.queue[0].runId, runId);
    assert.equal(after.queue[0].deliveryCommit, 'commit-1');
    assert.ok(itemShowsMerged(after.queue[0]), 'the cleared item records the observed MERGED state');
    assert.equal(after.queue[1].status, 'completed');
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
    const { result } = captureAll(() => queue.resumeBatch(manifest.batchId, {
      root,
      noSync: true,
      autoMerge: true,
      ...observerOptions({ number: 122, state: 'MERGED', merged: true }),
      _invoke: (args) => {
        calls.push(args);
        const { config: _ignored, ...rest } = args;
        const ancestor = spawnSync('git', ['merge-base', '--is-ancestor', mergedSha, 'develop'], { cwd: root, encoding: 'utf8' });
        captured = {
          specPath: args.specPath,
          argsText: JSON.stringify(rest),
          developTip: git('rev-parse', 'develop'),
          developContainsMerged: ancestor.status === 0
        };
        writeRunState(root, args.runId, {
          deliveryCommit: 'commit-2',
          pullRequest: mergedPr(123, { head: 'feature/00002-beta', base: 'main' })
        });
        return 0;
      }
    }));

    assert.equal(result, 0);
    assert.equal(calls.length, 1, 'the merged item is cleared without re-execution and only the next spec runs');
    assert.ok(captured, 'the next spec was delegated');
    assert.ok(captured.specPath.includes('00002-beta'), 'the delegated spec is the next queued item');

    const after = queue.loadManifest(config, manifest.batchId);
    assert.equal(after.queue[1].status, 'completed');
    const viaGitSync = captured.developContainsMerged && captured.developTip === mergedSha;
    const viaInvokeBase = captured.argsText.includes(mergedSha);
    const viaManifestBase = JSON.stringify(after.queue[1]).includes(mergedSha);
    assert.ok(
      viaGitSync || viaInvokeBase || viaManifestBase,
      `next feature branch must start from the synchronized develop tip ${mergedSha} containing the merged item; `
      + `develop at delegation was ${captured.developTip}, containsMerged=${captured.developContainsMerged}`
    );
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
