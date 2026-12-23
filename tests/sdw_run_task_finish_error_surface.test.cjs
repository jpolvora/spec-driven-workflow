'use strict';

// Spec 00213: surface captured git stderr on checkpoint and worktree
// commit/cherry-pick failures instead of only an exit code, while preserving
// successful checkpoint/tag behavior and the unaccepted-on-failure ordering.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync, spawnSync } = require('child_process');

const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const implementationRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');

const SPEC = `---
slug: demo
---
# Demo

## Acceptance Criteria
- AC1: The system shall surface git stderr on failure.
`;

const CONFIG = {
  scmProvider: 'none',
  useFeatureBranches: false,
  useWorktrees: false,
  runAllTests: false,
  requiredBuild: false,
  securityChecksEnabled: false,
  pushDelivery: false
};

function gitOut(root, args) {
  const proc = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  assert.equal(proc.status, 0, `git ${args.join(' ')} failed: ${proc.stderr || ''}`);
  return String(proc.stdout || '').trim();
}

function unsetLocalIdentity(root) {
  spawnSync('git', ['config', '--unset-all', 'user.name'], { cwd: root, encoding: 'utf8' });
  spawnSync('git', ['config', '--unset-all', 'user.email'], { cwd: root, encoding: 'utf8' });
}

function withNoGlobalIdentity(fn) {
  const keys = [
    'HOME', 'XDG_CONFIG_HOME', 'GIT_CONFIG_GLOBAL', 'GIT_CONFIG_SYSTEM', 'GIT_CONFIG_NOSYSTEM',
    'GIT_AUTHOR_NAME', 'GIT_AUTHOR_EMAIL', 'GIT_COMMITTER_NAME', 'GIT_COMMITTER_EMAIL'
  ];
  const saved = {};
  for (const key of keys) saved[key] = process.env[key];
  const emptyHome = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-no-identity-'));
  const emptyGlobal = path.join(emptyHome, '.gitconfig');
  fs.writeFileSync(emptyGlobal, '', 'utf8');
  process.env.HOME = emptyHome;
  process.env.XDG_CONFIG_HOME = emptyHome;
  process.env.GIT_CONFIG_GLOBAL = emptyGlobal;
  process.env.GIT_CONFIG_NOSYSTEM = '1';
  delete process.env.GIT_CONFIG_SYSTEM;
  delete process.env.GIT_AUTHOR_NAME;
  delete process.env.GIT_AUTHOR_EMAIL;
  delete process.env.GIT_COMMITTER_NAME;
  delete process.env.GIT_COMMITTER_EMAIL;
  try {
    return fn();
  } finally {
    for (const key of keys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
    fs.rmSync(emptyHome, { recursive: true, force: true });
  }
}

function setupRepo(withRunState = false) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00213-'));
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'specs', 'demo.md'), SPEC, 'utf8');
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify(CONFIG, null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(root, '.gitignore'), '.sdw/state/\n.sdw/worktrees/\n', 'utf8');
  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
  fs.writeFileSync(path.join(root, 'app.cjs'), '// baseline\n', 'utf8');
  execSync('git add .gitignore app.cjs .sdw/specs/demo.md .sdw/config.json', { cwd: root, stdio: 'ignore' });
  execSync('git commit -qm "feat(demo): baseline"', { cwd: root, stdio: 'ignore' });

  if (!withRunState) return { root };
  const state = stateManager.createRunState({ root, specPath: '.sdw/specs/demo.md' });
  state.dagTasks = [
    { id: 'task-1-impl', title: 'Implement AC1', role: 'implementation', coveredAcs: ['AC1'], dependencies: [] }
  ];
  state.steps[4] = {
    name: 'implementation',
    status: 'awaiting_implementation',
    tasks: {},
    gates: {},
    dispatch: { activeTaskId: 'task-1-impl', activeTaskIds: ['task-1-impl'], sequence: 1, dispatchedAt: new Date().toISOString(), abandonments: [] }
  };
  stateManager.saveRunState(root, state);
  return { root, runId: state.runId };
}

function captureConsoleError(fn) {
  const lines = [];
  const original = console.error;
  console.error = (...args) => lines.push(args.map(String).join(' '));
  try {
    const result = fn();
    return { result, output: lines.join('\n') };
  } finally {
    console.error = original;
  }
}

test('AC1 AC4 AC5: task finish surfaces git identity stderr, stays dispatched with no tag, retry succeeds once', () => {
  const { root, runId } = setupRepo(true);
  try {
    fs.appendFileSync(path.join(root, 'app.cjs'), '// task edit\n', 'utf8');
    const evidencePath = path.join(root, 'task-1-impl.evidence.json');
    fs.writeFileSync(evidencePath, JSON.stringify({
      taskId: 'task-1-impl',
      status: 'success',
      acIds: ['AC1'],
      filesChanged: ['app.cjs'],
      tests: [{ name: 'demo check', status: 'passed', command: 'node --test tests/sdw_run_task_finish_error_surface.test.cjs', result: 'exit 0' }],
      summary: 'Task edit for checkpoint stderr surface.'
    }, null, 2), 'utf8');

    const headBefore = gitOut(root, ['rev-parse', 'HEAD']);
    unsetLocalIdentity(root);

    const first = withNoGlobalIdentity(() => captureConsoleError(() => sdwRun.cmdTaskFinish({
      root, runId, taskId: 'task-1-impl', evidencePath, noWorktrees: true
    })));
    assert.equal(first.result, 1, `task finish must exit non-zero on checkpoint failure, output: ${first.output}`);
    assert.match(first.output, /Error: Failed to checkpoint task "task-1-impl":/, 'failure output keeps checkpoint context');
    assert.match(first.output, /Author identity unknown|empty ident|user\.name|user\.email/i, `stderr text must be surfaced, got: ${first.output}`);

    const afterFail = stateManager.loadRunState(root, runId);
    assert.equal(afterFail.steps[4].dispatch.activeTaskId, 'task-1-impl', 'task stays dispatched after failed checkpoint');
    const failedRecord = afterFail.steps[4].tasks['task-1-impl'];
    assert.ok(!failedRecord || failedRecord.status !== 'completed', 'task must not be marked completed on failure');
    assert.equal(gitOut(root, ['rev-parse', 'HEAD']), headBefore, 'no completion commit on failure');
    assert.equal(gitOut(root, ['tag', '--list']), '', 'no checkpoint tag on failure');

    // Retry the same unchanged evidence after fixing the reported identity.
    execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
    execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
    const second = withNoGlobalIdentity(() => captureConsoleError(() => sdwRun.cmdTaskFinish({
      root, runId, taskId: 'task-1-impl', evidencePath, noWorktrees: true
    })));
    assert.equal(second.result, 0, `retry with fixed identity must succeed, output: ${second.output}`);

    const afterRetry = stateManager.loadRunState(root, runId);
    const record = afterRetry.steps[4].tasks['task-1-impl'];
    assert.equal(record.status, 'completed', 'retry accepts the task');
    assert.ok(record.checkpointTag, 'retry creates the checkpoint tag');
    const tags = gitOut(root, ['tag', '--list']).split('\n').filter(Boolean);
    assert.deepEqual(tags, [record.checkpointTag], 'exactly one checkpoint tag after retry');
    assert.equal(gitOut(root, ['rev-parse', record.checkpointTag]), gitOut(root, ['rev-parse', 'HEAD']), 'tag points at checkpoint commit');
    const subjects = gitOut(root, ['log', '--pretty=%s', '-20']).split('\n').filter(Boolean);
    assert.equal(subjects.filter((s) => s === 'task(demo): task-1-impl').length, 1, 'exactly one checkpoint commit, no duplicate');
    assert.match(gitOut(root, ['show', 'HEAD:app.cjs']), /task edit/, 'checkpoint commit carries the task edit');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC3: stageAndCommitOnly success preserves commit message and result shape', () => {
  const { root } = setupRepo();
  try {
    fs.appendFileSync(path.join(root, 'app.cjs'), '// direct edit\n', 'utf8');
    const res = sdwRun.stageAndCommitOnly(root, ['app.cjs'], 'task(demo): task-direct');
    assert.equal(res.committed, true);
    assert.deepEqual(res.files, ['app.cjs']);
    assert.equal(res.commitSha, gitOut(root, ['rev-parse', 'HEAD']));
    assert.equal(gitOut(root, ['log', '-1', '--pretty=%s']), 'task(demo): task-direct');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC2: integrateTaskWorktree surfaces commit stderr when identity is missing', () => {
  const { root } = setupRepo();
  try {
    const runId = 'run-00213-wt';
    const taskId = 'task-wt-1';
    const wt = implementationRunner.createTaskWorktree(root, runId, taskId);
    fs.appendFileSync(path.join(wt.worktreeAbs, 'app.cjs'), '// worktree edit\n', 'utf8');
    unsetLocalIdentity(root);

    const err = withNoGlobalIdentity(() => {
      try {
        implementationRunner.integrateTaskWorktree({
          targetRoot: root,
          specSlug: 'demo',
          taskId,
          taskWorktreeAbs: wt.worktreeAbs,
          taskWorktreeRel: wt.worktreeRel,
          taskBranch: wt.branch
        });
        return null;
      } catch (e) {
        return e;
      }
    });
    assert.ok(err, 'integration must throw on commit failure');
    assert.match(err.message, /Failed to commit changes for task task-wt-1/, 'commit failure keeps context');
    assert.match(err.message, /Author identity unknown|empty ident|user\.name|user\.email/i, `stderr must be surfaced, got: ${err.message}`);
    assert.equal(fs.existsSync(wt.worktreeAbs), true, 'worktree preserved on commit failure');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC2: integrateTaskWorktree cherry-pick conflict preserves metadata and appends stderr', () => {
  const { root } = setupRepo();
  try {
    const runId = 'run-00213-conflict';
    const taskId = 'task-wt-2';
    const wt = implementationRunner.createTaskWorktree(root, runId, taskId);
    fs.writeFileSync(path.join(root, 'app.cjs'), '// primary version\n', 'utf8');
    execSync('git add app.cjs', { cwd: root, stdio: 'ignore' });
    execSync('git commit -qm "primary edit"', { cwd: root, stdio: 'ignore' });
    fs.writeFileSync(path.join(wt.worktreeAbs, 'app.cjs'), '// worktree version\n', 'utf8');
    const worktreeSha = gitOut(wt.worktreeAbs, ['rev-parse', 'HEAD']);

    let err = null;
    try {
      implementationRunner.integrateTaskWorktree({
        targetRoot: root,
        specSlug: 'demo',
        taskId,
        taskWorktreeAbs: wt.worktreeAbs,
        taskWorktreeRel: wt.worktreeRel,
        taskBranch: wt.branch
      });
    } catch (e) {
      err = e;
    }
    assert.ok(err, 'cherry-pick conflict must throw');
    assert.equal(err.isConflict, true, 'conflict flag preserved');
    // integrate commits inside the worktree first; the thrown SHA is that commit.
    assert.ok(err.commitSha && err.commitSha !== worktreeSha, 'thrown error carries the worktree commit SHA');
    assert.equal(gitOut(wt.worktreeAbs, ['rev-parse', 'HEAD']), err.commitSha);
    assert.match(err.message, /Cherry-pick conflict during integration of task task-wt-2/, 'conflict message preserved');
    assert.match(err.message, /Worktree preserved at/, 'preserved-worktree note preserved');
    assert.match(err.message, /could not apply|error:|CONFLICT/i, `captured stderr appended, got: ${err.message}`);
    assert.equal(fs.existsSync(wt.worktreeAbs), true, 'worktree preserved on conflict');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
