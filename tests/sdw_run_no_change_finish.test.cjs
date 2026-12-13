'use strict';

// Spec 00123-us-174-retro-retro-105-allow-no-change (issue #174, retro RETRO-105)
// `task finish` must accept an explicit no-change completion for a non-refine
// task when the evidence records `filesChanged: []` plus a non-empty
// reason/summary stating the criteria were already satisfied (verified by
// named tests). Genuine failures still fail closed.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const { validateEvidence } = require('../skills/sdw-run/scripts/evidence_validator.cjs');

const ROOT = path.resolve(__dirname, '..');

function noChangeEvidence(overrides = {}) {
  return {
    taskId: 'task-2-impl',
    status: 'success',
    acIds: ['AC1'],
    filesChanged: [],
    noChange: true,
    noChangeReason: 'AC1 criteria were already satisfied by task-1-impl; verified by tests/sdw_run_evidence_schema.test.cjs',
    tests: [
      { name: 'AC1 already satisfied', status: 'passed', command: 'node --test tests/sdw_run_evidence_schema.test.cjs', result: 'exit 0' }
    ],
    summary: 'No production change needed: criteria already satisfied, verified by named tests.',
    ...overrides
  };
}

function validate(evidence, overrides = {}) {
  return validateEvidence(evidence, {
    expectedTaskId: 'task-2-impl',
    specAcs: ['AC1'],
    assignedAcIds: ['AC1'],
    projectRoot: ROOT,
    taskRole: 'implementation',
    ...overrides
  });
}

test('accepts no-change completion with reason and named tests for non-refine task', () => {
  const result = validate(noChangeEvidence());
  assert.deepEqual(result.errors, [], `unexpected errors: ${result.errors.join('; ')}`);
  assert.equal(result.valid, true, 'no-change evidence must validate for a non-refine (implementation) task');
});

test('rejects empty filesChanged without a no-change reason (exact fallback message)', () => {
  const result = validate(noChangeEvidence({ noChange: false, noChangeReason: undefined }));
  assert.equal(result.valid, false, 'empty filesChanged without no-change marker must fail closed');
  assert.ok(
    result.errors.includes('"filesChanged" must be a non-empty array of project-relative file paths.'),
    `expected the exact legacy fallback error, got: ${JSON.stringify(result.errors)}`
  );
});

test('rejects no-change completion with empty reason (reason required)', () => {
  const result = validate(noChangeEvidence({ noChangeReason: '   ', summary: 'No change.' }));
  assert.equal(result.valid, false, 'no-change without a non-empty reason must be rejected');
  assert.ok(
    result.errors.some((e) => /noChangeReason|reason/i.test(e)),
    `expected a reason-required error, got: ${JSON.stringify(result.errors)}`
  );
});

test('rejects no-change completion with no named tests (verification still required)', () => {
  const result = validate(noChangeEvidence({ tests: [] }));
  assert.equal(result.valid, false, 'no-change must still name the verifying tests');
  assert.ok(
    result.errors.some((e) => /test/i.test(e)),
    `expected a tests-required error, got: ${JSON.stringify(result.errors)}`
  );
});

test('failure-after-completion: non-success status still fails closed even with no-change', () => {
  const result = validate(noChangeEvidence({ status: 'failed' }));
  assert.equal(result.valid, false, 'failed evidence must never finish a task, no-change or not');
});

test('legacy records predating the no-change marker still validate unchanged', () => {
  const legacy = {
    taskId: 'task-2-impl',
    status: 'success',
    acIds: ['AC1'],
    filesChanged: ['package.json'],
    summary: 'regular change'
  };
  const result = validate(legacy);
  assert.deepEqual(result.errors, [], `legacy evidence must stay valid: ${result.errors.join('; ')}`);
  assert.equal(result.valid, true);
});

// Consumer-derived contract (named consumer: `task finish` in
// skills/sdw-run/scripts/sdw_run.cjs, outside the spec's own files): the
// finish handler must compute the empty-files allowance not only from
// refineMode but also from the evidence's explicit no-change record.
test('consumer contract: task finish allowance considers refineMode and no-change evidence', () => {
  const source = fs.readFileSync(
    path.join(ROOT, 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs'),
    'utf8'
  );
  assert.match(
    source,
    /allowEmptyFilesChanged\s*:[^;\n]*refineMode/,
    'task finish passes allowEmptyFilesChanged from refineMode'
  );
  assert.match(
    source,
    /noChange/i,
    'task finish wires the no-change allowance (evidence.noChange) into evidence validation'
  );
});
