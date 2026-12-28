'use strict';

// Spec 00072 — priority ordering. Covers AC1..AC15.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const { validate, validateFile, normalizePriority, SPEC_PRIORITIES, DEFAULT_PRIORITY } = require('../skills/sdw-spec/scripts/validate_spec.cjs');
const { initIndex, readIndex, registerSpec, writeIndex, listIndex } = require('../skills/sdw-spec/scripts/spec_index.cjs');
const { syncIndex } = require('../skills/sdw-spec/scripts/spec_sync.cjs');

const CLI = path.join(__dirname, '..', 'skills', 'sdw-spec', 'scripts', 'sdw_spec.cjs');
const { canonicalSpec } = require('./fixtures/canonical_spec.cjs');
const REPO_ROOT = path.join(__dirname, '..');

// The four specifications that already carried `priority: high` before the
// field was validated (AC13, AC14). Resolved from disk by prefix so the test
// never spells the retired skill name that one of the slugs contains.
const EXISTING_HIGH_PREFIXES = ['00059', '00063', '00069', '00070'];

function existingHighSpecs() {
  const specsDir = path.join(REPO_ROOT, '.sdw', 'specs');
  return EXISTING_HIGH_PREFIXES.map((prefix) =>
    fs.readdirSync(specsDir).find((name) => name.startsWith(`${prefix}-`) && name.endsWith('.md')));
}

function setupWorkspace() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-spec-priority-'));
  const sdwDir = path.join(tmpDir, '.sdw');
  const specsDir = path.join(sdwDir, 'specs');
  const stateDir = path.join(sdwDir, 'state');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.mkdirSync(stateDir, { recursive: true });
  fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    stateDir: '{projectRoot}/.sdw/state'
  }, null, 2), 'utf8');
  return { tmpDir, specsDir, stateDir };
}

function specText(slug, priority) {
  return canonicalSpec({
    id: null,
    slug,
    title: slug,
    source: 'local',
    status: 'draft',
    priority: priority === null || priority === undefined ? undefined : priority,
    acs: ['The system shall expose a priority rank.'],
  });
}

test('AC1: validator accepts low, mid, high, and urgent', async (t) => {
  for (const priority of ['low', 'mid', 'high', 'urgent']) {
    const result = validate(specText('00001-priority-fixture', priority));
    assert.equal(result.ok, true, `${priority} must validate: ${JSON.stringify(result.errors)}`);
  }

  await t.test('00459 AC1: validator accepts closed four-level scale low, mid, high, and urgent', () => {
    for (const priority of ['low', 'mid', 'high', 'urgent']) {
      const result = validate(specText('00001-priority-fixture', priority));
      assert.equal(result.ok, true, `${priority} must validate: ${JSON.stringify(result.errors)}`);
    }
    assert.deepEqual([...SPEC_PRIORITIES].sort(), ['high', 'low', 'mid', 'urgent']);
    assert.equal(DEFAULT_PRIORITY, 'mid');
  });
});

test('AC2: an absent priority validates and reads as mid', async (t) => {
  const result = validate(specText('00001-priority-fixture', null));
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  assert.equal(normalizePriority(undefined), 'mid');
  assert.equal(normalizePriority(''), 'mid');

  const { tmpDir, specsDir } = setupWorkspace();
  try {
    fs.writeFileSync(path.join(specsDir, '00001-priority-fixture.md'), specText('00001-priority-fixture', null));
    initIndex({ root: tmpDir });
    const { entries } = readIndex({ root: tmpDir });
    assert.equal(entries[0].priority, 'mid');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  await t.test('00459 AC1 & NS1: absent priority validates and normalizes to mid', () => {
    const absent = validate(specText('00001-priority-fixture', null));
    assert.equal(absent.ok, true, JSON.stringify(absent.errors));
    assert.equal(normalizePriority(undefined), 'mid');
    assert.equal(normalizePriority(null), 'mid');
    assert.equal(normalizePriority(''), 'mid');
    assert.equal(normalizePriority('   '), 'mid');

    const ws = setupWorkspace();
    try {
      fs.writeFileSync(path.join(ws.specsDir, '00001-priority-fixture.md'), specText('00001-priority-fixture', null));
      initIndex({ root: ws.tmpDir });
      const { entries } = readIndex({ root: ws.tmpDir });
      assert.equal(entries[0].priority, 'mid');
    } finally {
      fs.rmSync(ws.tmpDir, { recursive: true, force: true });
    }
  });
});

test('AC2: a legacy registry without a Priority column parses every row as mid', async (t) => {
  const { tmpDir } = setupWorkspace();
  try {
    const legacy = `# Specification Index\n\n## Specifications\n\n` +
      `| Prefix | Slug | Title | Status | Source | Spec Date | Validation | Archival Date |\n` +
      `|---|---|---|---|---|---|---|---|\n` +
      `| 00001 | 00001-legacy | Legacy | pending | local | 2026-10-19 | PASS | - |\n`;
    fs.writeFileSync(path.join(tmpDir, '.sdw', 'specs', 'index.specs.md'), legacy, 'utf8');
    const { entries } = readIndex({ root: tmpDir });
    assert.equal(entries.length, 1);
    assert.equal(entries[0].priority, 'mid');
    assert.equal(entries[0].status, 'pending');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  await t.test('00459 AC1: legacy registry without a Priority column parses every row as mid', () => {
    const ws = setupWorkspace();
    try {
      const legacy = `# Specification Index\n\n## Specifications\n\n` +
        `| Prefix | Slug | Title | Status | Source | Spec Date | Validation | Archival Date |\n` +
        `|---|---|---|---|---|---|---|---|\n` +
        `| 00001 | 00001-legacy | Legacy | pending | local | 2026-10-19 | PASS | - |\n`;
      fs.writeFileSync(path.join(ws.tmpDir, '.sdw', 'specs', 'index.specs.md'), legacy, 'utf8');
      const { entries } = readIndex({ root: ws.tmpDir });
      assert.equal(entries.length, 1);
      assert.equal(entries[0].priority, 'mid');
      assert.equal(entries[0].status, 'pending');
    } finally {
      fs.rmSync(ws.tmpDir, { recursive: true, force: true });
    }
  });
});

test('AC3: an unknown priority fails validation and names the allowed values', async (t) => {
  for (const unknown of ['critical', 'medium']) {
    const result = validate(specText('00001-priority-fixture', unknown));
    assert.equal(result.ok, false, `"${unknown}" must fail validation`);
    const finding = result.errors.find((error) => error.code === 'priority');
    assert.ok(finding, `priority finding present for "${unknown}"`);
    assert.match(finding.message, /\blow\b/);
    assert.match(finding.message, /\bmid\b/);
    assert.match(finding.message, /\bhigh\b/);
    assert.match(finding.message, /\burgent\b/);
    assert.doesNotMatch(finding.message, /\bmedium\b/);
  }

  await t.test('00459 AC1 & NS1: priority critical and medium fail validation naming low, mid, high, and urgent', () => {
    for (const invalid of ['critical', 'medium']) {
      const invalidResult = validate(specText('00001-priority-fixture', invalid));
      assert.equal(invalidResult.ok, false, `priority "${invalid}" must fail validation`);
      const priorityFinding = invalidResult.errors.find((error) => error.code === 'priority');
      assert.ok(priorityFinding, `priority finding must be present for "${invalid}"`);
      for (const allowed of ['low', 'mid', 'high', 'urgent']) {
        assert.match(priorityFinding.message, new RegExp(`\\b${allowed}\\b`), `finding for "${invalid}" must name "${allowed}"`);
      }
      assert.doesNotMatch(priorityFinding.message, /\bmedium\b/, `finding for "${invalid}" must not name retired "medium"`);
    }
  });
});

test('AC4: sync writes a Priority value for every registry row', async (t) => {
  const { tmpDir, specsDir } = setupWorkspace();
  try {
    fs.writeFileSync(path.join(specsDir, '00001-high.md'), specText('00001-high', 'high'));
    fs.writeFileSync(path.join(specsDir, '00002-default.md'), specText('00002-default', null));
    initIndex({ root: tmpDir });
    syncIndex({ root: tmpDir });

    const raw = fs.readFileSync(path.join(specsDir, 'index.specs.md'), 'utf8');
    assert.match(raw, /\| Prefix \| Slug \| Title \| Status \| Priority \| Source \|/);
    const rows = raw.split('\n').filter((line) => /^\| \d{5} /.test(line));
    assert.equal(rows.length, 2);
    for (const row of rows) {
      const cells = row.split('|').slice(1, -1).map((cell) => cell.trim());
      assert.ok(['low', 'mid', 'high', 'urgent'].includes(cells[4]), `row has a priority: ${row}`);
    }
    const highCells = rows.find((row) => row.includes('00001-high')).split('|').slice(1, -1).map((cell) => cell.trim());
    assert.equal(highCells[4], 'high');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  await t.test('00459 AC1: sync writes mid for absent priority and preserves urgent, high, mid, and low', () => {
    const ws = setupWorkspace();
    try {
      fs.writeFileSync(path.join(ws.specsDir, '00001-urgent.md'), specText('00001-urgent', 'urgent'));
      fs.writeFileSync(path.join(ws.specsDir, '00002-high.md'), specText('00002-high', 'high'));
      fs.writeFileSync(path.join(ws.specsDir, '00003-mid.md'), specText('00003-mid', 'mid'));
      fs.writeFileSync(path.join(ws.specsDir, '00004-low.md'), specText('00004-low', 'low'));
      fs.writeFileSync(path.join(ws.specsDir, '00005-default.md'), specText('00005-default', null));
      initIndex({ root: ws.tmpDir });
      syncIndex({ root: ws.tmpDir });

      const raw = fs.readFileSync(path.join(ws.specsDir, 'index.specs.md'), 'utf8');
      const rows = raw.split('\n').filter((line) => /^\| \d{5} /.test(line));
      assert.equal(rows.length, 5);
      const bySlug = new Map(rows.map((row) => {
        const cells = row.split('|').slice(1, -1).map((cell) => cell.trim());
        return [cells[1], cells[4]];
      }));
      assert.equal(bySlug.get('00001-urgent'), 'urgent');
      assert.equal(bySlug.get('00002-high'), 'high');
      assert.equal(bySlug.get('00003-mid'), 'mid');
      assert.equal(bySlug.get('00004-low'), 'low');
      assert.equal(bySlug.get('00005-default'), 'mid');
    } finally {
      fs.rmSync(ws.tmpDir, { recursive: true, force: true });
    }
  });
});

test('AC5: registerSpec projects the frontmatter priority into the registry', () => {
  const { tmpDir, specsDir } = setupWorkspace();
  try {
    fs.writeFileSync(path.join(specsDir, '00001-projected.md'), specText('00001-projected', 'high'));
    registerSpec({
      prefix: '00001',
      slug: '00001-projected',
      title: 'Projected',
      status: 'pending',
      source: 'local',
      specDate: '2026-10-29',
      validation: 'PASS'
    }, { root: tmpDir });

    const { entries } = readIndex({ root: tmpDir });
    assert.equal(entries[0].priority, 'high');

    // An explicit meta.priority wins over the disk fallback.
    registerSpec({ prefix: '00001', slug: '00001-projected', priority: 'low' }, { root: tmpDir });
    const after = readIndex({ root: tmpDir }).entries;
    assert.equal(after[0].priority, 'low');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC6, AC7 & AC8: --order=priority ranks high first, ties by prefix, and prints RANK', async (t) => {
  const { tmpDir, specsDir } = setupWorkspace();
  try {
    writeIndex([
      { prefix: '00003', slug: '00003-low', title: 'Low', status: 'pending', priority: 'low', source: 'local', specDate: '2026-10-29', validation: 'PASS' },
      { prefix: '00002', slug: '00002-mid', title: 'Mid', status: 'pending', priority: 'mid', source: 'local', specDate: '2026-10-29', validation: 'PASS' },
      { prefix: '00004', slug: '00004-high-b', title: 'High B', status: 'pending', priority: 'high', source: 'local', specDate: '2026-10-29', validation: 'PASS' },
      { prefix: '00001', slug: '00001-high-a', title: 'High A', status: 'pending', priority: 'high', source: 'local', specDate: '2026-10-29', validation: 'PASS' }
    ], { root: tmpDir });

    const json = execFileSync(process.execPath, [CLI, 'list', '--order=priority', '--json', '--root', tmpDir], { encoding: 'utf8' });
    const ordered = JSON.parse(json);
    assert.deepEqual(ordered.map((item) => item.prefix), ['00001', '00004', '00002', '00003']);
    assert.deepEqual(ordered.map((item) => item.rank), [1, 2, 3, 4]);
    assert.deepEqual(ordered.map((item) => item.priority), ['high', 'high', 'mid', 'low']);

    const text = execFileSync(process.execPath, [CLI, 'list', '--order=priority', '--root', tmpDir], { encoding: 'utf8' });
    assert.match(text, /RANK\s+\| PREFIX/);
    assert.ok(text.indexOf('00001-high-a') < text.indexOf('00003-low'), 'high rows print before low rows');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  await t.test('00459 AC1: --order=priority ranks urgent > high > mid > low, ties by prefix, and keeps archived last', () => {
    const ws = setupWorkspace();
    try {
      writeIndex([
        { prefix: '00005', slug: '00005-low', title: 'Low', status: 'pending', priority: 'low', source: 'local', specDate: '2026-10-29', validation: 'PASS' },
        { prefix: '00003', slug: '00003-mid', title: 'Mid', status: 'pending', priority: 'mid', source: 'local', specDate: '2026-10-29', validation: 'PASS' },
        { prefix: '00004', slug: '00004-high-b', title: 'High B', status: 'pending', priority: 'high', source: 'local', specDate: '2026-10-29', validation: 'PASS' },
        { prefix: '00001', slug: '00001-high-a', title: 'High A', status: 'pending', priority: 'high', source: 'local', specDate: '2026-10-29', validation: 'PASS' },
        { prefix: '00002', slug: '00002-urgent', title: 'Urgent', status: 'pending', priority: 'urgent', source: 'local', specDate: '2026-10-29', validation: 'PASS' },
        { prefix: '00006', slug: '00006-absent', title: 'Absent', status: 'pending', priority: '', source: 'local', specDate: '2026-10-29', validation: 'PASS' },
        { prefix: '00000', slug: '00000-archived-urgent', title: 'Archived Urgent', status: 'archived', priority: 'urgent', source: 'local', specDate: '2026-10-29', validation: 'PASS', archivalDate: '2026-10-29' }
      ], { root: ws.tmpDir });

      const ordered = JSON.parse(execFileSync(process.execPath, [CLI, 'list', '--order=priority', '--json', '--root', ws.tmpDir], { encoding: 'utf8' }));
      assert.deepEqual(
        ordered.map((item) => item.prefix),
        ['00002', '00001', '00004', '00003', '00006', '00005', '00000']
      );
      assert.deepEqual(ordered.map((item) => item.rank), [1, 2, 3, 4, 5, 6, 7]);
      assert.deepEqual(
        ordered.map((item) => item.priority),
        ['urgent', 'high', 'high', 'mid', 'mid', 'low', 'urgent']
      );

      const second = JSON.parse(execFileSync(process.execPath, [CLI, 'list', '--order=priority', '--json', '--root', ws.tmpDir], { encoding: 'utf8' }));
      assert.deepEqual(second, ordered, 'repeated --order=priority calls must be deterministic');
    } finally {
      fs.rmSync(ws.tmpDir, { recursive: true, force: true });
    }
  });
});

test('AC9: without --order=priority the list columns and order are unchanged', () => {
  const { tmpDir } = setupWorkspace();
  try {
    writeIndex([
      { prefix: '00002', slug: '00002-beta', title: 'Beta', status: 'pending', priority: 'low', source: 'local', specDate: '2026-10-29', validation: 'PASS' },
      { prefix: '00001', slug: '00001-alpha', title: 'Alpha', status: 'completed', priority: 'high', source: 'local', specDate: '2026-10-29', validation: 'PASS' }
    ], { root: tmpDir });

    const json = JSON.parse(execFileSync(process.execPath, [CLI, 'list', '--json', '--root', tmpDir], { encoding: 'utf8' }));
    assert.deepEqual(json.map((item) => item.prefix), ['00001', '00002'], 'registry order preserved');
    assert.ok(json.every((item) => !('rank' in item)), 'no rank field without the opt-in');

    const text = execFileSync(process.execPath, [CLI, 'list', '--root', tmpDir], { encoding: 'utf8' });
    const header = text.split('\n').find((line) => /^PREFIX\s/.test(line));
    assert.match(header, /^PREFIX\s+\| SLUG\s+\| STATUS\s+\| HEALTH\s+\| TITLE$/);
    assert.ok(!/RANK/.test(text), 'no RANK column without the opt-in');
    assert.ok(!/PRIORITY/.test(header), 'no PRIORITY column without the opt-in');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC10: archived specifications sort after every non-archived row', () => {
  const { tmpDir } = setupWorkspace();
  try {
    writeIndex([
      { prefix: '00001', slug: '00001-archived-high', title: 'Archived High', status: 'archived', priority: 'high', source: 'local', specDate: '2026-10-29', validation: 'PASS', archivalDate: '2026-10-29' },
      { prefix: '00009', slug: '00009-pending-low', title: 'Pending Low', status: 'pending', priority: 'low', source: 'local', specDate: '2026-10-29', validation: 'PASS' },
      { prefix: '00005', slug: '00005-pending-medium', title: 'Pending Medium', status: 'pending', priority: 'medium', source: 'local', specDate: '2026-10-29', validation: 'PASS' }
    ], { root: tmpDir });

    const ordered = JSON.parse(execFileSync(process.execPath, [CLI, 'list', '--order=priority', '--json', '--root', tmpDir], { encoding: 'utf8' }));
    assert.deepEqual(ordered.map((item) => item.prefix), ['00005', '00009', '00001']);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC13: canonical high-priority specs validate while pre-change high-priority specs keep their priority frontmatter', () => {
  const canonical = validate(specText('00001-priority-high-fixture', 'high'), { mode: 'authoring' });
  assert.equal(canonical.ok, true, `canonical high-priority fixture validates: ${JSON.stringify(canonical.errors)}`);

  const specs = existingHighSpecs();
  assert.equal(specs.filter(Boolean).length, EXISTING_HIGH_PREFIXES.length);
  for (const filename of specs) {
    const file = path.join(REPO_ROOT, '.sdw', 'specs', filename);
    assert.match(fs.readFileSync(file, 'utf8'), /^priority: high$/m, `${filename} keeps its frontmatter`);
  }
});

test('AC14: sync records high for the four specs without manual file edits', () => {
  const { tmpDir, specsDir } = setupWorkspace();
  const specs = existingHighSpecs();
  try {
    for (const filename of specs) {
      fs.copyFileSync(path.join(REPO_ROOT, '.sdw', 'specs', filename), path.join(specsDir, filename));
    }
    syncIndex({ root: tmpDir });

    const { entries } = readIndex({ root: tmpDir });
    for (const filename of specs) {
      const slug = filename.replace(/\.md$/, '');
      const row = entries.find((entry) => entry.slug === slug);
      assert.ok(row, `${filename} is tracked`);
      assert.equal(row.priority, 'high', `${filename} priority projected from frontmatter`);
    }

    const raw = fs.readFileSync(path.join(specsDir, 'index.specs.md'), 'utf8');
    const rows = raw.split('\n').filter((line) => /^\| 000(59|63|69|70) /.test(line));
    assert.equal(rows.length, specs.length);
    for (const row of rows) {
      assert.equal(row.split('|').slice(1, -1).map((cell) => cell.trim())[4], 'high');
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC11, AC12 & AC15: the glossary defines priority and the standard states maintainer precedence', async (t) => {
  const glossary = fs.readFileSync(path.join(REPO_ROOT, 'GLOSSARY.md'), 'utf8');
  assert.ok(!/no sprint, capacity, or priority model/.test(glossary), 'the no-priority-model claim is gone');
  assert.ok(!/no priority or sprint semantics/.test(glossary), 'the redefinition table no longer denies priority');
  assert.match(glossary, /\*\*Priority\*\* \| The optional frontmatter key/);
  assert.match(glossary, /its `Priority` column ranks authored specs/);
  assert.match(glossary, /Separate from the `priority` ranking column/);

  const standard = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-spec', 'references', 'spec_standard.md'), 'utf8');
  assert.match(standard, /An explicit maintainer implementation order always overrides the computed priority order\./);

  await t.test('00459 AC2 & NS2: repo specs and registry migrate medium to mid and docs define low, mid, high, urgent', () => {
    const specsDir = path.join(REPO_ROOT, '.sdw', 'specs');
    const offendingSpecs = [];
    for (const name of fs.readdirSync(specsDir)) {
      if (!/^\d{5,}-.*\.md$/.test(name)) continue;
      const content = fs.readFileSync(path.join(specsDir, name), 'utf8');
      const fmMatch = content.match(/^---\s*\n([\s\S]*?)\n---\s*\n?/);
      if (fmMatch && /^priority:\s*['"]?medium['"]?\s*$/m.test(fmMatch[1])) {
        offendingSpecs.push(name);
      }
    }
    assert.deepEqual(offendingSpecs, [], `repo specs must not retain frontmatter priority: medium: ${offendingSpecs.join(', ')}`);

    const indexRaw = fs.readFileSync(path.join(specsDir, 'index.specs.md'), 'utf8');
    const indexLines = indexRaw.split('\n');
    const headerLine = indexLines.find((line) => /^\|\s*Prefix\s*\|/i.test(line));
    assert.ok(headerLine, 'index.specs.md must have a table header row');
    const headerCells = headerLine.split('|').slice(1, -1).map((cell) => cell.trim().toLowerCase());
    const priorityIdx = headerCells.indexOf('priority');
    assert.ok(priorityIdx >= 0, 'index.specs.md header must include a Priority column');
    const offendingRows = indexLines
      .filter((line) => /^\| \d{5,} /.test(line))
      .filter((line) => {
        const cells = line.split('|').slice(1, -1).map((cell) => cell.trim());
        return cells[priorityIdx] === 'medium';
      });
    assert.equal(offendingRows.length, 0, `registry rows must not retain Priority "medium" (found ${offendingRows.length})`);

    for (const level of ['low', 'mid', 'high', 'urgent']) {
      assert.match(standard, new RegExp(`\`${level}\``), `spec_standard.md must document level \`${level}\``);
    }
    assert.doesNotMatch(standard, /closed enum of `high`, `medium`, and `low`/, 'spec_standard.md must not list medium as a valid level');
    assert.doesNotMatch(standard, /absent key reads as `medium`/, 'spec_standard.md must not state medium as the absent default');

    const scmContract = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-spec', 'references', 'scm_contract.md'), 'utf8');
    assert.match(scmContract, /\*\*Priority:\*\*/i, 'scm_contract.md must document the **Priority:** issue marker');
    for (const level of ['low', 'mid', 'high', 'urgent']) {
      assert.match(scmContract, new RegExp(`\`${level}\``), `scm_contract.md must document level \`${level}\``);
    }
    assert.doesNotMatch(scmContract, /`medium`/, 'scm_contract.md must not list `medium` as a valid level');

    const priorityRow = glossary.split('\n').find((line) => line.startsWith('| **Priority** |')) || '';
    const backlogRow = glossary.split('\n').find((line) => line.startsWith('| **Backlog (SDW)** |')) || '';
    assert.ok(priorityRow, 'GLOSSARY.md must define **Priority**');
    assert.ok(backlogRow, 'GLOSSARY.md must define **Backlog (SDW)**');
    for (const level of ['low', 'mid', 'high', 'urgent']) {
      assert.match(priorityRow, new RegExp(`\`${level}\``), `GLOSSARY.md Priority row must list \`${level}\``);
    }
    assert.doesNotMatch(priorityRow, /`medium`/, 'GLOSSARY.md Priority row must not name `medium`');
    assert.doesNotMatch(backlogRow, /`medium`/, 'GLOSSARY.md Backlog row must not name `medium`');
  });

  await t.test('00459 AC5 & NS5: verification skills document optional four-level priority and **Priority:** marker emission', () => {
    const sliceSection = (text, startMarker, endMarker, label) => {
      const start = text.indexOf(startMarker);
      assert.ok(start >= 0, `${label} must contain section heading "${startMarker}"`);
      const end = endMarker ? text.indexOf(endMarker, start + startMarker.length) : text.length;
      return end >= 0 ? text.slice(start, end) : text.slice(start);
    };

    const verifySkill = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-verify', 'SKILL.md'), 'utf8');
    const verifyStep8 = sliceSection(verifySkill, '8. **Offer Interactive Follow-Up Routing**', '9. **Persist Verification History**', 'skills/sdw-verify/SKILL.md');

    const verifyProtocol = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-verify', 'references', 'verify_protocol.md'), 'utf8');
    const verifyProtoSec8 = sliceSection(verifyProtocol, '## 8. Interactive follow-up routing', null, 'skills/sdw-verify/references/verify_protocol.md');

    const watchVerifySkill = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-watch-verify', 'SKILL.md'), 'utf8');
    const watchStep5 = sliceSection(watchVerifySkill, '5. **Report findings and route follow-up issues.**', '6. **Loop until', 'skills/sdw-watch-verify/SKILL.md');

    const targets = [
      { label: 'skills/sdw-verify/SKILL.md step 8', section: verifyStep8, checksLocalSpec: true },
      { label: 'skills/sdw-verify/references/verify_protocol.md section 8', section: verifyProtoSec8, checksLocalSpec: true },
      { label: 'skills/sdw-watch-verify/SKILL.md step 5', section: watchStep5, checksLocalSpec: false },
    ];

    for (const target of targets) {
      assert.match(target.section, /\bpriority\b/i, `${target.label} must document optional priority`);
      for (const level of ['low', 'mid', 'high', 'urgent']) {
        assert.match(target.section, new RegExp(`\\b${level}\\b`), `${target.label} must name level "${level}"`);
      }
      assert.doesNotMatch(target.section, /\bmedium\b/i, `${target.label} must not name retired "medium"`);
      assert.match(target.section, /\*\*Priority:\*\*/, `${target.label} must document emitting the **Priority:** marker on issues`);
      assert.match(target.section, /\b(optional|omit|omitted|omitting|absent)\b/i, `${target.label} must state that omitting priority remains valid`);
      if (target.checksLocalSpec) {
        assert.match(target.section, /local specification/i, `${target.label} must cover local specification follow-up authoring`);
        assert.match(target.section, /\bsdw-spec\b/, `${target.label} must route local specification priority through sdw-spec`);
      }
    }
  });

  await t.test('00459 AC5 & NS5: sdw-spec new persists optional --priority, omits when absent, and fails closed on invalid values', () => {
    const ws = setupWorkspace();
    try {
      const urgentOut = execFileSync(process.execPath, [CLI, 'new', '--priority', 'urgent', '--root', ws.tmpDir, '--json', 'Follow-up urgent finding'], { encoding: 'utf8' });
      const urgentCreated = JSON.parse(urgentOut);
      assert.equal(urgentCreated.status, 'ok');
      const urgentContent = fs.readFileSync(urgentCreated.filePath, 'utf8');
      assert.match(urgentContent, /^priority:\s*urgent\s*$/m, 'local spec created with --priority urgent must persist frontmatter priority: urgent');
      const afterUrgent = readIndex({ root: ws.tmpDir }).entries;
      assert.equal(afterUrgent.find((e) => e.slug === urgentCreated.slug).priority, 'urgent');

      const omittedOut = execFileSync(process.execPath, [CLI, 'new', '--root', ws.tmpDir, '--json', 'Follow-up omitted priority'], { encoding: 'utf8' });
      const omittedCreated = JSON.parse(omittedOut);
      assert.equal(omittedCreated.status, 'ok');
      const omittedContent = fs.readFileSync(omittedCreated.filePath, 'utf8');
      assert.doesNotMatch(omittedContent, /^priority:/m, 'local spec created without --priority must not invent a frontmatter priority line');
      const afterOmitted = readIndex({ root: ws.tmpDir }).entries;
      assert.equal(afterOmitted.find((e) => e.slug === omittedCreated.slug).priority, 'mid');

      const beforeFiles = fs.readdirSync(ws.specsDir).filter((f) => f.endsWith('.md') && f !== 'index.specs.md').sort();
      for (const invalid of ['critical', 'medium']) {
        let threw = null;
        try {
          execFileSync(process.execPath, [CLI, 'new', '--priority', invalid, '--root', ws.tmpDir, '--json', `Invalid ${invalid}`], { encoding: 'utf8', stdio: 'pipe' });
        } catch (err) {
          threw = err;
        }
        assert.ok(threw, `sdw-spec new --priority ${invalid} must fail closed`);
        assert.notEqual(threw.status, 0);
        const combined = `${threw.stdout || ''}\n${threw.stderr || ''}`;
        for (const allowed of ['low', 'mid', 'high', 'urgent']) {
          assert.match(combined, new RegExp(`\\b${allowed}\\b`), `error for --priority ${invalid} must name "${allowed}"`);
        }
      }
      const afterFiles = fs.readdirSync(ws.specsDir).filter((f) => f.endsWith('.md') && f !== 'index.specs.md').sort();
      assert.deepEqual(afterFiles, beforeFiles, 'rejected --priority values must not write any spec file');
    } finally {
      fs.rmSync(ws.tmpDir, { recursive: true, force: true });
    }
  });

  await t.test('00518 AC3/NS1/INV3/INV4: sdw-verify documents all five finding dispositions, cross-check before follow-up routing, evidence-cited intentional decisions, and scm_contract providers', () => {
    const verifySkill = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-verify', 'SKILL.md'), 'utf8');
    const verifyProtocol = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-verify', 'references', 'verify_protocol.md'), 'utf8');
    const scmContract = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-spec', 'references', 'scm_contract.md'), 'utf8');
    const both = `${verifySkill}\n${verifyProtocol}`;

    // Derive expected non-disabled providers from the named external contract (skills/sdw-spec/references/scm_contract.md).
    const providerLine = scmContract.split('\n').find((line) => line.includes('createScmProvider')) || '';
    assert.match(providerLine, /`github`/, 'scm_contract.md declares github provider');
    assert.match(providerLine, /`azure-devops`/, 'scm_contract.md declares azure-devops provider');
    for (const provider of ['github', 'azure-devops']) {
      assert.match(both, new RegExp(`\\b${provider}\\b`, 'i'), `sdw-verify docs must cover configured provider "${provider}" from scm_contract.md`);
    }

    // AC3: all five finding dispositions appear verbatim.
    for (const disposition of ['still-open', 'resolved-in-pr', 'intentional-decision', 'duplicate', 'inconclusive']) {
      assert.match(both, new RegExp(`\`${disposition}\``), `sdw-verify docs must document disposition \`${disposition}\``);
    }

    // AC3: cross-check against merged PR context happens before follow-up routing in SKILL.md.
    const crossCheckIdx = verifySkill.search(/cross-check/i);
    const followUpIdx = verifySkill.indexOf('Offer Interactive Follow-Up Routing');
    assert.ok(crossCheckIdx >= 0, 'SKILL.md must include finding cross-check against merged PR context');
    assert.ok(followUpIdx > crossCheckIdx, 'SKILL.md must perform finding cross-check before follow-up routing');

    // AC3: evidence references name thread, comment, commit, or issue.
    for (const refKind of ['thread', 'comment', 'commit', 'issue']) {
      assert.match(both, new RegExp(`\\b${refKind}\\b`, 'i'), `sdw-verify docs must cite ${refKind} evidence references`);
    }

    // NS1: intentional-decision cites comment/thread URL and is omitted from follow-up suggestions.
    assert.match(both, /URL/i, 'sdw-verify docs must cite thread/comment URLs for dispositions');
    assert.match(both, /omit|suppress|only\s+`?still-open`?/i, 'sdw-verify docs must suppress non-still-open findings from follow-up suggestions');

    // INV4: uncited or ambiguous decisions do not suppress a finding.
    assert.match(both, /uncited|ambiguous/i, 'sdw-verify docs must require evidence citations and reject uncited/ambiguous decisions as suppressors');
    assert.match(both, /does not suppress|never suppress|must not suppress/i, 'sdw-verify docs must state uncited/ambiguous decisions do not suppress findings');
  });

  await t.test('00518 AC4/NS1/NS6/INV4: sdw-verify section 7A omits all three suppressing dispositions, cites thread comment URL and duplicate issue refs, and keeps follow-up routing explicit', () => {
    const sliceSection = (text, startMarker, endMarker, label) => {
      const start = text.indexOf(startMarker);
      assert.ok(start >= 0, `${label} must contain "${startMarker}"`);
      const end = endMarker ? text.indexOf(endMarker, start + startMarker.length) : text.length;
      return end >= 0 ? text.slice(start, end) : text.slice(start);
    };

    const verifySkill = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-verify', 'SKILL.md'), 'utf8');
    const verifyProtocol = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-verify', 'references', 'verify_protocol.md'), 'utf8');

    const step7a = sliceSection(verifySkill, '7a. **Cross-Check Findings Against Merged PR Context**', '8. **Offer Interactive Follow-Up Routing**', 'SKILL.md');
    const proto7a = sliceSection(verifyProtocol, '## 7A. Finding dispositions', '## 8. Interactive follow-up routing', 'verify_protocol.md');
    const proto8 = sliceSection(verifyProtocol, '## 8. Interactive follow-up routing', '## 9. Persisting verification history', 'verify_protocol.md');

    // AC4: both SKILL.md 7a and protocol §7A omit all three suppressing dispositions and state suppressing evidence.
    for (const [label, section] of [['SKILL.md 7a', step7a], ['verify_protocol.md §7A', proto7a]]) {
      for (const suppressing of ['resolved-in-pr', 'intentional-decision', 'duplicate']) {
        assert.match(section, new RegExp(`\`${suppressing}\``), `${label} must name suppressing disposition \`${suppressing}\``);
      }
      assert.match(section, /omit.*follow-up suggestions/i, `${label} must omit suppressing dispositions from follow-up suggestions`);
      assert.match(section, /suppressing evidence/i, `${label} must state the suppressing evidence in the report`);
      assert.match(section, /only\s+`still-open`\s+findings\s+are\s+offered/i, `${label} must offer only still-open findings`);
    }

    // NS1: intentional-decision cites the thread comment URL.
    assert.match(step7a, /thread comment URL/i, 'SKILL.md 7a cites thread comment URL for intentional-decision');
    assert.match(proto7a, /`intentional-decision`:[^\n]*thread comment URL/i, 'verify_protocol.md §7A requires thread comment URL for intentional-decision');

    // NS6: duplicate links PR context to an existing issue so no new issue is offered.
    assert.match(proto7a, /`duplicate`:[^\n]*existing issue/i, 'verify_protocol.md §7A defines duplicate as linked to an existing issue');

    // INV4: uncited or ambiguous decision does not suppress and stays inconclusive or still-open.
    assert.match(proto7a, /uncited or ambiguous decision does not suppress/i, 'verify_protocol.md §7A forbids suppressing on uncited or ambiguous decisions');
    assert.match(proto7a, /`inconclusive` or `still-open`/i, 'verify_protocol.md §7A falls back to inconclusive or still-open when decision is uncited');

    // AC9 alignment: follow-up routing remains explicit per-finding choice with no automatic issue/spec creation.
    assert.match(proto8, /explicit per-finding choice/i, 'verify_protocol.md §8 preserves explicit per-finding choice');
    assert.match(proto8, /never create[\s\S]*automatically/i, 'verify_protocol.md §8 forbids automatic follow-up creation');
  });

  await t.test('00518 AC7/AC8/AC9/NS5/INV1/INV2/INV5/INV8: sdw-verify records prContext and dispositions in report and history, keeps PR-claim-but-reproduced findings still-open citing both evidences, and preserves approval gate, isolation, and explicit follow-up routing', () => {
    const sliceSection = (text, startMarker, endMarker, label) => {
      const start = text.indexOf(startMarker);
      assert.ok(start >= 0, `${label} must contain "${startMarker}"`);
      const end = endMarker ? text.indexOf(endMarker, start + startMarker.length) : text.length;
      return end >= 0 ? text.slice(start, end) : text.slice(start);
    };

    const verifySkill = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-verify', 'SKILL.md'), 'utf8');
    const verifyProtocol = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-verify', 'references', 'verify_protocol.md'), 'utf8');

    const step2a = sliceSection(verifySkill, '2a. **Locate the Merged Pull Request', '3. **Inspect the Current Branch Read-Only**', 'SKILL.md');
    const step5 = sliceSection(verifySkill, '5. **Wait for Explicit Approval**', '6. **Execute Only Approved Probes**', 'SKILL.md');
    const step6 = sliceSection(verifySkill, '6. **Execute Only Approved Probes**', '7. **Report Evidence and Uncertainty**', 'SKILL.md');
    const step7 = sliceSection(verifySkill, '7. **Report Evidence and Uncertainty**', '7a. **Cross-Check Findings Against Merged PR Context**', 'SKILL.md');
    const step7a = sliceSection(verifySkill, '7a. **Cross-Check Findings Against Merged PR Context**', '8. **Offer Interactive Follow-Up Routing**', 'SKILL.md');
    const step8 = sliceSection(verifySkill, '8. **Offer Interactive Follow-Up Routing**', '9. **Persist Verification History**', 'SKILL.md');
    const step9 = sliceSection(verifySkill, '9. **Persist Verification History**', '## References', 'SKILL.md');

    const proto3a = sliceSection(verifyProtocol, '## 3A. Merged pull request resolution', '## 4. Fresh adversarial plan', 'verify_protocol.md');
    const proto5 = sliceSection(verifyProtocol, '## 5. Approval gate', '## 6. Approved probes and isolation', 'verify_protocol.md');
    const proto6 = sliceSection(verifyProtocol, '## 6. Approved probes and isolation', '## 7. Report', 'verify_protocol.md');
    const proto7 = sliceSection(verifyProtocol, '## 7. Report', '## 7A. Finding dispositions', 'verify_protocol.md');
    const proto7a = sliceSection(verifyProtocol, '## 7A. Finding dispositions', '## 8. Interactive follow-up routing', 'verify_protocol.md');
    const proto8 = sliceSection(verifyProtocol, '## 8. Interactive follow-up routing', '## 9. Persisting verification history', 'verify_protocol.md');
    const proto9 = sliceSection(verifyProtocol, '## 9. Persisting verification history', null, 'verify_protocol.md');

    // AC7 & INV1: report and appended history record merged PR context and finding dispositions while leaving repo/spec/git unchanged.
    assert.match(step7, /merged\s+PR\s+context/i, 'SKILL.md step 7 includes merged PR context in report');
    assert.match(step7, /dispositions/i, 'SKILL.md step 7 records per-finding dispositions');
    assert.match(proto7, /\*\*Merged PR context\*\*/i, 'verify_protocol.md §7 includes Merged PR context report section');
    assert.match(proto7, /`prContext`/i, 'verify_protocol.md §7 captures prContext summary');
    assert.match(proto7, /finding disposition/i, 'verify_protocol.md §7 captures each finding disposition');
    assert.match(step9, /prContext/, 'SKILL.md step 9 persists optional prContext');
    assert.match(step9, /findingDispositions/, 'SKILL.md step 9 persists optional findingDispositions');
    assert.match(step9, /specification, registry, branch code, and git index\/history unchanged/i, 'SKILL.md step 9 keeps spec, registry, branch, and git history unchanged');
    assert.match(proto9, /single allowed write/i, 'verify_protocol.md §9 limits writes to verifyDir append');
    assert.match(proto9, /nothing is staged or committed/i, 'verify_protocol.md §9 stages/commits nothing');

    // INV2: legacy verification history entries without prContext or findingDispositions remain valid and readable.
    assert.match(proto9, /`prContext` and `findingDispositions` are optional:\s*legacy[\s\S]{0,60}valid and readable/i, 'verify_protocol.md §9 guarantees legacy entries without PR context remain valid and readable');

    // AC8 / NS5: when a PR thread claims a finding was fixed but a fresh probe still reproduces it on the verified branch/HEAD,
    // keep it still-open and cite BOTH the thread claim AND the reproducing probe evidence.
    for (const [label, section] of [['SKILL.md step 7a', step7a], ['verify_protocol.md §7A', proto7a]]) {
      assert.match(section, /claims[\s\S]{0,80}fixed[\s\S]{0,100}reproduc/i, `${label} must handle a PR thread claiming a fix while a fresh probe still reproduces it (AC8/NS5)`);
      assert.match(section, /`still-open`/, `${label} must keep reproduced finding as \`still-open\` (AC8/NS5)`);
      assert.match(section, /both[\s\S]{0,80}thread\s+claim[\s\S]{0,80}reproducing\s+probe\s+evidence/i, `${label} must require citing both the thread claim and the reproducing probe evidence (AC8/NS5)`);
    }

    // AC9 / INV5: approval gate, probe isolation, and explicit per-finding follow-up routing remain unchanged.
    assert.match(step5, /explicit approval/i, 'SKILL.md step 5 enforces explicit approval before probes');
    assert.match(step5, /writes no completed history entry/i, 'SKILL.md step 5 writes no completed history entry on decline');
    assert.match(proto5, /Never run probes before approval/i, 'verify_protocol.md §5 forbids probing before approval');
    assert.match(step6, /isolated temporary copy or worktree/i, 'SKILL.md step 6 isolates mutating probes');
    assert.match(proto6, /never mutate the inspected branch/i, 'verify_protocol.md §6 forbids mutating the inspected branch');
    assert.match(step8, /explicit per-finding choice/i, 'SKILL.md step 8 requires explicit per-finding choice');
    assert.match(step8, /Never create SCM issues, local specifications, commits, pushes, or pull requests automatically/i, 'SKILL.md step 8 forbids automatic follow-up artifacts');
    assert.match(proto8, /explicit per-finding choice/i, 'verify_protocol.md §8 requires explicit per-finding choice');
    assert.match(proto8, /Never create SCM issues, local specifications, commits, pushes, or pull requests automatically/i, 'verify_protocol.md §8 forbids automatic follow-up artifacts');

    // INV8: repeated or retried PR context fetches never overwrite earlier probe outcomes or convert still-open into resolved-in-pr.
    for (const [label, section] of [['SKILL.md step 2a', step2a], ['verify_protocol.md §3A', proto3a]]) {
      assert.match(section, /Repeated or retried PR context fetches never overwrite an earlier recorded probe outcome/i, `${label} preserves earlier probe outcomes across retries (INV8)`);
      assert.match(section, /convert a previously verified `still-open` finding into `resolved-in-pr`/i, `${label} forbids converting still-open into resolved-in-pr on transient fetch failure (INV8)`);
    }
  });
});

