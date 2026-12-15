'use strict';

// Spec 00162 AC1-AC2: configurable DAG decomposition thresholds.
// AC1 pins today's behaviour while the `dag` config object is absent: a
// 5-unit cap, at most 5 acceptance criteria and 3 production files per
// complex unit, and the exact `split-required ... cap=5` refusal.
// AC2 asserts that a configured `dag.maxUnits` above 5 lets the planner emit
// that many units, and that any remaining refusal names the configured cap.
// Written against the not-yet-implemented config plumbing, so the AC2 cases
// fail (TDD red) until the planner consumes the resolved thresholds.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const SLUG = '00162-dag-max-units-fixture';
const SDW_RUN = path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs');

function acLines(count) {
  const lines = [];
  for (let i = 1; i <= count; i += 1) {
    lines.push(`- AC${i}: The system shall satisfy fixture criterion ${i}.`);
  }
  return lines;
}

function prodFiles(count) {
  const files = [];
  for (let i = 1; i <= count; i += 1) {
    files.push(`src/module${String(i).padStart(2, '0')}.cjs`);
  }
  return files;
}

// ACs plus three touchpoints (command, state, git, pull request, component)
// make >=7 ACs 'complex' under the unchanged classifier. No backticked paths
// appear in the criteria, so only opts.targetFiles seeds production files.
function buildSpec(acCount) {
  return [
    '---',
    `slug: ${SLUG}`,
    'title: "fixture for configurable DAG thresholds"',
    '---',
    '# Specification',
    '',
    '## Acceptance Criteria',
    ...acLines(acCount),
    '',
    '## Body',
    'This fixture names a command, persists state, uses git, opens a pull request, and renders a component.'
  ].join('\n');
}

function runPlan({ acs, files, dag }) {
  const opts = {
    slug: SLUG,
    targetRoot: REPO_ROOT,
    targetFiles: prodFiles(files),
    segregateTests: false,
    quiet: true
  };
  if (dag !== undefined) {
    // Mirror the production call site (sdw_run.cjs passes the resolved config
    // object). The top-level alias and scalar keys make the assertion about
    // behaviour, not about one particular option-plumbing shape.
    opts.config = { dag };
    opts.dag = dag;
    if (Number.isInteger(dag.maxUnits)) opts.maxUnits = dag.maxUnits;
    if (Number.isInteger(dag.maxAcsPerUnit)) opts.maxAcsPerUnit = dag.maxAcsPerUnit;
    if (Number.isInteger(dag.maxFilesPerUnit)) opts.maxFilesPerUnit = dag.maxFilesPerUnit;
  }
  return dagPlanner.generateDagPlan(buildSpec(acs), opts);
}

// --- AC1: defaults while dag is absent ---

test('AC1: dag absent makes a 9-AC/16-file complex spec refuse at the exact default cap 5', () => {
  const plan = runPlan({ acs: 9, files: 16 });

  assert.equal(plan.complexity.level, 'complex');
  assert.equal(plan.refused, true);
  assert.equal(plan.reason, 'cap-exceeded');
  assert.equal(plan.tasksNeeded, 6, 'ceil(16/3) drives six needed units');
  assert.equal(plan.cap, 5, 'exact fallback cap when dag is absent');
  assert.match(plan.error, /^split-required tasks-needed=6 cap=5\b/);
  assert.ok(plan.error.includes('cap=5'), 'refusal must name the hardcoded default cap');
  assert.ok(!plan.error.includes('cap=8'), 'no configured cap may leak when dag is absent');
  assert.match(plan.declaration, /split the specification/i, 'refusal still declares the split path');
  assert.equal(plan.totalTasks, 0);
  assert.equal(plan.splitProposal.length, 2, 'split proposal is still emitted');
  for (const entry of plan.splitProposal) {
    assert.ok(entry.slug.startsWith(SLUG), 'split proposal names the spec slug');
    assert.ok(entry.acIds.length > 0 && entry.targetFiles.length > 0, 'split proposal halves ACs and files');
  }
});

test('AC1: dag absent chunks a 13-AC/6-file complex spec into at most 5 ACs and 3 files per unit', () => {
  const plan = runPlan({ acs: 13, files: 6 });

  assert.ok(!plan.refused, `expected decomposition, got: ${plan.error}`);
  assert.equal(plan.complexity.level, 'complex');
  assert.equal(plan.taskCount, 3);
  assert.equal(plan.totalTasks, 3);
  assert.deepEqual(plan.tasks.map((task) => task.coveredAcs.length), [5, 5, 3], 'exact default AC chunking');
  assert.deepEqual(plan.tasks.map((task) => task.targetFiles.length), [3, 2, 1], 'exact default file chunking');
  for (const task of plan.tasks) {
    assert.ok(task.coveredAcs.length <= 5, 'no complex unit may carry more than 5 ACs at defaults');
    assert.ok(task.targetFiles.length <= 3, 'no complex unit may carry more than 3 production files at defaults');
  }
  assert.equal(plan.fileDisjointness.disjoint, true, 'default complex units slice files disjointly');
});

test('AC1: dag absent keeps the 3-unit floor when production files are zero (degenerate input)', () => {
  const plan = runPlan({ acs: 11, files: 0 });

  assert.ok(!plan.refused, `expected decomposition, got: ${plan.error}`);
  assert.equal(plan.complexity.level, 'complex', '11 ACs are complex via the >10 cutoff');
  assert.equal(plan.taskCount, 3, 'exact max(3, ...) floor with zero files');
  assert.deepEqual(plan.tasks.map((task) => task.coveredAcs.length), [5, 5, 1]);
  assert.deepEqual(plan.tasks.map((task) => task.targetFiles.length), [0, 0, 0]);
});

// --- AC2: configured maxUnits ---

test('AC2: dag.maxUnits 8 decomposes a spec needing 6 units instead of refusing', () => {
  const plan = runPlan({ acs: 9, files: 16, dag: { maxUnits: 8 } });

  assert.ok(!plan.refused, `config cap 8 must admit 6 units, got: ${plan.error}`);
  assert.equal(plan.taskCount, 6, 'the configured cap raises the unit count ceiling');
  assert.equal(plan.totalTasks, 6);
  assert.deepEqual(plan.tasks.map((task) => task.targetFiles.length), [3, 3, 3, 3, 3, 1]);
  for (const task of plan.tasks) {
    assert.ok(task.targetFiles.length <= 3, 'sibling thresholds stay at their defaults');
  }
});

test('AC2: with dag.maxUnits 6 a 7-unit spec still refuses and names the configured cap 6', () => {
  const plan = runPlan({ acs: 9, files: 21, dag: { maxUnits: 6 } });

  assert.equal(plan.refused, true, 'beyond the configured cap the split-required refusal remains');
  assert.equal(plan.tasksNeeded, 7, 'ceil(21/3) drives seven needed units');
  assert.equal(plan.cap, 6, 'recorded cap is the configured value, not 5');
  assert.match(plan.error, /^split-required tasks-needed=7 cap=6\b/);
  assert.ok(!plan.error.includes('cap=5'), 'refusal must not name the old hardcoded cap');
  assert.equal(plan.splitProposal.length, 2, 'split proposal still accompanies an over-cap refusal');
});

test('AC2: repeated planning reflects the current configured cap (refuse at 5, decompose at 8, refuse at 5)', () => {
  const first = runPlan({ acs: 9, files: 16 });
  assert.equal(first.refused, true, 'first attempt at the default cap refuses');
  assert.equal(first.cap, 5);

  const raised = runPlan({ acs: 9, files: 16, dag: { maxUnits: 8 } });
  assert.ok(!raised.refused, 'raising the cap makes the same spec decompose on the next attempt');
  assert.equal(raised.taskCount, 6);

  const lowered = runPlan({ acs: 9, files: 16 });
  assert.equal(lowered.refused, true, 'failure after success: reverting to the default cap refuses again');
  assert.equal(lowered.cap, 5);
  assert.ok(!lowered.error.includes('cap=8'), 'a later default refusal must not leak the earlier configured cap');
});

// --- Named producer/consumer (invariant sweep): the resolved config must be
// able to reach generateDagPlan at the sdw_run.cjs call site. ---

test('AC2: sdw_run.cjs passes the resolved config into generateDagPlan so dag thresholds reach the planner', () => {
  const source = fs.readFileSync(SDW_RUN, 'utf8');
  assert.match(
    source,
    /generateDagPlan\([^)]*\bconfig\b[^)]*\)/,
    'the Step 3 producer must forward config (which carries dag) into generateDagPlan'
  );
});
