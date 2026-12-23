'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const EMITTER_PATH = path.resolve(
  __dirname,
  '../skills/sdw-monitor/scripts/error_event_emitter.cjs',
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
