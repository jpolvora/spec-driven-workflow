'use strict';

// 00149 AC8/AC9/AC10 (Test Authoring: Consumers — sdw-run & sdw-project).
// Pinned headings match tasks 1-2 exactly:
// Area 1 human prose on top, Area 2 executor brief below, one file.
// TDD RED: no consumer is area-aware yet, so every area-specific assertion
// below fails until the feature lands. Failing here is the point: each red
// test pins the exact fallback the fix must produce.
//
// Coverage map for the stateful/adversarial requirements:
// - multi-attempt: bootstrap twice stays byte-identical with markers folded
//   exactly once; mixed legacy+dual registry folded twice keeps one
//   Delivered-features row per spec (Notes negative scenario).
// - failure-after-completion: constitution content is a pure function of the
//   specs; a second fold never appends history as detail.
// - read-only inputs: spec files stay byte-identical across folds.
// - legacy predating markers: legacy single-layer specs read exactly as
//   today in derivation, refinement, judge, reviewer, fold, and check.
// Consumer derivation (outside validate_spec.cjs / spec_creator.cjs /
// spec_standard.md): spec_derivation (isAgentReadySpec/deriveAgentSpec),
// spec_grilling (generateRefinementBlueprint), dag_planner
// (parseAcceptanceCriteria), score_evaluator (buildJudgePrompt),
// review_evaluator (buildReviewerPrompt), and the sdw-project CLI
// (bootstrap/check over a temp project).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const derivation = require('../skills/sdw-run/scripts/spec_derivation.cjs');
const grilling = require('../skills/sdw-run/scripts/spec_grilling.cjs');
const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');
const project = require('../skills/sdw-project/scripts/sdw_project.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const PROJECT_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-project', 'scripts', 'sdw_project.cjs');

const AREA1 = '## Part 1 — For humans';
const AREA2 = '## Part 2 — For the implementing agent';

const FALLBACK_APPROACH = 'Implement canonical architecture conforming strictly to specification acceptance criteria.';
const FALLBACK_TEST_PLAN = 'Execute native automated test suite verifying all acceptance criteria and negative failure scenarios.';

function frontmatter(slug) {
  return `---\nid: "225"\nslug: ${slug}\ntitle: "Dual layer fixture"\nsource: local\nstatus: draft\nspecDate: 2026-12-15\n---`;
}

// --- AC8 fixture: run consumption ----------------------------------------

function dualRunContent() {
  return `${frontmatter('00149-dualc8')}\n# Specification — Dual layer run fixture\n\n${AREA1}\n\nGoal: DUALC8_GOAL decide dual-layer run consumption from Area 2 in minutes.\n\nWhy: one hierarchy serving two opposite readers taxes both.\n\nUser-visible change: reviewers read plain prose while executors read Area 2.\n\nScope: new and rewritten specs on explicit request.\n\nOut of scope: forced migration of existing specs.\n\nHuman-owned decisions: exact area headings and Area 2 granularity floor.\n\n${AREA2}\n\n### Steps\n\n1. Treat Area 2 as the primary execution brief for dual-layer specs.\n   Done when: derivation reports derivationNeeded false for the fixture.\n2. Read Area 1 as goal and context without re-planning from it.\n   Done when: the refinement blueprint carries the DUALC8_GOAL sentence as its approach.\n\nExact files and symbols: skills/sdw-run/scripts/spec_derivation.cjs \`isAgentReadySpec()\`, skills/sdw-run/scripts/spec_grilling.cjs \`generateRefinementBlueprint()\`.\n\n### Acceptance Criteria\n\n- AC8: When sdw-run consumes a dual-layer specification, the system shall DUALC8_ACCEPT treat Area 2 as the primary execution brief with Area 1 as goal and context.\n\n### Invariants & Edge Cases\n\n- Producers: sdw-spec authoring; consumers: sdw-run derivation, refinement, dispatch, judge, reviewer.\n- Ordering keys: area order in the file is the format-detection key.\n- Legacy data: pre-change single-layer specs read exactly as today.\n- Multi-attempt sequences: repeated derivation checks report the same verdict.\n\n### Negative scenarios\n\n- DUALC8_NEG A dual-layer brief must never be re-derived from Area 1 prose.\n\n### Validation commands\n\n- \`node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>\`\n`;
}

function legacyRunContent() {
  return `${frontmatter('00149-legacy-run')}\n# Specification — Legacy run fixture\n\n## Description\n\nLegacy prose body.\n\n### Design Intent\n\nLegacy design intent sentence.\n\n## Acceptance Criteria\n\n- AC1: The system shall keep legacy specs valid.\n\n## Notes\n\nNone.\n\n## Out of Scope\n\n| Feature | Reason |\n|---|---|\n| Extra | Out of scope |\n\n## Assumptions & Open Questions\n\n| Assumption | Chosen default | Rationale | Confirmed |\n|---|---|---|---|\n| Default | Value | Sound rationale | y |\n\n## Definition of Ready (DoR)\n\nReady.\n\n## Validation & Observation Notes\n\n### Telemetry & Observable Signals\n\n- Signals\n\n### Negative & Failing Test Scenarios\n\n- Rejection of invalid input\n`;
}

// --- AC8: sdw-run treats Area 2 as the primary execution brief -------------

test('00149 AC8: derivation passes a dual-layer spec through instead of re-deriving it', () => {
  const content = dualRunContent();
  const derived = derivation.deriveAgentSpec(content, { slug: '00149-dualc8' });
  assert.equal(derived.derivationNeeded, false, 'dual-layer Area 2 is already the executor brief (exact fallback false)');
  assert.equal(derived.specContent, content, 'pass-through keeps the dual-layer spec byte-identical');
});

test('00149 AC8: a dual-layer spec with Area 2 EARS criteria is agent-ready', () => {
  assert.equal(derivation.isAgentReadySpec(dualRunContent()), true, 'dual-layer spec must read exactly agent-ready');
});

test('00149 AC8: refinement reads Area 1 as goal/context and Area 2 as the primary brief', () => {
  const blueprint = grilling.generateRefinementBlueprint(dualRunContent());
  assert.notEqual(blueprint.architecturalApproach, FALLBACK_APPROACH, 'approach must not be the canonical fallback');
  assert.ok(
    blueprint.architecturalApproach.includes('DUALC8_GOAL'),
    `approach carries the Area 1 goal sentence, got: ${blueprint.architecturalApproach}`
  );
  assert.notEqual(blueprint.testPlan, FALLBACK_TEST_PLAN, 'test plan must not be the generic fallback');
  assert.ok(
    String(blueprint.testPlan).includes('DUALC8_NEG'),
    `test plan carries the Area 2 negative scenario, got: ${blueprint.testPlan}`
  );
});

test('00149 AC8 legacy: single-layer specs read exactly as today across derivation and refinement', () => {
  const legacy = legacyRunContent();
  assert.equal(derivation.isAgentReadySpec(legacy), true, 'ready legacy spec stays agent-ready');
  const derived = derivation.deriveAgentSpec(legacy, { slug: '00149-legacy-run' });
  assert.equal(derived.derivationNeeded, false, 'ready legacy spec is not re-derived');
  const plain = derivation.deriveAgentSpec('Just some human idea text without structure.', { slug: 'idea' });
  assert.equal(plain.derivationNeeded, true, 'unstructured human text still derives (exact fallback true)');
  const blueprint = grilling.generateRefinementBlueprint(legacy);
  assert.equal(
    blueprint.architecturalApproach,
    'Legacy design intent sentence.',
    'legacy approach still comes from Design Intent'
  );
});

test('00149 AC8: judge stays fenced to the Area 2 acceptance criteria', () => {
  const acs = dagPlanner.parseAcceptanceCriteria(dualRunContent());
  assert.deepEqual(
    acs.map((ac) => ac.id),
    ['AC8'],
    'consumed criteria are exactly the Area 2 ACs'
  );
  assert.ok(acs[0].text.includes('DUALC8_ACCEPT'), 'consumed criterion carries the Area 2 marker');
  const bundle = scoreEvaluator.buildJudgePrompt({
    slug: '00149-dualc8',
    acs,
    diff: { text: '+ // dual change', bytes: 16, truncated: false, files: ['src/dual/area9.cjs'] },
    criticity: 'strict',
    judge: {}
  });
  assert.ok(bundle.prompt.includes('AC8'), 'judge prompt inlines the Area 2 criterion');
  assert.ok(bundle.prompt.includes('DUALC8_ACCEPT'), 'judge prompt carries the Area 2 marker');
  assert.ok(!bundle.prompt.includes('DUALC8_GOAL'), 'judge prompt never leaks Area 1 goal prose');
});

test('00149 AC8: reviewer stays fenced and no format check blocks a run', () => {
  const acs = dagPlanner.parseAcceptanceCriteria(dualRunContent());
  const out = reviewEvaluator.buildReviewerPrompt({
    slug: '00149-dualc8',
    runId: 'run-test',
    acs,
    diff: { files: ['src/dual/area9.cjs'], bytes: 16, text: '+ // dual change' },
    touchedFiles: ['src/dual/area9.cjs']
  });
  const promptText = typeof out === 'string' ? out : out.prompt;
  assert.ok(promptText.includes('AC8'), 'reviewer brief inlines the Area 2 criterion');
  assert.ok(!promptText.includes('DUALC8_GOAL'), 'reviewer brief never leaks Area 1 goal prose');
  const partial = '# Note\n\n## Part 1 - For humans\n\nSome human text without structure.';
  let verdict;
  assert.doesNotThrow(() => {
    verdict = derivation.deriveAgentSpec(partial, { slug: 'partial' });
  }, 'a near-miss area marker must never throw inside derivation');
  assert.equal(verdict.derivationNeeded, true, 'unready content still derives (exact fallback true)');
});

// --- AC9/AC10 fixtures: constitution fold over a temp project -------------

function makeProject(t, label) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-constitution-149-${label}-`));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.writeFileSync(
    path.join(root, '.sdw', 'config.json'),
    JSON.stringify({ specsDir: '{projectRoot}/.sdw/specs', constitution: { enabled: true, splitLines: 10 } }, null, 2) + '\n',
    'utf8'
  );
  return { root, specsDir };
}

function runProject(root, subcommand, args = []) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return spawnSync(process.execPath, [PROJECT_SCRIPT, subcommand, '--root', root, ...args], {
    cwd: root,
    encoding: 'utf8',
    env
  });
}

function output(proc) {
  return `${proc.stdout || ''}${proc.stderr || ''}`;
}

function writeSpecFile(specsDir, slug, content) {
  fs.writeFileSync(path.join(specsDir, `${slug}.md`), content, 'utf8');
}

function writeRegistry(specsDir, rows) {
  const lines = [
    '# Specification Index',
    '',
    '## Specifications',
    '',
    '| Prefix | Slug | Title | Status | Priority | Source | Spec Date | Validation | Archival Date |',
    '|---|---|---|---|---|---|---|---|---|',
    ...rows.map((row) => `| ${row.prefix} | ${row.slug} | ${row.title} | ${row.status} | medium | local | ${row.specDate} | PASS | - |`),
    ''
  ];
  fs.writeFileSync(path.join(specsDir, 'index.specs.md'), lines.join('\n'), 'utf8');
}

function dualFoldBody() {
  return `# Specification — Dual fold area service\n\n${AREA1}\n\nGoal: DUALFOLD9_GOAL decide dual-layer constitution folding from Area 1 in minutes.\n\nWhy: one hierarchy serving two opposite readers taxes both.\n\nUser-visible change: DUALFOLD9_FEATURE ships the readable feature summary reviewers decide from.\n\nScope: new and rewritten specs on explicit request.\n\nOut of scope: forced migration of existing specs.\n\nBusiness rule: DUALFOLD9_RULE the newest implemented specification wins current state across formats.\n\nHuman-owned decisions: exact area headings and Area 2 granularity floor.\n\n${AREA2}\n\n- Area: dualfold\n\n### Steps\n\n1. Fold Area 1 prose into the readable layer once.\n   Done when: the fold carries DUALFOLD9_GOAL under Current state.\n2. Fold Area 2 detail into reconstructive sections once.\n   Done when: Requirements carry DUALFOLD9_ACCEPT and Target files name \`src/dual/area9.cjs\`.\n\n### Target Files\n\n- \`src/dual/area9.cjs\` delivers the folded dual-layer record.\n\n### Acceptance Criteria\n\n- AC9: When sdw-project folds an implemented dual-layer specification, the system shall DUALFOLD9_ACCEPT detail Current state from Area 1 and reconstructive sections from Area 2 once.\n\n### Invariants & Edge Cases\n\n- Producers: sdw-spec authoring; consumers: sdw-project fold and check.\n- Ordering keys: newest implemented specification wins current state across formats.\n- Legacy data: pre-change single-layer specs validate exactly as today.\n- Multi-attempt and failure-after-success sequences: repeated folds keep one entry per marker and never rewrite history as detail.\n\n### Negative scenarios\n\n- A dual-layer fold must not duplicate entries or reference original spec files.\n\n### Validation commands\n\n- \`node skills/sdw-project/scripts/sdw_project.cjs check --root <tmp>\` validates the fold with no drift.\n`;
}

function dualFoldContent() {
  return `---\nid: "00149"\nslug: 00149-dualfold-nine\ntitle: "Dual fold area service"\nsource: local\nstatus: implemented\nspecDate: 2026-12-15\n---\n\n${dualFoldBody()}`;
}

function legacyFoldContent() {
  return `---\nid: "00140"\nslug: 00140-legacyfold-nine\ntitle: "Legacy fold area service"\nsource: local\nstatus: implemented\nspecDate: 2026-01-01\n---\n\n# Specification — Legacy fold area service\n\n## Summary\n\nLEGACY10_SUMMARY Legacy store keeps per-account records available to the product.\n\n## Acceptance Criteria\n\n- AC1: The system shall keep legacy records available.\n\n## Notes\n\n- Area: dualfold\n`;
}

function writeDualCode(root) {
  const file = path.join(root, 'src', 'dual', 'area9.cjs');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(
    file,
    `'use strict';\n\n// Delivered code for the dual-layer fold fixture.\n// Validate with: node skills/sdw-project/scripts/sdw_project.cjs check --root <tmp>\n// Authoring gate: node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>\n\nfunction foldDualArea9(record) {\n  return { record, folded: true };\n}\n\nmodule.exports = { foldDualArea9 };\n`,
    'utf8'
  );
}

function constitutionFiles(specsDir) {
  const files = [];
  const router = path.join(specsDir, 'constitution.md');
  if (fs.existsSync(router)) files.push(router);
  const areasDir = path.join(specsDir, 'constitution');
  if (fs.existsSync(areasDir)) {
    for (const name of fs.readdirSync(areasDir).sort()) {
      if (/^area-[a-z0-9-]+\.md$/.test(name)) files.push(path.join(areasDir, name));
    }
  }
  return files;
}

function constitutionText(specsDir) {
  return constitutionFiles(specsDir).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
}

// Descriptive content excludes history rows (ledger / Delivered features)
// which may legally retain spec slugs/titles.
function descriptiveText(specsDir) {
  return constitutionText(specsDir)
    .split(/\r?\n/)
    .filter((line) => !/^\|\s*\d+(?:\s*\|.*)?$/.test(line) && !/^\|\s*\d{5}\s*\|/.test(line))
    .join('\n');
}

function countOccurrences(text, marker) {
  return text.split(marker).length - 1;
}

function sectionText(full, heading) {
  const start = full.indexOf(heading);
  if (start < 0) return null;
  const after = full.slice(start + heading.length);
  const end = after.search(/\n## |\n<!-- \/sdw-constitution:managed -->/);
  return end < 0 ? after : after.slice(0, end);
}

// --- AC9: fold Area 1 and Area 2 each once ----------------------------------

test('00149 AC9: bootstrap details Current state and business-rule and feature detail from Area 1 once', (t) => {
  const { root, specsDir } = makeProject(t, 'ac9-area1');
  writeSpecFile(specsDir, '00149-dualfold-nine', dualFoldContent());
  writeRegistry(specsDir, [
    { prefix: '00149', slug: '00149-dualfold-nine', title: 'Dual fold area service', status: 'completed', specDate: '2026-12-15' }
  ]);
  writeDualCode(root);

  const result = runProject(root, 'bootstrap');
  assert.equal(result.status, 0, `bootstrap must exit 0: ${output(result)}`);

  const descriptive = descriptiveText(specsDir);
  assert.ok(descriptive.includes('DUALFOLD9_GOAL'), 'Current-state prose carries the Area 1 goal marker');
  const business = sectionText(constitutionText(specsDir), '## Business rules');
  assert.ok(business && business.includes('DUALFOLD9_RULE'), 'Business rules carry the Area 1 rule marker');
  const features = sectionText(constitutionText(specsDir), '## Features / behavior');
  assert.ok(features && features.includes('DUALFOLD9_FEATURE'), 'Features carry the Area 1 feature marker');
  for (const marker of ['DUALFOLD9_GOAL', 'DUALFOLD9_RULE', 'DUALFOLD9_FEATURE']) {
    assert.equal(countOccurrences(descriptive, marker), 1, `${marker} is folded exactly once`);
  }
  assert.ok(!/\b\d{5}-[a-z0-9-]+\.md\b/.test(descriptive), 'no folded entry references an original spec file');
  assert.ok(!/index\.specs\.md/.test(descriptive), 'no folded entry references the registry file');
});

test('00149 AC9: bootstrap folds the reconstructive sections from Area 2 once', (t) => {
  const { root, specsDir } = makeProject(t, 'ac9-area2');
  writeSpecFile(specsDir, '00149-dualfold-nine', dualFoldContent());
  writeRegistry(specsDir, [
    { prefix: '00149', slug: '00149-dualfold-nine', title: 'Dual fold area service', status: 'completed', specDate: '2026-12-15' }
  ]);
  writeDualCode(root);

  const result = runProject(root, 'bootstrap');
  assert.equal(result.status, 0, `bootstrap must exit 0: ${output(result)}`);

  const full = constitutionText(specsDir);
  const descriptive = descriptiveText(specsDir);
  const acceptance = sectionText(full, '## Acceptance criteria');
  assert.ok(acceptance && acceptance.includes('DUALFOLD9_ACCEPT'), 'Acceptance criteria carry the Area 2 EARS marker');
  const targets = sectionText(full, '## Target files');
  assert.ok(targets && targets.includes('src/dual/area9.cjs'), 'Target files name the Area 2 file once');
  for (const marker of ['DUALFOLD9_ACCEPT', 'src/dual/area9.cjs']) {
    assert.equal(countOccurrences(descriptive, marker), 1, `${marker} is folded exactly once`);
  }
  const delivered = sectionText(full, '## Delivered features');
  assert.ok(delivered, 'Delivered features section exists');
  assert.equal(countOccurrences(delivered, '00149-dualfold-nine'), 1, 'one Delivered features row for the specification');
});

test('00149 AC9: repeated folds stay deterministic, keep one entry, and leave specs read-only', (t) => {
  const { root, specsDir } = makeProject(t, 'ac9-repeat');
  const specFile = path.join(specsDir, '00149-dualfold-nine.md');
  writeSpecFile(specsDir, '00149-dualfold-nine', dualFoldContent());
  writeRegistry(specsDir, [
    { prefix: '00149', slug: '00149-dualfold-nine', title: 'Dual fold area service', status: 'completed', specDate: '2026-12-15' }
  ]);
  writeDualCode(root);
  const before = fs.readFileSync(specFile, 'utf8');

  const first = runProject(root, 'bootstrap');
  assert.equal(first.status, 0, `first bootstrap exits 0: ${output(first)}`);
  const once = constitutionText(specsDir);
  const second = runProject(root, 'bootstrap');
  assert.equal(second.status, 0, `second bootstrap exits 0: ${output(second)}`);
  assert.equal(constitutionText(specsDir), once, 'a repeated fold is byte-identical (failure-after-success safe)');
  const descriptive = descriptiveText(specsDir);
  for (const marker of ['DUALFOLD9_GOAL', 'DUALFOLD9_RULE', 'DUALFOLD9_FEATURE', 'DUALFOLD9_ACCEPT', 'src/dual/area9.cjs']) {
    assert.equal(countOccurrences(descriptive, marker), 1, `${marker} is still folded exactly once`);
  }
  assert.equal(fs.readFileSync(specFile, 'utf8'), before, 'fold inputs stay read-only');
});

// --- AC10: check over a dual-layer and mixed-format registry ----------------

test('00149 AC10 unit: detail extraction folds dual-layer content for check', () => {
  const detail = project.extractSpecDetail(dualFoldContent());
  assert.ok(
    detail.acceptance.some((item) => item.includes('DUALFOLD9_ACCEPT')),
    `acceptance folds the Area 2 EARS marker, got: ${JSON.stringify(detail.acceptance)}`
  );
  assert.ok(
    detail.targets.includes('src/dual/area9.cjs'),
    `targets fold the Area 2 file, got: ${JSON.stringify(detail.targets)}`
  );
  assert.ok(
    detail.businessRules.some((item) => item.includes('DUALFOLD9_RULE')),
    `business rules fold the Area 1 rule marker, got: ${JSON.stringify(detail.businessRules)}`
  );
  assert.ok(
    detail.features.some((item) => item.includes('DUALFOLD9_FEATURE')),
    `features fold the Area 1 feature marker, got: ${JSON.stringify(detail.features)}`
  );
});

test('00149 AC10: mixed registry supersedes across formats with one row per spec and a clean check', (t) => {
  const { root, specsDir } = makeProject(t, 'ac10-mixed');
  writeSpecFile(specsDir, '00140-legacyfold-nine', legacyFoldContent());
  writeSpecFile(specsDir, '00149-dualfold-nine', dualFoldContent());
  writeRegistry(specsDir, [
    { prefix: '00140', slug: '00140-legacyfold-nine', title: 'Legacy fold area service', status: 'completed', specDate: '2026-01-01' },
    { prefix: '00149', slug: '00149-dualfold-nine', title: 'Dual fold area service', status: 'completed', specDate: '2026-12-15' }
  ]);
  writeDualCode(root);

  const folded = runProject(root, 'bootstrap');
  assert.equal(folded.status, 0, `bootstrap exits 0: ${output(folded)}`);
  const refolded = runProject(root, 'bootstrap');
  assert.equal(refolded.status, 0, `second fold exits 0: ${output(refolded)}`);

  const full = constitutionText(specsDir);
  const current = sectionText(full, '## Current state');
  assert.ok(current && current.includes('DUALFOLD9_GOAL'), 'newest dual-layer spec wins Current state across formats');
  assert.ok(!current.includes('LEGACY10_SUMMARY'), 'superseded legacy summary is rewritten out of Current state');
  const delivered = sectionText(full, '## Delivered features');
  assert.ok(delivered, 'Delivered features section exists');
  assert.equal(countOccurrences(delivered, '00140-legacyfold-nine'), 1, 'one Delivered features row for the legacy spec');
  assert.equal(countOccurrences(delivered, '00149-dualfold-nine'), 1, 'one Delivered features row for the dual-layer spec');

  const checked = runProject(root, 'check', ['--json']);
  assert.equal(checked.status, 0, `check exits 0: ${output(checked)}`);
  const parsed = JSON.parse(checked.stdout);
  assert.equal(parsed.code, 0, 'check reports code 0 over the mixed registry');
  const spurious = (parsed.warnings || []).filter((w) => /missing/i.test(w) && /business rule|features\/behavior/i.test(w));
  assert.deepEqual(spurious, [], 'no spurious missing-section warnings for dual-layer detail');
});

test('00149 AC10 legacy: a legacy-only registry keeps its Summary-lead Current state and a clean check', (t) => {
  const { root, specsDir } = makeProject(t, 'ac10-legacy');
  writeSpecFile(specsDir, '00140-legacyfold-nine', legacyFoldContent());
  writeRegistry(specsDir, [
    { prefix: '00140', slug: '00140-legacyfold-nine', title: 'Legacy fold area service', status: 'completed', specDate: '2026-01-01' }
  ]);

  const folded = runProject(root, 'bootstrap');
  assert.equal(folded.status, 0, `bootstrap exits 0: ${output(folded)}`);
  const current = sectionText(constitutionText(specsDir), '## Current state');
  assert.ok(current && current.includes('LEGACY10_SUMMARY'), 'legacy Current state still leads with the Summary paragraph');
  const checked = runProject(root, 'check');
  assert.equal(checked.status, 0, `check exits 0: ${output(checked)}`);
});
