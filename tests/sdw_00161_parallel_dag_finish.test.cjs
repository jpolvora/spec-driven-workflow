'use strict';

// Spec 00161 (issue #234), task-2-test lane. AC5: `task finish` for a wave
// task accepts any active wave task, rejects non-active ids, and serializes
// cherry-pick integration plus checkpoint tagging one task at a time. A cherry
// -pick conflict halts with exit 1, preserves the worktree, and writes no
// checkpoint for the conflicted task.
//
// Hermetic: temp git repositories only, no network, no gh. No production code
// is modified by this file.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execSync } = require('node:child_process');

const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const implementationRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const { installJudgeEnv } = require('./fixtures/judge_env.cjs');

installJudgeEnv();

const SLUG = 'fixture-ac5';
const RUN_ID = 'run-ac5-fixed';
const SPEC_REL = '.sdw/specs/ac5-fixture.md';
const BASELINE = 'line one\nline two\nline three\n';

function buildSpec() {
  return [
    '---',
    `slug: ${SLUG}`,
    `title: "${SLUG}"`,
    '---',
    '# Specification',
    '',
    '## Description',
    'Exercises wave task finish acceptance, serialization, and conflict halting.',
    '',
    '## Acceptance Criteria',
    '- AC1: The system shall integrate the first wave task.',
    '- AC2: The system shall integrate the second wave task.',
    '- AC3: The system shall remain unclaimed by a non-active task.',
    ''
  ].join('\n');
}

function setupFinishFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00161-ac5-'));
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  fs.writeFileSync(path.join(root, SPEC_REL), buildSpec(), 'utf8');
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    enableParallelDAG: true,
    useWorktrees: false,
    implementation: { mode: 'subagent', segregateTests: false, testPatterns: [] }
  }, null, 2), 'utf8');
  fs.writeFileSync(path.join(root, 'app.cjs'), BASELINE, 'utf8');
  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email test@example.com', { cwd: root, stdio: 'ignore' });
  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
  execSync('git add -A', { cwd: root, stdio: 'ignore' });
  execSync('git commit -qm baseline', { cwd: root, stdio: 'ignore' });

  const dagTasks = [1, 2, 3].map((n) => ({
    id: `task-${n}`,
    title: `task-${n}`,
    role: 'implementation',
    level: 0,
    parallelizable: true,
    coveredAcs: [`AC${n}`],
    targetFiles: ['app.cjs'],
    dependencies: [],
    status: 'pending'
  }));
  const state = stateManager.createRunState({ root, specPath: SPEC_REL, slug: SLUG, runId: RUN_ID, overwrite: true });
  state.specPath = SPEC_REL;
  state.status = 'paused';
  state.currentStep = 4;
  state.dagTasks = dagTasks;
  state.steps[3].status = 'completed';
  state.steps[3].output = { tasks: dagTasks, execMode: 'parallel' };
  state.steps[4].status = 'awaiting_implementation';
  state.steps[4].dispatch = {
    activeTaskIds: ['task-1', 'task-2'],
    activeTaskId: 'task-1',
    sequence: 2,
    dispatchedAt: new Date().toISOString(),
    abandonments: [],
    baseline: implementationRunner.captureDispatchBaseline(root)
  };
  // Seed the dispatched task records the way `task next` does, so a wave task
  // carries its write set and covered ACs into `task finish`.
  for (const task of dagTasks) {
    if (task.id === 'task-3') continue; // planned but not part of the active wave
    state.steps[4].tasks[task.id] = {
      id: task.id,
      role: 'implementation',
      title: task.id,
      status: 'dispatched',
      targetFiles: ['app.cjs'],
      coveredAcs: task.coveredAcs,
      dependencies: [],
      sequence: task.id === 'task-1' ? 1 : 2,
      promptPath: '',
      evidencePath: '',
      workingDir: '.'
    };
  }
  stateManager.saveRunState(root, state);
  return { root, stateFile: stateManager.getStateFilePath(root, RUN_ID) };
}

function load(fixture) {
  return JSON.parse(fs.readFileSync(fixture.stateFile, 'utf8'));
}

function writeEvidence(fixture, taskId, acId) {
  const evidencePath = path.join(fixture.root, `${taskId}.evidence.json`);
  fs.writeFileSync(evidencePath, JSON.stringify({
    taskId,
    status: 'success',
    acIds: [acId],
    filesChanged: ['app.cjs'],
    tests: [{ name: `${taskId} focused check`, status: 'passed' }],
    summary: `${taskId} integrated`
  }, null, 2), 'utf8');
  return evidencePath;
}

function captureLogs(fn) {
  const lines = [];
  const origLog = console.log;
  const origErr = console.error;
  console.log = (...a) => lines.push(a.join(' '));
  console.error = (...a) => lines.push(a.join(' '));
  try {
    const code = fn();
    return { code, output: lines.join('\n') };
  } finally {
    console.log = origLog;
    console.error = origErr;
  }
}

// --------------------------------------------------------- active-set gate ---

test('00161 AC5: task finish accepts a non-primary active wave task and rejects a non-active id', () => {
  const fixture = setupFinishFixture();
  try {
    // A task that is planned but not in the active wave is rejected, and the
    // active set is named in the refusal (read-only inputs stay untouched).
    const strayEvidence = writeEvidence(fixture, 'task-3', 'AC3');
    const stray = captureLogs(() => sdwRun.cmdTaskFinish({
      root: fixture.root, runId: RUN_ID, taskId: 'task-3', evidencePath: strayEvidence
    }));
    assert.equal(stray.code, 1, 'a non-active task id is rejected');
    assert.match(stray.output, /task-3.*not.*active|not.*active.*task-3/i, `the refusal names task-3: ${stray.output}`);
    assert.match(stray.output, /task-1|task-2/, 'the refusal names the active set');
    assert.deepEqual(load(fixture).steps[4].dispatch.activeTaskIds, ['task-1', 'task-2'], 'the active set is unchanged');
    assert.equal(load(fixture).steps[4].tasks['task-3'], undefined, 'no completion record for the rejected task');

    // The second entry of the active set is accepted even though the primary
    // activeTaskId is still task-1. It is integrated and checkpointed alone.
    fs.appendFileSync(path.join(fixture.root, 'app.cjs'), '// task-2 work\n', 'utf8');
    const secondEvidence = writeEvidence(fixture, 'task-2', 'AC2');
    const accepted = captureLogs(() => sdwRun.cmdTaskFinish({
      root: fixture.root, runId: RUN_ID, taskId: 'task-2', evidencePath: secondEvidence
    }));
    assert.equal(accepted.code, 0, `the non-primary active wave task is accepted: ${accepted.output}`);
    const afterSecond = load(fixture);
    assert.equal(afterSecond.steps[4].tasks['task-2'].status, 'completed', 'the finished wave task is completed');
    assert.match(
      String(afterSecond.steps[4].tasks['task-2'].checkpointTag || ''),
      /^sdw-checkpoint-run-ac5-fixed-task-2$/,
      'the accepted task carries its own checkpoint tag'
    );
    assert.ok(afterSecond.steps[4].tasks['task-2'].commitSha, 'the accepted task has an integrated commit');
    assert.deepEqual(afterSecond.steps[4].dispatch.activeTaskIds, ['task-1'], 'only the finished task leaves the active set');
    assert.equal(afterSecond.steps[4].dispatch.activeTaskId, 'task-1', 'the primary active id advances to the remaining task');

    // Serialization: the still-active task has not been integrated or tagged
    // by finishing a different task.
    assert.equal(afterSecond.steps[4].tasks['task-1'].status, 'dispatched', 'the other wave task is still dispatched');
    assert.equal(afterSecond.steps[4].tasks['task-1'].checkpointTag, undefined, 'no checkpoint tag for the unfinished task');

    // Failure after completion: re-submitting the accepted task is rejected and
    // does not create a second checkpoint.
    const retry = captureLogs(() => sdwRun.cmdTaskFinish({
      root: fixture.root, runId: RUN_ID, taskId: 'task-2', evidencePath: secondEvidence
    }));
    assert.equal(retry.code, 1, 'a completed task cannot be finished twice');
    const afterRetry = load(fixture);
    assert.equal(
      afterRetry.steps[4].tasks['task-2'].checkpointTag,
      afterSecond.steps[4].tasks['task-2'].checkpointTag,
      'the checkpoint tag is unchanged by the rejected retry'
    );

    // The remaining task is then accepted in its own turn.
    fs.appendFileSync(path.join(fixture.root, 'app.cjs'), '// task-1 work\n', 'utf8');
    const firstEvidence = writeEvidence(fixture, 'task-1', 'AC1');
    const final = captureLogs(() => sdwRun.cmdTaskFinish({
      root: fixture.root, runId: RUN_ID, taskId: 'task-1', evidencePath: firstEvidence
    }));
    assert.equal(final.code, 0, `the remaining wave task is accepted: ${final.output}`);
    const afterFinal = load(fixture);
    assert.equal(afterFinal.steps[4].tasks['task-1'].status, 'completed');
    assert.match(String(afterFinal.steps[4].tasks['task-1'].checkpointTag || ''), /^sdw-checkpoint-run-ac5-fixed-task-1$/);
    assert.deepEqual(afterFinal.steps[4].dispatch.activeTaskIds, [], 'the active set is empty after the join point');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('00161 AC5: a legacy single activeTaskId still accepts task finish', () => {
  const fixture = setupFinishFixture();
  try {
    const state = load(fixture);
    state.steps[4].dispatch = {
      activeTaskId: 'task-1',
      sequence: 1,
      dispatchedAt: new Date().toISOString(),
      abandonments: [],
      baseline: implementationRunner.captureDispatchBaseline(fixture.root)
    };
    stateManager.saveRunState(fixture.root, state);

    fs.appendFileSync(path.join(fixture.root, 'app.cjs'), '// legacy task-1 work\n', 'utf8');
    const evidencePath = writeEvidence(fixture, 'task-1', 'AC1');
    const code = captureLogs(() => sdwRun.cmdTaskFinish({
      root: fixture.root, runId: RUN_ID, taskId: 'task-1', evidencePath
    })).code;
    assert.equal(code, 0, 'a record written before the active-set marker still finishes');
    assert.equal(load(fixture).steps[4].tasks['task-1'].status, 'completed');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

// --------------------------------------------------------------- conflict ----

test('00161 AC5: a cherry-pick conflict halts, preserves the worktree, and creates no checkpoint', () => {
  const fixture = setupFinishFixture();
  try {
    // Narrow the wave to a single in-flight task for this conflict fixture.
    const state = load(fixture);
    state.dagTasks = state.dagTasks.filter((task) => task.id === 'task-1');
    state.steps[4].dispatch.activeTaskIds = ['task-1'];
    state.steps[4].dispatch.activeTaskId = 'task-1';
    stateManager.saveRunState(fixture.root, state);

    const worktree = implementationRunner.createTaskWorktree(fixture.root, RUN_ID, 'task-1');
    assert.equal(fs.existsSync(worktree.worktreeAbs), true, 'the task worktree exists before integration');

    // Worktree edits line one one way; the primary tree commits a different
    // value for the same line, so the cherry-pick cannot apply cleanly.
    fs.writeFileSync(path.join(worktree.worktreeAbs, 'app.cjs'), 'WORKTREE\nline two\nline three\n', 'utf8');
    fs.writeFileSync(path.join(fixture.root, 'app.cjs'), 'PRIMARY\nline two\nline three\n', 'utf8');
    execSync('git add app.cjs', { cwd: fixture.root, stdio: 'ignore' });
    execSync('git commit -qm primary-change', { cwd: fixture.root, stdio: 'ignore' });

    const evidencePath = writeEvidence(fixture, 'task-1', 'AC1');
    const finished = captureLogs(() => sdwRun.cmdTaskFinish({
      root: fixture.root, runId: RUN_ID, taskId: 'task-1', evidencePath, worktrees: true
    }));
    assert.equal(finished.code, 1, 'the conflicting integration halts');
    assert.match(finished.output, /conflict/i, `the halt names the conflict: ${finished.output}`);

    const after = load(fixture);
    assert.equal(after.steps[4].tasks['task-1'].checkpointTag, undefined, 'no checkpoint tag for the conflicted task');
    assert.equal(after.steps[4].tasks['task-1'].status, 'dispatched', 'the task stays dispatched for a retry');
    assert.deepEqual(after.steps[4].dispatch.activeTaskIds, ['task-1'], 'the conflicted task is still active');
    assert.equal(fs.existsSync(worktree.worktreeAbs), true, 'the conflicted worktree is preserved on disk');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});
