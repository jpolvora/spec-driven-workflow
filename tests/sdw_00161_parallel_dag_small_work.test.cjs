'use strict';

// Spec 00161 (issue #234), task-4-test lane. AC11: the small-work threshold.
// When enableParallelDAG is true but the spec has fewer ACs than the resolved
// parallelDagMinAcs (default 6), the planner must skip parallel calculation:
// execMode sequential, reason small-work, every task parallelizable false, and
// the fallback announced on the AC10 surfaces. At the threshold it evaluates
// normally; changing the config key moves the boundary with no code change.
//
// TDD-red today: parallelDagMinAcs and the small-work reason do not exist in
// the planner, so a disjoint 12-AC fixture stays parallel at every threshold
// and no surface reports a small-work fallback.
//
// Hermetic: temp directories only; no network, no gh, no production edits.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const { installJudgeEnv } = require('./fixtures/judge_env.cjs');

installJudgeEnv();

const SLUG = 'fixture-ac11';
const RUN_ID = 'run-ac11-threshold';
const SPEC_REL = '.sdw/specs/ac11-fixture.md';
const FILES = ['src/a.cjs', 'src/b.cjs', 'src/c.cjs', 'src/d.cjs', 'src/e.cjs', 'src/f.cjs'];

function buildSpec(acCount, files) {
  const acs = Array.from({ length: acCount }, (_, i) =>
    `- AC${i + 1}: The system shall isolate independent cli state git item${i + 1}.`);
  return [
    '---',
    `slug: ${SLUG}`,
    `title: "${SLUG}"`,
    '---',
    '# Specification',
    '',
    '## Description',
    'Exercises the minimum acceptance-criteria gate for parallel DAG planning.',
    '',
    '## Target Files',
    ...files.map((file) => `- \`${file}\``),
    '',
    '## Acceptance Criteria',
    ...acs,
    ''
  ].join('\n');
}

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

function reasonOf(plan) {
  if (!plan) return undefined;
  return plan.fallbackReason !== undefined ? plan.fallbackReason : plan.reason;
}

// Generate a plan with the key on. `minAcs` is passed only through config so a
// changed threshold moves the boundary without a code change.
function makePlan(acCount, minAcs, files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00161-ac11-plan-'));
  try {
    const spec = buildSpec(acCount, files);
    return dagPlanner.generateDagPlan(spec, {
      slug: SLUG,
      targetRoot: root,
      blueprint: { targetFiles: files },
      segregateTests: false,
      enableParallelDAG: true,
      config: {
        enableParallelDAG: true,
        ...(minAcs === undefined ? {} : { parallelDagMinAcs: minAcs }),
        dag: { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 }
      },
      quiet: true
    });
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

function setupProject(acCount, files, minAcs) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00161-ac11-surface-'));
  const spec = buildSpec(acCount, files);
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  fs.writeFileSync(path.join(root, SPEC_REL), spec, 'utf8');
  const config = {
    specsDir: '{projectRoot}/.sdw/specs',
    enableParallelDAG: true,
    useWorktrees: true,
    implementation: { mode: 'subagent', segregateTests: false, testPatterns: [] },
    dag: { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 },
    ...(minAcs === undefined ? {} : { parallelDagMinAcs: minAcs })
  };
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), `${JSON.stringify(config, null, 2)}\n`, 'utf8');
  // Spec 00226 AC4: useWorktrees: true requires a git repository and fails
  // closed otherwise; keep this dispatch fixture runnable in worktree mode.
  execFileSync('git', ['init', '-q'], { cwd: root, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: root, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.name', 'Test User'], { cwd: root, stdio: 'ignore' });
  execFileSync('git', ['add', '-A'], { cwd: root, stdio: 'ignore' });
  execFileSync('git', ['commit', '-q', '-m', 'fixture'], { cwd: root, stdio: 'ignore' });
  return { root, spec, config };
}

test('00161 AC11 (red): below the resolved threshold the planner skips parallel calculation with reason small-work', () => {
  const plan = makePlan(12, 13, FILES); // 12 < 13, but disjoint enough to be parallel if evaluated
  assert.notEqual(plan.refused, true, `the disjoint fixture plans cleanly: ${plan.error || ''}`);
  assert.equal(plan.execMode, 'sequential', 'below the threshold execMode is exactly sequential');
  assert.match(String(reasonOf(plan) || ''), /small-work/, 'the plan records the exact small-work reason');
  assert.ok(plan.tasks.length > 0, 'the plan still carries tasks');
  assert.ok(plan.tasks.every((task) => task.parallelizable === false),
    'every task is parallelizable:false, not just the plan-level execMode');
  assert.ok(plan.levels.every((wave) => wave.length === 1),
    `parallel calculation is skipped, so no wave exceeds one task: ${JSON.stringify(plan.levels)}`);
});

test('00161 AC11 (control): at the configured threshold parallelism is evaluated normally', () => {
  const plan = makePlan(12, 12, FILES);
  assert.notEqual(plan.refused, true, `the disjoint fixture plans cleanly: ${plan.error || ''}`);
  assert.equal(plan.execMode, 'parallel', 'at exactly the threshold the disjoint fixture is parallel');
  assert.ok(plan.levels.some((wave) => wave.length > 1), 'a multi-task wave is produced');
  assert.ok(plan.tasks.filter((task) => task.parallelizable === true).length >= 2,
    'two or more tasks are marked parallelizable');
  assert.doesNotMatch(String(reasonOf(plan) || ''), /small-work/, 'no small-work reason at the threshold');
});

test('00161 AC11 (red): changing parallelDagMinAcs moves the boundary without code change', () => {
  for (const threshold of [11, 12]) {
    const plan = makePlan(12, threshold, FILES);
    assert.equal(plan.execMode, 'parallel', `threshold ${threshold} still evaluates a 12-AC spec`);
    assert.doesNotMatch(String(reasonOf(plan) || ''), /small-work/, `threshold ${threshold} is not small-work`);
  }
  for (const threshold of [13, 14]) {
    const plan = makePlan(12, threshold, FILES);
    assert.equal(plan.execMode, 'sequential', `threshold ${threshold} makes the same 12-AC spec small-work`);
    assert.match(String(reasonOf(plan) || ''), /small-work/, `threshold ${threshold} records small-work`);
    assert.ok(plan.tasks.every((task) => task.parallelizable === false),
      `threshold ${threshold} marks every task non-parallelizable`);
  }
});

test('00161 AC11 (red): absent key defaults to 6, so 5 ACs are small-work and 6 ACs are not', () => {
  const small = makePlan(5, undefined, FILES.slice(0, 2));
  assert.notEqual(small.refused, true, 'the five-AC fixture plans cleanly');
  assert.equal(small.execMode, 'sequential', 'a five-AC spec is below the default 6 and stays sequential');
  assert.match(String(reasonOf(small) || ''), /small-work/, 'the default threshold records small-work');
  assert.ok(small.tasks.every((task) => task.parallelizable === false), 'all five-AC tasks are non-parallelizable');

  const atDefault = makePlan(6, undefined, FILES.slice(0, 2));
  assert.notEqual(atDefault.refused, true, 'the six-AC fixture plans cleanly');
  assert.doesNotMatch(String(reasonOf(atDefault) || ''), /small-work/,
    'a six-AC spec is at the default threshold and is not small-work');
});

test('00161 AC11 (red): dag preview text and --json announce the small-work fallback', () => {
  const fixture = setupProject(5, FILES.slice(0, 2), undefined);
  try {
    const jsonPreview = withCapturedConsole(() => sdwRun.cmdDagPreview({
      root: fixture.root, specPath: SPEC_REL, json: true
    }));
    assert.equal(jsonPreview.result, 0, `dag preview --json succeeds: ${jsonPreview.output}`);
    const parsed = JSON.parse(jsonPreview.output.trim());
    assert.equal(parsed.execMode, 'sequential', 'the small-work preview resolves to sequential');
    assert.match(String(reasonOf(parsed) || ''), /small-work/,
      'dag preview --json names the small-work fallback reason');
    assert.ok(parsed.tasks.every((task) => task.parallelizable === false),
      'dag preview --json marks every task non-parallelizable');

    const textPreview = withCapturedConsole(() => sdwRun.cmdDagPreview({
      root: fixture.root, specPath: SPEC_REL
    }));
    assert.equal(textPreview.result, 0, `dag preview text succeeds: ${textPreview.output}`);
    assert.match(textPreview.output, /small-work/, 'dag preview text names the small-work fallback reason');
    assert.match(textPreview.output, /execMode=sequential/, 'dag preview text reports sequential execMode');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('00161 AC11 (red): task next and status announce the small-work fallback', () => {
  const fixture = setupProject(5, FILES.slice(0, 2), undefined);
  try {
    const plan = dagPlanner.generateDagPlan(fs.readFileSync(path.join(fixture.root, SPEC_REL), 'utf8'), {
      slug: SLUG,
      targetRoot: fixture.root,
      blueprint: { targetFiles: FILES.slice(0, 2) },
      segregateTests: false,
      enableParallelDAG: true,
      config: fixture.config,
      quiet: true
    });
    assert.notEqual(plan.refused, true, 'the fixture plans cleanly');

    const state = stateManager.createRunState({
      root: fixture.root, specPath: SPEC_REL, slug: SLUG, runId: RUN_ID, overwrite: true
    });
    state.specPath = SPEC_REL;
    state.status = 'paused';
    state.currentStep = 4;
    state.enableParallelDAG = true;
    state.parallelDag = { enabled: true };
    state.dagTasks = plan.tasks;
    state.steps[1].status = 'completed';
    state.steps[2].status = 'completed';
    state.steps[3].status = 'completed';
    state.steps[3].output = { tasks: plan.tasks, execMode: plan.execMode, levels: plan.levels };
    state.steps[4].status = 'awaiting_implementation';
    stateManager.saveRunState(fixture.root, state);

    const next = withCapturedConsole(() => sdwRun.cmdTaskNext({ root: fixture.root, runId: RUN_ID }));
    assert.equal(next.result, 0, `small-work task next succeeds: ${next.output}`);
    assert.match(next.output, /small-work/, 'the next dispatch output names the small-work fallback reason');

    const status = withCapturedConsole(() => sdwRun.cmdStatus({ root: fixture.root, runId: RUN_ID }));
    assert.equal(status.result, 0, `status succeeds: ${status.output}`);
    assert.match(status.output, /small-work/, 'status names the small-work fallback reason');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});
