'use strict';

// Spec 00161 (issue #234), task-4-test lane. AC10: when enableParallelDAG is
// true but worktrees are not effective (--no-worktrees, sandbox, turbo,
// non-git workspace) or worktree creation fails, dispatch falls back to a
// single sequential task and the exact named reason appears on every reporting
// surface: next dispatch output, dag preview (text and --json), Step 3 artifact,
// status, and the run/dry-run console.
//
// TDD-red today: only the sandbox cause is wired through; the other causes
// still emit no fallbackReason, and status, preview, dry-run and the Step 3
// artifact carry no reason at all. No production code is modified here.
// Hermetic: temp git / non-git directories only; no network, no gh.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execSync } = require('node:child_process');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const { installJudgeEnv } = require('./fixtures/judge_env.cjs');
const { canonicalSpec } = require('./fixtures/canonical_spec.cjs');

installJudgeEnv();

const SLUG = 'fixture-ac10';
const SPEC_REL = '.sdw/specs/ac10-fixture.md';
const FILES = ['src/a.cjs', 'src/b.cjs', 'src/c.cjs', 'src/d.cjs', 'src/e.cjs', 'src/f.cjs'];

function buildSpec(acCount, files) {
  const acs = Array.from({ length: acCount }, (_, i) =>
    `- AC${i + 1}: The system shall isolate independent cli state git item${i + 1}.`);
  return [
    '---',
    `slug: ${SLUG}`,
    `title: "${SLUG}"`,
    '---',
    `# ${SLUG}`,
    '',
    'Exercises named sequential fallbacks for parallel DAG dispatch.',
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

function setupProject({ git = true, runId, useWorktrees = true, minAcs, acCount = 12, files = FILES } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00161-ac10-'));
  const spec = buildSpec(acCount, files);
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  fs.writeFileSync(path.join(root, SPEC_REL), spec, 'utf8');
  for (const file of files) {
    fs.mkdirSync(path.join(root, path.dirname(file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), '// baseline\n', 'utf8');
  }
  const config = {
    specsDir: '{projectRoot}/.sdw/specs',
    enableParallelDAG: true,
    useWorktrees,
    implementation: { mode: 'subagent', segregateTests: false, testPatterns: [] },
    dag: { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 },
    ...(minAcs === undefined ? {} : { parallelDagMinAcs: minAcs })
  };
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), `${JSON.stringify(config, null, 2)}\n`, 'utf8');
  if (git) {
    execSync('git init -q', { cwd: root, stdio: 'ignore' });
    execSync('git config user.email test@example.com', { cwd: root, stdio: 'ignore' });
    execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
    execSync('git add -A', { cwd: root, stdio: 'ignore' });
    execSync('git commit -qm baseline', { cwd: root, stdio: 'ignore' });
  }
  return { root, spec, config, runId: runId || `run-ac10-${path.basename(root)}` };
}

function planFor(fixture) {
  return dagPlanner.generateDagPlan(fixture.spec, {
    slug: SLUG,
    targetRoot: fixture.root,
    blueprint: { targetFiles: FILES },
    segregateTests: false,
    enableParallelDAG: true,
    config: fixture.config,
    quiet: true
  });
}

// Park a run at Step 4 with a genuinely co-dispatchable wave so a fallback
// cause is the only thing forcing sequential dispatch.
function setupRun(fixture, worktreeDecision, { turbo = false } = {}) {
  const plan = planFor(fixture);
  assert.notEqual(plan.refused, true, `the disjoint fixture plans cleanly: ${plan.error || ''}`);
  const state = stateManager.createRunState({
    root: fixture.root, specPath: SPEC_REL, slug: SLUG, runId: fixture.runId, overwrite: true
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
  state.useWorktrees = true;
  state.worktreeDecision = worktreeDecision || { effective: true, source: 'parallel-dag' };
  if (turbo) state.mode = 'turbo';
  stateManager.saveRunState(fixture.root, state);
  return { state, plan };
}

function envelopeList(result) {
  if (Array.isArray(result.envelopes)) return result.envelopes;
  return result.envelope ? [result.envelope] : [];
}

function markSandbox(root, runId) {
  const marker = path.join(root, '.sdw', 'sandbox', '.sandbox-marker.json');
  fs.mkdirSync(path.dirname(marker), { recursive: true });
  fs.writeFileSync(marker, `${JSON.stringify({
    sourceRoot: root, sandboxDir: path.join(os.tmpdir(), 'sdw-00161-ac10-sandboxes'),
    runId, branch: 'main', createdAt: new Date().toISOString()
  }, null, 2)}\n`, 'utf8');
}

test('00161 AC10 (red): every worktree-blocked cause collapses to one envelope with its exact reason', () => {
  const cases = [
    {
      label: 'no-worktrees',
      reason: 'no-worktrees',
      decision: { effective: false, source: 'parallel-dag', fallbackReason: 'no-worktrees' },
      options: { noWorktrees: true }
    },
    {
      label: 'no-git',
      reason: 'no-git',
      git: false,
      decision: { effective: false, source: 'parallel-dag', fallbackReason: 'no-git' },
      options: {}
    },
    {
      label: 'worktree-creation-failed',
      reason: 'worktree-branch-collision',
      decision: { effective: true, source: 'parallel-dag' },
      options: { worktrees: true },
      failBranch: true
    },
    {
      label: 'sandbox (control)',
      reason: 'sandbox',
      decision: { effective: false, source: 'parallel-dag', fallbackReason: 'sandbox' },
      options: {},
      sandbox: true
    }
  ];

  for (const entry of cases) {
    const fixture = setupProject({ git: entry.git !== false });
    try {
      const { state, plan } = setupRun(fixture, entry.decision, { turbo: Boolean(entry.turbo) });
      if (entry.sandbox) {
        markSandbox(fixture.root, fixture.runId);
        entry.options._sandbox = { runId: fixture.runId, root: fixture.root, sourceRoot: fixture.root, branch: 'main' };
      }
      if (entry.failBranch) {
        // A pre-existing task branch makes `git worktree add -b` fail, exercising
        // the worktree-creation-failed fallback without touching production code.
        execSync(`git branch task/${fixture.runId}/${plan.tasks[0].id}`, { cwd: fixture.root, stdio: 'ignore' });
      }

      const result = withCapturedConsole(() => sdwRun.dispatchNextTask({
        targetRoot: fixture.root,
        state: stateManager.loadRunState(fixture.root, fixture.runId),
        dagPlan: { tasks: plan.tasks, execMode: plan.execMode },
        specAcs: dagPlanner.parseAcceptanceCriteria(fixture.spec),
        specSlug: SLUG,
        specPath: SPEC_REL,
        options: entry.options,
        config: fixture.config
      }));
      const envelopes = envelopeList(result.result);
      if (entry.failBranch) {
        assert.equal(result.result.ok, false, `${entry.label}: branch collision fails closed`);
        assert.match(result.result.reason, /Worktree branch collision/i,
          `${entry.label}: dispatch names the collision: ${result.result.reason}`);
        assert.equal(envelopes.length, 0, `${entry.label}: no task is dispatched on a collision`);
        continue;
      }
      assert.equal(result.result.ok, true, `${entry.label}: dispatch succeeds: ${result.result.reason || ''}`);
      assert.equal(envelopes.length, 1, `${entry.label}: exactly one task is dispatched`);
      assert.equal(envelopes[0].fallbackReason, entry.reason,
        `${entry.label}: envelope names the exact fallback reason, got ${JSON.stringify(envelopes[0].fallbackReason)}`);
      assert.equal(envelopes[0].worktree, undefined, `${entry.label}: no worktree is bound`);
    } finally {
      fs.rmSync(fixture.root, { recursive: true, force: true });
    }
  }
});

test('00161 AC10 (red): dag preview text and --json name the no-worktrees and no-git reasons', () => {
  const blocked = setupProject({ useWorktrees: false });
  const nonGit = setupProject({ git: false });
  const sandboxed = setupProject({});
  try {
    markSandbox(sandboxed.root, sandboxed.runId);

    for (const [label, fixture, expected] of [
      ['no-worktrees', blocked, 'no-worktrees'],
      ['no-git', nonGit, 'no-git'],
      ['sandbox (control)', sandboxed, 'sandbox']
    ]) {
      const jsonPreview = withCapturedConsole(() => sdwRun.cmdDagPreview({
        root: fixture.root, specPath: SPEC_REL, json: true, noWorktrees: label === 'no-worktrees'
      }));
      assert.equal(jsonPreview.result, 0, `${label}: dag preview --json succeeds: ${jsonPreview.output}`);
      const parsed = JSON.parse(jsonPreview.output.trim());
      assert.equal(parsed.execMode, 'sequential', `${label}: preview resolves to sequential`);
      assert.equal(parsed.fallbackReason, expected,
        `${label}: dag preview --json names the exact reason, got ${JSON.stringify(parsed.fallbackReason)}`);

      const textPreview = withCapturedConsole(() => sdwRun.cmdDagPreview({
        root: fixture.root, specPath: SPEC_REL, noWorktrees: label === 'no-worktrees'
      }));
      assert.equal(textPreview.result, 0, `${label}: dag preview text succeeds: ${textPreview.output}`);
      assert.match(textPreview.output, new RegExp(expected, 'i'),
        `${label}: dag preview text names the reason, got: ${textPreview.output}`);
    }
  } finally {
    for (const fixture of [blocked, nonGit, sandboxed]) {
      fs.rmSync(fixture.root, { recursive: true, force: true });
    }
  }
});

test('00161 AC10 (red): status names the no-worktrees, turbo, and no-git reasons (text and --json)', () => {
  const cases = [
    {
      label: 'no-worktrees',
      reason: 'no-worktrees',
      setup: () => setupProject({ useWorktrees: false }),
      decision: { effective: false, source: 'parallel-dag', fallbackReason: 'no-worktrees' }
    },
    {
      label: 'turbo',
      reason: 'turbo',
      setup: () => setupProject({}),
      decision: { effective: true, source: 'parallel-dag' },
      turbo: true
    },
    {
      label: 'no-git',
      reason: 'no-git',
      setup: () => setupProject({ git: false }),
      decision: { effective: false, source: 'parallel-dag', fallbackReason: 'no-git' }
    }
  ];

  for (const entry of cases) {
    const fixture = entry.setup();
    try {
      setupRun(fixture, entry.decision, { turbo: Boolean(entry.turbo) });
      const text = withCapturedConsole(() => sdwRun.cmdStatus({ root: fixture.root, runId: fixture.runId }));
      assert.equal(text.result, 0, `${entry.label}: status succeeds: ${text.output}`);
      assert.match(text.output, new RegExp(entry.reason, 'i'),
        `${entry.label}: status text names the reason, got: ${text.output}`);

      const json = withCapturedConsole(() => sdwRun.cmdStatus({ root: fixture.root, runId: fixture.runId, json: true }));
      assert.equal(json.result, 0, `${entry.label}: status --json succeeds`);
      assert.match(json.output, new RegExp(entry.reason, 'i'),
        `${entry.label}: status --json names the reason`);
    } finally {
      fs.rmSync(fixture.root, { recursive: true, force: true });
    }
  }
});

test('00161 AC10 (red): run dry-run console names the no-worktrees fallback reason', (t) => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-161-dry-'));
  t.after(() => fs.rmSync(tmpRoot, { recursive: true, force: true }));
  const spec = path.join(tmpRoot, '.sdw', 'specs', '00161-us-234-feat-sdw-run-parallel-dag-dispat.md');
  fs.mkdirSync(path.dirname(spec), { recursive: true });
  fs.writeFileSync(spec, canonicalSpec({
    slug: '00161-us-234-feat-sdw-run-parallel-dag-dispat',
    title: 'Parallel DAG dispatch fixture',
  }), 'utf8');
  const context = {
    targetRoot: tmpRoot,
    resolvedSpec: spec,
    specSlug: '00161-us-234-feat-sdw-run-parallel-dag-dispat',
    config: {
      scoreMin: 9,
      pushDelivery: false,
      scmProvider: 'none',
      useFeatureBranches: false,
      useWorktrees: false,
      enableParallelDAG: true,
      branching: { strategy: 'trunk' },
      implementation: { testPatterns: ['tests/**'] }
    },
    options: { turbo: false, noWorktrees: true, dryRun: true }
  };
  const dry = withCapturedConsole(() => sdwRun.printRunDryRunPlan(context));
  assert.equal(dry.result, 0, `dry-run plan succeeds: ${dry.output}`);
  assert.match(dry.output, /no-worktrees/i,
    `the run/dry-run console names the no-worktrees fallback reason, got: ${dry.output}`);
});

test('00161 AC10 (red): the Step 3 artifact and run state record the no-worktrees fallback reason', () => {
  const fixture = setupProject({ useWorktrees: false, acCount: 4, files: FILES.slice(0, 2) });
  try {
    const run = withCapturedConsole(() => sdwRun.cmdRun({
      root: fixture.root,
      specPath: SPEC_REL,
      unattended: true,
      noWorktrees: true
    }));
    assert.equal(run.result, 4, `run pauses at Step 4 dispatch: ${run.output}`);
    const state = stateManager.findLatestRunState(fixture.root);
    assert.equal(state.steps[3].status, 'completed', 'Step 3 completed');
    assert.match(JSON.stringify(state.steps[3].output || {}), /no-worktrees/i,
      'the Step 3 output records the no-worktrees fallback reason');

    const artifactPath = path.join(fixture.root, state.artifactsDir, `${SLUG}-step-3.md`);
    assert.equal(fs.existsSync(artifactPath), true, `Step 3 artifact exists at ${artifactPath}`);
    const artifact = fs.readFileSync(artifactPath, 'utf8');
    assert.match(artifact, /no-worktrees/i, 'the Step 3 artifact names the no-worktrees fallback reason');
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});
