'use strict';

// 00166 AC4/AC5/AC6 (Test Authoring: Core Logic & Foundation).
// TDD RED: validate_spec.cjs still pins the retired Part 1/Part 2 headings and
// has a single-layer fallback, so the canonical-format assertions below fail
// until the one-format validator lands. Each red run pins the exact error code
// the implementation must emit.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const validateSpec = require('../skills/sdw-spec/scripts/validate_spec.cjs');
const { validate, validateFile } = validateSpec;

const TITLE = 'Canonical fixture title';
const REWRITE = 'rewrite the spec using the dual-layer spec format';
const PLAN = '## Implementation Plan';

function canonicalSpec(opts = {}) {
  const {
    title = TITLE,
    h1 = title,
    includeH1 = true,
    includePlan = true,
  } = opts;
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
    '---',
    'id: "166"',
    'slug: 00166-legacy-single',
    'title: "Legacy single layer"',
    'source: local',
    'status: implemented',
    'specDate: 2026-01-01',
    '---',
    '',
    '# Specification — Legacy single layer',
    '',
    '## Description',
    '',
    'Legacy prose body.',
    '',
    '## Acceptance Criteria',
    '',
    '- AC1: The system shall keep legacy specs valid.',
  ].join('\n');
}

function codes(res) {
  return (res.errors || []).map((e) => e.code);
}

function errorText(res) {
  return (res.errors || []).map((e) => `${e.code || ''} ${e.message || ''}`).join('\n');
}

// --- AC4: one canonical format, required H1 and plan heading ---------------

test('00166 AC4 foundation: a canonical spec passes authoring validation', () => {
  const res = validate(canonicalSpec(), { mode: 'authoring' });
  assert.equal(res.ok, true, `canonical spec must pass authoring validation: ${errorText(res)}`);
});

test('00166 AC4: a spec with no H1 after frontmatter fails with title-missing', () => {
  const res = validate(canonicalSpec({ includeH1: false }), { mode: 'authoring' });
  assert.equal(res.ok, false, 'missing H1 must fail closed (exact fallback false)');
  assert.ok(codes(res).includes('title-missing'), `expected title-missing, got: ${errorText(res)}`);
});

test('00166 AC4: a spec with no ## Implementation Plan fails with plan-missing', () => {
  const res = validate(canonicalSpec({ includePlan: false }), { mode: 'authoring' });
  assert.equal(res.ok, false, 'missing plan heading must fail closed (exact fallback false)');
  assert.ok(codes(res).includes('plan-missing'), `expected plan-missing, got: ${errorText(res)}`);
});

test('00166 AC4 multi-attempt: missing-H1 and missing-plan report distinct error codes', () => {
  const noH1 = validate(canonicalSpec({ includeH1: false }), { mode: 'authoring' });
  const noPlan = validate(canonicalSpec({ includePlan: false }), { mode: 'authoring' });
  assert.ok(codes(noH1).includes('title-missing'), `first attempt must pin title-missing: ${errorText(noH1)}`);
  assert.ok(codes(noPlan).includes('plan-missing'), `second attempt must pin plan-missing: ${errorText(noPlan)}`);
  assert.ok(!codes(noH1).includes('plan-missing'), 'missing-H1 attempt must not be reported as a plan defect');
  assert.ok(!codes(noPlan).includes('title-missing'), 'missing-plan attempt must not be reported as a title defect');
});

test('00166 AC4 no fallback: a pre-change single-layer spec fails authoring validation', () => {
  const res = validate(legacySingleLayerSpec(), { mode: 'authoring' });
  assert.equal(res.ok, false, 'single-layer specs must no longer pass authoring (exact fallback false)');
  assert.ok(
    codes(res).includes('title-missing') || codes(res).includes('plan-missing'),
    `expected a canonical-format finding, got: ${errorText(res)}`
  );
});

// --- AC5: retired Part 1 / Part 2 headings are rejected --------------------

test('00166 AC5: retired Part 1 heading fails with area-legacy-heading naming the plan heading and rewrite', () => {
  const legacy = canonicalSpec().replace('Goal:', '## Part 1 — For humans\n\nGoal:');
  const res = validate(legacy, { mode: 'authoring' });
  assert.equal(res.ok, false, 'a retired Part 1 heading must fail (exact fallback false)');
  assert.ok(codes(res).includes('area-legacy-heading'), `expected area-legacy-heading, got: ${errorText(res)}`);
  const item = (res.errors || []).find((e) => e.code === 'area-legacy-heading');
  assert.ok(item && item.message.includes(PLAN), 'the error must name ## Implementation Plan');
  assert.ok(item && item.message.includes(REWRITE), `the error must name "${REWRITE}"`);
});

test('00166 AC5: retired Part 2 heading fails with area-legacy-heading', () => {
  const legacy = canonicalSpec().replace(PLAN, '## Part 2 — For the implementing agent');
  const res = validate(legacy, { mode: 'authoring' });
  assert.equal(res.ok, false, 'a retired Part 2 heading must fail (exact fallback false)');
  assert.ok(codes(res).includes('area-legacy-heading'), `expected area-legacy-heading, got: ${errorText(res)}`);
});

test('00166 AC5 stateful: a pre-change dual-layer spec that used to pass now fails closed', () => {
  const legacy = legacyDualSpec();
  const res = validate(legacy, { mode: 'authoring' });
  assert.equal(res.ok, false, 'a pre-change Part 1/Part 2 spec must never pass as a legacy format');
  assert.ok(codes(res).includes('area-legacy-heading'), `expected area-legacy-heading, got: ${errorText(res)}`);
});

// --- AC6: H1 / frontmatter title agreement ---------------------------------

test('00166 AC6: H1 text differing from frontmatter title fails with title-mismatch', () => {
  const res = validate(canonicalSpec({ h1: 'A different title entirely' }), { mode: 'authoring' });
  assert.equal(res.ok, false, 'a title mismatch must fail (exact fallback false)');
  assert.ok(codes(res).includes('title-mismatch'), `expected title-mismatch, got: ${errorText(res)}`);
});

// --- Read-only inputs ------------------------------------------------------

test('00166 AC4 read-only: validation does not mutate its input file', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), '00166-validator-ro-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const file = path.join(root, '00166-ro.md');
  const before = canonicalSpec();
  fs.writeFileSync(file, before, 'utf8');
  validateFile(file, { mode: 'authoring' });
  assert.equal(fs.readFileSync(file, 'utf8'), before, 'validation must leave the spec bytes unchanged');
});
