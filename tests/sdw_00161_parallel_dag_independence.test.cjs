'use strict';

// Spec 00161 (issue #234), task-2-test lane. AC4: the planner and the Step 4
// dispatcher must never co-dispatch tasks whose targetFiles overlap, whose
// dependencies relate them, or that form a test/impl pair.
//
// Hermetic: every case builds its own temp project and temp git repository.
// No network, no gh, no production code is modified by this file.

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

const SLUG = 'fixture-ac4';
const RUN_ID = 'run-ac4-fixed';
const SPEC_REL = '.sdw/specs/ac4-fixture.md';
const FILES = ['src/a.cjs', 'src/b.cjs', 'src/c.cjs', 'src/d.cjs', 'src/e.cjs', 'src/f.cjs'];

function buildSpec(acCount) {
  const acs = Array.from({ length: acCount }, (_, i) =>
    `- AC${i + 1}: The system shall isolate independent work item${i + 1}.`);
  return [
    '---',
    `slug: ${SLUG}`,
    `title: "${SLUG}"`,
    '---',
    '# Specification',
    '',
    '## Description',
    'Exercises parallel DAG independence fences with disjoint production files.',
    '',
    '## Target Files',
    ...FILES.map((file) => `- \`${file}\``),
    '',
    '## Acceptance Criteria',
    ...acs,
    ''
  ].join('\n');
}

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function createRepo(root, files) {
  for (const file of files) {
    fs.mkdirSync(path.join(root, path.dirname(file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), '// baseline\n', 'utf8');
  }
  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email test@example.com', { cwd: root, stdio: 'ignore' });
  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
  execSync('git add -A', { cwd: root, stdio: 'ignore' });
  execSync('git commit -qm baseline', { cwd: root, stdio: 'ignore' });
}

// A run already parked at Step 4 with `tasks` recorded as a co-dispatchable
// wave. Worktrees are effective so parallel selection can actually engage.
function setupDispatchFixture(tasks) {
  const root = makeTempDir('sdw-00161-ac4-');
  const spec = buildSpec(2);
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  fs.writeFileSync(path.join(root, SPEC_REL), spec, 'utf8');
  const config = {
    specsDir: '{projectRoot}/.sdw/specs',
    enableParallelDAG: true,
    useWorktrees: true,
    implementation: { mode: 'subagent', segregateTests: false, testPatterns: [] },
    dag: { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 }
  };
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), `${JSON.stringify(config, null, 2)}\n`, 'utf8');
  createRepo(root, FILES);

  const state = stateManager.createRunState({ root, specPath: SPEC_REL, slug: SLUG, runId: RUN_ID, overwrite: true });
  state.specPath = SPEC_REL;
  state.status = 'paused';
  state.currentStep = 4;
  state.dagTasks = tasks;
  state.steps[3].status = 'completed';
  state.steps[3].output = { tasks, execMode: 'parallel' };
  state.steps[4].status = 'awaiting_implementation';
  state.useWorktrees = true;
  state.worktreeDecision = { effective: true, source: 'parallel-dag' };
  state.runtimeOverrides = { useWorktrees: true, worktreesSource: 'parallel-dag' };
  stateManager.saveRunState(root, state);
  return { root, spec, config, stateFile: stateManager.getStateFilePath(root, RUN_ID) };
}

function dispatchFixture(fixture, tasks) {
  return sdwRun.dispatchNextTask({
    targetRoot: fixture.root,
    state: JSON.parse(fs.readFileSync(fixture.stateFile, 'utf8')),
    dagPlan: { tasks, execMode: 'parallel' },
    specAcs: dagPlanner.parseAcceptanceCriteria(fixture.spec),
    specSlug: SLUG,
    specPath: SPEC_REL,
    options: { worktrees: true },
    config: fixture.config
  });
}

function envelopeList(result) {
  if (Array.isArray(result.envelopes)) return result.envelopes;
  return result.envelope ? [result.envelope] : [];
}

function implTask(id, acId, file, extra = {}) {
  return {
    id,
    title: id,
    role: 'implementation',
    level: 0,
    parallelizable: true,
    coveredAcs: [acId],
    targetFiles: [file],
    dependencies: [],
    status: 'pending',
    ...extra
  };
}

// -------------------------------------------------------- planner surface ---

test('00161 AC4 (planner): overlapping standard units never share a wave when parallel DAG is on', () => {
  const root = makeTempDir('sdw-00161-ac4-plan-');
  try {
    const spec = buildSpec(6); // standard: two units share the full file list
    const plan = dagPlanner.generateDagPlan(spec, {
      slug: SLUG,
      targetRoot: root,
      blueprint: { targetFiles: FILES.slice(0, 2) },
      segregateTests: false,
      enableParallelDAG: true,
      config: { enableParallelDAG: true, dag: { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 } },
      quiet: true
    });
    assert.notEqual(plan.refused, true, 'the overlapping fixture still plans');
    assert.equal(plan.execMode, 'sequential', 'shared targetFiles keep the plan sequential');
    assert.ok(plan.tasks.every((task) => task.parallelizable === false), 'no task is marked parallelizable');
    assert.ok(
      plan.levels.every((wave) => wave.length === 1),
      `two overlapping units land in separate waves: ${JSON.stringify(plan.levels)}`
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00161 AC4 (planner): a test/impl pair is never co-dispatchable', () => {
  const root = makeTempDir('sdw-00161-ac4-plan-');
  try {
    const spec = buildSpec(12); // complex (>10 ACs): three units, segregated test/impl tasks
    const plan = dagPlanner.generateDagPlan(spec, {
      slug: SLUG,
      targetRoot: root,
      blueprint: { targetFiles: FILES },
      segregateTests: true,
      enableParallelDAG: true,
      config: { enableParallelDAG: true, dag: { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 } },
      quiet: true
    });
    assert.notEqual(plan.refused, true, 'the segregated fixture still plans');
    for (const unit of [1, 2, 3]) {
      const testTask = plan.tasks.find((task) => task.id === `task-${unit}-test`);
      const implTaskForUnit = plan.tasks.find((task) => task.id === `task-${unit}-impl`);
      assert.ok(testTask && implTaskForUnit, `unit ${unit} has a test and an impl task`);
      assert.notEqual(
        testTask.level,
        implTaskForUnit.level,
        `unit ${unit} test and impl never share a wave`
      );
      assert.ok(
        (implTaskForUnit.dependencies || []).includes(testTask.id),
        `unit ${unit} impl depends on its test`
      );
    }
    for (const wave of plan.levels) {
      const ids = wave.map((id) => plan.tasks.find((task) => task.id === id));
      const hasTest = ids.some((task) => task && task.role === 'test_author');
      const hasImpl = ids.some((task) => task && task.role === 'implementation');
      assert.equal(hasTest && hasImpl, false, `no wave holds both a test and an impl task: ${JSON.stringify(wave)}`);
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ------------------------------------------------------ dispatcher surface ---

test('00161 AC4 (dispatcher): disjoint same-wave tasks still co-dispatch (control)', () => {
  const tasks = [implTask('task-a', 'AC1', 'src/a.cjs'), implTask('task-b', 'AC2', 'src/b.cjs')];
  const fixture = setupDispatchFixture(tasks);
  try {
    const result = dispatchFixture(fixture, tasks);
    assert.equal(result.ok, true, `control dispatch succeeds: ${result.reason || ''}`);
    assert.equal(
      envelopeList(result).length,
      2,
      'pairwise disjoint parallelizable tasks produce two envelopes'
    );
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('00161 AC4 (dispatcher): overlapping targetFiles collapse to one envelope', () => {
  const tasks = [implTask('task-a', 'AC1', 'src/a.cjs'), implTask('task-b', 'AC2', 'src/a.cjs')];
  const fixture = setupDispatchFixture(tasks);
  try {
    const result = dispatchFixture(fixture, tasks);
    assert.equal(result.ok, true, `dispatch succeeds: ${result.reason || ''}`);
    assert.equal(envelopeList(result).length, 1, 'overlapping targetFiles are never co-dispatched');
    assert.deepEqual(result.state.steps[4].dispatch.activeTaskIds, ['task-a'], 'only the non-overlapping task is active');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('00161 AC4 (dispatcher): overlapping coveredAcs collapse to one envelope', () => {
  const tasks = [implTask('task-a', 'AC1', 'src/a.cjs'), implTask('task-b', 'AC1', 'src/b.cjs')];
  const fixture = setupDispatchFixture(tasks);
  try {
    const result = dispatchFixture(fixture, tasks);
    assert.equal(result.ok, true, `dispatch succeeds: ${result.reason || ''}`);
    assert.equal(envelopeList(result).length, 1, 'shared acceptance criteria are never co-dispatched');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('00161 AC4 (dispatcher): a test/impl pair collapses to one envelope', () => {
  const tasks = [
    implTask('task-1-test', 'AC1', 'src/a.cjs', { role: 'test_author' }),
    implTask('task-1-impl', 'AC1', 'src/b.cjs', { role: 'implementation' })
  ];
  const fixture = setupDispatchFixture(tasks);
  try {
    const result = dispatchFixture(fixture, tasks);
    assert.equal(result.ok, true, `dispatch succeeds: ${result.reason || ''}`);
    assert.equal(envelopeList(result).length, 1, 'a test/impl pair is never co-dispatched');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('00161 AC4 (dispatcher): dependency-related tasks collapse to one envelope', () => {
  // task-b depends on task-a; both are otherwise disjoint and parallelizable.
  const tasks = [
    implTask('task-a', 'AC1', 'src/a.cjs'),
    implTask('task-b', 'AC2', 'src/b.cjs', { dependencies: ['task-a'] })
  ];
  const fixture = setupDispatchFixture(tasks);
  try {
    const result = dispatchFixture(fixture, tasks);
    assert.equal(result.ok, true, `dispatch succeeds: ${result.reason || ''}`);
    assert.equal(envelopeList(result).length, 1, 'dependency-related tasks are never co-dispatched');
    assert.equal(envelopeList(result)[0].taskId, 'task-a', 'the dependency (task-a) is the one dispatched');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});
