'use strict';

// Spec 00161 (issue #234), task-3-test lane. AC9:
//   With enableParallelDAG:true and no worktree-forbidding scope, the run
//   records worktrees effective with source `parallel-dag` and dispatches each
//   parallel task inside its own worktree; parallel dispatch never happens in
//   the primary tree.
//
// Hermetic: every case builds its own temp git repository. No network, no gh,
// no production code is modified by this file.
// TDD-red today: cmdRun never records a parallel-dag worktree decision at run
// creation (subagent mode actively disables worktrees). Given a recorded
// decision, dispatchNextTask already binds each parallel task to its own
// worktree (green control, same surface as AC3).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execSync } = require('node:child_process');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const { installJudgeEnv } = require('./fixtures/judge_env.cjs');

installJudgeEnv();

const SLUG = 'fixture-ac9';
const RUN_ID = 'run-ac9-fixed';
const SPEC_REL = '.sdw/specs/ac9-fixture.md';

function withCapturedConsole(fn) {
  const origLog = console.log;
  const origErr = console.error;
  const origWarn = console.warn;
  const lines = [];
  console.log = (...a) => { lines.push(a.join(' ')); };
  console.error = (...a) => { lines.push(a.join(' ')); };
  console.warn = (...a) => { lines.push(a.join(' ')); };
  try {
    return { result: fn(), output: lines.join('\n') };
  } finally {
    console.log = origLog;
    console.error = origErr;
    console.warn = origWarn;
  }
}

function buildSpec(acCount, files) {
  const acs = Array.from({ length: acCount }, (_, i) =>
    `- AC${i + 1}: The system shall handle cli state git item${i + 1}.`);
  return [
    '---',
    `slug: ${SLUG}`,
    `title: "${SLUG}"`,
    '---',
    `# ${SLUG}`,
    '',
    'Exercises parallel DAG worktree isolation with disjoint production files.',
    '',
    '## Implementation Plan',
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
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00161-ac9-'));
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
  return { root, spec, files, config, plan };
}

// The spec leaves the recorded field name open, so accept any of the natural
// shapes: a worktreeDecision object, a nested parallel-dag decision object, or
// a runtimeOverrides.worktreesSource marker paired with effective worktrees.
function recordsParallelDagWorktrees(value, seen = new Set()) {
  if (!value || typeof value !== 'object' || seen.has(value)) return false;
  seen.add(value);
  if (value.effective === true && value.source === 'parallel-dag') return true;
  if (value.worktreesSource === 'parallel-dag' && (value.useWorktrees === true || value.effective === true)) return true;
  return Object.values(value).some((child) => recordsParallelDagWorktrees(child, seen));
}

function firstParallelWave(plan) {
  const flagged = plan.tasks.filter((task) => task.parallelizable === true);
  assert.ok(flagged.length >= 2, `the fixture must hold a multi-task wave; got ${flagged.length}`);
  const level = Math.min(...flagged.map((task) => task.level));
  const wave = flagged.filter((task) => task.level === level);
  assert.ok(wave.length >= 2, `the lowest parallel wave holds several tasks; got ${JSON.stringify(wave.map((t) => t.id))}`);
  return wave;
}

function envelopeList(result) {
  if (Array.isArray(result.envelopes)) return result.envelopes;
  return result.envelope ? [result.envelope] : [];
}

function worktreeBinding(root, runId, envelope) {
  const expected = `.sdw/worktrees/${runId}/${envelope.taskId}`.replace(/\\/g, '/');
  const candidates = [envelope.worktree, envelope.worktreeRel, envelope.taskWorktree, envelope.taskWorktreeRel]
    .filter((v) => typeof v === 'string' && v.trim()).map((v) => v.replace(/\\/g, '/'));
  const matched = candidates.find((v) => v === expected || v.endsWith(`/${expected}`)) || null;
  const abs = matched ? path.resolve(root, matched.replace(/^\.?\//, '')) : null;
  return { expected, matched, isDir: Boolean(abs && fs.existsSync(abs) && fs.statSync(abs).isDirectory()) };
}

// ------------------------------------------------------ recording surface ---

test('00161 AC9 (red): a parallel-enabled run records worktrees effective with source parallel-dag', () => {
  const fixture = setupFixture();
  try {
    // No --no-worktrees, no --turbo, no sandbox marker: nothing forbids
    // worktrees. The decision is recorded at run creation, before Step 4.
    withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: SPEC_REL, segregateTests: false
    }));
    const state = stateManager.findLatestRunState(fixture.root);
    assert.ok(state, 'a run state was created');
    assert.notEqual(state.mode, 'turbo', 'the fixture run is not turbo');
    assert.equal(fs.existsSync(path.join(fixture.root, '.sdw', 'sandbox', '.sandbox-marker.json')), false,
      'the fixture run is not sandboxed');

    assert.equal(
      recordsParallelDagWorktrees(state),
      true,
      'run state records worktrees effective with source parallel-dag'
    );
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

// ------------------------------------------------------- dispatch surface ---

test('00161 AC9: a recorded parallel-dag decision dispatches each task in its own worktree, never the primary tree', () => {
  const fixture = setupFixture();
  try {
    const activeIds = firstParallelWave(fixture.plan).map((task) => task.id);
    const state = stateManager.createRunState({
      root: fixture.root, specPath: SPEC_REL, slug: SLUG, runId: RUN_ID, overwrite: true
    });
    state.specPath = SPEC_REL;
    state.status = 'paused';
    state.currentStep = 4;
    state.dagTasks = fixture.plan.tasks;
    state.steps[3].status = 'completed';
    state.steps[3].output = { tasks: fixture.plan.tasks, execMode: 'parallel', levels: fixture.plan.levels };
    state.steps[4].status = 'awaiting_implementation';
    // Simulate the decision a correct run-creation path records (AC9 test above).
    state.worktreeDecision = { effective: true, source: 'parallel-dag' };
    state.useWorktrees = true;
    stateManager.saveRunState(fixture.root, state);

    const result = sdwRun.dispatchNextTask({
      targetRoot: fixture.root,
      state: stateManager.loadRunState(fixture.root, RUN_ID),
      dagPlan: { tasks: fixture.plan.tasks, execMode: 'parallel' },
      specAcs: dagPlanner.parseAcceptanceCriteria(fixture.spec),
      specSlug: SLUG,
      specPath: SPEC_REL,
      options: {},
      config: fixture.config
    });

    assert.equal(result.ok, true, `parallel dispatch succeeds: ${result.reason || ''}`);
    const envelopes = envelopeList(result);
    assert.equal(envelopes.length, activeIds.length, 'one envelope per co-dispatchable task');
    assert.deepEqual(envelopes.map((e) => e.taskId).sort(), activeIds.slice().sort(), 'envelopes cover the wave');

    const bindings = envelopes.map((e) => worktreeBinding(fixture.root, RUN_ID, e));
    for (let i = 0; i < bindings.length; i += 1) {
      assert.ok(bindings[i].matched, `envelope ${envelopes[i].taskId} binds to ${bindings[i].expected}`);
      assert.equal(bindings[i].isDir, true, `worktree for ${envelopes[i].taskId} exists on disk`);
      assert.notEqual(envelopes[i].workingDir, '.', 'parallel dispatch never runs in the primary tree');
    }
    assert.equal(new Set(bindings.map((b) => b.matched)).size, envelopes.length, 'each task has its own worktree');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});
