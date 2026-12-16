'use strict';

// Spec 00162 AC6: while a run executes in turbo mode, Step 3 is skipped and
// the configured `dag` thresholds (dag.maxUnits / dag.maxAcsPerUnit /
// dag.maxFilesPerUnit) are never consulted. The thresholds reach
// generateDagPlan only on the full path; the turbo short path evaluates the
// spec 00142 size guardrail and emits one synthetic task instead.
//
// The turbo skip itself already landed with specs 00142/00143, so these are
// regression pins against a landed behaviour, not TDD reds. Several tests set
// a dag cap so restrictive that the identical spec refuses on the full path;
// the turbo run must still dispatch exactly one task.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execSync } = require('node:child_process');

const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const { installJudgeEnv } = require('./fixtures/judge_env.cjs');
const { canonicalSpec } = require('./fixtures/canonical_spec.cjs');

installJudgeEnv();

const REPO_ROOT = path.resolve(__dirname, '..');
const SDW_RUN_PATH = path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs');
const SPEC_REL = '.sdw/specs/turbo-dag-162.md';
const SLUG = 'turbo-dag-162';

function acLines(count, filesPerAc) {
  return Array.from({ length: count }, (_, i) => {
    const files = (filesPerAc && filesPerAc[i]) || [];
    const named = files.map((file) => `\`${file}\``).join(', ');
    return `- AC${i + 1}: The system shall satisfy criterion ${i + 1}${named ? ` in ${named}` : ''}.`;
  });
}

function buildSpec(acCount, filesPerAc) {
  return [
    '---',
    `slug: ${SLUG}`,
    '---',
    `# ${SLUG}`,
    '',
    'Exercises the turbo short path against configured DAG thresholds. This fixture names a command, persists state, uses git, opens a pull request, and renders a component.',
    '',
    '## Implementation Plan',
    '',
    '## Acceptance Criteria',
    ...acLines(acCount, filesPerAc),
    '',
    '## Definition of Ready (DoR)',
    '',
    '| Readiness Item | Requirement | Verification Method |',
    '|----------------|-------------|---------------------|',
    '| Specification schema | YAML frontmatter and EARS acceptance criteria present | Run validate_spec.cjs in authoring mode |',
    ''
  ].join('\n');
}

function setupRepo(specContent, config) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-162-turbo-dag-'));
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(path.join(root, 'src'), { recursive: true });
  fs.mkdirSync(specsDir, { recursive: true });
  fs.writeFileSync(path.join(specsDir, 'turbo-dag-162.md'), specContent);
  fs.writeFileSync(path.join(root, 'src', 'app.cjs'), '// baseline\n');
  if (config !== undefined) {
    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify(config, null, 2));
  }
  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
  execSync('git add .sdw src', { cwd: root, stdio: 'ignore' });
  execSync('git commit -qm "baseline"', { cwd: root, stdio: 'ignore' });
  return root;
}

function captureLogs(fn) {
  const logs = [];
  const origLog = console.log;
  const origErr = console.error;
  console.log = (...args) => logs.push(args.join(' '));
  console.error = (...args) => logs.push(args.join(' '));
  try {
    return { result: fn(), logs };
  } finally {
    console.log = origLog;
    console.error = origErr;
  }
}

function assertTurboSkipped(state) {
  assert.equal(state.mode, 'turbo', 'the run stays in the turbo mode lock');
  assert.equal(state.steps[3].status, 'skipped', 'Step 3 is skipped in turbo mode');
  assert.equal(state.steps[3].output.reason, 'turbo');
  assert.equal(state.steps[3].output.mode, 'turbo');
  assert.deepEqual(state.dagTasks.map((task) => task.id), ['task-turbo'], 'one synthetic task, no decomposed DAG');
}

function assertNoDagConsultation(logs) {
  const text = logs.join('\n');
  assert.doesNotMatch(text, /split-required/, 'no dag cap refusal may surface in turbo mode');
  assert.doesNotMatch(text, /tasks-needed=\d+ cap=\d+/, 'no dag cap decision may surface in turbo mode');
  assert.doesNotMatch(text, /Complexity: (complex|standard|low)/, 'no full-path complexity analysis may run');
  assert.doesNotMatch(text, /Generated \d+ task\(s\)/, 'no full DAG decomposition may run');
}

// --- Core: a cap that the full path honours must be invisible to turbo ---

test('AC6: a turbo run ignores dag.maxUnits 1, which refuses the same spec on the full path', () => {
  const spec = buildSpec(11);
  const root = setupRepo(spec, { dag: { maxUnits: 1 } });
  try {
    const fullPlan = dagPlanner.generateDagPlan(spec, {
      slug: SLUG, targetRoot: root, targetFiles: [], quiet: true,
      config: { dag: { maxUnits: 1 } }
    });
    assert.equal(fullPlan.complexity.level, 'complex', '11 ACs are complex under the unchanged classifier');
    assert.equal(fullPlan.refused, true, 'the full path consults maxUnits 1 and refuses the 3-unit decomposition');
    assert.equal(fullPlan.tasksNeeded, 3, 'exact needed-unit count under the configured sibling thresholds');
    assert.equal(fullPlan.cap, 1, 'the full path records the configured cap 1');

    const configBytes = fs.readFileSync(path.join(root, '.sdw', 'config.json'));
    const specBytes = fs.readFileSync(path.join(root, SPEC_REL));
    const { result, logs } = captureLogs(() => sdwRun.cmdRun({
      root, specPath: SPEC_REL, turbo: true, segregateTests: false
    }));
    assert.equal(result, 4, 'turbo dispatch pauses like a full run');
    const state = stateManager.findLatestRunState(root);
    assertTurboSkipped(state);
    assert.equal(state.steps[3].output.cap, undefined, 'Step 3 records no dag cap');
    assert.equal(state.steps[3].output.tasksNeeded, undefined, 'Step 3 records no needed-unit count');
    assert.match(logs.join('\n'), /DAG decomposition skipped/);
    assertNoDagConsultation(logs);
    assert.ok(configBytes.equals(fs.readFileSync(path.join(root, '.sdw', 'config.json'))), 'the config file is read-only');
    assert.ok(specBytes.equals(fs.readFileSync(path.join(root, SPEC_REL))), 'the specification is read-only');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC6: a forced turbo run with a 00151-shaped spec decomposes nowhere and never consults the default cap', () => {
  const files = Array.from({ length: 16 }, (_, i) => `src/module${String(i + 1).padStart(2, '0')}.cjs`);
  const filesPerAc = Array.from({ length: 9 }, () => []);
  for (let i = 0; i < 9; i += 1) filesPerAc[i].push(files[i]);
  filesPerAc[8].push(...files.slice(9));
  const spec = buildSpec(9, filesPerAc);
  const root = setupRepo(spec);
  try {
    const defaultPlan = dagPlanner.generateDagPlan(spec, {
      slug: SLUG, targetRoot: root, targetFiles: files, quiet: true
    });
    assert.equal(defaultPlan.refused, true, 'the full path refuses a spec needing 6 units at the default cap 5');
    assert.equal(defaultPlan.cap, 5, 'exact default cap');
    assert.equal(defaultPlan.tasksNeeded, 6, 'exact needed-unit count');

    const { result, logs } = captureLogs(() => sdwRun.cmdRun({
      root, specPath: SPEC_REL, turbo: true, turboForced: true, segregateTests: false
    }));
    assert.equal(result, 4, 'forced turbo still pauses at dispatch');
    const state = stateManager.findLatestRunState(root);
    assertTurboSkipped(state);
    assert.equal(state.steps[3].output.guardrail, 'bypassed', 'the 00142 guardrail is the only size check performed');
    assert.equal(state.steps[3].output.cap, undefined);
    assert.match(logs.join('\n'), /guardrail exceeded/);
    assertNoDagConsultation(logs);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// --- Adversarial sequences: repeated attempts with distinct configurations ---

test('AC6: repeated turbo attempts with distinct dag caps all skip Step 3 without leakage', () => {
  const attempts = [
    { dag: { maxUnits: 1, maxAcsPerUnit: 1, maxFilesPerUnit: 1 }, label: 'cap 1' },
    { dag: { maxUnits: 8, maxAcsPerUnit: 9, maxFilesPerUnit: 7 }, label: 'cap 8' },
    { dag: undefined, label: 'absent dag' }
  ];
  for (const attempt of attempts) {
    const root = setupRepo(buildSpec(11), attempt.dag);
    try {
      const before = attempt.dag ? JSON.stringify(attempt.dag) : null;
      const { result, logs } = captureLogs(() => sdwRun.cmdRun({
        root, specPath: SPEC_REL, turbo: true, segregateTests: false
      }));
      assert.equal(result, 4, `${attempt.label}: turbo dispatches`);
      assertTurboSkipped(stateManager.findLatestRunState(root));
      assertNoDagConsultation(logs);
      if (before !== null) {
        assert.equal(JSON.stringify(attempt.dag), before, `${attempt.label}: the input dag object is not mutated`);
      }
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }
});

test('AC6: failure after completion resumes in turbo without regenerating a full DAG from the dag config', () => {
  const root = setupRepo(buildSpec(3), { dag: { maxUnits: 1 } });
  try {
    const first = captureLogs(() => sdwRun.cmdRun({
      root, specPath: SPEC_REL, turbo: true, segregateTests: false
    }));
    assert.equal(first.result, 4);
    const runId = stateManager.findLatestRunState(root).runId;

    fs.appendFileSync(path.join(root, 'src', 'app.cjs'), '// turbo work\n');
    const evidencePath = path.join(root, `${runId}.evidence.json`);
    fs.writeFileSync(evidencePath, JSON.stringify({
      taskId: 'task-turbo',
      status: 'success',
      acIds: ['AC1', 'AC2', 'AC3'],
      filesChanged: ['src/app.cjs'],
      acEvidence: { AC1: 'src/app.cjs', AC2: 'src/app.cjs::work', AC3: 'src/app.cjs:2' },
      tests: [],
      summary: 'turbo implementation completed'
    }), 'utf8');
    const finished = captureLogs(() => sdwRun.cmdTaskFinish({ root, runId, taskId: 'task-turbo', evidencePath }));
    assert.equal(finished.result, 0, 'the synthetic task completes');

    const failed = stateManager.loadRunState(root, runId);
    failed.status = 'failed';
    failed.steps[8] = { ...(failed.steps[8] || {}), status: 'failed', output: { error: 'step 8 exploded' } };
    stateManager.saveRunState(root, failed);

    const resumed = captureLogs(() => sdwRun.cmdResume({ root, runId }));
    const after = stateManager.loadRunState(root, runId);
    assertTurboSkipped(after, 'failure-after-completion');
    assert.equal(after.steps[3].output.cap, undefined);
    assertNoDagConsultation(resumed.logs);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC6: a legacy turbo record without a dag snapshot marker stays skipped when a restrictive config appears', () => {
  const root = setupRepo(buildSpec(11));
  try {
    const first = captureLogs(() => sdwRun.cmdRun({
      root, specPath: SPEC_REL, turbo: true, segregateTests: false
    }));
    assert.equal(first.result, 4);
    const runId = stateManager.findLatestRunState(root).runId;
    const legacy = stateManager.loadRunState(root, runId);
    assert.ok(legacy.dag, 'the creation snapshot exists before simulating a pre-00162 record');
    delete legacy.dag;
    stateManager.saveRunState(root, legacy);

    // A restrictive config appears after the legacy record was created.
    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({ dag: { maxUnits: 1 } }, null, 2));
    const resumed = captureLogs(() => sdwRun.cmdResume({ root, runId }));
    const after = stateManager.loadRunState(root, runId);
    assertTurboSkipped(after, 'legacy record');
    assert.equal(after.dag, undefined, 'resume does not reintroduce the snapshot on a legacy record');
    assertNoDagConsultation(resumed.logs);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// --- Named consumer outside the spec file: --dry-run plan output ---

test('AC6: the --dry-run consumer names Step 3 as skipped and prints no dag threshold', (t) => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-162-dry-'));
  t.after(() => fs.rmSync(tmpRoot, { recursive: true, force: true }));
  const spec = path.join(tmpRoot, '.sdw', 'specs', '00142-feat-sdw-run-turbo-short-path-skips-dag-.md');
  fs.mkdirSync(path.dirname(spec), { recursive: true });
  fs.writeFileSync(spec, canonicalSpec({
    slug: '00142-feat-sdw-run-turbo-short-path-skips-dag-',
    title: 'Turbo short path fixture',
    acs: Array.from({ length: 18 }, (_, i) => `The system shall satisfy turbo criterion ${i + 1}.`),
  }), 'utf8');
  const logs = [];
  const orig = console.log;
  const origErr = console.error;
  console.log = (...args) => logs.push(args.join(' '));
  console.error = (...args) => logs.push(args.join(' '));
  try {
    const code = sdwRun.printRunDryRunPlan({
      targetRoot: tmpRoot,
      resolvedSpec: spec,
      specSlug: '00142-feat-sdw-run-turbo-short-path-skips-dag-',
      config: { dag: { maxUnits: 1, maxAcsPerUnit: 1, maxFilesPerUnit: 1 } },
      options: { turbo: true }
    });
    assert.equal(code, 0);
  } finally {
    console.log = orig;
    console.error = origErr;
  }
  const text = logs.join('\n');
  assert.match(text, /3 dag_generation \(skipped: turbo\)/);
  assert.match(text, /Mode: turbo/);
  assert.doesNotMatch(text, /split-required|tasks-needed=\d+ cap=\d+/, 'the turbo plan never evaluates a dag cap');
});

test('AC6: sdw_run.cjs keeps every generateDagPlan call behind the !turboMode guard', () => {
  const source = fs.readFileSync(SDW_RUN_PATH, 'utf8');
  const turboBranch = source.match(
    /if \(turboMode && startStep <= 3 && state\.steps\[3\]\.status !== 'completed' && state\.steps\[3\]\.status !== 'skipped'\) \{[\s\S]*?\n  \}\n  if \(dagPlan\) \{/
  );
  assert.ok(turboBranch, 'the turbo Step 3 branch must exist');
  assert.doesNotMatch(turboBranch[0], /generateDagPlan\s*\(/, 'the turbo branch must not call the DAG planner');

  const step4 = source.indexOf('// Step 4: Implementation execution');
  const fullPath = source.slice(turboBranch.index, step4);
  assert.match(fullPath, /&& !turboMode/, 'the full DAG branch is guarded by !turboMode');
  assert.equal(
    (fullPath.match(/generateDagPlan\s*\(/g) || []).length,
    2,
    'both full-path plan calls sit behind the turbo guard'
  );
});
