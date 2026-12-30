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
  assert.equal(result.budgets.skillMdMaxLines, 150, 'Tier 1 line budget is 150 for non-sdw-rules skills');
  assert.equal(result.budgets.rulesSkillMdMaxLines, 80, 'sdw-rules keeps its 80-line cap');
  assert.equal(result.budgets.skillMdMaxBytes, 32768, 'Tier 1 byte ceiling is unchanged');
  assert.equal(result.budgets.skillMdMaxWords, 4000, 'Tier 1 word ceiling is unchanged');

  // AC2: the freed lines buy scannable wrapping, not added content or lost rubric items.
  for (const [name, maxBytes, maxWords] of [
    ['sdw-run', 27443, 3725],
    ['sdw-ship-pr', 16138, 2215]
  ]) {
    const rel = `skills/${name}/SKILL.md`;
    const content = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
    const lines = content.split(/\r?\n/);
    const longLines = lines
      .map((line, i) => ({ line: i + 1, words: (line.match(/\S+/g) || []).length }))
      .filter(entry => entry.words > 60);
    assert.deepEqual(longLines, [], `${rel} must have no line over 60 words`);
    assert.ok(Buffer.byteLength(content, 'utf8') <= maxBytes, `${rel} stays at or below its ${maxBytes}-byte pre-pass baseline`);
    assert.ok((content.match(/\S+/g) || []).length <= maxWords, `${rel} stays at or below its ${maxWords}-word pre-pass baseline`);
    for (const [label, re] of [
      ['ordered steps', /^\s*\d+[.)]\s+/m],
      ['Done when: gates', /Done when:/i],
      ['exact commands', /node\s+skills\/[\w./-]+\.cjs/],
      ['prohibitions', /\b(never|must not|do not|forbidden|prohibited)\b/i],
      ['negative scenarios', /\b(negative|failure|fail|stop|error|invalid|blocked)\b/i]
    ]) {
      assert.match(content, re, `${rel} preserves explicit-step rubric item: ${label}`);
    }
  }

  // INV1: shipped Tier 1 skills remain self-contained.
  for (const s of result.skills) {
    const content = fs.readFileSync(path.join(REPO_ROOT, 'skills', s.name, 'SKILL.md'), 'utf8');
    assert.doesNotMatch(content, /\.agents\/skills\//, `skills/${s.name}/SKILL.md has no .agents/skills/ dependency`);
    assert.doesNotMatch(content, /\b(AGENTS|README|GLOSSARY|FEATURES)\.md\b/i, `skills/${s.name}/SKILL.md has no root harness document token`);
  }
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
  // completeSkill emits 13 base lines; N extra lines yields 13 + N lines.
  const filler = (count, label) => Array.from({ length: count }, (_, i) => `Filler line ${i} for ${label} (${i * 7 + 13}).`);
  const auditFixture = (name, extraLines) => {
    const root = tmpRoot(t, 'sdw-566-budget-');
    completeSkill(root, name, extraLines);
    return sdwRules.cmdAuditSkills({ root });
  };
  const budgetViolations = result => result.violations.filter(v => v.rule === 'skill_md_budget_exceeded');

  const pass121 = auditFixture('normal-skill', filler(108, 'normal'));
  assert.equal(pass121.skills[0].skillMd.lines, 121);
  assert.deepEqual(budgetViolations(pass121), [], 'a 121-line non-sdw-rules skill passes the 150-line budget');

  const fail151 = auditFixture('bloated-skill', filler(138, 'bloated'));
  assert.equal(fail151.skills[0].skillMd.lines, 151);
  assert.ok(budgetViolations(fail151).some(v => /151 lines \(budget 150\)/.test(v.message)), 'a 151-line non-sdw-rules skill fails at budget 150');

  const failRules81 = auditFixture('sdw-rules', filler(68, 'rules'));
  assert.equal(failRules81.skills[0].skillMd.lines, 81);
  assert.ok(budgetViolations(failRules81).some(v => /81 lines \(budget 80\)/.test(v.message)), 'an 81-line sdw-rules skill fails at budget 80');

  const failBytes = auditFixture('byte-heavy-skill',
    Array.from({ length: 130 }, (_, i) => `ByteFiller${i} ${'x'.repeat(260)}`));
  assert.ok(failBytes.skills[0].skillMd.lines <= 150);
  assert.ok(failBytes.skills[0].skillMd.bytes > 32768);
  assert.ok(budgetViolations(failBytes).some(v => /bytes \(budget 32768\)/.test(v.message)), 'over 32,768 bytes fails with the unchanged byte budget');

  const failWords = auditFixture('word-heavy-skill',
    Array.from({ length: 120 }, (_, i) => `WordFiller${i} ${Array.from({ length: 35 }, (_, j) => `term${j}`).join(' ')}`));
  assert.ok(failWords.skills[0].skillMd.lines <= 150);
  assert.ok(failWords.skills[0].skillMd.words > 4000);
  assert.ok(budgetViolations(failWords).some(v => /words \(budget 4000\)/.test(v.message)), 'over 4,000 words fails with the unchanged word budget');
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

  // AC3/NS3: every active budget pin aligns on 150 lines (80 for sdw-rules);
  // immutable historical specifications under .sdw/specs/ are exempt.
  const readActive = rel => fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
  const rulesCode = readActive('skills/sdw-rules/scripts/sdw_rules.cjs');
  assert.match(rulesCode, /lineCount > maxLines/, 'cmdDoctor branches on maxLines');
  assert.doesNotMatch(rulesCode, /lineCount > 120\b/, 'cmdDoctor has no stale 120-line anchor');

  const verifyCode = readActive('scripts/verify_skills.cjs');
  assert.match(verifyCode, /: 80 : 150/, 'verifySkills keeps sdw-rules at 80 and others at 150');
  assert.match(verifyCode, /lines\.length > maxLines/, 'verifySkills enforces maxLines');
  assert.doesNotMatch(verifyCode, /lines\.length > 120\b/, 'verifySkills has no stale 120-line cap');

  for (const [rel, needle] of [
    ['skills/sdw-doctor/scripts/sdw_doctor.cjs', /SKILL_LINE_LIMIT\s*=\s*150/],
    ['skills/sdw-fixer/scripts/sdw_fixer.cjs', /lineCount > 150/],
    ['skills/sdw-memory/scripts/sdw_memory.cjs', /\.length > 150/]
  ]) {
    const code = readActive(rel);
    assert.match(code, needle, `${rel} enforces the 150-line cap`);
    assert.doesNotMatch(code, />\s*120\b/, `${rel} has no stale 120-line cap`);
  }

  const faults = JSON.parse(readActive('.sdw/faults.json'));
  const lineBudgetFault = faults.faults.find(f => f.id === 'disable-doctor-line-budget');
  assert.equal(lineBudgetFault.anchor, 'lineCount > maxLines', 'fault anchor matches cmdDoctor');
  assert.match(lineBudgetFault.requirement, /150 lines/, 'fault requirement names the 150-line budget');
  assert.doesNotMatch(lineBudgetFault.requirement, /120 lines/, 'fault requirement has no stale 120-line pin');

  for (const rel of [
    'skills/sdw-rules/SKILL.md',
    'skills/sdw-rules/references/skill_source_of_truth.md',
    'skills/sdw-rules/references/product_guarantees.md',
    'skills/sdw-doctor/SKILL.md',
    'skills/sdw-doctor/references/checks.md',
    'skills/sdw-router/references/consumer_agents_setup.md',
    'AGENTS.md',
    'README.md',
    'FEATURES.md',
    'docs/tutorial.html',
    'docs/index.html'
  ]) {
    const text = readActive(rel);
    assert.match(text, /\b150\b/, `${rel} documents the 150-line budget`);
    assert.doesNotMatch(text, /\b~?120\b[\s\S]{0,20}\blines\b|\blines\b[\s\S]{0,20}\b120\b/i,
      `${rel} has no stale active 120-line budget pin`);
  }

  // INV2: in-place assertion updates keep the top-level corpus at 87 / 1,938.
  const corpusOut = execFileSync(process.execPath,
    [path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'conformance_tests.cjs'), 'audit', '--check'],
    { cwd: REPO_ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const corpus = JSON.parse(corpusOut).summary;
  assert.equal(corpus.fileCount, 87);
  assert.equal(corpus.testCallCount, 1938);
});
