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
    execSync(`git worktree add -q "${wtRel}" -b "sdw-${state.runId}-${taskId}" HEAD`, { cwd: root, stdio: 'ignore' });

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
    execSync(`git worktree add -q "${wtRel}" -b "sdw-${state.runId}-${taskId}" HEAD`, { cwd: root, stdio: 'ignore' });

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
    execSync(`git worktree add -q "${wtRel}" -b "sdw-${state.runId}-${taskId}" HEAD`, { cwd: root, stdio: 'ignore' });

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
