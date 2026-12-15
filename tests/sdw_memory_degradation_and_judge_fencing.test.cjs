'use strict';

// Spec 00136 (issue #206), Task 3: backend degradation, judge fencing, and
// the sdw-rules MEMORY-FIRST obligation.
// AC7: every enabled, disabled, or missing memory backend (traps, files,
// ws-memo vault, constitution, history) degrades to empty hints with its
// exact `<backend>:consult-skipped` source entry, so no backend failure
// blocks a caller (queryMemory/consultMemory/CLI exit 0, queryTraps
// returns exactly []).
// AC8: while Step 5 scoring runs, the judge bundle contains criteria and
// diff only; enriched memory context supplied to the judge builders, the
// dispatch envelope, the split-judge subset artifacts, and the Step 5
// call sites never reaches the judge prompt.
// AC9: the sdw-rules MEMORY-FIRST directive names spec/issue authoring and
// task/fix dispatch consult points plus constitution and history sources,
// within the 80-line Tier-1 budget, with mechanism only in
// skills/sdw-memory/references/memory_protocol.md.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

process.env.SDW_MEMORY_NO_MEMO = '1';
const memory = require('../skills/sdw-memory/scripts/sdw_memory.cjs');
const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
const sdwRules = require('../skills/sdw-rules/scripts/sdw_rules.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const CLI = path.join(REPO_ROOT, 'skills', 'sdw-memory', 'scripts', 'sdw_memory.cjs');
const NEEDLE = 'needle-degradation-marker';
const ALL_SKIPPED_SOURCES = [
  'memory-traps:consult-skipped',
  'memory-files:consult-skipped',
  'spec-memo:consult-skipped',
  'constitution:consult-skipped',
  'history:consult-skipped'
];
const ALL_SKIPPED_CONSULT = {
  traps: { hints: [], skipped: true },
  files: { hints: [], skipped: true },
  vault: { hints: [], skipped: true },
  constitution: { hints: [], skipped: true },
  history: { hints: [], skipped: true }
};

function writeConfig(root, backends) {
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    constitution: {
      enabled: true,
      file: '{specsDir}/constitution.md',
      areasDir: '{fileDir}/constitution'
    },
    memory: { backends }
  }, null, 2), 'utf8');
}

function setupRoot(backends) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-memory-degrade-'));
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  writeConfig(root, backends);
  return root;
}

function assertExactAllSkipped(result, label) {
  assert.ok(result && !result.error, `${label}: query must not error: ${result && result.error}`);
  assert.deepStrictEqual(result.hints, [], `${label}: hints are exactly []`);
  assert.deepStrictEqual(result.sources, ALL_SKIPPED_SOURCES,
    `${label}: sources are exactly the five consult-skipped entries`);
}

function runCli(root, args) {
  const env = { ...process.env, SDW_MEMORY_NO_MEMO: '1' };
  delete env.NODE_TEST_CONTEXT;
  return spawnSync(process.execPath, [CLI, ...args, '--root', root], { encoding: 'utf8', env });
}

function listFiles(root, dir = root, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) listFiles(root, abs, out);
    else out.push(path.relative(root, abs).replace(/\\/g, '/'));
  }
  return out.sort();
}

const TRAPS_ROW = '# Anti-Regression Traps Log\n\n| Slug | Title | Layer | Avoid | Action | Date |\n|---|---|---|---|---|---|\n'
  + `| ${NEEDLE}-trap | Needle trap | tests | avoid ${NEEDLE} | do ${NEEDLE} action | 2026-01-01 |\n`;

/* ---------------- AC7: every backend degrades to empty hints ---------------- */

test('00136 AC7: all backends disabled in config degrade to exactly empty hints with all five consult-skipped sources', (t) => {
  const root = setupRoot({ wsMemo: false, traps: false, files: false, constitution: false, history: false });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  assertExactAllSkipped(memory.queryMemory(root, NEEDLE, { backend: 'auto' }), 'auto');
  for (const backend of ['traps', 'files', 'ws-memo', 'constitution', 'history']) {
    assertExactAllSkipped(memory.queryMemory(root, NEEDLE, { backend }), `explicit ${backend}`);
  }
  assert.deepStrictEqual(memory.consultMemory(root, NEEDLE, {}), ALL_SKIPPED_CONSULT,
    'consultMemory reports every section as exactly { hints: [], skipped: true }');
});

test('00136 AC7: every backend enabled but its store missing degrades to exactly empty hints', (t) => {
  const root = setupRoot({ wsMemo: false, traps: true, files: true, constitution: true, history: true });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  assertExactAllSkipped(memory.queryMemory(root, NEEDLE, { backend: 'auto' }), 'auto missing stores');
  assert.deepStrictEqual(memory.consultMemory(root, NEEDLE, {}), ALL_SKIPPED_CONSULT,
    'enabled-but-missing traps/files/constitution/history and the disabled vault all skip');
});

test('00136 AC7: unreadable stores (directory where a file belongs, file where state dir belongs) degrade instead of throwing', (t) => {
  const root = setupRoot({ wsMemo: false, traps: true, files: true, constitution: true, history: true });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  // Traps path and both MEMORY.md paths are directories; the constitution
  // router is a directory; .sdw/state is a regular file, not a directory.
  fs.mkdirSync(path.join(root, '.sdw', 'memory', 'traps.md'), { recursive: true });
  fs.mkdirSync(path.join(root, 'MEMORY.md'), { recursive: true });
  fs.mkdirSync(path.join(root, '.sdw', 'MEMORY.md'), { recursive: true });
  fs.mkdirSync(path.join(root, '.sdw', 'specs', 'constitution.md'), { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'state'), 'not a directory\n', 'utf8');

  assertExactAllSkipped(memory.queryMemory(root, NEEDLE, { backend: 'auto' }), 'auto unreadable stores');
  assert.deepStrictEqual(memory.consultMemory(root, NEEDLE, {}), ALL_SKIPPED_CONSULT,
    'each broken store degrades its own section without throwing');
});

test('00136 AC7: a broken traps store does not block a healthy files hint (partial degradation)', (t) => {
  const root = setupRoot({ wsMemo: false, traps: true, files: true, constitution: false, history: true });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  fs.mkdirSync(path.join(root, '.sdw', 'memory', 'traps.md'), { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'MEMORY.md'), `${NEEDLE}-from-files line\n`, 'utf8');

  const result = memory.queryMemory(root, `${NEEDLE}-from-files`, { backend: 'auto' });
  assert.ok(!result.error, `partial failure must not error the query: ${result.error}`);
  assert.strictEqual(result.hints.length, 1, 'the healthy files backend still returns its hint');
  assert.strictEqual(result.hints[0].source, 'memory-files');
  assert.strictEqual(result.hints[0].file, '.sdw/MEMORY.md');
  assert.deepStrictEqual(result.sources, [
    'memory-traps:consult-skipped',
    'memory-files:1 hints',
    'spec-memo:consult-skipped',
    'constitution:consult-skipped',
    'history:consult-skipped'
  ], 'the broken backend is recorded as exactly memory-traps:consult-skipped beside the files count');
});

test('00136 AC7: repeated attempts across missing, healthy, broken, and restored traps stores never leak stale hints', (t) => {
  const root = setupRoot({ wsMemo: false, traps: true, files: false, constitution: false, history: false });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const trapsPath = path.join(root, '.sdw', 'memory', 'traps.md');
  const query = () => memory.queryMemory(root, `${NEEDLE}-trap`, { backend: 'traps' });

  // Attempt 1: store missing -> exact empty fallback.
  assert.deepStrictEqual(query().hints, [], 'missing traps returns exactly []');

  // Attempt 2: store healthy -> the row is returned.
  fs.mkdirSync(path.dirname(trapsPath), { recursive: true });
  fs.writeFileSync(trapsPath, TRAPS_ROW, 'utf8');
  const healthy = query();
  assert.strictEqual(healthy.hints.length, 1);
  assert.strictEqual(healthy.hints[0].slug, `${NEEDLE}-trap`);

  // Attempt 3 (failure after success): store replaced by a directory ->
  // exactly [] again, no stale hint from attempt 2 survives.
  fs.rmSync(trapsPath);
  fs.mkdirSync(trapsPath);
  const broken = query();
  assert.deepStrictEqual(broken.hints, [], 'broken traps after success returns exactly [] (no stale hint)');
  assert.ok(broken.sources.includes('memory-traps:consult-skipped'),
    `broken traps records memory-traps:consult-skipped; got ${JSON.stringify(broken.sources)}`);

  // Attempt 4: store restored -> the hint recovers.
  fs.rmSync(trapsPath, { recursive: true });
  fs.writeFileSync(trapsPath, TRAPS_ROW, 'utf8');
  assert.strictEqual(query().hints.length, 1, 'restored traps returns its hint again');
});

test('00136 AC7: missing or malformed config degrades to exactly empty hints and CLI exit 0', (t) => {
  const missing = setupRoot({ wsMemo: false, traps: true, files: true, constitution: true, history: true });
  t.after(() => fs.rmSync(missing, { recursive: true, force: true }));
  fs.rmSync(path.join(missing, '.sdw', 'config.json'));

  const malformed = setupRoot({ wsMemo: false, traps: true, files: true, constitution: true, history: true });
  t.after(() => fs.rmSync(malformed, { recursive: true, force: true }));
  fs.writeFileSync(path.join(malformed, '.sdw', 'config.json'), '{not json', 'utf8');

  for (const [label, root] of [['missing config', missing], ['malformed config', malformed]]) {
    assertExactAllSkipped(memory.queryMemory(root, NEEDLE, { backend: 'auto' }), label);
    const cli = runCli(root, ['query', NEEDLE, '--backend', 'auto', '--json']);
    assert.strictEqual(cli.status, 0, `${label}: CLI query exits 0: ${cli.stderr}`);
    const parsed = JSON.parse(cli.stdout);
    assert.deepStrictEqual(parsed.hints, [], `${label}: CLI returns exactly []`);
    assert.deepStrictEqual(parsed.sources, ALL_SKIPPED_SOURCES, `${label}: CLI sources are the exact skipped set`);
  }
});

test('00136 AC7: CLI exits 0 with exact skipped source for every explicit backend when all are disabled', (t) => {
  const root = setupRoot({ wsMemo: false, traps: false, files: false, constitution: false, history: false });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const expectedSource = {
    traps: 'memory-traps:consult-skipped',
    files: 'memory-files:consult-skipped',
    'ws-memo': 'spec-memo:consult-skipped',
    constitution: 'constitution:consult-skipped',
    history: 'history:consult-skipped'
  };
  for (const backend of Object.keys(expectedSource)) {
    const cli = runCli(root, ['query', NEEDLE, '--backend', backend, '--json']);
    assert.strictEqual(cli.status, 0, `CLI --backend ${backend} exits 0 while disabled: ${cli.stderr}`);
    const parsed = JSON.parse(cli.stdout);
    assert.deepStrictEqual(parsed.hints, [], `CLI --backend ${backend} returns exactly []`);
    assert.ok(parsed.sources.includes(expectedSource[backend]),
      `CLI --backend ${backend} sources name exactly ${expectedSource[backend]}; got ${JSON.stringify(parsed.sources)}`);
  }
});

test('00136 AC7: degradation is read-only and the sdw-run queryTraps caller receives exactly []', (t) => {
  const root = setupRoot({ wsMemo: false, traps: true, files: true, constitution: true, history: true });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const before = listFiles(root);
  assert.deepStrictEqual(memory.queryMemory(root, NEEDLE, { backend: 'auto' }).hints, []);
  assert.deepStrictEqual(listFiles(root), before, 'a degraded query creates no files (read-only input)');

  // Named consumer outside this spec's own files: sdw-run dispatch calls
  // queryTraps for slug hints; degradation must hand it exactly [].
  assert.deepStrictEqual(memory.queryTraps(root, NEEDLE), [],
    'queryTraps returns exactly [] when every backend is missing or disabled');
});

/* ---------------- AC8: Step 5 judge fencing ---------------- */

const JUDGE_ACS = [
  { id: 'AC7', text: 'The system shall degrade every backend to empty hints.' },
  { id: 'AC8', text: 'The judge bundle shall exclude enriched memory context.' }
];
const JUDGE_DIFF_TEXT = 'diff --git a/example.cjs b/example.cjs\n+const fenced = true;\n';
const JUDGE_DIFF = { text: JUDGE_DIFF_TEXT, bytes: Buffer.byteLength(JUDGE_DIFF_TEXT, 'utf8'), truncated: false, files: ['example.cjs'] };
const MEMORY_MARKER = 'ENRICHED-MEMORY-MARKER-ZETA-00136';
const MEMORY_SECTION = `## Project context (sdw-memory)\n- constitution ${MEMORY_MARKER}\n- history ${MEMORY_MARKER}\n`;

function assertJudgeFenced(prompt, label) {
  assert.ok(!prompt.includes(MEMORY_MARKER), `${label}: enriched memory marker is excluded from the judge prompt`);
  assert.ok(!prompt.includes('Project context (sdw-memory)'),
    `${label}: the dispatch Project context section heading is excluded from the judge prompt`);
}

test('00136 AC8: primary judge prompt contains exact criteria and diff and excludes supplied memory context', () => {
  const result = scoreEvaluator.buildJudgePrompt({
    slug: '00136-fencing-fixture',
    acs: JUDGE_ACS,
    diff: JUDGE_DIFF,
    criticity: 'strict',
    skillsRoot: 'skills',
    judge: { model: 'fixture-model' },
    projectContext: MEMORY_SECTION,
    memoryContext: MEMORY_MARKER,
    hints: [{ source: 'constitution', snippet: MEMORY_MARKER }],
    evidence: MEMORY_MARKER,
    transcript: MEMORY_MARKER
  });

  assertJudgeFenced(result.prompt, 'primary judge prompt');
  assert.strictEqual(result.criteriaText,
    '- AC7: The system shall degrade every backend to empty hints.\n'
    + '- AC8: The judge bundle shall exclude enriched memory context.\n',
    'criteriaText is exactly the criteria block, nothing enriched');
  assert.ok(result.prompt.includes('- AC7: The system shall degrade every backend to empty hints.'));
  assert.ok(result.prompt.includes('- AC8: The judge bundle shall exclude enriched memory context.'));
  assert.ok(result.prompt.includes(JUDGE_DIFF_TEXT), 'the prompt carries the supplied diff verbatim');
});

test('00136 AC8: split-judge supplementary prompt and subset artifacts exclude supplied memory context', () => {
  const supplementary = scoreEvaluator.buildSupplementaryJudgePrompt({
    slug: '00136-fencing-fixture',
    label: 'subset-a',
    acs: [JUDGE_ACS[0]],
    diff: JUDGE_DIFF,
    criticity: 'strict',
    skillsRoot: 'skills',
    projectContext: MEMORY_SECTION,
    memoryContext: MEMORY_MARKER,
    hints: [{ snippet: MEMORY_MARKER }]
  });
  assertJudgeFenced(supplementary.prompt, 'supplementary judge prompt');
  assert.strictEqual(supplementary.criteriaText, '- AC7: The system shall degrade every backend to empty hints.\n');

  const subset = scoreEvaluator.buildSplitSubsetArtifacts({
    slug: '00136-fencing-fixture',
    label: 'sub1',
    acs: JUDGE_ACS,
    criterionIds: ['AC7'],
    uncappedDiffText: JUDGE_DIFF_TEXT,
    projectContext: MEMORY_SECTION,
    memoryContext: MEMORY_MARKER
  });
  assert.strictEqual(subset.valid, true, `subset build succeeds: ${JSON.stringify(subset.errors)}`);
  assertJudgeFenced(subset.data.prompt, 'split subset prompt');
  assert.strictEqual(subset.data.criteriaText, '- AC7: The system shall degrade every backend to empty hints.\n');
  assert.strictEqual(subset.data.diffText, JUDGE_DIFF_TEXT, 'subset diff is exactly the carved diff');
});

test('00136 AC8: judge dispatch envelope carries no enriched memory context', () => {
  const envelope = scoreEvaluator.buildJudgeEnvelope({
    slug: '00136-fencing-fixture',
    runId: 'run-fencing-fixture',
    targetRoot: REPO_ROOT,
    acs: JUDGE_ACS,
    diff: JUDGE_DIFF,
    judge: { model: 'fixture-model' },
    projectContext: MEMORY_SECTION,
    memoryContext: MEMORY_MARKER,
    hints: [{ snippet: MEMORY_MARKER }]
  });

  assert.ok(!JSON.stringify(envelope).includes(MEMORY_MARKER),
    'the serialized envelope excludes the memory marker');
  for (const key of ['projectContext', 'memoryContext', 'hints', 'constitutionHints', 'historyHints']) {
    assert.ok(!(key in envelope), `the envelope has no ${key} key`);
  }
});

test('00136 AC8: Step 5 producers never consult memory (producer source fencing)', () => {
  const evaluator = fs.readFileSync(
    path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'score_evaluator.cjs'), 'utf8');
  assert.ok(!evaluator.includes('projectContext'), 'score_evaluator.cjs never mentions projectContext');
  assert.ok(!evaluator.includes('consultMemory'), 'score_evaluator.cjs never calls consultMemory');
  assert.ok(!evaluator.includes('queryMemory'), 'score_evaluator.cjs never calls queryMemory');

  // Named producers outside the judge builder itself: the Step 5 call site
  // in sdw_run.cjs and the sandbox-promote call site in sandbox.cjs must
  // not pass enriched memory context into buildJudgePrompt.
  for (const rel of ['skills/sdw-run/scripts/sdw_run.cjs', 'skills/sdw-run/scripts/sandbox.cjs']) {
    const source = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
    let at = source.indexOf('buildJudgePrompt({');
    assert.ok(at >= 0, `${rel} calls buildJudgePrompt`);
    while (at >= 0) {
      const end = source.indexOf('});', at);
      const callSlice = source.slice(at, end + 3);
      assert.ok(!callSlice.includes('projectContext'), `${rel}: buildJudgePrompt call passes no projectContext`);
      assert.ok(!callSlice.includes('memoryContext'), `${rel}: buildJudgePrompt call passes no memoryContext`);
      assert.ok(!callSlice.includes('consultMemory'), `${rel}: buildJudgePrompt call consults no memory`);
      at = source.indexOf('buildJudgePrompt({', end + 3);
    }
  }
});

/* ---------------- AC9: sdw-rules MEMORY-FIRST obligation ---------------- */

function memoryFirstSection() {
  const content = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-rules', 'SKILL.md'), 'utf8');
  const start = content.indexOf('MEMORY-FIRST');
  assert.ok(start >= 0, 'sdw-rules SKILL.md carries a MEMORY-FIRST directive');
  const next = content.indexOf('\n## ', start);
  return { content, section: next >= 0 ? content.slice(start, next) : content.slice(start) };
}

test('00136 AC9: MEMORY-FIRST names authoring and dispatch consult points and constitution and history sources', () => {
  const { section } = memoryFirstSection();
  assert.ok(section.includes('sdw-memory'), 'MEMORY-FIRST routes the consult through the sdw-memory wrapper');
  assert.match(section, /authoring/i,
    'MEMORY-FIRST names spec/issue authoring as a consult point');
  assert.match(section, /dispatch/i,
    'MEMORY-FIRST names task/fix dispatch as a consult point');
  assert.match(section, /constitution/i,
    'MEMORY-FIRST names the constitution source');
  assert.match(section, /history/i,
    'MEMORY-FIRST names the execution-history source');
});

test('00136 AC9: sdw-rules SKILL.md stays within the 80-line Tier-1 budget and doctor passes', () => {
  const { content } = memoryFirstSection();
  const lines = content.split(/\r?\n/);
  assert.ok(lines.length <= 80, `sdw-rules SKILL.md must be <= 80 lines (actual: ${lines.length})`);
  const doctor = sdwRules.cmdDoctor({ root: REPO_ROOT });
  assert.strictEqual(doctor.passed, true, 'sdw-rules doctor passes with the MEMORY-FIRST directive in place');
});

test('00136 AC9: mechanism lives only in memory_protocol.md, never in the sdw-rules Tier-1 text', () => {
  const { content } = memoryFirstSection();
  for (const token of ['consult-skipped', 'consultMemory', 'queryMemory', '--backend', 'backendsEnabled', '.sdw/state']) {
    assert.ok(!content.includes(token),
      `sdw-rules SKILL.md carries no mechanism token "${token}"; mechanism belongs in memory_protocol.md`);
  }

  const protocol = fs.readFileSync(
    path.join(REPO_ROOT, 'skills', 'sdw-memory', 'references', 'memory_protocol.md'), 'utf8');
  assert.ok(protocol.includes('constitution:consult-skipped'),
    'memory_protocol.md pins the exact constitution:consult-skipped mechanism');
  assert.ok(protocol.includes('history:consult-skipped'),
    'memory_protocol.md pins the exact history:consult-skipped mechanism');
  assert.match(protocol, /Discovery Order/, 'memory_protocol.md owns the discovery-order mechanism');
  assert.match(protocol, /consultMemory/, 'memory_protocol.md owns the consultMemory section contract');
  assert.ok(protocol.includes('memory.backends.history'),
    'memory_protocol.md owns the backend-selection mechanism');
});
