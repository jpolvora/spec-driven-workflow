'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const EMITTER_PATH = path.resolve(
  __dirname,
  '../skills/sdw-monitor/scripts/error_event_emitter.cjs',
);
const MONITOR_PATH = path.resolve(
  __dirname,
  '../skills/sdw-monitor/scripts/sdw_monitor.cjs',
);
const STATE_MANAGER_PATH = path.resolve(
  __dirname,
  '../skills/sdw-run/scripts/state_manager.cjs',
);

function makeTempStateDir() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-monitor-capture-test-'));
  const stateDir = path.join(root, '.sdw', 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  return { root, stateDir };
}

function listFilesRecursive(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFilesRecursive(full));
    } else {
      results.push(path.relative(dir, full));
    }
  }
  return results.sort();
}

function findDeadPid() {
  const candidate = 999999;
  try {
    process.kill(candidate, 0);
    return 2147483647;
  } catch (err) {
    if (err && err.code === 'ESRCH') return candidate;
    return 2147483647;
  }
}

function withEnv(vars, fn) {
  const previous = {};
  for (const [key, value] of Object.entries(vars)) {
    previous[key] = Object.prototype.hasOwnProperty.call(process.env, key)
      ? process.env[key]
      : undefined;
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
  try {
    return fn();
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  }
}

test('AC1: inactive emission is a fail-open no-op that writes zero files', (t) => {
  const { root, stateDir } = makeTempStateDir();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const emitter = require(EMITTER_PATH);
  assert.equal(typeof emitter.emitErrorEvent, 'function');
  assert.equal(typeof emitter.resolveEventsFile, 'function');

  withEnv({ SDW_MONITOR_EVENTS_FILE: undefined }, () => {
    const resolved = emitter.resolveEventsFile({ stateDir });
    assert.equal(resolved, null);

    const emitted = emitter.emitErrorEvent(
      {
        skill: 'sdw-run',
        eventType: 'step_failure',
        severity: 'error',
        category: 'step_failure',
        message: 'simulated failure while inactive',
      },
      { stateDir },
    );
    assert.equal(emitted, false);
  });

  assert.deepEqual(listFilesRecursive(stateDir), []);
});

test('AC2: SDW_MONITOR_EVENTS_FILE takes precedence over live-PID sentinel', (t) => {
  const { root, stateDir } = makeTempStateDir();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const envEventsFile = path.join(stateDir, 'monitor-events', 'env-target.ndjson');
  const sentinelEventsFile = path.join(stateDir, 'monitor-events', 'sentinel-target.ndjson');
  const sentinelPath = path.join(stateDir, 'monitor-capture.active.json');

  fs.writeFileSync(
    sentinelPath,
    JSON.stringify({
      pid: process.pid,
      eventsFile: sentinelEventsFile,
      startedAt: '2026-12-23T00:00:00.000Z',
    }),
    'utf8',
  );

  const emitter = require(EMITTER_PATH);

  withEnv({ SDW_MONITOR_EVENTS_FILE: envEventsFile }, () => {
    const resolved = emitter.resolveEventsFile({ stateDir });
    assert.equal(resolved, envEventsFile);

    const emitted = emitter.emitErrorEvent(
      {
        skill: 'sdw-run',
        eventType: 'step_failure',
        severity: 'error',
        category: 'step_failure',
        message: 'routed to env file',
        runId: 'run-ac2',
      },
      { stateDir },
    );
    assert.equal(emitted, true);
  });

  assert.equal(fs.existsSync(envEventsFile), true);
  assert.equal(fs.existsSync(sentinelEventsFile), false);

  const lines = fs
    .readFileSync(envEventsFile, 'utf8')
    .split('\n')
    .filter(Boolean);
  assert.equal(lines.length, 1);

  const record = JSON.parse(lines[0]);
  assert.equal(record.skill, 'sdw-run');
  assert.equal(record.category, 'step_failure');
  assert.equal(record.message, 'routed to env file');
  assert.equal(record.runId, 'run-ac2');
});

test('AC3: dead-PID sentinel is ignored and emits zero writes', (t) => {
  const { root, stateDir } = makeTempStateDir();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const deadPid = findDeadPid();
  const sentinelEventsFile = path.join(stateDir, 'monitor-events', 'dead-pid.ndjson');
  const sentinelPath = path.join(stateDir, 'monitor-capture.active.json');

  fs.writeFileSync(
    sentinelPath,
    JSON.stringify({
      pid: deadPid,
      eventsFile: sentinelEventsFile,
      startedAt: '2026-12-23T00:00:00.000Z',
    }),
    'utf8',
  );

  const emitter = require(EMITTER_PATH);

  withEnv({ SDW_MONITOR_EVENTS_FILE: undefined }, () => {
    const resolved = emitter.resolveEventsFile({ stateDir });
    assert.equal(resolved, null);

    const emitted = emitter.emitErrorEvent(
      {
        skill: 'sdw-batch',
        eventType: 'warning',
        severity: 'warning',
        category: 'warning',
        message: 'must not write to dead-pid sentinel',
      },
      { stateDir },
    );
    assert.equal(emitted, false);
  });

  assert.equal(fs.existsSync(sentinelEventsFile), false);
  assert.deepEqual(listFilesRecursive(stateDir), ['monitor-capture.active.json']);
});

test('AC3: invalid JSON sentinel is ignored and emits zero writes', (t) => {
  const { root, stateDir } = makeTempStateDir();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const sentinelPath = path.join(stateDir, 'monitor-capture.active.json');
  fs.writeFileSync(sentinelPath, '{not valid json', 'utf8');

  const emitter = require(EMITTER_PATH);

  withEnv({ SDW_MONITOR_EVENTS_FILE: undefined }, () => {
    const resolved = emitter.resolveEventsFile({ stateDir });
    assert.equal(resolved, null);

    const emitted = emitter.emitErrorEvent(
      {
        skill: 'sdw-spec',
        eventType: 'skill_anomaly',
        severity: 'error',
        category: 'skill_anomaly',
        message: 'must not write for corrupt sentinel',
      },
      { stateDir },
    );
    assert.equal(emitted, false);
  });

  assert.deepEqual(listFilesRecursive(stateDir), ['monitor-capture.active.json']);
});

test('AC4: --once --capture-errors exits 1 before creating sentinel or output file', (t) => {
  const { root, stateDir } = makeTempStateDir();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const captureOut = path.join(stateDir, 'monitor-events', 'once-rejected.ndjson');
  const result = spawnSync(
    process.execPath,
    [
      MONITOR_PATH,
      '--once',
      '--capture-errors',
      '--state-dir',
      stateDir,
      '--capture-out',
      captureOut,
    ],
    { encoding: 'utf8' },
  );

  assert.equal(result.status, 1);
  assert.match(result.stderr, /--capture-errors.*--once/i);
  assert.match(result.stderr, /--watch|--until/i);
  assert.equal(fs.existsSync(captureOut), false);
  assert.equal(fs.existsSync(path.join(stateDir, 'monitor-capture.active.json')), false);
});

test('AC5: capture session appends deduplicated, secret-redacted state/batch/state_unreadable events without mutating state', (t) => {
  const { root, stateDir } = makeTempStateDir();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const stateFile = path.join(stateDir, 'run-ac5.state.json');
  const batchFile = path.join(stateDir, 'batch-ac5.json');
  const corruptFile = path.join(stateDir, 'run-corrupt.state.json');
  const rawState = JSON.stringify({
    runId: 'run-ac5',
    specSlug: '00205-test',
    status: 'failed',
    step: 4,
    errors: [
      {
        step: 4,
        timestamp: '2026-12-23T00:00:01.000Z',
        error: 'push failed with GITHUB_TOKEN=ghp_1234567890abcdef and Bearer secret-tok',
        stepFailure: true,
      },
    ],
  });
  const rawBatch = JSON.stringify({
    batchId: 'batch-ac5',
    status: 'completed_with_errors',
    items: [
      {
        spec: '00205-test',
        status: 'failed',
        runId: 'run-ac5',
        error: 'batch item error attempt 1',
      },
    ],
  });
  fs.writeFileSync(stateFile, rawState, 'utf8');
  fs.writeFileSync(batchFile, rawBatch, 'utf8');
  fs.writeFileSync(corruptFile, '{bad json', 'utf8');

  const captureOut = path.join(stateDir, 'monitor-events', 'ac5.ndjson');
  const monitor = require(MONITOR_PATH);
  const writablePath = monitor.ensureCaptureFileWritable(captureOut);
  const session = monitor.createCaptureSession(writablePath);

  const emptyPrev = { runs: [], batches: [], warnings: [] };
  const snap1 = monitor.collectSnapshot(root, {
    stateDir,
    skipGit: true,
    skipProcesses: true,
  });

  // First diff appends run error, batch error, and state_unreadable.
  session.diffSnapshotErrors(emptyPrev, snap1);
  // Exact replay of same snapshot must be deduplicated.
  session.diffSnapshotErrors(emptyPrev, snap1);

  // Distinct retry attempt must be preserved as a separate record.
  const snap2 = {
    ...snap1,
    timestamp: '2026-12-23T00:00:05.000Z',
    runs: snap1.runs.map((r) => ({
      ...r,
      errors: [
        ...r.errors,
        {
          step: 4,
          timestamp: '2026-12-23T00:00:05.000Z',
          error: 'retry attempt 2 distinct failure',
          stepFailure: true,
        },
      ],
    })),
  };
  session.diffSnapshotErrors(snap1, snap2);

  const records = fs
    .readFileSync(writablePath, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));

  assert.equal(records.length, 4);

  const runErr = records.find((r) => r.skill === 'sdw-run' && r.runId === 'run-ac5' && /push failed/.test(r.message));
  assert.ok(runErr, 'expected redacted run error event');
  assert.equal(runErr.message.includes('ghp_1234567890abcdef'), false);
  assert.equal(runErr.message.includes('secret-tok'), false);

  const batchErr = records.find((r) => r.skill === 'sdw-batch' && r.batchId === 'batch-ac5');
  assert.ok(batchErr, 'expected batch error event');
  assert.equal(batchErr.message, 'batch item error attempt 1');

  const corruptErr = records.find((r) => r.category === 'state_unreadable');
  assert.ok(corruptErr, 'expected state_unreadable event');
  assert.match(corruptErr.message, /Failed to parse run-corrupt\.state\.json/);

  const retryErr = records.find((r) => r.message === 'retry attempt 2 distinct failure');
  assert.ok(retryErr, 'expected distinct retry attempt event');

  // Verify run/batch/corrupt state files were not mutated.
  assert.equal(fs.readFileSync(stateFile, 'utf8'), rawState);
  assert.equal(fs.readFileSync(batchFile, 'utf8'), rawBatch);
  assert.equal(fs.readFileSync(corruptFile, 'utf8'), '{bad json');
});

test('AC6: state_manager emits superseded step_failure events before pruning in updateStepState', (t) => {
  const { root, stateDir } = makeTempStateDir();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const eventsFile = path.join(stateDir, 'monitor-events', 'ac6-update.ndjson');
  const stateManager = require(STATE_MANAGER_PATH);

  withEnv({ SDW_MONITOR_EVENTS_FILE: eventsFile }, () => {
    const created = stateManager.createRunState({ root, slug: '00205-test', specPath: '.sdw/specs/00205-test.md' });
    const runId = created.runId;
    stateManager.recordError(root, runId, 3, 'transient step 3 failure');
    const updated = stateManager.updateStepState(root, runId, 3, 'completed');

    // Superseded error must be pruned from state.errors.
    assert.equal(
      updated.errors.some((e) => e.error === 'transient step 3 failure'),
      false,
    );
  });

  assert.equal(fs.existsSync(eventsFile), true);
  const records = fs
    .readFileSync(eventsFile, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));

  const superseded = records.find(
    (r) => r.category === 'step_failure' && r.message === 'transient step 3 failure',
  );
  assert.ok(superseded, 'expected superseded step_failure event to be emitted before pruning');
  assert.equal(superseded.step, 3);
});

test('AC6: state_manager emits superseded step_failure events before pruning in reconcileCompletedState', (t) => {
  const { root, stateDir } = makeTempStateDir();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const eventsFile = path.join(stateDir, 'monitor-events', 'ac6-reconcile.ndjson');
  const stateManager = require(STATE_MANAGER_PATH);

  const steps = {};
  for (let s = 1; s <= 8; s++) {
    steps[s] = {
      name: `step_${s}`,
      status: 'completed',
      startedAt: '2026-12-23T00:00:00.000Z',
      completedAt: '2026-12-23T00:01:00.000Z',
      output: null,
      artifact: null,
    };
  }
  const state = {
    runId: 'run-ac6-reconcile',
    specSlug: '00205-test',
    totalSteps: 8,
    status: 'failed',
    steps,
    errors: [
      {
        step: 5,
        timestamp: '2026-12-23T00:00:30.000Z',
        error: 'superseded step 5 failure',
        stepFailure: true,
      },
    ],
  };

  withEnv({ SDW_MONITOR_EVENTS_FILE: eventsFile }, () => {
    const reconciled = stateManager.reconcileCompletedState(state);
    assert.equal(reconciled, true);
    assert.equal(state.status, 'completed');
    assert.equal(state.errors.length, 0);
  });

  assert.equal(fs.existsSync(eventsFile), true);
  const records = fs
    .readFileSync(eventsFile, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));

  const superseded = records.find(
    (r) => r.category === 'step_failure' && r.message === 'superseded step 5 failure',
  );
  assert.ok(superseded, 'expected superseded step_failure event from reconcileCompletedState');
  assert.equal(superseded.step, 5);
});

test('AC7: emitErrorEvent redacts secrets, tokens, API keys, passwords, and private keys before writing to disk', (t) => {
  const { root, stateDir } = makeTempStateDir();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const eventsFile = path.join(stateDir, 'monitor-events', 'ac7-redact.ndjson');
  const emitter = require(EMITTER_PATH);
  const rawPrivateKey = ['-----BEGIN RSA', 'PRIVATE KEY-----\nMIIEowIBAAKCAQEAtest\n-----END RSA', 'PRIVATE KEY-----'].join(' ');

  withEnv({ SDW_MONITOR_EVENTS_FILE: eventsFile }, () => {
    const emitted = emitter.emitErrorEvent(
      {
        skill: 'sdw-run',
        eventType: 'tool_call_error',
        severity: 'error',
        category: 'tool_call_error',
        message: 'GITHUB_TOKEN=ghp_SecretToken123456 Bearer eyJhbGciOiJIUzI1NiJ9.payload API_KEY=sk-test123456789 password=hunter2',
        context: {
          privateKey: rawPrivateKey,
          authHeader: 'Authorization: Basic dXNlcjpwYXNz',
        },
      },
      { stateDir },
    );
    assert.equal(emitted, true);
  });

  const rawText = fs.readFileSync(eventsFile, 'utf8');
  assert.equal(rawText.includes('ghp_SecretToken123456'), false);
  assert.equal(rawText.includes('eyJhbGciOiJIUzI1NiJ9.payload'), false);
  assert.equal(rawText.includes('sk-test123456789'), false);
  assert.equal(rawText.includes('hunter2'), false);
  assert.equal(rawText.includes('MIIEowIBAAKCAQEAtest'), false);
  assert.equal(rawText.includes('dXNlcjpwYXNz'), false);

  const record = JSON.parse(rawText.trim());
  assert.equal(record.skill, 'sdw-run');
  assert.equal(record.category, 'tool_call_error');
});

test('AC7: fallback redactor scrubs secrets when sdw-memory is unavailable', (t) => {
  const { root, stateDir } = makeTempStateDir();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const eventsFile = path.join(stateDir, 'monitor-events', 'ac7-fallback.ndjson');
  const emitter = require(EMITTER_PATH);
  const rawPrivateKey = ['-----BEGIN', 'PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0B\n-----END', 'PRIVATE KEY-----'].join(' ');

  withEnv({ SDW_MONITOR_EVENTS_FILE: eventsFile }, () => {
    const emitted = emitter.emitErrorEvent(
      {
        skill: 'sdw-ship-pr',
        eventType: 'step_failure',
        severity: 'error',
        category: 'step_failure',
        message: 'GITHUB_TOKEN=ghp_FallbackTok98765 Bearer fallback-bearer-tok API_KEY=sk-fallback9999 password=s3cr3tPass',
        context: {
          privateKey: rawPrivateKey,
        },
      },
      { stateDir, forceFallback: true },
    );
    assert.equal(emitted, true);
  });

  const rawText = fs.readFileSync(eventsFile, 'utf8');
  assert.equal(rawText.includes('ghp_FallbackTok98765'), false);
  assert.equal(rawText.includes('fallback-bearer-tok'), false);
  assert.equal(rawText.includes('sk-fallback9999'), false);
  assert.equal(rawText.includes('s3cr3tPass'), false);
  assert.equal(rawText.includes('MIIEvQIBADANBgkqhkiG9w0B'), false);
  assert.match(rawText, /\[redacted\]/);
});

test('AC5: emitErrorEvent deduplicates exact eventId and fingerprint replays while preserving distinct retries', (t) => {
  const { root, stateDir } = makeTempStateDir();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const eventsFile = path.join(stateDir, 'monitor-events', 'ac5-emitter-dedup.ndjson');
  const emitter = require(EMITTER_PATH);

  const baseEvent = {
    skill: 'sdw-run',
    eventType: 'step_failure',
    severity: 'error',
    category: 'step_failure',
    runId: 'run-ac5-dedup',
    step: 4,
    message: 'gate failed attempt',
    timestamp: '2026-12-23T01:00:00.000Z',
  };

  withEnv({ SDW_MONITOR_EVENTS_FILE: eventsFile }, () => {
    // 1. Fingerprint dedup when eventId is omitted.
    assert.equal(emitter.emitErrorEvent(baseEvent, { stateDir }), true);
    assert.equal(emitter.emitErrorEvent(baseEvent, { stateDir }), false);

    // 2. Distinct retry with a new timestamp still appends.
    assert.equal(
      emitter.emitErrorEvent({ ...baseEvent, timestamp: '2026-12-23T01:00:05.000Z' }, { stateDir }),
      true,
    );

    // 3. Explicit eventId replay deduplicates even if timestamp changes.
    assert.equal(
      emitter.emitErrorEvent({ ...baseEvent, eventId: 'evt-explicit-1' }, { stateDir }),
      true,
    );
    assert.equal(
      emitter.emitErrorEvent({ ...baseEvent, eventId: 'evt-explicit-1', timestamp: '2026-12-23T01:00:10.000Z' }, { stateDir }),
      false,
    );

    // 4. Distinct retry with a new explicit eventId still appends even at the same timestamp.
    assert.equal(
      emitter.emitErrorEvent({ ...baseEvent, eventId: 'evt-explicit-2' }, { stateDir }),
      true,
    );
  });

  const records = fs
    .readFileSync(eventsFile, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));

  assert.equal(records.length, 4);
  assert.deepEqual(
    records.map((r) => r.eventId).filter((id) => id.startsWith('evt-explicit-')),
    ['evt-explicit-1', 'evt-explicit-2'],
  );
});

test('AC5: cross-source deduplication prevents duplicate lines between emitErrorEvent and createCaptureSession', (t) => {
  const { root, stateDir } = makeTempStateDir();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const eventsFile = path.join(stateDir, 'monitor-events', 'ac5-cross-source.ndjson');
  const emitter = require(EMITTER_PATH);
  const monitor = require(MONITOR_PATH);

  const sharedTs = '2026-12-23T02:00:00.000Z';
  const stateFile = path.join(stateDir, 'run-cross.state.json');
  fs.writeFileSync(
    stateFile,
    JSON.stringify({
      runId: 'run-cross',
      specSlug: '00205-test',
      status: 'failed',
      step: 4,
      errors: [
        {
          step: 4,
          timestamp: sharedTs,
          error: 'emitted first by skill',
          stepFailure: true,
        },
        {
          step: 4,
          timestamp: '2026-12-23T02:00:05.000Z',
          error: 'observed first by monitor',
          stepFailure: true,
        },
      ],
    }),
    'utf8',
  );

  const writablePath = monitor.ensureCaptureFileWritable(eventsFile);

  withEnv({ SDW_MONITOR_EVENTS_FILE: writablePath }, () => {
    // Direction A: skill emits first, then capture session seeds from file and diffs state.
    const emittedFirst = emitter.emitErrorEvent({
      skill: 'sdw-run',
      eventType: 'step_failure',
      severity: 'error',
      category: 'step_failure',
      runId: 'run-cross',
      specSlug: '00205-test',
      step: 4,
      timestamp: sharedTs,
      message: 'emitted first by skill',
    }, { stateDir });
    assert.equal(emittedFirst, true);

    const session = monitor.createCaptureSession(writablePath);
    const snap = monitor.collectSnapshot(root, {
      stateDir,
      skipGit: true,
      skipProcesses: true,
    });
    session.diffSnapshotErrors({ runs: [], batches: [], warnings: [] }, snap);

    // Direction B: monitor wrote "observed first by monitor"; skill replays matching event and is skipped.
    const replayedBySkill = emitter.emitErrorEvent({
      skill: 'sdw-run',
      eventType: 'step_failure',
      severity: 'error',
      category: 'step_failure',
      runId: 'run-cross',
      specSlug: '00205-test',
      step: 4,
      timestamp: '2026-12-23T02:00:05.000Z',
      message: 'observed first by monitor',
    }, { stateDir });
    assert.equal(replayedBySkill, false);

    // Direction C: skill emits a new event AFTER session creation; monitor must sync before appending.
    const laterTs = '2026-12-23T02:00:10.000Z';
    const emittedLater = emitter.emitErrorEvent({
      skill: 'sdw-run',
      eventType: 'step_failure',
      severity: 'error',
      category: 'step_failure',
      runId: 'run-cross',
      specSlug: '00205-test',
      step: 4,
      timestamp: laterTs,
      message: 'emitted after session start',
    }, { stateDir });
    assert.equal(emittedLater, true);

    const snap2 = {
      ...snap,
      timestamp: laterTs,
      runs: snap.runs.map((r) => ({
        ...r,
        errors: [
          ...r.errors,
          {
            step: 4,
            timestamp: laterTs,
            error: 'emitted after session start',
            stepFailure: true,
          },
        ],
      })),
    };
    session.diffSnapshotErrors(snap, snap2);
  });

  const records = fs
    .readFileSync(writablePath, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));

  assert.equal(records.length, 3);
  assert.deepEqual(
    records.map((r) => r.message).sort(),
    [
      'emitted after session start',
      'emitted first by skill',
      'observed first by monitor',
    ],
  );
});

test('AC8: unwritable --capture-out exits 1 from sdw-monitor --capture-errors while emitter stays fail-open', (t) => {
  const { root, stateDir } = makeTempStateDir();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  // Point --capture-out at an existing directory so appending/opening as a file fails deterministically even as root.
  const unwritableCaptureOut = path.join(stateDir, 'not-a-file-dir');
  fs.mkdirSync(unwritableCaptureOut, { recursive: true });

  const result = spawnSync(
    process.execPath,
    [
      MONITOR_PATH,
      '--watch',
      '--capture-errors',
      '--state-dir',
      stateDir,
      '--capture-out',
      unwritableCaptureOut,
    ],
    { encoding: 'utf8' },
  );

  assert.equal(result.status, 1);
  assert.equal(fs.existsSync(path.join(stateDir, 'monitor-capture.active.json')), false);

  // Skill emitter must remain fail-open and return false without throwing.
  const emitter = require(EMITTER_PATH);
  withEnv({ SDW_MONITOR_EVENTS_FILE: unwritableCaptureOut }, () => {
    const emitted = emitter.emitErrorEvent(
      {
        skill: 'sdw-run',
        eventType: 'step_failure',
        severity: 'error',
        category: 'step_failure',
        message: 'must not throw on unwritable target',
      },
      { stateDir },
    );
    assert.equal(emitted, false);
  });
});

test('CR-001: redacts AWS AKIA keys, Slack xox tokens, Digest Authorization headers, and JSON-quoted secret keys', () => {
  const emitter = require(EMITTER_PATH);
  const sdwMemory = require(path.resolve(__dirname, '../skills/sdw-memory/scripts/sdw_memory.cjs'));

  const awsKey = ['AKIA', '1234567890ABCDEF'].join('');
  const slackToken = ['xoxb', '123456', '789012', 'abcdef'].join('-');
  const digestHeader = ['Authorization: Digest username="Mufasa", ', 'response="6629fae49393a05397450978507c4ef1"'].join('');
  const jsonSecrets = JSON.stringify({
    apiKey: ['super', 'secret', 'api'].join('-'),
    token: ['json', 'tok', 'val'].join('-'),
    password: ['json', 'pass', 'val'].join('-'),
    secret: ['json', 'sec', 'val'].join('-'),
  });

  const primaryInputs = [
    ['AWS_ACCESS_KEY_ID', awsKey].join('='),
    awsKey,
    slackToken,
    digestHeader,
    jsonSecrets,
  ];
  for (const input of primaryInputs) {
    const out = sdwMemory.redactHistorySecrets(input);
    assert.equal(out.includes(awsKey), false, `primary leaked awsKey in: ${out}`);
    assert.equal(out.includes(slackToken), false, `primary leaked slackToken in: ${out}`);
    assert.equal(out.includes('6629fae49393a05397450978507c4ef1'), false, `primary leaked digest response in: ${out}`);
    assert.equal(out.includes('super-secret-api'), false, `primary leaked json apiKey in: ${out}`);
    assert.equal(out.includes('json-tok-val'), false, `primary leaked json token in: ${out}`);
    assert.equal(out.includes('json-pass-val'), false, `primary leaked json password in: ${out}`);
    assert.equal(out.includes('json-sec-val'), false, `primary leaked json secret in: ${out}`);
  }

  for (const input of primaryInputs) {
    const out = emitter.fallbackRedactSecrets(input);
    assert.equal(out.includes(awsKey), false, `fallback leaked awsKey in: ${out}`);
    assert.equal(out.includes(slackToken), false, `fallback leaked slackToken in: ${out}`);
    assert.equal(out.includes('6629fae49393a05397450978507c4ef1'), false, `fallback leaked digest response in: ${out}`);
    assert.equal(out.includes('super-secret-api'), false, `fallback leaked json apiKey in: ${out}`);
    assert.equal(out.includes('json-tok-val'), false, `fallback leaked json token in: ${out}`);
    assert.equal(out.includes('json-pass-val'), false, `fallback leaked json password in: ${out}`);
    assert.equal(out.includes('json-sec-val'), false, `fallback leaked json secret in: ${out}`);
  }
});

test('CR-002: state_manager routes monitor events to custom configured stateDir without mkdirSync side effects', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cr002-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const customStateDir = path.join(root, 'custom-state');
  fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
  fs.mkdirSync(customStateDir, { recursive: true });
  fs.writeFileSync(
    path.join(root, '.sdw', 'config.json'),
    JSON.stringify({ stateDir: customStateDir }),
    'utf8',
  );

  const eventsFile = path.join(customStateDir, 'monitor-events', 'cr002.ndjson');
  const emitter = require(EMITTER_PATH);
  emitter.writeSentinel(customStateDir, eventsFile, { pid: process.pid });

  const stateManager = require(STATE_MANAGER_PATH);
  const state = {
    runId: 'run-cr002',
    specSlug: '00205-cr002',
    totalSteps: 8,
    status: 'failed',
    steps: {},
    errors: [
      { step: 8, timestamp: '2026-12-23T00:00:00.000Z', error: 'prior ship error', stepFailure: true },
    ],
  };
  for (let s = 1; s <= 8; s++) {
    state.steps[s] = { status: 'completed', completedAt: '2026-12-23T01:00:00.000Z' };
  }

  withEnv({ SDW_MONITOR_EVENTS_FILE: undefined }, () => {
    const changed = stateManager.reconcileCompletedState(state, root);
    assert.equal(changed, true);
  });

  assert.equal(fs.existsSync(eventsFile), true);
  const records = fs.readFileSync(eventsFile, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(records.length, 1);
  assert.equal(records[0].runId, 'run-cr002');
  assert.equal(records[0].context.superseded, true);
});

test('CR-003: capture session suppresses duplicates across restart, cross-source batch slug/timestamp mismatch, and blank batch item keys', (t) => {
  const { root, stateDir } = makeTempStateDir();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const captureOut = path.join(stateDir, 'monitor-events', 'cr003.ndjson');
  fs.mkdirSync(path.dirname(captureOut), { recursive: true });
  const monitor = require(MONITOR_PATH);
  const emitter = require(EMITTER_PATH);

  // 1) Seed a batch_queue step_failure event with an earlier timestamp and specSlug: '001-a'.
  withEnv({ SDW_MONITOR_EVENTS_FILE: captureOut }, () => {
    const emitted = emitter.emitErrorEvent({
      timestamp: '2026-12-23T00:00:00.000Z',
      skill: 'sdw-batch',
      eventType: 'step_failure',
      severity: 'error',
      category: 'step_failure',
      batchId: 'batch-cr003',
      specSlug: '001-a',
      runId: 'run-a',
      message: 'item failed',
    }, { stateDir });
    assert.equal(emitted, true);
  });

  const snap1 = {
    timestamp: '2026-12-23T00:05:00.000Z',
    warnings: [{ file: 'broken.state.json', message: 'Failed to parse JSON' }],
    runs: [{ runId: 'run-tsless', specSlug: 's1', file: 'run-tsless.state.json', step: 4, errors: ['boom without timestamp'] }],
    batches: [{
      batchId: 'batch-cr003',
      file: 'batch-cr003.json',
      items: [
        { slug: '001-a', spec: '.sdw/specs/001-a.md', runId: 'run-a', error: 'item failed' },
        { slug: null, spec: null, runId: null, error: 'blank-key err 1' },
        { slug: null, spec: null, runId: null, error: 'blank-key err 2' },
      ],
    }],
  };

  // First session emits state_unreadable, run_tsless error, and the 2 blank-key batch errors (skipping 001-a already seeded).
  const session1 = monitor.createCaptureSession(captureOut);
  session1.diffSnapshotErrors({ runs: [], batches: [], warnings: [] }, snap1);
  // Identical poll with blank-key items must emit 0 additional records.
  session1.diffSnapshotErrors(snap1, { ...snap1, timestamp: '2026-12-23T00:06:00.000Z' });

  const afterSession1 = fs.readFileSync(captureOut, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
  assert.equal(afterSession1.length, 5);

  // Restarted session against same captureOut with new wall-clock timestamp must emit 0 duplicates.
  const session2 = monitor.createCaptureSession(captureOut);
  session2.diffSnapshotErrors({ runs: [], batches: [], warnings: [] }, { ...snap1, timestamp: '2026-12-23T01:00:00.000Z' });

  const afterSession2 = fs.readFileSync(captureOut, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
  assert.equal(afterSession2.length, 5);
});

test('CR-005: sentinel write failure is attributed to sentinel, not --capture-out', (t) => {
  const { root, stateDir } = makeTempStateDir();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const captureOut = path.join(stateDir, 'monitor-events', 'cr005.ndjson');
  const sentinelPath = path.join(stateDir, 'monitor-capture.active.json');
  // Make sentinel path a directory so writeSentinel fails deterministically even as root.
  fs.mkdirSync(sentinelPath, { recursive: true });

  const result = spawnSync(
    process.execPath,
    [
      MONITOR_PATH,
      '--watch',
      '--capture-errors',
      '--state-dir',
      stateDir,
      '--capture-out',
      captureOut,
    ],
    { encoding: 'utf8' },
  );

  assert.equal(result.status, 1);
  assert.match(result.stderr, /Unable to initialize sentinel/i);
  assert.equal(result.stderr.includes('Unable to initialize --capture-out'), false);
});

test('CR-001 (R2): redacted diffKey/batch_content, batch specSlug fallback, and state_manager batchId deduplicate across restart and sources', (t) => {
  const { root, stateDir } = makeTempStateDir();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const captureOut = path.join(stateDir, 'monitor-events', 'cr001-r2.ndjson');
  fs.mkdirSync(path.dirname(captureOut), { recursive: true });
  const monitor = require(MONITOR_PATH);
  const emitter = require(EMITTER_PATH);
  const stateManager = require(STATE_MANAGER_PATH);

  const ghOauth = ['gho', 'TestSecretToken123456'].join('_');
  const secretMsg = `auth failed token=${ghOauth} pwd=myPassValue9`;

  // 1) Cross-source batch_error with secret and slug=null, spec set, runId set.
  withEnv({ SDW_MONITOR_EVENTS_FILE: captureOut }, () => {
    const emitted = emitter.emitErrorEvent({
      timestamp: '2026-12-23T03:00:00.000Z',
      skill: 'sdw-batch',
      eventType: 'step_failure',
      severity: 'error',
      category: 'step_failure',
      batchId: 'batch-r2',
      specSlug: '00205-spec-only',
      runId: 'run-r2-batch',
      message: secretMsg,
    }, { stateDir });
    assert.equal(emitted, true);
  });

  const snap = {
    timestamp: '2026-12-23T03:01:00.000Z',
    warnings: [{ file: 'corrupt.state.json', message: `Failed to parse corrupt.state.json: ${secretMsg}` }],
    runs: [],
    batches: [{
      batchId: 'batch-r2',
      file: 'batch-r2.json',
      items: [{ slug: null, spec: '00205-spec-only', runId: 'run-r2-batch', error: secretMsg }],
    }],
  };

  const session1 = monitor.createCaptureSession(captureOut);
  session1.diffSnapshotErrors({ runs: [], batches: [], warnings: [] }, snap);
  // Expect 2 records: seeded batch_error (deduplicated against snap) + state_unreadable.
  const afterS1 = fs.readFileSync(captureOut, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
  assert.equal(afterS1.length, 2);

  // Restarted session must not duplicate either redacted record.
  const session2 = monitor.createCaptureSession(captureOut);
  session2.diffSnapshotErrors({ runs: [], batches: [], warnings: [] }, { ...snap, timestamp: '2026-12-23T03:05:00.000Z' });
  const afterS2 = fs.readFileSync(captureOut, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
  assert.equal(afterS2.length, 2);
  assert.equal(JSON.stringify(afterS2).includes(ghOauth), false);
  assert.equal(JSON.stringify(afterS2).includes('myPassValue9'), false);

  // 2) state_manager.recordError includes batchId so monitor snapshot diff deduplicates it.
  const batchRunEvents = path.join(stateDir, 'monitor-events', 'cr001-r2-run.ndjson');
  withEnv({ SDW_MONITOR_EVENTS_FILE: batchRunEvents }, () => {
    const created = stateManager.createRunState({ root, slug: '00205-batched', specPath: '.sdw/specs/00205-batched.md' });
    const runStatePath = path.join(stateDir, `${created.runId}.state.json`);
    const loaded = JSON.parse(fs.readFileSync(runStatePath, 'utf8'));
    loaded.batchId = 'batch-parent-1';
    fs.writeFileSync(runStatePath, JSON.stringify(loaded, null, 2), 'utf8');

    stateManager.recordError(root, created.runId, 4, 'batched step failure');

    const runSession = monitor.createCaptureSession(batchRunEvents);
    const runSnap = monitor.collectSnapshot(root, { stateDir, skipGit: true, skipProcesses: true });
    runSession.diffSnapshotErrors({ runs: [], batches: [], warnings: [] }, runSnap);
  });

  const runRecords = fs.readFileSync(batchRunEvents, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
  assert.equal(runRecords.length, 1);
  assert.equal(runRecords[0].batchId, 'batch-parent-1');
});

test('CR-002 (R2): fallback and primary redactors scrub pwd=, gho_ tokens, and truncated private-key headers', () => {
  const emitter = require(EMITTER_PATH);
  const sdwMemory = require(path.resolve(__dirname, '../skills/sdw-memory/scripts/sdw_memory.cjs'));

  const ghOauth = ['gho', 'AlphaBetaGamma12345'].join('_');
  const ghServer = ['ghs', 'ServerTok67890'].join('_');
  const truncatedKey = ['-----BEGIN', 'RSA', 'PRIVATE KEY-----\nMIIEowIBAAKCAQEAtrunc'].join(' ');
  const pwdSample = ['pwd', 'Sup3rS3cret!'].join('=');

  const inputs = [pwdSample, `token=${ghOauth}`, ghOauth, ghServer, truncatedKey];
  for (const input of inputs) {
    const primaryOut = sdwMemory.redactHistorySecrets(input);
    const fallbackOut = emitter.fallbackRedactSecrets(input);

    for (const [label, out] of [['primary', primaryOut], ['fallback', fallbackOut]]) {
      assert.equal(out.includes('Sup3rS3cret!'), false, `${label} leaked pwd in: ${out}`);
      assert.equal(out.includes(ghOauth), false, `${label} leaked gho_ in: ${out}`);
      assert.equal(out.includes(ghServer), false, `${label} leaked ghs_ in: ${out}`);
      assert.equal(out.includes('MIIEowIBAAKCAQEAtrunc'), false, `${label} leaked truncated key in: ${out}`);
    }
  }
});

test('CR-003 (R2): resolveStateDir honors .sdw/config.json stateDir with {projectRoot} expansion and fails open', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cr003-r2-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const emitter = require(EMITTER_PATH);
  const sdwDir = path.join(root, '.sdw');
  const customStateDir = path.join(root, 'alt-state');
  fs.mkdirSync(sdwDir, { recursive: true });
  fs.writeFileSync(
    path.join(sdwDir, 'config.json'),
    JSON.stringify({ stateDir: '{projectRoot}/alt-state' }),
    'utf8',
  );

  // Must not create customStateDir when reading config.
  withEnv({ SDW_MONITOR_EVENTS_FILE: undefined }, () => {
    assert.equal(emitter.resolveEventsFile({ root }), null);
  });
  assert.equal(fs.existsSync(customStateDir), false, 'resolveStateDir must not mkdirSync');

  const eventsFile = path.join(customStateDir, 'monitor-events', 'sentinel.ndjson');
  emitter.writeSentinel(customStateDir, eventsFile, { pid: process.pid });
  withEnv({ SDW_MONITOR_EVENTS_FILE: undefined }, () => {
    assert.equal(emitter.resolveEventsFile({ root }), eventsFile);
  });

  // Corrupt config fails open to .sdw/state.
  const defaultStateDir = path.join(sdwDir, 'state');
  const defaultEventsFile = path.join(defaultStateDir, 'monitor-events', 'default.ndjson');
  emitter.writeSentinel(defaultStateDir, defaultEventsFile, { pid: process.pid });
  fs.writeFileSync(path.join(sdwDir, 'config.json'), '{bad json', 'utf8');
  withEnv({ SDW_MONITOR_EVENTS_FILE: undefined }, () => {
    assert.equal(emitter.resolveEventsFile({ root }), defaultEventsFile);
  });
});

test('CR-001 (R3): fallbackRedactSecrets handles escaped JSON credentials, preserves valid JSON, and is strictly idempotent', () => {
  const emitter = require(EMITTER_PATH);

  const apiVal = ['api', 'SecretVal', 'R3'].join('_');
  const tokVal = ['tok', 'Escaped', 'R3'].join('_');
  const pwdVal = ['pwd', 'Nested', 'R3'].join('_');
  const rawObj = { apiKey: apiVal, token: tokVal, nested: { password: pwdVal }, ok: true };

  const level0 = JSON.stringify(rawObj);
  const level1 = JSON.stringify(level0);
  const level2 = JSON.stringify(level1);
  const embeddedEscaped = JSON.stringify({ step: 4, error: level0 });

  const cases = [
    level0,
    level1,
    level2,
    embeddedEscaped,
    `${['token', tokVal].join('=')}`,
    `${['token', '[redacted]'].join('=')}`,
    `${['password', `"${pwdVal}"`].join('=')}`,
    `${['pwd', apiVal].join('=')}`,
    `msg=${['apiKey', `${apiVal}`].join(':')} ok`,
    ['{"', 'apiKey', '":"', apiVal, '","', 'note', '":"ok"}'].join(''),
    `Bearer ${tokVal}`,
    ['Authorization: Digest username="u", ', 'response="abcdef123456"'].join(''),
    ['AKIA', '1234567890ABCDEF'].join(''),
    ['ghp', 'Round3DummyToken123'].join('_'),
    ['xoxb', '111', '222', 'abc'].join('-'),
    ['-----BEGIN', 'RSA', 'PRIVATE KEY-----\nMIIEowIBAAKCAQEAtrunc'].join(' '),
  ];

  for (const input of cases) {
    const once = emitter.fallbackRedactSecrets(input);
    const twice = emitter.fallbackRedactSecrets(once);
    assert.equal(twice, once, `non-idempotent fallback redaction for: ${input} -> ${once} -> ${twice}`);
    assert.equal(once.includes('[redacted]]'), false, `corrupted double bracket in: ${once}`);
    assert.equal(once.includes(apiVal), false, `leaked apiVal in: ${once}`);
    assert.equal(once.includes(tokVal), false, `leaked tokVal in: ${once}`);
    assert.equal(once.includes(pwdVal), false, `leaked pwdVal in: ${once}`);
    assert.equal(once.includes('abcdef123456'), false, `leaked digest response in: ${once}`);
    assert.equal(once.includes('MIIEowIBAAKCAQEAtrunc'), false, `leaked key body in: ${once}`);
  }

  // Verify JSON structure remains parseable at every nesting level.
  const parsed0 = JSON.parse(emitter.fallbackRedactSecrets(level0));
  assert.equal(parsed0.apiKey, '[redacted]');
  assert.equal(parsed0.token, '[redacted]');
  assert.equal(parsed0.nested.password, '[redacted]');
  assert.equal(parsed0.ok, true);

  const parsed1 = JSON.parse(JSON.parse(emitter.fallbackRedactSecrets(level1)));
  assert.equal(parsed1.apiKey, '[redacted]');
  assert.equal(parsed1.token, '[redacted]');
  assert.equal(parsed1.nested.password, '[redacted]');

  const parsed2 = JSON.parse(JSON.parse(JSON.parse(emitter.fallbackRedactSecrets(level2))));
  assert.equal(parsed2.apiKey, '[redacted]');
  assert.equal(parsed2.token, '[redacted]');
  assert.equal(parsed2.nested.password, '[redacted]');

  const parsedEmbedded = JSON.parse(emitter.fallbackRedactSecrets(embeddedEscaped));
  assert.equal(parsedEmbedded.step, 4);
  const parsedInner = JSON.parse(parsedEmbedded.error);
  assert.equal(parsedInner.apiKey, '[redacted]');
  assert.equal(parsedInner.token, '[redacted]');
  assert.equal(parsedInner.nested.password, '[redacted]');

  // End-to-end check simulating fallback mode inside diffSnapshotErrors (when sdw-memory is unavailable).
  const { root, stateDir } = makeTempStateDir();
  try {
    const captureOut = path.join(stateDir, 'monitor-events', 'cr001-r3-fallback.ndjson');
    fs.mkdirSync(path.dirname(captureOut), { recursive: true });
    const script = [
      'const Module = require("node:module");',
      'const origLoad = Module._load;',
      'Module._load = function(request, parent, isMain) {',
      '  if (typeof request === "string" && request.includes("sdw_memory.cjs")) {',
      '    throw new Error("simulated missing sdw_memory");',
      '  }',
      '  return origLoad.apply(this, arguments);',
      '};',
      'const monitor = require(process.argv[1]);',
      'const captureOut = process.argv[2];',
      'const secretVal = process.argv[3];',
      'const session = monitor.createCaptureSession(captureOut);',
      'const snap = {',
      '  timestamp: "2026-12-23T08:00:00.000Z",',
      '  warnings: [],',
      '  batches: [],',
      '  runs: [{',
      '    runId: "run-r3-fb",',
      '    specSlug: "00205-r3",',
      '    step: 4,',
      '    file: "run-r3-fb.state.json",',
      '    errors: [{ step: 4, timestamp: "2026-12-23T08:00:00.000Z", error: JSON.stringify({ apiKey: secretVal }), stepFailure: true }],',
      '  }],',
      '};',
      'session.diffSnapshotErrors({ runs: [], batches: [], warnings: [] }, snap);',
    ].join('\n');
    const run = spawnSync(process.execPath, ['-e', script, MONITOR_PATH, captureOut, apiVal], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    const raw = fs.readFileSync(captureOut, 'utf8').trim();
    assert.equal(raw.includes(apiVal), false, `fallback diffSnapshotErrors leaked secret: ${raw}`);
    assert.equal(raw.includes('[redacted]]'), false, `fallback diffSnapshotErrors corrupted marker: ${raw}`);
    const rec = JSON.parse(raw);
    assert.equal(typeof rec.context.diffKey, 'string');
    assert.equal(rec.context.diffKey.includes(apiVal), false);
    assert.equal(rec.context.diffKey.includes('[redacted]]'), false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('CR-002 (R3): recordWarning deduplicates across state_manager and monitor diffSnapshotErrors as warning/warning', (t) => {
  const { root, stateDir } = makeTempStateDir();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const eventsFile = path.join(stateDir, 'monitor-events', 'cr002-r3-warning.ndjson');
  fs.mkdirSync(path.dirname(eventsFile), { recursive: true });
  const monitor = require(MONITOR_PATH);
  const stateManager = require(STATE_MANAGER_PATH);

  withEnv({ SDW_MONITOR_EVENTS_FILE: eventsFile }, () => {
    const created = stateManager.createRunState({ root, slug: '00205-warn', specPath: '.sdw/specs/00205-warn.md' });
    stateManager.recordWarning(root, created.runId, 4, 'non-fatal warning message');

    const session = monitor.createCaptureSession(eventsFile);
    const snap = monitor.collectSnapshot(root, { stateDir, skipGit: true, skipProcesses: true });
    session.diffSnapshotErrors({ runs: [], batches: [], warnings: [] }, snap);
  });

  const records = fs
    .readFileSync(eventsFile, 'utf8')
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));

  assert.equal(records.length, 1, `expected 1 deduplicated warning record, got ${records.length}: ${JSON.stringify(records)}`);
  assert.equal(records[0].category, 'warning');
  assert.equal(records[0].severity, 'warning');
  assert.equal(records[0].eventType, 'warning');
  assert.equal(records[0].message, 'non-fatal warning message');

  // Monitor-first path: warning observed directly from state snapshot must also be warning/warning.
  const monitorOnlyFile = path.join(stateDir, 'monitor-events', 'cr002-r3-monitor-only.ndjson');
  const session2 = monitor.createCaptureSession(monitorOnlyFile);
  const snap2 = monitor.collectSnapshot(root, { stateDir, skipGit: true, skipProcesses: true });
  session2.diffSnapshotErrors({ runs: [], batches: [], warnings: [] }, snap2);

  const monitorRecords = fs
    .readFileSync(monitorOnlyFile, 'utf8')
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
  assert.equal(monitorRecords.length, 1);
  assert.equal(monitorRecords[0].category, 'warning');
  assert.equal(monitorRecords[0].severity, 'warning');
  assert.equal(monitorRecords[0].eventType, 'warning');
});

test('CR-001 (R4): fallbackRedactSecrets handles composite values, bracketed/[redacted]<suffix>, unclosed quotes, JSON Auth/Digest, and multi-char separators', () => {
  const emitter = require(EMITTER_PATH);
  const sdwMemory = require(path.resolve(__dirname, '../skills/sdw-memory/scripts/sdw_memory.cjs'));

  const sec1 = ['val', 'One', 'R4'].join('_');
  const sec2 = ['val', 'Two', 'R4'].join('_');
  const sec3 = ['val', 'Three', 'R4'].join('_');

  const jsonCases = [
    // (1) Composite array/object values preserve valid JSON and redact nested values.
    { input: JSON.stringify({ secret: { inner: sec1, nested: sec2 }, ok: true }), secrets: [sec1, sec2] },
    { input: JSON.stringify({ password: [sec1, sec2], ok: true }), secrets: [sec1, sec2] },
    { input: JSON.stringify({ apiKey: { items: [sec1, { token: sec2 }] }, ok: true }), secrets: [sec1, sec2] },
    // (4) JSON-quoted Authorization headers and Digest headers inside JSON preserve trailing fields.
    { input: JSON.stringify({ Authorization: ['Bearer', sec1].join(' '), ok: true }), secrets: [sec1] },
    { input: JSON.stringify({ authorization: ['Basic', sec1].join(' '), ok: true }), secrets: [sec1] },
    { input: JSON.stringify({ msg: ['Authorization: Digest username="u", response="', sec3, '"'].join(''), ok: true }), secrets: [sec3] },
    { input: JSON.stringify({ Authorization: ['Digest username="u", response="', sec3, '"'].join(''), ok: true }), secrets: [sec3] },
    { input: JSON.stringify({ msg: ['Authorization: Digest username="a\\"b", response="', sec3, '"'].join(''), ok: true }), secrets: [sec3] },
  ];

  for (const tc of jsonCases) {
    const once = emitter.fallbackRedactSecrets(tc.input);
    const twice = emitter.fallbackRedactSecrets(once);
    assert.equal(twice, once, `non-idempotent JSON case: ${once} -> ${twice}`);
    assert.equal(once.includes('[redacted]]'), false, `double bracket in JSON case: ${once}`);
    for (const secret of tc.secrets) {
      assert.equal(once.includes(secret), false, `fallback leaked ${secret} in: ${once}`);
      assert.equal(sdwMemory.redactHistorySecrets(tc.input).includes(secret), false, `primary leaked ${secret}`);
    }
    const parsed = JSON.parse(once);
    assert.equal(parsed.ok, true, `trailing JSON field lost in: ${once}`);
  }

  // Depth 0..3 escaped JSON with composite, Authorization, and Digest inside JSON.
  for (let depth = 0; depth <= 3; depth += 1) {
    let payload = JSON.stringify({
      secret: { nested: sec1 },
      password: [sec2],
      Authorization: ['Bearer', sec1].join(' '),
      msg: ['Authorization: Digest username="u", response="', sec3, '"'].join(''),
      ok: true,
    });
    for (let i = 0; i < depth; i += 1) payload = JSON.stringify(payload);
    const once = emitter.fallbackRedactSecrets(payload);
    const twice = emitter.fallbackRedactSecrets(once);
    assert.equal(twice, once, `non-idempotent depth-${depth}: ${once} -> ${twice}`);
    assert.equal(once.includes('[redacted]]'), false, `double bracket depth-${depth}: ${once}`);
    for (const secret of [sec1, sec2, sec3]) {
      assert.equal(once.includes(secret), false, `fallback leaked ${secret} at depth-${depth}`);
      assert.equal(sdwMemory.redactHistorySecrets(payload).includes(secret), false, `primary leaked ${secret} at depth-${depth}`);
    }
    let decoded = once;
    for (let i = 0; i <= depth; i += 1) decoded = JSON.parse(decoded);
    assert.equal(decoded.ok, true, `lost ok flag at depth-${depth}`);
  }

  // (1) Bare/unbalanced composites, (2) bracketed/[redacted]<suffix>, (3) unclosed quotes, (5) multi-char separators.
  const textCases = [
    { input: `secret=${JSON.stringify({ a: sec1 })} ok`, secrets: [sec1], keep: ['ok'] },
    { input: `password=[${JSON.stringify(sec1)}, ${JSON.stringify(sec2)}] ok`, secrets: [sec1, sec2], keep: ['ok'] },
    { input: `secret={"a":"${sec1}\nnext=keep`, secrets: [sec1], keep: ['next=keep'] },
    { input: `token=[${sec1}]`, secrets: [sec1] },
    { input: `token=[${sec1}]${sec2}`, secrets: [sec1, sec2] },
    { input: `token=[redacted]${sec1}`, secrets: [sec1] },
    { input: 'token=[redacted]]', secrets: [] },
    { input: `token=[redacted]]${sec1}`, secrets: [sec1] },
    { input: `token="${sec1} trailing words`, secrets: [sec1, 'trailing words'] },
    { input: `password='${sec1}\nnext=keep`, secrets: [sec1], keep: ['next=keep'] },
    { input: `apiKey=\\"${sec1}`, secrets: [sec1] },
    { input: `token::${sec1}`, secrets: [sec1] },
    { input: `secret=>${sec1}`, secrets: [sec1] },
    { input: `password:=${sec1}`, secrets: [sec1] },
    { input: `pwd==${sec1}`, secrets: [sec1] },
    { input: `apiKey :: ${sec1}`, secrets: [sec1] },
    { input: `token => "${sec1}"`, secrets: [sec1] },
    { input: 'token=[redacted], other=ok', secrets: [], expect: 'token=[redacted], other=ok' },
    { input: '{token:[redacted]}', secrets: [], expect: '{token:[redacted]}' },
  ];

  for (const tc of textCases) {
    const once = emitter.fallbackRedactSecrets(tc.input);
    const twice = emitter.fallbackRedactSecrets(once);
    assert.equal(twice, once, `non-idempotent text case: ${tc.input} -> ${once} -> ${twice}`);
    assert.equal(once.includes('[redacted]]'), false, `double bracket in text case: ${once}`);
    for (const secret of tc.secrets) {
      assert.equal(once.includes(secret), false, `fallback leaked ${secret} in: ${once}`);
    }
    if (tc.keep) {
      for (const k of tc.keep) {
        assert.equal(once.includes(k), true, `lost expected text ${k} in: ${once}`);
      }
    }
    if (tc.expect !== undefined) {
      assert.equal(once, tc.expect);
    }
  }
});

test('CR-001 (R5): fallbackRedactSecrets handles Digest escape parity and trailing JSON fields across depths 0..3', () => {
  const emitter = require(EMITTER_PATH);
  const sdwMemory = require(path.resolve(__dirname, '../skills/sdw-memory/scripts/sdw_memory.cjs'));

  const digestVal = ['digest', 'Val', 'R5'].join('_');
  const compVal = ['comp', 'Val', 'R5'].join('_');
  const bs = '\\';
  const usernames = [
    `a${bs}${bs}`,
    `a${bs}${bs}${bs}${bs}`,
    `a${bs}${bs}${bs}"`,
    `a${bs}"b${bs}${bs}`,
  ];

  // Plain-text Digest (depth 0) with quoted and unquoted trailing response params.
  for (const user of usernames) {
    for (const trailing of [`response="${digestVal}"`, `response=${digestVal}`]) {
      const input = `Authorization: Digest username="${user}", realm="r", ${trailing}`;
      const once = emitter.fallbackRedactSecrets(input);
      const twice = emitter.fallbackRedactSecrets(once);
      assert.equal(twice, once, `non-idempotent plain digest for user=${user}: ${once} -> ${twice}`);
      assert.equal(once.includes(digestVal), false, `fallback leaked plain digest for user=${user}: ${once}`);
      assert.equal(once.includes('realm='), false, `fallback exited early on plain digest for user=${user}: ${once}`);
      assert.equal(sdwMemory.redactHistorySecrets(input).includes(digestVal), false, `primary leaked plain digest for user=${user}`);
    }
  }

  // Escaped JSON Digest at depths 0, 1, 2, 3 (quoted and unquoted response) preserving trailing JSON fields.
  for (let depth = 0; depth <= 3; depth += 1) {
    for (const user of usernames) {
      for (const trailing of [`response="${digestVal}"`, `response=${digestVal}`]) {
        const msg = `Authorization: Digest username="${user}", realm="r", ${trailing}`;
        let payload = JSON.stringify({ msg, ok: true });
        for (let i = 0; i < depth; i += 1) {
          payload = JSON.stringify(payload);
        }
        const once = emitter.fallbackRedactSecrets(payload);
        const twice = emitter.fallbackRedactSecrets(once);
        assert.equal(twice, once, `non-idempotent digest depth=${depth} user=${user}: ${once} -> ${twice}`);
        assert.equal(once.includes(digestVal), false, `fallback leaked digest depth=${depth} user=${user}: ${once}`);
        assert.equal(sdwMemory.redactHistorySecrets(payload).includes(digestVal), false, `primary leaked digest depth=${depth} user=${user}`);
        let decoded = once;
        for (let i = 0; i <= depth; i += 1) {
          decoded = JSON.parse(decoded);
        }
        assert.equal(decoded.ok, true, `lost trailing ok field at depth=${depth} user=${user}: ${once}`);
      }
    }

    // Composite objects/arrays containing trailing escaped backslashes inside quoted strings.
    let compPayload = JSON.stringify({
      secret: { path: `dir${bs}`, val: compVal },
      password: [`end${bs}${bs}`, compVal],
      ok: true,
    });
    for (let i = 0; i < depth; i += 1) {
      compPayload = JSON.stringify(compPayload);
    }
    const compOnce = emitter.fallbackRedactSecrets(compPayload);
    const compTwice = emitter.fallbackRedactSecrets(compOnce);
    assert.equal(compTwice, compOnce, `non-idempotent composite depth=${depth}: ${compOnce} -> ${compTwice}`);
    assert.equal(compOnce.includes(compVal), false, `fallback leaked composite depth=${depth}: ${compOnce}`);
    let compDecoded = compOnce;
    for (let i = 0; i <= depth; i += 1) {
      compDecoded = JSON.parse(compDecoded);
    }
    assert.equal(compDecoded.ok, true, `lost composite ok field at depth=${depth}: ${compOnce}`);
  }
});

test('CR-001 (R6): fallbackRedactSecrets handles Digest whitespace between = and opening quote across plain text and JSON depths 0..3', () => {
  const emitter = require(EMITTER_PATH);
  const sdwMemory = require(path.resolve(__dirname, '../skills/sdw-memory/scripts/sdw_memory.cjs'));

  const digestVal = ['digest', 'Ws', 'R6'].join('_');
  const sepVariants = [' ', '\t', ' \t'];

  for (const ws of sepVariants) {
    for (const trailing of [`response=${ws}"${digestVal}"`, `response="${digestVal}"`, `response=${digestVal}`]) {
      const plain = `Authorization: Digest username=${ws}"Mufasa", realm="r", ${trailing}`;
      const once = emitter.fallbackRedactSecrets(plain);
      const twice = emitter.fallbackRedactSecrets(once);
      assert.equal(twice, once, `non-idempotent plain digest ws=${JSON.stringify(ws)}: ${once} -> ${twice}`);
      assert.equal(once.includes(digestVal), false, `fallback leaked plain digest ws=${JSON.stringify(ws)}: ${once}`);
      assert.equal(once.includes('realm='), false, `fallback exited early on plain digest ws=${JSON.stringify(ws)}: ${once}`);
      assert.equal(sdwMemory.redactHistorySecrets(plain).includes(digestVal), false, `primary leaked plain digest ws=${JSON.stringify(ws)}`);

      for (let depth = 0; depth <= 3; depth += 1) {
        let payload = JSON.stringify({ msg: plain, ok: true });
        for (let i = 0; i < depth; i += 1) {
          payload = JSON.stringify(payload);
        }
        const jOnce = emitter.fallbackRedactSecrets(payload);
        const jTwice = emitter.fallbackRedactSecrets(jOnce);
        assert.equal(jTwice, jOnce, `non-idempotent JSON digest depth=${depth} ws=${JSON.stringify(ws)}: ${jOnce} -> ${jTwice}`);
        assert.equal(jOnce.includes(digestVal), false, `fallback leaked JSON digest depth=${depth} ws=${JSON.stringify(ws)}: ${jOnce}`);
        assert.equal(sdwMemory.redactHistorySecrets(payload).includes(digestVal), false, `primary leaked JSON digest depth=${depth}`);
        let decoded = jOnce;
        for (let i = 0; i <= depth; i += 1) {
          decoded = JSON.parse(decoded);
        }
        assert.equal(decoded.ok, true, `lost ok flag depth=${depth} ws=${JSON.stringify(ws)}: ${jOnce}`);
      }
    }
  }
});

test('CR-002 (R6): enclosed bracketed assignments stay balanced and idempotent while unbalanced [redacted]] still normalizes', () => {
  const emitter = require(EMITTER_PATH);

  const valA = ['enc', 'Alpha', 'R6'].join('_');
  const valB = ['enc', 'Beta', 'R6'].join('_');

  const enclosedCases = [
    { input: `[${['token', valA].join('=')}]`, expect: '[token=[redacted]]', secrets: [valA] },
    { input: `[${['pwd', valA].join('=')},user=x]`, expect: '[pwd=[redacted],user=x]', secrets: [valA] },
    { input: `[user=x,${['pwd', valA].join('=')}]`, expect: '[user=x,pwd=[redacted]]', secrets: [valA] },
    { input: `[[${['token', valA].join('=')}]]`, expect: '[[token=[redacted]]]', secrets: [valA] },
    { input: `[arr=[1,2] ${['token', valA].join('=')}]`, expect: '[arr=[1,2] token=[redacted]]', secrets: [valA] },
    { input: `[${['token', valA].join('=')}], [${['secret', valB].join('=')}]`, expect: '[token=[redacted]], [secret=[redacted]]', secrets: [valA, valB] },
    { input: `arr=[${['token', valA].join('=')}]`, expect: 'arr=[token=[redacted]]', secrets: [valA] },
  ];

  for (const tc of enclosedCases) {
    const once = emitter.fallbackRedactSecrets(tc.input);
    const twice = emitter.fallbackRedactSecrets(once);
    assert.equal(once, tc.expect, `unexpected enclosed pass 1 for ${tc.input}: ${once}`);
    assert.equal(twice, once, `non-idempotent enclosed case: ${once} -> ${twice}`);
    for (const s of tc.secrets) {
      assert.equal(once.includes(s), false, `leaked ${s} in ${once}`);
    }
  }

  // Verify JSON depths 0..3 preserve enclosing brackets and idempotency.
  for (let depth = 0; depth <= 3; depth += 1) {
    let payload = JSON.stringify({ msg: `[${['token', valA].join('=')}]`, ok: true });
    for (let i = 0; i < depth; i += 1) payload = JSON.stringify(payload);
    const once = emitter.fallbackRedactSecrets(payload);
    const twice = emitter.fallbackRedactSecrets(once);
    assert.equal(twice, once, `non-idempotent enclosed JSON depth=${depth}: ${once} -> ${twice}`);
    assert.equal(once.includes(valA), false, `leaked enclosed JSON depth=${depth}: ${once}`);
    let decoded = once;
    for (let i = 0; i <= depth; i += 1) decoded = JSON.parse(decoded);
    assert.equal(decoded.msg, '[token=[redacted]]', `truncated bracket in JSON depth=${depth}: ${decoded.msg}`);
    assert.equal(decoded.ok, true);
  }

  // Round 4 unbalanced cases must still normalize without keeping stray ']'.
  assert.equal(emitter.fallbackRedactSecrets('token=[redacted]]'), 'token=[redacted]');
  assert.equal(emitter.fallbackRedactSecrets(`token=[redacted]]${valA}`), 'token=[redacted]');
  assert.equal(emitter.fallbackRedactSecrets('token=[[redacted]]'), 'token=[redacted]');

  // buildEventRecord double-redaction keeps context.diffKey aligned with message in fallback mode.
  const msg = `[${['token', valA].join('=')}]`;
  const firstPass = emitter.fallbackRedactSecrets(msg);
  const record = emitter.buildEventRecord(
    {
      skill: 'sdw-run',
      category: 'step_failure',
      severity: 'error',
      message: msg,
      context: { diffKey: `step|4|${firstPass}` },
    },
    { forceFallback: true },
  );
  assert.equal(record.message, '[token=[redacted]]');
  assert.equal(record.context.diffKey, 'step|4|[token=[redacted]]');
});

test('PR-343: recordError and updateStepState guard missing state.errors on legacy state', (t) => {
  const { root, stateDir } = makeTempStateDir();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const stateManager = require(STATE_MANAGER_PATH);
  const created = stateManager.createRunState({ root, slug: '00205-legacy', specPath: '.sdw/specs/00205-legacy.md' });
  const runStatePath = path.join(stateDir, `${created.runId}.state.json`);

  const stripErrors = () => {
    const loaded = JSON.parse(fs.readFileSync(runStatePath, 'utf8'));
    delete loaded.errors;
    fs.writeFileSync(runStatePath, JSON.stringify(loaded, null, 2), 'utf8');
  };

  stripErrors();
  const afterRecord = stateManager.recordError(root, created.runId, 4, 'legacy recordError failure');
  assert.equal(Array.isArray(afterRecord.errors), true);
  assert.equal(afterRecord.errors.length, 1);
  assert.equal(afterRecord.errors[0].error, 'legacy recordError failure');
  assert.equal(afterRecord.errors[0].stepFailure, true);

  stripErrors();
  const afterUpdate = stateManager.updateStepState(root, created.runId, 4, 'failed', null, 'legacy updateStepState failure');
  assert.equal(Array.isArray(afterUpdate.errors), true);
  assert.equal(afterUpdate.errors.length, 1);
  assert.equal(afterUpdate.errors[0].error, 'legacy updateStepState failure');
  assert.equal(afterUpdate.errors[0].stepFailure, true);
});
