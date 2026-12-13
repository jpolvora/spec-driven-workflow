'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

let reviewEvaluator;
try {
  reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');
} catch (e) {
  reviewEvaluator = null;
}

// Regression scenario from spec 00102 (issue #132): the fixer envelope
// targetFiles are derived from finding locations only, so the regression
// tests the fixer adds are omitted from the envelope, and review
// fix-finish then rejects them as outside the target scope fence.
const FINDING_FILES = ['README.md', 'web/index.html'];
const REGRESSION_TEST_FILES = [
  'test/web-dashboard.test.mjs',
  'test/worker-pull.test.mjs'
];

function sampleFindings() {
  return [
    {
      id: 'CR-001',
      defectClass: 'stale-dashboard-docs',
      file: 'README.md',
      line: 12,
      evidence: 'Dashboard instructions no longer match the shipped web UI.',
      suggestedFix: null,
      otherLocations: ['web/index.html:40'],
      severity: 'warning'
    }
  ];
}

function buildFixerEnvelope() {
  assert.ok(reviewEvaluator, 'review_evaluator module must exist');
  assert.equal(typeof reviewEvaluator.buildFixerEnvelope, 'function', 'buildFixerEnvelope must be exported');
  return reviewEvaluator.buildFixerEnvelope({
    slug: '00102-us-132-review-fix-fence-rejects-regress',
    runId: 'run-test-00102',
    targetRoot: process.cwd(),
    iteration: 1,
    findings: sampleFindings(),
    skillsRoot: 'skills'
  });
}

test('AC1: validateFixScope allows regression test files omitted from fixer envelope targetFiles', () => {
  assert.ok(reviewEvaluator, 'review_evaluator module must exist');
  assert.equal(typeof reviewEvaluator.validateFixScope, 'function', 'validateFixScope must be exported');

  const result = reviewEvaluator.validateFixScope(
    [...FINDING_FILES, ...REGRESSION_TEST_FILES],
    FINDING_FILES
  );

  assert.equal(
    result.allowed,
    true,
    `AC1: regression tests ${REGRESSION_TEST_FILES.join(', ')} omitted from the fixer envelope must not be rejected by the review-fix fence (violations: ${(result.violations || []).join(', ')})`
  );
  assert.deepEqual(result.violations, []);
});

test('AC1: fixer envelope chain allows regression tests added for a finding fix', () => {
  const envelope = buildFixerEnvelope();
  assert.ok(
    envelope.targetFiles.includes('README.md'),
    'Envelope targetFiles must still carry the finding files'
  );

  // The exact gate review fix-finish applies to the stored envelope.
  const result = reviewEvaluator.validateFixScope(
    ['README.md', ...REGRESSION_TEST_FILES],
    envelope.targetFiles
  );

  assert.equal(
    result.allowed,
    true,
    `AC1: review fix-finish must accept regression tests omitted from the fixer envelope (violations: ${(result.violations || []).join(', ')})`
  );
  assert.deepEqual(result.violations, []);
});

test('AC1: fixer brief permits regression test additions inside the scope fence', () => {
  assert.ok(reviewEvaluator, 'review_evaluator module must exist');
  assert.equal(typeof reviewEvaluator.buildFixerPrompt, 'function', 'buildFixerPrompt must be exported');

  const envelope = buildFixerEnvelope();
  const prompt = reviewEvaluator.buildFixerPrompt({
    slug: '00102-us-132-review-fix-fence-rejects-regress',
    runId: 'run-test-00102',
    iteration: 1,
    findings: sampleFindings(),
    targetFiles: envelope.targetFiles,
    skillsRoot: 'skills',
    instructions: '',
    traps: []
  });

  assert.match(
    prompt,
    /(test\/\*\*|tests\/\*\*|\*\.test\.\*|\*\.spec\.\*)/,
    'AC1: fixer brief scope fence must state that test file additions (e.g. test/** or **/*.test.*) are permitted, so the fixer is not told regression tests are forbidden'
  );
});

test('AC1: validateFixScope still rejects non-test files outside the fixer envelope', () => {
  assert.ok(reviewEvaluator, 'review_evaluator module must exist');
  assert.equal(typeof reviewEvaluator.validateFixScope, 'function', 'validateFixScope must be exported');

  const result = reviewEvaluator.validateFixScope(
    ['README.md', 'package.json', REGRESSION_TEST_FILES[0]],
    FINDING_FILES
  );

  assert.equal(result.allowed, false, 'AC1: non-test files outside the target scope fence must still be rejected');
  assert.deepEqual(
    result.violations,
    ['package.json'],
    'AC1: only the non-test out-of-fence file may be reported as a violation; the regression test file must not be'
  );
});

test('AC1: validateFixScope allows tests/ regression files matching configured test patterns', () => {
  assert.ok(reviewEvaluator, 'review_evaluator module must exist');
  assert.equal(typeof reviewEvaluator.validateFixScope, 'function', 'validateFixScope must be exported');

  const result = reviewEvaluator.validateFixScope(
    ['README.md', 'tests/review-fix-regression.test.cjs'],
    FINDING_FILES
  );

  assert.equal(
    result.allowed,
    true,
    `AC1: a tests/** regression file omitted from the envelope must be allowed by the configured test patterns (violations: ${(result.violations || []).join(', ')})`
  );
  assert.deepEqual(result.violations, []);
});
