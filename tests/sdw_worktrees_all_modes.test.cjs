'use strict';

// Spec 00226 (issue #368), task-1-test lane: worktree policy and mode coverage
// for AC1-AC5.
//
// AC1: useWorktrees:true or --worktrees creates one exclusive worktree and task
//      branch per dispatched task in sequential subagent, parallel subagent,
//      command, turbo, and second-pass modes.
// AC2: false/absent useWorktrees or --no-worktrees uses the primary working
//      tree and records the disabled source or reason.
// AC3: --dry-run and --sandbox create no worktrees and record the exact skip
//      reason (dry-run or sandbox).
// AC4: git unavailable, non-git workspace, unwritable worktree root, or an
//      existing worktree path/branch fails closed before dispatch without
//      deleting or overwriting anything.
// AC5: single-unit, low-complexity, sequential-subagent, and turbo runs never
//      skip effective worktrees except --no-worktrees, sandbox, or dry-run.
//
// Hermetic: every case builds its own temp git repository. No network, no gh,
// no production code is modified by this file. These are failing-first tests:
// the baseline still skips worktrees in subagent/single/low-complexity/turbo
// paths, has no unified recorded policy, falls back instead of failing closed,
// and reports no dry-run/sandbox worktree skip reason.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execSync, spawn, spawnSync } = require('node:child_process');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const sandbox = require('../skills/sdw-run/scripts/sandbox.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const implementationRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');
const { canonicalSpec } = require('./fixtures/canonical_spec.cjs');
const { installJudgeEnv } = require('./fixtures/judge_env.cjs');

installJudgeEnv();

function normalizePath(value) {
  return String(value || '').replace(/\\/g, '/');
}

function withCapturedConsole(fn) {
  const origLog = console.log;
  const origErr = console.error;
  const origWarn = console.warn;
  const lines = [];
  console.log = (...args) => { lines.push(args.join(' ')); };
  console.error = (...args) => { lines.push(args.join(' ')); };
  console.warn = (...args) => { lines.push(args.join(' ')); };
  try {
    return { result: fn(), output: lines.join('\n') };
  } finally {
    console.log = origLog;
    console.error = origErr;
    console.warn = origWarn;
  }
}

function gitResult(root, args) {
  const proc = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  return {
    status: proc.status,
    stdout: String(proc.stdout || '').trim(),
    stderr: String(proc.stderr || '').trim()
  };
}

function branchExists(root, branch) {
  return gitResult(root, ['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`]).status === 0;
}

function gitRef(root, ref) {
  const result = gitResult(root, ['rev-parse', '--verify', ref]);
  assert.equal(result.status, 0, `git ref ${ref} exists: ${result.stderr}`);
  return result.stdout;
}

function buildSpec(slug, acCount, files) {
  const acs = Array.from({ length: acCount }, (_, i) =>
    `- AC${i + 1}: The system shall handle cli state git item${i + 1}.`);
  return [
    '---',
    `slug: ${slug}`,
    `title: "${slug}"`,
    '---',
    `# ${slug}`,
    '',
    'Exercises worktree policy and mode coverage.',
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

function fileList(count, prefix = 'src/file') {
  return Array.from({ length: count }, (_, i) => `${prefix}${i + 1}.cjs`);
}

function setupRepo(options = {}) {
  const slug = options.slug || 'wt-modes-fixture';
  const files = options.files || ['src/file1.cjs'];
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-wt-modes-'));
  const specContent = options.specContent || buildSpec(slug, options.acCount || 1, files);
  const specRel = `.sdw/specs/${slug}.md`;
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  fs.writeFileSync(path.join(root, specRel), specContent, 'utf8');
  if (options.indexContent) {
    fs.writeFileSync(path.join(root, '.sdw', 'specs', 'index.specs.md'), options.indexContent, 'utf8');
  }
  for (const file of files) {
    const abs = path.join(root, file);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, '// baseline\n', 'utf8');
  }
  fs.writeFileSync(path.join(root, '.gitignore'), '.sdw/state/*\n!.sdw/state/.gitkeep\n.sdw/worktrees/\n.sdw/sandbox/\n', 'utf8');
  const baseConfig = {
    specsDir: '{projectRoot}/.sdw/specs',
    ...(options.config || {}),
    implementation: {
      mode: 'subagent',
      segregateTests: false,
      testPatterns: [],
      ...((options.config && options.config.implementation) || {})
    }
  };
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), `${JSON.stringify(baseConfig, null, 2)}\n`, 'utf8');
  if (options.git !== false) {
    execSync('git init -q', { cwd: root, stdio: 'ignore' });
    execSync('git config user.email test@example.com', { cwd: root, stdio: 'ignore' });
    execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
    execSync('git add -A', { cwd: root, stdio: 'ignore' });
    execSync(`git commit -qm "${options.commitMessage || 'baseline'}"`, { cwd: root, stdio: 'ignore' });
  }
  return { root, slug, specRel, specContent, files, config: baseConfig };
}

function stateFile(root, runId) {
  return path.join(root, '.sdw', 'state', `${runId}.state.json`);
}

function readStateIfExists(root, runId) {
  const file = stateFile(root, runId);
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function walkObjects(value, seen = new Set(), out = []) {
  if (!value || typeof value !== 'object') return out;
  if (seen.has(value)) return out;
  seen.add(value);
  if (Array.isArray(value)) {
    for (const item of value) walkObjects(item, seen, out);
    return out;
  }
  out.push(value);
  for (const child of Object.values(value)) walkObjects(child, seen, out);
  return out;
}

function isPolicyLike(object) {
  if (!object || typeof object !== 'object' || Array.isArray(object)) return false;
  if (typeof object.effective !== 'boolean') return false;
  return ['source', 'skipReason', 'fallbackReason', 'reason', 'root']
    .some((key) => Object.prototype.hasOwnProperty.call(object, key));
}

function findWorktreePolicy(value) {
  return walkObjects(value).find(isPolicyLike) || null;
}

function policyMarkers(policy) {
  if (!policy) return [];
  return [policy.source, policy.skipReason, policy.fallbackReason, policy.reason, policy.status]
    .filter((value) => typeof value === 'string' && value.trim().length > 0);
}

function assertEffectivePolicyRecorded(state, label) {
  const policy = findWorktreePolicy(state);
  assert.ok(policy, `${label}: run state records the resolved worktree policy`);
  assert.equal(policy.effective, true, `${label}: policy effective is true`);
  assert.ok(typeof policy.source === 'string' && policy.source.trim().length > 0,
    `${label}: effective policy names its source (got ${JSON.stringify(policy.source)})`);
  assert.ok(!policy.skipReason, `${label}: effective policy carries no skip reason (got ${JSON.stringify(policy.skipReason)})`);
  return policy;
}

function assertDisabledPolicyRecorded(state, label, pattern) {
  const policy = findWorktreePolicy(state);
  assert.ok(policy, `${label}: run state records the disabled worktree policy`);
  assert.equal(policy.effective, false, `${label}: policy effective is false`);
  assert.ok(typeof policy.source === 'string' && policy.source.trim().length > 0,
    `${label}: disabled policy names its source (got ${JSON.stringify(policy.source)})`);
  const markers = policyMarkers(policy);
  assert.ok(markers.some((marker) => pattern.test(marker)),
    `${label}: disabled source or reason matches ${pattern} (markers: ${JSON.stringify(markers)})`);
  return policy;
}

function assertNoActiveDispatch(state, taskId) {
  if (!state) return;
  const step4 = (state.steps && state.steps[4]) || {};
  const dispatch = step4.dispatch || {};
  assert.ok(!dispatch.activeTaskId, 'fail-closed run records no active task id');
  assert.deepEqual(Array.isArray(dispatch.activeTaskIds) ? dispatch.activeTaskIds : [], [],
    'fail-closed run records no active task set');
  if (taskId) {
    const record = step4.tasks && step4.tasks[taskId];
    assert.notEqual((record || {}).status, 'dispatched', `fail-closed run never dispatches ${taskId}`);
  }
}

function assertTaskUsesWorktree(root, state, taskId, runId, label) {
  const worktreeRel = normalizePath(`.sdw/worktrees/${runId}/${taskId}`);
  const branch = `task/${runId}/${taskId}`;
  const record = state.steps[4].tasks[taskId];
  assert.ok(record, `${label}: task ${taskId} has a dispatch record`);
  assert.equal(normalizePath(record.worktree), worktreeRel,
    `${label}: task ${taskId} is bound to the exact worktree path`);
  assert.equal(record.worktreeBranch, branch, `${label}: task ${taskId} is bound to the exact task branch`);
  const workingDirRel = normalizePath(record.workingDir);
  const expectedWorktreeAbs = normalizePath(path.resolve(root, worktreeRel));
  assert.ok(
    workingDirRel === worktreeRel || normalizePath(path.resolve(root, workingDirRel)) === expectedWorktreeAbs,
    `${label}: task ${taskId} workingDir is the worktree, not the primary tree (got ${JSON.stringify(record.workingDir)})`
  );
  assert.equal(fs.existsSync(path.join(root, worktreeRel)), true,
    `${label}: worktree directory exists at ${worktreeRel}`);
  assert.equal(branchExists(root, branch), true,
    `${label}: task branch ${branch} exists`);
  return { worktreeRel, branch, record };
}

function outputReportsWorktreeReason(output, reason) {
  const escaped = reason.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const reasonPattern = new RegExp(`\\b${escaped}\\b`, 'i');
  return String(output || '').split(/\r?\n/).some((line) => (
    /worktree/i.test(line)
    && reasonPattern.test(line)
    && !/\]\s*Settings:/.test(line)
  ));
}

function jsonReportsWorktreeReason(data, reason) {
  const policy = findWorktreePolicy(data);
  if (policy && policy.effective === false) {
    if (policyMarkers(policy).some((marker) => marker.toLowerCase() === reason.toLowerCase())) return true;
  }
  for (const object of walkObjects(data)) {
    for (const [key, value] of Object.entries(object)) {
      if (!/worktree/i.test(key)) continue;
      if (typeof value === 'string' && value.toLowerCase() === reason.toLowerCase()) return true;
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        if (value.effective === false
          && policyMarkers(value).some((marker) => marker.toLowerCase() === reason.toLowerCase())) return true;
      }
    }
  }
  return false;
}

function plannedTaskIds(fixture) {
  const plan = dagPlanner.generateDagPlan(fixture.specContent, {
    slug: fixture.slug,
    blueprint: { targetFiles: fixture.files },
    targetRoot: fixture.root,
    segregateTests: false,
    config: sdwRun.loadProjectConfig(fixture.root, {}),
    quiet: true
  });
  assert.notEqual(plan.refused, true, `fixture plan must be valid: ${plan.error || ''}`);
  return (plan.tasks || []).map((task) => task.id);
}

// ------------------------------------------------------ AC1 + AC5: modes ---

test('AC1/AC5 sequential subagent: a single low-complexity task still gets an exclusive worktree and branch', () => {
  const fixture = setupRepo({
    slug: 'wt-seq', acCount: 1, files: ['src/app.cjs'], config: { useWorktrees: true }
  });
  try {
    const runId = 'run-wt-seq';
    const run = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: fixture.specRel, runId, segregateTests: false,
      skipReview: true, skipPr: true
    }));
    assert.equal(run.result, 4, `sequential subagent pauses at Step 4 dispatch: ${run.output}`);

    const state = stateManager.loadRunState(fixture.root, runId);
    assert.equal(state.mode, 'full', 'the run is a full run');
    assertEffectivePolicyRecorded(state, 'sequential subagent');
    assert.ok(!state.worktreeSkipReason, `no skip reason is recorded (got ${JSON.stringify(state.worktreeSkipReason)})`);
    const taskId = state.dagTasks[0].id;
    assertTaskUsesWorktree(fixture.root, state, taskId, runId, 'sequential subagent');
    const runWorktreeRoot = path.join(fixture.root, '.sdw', 'worktrees', runId);
    assert.deepEqual(fs.readdirSync(runWorktreeRoot), [taskId],
      'exactly one worktree directory exists for the dispatched task');
    assert.equal(fs.readFileSync(path.join(fixture.root, 'src/app.cjs'), 'utf8'), '// baseline\n',
      'primary working tree is untouched before integration');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('AC1 parallel subagent: every dispatched wave task gets one exclusive worktree and unique branch', () => {
  const fixture = setupRepo({
    slug: 'wt-par',
    acCount: 9,
    files: fileList(6),
    config: {
      useWorktrees: true,
      enableParallelDAG: true,
      dag: { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 }
    }
  });
  try {
    const runId = 'run-wt-par';
    const run = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: fixture.specRel, runId, segregateTests: false,
      skipReview: true, skipPr: true
    }));
    assert.equal(run.result, 4, `parallel subagent pauses at Step 4 dispatch: ${run.output}`);

    const state = stateManager.loadRunState(fixture.root, runId);
    assertEffectivePolicyRecorded(state, 'parallel subagent');
    const activeIds = state.steps[4].dispatch.activeTaskIds;
    assert.ok(Array.isArray(activeIds) && activeIds.length >= 2,
      `the parallel wave dispatches multiple tasks (got ${JSON.stringify(activeIds)})`);
    const branches = [];
    for (const taskId of activeIds) {
      const binding = assertTaskUsesWorktree(fixture.root, state, taskId, runId, 'parallel subagent');
      branches.push(binding.branch);
    }
    assert.equal(new Set(branches).size, activeIds.length, 'each wave task has its own task branch');
    assert.equal(new Set(activeIds.map((id) => normalizePath(`.sdw/worktrees/${runId}/${id}`))).size, activeIds.length,
      'each wave task has its own worktree path');
    for (const file of fixture.files) {
      assert.equal(fs.readFileSync(path.join(fixture.root, file), 'utf8'), '// baseline\n',
        `primary file ${file} stays untouched before integration`);
    }
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('AC1/AC5 command mode: a single-unit low-complexity task executes inside its exclusive worktree', () => {
  const observeRel = '.sdw/state/observe.json';
  const command = [
    'node -e "',
    "const fs=require('fs'),path=require('path'),cp=require('child_process');",
    "const acs=process.env.SDW_AC_IDS.split(',').filter(Boolean);",
    "const ev={taskId:process.env.SDW_TASK_ID,status:'success',acIds:acs,filesChanged:['src/file1.cjs'],tests:[{name:'command worker',status:'passed'}],summary:'command worker ran in its assigned worktree'};",
    'fs.writeFileSync(process.env.SDW_EVIDENCE_FILE,JSON.stringify(ev));',
    "fs.appendFileSync('src/file1.cjs','// task edit\\n');",
    'const obs={cwd:process.cwd(),workingDir:process.env.SDW_WORKING_DIR};',
    "try{obs.branch=cp.execSync('git branch --show-current',{encoding:'utf8'}).trim();}catch(e){obs.branch=null;}",
    `fs.writeFileSync(path.join(process.env.SDW_TARGET_ROOT,'.sdw','state','observe.json'),JSON.stringify(obs));`,
    '"'
  ].join('');
  const fixture = setupRepo({
    slug: 'wt-cmd',
    acCount: 1,
    files: ['src/file1.cjs'],
    config: {
      useWorktrees: true,
      implementation: { mode: 'command', command, timeoutMs: 30000 }
    }
  });
  try {
    const runId = 'run-wt-cmd';
    const run = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: fixture.specRel, runId, segregateTests: false,
      skipReview: true, skipPr: true, minScore: 0
    }));
    assert.equal(run.result, 0, `command mode completes: ${run.output}`);

    const observeAbs = path.join(fixture.root, observeRel);
    assert.equal(fs.existsSync(observeAbs), true, 'the command worker recorded its execution directory');
    const observed = JSON.parse(fs.readFileSync(observeAbs, 'utf8'));
    const expectedWorktreeRel = normalizePath(`.sdw/worktrees/${runId}/task-1`);
    const expectedWorktreeAbs = normalizePath(path.resolve(fixture.root, expectedWorktreeRel));
    const expectedBranch = `task/${runId}/task-1`;
    assert.equal(normalizePath(observed.cwd), expectedWorktreeAbs,
      'the command worker cwd is its exclusive worktree, not the primary tree');
    assert.equal(normalizePath(observed.workingDir), expectedWorktreeAbs,
      'SDW_WORKING_DIR names the exclusive worktree');
    assert.equal(observed.branch, expectedBranch,
      'the command worker runs on the exact task branch');

    const state = stateManager.loadRunState(fixture.root, runId);
    assertEffectivePolicyRecorded(state, 'command mode');
    const lease = (Array.isArray(state.worktrees) ? state.worktrees : [])
      .find((entry) => entry && entry.taskId === 'task-1');
    assert.ok(lease, 'run state records the command task lease');
    assert.equal(normalizePath(lease.path), expectedWorktreeRel, 'the lease records the exact worktree path');
    assert.equal(lease.branch, expectedBranch, 'the lease records the exact task branch');
    assert.match(fs.readFileSync(path.join(fixture.root, 'src/file1.cjs'), 'utf8'), /\/\/ task edit/,
      'the worktree edit integrates into the primary tree');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('AC1/AC5 turbo: effective worktrees bind the synthetic turbo task', () => {
  const fixture = setupRepo({
    slug: 'wt-turbo', acCount: 4, files: ['src/app.cjs'], config: { useWorktrees: true }
  });
  try {
    const runId = 'run-wt-turbo';
    const run = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: fixture.specRel, runId, turbo: true, segregateTests: false,
      skipReview: true, skipPr: true
    }));
    assert.equal(run.result, 4, `turbo pauses at Step 4 dispatch: ${run.output}`);

    const state = stateManager.loadRunState(fixture.root, runId);
    assert.equal(state.mode, 'turbo', 'the run is locked to turbo mode');
    assertEffectivePolicyRecorded(state, 'turbo');
    assert.ok(!state.worktreeSkipReason, `turbo records no worktree skip reason (got ${JSON.stringify(state.worktreeSkipReason)})`);
    assert.deepEqual(state.dagTasks.map((task) => task.id), ['task-turbo'], 'turbo dispatches its synthetic task');
    assertTaskUsesWorktree(fixture.root, state, 'task-turbo', runId, 'turbo');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('AC1 second-pass: --worktrees overrides disabled config and binds the refine task to a worktree', () => {
  const slug = 'wt-refine';
  const specContent = [
    '---',
    `slug: ${slug}`,
    `title: "${slug}"`,
    '---',
    `# ${slug}`,
    '',
    'An already delivered specification refined in a second pass.',
    '',
    '## Implementation Plan',
    '',
    '## Acceptance Criteria',
    '- AC1: The system shall read the delivered input.',
    '- AC2: The system shall preserve refined behavior.',
    ''
  ].join('\n');
  const indexContent = [
    '# Specification Index',
    '',
    '| Prefix | Slug | Title | Status | Source | Spec Date | Validation | Archival Date |',
    '|---|---|---|---|---|---|---|---|',
    `| 00040 | ${slug} | ${slug} | completed | local | 2026-10-21 | PASS | - |`,
    ''
  ].join('\n');
  const fixture = setupRepo({
    slug,
    files: ['app.cjs'],
    specContent,
    indexContent,
    commitMessage: `feat(${slug}): implement ${slug}`,
    config: {
      useWorktrees: false,
      scmProvider: 'none',
      useFeatureBranches: false,
      runAllTests: false,
      requiredBuild: false,
      securityChecksEnabled: false,
      pushDelivery: false
    }
  });
  try {
    const runId = 'run-wt-refine';
    const run = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: fixture.specRel, runId, refineMode: true, worktrees: true,
      segregateTests: false, skipReview: true, skipPr: true
    }));
    assert.equal(run.result, 4, `second pass pauses at Step 4 dispatch: ${run.output}`);

    const state = stateManager.loadRunState(fixture.root, runId);
    assert.equal(state.refineMode, true, 'the run records second-pass mode');
    assertEffectivePolicyRecorded(state, 'second pass');
    assert.deepEqual(state.dagTasks.map((task) => task.id), ['task-refine'], 'second pass dispatches task-refine');
    assertTaskUsesWorktree(fixture.root, state, 'task-refine', runId, 'second pass');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

// --------------------------------------------------------- AC2: disabled ---

test('AC2 disabled config: useWorktrees false uses the primary tree and records the disabled reason', () => {
  const fixture = setupRepo({
    slug: 'wt-off', acCount: 1, files: ['src/app.cjs'], config: { useWorktrees: false }
  });
  try {
    const runId = 'run-wt-off';
    const run = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: fixture.specRel, runId, segregateTests: false,
      skipReview: true, skipPr: true
    }));
    assert.equal(run.result, 4, `run pauses at Step 4 dispatch: ${run.output}`);

    const state = stateManager.loadRunState(fixture.root, runId);
    const task = state.dagTasks[0];
    const record = state.steps[4].tasks[task.id];
    assert.equal(normalizePath(record.workingDir), '.', 'the task runs in the primary working tree');
    assert.ok(record.worktree == null, 'no worktree is bound to the task');
    assert.ok(record.worktreeBranch == null, 'no task branch is bound to the task');
    assert.equal(fs.existsSync(path.join(fixture.root, '.sdw', 'worktrees', runId)), false,
      'no worktree directory is created for the run');
    assertDisabledPolicyRecorded(state, 'useWorktrees:false', /config|disabled|no-worktrees|false/i);
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('AC2 absent config: omitted useWorktrees uses the primary tree and records the disabled reason', () => {
  const fixture = setupRepo({
    slug: 'wt-absent', acCount: 1, files: ['src/app.cjs'], config: {}
  });
  try {
    const runId = 'run-wt-absent';
    const run = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: fixture.specRel, runId, segregateTests: false,
      skipReview: true, skipPr: true
    }));
    assert.equal(run.result, 4, `run pauses at Step 4 dispatch: ${run.output}`);

    const state = stateManager.loadRunState(fixture.root, runId);
    const task = state.dagTasks[0];
    const record = state.steps[4].tasks[task.id];
    assert.equal(normalizePath(record.workingDir), '.', 'the task runs in the primary working tree');
    assert.ok(record.worktree == null, 'no worktree is bound to the task');
    assert.ok(record.worktreeBranch == null, 'no task branch is bound to the task');
    assert.equal(fs.existsSync(path.join(fixture.root, '.sdw', 'worktrees', runId)), false,
      'no worktree directory is created for the run');
    assertDisabledPolicyRecorded(state, 'useWorktrees absent', /config|absent|default|disabled|no-worktrees/i);
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('AC2 --no-worktrees overrides enabled config, uses the primary tree, and records cli/no-worktrees', () => {
  const fixture = setupRepo({
    slug: 'wt-nw', acCount: 1, files: ['src/app.cjs'], config: { useWorktrees: true }
  });
  try {
    const runId = 'run-wt-nw';
    const run = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: fixture.specRel, runId, noWorktrees: true, segregateTests: false,
      skipReview: true, skipPr: true
    }));
    assert.equal(run.result, 4, `run pauses at Step 4 dispatch: ${run.output}`);

    const state = stateManager.loadRunState(fixture.root, runId);
    const task = state.dagTasks[0];
    const record = state.steps[4].tasks[task.id];
    assert.equal(normalizePath(record.workingDir), '.', 'the task runs in the primary working tree');
    assert.ok(record.worktree == null, 'no worktree is bound to the task');
    assert.ok(record.worktreeBranch == null, 'no task branch is bound to the task');
    assert.equal(fs.existsSync(path.join(fixture.root, '.sdw', 'worktrees', runId)), false,
      '--no-worktrees creates no worktree directory');
    assertDisabledPolicyRecorded(state, '--no-worktrees', /cli|no-worktrees|disabled/i);
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------- AC3: preview/sandbox ---

test('AC3 dry-run: creates no worktrees and records dry-run as the skip reason in JSON and text', () => {
  const slug = 'wt-dryrun';
  const fixture = setupRepo({
    slug,
    files: ['src/app.cjs'],
    specContent: canonicalSpec({
      id: '226',
      slug,
      title: 'Worktree dry-run fixture',
      source: 'local',
      acs: ['The system shall preview worktree policy without creating directories.']
    }),
    config: { useWorktrees: true }
  });
  try {
    const jsonRun = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: fixture.specRel, dryRun: true, json: true
    }));
    assert.equal(jsonRun.result, 0, `dry-run --json succeeds: ${jsonRun.output}`);
    let parsed;
    try {
      parsed = JSON.parse(jsonRun.output.trim());
    } catch (err) {
      assert.fail(`dry-run --json emits parseable JSON (${err.message}): ${jsonRun.output}`);
    }
    assert.equal(parsed.settings && parsed.settings.useWorktrees, true, 'dry-run reports the configured setting');
    assert.equal(jsonReportsWorktreeReason(parsed, 'dry-run'), true,
      `dry-run JSON records dry-run as the worktree skip reason: ${JSON.stringify(parsed)}`);

    const textRun = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: fixture.specRel, dryRun: true
    }));
    assert.equal(textRun.result, 0, `dry-run text succeeds: ${textRun.output}`);
    assert.equal(outputReportsWorktreeReason(textRun.output, 'dry-run'), true,
      `dry-run text reports worktrees skipped for reason dry-run: ${textRun.output}`);

    assert.equal(fs.existsSync(path.join(fixture.root, '.sdw', 'worktrees')), false,
      '--dry-run creates no worktree directory');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('AC3 sandbox: creates no nested worktrees and records sandbox as the skip reason', () => {
  const fixture = setupRepo({
    slug: 'wt-sbx', acCount: 2, files: ['src/app.cjs'], config: { useWorktrees: true }
  });
  try {
    const runId = 'run-wt-sbx';
    const run = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: fixture.specRel, runId, sandbox: true, segregateTests: false,
      skipReview: true, skipPr: true
    }));
    assert.equal(run.result, 4, `sandbox run pauses at Step 4 dispatch: ${run.output}`);

    const cloneRoot = sandbox.getCloneDir(fixture.root, runId);
    assert.equal(fs.existsSync(cloneRoot), true, 'the sandbox clone exists');
    const state = stateManager.loadRunState(cloneRoot, runId);
    assert.equal(Boolean(state.sandbox && state.sandbox.enabled), true, 'run state records sandbox mode');
    const policy = findWorktreePolicy(state);
    assert.ok(policy, 'sandbox run state records the disabled worktree policy');
    assert.equal(policy.effective, false, 'sandbox policy effective is false');
    assert.equal(policyMarkers(policy).some((marker) => marker.toLowerCase() === 'sandbox'), true,
      `sandbox policy records exact skip reason sandbox (markers: ${JSON.stringify(policyMarkers(policy))})`);
    assert.equal(fs.existsSync(path.join(fixture.root, '.sdw', 'worktrees')), false,
      'sandbox creates no worktrees in the source workspace');
    assert.equal(fs.existsSync(path.join(cloneRoot, '.sdw', 'worktrees')), false,
      'sandbox creates no nested worktrees in the clone');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

// ----------------------------------------------------- AC4: fail closed ---

test('AC4 non-git workspace: effective worktrees fail closed before dispatch without writes', () => {
  const fixture = setupRepo({
    slug: 'wt-nogit', acCount: 1, files: ['src/app.cjs'], config: { useWorktrees: true }, git: false
  });
  try {
    const specAbs = path.join(fixture.root, fixture.specRel);
    const configAbs = path.join(fixture.root, '.sdw', 'config.json');
    const unownedAbs = path.join(fixture.root, 'unowned.txt');
    fs.writeFileSync(unownedAbs, 'unowned primary content\n', 'utf8');
    const specBefore = fs.readFileSync(specAbs);
    const configBefore = fs.readFileSync(configAbs);
    const runId = 'run-wt-nogit';
    const run = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: fixture.specRel, runId, segregateTests: false,
      skipReview: true, skipPr: true
    }));
    assert.equal(run.result, 1, `non-git workspace fails closed with exit 1: ${run.output}`);
    assert.match(run.output, /worktree/i, 'error names worktrees');
    assert.match(run.output, /git/i, 'error names the git repository requirement');
    assertNoActiveDispatch(readStateIfExists(fixture.root, runId), 'task-1');
    assert.equal(fs.existsSync(path.join(fixture.root, '.sdw', 'worktrees', runId)), false,
      'no worktree is created on fail-closed non-git workspace');
    assert.ok(fs.readFileSync(specAbs).equals(specBefore), 'specification stays byte-identical');
    assert.ok(fs.readFileSync(configAbs).equals(configBefore), 'config stays byte-identical');
    assert.equal(fs.readFileSync(unownedAbs, 'utf8'), 'unowned primary content\n', 'unowned file stays byte-identical');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('AC4 git unavailable: effective worktrees fail closed before dispatch without writes', () => {
  const fixture = setupRepo({
    slug: 'wt-nogitbin', acCount: 1, files: ['src/app.cjs'], config: { useWorktrees: true }
  });
  const emptyBin = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-wt-emptybin-'));
  const originalPath = process.env.PATH;
  try {
    const specAbs = path.join(fixture.root, fixture.specRel);
    const configAbs = path.join(fixture.root, '.sdw', 'config.json');
    const unownedAbs = path.join(fixture.root, 'unowned.txt');
    fs.writeFileSync(unownedAbs, 'unowned primary content\n', 'utf8');
    const specBefore = fs.readFileSync(specAbs);
    const configBefore = fs.readFileSync(configAbs);
    const runId = 'run-wt-nogitbin';
    process.env.PATH = emptyBin;
    let run;
    try {
      run = withCapturedConsole(() => sdwRun.cmdRun({
        root: fixture.root, specPath: fixture.specRel, runId, segregateTests: false,
        skipReview: true, skipPr: true
      }));
    } finally {
      process.env.PATH = originalPath;
    }
    assert.equal(run.result, 1, `git unavailable fails closed with exit 1: ${run.output}`);
    assert.match(run.output, /worktree/i, 'error names worktrees');
    assert.match(run.output, /git|unavailable/i, 'error names unavailable git');
    assertNoActiveDispatch(readStateIfExists(fixture.root, runId), 'task-1');
    assert.equal(fs.existsSync(path.join(fixture.root, '.sdw', 'worktrees', runId)), false,
      'no worktree is created when git is unavailable');
    assert.ok(fs.readFileSync(specAbs).equals(specBefore), 'specification stays byte-identical');
    assert.ok(fs.readFileSync(configAbs).equals(configBefore), 'config stays byte-identical');
    assert.equal(fs.readFileSync(unownedAbs, 'utf8'), 'unowned primary content\n', 'unowned file stays byte-identical');
  } finally {
    process.env.PATH = originalPath;
    fs.rmSync(emptyBin, { recursive: true, force: true });
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('AC4 collision sequence: existing worktree path and task branch fail closed, preserve content, and report distinct errors', () => {
  const fixture = setupRepo({
    slug: 'wt-collide', acCount: 1, files: ['src/app.cjs'], config: { useWorktrees: true }
  });
  try {
    const taskId = plannedTaskIds(fixture)[0];
    assert.ok(taskId, 'fixture plans a dispatch task');
    const specAbs = path.join(fixture.root, fixture.specRel);
    const configAbs = path.join(fixture.root, '.sdw', 'config.json');
    const unownedAbs = path.join(fixture.root, 'unowned.txt');
    fs.writeFileSync(unownedAbs, 'unowned primary content\n', 'utf8');
    const specBefore = fs.readFileSync(specAbs);
    const configBefore = fs.readFileSync(configAbs);

    // Attempt 1: pre-existing worktree path with operator content.
    const runIdPath = 'run-wt-pathcol';
    const existingWtAbs = path.join(fixture.root, '.sdw', 'worktrees', runIdPath, taskId);
    const sentinelAbs = path.join(existingWtAbs, 'keep.txt');
    fs.mkdirSync(existingWtAbs, { recursive: true });
    fs.writeFileSync(sentinelAbs, 'preexisting worktree content\n', 'utf8');
    const pathAttempt = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: fixture.specRel, runId: runIdPath, segregateTests: false,
      skipReview: true, skipPr: true
    }));
    assert.equal(pathAttempt.result, 1, `existing worktree path fails closed with exit 1: ${pathAttempt.output}`);
    assert.match(pathAttempt.output, /worktree/i, 'path collision error names worktrees');
    assert.equal(fs.readFileSync(sentinelAbs, 'utf8'), 'preexisting worktree content\n',
      'pre-existing worktree directory content is not deleted or overwritten');
    assert.equal(branchExists(fixture.root, `task/${runIdPath}/${taskId}`), false,
      'path collision creates no task branch');
    assertNoActiveDispatch(readStateIfExists(fixture.root, runIdPath), taskId);
    // Isolate the second attempt from any failed run state the first attempt
    // wrote, so the open-run guard cannot mask the worktree branch preflight.
    fs.rmSync(path.join(fixture.root, '.sdw', 'state'), { recursive: true, force: true });

    // Attempt 2: pre-existing task branch (distinct failure, distinct run).
    const runIdBranch = 'run-wt-branchcol';
    const existingBranch = `task/${runIdBranch}/${taskId}`;
    const branchCreate = gitResult(fixture.root, ['branch', existingBranch, 'HEAD']);
    assert.equal(branchCreate.status, 0, `fixture creates existing branch: ${branchCreate.stderr}`);
    const branchBefore = gitRef(fixture.root, `refs/heads/${existingBranch}`);
    const branchAttempt = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: fixture.specRel, runId: runIdBranch, segregateTests: false,
      skipReview: true, skipPr: true
    }));
    assert.equal(branchAttempt.result, 1, `existing branch fails closed with exit 1: ${branchAttempt.output}`);
    assert.match(branchAttempt.output, /branch/i, 'branch collision error names the branch');
    assert.notEqual(branchAttempt.output, pathAttempt.output, 'each collision failure reports its distinct error');
    assert.equal(branchExists(fixture.root, existingBranch), true, 'pre-existing task branch is preserved');
    assert.equal(gitRef(fixture.root, `refs/heads/${existingBranch}`), branchBefore,
      'pre-existing task branch still points at its original commit');
    assert.equal(fs.existsSync(path.join(fixture.root, '.sdw', 'worktrees', runIdBranch)), false,
      'branch collision creates no worktree directory');
    assertNoActiveDispatch(readStateIfExists(fixture.root, runIdBranch), taskId);

    assert.ok(fs.readFileSync(specAbs).equals(specBefore), 'specification stays byte-identical across collisions');
    assert.ok(fs.readFileSync(configAbs).equals(configBefore), 'config stays byte-identical across collisions');
    assert.equal(fs.readFileSync(unownedAbs, 'utf8'), 'unowned primary content\n',
      'unowned primary file stays byte-identical across collisions');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('AC4 unwritable worktree root: a blocking file fails closed without overwriting anything', () => {
  const fixture = setupRepo({
    slug: 'wt-unwritable', acCount: 1, files: ['src/app.cjs'], config: { useWorktrees: true }
  });
  try {
    const taskId = plannedTaskIds(fixture)[0];
    assert.ok(taskId, 'fixture plans a dispatch task');
    const unownedAbs = path.join(fixture.root, 'unowned.txt');
    fs.writeFileSync(unownedAbs, 'unowned primary content\n', 'utf8');
    // A regular file at `.sdw/worktrees` deterministically makes the worktree
    // root unusable even when the test process runs as root (where chmod 0555
    // would still allow writes).
    const worktreeRootAbs = path.join(fixture.root, '.sdw', 'worktrees');
    fs.writeFileSync(worktreeRootAbs, 'blocking worktree root file\n', 'utf8');
    const runId = 'run-wt-unwritable';
    const run = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: fixture.specRel, runId, segregateTests: false,
      skipReview: true, skipPr: true
    }));
    assert.equal(run.result, 1, `unwritable worktree root fails closed with exit 1: ${run.output}`);
    assert.match(run.output, /worktree/i, 'unwritable root error names worktrees');
    assert.equal(fs.statSync(worktreeRootAbs).isFile(), true,
      'blocking worktree root file is not replaced by a directory');
    assert.equal(fs.readFileSync(worktreeRootAbs, 'utf8'), 'blocking worktree root file\n',
      'blocking worktree root file stays byte-identical');
    assert.equal(branchExists(fixture.root, `task/${runId}/${taskId}`), false,
      'unwritable root creates no task branch');
    assertNoActiveDispatch(readStateIfExists(fixture.root, runId), taskId);
    assert.equal(fs.readFileSync(unownedAbs, 'utf8'), 'unowned primary content\n',
      'unowned primary file stays byte-identical');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

// ======================================================================
// task-2-test lane: workflows & integration for AC6-AC10
// AC6: worktree lease metadata in run state + envelope bindings.
// AC7: edits confined to the worktree; prompt/evidence/state stay primary.
// AC8: parallel wave shares one recorded base commit; primary free until integration.
// AC9: task finish locks, validates in the worktree, commits, cherry-picks, tags.
// AC10: cherry-pick conflict exits non-zero, preserves worktree/branch, records
//       the conflict, and creates no checkpoint.
// ======================================================================

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function leaseFor(state, taskId) {
  const leases = Array.isArray(state && state.worktrees) ? state.worktrees : [];
  return leases.find((entry) => entry && entry.taskId === taskId) || null;
}

function dagTaskFor(state, taskId) {
  return (Array.isArray(state && state.dagTasks) ? state.dagTasks : [])
    .find((task) => task && task.id === taskId) || null;
}

function taskTargetFiles(state, taskId) {
  const task = dagTaskFor(state, taskId);
  return (task && Array.isArray(task.targetFiles) ? task.targetFiles : []).map(normalizePath);
}

function writeEvidenceForTask(root, state, taskId, filesChanged, overrides = {}) {
  const record = (state.steps && state.steps[4] && state.steps[4].tasks && state.steps[4].tasks[taskId]) || {};
  const dagTask = dagTaskFor(state, taskId) || {};
  const evidenceRel = record.evidencePath || `.sdw/state/${state.specSlug}/${state.runId}/task-${taskId}.evidence.json`;
  const evidenceAbs = path.resolve(root, evidenceRel);
  fs.mkdirSync(path.dirname(evidenceAbs), { recursive: true });
  const evidence = {
    taskId,
    status: 'success',
    acIds: Array.isArray(dagTask.coveredAcs) ? dagTask.coveredAcs : [],
    filesChanged,
    tests: [{ name: `${taskId} focused check`, status: 'passed', command: 'node --test focused', result: 'exit 0' }],
    summary: `${taskId} completed inside its assigned worktree.`,
    ...overrides
  };
  fs.writeFileSync(evidenceAbs, JSON.stringify(evidence, null, 2), 'utf8');
  return evidenceAbs;
}

function setupParallelWorktreeFixture(slug, extraConfig = {}) {
  return setupRepo({
    slug,
    acCount: 7,
    files: fileList(4),
    config: {
      useWorktrees: true,
      enableParallelDAG: true,
      dag: { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 },
      ...extraConfig
    }
  });
}

function dispatchParallelWave(slug, extraConfig = {}) {
  const fixture = setupParallelWorktreeFixture(slug, extraConfig);
  const runId = `run-${slug}`;
  const run = withCapturedConsole(() => sdwRun.cmdRun({
    root: fixture.root, specPath: fixture.specRel, runId, segregateTests: false,
    skipReview: true, skipPr: true
  }));
  assert.equal(run.result, 4, `parallel fixture pauses at Step 4 dispatch: ${run.output}`);
  const state = stateManager.loadRunState(fixture.root, runId);
  const activeIds = Array.isArray(state.steps[4].dispatch.activeTaskIds)
    ? state.steps[4].dispatch.activeTaskIds
    : [];
  assert.ok(activeIds.length >= 2,
    `parallel fixture dispatches a wave of at least two tasks (got ${JSON.stringify(activeIds)})`);
  return { fixture, runId, state, activeIds };
}

function prepareSingleTaskStep4(slug) {
  const fixture = setupRepo({
    slug, acCount: 1, files: ['src/app.cjs'], config: { useWorktrees: true }
  });
  const config = sdwRun.loadProjectConfig(fixture.root, {});
  const plan = dagPlanner.generateDagPlan(fixture.specContent, {
    slug: fixture.slug,
    blueprint: { targetFiles: fixture.files },
    targetRoot: fixture.root,
    segregateTests: false,
    config,
    quiet: true
  });
  assert.notEqual(plan.refused, true, `fixture plan is valid: ${plan.error || ''}`);
  const runId = `run-${slug}`;
  const baseCommit = gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout;
  const state = stateManager.createRunState({
    root: fixture.root, specPath: fixture.specRel, slug: fixture.slug, runId, overwrite: true, baseCommit
  });
  state.specPath = fixture.specRel;
  state.status = 'paused';
  state.currentStep = 4;
  state.dagTasks = plan.tasks;
  state.useWorktrees = true;
  const policy = sdwRun.resolveWorktreePolicy({ targetRoot: fixture.root, config, options: {}, state });
  state.worktreePolicy = policy;
  state.worktreeSkipReason = policy.effective ? null : (policy.skipReason || null);
  state.steps[3].status = 'completed';
  state.steps[3].output = { tasks: plan.tasks, execMode: plan.execMode, levels: plan.levels };
  state.steps[4].status = 'awaiting_implementation';
  return { fixture, config, plan, runId, baseCommit, state };
}

function taskFinishArgs(root, runId, taskId, evidencePath) {
  const scriptPath = path.resolve(__dirname, '..', 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs');
  return [
    scriptPath, 'task', 'finish',
    '--run-id', runId,
    '--task', taskId,
    '--evidence', evidencePath,
    '--root', root
  ];
}

function cliEnv() {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return env;
}

function runTaskFinishCli(root, runId, taskId, evidencePath, timeoutMs = 30000) {
  const proc = spawnSync(process.execPath, taskFinishArgs(root, runId, taskId, evidencePath), {
    cwd: root,
    encoding: 'utf8',
    env: cliEnv(),
    timeout: timeoutMs
  });
  return {
    status: proc.status,
    signal: proc.signal,
    output: `${proc.stdout || ''}\n${proc.stderr || ''}`.trim()
  };
}

async function waitForFile(filePath, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (fs.existsSync(filePath)) return true;
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
  return fs.existsSync(filePath);
}

// ------------------------------------------------------------ AC6: lease ---

test('AC6 worktree creation records lease metadata and task envelope worktree bindings', () => {
  const prepared = prepareSingleTaskStep4('wt-ac6');
  const { fixture, config, plan, runId, baseCommit, state } = prepared;
  try {
    const task = plan.tasks[0];
    const expectedWorktreeRel = normalizePath(`.sdw/worktrees/${runId}/${task.id}`);
    const expectedBranch = `task/${runId}/${task.id}`;
    const result = sdwRun.dispatchNextTask({
      targetRoot: fixture.root,
      state,
      dagPlan: { tasks: plan.tasks, execMode: plan.execMode },
      specAcs: dagPlanner.parseAcceptanceCriteria(fixture.specContent),
      specSlug: fixture.slug,
      specPath: fixture.specRel,
      options: {},
      config
    });
    assert.equal(result.ok, true, `dispatch succeeds: ${result.reason || ''}`);
    stateManager.saveRunState(fixture.root, result.state);
    const persisted = stateManager.loadRunState(fixture.root, runId);

    const lease = leaseFor(persisted, task.id);
    assert.ok(lease, 'run state records a worktree lease for the created task worktree');
    assert.equal(lease.taskId, task.id, 'lease records the task id');
    assert.equal(normalizePath(lease.path), expectedWorktreeRel, 'lease records the exact worktree path');
    assert.equal(lease.branch, expectedBranch, 'lease records the exact task branch');
    assert.equal(lease.baseCommit, baseCommit, 'lease records the base commit the worktree branched from');
    assert.equal(lease.status, 'active', 'lease records the active status');
    assert.match(String(lease.createdAt || ''), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/,
      'lease records an ISO createdAt timestamp');
    assert.match(String(lease.updatedAt || ''), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/,
      'lease records an ISO updatedAt timestamp');
    assert.ok(Date.parse(lease.createdAt) <= Date.parse(lease.updatedAt),
      'lease updatedAt is not earlier than createdAt');
    assert.equal(gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout, baseCommit,
      'worktree creation does not advance the primary HEAD');

    const taskRecord = persisted.steps[4].tasks[task.id];
    assert.equal(taskRecord.worktree, expectedWorktreeRel, 'task record carries the worktree path');
    assert.equal(taskRecord.worktreeBranch, expectedBranch, 'task record carries the worktree branch');
    assert.equal(normalizePath(taskRecord.workingDir), expectedWorktreeRel,
      'task record workingDir is the assigned worktree');

    const envelope = result.envelope;
    assert.ok(envelope, 'dispatch returns the task envelope');
    assert.equal(envelope.worktree, expectedWorktreeRel, 'envelope includes the worktree path');
    assert.equal(envelope.worktreeBranch, expectedBranch, 'envelope includes the worktree branch');
    assert.equal(normalizePath(envelope.workingDir), expectedWorktreeRel,
      'envelope workingDir is the assigned worktree, not the primary tree');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

// ------------------------------------------------------- AC7: path fence ---

test('AC7 sequential subagent keeps edits in the worktree while prompt, evidence, and run state stay primary', () => {
  const fixture = setupRepo({
    slug: 'wt-ac7-sub', acCount: 1, files: ['src/app.cjs'], config: { useWorktrees: true }
  });
  try {
    const runId = 'run-wt-ac7-sub';
    const run = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: fixture.specRel, runId, segregateTests: false,
      skipReview: true, skipPr: true
    }));
    assert.equal(run.result, 4, `subagent run pauses at dispatch: ${run.output}`);

    const state = stateManager.loadRunState(fixture.root, runId);
    const taskId = state.dagTasks[0].id;
    const record = state.steps[4].tasks[taskId];
    const wtRel = normalizePath(`.sdw/worktrees/${runId}/${taskId}`);
    const wtAbs = path.resolve(fixture.root, wtRel);
    const promptRel = normalizePath(record.promptPath);
    const evidenceRel = normalizePath(record.evidencePath);

    // Spec 00389: worktree dispatch anchors prompt/evidence destinations to
    // absolute primary-state paths.
    assert.equal(promptRel, normalizePath(path.resolve(fixture.root, `.sdw/state/${fixture.slug}/${runId}/task-${taskId}.prompt.md`)),
      'prompt file destination is the absolute primary project state path');
    assert.equal(evidenceRel, normalizePath(path.resolve(fixture.root, `.sdw/state/${fixture.slug}/${runId}/task-${taskId}.evidence.json`)),
      'evidence file destination is the absolute primary project state path');
    assert.equal(fs.existsSync(path.resolve(fixture.root, promptRel)), true, 'prompt file exists in primary state');
    assert.equal(fs.readFileSync(path.resolve(fixture.root, promptRel), 'utf8').includes(wtRel), true,
      'prompt names the assigned worktree working directory');
    const promptText = fs.readFileSync(path.resolve(fixture.root, promptRel), 'utf8');
    assert.match(promptText, /exclusive/i, 'prompt declares an exclusive write fence');
    assert.match(promptText, /primary/i, 'prompt keeps task edits out of the primary working tree');
    assert.equal(fs.existsSync(path.join(wtAbs, '.sdw', 'state')), false,
      'no prompt, evidence, or run-state files are created inside the task worktree');

    // Worker edits only inside the worktree and writes evidence to the primary path.
    fs.appendFileSync(path.join(wtAbs, 'src/app.cjs'), '// worker edit in worktree\n', 'utf8');
    fs.writeFileSync(path.resolve(fixture.root, evidenceRel), JSON.stringify({
      taskId,
      status: 'success',
      acIds: dagTaskFor(state, taskId).coveredAcs,
      filesChanged: ['src/app.cjs'],
      tests: [{ name: 'worktree fence check', status: 'passed' }],
      summary: 'Edited only the assigned worktree and wrote evidence under primary state.'
    }, null, 2), 'utf8');
    assert.equal(fs.readFileSync(path.join(fixture.root, 'src/app.cjs'), 'utf8'), '// baseline\n',
      'primary target file stays untouched while the worker edits the worktree');
    assert.equal(fs.existsSync(path.resolve(fixture.root, evidenceRel)), true,
      'evidence file exists in primary state before finish');
    assert.equal(normalizePath(path.resolve(wtAbs, evidenceRel)), normalizePath(path.resolve(fixture.root, evidenceRel)),
      'resolving the anchored evidence destination from the worktree reaches the primary state path');
    assert.equal(normalizePath(path.resolve(wtAbs, evidenceRel)).startsWith(normalizePath(wtAbs)), false,
      'evidence file is not written inside the worktree');

    const finish = withCapturedConsole(() => sdwRun.cmdTaskFinish({
      root: fixture.root, runId, taskId, evidencePath: evidenceRel
    }));
    assert.equal(finish.result, 0, `worktree task finish accepts the evidence: ${finish.output}`);
    const committedNames = gitResult(fixture.root, ['show', '--name-only', '--format=', 'HEAD']).stdout
      .split('\n').map((line) => line.trim()).filter(Boolean);
    assert.deepEqual(committedNames, ['src/app.cjs'],
      'the integrated commit carries only task edits, never prompt/evidence/state files');
    assert.equal(fs.existsSync(path.resolve(fixture.root, promptRel)), true, 'prompt remains under primary state');
    assert.equal(fs.existsSync(path.resolve(fixture.root, evidenceRel)), true, 'evidence remains under primary state');
    assert.equal(fs.existsSync(stateFile(fixture.root, runId)), true, 'run state remains under primary state');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('AC7 command mode executes with the worktree cwd and keeps prompt/evidence/state in primary state', () => {
  const workerCode = [
    "const fs=require('fs'),path=require('path');",
    "const cwd=process.cwd();",
    "const primary=process.env.SDW_TARGET_ROOT;",
    "const promptFile=process.env.SDW_PROMPT_FILE;",
    "const evidenceFile=process.env.SDW_EVIDENCE_FILE;",
    "const promptText=fs.readFileSync(promptFile,'utf8');",
    "const primaryFile=path.join(primary,'src','file1.cjs');",
    "const before=fs.readFileSync(primaryFile,'utf8');",
    "fs.appendFileSync('src/file1.cjs','// command edit'+String.fromCharCode(10));",
    "const during=fs.readFileSync(primaryFile,'utf8');",
    "const obs={cwd,workingDir:process.env.SDW_WORKING_DIR,primaryRoot:primary,promptFile,evidenceFile,before,during,",
    "  promptText,stateInsideWorktree:fs.existsSync(path.join(cwd,'.sdw','state')),",
    "  promptInsideWorktree:path.resolve(promptFile).startsWith(cwd),",
    "  evidenceInsideWorktree:path.resolve(evidenceFile).startsWith(cwd),",
    "  stateInsidePrimary:fs.existsSync(path.join(primary,'.sdw','state'))};",
    "fs.writeFileSync(path.join(primary,'.sdw','state','observe-ac7.json'),JSON.stringify(obs));",
    "const acs=(process.env.SDW_AC_IDS||'').split(',').filter(Boolean);",
    "fs.writeFileSync(evidenceFile,JSON.stringify({taskId:process.env.SDW_TASK_ID,status:'success',acIds:acs,filesChanged:['src/file1.cjs'],tests:[{name:'command isolation',status:'passed'}],summary:'command worker edited only its worktree'}));"
  ].join('');
  const fixture = setupRepo({
    slug: 'wt-ac7-cmd',
    acCount: 1,
    files: ['src/file1.cjs'],
    config: {
      useWorktrees: true,
      implementation: { mode: 'command', command: `node -e "${workerCode}"`, timeoutMs: 30000 }
    }
  });
  try {
    const runId = 'run-wt-ac7-cmd';
    const run = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: fixture.specRel, runId, segregateTests: false,
      skipReview: true, skipPr: true, minScore: 0
    }));
    assert.equal(run.result, 0, `command mode completes: ${run.output}`);

    const observeAbs = path.join(fixture.root, '.sdw', 'state', 'observe-ac7.json');
    assert.equal(fs.existsSync(observeAbs), true, 'command worker recorded its isolation observation');
    const obs = JSON.parse(fs.readFileSync(observeAbs, 'utf8'));
    const wtRel = normalizePath(`.sdw/worktrees/${runId}/task-1`);
    const wtAbs = normalizePath(path.resolve(fixture.root, wtRel));
    const promptRel = normalizePath(`.sdw/state/${fixture.slug}/${runId}/task-task-1.prompt.md`);
    const evidenceRel = normalizePath(`.sdw/state/${fixture.slug}/${runId}/task-task-1.evidence.json`);

    assert.equal(normalizePath(obs.cwd), wtAbs, 'command runs with cwd at the assigned worktree');
    assert.equal(normalizePath(obs.workingDir), wtAbs, 'SDW_WORKING_DIR names the assigned worktree');
    assert.equal(normalizePath(obs.promptFile), normalizePath(path.resolve(fixture.root, promptRel)),
      'prompt file is under primary project state, not the worktree');
    assert.equal(normalizePath(obs.evidenceFile), normalizePath(path.resolve(fixture.root, evidenceRel)),
      'evidence file is under primary project state, not the worktree');
    assert.equal(obs.promptInsideWorktree, false, 'prompt is not written inside the worktree');
    assert.equal(obs.evidenceInsideWorktree, false, 'evidence is not written inside the worktree');
    assert.equal(obs.stateInsideWorktree, false, 'no run-state directory exists inside the worktree');
    assert.equal(obs.stateInsidePrimary, true, 'run state exists under the primary project state directory');
    assert.equal(obs.before, '// baseline\n', 'primary target file is untouched before the command runs');
    assert.equal(obs.during, '// baseline\n', 'primary target file stays untouched while the worker edits the worktree');
    assert.match(obs.promptText, new RegExp(escapeRegExp(wtRel)), 'command prompt names the worktree working directory');
    assert.match(obs.promptText, /exclusive/i, 'command prompt declares an exclusive write fence');
    assert.match(obs.promptText, /primary/i, 'command prompt keeps edits out of the primary tree');
    assert.match(fs.readFileSync(path.join(fixture.root, 'src/file1.cjs'), 'utf8'), /\/\/ command edit/,
      'the worktree edit integrates into the primary tree after finish');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

// --------------------------------------------------- AC8: parallel base ---

test('AC8 parallel wave branches every task from one recorded base commit and leaves primary untouched until integration', () => {
  const slug = 'wt-ac8';
  const fixture = setupParallelWorktreeFixture(slug);
  const runId = `run-${slug}`;
  try {
    const baseHead = gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout;
    const unownedAbs = path.join(fixture.root, 'unowned-keep.txt');
    fs.writeFileSync(unownedAbs, 'unowned primary content\n', 'utf8');

    const run = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: fixture.specRel, runId, segregateTests: false,
      skipReview: true, skipPr: true
    }));
    assert.equal(run.result, 4, `parallel run pauses at Step 4 dispatch: ${run.output}`);
    const state = stateManager.loadRunState(fixture.root, runId);
    const activeIds = state.steps[4].dispatch.activeTaskIds;
    assert.ok(activeIds.length >= 2, 'parallel wave holds multiple active tasks');

    for (const taskId of activeIds) {
      const lease = leaseFor(state, taskId);
      assert.ok(lease, `task ${taskId} has an active lease`);
      assert.equal(lease.baseCommit, baseHead,
        `task ${taskId} lease records the shared wave base commit`);
      const branchRef = gitResult(fixture.root, ['rev-parse', `refs/heads/${lease.branch}`]);
      assert.equal(branchRef.status, 0, `task branch ${lease.branch} exists`);
      assert.equal(branchRef.stdout, baseHead, `task branch ${lease.branch} starts at the shared base commit`);
      const wtHead = gitResult(path.resolve(fixture.root, lease.path), ['rev-parse', 'HEAD']).stdout;
      assert.equal(wtHead, baseHead, `task ${taskId} worktree HEAD starts at the shared base commit`);
    }

    for (const taskId of activeIds) {
      const files = taskTargetFiles(state, taskId);
      assert.ok(files.length > 0, `task ${taskId} declares target files`);
      const wtAbs = path.resolve(fixture.root, leaseFor(state, taskId).path);
      for (const file of files) {
        fs.appendFileSync(path.join(wtAbs, file), `// ${taskId} worktree edit\n`, 'utf8');
      }
    }
    for (const file of fixture.files) {
      assert.equal(fs.readFileSync(path.join(fixture.root, file), 'utf8'), '// baseline\n',
        `primary file ${file} stays untouched while wave workers edit their worktrees`);
    }
    const statusBeforeIntegration = gitResult(fixture.root, ['status', '--porcelain', '--untracked-files=all']).stdout;
    assert.equal(statusBeforeIntegration.includes('src/'), false,
      `primary tree has no task edits before integration: ${statusBeforeIntegration}`);

    const finishOrder = activeIds.slice().reverse();
    let expectedParent = baseHead;
    for (const taskId of finishOrder) {
      const files = taskTargetFiles(state, taskId);
      const currentState = stateManager.loadRunState(fixture.root, runId);
      const evidencePath = writeEvidenceForTask(fixture.root, currentState, taskId, files);
      const beforeHead = gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout;
      assert.equal(beforeHead, expectedParent,
        `primary HEAD is the previous integrated commit before finishing ${taskId}`);
      const finish = withCapturedConsole(() => sdwRun.cmdTaskFinish({
        root: fixture.root, runId, taskId, evidencePath
      }));
      assert.equal(finish.result, 0, `finish ${taskId} succeeds: ${finish.output}`);
      const afterState = stateManager.loadRunState(fixture.root, runId);
      const record = afterState.steps[4].tasks[taskId];
      const headAfter = gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout;
      const tag = `sdw-checkpoint-${runId}-${taskId}`;
      assert.equal(record.status, 'completed', `task ${taskId} completes`);
      assert.equal(record.commitSha, headAfter, `task ${taskId} records the integrated commit`);
      assert.equal(record.checkpointTag, tag, `task ${taskId} records its checkpoint tag`);
      assert.equal(gitResult(fixture.root, ['rev-parse', tag]).stdout, headAfter,
        `checkpoint tag ${tag} points at the integrated commit`);
      assert.equal(gitResult(fixture.root, ['rev-parse', `${headAfter}~1`]).stdout, beforeHead,
        `task ${taskId} cherry-picks onto the current primary HEAD`);
      assert.equal(gitResult(fixture.root, ['log', '-1', '--format=%s', headAfter]).stdout,
        `task(${slug}): ${taskId}`, `task ${taskId} lands as one cherry-picked commit`);
      const lease = leaseFor(afterState, taskId);
      assert.equal(lease.baseCommit, baseHead,
        `task ${taskId} keeps its recorded shared base commit after integration`);
      for (const file of files) {
        assert.match(fs.readFileSync(path.join(fixture.root, file), 'utf8'),
          new RegExp(`// ${escapeRegExp(taskId)} worktree edit`),
          `primary file ${file} carries task ${taskId} after its integration`);
      }
      expectedParent = headAfter;
    }

    for (const file of fixture.files) {
      assert.match(fs.readFileSync(path.join(fixture.root, file), 'utf8'),
        /\/\/ .* worktree edit/,
        `primary file ${file} holds integrated task edits`);
    }
    assert.equal(fs.readFileSync(unownedAbs, 'utf8'), 'unowned primary content\n',
      'unowned primary file survives every integration byte-identically');
    const subjects = gitResult(fixture.root, ['log', '--format=%s', `-n`, String(finishOrder.length)]).stdout
      .split('\n').filter(Boolean);
    assert.deepEqual(subjects, finishOrder.slice().reverse().map((taskId) => `task(${slug}): ${taskId}`),
      'primary history advances only through serialized task cherry-picks in finish order');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

// ------------------------------------------- AC9: finish lock/validation ---

test('AC9 task finish validates new-file evidence in the worktree, commits there, cherry-picks onto primary HEAD, and tags the integrated commit', () => {
  const slug = 'wt-ac9-evidence';
  const specContent = buildSpec(slug, 1, ['src/app.cjs', 'src/newfile.cjs']);
  const fixture = setupRepo({
    slug, files: ['src/app.cjs'], specContent, config: { useWorktrees: true }
  });
  try {
    const runId = 'run-wt-ac9-evidence';
    const baseHead = gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout;
    const run = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: fixture.specRel, runId, segregateTests: false,
      skipReview: true, skipPr: true
    }));
    assert.equal(run.result, 4, `run pauses at dispatch: ${run.output}`);
    const state = stateManager.loadRunState(fixture.root, runId);
    const taskId = state.dagTasks[0].id;
    const wtRel = normalizePath(`.sdw/worktrees/${runId}/${taskId}`);
    const wtAbs = path.resolve(fixture.root, wtRel);
    const createdFile = path.join(wtAbs, 'src/newfile.cjs');

    // The new file exists ONLY inside the task worktree before task finish.
    fs.mkdirSync(path.dirname(createdFile), { recursive: true });
    fs.writeFileSync(createdFile, '// created inside worktree\n', 'utf8');
    fs.appendFileSync(path.join(wtAbs, 'src/app.cjs'), '// worktree edit\n', 'utf8');
    assert.equal(fs.existsSync(path.join(fixture.root, 'src/newfile.cjs')), false,
      'new file is not present in the primary tree before finish');

    const evidencePath = writeEvidenceForTask(
      fixture.root, state, taskId, ['src/app.cjs', 'src/newfile.cjs']
    );
    const finish = withCapturedConsole(() => sdwRun.cmdTaskFinish({
      root: fixture.root, runId, taskId, evidencePath
    }));
    assert.equal(finish.result, 0,
      `worktree evidence validation accepts the worktree-only new file: ${finish.output}`);

    const after = stateManager.loadRunState(fixture.root, runId);
    const headAfter = gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout;
    const tag = `sdw-checkpoint-${runId}-${taskId}`;
    const record = after.steps[4].tasks[taskId];
    assert.notEqual(headAfter, baseHead, 'integration advances the primary HEAD');
    assert.equal(gitResult(fixture.root, ['rev-parse', `${headAfter}~1`]).stdout, baseHead,
      'exactly one cherry-picked commit lands on the primary HEAD');
    assert.equal(gitResult(fixture.root, ['log', '-1', '--format=%s']).stdout,
      `task(${slug}): ${taskId}`, 'the integrated commit is the cherry-picked task commit');
    const committedNames = gitResult(fixture.root, ['show', '--name-only', '--format=', 'HEAD']).stdout
      .split('\n').map((line) => line.trim()).filter(Boolean).sort();
    assert.deepEqual(committedNames, ['src/app.cjs', 'src/newfile.cjs'],
      'both worktree files are part of the integrated commit, with no second checkpoint commit');
    assert.equal(fs.readFileSync(path.join(fixture.root, 'src/newfile.cjs'), 'utf8'),
      '// created inside worktree\n', 'the worktree new file is present in the primary tree after integration');
    assert.equal(gitResult(fixture.root, ['rev-parse', tag]).stdout, headAfter,
      'the checkpoint tag points at the integrated primary commit');
    assert.equal(record.status, 'completed', 'the task is recorded completed');
    assert.equal(record.commitSha, headAfter, 'the task record stores the integrated commit SHA');
    assert.equal(record.checkpointTag, tag, 'the task record stores the checkpoint tag');
    const lease = leaseFor(after, taskId);
    assert.ok(lease, 'the worktree lease remains recorded in run state');
    assert.equal(lease.baseCommit, baseHead, 'the lease keeps the recorded base commit');
    assert.equal(fs.existsSync(wtAbs), false, 'the integrated worktree is removed');
    assert.equal(branchExists(fixture.root, `task/${runId}/${taskId}`), false,
      'the integrated task branch is removed');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('AC9 task finish validates security in the worktree, rejects before any commit or tag, and releases its lock for retry', () => {
  const fixture = setupRepo({
    slug: 'wt-ac9-security',
    acCount: 1,
    files: ['src/app.cjs'],
    config: { useWorktrees: true, securityChecksEnabled: true }
  });
  try {
    const runId = 'run-wt-ac9-security';
    const run = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: fixture.specRel, runId, segregateTests: false,
      skipReview: true, skipPr: true
    }));
    assert.equal(run.result, 4, `run pauses at dispatch: ${run.output}`);
    const state = stateManager.loadRunState(fixture.root, runId);
    const taskId = state.dagTasks[0].id;
    const wtRel = normalizePath(`.sdw/worktrees/${runId}/${taskId}`);
    const wtAbs = path.resolve(fixture.root, wtRel);
    const headBefore = gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout;
    const fakeKey = 'AKIA' + 'W7C3R9T5Y2N8Q4LP';
    fs.appendFileSync(path.join(wtAbs, 'src/app.cjs'), `const key = "${fakeKey}";\n`, 'utf8');
    const evidencePath = writeEvidenceForTask(fixture.root, state, taskId, ['src/app.cjs']);

    const rejected = withCapturedConsole(() => sdwRun.cmdTaskFinish({
      root: fixture.root, runId, taskId, evidencePath
    }));
    assert.notEqual(rejected.result, 0, `security rejection exits non-zero: ${rejected.output}`);
    assert.equal(gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout, headBefore,
      'no commit or cherry-pick reaches the primary tree on security rejection');
    assert.equal(gitResult(fixture.root, ['tag', '--list', `sdw-checkpoint-${runId}-${taskId}`]).stdout, '',
      'no checkpoint tag is created on security rejection');
    assert.equal(fs.existsSync(wtAbs), true, 'the rejected worktree is preserved');
    assert.equal(branchExists(fixture.root, `task/${runId}/${taskId}`), true,
      'the rejected task branch is preserved');
    const afterReject = stateManager.loadRunState(fixture.root, runId);
    assert.equal(afterReject.steps[4].tasks[taskId].status, 'dispatched',
      'the task stays dispatched after security rejection');
    assert.equal(afterReject.steps[4].securityGate && afterReject.steps[4].securityGate.scanRoot, wtRel,
      'the security gate scanned the task worktree');

    // Retry after cleaning the secret proves the per-run integration lock was released.
    fs.writeFileSync(path.join(wtAbs, 'src/app.cjs'), '// clean worktree edit\n', 'utf8');
    const retry = withCapturedConsole(() => sdwRun.cmdTaskFinish({
      root: fixture.root, runId, taskId, evidencePath
    }));
    assert.equal(retry.result, 0, `retry after security rejection succeeds: ${retry.output}`);
    const afterRetry = stateManager.loadRunState(fixture.root, runId);
    assert.equal(afterRetry.steps[4].tasks[taskId].status, 'completed',
      'the clean retry completes the task');
    const headAfter = gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout;
    assert.equal(gitResult(fixture.root, ['rev-parse', `sdw-checkpoint-${runId}-${taskId}`]).stdout, headAfter,
      'the retry tags the integrated primary commit');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('AC9 task finish acquires a per-run integration lock, fails closed while held, and serializes integration', async () => {
  const slug = 'wt-ac9-lock';
  const { fixture, runId, state, activeIds } = dispatchParallelWave(slug);
  const hookAbs = path.join(fixture.root, '.git', 'hooks', 'post-commit');
  const holdFile = path.join(fixture.root, '.git', 'sdw-lock-hold');
  const startedFile = path.join(fixture.root, '.git', 'sdw-lock-started');
  let firstChild = null;
  try {
    const firstId = activeIds[0];
    const secondId = activeIds[1];
    const firstFiles = taskTargetFiles(state, firstId);
    const secondFiles = taskTargetFiles(state, secondId);
    const firstWtAbs = path.resolve(fixture.root, leaseFor(state, firstId).path);
    const secondWtAbs = path.resolve(fixture.root, leaseFor(state, secondId).path);
    for (const file of firstFiles) fs.appendFileSync(path.join(firstWtAbs, file), `// ${firstId} work\n`, 'utf8');
    for (const file of secondFiles) fs.appendFileSync(path.join(secondWtAbs, file), `// ${secondId} work\n`, 'utf8');
    const firstEvidence = writeEvidenceForTask(fixture.root, state, firstId, firstFiles);
    const secondEvidence = writeEvidenceForTask(fixture.root, state, secondId, secondFiles);
    const baseHead = gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout;

    // The repo-wide post-commit hook blocks the first task's worktree commit
    // while the hold file exists so the integration lock is held deterministically.
    fs.mkdirSync(path.dirname(hookAbs), { recursive: true });
    fs.writeFileSync(hookAbs, [
      '#!/bin/sh',
      'subject=$(git log -1 --pretty=%s)',
      `case "$subject" in *${firstId}*) ;; *) exit 0 ;; esac`,
      'gitdir=$(git rev-parse --git-common-dir)',
      'case "$gitdir" in /*) ;; *) gitdir=$(cd "$gitdir" && pwd) ;; esac',
      `if [ -f "$gitdir/${path.basename(holdFile)}" ]; then`,
      `  : > "$gitdir/${path.basename(startedFile)}"`,
      `  while [ -f "$gitdir/${path.basename(holdFile)}" ]; do sleep 0.05; done`,
      'fi',
      ''
    ].join('\n'), 'utf8');
    fs.chmodSync(hookAbs, 0o755);
    fs.writeFileSync(holdFile, 'hold\n', 'utf8');

    firstChild = spawn(process.execPath, taskFinishArgs(fixture.root, runId, firstId, firstEvidence), {
      cwd: fixture.root,
      env: cliEnv(),
      stdio: ['ignore', 'pipe', 'pipe']
    });
    let firstStdout = '';
    let firstStderr = '';
    firstChild.stdout.on('data', (chunk) => { firstStdout += String(chunk); });
    firstChild.stderr.on('data', (chunk) => { firstStderr += String(chunk); });
    const firstExit = new Promise((resolve) => {
      firstChild.on('exit', (code, signal) => resolve({ code, signal }));
    });

    const hookStarted = await waitForFile(startedFile, 15000);
    assert.equal(hookStarted, true, 'first task finish reached its integration commit and holds the lock');

    const contender = runTaskFinishCli(fixture.root, runId, secondId, secondEvidence, 6000);
    assert.notEqual(contender.status, 0,
      `a concurrent task finish fails closed while the integration lock is held: ${contender.output}`);
    assert.equal(contender.signal, null, 'the lock contender is not killed by timeout');
    assert.match(contender.output, /lock|integration.*progress|already.*running|another.*task finish/i,
      `the lock failure gives actionable guidance: ${contender.output}`);
    assert.equal(gitResult(fixture.root, ['tag', '--list', `sdw-checkpoint-${runId}-${secondId}`]).stdout, '',
      'the lock contender creates no checkpoint tag');
    assert.equal(fs.existsSync(secondWtAbs), true, 'the lock contender preserves its worktree');
    assert.equal(branchExists(fixture.root, `task/${runId}/${secondId}`), true,
      'the lock contender preserves its task branch');
    assert.equal(gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout, baseHead,
      'the lock contender does not change primary HEAD');
    const duringContention = stateManager.loadRunState(fixture.root, runId);
    assert.equal(duringContention.steps[4].tasks[secondId].status, 'dispatched',
      'the lock contender does not mark its task completed');
    assert.equal(duringContention.steps[4].tasks[firstId].status, 'dispatched',
      'the lock holder has not yet saved task completion');

    fs.rmSync(holdFile, { force: true });
    const firstResult = await Promise.race([
      firstExit,
      new Promise((resolve) => setTimeout(() => resolve({ code: null, signal: 'TIMEOUT' }), 20000))
    ]);
    assert.equal(firstResult.code, 0,
      `the lock holder completes after release: ${firstStdout}\n${firstStderr}`);

    const retried = runTaskFinishCli(fixture.root, runId, secondId, secondEvidence, 30000);
    assert.equal(retried.status, 0,
      `the retry succeeds after the integration lock is released: ${retried.output}`);
    const finalState = stateManager.loadRunState(fixture.root, runId);
    assert.equal(finalState.steps[4].tasks[firstId].status, 'completed', 'first task completed');
    assert.equal(finalState.steps[4].tasks[secondId].status, 'completed', 'second task completed after lock release');
    assert.equal(gitResult(fixture.root, ['rev-parse', `sdw-checkpoint-${runId}-${firstId}`]).stdout,
      finalState.steps[4].tasks[firstId].commitSha, 'first task tag points at its integrated commit');
    assert.equal(gitResult(fixture.root, ['rev-parse', `sdw-checkpoint-${runId}-${secondId}`]).stdout,
      finalState.steps[4].tasks[secondId].commitSha, 'second task tag points at its integrated commit');
    assert.equal(gitResult(fixture.root, ['rev-parse', `${finalState.steps[4].tasks[secondId].commitSha}~1`]).stdout,
      finalState.steps[4].tasks[firstId].commitSha,
      'the second finish cherry-picks serially onto the first integrated commit');
    assert.equal(gitResult(fixture.root, ['rev-parse', `${finalState.steps[4].tasks[firstId].commitSha}~1`]).stdout,
      baseHead, 'the first finish cherry-picks onto the recorded base commit');
  } finally {
    if (fs.existsSync(holdFile)) fs.rmSync(holdFile, { force: true });
    if (firstChild && firstChild.exitCode === null && firstChild.signalCode === null) {
      try { firstChild.kill('SIGKILL'); } catch (e) {}
    }
    try { fs.rmSync(hookAbs, { force: true }); } catch (e) {}
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

// ------------------------------------------- AC10: conflict preservation ---

test('AC10 cherry-pick conflict exits non-zero, preserves worktree and branch, records the conflict, and creates no checkpoint', () => {
  const slug = 'wt-ac10-conflict';
  const { fixture, runId, state, activeIds } = dispatchParallelWave(slug);
  try {
    const firstId = activeIds[0];
    const secondId = activeIds[1];
    const firstFiles = taskTargetFiles(state, firstId);
    const secondFiles = taskTargetFiles(state, secondId);
    const firstWtAbs = path.resolve(fixture.root, leaseFor(state, firstId).path);
    const secondWtAbs = path.resolve(fixture.root, leaseFor(state, secondId).path);

    // First task integrates cleanly (failure-after-success sequence setup).
    for (const file of firstFiles) fs.appendFileSync(path.join(firstWtAbs, file), `// ${firstId} work\n`, 'utf8');
    const firstEvidence = writeEvidenceForTask(fixture.root, state, firstId, firstFiles);
    const firstFinish = withCapturedConsole(() => sdwRun.cmdTaskFinish({
      root: fixture.root, runId, taskId: firstId, evidencePath: firstEvidence
    }));
    assert.equal(firstFinish.result, 0, `first task integrates: ${firstFinish.output}`);
    const afterFirst = stateManager.loadRunState(fixture.root, runId);
    const firstRecord = { ...afterFirst.steps[4].tasks[firstId] };
    const firstHead = gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout;
    const firstTag = firstRecord.checkpointTag;
    assert.ok(firstTag, 'first task has a checkpoint tag');

    // Second task edits its worktree file while the primary tree commits a
    // different value for that same file, guaranteeing a cherry-pick conflict.
    for (const file of secondFiles) {
      fs.writeFileSync(path.join(secondWtAbs, file), `// ${secondId} worktree version\n`, 'utf8');
    }
    const conflictFile = secondFiles[0];
    fs.writeFileSync(path.join(fixture.root, conflictFile), '// PRIMARY CONFLICT VERSION\n', 'utf8');
    execSync(`git add "${conflictFile}"`, { cwd: fixture.root, stdio: 'ignore' });
    execSync('git commit -qm "operator conflict change"', { cwd: fixture.root, stdio: 'ignore' });
    const conflictHead = gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout;
    const secondEvidence = writeEvidenceForTask(fixture.root, state, secondId, secondFiles);

    const conflict = withCapturedConsole(() => sdwRun.cmdTaskFinish({
      root: fixture.root, runId, taskId: secondId, evidencePath: secondEvidence
    }));
    assert.notEqual(conflict.result, 0, `cherry-pick conflict exits non-zero: ${conflict.output}`);
    assert.match(conflict.output, /conflict/i, `conflict output names the conflict: ${conflict.output}`);

    const afterConflict = stateManager.loadRunState(fixture.root, runId);
    const secondTag = `sdw-checkpoint-${runId}-${secondId}`;
    assert.equal(gitResult(fixture.root, ['tag', '--list', secondTag]).stdout, '',
      'no checkpoint tag is created for the conflicted task');
    assert.equal(gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout, conflictHead,
      'the conflict creates no checkpoint commit on the primary tree');
    assert.equal(afterConflict.steps[4].tasks[secondId].status, 'dispatched',
      'the conflicted task stays dispatched');
    assert.ok(!afterConflict.steps[4].tasks[secondId].checkpointTag,
      'the conflicted task records no checkpoint tag');
    assert.equal(afterConflict.steps[4].tasks[firstId].status, 'completed',
      'the previously completed task stays completed');
    assert.equal(afterConflict.steps[4].tasks[firstId].commitSha, firstRecord.commitSha,
      'the previous task commit SHA is unchanged');
    assert.equal(gitResult(fixture.root, ['rev-parse', firstTag]).stdout, firstHead,
      'the previous task checkpoint tag still points at its integrated commit');
    assert.equal(afterConflict.steps[4].dispatch.activeTaskIds.includes(secondId), true,
      'the conflicted task remains in the active set');

    const lease = leaseFor(afterConflict, secondId);
    assert.ok(lease, 'the conflicted task keeps its worktree lease record');
    assert.equal(lease.status, 'conflict', 'the lease records the conflict status');
    assert.ok(lease.conflict && typeof lease.conflict === 'object',
      'the lease records conflict details');
    assert.match(JSON.stringify(lease.conflict), /conflict|could not apply/i,
      'the recorded conflict detail names the cherry-pick conflict');

    assert.equal(fs.existsSync(secondWtAbs), true, 'the conflicted worktree is preserved for inspection');
    const branchName = `task/${runId}/${secondId}`;
    assert.equal(branchExists(fixture.root, branchName), true, 'the conflicted task branch is preserved');
    const branchHead = gitResult(fixture.root, ['rev-parse', `refs/heads/${branchName}`]).stdout;
    const wtHead = gitResult(secondWtAbs, ['rev-parse', 'HEAD']).stdout;
    assert.equal(branchHead, wtHead, 'the preserved branch points at the worktree task commit');
    assert.equal(gitResult(secondWtAbs, ['log', '-1', '--format=%s']).stdout, `task(${slug}): ${secondId}`,
      'the preserved worktree carries the task commit');
    assert.equal(fs.readFileSync(path.join(secondWtAbs, conflictFile), 'utf8'),
      `// ${secondId} worktree version\n`, 'the worktree edit is preserved intact');
    assert.equal(fs.readFileSync(path.join(fixture.root, firstFiles[0]), 'utf8').includes('work'),
      true, 'the previously integrated task work remains in the primary tree');

    // A second attempt after conflict preserves both worktree and branch and
    // still creates no checkpoint.
    const retry = withCapturedConsole(() => sdwRun.cmdTaskFinish({
      root: fixture.root, runId, taskId: secondId, evidencePath: secondEvidence
    }));
    assert.notEqual(retry.result, 0, `a second finish after conflict exits non-zero: ${retry.output}`);
    assert.equal(fs.existsSync(secondWtAbs), true, 'the worktree stays preserved after the second attempt');
    assert.equal(branchExists(fixture.root, branchName), true, 'the branch stays preserved after the second attempt');
    assert.equal(gitResult(fixture.root, ['tag', '--list', secondTag]).stdout, '',
      'the second attempt still creates no checkpoint tag');
    assert.equal(gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout, conflictHead,
      'the second attempt creates no checkpoint commit');
    const afterRetry = stateManager.loadRunState(fixture.root, runId);
    assert.equal(leaseFor(afterRetry, secondId).status, 'conflict',
      'the conflict remains recorded after the second attempt');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('CR-001 command-mode cherry-pick conflict records the conflict lease like task finish', () => {
  const command = [
    'node -e "',
    "const fs=require('fs'),path=require('path'),cp=require('child_process');",
    "const acs=process.env.SDW_AC_IDS.split(',').filter(Boolean);",
    "const ev={taskId:process.env.SDW_TASK_ID,status:'success',acIds:acs,filesChanged:['src/file1.cjs'],tests:[{name:'command conflict worker',status:'passed'}],summary:'command worker edits its worktree and commits a conflicting primary change'};",
    'fs.writeFileSync(process.env.SDW_EVIDENCE_FILE,JSON.stringify(ev));',
    "fs.writeFileSync('src/file1.cjs','// worktree conflict version\\n');",
    "const root=process.env.SDW_TARGET_ROOT;",
    "fs.writeFileSync(path.join(root,'src/file1.cjs'),'// primary conflict version\\n');",
    "cp.execSync('git add src/file1.cjs',{cwd:root,stdio:'ignore'});",
    "cp.execSync('git commit -qm operator-conflict',{cwd:root,stdio:'ignore'});",
    '"'
  ].join('');
  const fixture = setupRepo({
    slug: 'wt-cmd-conflict',
    acCount: 1,
    files: ['src/file1.cjs'],
    config: {
      useWorktrees: true,
      implementation: { mode: 'command', command, timeoutMs: 30000 }
    }
  });
  try {
    const runId = 'run-wt-cmd-conflict';
    const run = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: fixture.specRel, runId, segregateTests: false,
      skipReview: true, skipPr: true, minScore: 0
    }));
    assert.notEqual(run.result, 0, `command-mode conflict exits non-zero: ${run.output}`);
    assert.match(run.output, /conflict/i, `command-mode conflict output names the conflict: ${run.output}`);

    const state = stateManager.loadRunState(fixture.root, runId);
    assert.equal(state.steps[4].status, 'worktree_conflict',
      'command-mode conflict records the worktree_conflict step status');
    const lease = leaseFor(state, 'task-1');
    assert.ok(lease, 'command-mode conflict keeps the worktree lease record');
    assert.equal(lease.status, 'conflict',
      'command-mode conflict updates the lease status instead of leaving it active');
    assert.ok(lease.conflict && typeof lease.conflict === 'object',
      'command-mode conflict records conflict details on the lease');
    assert.equal(lease.conflict.taskId, 'task-1', 'conflict detail records the task id');
    assert.equal(normalizePath(lease.conflict.worktree), normalizePath(`.sdw/worktrees/${runId}/task-1`),
      'conflict detail records the worktree path');
    assert.equal(lease.conflict.branch, `task/${runId}/task-1`, 'conflict detail records the branch');
    assert.ok(lease.conflict.commitSha, 'conflict detail records the task commit SHA');
    assert.deepEqual(lease.conflict.files, ['src/file1.cjs'],
      'conflict detail records the conflicting files');
    assert.match(lease.conflict.reason, /Cherry-pick conflict/,
      'conflict detail records the conflict reason');
    assert.match(String(lease.conflict.detectedAt || ''), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/,
      'conflict detail records an ISO detectedAt timestamp');
    assert.equal(normalizePath(lease.path), normalizePath(lease.conflict.worktree),
      'lease path still records the preserved worktree');
    assert.ok(lease.baseCommit, 'lease still records the base commit');

    const worktreeAbs = path.join(fixture.root, '.sdw', 'worktrees', runId, 'task-1');
    assert.equal(fs.existsSync(worktreeAbs), true, 'the conflicted command worktree is preserved');
    assert.equal(branchExists(fixture.root, `task/${runId}/task-1`), true,
      'the conflicted command task branch is preserved');
    assert.equal(fs.readFileSync(path.join(fixture.root, 'src/file1.cjs'), 'utf8'),
      '// primary conflict version\n', 'the primary conflicting commit stays intact');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

// ======================================================================
// task-3-test lane: lifecycle safety, resume, visibility for AC11-AC15
// AC11: clean integration removes worktree and branch only after verified
//       integration/cleanliness; cleanup refusal preserves and records an
//       orphan.
// AC12: no-change cleanup removes only a clean worktree still at its base
//       commit and never removes/deletes one with changes or commits.
// AC13: resume reuses recorded active worktrees; missing, corrupt, or
//       mismatched worktrees fail closed with recovery guidance without
//       recreating or deleting them.
// AC14: worktree policy, skip reasons, active/conflict/orphan state appear
//       in status, dag preview, dry-run, Step 3 output, and envelopes; an
//       executing task without a worktree is never reported effective.
// AC15: unowned primary changes, dirty worktrees, and unmerged branches are
//       never discarded, force-removed, reset/cleaned, or deleted.
// ======================================================================

function buildTask3Spec(slug, acCount = 1, files = ['src/app.cjs']) {
  const acs = Array.from({ length: acCount }, (_, i) =>
    `- AC${i + 1}: The system shall satisfy lifecycle criterion ${i + 1}.`);
  return [
    '---',
    `slug: ${slug}`,
    `title: "${slug}"`,
    '---',
    `# ${slug}`,
    '',
    'Exercises lifecycle safety.',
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

function setupTask3Repo(options = {}) {
  const slug = options.slug || 'task3-fixture';
  const files = options.files || ['src/app.cjs'];
  const specContent = options.specContent
    || buildTask3Spec(slug, options.acCount || 1, files);
  return setupRepo({
    slug,
    files,
    specContent,
    config: { useWorktrees: true, ...(options.config || {}) },
    git: options.git,
    commitMessage: options.commitMessage
  });
}

function listWorktreeEntries(root, runId) {
  const dir = path.join(root, '.sdw', 'worktrees', runId);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).sort();
}

function dispatchTask3Fx(slug, configOverrides = {}, options = {}) {
  const files = options.files || ['src/app.cjs'];
  const fixture = setupTask3Repo({
    slug,
    acCount: options.acCount || 1,
    files,
    specContent: options.specContent,
    config: configOverrides
  });
  const runId = options.runId || `run-${slug}`;
  const run = withCapturedConsole(() => sdwRun.cmdRun({
    root: fixture.root,
    specPath: fixture.specRel,
    runId,
    segregateTests: false,
    skipReview: true,
    skipPr: true,
    ...(options.runOptions || {})
  }));
  assert.equal(run.result, 4, `${slug}: run pauses at Step 4 dispatch: ${run.output}`);
  const state = stateManager.loadRunState(fixture.root, runId);
  const taskId = state.dagTasks[0].id;
  const wtRel = normalizePath(`.sdw/worktrees/${runId}/${taskId}`);
  const wtAbs = path.resolve(fixture.root, wtRel);
  const branch = `task/${runId}/${taskId}`;
  return { fixture, runId, state, taskId, wtRel, wtAbs, branch };
}

function writeNoChangeEvidence(root, state, taskId, overrides = {}) {
  const record = (state.steps && state.steps[4] && state.steps[4].tasks && state.steps[4].tasks[taskId]) || {};
  const dagTask = dagTaskFor(state, taskId) || {};
  const evidenceRel = record.evidencePath || `.sdw/state/${state.specSlug}/${state.runId}/task-${taskId}.evidence.json`;
  const evidenceAbs = path.resolve(root, evidenceRel);
  fs.mkdirSync(path.dirname(evidenceAbs), { recursive: true });
  fs.writeFileSync(evidenceAbs, JSON.stringify({
    taskId,
    status: 'success',
    acIds: Array.isArray(dagTask.coveredAcs) ? dagTask.coveredAcs : [],
    filesChanged: [],
    noChange: true,
    noChangeReason: 'The required criteria were already satisfied before dispatch.',
    tests: [{ name: 'no-change verification', status: 'passed', command: 'node --test focused', result: 'exit 0' }],
    summary: 'Verified no task edit was needed.',
    ...overrides
  }, null, 2), 'utf8');
  return evidenceAbs;
}

function extractFirstJsonObject(output) {
  const text = String(output || '');
  const start = text.indexOf('{');
  assert.notEqual(start, -1, `expected a JSON object in output: ${text}`);
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        try {
          return JSON.parse(text.slice(start, i + 1));
        } catch (err) {
          assert.fail(`expected parseable JSON in output (${err.message}): ${text}`);
        }
      }
    }
  }
  assert.fail(`unterminated JSON object in output: ${text}`);
}

function recoverGuidancePattern() {
  return /abandon|restore|recover|repair|resolve|manual/i;
}

function outputMentionsWorktreePolicy(output, pattern) {
  return String(output || '').split(/\r?\n/).some((line) =>
    /worktree/i.test(line)
    && new RegExp(pattern, 'i').test(line)
    && !/\]\s*Settings:/.test(line));
}

function prepareTask3Step4State(fixture, config, runId) {
  const plan = dagPlanner.generateDagPlan(fixture.specContent, {
    slug: fixture.slug,
    blueprint: { targetFiles: fixture.files },
    targetRoot: fixture.root,
    segregateTests: false,
    config,
    quiet: true
  });
  assert.notEqual(plan.refused, true, `fixture plan is valid: ${plan.error || ''}`);
  const baseCommit = gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout;
  const state = stateManager.createRunState({
    root: fixture.root, specPath: fixture.specRel, slug: fixture.slug, runId, overwrite: true, baseCommit
  });
  state.specPath = fixture.specRel;
  state.status = 'paused';
  state.currentStep = 4;
  state.dagTasks = plan.tasks;
  state.useWorktrees = config.useWorktrees === true;
  state.steps[3].status = 'completed';
  state.steps[3].output = { tasks: plan.tasks, execMode: plan.execMode, levels: plan.levels };
  state.steps[4].status = 'awaiting_implementation';
  return { state, plan, config, baseCommit };
}

// ------------------------------------------------- AC11: cleanup safety ---

test('AC11 cleanup refusal after clean integration preserves the worktree and branch, records an orphan lease, and surfaces it in status', () => {
  const fx = dispatchTask3Fx('ac11-cleanup-refusal', { useWorktrees: true });
  try {
    const { root } = fx.fixture;
    const baseHead = gitResult(root, ['rev-parse', 'HEAD']).stdout;
    fs.appendFileSync(path.join(fx.wtAbs, 'src/app.cjs'), '// ac11 worktree edit\n', 'utf8');
    // A post-commit hook creates an untracked file in the task worktree after
    // the task commit so `git worktree remove` (without --force) refuses.
    const hookAbs = path.join(root, '.git', 'hooks', 'post-commit');
    fs.mkdirSync(path.dirname(hookAbs), { recursive: true });
    fs.writeFileSync(hookAbs, [
      '#!/bin/sh',
      'top=$(git rev-parse --show-toplevel)',
      'case "$top" in */.sdw/worktrees/*) ;; *) exit 0 ;; esac',
      'printf "orphan cleanup blocker\\n" > "$top/ac11-orphan-blocker.txt"',
      ''
    ].join('\n'), 'utf8');
    fs.chmodSync(hookAbs, 0o755);

    const evidencePath = writeEvidenceForTask(root, fx.state, fx.taskId, ['src/app.cjs']);
    const finish = withCapturedConsole(() => sdwRun.cmdTaskFinish({
      root, runId: fx.runId, taskId: fx.taskId, evidencePath
    }));
    assert.equal(finish.result, 0, `integration succeeds and records the cleanup refusal: ${finish.output}`);

    const headAfter = gitResult(root, ['rev-parse', 'HEAD']).stdout;
    assert.notEqual(headAfter, baseHead, 'primary HEAD advances with the integrated task commit');
    assert.equal(gitResult(root, ['rev-parse', `sdw-checkpoint-${fx.runId}-${fx.taskId}`]).stdout, headAfter,
      'the integrated commit is tagged');
    assert.match(fs.readFileSync(path.join(root, 'src/app.cjs'), 'utf8'), /\/\/ ac11 worktree edit/,
      'the task worktree edit reached the primary tree');

    assert.equal(fs.existsSync(fx.wtAbs), true, 'the worktree that could not be removed cleanly is preserved');
    assert.equal(fs.readFileSync(path.join(fx.wtAbs, 'ac11-orphan-blocker.txt'), 'utf8'), 'orphan cleanup blocker\n',
      'the untracked file blocking cleanup is preserved untouched');
    assert.equal(branchExists(root, fx.branch), true, 'the task branch is preserved when the worktree cannot be removed');

    const after = stateManager.loadRunState(root, fx.runId);
    const lease = leaseFor(after, fx.taskId);
    assert.ok(lease, 'the run state keeps the task lease');
    assert.equal(lease.path, fx.wtRel, 'the orphan lease keeps the recorded worktree path');
    assert.equal(lease.branch, fx.branch, 'the orphan lease keeps the recorded task branch');
    assert.match(String(lease.status || ''), /orphan/i, `the lease records an orphaned status, got ${JSON.stringify(lease.status)}`);
    const leaseText = JSON.stringify(lease);
    assert.match(leaseText, /prune|cleanup|remaining|reason|error|worktreeRemoved|branchesDeleted|branchesRemaining/i,
      `the lease records the cleanup failure result: ${leaseText}`);
    assert.equal(after.steps[4].tasks[fx.taskId].status, 'completed', 'the integrated task is accepted');

    const statusText = withCapturedConsole(() => sdwRun.cmdStatus({ root, runId: fx.runId }));
    assert.equal(statusText.result, 0, `status succeeds: ${statusText.output}`);
    assert.match(statusText.output, /orphan/i, `status surfaces the orphaned worktree: ${statusText.output}`);
    assert.ok(statusText.output.includes(fx.wtRel), 'status names the orphaned worktree path');
    assert.ok(statusText.output.includes(fx.branch), 'status names the orphaned task branch');
  } finally {
    fs.rmSync(fx.fixture.root, { recursive: true, force: true });
  }
});

// ------------------------------------------------- AC12: no-change ------

test('AC12 cleanupNoChangeTaskWorktree removes a clean base worktree and refuses a dirty worktree without deleting its branch', () => {
  const fixture = setupTask3Repo({ slug: 'ac12-cleanup-dirty', config: { useWorktrees: true } });
  const runId = 'run-ac12-dirty';
  try {
    const cleanWt = implementationRunner.createTaskWorktree(fixture.root, runId, 'task-clean');
    const cleanCleanup = sdwRun.cleanupNoChangeTaskWorktree(fixture.root, {
      worktreeRel: cleanWt.worktreeRel,
      branches: [cleanWt.branch],
      baseCommit: cleanWt.baseCommit
    });
    assert.equal(cleanCleanup.worktreeRemoved, true, 'a clean worktree at its base commit is removed');
    assert.deepEqual(cleanCleanup.branchesDeleted, [cleanWt.branch], 'its base-commit branch is deleted');
    assert.deepEqual(cleanCleanup.branchesRemaining, [], 'no branch remains for the clean no-change cleanup');
    assert.equal(fs.existsSync(cleanWt.worktreeAbs), false, 'clean worktree directory is gone');
    assert.equal(branchExists(fixture.root, cleanWt.branch), false, 'clean task branch is gone');

    // A clean worktree still at its own recorded base commit remains eligible
    // for no-change removal even when the primary HEAD has advanced since.
    const advancedWt = implementationRunner.createTaskWorktree(fixture.root, runId, 'task-advanced');
    fs.writeFileSync(path.join(fixture.root, 'operator-progress.txt'), 'primary advanced\n', 'utf8');
    execSync('git add operator-progress.txt', { cwd: fixture.root, stdio: 'ignore' });
    execSync('git commit -qm "operator progress after dispatch"', { cwd: fixture.root, stdio: 'ignore' });
    assert.notEqual(gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout, advancedWt.baseCommit,
      'precondition: primary HEAD advanced beyond the worktree base');
    const advancedCleanup = sdwRun.cleanupNoChangeTaskWorktree(fixture.root, {
      worktreeRel: advancedWt.worktreeRel,
      branches: [advancedWt.branch],
      baseCommit: advancedWt.baseCommit
    });
    assert.equal(advancedCleanup.worktreeRemoved, true,
      'a clean worktree still at its recorded base commit is removed after primary advances');
    assert.deepEqual(advancedCleanup.branchesDeleted, [advancedWt.branch],
      'its clean base-commit branch is deleted after primary advances');
    assert.equal(fs.existsSync(advancedWt.worktreeAbs), false, 'the advanced-primary clean worktree directory is gone');
    assert.equal(branchExists(fixture.root, advancedWt.branch), false, 'the advanced-primary clean task branch is gone');

    const dirtyWt = implementationRunner.createTaskWorktree(fixture.root, runId, 'task-dirty');
    fs.appendFileSync(path.join(dirtyWt.worktreeAbs, 'src/app.cjs'), '// uncommitted dirt\n', 'utf8');
    fs.writeFileSync(path.join(dirtyWt.worktreeAbs, 'untracked-note.txt'), 'keep this untracked file\n', 'utf8');
    const dirtyBaseRef = gitRef(fixture.root, `refs/heads/${dirtyWt.branch}`);
    const dirtyCleanup = sdwRun.cleanupNoChangeTaskWorktree(fixture.root, {
      worktreeRel: dirtyWt.worktreeRel,
      branches: [dirtyWt.branch],
      baseCommit: dirtyWt.baseCommit
    });
    assert.equal(dirtyCleanup.worktreeRemoved, false, 'a dirty worktree is never removed');
    assert.deepEqual(dirtyCleanup.branchesDeleted, [], 'no branch is deleted while the dirty worktree is preserved');
    assert.equal(dirtyCleanup.pruneRequired, true, 'the refused cleanup records that manual action/pruning is required');
    assert.equal(fs.existsSync(dirtyWt.worktreeAbs), true, 'the dirty worktree directory stays in place');
    assert.match(fs.readFileSync(path.join(dirtyWt.worktreeAbs, 'src/app.cjs'), 'utf8'), /\/\/ uncommitted dirt/,
      'the dirty tracked edit is preserved intact');
    assert.equal(fs.readFileSync(path.join(dirtyWt.worktreeAbs, 'untracked-note.txt'), 'utf8'), 'keep this untracked file\n',
      'the untracked file is preserved intact');
    assert.equal(branchExists(fixture.root, dirtyWt.branch), true, 'the dirty task branch is preserved');
    assert.equal(gitRef(fixture.root, `refs/heads/${dirtyWt.branch}`), dirtyBaseRef,
      'the preserved dirty task branch still points at its base commit');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('AC12 cleanupNoChangeTaskWorktree preserves a clean worktree carrying commits and never deletes its unmerged branch', () => {
  const fixture = setupTask3Repo({ slug: 'ac12-cleanup-commits', config: { useWorktrees: true } });
  const runId = 'run-ac12-commits';
  try {
    const wt = implementationRunner.createTaskWorktree(fixture.root, runId, 'task-committed');
    fs.appendFileSync(path.join(wt.worktreeAbs, 'src/app.cjs'), '// committed task work\n', 'utf8');
    execSync('git add src/app.cjs', { cwd: wt.worktreeAbs, stdio: 'ignore' });
    execSync('git commit -qm "task commit beyond base"', { cwd: wt.worktreeAbs, stdio: 'ignore' });
    const commitSha = gitResult(wt.worktreeAbs, ['rev-parse', 'HEAD']).stdout;
    const primaryHead = gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout;
    assert.notEqual(commitSha, primaryHead, 'precondition: worktree HEAD is not the base commit');
    assert.equal(gitResult(wt.worktreeAbs, ['status', '--porcelain', '--untracked-files=all']).stdout, '',
      'precondition: the committed task worktree is clean');

    const cleanup = sdwRun.cleanupNoChangeTaskWorktree(fixture.root, {
      worktreeRel: wt.worktreeRel,
      branches: [wt.branch],
      baseCommit: primaryHead
    });
    assert.equal(cleanup.worktreeRemoved, false, 'a worktree with commits beyond its base is not removed');
    assert.deepEqual(cleanup.branchesDeleted, [], 'an unmerged task branch is never deleted');
    assert.equal(cleanup.pruneRequired, true, 'preserving the committed worktree records manual/prune action');
    assert.equal(fs.existsSync(wt.worktreeAbs), true, 'the committed worktree directory is preserved');
    assert.equal(branchExists(fixture.root, wt.branch), true, 'the task branch is preserved');
    assert.equal(gitRef(fixture.root, `refs/heads/${wt.branch}`), commitSha,
      'the preserved task branch still points at its task commit');
    assert.equal(gitResult(wt.worktreeAbs, ['rev-parse', 'HEAD']).stdout, commitSha,
      'the worktree HEAD still has the preserved commit');
    assert.match(fs.readFileSync(path.join(wt.worktreeAbs, 'src/app.cjs'), 'utf8'), /\/\/ committed task work/,
      'the committed task content is preserved');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('AC12 no-change finish rejects a dirty worktree, preserves it, and removes only after a clean base retry', () => {
  const fx = dispatchTask3Fx('ac12-nochange-retry', { useWorktrees: true });
  try {
    const { root } = fx.fixture;
    const baselineContent = fs.readFileSync(path.join(fx.wtAbs, 'src/app.cjs'), 'utf8');
    fs.appendFileSync(path.join(fx.wtAbs, 'src/app.cjs'), '// unattributed worktree edit\n', 'utf8');
    fs.writeFileSync(path.join(fx.wtAbs, 'no-change-untracked.txt'), 'preserve untracked work\n', 'utf8');
    const evidencePath = writeNoChangeEvidence(root, fx.state, fx.taskId);

    const rejected = withCapturedConsole(() => sdwRun.cmdTaskFinish({
      root, runId: fx.runId, taskId: fx.taskId, evidencePath
    }));
    assert.equal(rejected.result, 1, `a no-change claim against a dirty worktree is rejected: ${rejected.output}`);
    assert.equal(fs.existsSync(fx.wtAbs), true, 'the rejected attempt preserves the dirty worktree');
    assert.equal(fs.readFileSync(path.join(fx.wtAbs, 'src/app.cjs'), 'utf8'), `${baselineContent}// unattributed worktree edit\n`,
      'the rejected attempt preserves the worktree edit');
    assert.equal(fs.readFileSync(path.join(fx.wtAbs, 'no-change-untracked.txt'), 'utf8'), 'preserve untracked work\n',
      'the rejected attempt preserves the untracked worktree file');
    assert.equal(branchExists(root, fx.branch), true, 'the rejected attempt preserves the task branch');
    const afterReject = stateManager.loadRunState(root, fx.runId);
    assert.equal(afterReject.steps[4].tasks[fx.taskId].status, 'dispatched', 'the rejected task stays dispatched');
    assert.ok(afterReject.steps[4].dispatch.activeTaskIds.includes(fx.taskId), 'the rejected task stays active');

    fs.writeFileSync(path.join(fx.wtAbs, 'src/app.cjs'), baselineContent, 'utf8');
    fs.rmSync(path.join(fx.wtAbs, 'no-change-untracked.txt'), { force: true });
    const retry = withCapturedConsole(() => sdwRun.cmdTaskFinish({
      root, runId: fx.runId, taskId: fx.taskId, evidencePath
    }));
    assert.equal(retry.result, 0, `the clean base retry succeeds: ${retry.output}`);
    assert.equal(fs.existsSync(fx.wtAbs), false, 'the clean base no-change worktree is removed');
    assert.equal(branchExists(root, fx.branch), false, 'the clean base no-change branch is deleted');
    const afterRetry = stateManager.loadRunState(root, fx.runId);
    assert.equal(afterRetry.steps[4].tasks[fx.taskId].status, 'completed', 'the task completes');
    assert.equal(afterRetry.steps[4].tasks[fx.taskId].noChange, true, 'the task is recorded as no-change');
    assert.equal(leaseFor(afterRetry, fx.taskId).status, 'removed_no_change', 'the lease records no-change removal');
  } finally {
    fs.rmSync(fx.fixture.root, { recursive: true, force: true });
  }
});

// ------------------------------------------------- spec 00388: no-change ---
// AC1: a clean worktree still at its recorded lease base is accepted after a
//      sibling integration advances primary HEAD.
// AC2: dirty, untracked, or committed-beyond-base worktrees are rejected and
//      preserved (dirty/untracked covered by the AC12 retry test above).
// AC3: acceptance removes only the clean base worktree and its matching
//      base branch.
// AC5: task finish and command-mode completion share the recorded-base
//      criterion (AC4 primary-tree baseline corroboration is unchanged and
//      covered by the primary-tree no-change tests).

test('00388 AC1/AC3 task finish accepts a clean base worktree after sibling integration advances primary HEAD and removes only its worktree and branch', () => {
  const fx = dispatchTask3Fx('ac388-parallel-nochange', { useWorktrees: true });
  try {
    const { root } = fx.fixture;
    const leaseBefore = leaseFor(stateManager.loadRunState(root, fx.runId), fx.taskId);
    assert.ok(leaseBefore && leaseBefore.baseCommit, 'the dispatched task lease records its base commit');
    const baseCommit = leaseBefore.baseCommit;
    assert.equal(gitResult(fx.wtAbs, ['rev-parse', 'HEAD']).stdout, baseCommit,
      'precondition: the no-change worktree sits at its recorded base commit');

    // A sibling task integrates first, advancing primary HEAD past the base.
    const sibling = implementationRunner.createTaskWorktree(root, fx.runId, 'task-sibling');
    fs.appendFileSync(path.join(sibling.worktreeAbs, 'src/app.cjs'), '// sibling integration\n', 'utf8');
    implementationRunner.integrateTaskWorktree({
      targetRoot: root,
      specSlug: fx.fixture.slug,
      taskId: 'task-sibling',
      taskWorktreeAbs: sibling.worktreeAbs,
      taskWorktreeRel: sibling.worktreeRel,
      taskBranch: sibling.branch
    });
    assert.notEqual(gitResult(root, ['rev-parse', 'HEAD']).stdout, baseCommit,
      'precondition: sibling integration advanced primary HEAD beyond the recorded base');
    assert.equal(fs.existsSync(sibling.worktreeAbs), false, 'the integrated sibling worktree is removed');
    assert.equal(branchExists(root, sibling.branch), false, 'the integrated sibling branch is removed');

    // The legacy primary-HEAD comparison would reject; the recorded-base
    // criterion accepts the still-clean base worktree.
    assert.equal(implementationRunner.hasWorktreeChanges(fx.wtAbs, root), true,
      'precondition: comparing worktree HEAD to current primary HEAD reports changes');
    assert.equal(implementationRunner.hasWorktreeChanges(fx.wtAbs, root, baseCommit), false,
      'clean worktree at its recorded base reports no changes despite advanced primary HEAD');

    const evidencePath = writeNoChangeEvidence(root, fx.state, fx.taskId);
    const finish = withCapturedConsole(() => sdwRun.cmdTaskFinish({
      root, runId: fx.runId, taskId: fx.taskId, evidencePath
    }));
    assert.equal(finish.result, 0, `clean base no-change task is accepted after sibling integration: ${finish.output}`);
    assert.equal(fs.existsSync(fx.wtAbs), false, 'only the clean base worktree is removed');
    assert.equal(branchExists(root, fx.branch), false, 'only the matching base task branch is deleted');
    const after = stateManager.loadRunState(root, fx.runId);
    assert.equal(after.steps[4].tasks[fx.taskId].status, 'completed', 'the no-change task completes');
    assert.equal(after.steps[4].tasks[fx.taskId].noChange, true, 'the task is recorded as no-change');
    assert.equal(leaseFor(after, fx.taskId).status, 'removed_no_change', 'the lease records no-change removal');
  } finally {
    fs.rmSync(fx.fixture.root, { recursive: true, force: true });
  }
});

test('00388 AC2 task finish rejects a no-change claim for a worktree committed beyond its recorded base and preserves worktree and branch', () => {
  const fx = dispatchTask3Fx('ac388-committed-nochange', { useWorktrees: true });
  try {
    const { root } = fx.fixture;
    fs.appendFileSync(path.join(fx.wtAbs, 'src/app.cjs'), '// committed beyond base\n', 'utf8');
    execSync('git add src/app.cjs', { cwd: fx.wtAbs, stdio: 'ignore' });
    execSync('git commit -qm "task commit beyond base"', { cwd: fx.wtAbs, stdio: 'ignore' });
    const commitSha = gitResult(fx.wtAbs, ['rev-parse', 'HEAD']).stdout;
    const lease = leaseFor(stateManager.loadRunState(root, fx.runId), fx.taskId);
    assert.ok(lease && lease.baseCommit && lease.baseCommit !== commitSha,
      'precondition: worktree HEAD moved beyond the recorded base commit');
    assert.equal(implementationRunner.hasWorktreeChanges(fx.wtAbs, root, lease.baseCommit), true,
      'commits beyond the recorded base count as worktree changes');

    const evidencePath = writeNoChangeEvidence(root, fx.state, fx.taskId);
    const rejected = withCapturedConsole(() => sdwRun.cmdTaskFinish({
      root, runId: fx.runId, taskId: fx.taskId, evidencePath
    }));
    assert.equal(rejected.result, 1, `a no-change claim over committed work is rejected: ${rejected.output}`);
    assert.equal(fs.existsSync(fx.wtAbs), true, 'the rejected committed worktree is preserved');
    assert.equal(gitResult(fx.wtAbs, ['rev-parse', 'HEAD']).stdout, commitSha,
      'the preserved worktree HEAD still carries the task commit');
    assert.equal(branchExists(root, fx.branch), true, 'the rejected task branch is preserved');
    assert.equal(gitRef(root, `refs/heads/${fx.branch}`), commitSha,
      'the preserved task branch still points at its task commit');
    const after = stateManager.loadRunState(root, fx.runId);
    assert.equal(after.steps[4].tasks[fx.taskId].status, 'dispatched', 'the rejected task stays dispatched');
  } finally {
    fs.rmSync(fx.fixture.root, { recursive: true, force: true });
  }
});

test('00388 AC5 command-mode completion accepts a clean base worktree after primary HEAD advances and removes its worktree and branch', () => {
  const workerCode = [
    "const fs=require('fs'),path=require('path'),{execSync}=require('child_process');",
    "const primary=process.env.SDW_TARGET_ROOT;",
    "fs.writeFileSync(path.join(primary,'sibling-progress.txt'),'sibling integration\\n','utf8');",
    "execSync('git add sibling-progress.txt',{cwd:primary,stdio:'ignore'});",
    "execSync('git commit -qm sibling-integration',{cwd:primary,stdio:'ignore'});",
    "const acs=(process.env.SDW_AC_IDS||'').split(',').filter(Boolean);",
    "fs.writeFileSync(process.env.SDW_EVIDENCE_FILE,JSON.stringify({taskId:process.env.SDW_TASK_ID,status:'success',acIds:acs,filesChanged:[],noChange:true,noChangeReason:'criteria already satisfied; clean worktree at recorded base',tests:[{name:'00388 command no-change',status:'passed',command:'node --test focused',result:'exit 0'}],summary:'clean base worktree makes no change'}));"
  ].join('');
  const fixture = setupRepo({
    slug: 'wt-388-cmd-nochange',
    acCount: 1,
    files: ['src/file1.cjs'],
    config: {
      useWorktrees: true,
      implementation: { mode: 'command', command: `node -e "${workerCode}"`, timeoutMs: 30000 }
    }
  });
  try {
    const runId = 'run-wt-388-cmd-nochange';
    const headBefore = gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout;
    const run = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: fixture.specRel, runId, segregateTests: false,
      skipReview: true, skipPr: true, minScore: 0
    }));
    assert.equal(run.result, 0, `command-mode clean base no-change completes after primary advances: ${run.output}`);
    assert.notEqual(gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout, headBefore,
      'primary HEAD advanced beyond the worktree recorded base during the command');
    const wtAbs = path.join(fixture.root, '.sdw', 'worktrees', runId, 'task-1');
    assert.equal(fs.existsSync(wtAbs), false, 'the clean base command worktree is removed');
    assert.equal(branchExists(fixture.root, `task/${runId}/task-1`), false, 'the matching base task branch is deleted');
    const after = stateManager.loadRunState(fixture.root, runId);
    assert.equal(after.steps[4].tasks['task-1'].status, 'completed', 'the command-mode task completes');
    assert.equal(after.steps[4].tasks['task-1'].noChange, true, 'the command-mode task is recorded as no-change');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

// ------------------------------------------------- AC13: resume safety ---

test('AC13 resume reuses a recorded active worktree, preserves in-progress worktree edits, and re-emits its worktree envelope', () => {
  const fx = dispatchTask3Fx('ac13-resume-reuse', { useWorktrees: true });
  try {
    const { root } = fx.fixture;
    const primaryHeadBefore = gitResult(root, ['rev-parse', 'HEAD']).stdout;
    const branchRefBefore = gitRef(root, `refs/heads/${fx.branch}`);
    fs.appendFileSync(path.join(fx.wtAbs, 'src/app.cjs'), '// in-progress worktree edit\n', 'utf8');
    const stateBefore = stateManager.loadRunState(root, fx.runId);

    const resume = withCapturedConsole(() => sdwRun.cmdResume({
      root, runId: fx.runId, json: true
    }));
    assert.equal(resume.result, 4, `resume re-emits the in-flight task envelope: ${resume.output}`);
    const envelope = extractFirstJsonObject(resume.output);
    assert.equal(envelope.taskId, fx.taskId, 'resume re-emits the active task envelope');
    assert.equal(normalizePath(envelope.worktree), fx.wtRel, 'resume envelope keeps the recorded worktree path');
    assert.equal(envelope.worktreeBranch, fx.branch, 'resume envelope keeps the recorded worktree branch');
    assert.ok(
      normalizePath(envelope.workingDir) === fx.wtRel
      || normalizePath(path.resolve(root, envelope.workingDir)) === normalizePath(fx.wtAbs),
      `resume envelope workingDir is the recorded worktree (got ${JSON.stringify(envelope.workingDir)})`
    );
    const resumePolicy = findWorktreePolicy(envelope);
    assert.ok(resumePolicy, 'resume envelope surfaces the worktree policy');
    assert.equal(resumePolicy.effective, true, 'resume envelope policy is effective');
    assert.equal(fs.existsSync(fx.wtAbs), true, 'resume reuses the existing worktree instead of deleting it');
    assert.equal(fs.existsSync(path.join(fx.wtAbs, '.sdw', 'state')), false,
      'resume writes no prompt, evidence, or run-state artifacts inside the worktree');
    assert.equal((fs.readFileSync(path.join(fx.wtAbs, 'src/app.cjs'), 'utf8').match(/in-progress worktree edit/g) || []).length, 1,
      'resume preserves the in-progress edit without rewriting it');
    assert.equal(gitResult(root, ['rev-parse', 'HEAD']).stdout, primaryHeadBefore, 'resume does not advance the primary HEAD');
    assert.equal(gitRef(root, `refs/heads/${fx.branch}`), branchRefBefore, 'resume does not rewrite the task branch');
    assert.deepEqual(listWorktreeEntries(root, fx.runId), [fx.taskId], 'resume creates no second worktree for the task');
    const stateAfter = stateManager.loadRunState(root, fx.runId);
    const leases = (Array.isArray(stateAfter.worktrees) ? stateAfter.worktrees : [])
      .filter((entry) => entry && entry.taskId === fx.taskId);
    assert.equal(leases.length, 1, 'resume keeps exactly one lease record for the active task');
    assert.equal(leases[0].status, 'active', 'the reused lease stays active');
    assert.equal(normalizePath(leases[0].path), fx.wtRel, 'the reused lease keeps its exact path');
    assert.equal(leases[0].branch, fx.branch, 'the reused lease keeps its exact branch');
    assert.deepEqual(
      (stateAfter.worktrees || []).map((w) => w.taskId),
      (stateBefore.worktrees || []).map((w) => w.taskId),
      'resume does not add or rewrite worktree leases'
    );
  } finally {
    fs.rmSync(fx.fixture.root, { recursive: true, force: true });
  }
});

test('AC13 resume fails closed for a missing recorded worktree with its path and recovery guidance without recreating or deleting it', () => {
  const fx = dispatchTask3Fx('ac13-resume-missing', { useWorktrees: true });
  try {
    const { root } = fx.fixture;
    const primaryHead = gitResult(root, ['rev-parse', 'HEAD']).stdout;
    const branchRef = gitRef(root, `refs/heads/${fx.branch}`);
    fs.rmSync(fx.wtAbs, { recursive: true, force: true });

    for (const attempt of [1, 2]) {
      const resume = withCapturedConsole(() => sdwRun.cmdResume({ root, runId: fx.runId }));
      assert.equal(resume.result, 1, `resume attempt ${attempt} fails closed for the missing worktree: ${resume.output}`);
      assert.ok(resume.output.includes(fx.wtRel), `resume attempt ${attempt} names the recorded worktree path: ${resume.output}`);
      assert.match(resume.output, /missing|not found|does not exist|absent|unavailable|invalid/i,
        `resume attempt ${attempt} says the recorded worktree is missing: ${resume.output}`);
      assert.match(resume.output, recoverGuidancePattern(),
        `resume attempt ${attempt} gives recovery guidance: ${resume.output}`);
      assert.equal(fs.existsSync(fx.wtAbs), false, `resume attempt ${attempt} does not recreate the missing worktree`);
      assert.deepEqual(listWorktreeEntries(root, fx.runId), [], `resume attempt ${attempt} creates no worktree directory`);
      assert.equal(branchExists(root, fx.branch), true, `resume attempt ${attempt} preserves the task branch`);
      assert.equal(gitRef(root, `refs/heads/${fx.branch}`), branchRef, `resume attempt ${attempt} leaves the task branch unchanged`);
      assert.equal(gitResult(root, ['rev-parse', 'HEAD']).stdout, primaryHead, `resume attempt ${attempt} leaves primary HEAD untouched`);
    }
    const after = stateManager.loadRunState(root, fx.runId);
    assert.equal(after.steps[4].tasks[fx.taskId].status, 'dispatched', 'the active task remains dispatched for operator recovery');
    assert.equal(after.steps[4].dispatch.activeTaskIds.includes(fx.taskId), true, 'the active task set is not mutated');
    const lease = leaseFor(after, fx.taskId);
    assert.ok(lease, 'the missing worktree lease record is preserved for operator recovery');
    assert.equal(normalizePath(lease.path), fx.wtRel, 'the preserved lease keeps the recorded path');
    assert.equal(lease.branch, fx.branch, 'the preserved lease keeps the recorded branch');
  } finally {
    fs.rmSync(fx.fixture.root, { recursive: true, force: true });
  }
});

test('AC13 resume fails closed for a corrupt recorded worktree with recovery guidance without recreating or deleting it', () => {
  const fx = dispatchTask3Fx('ac13-resume-corrupt', { useWorktrees: true });
  try {
    const { root } = fx.fixture;
    const branchRef = gitRef(root, `refs/heads/${fx.branch}`);
    const wtGitFile = path.join(fx.wtAbs, '.git');
    const corruptContent = 'gitdir: /nonexistent-sdw-worktree-admin\n';
    fs.writeFileSync(wtGitFile, corruptContent, 'utf8');
    fs.writeFileSync(path.join(fx.wtAbs, 'corrupt-marker.txt'), 'operator marker content\n', 'utf8');

    for (const attempt of [1, 2]) {
      const resume = withCapturedConsole(() => sdwRun.cmdResume({ root, runId: fx.runId }));
      assert.equal(resume.result, 1, `resume attempt ${attempt} fails closed for the corrupt worktree: ${resume.output}`);
      assert.ok(resume.output.includes(fx.wtRel), `resume attempt ${attempt} names the recorded worktree path: ${resume.output}`);
      assert.match(resume.output, /corrupt|invalid|unreadable|not a (valid |git )?worktree|not a git repository|broken|unusable/i,
        `resume attempt ${attempt} identifies the corrupt worktree: ${resume.output}`);
      assert.match(resume.output, recoverGuidancePattern(),
        `resume attempt ${attempt} gives recovery guidance: ${resume.output}`);
      assert.equal(fs.existsSync(fx.wtAbs), true, `resume attempt ${attempt} does not delete the corrupt worktree directory`);
      assert.equal(fs.readFileSync(wtGitFile, 'utf8'), corruptContent,
        `resume attempt ${attempt} leaves the corrupt .git pointer untouched`);
      assert.equal(fs.readFileSync(path.join(fx.wtAbs, 'corrupt-marker.txt'), 'utf8'), 'operator marker content\n',
        `resume attempt ${attempt} preserves operator files in the corrupt worktree`);
      assert.equal(branchExists(root, fx.branch), true, `resume attempt ${attempt} preserves the task branch`);
      assert.equal(gitRef(root, `refs/heads/${fx.branch}`), branchRef, `resume attempt ${attempt} leaves the task branch unchanged`);
      assert.deepEqual(listWorktreeEntries(root, fx.runId), [fx.taskId],
        `resume attempt ${attempt} does not recreate or duplicate the worktree`);
    }
    const afterLeave = stateManager.loadRunState(root, fx.runId);
    const corruptLease = leaseFor(afterLeave, fx.taskId);
    assert.ok(corruptLease, 'the corrupt worktree lease record is preserved');
    assert.equal(normalizePath(corruptLease.path), fx.wtRel, 'the corrupt lease keeps its recorded path');
    assert.equal(corruptLease.branch, fx.branch, 'the corrupt lease keeps its recorded branch');
  } finally {
    fs.rmSync(fx.fixture.root, { recursive: true, force: true });
  }
});

test('AC13 resume fails closed for a mismatched recorded worktree branch with recovery guidance without recreating or deleting it', () => {
  const fx = dispatchTask3Fx('ac13-resume-mismatch', { useWorktrees: true });
  try {
    const { root } = fx.fixture;
    const recordedBranchRef = gitRef(root, `refs/heads/${fx.branch}`);
    const switchProc = spawnSync('git', ['checkout', '-b', 'operator-other-branch'], { cwd: fx.wtAbs, encoding: 'utf8' });
    assert.equal(switchProc.status, 0, `fixture switches the worktree branch: ${switchProc.stderr}`);
    fs.appendFileSync(path.join(fx.wtAbs, 'src/app.cjs'), '// preserved mismatch edit\n', 'utf8');

    for (const attempt of [1, 2]) {
      const resume = withCapturedConsole(() => sdwRun.cmdResume({ root, runId: fx.runId }));
      assert.equal(resume.result, 1, `resume attempt ${attempt} fails closed for the mismatched worktree: ${resume.output}`);
      assert.ok(resume.output.includes(fx.wtRel), `resume attempt ${attempt} names the recorded worktree path: ${resume.output}`);
      assert.ok(resume.output.includes(fx.branch), `resume attempt ${attempt} names the recorded branch: ${resume.output}`);
      assert.match(resume.output, /mismatch|does not match|expected branch|wrong branch|different branch/i,
        `resume attempt ${attempt} identifies the branch mismatch: ${resume.output}`);
      assert.match(resume.output, recoverGuidancePattern(),
        `resume attempt ${attempt} gives recovery guidance: ${resume.output}`);
      assert.equal(fs.existsSync(fx.wtAbs), true, `resume attempt ${attempt} does not delete the mismatched worktree`);
      const currentBranch = gitResult(fx.wtAbs, ['rev-parse', '--abbrev-ref', 'HEAD']).stdout;
      assert.equal(currentBranch, 'operator-other-branch', `resume attempt ${attempt} leaves the worktree on its observed branch`);
      assert.match(fs.readFileSync(path.join(fx.wtAbs, 'src/app.cjs'), 'utf8'), /\/\/ preserved mismatch edit/,
        `resume attempt ${attempt} preserves worktree edits`);
      assert.equal(branchExists(root, fx.branch), true, `resume attempt ${attempt} preserves the recorded task branch`);
      assert.equal(gitRef(root, `refs/heads/${fx.branch}`), recordedBranchRef,
        `resume attempt ${attempt} leaves the recorded task branch ref unchanged`);
      assert.deepEqual(listWorktreeEntries(root, fx.runId), [fx.taskId],
        `resume attempt ${attempt} does not recreate or duplicate the worktree`);
    }
    const afterMismatch = stateManager.loadRunState(root, fx.runId);
    const mismatchLease = leaseFor(afterMismatch, fx.taskId);
    assert.ok(mismatchLease, 'the mismatched worktree lease record is preserved');
    assert.equal(normalizePath(mismatchLease.path), fx.wtRel, 'the mismatched lease keeps its recorded path');
    assert.equal(mismatchLease.branch, fx.branch, 'the mismatched lease keeps its recorded branch');
  } finally {
    fs.rmSync(fx.fixture.root, { recursive: true, force: true });
  }
});

test('AC13 dispatch fails closed for a recorded active lease whose worktree is missing instead of recreating it', () => {
  const slug = 'ac13-dispatch-missing';
  const fixture = setupTask3Repo({ slug, acCount: 1, files: ['src/app.cjs'], config: { useWorktrees: true } });
  try {
    const config = sdwRun.loadProjectConfig(fixture.root, {});
    const runId = `run-${slug}`;
    const prepared = prepareTask3Step4State(fixture, config, runId);
    const taskId = prepared.plan.tasks[0].id;
    const wtRel = normalizePath(`.sdw/worktrees/${runId}/${taskId}`);
    const branch = `task/${runId}/${taskId}`;
    prepared.state.worktrees = [{
      taskId,
      path: wtRel,
      worktreeRel: wtRel,
      branch,
      baseCommit: prepared.baseCommit,
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }];
    // The recorded active lease exists but its worktree directory and branch
    // are both missing, so a fresh create would silently recreate the lease.
    assert.equal(fs.existsSync(path.join(fixture.root, wtRel)), false, 'precondition: worktree path is missing');
    assert.equal(branchExists(fixture.root, branch), false, 'precondition: task branch is missing');

    const dispatched = withCapturedConsole(() => sdwRun.dispatchNextTask({
      targetRoot: fixture.root,
      state: prepared.state,
      dagPlan: { tasks: prepared.plan.tasks, execMode: prepared.plan.execMode },
      specAcs: dagPlanner.parseAcceptanceCriteria(fixture.specContent),
      specSlug: fixture.slug,
      specPath: fixture.specRel,
      options: {},
      config
    }));
    assert.equal(dispatched.result.ok, false, `missing active worktree lease fails closed: ${dispatched.result.reason || ''}`);
    assert.ok(String(dispatched.result.reason || '').includes(wtRel), `failure names the recorded worktree path: ${dispatched.result.reason}`);
    assert.match(String(dispatched.result.reason || ''), /missing|not found|does not exist|absent/i,
      `failure identifies the missing worktree: ${dispatched.result.reason}`);
    assert.match(String(dispatched.result.reason || ''), recoverGuidancePattern(),
      `failure gives recovery guidance: ${dispatched.result.reason}`);
    assert.equal(fs.existsSync(path.join(fixture.root, wtRel)), false, 'dispatch does not recreate the missing worktree');
    assert.equal(branchExists(fixture.root, branch), false, 'dispatch does not recreate the missing task branch');
    assert.equal((dispatched.result.state.steps[4].dispatch.activeTaskId) || null, null,
      'fail-closed dispatch records no active task id');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

// ------------------------------------------------- AC14: visibility ------

test('AC14 status text and JSON surface the worktree policy and exact skip reasons for disabled worktrees', () => {
  const cases = [
    {
      label: 'config-disabled',
      slug: 'ac14-status-disabled',
      config: { useWorktrees: false },
      runOptions: {},
      expectedSkip: 'config-disabled'
    },
    {
      label: 'no-worktrees',
      slug: 'ac14-status-nowt',
      config: { useWorktrees: true },
      runOptions: { noWorktrees: true },
      expectedSkip: 'no-worktrees'
    }
  ];
  for (const entry of cases) {
    const fixture = setupTask3Repo({ slug: entry.slug, config: entry.config });
    try {
      const runId = `run-${entry.slug}`;
      const run = withCapturedConsole(() => sdwRun.cmdRun({
        root: fixture.root, specPath: fixture.specRel, runId, segregateTests: false,
        skipReview: true, skipPr: true, ...entry.runOptions
      }));
      assert.equal(run.result, 4, `${entry.label}: run pauses at Step 4 dispatch: ${run.output}`);
      const state = stateManager.loadRunState(fixture.root, runId);
      const policy = findWorktreePolicy(state);
      assert.ok(policy, `${entry.label}: state records the worktree policy`);
      assert.equal(policy.effective, false, `${entry.label}: policy is disabled`);
      assert.equal(policy.skipReason, entry.expectedSkip, `${entry.label}: exact skip reason is recorded`);

      const statusText = withCapturedConsole(() => sdwRun.cmdStatus({ root: fixture.root, runId }));
      assert.equal(statusText.result, 0, `${entry.label}: status succeeds: ${statusText.output}`);
      assert.match(statusText.output, /worktree/i,
        `${entry.label}: status text surfaces the worktree policy: ${statusText.output}`);
      assert.ok(statusText.output.toLowerCase().includes(entry.expectedSkip.toLowerCase()),
        `${entry.label}: status text surfaces worktree skip reason ${entry.expectedSkip}: ${statusText.output}`);

      const statusJson = withCapturedConsole(() => sdwRun.cmdStatus({ root: fixture.root, runId, json: true }));
      assert.equal(statusJson.result, 0, `${entry.label}: status --json succeeds`);
      const parsed = JSON.parse(statusJson.output.trim());
      const reportedPolicy = findWorktreePolicy(parsed);
      assert.ok(reportedPolicy, `${entry.label}: status --json exposes a worktree policy`);
      assert.equal(reportedPolicy.effective, false, `${entry.label}: status --json policy is disabled`);
      const markers = policyMarkers(reportedPolicy);
      assert.ok(markers.some((marker) => marker.toLowerCase() === entry.expectedSkip.toLowerCase()),
        `${entry.label}: status --json names the exact skip reason ${entry.expectedSkip}: ${JSON.stringify(markers)}`);
    } finally {
      fs.rmSync(fixture.root, { recursive: true, force: true });
    }
  }
});

test('AC14 status surfaces active, conflicted, and orphaned worktrees with path, branch, and detail in text and JSON', () => {
  const fx = dispatchTask3Fx('ac14-status-report', { useWorktrees: true });
  try {
    const { root } = fx.fixture;
    const conflictWt = implementationRunner.createTaskWorktree(root, fx.runId, 'task-conflict');
    const orphanWt = implementationRunner.createTaskWorktree(root, fx.runId, 'task-orphan');
    const state = stateManager.loadRunState(root, fx.runId);
    const now = new Date().toISOString();
    state.worktrees = Array.isArray(state.worktrees) ? state.worktrees : [];
    state.worktrees.push({
      taskId: 'task-conflict',
      path: conflictWt.worktreeRel,
      worktreeRel: conflictWt.worktreeRel,
      branch: conflictWt.branch,
      baseCommit: conflictWt.baseCommit,
      status: 'conflict',
      conflict: {
        taskId: 'task-conflict',
        reason: 'Cherry-pick conflict in src/conflict.cjs',
        files: ['src/conflict.cjs'],
        detectedAt: now
      },
      createdAt: now,
      updatedAt: now
    });
    state.worktrees.push({
      taskId: 'task-orphan',
      path: orphanWt.worktreeRel,
      worktreeRel: orphanWt.worktreeRel,
      branch: orphanWt.branch,
      baseCommit: orphanWt.baseCommit,
      status: 'orphaned',
      orphaned: true,
      cleanup: {
        worktreeRemoved: false,
        branchesDeleted: [],
        branchesRemaining: [orphanWt.branch],
        pruneRequired: true,
        reason: 'git worktree remove refused dirty worktree'
      },
      createdAt: now,
      updatedAt: now
    });
    stateManager.saveRunState(root, state);

    const statusText = withCapturedConsole(() => sdwRun.cmdStatus({ root, runId: fx.runId }));
    assert.equal(statusText.result, 0, `status succeeds: ${statusText.output}`);
    const text = statusText.output;
    assert.ok(outputMentionsWorktreePolicy(text, 'effective'), `status text surfaces the effective worktree policy: ${text}`);
    assert.ok(text.includes(fx.wtRel), `status text lists the active worktree path: ${text}`);
    assert.match(text, /\bactive\b/i, `status text reports the active worktree state: ${text}`);
    assert.ok(text.includes(fx.branch), `status text names the active worktree branch: ${text}`);
    assert.ok(text.includes(conflictWt.worktreeRel), `status text lists the conflicted worktree: ${text}`);
    assert.match(text, /conflict/i, `status text reports the conflict state: ${text}`);
    assert.ok(text.includes(conflictWt.branch), `status text names the conflicted worktree branch: ${text}`);
    assert.match(text, /src\/conflict\.cjs|Cherry-pick conflict/, `status text surfaces conflict detail: ${text}`);
    assert.ok(text.includes(orphanWt.worktreeRel), `status text lists the orphaned worktree: ${text}`);
    assert.match(text, /orphan/i, `status text reports the orphaned state: ${text}`);
    assert.ok(text.includes(orphanWt.branch), `status text names the orphaned worktree branch: ${text}`);
    assert.match(text, /dirty worktree|pruneRequired|prune required|prune/i, `status text surfaces orphan cleanup detail: ${text}`);

    const statusJson = withCapturedConsole(() => sdwRun.cmdStatus({ root, runId: fx.runId, json: true }));
    assert.equal(statusJson.result, 0, 'status --json succeeds');
    const parsed = JSON.parse(statusJson.output.trim());
    const parsedText = JSON.stringify(parsed);
    assert.match(parsedText, /task-conflict/, 'status --json includes the conflicted task');
    assert.match(parsedText, /task-orphan/, 'status --json includes the orphaned task');
    assert.match(parsedText, /Cherry-pick conflict in src\/conflict\.cjs/, 'status --json includes conflict detail');
    assert.match(parsedText, /git worktree remove refused dirty worktree/, 'status --json includes orphan cleanup detail');
    const activeLease = (Array.isArray(parsed.worktrees) ? parsed.worktrees : []).find((w) => w.taskId === fx.taskId);
    assert.ok(activeLease, 'status --json includes the active lease');
    assert.equal(activeLease.status, 'active', 'status --json reports the active lease status');
  } finally {
    fs.rmSync(fx.fixture.root, { recursive: true, force: true });
  }
});

test('AC14 dag preview text and JSON surface the worktree policy and exact skip reasons', () => {
  const cases = [
    { label: 'effective', slug: 'ac14-preview-effective', config: { useWorktrees: true }, options: {}, effective: true, skipReason: null },
    { label: 'config-disabled', slug: 'ac14-preview-disabled', config: { useWorktrees: false }, options: {}, effective: false, skipReason: 'config-disabled' },
    { label: 'no-worktrees', slug: 'ac14-preview-nowt', config: { useWorktrees: true }, options: { noWorktrees: true }, effective: false, skipReason: 'no-worktrees' }
  ];
  for (const entry of cases) {
    const fixture = setupTask3Repo({ slug: entry.slug, acCount: 1, files: ['src/app.cjs'], config: entry.config });
    try {
      const jsonRun = withCapturedConsole(() => sdwRun.cmdDagPreview({
        root: fixture.root, specPath: fixture.specRel, json: true, ...entry.options
      }));
      assert.equal(jsonRun.result, 0, `${entry.label}: preview --json succeeds: ${jsonRun.output}`);
      const parsed = JSON.parse(jsonRun.output.trim());
      const policy = findWorktreePolicy(parsed);
      assert.ok(policy, `${entry.label}: preview --json includes a worktree policy`);
      assert.equal(policy.effective, entry.effective, `${entry.label}: preview policy effective value`);
      if (entry.effective) {
        assert.ok(typeof policy.source === 'string' && policy.source.length > 0, `${entry.label}: preview policy names its source`);
        assert.ok(!policy.skipReason, `${entry.label}: preview effective policy has no skipReason`);
      } else {
        assert.equal(policy.skipReason, entry.skipReason, `${entry.label}: preview policy reports exact skip reason`);
      }

      const textRun = withCapturedConsole(() => sdwRun.cmdDagPreview({
        root: fixture.root, specPath: fixture.specRel, ...entry.options
      }));
      assert.equal(textRun.result, 0, `${entry.label}: preview text succeeds: ${textRun.output}`);
      if (entry.effective) {
        assert.equal(outputMentionsWorktreePolicy(textRun.output, 'effective'), true,
          `${entry.label}: preview text surfaces the effective worktree policy: ${textRun.output}`);
      } else {
        assert.match(textRun.output, /worktree/i,
          `${entry.label}: preview text surfaces the worktree policy: ${textRun.output}`);
        assert.ok(textRun.output.toLowerCase().includes(entry.skipReason.toLowerCase()),
          `${entry.label}: preview text surfaces ${entry.skipReason}: ${textRun.output}`);
      }
    } finally {
      fs.rmSync(fixture.root, { recursive: true, force: true });
    }
  }
});

test('AC14 dry-run text and JSON surface the worktree policy and preview-only skip reason', () => {
  const slug = 'ac14-dryrun';
  const fixture = setupTask3Repo({
    slug,
    files: ['src/app.cjs'],
    config: { useWorktrees: true },
    specContent: canonicalSpec({
      id: '226',
      slug,
      title: 'Dry-run visibility fixture',
      source: 'local',
      acs: ['The system shall preview the worktree policy without creating directories.']
    })
  });
  try {
    const jsonRun = withCapturedConsole(() => sdwRun.cmdRun({ root: fixture.root, specPath: fixture.specRel, dryRun: true, json: true }));
    assert.equal(jsonRun.result, 0, `dry-run --json succeeds: ${jsonRun.output}`);
    const parsed = JSON.parse(jsonRun.output.trim());
    const policy = findWorktreePolicy(parsed);
    assert.ok(policy, 'dry-run --json includes the worktree policy');
    assert.equal(policy.effective, false, 'dry-run preview keeps worktrees disabled');
    assert.equal(policy.skipReason, 'dry-run', 'dry-run reports exact skip reason dry-run');
    const textRun = withCapturedConsole(() => sdwRun.cmdRun({ root: fixture.root, specPath: fixture.specRel, dryRun: true }));
    assert.equal(textRun.result, 0, `dry-run text succeeds: ${textRun.output}`);
    assert.equal(outputReportsWorktreeReason(textRun.output, 'dry-run'), true,
      `dry-run text reports the worktree skip reason: ${textRun.output}`);
    assert.equal(fs.existsSync(path.join(fixture.root, '.sdw', 'worktrees')), false, 'dry-run creates no worktree directory');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('AC14 Step 3 output and artifact surface the worktree policy and skip reason', () => {
  const cases = [
    { label: 'effective', slug: 'ac14-step3-effective', config: { useWorktrees: true }, effective: true, skipReason: null },
    { label: 'config-disabled', slug: 'ac14-step3-disabled', config: { useWorktrees: false }, effective: false, skipReason: 'config-disabled' }
  ];
  for (const entry of cases) {
    const fixture = setupTask3Repo({ slug: entry.slug, acCount: 1, files: ['src/app.cjs'], config: entry.config });
    try {
      const runId = `run-${entry.slug}`;
      const run = withCapturedConsole(() => sdwRun.cmdRun({
        root: fixture.root, specPath: fixture.specRel, runId, segregateTests: false,
        skipReview: true, skipPr: true
      }));
      assert.equal(run.result, 4, `${entry.label}: run pauses at Step 4 dispatch: ${run.output}`);
      const state = stateManager.loadRunState(fixture.root, runId);
      const step3Output = state.steps[3] && state.steps[3].output;
      const step3Policy = findWorktreePolicy(step3Output);
      assert.ok(step3Policy, `${entry.label}: Step 3 output records the worktree policy`);
      assert.equal(step3Policy.effective, entry.effective, `${entry.label}: Step 3 policy effective value`);
      if (entry.effective) {
        assert.ok(typeof step3Policy.source === 'string' && step3Policy.source.length > 0,
          `${entry.label}: Step 3 policy names its source`);
      } else {
        assert.equal(step3Policy.skipReason, entry.skipReason, `${entry.label}: Step 3 policy names the exact skip reason`);
      }
      const artifactRel = state.steps[3] && state.steps[3].artifact;
      assert.ok(artifactRel, `${entry.label}: Step 3 records its artifact path`);
      const artifactAbs = path.resolve(fixture.root, artifactRel);
      assert.equal(fs.existsSync(artifactAbs), true, `${entry.label}: Step 3 artifact exists at ${artifactRel}`);
      const artifactText = fs.readFileSync(artifactAbs, 'utf8');
      assert.match(artifactText, /worktree/i, `${entry.label}: Step 3 artifact documents the worktree policy`);
      if (entry.effective) {
        assert.equal(outputMentionsWorktreePolicy(artifactText, 'effective'), true,
          `${entry.label}: Step 3 artifact reports the effective policy: ${artifactText}`);
      } else {
        assert.match(artifactText, /worktree/i,
          `${entry.label}: Step 3 artifact surfaces the worktree policy: ${artifactText}`);
        assert.ok(artifactText.toLowerCase().includes(entry.skipReason.toLowerCase()),
          `${entry.label}: Step 3 artifact reports exact skip reason ${entry.skipReason}: ${artifactText}`);
      }
    } finally {
      fs.rmSync(fixture.root, { recursive: true, force: true });
    }
  }
});

test('AC14 task dispatch envelopes surface the worktree policy and exact disabled skip reasons', () => {
  const cases = [
    { label: 'effective', slug: 'ac14-env-effective', config: { useWorktrees: true }, options: {}, effective: true, skipReason: null },
    { label: 'config-disabled', slug: 'ac14-env-disabled', config: { useWorktrees: false }, options: {}, effective: false, skipReason: 'config-disabled' },
    { label: 'no-worktrees', slug: 'ac14-env-nowt', config: { useWorktrees: true }, options: { noWorktrees: true }, effective: false, skipReason: 'no-worktrees' }
  ];
  for (const entry of cases) {
    const fixture = setupTask3Repo({ slug: entry.slug, acCount: 1, files: ['src/app.cjs'], config: entry.config });
    try {
      const config = sdwRun.loadProjectConfig(fixture.root, {});
      const prepared = prepareTask3Step4State(fixture, config, `run-${entry.slug}`);
      const dispatched = withCapturedConsole(() => sdwRun.dispatchNextTask({
        targetRoot: fixture.root,
        state: prepared.state,
        dagPlan: { tasks: prepared.plan.tasks, execMode: prepared.plan.execMode },
        specAcs: dagPlanner.parseAcceptanceCriteria(fixture.specContent),
        specSlug: fixture.slug,
        specPath: fixture.specRel,
        options: entry.options,
        config
      }));
      assert.equal(dispatched.result.ok, true, `${entry.label}: dispatch succeeds: ${dispatched.result.reason || ''}`);
      const envelope = dispatched.result.envelope
        || (Array.isArray(dispatched.result.envelopes) ? dispatched.result.envelopes[0] : null);
      assert.ok(envelope, `${entry.label}: dispatch returns the task envelope`);
      const policy = findWorktreePolicy(envelope);
      assert.ok(policy, `${entry.label}: envelope includes the worktree policy: ${JSON.stringify(envelope)}`);
      assert.equal(policy.effective, entry.effective, `${entry.label}: envelope policy effective value`);
      if (entry.effective) {
        assert.ok(typeof policy.source === 'string' && policy.source.length > 0, `${entry.label}: envelope policy names its source`);
        assert.ok(!policy.skipReason, `${entry.label}: effective envelope policy carries no skipReason`);
        assert.equal(normalizePath(envelope.worktree), normalizePath(`.sdw/worktrees/run-${entry.slug}/${prepared.plan.tasks[0].id}`),
          `${entry.label}: effective envelope names the active worktree`);
      } else {
        assert.equal(policy.skipReason, entry.skipReason, `${entry.label}: envelope policy names exact skip reason`);
        assert.ok(envelope.worktree == null, `${entry.label}: disabled envelope binds no worktree`);
      }
    } finally {
      fs.rmSync(fixture.root, { recursive: true, force: true });
    }
  }
});

test('AC14 status never reports an executing task effective when its recorded worktree is missing', () => {
  const fx = dispatchTask3Fx('ac14-status-missing', { useWorktrees: true });
  try {
    const { root } = fx.fixture;
    fs.rmSync(fx.wtAbs, { recursive: true, force: true });
    const statusText = withCapturedConsole(() => sdwRun.cmdStatus({ root, runId: fx.runId }));
    assert.equal(statusText.result, 0, `status succeeds: ${statusText.output}`);
    const text = statusText.output;
    assert.equal(text.split(/\r?\n/).some((line) => line.includes(fx.taskId) && /\(active\)/i.test(line)), false,
      `status must not report the missing worktree as active: ${text}`);
    assert.match(text, /missing|not found|does not exist|unavailable|orphan|invalid|broken|stale/i,
      `status identifies the missing executing worktree: ${text}`);
    assert.ok(text.includes(fx.wtRel), 'status names the missing worktree path');

    const statusJson = withCapturedConsole(() => sdwRun.cmdStatus({ root, runId: fx.runId, json: true }));
    assert.equal(statusJson.result, 0, 'status --json succeeds');
    const parsed = JSON.parse(statusJson.output.trim());
    assert.match(JSON.stringify(parsed), /missing|not found|does not exist|unavailable|orphan|invalid|broken|stale/i,
      'status --json identifies the missing executing worktree');
  } finally {
    fs.rmSync(fx.fixture.root, { recursive: true, force: true });
  }
});

test('AC14 legacy state without worktree leases stays readable in status and never claims an executing task is worktree-effective', () => {
  const fixture = setupTask3Repo({ slug: 'ac14-legacy', acCount: 1, files: ['src/app.cjs'], config: { useWorktrees: true } });
  try {
    const runId = 'run-ac14-legacy';
    const baseCommit = gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout;
    const state = stateManager.createRunState({
      root: fixture.root, specPath: fixture.specRel, slug: fixture.slug, runId, overwrite: true, baseCommit
    });
    const dagTasks = [{
      id: 'task-legacy',
      title: 'Legacy task',
      role: 'implementation',
      coveredAcs: ['AC1'],
      dependencies: [],
      targetFiles: ['src/app.cjs'],
      status: 'pending'
    }];
    state.specPath = fixture.specRel;
    state.status = 'paused';
    state.currentStep = 4;
    state.dagTasks = dagTasks;
    state.useWorktrees = true;
    state.worktreeDecision = { effective: true, source: 'parallel-dag' };
    state.worktreeSkipReason = null;
    delete state.worktreePolicy;
    state.worktrees = [];
    state.steps[3].status = 'completed';
    state.steps[3].output = { tasks: dagTasks, execMode: 'sequential' };
    state.steps[4].status = 'awaiting_implementation';
    state.steps[4].dispatch = {
      activeTaskId: 'task-legacy',
      activeTaskIds: ['task-legacy'],
      sequence: 1,
      dispatchedAt: new Date().toISOString(),
      abandonments: []
    };
    state.steps[4].tasks['task-legacy'] = {
      id: 'task-legacy',
      role: 'implementation',
      title: 'Legacy task',
      status: 'dispatched',
      workingDir: '.',
      coveredAcs: ['AC1'],
      dependencies: [],
      sequence: 1
    };
    stateManager.saveRunState(fixture.root, state);

    const statusText = withCapturedConsole(() => sdwRun.cmdStatus({ root: fixture.root, runId }));
    assert.equal(statusText.result, 0, `legacy state status succeeds: ${statusText.output}`);
    assert.match(statusText.output, /worktree/i, `legacy status reports worktree visibility: ${statusText.output}`);
    assert.match(statusText.output, /missing|not created|no worktree|no lease|none|inactive|unavailable|skipped/i,
      `legacy status reports the absent worktree instead of claiming it effective: ${statusText.output}`);
    assert.equal(statusText.output.split(/\r?\n/).some((line) =>
      line.includes('task-legacy') && /\beffective\b|\(active\)/i.test(line)), false,
    `legacy status never reports the executing task as an active/effective worktree: ${statusText.output}`);

    const statusJson = withCapturedConsole(() => sdwRun.cmdStatus({ root: fixture.root, runId, json: true }));
    assert.equal(statusJson.result, 0, 'legacy state status --json succeeds');
    const parsed = JSON.parse(statusJson.output.trim());
    const taskScopedEffectiveClaims = walkObjects(parsed).filter((object) => {
      if (!object || typeof object !== 'object' || Array.isArray(object)) return false;
      const referencesTask = object.taskId === 'task-legacy' || object.id === 'task-legacy';
      return referencesTask && (object.worktreeEffective === true || object.effective === true);
    });
    assert.deepEqual(taskScopedEffectiveClaims, [],
      'legacy status --json never reports the executing task as worktree-effective');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

// ------------------------------------------------- AC15: zero loss ------

test('AC15 unowned primary changes, untracked files, and unrelated branches survive worktree dispatch and clean integration', () => {
  const fx = dispatchTask3Fx('ac15-zero-loss', { useWorktrees: true });
  try {
    const { root } = fx.fixture;
    fs.writeFileSync(path.join(root, 'operator-note.txt'), 'baseline operator note\n', 'utf8');
    execSync('git add operator-note.txt', { cwd: root, stdio: 'ignore' });
    execSync('git commit -qm "operator baseline note"', { cwd: root, stdio: 'ignore' });
    execSync('git branch operator-keep', { cwd: root, stdio: 'ignore' });
    const operatorBranchRef = gitRef(root, 'refs/heads/operator-keep');
    fs.writeFileSync(path.join(root, 'operator-note.txt'), 'uncommitted operator edit\n', 'utf8');
    fs.writeFileSync(path.join(root, 'operator-untracked.txt'), 'untracked operator content\n', 'utf8');

    fs.appendFileSync(path.join(fx.wtAbs, 'src/app.cjs'), '// ac15 worktree task edit\n', 'utf8');
    const evidencePath = writeEvidenceForTask(root, fx.state, fx.taskId, ['src/app.cjs']);
    const finish = withCapturedConsole(() => sdwRun.cmdTaskFinish({
      root, runId: fx.runId, taskId: fx.taskId, evidencePath
    }));
    assert.equal(finish.result, 0, `task finish integrates cleanly: ${finish.output}`);

    assert.equal(fs.readFileSync(path.join(root, 'operator-note.txt'), 'utf8'), 'uncommitted operator edit\n',
      'unowned tracked working-tree edit survives byte-identically');
    assert.equal(fs.readFileSync(path.join(root, 'operator-untracked.txt'), 'utf8'), 'untracked operator content\n',
      'unowned untracked file survives byte-identically');
    assert.equal(gitRef(root, 'refs/heads/operator-keep'), operatorBranchRef,
      'unrelated branch ref is unchanged');
    const statusLines = gitResult(root, ['status', '--porcelain', '--untracked-files=all']).stdout.split('\n').filter(Boolean);
    assert.ok(statusLines.some((line) => /^\s?M operator-note\.txt$/.test(line)),
      `unowned tracked edit remains uncommitted: ${JSON.stringify(statusLines)}`);
    assert.ok(statusLines.some((line) => /^\?\? operator-untracked\.txt$/.test(line)),
      `unowned untracked file remains untracked: ${JSON.stringify(statusLines)}`);
    assert.match(fs.readFileSync(path.join(root, 'src/app.cjs'), 'utf8'), /\/\/ ac15 worktree task edit/,
      'the task worktree edit integrated into the primary tree');
  } finally {
    fs.rmSync(fx.fixture.root, { recursive: true, force: true });
  }
});

test('AC15 unowned primary changes, untracked files, and unrelated branches survive a cherry-pick conflict intact', () => {
  const fx = dispatchTask3Fx('ac15-conflict-zero-loss', { useWorktrees: true });
  try {
    const { root } = fx.fixture;
    fs.writeFileSync(path.join(root, 'operator-note.txt'), 'baseline operator note\n', 'utf8');
    execSync('git add operator-note.txt', { cwd: root, stdio: 'ignore' });
    execSync('git commit -qm "operator baseline note"', { cwd: root, stdio: 'ignore' });
    execSync('git branch operator-keep', { cwd: root, stdio: 'ignore' });
    const operatorBranchRef = gitRef(root, 'refs/heads/operator-keep');
    fs.writeFileSync(path.join(root, 'operator-note.txt'), 'uncommitted operator edit\n', 'utf8');
    fs.writeFileSync(path.join(root, 'operator-untracked.txt'), 'untracked operator content\n', 'utf8');

    // The task edits src/app.cjs in its worktree while the primary commits a
    // conflicting version of the same file, forcing a cherry-pick conflict.
    fs.writeFileSync(path.join(fx.wtAbs, 'src/app.cjs'), '// ac15 worktree conflict version\n', 'utf8');
    const evidencePath = writeEvidenceForTask(root, fx.state, fx.taskId, ['src/app.cjs']);
    fs.writeFileSync(path.join(root, 'src/app.cjs'), '// operator conflict version\n', 'utf8');
    execSync('git add src/app.cjs', { cwd: root, stdio: 'ignore' });
    execSync('git commit -qm "operator conflict change"', { cwd: root, stdio: 'ignore' });
    const conflictHead = gitResult(root, ['rev-parse', 'HEAD']).stdout;

    const conflict = withCapturedConsole(() => sdwRun.cmdTaskFinish({
      root, runId: fx.runId, taskId: fx.taskId, evidencePath
    }));
    assert.notEqual(conflict.result, 0, `cherry-pick conflict exits non-zero: ${conflict.output}`);
    assert.equal(gitResult(root, ['rev-parse', 'HEAD']).stdout, conflictHead,
      'the conflict creates no commit on the primary HEAD');

    assert.equal(fs.readFileSync(path.join(root, 'src/app.cjs'), 'utf8'), '// operator conflict version\n',
      'the primary conflicting file content is preserved');
    assert.equal(fs.readFileSync(path.join(root, 'operator-note.txt'), 'utf8'), 'uncommitted operator edit\n',
      'unowned tracked working-tree edit survives byte-identically');
    assert.equal(fs.readFileSync(path.join(root, 'operator-untracked.txt'), 'utf8'), 'untracked operator content\n',
      'unowned untracked file survives byte-identically');
    assert.equal(gitRef(root, 'refs/heads/operator-keep'), operatorBranchRef, 'unrelated branch ref is unchanged');
    assert.equal(fs.existsSync(fx.wtAbs), true, 'the conflicted worktree is preserved');
    assert.equal(branchExists(root, fx.branch), true, 'the conflicted task branch is preserved');
    assert.match(fs.readFileSync(path.join(fx.wtAbs, 'src/app.cjs'), 'utf8'), /\/\/ ac15 worktree conflict version/,
      'the conflicted worktree edit is preserved');
    const after = stateManager.loadRunState(root, fx.runId);
    assert.equal(leaseFor(after, fx.taskId).status, 'conflict', 'the conflict is recorded on the lease');
    assert.equal(after.steps[4].tasks[fx.taskId].status, 'dispatched', 'the conflicted task stays dispatched');
  } finally {
    fs.rmSync(fx.fixture.root, { recursive: true, force: true });
  }
});

// ======================================================================
// Spec 00386: task finish fails closed on missing/corrupt/mismatched
// recorded worktree (AC1-AC5). The lease guard runs before evidence
// validation, so a primary-tree edit cannot corroborate a deleted
// worktree task (probe P1).
// ======================================================================

function assert00386RejectedFinish(fx, finish, headBefore, pattern, label) {
  const root = fx.fixture.root;
  assert.equal(finish.result, 1, `${label}: task finish rejects with exit 1: ${finish.output}`);
  assert.match(finish.output, pattern, `${label}: rejection names the validation status: ${finish.output}`);
  assert.ok(finish.output.includes(fx.wtRel), `${label}: rejection names the recorded worktree path ${fx.wtRel}: ${finish.output}`);
  assert.match(finish.output, /Recover by restoring the recorded worktree/i,
    `${label}: rejection carries recovery guidance: ${finish.output}`);
  assert.equal(gitResult(root, ['rev-parse', 'HEAD']).stdout, headBefore,
    `${label}: primary HEAD is unchanged (no primary commit or cherry-pick)`);
  assert.equal(gitResult(root, ['tag', '--list', `sdw-checkpoint-${fx.runId}-${fx.taskId}`]).stdout, '',
    `${label}: no checkpoint tag is created`);
  const after = stateManager.loadRunState(root, fx.runId);
  assert.equal(after.steps[4].tasks[fx.taskId].status, 'dispatched',
    `${label}: task stays dispatched, not completed`);
  assert.ok(!after.steps[4].tasks[fx.taskId].checkpointTag,
    `${label}: task record carries no checkpoint tag`);
  const lease = leaseFor(after, fx.taskId);
  assert.ok(lease, `${label}: recorded lease is preserved`);
  assert.equal(normalizePath(lease.path), fx.wtRel, `${label}: recorded worktree path is preserved`);
  assert.equal(lease.branch, fx.branch, `${label}: recorded task branch is preserved`);
  assert.equal(branchExists(root, fx.branch), true, `${label}: task branch still exists`);
  assert.equal(fs.readFileSync(path.join(root, 'src/app.cjs'), 'utf8'), '// primary unowned edit\n',
    `${label}: unowned primary working-tree edit is left untouched`);
  return after;
}

function prepare00386Finish(slug) {
  const fx = dispatchTask3Fx(slug, { useWorktrees: true });
  const root = fx.fixture.root;
  const headBefore = gitResult(root, ['rev-parse', 'HEAD']).stdout;
  const branchBefore = gitRef(root, `refs/heads/${fx.branch}`);
  fs.appendFileSync(path.join(fx.wtAbs, 'src/app.cjs'), '// worktree task edit\n', 'utf8');
  const evidencePath = writeEvidenceForTask(root, fx.state, fx.taskId, ['src/app.cjs']);
  // P1 shape: an unowned primary-tree edit that bare primary validation
  // would wrongly corroborate once the recorded worktree is gone.
  fs.writeFileSync(path.join(root, 'src/app.cjs'), '// primary unowned edit\n', 'utf8');
  return { fx, root, headBefore, branchBefore, evidencePath };
}

test('00386 AC1/AC3/AC4 missing recorded worktree: task finish fails closed before primary validation, commit, or tag', () => {
  const { fx, root, headBefore, branchBefore, evidencePath } = prepare00386Finish('wt-386-missing');
  try {
    fs.rmSync(fx.wtAbs, { recursive: true, force: true });
    assert.equal(fs.existsSync(fx.wtAbs), false, 'precondition: recorded worktree is missing');

    const finish = withCapturedConsole(() => sdwRun.cmdTaskFinish({
      root, runId: fx.runId, taskId: fx.taskId, evidencePath
    }));
    assert00386RejectedFinish(fx, finish, headBefore, /missing/i, 'missing worktree');
    assert.match(finish.output, new RegExp(escapeRegExp(fx.branch)),
      'missing-worktree rejection names the expected task branch');
    assert.equal(gitRef(root, `refs/heads/${fx.branch}`), branchBefore,
      'missing worktree: task branch ref is unchanged');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00386 AC2/AC3/AC4 corrupt recorded worktree: task finish rejects with corrupt status and preserves primary tree', () => {
  const { fx, root, headBefore, branchBefore, evidencePath } = prepare00386Finish('wt-386-corrupt');
  try {
    fs.rmSync(path.join(fx.wtAbs, '.git'), { recursive: true, force: true });
    assert.equal(fs.existsSync(path.join(fx.wtAbs, '.git')), false, 'precondition: worktree .git link removed');

    const finish = withCapturedConsole(() => sdwRun.cmdTaskFinish({
      root, runId: fx.runId, taskId: fx.taskId, evidencePath
    }));
    assert00386RejectedFinish(fx, finish, headBefore, /corrupt/i, 'corrupt worktree');
    assert.equal(gitRef(root, `refs/heads/${fx.branch}`), branchBefore,
      'corrupt worktree: task branch ref is unchanged');
    assert.equal(fs.existsSync(fx.wtAbs), true, 'corrupt worktree directory is preserved for inspection');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00386 AC2/AC3/AC4 branch-mismatched recorded worktree: task finish rejects with mismatch status and preserves branch', () => {
  const { fx, root, headBefore, branchBefore, evidencePath } = prepare00386Finish('wt-386-mismatch');
  try {
    const switched = gitResult(fx.wtAbs, ['switch', '-c', 'wt-386-other-branch']);
    assert.equal(switched.status, 0, `precondition: worktree switched to another branch: ${switched.stderr}`);

    const finish = withCapturedConsole(() => sdwRun.cmdTaskFinish({
      root, runId: fx.runId, taskId: fx.taskId, evidencePath
    }));
    assert00386RejectedFinish(fx, finish, headBefore, /mismatch|does not match/i, 'branch mismatch');
    assert.equal(gitRef(root, `refs/heads/${fx.branch}`), branchBefore,
      'branch mismatch: task branch ref is unchanged');
    assert.equal(gitResult(fx.wtAbs, ['branch', '--show-current']).stdout, 'wt-386-other-branch',
      'branch mismatch: worktree checkout is left as found for inspection');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00386 AC5 valid recorded worktree: task finish retains validation, integration, tag, and cleanup behavior', () => {
  const fx = dispatchTask3Fx('wt-386-valid', { useWorktrees: true });
  const root = fx.fixture.root;
  try {
    fs.appendFileSync(path.join(fx.wtAbs, 'src/app.cjs'), '// worktree task edit\n', 'utf8');
    const evidencePath = writeEvidenceForTask(root, fx.state, fx.taskId, ['src/app.cjs']);

    const finish = withCapturedConsole(() => sdwRun.cmdTaskFinish({
      root, runId: fx.runId, taskId: fx.taskId, evidencePath
    }));
    assert.equal(finish.result, 0, `valid worktree finish integrates: ${finish.output}`);
    assert.match(fs.readFileSync(path.join(root, 'src/app.cjs'), 'utf8'), /\/\/ worktree task edit/,
      'valid worktree edit integrates into the primary tree');
    assert.notEqual(gitResult(root, ['tag', '--list', `sdw-checkpoint-${fx.runId}-${fx.taskId}`]).stdout, '',
      'valid worktree finish still creates the checkpoint tag');
    const after = stateManager.loadRunState(root, fx.runId);
    assert.equal(after.steps[4].tasks[fx.taskId].status, 'completed', 'valid worktree task completes');
    assert.equal(leaseFor(after, fx.taskId).status, 'integrated', 'valid worktree lease records integration');
    assert.equal(fs.existsSync(fx.wtAbs), false, 'valid worktree finish still cleans up the worktree');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00386 step2 command mode: worker-deleted worktree fails closed before integration or checkpoint', () => {
  const command = [
    'node -e "',
    "const fs=require('fs');",
    "const acs=process.env.SDW_AC_IDS.split(',').filter(Boolean);",
    "const ev={taskId:process.env.SDW_TASK_ID,status:'success',acIds:acs,filesChanged:['src/file1.cjs'],tests:[{name:'command worker',status:'passed'}],summary:'command worker deletes its worktree'};",
    'fs.writeFileSync(process.env.SDW_EVIDENCE_FILE,JSON.stringify(ev));',
    "fs.rmSync(process.cwd(),{recursive:true,force:true});",
    '"'
  ].join('');
  const fixture = setupRepo({
    slug: 'wt-386-cmd',
    acCount: 1,
    files: ['src/file1.cjs'],
    config: {
      useWorktrees: true,
      implementation: { mode: 'command', command, timeoutMs: 30000 }
    }
  });
  try {
    const runId = 'run-wt-386-cmd';
    const headBefore = gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout;
    const run = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: fixture.specRel, runId, segregateTests: false,
      skipReview: true, skipPr: true, minScore: 0
    }));
    assert.notEqual(run.result, 0, `command-mode missing worktree fails closed: ${run.output}`);
    assert.match(run.output, /missing/i, `command-mode rejection names the missing status: ${run.output}`);
    assert.ok(run.output.includes(`.sdw/worktrees/${runId}/task-1`),
      `command-mode rejection names the recorded worktree path: ${run.output}`);
    assert.equal(gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout, headBefore,
      'command-mode rejection creates no primary commit');
    assert.equal(gitResult(fixture.root, ['tag', '--list', `sdw-checkpoint-${runId}-task-1`]).stdout, '',
      'command-mode rejection creates no checkpoint tag');
    assert.equal(fs.readFileSync(path.join(fixture.root, 'src/file1.cjs'), 'utf8'), '// baseline\n',
      'command-mode rejection leaves the primary file untouched');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

// ======================================================================
// Spec 00387: command-mode preflight of every incomplete task worktree
// AC1: preflight git, root writability, and every incomplete task path and
//      branch before the first task command.
// AC2: any preflight or lease creation failure exits non-zero before any
//      task command, commit, or completion record.
// AC3: pre-existing paths, branches, and primary changes are preserved.
// AC4: partial lease creation failure removes only freshly created clean
//      leases and records the cleanup outcome.
// AC5: when all checks pass, tasks execute with existing semantics.
// ======================================================================

const worker387Code = [
  "const fs=require('fs'),path=require('path');",
  "const prompt=fs.readFileSync(process.env.SDW_PROMPT_FILE,'utf8');",
  "const section=(prompt.split('## Target Files')[1]||'').split('\\n## ')[0];",
  "const bt=String.fromCharCode(96);",
  "const targets=section.split(bt).filter((part,idx)=>idx%2===1&&part.trim().length>0);",
  "const target=targets.find(f=>fs.existsSync(f))||targets[0];",
  "fs.appendFileSync(target,'// edit by '+process.env.SDW_TASK_ID+'\\n');",
  "fs.appendFileSync(path.join(process.env.SDW_TARGET_ROOT,'.sdw','state','marker-387.txt'),process.env.SDW_TASK_ID+'\\n');",
  "const acs=(process.env.SDW_AC_IDS||'').split(',').filter(Boolean);",
  "fs.writeFileSync(process.env.SDW_EVIDENCE_FILE,JSON.stringify({taskId:process.env.SDW_TASK_ID,status:'success',acIds:acs,filesChanged:[target],tests:[{name:'00387 command worker',status:'passed'}],summary:'00387 command worker edited its preflighted worktree'}));"
].join('');

function setup387CommandFixture(slug) {
  return setupRepo({
    slug,
    acCount: 9,
    files: fileList(6),
    config: {
      useWorktrees: true,
      enableParallelDAG: true,
      dag: { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 },
      implementation: { mode: 'command', command: `node -e "${worker387Code}"`, timeoutMs: 30000 }
    }
  });
}

test('00387 AC1-AC3 later-task branch collision: command mode fails before any task command, commit, or completion and preserves everything', () => {
  const fixture = setup387CommandFixture('wt-387-collide');
  try {
    const taskIds = plannedTaskIds(fixture);
    assert.ok(taskIds.length >= 2, `fixture plans multiple tasks (got ${JSON.stringify(taskIds)})`);
    const [firstId, laterId] = [taskIds[0], taskIds[taskIds.length - 1]];
    const runId = 'run-wt-387-collide';
    const headBefore = gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout;
    const laterBranch = `task/${runId}/${laterId}`;
    assert.equal(gitResult(fixture.root, ['branch', laterBranch, 'HEAD']).status, 0, 'fixture seeds the later-task branch collision');
    const laterBranchBefore = gitRef(fixture.root, `refs/heads/${laterBranch}`);
    const unownedAbs = path.join(fixture.root, 'unowned-387.txt');
    fs.writeFileSync(unownedAbs, 'unowned primary content\n', 'utf8');
    const trackedAbs = path.join(fixture.root, fixture.files[0]);
    fs.appendFileSync(trackedAbs, '// unowned primary edit\n', 'utf8');
    const trackedBefore = fs.readFileSync(trackedAbs, 'utf8');

    const run = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: fixture.specRel, runId, segregateTests: false,
      skipReview: true, skipPr: true, minScore: 0
    }));
    assert.notEqual(run.result, 0, `later-task collision exits non-zero: ${run.output}`);
    assert.match(run.output, /branch/i, 'collision error names the branch');
    assert.ok(run.output.includes(laterBranch), 'collision error names the later task branch');
    assert.equal(fs.existsSync(path.join(fixture.root, '.sdw', 'state', 'marker-387.txt')), false,
      'no task command executed before the later-task collision was detected');
    assert.equal(gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout, headBefore,
      'primary HEAD is unchanged: no task commit landed');
    assert.equal(fs.existsSync(path.join(fixture.root, '.sdw', 'worktrees', runId)), false,
      'preflight creates no worktree directory');
    assert.equal(branchExists(fixture.root, laterBranch), true, 'pre-existing later-task branch is preserved');
    assert.equal(gitRef(fixture.root, `refs/heads/${laterBranch}`), laterBranchBefore,
      'pre-existing later-task branch still points at its original commit');
    assert.equal(fs.readFileSync(unownedAbs, 'utf8'), 'unowned primary content\n',
      'unowned primary file stays byte-identical');
    assert.equal(fs.readFileSync(trackedAbs, 'utf8'), trackedBefore,
      'unowned primary tracked edit stays byte-identical');
    const state = readStateIfExists(fixture.root, runId);
    assertNoActiveDispatch(state, firstId);
    const recorded = (state && state.steps[4] && state.steps[4].tasks) || {};
    assert.ok(Object.values(recorded).every((record) => record.status !== 'completed'),
      'no task completion is recorded');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('00387 AC4 partial lease creation failure: freshly created clean leases are removed and cleanup is recorded', () => {
  const fixture = setup387CommandFixture('wt-387-partial');
  const originalCreate = implementationRunner.createTaskWorktree;
  try {
    const taskIds = plannedTaskIds(fixture);
    assert.ok(taskIds.length >= 2, `fixture plans multiple tasks (got ${JSON.stringify(taskIds)})`);
    const [firstId, laterId] = [taskIds[0], taskIds[taskIds.length - 1]];
    const runId = 'run-wt-387-partial';
    const headBefore = gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout;
    const keepBranch = 'keep-387-branch';
    assert.equal(gitResult(fixture.root, ['branch', keepBranch, 'HEAD']).status, 0, 'fixture seeds a pre-existing branch');
    const keepBranchBefore = gitRef(fixture.root, `refs/heads/${keepBranch}`);
    const sentinelAbs = path.join(fixture.root, 'preexisting-387', 'keep.txt');
    fs.mkdirSync(path.dirname(sentinelAbs), { recursive: true });
    fs.writeFileSync(sentinelAbs, 'pre-existing content\n', 'utf8');

    implementationRunner.createTaskWorktree = (targetRoot, runIdArg, taskIdArg, options) => {
      if (taskIdArg === laterId) {
        throw new Error(`simulated lease creation failure for ${taskIdArg}`);
      }
      return originalCreate(targetRoot, runIdArg, taskIdArg, options);
    };
    let run;
    try {
      run = withCapturedConsole(() => sdwRun.cmdRun({
        root: fixture.root, specPath: fixture.specRel, runId, segregateTests: false,
        skipReview: true, skipPr: true, minScore: 0
      }));
    } finally {
      implementationRunner.createTaskWorktree = originalCreate;
    }
    assert.notEqual(run.result, 0, `partial lease creation failure exits non-zero: ${run.output}`);
    assert.equal(fs.existsSync(path.join(fixture.root, '.sdw', 'state', 'marker-387.txt')), false,
      'no task command executed when a later lease creation fails');
    assert.equal(gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout, headBefore,
      'primary HEAD is unchanged on partial lease creation failure');
    assert.equal(fs.existsSync(path.join(fixture.root, '.sdw', 'worktrees', runId, firstId)), false,
      'freshly created clean worktree is removed');
    assert.equal(branchExists(fixture.root, `task/${runId}/${firstId}`), false,
      'freshly created clean task branch is removed');
    assert.equal(branchExists(fixture.root, keepBranch), true, 'pre-existing branch is preserved');
    assert.equal(gitRef(fixture.root, `refs/heads/${keepBranch}`), keepBranchBefore,
      'pre-existing branch still points at its original commit');
    assert.equal(fs.readFileSync(sentinelAbs, 'utf8'), 'pre-existing content\n',
      'pre-existing path content is preserved');
    const state = stateManager.loadRunState(fixture.root, runId);
    const cleanup = state.steps[4].worktreeCleanup
      || (state.steps[4].output && state.steps[4].output.worktreeCleanup)
      || (state.parallelDag && state.parallelDag.worktreeCleanup);
    assert.ok(Array.isArray(cleanup), `cleanup outcome is recorded: ${JSON.stringify(state.steps[4])}`);
    const firstEntry = cleanup.find((entry) => entry.taskId === firstId);
    assert.ok(firstEntry, 'cleanup outcome names the freshly created first lease');
    assert.equal(firstEntry.worktreeRemoved, true, 'cleanup records the worktree removal');
    assert.deepEqual(firstEntry.branchesDeleted, [`task/${runId}/${firstId}`],
      'cleanup records the branch deletion');
    assert.equal(leaseFor(state, firstId).status, 'removed_partial_creation_cleanup',
      'the cleaned lease records its cleanup status');
    const recorded = state.steps[4].tasks || {};
    assert.ok(Object.values(recorded).every((record) => record.status !== 'completed'),
      'no task completion is recorded');
  } finally {
    implementationRunner.createTaskWorktree = originalCreate;
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('00387 AC5 all preflight checks pass: multi-task command mode executes and integrates every task', () => {
  const fixture = setup387CommandFixture('wt-387-success');
  try {
    const taskIds = plannedTaskIds(fixture);
    assert.ok(taskIds.length >= 2, `fixture plans multiple tasks (got ${JSON.stringify(taskIds)})`);
    const runId = 'run-wt-387-success';
    const headBefore = gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout;
    const run = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: fixture.specRel, runId, segregateTests: false,
      skipReview: true, skipPr: true, minScore: 0
    }));
    assert.equal(run.result, 0, `command mode completes when preflight passes: ${run.output}`);
    const markerAbs = path.join(fixture.root, '.sdw', 'state', 'marker-387.txt');
    assert.equal(fs.existsSync(markerAbs), true, 'command workers recorded their execution');
    assert.deepEqual(fs.readFileSync(markerAbs, 'utf8').trim().split('\n'), taskIds,
      'every task command executed once, in plan order');
    assert.notEqual(gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout, headBefore,
      'integrated task commits advance primary HEAD');
    const state = stateManager.loadRunState(fixture.root, runId);
    for (const taskId of taskIds) {
      assert.equal(state.steps[4].tasks[taskId].status, 'completed', `task ${taskId} completed`);
      assert.equal(fs.existsSync(path.join(fixture.root, '.sdw', 'worktrees', runId, taskId)), false,
        `task ${taskId} worktree is cleaned up after integration`);
    }
    const editedFiles = fixture.files.filter((file) =>
      /\/\/ edit by task-/.test(fs.readFileSync(path.join(fixture.root, file), 'utf8')));
    assert.equal(editedFiles.length, taskIds.length,
      `one integrated edit lands per task (edited: ${JSON.stringify(editedFiles)})`);
    for (const taskId of taskIds) {
      assert.ok(fixture.files.some((file) =>
        fs.readFileSync(path.join(fixture.root, file), 'utf8').includes(`// edit by ${taskId}`)),
        `task ${taskId} edit is integrated into the primary tree`);
    }
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

// ======================================================================
// Spec 00389: worktree prompts anchor evidence paths to primary state
// AC1: worktree prompt displays evidence destination as absolute primary
//      state path. AC2: resolving it from the worktree working directory
//      or the primary root reaches the same primary state path. AC3:
//      prompt/evidence/state stay outside the worktree fence. AC4: resume
//      re-emits the same anchored evidence/working-directory paths. AC5:
//      non-worktree rendering stays relative.
// ======================================================================

function displayedEvidencePath(promptText) {
  const match = String(promptText).match(/Evidence File Destination:\*\* `([^`]+)`/);
  assert.ok(match, 'prompt displays an evidence file destination');
  return match[1];
}

test('00389 AC1/AC2/AC3 worktree subagent prompt anchors evidence to absolute primary state', () => {
  const fixture = setupRepo({
    slug: 'wt-389-anchor', acCount: 1, files: ['src/app.cjs'], config: { useWorktrees: true }
  });
  try {
    const runId = 'run-wt-389-anchor';
    const run = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: fixture.specRel, runId, segregateTests: false,
      skipReview: true, skipPr: true
    }));
    assert.equal(run.result, 4, `worktree run pauses at dispatch: ${run.output}`);

    const state = stateManager.loadRunState(fixture.root, runId);
    const taskId = state.dagTasks[0].id;
    const record = state.steps[4].tasks[taskId];
    const wtRel = normalizePath(`.sdw/worktrees/${runId}/${taskId}`);
    const wtAbs = path.resolve(fixture.root, wtRel);
    const expectedEvidenceAbs = normalizePath(path.resolve(fixture.root, `.sdw/state/${fixture.slug}/${runId}/task-${taskId}.evidence.json`));
    const expectedPromptAbs = normalizePath(path.resolve(fixture.root, `.sdw/state/${fixture.slug}/${runId}/task-${taskId}.prompt.md`));

    assert.equal(normalizePath(record.evidencePath), expectedEvidenceAbs,
      'recorded evidence destination is the absolute primary state path');
    assert.equal(normalizePath(record.promptPath), expectedPromptAbs,
      'recorded prompt destination is the absolute primary state path');
    assert.equal(normalizePath(record.workingDir), wtRel,
      'recorded working directory stays the relative task worktree');

    const promptText = fs.readFileSync(path.resolve(fixture.root, record.promptPath), 'utf8');
    const displayed = displayedEvidencePath(promptText);
    assert.equal(path.isAbsolute(displayed), true, 'prompt evidence destination is absolute');
    assert.equal(normalizePath(displayed), expectedEvidenceAbs, 'prompt evidence destination is under primary state');
    assert.equal(normalizePath(path.resolve(wtAbs, displayed)), expectedEvidenceAbs,
      'resolving the displayed evidence path from the worktree working directory reaches primary state');
    assert.equal(normalizePath(path.resolve(fixture.root, displayed)), expectedEvidenceAbs,
      'resolving the displayed evidence path from the primary root reaches the same primary state path');
    assert.ok(promptText.includes(`## Evidence Schema (\`${expectedEvidenceAbs}\`)`),
      'evidence schema heading names the same anchored destination');
    assert.equal(normalizePath(path.resolve(wtAbs, displayed)).startsWith(normalizePath(wtAbs)), false,
      'anchored evidence destination stays outside the worktree fence');
    assert.equal(fs.existsSync(path.join(wtAbs, '.sdw', 'state')), false,
      'no prompt, evidence, or run-state files are created inside the worktree');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('00389 AC4 resume re-emits the same anchored evidence and working-directory paths', () => {
  const fixture = setupRepo({
    slug: 'wt-389-resume', acCount: 1, files: ['src/app.cjs'], config: { useWorktrees: true }
  });
  try {
    const runId = 'run-wt-389-resume';
    const run = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root, specPath: fixture.specRel, runId, segregateTests: false,
      skipReview: true, skipPr: true
    }));
    assert.equal(run.result, 4, `worktree run pauses at dispatch: ${run.output}`);

    const stateBefore = stateManager.loadRunState(fixture.root, runId);
    const taskId = stateBefore.dagTasks[0].id;
    const recordBefore = stateBefore.steps[4].tasks[taskId];
    assert.equal(path.isAbsolute(recordBefore.evidencePath), true,
      'initial dispatch records an absolute evidence destination');

    const resume = withCapturedConsole(() => sdwRun.cmdResume({
      root: fixture.root, runId, json: true
    }));
    assert.equal(resume.result, 4, `resume re-emits the in-flight envelope: ${resume.output}`);
    const envelope = extractFirstJsonObject(resume.output);
    assert.equal(envelope.taskId, taskId, 'resume re-emits the active task envelope');
    assert.equal(normalizePath(envelope.evidenceFile), normalizePath(recordBefore.evidencePath),
      'resume evidenceFile matches the initial anchored evidence destination');
    assert.equal(normalizePath(envelope.promptFile), normalizePath(recordBefore.promptPath),
      'resume promptFile matches the initial anchored prompt destination');
    assert.equal(normalizePath(envelope.workingDir), normalizePath(recordBefore.workingDir),
      'resume workingDir matches the initial working directory');
    assert.equal(normalizePath(envelope.worktree), normalizePath(recordBefore.worktree),
      'resume envelope keeps the recorded worktree path');
    assert.ok(envelope.finishCommand.includes(`--root "${normalizePath(fixture.root)}"`),
      'resume finishCommand anchors --root to the primary project root for worktree mode');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('00389 AC5 non-worktree prompt rendering stays relative', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-389-plain-'));
  try {
    const rendered = implementationRunner.renderTaskPrompt({
      targetRoot: dir,
      specSlug: 'demo-389',
      runId: 'run-389-plain',
      task: { id: 'task-1', title: 'Core', coveredAcs: ['AC1'] },
      specAcs: [{ id: 'AC1', text: 'The system shall work.' }]
    });
    const promptText = fs.readFileSync(rendered.promptFileAbs, 'utf8');
    assert.equal(displayedEvidencePath(promptText), normalizePath(rendered.evidenceFileRel),
      'non-worktree evidence destination stays project-relative');
    assert.ok(promptText.includes('**Working Directory:** `.`'), 'non-worktree working directory stays `.`');
    assert.equal(path.isAbsolute(displayedEvidencePath(promptText)), false,
      'non-worktree evidence destination is not made absolute');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ======================================================================
// spec 00390: nested non-git workspace rejection
// AC1: nested workspace (git toplevel differs from workspace root) fails
//      worktree preflight with an actionable non-git-workspace error.
// AC2: failed root identity preflight creates no branch, worktree, task
//      dispatch, or task completion.
// AC3: canonical-path comparison lets valid repository roots, linked git
//      worktrees, and symlinked roots pass.
// AC4: subagent dispatch and command-mode worktree execution apply the
//      same shared root identity check.
// AC5: existing preflight errors (missing git, non-git, unwritable root,
//      path/branch collisions) are preserved.
// ======================================================================

function setupNestedWorkspace(options = {}) {
  const slug = options.slug || 'wt-390-nested';
  const parentRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-390-parent-'));
  execSync('git init -q', { cwd: parentRoot, stdio: 'ignore' });
  execSync('git config user.email test@example.com', { cwd: parentRoot, stdio: 'ignore' });
  execSync('git config user.name "SDW Test"', { cwd: parentRoot, stdio: 'ignore' });
  fs.writeFileSync(path.join(parentRoot, 'parent.txt'), 'parent baseline\n', 'utf8');
  execSync('git add -A', { cwd: parentRoot, stdio: 'ignore' });
  execSync('git commit -qm "parent baseline"', { cwd: parentRoot, stdio: 'ignore' });

  const childRoot = path.join(parentRoot, 'child-ws');
  const files = options.files || ['src/file1.cjs'];
  const specRel = `.sdw/specs/${slug}.md`;
  const specContent = buildSpec(slug, options.acCount || 1, files);
  fs.mkdirSync(path.join(childRoot, '.sdw', 'specs'), { recursive: true });
  fs.writeFileSync(path.join(childRoot, specRel), specContent, 'utf8');
  for (const file of files) {
    const abs = path.join(childRoot, file);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, '// baseline\n', 'utf8');
  }
  const config = {
    specsDir: '{projectRoot}/.sdw/specs',
    useWorktrees: true,
    ...(options.config || {}),
    implementation: {
      mode: 'subagent',
      segregateTests: false,
      testPatterns: [],
      ...((options.config && options.config.implementation) || {})
    }
  };
  fs.writeFileSync(path.join(childRoot, '.sdw', 'config.json'), `${JSON.stringify(config, null, 2)}\n`, 'utf8');
  return { parentRoot, childRoot, slug, specRel, specContent, files, config };
}

test('00390 AC1/AC2 nested non-git workspace: preflight fails with a non-git-workspace error and creates no branch or worktree', () => {
  const fx = setupNestedWorkspace({ slug: 'wt-390-direct' });
  try {
    const runId = 'run-390-nested';
    const branchBefore = gitResult(fx.childRoot, ['branch', '--show-current']).stdout;
    assert.throws(
      () => implementationRunner.preflightWorktreeEnvironment(fx.childRoot),
      /non-git-workspace/,
      'nested workspace fails root identity preflight with the non-git-workspace error'
    );
    assert.throws(
      () => implementationRunner.preflightTaskWorktree(fx.childRoot, runId, 'task-1'),
      /non-git-workspace/,
      'task worktree preflight applies the same root identity check'
    );
    assert.throws(
      () => implementationRunner.createTaskWorktree(fx.childRoot, runId, 'task-1'),
      /non-git-workspace/,
      'worktree creation fails closed before creating anything'
    );
    assert.equal(branchExists(fx.parentRoot, `task/${runId}/task-1`), false,
      'no task branch is created in the parent repository');
    assert.equal(fs.existsSync(path.join(fx.childRoot, '.sdw', 'worktrees')), false,
      'no worktree directory is created under the nested workspace');
    assert.equal(fs.existsSync(path.join(fx.parentRoot, '.sdw', 'worktrees')), false,
      'no worktree directory is created under the parent repository');
    assert.equal(gitResult(fx.childRoot, ['branch', '--show-current']).stdout, branchBefore,
      'the parent repository checked-out branch is unchanged');
  } finally {
    fs.rmSync(fx.parentRoot, { recursive: true, force: true });
  }
});

test('00390 AC3 valid repository root, linked worktree, and symlinked root pass canonical root preflight', () => {
  const fixture = setupRepo({
    slug: 'wt-390-valid', acCount: 1, files: ['src/app.cjs'], config: { useWorktrees: true }
  });
  const auxRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-390-aux-'));
  try {
    assert.doesNotThrow(
      () => implementationRunner.preflightWorktreeEnvironment(fixture.root),
      'a legitimate repository root passes preflight'
    );
    const linkedRoot = path.join(auxRoot, 'linked-wt');
    const linkedAdd = gitResult(fixture.root, ['worktree', 'add', linkedRoot, 'HEAD']);
    assert.equal(linkedAdd.status, 0, `fixture creates a linked worktree: ${linkedAdd.stderr}`);
    assert.doesNotThrow(
      () => implementationRunner.preflightWorktreeEnvironment(linkedRoot),
      'a linked git worktree whose toplevel is its own root passes preflight'
    );
    const linkPath = path.join(auxRoot, 'repo-link');
    fs.symlinkSync(fixture.root, linkPath, 'dir');
    assert.doesNotThrow(
      () => implementationRunner.preflightWorktreeEnvironment(linkPath),
      'a symlinked repository root passes via canonical path comparison'
    );
    assert.doesNotThrow(
      () => implementationRunner.preflightTaskWorktree(fixture.root, 'run-390-valid', 'task-1'),
      'task worktree preflight passes for a valid repository root'
    );
  } finally {
    fs.rmSync(auxRoot, { recursive: true, force: true });
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('00390 AC4 subagent dispatch: nested workspace fails cmdRun before any branch, worktree, or dispatch', () => {
  const fx = setupNestedWorkspace({
    slug: 'wt-390-subagent',
    config: { useWorktrees: true, useFeatureBranches: true }
  });
  try {
    const runId = 'run-390-subagent';
    const branchBefore = gitResult(fx.childRoot, ['branch', '--show-current']).stdout;
    const run = withCapturedConsole(() => sdwRun.cmdRun({
      root: fx.childRoot, specPath: fx.specRel, runId, segregateTests: false,
      skipReview: true, skipPr: true
    }));
    assert.equal(run.result, 1, `nested subagent run fails closed with exit 1: ${run.output}`);
    assert.match(run.output, /non-git-workspace/, 'the failure names the non-git-workspace root identity error');
    assertNoActiveDispatch(readStateIfExists(fx.childRoot, runId), 'task-1');
    assert.equal(fs.existsSync(path.join(fx.childRoot, '.sdw', 'worktrees', runId)), false,
      'no worktree is created for the nested workspace');
    assert.equal(branchExists(fx.parentRoot, `feature/${fx.slug}`), false,
      'no feature branch is created in the parent repository');
    const taskBranches = gitResult(fx.parentRoot, ['branch', '--list', `task/${runId}/*`]).stdout;
    assert.equal(taskBranches, '', 'no task branch is created in the parent repository');
    assert.equal(gitResult(fx.childRoot, ['branch', '--show-current']).stdout, branchBefore,
      'the checked-out branch is unchanged after failed preflight');
  } finally {
    fs.rmSync(fx.parentRoot, { recursive: true, force: true });
  }
});

test('00390 AC4 command mode: nested workspace fails before any task command, branch, worktree, or completion', () => {
  const command = [
    'node -e "',
    "const fs=require('fs'),path=require('path');",
    "fs.writeFileSync(path.join(process.env.SDW_TARGET_ROOT,'command-ran.txt'),'ran\\n');",
    "const acs=process.env.SDW_AC_IDS.split(',').filter(Boolean);",
    "fs.writeFileSync(process.env.SDW_EVIDENCE_FILE,JSON.stringify({taskId:process.env.SDW_TASK_ID,status:'success',acIds:acs,filesChanged:['src/file1.cjs'],tests:[{name:'nested command worker',status:'passed'}],summary:'must never run'}));",
    '"'
  ].join('');
  const fx = setupNestedWorkspace({
    slug: 'wt-390-command',
    config: {
      useWorktrees: true,
      useFeatureBranches: true,
      implementation: { mode: 'command', command, timeoutMs: 30000 }
    }
  });
  try {
    const runId = 'run-390-command';
    const run = withCapturedConsole(() => sdwRun.cmdRun({
      root: fx.childRoot, specPath: fx.specRel, runId, segregateTests: false,
      skipReview: true, skipPr: true, minScore: 0
    }));
    assert.equal(run.result, 1, `nested command-mode run fails closed with exit 1: ${run.output}`);
    assert.match(run.output, /non-git-workspace/, 'the failure names the non-git-workspace root identity error');
    assert.equal(fs.existsSync(path.join(fx.childRoot, 'command-ran.txt')), false,
      'no task command executes for the nested workspace');
    assert.equal(fs.existsSync(path.join(fx.childRoot, '.sdw', 'worktrees', runId)), false,
      'no worktree is created for the nested workspace');
    assert.equal(branchExists(fx.parentRoot, `feature/${fx.slug}`), false,
      'no feature branch is created in the parent repository');
    const taskBranches = gitResult(fx.parentRoot, ['branch', '--list', `task/${runId}/*`]).stdout;
    assert.equal(taskBranches, '', 'no task branch is created in the parent repository');
    const state = readStateIfExists(fx.childRoot, runId);
    assertNoActiveDispatch(state, 'task-1');
    if (state) {
      const record = state.steps[4].tasks && state.steps[4].tasks['task-1'];
      assert.notEqual(record && record.status, 'completed', 'no task is recorded completed');
    }
  } finally {
    fs.rmSync(fx.parentRoot, { recursive: true, force: true });
  }
});

test('00390 AC5 existing preflight errors are preserved for missing git, non-git, unwritable root, and collisions', () => {
  const fixture = setupRepo({
    slug: 'wt-390-preserve', acCount: 1, files: ['src/app.cjs'], config: { useWorktrees: true }
  });
  const plainDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-390-plain-'));
  const emptyBin = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-390-emptybin-'));
  const originalPath = process.env.PATH;
  try {
    // Missing git keeps its existing unavailable error.
    process.env.PATH = emptyBin;
    try {
      assert.throws(
        () => implementationRunner.preflightWorktreeEnvironment(fixture.root),
        /git is unavailable/,
        'missing git keeps the existing unavailable error'
      );
    } finally {
      process.env.PATH = originalPath;
    }
    // A plain non-git directory keeps the existing not-a-repository error.
    assert.throws(
      () => implementationRunner.preflightWorktreeEnvironment(plainDir),
      /is not a git repository/,
      'a workspace outside any repository keeps the existing non-git error'
    );
    // An unwritable worktree root keeps its existing error.
    fs.writeFileSync(path.join(fixture.root, '.sdw', 'worktrees'), 'blocking file\n', 'utf8');
    assert.throws(
      () => implementationRunner.preflightWorktreeEnvironment(fixture.root),
      /not a writable directory/,
      'an unwritable worktree root keeps the existing error'
    );
    fs.rmSync(path.join(fixture.root, '.sdw', 'worktrees'), { force: true });

    // Path and branch collisions keep their distinct existing errors.
    const runId = 'run-390-collide';
    const existingWtAbs = path.join(fixture.root, '.sdw', 'worktrees', runId, 'task-1');
    fs.mkdirSync(existingWtAbs, { recursive: true });
    assert.throws(
      () => implementationRunner.preflightTaskWorktree(fixture.root, runId, 'task-1'),
      /path collision/i,
      'an existing worktree path keeps the existing collision error'
    );
    fs.rmSync(path.join(fixture.root, '.sdw', 'worktrees'), { recursive: true, force: true });
    const branchCreate = gitResult(fixture.root, ['branch', `task/${runId}/task-1`, 'HEAD']);
    assert.equal(branchCreate.status, 0, `fixture creates existing branch: ${branchCreate.stderr}`);
    assert.throws(
      () => implementationRunner.preflightTaskWorktree(fixture.root, runId, 'task-1'),
      /branch collision/i,
      'an existing task branch keeps the existing collision error'
    );
  } finally {
    process.env.PATH = originalPath;
    fs.rmSync(emptyBin, { recursive: true, force: true });
    fs.rmSync(plainDir, { recursive: true, force: true });
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

// ======================================================================
// Spec 00391: parallel rejoin preserves the shared wave base commit.
// AC1: rejoin branches from the active wave's recorded shared base.
// AC2: conflicting/missing recorded active bases fail closed, no worktree.
// AC3: a fresh wave (no active leases) branches from current primary HEAD.
// AC4: the new lease, task record, and envelope record the shared base.
// AC5: existing wave creation/cleanup/errors are preserved (suite above).
// ======================================================================

function prepareRejoinFixture(slug, activeLeases) {
  const fixture = setupRepo({
    slug,
    acCount: 7,
    files: ['src/b.cjs', 'src/c.cjs', 'src/d.cjs'],
    config: {
      useWorktrees: true,
      enableParallelDAG: true,
      dag: { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 }
    }
  });
  const runId = `run-${slug}`;
  const originalHead = gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout;
  // Simulate sibling integration advancing primary HEAD past the wave base.
  fs.writeFileSync(path.join(fixture.root, 'src/advanced.cjs'), '// advanced\n', 'utf8');
  execSync('git add src/advanced.cjs', { cwd: fixture.root, stdio: 'ignore' });
  execSync('git commit -qm advanced', { cwd: fixture.root, stdio: 'ignore' });
  const advancedHead = gitResult(fixture.root, ['rev-parse', 'HEAD']).stdout;
  assert.notEqual(advancedHead, originalHead, 'primary HEAD advanced past the wave base');

  const config = sdwRun.loadProjectConfig(fixture.root, {});
  const dagTasks = [
    { id: 'task-b', title: 'task-b', role: 'implementation', targetFiles: ['src/b.cjs'], coveredAcs: ['AC1'], dependencies: [], parallelizable: true, level: 0 },
    { id: 'task-c', title: 'task-c', role: 'implementation', targetFiles: ['src/c.cjs'], coveredAcs: ['AC2'], dependencies: [], parallelizable: true, level: 0 },
    { id: 'task-d', title: 'task-d', role: 'implementation', targetFiles: ['src/d.cjs'], coveredAcs: ['AC3'], dependencies: [], parallelizable: true, level: 0 }
  ];
  const state = stateManager.createRunState({
    root: fixture.root, specPath: fixture.specRel, slug: fixture.slug, runId, overwrite: true, baseCommit: originalHead
  });
  state.specPath = fixture.specRel;
  state.status = 'paused';
  state.currentStep = 4;
  state.dagTasks = dagTasks;
  state.useWorktrees = true;
  const policy = sdwRun.resolveWorktreePolicy({ targetRoot: fixture.root, config, options: {}, state });
  state.worktreePolicy = policy;
  state.worktreeSkipReason = policy.effective ? null : (policy.skipReason || null);
  state.steps[3].status = 'completed';
  state.steps[3].output = { tasks: dagTasks, execMode: 'parallel', levels: [['task-b', 'task-c', 'task-d']] };
  state.steps[4].status = 'awaiting_implementation';

  const activeIds = [];
  for (const spec of activeLeases) {
    const creationBase = spec.base === 'advanced' ? advancedHead : originalHead;
    const wtInfo = implementationRunner.createTaskWorktree(fixture.root, runId, spec.taskId, { baseCommit: creationBase });
    const recordedBase = spec.base === 'missing' ? null : creationBase;
    sdwRun.recordWorktreeLease(state, {
      taskId: spec.taskId,
      path: wtInfo.worktreeRel,
      worktreeRel: wtInfo.worktreeRel,
      branch: wtInfo.branch,
      baseCommit: recordedBase,
      status: 'active'
    });
    activeIds.push(spec.taskId);
    state.steps[4].tasks[spec.taskId] = {
      id: spec.taskId,
      role: 'implementation',
      title: spec.taskId,
      status: 'dispatched',
      promptPath: `.sdw/state/${fixture.slug}/${runId}/task-${spec.taskId}.prompt.md`,
      evidencePath: `.sdw/state/${fixture.slug}/${runId}/task-${spec.taskId}.evidence.json`,
      workingDir: normalizePath(wtInfo.worktreeRel),
      worktree: normalizePath(wtInfo.worktreeRel),
      worktreeBranch: wtInfo.branch,
      coveredAcs: (dagTasks.find((t) => t.id === spec.taskId) || {}).coveredAcs || [],
      dependencies: [],
      sequence: activeIds.length,
      dispatchedAt: new Date().toISOString()
    };
  }
  state.steps[4].dispatch = {
    activeTaskIds: activeIds.slice(),
    activeTaskId: activeIds[0] || null,
    sequence: activeIds.length,
    dispatchedAt: activeIds.length > 0 ? new Date().toISOString() : null,
    abandonments: [],
    baseline: implementationRunner.captureDispatchBaseline(fixture.root)
  };
  return { fixture, runId, config, dagTasks, state, originalHead, advancedHead, activeIds };
}

function dispatchRejoinTask(prepared, taskId) {
  return sdwRun.dispatchNextTask({
    targetRoot: prepared.fixture.root,
    state: prepared.state,
    dagPlan: { tasks: prepared.dagTasks, execMode: 'parallel' },
    specAcs: dagPlanner.parseAcceptanceCriteria(prepared.fixture.specContent),
    specSlug: prepared.fixture.slug,
    specPath: prepared.fixture.specRel,
    options: { taskId },
    config: prepared.config
  });
}

test('00391 AC1/AC4 rejoin: dispatch branches from the active wave shared base, recorded on lease, task record, and envelope', () => {
  const prepared = prepareRejoinFixture('wt-391-rejoin', [{ taskId: 'task-b', base: 'original' }]);
  const { fixture, runId, state, originalHead, advancedHead } = prepared;
  try {
    const result = dispatchRejoinTask(prepared, 'task-c');
    assert.equal(result.ok, true, `rejoin dispatch succeeds: ${result.reason || ''}`);
    assert.notEqual(advancedHead, originalHead, 'primary HEAD has advanced past the shared base');

    const lease = leaseFor(state, 'task-c');
    assert.ok(lease, 'run state records a lease for the rejoined task');
    assert.equal(lease.baseCommit, originalHead, 'new lease records the active wave shared base, not advanced HEAD');
    assert.equal(lease.status, 'active', 'new lease is active');
    assert.equal(gitResult(fixture.root, ['rev-parse', `refs/heads/${lease.branch}`]).stdout, originalHead,
      'new task branch starts at the shared wave base');
    assert.equal(gitResult(path.resolve(fixture.root, lease.path), ['rev-parse', 'HEAD']).stdout, originalHead,
      'new worktree HEAD is the shared wave base');
    assert.equal(state.steps[4].tasks['task-c'].baseCommit, originalHead,
      'task record records the shared wave base');
    const envelope = result.envelope;
    assert.ok(envelope, 'rejoin dispatch returns an envelope');
    assert.equal(envelope.baseCommit, originalHead, 'envelope records the shared wave base consistently with active leases');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('00391 AC2 conflict: conflicting active lease bases fail closed with recovery guidance and create no worktree', () => {
  const prepared = prepareRejoinFixture('wt-391-conflict', [
    { taskId: 'task-b', base: 'original' },
    { taskId: 'task-d', base: 'advanced' }
  ]);
  const { fixture, runId, state, originalHead } = prepared;
  try {
    const leasesBefore = JSON.stringify(state.worktrees);
    const result = dispatchRejoinTask(prepared, 'task-c');
    assert.equal(result.ok, false, 'conflicting active bases refuse rejoin dispatch');
    assert.match(result.reason, /baseCommit/, 'refusal names the baseCommit problem');
    assert.match(result.reason, /conflicting|missing/i, 'refusal names the conflicting bases');
    assert.match(result.reason, /recover|reconcil|abandon/i, 'refusal carries recovery guidance');
    assert.equal(fs.existsSync(path.join(fixture.root, '.sdw', 'worktrees', runId, 'task-c')), false,
      'no worktree is created on conflict');
    assert.equal(branchExists(fixture.root, `task/${runId}/task-c`), false, 'no task branch is created on conflict');
    assert.equal(leaseFor(state, 'task-c'), null, 'no lease is recorded for the refused task');
    assert.equal(JSON.stringify(state.worktrees), leasesBefore, 'active leases are unchanged by the failed rejoin');

    // Retry succeeds after the lease data is reconciled to the shared base.
    const conflicting = (state.worktrees || []).find((entry) => entry.taskId === 'task-d');
    conflicting.baseCommit = originalHead;
    const retry = dispatchRejoinTask(prepared, 'task-c');
    assert.equal(retry.ok, true, `retry after reconciliation succeeds: ${retry.reason || ''}`);
    assert.equal(leaseFor(state, 'task-c').baseCommit, originalHead, 'retry lease records the reconciled shared base');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('00391 AC2 missing: an active lease without a baseCommit fails closed with recovery guidance and creates no worktree', () => {
  const prepared = prepareRejoinFixture('wt-391-missing', [{ taskId: 'task-b', base: 'missing' }]);
  const { fixture, runId, state } = prepared;
  try {
    const result = dispatchRejoinTask(prepared, 'task-c');
    assert.equal(result.ok, false, 'missing active base refuses rejoin dispatch');
    assert.match(result.reason, /baseCommit/, 'refusal names the baseCommit problem');
    assert.match(result.reason, /missing/i, 'refusal names the missing base');
    assert.match(result.reason, /recover|reconcil|abandon/i, 'refusal carries recovery guidance');
    assert.equal(fs.existsSync(path.join(fixture.root, '.sdw', 'worktrees', runId, 'task-c')), false,
      'no worktree is created when the active base is missing');
    assert.equal(branchExists(fixture.root, `task/${runId}/task-c`), false, 'no task branch is created when the active base is missing');
    assert.equal(leaseFor(state, 'task-c'), null, 'no lease is recorded for the refused task');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('00391 AC3 fresh wave: dispatch with no active leases branches from current primary HEAD', () => {
  const prepared = prepareRejoinFixture('wt-391-fresh', []);
  const { fixture, runId, state, advancedHead } = prepared;
  try {
    const result = dispatchRejoinTask(prepared, 'task-b');
    assert.equal(result.ok, true, `fresh-wave dispatch succeeds: ${result.reason || ''}`);
    const lease = leaseFor(state, 'task-b');
    assert.ok(lease, 'run state records a lease for the fresh-wave task');
    assert.equal(lease.baseCommit, advancedHead, 'fresh wave branches from current primary HEAD');
    assert.equal(gitResult(fixture.root, ['rev-parse', `refs/heads/${lease.branch}`]).stdout, advancedHead,
      'fresh-wave task branch starts at current primary HEAD');
    assert.equal(result.envelope.baseCommit, advancedHead, 'fresh-wave envelope records current primary HEAD as the base');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});
