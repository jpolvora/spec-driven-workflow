'use strict';

// 00149 AC1-AC4 (Test Authoring: Core Logic & Foundation).
// Dual-layer spec: Area 1 human prose on top, Area 2 executor brief below.
// TDD RED: validate_spec.cjs / spec_creator.cjs have no area awareness yet,
// so area-specific assertions below fail until the feature lands.
//
// Proposed pinned headings (from 00149 Assumptions & Open Questions) are used
// as fixtures. If the implementation pins different exact strings, update
// AREA1/AREA2 here to the pinned values; the structural assertions stay.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const validateSpec = require('../skills/sdw-spec/scripts/validate_spec.cjs');
const { validate } = validateSpec;
const creator = require('../skills/sdw-spec/scripts/spec_creator.cjs');

const AREA1 = '## Part 1 — For humans';
const AREA2 = '## Part 2 — For the implementing agent';

function frontmatter(slug) {
  return `---\nid: "225"\nslug: ${slug}\ntitle: "Dual layer fixture"\nsource: local\nstatus: draft\nspecDate: 2026-12-15\n---`;
}

function area1Prose() {
  return [
    'Goal: ship dual-layer specs so reviewers decide in minutes.',
    'Why: one hierarchy serves two opposite readers today and taxes both.',
    'User-visible change: reviewers read plain prose; executors read Area 2.',
    'Scope: new and rewritten specs on explicit request.',
    'Out of scope: forced migration of existing specs.',
    'Human-owned decisions: exact area headings and Area 2 granularity floor.',
  ].join('\n\n');
}

function area2Brief() {
  return [
    '### Steps',
    '',
    '1. Pin area headings in spec_standard.md.',
    '   Done when: authoring validation locates both areas deterministically.',
    '2. Enforce per-area required content in validate_spec.cjs.',
    '   Done when: `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` fails closed on missing, out-of-order, or empty areas.',
    '',
    'Exact files and symbols: skills/sdw-spec/scripts/validate_spec.cjs `validate()`, skills/sdw-spec/references/spec_standard.md section 3.',
    '',
    '### Acceptance Criteria',
    '',
    '- AC1: When a specification is newly drafted in dual-layer format, the system shall place Area 1 at the top and Area 2 below it under pinned area headings in one file.',
    '- AC2: While a dual-layer specification is authored, the system shall keep Area 1 free of a duplicated normative EARS list.',
    '',
    '### Invariants & Edge Cases',
    '',
    '- Producers: sdw-spec refine authoring; consumers: human reviewer (Area 1), executor implementer (Area 2), validate_spec.cjs format detection.',
    '- Ordering keys: area order in the file (Area 1 before Area 2) is the format-detection key.',
    '- Legacy data: pre-change single-layer specs without area markers validate exactly as today.',
    '- Multi-attempt and failure-after-success sequences: repeated authoring validations report distinct area errors per attempt; a failed rewrite never destroys the prior format.',
    '',
    '### Negative scenarios',
    '',
    '- Dual-layer spec with Area 2 missing is rejected with an area-missing error.',
    '- Areas out of order are rejected with an area-order error.',
    '',
    '### Validation commands',
    '',
    '- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`',
  ].join('\n');
}

function dualLayerWellFormed() {
  return `${frontmatter('00149-dual-layer')}\n# Specification — Dual layer fixture\n\n${AREA1}\n\n${area1Prose()}\n\n${AREA2}\n\n${area2Brief()}\n`;
}

function areaBody(content, heading) {
  const start = content.indexOf(heading);
  if (start < 0) return null;
  const after = content.slice(start + heading.length);
  const nextArea = after.search(/^##\s/m);
  return nextArea < 0 ? after : after.slice(0, nextArea);
}

test('00149 AC1: well-formed dual-layer spec validates in authoring mode with format dual-layer', () => {
  const res = validate(dualLayerWellFormed(), { mode: 'authoring' });
  assert.equal(res.ok, true, `well-formed dual-layer spec must pass authoring validation: ${JSON.stringify(res.errors)}`);
  assert.equal(res.format, 'dual-layer', 'validator must report the exact format fallback "dual-layer"');
});

test('00149 AC1: areas out of order fail closed with an area-order error', () => {
  const swapped = dualLayerWellFormed().replace(AREA1, '__A1__').replace(AREA2, AREA1).replace('__A1__', AREA2);
  assert.ok(swapped.indexOf(AREA2) < swapped.indexOf(AREA1), 'fixture has Area 2 before Area 1');
  const res = validate(swapped, { mode: 'authoring' });
  assert.equal(res.ok, false, 'out-of-order areas must fail closed (exact fallback false)');
  assert.ok(
    res.errors.some((e) => /area.order|out.of.order/i.test(`${e.code || ''} ${e.message || ''}`)),
    `expected an area-order error, got: ${JSON.stringify(res.errors)}`
  );
});

test('00149 AC1: dual-layer spec missing Area 2 fails closed with an area-missing error', () => {
  const missing = `${frontmatter('00149-missing-a2')}\n# Specification — Dual layer fixture\n\n${AREA1}\n\n${area1Prose()}\n`;
  const res = validate(missing, { mode: 'authoring' });
  assert.equal(res.ok, false, 'missing Area 2 must fail closed (exact fallback false)');
  assert.ok(
    res.errors.some((e) => /area.missing|missing.*area|Area 2/i.test(`${e.code || ''} ${e.message || ''}`)),
    `expected an area-missing error, got: ${JSON.stringify(res.errors)}`
  );
});

test('00149 AC1 multi-attempt: missing-area and out-of-order report distinct error codes', () => {
  const missing = `${frontmatter('00149-missing-a2')}\n# Specification — Dual layer fixture\n\n${AREA1}\n\n${area1Prose()}\n`;
  const swapped = dualLayerWellFormed().replace(AREA1, '__A1__').replace(AREA2, AREA1).replace('__A1__', AREA2);
  const codeOf = (res, re) => (res.errors.find((e) => re.test(`${e.code || ''} ${e.message || ''}`)) || {}).code;
  const missingCode = codeOf(validate(missing, { mode: 'authoring' }), /area.missing|missing.*area|Area 2/i);
  const orderCode = codeOf(validate(swapped, { mode: 'authoring' }), /area.order|out.of.order/i);
  assert.equal(missingCode, 'area-missing', 'missing-area attempt must pin the exact code "area-missing"');
  assert.equal(orderCode, 'area-order', 'out-of-order attempt must pin the exact code "area-order"');
});

test('00149 AC2: Area 1 with a duplicated normative EARS list fails as a single-source defect', () => {
  const dup = dualLayerWellFormed().replace(
    'Human-owned decisions: exact area headings and Area 2 granularity floor.',
    'Human-owned decisions: exact area headings and Area 2 granularity floor.\n\n- AC1: The system shall duplicate the normative list in Area 1.'
  );
  const res = validate(dup, { mode: 'authoring' });
  assert.equal(res.ok, false, 'duplicated EARS list in Area 1 must fail (exact fallback false)');
  assert.ok(
    res.errors.some((e) => /single.source|duplicat/i.test(`${e.code || ''} ${e.message || ''}`)),
    `expected a single-source/duplication error, got: ${JSON.stringify(res.errors)}`
  );
});

test('00149 AC2: Area 1 empty of required content fails closed', () => {
  const empty = `${frontmatter('00149-empty-a1')}\n# Specification — Dual layer fixture\n\n${AREA1}\n\n\n\n${AREA2}\n\n${area2Brief()}\n`;
  const res = validate(empty, { mode: 'authoring' });
  assert.equal(res.ok, false, 'empty Area 1 must fail closed (exact fallback false)');
  assert.ok(
    res.errors.some((e) => /Area 1/i.test(`${e.code || ''} ${e.message || ''}`)),
    `expected an error naming Area 1, got: ${JSON.stringify(res.errors)}`
  );
});

test('00149 AC3: Area 2 carries ordered steps with Done-when gates, files, EARS, invariants, negatives, and validation commands', () => {
  const body = areaBody(dualLayerWellFormed(), AREA2);
  assert.ok(body, 'Area 2 body is locatable');
  assert.match(body, /Done when:/, 'Area 2 has Done-when gates');
  assert.match(body, /skills\/sdw-spec\/scripts\/validate_spec\.cjs/, 'Area 2 names exact files/symbols');
  assert.match(body, /^- AC\d+: .*shall .*$/m, 'Area 2 carries EARS acceptance criteria');
  assert.match(body, /invariants/i, 'Area 2 covers invariants and edge cases');
  assert.match(body, /negative/i, 'Area 2 covers negative scenarios');
  assert.match(body, /validate_spec\.cjs --mode=authoring/, 'Area 2 carries exact validation commands');
  const res = validate(dualLayerWellFormed(), { mode: 'authoring' });
  assert.equal(res.ok, true, `Area 2-complete spec must pass: ${JSON.stringify(res.errors)}`);
});

test('00149 AC3: Area 2 without Done-when gates fails closed', () => {
  const noDone = dualLayerWellFormed().split('Done when:').join('Finished at some point:');
  const res = validate(noDone, { mode: 'authoring' });
  assert.equal(res.ok, false, 'Area 2 without Done-when gates must fail (exact fallback false)');
  assert.ok(
    res.errors.some((e) => /Done when/i.test(`${e.code || ''} ${e.message || ''}`)),
    `expected a Done-when error, got: ${JSON.stringify(res.errors)}`
  );
});

test('00149 AC4: Area 1/Area 2 conflict surfaces as a specification defect with Area 2 normative', () => {
  const conflict = dualLayerWellFormed()
    .replace('Out of scope: forced migration of existing specs.', 'Out of scope: batch rewrite of all existing specs is forbidden.')
    .replace('2. Enforce per-area required content in validate_spec.cjs.', '2. Batch-rewrite every existing spec to dual-layer in place.');
  const res = validate(conflict, { mode: 'authoring' });
  assert.equal(res.ok, false, 'an Area 1/Area 2 conflict must fail validation (exact fallback false)');
  assert.ok(
    res.errors.some((e) => /conflict/i.test(`${e.code || ''} ${e.message || ''}`)),
    `expected a conflict defect error, got: ${JSON.stringify(res.errors)}`
  );
});

test('00149 AC1+AC4 consumer (sdw-spec producer): new-spec scaffolding creates both areas under pinned headings', () => {
  const content = creator.synthesizeCanonicalSpec({
    slug: '00099-dual-areas',
    title: 'Dual area scaffold',
    description: 'Scaffold ready for refine authoring.',
    acceptanceCriteria: ['Scaffold item one'],
    isTracker: false,
  });
  assert.ok(content.includes(AREA1), `scaffold must include Area 1 heading ${AREA1}`);
  assert.ok(content.includes(AREA2), `scaffold must include Area 2 heading ${AREA2}`);
  assert.ok(content.indexOf(AREA1) < content.indexOf(AREA2), 'Area 1 must precede Area 2 in the scaffold');
});

test('00149 AC1 foundation (spec_standard): standard pins both area headings in order', () => {
  const standard = fs.readFileSync(path.join(__dirname, '..', 'skills', 'sdw-spec', 'references', 'spec_standard.md'), 'utf8');
  assert.ok(standard.includes(AREA1), `spec_standard.md must pin Area 1 heading ${AREA1}`);
  assert.ok(standard.includes(AREA2), `spec_standard.md must pin Area 2 heading ${AREA2}`);
  assert.ok(standard.indexOf(AREA1) < standard.indexOf(AREA2), 'Area 1 must be pinned before Area 2');
});

test('00149 legacy + read-only: single-layer spec without markers validates as today and validation is read-only', (t) => {
  const legacy = `${frontmatter('00149-legacy')}\n# Specification — Legacy\n\n## Description\n\nLegacy prose.\n\n### Design Intent\n\nKeep working.\n\n## Acceptance Criteria\n\n- AC1: The system shall keep legacy specs valid.\n\n## Notes\n\nNone.\n\n## Out of Scope\n\n| Feature | Reason |\n|---|---|---|\n| Extra | Out of scope |\n\n## Assumptions & Open Questions\n\n| Assumption | Chosen default | Rationale | Confirmed |\n|---|---|---|---|\n| Default | Value | Sound rationale | y |\n\n## Definition of Ready (DoR)\n\n| Readiness Item | Requirement | Verification Method |\n|---|---|---|\n| Ready | Valid | Check |\n\n## Validation & Observation Notes\n\n### Telemetry & Observable Signals\n\n- Signals\n\n### Negative & Failing Test Scenarios\n\n- Rejection of invalid input\n`;
  const res = validate(legacy, { mode: 'authoring' });
  assert.equal(res.ok, true, `legacy single-layer spec must keep validating: ${JSON.stringify(res.errors)}`);
  assert.equal(res.format || 'single-layer', 'single-layer', 'legacy format fallback must read exactly "single-layer"');

  const tmp = path.join(__dirname, `tmp-00149-legacy-${process.pid}.md`);
  fs.writeFileSync(tmp, legacy, 'utf8');
  t.after(() => fs.rmSync(tmp, { force: true }));
  const before = fs.readFileSync(tmp, 'utf8');
  const fileRes = validateSpec.validateFile(tmp, { mode: 'authoring' });
  assert.equal(fileRes.ok, true, 'legacy file validates');
  assert.equal(fs.readFileSync(tmp, 'utf8'), before, 'validation must not mutate its read-only input');

  const partial = `${legacy}\n${AREA1}\n\nPartial marker with legacy body.\n`;
  const partialRes = validate(partial, { mode: 'authoring' });
  assert.equal(partialRes.ok, false, 'partial area markers must fail closed instead of a silent legacy read (exact fallback false)');
});
