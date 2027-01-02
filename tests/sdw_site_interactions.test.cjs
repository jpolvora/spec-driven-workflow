'use strict';

// Spec 00092 AC9-AC15: site interactions, fail-closed generation, version
// stamping, install commands, homepage, and determinism.
// AC14 is manual post-deploy only (orchestrator sets the repository
// homepage after the first live Pages deploy); it is declared below as a
// skipped test, never faked as a CI assertion. All other tests are
// offline, deterministic, stdlib-only, and never mutate the real
// skills/, docs/, or package.json: generator runs use tmp fixture roots
// copied from the real skills tree (same pattern as sdw_site.test.cjs).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync, execFileSync } = require('node:child_process');
const sdwRulesModule = require('../skills/sdw-rules/scripts/sdw_rules.cjs');
const verifySkillsModule = require('../scripts/verify_skills.cjs');

const repoRoot = path.resolve(__dirname, '..');
const indexPath = path.join(repoRoot, 'docs', 'index.html');
const jsPath = path.join(repoRoot, 'docs', 'assets', 'js', 'site.js');
const workflowPath = path.join(repoRoot, '.github', 'workflows', 'deploy-site.yml');
const generatorPath = path.join(repoRoot, 'scripts', 'build-site.cjs');
const skillsDir = path.join(repoRoot, 'skills');
const readmePath = path.join(repoRoot, 'README.md');
const packageJsonPath = path.join(repoRoot, 'package.json');

const SKILL_GROUPS = {
  Foundation: ['sdw-router', 'sdw-rules'],
  'Spec and config': ['sdw-spec', 'sdw-config', 'sdw-doctor', 'sdw-project'],
  Orchestration: ['sdw-run', 'sdw-batch', 'sdw-retro', 'sdw-monitor', 'sdw-watch-verify', 'sdw-yolo', 'sdw-cleanup'],
  Quality: ['sdw-code-review', 'sdw-fixer', 'sdw-security-checks', 'sdw-verify'],
  Delivery: ['sdw-ship-pr', 'sdw-changelog'],
  Knowledge: ['sdw-memory']
};
const GROUP_BY_SKILL = {};
for (const [group, skills] of Object.entries(SKILL_GROUPS)) {
  for (const skill of skills) GROUP_BY_SKILL[skill] = group;
}

function readRequired(file, label) {
  assert.ok(fs.existsSync(file), `${label} must exist at ${path.relative(repoRoot, file)}`);
  return fs.readFileSync(file, 'utf8');
}

function escapeRegExp(value) {
  return value.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
}

function skillsOnDisk() {
  assert.ok(fs.existsSync(skillsDir), 'skills/ must exist');
  return fs.readdirSync(skillsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(skillsDir, entry.name, 'SKILL.md')))
    .map((entry) => entry.name)
    .sort();
}

function frontmatterValue(text, key) {
  const block = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  assert.ok(block, 'SKILL.md must start with YAML frontmatter');
  const line = block[1].match(new RegExp(`^${key}:\\s*(.+)$`, 'm'));
  return line ? line[1].trim().replace(/^["']|["']$/g, '') : null;
}

function parseSkillsData(html, label) {
  const match = html.match(/<script[^>]*type=["']application\/json["'][^>]*\bid=["']skills-data["'][^>]*>([\s\S]*?)<\/script>/i)
    || html.match(/<script[^>]*\bid=["']skills-data["'][^>]*>([\s\S]*?)<\/script>/i);
  assert.ok(match, `${label} must contain the embedded <script type="application/json" id="skills-data"> island (AC9)`);
  let data;
  try {
    data = JSON.parse(match[1].trim());
  } catch (err) {
    assert.fail(`${label}: skills-data island must be valid JSON (${err.message})`);
  }
  assert.ok(data && typeof data === 'object' && !Array.isArray(data), `${label}: skills-data island must be a JSON object keyed by skill name`);
  return data;
}

function decodeHtml(text) {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

// Tmp fixture root: copy of the real skills tree plus a minimal
// docs/index.html carrying the generator's paired markers and a
// fixture package.json. `mutate(fixtureRoot)` may break the copy;
// the real tree is never touched.
function makeFixtureRoot(t, { mutate = null, version = '9.9.9-fixture' } = {}) {
  const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-site-interactions-'));
  t.after(() => fs.rmSync(fixtureRoot, { recursive: true, force: true }));
  for (const dirName of skillsOnDisk()) {
    const targetDir = path.join(fixtureRoot, 'skills', dirName);
    fs.mkdirSync(targetDir, { recursive: true });
    fs.copyFileSync(
      path.join(skillsDir, dirName, 'SKILL.md'),
      path.join(targetDir, 'SKILL.md')
    );
  }
  if (mutate) mutate(fixtureRoot);
  fs.mkdirSync(path.join(fixtureRoot, 'docs'), { recursive: true });
  fs.writeFileSync(
    path.join(fixtureRoot, 'docs', 'index.html'),
    [
      '<!doctype html><html lang="en"><head><title>fixture</title></head><body><main>',
      '<!-- BEGIN GENERATED: skills catalog -->',
      '<!-- END GENERATED: skills catalog -->',
      '</main>',
      '<!-- BEGIN GENERATED: skills data -->',
      '<!-- END GENERATED: skills data -->',
      '<footer><p>Version <span id="site-version"></span></p></footer>',
      '</body></html>',
      ''
    ].join('\n'),
    'utf8'
  );
  const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  fs.writeFileSync(
    path.join(fixtureRoot, 'package.json'),
    JSON.stringify({ name: pkg.name, version }, null, 2),
    'utf8'
  );
  return fixtureRoot;
}

function runGenerator(root) {
  return spawnSync(process.execPath, [generatorPath, '--root', root], {
    cwd: root,
    encoding: 'utf8',
    env: process.env
  });
}

// 00566 AC4/NS3: single-skill fixture validated by all three enforcement
// surfaces (sdw-rules doctor, sdw-rules audit-skills, verifySkills) so a cap
// updated in only one script fails the integration boundary check.
function makeAc4Fixture(t, name, targetLines, options = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-site-ac4-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const dir = path.join(root, 'skills', name);
  fs.mkdirSync(path.join(dir, 'references'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'evals'), { recursive: true });
  const base = [
    '---',
    `name: ${name}`,
    `description: Boundary fixture ${name} for the 150-line Tier 1 budget`,
    'invocation_names:',
    `  - ${name}`,
    '---',
    `# ${name}`,
    '',
    `> When this skill is loaded, output "${name} loaded."`,
    '> Version: read `version` from `package.json` and render it as `v<version>`; never hardcode the version in this skill.',
    '',
    ...(name === 'sdw-rules' ? [] : ['Follow sdw-rules for shared product guarantees.', '']),
    '## Steps',
    '',
    '1. **Run the check**',
    '   Run: `node skills/fixture/scripts/fixture.cjs check`',
    '   - Done when: the fixture command exits 0.',
    '   Never silently skip a failure or an invalid input.'
  ];
  const lines = [...base];
  while (lines.length + 1 < targetLines) {
    const index = lines.length - base.length;
    lines.push(options.filler
      ? options.filler(index)
      : `Boundary filler ${index} for ${name} keeps this fixture unique (${index * 7 + 13}).`);
  }
  lines.push('');
  fs.writeFileSync(path.join(dir, 'SKILL.md'), lines.join('\n'), 'utf8');
  fs.writeFileSync(path.join(dir, 'references', 'notes.md'), `# ${name} notes\nUnique fixture reference prose.\n`, 'utf8');
  fs.writeFileSync(path.join(dir, 'scripts', 'fixture.cjs'), "'use strict';\n", 'utf8');
  fs.writeFileSync(
    path.join(dir, 'evals', 'evals.json'),
    `${JSON.stringify({
      skill_name: name,
      evals: [
        {
          id: 1,
          prompt: `Run ${name} through its primary flow.`,
          expected_output: 'The primary flow completes and reports its gate.',
          assertions: ['Loads the skill', 'Runs the gate', 'Reports the outcome']
        },
        {
          id: 2,
          prompt: `Ask ${name} to hold the request and report the deferral.`,
          expected_output: 'The request is held and the deferral is reported.',
          assertions: ['Holds the request', 'Reports the deferral', 'Leaves the request unprocessed']
        }
      ]
    }, null, 2)}\n`,
    'utf8'
  );
  return { root, lineCount: lines.length };
}

function ac4Verdicts(root) {
  const verify = verifySkillsModule.verifySkills({ root });
  return {
    doctor: sdwRulesModule.cmdDoctor({ root }),
    audit: sdwRulesModule.cmdAuditSkills({ root }),
    verify,
    verifyErrors: (verify.errors || []).map(e => `${e.skill}: ${e.message}`).join('\n')
  };
}

test('00448 consolidated sdw_site_interactions group 6 (8 cases)', async (parent) => {
await parent.test('AC9: index.html dialog markup is an accessible modal with Copy Raw and View-on-GitHub', () => {
  const html = readRequired(indexPath, 'docs/index.html (AC9 dialog)');
  const dialogTag = html.match(/<dialog\b[^>]*>/i);
  assert.ok(dialogTag, 'index.html must render a <dialog> for the skill modal');
  assert.match(dialogTag[0], /\brole=["']dialog["']/, 'skill dialog must carry role="dialog"');
  assert.match(dialogTag[0], /\baria-modal=["']true["']/, 'skill dialog must carry aria-modal="true"');
  assert.match(dialogTag[0], /\baria-labelledby=["'][^"']*skill-modal-title[^"']*["']/, 'skill dialog must be labelled by the skill-name title element');
  assert.match(html, /id=["']skill-modal-title["']/, 'dialog must have a skill-name title element (skill-modal-title)');
  assert.match(html, /id=["']skill-modal-body["']/, 'dialog must have a body pane (skill-modal-body) for the full skill text');
  assert.match(html, /id=["']skill-modal-close["']/, 'dialog must have a close button (skill-modal-close)');
  const copyButton = html.match(/<button[^>]*\bid=["']skill-modal-copy["'][^>]*>([\s\S]*?)<\/button>/i);
  assert.ok(copyButton, 'dialog must have a Copy Raw button (skill-modal-copy)');
  assert.match(copyButton[1], /Copy Raw/, 'dialog copy button must be labelled "Copy Raw"');
  const githubLink = html.match(/<a[^>]*\bid=["']skill-modal-github["'][^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i)
    || html.match(/<a[^>]*href=["']([^"']+)["'][^>]*\bid=["']skill-modal-github["'][^>]*>([\s\S]*?)<\/a>/i);
  assert.ok(githubLink, 'dialog must have a View-on-GitHub link (skill-modal-github)');
  assert.match(githubLink[1], /github\.com\/jpolvora\/spec-driven-workflow/, 'View-on-GitHub link must point at the spec-driven-workflow repository');
  assert.match(githubLink[2], /View on GitHub/, 'dialog link must be labelled "View on GitHub"');
  assert.match(html, /class=["'][^"']*\bview-skill-btn\b/, 'generated cards must carry a View-skill action (view-skill-btn) that opens the dialog');
});

await parent.test('AC9: site.js opens the modal from a card, reads the embedded island, closes on Escape/backdrop, and Copy Raw copies embedded text', () => {
  const js = readRequired(jsPath, 'docs/assets/js/site.js (AC9 modal wiring)');
  // Open from card: a click on a card's View-skill button opens the dialog.
  assert.match(js, /querySelectorAll\(\s*['"]\.view-skill-btn['"]\s*\)/, 'site.js must select the card View-skill buttons (.view-skill-btn)');
  assert.match(js, /getAttribute\(\s*['"]data-skill['"]\s*\)/, 'site.js must read the skill name from the card button data-skill attribute');
  assert.match(js, /showModal|setAttribute\(\s*['"]open['"]/, 'site.js must open the dialog (showModal or the open attribute)');
  // Reads the embedded island at build time; no runtime fetch of skill text.
  assert.match(js, /getElementById\(\s*['"]skills-data['"]\s*\)/, 'site.js must read the embedded skills-data island by id');
  assert.match(js, /JSON\.parse\([^)]*textContent/, 'site.js must JSON.parse the island textContent');
  assert.match(js, /skillsData\[/, 'site.js must look the skill text up in the parsed island by name');
  assert.match(js, /\.textContent\s*=\s*[^;]*skillsData\[/, 'site.js must render the embedded text via textContent (no markup injection)');
  assert.doesNotMatch(js, /raw\.githubusercontent\.com/, 'site.js must not fetch skill text from raw.githubusercontent.com at runtime');
  assert.doesNotMatch(js, /\bfetch\s*\(/, 'site.js must not fetch skill text at runtime; the full text is embedded at build time');
  // View-on-GitHub link is pointed at the skill file.
  assert.match(js, /skill-modal-github/, 'site.js must wire the View-on-GitHub link element');
  assert.match(js, /github\.com\/jpolvora\/spec-driven-workflow\/blob\/[^'"]*skills\//, 'site.js must point View-on-GitHub at the skill SKILL.md on GitHub');
  // Copy Raw copies the embedded text verbatim.
  assert.match(js, /skill-modal-copy/, 'site.js must wire the Copy Raw button (skill-modal-copy)');
  assert.match(js, /copyText\(\s*skillsData\[|writeText\(\s*skillsData\[/, 'Copy Raw must copy the embedded island text verbatim');
  // Close on Escape and on backdrop click, plus the close button.
  assert.match(js, /Escape/, 'site.js must handle the Escape key to close the dialog');
  assert.match(js, /\.target\s*===\s*modal\b|target\s*===\s*[^)]*[Mm]odal/, 'site.js must close on backdrop click (click whose target is the dialog itself)');
  assert.match(js, /skill-modal-close/, 'site.js must wire the dialog close button');
});

await parent.test('AC9: committed skills-data island holds all 20 skills verbatim, including sdw-run frontmatter and body', (t) => {
  const html = readRequired(indexPath, 'docs/index.html (AC9 island)');
  const island = parseSkillsData(html, 'docs/index.html');
  const onDisk = skillsOnDisk();
  assert.equal(onDisk.length, 20, `repo must ship 20 skills, found ${onDisk.length}: ${onDisk.join(', ')}`);
  assert.equal(Object.keys(island).length, 20, `skills-data island must hold exactly 20 skills, found ${Object.keys(island).length}: ${Object.keys(island).sort().join(', ')}`);
  for (const dirName of onDisk) {
    assert.ok(Object.hasOwn(island, dirName), `skills-data island must embed the full text of ${dirName} keyed by name`);
    assert.equal(typeof island[dirName], 'string', `island entry for ${dirName} must be the full SKILL.md text`);
    assert.ok(island[dirName].length > 0, `island entry for ${dirName} must not be empty`);
  }
  const sdwRun = island['sdw-run'];
  assert.ok(sdwRun, 'skills-data island must include sdw-run');
  assert.match(sdwRun, /^---\r?\nname:\s*sdw-run\b/m, 'embedded sdw-run text must contain its frontmatter name field');
  assert.match(sdwRun, /^#\s+sdw-run\s*$/m, 'embedded sdw-run text must contain its body heading marker (# sdw-run)');
  assert.equal(
    sdwRun,
    fs.readFileSync(path.join(skillsDir, 'sdw-run', 'SKILL.md'), 'utf8'),
    'embedded sdw-run text must be the verbatim skills/sdw-run/SKILL.md embedded at build time'
  );
  // 00566 AC2/AC3/NS4: regeneration after wrapping keeps the island verbatim
  // and free of >60-word mega-lines for both rewrapped Tier 1 skills.
  assert.equal(
    island['sdw-ship-pr'],
    fs.readFileSync(path.join(skillsDir, 'sdw-ship-pr', 'SKILL.md'), 'utf8'),
    'embedded sdw-ship-pr text must be the verbatim skills/sdw-ship-pr/SKILL.md embedded at build time'
  );
  for (const name of ['sdw-run', 'sdw-ship-pr']) {
    const over60 = island[name].split(/\r?\n/)
      .map((line, i) => ({ line: i + 1, words: (line.match(/\S+/g) || []).length }))
      .filter(entry => entry.words > 60);
    assert.deepEqual(over60, [], `island ${name} text must have no line over 60 words`);
  }

  // 00566 AC4/NS1/NS3/NS5/INV2: all three enforcement surfaces must agree on
  // 121 pass / 151 fail / sdw-rules 81 fail, keep 32,768 bytes and 4,000 words
  // unchanged, and pin the 87-file / 1,938-call top-level corpus ceiling.
  const ac4 = (name, targetLines, options = {}) => {
    const fixture = makeAc4Fixture(t, name, targetLines, options);
    return { ...ac4Verdicts(fixture.root), lineCount: fixture.lineCount };
  };
  const pass121 = ac4('normal-skill', 121);
  assert.equal(pass121.lineCount, 121);
  assert.equal(pass121.doctor.passed, true, `doctor must pass a 121-line non-sdw-rules skill: ${pass121.doctor.summary}`);
  assert.equal(pass121.audit.passed, true, `audit-skills must pass a 121-line non-sdw-rules skill: ${pass121.audit.violations.map(v => v.message).join('; ')}`);
  assert.equal(pass121.verify.ok, true, `verifySkills must pass a 121-line non-sdw-rules skill: ${pass121.verifyErrors}`);

  const fail151 = ac4('bloated-skill', 151);
  assert.equal(fail151.lineCount, 151);
  assert.equal(fail151.doctor.passed, false, 'doctor must fail a 151-line non-sdw-rules skill');
  assert.ok(fail151.doctor.violations.some(v => v.rule === 'line_budget_exceeded' && /150 lines \(151 lines\)/.test(v.message)), 'doctor must name the 150-line budget');
  assert.equal(fail151.audit.passed, false, 'audit-skills must fail a 151-line non-sdw-rules skill');
  assert.ok(fail151.audit.violations.some(v => v.rule === 'skill_md_budget_exceeded' && /151 lines \(budget 150\)/.test(v.message)), 'audit-skills must name the 150-line budget');
  assert.equal(fail151.verify.ok, false, 'verifySkills must fail a 151-line non-sdw-rules skill');
  assert.match(fail151.verifyErrors, /exceeds 150 lines \(151 lines\)/, 'verifySkills must name the 150-line budget');

  const failRules81 = ac4('sdw-rules', 81);
  assert.equal(failRules81.lineCount, 81);
  assert.equal(failRules81.doctor.passed, false, 'doctor must fail an 81-line sdw-rules skill');
  assert.ok(failRules81.doctor.violations.some(v => v.rule === 'line_budget_exceeded' && /80 lines \(81 lines\)/.test(v.message)), 'doctor must keep the 80-line sdw-rules cap');
  assert.equal(failRules81.audit.passed, false, 'audit-skills must fail an 81-line sdw-rules skill');
  assert.ok(failRules81.audit.violations.some(v => v.rule === 'skill_md_budget_exceeded' && /81 lines \(budget 80\)/.test(v.message)), 'audit-skills must keep the 80-line sdw-rules cap');
  assert.equal(failRules81.verify.ok, false, 'verifySkills must fail an 81-line sdw-rules skill');
  assert.match(failRules81.verifyErrors, /exceeds 80 lines \(81 lines\)/, 'verifySkills must keep the 80-line sdw-rules cap');

  const failBytes = ac4('byte-heavy-skill', 140, { filler: i => `ByteFiller${i} ${'x'.repeat(300)}` });
  assert.equal(failBytes.audit.passed, false, 'audit-skills must fail a skill over 32,768 bytes');
  assert.ok(failBytes.audit.violations.some(v => v.rule === 'skill_md_budget_exceeded' && /bytes \(budget 32768\)/.test(v.message)), 'byte ceiling stays 32,768');

  const failWords = ac4('word-heavy-skill', 140, {
    filler: i => `WordFiller${i} ${Array.from({ length: 40 }, (_, j) => `term${j}`).join(' ')}`
  });
  assert.equal(failWords.audit.passed, false, 'audit-skills must fail a skill over 4,000 words');
  assert.ok(failWords.audit.violations.some(v => v.rule === 'skill_md_budget_exceeded' && /words \(budget 4000\)/.test(v.message)), 'word ceiling stays 4,000');

  const corpus = JSON.parse(execFileSync(process.execPath,
    [path.join(repoRoot, 'skills', 'sdw-run', 'scripts', 'conformance_tests.cjs'), 'audit', '--check'],
    { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })).summary;
  assert.equal(corpus.fileCount, 87, 'top-level test corpus stays at 87 files');
  assert.equal(corpus.testCallCount, 1938, 'top-level test corpus stays at 1,938 test() calls');
});

await parent.test('AC9: generator run on a tmp fixture embeds fixture skill texts in the island', (t) => {
  const token = 'fixture-island-token-00092';
  const fixtureRoot = makeFixtureRoot(t, {
    mutate(root) {
      const skillPath = path.join(root, 'skills', 'sdw-run', 'SKILL.md');
      const original = fs.readFileSync(skillPath, 'utf8');
      const marked = `${original}\n${token}\n`;
      assert.ok(marked !== original, 'fixture must mark the sdw-run body with a unique token');
      fs.writeFileSync(skillPath, marked, 'utf8');
    }
  });
  const proc = runGenerator(fixtureRoot);
  assert.equal(proc.status, 0, `generator must exit 0 on a valid fixture tree, got ${proc.status}: ${proc.stdout}${proc.stderr}`);
  const generated = fs.readFileSync(path.join(fixtureRoot, 'docs', 'index.html'), 'utf8');
  const island = parseSkillsData(generated, 'fixture docs/index.html');
  assert.equal(Object.keys(island).length, 20, `fixture island must hold all 20 fixture skills, found ${Object.keys(island).length}`);
  assert.match(island['sdw-run'], /^---\r?\nname:\s*sdw-run\b/m, 'fixture island sdw-run text must contain its frontmatter name');
  assert.ok(island['sdw-run'].includes(token), 'fixture island must embed the fixture sdw-run body token, proving build-time embedding');
});

await parent.test('AC10: site.js filters cards client-side from the search input and group pills without a reload', () => {
  const html = readRequired(indexPath, 'docs/index.html (AC10 controls)');
  const js = readRequired(jsPath, 'docs/assets/js/site.js (AC10 filtering)');
  assert.match(html, /<input[^>]*\bid=["']skill-search["']/, 'catalog must render a search input (skill-search)');
  assert.match(html, /id=["']filter-pills["']/, 'catalog must render the group filter pill container (filter-pills)');
  for (const group of Object.keys(SKILL_GROUPS)) {
    assert.ok(
      html.includes(`data-filter="${group}"`),
      `filter pills must offer the ${group} group filter`
    );
  }
  assert.match(html, /data-filter=["']all["']/, 'filter pills must offer an all-groups filter');
  // Search input listener.
  assert.match(js, /getElementById\(\s*['"]skill-search['"]\s*\)|querySelector\(\s*['"]#skill-search['"]\s*\)/, 'site.js must bind the catalog search input');
  assert.match(js, /searchInput\.addEventListener\(\s*['"]input['"]|addEventListener\(\s*['"]input['"]\s*,\s*applyCatalogFilter/, 'site.js must filter on search input events without a form submit or reload');
  // Group pill listener.
  assert.match(js, /filter-pill/, 'site.js must select the group filter pills (.filter-pill)');
  assert.match(js, /addEventListener\(\s*['"]click['"]/, 'site.js must handle pill clicks');
  assert.match(js, /data-filter/, 'site.js must read the selected group from the pill data-filter attribute');
  // Filtering covers group (data-group), and name/description via card text.
  assert.match(js, /getAttribute\(\s*['"]data-group['"]\s*\)/, 'group filtering must compare the card data-group attribute');
  assert.match(js, /textContent\.toLowerCase\(\)/, 'search filtering must match the lower-cased card text (name and description are card text)');
  assert.match(js, /toLowerCase\(\)/, 'search query must be lower-cased for case-insensitive matching');
  assert.match(js, /indexOf\(query\)|includes\(\s*query\s*\)/, 'search filtering must test whether the card text contains the query');
  assert.match(js, /toggleAttribute\(\s*['"]hidden['"]|classList\.(add|toggle)\(\s*['"]hidden/, 'filtering must hide non-matching cards in place (hidden toggle), without reloading');
  assert.doesNotMatch(js, /location\.reload|\.submit\(\)/, 'catalog filtering must not reload the page');
});

await parent.test('AC10: every generated card carries data-name/data-group attributes and its description text', () => {
  const html = readRequired(indexPath, 'docs/index.html (AC10 cards)');
  const cards = [...html.matchAll(/<article\s+class="skill-card"([^>]*)>([\s\S]*?)<\/article>/g)];
  assert.equal(cards.length, 20, `generated catalog must render exactly 20 skill cards, found ${cards.length}`);
  const seen = new Set();
  for (const [, attrs, inner] of cards) {
    const name = attrs.match(/\bdata-name=["']([^"']+)["']/);
    const group = attrs.match(/\bdata-group=["']([^"']+)["']/);
    assert.ok(name, `every skill card must carry a data-name attribute for filtering, found attrs: ${attrs.trim()}`);
    assert.ok(group, `every skill card must carry a data-group attribute for filtering, found attrs: ${attrs.trim()} (data-desc is optional; description search uses card text)`);
    assert.ok(!seen.has(name[1]), `duplicate card for ${name[1]}`);
    seen.add(name[1]);
    assert.equal(GROUP_BY_SKILL[name[1]], group[1], `card for ${name[1]} must carry its spec group ${GROUP_BY_SKILL[name[1]]} in data-group, found ${group[1]}`);
    assert.match(inner, new RegExp(`data-skill=["']${escapeRegExp(name[1])}["']`), `card for ${name[1]} must carry its View-skill button (data-skill)`);
    const skillText = fs.readFileSync(path.join(skillsDir, name[1], 'SKILL.md'), 'utf8');
    const description = frontmatterValue(skillText, 'description');
    assert.ok(description, `${name[1]}/SKILL.md frontmatter must declare description`);
    const cardText = decodeHtml(inner.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
    assert.ok(
      cardText.includes(description.replace(/\s+/g, ' ')),
      `card for ${name[1]} must show its description text so description search can match it`
    );
  }
  assert.deepEqual([...seen].sort(), skillsOnDisk(), 'cards must cover exactly the 20 skills on disk');
});

await parent.test('00456 NS4: committed site embeds sdw-watch-verify verbatim and carries no stale 18-skill count', () => {
  const html = readRequired(indexPath, 'docs/index.html (00456 NS4)');
  assert.doesNotMatch(html, /\b18\s+skills\b/i, 'docs/index.html must not contain a stale 18-skill count');
  const island = parseSkillsData(html, 'docs/index.html (00456 NS4)');
  assert.equal(
    island['sdw-watch-verify'],
    fs.readFileSync(path.join(skillsDir, 'sdw-watch-verify', 'SKILL.md'), 'utf8'),
    'committed skills-data island must embed skills/sdw-watch-verify/SKILL.md verbatim'
  );
  assert.match(
    html,
    /<article\s+class="skill-card"[^>]*data-name="sdw-watch-verify"[^>]*data-group="Orchestration"/,
    'committed catalog must render sdw-watch-verify under Orchestration'
  );
});

await parent.test('AC11: a skill missing its description frontmatter field fails the build naming the skill', (t) => {
  const fixtureRoot = makeFixtureRoot(t, {
    mutate(root) {
      const skillPath = path.join(root, 'skills', 'sdw-run', 'SKILL.md');
      const original = fs.readFileSync(skillPath, 'utf8');
      const broken = original.replace(/^description:.*$/m, '');
      assert.ok(broken !== original, 'fixture must remove the sdw-run description line');
      fs.writeFileSync(skillPath, broken, 'utf8');
    }
  });
  const proc = runGenerator(fixtureRoot);
  assert.notEqual(proc.status, 0, `generator must exit non-zero when a skill lacks description, got 0: ${proc.stdout}${proc.stderr}`);
  const output = `${proc.stdout}\n${proc.stderr}`;
  assert.ok(output.includes('sdw-run'), `failure output must name the offending skill (sdw-run), got: ${output}`);
  assert.match(output, /description/, 'failure output must name the missing description field');
});

await parent.test('AC11: a skill folder missing SKILL.md fails the build naming the skill', (t) => {
  const fixtureRoot = makeFixtureRoot(t, {
    mutate(root) {
      fs.rmSync(path.join(root, 'skills', 'sdw-run', 'SKILL.md'));
      assert.ok(
        fs.existsSync(path.join(root, 'skills', 'sdw-run')),
        'fixture must keep the sdw-run folder so the missing file is the defect'
      );
    }
  });
  const proc = runGenerator(fixtureRoot);
  assert.notEqual(proc.status, 0, `generator must exit non-zero when a skill folder lacks SKILL.md, got 0: ${proc.stdout}${proc.stderr}`);
  const output = `${proc.stdout}\n${proc.stderr}`;
  assert.ok(output.includes('sdw-run'), `failure output must name the offending skill (sdw-run), got: ${output}`);
  assert.match(output, /SKILL\.md/, 'failure output must name the missing SKILL.md');
});
});

test('00448 consolidated sdw_site_interactions group 5 (8 cases)', async (parent) => {
await parent.test('AC11: a skill with no group assignment fails the build naming the skill', (t) => {
  const fixtureRoot = makeFixtureRoot(t, {
    mutate(root) {
      const dir = path.join(root, 'skills', 'sdw-ungrouped-fixture');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(
        path.join(dir, 'SKILL.md'),
        [
          '---',
          'name: sdw-ungrouped-fixture',
          'description: Fixture skill with no catalog group assignment.',
          'invocation_names:',
          '  - sdw-ungrouped-fixture',
          '---',
          '# sdw-ungrouped-fixture',
          '',
          'Fixture body.',
          ''
        ].join('\n'),
        'utf8'
      );
    }
  });
  const proc = runGenerator(fixtureRoot);
  assert.notEqual(proc.status, 0, `generator must exit non-zero for an ungrouped skill, got 0: ${proc.stdout}${proc.stderr}`);
  const output = `${proc.stdout}\n${proc.stderr}`;
  assert.ok(output.includes('sdw-ungrouped-fixture'), `failure output must name the ungrouped skill, got: ${output}`);
  assert.match(output, /group/i, 'failure output must name the missing group assignment');
});

await parent.test('AC11: the deploy workflow cannot publish when generation fails (generator before upload, deploy needs build)', () => {
  const yml = readRequired(workflowPath, '.github/workflows/deploy-site.yml (AC11)');
  const generateAt = yml.indexOf('scripts/build-site.cjs');
  const uploadAt = yml.search(/actions\/upload-pages-artifact/);
  const verifyAt = yml.search(/site-version/);
  assert.ok(generateAt !== -1, 'build job must run scripts/build-site.cjs');
  assert.ok(uploadAt !== -1, 'build job must upload the Pages artifact');
  assert.ok(generateAt < uploadAt, 'generator must run before the artifact upload so a failed build uploads nothing');
  assert.ok(verifyAt === -1 || generateAt < verifyAt, 'footer verification must run after generation');
  assert.match(yml, /deploy:[\s\S]{0,300}?needs:\s*\[?\s*build\b/, 'deploy job must need the build job, so a failed generation never deploys');
});

await parent.test('AC12: committed footer version equals package.json and a generator run stamps the fixture version', (t) => {
  const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  assert.ok(pkg.version, 'package.json must declare a version');
  const html = readRequired(indexPath, 'docs/index.html (AC12 footer)');
  const committed = html.match(/<span[^>]*\bid=["']site-version["'][^>]*>([^<]*)<\/span>/);
  assert.ok(committed, 'committed index.html must carry the footer site-version stamp');
  assert.equal(
    committed[1].trim(),
    `v${pkg.version}`,
    `committed footer version must equal package.json version v${pkg.version}, found ${committed[1].trim()}`
  );

  const fixtureRoot = makeFixtureRoot(t, { version: '9.9.9-fixture' });
  const proc = runGenerator(fixtureRoot);
  assert.equal(proc.status, 0, `generator must exit 0 on the fixture tree, got ${proc.status}: ${proc.stdout}${proc.stderr}`);
  assert.match(proc.stdout, /9\.9\.9-fixture/, 'generator output must report the stamped fixture version');
  const generated = fs.readFileSync(path.join(fixtureRoot, 'docs', 'index.html'), 'utf8');
  const stamped = generated.match(/<span[^>]*\bid=["']site-version["'][^>]*>([^<]*)<\/span>/);
  assert.ok(stamped, 'generated index.html must carry the footer site-version stamp');
  assert.equal(stamped[1].trim(), 'v9.9.9-fixture', 'after a generator run the footer version must equal the (fixture) package.json version');
});

await parent.test('AC12: deploy workflow fails with exit 1 when the footer version differs from package.json', () => {
  const yml = readRequired(workflowPath, '.github/workflows/deploy-site.yml (AC12 verification)');
  assert.match(yml, /site-version/, 'workflow must read the footer site-version stamp');
  assert.match(yml, /package\.json/, 'workflow must read the package.json version');
  assert.match(yml, /exit\s+1\b/, 'workflow version check must exit 1 on mismatch');
  const generateAt = yml.indexOf('scripts/build-site.cjs');
  const verifyAt = yml.search(/site-version/);
  const uploadAt = yml.search(/actions\/upload-pages-artifact/);
  assert.ok(generateAt !== -1 && verifyAt !== -1 && uploadAt !== -1, 'workflow must generate, verify the footer version, then upload');
  assert.ok(generateAt < verifyAt, 'footer verification must run after generation stamps the version');
  assert.ok(verifyAt < uploadAt, 'footer verification must run before the artifact upload so a mismatch never deploys');
  const verifyRegion = yml.slice(yml.lastIndexOf('- name:', verifyAt), uploadAt === -1 ? undefined : uploadAt);
  assert.match(verifyRegion, /exit\s+1\b/, 'the footer/package version verification step itself must exit 1 on mismatch');
  assert.match(verifyRegion, /!=\s*|!==|-ne\b/, 'the verification step must compare footer and package versions for inequality');
});

// AC14 is manual post-deploy verification: the orchestrator sets the
// repository homepage to the Pages URL after the first successful live
// deploy (gh repo edit --homepage), so the About website link never
// points at a 404. It cannot be asserted offline or in CI before that
// deploy exists, so it is intentionally not faked here.
await parent.test('AC14: repository homepage is set to the Pages URL after the first successful deploy (manual post-deploy)', {
  skip: 'AC14 is manual post-deploy verification (orchestrator sets repo homepage after live deploy); not CI-assertable'
}, () => {});

await parent.test('AC13: index.html carries the README project- and global-scope npx skills commands, each with a copy button', () => {
  const readme = readRequired(readmePath, 'README.md (AC13 Quickstart source)');
  const html = readRequired(indexPath, 'docs/index.html (AC13 install)');
  const js = readRequired(jsPath, 'docs/assets/js/site.js (AC13 copy wiring)');
  const projectCommand = 'npx skills add jpolvora/spec-driven-workflow --all';
  const globalCommand = 'npx skills add jpolvora/spec-driven-workflow -g --all';
  assert.ok(readme.includes(projectCommand), `README Quickstart must state the project-scope command: ${projectCommand}`);
  assert.ok(readme.includes(globalCommand), `README Quickstart must state the global-scope command: ${globalCommand}`);
  assert.ok(html.includes(projectCommand), 'index.html must include the project-scope npx skills install command matching the README Quickstart');
  assert.ok(html.includes(globalCommand), 'index.html must include the global-scope npx skills install command matching the README Quickstart');
  assert.match(html, /Project scope/, 'install section must label the project-scope command');
  assert.match(html, /Global scope/, 'install section must label the global-scope command');
  for (const [command, label] of [[projectCommand, 'project-scope'], [globalCommand, 'global-scope']]) {
    const button = new RegExp(`<button[^>]*data-copy[^>]*data-copy-text=["']${escapeRegExp(command)}["']`);
    assert.match(html, button, `the ${label} install command must have its own copy button (data-copy with data-copy-text="${command}")`);
  }
  assert.match(js, /querySelectorAll\(\s*['"]\[data-copy\]['"]\s*\)/, 'site.js must wire every data-copy button to copy its command');
});

await parent.test('AC15: running the generator twice on unchanged fixture inputs produces byte-identical output', (t) => {
  const fixtureRoot = makeFixtureRoot(t);
  const first = runGenerator(fixtureRoot);
  assert.equal(first.status, 0, `first generator run must exit 0, got ${first.status}: ${first.stdout}${first.stderr}`);
  const firstBytes = fs.readFileSync(path.join(fixtureRoot, 'docs', 'index.html'));
  const second = runGenerator(fixtureRoot);
  assert.equal(second.status, 0, `second generator run must exit 0, got ${second.status}: ${second.stdout}${second.stderr}`);
  const secondBytes = fs.readFileSync(path.join(fixtureRoot, 'docs', 'index.html'));
  assert.ok(
    firstBytes.equals(secondBytes),
    `generator output must be byte-identical across two runs on unchanged inputs (first ${firstBytes.length} bytes, second ${secondBytes.length} bytes)`
  );
});

await parent.test('00153 site: generated index carries the affected-during-run claim', () => {
  const index = readRequired(indexPath, 'docs/index.html');
  assert.match(index, /affected/i, 'the generated site must describe the affected-during-run behavior');
  assert.ok(index.includes('--full-tests'), 'the generated site must document the --full-tests override');
});
});

// ---------------------------------------------------------------------------
// 00155-task-2-test (split 00145-b, Task 2): AC6 regeneration mechanism.
// Guard: the generator (not a hand edit) is what embeds skill text into the
// island, proven by mutating the sdw-config description on a fixture tree
// and observing the token in the regenerated island. Passes now; it pins
// the `node scripts/build-site.cjs` (never hand-edit) + site-tests gate the
// implementer must run when skill descriptions change.
// ---------------------------------------------------------------------------

test('00155 AC6: generator run on a tmp fixture embeds a mutated sdw-config description in the island (regen, not hand-edit)', (t) => {
  const token = 'fixture-island-token-00155-autoload';
  const fixtureRoot = makeFixtureRoot(t, {
    mutate(root) {
      const skillPath = path.join(root, 'skills', 'sdw-config', 'SKILL.md');
      const original = fs.readFileSync(skillPath, 'utf8');
      const marked = `${original}\n${token}\n`;
      assert.ok(marked !== original, 'fixture must mark the sdw-config body with a unique token');
      fs.writeFileSync(skillPath, marked, 'utf8');
    }
  });
  const proc = runGenerator(fixtureRoot);
  assert.equal(proc.status, 0, `generator must exit 0 on a valid fixture tree, got ${proc.status}: ${proc.stdout}${proc.stderr}`);
  const generated = fs.readFileSync(path.join(fixtureRoot, 'docs', 'index.html'), 'utf8');
  const island = parseSkillsData(generated, 'fixture docs/index.html');
  assert.ok(island['sdw-config'].includes(token), 'fixture island must embed the mutated sdw-config token, proving build-time regeneration');
});

// ---------------------------------------------------------------------------
// 00162-task-5-test (AC7): named producer/consumer outside the spec's own
// files. scripts/build-site.cjs embeds skills/sdw-run/SKILL.md verbatim into
// the skills-data island, so the DAG-cap contract must reach the site via
// regeneration. TDD red: the committed island still carries the old fixed-5
// prose; the fixture half proves the regeneration path stays intact.
// ---------------------------------------------------------------------------

function assertSiteDagContract(text, label) {
  for (const [key, value] of [['dag.maxUnits', 5], ['dag.maxAcsPerUnit', 5], ['dag.maxFilesPerUnit', 3]]) {
    assert.ok(
      new RegExp(`\\bdag\\s*\\.\\s*${key.split('.')[1]}\\b[^\\n]{0,160}\\b${value}\\b`, 'i').test(text),
      `${label} must name ${key} with its default ${value}`
    );
  }
  assert.match(text, /\bdefaults?\b/i, `${label} must label 5 / 5 / 3 as defaults`);
  assert.match(text, /snapshot/i, `${label} must describe run-state snapshot semantics`);
  assert.match(text, /resume|next run/i, `${label} must state resume/next-run behavior`);
  assert.match(text, /legacy|states?\s+without|configs?\s+without/i, `${label} must state the legacy fallback`);
}

test('00448 consolidated sdw_site_interactions group 3 (8 cases)', async (parent) => {
await parent.test('00162 AC7: generator embeds the updated sdw-run DAG cap contract and the committed site copy carries it', (t) => {
  const contract = [
    'DAG decomposition caps:',
    '- `dag.maxUnits` default 5',
    '- `dag.maxAcsPerUnit` default 5',
    '- `dag.maxFilesPerUnit` default 3',
    'Thresholds are snapshotted into run state at creation; resume reuses the snapshot, config edits apply to the next run, and legacy states read the defaults.'
  ].join('\n');
  const fixtureRoot = makeFixtureRoot(t, {
    mutate(root) {
      const skillPath = path.join(root, 'skills', 'sdw-run', 'SKILL.md');
      const original = fs.readFileSync(skillPath, 'utf8');
      fs.writeFileSync(skillPath, `${original}\n${contract}\n`, 'utf8');
    }
  });
  const proc = runGenerator(fixtureRoot);
  assert.equal(proc.status, 0, `generator must exit 0 on a valid fixture tree, got ${proc.status}: ${proc.stdout}${proc.stderr}`);
  const generated = fs.readFileSync(path.join(fixtureRoot, 'docs', 'index.html'), 'utf8');
  assert.ok(
    parseSkillsData(generated, 'fixture docs/index.html')['sdw-run'].includes(contract),
    'generator must embed the updated sdw-run DAG contract verbatim in the site island (regeneration, not hand edit)'
  );
  assertSiteDagContract(
    parseSkillsData(readRequired(indexPath, 'docs/index.html (00162 AC7 committed site copy)'), 'docs/index.html')['sdw-run'],
    'committed docs/index.html sdw-run island'
  );
});

// ---------------------------------------------------------------------------
// 00171 (AC3-AC4): the configurable guardrail contract must reach the site
// through scripts/build-site.cjs regeneration, not a hand-edited island.
// TDD red: the committed island does not yet carry either config key.
// ---------------------------------------------------------------------------

await parent.test('00171 AC3: committed skills-data island carries both guardrail keys for sdw-batch and sdw-run', () => {
  const island = parseSkillsData(readRequired(indexPath, 'docs/index.html (00171 AC3 committed island)'), 'docs/index.html');
  for (const skill of ['sdw-batch', 'sdw-run']) {
    assert.ok(island[skill], `skills-data island must embed ${skill} (00171 AC3)`);
    assert.match(island[skill], /turboGuardrailMaxAcs/, `${skill} island entry must name the AC-limit key`);
    assert.match(island[skill], /turboGuardrailMaxTargetFiles/, `${skill} island entry must name the target-file-limit key`);
  }
});

await parent.test('00171 AC3/AC4: generator embeds an updated sdw-batch guardrail contract verbatim (regeneration, not hand edit)', (t) => {
  const contract = [
    'Turbo guardrail limits:',
    '- `turboGuardrailMaxAcs` default 15',
    '- `turboGuardrailMaxTargetFiles` default 6',
    'Limits are snapshotted into the manifest at creation; a resumed batch ignores mid-batch config edits and a forced item records a bypassed warning.'
  ].join('\n');
  const fixtureRoot = makeFixtureRoot(t, {
    mutate(root) {
      const skillPath = path.join(root, 'skills', 'sdw-batch', 'SKILL.md');
      const original = fs.readFileSync(skillPath, 'utf8');
      fs.writeFileSync(skillPath, `${original}\n${contract}\n`, 'utf8');
    }
  });
  const proc = runGenerator(fixtureRoot);
  assert.equal(proc.status, 0, `generator must exit 0 on a valid fixture tree, got ${proc.status}: ${proc.stdout}${proc.stderr}`);
  const generated = fs.readFileSync(path.join(fixtureRoot, 'docs', 'index.html'), 'utf8');
  assert.ok(
    parseSkillsData(generated, 'fixture docs/index.html')['sdw-batch'].includes(contract),
    'generator must embed the updated sdw-batch guardrail contract verbatim in the skills-data island'
  );
  const committed = parseSkillsData(readRequired(indexPath, 'docs/index.html (00171 AC3/AC4 committed site copy)'), 'docs/index.html');
  assert.match(committed['sdw-batch'], /turboGuardrailMaxAcs/, 'committed island must carry the regenerated AC-limit key');
  assert.match(committed['sdw-batch'], /turboGuardrailMaxTargetFiles/, 'committed island must carry the regenerated target-file-limit key');
});

await parent.test('00171 AC4: turbo tab copy describes configurable limits rather than fixed constants', () => {
  const html = readRequired(indexPath, 'docs/index.html (00171 turbo tab copy)');
  const turboAt = html.search(/id=["']how-panel-turbo["']/);
  assert.ok(turboAt !== -1, 'docs/index.html must render a turbo tab panel');
  const panel = html.slice(turboAt, turboAt + 3000);
  assert.match(panel, /turboGuardrailMaxAcs/, 'turbo tab copy must name the configurable AC limit');
  assert.match(panel, /turboGuardrailMaxTargetFiles/, 'turbo tab copy must name the configurable target-file limit');
  assert.match(panel, /snapshot/i, 'turbo tab copy must state the batch snapshot rule');
});

// ---------------------------------------------------------------------------
// 00173 / split 00160-b AC4: the SCM routing contract must reach the site via
// scripts/build-site.cjs regeneration, never a hand-edited island. The first
// test is TDD red until the router/spec SKILL.md docs land and the island is
// regenerated; the second pins that the generator embeds updated router docs.
// ---------------------------------------------------------------------------

await parent.test('00173 AC4: committed skills-data island carries the SCM routing fallback contract for sdw-router and sdw-spec', () => {
  const island = parseSkillsData(readRequired(indexPath, 'docs/index.html (00173 AC4 committed island)'), 'docs/index.html');
  for (const skill of ['sdw-router', 'sdw-spec']) {
    assert.ok(island[skill], `skills-data island must embed ${skill} (00173 AC4)`);
  }
  assert.match(island['sdw-router'], /active\s+(?:sdw-)?(?:run|batch)|active work/i, 'sdw-router island entry must carry the active-run default');
  assert.match(island['sdw-router'], /two[-\s]?layer/i, 'sdw-router island entry must carry the two-layer issue body');
  assert.match(island['sdw-router'], /fall\s?back/i, 'sdw-router island entry must carry the fallback');
  assert.match(island['sdw-router'], /notice/i, 'sdw-router island entry must carry the fallback notice');
  assert.match(island['sdw-spec'], /two[-\s]?layer/i, 'sdw-spec island entry must carry the two-layer issue body');
  assert.match(island['sdw-spec'], /issue create|create[^\n]{0,40}issue/i, 'sdw-spec island entry must carry the SCM issue create operation');
});

await parent.test('00173 AC4: generator embeds an updated sdw-router routing contract verbatim in the island (regeneration, not hand edit)', (t) => {
  const contract = [
    'SCM routing contract (00173):',
    '- While no sdw-run or sdw-batch is active, routing is unchanged.',
    '- While active with SCM configured and authenticated, authoring defaults to a two-layer remote issue.',
    '- While active with SCM unconfigured or unauthenticated, authoring falls back to a local spec with a notice naming the reason; no interactive login starts.'
  ].join('\n');
  const fixtureRoot = makeFixtureRoot(t, {
    mutate(root) {
      const skillPath = path.join(root, 'skills', 'sdw-router', 'SKILL.md');
      const original = fs.readFileSync(skillPath, 'utf8');
      fs.writeFileSync(skillPath, `${original}\n${contract}\n`, 'utf8');
    }
  });
  const proc = runGenerator(fixtureRoot);
  assert.equal(proc.status, 0, `generator must exit 0 on a valid fixture tree, got ${proc.status}: ${proc.stdout}${proc.stderr}`);
  const generated = fs.readFileSync(path.join(fixtureRoot, 'docs', 'index.html'), 'utf8');
  assert.ok(
    parseSkillsData(generated, 'fixture docs/index.html')['sdw-router'].includes(contract),
    'generator must embed the updated sdw-router routing contract verbatim in the skills-data island'
  );
});

// ---------------------------------------------------------------------------
// 00174-task-1-test (AC1-AC3): the role brief contract must reach the site via
// scripts/build-site.cjs regeneration, never a hand-edited island. The first
// test is TDD red until the sdw-run SKILL.md / site contract lands and the
// island is regenerated; the second pins the generator's regeneration path
// (already green) so a doc edit without regeneration is caught.
// ---------------------------------------------------------------------------

await parent.test('00174 AC1/AC2/AC3: committed skills-data island carries the sdw-run role brief contract', () => {
  const island = parseSkillsData(readRequired(indexPath, 'docs/index.html (00174 committed island)'), 'docs/index.html');
  assert.ok(island['sdw-run'], 'skills-data island must embed sdw-run (00174 AC1/AC2/AC3)');
  const entry = island['sdw-run'];
  for (const [re, requirement] of [
    [/role[\s-]?brief|role_briefs/i, 'the role brief contract'],
    [/provider/i, 'the provider identity term'],
    [/model/i, 'the model identity term'],
    [/effort/i, 'the effort identity term'],
    [/harness/i, 'the harness identity term'],
    [/deviat|differ/i, 'the effort-deviation contract']
  ]) {
    assert.ok(re.test(entry), `sdw-run island entry must carry ${requirement}`);
  }
});

await parent.test('00174 AC1/AC2/AC3: generator embeds an updated sdw-run role brief contract verbatim in the island (regeneration, not hand edit)', (t) => {
  const contract = [
    'Role brief contract (00174):',
    '- Every dispatched prompt opens with the role brief from skills/sdw-run/references/role_briefs.md, before the worker environment and scope sections.',
    '- The identity block renders provider, model, effective effort, and harness, and states the deviation when effective effort differs from the requested effort.'
  ].join('\n');
  const fixtureRoot = makeFixtureRoot(t, {
    mutate(root) {
      const skillPath = path.join(root, 'skills', 'sdw-run', 'SKILL.md');
      const original = fs.readFileSync(skillPath, 'utf8');
      fs.writeFileSync(skillPath, `${original}\n${contract}\n`, 'utf8');
    }
  });
  const proc = runGenerator(fixtureRoot);
  assert.equal(proc.status, 0, `generator must exit 0 on a valid fixture tree, got ${proc.status}: ${proc.stdout}${proc.stderr}`);
  const generated = fs.readFileSync(path.join(fixtureRoot, 'docs', 'index.html'), 'utf8');
  assert.ok(
    parseSkillsData(generated, 'fixture docs/index.html')['sdw-run'].includes(contract),
    'generator must embed the updated sdw-run role brief contract verbatim in the skills-data island'
  );
});
});

// ---------------------------------------------------------------------------
// 00147-v02-task-2-test (AC5, issue #222): the widened Node >=22.20.0 wording
// must reach docs/index.html through scripts/build-site.cjs regeneration
// (never a hand-edited island), with no stale Node-22-only claims in the
// committed page or in a fresh generator run over the current skills tree.
// ---------------------------------------------------------------------------

const STALE_NODE_CLAIMS_00147 = [
  /22\.20\.0\s*<23/,
  /Node\.js\s*22\s+(?:standard|stdlib|standard-library|CommonJS)/i,
  /Node\s+22\s+standard/i,
  /pinned\s+Node(?:\s*\.?js)?\s*22\b/i,
  /targets\s+Node\.js\s*22\b/i,
  /Node\.js\s*22\s*\(pinned/i
];

function staleNodeClaims00147(text) {
  return STALE_NODE_CLAIMS_00147.filter((re) => re.test(text)).map((re) => String(re));
}

test('00448 consolidated sdw_site_interactions group 2 (2 cases)', async (parent) => {
await parent.test('00147 AC5: committed site page and skills-data island carry the widened Node range with no stale Node-22-only claims', () => {
  const html = readRequired(indexPath, 'docs/index.html (00147 AC5 site copy)');
  const island = parseSkillsData(html, 'docs/index.html (00147 AC5 island)');
  const islandText = Object.entries(island).map(([name, text]) => `${name}:\n${text}`).join('\n');
  assert.deepEqual(staleNodeClaims00147(html), [], 'docs/index.html must not retain stale Node-22-only or >=22.20.0 <23 claims');
  assert.deepEqual(
    staleNodeClaims00147(islandText),
    [],
    'skills-data island must not embed stale Node-22-only or >=22.20.0 <23 claims from skill docs'
  );
  for (const skill of ['sdw-rules', 'sdw-security-checks']) {
    assert.ok(island[skill], `skills-data island must embed ${skill}`);
    assert.match(island[skill], /22\.20/, `island ${skill} entry must state the widened >=22.20.0 range`);
  }
});

await parent.test('00147 AC5: generator propagates the widened Node wording from skill docs into the island (regeneration, not hand edit)', (t) => {
  const fixtureRoot = makeFixtureRoot(t);
  const proc = runGenerator(fixtureRoot);
  assert.equal(proc.status, 0, `generator must exit 0 on a valid fixture tree, got ${proc.status}: ${proc.stdout}${proc.stderr}`);
  const generated = fs.readFileSync(path.join(fixtureRoot, 'docs', 'index.html'), 'utf8');
  const island = parseSkillsData(generated, 'fixture docs/index.html (00147 AC5)');
  const islandText = Object.entries(island).map(([name, text]) => `${name}:\n${text}`).join('\n');
  assert.deepEqual(
    staleNodeClaims00147(islandText),
    [],
    'a generator run on the current skills tree must not emit stale Node-22-only claims in the island'
  );
  for (const skill of ['sdw-rules', 'sdw-security-checks']) {
    assert.match(island[skill], /22\.20/, `generated island ${skill} entry must carry the widened range from skills/${skill}/SKILL.md`);
  }
});
});

// ---------------------------------------------------------------------------
// 00207-task-2-test (AC4/AC6 consumer chain): docs/index.html is a named
// consumer of docs/constitution.html, and the constitution page's shared
// stylesheet is the smooth-scroll surface its go-to-top anchor relies on.
// ---------------------------------------------------------------------------

const constitutionPagePath00207 = path.join(repoRoot, 'docs', 'constitution.html');
const constitutionCssPath00207 = path.join(repoRoot, 'docs', 'assets', 'css', 'style.css');

test('00448 consolidated sdw_site_interactions group 1 (3 cases)', async (parent) => {
await parent.test('00207 AC6: docs/index.html consumer link reaches the constitution page and its back link and anchors stay intact', () => {
  const html = readRequired(indexPath, 'docs/index.html (00207 AC6 consumer link)');
  assert.ok(
    html.includes('href="./constitution.html"') || html.includes("href='./constitution.html'"),
    'docs/index.html must link to the constitution page with the exact relative URL "./constitution.html"'
  );
  assert.ok(
    fs.existsSync(constitutionPagePath00207),
    'the constitution page linked from docs/index.html must resolve to an existing docs/constitution.html'
  );
  const page = readRequired(constitutionPagePath00207, 'docs/constitution.html (00207 AC6 consumer chain)');
  assert.ok(
    page.includes('href="./index.html"'),
    'docs/constitution.html must link back to the main page with the exact relative URL "./index.html"'
  );
  const aside = page.match(/<aside\b[^>]*class=["'][^"']*\bconstitution-sidebar\b[^"']*["'][\s\S]*?<\/aside>/i);
  assert.ok(aside, 'constitution page must keep its left-menu aside for anchor resolution');
  const fragments = [...aside[0].matchAll(/href\s*=\s*"(#[^"]*)"/gi)].map((m) => m[1].replace(/^#/, ''));
  const headingIds = [...page.matchAll(/<h[1-6][^>]*\bid\s*=\s*"([^"]*)"/gi)].map((m) => m[1]);
  assert.ok(fragments.length > 0, 'left menu must carry topic links');
  assert.deepEqual(fragments, headingIds, 'every left-menu link must resolve to a heading id in order (00198 AC3 preserved for the consumer chain)');
});

await parent.test('00207 AC4/AC6: the constitution go-to-top anchor targets #top exactly under the shared stylesheet reduced-motion fallback', () => {
  const page = readRequired(constitutionPagePath00207, 'docs/constitution.html (00207 AC4 consumer chain)');
  const control = page.match(/<a\b[^>]*aria-label=["']Back to top["'][^>]*>/i)
    || page.match(/<a\b[^>]*class=["'][^"']*\bback-to-top\b[^"']*["'][^>]*>/i);
  assert.ok(control, 'constitution page must render the labeled back-to-top anchor control');
  assert.match(control[0], /\bhref=["']#top["']/, 'back-to-top anchor must target exactly "#top" so activation returns to the top');
  const css = readRequired(constitutionCssPath00207, 'docs/assets/css/style.css (00207 AC4 shared stylesheet)');
  assert.match(css, /html\s*\{[^}]*scroll-behavior:\s*smooth/, 'shared stylesheet html rule must carry the smooth scrolling the anchor relies on');
  assert.match(
    css,
    /@media\s*\(\s*prefers-reduced-motion:\s*reduce\s*\)\s*\{[\s\S]{0,300}?html\s*\{[^}]*scroll-behavior:\s*auto\b/,
    'shared stylesheet must set html scroll-behavior to the exact fallback "auto" under prefers-reduced-motion: reduce'
  );
});

// ---------------------------------------------------------------------------
// 00207-task-3-test (AC8): the interactions suite is one of the two declared
// homes for the 00207 coverage. This guard pins that the sticky constraints
// and the go-to-top presence, positioning, label, and top-navigation facets
// stay covered in tests/sdw_site.test.cjs, and re-pins the committed-page
// consumer surface (exact href "#top", exact label "Back to top") here.
// ---------------------------------------------------------------------------

await parent.test('00207 AC8: interactions suite coverages name the sticky constraints and go-to-top facets pinned in sdw_site.test.cjs', () => {
  const siteSuite = readRequired(path.join(repoRoot, 'tests', 'sdw_site.test.cjs'), 'tests/sdw_site.test.cjs (00207 AC8 coverage)');
  assert.match(siteSuite, /test\('00207 AC1:[^']*\bpinned\b[^']*sticky-safe/, 'sdw_site.test.cjs must cover sticky pinning under a sticky-safe overflow cascade (00207 AC1)');
  assert.match(siteSuite, /test\('00207 AC2:[^']*height-bounded with internal scrolling/, 'sdw_site.test.cjs must cover the sidebar viewport bound and internal scrolling (00207 AC2)');
  assert.match(siteSuite, /test\('00207 AC3:[^']*exactly one keyboard-focusable[^']*accessible label/, 'sdw_site.test.cjs must cover go-to-top presence and accessible label (00207 AC3)');
  assert.match(siteSuite, /test\('00207 AC3:[^']*fixed bottom-right/, 'sdw_site.test.cjs must cover go-to-top fixed bottom-right positioning (00207 AC3)');
  assert.match(siteSuite, /test\('00207 AC4:[^']*returns to the top/, 'sdw_site.test.cjs must cover go-to-top top-navigation behavior (00207 AC4)');

  const page = readRequired(constitutionPagePath00207, 'docs/constitution.html (00207 AC8 consumer surface)');
  assert.match(
    page,
    /<a\b[^>]*class=["'][^"']*\bback-to-top\b[^"']*["'][^>]*\bhref=["']#top["'][^>]*\baria-label=["']Back to top["']/i,
    'committed constitution page must render the back-to-top anchor with the exact href "#top" and exact label "Back to top"'
  );
  assert.match(
    page,
    /\.back-to-top\s*\{[^}]*\bposition:\s*fixed\b[^}]*\bbottom:\s*[^;}]+;[^}]*\bright:\s*[^;}]+;/,
    'back-to-top control must be fixed at the bottom-right corner (position:fixed with bottom and right offsets)'
  );
  assert.match(
    page,
    /\.constitution-sidebar\s*\{[^}]*\bposition:\s*sticky\b[^}]*\bmax-height:\s*calc\(100vh\b[^}]*\boverflow-y:\s*auto\b/,
    'sidebar must be sticky, viewport-height bounded, and internally scrollable (sticky menu constraints)'
  );
});

// ---------------------------------------------------------------------------
// 00500-task-2-test (AC5/NS4, AC6/NS5): kept as subtests of the existing
// parent block to stay within the spec 00434 corpus ceiling.
// ---------------------------------------------------------------------------

await parent.test('00500 AC5/NS4: README Quickstart and docs/index.html document audit bypass, per-agent link folders, reconciled skill counts, and reject a hand-edited skills-data island', (t) => {
  const readme = readRequired(readmePath, 'README.md (00500 AC5 Quickstart)');
  const html = readRequired(indexPath, 'docs/index.html (00500 AC5 site)');

  const qsStart = readme.search(/^## Quickstart/m);
  assert.ok(qsStart !== -1, 'README.md must contain ## Quickstart');
  const qsRest = readme.slice(qsStart);
  const qsEndRel = qsRest.slice(1).search(/^## /m);
  const quickstart = qsEndRel === -1 ? qsRest : qsRest.slice(0, 1 + qsEndRel);

  // README §Quickstart required documentation (00500 AC5, superseded by 00546 AC6: no --bypass-audit instruction).
  assert.match(quickstart, /audit/i, 'README Quickstart must document the skills.sh audit findings');
  assert.match(quickstart, /skills\.sh/i, 'README Quickstart must link or reference skills.sh findings');
  assert.ok(!quickstart.includes('--bypass-audit'), 'README Quickstart must not instruct --bypass-audit (00546 AC6)');
  assert.match(quickstart, /does not require an audit bypass flag/i, 'README Quickstart must state no audit bypass flag is required (00546 AC2/AC6)');
  assert.match(quickstart, /per-agent/i, 'README Quickstart must note optional per-agent link folders');
  assert.ok(quickstart.includes('.claude/skills'), 'README Quickstart must mention an example per-agent link folder (.claude/skills)');
  assert.match(quickstart, /\b20\s+sdw-\*/, 'README Quickstart must state 20 sdw-* skills');
  assert.ok(quickstart.includes('ws-memo'), 'README Quickstart must note ws-memo is marked internal');
  assert.ok(quickstart.includes('sdw-release'), 'README Quickstart must note sdw-release is marked internal');
  assert.ok(html.includes('sdw-release'), 'docs/index.html must name sdw-release as internal');
  assert.doesNotMatch(html, /<code>ws-memo<\/code>\s+(?:is\s+)?(?:marked\s+)?internal/, 'docs/index.html must not claim ws-memo alone is internal');

  // docs/index.html required documentation (00500 AC5, superseded by 00546 AC6: no --bypass-audit instruction).
  assert.match(html, /audit/i, 'docs/index.html must document the skills.sh audit findings');
  assert.match(html, /skills\.sh/i, 'docs/index.html must reference skills.sh findings');
  assert.ok(!html.includes('--bypass-audit'), 'docs/index.html must not instruct --bypass-audit (00546 AC6)');
  assert.match(html, /does not require an audit bypass flag/i, 'docs/index.html must state no audit bypass flag is required (00546 AC2/AC6)');
  assert.match(html, /per-agent/i, 'docs/index.html must note optional per-agent link folders');
  assert.ok(html.includes('.claude/skills'), 'docs/index.html must mention an example per-agent link folder (.claude/skills)');

  // CR-003: the .agents/skills/... commands apply to project scope only; a
  // global install must be given the $HOME/.agents/skills/ equivalents.
  assert.ok(quickstart.includes('$HOME/.agents/skills/'), 'CR-003: README Quickstart must give the $HOME/.agents/skills/ equivalent for global scope');
  assert.ok(quickstart.includes('node $HOME/.agents/skills/sdw-config/scripts/sdw_config.cjs init'), 'CR-003: README Quickstart must show the global sdw-config init equivalent');
  assert.ok(html.includes('apply to project scope'), 'CR-003: docs/index.html must state the workspace commands apply to project scope');
  assert.ok(html.includes('node $HOME/.agents/skills/sdw-config/scripts/sdw_config.cjs init'), 'CR-003: docs/index.html must show the global sdw-config init equivalent');

  // Reconciled skill counts across README.md and docs/index.html (no stale 18 or 19 sdw-* claims).
  const staleSdwCountRe = /(?:eighteen|\b18|\b19)\s+(?:[`*]*|<code>)?sdw-\*(?:[`*]*|<\/code>)?\s+skills?/i;
  assert.doesNotMatch(readme, staleSdwCountRe, 'README.md must not contain stale 18/19 sdw-* skill count claims');
  assert.doesNotMatch(html, staleSdwCountRe, 'docs/index.html must not contain stale 18/19 sdw-* skill count claims');
  assert.match(html, /<strong[^>]*\bid=["']visible-skills-count["'][^>]*>20<\/strong>/, 'docs/index.html visible-skills-count must read 20');

  // NS4: committed skills-data island matches skills/*/SKILL.md verbatim and matches fresh build-site.cjs output.
  const island = parseSkillsData(html, 'docs/index.html (00500 AC5/NS4)');
  const onDisk = skillsOnDisk();
  assert.equal(onDisk.length, 20, 'skills/ must contain exactly 20 skills');
  assert.deepEqual(Object.keys(island).sort(), onDisk, 'skills-data island keys must match the 20 skills on disk');
  for (const name of onDisk) {
    assert.equal(island[name], fs.readFileSync(path.join(skillsDir, name, 'SKILL.md'), 'utf8'), `skills-data island entry for ${name} must match skills/${name}/SKILL.md verbatim`);
  }

  const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00500-site-'));
  t.after(() => fs.rmSync(fixtureRoot, { recursive: true, force: true }));
  for (const name of onDisk) {
    const targetDir = path.join(fixtureRoot, 'skills', name);
    fs.mkdirSync(targetDir, { recursive: true });
    fs.copyFileSync(path.join(skillsDir, name, 'SKILL.md'), path.join(targetDir, 'SKILL.md'));
  }
  fs.mkdirSync(path.join(fixtureRoot, 'docs'), { recursive: true });
  const fixtureIndex = path.join(fixtureRoot, 'docs', 'index.html');
  fs.copyFileSync(indexPath, fixtureIndex);
  fs.copyFileSync(packageJsonPath, path.join(fixtureRoot, 'package.json'));

  const cleanEnv = { ...process.env };
  delete cleanEnv.NODE_TEST_CONTEXT;
  const freshRun = spawnSync(process.execPath, [generatorPath, '--root', fixtureRoot], { cwd: fixtureRoot, encoding: 'utf8', env: cleanEnv });
  assert.equal(freshRun.status, 0, `build-site.cjs exits 0 on fixture copy: ${freshRun.stderr}`);
  const freshHtml = fs.readFileSync(fixtureIndex, 'utf8');
  assert.equal(html, freshHtml, 'NS4: committed docs/index.html must match a fresh scripts/build-site.cjs run byte-for-byte');

  // Hand-editing the skills-data island must cause the freshness check to diverge, and regeneration must restore exact output.
  const tamperedHtml = html.replace('"sdw-rules": "---', '"sdw-rules": "HAND-EDITED ---');
  assert.notEqual(tamperedHtml, html, 'tamper mutation must alter the skills-data island');
  assert.notEqual(tamperedHtml, freshHtml, 'NS4: hand-edited skills-data island must fail exact equality against fresh build-site.cjs output');
  fs.writeFileSync(fixtureIndex, tamperedHtml, 'utf8');
  const repairRun = spawnSync(process.execPath, [generatorPath, '--root', fixtureRoot], { cwd: fixtureRoot, encoding: 'utf8', env: cleanEnv });
  assert.equal(repairRun.status, 0, `build-site.cjs exits 0 repairing tampered fixture: ${repairRun.stderr}`);
  assert.equal(fs.readFileSync(fixtureIndex, 'utf8'), freshHtml, 'build-site.cjs regenerates a tampered skills-data island back to exact canonical output');
});

await parent.test('00500 AC6/NS5: offline repo validators exit 0 and fail closed (exit 1) on invalid fixtures', (t) => {
  const cleanEnv = { ...process.env };
  delete cleanEnv.NODE_TEST_CONTEXT;

  // Positive offline validation checks from AC6 (npm test, site tests, and host-auth-coupled
  // sdw_config check --root . execute externally in the verification gate to avoid recursion/auth coupling).
  const specRel = '.sdw/specs/00500-us-500-bug-consumer-install-quickstart.md';
  // CR-001: an implemented spec must be folded into the constitution ledger
  // in the same delivery; sdw_project check below is the authoritative gate.
  const constitutionText = readRequired(path.join(repoRoot, '.sdw', 'specs', 'constitution.md'), 'constitution.md (CR-001 ledger)');
  assert.match(constitutionText, /\|\s*247\s*\|\s*00500\s*\|\s*00500-us-500-bug-consumer-install-quickstart\s*\|/, 'CR-001: 00500 must carry ledger order 247 in constitution.md');
  const parseSynthesizedThrough = (text) => {
    const match = String(text).match(/<!--\s*synthesized-through:\s*(\d+)\s*-->/);
    return match ? Number(match[1]) : null;
  };
  const assertSynthesizedThroughAtLeast = (text, minimum, label) => {
    const value = parseSynthesizedThrough(text);
    assert.ok(value !== null, `CR-001: ${label} synthesized-through marker must be a numeric <!-- synthesized-through: N --> comment`);
    assert.ok(value >= minimum, `CR-001: ${label} synthesized-through must be >= ${minimum}`);
  };
  const areaGeneralText = readRequired(path.join(repoRoot, '.sdw', 'specs', 'constitution', 'area-general.md'), 'area-general.md (CR-001 synthesized-through)');
  assertSynthesizedThroughAtLeast(areaGeneralText, 247, 'area-general');
  // CR-001 (00501): the delivered 00501 spec must fold into the constitution
  // ledger (order 248, area sdw-batch) in the same delivery; the
  // sdw_project check below is the authoritative gate.
  assert.match(constitutionText, /\|\s*248\s*\|\s*00501\s*\|\s*00501-us-501-feat-sdw-batch-sdw-run-sdw-route\s*\|/, 'CR-001: 00501 must carry ledger order 248 in constitution.md');
  const areaBatchText = readRequired(path.join(repoRoot, '.sdw', 'specs', 'constitution', 'area-sdw-batch.md'), 'area-sdw-batch.md (CR-001 synthesized-through)');
  assertSynthesizedThroughAtLeast(areaBatchText, 248, 'area-sdw-batch');
  // CR-001 (00535): the delivered 00535 spec must fold into the constitution
  // ledger (order 268, area sdw-batch) with area-sdw-batch delivered row and
  // monotonic synthesized-through >= 268 in the same delivery.
  assert.match(constitutionText, /\|\s*268\s*\|\s*00535\s*\|\s*00535-us-535-fix-sdw-cleanup-classify-complet\s*\|[^|]+\|\s*sdw-batch\s*\|/, 'CR-001: 00535 must carry ledger order 268 under area sdw-batch in constitution.md');
  assertSynthesizedThroughAtLeast(areaBatchText, 268, 'area-sdw-batch');
  assert.match(areaBatchText, /\|\s*00535\s*\|/, 'CR-001: area-sdw-batch.md Delivered features must list 00535');
  // 00505 boundary checks (NS1/NS2): advanced markers pass; regressed,
  // missing, or non-numeric markers fail with a clear assertion message.
  const synthesizedThroughMarker = (order) => `<!-- synthesized-through: ${order} -->`;
  assertSynthesizedThroughAtLeast(synthesizedThroughMarker(249), 247, 'area-general');
  assertSynthesizedThroughAtLeast(synthesizedThroughMarker(250), 248, 'area-sdw-batch');
  assert.throws(
    () => assertSynthesizedThroughAtLeast(synthesizedThroughMarker(246), 247, 'area-general'),
    /CR-001: area-general synthesized-through must be >= 247/
  );
  assert.throws(
    () => assertSynthesizedThroughAtLeast(synthesizedThroughMarker(247), 248, 'area-sdw-batch'),
    /CR-001: area-sdw-batch synthesized-through must be >= 248/
  );
  assert.throws(
    () => assertSynthesizedThroughAtLeast('no marker comment', 247, 'area-general'),
    /CR-001: area-general synthesized-through marker must be a numeric/
  );
  assert.throws(
    () => assertSynthesizedThroughAtLeast(synthesizedThroughMarker('abc'), 248, 'area-sdw-batch'),
    /CR-001: area-sdw-batch synthesized-through marker must be a numeric/
  );
  // CR-002: the Batch Queue Table verbatim-status list must match the
  // batch_queue.cjs producer vocabulary for manifest.queue[].status
  // (pending, in_progress, awaiting_*, completed, already_implemented,
  // failed), never remap an unknown recorded status, and carry no
  // run-step-only statuses (running/blocked/skipped) in that rule.
  const batchStatusTable = readRequired(path.join(repoRoot, 'skills', 'sdw-batch', 'references', 'status_table.md'), 'sdw-batch status_table.md (CR-002)');
  assert.ok(batchStatusTable.includes('Use recorded `manifest.queue[].status` verbatim (`pending`, `in_progress`, `awaiting_implementation`, `awaiting_judgment`, `awaiting_merge`, `completed`, `already_implemented`, `failed`); never remap an unknown recorded status.'), 'CR-002: batch status_table must use the producer manifest.queue[].status vocabulary verbatim');
  const batchStatusLine = batchStatusTable.split('\n').find((line) => line.includes('manifest.queue[].status'));
  assert.ok(batchStatusLine && !batchStatusLine.includes('`running`') && !batchStatusLine.includes('`blocked`') && !batchStatusLine.includes('`skipped`'), 'CR-002: batch status rule must not list run-step-only statuses');
  const spec00501Text = readRequired(path.join(repoRoot, '.sdw', 'specs', '00501-us-501-feat-sdw-batch-sdw-run-sdw-route.md'), '00501 spec (CR-002 mirror)');
  assert.ok(spec00501Text.includes('Use recorded `manifest.queue[].status` verbatim (`pending`, `in_progress`'), 'CR-002: 00501 spec Table 1 mirror must carry the corrected batch status list');
  const runStatusTable = readRequired(path.join(repoRoot, 'skills', 'sdw-run', 'references', 'status_table.md'), 'sdw-run status_table.md (CR-002 sweep)');
  assert.ok(runStatusTable.includes('`in_progress`') && runStatusTable.includes('never remap an unknown recorded status'), 'CR-002 sweep: run status_table must include in_progress and never remap an unknown recorded status');
  const passingChecks = [
    ['validate_spec authoring', [path.join(repoRoot, 'skills', 'sdw-spec', 'scripts', 'validate_spec.cjs'), '--mode=authoring', specRel]],
    ['sdw_doctor check', [path.join(repoRoot, 'skills', 'sdw-doctor', 'scripts', 'sdw_doctor.cjs'), 'check', '--root', repoRoot]],
    ['sdw_rules doctor', [path.join(repoRoot, 'skills', 'sdw-rules', 'scripts', 'sdw_rules.cjs'), 'doctor', '--root', repoRoot]],
    ['verify_skills verify', [path.join(repoRoot, 'scripts', 'verify_skills.cjs'), 'verify', '--root', repoRoot]],
    ['sdw_project check', [path.join(repoRoot, 'skills', 'sdw-project', 'scripts', 'sdw_project.cjs'), 'check', '--root', repoRoot]]
  ];
  for (const [label, args] of passingChecks) {
    const res = spawnSync(process.execPath, args, { cwd: repoRoot, encoding: 'utf8', env: cleanEnv });
    assert.equal(res.status, 0, `AC6: ${label} must exit 0; stdout=${res.stdout} stderr=${res.stderr}`);
  }

  // NS5: negative fail-closed checks confirm invalid inputs exit non-zero (1).
  const emptyRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00500-ns5-'));
  t.after(() => fs.rmSync(emptyRoot, { recursive: true, force: true }));
  const badSpecPath = path.join(emptyRoot, '00999-invalid.md');
  fs.writeFileSync(badSpecPath, '# Invalid spec missing frontmatter and ACs\n', 'utf8');
  const badSkillsDir = path.join(emptyRoot, 'skills', 'sdw-broken');
  fs.mkdirSync(badSkillsDir, { recursive: true });
  fs.writeFileSync(path.join(badSkillsDir, 'SKILL.md'), '# Missing frontmatter\n', 'utf8');

  const failingChecks = [
    ['validate_spec invalid spec', [path.join(repoRoot, 'skills', 'sdw-spec', 'scripts', 'validate_spec.cjs'), '--mode=authoring', badSpecPath]],
    ['sdw_config check empty root', [path.join(repoRoot, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs'), 'check', '--root', emptyRoot]],
    ['sdw_doctor check empty root', [path.join(repoRoot, 'skills', 'sdw-doctor', 'scripts', 'sdw_doctor.cjs'), 'check', '--root', emptyRoot]],
    ['sdw_rules doctor broken skill', [path.join(repoRoot, 'skills', 'sdw-rules', 'scripts', 'sdw_rules.cjs'), 'doctor', '--root', emptyRoot]],
    ['verify_skills broken skill', [path.join(repoRoot, 'scripts', 'verify_skills.cjs'), 'verify', '--root', emptyRoot]]
  ];
  for (const [label, args] of failingChecks) {
    const res = spawnSync(process.execPath, args, { cwd: repoRoot, encoding: 'utf8', env: cleanEnv });
    assert.equal(res.status, 1, `NS5: ${label} must fail closed with exit 1; got ${res.status}; stdout=${res.stdout} stderr=${res.stderr}`);
  }

  // CR-001 (00535) fail-closed constitution drift regression: completed spec
  // missing from ledger and stale synthesized-through marker both fail
  // sdw_project check (exit 1), then pass (exit 0) once folded and synced.
  const driftRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00535-cr001-'));
  t.after(() => fs.rmSync(driftRoot, { recursive: true, force: true }));
  const driftSpecsDir = path.join(driftRoot, '.sdw', 'specs');
  const driftAreasDir = path.join(driftSpecsDir, 'constitution');
  fs.mkdirSync(driftAreasDir, { recursive: true });
  fs.writeFileSync(path.join(driftRoot, '.sdw', 'config.json'), JSON.stringify({
    constitution: { enabled: true, splitLines: 1 }
  }, null, 2), 'utf8');
  const driftSlug = '00535-us-535-fix-sdw-cleanup-classify-complet';
  fs.writeFileSync(path.join(driftSpecsDir, `${driftSlug}.md`), [
    '---',
    'id: "00535"',
    `slug: ${driftSlug}`,
    'title: "fix(sdw-cleanup): classify completed batch manifests"',
    'status: implemented',
    'specDate: 2026-12-29',
    '---',
    '# fix(sdw-cleanup): classify completed batch manifests',
    ''
  ].join('\n'), 'utf8');
  fs.writeFileSync(path.join(driftSpecsDir, 'index.specs.md'), [
    '# Specification Index',
    '',
    '| Prefix | Slug | Title | Status | Priority | Source | Spec Date | Validation | Archival Date |',
    '|---|---|---|---|---|---|---|---|---|',
    `| 00535 | ${driftSlug} | fix(sdw-cleanup): classify completed batch manifests | completed | mid | github | 2026-12-29 | PASS | - |`,
    ''
  ].join('\n'), 'utf8');
  fs.writeFileSync(path.join(driftSpecsDir, 'constitution.md'), [
    '# Product Constitution — fixture',
    '<!-- sdw-constitution:managed -->',
    '## Implemented specs',
    '',
    '| Order | Prefix | Slug | Title | Area |',
    '|---|---|---|---|---|',
    '<!-- /sdw-constitution:managed -->',
    ''
  ].join('\n'), 'utf8');
  const driftAreaFile = path.join(driftAreasDir, 'area-sdw-batch.md');
  const renderDriftArea = (order) => [
    '# Area — sdw-batch',
    '<!-- sdw-constitution:managed area:sdw-batch -->',
    '<!-- sdw-constitution:agent-state area:sdw-batch -->',
    `<!-- synthesized-through: ${order} -->`,
    '## Current state',
    '',
    'Batch coordination state.',
    '<!-- /sdw-constitution:agent-state -->',
    '<!-- /sdw-constitution:managed -->',
    ''
  ].join('\n');
  fs.writeFileSync(driftAreaFile, renderDriftArea(0), 'utf8');

  const projectScript = path.join(repoRoot, 'skills', 'sdw-project', 'scripts', 'sdw_project.cjs');
  const missingLedgerRes = spawnSync(process.execPath, [projectScript, 'check', '--root', driftRoot], { cwd: repoRoot, encoding: 'utf8', env: cleanEnv });
  assert.equal(missingLedgerRes.status, 1, `CR-001: missing ledger row must fail sdw_project check with exit 1; stdout=${missingLedgerRes.stdout} stderr=${missingLedgerRes.stderr}`);
  assert.match(`${missingLedgerRes.stdout}\n${missingLedgerRes.stderr}`, new RegExp(`implemented specification missing from ledger:\\s*${driftSlug}`), 'CR-001: drift message must name missing completed spec');

  const foldRes = spawnSync(process.execPath, [projectScript, 'update', '--spec', driftSlug, '--root', driftRoot], { cwd: repoRoot, encoding: 'utf8', env: cleanEnv });
  assert.equal(foldRes.status, 0, `CR-001: sdw_project update must fold completed spec; stdout=${foldRes.stdout} stderr=${foldRes.stderr}`);

  const staleMarkerRes = spawnSync(process.execPath, [projectScript, 'check', '--root', driftRoot], { cwd: repoRoot, encoding: 'utf8', env: cleanEnv });
  assert.equal(staleMarkerRes.status, 1, `CR-001: stale synthesized-through marker must fail sdw_project check with exit 1; stdout=${staleMarkerRes.stdout} stderr=${staleMarkerRes.stderr}`);
  assert.match(`${staleMarkerRes.stdout}\n${staleMarkerRes.stderr}`, /stale area prose:\s*sdw-batch/, 'CR-001: drift message must name stale area-sdw-batch prose');

  fs.writeFileSync(driftAreaFile, fs.readFileSync(driftAreaFile, 'utf8').replace('<!-- synthesized-through: 0 -->', '<!-- synthesized-through: 1 -->'), 'utf8');
  const syncedRes = spawnSync(process.execPath, [projectScript, 'check', '--root', driftRoot], { cwd: repoRoot, encoding: 'utf8', env: cleanEnv });
  assert.equal(syncedRes.status, 0, `CR-001: folded ledger plus updated synthesized-through marker must pass sdw_project check; stdout=${syncedRes.stdout} stderr=${syncedRes.stderr}`);
});

await parent.test('constitution menu: grouped toc-topic/toc-subtopic hierarchy with toggles preserves exact anchor order', (t) => {
  const page = readRequired(constitutionPagePath00207, 'docs/constitution.html (constitution menu)');
  const asideMatch = page.match(/<aside\b[^>]*class=["'][^"']*\bconstitution-sidebar\b[^"']*["'][\s\S]*?<\/aside>/i);
  assert.ok(asideMatch, 'constitution page must render <aside class="constitution-sidebar"> with the grouped left menu');
  const aside = asideMatch[0];
  assert.doesNotMatch(aside, /<(?:ul|ol|li|h[1-6])(?=[\s>])/i, 'sidebar must contain zero <ul>, <ol>, <li>, or <h1>-<h6> tags');

  const groups = [];
  let current = null;
  for (const m of aside.matchAll(/<a\b[^>]*\bclass=["'][^"']*\btoc-(topic|subtopic)\b[^"']*["'][^>]*\bhref=["']#([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const entry = { id: m[2], text: decodeHtml(m[3]) };
    if (m[1].toLowerCase() === 'topic') {
      current = { topic: entry, subtopics: [] };
      groups.push(current);
    } else {
      assert.ok(current, 'a toc-subtopic link must follow a toc-topic link');
      current.subtopics.push(entry);
    }
  }
  assert.ok(groups.length > 0, 'sidebar must contain toc-group blocks with toc-topic links');
  assert.ok(aside.includes('toc-subtopic'), 'sidebar must contain toc-subtopic links');
  assert.equal((aside.match(/toc-toggle-spacer/g) || []).length, groups.filter((g) => g.subtopics.length === 0).length, 'leaf groups must use toc-toggle-spacer instead of a toggle button');

  const headings = [...page.matchAll(/<h([1-6])(?=[\s>])[^>]*\bid=["']([^"']+)["'][^>]*>([\s\S]*?)<\/h\1>/gi)]
    .map((m) => ({ level: Number(m[1]), id: m[2], text: decodeHtml(m[3].replace(/<[^>]+>/g, '')) }));
  const expectedGroups = [];
  let expectedCurrent = null;
  for (const heading of headings) {
    if (heading.level > 2) continue;
    const entry = { id: heading.id, text: heading.text };
    if (heading.level === 1) {
      expectedCurrent = { topic: entry, subtopics: [] };
      expectedGroups.push(expectedCurrent);
    } else if (expectedCurrent) {
      expectedCurrent.subtopics.push(entry);
    } else {
      expectedGroups.push({ topic: entry, subtopics: [] });
    }
  }
  assert.deepEqual(groups, expectedGroups, 'toc-topic/toc-subtopic hierarchy must match the real constitution h1/h2 headings');
  assert.equal(groups[0].topic.text, 'Product Constitution \u2014 spec-driven-workflow', 'first toc-group must be Product Constitution');
  assert.deepEqual(groups[0].subtopics.map((s) => s.text), ['Project summary', 'Project architecture', 'Areas', 'Implemented specs', 'Delivered features'], 'Product Constitution must group its five h2 subtopics');
  for (const group of groups) {
    if (group.topic.text.startsWith('Area \u2014')) {
      assert.ok(group.subtopics.length > 0, `${group.topic.text} must group its h2 subtopics`);
    }
  }

  const fragments = [...aside.matchAll(/<a\b[^>]*\bhref=["']#([^"']+)["']/gi)].map((m) => m[1]);
  assert.deepEqual(fragments, headings.map((h) => h.id), 'every sidebar anchor must match all h1-h6 ids in exact heading order with none broken, dropped, or duplicated');
  assert.equal(new Set(fragments).size, fragments.length, 'sidebar anchors must have no duplicates');

  const toggleTags = [...aside.matchAll(/<button\b[^>]*\bclass=["'][^"']*\btoc-toggle\b[^"']*["'][^>]*>/gi)].map((m) => m[0]);
  assert.ok(toggleTags.length > 0, 'sidebar groups with subtopics must carry toc-toggle buttons');
  const controls = [];
  for (const tag of toggleTags) {
    assert.match(tag, /\baria-expanded=["']true["']/, 'raw HTML toggle buttons must start aria-expanded="true" so no-JS browsers see every link');
    assert.match(tag, /\baria-label=["']Toggle subtopics for [^"']+["']/, 'toggle button must carry aria-label naming its subtopics');
    const control = tag.match(/\baria-controls=["']([^"']+)["']/i);
    assert.ok(control, 'toggle button must carry aria-controls');
    controls.push(control[1]);
  }
  const subIds = [...aside.matchAll(/\bid=["'](sub-[^"']+)["']/gi)].map((m) => m[1]);
  assert.deepEqual([...controls].sort(), [...subIds].sort(), 'every aria-controls value must resolve to an existing #sub-... element id in the sidebar');
  assert.ok(aside.includes('&minus;</button>'), 'toggle buttons must render the minus glyph in raw HTML');

  assert.match(page, /grid-template-columns:\s*260px\s+1fr/, 'desktop sidebar column must widen to 260px');
  assert.match(page, /\.toc-topic\s*\{[^}]*font-size:\s*0\.92rem[^}]*font-weight:\s*600/, 'toc-topic must be the larger bolder topic font');
  assert.match(page, /\.toc-subtopic\s*\{[^}]*font-size:\s*0\.78rem[^}]*color:\s*var\(--text-muted/, 'toc-subtopic must be the smaller muted subtopic font');
  assert.match(page, /\.toc-toggle\s*\{[^}]*width:\s*1\.25rem/, 'toc-toggle must be the compact square toggle button');
  assert.match(page, /\.toc-toggle:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--border-focus/, 'toc-toggle must have a visible focus-visible outline');
  assert.match(page, /\.toc-subtopics\[hidden\]\s*\{\s*display:\s*none/, 'hidden toc-subtopics must not render');
  assert.match(page, /\.constitution-sidebar\s*\{[^}]*\bposition:\s*sticky\b[^}]*\bmax-height:\s*calc\(100vh\b[^}]*\boverflow-y:\s*auto\b/, 'sticky sidebar rule must be preserved');

  const scriptMatch = page.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(scriptMatch, 'constitution page must carry the inline toc script before </body>');
  const script = scriptMatch[1];
  for (const needle of ['(function ()', 'setExpanded', 'expandGroupForHash', 'window.location.hash', 'hashchange', 'aria-expanded', '\\u2212']) {
    assert.ok(script.includes(needle), `inline toc JS must handle ${needle}`);
  }
  assert.match(script, /sub\.hidden\s*=\s*!expanded/, 'setExpanded must toggle sub.hidden');
  assert.match(script, /btn\.setAttribute\(['"]aria-expanded['"]/, 'setExpanded must update aria-expanded');
  assert.match(script, /addEventListener\(['"]hashchange['"]/, 'inline toc JS must auto-expand on hashchange');
  assert.ok(script.includes('hashGroup ? group === hashGroup : group === firstGroup'), 'on load the hash group stays expanded and others collapse, or the first group stays expanded with no hash');

  const fixtureRoot = makeFixtureRoot(t);
  const specsDir = path.join(fixtureRoot, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.writeFileSync(path.join(specsDir, 'constitution.md'), [
    '## Early standalone subtopic', '',
    'Early body token.', '',
    '# Fixture constitution', '',
    '## Grouped subtopic', '',
    'Grouped body token.', '',
    '# Leaf topic', '',
    'Leaf body token.', ''
  ].join('\n'), 'utf8');
  const firstRun = runGenerator(fixtureRoot);
  assert.equal(firstRun.status, 0, `generator must exit 0 on the leaf fixture: ${firstRun.stderr}`);
  const fixturePagePath = path.join(fixtureRoot, 'docs', 'constitution.html');
  const fixturePage1 = fs.readFileSync(fixturePagePath, 'utf8');
  const secondRun = runGenerator(fixtureRoot);
  assert.equal(secondRun.status, 0, `second generator run must exit 0 on the leaf fixture: ${secondRun.stderr}`);
  const fixturePage2 = fs.readFileSync(fixturePagePath, 'utf8');
  assert.equal(fixturePage2, fixturePage1, 'deterministic double-build must produce byte-identical constitution pages');

  const fixtureAside = fixturePage1.match(/<aside\b[^>]*class=["'][^"']*\bconstitution-sidebar\b[^"']*["'][\s\S]*?<\/aside>/i);
  assert.ok(fixtureAside, 'fixture page must render the constitution sidebar');
  const fixtureFragments = [...fixtureAside[0].matchAll(/<a\b[^>]*\bhref=["']#([^"']+)["']/gi)].map((m) => m[1]);
  const fixtureHeadingIds = [...fixturePage1.matchAll(/<h[1-6][^>]*\bid=["']([^"']+)["']/gi)].map((m) => m[1]);
  assert.deepEqual(fixtureFragments, fixtureHeadingIds, 'fixture sidebar anchor order must match heading ids exactly');
  const fixtureGroups = fixtureAside[0].split('<div class="toc-group"').slice(1);
  assert.equal(fixtureGroups.length, 3, 'fixture must render standalone h2, grouped h1, and leaf h1 groups');
  assert.doesNotMatch(fixtureGroups[0], /<button\b[^>]*toc-toggle/, 'a level-2 heading before any level-1 must render as a standalone top-level link without a toggle');
  assert.match(fixtureGroups[1], /<button\b[^>]*toc-toggle/, 'grouped h1 fixture must carry a toc-toggle button');
  assert.doesNotMatch(fixtureGroups[2], /<button\b[^>]*toc-toggle/, 'leaf h1 with no h2 children must omit the toc-toggle button');
  assert.match(fixtureGroups[2], /toc-topic-row--leaf/, 'leaf h1 fixture must render the leaf topic row');
  assert.match(fixtureGroups[2], /toc-toggle-spacer/, 'leaf h1 fixture must render the toggle spacer');
});

await parent.test('00573 CR-001: implemented 00573 spec is folded into the constitution ledger and rendered page', () => {
  const slug = '00573-us-573-refactor-sdw-run-sdw-config-abst';
  const constitution = readRequired(
    path.join(repoRoot, '.sdw', 'specs', 'constitution.md'), 'constitution.md (CR-001)');
  const area = readRequired(
    path.join(repoRoot, '.sdw', 'specs', 'constitution', 'area-sdw-run.md'), 'area-sdw-run.md (CR-001)');
  const page = readRequired(
    path.join(repoRoot, 'docs', 'constitution.html'), 'docs/constitution.html (CR-001)');
  assert.ok(constitution.includes(`| 00573 | ${slug} |`),
    'CR-001: constitution.md ledger must contain the 00573 row');
  assert.ok(area.includes('| 00573 |'),
    'CR-001: area-sdw-run.md ledger must contain the 00573 row');
  const countMatch = constitution.match(/delivered by (\d+) implemented specification/);
  assert.ok(countMatch && Number(countMatch[1]) >= 286,
    'CR-001: constitution.md folded count must include 00573');
  assert.ok(page.includes(slug),
    'CR-001: docs/constitution.html must render the 00573 ledger entry');
});
});
