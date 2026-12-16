'use strict';

// 00166 Task 4 (Test Authoring: constitution fold format independence).
// AC25: when two implemented specifications carry different body heading
// shapes, `sdw-project update` shall record identical ledger rows, area
// assignments, and `Delivered features` rows for both.
//
// Hermetic: temp directories only, local sdw-project CLI, no network or gh.
// The two project copies share the same leaf basename (`project`) so the
// generated router header is byte-comparable in addition to the three
// explicitly asserted row sets. Distinct body-only sentinel tokens prove the
// fold does not lift prose from either heading shape.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const PROJECT_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-project', 'scripts', 'sdw_project.cjs');

const PREFIX = '00001';
const SLUG = `${PREFIX}-shared-166`;
const TITLE = 'Shared delivered feature 00166';
const AREA = 'alpha-166';
const SPEC_DATE = '2026-01-01';
const CANONICAL_TOKEN = 'CANONICAL_BODY_ONLY_TOKEN_00166';
const LEGACY_TOKEN = 'LEGACY_BODY_ONLY_TOKEN_00166';

function frontmatter() {
  return [
    '---',
    `id: "${PREFIX}"`,
    `slug: ${SLUG}`,
    `title: ${JSON.stringify(TITLE)}`,
    'source: local',
    'status: implemented',
    `specDate: ${SPEC_DATE}`,
    '---',
    ''
  ].join('\n');
}

// Current canonical shape: full title as H1, plain prose, `## Implementation Plan`.
function canonicalBody(token) {
  return [
    frontmatter(),
    `# ${TITLE}`,
    '',
    `Goal: ${token} is delivered here and must not enter the constitution.`,
    '',
    '## Implementation Plan',
    '',
    '### Steps',
    '',
    '1. Deliver the shared feature.',
    '   Done when: the shared feature is observable.',
    '',
    '- AC1: The system shall expose the shared feature.',
    '',
    `- Area: ${AREA}`,
    ''
  ].join('\n');
}

// Pre-change shape: retired Part 1 / Part 2 headings plus the older
// Summary / Description / Acceptance Criteria sections. Metadata, slug,
// title, status, specDate and the `- Area:` hint are identical to canonical.
function preChangeBody(token) {
  return [
    frontmatter(),
    `# Specification — ${TITLE}`,
    '',
    '## Part 1 — For humans',
    '',
    '### Goal',
    '',
    `${token} is delivered here and must not enter the constitution.`,
    '',
    '## Part 2 — For the implementing agent',
    '',
    `## Summary`,
    '',
    `${token} legacy summary prose.`,
    '',
    '## Description',
    '',
    `- The system shall provide ${TITLE}.`,
    '',
    '## Acceptance Criteria',
    '',
    '- AC1: The system shall expose the shared feature.',
    '',
    '## Notes',
    '',
    `- Area: ${AREA}`,
    ''
  ].join('\n');
}

function makeProjectCopy(t, label) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), `00166-ac25-${label}-`));
  const root = path.join(base, 'project');
  fs.mkdirSync(root, { recursive: true });
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    constitution: { enabled: true, splitLines: 1 }
  }, null, 2) + '\n', 'utf8');
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  return {
    base, root, specsDir,
    router: path.join(specsDir, 'constitution.md'),
    areasDir: path.join(specsDir, 'constitution'),
    specFile: path.join(specsDir, `${SLUG}.md`)
  };
}

function writeSpec(p, body) {
  fs.writeFileSync(p.specFile, body, 'utf8');
}

function runUpdate(p) {
  return spawnSync(
    process.execPath,
    [PROJECT_SCRIPT, 'update', '--spec', SLUG, '--root', p.root, '--json'],
    { cwd: p.root, encoding: 'utf8' }
  );
}

function output(proc) { return `${proc.stdout || ''}${proc.stderr || ''}`; }

function parseJson(proc, label) {
  try { return JSON.parse(proc.stdout); }
  catch { assert.fail(`${label} update must emit JSON: ${output(proc)}`); }
}

// Collects the table rows under a `## <heading>` section, stopping at the
// next H2. Applied to the router plus area subfiles concatenated, so both the
// project-wide and per-area tables are captured.
function rowsUnder(text, heading) {
  const rows = [];
  let inside = false;
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === `## ${heading}`) { inside = true; continue; }
    if (inside && /^##\s/.test(line)) break;
    if (inside && /^\|/.test(line)) rows.push(line.trim());
  }
  return rows;
}

function constitutionFiles(p) {
  const files = [p.router];
  if (fs.existsSync(p.areasDir)) {
    for (const name of fs.readdirSync(p.areasDir).sort()) {
      if (/^area-[a-z0-9-]+\.md$/.test(name)) files.push(path.join(p.areasDir, name));
    }
  }
  return files;
}

function snapshot(p) {
  const files = constitutionFiles(p);
  const allText = files.map((file) => fs.readFileSync(file, 'utf8')).join('\n');
  return {
    files: files.map((file) => path.basename(file)).sort(),
    allText,
    ledgerRows: rowsUnder(allText, 'Implemented specs'),
    areaRows: rowsUnder(allText, 'Areas'),
    deliveredRows: rowsUnder(allText, 'Delivered features')
  };
}

// --- AC25: two body shapes, one delivered feature and area ----------------

test('AC25: canonical and pre-change body shapes fold to identical ledger, area assignment, and Delivered features rows', (t) => {
  const canonical = makeProjectCopy(t, 'canonical');
  const legacy = makeProjectCopy(t, 'legacy');
  writeSpec(canonical, canonicalBody(CANONICAL_TOKEN));
  writeSpec(legacy, preChangeBody(LEGACY_TOKEN));

  const runA = runUpdate(canonical);
  const runB = runUpdate(legacy);
  assert.equal(runA.status, 0, `canonical update must exit 0: ${output(runA)}`);
  assert.equal(runB.status, 0, `pre-change update must exit 0: ${output(runB)}`);

  const jsonA = parseJson(runA, 'canonical');
  const jsonB = parseJson(runB, 'pre-change');
  assert.equal(jsonA.code, 0, `canonical update result code: ${output(runA)}`);
  assert.equal(jsonB.code, 0, `pre-change update result code: ${output(runB)}`);
  assert.ok(jsonA.written.includes('.sdw/specs/constitution.md'), 'canonical fold wrote the constitution router');
  assert.deepEqual(jsonA.written, jsonB.written, 'the written path set is body-shape independent');
  assert.ok(jsonA.warnings.includes(`current-state-missing: ${AREA}`), 'canonical fold writes no derived prose');
  assert.ok(jsonB.warnings.includes(`current-state-missing: ${AREA}`), 'pre-change fold writes no derived prose');

  const a = snapshot(canonical);
  const b = snapshot(legacy);

  // Non-vacuous baseline: the three artifacts exist and carry the shared
  // feature in both projects, so equality is not equality of empty sets.
  assert.deepEqual(a.files, ['area-alpha-166.md', 'constitution.md'], 'canonical fold produced the router and one area subfile');
  assert.deepEqual(b.files, a.files, 'pre-change fold produced the same layout');
  assert.ok(a.ledgerRows.length >= 2, 'canonical ledger has a header and a spec row');
  assert.ok(b.ledgerRows.length >= 2, 'pre-change ledger has a header and a spec row');
  assert.ok(a.areaRows.length >= 2, 'canonical area table has a header and one area row');
  assert.ok(a.deliveredRows.length >= 2, 'canonical Delivered features has a header and one spec row');
  assert.ok(
    a.ledgerRows.some((row) => row.includes(PREFIX) && row.includes(SLUG) && row.includes(TITLE) && row.includes(AREA)),
    `canonical ledger row records prefix/slug/title/area: ${JSON.stringify(a.ledgerRows)}`
  );
  assert.ok(
    a.areaRows.some((row) => row.includes(AREA)),
    `canonical area assignment row is present: ${JSON.stringify(a.areaRows)}`
  );
  assert.ok(
    a.deliveredRows.some((row) => row.includes(SLUG) && row.includes(TITLE)),
    `canonical Delivered features row records the shared feature: ${JSON.stringify(a.deliveredRows)}`
  );

  // AC25 core: identical fold artifacts despite different body heading shapes.
  assert.deepEqual(a.ledgerRows, b.ledgerRows, 'ledger rows are identical for both body shapes');
  assert.deepEqual(a.areaRows, b.areaRows, 'area assignments are identical for both body shapes');
  assert.deepEqual(a.deliveredRows, b.deliveredRows, 'Delivered features rows are identical for both body shapes');
  assert.equal(a.allText, b.allText, 'the generated constitution is byte-identical for both body shapes');

  // Body prose is agent-authored: distinctive tokens from either shape do not leak.
  assert.ok(!a.allText.includes(CANONICAL_TOKEN), 'canonical body prose did not enter the constitution');
  assert.ok(!b.allText.includes(LEGACY_TOKEN), 'pre-change body prose did not enter the constitution');
});

// --- AC25 repeated attempt: swapping the body shape after a fold ----------

test('AC25: re-running update after swapping the body shape leaves the fold artifacts unchanged', (t) => {
  const p = makeProjectCopy(t, 'swap');
  writeSpec(p, canonicalBody(CANONICAL_TOKEN));

  const first = runUpdate(p);
  assert.equal(first.status, 0, `first update must exit 0: ${output(first)}`);
  assert.equal(parseJson(first, 'first').code, 0, 'first fold succeeded');
  const before = snapshot(p);

  // Same metadata and area hint, different heading shape: a second update is
  // a fresh attempt over an already-folded constitution.
  writeSpec(p, preChangeBody(LEGACY_TOKEN));
  const second = runUpdate(p);
  assert.equal(second.status, 0, `second update must exit 0: ${output(second)}`);
  const secondJson = parseJson(second, 'second');
  assert.equal(secondJson.code, 0, 'second fold succeeded');
  assert.deepEqual(secondJson.written, [], 'a re-fold after a body-only change writes nothing');

  const after = snapshot(p);
  assert.deepEqual(after.ledgerRows, before.ledgerRows, 'ledger rows stay identical after the body-shape swap');
  assert.deepEqual(after.areaRows, before.areaRows, 'area assignments stay identical after the body-shape swap');
  assert.deepEqual(after.deliveredRows, before.deliveredRows, 'Delivered features rows stay identical after the body-shape swap');
  assert.ok(!after.allText.includes(LEGACY_TOKEN), 'the swapped pre-change prose did not enter the constitution');
});
