'use strict';

// Spec 00225 AC8-AC9: sdw-spec grill/refine CLI surface (read-only brief,
// aliases) and the round-based grilling decision-tree walk.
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

function makeWorkspace(t, { status = 'draft' } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00225-grill-'));
  const specAbs = path.join(root, '.sdw', 'specs', `${SLUG}.md`);
  t.after(() => {
    try { fs.chmodSync(specAbs, 0o644); } catch (_) {}
    fs.rmSync(root, { recursive: true, force: true });
  });
  fs.mkdirSync(path.dirname(specAbs), { recursive: true });
  fs.writeFileSync(specAbs, canonicalSpec({
    id: '225', slug: SLUG, title: 'Grill Fixture', status
  }), 'utf8');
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
