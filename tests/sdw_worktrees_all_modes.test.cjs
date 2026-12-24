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
const { execSync, spawnSync } = require('node:child_process');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const sandbox = require('../skills/sdw-run/scripts/sandbox.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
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
