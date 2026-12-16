'use strict';

// Spec 00123-us-174-retro-retro-105-allow-no-change (issue #174, retro RETRO-105)
// `task finish` must accept an explicit no-change completion for a non-refine
// task when the evidence records `filesChanged: []` plus a non-empty
// reason/summary stating the criteria were already satisfied (verified by
// named tests). Genuine failures still fail closed.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const { validateEvidence } = require('../skills/sdw-run/scripts/evidence_validator.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const implementationRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');

const ROOT = path.resolve(__dirname, '..');

function noChangeEvidence(overrides = {}) {
  return {
    taskId: 'task-2-impl',
    status: 'success',
    acIds: ['AC1'],
    filesChanged: [],
    noChange: true,
    noChangeReason: 'AC1 criteria were already satisfied by task-1-impl; verified by tests/sdw_run_evidence_schema.test.cjs',
    tests: [
      { name: 'AC1 already satisfied', status: 'passed', command: 'node --test tests/sdw_run_evidence_schema.test.cjs', result: 'exit 0' }
    ],
    summary: 'No production change needed: criteria already satisfied, verified by named tests.',
    ...overrides
  };
}

function validate(evidence, overrides = {}) {
  return validateEvidence(evidence, {
    expectedTaskId: 'task-2-impl',
    specAcs: ['AC1'],
    assignedAcIds: ['AC1'],
    projectRoot: ROOT,
    taskRole: 'implementation',
    ...overrides
  });
}

test('accepts no-change completion with reason and named tests for non-refine task', () => {
  const result = validate(noChangeEvidence());
  assert.deepEqual(result.errors, [], `unexpected errors: ${result.errors.join('; ')}`);
  assert.equal(result.valid, true, 'no-change evidence must validate for a non-refine (implementation) task');
});

test('rejects empty filesChanged without a no-change reason (exact fallback message)', () => {
  const result = validate(noChangeEvidence({ noChange: false, noChangeReason: undefined }));
  assert.equal(result.valid, false, 'empty filesChanged without no-change marker must fail closed');
  assert.ok(
    result.errors.includes('"filesChanged" must be a non-empty array of project-relative file paths.'),
    `expected the exact legacy fallback error, got: ${JSON.stringify(result.errors)}`
  );
});

test('rejects no-change completion with empty reason (reason required)', () => {
  const result = validate(noChangeEvidence({ noChangeReason: '   ', summary: 'No change.' }));
  assert.equal(result.valid, false, 'no-change without a non-empty reason must be rejected');
  assert.ok(
    result.errors.some((e) => /noChangeReason|reason/i.test(e)),
    `expected a reason-required error, got: ${JSON.stringify(result.errors)}`
  );
});

test('rejects no-change completion with no named tests (verification still required)', () => {
  const result = validate(noChangeEvidence({ tests: [] }));
  assert.equal(result.valid, false, 'no-change must still name the verifying tests');
  assert.ok(
    result.errors.some((e) => /test/i.test(e)),
    `expected a tests-required error, got: ${JSON.stringify(result.errors)}`
  );
});

test('failure-after-completion: non-success status still fails closed even with no-change', () => {
  const result = validate(noChangeEvidence({ status: 'failed' }));
  assert.equal(result.valid, false, 'failed evidence must never finish a task, no-change or not');
});

// CR-001 regression: the no-change allowance is fail-closed on the status
// field itself. A missing, null, or empty status is NOT a success and must
// reject the no-change claim (and with it the empty filesChanged).
test('rejects no-change completion when status is missing (fail-open shape)', () => {
  const evidence = noChangeEvidence();
  delete evidence.status;
  const result = validate(evidence);
  assert.equal(result.valid, false, 'missing status must not count as success for a no-change claim');
  assert.ok(
    result.errors.some((e) => /"status" must be "success"/.test(e)),
    `expected the status-required error, got: ${JSON.stringify(result.errors)}`
  );
});

test('rejects no-change completion when status is null or empty', () => {
  for (const status of [null, '']) {
    const result = validate(noChangeEvidence({ status }));
    assert.equal(result.valid, false, `status ${JSON.stringify(status)} must reject a no-change claim`);
    assert.ok(
      result.errors.some((e) => /"status" must be "success"/.test(e)),
      `expected the status-required error for ${JSON.stringify(status)}, got: ${JSON.stringify(result.errors)}`
    );
  }
});

test('accepts case- and whitespace-normalized explicit success status', () => {
  const result = validate(noChangeEvidence({ status: 'SUCCESS ' }));
  assert.equal(result.valid, true, `normalized success must stay valid: ${result.errors.join('; ')}`);
});

test('legacy records predating the no-change marker still validate unchanged', () => {
  const legacy = {
    taskId: 'task-2-impl',
    status: 'success',
    acIds: ['AC1'],
    filesChanged: ['package.json'],
    summary: 'regular change'
  };
  const result = validate(legacy);
  assert.deepEqual(result.errors, [], `legacy evidence must stay valid: ${result.errors.join('; ')}`);
  assert.equal(result.valid, true);
});

// Consumer-derived contract (named consumer: `task finish` in
// skills/sdw-run/scripts/sdw_run.cjs, outside the spec's own files): the
// finish handler must compute the empty-files allowance not only from
// refineMode but also from the evidence's explicit no-change record.
test('consumer contract: task finish allowance considers refineMode and no-change evidence', () => {
  const source = fs.readFileSync(
    path.join(ROOT, 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs'),
    'utf8'
  );
  assert.match(
    source,
    /allowEmptyFilesChanged\s*:[^;\n]*refineMode/,
    'task finish passes allowEmptyFilesChanged from refineMode'
  );
  assert.match(
    source,
    /noChange/i,
    'task finish wires the no-change allowance (evidence.noChange) into evidence validation'
  );
});

// CR-002 (round 2) regression: the no-change claim's only proof is its named
// verifying test, so a failed entry beside a passing entry contradicts the
// claim and must fail closed. A skipped entry stays legitimate.
test('rejects no-change completion when a named test failed beside a passing one', () => {
  const result = validate(noChangeEvidence({
    tests: [
      { name: 'criteria already satisfied', status: 'passed', command: 'node --test x', result: 'exit 0' },
      { name: 'adversarial probe', status: 'failed', command: 'node --test x', result: 'exit 1' }
    ]
  }));
  assert.equal(result.valid, false, 'a failed test beside a passing one must reject the no-change claim');
  assert.ok(
    result.errors.some((e) => /failed test/i.test(e)),
    `expected a contradictory-failure error, got: ${JSON.stringify(result.errors)}`
  );
});

test('rejects no-change completion when every named test failed', () => {
  const result = validate(noChangeEvidence({
    tests: [{ name: 'criteria check', status: 'failed', command: 'node --test x', result: 'exit 1' }]
  }));
  assert.equal(result.valid, false, 'all-failed tests must reject the no-change claim');
});

test('accepts no-change completion when an extra named test is skipped', () => {
  const result = validate(noChangeEvidence({
    tests: [
      { name: 'criteria already satisfied', status: 'passed', command: 'node --test x', result: 'exit 0' },
      { name: 'not applicable here', status: 'skipped', command: 'node --test y', result: 'skipped' }
    ]
  }));
  assert.deepEqual(result.errors, [], `a skipped entry must not disqualify the claim: ${result.errors.join('; ')}`);
  assert.equal(result.valid, true);
});

// ---------------------------------------------------------------------------
// CR-002/CR-004 behavioral coverage: the worktree cleanup helper and the
// `task finish` no-change path end to end.
// ---------------------------------------------------------------------------

const E2E_SPEC = `---
slug: no-change-demo
---
# No Change Demo

A specification whose criteria are already satisfied.

## Implementation Plan

## Acceptance Criteria
- AC1: The system shall read the input.
- AC2: The system shall report the result.
`;

const E2E_CONFIG = {
  scmProvider: 'none',
  useFeatureBranches: false,
  useWorktrees: true,
  runAllTests: false,
  requiredBuild: false,
  securityChecksEnabled: false,
  pushDelivery: false
};

function setupFinishRepo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-nochange-'));
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'specs', 'no-change-demo.md'), E2E_SPEC, 'utf8');
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify(E2E_CONFIG, null, 2) + '\n', 'utf8');
  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
  fs.writeFileSync(path.join(root, 'app.cjs'), '// existing implementation\n');
  execSync('git add .sdw app.cjs', { cwd: root, stdio: 'ignore' });
  execSync('git commit -qm "feat(no-change-demo): baseline"', { cwd: root, stdio: 'ignore' });

  const state = stateManager.createRunState({ root, specPath: '.sdw/specs/no-change-demo.md' });
  state.dagTasks = [
    { id: 'task-1-impl', title: 'Implement AC1', role: 'implementation', coveredAcs: ['AC1'], dependencies: [] },
    { id: 'task-2-impl', title: 'Implement AC2', role: 'implementation', coveredAcs: ['AC2'], dependencies: ['task-1-impl'] }
  ];
  state.steps[4] = { name: 'implementation', status: 'awaiting_implementation', tasks: {}, gates: {}, dispatch: { activeTaskId: 'task-1-impl', sequence: 1, dispatchedAt: new Date().toISOString(), abandonments: [] } };
  stateManager.saveRunState(root, state);
  return { root, runId: state.runId };
}

function createTaskWorktreeFor(root, runId, taskId) {
  const rel = `.sdw/worktrees/${runId}/${taskId}`;
  execSync(`git worktree add "${rel}" -b "task/${runId}/${taskId}" HEAD`, { cwd: root, stdio: 'ignore' });
  return { worktreeRel: rel, worktreeAbs: path.join(root, rel), branch: `task/${runId}/${taskId}` };
}

function branchExists(root, branch) {
  const r = require('child_process').spawnSync('git', ['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`], { cwd: root });
  return r.status === 0;
}

// Force `git branch -D` to fail without touching the branch: a stale lock file
// on the loose ref makes the delete refuse, which is one real cause of a leaked
// no-change task branch (a locked or concurrently-modified ref).
function lockBranchRef(root, branch) {
  const lockPath = path.join(root, '.git', 'refs', 'heads', `${branch}.lock`);
  fs.mkdirSync(path.dirname(lockPath), { recursive: true });
  fs.writeFileSync(lockPath, '', 'utf8');
  return lockPath;
}

function noChangeEvidenceFor(taskId, overrides = {}) {
  const evidence = {
    taskId,
    status: 'success',
    acIds: [taskId === 'task-1-impl' ? 'AC1' : 'AC2'],
    filesChanged: [],
    noChange: true,
    noChangeReason: 'Criteria were already satisfied by the baseline implementation; verified by tests.',
    tests: [
      { name: 'criteria already satisfied', status: 'passed', command: 'node --test tests/sdw_run_no_change_finish.test.cjs', result: 'exit 0' }
    ],
    summary: 'No production change needed: criteria already satisfied, verified by named tests.'
  };
  return { ...evidence, ...overrides };
}

test('cleanupNoChangeTaskWorktree removes the task worktree and branch', () => {
  const { root, runId } = setupFinishRepo();
  try {
    const wt = createTaskWorktreeFor(root, runId, 'task-1-impl');
    assert.equal(fs.existsSync(wt.worktreeAbs), true, 'precondition: worktree exists');
    assert.equal(branchExists(root, wt.branch), true, 'precondition: task branch exists');

    const cleaned = sdwRun.cleanupNoChangeTaskWorktree(root, { worktreeRel: wt.worktreeRel, branches: [wt.branch] });
    assert.equal(cleaned.worktreeRemoved, true);
    assert.deepEqual(cleaned.branchesDeleted, [wt.branch]);
    assert.equal(cleaned.pruneRequired, false);
    assert.equal(fs.existsSync(wt.worktreeAbs), false, 'worktree must be removed');
    assert.equal(branchExists(root, wt.branch), false, 'task branch must be deleted');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('cleanupNoChangeTaskWorktree records pruneRequired when only the branch delete fails', () => {
  const { root, runId } = setupFinishRepo();
  try {
    const wt = createTaskWorktreeFor(root, runId, 'task-1-impl');
    lockBranchRef(root, wt.branch);

    const cleaned = sdwRun.cleanupNoChangeTaskWorktree(root, { worktreeRel: wt.worktreeRel, branches: [wt.branch] });
    assert.equal(cleaned.worktreeRemoved, true, 'the worktree itself still removes cleanly');
    assert.deepEqual(cleaned.branchesDeleted, [], 'the locked branch is not reported as deleted');
    assert.deepEqual(cleaned.branchesRemaining, [wt.branch], 'the leaked branch must be surfaced');
    assert.equal(cleaned.pruneRequired, true, 'a still-present branch must require pruning');
    assert.equal(fs.existsSync(wt.worktreeAbs), false, 'worktree removed');
    assert.equal(branchExists(root, wt.branch), true, 'precondition: the branch survived');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('cleanupNoChangeTaskWorktree tolerates an already-deleted branch without flagging pruning', () => {
  const { root, runId } = setupFinishRepo();
  try {
    const cleaned = sdwRun.cleanupNoChangeTaskWorktree(root, {
      worktreeRel: '',
      branches: [`task/${runId}/task-1-impl`]
    });
    assert.deepEqual(cleaned.branchesDeleted, []);
    assert.deepEqual(cleaned.branchesRemaining, [], 'an absent branch is not a leak');
    assert.equal(cleaned.pruneRequired, false, 'an absent worktree and branch are already clean');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('task finish records prune_required_no_change when the branch delete fails', () => {
  const { root, runId } = setupFinishRepo();
  try {
    const wt = createTaskWorktreeFor(root, runId, 'task-1-impl');
    const evidencePath = path.join(root, 'task-1-impl.evidence.json');
    fs.writeFileSync(evidencePath, JSON.stringify(noChangeEvidenceFor('task-1-impl'), null, 2), 'utf8');
    lockBranchRef(root, wt.branch);

    const code = sdwRun.cmdTaskFinish({ root, runId, taskId: 'task-1-impl', evidencePath, worktrees: true });
    assert.equal(code, 0, 'a leaked branch does not reject the accepted no-change task');

    const state = stateManager.loadRunState(root, runId);
    const record = state.worktrees.find((w) => w.taskId === 'task-1-impl');
    assert.ok(record, `run state must record the task worktree, got: ${JSON.stringify(state.worktrees)}`);
    assert.equal(record.status, 'prune_required_no_change', 'branch-delete failure alone must record prune_required_no_change');
    assert.deepEqual(record.branchesRemaining, [wt.branch], 'the leaked branch must be discoverable from run state');
    assert.equal(branchExists(root, wt.branch), true, 'precondition: the branch survived');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('task finish accepts no-change evidence end to end and cleans up worktree + branch', () => {
  const { root, runId } = setupFinishRepo();
  try {
    const wt = createTaskWorktreeFor(root, runId, 'task-1-impl');
    const evidencePath = path.join(root, 'task-1-impl.evidence.json');
    fs.writeFileSync(evidencePath, JSON.stringify(noChangeEvidenceFor('task-1-impl'), null, 2), 'utf8');

    const code = sdwRun.cmdTaskFinish({ root, runId, taskId: 'task-1-impl', evidencePath, worktrees: true });
    assert.equal(code, 0, 'no-change evidence must finish the task');

    const state = stateManager.loadRunState(root, runId);
    const record = state.steps[4].tasks['task-1-impl'];
    assert.equal(record.status, 'completed');
    assert.equal(record.noChange, true, 'the task record must carry the no-change marker');
    assert.equal(record.checkpointTag, null, 'a no-change completion creates no checkpoint tag');
    assert.equal(fs.existsSync(wt.worktreeAbs), false, 'the skipped integration must not leak the worktree');
    assert.equal(branchExists(root, wt.branch), false, 'the skipped integration must not leak the task branch');
    assert.ok(
      Array.isArray(state.worktrees) && state.worktrees.some((w) => w.taskId === 'task-1-impl' && w.status === 'removed_no_change'),
      `run state must record the no-change cleanup, got: ${JSON.stringify(state.worktrees)}`
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('task finish rejects no-change evidence with missing status and keeps the task dispatched', () => {
  const { root, runId } = setupFinishRepo();
  try {
    const wt = createTaskWorktreeFor(root, runId, 'task-1-impl');
    const evidencePath = path.join(root, 'task-1-impl.evidence.json');
    const evidence = noChangeEvidenceFor('task-1-impl');
    delete evidence.status;
    fs.writeFileSync(evidencePath, JSON.stringify(evidence, null, 2), 'utf8');

    const code = sdwRun.cmdTaskFinish({ root, runId, taskId: 'task-1-impl', evidencePath, worktrees: true });
    assert.equal(code, 1, 'missing status must fail the finish');

    const state = stateManager.loadRunState(root, runId);
    assert.equal(state.steps[4].dispatch.activeTaskId, 'task-1-impl', 'the task stays dispatched');
    assert.equal(state.steps[4].tasks['task-1-impl'] && state.steps[4].tasks['task-1-impl'].status, undefined, 'no completion is recorded');
    assert.equal(fs.existsSync(wt.worktreeAbs), true, 'a rejected task keeps its worktree for retry');
    assert.equal(branchExists(root, wt.branch), true, 'a rejected task keeps its branch for retry');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Review regression (PR #181): a no-change claim must be corroborated by
// the tree. Edits made since dispatch reject the claim and leave the task
// dispatched; inherited baseline dirt with an unchanged hash and untracked
// files stay accepted in primary mode.
// ---------------------------------------------------------------------------

function setDispatchBaseline(root, runId) {
  const state = stateManager.loadRunState(root, runId);
  state.steps[4].dispatch.baseline = implementationRunner.captureDispatchBaseline(root);
  stateManager.saveRunState(root, state);
  return state.steps[4].dispatch.baseline;
}

function finishNoChangePrimary(root, runId, taskId = 'task-1-impl', evidenceOverrides = {}) {
  const evidencePath = path.join(root, `${taskId}.evidence.json`);
  fs.writeFileSync(evidencePath, JSON.stringify(noChangeEvidenceFor(taskId, evidenceOverrides), null, 2), 'utf8');
  return sdwRun.cmdTaskFinish({ root, runId, taskId, evidencePath, noWorktrees: true });
}

test('task finish rejects a no-change claim when a tracked file was edited and staged after dispatch (primary)', () => {
  const { root, runId } = setupFinishRepo();
  try {
    setDispatchBaseline(root, runId);
    fs.appendFileSync(path.join(root, 'app.cjs'), '// unattributed staged edit\n');
    execSync('git add app.cjs', { cwd: root, stdio: 'ignore' });

    const code = finishNoChangePrimary(root, runId);
    assert.equal(code, 1, 'a tracked edit behind a no-change claim must reject the finish');

    const state = stateManager.loadRunState(root, runId);
    assert.equal(state.steps[4].dispatch.activeTaskId, 'task-1-impl', 'the task stays dispatched');
    assert.equal(state.steps[4].tasks['task-1-impl'] && state.steps[4].tasks['task-1-impl'].status, undefined, 'no completion is recorded');
    assert.match(fs.readFileSync(path.join(root, 'app.cjs'), 'utf8'), /unattributed staged edit/, 'the edit is preserved for an attributed retry');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('task finish rejects a no-change claim when baseline dirt was edited again after dispatch (primary)', () => {
  const { root, runId } = setupFinishRepo();
  try {
    fs.appendFileSync(path.join(root, 'app.cjs'), '// inherited dirt\n');
    const baseline = setDispatchBaseline(root, runId);
    assert.ok(baseline.dirty.includes('app.cjs'), 'precondition: app.cjs is baseline dirt');
    fs.appendFileSync(path.join(root, 'app.cjs'), '// post-dispatch edit\n');

    const code = finishNoChangePrimary(root, runId);
    assert.equal(code, 1, 'a hash-changed baseline path must reject the no-change claim');

    const state = stateManager.loadRunState(root, runId);
    assert.equal(state.steps[4].dispatch.activeTaskId, 'task-1-impl', 'the task stays dispatched');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('task finish rejects a no-change claim when the edit was committed after dispatch (primary)', () => {
  const { root, runId } = setupFinishRepo();
  try {
    setDispatchBaseline(root, runId);
    fs.appendFileSync(path.join(root, 'app.cjs'), '// committed edit\n');
    execSync('git add app.cjs', { cwd: root, stdio: 'ignore' });
    execSync('git commit -qm "task edit"', { cwd: root, stdio: 'ignore' });

    const code = finishNoChangePrimary(root, runId);
    assert.equal(code, 1, 'an edit committed after dispatch must reject the no-change claim');

    const state = stateManager.loadRunState(root, runId);
    assert.equal(state.steps[4].dispatch.activeTaskId, 'task-1-impl', 'the task stays dispatched');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('task finish accepts a no-change claim when only unchanged inherited baseline dirt remains (primary)', () => {
  const { root, runId } = setupFinishRepo();
  try {
    fs.appendFileSync(path.join(root, 'app.cjs'), '// inherited dirt\n');
    setDispatchBaseline(root, runId);

    const code = finishNoChangePrimary(root, runId);
    assert.equal(code, 0, 'unchanged inherited baseline dirt must not reject the no-change claim');

    const state = stateManager.loadRunState(root, runId);
    assert.equal(state.steps[4].dispatch.activeTaskId, null, 'the task is finished');
    assert.equal(state.steps[4].tasks['task-1-impl'].status, 'completed');
    assert.equal(state.steps[4].tasks['task-1-impl'].noChange, true);
    assert.match(fs.readFileSync(path.join(root, 'app.cjs'), 'utf8'), /inherited dirt/, 'inherited dirt is left untouched');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('task finish accepts a no-change claim with only untracked files added (primary)', () => {
  const { root, runId } = setupFinishRepo();
  try {
    setDispatchBaseline(root, runId);
    fs.writeFileSync(path.join(root, 'scratch.txt'), 'untracked scratch\n', 'utf8');

    const code = finishNoChangePrimary(root, runId);
    assert.equal(code, 0, 'untracked files are ignored, mirroring Step 6 tracked-only capture');

    const state = stateManager.loadRunState(root, runId);
    assert.equal(state.steps[4].tasks['task-1-impl'].status, 'completed');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('task finish rejects a no-change claim in a dirty task worktree and keeps the worktree', () => {
  const { root, runId } = setupFinishRepo();
  try {
    const wt = createTaskWorktreeFor(root, runId, 'task-1-impl');
    fs.appendFileSync(path.join(wt.worktreeAbs, 'app.cjs'), '// worktree edit\n');
    const evidencePath = path.join(root, 'task-1-impl.evidence.json');
    fs.writeFileSync(evidencePath, JSON.stringify(noChangeEvidenceFor('task-1-impl'), null, 2), 'utf8');

    const code = sdwRun.cmdTaskFinish({ root, runId, taskId: 'task-1-impl', evidencePath, worktrees: true });
    assert.equal(code, 1, 'a dirty task worktree must reject the no-change claim');

    const state = stateManager.loadRunState(root, runId);
    assert.equal(state.steps[4].dispatch.activeTaskId, 'task-1-impl', 'the task stays dispatched');
    assert.equal(state.steps[4].tasks['task-1-impl'] && state.steps[4].tasks['task-1-impl'].status, undefined, 'no completion is recorded');
    assert.equal(fs.existsSync(wt.worktreeAbs), true, 'a rejected task keeps its worktree for retry');
    assert.equal(branchExists(root, wt.branch), true, 'a rejected task keeps its branch for retry');
    assert.match(
      fs.readFileSync(path.join(wt.worktreeAbs, 'app.cjs'), 'utf8'),
      /worktree edit/,
      'the worktree edit is preserved, not orphaned by cleanup'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('task finish rejects a no-change claim when the task worktree carries a commit (worktree)', () => {
  const { root, runId } = setupFinishRepo();
  try {
    const wt = createTaskWorktreeFor(root, runId, 'task-1-impl');
    fs.appendFileSync(path.join(wt.worktreeAbs, 'app.cjs'), '// committed worktree edit\n');
    execSync('git add app.cjs', { cwd: wt.worktreeAbs, stdio: 'ignore' });
    execSync('git commit -qm "task edit"', { cwd: wt.worktreeAbs, stdio: 'ignore' });
    const evidencePath = path.join(root, 'task-1-impl.evidence.json');
    fs.writeFileSync(evidencePath, JSON.stringify(noChangeEvidenceFor('task-1-impl'), null, 2), 'utf8');

    const code = sdwRun.cmdTaskFinish({ root, runId, taskId: 'task-1-impl', evidencePath, worktrees: true });
    assert.equal(code, 1, 'a committed worktree edit must reject the no-change claim');

    const state = stateManager.loadRunState(root, runId);
    assert.equal(state.steps[4].dispatch.activeTaskId, 'task-1-impl', 'the task stays dispatched');
    assert.equal(fs.existsSync(wt.worktreeAbs), true, 'a rejected task keeps its worktree for retry');
    assert.equal(branchExists(root, wt.branch), true, 'a rejected task keeps its branch for retry');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('task finish rejects a refine empty completion when a tracked file changed after dispatch (primary)', () => {
  const { root, runId } = setupFinishRepo();
  try {
    const state = stateManager.loadRunState(root, runId);
    state.refineMode = true;
    stateManager.saveRunState(root, state);
    setDispatchBaseline(root, runId);
    fs.appendFileSync(path.join(root, 'app.cjs'), '// refine edit\n');

    const code = finishNoChangePrimary(root, runId, 'task-1-impl', { noChange: undefined, noChangeReason: undefined });
    assert.equal(code, 1, 'a refine empty completion must also be corroborated against the tree');

    const reloaded = stateManager.loadRunState(root, runId);
    assert.equal(reloaded.steps[4].dispatch.activeTaskId, 'task-1-impl', 'the task stays dispatched');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('command mode rejects a no-change claim when the command edited a tracked file (primary)', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-nochange-cmd-'));
  try {
    fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
    fs.writeFileSync(path.join(root, '.sdw', 'specs', 'no-change-demo.md'), E2E_SPEC, 'utf8');
    fs.writeFileSync(
      path.join(root, '.sdw', 'config.json'),
      JSON.stringify({ ...E2E_CONFIG, useWorktrees: false }, null, 2) + '\n',
      'utf8'
    );
    execSync('git init -q', { cwd: root, stdio: 'ignore' });
    execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
    execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
    fs.writeFileSync(path.join(root, 'app.cjs'), '// existing implementation\n');
    execSync('git add .sdw app.cjs', { cwd: root, stdio: 'ignore' });
    execSync('git commit -qm "feat(no-change-demo): baseline"', { cwd: root, stdio: 'ignore' });

    const script = [
      "const fs = require('fs');",
      "fs.appendFileSync('app.cjs', '// unattributed command edit\\n');",
      'fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({',
      '  taskId: process.env.SDW_TASK_ID, status: "success",',
      "  acIds: process.env.SDW_AC_IDS ? process.env.SDW_AC_IDS.split(',').filter(Boolean) : ['AC1'],",
      '  filesChanged: [], noChange: true,',
      '  noChangeReason: "criteria already satisfied",',
      "  tests: [{ name: 'criteria check', status: 'passed', command: 'node --test x', result: 'exit 0' }],",
      "  summary: 'no change'}));"
    ].join(' ');
    const code = sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/no-change-demo.md',
      skipReview: true,
      skipPr: true,
      implementation: { mode: 'command', segregateTests: false, command: `node -e "${script.replace(/"/g, '\\"')}"` }
    });
    assert.equal(code, 1, 'command mode must refuse a no-change claim contradicted by a tracked edit');

    const state = stateManager.findLatestRunState(root);
    assert.equal(state.steps[4].status, 'failed', 'Step 4 fails closed instead of accepting the claim');
    assert.ok(
      !Object.values(state.steps[4].tasks || {}).some((t) => t.status === 'completed'),
      'no task is completed by the rejected claim'
    );
    assert.match(fs.readFileSync(path.join(root, 'app.cjs'), 'utf8'), /unattributed command edit/, 'the edit is preserved');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
