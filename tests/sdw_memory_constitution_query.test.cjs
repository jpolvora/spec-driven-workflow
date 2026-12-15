'use strict';

// Spec 00136 (issue #206), Task 1: sdw-memory queries the Product
// Constitution as a first-class read source. AC1: enabled constitution
// returns hints with area and provenance via the constitution backend or
// auto discovery. AC2: disabled/missing constitution reports exactly
// `constitution:consult-skipped`, exits 0, and returns empty hints.
// AC3: spec authoring consults memory for a new spec in an existing area
// and surfaces constitution current-state plus related history before the
// specification is finalized (named consumer: sdw-spec authoring, Step 2).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

process.env.SDW_MEMORY_NO_MEMO = '1';
const memory = require('../skills/sdw-memory/scripts/sdw_memory.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const CLI = path.join(REPO_ROOT, 'skills', 'sdw-memory', 'scripts', 'sdw_memory.cjs');
const AREA_FILE = '.sdw/specs/constitution/area-sdw-memory.md';
const ROUTER_FILE = '.sdw/specs/constitution.md';
const CURRENT_STATE_PHRASE = 'Consolidate never deletes vault records';
const HISTORY_MARKER = 'Memory backends baseline';

const ROUTER = `# Product Constitution — fixture
<!-- sdw-constitution:managed -->
- Updated: 2026-01-01 · Specs folded: 1 · Areas: 1
## Areas
| Area | Summary | Specs | Details |
|---|---|---|---|
| sdw-memory | Memory backends degrade to empty hints without blocking callers | 1 | [area-sdw-memory.md](constitution/area-sdw-memory.md) |
## Implemented specs
| Order | Prefix | Slug | Title | Area |
|---|---|---|---|---|
| 1 | 00001 | 00001-memory-backends | Memory backends baseline | sdw-memory |
<!-- /sdw-constitution:managed -->
`;

const AREA = `# Area — sdw-memory
<!-- sdw-constitution:managed area:sdw-memory -->
## Current state
<!-- sdw-constitution:agent-state area:sdw-memory -->
<!-- synthesized-through: 1 -->
${CURRENT_STATE_PHRASE} and disabled backends report noop.
<!-- /sdw-constitution:agent-state -->
## Target files
- \`skills/sdw-memory/scripts/sdw_memory.cjs\`
## Delivered features
| Prefix | Feature |
|---|---|
| 00001 | ${HISTORY_MARKER} |
<!-- /sdw-constitution:managed -->
`;

// Pre-00134 style bundle: inline router sections, no area subfiles and no
// agent-state markers. Must remain readable, simply yielding thinner hints.
const LEGACY_ROUTER = `# Product Constitution — fixture
<!-- sdw-constitution:managed -->
- Updated: 2025-01-01 · Specs folded: 1 · Areas: 1
## Areas
### sdw-memory
${CURRENT_STATE_PHRASE} (legacy inline prose predating area subfiles).
<!-- /sdw-constitution:managed -->
`;

function writeConfig(root, { enabled = true, constitutionBackend } = {}) {
  const backends = { wsMemo: false, traps: false, files: false };
  if (constitutionBackend !== undefined) backends.constitution = constitutionBackend;
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    constitution: {
      enabled,
      file: '{specsDir}/constitution.md',
      areasDir: '{fileDir}/constitution'
    },
    memory: { backends }
  }, null, 2), 'utf8');
}

function writeConstitution(root) {
  fs.mkdirSync(path.join(root, '.sdw', 'specs', 'constitution'), { recursive: true });
  fs.writeFileSync(path.join(root, ROUTER_FILE), ROUTER, 'utf8');
  fs.writeFileSync(path.join(root, AREA_FILE), AREA, 'utf8');
}

function setupRoot(options = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-memory-constitution-'));
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  writeConfig(root, options);
  if (options.withConstitution !== false) writeConstitution(root);
  return root;
}

function hintPath(hint) {
  const raw = hint.path || hint.file || hint.sourceFile || '';
  return String(raw).replace(/\\/g, '/');
}

function constitutionHints(result) {
  assert.ok(result && !result.error, `query must not error: ${result && result.error}`);
  return (result.hints || []).filter((h) => h.source === 'constitution');
}

function assertConstitutionHint(result, { area = 'sdw-memory', provenance = AREA_FILE } = {}) {
  const hints = constitutionHints(result);
  assert.ok(hints.length >= 1, 'at least one constitution hint is returned');
  const hit = hints.find((h) => h.area === area && hintPath(h) === provenance);
  assert.ok(
    hit,
    `a constitution hint carries area "${area}" and provenance "${provenance}"; got ${JSON.stringify(hints)}`
  );
  return hit;
}

function assertExactSkipped(result) {
  assert.ok(result && !result.error, `query must not error: ${result && result.error}`);
  assert.deepStrictEqual(result.hints, [], 'disabled/missing constitution returns exactly empty hints');
  assert.ok(
    (result.sources || []).includes('constitution:consult-skipped'),
    `sources name exactly "constitution:consult-skipped"; got ${JSON.stringify(result.sources)}`
  );
}

function runCli(root, args) {
  const env = { ...process.env, SDW_MEMORY_NO_MEMO: '1' };
  delete env.NODE_TEST_CONTEXT;
  return spawnSync(process.execPath, [CLI, ...args, '--root', root], { encoding: 'utf8', env });
}

test('00136 AC1: explicit constitution backend returns area and provenance hints', (t) => {
  const root = setupRoot();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const byText = memory.queryMemory(root, 'memory backends degrade empty hints', { backend: 'constitution' });
  const hit = assertConstitutionHint(byText);
  assert.match(JSON.stringify(hit), /never deletes vault records|empty hints/i,
    'the hint surfaces constitution content, not only provenance');

  const byArea = memory.queryMemory(root, 'sdw-memory', { backend: 'constitution' });
  assertConstitutionHint(byArea);

  const byPath = memory.queryMemory(root, 'skills/sdw-memory/scripts/sdw_memory.cjs', { backend: 'constitution' });
  assertConstitutionHint(byPath);
});

test('00136 AC1: auto discovery returns constitution hints when constitution.enabled is true', (t) => {
  const root = setupRoot();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const result = memory.queryMemory(root, 'memory backends degrade empty hints', { backend: 'auto' });
  assertConstitutionHint(result);
  assert.ok(
    (result.sources || []).some((s) => /^constitution:\d+ hints$/.test(s)),
    `sources report a constitution hint count; got ${JSON.stringify(result.sources)}`
  );

  const cli = runCli(root, ['query', 'memory backends degrade empty hints', '--backend', 'auto', '--json']);
  assert.strictEqual(cli.status, 0, `CLI query exits 0: ${cli.stderr}`);
  const parsed = JSON.parse(cli.stdout);
  assertConstitutionHint(parsed);
});

test('00136 AC1: a legacy inline constitution without area subfiles still yields thinner hints', (t) => {
  const root = setupRoot({ withConstitution: false });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.writeFileSync(path.join(root, ROUTER_FILE), LEGACY_ROUTER, 'utf8');

  const result = memory.queryMemory(root, 'never deletes vault records', { backend: 'constitution' });
  assertConstitutionHint(result, { area: 'sdw-memory', provenance: ROUTER_FILE });
});

test('00136 AC2: constitution.enabled false reports constitution:consult-skipped with empty hints and CLI exit 0', (t) => {
  const root = setupRoot({ enabled: false });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  assertExactSkipped(memory.queryMemory(root, 'memory backends degrade empty hints', { backend: 'constitution' }));
  assertExactSkipped(memory.queryMemory(root, 'memory backends degrade empty hints', { backend: 'auto' }));

  const cli = runCli(root, ['query', 'memory backends degrade empty hints', '--backend', 'constitution', '--json']);
  assert.strictEqual(cli.status, 0, `CLI exits 0 while constitution is disabled: ${cli.stderr}`);
  const parsed = JSON.parse(cli.stdout);
  assert.deepStrictEqual(parsed.hints, [], 'CLI returns exactly empty hints while disabled');
  assert.ok(parsed.sources.includes('constitution:consult-skipped'));
});

test('00136 AC2: a missing constitution reports constitution:consult-skipped with empty hints and CLI exit 0', (t) => {
  const root = setupRoot({ enabled: true, withConstitution: false });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  assertExactSkipped(memory.queryMemory(root, 'memory backends degrade empty hints', { backend: 'constitution' }));
  assertExactSkipped(memory.queryMemory(root, 'memory backends degrade empty hints', { backend: 'auto' }));

  const cli = runCli(root, ['query', 'memory backends degrade empty hints', '--backend', 'auto', '--json']);
  assert.strictEqual(cli.status, 0, `CLI exits 0 while constitution is missing: ${cli.stderr}`);
  const parsed = JSON.parse(cli.stdout);
  assert.deepStrictEqual(parsed.hints, [], 'CLI returns exactly empty hints while missing');
  assert.ok(parsed.sources.includes('constitution:consult-skipped'));
});

test('00136 AC2: an unreadable constitution reports constitution:consult-skipped with empty hints', (t) => {
  const root = setupRoot({ enabled: true, withConstitution: false });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  // The router path exists but is a directory: present yet unreadable as a file.
  fs.mkdirSync(path.join(root, ROUTER_FILE), { recursive: true });

  assertExactSkipped(memory.queryMemory(root, 'memory backends degrade empty hints', { backend: 'constitution' }));
});

test('00136 AC2: memory.backends.constitution false disables the backend with the exact skipped report', (t) => {
  const root = setupRoot({ enabled: true, constitutionBackend: false });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  assertExactSkipped(memory.queryMemory(root, 'memory backends degrade empty hints', { backend: 'constitution' }));
  assertExactSkipped(memory.queryMemory(root, 'memory backends degrade empty hints', { backend: 'auto' }));
});

test('00136 AC1/AC2: repeated attempts track constitution state without stale hints', (t) => {
  const root = setupRoot({ enabled: true, withConstitution: false });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const query = () => memory.queryMemory(root, 'memory backends degrade empty hints', { backend: 'auto' });

  // First attempt: missing -> exact skipped fallback.
  assertExactSkipped(query());
  // Constitution appears: the next attempt recovers with a provenance hint.
  writeConstitution(root);
  assertConstitutionHint(query());
  // Constitution removed again (failure after success): no stale hint survives,
  // and the exact skipped fallback returns instead of the previous success.
  fs.rmSync(path.join(root, '.sdw', 'specs', 'constitution.md'));
  fs.rmSync(path.join(root, '.sdw', 'specs', 'constitution'), { recursive: true, force: true });
  assertExactSkipped(query());
});

test('00136 AC3: authoring consult for a new spec in an existing area surfaces constitution current-state and related history', (t) => {
  const root = setupRoot();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  // The sdw-spec authoring consult: a new-specification topic in the existing
  // sdw-memory area, before the specification is finalized.
  const result = memory.queryMemory(
    root,
    'new specification memory backends baseline sdw-memory',
    { backend: 'auto' }
  );
  const hit = assertConstitutionHint(result, { area: 'sdw-memory', provenance: AREA_FILE });
  const surfaced = constitutionHints(result).map((h) => JSON.stringify(h)).join('\n');
  assert.match(surfaced, /never deletes vault records/i,
    'the matching constitution current-state is surfaced to the author');
  assert.ok(
    surfaced.includes(HISTORY_MARKER) || surfaced.includes('00001-memory-backends'),
    `related history (delivered baseline spec) is surfaced alongside current-state; got ${surfaced}`
  );
  void hit;
});

test('00136 AC3: sdw-spec authoring Step 2 consults sdw-memory constitution before finalizing', () => {
  const skill = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-spec', 'SKILL.md'), 'utf8');
  const stepStart = skill.indexOf('2. **Author or Import New Specification**');
  const stepEnd = skill.indexOf('3. **Grill', stepStart);
  assert.ok(stepStart >= 0 && stepEnd > stepStart, 'sdw-spec SKILL.md Step 2 is locatable');
  const step2 = skill.slice(stepStart, stepEnd);

  assert.match(step2, /sdw-memory/, 'authoring consults memory through the sdw-memory wrapper');
  assert.match(step2, /constitution/i, 'the authoring consult names the constitution source');
  assert.match(step2, /consult/i, 'Step 2 instructs a memory consult');
  const consultAt = step2.search(/consult/i);
  const doneWhenAt = step2.indexOf('Done when:');
  assert.ok(doneWhenAt < 0 || consultAt < doneWhenAt,
    'the consult is instructed before the Done-when finalization gate');
});

test('00136 CR-001 regression: auto query surfaces constitution hints when traps fill the default limit', (t) => {
  const root = setupRoot();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  // Enable traps beside constitution; six matching trap rows exceed the
  // default limit (5), so a traps-first merge would starve constitution.
  const cfgPath = path.join(root, '.sdw', 'config.json');
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  cfg.memory.backends.traps = true;
  cfg.memory.backends.history = false;
  fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');

  fs.mkdirSync(path.join(root, '.sdw', 'memory'), { recursive: true });
  const rows = Array.from({ length: 6 }, (_, i) =>
    `| crowded-trap-${i} | Memory backends degrade frontier ${i} | tests | avoid crowded frontier | do frontier action ${i} | 2026-01-01 |`).join('\n');
  fs.writeFileSync(path.join(root, '.sdw', 'memory', 'traps.md'),
    `# Anti-Regression Traps Log\n\n| Slug | Title | Layer | Avoid | Action | Date |\n|---|---|---|---|---|---|\n${rows}\n`, 'utf8');

  const result = memory.queryMemory(root, 'memory backends degrade empty hints', { backend: 'auto' });
  assert.ok(result && !result.error, `auto query must not error: ${result && result.error}`);
  assert.ok(result.hints.length <= 5, `default limit still caps the merged hints; got ${result.hints.length}`);
  assertConstitutionHint(result);

  const trapsReturned = result.hints.filter((h) => h.source === 'traps').length;
  assert.ok(trapsReturned >= 1, 'traps still surface within the cap alongside constitution');
  const constitutionReturned = constitutionHints(result).length;
  assert.ok(
    result.sources.includes(`constitution:${constitutionReturned} hints`),
    `constitution source count matches returned hints; got ${JSON.stringify(result.sources)}`
  );
  assert.ok(
    result.sources.includes(`memory-traps:${trapsReturned} hints`),
    `traps source count matches returned hints; got ${JSON.stringify(result.sources)}`
  );
});
