'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

let reviewEvaluator;

try {
  reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');
} catch (e) {
  reviewEvaluator = null;
}

const PROMPT = () => reviewEvaluator.buildReviewerPrompt({
  slug: 'sample-review-spec',
  runId: 'run-test-severity-001',
  skillsRoot: 'skills',
  diff: { text: '+ const x = 1;', files: ['index.cjs'], bytes: 15 },
  touchedFiles: ['index.cjs'],
  acs: [{ id: 'AC1', text: 'The system shall record run state.' }]
});

test('AC1: reviewer prompt enumerates the allowed finding severities next to the finding schema', () => {
  assert.ok(reviewEvaluator, 'review_evaluator module must exist');
  const lines = PROMPT().split('\n');

  const enumLine = lines.find(line =>
    /severit/i.test(line) &&
    /critical/i.test(line) &&
    /warning/i.test(line) &&
    /info/i.test(line)
  );

  assert.ok(
    enumLine,
    'AC1: reviewer prompt must state the allowed severity enum "critical, warning, info" on one line beside the finding schema'
  );
});

test('AC1: reviewer prompt states blocking semantics for each severity', () => {
  assert.ok(reviewEvaluator, 'review_evaluator module must exist');
  const lines = PROMPT().split('\n');

  const blockingLine = lines.find(line =>
    /block/i.test(line) &&
    /critical/i.test(line) &&
    /warning/i.test(line)
  );
  assert.ok(
    blockingLine,
    'AC1: reviewer prompt must state that "critical" and "warning" findings block the review'
  );

  const nonBlockingLine = lines.find(line =>
    /info/i.test(line) &&
    /(non-?blocking|not blocking|does not block|informational)/i.test(line)
  );
  assert.ok(
    nonBlockingLine,
    'AC1: reviewer prompt must state that "info" findings are non-blocking (for example: "info: non-blocking")'
  );
});

test('AC1: report severity "nitpick" is accepted and normalized to "info" instead of rejecting the report', () => {
  assert.ok(reviewEvaluator, 'review_evaluator module must exist');

  const report = {
    passed: true,
    blockingCount: 0,
    findings: [
      {
        id: 'CR-001',
        defectClass: 'naming-nits',
        file: 'skills/sdw-run/scripts/review_evaluator.cjs',
        line: 10,
        evidence: 'Minor naming inconsistency',
        suggestedFix: '- CR-001\n+ CR-002',
        otherLocations: [],
        severity: 'nitpick'
      }
    ],
    summary: 'Non-blocking observations only.'
  };

  const validation = reviewEvaluator.validateReviewReport(report);

  assert.deepEqual(validation.errors, [], 'AC1: a "nitpick" severity must not reject the whole report');
  assert.equal(validation.valid, true, 'AC1: a report containing only non-blocking findings is valid');
  assert.equal(
    validation.data.findings[0].severity,
    'info',
    'AC1: the "nitpick" synonym is normalized to "info"'
  );
});

test('AC1: unknown severities are still rejected with a descriptive message', () => {
  assert.ok(reviewEvaluator, 'review_evaluator module must exist');

  const report = {
    passed: false,
    blockingCount: 1,
    findings: [
      {
        id: 'CR-001',
        defectClass: 'unhandled-null-rejection',
        file: 'skills/sdw-run/scripts/review_evaluator.cjs',
        line: 240,
        evidence: 'Null dereference',
        suggestedFix: '- a\n+ b',
        otherLocations: [],
        severity: 'blocker'
      }
    ],
    summary: 'One defect.'
  };

  const validation = reviewEvaluator.validateReviewReport(report);

  assert.equal(validation.valid, false, 'AC1: an unknown severity rejects the report');
  assert.equal(
    validation.errors.some(error => /severity must be one of: critical, warning, info/i.test(error)),
    true,
    'AC1: the rejection message enumerates the allowed severities'
  );
});
