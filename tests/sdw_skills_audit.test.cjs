'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const sdwRules = require('../skills/sdw-rules/scripts/sdw_rules.cjs');
const REPO_ROOT = path.resolve(__dirname, '..');

const DUP_LINE = 'Always record the dispatch envelope model choice in evidence before starting any implementation work.';
const VERSION_LINE = '> Version: read `version` from `package.json` and render it as `v<version>`; never hardcode the version in this skill.';

function completeSkill(root, name, extraLines = []) {
  const dir = path.join(root, 'skills', name);
  fs.mkdirSync(path.join(dir, 'references'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'templates'), { recursive: true });
  const lines = [
    '---',
    `name: ${name}`,
    `description: Fixture skill ${name} for audit tests`,
    '---',
    `# ${name}`,
    '',
    '## Steps',
    '',
    '1. **Do the work**',
    '   Run: `node skills/fixture/scripts/fixture.cjs check`',
    '   - Done when: the fixture command exits 0.',
    '   Never silently skip a failure or an invalid input.',
    ...extraLines,
    ''
  ];
  fs.writeFileSync(path.join(dir, 'SKILL.md'), lines.join('\n'), 'utf8');
  fs.writeFileSync(path.join(dir, 'references', 'notes.md'), `# ${name} notes\nUnique reference prose for ${name} only.\n`, 'utf8');
  fs.writeFileSync(path.join(dir, 'scripts', 'fixture.cjs'), "'use strict';\n", 'utf8');
  return lines.findIndex(l => l === extraLines[0]) + 1;
}

function tmpRoot(t, label) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), label));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}

test('00399 AC1: live audit inventories every skill with budgets and a pass verdict', () => {
  const result = sdwRules.cmdAuditSkills({ root: REPO_ROOT });
  const dirs = fs.readdirSync(path.join(REPO_ROOT, 'skills'), { withFileTypes: true })
    .filter(e => e.isDirectory()).map(e => e.name).sort();
  assert.equal(result.passed, true, result.violations.map(v => v.message).join('; '));
  assert.deepEqual(result.skills.map(s => s.name), dirs);
  for (const s of result.skills) {
    assert.ok(s.skillMd.lines > 0 && s.skillMd.bytes > 0 && s.skillMd.words > 0, `${s.name} metrics`);
    assert.equal(s.verdict, 'pass', `${s.name} verdict`);
    assert.ok(s.groups.scripts.files >= 0 && s.totals.files > 0, `${s.name} inventory`);
  }
  assert.ok(result.budgets.skillMdMaxLines >= 120);
});

test('00399 AC2: live audit reports allowlisted duplicates with locations, canonical owner, and action', () => {
  const result = sdwRules.cmdAuditSkills({ root: REPO_ROOT });
  assert.ok(result.duplicates.length >= 2, 'expected the two known intentional-repeat groups');
  for (const d of result.duplicates) {
    assert.equal(d.requiredAction, 'keep-intentionally');
    assert.ok(d.canonicalOwnerCandidate.startsWith('skills/sdw-rules/'), d.canonicalOwnerCandidate);
    assert.ok(d.reason.length > 0);
    for (const loc of d.locations) assert.ok(fs.existsSync(path.join(REPO_ROOT, loc.file)), loc.file);
  }
  assert.equal(result.duplicates.filter(d => d.requiredAction === 'deduplicate').length, 0);
});

test('00399 AC2/AC6: unallowlisted cross-skill duplicate fails with locations and deduplicate action', (t) => {
  const root = tmpRoot(t, 'sdw-399-dup-');
  const lineA = completeSkill(root, 'alpha-skill', [DUP_LINE]);
  const lineB = completeSkill(root, 'beta-skill', [DUP_LINE]);
  const result = sdwRules.cmdAuditSkills({ root });
  assert.equal(result.passed, false);
  const dup = result.duplicates.find(d => d.requiredAction === 'deduplicate');
  assert.ok(dup, 'expected a deduplicate finding');
  assert.deepEqual(dup.locations.map(l => l.line), [lineA, lineB]);
  assert.match(dup.canonicalOwnerCandidate, /alpha-skill/);
  assert.ok(result.violations.some(v => v.rule === 'semantic_duplication'));
});

test('00399 AC2: allowlisted version-directive repeat is keep-intentionally, not a failure', (t) => {
  const root = tmpRoot(t, 'sdw-399-allow-');
  completeSkill(root, 'alpha-skill', [VERSION_LINE]);
  completeSkill(root, 'beta-skill', [VERSION_LINE]);
  const result = sdwRules.cmdAuditSkills({ root });
  assert.equal(result.passed, true, result.violations.map(v => v.message).join('; '));
  const dup = result.duplicates.find(d => d.allowlistId === 'tier1-version-directive');
  assert.ok(dup && dup.requiredAction === 'keep-intentionally');
});

test('00399 AC4/AC6: skill missing explicit steps fails the rubric instead of passing silently', (t) => {
  const root = tmpRoot(t, 'sdw-399-rubric-');
  const dir = path.join(root, 'skills', 'thin-skill');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'SKILL.md'), '---\nname: thin-skill\ndescription: Thin fixture\n---\n# thin-skill\nDo things somehow.\n', 'utf8');
  const result = sdwRules.cmdAuditSkills({ root });
  assert.equal(result.passed, false);
  const v = result.violations.find(x => x.rule === 'explicit_step_missing');
  assert.ok(v, 'expected explicit_step_missing violation');
  for (const item of ['orderedSteps', 'doneWhen', 'exactCommands', 'prohibitions']) assert.match(v.message, new RegExp(item));
});

test('00399 AC5: SKILL.md over the line budget fails', (t) => {
  const root = tmpRoot(t, 'sdw-399-budget-');
  completeSkill(root, 'bloated-skill', Array.from({ length: 140 }, (_, i) => `Filler line ${i} for the bloated fixture skill.`));
  const result = sdwRules.cmdAuditSkills({ root });
  assert.equal(result.passed, false);
  assert.ok(result.violations.some(v => v.rule === 'skill_md_budget_exceeded'));
});

test('00399 AC1: clean fixture has zero findings and deterministic ordering', (t) => {
  const root = tmpRoot(t, 'sdw-399-clean-');
  completeSkill(root, 'alpha-skill');
  completeSkill(root, 'beta-skill');
  const first = sdwRules.cmdAuditSkills({ root });
  const second = sdwRules.cmdAuditSkills({ root });
  assert.equal(first.passed, true);
  assert.deepEqual(first.duplicates, []);
  assert.deepEqual(first, second);
});

test('00399 AC7/AC8: CLI audit-skills exits 0 on the live repo and 1 on a violating fixture', (t) => {
  const script = path.join(REPO_ROOT, 'skills', 'sdw-rules', 'scripts', 'sdw_rules.cjs');
  const out = execFileSync(process.execPath, [script, 'audit-skills', '--json', '--root', REPO_ROOT], { encoding: 'utf8' });
  assert.equal(JSON.parse(out).passed, true);

  const root = tmpRoot(t, 'sdw-399-cli-');
  completeSkill(root, 'alpha-skill', [DUP_LINE]);
  completeSkill(root, 'beta-skill', [DUP_LINE]);
  let status = 0;
  try {
    execFileSync(process.execPath, [script, 'audit-skills', '--root', root], { encoding: 'utf8' });
  } catch (e) { status = e.status; }
  assert.equal(status, 1);
});

test('00399 AC3/AC8: source-of-truth map documents canonical owners, budgets, rubric, and allowlist reasons', () => {
  const map = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-rules', 'references', 'skill_source_of_truth.md'), 'utf8');
  for (const needle of ['Canonical owner', 'keep-intentionally', 'deduplicate', 'Explicit-step rubric', 'audit-skills', 'sdw-verify']) {
    assert.ok(map.includes(needle), `source-of-truth map must mention ${needle}`);
  }
  const readme = fs.readFileSync(path.join(REPO_ROOT, 'README.md'), 'utf8');
  assert.ok(readme.includes('audit-skills'), 'README must document the audit command');
});
