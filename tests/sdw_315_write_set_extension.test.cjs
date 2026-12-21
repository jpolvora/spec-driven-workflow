'use strict';

// Spec 00196 AC12 backfill: pins the shipped 00194 behavior (spec
// 00194-us-315-sdw-run-dag-planner-task-write-s): normative referenced-file
// derivation, bounded write-set extensions, role segregation, and declared
// target resolution.

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const evidenceValidator = require('../skills/sdw-run/scripts/evidence_validator.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');

test('00194 AC1: extractSpecReferencedTargetFiles derives normative paths including endpoint, schema, and test references', () => {
  const spec = [
    '# Referenced targets fixture',
    '',
    '### Goal',
    'Implement the users endpoint in `src/api/users.cjs` and the user schema in `src/schema/user.cjs`; add coverage in `tests/user.test.cjs`.',
    '',
    '### Acceptance Criteria',
    '- AC1: The system shall persist users through `src/ac_named.cjs`.',
    ''
  ].join('\n');
  const referenced = dagPlanner.extractSpecReferencedTargetFiles(spec, REPO_ROOT);
  assert.deepEqual(
    [...referenced].sort(),
    ['src/ac_named.cjs', 'src/api/users.cjs', 'src/schema/user.cjs', 'tests/user.test.cjs'],
    'normative prose and acceptance-criteria paths enter the referenced set'
  );
});

test('00194 AC2: non-normative sections, fenced examples, prohibited clauses, commands, spec paths, and state paths stay excluded', () => {
  const spec = [
    '# Exclusions fixture',
    '',
    '### Goal',
    'Update `src/deepworkspace-path.cjs`.',
    'The worker shall not modify `src/legacy.cjs`; it shall update `src/allowed.cjs`.',
    '```js',
    "const example = require('./src/fenced.cjs');",
    '```',
    'Run `node --test tests/command_only.test.cjs`.',
    'State lives in `.sdw/state/run.json` and the spec is `.sdw/specs/00194-spec.md`.',
    '',
    '## Evidence',
    '`src/evidence_only.cjs` was used before.',
    '',
    '### Why',
    '`src/why_only.cjs` explains the history.',
    '',
    '## Out of scope',
    '`src/out_of_scope.cjs` is a non-goal.',
    '',
    '### Acceptance Criteria',
    '- AC1: The system shall keep working.',
    ''
  ].join('\n');
  const referenced = dagPlanner.extractSpecReferencedTargetFiles(spec, REPO_ROOT);
  const expected = ['src/deepworkspace-path.cjs', 'src/allowed.cjs'];
  assert.deepEqual(
    [...referenced].sort(),
    [...expected].sort(),
    'only normative, affirmative, non-command, non-spec, non-state paths enter the set'
  );
  for (const excluded of [
    'src/legacy.cjs',
    'src/fenced.cjs',
    'tests/command_only.test.cjs',
    '.sdw/state/run.json',
    '.sdw/specs/00194-spec.md',
    'src/evidence_only.cjs',
    'src/why_only.cjs',
    'src/out_of_scope.cjs'
  ]) {
    assert.ok(!referenced.includes(excluded), `${excluded} must stay excluded`);
  }
});

test('00194 AC3: validateWriteSet accepts a referenced plus declared extension and records it', () => {
  const result = evidenceValidator.validateWriteSet(
    ['src/main.cjs', 'src/extra.cjs'],
    ['src/main.cjs'],
    {
      taskRole: 'implementation',
      testPatterns: ['tests/**'],
      specReferencedFiles: ['src/extra.cjs'],
      writeSetDeclarations: [{ path: 'src/extra.cjs', reason: 'spec requires this file to change' }]
    }
  );
  assert.equal(result.allowed, true, 'referenced plus declared extension is accepted');
  assert.deepEqual(result.violations, [], 'no violations remain');
  assert.deepEqual(
    result.extensions,
    [{ path: 'src/extra.cjs', reason: 'spec requires this file to change' }],
    'the extension is recorded with path and reason'
  );
});

test('00194 AC4/AC5: validateWriteSet rejects unrelated, undeclared, and empty-reason files by name', () => {
  const base = {
    taskRole: 'implementation',
    testPatterns: ['tests/**']
  };

  const unrelated = evidenceValidator.validateWriteSet(
    ['src/other.cjs'],
    ['src/main.cjs'],
    { ...base, specReferencedFiles: ['src/extra.cjs'], writeSetDeclarations: [{ path: 'src/other.cjs', reason: 'x' }] }
  );
  assert.equal(unrelated.allowed, false);
  assert.deepEqual(unrelated.violations, ['src/other.cjs'], 'unrelated file is rejected by name');
  assert.deepEqual(unrelated.extensions, []);

  const undeclared = evidenceValidator.validateWriteSet(
    ['src/extra.cjs'],
    ['src/main.cjs'],
    { ...base, specReferencedFiles: ['src/extra.cjs'], writeSetDeclarations: [] }
  );
  assert.equal(undeclared.allowed, false);
  assert.deepEqual(undeclared.violations, ['src/extra.cjs'], 'referenced file without declaration is rejected by name');

  const emptyReason = evidenceValidator.validateWriteSet(
    ['src/extra.cjs'],
    ['src/main.cjs'],
    { ...base, specReferencedFiles: ['src/extra.cjs'], writeSetDeclarations: [{ path: 'src/extra.cjs', reason: '   ' }] }
  );
  assert.equal(emptyReason.allowed, false);
  assert.deepEqual(emptyReason.violations, ['src/extra.cjs'], 'empty reason is rejected by name');
});

test('00194 AC7: an implementation task test file is rejected even when referenced and declared', () => {
  const result = evidenceValidator.validateWriteSet(
    ['tests/foo.test.cjs'],
    ['src/main.cjs'],
    {
      taskRole: 'implementation',
      testPatterns: ['tests/**'],
      specReferencedFiles: ['tests/foo.test.cjs'],
      writeSetDeclarations: [{ path: 'tests/foo.test.cjs', reason: 'spec references the test' }]
    }
  );
  assert.equal(result.allowed, false, 'role segregation still forbids implementation test edits');
  assert.deepEqual(result.violations, ['tests/foo.test.cjs']);
  assert.deepEqual(result.extensions, [], 'no extension is recorded for a rejected test file');
});

test('00194 AC1: resolveDeclaredTargetFiles returns the widened union including normative referenced paths', () => {
  const spec = [
    '# Resolution fixture',
    '',
    '## Implementation Plan',
    '',
    '### Goal',
    'Implement `src/documented.cjs` for the documented behavior.',
    '',
    '### Steps',
    '',
    '1. Do the work.',
    '   Done when: checks pass.',
    '',
    'Exact files and symbols:',
    '',
    '- `src/exact.cjs`',
    '',
    '### Acceptance Criteria',
    '',
    '- AC1: The system shall use `src/ac.cjs`.',
    ''
  ].join('\n');
  const resolved = dagPlanner.resolveDeclaredTargetFiles(spec, { targetRoot: REPO_ROOT });
  for (const expected of ['src/documented.cjs', 'src/exact.cjs', 'src/ac.cjs']) {
    assert.ok(resolved.includes(expected), `${expected} is included in the resolved target union`);
  }
});
