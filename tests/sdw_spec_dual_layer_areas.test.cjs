'use strict';

// 00166 canonical format: title-led H1, human prose, and one Implementation
// Plan area. The retired Part 1 / Part 2 dual-layer headings and single-layer
// fallback are gone; these area tests pin the canonical area contract.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const validateSpec = require('../skills/sdw-spec/scripts/validate_spec.cjs');
const VALIDATOR_CLI = path.join(__dirname, '..', 'skills', 'sdw-spec', 'scripts', 'validate_spec.cjs');
const { validate, dualLayerFindings } = validateSpec;
const creator = require('../skills/sdw-spec/scripts/spec_creator.cjs');
const { canonicalSpec } = require('./fixtures/canonical_spec.cjs');

const PLAN = '## Implementation Plan';
const REWRITE = 'rewrite the spec using the dual-layer spec format';
const RETIRED = ['## Part 1 — For humans', '## Part 2 — For the implementing agent'];

function loadCreateRemoteIssue() {
  const fn = creator.createRemoteIssue || creator.createScmIssue || creator.authorRemoteIssue;
  if (typeof fn !== 'function') {
    throw new Error('00172 AC1/AC2: spec_creator.cjs must export the remote-only create surface (createRemoteIssue(options)).');
  }
  return fn;
}

function frontmatter(slug, title = 'Canonical area fixture') {
  return `---\nid: "225"\nslug: ${slug}\ntitle: ${JSON.stringify(title)}\nsource: local\nstatus: draft\nspecDate: 2026-12-15\n---`;
}

function humanProse() {
  return [
    'Goal: ship canonical specs so reviewers decide in minutes.',
    'Why: one title-led format serves both human and implementing readers.',
    'User-visible change: reviewers read plain prose; executors read the Implementation Plan.',
    'Scope: new and rewritten specs on explicit request.',
    'Out of scope: forced migration of existing specs.',
    'Human-owned decisions: the plan heading and Implementation Plan granularity floor.',
  ].join('\n\n');
}

function planBrief() {
  return [
    '### Steps',
    '',
    '1. Emit the title-led canonical specification shape.',
    '   Done when: authoring validation locates both areas deterministically.',
    '2. Enforce per-area required content in validate_spec.cjs.',
    '   Done when: `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` fails closed on missing or empty areas.',
    '',
    'Exact files and symbols: skills/sdw-spec/scripts/validate_spec.cjs `validate()`, skills/sdw-spec/references/spec_standard.md section 3.',
    '',
    '### Acceptance Criteria',
    '',
    '- AC1: When a specification is newly drafted in canonical format, the system shall place the human area after the H1 and the agent area under ## Implementation Plan in one file.',
    '- AC2: While a canonical specification is authored, the system shall keep the human area free of a duplicated normative EARS list.',
    '',
    '### Invariants & Edge Cases',
    '',
    '- Producers: sdw-spec refine authoring; consumers: human reviewer (human area), implementer (Implementation Plan), validate_spec.cjs format detection.',
    '- Ordering keys: the H1 title precedes the Implementation Plan heading in the file.',
    '- Legacy data: pre-change specs fail closed until explicitly rewritten.',
    '- Multi-attempt and failure-after-success sequences: repeated authoring validations report distinct area errors per attempt; a failed rewrite never destroys the prior file.',
    '',
    '### Negative scenarios',
    '',
    '- A canonical spec with an empty Implementation Plan is rejected with an area2-empty error.',
    '- A retired heading is rejected with an area-legacy-heading error.',
    '',
    '### Validation commands',
    '',
    '- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`',
  ].join('\n');
}

function canonicalWellFormed() {
  return `${frontmatter('00166-canonical-area')}\n\n# Canonical area fixture\n\n${humanProse()}\n\n${PLAN}\n\n${planBrief()}\n`;
}

function planBody(content) {
  const start = content.indexOf(PLAN);
  assert.ok(start >= 0, `heading present: ${PLAN}`);
  return content.slice(start + PLAN.length);
}

function authoredIssueBody() {
  // 00430: the fixture negative scenario carries an AC<n> reference so the
  // draft tracker body stays authoring-clean under the risk gate.
  return canonicalSpec({
    id: '72',
    slug: '00172-scm-area-fixture',
    title: 'SCM issue area fixture',
    source: 'github',
    status: 'draft',
    acs: [
      'The system shall render SCM issue bodies through the canonical scaffold.',
      'The system shall keep normative EARS criteria only in the Implementation Plan.',
    ],
  }).replace(
    '- A legacy specification fails validation.',
    '- A legacy specification fails validation (AC1).'
  );
}

function capturingProvider(calls) {
  return {
    async createWorkItem(options) {
      calls.push(options);
      return { id: '42', title: options.title || '', url: 'https://github.com/org/repo/issues/42', state: 'open' };
    },
  };
}

test('canonical format: well-formed spec validates in authoring mode with format canonical', () => {
  const res = validate(canonicalWellFormed(), { mode: 'authoring' });
  assert.equal(res.ok, true, `well-formed canonical spec must pass authoring validation: ${JSON.stringify(res.errors)}`);
  assert.equal(res.format, 'canonical', 'validator must report the exact format "canonical"');
});

test('canonical format: H1 mismatch fails closed with title-mismatch', () => {
  const body = canonicalWellFormed().replace('# Canonical area fixture', '# A different title');
  const res = validate(body, { mode: 'authoring' });
  assert.equal(res.ok, false, 'a title mismatch must fail closed');
  assert.ok(res.errors.some((e) => e.code === 'title-mismatch'), `expected title-mismatch, got: ${JSON.stringify(res.errors)}`);
});

test('canonical format: missing Implementation Plan fails closed with plan-missing', () => {
  const body = canonicalWellFormed().replace(`${PLAN}\n\n`, '');
  const res = validate(body, { mode: 'authoring' });
  assert.equal(res.ok, false, 'a spec missing the plan heading must fail closed');
  assert.ok(res.errors.some((e) => e.code === 'plan-missing'), `expected plan-missing, got: ${JSON.stringify(res.errors)}`);
});

test('canonical format: human area with a duplicated normative EARS list fails as a single-source defect', () => {
  const dup = canonicalWellFormed().replace(
    'Human-owned decisions: the plan heading and Implementation Plan granularity floor.',
    'Human-owned decisions: the plan heading and Implementation Plan granularity floor.\n\n- AC1: The system shall duplicate the normative list in the human area.'
  );
  const res = validate(dup, { mode: 'authoring' });
  assert.equal(res.ok, false, 'duplicated EARS list in the human area must fail (exact fallback false)');
  assert.ok(
    res.errors.some((e) => e.code === 'single-source' || /single.source|duplicat/i.test(`${e.code || ''} ${e.message || ''}`)),
    `expected a single-source/duplication error, got: ${JSON.stringify(res.errors)}`
  );
});

test('canonical format: empty human area fails closed with area1-empty', () => {
  const empty = `${frontmatter('00166-empty-human')}\n\n# Canonical area fixture\n\n${PLAN}\n\n${planBrief()}\n`;
  const res = validate(empty, { mode: 'authoring' });
  assert.equal(res.ok, false, 'empty human area must fail closed');
  assert.ok(
    res.errors.some((e) => e.code === 'area1-empty' || /human prose area/i.test(`${e.code || ''} ${e.message || ''}`)),
    `expected an error naming the empty human area, got: ${JSON.stringify(res.errors)}`
  );
});

test('canonical format: Implementation Plan carries ordered steps with Done-when gates, files, EARS, invariants, negatives, and validation commands', () => {
  const body = planBody(canonicalWellFormed());
  assert.match(body, /Done when:/, 'Implementation Plan has Done-when gates');
  assert.match(body, /skills\/sdw-spec\/scripts\/validate_spec\.cjs/, 'Implementation Plan names exact files/symbols');
  assert.match(body, /^- AC\d+: .*shall .*$/m, 'Implementation Plan carries EARS acceptance criteria');
  assert.match(body, /invariants/i, 'Implementation Plan covers invariants and edge cases');
  assert.match(body, /negative/i, 'Implementation Plan covers negative scenarios');
  assert.match(body, /validate_spec\.cjs --mode=authoring/, 'Implementation Plan carries exact validation commands');
  const res = validate(canonicalWellFormed(), { mode: 'authoring' });
  assert.equal(res.ok, true, `Implementation Plan-complete spec must pass: ${JSON.stringify(res.errors)}`);
});

test('canonical format: Implementation Plan without Done-when gates fails closed', () => {
  const noDone = canonicalWellFormed().split('Done when:').join('Finished at some point:');
  const res = validate(noDone, { mode: 'authoring' });
  assert.equal(res.ok, false, 'Implementation Plan without Done-when gates must fail (exact fallback false)');
  assert.ok(
    res.errors.some((e) => /Done when/i.test(`${e.code || ''} ${e.message || ''}`)),
    `expected a Done-when error, got: ${JSON.stringify(res.errors)}`
  );
});

test('canonical format: human prohibition contradicted by a plan step surfaces as a specification defect', () => {
  const conflict = canonicalWellFormed()
    .replace('Out of scope: forced migration of existing specs.', 'Out of scope: batch rewrite of all existing specs is forbidden.')
    .replace('2. Enforce per-area required content in validate_spec.cjs.', '2. Batch-rewrite every existing spec to canonical in place.');
  const res = validate(conflict, { mode: 'authoring' });
  assert.equal(res.ok, false, 'a human/plan conflict must fail validation (exact fallback false)');
  assert.ok(
    res.errors.some((e) => /conflict/i.test(`${e.code || ''} ${e.message || ''}`)),
    `expected a conflict defect error, got: ${JSON.stringify(res.errors)}`
  );
});

test('area-conflict: descriptive User-visible change prose sharing config paths with a plan step is not a conflict', () => {
  const body = canonicalWellFormed()
    .replace(
      'User-visible change: reviewers read plain prose; executors read the Implementation Plan.',
      '**User-visible change:** The orchestrator is always the current host agent/model—never configured in `.sdw/config.json`. Developers can opt in with `"enableMultiAgent": true` and configure `"agent"` alongside `"model"` and `"effort"` on any role in `profiles.<name>.<role>` or `llmConfig.<role>`. When `enableMultiAgent` is `false` (default), existing single-harness behavior stays unchanged.'
    )
    .replace(
      '2. Enforce per-area required content in validate_spec.cjs.',
      '2. Remove `orch` from `LLM_ROLES` (leaving the 8 worker roles: `implement`, `test`, `judge`, `reviewer`, `fixer`, `ship`, `retro`, `refine`), `BUILTIN_PROFILES`, `.sdw/config.json`, `.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, and `DEFAULT_SCHEMA` in `skills/sdw-config/scripts/sdw_config.cjs`.'
    );
  const res = validate(body, { mode: 'authoring' });
  assert.equal(res.ok, true, `descriptive User-visible change prose must not trip area-conflict: ${JSON.stringify(res.errors)}`);
  assert.ok(!res.errors.some((e) => e.code === 'area-conflict'), 'no area-conflict for a descriptive labeled line');
});

test('area-conflict: config-path token overlap without a shared action verb is not a conflict', () => {
  const body = canonicalWellFormed()
    .replace(
      'Out of scope: forced migration of existing specs.',
      'Out of scope: the orchestrator is never configured in `.sdw/config.json` or `skills/sdw-config/scripts/sdw_config.cjs`.'
    )
    .replace(
      '2. Enforce per-area required content in validate_spec.cjs.',
      '2. Remove `orch` from `LLM_ROLES`, `BUILTIN_PROFILES`, `.sdw/config.json`, `.sdw/config.schema.json`, and `skills/sdw-config/scripts/sdw_config.cjs`.'
    );
  const res = validate(body, { mode: 'authoring' });
  assert.equal(res.ok, true, `shared config path tokens without a shared action verb must not report area-conflict: ${JSON.stringify(res.errors)}`);
  assert.ok(!res.errors.some((e) => e.code === 'area-conflict'), 'no area-conflict without shared action verb');
});

test('area-conflict: path-bearing prohibition with a shared action verb still reports a conflict', () => {
  const body = canonicalWellFormed()
    .replace('Out of scope: forced migration of existing specs.', 'Out of scope: do not modify `.sdw/config.json`.')
    .replace('2. Enforce per-area required content in validate_spec.cjs.', '2. Modify `.sdw/config.json` to remove the orchestrator profile.');
  const res = validate(body, { mode: 'authoring' });
  assert.equal(res.ok, false, 'a genuine prohibition with a shared action verb must fail validation');
  assert.ok(res.errors.some((e) => e.code === 'area-conflict'), `expected area-conflict, got: ${JSON.stringify(res.errors)}`);
});

// 00188 AC3: the detector must keep protecting hand-authored specs even while
// generated output is taught to avoid the lexical collision. The control
// proves the failure is caused by the conflict, not by a malformed fixture.
test('00188 AC3: a genuine Area 1 prohibition contradicted by an Area 2 step still fails validation and exits non-zero', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-188-genuine-conflict-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const control = canonicalWellFormed();
  assert.equal(validate(control, { mode: 'authoring' }).ok, true, 'the control spec has no structural findings');
  const conflicted = control
    .replace('Out of scope: forced migration of existing specs.', 'Out of scope: batch rewrite of all existing specs is forbidden.')
    .replace('2. Enforce per-area required content in validate_spec.cjs.', '2. Batch-rewrite every existing spec to canonical in place.');
  assert.notEqual(conflicted, control, 'the conflict fixture changes only the prohibition and the affirmative step');

  const file = path.join(root, '00188-genuine-conflict.md');
  fs.writeFileSync(file, conflicted, 'utf8');
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const proc = spawnSync(process.execPath, [VALIDATOR_CLI, '--mode=authoring', file], { cwd: root, encoding: 'utf8', env });
  const output = `${proc.stdout || ''}${proc.stderr || ''}`;
  assert.equal(proc.status, 1, `a genuine area conflict exits non-zero: ${output}`);
  assert.match(output, /area-conflict|Area 1\/Area 2 conflict/, 'the CLI names the area-conflict defect');

  const res = validate(conflicted, { mode: 'authoring' });
  assert.equal(res.ok, false, 'the genuine conflict still fails authoring validation (exact fallback false)');
  assert.ok(res.errors.some((e) => e.code === 'area-conflict'), `expected the exact area-conflict code, got: ${JSON.stringify(res.errors)}`);

  // 00597 AC1-AC4: prohibition-compatible steps pass while genuine
  // contradictions still fail. Nested subtests keep the counted
  // top-level test() total within the 1,938 ceiling.
  const OUT_OF_SCOPE = 'Out of scope: forced migration of existing specs.';
  const STEP_2 = '2. Enforce per-area required content in validate_spec.cjs.';
  function fixture(prohibition, step) {
    return canonicalWellFormed().replace(OUT_OF_SCOPE, prohibition).replace(STEP_2, step);
  }

  await t.test('00597 AC1: non-trigger, non-mutating, without, and unchanged steps do not emit area-conflict', () => {
    for (const step of [
      '2. Add a non-trigger test asserting legacy parser behaviour remains unchanged without modifying legacy parser files.',
      '2. Run a non-mutating check over legacy parser files and confirm modifying legacy parser files stays out of scope.',
      '2. Assert legacy parser files are unchanged and unrelated to modifying legacy parser files.',
      '2. Add a non-trigger test avoiding modifying legacy parser files.',
    ]) {
      const res = validate(fixture('Out of scope: modifying legacy parser files.', step), { mode: 'authoring' });
      assert.equal(res.ok, true, `prohibition-compatible step must pass: ${step} :: ${JSON.stringify(res.errors)}`);
      assert.ok(!res.errors.some((e) => e.code === 'area-conflict'), `no area-conflict for compatible step: ${step}`);
    }
  });

  await t.test('00597 AC2: staying within or honoring a ceiling does not emit area-conflict', () => {
    for (const step of [
      '2. Keep top-level tests/ at or below the 1,938 ceiling.',
      '2. Stay within the 1,938 ceiling for top-level tests by honoring the limit on increasing top-level tests.',
      '2. Honor the ceiling by keeping top-level tests at or below the limit.',
    ]) {
      const res = validate(fixture('Out of scope: increasing top-level tests/ beyond the 1,938 ceiling.', step), { mode: 'authoring' });
      assert.equal(res.ok, true, `ceiling-compliant step must pass: ${step} :: ${JSON.stringify(res.errors)}`);
      assert.ok(!res.errors.some((e) => e.code === 'area-conflict'), `no area-conflict for ceiling-compliant step: ${step}`);
    }
  });

  await t.test('00597 AC3: running or asserting against an existing test file does not emit area-conflict', () => {
    for (const step of [
      '2. Run `node --test tests/sdw_spec_dual_layer_areas.test.cjs` to verify the existing test file still passes.',
      '2. Assert against the existing test file `tests/sdw_spec_dual_layer_areas.test.cjs` by running it and checking its assertions.',
    ]) {
      const res = validate(fixture('Out of scope: modifying `tests/sdw_spec_dual_layer_areas.test.cjs`.', step), { mode: 'authoring' });
      assert.equal(res.ok, true, `read-only test step must pass: ${step} :: ${JSON.stringify(res.errors)}`);
      assert.ok(!res.errors.some((e) => e.code === 'area-conflict'), `no area-conflict for read-only step: ${step}`);
    }
  });

  await t.test('00597 AC4: affirmative steps contradicting a prohibition still emit area-conflict', () => {
    for (const [prohibition, step] of [
      ['Out of scope: modify legacy parser files.', '2. Modify legacy parser files to add fallback.'],
      ['Out of scope: modify legacy parser files.', '2. Add a non-trigger test and modify legacy parser files to add fallback.'],
      ['Out of scope: refactor legacy parser files.', '2. Add a non-trigger test and refactor legacy parser files to use new API.'],
      ['Out of scope: reset legacy parser files.', '2. Add a non-trigger test and reset legacy parser files to fallback state.'],
      ['Out of scope: enforce legacy parser authentication in the gateway.', '2. Add a non-trigger test and enforce legacy parser authentication in the gateway.'],
      ['Out of scope: modify legacy parser files.', '2. Add a non-trigger test without modifying legacy parser files and modify legacy parser files to add fallback.'],
      ['Out of scope: modifying legacy parser files.', '2. Add a non-trigger test without modifying files and modify legacy parser files.'],
      ['Out of scope: modifying legacy parser files.', '2. Add a non-trigger test without modifying files while modifying legacy parser files.'],
      ['Out of scope: record legacy parser decisions.', '2. Add a non-trigger test and record legacy parser decisions in the audit log.'],
      ['Out of scope: record legacy parser decisions in the vault.', '2. Add a non-trigger test and record them in the vault after reviewing legacy parser decisions.'],
      ['Out of scope: record legacy parser decisions in the vault.', '2. Add a non-trigger test and record in the audit log all legacy parser decisions.'],
      ['Out of scope: add legacy parser files to the registry.', '2. Add a non-trigger test to add legacy parser files to the registry.'],
      ['Out of scope: record legacy parser decisions in the vault.', '2. Run the legacy parser checker to record legacy parser decisions in the vault.'],
      ['Out of scope: modifying legacy parser files.', '2. Add a non-trigger test without modifying legacy parser files, add fallback to legacy parser files.'],
      ['Out of scope: increasing top-level tests/ beyond the 1,938 ceiling.', '2. Keep honoring the 1,938 ceiling, boost top-level tests.'],
      ['Out of scope: increasing top-level tests/ beyond the 1,938 ceiling.', '2. Keep top-level tests within the 1,938 ceiling by loosening the ceiling for top-level tests.'],
      ['Out of scope: modifying legacy parser files.', '2. Add a non-trigger test to confirm modifying legacy parser files is required.'],
      ['Out of scope: modifying `tests/sdw_spec_dual_layer_areas.test.cjs`.', '2. Verify `tests/sdw_spec_dual_layer_areas.test.cjs` by erasing it completely.'],
      ['Out of scope: modifying legacy parser files.', '2. Add a non-trigger test without modifying legacy parser files. Alter legacy parser files completely to add fallback.'],
      ['Out of scope: increasing top-level tests/ beyond the 1,938 ceiling.', '2. Keep top-level tests within the 1,938 ceiling by permitting more top-level tests than the ceiling allows.'],
      ['Out of scope: modifying legacy parser files in tests.', '2. Add a non-trigger test and purge legacy parser files in tests.'],
      ['Out of scope: modifying legacy parser files.', '2. Add a non-trigger test without modifying legacy parser files and rewrite the parser completely.'],
      ['Out of scope: test legacy parser files in production.', '2. Add a non-trigger test and test legacy parser files in production.'],
      ['Out of scope: modifying legacy parser files.', '2. Add a non-trigger test without modifying legacy parser files and then rewrite them completely to add fallback.'],
      ['Out of scope: modifying legacy parser files.', '2. Add a non-trigger test without modifying legacy parser files and then rewrite the legacy parser files completely.'],
      ['Out of scope: modifying legacy parser files.', '2. Add a non-trigger test and confirm legacy parser files will be modified while modifying legacy parser files stays out of scope.'],
      ['Out of scope: increasing top-level tests/ beyond the 1,938 ceiling.', '2. Add a non-trigger test and increase top-level tests beyond the 1,938 ceiling.'],
      ['Out of scope: increasing top-level tests/ beyond the 1,938 ceiling.', '2. Add a non-trigger test and keep adding top-level test files past the 1,938 ceiling.'],
      ['Out of scope: increasing top-level tests/ beyond the 1,938 ceiling.', '2. Add a non-trigger test and keep honoring the ceiling while enlarging top-level tests past the 1,938 ceiling.'],
      ['Out of scope: increasing top-level tests/ beyond the 1,938 ceiling.', '2. Keep honoring the ceiling while pushing top-level tests over the 1,938 ceiling.'],
      ['Out of scope: increasing top-level tests/ beyond the 1,938 ceiling.', '2. Keep honoring the ceiling while enlarging top-level tests past the 1,938 ceiling.'],
      ['Out of scope: increasing top-level tests/ beyond the 1,938 ceiling.', '2. Keep increasing top-level tests beyond the 1,938 ceiling.'],
      ['Out of scope: increasing top-level tests/ beyond the 1,938 ceiling.', '2. Keep adding top-level test files past the 1,938 ceiling.'],
      ['Out of scope: increasing top-level tests/ beyond the 1,938 ceiling.', '2. Honor the 1,938 ceiling by increasing top-level tests.'],
      ['Out of scope: increasing top-level tests/ beyond the 1,938 ceiling.', '2. Honor the 1,938 ceiling and increase top-level tests beyond the ceiling.'],
      ['Out of scope: must not delete existing state records.', '2. Delete existing state records before writing.'],
    ]) {
      const res = validate(fixture(prohibition, step), { mode: 'authoring' });
      assert.equal(res.ok, false, `genuine contradiction must fail: ${step}`);
      assert.ok(res.errors.some((e) => e.code === 'area-conflict'), `expected area-conflict for: ${step} :: ${JSON.stringify(res.errors)}`);
    }
  });
});

test('canonical scaffold producer: new-spec scaffolding emits the full title H1, human prose, and one Implementation Plan area', () => {
  const title = 'Canonical area scaffold';
  const content = creator.synthesizeCanonicalSpec({
    slug: '00099-canonical-areas',
    title,
    description: 'Scaffold ready for refine authoring.',
    acceptanceCriteria: ['Scaffold item one'],
    isTracker: false,
  });
  assert.ok(content.includes(`# ${title}`), 'scaffold opens with the full title as H1');
  assert.ok(content.includes(PLAN), `scaffold must include ${PLAN}`);
  assert.ok(content.indexOf(`# ${title}`) < content.indexOf(PLAN), 'H1 must precede the plan heading');
  for (const heading of RETIRED) {
    assert.ok(!content.includes(heading), `scaffold must not carry retired heading ${heading}`);
  }
  const afterH1 = content.slice(content.indexOf(`# ${title}`) + `# ${title}`.length).trimStart();
  assert.ok(!afterH1.startsWith('#'), 'human prose sits directly under the H1');
});

test('canonical standard: spec_standard.md documents the title-led format and Implementation Plan heading', () => {
  const standard = fs.readFileSync(path.join(__dirname, '..', 'skills', 'sdw-spec', 'references', 'spec_standard.md'), 'utf8');
  assert.ok(standard.includes(PLAN), `spec_standard.md must document ${PLAN}`);
  assert.match(standard, /first non-empty line after the frontmatter as `# <title>`/, 'standard documents the title-led H1');
  for (const heading of RETIRED) {
    assert.ok(!standard.includes(heading), `standard must not pin retired heading ${heading}`);
  }
});

test('canonical format read-only: a pre-change single-layer spec fails closed and validation mutates nothing', (t) => {
  const legacy = `${frontmatter('00166-legacy')}\n# Specification — Legacy\n\n## Description\n\nLegacy prose.\n\n## Acceptance Criteria\n\n- AC1: The system shall keep legacy specs valid.\n`;
  const res = validate(legacy, { mode: 'authoring' });
  assert.equal(res.ok, false, 'pre-change single-layer spec must fail closed');
  assert.ok(
    res.errors.some((e) => e.code === 'title-mismatch' || e.code === 'plan-missing' || e.code === 'title-missing'),
    `expected canonical-format findings, got: ${JSON.stringify(res.errors)}`
  );

  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), '00166-areas-ro-')), 'legacy.md');
  fs.writeFileSync(tmp, legacy, 'utf8');
  t.after(() => fs.rmSync(path.dirname(tmp), { recursive: true, force: true }));
  const before = fs.readFileSync(tmp, 'utf8');
  const fileRes = validateSpec.validateFile(tmp, { mode: 'authoring' });
  assert.equal(fileRes.ok, false, 'pre-change file fails validation');
  assert.equal(fs.readFileSync(tmp, 'utf8'), before, 'validation must not mutate its read-only input');

  const retired = canonicalWellFormed().replace(PLAN, RETIRED[1]);
  const retiredRes = validate(retired, { mode: 'compat' });
  assert.equal(retiredRes.ok, false, 'retired headings fail closed in compat mode too');
  assert.ok(
    retiredRes.errors.some((e) => e.code === 'area-legacy-heading' && e.message.includes(REWRITE)),
    `retired heading pins area-legacy-heading and the rewrite instruction: ${JSON.stringify(retiredRes.errors)}`
  );
});

// --- 00172-a AC1: SCM issues use the existing canonical format ------------

test('00172 AC1: SCM issue creation sends the canonical body with normative criteria in the Implementation Plan', async (t) => {
  const createRemoteIssue = loadCreateRemoteIssue();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), '00172-areas-create-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const calls = [];
  const body = authoredIssueBody();

  await createRemoteIssue({
    root,
    title: 'SCM issue area fixture',
    body,
    scmProvider: capturingProvider(calls),
    provider: capturingProvider(calls),
  });

  assert.equal(calls.length, 1, 'exactly one remote create call is made for a valid body');
  assert.equal(typeof calls[0].body, 'string', 'createWorkItem receives the rendered body as a string');
  assert.ok(calls[0].body.includes('# SCM issue area fixture'), 'issue body opens with the H1 title');
  assert.ok(calls[0].body.includes(PLAN), `issue body must carry the canonical plan heading ${PLAN}`);
  for (const heading of RETIRED) {
    assert.ok(!calls[0].body.includes(heading), `issue body must not carry retired heading ${heading}`);
  }
  assert.equal(calls[0].body, body, 'the issue body must be the authored canonical body, not a re-templated variant');

  const plan = planBody(calls[0].body);
  const acLines = plan.match(/^- AC\d+:[^\r\n]*$/gm) || [];
  assert.ok(acLines.length >= 2, 'the Implementation Plan must carry normative EARS criteria');
  for (const line of acLines) {
    assert.match(line, /^-\s+AC\d+:\s+.*\bshall\b/i, `plan criterion must be EARS wording: ${line}`);
  }

  const dual = dualLayerFindings(calls[0].body, 'authoring');
  assert.equal(dual.format, 'canonical', 'the existing validator must read the issue body exactly "canonical"');
  assert.deepEqual(dual.errors, [], 'the issue body must have no structural canonical findings');
});

test('00172 AC1 remediation: complete structured input renders an authoring-valid scaffold and reaches the provider', async (t) => {
  const createRemoteIssue = loadCreateRemoteIssue();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), '00172-areas-structured-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const calls = [];
  const created = await createRemoteIssue({
    root,
    title: 'Structured scaffold fixture',
    provider: 'github',
    description: 'A structured SCM issue rendered by the shared scaffold.',
    goal: 'Deliver the structured scaffold fixture issue.',
    why: 'A complete structured input must not hit an always-failing scaffold default.',
    userVisibleChange: 'Authors see a valid canonical issue body.',
    scope: 'The structured remote create path and its validator gate.',
    outOfScope: 'A second issue template or a parallel validator.',
    humanOwnedDecisions: 'The Implementation Plan stays the only home for normative criteria.',
    steps: [
      { text: 'Render the structured issue body through the shared scaffold.', doneWhen: 'authoring validation passes on the rendered body.' },
      'Validate the rendered body before any remote create call.',
    ],
    acceptanceCriteria: [
      'The system shall render SCM issue bodies from complete structured input through the existing canonical scaffold.',
      'When structured input is incomplete, the system shall refuse creation before the provider call.',
    ],
    invariants: [
      'Producers: the structured remote create surface.',
      'Consumers: the SCM provider and sdw-spec import.',
      'Ordering keys: Implementation Plan checklist order is normative.',
      'Legacy data: pre-change issues keep their import behavior.',
      'Multi-attempt and failure-after-success sequences: a refused create leaves no remote item.',
    ],
    negativeScenarios: ['A body without EARS criteria is refused before createWorkItem runs (AC2).'],
    validationCommands: ['`node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`'],
    files: ['skills/sdw-spec/scripts/spec_creator.cjs `createRemoteIssue()`'],
    scmProvider: capturingProvider(calls),
  });

  assert.equal(calls.length, 1, 'complete structured input must reach the provider exactly once');
  assert.equal(created.url, 'https://github.com/org/repo/issues/42');
  const body = calls[0].body;
  assert.equal(typeof body, 'string', 'provider receives the rendered body as a string');
  assert.ok(body.includes(PLAN), 'structured body carries the canonical plan heading');
  for (const heading of RETIRED) {
    assert.ok(!body.includes(heading), `structured body must not carry retired heading ${heading}`);
  }
  assert.ok(body.includes('Goal: Deliver the structured scaffold fixture issue.'), 'structured human-area goal is preserved verbatim');
  assert.ok(body.includes('Why: A complete structured input'), 'structured human-area why is preserved verbatim');
  const res = validateSpec.validate(body, { mode: 'authoring' });
  assert.equal(res.ok, true, `structured scaffold must pass authoring validation: ${JSON.stringify(res.errors)}`);
  assert.equal(res.format, 'canonical');
  const direct = creator.synthesizeCanonicalSpec({
    title: 'Structured scaffold fixture',
    provider: 'github',
    steps: [{ text: 'Render the structured body.', doneWhen: 'authoring validation passes.' }],
    acceptanceCriteria: ['The system shall render structured bodies.'],
    negativeScenarios: ['A structured body without EARS criteria is refused (AC1).'],
  });
  assert.equal(validateSpec.validate(direct, { mode: 'authoring' }).ok, true, 'synthesizeCanonicalSpec structured output must pass authoring validation');
});

// ---------------------------------------------------------------------------
// 00420 AC1/AC2: risk traceability in authoring validation. Every non-waived
// bullet under `### Negative scenarios` and every testable bullet under
// `## Invariants & Edge Cases` must reference an `AC<n>` id or carry a
// `waived because <reason>` marker, failing closed with `negative-unmapped` /
// `invariant-unmapped` naming the bullet. The negative-scenario fixture text is
// the 00407 symlink-escaping scenario named by the specification.
// ---------------------------------------------------------------------------

const RISK_SYMLINK_SCENARIO = 'A conformance file symlink escaping the project root must fail closed with exit code 2 and no file execution.';
const RISK_INVARIANT_TEXT = 'Repeated validation of the same document returns identical risk ids deterministically.';

function riskTraceabilityFixture({ status = 'draft', negativeBullet, invariantSection }) {
  return [
    '---',
    'id: "420"',
    'slug: 00420-risk-traceability-fixture',
    'title: "Risk traceability fixture"',
    'source: github',
    `status: ${status}`,
    'specDate: 2026-12-27',
    '---',
    '# Risk traceability fixture',
    '',
    'Goal: pin risk traceability in authoring validation.',
    'Why: unmapped risks must fail closed before delivery.',
    'User-visible change: unmapped risk bullets are rejected at authoring validation.',
    'Scope: authoring validation for canonical specs.',
    'Out of scope: legacy single-layer specs.',
    'Human-owned decisions: the waiver marker wording.',
    '',
    '## Implementation Plan',
    '',
    '### Prior Work Sweep',
    '',
    '- Inspected `skills/sdw-spec/scripts/validate_spec.cjs`: no risk-to-AC mapping exists today.',
    '',
    '### Ordered steps',
    '',
    '1. **Add risk traceability.** Update `skills/sdw-spec/scripts/validate_spec.cjs` so unmapped risk bullets fail authoring validation.',
    '   Done when: validation rejects an unmapped negative scenario and an unmapped invariant.',
    '2. **Keep scenarios mapped.** The ordered steps keep negative scenarios and invariants linked to acceptance criteria.',
    '   Done when: mapped bullets validate without new findings.',
    '',
    'Exact files and symbols: `skills/sdw-spec/scripts/validate_spec.cjs` `validate()`.',
    '',
    '### Acceptance Criteria',
    '',
    '- AC1: When a canonical specification carries an unmapped negative scenario bullet, the system shall reject it at authoring validation.',
    '- AC2: When a canonical specification carries an unmapped testable invariant bullet, the system shall reject it at authoring validation.',
    '',
    invariantSection,
    '',
    '### Negative scenarios',
    '',
    negativeBullet,
    '',
    '### Validation commands',
    '',
    '- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`',
    '',
    '## Memory Reconciliation',
    '',
    '- Consulted: no prior specification covers risk traceability.',
    '- Fixed by this spec: n/a (new enhancement).',
    '- Not fixed: n/a.',
    ''
  ].join('\n');
}

function mappedInvariantSection() {
  return [
    '## Invariants & Edge Cases',
    '',
    '- Producers: `validate_spec.cjs` produces the risk findings; spec authors consume them.',
    '- Ordering keys: risk ids follow document order.',
    '- Legacy data: pre-change specifications stay valid.',
    '- Multi-attempt and failure-after-success sequences: repeated validation reports the same findings.',
    `- INV1 (AC2): ${RISK_INVARIANT_TEXT}`
  ].join('\n');
}

test('00420 AC1: an unmapped negative scenario bullet fails authoring validation with negative-unmapped naming the bullet', () => {
  const body = riskTraceabilityFixture({
    negativeBullet: `- ${RISK_SYMLINK_SCENARIO}`,
    invariantSection: mappedInvariantSection()
  });
  const res = validate(body, { mode: 'authoring' });
  assert.equal(res.ok, false, 'an unmapped negative scenario must fail closed (exact fallback false)');
  assert.ok(
    res.errors.some((e) => e.code === 'negative-unmapped' && e.message.includes('escaping the project root')),
    `expected negative-unmapped naming the bullet, got: ${JSON.stringify(res.errors)}`
  );
  assert.ok(
    !res.errors.some((e) => e.code === 'invariant-unmapped'),
    `the mapped invariant must not be flagged, got: ${JSON.stringify(res.errors)}`
  );
});

test('00420 AC1: an AC-mapped negative scenario bullet validates without negative-unmapped', () => {
  const body = riskTraceabilityFixture({
    negativeBullet: `- NS1 (AC1): ${RISK_SYMLINK_SCENARIO}`,
    invariantSection: mappedInvariantSection()
  });
  const res = validate(body, { mode: 'authoring' });
  assert.equal(res.ok, true, `an AC-mapped negative scenario must pass authoring validation: ${JSON.stringify(res.errors)}`);
  assert.ok(!res.errors.some((e) => e.code === 'negative-unmapped'), 'no negative-unmapped for an AC-mapped bullet');
});

test('00420 AC1: a waived-because negative scenario bullet validates without negative-unmapped', () => {
  const body = riskTraceabilityFixture({
    negativeBullet: `- ${RISK_SYMLINK_SCENARIO} Waived because the scenario is covered by the manual audit cycle.`,
    invariantSection: mappedInvariantSection()
  });
  const res = validate(body, { mode: 'authoring' });
  assert.equal(res.ok, true, `a waived negative scenario must pass authoring validation: ${JSON.stringify(res.errors)}`);
  assert.ok(!res.errors.some((e) => e.code === 'negative-unmapped'), 'no negative-unmapped for a waived bullet');
});

test('00420 AC2: an unmapped testable invariant bullet fails authoring validation with invariant-unmapped naming the bullet', () => {
  const body = riskTraceabilityFixture({
    negativeBullet: `- NS1 (AC1): ${RISK_SYMLINK_SCENARIO}`,
    invariantSection: mappedInvariantSection().replace(
      `- INV1 (AC2): ${RISK_INVARIANT_TEXT}`,
      `- ${RISK_INVARIANT_TEXT}`
    )
  });
  const res = validate(body, { mode: 'authoring' });
  assert.equal(res.ok, false, 'an unmapped testable invariant must fail closed (exact fallback false)');
  assert.ok(
    res.errors.some((e) => e.code === 'invariant-unmapped' && e.message.includes('identical risk ids')),
    `expected invariant-unmapped naming the bullet, got: ${JSON.stringify(res.errors)}`
  );
  assert.ok(
    !res.errors.some((e) => e.code === 'negative-unmapped'),
    `the mapped negative scenario must not be flagged, got: ${JSON.stringify(res.errors)}`
  );
});

test('00420 AC2: AC-mapped, waived-because, and n/a-because invariant sections validate without invariant-unmapped', () => {
  const mapped = riskTraceabilityFixture({
    negativeBullet: `- NS1 (AC1): ${RISK_SYMLINK_SCENARIO}`,
    invariantSection: mappedInvariantSection()
  });
  const mappedRes = validate(mapped, { mode: 'authoring' });
  assert.equal(mappedRes.ok, true, `AC-mapped invariants must pass: ${JSON.stringify(mappedRes.errors)}`);
  assert.ok(!mappedRes.errors.some((e) => e.code === 'invariant-unmapped'), 'no invariant-unmapped for an AC-mapped bullet');

  const waived = riskTraceabilityFixture({
    negativeBullet: `- NS1 (AC1): ${RISK_SYMLINK_SCENARIO}`,
    invariantSection: mappedInvariantSection().replace(
      `- INV1 (AC2): ${RISK_INVARIANT_TEXT}`,
      `- ${RISK_INVARIANT_TEXT} Waived because the determinism detail is descriptive prose this cycle.`
    )
  });
  const waivedRes = validate(waived, { mode: 'authoring' });
  assert.equal(waivedRes.ok, true, `waived invariants must pass: ${JSON.stringify(waivedRes.errors)}`);
  assert.ok(!waivedRes.errors.some((e) => e.code === 'invariant-unmapped'), 'no invariant-unmapped for a waived bullet');

  const notApplicable = riskTraceabilityFixture({
    negativeBullet: `- NS1 (AC1): ${RISK_SYMLINK_SCENARIO}`,
    invariantSection: '## Invariants & Edge Cases\n\nn/a because this fixture carries no edge cases.'
  });
  const naRes = validate(notApplicable, { mode: 'authoring' });
  assert.equal(naRes.ok, true, `an n/a because section must stay valid: ${JSON.stringify(naRes.errors)}`);
  assert.ok(!naRes.errors.some((e) => e.code === 'invariant-unmapped'), 'no invariant-unmapped for an n/a because section');
});

test('00420 legacy: a frozen ready-to-implement spec with unmapped risk bullets stays valid', () => {
  const body = riskTraceabilityFixture({
    status: 'ready-to-implement',
    negativeBullet: `- ${RISK_SYMLINK_SCENARIO}`,
    invariantSection: mappedInvariantSection().replace(
      `- INV1 (AC2): ${RISK_INVARIANT_TEXT}`,
      `- ${RISK_INVARIANT_TEXT}`
    )
  });
  const res = validate(body, { mode: 'authoring' });
  assert.equal(res.ok, true, `frozen ready-to-implement specs stay outside the hard gate: ${JSON.stringify(res.errors)}`);
  assert.ok(!res.errors.some((e) => e.code === 'negative-unmapped'), 'no negative-unmapped for frozen specs');
  assert.ok(!res.errors.some((e) => e.code === 'invariant-unmapped'), 'no invariant-unmapped for frozen specs');
});

test('00430 AC1: an unlabelled negative scenario bullet fails authoring validation with negative-unmapped', () => {
  const topicOnlyInvariants = mappedInvariantSection().replace(`- INV1 (AC2): ${RISK_INVARIANT_TEXT}`, '');
  assert.ok(!/\b(?:NS|INV)\d+\b/.test(topicOnlyInvariants), 'fixture carries no NS/INV label in the invariants section');
  for (const status of ['draft', 'awaiting-approval']) {
    const body = riskTraceabilityFixture({
      status,
      negativeBullet: `- ${RISK_SYMLINK_SCENARIO}`,
      invariantSection: topicOnlyInvariants
    });
    assert.ok(!/\b(?:NS|INV)\d+\b/.test(body), `fixture (${status}) carries no NS/INV label anywhere`);
    const res = validate(body, { mode: 'authoring' });
    assert.equal(res.ok, false, `an unlabelled unmapped negative scenario (${status}) must fail closed`);
    assert.ok(
      res.errors.some((e) => e.code === 'negative-unmapped' && e.message.includes('escaping the project root')),
      `expected negative-unmapped naming the bullet (${status}), got: ${JSON.stringify(res.errors)}`
    );
    assert.ok(
      !res.errors.some((e) => e.code === 'invariant-unmapped'),
      `topic-only invariant bullets stay exempt (${status}), got: ${JSON.stringify(res.errors)}`
    );
  }
});

test('00430 AC2: an unlabelled testable invariant bullet fails authoring validation with invariant-unmapped', () => {
  const body = riskTraceabilityFixture({
    negativeBullet: `- ${RISK_SYMLINK_SCENARIO} (AC1)`,
    invariantSection: mappedInvariantSection().replace(
      `- INV1 (AC2): ${RISK_INVARIANT_TEXT}`,
      `- ${RISK_INVARIANT_TEXT}`
    )
  });
  assert.ok(!/\b(?:NS|INV)\d+\b/.test(body), 'fixture carries no NS/INV label anywhere');
  const res = validate(body, { mode: 'authoring' });
  assert.equal(res.ok, false, 'an unlabelled unmapped testable invariant must fail closed');
  assert.ok(
    res.errors.some((e) => e.code === 'invariant-unmapped' && e.message.includes('identical risk ids')),
    `expected invariant-unmapped naming the bullet, got: ${JSON.stringify(res.errors)}`
  );
  assert.ok(
    !res.errors.some((e) => e.code === 'negative-unmapped'),
    `the AC-mapped negative scenario must not be flagged, got: ${JSON.stringify(res.errors)}`
  );
});

test('00430 AC3: frozen specs and waived/n-a unlabelled bullets stay valid', () => {
  for (const status of ['implemented', 'abandoned']) {
    const body = riskTraceabilityFixture({
      status,
      negativeBullet: `- ${RISK_SYMLINK_SCENARIO}`,
      invariantSection: mappedInvariantSection().replace(
        `- INV1 (AC2): ${RISK_INVARIANT_TEXT}`,
        `- ${RISK_INVARIANT_TEXT}`
      )
    });
    assert.ok(!/\b(?:NS|INV)\d+\b/.test(body), `fixture (${status}) carries no NS/INV label anywhere`);
    const res = validate(body, { mode: 'authoring' });
    assert.equal(res.ok, true, `frozen ${status} specs stay outside the gate: ${JSON.stringify(res.errors)}`);
    assert.ok(!res.errors.some((e) => e.code === 'negative-unmapped'), `no negative-unmapped for ${status} specs`);
    assert.ok(!res.errors.some((e) => e.code === 'invariant-unmapped'), `no invariant-unmapped for ${status} specs`);
  }

  const waived = riskTraceabilityFixture({
    negativeBullet: `- ${RISK_SYMLINK_SCENARIO} Waived because the scenario is covered by the manual audit cycle.`,
    invariantSection: '## Invariants & Edge Cases\n\nn/a because this fixture carries no edge cases.'
  });
  assert.ok(!/\b(?:NS|INV)\d+\b/.test(waived), 'waived fixture carries no NS/INV label anywhere');
  const waivedRes = validate(waived, { mode: 'authoring' });
  assert.equal(waivedRes.ok, true, `waived and n/a because bullets stay valid: ${JSON.stringify(waivedRes.errors)}`);
  assert.ok(!waivedRes.errors.some((e) => e.code === 'negative-unmapped'), 'no negative-unmapped for a waived bullet');
  assert.ok(!waivedRes.errors.some((e) => e.code === 'invariant-unmapped'), 'no invariant-unmapped for an n/a because section');
});

test('00431 AC1: a negative scenario citing an undeclared AC id fails with negative-unknown-ac naming the bullet and AC99', () => {
  const body = riskTraceabilityFixture({
    negativeBullet: `- NS1 (AC99): ${RISK_SYMLINK_SCENARIO}`,
    invariantSection: mappedInvariantSection()
  });
  const res = validate(body, { mode: 'authoring' });
  assert.equal(res.ok, false, 'a negative scenario citing only an undeclared AC id must fail closed');
  assert.ok(
    res.errors.some((e) => e.code === 'negative-unknown-ac' && e.message.includes('AC99') && e.message.includes('escaping the project root')),
    `expected negative-unknown-ac naming the bullet and AC99, got: ${JSON.stringify(res.errors)}`
  );
  assert.ok(!res.errors.some((e) => e.code === 'negative-unmapped'), 'an unknown-AC bullet is not reported as unmapped');
  assert.ok(!res.errors.some((e) => e.code === 'invariant-unknown-ac'), 'the declared-AC invariant must not be flagged');
});

test('00431 AC2: a testable invariant citing an undeclared AC id fails with invariant-unknown-ac naming the bullet and AC99', () => {
  const body = riskTraceabilityFixture({
    negativeBullet: `- NS1 (AC1): ${RISK_SYMLINK_SCENARIO}`,
    invariantSection: mappedInvariantSection().replace(
      `- INV1 (AC2): ${RISK_INVARIANT_TEXT}`,
      `- INV1 (AC99): ${RISK_INVARIANT_TEXT}`
    )
  });
  const res = validate(body, { mode: 'authoring' });
  assert.equal(res.ok, false, 'a testable invariant citing only an undeclared AC id must fail closed');
  assert.ok(
    res.errors.some((e) => e.code === 'invariant-unknown-ac' && e.message.includes('AC99') && e.message.includes('identical risk ids')),
    `expected invariant-unknown-ac naming the bullet and AC99, got: ${JSON.stringify(res.errors)}`
  );
  assert.ok(!res.errors.some((e) => e.code === 'invariant-unmapped'), 'an unknown-AC bullet is not reported as unmapped');
  assert.ok(!res.errors.some((e) => e.code === 'negative-unknown-ac'), 'the declared-AC negative scenario must not be flagged');
});

test('00431 AC3: a bullet citing both declared and undeclared AC ids fails naming the undeclared id', () => {
  const mixedNegative = riskTraceabilityFixture({
    negativeBullet: `- NS1 (AC1, AC99): ${RISK_SYMLINK_SCENARIO}`,
    invariantSection: mappedInvariantSection()
  });
  const negRes = validate(mixedNegative, { mode: 'authoring' });
  assert.equal(negRes.ok, false, 'a mixed declared+undeclared negative scenario must fail instead of accepting AC1 as sufficient');
  assert.ok(
    negRes.errors.some((e) => e.code === 'negative-unknown-ac' && e.message.includes('AC99')),
    `expected negative-unknown-ac naming AC99, got: ${JSON.stringify(negRes.errors)}`
  );

  const mixedInvariant = riskTraceabilityFixture({
    negativeBullet: `- NS1 (AC1): ${RISK_SYMLINK_SCENARIO}`,
    invariantSection: mappedInvariantSection().replace(
      `- INV1 (AC2): ${RISK_INVARIANT_TEXT}`,
      `- INV1 (AC2, AC98): ${RISK_INVARIANT_TEXT}`
    )
  });
  const invRes = validate(mixedInvariant, { mode: 'authoring' });
  assert.equal(invRes.ok, false, 'a mixed declared+undeclared invariant must fail instead of accepting AC2 as sufficient');
  assert.ok(
    invRes.errors.some((e) => e.code === 'invariant-unknown-ac' && e.message.includes('AC98')),
    `expected invariant-unknown-ac naming AC98, got: ${JSON.stringify(invRes.errors)}`
  );
});

test('00431 AC4: declared-AC, waived-because, and n/a-because risk bullets stay valid', () => {
  const mapped = riskTraceabilityFixture({
    negativeBullet: `- NS1 (AC1): ${RISK_SYMLINK_SCENARIO}`,
    invariantSection: mappedInvariantSection()
  });
  const mappedRes = validate(mapped, { mode: 'authoring' });
  assert.equal(mappedRes.ok, true, `declared-AC bullets must stay valid: ${JSON.stringify(mappedRes.errors)}`);

  const waived = riskTraceabilityFixture({
    negativeBullet: `- ${RISK_SYMLINK_SCENARIO} Waived because the scenario is covered by the manual audit cycle.`,
    invariantSection: mappedInvariantSection().replace(
      `- INV1 (AC2): ${RISK_INVARIANT_TEXT}`,
      `- ${RISK_INVARIANT_TEXT} Waived because the determinism detail is descriptive prose this cycle.`
    )
  });
  const waivedRes = validate(waived, { mode: 'authoring' });
  assert.equal(waivedRes.ok, true, `waived-because bullets must stay valid: ${JSON.stringify(waivedRes.errors)}`);

  const notApplicable = riskTraceabilityFixture({
    negativeBullet: `- NS1 (AC1): ${RISK_SYMLINK_SCENARIO}`,
    invariantSection: '## Invariants & Edge Cases\n\nn/a because this fixture carries no edge cases.'
  });
  const naRes = validate(notApplicable, { mode: 'authoring' });
  assert.equal(naRes.ok, true, `an n/a because invariant section must stay valid: ${JSON.stringify(naRes.errors)}`);

  const frozen = riskTraceabilityFixture({
    status: 'ready-to-implement',
    negativeBullet: `- NS1 (AC99): ${RISK_SYMLINK_SCENARIO}`,
    invariantSection: mappedInvariantSection()
  });
  const frozenRes = validate(frozen, { mode: 'authoring' });
  assert.equal(frozenRes.ok, true, `frozen ready-to-implement specs stay outside the hard gate: ${JSON.stringify(frozenRes.errors)}`);
});

test('00172 AC1: no new issue/spec template is introduced for SCM issues', () => {
  const refsDir = path.join(__dirname, '..', 'skills', 'sdw-spec', 'references');
  const files = fs.readdirSync(refsDir);
  const issueTemplates = files.filter((f) => /issue.*standard|standard.*issue/i.test(f));
  assert.deepEqual(issueTemplates, [], 'no issue_standard template may be added; SCM issues reuse the spec format');

  const standard = fs.readFileSync(path.join(refsDir, 'spec_standard.md'), 'utf8');
  assert.ok(standard.includes(PLAN), 'the reused spec standard pins the Implementation Plan heading');
  assert.ok(standard.includes('# <title>') || standard.includes('H1'), 'the reused spec standard pins the title-led format');
});
