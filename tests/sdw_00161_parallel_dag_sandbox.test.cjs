'use strict';

// Spec 00161 (issue #234), task-3-test lane. AC8:
//   Under --sandbox with enableParallelDAG:true the Step 4 dispatcher must
//   dispatch sequentially (execMode sequential, reason sandbox), exactly as
//   when the key is false. No parallel worktree may be created.
//
// Hermetic: every case builds its own temp git repository; sandbox state is a
// local marker file. No network, no gh, no production code is modified here.
// TDD-red today: dispatch is already sequential under a sandbox, but no
// surface resolves/reports execMode:sequential with reason sandbox (the planner
// still reads enableParallelDAG:true and reports parallel).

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

installJudgeEnv();

const SLUG = 'fixture-ac8';
const RUN_ID = 'run-ac8-fixed';
const SPEC_REL = '.sdw/specs/ac8-fixture.md';
const MARKER_REL = '.sdw/sandbox/.sandbox-marker.json';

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
    'Exercises sandbox sequential forcing with the parallel DAG key enabled.',
    '',
    '## Target Files',
    ...files.map((file) => `- \`${file}\``),
    '',
    '## Acceptance Criteria',
    ...acs,
    ''
  ].join('\n');
}

function setupFixture(enableParallelDAG) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00161-ac8-'));
  const files = Array.from({ length: 6 }, (_, i) => `src/file${i + 1}.cjs`);
  const spec = buildSpec(9, files);
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  fs.writeFileSync(path.join(root, SPEC_REL), spec, 'utf8');
  for (const file of files) {
    fs.mkdirSync(path.join(root, path.dirname(file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), '// baseline\n', 'utf8');
  }
  const config = {
    specsDir: '{projectRoot}/.sdw/specs',
    enableParallelDAG,
    useWorktrees: true,
    implementation: { mode: 'subagent', segregateTests: false, testPatterns: [] },
    dag: { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 }
  };
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), `${JSON.stringify(config, null, 2)}\n`, 'utf8');

  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email test@example.com', { cwd: root, stdio: 'ignore' });
  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
  execSync('git add -A', { cwd: root, stdio: 'ignore' });
  execSync('git commit -qm baseline', { cwd: root, stdio: 'ignore' });

  const loaded = sdwRun.loadProjectConfig(root, {});
  const plan = dagPlanner.generateDagPlan(spec, {
    slug: SLUG,
    blueprint: { targetFiles: files },
    targetRoot: root,
    segregateTests: false,
    config: loaded,
    quiet: true
  });
  assert.notEqual(plan.refused, true, `the disjoint fixture must plan cleanly: ${plan.error || ''}`);

  const state = stateManager.createRunState({
    root, specPath: SPEC_REL, slug: SLUG, runId: RUN_ID, overwrite: true
  });
  state.specPath = SPEC_REL;
  state.status = 'paused';
  state.currentStep = 4;
  state.dagTasks = plan.tasks;
  state.steps[1].status = 'completed';
  state.steps[2].status = 'completed';
  state.steps[3].status = 'completed';
  state.steps[3].output = { tasks: plan.tasks, execMode: plan.execMode, levels: plan.levels };
  state.steps[4].status = 'awaiting_implementation';
  // Worktrees would be effective outside a sandbox; the sandbox must override
  // this so a parallel wave collapses to one sequential dispatch.
  state.worktreeDecision = { effective: true, source: 'parallel-dag' };
  state.useWorktrees = true;
  stateManager.saveRunState(root, state);

  return { root, spec, config, plan, stateFile: stateManager.getStateFilePath(root, RUN_ID) };
}

function writeConfig(root, config) {
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), `${JSON.stringify(config, null, 2)}\n`, 'utf8');
}

function markSandbox(root) {
  const markerAbs = path.join(root, MARKER_REL);
  fs.mkdirSync(path.dirname(markerAbs), { recursive: true });
  fs.writeFileSync(markerAbs, `${JSON.stringify({
    sourceRoot: root, sandboxDir: path.join(os.tmpdir(), 'sdw-00161-ac8-sandboxes'),
    runId: RUN_ID, branch: 'main', createdAt: new Date().toISOString()
  }, null, 2)}\n`, 'utf8');
}

function envelopeList(result) {
  if (Array.isArray(result.envelopes)) return result.envelopes;
  return result.envelope ? [result.envelope] : [];
}

// ------------------------------------------------------ dispatch surface ---

test('00161 AC8: sandbox forces one sequential dispatch with enableParallelDAG true, identical to false', () => {
  const enabled = setupFixture(true);
  const disabled = setupFixture(false);
  try {
    const sandboxMeta = { runId: RUN_ID, root: enabled.root, branch: 'main', sourceRoot: enabled.root };
    const enabledResult = sdwRun.dispatchNextTask({
      targetRoot: enabled.root,
      state: stateManager.loadRunState(enabled.root, RUN_ID),
      dagPlan: { tasks: enabled.plan.tasks, execMode: enabled.plan.execMode },
      specAcs: dagPlanner.parseAcceptanceCriteria(enabled.spec),
      specSlug: SLUG,
      specPath: SPEC_REL,
      options: { _sandbox: sandboxMeta },
      config: enabled.config
    });
    const disabledResult = sdwRun.dispatchNextTask({
      targetRoot: disabled.root,
      state: stateManager.loadRunState(disabled.root, RUN_ID),
      dagPlan: { tasks: disabled.plan.tasks, execMode: disabled.plan.execMode },
      specAcs: dagPlanner.parseAcceptanceCriteria(disabled.spec),
      specSlug: SLUG,
      specPath: SPEC_REL,
      options: { _sandbox: { ...sandboxMeta, root: disabled.root, sourceRoot: disabled.root } },
      config: disabled.config
    });

    assert.equal(enabledResult.ok, true, `sandboxed enabled dispatch succeeds: ${enabledResult.reason || ''}`);
    assert.equal(disabledResult.ok, true, `sandboxed disabled dispatch succeeds: ${disabledResult.reason || ''}`);
    const enabledEnvelopes = envelopeList(enabledResult);
    const disabledEnvelopes = envelopeList(disabledResult);
    assert.equal(enabledEnvelopes.length, 1, 'sandbox with the key on emits exactly one envelope');
    assert.equal(disabledEnvelopes.length, 1, 'sandbox with the key off emits exactly one envelope');
    assert.equal(enabledEnvelopes[0].taskId, disabledEnvelopes[0].taskId, 'the same single task is dispatched');
    assert.equal(enabledEnvelopes[0].worktree, undefined, 'no worktree is bound under a sandbox');
    assert.equal(disabledEnvelopes[0].worktree, undefined, 'no worktree is bound with the key off');
    for (const root of [enabled.root, disabled.root]) {
      assert.equal(
        fs.existsSync(path.join(root, '.sdw', 'worktrees')),
        false,
        'sandboxed dispatch creates no parallel worktree'
      );
    }
  } finally {
    fs.rmSync(enabled.root, { recursive: true, force: true });
    fs.rmSync(disabled.root, { recursive: true, force: true });
  }
});

// ------------------------------------------------------ reporting surface ---

test('00161 AC8 (red): sandboxed dag preview --json resolves execMode sequential with reason sandbox', () => {
  const enabled = setupFixture(true);
  const disabled = setupFixture(false);
  try {
    markSandbox(enabled.root);
    markSandbox(disabled.root);

    const disabledPreview = withCapturedConsole(() => sdwRun.cmdDagPreview({
      root: disabled.root, specPath: SPEC_REL, json: true
    }));
    assert.equal(disabledPreview.result, 0, `disabled sandbox preview succeeds: ${disabledPreview.output}`);
    const disabledParsed = JSON.parse(disabledPreview.output.trim());
    assert.equal(disabledParsed.execMode, 'sequential', 'the key-off sandbox preview is sequential');

    const enabledPreview = withCapturedConsole(() => sdwRun.cmdDagPreview({
      root: enabled.root, specPath: SPEC_REL, json: true
    }));
    assert.equal(enabledPreview.result, 0, `enabled sandbox preview succeeds: ${enabledPreview.output}`);
    const parsed = JSON.parse(enabledPreview.output.trim());
    assert.equal(
      parsed.execMode,
      'sequential',
      `the key-on sandbox preview resolves the same sequential execMode (got ${parsed.execMode})`
    );
    const reason = parsed.fallbackReason !== undefined ? parsed.fallbackReason : parsed.reason;
    assert.match(
      String(reason || ''),
      /sandbox/i,
      'the sandbox fallback reason is reported in dag preview --json'
    );
  } finally {
    fs.rmSync(enabled.root, { recursive: true, force: true });
    fs.rmSync(disabled.root, { recursive: true, force: true });
  }
});

test('00161 AC8 (red): task next under --sandbox names the sandbox fallback reason', () => {
  const fixture = setupFixture(true);
  try {
    markSandbox(fixture.root);
    const next = withCapturedConsole(() => sdwRun.cmdTaskNext({
      root: fixture.root, runId: RUN_ID
    }));
    assert.equal(next.result, 0, `sandboxed task next succeeds: ${next.output}`);
    assert.match(
      next.output,
      /fallback[^\n]*sandbox|reason[^\n]*sandbox|execMode[^\n]*sequential[^\n]*sandbox/i,
      `the next dispatch output names the sandbox fallback reason: ${next.output}`
    );
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});
