'use strict';

// Spec 00162 AC5: the resolved `dag` thresholds are snapshotted into run state
// at creation, reused on resume, and read as 5 / 5 / 3 for legacy run states
// and configs without a `dag` object. The snapshot follows the exact
// state.mode / state.verification precedent in sdw-run: state_manager owns the
// persisted field, sdw_run.cjs resolves and forwards it at creation and reads
// it back on resume instead of the live config.
//
// Written against the not-yet-implemented snapshot plumbing: the config-level
// default cases are green (landed with the config schema work), while the
// run-state snapshot / resume cases are intentional TDD reds.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const SDW_RUN = path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs');
const DEFAULT_DAG = Object.freeze({ maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 });

function makeRepo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-162-dag-state-'));
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  fs.mkdirSync(path.join(root, '.sdw', 'state'), { recursive: true });
  return root;
}

function writeConfig(root, config) {
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify(config, null, 2));
}

function stateBytes(root, runId) {
  return fs.readFileSync(stateManager.getStateFilePath(root, runId));
}

function captureConsole(fn) {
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

// --- Creation: the snapshot field, exact shape, round-trip, and defaults ---

test('AC5: createRunState snapshots explicit dag thresholds verbatim and survives a state round-trip', () => {
  const root = makeRepo();
  try {
    const dag = { maxUnits: 8, maxAcsPerUnit: 4, maxFilesPerUnit: 2 };
    const state = stateManager.createRunState({
      root,
      specPath: '.sdw/specs/snapshot-162.md',
      slug: 'snapshot-162',
      dag
    });
    assert.deepStrictEqual(
      state.dag,
      dag,
      'resolved dag thresholds must be snapshotted verbatim into run state at creation'
    );
    const reloaded = stateManager.loadRunState(root, state.runId);
    assert.deepStrictEqual(
      reloaded.dag,
      dag,
      'the dag snapshot must survive a state round-trip (resume reads the persisted field)'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC5: an absent dag object reads the exact 5 / 5 / 3 defaults in config and run state', () => {
  const root = makeRepo();
  try {
    writeConfig(root, { specsDir: '{projectRoot}/.sdw/specs' });
    const config = sdwRun.loadProjectConfig(root, {});
    assert.deepStrictEqual(
      config.dag,
      { ...DEFAULT_DAG },
      'a config without a dag object must resolve to exactly 5 / 5 / 3'
    );
    // Named producer outside the spec file: the planner and sdw-run must both
    // pin the exact fallback, not merely differ from a wrong outcome.
    assert.deepStrictEqual(
      dagPlanner.resolveDagThresholds({}),
      { ...DEFAULT_DAG },
      'resolveDagThresholds with no dag must return exactly 5 / 5 / 3'
    );
    assert.deepStrictEqual(
      dagPlanner.resolveDagThresholds({ config: {} }),
      { ...DEFAULT_DAG },
      'resolveDagThresholds with an empty config must return exactly 5 / 5 / 3'
    );

    const state = stateManager.createRunState({
      root,
      specPath: '.sdw/specs/no-dag-162.md',
      slug: 'no-dag-162'
    });
    assert.deepStrictEqual(
      state.dag,
      { ...DEFAULT_DAG },
      'a run state created without dag thresholds must read the exact 5 / 5 / 3 defaults'
    );
    assert.equal(state.dag.maxUnits, 5, 'legacy maxUnits must be exactly 5');
    assert.equal(state.dag.maxAcsPerUnit, 5, 'legacy maxAcsPerUnit must be exactly 5');
    assert.equal(state.dag.maxFilesPerUnit, 3, 'legacy maxFilesPerUnit must be exactly 3');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC5: a partial dag snapshot keeps sibling defaults instead of erasing them', () => {
  const root = makeRepo();
  try {
    const unitsOnly = stateManager.createRunState({
      root,
      specPath: '.sdw/specs/partial-a-162.md',
      slug: 'partial-a-162',
      dag: { maxUnits: 8 }
    });
    assert.deepStrictEqual(
      unitsOnly.dag,
      { maxUnits: 8, maxAcsPerUnit: 5, maxFilesPerUnit: 3 },
      'a partial dag with only maxUnits must keep the exact sibling defaults'
    );

    const filesOnly = stateManager.createRunState({
      root,
      specPath: '.sdw/specs/partial-b-162.md',
      slug: 'partial-b-162',
      dag: { maxFilesPerUnit: 2 }
    });
    assert.deepStrictEqual(
      filesOnly.dag,
      { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 2 },
      'a partial dag with only maxFilesPerUnit must keep the exact sibling defaults'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// --- Adversarial sequences: repeated attempts, failure after success, read-only input ---

test('AC5: repeated attempts keep distinct snapshots and a later default attempt reads 5 / 5 / 3 without leakage', () => {
  const root = makeRepo();
  try {
    const dag = { maxUnits: 8, maxAcsPerUnit: 2, maxFilesPerUnit: 1 };
    const before = JSON.stringify(dag);

    const first = stateManager.createRunState({
      root, specPath: '.sdw/specs/attempt-a.md', slug: 'attempt-a-162', dag
    });
    assert.deepStrictEqual(first.dag, dag, 'attempt 1 must snapshot its own thresholds');
    assert.equal(JSON.stringify(dag), before, 'snapshot creation must not mutate the input config object');

    const second = stateManager.createRunState({
      root, specPath: '.sdw/specs/attempt-b.md', slug: 'attempt-b-162', dag: { maxUnits: 6 }
    });
    assert.deepStrictEqual(
      second.dag,
      { maxUnits: 6, maxAcsPerUnit: 5, maxFilesPerUnit: 3 },
      'attempt 2 must carry its own cap and fall back on siblings'
    );

    // Failure after success: dropping the config back to no dag must not leak
    // the earlier configured values into the next created snapshot.
    const third = stateManager.createRunState({
      root, specPath: '.sdw/specs/attempt-c.md', slug: 'attempt-c-162'
    });
    assert.deepStrictEqual(
      third.dag,
      { ...DEFAULT_DAG },
      'the third attempt must read exactly 5 / 5 / 3 after a configured success'
    );
    assert.ok(!JSON.stringify(third.dag).includes('"maxUnits":8'), 'no earlier configured cap may leak');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC5: a persisted creation snapshot is unchanged by later config edits on resumed runs', () => {
  const root = makeRepo();
  try {
    const dag = { maxUnits: 8, maxAcsPerUnit: 4, maxFilesPerUnit: 2 };
    const state = stateManager.createRunState({
      root, specPath: '.sdw/specs/resume-162.md', slug: 'resume-162', dag
    });
    assert.deepStrictEqual(state.dag, dag, 'creation must record the configured snapshot');

    // Success, then two distinct later config edits; resume reloads state, so
    // neither edit may rewrite the persisted snapshot.
    for (const edited of [{ maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 }, { maxUnits: 10, maxAcsPerUnit: 9, maxFilesPerUnit: 8 }]) {
      writeConfig(root, { specsDir: '{projectRoot}/.sdw/specs', dag: edited });
      const resumed = stateManager.loadRunState(root, state.runId);
      assert.deepStrictEqual(
        resumed.dag,
        dag,
        'resume must reuse the creation snapshot, not the live config'
      );
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC5: a legacy run state without a dag marker resumes read-only', () => {
  const root = makeRepo();
  try {
    const state = stateManager.createRunState({
      root, specPath: '.sdw/specs/legacy-162.md', slug: 'legacy-162'
    });
    // Simulate a pre-00162 record: strip any dag snapshot and persist it.
    const legacy = stateManager.loadRunState(root, state.runId);
    delete legacy.dag;
    stateManager.saveRunState(root, legacy);
    const before = stateBytes(root, state.runId);

    const { result, logs } = captureConsole(
      () => sdwRun.cmdResume({ root, runId: state.runId, fullTests: true })
    );
    assert.equal(result, 1, 'a conflicting --full-tests resume on a legacy record must exit non-zero');
    assert.match(logs.join('\n'), /full-tests/, 'the refusal must name the --full-tests flag');
    assert.ok(
      stateBytes(root, state.runId).equals(before),
      'resuming a legacy record must leave the state file byte-identical'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// --- Named producer / consumer wiring in sdw-run.cjs ---

test('AC5: named producer sdw_run.cjs forwards a dag snapshot into createRunState at run creation', () => {
  const source = fs.readFileSync(SDW_RUN, 'utf8');
  const creation = source.match(/createRunState\(\{[\s\S]{0,1500}?\}\)/);
  assert.ok(creation, 'run creation must call stateManager.createRunState');
  assert.match(
    creation[0],
    /\bdag\s*:/,
    'the createRunState call must pass the resolved dag thresholds as a snapshot'
  );
});

test('AC5: named consumer sdw_run.cjs reads the persisted dag snapshot on resume', () => {
  const source = fs.readFileSync(SDW_RUN, 'utf8');
  assert.match(
    source,
    /\b(?:state\.dag|recordedDagOf|dagSnapshotOf|dagSnapshotFromState)\b/,
    'the resume path must read dag thresholds from the persisted run state snapshot, not live config'
  );
});
