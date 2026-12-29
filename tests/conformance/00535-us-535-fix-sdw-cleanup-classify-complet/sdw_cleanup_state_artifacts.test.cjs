'use strict';

// Conformance tests for 00535-us-535-fix-sdw-cleanup-classify-complet
// Covers AC1, AC2, AC3 and risk obligations NS1, NS2, NS3, INV1, INV5.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const cleanupCore = require('../../../skills/sdw-cleanup/scripts/cleanup_core.cjs');

const { scanProject, buildPlan, applyPlan } = cleanupCore;

function runGit(cwd, args) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  delete env.GIT_DIR;
  delete env.GIT_WORK_TREE;
  delete env.GIT_INDEX_FILE;
  env.GIT_OPTIONAL_LOCKS = '0';
  const res = spawnSync('git', ['-C', cwd, ...args], {
    encoding: 'utf8',
    env
  });
  if (res.status !== 0) {
    throw new Error(`git ${args.join(' ')} failed: ${res.stderr || res.stdout}`);
  }
  return res.stdout;
}

function makeTempRepo(specRows = []) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cleanup-00535-'));
  runGit(root, ['init', '-b', 'develop']);
  runGit(root, ['config', 'user.email', 'test@example.com']);
  runGit(root, ['config', 'user.name', 'Test User']);

  const sdwDir = path.join(root, '.sdw');
  const specsDir = path.join(sdwDir, 'specs');
  const stateDir = path.join(sdwDir, 'state');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.mkdirSync(stateDir, { recursive: true });

  const header = [
    '# Spec Index',
    '',
    '| Prefix | Slug | Status | Title |',
    '| --- | --- | --- | --- |'
  ];
  const rows = specRows.map(
    (r) => `| ${r.prefix} | ${r.slug} | ${r.status} | ${r.title || r.slug} |`
  );
  fs.writeFileSync(path.join(specsDir, 'index.specs.md'), `${[...header, ...rows].join('\n')}\n`);
  fs.writeFileSync(path.join(root, 'README.md'), 'fixture\n');

  runGit(root, ['add', '.sdw/specs/index.specs.md', 'README.md']);
  runGit(root, ['commit', '-m', 'init fixture']);

  return {
    root,
    specsDir,
    stateDir,
    cleanup() {
      fs.rmSync(root, { recursive: true, force: true });
    }
  };
}

function writeJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`);
}

function findEntry(scan, relPath) {
  return scan.entries.find((e) => e.path === relPath) || null;
}

// ---------------------------------------------------------------------------
// AC1 & NS1: Top-level batch manifests under stateDir
// ---------------------------------------------------------------------------

test('AC1: terminal batch manifest with all terminal queue items classifies as disposable', () => {
  const repo = makeTempRepo([
    { prefix: '00100', slug: '00100-alpha', status: 'completed', title: 'Alpha' }
  ]);
  try {
    const manifestRel = '.sdw/state/batch-term-1.json';
    const manifestAbs = path.join(repo.root, manifestRel);
    writeJson(manifestAbs, {
      batchId: 'batch-term-1',
      status: 'completed',
      queue: [
        { slug: '00100-alpha', runId: 'run-alpha-1', status: 'completed' }
      ]
    });
    const beforeContent = fs.readFileSync(manifestAbs, 'utf8');

    const scan = scanProject(repo.root);
    const entry = findEntry(scan, manifestRel);
    assert.ok(entry, 'manifest entry must exist in scan');
    assert.equal(entry.category, 'disposable');
    assert.match(entry.evidence, /batch/i);

    // INV1: producer artifact is read-only
    assert.equal(fs.readFileSync(manifestAbs, 'utf8'), beforeContent);
  } finally {
    repo.cleanup();
  }
});

test('AC1/NS1: batch manifest with any non-terminal item classifies as keep and stays out of disposable plan', () => {
  const repo = makeTempRepo([
    { prefix: '00100', slug: '00100-alpha', status: 'completed', title: 'Alpha' },
    { prefix: '00101', slug: '00101-beta', status: 'pending', title: 'Beta' }
  ]);
  try {
    const manifestRel = '.sdw/state/batch-mixed-1.json';
    writeJson(path.join(repo.root, manifestRel), {
      batchId: 'batch-mixed-1',
      status: 'completed',
      items: [
        { slug: '00100-alpha', runId: 'run-alpha-1', status: 'completed' },
        { slug: '00101-beta', runId: 'run-beta-1', status: 'running' }
      ]
    });

    const scan = scanProject(repo.root);
    const entry = findEntry(scan, manifestRel);
    assert.ok(entry, 'manifest entry must exist in scan');
    assert.equal(entry.category, 'keep');
    assert.ok(!scan.disposablePaths.includes(manifestRel));

    const plan = buildPlan(scan, 'plan-ns1');
    assert.ok(!plan.disposablePaths.includes(manifestRel));
  } finally {
    repo.cleanup();
  }
});

// ---------------------------------------------------------------------------
// AC2 & NS2: ship-pr run logs
// ---------------------------------------------------------------------------

test('AC2: ship-pr log naming a terminal completed run state classifies as disposable', () => {
  const repo = makeTempRepo([
    { prefix: '00200', slug: '00200-shipped', status: 'completed', title: 'Shipped' }
  ]);
  try {
    const runId = 'run-1700000000000-00200-shipped';
    writeJson(path.join(repo.stateDir, '00200-shipped', runId, `${runId}.state.json`), {
      runId,
      specSlug: '00200-shipped',
      status: 'completed'
    });
    const logRel = `.sdw/state/ship-pr-${runId}.log`;
    const logAbs = path.join(repo.root, logRel);
    fs.writeFileSync(logAbs, 'ship-pr finished\n');
    const beforeLog = fs.readFileSync(logAbs, 'utf8');

    const scan = scanProject(repo.root);
    const entry = findEntry(scan, logRel);
    assert.ok(entry, 'ship-pr log entry must exist in scan');
    assert.equal(entry.category, 'disposable');
    assert.match(entry.evidence, /run|state|completed/i);

    // INV1: log file is read-only
    assert.equal(fs.readFileSync(logAbs, 'utf8'), beforeLog);
  } finally {
    repo.cleanup();
  }
});

test('AC2/NS2: ship-pr log naming a missing or paused run classifies as keep or warn even for completed spec', () => {
  const repo = makeTempRepo([
    { prefix: '00201', slug: '00201-done-spec', status: 'completed', title: 'Done Spec' }
  ]);
  try {
    const missingRunId = 'run-1700000000001-00201-done-spec';
    const missingLogRel = `.sdw/state/ship-pr-${missingRunId}.log`;
    fs.writeFileSync(path.join(repo.root, missingLogRel), 'orphan log\n');

    const pausedRunId = 'run-1700000000002-00201-done-spec';
    writeJson(path.join(repo.stateDir, '00201-done-spec', pausedRunId, `${pausedRunId}.state.json`), {
      runId: pausedRunId,
      specSlug: '00201-done-spec',
      status: 'paused'
    });
    const pausedLogRel = `.sdw/state/ship-pr-${pausedRunId}.log`;
    fs.writeFileSync(path.join(repo.root, pausedLogRel), 'paused log\n');

    const scan = scanProject(repo.root);
    const missingEntry = findEntry(scan, missingLogRel);
    assert.ok(missingEntry);
    assert.ok(['keep', 'warn'].includes(missingEntry.category),
      `expected keep or warn for missing run state, got ${missingEntry.category}`);
    assert.ok(!scan.disposablePaths.includes(missingLogRel));

    const pausedEntry = findEntry(scan, pausedLogRel);
    assert.ok(pausedEntry);
    assert.ok(['keep', 'warn'].includes(pausedEntry.category),
      `expected keep or warn for paused run state, got ${pausedEntry.category}`);
    assert.ok(!scan.disposablePaths.includes(pausedLogRel));
  } finally {
    repo.cleanup();
  }
});

// ---------------------------------------------------------------------------
// AC3 & NS3: runner dispatch records
// ---------------------------------------------------------------------------

test('AC3: terminal runner dispatch record with endedAt and evidenceFile under terminal run classifies as disposable', () => {
  const repo = makeTempRepo([
    { prefix: '00300', slug: '00300-runner', status: 'completed', title: 'Runner' }
  ]);
  try {
    const runId = 'run-1700000000003-00300-runner';
    writeJson(path.join(repo.stateDir, '00300-runner', runId, `${runId}.state.json`), {
      runId,
      specSlug: '00300-runner',
      status: 'completed'
    });
    const runnerRel = '.sdw/state/runner/dispatch-term-1.json';
    const runnerAbs = path.join(repo.root, runnerRel);
    writeJson(runnerAbs, {
      status: 'completed',
      endedAt: '2026-12-29T05:00:00Z',
      evidenceFile: `.sdw/state/00300-runner/${runId}/task-1.evidence.json`
    });
    const beforeRunner = fs.readFileSync(runnerAbs, 'utf8');

    const scan = scanProject(repo.root);
    const entry = findEntry(scan, runnerRel);
    assert.ok(entry, 'runner record entry must exist in scan');
    assert.equal(entry.category, 'disposable');
    assert.match(entry.evidence, /runner|dispatch|endedAt|run/i);

    // INV1: runner record is read-only
    assert.equal(fs.readFileSync(runnerAbs, 'utf8'), beforeRunner);
  } finally {
    repo.cleanup();
  }
});

test('AC3/NS3: runner record in-progress, missing endedAt, or unresolvable evidenceFile classifies as keep', () => {
  const repo = makeTempRepo([
    { prefix: '00301', slug: '00301-runner-neg', status: 'completed', title: 'Runner Neg' }
  ]);
  try {
    const runId = 'run-1700000000004-00301-runner-neg';
    writeJson(path.join(repo.stateDir, '00301-runner-neg', runId, `${runId}.state.json`), {
      runId,
      specSlug: '00301-runner-neg',
      status: 'completed'
    });

    const inProgressRel = '.sdw/state/runner/dispatch-running.json';
    writeJson(path.join(repo.root, inProgressRel), {
      status: 'running',
      endedAt: null,
      evidenceFile: `.sdw/state/00301-runner-neg/${runId}/task-1.evidence.json`
    });

    const noEndedAtRel = '.sdw/state/runner/dispatch-no-ended.json';
    writeJson(path.join(repo.root, noEndedAtRel), {
      status: 'completed',
      evidenceFile: `.sdw/state/00301-runner-neg/${runId}/task-2.evidence.json`
    });

    const outsideRel = '.sdw/state/runner/dispatch-outside.json';
    writeJson(path.join(repo.root, outsideRel), {
      status: 'completed',
      endedAt: '2026-12-29T05:00:00Z',
      evidenceFile: '/tmp/not-under-any-run-dir/task.evidence.json'
    });

    const scan = scanProject(repo.root);
    for (const rel of [inProgressRel, noEndedAtRel, outsideRel]) {
      const entry = findEntry(scan, rel);
      assert.ok(entry, `${rel} must exist in scan`);
      assert.equal(entry.category, 'keep', `${rel} must classify as keep`);
      assert.ok(!scan.disposablePaths.includes(rel));
    }
  } finally {
    repo.cleanup();
  }
});

// ---------------------------------------------------------------------------
// INV5: partial apply skipped + stale plan refused after state transition
// ---------------------------------------------------------------------------

test('INV5: plan written before run becomes terminal is refused on re-scan and partial apply reports missing paths as skipped', () => {
  const repo = makeTempRepo([
    { prefix: '00400', slug: '00400-inv5', status: 'completed', title: 'Inv5' }
  ]);
  try {
    const runId = 'run-1700000000005-00400-inv5';
    const stateFile = path.join(repo.stateDir, '00400-inv5', runId, `${runId}.state.json`);
    writeJson(stateFile, {
      runId,
      specSlug: '00400-inv5',
      status: 'running'
    });
    const logRel = `.sdw/state/ship-pr-${runId}.log`;
    fs.writeFileSync(path.join(repo.root, logRel), 'ship log\n');

    const firstScan = scanProject(repo.root);
    const earlyPlan = buildPlan(firstScan, 'plan-early');

    // Run transitions to terminal completed
    writeJson(stateFile, {
      runId,
      specSlug: '00400-inv5',
      status: 'completed'
    });

    const afterTerminalScan = scanProject(repo.root);
    assert.equal(findEntry(afterTerminalScan, logRel).category, 'disposable');
    assert.throws(
      () => applyPlan(earlyPlan, { yes: true }, { root: repo.root, scan: afterTerminalScan }),
      /refused|stale/i
    );

    // Fresh plan deletes log; repeating apply reports missing path as skipped
    const freshPlan = buildPlan(afterTerminalScan, 'plan-fresh');
    const firstApply = applyPlan(freshPlan, { yes: true }, { root: repo.root, scan: afterTerminalScan });
    assert.equal(firstApply.ok, true);
    assert.ok(firstApply.deleted.includes(logRel));

    const secondApply = applyPlan(freshPlan, { yes: true }, { root: repo.root });
    assert.equal(secondApply.ok, true);
    assert.ok(secondApply.skipped.includes(logRel));
  } finally {
    repo.cleanup();
  }
});
