'use strict';

// Spec 00110 (issue #148, RETRO-004): host AGENTS.md adds the website/docs
// sync and island regeneration rule. Host-only scope: no product skill
// change. The named outside producers/consumers are scripts/build-site.cjs
// (generator), docs/index.html (regenerated island), and the site tests
// (tests/sdw_site.test.cjs, tests/sdw_site_interactions.test.cjs).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..');
const agentsPath = path.join(repoRoot, 'AGENTS.md');
const generatorRel = 'scripts/build-site.cjs';
const generatorPath = path.join(repoRoot, generatorRel);
const siteTestRels = ['tests/sdw_site.test.cjs', 'tests/sdw_site_interactions.test.cjs'];

// Exact command the host rule must name; impl must use this string, not a paraphrase.
const EXACT_REGEN_COMMAND = 'node scripts/build-site.cjs';

function readAgents(label) {
  assert.ok(fs.existsSync(agentsPath), `${label}: AGENTS.md must exist at repo root`);
  return fs.readFileSync(agentsPath, 'utf8');
}

// Slice one `## <n>.` section up to the next `## <n+1>.` heading (or EOF).
function section(text, num, label) {
  const startRe = new RegExp(`^## ${num}\\.`, 'm');
  const start = text.search(startRe);
  assert.ok(start !== -1, `${label}: AGENTS.md must keep its ## ${num}. section heading`);
  const rest = text.slice(start + 1);
  const endMatch = rest.match(/^## \d+\./m);
  const end = endMatch ? start + 1 + endMatch.index : text.length;
  return text.slice(start, end);
}

function assertWebsiteSyncRule(sectionText, label) {
  assert.ok(
    sectionText.includes('docs/index.html'),
    `${label}: must name docs/index.html (website copy/island surface)`
  );
  assert.ok(
    sectionText.includes(EXACT_REGEN_COMMAND),
    `${label}: must name the exact regeneration command "${EXACT_REGEN_COMMAND}"`
  );
  assert.match(sectionText, /island/i, `${label}: must describe regenerating the skills-data island`);
  assert.match(sectionText, /regenerat/i, `${label}: must instruct regenerating the island, not hand-editing it`);
  assert.match(
    sectionText,
    /site tests|sdw_site\.test\.cjs|sdw_site_interactions\.test\.cjs/i,
    `${label}: must instruct running the site tests after regeneration`
  );
}

test('AC1: AGENTS.md section 7 (Development Lifecycle Sync) gains the website sync bullet', () => {
  const s7 = section(readAgents('AC1 section 7'), 7, 'AC1 section 7');
  assertWebsiteSyncRule(s7, 'AC1 section 7');
  // Trigger: the bullet applies when skills/docs/claims change.
  assert.match(s7, /\bskills\b/i, 'AC1 section 7: sync trigger must cover skills changes');
  assert.match(
    s7,
    /claims?|copy|prose|hero|FAQ/i,
    'AC1 section 7: sync trigger must cover docs/claims (copy) changes, not only skill cards'
  );
  assert.match(
    s7,
    /update|sync|keep[^.]{0,40}in sync/i,
    'AC1 section 7: must instruct updating/syncing docs/index.html copy'
  );
});

test('AC1: AGENTS.md section 8 (PR Checklist) gains the same website sync step', () => {
  const s8 = section(readAgents('AC1 section 8'), 8, 'AC1 section 8');
  assertWebsiteSyncRule(s8, 'AC1 section 8');
});

test('AC1: a website mention outside sections 7/8 does not satisfy the rule (section-local pin)', () => {
  const text = readAgents('AC1 section-local');
  const s7 = section(text, 7, 'AC1 section 7');
  const s8 = section(text, 8, 'AC1 section 8');
  // Exact expected fallback for each required section: the exact command string.
  assert.strictEqual(s7.includes(EXACT_REGEN_COMMAND), true, `section 7 must itself contain "${EXACT_REGEN_COMMAND}"`);
  assert.strictEqual(s8.includes(EXACT_REGEN_COMMAND), true, `section 8 must itself contain "${EXACT_REGEN_COMMAND}"`);
  // A lone docs/index.html mention without the regeneration command must fail:
  // both tokens are required in the same section (checked by the two lines above
  // against the real file; this guards against a future partial edit passing).
  assert.ok(
    !(s7.includes('docs/index.html') && !s7.includes(EXACT_REGEN_COMMAND)),
    'section 7: docs/index.html without the regeneration command is an incomplete rule'
  );
  assert.ok(
    !(s8.includes('docs/index.html') && !s8.includes(EXACT_REGEN_COMMAND)),
    'section 8: docs/index.html without the regeneration command is an incomplete rule'
  );
});

test('AC1: the named producer and site tests exist so the host command is real', () => {
  assert.ok(fs.existsSync(generatorPath), `${generatorRel} (named producer) must exist`);
  for (const rel of siteTestRels) {
    assert.ok(fs.existsSync(path.join(repoRoot, rel)), `${rel} (named site test) must exist`);
  }
  const s7 = section(readAgents('AC1 producer'), 7, 'AC1 section 7');
  assert.ok(
    s7.includes(generatorRel),
    `AC1 section 7: must point at the real generator ${generatorRel}, not an invented path`
  );
});

test('AC1: section 7 keeps its existing lifecycle sync mandates (no replacement)', () => {
  const s7 = section(readAgents('AC1 section 7 regression'), 7, 'AC1 section 7');
  for (const token of ['README.md', 'FEATURES.md', 'GLOSSARY.md', '.sdw/directory-structure.md']) {
    assert.ok(s7.includes(token), `AC1 section 7: existing sync mandate for ${token} must be preserved`);
  }
});
