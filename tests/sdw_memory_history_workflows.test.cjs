'use strict';

// Spec 00136 (issue #206), Task 2: execution-history queries and consumer
// wiring. AC4: a completed run or fix round queried by spec slug, task id,
// and touched file returns what was asked and decided, secrets redacted,
// no duplicate records on re-indexing. History is the `history` backend of
// sdw-memory query/consultMemory (missing memory.backends.history means
// enabled), hints carry source "history" plus specSlug/taskId/path
// provenance, and `history:consult-skipped` is the exact skipped report.
// AC5: sdw-run implement (dispatchNextTask) and review-fix
// (cmdReviewSubmit) dispatch prompts carry a bounded
// `## Project context (sdw-memory)` section with provenance labels; the
// section budget pinned here is 4000 chars even over an oversized corpus.
// AC6: sdw-fixer per-finding details list constitution and history in
// sourcesConsulted as `constitution:<n> hints` / `history:<n> hints`, or
// the exact `constitution:consult-skipped` / `history:consult-skipped`.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

process.env.SDW_MEMORY_NO_MEMO = '1';
const memory = require('../skills/sdw-memory/scripts/sdw_memory.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const CLI = path.join(REPO_ROOT, 'skills', 'sdw-memory', 'scripts', 'sdw_memory.cjs');
const SPEC_SLUG = '00099-history-fixture-spec';
const RUN_ID = 'run-1000-history-fixture';
const TASK_ID = 'task-1-impl';
const TARGET = 'skills/example/target.cjs';
const ASKED = 'asked-retry-backoff-alpha';
const DECIDED = 'decided-bounded-retry-with-jitter';
const FIX_ASKED = 'fix-asked-remove-duplicate-retry';
const FIX_DECIDED = 'fix-decided-removed-duplicate-retry';
const CONSTITUTION_MARKER = 'constitution-current-state-marker-zeta';
const SECRET_LIVE = 'sk-live-SECRETVALUE123';
const SECRET_BEARER = 'TOKENVALUE999';
const SECRET_PASSWORD = 'hunter2secret';
const PROJECT_CONTEXT_BUDGET = 4000;
const HISTORY_SNIPPET_BUDGET = 1000;
const RUN_DIR_REL = `.sdw/state/${SPEC_SLUG}/${RUN_ID}`;
const PROMPT_REL = `${RUN_DIR_REL}/task-${TASK_ID}.prompt.md`;
const EVIDENCE_REL = `${RUN_DIR_REL}/task-${TASK_ID}.evidence.json`;
const FIX_PROMPT_REL = `${RUN_DIR_REL}/step-7-fix-round-1.prompt.md`;
const FIX_EVIDENCE_REL = `${RUN_DIR_REL}/step-7-fix-round-1.evidence.json`;
const AREA_REL = '.sdw/specs/constitution/area-sdw-memory.md';

const ROUTER = `# Product Constitution — fixture
<!-- sdw-constitution:managed -->
- Updated: 2026-01-01 · Specs folded: 1 · Areas: 1
## Areas
| Area | Summary | Specs | Details |
|---|---|---|---|
| sdw-memory | ${SPEC_SLUG} ${CONSTITUTION_MARKER} for ${TARGET} | 1 | [area-sdw-memory.md](constitution/area-sdw-memory.md) |
## Implemented specs
| Order | Prefix | Slug | Title | Area |
|---|---|---|---|---|
| 1 | 00099 | ${SPEC_SLUG} | History fixture baseline | sdw-memory |
<!-- /sdw-constitution:managed -->
`;

const AREA = `# Area — sdw-memory
<!-- sdw-constitution:managed area:sdw-memory -->
## Current state
<!-- sdw-constitution:agent-state area:sdw-memory -->
<!-- synthesized-through: 1 -->
${SPEC_SLUG} ${CONSTITUTION_MARKER}: ${TARGET} must keep retry bounded, and debugger statements are removed before review.
<!-- /sdw-constitution:agent-state -->
## Target files
- \`${TARGET}\`
## Delivered features
| Prefix | Feature |
|---|---|
| 00099 | History fixture baseline |
<!-- /sdw-constitution:managed -->
`;

function writeConfig(root, { constitutionEnabled = false, historyBackend, constitutionBackend } = {}) {
  const backends = { wsMemo: false, traps: false, files: false };
  if (historyBackend !== undefined) backends.history = historyBackend;
  if (constitutionBackend !== undefined) backends.constitution = constitutionBackend;
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    stateDir: '{projectRoot}/.sdw/state',
    constitution: {
      enabled: constitutionEnabled,
      file: '{specsDir}/constitution.md',
      areasDir: '{fileDir}/constitution'
    },
    memory: { backends }
  }, null, 2), 'utf8');
}

function writeConstitution(root) {
  fs.mkdirSync(path.join(root, '.sdw', 'specs', 'constitution'), { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'specs', 'constitution.md'), ROUTER, 'utf8');
  fs.writeFileSync(path.join(root, AREA_REL), AREA, 'utf8');
}

function writeHistoryFixture(root, { oversized = false } = {}) {
  const runDir = path.join(root, RUN_DIR_REL);
  fs.mkdirSync(runDir, { recursive: true });
  const prompt = [
    `# Implementation Task Prompt: ${TASK_ID} (${SPEC_SLUG})`,
    `- **Task ID:** ${TASK_ID}`,
    `- **Specification Slug:** ${SPEC_SLUG}`,
    `- ${ASKED}: add retry backoff to ${TARGET} using token ${SECRET_LIVE} and password=${SECRET_PASSWORD}`,
    `- prior finding no_debugger_statements at buggy.js in ${SPEC_SLUG}`,
    `filler-${'x'.repeat(4000)}`,
    ''
  ].join('\n');
  fs.writeFileSync(path.join(root, PROMPT_REL), prompt, 'utf8');
  fs.writeFileSync(path.join(root, EVIDENCE_REL), JSON.stringify({
    taskId: TASK_ID,
    status: 'success',
    acIds: ['AC4'],
    filesChanged: [TARGET],
    summary: `DONE ${DECIDED} for ${SPEC_SLUG} ${TASK_ID}; prior no_debugger_statements fix in buggy.js; header was Bearer ${SECRET_BEARER}`
  }, null, 2), 'utf8');
  fs.writeFileSync(path.join(root, FIX_PROMPT_REL), [
    `# Code Review Remediation Brief: ${SPEC_SLUG} (Round 1)`,
    `- ${FIX_ASKED}: remove duplicate retry in ${TARGET}`,
    ''
  ].join('\n'), 'utf8');
  fs.writeFileSync(path.join(root, FIX_EVIDENCE_REL), JSON.stringify({
    modifiedFiles: [TARGET],
    summary: `${FIX_DECIDED} for ${SPEC_SLUG} ${TASK_ID} in ${TARGET}`
  }, null, 2), 'utf8');
  fs.writeFileSync(path.join(root, '.sdw', 'state', `${RUN_ID}.state.json`), JSON.stringify({
    runId: RUN_ID,
    specSlug: SPEC_SLUG,
    specPath: `.sdw/specs/${SPEC_SLUG}.md`,
    status: 'completed',
    steps: {
      2: { name: 'refinement', status: 'completed', output: { gapsResolved: [{ chosenOption: `${DECIDED} (${TARGET})` }] } },
      4: { name: 'implementation', status: 'completed', tasks: { [TASK_ID]: { id: TASK_ID, status: 'completed', filesChanged: [TARGET] } } }
    }
  }, null, 2), 'utf8');
  if (oversized) {
    for (let i = 0; i < 24; i += 1) {
      fs.writeFileSync(path.join(runDir, `zz-history-fill-${String(i).padStart(2, '0')}.md`),
        `${SPEC_SLUG} ${TARGET} ${RUN_ID} oversized-history-marker-${i} ${'y'.repeat(1500)}\n`, 'utf8');
    }
  }
  return { prompt, runDir };
}

function setupRoot(options = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-memory-history-'));
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  writeConfig(root, options);
  if (options.withHistory !== false) writeHistoryFixture(root, options);
  if (options.withConstitution) writeConstitution(root);
  return root;
}

function hintPath(hint) {
  return String(hint.path || hint.file || hint.sourceFile || hint.provenance || '').replace(/\\/g, '/');
}

function historyHints(result) {
  assert.ok(result && !result.error, `query must not error: ${result && result.error}`);
  return (result.hints || []).filter((h) => h.source === 'history');
}

function assertHistoryHint(result, { taskId, pathSuffix, contains }) {
  const hints = historyHints(result);
  assert.ok(hints.length >= 1, `at least one history hint is returned; got sources=${JSON.stringify(result.sources)}`);
  const hit = hints.find((h) =>
    (taskId === undefined || h.taskId === taskId) &&
    hintPath(h).endsWith(pathSuffix) &&
    JSON.stringify(h).includes(contains));
  assert.ok(hit,
    `a history hint carries taskId=${taskId}, provenance ending "${pathSuffix}", and content "${contains}"; got ${JSON.stringify(hints)}`);
  assert.strictEqual(hit.specSlug, SPEC_SLUG, 'the hint carries the exact specSlug provenance');
  return hit;
}

function runCli(root, args) {
  const env = { ...process.env, SDW_MEMORY_NO_MEMO: '1' };
  delete env.NODE_TEST_CONTEXT;
  return spawnSync(process.execPath, [CLI, ...args, '--root', root], { encoding: 'utf8', env });
}

function projectContextSection(prompt) {
  const match = prompt.match(/^## Project context \(sdw-memory\)[^\n]*\n/m);
  assert.ok(match, 'dispatch prompt carries a ## Project context (sdw-memory) section');
  const rest = prompt.slice(match.index + match[0].length);
  const next = rest.search(/\n## /);
  return next >= 0 ? rest.slice(0, next) : rest;
}

function assertProjectContext(prompt, label) {
  const section = projectContextSection(prompt);
  assert.ok(section.length <= PROJECT_CONTEXT_BUDGET,
    `${label}: Project context section is bounded at ${PROJECT_CONTEXT_BUDGET} chars; got ${section.length}`);
  assert.match(section, /constitution/i, `${label}: section labels constitution provenance`);
  assert.match(section, /history/i, `${label}: section labels history provenance`);
  assert.ok(section.includes(AREA_REL),
    `${label}: section names the constitution artifact ${AREA_REL}; got:\n${section.slice(0, 800)}`);
  assert.ok(section.includes(PROMPT_REL),
    `${label}: section names the history artifact ${PROMPT_REL}; got:\n${section.slice(0, 800)}`);
  assert.ok(section.includes(CONSTITUTION_MARKER),
    `${label}: section surfaces constitution current-state content`);
  assert.ok(section.includes(ASKED),
    `${label}: section surfaces what a prior task was asked`);
  return section;
}

function captureConsole(fn) {
  const lines = [];
  const orig = { log: console.log, warn: console.warn, error: console.error };
  const sink = (...args) => lines.push(args.map(String).join(' '));
  console.log = sink;
  console.warn = sink;
  console.error = sink;
  try {
    return { result: fn(), output: lines.join('\n') };
  } finally {
    console.log = orig.log;
    console.warn = orig.warn;
    console.error = orig.error;
  }
}

/* ---------------- AC4: execution history queries ---------------- */

test('00136 AC4: query by spec slug returns what was asked with specSlug and artifact provenance', (t) => {
  const root = setupRoot();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const explicit = memory.queryMemory(root, SPEC_SLUG, { backend: 'history' });
  const hit = assertHistoryHint(explicit, { pathSuffix: `task-${TASK_ID}.prompt.md`, contains: ASKED });
  assert.ok(String(hit.snippet || '').length <= HISTORY_SNIPPET_BUDGET,
    `history excerpt is bounded at ${HISTORY_SNIPPET_BUDGET} chars; got ${String(hit.snippet || '').length}`);

  const auto = memory.queryMemory(root, SPEC_SLUG, { backend: 'auto' });
  assertHistoryHint(auto, { pathSuffix: `task-${TASK_ID}.prompt.md`, contains: ASKED });
  assert.ok((auto.sources || []).some((s) => /^history:\d+ hints$/.test(s)),
    `auto discovery reports a history hint count; got ${JSON.stringify(auto.sources)}`);

  const consulted = memory.consultMemory(root, SPEC_SLUG, { backends: ['history'] });
  assert.strictEqual(consulted.history.skipped, false, 'consultMemory reports history as consulted');
  assert.ok(consulted.history.hints.some((h) => h.source === 'history' && h.specSlug === SPEC_SLUG));

  const cli = runCli(root, ['query', SPEC_SLUG, '--backend', 'history', '--json']);
  assert.strictEqual(cli.status, 0, `CLI history query exits 0: ${cli.stderr}`);
  assertHistoryHint(JSON.parse(cli.stdout), { pathSuffix: `task-${TASK_ID}.prompt.md`, contains: ASKED });
});

test('00136 AC4: query by task id returns what was decided from the evidence artifact', (t) => {
  const root = setupRoot();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const result = memory.queryMemory(root, TASK_ID, { backend: 'history' });
  assertHistoryHint(result, { taskId: TASK_ID, pathSuffix: `task-${TASK_ID}.evidence.json`, contains: DECIDED });
});

test('00136 AC4: query by touched file returns the completed record for that file', (t) => {
  const root = setupRoot();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const result = memory.queryMemory(root, TARGET, { backend: 'history' });
  const hit = assertHistoryHint(result, { pathSuffix: `task-${TASK_ID}.evidence.json`, contains: DECIDED });
  assert.ok(JSON.stringify(hit.filesChanged || hit).includes(TARGET) || JSON.stringify(result).includes(TARGET),
    'the touched-file record names the queried file');
});

test('00136 AC4: query of a fix round returns what the fix round decided', (t) => {
  const root = setupRoot();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const byAsked = memory.queryMemory(root, FIX_ASKED, { backend: 'history' });
  assertHistoryHint(byAsked, { pathSuffix: 'step-7-fix-round-1.prompt.md', contains: FIX_ASKED });

  const byDecided = memory.queryMemory(root, FIX_DECIDED, { backend: 'history' });
  assertHistoryHint(byDecided, { pathSuffix: 'step-7-fix-round-1.evidence.json', contains: FIX_DECIDED });
});

test('00136 AC4: history hints redact secrets and never surface the raw values', (t) => {
  const root = setupRoot();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  for (const text of [SPEC_SLUG, TASK_ID, TARGET, FIX_DECIDED]) {
    const result = memory.queryMemory(root, text, { backend: 'history' });
    const serialized = JSON.stringify(historyHints(result));
    assert.ok(!serialized.includes(SECRET_LIVE), 'live-key secret is redacted from history hints');
    assert.ok(!serialized.includes(SECRET_BEARER), 'bearer token is redacted from history hints');
    assert.ok(!serialized.includes(SECRET_PASSWORD), 'password secret is redacted from history hints');
  }
  const serialized = JSON.stringify(historyHints(memory.queryMemory(root, SPEC_SLUG, { backend: 'history' })));
  assert.match(serialized, /redacted/i, 'redaction is explicit in the returned hints');
});

test('00136 CR-002 regression: history redaction covers compound keys, quoted values, and URL userinfo', (t) => {
  const root = setupRoot();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const unitCases = [
    ['MY_API_KEY=fakecompoundkeyalpha1', 'fakecompoundkeyalpha1'],
    ['OPENCODE_API_KEY=fakecompoundkeybravo2', 'fakecompoundkeybravo2'],
    ['client_secret: fakecompoundsecretcharlie3', 'fakecompoundsecretcharlie3'],
    ['aws_secret_access_key = fakecompoundsecretdelta4', 'fakecompoundsecretdelta4'],
    ['password: "fakequotedpasswordecho5"', 'fakequotedpasswordecho5'],
    [`password: 'fakequotedpasswordfoxtrot6'`, 'fakequotedpasswordfoxtrot6'],
    ['dial https://svcuser:fakeurlpasswordgold7@example.com/x', 'fakeurlpasswordgold7']
  ];
  for (const [text, secret] of unitCases) {
    const redacted = memory.redactHistorySecrets(text);
    assert.ok(!redacted.includes(secret), `secret value is redacted from: ${text}`);
    assert.match(redacted, /\[redacted\]/, `redaction is explicit for: ${text}`);
  }

  // Integration: the same shapes inside a history artifact never surface raw
  // in returned hints.
  const secrets = unitCases.map(([, secret]) => secret);
  fs.writeFileSync(path.join(root, RUN_DIR_REL, 'legacy-secret-shapes.md'), [
    `legacy secret shapes marker-crimson-7 for ${SPEC_SLUG}`,
    ...unitCases.map(([text]) => text),
    ''
  ].join('\n'), 'utf8');
  const result = memory.queryMemory(root, 'marker-crimson-7', { backend: 'history' });
  const hit = assertHistoryHint(result, { pathSuffix: 'legacy-secret-shapes.md', contains: 'marker-crimson-7' });
  const serialized = JSON.stringify(hit);
  for (const secret of secrets) {
    assert.ok(!serialized.includes(secret), 'raw secret shape never surfaces in history hints');
  }
  assert.match(serialized, /redacted/i, 'history hint shows explicit redaction');
});

test('00136 CR-002 round-2 regression: quoted values stay well-formed, escaped quotes and //authority or bracketed keys redact', (t) => {
  const root = setupRoot();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  // Exact-output cases pin well-formedness: no `[redacted]]"` double-processing
  // remnant, quotes (or backslash-escaped quotes) preserved around [redacted].
  const exactCases = [
    ['password: "round2secretAlpha1"', 'password: "[redacted]"'],
    [`password: 'round2secretBravo2'`, `password: '[redacted]'`],
    [JSON.stringify({ password: 'round2secretCharlie3' }), '{"password":"[redacted]"}'],
    [JSON.stringify({ note: 'password: "round2secretDelta4" end' }), JSON.stringify({ note: 'password: "[redacted]" end' })],
    [JSON.stringify({ note: 'token="round2secretIndia9" end' }), JSON.stringify({ note: 'token="[redacted]" end' })],
    ['//svcuser:round2secretEcho5@db.example.com/path', '//svcuser:[redacted]@db.example.com/path'],
    ['[password]: round2secretFoxtrot6', '[password]: [redacted]'],
    ['[password]: "round2secretGolf7"', '[password]: "[redacted]"'],
    ['https://svcuser:p@ssround2secretHotel8@db.example.com/path', 'https://svcuser:[redacted]@db.example.com/path']
  ];
  const secrets = [
    'round2secretAlpha1', 'round2secretBravo2', 'round2secretCharlie3', 'round2secretDelta4',
    'round2secretEcho5', 'round2secretFoxtrot6', 'round2secretGolf7',
    'p@ssround2secretHotel8', 'ssround2secretHotel8', 'round2secretIndia9'
  ];
  for (const [input, expected] of exactCases) {
    const redacted = memory.redactHistorySecrets(input);
    assert.strictEqual(redacted, expected, `exact well-formed redaction for: ${input}`);
    assert.ok(!redacted.includes('[redacted]]'), `no double-processed remnant for: ${input}`);
  }
  // Escaped-quote output is still parseable JSON with the secret gone.
  const escaped = memory.redactHistorySecrets(exactCases[3][0]);
  assert.strictEqual(JSON.parse(escaped).note, 'password: "[redacted]" end');

  // Integration: the same shapes inside a history artifact never surface raw
  // (or malformed) in returned hints.
  fs.writeFileSync(path.join(root, RUN_DIR_REL, 'legacy-secret-shapes-round2.md'), [
    `legacy secret shapes round2 marker-juniper-2 for ${SPEC_SLUG}`,
    ...exactCases.map(([input]) => input),
    ''
  ].join('\n'), 'utf8');
  const result = memory.queryMemory(root, 'marker-juniper-2', { backend: 'history' });
  const hit = assertHistoryHint(result, { pathSuffix: 'legacy-secret-shapes-round2.md', contains: 'marker-juniper-2' });
  const serialized = JSON.stringify(hit);
  for (const secret of secrets) {
    assert.ok(!serialized.includes(secret), 'raw round-2 secret shape never surfaces in history hints');
  }
  assert.ok(!serialized.includes('[redacted]]'), 'no malformed double-processed redaction in history hints');
  assert.match(serialized, /redacted/i, 'history hint shows explicit redaction');
});

test('00136 CR-002 round-3 regression: bracketed quoted keys and inner escaped quotes/backslashes redact well-formed', (t) => {
  const root = setupRoot();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  // Exact-output cases: bracketed quoted keys redact, inner escaped quotes
  // and backslashes inside quoted values do not leak their tails, opening
  // and closing quotes (or backslash-escaped quotes) stay preserved.
  const exactCases = [
    ['["password"]: round3secretAlpha1', '["password"]: [redacted]'],
    ["['password']: round3secretBravo2", "['password']: [redacted]"],
    ['["api_key"]="round3secretCharlie3"', '["api_key"]="[redacted]"'],
    ['["password"]: "round3secretGolf7"', '["password"]: "[redacted]"'],
    [JSON.stringify({ note: 'password: "ab\\"cdround3secretDelta4" end' }), JSON.stringify({ note: 'password: "[redacted]" end' })],
    ["password: 'ab\\'cdround3secretEcho5'", "password: '[redacted]'"],
    [JSON.stringify({ note: 'password: "super\\round3secretFoxtrot6" end' }), JSON.stringify({ note: 'password: "[redacted]" end' })],
    [JSON.stringify({ password: 'ab\\"cdround3secretHotel8' }), '{"password":"[redacted]"}'],
    ['["password"] mention only', '["password"] mention only'],
    ['password policy: something', 'password policy: something']
  ];
  const secrets = [
    'round3secretAlpha1', 'round3secretBravo2', 'round3secretCharlie3', 'round3secretDelta4',
    'cdround3secretDelta4', 'round3secretEcho5', 'round3secretFoxtrot6', 'round3secretGolf7',
    'cdround3secretHotel8'
  ];
  for (const [input, expected] of exactCases) {
    const redacted = memory.redactHistorySecrets(input);
    assert.strictEqual(redacted, expected, `exact well-formed redaction for: ${input}`);
    assert.strictEqual(memory.redactHistorySecrets(redacted), redacted, `redaction is idempotent for: ${input}`);
    for (const secret of secrets) {
      assert.ok(!redacted.includes(secret), `raw secret never surfaces for: ${input}`);
    }
  }
  // JSON-encoded outputs stay parseable with the secret gone.
  assert.strictEqual(JSON.parse(memory.redactHistorySecrets(exactCases[4][0])).note, 'password: "[redacted]" end');
  assert.strictEqual(JSON.parse(memory.redactHistorySecrets(exactCases[6][0])).note, 'password: "[redacted]" end');
  assert.strictEqual(JSON.parse(memory.redactHistorySecrets(exactCases[7][0])).password, '[redacted]');

  // Integration: the same shapes inside a history artifact never surface
  // raw in returned hints.
  fs.writeFileSync(path.join(root, RUN_DIR_REL, 'legacy-secret-shapes-round3.md'), [
    `legacy secret shapes round3 marker-linden-3 for ${SPEC_SLUG}`,
    ...exactCases.map(([input]) => input),
    ''
  ].join('\n'), 'utf8');
  const result = memory.queryMemory(root, 'marker-linden-3', { backend: 'history' });
  const hit = assertHistoryHint(result, { pathSuffix: 'legacy-secret-shapes-round3.md', contains: 'marker-linden-3' });
  const serialized = JSON.stringify(hit);
  for (const secret of secrets) {
    assert.ok(!serialized.includes(secret), 'raw round-3 secret shape never surfaces in history hints');
  }
  assert.match(serialized, /redacted/i, 'history hint shows explicit redaction');
});

test('00136 CR-002 round-4 regression: escaped-quoted keys in JSON strings and JSON-layer single-quote inner escapes redact well-formed', (t) => {
  const root = setupRoot();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  // Exact-output cases: keys delimited by \" inside a JSON string (the
  // JSON-in-JSON serialized form) and single-quote inner escapes at the
  // JSON layer redact without leaking tails, opening/closing delimiters
  // stay preserved, and JSON-encoded outputs stay parseable.
  const exactCases = [
    [JSON.stringify({ note: JSON.stringify({ password: 'round4secretAlpha1' }) }), JSON.stringify({ note: JSON.stringify({ password: '[redacted]' }) })],
    [JSON.stringify({ note: '{"password" : "round4secretBravo2"}' }), JSON.stringify({ note: '{"password" : "[redacted]"}' })],
    [JSON.stringify({ note: JSON.stringify({ api_key: 'round4secretCharlie3' }) }), JSON.stringify({ note: JSON.stringify({ api_key: '[redacted]' }) })],
    [JSON.stringify({ note: '"password": round4secretDelta4' }), JSON.stringify({ note: '"password": [redacted]' })],
    [JSON.stringify({ note: "password: 'ab\\'cdround4secretEcho5' end" }), JSON.stringify({ note: "password: '[redacted]' end" })],
    ['\\"password\\": round4secretFoxtrot6', '\\"password\\": [redacted]'],
    ['\\"password\\": \\"round4secretGolf7\\"', '\\"password\\": \\"[redacted]\\"' ],
    ['[\\"password\\"]: round4secretHotel8', '[\\"password\\"]: [redacted]'],
    ['[\\"password\\"]: \\"round4secretIndia9\\"', '[\\"password\\"]: \\"[redacted]\\"' ],
    ["\\'password\\': round4secretJuliet0", "\\'password\\': [redacted]"],
    [JSON.stringify({ note: '["password"]: round4secretKilo1' }), JSON.stringify({ note: '["password"]: [redacted]' })],
    [JSON.stringify({ note: JSON.stringify({ password: 'ab"cdround4secretLima2' }) }), JSON.stringify({ note: JSON.stringify({ password: '[redacted]' }) })],
    [JSON.stringify({ note: 'password: "abc\\" end' }), JSON.stringify({ note: 'password: "[redacted]" end' })],
    [JSON.stringify({ note: JSON.stringify({ note: "password: 'ab\\'cdround4secretMike3' end" }) }), JSON.stringify({ note: JSON.stringify({ note: "password: '[redacted]' end" }) })],
    [JSON.stringify({ note: "password: 'ab\\'cdround4secretNovember4' end" }), JSON.stringify({ note: "password: '[redacted]' end" })]
  ];
  const secrets = [
    'round4secretAlpha1', 'round4secretBravo2', 'round4secretCharlie3', 'round4secretDelta4',
    'round4secretEcho5', 'cdround4secretEcho5', 'round4secretFoxtrot6', 'round4secretGolf7',
    'round4secretHotel8', 'round4secretIndia9', 'round4secretJuliet0', 'round4secretKilo1',
    'round4secretLima2', 'cdround4secretLima2', 'round4secretMike3', 'cdround4secretMike3',
    'round4secretNovember4', 'cdround4secretNovember4'
  ];
  for (const [input, expected] of exactCases) {
    const redacted = memory.redactHistorySecrets(input);
    assert.strictEqual(redacted, expected, `exact well-formed redaction for: ${input}`);
    assert.strictEqual(memory.redactHistorySecrets(redacted), redacted, `redaction is idempotent for: ${input}`);
    for (const secret of secrets) {
      assert.ok(!redacted.includes(secret), `raw secret never surfaces for: ${input}`);
    }
    if (input.startsWith('{')) {
      assert.doesNotThrow(() => JSON.parse(redacted), `JSON-encoded output stays parseable for: ${input}`);
    }
  }
  assert.strictEqual(JSON.parse(memory.redactHistorySecrets(exactCases[0][0])).note, '{"password":"[redacted]"}');
  assert.strictEqual(JSON.parse(memory.redactHistorySecrets(exactCases[4][0])).note, "password: '[redacted]' end");

  // Integration: the same shapes inside a history artifact never surface
  // raw in returned hints.
  fs.writeFileSync(path.join(root, RUN_DIR_REL, 'legacy-secret-shapes-round4.md'), [
    `legacy secret shapes round4 marker-magnolia-4 for ${SPEC_SLUG}`,
    ...exactCases.map(([input]) => input),
    ''
  ].join('\n'), 'utf8');
  const result = memory.queryMemory(root, 'marker-magnolia-4', { backend: 'history' });
  const hit = assertHistoryHint(result, { pathSuffix: 'legacy-secret-shapes-round4.md', contains: 'marker-magnolia-4' });
  const serialized = JSON.stringify(hit);
  for (const secret of secrets) {
    assert.ok(!serialized.includes(secret), 'raw round-4 secret shape never surfaces in history hints');
  }
  assert.match(serialized, /redacted/i, 'history hint shows explicit redaction');
});

test('00136 CR-002 round-5 regression: unicode-escaped JSON keys and backslash runs >=8 before closing delimiters redact well-formed', (t) => {
  const root = setupRoot();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  // Exact-output cases: \uXXXX-escaped JSON keys (direct, spaced, nested,
  // and JSON-in-JSON) redact pair-wise with the key spelling preserved;
  // backslash runs >=8 before closing key delimiters (bare, single-quoted,
  // bracketed, and inside JSON-note strings) redact the value with the run
  // preserved; odd value-quote runs redact without leaking their tails.
  const bs = (n) => '\\'.repeat(n);
  const exactCases = [
    ['{"\\u0070assword":"round5secretAlpha1"}', '{"\\u0070assword":"[redacted]"}'],
    ['{"pass\\u0077ord":"round5secretBravo2"}', '{"pass\\u0077ord":"[redacted]"}'],
    ['{"api\\u005fkey":"round5secretCharlie3"}', '{"api\\u005fkey":"[redacted]"}'],
    ['{"\\u0050ASSWORD":"round5secretDelta4"}', '{"\\u0050ASSWORD":"[redacted]"}'],
    ['{"secr\\u0065t":"round5secretEcho5"}', '{"secr\\u0065t":"[redacted]"}'],
    ['{"\\u0070\\u0061\\u0073\\u0073\\u0077\\u006f\\u0072\\u0064":"round5secretFoxtrot6"}', '{"\\u0070\\u0061\\u0073\\u0073\\u0077\\u006f\\u0072\\u0064":"[redacted]"}'],
    ['{ "\\u0070assword" : "round5secretGolf7" , "x": 1}', '{ "\\u0070assword" : "[redacted]" , "x": 1}'],
    ['{"outer":{"\\u0070assword":"round5secretHotel8"}}', '{"outer":{"\\u0070assword":"[redacted]"}}'],
    [JSON.stringify({ note: '{"\\u0070assword":"round5secretIndia9"}' }), JSON.stringify({ note: '{"\\u0070assword":"[redacted]"}' })],
    ['\\u0070assword: round5secretJuliet0', '\\u0070assword: [redacted]'],
    ['\\u0050ASSWORD: round5secretKilo1', '\\u0050ASSWORD: [redacted]'],
    ['"\\u0070assword": "round5secretLima2"', '"\\u0070assword": "[redacted]"'],
    [`"password${bs(8)}": "round5secretMike3"`, `"password${bs(8)}": "[redacted]"`],
    [`"password${bs(15)}": "round5secretNovember4"`, `"password${bs(15)}": "[redacted]"`],
    [`'password${bs(9)}': 'round5secretOscar5'`, `'password${bs(9)}': '[redacted]'`],
    [`["password${bs(16)}"]: round5secretPapa6`, `["password${bs(16)}"]: [redacted]`],
    [`${bs(15)}"password${bs(15)}": "round5secretQuebec7"`, `${bs(15)}"password${bs(15)}": "[redacted]"`],
    [JSON.stringify({ note: `"password${bs(8)}": "round5secretRomeo8"` }), JSON.stringify({ note: `"password${bs(8)}": "[redacted]"` })],
    [`"password":${bs(9)}"round5secretSierra9"`, '"password":[redacted]"'],
    ['{"\\u0070assword":12345678}', '{"\\u0070assword":"[redacted]"}'],
    ['{"password":{"v":"round5secretTango0"}}', '{"password":"[redacted]"}'],
    ['{"\\u0070assword":"round5secretUniform1\\\\","user":"bob"}', '{"\\u0070assword":"[redacted]","user":"bob"}']
  ];
  const secrets = [
    'round5secretAlpha1', 'round5secretBravo2', 'round5secretCharlie3', 'round5secretDelta4',
    'round5secretEcho5', 'round5secretFoxtrot6', 'round5secretGolf7', 'round5secretHotel8',
    'round5secretIndia9', 'round5secretJuliet0', 'round5secretKilo1', 'round5secretLima2',
    'round5secretMike3', 'round5secretNovember4', 'round5secretOscar5', 'round5secretPapa6',
    'round5secretQuebec7', 'round5secretRomeo8', 'round5secretSierra9', 'round5secretTango0',
    'round5secretUniform1'
  ];
  for (const [input, expected] of exactCases) {
    const redacted = memory.redactHistorySecrets(input);
    assert.strictEqual(redacted, expected, `exact well-formed redaction for: ${input}`);
    assert.strictEqual(memory.redactHistorySecrets(redacted), redacted, `redaction is idempotent for: ${input}`);
    for (const secret of secrets) {
      assert.ok(!redacted.includes(secret), `raw secret never surfaces for: ${input}`);
    }
    if (input.startsWith('{')) {
      assert.doesNotThrow(() => JSON.parse(redacted), `JSON-encoded output stays parseable for: ${input}`);
    }
  }
  assert.strictEqual(JSON.parse(memory.redactHistorySecrets(exactCases[8][0])).note, '{"\\u0070assword":"[redacted]"}');
  assert.strictEqual(JSON.parse(memory.redactHistorySecrets(exactCases[17][0])).note, `"password${bs(8)}": "[redacted]"`);

  // Integration: the same shapes inside a history artifact never surface
  // raw in returned hints.
  fs.writeFileSync(path.join(root, RUN_DIR_REL, 'legacy-secret-shapes-round5.md'), [
    `legacy secret shapes round5 marker-pine-5 for ${SPEC_SLUG}`,
    ...exactCases.map(([input]) => input),
    ''
  ].join('\n'), 'utf8');
  const result = memory.queryMemory(root, 'marker-pine-5', { backend: 'history' });
  const hit = assertHistoryHint(result, { pathSuffix: 'legacy-secret-shapes-round5.md', contains: 'marker-pine-5' });
  const serialized = JSON.stringify(hit);
  for (const secret of secrets) {
    assert.ok(!serialized.includes(secret), 'raw round-5 secret shape never surfaces in history hints');
  }
  assert.match(serialized, /redacted/i, 'history hint shows explicit redaction');
});

test('00136 CR-002 round-6 regression: composite values under unquoted sensitive keys and unbalanced composites redact without leaking tails', (t) => {
  const root = setupRoot();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  // Exact-output cases: balanced array/object values under bare sensitive
  // keys (colon and equals forms, single-quoted and nested members, the
  // same shapes decoded from JSON-note strings) redact to a single
  // [redacted]; unbalanced composites under quoted keys and across lines
  // redact their tail instead of leaking it. Quoted-key balanced
  // composites keep the prior quoted "[redacted]" shape.
  const exactCases = [
    ['password: ["round6secretAlpha1"]', 'password: [redacted]'],
    ['password: {"v":"round6secretBravo2"}', 'password: [redacted]'],
    ['api_key: ["round6secretCharlie3"]', 'api_key: [redacted]'],
    ['client_secret: {"v":"round6secretDelta4"}', 'client_secret: [redacted]'],
    ['password=["round6secretEcho5"]', 'password=[redacted]'],
    ["password: ['round6secretFoxtrot6']", 'password: [redacted]'],
    ['password: [["round6secretGolf7"]]', 'password: [redacted]'],
    ['password: [{"v":"round6secretHotel8"}]', 'password: [redacted]'],
    [JSON.stringify({ note: 'password: ["round6secretIndia9"]' }), JSON.stringify({ note: 'password: [redacted]' })],
    [JSON.stringify({ note: 'password: {"v":"round6secretJuliet0"}' }), JSON.stringify({ note: 'password: [redacted]' })],
    [JSON.stringify({ note: 'api_key: ["round6secretKilo1"]' }), JSON.stringify({ note: 'api_key: [redacted]' })],
    ['password: ["round6secretQuebec7"], user: bob', 'password: [redacted], user: bob'],
    ['{"password":["round6secretRomeo8"]}', '{"password":"[redacted]"}'],
    ['token: [round6secretSierra9]', 'token: [redacted]'],
    ['password: [\n"round6secretOscar5"]', 'password: [redacted]'],
    ['{"password":{"v":"round6secretLima2"', '{"password":"[redacted]"'],
    ['{"\\u0070assword":{"v":"round6secretMike3"', '{"\\u0070assword":"[redacted]"'],
    [JSON.stringify({ note: '{"password":{"v":"round6secretNovember4"' }), JSON.stringify({ note: '{"password":"[redacted]"' })],
    ['password: [\n"round6secretPapa6"\n', 'password: [redacted]\n']
  ];
  const secrets = [
    'round6secretAlpha1', 'round6secretBravo2', 'round6secretCharlie3', 'round6secretDelta4',
    'round6secretEcho5', 'round6secretFoxtrot6', 'round6secretGolf7', 'round6secretHotel8',
    'round6secretIndia9', 'round6secretJuliet0', 'round6secretKilo1', 'round6secretLima2',
    'round6secretMike3', 'round6secretNovember4', 'round6secretOscar5', 'round6secretPapa6',
    'round6secretQuebec7', 'round6secretRomeo8', 'round6secretSierra9'
  ];
  for (const [input, expected] of exactCases) {
    const redacted = memory.redactHistorySecrets(input);
    assert.strictEqual(redacted, expected, `exact well-formed redaction for: ${input}`);
    assert.strictEqual(memory.redactHistorySecrets(redacted), redacted, `redaction is idempotent for: ${input}`);
    for (const secret of secrets) {
      assert.ok(!redacted.includes(secret), `raw secret never surfaces for: ${input}`);
    }
    let inputParses = true;
    try { JSON.parse(input); } catch (e) { inputParses = false; }
    if (inputParses) {
      assert.doesNotThrow(() => JSON.parse(redacted), `JSON-encoded output stays parseable for: ${input}`);
    }
  }
  assert.strictEqual(JSON.parse(memory.redactHistorySecrets(exactCases[8][0])).note, 'password: [redacted]');
  assert.strictEqual(JSON.parse(memory.redactHistorySecrets(exactCases[10][0])).note, 'api_key: [redacted]');
  assert.strictEqual(JSON.parse(memory.redactHistorySecrets(exactCases[17][0])).note, '{"password":"[redacted]"');

  // Integration: the same shapes inside a history artifact never surface
  // raw in returned hints (end-to-end shape from the round-6 finding).
  fs.writeFileSync(path.join(root, RUN_DIR_REL, 'legacy-secret-shapes-round6.md'), [
    `legacy secret shapes round6 marker-willow-6 for ${SPEC_SLUG}`,
    ...exactCases.map(([input]) => input),
    ''
  ].join('\n'), 'utf8');
  const result = memory.queryMemory(root, 'marker-willow-6', { backend: 'history' });
  const hit = assertHistoryHint(result, { pathSuffix: 'legacy-secret-shapes-round6.md', contains: 'marker-willow-6' });
  const serialized = JSON.stringify(hit);
  for (const secret of secrets) {
    assert.ok(!serialized.includes(secret), 'raw round-6 secret shape never surfaces in history hints');
  }
  assert.match(serialized, /redacted/i, 'history hint shows explicit redaction');
});

test('00136 CR-002 round-7 regression: multiline-string composites, Authorization composites, and spaced/:=/:: assignment lexicon redact without leaking continuations', (t) => {
  const root = setupRoot();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  // Exact-output cases: a composite member string that closes on a
  // continuation line (or whose closing quote sits after bare secret
  // content on that line) is consumed with the whole composite, so no
  // continuation line survives; Authorization composites redact like
  // other sensitive keys; spaced `api key` and `:=`/`::` separators
  // redact. Siblings after the composite closer stay preserved.
  const exactCases = [
    ['password: ["x"\nround7secretAlpha1"]\nuser: bob', 'password: [redacted]\nuser: bob'],
    ['password: ["part\nround7secretBravo2"]\nuser: bob', 'password: [redacted]\nuser: bob'],
    ["password: ['part\nround7secretCharlie3']\nuser: bob", 'password: [redacted]\nuser: bob'],
    ['password: ["round7secretDelta4A\nround7secretDelta4B"]', 'password: [redacted]'],
    ['{"password":["part\nround7secretEcho5"]}\nuser: bob', '{"password":"[redacted]"}\nuser: bob'],
    [JSON.stringify({ note: 'password: ["x"\nround7secretFoxtrot6"]' }), JSON.stringify({ note: 'password: [redacted]' })],
    ['Authorization: ["round7secretGolf7"]', 'Authorization: [redacted]'],
    ['{"Authorization":["round7secretHotel8"]}', '{"Authorization":"[redacted]"}'],
    ['api key: ["round7secretIndia9"]', 'api key: [redacted]'],
    ['api key: round7secretJuliet0', 'api key: [redacted]'],
    ['password := ["round7secretKilo1"]', 'password := [redacted]'],
    ['password:: ["round7secretLima2"]', 'password:: [redacted]'],
    ['password := round7secretMike3', 'password := [redacted]'],
    ['authorization: {"k":"part\nround7secretNovember4"}', 'authorization: [redacted]'],
    ['password: ["part\nround7secretOscar5", "other"]\nuser: bob', 'password: [redacted]\nuser: bob'],
    ['password: ["a\nb\nround7secretPapa6"]\nuser: bob', 'password: [redacted]\nuser: bob'],
    ['password: ["x"\nround7secretQuebec7"\nuser: bob', 'password: [redacted]\nuser: bob'],
    ['password: ["x"\nround7secretRomeo8\nround7secretRomeo9"]\nuser: bob', 'password: [redacted]\nuser: bob'],
    ['{"password":["x"\nround7secretSierra1"], "user":"bob"}', '{"password":"[redacted]", "user":"bob"}'],
    ['password: "part\nround7secretTango2"', 'password: "[redacted]"'],
    ['Authorization:=["round7secretUniform3"]', 'Authorization:=[redacted]'],
    [JSON.stringify({ note: '{"Authorization":["round7secretVictor4"]}' }), JSON.stringify({ note: '{"Authorization":"[redacted]"}' })]
  ];
  const secrets = [
    'round7secretAlpha1', 'round7secretBravo2', 'round7secretCharlie3', 'round7secretDelta4A',
    'round7secretDelta4B', 'round7secretEcho5', 'round7secretFoxtrot6', 'round7secretGolf7',
    'round7secretHotel8', 'round7secretIndia9', 'round7secretJuliet0', 'round7secretKilo1',
    'round7secretLima2', 'round7secretMike3', 'round7secretNovember4', 'round7secretOscar5',
    'round7secretPapa6', 'round7secretQuebec7', 'round7secretRomeo8', 'round7secretRomeo9',
    'round7secretSierra1', 'round7secretTango2', 'round7secretUniform3', 'round7secretVictor4'
  ];
  for (const [input, expected] of exactCases) {
    const redacted = memory.redactHistorySecrets(input);
    assert.strictEqual(redacted, expected, `exact well-formed redaction for: ${input}`);
    assert.strictEqual(memory.redactHistorySecrets(redacted), redacted, `redaction is idempotent for: ${input}`);
    for (const secret of secrets) {
      assert.ok(!redacted.includes(secret), `raw secret never surfaces for: ${input}`);
    }
    let inputParses = true;
    try { JSON.parse(input); } catch (e) { inputParses = false; }
    if (inputParses) {
      assert.doesNotThrow(() => JSON.parse(redacted), `JSON-encoded output stays parseable for: ${input}`);
    }
  }
  assert.strictEqual(JSON.parse(memory.redactHistorySecrets(exactCases[5][0])).note, 'password: [redacted]');
  assert.strictEqual(JSON.parse(memory.redactHistorySecrets(exactCases[21][0])).note, '{"Authorization":"[redacted]"}');

  // Integration: the same shapes inside a history artifact never surface
  // raw in returned hints.
  fs.writeFileSync(path.join(root, RUN_DIR_REL, 'legacy-secret-shapes-round7.md'), [
    `legacy secret shapes round7 marker-willow-7 for ${SPEC_SLUG}`,
    ...exactCases.map(([input]) => input),
    ''
  ].join('\n'), 'utf8');
  const result = memory.queryMemory(root, 'marker-willow-7', { backend: 'history' });
  const hit = assertHistoryHint(result, { pathSuffix: 'legacy-secret-shapes-round7.md', contains: 'marker-willow-7' });
  const serialized = JSON.stringify(hit);
  for (const secret of secrets) {
    assert.ok(!serialized.includes(secret), 'raw round-7 secret shape never surfaces in history hints');
  }
  assert.match(serialized, /redacted/i, 'history hint shows explicit redaction');
});

test('00136 CR-002 round-8 regression: multi-whitespace api/access key phrases and 3-char/mixed assignment separator runs (incl. trailing >) redact idempotently without partial fallback mangling', (t) => {
  const root = setupRoot();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  // Exact-output cases: whitespace runs (two spaces, space-tab-space,
  // tab-tab, three spaces) inside the already-claimed api-key and
  // access-token phrases redact in bare, quoted, composite, JSON-pair
  // and JSON-note layers; assignment separator runs of up to three
  // ':'/'=' characters, optionally space-separated and with an optional
  // trailing '>' (e.g. `::=`, `===`, `=>`, `:=:>`, spaced `::=`/`=>`),
  // redact as one prefix. The standalone-separator guards are run-aware
  // so a second pass cannot backtrack to a shorter separator and mangle
  // an already-redacted output (idempotence asserted per case).
  const exactCases = [
    ['api  key: round8secretAlpha1', 'api  key: [redacted]'],
    ['api \t key: round8secretBravo2', 'api \t key: [redacted]'],
    ['api\t\tkey: round8secretCharlie3', 'api\t\tkey: [redacted]'],
    ['api   key=round8secretDelta4', 'api   key=[redacted]'],
    ['api  key=["round8secretEcho5"]', 'api  key=[redacted]'],
    ['api \t key: "round8secretFoxtrot6"', 'api \t key: "[redacted]"'],
    ['{"api  key":"round8secretGolf7"}', '{"api  key":"[redacted]"}'],
    ['{"api  key":"round8secretHotel8","user":"bob"}', '{"api  key":"[redacted]","user":"bob"}'],
    ['access  token: round8secretIndia9', 'access  token: [redacted]'],
    ['{"access  token":"round8secretJuliet0"}', '{"access  token":"[redacted]"}'],
    [JSON.stringify({ note: 'api  key: round8secretKilo1' }), JSON.stringify({ note: 'api  key: [redacted]' })],
    [JSON.stringify({ note: 'api \t key: round8secretLima2' }), JSON.stringify({ note: 'api \t key: [redacted]' })],
    ['password::=["round8secretMike3"]', 'password::=[redacted]'],
    ['password=>"round8secretNovember4"', 'password=>"[redacted]"'],
    ['password=> ["round8secretOscar5"]', 'password=> [redacted]'],
    ['password ::= ["round8secretPapa6"]', 'password ::= [redacted]'],
    ['password::= round8secretQuebec7', 'password::= [redacted]'],
    ['password ::= round8secretRomeo8', 'password ::= [redacted]'],
    ['password=== "round8secretSierra9"', 'password=== "[redacted]"'],
    ['password:=:> round8secretTango2', 'password:=:> [redacted]'],
    ['password:=:>"round8secretUniform3"', 'password:=:>"[redacted]"'],
    ['password :== ["round8secretVictor4"]', 'password :== [redacted]'],
    ['password : =:> round8secretWhiskey5', 'password : =:> [redacted]'],
    ['{"password"::="round8secretXray6"}', '{"password"::="[redacted]"}'],
    ['Authorization::=["round8secretYankee7"]', 'Authorization::=[redacted]'],
    ['Authorization=>"round8secretZulu8"', 'Authorization=>"[redacted]"'],
    ['Authorization ::= round8secretAlpha9', 'Authorization: [redacted]'],
    ['password::=["round8secretBravo0"], user: bob', 'password::=[redacted], user: bob'],
    ['password=> ["x"\nround8secretCharlie1"]\nuser: bob', 'password=> [redacted]\nuser: bob'],
    ['token===["round8secretDelta2"]', 'token===[redacted]'],
    ['api_key ::= "round8secretEcho3"', 'api_key ::= "[redacted]"']
  ];
  const secrets = [
    'round8secretAlpha1', 'round8secretBravo2', 'round8secretCharlie3', 'round8secretDelta4',
    'round8secretEcho5', 'round8secretFoxtrot6', 'round8secretGolf7', 'round8secretHotel8',
    'round8secretIndia9', 'round8secretJuliet0', 'round8secretKilo1', 'round8secretLima2',
    'round8secretMike3', 'round8secretNovember4', 'round8secretOscar5', 'round8secretPapa6',
    'round8secretQuebec7', 'round8secretRomeo8', 'round8secretSierra9', 'round8secretTango2',
    'round8secretUniform3', 'round8secretVictor4', 'round8secretWhiskey5', 'round8secretXray6',
    'round8secretYankee7', 'round8secretZulu8', 'round8secretAlpha9', 'round8secretBravo0',
    'round8secretCharlie1', 'round8secretDelta2', 'round8secretEcho3'
  ];
  for (const [input, expected] of exactCases) {
    const redacted = memory.redactHistorySecrets(input);
    assert.strictEqual(redacted, expected, `exact well-formed redaction for: ${input}`);
    assert.strictEqual(memory.redactHistorySecrets(redacted), redacted, `redaction is idempotent for: ${input}`);
    for (const secret of secrets) {
      assert.ok(!redacted.includes(secret), `raw secret never surfaces for: ${input}`);
    }
    let inputParses = true;
    try { JSON.parse(input); } catch (e) { inputParses = false; }
    if (inputParses) {
      assert.doesNotThrow(() => JSON.parse(redacted), `JSON-encoded output stays parseable for: ${input}`);
    }
  }
  assert.strictEqual(JSON.parse(memory.redactHistorySecrets(exactCases[10][0])).note, 'api  key: [redacted]');
  assert.strictEqual(JSON.parse(memory.redactHistorySecrets(exactCases[11][0])).note, 'api \t key: [redacted]');

  // Integration: the same shapes inside a history artifact never surface
  // raw in returned hints.
  fs.writeFileSync(path.join(root, RUN_DIR_REL, 'legacy-secret-shapes-round8.md'), [
    `legacy secret shapes round8 marker-willow-8 for ${SPEC_SLUG}`,
    ...exactCases.map(([input]) => input),
    ''
  ].join('\n'), 'utf8');
  const result = memory.queryMemory(root, 'marker-willow-8', { backend: 'history' });
  const hit = assertHistoryHint(result, { pathSuffix: 'legacy-secret-shapes-round8.md', contains: 'marker-willow-8' });
  const serialized = JSON.stringify(hit);
  for (const secret of secrets) {
    assert.ok(!serialized.includes(secret), 'raw round-8 secret shape never surfaces in history hints');
  }
  assert.match(serialized, /redacted/i, 'history hint shows explicit redaction');
});

test('00136 CR-005 regression: a consulted backend capped out by the limit reports 0 hints, not consult-skipped', (t) => {
  const root = setupRoot({ constitutionEnabled: true, withConstitution: true });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const cfgPath = path.join(root, '.sdw', 'config.json');
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  cfg.memory.backends.traps = true;
  fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');
  fs.mkdirSync(path.join(root, '.sdw', 'memory'), { recursive: true });
  const rows = Array.from({ length: 3 }, (_, i) =>
    `| crowded-trap-${i} | ${SPEC_SLUG} crowded frontier ${i} | tests | avoid crowded frontier | do frontier action ${i} | 2026-01-01 |`).join('\n');
  fs.writeFileSync(path.join(root, '.sdw', 'memory', 'traps.md'),
    `# Anti-Regression Traps Log\n\n| Slug | Title | Layer | Avoid | Action | Date |\n|---|---|---|---|---|---|\n${rows}\n`, 'utf8');

  // Limit 2 is filled by the first round-robin round (constitution, history),
  // so traps returns 0 hints this query while holding consulted hints.
  const consulted = memory.consultMemory(root, SPEC_SLUG, { backends: ['traps'] });
  assert.strictEqual(consulted.traps.skipped, false, 'traps backend was consulted');
  assert.ok(consulted.traps.hints.length >= 1, 'traps backend held hints before the cap');

  const result = memory.queryMemory(root, SPEC_SLUG, { backend: 'auto', limit: 2 });
  assert.ok(result && !result.error, `auto query must not error: ${result && result.error}`);
  assert.ok((result.sources || []).includes('memory-traps:0 hints'),
    `capped-out traps reports 0 hints, not consult-skipped; got ${JSON.stringify(result.sources)}`);
  assert.ok(!(result.sources || []).includes('memory-traps:consult-skipped'),
    `consulted traps is not mislabeled consult-skipped; got ${JSON.stringify(result.sources)}`);
});

test('00136 AC4: repeated queries and re-indexing identical content produce no duplicate records', (t) => {
  const root = setupRoot();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const queryAsked = () => historyHints(memory.queryMemory(root, ASKED, { backend: 'history' }))
    .filter((h) => JSON.stringify(h).includes(ASKED));
  const first = queryAsked();
  assert.strictEqual(first.length, 1, 'the asked record appears exactly once');
  assert.deepStrictEqual(queryAsked(), first, 'a repeated query returns identical hints in identical order');

  // Re-indexing the same record under a second artifact path (identical
  // content) must not duplicate the record.
  const { prompt } = writeHistoryFixture(root);
  fs.writeFileSync(path.join(root, RUN_DIR_REL, `task-${TASK_ID}.prompt.copy.md`), prompt, 'utf8');
  const afterCopy = queryAsked();
  assert.strictEqual(afterCopy.length, 1,
    `identical content re-indexed under a second path stays one record; got ${JSON.stringify(afterCopy)}`);
});

test('00136 AC4: a legacy plain-text run record predating structured markers is still queryable', (t) => {
  const root = setupRoot({ withHistory: false });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const legacyRel = `${RUN_DIR_REL}/legacy-notes.md`;
  fs.mkdirSync(path.join(root, RUN_DIR_REL), { recursive: true });
  fs.writeFileSync(path.join(root, legacyRel),
    `plain legacy notes for ${SPEC_SLUG}: legacy-history-marker-zeta touched ${TARGET} with no structured fields\n`, 'utf8');

  const result = memory.queryMemory(root, 'legacy-history-marker-zeta', { backend: 'history' });
  assertHistoryHint(result, { pathSuffix: 'legacy-notes.md', contains: 'legacy-history-marker-zeta' });
});

test('00136 AC4: disabled history reports exactly history:consult-skipped, and removal after success leaves no stale hints', (t) => {
  const root = setupRoot();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const query = () => memory.queryMemory(root, SPEC_SLUG, { backend: 'history' });

  // First attempt: present -> hint.
  assertHistoryHint(query(), { pathSuffix: `task-${TASK_ID}.prompt.md`, contains: ASKED });

  // Backend disabled: exact fallback, no hints.
  writeConfig(root, { historyBackend: false });
  const disabled = query();
  assert.deepStrictEqual(disabled.hints, [], 'disabled history returns exactly empty hints');
  assert.ok((disabled.sources || []).includes('history:consult-skipped'),
    `sources name exactly "history:consult-skipped"; got ${JSON.stringify(disabled.sources)}`);
  const consultedOff = memory.consultMemory(root, SPEC_SLUG, { backends: ['history'] });
  assert.deepStrictEqual(consultedOff.history, { hints: [], skipped: true });

  // Re-enabled: the record recovers.
  writeConfig(root, {});
  assertHistoryHint(query(), { pathSuffix: `task-${TASK_ID}.prompt.md`, contains: ASKED });

  // Artifacts removed after success: exact skipped fallback, no stale hint.
  fs.rmSync(path.join(root, '.sdw', 'state'), { recursive: true, force: true });
  const removed = query();
  assert.deepStrictEqual(removed.hints, [], 'removed history returns exactly empty hints (no stale record)');
  assert.ok((removed.sources || []).includes('history:consult-skipped'),
    `sources name exactly "history:consult-skipped" after removal; got ${JSON.stringify(removed.sources)}`);
});

/* ---------------- AC5: dispatch Project context ---------------- */

test('00136 AC5: implement dispatch prompt carries a bounded Project context section with provenance', (t) => {
  const root = setupRoot({ constitutionEnabled: true, withConstitution: true, oversized: true });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const state = {
    runId: RUN_ID,
    specSlug: SPEC_SLUG,
    specPath: path.join(root, '.sdw', 'specs', `${SPEC_SLUG}.md`),
    steps: { 4: { status: 'pending', tasks: {} } }
  };
  const { result } = captureConsole(() => sdwRun.dispatchNextTask({
    targetRoot: root,
    state,
    dagPlan: {
      tasks: [{
        id: TASK_ID,
        role: 'implementation',
        title: 'Implement the target module',
        description: 'Work on the target module.',
        coveredAcs: ['AC4'],
        dependencies: [],
        targetFiles: [TARGET]
      }]
    },
    specAcs: [{ id: 'AC4', text: 'History queries return what was asked and decided.' }],
    specSlug: SPEC_SLUG,
    specPath: state.specPath,
    options: {}
  }));
  assert.ok(result && result.ok, `implement dispatch succeeds: ${JSON.stringify(result && result.reason)}`);
  const promptRel = state.steps[4].tasks[TASK_ID].promptPath;
  assert.ok(promptRel, 'dispatch persisted the task prompt path');
  const prompt = fs.readFileSync(path.join(root, promptRel), 'utf8');
  assertProjectContext(prompt, 'implement dispatch');
});

test('00136 AC5: review-fix dispatch prompt carries a bounded Project context section with provenance', (t) => {
  const root = setupRoot({ constitutionEnabled: true, withConstitution: true, oversized: true });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.writeFileSync(path.join(root, 'app.cjs'), 'const a = 1;\ndebugger;\nmodule.exports = a;\n', 'utf8');

  const stateDir = path.join(root, '.sdw', 'state');
  const state = {
    runId: RUN_ID,
    specSlug: SPEC_SLUG,
    specPath: `.sdw/specs/${SPEC_SLUG}.md`,
    status: 'in_progress',
    steps: {
      7: {
        name: 'code_review',
        status: 'awaiting_review',
        output: {
          codeReview: {
            mode: 'subagent', round: 1, maxIterations: 5, status: 'awaiting_review', rounds: []
          }
        }
      }
    }
  };
  fs.writeFileSync(path.join(stateDir, `${RUN_ID}.state.json`), JSON.stringify(state, null, 2), 'utf8');
  const reportPath = path.join(root, 'report.json');
  fs.writeFileSync(reportPath, JSON.stringify({
    passed: false,
    blockingCount: 1,
    findings: [{
      id: 'F1', defectClass: 'bug', file: 'app.cjs', line: 2, evidence: 'broken behaviour',
      otherLocations: [], severity: 'critical'
    }]
  }, null, 2), 'utf8');

  writeConfig(root, { constitutionEnabled: true });
  const { result: code, output } = captureConsole(() => sdwRun.cmdReviewSubmit({ root, runId: RUN_ID, reportPath }));
  assert.strictEqual(code, 0, `review submit dispatches the fixer:\n${output}`);

  const fixPrompt = fs.readFileSync(path.join(root, RUN_DIR_REL, 'step-7-fix-round-1.prompt.md'), 'utf8');
  assertProjectContext(fixPrompt, 'review-fix dispatch');
});

/* ---------------- AC6: fixer sourcesConsulted ---------------- */

const fixer = require('../skills/sdw-fixer/scripts/sdw_fixer.cjs');

function setupFixerRoot(options = {}) {
  const root = setupRoot({ withHistory: false, ...options });
  fs.mkdirSync(path.join(root, '.sdw', 'memory'), { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'memory', 'traps.md'),
    '# Anti-Regression Traps Log\n\n| Slug | Title | Layer | Avoid | Action | Date |\n|---|---|---|---|---|---|\n', 'utf8');
  fs.writeFileSync(path.join(root, 'buggy.js'), 'const a = 1;\ndebugger;\nmodule.exports = a;\n', 'utf8');
  if (options.withConstitution) writeConstitution(root);
  if (options.withHistory !== false) writeHistoryFixture(root);
  const findings = path.join(root, 'findings.json');
  fs.writeFileSync(findings, JSON.stringify({
    batchId: '00136-ac6',
    findings: [{ file: 'buggy.js', line: 2, rule: 'no_debugger_statements', evidence: 'review thread' }]
  }, null, 2), 'utf8');
  return { root, findings };
}

function runFixerDry({ root, findings }, reportName) {
  const previousNoMemo = process.env.SDW_FIXER_NO_MEMO;
  delete process.env.SDW_FIXER_NO_MEMO;
  process.env.SDW_MEMORY_NO_MEMO = '1';
  try {
    const reportPath = path.join(root, reportName);
    const r = fixer.cmdRun({ root, findings, report: reportPath, dryRun: true, learn: false });
    assert.strictEqual(r.exit, 0, `fixer dry run succeeds: ${r.error || ''}`);
    const detail = r.report.details[0];
    assert.ok(detail, 'fixer report carries a per-finding detail');
    return { report: r.report, detail };
  } finally {
    if (previousNoMemo === undefined) delete process.env.SDW_FIXER_NO_MEMO;
    else process.env.SDW_FIXER_NO_MEMO = previousNoMemo;
  }
}

function consultedCount(sourcesConsulted, backend) {
  const entry = (sourcesConsulted || []).find((s) => s.startsWith(`${backend}:`));
  assert.ok(entry, `sourcesConsulted lists ${backend}; got ${JSON.stringify(sourcesConsulted)}`);
  const match = entry.match(new RegExp(`^${backend}:(\\d+) hints$`));
  assert.ok(match, `${backend} is listed with a hint count, not skipped: ${entry}`);
  return Number(match[1]);
}

test('00136 AC6: fixer report lists constitution and history hint counts in sourcesConsulted', (t) => {
  const ws = setupFixerRoot({ constitutionEnabled: true, withConstitution: true });
  t.after(() => fs.rmSync(ws.root, { recursive: true, force: true }));

  const { detail } = runFixerDry(ws, 'result-ac6-on.json');
  assert.ok(consultedCount(detail.sourcesConsulted, 'constitution') >= 1,
    `constitution is listed with hints; got ${JSON.stringify(detail.sourcesConsulted)}`);
  assert.ok(consultedCount(detail.sourcesConsulted, 'history') >= 1,
    `history is listed with hints; got ${JSON.stringify(detail.sourcesConsulted)}`);
});

test('00136 AC6: fixer report records exact consult-skipped entries when constitution and history are unavailable', (t) => {
  const ws = setupFixerRoot({ constitutionEnabled: false, historyBackend: false });
  t.after(() => fs.rmSync(ws.root, { recursive: true, force: true }));

  const { detail } = runFixerDry(ws, 'result-ac6-off.json');
  assert.ok(detail.sourcesConsulted.includes('constitution:consult-skipped'),
    `constitution exact skipped entry; got ${JSON.stringify(detail.sourcesConsulted)}`);
  assert.ok(detail.sourcesConsulted.includes('history:consult-skipped'),
    `history exact skipped entry; got ${JSON.stringify(detail.sourcesConsulted)}`);
});

test('00136 AC6: fixer consulted counts do not go stale after constitution removal (failure after success)', (t) => {
  const ws = setupFixerRoot({ constitutionEnabled: true, withConstitution: true });
  t.after(() => fs.rmSync(ws.root, { recursive: true, force: true }));

  const first = runFixerDry(ws, 'result-ac6-seq-1.json');
  assert.ok(consultedCount(first.detail.sourcesConsulted, 'constitution') >= 1);

  fs.rmSync(path.join(ws.root, '.sdw', 'specs', 'constitution.md'));
  fs.rmSync(path.join(ws.root, '.sdw', 'specs', 'constitution'), { recursive: true, force: true });
  const second = runFixerDry(ws, 'result-ac6-seq-2.json');
  assert.ok(second.detail.sourcesConsulted.includes('constitution:consult-skipped'),
    `after removal the exact skipped entry returns; got ${JSON.stringify(second.detail.sourcesConsulted)}`);
  assert.ok(!second.detail.sourcesConsulted.some((s) => /^constitution:\d+ hints$/.test(s)),
    'no stale constitution hint count survives removal');
});
