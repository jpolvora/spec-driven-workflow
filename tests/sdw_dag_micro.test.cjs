'use strict';

// Spec 00097 (issue 47): complexity-gated DAG planning. The classifier
// consumes declared acceptance criteria plus Step 2 blueprint target files
// and emits 1 low unit, 2 standard units, or 3-5 complex units, refusing
// any decomposition that needs more than five units. An execution unit is
// one task, or a test-author plus implementation pair when test
// segregation is enabled.

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const SLUG = '00097-classifier-fixture';
const LEVELS = new Set(['low', 'standard', 'complex']);

const TOUCHPOINT_PHRASES = [
  'The system shall accept cli command input.',
  'The system shall persist state in a json store.',
  'The system shall read a git diff.'
];

function buildSpec(acCount, options = {}) {
  const touchpoints = options.touchpoints || 0;
  const lines = [];
  for (let i = 1; i <= acCount; i += 1) {
    const text = i <= touchpoints
      ? TOUCHPOINT_PHRASES[i - 1]
      : `The system shall handle item${i}.`;
    lines.push(`- AC${i}: ${text}`);
  }
  return [
    '---',
    `slug: ${SLUG}`,
    `title: "${SLUG}"`,
    '---',
    '# Specification',
    '',
    '## Description',
    'Exercises classifier tiers.',
    '',
    '## Acceptance Criteria',
    ...lines,
    ''
  ].join('\n');
}

function declaredAcIds(acCount) {
  return Array.from({ length: acCount }, (_, i) => `AC${i + 1}`);
}

function fileList(count) {
  return Array.from({ length: count }, (_, i) => `src/file${i + 1}.cjs`);
}

function levelOf(complexity) {
  return typeof complexity === 'string' ? complexity : complexity.level;
}

function acsOf(task) {
  return task.coveredAcs || task.acIds || [];
}

function planFor(acCount, options = {}) {
  const files = options.files || [];
  return dagPlanner.generateDagPlan(buildSpec(acCount, options), {
    slug: SLUG,
    blueprint: { targetFiles: files },
    targetRoot: REPO_ROOT,
    segregateTests: Boolean(options.segregateTests)
  });
}

// Groups tasks into execution units: task-1-test and task-1-impl are one
// unit, a lone task-1 is one unit.
function unitsOf(plan) {
  const units = [];
  const byKey = new Map();
  for (const task of plan.tasks) {
    const key = task.id.replace(/-(test|impl)$/, '');
    if (!byKey.has(key)) {
      const unit = { key, tasks: [], acIds: acsOf(task) };
      byKey.set(key, unit);
      units.push(unit);
    }
    byKey.get(key).tasks.push(task);
  }
  return units;
}

function implTasksOf(plan) {
  return plan.tasks.filter((task) => task.role !== 'test_author');
}

function assertSegregatedPairs(units) {
  for (const unit of units) {
    assert.equal(unit.tasks.length, 2, `${unit.key} pairs a test-author with an implementation task`);
    assert.ok(unit.tasks.some((task) => task.role === 'test_author'), `${unit.key} has a test-author task`);
    assert.ok(unit.tasks.some((task) => task.role === 'implementation'), `${unit.key} has an implementation task`);
    for (const task of unit.tasks) {
      assert.deepStrictEqual(acsOf(task), unit.acIds, `${task.id} shares its unit criteria`);
    }
  }
}

test('AC1: every refined specification classifies as low, standard, or complex', () => {
  assert.equal(levelOf(dagPlanner.analyzeComplexity(buildSpec(2))), 'low');
  assert.equal(levelOf(dagPlanner.analyzeComplexity(buildSpec(7))), 'standard');
  assert.equal(levelOf(dagPlanner.analyzeComplexity(buildSpec(12))), 'complex');
  for (const count of [1, 4, 5, 10, 11]) {
    assert.ok(LEVELS.has(levelOf(dagPlanner.analyzeComplexity(buildSpec(count)))), `${count} ACs classify into a tier`);
  }
});

test('AC2: the planner consumes Step 2 blueprint target files', () => {
  const files = fileList(7);
  const plan = planFor(11, { files });

  assert.notEqual(plan.refused, true);
  assert.equal(levelOf(plan.complexity), 'complex');
  const planned = implTasksOf(plan).flatMap((task) => task.targetFiles || []);
  assert.deepStrictEqual(planned, files, 'blueprint files reach the plan in blueprint order');
});

test('AC3: four or fewer acceptance criteria assign low complexity', () => {
  for (const count of [1, 4]) {
    assert.equal(levelOf(dagPlanner.analyzeComplexity(buildSpec(count))), 'low', `${count} ACs are low`);
    assert.equal(levelOf(planFor(count).complexity), 'low', `${count} ACs plan as low`);
  }
});

test('AC4: five to ten acceptance criteria assign standard complexity', () => {
  for (const count of [5, 7, 10]) {
    assert.equal(levelOf(dagPlanner.analyzeComplexity(buildSpec(count))), 'standard', `${count} ACs are standard`);
  }
  assert.equal(levelOf(planFor(10).complexity), 'standard');
});

test('AC5: more than ten acceptance criteria assign complex complexity', () => {
  for (const count of [11, 25]) {
    assert.equal(levelOf(dagPlanner.analyzeComplexity(buildSpec(count))), 'complex', `${count} ACs are complex`);
  }
});

test('AC6: three touchpoints with seven acceptance criteria assign complex complexity', () => {
  const dense = dagPlanner.analyzeComplexity(buildSpec(7, { touchpoints: 3 }));
  assert.ok(dense.touchpoints.length >= 3, 'fixture carries three touchpoints');
  assert.equal(levelOf(dense), 'complex');

  const control = dagPlanner.analyzeComplexity(buildSpec(7, { touchpoints: 2 }));
  assert.equal(levelOf(control), 'standard', 'seven ACs below three touchpoints stay standard');

  const sixDense = dagPlanner.analyzeComplexity(buildSpec(6, { touchpoints: 3 }));
  assert.equal(levelOf(sixDense), 'standard', 'six ACs with three touchpoints stay standard (AC4 band)');
});

test('AC7: low complexity emits exactly one execution unit', () => {
  const direct = planFor(3);
  assert.equal(unitsOf(direct).length, 1);
  assert.equal(direct.totalTasks, 1);

  const segregated = planFor(3, { segregateTests: true });
  const units = unitsOf(segregated);
  assert.equal(units.length, 1);
  assert.equal(segregated.totalTasks, 2);
  assertSegregatedPairs(units);
});

test('AC8: standard complexity emits exactly two foundation-plus-integration units', () => {
  const direct = planFor(7);
  const directUnits = unitsOf(direct);
  assert.equal(levelOf(direct.complexity), 'standard');
  assert.equal(directUnits.length, 2);
  assert.equal(direct.totalTasks, 2);
  assert.deepStrictEqual(directUnits[0].acIds, declaredAcIds(7).slice(0, 4));
  assert.deepStrictEqual(directUnits[1].acIds, declaredAcIds(7).slice(4));

  const segregated = planFor(7, { segregateTests: true });
  const segregatedUnits = unitsOf(segregated);
  assert.equal(segregatedUnits.length, 2);
  assert.equal(segregated.totalTasks, 4);
  assertSegregatedPairs(segregatedUnits);
});

test('AC9: complex complexity emits between three and five execution units', () => {
  assert.equal(unitsOf(planFor(11)).length, 3);
  assert.equal(unitsOf(planFor(25)).length, 5);

  const segregated = planFor(11, { segregateTests: true });
  assert.equal(unitsOf(segregated).length, 3);
  assert.equal(segregated.totalTasks, 6);

  const denseUnits = unitsOf(planFor(7, { touchpoints: 3, files: fileList(9) }));
  assert.ok(denseUnits.length >= 3 && denseUnits.length <= 5, 'touchpoint-complex emits 3-5 units');

  assert.equal(unitsOf(planFor(7, { touchpoints: 3 })).length, 3, 'touchpoint-complex with no files still emits 3 units');
  assert.equal(unitsOf(planFor(7, { touchpoints: 3, files: fileList(3) })).length, 3, 'touchpoint-complex with 3 files still emits 3 units');
  assert.equal(unitsOf(planFor(10, { touchpoints: 3 })).length, 3, 'touchpoint-complex with 10 criteria still emits 3 units');
});

test('AC10: complex units hold criteria in declaration order, at most five each', () => {
  const units = unitsOf(planFor(11));

  assert.deepStrictEqual(units[0].acIds, ['AC1', 'AC2', 'AC3', 'AC4', 'AC5']);
  assert.deepStrictEqual(units[1].acIds, ['AC6', 'AC7', 'AC8', 'AC9', 'AC10']);
  assert.deepStrictEqual(units[2].acIds, ['AC11']);
  for (const unit of units) {
    assert.ok(unit.acIds.length <= 5, `${unit.key} holds at most five criteria`);
  }
});

test('AC11: complex units slice production files by blueprint order, at most three each, remainder to the last', () => {
  const files = fileList(7);
  const expected = [files.slice(0, 3), files.slice(3, 6), files.slice(6)];

  const direct = planFor(11, { files });
  assert.deepStrictEqual(implTasksOf(direct).map((task) => task.targetFiles), expected);

  const segregated = planFor(11, { files, segregateTests: true });
  assert.deepStrictEqual(implTasksOf(segregated).map((task) => task.targetFiles), expected);
  for (const task of implTasksOf(segregated)) {
    assert.ok(task.targetFiles.length <= 3, `${task.id} holds at most three files`);
  }

  const sixFiles = fileList(6);
  assert.deepStrictEqual(
    implTasksOf(planFor(11, { files: sixFiles })).map((task) => task.targetFiles),
    [sixFiles.slice(0, 3), sixFiles.slice(3, 5), sixFiles.slice(5)],
    'six files over three units distribute 3,2,1 with no empty trailing unit'
  );

  const sevenFiles = fileList(7);
  assert.deepStrictEqual(
    implTasksOf(planFor(25, { files: sevenFiles })).map((task) => task.targetFiles),
    [sevenFiles.slice(0, 3), sevenFiles.slice(3, 4), sevenFiles.slice(4, 5), sevenFiles.slice(5, 6), sevenFiles.slice(6)],
    'seven files over five units leave no empty trailing unit'
  );
});

test('AC12: every acceptance criterion is assigned to exactly one execution unit', () => {
  const cases = [
    planFor(3),
    planFor(7, { segregateTests: true }),
    planFor(11, { segregateTests: true })
  ];
  const counts = [3, 7, 11];

  cases.forEach((plan, index) => {
    const assigned = unitsOf(plan).flatMap((unit) => unit.acIds);
    assert.deepStrictEqual(assigned, declaredAcIds(counts[index]), 'unit criteria cover the declaration once, in order');
    assert.equal(new Set(assigned).size, assigned.length, 'no criterion is assigned twice');
  });
});

test('AC13: a decomposition needing more than five units is refused, naming the cap', () => {
  const refused = planFor(26);
  assert.equal(refused.refused, true);
  assert.deepStrictEqual(refused.tasks, []);
  assert.equal(refused.totalTasks, 0);
  assert.match(`${refused.reason || ''} ${refused.error || ''}`, /cap|split|exceed|too-many|maximum/i);

  const atCap = planFor(25);
  assert.notEqual(atCap.refused, true, 'five units fit the cap');
  assert.equal(unitsOf(atCap).length, 5);
});
