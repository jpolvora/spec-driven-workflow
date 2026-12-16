'use strict';

// 00166 canonical consumer contract (sdw-run derivation, grilling, judge, reviewer).
// The canonical split is the H1 title, the human prose area, and the
// `## Implementation Plan` agent area. Pre-change specs fail closed with the
// rewrite instruction instead of receiving a legacy fallback.

const test = require('node:test');
const assert = require('node:assert/strict');

const derivation = require('../skills/sdw-run/scripts/spec_derivation.cjs');
const grilling = require('../skills/sdw-run/scripts/spec_grilling.cjs');
const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');

const PLAN = '## Implementation Plan';
const REWRITE = /rewrite the spec using the dual-layer spec format/;
const FALLBACK_APPROACH = 'Implement canonical architecture conforming strictly to specification acceptance criteria.';
const FALLBACK_TEST_PLAN = 'Execute native automated test suite verifying all acceptance criteria and negative failure scenarios.';

function frontmatter(slug, title = 'Canonical consumer fixture') {
  return `---\nid: "225"\nslug: ${slug}\ntitle: ${JSON.stringify(title)}\nsource: local\nstatus: draft\nspecDate: 2026-12-15\n---`;
}

function dualRunContent() {
  return `${frontmatter('00166-canonical-consumer')}

# Canonical consumer fixture

Goal: DUALC8_GOAL decide canonical run consumption from the Implementation Plan in minutes.

Why: one canonical format serves both human and implementing readers.

User-visible change: reviewers read plain prose while executors read the Implementation Plan.

Scope: new and rewritten specs on explicit request.

Out of scope: forced migration of existing specs.

Human-owned decisions: the canonical plan heading and Implementation Plan granularity floor.

${PLAN}

### Steps

1. Treat the Implementation Plan as the primary execution brief.
   Done when: derivation reports derivationNeeded false for the fixture.
2. Read the human prose area as goal and context without re-planning from it.
   Done when: the refinement blueprint carries the DUALC8_GOAL sentence as its approach.

Exact files and symbols: skills/sdw-run/scripts/spec_derivation.cjs \`isAgentReadySpec()\`, skills/sdw-run/scripts/spec_grilling.cjs \`generateRefinementBlueprint()\`.

### Acceptance Criteria

- AC1: When sdw-run consumes a canonical specification, the system shall DUALC8_ACCEPT treat the Implementation Plan as the primary execution brief with human prose as goal and context.

### Invariants & Edge Cases

- Producers: sdw-spec authoring; consumers: sdw-run derivation, refinement, dispatch, judge, reviewer.
- Ordering keys: H1 before Implementation Plan is the format-detection key.
- Legacy data: pre-change specs fail closed until explicitly rewritten.
- Multi-attempt and failure-after-success sequences: repeated derivation checks report the same verdict.

### Negative scenarios

- DUALC8_NEG a canonical brief must never be re-derived from human-area prose.

### Validation commands

- \`node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>\`
`;
}

function legacyRunContent() {
  return `${frontmatter('00166-legacy-run')}\n# Specification — Legacy run fixture\n\n## Description\n\nLegacy prose body.\n\n### Design Intent\n\nLegacy design intent sentence.\n\n## Acceptance Criteria\n\n- AC1: The system shall keep legacy specs valid.\n\n## Definition of Ready (DoR)\n\nReady.\n`;
}

test('canonical consumer: derivation passes a canonical spec through instead of re-deriving it', () => {
  const content = dualRunContent();
  const derived = derivation.deriveAgentSpec(content, { slug: '00166-canonical-consumer' });
  assert.equal(derived.derivationNeeded, false, 'a canonical Implementation Plan is already the executor brief');
  assert.equal(derived.specContent, content, 'pass-through keeps the canonical spec byte-identical');
});

test('canonical consumer: a spec with EARS criteria in the Implementation Plan is agent-ready', () => {
  assert.equal(derivation.isAgentReadySpec(dualRunContent()), true, 'canonical spec must read exactly agent-ready');
});

test('canonical consumer: refinement reads human prose as goal/context and the Implementation Plan as the primary brief', () => {
  const blueprint = grilling.generateRefinementBlueprint(dualRunContent());
  assert.notEqual(blueprint.architecturalApproach, FALLBACK_APPROACH, 'approach must not be the canonical fallback');
  assert.ok(
    blueprint.architecturalApproach.includes('DUALC8_GOAL'),
    `approach carries the human-area goal sentence, got: ${blueprint.architecturalApproach}`
  );
  assert.notEqual(blueprint.testPlan, FALLBACK_TEST_PLAN, 'test plan must not be the generic fallback');
  assert.ok(
    String(blueprint.testPlan).includes('DUALC8_NEG'),
    `test plan carries the Implementation Plan negative scenario, got: ${blueprint.testPlan}`
  );
});

test('canonical consumer: pre-change single-layer specs and unstructured text are rejected, never re-derived', () => {
  const legacy = legacyRunContent();
  assert.equal(derivation.isAgentReadySpec(legacy), false, 'pre-change single-layer spec is not agent-ready');
  assert.throws(
    () => derivation.deriveAgentSpec(legacy, { slug: '00166-legacy-run' }),
    REWRITE,
    'pre-change single-layer spec fails closed with the rewrite instruction'
  );
  assert.throws(
    () => derivation.deriveAgentSpec('Just some human idea text without structure.', { slug: 'idea' }),
    REWRITE,
    'unstructured human text is rejected instead of synthesized'
  );
  const blueprint = grilling.generateRefinementBlueprint(legacy);
  assert.equal(blueprint.architecturalApproach, FALLBACK_APPROACH, 'pre-change spec gives no derived Design Intent approach');
  assert.equal(blueprint.testPlan, FALLBACK_TEST_PLAN, 'pre-change spec gives no derived negative test plan');
});

test('canonical consumer: judge stays fenced to the Implementation Plan acceptance criteria', () => {
  const acs = dagPlanner.parseAcceptanceCriteria(dualRunContent());
  assert.deepEqual(
    acs.map((ac) => ac.id),
    ['AC1'],
    'consumed criteria are exactly the Implementation Plan ACs'
  );
  assert.ok(acs[0].text.includes('DUALC8_ACCEPT'), 'consumed criterion carries the plan marker');
  const bundle = scoreEvaluator.buildJudgePrompt({
    slug: '00166-canonical-consumer',
    acs,
    diff: { text: '+ // canonical change', bytes: 20, truncated: false, files: ['src/canonical/area9.cjs'] },
    criticity: 'strict',
    judge: {}
  });
  assert.ok(bundle.prompt.includes('AC1'), 'judge prompt inlines the plan criterion');
  assert.ok(bundle.prompt.includes('DUALC8_ACCEPT'), 'judge prompt carries the plan marker');
  assert.ok(!bundle.prompt.includes('DUALC8_GOAL'), 'judge prompt never leaks human-area goal prose');
});

test('canonical consumer: reviewer stays fenced and malformed pre-change markers fail closed in derivation', () => {
  const acs = dagPlanner.parseAcceptanceCriteria(dualRunContent());
  const out = reviewEvaluator.buildReviewerPrompt({
    slug: '00166-canonical-consumer',
    runId: 'run-test',
    acs,
    diff: { files: ['src/canonical/area9.cjs'], bytes: 20, text: '+ // canonical change' },
    touchedFiles: ['src/canonical/area9.cjs']
  });
  const promptText = typeof out === 'string' ? out : out.prompt;
  assert.ok(promptText.includes('AC1'), 'reviewer brief inlines the plan criterion');
  assert.ok(!promptText.includes('DUALC8_GOAL'), 'reviewer brief never leaks human-area goal prose');

  const partial = '# Note\n\n## Part 1 - For humans\n\nSome human text without structure.';
  assert.throws(
    () => derivation.deriveAgentSpec(partial, { slug: 'partial' }),
    REWRITE,
    'a malformed pre-change marker fails closed inside derivation instead of being synthesized'
  );
});
