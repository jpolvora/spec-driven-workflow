'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const RETRO_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-retro', 'scripts', 'retro.cjs');

function makeProject(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-retro-events-'));
  fs.mkdirSync(path.join(dir, '.sdw', 'state'), { recursive: true });
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function writeMinimalRun(root, options = {}) {
  const runId = options.runId || 'run-001';
  const slug = options.slug || '00206-retro-events-fixture';
  const artifactsDir = `.sdw/state/${slug}/${runId}`;
  fs.mkdirSync(path.join(root, artifactsDir), { recursive: true });

  const state = {
    orchestrator: 'sdw-run',
    runId,
    specSlug: slug,
    status: options.status || 'completed',
    createdAt: '2026-12-23T00:00:00.000Z',
    updatedAt: '2026-12-23T00:05:00.000Z',
    scoreIteration: 1,
    reviewIteration: 0,
    artifactsDir,
    errors: options.errors || [],
    steps: {
      '1': { name: 'derivation', status: 'skipped', artifact: null },
      '2': { name: 'refinement', status: 'completed', artifact: null },
      '3': { name: 'dag_generation', status: 'completed', artifact: null },
      '4': { name: 'implementation', status: 'completed', artifact: null, tasks: {} },
      '5': { name: 'scoring', status: 'completed', artifact: null },
      '6': { name: 'delivery_commit', status: 'completed', artifact: null },
      '7': { name: 'code_review', status: 'completed', artifact: null },
      '8': { name: 'pr_preparation', status: 'completed', artifact: null }
    }
  };

  fs.writeFileSync(
    path.join(root, '.sdw', 'state', `${runId}.state.json`),
    JSON.stringify(state, null, 2),
    'utf8'
  );

  return {
    runId,
    slug,
    artifactsDir,
    retroJsonPath: path.join(root, artifactsDir, `${runId}.retro.json`),
    retroMdPath: path.join(root, artifactsDir, `${runId}.retro.md`)
  };
}

function writeNdjson(filePath, records) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const body = records.map((record) => JSON.stringify(record)).join('\n') + '\n';
  fs.writeFileSync(filePath, body, 'utf8');
}

function runRetro(root, extraArgs = []) {
  const args = [RETRO_SCRIPT, 'run', '--root', root, ...extraArgs];
  return spawnSync(process.execPath, args, {
    encoding: 'utf8',
    env: { ...process.env, NODE_TEST_CONTEXT: undefined }
  });
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

test('AC1: --events ingests only the explicitly declared .ndjson file and performs no auto-discovery of monitor-events/', (t) => {
  const root = makeProject(t);
  const run = writeMinimalRun(root, { runId: 'run-ac1-flag' });

  const declaredPath = path.join(root, '.sdw', 'state', 'monitor-events', 'declared.ndjson');
  const unreferencedPath = path.join(root, '.sdw', 'state', 'monitor-events', 'unreferenced.ndjson');

  writeNdjson(declaredPath, [
    {
      ts: '2026-12-23T00:01:00.000Z',
      skill: 'sdw-run',
      category: 'gate-timeout',
      step: '4',
      runId: run.runId,
      message: 'declared failure'
    }
  ]);
  writeNdjson(unreferencedPath, [
    {
      ts: '2026-12-23T00:02:00.000Z',
      skill: 'sdw-ship-pr',
      category: 'unreferenced-auto-discovery',
      step: '8',
      runId: run.runId,
      message: 'must not be discovered'
    }
  ]);

  const result = runRetro(root, ['--run-id', run.runId, '--events', '.sdw/state/monitor-events/declared.ndjson']);
  assert.equal(result.status, 0, result.stderr || result.stdout);

  const reportJson = readJson(run.retroJsonPath);
  const reportMd = fs.readFileSync(run.retroMdPath, 'utf8');
  const serialized = JSON.stringify(reportJson);

  assert.match(serialized, /gate-timeout/);
  assert.match(reportMd, /gate-timeout/);
  assert.doesNotMatch(serialized, /unreferenced-auto-discovery/);
  assert.doesNotMatch(reportMd, /unreferenced-auto-discovery/);
});

test('AC1: retro.events config supports {projectRoot} and ignores unreferenced monitor-events/*.ndjson', (t) => {
  const root = makeProject(t);
  const run = writeMinimalRun(root, { runId: 'run-ac1-config' });

  const configuredPath = path.join(root, '.sdw', 'state', 'monitor-events', 'configured.ndjson');
  const unreferencedPath = path.join(root, '.sdw', 'state', 'monitor-events', 'foo.ndjson');

  writeNdjson(configuredPath, [
    {
      ts: '2026-12-23T00:01:30.000Z',
      skill: 'sdw-spec',
      category: 'validation-error',
      step: '2',
      runId: run.runId,
      message: 'configured event'
    }
  ]);
  writeNdjson(unreferencedPath, [
    {
      ts: '2026-12-23T00:02:30.000Z',
      skill: 'sdw-monitor',
      category: 'should-not-auto-scan',
      step: '5',
      runId: run.runId,
      message: 'unreferenced event'
    }
  ]);

  fs.writeFileSync(
    path.join(root, '.sdw', 'config.json'),
    JSON.stringify({
      retro: {
        events: ['{projectRoot}/.sdw/state/monitor-events/configured.ndjson']
      }
    }, null, 2),
    'utf8'
  );

  const result = runRetro(root, ['--run-id', run.runId]);
  assert.equal(result.status, 0, result.stderr || result.stdout);

  const reportJson = readJson(run.retroJsonPath);
  const serialized = JSON.stringify(reportJson);

  assert.match(serialized, /validation-error/);
  assert.doesNotMatch(serialized, /should-not-auto-scan/);
});

test('AC2: unconfigured retro.cjs run leaves .jsonl host logs excluded and monitor-events/*.ndjson unread', async (t) => {
  const root = makeProject(t);
  const run = writeMinimalRun(root, { runId: 'run-ac2-unconfigured' });

  const hostLogPath = path.join(root, 'session.jsonl');
  fs.writeFileSync(
    hostLogPath,
    JSON.stringify({ command: 'sdw_run.cjs task finish --task-id host-log-sentinel' }) + '\n',
    'utf8'
  );

  const unreferencedPath = path.join(root, '.sdw', 'state', 'monitor-events', 'foo.ndjson');
  writeNdjson(unreferencedPath, [
    {
      ts: '2026-12-23T00:03:00.000Z',
      skill: 'sdw-run',
      category: 'unconfigured-event-sentinel',
      step: '4',
      runId: run.runId,
      message: 'must stay unread'
    }
  ]);

  const result = runRetro(root, ['--run-id', run.runId]);
  assert.equal(result.status, 0, result.stderr || result.stdout);

  const reportJson = readJson(run.retroJsonPath);
  const reportMd = fs.readFileSync(run.retroMdPath, 'utf8');
  const serialized = JSON.stringify(reportJson);

  assert.doesNotMatch(serialized, /host-log-sentinel/);
  assert.doesNotMatch(serialized, /unconfigured-event-sentinel/);
  assert.doesNotMatch(reportMd, /unconfigured-event-sentinel/);

  await t.test('00610 AC1: missing event capture records captureStatus "missing" and warns naming retro.events and --events', () => {
    assert.ok(reportJson.events && typeof reportJson.events === 'object', 'expected report.events object');
    assert.equal(reportJson.events.captureStatus, 'missing');
    assert.ok(Array.isArray(reportJson.events.warnings) && reportJson.events.warnings.length > 0, 'expected non-empty events.warnings');
    const warningText = reportJson.events.warnings.map((w) => (typeof w === 'string' ? w : JSON.stringify(w))).join(' ');
    assert.match(warningText, /retro\.events/);
    assert.match(warningText, /--events/);
    assert.match(reportMd, /retro\.events/);
    assert.match(reportMd, /--events/);
  });

  await t.test('00610 AC1: unreadable retro.events config with no --events flag records captureStatus "missing" and warns', (sub) => {
    const subRoot = makeProject(sub);
    const subRun = writeMinimalRun(subRoot, { runId: 'run-00610-ac1-unreadable' });
    const missingRelPath = '.sdw/state/monitor-events/missing.ndjson';
    fs.writeFileSync(
      path.join(subRoot, '.sdw', 'config.json'),
      JSON.stringify({ retro: { events: [`{projectRoot}/${missingRelPath}`] } }, null, 2),
      'utf8'
    );

    const subResult = runRetro(subRoot, ['--run-id', subRun.runId]);
    assert.equal(subResult.status, 0, subResult.stderr || subResult.stdout);

    const subJson = readJson(subRun.retroJsonPath);
    const subMd = fs.readFileSync(subRun.retroMdPath, 'utf8');

    assert.ok(subJson.events && typeof subJson.events === 'object', 'expected report.events object');
    assert.equal(subJson.events.captureStatus, 'missing');
    assert.ok(Array.isArray(subJson.events.warnings) && subJson.events.warnings.length > 0, 'expected non-empty events.warnings');
    const warningText = subJson.events.warnings.map((w) => (typeof w === 'string' ? w : JSON.stringify(w))).join(' ');
    assert.match(warningText, /retro\.events/);
    assert.match(warningText, /--events/);
    assert.match(subMd, /retro\.events/);
    assert.match(subMd, /--events/);
    assert.deepEqual(subJson.signals.event_warnings, [
      { path: missingRelPath, reason: 'not-found' }
    ]);
  });

  await t.test('00610 AC2: empty valid ndjson file records captureStatus "captured" with no missing-capture warning', (sub) => {
    const subRoot = makeProject(sub);
    const subRun = writeMinimalRun(subRoot, { runId: 'run-00610-ac2-empty' });
    const eventsRelPath = '.sdw/state/monitor-events/empty.ndjson';
    const eventsFullPath = path.join(subRoot, eventsRelPath);
    fs.mkdirSync(path.dirname(eventsFullPath), { recursive: true });
    fs.writeFileSync(eventsFullPath, '', 'utf8');

    const subResult = runRetro(subRoot, ['--run-id', subRun.runId, '--events', eventsRelPath]);
    assert.equal(subResult.status, 0, subResult.stderr || subResult.stdout);

    const subJson = readJson(subRun.retroJsonPath);
    const subMd = fs.readFileSync(subRun.retroMdPath, 'utf8');

    assert.ok(subJson.events && typeof subJson.events === 'object', 'expected report.events object');
    assert.equal(subJson.events.captureStatus, 'captured');
    assert.ok(Array.isArray(subJson.events.warnings), 'expected events.warnings array');
    const warningText = subJson.events.warnings.map((w) => (typeof w === 'string' ? w : JSON.stringify(w))).join(' ');
    assert.doesNotMatch(warningText, /event_capture_missing|no event capture|retro\.events|--events/i);
    assert.doesNotMatch(subMd, /event_capture_missing|no event capture|retro\.events|--events/i);
    assert.deepEqual(subJson.signals.events, []);
  });

  await t.test('00610 AC3: valid ndjson file with error events preserves grouping deterministically and records captureStatus "captured"', (sub) => {
    const subRoot = makeProject(sub);
    const subRun = writeMinimalRun(subRoot, { runId: 'run-00610-ac3-grouped' });
    const eventsRelPath = '.sdw/state/monitor-events/grouped.ndjson';
    writeNdjson(path.join(subRoot, eventsRelPath), [
      { ts: '2026-12-23T00:01:00.000Z', skill: 'sdw-run', category: 'timeout', step: '4', runId: subRun.runId },
      { ts: '2026-12-23T00:02:00.000Z', skill: 'sdw-run', category: 'timeout', step: '4', runId: subRun.runId },
      { ts: '2026-12-23T00:03:00.000Z', skill: 'sdw-ship-pr', category: 'check-fail', step: '8', runId: subRun.runId }
    ]);

    const first = runRetro(subRoot, ['--run-id', subRun.runId, '--events', eventsRelPath]);
    assert.equal(first.status, 0, first.stderr || first.stdout);
    const firstJson = readJson(subRun.retroJsonPath);
    const firstMd = fs.readFileSync(subRun.retroMdPath, 'utf8');

    const second = runRetro(subRoot, ['--run-id', subRun.runId, '--events', eventsRelPath]);
    assert.equal(second.status, 0, second.stderr || second.stdout);
    const secondJson = readJson(subRun.retroJsonPath);

    assert.ok(firstJson.events && typeof firstJson.events === 'object', 'expected report.events object');
    assert.equal(firstJson.events.captureStatus, 'captured');
    assert.equal(secondJson.events.captureStatus, 'captured');
    const warningText = firstJson.events.warnings.map((w) => (typeof w === 'string' ? w : JSON.stringify(w))).join(' ');
    assert.doesNotMatch(warningText, /event_capture_missing|no event capture|retro\.events|--events/i);
    assert.doesNotMatch(firstMd, /event_capture_missing|no event capture|retro\.events|--events/i);
    assert.deepEqual(firstJson.signals.events, [
      {
        skill: 'sdw-run',
        category: 'timeout',
        step: '4',
        runId: subRun.runId,
        count: 2,
        citations: [{ path: eventsRelPath, lines: [1, 2] }]
      },
      {
        skill: 'sdw-ship-pr',
        category: 'check-fail',
        step: '8',
        runId: subRun.runId,
        count: 1,
        citations: [{ path: eventsRelPath, lines: [3] }]
      }
    ]);
    assert.deepEqual(secondJson.signals.events, firstJson.signals.events);
  });
});

test('AC3: grouped captured-error signals emit skill, category, step, runId, and count even when state.errors is empty', (t) => {
  const root = makeProject(t);
  const run = writeMinimalRun(root, { runId: 'run-ac3-grouped', errors: [] });

  const eventsPath = path.join(root, '.sdw', 'state', 'monitor-events', 'capture.ndjson');
  writeNdjson(eventsPath, [
    {
      ts: '2026-12-23T00:01:00.000Z',
      skill: 'sdw-run',
      category: 'transient-timeout',
      step: '4',
      runId: run.runId,
      message: 'attempt 1 timed out'
    },
    {
      ts: '2026-12-23T00:02:00.000Z',
      skill: 'sdw-run',
      category: 'transient-timeout',
      step: '4',
      runId: run.runId,
      message: 'attempt 2 timed out'
    },
    {
      ts: '2026-12-23T00:06:00.000Z',
      skill: 'sdw-ship-pr',
      category: 'post-complete-failure',
      step: '8',
      runId: run.runId,
      message: 'failure recorded after step 8 completed'
    }
  ]);

  const result = runRetro(root, ['--run-id', run.runId, '--events', '.sdw/state/monitor-events/capture.ndjson']);
  assert.equal(result.status, 0, result.stderr || result.stdout);

  const reportJson = readJson(run.retroJsonPath);
  const reportMd = fs.readFileSync(run.retroMdPath, 'utf8');

  const signals = reportJson.signals && Array.isArray(reportJson.signals.events) ? reportJson.signals.events : [];
  const timeoutSignal = signals.find(
    (s) => s.skill === 'sdw-run' && s.category === 'transient-timeout' && String(s.step) === '4' && s.runId === run.runId
  );
  const postCompleteSignal = signals.find(
    (s) => s.skill === 'sdw-ship-pr' && s.category === 'post-complete-failure' && String(s.step) === '8' && s.runId === run.runId
  );

  assert.ok(timeoutSignal, 'expected grouped signal for sdw-run/transient-timeout/step 4');
  assert.equal(timeoutSignal.count, 2);
  assert.ok(postCompleteSignal, 'expected grouped signal for sdw-ship-pr/post-complete-failure/step 8');
  assert.equal(postCompleteSignal.count, 1);

  assert.match(reportMd, /sdw-run/);
  assert.match(reportMd, /transient-timeout/);
  assert.match(reportMd, /post-complete-failure/);
  assert.match(reportMd, /count/i);
});

test('AC4: event signals cite only capture file paths and line numbers and never leak raw payload secrets', (t) => {
  const root = makeProject(t);
  const run = writeMinimalRun(root, { runId: 'run-ac4-redact' });

  const syntheticToken = ['ghp', 'A'.repeat(36)].join('_');
  const syntheticAuth = ['Bearer', 'synthetic-credential-9876543210'].join(' ');
  const eventsRelPath = '.sdw/state/monitor-events/secrets.ndjson';
  const eventsPath = path.join(root, eventsRelPath);

  writeNdjson(eventsPath, [
    {
      ts: '2026-12-23T00:01:00.000Z',
      skill: 'sdw-run',
      category: 'auth-failure',
      step: '4',
      runId: run.runId,
      message: `request failed with ${syntheticToken}`,
      payload: { authorization: syntheticAuth, rawBody: `secret=${syntheticToken}` }
    }
  ]);

  const result = runRetro(root, ['--run-id', run.runId, '--events', eventsRelPath]);
  assert.equal(result.status, 0, result.stderr || result.stdout);

  const reportJson = readJson(run.retroJsonPath);
  const reportMd = fs.readFileSync(run.retroMdPath, 'utf8');
  const serialized = JSON.stringify(reportJson);

  assert.doesNotMatch(serialized, new RegExp(syntheticToken));
  assert.doesNotMatch(serialized, /synthetic-credential-9876543210/);
  assert.doesNotMatch(reportMd, new RegExp(syntheticToken));
  assert.doesNotMatch(reportMd, /synthetic-credential-9876543210/);

  const signals = reportJson.signals && Array.isArray(reportJson.signals.events) ? reportJson.signals.events : [];
  assert.equal(signals.length, 1);
  const signal = signals[0];
  assert.equal(signal.skill, 'sdw-run');
  assert.equal(signal.category, 'auth-failure');
  assert.equal(signal.count, 1);
  assert.ok(Array.isArray(signal.citations) && signal.citations.length === 1, 'expected one citation for line 1');
  assert.equal(signal.citations[0].path, eventsRelPath);
  assert.deepEqual(signal.citations[0].lines, [1]);
});

test('AC5: --events with an empty value exits with code 1', (t) => {
  const root = makeProject(t);
  const run = writeMinimalRun(root, { runId: 'run-ac5-empty' });

  const result = runRetro(root, ['--run-id', run.runId, '--events', '']);
  assert.equal(result.status, 1, `expected exit code 1, got ${result.status}`);
});

test('AC5: --events with a whitespace-only value exits with code 1', (t) => {
  const root = makeProject(t);
  const run = writeMinimalRun(root, { runId: 'run-ac5-whitespace' });

  const result = runRetro(root, ['--run-id', run.runId, '--events', '   ']);
  assert.equal(result.status, 1, `expected exit code 1, got ${result.status}`);
});

test('AC6: unreadable --events file reports structured warning in signals.event_warnings without failing', (t) => {
  const root = makeProject(t);
  const run = writeMinimalRun(root, { runId: 'run-ac6-missing' });
  const missingRelPath = '.sdw/state/monitor-events/does-not-exist.ndjson';

  const result = runRetro(root, ['--run-id', run.runId, '--events', missingRelPath]);
  assert.equal(result.status, 0, result.stderr || result.stdout);

  const reportJson = readJson(run.retroJsonPath);
  const reportMd = fs.readFileSync(run.retroMdPath, 'utf8');

  assert.equal(typeof reportJson.signals, 'object');
  assert.deepEqual(reportJson.signals.events, []);
  assert.deepEqual(reportJson.signals.event_warnings, [
    { path: missingRelPath, reason: 'not-found' }
  ]);
  assert.match(reportMd, /does-not-exist\.ndjson/);
  assert.match(reportMd, /not-found/);
});

test('AC6: malformed .ndjson lines report structured warnings while valid lines are still grouped', (t) => {
  const root = makeProject(t);
  const run = writeMinimalRun(root, { runId: 'run-ac6-malformed' });
  const eventsRelPath = '.sdw/state/monitor-events/mixed.ndjson';
  const eventsPath = path.join(root, eventsRelPath);

  fs.mkdirSync(path.dirname(eventsPath), { recursive: true });
  fs.writeFileSync(
    eventsPath,
    [
      '{not-json',
      JSON.stringify({
        ts: '2026-12-23T00:01:00.000Z',
        skill: 'sdw-run',
        category: 'transient-error',
        step: '4',
        runId: run.runId
      }),
      '["not-an-object"]',
      ''
    ].join('\n'),
    'utf8'
  );

  const result = runRetro(root, ['--run-id', run.runId, '--events', eventsRelPath]);
  assert.equal(result.status, 0, result.stderr || result.stdout);

  const reportJson = readJson(run.retroJsonPath);

  assert.equal(typeof reportJson.signals, 'object');
  assert.deepEqual(reportJson.signals.event_warnings, [
    { path: eventsRelPath, line: 1, reason: 'malformed-json' },
    { path: eventsRelPath, line: 3, reason: 'malformed-json' }
  ]);
  assert.equal(reportJson.signals.events.length, 1);
  assert.equal(reportJson.signals.events[0].skill, 'sdw-run');
  assert.equal(reportJson.signals.events[0].category, 'transient-error');
  assert.equal(reportJson.signals.events[0].count, 1);
  assert.deepEqual(reportJson.signals.events[0].citations, [
    { path: eventsRelPath, lines: [2] }
  ]);
});

test('AC7: retro.events (default []) is defined consistently across all 5 config and schema files', () => {
  const repoSchema = readJson(path.join(REPO_ROOT, '.sdw', 'config.schema.json'));
  const skillSchema = readJson(path.join(REPO_ROOT, 'skills', 'sdw-config', 'references', 'config.schema.json'));
  const repoConfig = readJson(path.join(REPO_ROOT, '.sdw', 'config.json'));
  const configSpecMd = fs.readFileSync(
    path.join(REPO_ROOT, 'skills', 'sdw-config', 'references', 'config_spec.md'),
    'utf8'
  );
  const sdwConfigSrc = fs.readFileSync(
    path.join(REPO_ROOT, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs'),
    'utf8'
  );

  const expectedProp = {
    type: 'array',
    items: { type: 'string' },
    default: []
  };

  for (const [label, schema] of [
    ['.sdw/config.schema.json', repoSchema],
    ['skills/sdw-config/references/config.schema.json', skillSchema]
  ]) {
    const eventsProp = schema && schema.properties && schema.properties.retro && schema.properties.retro.properties
      ? schema.properties.retro.properties.events
      : undefined;
    assert.ok(eventsProp, `${label} must define properties.retro.properties.events`);
    assert.equal(eventsProp.type, expectedProp.type, `${label} retro.events.type must be array`);
    assert.deepEqual(eventsProp.items, expectedProp.items, `${label} retro.events.items must be { type: "string" }`);
    assert.deepEqual(eventsProp.default, expectedProp.default, `${label} retro.events.default must be []`);
  }

  assert.ok(
    repoConfig && repoConfig.retro && Array.isArray(repoConfig.retro.events),
    '.sdw/config.json must define retro.events as an array'
  );
  assert.ok(
    repoConfig.retro.events.every((entry) => typeof entry === 'string' && entry.trim().length > 0),
    '.sdw/config.json retro.events entries must be non-empty strings'
  );

  assert.match(configSpecMd, /"events":\s*\{[\s\S]*?"default":\s*\[\]/, 'config_spec.md schema must define retro.events with default []');
  assert.match(configSpecMd, /`retro\.events`/, 'config_spec.md property table must document retro.events');

  const sdwConfig = require(path.join(REPO_ROOT, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs'));
  assert.ok(
    sdwConfig.DEFAULT_CONFIG && sdwConfig.DEFAULT_CONFIG.retro && Array.isArray(sdwConfig.DEFAULT_CONFIG.retro.events),
    'sdw_config.cjs DEFAULT_CONFIG.retro.events must be an array'
  );
  assert.deepEqual(sdwConfig.DEFAULT_CONFIG.retro.events, [], 'sdw_config.cjs DEFAULT_CONFIG.retro.events must default to []');
  assert.match(sdwConfigSrc, /"events":\s*\{[\s\S]*?"default":\s*\[\]/, 'sdw_config.cjs DEFAULT_SCHEMA must define retro.events with default []');
});

test('CR-001: {projectRoot}/../, relative ../, and symlink escapes emit outside-project-root without reading external content', (t) => {
  const root = makeProject(t);
  const outsideDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-retro-outside-'));
  t.after(() => fs.rmSync(outsideDir, { recursive: true, force: true }));

  const outsideFile = path.join(outsideDir, 'outside.ndjson');
  writeNdjson(outsideFile, [
    {
      ts: '2026-12-23T00:01:00.000Z',
      skill: 'sdw-run',
      category: 'outside-secret-sentinel',
      step: '4',
      runId: 'run-cr001'
    }
  ]);

  const relEscape = path.posix.join('..', path.basename(outsideDir), 'outside.ndjson');
  const tokenEscape = `{projectRoot}/${relEscape}`;
  const linkRelPath = '.sdw/state/monitor-events/escape-link.ndjson';
  const linkFullPath = path.join(root, linkRelPath);
  fs.mkdirSync(path.dirname(linkFullPath), { recursive: true });
  fs.symlinkSync(outsideFile, linkFullPath);

  const run = writeMinimalRun(root, { runId: 'run-cr001' });
  const result = runRetro(root, [
    '--run-id', run.runId,
    '--events', relEscape,
    '--events', tokenEscape,
    '--events', linkRelPath
  ]);
  assert.equal(result.status, 0, result.stderr || result.stdout);

  const reportJson = readJson(run.retroJsonPath);
  const serialized = JSON.stringify(reportJson);
  assert.doesNotMatch(serialized, /outside-secret-sentinel/);
  assert.deepEqual(reportJson.signals.events, []);

  const warnings = reportJson.signals.event_warnings;
  assert.equal(warnings.length, 2, `expected 2 outside-project-root warnings (deduped traversal + symlink), got ${JSON.stringify(warnings)}`);
  assert.ok(warnings.every((w) => w.reason === 'outside-project-root'));
  assert.ok(warnings.some((w) => w.path === linkRelPath));
});

test('CR-002: grouping keys redact secrets, reject non-primitives, strip control chars, and avoid NUL collisions', (t) => {
  const root = makeProject(t);
  const run = writeMinimalRun(root, { runId: 'run-cr002' });
  const dynamicAuth = ['Bearer', ['tok', '9876543210abcdef'].join('-')].join(' ');
  const dynamicToken = ['ghp', 'B'.repeat(36)].join('_');
  const eventsRelPath = '.sdw/state/monitor-events/cr002.ndjson';

  writeNdjson(path.join(root, eventsRelPath), [
    {
      skill: 'sdw-run',
      category: dynamicAuth,
      step: ['array-secret', dynamicToken],
      runId: { nested: dynamicToken }
    },
    {
      skill: 'a\u0000b',
      category: 'c',
      step: '1',
      runId: run.runId
    },
    {
      skill: 'a',
      category: 'b\u0000c',
      step: '1',
      runId: run.runId
    }
  ]);

  const result = runRetro(root, ['--run-id', run.runId, '--events', eventsRelPath]);
  assert.equal(result.status, 0, result.stderr || result.stdout);

  const reportJson = readJson(run.retroJsonPath);
  const reportMd = fs.readFileSync(run.retroMdPath, 'utf8');
  const serialized = JSON.stringify(reportJson);

  assert.doesNotMatch(serialized, /9876543210abcdef/);
  assert.doesNotMatch(serialized, new RegExp(dynamicToken));
  assert.doesNotMatch(serialized, /\[object Object\]/);
  assert.doesNotMatch(reportMd, /9876543210abcdef/);
  assert.doesNotMatch(reportMd, new RegExp(dynamicToken));

  const events = reportJson.signals.events;
  assert.equal(events.length, 3, 'distinct tuples containing embedded NUL bytes must not collide');
  const redactedEvent = events.find((e) => e.skill === 'sdw-run');
  assert.ok(redactedEvent, 'expected event for sdw-run');
  assert.equal(redactedEvent.category, 'Bearer [redacted]');
  assert.equal(redactedEvent.step, 'unknown');
  assert.equal(redactedEvent.runId, 'unknown');
});

test('CR-003: renderMarkdown escapes pipes, newlines, and backticks in event fields and warning paths', (t) => {
  const retro = require(RETRO_SCRIPT);
  const report = {
    runId: 'run-cr003',
    specSlug: 'spec-cr003',
    status: 'completed',
    statePath: '.sdw/state/run-cr003.state.json',
    artifactsDir: '.sdw/state/spec-cr003/run-cr003',
    generatedAt: '2026-12-23T00:00:00.000Z',
    inputs: [],
    transcripts: [],
    excludedInputs: [],
    candidates: [],
    candidateContract: retro.candidateContract(),
    signals: {
      timestamps: { steps: [] },
      retries: { scoreIterations: 0, reviewIterations: 0, reviewRounds: 0, dispatchAbandonments: 0 },
      abandonedDispatches: [],
      scoreIterations: { score: null, minScore: null, passed: null, iteration: 0 },
      gateRepairs: [],
      reviewFindings: { total: 0, open: 0, findings: [] },
      unresolvedThreads: { available: false, pending: [] },
      missingArtifacts: [],
      repeated_run_invocation: [],
      transcript_unreadable: [],
      leftover_run: [],
      events: [
        {
          skill: 'sdw|run',
          category: 'cat`tick',
          step: '4 | evil\n## Injected Heading',
          runId: 'run-cr003',
          count: 1,
          citations: [{ path: 'events/a`b|c.ndjson', lines: [2] }]
        }
      ],
      event_warnings: [
        { path: 'events/bad`path.ndjson', reason: 'not-found|extra' }
      ]
    }
  };

  const md = retro.renderMarkdown(report);
  // Hand-built fixture lacks the new ciReviewRounds field: renderMarkdown defaults it to 0.
  assert.match(md, /- CI review rounds: 0/);
  assert.doesNotMatch(md, /^## Injected Heading$/m);
  assert.match(md, /\| sdw\\\|run \| cat\\`tick \| 4 \\\| evil ## Injected Heading \| run-cr003 \| 1 \| `events\/a\\`b\\\|c\.ndjson:2` \|/);
  assert.match(md, /- `events\/bad\\`path\.ndjson`: event log warning \(not-found\\\|extra\)\./);
});

test('CR-005: repeatable --events flags deduplicate against retro.events config', (t) => {
  const root = makeProject(t);
  const run = writeMinimalRun(root, { runId: 'run-cr005' });
  const sharedRel = '.sdw/state/monitor-events/shared.ndjson';
  const extraRel = '.sdw/state/monitor-events/extra.ndjson';

  writeNdjson(path.join(root, sharedRel), [
    { skill: 'sdw-run', category: 'shared-cat', step: '4', runId: run.runId }
  ]);
  writeNdjson(path.join(root, extraRel), [
    { skill: 'sdw-ship-pr', category: 'extra-cat', step: '8', runId: run.runId }
  ]);
  fs.writeFileSync(
    path.join(root, '.sdw', 'config.json'),
    JSON.stringify({ retro: { events: [`{projectRoot}/${sharedRel}`] } }, null, 2),
    'utf8'
  );

  const result = runRetro(root, [
    '--run-id', run.runId,
    '--events', sharedRel,
    '--events', extraRel,
    '--events', extraRel
  ]);
  assert.equal(result.status, 0, result.stderr || result.stdout);

  const reportJson = readJson(run.retroJsonPath);
  assert.equal(reportJson.signals.events.length, 2);
  const shared = reportJson.signals.events.find((e) => e.category === 'shared-cat');
  const extra = reportJson.signals.events.find((e) => e.category === 'extra-cat');
  assert.equal(shared.count, 1, 'shared file must not be double-counted across retro.events and --events');
  assert.equal(extra.count, 1, 'repeated --events flag must be deduplicated');
});
