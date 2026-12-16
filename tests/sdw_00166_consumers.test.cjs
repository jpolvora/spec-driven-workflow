'use strict';

// 00166 Task 2 (Test Authoring: Workflows & Integration).
// AC11/AC12/AC14/AC15 pin canonical area consumption in sdw-run, the
// read-only FAIL verdict from sdw-spec sync, fail-closed near-miss plan
// headings, and fence-aware format detection. AC11 consumer assertions and
// the fenced-heading consumer case are TDD RED (derivation/grilling still
// key off the retired Part headings); validator and sync assertions are
// expected to be green after task-1-impl.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const REPO_ROOT = path.resolve(__dirname, '..');
const validateSpec = require(path.join(REPO_ROOT, 'skills', 'sdw-spec', 'scripts', 'validate_spec.cjs'));
const specSync = require(path.join(REPO_ROOT, 'skills', 'sdw-spec', 'scripts', 'spec_sync.cjs'));
const specDerivation = require(path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'spec_derivation.cjs'));
const specGrilling = require(path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'spec_grilling.cjs'));
const sdwRun = require(path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs'));

const TITLE = 'Canonical fixture title';
const REWRITE = 'rewrite the spec using the dual-layer spec format';
const PLAN = '## Implementation Plan';

function canonicalSpec(opts = {}) {
  const { title = TITLE, h1 = title, includeH1 = true, includePlan = true } = opts;
  const fm = [
    '---',
    'id: "166"',
    'slug: 00166-canonical-fixture',
    `title: ${JSON.stringify(title)}`,
    'source: local',
    'status: ready-to-implement',
    'specDate: 2026-12-15',
    '---',
  ].join('\n');
  const human = [
    'Goal: Deliver the canonical fixture so reviewers decide quickly.',
    'Why: one title-led format serves both readers.',
    'User-visible change: readers see the full title first.',
    'Scope: the canonical format itself.',
    'Out of scope: legacy compatibility.',
    'Human-owned decisions: the heading name is fixed.',
  ].join('\n\n');
  const plan = [
    '### Steps',
    '',
    '1. Emit the canonical shape.',
    '   Done when: authoring validation passes.',
    '',
    'Exact files and symbols: skills/sdw-spec/scripts/validate_spec.cjs `validate()`.',
    '',
    '### Acceptance Criteria',
    '',
    '- AC1: The system shall emit the full title as the first H1.',
    '',
    '### Invariants & Edge Cases',
    '',
    '- Producers: the scaffold.',
    '- Consumers: the validator.',
    '- Ordering keys: H1 precedes plan.',
    '- Legacy data: none.',
    '- Multi-attempt and failure-after-success sequences: repeated validation is stable.',
    '',
    '### Negative scenarios',
    '',
    '- A legacy heading fails closed.',
    '',
    '### Validation commands',
    '',
    '- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`',
  ].join('\n');
  const h1Line = includeH1 ? `# ${h1}\n\n` : '';
  const planLine = includePlan ? `${PLAN}\n\n` : '';
  return `${fm}\n\n${h1Line}${human}\n\n${planLine}${plan}\n`;
}

function legacyDualSpec() {
  return canonicalSpec()
    .replace(`# ${TITLE}`, '# Specification — Legacy dual fixture')
    .replace('Goal:', '## Part 1 — For humans\n\nGoal:')
    .replace(PLAN, '## Part 2 — For the implementing agent');
}

function legacySingleLayerSpec() {
  return [
    '---', 'id: "166"', 'slug: 00166-legacy-single', 'title: "Legacy single layer"',
    'source: local', 'status: implemented', 'specDate: 2026-01-01', '---', '',
    '# Specification — Legacy single layer', '',
    '## Description', '', 'Legacy prose body.', '',
    '## Acceptance Criteria', '', '- AC1: The system shall keep legacy specs valid.',
  ].join('\n');
}

function errorCodes(result) {
  return (result.errors || []).map((e) => e.code);
}

function makeRoot(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), '00166-consumers-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}

function captureDryRun(specFile, root) {
  const logs = [];
  const origLog = console.log;
  const origError = console.error;
  console.log = (...parts) => logs.push(parts.join(' '));
  console.error = (...parts) => logs.push(parts.join(' '));
  let result;
  try {
    result = sdwRun.printRunDryRunPlan({
      targetRoot: root,
      resolvedSpec: specFile,
      specSlug: '00166-canonical-fixture',
      config: {
        useFeatureBranches: false, useWorktrees: false, scmProvider: 'none',
        branching: { strategy: 'trunk', featurePrefix: 'feature/', workBranch: null, integrationBranch: null },
      },
      options: {},
      branching: {
        strategy: 'trunk', source: 'test', featurePrefix: 'feature/', workBranch: null,
        integrationBranch: null, updateWorkBranch: false, syncWorkBranchAfterMerge: false,
        pushSyncedWorkBranch: false,
      },
    });
  } finally {
    console.log = origLog;
    console.error = origError;
  }
  return { result, output: logs.join('\n') };
}

// --- AC11: consumers split at the H1 and ## Implementation Plan -----------

test('AC11: spec_derivation treats a canonical spec with EARS criteria in the plan area as agent-ready', () => {
  assert.equal(specDerivation.isAgentReadySpec(canonicalSpec()), true, 'a canonical human area + plan area with EARS ACs is agent-ready (exact fallback true)');
});

test('AC11: spec_derivation no longer treats the retired Part 1/Part 2 headings as agent-ready', () => {
  assert.equal(specDerivation.isAgentReadySpec(legacyDualSpec()), false, 'a spec without ## Implementation Plan must not be agent-ready (exact fallback false)');
});

test('AC11: deriveAgentSpec passes a canonical spec through byte-for-byte without synthesis', () => {
  const spec = canonicalSpec();
  const result = specDerivation.deriveAgentSpec(spec, { slug: '00166-canonical-fixture' });
  assert.equal(result.derivationNeeded, false, 'a canonical spec needs no derivation (exact fallback false)');
  assert.equal(result.specContent, spec, 'the canonical spec must pass through unchanged');
});

test('AC11: deriveAgentSpec no longer synthesizes the legacy ## Description scaffold', () => {
  let result;
  try {
    result = specDerivation.deriveAgentSpec(legacySingleLayerSpec(), { slug: '00166-legacy-single' });
  } catch (err) {
    return; // failing closed on a non-canonical input is acceptable
  }
  const content = result && result.specContent ? result.specContent : '';
  assert.ok(!content.includes('## Description'), 'no legacy ## Description scaffold may be synthesized');
  assert.ok(!content.includes('### Design Intent'), 'no legacy ### Design Intent scaffold may be synthesized');
});

test('AC11: spec_grilling reads the human goal from the area between the H1 and the plan heading', () => {
  const blueprint = specGrilling.generateRefinementBlueprint(canonicalSpec(), { enableTestingFeatures: true });
  assert.match(blueprint.architecturalApproach, /Deliver the canonical fixture/, 'the approach must come from the canonical human goal');
  assert.ok(!blueprint.architecturalApproach.includes('canonical architecture conforming'), 'the generic fallback must not mask the human area');
});

test('AC11: spec_grilling reads the test plan from the canonical plan area negative scenarios', () => {
  const blueprint = specGrilling.generateRefinementBlueprint(canonicalSpec(), { enableTestingFeatures: true });
  assert.match(blueprint.testPlan, /A legacy heading fails closed/, 'the test plan must come from the plan area negative scenarios');
  assert.ok(!blueprint.testPlan.includes('native automated test suite verifying'), 'the generic fallback must not mask the plan area');
});

test('AC11: sdw-run dry-run reaches planning for a canonical spec whose only ACs live under ## Implementation Plan', (t) => {
  const root = makeRoot(t);
  const specFile = path.join(root, '00166-canonical-fixture.md');
  fs.writeFileSync(specFile, canonicalSpec(), 'utf8');
  const { result, output } = captureDryRun(specFile, root);
  assert.equal(result, 0, `a canonical spec must reach the dry-run plan (exact fallback 0), got: ${output}`);
  assert.ok(output.includes('No steps executed'), 'the canonical spec passes the format gate');
});

// --- AC12: sdw-spec sync validates FAIL without rewriting the file --------

test('AC12: sdw-spec sync records validation FAIL for a pre-change spec and leaves the file byte-identical', (t) => {
  const root = makeRoot(t);
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const specFile = path.join(specsDir, '00166-pre-change.md');
  const before = legacyDualSpec();
  fs.writeFileSync(specFile, before, 'utf8');

  const result = specSync.syncIndex({ root });
  const entry = result.entries.find((e) => e.slug === '00166-pre-change');
  assert.ok(entry, 'sync must register the pre-change spec');
  assert.equal(entry.validation, 'FAIL', 'a pre-change spec must be reported as validation FAIL (exact fallback FAIL)');
  assert.equal(fs.readFileSync(specFile, 'utf8'), before, 'sync must not rewrite the pre-change specification');
});

test('AC12 stateful: repeated sync keeps FAIL and a rewritten canonical spec passes on the next sync', (t) => {
  const root = makeRoot(t);
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const specFile = path.join(specsDir, '00166-pre-change.md');
  const before = legacyDualSpec();
  fs.writeFileSync(specFile, before, 'utf8');

  const first = specSync.syncIndex({ root }).entries.find((e) => e.slug === '00166-pre-change');
  const second = specSync.syncIndex({ root }).entries.find((e) => e.slug === '00166-pre-change');
  assert.equal(first.validation, 'FAIL', 'first sync reports FAIL');
  assert.equal(second.validation, 'FAIL', 'a second sync keeps FAIL (no silent migration)');
  assert.equal(fs.readFileSync(specFile, 'utf8'), before, 'both syncs leave the file untouched');

  fs.writeFileSync(specFile, canonicalSpec(), 'utf8');
  const third = specSync.syncIndex({ root }).entries.find((e) => e.slug === '00166-pre-change');
  assert.equal(third.validation, 'PASS', 'the rewritten canonical spec passes sync (exact fallback PASS)');
});

// --- AC14: near-miss plan headings fail closed -----------------------------

for (const nearMiss of ['## Implementation plan', '## Implementation Details', '## Implementation-Plan']) {
  test(`AC14: near-miss heading "${nearMiss}" fails closed with area-malformed`, () => {
    const spec = canonicalSpec().replace(PLAN, nearMiss);
    const result = validateSpec.validate(spec, { mode: 'authoring' });
    assert.equal(result.ok, false, `${nearMiss} must fail authoring validation`);
    assert.ok(errorCodes(result).includes('area-malformed'), `expected area-malformed, got ${errorCodes(result).join(', ')}`);
    assert.ok(!errorCodes(result).includes('plan-missing'), `${nearMiss} must not be treated as merely absent`);
  });
}

test('AC14 multi-attempt: each distinct near-miss reports area-malformed, never area-legacy-heading', () => {
  for (const nearMiss of ['## Implementation plan', '## Implementation Details']) {
    const codes = errorCodes(validateSpec.validate(canonicalSpec().replace(PLAN, nearMiss), { mode: 'authoring' }));
    assert.ok(codes.includes('area-malformed'), `${nearMiss} must report area-malformed`);
    assert.ok(!codes.includes('area-legacy-heading'), `${nearMiss} is not a retired Part heading`);
  }
});

// --- AC15: fenced heading-like lines are ignored ---------------------------

test('AC15: a fenced ## Implementation Plan does not create an early plan boundary', () => {
  const spec = canonicalSpec().replace('Why:', '```md\n## Implementation Plan\n## Part 1 — For humans\n```\n\nWhy:');
  const result = validateSpec.validate(spec, { mode: 'authoring' });
  assert.equal(result.ok, true, `a fenced heading-like line must not break canonical validation, got ${errorCodes(result).join(', ')}`);
  const split = validateSpec.splitCanonical(spec);
  assert.ok(split.humanBody.includes('## Implementation Plan'), 'the fenced line stays in the human area');
  assert.equal(split.planOffset, spec.lastIndexOf(PLAN), 'the plan boundary is the real heading outside the fence');
  assert.ok(split.planBody.includes('AC1:'), 'the real plan area still carries EARS criteria');
});

test('AC15: a fenced retired heading does not trigger area-legacy-heading', () => {
  const spec = canonicalSpec().replace('Why:', '```md\n## Part 1 — For humans\n## Part 2 — For the implementing agent\n```\n\nWhy:');
  const codes = errorCodes(validateSpec.validate(spec, { mode: 'authoring' }));
  assert.ok(!codes.includes('area-legacy-heading'), `fenced retired headings must not be detected, got ${codes.join(', ')}`);
});

test('AC15 consumer: a fenced heading-like line still lets grilling parse the canonical areas', () => {
  const spec = canonicalSpec().replace('Why:', '```md\n## Implementation Plan\n## Part 2 — For the implementing agent\n```\n\nWhy:');
  const blueprint = specGrilling.generateRefinementBlueprint(spec, { enableTestingFeatures: true });
  assert.match(blueprint.architecturalApproach, /Deliver the canonical fixture/, 'the human goal is read despite the fenced line');
  assert.match(blueprint.testPlan, /A legacy heading fails closed/, 'the plan negative scenario is read despite the fenced line');
});

test('AC15: sdw-run stops before planning on a near-miss plan heading and names the rewrite instruction', (t) => {
  const root = makeRoot(t);
  const specFile = path.join(root, '00166-canonical-fixture.md');
  fs.writeFileSync(specFile, canonicalSpec().replace(PLAN, '## Implementation plan'), 'utf8');
  const { result, output } = captureDryRun(specFile, root);
  assert.equal(result, 1, 'a near-miss plan heading must stop the run (exact fallback 1)');
  assert.ok(output.includes(REWRITE), `the failure must name "${REWRITE}", got: ${output}`);
});
