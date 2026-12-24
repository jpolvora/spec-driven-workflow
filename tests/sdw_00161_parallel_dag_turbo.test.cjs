'use strict';

// Spec 00161 (issue #234), task-2-test lane. AC6: a turbo run that records
// enableParallelDAG:true still plans and executes exactly one synthetic task
// sequentially. Turbo locks Step 4 to the primary tree; the parallel key never
// creates a worktree or a multi-envelope wave in this mode.
//
// Hermetic: temp git repositories only, no network, no gh. No production code
// is modified by this file.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execSync } = require('node:child_process');

const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const { installJudgeEnv } = require('./fixtures/judge_env.cjs');

installJudgeEnv();

const SLUG = 'fixture-ac6';
const SPEC_REL = '.sdw/specs/ac6-fixture.md';

function buildSpec(acCount) {
  const acs = Array.from({ length: acCount }, (_, i) =>
    `- AC${i + 1}: The system shall satisfy turbo criterion ${i + 1}.`);
  return [
    '---',
    `slug: ${SLUG}`,
    `title: "${SLUG}"`,
    '---',
    `# ${SLUG}`,
    '',
    'Exercises the turbo short path with the parallel DAG key enabled.',
    '',
    '## Implementation Plan',
    '',
    '## Acceptance Criteria',
    ...acs,
    ''
  ].join('\n');
}

function setupTurboRepo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00161-ac6-'));
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  fs.mkdirSync(path.join(root, 'src'), { recursive: true });
  fs.writeFileSync(path.join(root, SPEC_REL), buildSpec(4), 'utf8');
  fs.writeFileSync(path.join(root, 'src', 'app.cjs'), '// baseline\n', 'utf8');
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    enableParallelDAG: true,
    useWorktrees: true,
    implementation: { mode: 'subagent', segregateTests: false, testPatterns: [] }
  }, null, 2), 'utf8');
  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email test@example.com', { cwd: root, stdio: 'ignore' });
  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
  execSync('git add -A', { cwd: root, stdio: 'ignore' });
  execSync('git commit -qm baseline', { cwd: root, stdio: 'ignore' });
  return root;
}

function captureLogs(fn) {
  const lines = [];
  const origLog = console.log;
  const origErr = console.error;
  console.log = (...a) => lines.push(a.join(' '));
  console.error = (...a) => lines.push(a.join(' '));
  try {
    const result = fn();
    return { result, output: lines.join('\n') };
  } finally {
    console.log = origLog;
    console.error = origErr;
  }
}

function envelopeList(result) {
  if (Array.isArray(result.envelopes)) return result.envelopes;
  return result.envelope ? [result.envelope] : [];
}

test('00161 AC6: a turbo run with enableParallelDAG:true plans one synthetic sequential task', () => {
  const root = setupTurboRepo();
  try {
    const run = captureLogs(() => sdwRun.cmdRun({
      root, specPath: SPEC_REL, turbo: true, segregateTests: false
    }));
    assert.equal(run.result, 4, `turbo pauses at Step 4 dispatch: ${run.output}`);
    const state = stateManager.findLatestRunState(root);
    assert.equal(state.mode, 'turbo', 'the run is locked to turbo mode');
    assert.equal(state.steps[3].status, 'skipped', 'Step 3 DAG decomposition is skipped');
    assert.deepEqual(state.dagTasks.map((task) => task.id), ['task-turbo'], 'one synthetic task covers the spec');
    assert.equal(state.dagTasks[0].parallelizable, false, 'the synthetic task is not parallelizable');
    assert.equal(state.steps[3].output.mode, 'turbo', 'the Step 3 artifact records the turbo reason');

    const taskRecord = state.steps[4].tasks['task-turbo'];
    assert.ok(taskRecord, 'the synthetic task was dispatched at Step 4');
    assert.deepEqual(state.steps[4].dispatch.activeTaskIds, ['task-turbo'], 'only the synthetic task is active');
    assert.equal(taskRecord.workingDir, '.', 'the synthetic task runs in the primary working tree');
    assert.equal(taskRecord.worktree, undefined, 'no worktree is bound to the synthetic task');
    assert.equal(
      fs.existsSync(path.join(root, '.sdw', 'worktrees', state.runId)),
      false,
      'enableParallelDAG:true created no task worktree in turbo mode'
    );

    const second = captureLogs(() => sdwRun.cmdTaskNext({ root, runId: state.runId }));
    assert.equal(second.result, 1, 'a second dispatch is refused while the synthetic task is in flight');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00161 AC6: Step 4 honors effective worktrees for the turbo synthetic task', () => {
  const root = setupTurboRepo();
  try {
    const synthetic = {
      id: 'task-turbo',
      title: 'Turbo: fixture-ac6',
      role: 'implementation',
      level: 0,
      parallelizable: false,
      coveredAcs: ['AC1', 'AC2', 'AC3', 'AC4'],
      targetFiles: ['src/app.cjs'],
      dependencies: [],
      status: 'pending',
      turbo: true
    };
    const runId = 'run-ac6-forced';
    const state = stateManager.createRunState({
      root, specPath: SPEC_REL, slug: SLUG, runId, overwrite: true, mode: 'turbo'
    });
    state.mode = 'turbo';
    state.specPath = SPEC_REL;
    state.currentStep = 4;
    state.dagTasks = [synthetic];
    state.steps[3].status = 'skipped';
    state.steps[3].output = { tasks: [synthetic], mode: 'turbo' };
    state.steps[4].status = 'awaiting_implementation';
    // Adversarial: pretend the run was created with worktrees effective for
    // parallel DAG work. Turbo must still force one primary-tree dispatch.
    state.useWorktrees = true;
    state.worktreeDecision = { effective: true, source: 'parallel-dag' };
    state.runtimeOverrides = { useWorktrees: true, worktreesSource: 'parallel-dag' };
    stateManager.saveRunState(root, state);

    const result = sdwRun.dispatchNextTask({
      targetRoot: root,
      state: stateManager.loadRunState(root, runId),
      dagPlan: { tasks: [synthetic], execMode: 'parallel' },
      specAcs: dagPlanner.parseAcceptanceCriteria(fs.readFileSync(path.join(root, SPEC_REL), 'utf8')),
      specSlug: SLUG,
      specPath: SPEC_REL,
      options: { worktrees: true },
      config: { enableParallelDAG: true, useWorktrees: true }
    });
    assert.equal(result.ok, true, `dispatch succeeds: ${result.reason || ''}`);
    const envelopes = envelopeList(result);
    // Worktrees effective: turbo dispatches the synthetic task in its own
    // isolated worktree rather than silently falling back to the primary tree.
    const worktreeRel = `.sdw/worktrees/${runId}/task-turbo`;
    assert.equal(envelopes.length, 1, 'turbo dispatches exactly one envelope');
    assert.equal(envelopes[0].taskId, 'task-turbo');
    assert.equal(envelopes[0].workingDir, worktreeRel, 'the envelope binds the task worktree');
    assert.equal(envelopes[0].worktree, worktreeRel, 'the envelope carries the worktree binding');
    assert.equal(envelopes[0].worktreeBranch, `task/${runId}/task-turbo`);
    assert.equal(
      fs.existsSync(path.join(root, '.sdw', 'worktrees', runId, 'task-turbo')),
      true,
      'the synthetic task worktree is created'
    );
    assert.deepEqual(
      result.state.steps[4].dispatch.activeTaskIds,
      ['task-turbo'],
      'the active set holds only the synthetic task'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
