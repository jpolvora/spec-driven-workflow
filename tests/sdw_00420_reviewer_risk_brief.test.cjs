'use strict';

// Spec 00420 AC6: the Step 7 reviewer brief must carry the specification's
// invariants and negative scenarios beside the acceptance criteria and require
// the reviewer to report any mismatch with the implementation or tests. Risks
// come from the named producer, dag_planner.parseRiskObligations.
// Failing-first tests; no production code is modified here.

const test = require('node:test');
const assert = require('node:assert/strict');

const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');
const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');

const RISK_REVIEW_SPEC = `---
slug: risk-review-spec
---
# Risk Review Spec

Fixture specification for risk-carrying reviewer briefs.

## Implementation Plan

## Acceptance Criteria
- AC1: The system shall record run state.

## Invariants & Edge Cases
- **Producers & consumers:** topic scaffolding, not a testable risk.
- INV1 (AC1): Run state survives an interrupted retry unchanged.

### Negative scenarios
- NS1 (AC1): A missing run-state file must fail closed with exit code 1.
`;

const RISK_REVIEW_ACS = dagPlanner.parseAcceptanceCriteria(RISK_REVIEW_SPEC);
const RISK_REVIEW_RISKS = dagPlanner.parseRiskObligations(RISK_REVIEW_SPEC);

function reviewerPrompt(extra = {}) {
  return reviewEvaluator.buildReviewerPrompt({
    slug: 'risk-review-spec',
    runId: 'run-00420-review',
    skillsRoot: 'skills',
    diff: { text: '+ const x = 1;', files: ['index.cjs'], bytes: 15 },
    touchedFiles: ['index.cjs'],
    acs: RISK_REVIEW_ACS,
    instructions: '',
    traps: [],
    iteration: 1,
    ...extra
  });
}

test('setup 00420: the fixture yields one mapped negative scenario and one mapped invariant', () => {
  assert.deepEqual(
    RISK_REVIEW_RISKS.map((risk) => risk.id),
    ['NS1', 'INV1'],
    'parseRiskObligations maps NS1 and INV1 for the reviewer fixture'
  );
});

test('00420 AC6: reviewer prompt includes invariants and negative scenarios beside the acceptance criteria', () => {
  const prompt = reviewerPrompt({ risks: RISK_REVIEW_RISKS });

  assert.ok(prompt.includes('AC1: The system shall record run state.'), 'the acceptance criteria stay in the brief');
  assert.ok(prompt.includes('NS1'), 'the brief names the mapped negative scenario id NS1');
  assert.ok(prompt.includes('A missing run-state file must fail closed with exit code 1.'), 'the brief inlines the NS1 scenario text');
  assert.ok(prompt.includes('INV1'), 'the brief names the mapped invariant id INV1');
  assert.ok(prompt.includes('Run state survives an interrupted retry unchanged.'), 'the brief inlines the INV1 invariant text');
});

test('00420 AC6: reviewer prompt requires reporting any risk mismatch with the implementation or tests', () => {
  const prompt = reviewerPrompt({ risks: RISK_REVIEW_RISKS });

  assert.ok(
    /mismatch/i.test(prompt),
    'the brief requires the reviewer to report mismatches'
  );
  assert.ok(
    /mismatch[\s\S]{0,200}(?:implementation|tests?)|(?:implementation|tests?)[\s\S]{0,200}mismatch/i.test(prompt),
    'the mismatch obligation ties to the implementation or the tests'
  );
});

test('00420 AC6: a reviewer brief without mapped risks stays free of risk sections (additive contract)', () => {
  const prompt = reviewerPrompt();

  assert.ok(!prompt.includes('NS1'), 'a riskless reviewer brief names no negative scenario');
  assert.ok(!prompt.includes('INV1'), 'a riskless reviewer brief names no invariant');
});

// ---------------------------------------------------------------------------
// 00420 AC9: when rendering reviewer instructions for a specification that
// removes or renames a config role, key, or CLI token, the brief must require
// a repository-wide retired-token search across skills/, docs, and tests/,
// and must require the reviewer to report the sweep result in its review
// evidence (issue #415). Failing-first tests; no production code is modified
// here.
// ---------------------------------------------------------------------------

const RETIRED_TOKEN_REVIEW_SPEC = `---
slug: retired-token-review-spec
---
# Retired Token Review Spec

Fixture specification removing a config role.

## Implementation Plan

## Acceptance Criteria
- AC1: The system shall remove the retired \`orch\` config role from runtime, schema, and \`.sdw/config.json\`.

### Negative scenarios
- NS1 (AC1): A surviving \`orch\` reference anywhere in the repository must fail the delivery gates.
`;

const RETIRED_TOKEN_ACS = dagPlanner.parseAcceptanceCriteria(RETIRED_TOKEN_REVIEW_SPEC);
const RETIRED_TOKEN_RISKS = dagPlanner.parseRiskObligations(RETIRED_TOKEN_REVIEW_SPEC);

test('setup 00420 AC9: the removal fixture yields the mapped retired-role scenario', () => {
  assert.deepEqual(
    RETIRED_TOKEN_RISKS.map((risk) => risk.id),
    ['NS1'],
    'parseRiskObligations maps NS1 for the retired-token reviewer fixture'
  );
});

test('00420 AC9: the reviewer brief for a token-removal spec requires the repository-wide retired-token sweep reported in evidence', () => {
  const prompt = reviewerPrompt({ acs: RETIRED_TOKEN_ACS, risks: RETIRED_TOKEN_RISKS });

  assert.match(prompt, /retired[- ]token/i, 'the brief requires a retired-token sweep');
  assert.match(prompt, /repository[- ]wide/i, 'the sweep is a repository-wide search');
  assert.match(prompt, /skills\//, 'the sweep covers the skills/ tree');
  assert.match(prompt, /\bdocs?\b|documentation/i, 'the sweep covers documentation');
  assert.match(prompt, /tests?\//, 'the sweep covers the tests/ tree');
  assert.match(
    prompt,
    /report[\s\S]{0,300}evidence|evidence[\s\S]{0,300}report/i,
    'the brief requires the sweep result to be reported in reviewer evidence'
  );
});
