'use strict';

// 00149 AC5/AC6/AC7 (Test Authoring: Workflows & Integration).
// Pinned headings match task 1 exactly (checkpoint 787ff88):
// Area 1 human prose on top, Area 2 executor brief below, one file.
// TDD: AC5/AC6 structural fail-closed behavior is implemented (green);
// malformed markers (AC6) and the AC7 update/migration flows are not, so
// those assertions fail until the implementation lands. Failing here is the
// point: each red test pins the exact fallback the fix must produce.
//
// Coverage map for the stateful/adversarial requirements:
// - multi-attempt with distinct errors: missing-Area1 vs Area2-empty codes.
// - failure-after-completion: invalid specs never mutate their file; a
//   created revision never rewrites its original.
// - read-only inputs: validateFile leaves every fixture byte-identical.
// - legacy predating markers: full legacy spec validates in every mode.
// Consumer derivation (outside validate_spec.cjs / spec_creator.cjs /
// spec_standard.md): the `sdw-spec validate` subcommand surface
// (skills/sdw-spec/scripts/sdw_spec.cjs cmdValidate) wraps the validator,
// and the `sdw-spec update` revision flow (createSpecRevision) is the
// explicit-request channel AC7 must extend.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const validateSpec = require('../skills/sdw-spec/scripts/validate_spec.cjs');
const { GitHubProvider } = require('../skills/sdw-spec/scripts/providers/github.cjs');
const { validate } = validateSpec;
const creator = require('../skills/sdw-spec/scripts/spec_creator.cjs');
const sdwSpec = require('../skills/sdw-spec/scripts/sdw_spec.cjs');

// 00172-a AC2 create surface. Accepted export names mirror the areas file;
// all resolve to the same remote-only authoring contract.
function loadRemoteCreate() {
  const fn = creator.createRemoteIssue || creator.createScmIssue || creator.authorRemoteIssue;
  if (typeof fn !== 'function') {
    throw new Error('00172 AC2: spec_creator.cjs must export the remote-only create surface (createRemoteIssue(options)).');
  }
  return fn;
}

function issueProviderSpy(calls) {
  return {
    async createWorkItem(options) {
      calls.push(options);
      return { id: '42', title: options.title || '', url: 'https://github.com/org/repo/issues/42', state: 'open' };
    },
  };
}

const AREA1 = '## Part 1 — For humans';
const AREA2 = '## Part 2 — For the implementing agent';

function frontmatter(slug) {
  return `---\nid: "225"\nslug: ${slug}\ntitle: "Dual layer fixture"\nsource: local\nstatus: draft\nspecDate: 2026-12-15\n---`;
}

function area1Prose() {
  return [
    'Goal: ship dual-layer specs so reviewers decide in minutes.',
    'Why: one hierarchy serving two opposite readers taxes both.',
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

// Fully valid legacy single-layer spec (predates area markers).
function legacyWellFormed() {
  return `${frontmatter('00149-legacy')}\n# Specification — Legacy\n\n## Description\n\nLegacy prose.\n\n### Design Intent\n\nKeep working.\n\n## Acceptance Criteria\n\n- AC1: The system shall keep legacy specs valid.\n\n## Notes\n\nNone.\n\n## Out of Scope\n\n| Feature | Reason |\n|---|---|---|\n| Extra | Out of scope |\n\n## Assumptions & Open Questions\n\n| Assumption | Chosen default | Rationale | Confirmed |\n|---|---|---|---|\n| Default | Value | Sound rationale | y |\n\n## Definition of Ready (DoR)\n\n| Readiness Item | Requirement | Verification Method |\n|---|---|---|\n| Ready | Valid | Check |\n\n## Validation & Observation Notes\n\n### Telemetry & Observable Signals\n\n- Signals\n\n### Negative & Failing Test Scenarios\n\n- Rejection of invalid input\n`;
}

function areaBody(content, heading, other) {
  const start = content.indexOf(heading);
  assert.ok(start >= 0, `heading present: ${heading}`);
  const after = content.slice(start + heading.length);
  const end = after.indexOf(other);
  return end < 0 ? after : after.slice(0, end);
}

function codesOf(res) {
  return res.errors.map((e) => e.code);
}

// --- AC5: fail closed in authoring mode ---------------------------------

test('00149 AC5: dual-layer spec missing Area 1 fails closed with exact code area-missing', () => {
  const missing = `${frontmatter('00149-missing-a1')}\n# Specification — Dual layer fixture\n\n${AREA2}\n\n${area2Brief()}\n`;
  const res = validate(missing, { mode: 'authoring' });
  assert.equal(res.ok, false, 'missing Area 1 must fail closed (exact fallback false)');
  assert.equal(res.format, 'dual-layer', 'any area marker reads exactly "dual-layer"');
  const code = codesOf(res).find((c) => c === 'area-missing');
  assert.equal(code, 'area-missing', 'missing Area 1 pins the exact code "area-missing"');
});

test('00149 AC5: dual-layer spec with Area 2 empty of required content fails closed with exact code area2-empty', () => {
  const empty = `${frontmatter('00149-empty-a2')}\n# Specification — Dual layer fixture\n\n${AREA1}\n\n${area1Prose()}\n\n${AREA2}\n\n`;
  const res = validate(empty, { mode: 'authoring' });
  assert.equal(res.ok, false, 'empty Area 2 must fail closed (exact fallback false)');
  const code = codesOf(res).find((c) => c === 'area2-empty');
  assert.equal(code, 'area2-empty', 'empty Area 2 pins the exact code "area2-empty"');
});

test('00149 AC5: Area 1 missing a required topic fails closed with exact code area1-content', () => {
  const thin = dualLayerWellFormed().replace(
    'Human-owned decisions: exact area headings and Area 2 granularity floor.',
    ''
  );
  const res = validate(thin, { mode: 'authoring' });
  assert.equal(res.ok, false, 'Area 1 without human-owned decisions must fail closed (exact fallback false)');
  const code = codesOf(res).find((c) => c === 'area1-content');
  assert.equal(code, 'area1-content', 'thin Area 1 pins the exact code "area1-content"');
});

test('00149 AC5 multi-attempt: missing Area 1 and empty Area 2 report distinct exact codes', () => {
  const missing = `${frontmatter('00149-missing-a1')}\n# Specification — Dual layer fixture\n\n${AREA2}\n\n${area2Brief()}\n`;
  const empty = `${frontmatter('00149-empty-a2')}\n# Specification — Dual layer fixture\n\n${AREA1}\n\n${area1Prose()}\n\n${AREA2}\n\n`;
  const first = codesOf(validate(missing, { mode: 'authoring' })).find((c) => c === 'area-missing');
  const second = codesOf(validate(empty, { mode: 'authoring' })).find((c) => c === 'area2-empty');
  assert.equal(first, 'area-missing', 'first attempt pins exactly "area-missing"');
  assert.equal(second, 'area2-empty', 'second attempt pins exactly "area2-empty"');
  assert.notEqual(first, second, 'repeated attempts surface distinct errors, never one blended verdict');
});

test('00149 AC5 failure-after-completion: validating an invalid spec is read-only and deterministic across attempts', (t) => {
  const invalid = `${frontmatter('00149-missing-a2')}\n# Specification — Dual layer fixture\n\n${AREA1}\n\n${area1Prose()}\n`;
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), '00149-ac5-')), 'invalid.md');
  fs.writeFileSync(tmp, invalid, 'utf8');
  t.after(() => fs.rmSync(path.dirname(tmp), { recursive: true, force: true }));
  const before = fs.readFileSync(tmp, 'utf8');
  const first = validateSpec.validateFile(tmp, { mode: 'authoring' });
  const second = validateSpec.validateFile(tmp, { mode: 'authoring' });
  assert.equal(first.ok, false, 'invalid dual-layer spec fails (exact fallback false)');
  assert.equal(second.ok, false, 'repeat validation still fails (exact fallback false)');
  assert.deepEqual(codesOf(second), codesOf(first), 'repeated attempts report identical error codes');
  assert.equal(fs.readFileSync(tmp, 'utf8'), before, 'failed validation leaves the read-only input byte-identical');
});

// --- AC6: legacy unchanged, partial/malformed fail closed ------------------

test('00149 AC6: legacy single-layer spec validates exactly as today in every mode', () => {
  const legacy = legacyWellFormed();
  const authoring = validate(legacy, { mode: 'authoring' });
  assert.equal(authoring.ok, true, `legacy must pass authoring: ${JSON.stringify(authoring.errors)}`);
  assert.equal(authoring.format, 'single-layer', 'legacy format fallback reads exactly "single-layer"');
  const compat = validate(legacy, { mode: 'compat' });
  assert.equal(compat.ok, true, `legacy must pass compat: ${JSON.stringify(compat.errors)}`);
  assert.equal(compat.format, 'single-layer', 'legacy format fallback reads exactly "single-layer" in compat');
});

test('00149 AC6: partial markers fail closed in compat mode too, never a silent legacy read', () => {
  const partial = `${legacyWellFormed()}\n${AREA1}\n\nPartial marker with legacy body.\n`;
  const res = validate(partial, { mode: 'compat' });
  assert.equal(res.ok, false, 'partial markers must fail closed in compat (exact fallback false)');
  assert.equal(res.format, 'dual-layer', 'any marker reads exactly "dual-layer", even in compat');
  const code = codesOf(res).find((c) => c === 'area-missing');
  assert.equal(code, 'area-missing', 'partial markers pin the exact code "area-missing"');
});

test('00149 AC6: malformed Area 1 marker (ASCII hyphen for em dash) fails closed instead of a silent legacy read', () => {
  const malformed = `${legacyWellFormed()}\n## Part 1 - For humans\n\nMalformed marker body.\n`;
  const res = validate(malformed, { mode: 'authoring' });
  assert.equal(res.ok, false, 'malformed Area 1 marker must fail closed (exact fallback false)');
  assert.equal(res.format, 'dual-layer', 'a near-miss area marker reads exactly "dual-layer", never "single-layer"');
});

test('00149 AC6: malformed Area 2 marker fails closed instead of a silent legacy read', () => {
  const malformed = `${legacyWellFormed()}\n## Part 2 - For the implementing agent\n\nMalformed marker body.\n`;
  const res = validate(malformed, { mode: 'authoring' });
  assert.equal(res.ok, false, 'malformed Area 2 marker must fail closed (exact fallback false)');
  assert.equal(res.format, 'dual-layer', 'a near-miss area marker reads exactly "dual-layer", never "single-layer"');
});

test('00149 AC6 CR-001: zero-whitespace-around-separator Area 1 markers fail closed with exact code area-malformed', () => {
  const shapes = [
    '## Part 1—For humans',
    '## Part 1 —For humans',
    '## Part 1 -For humans',
    '## Part 1:For humans',
    '## Part 1 --For humans',
  ];
  for (const marker of shapes) {
    const res = validate(`${legacyWellFormed()}\n${marker}\n\nMalformed marker body.\n`, { mode: 'authoring' });
    assert.equal(res.ok, false, `${marker} must fail closed (exact fallback false)`);
    assert.equal(res.format, 'dual-layer', `${marker} reads exactly "dual-layer", never "single-layer"`);
    assert.equal(codesOf(res).find((c) => c === 'area-malformed'), 'area-malformed', `${marker} pins the exact code "area-malformed"`);
  }
});

test('00149 AC6 CR-001: zero-whitespace-around-separator Area 2 markers fail closed with exact code area-malformed', () => {
  const shapes = [
    '## Part 2—For the implementing agent',
    '## Part 2 —For the implementing agent',
    '## Part 2 -For the implementing agent',
    '## Part 2:For the implementing agent',
  ];
  for (const marker of shapes) {
    const res = validate(`${legacyWellFormed()}\n${marker}\n\nMalformed marker body.\n`, { mode: 'authoring' });
    assert.equal(res.ok, false, `${marker} must fail closed (exact fallback false)`);
    assert.equal(res.format, 'dual-layer', `${marker} reads exactly "dual-layer", never "single-layer"`);
    assert.equal(codesOf(res).find((c) => c === 'area-malformed'), 'area-malformed', `${marker} pins the exact code "area-malformed"`);
  }
});

test('00149 AC6 CR-001: unrelated Part headings still read single-layer after the zero-whitespace fix', () => {
  for (const marker of ['## Part 1: Something else', '## Part 3 — For humans']) {
    const res = validate(`${legacyWellFormed()}\n${marker}\n\nUnrelated body.\n`, { mode: 'authoring' });
    assert.equal(res.format, 'single-layer', `${marker} is not an area marker and stays "single-layer"`);
    assert.equal(res.ok, true, `${marker} must not newly fail closed: ${JSON.stringify(res.errors)}`);
  }
});

// --- AC7: drifted-area rewrite + on-request legacy migration -------------

function isolatedRoot(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), '00149-ac7-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  return root;
}

test('00149 AC7: on explicit request a legacy spec is rewritten to dual-layer as a new revision leaving the original untouched', (t) => {
  const root = isolatedRoot(t);
  const specsDir = path.join(root, '.sdw', 'specs');
  const originalFile = path.join(specsDir, '00149-legacy-one.md');
  fs.writeFileSync(originalFile, legacyWellFormed().replace('slug: 00149-legacy', 'slug: 00149-legacy-one'), 'utf8');
  const before = fs.readFileSync(originalFile, 'utf8');

  // Explicit user request for dual-layer rewrite (proposed contract: the
  // update flow honors `toDualLayer` and preserves the verbatim-copy
  // guarantee for the original).
  const revised = creator.createSpecRevision('00149-legacy-one', { root, toDualLayer: true });

  assert.equal(fs.readFileSync(originalFile, 'utf8'), before, 'original stays byte-identical after the requested rewrite');
  assert.ok(fs.existsSync(revised.filePath), 'requested rewrite writes a new revision file');
  const next = fs.readFileSync(revised.filePath, 'utf8');
  assert.ok(next.includes(AREA1), `new revision carries Area 1 heading ${AREA1}`);
  assert.ok(next.includes(AREA2), `new revision carries Area 2 heading ${AREA2}`);
  assert.ok(next.indexOf(AREA1) < next.indexOf(AREA2), 'Area 1 precedes Area 2 in the new revision');
  const res = validate(next, { mode: 'authoring' });
  assert.equal(res.format, 'dual-layer', 'migrated revision reads exactly "dual-layer"');
});

test('00149 AC7: updating a dual-layer spec rewrites the drifted area and leaves the other area byte-identical', (t) => {
  const root = isolatedRoot(t);
  const specsDir = path.join(root, '.sdw', 'specs');
  const originalFile = path.join(specsDir, '00151-dual-area-drift.md');
  fs.writeFileSync(originalFile, dualLayerWellFormed().replace('slug: 00149-dual-layer', 'slug: 00151-dual-area-drift'), 'utf8');
  const before = fs.readFileSync(originalFile, 'utf8');
  const area1Before = areaBody(before, AREA1, AREA2);

  const rewrittenArea2 = [
    '### Steps',
    '',
    '1. Drift fix applied: re-pin the executor brief for the drifted step.',
    '   Done when: `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` passes on the revised file.',
    '',
    'Exact files and symbols: skills/sdw-spec/scripts/validate_spec.cjs `validate()`.',
    '',
    '### Acceptance Criteria',
    '',
    '- AC1: When a dual-layer specification drifts, the system shall rewrite the drifted area and leave the other area consistent.',
    '',
    '### Invariants & Edge Cases',
    '',
    '- Producers: sdw-spec update flow; consumers: executor implementer.',
    '- Ordering keys: newest revision wins; history stays in prior revisions.',
    '- Legacy data: prior revision files stay on disk untouched.',
    '- Multi-attempt and failure-after-success sequences: a failed rewrite keeps the original byte-identical.',
    '',
    '### Negative scenarios',
    '',
    '- Rewriting the drifted area must not alter the other area.',
    '',
    '### Validation commands',
    '',
    '- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`',
  ].join('\n');

  // Drifted-area-only update (proposed contract: the update flow honors a
  // replacement Area 2 and preserves Area 1 verbatim).
  const revised = creator.createSpecRevision('00151-dual-area-drift', { root, area2: rewrittenArea2 });

  assert.equal(fs.readFileSync(originalFile, 'utf8'), before, 'original stays byte-identical after the drifted-area rewrite');
  const next = fs.readFileSync(revised.filePath, 'utf8');
  assert.ok(next.includes('Drift fix applied'), 'new revision carries the rewritten drifted area');
  assert.equal(areaBody(next, AREA1, AREA2), area1Before, 'the untouched area stays byte-identical in the new revision');
});

// --- Consumer derivation: sdw-spec validate subcommand wraps the validator --

test('00149 AC5+AC6 consumer (sdw-spec validate): subcommand exit codes follow area verdicts exactly', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), '00149-consumer-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const bad = path.join(dir, 'out-of-order.md');
  const swapped = dualLayerWellFormed().replace(AREA1, '__A1__').replace(AREA2, AREA1).replace('__A1__', AREA2);
  fs.writeFileSync(bad, swapped, 'utf8');
  const good = path.join(dir, 'legacy.md');
  fs.writeFileSync(good, legacyWellFormed(), 'utf8');

  const logs = [];
  const errors = [];
  const origLog = console.log;
  const origError = console.error;
  const origWarn = console.warn;
  console.log = (...args) => logs.push(args.join(' '));
  console.error = (...args) => errors.push(args.join(' '));
  console.warn = (...args) => errors.push(args.join(' '));
  t.after(() => {
    console.log = origLog;
    console.error = origError;
    console.warn = origWarn;
  });

  const badCode = sdwSpec.cmdValidate({ target: bad, mode: 'authoring' });
  assert.equal(badCode, 1, 'out-of-order dual-layer spec exits exactly 1 through the sdw-spec validate consumer');
  const goodCode = sdwSpec.cmdValidate({ target: good, mode: 'authoring' });
  assert.equal(goodCode, 0, 'legacy single-layer spec exits exactly 0 through the sdw-spec validate consumer');
});

// --- 00172-a AC2: malformed/partial markers fail closed before remote create -

async function expectRemoteRefusal(createRemoteIssue, body, codeRe, calls, label) {
  const before = body;
  await assert.rejects(
    () => createRemoteIssue({
      title: label,
      body,
      scmProvider: issueProviderSpy(calls),
      provider: issueProviderSpy(calls),
    }),
    (err) => {
      assert.match(err.message, codeRe, `${label} must report the existing dual-layer near-miss error`);
      return true;
    }
  );
  assert.equal(calls.length, 0, `${label} must refuse before createWorkItem runs`);
  assert.equal(body, before, `${label} validation is read-only on its input body`);
}

test('00172 AC2: near-miss "## Part 1: For humans" marker is refused before gh issue create runs', async () => {
  const createRemoteIssue = loadRemoteCreate();
  const calls = [];
  const nearMiss = dualLayerWellFormed().replace(AREA1, '## Part 1: For humans');
  await expectRemoteRefusal(createRemoteIssue, nearMiss, /area-malformed/, calls, 'near-miss Area 1 marker');
});

test('00172 AC2: body missing Area 2 is refused with area-missing before createWorkItem runs', async () => {
  const createRemoteIssue = loadRemoteCreate();
  const calls = [];
  const missing = `${frontmatter('00172-missing-a2')}\n# Specification — Dual layer fixture\n\n${AREA1}\n\n${area1Prose()}\n`;
  await expectRemoteRefusal(createRemoteIssue, missing, /area-missing/, calls, 'missing Area 2');
});

test('00172 AC2 multi-attempt: distinct near-miss errors refuse twice, then a valid body creates exactly once', async (t) => {
  const createRemoteIssue = loadRemoteCreate();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), '00172-workflows-multi-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const calls = [];
  const nearMiss = dualLayerWellFormed().replace(AREA1, '## Part 2 - For the implementing agent');
  const missing = `${frontmatter('00172-missing-a2')}\n# Specification — Dual layer fixture\n\n${AREA1}\n\n${area1Prose()}\n`;

  await expectRemoteRefusal(createRemoteIssue, nearMiss, /area-malformed/, calls, 'first attempt: malformed marker');
  await expectRemoteRefusal(createRemoteIssue, missing, /area-missing/, calls, 'second attempt: missing Area 2');
  assert.equal(calls.length, 0, 'neither failed attempt may create a remote issue');

  // Failure after completion: the two refusals do not poison a later valid authoring.
  await createRemoteIssue({
    root,
    title: 'valid after two refusals',
    body: dualLayerWellFormed(),
    scmProvider: issueProviderSpy(calls),
    provider: issueProviderSpy(calls),
  });
  assert.equal(calls.length, 1, 'a valid body after two refusals creates exactly one remote issue');
});

test('00172 AC1 remediation: incomplete structured input is refused before the provider call, naming validation errors', async (t) => {
  const createRemoteIssue = loadRemoteCreate();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), '00172-workflows-structured-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const calls = [];
  const spy = issueProviderSpy(calls);

  // Structured mode engaged but criteria carry no EARS wording.
  await assert.rejects(
    () => createRemoteIssue({
      title: 'Incomplete structured fixture',
      provider: 'github',
      description: 'Structured input whose criteria are not EARS.',
      steps: [{ text: 'Render the body.', doneWhen: 'validation passes.' }],
      acceptanceCriteria: ['render the body somehow'],
      scmProvider: spy,
    }),
    (err) => {
      assert.match(err.message, /ac-ears|area2-acceptance-criteria/, `refusal must name the validation error: ${err.message}`);
      return true;
    }
  );
  assert.equal(calls.length, 0, 'non-EARS structured input must refuse before createWorkItem runs');

  // Structured mode engaged with no acceptance criteria at all.
  await assert.rejects(
    () => createRemoteIssue({
      title: 'Missing criteria fixture',
      provider: 'github',
      description: 'Structured input with steps but no criteria.',
      steps: [{ text: 'Render the body.', doneWhen: 'validation passes.' }],
      scmProvider: spy,
    }),
    (err) => {
      assert.match(err.message, /acceptance-criteria/, `refusal must name the missing-criteria validation error: ${err.message}`);
      return true;
    }
  );
  assert.equal(calls.length, 0, 'missing criteria must refuse before createWorkItem runs');

  // Failure-after-refusal: complete structured input still creates exactly once.
  await createRemoteIssue({
    root,
    title: 'Complete after refusals',
    provider: 'github',
    description: 'Complete structured input after two refusals.',
    acceptanceCriteria: ['The system shall create the remote issue after prior refusals.'],
    scmProvider: spy,
  });
  assert.equal(calls.length, 1, 'complete structured input after refusals creates exactly once');
});

// CR-003: a retry for the identical title+body returns the normalized item
// recorded under {stateDir}/scm-created without a second provider call; a
// failed create records nothing and can be retried.
test('00172 CR-003: retry after simulated reporting failure returns the recorded URL and calls the provider once', async (t) => {
  const createRemoteIssue = loadRemoteCreate();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), '00172-workflows-record-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const body = dualLayerWellFormed();
  const calls = [];
  const provider = issueProviderSpy(calls);
  const options = {
    root,
    title: 'Recorded URL retry fixture',
    body,
    scmProvider: provider,
    provider: 'github'
  };

  const firstAttempt = await createRemoteIssue(options);
  // Simulate reporting failure after the provider call: the caller discards
  // the first result and retries the identical request.
  assert.strictEqual(firstAttempt.id, '42');
  assert.strictEqual(firstAttempt.url, 'https://github.com/org/repo/issues/42');
  const retry = await createRemoteIssue(options);

  assert.strictEqual(calls.length, 1, 'retry must not call createWorkItem a second time');
  assert.strictEqual(retry.id, firstAttempt.id, 'retry returns the recorded normalized id');
  assert.strictEqual(retry.title, firstAttempt.title, 'retry returns the recorded normalized title');
  assert.strictEqual(retry.url, firstAttempt.url, 'retry returns the recorded URL');
  assert.strictEqual(retry.state, firstAttempt.state, 'retry returns the recorded state');
  assert.strictEqual(retry.body, body, 'retry keeps the authored body');

  const stateDir = path.join(root, '.sdw', 'state');
  const recordDir = path.join(stateDir, 'scm-created');
  const records = fs.existsSync(recordDir) ? fs.readdirSync(recordDir).filter(f => f.endsWith('.json')) : [];
  assert.strictEqual(records.length, 1, 'one dedupe record is persisted under stateDir/scm-created');
  assert.equal(fs.existsSync(path.join(root, '.sdw', 'specs')), false, 'no local specs directory or registry may be written');

  // Failed create: provider error leaves no record and no local artifact, and a
  // later valid retry calls the provider again.
  const failRoot = fs.mkdtempSync(path.join(os.tmpdir(), '00172-workflows-fail-'));
  t.after(() => fs.rmSync(failRoot, { recursive: true, force: true }));
  const failCalls = [];
  await assert.rejects(
    () => createRemoteIssue({
      root: failRoot,
      title: 'Failed create fixture',
      body,
      provider: 'github',
      scmProvider: {
        async createWorkItem(options) {
          failCalls.push(options);
          throw new Error('simulated provider create failure');
        }
      }
    }),
    /simulated provider create failure/
  );
  assert.strictEqual(failCalls.length, 1, 'failed create calls the provider once');
  assert.equal(
    fs.existsSync(path.join(failRoot, '.sdw', 'state', 'scm-created')),
    false,
    'failed create must persist no dedupe record'
  );
  assert.equal(fs.existsSync(path.join(failRoot, '.sdw', 'specs')), false, 'failed create writes no local spec');
});

// CR-003: the dedupe key includes the provider (cross-provider identical
// title+body creates via the requested provider) and records expire after 30
// days (expired record ignored, fresh create proceeds and overwrites it).
test('00172 CR-003: dedupe record is provider-scoped and expires after 30 days', async (t) => {
  const createRemoteIssue = loadRemoteCreate();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), '00172-workflows-provider-ttl-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const body = dualLayerWellFormed();
  const ghCalls = [];
  const adoItems = [];
  const ghProvider = issueProviderSpy(ghCalls);
  const adoProvider = {
    async createWorkItem(options) {
      adoItems.push(options);
      return {
        id: '88',
        title: options.title || '',
        url: 'https://dev.azure.com/org/proj/_workitems/edit/88',
        state: 'active',
      };
    },
  };
  const shared = { root, title: 'Provider scoped fixture', body };

  const ghItem = await createRemoteIssue({ ...shared, provider: 'github', scmProvider: ghProvider });
  assert.strictEqual(ghItem.id, '42');
  assert.strictEqual(ghCalls.length, 1, 'GitHub create runs once');

  const adoItem = await createRemoteIssue({ ...shared, provider: 'ado', scmProvider: adoProvider });
  assert.strictEqual(adoItem.id, '88', 'same title+body via ADO must create a new ADO item, not reuse GitHub item');
  assert.strictEqual(adoItems.length, 1, 'ADO create runs for the requested provider');
  assert.match(adoItem.url, /dev\.azure\.com/, 'ADO result carries the ADO URL');
  assert.strictEqual(ghCalls.length, 1, 'cross-provider request must not create a second GitHub item');

  const recordDir = path.join(root, '.sdw', 'state', 'scm-created');
  const recordFiles = fs.readdirSync(recordDir).filter((f) => f.endsWith('.json'));
  assert.strictEqual(recordFiles.length, 2, 'provider-scoped key yields one record per provider');
  const records = recordFiles.map((f) => JSON.parse(fs.readFileSync(path.join(recordDir, f), 'utf8')));
  assert.deepStrictEqual(records.map((r) => r.provider).sort(), ['ado', 'github'], 'each record stores its provider');
  for (const record of records) {
    assert.ok(Number.isFinite(Date.parse(record.createdAt)), 'record carries createdAt');
  }

  // Expire the GitHub record (31 days old): a fresh create must proceed and
  // overwrite the expired record.
  const ghRecordPath = recordFiles
    .map((f) => path.join(recordDir, f))
    .find((full) => JSON.parse(fs.readFileSync(full, 'utf8')).provider === 'github');
  const expired = JSON.parse(fs.readFileSync(ghRecordPath, 'utf8'));
  expired.createdAt = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString();
  fs.writeFileSync(ghRecordPath, JSON.stringify(expired, null, 2), 'utf8');

  const freshGhItem = await createRemoteIssue({ ...shared, provider: 'github', scmProvider: ghProvider });
  assert.strictEqual(ghCalls.length, 2, 'expired record is ignored and a fresh provider create runs');
  assert.strictEqual(freshGhItem.id, '42');
  const rewritten = JSON.parse(fs.readFileSync(ghRecordPath, 'utf8'));
  assert.ok(Date.now() - Date.parse(rewritten.createdAt) < 60 * 1000, 'fresh create overwrites the record with a new createdAt');
});

// CR-004: a pending record is written before the provider call so a created
// item with unparseable output is reconciled by query and never duplicated.
test('00172 CR-004: unparsed create keeps a pending record and retry reconciles with one provider create', async (t) => {
  const createRemoteIssue = loadRemoteCreate();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), '00172-workflows-pending-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const body = dualLayerWellFormed();
  const title = 'Unparsed create fixture';
  let createCalls = 0;
  let queryCalls = 0;
  const provider = {
    async createWorkItem(options) {
      createCalls += 1;
      return { id: '', title: options.title || '', url: '', state: 'open' };
    },
    async queryWorkItems() {
      queryCalls += 1;
      if (queryCalls === 1) throw new Error('query temporarily unavailable');
      return [{
        id: '99',
        title,
        description: body,
        url: 'https://github.com/org/repo/issues/99',
        state: 'open',
      }];
    },
  };
  const options = { root, title, body, provider: 'github', scmProvider: provider };

  await assert.rejects(
    () => createRemoteIssue(options),
    (err) => {
      assert.match(err.message, /outcome unknown/i, `error must say outcome unknown: ${err.message}`);
      assert.match(err.message, /retry reconciles/i, `error must mention retry reconciliation: ${err.message}`);
      assert.doesNotMatch(err.message, /creation failed/i, 'error must never claim creation failed');
      return true;
    }
  );
  const recordDir = path.join(root, '.sdw', 'state', 'scm-created');
  const pendingFiles = fs.readdirSync(recordDir).filter((f) => f.endsWith('.json'));
  assert.strictEqual(pendingFiles.length, 1, 'pending record is kept when recovery fails');
  const pending = JSON.parse(fs.readFileSync(path.join(recordDir, pendingFiles[0]), 'utf8'));
  assert.strictEqual(pending.status, 'pending');
  assert.strictEqual(pending.provider, 'github');
  assert.ok(!pending.id && !pending.url, 'pending record carries no id or URL');
  assert.ok(Number.isFinite(Date.parse(pending.createdAt)), 'pending record carries createdAt');

  const retry = await createRemoteIssue(options);
  assert.strictEqual(retry.id, '99', 'retry returns the item recovered by exact title');
  assert.strictEqual(retry.url, 'https://github.com/org/repo/issues/99');
  assert.strictEqual(createCalls, 1, 'created-but-unparsed then retry invokes provider create exactly once total');
  assert.strictEqual(queryCalls, 2, 'first create recovery and retry both query the provider');
  const finalized = JSON.parse(fs.readFileSync(path.join(recordDir, pendingFiles[0]), 'utf8'));
  assert.strictEqual(finalized.status, 'created');
  assert.strictEqual(finalized.id, '99');

  // Without query support, a pending retry cannot prove absence and must not
  // create a duplicate.
  const noQueryRoot = fs.mkdtempSync(path.join(os.tmpdir(), '00172-workflows-noquery-'));
  t.after(() => fs.rmSync(noQueryRoot, { recursive: true, force: true }));
  let noQueryCreates = 0;
  const noQueryProvider = {
    async createWorkItem() {
      noQueryCreates += 1;
      return { id: '', title, url: '', state: 'open' };
    },
  };
  const noQueryOptions = { root: noQueryRoot, title, body, provider: 'github', scmProvider: noQueryProvider };
  await assert.rejects(() => createRemoteIssue(noQueryOptions), /outcome unknown/i);
  await assert.rejects(() => createRemoteIssue(noQueryOptions), /outcome unknown/i);
  assert.strictEqual(noQueryCreates, 1, 'retry without recovery query support must not create a duplicate');
});

// CR-005: a second occurrence of a pinned area heading fails authoring
// validation as area-malformed and refuses before any provider call.
test('00172 CR-005: duplicate pinned area heading is refused as area-malformed before create', async (t) => {
  const createRemoteIssue = loadRemoteCreate();
  const body = dualLayerWellFormed();
  const duplicateArea2 = `${body}\n${AREA2}\n`;
  const result = validate(duplicateArea2, { mode: 'authoring' });
  assert.equal(result.ok, false, 'duplicate pinned heading must fail authoring validation');
  assert.ok(
    result.errors.some((e) => e.code === 'area-malformed' && /duplicate/i.test(e.message)),
    `duplicate heading must report area-malformed: ${JSON.stringify(result.errors)}`
  );
  const duplicateArea1 = body.replace(`${AREA1}\n\n${area1Prose()}`, `${AREA1}\n\n${area1Prose()}\n\n${AREA1}`);
  const result1 = validate(duplicateArea1, { mode: 'authoring' });
  assert.equal(result1.ok, false, 'duplicate Area 1 heading must fail authoring validation');
  assert.ok(result1.errors.some((e) => e.code === 'area-malformed' && /duplicate/i.test(e.message)));

  const calls = [];
  const root = fs.mkdtempSync(path.join(os.tmpdir(), '00172-workflows-dup-heading-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  await assert.rejects(
    () => createRemoteIssue({
      root,
      title: 'Duplicate heading fixture',
      body: duplicateArea2,
      provider: 'github',
      scmProvider: issueProviderSpy(calls),
    }),
    /area-malformed/
  );
  assert.equal(calls.length, 0, 'duplicate pinned heading must refuse before createWorkItem runs');
});

// CR-001 (round 9): GitHub recovery runs a title-scoped all-states search.
test('00172 CR-001 round9: GitHub queryWorkItems threads title search and --state all', async () => {
  const commands = [];
  const provider = new GitHubProvider({
    executor: (cmd) => {
      commands.push(cmd);
      return JSON.stringify([{
        number: 55,
        title: 'Exact recovery title',
        body: 'recovered body',
        url: 'https://github.com/org/repo/issues/55',
        state: 'CLOSED',
        labels: []
      }]);
    }
  });
  assert.strictEqual(provider.supportsTitleScopedQuery(), true, 'GitHub declares title-scoped query support');
  const items = await provider.queryWorkItems({ title: 'Exact recovery title', state: 'all', limit: 100 });
  assert.strictEqual(items.length, 1);
  assert.strictEqual(items[0].state, 'closed');
  assert.strictEqual(commands.length, 1);
  assert.match(commands[0], /gh issue list/, 'recovery lists issues');
  assert.match(commands[0], /--search/, 'recovery scopes by server-side title search');
  assert.match(commands[0], /in:title/, 'search targets the title field');
  assert.ok(commands[0].includes('Exact recovery title'), `search carries the exact title: ${commands[0]}`);
  assert.match(commands[0], /--state all\b/, 'recovery spans all states, not only open');
  assert.match(commands[0], /--json\s+[^\n]*\bbody\b/, 'recovery query returns issue bodies for exact body matching');
});

// CR-001 (round 9): pending recovery finds a closed exact-title item through
// the scoped search (body match preferred over a newer non-body match is
// exercised by ordering below) and never creates a second item.
test('00172 CR-001 round9: pending retry recovers the closed item by scoped title search with one create total', async (t) => {
  const createRemoteIssue = loadRemoteCreate();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), '00172-workflows-scoped-recovery-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const body = dualLayerWellFormed();
  const title = 'Closed recovery fixture';
  let createCalls = 0;
  let queryCalls = 0;
  const seenQueries = [];
  const provider = {
    supportsTitleScopedQuery: () => true,
    async createWorkItem(options) {
      createCalls += 1;
      return { id: '', title: options.title || '', url: '', state: 'open' };
    },
    async queryWorkItems(query) {
      seenQueries.push(query);
      queryCalls += 1;
      if (queryCalls === 1) throw new Error('query temporarily unavailable');
      return [
        // Newer closed exact-title item without our body.
        { id: '61', title, description: 'someone else body', url: 'https://github.com/org/repo/issues/61', state: 'closed', createdAt: '2026-12-16T00:00:00.000Z' },
        // Our created closed item: exact title and exact body.
        { id: '60', title, description: body, url: 'https://github.com/org/repo/issues/60', state: 'closed', createdAt: '2026-12-15T00:00:00.000Z' },
        // Unrelated open title must be ignored by exact-title matching.
        { id: '62', title: 'Closed recovery fixture (copy)', description: body, url: 'https://github.com/org/repo/issues/62', state: 'open', createdAt: '2026-12-17T00:00:00.000Z' }
      ];
    }
  };
  const options = { root, title, body, provider: 'github', scmProvider: provider };

  await assert.rejects(() => createRemoteIssue(options), /outcome unknown/i);
  const retry = await createRemoteIssue(options);
  assert.strictEqual(createCalls, 1, 'closed created item recovered: no second provider create');
  assert.strictEqual(retry.id, '60', 'body-matching exact-title item is preferred over a newer non-body match');
  assert.strictEqual(retry.state, 'closed', 'recovered item keeps its closed state');
  assert.strictEqual(retry.created, false, 'recovered existing item is not a fresh creation');
  assert.strictEqual(retry.reused, true, 'recovered existing item is flagged reused');
  for (const query of seenQueries) {
    assert.strictEqual(query.title, title, 'recovery query is scoped by the exact title');
    assert.strictEqual(query.state, 'all', 'recovery query spans all states');
    assert.ok(String(query.search || '').includes(title), 'recovery query carries a title search');
  }
});

// CR-001 (round 9): absence is proven only by a completed title-scoped
// all-states search. An unscoped provider whose plain listing lacks the
// title keeps the pending record (outcome unknown, no second create);
// a scoped provider returning no match allows a fresh create on retry.
test('00172 CR-001 round9: unscoped empty listing never proves absence, scoped empty search does', async (t) => {
  const createRemoteIssue = loadRemoteCreate();
  const body = dualLayerWellFormed();
  const title = 'Unproven absence fixture';

  const unscopedRoot = fs.mkdtempSync(path.join(os.tmpdir(), '00172-workflows-unscoped-'));
  t.after(() => fs.rmSync(unscopedRoot, { recursive: true, force: true }));
  let unscopedCreates = 0;
  const unscopedProvider = {
    async createWorkItem() {
      unscopedCreates += 1;
      return { id: '', title, url: '', state: 'open' };
    },
    async queryWorkItems() {
      // Plain newest-100 open listing: the created item is closed/absent here.
      return [{ id: '70', title: 'Some other open issue', description: 'other', url: 'https://github.com/org/repo/issues/70', state: 'open' }];
    }
  };
  const unscopedOptions = { root: unscopedRoot, title, body, provider: 'github', scmProvider: unscopedProvider };
  await assert.rejects(() => createRemoteIssue(unscopedOptions), /outcome unknown/i);
  await assert.rejects(() => createRemoteIssue(unscopedOptions), /outcome unknown/i);
  assert.strictEqual(unscopedCreates, 1, 'unscoped empty result must never allow a duplicate create');

  const scopedRoot = fs.mkdtempSync(path.join(os.tmpdir(), '00172-workflows-scoped-absent-'));
  t.after(() => fs.rmSync(scopedRoot, { recursive: true, force: true }));
  let scopedCreates = 0;
  const scopedProvider = {
    supportsTitleScopedQuery: () => true,
    async createWorkItem(options) {
      scopedCreates += 1;
      if (scopedCreates === 1) return { id: '', title: options.title || '', url: '', state: 'open' };
      return { id: '71', title: options.title || '', url: 'https://github.com/org/repo/issues/71', state: 'open' };
    },
    async queryWorkItems(query) {
      assert.strictEqual(query.state, 'all', 'scoped absence search spans all states');
      return [];
    }
  };
  const scopedOptions = { root: scopedRoot, title, body, provider: 'github', scmProvider: scopedProvider };
  await assert.rejects(() => createRemoteIssue(scopedOptions), /outcome unknown/i);
  const fresh = await createRemoteIssue(scopedOptions);
  assert.strictEqual(fresh.id, '71', 'completed scoped search with no match proves absence and allows a fresh create');
  assert.strictEqual(fresh.created, true);
  assert.strictEqual(scopedCreates, 2, 'fresh create runs exactly once after proven absence');
});

// CR-002 (round 9): a completed record reuses briefly with
// created:false/reused:true; after the 24h completed TTL a fresh create
// runs and overwrites the record. Pending retention stays 30d (CR-004 above).
test('00172 CR-002 round9: completed record reuse is flagged and expires after 24h', async (t) => {
  const createRemoteIssue = loadRemoteCreate();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), '00172-workflows-completed-ttl-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const body = dualLayerWellFormed();
  const calls = [];
  const provider = issueProviderSpy(calls);
  const options = { root, title: 'Completed reuse fixture', body, provider: 'github', scmProvider: provider };

  const first = await createRemoteIssue(options);
  assert.strictEqual(first.created, true, 'fresh create reports created:true');
  assert.strictEqual(first.reused, false, 'fresh create reports reused:false');
  assert.strictEqual(calls.length, 1);

  const reuse = await createRemoteIssue(options);
  assert.strictEqual(reuse.created, false, 'completed-record reuse reports created:false');
  assert.strictEqual(reuse.reused, true, 'completed-record reuse reports reused:true');
  assert.strictEqual(reuse.id, first.id, 'reuse returns the recorded item');
  assert.strictEqual(calls.length, 1, 'completed reuse inside 24h makes no provider call');

  const recordDir = path.join(root, '.sdw', 'state', 'scm-created');
  const recordFile = fs.readdirSync(recordDir).find((f) => f.endsWith('.json'));
  const recordPath = path.join(recordDir, recordFile);
  const expired = JSON.parse(fs.readFileSync(recordPath, 'utf8'));
  assert.strictEqual(expired.status, 'created');
  expired.createdAt = new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString();
  fs.writeFileSync(recordPath, JSON.stringify(expired, null, 2), 'utf8');

  const fresh = await createRemoteIssue(options);
  assert.strictEqual(fresh.created, true, 'post-expiry request creates again');
  assert.strictEqual(fresh.reused, false);
  assert.strictEqual(calls.length, 2, 'post-expiry request calls the provider again');
  const rewritten = JSON.parse(fs.readFileSync(recordPath, 'utf8'));
  assert.ok(Date.now() - Date.parse(rewritten.createdAt) < 60 * 1000, 'fresh create overwrites the completed record');
});

// CR-001 (round 10): title-only recovery candidates with a different body are
// not ours. A pending retry must stay outcome unknown (never adopt the human
// issue, never finalize the record against it, never create a duplicate).
test('00172 CR-001 round10: title-only body mismatch is never adopted and keeps pending outcome unknown', async (t) => {
  const createRemoteIssue = loadRemoteCreate();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), '00172-workflows-title-mismatch-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const body = dualLayerWellFormed();
  const title = 'CSV export';
  let createCalls = 0;
  let queryMode = 'throw';
  const provider = {
    supportsTitleScopedQuery: () => true,
    async createWorkItem(options) {
      createCalls += 1;
      return { id: '', title: options.title || '', url: '', state: 'open' };
    },
    async queryWorkItems() {
      if (queryMode === 'throw') throw new Error('query temporarily unavailable');
      return [{
        id: '5',
        title,
        description: 'unrelated human issue body',
        url: 'https://github.com/org/repo/issues/5',
        state: 'open',
        createdAt: '2026-12-16T00:00:00.000Z'
      }];
    }
  };
  const options = { root, title, body, provider: 'github', scmProvider: provider };
  await assert.rejects(() => createRemoteIssue(options), /outcome unknown/i);
  const recordDir = path.join(root, '.sdw', 'state', 'scm-created');
  const recordFile = fs.readdirSync(recordDir).find((f) => f.endsWith('.json'));
  const recordPath = path.join(recordDir, recordFile);

  queryMode = 'human';
  await assert.rejects(() => createRemoteIssue(options), /outcome unknown/i);
  assert.strictEqual(createCalls, 1, 'mismatched title-only candidate must not trigger or count a second create');
  const pending = JSON.parse(fs.readFileSync(recordPath, 'utf8'));
  assert.strictEqual(pending.status, 'pending', 'pending record stays pending when only title-only candidates exist');
  assert.ok(!pending.id && !pending.url, 'unrelated human issue is never recorded as this request');
});

// CR-001 (round 10): unparsed/no-id create path must not adopt a pre-existing
// closed issue with the same title and another body; when recovery does match
// exact title+body it reports created:false/reused:true.
test('00172 CR-001 round10: no-id create never reports pre-existing recovered items as created', async (t) => {
  const createRemoteIssue = loadRemoteCreate();
  const body = dualLayerWellFormed();
  const title = 'Recovered closed fixture';

  const mismatchRoot = fs.mkdtempSync(path.join(os.tmpdir(), '00172-workflows-noid-mismatch-'));
  t.after(() => fs.rmSync(mismatchRoot, { recursive: true, force: true }));
  let mismatchCreates = 0;
  const mismatchProvider = {
    supportsTitleScopedQuery: () => true,
    async createWorkItem(options) {
      mismatchCreates += 1;
      return { id: '', title: options.title || '', url: '', state: 'open' };
    },
    async queryWorkItems() {
      return [{
        id: '5',
        title,
        description: 'someone else body',
        url: 'https://github.com/org/repo/issues/5',
        state: 'closed',
        createdAt: '2026-12-16T00:00:00.000Z'
      }];
    }
  };
  await assert.rejects(
    () => createRemoteIssue({ root: mismatchRoot, title, body, provider: 'github', scmProvider: mismatchProvider }),
    /outcome unknown/i
  );
  assert.strictEqual(mismatchCreates, 1, 'title-only closed issue is not adopted and no extra create runs');

  const matchRoot = fs.mkdtempSync(path.join(os.tmpdir(), '00172-workflows-noid-match-'));
  t.after(() => fs.rmSync(matchRoot, { recursive: true, force: true }));
  let matchCreates = 0;
  const matchProvider = {
    supportsTitleScopedQuery: () => true,
    async createWorkItem(options) {
      matchCreates += 1;
      return { id: '', title: options.title || '', url: '', state: 'open' };
    },
    async queryWorkItems() {
      return [{
        id: '6',
        title,
        description: body,
        url: 'https://github.com/org/repo/issues/6',
        state: 'closed',
        createdAt: '2026-12-16T00:00:00.000Z'
      }];
    }
  };
  const recovered = await createRemoteIssue({ root: matchRoot, title, body, provider: 'github', scmProvider: matchProvider });
  assert.strictEqual(matchCreates, 1, 'exact title+body recovery creates once');
  assert.strictEqual(recovered.id, '6', 'recovered exact title+body item is returned');
  assert.strictEqual(recovered.state, 'closed', 'recovered item keeps its closed state');
  assert.strictEqual(recovered.created, false, 'recovered pre-existing item is never reported created:true');
  assert.strictEqual(recovered.reused, true, 'recovered pre-existing item is flagged reused:true');
});
