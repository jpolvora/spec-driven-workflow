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
  const waitForEvents = async (wanted, timeoutMs = 2000) => {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const seen = new Set(parseNdjson(stdout).map((e) => e.event || e.type));
      if (wanted.every((name) => seen.has(name))) return;
      await sleep(25);
    }
  };

  try {
    await sleep(120);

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
    [MONITOR_SCRIPT, '--until', 'run_finished', '--interval', '0.05', '--timeout-ms', '3000', '--root', root],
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

  setTimeout(() => {
    writeJson(runFile, {
      runId: 'run-until',
      status: 'completed',
      step: 8,
      updatedAt: '2026-12-23T06:05:00.000Z',
      tasks: [],
    });
  }, 150);

  const { code, signal } = await exitPromise;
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
