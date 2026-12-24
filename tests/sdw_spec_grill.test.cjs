'use strict';

// Spec 00225 AC8-AC13: sdw-spec grill/refine CLI surface (read-only brief,
// aliases, status refusal), the round-based grilling decision-tree walk,
// the recommended-first question contract, settled-answer recording, and
// the draft -> awaiting-approval approval boundary.
// TDD-red until cmdGrill and the updated grilling contract land.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const sdwRouter = require('../skills/sdw-router/scripts/sdw_router.cjs');
const { canonicalSpec } = require('./fixtures/canonical_spec.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const SPEC_CLI = path.join(REPO_ROOT, 'skills', 'sdw-spec', 'scripts', 'sdw_spec.cjs');
const GRILLING_MD = path.join(REPO_ROOT, 'skills', 'sdw-spec', 'references', 'grilling.md');
const SPEC_SKILL_MD = path.join(REPO_ROOT, 'skills', 'sdw-spec', 'SKILL.md');
const ROUTER_SKILL_MD = path.join(REPO_ROOT, 'skills', 'sdw-router', 'SKILL.md');
const SLUG = '00225-grill-fixture';
const REL_SPEC = `.sdw/specs/${SLUG}.md`;

// AC9 decision-tree branches (spec 00225 AC9), in canonical vocabulary.
const BRANCH_PATTERNS = [
  ['scope', /scope/i],
  ['behavior', /behaviou?r/i],
  ['inputs', /input/i],
  ['persistence', /persistence|state/i],
  ['dependencies', /dependenc/i],
  ['architecture', /architecture/i],
  ['concurrency', /concurrenc|multi-attempt/i],
  ['compatibility', /compatib|legacy/i],
  ['security', /security/i],
  ['observability', /observability/i],
  ['evidence', /evidence/i]
];

function makeWorkspace(t, { status = 'draft', acs, stripStatus = false } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00225-grill-'));
  const specAbs = path.join(root, '.sdw', 'specs', `${SLUG}.md`);
  t.after(() => {
    try { fs.chmodSync(specAbs, 0o644); } catch (_) {}
    fs.rmSync(root, { recursive: true, force: true });
  });
  fs.mkdirSync(path.dirname(specAbs), { recursive: true });
  let content = canonicalSpec({
    id: '225', slug: SLUG, title: 'Grill Fixture', status, ...(acs ? { acs } : {})
  });
  if (stripStatus) content = content.replace(/^status:.*\n/m, '');
  fs.writeFileSync(specAbs, content, 'utf8');
  return { root, specAbs };
}

function snapshotTree(root) {
  const entries = {};
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir).sort()) {
      if (name === '.git') continue;
      const full = path.join(dir, name);
      if (fs.statSync(full).isDirectory()) { walk(full); continue; }
      entries[path.relative(root, full).replace(/\\/g, '/')] = fs.readFileSync(full, 'utf8');
    }
  };
  walk(root);
  return entries;
}

function runSpecCli(args) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const proc = spawnSync(process.execPath, [SPEC_CLI, ...args], { encoding: 'utf8', env });
  return { code: proc.status, output: `${proc.stdout || ''}\n${proc.stderr || ''}` };
}

function assertBrief(output, status) {
  assert.ok(output.includes(SLUG) || output.includes('grill-fixture.md'),
    `brief names the resolved spec; got:\n${output}`);
  assert.ok(new RegExp(status).test(output), `brief names current status exactly ${status}; got:\n${output}`);
  assert.match(output, /PASS|valid/i, `brief reports validation status; got:\n${output}`);
  for (const [label, pattern] of BRANCH_PATTERNS) {
    assert.match(output, pattern, `brief frontier checklist walks the ${label} branch; got:\n${output}`);
  }
}

function flattenValues(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => flattenValues(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => flattenValues(v, out));
  return out;
}

// AC8: grill/refine and -grill/-refine all emit the read-only brief, exit 0,
// name path+status+validation+frontier, and write nothing (draft spec).
for (const spelling of ['grill', 'refine', '-grill', '-refine']) {
  test(`00225 AC8: sdw-spec ${spelling} <draft-spec> emits a read-only grilling brief`, (t) => {
    const ws = makeWorkspace(t, { status: 'draft' });
    const before = snapshotTree(ws.root);
    const result = runSpecCli([spelling, SLUG, '--root', ws.root]);
    assert.equal(result.code, 0, `${spelling} must exit exactly 0; got ${result.code}:\n${result.output}`);
    assertBrief(result.output, 'draft');
    assert.deepEqual(snapshotTree(ws.root), before, `${spelling} writes nothing (session preparation is read-only)`);
  });
}

// AC8: an awaiting-approval spec is grillable too (brief names its status).
test('00225 AC8: sdw-spec grill accepts an awaiting-approval spec read-only', (t) => {
  const ws = makeWorkspace(t, { status: 'awaiting-approval' });
  const before = snapshotTree(ws.root);
  const result = runSpecCli(['grill', SLUG, '--root', ws.root]);
  assert.equal(result.code, 0, `grill on awaiting-approval must exit exactly 0; got ${result.code}:\n${result.output}`);
  assertBrief(result.output, 'awaiting-approval');
  assert.deepEqual(snapshotTree(ws.root), before, 'grill on awaiting-approval writes nothing');
});

// AC8: an explicit project-relative path target resolves like a slug.
test('00225 AC8: sdw-spec grill accepts an explicit spec path target read-only', (t) => {
  const ws = makeWorkspace(t, { status: 'draft' });
  const before = snapshotTree(ws.root);
  const result = runSpecCli(['grill', REL_SPEC, '--root', ws.root]);
  assert.equal(result.code, 0, `grill by explicit path must exit exactly 0; got ${result.code}:\n${result.output}`);
  assertBrief(result.output, 'draft');
  assert.deepEqual(snapshotTree(ws.root), before, 'grill by explicit path writes nothing');
});

// AC8: --json brief carries path, exact status value, validation, frontier.
test('00225 AC8: sdw-spec grill --json emits a structured read-only brief', (t) => {
  const ws = makeWorkspace(t, { status: 'draft' });
  const before = snapshotTree(ws.root);
  const result = runSpecCli(['grill', SLUG, '--json', '--root', ws.root]);
  assert.equal(result.code, 0, `grill --json must exit exactly 0; got ${result.code}:\n${result.output}`);
  let parsed;
  assert.doesNotThrow(() => { parsed = JSON.parse(result.output.trim()); },
    `grill --json stdout is a JSON object; got:\n${result.output}`);
  assert.ok(parsed && typeof parsed === 'object' && !Array.isArray(parsed), 'JSON brief is an object');
  const values = flattenValues(parsed);
  assert.ok(values.includes('draft'), `JSON brief carries the exact status value "draft"; keys: ${Object.keys(parsed).join(', ')}`);
  assert.ok(values.some((v) => v.includes(SLUG) || v.includes('grill-fixture')),
    'JSON brief names the resolved spec path');
  const joined = values.join('\n');
  assert.match(joined, /PASS|valid/i, 'JSON brief reports validation status');
  for (const [label, pattern] of BRANCH_PATTERNS) {
    assert.match(joined, pattern, `JSON frontier checklist walks the ${label} branch`);
  }
  assert.deepEqual(snapshotTree(ws.root), before, 'grill --json writes nothing');
});

// AC8 sequence (stateful): repeated briefs stay read-only, including on a
// read-only spec file, and never change the header status.
test('00225 AC8 sequence: repeated grill briefs (incl. read-only spec) never write the spec', (t) => {
  const ws = makeWorkspace(t, { status: 'draft' });
  const before = snapshotTree(ws.root);
  for (const attempt of ['first', 'second']) {
    const result = runSpecCli(['refine', SLUG, '--root', ws.root]);
    assert.equal(result.code, 0, `${attempt} refine brief exits exactly 0; got:\n${result.output}`);
    assertBrief(result.output, 'draft');
    assert.deepEqual(snapshotTree(ws.root), before, `${attempt} brief leaves the tree byte-identical`);
  }
  fs.chmodSync(ws.specAbs, 0o444);
  const roBefore = fs.readFileSync(ws.specAbs, 'utf8');
  const roResult = runSpecCli(['-grill', SLUG, '--root', ws.root]);
  assert.equal(roResult.code, 0, `read-only spec still gets a brief; got:\n${roResult.output}`);
  assertBrief(roResult.output, 'draft');
  assert.equal(fs.readFileSync(ws.specAbs, 'utf8'), roBefore, 'read-only spec content unchanged after brief');
  fs.chmodSync(ws.specAbs, 0o644);
});

// AC8: --help lists both grill and refine aliases.
test('00225 AC8: sdw-spec --help lists grill and refine', () => {
  const result = runSpecCli(['--help']);
  assert.equal(result.code, 0, `--help exits exactly 0; got ${result.code}:\n${result.output}`);
  assert.match(result.output, /grill/i, '--help names grill');
  assert.match(result.output, /refine/i, '--help names refine');
});

// AC9: the grilling protocol walks every applicable decision-tree branch in
// frontier rounds, and records a branch that yields no question.
test('00225 AC9: grilling reference walks all decision-tree branches in frontier rounds', () => {
  const content = fs.readFileSync(GRILLING_MD, 'utf8');
  for (const [label, pattern] of BRANCH_PATTERNS) {
    assert.match(content, pattern, `grilling.md walks the ${label} branch`);
  }
  assert.match(content, /round/i, 'grilling.md is round-based');
  assert.match(content, /frontier/i, 'grilling.md asks only the frontier round');
  assert.match(content, /no (gap|question)|produces no question/i,
    'grilling.md records a branch path when a branch yields no question');
});

// AC9: skill + router documentation expose /sdw-spec grill|refine on a
// draft or awaiting-approval spec as the round-based interview entry.
test('00225 AC9: sdw-spec skill and sdw-router document the grill/refine entry', () => {
  const skill = fs.readFileSync(SPEC_SKILL_MD, 'utf8');
  assert.match(skill, /grill\s*<spec>|`grill|`refine|refine\s*<spec>|sdw-spec grill/i,
    'sdw-spec SKILL.md documents the grill subcommand with a spec target');
  assert.match(skill, /refine/i, 'sdw-spec SKILL.md documents the refine alias');
  assert.match(skill, /round/i, 'sdw-spec SKILL.md describes the round-based interview');
  assert.match(skill, /draft/i, 'sdw-spec SKILL.md names the draft entry state');
  assert.match(skill, /awaiting-approval/i, 'sdw-spec SKILL.md names the awaiting-approval entry state');

  const router = fs.readFileSync(ROUTER_SKILL_MD, 'utf8');
  const grillLine = router.split('\n').find((line) => /grill/i.test(line) && /refine/i.test(line) && /sdw-spec/.test(line));
  assert.ok(grillLine, 'sdw-router SKILL.md routing surface sends grill/refine to sdw-spec on one routing line');
});

// AC9 named consumer: sdw-router routes both spellings to sdw-spec.
test('00225 AC9 named consumer: sdw-router routes /sdw-spec grill and /sdw-spec refine to sdw-spec', () => {
  for (const prompt of [`/sdw-spec grill ${SLUG}`, `/sdw-spec refine ${SLUG}`]) {
    const res = sdwRouter.routePrompt(prompt);
    assert.equal(res.targetSkill, 'sdw-spec', `router sends "${prompt}" to sdw-spec; got ${JSON.stringify(res)}`);
  }
});

// --- Spec 00225 AC10-AC13: question contract, settled-answer recording,
// approval boundary, and status refusal. ---

const VALIDATE_CLI = path.join(REPO_ROOT, 'skills', 'sdw-spec', 'scripts', 'validate_spec.cjs');
const SPEC_SCRIPTS_DIR = path.join(REPO_ROOT, 'skills', 'sdw-spec', 'scripts');

function runValidateAuthoring(specAbs) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const proc = spawnSync(process.execPath, [VALIDATE_CLI, '--mode=authoring', specAbs], { encoding: 'utf8', env });
  return { code: proc.status, output: `${proc.stdout || ''}\n${proc.stderr || ''}` };
}

function headerStatusOf(specAbs) {
  const match = fs.readFileSync(specAbs, 'utf8').match(/^status:\s*(.*)$/m);
  return match ? match[1].trim() : null;
}

// Simulate one settled grilling round: the host records the confirmed
// decision in the canonical human-owned section of the spec.
function recordSettledDecision(specAbs, marker) {
  const anchor = 'Human-owned decisions: Canonical format only.';
  const content = fs.readFileSync(specAbs, 'utf8');
  assert.ok(content.includes(anchor), 'fixture carries the canonical human-owned decisions section');
  fs.writeFileSync(specAbs, content.replace(anchor, `${anchor}\nSettled decision: ${marker}.`), 'utf8');
}

// The sdw-spec SKILL.md grilling step, sliced out so assertions cannot be
// satisfied by unrelated steps elsewhere in the skill.
function grillStepSlice() {
  const skill = fs.readFileSync(SPEC_SKILL_MD, 'utf8');
  const start = skill.indexOf('Grill for Cohesion');
  const end = skill.indexOf('Validate Specification Syntax', start);
  assert.ok(start !== -1 && end !== -1 && end > start, 'SKILL.md carries a Grill for Cohesion step');
  return skill.slice(start, end);
}

// AC10: each question presents the recommended option first, auto-selected
// by default, in both the protocol reference and the skill entry step.
test('00225 AC10: grilling presents the recommended option first and auto-selected by default', () => {
  const content = fs.readFileSync(GRILLING_MD, 'utf8');
  assert.match(content, /recommended[^.\n]{0,60}first/i,
    'grilling.md lists the recommended option first for each question');
  assert.match(content, /auto-selected by default/i,
    'grilling.md auto-selects the recommended option by default');

  const slice = grillStepSlice();
  assert.match(slice, /recommended[^.\n]{0,60}first/i,
    'sdw-spec SKILL.md grill step lists the recommended option first');
  assert.match(slice, /auto-selected by default/i,
    'sdw-spec SKILL.md grill step auto-selects the recommended option by default');
});

// AC10: harness question mechanism when available, numbered chat options
// otherwise, and no harness-specific scripts.
test('00225 AC10: harness question mechanism when available, numbered chat options otherwise, no harness-specific scripts', () => {
  const content = fs.readFileSync(GRILLING_MD, 'utf8');
  assert.match(content, /askQuestion|ask_question/,
    'grilling.md uses the harness question mechanism (askQuestion/ask_question)');
  assert.match(content, /when available/i,
    'grilling.md uses the harness question mechanism when available');
  assert.match(content, /numbered[^.\n]{0,60}(chat|option)/i,
    'grilling.md falls back to numbered chat options');
  assert.match(content, /otherwise|fallback/i,
    'grilling.md names the numbered-options fallback');
  assert.match(content, /(without|no|never|must not|not)[^.\n]{0,80}harness-specific[^.\n]{0,40}script/i,
    'grilling.md forbids harness-specific scripts for questioning');

  const slice = grillStepSlice();
  assert.match(slice, /askQuestion|ask_question|numbered[^.\n]{0,60}(chat|option)/i,
    'sdw-spec SKILL.md grill step names the harness mechanism or the numbered chat fallback');

  const questionScripts = fs.readdirSync(SPEC_SCRIPTS_DIR)
    .filter((name) => /ask|question|harness/i.test(name));
  assert.deepEqual(questionScripts, [],
    'no harness-specific question scripts live under skills/sdw-spec/scripts/');
});

// AC11: settled answers are recorded in the canonical specification
// sections and authoring validation runs before the next round.
test('00225 AC11: settled answers recorded in canonical sections and authoring-validated before the next round', () => {
  const content = fs.readFileSync(GRILLING_MD, 'utf8');
  assert.match(content, /canonical[^.\n]{0,80}sections?/i,
    'grilling.md records decisions in the canonical specification sections');
  assert.match(content, /record[^.\n]{0,80}settled/i,
    'grilling.md records settled answers');
  assert.match(content, /validate_spec\.cjs --mode=authoring|authoring validation|validate[^.\n]{0,60}authoring/i,
    'grilling.md validates in authoring mode');
  assert.match(content, /before the next round/i,
    'grilling.md validates before the next round begins');

  const slice = grillStepSlice();
  assert.match(slice, /canonical[^.\n]{0,80}sections?/i,
    'sdw-spec SKILL.md grill step records decisions in canonical sections');
  assert.match(slice, /authoring/i,
    'sdw-spec SKILL.md grill step validates in authoring mode');
  assert.match(slice, /before the next round|after each[^.\n]{0,60}round/i,
    'sdw-spec SKILL.md grill step validates after each settled round');
});

// AC11 sequence: two settled rounds recorded in the canonical section, each
// authoring-validated before the next, header staying exactly draft.
test('00225 AC11 sequence: recorded rounds validate in authoring mode before the next round and stay exactly draft', (t) => {
  const ws = makeWorkspace(t, { status: 'draft' });

  recordSettledDecision(ws.specAbs, 'round-one-marker');
  const first = runValidateAuthoring(ws.specAbs);
  assert.equal(first.code, 0, `round 1 authoring validation passes exactly; got ${first.code}:\n${first.output}`);
  assert.equal(headerStatusOf(ws.specAbs), 'draft',
    'recording and validating a round alone leaves the header exactly draft');

  recordSettledDecision(ws.specAbs, 'round-two-marker');
  const second = runValidateAuthoring(ws.specAbs);
  assert.equal(second.code, 0, `round 2 authoring validation passes exactly; got ${second.code}:\n${second.output}`);

  const recorded = fs.readFileSync(ws.specAbs, 'utf8');
  assert.ok(recorded.includes('round-one-marker'), 'round 1 settled decision survives in the canonical section');
  assert.ok(recorded.includes('round-two-marker'), 'round 2 settled decision is recorded after round 1 validation');
  assert.equal(headerStatusOf(ws.specAbs), 'draft', 'header remains exactly draft after both rounds');
});

// AC12: the approval boundary in the protocol and skill documents.
test('00225 AC12: frontier-empty plus authoring-pass transitions to awaiting-approval; open question or validation failure leaves draft with settled answers saved', () => {
  const content = fs.readFileSync(GRILLING_MD, 'utf8');
  assert.match(content, /frontier is empty/i, 'grilling.md gates approval on the frontier being empty');
  assert.match(content, /validation passes|passes[^.\n]{0,40}authoring|authoring[^.\n]{0,40}passes/i,
    'grilling.md gates approval on authoring validation passing');
  assert.match(content, /sdw-spec status|sdw_spec\.cjs status/,
    'grilling.md transitions through the sdw-spec status command');
  assert.match(content, /awaiting-approval/, 'grilling.md names the awaiting-approval target status');
  assert.match(content, /open question/i, 'grilling.md names the open-question branch');
  assert.match(content, /validation fail/i, 'grilling.md names the validation-failure branch');
  assert.match(content, /(leave|remain|stay)[^.\n]{0,80}draft/i,
    'grilling.md leaves the spec exactly in draft on the negative branches');
  assert.match(content, /settled answers[^.\n]{0,60}saved/i,
    'grilling.md keeps settled answers saved on the negative branches');
  assert.match(content, /never[^.\n]{0,80}ready-to-implement/i,
    'grilling.md never moves a spec to ready-to-implement during grilling');

  const slice = grillStepSlice();
  assert.match(slice, /(leave|remain|stay)[^.\n]{0,80}draft/i,
    'sdw-spec SKILL.md grill step leaves the spec in draft when a question stays open or validation fails');
  assert.match(slice, /settled[^.\n]{0,60}saved/i,
    'sdw-spec SKILL.md grill step keeps settled answers saved on the negative branches');
  assert.match(slice, /never[^.\n]{0,80}ready-to-implement/i,
    'sdw-spec SKILL.md grill step never moves a spec to ready-to-implement during grilling');
});

// AC12 happy sequence (named producer: sdw-spec status): a valid draft with
// a recorded settled round transitions to exactly awaiting-approval.
test('00225 AC12 sequence: valid draft with settled answers transitions to exactly awaiting-approval via sdw-spec status', (t) => {
  const ws = makeWorkspace(t, { status: 'draft' });
  recordSettledDecision(ws.specAbs, 'approval-marker');

  const validation = runValidateAuthoring(ws.specAbs);
  assert.equal(validation.code, 0, `authoring validation passes exactly before approval; got ${validation.code}:\n${validation.output}`);

  const transition = runSpecCli(['status', SLUG, 'awaiting-approval', '--root', ws.root]);
  assert.equal(transition.code, 0, `status transition exits exactly 0; got ${transition.code}:\n${transition.output}`);
  assert.equal(headerStatusOf(ws.specAbs), 'awaiting-approval',
    'header is exactly awaiting-approval after the frontier-empty transition (never ready-to-implement)');
  assert.ok(fs.readFileSync(ws.specAbs, 'utf8').includes('approval-marker'),
    'settled answer remains saved in the spec after approval');
});

// AC12 negative sequence: authoring validation fails, so the spec stays at
// exactly draft with settled answers saved, across repeated attempts.
test('00225 AC12 negative sequence: validation failure leaves the spec exactly draft with settled answers saved', (t) => {
  const ws = makeWorkspace(t, { status: 'draft', acs: ['Maybe something happens.'] });

  recordSettledDecision(ws.specAbs, 'kept-marker-one');
  const first = runValidateAuthoring(ws.specAbs);
  assert.equal(first.code, 1, `authoring validation fails exactly on the invalid spec; got ${first.code}:\n${first.output}`);
  assert.equal(headerStatusOf(ws.specAbs), 'draft',
    'validation failure leaves the header exactly draft (exact fallback, not a transition)');
  assert.ok(fs.readFileSync(ws.specAbs, 'utf8').includes('kept-marker-one'),
    'settled answer is saved in the spec despite the validation failure');

  recordSettledDecision(ws.specAbs, 'kept-marker-two');
  const second = runValidateAuthoring(ws.specAbs);
  assert.equal(second.code, 1, `repeated attempt still fails authoring validation exactly; got ${second.code}:\n${second.output}`);
  assert.equal(headerStatusOf(ws.specAbs), 'draft', 'header remains exactly draft after the repeated failure');
  const recorded = fs.readFileSync(ws.specAbs, 'utf8');
  assert.ok(recorded.includes('kept-marker-one') && recorded.includes('kept-marker-two'),
    'both settled answers remain saved after repeated validation failures');
});

// AC13: grilling a spec outside draft/awaiting-approval is refused with a
// clear error naming the exact status, and nothing is written.
for (const refusedStatus of ['ready-to-implement', 'implemented', 'abandoned']) {
  test(`00225 AC13: sdw-spec grill refuses a ${refusedStatus} spec and writes nothing`, (t) => {
    const ws = makeWorkspace(t, { status: refusedStatus });
    const before = snapshotTree(ws.root);
    const result = runSpecCli(['grill', SLUG, '--root', ws.root]);
    assert.equal(result.code, 1, `grill on ${refusedStatus} exits exactly 1; got ${result.code}:\n${result.output}`);
    assert.match(result.output, /Refused: grilling requires a draft or awaiting-approval spec/,
      `refusal states the draft/awaiting-approval requirement; got:\n${result.output}`);
    assert.ok(result.output.includes(refusedStatus),
      `refusal names the exact current status ${refusedStatus}; got:\n${result.output}`);
    assert.deepEqual(snapshotTree(ws.root), before, `${refusedStatus} refusal writes nothing`);
    assert.equal(headerStatusOf(ws.specAbs), refusedStatus,
      `header remains exactly ${refusedStatus} after the refusal`);
  });
}

// AC13 legacy record: a spec predating the status marker (no status line)
// is refused as missing status, byte-identical afterwards.
test('00225 AC13: sdw-spec grill refuses a legacy spec with missing status and writes nothing', (t) => {
  const ws = makeWorkspace(t, { status: 'draft', stripStatus: true });
  assert.equal(headerStatusOf(ws.specAbs), null, 'fixture carries no header status (legacy record)');
  const before = snapshotTree(ws.root);
  const result = runSpecCli(['grill', SLUG, '--root', ws.root]);
  assert.equal(result.code, 1, `grill on missing-status spec exits exactly 1; got ${result.code}:\n${result.output}`);
  assert.match(result.output, /Refused: grilling requires a draft or awaiting-approval spec/,
    `refusal states the draft/awaiting-approval requirement; got:\n${result.output}`);
  assert.match(result.output, /\(missing status\)/,
    `refusal names the exact fallback "(missing status)"; got:\n${result.output}`);
  assert.deepEqual(snapshotTree(ws.root), before, 'missing-status refusal writes nothing');
});

// AC13 sequence (failure after success, named producer sdw-spec status):
// brief on draft, transitions draft -> awaiting-approval -> ready-to-implement,
// then repeated grill attempts are refused and write nothing.
test('00225 AC13 sequence: grill after approval transitions is refused on repeated attempts with no writes', (t) => {
  const ws = makeWorkspace(t, { status: 'draft' });

  const brief = runSpecCli(['grill', SLUG, '--root', ws.root]);
  assert.equal(brief.code, 0, `grill on draft exits exactly 0 before approval; got:\n${brief.output}`);

  for (const next of ['awaiting-approval', 'ready-to-implement']) {
    const transition = runSpecCli(['status', SLUG, next, '--root', ws.root]);
    assert.equal(transition.code, 0, `status -> ${next} exits exactly 0; got:\n${transition.output}`);
  }
  assert.equal(headerStatusOf(ws.specAbs), 'ready-to-implement', 'spec reached exactly ready-to-implement');

  const before = snapshotTree(ws.root);
  for (const spelling of ['grill', 'refine']) {
    const refused = runSpecCli([spelling, SLUG, '--root', ws.root]);
    assert.equal(refused.code, 1, `${spelling} after approval exits exactly 1; got ${refused.code}:\n${refused.output}`);
    assert.ok(refused.output.includes('ready-to-implement'),
      `${spelling} refusal names the exact status ready-to-implement; got:\n${refused.output}`);
    assert.deepEqual(snapshotTree(ws.root), before, `${spelling} refusal after approval writes nothing`);
  }
  assert.equal(headerStatusOf(ws.specAbs), 'ready-to-implement',
    'header remains exactly ready-to-implement after repeated refusals');
});

// AC13: the JSON refusal names the exact status and writes nothing.
test('00225 AC13: sdw-spec grill --json refuses an implemented spec with a structured error and no writes', (t) => {
  const ws = makeWorkspace(t, { status: 'implemented' });
  const before = snapshotTree(ws.root);
  const result = runSpecCli(['grill', SLUG, '--json', '--root', ws.root]);
  assert.equal(result.code, 1, `grill --json on implemented exits exactly 1; got ${result.code}:\n${result.output}`);
  let parsed;
  assert.doesNotThrow(() => { parsed = JSON.parse(result.output.trim()); },
    `grill --json refusal is a JSON object; got:\n${result.output}`);
  assert.equal(parsed.status, 'error', 'JSON refusal status is exactly "error"');
  assert.match(String(parsed.error), /Refused: grilling requires a draft or awaiting-approval spec/,
    'JSON refusal states the draft/awaiting-approval requirement');
  assert.ok(String(parsed.error).includes('implemented'),
    'JSON refusal names the exact current status implemented');
  assert.deepEqual(snapshotTree(ws.root), before, 'grill --json refusal writes nothing');
});

// AC13 read-only input: a read-only implemented spec is refused without
// any write attempt changing its bytes.
test('00225 AC13: sdw-spec grill refuses a read-only implemented spec byte-identically', (t) => {
  const ws = makeWorkspace(t, { status: 'implemented' });
  const before = fs.readFileSync(ws.specAbs, 'utf8');
  fs.chmodSync(ws.specAbs, 0o444);
  const result = runSpecCli(['grill', SLUG, '--root', ws.root]);
  assert.equal(result.code, 1, `grill on read-only implemented exits exactly 1; got ${result.code}:\n${result.output}`);
  assert.ok(result.output.includes('implemented'),
    `refusal names the exact status implemented; got:\n${result.output}`);
  assert.equal(fs.readFileSync(ws.specAbs, 'utf8'), before, 'read-only spec bytes are unchanged after refusal');
  fs.chmodSync(ws.specAbs, 0o644);
});

// CR-003 regression: a quoted header status is read as the bare status, so a
// `status: "draft"` (or `'draft'`) spec is grillable and the brief stays
// read-only, consistent with parseSpecFrontmatter quote stripping.
for (const [label, quoted] of [['double-quoted', '"draft"'], ['single-quoted', "'draft'"]]) {
  test(`CR-003: sdw-spec grill accepts a ${label} draft header read-only`, (t) => {
    const ws = makeWorkspace(t, { status: quoted });
    assert.equal(headerStatusOf(ws.specAbs), quoted, `fixture carries the ${label} header exactly`);
    const before = snapshotTree(ws.root);
    const result = runSpecCli(['grill', SLUG, '--root', ws.root]);
    assert.equal(result.code, 0, `grill on ${label} draft must exit exactly 0; got ${result.code}:\n${result.output}`);
    assertBrief(result.output, 'draft');
    assert.deepEqual(snapshotTree(ws.root), before, `grill on ${label} draft writes nothing (session preparation is read-only)`);
    assert.equal(headerStatusOf(ws.specAbs), quoted, `header stays exactly ${quoted} after the brief`);
  });
}

// CR-003 regression (same-class sweep): mismatched surrounding quotes are not
// a matching pair, so the value is refused exactly as its raw status reads.
test('CR-003: sdw-spec grill refuses a mismatched-quoted status and writes nothing', (t) => {
  const ws = makeWorkspace(t, { status: '"draft\'' });
  const before = snapshotTree(ws.root);
  const result = runSpecCli(['grill', SLUG, '--root', ws.root]);
  assert.equal(result.code, 1, `grill on mismatched-quoted status exits exactly 1; got ${result.code}:\n${result.output}`);
  assert.match(result.output, /Refused: grilling requires a draft or awaiting-approval spec/,
    `refusal states the draft/awaiting-approval requirement; got:\n${result.output}`);
  assert.deepEqual(snapshotTree(ws.root), before, 'mismatched-quoted refusal writes nothing');
});

// CR-003 regression (same-class sibling): cmdStatus reads the current header
// through the same quote stripping, so a quoted draft transitions cleanly.
test('CR-003: sdw-spec status transitions from a quoted draft header', (t) => {
  const ws = makeWorkspace(t, { status: '"draft"' });
  const transition = runSpecCli(['status', SLUG, 'awaiting-approval', '--root', ws.root]);
  assert.equal(transition.code, 0, `status transition from quoted draft exits exactly 0; got ${transition.code}:\n${transition.output}`);
  assert.equal(headerStatusOf(ws.specAbs), 'awaiting-approval',
    'header is exactly awaiting-approval after transitioning from a quoted draft');
});
