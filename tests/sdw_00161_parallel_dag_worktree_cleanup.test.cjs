'use strict';

// Spec 00161 remediation regressions:
// CR-002: task finish must clean up the branch actually created by
// createTaskWorktree (`task/{runId}/{taskId}`), so a later dispatch is not
// blocked by a stale branch.
// CR-003: partial worktree creation failure must remove every worktree and
// branch created so far, so a later `task finish` never integrates an unused
// empty worktree.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execSync, spawnSync } = require('node:child_process');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const implementationRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');
const { installJudgeEnv } = require('./fixtures/judge_env.cjs');

installJudgeEnv();

const SLUG = 'fixture-00161-cleanup';
const RUN_ID = 'run-00161-cleanup';
const SPEC_REL = '.sdw/specs/cleanup-fixture.md';
const FILES = ['src/a.cjs', 'src/b.cjs', 'src/c.cjs', 'src/d.cjs', 'src/e.cjs', 'src/f.cjs'];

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
    'Exercises parallel DAG worktree cleanup and re-dispatch safety.',
    '',
    '## Target Files',
    ...files.map((file) => `- \`${file}\``),
    '',
    '## Acceptance Criteria',
    ...acs,
    ''
  ].join('\n');
}

function setupGitRepo({ acCount = 1, files = ['app.cjs'] } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00161-cleanup-'));
  const spec = acCount === 1 && files.length === 1 ? [
    '---',
    `slug: ${SLUG}`,
    `title: "${SLUG}"`,
    '---',
    '# Specification',
    '',
    '## Description',
    'Single-task finish fixture.',
    '',
    '## Acceptance Criteria',
    '- AC1: The system shall integrate the single task.',
    ''
  ].join('\n') : buildSpec(acCount, files);
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  fs.writeFileSync(path.join(root, SPEC_REL), spec, 'utf8');
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), `${JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    enableParallelDAG: true,
    useWorktrees: true,
    implementation: { mode: 'subagent', segregateTests: false, testPatterns: [] },
    dag: { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 }
  }, null, 2)}\n`, 'utf8');
  for (const file of files) {
    fs.mkdirSync(path.join(root, path.dirname(file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), '// baseline\n', 'utf8');
  }
  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email test@example.com', { cwd: root, stdio: 'ignore' });
  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
  execSync('git add -A', { cwd: root, stdio: 'ignore' });
  execSync('git commit -qm baseline', { cwd: root, stdio: 'ignore' });
  return { root, spec };
}

function branchExists(root, branch) {
  const proc = spawnSync('git', ['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`], { cwd: root, stdio: 'ignore' });
  return proc.status === 0;
}

function writeEvidence(root, taskId, acIds, filesChanged) {
  const evidencePath = path.join(root, `${taskId}.evidence.json`);
  fs.writeFileSync(evidencePath, JSON.stringify({
    taskId,
    status: 'success',
    acIds,
    filesChanged,
    tests: [{ name: `${taskId} focused check`, status: 'passed' }],
    summary: `${taskId} completed`
  }, null, 2), 'utf8');
  return evidencePath;
}

test('00161 CR-002: task finish removes the created task/{runId}/{taskId} branch and worktree', () => {
  const { root } = setupGitRepo();
  try {
    const dagTasks = [{
      id: 'task-1',
      title: 'task-1',
      role: 'implementation',
      level: 0,
      parallelizable: true,
      coveredAcs: ['AC1'],
      targetFiles: ['app.cjs'],
      dependencies: [],
      status: 'pending'
    }];
    const state = stateManager.createRunState({ root, specPath: SPEC_REL, slug: SLUG, runId: RUN_ID, overwrite: true });
    state.specPath = SPEC_REL;
    state.status = 'paused';
    state.currentStep = 4;
    state.dagTasks = dagTasks;
    state.steps[3].status = 'completed';
    state.steps[3].output = { tasks: dagTasks, execMode: 'parallel' };
    state.steps[4].status = 'awaiting_implementation';
    state.steps[4].dispatch = {
      activeTaskIds: ['task-1'],
      activeTaskId: 'task-1',
      sequence: 1,
      dispatchedAt: new Date().toISOString(),
      abandonments: [],
      baseline: implementationRunner.captureDispatchBaseline(root)
    };
    state.steps[4].tasks['task-1'] = {
      id: 'task-1',
      role: 'implementation',
      title: 'task-1',
      status: 'dispatched',
      targetFiles: ['app.cjs'],
      coveredAcs: ['AC1'],
      dependencies: [],
      sequence: 1,
      promptPath: '',
      evidencePath: '',
      workingDir: '.'
    };

    const worktree = implementationRunner.createTaskWorktree(root, RUN_ID, 'task-1');
    assert.equal(worktree.branch, `task/${RUN_ID}/task-1`);
    state.steps[4].tasks['task-1'].worktree = worktree.worktreeRel;
    state.steps[4].tasks['task-1'].worktreeBranch = worktree.branch;
    stateManager.saveRunState(root, state);

    fs.appendFileSync(path.join(worktree.worktreeAbs, 'app.cjs'), '// task-1 work\n', 'utf8');
    const evidencePath = writeEvidence(root, 'task-1', ['AC1'], ['app.cjs']);
    const finished = withCapturedConsole(() => sdwRun.cmdTaskFinish({
      root, runId: RUN_ID, taskId: 'task-1', evidencePath
    }));
    assert.equal(finished.result, 0, `task finish succeeds: ${finished.output}`);
    assert.doesNotMatch(finished.output, /Failed to cleanly remove worktree/i, 'cleanup succeeds without warning');
    assert.match(fs.readFileSync(path.join(root, 'app.cjs'), 'utf8'), /task-1 work/, 'worktree change is integrated');
    assert.equal(fs.existsSync(worktree.worktreeAbs), false, 'task worktree is removed');
    assert.equal(branchExists(root, worktree.branch), false, 'created task branch is deleted');
    const after = stateManager.loadRunState(root, RUN_ID);
    assert.equal(after.worktrees[0].branch, worktree.branch, 'state records the branch actually created');
    assert.equal(after.steps[4].tasks['task-1'].status, 'completed');

    // A later re-dispatch must not fail with "branch already exists".
    const redispatched = implementationRunner.createTaskWorktree(root, RUN_ID, 'task-1');
    assert.equal(redispatched.branch, worktree.branch, 're-dispatch can create the same task branch again');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00161 CR-003: partial worktree creation failure cleans up prior worktrees and branches', () => {
  const { root, spec } = setupGitRepo({ acCount: 12, files: FILES });
  try {
    const config = sdwRun.loadProjectConfig(root, {});
    const plan = dagPlanner.generateDagPlan(spec, {
      slug: SLUG,
      blueprint: { targetFiles: FILES },
      targetRoot: root,
      segregateTests: false,
      config,
      quiet: true
    });
    assert.notEqual(plan.refused, true, `fixture plan succeeds: ${plan.error || ''}`);
    const flagged = plan.tasks.filter((task) => task.parallelizable === true);
    assert.ok(flagged.length >= 2, 'fixture must hold a multi-task wave');
    const level = Math.min(...flagged.map((task) => task.level));
    const wave = flagged.filter((task) => task.level === level);
    assert.ok(wave.length >= 2, 'lowest parallel wave holds several tasks');

    const state = stateManager.createRunState({ root, specPath: SPEC_REL, slug: SLUG, runId: RUN_ID, overwrite: true });
    state.specPath = SPEC_REL;
    state.status = 'paused';
    state.currentStep = 4;
    state.enableParallelDAG = true;
    state.parallelDag = { enabled: true };
    state.useWorktrees = true;
    state.worktreeDecision = { effective: true, source: 'parallel-dag' };
    state.dagTasks = plan.tasks;
    state.steps[3].status = 'completed';
    state.steps[3].output = { tasks: plan.tasks, execMode: plan.execMode, levels: plan.levels };
    state.steps[4].status = 'awaiting_implementation';
    stateManager.saveRunState(root, state);

    // Fail creation on a later wave task after earlier task worktrees exist.
    const failedTask = wave[wave.length - 1];
    execSync(`git branch task/${RUN_ID}/${failedTask.id}`, { cwd: root, stdio: 'ignore' });

    const dispatched = withCapturedConsole(() => sdwRun.dispatchNextTask({
      targetRoot: root,
      state: stateManager.loadRunState(root, RUN_ID),
      dagPlan: { tasks: plan.tasks, execMode: plan.execMode },
      specAcs: dagPlanner.parseAcceptanceCriteria(spec),
      specSlug: SLUG,
      specPath: SPEC_REL,
      options: {},
      config
    }));
    assert.equal(dispatched.result.ok, true, `dispatch falls back successfully: ${dispatched.result.reason || ''}`);
    const envelope = dispatched.result.envelope
      || (Array.isArray(dispatched.result.envelopes) ? dispatched.result.envelopes[0] : null);
    assert.ok(envelope, 'fallback dispatches one task sequentially');
    assert.equal(envelope.fallbackReason, 'worktree-creation-failed');
    assert.equal(envelope.worktree, undefined, 'fallback task is not bound to a worktree');

    const readyId = envelope.taskId;
    const readyHexists = fs.existsSync(path.join(root, '.sdw', 'worktrees', RUN_ID, readyId));
    assert.equal(readyHexists, false, 'partially created worktree is removed');
    assert.equal(branchExists(root, `task/${RUN_ID}/${readyId}`), false, 'partially created task branch is deleted');
    const cleanup = dispatched.result.state.parallelDag.worktreeCleanup;
    assert.ok(Array.isArray(cleanup) && cleanup.length >= 1, 'cleanup outcome is recorded on state.parallelDag');
    const readyCleanup = cleanup.find((entry) => entry.taskId === readyId);
    assert.ok(readyCleanup, 'cleanup records the worktree created before the failure');
    assert.equal(readyCleanup.worktreeRemoved, true);
    assert.deepEqual(readyCleanup.branchesDeleted, [`task/${RUN_ID}/${readyId}`]);
    assert.equal(readyCleanup.pruneRequired, false);

    // Later `task finish` must use the primary tree, never an unused empty worktree.
    stateManager.saveRunState(root, dispatched.result.state);
    const readyTask = plan.tasks.find((task) => task.id === readyId);
    const targetFile = readyTask.targetFiles[0];
    fs.appendFileSync(path.join(root, targetFile), '// primary work\n', 'utf8');
    const evidencePath = writeEvidence(root, readyId, readyTask.coveredAcs, [targetFile]);
    const finished = withCapturedConsole(() => sdwRun.cmdTaskFinish({
      root, runId: RUN_ID, taskId: readyId, evidencePath
    }));
    assert.equal(finished.result, 0, `task finish succeeds after partial cleanup: ${finished.output}`);
    assert.doesNotMatch(finished.output, /Failed to commit changes|Worktree integration failed/i);
    const after = stateManager.loadRunState(root, RUN_ID);
    assert.equal(after.steps[4].tasks[readyId].status, 'completed');
    assert.equal(Array.isArray(after.worktrees) && after.worktrees.some((w) => w.taskId === readyId), false,
      'no worktree integration is recorded for the fallback task');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
