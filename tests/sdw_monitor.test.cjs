'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const MONITOR_SCRIPT = path.resolve(__dirname, '../skills/sdw-monitor/scripts/sdw_monitor.cjs');

function makeTempProject() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-monitor-test-'));
  fs.mkdirSync(path.join(root, '.sdw', 'state'), { recursive: true });
  fs.mkdirSync(path.join(root, '.sdw', 'sandbox'), { recursive: true });
  return root;
}

function snapshotTree(dir) {
  const entries = new Map();
  function walk(current) {
    for (const dirent of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, dirent.name);
      const rel = path.relative(dir, full);
      if (dirent.isDirectory()) {
        entries.set(`${rel}/`, { type: 'dir' });
        walk(full);
      } else {
        const stat = fs.statSync(full);
        entries.set(rel, {
          type: 'file',
          size: stat.size,
          mtimeMs: stat.mtimeMs,
          content: fs.readFileSync(full, 'utf8'),
        });
      }
    }
  }
  walk(dir);
  return entries;
}

function runMonitor(args, options = {}) {
  return spawnSync(process.execPath, [MONITOR_SCRIPT, ...args], {
    encoding: 'utf8',
    timeout: options.timeout || 5000,
    ...options,
  });
}

function writeJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function parseNdjson(stdout) {
  return stdout
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

test('AC1: --once on empty .sdw/state exits 0 with no-active-runs message and empty JSON arrays without writing files', (t) => {
  const root = makeTempProject();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const before = snapshotTree(root);

  const textRes = runMonitor(['--once', '--root', root]);
  assert.equal(textRes.status, 0, `expected exit 0, got ${textRes.status}: ${textRes.stderr}`);
  assert.match(textRes.stdout, /no active runs/i);

  const jsonRes = runMonitor(['--once', '--json', '--root', root]);
  assert.equal(jsonRes.status, 0, `expected exit 0, got ${jsonRes.status}: ${jsonRes.stderr}`);
  const payload = JSON.parse(jsonRes.stdout);
  assert.deepEqual(payload.runs, []);
  assert.deepEqual(payload.batches, []);
  assert.deepEqual(payload.sandboxes, []);

  const after = snapshotTree(root);
  assert.deepEqual(after, before, 'sdw-monitor --once must not create, modify, or delete any file');
});

test('AC1: --once inspects runs, batch manifests, sandbox entries, non-git fallback, and heuristic processes read-only', (t) => {
  const root = makeTempProject();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  writeJson(path.join(root, '.sdw', 'state', 'run-001.state.json'), {
    runId: 'run-001',
    specSlug: '00204-sdw-monitor-readonly-core-and-router',
    status: 'running',
    step: 2,
    branch: 'feature/00204',
    updatedAt: '2026-12-23T06:00:00.000Z',
    tasks: [{ id: 'task-1', status: 'in_progress' }],
    errors: [],
  });

  // Legacy state record missing optional fields (parallelDag, batchId, mode, dagTasks)
  writeJson(path.join(root, '.sdw', 'state', 'run-legacy.state.json'), {
    runId: 'run-legacy',
    status: 'paused',
    step: 1,
    updatedAt: '2026-12-23T05:00:00.000Z',
  });

  // Corrupt / mid-write JSON must emit a warning without aborting other runs
  fs.writeFileSync(path.join(root, '.sdw', 'state', 'run-corrupt.state.json'), '{not valid json', 'utf8');

  writeJson(path.join(root, '.sdw', 'state', 'batch-001.json'), {
    batchId: 'batch-001',
    status: 'running',
    currentIndex: 0,
    updatedAt: '2026-12-23T06:00:00.000Z',
    items: [
      { spec: '00204', status: 'running', error: null },
      { spec: '00205', status: 'pending', error: null },
    ],
  });

  fs.mkdirSync(path.join(root, '.sdw', 'sandbox', 'sbx-001'), { recursive: true });

  const before = snapshotTree(root);

  const res = runMonitor(['--once', '--json', '--root', root]);
  assert.equal(res.status, 0, `expected exit 0, got ${res.status}: ${res.stderr}`);
  const payload = JSON.parse(res.stdout);

  assert.ok(Array.isArray(payload.runs) && payload.runs.length >= 2, 'expected both valid and legacy runs');
  assert.ok(Array.isArray(payload.batches) && payload.batches.length === 1, 'expected batch-001');
  assert.ok(Array.isArray(payload.sandboxes) && payload.sandboxes.length === 1, 'expected sbx-001');
  assert.ok(Array.isArray(payload.warnings) && payload.warnings.length >= 1, 'expected warning for corrupt state file');
  assert.ok(payload.processes && payload.processes.heuristic === true, 'expected heuristic: true on process detection');

  const after = snapshotTree(root);
  assert.deepEqual(after, before, 'sdw-monitor --once must remain strictly read-only');
});

test('AC2: --watch defaults to 10s interval and uses in-memory mtimeMs/size cache', (t) => {
  assert.equal(fs.existsSync(MONITOR_SCRIPT), true, `monitor script must exist at ${MONITOR_SCRIPT}`);
  const monitor = require(MONITOR_SCRIPT);

  // Verify default polling interval is 10 seconds when --interval is omitted
  assert.equal(monitor.DEFAULT_INTERVAL_SECONDS, 10);

  // Verify in-memory mtimeMs/size cache skips re-parsing unchanged files
  const root = makeTempProject();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const stateFile = path.join(root, '.sdw', 'state', 'run-cache.state.json');
  writeJson(stateFile, {
    runId: 'run-cache',
    status: 'running',
    step: 1,
    updatedAt: '2026-12-23T06:00:00.000Z',
  });

  assert.equal(typeof monitor.collectSnapshot, 'function', 'expected collectSnapshot export');
  const cache = new Map();
  const first = monitor.collectSnapshot(root, { cache });
  assert.equal(first.runs.length, 1);

  const stat = fs.statSync(stateFile);
  assert.ok(cache.size >= 1, 'expected cache to record parsed state file');
  const cachedEntry = cache.get(stateFile) || [...cache.values()][0];
  assert.equal(cachedEntry.mtimeMs, stat.mtimeMs);
  assert.equal(cachedEntry.size, stat.size);
});

test('AC3: --ndjson emits structured lifecycle transition events across state changes', async (t) => {
  assert.equal(fs.existsSync(MONITOR_SCRIPT), true, `monitor script must exist at ${MONITOR_SCRIPT}`);
  const root = makeTempProject();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const runFile = path.join(root, '.sdw', 'state', 'run-evt.state.json');
  const batchFile = path.join(root, '.sdw', 'state', 'batch-evt.json');

  const warmupFile = path.join(root, '.sdw', 'state', 'run-warmup.state.json');
  writeJson(warmupFile, {
    runId: 'run-warmup',
    status: 'running',
    step: 1,
    updatedAt: '2026-12-23T06:00:00.000Z',
    tasks: [],
  });

  const child = spawn(
    process.execPath,
    [MONITOR_SCRIPT, '--watch', '--ndjson', '--interval', '0.05', '--root', root],
    { encoding: 'utf8' }
  );

  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (chunk) => {
    stdout += chunk.toString();
  });
  child.stderr.on('data', (chunk) => {
    stderr += chunk.toString();
  });

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const waitForEvents = async (wanted, timeoutMs = 5000) => {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const seen = new Set(parseNdjson(stdout).map((e) => e.event || e.type));
      if (wanted.every((name) => seen.has(name))) return;
      await sleep(25);
    }
  };

  try {
    // Wait until the child has completed its initial baseline poll by toggling
    // run-warmup until step_changed is observed on stdout.
    let warmupStep = 1;
    const warmupDeadline = Date.now() + 8000;
    while (Date.now() < warmupDeadline) {
      const seenWarmup = parseNdjson(stdout).some(
        (e) => (e.event || e.type) === 'step_changed' && e.runId === 'run-warmup'
      );
      if (seenWarmup) break;
      warmupStep += 1;
      writeJson(warmupFile, {
        runId: 'run-warmup',
        status: 'running',
        step: warmupStep,
        updatedAt: `2026-12-23T06:00:${String(warmupStep % 60).padStart(2, '0')}.000Z`,
        tasks: [],
      });
      await sleep(60);
    }

    // 1. run_started + batch started
    writeJson(runFile, {
      runId: 'run-evt',
      status: 'running',
      step: 1,
      updatedAt: '2026-12-23T06:01:00.000Z',
      tasks: [{ id: 't1', status: 'in_progress' }],
    });
    writeJson(batchFile, {
      batchId: 'batch-evt',
      status: 'running',
      currentIndex: 0,
      updatedAt: '2026-12-23T06:01:00.000Z',
      items: [
        { spec: '00204', status: 'running' },
        { spec: '00205', status: 'pending' },
      ],
    });
    await waitForEvents(['run_started']);

    // 2. step_changed + task_completed
    writeJson(runFile, {
      runId: 'run-evt',
      status: 'running',
      step: 2,
      updatedAt: '2026-12-23T06:02:00.000Z',
      tasks: [{ id: 't1', status: 'completed' }],
    });
    await waitForEvents(['step_changed', 'task_completed']);

    // 3. run_paused
    writeJson(runFile, {
      runId: 'run-evt',
      status: 'paused',
      step: 2,
      updatedAt: '2026-12-23T06:03:00.000Z',
      tasks: [{ id: 't1', status: 'completed' }],
    });
    await waitForEvents(['run_paused']);

    // 4. run_failed + batch_advanced
    writeJson(runFile, {
      runId: 'run-evt',
      status: 'failed',
      step: 2,
      updatedAt: '2026-12-23T06:04:00.000Z',
      tasks: [{ id: 't1', status: 'completed' }],
    });
    writeJson(batchFile, {
      batchId: 'batch-evt',
      status: 'running',
      currentIndex: 1,
      updatedAt: '2026-12-23T06:04:00.000Z',
      items: [
        { spec: '00204', status: 'failed' },
        { spec: '00205', status: 'running' },
      ],
    });
    await waitForEvents(['run_failed', 'batch_advanced']);

    // 5. run_finished (failure-after-completion / retry sequence) + batch_finished
    writeJson(runFile, {
      runId: 'run-evt',
      status: 'completed',
      step: 8,
      updatedAt: '2026-12-23T06:05:00.000Z',
      tasks: [{ id: 't1', status: 'completed' }],
    });
    writeJson(batchFile, {
      batchId: 'batch-evt',
      status: 'completed',
      currentIndex: 1,
      updatedAt: '2026-12-23T06:05:00.000Z',
      items: [
        { spec: '00204', status: 'completed' },
        { spec: '00205', status: 'completed' },
      ],
    });
    await waitForEvents(['run_finished', 'batch_finished']);
  } finally {
    child.kill('SIGTERM');
    await new Promise((resolve) => child.once('exit', resolve));
  }

  const events = parseNdjson(stdout);
  const eventTypes = new Set(events.map((e) => e.event || e.type));

  const required = [
    'run_started',
    'step_changed',
    'task_completed',
    'run_paused',
    'run_failed',
    'run_finished',
    'batch_advanced',
    'batch_finished',
  ];
  for (const name of required) {
    assert.ok(eventTypes.has(name), `expected event "${name}" in [${[...eventTypes].join(', ')}] (stderr: ${stderr})`);
  }
  for (const evt of events) {
    assert.ok(typeof evt.timestamp === 'string' && evt.timestamp.length > 0, 'every event must have an ISO timestamp');
  }
});

test('AC4: --until <event> emits the requested event and exits 0 when observed', async (t) => {
  const root = makeTempProject();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const runFile = path.join(root, '.sdw', 'state', 'run-until.state.json');
  writeJson(runFile, {
    runId: 'run-until',
    status: 'running',
    step: 1,
    updatedAt: '2026-12-23T06:00:00.000Z',
    tasks: [],
  });

  const child = spawn(
    process.execPath,
    [MONITOR_SCRIPT, '--until', 'run_finished', '--interval', '0.05', '--timeout-ms', '8000', '--root', root],
    { encoding: 'utf8' }
  );

  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (chunk) => {
    stdout += chunk.toString();
  });
  child.stderr.on('data', (chunk) => {
    stderr += chunk.toString();
  });

  const exitPromise = new Promise((resolve) => {
    child.once('exit', (code, signal) => resolve({ code, signal }));
  });

  const writeTimer = setTimeout(() => {
    writeJson(runFile, {
      runId: 'run-until',
      status: 'completed',
      step: 8,
      updatedAt: '2026-12-23T06:05:00.000Z',
      tasks: [],
    });
  }, 800);

  const { code, signal } = await exitPromise;
  clearTimeout(writeTimer);
  assert.equal(signal, null, `expected clean exit, got signal ${signal}`);
  assert.equal(code, 0, `expected exit 0, got ${code}: ${stderr}`);

  const event = JSON.parse(stdout.trim());
  assert.equal(event.event, 'run_finished');
  assert.equal(event.runId, 'run-until');
  assert.ok(typeof event.timestamp === 'string' && event.timestamp.length > 0);
});

test('AC5: --until <event> with --timeout-ms exits non-zero without hanging when event never occurs', async (t) => {
  const root = makeTempProject();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const start = Date.now();
  const child = spawn(
    process.execPath,
    [MONITOR_SCRIPT, '--until', 'batch_finished', '--interval', '0.05', '--timeout-ms', '250', '--root', root],
    { encoding: 'utf8' }
  );

  let stderr = '';
  child.stderr.on('data', (chunk) => {
    stderr += chunk.toString();
  });

  const { code, signal } = await new Promise((resolve) => {
    child.once('exit', (c, s) => resolve({ code: c, signal: s }));
  });
  const elapsed = Date.now() - start;

  assert.equal(signal, null, `expected clean non-zero exit, got signal ${signal}`);
  assert.equal(code, 124, `expected timeout exit code 124, got ${code}`);
  assert.match(stderr, /Timed out/i);
  assert.ok(elapsed < 3000, `expected prompt timeout exit, took ${elapsed}ms`);
});

test('AC6: --once --json emits valid pure JSON with runs, batches, git snapshot, sandboxes, and heuristic process hints', (t) => {
  const root = makeTempProject();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  writeJson(path.join(root, '.sdw', 'state', 'run-json.state.json'), {
    runId: 'run-json',
    specSlug: '00204-sdw-monitor-readonly-core-and-router',
    status: 'running',
    step: 3,
    branch: 'feature/00204',
    updatedAt: '2026-12-23T06:10:00.000Z',
    tasks: [{ id: 'task-1', status: 'completed' }],
    errors: [],
  });
  writeJson(path.join(root, '.sdw', 'state', 'batch-json.json'), {
    batchId: 'batch-json',
    status: 'running',
    currentIndex: 0,
    updatedAt: '2026-12-23T06:10:00.000Z',
    items: [{ spec: '00204', status: 'running', error: null }],
  });
  fs.mkdirSync(path.join(root, '.sdw', 'sandbox', 'sbx-json'), { recursive: true });

  const res = runMonitor(['--once', '--json', '--root', root]);
  assert.equal(res.status, 0, `expected exit 0, got ${res.status}: ${res.stderr}`);
  assert.equal(res.stderr, '', 'expected pure JSON output with empty stderr');

  const payload = JSON.parse(res.stdout);
  assert.ok(Array.isArray(payload.runs) && payload.runs.length === 1);
  assert.equal(payload.runs[0].runId, 'run-json');
  assert.ok(Array.isArray(payload.batches) && payload.batches.length === 1);
  assert.equal(payload.batches[0].batchId, 'batch-json');
  assert.ok(payload.git && typeof payload.git === 'object');
  assert.equal(payload.git.available, false);
  assert.deepEqual(payload.git.dirtyFiles, []);
  assert.ok(Array.isArray(payload.sandboxes) && payload.sandboxes.length === 1);
  assert.equal(payload.sandboxes[0].name, 'sbx-json');
  assert.ok(payload.processes && payload.processes.heuristic === true);
});

test('AC7: rejects non-positive/non-numeric --interval and unknown --until event with exit 1 and actionable stderr', (t) => {
  const root = makeTempProject();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const cases = [
    ['--interval', '0', '--root', root],
    ['--interval', '-5', '--root', root],
    ['--interval', 'abc', '--root', root],
    ['--until', 'unknown_event', '--root', root],
  ];

  for (const args of cases) {
    const res = runMonitor(args);
    assert.equal(
      res.status,
      1,
      `expected exit 1 for [${args.join(' ')}], got ${res.status} (stdout: ${res.stdout}, stderr: ${res.stderr})`
    );
    assert.ok(
      res.stderr.trim().length > 0,
      `expected actionable error message on stderr for [${args.join(' ')}]`
    );
  }
});

test('AC8: sdw-router routes explicit sdw-monitor and natural-language monitoring queries to sdw-monitor', () => {
  const routerScript = path.resolve(__dirname, '../skills/sdw-router/scripts/sdw_router.cjs');
  const queries = [
    'sdw-monitor',
    'monitor running sdw-run sessions',
    'monitor active sdw-batch queues',
  ];

  for (const query of queries) {
    const res = spawnSync(process.execPath, [routerScript, 'route', query, '--json'], {
      encoding: 'utf8',
      timeout: 5000,
    });
    assert.equal(res.status, 0, `expected router exit 0 for "${query}", got ${res.status}: ${res.stderr}`);
    const payload = JSON.parse(res.stdout);
    assert.equal(
      payload.targetSkill,
      'sdw-monitor',
      `expected router to select sdw-monitor for "${query}", got ${JSON.stringify(payload)}`
    );
  }
});

test('CR-001 regression: normalizeRun prefers live steps[4].tasks over static dagTasks and falls back startedAt to createdAt', (t) => {
  const monitor = require(MONITOR_SCRIPT);
  const root = makeTempProject();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const runFile = path.join(root, '.sdw', 'state', 'run-real.state.json');
  const dispatchedAt = '2026-12-23T06:20:00.000Z';
  const createdAt = '2026-12-23T06:15:00.000Z';

  writeJson(runFile, {
    runId: 'run-real',
    specSlug: '00204-real',
    status: 'running',
    currentStep: 4,
    createdAt,
    updatedAt: '2026-12-23T06:21:00.000Z',
    dagTasks: [
      { id: 'task-1', title: 'Static Title 1', status: 'pending', dependencies: [], targetFiles: ['a.cjs'] },
      { id: 'task-2', title: 'Static Title 2', status: 'pending', dependencies: ['task-1'], targetFiles: ['b.cjs'] },
    ],
    steps: {
      4: {
        tasks: {
          'task-1': { status: 'completed', dispatchedAt: '2026-12-23T06:16:00.000Z' },
          'task-2': { status: 'in_progress', dispatchedAt },
        },
      },
    },
  });

  const snap1 = monitor.collectSnapshot(root, { skipGit: true, skipProcesses: true });
  assert.equal(snap1.runs.length, 1);
  const run1 = snap1.runs[0];
  assert.equal(run1.startedAt, createdAt, 'startedAt must fall back to createdAt');
  const byId1 = new Map(run1.tasks.map((task) => [task.id, task]));
  assert.equal(byId1.get('task-1').status, 'completed', 'live steps[4].tasks status must win over static dagTasks pending');
  assert.equal(byId1.get('task-1').title, 'Static Title 1', 'metadata from dagTasks should be preserved');
  assert.equal(byId1.get('task-2').status, 'in_progress');
  assert.equal(byId1.get('task-2').startedAt, dispatchedAt);
  assert.ok(typeof run1.dispatchedTaskAgeMs === 'number' && run1.dispatchedTaskAgeMs >= 0, 'dispatchedTaskAgeMs must reflect in_progress task');

  writeJson(runFile, {
    runId: 'run-real',
    specSlug: '00204-real',
    status: 'running',
    currentStep: 4,
    createdAt,
    updatedAt: '2026-12-23T06:22:00.000Z',
    dagTasks: [
      { id: 'task-1', title: 'Static Title 1', status: 'pending', dependencies: [], targetFiles: ['a.cjs'] },
      { id: 'task-2', title: 'Static Title 2', status: 'pending', dependencies: ['task-1'], targetFiles: ['b.cjs'] },
    ],
    steps: {
      4: {
        tasks: {
          'task-1': { status: 'completed', dispatchedAt: '2026-12-23T06:16:00.000Z' },
          'task-2': { status: 'completed', dispatchedAt },
        },
      },
    },
  });

  const snap2 = monitor.collectSnapshot(root, { skipGit: true, skipProcesses: true });
  const events = monitor.diffSnapshots(snap1, snap2);
  const completed = events.find((e) => e.event === 'task_completed' && e.taskId === 'task-2');
  assert.ok(completed, `expected task_completed for task-2, got ${JSON.stringify(events)}`);
});

test('CR-002 regression: transient parse error preserves prior run/batch snapshot and avoids spurious run_started on recovery', (t) => {
  const monitor = require(MONITOR_SCRIPT);
  const root = makeTempProject();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const runFile = path.join(root, '.sdw', 'state', 'run-transient.state.json');
  const batchFile = path.join(root, '.sdw', 'state', 'batch-transient.json');
  const cache = new Map();

  writeJson(runFile, {
    runId: 'run-transient',
    status: 'running',
    currentStep: 2,
    updatedAt: '2026-12-23T06:00:00.000Z',
    dagTasks: [],
  });
  writeJson(batchFile, {
    batchId: 'batch-transient',
    status: 'running',
    currentIndex: 0,
    updatedAt: '2026-12-23T06:00:00.000Z',
    items: [{ spec: 'a', status: 'running' }, { spec: 'b', status: 'pending' }],
  });

  const prev = monitor.collectSnapshot(root, { cache, skipGit: true, skipProcesses: true });
  assert.equal(prev.runs.length, 1);
  assert.equal(prev.batches.length, 1);

  // Simulate mid-write truncation for both run and batch files
  fs.writeFileSync(runFile, '{"runId":"run-transient",', 'utf8');
  fs.writeFileSync(batchFile, '{"batchId":"batch-transient",', 'utf8');
  const midRaw = monitor.collectSnapshot(root, { cache, skipGit: true, skipProcesses: true });
  const mid = monitor.preserveTransientMissing(prev, midRaw);
  assert.equal(mid.runs.length, 1, 'prior run must be preserved during transient parse error');
  assert.equal(mid.batches.length, 1, 'prior batch must be preserved during transient parse error');
  assert.deepEqual(monitor.diffSnapshots(prev, mid), [], 'no spurious events during transient parse error');

  // Recover with step and batch index transitions
  writeJson(runFile, {
    runId: 'run-transient',
    status: 'running',
    currentStep: 3,
    updatedAt: '2026-12-23T06:01:00.000Z',
    dagTasks: [],
  });
  writeJson(batchFile, {
    batchId: 'batch-transient',
    status: 'running',
    currentIndex: 1,
    updatedAt: '2026-12-23T06:01:00.000Z',
    items: [{ spec: 'a', status: 'completed' }, { spec: 'b', status: 'running' }],
  });
  const recoveredRaw = monitor.collectSnapshot(root, { cache, skipGit: true, skipProcesses: true });
  const recovered = monitor.preserveTransientMissing(mid, recoveredRaw);
  const events = monitor.diffSnapshots(mid, recovered);
  const types = events.map((e) => e.event);
  assert.ok(!types.includes('run_started'), `must not emit spurious run_started on recovery, got ${JSON.stringify(events)}`);
  assert.ok(types.includes('step_changed'), `expected step_changed across recovery, got ${JSON.stringify(events)}`);
  assert.ok(types.includes('batch_advanced'), `expected batch_advanced across recovery, got ${JSON.stringify(events)}`);

  // Removing the files cleanly drops them (no warning emitted)
  fs.unlinkSync(runFile);
  fs.unlinkSync(batchFile);
  const afterDelete = monitor.preserveTransientMissing(
    recovered,
    monitor.collectSnapshot(root, { cache, skipGit: true, skipProcesses: true })
  );
  assert.equal(afterDelete.runs.length, 0);
  assert.equal(afterDelete.batches.length, 0);
});

test('CR-003 regression: --until and --watch --ndjson skip blocking git and ps subprocesses', async (t) => {
  const root = makeTempProject();
  const fakeBin = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-monitor-fakebin-'));
  const callLog = path.join(fakeBin, 'calls.log');
  t.after(() => {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(fakeBin, { recursive: true, force: true });
  });

  if (process.platform === 'win32') return;
  for (const tool of ['git', 'ps']) {
    const toolPath = path.join(fakeBin, tool);
    fs.writeFileSync(toolPath, `#!/bin/sh\necho "${tool} $*" >> "${callLog}"\nexit 0\n`, { mode: 0o755 });
  }
  const env = { ...process.env, PATH: `${fakeBin}:${process.env.PATH}` };

  // --until timeout run
  const untilRes = runMonitor(
    ['--until', 'batch_finished', '--interval', '0.05', '--timeout-ms', '200', '--root', root],
    { env }
  );
  assert.equal(untilRes.status, 124);
  assert.equal(fs.existsSync(callLog), false, '--until must not invoke git or ps');

  // --watch --ndjson run
  const child = spawn(
    process.execPath,
    [MONITOR_SCRIPT, '--watch', '--ndjson', '--interval', '0.05', '--root', root],
    { env }
  );
  await new Promise((resolve) => setTimeout(resolve, 180));
  child.kill('SIGTERM');
  await new Promise((resolve) => child.once('exit', resolve));
  assert.equal(fs.existsSync(callLog), false, '--watch --ndjson must not invoke git or ps');
});

test('CR-006 regression: cache skips re-parsing unchanged files, invalidates on rewrite, and timer delays are clamped', (t) => {
  const monitor = require(MONITOR_SCRIPT);
  const root = makeTempProject();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  assert.equal(monitor.clampTimerMs(9999999999), 2147483647);
  assert.equal(monitor.clampTimerMs(5, 10), 10);
  assert.equal(monitor.clampTimerMs(150), 150);

  const stateFile = path.join(root, '.sdw', 'state', 'run-cache-hit.state.json');
  writeJson(stateFile, {
    runId: 'run-cache-hit',
    status: 'running',
    step: 1,
    updatedAt: '2026-12-23T06:00:00.000Z',
  });

  const cache = new Map();
  const snap1 = monitor.collectSnapshot(root, { cache, skipGit: true, skipProcesses: true });
  const snap2 = monitor.collectSnapshot(root, { cache, skipGit: true, skipProcesses: true });
  assert.strictEqual(snap2.runs[0], snap1.runs[0], 'unchanged file must return cached object without re-parsing');

  writeJson(stateFile, {
    runId: 'run-cache-hit',
    status: 'running',
    step: 2,
    updatedAt: '2026-12-23T06:01:00.000Z',
  });
  const snap3 = monitor.collectSnapshot(root, { cache, skipGit: true, skipProcesses: true });
  assert.notStrictEqual(snap3.runs[0], snap1.runs[0], 'rewritten file must invalidate cache');
  assert.equal(snap3.runs[0].step, 2);

  t.test('00515 AC7 / NS6 / INV4 / INV5 / INV6: monitor surfaces dispatchChannel and computes host-subagent staleness by timeout or step advance without PID checks', () => {
    const monRoot = makeTempProject();
    try {
      const stateDir = path.join(monRoot, '.sdw', 'state');
      const runnerDir = path.join(stateDir, 'runner');
      fs.mkdirSync(runnerDir, { recursive: true });
      const deadPid = spawnSync(process.execPath, ['-e', 'process.exit(0)']).pid;
      const nowIso = new Date().toISOString();
      const pastIso = new Date(Date.now() - 20000).toISOString();

      writeJson(path.join(stateDir, 'run-00515.state.json'), {
        runId: 'run-00515',
        status: 'running',
        step: 5,
        updatedAt: nowIso,
        steps: {
          4: { status: 'completed', tasks: {} },
          5: { status: 'awaiting_judgment' }
        }
      });

      writeJson(path.join(runnerDir, 'native-awaited.json'), {
        dispatchId: 'native-awaited',
        dispatchChannel: 'host-subagent',
        status: 'native_dispatched',
        role: 'judge',
        agent: 'opencode',
        runId: 'run-00515',
        step: 5,
        startedAt: nowIso,
        timeoutMs: 60000
      });
      writeJson(path.join(runnerDir, 'native-timeout.json'), {
        dispatchId: 'native-timeout',
        dispatchChannel: 'host-subagent',
        status: 'native_dispatched',
        role: 'judge',
        agent: 'opencode',
        runId: 'run-00515',
        step: 5,
        startedAt: pastIso,
        timeoutMs: 1000
      });
      writeJson(path.join(runnerDir, 'native-advanced.json'), {
        dispatchId: 'native-advanced',
        dispatchChannel: 'host-subagent',
        status: 'native_dispatched',
        role: 'implement',
        agent: 'opencode',
        runId: 'run-00515',
        step: 4,
        startedAt: nowIso,
        timeoutMs: 60000
      });
      writeJson(path.join(runnerDir, 'native-dead-pid.json'), {
        dispatchId: 'native-dead-pid',
        dispatchChannel: 'host-subagent',
        status: 'native_dispatched',
        role: 'judge',
        agent: 'opencode',
        runId: 'run-00515',
        step: 5,
        pid: deadPid,
        pgid: deadPid,
        startedAt: nowIso,
        timeoutMs: 60000
      });
      writeJson(path.join(runnerDir, 'native-completed.json'), {
        dispatchId: 'native-completed',
        dispatchChannel: 'host-subagent',
        status: 'completed',
        role: 'implement',
        agent: 'opencode',
        runId: 'run-00515',
        step: 4,
        startedAt: pastIso,
        endedAt: pastIso,
        timeoutMs: 1000
      });

      const origKill = process.kill;
      const killCalls = [];
      let nativeSnap;
      process.kill = (pid, sig) => {
        killCalls.push({ pid, sig });
        return origKill.call(process, pid, sig);
      };
      try {
        nativeSnap = monitor.collectSnapshot(monRoot, { stateDir, skipGit: true, skipProcesses: true });
      } finally {
        process.kill = origKill;
      }

      assert.equal(killCalls.length, 0,
        `NS6 / INV4: monitor must not call process.kill for host-subagent records; got=${JSON.stringify(killCalls)}`);
      const byId = new Map(nativeSnap.runners.map((r) => [r.dispatchId, r]));
      assert.equal(byId.get('native-awaited').dispatchChannel, 'host-subagent');
      assert.equal(byId.get('native-awaited').stale, false, 'awaited non-expired native record must not be stale');
      assert.equal(byId.get('native-timeout').dispatchChannel, 'host-subagent');
      assert.equal(byId.get('native-timeout').stale, true, 'NS6: timed-out native record must be marked stale');
      assert.equal(byId.get('native-advanced').dispatchChannel, 'host-subagent');
      assert.equal(byId.get('native-advanced').stale, true, 'INV6: native record from advanced step must be marked stale');
      assert.equal(byId.get('native-dead-pid').stale, false, 'INV4: dead PID on host-subagent record must be ignored');
      assert.equal(byId.get('native-completed').stale, false, 'completed native record must not be stale');

      // INV5: legacy runner record without dispatchChannel reads as cli-runner and keeps PID stale logic.
      writeJson(path.join(runnerDir, 'legacy-cli.json'), {
        dispatchId: 'legacy-cli',
        status: 'running',
        role: 'implement',
        agent: 'opencode',
        pid: deadPid,
        pgid: deadPid,
        startedAt: nowIso,
        timeoutMs: 60000
      });
      const mixedSnap = monitor.collectSnapshot(monRoot, { stateDir, skipGit: true, skipProcesses: true });
      const legacy = mixedSnap.runners.find((r) => r.dispatchId === 'legacy-cli');
      assert.ok(legacy, 'legacy record must appear in monitor snapshot');
      assert.equal(legacy.dispatchChannel, 'cli-runner', 'INV5: legacy record without dispatchChannel must read as cli-runner');
      assert.equal(legacy.stale, true, 'INV5: legacy cli-runner record with dead PID must be stale');

      const table = monitor.formatTable(mixedSnap);
      assert.ok(table.includes('host-subagent'), `formatTable must surface host-subagent channel; got:\n${table}`);
      assert.ok(table.includes('cli-runner'), `formatTable must surface cli-runner channel; got:\n${table}`);
    } finally {
      fs.rmSync(monRoot, { recursive: true, force: true });
    }
  });

  t.test('00515 INV6 / AC9: monitor reports failed host-subagent record non-stale and leaves runner records read-only with no fallback records', () => {
    const monRoot = makeTempProject();
    try {
      const stateDir = path.join(monRoot, '.sdw', 'state');
      const runnerDir = path.join(stateDir, 'runner');
      fs.mkdirSync(runnerDir, { recursive: true });
      const nowIso = new Date().toISOString();
      const pastIso = new Date(Date.now() - 20000).toISOString();

      writeJson(path.join(stateDir, 'run-00515-fail.state.json'), {
        runId: 'run-00515-fail',
        status: 'failed',
        step: 5,
        updatedAt: nowIso,
        steps: {
          4: { status: 'completed', tasks: {} },
          5: { status: 'reimplementation_needed' }
        }
      });

      const failedPath = path.join(runnerDir, 'native-failed.json');
      writeJson(failedPath, {
        dispatchId: 'native-failed',
        dispatchChannel: 'host-subagent',
        status: 'failed',
        role: 'judge',
        agent: 'opencode',
        runId: 'run-00515-fail',
        step: 4,
        startedAt: pastIso,
        endedAt: pastIso,
        timeoutMs: 1000
      });
      const beforeBytes = fs.readFileSync(failedPath, 'utf8');

      const origKill = process.kill;
      const killCalls = [];
      let snap;
      process.kill = (pid, sig) => {
        killCalls.push({ pid, sig });
        return origKill.call(process, pid, sig);
      };
      try {
        snap = monitor.collectSnapshot(monRoot, { stateDir, skipGit: true, skipProcesses: true });
      } finally {
        process.kill = origKill;
      }

      assert.equal(killCalls.length, 0, 'INV6 / AC9: monitor must never call process.kill on failed host-subagent records');
      assert.equal(snap.runners.length, 1, 'AC9 / INV6: monitor must not synthesize fallback cli-runner records');
      assert.equal(snap.runners[0].dispatchId, 'native-failed');
      assert.equal(snap.runners[0].dispatchChannel, 'host-subagent');
      assert.equal(snap.runners[0].status, 'failed');
      assert.equal(snap.runners[0].stale, false, 'failed terminal host-subagent record must not be marked stale');
      assert.equal(fs.readFileSync(failedPath, 'utf8'), beforeBytes, 'monitor must treat runner records as read-only');
    } finally {
      fs.rmSync(monRoot, { recursive: true, force: true });
    }
  });
});
