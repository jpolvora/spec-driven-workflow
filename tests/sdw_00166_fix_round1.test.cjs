'use strict';

// Step 7 fix round 1 regressions for spec 00166.
// CR-002: spec_standard.md and the spec_creator scaffold must emit the
// invariants heading at the level validate_spec.cjs requires
// (`## Invariants & Edge Cases`), so a spec scaffolded then validated
// passes the invariants-heading gate.
// CR-003: FEATURES.md / README.md / routing_table.md must describe the
// canonical format and agent-authored constitution, not the retired
// Part 1 / Part 2 headings or a deterministic constitution fold.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const validateSpec = require('../skills/sdw-spec/scripts/validate_spec.cjs');
const { validate } = validateSpec;
const specCreator = require('../skills/sdw-spec/scripts/spec_creator.cjs');
const { canonicalSpec: sharedCanonicalSpec } = require('./fixtures/canonical_spec.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');

function readRepo(rel) {
  return fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
}

function errorCodes(res) {
  return (res.errors || []).map((e) => e.code);
}

// --- CR-002 -----------------------------------------------------------------

test('CR-002: spec_standard.md documents ## Invariants & Edge Cases, matching the validator', () => {
  const standard = readRepo('skills/sdw-spec/references/spec_standard.md');
  assert.ok(
    standard.includes('`## Invariants & Edge Cases`'),
    'spec_standard.md must document the invariants section as `## Invariants & Edge Cases`'
  );
  assert.ok(
    !standard.includes('`### Invariants & Edge Cases`'),
    'spec_standard.md must not document the invariants section as `### Invariants & Edge Cases`'
  );
});

test('CR-002: a tracker spec following the documented ## heading passes the invariants gate', () => {
  // Draft + github + persisted-state trigger puts the spec inside the
  // invariants gate; the shared fixture carries `## Invariants & Edge Cases`
  // with all five topics and a Memory Reconciliation section.
  const spec = sharedCanonicalSpec({
    slug: '00166-invariants-doc',
    title: 'Invariants doc fixture',
    source: 'github',
    status: 'draft',
    extraHuman: 'Persisted state is updated by this specification.',
  });
  const res = validate(spec, { mode: 'authoring' });
  const codes = errorCodes(res);
  assert.ok(!codes.includes('invariants-heading'), `documented ## heading must pass invariants-heading: ${JSON.stringify(res.errors)}`);
  assert.ok(!codes.some((c) => String(c).startsWith('invariants-')), `no invariants finding may remain: ${JSON.stringify(res.errors)}`);

  // The retired documented level is exactly what the gate rejects, so the
  // doc and the validator must stay at the same level from now on.
  const h3Spec = spec.replace('\n## Invariants & Edge Cases\n', '\n### Invariants & Edge Cases\n');
  const h3Res = validate(h3Spec, { mode: 'authoring' });
  assert.ok(errorCodes(h3Res).includes('invariants-heading'), 'a ### invariants heading must fail invariants-heading');
});

test('CR-002: a tracker spec scaffolded by synthesizeCanonicalSpec emits ## heading and passes invariants-heading', () => {
  const scaffold = specCreator.synthesizeCanonicalSpec({
    id: '166',
    slug: '00166-scaffold-invariants',
    title: 'Scaffold invariants fixture',
    source: 'github',
    sourceIssue: '166',
    type: 'feature',
    specDate: '2026-12-15',
    description: 'Persisted shared state is updated by this imported specification.',
    acceptanceCriteria: ['The system shall store the imported state.'],
    isTracker: true,
  });
  assert.match(scaffold, /^## Invariants & Edge Cases\s*$/m, 'tracker scaffold must emit the ## invariants heading');
  assert.ok(!/^### Invariants & Edge Cases\s*$/m.test(scaffold), 'tracker scaffold must not emit a ### invariants heading');
  const res = validate(scaffold, { mode: 'authoring' });
  assert.ok(
    !errorCodes(res).includes('invariants-heading'),
    `scaffolded-then-validated spec must pass invariants-heading: ${JSON.stringify(res.errors)}`
  );
});

test('CR-002: the structured remote scaffold emits ## heading with no ### duplicate', () => {
  const remote = specCreator.synthesizeCanonicalSpec({
    id: null,
    slug: '00166-remote-invariants',
    title: 'Remote invariants fixture',
    source: 'github',
    type: 'feature',
    specDate: '2026-12-15',
    remoteIssue: true,
    goal: 'Prove the remote scaffold heading level.',
    steps: [{ text: 'Render the remote body.', doneWhen: 'authoring validation passes invariants-heading.' }],
    acceptanceCriteria: ['The system shall render the remote body.'],
  });
  assert.match(remote, /^## Invariants & Edge Cases\s*$/m, 'structured remote scaffold must emit the ## invariants heading');
  assert.ok(!/^### Invariants & Edge Cases\s*$/m.test(remote), 'structured remote scaffold must not emit a ### invariants heading');
  const res = validate(remote, { mode: 'authoring' });
  assert.ok(
    !errorCodes(res).includes('invariants-heading'),
    `remote scaffold must pass invariants-heading: ${JSON.stringify(res.errors)}`
  );
});

// --- CR-003 -----------------------------------------------------------------

test('CR-003: FEATURES.md describes the canonical format and agent-authored constitution', () => {
  const features = readRepo('FEATURES.md');
  assert.ok(!features.includes('Part 1 for humans'), 'FEATURES.md must not advertise the retired Part 1 heading');
  assert.ok(!features.includes('Part 2 for the implementing agent'), 'FEATURES.md must not advertise the retired Part 2 heading');
  assert.ok(!features.includes('Folds every implemented specification'), 'FEATURES.md must not describe a deterministic constitution fold on bootstrap');
  assert.ok(!features.includes('Folds one delivered specification'), 'FEATURES.md must not describe a deterministic constitution fold on update');
  assert.ok(features.includes('## Implementation Plan'), 'FEATURES.md must name the canonical ## Implementation Plan heading');
  assert.ok(features.includes('full title as H1'), 'FEATURES.md must describe the full-title H1');
  assert.ok(features.includes('agent-state block'), 'FEATURES.md must describe agent-authored agent-state blocks');
  assert.ok(features.includes('current-state-missing'), 'FEATURES.md must name the current-state-missing report');
  assert.ok(features.includes('spec-validation:'), 'FEATURES.md must name the spec-validation advisory report');
});

test('CR-003: README.md and routing_table.md use canonical vocabulary', () => {
  const readme = readRepo('README.md');
  assert.ok(!readme.includes('derived only from implemented specifications'), 'README.md must not describe the constitution as derived from specification bodies');
  assert.ok(readme.includes('agent-state block'), 'README.md must describe agent-state block preservation');

  const routing = readRepo('skills/sdw-router/references/routing_table.md');
  assert.ok(!routing.includes('Part 1 for humans'), 'routing_table.md must not advertise the retired Part 1 heading');
  assert.ok(!routing.includes('Part 2 for the implementing agent'), 'routing_table.md must not advertise the retired Part 2 heading');
  assert.ok(routing.includes('## Implementation Plan'), 'routing_table.md must name the canonical ## Implementation Plan heading');
  assert.ok(routing.includes('full title as H1'), 'routing_table.md must describe the full-title H1');
});
