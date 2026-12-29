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

// ---------------------------------------------------------------------------
// AC4 & NS4: scm-created receipts
// ---------------------------------------------------------------------------

test('AC4: scm-created receipt naming a completed or archived specification classifies as disposable', () => {
  const repo = makeTempRepo([
    { prefix: '00500', slug: '00500-scm-done', status: 'completed', title: 'SCM Done' },
    { prefix: '00501', slug: '00501-scm-arch', status: 'archived', title: 'SCM Archived' }
  ]);
  try {
    const doneRel = '.sdw/state/scm-created/00500-scm-done.json';
    const doneAbs = path.join(repo.root, doneRel);
    writeJson(doneAbs, { specSlug: '00500-scm-done', issueNumber: 500 });
    const beforeDone = fs.readFileSync(doneAbs, 'utf8');

    const archRel = '.sdw/state/scm-created/00501-scm-arch.json';
    const archAbs = path.join(repo.root, archRel);
    writeJson(archAbs, { slug: '00501-scm-arch', issueNumber: 501 });
    const beforeArch = fs.readFileSync(archAbs, 'utf8');

    const scan = scanProject(repo.root);

    const doneEntry = findEntry(scan, doneRel);
    assert.ok(doneEntry, 'completed scm-created receipt must exist in scan');
    assert.equal(doneEntry.category, 'disposable');
    assert.match(doneEntry.evidence, /receipt|registry|completed/i);
    assert.match(doneEntry.reason, /receipt|registry|completed/i);

    const archEntry = findEntry(scan, archRel);
    assert.ok(archEntry, 'archived scm-created receipt must exist in scan');
    assert.equal(archEntry.category, 'disposable');
    assert.match(archEntry.evidence, /receipt|registry|archived/i);
    assert.match(archEntry.reason, /receipt|registry|archived/i);

    // INV1: scm-created receipts are read-only
    assert.equal(fs.readFileSync(doneAbs, 'utf8'), beforeDone);
    assert.equal(fs.readFileSync(archAbs, 'utf8'), beforeArch);
  } finally {
    repo.cleanup();
  }
});

test('AC4/NS4: scm-created receipt naming a pending, missing, or ambiguous specification classifies as keep or warn', () => {
  const repo = makeTempRepo([
    { prefix: '00502', slug: '00502-scm-pending', status: 'pending', title: 'SCM Pending' }
  ]);
  try {
    const pendingRel = '.sdw/state/scm-created/00502-scm-pending.json';
    writeJson(path.join(repo.root, pendingRel), { specSlug: '00502-scm-pending' });

    const missingRel = '.sdw/state/scm-created/00599-missing.json';
    writeJson(path.join(repo.root, missingRel), { specSlug: '00599-missing' });

    const ambiguousRel = '.sdw/state/scm-created/ambiguous-receipt.json';
    writeJson(path.join(repo.root, ambiguousRel), { note: 'no spec reference' });

    const scan = scanProject(repo.root);
    for (const rel of [pendingRel, missingRel, ambiguousRel]) {
      const entry = findEntry(scan, rel);
      assert.ok(entry, `${rel} must exist in scan`);
      assert.ok(['keep', 'warn'].includes(entry.category),
        `expected keep or warn for ${rel}, got ${entry.category}`);
      assert.ok(!scan.disposablePaths.includes(rel));
    }
  } finally {
    repo.cleanup();
  }
});

// ---------------------------------------------------------------------------
// AC5 & NS5: no filename/size/mtime heuristics; symlink confinement stays warn
// ---------------------------------------------------------------------------

test('AC5/NS5: symlink under stateDir resolving outside project root stays warn regardless of matching artifact name', () => {
  const repo = makeTempRepo([
    { prefix: '00600', slug: '00600-sym', status: 'completed', title: 'Sym' }
  ]);
  const outsideDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cleanup-outside-'));
  try {
    const targetFile = path.join(outsideDir, 'outside.json');
    fs.writeFileSync(targetFile, '{"status":"completed"}\n');

    const symlinkRel = '.sdw/state/batch-symlink-completed.json';
    const symlinkAbs = path.join(repo.root, symlinkRel);
    fs.symlinkSync(targetFile, symlinkAbs);

    const scan = scanProject(repo.root);
    const entry = findEntry(scan, symlinkRel);
    assert.ok(entry, 'symlink entry must exist in scan');
    assert.equal(entry.category, 'warn');
    assert.ok(!scan.disposablePaths.includes(symlinkRel));
  } finally {
    fs.rmSync(outsideDir, { recursive: true, force: true });
    repo.cleanup();
  }
});

test('AC5/INV2: unknown filename with old timestamp is not disposable and scan/plan schema stays stable', () => {
  const repo = makeTempRepo([]);
  try {
    const unknownRel = '.sdw/state/batch-old-unknown.tmp';
    const unknownAbs = path.join(repo.root, unknownRel);
    fs.writeFileSync(unknownAbs, 'stale-looking\n');
    const oldTime = new Date('2020-01-01T00:00:00Z');
    fs.utimesSync(unknownAbs, oldTime, oldTime);

    const scan = scanProject(repo.root);
    const entry = findEntry(scan, unknownRel);
    assert.ok(entry, 'unknown file entry must exist in scan');
    assert.equal(entry.category, 'warn');
    assert.ok(!scan.disposablePaths.includes(unknownRel));

    // INV2: scan and plan expose the stable schema fields
    assert.ok(Array.isArray(scan.entries));
    assert.ok(Array.isArray(scan.disposablePaths));
    assert.equal(typeof scan.counts, 'object');
    const plan = buildPlan(scan, 'plan-inv2');
    assert.ok(Array.isArray(plan.disposablePaths));
    assert.ok(Array.isArray(plan.entries));
  } finally {
    repo.cleanup();
  }
});

// ---------------------------------------------------------------------------
// AC6 & INV4: Unresolvable state artifacts classify as keep/warn with no deletion
// ---------------------------------------------------------------------------

test('AC6/INV4: unresolvable batch manifest, ship log, runner record, and scm-created receipt classify as keep or warn and propose no deletion', () => {
  const repo = makeTempRepo([
    { prefix: '00700', slug: '00700-active', status: 'pending', title: 'Active Spec' }
  ]);
  try {
    // 1. Unresolvable / malformed batch manifest (missing items & invalid JSON)
    const badBatchRel = '.sdw/state/batch-corrupt.json';
    fs.writeFileSync(path.join(repo.root, badBatchRel), '{not-valid-json\n');

    const emptyBatchRel = '.sdw/state/batch-empty.json';
    writeJson(path.join(repo.root, emptyBatchRel), { batchId: 'batch-empty' });

    // 2. Ship log without a matching run state file
    const orphanLogRel = '.sdw/state/ship-pr-run-1700000000999-missing.log';
    fs.writeFileSync(path.join(repo.root, orphanLogRel), 'ship log with no state\n');

    // 3. Runner record with missing/unresolvable evidenceFile and non-terminal status
    const badRunnerRel = '.sdw/state/runner/dispatch-corrupt.json';
    fs.mkdirSync(path.dirname(path.join(repo.root, badRunnerRel)), { recursive: true });
    fs.writeFileSync(path.join(repo.root, badRunnerRel), '{broken-runner\n');

    const pendingRunnerRel = '.sdw/state/runner/dispatch-pending.json';
    writeJson(path.join(repo.root, pendingRunnerRel), {
      status: 'completed',
      endedAt: '2026-12-29T05:00:00Z',
      evidenceFile: '.sdw/state/00700-active/run-nonexistent/task-1.evidence.json'
    });

    // 4. Unresolvable scm-created receipt (unknown spec & corrupt JSON)
    const corruptReceiptRel = '.sdw/state/scm-created/corrupt.json';
    fs.mkdirSync(path.dirname(path.join(repo.root, corruptReceiptRel)), { recursive: true });
    fs.writeFileSync(path.join(repo.root, corruptReceiptRel), '{invalid\n');

    const unknownReceiptRel = '.sdw/state/scm-created/unknown-item.json';
    writeJson(path.join(repo.root, unknownReceiptRel), {
      provider: 'github',
      id: 99999,
      title: 'Totally Unmatched Title'
    });

    const targets = [
      badBatchRel,
      emptyBatchRel,
      orphanLogRel,
      badRunnerRel,
      pendingRunnerRel,
      corruptReceiptRel,
      unknownReceiptRel
    ];

    const scan = scanProject(repo.root);
    const plan = buildPlan(scan, 'plan-ac6');

    for (const rel of targets) {
      const entry = findEntry(scan, rel);
      assert.ok(entry, `${rel} must exist in scan`);
      assert.ok(
        ['keep', 'warn'].includes(entry.category),
        `expected keep or warn for ${rel}, got ${entry.category}`
      );
      assert.notEqual(entry.category, 'disposable', `${rel} must never be disposable`);
      assert.ok(!scan.disposablePaths.includes(rel), `${rel} must not be in scan.disposablePaths`);
      assert.ok(!plan.disposablePaths.includes(rel), `${rel} must not be in plan.disposablePaths`);
    }
  } finally {
    repo.cleanup();
  }
});

// ---------------------------------------------------------------------------
// AC7, INV3, INV4: Byte-identical scan JSON, sorted paths, preserved 00531 classes
// ---------------------------------------------------------------------------

test('AC7/INV3: repeated scan on an unchanged tree emits byte-identical JSON with entries sorted by project-relative path', () => {
  const repo = makeTempRepo([
    { prefix: '00800', slug: '00800-det', status: 'completed', title: 'Deterministic' }
  ]);
  try {
    writeJson(path.join(repo.root, '.sdw/state/batch-det.json'), {
      batchId: 'batch-det',
      status: 'completed',
      queue: [{ slug: '00800-det', runId: 'run-det-1', status: 'completed' }]
    });
    fs.writeFileSync(path.join(repo.root, '.sdw/state/ship-pr-run-det-1.log'), 'log\n');
    writeJson(path.join(repo.root, '.sdw/state/scm-created/00800-det.json'), {
      specSlug: '00800-det'
    });

    const scan1 = scanProject(repo.root);
    const scan2 = scanProject(repo.root);

    assert.equal(
      JSON.stringify(scan1),
      JSON.stringify(scan2),
      'two scans on an unchanged tree must emit byte-identical JSON'
    );

    const paths = scan1.entries.map((e) => e.path);
    const sortedPaths = [...paths].sort((a, b) => a.localeCompare(b));
    assert.deepEqual(paths, sortedPaths, 'scan entries must be sorted by project-relative path');

    const plan = buildPlan(scan1, 'plan-inv3');
    const planPaths = plan.entries.map((e) => e.path);
    const sortedPlanPaths = [...planPaths].sort((a, b) => a.localeCompare(b));
    assert.deepEqual(planPaths, sortedPlanPaths, 'plan entries must be sorted by project-relative path');
  } finally {
    repo.cleanup();
  }
});

test('AC7/INV4: cleanup plan artifacts, verify history entries, and unknown legacy shapes keep 00531 classifications (keep or warn, never disposable)', () => {
  const repo = makeTempRepo([
    { prefix: '00801', slug: '00801-legacy', status: 'completed', title: 'Legacy' }
  ]);
  try {
    const planRel = '.sdw/state/cleanup-plans/plan-legacy-1.json';
    writeJson(path.join(repo.root, planRel), {
      planId: 'plan-legacy-1',
      disposablePaths: []
    });

    const verifyRel = '.sdw/state/verify/history-2026-01-01.json';
    writeJson(path.join(repo.root, verifyRel), {
      specSlug: '00801-legacy',
      result: 'pass'
    });

    const legacyRel = '.sdw/state/legacy-unknown-shape.dat';
    fs.writeFileSync(path.join(repo.root, legacyRel), 'legacy binary-like payload\n');

    const scan = scanProject(repo.root);
    const plan = buildPlan(scan, 'plan-ac7');

    for (const rel of [planRel, verifyRel, legacyRel]) {
      const entry = findEntry(scan, rel);
      assert.ok(entry, `${rel} must exist in scan`);
      assert.ok(
        ['keep', 'warn'].includes(entry.category),
        `expected keep or warn for ${rel}, got ${entry.category}`
      );
      assert.notEqual(entry.category, 'disposable', `${rel} must never be disposable`);
      assert.ok(!scan.disposablePaths.includes(rel), `${rel} must not be in scan.disposablePaths`);
      assert.ok(!plan.disposablePaths.includes(rel), `${rel} must not be in plan.disposablePaths`);
    }
  } finally {
    repo.cleanup();
  }
});
