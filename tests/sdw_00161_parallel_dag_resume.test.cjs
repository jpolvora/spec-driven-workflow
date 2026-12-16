'use strict';

// Spec 00161 (issue #234), task-3-test lane. AC7:
//   - `dag preview --json` reports the resolved execMode, waves, and per-task
//     parallelizable flags.
//   - `resume` preserves the recorded parallel setting and any in-flight wave
//     (every active envelope is re-emitted, read-only, even if the on-disk
//     config no longer enables parallel DAG).
//
// Hermetic: every case builds its own temp project and temp git repository.
// No network, no gh, no production code is modified by this file.
// TDD-red today: cmdResume re-emits only dispatch.activeTaskId and snapshots
// no parallel setting; dag preview already reports planner fields (green guard).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execSync } = require('node:child_process');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const implementationRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');
const { installJudgeEnv } = require('./fixtures/judge_env.cjs');

installJudgeEnv();

const SLUG = 'fixture-ac7';
const RUN_ID = 'run-ac7-fixed';
const SPEC_REL = '.sdw/specs/ac7-fixture.md';

function withCapturedConsole(fn) {
  const origLog = console.log;
  const origErr = console.error;
  const origWarn = console.warn;
  const lines = [];
  console.log = (...a) => { lines.push(a.join(' ')); };
  console.error = (...a) => { lines.push(a.join(' ')); };
  console.warn = (...a) => { lines.push(a.join(' ')); };
  try {
    const result = fn();
    return { result, output: lines.join('\n') };
  } finally {
    console.log = origLog;
    console.error = origErr;
    console.warn = origWarn;
  }
}

function buildSpec(acCount, files) {
  // cli + state + git => three touchpoints; with 9 ACs the planner classifies
  // the fixture as complex and chunks its six files into disjoint units.
  const acs = Array.from({ length: acCount }, (_, i) =>
    `- AC${i + 1}: The system shall handle cli state git item${i + 1}.`);
  return [
    '---',
    `slug: ${SLUG}`,
    `title: "${SLUG}"`,
    '---',
    '# Specification',
    '',
    '## Description',
    'Exercises parallel DAG resume with disjoint production files.',
    '',
    '## Target Files',
    ...files.map((file) => `- \`${file}\``),
    '',
    '## Acceptance Criteria',
    ...acs,
    ''
  ].join('\n');
}

function setupFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00161-ac7-'));
  const files = Array.from({ length: 6 }, (_, i) => `src/file${i + 1}.cjs`);
  const spec = buildSpec(9, files);
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  fs.writeFileSync(path.join(root, SPEC_REL), spec, 'utf8');
  for (const file of files) {
    fs.mkdirSync(path.join(root, path.dirname(file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), '// baseline\n', 'utf8');
  }
  const config = {
    specsDir: '{projectRoot}/.sdw/specs',
    enableParallelDAG: true,
    useWorktrees: true,
    implementation: { mode: 'subagent', segregateTests: false, testPatterns: [] },
    dag: { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 }
  };
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), `${JSON.stringify(config, null, 2)}\n`, 'utf8');

  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email test@example.com', { cwd: root, stdio: 'ignore' });
  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
  execSync('git add -A', { cwd: root, stdio: 'ignore' });
  execSync('git commit -qm baseline', { cwd: root, stdio: 'ignore' });

  const loaded = sdwRun.loadProjectConfig(root, {});
  const plan = dagPlanner.generateDagPlan(spec, {
    slug: SLUG,
    blueprint: { targetFiles: files },
    targetRoot: root,
    segregateTests: false,
    config: loaded,
    quiet: true
  });
  assert.notEqual(plan.refused, true, `the disjoint fixture must plan cleanly: ${plan.error || ''}`);
  return { root, spec, files, plan, config };
}

function writeConfig(root, config) {
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), `${JSON.stringify(config, null, 2)}\n`, 'utf8');
}

// A run parked at Step 4 with a two-task parallel wave in flight.
// `recorded` seeds plausible recorded-setting shapes so the assertion pins the
// behavior (resume honors what the run recorded) rather than one field name;
// the spec explicitly leaves the recorded field name open.
function parkParallelWave(fixture, activeIds, recorded) {
  const state = stateManager.createRunState({
    root: fixture.root, specPath: SPEC_REL, slug: SLUG, runId: RUN_ID, overwrite: true
  });
  state.specPath = SPEC_REL;
  state.status = 'paused';
  state.currentStep = 4;
  state.dagTasks = fixture.plan.tasks;
  state.steps[1].status = 'completed';
  state.steps[2].status = 'completed';
  state.steps[3].status = 'completed';
  state.steps[3].output = {
    tasks: fixture.plan.tasks,
    execMode: fixture.plan.execMode,
    levels: fixture.plan.levels
  };
  state.steps[4].status = 'awaiting_implementation';
  state.steps[4].dispatch = {
    activeTaskIds: activeIds.slice(),
    activeTaskId: activeIds[0],
    sequence: activeIds.length,
    dispatchedAt: new Date().toISOString(),
    abandonments: [],
    baseline: implementationRunner.captureDispatchBaseline(fixture.root)
  };
  for (const id of activeIds) {
    const task = fixture.plan.tasks.find((t) => t.id === id);
    state.steps[4].tasks[id] = {
      id,
      role: 'implementation',
      title: id,
      status: 'dispatched',
      targetFiles: (task && task.targetFiles) || [],
      coveredAcs: (task && task.coveredAcs) || [],
      dependencies: [],
      sequence: activeIds.indexOf(id) + 1,
      promptPath: `.sdw/state/${RUN_ID}/${id}-task.prompt.md`,
      evidencePath: `.sdw/state/${RUN_ID}/${id}-task.evidence.json`,
      workingDir: '.'
    };
  }
  if (recorded) {
    state.enableParallelDAG = true;
    state.parallelDag = { enabled: true, execMode: 'parallel' };
  }
  stateManager.saveRunState(fixture.root, state);
  return stateManager.getStateFilePath(fixture.root, RUN_ID);
}

function loadState(stateFile) {
  return JSON.parse(fs.readFileSync(stateFile, 'utf8'));
}

function firstParallelWave(plan) {
  const wave = (plan.levels || []).find((ids) => ids.length > 1)
    || plan.tasks.filter((task) => task.parallelizable === true).map((task) => task.id).slice(0, 2);
  assert.ok(wave.length >= 2, `the fixture must hold a multi-task wave; got ${JSON.stringify(wave)}`);
  return wave;
}

function dispatchedIds(output) {
  return [...output.matchAll(/\[Step 4: Dispatch\] (\S+) dispatched/g)].map((m) => m[1]);
}

// ------------------------------------------------------- reporting surface ---

test('00161 AC7: dag preview --json reports resolved execMode, waves, and parallelizable flags', () => {
  const fixture = setupFixture();
  try {
    const preview = withCapturedConsole(() => sdwRun.cmdDagPreview({
      root: fixture.root, specPath: SPEC_REL, json: true
    }));
    assert.equal(preview.result, 0, `dag preview --json succeeds: ${preview.output}`);

    let parsed;
    try { parsed = JSON.parse(preview.output.trim()); }
    catch (e) { throw new Error(`dag preview --json output is not JSON: ${preview.output.slice(0, 300)}`); }

    assert.equal(parsed.execMode, 'parallel', 'preview reports the resolved execMode from the enabled config');
    const waves = parsed.waves || parsed.levels;
    assert.ok(Array.isArray(waves), 'preview reports waves (waves or levels)');
    assert.ok(waves.some((wave) => Array.isArray(wave) && wave.length > 1), 'a resolved wave holds more than one task');
    assert.ok(Array.isArray(parsed.tasks) && parsed.tasks.length > 0, 'preview reports tasks');
    assert.ok(parsed.tasks.every((task) => typeof task.parallelizable === 'boolean'), 'every task carries a boolean parallelizable flag');
    assert.ok(
      parsed.tasks.filter((task) => task.parallelizable === true).length >= 2,
      'at least two tasks are flagged parallelizable'
    );
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------- resume surface ---

test('00161 AC7 (red): resume re-emits every in-flight wave envelope and leaves the active set read-only', () => {
  const fixture = setupFixture();
  try {
    const activeIds = firstParallelWave(fixture.plan).slice(0, 2);
    const stateFile = parkParallelWave(fixture, activeIds, false);
    const before = loadState(stateFile);

    const resumed = withCapturedConsole(() => sdwRun.cmdResume({ root: fixture.root, runId: RUN_ID }));
    assert.equal(resumed.result, 4, `resume pauses awaiting the in-flight wave: ${resumed.output}`);

    const emitted = dispatchedIds(resumed.output);
    assert.deepEqual(
      emitted.slice().sort(),
      activeIds.slice().sort(),
      `resume re-emits all ${activeIds.length} in-flight wave envelopes (got ${JSON.stringify(emitted)})`
    );
    assert.deepEqual(
      loadState(stateFile).steps[4].dispatch.activeTaskIds,
      before.steps[4].dispatch.activeTaskIds,
      'resume is read-only and does not shrink the in-flight wave'
    );
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('00161 AC7 (red): resume honors the recorded parallel setting when on-disk config disables it', () => {
  const fixture = setupFixture();
  try {
    const activeIds = firstParallelWave(fixture.plan).slice(0, 2);
    const stateFile = parkParallelWave(fixture, activeIds, true);
    // The run recorded parallel DAG at creation; a later config edit must not
    // silently turn it off on resume.
    writeConfig(fixture.root, { ...fixture.config, enableParallelDAG: false });

    const resumed = withCapturedConsole(() => sdwRun.cmdResume({ root: fixture.root, runId: RUN_ID }));
    assert.equal(resumed.result, 4, `resume pauses awaiting the in-flight wave: ${resumed.output}`);
    assert.deepEqual(
      dispatchedIds(resumed.output).slice().sort(),
      activeIds.slice().sort(),
      'the recorded parallel setting keeps the whole wave in flight after resume'
    );
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('00161 invariant: an abandoned wave task may be re-dispatched while siblings stay active', () => {
  const fixture = setupFixture();
  try {
    const activeIds = firstParallelWave(fixture.plan).slice(0, 2);
    const stateFile = parkParallelWave(fixture, activeIds, true);
    const [abandonedId, siblingId] = activeIds;

    const abandon = withCapturedConsole(() => sdwRun.cmdTaskAbandon({
      root: fixture.root, runId: RUN_ID, taskId: abandonedId, reason: 'worker lost'
    }));
    assert.equal(abandon.result, 0, `task abandon succeeds: ${abandon.output}`);
    assert.deepEqual(loadState(stateFile).steps[4].dispatch.activeTaskIds, [siblingId],
      'the sibling stays active after one wave member is abandoned');

    const next = withCapturedConsole(() => sdwRun.cmdTaskNext({ root: fixture.root, runId: RUN_ID }));
    assert.equal(next.result, 0, `task next re-dispatches the abandoned wave task: ${next.output}`);
    assert.match(next.output, new RegExp(`\\[Step 4: Dispatch\\] ${abandonedId} dispatched`),
      'the re-dispatched envelope names the abandoned task');

    const after = loadState(stateFile);
    assert.deepEqual(after.steps[4].dispatch.activeTaskIds.slice().sort(), activeIds.slice().sort(),
      'the re-dispatched task rejoins the in-flight wave instead of replacing it');
    assert.ok(after.steps[4].tasks[abandonedId].worktree,
      'the re-dispatched parallel task is bound to its own worktree');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});
