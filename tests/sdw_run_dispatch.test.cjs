'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const { installJudgeEnv } = require('./fixtures/judge_env.cjs');

installJudgeEnv();

// Derived to 18 criteria, the planner classifies complex and emits 4 units (task-1..task-4).
const COMPLEX_SPEC = `---
slug: dispatch-demo
---
# Dispatch Demo

Exercises the CLI, run state, and git integration.

## Implementation Plan

## Acceptance Criteria
- AC1: The system shall record cli run state.
- AC2: The system shall persist state on disk.
- AC3: The system shall record git changes.
- AC4: The system shall report cli status.
- AC5: The system shall resume from state.
- AC6: The system shall finish the git workflow.
- AC7: The system shall satisfy complex unit criterion 7.
- AC8: The system shall satisfy complex unit criterion 8.
- AC9: The system shall satisfy complex unit criterion 9.
- AC10: The system shall satisfy complex unit criterion 10.
- AC11: The system shall satisfy complex unit criterion 11.
- AC12: The system shall satisfy complex unit criterion 12.
- AC13: The system shall satisfy complex unit criterion 13.
- AC14: The system shall satisfy complex unit criterion 14.
- AC15: The system shall satisfy complex unit criterion 15.
- AC16: The system shall satisfy complex unit criterion 16.
- AC17: The system shall satisfy complex unit criterion 17.
- AC18: The system shall satisfy complex unit criterion 18.
`;

function setupRepo(options = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-dispatch-'));
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.writeFileSync(path.join(specsDir, 'dispatch-demo.md'), options.spec !== undefined ? options.spec : COMPLEX_SPEC);
  if (options.git !== false) {
    execSync('git init -q', { cwd: root, stdio: 'ignore' });
    execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
    execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
    fs.writeFileSync(path.join(root, 'app.cjs'), '// baseline\n');
    execSync('git add .sdw app.cjs', { cwd: root, stdio: 'ignore' });
    execSync('git commit -qm "baseline"', { cwd: root, stdio: 'ignore' });
  }
  return root;
}

function pauseAtDispatch(root) {
  return sdwRun.cmdRun({
    root,
    specPath: '.sdw/specs/dispatch-demo.md',
    skipReview: true,
    skipPr: true,
    segregateTests: false
  });
}

function gitOut(root, args) {
  return execSync(`git ${args}`, { cwd: root, encoding: 'utf8' }).trim();
}

// Writes evidence for a task and touches a declared file so corroboration passes.
function submitEvidence(root, taskId, options = {}) {
  const state = stateManager.findLatestRunState(root);
  const record = state.steps[4].tasks[taskId];
  const targetFile = options.file || 'app.cjs';
  fs.appendFileSync(path.join(root, targetFile), `// ${taskId} work\n`);
  const evidence = {
    taskId,
    status: options.status || 'success',
    acIds: options.acIds || [(state.dagTasks.find((task) => task.id === taskId) || state.dagTasks[0]).coveredAcs[0]],
    filesChanged: [targetFile],
    tests: options.tests || [],
    summary: options.summary || `${taskId} implemented`
  };
  const evidencePath = path.join(root, `${taskId}.evidence.json`);
  fs.writeFileSync(evidencePath, JSON.stringify(evidence, null, 2), 'utf8');
  return { evidencePath, runId: state.runId, record };
}

test('AC4-AC8: task next dispatches one ready task, refuses a concurrent dispatch, and reports exhaustion', () => {
  const root = setupRepo();
  try {
    assert.equal(pauseAtDispatch(root), 4);
    const state = stateManager.findLatestRunState(root);
    assert.equal(state.steps[3].output.complexity.level, 'complex', 'the derived spec classifies complex');
    assert.deepEqual(
      state.dagTasks.map(task => task.id),
      ['task-1', 'task-2', 'task-3', 'task-4'],
      'the derived 18-criteria spec decomposes into 4 units, not the legacy 2'
    );
    assert.equal(state.steps[4].dispatch.sequence, 1, 'Step 4 dispatches the first task');
    const firstTask = state.steps[4].dispatch.activeTaskId;
    assert.ok(firstTask);

    // A second dispatch while one is in flight is refused and names the active task.
    const second = sdwRun.cmdTaskNext({ root, runId: state.runId });
    assert.equal(second, 1, 'A second dispatch is rejected');

    // Finish the first task, then the next dispatch works and increments the sequence.
    const { evidencePath } = submitEvidence(root, firstTask);
    assert.equal(sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId: firstTask, evidencePath }), 0);

    const afterFirst = stateManager.loadRunState(root, state.runId);
    assert.equal(afterFirst.steps[4].dispatch.activeTaskId, null, 'Accepting a task clears the dispatch');

    const nextCode = sdwRun.cmdTaskNext({ root, runId: state.runId });
    assert.equal(nextCode, 0, 'The next ready task dispatches once the previous one is accepted');

    const afterSecond = stateManager.loadRunState(root, state.runId);
    assert.equal(afterSecond.steps[4].dispatch.sequence, 2, 'The dispatch sequence increments');

    const nextTask = afterSecond.steps[4].dispatch.activeTaskId;
    assert.equal(nextTask, 'task-2');
    const secondEvidence = submitEvidence(root, nextTask);
    assert.equal(sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId: nextTask, evidencePath: secondEvidence.evidencePath }), 0);

    // Units 3 and 4 remain: each dispatches singly and finishes in turn.
    assert.equal(sdwRun.cmdTaskNext({ root, runId: state.runId }), 0, 'the third unit dispatches after the second is accepted');
    const afterThird = stateManager.loadRunState(root, state.runId);
    assert.equal(afterThird.steps[4].dispatch.sequence, 3, 'The dispatch sequence increments to 3');
    assert.equal(afterThird.steps[4].dispatch.activeTaskId, 'task-3');
    const thirdEvidence = submitEvidence(root, 'task-3');
    assert.equal(sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId: 'task-3', evidencePath: thirdEvidence.evidencePath }), 0);
    assert.notEqual(stateManager.loadRunState(root, state.runId).steps[4].status, 'completed', 'Step 4 stays open while task-4 remains');

    assert.equal(sdwRun.cmdTaskNext({ root, runId: state.runId }), 0, 'the fourth unit dispatches after the third is accepted');
    const afterFourth = stateManager.loadRunState(root, state.runId);
    assert.equal(afterFourth.steps[4].dispatch.sequence, 4, 'The dispatch sequence increments to 4');
    assert.equal(afterFourth.steps[4].dispatch.activeTaskId, 'task-4');
    const fourthEvidence = submitEvidence(root, 'task-4');
    assert.equal(sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId: 'task-4', evidencePath: fourthEvidence.evidencePath }), 0);

    // Every task is accepted: dispatching again reports exhaustion, not an error.
    const exhausted = sdwRun.cmdTaskNext({ root, runId: state.runId });
    assert.equal(exhausted, 0, 'Exhaustion is not an error');
    const finished = stateManager.loadRunState(root, state.runId);
    assert.equal(finished.steps[4].status, 'completed', 'Accepting the final task completes Step 4');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC3: each accepted task is saved by one scoped commit plus one checkpoint tag, and the tag recovers lost content', () => {
  const root = setupRepo();
  try {
    assert.equal(pauseAtDispatch(root), 4);
    const state = stateManager.findLatestRunState(root);
    assert.deepEqual(
      state.dagTasks.map(task => task.id),
      ['task-1', 'task-2', 'task-3', 'task-4'],
      'the derived 18-criteria spec decomposes into 4 checkpointed units'
    );
    const baseline = gitOut(root, 'rev-parse HEAD');
    const firstTask = state.steps[4].dispatch.activeTaskId;

    const firstEvidence = submitEvidence(root, firstTask);
    assert.equal(sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId: firstTask, evidencePath: firstEvidence.evidencePath }), 0);

    const afterFirst = stateManager.loadRunState(root, state.runId);
    const firstCommit = afterFirst.steps[4].tasks[firstTask].commitSha;
    const firstTag = `sdw-checkpoint-${state.runId}-${firstTask}`;
    assert.equal(gitOut(root, `rev-parse ${firstTag}`), firstCommit, 'the checkpoint tag points at the accepted commit');
    assert.equal(gitOut(root, 'log -1 --format=%s'), `task(dispatch-demo): ${firstTask}`, 'the checkpoint commit uses the task message');
    assert.match(gitOut(root, `show ${firstTag}:app.cjs`), new RegExp(`// ${firstTask} work`), 'the tag holds the accepted file content');

    // Kill between tasks: a later process resumes from disk state and dispenses the next task.
    assert.equal(sdwRun.cmdResume({ root, runId: state.runId, skipReview: true, skipPr: true }), 4, 'resume re-enters Step 4 between tasks');
    assert.equal(sdwRun.cmdTaskNext({ root, runId: state.runId }), 0, 'the next task dispatches after the checkpoint');
    const secondTask = stateManager.loadRunState(root, state.runId).steps[4].dispatch.activeTaskId;

    // A reset loses the working tree content; the checkpoint tag restores it.
    execSync(`git reset --hard ${baseline}`, { cwd: root, stdio: 'ignore' });
    assert.ok(!fs.readFileSync(path.join(root, 'app.cjs'), 'utf8').includes(`// ${firstTask} work`), 'the reset lost the file content');
    execSync(`git reset --hard ${firstTag}`, { cwd: root, stdio: 'ignore' });
    assert.match(fs.readFileSync(path.join(root, 'app.cjs'), 'utf8'), new RegExp(`// ${firstTask} work`), 'the tag recovers the file content');

    const secondEvidence = submitEvidence(root, secondTask);
    assert.equal(sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId: secondTask, evidencePath: secondEvidence.evidencePath }), 0);

    const afterSecond = stateManager.loadRunState(root, state.runId);
    assert.equal(gitOut(root, `rev-parse sdw-checkpoint-${state.runId}-${secondTask}`), afterSecond.steps[4].tasks[secondTask].commitSha);
    assert.equal(gitOut(root, `rev-list --count ${baseline}..HEAD`), '2', 'one commit per accepted task so far');

    // Units 3 and 4 remain queued: resume re-enters Step 4 between each pair.
    let lastTask = secondTask;
    for (const expectedTask of ['task-3', 'task-4']) {
      assert.equal(sdwRun.cmdResume({ root, runId: state.runId, skipReview: true, skipPr: true }), 4, `resume re-enters Step 4 before ${expectedTask}`);
      assert.equal(sdwRun.cmdTaskNext({ root, runId: state.runId }), 0, `${expectedTask} dispatches after the checkpoint`);
      const dispatched = stateManager.loadRunState(root, state.runId).steps[4].dispatch.activeTaskId;
      assert.equal(dispatched, expectedTask);
      const evidence = submitEvidence(root, expectedTask);
      assert.equal(sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId: expectedTask, evidencePath: evidence.evidencePath }), 0);
      const accepted = stateManager.loadRunState(root, state.runId);
      assert.equal(
        gitOut(root, `rev-parse sdw-checkpoint-${state.runId}-${expectedTask}`),
        accepted.steps[4].tasks[expectedTask].commitSha,
        `the checkpoint tag points at the ${expectedTask} commit`
      );
      lastTask = expectedTask;
    }

    const afterAll = stateManager.loadRunState(root, state.runId);
    assert.equal(gitOut(root, `rev-list --count ${baseline}..HEAD`), '4', 'one commit per accepted task across all 4 units');
    assert.deepEqual(
      gitOut(root, `log --format=%s ${baseline}..HEAD`).split(/\r?\n/).sort(),
      ['task-1', 'task-2', 'task-3', 'task-4'].map(taskId => `task(dispatch-demo): ${taskId}`).sort()
    );

    // Final delivery state stays authoritative: Step 6 records the accepted history.
    assert.equal(sdwRun.cmdResume({ root, runId: state.runId, skipReview: true, skipPr: true }), 0, 'the run completes after the last checkpoint');
    const completed = stateManager.loadRunState(root, state.runId);
    assert.equal(completed.status, 'completed');
    assert.equal(completed.steps[6].status, 'completed', 'Step 6 remains the delivery state');
    assert.equal(completed.deliveryCommit, afterAll.steps[4].tasks[lastTask].commitSha, 'the delivery state points at the accepted commit when no scoped files remain');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC3: --no-task-checkpoint leaves the accepted task uncommitted and untagged', () => {
  const root = setupRepo();
  try {
    assert.equal(pauseAtDispatch(root), 4);
    const state = stateManager.findLatestRunState(root);
    const taskId = state.steps[4].dispatch.activeTaskId;
    const head = gitOut(root, 'rev-parse HEAD');

    const { evidencePath } = submitEvidence(root, taskId);
    assert.equal(sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId, evidencePath, noTaskCheckpoint: true }), 0);

    const after = stateManager.loadRunState(root, state.runId);
    assert.equal(after.steps[4].tasks[taskId].commitSha, head, 'no checkpoint commit is created');
    assert.equal(gitOut(root, 'rev-parse HEAD'), head);
    assert.equal(gitOut(root, 'tag --list'), '', 'no checkpoint tag is created');
    assert.ok(fs.readFileSync(path.join(root, 'app.cjs'), 'utf8').includes(`// ${taskId} work`), 'the work stays in the working tree for Step 6');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC3: the checkpoint refuses to save a task whose files fail the pre-commit secret scan', () => {
  const root = setupRepo();
  try {
    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({ securityChecksEnabled: true }, null, 2), 'utf8');
    assert.equal(pauseAtDispatch(root), 4);
    const state = stateManager.findLatestRunState(root);
    const taskId = state.steps[4].dispatch.activeTaskId;
    const head = gitOut(root, 'rev-parse HEAD');

    // Assembled at runtime so the repository's own leak scan does not flag the fixture.
    const fakeKey = 'AKIA' + 'J7X4QZX2LMNOPQRS';
    fs.appendFileSync(path.join(root, 'app.cjs'), `const key = "${fakeKey}";\n`);
    const evidence = {
      taskId,
      status: 'success',
      acIds: [state.dagTasks[0].coveredAcs[0]],
      filesChanged: ['app.cjs'],
      tests: [],
      summary: 'wrote a credential'
    };
    const evidencePath = path.join(root, 'secret.evidence.json');
    fs.writeFileSync(evidencePath, JSON.stringify(evidence, null, 2), 'utf8');

    assert.notEqual(sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId, evidencePath }), 0, 'The security gate rejects the task');
    assert.equal(gitOut(root, 'rev-parse HEAD'), head, 'No checkpoint commit is created');
    assert.equal(gitOut(root, 'tag --list'), '', 'No checkpoint tag is created');

    const after = stateManager.loadRunState(root, state.runId);
    assert.equal(after.steps[4].dispatch.activeTaskId, taskId, 'The task stays dispatched for retry');
    assert.notEqual((after.steps[4].tasks[taskId] || {}).status, 'completed', 'The task is not accepted');
    assert.equal((after.steps[4].securityGate || {}).taskId, taskId, 'The rejection is recorded on Step 4');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC3: worktree mode rejects a leaking task before the cherry-pick reaches HEAD', () => {
  const root = setupRepo();
  try {
    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({ useWorktrees: true, securityChecksEnabled: true }, null, 2), 'utf8');
    assert.equal(pauseAtDispatch(root), 4);
    const state = stateManager.findLatestRunState(root);
    const taskId = state.steps[4].dispatch.activeTaskId;
    const wtRel = `.sdw/worktrees/${state.runId}/${taskId}`;
    assert.equal(fs.existsSync(path.join(root, wtRel)), true, 'dispatch created the task worktree');

    const fakeKey = 'AKIA' + 'W7C3R9T5Y2N8Q4LP';
    fs.appendFileSync(path.join(root, wtRel, 'app.cjs'), `const key = "${fakeKey}";\n`, 'utf8');
    const head = gitOut(root, 'rev-parse HEAD');

    const evidence = {
      taskId,
      status: 'success',
      acIds: [state.dagTasks[0].coveredAcs[0]],
      filesChanged: ['app.cjs'],
      tests: [],
      summary: 'wrote a credential in the task worktree'
    };
    const evidencePath = path.join(root, 'leak.evidence.json');
    fs.writeFileSync(evidencePath, JSON.stringify(evidence, null, 2), 'utf8');

    assert.notEqual(sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId, evidencePath }), 0, 'The gate rejects the task');
    assert.equal(gitOut(root, 'rev-parse HEAD'), head, 'Nothing is cherry-picked into the primary tree');
    assert.equal(gitOut(root, 'log --format=%s -1'), 'baseline', 'HEAD is still the baseline commit');

    const after = stateManager.loadRunState(root, state.runId);
    assert.equal(after.steps[4].dispatch.activeTaskId, taskId, 'The task stays dispatched for retry');
    assert.equal((after.steps[4].securityGate || {}).scanRoot, wtRel, 'The scan covered the task worktree');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC3: worktree mode tags the integrated primary-tree commit, not the worktree SHA', () => {
  const root = setupRepo();
  try {
    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({ useWorktrees: true }, null, 2), 'utf8');
    assert.equal(pauseAtDispatch(root), 4);
    const state = stateManager.findLatestRunState(root);
    const taskId = state.steps[4].dispatch.activeTaskId;
    const wtRel = `.sdw/worktrees/${state.runId}/${taskId}`;
    assert.equal(fs.existsSync(path.join(root, wtRel)), true, 'dispatch created the task worktree');

    fs.appendFileSync(path.join(root, wtRel, 'app.cjs'), `// ${taskId} worktree work\n`, 'utf8');
    const evidence = {
      taskId,
      status: 'success',
      acIds: [state.dagTasks[0].coveredAcs[0]],
      filesChanged: ['app.cjs'],
      tests: [],
      summary: 'worktree task'
    };
    const evidencePath = path.join(root, 'worktree.evidence.json');
    fs.writeFileSync(evidencePath, JSON.stringify(evidence, null, 2), 'utf8');

    assert.equal(sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId, evidencePath }), 0, 'The integrated task is accepted');

    const after = stateManager.loadRunState(root, state.runId);
    const record = after.steps[4].tasks[taskId];
    const head = gitOut(root, 'rev-parse HEAD');
    assert.ok(record.checkpointTag, 'A checkpoint tag is created');
    assert.equal(gitOut(root, `rev-parse ${record.checkpointTag}`), head, 'The tag points at the integrated primary-tree HEAD');
    assert.equal(record.commitSha, head, 'The recorded SHA is the integrated commit');
    assert.equal(gitOut(root, 'rev-list --count HEAD~1..HEAD'), '1', 'Exactly one cherry-picked commit landed');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC3: worktree mode accepts the task when the checkpoint tag cannot be created', () => {
  const root = setupRepo();
  try {
    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({ useWorktrees: true }, null, 2), 'utf8');
    assert.equal(pauseAtDispatch(root), 4);
    const state = stateManager.findLatestRunState(root);
    const taskId = state.steps[4].dispatch.activeTaskId;
    const wtRel = `.sdw/worktrees/${state.runId}/${taskId}`;
    assert.equal(fs.existsSync(path.join(root, wtRel)), true, 'dispatch created the task worktree');

    fs.appendFileSync(path.join(root, wtRel, 'app.cjs'), `// ${taskId} worktree work\n`, 'utf8');
    const evidence = {
      taskId,
      status: 'success',
      acIds: [state.dagTasks[0].coveredAcs[0]],
      filesChanged: ['app.cjs'],
      tests: [],
      summary: 'worktree task with a blocked tag'
    };
    const evidencePath = path.join(root, 'tagfail.evidence.json');
    fs.writeFileSync(evidencePath, JSON.stringify(evidence, null, 2), 'utf8');

    // A directory at the tag ref path makes `git tag -f` fail deterministically.
    const tagRef = path.join(root, '.git', 'refs', 'tags', `sdw-checkpoint-${state.runId}-${taskId}`);
    fs.mkdirSync(tagRef, { recursive: true });
    fs.writeFileSync(path.join(tagRef, 'junk'), 'x', 'utf8');

    assert.equal(sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId, evidencePath }), 0, 'The integrated task is still accepted');

    const after = stateManager.loadRunState(root, state.runId);
    const record = after.steps[4].tasks[taskId];
    assert.equal(record.status, 'completed', 'The task is accepted');
    assert.ok(!record.checkpointTag, 'No tag is recorded');
    assert.equal(record.commitSha, gitOut(root, 'rev-parse HEAD'), 'The integrated SHA is recorded');
    assert.equal(gitOut(root, 'rev-list --count HEAD~1..HEAD'), '1', 'The cherry-pick still landed');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC3: primary-tree mode accepts the task when the checkpoint tag cannot be created', () => {
  const root = setupRepo();
  try {
    assert.equal(pauseAtDispatch(root), 4);
    const state = stateManager.findLatestRunState(root);
    const taskId = state.steps[4].dispatch.activeTaskId;
    const tagRef = path.join(root, '.git', 'refs', 'tags', `sdw-checkpoint-${state.runId}-${taskId}`);
    fs.mkdirSync(tagRef, { recursive: true });
    fs.writeFileSync(path.join(tagRef, 'junk'), 'x', 'utf8');

    const { evidencePath } = submitEvidence(root, taskId);
    assert.equal(sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId, evidencePath }), 0, 'The committed task is still accepted');

    const after = stateManager.loadRunState(root, state.runId);
    const record = after.steps[4].tasks[taskId];
    assert.equal(record.status, 'completed', 'The task is accepted');
    assert.ok(!record.checkpointTag, 'No tag is recorded');
    assert.equal(record.commitSha, gitOut(root, 'rev-parse HEAD'), 'The checkpoint commit exists');
    assert.equal(gitOut(root, 'log --format=%s -1'), `task(dispatch-demo): ${taskId}`, 'The scoped commit is still the save');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC9-AC10: task finish rejects a non-dispatched task and names the active one', () => {
  const root = setupRepo();
  try {
    assert.equal(pauseAtDispatch(root), 4);
    const state = stateManager.findLatestRunState(root);
    const activeTask = state.steps[4].dispatch.activeTaskId;
    const otherTask = state.dagTasks.map(task => task.id).find(id => id !== activeTask);

    const { evidencePath } = submitEvidence(root, otherTask);
    const code = sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId: otherTask, evidencePath });
    assert.equal(code, 1, 'Out-of-order completion is rejected');

    const unchanged = stateManager.loadRunState(root, state.runId);
    assert.equal(unchanged.steps[4].dispatch.activeTaskId, activeTask, 'The active dispatch is untouched');
    assert.notEqual((unchanged.steps[4].tasks[otherTask] || {}).status, 'completed', 'The rejected task stays incomplete');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC11-AC13, AC24: task abandon returns the task to pending and the re-dispatch carries partial progress', () => {
  const root = setupRepo();
  try {
    assert.equal(pauseAtDispatch(root), 4);
    const state = stateManager.findLatestRunState(root);
    const taskId = state.steps[4].dispatch.activeTaskId;

    // Abandoning with no reason is rejected.
    assert.equal(sdwRun.cmdTaskAbandon({ root, runId: state.runId, taskId }), 1, 'A reason is required');

    // Abandoning a task that is not dispatched is rejected.
    const otherTask = state.dagTasks.map(task => task.id).find(id => id !== taskId);
    assert.equal(sdwRun.cmdTaskAbandon({ root, runId: state.runId, taskId: otherTask, reason: 'nope' }), 1);

    // Leave partial work in the tree, then abandon properly.
    fs.appendFileSync(path.join(root, 'app.cjs'), '// partial work\n');
    assert.equal(sdwRun.cmdTaskAbandon({ root, runId: state.runId, taskId, reason: 'worker context lost' }), 0);

    const abandoned = stateManager.loadRunState(root, state.runId);
    assert.equal(abandoned.steps[4].tasks[taskId].status, 'pending', 'The task returns to the queue');
    assert.equal(abandoned.steps[4].dispatch.activeTaskId, null, 'The dispatch is cleared');
    assert.equal(abandoned.steps[4].dispatch.abandonments.length, 1);
    assert.equal(abandoned.steps[4].dispatch.abandonments[0].reason, 'worker context lost');

    // Re-dispatch carries the partial progress context.
    assert.equal(sdwRun.cmdTaskNext({ root, runId: state.runId }), 0);
    const redispatched = stateManager.loadRunState(root, state.runId);
    assert.equal(redispatched.steps[4].dispatch.sequence, 2, 'The sequence increments on re-dispatch');
    const promptPath = path.resolve(root, redispatched.steps[4].tasks[taskId].promptPath);
    const prompt = fs.readFileSync(promptPath, 'utf8');
    assert.ok(prompt.includes('## Prior Partial Progress'), 'The re-dispatch prompt carries prior progress (AC24)');
    assert.ok(prompt.includes('worker context lost'), 'The abandonment reason is surfaced');
    assert.ok(prompt.includes('app.cjs'), 'Modified paths are listed');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC25-AC26: evidence status is required and only success is accepted', () => {
  const root = setupRepo();
  try {
    assert.equal(pauseAtDispatch(root), 4);
    const state = stateManager.findLatestRunState(root);
    const taskId = state.steps[4].dispatch.activeTaskId;

    // Missing status is rejected by the evidence validator.
    fs.appendFileSync(path.join(root, 'app.cjs'), '// work\n');
    const noStatus = path.join(root, 'no-status.json');
    fs.writeFileSync(noStatus, JSON.stringify({
      taskId,
      acIds: [state.dagTasks[0].coveredAcs[0]],
      filesChanged: ['app.cjs'],
      tests: [],
      summary: 'no status field'
    }), 'utf8');
    assert.equal(sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId, evidencePath: noStatus }), 1, 'Missing status is rejected (AC25)');

    // A non-success status is rejected and quoted.
    const { evidencePath } = submitEvidence(root, taskId, { status: 'partial' });
    assert.equal(sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId, evidencePath }), 1, 'Only success is accepted (AC26)');

    const stillDispatched = stateManager.loadRunState(root, state.runId);
    assert.equal(stillDispatched.steps[4].dispatch.activeTaskId, taskId, 'The task stays in flight');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC27: evidence claiming only pre-dispatch edits is rejected', () => {
  const root = setupRepo();
  try {
    // Dirty the tree BEFORE the dispatch: those edits must never corroborate a task.
    fs.appendFileSync(path.join(root, 'app.cjs'), '// pre-existing dirt\n');
    assert.equal(pauseAtDispatch(root), 4);

    const state = stateManager.findLatestRunState(root);
    const taskId = state.steps[4].dispatch.activeTaskId;
    const evidencePath = path.join(root, 'stale.json');
    fs.writeFileSync(evidencePath, JSON.stringify({
      taskId,
      status: 'success',
      acIds: [state.dagTasks[0].coveredAcs[0]],
      filesChanged: ['app.cjs'],
      tests: [],
      summary: 'claims inherited edits'
    }), 'utf8');

    assert.equal(sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId, evidencePath }), 1, 'Stale edits never corroborate a task (AC27)');

    // Touching the file after dispatch makes it acceptable.
    const fresh = submitEvidence(root, taskId);
    assert.equal(sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId, evidencePath: fresh.evidencePath }), 0, 'Post-dispatch edits corroborate (AC27)');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC28: a non-git workspace corroborates changes by existence only', () => {
  const root = setupRepo({ git: false });
  try {
    assert.equal(pauseAtDispatch(root), 4);
    const state = stateManager.findLatestRunState(root);
    const taskId = state.steps[4].dispatch.activeTaskId;

    const evidencePath = path.join(root, 'non-git.json');
    fs.appendFileSync(path.join(root, 'app.cjs'), '// work\n');
    fs.writeFileSync(evidencePath, JSON.stringify({
      taskId,
      status: 'success',
      acIds: [state.dagTasks[0].coveredAcs[0]],
      filesChanged: ['app.cjs'],
      tests: [],
      summary: 'non-git workspace'
    }), 'utf8');

    assert.equal(sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId, evidencePath }), 0, 'Existence is enough without git (AC28)');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC31-AC32, AC37: resume re-emits the in-flight envelope, otherwise points at task next', () => {
  const root = setupRepo();
  try {
    assert.equal(pauseAtDispatch(root), 4);
    const state = stateManager.findLatestRunState(root);
    const taskId = state.steps[4].dispatch.activeTaskId;

    // AC31: resume with an active dispatch re-emits the envelope and pauses again.
    assert.equal(sdwRun.cmdResume({ root, runId: state.runId, skipReview: true, skipPr: true }), 4, 'Resume pauses while a task is in flight');
    const afterResume = stateManager.loadRunState(root, state.runId);
    assert.equal(afterResume.steps[4].dispatch.activeTaskId, taskId, 'The in-flight task is unchanged');

    // AC32: after abandoning, resume refuses the gates and points at task next.
    assert.equal(sdwRun.cmdTaskAbandon({ root, runId: state.runId, taskId, reason: 'test' }), 0);
    assert.equal(sdwRun.cmdResume({ root, runId: state.runId, skipReview: true, skipPr: true }), 4, 'Resume refuses to advance with incomplete tasks');
    const notAdvanced = stateManager.loadRunState(root, state.runId);
    assert.equal(notAdvanced.steps[4].status, 'awaiting_implementation', 'Step 4 stays incomplete');
    assert.equal(notAdvanced.steps[4].gates.build, undefined, 'No build gate ran');

    // AC37: status exposes the dispatch state.
    assert.equal(sdwRun.cmdStatus({ root, runId: state.runId }), 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC1-AC3, AC40: handoff is removed and rejected with remediation', () => {
  const removed = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', implementation: { mode: 'handoff' } });
  assert.equal(removed.valid, false, 'handoff is no longer a valid mode (AC1, AC40)');
  assert.ok(removed.errors.some(e => e.includes('subagent')), 'The error names the replacement mode (AC3)');

  const defaults = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs' });
  assert.equal(defaults.valid, true);
  assert.equal(sdwConfig.DEFAULT_CONFIG.implementation.mode, 'subagent', 'subagent is the default (AC2)');

  const schemaMode = sdwConfig.DEFAULT_SCHEMA.properties.implementation.properties.mode;
  assert.deepEqual(schemaMode.enum, ['subagent', 'command'], 'The schema enum drops handoff (AC40)');
  assert.equal(schemaMode.default, 'subagent');
});

test('AC38: command mode creates no dispatch state', () => {
  const root = setupRepo({ git: true });
  try {
    const script = [
      "const fs = require('fs');",
      "fs.appendFileSync('app.cjs', '// command mode\\n');",
      'fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({',
      "  taskId: process.env.SDW_TASK_ID, status: 'success',",
      "  acIds: ['AC1','AC2','AC3','AC4','AC5','AC6'], filesChanged: ['app.cjs'], tests: [], summary: 'command mode'",
      '}));'
    ].join(' ');
    const code = sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/dispatch-demo.md',
      skipReview: true,
      skipPr: true,
      implementation: { mode: 'command', segregateTests: false, command: `node -e "${script.replace(/"/g, '\\"')}"` }
    });
    assert.equal(code, 0, 'Command mode runs unattended');

    const state = stateManager.findLatestRunState(root);
    assert.equal(state.steps[4].status, 'completed');
    assert.equal(state.steps[4].dispatch.activeTaskId, null, 'Command mode never dispatches (AC38)');
    assert.equal(state.steps[4].dispatch.sequence, 0, 'No dispatch sequence is consumed');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_worker_environment.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// Spec 00122 AC1 (issue #173, RETRO-104): every generated worker prompt must
// carry the worker-environment determinism contract explicitly, so host
// briefs no longer re-inject it per dispatch. Spec 00147 v02 (issue #222)
// widens the supported Node range to >=22.20.0 and keeps .nvmrc/nvm use as
// the recommended developer default:
//   1. a supported Node (>=22.20.0) with .nvmrc/nvm use as the recommended default,
//   2. inherited NODE_TEST_CONTEXT stripped for nested test invocations,
//   3. `memo` absence treated as a recorded skip, never a silent one.
// Producers named by the spec: implementation_runner.cjs (task/test/impl
// prompts) and its siblings score_evaluator.cjs (judge) and
// review_evaluator.cjs (reviewer/fixer), plus orchestrator_protocol.md
// Step 4. Assertions use proximity windows around each anchor token so the
// three clauses must co-locate in one environment block, not merely appear
// as unrelated mentions anywhere in the prompt.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const implementationRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');
const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');

const REPO_ROOT = path.join(__dirname, '..');

function windowsAround(text, anchorRe, before = 600, after = 900) {
  const re = new RegExp(anchorRe.source, anchorRe.flags.includes('g') ? anchorRe.flags : `${anchorRe.flags}g`);
  const windows = [];
  let match;
  while ((match = re.exec(text)) !== null) {
    const start = Math.max(0, match.index - before);
    const end = Math.min(text.length, match.index + match[0].length + after);
    windows.push(text.slice(start, end));
    if (match[0].length === 0) re.lastIndex += 1;
  }
  return windows;
}

function assertEnvironmentBlock(prompt, label) {
  assert.equal(typeof prompt, 'string', `${label}: prompt must be a string`);
  assert.ok(prompt.length > 0, `${label}: prompt must not be empty`);

  const nodeWindows = windowsAround(prompt, /\.nvmrc/);
  assert.ok(nodeWindows.length > 0, `${label}: prompt must name .nvmrc pinning`);
  assert.ok(
    nodeWindows.some((w) =>
      /(?:supported\s+Node|Node(?:\.js)?\s*(?:22\.20\+|>=?\s*22\.20(?:\.0)?))/i.test(w)
      && /recommended\s+(?:developer\s+)?default/i.test(w)
      && /(nvm\s+use|NVM_DIR|nvm\.sh)/.test(w)
    ),
    `${label}: environment block must name a supported Node with .nvmrc/nvm (nvm use) as the recommended default`
  );
  assert.ok(
    !nodeWindows.some((w) => /repo-pinned Node 22|Node 22 only/i.test(w)),
    `${label}: environment block must not pin dispatch to Node 22 exclusively`
  );

  const contextWindows = windowsAround(prompt, /NODE_TEST_CONTEXT/);
  assert.ok(contextWindows.length > 0, `${label}: prompt must mention NODE_TEST_CONTEXT`);
  assert.ok(
    contextWindows.some((w) => /nested/i.test(w) && /(unset|strip|delete|remove|clear|clean|not\s+(set|present|inherited))/i.test(w)),
    `${label}: environment block must require stripping inherited NODE_TEST_CONTEXT for nested test invocations`
  );

  const memoWindows = windowsAround(prompt, /\bmemo\b/gi);
  assert.ok(memoWindows.length > 0, `${label}: prompt must mention memo`);
  assert.ok(
    memoWindows.some((w) => /skip/i.test(w)
      && /(record|report|log)/i.test(w)
      && /(absent|absence|missing|unavailable|not\s+(found|on\s+PATH|available|present))/i.test(w)),
    `${label}: environment block must treat memo absence as a recorded skip (exact fallback), never a silent skip`
  );
}

// Neutral assigned-AC text: contains none of the tokens asserted above, so
// matches can only come from the generated environment block.
function renderTaskPrompt(role) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-worker-env-'));
  try {
    const task = {
      id: role === 'test_author' ? 'task-1-test' : 'task-1-impl',
      role,
      title: role === 'test_author' ? 'Author Tests' : 'Implement fixture',
      description: 'Work on the fixture.',
      coveredAcs: ['AC1'],
      dependencies: [],
      targetFiles: role === 'test_author' ? ['tests/fixture.test.cjs'] : ['skills/example/fixture.cjs']
    };
    const rendered = implementationRunner.renderTaskPrompt({
      targetRoot: tmpDir,
      specSlug: '00122-worker-env-fixture',
      specPath: path.join(tmpDir, '.sdw', 'specs', '00122-worker-env-fixture.md'),
      runId: 'run-worker-env',
      task,
      specAcs: [{ id: 'AC1', text: 'The system shall persist a record.' }]
    });
    return fs.readFileSync(rendered.promptFileAbs, 'utf8');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

test('AC1: test-author task prompt carries the worker environment block (supported Node, clean NODE_TEST_CONTEXT, recorded memo skip)', () => {
  assertEnvironmentBlock(renderTaskPrompt('test_author'), 'test-author task prompt');
});

test('AC1: implementation task prompt carries the worker environment block (supported Node, clean NODE_TEST_CONTEXT, recorded memo skip)', () => {
  assertEnvironmentBlock(renderTaskPrompt('implementation'), 'implementation task prompt');
});

test('AC1: judge prompt carries the worker environment block (supported Node, clean NODE_TEST_CONTEXT, recorded memo skip)', () => {
  const bundle = scoreEvaluator.buildJudgePrompt({
    slug: 'worker-env-fixture',
    acs: [{ id: 'AC1', text: 'The system shall persist a record.' }],
    diff: { files: [], bytes: 0, truncated: false, text: '' }
  });
  assertEnvironmentBlock(bundle.prompt, 'judge prompt');
});

test('AC1: reviewer prompt carries the worker environment block (supported Node, clean NODE_TEST_CONTEXT, recorded memo skip)', () => {
  const prompt = reviewEvaluator.buildReviewerPrompt({
    slug: 'worker-env-fixture',
    runId: 'run-worker-env',
    diff: { files: [], bytes: 0, text: '' },
    touchedFiles: [],
    acs: [{ id: 'AC1', text: 'The system shall persist a record.' }],
    iteration: 1
  });
  assertEnvironmentBlock(prompt, 'reviewer prompt');
});

test('AC1: fixer prompt carries the worker environment block (supported Node, clean NODE_TEST_CONTEXT, recorded memo skip)', () => {
  const prompt = reviewEvaluator.buildFixerPrompt({
    slug: 'worker-env-fixture',
    runId: 'run-worker-env',
    iteration: 1,
    findings: [{
      id: 'CR-001',
      defectClass: 'fixture-defect',
      severity: 'warning',
      file: 'skills/example/fixture.cjs',
      line: 1,
      evidence: 'fixture evidence'
    }],
    targetFiles: ['skills/example/fixture.cjs']
  });
  assertEnvironmentBlock(prompt, 'fixer prompt');
});

test('AC1: orchestrator protocol Step 4 section states the worker environment contract', () => {
  const protocol = fs.readFileSync(
    path.join(REPO_ROOT, 'skills/sdw-run/references/orchestrator_protocol.md'),
    'utf8'
  );
  const start = protocol.indexOf('## 6. Sequential Subagent Dispatch');
  assert.ok(start !== -1, 'orchestrator_protocol.md must keep the Step 4 dispatch section');
  const end = protocol.indexOf('## 7.', start);
  assert.ok(end !== -1, 'orchestrator_protocol.md must keep the section after Step 4 dispatch');
  const step4 = protocol.slice(start, end);
  assertEnvironmentBlock(step4, 'orchestrator_protocol.md Step 4 section');
});
}

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_dispatch_effort_encoding.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// Spec 00398: configured effort variants must be encoded into the spawn
// model reference as provider/model#variant across sdw-run dispatch
// (task/judge/reviewer/fixer) and sdw-ship-pr attribution, with plain
// references for absent/default/current and clamped reporting.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const harnessAdapters = require('../skills/sdw-run/scripts/harness_adapters.cjs');
const promptTemplates = require('../skills/sdw-run/scripts/prompt_templates.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const shipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');

const MODEL = 'opencode-go/deepseek-v4.1-flash';

test('00398 AC1/AC2/AC6: encodeModelReference suffixes real efforts, keeps plain for absent/default/current/invalid', () => {
  assert.equal(harnessAdapters.encodeModelReference(MODEL, 'max'), `${MODEL}#max`);
  assert.equal(harnessAdapters.encodeModelReference(MODEL, 'high'), `${MODEL}#high`);
  assert.equal(harnessAdapters.encodeModelReference(MODEL, 'default'), MODEL);
  assert.equal(harnessAdapters.encodeModelReference(MODEL, null), MODEL);
  assert.equal(harnessAdapters.encodeModelReference(MODEL, undefined), MODEL);
  assert.equal(harnessAdapters.encodeModelReference(MODEL, 'ultra'), MODEL);
  assert.equal(harnessAdapters.encodeModelReference('current', 'max'), 'current');
  assert.equal(harnessAdapters.encodeModelReference(null, 'max'), null);
  // A stale encoded suffix is replaced by the effective effort, never doubled.
  assert.equal(harnessAdapters.encodeModelReference(`${MODEL}#xhigh`, 'high'), `${MODEL}#high`);
  assert.equal(harnessAdapters.encodeModelReference(`${MODEL}#xhigh`, 'default'), MODEL);
});

test('00398 AC1/AC4/AC5: formatDispatch envelopes carry encoded modelRef for every adapter, plain model preserved', () => {
  const config = {
    llmConfig: {
      implement: { model: MODEL, effort: 'xhigh' },
      judge: { model: MODEL, effort: 'xhigh' },
      reviewer: { model: MODEL, effort: 'xhigh' },
      fixer: { model: MODEL, effort: 'xhigh' }
    },
    harness: { adapter: 'opencode', effortVariants: { [MODEL]: ['low', 'high', 'max'] } }
  };
  for (const adapter of ['antigravity', 'opencode', 'dsh', 'claude-code', 'cursor', 'muse', 'cursor-sdk', 'generic']) {
    const dispatch = harnessAdapters.formatDispatch(adapter, {
      taskId: 'task-1-impl', role: 'implementation', promptFile: '.sdw/state/x/task.prompt.md'
    }, { config });
    assert.equal(dispatch.model, MODEL, `${adapter}: plain model field preserved for fallback hosts`);
    assert.equal(dispatch.modelRef, `${MODEL}#high`, `${adapter}: clamped effective effort encoded`);
    assert.equal(dispatch.requestedEffort, 'xhigh', `${adapter}: requested effort reported`);
    assert.equal(dispatch.effectiveEffort, 'high', `${adapter}: effective effort reported`);
  }
  const opencode = harnessAdapters.formatDispatch('opencode', {
    taskId: 'task-1', role: 'implementation', model: MODEL, effort: 'max'
  }, {});
  assert.equal(opencode.modelRef, `${MODEL}#max`);
  assert.ok(opencode.command.includes(`-m ${MODEL}#max`), `opencode command keeps -m model#effort flag: ${opencode.command}`);
  const antigravity = harnessAdapters.formatDispatch('antigravity', {
    taskId: 'task-1', role: 'implementation', model: MODEL, effort: 'max'
  }, {});
  assert.equal(antigravity.modelRef, `${MODEL}#max`);
  assert.ok(antigravity.command.includes(`--model ${MODEL}`), `agy command keeps plain model flag (fallback channel): ${antigravity.command}`);
  assert.ok(antigravity.command.includes('--effort max'), `agy command carries effort flag: ${antigravity.command}`);
});

test('00398 AC2/AC6: formatDispatch emits plain modelRef for default sentinel and current model', () => {
  const def = harnessAdapters.formatDispatch('opencode', {
    taskId: 'task-1', role: 'implementation', model: MODEL, effort: 'default'
  }, {});
  assert.equal(def.modelRef, MODEL);
  assert.ok(!def.command.includes('#default'), `no #default suffix ever: ${def.command}`);

  const current = harnessAdapters.formatDispatch('opencode', {
    taskId: 'task-1', role: 'implementation', model: 'current', effort: 'max'
  }, {});
  assert.equal(current.model, 'current');
  assert.equal(current.modelRef, 'current');
  assert.ok(!current.command.includes('#'), `current gains no suffix: ${current.command}`);
});

test('00398 AC3/AC4/AC5: dispatch identity renders encoded reference, effective effort, and deviation for task/judge/reviewer/fixer', () => {
  for (const role of ['implementation', 'test_author', 'conformance_judge', 'code_reviewer', 'review_fixer', 'ship']) {
    const identity = promptTemplates.resolveDispatchIdentity(role, {
      model: MODEL, requestedEffort: 'xhigh', effectiveEffort: 'high', harness: 'opencode'
    });
    assert.equal(identity.modelRef, `${MODEL}#high`, `${role}: identity modelRef encoded with effective effort`);
    const rendered = promptTemplates.renderDispatchIdentity(identity);
    assert.ok(rendered.includes(`- Model: ${MODEL}#high`), `${role}: identity names encoded reference:\n${rendered}`);
    assert.ok(rendered.includes('- Effective effort: high'), `${role}: identity states effective effort:\n${rendered}`);
    assert.ok(rendered.includes('- Effort deviation: requested xhigh, effective high'),
      `${role}: clamp deviation stated (AC7 fallback reporting):\n${rendered}`);
    const prompt = promptTemplates.prependRoleBrief('prompt body', { ...identity, role });
    assert.ok(prompt.includes(`- Model: ${MODEL}#high`), `${role}: prompt identity uses encoded reference`);
  }
  // Raw render (no resolved identity) encodes from the effective effort too.
  const raw = promptTemplates.renderDispatchIdentity({
    provider: 'opencode-go', model: MODEL, effectiveEffort: 'max', harness: 'opencode'
  });
  assert.ok(raw.includes(`- Model: ${MODEL}#max`), `raw render encodes:\n${raw}`);
  const plain = promptTemplates.renderDispatchIdentity({
    provider: 'opencode-go', model: MODEL, effectiveEffort: 'default', harness: 'opencode'
  });
  assert.ok(plain.includes(`- Model: ${MODEL}\n`) || plain.endsWith(`- Model: ${MODEL}`) || plain.includes(`- Model: ${MODEL}\r`),
    `default sentinel renders plain model:\n${plain}`);
  assert.ok(!plain.includes('#default'), 'never emit #default');
});

test('00398 AC3/AC5: Step 4 subagent brief instructs the exact encoded reference matching the prompt identity', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-398-dispatch-'));
  try {
    const specsDir = path.join(root, '.sdw', 'specs');
    fs.mkdirSync(specsDir, { recursive: true });
    fs.writeFileSync(path.join(specsDir, 'variant-demo.md'),
      '---\nslug: variant-demo\neffort: xhigh\n---\n# Variant Demo\n## Acceptance Criteria\n- AC1: The system shall encode effort.\n', 'utf8');
    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      stateDir: '{projectRoot}/.sdw/state',
      llmConfig: { implement: { model: MODEL, effort: 'low' } },
      harness: { adapter: 'opencode', effortVariants: { [MODEL]: ['low', 'high', 'max'] } }
    }, null, 2), 'utf8');
    const state = {
      runId: 'run-398-dispatch', specSlug: 'variant-demo',
      specPath: '.sdw/specs/variant-demo.md',
      steps: { 4: { status: 'pending', tasks: {} } }
    };
    const dagPlan = {
      tasks: [{
        id: 'task-1-impl', role: 'implementation', title: 'Variant task',
        coveredAcs: ['AC1'], dependencies: [], targetFiles: ['lib/a.cjs']
      }]
    };
    const result = sdwRun.dispatchNextTask({
      targetRoot: root, state, dagPlan,
      specAcs: [{ id: 'AC1', text: 'The system shall encode effort.' }],
      specSlug: 'variant-demo', specPath: state.specPath, options: {}
    });
    assert.ok(result.ok, `Dispatch must succeed: ${result.reason || ''}`);
    assert.equal(result.envelope.harness.model, MODEL, 'plain model preserved');
    assert.equal(result.envelope.harness.modelRef, `${MODEL}#high`, 'envelope modelRef encodes clamped effort');
    assert.equal(result.envelope.harness.requestedEffort, 'xhigh');
    assert.equal(result.envelope.harness.effectiveEffort, 'high');
    assert.ok(result.envelope.subagentBrief.includes(`Use model "${MODEL}#high"`),
      `brief instructs exact encoded reference:\n${result.envelope.subagentBrief}`);
    assert.ok(result.envelope.subagentBrief.includes('use effort "high"'),
      `brief states effective effort:\n${result.envelope.subagentBrief}`);
    const prompt = fs.readFileSync(path.resolve(root, result.envelope.promptFile), 'utf8');
    assert.ok(prompt.includes(`- Model: ${MODEL}#high`), `prompt identity names encoded reference:\n${prompt.slice(0, 600)}`);
    assert.ok(prompt.includes('- Effective effort: high'), 'prompt identity states effective effort');
    assert.ok(prompt.includes('- Effort deviation: requested xhigh, effective high'), 'prompt identity states deviation');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00398 AC5/AC6: sdw-ship-pr attribution encodes configured/clamped effort, plain for default/current', () => {
  const shipConfig = (effort, extra = {}) => ({
    llmConfig: { ship: { model: 'opencode-go/hy4-flash', effort } },
    ...extra
  });
  assert.equal(
    shipPr.resolveResolutionModel(shipConfig('max'), null, 'ship'),
    'opencode-go/hy4-flash#max',
    'configured ship effort encodes into attribution');
  assert.equal(
    shipPr.resolveResolutionModel(shipConfig('default'), null, 'ship'),
    'opencode-go/hy4-flash',
    'default sentinel stays plain');
  assert.equal(
    shipPr.resolveResolutionModel(shipConfig('xhigh', {
      harness: { effortVariants: { 'opencode-go/hy4-flash': ['low', 'high'] } }
    }), null, 'ship'),
    'opencode-go/hy4-flash#high',
    'unsupported ship effort clamps through effortVariants');
  assert.equal(
    shipPr.resolveResolutionModel(shipConfig('max'), 'anthropic/claude-sonnet-4', 'ship'),
    'anthropic/claude-sonnet-4#max',
    'explicit model encodes with the role effort');
  assert.equal(
    shipPr.resolveResolutionModel({}, 'anthropic/claude-sonnet-4', 'ship'),
    'anthropic/claude-sonnet-4',
    'no configured effort invents no suffix');
  assert.equal(
    shipPr.resolveResolutionModel({}, 'anthropic/claude-sonnet-4#high', 'ship'),
    'anthropic/claude-sonnet-4#high',
    'already-encoded explicit reference preserved verbatim');
  const current = shipPr.resolveResolutionModel({ llmConfig: { ship: { model: 'current', effort: 'max' } } }, null, 'ship');
  assert.ok(current.startsWith('unknown - maybe current'), `current keeps unknown fallback, no suffix: ${current}`);
  assert.ok(!current.includes('#'), 'current attribution gains no suffix');
});
}

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_effort_variants.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// Spec 00174 AC3: production dispatch effort resolution clamps requested effort
// through harness.effortVariants and reports the deviation in real prompts and
// envelopes (not test-only option injection).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const harnessAdapters = require('../skills/sdw-run/scripts/harness_adapters.cjs');
const promptTemplates = require('../skills/sdw-run/scripts/prompt_templates.cjs');
const implementationRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');
const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');

const MODEL = 'opencode-go/deepseek-v4.1-flash';

function variantsConfig(overrides = {}) {
  return {
    llmConfig: {
      implement: { model: MODEL, effort: 'xhigh' },
      test: { model: MODEL, effort: 'xhigh' },
      judge: { model: MODEL, effort: 'xhigh' },
      reviewer: { model: MODEL, effort: 'xhigh' },
      fixer: { model: MODEL, effort: 'xhigh' }
    },
    harness: {
      adapter: 'opencode',
      effortVariants: { [MODEL]: ['low', 'high', 'max'] }
    },
    ...overrides
  };
}

function assertDeviationPrompt(prompt, label) {
  assert.ok(prompt.includes('- Effective effort: high'),
    `${label} must render the clamped effective effort "high"`);
  assert.ok(prompt.includes('- Effort deviation: requested xhigh, effective high'),
    `${label} must state the requested-to-effective deviation`);
}

test('00174 effortVariants helper clamps ranked efforts and preserves sentinels/unknown models', () => {
  const config = variantsConfig();

  assert.deepEqual(
    harnessAdapters.resolveEffectiveEffort('xhigh', MODEL, config),
    { requestedEffort: 'xhigh', effectiveEffort: 'high', deviated: true },
    'xhigh clamps to the highest supported effort below it'
  );
  assert.deepEqual(
    harnessAdapters.resolveEffectiveEffort('low', MODEL, {
      harness: { effortVariants: { [MODEL]: ['medium', 'high'] } }
    }),
    { requestedEffort: 'low', effectiveEffort: 'medium', deviated: true },
    'when no supported effort is below, clamp to the lowest supported effort'
  );
  assert.deepEqual(
    harnessAdapters.resolveEffectiveEffort('default', MODEL, config),
    { requestedEffort: 'default', effectiveEffort: 'default', deviated: false },
    'the default sentinel is never clamped'
  );
  assert.deepEqual(
    harnessAdapters.resolveEffectiveEffort('high', MODEL, config),
    { requestedEffort: 'high', effectiveEffort: 'high', deviated: false },
    'a supported effort is unchanged'
  );
  assert.deepEqual(
    harnessAdapters.resolveEffectiveEffort('xhigh', 'unknown/model', config),
    { requestedEffort: 'xhigh', effectiveEffort: 'xhigh', deviated: false },
    'an unknown model is unchanged'
  );
  assert.deepEqual(
    harnessAdapters.resolveEffectiveEffort('xhigh', MODEL, {}),
    { requestedEffort: 'xhigh', effectiveEffort: 'xhigh', deviated: false },
    'an absent variant map leaves effort unchanged'
  );
  assert.deepEqual(
    harnessAdapters.resolveEffectiveEffort('xhigh', MODEL, {
      harness: { effortVariants: { [MODEL]: [] } }
    }),
    { requestedEffort: 'xhigh', effectiveEffort: 'xhigh', deviated: false },
    'an empty variant list leaves effort unchanged'
  );
  assert.deepEqual(
    harnessAdapters.resolveEffectiveEffort('ultra', MODEL, config),
    { requestedEffort: 'ultra', effectiveEffort: 'ultra', deviated: false },
    'legacy free-form effort values are preserved verbatim'
  );
});

test('00174 formatDispatch envelopes carry effective effort plus requested/effective fields for every adapter', () => {
  const config = variantsConfig();
  const adapters = [
    'antigravity', 'opencode', 'dsh', 'claude-code', 'cursor', 'muse', 'cursor-sdk', 'generic'
  ];
  for (const adapter of adapters) {
    const dispatch = harnessAdapters.formatDispatch(adapter, {
      taskId: 'task-1-impl',
      role: 'implementation',
      title: 'Variant task',
      promptFile: '.sdw/state/x/task-1-impl.prompt.md'
    }, { config });
    assert.equal(dispatch.effort, 'high', `${adapter}: envelope effort must be effective "high"`);
    assert.equal(dispatch.requestedEffort, 'xhigh', `${adapter}: envelope must preserve requested "xhigh"`);
    assert.equal(dispatch.effectiveEffort, 'high', `${adapter}: envelope must expose effective "high"`);
  }

  const opencode = harnessAdapters.formatDispatch('opencode', {
    taskId: 'task-1-impl',
    role: 'implementation',
    title: 'Variant task',
    promptFile: '.sdw/state/x/task-1-impl.prompt.md'
  }, { config });
  assert.ok(opencode.command.includes('#high'),
    `opencode command must carry the effective effort: ${opencode.command}`);
  assert.ok(!opencode.command.includes('#xhigh'),
    `opencode command must not claim the unsupported requested effort: ${opencode.command}`);

  const antigravity = harnessAdapters.formatDispatch('antigravity', {
    taskId: 'task-1-impl',
    role: 'implementation',
    title: 'Variant task',
    promptFile: '.sdw/state/x/task-1-impl.prompt.md'
  }, { config });
  assert.ok(antigravity.command.includes('--effort high'),
    `antigravity command must carry the effective effort: ${antigravity.command}`);
});

test('00174 production prompt builders resolve effort variants and render the deviation line', () => {
  const config = variantsConfig();
  const diff = { text: '+ const x = 1;', files: ['lib/a.cjs'], bytes: 15, truncated: false };

  const judgeConfig = scoreEvaluator.resolveJudgeConfig(config);
  assert.equal(judgeConfig.effort, 'high');
  assert.equal(judgeConfig.requestedEffort, 'xhigh');
  const judgeBundle = scoreEvaluator.buildJudgePrompt({
    slug: 'variant-demo',
    acs: [{ id: 'AC1', text: 'The system shall render the deviation.' }],
    diff,
    criticity: 'strict',
    judge: judgeConfig,
    config,
    skillsRoot: 'skills'
  });
  assertDeviationPrompt(judgeBundle.prompt, 'judge prompt');
  const judgeEnvelope = scoreEvaluator.buildJudgeEnvelope({
    slug: 'variant-demo',
    runId: 'run-variant-judge',
    targetRoot: process.cwd(),
    acs: [{ id: 'AC1', text: 'The system shall render the deviation.' }],
    diff,
    judge: judgeConfig,
    config,
    skillsRoot: 'skills'
  });
  assert.equal(judgeEnvelope.effort, 'high');
  assert.equal(judgeEnvelope.requestedEffort, 'xhigh');
  assert.equal(judgeEnvelope.effectiveEffort, 'high');

  const reviewConfig = reviewEvaluator.resolveReviewConfig(config, {});
  assert.equal(reviewConfig.effort, 'high');
  assert.equal(reviewConfig.requestedEffort, 'xhigh');
  const reviewerPrompt = reviewEvaluator.buildReviewerPrompt({
    slug: 'variant-demo',
    runId: 'run-variant-review',
    diff,
    touchedFiles: ['lib/a.cjs'],
    acs: [{ id: 'AC1', text: 'The system shall render the deviation.' }],
    config,
    reviewConfig
  });
  assertDeviationPrompt(reviewerPrompt, 'reviewer prompt');
  const reviewerEnvelope = reviewEvaluator.buildReviewerEnvelope({
    slug: 'variant-demo',
    runId: 'run-variant-review',
    targetRoot: process.cwd(),
    reviewConfig,
    config
  });
  assert.equal(reviewerEnvelope.effort, 'high');
  assert.equal(reviewerEnvelope.requestedEffort, 'xhigh');
  assert.equal(reviewerEnvelope.effectiveEffort, 'high');

  const fixerPrompt = reviewEvaluator.buildFixerPrompt({
    slug: 'variant-demo',
    runId: 'run-variant-fix',
    findings: [],
    targetFiles: [],
    config
  });
  assertDeviationPrompt(fixerPrompt, 'fixer prompt');
  const fixerEnvelope = reviewEvaluator.buildFixerEnvelope({
    slug: 'variant-demo',
    runId: 'run-variant-fix',
    targetRoot: process.cwd(),
    findings: [],
    config
  });
  assert.equal(fixerEnvelope.effort, 'high');
  assert.equal(fixerEnvelope.requestedEffort, 'xhigh');
  assert.equal(fixerEnvelope.effectiveEffort, 'high');

  const supplementary = scoreEvaluator.buildSupplementaryJudgePrompt({
    slug: 'variant-demo',
    label: 'supp-a',
    acs: [{ id: 'AC1', text: 'The system shall render the deviation.' }],
    criticity: 'strict',
    diff,
    config
  });
  assertDeviationPrompt(supplementary.prompt, 'supplementary judge prompt');
});

test('00174 task prompt direct path clamps a task effort override through config variants', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-variant-direct-'));
  try {
    const rendered = implementationRunner.renderTaskPrompt({
      targetRoot: base,
      stateDir: path.join(base, '.sdw', 'state'),
      specSlug: 'variant-demo',
      runId: 'run-variant-direct',
      specPath: '.sdw/specs/variant-demo.md',
      task: {
        id: 'task-1-impl',
        role: 'implementation',
        title: 'Variant task',
        description: 'Apply the override.',
        coveredAcs: ['AC1'],
        dependencies: [],
        targetFiles: ['lib/a.cjs'],
        effort: 'xhigh'
      },
      specAcs: [{ id: 'AC1', text: 'The system shall render the deviation.' }],
      taskStates: {},
      config: variantsConfig()
    });
    const prompt = fs.readFileSync(rendered.promptFileAbs, 'utf8');
    assertDeviationPrompt(prompt, 'direct task prompt');
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

function setupTaskWorkspace({ specEffort, taskEffort, configRoleEffort = 'low' } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-variant-task-'));
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const frontmatterEffort = specEffort ? `effort: ${specEffort}\n` : '';
  fs.writeFileSync(path.join(specsDir, 'variant-demo.md'), `---\nslug: variant-demo\n${frontmatterEffort}---\n# Variant Demo\n## Acceptance Criteria\n- AC1: The system shall render the deviation.\n`, 'utf8');
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    stateDir: '{projectRoot}/.sdw/state',
    llmConfig: {
      implement: { model: MODEL, effort: configRoleEffort }
    },
    harness: {
      adapter: 'opencode',
      effortVariants: { [MODEL]: ['low', 'high', 'max'] }
    }
  }, null, 2), 'utf8');
  const state = {
    runId: 'run-variant-task',
    specSlug: 'variant-demo',
    specPath: '.sdw/specs/variant-demo.md',
    steps: { 4: { status: 'pending', tasks: {} } }
  };
  const dagPlan = {
    tasks: [{
      id: 'task-1-impl',
      role: 'implementation',
      title: 'Variant task',
      coveredAcs: ['AC1'],
      dependencies: [],
      targetFiles: ['lib/a.cjs'],
      ...(taskEffort ? { effort: taskEffort } : {})
    }]
  };
  return { root, state, dagPlan };
}

test('00174 Step 4 dispatchNextTask uses spec frontmatter effort override and renders deviation in the real prompt', () => {
  const { root, state, dagPlan } = setupTaskWorkspace({ specEffort: 'xhigh' });
  try {
    const result = sdwRun.dispatchNextTask({
      targetRoot: root,
      state,
      dagPlan,
      specAcs: [{ id: 'AC1', text: 'The system shall render the deviation.' }],
      specSlug: 'variant-demo',
      specPath: state.specPath,
      options: {}
    });
    assert.ok(result.ok, `Dispatch must succeed: ${result.reason || ''}`);
    assert.equal(result.envelope.harness.model, MODEL);
    assert.equal(result.envelope.harness.effort, 'high');
    assert.equal(result.envelope.harness.requestedEffort, 'xhigh');
    assert.equal(result.envelope.harness.effectiveEffort, 'high');
    assert.ok(result.envelope.subagentBrief.includes('use effort "high"'),
      `subagent brief must instruct the effective effort: ${result.envelope.subagentBrief}`);
    assert.ok(!result.envelope.subagentBrief.includes('use effort "xhigh"'),
      'subagent brief must not instruct the unsupported requested effort');

    const promptPath = path.resolve(root, result.envelope.promptFile);
    const prompt = fs.readFileSync(promptPath, 'utf8');
    assertDeviationPrompt(prompt, 'Step 4 task prompt');
    assert.ok(prompt.includes(`- Model: ${MODEL}`), 'task prompt identity must name the resolved model');
    const record = result.state.steps[4].tasks['task-1-impl'];
    assert.equal(record.model, MODEL);
    assert.equal(record.effort, 'high');
    assert.equal(record.requestedEffort, 'xhigh');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00174 Step 4 dispatchNextTask uses a task-level effort override and renders deviation in the real prompt', () => {
  const { root, state, dagPlan } = setupTaskWorkspace({ taskEffort: 'xhigh' });
  try {
    const result = sdwRun.dispatchNextTask({
      targetRoot: root,
      state,
      dagPlan,
      specAcs: [{ id: 'AC1', text: 'The system shall render the deviation.' }],
      specSlug: 'variant-demo',
      specPath: state.specPath,
      options: {}
    });
    assert.ok(result.ok, `Dispatch must succeed: ${result.reason || ''}`);
    assert.equal(result.envelope.harness.effort, 'high');
    assert.equal(result.envelope.harness.requestedEffort, 'xhigh');
    assert.equal(result.envelope.harness.effectiveEffort, 'high');
    const prompt = fs.readFileSync(path.resolve(root, result.envelope.promptFile), 'utf8');
    assertDeviationPrompt(prompt, 'Step 4 task override prompt');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00174 unresolved identity still renders named unresolved markers without throwing', () => {
  const identity = promptTemplates.resolveDispatchIdentity('implementation', {
    config: { harness: { effortVariants: null } }
  });
  assert.equal(identity.model, null);
  assert.equal(identity.requestedEffort, null);
  assert.equal(identity.effectiveEffort, null);
  const rendered = promptTemplates.renderDispatchIdentity(identity);
  for (const line of [
    '- Provider: unresolved',
    '- Model: unresolved',
    '- Effective effort: unresolved',
    '- Harness: unresolved'
  ]) {
    assert.ok(rendered.includes(line), `unresolved identity must render "${line}": ${rendered}`);
  }
});

test('00174 harness.effortVariants is declared identically in all schema copies and validated', () => {
  const repoRoot = path.resolve(__dirname, '..');
  const workspaceSchemaPath = path.join(repoRoot, '.sdw', 'config.schema.json');
  const skillSchemaPath = path.join(repoRoot, 'skills', 'sdw-config', 'references', 'config.schema.json');
  assert.ok(
    fs.readFileSync(skillSchemaPath).equals(fs.readFileSync(workspaceSchemaPath)),
    'schema copies must stay byte-identical'
  );
  for (const [label, schema] of [
    ['DEFAULT_SCHEMA', sdwConfig.DEFAULT_SCHEMA],
    ['.sdw/config.schema.json', JSON.parse(fs.readFileSync(workspaceSchemaPath, 'utf8'))]
  ]) {
    const prop = schema && schema.properties && schema.properties.harness
      && schema.properties.harness.properties && schema.properties.harness.properties.effortVariants;
    assert.ok(prop, `${label} must declare harness.effortVariants`);
    assert.equal(prop.type, 'object', `${label} effortVariants must be an object`);
    assert.deepEqual(prop.default, {}, `${label} effortVariants must default to {}`);
    assert.equal(prop.additionalProperties.type, 'array');
    assert.equal(prop.additionalProperties.minItems, 1);
    assert.equal(prop.additionalProperties.uniqueItems, true);
    assert.deepEqual(prop.additionalProperties.items.enum, ['low', 'medium', 'high', 'xhigh', 'max', 'default']);
  }

  const valid = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    harness: { effortVariants: { [MODEL]: ['low', 'high', 'max'] } }
  });
  assert.equal(valid.valid, true, `valid effortVariants must pass validation: ${JSON.stringify(valid.errors)}`);

  const emptyList = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    harness: { effortVariants: { [MODEL]: [] } }
  });
  assert.equal(emptyList.valid, false, 'empty effort list must be rejected');
  assert.ok(emptyList.errors.some((e) => e.includes('harness.effortVariants')));

  const duplicate = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    harness: { effortVariants: { [MODEL]: ['low', 'low'] } }
  });
  assert.equal(duplicate.valid, false, 'duplicate effort entries must be rejected');
  assert.ok(duplicate.errors.some((e) => e.includes('harness.effortVariants')));

  const unknown = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    harness: { effortVariants: { [MODEL]: ['ultra'] } }
  });
  assert.equal(unknown.valid, false, 'unknown effort entries must be rejected');
  assert.ok(unknown.errors.some((e) => e.includes('harness.effortVariants')));
});
}

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_effort_xhigh_max_default.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// Spec 00124 (issue #179): full effort vocabulary low|medium|high|xhigh|max|default
// for every llmConfig role and for harness.subagent.defaultEffort.
// Test Authoring (task-1-test): strictly asserts AC1-AC4 without touching
// production code. AC1/AC2/AC3 assertions FAIL against the current implementation
// (effort is still clamped to low|medium|high) and must PASS once the
// implementation lands. AC4 pins legacy free-form behaviour as-is.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const llmConfigHelper = require('../skills/sdw-config/scripts/llm_config.cjs');
const harnessAdapters = require('../skills/sdw-run/scripts/harness_adapters.cjs');
const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');

const EFFORT_SET = ['low', 'medium', 'high', 'xhigh', 'max', 'default'];
const NEW_EFFORTS = ['xhigh', 'max', 'default'];
const LLM_ROLES = ['implement', 'test', 'judge', 'reviewer', 'fixer', 'ship', 'retro', 'refine'];

const SKILLS_FIXTURE = path.resolve(__dirname, '../skills');
const SKILL_SCHEMA = path.resolve(__dirname, '../skills/sdw-config/references/config.schema.json');
const WORKSPACE_SCHEMA = path.resolve(__dirname, '../.sdw/config.schema.json');
const CONFIG_SPEC = path.resolve(__dirname, '../skills/sdw-config/references/config_spec.md');

// Role effort enum as declared in any JSON schema document (skill copy,
// workspace copy, and sdw_config.cjs DEFAULT_SCHEMA share the same shape).
function roleEffortEnum(schema, role) {
  const roleNode = schema.properties.llmConfig.properties[role];
  const branch = (roleNode.anyOf || []).find(b => b && b.type === 'object');
  assert.ok(branch, `schema must declare an object branch for llmConfig.${role}`);
  return branch.properties.effort.enum;
}

function defaultEffortEnum(schema) {
  return schema.properties.harness.properties.subagent.properties.defaultEffort.enum;
}

function makeCheckRoot(config) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-effort-check-'));
  sdwConfig.cmdInit({ root: tmpDir });
  const configPath = path.join(tmpDir, '.sdw', 'config.json');
  fs.writeFileSync(configPath, JSON.stringify({ specsDir: '{projectRoot}/.sdw/specs', ...config }, null, 2), 'utf8');
  return { tmpDir, configPath };
}

function runCheck(tmpDir) {
  const lines = [];
  const originalLog = console.log;
  console.log = (...args) => lines.push(args.join(' '));
  let code;
  try {
    code = sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: SKILLS_FIXTURE });
  } finally {
    console.log = originalLog;
  }
  return { code, output: lines.join('\n') };
}

// ---------------------------------------------------------------- AC1 ---

test('AC1: sdw-config check accepts the full effort set for every llmConfig role', () => {
  for (const effort of EFFORT_SET) {
    const llmConfig = {};
    for (const role of LLM_ROLES) llmConfig[role] = { model: 'current', effort };
    const { tmpDir } = makeCheckRoot({ llmConfig });
    try {
      const { code, output } = runCheck(tmpDir);
      assert.equal(code, 0, `effort "${effort}" must pass sdw-config check:\n${output}`);
      for (const role of LLM_ROLES) {
        const line = output.split('\n').find(l => l.trim().startsWith(`- ${role}:`));
        assert.ok(line, `check must report role "${role}" (effort ${effort}):\n${output}`);
        assert.ok(
          line.includes(`effort=${effort} `) || line.endsWith(`effort=${effort}`),
          `role "${role}" must report exactly effort=${effort}, got: ${line}`
        );
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }
});

test('AC1: sdw-config check accepts the full effort set for harness.subagent.defaultEffort', () => {
  for (const effort of EFFORT_SET) {
    const { tmpDir } = makeCheckRoot({ harness: { subagent: { defaultEffort: effort } } });
    try {
      const { code, output } = runCheck(tmpDir);
      assert.equal(code, 0, `harness.subagent.defaultEffort "${effort}" must pass sdw-config check:\n${output}`);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }
});

test('AC1: an unknown effort value fails sdw-config check with a descriptive error and writes nothing', () => {
  // Role-level rejection with the documented example value "ultra".
  const { tmpDir, configPath } = makeCheckRoot({ llmConfig: { judge: { model: 'current', effort: 'ultra' } } });
  try {
    const before = fs.readFileSync(configPath, 'utf8');
    const { code, output } = runCheck(tmpDir);
    assert.equal(code, 1, `effort "ultra" must fail sdw-config check:\n${output}`);
    assert.ok(output.includes('effort'), `error must name the effort property:\n${output}`);
    assert.ok(output.includes('ultra'), `error must quote the offending value "ultra":\n${output}`);
    for (const allowed of EFFORT_SET) {
      assert.ok(output.includes(allowed), `error must list the allowed value "${allowed}":\n${output}`);
    }
    assert.equal(
      fs.readFileSync(configPath, 'utf8'),
      before,
      'a failed sdw-config check must be fail-closed: config.json stays byte-identical'
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // defaultEffort-level rejection.
  const second = makeCheckRoot({ harness: { subagent: { defaultEffort: 'ultra' } } });
  try {
    const { code, output } = runCheck(second.tmpDir);
    assert.equal(code, 1, `defaultEffort "ultra" must fail sdw-config check:\n${output}`);
    assert.ok(output.includes('defaultEffort'), `error must name harness.subagent.defaultEffort:\n${output}`);
    assert.ok(output.includes('ultra'), `error must quote the offending value "ultra":\n${output}`);
    for (const allowed of EFFORT_SET) {
      assert.ok(output.includes(allowed), `error must list the allowed value "${allowed}":\n${output}`);
    }
  } finally {
    fs.rmSync(second.tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------- AC2 ---

test('AC2: resolveLlmConfig carries xhigh/max/default verbatim for every llmConfig role', () => {
  for (const role of LLM_ROLES) {
    for (const effort of NEW_EFFORTS) {
      const res = llmConfigHelper.resolveLlmConfig(
        { llmConfig: { [role]: { model: `${role}-model`, effort } } },
        role
      );
      assert.equal(res.model, `${role}-model`, `resolveLlmConfig("${role}") must keep the configured model`);
      assert.equal(
        res.effort,
        effort,
        `resolveLlmConfig("${role}") must carry effort "${effort}" verbatim, got ${JSON.stringify(res.effort)}`
      );
    }
  }
});

test('AC2: judge envelope carries the configured effort verbatim with no clamp to high', () => {
  const config = { llmConfig: { judge: { model: 'judge-model', effort: 'xhigh' } } };
  const snapshot = JSON.parse(JSON.stringify(config));
  const envelope = scoreEvaluator.buildJudgeEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    acs: [], diff: '', judge: {}, config, llmConfig: config.llmConfig, skillsRoot: 'skills'
  });
  assert.equal(envelope.effort, 'xhigh', `judge envelope effort must be exactly "xhigh", got ${JSON.stringify(envelope.effort)}`);
  assert.deepEqual(config, snapshot, 'envelope builders must treat the config input as read-only');
});

test('AC2: reviewer and fixer envelopes carry max/default verbatim', () => {
  const config = {
    llmConfig: {
      reviewer: { model: 'reviewer-model', effort: 'max' },
      fixer: { model: 'fixer-model', effort: 'default' }
    }
  };
  const snapshot = JSON.parse(JSON.stringify(config));

  const reviewerEnvelope = reviewEvaluator.buildReviewerEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    reviewConfig: {}, config, llmConfig: config.llmConfig, skillsRoot: 'skills'
  });
  assert.equal(reviewerEnvelope.effort, 'max', `reviewer envelope effort must be exactly "max", got ${JSON.stringify(reviewerEnvelope.effort)}`);

  const fixerEnvelope = reviewEvaluator.buildFixerEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    findings: [], config, llmConfig: config.llmConfig, skillsRoot: 'skills'
  });
  assert.equal(fixerEnvelope.effort, 'default', `fixer envelope effort must be exactly "default", got ${JSON.stringify(fixerEnvelope.effort)}`);

  assert.deepEqual(config, snapshot, 'envelope builders must treat the config input as read-only');
});

test('AC2: judge/reviewer/fixer/implement/test dispatch reaches every harness adapter with the effort unchanged', () => {
  const rolePairs = [
    ['implement', 'implementation'],
    ['test', 'test_author'],
    ['judge', 'conformance_judge'],
    ['reviewer', 'code_reviewer'],
    ['fixer', 'review_fixer']
  ];
  const adapters = ['antigravity', 'opencode', 'claude-code', 'cursor', 'generic', 'dsh'];

  for (const [llmRole, taskRole] of rolePairs) {
    for (const effort of NEW_EFFORTS) {
      const config = { llmConfig: { [llmRole]: { model: `${llmRole}-model`, effort } } };
      const taskContext = {
        taskId: `task-${llmRole}`,
        title: llmRole,
        role: taskRole,
        promptFile: `.sdw/state/x/task-${llmRole}.prompt.md`
      };
      for (const adapter of adapters) {
        const dispatch = harnessAdapters.formatDispatch(adapter, taskContext, { config });
        assert.equal(
          dispatch.effort,
          effort,
          `${adapter}/${llmRole}: dispatch envelope effort must be exactly "${effort}", got ${JSON.stringify(dispatch.effort)}`
        );
      }
      // The two adapters that expose an effort flag must receive it, not drop it.
      const opencode = harnessAdapters.formatDispatch('opencode', taskContext, { config });
      if (effort === 'default') {
        assert.ok(
          !opencode.command.includes('#default'),
          `opencode/${llmRole} command must omit #default for sentinel "default": ${opencode.command}`
        );
      } else {
        assert.ok(
          opencode.command.includes(`#${effort}`),
          `opencode/${llmRole} command must carry #${effort}: ${opencode.command}`
        );
      }
      const antigravity = harnessAdapters.formatDispatch('antigravity', taskContext, { config });
      if (effort === 'default') {
        assert.ok(
          !antigravity.command.includes('--effort'),
          `antigravity/${llmRole} command must omit --effort for sentinel "default" (spec 00199 AC4): ${antigravity.command}`
        );
      } else {
        assert.ok(
          antigravity.command.includes(`--effort ${effort}`),
          `antigravity/${llmRole} command must carry --effort ${effort}: ${antigravity.command}`
        );
      }
    }
  }
});

test('AC2: absent effort keeps the exact built-in fallbacks (pin: low for dispatch, null for judge)', () => {
  const dispatch = harnessAdapters.formatDispatch(
    'opencode',
    { taskId: 'task-x', title: 'x', role: 'implementation', promptFile: '.sdw/state/x/task.prompt.md' },
    { config: {} }
  );
  assert.equal(dispatch.effort, 'low', 'built-in dispatch effort fallback must stay exactly "low"');

  const judgeEnvelope = scoreEvaluator.buildJudgeEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    acs: [], diff: '', judge: {}, config: {}, skillsRoot: 'skills'
  });
  assert.equal(judgeEnvelope.effort, null, 'judge envelope with no configured effort must stay exactly null');
});

// ---------------------------------------------------------------- AC3 ---

test('AC3: skill and workspace config schemas stay byte-identical', () => {
  const skillBytes = fs.readFileSync(SKILL_SCHEMA);
  const workspaceBytes = fs.readFileSync(WORKSPACE_SCHEMA);
  assert.ok(
    skillBytes.equals(workspaceBytes),
    'skills/sdw-config/references/config.schema.json must be byte-identical to .sdw/config.schema.json'
  );
  // Both must parse, or the byte-identity above is meaningless.
  JSON.parse(skillBytes.toString('utf8'));
  JSON.parse(workspaceBytes.toString('utf8'));
});

test('AC3: both schemas enumerate exactly the full effort set for every role and defaultEffort', () => {
  for (const file of [SKILL_SCHEMA, WORKSPACE_SCHEMA]) {
    const schema = JSON.parse(fs.readFileSync(file, 'utf8'));
    const label = path.relative(path.resolve(__dirname, '..'), file);
    for (const role of LLM_ROLES) {
      assert.deepEqual(
        roleEffortEnum(schema, role),
        EFFORT_SET,
        `${label}: llmConfig.${role}.effort enum must be exactly ${EFFORT_SET.join('|')}`
      );
    }
    assert.deepEqual(
      defaultEffortEnum(schema),
      EFFORT_SET,
      `${label}: harness.subagent.defaultEffort enum must be exactly ${EFFORT_SET.join('|')}`
    );
  }
});

test('AC3: sdw_config.cjs validation stays in sync with the schemas and the effort set', () => {
  assert.deepEqual(
    sdwConfig.VALID_LLM_EFFORTS,
    EFFORT_SET,
    'sdwConfig.VALID_LLM_EFFORTS must be exactly the full effort set'
  );

  for (const role of LLM_ROLES) {
    assert.deepEqual(
      roleEffortEnum(sdwConfig.DEFAULT_SCHEMA, role),
      EFFORT_SET,
      `DEFAULT_SCHEMA llmConfig.${role}.effort enum must be exactly ${EFFORT_SET.join('|')}`
    );
  }
  assert.deepEqual(
    defaultEffortEnum(sdwConfig.DEFAULT_SCHEMA),
    EFFORT_SET,
    'DEFAULT_SCHEMA harness.subagent.defaultEffort enum must be exactly the full effort set'
  );

  // Every value of the set must validate for every role through the validator.
  for (const effort of EFFORT_SET) {
    const llmConfig = {};
    for (const role of LLM_ROLES) llmConfig[role] = { model: 'current', effort };
    const valid = sdwConfig.validateConfigSchema({ specsDir: '{projectRoot}/.sdw/specs', llmConfig });
    assert.equal(valid.valid, true, `validateConfigSchema must accept effort "${effort}": ${JSON.stringify(valid.errors)}`);
    const defaultValid = sdwConfig.validateConfigSchema({
      specsDir: '{projectRoot}/.sdw/specs',
      harness: { subagent: { defaultEffort: effort } }
    });
    assert.equal(defaultValid.valid, true, `validateConfigSchema must accept defaultEffort "${effort}": ${JSON.stringify(defaultValid.errors)}`);
  }
});

test('AC3: config_spec.md documents the full effort set for llmConfig roles', () => {
  const lines = fs.readFileSync(CONFIG_SPEC, 'utf8').split('\n');
  const documented = lines.find(
    line => /effort/i.test(line) && EFFORT_SET.every(value => new RegExp(`\\b${value}\\b`).test(line))
  );
  assert.ok(
    documented,
    `config_spec.md must document the effort set (${EFFORT_SET.join('|')}) on an effort row or line`
  );
  assert.ok(
    lines.some(line => /llmConfig/i.test(line) && /effort/i.test(line)),
    'config_spec.md must document the per-role llmConfig effort key'
  );
});

// ---------------------------------------------------------------- AC4 ---

test('AC4: legacy free-form effort keys stay accepted and verbatim in validation and resolution', () => {
  const valid = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    scoring: { judgeEffort: 'ultra' },
    codeReview: { effort: 'ultra' }
  });
  assert.equal(valid.valid, true, `legacy free-form effort keys must keep validating: ${JSON.stringify(valid.errors)}`);

  const judge = llmConfigHelper.resolveLlmConfig({ scoring: { judgeEffort: 'ultra' } }, 'judge');
  assert.equal(judge.effort, 'ultra', 'scoring.judgeEffort must keep resolving verbatim');

  const reviewer = llmConfigHelper.resolveLlmConfig({ codeReview: { effort: 'ultra' } }, 'reviewer');
  assert.equal(reviewer.effort, 'ultra', 'codeReview.effort must keep resolving verbatim');
});

test('AC4: sdw-config check passes legacy free-form effort values and reports them unchanged', () => {
  const { tmpDir } = makeCheckRoot({
    scoring: { judgeEffort: 'ultra' },
    codeReview: { effort: 'ultra' }
  });
  try {
    const { code, output } = runCheck(tmpDir);
    assert.equal(code, 0, `legacy free-form effort values must keep passing sdw-config check:\n${output}`);
    const judgeLine = output.split('\n').find(l => l.trim().startsWith('- judge:'));
    assert.ok(judgeLine && judgeLine.includes('effort=ultra'), `judge must report effort=ultra, got: ${judgeLine}`);
    const reviewerLine = output.split('\n').find(l => l.trim().startsWith('- reviewer:'));
    assert.ok(reviewerLine && reviewerLine.includes('effort=ultra'), `reviewer must report effort=ultra, got: ${reviewerLine}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
}

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_dispatch_identity_provider.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const promptTemplates = require('../skills/sdw-run/scripts/prompt_templates.cjs');

const GEMINI_MODELS = [
  'gemini-helium-medium',
  'gemini-helium-high',
  'gemini-helium-low',
  'gemini-4-hydrogen-low'
];

test('AC1 slashless Gemini models on antigravity resolve provider google and render it', () => {
  for (const model of GEMINI_MODELS) {
    const identity = promptTemplates.resolveDispatchIdentity('implementation', {
      model,
      effort: 'medium',
      harness: 'antigravity'
    });
    assert.equal(identity.provider, 'google', `${model} must resolve to google`);
    const rendered = promptTemplates.renderDispatchIdentity(identity);
    assert.ok(rendered.includes('- Provider: google'), `rendered identity must name google for ${model}: ${rendered}`);
    assert.ok(rendered.includes('- Model: ' + model), `rendered identity must keep model ${model}`);
  }
});

test('AC2 explicit opts.provider preserves precedence over inferred google', () => {
  const identity = promptTemplates.resolveDispatchIdentity('implementation', {
    model: 'gemini-helium-medium',
    effort: 'medium',
    harness: 'antigravity',
    provider: 'vertex'
  });
  assert.equal(identity.provider, 'vertex');
});

test('AC2 explicit judge.provider preserves precedence over inferred google', () => {
  const identity = promptTemplates.resolveDispatchIdentity('implementation', {
    model: 'gemini-helium-medium',
    harness: 'antigravity',
    judge: { provider: 'vertex', model: 'gemini-helium-medium' }
  });
  assert.equal(identity.provider, 'vertex');
});

test('AC2 explicit reviewConfig.provider preserves precedence over inferred google', () => {
  const identity = promptTemplates.resolveDispatchIdentity('code_reviewer', {
    model: 'gemini-helium-medium',
    harness: 'antigravity',
    reviewConfig: { provider: 'vertex', model: 'gemini-helium-medium' }
  });
  assert.equal(identity.provider, 'vertex');
});

test('AC2 judge scoring.judgeProvider preserves precedence over inferred google', () => {
  for (const role of ['conformance_judge', 'split_judge']) {
    const identity = promptTemplates.resolveDispatchIdentity(role, {
      model: 'gemini-helium-medium',
      harness: 'antigravity',
      config: { scoring: { judgeProvider: 'custom-judge' } }
    });
    assert.equal(identity.provider, 'custom-judge', `${role} must keep scoring.judgeProvider`);
  }
});

test('AC3 slash prefix provider is preserved when no explicit provider is set', () => {
  const identity = promptTemplates.resolveDispatchIdentity('implementation', {
    model: 'opencode-go/deepseek-v4.1-flash',
    effort: 'low',
    harness: 'opencode'
  });
  assert.equal(identity.provider, 'opencode-go');
  const rendered = promptTemplates.renderDispatchIdentity(identity);
  assert.ok(rendered.includes('- Provider: opencode-go'), rendered);
});

test('AC2 explicit provider also preserves precedence over slash prefix', () => {
  const identity = promptTemplates.resolveDispatchIdentity('implementation', {
    model: 'opencode-go/deepseek-v4.1-flash',
    provider: 'vertex'
  });
  assert.equal(identity.provider, 'vertex');
});

test('AC4 missing model keeps provider null and renders unresolved', () => {
  const identity = promptTemplates.resolveDispatchIdentity('implementation', {
    harness: 'antigravity'
  });
  assert.equal(identity.provider, null);
  assert.ok(promptTemplates.renderDispatchIdentity(identity).includes('- Provider: unresolved'));
});

test('AC4 current model keeps provider null and renders unresolved without fabricating a plan', () => {
  const identity = promptTemplates.resolveDispatchIdentity('implementation', {
    model: 'current',
    harness: 'antigravity'
  });
  assert.equal(identity.provider, null);
  const rendered = promptTemplates.renderDispatchIdentity(identity);
  assert.ok(rendered.includes('- Provider: unresolved'), rendered);
  assert.ok(!/Google AI (Plus|Pro|Ultra)/.test(rendered), rendered);
});

test('AC4 unknown slashless model keeps provider null and renders unresolved', () => {
  const identity = promptTemplates.resolveDispatchIdentity('implementation', {
    model: 'custom-local-model',
    harness: 'antigravity'
  });
  assert.equal(identity.provider, null);
  assert.ok(promptTemplates.renderDispatchIdentity(identity).includes('- Provider: unresolved'));
});

test('AC4 malformed model values degrade to null provider without throwing', () => {
  for (const model of [null, undefined, '', '   ']) {
    const identity = promptTemplates.resolveDispatchIdentity('implementation', { model });
    assert.equal(identity.provider, null);
  }
});

test('AC5 inferred google applies consistently across all dispatch roles without fabricating a plan', () => {
  const roles = [
    'implementation',
    'test_author',
    'conformance_judge',
    'split_judge',
    'code_reviewer',
    'review_fixer'
  ];
  for (const role of roles) {
    const identity = promptTemplates.resolveDispatchIdentity(role, {
      model: 'gemini-helium-medium',
      effort: 'medium',
      harness: 'antigravity'
    });
    assert.equal(identity.provider, 'google', `${role} must resolve to google`);
    const prompt = promptTemplates.prependRoleBrief('prompt body', { ...identity, role });
    assert.ok(prompt.includes('- Provider: google'), `${role} prompt must render google: ${prompt}`);
    assert.ok(!/Google AI (Plus|Pro|Ultra)/.test(prompt), `${role} prompt must not fabricate a plan: ${prompt}`);
    assert.ok(!prompt.includes('- Provider: unresolved'), `${role} prompt must not render unresolved`);
  }
});

test('AC6 slash-prefix Gemini model keeps its slash provider rather than inferred google alias', () => {
  const identity = promptTemplates.resolveDispatchIdentity('implementation', {
    model: 'vertex/gemini-helium-medium',
    harness: 'antigravity'
  });
  assert.equal(identity.provider, 'vertex');
});
}

// ---------------------------------------------------------------------------
// Multi-agent runner dispatch watchdog contract (AC1, AC2, AC3, NS1, NS2)
// Drives skills/sdw-run/scripts/sdw_runner.cjs dispatch against a fake CLI on
// PATH inside an isolated temp workspace.
// ---------------------------------------------------------------------------
{
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('node:child_process');

const RUNNER_SCRIPT = path.resolve(__dirname, '..', 'skills', 'sdw-run', 'scripts', 'sdw_runner.cjs');

const VALID_EVIDENCE = {
  taskId: 'task-1-impl',
  status: 'success',
  acIds: ['AC1'],
  filesChanged: ['app.cjs'],
  tests: [],
  summary: 'completed task work'
};

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
  } catch (err) {
    return err.code !== 'ESRCH';
  }
  // Treat Linux zombie processes as exited (already terminated, awaiting reap).
  if (process.platform === 'linux') {
    try {
      const stat = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');
      const closeParen = stat.lastIndexOf(')');
      if (closeParen !== -1 && stat.slice(closeParen + 2, closeParen + 3) === 'Z') {
        return false;
      }
    } catch (_) {
      return false;
    }
  }
  return true;
}

function killQuiet(pid, signal = 'SIGKILL') {
  if (!Number.isInteger(pid) || pid <= 0) return;
  try {
    process.kill(pid, signal);
  } catch (_) {}
}

function setupWatchdogFixture(runnerConfig, behavior) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-runner-watchdog-'));
  const root = path.join(tmpDir, 'repo');
  const cwd = path.join(root, 'work');
  const binDir = path.join(tmpDir, 'bin');
  const metaDir = path.join(tmpDir, 'meta');
  const stateDir = path.join(tmpDir, 'state');
  fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
  fs.mkdirSync(cwd, { recursive: true });
  fs.mkdirSync(binDir, { recursive: true });
  fs.mkdirSync(metaDir, { recursive: true });
  // Intentionally do NOT create stateDir/runner to verify legacy dirs work cleanly.
  fs.mkdirSync(stateDir, { recursive: true });

  const promptFile = path.join(metaDir, 'task.prompt.md');
  const evidenceFile = path.join(metaDir, 'task.evidence.json');
  const metaFile = path.join(metaDir, 'child-meta.json');
  const watchedFile = path.join(cwd, 'watched.txt');
  fs.writeFileSync(promptFile, '# Task Prompt\nDo work.\n', 'utf8');
  fs.writeFileSync(watchedFile, 'baseline\n', 'utf8');

  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    specsDir: '.sdw/specs',
    stateDir,
    enableMultiAgent: true,
    runner: runnerConfig
  }, null, 2), 'utf8');

  const behaviorFile = path.join(binDir, 'behavior.json');
  fs.writeFileSync(behaviorFile, JSON.stringify({
    ...behavior,
    metaFile,
    evidenceFile,
    watchedFile
  }, null, 2), 'utf8');

  const fakeCliPath = path.join(binDir, 'opencode');
  const fakeCliScript = [
    '#!/usr/bin/env node',
    "'use strict';",
    "const fs = require('fs');",
    "const path = require('path');",
    "const { spawn } = require('child_process');",
    "const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'behavior.json'), 'utf8'));",
    "const writeMeta = (extra) => fs.writeFileSync(cfg.metaFile, JSON.stringify({ childPid: process.pid, ...extra }));",
    'const spawnGrandchild = (sleepMs) => {',
    "  const gc = spawn(process.execPath, ['-e', `setTimeout(() => {}, ${Number(sleepMs) || 15000})`], { stdio: 'ignore' });",
    '  return gc;',
    '};',
    "if (cfg.mode === 'heartbeat_then_exit') {",
    '  writeMeta({ stage: "started" });',
    '  setTimeout(() => {',
    "    process.stdout.write('tick-output\\n');",
    '    writeMeta({ stage: "output" });',
    '  }, 150);',
    '  setTimeout(() => {',
    "    fs.writeFileSync(cfg.watchedFile, 'updated\\n');",
    '    writeMeta({ stage: "fs" });',
    '  }, 260);',
    '  setTimeout(() => {',
    '    fs.writeFileSync(cfg.evidenceFile, JSON.stringify(cfg.payload, null, 2));',
    '    process.exit(0);',
    '  }, 650);',
    "} else if (cfg.mode === 'silent_with_grandchild') {",
    '  const gc = spawnGrandchild(cfg.sleepMs);',
    '  writeMeta({ grandchildPid: gc.pid });',
    '  setTimeout(() => process.exit(0), Number(cfg.sleepMs) || 15000);',
    "} else if (cfg.mode === 'write_then_hang_with_grandchild') {",
    '  const gc = spawnGrandchild(cfg.sleepMs);',
    '  writeMeta({ grandchildPid: gc.pid });',
    "  const content = typeof cfg.rawContent === 'string' ? cfg.rawContent : JSON.stringify(cfg.payload, null, 2);",
    '  fs.writeFileSync(cfg.evidenceFile, content, "utf8");',
    '  setTimeout(() => process.exit(0), Number(cfg.sleepMs) || 15000);',
    '} else {',
    '  process.exit(2);',
    '}'
  ].join('\n') + '\n';
  fs.writeFileSync(fakeCliPath, fakeCliScript, { mode: 0o755 });

  return {
    tmpDir,
    root,
    cwd,
    binDir,
    metaDir,
    stateDir,
    promptFile,
    evidenceFile,
    metaFile,
    watchedFile,
    readMeta() {
      try {
        return JSON.parse(fs.readFileSync(metaFile, 'utf8'));
      } catch (_) {
        return null;
      }
    },
    cleanup() {
      const meta = this.readMeta();
      if (meta) {
        killQuiet(meta.grandchildPid);
        killQuiet(meta.childPid);
      }
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  };
}

function runRunnerAsync(args, fixture, onPoll) {
  return new Promise((resolve) => {
    const env = { ...process.env, PATH: `${fixture.binDir}${path.delimiter}${process.env.PATH || ''}` };
    delete env.NODE_TEST_CONTEXT;
    const startedAt = Date.now();
    const child = spawn(process.execPath, [RUNNER_SCRIPT, ...args], {
      cwd: fixture.root,
      env,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => { stdout += chunk.toString('utf8'); });
    child.stderr.on('data', (chunk) => { stderr += chunk.toString('utf8'); });
    const timer = typeof onPoll === 'function'
      ? setInterval(() => onPoll(child), 30)
      : null;
    child.on('close', (code, signal) => {
      if (timer) clearInterval(timer);
      let json = null;
      try {
        json = JSON.parse(stdout);
      } catch (_) {}
      resolve({
        code,
        signal,
        stdout,
        stderr,
        json,
        wrapperPid: child.pid,
        elapsedMs: Date.now() - startedAt
      });
    });
  });
}

async function waitForExit(pid, timeoutMs = 600) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!isPidAlive(pid)) return true;
    await new Promise((r) => setTimeout(r, 25));
  }
  return !isPidAlive(pid);
}

test('watchdog AC1: dispatch spawns detached process group, polls heartbeats, and writes live runner record', async () => {
  const fixture = setupWatchdogFixture(
    {
      pollIntervalMs: 50,
      idleTimeoutMs: 4000,
      completionGraceMs: 1000,
      killGraceMs: 200,
      maxRetries: 0
    },
    { mode: 'heartbeat_then_exit', payload: VALID_EVIDENCE }
  );
  const runnerDir = path.join(fixture.stateDir, 'runner');
  const snapshots = [];
  try {
    const res = await runRunnerAsync([
      'dispatch',
      '--role', 'implement',
      '--agent', 'opencode',
      '--model', 'test-model',
      '--effort', 'low',
      '--prompt', fixture.promptFile,
      '--cwd', fixture.cwd,
      '--root', fixture.root,
      '--state-dir', fixture.stateDir,
      '--evidence', fixture.evidenceFile,
      '--timeout', '8000',
      '--json'
    ], fixture, () => {
      try {
        const files = fs.readdirSync(runnerDir).filter((f) => f.endsWith('.json'));
        if (files.length === 0) return;
        const raw = fs.readFileSync(path.join(runnerDir, files[0]), 'utf8');
        snapshots.push({ file: files[0], record: JSON.parse(raw) });
      } catch (_) {}
    });

    assert.equal(res.code, 0, `dispatch should exit 0; stderr=${res.stderr}`);
    assert.ok(res.json && res.json.ok === true, `expected ok:true JSON result, got: ${res.stdout}`);
    assert.equal(res.json.status, 'completed');
    assert.equal(typeof res.json.dispatchId, 'string', 'result must include dispatchId');
    assert.ok(res.json.dispatchId.length > 0, 'dispatchId must be non-empty');

    const recordPath = path.join(runnerDir, `${res.json.dispatchId}.json`);
    assert.ok(fs.existsSync(recordPath), `live runner record must exist at ${recordPath}`);
    assert.ok(snapshots.length > 0, 'runner record must be written live while the child is still running');

    const requiredKeys = [
      'pid', 'pgid', 'role', 'agent', 'model', 'effort',
      'startedAt', 'lastHeartbeatAt', 'lastOutputAt', 'lastFsActivityAt',
      'evidenceFile', 'attempt', 'status'
    ];
    const finalRecord = JSON.parse(fs.readFileSync(recordPath, 'utf8'));
    const liveSample = snapshots[0].record;
    for (const key of requiredKeys) {
      assert.ok(Object.prototype.hasOwnProperty.call(liveSample, key), `live record must carry "${key}"`);
      assert.ok(Object.prototype.hasOwnProperty.call(finalRecord, key), `final record must carry "${key}"`);
    }

    const meta = fixture.readMeta();
    assert.ok(meta && Number.isInteger(meta.childPid), 'fake CLI recorded its child PID');
    assert.equal(finalRecord.pid, meta.childPid, 'record.pid must match the spawned child PID');
    if (process.platform !== 'win32') {
      assert.equal(finalRecord.pgid, finalRecord.pid, 'POSIX child must lead its own detached process group');
      assert.notEqual(finalRecord.pgid, res.wrapperPid, 'child pgid must differ from runner wrapper PID');
    }
    assert.equal(finalRecord.role, 'implement');
    assert.equal(finalRecord.agent, 'opencode');
    assert.equal(finalRecord.model, 'test-model');
    assert.equal(finalRecord.effort, 'low');
    assert.equal(path.resolve(finalRecord.evidenceFile), path.resolve(fixture.evidenceFile));
    assert.equal(finalRecord.attempt, 1);

    const heartbeats = new Set(snapshots.map((s) => s.record.lastHeartbeatAt).filter(Boolean));
    assert.ok(heartbeats.size >= 2, `poll timer must advance lastHeartbeatAt across ticks (saw ${heartbeats.size})`);
    assert.ok(Boolean(finalRecord.lastOutputAt), 'record must capture lastOutputAt when child writes stdout');
    assert.ok(Boolean(finalRecord.lastFsActivityAt), 'record must capture lastFsActivityAt when watched cwd file changes');
  } finally {
    fixture.cleanup();
  }
});

test('watchdog AC2/NS1: silent child with sleeping grandchild is classified stale_no_activity and process group is reaped before timeoutMs', async () => {
  const fixture = setupWatchdogFixture(
    {
      pollIntervalMs: 50,
      idleTimeoutMs: 300,
      completionGraceMs: 200,
      killGraceMs: 200,
      maxRetries: 0
    },
    { mode: 'silent_with_grandchild', sleepMs: 15000 }
  );
  try {
    const res = await runRunnerAsync([
      'dispatch',
      '--role', 'implement',
      '--agent', 'opencode',
      '--model', 'test-model',
      '--effort', 'low',
      '--prompt', fixture.promptFile,
      '--cwd', fixture.cwd,
      '--root', fixture.root,
      '--state-dir', fixture.stateDir,
      '--evidence', fixture.evidenceFile,
      '--timeout', '4000',
      '--json'
    ], fixture);

    const meta = fixture.readMeta();
    assert.notEqual(res.code, 0, 'stale dispatch on mandatory role must exit non-zero');
    assert.ok(res.json, `expected JSON output, got stdout=${res.stdout} stderr=${res.stderr}`);
    assert.equal(res.json.ok, false);
    assert.equal(res.json.failureClass, 'stale_no_activity');
    assert.equal(res.json.recoveryAction, 'stop');
    assert.ok(res.elapsedMs < 2500, `stale child must be detected after idleTimeoutMs without waiting for timeoutMs (elapsed ${res.elapsedMs}ms)`);
    assert.ok(meta && meta.childPid && meta.grandchildPid, 'fixture must record both child and grandchild PIDs');
    assert.equal(await waitForExit(meta.childPid), true, `child PID ${meta.childPid} must be terminated`);
    assert.equal(await waitForExit(meta.grandchildPid), true, `grandchild PID ${meta.grandchildPid} must be terminated via process-group signal`);
  } finally {
    fixture.cleanup();
  }
});

test('watchdog AC3: valid unchanged artifact under --evidence or --artifact harvests completed_recovered and reaps hung process group', async () => {
  for (const flag of ['--evidence', '--artifact']) {
    const fixture = setupWatchdogFixture(
      {
        pollIntervalMs: 50,
        idleTimeoutMs: 3000,
        completionGraceMs: 250,
        killGraceMs: 200,
        maxRetries: 0
      },
      { mode: 'write_then_hang_with_grandchild', payload: VALID_EVIDENCE, sleepMs: 15000 }
    );
    try {
      const res = await runRunnerAsync([
        'dispatch',
        '--role', 'implement',
        '--agent', 'opencode',
        '--model', 'test-model',
        '--effort', 'low',
        '--prompt', fixture.promptFile,
        '--cwd', fixture.cwd,
        '--root', fixture.root,
        '--state-dir', fixture.stateDir,
        flag, fixture.evidenceFile,
        '--timeout', '5000',
        '--json'
      ], fixture);

      const meta = fixture.readMeta();
      assert.equal(res.code, 0, `${flag}: harvested dispatch must exit 0; stderr=${res.stderr}`);
      assert.ok(res.json, `${flag}: expected JSON output, got stdout=${res.stdout}`);
      assert.equal(res.json.ok, true, `${flag}: expected ok:true`);
      assert.equal(res.json.status, 'completed_recovered', `${flag}: exact recovered status`);
      assert.equal(res.json.failureClass, 'completed_unterminated', `${flag}: must classify as completed_unterminated, not signal crash`);
      assert.equal(res.json.recoveryAction, 'harvest_and_continue', `${flag}: exact recoveryAction`);
      assert.ok(res.elapsedMs < 2500, `${flag}: must harvest after completionGraceMs, not wait for idleTimeoutMs/timeoutMs (elapsed ${res.elapsedMs}ms)`);
      assert.ok(meta && meta.childPid && meta.grandchildPid, `${flag}: fixture must record both PIDs`);
      assert.equal(await waitForExit(meta.childPid), true, `${flag}: hung child PID ${meta.childPid} must be terminated`);
      assert.equal(await waitForExit(meta.grandchildPid), true, `${flag}: hung grandchild PID ${meta.grandchildPid} must be terminated`);
    } finally {
      fixture.cleanup();
    }
  }
});

test('watchdog NS2: malformed or empty JSON in --evidence is never harvested as completed_unterminated', async () => {
  const cases = [
    { label: 'empty file', rawContent: '' },
    { label: 'malformed JSON', rawContent: '{not valid json' },
    { label: 'empty JSON object', rawContent: '{}' },
    { label: 'JSON null scalar', rawContent: 'null' },
    { label: 'JSON false scalar', rawContent: 'false' },
    { label: 'JSON 0 scalar', rawContent: '0' },
    { label: 'JSON string scalar', rawContent: '"x"' }
  ];
  for (const tc of cases) {
    const fixture = setupWatchdogFixture(
      {
        pollIntervalMs: 50,
        idleTimeoutMs: 300,
        completionGraceMs: 150,
        killGraceMs: 200,
        maxRetries: 0
      },
      { mode: 'write_then_hang_with_grandchild', rawContent: tc.rawContent, sleepMs: 15000 }
    );
    try {
      const res = await runRunnerAsync([
        'dispatch',
        '--role', 'implement',
        '--agent', 'opencode',
        '--model', 'test-model',
        '--effort', 'low',
        '--prompt', fixture.promptFile,
        '--cwd', fixture.cwd,
        '--root', fixture.root,
        '--state-dir', fixture.stateDir,
        '--evidence', fixture.evidenceFile,
        '--timeout', '4000',
        '--json'
      ], fixture);

      const meta = fixture.readMeta();
      assert.notEqual(res.code, 0, `${tc.label}: must exit non-zero, never harvest`);
      assert.ok(res.json, `${tc.label}: expected JSON output, got stdout=${res.stdout} stderr=${res.stderr}`);
      assert.equal(res.json.ok, false, `${tc.label}: expected ok:false`);
      assert.notEqual(res.json.status, 'completed_recovered', `${tc.label}: must not be marked completed_recovered`);
      assert.equal(res.json.failureClass, 'stale_no_activity', `${tc.label}: exact fallback failureClass after idleTimeoutMs`);
      assert.equal(res.json.recoveryAction, 'stop', `${tc.label}: exact fallback recoveryAction`);
      assert.ok(res.elapsedMs >= 250, `${tc.label}: must wait until idleTimeoutMs instead of harvesting at completionGraceMs (elapsed ${res.elapsedMs}ms)`);
      assert.ok(res.elapsedMs < 2500, `${tc.label}: must stop at idleTimeoutMs rather than waiting for timeoutMs (elapsed ${res.elapsedMs}ms)`);
      if (meta && meta.childPid) assert.equal(await waitForExit(meta.childPid), true, `${tc.label}: child must be terminated`);
      if (meta && meta.grandchildPid) assert.equal(await waitForExit(meta.grandchildPid), true, `${tc.label}: grandchild must be terminated`);
    } finally {
      fixture.cleanup();
    }
  }
});
}

// ---------------------------------------------------------------------------
// Multi-agent runner watchdog termination, retry & recovery policy (AC4, AC5, AC6, NS1, NS3, NS4)
// ---------------------------------------------------------------------------
{
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('node:child_process');

const RUNNER_SCRIPT = path.resolve(__dirname, '..', 'skills', 'sdw-run', 'scripts', 'sdw_runner.cjs');
const sdwRunner = require(RUNNER_SCRIPT);

const VALID_EVIDENCE = {
  taskId: 'task-2-impl',
  status: 'success',
  acIds: ['AC4'],
  filesChanged: ['app.cjs'],
  tests: [],
  summary: 'completed task work'
};

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
  } catch (err) {
    return err.code !== 'ESRCH';
  }
  if (process.platform === 'linux') {
    try {
      const stat = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');
      const closeParen = stat.lastIndexOf(')');
      if (closeParen !== -1 && stat.slice(closeParen + 2, closeParen + 3) === 'Z') {
        return false;
      }
    } catch (_) {
      return false;
    }
  }
  return true;
}

function killQuiet(pid, signal = 'SIGKILL') {
  if (!Number.isInteger(pid) || pid <= 0) return;
  try {
    process.kill(pid, signal);
  } catch (_) {}
}

async function waitForExit(pid, timeoutMs = 1000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!isPidAlive(pid)) return true;
    await new Promise((r) => setTimeout(r, 25));
  }
  return !isPidAlive(pid);
}

function setupRecoveryFixture(runnerConfig, behavior) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-runner-recovery-'));
  const root = path.join(tmpDir, 'repo');
  const cwd = path.join(root, 'work');
  const binDir = path.join(tmpDir, 'bin');
  const metaDir = path.join(tmpDir, 'meta');
  const stateDir = path.join(tmpDir, 'state');
  fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
  fs.mkdirSync(cwd, { recursive: true });
  fs.mkdirSync(binDir, { recursive: true });
  fs.mkdirSync(metaDir, { recursive: true });
  fs.mkdirSync(stateDir, { recursive: true });

  const promptFile = path.join(metaDir, 'task.prompt.md');
  const evidenceFile = path.join(metaDir, 'task.evidence.json');
  const metaFile = path.join(metaDir, 'child-meta.json');
  const childSigLog = path.join(metaDir, 'child-sig.log');
  const grandchildSigLog = path.join(metaDir, 'grandchild-sig.log');
  const counterFile = path.join(metaDir, 'attempt-counter.txt');
  const attemptLogFile = path.join(metaDir, 'attempt-log.json');
  fs.writeFileSync(promptFile, '# Task Prompt\nDo work.\n', 'utf8');
  fs.writeFileSync(path.join(cwd, 'watched.txt'), 'baseline\n', 'utf8');

  const configObj = {
    specsDir: '.sdw/specs',
    stateDir,
    enableMultiAgent: true
  };
  if (runnerConfig !== undefined) configObj.runner = runnerConfig;
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify(configObj, null, 2), 'utf8');

  const behaviorFile = path.join(binDir, 'behavior.json');
  fs.writeFileSync(behaviorFile, JSON.stringify({
    ...behavior,
    metaFile,
    evidenceFile,
    childSigLog,
    grandchildSigLog,
    counterFile,
    attemptLogFile,
    cwd
  }, null, 2), 'utf8');

  const fakeCliPath = path.join(binDir, 'opencode');
  const fakeCliScript = [
    '#!/usr/bin/env node',
    "'use strict';",
    "const fs = require('fs');",
    "const path = require('path');",
    "const { spawn } = require('child_process');",
    "const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'behavior.json'), 'utf8'));",
    'const readCount = () => {',
    '  let n = 0;',
    "  try { n = Number(fs.readFileSync(cfg.counterFile, 'utf8').trim()) || 0; } catch (_) {}",
    '  n += 1;',
    "  fs.writeFileSync(cfg.counterFile, String(n), 'utf8');",
    '  return n;',
    '};',
    'const recordAttempt = (n) => {',
    '  let arr = [];',
    "  try { arr = JSON.parse(fs.readFileSync(cfg.attemptLogFile, 'utf8')); } catch (_) {}",
    '  arr.push({ n, pid: process.pid, at: Date.now() });',
    "  fs.writeFileSync(cfg.attemptLogFile, JSON.stringify(arr), 'utf8');",
    '};',
    'const writeMeta = (extra) => {',
    "  fs.writeFileSync(cfg.metaFile, JSON.stringify({ childPid: process.pid, ...extra }), 'utf8');",
    '};',
    'const spawnIgnoringGrandchild = () => {',
    '  const gcCode = [',
    "    \"const fs = require('fs');\",",
    "    \"process.on('SIGTERM', () => { fs.appendFileSync(process.argv[1], 'SIGTERM:' + Date.now() + '\\\\n'); });\",",
    "    \"setInterval(() => {}, 1000);\"",
    "  ].join(' ');",
    "  return spawn(process.execPath, ['-e', gcCode, cfg.grandchildSigLog], { stdio: 'ignore' });",
    '};',
    'const ignoreSigtermAndLog = () => {',
    "  process.on('SIGTERM', () => {",
    "    fs.appendFileSync(cfg.childSigLog, 'SIGTERM:' + Date.now() + '\\n');",
    '  });',
    '};',
    "if (cfg.mode === 'ignore_sigterm_silent') {",
    '  ignoreSigtermAndLog();',
    '  const gc = spawnIgnoringGrandchild();',
    '  writeMeta({ grandchildPid: gc.pid });',
    '  setInterval(() => {}, 1000);',
    "} else if (cfg.mode === 'ignore_sigterm_wall_timeout') {",
    '  ignoreSigtermAndLog();',
    '  const gc = spawnIgnoringGrandchild();',
    '  writeMeta({ grandchildPid: gc.pid });',
    "  setInterval(() => { process.stdout.write('tick\\n'); }, Number(cfg.tickMs) || 80);",
    "} else if (cfg.mode === 'ignore_sigterm_completed_unterminated') {",
    '  ignoreSigtermAndLog();',
    '  const gc = spawnIgnoringGrandchild();',
    '  writeMeta({ grandchildPid: gc.pid });',
    "  fs.writeFileSync(cfg.evidenceFile, JSON.stringify(cfg.payload, null, 2), 'utf8');",
    '  setInterval(() => {}, 1000);',
    "} else if (cfg.mode === 'stale_then_complete') {",
    '  const n = readCount();',
    '  recordAttempt(n);',
    '  if (n === 1) {',
    '    writeMeta({ attempt: n });',
    '    setInterval(() => {}, 1000);',
    '  } else {',
    '    writeMeta({ attempt: n });',
    "    fs.writeFileSync(cfg.evidenceFile, JSON.stringify(cfg.payload, null, 2), 'utf8');",
    '    process.exit(0);',
    '  }',
    "} else if (cfg.mode === 'always_exit_error') {",
    '  const n = readCount();',
    '  recordAttempt(n);',
    '  writeMeta({ attempt: n });',
    "  if (cfg.stderrText) process.stderr.write(cfg.stderrText + '\\n');",
    '  process.exit(Number.isInteger(cfg.exitCode) ? cfg.exitCode : 1);',
    "} else if (cfg.mode === 'wall_timeout_no_progress') {",
    '  const n = readCount();',
    '  recordAttempt(n);',
    '  writeMeta({ attempt: n });',
    "  setInterval(() => { process.stdout.write('tick\\n'); }, Number(cfg.tickMs) || 80);",
    "} else if (cfg.mode === 'wall_timeout_partial_progress') {",
    '  const n = readCount();',
    '  recordAttempt(n);',
    '  writeMeta({ attempt: n });',
    "  fs.writeFileSync(path.join(cfg.cwd, cfg.partialFile || 'partial-work.txt'), 'wip-' + n + '\\n', 'utf8');",
    "  setInterval(() => { process.stdout.write('tick\\n'); }, Number(cfg.tickMs) || 80);",
    "} else if (cfg.mode === 'write_then_exit_error_on_sigterm') {",
    '  writeMeta({ stage: "written" });',
    "  process.on('SIGTERM', () => {",
    "    process.stderr.write('ERROR: teardown crashed\\n');",
    '    process.exit(1);',
    '  });',
    "  fs.writeFileSync(cfg.evidenceFile, JSON.stringify(cfg.payload, null, 2), 'utf8');",
    '  setInterval(() => {}, 1000);',
    "} else if (cfg.mode === 'always_succeed') {",
    '  const n = readCount();',
    '  recordAttempt(n);',
    '  writeMeta({ attempt: n });',
    "  if (cfg.evidenceFile) fs.writeFileSync(cfg.evidenceFile, JSON.stringify(cfg.payload || { taskId: 'task-1', status: 'success' }, null, 2), 'utf8');",
    '  process.exit(0);',
    '} else {',
    '  process.exit(2);',
    '}'
  ].join('\n') + '\n';
  fs.writeFileSync(fakeCliPath, fakeCliScript, { mode: 0o755 });

  return {
    tmpDir,
    root,
    cwd,
    binDir,
    metaDir,
    stateDir,
    promptFile,
    evidenceFile,
    metaFile,
    childSigLog,
    grandchildSigLog,
    counterFile,
    attemptLogFile,
    readMeta() {
      try { return JSON.parse(fs.readFileSync(metaFile, 'utf8')); } catch (_) { return null; }
    },
    readAttempts() {
      try { return JSON.parse(fs.readFileSync(attemptLogFile, 'utf8')); } catch (_) { return []; }
    },
    readSigTimestamps(file) {
      try {
        return fs.readFileSync(file, 'utf8')
          .split('\n')
          .filter((l) => l.startsWith('SIGTERM:'))
          .map((l) => Number(l.slice('SIGTERM:'.length)))
          .filter((n) => Number.isFinite(n));
      } catch (_) {
        return [];
      }
    },
    cleanup() {
      const meta = this.readMeta();
      if (meta) {
        killQuiet(meta.grandchildPid);
        killQuiet(meta.childPid);
      }
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  };
}

function runRecoveryRunner(args, fixture, opts = {}) {
  return new Promise((resolve) => {
    const env = { ...process.env };
    env.PATH = opts.omitPath ? '' : `${fixture.binDir}${path.delimiter}${process.env.PATH || ''}`;
    delete env.NODE_TEST_CONTEXT;
    const startedAt = Date.now();
    const child = spawn(process.execPath, [RUNNER_SCRIPT, ...args], {
      cwd: fixture.root,
      env,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => { stdout += chunk.toString('utf8'); });
    child.stderr.on('data', (chunk) => { stderr += chunk.toString('utf8'); });
    child.on('close', (code, signal) => {
      const finishedAt = Date.now();
      let json = null;
      try { json = JSON.parse(stdout); } catch (_) {}
      resolve({
        code,
        signal,
        stdout,
        stderr,
        json,
        startedAt,
        finishedAt,
        elapsedMs: finishedAt - startedAt
      });
    });
  });
}

test('watchdog AC4/NS1: stale, wall-timeout, and completed-unterminated termination sends SIGTERM to process group, escalates to SIGKILL after killGraceMs, and leaves zero live grandchildren', async () => {
  const cases = [
    {
      label: 'stale_no_activity',
      runner: { pollIntervalMs: 40, idleTimeoutMs: 900, completionGraceMs: 200, killGraceMs: 250, maxRetries: 0 },
      behavior: { mode: 'ignore_sigterm_silent' },
      timeout: '6000',
      expectedOk: false,
      expectedFailureClass: 'stale_no_activity'
    },
    {
      label: 'wall_timeout_no_progress',
      runner: { pollIntervalMs: 40, idleTimeoutMs: 4000, completionGraceMs: 200, killGraceMs: 250, maxRetries: 0 },
      behavior: { mode: 'ignore_sigterm_wall_timeout', tickMs: 80 },
      timeout: '900',
      expectedOk: false,
      expectedFailureClass: 'wall_timeout_no_progress'
    },
    {
      label: 'completed_unterminated',
      runner: { pollIntervalMs: 40, idleTimeoutMs: 4000, completionGraceMs: 300, killGraceMs: 250, maxRetries: 0 },
      behavior: { mode: 'ignore_sigterm_completed_unterminated', payload: VALID_EVIDENCE },
      timeout: '6000',
      expectedOk: true,
      expectedFailureClass: 'completed_unterminated'
    }
  ];

  for (const tc of cases) {
    const fixture = setupRecoveryFixture(tc.runner, tc.behavior);
    try {
      const res = await runRecoveryRunner([
        'dispatch',
        '--role', 'implement',
        '--agent', 'opencode',
        '--model', 'test-model',
        '--effort', 'low',
        '--prompt', fixture.promptFile,
        '--cwd', fixture.cwd,
        '--root', fixture.root,
        '--state-dir', fixture.stateDir,
        '--evidence', fixture.evidenceFile,
        '--timeout', tc.timeout,
        '--json'
      ], fixture);

      assert.ok(res.json, `${tc.label}: expected JSON output, got stdout=${res.stdout} stderr=${res.stderr}`);
      assert.equal(res.json.ok, tc.expectedOk, `${tc.label}: unexpected ok`);
      assert.equal(res.json.failureClass, tc.expectedFailureClass, `${tc.label}: exact failureClass`);
      if (tc.expectedOk) {
        assert.equal(res.code, 0, `${tc.label}: harvested dispatch must exit 0`);
      } else {
        assert.notEqual(res.code, 0, `${tc.label}: non-harvested dispatch must exit non-zero`);
      }
      if (tc.label === 'stale_no_activity') {
        assert.ok(res.elapsedMs < 3000, `NS1: stale dispatch must not wait for timeoutMs (elapsed ${res.elapsedMs}ms)`);
      }

      const meta = fixture.readMeta();
      assert.ok(meta && meta.childPid && meta.grandchildPid, `${tc.label}: must record child and grandchild PIDs`);

      if (process.platform !== 'win32') {
        const childSigs = fixture.readSigTimestamps(fixture.childSigLog);
        const gcSigs = fixture.readSigTimestamps(fixture.grandchildSigLog);
        assert.ok(childSigs.length >= 1, `${tc.label}: child must receive SIGTERM before SIGKILL escalation`);
        assert.ok(gcSigs.length >= 1, `${tc.label}: grandchild must receive SIGTERM via process-group signal`);
        const escalationMs = res.finishedAt - childSigs[0];
        assert.ok(
          escalationMs >= tc.runner.killGraceMs - 40,
          `${tc.label}: SIGKILL escalation must wait killGraceMs (${tc.runner.killGraceMs}ms), got ${escalationMs}ms`
        );
      }

      assert.equal(await waitForExit(meta.childPid), true, `${tc.label}: child PID ${meta.childPid} must be terminated`);
      assert.equal(await waitForExit(meta.grandchildPid), true, `${tc.label}: grandchild PID ${meta.grandchildPid} must be terminated`);
    } finally {
      fixture.cleanup();
    }
  }
});

test('watchdog AC5: stale and transient failures retry up to maxRetries, recover on subsequent attempt, and emit required fields', async () => {
  // 1) Multi-attempt recovery: stale_no_activity on attempt 1, completed on attempt 2.
  {
    const fixture = setupRecoveryFixture(
      { pollIntervalMs: 40, idleTimeoutMs: 280, completionGraceMs: 200, killGraceMs: 150, maxRetries: 1 },
      { mode: 'stale_then_complete', payload: VALID_EVIDENCE }
    );
    try {
      const res = await runRecoveryRunner([
        'dispatch',
        '--role', 'implement',
        '--agent', 'opencode',
        '--prompt', fixture.promptFile,
        '--cwd', fixture.cwd,
        '--root', fixture.root,
        '--state-dir', fixture.stateDir,
        '--evidence', fixture.evidenceFile,
        '--timeout', '5000',
        '--json'
      ], fixture);

      assert.equal(res.code, 0, `retry recovery should exit 0; stderr=${res.stderr}`);
      assert.ok(res.json && res.json.ok === true, 'retry recovery must return ok:true');
      assert.equal(res.json.status, 'completed');
      assert.equal(res.json.attempt, 2);
      assert.equal(res.json.maxRetries, 1);
      assert.equal(res.json.attempts.length, 2);
      assert.equal(res.json.attempts[0].attempt, 1);
      assert.equal(res.json.attempts[0].failureClass, 'stale_no_activity');
      assert.equal(res.json.attempts[0].recoveryAction, 'retry');
      assert.equal(res.json.attempts[1].attempt, 2);
      assert.equal(res.json.attempts[1].status, 'completed');
      assert.equal(res.json.attempts[1].ok, true);
      assert.ok(Date.parse(res.json.attempts[0].startedAt) <= Date.parse(res.json.attempts[1].startedAt), 'attempts must be monotonically ordered');
      assert.ok(res.json.partialProgress && Array.isArray(res.json.partialProgress.changedPaths), 'partialProgress.changedPaths must be emitted');

      const recordPath = path.join(fixture.stateDir, 'runner', `${res.json.dispatchId}.json`);
      const persisted = JSON.parse(fs.readFileSync(recordPath, 'utf8'));
      assert.equal(persisted.attempt, 2, 'persisted runner record must reflect final attempt');
      assert.equal(persisted.status, 'completed');
    } finally {
      fixture.cleanup();
    }
  }

  // 2) Bounded retries exhausted on unexpected_exit_transient.
  {
    const fixture = setupRecoveryFixture(
      { pollIntervalMs: 40, idleTimeoutMs: 2000, completionGraceMs: 200, killGraceMs: 150, maxRetries: 1 },
      { mode: 'always_exit_error', exitCode: 1, stderrText: 'HTTP 503 service unavailable' }
    );
    try {
      const res = await runRecoveryRunner([
        'dispatch',
        '--role', 'implement',
        '--agent', 'opencode',
        '--prompt', fixture.promptFile,
        '--cwd', fixture.cwd,
        '--root', fixture.root,
        '--state-dir', fixture.stateDir,
        '--timeout', '5000',
        '--json'
      ], fixture);

      assert.notEqual(res.code, 0);
      assert.equal(res.json.ok, false);
      assert.equal(res.json.status, 'failed');
      assert.equal(res.json.failureClass, 'unexpected_exit_transient');
      assert.equal(res.json.recoveryAction, 'stop');
      assert.equal(res.json.attempt, 2);
      assert.equal(res.json.maxRetries, 1);
      assert.equal(res.json.attempts.length, 2);
      assert.deepEqual(res.json.partialProgress, { changedPaths: [] });
      assert.equal(fixture.readAttempts().length, 2);
    } finally {
      fixture.cleanup();
    }
  }

  // 3) Bounded retries exhausted on wall_timeout_no_progress.
  {
    const fixture = setupRecoveryFixture(
      { pollIntervalMs: 40, idleTimeoutMs: 3000, completionGraceMs: 200, killGraceMs: 150, maxRetries: 1 },
      { mode: 'wall_timeout_no_progress', tickMs: 70 }
    );
    try {
      const res = await runRecoveryRunner([
        'dispatch',
        '--role', 'implement',
        '--agent', 'opencode',
        '--prompt', fixture.promptFile,
        '--cwd', fixture.cwd,
        '--root', fixture.root,
        '--state-dir', fixture.stateDir,
        '--timeout', '400',
        '--json'
      ], fixture);

      assert.notEqual(res.code, 0);
      assert.equal(res.json.ok, false);
      assert.equal(res.json.failureClass, 'wall_timeout_no_progress');
      assert.equal(res.json.recoveryAction, 'stop');
      assert.equal(res.json.attempt, 2);
      assert.equal(res.json.maxRetries, 1);
      assert.equal(res.json.attempts.length, 2);
      assert.equal(res.json.attempts[0].failureClass, 'wall_timeout_no_progress');
      assert.equal(res.json.attempts[0].recoveryAction, 'retry');
      assert.deepEqual(res.json.partialProgress, { changedPaths: [] });
    } finally {
      fixture.cleanup();
    }
  }

  // 4) CLI --max-retries 0 flag is honored (emitted by buildDispatchCommand).
  {
    const fixture = setupRecoveryFixture(
      { pollIntervalMs: 40, idleTimeoutMs: 2000, completionGraceMs: 200, killGraceMs: 150, maxRetries: 3 },
      { mode: 'always_exit_error', exitCode: 1, stderrText: 'transient network reset' }
    );
    try {
      const res = await runRecoveryRunner([
        'dispatch',
        '--role', 'implement',
        '--agent', 'opencode',
        '--prompt', fixture.promptFile,
        '--cwd', fixture.cwd,
        '--root', fixture.root,
        '--state-dir', fixture.stateDir,
        '--max-retries', '0',
        '--timeout', '5000',
        '--json'
      ], fixture);

      assert.notEqual(res.code, 0);
      assert.equal(res.json.maxRetries, 0, '--max-retries 0 CLI flag must override config maxRetries');
      assert.equal(res.json.attempts.length, 1, '--max-retries 0 must allow zero retries');
      assert.equal(fixture.readAttempts().length, 1);
    } finally {
      fixture.cleanup();
    }
  }
});

test('watchdog AC5: wall_timeout_partial_progress emits changedPaths and resolves to recontinue while retries remain, else stop', async () => {
  // Retries remain (maxRetries: 1) -> recoveryAction must be "recontinue" with changedPaths.
  {
    const fixture = setupRecoveryFixture(
      { pollIntervalMs: 40, idleTimeoutMs: 3000, completionGraceMs: 200, killGraceMs: 150, maxRetries: 1 },
      { mode: 'wall_timeout_partial_progress', partialFile: 'partial-work.txt', tickMs: 70 }
    );
    try {
      const res = await runRecoveryRunner([
        'dispatch',
        '--role', 'implement',
        '--agent', 'opencode',
        '--prompt', fixture.promptFile,
        '--cwd', fixture.cwd,
        '--root', fixture.root,
        '--state-dir', fixture.stateDir,
        '--timeout', '400',
        '--json'
      ], fixture);

      assert.notEqual(res.code, 0);
      assert.equal(res.json.ok, false);
      assert.equal(res.json.failureClass, 'wall_timeout_partial_progress');
      assert.equal(res.json.recoveryAction, 'recontinue', 'wall_timeout_partial_progress with retries remaining must emit recoveryAction "recontinue"');
      assert.equal(res.json.attempt, 1);
      assert.equal(res.json.maxRetries, 1);
      assert.ok(Array.isArray(res.json.partialProgress.changedPaths));
      assert.ok(
        res.json.partialProgress.changedPaths.includes('partial-work.txt'),
        `partialProgress.changedPaths must include partial-work.txt, got: ${JSON.stringify(res.json.partialProgress.changedPaths)}`
      );
    } finally {
      fixture.cleanup();
    }
  }

  // Retries exhausted (maxRetries: 0) -> must resolve to "stop" for BOTH mandatory and advisory roles.
  for (const role of ['implement', 'retro']) {
    const out = sdwRunner.classifyDispatchOutcome(
      { kind: 'wall_timeout_partial_progress', failureClass: 'wall_timeout_partial_progress' },
      { role, maxRetries: 0, attempt: 1, advisorySkipRoles: ['retro'] }
    );
    assert.equal(out.failureClass, 'wall_timeout_partial_progress');
    assert.equal(out.recoveryAction, 'stop', `wall_timeout_partial_progress exhausted on role "${role}" must stop, never skip`);
    assert.equal(out.ok, false);
  }
});

test('watchdog AC5/NS4: fatal_non_retryable (missing binary, missing prompt, auth/quota error) executes zero retries and stops', async () => {
  const cases = [
    {
      label: 'missing binary on PATH',
      behavior: { mode: 'always_exit_error', exitCode: 1, stderrText: 'should never run' },
      omitPath: true,
      missingPrompt: false
    },
    {
      label: 'missing prompt file',
      behavior: { mode: 'always_exit_error', exitCode: 1, stderrText: 'should never run' },
      omitPath: false,
      missingPrompt: true
    },
    {
      label: 'explicit auth error (401 Unauthorized)',
      behavior: { mode: 'always_exit_error', exitCode: 1, stderrText: 'Error: 401 Unauthorized: invalid API key' },
      omitPath: false,
      missingPrompt: false
    },
    {
      label: 'explicit quota error (insufficient_quota)',
      behavior: { mode: 'always_exit_error', exitCode: 1, stderrText: 'Error: insufficient_quota - quota exceeded for account' },
      omitPath: false,
      missingPrompt: false
    }
  ];

  for (const tc of cases) {
    const fixture = setupRecoveryFixture(
      { pollIntervalMs: 40, idleTimeoutMs: 2000, completionGraceMs: 200, killGraceMs: 150, maxRetries: 2 },
      tc.behavior
    );
    try {
      const promptPath = tc.missingPrompt ? path.join(fixture.metaDir, 'does-not-exist.prompt.md') : fixture.promptFile;
      const res = await runRecoveryRunner([
        'dispatch',
        '--role', 'implement',
        '--agent', 'opencode',
        '--prompt', promptPath,
        '--cwd', fixture.cwd,
        '--root', fixture.root,
        '--state-dir', fixture.stateDir,
        '--timeout', '5000',
        '--json'
      ], fixture, { omitPath: tc.omitPath });

      assert.notEqual(res.code, 0, `${tc.label}: must exit non-zero`);
      assert.ok(res.json, `${tc.label}: expected JSON output, got stdout=${res.stdout} stderr=${res.stderr}`);
      assert.equal(res.json.ok, false, `${tc.label}: must return ok:false`);
      assert.equal(res.json.status, 'failed', `${tc.label}: exact status`);
      assert.equal(res.json.failureClass, 'fatal_non_retryable', `${tc.label}: exact failureClass`);
      assert.equal(res.json.recoveryAction, 'stop', `${tc.label}: exact recoveryAction`);
      assert.equal(res.json.maxRetries, 2, `${tc.label}: reports configured maxRetries`);
      assert.equal(res.json.attempt, 1, `${tc.label}: must stop on attempt 1`);
      assert.equal(res.json.attempts.length, 1, `${tc.label}: NS4 requires zero retries (attempts.length <= 1)`);
      assert.ok(res.json.partialProgress && Array.isArray(res.json.partialProgress.changedPaths));
    } finally {
      fixture.cleanup();
    }
  }
});

test('watchdog AC6/NS3: exhausted retries skip advisorySkipRoles with skipped_stale and fail closed on all mandatory pipeline roles', async () => {
  const mandatoryRoles = ['implement', 'test', 'judge', 'reviewer', 'fixer', 'ship'];

  // Default advisorySkipRoles (omitted -> ["retro"]): retro skips with exit 0 on exhausted stale retries.
  {
    const fixture = setupRecoveryFixture(
      { pollIntervalMs: 40, idleTimeoutMs: 250, completionGraceMs: 200, killGraceMs: 150, maxRetries: 1 },
      { mode: 'ignore_sigterm_silent' }
    );
    try {
      const res = await runRecoveryRunner([
        'dispatch',
        '--role', 'retro',
        '--agent', 'opencode',
        '--prompt', fixture.promptFile,
        '--cwd', fixture.cwd,
        '--root', fixture.root,
        '--state-dir', fixture.stateDir,
        '--timeout', '5000',
        '--json'
      ], fixture);

      assert.equal(res.code, 0, `retro exhausted must exit 0; stderr=${res.stderr}`);
      assert.equal(res.json.ok, true);
      assert.equal(res.json.status, 'skipped_stale');
      assert.equal(res.json.failureClass, 'stale_no_activity');
      assert.equal(res.json.recoveryAction, 'skip');
      assert.equal(res.json.attempts.length, 2);
    } finally {
      fixture.cleanup();
    }
  }

  // All six mandatory pipeline roles fail closed with recoveryAction "stop" and non-zero exit.
  for (const role of mandatoryRoles) {
    const fixture = setupRecoveryFixture(
      { pollIntervalMs: 40, idleTimeoutMs: 2000, completionGraceMs: 200, killGraceMs: 150, maxRetries: 1 },
      { mode: 'always_exit_error', exitCode: 1, stderrText: 'transient 502 bad gateway' }
    );
    try {
      const res = await runRecoveryRunner([
        'dispatch',
        '--role', role,
        '--agent', 'opencode',
        '--prompt', fixture.promptFile,
        '--cwd', fixture.cwd,
        '--root', fixture.root,
        '--state-dir', fixture.stateDir,
        '--timeout', '5000',
        '--json'
      ], fixture);

      assert.notEqual(res.code, 0, `NS3: mandatory role "${role}" must exit non-zero`);
      assert.equal(res.json.ok, false, `NS3: mandatory role "${role}" must return ok:false`);
      assert.equal(res.json.status, 'failed', `NS3: mandatory role "${role}" exact status`);
      assert.equal(res.json.recoveryAction, 'stop', `NS3: mandatory role "${role}" must return recoveryAction "stop", never "skip"`);
      assert.equal(res.json.attempts.length, 2, `NS3: mandatory role "${role}" should exhaust bounded retries`);
    } finally {
      fixture.cleanup();
    }
  }

  // Custom advisorySkipRoles allows non-mandatory role (refine) to skip cleanly.
  {
    const fixture = setupRecoveryFixture(
      { pollIntervalMs: 40, idleTimeoutMs: 2000, completionGraceMs: 200, killGraceMs: 150, maxRetries: 1, advisorySkipRoles: ['retro', 'refine'] },
      { mode: 'always_exit_error', exitCode: 1, stderrText: 'transient error' }
    );
    try {
      const res = await runRecoveryRunner([
        'dispatch',
        '--role', 'refine',
        '--agent', 'opencode',
        '--prompt', fixture.promptFile,
        '--cwd', fixture.cwd,
        '--root', fixture.root,
        '--state-dir', fixture.stateDir,
        '--timeout', '5000',
        '--json'
      ], fixture);

      assert.equal(res.code, 0);
      assert.equal(res.json.ok, true);
      assert.equal(res.json.status, 'skipped_stale');
      assert.equal(res.json.recoveryAction, 'skip');
    } finally {
      fixture.cleanup();
    }
  }

  // NS3 defense-in-depth: mandatory roles must NEVER skip even if mistakenly listed in advisorySkipRoles.
  for (const role of mandatoryRoles) {
    const out = sdwRunner.classifyDispatchOutcome(
      { kind: 'stale_no_activity', failureClass: 'stale_no_activity' },
      { role, maxRetries: 1, attempt: 2, advisorySkipRoles: ['retro', ...mandatoryRoles] }
    );
    assert.equal(out.recoveryAction, 'stop', `NS3: mandatory role "${role}" must NEVER return "skip" even if listed in advisorySkipRoles`);
    assert.equal(out.ok, false, `NS3: mandatory role "${role}" must NEVER resolve ok:true`);
    assert.equal(out.status, 'failed', `NS3: mandatory role "${role}" must keep status "failed"`);
  }
});

test('watchdog AC5/AC6: failure-after-completion stays completed_recovered and legacy config without runner block uses defaults', async () => {
  // Failure-after-completion: child writes valid evidence, crashes with exit 1 on SIGTERM teardown -> must still harvest.
  {
    const fixture = setupRecoveryFixture(
      { pollIntervalMs: 40, idleTimeoutMs: 3000, completionGraceMs: 200, killGraceMs: 200, maxRetries: 1 },
      { mode: 'write_then_exit_error_on_sigterm', payload: VALID_EVIDENCE }
    );
    try {
      const res = await runRecoveryRunner([
        'dispatch',
        '--role', 'implement',
        '--agent', 'opencode',
        '--prompt', fixture.promptFile,
        '--cwd', fixture.cwd,
        '--root', fixture.root,
        '--state-dir', fixture.stateDir,
        '--evidence', fixture.evidenceFile,
        '--timeout', '5000',
        '--json'
      ], fixture);

      assert.equal(res.code, 0, `failure-after-completion must still harvest and exit 0; stderr=${res.stderr}`);
      assert.equal(res.json.ok, true);
      assert.equal(res.json.status, 'completed_recovered');
      assert.equal(res.json.failureClass, 'completed_unterminated');
      assert.equal(res.json.recoveryAction, 'harvest_and_continue');
      assert.equal(res.json.attempts.length, 1);
    } finally {
      fixture.cleanup();
    }
  }

  // Legacy config omitting `runner` block loads cleanly with built-in defaults (maxRetries: 1, advisorySkipRoles: ["retro"]).
  {
    const fixture = setupRecoveryFixture(
      undefined,
      { mode: 'always_exit_error', exitCode: 1, stderrText: 'transient error' }
    );
    try {
      const res = await runRecoveryRunner([
        'dispatch',
        '--role', 'retro',
        '--agent', 'opencode',
        '--prompt', fixture.promptFile,
        '--cwd', fixture.cwd,
        '--root', fixture.root,
        '--state-dir', fixture.stateDir,
        '--timeout', '5000',
        '--json'
      ], fixture);

      assert.equal(res.code, 0, `legacy config default retro must skip cleanly on exhausted retries; stderr=${res.stderr}`);
      assert.equal(res.json.ok, true);
      assert.equal(res.json.status, 'skipped_stale');
      assert.equal(res.json.recoveryAction, 'skip');
      assert.equal(res.json.maxRetries, 1);
      assert.equal(res.json.attempts.length, 2);
      assert.equal(res.json.liveness.pollIntervalMs, 5000);
      assert.equal(res.json.liveness.idleTimeoutMs, 300000);
      assert.equal(res.json.liveness.completionGraceMs, 15000);
      assert.equal(res.json.liveness.killGraceMs, 5000);
    } finally {
      fixture.cleanup();
    }
  }
});

// Helper: spawn a detached child (optionally with a sleeping grandchild) for orphan/reconcile tests.
function spawnDetachedSleeper({ withGrandchild = false, sleepMs = 30000 } = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-orphan-proc-'));
  const metaFile = path.join(tmpDir, 'proc.json');
  const script = [
    "const fs = require('fs');",
    "const { spawn } = require('child_process');",
    `const sleepMs = ${Number(sleepMs)};`,
    `const metaFile = ${JSON.stringify(metaFile)};`,
    'let grandchildPid = null;',
    withGrandchild
      ? "const gc = spawn(process.execPath, ['-e', `setTimeout(() => {}, ${sleepMs})`], { stdio: 'ignore' }); grandchildPid = gc.pid;"
      : '',
    'fs.writeFileSync(metaFile, JSON.stringify({ childPid: process.pid, grandchildPid }));',
    'setTimeout(() => process.exit(0), sleepMs);'
  ].join('\n');
  const child = spawn(process.execPath, ['-e', script], {
    detached: process.platform !== 'win32',
    stdio: 'ignore'
  });
  child.unref();
  return {
    childPid: child.pid,
    tmpDir,
    async waitReady(timeoutMs = 2000) {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        try {
          const data = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
          if (data && data.childPid && (!withGrandchild || data.grandchildPid)) return data;
        } catch (_) {}
        await new Promise((r) => setTimeout(r, 20));
      }
      throw new Error('detached sleeper did not report PID metadata in time');
    },
    cleanup(meta) {
      if (meta) {
        killQuiet(meta.grandchildPid);
        killQuiet(meta.childPid);
      }
      killQuiet(child.pid);
      try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_) {}
    }
  };
}

// Helper: obtain a PID guaranteed to be dead (ESRCH).
function getDeadPid() {
  const { spawnSync } = require('node:child_process');
  const res = spawnSync(process.execPath, ['-e', 'process.exit(0)'], { stdio: 'ignore' });
  return res.pid;
}

test('watchdog AC7/NS5: status and reconcile detect dead PIDs, reap expired live process groups, harvest valid artifacts, preserve active records, and run pre-dispatch sweep', async () => {
  const sdwRunner = require('../skills/sdw-run/scripts/sdw_runner.cjs');
  assert.equal(typeof sdwRunner.reconcileRunnerRecords, 'function', 'sdw_runner must export reconcileRunnerRecords');
  assert.equal(typeof sdwRunner.getRunnerStatus, 'function', 'sdw_runner must export getRunnerStatus');

  // 1. Legacy stateDir without runner/ subdirectory works cleanly with status and reconcile.
  {
    const fixture = setupRecoveryFixture(
      { pollIntervalMs: 40, idleTimeoutMs: 3000, completionGraceMs: 200, killGraceMs: 200, maxRetries: 0 },
      { mode: 'always_succeed' }
    );
    try {
      assert.equal(fs.existsSync(path.join(fixture.stateDir, 'runner')), false);
      const statusRes = await runRecoveryRunner([
        'status', '--root', fixture.root, '--state-dir', fixture.stateDir, '--json'
      ], fixture);
      assert.equal(statusRes.code, 0, `legacy status must exit 0; stderr=${statusRes.stderr}`);
      assert.ok(statusRes.json && statusRes.json.ok === true, `status --json must return ok:true; stdout=${statusRes.stdout}`);
      assert.deepEqual(statusRes.json.records, []);

      const recRes = await runRecoveryRunner([
        'reconcile', '--root', fixture.root, '--state-dir', fixture.stateDir, '--json'
      ], fixture);
      assert.equal(recRes.code, 0, `legacy reconcile must exit 0; stderr=${recRes.stderr}`);
      assert.ok(recRes.json && recRes.json.ok === true, `reconcile --json must return ok:true; stdout=${recRes.stdout}`);
      assert.deepEqual(recRes.json.reconciled, []);
    } finally {
      fixture.cleanup();
    }
  }

  // 2. Dead PIDs (with/without artifact), expired live process group, live non-expired record, and sorted order.
  {
    const fixture = setupRecoveryFixture(
      { pollIntervalMs: 40, idleTimeoutMs: 3000, completionGraceMs: 200, killGraceMs: 200, maxRetries: 0 },
      { mode: 'always_succeed' }
    );
    const runnerDir = path.join(fixture.stateDir, 'runner');
    fs.mkdirSync(runnerDir, { recursive: true });
    const expiredProc = spawnDetachedSleeper({ withGrandchild: true, sleepMs: 30000 });
    const activeProc = spawnDetachedSleeper({ withGrandchild: false, sleepMs: 30000 });
    let expiredMeta = null;
    let activeMeta = null;
    try {
      expiredMeta = await expiredProc.waitReady();
      activeMeta = await activeProc.waitReady();
      const deadPid = getDeadPid();
      const nowIso = new Date().toISOString();
      const pastIso = new Date(Date.now() - 10000).toISOString();
      const validArtifact = path.join(fixture.metaDir, 'orphan-valid.evidence.json');
      const invalidArtifact = path.join(fixture.metaDir, 'orphan-invalid.evidence.json');
      fs.writeFileSync(validArtifact, JSON.stringify(VALID_EVIDENCE, null, 2), 'utf8');
      fs.writeFileSync(invalidArtifact, '{not-json', 'utf8');

      const writeSeed = (name, rec) => {
        fs.writeFileSync(path.join(runnerDir, `${name}.json`), `${JSON.stringify(rec, null, 2)}\n`, 'utf8');
      };

      // Write out of order to verify sorted filename processing order.
      writeSeed('004-live-active', {
        dispatchId: '004-live-active',
        pid: activeMeta.childPid,
        pgid: activeMeta.childPid,
        role: 'implement',
        agent: 'opencode',
        startedAt: nowIso,
        lastHeartbeatAt: nowIso,
        timeoutMs: 60000,
        evidenceFile: null,
        attempt: 1,
        status: 'running'
      });
      writeSeed('003-expired-live', {
        dispatchId: '003-expired-live',
        pid: expiredMeta.childPid,
        pgid: expiredMeta.childPid,
        role: 'implement',
        agent: 'opencode',
        startedAt: pastIso,
        lastHeartbeatAt: pastIso,
        timeoutMs: 1000,
        evidenceFile: invalidArtifact,
        attempt: 1,
        status: 'running'
      });
      writeSeed('002-dead-with-artifact', {
        dispatchId: '002-dead-with-artifact',
        pid: deadPid,
        pgid: deadPid,
        role: 'implement',
        agent: 'opencode',
        startedAt: nowIso,
        lastHeartbeatAt: nowIso,
        timeoutMs: 60000,
        evidenceFile: validArtifact,
        attempt: 1,
        status: 'running'
      });
      writeSeed('001-dead-no-artifact', {
        dispatchId: '001-dead-no-artifact',
        pid: deadPid,
        pgid: deadPid,
        role: 'implement',
        agent: 'opencode',
        startedAt: nowIso,
        lastHeartbeatAt: nowIso,
        timeoutMs: 60000,
        evidenceFile: null,
        attempt: 1,
        status: 'running'
      });
      writeSeed('005-already-completed', {
        dispatchId: '005-already-completed',
        pid: deadPid,
        pgid: deadPid,
        role: 'implement',
        agent: 'opencode',
        startedAt: pastIso,
        endedAt: pastIso,
        lastHeartbeatAt: pastIso,
        timeoutMs: 60000,
        evidenceFile: null,
        attempt: 1,
        status: 'completed',
        failureClass: null,
        recoveryAction: null
      });

      const recRes = await runRecoveryRunner([
        'reconcile', '--root', fixture.root, '--state-dir', fixture.stateDir, '--json'
      ], fixture);

      assert.equal(recRes.code, 0, `reconcile must exit 0 without throwing ESRCH; stderr=${recRes.stderr}`);
      assert.equal(recRes.json.ok, true);
      const reconciledIds = (recRes.json.reconciled || []).map((r) => r.dispatchId);
      assert.deepEqual(
        reconciledIds,
        ['001-dead-no-artifact', '002-dead-with-artifact', '003-expired-live'],
        'reconcile must process stale/expired records in sorted filename order and skip active/terminal records'
      );

      // Verify on-disk record states.
      const readRec = (name) => JSON.parse(fs.readFileSync(path.join(runnerDir, `${name}.json`), 'utf8'));
      const r1 = readRec('001-dead-no-artifact');
      assert.equal(r1.status, 'reconciled_orphan');
      assert.equal(r1.failureClass, 'orphaned_stale_record');
      assert.equal(r1.recoveryAction, 'reconcile');

      const r2 = readRec('002-dead-with-artifact');
      assert.equal(r2.status, 'reconciled_orphan');
      assert.equal(r2.failureClass, 'orphaned_stale_record');
      assert.equal(r2.recoveryAction, 'harvest_and_continue');

      const r3 = readRec('003-expired-live');
      assert.equal(r3.status, 'reconciled_orphan');
      assert.equal(r3.failureClass, 'orphaned_stale_record');
      assert.equal(r3.recoveryAction, 'reconcile');
      assert.equal(await waitForExit(expiredMeta.childPid, 1500), true, 'expired live child must be reaped');
      assert.equal(await waitForExit(expiredMeta.grandchildPid, 1500), true, 'expired live grandchild must be reaped');

      // NS5: still-running non-expired dispatch MUST NEVER be killed or marked reconciled.
      const r4 = readRec('004-live-active');
      assert.equal(r4.status, 'running');
      assert.equal(isPidAlive(activeMeta.childPid), true, 'NS5: active non-expired dispatch must stay alive');

      // Already-terminal record stays untouched.
      const r5 = readRec('005-already-completed');
      assert.equal(r5.status, 'completed');
      assert.equal(r5.failureClass, null);

      // Status reports live active record cleanly and idempotent reconcile re-reconciles zero records.
      const statusRes = await runRecoveryRunner([
        'status', '--root', fixture.root, '--state-dir', fixture.stateDir, '--json'
      ], fixture);
      assert.equal(statusRes.code, 0, `status must exit 0; stderr=${statusRes.stderr}`);
      assert.equal(statusRes.json.ok, true);
      const statusActive = (statusRes.json.records || []).find((r) => r.dispatchId === '004-live-active');
      assert.ok(statusActive, 'status must include active record 004-live-active');
      assert.equal(statusActive.status, 'running');

      const secondRec = await runRecoveryRunner([
        'reconcile', '--root', fixture.root, '--state-dir', fixture.stateDir, '--json'
      ], fixture);
      assert.equal(secondRec.code, 0);
      assert.deepEqual(secondRec.json.reconciled, [], 'second reconcile must be a no-op');
      assert.equal(isPidAlive(activeMeta.childPid), true, 'NS5: active dispatch must survive repeated reconcile');
    } finally {
      expiredProc.cleanup(expiredMeta);
      activeProc.cleanup(activeMeta);
      fixture.cleanup();
    }
  }

  // 3. Pre-dispatch orphan sweep reconciles stale records automatically without blocking dispatch.
  {
    const fixture = setupRecoveryFixture(
      { pollIntervalMs: 40, idleTimeoutMs: 3000, completionGraceMs: 200, killGraceMs: 200, maxRetries: 0 },
      { mode: 'always_succeed' }
    );
    const runnerDir = path.join(fixture.stateDir, 'runner');
    fs.mkdirSync(runnerDir, { recursive: true });
    try {
      const deadPid = getDeadPid();
      const nowIso = new Date().toISOString();
      const validArtifact = path.join(fixture.metaDir, 'pre-sweep.evidence.json');
      fs.writeFileSync(validArtifact, JSON.stringify(VALID_EVIDENCE, null, 2), 'utf8');
      fs.writeFileSync(path.join(runnerDir, '000-pre-sweep-dead.json'), `${JSON.stringify({
        dispatchId: '000-pre-sweep-dead',
        pid: deadPid,
        pgid: deadPid,
        role: 'implement',
        agent: 'opencode',
        startedAt: nowIso,
        lastHeartbeatAt: nowIso,
        timeoutMs: 60000,
        evidenceFile: validArtifact,
        attempt: 1,
        status: 'running'
      }, null, 2)}\n`, 'utf8');

      const res = await runRecoveryRunner([
        'dispatch',
        '--role', 'implement',
        '--agent', 'opencode',
        '--prompt', fixture.promptFile,
        '--cwd', fixture.cwd,
        '--root', fixture.root,
        '--state-dir', fixture.stateDir,
        '--timeout', '5000',
        '--json'
      ], fixture);

      assert.equal(res.code, 0, `dispatch must succeed despite orphaned record; stderr=${res.stderr}`);
      assert.equal(res.json.ok, true);
      const swept = JSON.parse(fs.readFileSync(path.join(runnerDir, '000-pre-sweep-dead.json'), 'utf8'));
      assert.equal(swept.status, 'reconciled_orphan');
      assert.equal(swept.failureClass, 'orphaned_stale_record');
      assert.equal(swept.recoveryAction, 'harvest_and_continue');
    } finally {
      fixture.cleanup();
    }
  }
});

test('watchdog AC7: sdw-monitor surfaces live and stale runner records from stateDir/runner', () => {
  const sdwMonitor = require('../skills/sdw-monitor/scripts/sdw_monitor.cjs');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-monitor-runners-'));
  try {
    const stateDir = path.join(tmpDir, '.sdw', 'state');
    fs.mkdirSync(stateDir, { recursive: true });

    // Legacy stateDir without runner/ returns empty runners array and zero warnings.
    const legacySnap = sdwMonitor.collectSnapshot(tmpDir, { stateDir, skipGit: true, skipProcesses: true });
    assert.deepEqual(legacySnap.runners, [], 'missing runner/ dir must yield empty runners array');
    assert.equal(legacySnap.warnings.length, 0);

    const runnerDir = path.join(stateDir, 'runner');
    fs.mkdirSync(runnerDir, { recursive: true });
    const nowIso = new Date().toISOString();
    const pastIso = new Date(Date.now() - 15000).toISOString();
    const deadPid = getDeadPid();

    fs.writeFileSync(path.join(runnerDir, 'live-1.json'), `${JSON.stringify({
      dispatchId: 'live-1',
      pid: process.pid,
      pgid: process.pid,
      role: 'implement',
      agent: 'opencode',
      model: 'opencode-go/test',
      effort: 'high',
      startedAt: nowIso,
      lastHeartbeatAt: nowIso,
      timeoutMs: 60000,
      attempt: 1,
      status: 'running'
    }, null, 2)}\n`, 'utf8');

    fs.writeFileSync(path.join(runnerDir, 'stale-1.json'), `${JSON.stringify({
      dispatchId: 'stale-1',
      pid: deadPid,
      pgid: deadPid,
      role: 'judge',
      agent: 'antigravity',
      model: 'gemini-helium-high',
      effort: 'high',
      startedAt: pastIso,
      lastHeartbeatAt: pastIso,
      timeoutMs: 1000,
      attempt: 2,
      status: 'running'
    }, null, 2)}\n`, 'utf8');

    fs.writeFileSync(path.join(runnerDir, 'bad-json.json'), '{corrupt', 'utf8');

    const snap = sdwMonitor.collectSnapshot(tmpDir, { stateDir, skipGit: true, skipProcesses: true });
    assert.ok(Array.isArray(snap.runners), 'collectSnapshot must expose runners array');
    assert.equal(snap.runners.length, 2, 'must load valid runner JSON records and skip malformed with warning');
    const live = snap.runners.find((r) => r.dispatchId === 'live-1');
    const stale = snap.runners.find((r) => r.dispatchId === 'stale-1');
    assert.ok(live && stale, 'both live and stale runner records must be exposed');
    assert.equal(live.stale, false, 'live non-expired running record must have stale: false');
    assert.equal(stale.stale, true, 'dead/expired running record must have stale: true');
    assert.ok(snap.warnings.some((w) => w.file.includes('bad-json.json')), 'malformed runner record must emit warning');

    const table = sdwMonitor.formatTable(snap);
    assert.ok(/RUNNERS/i.test(table), `formatTable must render RUNNERS section; got:\n${table}`);
    assert.ok(table.includes('live-1') && table.includes('stale-1'), 'formatTable must list runner dispatchIds');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('watchdog AC8/NS6: enableMultiAgent true propagates watchdog flags and artifact paths across dispatchers while false stays inert and spawns nothing', () => {
  const implRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');
  const scoreEval = require('../skills/sdw-run/scripts/score_evaluator.cjs');
  const reviewRunner = require('../skills/sdw-run/scripts/review_runner.cjs');
  const sdwYolo = require('../skills/sdw-yolo/scripts/sdw_yolo.cjs');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-watchdog-prop-'));
  try {
    const stateDir = path.join(tmpDir, '.sdw', 'state');
    const specsDir = path.join(tmpDir, '.sdw', 'specs');
    fs.mkdirSync(stateDir, { recursive: true });
    fs.mkdirSync(specsDir, { recursive: true });
    const promptFile = path.join(stateDir, 'sample.prompt.md');
    const evidenceFile = path.join(stateDir, 'sample.evidence.json');
    fs.writeFileSync(promptFile, '# prompt\n', 'utf8');

    const customRunner = {
      pollIntervalMs: 1234,
      idleTimeoutMs: 23456,
      completionGraceMs: 3456,
      killGraceMs: 4567,
      maxRetries: 2,
      advisorySkipRoles: ['retro']
    };
    const multiConfig = {
      specsDir: '.sdw/specs',
      stateDir,
      enableMultiAgent: true,
      activeProfile: 'default',
      profiles: {
        default: {
          implement: { model: 'opencode-go/test', effort: 'high', agent: 'opencode' },
          test: { model: 'opencode-go/test', effort: 'high', agent: 'opencode' },
          judge: { model: 'opencode-go/test', effort: 'high', agent: 'opencode' },
          reviewer: { model: 'opencode-go/test', effort: 'high', agent: 'opencode' },
          fixer: { model: 'opencode-go/test', effort: 'high', agent: 'opencode' },
          ship: { model: 'opencode-go/test', effort: 'high', agent: 'opencode' },
          retro: { model: 'opencode-go/test', effort: 'low', agent: 'opencode' },
          refine: { model: 'opencode-go/test', effort: 'low', agent: 'opencode' }
        }
      },
      runner: customRunner
    };
    const disabledConfig = { ...multiConfig, enableMultiAgent: false };

    const assertWatchdogFlags = (cmd, label) => {
      assert.equal(typeof cmd, 'string', `${label}: command must be a string`);
      assert.ok(cmd.includes('--state-dir'), `${label}: missing --state-dir in ${cmd}`);
      assert.ok(/--(?:evidence|artifact)\s+"/.test(cmd), `${label}: missing --evidence/--artifact in ${cmd}`);
      assert.ok(cmd.includes('--poll-interval-ms 1234'), `${label}: missing --poll-interval-ms 1234 in ${cmd}`);
      assert.ok(cmd.includes('--idle-timeout-ms 23456'), `${label}: missing --idle-timeout-ms 23456 in ${cmd}`);
      assert.ok(cmd.includes('--completion-grace-ms 3456'), `${label}: missing --completion-grace-ms 3456 in ${cmd}`);
      assert.ok(cmd.includes('--kill-grace-ms 4567'), `${label}: missing --kill-grace-ms 4567 in ${cmd}`);
      assert.ok(cmd.includes('--max-retries 2'), `${label}: missing --max-retries 2 in ${cmd}`);
    };

    // 1. sdw_run.multiAgentDispatchForRole
    const multiRun = sdwRun.multiAgentDispatchForRole({
      config: multiConfig,
      targetRoot: tmpDir,
      role: 'implement',
      promptFile,
      evidenceFile,
      cwd: tmpDir,
      env: {}
    });
    assert.ok(multiRun && multiRun.command);
    assertWatchdogFlags(multiRun.command, 'sdw_run.multiAgentDispatchForRole');
    assert.equal(
      sdwRun.multiAgentDispatchForRole({ config: disabledConfig, targetRoot: tmpDir, role: 'implement', promptFile, evidenceFile, cwd: tmpDir, env: {} }),
      null,
      'NS6: enableMultiAgent: false must return null from multiAgentDispatchForRole'
    );

    // 2. implementation_runner.renderTaskPrompt
    const task = { id: 'task-1-impl', title: 'Impl', role: 'implementation', coveredAcs: ['AC1'], targetFiles: ['app.cjs'], dependencies: [] };
    const renderedMulti = implRunner.renderTaskPrompt({
      targetRoot: tmpDir,
      specSlug: 'demo-spec',
      specPath: '.sdw/specs/demo-spec.md',
      runId: 'run-1',
      stateDir,
      task,
      specAcs: [{ id: 'AC1', text: 'do work' }],
      config: multiConfig,
      env: {}
    });
    const renderedMultiText = fs.readFileSync(renderedMulti.promptFileAbs, 'utf8');
    assertWatchdogFlags(renderedMultiText, 'implementation_runner.renderTaskPrompt');

    const renderedDisabled = implRunner.renderTaskPrompt({
      targetRoot: tmpDir,
      specSlug: 'demo-spec',
      specPath: '.sdw/specs/demo-spec.md',
      runId: 'run-2',
      stateDir,
      task,
      specAcs: [{ id: 'AC1', text: 'do work' }],
      config: disabledConfig,
      env: {}
    });
    const renderedDisabledText = fs.readFileSync(renderedDisabled.promptFileAbs, 'utf8');
    assert.ok(!renderedDisabledText.includes('sdw_runner.cjs'), 'NS6: disabled renderTaskPrompt must not reference sdw_runner.cjs');
    assert.ok(!renderedDisabledText.includes('## Multi-Agent Dispatch'), 'NS6: disabled renderTaskPrompt must not emit Multi-Agent Dispatch');

    // 3. score_evaluator.buildJudgeEnvelope
    const judgeMulti = scoreEval.buildJudgeEnvelope({
      targetRoot: tmpDir,
      stateDir,
      slug: 'demo-spec',
      runId: 'run-1',
      config: multiConfig,
      skillsRoot: path.resolve(__dirname, '..', 'skills'),
      env: {}
    });
    assertWatchdogFlags(judgeMulti.runnerCommand, 'score_evaluator.buildJudgeEnvelope');

    const judgeDisabled = scoreEval.buildJudgeEnvelope({
      targetRoot: tmpDir,
      stateDir,
      slug: 'demo-spec',
      runId: 'run-2',
      config: disabledConfig,
      skillsRoot: path.resolve(__dirname, '..', 'skills'),
      env: {}
    });
    assert.equal(judgeDisabled.runnerCommand, undefined, 'NS6: disabled buildJudgeEnvelope must omit runnerCommand');
    assert.equal(judgeDisabled.multiAgent, undefined, 'NS6: disabled buildJudgeEnvelope must omit multiAgent');

    // 4. review_runner.buildReviewerRunnerCommand
    const revCmd = reviewRunner.buildReviewerRunnerCommand({
      config: multiConfig,
      projectRoot: tmpDir,
      promptFile,
      evidenceFile,
      cwd: tmpDir,
      env: {}
    });
    assertWatchdogFlags(revCmd, 'review_runner.buildReviewerRunnerCommand');
    assert.equal(
      reviewRunner.buildReviewerRunnerCommand({ config: disabledConfig, projectRoot: tmpDir, promptFile, evidenceFile, cwd: tmpDir, env: {} }),
      null,
      'NS6: disabled buildReviewerRunnerCommand must return null'
    );

    // 5. sdw_yolo.buildMultiAgentDisclosure
    const yoloDisclosure = sdwYolo.buildMultiAgentDisclosure({
      agent: 'opencode',
      model: 'opencode-go/test',
      effort: 'high',
      promptFile,
      cwd: tmpDir,
      stateDir,
      evidenceFile,
      runner: customRunner
    });
    assertWatchdogFlags(yoloDisclosure.runnerCommand, 'sdw_yolo.buildMultiAgentDisclosure');
    const yoloDisabledPlan = sdwYolo.buildPlan({ prompt: 'do work', multiAgent: null });
    assert.equal(yoloDisabledPlan.runnerCommand, undefined, 'NS6: disabled sdw_yolo plan must omit runnerCommand');
    assert.equal(yoloDisabledPlan.multiAgent, undefined, 'NS6: disabled sdw_yolo plan must omit multiAgent');

    // 6. Production task-next and resume paths (spec 00474 AC1/AC3):
    // pauseAtDispatch drives the Step 4 dispatch, cmdResume re-emits the
    // in-flight envelope, and abandon + cmdTaskNext drives task next again.
    // Each printed runner command must carry --evidence naming the task
    // evidence file; with enableMultiAgent: false none may be printed.
    const captureConsole = (fn) => {
      const lines = [];
      const orig = { log: console.log, warn: console.warn, error: console.error };
      const sink = (...args) => lines.push(args.map(String).join(' '));
      console.log = sink;
      console.warn = sink;
      console.error = sink;
      try {
        return { result: fn(), output: lines.join('\n') };
      } finally {
        console.log = orig.log;
        console.warn = orig.warn;
        console.error = orig.error;
      }
    };
    const runnerLine = (output, label) => {
      const line = output.split(/\r?\n/).find((l) => l.includes('Multi-agent dispatch:'));
      assert.ok(line, `${label}: output must print a Multi-agent dispatch line:\n${output}`);
      return line.slice(line.indexOf('Multi-agent dispatch:') + 'Multi-agent dispatch:'.length).trim();
    };

    const prodTaskRoot = setupRepo();
    try {
      fs.writeFileSync(path.join(prodTaskRoot, '.sdw', 'config.json'), JSON.stringify({
        specsDir: '{projectRoot}/.sdw/specs',
        stateDir: '{projectRoot}/.sdw/state',
        enableMultiAgent: true,
        runner: { ...customRunner },
        harness: { adapter: 'generic' },
        llmConfig: { implement: { model: 'opencode-go/test', effort: 'high', agent: 'generic' } }
      }, null, 2), 'utf8');
      const paused = captureConsole(() => pauseAtDispatch(prodTaskRoot));
      assert.equal(paused.result, 4, `production dispatch must pause at Step 4:\n${paused.output}`);
      const prodState = stateManager.findLatestRunState(prodTaskRoot);
      const activeId = prodState.steps[4].dispatch.activeTaskId;
      assert.ok(activeId, 'production dispatch must name an active task');
      const evidenceAbs = path.resolve(prodTaskRoot, prodState.steps[4].tasks[activeId].evidencePath);
      const pausedCmd = runnerLine(paused.output, 'production task dispatch');
      assertWatchdogFlags(pausedCmd, 'production task dispatch');
      assert.ok(pausedCmd.includes(`--evidence "${evidenceAbs}"`), `production task dispatch must name the task evidence file: ${pausedCmd}`);

      const resumed = captureConsole(() => sdwRun.cmdResume({ root: prodTaskRoot, runId: prodState.runId, skipReview: true, skipPr: true }));
      assert.equal(resumed.result, 4, `production resume must pause with the task in flight:\n${resumed.output}`);
      const resumedCmd = runnerLine(resumed.output, 'production resume re-emit');
      assertWatchdogFlags(resumedCmd, 'production resume re-emit');
      assert.ok(resumedCmd.includes(`--evidence "${evidenceAbs}"`), `production resume re-emit must name the task evidence file: ${resumedCmd}`);

      const abandoned = captureConsole(() => sdwRun.cmdTaskAbandon({ root: prodTaskRoot, runId: prodState.runId, taskId: activeId, reason: '00474 production-path test' }));
      assert.equal(abandoned.result, 0, `production abandon must succeed:\n${abandoned.output}`);
      const nexted = captureConsole(() => sdwRun.cmdTaskNext({ root: prodTaskRoot, runId: prodState.runId }));
      assert.equal(nexted.result, 0, `production task next must dispatch:\n${nexted.output}`);
      const afterNext = stateManager.loadRunState(prodTaskRoot, prodState.runId);
      const nextEvidenceAbs = path.resolve(prodTaskRoot, afterNext.steps[4].tasks[activeId].evidencePath);
      const nextedCmd = runnerLine(nexted.output, 'production task next');
      assertWatchdogFlags(nextedCmd, 'production task next');
      assert.ok(nextedCmd.includes(`--evidence "${nextEvidenceAbs}"`), `production task next must name the task evidence file: ${nextedCmd}`);
    } finally {
      fs.rmSync(prodTaskRoot, { recursive: true, force: true });
    }

    const disabledTaskRoot = setupRepo();
    try {
      fs.writeFileSync(path.join(disabledTaskRoot, '.sdw', 'config.json'), JSON.stringify({
        specsDir: '{projectRoot}/.sdw/specs',
        stateDir: '{projectRoot}/.sdw/state',
        enableMultiAgent: false,
        runner: { ...customRunner },
        harness: { adapter: 'generic' },
        llmConfig: { implement: { model: 'opencode-go/test', effort: 'high', agent: 'generic' } }
      }, null, 2), 'utf8');
      const pausedDisabled = captureConsole(() => pauseAtDispatch(disabledTaskRoot));
      assert.equal(pausedDisabled.result, 4, `disabled production dispatch must pause at Step 4:\n${pausedDisabled.output}`);
      assert.ok(!pausedDisabled.output.includes('Multi-agent dispatch:'), 'NS2/AC3: disabled production dispatch must print no runner command');
      const disabledState = stateManager.findLatestRunState(disabledTaskRoot);
      const resumedDisabled = captureConsole(() => sdwRun.cmdResume({ root: disabledTaskRoot, runId: disabledState.runId, skipReview: true, skipPr: true }));
      assert.equal(resumedDisabled.result, 4, `disabled production resume must pause with the task in flight:\n${resumedDisabled.output}`);
      assert.ok(!resumedDisabled.output.includes('Multi-agent dispatch:'), 'NS2/AC3: disabled resume must print no runner command');
      assert.equal(fs.existsSync(path.join(disabledTaskRoot, '.sdw', 'state', 'runner')), false, 'NS2/AC3: disabled production dispatch must create no stateDir/runner/');
    } finally {
      fs.rmSync(disabledTaskRoot, { recursive: true, force: true });
    }

    // 7. Production reviewer path (spec 00474 AC1): a command-mode run
    // pauses at Step 7 with a fresh reviewer envelope whose runnerCommand
    // must carry --evidence naming the reviewer report file its
    // submitCommand already names.
    const reviewerRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-474-reviewer-'));
    try {
      fs.mkdirSync(path.join(reviewerRoot, '.sdw', 'specs'), { recursive: true });
      fs.writeFileSync(path.join(reviewerRoot, '.sdw', 'specs', 'dispatch-demo.md'), [
        '---',
        'slug: dispatch-demo',
        '---',
        '# Dispatch Demo',
        '',
        '## Implementation Plan',
        '',
        '## Acceptance Criteria',
        '- AC1: The system shall record a run state file.',
        '- AC2: The system shall resume from that file.',
        ''
      ].join('\n'), 'utf8');
      execSync('git init -q', { cwd: reviewerRoot, stdio: 'ignore' });
      require('child_process').execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: reviewerRoot, stdio: 'ignore' });
      require('child_process').execFileSync('git', ['config', 'user.name', 'SDW Test'], { cwd: reviewerRoot, stdio: 'ignore' });
      fs.writeFileSync(path.join(reviewerRoot, 'app.cjs'), '// baseline\n');
      execSync('git add .sdw app.cjs', { cwd: reviewerRoot, stdio: 'ignore' });
      execSync('git commit -qm "baseline"', { cwd: reviewerRoot, stdio: 'ignore' });
      fs.writeFileSync(path.join(reviewerRoot, '.sdw', 'config.json'), JSON.stringify({
        specsDir: '{projectRoot}/.sdw/specs',
        stateDir: '{projectRoot}/.sdw/state',
        enableMultiAgent: true,
        runner: { ...customRunner },
        harness: { adapter: 'generic' },
        llmConfig: {
          implement: { model: 'opencode-go/test', effort: 'high', agent: 'generic' },
          judge: { model: 'opencode-go/test', effort: 'high', agent: 'generic' },
          reviewer: { model: 'opencode-go/test', effort: 'high', agent: 'generic' }
        }
      }, null, 2), 'utf8');
      const implScript = [
        "const fs = require('fs');",
        "fs.appendFileSync('app.cjs', '// implemented\\n');",
        'fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({',
        "  taskId: process.env.SDW_TASK_ID, status: 'success',",
        "  acIds: ['AC1', 'AC2'], filesChanged: ['app.cjs'], tests: [], summary: 'implemented app.cjs'",
        '}));'
      ].join(' ');
      const reviewRun = captureConsole(() => sdwRun.cmdRun({
        root: reviewerRoot,
        specPath: '.sdw/specs/dispatch-demo.md',
        skipReview: false,
        skipPr: true,
        implementation: { mode: 'command', segregateTests: false, command: `node -e "${implScript.replace(/"/g, '\\"')}"` }
      }));
      assert.equal(reviewRun.result, 5, `production run must pause awaiting review:\n${reviewRun.output}`);
      const revState = stateManager.findLatestRunState(reviewerRoot);
      const revEnvelope = revState.steps[7].output && revState.steps[7].output.envelope;
      assert.ok(revEnvelope, 'production reviewer envelope must be persisted in run state');
      assertWatchdogFlags(revEnvelope.runnerCommand, 'production reviewer envelope');
      const reportAbs = path.resolve(reviewerRoot, revEnvelope.reportFile);
      assert.ok(revEnvelope.runnerCommand.includes(`--evidence "${reportAbs}"`), `production reviewer runnerCommand must name the report file: ${revEnvelope.runnerCommand}`);
      assert.ok(revEnvelope.submitCommand.includes(revEnvelope.reportFile), 'production reviewer submitCommand must name the same report file');
    } finally {
      fs.rmSync(reviewerRoot, { recursive: true, force: true });
    }

    // 8. Production fixer path (spec 00474 AC1): a blocking review submit
    // dispatches the fixer; the persisted fixer envelope runnerCommand
    // must carry --evidence naming the fix evidence file its
    // finishCommand already names.
    const fixerRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-474-fixer-'));
    try {
      fs.mkdirSync(path.join(fixerRoot, '.sdw', 'state'), { recursive: true });
      fs.mkdirSync(path.join(fixerRoot, '.sdw', 'specs'), { recursive: true });
      fs.writeFileSync(path.join(fixerRoot, '.sdw', 'specs', 'fixer-spec.md'), '# Fixer Demo\n\n## Acceptance Criteria\n- AC1: fixture\n', 'utf8');
      fs.writeFileSync(path.join(fixerRoot, '.sdw', 'config.json'), JSON.stringify({
        specsDir: '{projectRoot}/.sdw/specs',
        stateDir: '{projectRoot}/.sdw/state',
        enableMultiAgent: true,
        runner: { ...customRunner },
        harness: { adapter: 'generic' },
        llmConfig: { fixer: { model: 'opencode-go/test', effort: 'high', agent: 'generic' } }
      }, null, 2), 'utf8');
      fs.writeFileSync(path.join(fixerRoot, 'app.cjs'), '// baseline\n');
      const fixerRunId = 'run-474-fixer';
      const fixerStatePath = path.join(fixerRoot, '.sdw', 'state', `${fixerRunId}.state.json`);
      fs.writeFileSync(fixerStatePath, JSON.stringify({
        runId: fixerRunId,
        specSlug: 'fixer-spec',
        specPath: '.sdw/specs/fixer-spec.md',
        status: 'paused',
        steps: {
          7: {
            name: 'code_review',
            status: 'awaiting_review',
            output: {
              codeReview: { mode: 'subagent', round: 1, maxIterations: 5, status: 'awaiting_review', rounds: [] }
            }
          }
        }
      }, null, 2), 'utf8');
      const fixerReportPath = path.join(fixerRoot, 'report.json');
      fs.writeFileSync(fixerReportPath, JSON.stringify({
        passed: false,
        blockingCount: 1,
        findings: [{
          id: 'CR-001',
          defectClass: 'bug',
          file: 'app.cjs',
          line: 1,
          evidence: 'broken behaviour',
          otherLocations: [],
          severity: 'critical'
        }]
      }, null, 2), 'utf8');
      const submitted = captureConsole(() => sdwRun.cmdReviewSubmit({ root: fixerRoot, runId: fixerRunId, reportPath: fixerReportPath }));
      assert.equal(submitted.result, 0, `blocking review submit must dispatch the fixer:\n${submitted.output}`);
      const fixerState = JSON.parse(fs.readFileSync(fixerStatePath, 'utf8'));
      const fixerEnvelope = fixerState.steps[7].output && fixerState.steps[7].output.fixerEnvelope;
      assert.ok(fixerEnvelope, 'production fixer envelope must be persisted in run state');
      assertWatchdogFlags(fixerEnvelope.runnerCommand, 'production fixer envelope');
      const fixEvidenceAbs = path.resolve(fixerRoot, fixerEnvelope.evidenceFile);
      assert.ok(fixerEnvelope.runnerCommand.includes(`--evidence "${fixEvidenceAbs}"`), `production fixer runnerCommand must name the fix evidence file: ${fixerEnvelope.runnerCommand}`);
      assert.ok(fixerEnvelope.finishCommand.includes(fixerEnvelope.evidenceFile), 'production fixer finishCommand must name the same evidence file');
    } finally {
      fs.rmSync(fixerRoot, { recursive: true, force: true });
    }

    // NS6: None of the disabled paths created stateDir/runner/.
    assert.equal(fs.existsSync(path.join(stateDir, 'runner')), false, 'NS6: enableMultiAgent: false must never create stateDir/runner/');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00475 AC1-AC3: sdw_yolo plan CLI discloses state-dir, evidence, and watchdog flags, defaults otherwise, and rejects invalid values', async (t) => {
  const { spawnSync } = require('node:child_process');
  const yoloScript = path.resolve(__dirname, '..', 'skills', 'sdw-yolo', 'scripts', 'sdw_yolo.cjs');
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const runPlan = (args) => spawnSync(process.execPath, [yoloScript, 'plan', 'do work', ...args], { encoding: 'utf8', env });

  // AC1/NS1: supplied state-dir, evidence, and watchdog values appear verbatim.
  const stateDir = '/tmp/sdw-475-state';
  const evidenceFile = '/tmp/sdw-475-state/task.evidence.json';
  const custom = runPlan([
    '--json', '--multi-agent', '--agent', 'opencode', '--model', 'opencode-go/test', '--effort', 'high',
    '--state-dir', stateDir, '--evidence', evidenceFile,
    '--poll-interval-ms', '1234', '--idle-timeout-ms', '23456', '--completion-grace-ms', '3456',
    '--kill-grace-ms', '4567', '--max-retries', '2'
  ]);
  assert.equal(custom.status, 0, `AC1: plan must exit 0: ${custom.stderr}`);
  const customPlan = JSON.parse(custom.stdout);
  assert.ok(customPlan.runnerCommand.includes(`--state-dir "${stateDir}"`), `AC1/NS1: missing --state-dir in ${customPlan.runnerCommand}`);
  assert.ok(customPlan.runnerCommand.includes(`--evidence "${evidenceFile}"`), `AC1/NS1: missing --evidence in ${customPlan.runnerCommand}`);
  assert.ok(customPlan.runnerCommand.includes('--poll-interval-ms 1234'), `AC1: missing poll interval in ${customPlan.runnerCommand}`);
  assert.ok(customPlan.runnerCommand.includes('--idle-timeout-ms 23456'), `AC1: missing idle timeout in ${customPlan.runnerCommand}`);
  assert.ok(customPlan.runnerCommand.includes('--completion-grace-ms 3456'), `AC1: missing completion grace in ${customPlan.runnerCommand}`);
  assert.ok(customPlan.runnerCommand.includes('--kill-grace-ms 4567'), `AC1: missing kill grace in ${customPlan.runnerCommand}`);
  assert.ok(customPlan.runnerCommand.includes('--max-retries 2'), `AC1: missing max retries in ${customPlan.runnerCommand}`);

  // AC1 (= forms): equals-separated values disclose the same flags.
  const equals = runPlan([
    '--json', '--multi-agent', '--agent=opencode', `--state-dir=${stateDir}`, `--evidence=${evidenceFile}`,
    '--poll-interval-ms=1234', '--max-retries=2'
  ]);
  assert.equal(equals.status, 0, `AC1 (= forms): plan must exit 0: ${equals.stderr}`);
  const equalsPlan = JSON.parse(equals.stdout);
  assert.ok(equalsPlan.runnerCommand.includes(`--state-dir "${stateDir}"`), `AC1 (= forms): missing --state-dir in ${equalsPlan.runnerCommand}`);
  assert.ok(equalsPlan.runnerCommand.includes(`--evidence "${evidenceFile}"`), `AC1 (= forms): missing --evidence in ${equalsPlan.runnerCommand}`);
  assert.ok(equalsPlan.runnerCommand.includes('--poll-interval-ms 1234'), `AC1 (= forms): missing poll interval in ${equalsPlan.runnerCommand}`);
  assert.ok(equalsPlan.runnerCommand.includes('--max-retries 2'), `AC1 (= forms): missing max retries in ${equalsPlan.runnerCommand}`);

  // AC2: no state-dir/evidence/runner flags keeps built-in defaults and omits both paths.
  const defaults = runPlan(['--json', '--multi-agent', '--agent', 'opencode', '--model', 'opencode-go/test', '--effort', 'high']);
  assert.equal(defaults.status, 0, `AC2: plan must exit 0: ${defaults.stderr}`);
  const defaultsPlan = JSON.parse(defaults.stdout);
  assert.ok(!defaultsPlan.runnerCommand.includes('--state-dir'), `AC2: must omit --state-dir: ${defaultsPlan.runnerCommand}`);
  assert.ok(!defaultsPlan.runnerCommand.includes('--evidence'), `AC2: must omit --evidence: ${defaultsPlan.runnerCommand}`);
  assert.ok(defaultsPlan.runnerCommand.includes('--poll-interval-ms 5000'), `AC2: default poll interval missing: ${defaultsPlan.runnerCommand}`);
  assert.ok(defaultsPlan.runnerCommand.includes('--idle-timeout-ms 300000'), `AC2: default idle timeout missing: ${defaultsPlan.runnerCommand}`);
  assert.ok(defaultsPlan.runnerCommand.includes('--completion-grace-ms 15000'), `AC2: default completion grace missing: ${defaultsPlan.runnerCommand}`);
  assert.ok(defaultsPlan.runnerCommand.includes('--kill-grace-ms 5000'), `AC2: default kill grace missing: ${defaultsPlan.runnerCommand}`);
  assert.ok(defaultsPlan.runnerCommand.includes('--max-retries 1'), `AC2: default max retries missing: ${defaultsPlan.runnerCommand}`);

  // AC3/NS2: unknown flag and non-positive/non-integer watchdog values exit 1 with no runner command disclosed.
  const invalidCases = [
    ['--json', '--multi-agent', '--agent', 'opencode', '--bogus', 'x'],
    ['--json', '--multi-agent', '--agent', 'opencode', '--max-retries', '-1'],
    ['--json', '--multi-agent', '--agent', 'opencode', '--poll-interval-ms', '0'],
    ['--json', '--multi-agent', '--agent', 'opencode', '--idle-timeout-ms', '1.5'],
    ['--json', '--multi-agent', '--agent', 'opencode', '--kill-grace-ms=abc']
  ];
  for (const args of invalidCases) {
    const run = runPlan(args);
    assert.equal(run.status, 1, `AC3/NS2: ${args.join(' ')} must exit 1 (stdout: ${run.stdout}, stderr: ${run.stderr})`);
    assert.ok(!run.stdout.includes('runnerCommand'), `AC3/NS2: no runner command may be disclosed for ${args.join(' ')}: ${run.stdout}`);
    assert.ok(run.stderr.trim().length > 0, `AC3/NS2: a clear error is required for ${args.join(' ')}`);
  }

  const sdwRunner581 = require('../skills/sdw-run/scripts/sdw_runner.cjs');
  const judgeVerdict581 = { score: 9, verdicts: [{ id: 'AC1', verdict: 'verified', evidence: 'skills/sdw-run/scripts/sdw_runner.cjs:1 recovered' }] };
  const reviewerReport581 = { passed: true, blockingCount: 0, findings: [], summary: 'ok {braces} and "quotes"' };
  const tmp581 = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-581-'));

  await t.test('00581 AC1-AC2: judge fenced JSON recovery writes schema-valid verdict to missing --evidence', () => {
    const root581 = tmp581();
    try {
      const evidence581 = path.join(root581, 'nested', 'verdict.json');
      const stdout581 = 'judge prose\n```json\n' + JSON.stringify(judgeVerdict581, null, 2) + '\n```\nDone.';
      assert.deepEqual(sdwRunner581.extractJsonObjectFromStdout(stdout581), judgeVerdict581, 'AC1: fenced json block is extracted first');
      const rec = sdwRunner581.recoverMissingEvidenceFromStdout({ role: 'judge', evidenceFile: evidence581, stdout: stdout581 });
      assert.equal(rec.recovered, true, `AC2: recovery must succeed: ${JSON.stringify(rec)}`);
      assert.deepEqual(JSON.parse(fs.readFileSync(evidence581, 'utf8')), judgeVerdict581, 'AC2: parent dir created and verdict written atomically');
      const wsEvidence = path.join(root581, 'ws.json');
      fs.writeFileSync(wsEvidence, ' \n\t', 'utf8');
      const recWs = sdwRunner581.recoverMissingEvidenceFromStdout({ role: 'judge', evidenceFile: wsEvidence, stdout: stdout581 });
      assert.equal(recWs.recovered, true, 'AC1: whitespace-empty evidence file also recovers');
      assert.deepEqual(JSON.parse(fs.readFileSync(wsEvidence, 'utf8')), judgeVerdict581);
      assert.deepEqual(
        sdwRunner581.extractJsonObjectFromStdout('```\n' + JSON.stringify(reviewerReport581) + '\n```'),
        reviewerReport581, 'AC1: unlabeled fenced block is extracted');
      assert.equal(sdwRunner581.extractJsonObjectFromStdout('```json\n{broken\n``` plain {also broken'), null, 'AC1: malformed input returns null without throwing');
    } finally {
      fs.rmSync(root581, { recursive: true, force: true });
    }
  });

  await t.test('00581 AC1-AC2: reviewer raw and balanced JSON recovery from prose stdout', () => {
    const root581 = tmp581();
    try {
      const evidence581 = path.join(root581, 'report.json');
      const stdout581 = 'prefix {not json} then ' + JSON.stringify(reviewerReport581) + ' trailing';
      assert.deepEqual(sdwRunner581.extractJsonObjectFromStdout(stdout581), reviewerReport581, 'AC1: balanced object scan skips non-JSON braces and honors strings');
      const rec = sdwRunner581.recoverMissingEvidenceFromStdout({ role: 'code_reviewer', evidenceFile: evidence581, stdout: stdout581 });
      assert.equal(rec.recovered, true, `AC2: normalized reviewer role must recover: ${JSON.stringify(rec)}`);
      assert.deepEqual(JSON.parse(fs.readFileSync(evidence581, 'utf8')), reviewerReport581, 'AC2: report written with no wrapper envelope');
      const rawEvidence = path.join(root581, 'raw.json');
      const recRaw = sdwRunner581.recoverMissingEvidenceFromStdout({ role: 'reviewer', evidenceFile: rawEvidence, stdout: JSON.stringify(reviewerReport581) });
      assert.equal(recRaw.recovered, true, 'AC1-AC2: raw JSON stdout recovers for reviewer');
      assert.deepEqual(JSON.parse(fs.readFileSync(rawEvidence, 'utf8')), reviewerReport581);

      const multiEvidence = path.join(root581, 'multi.json');
      const multiStdout = '```json\n{"example":true}\n```\nwrapper ' + JSON.stringify({ wrapper: reviewerReport581 });
      const recMulti = sdwRunner581.recoverMissingEvidenceFromStdout({ role: 'reviewer', evidenceFile: multiEvidence, stdout: multiStdout });
      assert.equal(recMulti.recovered, true, 'PR #587: recovery skips invalid earlier candidates and accepts valid nested payload');
      assert.deepEqual(JSON.parse(fs.readFileSync(multiEvidence, 'utf8')), reviewerReport581);
    } finally {
      fs.rmSync(root581, { recursive: true, force: true });
    }
  });

  await t.test('00581 AC3: existing non-empty --evidence is never overwritten from stdout', () => {
    const root581 = tmp581();
    try {
      const evidence581 = path.join(root581, 'verdict.json');
      const sentinel = '{"sentinel":"keep-me"}\n';
      fs.writeFileSync(evidence581, sentinel, 'utf8');
      const rec = sdwRunner581.recoverMissingEvidenceFromStdout({
        role: 'judge', evidenceFile: evidence581, stdout: JSON.stringify(judgeVerdict581)
      });
      assert.equal(rec.recovered, false, 'AC3: recovery must not run over a populated file');
      assert.match(rec.reason, /already exists.*non-empty/i, `AC3: reason must explain precedence: ${rec.reason}`);
      assert.equal(fs.readFileSync(evidence581, 'utf8'), sentinel, 'AC3: existing bytes remain unchanged');
    } finally {
      fs.rmSync(root581, { recursive: true, force: true });
    }
  });

  await t.test('00581 AC4: schema validation rejection writes no file and reports a validation diagnostic', () => {
    const root581 = tmp581();
    try {
      const revEvidence = path.join(root581, 'report.json');
      const revRec = sdwRunner581.recoverMissingEvidenceFromStdout({
        role: 'reviewer', evidenceFile: revEvidence, stdout: JSON.stringify({ passed: true })
      });
      assert.equal(revRec.recovered, false, 'AC4/NS2: reviewer JSON missing required fields must be rejected');
      assert.match(revRec.reason, /validation failed/i, `AC4: diagnostic must name validation failure: ${revRec.reason}`);
      assert.equal(fs.existsSync(revEvidence), false, 'AC4: no file is written on validation failure');
      const judgeEvidence = path.join(root581, 'verdict.json');
      const judgeRec = sdwRunner581.recoverMissingEvidenceFromStdout({
        role: 'judge', evidenceFile: judgeEvidence,
        stdout: JSON.stringify({ score: 99, verdicts: [{ id: 'AC1', verdict: 'maybe', evidence: '' }] })
      });
      assert.equal(judgeRec.recovered, false, 'AC4: judge JSON failing validateVerdict must be rejected');
      assert.match(judgeRec.reason, /validation failed/i, `AC4: diagnostic must name validation failure: ${judgeRec.reason}`);
      assert.match(judgeRec.reason, /score/i, 'AC4: diagnostic must carry validator errors');
      assert.equal(fs.existsSync(judgeEvidence), false, 'AC4: no file is written on judge validation failure');
    } finally {
      fs.rmSync(root581, { recursive: true, force: true });
    }
  });

  await t.test('00581 AC4: stdout with no parseable JSON writes no file and reports an extraction diagnostic', () => {
    const root581 = tmp581();
    try {
      for (const [role581, name581] of [['judge', 'verdict.json'], ['reviewer', 'report.json']]) {
        const evidence581 = path.join(root581, name581);
        const rec = sdwRunner581.recoverMissingEvidenceFromStdout({
          role: role581, evidenceFile: evidence581, stdout: 'plain prose with {unclosed braces and no JSON object'
        });
        assert.equal(rec.recovered, false, `AC4/NS1: ${role581} prose stdout must not recover`);
        assert.match(rec.reason, /extraction failed.*no parseable JSON object/i, `AC4: diagnostic must name extraction failure: ${rec.reason}`);
        assert.equal(fs.existsSync(evidence581), false, 'AC4: no file is written when extraction fails');
      }
      assert.equal(sdwRunner581.extractJsonObjectFromStdout(''), null, 'AC4: empty stdout extracts null');
      assert.equal(sdwRunner581.extractJsonObjectFromStdout('no braces here'), null, 'AC4: braceless stdout extracts null');
    } finally {
      fs.rmSync(root581, { recursive: true, force: true });
    }
  });

  await t.test('00581 AC5: no recovery for non-judge/reviewer roles or failed dispatches (helpers, spawnSync, watchdog)', async () => {
    const root581 = tmp581();
    try {
      const implEvidence = path.join(root581, 'impl.json');
      const implRec = sdwRunner581.recoverMissingEvidenceFromStdout({
        role: 'implement', evidenceFile: implEvidence, stdout: JSON.stringify(reviewerReport581)
      });
      assert.equal(implRec.recovered, false, 'AC5/NS4: implement role must not recover');
      assert.match(implRec.reason, /not judge or reviewer/i, `AC5: reason must name the role gate: ${implRec.reason}`);
      assert.equal(fs.existsSync(implEvidence), false, 'AC5: no file for implement dispatch');
      const failedEvidence = path.join(root581, 'failed.json');
      const failedRec = sdwRunner581.recoverMissingEvidenceFromStdout({
        role: 'judge', evidenceFile: failedEvidence, stdout: JSON.stringify(judgeVerdict581), exitCode: 1
      });
      assert.equal(failedRec.recovered, false, 'AC5/NS5: exitCode 1 must not recover');
      assert.match(failedRec.reason, /did not succeed/i, `AC5: reason must name the failed dispatch: ${failedRec.reason}`);
      assert.equal(fs.existsSync(failedEvidence), false, 'AC5: no file after a failed dispatch');
      const notOkRec = sdwRunner581.recoverMissingEvidenceFromStdout({
        role: 'reviewer', evidenceFile: path.join(root581, 'not-ok.json'), stdout: JSON.stringify(reviewerReport581), ok: false
      });
      assert.equal(notOkRec.recovered, false, 'AC5: ok:false must not recover');

      // dispatchEnvelope wiring: fake opencode binary on PATH plus injected spawn paths.
      const binDir581 = path.join(root581, 'bin');
      fs.mkdirSync(binDir581, { recursive: true });
      const binName581 = process.platform === 'win32' ? 'opencode.cmd' : 'opencode';
      fs.writeFileSync(path.join(binDir581, binName581),
        process.platform === 'win32' ? '@echo off\r\nexit /b 0\r\n' : '#!/bin/sh\nexit 0\n', { mode: 0o755 });
      const prompt581 = path.join(root581, 'prompt.md');
      fs.writeFileSync(prompt581, '# prompt\n', 'utf8');
      const stateDir581 = path.join(root581, '.sdw', 'state');
      fs.mkdirSync(stateDir581, { recursive: true });
      const env581 = { PATH: `${binDir581}${path.delimiter}${process.env.PATH || '/usr/bin:/bin'}`, HOME: root581 };
      const runSync581 = (role581, evidence581, status581, stdout581) => sdwRunner581.dispatchEnvelope({
        root: root581, cwd: root581, role: role581, agent: 'opencode', model: 'opencode-go/test',
        promptFile: prompt581, evidenceFile: evidence581, stateDir: stateDir581, env: env581,
        spawnSync: () => ({ status: status581, stdout: stdout581, stderr: '' })
      });

      const okEvidence = path.join(root581, 'state', 'ok-verdict.json');
      const okRes = runSync581('judge', okEvidence, 0, '```json\n' + JSON.stringify(judgeVerdict581) + '\n```');
      assert.equal(okRes.ok, true, `AC1-AC2 wiring: judge dispatch must succeed: ${okRes.error || ''}`);
      assert.equal(okRes.evidenceRecovery && okRes.evidenceRecovery.recovered, true, 'AC1-AC2 wiring: envelope reports recovery');
      assert.deepEqual(JSON.parse(fs.readFileSync(okEvidence, 'utf8')), judgeVerdict581, 'AC2 wiring: recovered file on disk');

      const proseEvidence = path.join(root581, 'state', 'prose-verdict.json');
      const proseRes = runSync581('judge', proseEvidence, 0, 'plain prose without JSON');
      assert.equal(proseRes.ok, true, 'AC4 wiring: dispatch itself succeeded');
      assert.equal(fs.existsSync(proseEvidence), false, 'AC4 wiring: no file faked from prose stdout');
      assert.match(String(proseRes.warning || proseRes.evidenceRecoveryWarning || proseRes.evidenceRecovery.reason || proseRes.stderr),
        /extraction failed.*no parseable JSON object/i, 'AC4 wiring: envelope carries a clear extraction diagnostic');

      const exitEvidence = path.join(root581, 'state', 'exit-verdict.json');
      const exitRes = runSync581('judge', exitEvidence, 1, JSON.stringify(judgeVerdict581));
      assert.equal(exitRes.ok, false, 'AC5 wiring: exit 1 dispatch fails');
      assert.equal(fs.existsSync(exitEvidence), false, 'AC5/NS5 wiring: no recovery after exit 1');

      const implDispatchEvidence = path.join(root581, 'state', 'impl-evidence.json');
      const implRes = runSync581('implement', implDispatchEvidence, 0, JSON.stringify(reviewerReport581));
      assert.equal(implRes.ok, true, 'AC5 wiring: implement dispatch succeeds on its own path');
      assert.equal(fs.existsSync(implDispatchEvidence), false, 'AC5/NS4 wiring: no recovery for implement dispatch');

      // Watchdog path (runWatchdogDispatch): fake async child emitting stdout then closing.
      const { EventEmitter } = require('events');
      const fakeChild581 = (code581, out581) => {
        const child581 = new EventEmitter();
        child581.pid = 424242;
        child581.stdout = new EventEmitter();
        child581.stderr = new EventEmitter();
        child581.kill = () => {};
        setImmediate(() => {
          if (out581) child581.stdout.emit('data', Buffer.from(out581, 'utf8'));
          child581.emit('close', code581, null);
        });
        return child581;
      };
      const runWatch581 = (role581, evidence581, code581, stdout581) => sdwRunner581.dispatchEnvelope({
        root: root581, cwd: root581, role: role581, agent: 'opencode', model: 'opencode-go/test',
        promptFile: prompt581, evidenceFile: evidence581, stateDir: stateDir581, env: env581,
        timeoutMs: 5000, pollIntervalMs: 20, idleTimeoutMs: 60000, maxRetries: 0,
        spawn: () => fakeChild581(code581, stdout581)
      });
      const wdEvidence = path.join(root581, 'state', 'wd-report.json');
      const wdRes = await runWatch581('reviewer', wdEvidence, 0, 'prose ' + JSON.stringify(reviewerReport581) + ' tail');
      assert.equal(wdRes.ok, true, `AC1-AC2 watchdog: reviewer dispatch must succeed: ${wdRes.error || ''}`);
      assert.equal(wdRes.evidenceRecovery && wdRes.evidenceRecovery.recovered, true, 'AC1-AC2 watchdog: recovery reported');
      assert.deepEqual(JSON.parse(fs.readFileSync(wdEvidence, 'utf8')), reviewerReport581, 'AC2 watchdog: recovered file on disk');
      const wdFailEvidence = path.join(root581, 'state', 'wd-failed.json');
      const wdFailRes = await runWatch581('judge', wdFailEvidence, 1, JSON.stringify(judgeVerdict581));
      assert.equal(wdFailRes.ok, false, 'AC5 watchdog: exit 1 dispatch fails');
      assert.equal(fs.existsSync(wdFailEvidence), false, 'AC5/NS5 watchdog: no recovery after exit 1');
    } finally {
      fs.rmSync(root581, { recursive: true, force: true });
    }
  });

await t.test('00515 AC1-AC4 / NS1-NS3 / INV1-INV2: dispatchChannel routing across envelopes, prompts, and fail-closed host mismatch', async (t) => {
  const implRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');
  const scoreEval = require('../skills/sdw-run/scripts/score_evaluator.cjs');
  const reviewRunner = require('../skills/sdw-run/scripts/review_runner.cjs');
  const sdwRunner = require('../skills/sdw-run/scripts/sdw_runner.cjs');
  const llmConfig = require('../skills/sdw-config/scripts/llm_config.cjs');

  const makeTempEnv = (extra = {}) => ({
    PATH: process.env.PATH,
    HOME: extra.HOME || os.tmpdir(),
    ...extra
  });

  const makeWorkspace = (config) => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00515-dispatch-'));
    const sdwDir = path.join(tmpDir, '.sdw');
    const stateDir = path.join(sdwDir, 'state');
    const specsDir = path.join(sdwDir, 'specs');
    fs.mkdirSync(stateDir, { recursive: true });
    fs.mkdirSync(specsDir, { recursive: true });
    const specPath = path.join(specsDir, '00515-demo.md');
    fs.writeFileSync(specPath, '# Demo\n', 'utf8');
    const fullConfig = { specsDir: '.sdw/specs', stateDir, ...config };
    fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify(fullConfig, null, 2), 'utf8');
    return { tmpDir, stateDir, specPath, config: fullConfig };
  };

  await t.test('AC1 / INV2: host-subagent matching host omits sdw_runner.cjs across envelopes and prompts', () => {
    const ws = makeWorkspace({
      enableMultiAgent: true,
      harness: { adapter: 'auto' },
      worktrees: { enabled: false },
      llmConfig: {
        implement: { model: 'opencode-go/beam-contributor', effort: 'high' },
        judge: { model: 'opencode-go/beam-contributor', effort: 'high' },
        reviewer: { model: 'opencode-go/beam-contributor', effort: 'high' }
      }
    });
    try {
      const env = makeTempEnv({ HOME: ws.tmpDir, OPENCODE_SESSION_ID: 'ses-oc' });
      const promptFile = path.join(ws.stateDir, 'sample.prompt.md');
      const evidenceFile = path.join(ws.stateDir, 'sample.evidence.json');
      fs.writeFileSync(promptFile, '# prompt\n', 'utf8');

      const multi = sdwRun.multiAgentDispatchForRole({
        config: ws.config,
        targetRoot: ws.tmpDir,
        role: 'implement',
        promptFile,
        evidenceFile,
        cwd: ws.tmpDir,
        env
      });
      assert.ok(multi, 'multiAgentDispatchForRole must return descriptor when enableMultiAgent is true');
      assert.equal(multi.dispatchChannel, 'host-subagent', 'AC1: matching host role must be host-subagent');
      assert.equal(multi.agent, 'opencode');
      assert.equal(multi.model, 'opencode-go/beam-contributor');
      assert.equal(multi.effort, 'high');
      assert.ok(!multi.command, `AC1: host-subagent must omit runner command, got: ${multi.command}`);

      const task = { id: 'task-1-impl', title: 'Impl', role: 'implementation', coveredAcs: ['AC1'], targetFiles: ['app.cjs'], dependencies: [] };
      const rendered = implRunner.renderTaskPrompt({
        targetRoot: ws.tmpDir,
        specSlug: '00515-demo',
        specPath: '.sdw/specs/00515-demo.md',
        runId: 'run-ac1',
        stateDir: ws.stateDir,
        task,
        specAcs: [{ id: 'AC1', text: 'host-subagent routing' }],
        config: ws.config,
        env
      });
      const promptText = fs.readFileSync(rendered.promptFileAbs, 'utf8');
      assert.ok(!promptText.includes('sdw_runner.cjs dispatch'),
        `AC1: host-subagent prompt must omit sdw_runner.cjs dispatch command:\n${promptText}`);
      assert.ok(/host-subagent/.test(promptText),
        `AC1: host-subagent prompt must identify host-subagent channel:\n${promptText}`);

      const judgeEnv = scoreEval.buildJudgeEnvelope({
        targetRoot: ws.tmpDir,
        stateDir: ws.stateDir,
        slug: '00515-demo',
        runId: 'run-ac1',
        config: ws.config,
        skillsRoot: path.resolve(__dirname, '..', 'skills'),
        env
      });
      assert.equal(judgeEnv.dispatchChannel, 'host-subagent', 'AC1: judge envelope must mark host-subagent');
      assert.ok(!judgeEnv.runnerCommand, `AC1: judge envelope must omit runnerCommand: ${judgeEnv.runnerCommand}`);

      const revCmd = reviewRunner.buildReviewerRunnerCommand({
        config: ws.config,
        projectRoot: ws.tmpDir,
        promptFile,
        evidenceFile,
        cwd: ws.tmpDir,
        env
      });
      assert.equal(revCmd, null, `AC1: host-subagent reviewer must omit sdw_runner.cjs command, got: ${revCmd}`);

      const state = {
        runId: 'run-ac1-next',
        specSlug: '00515-demo',
        specPath: ws.specPath,
        steps: { 4: { status: 'pending', tasks: {} } }
      };
      const dispatched = sdwRun.dispatchNextTask({
        targetRoot: ws.tmpDir,
        state,
        dagPlan: { tasks: [task] },
        specAcs: [{ id: 'AC1', text: 'host-subagent routing' }],
        specSlug: '00515-demo',
        specPath: ws.specPath,
        config: ws.config,
        options: { env }
      });
      assert.ok(dispatched.ok, `dispatchNextTask failed: ${dispatched.reason}`);
      assert.equal(dispatched.envelope.dispatchChannel, 'host-subagent',
        `AC1: task envelope must mark host-subagent: ${JSON.stringify(dispatched.envelope.dispatchChannel)}`);
      assert.ok(!dispatched.envelope.runnerCommand,
        `AC1: task envelope must omit runnerCommand: ${dispatched.envelope.runnerCommand}`);
      assert.ok(!dispatched.envelope.subagentBrief.includes('sdw_runner.cjs'),
        `AC1: host-subagent brief must omit sdw_runner.cjs: ${dispatched.envelope.subagentBrief}`);
      const runnerDir = path.join(ws.stateDir, 'runner');
      if (fs.existsSync(runnerDir)) {
        for (const f of fs.readdirSync(runnerDir).filter((n) => n.endsWith('.json'))) {
          const rec = JSON.parse(fs.readFileSync(path.join(runnerDir, f), 'utf8'));
          assert.equal(rec.pid, undefined, `INV2: host-subagent dispatch must not spawn a CLI PID: ${JSON.stringify(rec)}`);
        }
      }
    } finally {
      fs.rmSync(ws.tmpDir, { recursive: true, force: true });
    }
  });

  await t.test('AC2 / NS1: opencode host with explicit antigravity agent routes cli-runner and emits sdw_runner.cjs command for agy', () => {
    const ws = makeWorkspace({
      enableMultiAgent: true,
      harness: { adapter: 'auto' },
      worktrees: { enabled: false },
      llmConfig: {
        implement: { agent: 'antigravity', model: 'gemini-helium-medium', effort: 'medium' },
        judge: { agent: 'antigravity', model: 'gemini-helium-medium', effort: 'medium' },
        reviewer: { agent: 'antigravity', model: 'gemini-helium-medium', effort: 'medium' }
      }
    });
    try {
      const env = makeTempEnv({ HOME: ws.tmpDir, OPENCODE_SESSION_ID: 'ses-oc' });
      const promptFile = path.join(ws.stateDir, 'ns1.prompt.md');
      const evidenceFile = path.join(ws.stateDir, 'ns1.evidence.json');
      fs.writeFileSync(promptFile, '# prompt\n', 'utf8');

      assert.equal(sdwRunner.agentBinaryFor('antigravity'), 'agy', 'NS1: antigravity CLI binary must be agy');
      const assertAgyRunnerCmd = (cmd, label) => {
        assert.equal(typeof cmd, 'string', `${label}: expected command string`);
        assert.ok(cmd.includes('sdw_runner.cjs') && cmd.includes('dispatch'), `${label}: missing sdw_runner.cjs dispatch in ${cmd}`);
        assert.ok(/--agent\s+"?(?:antigravity|agy)"?/.test(cmd), `${label}: must name antigravity/agy in ${cmd}`);
        assert.ok(cmd.includes('gemini-helium-medium'), `${label}: must carry model gemini-helium-medium in ${cmd}`);
      };

      const multi = sdwRun.multiAgentDispatchForRole({
        config: ws.config,
        targetRoot: ws.tmpDir,
        role: 'implement',
        promptFile,
        evidenceFile,
        cwd: ws.tmpDir,
        env
      });
      assert.equal(multi.dispatchChannel, 'cli-runner', 'NS1: external agent must be cli-runner');
      assert.equal(multi.agent, 'antigravity');
      assertAgyRunnerCmd(multi.command, 'multiAgentDispatchForRole');

      const task = { id: 'task-1-impl', title: 'Impl', role: 'implementation', coveredAcs: ['AC2'], targetFiles: ['app.cjs'], dependencies: [] };
      const rendered = implRunner.renderTaskPrompt({
        targetRoot: ws.tmpDir,
        specSlug: '00515-demo',
        specPath: '.sdw/specs/00515-demo.md',
        runId: 'run-ns1',
        stateDir: ws.stateDir,
        task,
        specAcs: [{ id: 'AC2', text: 'cli-runner routing' }],
        config: ws.config,
        env
      });
      const promptText = fs.readFileSync(rendered.promptFileAbs, 'utf8');
      assertAgyRunnerCmd(promptText, 'renderTaskPrompt');

      const judgeEnv = scoreEval.buildJudgeEnvelope({
        targetRoot: ws.tmpDir,
        stateDir: ws.stateDir,
        slug: '00515-demo',
        runId: 'run-ns1',
        config: ws.config,
        skillsRoot: path.resolve(__dirname, '..', 'skills'),
        env
      });
      assert.equal(judgeEnv.dispatchChannel, 'cli-runner', 'NS1: judge envelope must mark cli-runner');
      assertAgyRunnerCmd(judgeEnv.runnerCommand, 'buildJudgeEnvelope');

      const revCmd = reviewRunner.buildReviewerRunnerCommand({
        config: ws.config,
        projectRoot: ws.tmpDir,
        promptFile,
        evidenceFile,
        cwd: ws.tmpDir,
        env
      });
      assertAgyRunnerCmd(revCmd, 'buildReviewerRunnerCommand');

      const state = {
        runId: 'run-ns1-next',
        specSlug: '00515-demo',
        specPath: ws.specPath,
        steps: { 4: { status: 'pending', tasks: {} } }
      };
      const dispatched = sdwRun.dispatchNextTask({
        targetRoot: ws.tmpDir,
        state,
        dagPlan: { tasks: [task] },
        specAcs: [{ id: 'AC2', text: 'cli-runner routing' }],
        specSlug: '00515-demo',
        specPath: ws.specPath,
        config: ws.config,
        options: { env }
      });
      assert.ok(dispatched.ok, `dispatchNextTask failed: ${dispatched.reason}`);
      assert.equal(dispatched.envelope.dispatchChannel, 'cli-runner', 'NS1: task envelope must mark cli-runner');
      assertAgyRunnerCmd(dispatched.envelope.runnerCommand, 'dispatchNextTask');
    } finally {
      fs.rmSync(ws.tmpDir, { recursive: true, force: true });
    }
  });

  await t.test('AC3 / NS3: ambient-only OPENCODE_CONFIG falls back to generic and cli-runner in dispatch', () => {
    const ws = makeWorkspace({
      enableMultiAgent: true,
      harness: { adapter: 'auto' },
      llmConfig: { implement: { model: 'opencode-go/beam-contributor', effort: 'high' } }
    });
    try {
      const env = makeTempEnv({ HOME: ws.tmpDir, OPENCODE_CONFIG: '/tmp/opencode.json' });
      const promptFile = path.join(ws.stateDir, 'ns3.prompt.md');
      fs.writeFileSync(promptFile, '# prompt\n', 'utf8');
      const multi = sdwRun.multiAgentDispatchForRole({
        config: ws.config,
        targetRoot: ws.tmpDir,
        role: 'implement',
        promptFile,
        cwd: ws.tmpDir,
        env
      });
      assert.equal(multi.agent, 'generic', 'NS3: ambient OPENCODE_CONFIG must resolve generic');
      assert.equal(multi.dispatchChannel, 'cli-runner', 'NS3: generic host must route cli-runner');
    } finally {
      fs.rmSync(ws.tmpDir, { recursive: true, force: true });
    }
  });

  await t.test('AC4 / NS2: incompatible host and model fails closed before prompt writes', () => {
    const ws = makeWorkspace({
      enableMultiAgent: true,
      harness: { adapter: 'auto' },
      worktrees: { enabled: false },
      llmConfig: {
        implement: { model: 'gemini-helium-medium', effort: 'medium' },
        judge: { model: 'gemini-helium-medium', effort: 'medium' }
      }
    });
    try {
      const env = makeTempEnv({ HOME: ws.tmpDir, OPENCODE_SESSION_ID: 'ses-oc' });
      const task = { id: 'task-1-impl', title: 'Impl', role: 'implementation', coveredAcs: ['AC4'], targetFiles: ['app.cjs'], dependencies: [] };

      // 1. dispatchNextTask must refuse and leave zero prompt files.
      const runDir = path.join(ws.stateDir, '00515-demo', 'run-ns2-next');
      const state = {
        runId: 'run-ns2-next',
        specSlug: '00515-demo',
        specPath: ws.specPath,
        steps: { 4: { status: 'pending', tasks: {} } }
      };
      const dispatched = sdwRun.dispatchNextTask({
        targetRoot: ws.tmpDir,
        state,
        dagPlan: { tasks: [task] },
        specAcs: [{ id: 'AC4', text: 'fail closed' }],
        specSlug: '00515-demo',
        specPath: ws.specPath,
        config: ws.config,
        options: { env }
      });
      assert.equal(dispatched.ok, false, 'NS2: dispatchNextTask must fail closed');
      assert.ok(dispatched.reason.includes('implement'), dispatched.reason);
      assert.ok(dispatched.reason.includes('opencode'), dispatched.reason);
      assert.ok(dispatched.reason.includes('gemini-helium-medium'), dispatched.reason);
      assert.equal(fs.existsSync(runDir), false, 'NS2: no run/prompt directory may be written on mismatch');

      // 2. renderTaskPrompt must throw and write no prompt file.
      const renderRunDir = path.join(ws.stateDir, '00515-demo', 'run-ns2-render');
      assert.throws(() => implRunner.renderTaskPrompt({
        targetRoot: ws.tmpDir,
        specSlug: '00515-demo',
        specPath: '.sdw/specs/00515-demo.md',
        runId: 'run-ns2-render',
        stateDir: ws.stateDir,
        task,
        specAcs: [{ id: 'AC4', text: 'fail closed' }],
        config: ws.config,
        env
      }), (err) => {
        const msg = String((err && err.message) || err);
        return msg.includes('implement') && msg.includes('opencode') && msg.includes('gemini-helium-medium');
      }, 'NS2: renderTaskPrompt must fail closed naming role, agent/host, and model');
      assert.equal(fs.existsSync(renderRunDir), false, 'NS2: renderTaskPrompt must not write prompt file before failing closed');

      // 3. buildJudgeEnvelope must throw and write no judge prompt file.
      const judgeRunDir = path.join(ws.stateDir, '00515-demo', 'run-ns2-judge');
      assert.throws(() => scoreEval.buildJudgeEnvelope({
        targetRoot: ws.tmpDir,
        stateDir: ws.stateDir,
        slug: '00515-demo',
        runId: 'run-ns2-judge',
        config: ws.config,
        skillsRoot: path.resolve(__dirname, '..', 'skills'),
        env
      }), (err) => {
        const msg = String((err && err.message) || err);
        return msg.includes('judge') && msg.includes('opencode') && msg.includes('gemini-helium-medium');
      }, 'NS2: buildJudgeEnvelope must fail closed naming role, agent/host, and model');
      assert.equal(fs.existsSync(judgeRunDir), false, 'NS2: buildJudgeEnvelope must not write prompt file before failing closed');
    } finally {
      fs.rmSync(ws.tmpDir, { recursive: true, force: true });
    }
  });

  await t.test('INV1: llm_config.cjs is the sole producer of dispatchChannel', () => {
    assert.equal(typeof llmConfig.resolveDispatchChannel, 'function',
      'INV1: llm_config.cjs must define resolveDispatchChannel');
    const skillFiles = [
      'skills/sdw-run/scripts/sdw_run.cjs',
      'skills/sdw-run/scripts/implementation_runner.cjs',
      'skills/sdw-run/scripts/score_evaluator.cjs',
      'skills/sdw-run/scripts/review_runner.cjs',
      'skills/sdw-run/scripts/sdw_runner.cjs',
      'skills/sdw-monitor/scripts/sdw_monitor.cjs'
    ];
    for (const rel of skillFiles) {
      const src = fs.readFileSync(path.resolve(__dirname, '..', rel), 'utf8');
      assert.ok(!/function\s+resolveDispatchChannel\b/.test(src),
        `INV1: ${rel} must not re-implement resolveDispatchChannel outside llm_config.cjs`);
    }
  });

  await t.test('AC5: sdw_runner preflight skips CLI probes for host-subagent roles and probes only cli-runner roles', () => {
    const ws = makeWorkspace({
      enableMultiAgent: true,
      harness: { adapter: 'auto' },
      llmConfig: {
        implement: { model: 'opencode-go/beam-contributor', effort: 'high' },
        judge: { agent: 'antigravity', model: 'gemini-helium-medium', effort: 'medium' }
      }
    });
    const fakeBin = path.join(ws.tmpDir, 'fake-bin');
    const emptyBin = path.join(ws.tmpDir, 'empty-bin');
    fs.mkdirSync(fakeBin, { recursive: true });
    fs.mkdirSync(emptyBin, { recursive: true });
    const agyName = process.platform === 'win32' ? 'agy.cmd' : 'agy';
    const agyBin = path.join(fakeBin, agyName);
    fs.writeFileSync(agyBin, process.platform === 'win32' ? '@echo off\r\necho 1.0.0\r\n' : '#!/bin/sh\necho 1.0.0\n', { mode: 0o755 });

    try {
      const probed = [];
      const env = makeTempEnv({ HOME: ws.tmpDir, PATH: fakeBin, OPENCODE_SESSION_ID: 'ses-oc' });
      const res = sdwRunner.runPreflight({
        root: ws.tmpDir,
        config: ws.config,
        env,
        roles: ['implement', 'judge'],
        probe: (binPath) => {
          probed.push(path.basename(binPath));
          return true;
        }
      });
      assert.equal(res.ok, true, `AC5: preflight must pass without opencode binary on PATH; failures=${JSON.stringify(res.failures)}`);
      assert.deepEqual(probed, [agyName], 'AC5: preflight must probe only cli-runner binaries (agy), never host-subagent (opencode)');
      const implCheck = res.checked.find((c) => c.role === 'implement');
      const judgeCheck = res.checked.find((c) => c.role === 'judge');
      assert.ok(implCheck && implCheck.ok === true && implCheck.skipped === true,
        `AC5: host-subagent role must be marked skipped ok; got=${JSON.stringify(implCheck)}`);
      assert.equal(implCheck.dispatchChannel, 'host-subagent');
      assert.ok(judgeCheck && judgeCheck.ok === true && judgeCheck.binary === 'agy' && !judgeCheck.skipped,
        `AC5: cli-runner role must be probed and pass; got=${JSON.stringify(judgeCheck)}`);
      assert.equal(judgeCheck.dispatchChannel, 'cli-runner');

      // Missing external cli-runner binary must still fail preflight while host-subagent stays skipped.
      const probedEmpty = [];
      const missingRes = sdwRunner.runPreflight({
        root: ws.tmpDir,
        config: ws.config,
        env: makeTempEnv({ HOME: ws.tmpDir, PATH: emptyBin, OPENCODE_SESSION_ID: 'ses-oc' }),
        roles: ['implement', 'judge'],
        probe: (binPath) => {
          probedEmpty.push(path.basename(binPath));
          return true;
        }
      });
      assert.equal(missingRes.ok, false, 'AC5: missing cli-runner binary must fail preflight');
      assert.deepEqual(probedEmpty, []);
      assert.equal(missingRes.failures.length, 1, 'AC5: only the missing cli-runner role may fail preflight');
      assert.equal(missingRes.failures[0].role, 'judge');
      assert.equal(missingRes.failures[0].agent, 'antigravity');
      assert.equal(missingRes.failures[0].binary, 'agy');
    } finally {
      fs.rmSync(ws.tmpDir, { recursive: true, force: true });
    }
  });

  await t.test('00549 AC1/NS3: runPreflight probes a shared binaryPath once and applies the cached result to every role', () => {
    const ws = makeWorkspace({
      enableMultiAgent: true,
      harness: { adapter: 'auto' },
      llmConfig: {
        implement: { agent: 'antigravity', model: 'gemini-helium-medium', effort: 'medium' },
        test: { agent: 'antigravity', model: 'gemini-helium-medium', effort: 'medium' }
      }
    });
    const fakeBin = path.join(ws.tmpDir, 'fake-bin');
    fs.mkdirSync(fakeBin, { recursive: true });
    const agyName = process.platform === 'win32' ? 'agy.cmd' : 'agy';
    fs.writeFileSync(path.join(fakeBin, agyName), process.platform === 'win32' ? '@echo off\r\necho 1.0.0\r\n' : '#!/bin/sh\necho 1.0.0\n', { mode: 0o755 });
    try {
      const env = makeTempEnv({ HOME: ws.tmpDir, PATH: fakeBin, OPENCODE_SESSION_ID: 'ses-oc' });
      let calls = 0;
      const okRes = sdwRunner.runPreflight({
        root: ws.tmpDir, config: ws.config, env, roles: ['implement', 'test'],
        probe: () => { calls += 1; return true; }
      });
      assert.equal(calls, 1, 'AC1: two roles sharing one binaryPath must trigger exactly one probe');
      assert.equal(okRes.ok, true, `AC1: shared-binary preflight must pass; failures=${JSON.stringify(okRes.failures)}`);
      assert.equal(okRes.checked.length, 2, 'AC1: both roles must be checked');
      assert.ok(okRes.checked.every((c) => c.ok === true), `AC1: both roles must pass; checked=${JSON.stringify(okRes.checked)}`);
      assert.equal(okRes.checked[0].binaryPath, okRes.checked[1].binaryPath, 'AC1: both roles must resolve to the same binaryPath');

      calls = 0;
      const failRes = sdwRunner.runPreflight({
        root: ws.tmpDir, config: ws.config, env, roles: ['implement', 'test'],
        probe: () => { calls += 1; return { ok: false, errorCode: 'ENOENT' }; }
      });
      assert.equal(calls, 1, 'AC1/NS3: a cached failure must be reused without re-probing the shared binaryPath');
      assert.equal(failRes.ok, false, 'NS3: shared-binary failure must fail preflight');
      assert.equal(failRes.failures.length, 2, 'NS3: every role sharing the binary must fail consistently in one runPreflight call');
      assert.ok(failRes.failures.every((f) => f.reason.includes('ENOENT')),
        `AC3: every failure reason must include ENOENT; failures=${JSON.stringify(failRes.failures)}`);
      assert.ok(failRes.checked.every((c) => c.ok === false), `NS3: no role may pass against a failed shared binary; checked=${JSON.stringify(failRes.checked)}`);
    } finally {
      fs.rmSync(ws.tmpDir, { recursive: true, force: true });
    }
  });

  await t.test('00549 AC2/NS1: probeRunnable retries a transient ETIMEDOUT once and persistent ETIMEDOUT fails closed with the code', () => {
    assert.equal(sdwRunner.PREFLIGHT_PROBE_TIMEOUT_MS, 15000, 'AC2: default pre-flight probe timeout must be 15000ms');

    let calls = 0;
    const transient = sdwRunner.probeRunnable(path.join(os.tmpdir(), 'fake-agy'), {}, {
      probe: () => { calls += 1; return calls === 1 ? { ok: false, errorCode: 'ETIMEDOUT' } : true; }
    });
    assert.equal(calls, 2, 'AC2: a transient ETIMEDOUT must be probed exactly twice (attempt plus one retry)');
    assert.equal(transient.ok, true, `AC2: transient ETIMEDOUT must succeed on retry; got=${JSON.stringify(transient)}`);

    calls = 0;
    const persistent = sdwRunner.probeRunnable(path.join(os.tmpdir(), 'fake-agy'), {}, {
      probe: () => { calls += 1; return { ok: false, errorCode: 'ETIMEDOUT' }; }
    });
    assert.equal(calls, 2, 'NS1: persistent ETIMEDOUT must stop after exactly one retry');
    assert.equal(persistent.ok, false, 'NS1: persistent ETIMEDOUT must fail closed');
    assert.equal(persistent.errorCode, 'ETIMEDOUT', `NS1: persistent failure must report ETIMEDOUT; got=${JSON.stringify(persistent)}`);
    assert.equal(persistent.timedOut, true, 'NS1: persistent failure must be marked timedOut');

    const ws = makeWorkspace({
      enableMultiAgent: true,
      harness: { adapter: 'auto' },
      llmConfig: {
        implement: { agent: 'antigravity', model: 'gemini-helium-medium', effort: 'medium' },
        test: { agent: 'antigravity', model: 'gemini-helium-medium', effort: 'medium' }
      }
    });
    const fakeBin = path.join(ws.tmpDir, 'fake-bin');
    fs.mkdirSync(fakeBin, { recursive: true });
    const agyName = process.platform === 'win32' ? 'agy.cmd' : 'agy';
    fs.writeFileSync(path.join(fakeBin, agyName), process.platform === 'win32' ? '@echo off\r\necho 1.0.0\r\n' : '#!/bin/sh\necho 1.0.0\n', { mode: 0o755 });
    try {
      const env = makeTempEnv({ HOME: ws.tmpDir, PATH: fakeBin, OPENCODE_SESSION_ID: 'ses-oc' });
      let preflightCalls = 0;
      const recovered = sdwRunner.runPreflight({
        root: ws.tmpDir, config: ws.config, env, roles: ['implement', 'test'],
        probe: () => { preflightCalls += 1; return preflightCalls === 1 ? { ok: false, errorCode: 'ETIMEDOUT' } : true; }
      });
      assert.equal(preflightCalls, 2, 'AC2: transient ETIMEDOUT at preflight must retry once on the shared binary, not once per role');
      assert.equal(recovered.ok, true, `AC2: preflight must recover after retry; failures=${JSON.stringify(recovered.failures)}`);

      preflightCalls = 0;
      const failed = sdwRunner.runPreflight({
        root: ws.tmpDir, config: ws.config, env, roles: ['implement', 'test'],
        probe: () => { preflightCalls += 1; return { ok: false, errorCode: 'ETIMEDOUT' }; }
      });
      assert.equal(preflightCalls, 2, 'NS1: persistent ETIMEDOUT at preflight must probe attempt plus one retry only (deduped across roles)');
      assert.equal(failed.ok, false, 'NS1: persistent ETIMEDOUT must fail preflight closed');
      assert.equal(failed.failures.length, 2, 'NS1: both roles sharing the binary must fail');
      assert.ok(failed.failures.every((f) => f.reason.includes('ETIMEDOUT')),
        `NS1/AC3: every failure reason must include ETIMEDOUT; failures=${JSON.stringify(failed.failures)}`);
    } finally {
      fs.rmSync(ws.tmpDir, { recursive: true, force: true });
    }
  });

  await t.test('00549 AC3/NS2: ENOENT and EACCES fail immediately without retry and report the error code', () => {
    for (const code of ['ENOENT', 'EACCES']) {
      let calls = 0;
      const direct = sdwRunner.probeRunnable(path.join(os.tmpdir(), 'fake-agy'), {}, {
        probe: () => { calls += 1; return { ok: false, errorCode: code }; }
      });
      assert.equal(calls, 1, `NS2: ${code} probe must not retry`);
      assert.equal(direct.ok, false, `NS2: ${code} must fail closed`);
      assert.equal(direct.errorCode, code, `NS2: ${code} must be reported; got=${JSON.stringify(direct)}`);
    }

    const ws = makeWorkspace({
      enableMultiAgent: true,
      harness: { adapter: 'auto' },
      llmConfig: {
        implement: { agent: 'antigravity', model: 'gemini-helium-medium', effort: 'medium' }
      }
    });
    const fakeBin = path.join(ws.tmpDir, 'fake-bin');
    fs.mkdirSync(fakeBin, { recursive: true });
    const agyName = process.platform === 'win32' ? 'agy.cmd' : 'agy';
    fs.writeFileSync(path.join(fakeBin, agyName), process.platform === 'win32' ? '@echo off\r\necho 1.0.0\r\n' : '#!/bin/sh\necho 1.0.0\n', { mode: 0o755 });
    try {
      const env = makeTempEnv({ HOME: ws.tmpDir, PATH: fakeBin, OPENCODE_SESSION_ID: 'ses-oc' });
      for (const code of ['ENOENT', 'EACCES']) {
        let calls = 0;
        const res = sdwRunner.runPreflight({
          root: ws.tmpDir, config: ws.config, env, roles: ['implement'],
          probe: () => { calls += 1; return { ok: false, errorCode: code }; }
        });
        assert.equal(calls, 1, `NS2/AC3: ${code} at preflight must probe exactly once without retry`);
        assert.equal(res.ok, false, `NS2/AC3: ${code} must fail preflight closed`);
        assert.equal(res.failures.length, 1, `NS2/AC3: ${code} must produce one failure`);
        assert.ok(res.failures[0].reason.includes(code),
          `AC3: failure reason must include ${code}; reason=${res.failures[0] && res.failures[0].reason}`);
        assert.ok(res.failures[0].reason.includes('probe failed at'),
          `AC3: failure reason must name the probe path; reason=${res.failures[0] && res.failures[0].reason}`);
      }
    } finally {
      fs.rmSync(ws.tmpDir, { recursive: true, force: true });
    }
  });

  await t.test('00549 AC3: probeRunnable fails closed when the binary --version probe exits non-zero', () => {
    const fakeBin = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-probe-exit-'));
    const probeName = process.platform === 'win32' ? 'fake-agy.cmd' : 'fake-agy';
    fs.writeFileSync(
      path.join(fakeBin, probeName),
      process.platform === 'win32' ? '@echo off\r\nexit /b 1\r\n' : '#!/bin/sh\nexit 1\n',
      { mode: 0o755 }
    );
    try {
      const res = sdwRunner.probeRunnable(path.join(fakeBin, probeName), process.env, {});
      assert.equal(res.ok, false, `AC3: non-zero --version exit must fail the probe closed; got=${JSON.stringify(res)}`);
      if (process.platform !== 'win32') {
        assert.equal(res.errorCode, 'EXIT_1', `AC3: non-zero exit must be reported as EXIT_1; got=${JSON.stringify(res)}`);
      }
      assert.equal(res.timedOut, false, 'AC3: non-zero exit must not be treated as a transient timeout');
    } finally {
      fs.rmSync(fakeBin, { recursive: true, force: true });
    }
  });

  await t.test('00553 AC1/AC2: 00549 validation commands name the surviving durable runner test file', () => {
    const deletedPath = ['tests/sdw_', 'runner.test.cjs'].join('');
    const specPath = path.resolve(__dirname, '..', '.sdw', 'specs', '00549-us-549-fix-sdw-run-deduplicate-multi-ag.md');
    const specText = fs.readFileSync(specPath, 'utf8');
    const validationIdx = specText.indexOf('### Validation commands');
    assert.ok(validationIdx >= 0, 'AC1: 00549 spec must keep a Validation commands section');
    const validationSection = specText.slice(validationIdx);
    assert.ok(validationSection.includes('node --test tests/sdw_run_dispatch.test.cjs'),
      'AC1: 00549 validation commands must run the surviving durable runner test file verbatim');
    assert.ok(!validationSection.includes(deletedPath),
      `AC1/NS1: 00549 validation commands must not name the deleted path ${deletedPath}`);
    assert.ok(!specText.includes(deletedPath),
      `AC2: 00549 spec must contain no live reference to the deleted path ${deletedPath}`);
    assert.equal(fs.existsSync(path.resolve(__dirname, '..', deletedPath)), false,
      `AC2/NS2: deleted path ${deletedPath} must not be recreated as an empty shell`);
    assert.ok(fs.existsSync(path.resolve(__dirname, 'sdw_run_dispatch.test.cjs')),
      'AC1: durable runner test file named by 00549 validation commands must exist');
  });

  await t.test('AC6 / INV4 / INV6: host-subagent dispatch writes native_dispatched record without PID and matching finish closes only its dispatchId', () => {
    const hostVars = [...new Set([
      'OPENCODE_SESSION_ID', 'OPENCODE_SESSION', 'ANTIGRAVITY_SESSION_ID', 'ANTIGRAVITY_AGENT',
      'CLAUDECODE', 'CLAUDE_CODE_SESSION', 'CURSOR_TRACE_ID', 'MUSE_SESSION_ID', 'DSH_SESSION_ID',
      ...Object.keys(process.env).filter((k) => /^(?:ANTIGRAVITY_|AGY_|OPENCODE_|CLAUDE_|CURSOR_|GROK_|MUSE_|DSH_)/.test(k))
    ])];
    const savedEnv = {};
    for (const key of hostVars) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
    const root = setupRepo({ git: true });
    try {
      const stateDir = path.join(root, '.sdw', 'state');
      const runnerDir = path.join(stateDir, 'runner');
      fs.mkdirSync(runnerDir, { recursive: true });
      const configPath = path.join(root, '.sdw', 'config.json');
      const baseConfig = fs.existsSync(configPath) ? JSON.parse(fs.readFileSync(configPath, 'utf8')) : {};
      const config = {
        ...baseConfig,
        specsDir: '{projectRoot}/.sdw/specs',
        stateDir: '{projectRoot}/.sdw/state',
        enableMultiAgent: true,
        harness: { adapter: 'auto' },
        worktrees: { enabled: false },
        llmConfig: {
          implement: { model: 'opencode-go/beam-contributor', effort: 'high' },
          test: { model: 'opencode-go/beam-contributor', effort: 'high' },
          judge: { model: 'opencode-go/beam-contributor', effort: 'high' }
        }
      };
      fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8');
      process.env.OPENCODE_SESSION_ID = 'ses-oc-ac6';

      // Seed an unrelated native record to verify finish updates only its matching dispatchId (INV6).
      const unrelatedId = 'native-unrelated-1';
      const unrelatedPath = path.join(runnerDir, `${unrelatedId}.json`);
      const nowIso = new Date().toISOString();
      fs.writeFileSync(unrelatedPath, `${JSON.stringify({
        dispatchId: unrelatedId,
        dispatchChannel: 'host-subagent',
        status: 'native_dispatched',
        role: 'implement',
        agent: 'opencode',
        model: 'opencode-go/beam-contributor',
        effort: 'high',
        startedAt: nowIso,
        timeoutMs: 60000
      }, null, 2)}\n`, 'utf8');

      const readRecords = () => fs.readdirSync(runnerDir)
        .filter((f) => f.endsWith('.json'))
        .sort()
        .map((f) => ({ file: f, data: JSON.parse(fs.readFileSync(path.join(runnerDir, f), 'utf8')) }));

      // 1. Envelope emitter (buildJudgeEnvelope) writes a native_dispatched record with no PID/PGID.
      const judgeEnv = scoreEval.buildJudgeEnvelope({
        targetRoot: root,
        stateDir,
        slug: 'dispatch-demo',
        runId: 'run-ac6-judge',
        config,
        skillsRoot: path.resolve(__dirname, '..', 'skills'),
        env: makeTempEnv({ HOME: root, OPENCODE_SESSION_ID: 'ses-oc-ac6' })
      });
      assert.equal(judgeEnv.dispatchChannel, 'host-subagent');
      const judgeRecords = readRecords().filter((r) => r.data.dispatchId !== unrelatedId);
      assert.equal(judgeRecords.length, 1, 'AC6: buildJudgeEnvelope for host-subagent must write a runner record');
      assert.equal(judgeRecords[0].data.dispatchChannel, 'host-subagent');
      assert.equal(judgeRecords[0].data.status, 'native_dispatched');
      assert.equal(judgeRecords[0].data.pid ?? null, null, 'INV4: host-subagent judge record must have no pid');
      assert.equal(judgeRecords[0].data.pgid ?? null, null, 'INV4: host-subagent judge record must have no pgid');

      // 2. Task dispatch (pauseAtDispatch -> task-1) writes a native_dispatched record with no PID/PGID.
      assert.equal(pauseAtDispatch(root), 4);
      const state = stateManager.findLatestRunState(root);
      const firstTask = state.steps[4].dispatch.activeTaskId;
      assert.ok(firstTask, 'expected active task dispatched at Step 4');
      const afterDispatch = readRecords().filter((r) => r.data.dispatchId !== unrelatedId && r.data.dispatchId !== judgeRecords[0].data.dispatchId);
      assert.equal(afterDispatch.length, 1, `AC6: dispatching host-subagent task must write a runner record under {stateDir}/runner/`);
      const task1Rec = afterDispatch[0].data;
      assert.equal(task1Rec.dispatchChannel, 'host-subagent');
      assert.equal(task1Rec.status, 'native_dispatched');
      assert.equal(task1Rec.pid ?? null, null, 'INV4: host-subagent task record must have no pid');
      assert.equal(task1Rec.pgid ?? null, null, 'INV4: host-subagent task record must have no pgid');
      assert.ok(task1Rec.dispatchId && task1Rec.dispatchId !== unrelatedId, 'AC6: native record must have its own dispatchId');

      // 3. Matching finish closes task-1's record as completed and leaves unrelated record untouched.
      const ev1 = submitEvidence(root, firstTask);
      assert.equal(sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId: firstTask, evidencePath: ev1.evidencePath }), 0);
      const task1Closed = JSON.parse(fs.readFileSync(path.join(runnerDir, afterDispatch[0].file), 'utf8'));
      assert.equal(task1Closed.status, 'completed', 'AC6: matching finish must close native record as completed');
      assert.equal(task1Closed.dispatchChannel, 'host-subagent');
      assert.equal(task1Closed.pid ?? null, null, 'INV4: closed host-subagent record must still have no pid');
      assert.equal(task1Closed.pgid ?? null, null, 'INV4: closed host-subagent record must still have no pgid');
      const unrelatedAfter = JSON.parse(fs.readFileSync(unrelatedPath, 'utf8'));
      assert.equal(unrelatedAfter.status, 'native_dispatched', 'INV6: finish must update only its matching dispatchId record');

      // 4. Failing finish on task-2 closes task-2 record failed, keeps task-1 completed, and spawns no cli-runner fallback (INV6).
      assert.equal(sdwRun.cmdTaskNext({ root, runId: state.runId }), 0);
      const state2 = stateManager.loadRunState(root, state.runId);
      const secondTask = state2.steps[4].dispatch.activeTaskId;
      assert.ok(secondTask && secondTask !== firstTask);
      const seenIds = new Set([unrelatedId, judgeRecords[0].data.dispatchId, task1Rec.dispatchId]);
      const task2Records = readRecords().filter((r) => !seenIds.has(r.data.dispatchId));
      assert.equal(task2Records.length, 1, 'AC6: second host-subagent dispatch must write its own native record');
      assert.equal(task2Records[0].data.status, 'native_dispatched');
      assert.equal(task2Records[0].data.pid ?? null, null, 'INV4: second host-subagent record must have no pid');
      const recordCountBeforeFail = readRecords().length;

      const badEvidencePath = path.join(root, `${secondTask}.bad.evidence.json`);
      fs.writeFileSync(badEvidencePath, JSON.stringify({ taskId: secondTask, status: 'failed', acIds: [], filesChanged: [], tests: [], summary: 'boom' }, null, 2), 'utf8');
      assert.notEqual(sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId: secondTask, evidencePath: badEvidencePath }), 0);

      const allAfterFail = readRecords();
      assert.equal(allAfterFail.length, recordCountBeforeFail, 'INV6: host-subagent failure must trigger no automatic sdw_runner.cjs fallback record');
      const task2Closed = JSON.parse(fs.readFileSync(path.join(runnerDir, task2Records[0].file), 'utf8'));
      assert.equal(task2Closed.status, 'failed', 'AC6 / INV6: failed finish must close matching native record as failed');
      assert.equal(task2Closed.pid ?? null, null, 'INV4: failed native record must have no pid');
      const task1StillClosed = JSON.parse(fs.readFileSync(path.join(runnerDir, afterDispatch[0].file), 'utf8'));
      assert.equal(task1StillClosed.status, 'completed', 'INV6: later failure on another dispatchId must not alter completed record');
    } finally {
      for (const key of hostVars) {
        if (savedEnv[key] === undefined) delete process.env[key];
        else process.env[key] = savedEnv[key];
      }
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('AC7 / NS6 / INV4 / INV5 / INV6: status and reconcile skip PID checks for host-subagent records, mark timeout or advanced-step records stale without termination, and read legacy records as cli-runner', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00515-ac7-'));
    const stateDir = path.join(tmpDir, '.sdw', 'state');
    const runnerDir = path.join(stateDir, 'runner');
    fs.mkdirSync(runnerDir, { recursive: true });
    const deadPid = require('child_process').spawnSync(process.execPath, ['-e', 'process.exit(0)']).pid;
    const nowIso = new Date().toISOString();
    const pastIso = new Date(Date.now() - 20000).toISOString();
    const origKill = process.kill;
    try {
      // Run state has advanced to step 5 (awaiting judgment).
      fs.writeFileSync(path.join(stateDir, 'run-ac7.state.json'), JSON.stringify({
        runId: 'run-ac7',
        specSlug: '00515-demo',
        status: 'running',
        step: 5,
        steps: {
          4: { name: 'implementation', status: 'completed', tasks: {} },
          5: { name: 'scoring', status: 'awaiting_judgment' }
        }
      }, null, 2), 'utf8');

      const writeSeed = (name, rec) => {
        fs.writeFileSync(path.join(runnerDir, `${name}.json`), `${JSON.stringify(rec, null, 2)}\n`, 'utf8');
      };

      writeSeed('01-native-active', {
        dispatchId: '01-native-active',
        dispatchChannel: 'host-subagent',
        status: 'native_dispatched',
        role: 'judge',
        agent: 'opencode',
        runId: 'run-ac7',
        step: 5,
        startedAt: nowIso,
        timeoutMs: 60000
      });
      writeSeed('02-native-timeout', {
        dispatchId: '02-native-timeout',
        dispatchChannel: 'host-subagent',
        status: 'native_dispatched',
        role: 'judge',
        agent: 'opencode',
        runId: 'run-ac7',
        step: 5,
        startedAt: pastIso,
        timeoutMs: 1000
      });
      writeSeed('03-native-advanced', {
        dispatchId: '03-native-advanced',
        dispatchChannel: 'host-subagent',
        status: 'native_dispatched',
        role: 'implement',
        agent: 'opencode',
        runId: 'run-ac7',
        step: 4,
        startedAt: nowIso,
        timeoutMs: 60000
      });
      writeSeed('04-native-bogus-pid', {
        dispatchId: '04-native-bogus-pid',
        dispatchChannel: 'host-subagent',
        status: 'native_dispatched',
        role: 'judge',
        agent: 'opencode',
        runId: 'run-ac7',
        step: 5,
        pid: deadPid,
        pgid: deadPid,
        startedAt: nowIso,
        timeoutMs: 60000
      });

      const killCalls = [];
      process.kill = (pid, sig) => {
        killCalls.push({ pid, sig });
        return origKill.call(process, pid, sig);
      };
      let statusBeforeLegacy;
      let recBeforeLegacy;
      try {
        statusBeforeLegacy = sdwRunner.getRunnerStatus({ root: tmpDir, stateDir });
        recBeforeLegacy = await sdwRunner.reconcileRunnerRecords({ root: tmpDir, stateDir });
      } finally {
        process.kill = origKill;
      }

      assert.equal(killCalls.length, 0,
        `NS6 / INV4: host-subagent status/reconcile must never invoke process.kill; got=${JSON.stringify(killCalls)}`);
      assert.equal(recBeforeLegacy.ok, true);

      const byId = new Map(statusBeforeLegacy.records.map((r) => [r.dispatchId, r]));
      assert.equal(byId.get('01-native-active').stale, false, 'active awaited native record must not be stale');
      assert.equal(byId.get('01-native-active').dispatchChannel, 'host-subagent');
      assert.equal(byId.get('02-native-timeout').stale, true, 'NS6: timed-out native record must be marked stale');
      assert.equal(byId.get('03-native-advanced').stale, true, 'INV6: native record from advanced step must be marked stale');
      assert.equal(byId.get('04-native-bogus-pid').stale, false, 'INV4: dead PID on host-subagent record must be ignored');

      const afterTimeout = JSON.parse(fs.readFileSync(path.join(runnerDir, '02-native-timeout.json'), 'utf8'));
      const afterAdvanced = JSON.parse(fs.readFileSync(path.join(runnerDir, '03-native-advanced.json'), 'utf8'));
      const afterBogus = JSON.parse(fs.readFileSync(path.join(runnerDir, '04-native-bogus-pid.json'), 'utf8'));
      assert.notEqual(afterTimeout.status, 'reconciled_orphan', 'NS6: timed-out native record must not undergo PID orphan reconciliation');
      assert.notEqual(afterAdvanced.status, 'reconciled_orphan', 'INV6: advanced-step native record must not undergo PID orphan reconciliation');
      assert.equal(afterBogus.status, 'native_dispatched', 'INV4: bogus dead PID must not cause native record to be reaped');

      // INV5: legacy record without dispatchChannel reads as cli-runner and still runs PID orphan reconciliation.
      writeSeed('05-legacy-cli', {
        dispatchId: '05-legacy-cli',
        pid: deadPid,
        pgid: deadPid,
        role: 'implement',
        agent: 'opencode',
        startedAt: nowIso,
        timeoutMs: 60000,
        status: 'running'
      });
      const legacyStatus = sdwRunner.getRunnerStatus({ root: tmpDir, stateDir });
      const legacyEntry = legacyStatus.records.find((r) => r.dispatchId === '05-legacy-cli');
      assert.ok(legacyEntry, 'legacy record must appear in status');
      assert.equal(legacyEntry.dispatchChannel, 'cli-runner', 'INV5: legacy record without dispatchChannel must read as cli-runner');
      assert.equal(legacyEntry.stale, true, 'INV5: legacy cli-runner record with dead PID must be stale');

      const legacyRec = await sdwRunner.reconcileRunnerRecords({ root: tmpDir, stateDir });
      assert.ok(legacyRec.reconciled.some((r) => r.dispatchId === '05-legacy-cli' && r.status === 'reconciled_orphan'),
        'INV5: legacy cli-runner record must undergo PID orphan reconciliation');
    } finally {
      process.kill = origKill;
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  await t.test('AC8 / NS4: sanitizedEnv and spawned external CLI child pass only target agent prefixes plus generic allowlist', () => {
    const mixedEnv = {
      PATH: '/usr/bin:/bin',
      HOME: '/tmp/home',
      LANG: 'C.UTF-8',
      TEMP: '/tmp',
      NODE_TEST_CONTEXT: 'child-v8',
      UNRELATED_SECRET: 'must-strip',
      OPENCODE_SESSION_ID: 'ses-oc-leak',
      OPENCODE_CONFIG: '/tmp/oc.json',
      ANTIGRAVITY_API_KEY: 'agy-secret',
      AGY_MODE: 'plan',
      CLAUDE_CODE_USE_BEDROCK: '1',
      CURSOR_API_KEY: 'cur-secret',
      MUSE_TOKEN: 'muse-secret',
      DSH_HOME: '/tmp/dsh'
    };

    const agyEnv = sdwRunner.sanitizedEnv(mixedEnv, 'antigravity');
    assert.equal(agyEnv.PATH, '/usr/bin:/bin');
    assert.equal(agyEnv.HOME, '/tmp/home');
    assert.equal(agyEnv.LANG, 'C.UTF-8');
    assert.equal(agyEnv.TEMP, '/tmp');
    assert.equal(agyEnv.ANTIGRAVITY_API_KEY, 'agy-secret');
    assert.equal(agyEnv.AGY_MODE, 'plan');
    assert.equal(agyEnv.OPENCODE_SESSION_ID, undefined, 'NS4: OPENCODE_SESSION_ID must be stripped for antigravity child');
    assert.equal(agyEnv.OPENCODE_CONFIG, undefined);
    assert.equal(agyEnv.CLAUDE_CODE_USE_BEDROCK, undefined);
    assert.equal(agyEnv.CURSOR_API_KEY, undefined);
    assert.equal(agyEnv.MUSE_TOKEN, undefined);
    assert.equal(agyEnv.DSH_HOME, undefined);
    assert.equal(agyEnv.UNRELATED_SECRET, undefined);
    assert.equal(agyEnv.NODE_TEST_CONTEXT, undefined);

    const ocEnv = sdwRunner.sanitizedEnv(mixedEnv, 'opencode');
    assert.equal(ocEnv.OPENCODE_SESSION_ID, 'ses-oc-leak');
    assert.equal(ocEnv.OPENCODE_CONFIG, '/tmp/oc.json');
    assert.equal(ocEnv.ANTIGRAVITY_API_KEY, undefined);
    assert.equal(ocEnv.AGY_MODE, undefined);
    assert.equal(ocEnv.CLAUDE_CODE_USE_BEDROCK, undefined);
    assert.equal(ocEnv.CURSOR_API_KEY, undefined);
    assert.equal(ocEnv.MUSE_TOKEN, undefined);
    assert.equal(ocEnv.DSH_HOME, undefined);

    const genericEnv = sdwRunner.sanitizedEnv(mixedEnv, null);
    assert.equal(genericEnv.PATH, '/usr/bin:/bin');
    assert.equal(genericEnv.OPENCODE_SESSION_ID, undefined);
    assert.equal(genericEnv.ANTIGRAVITY_API_KEY, undefined);
    assert.equal(genericEnv.AGY_MODE, undefined);

    // End-to-end spawn path via dispatchEnvelope: antigravity child spawned from opencode host.
    const ws = makeWorkspace({ enableMultiAgent: true, harness: { adapter: 'auto' } });
    const fakeBin = path.join(ws.tmpDir, 'bin');
    fs.mkdirSync(fakeBin, { recursive: true });
    const agyName = process.platform === 'win32' ? 'agy.cmd' : 'agy';
    fs.writeFileSync(path.join(fakeBin, agyName), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
    const promptFile = path.join(ws.stateDir, 'ns4.prompt.md');
    fs.writeFileSync(promptFile, '# NS4\n', 'utf8');
    let capturedEnv = null;
    try {
      const res = sdwRunner.dispatchEnvelope({
        root: ws.tmpDir,
        cwd: ws.tmpDir,
        role: 'judge',
        agent: 'antigravity',
        model: 'gemini-helium-medium',
        promptFile,
        env: { ...mixedEnv, PATH: `${fakeBin}${path.delimiter}${mixedEnv.PATH}` },
        spawnSync: (_bin, _argv, spawnOpts) => {
          capturedEnv = spawnOpts.env;
          return { status: 0, stdout: 'ok', stderr: '' };
        }
      });
      assert.equal(res.ok, true);
      assert.ok(capturedEnv, 'dispatchEnvelope must pass env to child process');
      assert.equal(capturedEnv.ANTIGRAVITY_API_KEY, 'agy-secret');
      assert.equal(capturedEnv.AGY_MODE, 'plan');
      assert.equal(capturedEnv.HOME, '/tmp/home');
      assert.equal(capturedEnv.OPENCODE_SESSION_ID, undefined, 'NS4: spawned antigravity child must not inherit OPENCODE_SESSION_ID');
      assert.equal(capturedEnv.OPENCODE_CONFIG, undefined);
      assert.equal(capturedEnv.CLAUDE_CODE_USE_BEDROCK, undefined);
      assert.equal(capturedEnv.UNRELATED_SECRET, undefined);

      // dsh dispatch generates an ephemeral --patch YAML with provider, model, and effort (AC2, AC3, NS4).
      const dshBin = path.join(fakeBin, process.platform === 'win32' ? 'dsh.cmd' : 'dsh');
      fs.writeFileSync(dshBin, '#!/bin/sh\nexit 0\n', { mode: 0o755 });
      const patchScalar = (content, key) => {
        const match = content.match(new RegExp(`^\\s*${key}:\\s*(.*)$`, 'm'));
        if (!match) return null;
        const raw = match[1].trim();
        if (raw.startsWith('"') && raw.endsWith('"')) {
          return raw.slice(1, -1)
            .replace(/\\n/g, '\n').replace(/\\r/g, '\r')
            .replace(/\\"/g, '"').replace(/\\\\/g, '\\');
        }
        if (raw.startsWith("'") && raw.endsWith("'")) return raw.slice(1, -1).replace(/''/g, "'");
        return raw;
      };
      const runDshDispatch = (model, effort) => {
        let capturedArgs = null;
        let patchPath = null;
        let patchContent = null;
        const res = sdwRunner.dispatchEnvelope({
          root: ws.tmpDir,
          cwd: ws.tmpDir,
          role: 'test',
          agent: 'dsh',
          model,
          ...(effort === undefined ? {} : { effort }),
          promptFile,
          env: { ...mixedEnv, PATH: `${fakeBin}${path.delimiter}${mixedEnv.PATH}` },
          spawnSync: (_bin, argv) => {
            capturedArgs = argv;
            const idx = argv.indexOf('--patch');
            if (idx >= 0 && argv[idx + 1]) {
              patchPath = argv[idx + 1];
              if (fs.existsSync(patchPath)) patchContent = fs.readFileSync(patchPath, 'utf8');
            }
            return { status: 0, stdout: 'ok', stderr: '' };
          }
        });
        return { res, capturedArgs, patchPath, patchContent };
      };

      const dshCases = [
        { model: 'opencode-go/deepseek-v4.1-flash', effort: 'high', provider: 'opencode-go', modelId: 'deepseek-v4.1-flash', reasoningEffort: 'high' },
        { model: 'opencode-go/deepseek-v4.1-flash#max', effort: 'low', provider: 'opencode-go', modelId: 'deepseek-v4.1-flash', reasoningEffort: 'low' },
        ...['low', 'medium', 'high', 'xhigh', 'max'].map((effort) => ({
          model: 'opencode-go/beam-contributor', effort, provider: 'opencode-go', modelId: 'beam-contributor', reasoningEffort: effort
        })),
        { model: 'opencode-go/beam-contributor', effort: 'default', provider: 'opencode-go', modelId: 'beam-contributor', reasoningEffort: null },
        { model: 'opencode-go/beam-contributor', effort: undefined, provider: 'opencode-go', modelId: 'beam-contributor', reasoningEffort: null }
      ];
      for (const tc of dshCases) {
        const run = runDshDispatch(tc.model, tc.effort);
        assert.equal(run.res.ok, true,
          `AC2: dsh dispatch must succeed for ${tc.model}: ${run.res.error}`);
        assert.ok(run.capturedArgs && run.capturedArgs.includes('--patch'),
          `AC2: dsh argv must include --patch: ${JSON.stringify(run.capturedArgs)}`);
        assert.ok(typeof run.patchContent === 'string' && run.patchContent.includes('agent-default-model'),
          `AC2: --patch must point to an existing generated patch file for ${tc.model}: ${run.patchPath}`);
        assert.equal(patchScalar(run.patchContent, 'provider'), tc.provider,
          `AC2: patch provider must be ${tc.provider} for ${tc.model}`);
        assert.equal(patchScalar(run.patchContent, 'model'), tc.modelId,
          `AC2: patch model must be ${tc.modelId} (without #effort suffix) for ${tc.model}`);
        assert.equal(patchScalar(run.patchContent, 'reasoningEffort'), tc.reasoningEffort,
          `AC3: patch reasoningEffort must be ${tc.reasoningEffort} for effort ${tc.effort}`);
        assert.match(run.patchContent, /^\s*-\s*id:\s*["']?llm-pi-ai["']?\s*$/m,
          `AC4: generated patch must declare llm-pi-ai for ${tc.model}: ${run.patchContent}`);
        assert.match(run.patchContent, /^\s*["']?opencode-go["']?:\s*\{\}\s*$/m,
          `AC4: generated patch must activate opencode-go provider route for ${tc.model}: ${run.patchContent}`);
        assert.match(run.patchContent, /^\s*-\s*id:\s*["']?credentials["']?\s*$/m,
          `AC4: generated patch must declare credentials for ${tc.model}: ${run.patchContent}`);
        assert.match(run.patchContent, /^\s*disabled:\s*false\s*$/m,
          `AC4: generated patch must re-enable saved credentials for ${tc.model}: ${run.patchContent}`);
      }

      // 00536 AC5: spawned dsh headless uses --approval-policy never and role-appropriate --permission-mode.
      const dshRoleModes = {
        judge: 'read-only',
        reviewer: 'read-only',
        implement: 'workspace-write',
        test: 'workspace-write',
        fixer: 'workspace-write'
      };
      for (const [dshRole, permissionMode] of Object.entries(dshRoleModes)) {
        let dshArgs = null;
        const dshRes = sdwRunner.dispatchEnvelope({
          root: ws.tmpDir,
          cwd: ws.tmpDir,
          role: dshRole,
          agent: 'dsh',
          model: 'opencode-go/deepseek-v4.1-flash',
          effort: 'high',
          promptFile,
          env: { ...mixedEnv, PATH: `${fakeBin}${path.delimiter}${mixedEnv.PATH}` },
          spawnSync: (_bin, argv) => {
            dshArgs = argv;
            return { status: 0, stdout: 'ok', stderr: '' };
          }
        });
        assert.equal(dshRes.ok, true,
          `AC5: dsh dispatch for role ${dshRole} must succeed: ${dshRes.error}`);
        assert.ok(Array.isArray(dshArgs) && dshArgs.includes('headless'),
          `AC5: dsh argv must include headless for role ${dshRole}: ${JSON.stringify(dshArgs)}`);
        const approvalIdx = dshArgs ? dshArgs.indexOf('--approval-policy') : -1;
        assert.ok(approvalIdx >= 0 && dshArgs[approvalIdx + 1] === 'never',
          `AC5: dsh argv must pass --approval-policy never for role ${dshRole}: ${JSON.stringify(dshArgs)}`);
        const modeIdx = dshArgs ? dshArgs.indexOf('--permission-mode') : -1;
        assert.ok(modeIdx >= 0 && dshArgs[modeIdx + 1] === permissionMode,
          `AC5: dsh argv must pass --permission-mode ${permissionMode} for role ${dshRole}: ${JSON.stringify(dshArgs)}`);
      }

      const hostile = runDshDispatch('opencode-go/evil\n  injected: !!js/function "process.exit(1)"', 'high');
      assert.ok(hostile.patchContent && hostile.patchContent.includes('agent-default-model'),
        'NS4: a patch file must be generated for hostile model values');
      assert.ok(!/^\s*injected:/m.test(hostile.patchContent),
        'NS4: hostile model must not create a YAML key in the patch');
      for (const line of hostile.patchContent.split(/\r?\n/)) {
        if (!line.includes('!!js')) continue;
        const value = line.replace(/^\s*[^:]+:\s*/, '').trim();
        assert.ok((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")),
          `NS4: any !!js text must stay inside a quoted YAML scalar: ${line}`);
      }
      assert.equal(patchScalar(hostile.patchContent, 'provider'), 'opencode-go',
        'NS4: provider must remain intact for hostile model values');
    } finally {
      fs.rmSync(ws.tmpDir, { recursive: true, force: true });
    }
  });

  await t.test('00536 AC6 / AC7 / NS2 / NS3: dsh env forwards DSH_* and provider API keys without foreign markers, and patch cleanup survives completion, failure, and timeout', async () => {
    const ws = makeWorkspace({ enableMultiAgent: true, harness: { adapter: 'auto' } });
    const fakeBin = path.join(ws.tmpDir, 'bin');
    fs.mkdirSync(fakeBin, { recursive: true });
    fs.writeFileSync(path.join(fakeBin, process.platform === 'win32' ? 'dsh.cmd' : 'dsh'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
    const promptFile = path.join(ws.stateDir, 'ac6-ac7.prompt.md');
    fs.writeFileSync(promptFile, '# 00536 AC6/AC7\n', 'utf8');
    const env = {
      PATH: `${fakeBin}${path.delimiter}${process.env.PATH || '/usr/bin:/bin'}`,
      HOME: '/tmp/home',
      LANG: 'C.UTF-8',
      NODE_TEST_CONTEXT: 'child-v8',
      UNRELATED_SECRET: 'must-strip',
      DSH_HOME: '/tmp/dsh',
      DSH_USER_AGENT_SUFFIX: 'ci',
      OPENCODE_API_KEY: 'oc-key',
      OPENCODE_GO_API_KEY: 'oc-go-key',
      DEEPSEEK_API_KEY: 'ds-key',
      OPENCODE_SESSION_ID: 'ses-oc-leak',
      OPENCODE_RUN: 'run-oc-leak',
      ANTIGRAVITY_API_KEY: 'agy-secret',
      AGY_MODE: 'plan',
      CLAUDE_CODE_USE_BEDROCK: '1',
      CURSOR_API_KEY: 'cur-secret',
      MUSE_TOKEN: 'muse-secret'
    };
    const foreignMarkers = [
      'OPENCODE_SESSION_ID', 'OPENCODE_RUN', 'ANTIGRAVITY_API_KEY', 'AGY_MODE',
      'CLAUDE_CODE_USE_BEDROCK', 'CURSOR_API_KEY', 'MUSE_TOKEN',
      'UNRELATED_SECRET', 'NODE_TEST_CONTEXT'
    ];
    const runnerDir = path.join(ws.stateDir, 'runner');
    const strayPatches = () => fs.existsSync(runnerDir)
      ? fs.readdirSync(runnerDir).filter((name) => name.endsWith('.dsh-patch.yml'))
      : [];

    try {
      // AC6 / NS2: sanitizedEnv for dsh forwards DSH_* + provider API keys only.
      const dshEnv = sdwRunner.sanitizedEnv(env, 'dsh');
      assert.equal(dshEnv.PATH, env.PATH);
      assert.equal(dshEnv.DSH_HOME, '/tmp/dsh', 'AC6: dsh must receive DSH_HOME');
      assert.equal(dshEnv.DSH_USER_AGENT_SUFFIX, 'ci', 'AC6: dsh must receive DSH_* variables');
      assert.equal(dshEnv.OPENCODE_API_KEY, 'oc-key', 'AC6: dsh must receive OPENCODE_API_KEY');
      assert.equal(dshEnv.OPENCODE_GO_API_KEY, 'oc-go-key', 'AC6: dsh must receive OPENCODE_GO_API_KEY');
      assert.equal(dshEnv.DEEPSEEK_API_KEY, 'ds-key', 'AC6: dsh must receive DEEPSEEK_API_KEY');
      for (const marker of foreignMarkers) {
        assert.equal(dshEnv[marker], undefined, `AC6: dsh must strip foreign marker ${marker}`);
      }
      // INV1: other harness env isolation stays unchanged.
      const agyEnv = sdwRunner.sanitizedEnv(env, 'antigravity');
      assert.equal(agyEnv.ANTIGRAVITY_API_KEY, 'agy-secret');
      assert.equal(agyEnv.AGY_MODE, 'plan');
      assert.equal(agyEnv.OPENCODE_API_KEY, undefined, 'INV1: antigravity must not receive dsh API keys');
      assert.equal(agyEnv.OPENCODE_GO_API_KEY, undefined);
      assert.equal(agyEnv.DEEPSEEK_API_KEY, undefined);
      assert.equal(agyEnv.DSH_HOME, undefined);

      // NS2: dsh child spawned from an opencode host receives API keys + DSH_* but no session markers.
      let capturedEnv = null;
      const spawned = sdwRunner.dispatchEnvelope({
        root: ws.tmpDir,
        cwd: ws.tmpDir,
        role: 'test',
        agent: 'dsh',
        model: 'opencode-go/deepseek-v4.1-flash',
        effort: 'high',
        promptFile,
        env,
        spawnSync: (_bin, _argv, spawnOpts) => {
          capturedEnv = spawnOpts.env;
          return { status: 0, stdout: 'ok', stderr: '' };
        }
      });
      assert.equal(spawned.ok, true, `NS2: dsh dispatch must succeed: ${spawned.error}`);
      assert.ok(capturedEnv, 'NS2: dispatchEnvelope must pass sanitized env to dsh child');
      assert.equal(capturedEnv.DSH_HOME, '/tmp/dsh', 'NS2: spawned dsh child must receive DSH_HOME');
      assert.equal(capturedEnv.OPENCODE_API_KEY, 'oc-key', 'NS2: spawned dsh child must receive OPENCODE_API_KEY');
      assert.equal(capturedEnv.OPENCODE_GO_API_KEY, 'oc-go-key', 'NS2: spawned dsh child must receive OPENCODE_GO_API_KEY');
      assert.equal(capturedEnv.DEEPSEEK_API_KEY, 'ds-key', 'NS2: spawned dsh child must receive DEEPSEEK_API_KEY');
      for (const marker of foreignMarkers) {
        assert.equal(capturedEnv[marker], undefined, `NS2: spawned dsh child must strip ${marker}`);
      }

      // AC7 / NS3 (spawnSync path): patch exists during spawn and is removed on completion, failure, and timeout.
      const outcomes = [
        { label: 'completion', spawnResult: { status: 0, stdout: 'ok', stderr: '' }, ok: true },
        { label: 'non-zero exit', spawnResult: { status: 1, stdout: '', stderr: 'dsh failed' }, ok: false },
        { label: 'timeout', spawnResult: { status: null, error: Object.assign(new Error('spawn ETIMEDOUT'), { code: 'ETIMEDOUT' }), stdout: '', stderr: '' }, ok: false }
      ];
      for (const outcome of outcomes) {
        let patchPath = null;
        let patchExistedDuringSpawn = false;
        const res = sdwRunner.dispatchEnvelope({
          root: ws.tmpDir,
          cwd: ws.tmpDir,
          role: 'test',
          agent: 'dsh',
          model: 'opencode-go/deepseek-v4.1-flash',
          effort: 'high',
          promptFile,
          env,
          spawnSync: (_bin, argv) => {
            const idx = argv.indexOf('--patch');
            if (idx >= 0 && argv[idx + 1]) {
              patchPath = argv[idx + 1];
              patchExistedDuringSpawn = fs.existsSync(patchPath);
            }
            return outcome.spawnResult;
          }
        });
        assert.equal(res.ok, outcome.ok, `AC7: ${outcome.label} outcome ok must be ${outcome.ok}`);
        if (outcome.label === 'timeout') assert.equal(res.timedOut, true, 'NS3: timeout must be classified as timedOut');
        assert.equal(patchExistedDuringSpawn, true, `AC7: patch file must exist during dsh ${outcome.label}`);
        assert.ok(patchPath && patchPath.endsWith('.dsh-patch.yml'), `AC7: dsh ${outcome.label} must pass an ephemeral --patch file`);
        assert.equal(fs.existsSync(patchPath), false, `AC7/NS3: patch file must be removed after ${outcome.label}`);
        assert.deepEqual(strayPatches(), [], `AC7/NS3: no stray .dsh-patch.yml files remain after ${outcome.label}`);
      }

      // AC7 / NS3 (watchdog spawn path): patch is removed when the async child exits non-zero or times out.
      const fakeChild = (exitCode) => ({
        pid: null,
        stdout: { on: () => {} },
        stderr: { on: () => {} },
        kill: () => {},
        on: (event, handler) => {
          if (event === 'close' && exitCode !== null) setImmediate(() => handler(exitCode, null));
        }
      });
      const asyncCases = [
        { label: 'watchdog non-zero exit', exitCode: 1, timeoutMs: 2000 },
        { label: 'watchdog timeout', exitCode: null, timeoutMs: 120 }
      ];
      for (const ac of asyncCases) {
        let patchPath = null;
        let patchExistedDuringSpawn = false;
        const res = await sdwRunner.dispatchEnvelope({
          root: ws.tmpDir,
          cwd: ws.tmpDir,
          role: 'test',
          agent: 'dsh',
          model: 'opencode-go/deepseek-v4.1-flash',
          effort: 'high',
          promptFile,
          env,
          timeoutMs: ac.timeoutMs,
          pollIntervalMs: 20,
          idleTimeoutMs: 60000,
          maxRetries: 0,
          spawn: (_bin, argv) => {
            const idx = argv.indexOf('--patch');
            if (idx >= 0 && argv[idx + 1]) {
              patchPath = argv[idx + 1];
              patchExistedDuringSpawn = fs.existsSync(patchPath);
            }
            return fakeChild(ac.exitCode);
          }
        });
        assert.equal(res.ok, false, `NS3: ${ac.label} must fail`);
        assert.equal(patchExistedDuringSpawn, true, `AC7: patch file must exist during ${ac.label}`);
        assert.ok(patchPath && patchPath.endsWith('.dsh-patch.yml'), `AC7: ${ac.label} must use an ephemeral --patch file`);
        assert.equal(fs.existsSync(patchPath), false, `AC7/NS3: patch file must be removed after ${ac.label}`);
        assert.deepEqual(strayPatches(), [], `AC7/NS3: no stray .dsh-patch.yml files remain after ${ac.label}`);
      }

      // PR #541 review fix: when stateDir/runner is unwritable, fall back to os.tmpdir() and still clean up.
      const unwritableStateFile = path.join(ws.tmpDir, 'not-a-dir');
      fs.writeFileSync(unwritableStateFile, 'block-mkdir', 'utf8');
      let fallbackPatchPath = null;
      let fallbackPatchExisted = false;
      const fallbackRes = sdwRunner.dispatchEnvelope({
        root: ws.tmpDir,
        cwd: ws.tmpDir,
        stateDir: unwritableStateFile,
        role: 'test',
        agent: 'dsh',
        model: 'opencode-go/deepseek-v4.1-flash',
        effort: 'high',
        promptFile,
        env,
        spawnSync: (_bin, argv) => {
          const idx = argv.indexOf('--patch');
          if (idx >= 0 && argv[idx + 1]) {
            fallbackPatchPath = argv[idx + 1];
            fallbackPatchExisted = fs.existsSync(fallbackPatchPath);
          }
          return { status: 0, stdout: 'ok', stderr: '' };
        }
      });
      assert.equal(fallbackRes.ok, true, 'unwritable stateDir must fall back to os.tmpdir() for dsh --patch');
      assert.equal(fallbackPatchExisted, true, 'fallback --patch file must exist during spawn');
      assert.ok(fallbackPatchPath && fallbackPatchPath.startsWith(os.tmpdir()), 'fallback --patch must be written under os.tmpdir()');
      assert.equal(fs.existsSync(fallbackPatchPath), false, 'fallback --patch file must be removed after settlement');
    } finally {
      fs.rmSync(ws.tmpDir, { recursive: true, force: true });
    }
  });

  await t.test('00536 CR-001 / CR-002: dsh dispatch preserves #effort suffix on default/omitted effort (including with config) and buildDispatchCommand quotes shell metacharacters', () => {
    const ws = makeWorkspace({ enableMultiAgent: true, harness: { adapter: 'auto' } });
    const fakeBin = path.join(ws.tmpDir, 'bin');
    fs.mkdirSync(fakeBin, { recursive: true });
    fs.writeFileSync(path.join(fakeBin, process.platform === 'win32' ? 'dsh.cmd' : 'dsh'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
    const promptFile = path.join(ws.stateDir, 'cr002.prompt.md');
    fs.writeFileSync(promptFile, '# 00536 CR-002\n', 'utf8');
    const env = { PATH: `${fakeBin}${path.delimiter}${process.env.PATH || '/usr/bin:/bin'}`, HOME: '/tmp/home' };

    const readPatchScalar = (content, key) => {
      const m = String(content || '').match(new RegExp(`^\\s*${key}:\\s*"([^"]*)"`, 'm'));
      return m ? m[1] : null;
    };
    const runCase = (opts) => {
      let patchContent = null;
      let capturedArgs = null;
      const res = sdwRunner.dispatchEnvelope({
        root: ws.tmpDir,
        cwd: ws.tmpDir,
        role: 'test',
        agent: 'dsh',
        promptFile,
        env,
        ...opts,
        spawnSync: (_bin, argv) => {
          capturedArgs = argv;
          const idx = argv.indexOf('--patch');
          if (idx >= 0 && argv[idx + 1] && fs.existsSync(argv[idx + 1])) {
            patchContent = fs.readFileSync(argv[idx + 1], 'utf8');
          }
          return { status: 0, stdout: 'ok', stderr: '' };
        }
      });
      return { res, capturedArgs, patchContent };
    };

    try {
      // Production multiAgentDispatchForRole shape: --model "opencode-go/beam-contributor#max" --effort "default".
      const withDefault = runCase({ model: 'opencode-go/beam-contributor#max', effort: 'default' });
      assert.equal(withDefault.res.ok, true);
      assert.equal(withDefault.res.effort, 'max', 'CR-002: resolved effort must reflect #max suffix');
      assert.equal(readPatchScalar(withDefault.patchContent, 'provider'), 'opencode-go');
      assert.equal(readPatchScalar(withDefault.patchContent, 'model'), 'beam-contributor');
      assert.equal(readPatchScalar(withDefault.patchContent, 'reasoningEffort'), 'max',
        `CR-002: patch must emit reasoningEffort "max" when effort is default:\n${withDefault.patchContent}`);

      // Omitted effort without config.
      const omitted = runCase({ model: 'opencode-go/beam-contributor#xhigh' });
      assert.equal(omitted.res.ok, true);
      assert.equal(omitted.res.effort, 'xhigh');
      assert.equal(readPatchScalar(omitted.patchContent, 'reasoningEffort'), 'xhigh');

      // Sibling shape: omitted effort WITH options.config must not clobber #max with resolveDispatchModel default "low".
      const omittedWithConfig = runCase({ model: 'opencode-go/beam-contributor#max', config: {} });
      assert.equal(omittedWithConfig.res.ok, true);
      assert.equal(omittedWithConfig.res.effort, 'max', 'CR-002 sibling: options.config must not clobber #max with default low');
      assert.equal(readPatchScalar(omittedWithConfig.patchContent, 'reasoningEffort'), 'max');

      // Sibling shape: model#effort resolved from options.config alongside effort="default".
      const fromConfigDefault = runCase({
        config: { llmConfig: { test: { agent: 'dsh', model: 'opencode-go/beam-contributor#high', effort: 'default' } } }
      });
      assert.equal(fromConfigDefault.res.ok, true);
      assert.equal(fromConfigDefault.res.effort, 'high');
      assert.equal(readPatchScalar(fromConfigDefault.patchContent, 'reasoningEffort'), 'high');

      // Precedence: explicit ranked effort still overrides #suffix.
      const explicitWins = runCase({ model: 'opencode-go/beam-contributor#max', effort: 'low' });
      assert.equal(explicitWins.res.ok, true);
      assert.equal(explicitWins.res.effort, 'low');
      assert.equal(readPatchScalar(explicitWins.patchContent, 'reasoningEffort'), 'low');

      // Non-ranked #suffix with effort=default omits reasoningEffort.
      const bogusSuffix = runCase({ model: 'opencode-go/beam-contributor#bogus', effort: 'default' });
      assert.equal(bogusSuffix.res.ok, true);
      assert.equal(readPatchScalar(bogusSuffix.patchContent, 'reasoningEffort'), null);

      // INV2: current#max emits no --patch flag or patch file.
      const currentRef = runCase({ model: 'current#max', effort: 'default' });
      assert.equal(currentRef.res.ok, true);
      assert.ok(!currentRef.capturedArgs.includes('--patch'), 'CR-002 / INV2: current#max must not pass --patch');
      assert.equal(currentRef.patchContent, null);

      // CR-001 sibling verification: buildDispatchCommand escapes $, `, ", \ via quoteShellValue.
      const cmd = sdwRunner.buildDispatchCommand({
        scriptPath: '/tmp/runner-$HOME`id`.cjs',
        role: 'test',
        agent: 'dsh',
        model: 'opencode-go/beam-contributor#max',
        effort: 'default',
        promptFile: '/tmp/probe-$HOME`id`-"q"\\x.md',
        cwd: ws.tmpDir
      });
      assert.ok(cmd.includes('"/tmp/runner-\\$HOME\\`id\\`.cjs"'), `CR-001 sibling: scriptPath must be escaped: ${cmd}`);
      assert.ok(cmd.includes('--prompt "/tmp/probe-\\$HOME\\`id\\`-\\"q\\"\\\\x.md"'), `CR-001 sibling: --prompt must be escaped: ${cmd}`);
    } finally {
      fs.rmSync(ws.tmpDir, { recursive: true, force: true });
    }
  });

  await t.test('AC9 / NS5 / INV6: host-subagent invalid evidence fails closed across task, judge, reviewer, and fixer with no sdw_runner.cjs retry', () => {
    const hostVars = [...new Set([
      'OPENCODE_SESSION_ID', 'OPENCODE_SESSION', 'ANTIGRAVITY_SESSION_ID', 'ANTIGRAVITY_AGENT',
      'CLAUDECODE', 'CLAUDE_CODE_SESSION', 'CURSOR_TRACE_ID', 'MUSE_SESSION_ID', 'DSH_SESSION_ID',
      ...Object.keys(process.env).filter((k) => /^(?:ANTIGRAVITY_|AGY_|OPENCODE_|CLAUDE_|CURSOR_|GROK_|MUSE_|DSH_)/.test(k))
    ])];
    const savedEnv = {};
    for (const key of hostVars) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
    const root = setupRepo({ git: true });
    try {
      const stateDir = path.join(root, '.sdw', 'state');
      const runnerDir = path.join(stateDir, 'runner');
      fs.mkdirSync(runnerDir, { recursive: true });
      const configPath = path.join(root, '.sdw', 'config.json');
      const baseConfig = fs.existsSync(configPath) ? JSON.parse(fs.readFileSync(configPath, 'utf8')) : {};
      const config = {
        ...baseConfig,
        specsDir: '.sdw/specs',
        stateDir: '{projectRoot}/.sdw/state',
        enableMultiAgent: true,
        harness: { adapter: 'auto' },
        worktrees: { enabled: false },
        llmConfig: {
          implement: { model: 'opencode-go/beam-contributor', effort: 'high' },
          test: { model: 'opencode-go/beam-contributor', effort: 'high' },
          judge: { model: 'opencode-go/beam-contributor', effort: 'high' },
          reviewer: { model: 'opencode-go/beam-contributor', effort: 'high' },
          fixer: { model: 'opencode-go/beam-contributor', effort: 'high' }
        }
      };
      fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8');
      process.env.OPENCODE_SESSION_ID = 'ses-oc-ac9';

      const readAllRecords = () => fs.readdirSync(runnerDir)
        .filter((f) => f.endsWith('.json'))
        .sort()
        .map((f) => ({ file: f, data: JSON.parse(fs.readFileSync(path.join(runnerDir, f), 'utf8')) }));
      const readRec = (dispatchId) => JSON.parse(fs.readFileSync(path.join(runnerDir, `${dispatchId}.json`), 'utf8'));

      // 1. Task-1 completes cleanly; task-2 submits invalid evidence (NS5).
      assert.equal(pauseAtDispatch(root), 4);
      const state1 = stateManager.findLatestRunState(root);
      const task1 = state1.steps[4].dispatch.activeTaskId;
      const task1DispatchId = state1.steps[4].tasks[task1].nativeDispatchId;
      assert.ok(task1DispatchId, 'AC9 setup: task-1 must have a nativeDispatchId');
      const ev1 = submitEvidence(root, task1);
      assert.equal(sdwRun.cmdTaskFinish({ root, runId: state1.runId, taskId: task1, evidencePath: ev1.evidencePath }), 0);
      assert.equal(readRec(task1DispatchId).status, 'completed');

      // Adversarial INV6: failure-after-completion on a closed dispatchId is rejected and leaves record completed.
      assert.equal(
        sdwRunner.closeNativeDispatchRecord({ stateDir, dispatchId: task1DispatchId, status: 'failed' }),
        null,
        'INV6: closing an already completed native record as failed must be a no-op'
      );
      assert.equal(readRec(task1DispatchId).status, 'completed',
        'INV6: failure-after-completion must preserve completed status');
      assert.equal(
        sdwRunner.closeNativeDispatchRecord({ stateDir, dispatchId: 'nonexistent-dispatch-id', status: 'failed' }),
        null,
        'INV6: closing an unknown dispatchId must return null'
      );

      // Task-2 submits schema-invalid evidence (missing required fields / wrong taskId).
      assert.equal(sdwRun.cmdTaskNext({ root, runId: state1.runId }), 0);
      const state2 = stateManager.loadRunState(root, state1.runId);
      const task2 = state2.steps[4].dispatch.activeTaskId;
      const task2DispatchId = state2.steps[4].tasks[task2].nativeDispatchId;
      assert.ok(task2DispatchId && task2DispatchId !== task1DispatchId);
      const countBeforeInvalidTask = readAllRecords().length;

      const invalidEvPath = path.join(root, `${task2}.invalid.evidence.json`);
      fs.writeFileSync(invalidEvPath, JSON.stringify({ taskId: 'wrong-task', bad: true }), 'utf8');
      assert.notEqual(
        sdwRun.cmdTaskFinish({ root, runId: state1.runId, taskId: task2, evidencePath: invalidEvPath }),
        0,
        'AC9 / NS5: invalid task evidence must fail closed'
      );
      assert.equal(readRec(task2DispatchId).status, 'failed',
        'AC9 / NS5: invalid task evidence must close matching native record as failed');
      assert.equal(readRec(task2DispatchId).pid ?? null, null,
        'INV4: failed native task record must have no pid');
      assert.equal(readRec(task1DispatchId).status, 'completed',
        'INV6: invalid finish on task-2 must not alter completed task-1 record');
      assert.equal(readAllRecords().length, countBeforeInvalidTask,
        'AC9 / NS5: invalid task evidence must trigger zero sdw_runner.cjs fallback records');

      // 2. Judge submit with invalid verdict schema AND malformed JSON closes native record failed with no retry.
      for (const tc of [
        { suffix: 'schema', content: JSON.stringify({ score: 'bad', verdicts: [] }) },
        { suffix: 'malformed', content: '{not-valid-json' }
      ]) {
        const judgeRunId = `run-ac9-judge-${tc.suffix}`;
        const judgeEnv = scoreEval.buildJudgeEnvelope({
          targetRoot: root,
          stateDir,
          slug: 'dispatch-demo',
          runId: judgeRunId,
          config,
          skillsRoot: path.resolve(__dirname, '..', 'skills'),
          env: makeTempEnv({ HOME: root, OPENCODE_SESSION_ID: 'ses-oc-ac9' })
        });
        assert.ok(judgeEnv.dispatchId, `AC9 setup: judge (${tc.suffix}) must have dispatchId`);
        stateManager.saveRunState(root, {
          runId: judgeRunId,
          specSlug: 'dispatch-demo',
          specPath: '.sdw/specs/dispatch-demo.md',
          baseCommit: gitOut(root, 'rev-parse HEAD'),
          status: 'paused',
          step: 5,
          steps: {
            5: {
              name: 'scoring',
              status: 'awaiting_judgment',
              output: { judgeResolution: 'subagent', envelope: judgeEnv }
            }
          }
        });
        const countBefore = readAllRecords().length;
        const badVerdictPath = path.join(root, `verdict-${tc.suffix}.json`);
        fs.writeFileSync(badVerdictPath, tc.content, 'utf8');
        assert.notEqual(
          sdwRun.cmdScoreSubmit({ root, runId: judgeRunId, verdictPath: badVerdictPath }),
          0,
          `AC9 / NS5: judge (${tc.suffix}) invalid verdict must fail closed`
        );
        assert.equal(readRec(judgeEnv.dispatchId).status, 'failed',
          `AC9 / NS5: judge (${tc.suffix}) invalid verdict must close native record as failed`);
        assert.equal(readAllRecords().length, countBefore,
          `AC9 / NS5: judge (${tc.suffix}) must create zero sdw_runner.cjs fallback records`);
      }

      // 3. Reviewer submit with schema-invalid AND malformed JSON closes native record failed with no retry.
      for (const tc of [
        { suffix: 'schema', content: JSON.stringify({ passed: 'nope' }) },
        { suffix: 'malformed', content: '{not-valid-json' }
      ]) {
        const revRunId = `run-ac9-rev-${tc.suffix}`;
        const revRec = sdwRunner.writeNativeDispatchRecord({
          stateDir, role: 'reviewer', agent: 'opencode',
          model: 'opencode-go/beam-contributor', effort: 'high',
          runId: revRunId, step: 7, timeoutMs: 60000
        });
        stateManager.saveRunState(root, {
          runId: revRunId,
          specSlug: 'dispatch-demo',
          specPath: '.sdw/specs/dispatch-demo.md',
          baseCommit: gitOut(root, 'rev-parse HEAD'),
          status: 'paused',
          step: 7,
          steps: {
            7: {
              name: 'review',
              status: 'awaiting_review',
              output: { envelope: { dispatchId: revRec.dispatchId, dispatchChannel: 'host-subagent' } }
            }
          }
        });
        const countBefore = readAllRecords().length;
        const badReportPath = path.join(root, `review-${tc.suffix}.json`);
        fs.writeFileSync(badReportPath, tc.content, 'utf8');
        assert.notEqual(
          sdwRun.cmdReviewSubmit({ root, runId: revRunId, reportPath: badReportPath }),
          0,
          `AC9 / NS5: reviewer (${tc.suffix}) invalid report must fail closed`
        );
        assert.equal(readRec(revRec.dispatchId).status, 'failed',
          `AC9 / NS5: reviewer (${tc.suffix}) invalid report must close native record as failed`);
        assert.equal(readAllRecords().length, countBefore,
          `AC9 / NS5: reviewer (${tc.suffix}) must create zero sdw_runner.cjs fallback records`);
      }

      // 4. Fixer finish with non-passing verification AND malformed JSON closes native record failed with no retry.
      for (const tc of [
        { suffix: 'failed-verification', content: JSON.stringify({ verification: { passed: false } }) },
        { suffix: 'malformed', content: '{not-valid-json' }
      ]) {
        const fixRunId = `run-ac9-fix-${tc.suffix}`;
        const fixRec = sdwRunner.writeNativeDispatchRecord({
          stateDir, role: 'fixer', agent: 'opencode',
          model: 'opencode-go/beam-contributor', effort: 'high',
          runId: fixRunId, step: 7, timeoutMs: 60000
        });
        stateManager.saveRunState(root, {
          runId: fixRunId,
          specSlug: 'dispatch-demo',
          specPath: '.sdw/specs/dispatch-demo.md',
          baseCommit: gitOut(root, 'rev-parse HEAD'),
          status: 'paused',
          step: 7,
          steps: {
            7: {
              name: 'review',
              status: 'awaiting_review_fix',
              output: { fixerEnvelope: { dispatchId: fixRec.dispatchId, dispatchChannel: 'host-subagent' } }
            }
          }
        });
        const countBefore = readAllRecords().length;
        const badFixPath = path.join(root, `fix-${tc.suffix}.json`);
        fs.writeFileSync(badFixPath, tc.content, 'utf8');
        assert.notEqual(
          sdwRun.cmdReviewFixFinish({ root, runId: fixRunId, evidencePath: badFixPath }),
          0,
          `AC9 / NS5: fixer (${tc.suffix}) invalid evidence must fail closed`
        );
        assert.equal(readRec(fixRec.dispatchId).status, 'failed',
          `AC9 / NS5: fixer (${tc.suffix}) invalid evidence must close native record as failed`);
        assert.equal(readAllRecords().length, countBefore,
          `AC9 / NS5: fixer (${tc.suffix}) must create zero sdw_runner.cjs fallback records`);
      }
    } finally {
      for (const key of hostVars) {
        if (savedEnv[key] === undefined) delete process.env[key];
        else process.env[key] = savedEnv[key];
      }
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('INV3: cli-runner classifyDispatchOutcome watchdog retry, timeout, and recovery semantics remain unchanged', () => {
    const cases = [
      {
        label: 'completed',
        outcome: { kind: 'completed' },
        context: { role: 'implement', attempt: 1, maxRetries: 2 },
        expected: { failureClass: null, recoveryAction: null, status: 'completed', ok: true }
      },
      {
        label: 'completed_unterminated harvests and continues',
        outcome: { kind: 'completed_unterminated' },
        context: { role: 'implement', attempt: 1, maxRetries: 2 },
        expected: { failureClass: 'completed_unterminated', recoveryAction: 'harvest_and_continue', status: 'completed_recovered', ok: true }
      },
      {
        label: 'fatal_non_retryable stops immediately',
        outcome: { kind: 'fatal_non_retryable' },
        context: { role: 'implement', attempt: 1, maxRetries: 2 },
        expected: { failureClass: 'fatal_non_retryable', recoveryAction: 'stop', status: 'failed', ok: false }
      },
      {
        label: 'unexpected_exit_transient retries while attempt <= maxRetries',
        outcome: { kind: 'unexpected_exit_transient' },
        context: { role: 'implement', attempt: 1, maxRetries: 2 },
        expected: { failureClass: 'unexpected_exit_transient', recoveryAction: 'retry', status: 'failed', ok: false }
      },
      {
        label: 'unexpected_exit_transient stops mandatory role after maxRetries',
        outcome: { kind: 'unexpected_exit_transient' },
        context: { role: 'implement', attempt: 3, maxRetries: 2, advisorySkipRoles: ['retro'] },
        expected: { failureClass: 'unexpected_exit_transient', recoveryAction: 'stop', status: 'failed', ok: false }
      },
      {
        label: 'unexpected_exit_transient skips advisory role after maxRetries',
        outcome: { kind: 'unexpected_exit_transient' },
        context: { role: 'retro', attempt: 3, maxRetries: 2, advisorySkipRoles: ['retro'] },
        expected: { failureClass: 'unexpected_exit_transient', recoveryAction: 'skip', status: 'skipped_stale', ok: true }
      },
      {
        label: 'wall_timeout_partial_progress recontinues while attempt <= maxRetries',
        outcome: { kind: 'wall_timeout_partial_progress' },
        context: { role: 'implement', attempt: 1, maxRetries: 2 },
        expected: { failureClass: 'wall_timeout_partial_progress', recoveryAction: 'recontinue', status: 'failed', ok: false }
      },
      {
        label: 'wall_timeout_partial_progress stops after maxRetries',
        outcome: { kind: 'wall_timeout_partial_progress' },
        context: { role: 'implement', attempt: 3, maxRetries: 2 },
        expected: { failureClass: 'wall_timeout_partial_progress', recoveryAction: 'stop', status: 'failed', ok: false }
      }
    ];
    for (const tc of cases) {
      assert.deepEqual(
        sdwRunner.classifyDispatchOutcome(tc.outcome, tc.context),
        tc.expected,
        `INV3: ${tc.label}`
      );
    }
  });

  await t.test('AC10: enableMultiAgent false preserves existing subagent and CLI dispatch behavior with no host-subagent routing and no native dispatch records', () => {
    const hostVars = [...new Set([
      'OPENCODE_SESSION_ID', 'OPENCODE_SESSION', 'ANTIGRAVITY_SESSION_ID', 'ANTIGRAVITY_AGENT',
      'CLAUDECODE', 'CLAUDE_CODE_SESSION', 'CURSOR_TRACE_ID', 'MUSE_SESSION_ID', 'DSH_SESSION_ID',
      ...Object.keys(process.env).filter((k) => /^(?:ANTIGRAVITY_|AGY_|OPENCODE_|CLAUDE_|CURSOR_|GROK_|MUSE_|DSH_)/.test(k))
    ])];
    const savedEnv = {};
    for (const key of hostVars) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
    const root = setupRepo({ git: true });
    try {
      const stateDir = path.join(root, '.sdw', 'state');
      const runnerDir = path.join(stateDir, 'runner');
      const configPath = path.join(root, '.sdw', 'config.json');
      const baseConfig = fs.existsSync(configPath) ? JSON.parse(fs.readFileSync(configPath, 'utf8')) : {};
      const config = {
        ...baseConfig,
        specsDir: '.sdw/specs',
        stateDir: '{projectRoot}/.sdw/state',
        enableMultiAgent: false,
        harness: { adapter: 'auto' },
        worktrees: { enabled: false },
        llmConfig: {
          implement: { model: 'opencode-go/beam-contributor', effort: 'high' },
          judge: { model: 'opencode-go/beam-contributor', effort: 'high' },
          reviewer: { model: 'opencode-go/beam-contributor', effort: 'high' }
        }
      };
      fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8');
      process.env.OPENCODE_SESSION_ID = 'ses-oc-ac10';
      const env = makeTempEnv({ HOME: root, OPENCODE_SESSION_ID: 'ses-oc-ac10' });
      const promptFile = path.join(stateDir, 'ac10.prompt.md');
      fs.mkdirSync(stateDir, { recursive: true });
      fs.writeFileSync(promptFile, '# AC10\n', 'utf8');

      assert.equal(sdwRun.multiAgentDispatchForRole({
        config, targetRoot: root, role: 'implement', promptFile, cwd: root, env
      }), null, 'AC10: multiAgentDispatchForRole must remain null while enableMultiAgent is false');

      assert.equal(reviewRunner.buildReviewerRunnerCommand({
        config, projectRoot: root, promptFile, cwd: root, env
      }), null, 'AC10: buildReviewerRunnerCommand must remain null while enableMultiAgent is false');

      const preflight = sdwRunner.runPreflight({ root, config, env, roles: ['implement', 'judge'] });
      assert.deepEqual(preflight, {
        ok: true, skipped: true, enableMultiAgent: false, checked: [], failures: []
      }, 'AC10: runPreflight must skip cleanly while enableMultiAgent is false');

      const task = { id: 'task-1-impl', title: 'Impl', role: 'implementation', coveredAcs: ['AC10'], targetFiles: ['app.cjs'], dependencies: [] };
      const rendered = implRunner.renderTaskPrompt({
        targetRoot: root,
        specSlug: 'dispatch-demo',
        specPath: '.sdw/specs/dispatch-demo.md',
        runId: 'run-ac10',
        stateDir,
        task,
        specAcs: [{ id: 'AC10', text: 'preserve legacy dispatch' }],
        config,
        env
      });
      const promptText = fs.readFileSync(rendered.promptFileAbs, 'utf8');
      assert.ok(!promptText.includes('## Multi-Agent Dispatch'),
        `AC10: prompt must omit Multi-Agent Dispatch section while enableMultiAgent is false:\n${promptText}`);
      assert.ok(!promptText.includes('host-subagent'),
        `AC10: prompt must not mention host-subagent while enableMultiAgent is false:\n${promptText}`);
      assert.ok(!promptText.includes('sdw_runner.cjs dispatch'),
        `AC10: prompt must omit sdw_runner.cjs dispatch while enableMultiAgent is false:\n${promptText}`);

      const judgeEnv = scoreEval.buildJudgeEnvelope({
        targetRoot: root,
        stateDir,
        slug: 'dispatch-demo',
        runId: 'run-ac10',
        config,
        skillsRoot: path.resolve(__dirname, '..', 'skills'),
        env
      });
      assert.notEqual(judgeEnv.dispatchChannel, 'host-subagent', 'AC10: judge must not route host-subagent');
      assert.equal(judgeEnv.runnerCommand, undefined, 'AC10: judge must omit runnerCommand');
      assert.equal(judgeEnv.dispatchId, undefined, 'AC10: judge must omit native dispatchId');

      assert.equal(pauseAtDispatch(root), 4);
      const state = stateManager.findLatestRunState(root);
      const firstTask = state.steps[4].dispatch.activeTaskId;
      const taskRecord = state.steps[4].tasks[firstTask];
      assert.equal(taskRecord.dispatchChannel, undefined, 'AC10: task state must not record host-subagent channel');
      assert.equal(taskRecord.nativeDispatchId, undefined, 'AC10: task state must not record nativeDispatchId');
      const runnerFiles = fs.existsSync(runnerDir)
        ? fs.readdirSync(runnerDir).filter((n) => n.endsWith('.json'))
        : [];
      assert.deepEqual(runnerFiles, [], 'AC10: zero native dispatch records may be written while enableMultiAgent is false');
    } finally {
      for (const key of hostVars) {
        if (savedEnv[key] === undefined) delete process.env[key];
        else process.env[key] = savedEnv[key];
      }
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('AC11: rendered host-subagent prompts include concrete opencode and antigravity instruction blocks naming model and effort, with generic fallback for other matched hosts', () => {
    const extractDispatchBlock = (promptText) => {
      const idx = promptText.indexOf('## Multi-Agent Dispatch');
      assert.ok(idx >= 0, `AC11: prompt must contain ## Multi-Agent Dispatch section:\n${promptText}`);
      const rest = promptText.slice(idx);
      const nextHeading = rest.indexOf('\n## ', 1);
      return (nextHeading >= 0 ? rest.slice(0, nextHeading) : rest).trim();
    };
    const normalizeBlock = (text, host, model, effort) => String(text || '')
      .split(host).join('<HOST>')
      .split(model).join('<MODEL>')
      .split(effort).join('<EFFORT>')
      .replace(/\s+/g, ' ')
      .trim();

    const cases = [
      {
        label: 'opencode',
        host: 'opencode',
        env: { OPENCODE_SESSION_ID: 'ses-oc-ac11' },
        model: 'opencode-go/beam-contributor',
        effort: 'high'
      },
      {
        label: 'antigravity',
        host: 'antigravity',
        env: { ANTIGRAVITY_CONVERSATION_ID: 'agy-ac11' },
        model: 'gemini-helium-medium',
        effort: 'medium'
      },
      {
        label: 'antigravity-current',
        host: 'antigravity',
        env: { ANTIGRAVITY_CONVERSATION_ID: 'agy-ac11-cur' },
        model: 'current',
        effort: 'high'
      },
      {
        label: 'cursor-fallback',
        host: 'cursor',
        env: { CURSOR_SESSION_ID: 'cur-ac11' },
        model: 'example-model',
        effort: 'high'
      }
    ];

    const blocks = {};
    for (const tc of cases) {
      const ws = makeWorkspace({
        enableMultiAgent: true,
        harness: { adapter: 'auto' },
        worktrees: { enabled: false },
        llmConfig: { implement: { model: tc.model, effort: tc.effort } }
      });
      try {
        const task = { id: 'task-1-impl', title: 'Impl', role: 'implementation', coveredAcs: ['AC11'], targetFiles: ['app.cjs'], dependencies: [] };
        const rendered = implRunner.renderTaskPrompt({
          targetRoot: ws.tmpDir,
          specSlug: '00515-demo',
          specPath: '.sdw/specs/00515-demo.md',
          runId: `run-ac11-${tc.label}`,
          stateDir: ws.stateDir,
          task,
          specAcs: [{ id: 'AC11', text: 'host-native prompt block' }],
          config: ws.config,
          env: makeTempEnv({ HOME: ws.tmpDir, ...tc.env })
        });
        const promptText = fs.readFileSync(rendered.promptFileAbs, 'utf8');
        const block = extractDispatchBlock(promptText);
        assert.ok(block.includes('host-subagent'), `${tc.label}: block must declare host-subagent:\n${block}`);
        assert.ok(!block.includes('sdw_runner.cjs dispatch'), `${tc.label}: block must omit sdw_runner.cjs dispatch:\n${block}`);
        assert.ok(block.includes(tc.model), `${tc.label}: block must name resolved model "${tc.model}":\n${block}`);
        assert.ok(block.includes(tc.effort), `${tc.label}: block must name resolved effort "${tc.effort}":\n${block}`);
        blocks[tc.label] = normalizeBlock(block, tc.host, tc.model, tc.effort);
      } finally {
        fs.rmSync(ws.tmpDir, { recursive: true, force: true });
      }
    }

    assert.notEqual(blocks.opencode, blocks.antigravity,
      `AC11: opencode and antigravity prompts must emit distinct concrete native subagent instruction blocks.\nopencode: ${blocks.opencode}\nantigravity: ${blocks.antigravity}`);
    assert.notEqual(blocks.opencode, blocks['cursor-fallback'],
      `AC11: opencode prompt must emit a concrete block distinct from the generic fallback.\nopencode: ${blocks.opencode}\nfallback: ${blocks['cursor-fallback']}`);
    assert.notEqual(blocks.antigravity, blocks['cursor-fallback'],
      `AC11: antigravity prompt must emit a concrete block distinct from the generic fallback.\nantigravity: ${blocks.antigravity}\nfallback: ${blocks['cursor-fallback']}`);
  });

  await t.test('CR-002: runner preflight, dispatchEnvelope, and sdw-config check fail closed without masking null dispatchChannel', () => {
    const ws = makeWorkspace({
      enableMultiAgent: true,
      harness: { adapter: 'auto' },
      llmConfig: { implement: { model: 'gemini-helium-medium', effort: 'medium' } }
    });
    const fakeBin = path.join(ws.tmpDir, 'fake-bin');
    fs.mkdirSync(fakeBin, { recursive: true });
    const ocName = process.platform === 'win32' ? 'opencode.cmd' : 'opencode';
    fs.writeFileSync(
      path.join(fakeBin, ocName),
      process.platform === 'win32' ? '@echo off\r\necho 1.0.0\r\n' : '#!/bin/sh\necho 1.0.0\n',
      { mode: 0o755 }
    );
    const promptFile = path.join(ws.stateDir, 'cr002.prompt.md');
    fs.writeFileSync(promptFile, '# prompt\n', 'utf8');
    const hostEnv = makeTempEnv({ HOME: ws.tmpDir, PATH: fakeBin, OPENCODE_SESSION_ID: 'ses-oc-cr002' });
    try {
      const preflight = sdwRunner.runPreflight({
        root: ws.tmpDir,
        config: ws.config,
        env: hostEnv,
        roles: ['implement'],
        probe: () => true
      });
      assert.equal(preflight.ok, false, 'CR-002: incompatible host/model must fail preflight');
      assert.equal(preflight.failures.length, 1);
      assert.equal(preflight.failures[0].dispatchChannel, null);
      assert.match(preflight.failures[0].reason, /implement/i);
      assert.match(preflight.failures[0].reason, /opencode/i);
      assert.match(preflight.failures[0].reason, /gemini-helium-medium/i);
      const checkedImpl = preflight.checked.find((c) => c.role === 'implement');
      assert.ok(checkedImpl && checkedImpl.ok === false && checkedImpl.dispatchChannel === null,
        `CR-002: checked entry must preserve dispatchChannel null; got=${JSON.stringify(checkedImpl)}`);

      let spawned = false;
      const explicitRes = sdwRunner.dispatchEnvelope({
        root: ws.tmpDir,
        role: 'implement',
        agent: 'opencode',
        model: 'gemini-helium-medium',
        promptFile,
        cwd: ws.tmpDir,
        env: hostEnv,
        config: ws.config,
        spawnSync: () => { spawned = true; return { status: 0, stdout: '', stderr: '' }; }
      });
      assert.equal(spawned, false, 'CR-002: dispatchEnvelope must not spawn on incompatible host/model');
      assert.equal(explicitRes.ok, false);
      assert.match(explicitRes.error, /implement/i);
      assert.match(explicitRes.error, /opencode/i);
      assert.match(explicitRes.error, /gemini-helium-medium/i);

      // Config-resolved model when --model is omitted (CLI path).
      let spawnedFromConfig = false;
      const configRes = sdwRunner.dispatchEnvelope({
        root: ws.tmpDir,
        role: 'implement',
        agent: 'opencode',
        promptFile,
        cwd: ws.tmpDir,
        env: hostEnv,
        spawnSync: () => { spawnedFromConfig = true; return { status: 0, stdout: '', stderr: '' }; }
      });
      assert.equal(spawnedFromConfig, false, 'CR-002: config-resolved incompatible model must not spawn');
      assert.equal(configRes.ok, false);
      assert.match(configRes.error, /gemini-helium-medium/i);

      // sdw-config check preserves dispatchChannel: null instead of forcing cli-runner.
      const sdwConfigScript = path.resolve(__dirname, '..', 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');
      const checkProc = require('child_process').spawnSync(
        process.execPath,
        [sdwConfigScript, 'check', '--json', '--root', ws.tmpDir],
        { env: hostEnv, encoding: 'utf8' }
      );
      assert.notEqual(checkProc.status, 0, `CR-002: sdw-config check must fail on mismatch; stdout=${checkProc.stdout}`);
      const checkRes = JSON.parse(checkProc.stdout);
      const harnessCheck = (checkRes.checks || []).find((c) => c.name === 'llm_profile_harness');
      assert.equal(checkRes.valid, false, 'CR-002: sdw-config check must report valid: false on mismatch');
      const roleEntry = harnessCheck && harnessCheck.resolvedRoles && harnessCheck.resolvedRoles.find((r) => r.role === 'implement');
      assert.ok(roleEntry, 'CR-002: resolvedRoles must include implement');
      assert.equal(roleEntry.dispatchChannel, null, `CR-002: check must expose dispatchChannel null, got ${JSON.stringify(roleEntry)}`);
    } finally {
      fs.rmSync(ws.tmpDir, { recursive: true, force: true });
    }
  });

  await t.test('CR-003: native and CLI runner record paths stay confined inside stateDir/runner', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cr003-'));
    const stateDir = path.join(tmpDir, '.sdw', 'state');
    const runnerDir = path.join(stateDir, 'runner');
    fs.mkdirSync(runnerDir, { recursive: true });
    const promptFile = path.join(stateDir, 'cr003.prompt.md');
    fs.writeFileSync(promptFile, '# prompt\n', 'utf8');
    try {
      for (const badId of ['../evil-traversal', '..\\evil-win', '..', 'sub/../../escape']) {
        const rec = sdwRunner.writeNativeDispatchRecord({
          stateDir,
          dispatchId: badId,
          role: 'implement',
          agent: 'opencode',
          model: 'opencode-go/beam-contributor',
          runId: 'run-cr003',
          step: 4
        });
        assert.ok(rec, `CR-003: sanitized record must be written inside runner for ${badId}`);
        assert.equal(fs.existsSync(path.join(stateDir, 'evil-traversal.json')), false, 'CR-003: must never write outside runner/');
        assert.equal(fs.existsSync(path.join(stateDir, 'evil-win.json')), false, 'CR-003: must never write outside runner/');
        assert.equal(fs.existsSync(path.join(stateDir, 'escape.json')), false, 'CR-003: must never write outside runner/');
        assert.ok(!/[\\/]/.test(rec.dispatchId) && !rec.dispatchId.includes('..'),
          `CR-003: dispatchId must be sanitized: ${rec.dispatchId}`);
        assert.ok(fs.existsSync(path.join(runnerDir, `${rec.dispatchId}.json`)),
          `CR-003: record must exist inside runner/: ${rec.dispatchId}.json`);
      }

      const cliRes = sdwRunner.dispatchEnvelope({
        root: tmpDir,
        stateDir,
        role: '../evil-role',
        agent: 'opencode',
        model: 'opencode-go/beam-contributor',
        promptFile,
        cwd: tmpDir,
        env: makeTempEnv({ HOME: tmpDir, PATH: '' })
      });
      assert.ok(!/[\\/]/.test(cliRes.dispatchId) && !cliRes.dispatchId.includes('..'),
        `CR-003: makeDispatchId must sanitize role segment: ${cliRes.dispatchId}`);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  await t.test('CR-004: retryable task finish and review fix-finish gates keep native records open for completion on retry', () => {
    const hostVars = [...new Set([
      'OPENCODE_SESSION_ID', 'OPENCODE_SESSION', 'ANTIGRAVITY_SESSION_ID', 'ANTIGRAVITY_AGENT',
      'CLAUDECODE', 'CLAUDE_CODE_SESSION', 'CURSOR_TRACE_ID', 'MUSE_SESSION_ID', 'DSH_SESSION_ID',
      ...Object.keys(process.env).filter((k) => /^(?:ANTIGRAVITY_|AGY_|OPENCODE_|CLAUDE_|CURSOR_|GROK_|MUSE_|DSH_)/.test(k))
    ])];
    const savedEnv = {};
    for (const key of hostVars) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
    const root = setupRepo({ git: true });
    try {
      const stateDir = path.join(root, '.sdw', 'state');
      const runnerDir = path.join(stateDir, 'runner');
      fs.mkdirSync(runnerDir, { recursive: true });
      const configPath = path.join(root, '.sdw', 'config.json');
      const baseConfig = fs.existsSync(configPath) ? JSON.parse(fs.readFileSync(configPath, 'utf8')) : {};
      fs.writeFileSync(configPath, JSON.stringify({
        ...baseConfig,
        specsDir: '.sdw/specs',
        stateDir: '{projectRoot}/.sdw/state',
        enableMultiAgent: true,
        harness: { adapter: 'auto' },
        worktrees: { enabled: false },
        llmConfig: {
          implement: { model: 'opencode-go/beam-contributor', effort: 'high' },
          test: { model: 'opencode-go/beam-contributor', effort: 'high' },
          fixer: { model: 'opencode-go/beam-contributor', effort: 'high' }
        }
      }, null, 2), 'utf8');
      process.env.OPENCODE_SESSION_ID = 'ses-oc-cr004';
      const readRec = (dispatchId) => JSON.parse(fs.readFileSync(path.join(runnerDir, `${dispatchId}.json`), 'utf8'));

      // 1. Task finish retryable failure (!hasChanges) keeps record native_dispatched; valid retry closes completed.
      assert.equal(pauseAtDispatch(root), 4);
      const st = stateManager.findLatestRunState(root);
      const taskId = st.steps[4].dispatch.activeTaskId;
      const taskDispatchId = st.steps[4].tasks[taskId].nativeDispatchId;
      const assignedAcs = st.steps[4].tasks[taskId].coveredAcs || ['AC1'];
      assert.ok(taskDispatchId, 'CR-004: task must have nativeDispatchId');

      const missingEvPath = path.join(root, 'does-not-exist.evidence.json');
      assert.equal(sdwRun.cmdTaskFinish({ root, runId: st.runId, taskId, evidencePath: missingEvPath }), 1);
      assert.equal(readRec(taskDispatchId).status, 'native_dispatched',
        'CR-004: missing evidence file before worker writes it must leave native record open');

      const noChangeEvPath = path.join(root, 'retry-nochange.evidence.json');
      fs.writeFileSync(noChangeEvPath, JSON.stringify({
        taskId,
        status: 'success',
        acIds: assignedAcs,
        filesChanged: ['app.cjs'],
        tests: [],
        summary: 'claimed change without modifying app.cjs'
      }), 'utf8');
      assert.equal(sdwRun.cmdTaskFinish({ root, runId: st.runId, taskId, evidencePath: noChangeEvPath }), 1);
      assert.equal(readRec(taskDispatchId).status, 'native_dispatched',
        'CR-004: retryable !hasChanges task finish must leave native record open');

      // Retryable write-set violation (out-of-set file) keeps record native_dispatched.
      const taskRec = st.steps[4].tasks[taskId];
      if (Array.isArray(taskRec.targetFiles) && taskRec.targetFiles.length > 0) {
        const wsViolationEvPath = path.join(root, 'retry-writeset.evidence.json');
        fs.writeFileSync(wsViolationEvPath, JSON.stringify({
          taskId,
          status: 'success',
          acIds: assignedAcs,
          filesChanged: ['unrelated-outside-fence.cjs'],
          tests: [],
          summary: 'out-of-set file'
        }), 'utf8');
        assert.equal(sdwRun.cmdTaskFinish({ root, runId: st.runId, taskId, evidencePath: wsViolationEvPath }), 1);
        assert.equal(readRec(taskDispatchId).status, 'native_dispatched',
          'CR-004: retryable write-set violation must leave native record open');
      }

      // Subsequent valid finish closes the same dispatchId as completed.
      const goodEv = submitEvidence(root, taskId);
      assert.equal(sdwRun.cmdTaskFinish({ root, runId: st.runId, taskId, evidencePath: goodEv.evidencePath }), 0);
      assert.equal(readRec(taskDispatchId).status, 'completed',
        'CR-004: successful retry after retryable task-finish failures must close record completed');

      // 2. Sibling cmdReviewFixFinish retryable scope violation keeps fixer record native_dispatched.
      const fixRunId = 'run-cr004-fix';
      const fixRec = sdwRunner.writeNativeDispatchRecord({
        stateDir, role: 'fixer', agent: 'opencode',
        model: 'opencode-go/beam-contributor', effort: 'high',
        runId: fixRunId, step: 7, timeoutMs: 60000
      });
      stateManager.saveRunState(root, {
        runId: fixRunId,
        specSlug: 'dispatch-demo',
        specPath: '.sdw/specs/dispatch-demo.md',
        baseCommit: gitOut(root, 'rev-parse HEAD'),
        status: 'paused',
        step: 7,
        steps: {
          7: {
            name: 'review',
            status: 'awaiting_review_fix',
            output: {
              findings: [{ id: 'CR-001', file: 'app.cjs' }],
              codeReview: { round: 1, maxIterations: 3, findings: [{ id: 'CR-001', file: 'app.cjs' }] },
              fixerEnvelope: {
                dispatchId: fixRec.dispatchId,
                dispatchChannel: 'host-subagent',
                targetFiles: ['app.cjs']
              }
            }
          }
        }
      });
      for (const [label, patch] of [
        ['runId mismatch', { runId: 'wrong-run' }],
        ['iteration mismatch', { iteration: 99 }],
        ['findingsFixed subset mismatch', { findingsFixed: ['CR-999'] }]
      ]) {
        const badBindPath = path.join(root, `fix-bind-${label.replace(/\s+/g, '-')}.json`);
        fs.writeFileSync(badBindPath, JSON.stringify({
          runId: fixRunId,
          iteration: 1,
          findingsFixed: ['CR-001'],
          modifiedFiles: ['app.cjs'],
          verification: { passed: true, commands: ['node --check app.cjs'] },
          ...patch
        }), 'utf8');
        assert.equal(sdwRun.cmdReviewFixFinish({ root, runId: fixRunId, evidencePath: badBindPath }), 1);
        assert.equal(readRec(fixRec.dispatchId).status, 'native_dispatched',
          `CR-004 sibling: retryable review fix-finish ${label} must leave native fixer record open`);
      }

      const scopeFixEvPath = path.join(root, 'fix-scope-retry.json');
      fs.writeFileSync(scopeFixEvPath, JSON.stringify({
        runId: fixRunId,
        iteration: 1,
        findingsFixed: ['CR-001'],
        modifiedFiles: ['outside-scope.cjs'],
        verification: { passed: true, commands: ['node --check app.cjs'] }
      }), 'utf8');
      assert.equal(sdwRun.cmdReviewFixFinish({ root, runId: fixRunId, evidencePath: scopeFixEvPath }), 1);
      assert.equal(readRec(fixRec.dispatchId).status, 'native_dispatched',
        'CR-004 sibling: retryable review fix-finish scope violation must leave native fixer record open');
    } finally {
      for (const key of hostVars) {
        if (savedEnv[key] === undefined) delete process.env[key];
        else process.env[key] = savedEnv[key];
      }
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('CR-005: writeNativeDispatchRecord deduplicates identical envelopes and re-emits fresh records when fields change', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cr005-'));
    const stateDir = path.join(tmpDir, '.sdw', 'state');
    try {
      const base = {
        stateDir,
        role: 'judge',
        agent: 'opencode',
        model: 'opencode-go/model-1',
        effort: 'high',
        runId: 'run-cr005',
        step: 5,
        promptFile: 'prompt-v1.md',
        evidenceFile: 'verdict-v1.json',
        timeoutMs: 60000
      };
      const first = sdwRunner.writeNativeDispatchRecord(base);
      const dup = sdwRunner.writeNativeDispatchRecord({ ...base });
      assert.equal(dup.dispatchId, first.dispatchId, 'CR-005: identical re-emit must deduplicate');

      for (const patch of [
        { agent: 'antigravity' },
        { model: 'opencode-go/model-2' },
        { effort: 'low' },
        { promptFile: 'prompt-v2.md' },
        { evidenceFile: 'verdict-v2.json' },
        { timeoutMs: 999999 },
        { dispatchId: 'explicit-different-id' }
      ]) {
        const next = sdwRunner.writeNativeDispatchRecord({ ...base, ...patch });
        assert.notEqual(next.dispatchId, first.dispatchId,
          `CR-005: changing ${Object.keys(patch).join(',')} must write a fresh record instead of returning stale record`);
        for (const [key, val] of Object.entries(patch)) {
          assert.equal(next[key], val, `CR-005: fresh record must persist updated ${key}`);
        }
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  await t.test('CR-006: sanitizedEnv isolates cursor-sdk and cursor prefix families', () => {
    const mixedEnv = {
      PATH: '/usr/bin',
      OPENCODE_SESSION_ID: 'ses-oc',
      CURSOR_TOKEN: 'cur-tok',
      GROK_SESSION: 'grok-ses',
      GROK_TOKEN: 'grok-tok',
      CURSOR_SDK_TOKEN: 'cur-sdk-tok',
      CURSOR_SDK_AGENT_ID: 'sdk-agent-1'
    };
    const sdkEnv = sdwRunner.sanitizedEnv(mixedEnv, 'cursor-sdk');
    assert.equal(sdkEnv.CURSOR_SDK_TOKEN, 'cur-sdk-tok', 'CR-006: cursor-sdk must keep CURSOR_SDK_TOKEN');
    assert.equal(sdkEnv.CURSOR_SDK_AGENT_ID, 'sdk-agent-1', 'CR-006: cursor-sdk must keep CURSOR_SDK_AGENT_ID');
    assert.equal(sdkEnv.CURSOR_TOKEN, undefined, 'CR-006: cursor-sdk must not inherit CURSOR_TOKEN');
    assert.equal(sdkEnv.GROK_SESSION, undefined, 'CR-006: cursor-sdk must not inherit GROK_SESSION');
    assert.equal(sdkEnv.GROK_TOKEN, undefined, 'CR-006: cursor-sdk must not inherit GROK_TOKEN');
    assert.equal(sdkEnv.OPENCODE_SESSION_ID, undefined, 'CR-006: cursor-sdk must not inherit OPENCODE_SESSION_ID');

    const aliasEnv = sdwRunner.sanitizedEnv(mixedEnv, 'cursor-sdk-engine');
    assert.equal(aliasEnv.CURSOR_SDK_TOKEN, 'cur-sdk-tok', 'CR-006: cursor-sdk alias must keep CURSOR_SDK_TOKEN');
    assert.equal(aliasEnv.CURSOR_TOKEN, undefined);

    const cliEnv = sdwRunner.sanitizedEnv(mixedEnv, 'cursor');
    assert.equal(cliEnv.CURSOR_TOKEN, 'cur-tok', 'CR-006: cursor must keep CURSOR_TOKEN');
    assert.equal(cliEnv.GROK_SESSION, 'grok-ses', 'CR-006: cursor/grok must keep GROK_SESSION');
    assert.equal(cliEnv.GROK_TOKEN, 'grok-tok', 'CR-006: cursor/grok must keep GROK_TOKEN');
    assert.equal(cliEnv.CURSOR_SDK_TOKEN, undefined, 'CR-006: cursor must strip CURSOR_SDK_TOKEN');
    assert.equal(cliEnv.CURSOR_SDK_AGENT_ID, undefined, 'CR-006: cursor must strip CURSOR_SDK_AGENT_ID');
    assert.equal(cliEnv.OPENCODE_SESSION_ID, undefined, 'CR-006: cursor must not inherit OPENCODE_SESSION_ID');
  });

  await t.test('00571 AC3 / NS3 / INV3 / INV4: headless claude -p emits role permission modes, --permission-prompts none, conditional --effort, canonical --model, and never bypass flags', () => {
    const harnessAdapters = require('../skills/sdw-run/scripts/harness_adapters.cjs');
    const flagValue = (argv, flag) => (argv.includes(flag) ? argv[argv.indexOf(flag) + 1] : undefined);
    const roleModes = {
      judge: 'plan', reviewer: 'plan', retro: 'plan',
      implement: 'acceptEdits', test: 'acceptEdits', fixer: 'acceptEdits', ship: 'acceptEdits', refine: 'acceptEdits'
    };
    for (const [role, mode] of Object.entries(roleModes)) {
      for (const agent of ['claude-code', 'claude']) {
        const built = sdwRunner.buildDispatchArgv({
          agent, role, model: 'claude-opus-5-5', effort: 'high', promptText: 'do work'
        });
        assert.ok(built, `AC3 ${agent}/${role}: buildDispatchArgv must return an argv`);
        assert.equal(built.binary, 'claude', `AC3 ${agent}/${role}: binary must be claude`);
        assert.deepEqual(built.argv.slice(0, 2), ['-p', 'do work'], `AC3 ${agent}/${role}: must invoke claude -p with prompt`);
        assert.equal(flagValue(built.argv, '--permission-mode'), mode,
          `AC3 ${agent}/${role}: --permission-mode must be ${mode}`);
        assert.equal(flagValue(built.argv, '--permission-prompts'), 'none',
          `INV4 ${agent}/${role}: --permission-prompts must be none`);
        assert.equal(flagValue(built.argv, '--effort'), 'high', `INV3 ${agent}/${role}: --effort high must be emitted`);
        assert.equal(flagValue(built.argv, '--model'), 'claude-opus-5-5',
          `AC3 ${agent}/${role}: canonical --model ID must be kept verbatim`);
        assert.ok(!built.argv.includes('--dangerously-skip-permissions'),
          `INV4 ${agent}/${role}: buildDispatchArgv must never emit --dangerously-skip-permissions`);
      }
      const formatted = harnessAdapters.formatDispatch('claude-code', {
        role, model: 'claude-opus-5-5', effort: 'high', promptContent: 'do work'
      });
      assert.ok(formatted.command.includes(`claude -p "do work"`), `AC3 ${role}: formatDispatch must emit claude -p`);
      assert.ok(formatted.command.includes(`--permission-mode ${mode}`),
        `AC3 ${role}: formatDispatch must emit --permission-mode ${mode}: ${formatted.command}`);
      assert.ok(formatted.command.includes('--permission-prompts none'),
        `INV4 ${role}: formatDispatch must pair --permission-prompts none: ${formatted.command}`);
      assert.ok(formatted.command.includes('--effort high'), `INV3 ${role}: formatDispatch must emit --effort high: ${formatted.command}`);
      assert.ok(formatted.command.includes('--model claude-opus-5-5'),
        `AC3 ${role}: formatDispatch must keep canonical --model: ${formatted.command}`);
      assert.ok(!formatted.command.includes('--dangerously-skip-permissions'),
        `INV4 ${role}: formatDispatch must never emit --dangerously-skip-permissions`);
    }

    for (const effort of [undefined, null, 'default']) {
      const argvOpts = { agent: 'claude-code', role: 'implement', model: 'claude-sonnet-4-5', promptText: 'do work' };
      const ctx = { role: 'implement', model: 'claude-sonnet-4-5', promptContent: 'do work' };
      if (effort !== undefined) {
        argvOpts.effort = effort;
        ctx.effort = effort;
      }
      const built = sdwRunner.buildDispatchArgv(argvOpts);
      assert.ok(!built.argv.includes('--effort'),
        `NS3 buildDispatchArgv effort=${String(effort)}: must not emit --effort`);
      assert.equal(flagValue(built.argv, '--model'), 'claude-sonnet-4-5', 'AC3: canonical --model must remain');
      assert.equal(flagValue(built.argv, '--permission-mode'), 'acceptEdits', 'AC3: role mode must remain');
      assert.equal(flagValue(built.argv, '--permission-prompts'), 'none', 'INV4: prompt denial must remain');
      const formatted = harnessAdapters.formatDispatch('claude-code', ctx);
      assert.ok(!formatted.command.includes('--effort'),
        `NS3 formatDispatch effort=${String(effort)}: must not emit --effort: ${formatted.command}`);
      assert.ok(formatted.command.includes('--permission-prompts none'), 'INV4: formatDispatch must pair --permission-prompts none');
    }
    for (const effort of ['low', 'medium', 'high', 'xhigh', 'max']) {
      const built = sdwRunner.buildDispatchArgv({ agent: 'claude-code', role: 'test', model: 'claude-haiku-5-5', effort, promptText: 'do work' });
      assert.equal(flagValue(built.argv, '--effort'), effort, `INV3 buildDispatchArgv must forward --effort ${effort}`);
      const formatted = harnessAdapters.formatDispatch('claude-code', { role: 'test', model: 'claude-haiku-5-5', effort, promptContent: 'do work' });
      assert.ok(formatted.command.includes(`--effort ${effort}`), `INV3 formatDispatch must forward --effort ${effort}: ${formatted.command}`);
    }
  });

  await t.test('00571 INV1: non-Claude dispatch flags, catalog order, and child env allowlists stay unchanged and never inherit ANTHROPIC_* keys', () => {
    const harnessAdapters = require('../skills/sdw-run/scripts/harness_adapters.cjs');
    const mixedEnv = {
      PATH: '/usr/bin',
      HOME: '/tmp/home',
      ANTHROPIC_API_KEY: 'anthropic-key',
      ANTHROPIC_BASE_URL: 'https://example.invalid',
      ANTHROPIC_MODEL: 'claude-sonnet-4',
      CLAUDECODE: '1',
      CLAUDE_CODE_ENTRYPOINT: 'cli',
      OPENCODE_SESSION_ID: 'ses-oc',
      ANTIGRAVITY_CONVERSATION_ID: 'agy-1',
      DSH_USER_AGENT_SUFFIX: 'dsh-profile/x'
    };
    for (const agent of ['opencode', 'antigravity', 'dsh']) {
      const env = sdwRunner.sanitizedEnv(mixedEnv, agent);
      assert.equal(env.ANTHROPIC_API_KEY, undefined, `INV1 ${agent}: must strip ANTHROPIC_API_KEY`);
      assert.equal(env.ANTHROPIC_BASE_URL, undefined, `INV1 ${agent}: must strip ANTHROPIC_BASE_URL`);
      assert.equal(env.ANTHROPIC_MODEL, undefined, `INV1 ${agent}: must strip ANTHROPIC_MODEL`);
      assert.equal(env.CLAUDECODE, undefined, `INV1 ${agent}: must strip CLAUDECODE`);
      assert.equal(env.CLAUDE_CODE_ENTRYPOINT, undefined, `INV1 ${agent}: must strip CLAUDE_CODE_ENTRYPOINT`);
    }
    assert.equal(harnessAdapters.formatDispatch('opencode', {
      role: 'implement', model: 'opencode-go/beam-contributor', effort: 'high', promptContent: 'do work'
    }).command, 'opencode run -m opencode-go/beam-contributor#high "do work"');
    assert.equal(harnessAdapters.formatDispatch('antigravity', {
      role: 'judge', model: 'gemini-helium-2', effort: 'medium', promptContent: 'do work'
    }).command, 'agy -p "do work" --disable-slash-commands --mode plan --model gemini-helium-2 --effort medium');
    assert.equal(harnessAdapters.formatDispatch('dsh', {
      role: 'judge', promptContent: 'do work'
    }).command, 'dsh headless --permission-mode read-only --approval-policy never "do work"');
    assert.deepEqual(sdwRunner.buildDispatchArgv({
      agent: 'opencode', role: 'implement', model: 'opencode-go/beam-contributor', effort: 'high', promptText: 'do work'
    }).argv, ['run', '--auto', '-m', 'opencode-go/beam-contributor#high', 'do work']);
    assert.deepEqual(sdwRunner.buildDispatchArgv({
      agent: 'antigravity', role: 'judge', model: 'gemini-helium-2', effort: 'medium', promptText: 'do work'
    }).argv, ['-p', 'do work', '--disable-slash-commands', '--mode', 'plan', '--model', 'gemini-helium-2', '--effort', 'medium']);
    assert.deepEqual(sdwRunner.buildDispatchArgv({
      agent: 'dsh', role: 'judge', promptText: 'do work'
    }).argv, ['headless', '--permission-mode', 'read-only', '--approval-policy', 'never', 'do work']);
  });

  await t.test('00571 AC4 / NS4 / INV2: sanitizedEnv for claude-code and alias claude retains exact ANTHROPIC_* allowlist plus CLAUDE_* and strips unrelated and foreign vars', () => {
    const allowedAnthropic = [
      'ANTHROPIC_API_KEY',
      'ANTHROPIC_AUTH_TOKEN',
      'ANTHROPIC_BASE_URL',
      'ANTHROPIC_CUSTOM_HEADERS',
      'ANTHROPIC_MODEL',
      'ANTHROPIC_SMALL_FAST_MODEL',
      'ANTHROPIC_DEFAULT_OPUS_MODEL',
      'ANTHROPIC_DEFAULT_SONNET_MODEL',
      'ANTHROPIC_DEFAULT_HAIKU_MODEL',
      'ANTHROPIC_DEFAULT_FABLE_MODEL'
    ];
    const mixedEnv = {
      PATH: '/usr/bin',
      HOME: '/tmp/home',
      CLAUDE_CODE_ENTRYPOINT: 'cli',
      CLAUDE_CODE_SESSION_ID: 'ses-claude-allow',
      OPENCODE_SESSION_ID: 'ses-oc-foreign',
      OPENCODE_API_KEY: 'placeholder-oc',
      ANTIGRAVITY_CONVERSATION_ID: 'agy-foreign',
      DSH_HOME: '/tmp/dsh-foreign',
      DSH_USER_AGENT_SUFFIX: 'dsh-foreign',
      ANTHROPIC_UNRELATED_SECRET: 'placeholder-unrelated',
      UNRELATED_SECRET: 'placeholder-other',
      NODE_TEST_CONTEXT: 'child-v8'
    };
    for (const key of allowedAnthropic) {
      mixedEnv[key] = `present-${key}`;
    }

    for (const agent of ['claude-code', 'claude']) {
      const out = sdwRunner.sanitizedEnv(mixedEnv, agent);
      assert.equal(out.PATH, '/usr/bin', `AC4 ${agent}: PATH must be preserved from ENV_ALLOWLIST`);
      assert.equal(out.HOME, '/tmp/home', `AC4 ${agent}: HOME must be preserved from ENV_ALLOWLIST`);
      assert.equal(Object.prototype.hasOwnProperty.call(out, 'CLAUDE_CODE_ENTRYPOINT'), true,
        `AC4 ${agent}: CLAUDE_* prefix var CLAUDE_CODE_ENTRYPOINT must be retained`);
      assert.equal(Object.prototype.hasOwnProperty.call(out, 'CLAUDE_CODE_SESSION_ID'), true,
        `AC4 ${agent}: CLAUDE_* prefix var CLAUDE_CODE_SESSION_ID must be retained`);
      for (const key of allowedAnthropic) {
        assert.equal(Object.prototype.hasOwnProperty.call(out, key), true,
          `AC4 ${agent}: allowlisted key ${key} must be retained`);
      }
      for (const strippedKey of [
        'ANTHROPIC_UNRELATED_SECRET',
        'OPENCODE_SESSION_ID',
        'OPENCODE_API_KEY',
        'ANTIGRAVITY_CONVERSATION_ID',
        'DSH_HOME',
        'DSH_USER_AGENT_SUFFIX',
        'UNRELATED_SECRET',
        'NODE_TEST_CONTEXT'
      ]) {
        assert.equal(out[strippedKey], undefined,
          `NS4 ${agent}: key ${strippedKey} must be stripped`);
      }
      const leakedAnthropic = Object.keys(out).filter(
        (key) => key.startsWith('ANTHROPIC_') && !allowedAnthropic.includes(key)
      );
      assert.deepEqual(leakedAnthropic, [],
        `INV2 ${agent}: only exact allowlisted ANTHROPIC_* keys may pass through`);
    }

    for (const nonClaude of ['opencode', 'antigravity', 'dsh']) {
      const out = sdwRunner.sanitizedEnv(mixedEnv, nonClaude);
      const anthropicKeys = Object.keys(out).filter((key) => key.startsWith('ANTHROPIC_'));
      assert.deepEqual(anthropicKeys, [],
        `NS4 / INV1 ${nonClaude}: non-Claude child env must strip all ANTHROPIC_* keys`);
    }
  });

  await t.test('00572 AC1/AC2/AC3/NS1/NS2: task next reloads primary-root .sdw/config.json under useWorktrees: true, emits one-line notice on change, persists lastConfigDigest, and stays silent when unchanged', () => {
    const captureStdout = (fn) => {
      const lines = [];
      const origLog = console.log;
      console.log = (...args) => { lines.push(args.join(' ')); };
      try {
        return { code: fn(), lines };
      } finally {
        console.log = origLog;
      }
    };

    const root = setupRepo({ git: true });
    try {
      const cfgPath = path.join(root, '.sdw', 'config.json');
      const writeCfg = (cfg) => fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');
      writeCfg({
        specsDir: '{projectRoot}/.sdw/specs',
        useWorktrees: true,
        activeProfile: 'baseline',
        enableMultiAgent: false,
        runner: { idleTimeoutMs: 300000 },
        profiles: {
          baseline: {
            implement: { model: 'current', effort: 'low' },
            test: { model: 'current', effort: 'low' }
          },
          updated: {
            implement: { model: 'current', effort: 'high' },
            test: { model: 'current', effort: 'high' }
          }
        },
        llmConfig: {
          implement: { model: 'current', effort: 'low' },
          test: { model: 'current', effort: 'low' }
        }
      });
      execSync('git add .sdw/config.json && git commit -qm "baseline config"', { cwd: root, stdio: 'ignore' });

      assert.equal(pauseAtDispatch(root), 4);
      const initialState = stateManager.findLatestRunState(root);
      const runId = initialState.runId;
      assert.equal(typeof initialState.lastConfigDigest, 'string', 'AC2: run state must persist lastConfigDigest at creation');
      assert.ok(initialState.lastConfigDigest.length > 0, 'AC2: initial lastConfigDigest must be non-empty');
      const digest1 = initialState.lastConfigDigest;

      // Finish task-1 from its worktree.
      const task1 = initialState.steps[4].dispatch.activeTaskId;
      const wt1 = path.join(root, '.sdw', 'worktrees', runId, task1);
      fs.appendFileSync(path.join(wt1, 'app.cjs'), `// ${task1} work\n`, 'utf8');
      const ev1 = path.join(root, `${task1}.evidence.json`);
      fs.writeFileSync(ev1, JSON.stringify({
        taskId: task1,
        status: 'success',
        acIds: [(initialState.dagTasks.find((task) => task.id === task1) || initialState.dagTasks[0]).coveredAcs[0]],
        filesChanged: ['app.cjs'],
        tests: [],
        summary: `${task1} done`
      }, null, 2), 'utf8');
      const finish1 = captureStdout(() => sdwRun.cmdTaskFinish({ root, runId, taskId: task1, evidencePath: ev1 }));
      assert.equal(finish1.code, 0, 'task-1 finish must succeed');
      assert.equal(
        finish1.lines.filter((l) => /config\.json reloaded/.test(l)).length,
        0,
        'AC3/NS2: unchanged config at task finish must emit no reload notice'
      );

      // AC1/AC2/NS1: edit primary .sdw/config.json WITHOUT committing while useWorktrees: true.
      writeCfg({
        specsDir: '{projectRoot}/.sdw/specs',
        useWorktrees: true,
        activeProfile: 'updated',
        enableMultiAgent: false,
        runner: { idleTimeoutMs: 12345 },
        profiles: {
          baseline: {
            implement: { model: 'current', effort: 'low' },
            test: { model: 'current', effort: 'low' }
          },
          updated: {
            implement: { model: 'current', effort: 'high' },
            test: { model: 'current', effort: 'high' }
          }
        },
        llmConfig: {
          implement: { model: 'current', effort: 'high' },
          test: { model: 'current', effort: 'high' }
        }
      });

      const next2 = captureStdout(() => sdwRun.cmdTaskNext({ root, runId }));
      assert.equal(next2.code, 0, 'task-2 dispatch must succeed after valid primary-root edit');
      const reloadNotices2 = next2.lines.filter((l) => /config\.json reloaded/.test(l));
      assert.equal(reloadNotices2.length, 1, `AC2: expected exactly 1 reload notice on change, got: ${JSON.stringify(reloadNotices2)}`);
      assert.match(reloadNotices2[0], /^\[sdw-run\] config\.json reloaded \(changed: .+\)\.$/,
        `AC2: reload notice must match single-line contract, got: ${reloadNotices2[0]}`);
      assert.match(reloadNotices2[0], /activeProfile|runner|llmConfig|implement|test/,
        `AC2: reload notice must name changed keys or roles, got: ${reloadNotices2[0]}`);

      const state2 = stateManager.loadRunState(root, runId);
      assert.equal(typeof state2.lastConfigDigest, 'string', 'AC2: updated lastConfigDigest must be persisted');
      assert.notEqual(state2.lastConfigDigest, digest1, 'AC2: lastConfigDigest must change when reloadable config changes');
      const digest2 = state2.lastConfigDigest;

      // AC3/NS2: unchanged config across task-2 finish and task-3 next must emit no notice and keep digest unchanged.
      const task2 = state2.steps[4].dispatch.activeTaskId;
      const wt2 = path.join(root, '.sdw', 'worktrees', runId, task2);
      fs.appendFileSync(path.join(wt2, 'app.cjs'), `// ${task2} work\n`, 'utf8');
      const ev2 = path.join(root, `${task2}.evidence.json`);
      fs.writeFileSync(ev2, JSON.stringify({
        taskId: task2,
        status: 'success',
        acIds: [(state2.dagTasks.find((task) => task.id === task2) || state2.dagTasks[0]).coveredAcs[0]],
        filesChanged: ['app.cjs'],
        tests: [],
        summary: `${task2} done`
      }, null, 2), 'utf8');
      const finish2 = captureStdout(() => sdwRun.cmdTaskFinish({ root, runId, taskId: task2, evidencePath: ev2 }));
      assert.equal(finish2.code, 0, 'task-2 finish must succeed');
      assert.equal(
        finish2.lines.filter((l) => /config\.json reloaded/.test(l)).length,
        0,
        'AC3/NS2: unchanged config at task-2 finish must emit no reload notice'
      );

      const next3 = captureStdout(() => sdwRun.cmdTaskNext({ root, runId }));
      assert.equal(next3.code, 0, 'task-3 dispatch must succeed');
      assert.equal(
        next3.lines.filter((l) => /config\.json reloaded/.test(l)).length,
        0,
        'AC3/NS2: unchanged config at task-3 next must emit no reload notice'
      );
      const state3 = stateManager.loadRunState(root, runId);
      assert.equal(state3.lastConfigDigest, digest2, 'AC3/NS2: unchanged config must leave persisted lastConfigDigest unchanged');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('00572 AC4/NS3/NS4: boundary reload fails closed (exit 1) on malformed JSON, schema-invalid runner timeout, and incompatible (model, agent) binding without dispatching or mutating task state, and recovers after fix', () => {
    const captureOut = (fn) => {
      const lines = [];
      const origLog = console.log;
      const origErr = console.error;
      console.log = (...args) => { lines.push(args.join(' ')); };
      console.error = (...args) => { lines.push(args.join(' ')); };
      try {
        return { code: fn(), output: lines.join('\n') };
      } finally {
        console.log = origLog;
        console.error = origErr;
      }
    };

    const root = setupRepo({ git: true });
    try {
      const cfgPath = path.join(root, '.sdw', 'config.json');
      const writeRaw = (text) => fs.writeFileSync(cfgPath, text, 'utf8');
      const baseCfg = {
        specsDir: '{projectRoot}/.sdw/specs',
        useWorktrees: true,
        activeProfile: 'baseline',
        enableMultiAgent: false,
        runner: { idleTimeoutMs: 300000 },
        profiles: {
          baseline: {
            implement: { model: 'current', effort: 'low' },
            test: { model: 'current', effort: 'low' }
          }
        },
        llmConfig: {
          implement: { model: 'current', effort: 'low' },
          test: { model: 'current', effort: 'low' }
        }
      };
      writeRaw(JSON.stringify(baseCfg, null, 2));
      execSync('git add .sdw/config.json && git commit -qm "baseline config"', { cwd: root, stdio: 'ignore' });

      assert.equal(pauseAtDispatch(root), 4);
      const initialState = stateManager.findLatestRunState(root);
      const runId = initialState.runId;
      const task1 = initialState.steps[4].dispatch.activeTaskId;
      const wt1 = path.join(root, '.sdw', 'worktrees', runId, task1);
      fs.appendFileSync(path.join(wt1, 'app.cjs'), `// ${task1} work\n`, 'utf8');
      const ev1 = path.join(root, `${task1}.evidence.json`);
      fs.writeFileSync(ev1, JSON.stringify({
        taskId: task1,
        status: 'success',
        acIds: [(initialState.dagTasks.find((task) => task.id === task1) || initialState.dagTasks[0]).coveredAcs[0]],
        filesChanged: ['app.cjs'],
        tests: [],
        summary: `${task1} done`
      }, null, 2), 'utf8');
      assert.equal(sdwRun.cmdTaskFinish({ root, runId, taskId: task1, evidencePath: ev1 }), 0);

      const stateBefore = stateManager.loadRunState(root, runId);
      const activeBefore = stateBefore.steps[4].dispatch.activeTaskId;
      const digestBefore = stateBefore.lastConfigDigest;

      // NS3 (AC4): malformed JSON fails closed without fallback or dispatch.
      writeRaw('{ invalid json');
      const badJson = captureOut(() => sdwRun.cmdTaskNext({ root, runId }));
      assert.equal(badJson.code, 1, `AC4/NS3: malformed JSON must exit 1, got ${badJson.code}: ${badJson.output}`);
      assert.match(badJson.output, /json|parse|syntax|invalid/i, `AC4/NS3: error output must name JSON parse error, got: ${badJson.output}`);
      const afterBadJson = stateManager.loadRunState(root, runId);
      assert.equal(afterBadJson.steps[4].dispatch.activeTaskId, activeBefore, 'AC4/NS3: malformed JSON must not dispatch next task');
      assert.equal(afterBadJson.lastConfigDigest, digestBefore, 'AC4/NS3: malformed JSON must not mutate lastConfigDigest');

      // NS4 (AC4): schema-invalid runner timeout fails closed without dispatch.
      writeRaw(JSON.stringify({ ...baseCfg, runner: { idleTimeoutMs: -500 } }, null, 2));
      const badSchema = captureOut(() => sdwRun.cmdTaskNext({ root, runId }));
      assert.equal(badSchema.code, 1, `AC4/NS4: schema-invalid runner timeout must exit 1, got ${badSchema.code}: ${badSchema.output}`);
      assert.match(badSchema.output, /runner|idleTimeoutMs|positive|schema|invalid/i, `AC4/NS4: error output must name schema/runner error, got: ${badSchema.output}`);
      const afterBadSchema = stateManager.loadRunState(root, runId);
      assert.equal(afterBadSchema.steps[4].dispatch.activeTaskId, activeBefore, 'AC4/NS4: schema-invalid config must not dispatch next task');
      assert.equal(afterBadSchema.lastConfigDigest, digestBefore, 'AC4/NS4: schema-invalid config must not mutate lastConfigDigest');

      // NS4 (AC4): incompatible (model, agent) binding fails closed before prompt writes / dispatch.
      writeRaw(JSON.stringify({
        ...baseCfg,
        enableMultiAgent: true,
        activeProfile: 'bad',
        profiles: {
          baseline: baseCfg.profiles.baseline,
          bad: {
            implement: { model: 'gemini-3.1-pro', effort: 'high', agent: 'claude' },
            test: { model: 'gemini-3.1-pro', effort: 'high', agent: 'claude' }
          }
        },
        llmConfig: {
          implement: { model: 'gemini-3.1-pro', effort: 'high', agent: 'claude' },
          test: { model: 'gemini-3.1-pro', effort: 'high', agent: 'claude' }
        }
      }, null, 2));
      const badCompat = captureOut(() => sdwRun.cmdTaskNext({ root, runId }));
      assert.equal(badCompat.code, 1, `AC4/NS4: incompatible (model, agent) binding must exit 1, got ${badCompat.code}: ${badCompat.output}`);
      assert.match(badCompat.output, /incompatible|agent|model|claude|gemini/i, `AC4/NS4: error output must name compatibility error, got: ${badCompat.output}`);
      const afterBadCompat = stateManager.loadRunState(root, runId);
      assert.equal(afterBadCompat.steps[4].dispatch.activeTaskId, activeBefore, 'AC4/NS4: incompatible binding must not dispatch next task');

      // Multi-attempt recovery: fixing .sdw/config.json allows task next to succeed cleanly.
      writeRaw(JSON.stringify(baseCfg, null, 2));
      const recovered = captureOut(() => sdwRun.cmdTaskNext({ root, runId }));
      assert.equal(recovered.code, 0, `AC4 recovery: valid config after failures must exit 0, got ${recovered.code}: ${recovered.output}`);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('00572 AC5/NS5/NS6/INV2: mid-run edits preserve locked snapshots (mode, verification, dag), leave in-flight task untouched, and establish legacy baseline silently', () => {
    const captureOut = (fn) => {
      const lines = [];
      const origLog = console.log;
      console.log = (...args) => { lines.push(args.join(' ')); };
      try {
        return { code: fn(), lines };
      } finally {
        console.log = origLog;
      }
    };

    const root = setupRepo({ git: true });
    try {
      const cfgPath = path.join(root, '.sdw', 'config.json');
      const writeCfg = (cfg) => fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');
      writeCfg({
        specsDir: '{projectRoot}/.sdw/specs',
        useWorktrees: true,
        activeProfile: 'baseline',
        enableMultiAgent: false,
        runner: { idleTimeoutMs: 300000 },
        verification: { testScope: 'affected' },
        dag: { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 },
        turboGuardrailMaxAcs: 6,
        turboGuardrailMaxTargetFiles: 4,
        profiles: {
          baseline: {
            implement: { model: 'current', effort: 'low' },
            test: { model: 'current', effort: 'low' }
          },
          updated: {
            implement: { model: 'current', effort: 'high' },
            test: { model: 'current', effort: 'high' }
          }
        },
        llmConfig: {
          implement: { model: 'current', effort: 'low' },
          test: { model: 'current', effort: 'low' }
        }
      });
      execSync('git add .sdw/config.json && git commit -qm "baseline config"', { cwd: root, stdio: 'ignore' });

      assert.equal(pauseAtDispatch(root), 4);
      const state1 = stateManager.findLatestRunState(root);
      const runId = state1.runId;
      const lockedMode = structuredClone(state1.mode);
      const lockedVerification = structuredClone(state1.verification);
      const lockedDag = structuredClone(state1.dag);
      const inFlightTaskId = state1.steps[4].dispatch.activeTaskId;
      const inFlightPromptPath = state1.steps[4].dispatch.activePromptPath || null;
      const inFlightPromptBefore = inFlightPromptPath && fs.existsSync(inFlightPromptPath)
        ? fs.readFileSync(inFlightPromptPath, 'utf8')
        : null;

      // NS5 / NS6 / INV2: edit both reloadable and locked-snapshot keys while task-1 is in flight.
      writeCfg({
        specsDir: '{projectRoot}/.sdw/specs',
        useWorktrees: true,
        activeProfile: 'updated',
        enableMultiAgent: false,
        runner: { idleTimeoutMs: 54321 },
        verification: { testScope: 'full' },
        dag: { maxUnits: 99, maxAcsPerUnit: 99, maxFilesPerUnit: 99 },
        turboGuardrailMaxAcs: 99,
        turboGuardrailMaxTargetFiles: 99,
        profiles: {
          baseline: {
            implement: { model: 'current', effort: 'low' },
            test: { model: 'current', effort: 'low' }
          },
          updated: {
            implement: { model: 'current', effort: 'high' },
            test: { model: 'current', effort: 'high' }
          }
        },
        llmConfig: {
          implement: { model: 'current', effort: 'high' },
          test: { model: 'current', effort: 'high' }
        }
      });

      // In-flight task envelope and prompt must remain untouched.
      const stateWhileInFlight = stateManager.loadRunState(root, runId);
      assert.equal(stateWhileInFlight.steps[4].dispatch.activeTaskId, inFlightTaskId, 'AC5/NS5: in-flight task id must stay untouched');
      if (inFlightPromptBefore !== null) {
        assert.equal(fs.readFileSync(inFlightPromptPath, 'utf8'), inFlightPromptBefore, 'AC5/NS5: in-flight prompt must stay untouched');
      }

      // Complete task-1 and advance to task-2.
      const wt1 = path.join(root, '.sdw', 'worktrees', runId, inFlightTaskId);
      fs.appendFileSync(path.join(wt1, 'app.cjs'), `// ${inFlightTaskId} work\n`, 'utf8');
      const ev1 = path.join(root, `${inFlightTaskId}.evidence.json`);
      fs.writeFileSync(ev1, JSON.stringify({
        taskId: inFlightTaskId,
        status: 'success',
        acIds: [(state1.dagTasks.find((task) => task.id === inFlightTaskId) || state1.dagTasks[0]).coveredAcs[0]],
        filesChanged: ['app.cjs'],
        tests: [],
        summary: `${inFlightTaskId} done`
      }, null, 2), 'utf8');
      assert.equal(sdwRun.cmdTaskFinish({ root, runId, taskId: inFlightTaskId, evidencePath: ev1 }), 0);

      const next2 = captureOut(() => sdwRun.cmdTaskNext({ root, runId }));
      assert.equal(next2.code, 0, 'task-2 dispatch must succeed after locked-key edits');

      const state2 = stateManager.loadRunState(root, runId);
      assert.deepEqual(state2.mode, lockedMode, 'AC5/NS6/INV2: state.mode snapshot must stay locked');
      assert.deepEqual(state2.verification, lockedVerification, 'AC5/NS6/INV2: state.verification snapshot must stay locked');
      assert.deepEqual(state2.dag, lockedDag, 'AC5/NS6/INV2: state.dag snapshot must stay locked');

      // Legacy run state without lastConfigDigest establishes baseline silently.
      delete state2.lastConfigDigest;
      delete state2.lastConfigSnapshot;
      stateManager.saveRunState(root, state2);
      const task2 = state2.steps[4].dispatch.activeTaskId;
      const wt2 = path.join(root, '.sdw', 'worktrees', runId, task2);
      fs.appendFileSync(path.join(wt2, 'app.cjs'), `// ${task2} work\n`, 'utf8');
      const ev2 = path.join(root, `${task2}.evidence.json`);
      fs.writeFileSync(ev2, JSON.stringify({
        taskId: task2,
        status: 'success',
        acIds: [(state2.dagTasks.find((task) => task.id === task2) || state2.dagTasks[0]).coveredAcs[0]],
        filesChanged: ['app.cjs'],
        tests: [],
        summary: `${task2} done`
      }, null, 2), 'utf8');
      assert.equal(sdwRun.cmdTaskFinish({ root, runId, taskId: task2, evidencePath: ev2 }), 0);
      const nextLegacy = captureOut(() => sdwRun.cmdTaskNext({ root, runId }));
      assert.equal(nextLegacy.code, 0, 'legacy state without lastConfigDigest must succeed');
      assert.equal(
        nextLegacy.lines.filter((l) => /config\.json reloaded/.test(l)).length,
        0,
        'legacy state without lastConfigDigest must establish baseline silently'
      );
      const stateAfterLegacy = stateManager.loadRunState(root, runId);
      assert.equal(typeof stateAfterLegacy.lastConfigDigest, 'string', 'legacy state must record lastConfigDigest on first reload');
      assert.ok(stateAfterLegacy.lastConfigDigest.length > 0, 'legacy state recorded lastConfigDigest must be non-empty');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('CR-001: reload notice goes to stderr under --json so stdout stays valid JSON, and to stdout otherwise', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00572-cr001-'));
    try {
      fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
      const cfg = {
        specsDir: '{projectRoot}/.sdw/specs',
        activeProfile: 'baseline',
        enableMultiAgent: false,
        runner: { idleTimeoutMs: 12345 },
        profiles: { baseline: { implement: { model: 'current', effort: 'low' } } },
        llmConfig: { implement: { model: 'current', effort: 'low' } }
      };
      fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify(cfg, null, 2), 'utf8');
      const priorSnapshot = sdwRun.reloadableSnapshotFromConfig({ ...cfg, runner: { idleTimeoutMs: 300000 } });
      const run = (options) => {
        const state = { lastConfigDigest: 'prior-digest-cr001', lastConfigSnapshot: priorSnapshot };
        const out = [];
        const err = [];
        const origLog = console.log;
        const origErr = console.error;
        console.log = (...a) => { out.push(a.join(' ')); };
        console.error = (...a) => { err.push(a.join(' ')); };
        try {
          sdwRun.reloadConfigAtBoundary({ targetRoot: root, options, state, roles: ['implement'] });
        } finally {
          console.log = origLog;
          console.error = origErr;
        }
        return { out, err, digest: state.lastConfigDigest };
      };
      const jsonRun = run({ json: true });
      assert.equal(jsonRun.out.filter((l) => /config\.json reloaded/.test(l)).length, 0,
        'CR-001: --json reload notice must not appear on stdout');
      assert.match(jsonRun.err.join('\n'), /\[sdw-run\] config\.json reloaded \(changed: [^)]+\)\./,
        `CR-001: --json reload notice must go to stderr, got: ${JSON.stringify(jsonRun.err)}`);
      assert.notEqual(jsonRun.digest, 'prior-digest-cr001', 'CR-001: digest must update on reloadable change');
      const plainRun = run({});
      assert.match(plainRun.out.join('\n'), /config\.json reloaded/,
        'CR-001: non-JSON reload notice stays on stdout');
      assert.equal(plainRun.err.filter((l) => /config\.json reloaded/.test(l)).length, 0,
        'CR-001: non-JSON reload notice must not appear on stderr');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('CR-002: boundary reload schema-validates the raw file, so a schema-invalid non-reloadable edit fails closed even with a stale entry-time baseConfig', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00572-cr002-'));
    try {
      fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
      const cfgPath = path.join(root, '.sdw', 'config.json');
      const valid = {
        specsDir: '{projectRoot}/.sdw/specs',
        activeProfile: 'baseline',
        enableMultiAgent: false,
        scoreMin: 9,
        runner: { idleTimeoutMs: 300000 },
        profiles: { baseline: { judge: { model: 'current', effort: 'low' } } },
        llmConfig: { judge: { model: 'current', effort: 'low' } }
      };
      fs.writeFileSync(cfgPath, JSON.stringify(valid, null, 2), 'utf8');
      const staleBase = sdwRun.resolveDispatchConfig(root, {}, null);
      fs.writeFileSync(cfgPath, JSON.stringify({ ...valid, scoreMin: 99, runner: { idleTimeoutMs: 12345 } }, null, 2), 'utf8');
      const state = { lastConfigDigest: 'prior-digest-cr002', lastConfigSnapshot: null };
      assert.throws(
        () => sdwRun.reloadConfigAtBoundary({ targetRoot: root, options: {}, state, baseConfig: staleBase, roles: ['judge'] }),
        /scoreMin/,
        'CR-002: schema-invalid non-reloadable scoreMin must fail the boundary despite stale baseConfig'
      );
      assert.equal(state.lastConfigDigest, 'prior-digest-cr002', 'CR-002: failed reload must not mutate lastConfigDigest');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('CR-003: boundary reload with roles null or empty (task-finish gate entry shape) still fails closed on an incompatible binding', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00572-cr003-'));
    try {
      fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
      fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
        specsDir: '{projectRoot}/.sdw/specs',
        enableMultiAgent: true,
        activeProfile: 'bad',
        profiles: { bad: { implement: { model: 'gemini-3.1-pro', effort: 'high', agent: 'claude' } } },
        llmConfig: { implement: { model: 'gemini-3.1-pro', effort: 'high', agent: 'claude' } },
        runner: { idleTimeoutMs: 300000 }
      }, null, 2), 'utf8');
      for (const roles of [null, []]) {
        const state = { lastConfigDigest: 'prior-digest-cr003', lastConfigSnapshot: null };
        assert.throws(
          () => sdwRun.reloadConfigAtBoundary({ targetRoot: root, options: {}, state, roles }),
          /incompatible \(model, agent\) binding/,
          `CR-003: roles=${JSON.stringify(roles)} must fail closed on incompatible binding`
        );
        assert.equal(state.lastConfigDigest, 'prior-digest-cr003', 'CR-003: failed reload must not mutate lastConfigDigest');
      }
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('CR-003: task finish post-task gate entry fails closed on an incompatible binding instead of completing Step 4', () => {
    const captureOut = (fn) => {
      const lines = [];
      const origLog = console.log;
      const origErr = console.error;
      console.log = (...a) => { lines.push(a.join(' ')); };
      console.error = (...a) => { lines.push(a.join(' ')); };
      try {
        return { code: fn(), output: lines.join('\n') };
      } finally {
        console.log = origLog;
        console.error = origErr;
      }
    };
    const root = setupRepo({ git: true });
    try {
      const cfgPath = path.join(root, '.sdw', 'config.json');
      const baseCfg = {
        specsDir: '{projectRoot}/.sdw/specs',
        useWorktrees: true,
        activeProfile: 'baseline',
        enableMultiAgent: false,
        runner: { idleTimeoutMs: 300000 },
        profiles: { baseline: { implement: { model: 'current', effort: 'low' }, test: { model: 'current', effort: 'low' } } },
        llmConfig: { implement: { model: 'current', effort: 'low' }, test: { model: 'current', effort: 'low' } }
      };
      fs.writeFileSync(cfgPath, JSON.stringify(baseCfg, null, 2), 'utf8');
      execSync('git add .sdw/config.json && git commit -qm "baseline config"', { cwd: root, stdio: 'ignore' });
      assert.equal(pauseAtDispatch(root), 4);
      const initialState = stateManager.findLatestRunState(root);
      const runId = initialState.runId;
      const finishTask = (taskId) => {
        const wt = path.join(root, '.sdw', 'worktrees', runId, taskId);
        fs.appendFileSync(path.join(wt, 'app.cjs'), `// ${taskId} work\n`, 'utf8');
        const st = stateManager.loadRunState(root, runId);
        const ev = path.join(root, `${taskId}.evidence.json`);
        fs.writeFileSync(ev, JSON.stringify({
          taskId,
          status: 'success',
          acIds: [(st.dagTasks.find((task) => task.id === taskId) || st.dagTasks[0]).coveredAcs[0]],
          filesChanged: ['app.cjs'],
          tests: [],
          summary: `${taskId} done`
        }, null, 2), 'utf8');
        return captureOut(() => sdwRun.cmdTaskFinish({ root, runId, taskId, evidencePath: ev }));
      };
      let current = initialState.steps[4].dispatch.activeTaskId;
      for (let i = 0; i < 3; i += 1) {
        assert.equal(finishTask(current).code, 0, `CR-003 setup: finish ${current} must succeed`);
        assert.equal(captureOut(() => sdwRun.cmdTaskNext({ root, runId })).code, 0, 'CR-003 setup: next dispatch must succeed');
        current = stateManager.loadRunState(root, runId).steps[4].dispatch.activeTaskId;
      }
      const digestBefore = stateManager.loadRunState(root, runId).lastConfigDigest;
      fs.writeFileSync(cfgPath, JSON.stringify({
        ...baseCfg,
        enableMultiAgent: true,
        activeProfile: 'bad',
        profiles: {
          baseline: baseCfg.profiles.baseline,
          bad: {
            implement: { model: 'gemini-3.1-pro', effort: 'high', agent: 'claude' },
            test: { model: 'gemini-3.1-pro', effort: 'high', agent: 'claude' }
          }
        },
        llmConfig: {
          implement: { model: 'gemini-3.1-pro', effort: 'high', agent: 'claude' },
          test: { model: 'gemini-3.1-pro', effort: 'high', agent: 'claude' }
        }
      }, null, 2), 'utf8');
      const wt = path.join(root, '.sdw', 'worktrees', runId, current);
      fs.appendFileSync(path.join(wt, 'app.cjs'), `// ${current} work\n`, 'utf8');
      const st = stateManager.loadRunState(root, runId);
      const ev = path.join(root, `${current}.evidence.json`);
      fs.writeFileSync(ev, JSON.stringify({
        taskId: current,
        status: 'success',
        acIds: [(st.dagTasks.find((task) => task.id === current) || st.dagTasks[0]).coveredAcs[0]],
        filesChanged: ['app.cjs'],
        tests: [],
        summary: `${current} done`
      }, null, 2), 'utf8');
      const lastFinish = captureOut(() => sdwRun.cmdTaskFinish({ root, runId, taskId: current, evidencePath: ev }));
      assert.equal(lastFinish.code, 1, `CR-003: task finish gate entry must exit 1 on incompatible binding, got ${lastFinish.code}: ${lastFinish.output}`);
      assert.match(lastFinish.output, /incompatible.*gemini-3\.1-pro|gemini-3\.1-pro.*incompatible|incompatible \(model, agent\)/i,
        `CR-003: task finish output must name the incompatibility, got: ${lastFinish.output}`);
      assert.equal(stateManager.loadRunState(root, runId).lastConfigDigest, digestBefore,
        'CR-003: failed gate-entry reload must not mutate lastConfigDigest');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('CR-006: sdw-run, sdw-batch, and sdw-config share one reloadable snapshot/digest/candidate/harness helper', () => {
    const queue = require('../skills/sdw-batch/scripts/batch_queue.cjs');
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00572-cr006-'));
    try {
      fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
      const raw = {
        specsDir: '{projectRoot}/.sdw/specs',
        activeProfile: 'baseline',
        enableMultiAgent: false,
        runner: { idleTimeoutMs: 42000 },
        profiles: { baseline: { test: { model: 'current', effort: 'low' } } },
        llmConfig: { test: { model: 'current', effort: 'low' } }
      };
      fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify(raw, null, 2), 'utf8');
      const runSnapshot = sdwRun.reloadableSnapshotFromConfig(raw);
      const batchSnapshot = queue.readReloadableSnapshot(root);
      assert.deepEqual(batchSnapshot, runSnapshot, 'CR-006: batch raw snapshot and run snapshot must agree for the same file');
      assert.equal(
        sdwRun.configDigestFromSnapshot(runSnapshot),
        sdwConfig.configDigestFromSnapshot(batchSnapshot),
        'CR-006: sdw-run and sdw-config digests must agree on the shared snapshot'
      );
      assert.deepEqual(sdwConfig.RELOADABLE_CONFIG_KEYS, ['activeProfile', 'profiles', 'llmConfig', 'enableMultiAgent', 'runner'],
        'CR-006: shared reloadable key list must name the five reloadable keys');
      const candidate = sdwConfig.buildConfigReloadCandidate({ activeProfile: 'legacy' });
      assert.equal(candidate.specsDir, '{projectRoot}/.sdw/specs', 'CR-006: candidate fills the specsDir default');
      assert.equal('activeProfile' in candidate, false, 'CR-006: candidate drops a profiles-less activeProfile');
      assert.equal(sdwConfig.resolveHarnessForConfigReload({ harness: { adapter: 'agy' } }, { OPENCODE_SESSION_ID: 'x' }), 'antigravity',
        'CR-006: shared harness resolver canonicalizes an explicit adapter');
      assert.equal(sdwConfig.resolveHarnessForConfigReload({ harness: { adapter: 'auto' } }, { OPENCODE_SESSION_ID: 'x' }), 'opencode',
        'CR-006: shared harness resolver falls back to session detection for auto');
      assert.equal(sdwRun.resolveHarnessForCompatibility({ harness: { adapter: 'antigravity' } }, { env: { OPENCODE_SESSION_ID: 'x' } }), 'antigravity',
        'CR-006: sdw-run harness resolution delegates to the shared explicit-first rule');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('round2 CR-001: legacy baseline established with persist:true survives a reload-from-disk, then the next reloadable change emits a notice', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00572-r2cr001-'));
    try {
      fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
      const cfgPath = path.join(root, '.sdw', 'config.json');
      const cfg = {
        specsDir: '{projectRoot}/.sdw/specs',
        activeProfile: 'baseline',
        enableMultiAgent: false,
        runner: { idleTimeoutMs: 300000 },
        profiles: { baseline: { implement: { model: 'current', effort: 'low' } } },
        llmConfig: { implement: { model: 'current', effort: 'low' } }
      };
      fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');
      const runId = 'run-round2-cr001';
      stateManager.createRunState({ root, slug: '00572-round2-cr001', runId });
      const captureLines = (fn) => {
        const lines = [];
        const origLog = console.log;
        const origErr = console.error;
        console.log = (...a) => { lines.push(a.join(' ')); };
        console.error = (...a) => { lines.push(a.join(' ')); };
        try {
          fn();
        } finally {
          console.log = origLog;
          console.error = origErr;
        }
        return lines;
      };
      // persist:false shape (task-next / fixer): the caller owns the save, so
      // the in-memory baseline must not reach disk until the caller saves.
      let legacy = stateManager.loadRunState(root, runId);
      delete legacy.lastConfigDigest;
      delete legacy.lastConfigSnapshot;
      stateManager.saveRunState(root, legacy);
      legacy = stateManager.loadRunState(root, runId);
      captureLines(() => sdwRun.reloadConfigAtBoundary({ targetRoot: root, options: {}, state: legacy, persist: false, roles: ['implement'] }));
      assert.equal(typeof legacy.lastConfigDigest, 'string', 'round2 CR-001: persist:false legacy reload must set the in-memory baseline');
      assert.equal(stateManager.loadRunState(root, runId).lastConfigDigest, undefined,
        'round2 CR-001: persist:false must leave the on-disk baseline to the caller save');
      stateManager.saveRunState(root, legacy);
      assert.equal(typeof stateManager.loadRunState(root, runId).lastConfigDigest, 'string',
        'round2 CR-001: caller save must persist the in-memory baseline');
      // persist:true shape (task-finish gate / Step 5 / Step 7 / Step 8): the
      // caller reloads state from disk right after, so the baseline must
      // already be on disk when the reload returns.
      legacy = stateManager.loadRunState(root, runId);
      delete legacy.lastConfigDigest;
      delete legacy.lastConfigSnapshot;
      stateManager.saveRunState(root, legacy);
      legacy = stateManager.loadRunState(root, runId);
      const baselineLines = captureLines(() => sdwRun.reloadConfigAtBoundary({ targetRoot: root, options: {}, state: legacy, persist: true, roles: ['implement'] }));
      assert.equal(baselineLines.filter((l) => /config\.json reloaded/.test(l)).length, 0,
        'round2 CR-001: legacy baseline must be established silently');
      const baselineDigest = stateManager.loadRunState(root, runId).lastConfigDigest;
      assert.equal(typeof baselineDigest, 'string',
        'round2 CR-001: persist:true legacy baseline must survive a reload-from-disk');
      assert.equal(baselineDigest, legacy.lastConfigDigest,
        'round2 CR-001: persisted baseline digest must match the in-memory baseline');
      // Second consecutive boundary after a reloadable edit, starting from
      // the on-disk state exactly like the real persist:true callers.
      fs.writeFileSync(cfgPath, JSON.stringify({ ...cfg, runner: { idleTimeoutMs: 12345 } }, null, 2), 'utf8');
      const reloaded = stateManager.loadRunState(root, runId);
      const changeLines = captureLines(() => sdwRun.reloadConfigAtBoundary({ targetRoot: root, options: {}, state: reloaded, persist: true, roles: ['implement'] }));
      assert.equal(changeLines.filter((l) => /\[sdw-run\] config\.json reloaded \(changed: runner\)\./.test(l)).length, 1,
        `round2 CR-001: subsequent reloadable change must emit one notice naming runner, got: ${JSON.stringify(changeLines)}`);
      const updatedDigest = stateManager.loadRunState(root, runId).lastConfigDigest;
      assert.equal(typeof updatedDigest, 'string', 'round2 CR-001: updated digest must be persisted');
      assert.notEqual(updatedDigest, baselineDigest, 'round2 CR-001: digest must move on the reloadable change');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('round2 CR-002: boundary compatibility validation uses the edited file harness.adapter, not the stale entry-time baseConfig harness', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00572-r2cr002-'));
    try {
      fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
      const cfgPath = path.join(root, '.sdw', 'config.json');
      const captureLines = (fn) => {
        const lines = [];
        const origLog = console.log;
        const origErr = console.error;
        console.log = (...a) => { lines.push(a.join(' ')); };
        console.error = (...a) => { lines.push(a.join(' ')); };
        try {
          return fn();
        } finally {
          console.log = origLog;
          console.error = origErr;
        }
      };
      const valid = {
        specsDir: '{projectRoot}/.sdw/specs',
        harness: { adapter: 'antigravity' },
        activeProfile: 'antigravity',
        enableMultiAgent: false,
        runner: { idleTimeoutMs: 300000 },
        profiles: { antigravity: { judge: { model: 'gemini-2.5-pro', effort: 'high' } } },
        llmConfig: { judge: { model: 'gemini-2.5-pro', effort: 'high' } }
      };
      fs.writeFileSync(cfgPath, JSON.stringify(valid, null, 2), 'utf8');
      const staleBase = sdwRun.resolveDispatchConfig(root, {}, null);
      assert.equal(staleBase.harness && staleBase.harness.adapter, 'antigravity',
        'round2 CR-002 setup: entry-time baseConfig must carry the antigravity harness');
      const priorSnapshot = sdwRun.reloadableSnapshotFromConfig(valid);
      // Mid-run edit: harness.adapter flips to opencode, where the slashless
      // gemini model cannot run. The stale base still says antigravity.
      fs.writeFileSync(cfgPath, JSON.stringify({ ...valid, harness: { adapter: 'opencode' }, runner: { idleTimeoutMs: 12345 } }, null, 2), 'utf8');
      const state = { lastConfigDigest: 'prior-digest-r2cr002', lastConfigSnapshot: priorSnapshot };
      assert.throws(
        () => captureLines(() => sdwRun.reloadConfigAtBoundary({ targetRoot: root, options: {}, state, baseConfig: staleBase, roles: ['judge'] })),
        /incompatible \(model, agent\) binding/,
        'round2 CR-002: edited file harness.adapter opencode with a gemini model must fail closed despite the stale antigravity baseConfig'
      );
      assert.equal(state.lastConfigDigest, 'prior-digest-r2cr002', 'round2 CR-002: failed reload must not mutate lastConfigDigest');
      // Reverse shape: the file is compatible (antigravity + gemini) while a
      // stale baseConfig carries opencode. Validation targets the file, so
      // the reload must not fail on the stale harness.
      fs.writeFileSync(cfgPath, JSON.stringify(valid, null, 2), 'utf8');
      const staleOpencodeBase = { ...staleBase, harness: { adapter: 'opencode' } };
      const state2 = { lastConfigDigest: 'prior-digest-r2cr002', lastConfigSnapshot: priorSnapshot };
      captureLines(() => sdwRun.reloadConfigAtBoundary({ targetRoot: root, options: {}, state: state2, baseConfig: staleOpencodeBase, roles: ['judge'] }));
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('round3 CR-001/CR-002: review fix-finish reloads config at the reviewer boundary (malformed, schema-invalid, and incompatible configs fail closed before any fix commit or round-2 prompt; a valid edit emits one notice, persists the digest, and re-resolves the reviewer envelope; unchanged config stays silent; --json routes the notice to stderr)', () => {
    const r3BaseCfg = () => ({
      specsDir: '{projectRoot}/.sdw/specs',
      stateDir: '{projectRoot}/.sdw/state',
      enableTestingFeatures: false,
      securityChecksEnabled: false,
      scmProvider: 'none',
      activeProfile: 'baseline',
      enableMultiAgent: false,
      runner: { idleTimeoutMs: 300000 },
      profiles: { baseline: { reviewer: { model: 'current', effort: 'low' }, fixer: { model: 'current', effort: 'low' } } },
      llmConfig: { reviewer: { model: 'current', effort: 'low' }, fixer: { model: 'current', effort: 'low' } }
    });
    const captureBoth = (fn) => {
      const outLines = [];
      const errLines = [];
      const origLog = console.log;
      const origErr = console.error;
      console.log = (...a) => { outLines.push(a.join(' ')); };
      console.error = (...a) => { errLines.push(a.join(' ')); };
      try {
        return { code: fn(), outLines, errLines, output: [...outLines, ...errLines].join('\n') };
      } finally {
        console.log = origLog;
        console.error = origErr;
      }
    };
    const makeFixRepo = () => {
      const root = setupRepo({ git: true });
      const runId = 'run-r3-fixfinish';
      const cfgPath = path.join(root, '.sdw', 'config.json');
      fs.writeFileSync(cfgPath, JSON.stringify(r3BaseCfg(), null, 2), 'utf8');
      const snapshot = sdwRun.reloadableSnapshotFromConfig(sdwRun.resolveDispatchConfig(root, {}, null));
      const digestBefore = sdwRun.configDigestFromSnapshot(snapshot);
      stateManager.saveRunState(root, {
        runId,
        specSlug: 'dispatch-demo',
        specPath: '.sdw/specs/dispatch-demo.md',
        baseCommit: gitOut(root, 'rev-parse HEAD'),
        status: 'paused',
        artifactsDir: `.sdw/state/dispatch-demo/${runId}`,
        lastConfigDigest: digestBefore,
        lastConfigSnapshot: snapshot,
        steps: {
          7: {
            name: 'code_review',
            status: 'awaiting_review_fix',
            output: {
              findings: [{ id: 'CR-001' }],
              codeReview: { round: 1, maxIterations: 5, findings: [{ id: 'CR-001' }] },
              fixerEnvelope: { targetFiles: ['app.cjs'] }
            }
          }
        }
      });
      fs.appendFileSync(path.join(root, 'app.cjs'), '// fixer work\n');
      const evidencePath = path.join(root, 'fix-evidence.json');
      fs.writeFileSync(evidencePath, JSON.stringify({
        runId,
        iteration: 1,
        findingsFixed: ['CR-001'],
        modifiedFiles: ['app.cjs'],
        verification: { passed: true, commands: ['node -e "process.exit(0)"'] },
        summary: 'fixed'
      }, null, 2), 'utf8');
      return {
        root,
        runId,
        cfgPath,
        evidencePath,
        digestBefore,
        headBefore: gitOut(root, 'rev-parse HEAD'),
        round2Prompt: path.join(root, '.sdw', 'state', 'dispatch-demo', runId, 'step-7-review-round-2.prompt.md')
      };
    };
    const noticeCount = (r) => r.output.split('\n').filter((l) => /\[sdw-run\] config\.json reloaded/.test(l)).length;

    for (const [label, mutate, pattern] of [
      ['malformed JSON', (cfgPath) => fs.writeFileSync(cfgPath, '{ invalid json', 'utf8'), /JSON parse/],
      ['schema-invalid runner', (cfgPath) => fs.writeFileSync(cfgPath, JSON.stringify({ ...r3BaseCfg(), runner: { idleTimeoutMs: -500 } }, null, 2), 'utf8'), /runner|idleTimeoutMs/],
      ['incompatible reviewer binding', (cfgPath) => {
        const bad = r3BaseCfg();
        bad.enableMultiAgent = true;
        bad.llmConfig.reviewer = { model: 'gemini-3.1-pro', effort: 'high', agent: 'claude' };
        bad.profiles.baseline.reviewer = { model: 'gemini-3.1-pro', effort: 'high', agent: 'claude' };
        fs.writeFileSync(cfgPath, JSON.stringify(bad, null, 2), 'utf8');
      }, /incompatible/]
    ]) {
      const h = makeFixRepo();
      try {
        mutate(h.cfgPath);
        const r = captureBoth(() => sdwRun.cmdReviewFixFinish({ root: h.root, runId: h.runId, evidencePath: h.evidencePath }));
        assert.equal(r.code, 1, `round3 CR-001 fix-finish ${label}: must exit 1, got ${r.code}: ${r.output}`);
        assert.match(r.output, pattern, `round3 CR-001 fix-finish ${label}: output must name the config error, got: ${r.output}`);
        assert.equal(gitOut(h.root, 'rev-parse HEAD'), h.headBefore, `round3 CR-001 fix-finish ${label}: must create no fix commit`);
        const st = stateManager.loadRunState(h.root, h.runId);
        assert.equal(st.steps[7].output.codeReview.round, 1, `round3 CR-001 fix-finish ${label}: round must not advance`);
        assert.equal(st.steps[7].status, 'awaiting_review_fix', `round3 CR-001 fix-finish ${label}: step 7 must stay awaiting fix evidence`);
        assert.equal(st.lastConfigDigest, h.digestBefore, `round3 CR-001 fix-finish ${label}: failed reload must not mutate lastConfigDigest`);
        assert.equal(fs.existsSync(h.round2Prompt), false, `round3 CR-001 fix-finish ${label}: no round-2 reviewer prompt may be written`);
        assert.doesNotMatch(r.output, /Advanced to review round|Dispatched fresh reviewer/, `round3 CR-001 fix-finish ${label}: must not dispatch a reviewer`);
      } finally {
        fs.rmSync(h.root, { recursive: true, force: true });
      }
    }

    const valid = makeFixRepo();
    try {
      const edited = r3BaseCfg();
      edited.runner = { idleTimeoutMs: 12345 };
      edited.llmConfig.reviewer = { model: 'current', effort: 'high' };
      edited.profiles.baseline.reviewer = { model: 'current', effort: 'high' };
      fs.writeFileSync(valid.cfgPath, JSON.stringify(edited, null, 2), 'utf8');
      const r = captureBoth(() => sdwRun.cmdReviewFixFinish({ root: valid.root, runId: valid.runId, evidencePath: valid.evidencePath, json: true }));
      assert.equal(r.code, 0, `round3 CR-001 fix-finish valid edit: must exit 0, got ${r.code}: ${r.output}`);
      assert.equal(r.outLines.filter((l) => /config\.json reloaded/.test(l)).length, 0,
        'round3 CR-002 fix-finish --json: reload notice must not appear on stdout');
      assert.match(r.errLines.join('\n'), /\[sdw-run\] config\.json reloaded \(changed: [^)]+\)\./,
        `round3 CR-002 fix-finish --json: reload notice must go to stderr, got: ${JSON.stringify(r.errLines)}`);
      const st = stateManager.loadRunState(valid.root, valid.runId);
      assert.notEqual(st.lastConfigDigest, valid.digestBefore, 'round3 CR-002 fix-finish valid edit: digest must move and persist');
      assert.equal(st.steps[7].output.codeReview.round, 2, 'round3 CR-002 fix-finish valid edit: round must advance to 2');
      assert.equal(st.steps[7].output.envelope.effort, 'high', 'round3 CR-002 fix-finish valid edit: reviewer envelope must carry the reloaded effort');
      assert.ok(fs.existsSync(valid.round2Prompt), 'round3 CR-002 fix-finish valid edit: round-2 reviewer prompt must be written');
    } finally {
      fs.rmSync(valid.root, { recursive: true, force: true });
    }

    const unchanged = makeFixRepo();
    try {
      const r = captureBoth(() => sdwRun.cmdReviewFixFinish({ root: unchanged.root, runId: unchanged.runId, evidencePath: unchanged.evidencePath }));
      assert.equal(r.code, 0, `round3 CR-002 fix-finish unchanged: must exit 0, got ${r.code}: ${r.output}`);
      assert.equal(noticeCount(r), 0, 'round3 CR-002 fix-finish unchanged: no reload notice may be emitted');
      const st = stateManager.loadRunState(unchanged.root, unchanged.runId);
      assert.equal(st.lastConfigDigest, unchanged.digestBefore, 'round3 CR-002 fix-finish unchanged: digest must stay unchanged');
      assert.equal(st.steps[7].output.codeReview.round, 2, 'round3 CR-002 fix-finish unchanged: round must advance to 2');
      assert.equal(st.steps[7].output.envelope.effort, 'low', 'round3 CR-002 fix-finish unchanged: reviewer envelope must keep the baseline effort');
    } finally {
      fs.rmSync(unchanged.root, { recursive: true, force: true });
    }
  });

  await t.test('round3 CR-001/CR-002: cmdResume all-tasks-completed gate entry reloads config before verification gates (malformed, schema-invalid, and incompatible configs fail closed with Step 4 incomplete; a valid edit emits one notice, persists the digest, and reaches the Step 5 judge with the reloaded binding; unchanged config stays silent)', () => {
    const r3BaseCfg = () => ({
      specsDir: '{projectRoot}/.sdw/specs',
      stateDir: '{projectRoot}/.sdw/state',
      enableTestingFeatures: false,
      securityChecksEnabled: false,
      scmProvider: 'none',
      activeProfile: 'baseline',
      enableMultiAgent: false,
      runner: { idleTimeoutMs: 300000 },
      profiles: {
        baseline: {
          implement: { model: 'current', effort: 'low' },
          test: { model: 'current', effort: 'low' },
          judge: { model: 'current', effort: 'low' },
          reviewer: { model: 'current', effort: 'low' },
          fixer: { model: 'current', effort: 'low' },
          ship: { model: 'current', effort: 'low' }
        }
      },
      llmConfig: {
        implement: { model: 'current', effort: 'low' },
        test: { model: 'current', effort: 'low' },
        judge: { model: 'current', effort: 'low' },
        reviewer: { model: 'current', effort: 'low' },
        fixer: { model: 'current', effort: 'low' },
        ship: { model: 'current', effort: 'low' }
      }
    });
    const captureOut = (fn) => {
      const lines = [];
      const origLog = console.log;
      const origErr = console.error;
      const savedJudgeCmd = process.env.SDW_JUDGE_COMMAND;
      delete process.env.SDW_JUDGE_COMMAND;
      console.log = (...a) => { lines.push(a.join(' ')); };
      console.error = (...a) => { lines.push(a.join(' ')); };
      try {
        return { code: fn(), output: lines.join('\n') };
      } finally {
        console.log = origLog;
        console.error = origErr;
        if (savedJudgeCmd === undefined) delete process.env.SDW_JUDGE_COMMAND;
        else process.env.SDW_JUDGE_COMMAND = savedJudgeCmd;
      }
    };
    const makeGateRepo = () => {
      const root = setupRepo({ git: true });
      const cfgPath = path.join(root, '.sdw', 'config.json');
      fs.writeFileSync(cfgPath, JSON.stringify(r3BaseCfg(), null, 2), 'utf8');
      execSync('git add .sdw/config.json && git commit -qm "baseline config"', { cwd: root, stdio: 'ignore' });
      assert.equal(pauseAtDispatch(root), 4);
      const runId = stateManager.findLatestRunState(root).runId;
      const digestBefore = stateManager.findLatestRunState(root).lastConfigDigest;
      for (let i = 0; i < 4; i += 1) {
        const st = stateManager.loadRunState(root, runId);
        const taskId = st.steps[4].dispatch.activeTaskId;
        const ev = submitEvidence(root, taskId);
        assert.equal(sdwRun.cmdTaskFinish({ root, runId, taskId, evidencePath: ev.evidencePath }), 0, `round3 resume-gate setup: finish ${taskId} must succeed`);
        if (i < 3) assert.equal(sdwRun.cmdTaskNext({ root, runId }), 0, 'round3 resume-gate setup: next dispatch must succeed');
      }
      const st = stateManager.loadRunState(root, runId);
      assert.equal(st.steps[4].status, 'completed', 'round3 resume-gate setup: task finish must complete Step 4 before the rewind');
      st.steps[4].status = 'in_progress';
      st.steps[5].status = 'pending';
      st.status = 'in_progress';
      st.currentStep = 4;
      stateManager.saveRunState(root, st);
      return { root, runId, cfgPath, digestBefore };
    };
    const notices = (r) => r.output.split('\n').filter((l) => /\[sdw-run\] config\.json reloaded/.test(l)).length;
    const resumeOpts = (h) => ({ root: h.root, runId: h.runId, skipReview: true, skipPr: true });

    const h1 = makeGateRepo();
    try {
      for (const [label, mutate, pattern] of [
        ['malformed JSON', () => fs.writeFileSync(h1.cfgPath, '{ invalid json', 'utf8'), /JSON parse/],
        ['schema-invalid runner', () => fs.writeFileSync(h1.cfgPath, JSON.stringify({ ...r3BaseCfg(), runner: { idleTimeoutMs: -500 } }, null, 2), 'utf8'), /runner|idleTimeoutMs/],
        ['incompatible binding', () => {
          const bad = r3BaseCfg();
          bad.enableMultiAgent = true;
          for (const role of Object.keys(bad.llmConfig)) {
            bad.llmConfig[role] = { model: 'gemini-3.1-pro', effort: 'high', agent: 'claude' };
            bad.profiles.baseline[role] = { model: 'gemini-3.1-pro', effort: 'high', agent: 'claude' };
          }
          fs.writeFileSync(h1.cfgPath, JSON.stringify(bad, null, 2), 'utf8');
        }, /incompatible/]
      ]) {
        mutate();
        const r = captureOut(() => sdwRun.cmdResume(resumeOpts(h1)));
        assert.equal(r.code, 1, `round3 CR-001 resume gate ${label}: must exit 1, got ${r.code}: ${r.output}`);
        assert.match(r.output, pattern, `round3 CR-001 resume gate ${label}: output must name the config error, got: ${r.output}`);
        assert.doesNotMatch(r.output, /\[sdw-run resume\] Step 4 completed/, `round3 CR-001 resume gate ${label}: Step 4 must not complete`);
        const st = stateManager.loadRunState(h1.root, h1.runId);
        assert.equal(st.steps[4].status, 'in_progress', `round3 CR-001 resume gate ${label}: Step 4 must stay incomplete`);
        assert.equal(st.lastConfigDigest, h1.digestBefore, `round3 CR-001 resume gate ${label}: failed reload must not mutate lastConfigDigest`);
      }
      fs.writeFileSync(h1.cfgPath, JSON.stringify(r3BaseCfg(), null, 2), 'utf8');
      const unchanged = captureOut(() => sdwRun.cmdResume(resumeOpts(h1)));
      assert.equal(unchanged.code, 5, `round3 CR-002 resume gate unchanged: must reach the Step 5 judge pause (5), got ${unchanged.code}: ${unchanged.output}`);
      assert.equal(notices(unchanged), 0, 'round3 CR-002 resume gate unchanged: no reload notice at the gate or the judge boundary');
      const st1 = stateManager.loadRunState(h1.root, h1.runId);
      assert.equal(st1.lastConfigDigest, h1.digestBefore, 'round3 CR-002 resume gate unchanged: digest must stay unchanged');
      assert.equal(st1.steps[4].status, 'completed', 'round3 CR-002 resume gate unchanged: gates must complete Step 4');
      assert.equal(st1.steps[5].output.envelope.effort, 'low', 'round3 CR-002 resume gate unchanged: judge envelope must keep the baseline effort');
    } finally {
      fs.rmSync(h1.root, { recursive: true, force: true });
    }

    const h2 = makeGateRepo();
    try {
      const edited = r3BaseCfg();
      edited.runner = { idleTimeoutMs: 12345 };
      edited.llmConfig.judge = { model: 'current', effort: 'high' };
      edited.profiles.baseline.judge = { model: 'current', effort: 'high' };
      fs.writeFileSync(h2.cfgPath, JSON.stringify(edited, null, 2), 'utf8');
      const r = captureOut(() => sdwRun.cmdResume(resumeOpts(h2)));
      assert.equal(r.code, 5, `round3 CR-002 resume gate valid edit: must reach the Step 5 judge pause (5), got ${r.code}: ${r.output}`);
      assert.equal(notices(r), 1, `round3 CR-002 resume gate valid edit: exactly one reload notice (at the gate, silent again at the judge), got: ${r.output}`);
      const st = stateManager.loadRunState(h2.root, h2.runId);
      assert.notEqual(st.lastConfigDigest, h2.digestBefore, 'round3 CR-002 resume gate valid edit: digest must move and persist');
      assert.equal(st.steps[4].status, 'completed', 'round3 CR-002 resume gate valid edit: gates must complete Step 4 with the reloaded config');
      assert.equal(st.steps[5].output.envelope.effort, 'high', 'round3 CR-002 resume gate valid edit: judge envelope must carry the reloaded effort');
    } finally {
      fs.rmSync(h2.root, { recursive: true, force: true });
    }
  });

  await t.test('round3 CR-002: Step 5 judge dispatch, Step 7 reviewer dispatch, Step 7 fixer dispatch, and Step 8 ship entry reload config at their boundaries (invalid configs fail closed before prompt writes or state advances; valid edits emit one notice, persist the digest, and re-resolve the envelope; unchanged configs stay silent)', () => {
    const r3BaseCfg = () => ({
      specsDir: '{projectRoot}/.sdw/specs',
      stateDir: '{projectRoot}/.sdw/state',
      enableTestingFeatures: false,
      securityChecksEnabled: false,
      scmProvider: 'none',
      activeProfile: 'baseline',
      enableMultiAgent: false,
      runner: { idleTimeoutMs: 300000 },
      profiles: {
        baseline: {
          implement: { model: 'current', effort: 'low' },
          test: { model: 'current', effort: 'low' },
          judge: { model: 'current', effort: 'low' },
          reviewer: { model: 'current', effort: 'low' },
          fixer: { model: 'current', effort: 'low' },
          ship: { model: 'current', effort: 'low' }
        }
      },
      llmConfig: {
        implement: { model: 'current', effort: 'low' },
        test: { model: 'current', effort: 'low' },
        judge: { model: 'current', effort: 'low' },
        reviewer: { model: 'current', effort: 'low' },
        fixer: { model: 'current', effort: 'low' },
        ship: { model: 'current', effort: 'low' }
      }
    });
    const captureOut = (fn) => {
      const lines = [];
      const origLog = console.log;
      const origErr = console.error;
      const origWarn = console.warn;
      const savedJudgeCmd = process.env.SDW_JUDGE_COMMAND;
      delete process.env.SDW_JUDGE_COMMAND;
      console.log = (...a) => { lines.push(a.join(' ')); };
      console.error = (...a) => { lines.push(a.join(' ')); };
      console.warn = (...a) => { lines.push(a.join(' ')); };
      try {
        return { code: fn(), output: lines.join('\n') };
      } catch (e) {
        lines.push(`THREW ${e.message}`);
        return { code: 'throw', output: lines.join('\n') };
      } finally {
        console.log = origLog;
        console.error = origErr;
        console.warn = origWarn;
        if (savedJudgeCmd === undefined) delete process.env.SDW_JUDGE_COMMAND;
        else process.env.SDW_JUDGE_COMMAND = savedJudgeCmd;
      }
    };
    const notices = (r) => r.output.split('\n').filter((l) => /\[sdw-run\] config\.json reloaded/.test(l)).length;
    const makeManualRepo = (runId, uptoStep, targetStatus) => {
      const root = setupRepo({ git: true });
      const cfgPath = path.join(root, '.sdw', 'config.json');
      fs.writeFileSync(cfgPath, JSON.stringify(r3BaseCfg(), null, 2), 'utf8');
      execSync('git add .sdw/config.json && git commit -qm "baseline config"', { cwd: root, stdio: 'ignore' });
      const snapshot = sdwRun.reloadableSnapshotFromConfig(sdwRun.resolveDispatchConfig(root, {}, null));
      const digestBefore = sdwRun.configDigestFromSnapshot(snapshot);
      const st = stateManager.createRunState({
        root,
        slug: 'dispatch-demo',
        runId,
        specPath: '.sdw/specs/dispatch-demo.md',
        baseCommit: gitOut(root, 'rev-parse HEAD'),
        lastConfigDigest: digestBefore,
        lastConfigSnapshot: snapshot
      });
      for (let s = 1; s < uptoStep; s += 1) {
        st.steps[s].status = 'completed';
        st.steps[s].output = {};
      }
      st.steps[4].tasks = {};
      st.steps[4].gates = {};
      st.steps[uptoStep].status = targetStatus;
      st.status = 'paused';
      st.currentStep = uptoStep;
      if (uptoStep === 8) {
        st.deliveryCommit = gitOut(root, 'rev-parse HEAD');
        st.deliveryCommitCreated = true;
      }
      stateManager.saveRunState(root, st);
      return { root, runId, cfgPath, digestBefore };
    };
    const editRole = (cfg, role) => {
      cfg.runner = { idleTimeoutMs: 12345 };
      cfg.llmConfig[role] = { model: 'current', effort: 'high' };
      cfg.profiles.baseline[role] = { model: 'current', effort: 'high' };
      return cfg;
    };

    // Step 5 judge boundary (roles ['judge'], persist true).
    {
      const bad = makeManualRepo('run-r3-step5-bad', 5, 'pending');
      try {
        fs.writeFileSync(bad.cfgPath, '{ invalid json', 'utf8');
        const r = captureOut(() => sdwRun.cmdResume({ root: bad.root, runId: bad.runId, skipReview: true, skipPr: true }));
        assert.equal(r.code, 1, `round3 CR-002 Step 5 malformed: must exit 1, got ${r.code}: ${r.output}`);
        assert.match(r.output, /JSON parse/, `round3 CR-002 Step 5 malformed: output must name the parse error, got: ${r.output}`);
        const st = stateManager.loadRunState(bad.root, bad.runId);
        assert.equal(st.steps[5].status, 'pending', 'round3 CR-002 Step 5 malformed: Step 5 must not advance');
        assert.equal(st.lastConfigDigest, bad.digestBefore, 'round3 CR-002 Step 5 malformed: digest must not move');
        const jp = scoreEval.resolveJudgePaths({ targetRoot: bad.root, stateDir: stateManager.resolveStateDir(bad.root), slug: 'dispatch-demo', runId: bad.runId });
        assert.equal(fs.existsSync(jp.promptFileAbs), false, 'round3 CR-002 Step 5 malformed: no judge prompt may be written');
      } finally {
        fs.rmSync(bad.root, { recursive: true, force: true });
      }
      const good = makeManualRepo('run-r3-step5-good', 5, 'pending');
      try {
        fs.writeFileSync(good.cfgPath, JSON.stringify(editRole(r3BaseCfg(), 'judge'), null, 2), 'utf8');
        const r = captureOut(() => sdwRun.cmdResume({ root: good.root, runId: good.runId, skipReview: true, skipPr: true }));
        assert.equal(r.code, 5, `round3 CR-002 Step 5 valid edit: must reach the judge pause (5), got ${r.code}: ${r.output}`);
        assert.equal(notices(r), 1, 'round3 CR-002 Step 5 valid edit: exactly one reload notice');
        const st = stateManager.loadRunState(good.root, good.runId);
        assert.notEqual(st.lastConfigDigest, good.digestBefore, 'round3 CR-002 Step 5 valid edit: digest must move and persist');
        assert.equal(st.steps[5].output.envelope.effort, 'high', 'round3 CR-002 Step 5 valid edit: judge envelope must carry the reloaded effort');
        const jp = scoreEval.resolveJudgePaths({ targetRoot: good.root, stateDir: stateManager.resolveStateDir(good.root), slug: 'dispatch-demo', runId: good.runId });
        assert.ok(fs.existsSync(jp.promptFileAbs), 'round3 CR-002 Step 5 valid edit: judge prompt must be written');
      } finally {
        fs.rmSync(good.root, { recursive: true, force: true });
      }
      const same = makeManualRepo('run-r3-step5-same', 5, 'pending');
      try {
        const r = captureOut(() => sdwRun.cmdResume({ root: same.root, runId: same.runId, skipReview: true, skipPr: true }));
        assert.equal(r.code, 5, `round3 CR-002 Step 5 unchanged: must reach the judge pause (5), got ${r.code}: ${r.output}`);
        assert.equal(notices(r), 0, 'round3 CR-002 Step 5 unchanged: no reload notice');
        const st = stateManager.loadRunState(same.root, same.runId);
        assert.equal(st.lastConfigDigest, same.digestBefore, 'round3 CR-002 Step 5 unchanged: digest must stay unchanged');
        assert.equal(st.steps[5].output.envelope.effort, 'low', 'round3 CR-002 Step 5 unchanged: judge envelope must keep the baseline effort');
      } finally {
        fs.rmSync(same.root, { recursive: true, force: true });
      }
    }

    // Step 7 reviewer boundary in cmdRun (roles ['reviewer'], persist true).
    {
      const bad = makeManualRepo('run-r3-rev-bad', 7, 'in_progress');
      try {
        fs.writeFileSync(bad.cfgPath, JSON.stringify({ ...r3BaseCfg(), runner: { idleTimeoutMs: -500 } }, null, 2), 'utf8');
        const r = captureOut(() => sdwRun.cmdResume({ root: bad.root, runId: bad.runId, skipPr: true }));
        assert.equal(r.code, 1, `round3 CR-002 Step 7 reviewer schema-invalid: must exit 1, got ${r.code}: ${r.output}`);
        assert.match(r.output, /runner|idleTimeoutMs/, `round3 CR-002 Step 7 reviewer schema-invalid: output must name the schema error, got: ${r.output}`);
        const st = stateManager.loadRunState(bad.root, bad.runId);
        assert.notEqual(st.steps[7].status, 'awaiting_review', 'round3 CR-002 Step 7 reviewer schema-invalid: no reviewer may be dispatched');
        assert.equal(st.lastConfigDigest, bad.digestBefore, 'round3 CR-002 Step 7 reviewer schema-invalid: digest must not move');
        assert.equal(fs.existsSync(path.join(bad.root, '.sdw', 'state', 'dispatch-demo', bad.runId, 'step-7-review-round-1.prompt.md')), false,
          'round3 CR-002 Step 7 reviewer schema-invalid: no reviewer prompt may be written');
      } finally {
        fs.rmSync(bad.root, { recursive: true, force: true });
      }
      const good = makeManualRepo('run-r3-rev-good', 7, 'in_progress');
      try {
        fs.writeFileSync(good.cfgPath, JSON.stringify(editRole(r3BaseCfg(), 'reviewer'), null, 2), 'utf8');
        const r = captureOut(() => sdwRun.cmdResume({ root: good.root, runId: good.runId, skipPr: true }));
        assert.equal(r.code, 5, `round3 CR-002 Step 7 reviewer valid edit: must reach the reviewer pause (5), got ${r.code}: ${r.output}`);
        assert.equal(notices(r), 1, 'round3 CR-002 Step 7 reviewer valid edit: exactly one reload notice');
        const st = stateManager.loadRunState(good.root, good.runId);
        assert.notEqual(st.lastConfigDigest, good.digestBefore, 'round3 CR-002 Step 7 reviewer valid edit: digest must move and persist');
        assert.equal(st.steps[7].status, 'awaiting_review', 'round3 CR-002 Step 7 reviewer valid edit: reviewer must be dispatched');
        assert.equal(st.steps[7].output.envelope.effort, 'high', 'round3 CR-002 Step 7 reviewer valid edit: reviewer envelope must carry the reloaded effort');
      } finally {
        fs.rmSync(good.root, { recursive: true, force: true });
      }
      const same = makeManualRepo('run-r3-rev-same', 7, 'in_progress');
      try {
        const r = captureOut(() => sdwRun.cmdResume({ root: same.root, runId: same.runId, skipPr: true }));
        assert.equal(r.code, 5, `round3 CR-002 Step 7 reviewer unchanged: must reach the reviewer pause (5), got ${r.code}: ${r.output}`);
        assert.equal(notices(r), 0, 'round3 CR-002 Step 7 reviewer unchanged: no reload notice');
        const st = stateManager.loadRunState(same.root, same.runId);
        assert.equal(st.lastConfigDigest, same.digestBefore, 'round3 CR-002 Step 7 reviewer unchanged: digest must stay unchanged');
        assert.equal(st.steps[7].output.envelope.effort, 'low', 'round3 CR-002 Step 7 reviewer unchanged: reviewer envelope must keep the baseline effort');
      } finally {
        fs.rmSync(same.root, { recursive: true, force: true });
      }
    }

    // Step 7 fixer boundary in cmdReviewSubmit (roles ['fixer']).
    {
      const makeSubmitRepo = (runId) => {
        const root = setupRepo({ git: true });
        const cfgPath = path.join(root, '.sdw', 'config.json');
        fs.writeFileSync(cfgPath, JSON.stringify(r3BaseCfg(), null, 2), 'utf8');
        execSync('git add .sdw/config.json && git commit -qm "baseline config"', { cwd: root, stdio: 'ignore' });
        const snapshot = sdwRun.reloadableSnapshotFromConfig(sdwRun.resolveDispatchConfig(root, {}, null));
        const digestBefore = sdwRun.configDigestFromSnapshot(snapshot);
        stateManager.saveRunState(root, {
          runId,
          specSlug: 'dispatch-demo',
          specPath: '.sdw/specs/dispatch-demo.md',
          baseCommit: gitOut(root, 'rev-parse HEAD'),
          status: 'paused',
          artifactsDir: `.sdw/state/dispatch-demo/${runId}`,
          lastConfigDigest: digestBefore,
          lastConfigSnapshot: snapshot,
          steps: {
            7: {
              name: 'code_review',
              status: 'awaiting_review',
              output: {
                codeReview: { mode: 'subagent', round: 1, maxIterations: 5, status: 'awaiting_review', findings: [] },
                envelope: {}
              }
            }
          }
        });
        const reportPath = path.join(root, 'review-report.json');
        fs.writeFileSync(reportPath, JSON.stringify({
          passed: false,
          blockingCount: 1,
          findings: [{ id: 'CR-001', defectClass: 'wrong-export', file: 'app.cjs', line: 1, evidence: 'broken', otherLocations: [], severity: 'warning' }]
        }, null, 2), 'utf8');
        return { root, runId, cfgPath, reportPath, digestBefore };
      };
      const bad = makeSubmitRepo('run-r3-fix-bad');
      try {
        fs.writeFileSync(bad.cfgPath, '{ invalid json', 'utf8');
        const r = captureOut(() => sdwRun.cmdReviewSubmit({ root: bad.root, runId: bad.runId, reportPath: bad.reportPath }));
        assert.equal(r.code, 1, `round3 CR-002 Step 7 fixer malformed: must exit 1, got ${r.code}: ${r.output}`);
        assert.match(r.output, /JSON parse/, `round3 CR-002 Step 7 fixer malformed: output must name the parse error, got: ${r.output}`);
        const st = stateManager.loadRunState(bad.root, bad.runId);
        assert.equal(st.steps[7].status, 'awaiting_review', 'round3 CR-002 Step 7 fixer malformed: no fixer may be dispatched');
        assert.equal(st.lastConfigDigest, bad.digestBefore, 'round3 CR-002 Step 7 fixer malformed: digest must not move');
        assert.equal(fs.existsSync(path.join(bad.root, '.sdw', 'state', 'dispatch-demo', bad.runId, 'step-7-fix-round-1.prompt.md')), false,
          'round3 CR-002 Step 7 fixer malformed: no fixer prompt may be written');
      } finally {
        fs.rmSync(bad.root, { recursive: true, force: true });
      }
      const good = makeSubmitRepo('run-r3-fix-good');
      try {
        fs.writeFileSync(good.cfgPath, JSON.stringify(editRole(r3BaseCfg(), 'fixer'), null, 2), 'utf8');
        const r = captureOut(() => sdwRun.cmdReviewSubmit({ root: good.root, runId: good.runId, reportPath: good.reportPath }));
        assert.equal(r.code, 0, `round3 CR-002 Step 7 fixer valid edit: must exit 0, got ${r.code}: ${r.output}`);
        assert.equal(notices(r), 1, 'round3 CR-002 Step 7 fixer valid edit: exactly one reload notice');
        const st = stateManager.loadRunState(good.root, good.runId);
        assert.notEqual(st.lastConfigDigest, good.digestBefore, 'round3 CR-002 Step 7 fixer valid edit: digest must move and persist');
        assert.equal(st.steps[7].status, 'awaiting_review_fix', 'round3 CR-002 Step 7 fixer valid edit: fixer must be dispatched');
        assert.equal(st.steps[7].output.fixerEnvelope.effort, 'high', 'round3 CR-002 Step 7 fixer valid edit: fixer envelope must carry the reloaded effort');
      } finally {
        fs.rmSync(good.root, { recursive: true, force: true });
      }
      const same = makeSubmitRepo('run-r3-fix-same');
      try {
        const r = captureOut(() => sdwRun.cmdReviewSubmit({ root: same.root, runId: same.runId, reportPath: same.reportPath }));
        assert.equal(r.code, 0, `round3 CR-002 Step 7 fixer unchanged: must exit 0, got ${r.code}: ${r.output}`);
        assert.equal(notices(r), 0, 'round3 CR-002 Step 7 fixer unchanged: no reload notice');
        const st = stateManager.loadRunState(same.root, same.runId);
        assert.equal(st.lastConfigDigest, same.digestBefore, 'round3 CR-002 Step 7 fixer unchanged: digest must stay unchanged');
        assert.equal(st.steps[7].output.fixerEnvelope.effort, 'low', 'round3 CR-002 Step 7 fixer unchanged: fixer envelope must keep the baseline effort');
      } finally {
        fs.rmSync(same.root, { recursive: true, force: true });
      }
    }

    // Step 8 ship boundary (roles ['ship'], persist true). The valid and
    // unchanged drives stop at the boundary assertions: after the reload
    // the ship delegation itself runs against a remote-less temp repo, so
    // only the reload outcomes (notice, digest, Step 8 entry) are pinned.
    {
      const h = makeManualRepo('run-r3-step8', 8, 'pending');
      try {
        fs.writeFileSync(h.cfgPath, '{ invalid json', 'utf8');
        const badJson = captureOut(() => sdwRun.cmdResume({ root: h.root, runId: h.runId }));
        assert.equal(badJson.code, 1, `round3 CR-002 Step 8 malformed: must exit 1, got ${badJson.code}: ${badJson.output}`);
        assert.match(badJson.output, /JSON parse/, `round3 CR-002 Step 8 malformed: output must name the parse error, got: ${badJson.output}`);
        let st = stateManager.loadRunState(h.root, h.runId);
        assert.equal(st.steps[8].status, 'pending', 'round3 CR-002 Step 8 malformed: Step 8 must not start');
        assert.equal(st.lastConfigDigest, h.digestBefore, 'round3 CR-002 Step 8 malformed: digest must not move');
        fs.writeFileSync(h.cfgPath, JSON.stringify({ ...r3BaseCfg(), runner: { idleTimeoutMs: -500 } }, null, 2), 'utf8');
        const badSchema = captureOut(() => sdwRun.cmdResume({ root: h.root, runId: h.runId }));
        assert.equal(badSchema.code, 1, `round3 CR-002 Step 8 schema-invalid: must exit 1, got ${badSchema.code}: ${badSchema.output}`);
        st = stateManager.loadRunState(h.root, h.runId);
        assert.equal(st.steps[8].status, 'pending', 'round3 CR-002 Step 8 schema-invalid: Step 8 must not start');
        assert.equal(st.lastConfigDigest, h.digestBefore, 'round3 CR-002 Step 8 schema-invalid: digest must not move');
        fs.writeFileSync(h.cfgPath, JSON.stringify(editRole(r3BaseCfg(), 'ship'), null, 2), 'utf8');
        const good = captureOut(() => sdwRun.cmdResume({ root: h.root, runId: h.runId }));
        assert.equal(notices(good), 1, `round3 CR-002 Step 8 valid edit: exactly one reload notice, got: ${good.output}`);
        st = stateManager.loadRunState(h.root, h.runId);
        assert.notEqual(st.lastConfigDigest, h.digestBefore, 'round3 CR-002 Step 8 valid edit: digest must move and persist');
        assert.notEqual(st.steps[8].status, 'pending', 'round3 CR-002 Step 8 valid edit: Step 8 must start after the reload');
      } finally {
        fs.rmSync(h.root, { recursive: true, force: true });
      }
      const same = makeManualRepo('run-r3-step8-same', 8, 'pending');
      try {
        const r = captureOut(() => sdwRun.cmdResume({ root: same.root, runId: same.runId }));
        assert.equal(notices(r), 0, `round3 CR-002 Step 8 unchanged: no reload notice, got: ${r.output}`);
        const st = stateManager.loadRunState(same.root, same.runId);
        assert.equal(st.lastConfigDigest, same.digestBefore, 'round3 CR-002 Step 8 unchanged: digest must stay unchanged');
        assert.notEqual(st.steps[8].status, 'pending', 'round3 CR-002 Step 8 unchanged: Step 8 must start after the silent reload');
      } finally {
        fs.rmSync(same.root, { recursive: true, force: true });
      }
    }
  });

  await t.test('round3 CR-001/CR-002: command-mode Step 4 gate entry reloads config before verification gates (a mid-run malformed edit fails closed with Step 4 incomplete; a mid-run valid edit emits one notice and persists the digest; unchanged config stays silent)', () => {
    const r3BaseCfg = () => ({
      specsDir: '{projectRoot}/.sdw/specs',
      stateDir: '{projectRoot}/.sdw/state',
      enableTestingFeatures: false,
      securityChecksEnabled: false,
      scmProvider: 'none',
      activeProfile: 'baseline',
      enableMultiAgent: false,
      runner: { idleTimeoutMs: 300000 },
      profiles: { baseline: { implement: { model: 'current', effort: 'low' } } },
      llmConfig: { implement: { model: 'current', effort: 'low' } }
    });
    const captureOut = (fn) => {
      const lines = [];
      const origLog = console.log;
      const origErr = console.error;
      console.log = (...a) => { lines.push(a.join(' ')); };
      console.error = (...a) => { lines.push(a.join(' ')); };
      try {
        return { code: fn(), output: lines.join('\n') };
      } finally {
        console.log = origLog;
        console.error = origErr;
      }
    };
    const notices = (r) => r.output.split('\n').filter((l) => /\[sdw-run\] config\.json reloaded/.test(l)).length;
    const runCommandMode = (mutateSnippet, editedCfg = null) => {
      const root = setupRepo({ git: true });
      fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify(r3BaseCfg(), null, 2), 'utf8');
      execSync('git add .sdw/config.json && git commit -qm "baseline config"', { cwd: root, stdio: 'ignore' });
      if (editedCfg) fs.writeFileSync(path.join(root, '.r3-edit.json'), JSON.stringify(editedCfg, null, 2), 'utf8');
      const digestBefore = sdwRun.configDigestFromSnapshot(sdwRun.reloadableSnapshotFromConfig(sdwRun.resolveDispatchConfig(root, {}, null)));
      const script = [
        "const fs = require('fs');",
        "fs.appendFileSync('app.cjs', '// command mode\\n');",
        mutateSnippet,
        'fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({',
        "  taskId: process.env.SDW_TASK_ID, status: 'success',",
        "  acIds: ['AC1','AC2','AC3','AC4','AC5','AC6'], filesChanged: ['app.cjs'], tests: [], summary: 'command mode'",
        '}));'
      ].filter(Boolean).join(' ');
      const r = captureOut(() => sdwRun.cmdRun({
        root,
        specPath: '.sdw/specs/dispatch-demo.md',
        skipReview: true,
        skipPr: true,
        implementation: { mode: 'command', segregateTests: false, command: `node -e "${script.replace(/"/g, '\\"')}"` }
      }));
      const st = stateManager.findLatestRunState(root);
      return { root, r, st, digestBefore };
    };

    const malformed = runCommandMode("fs.writeFileSync('.sdw/config.json', '{ invalid json');");
    try {
      assert.equal(malformed.r.code, 1, `round3 CR-001 command gate malformed: must exit 1, got ${malformed.r.code}: ${malformed.r.output}`);
      assert.match(malformed.r.output, /JSON parse/, `round3 CR-001 command gate malformed: output must name the parse error, got: ${malformed.r.output}`);
      assert.notEqual(malformed.st.steps[4].status, 'completed', 'round3 CR-001 command gate malformed: Step 4 must not complete');
      assert.equal(malformed.st.lastConfigDigest, malformed.digestBefore, 'round3 CR-001 command gate malformed: digest must not move');
    } finally {
      fs.rmSync(malformed.root, { recursive: true, force: true });
    }

    const edited = r3BaseCfg();
    edited.runner = { idleTimeoutMs: 12345 };
    const valid = runCommandMode("fs.copyFileSync('.r3-edit.json', '.sdw/config.json');", edited);
    try {
      assert.equal(valid.r.code, 0, `round3 CR-002 command gate valid edit: must exit 0, got ${valid.r.code}: ${valid.r.output}`);
      assert.equal(notices(valid.r), 1, `round3 CR-002 command gate valid edit: exactly one reload notice, got: ${valid.r.output}`);
      assert.notEqual(valid.st.lastConfigDigest, valid.digestBefore, 'round3 CR-002 command gate valid edit: digest must move and persist');
      assert.equal(valid.st.steps[4].status, 'completed', 'round3 CR-002 command gate valid edit: gates must complete Step 4 with the reloaded config');
    } finally {
      fs.rmSync(valid.root, { recursive: true, force: true });
    }

    const unchanged = runCommandMode(null);
    try {
      assert.equal(unchanged.r.code, 0, `round3 CR-002 command gate unchanged: must exit 0, got ${unchanged.r.code}: ${unchanged.r.output}`);
      assert.equal(notices(unchanged.r), 0, 'round3 CR-002 command gate unchanged: no reload notice');
      assert.equal(unchanged.st.lastConfigDigest, unchanged.digestBefore, 'round3 CR-002 command gate unchanged: digest must stay unchanged');
      assert.equal(unchanged.st.steps[4].status, 'completed', 'round3 CR-002 command gate unchanged: gates must complete Step 4');
    } finally {
      fs.rmSync(unchanged.root, { recursive: true, force: true });
    }
  });

  await t.test('00573 AC2-AC3 / INV3: sdw_runner buildDispatchArgv and sanitizedEnv match runners/registry.cjs byte-for-byte', () => {
    const sdwRunner = require('../skills/sdw-run/scripts/sdw_runner.cjs');
    const registry = require('../skills/sdw-run/scripts/runners/registry.cjs');

    const parityCases = [
      { agent: 'opencode', role: 'implement', model: 'opencode-go/beam-contributor', effort: 'high', promptText: 'do work' },
      { agent: 'antigravity', role: 'judge', model: 'gemini-helium-2', effort: 'medium', promptText: 'do work' },
      { agent: 'dsh', role: 'judge', promptText: 'do work' },
      { agent: 'claude-code', role: 'implement', model: 'claude-sonnet-4-5', promptText: 'do work' },
      { agent: 'cursor', role: 'implement', model: 'cursor-model', promptText: 'do work' },
      { agent: 'muse', role: 'implement', model: 'muse-model', effort: 'high', promptText: 'do work' }
    ];
    for (const ctx of parityCases) {
      const legacy = sdwRunner.buildDispatchArgv(ctx);
      const runnerRes = registry.createRunner(ctx.agent, {}).buildArgv({ ...ctx, nonInteractive: true });
      assert.deepEqual(runnerRes, legacy,
        `AC3/INV3: runner buildArgv(nonInteractive:true) must match sdwRunner.buildDispatchArgv for "${ctx.agent}"`);
    }

    const mixedEnv = {
      PATH: '/usr/bin',
      HOME: '/home/tester',
      CLAUDECODE: '1',
      ANTHROPIC_API_KEY: 'anth-key',
      ANTHROPIC_ADMIN_KEY: 'strip-me',
      OPENCODE_SESSION_ID: 'oc-1',
      ANTIGRAVITY_CONVERSATION_ID: 'agy-1',
      CURSOR_API_KEY: 'cur-key',
      CURSOR_SDK_TOKEN: 'sdk-tok',
      DEEPSEEK_API_KEY: 'ds-key',
      MUSE_SESSION_ID: 'muse-1'
    };
    for (const agent of ['opencode', 'antigravity', 'dsh', 'claude-code', 'cursor', 'muse']) {
      assert.deepEqual(
        registry.createRunner(agent, {}).sanitizeEnv(mixedEnv),
        sdwRunner.sanitizedEnv(mixedEnv, agent),
        `AC3: runner sanitizeEnv must match sdwRunner.sanitizedEnv for "${agent}"`
      );
    }
  });

  await t.test('00573 CR-002: CLI buildDispatchArgv omits muse default and antigravity none while formatDispatch keeps them', () => {
    const harnessAdapters = require('../skills/sdw-run/scripts/harness_adapters.cjs');
    const promptText = 'Read prompt.md and execute it exactly as written, then report back per its report contract.';
    // Muse: CLI (nonInteractive) effort=default omitted byte-for-byte; high kept.
    assert.deepEqual(
      sdwRunner.buildDispatchArgv({ agent: 'muse', role: 'implement', model: 'muse-model', effort: 'default', promptText }).argv,
      ['exec', '--model', 'muse-model', promptText],
      'CR-002 muse CLI: effort=default must not emit --reasoning-effort');
    assert.ok(
      sdwRunner.buildDispatchArgv({ agent: 'muse', role: 'implement', model: 'muse-model', effort: 'high', promptText }).argv.includes('--reasoning-effort'),
      'CR-002 muse CLI: effort=high must emit --reasoning-effort');
    const museFormatted = harnessAdapters.formatDispatch('muse', {
      role: 'implement', model: 'muse-model', effort: 'default', promptContent: promptText
    });
    assert.ok(museFormatted.command.includes('--reasoning-effort default'),
      `CR-002 muse formatDispatch: effort=default must be kept: ${museFormatted.command}`);
    // Antigravity: CLI effort=none omitted (with and without model effort suffix);
    // ranked efforts kept on both paths; default omitted on both paths.
    const agyNone = sdwRunner.buildDispatchArgv({
      agent: 'antigravity', role: 'judge', model: 'gemini-helium', effort: 'none', promptText
    });
    assert.ok(!agyNone.argv.includes('--effort'),
      `CR-002 antigravity CLI: effort=none must not emit --effort: ${agyNone.argv.join(' ')}`);
    const agyNoneSuffix = sdwRunner.buildDispatchArgv({
      agent: 'antigravity', role: 'judge', model: 'gemini-helium-none', effort: 'none', promptText
    });
    assert.ok(!agyNoneSuffix.argv.includes('--effort'),
      'CR-002 antigravity CLI: effort=none with suffixed model must not emit --effort');
    assert.ok(
      sdwRunner.buildDispatchArgv({ agent: 'antigravity', role: 'judge', model: 'gemini-helium', effort: 'medium', promptText }).argv.includes('--effort'),
      'CR-002 antigravity CLI: effort=medium must emit --effort');
    assert.ok(
      !sdwRunner.buildDispatchArgv({ agent: 'antigravity', role: 'judge', model: 'gemini-helium', effort: 'default', promptText }).argv.includes('--effort'),
      'CR-002 antigravity CLI: effort=default must not emit --effort');
    const agyFormatted = harnessAdapters.formatDispatch('antigravity', {
      role: 'judge', model: 'gemini-helium', effort: 'none', promptContent: promptText
    });
    assert.ok(agyFormatted.command.includes('--effort none'),
      `CR-002 antigravity formatDispatch: effort=none must be kept: ${agyFormatted.command}`);
    const agyFormattedDefault = harnessAdapters.formatDispatch('antigravity', {
      role: 'judge', model: 'gemini-helium', effort: 'default', promptContent: promptText
    });
    assert.ok(!agyFormattedDefault.command.includes('--effort'),
      `CR-002 antigravity formatDispatch: effort=default must not emit --effort: ${agyFormattedDefault.command}`);
    // Same-class sweep: claude and opencode already omit default on both paths.
    assert.ok(
      !sdwRunner.buildDispatchArgv({ agent: 'claude-code', role: 'implement', model: 'claude-sonnet-4-5', effort: 'default', promptText }).argv.includes('--effort'),
      'CR-002 sweep claude CLI: effort=default must not emit --effort');
    assert.ok(
      !harnessAdapters.formatDispatch('claude-code', { role: 'implement', model: 'claude-sonnet-4-5', effort: 'default', promptContent: promptText }).command.includes('--effort'),
      'CR-002 sweep claude formatDispatch: effort=default must not emit --effort');
    assert.deepEqual(
      sdwRunner.buildDispatchArgv({ agent: 'opencode', role: 'implement', model: 'opencode-go/beam-contributor', effort: 'default', promptText }).argv,
      ['run', '--auto', '-m', 'opencode-go/beam-contributor', promptText],
      'CR-002 sweep opencode CLI: effort=default must not be encoded in the model ref');
  });
});
});
}
