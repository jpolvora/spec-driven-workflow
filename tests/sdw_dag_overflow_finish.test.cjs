'use strict';

// Overflow-unit finish regressions (found live in the 00203 run):
// 00202 overflow tasks carry coveredAcs [] and no orderedStepNumber, so the
// evidence validator rejected every finish (empty acIds invalid, any claimed
// AC outside the empty assignment). Overflow units now carry overflowUnit and
// the finish gate treats them like ordered-step units (empty acIds valid).

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const evidenceValidator = require('../skills/sdw-run/scripts/evidence_validator.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');

function buildOverflowSpec() {
  return [
    '---',
    'slug: overflow-finish-fixture',
    'title: "Overflow finish fixture"',
    'type: feature',
    'status: draft',
    '---',
    '',
    '# Overflow finish fixture',
    '',
    '### Goal',
    '',
    'Exercise overflow assignment.',
    '',
    '### Acceptance Criteria',
    '',
    '- AC1: The system shall keep the widget deterministic.',
    '- AC2: The system shall report the widget summary.',
    '',
    '### Exact files and symbols',
    '',
    '- `GLOSSARY.md`: glossary sync.',
    '- `README.md`: readme sync.',
    '- `FEATURES.md`: features sync.',
    '',
  ].join('\n');
}

test('planner flags the overflow unit with overflowUnit and empty coveredAcs', () => {
  const plan = dagPlanner.generateDagPlan(buildOverflowSpec(), {
    slug: 'overflow-finish-fixture',
    blueprint: { targetFiles: ['skills/sdw-config/scripts/sdw_config.cjs'] },
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true,
    dag: { maxUnits: 4, maxAcsPerUnit: 5, maxFilesPerUnit: 3 },
  });
  assert.notEqual(plan.reason, 'split-required', `expected an overflow task, got refusal: ${plan.reason}`);
  const overflow = (plan.tasks || []).find((task) => task.overflowUnit === true);
  assert.ok(overflow, 'an overflowUnit task must exist');
  assert.deepEqual(overflow.coveredAcs, []);
  assert.ok((overflow.targetFiles || []).length > 0, 'overflow unit carries declared Exact files');
});

test('evidence validator accepts empty acIds for overflow finishes (sentinel orderedStepNumber)', () => {
  const evidence = {
    taskId: 'task-9-impl',
    status: 'success',
    acIds: [],
    filesChanged: ['package.json'],
    tests: [{ name: 'fixture', status: 'passed', command: 'node --check package.json', result: 'exit 0' }],
    summary: 'Overflow unit applied declared Exact files.',
  };
  const overflowResult = evidenceValidator.validateEvidence(evidence, {
    expectedTaskId: 'task-9-impl',
    specAcs: ['AC1'],
    assignedAcIds: [],
    orderedStepNumber: 0,
    projectRoot: REPO_ROOT,
  });
  assert.equal(overflowResult.valid, true, overflowResult.errors.join('; '));

  const plainResult = evidenceValidator.validateEvidence(evidence, {
    expectedTaskId: 'task-9-impl',
    specAcs: ['AC1'],
    assignedAcIds: [],
    projectRoot: REPO_ROOT,
  });
  assert.equal(plainResult.valid, false, 'non-overflow empty acIds must stay fail-closed');
});
