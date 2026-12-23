'use strict';

// Spec 00218 Task 1 (AC1-AC3): failing-first tests for sdw-yolo routing in
// sdw-router and read-only plan rendering in skills/sdw-yolo/scripts/sdw_yolo.cjs.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const sdwRouter = require('../skills/sdw-router/scripts/sdw_router.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const ROUTER_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-router', 'scripts', 'sdw_router.cjs');
const YOLO_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-yolo', 'scripts', 'sdw_yolo.cjs');
const CANONICAL_SKIPPED_STEPS = ['sdw-spec', 'sdw-run', 'sdw-code-review', 'sdw-ship-pr'];

function cleanEnv() {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return env;
}

function makeTempDir(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function writeSkill(root, name, description) {
  const dir = path.join(root, 'skills', name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'SKILL.md'),
    [
      '---',
      `name: ${name}`,
      `description: ${description}`,
      'invocation_names:',
      `  - ${name}`,
      '---',
      `# ${name}`,
      ''
    ].join('\n'),
    'utf8'
  );
  return dir;
}

function snapshotTree(dir) {
  const entries = [];
  function walk(current) {
    const children = fs.readdirSync(current, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name));
    for (const dirent of children) {
      const full = path.join(current, dirent.name);
      const rel = path.relative(dir, full).split(path.sep).join('/');
      if (dirent.isDirectory()) {
        entries.push({ path: `${rel}/`, type: 'dir' });
        walk(full);
      } else {
        const content = fs.readFileSync(full, 'utf8');
        entries.push({ path: rel, type: 'file', size: Buffer.byteLength(content, 'utf8'), content });
      }
    }
  }
  walk(dir);
  return entries;
}

function runRouterCli(prompt, extraArgs = []) {
  return spawnSync(process.execPath, [ROUTER_SCRIPT, 'route', prompt, '--json', ...extraArgs], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env: cleanEnv()
  });
}

function runYolo(args, cwd) {
  assert.ok(fs.existsSync(YOLO_SCRIPT), `sdw_yolo.cjs must exist at ${path.relative(REPO_ROOT, YOLO_SCRIPT)}`);
  return spawnSync(process.execPath, [YOLO_SCRIPT, ...args], {
    cwd,
    encoding: 'utf8',
    env: cleanEnv()
  });
}

function assertInOrder(text, tokens, label) {
  let previous = -1;
  for (const token of tokens) {
    const idx = text.indexOf(token);
    assert.notEqual(idx, -1, `${label}: expected to contain "${token}"`);
    assert.ok(idx > previous, `${label}: expected "${token}" after index ${previous}, got ${idx}`);
    previous = idx;
  }
}

test('AC1: sdw-router routes /sdw-yolo, @sdw-yolo, and bare sdw-yolo explicit invocations with confidence 1', () => {
  const prompts = [
    '/sdw-yolo tighten footer spacing',
    '@sdw-yolo tighten footer spacing',
    'sdw-yolo tighten footer spacing',
    '  /SDW-YOLO tighten footer spacing'
  ];

  for (const prompt of prompts) {
    const res = sdwRouter.routePrompt(prompt, { root: REPO_ROOT, homeDir: null, ignoreGlobal: true });
    assert.equal(res.matched, true, `expected match for "${prompt}"`);
    assert.ok(!res.hasError, `expected no error for "${prompt}", got: ${res.error}`);
    assert.equal(res.targetSkill, 'sdw-yolo', `expected targetSkill sdw-yolo for "${prompt}"`);
    assert.equal(res.confidence, 1, `expected confidence 1 for "${prompt}"`);
    assert.equal(res.reason, 'explicit_invocation', `expected explicit_invocation for "${prompt}"`);
    assert.equal(res.isAmbiguous, false, `expected unambiguous route for "${prompt}"`);
  }

  const cliRes = runRouterCli('/sdw-yolo tighten footer spacing');
  assert.equal(cliRes.status, 0, `expected router CLI exit 0, got ${cliRes.status}: ${cliRes.stderr}`);
  const payload = JSON.parse(cliRes.stdout);
  assert.equal(payload.matched, true);
  assert.equal(payload.targetSkill, 'sdw-yolo');
  assert.equal(payload.confidence, 1);
  assert.equal(payload.reason, 'explicit_invocation');
  assert.equal(payload.isAmbiguous, false);
});

test('AC1: leading sdw-yolo invocation takes precedence over other SDW skill names mentioned in the prompt', () => {
  const prompts = [
    '/sdw-yolo fix sdw-spec formatting',
    '@sdw-yolo adjust sdw-run status wording',
    'sdw-yolo tweak sdw-ship-pr and sdw-code-review copy',
    '/sdw-yolo update sdw-batch, sdw-config, and sdw-rules docs'
  ];

  for (const prompt of prompts) {
    const res = sdwRouter.routePrompt(prompt, { root: REPO_ROOT, homeDir: null, ignoreGlobal: true });
    assert.equal(res.matched, true, `expected match for "${prompt}"`);
    assert.ok(!res.hasError, `expected no error for "${prompt}", got: ${res.error}`);
    assert.equal(res.targetSkill, 'sdw-yolo', `expected sdw-yolo to keep precedence for "${prompt}"`);
    assert.equal(res.confidence, 1, `expected confidence 1 for "${prompt}"`);
    assert.equal(res.reason, 'explicit_invocation', `expected explicit_invocation for "${prompt}"`);
    assert.equal(res.isAmbiguous, false, `expected unambiguous route for "${prompt}"`);
  }

  const cliRes = runRouterCli('/sdw-yolo fix sdw-spec formatting');
  assert.equal(cliRes.status, 0, `expected router CLI exit 0, got ${cliRes.status}: ${cliRes.stderr}`);
  const payload = JSON.parse(cliRes.stdout);
  assert.equal(payload.matched, true);
  assert.equal(payload.targetSkill, 'sdw-yolo');
  assert.equal(payload.confidence, 1);
  assert.equal(payload.reason, 'explicit_invocation');
});

test('AC1: leading sdw-yolo prompt returns missing-skill error naming sdw-yolo when absent or missing SKILL.md', (t) => {
  const missingRoot = makeTempDir(t, 'sdw-yolo-router-missing-');
  writeSkill(missingRoot, 'sdw-spec', 'Fixture spec skill.');
  writeSkill(missingRoot, 'sdw-run', 'Fixture run skill.');

  const prompts = [
    '/sdw-yolo fix sdw-spec formatting',
    '@sdw-yolo update sdw-run wording',
    'sdw-yolo edit sdw-spec and sdw-run'
  ];

  for (const prompt of prompts) {
    const res = sdwRouter.routePrompt(prompt, { root: missingRoot, homeDir: null, ignoreGlobal: true });
    assert.equal(res.matched, true, `expected matched=true for "${prompt}"`);
    assert.equal(res.targetSkill, 'sdw-yolo', `expected exact missing target sdw-yolo for "${prompt}"`);
    assert.equal(res.confidence, 1, `expected confidence 1 for "${prompt}"`);
    assert.equal(res.reason, 'explicit_invocation', `expected explicit_invocation for "${prompt}"`);
    assert.equal(res.hasError, true, `expected hasError=true for missing sdw-yolo on "${prompt}"`);
    assert.match(res.error, /sdw-yolo/, `error must name sdw-yolo for "${prompt}"`);
    assert.match(res.error, /missing or unreadable/i, `error must explain missing/unreadable skill for "${prompt}"`);
  }

  // Directory exists without SKILL.md (unreadable skill fallback).
  fs.mkdirSync(path.join(missingRoot, 'skills', 'sdw-yolo'), { recursive: true });
  const unreadable = sdwRouter.routePrompt('/sdw-yolo fix sdw-spec formatting', {
    root: missingRoot,
    homeDir: null,
    ignoreGlobal: true
  });
  assert.equal(unreadable.matched, true);
  assert.equal(unreadable.targetSkill, 'sdw-yolo');
  assert.equal(unreadable.confidence, 1);
  assert.equal(unreadable.reason, 'explicit_invocation');
  assert.equal(unreadable.hasError, true);
  assert.match(unreadable.error, /sdw-yolo/);
  assert.match(unreadable.error, /missing or unreadable/i);
});

test('AC2: sdw-router routes natural-language workflow-skip and yolo intents to sdw-yolo', () => {
  const prompts = [
    'skip workflow',
    'skip sdw workflow',
    'yolo mode',
    'run yolo',
    'bypass sdw workflow',
    'skip workflow and fix the typo in docs',
    'please skip sdw workflow for this small rename',
    'use yolo mode to update the button label',
    'run yolo on this tiny formatting change',
    'bypass sdw workflow for this one-line tweak'
  ];

  for (const prompt of prompts) {
    const res = sdwRouter.routePrompt(prompt, { root: REPO_ROOT, homeDir: null, ignoreGlobal: true });
    assert.equal(res.matched, true, `expected match for "${prompt}"`);
    assert.ok(!res.hasError, `expected no error for "${prompt}", got: ${res.error}`);
    assert.equal(res.targetSkill, 'sdw-yolo', `expected targetSkill sdw-yolo for "${prompt}"`);
    assert.equal(res.reason, 'intent_match', `expected intent_match for "${prompt}"`);
    assert.equal(res.isAmbiguous, false, `expected unambiguous route for "${prompt}"`);
    assert.ok(res.confidence > 0, `expected positive confidence for "${prompt}"`);
  }

  const cliRes = runRouterCli('skip sdw workflow for this tiny typo');
  assert.equal(cliRes.status, 0, `expected router CLI exit 0, got ${cliRes.status}: ${cliRes.stderr}`);
  const payload = JSON.parse(cliRes.stdout);
  assert.equal(payload.matched, true);
  assert.equal(payload.targetSkill, 'sdw-yolo');
  assert.equal(payload.reason, 'intent_match');
  assert.equal(payload.isAmbiguous, false);
  assert.ok(payload.confidence > 0);
});

test('AC2: natural-language yolo intent returns missing-skill error when absent and keeps generic pass-through intact', (t) => {
  const missingRoot = makeTempDir(t, 'sdw-yolo-intent-missing-');
  writeSkill(missingRoot, 'sdw-run', 'Fixture run skill.');
  writeSkill(missingRoot, 'sdw-spec', 'Fixture spec skill.');

  const missing = sdwRouter.routePrompt('bypass sdw workflow for this typo', {
    root: missingRoot,
    homeDir: null,
    ignoreGlobal: true
  });
  assert.equal(missing.matched, true);
  assert.equal(missing.targetSkill, 'sdw-yolo');
  assert.equal(missing.reason, 'intent_match');
  assert.equal(missing.hasError, true);
  assert.match(missing.error, /sdw-yolo/);
  assert.match(missing.error, /missing or unreadable/i);

  const generic = sdwRouter.routePrompt('Adjust the padding and margin in header navbar CSS', {
    root: REPO_ROOT,
    homeDir: null,
    ignoreGlobal: true
  });
  assert.equal(generic.matched, false);
  assert.equal(generic.passThrough, true);

  const specExplicit = sdwRouter.routePrompt('/sdw-spec list', {
    root: REPO_ROOT,
    homeDir: null,
    ignoreGlobal: true
  });
  assert.equal(specExplicit.matched, true);
  assert.equal(specExplicit.targetSkill, 'sdw-spec');
  assert.equal(specExplicit.confidence, 1);
});

test('AC3: sdw_yolo.cjs plan strips prefix, renders summary, bullets, recommendations, skipped workflow, responsibility notice, and confirmation prompt with zero writes', (t) => {
  const workDir = makeTempDir(t, 'sdw-yolo-plan-');
  fs.mkdirSync(path.join(workDir, '.sdw', 'state'), { recursive: true });
  fs.mkdirSync(path.join(workDir, '.sdw', 'specs'), { recursive: true });
  fs.writeFileSync(path.join(workDir, 'note.txt'), 'untouched\n', 'utf8');
  const before = snapshotTree(workDir);

  const prefixCases = [
    '/sdw-yolo tighten footer spacing in docs',
    '@sdw-yolo tighten footer spacing in docs',
    'sdw-yolo tighten footer spacing in docs',
    '  /SDW-YOLO   tighten footer spacing in docs'
  ];

  for (const input of prefixCases) {
    const res = runYolo([
      'plan',
      input,
      '--step', 'Update footer copy',
      '--step', 'Verify rendering locally',
      '--recommend', 'Run targeted tests afterwards',
      '--recommend', 'Keep diff minimal'
    ], workDir);

    assert.equal(res.status, 0, `expected exit 0 for "${input}", got ${res.status}: ${res.stderr}`);
    const out = res.stdout;

    const summaryLine = out.split(/\r?\n/).find((line) => line.includes('tighten footer spacing in docs'));
    assert.ok(summaryLine, `expected one-line request summary for "${input}", got:\n${out}`);
    assert.doesNotMatch(summaryLine, /[/ @]?sdw-yolo\s+tighten/i, `summary line must strip leading invocation prefix for "${input}": ${summaryLine}`);

    assert.match(out, /^[-*]\s+.*Update footer copy/m, 'expected bulleted first --step');
    assert.match(out, /^[-*]\s+.*Verify rendering locally/m, 'expected bulleted second --step');
    assertInOrder(out, ['Update footer copy', 'Verify rendering locally'], 'plan steps order');

    assert.match(out, /^[-*]\s+.*Run targeted tests afterwards/m, 'expected bulleted first --recommend');
    assert.match(out, /^[-*]\s+.*Keep diff minimal/m, 'expected bulleted second --recommend');
    assertInOrder(out, ['Run targeted tests afterwards', 'Keep diff minimal'], 'recommendations order');

    assertInOrder(out, CANONICAL_SKIPPED_STEPS, 'skipped SDW workflow canonical order');

    assert.match(out, /responsib/i, 'expected responsibility notice');
    assert.match(out, /\b(?:test|tests|testing|review|commit|commits|security|ship|shipping)\b/i, 'expected responsibility notice to name developer duties');

    assert.match(out, /\bconfirm\b/i, 'expected explicit confirmation wording');
    assert.match(out, /\b(?:confirm|proceed|execute|apply|run)\b[^?\n]*\?/i, 'expected explicit confirmation question');
  }

  // Optional --recommend omitted still succeeds and renders all required sections.
  const withoutRecs = runYolo([
    'plan',
    '/sdw-yolo fix typo in header',
    '--step', 'Fix the typo'
  ], workDir);
  assert.equal(withoutRecs.status, 0, `expected exit 0 without --recommend, got ${withoutRecs.status}: ${withoutRecs.stderr}`);
  assert.ok(withoutRecs.stdout.includes('fix typo in header'));
  assert.match(withoutRecs.stdout, /^[-*]\s+.*Fix the typo/m);
  assertInOrder(withoutRecs.stdout, CANONICAL_SKIPPED_STEPS, 'skipped workflow without --recommend');
  assert.match(withoutRecs.stdout, /responsib/i);
  assert.match(withoutRecs.stdout, /\b(?:confirm|proceed|execute|apply|run)\b[^?\n]*\?/i);

  // Multi-line normalization into a one-line summary.
  const multiLine = runYolo([
    'plan',
    '/sdw-yolo first part\n   second part\n\tthird part',
    '--step', 'Apply edit'
  ], workDir);
  assert.equal(multiLine.status, 0, `expected exit 0 for multiline prompt, got ${multiLine.status}: ${multiLine.stderr}`);
  const normalizedLine = multiLine.stdout.split(/\r?\n/).find((line) => line.includes('first part second part third part'));
  assert.ok(normalizedLine, `expected collapsed one-line summary, got:\n${multiLine.stdout}`);
  assert.doesNotMatch(normalizedLine, /\/sdw-yolo/i);

  // Long prompt summarization/truncation keeps the summary strictly shorter than the raw input.
  const rawLongBody = `alpha-start-marker ${'detail '.repeat(80)}omega-end-marker`;
  const longRes = runYolo([
    'plan',
    `/sdw-yolo ${rawLongBody}`,
    '--step', 'Apply small fix'
  ], workDir);
  assert.equal(longRes.status, 0, `expected exit 0 for long prompt, got ${longRes.status}: ${longRes.stderr}`);
  const longSummaryLine = longRes.stdout.split(/\r?\n/).find((line) => line.includes('alpha-start-marker'));
  assert.ok(longSummaryLine, `expected summary line starting with alpha-start-marker, got:\n${longRes.stdout}`);
  assert.doesNotMatch(longSummaryLine, /\/sdw-yolo/i);
  assert.ok(
    longSummaryLine.length < rawLongBody.length,
    `expected long request summary (${longSummaryLine.length} chars) to be truncated below input length (${rawLongBody.length} chars)`
  );

  assert.deepEqual(snapshotTree(workDir), before, 'sdw_yolo.cjs plan must perform zero disk writes');
});

test('AC3: repeating sdw_yolo.cjs plan with identical and revised arguments is deterministic and side-effect-free', (t) => {
  const workDir = makeTempDir(t, 'sdw-yolo-repeat-');
  const before = snapshotTree(workDir);

  const first = runYolo([
    'plan',
    '/sdw-yolo tweak badge label',
    '--step', 'Old step one',
    '--recommend', 'Old recommendation'
  ], workDir);
  const second = runYolo([
    'plan',
    '/sdw-yolo tweak badge label',
    '--step', 'Old step one',
    '--recommend', 'Old recommendation'
  ], workDir);
  assert.equal(first.status, 0);
  assert.equal(second.status, 0);
  assert.equal(second.stdout, first.stdout, 'identical plan invocations must produce identical output');

  const revised = runYolo([
    'plan',
    '/sdw-yolo tweak badge label',
    '--step', 'Revised step one',
    '--step', 'Revised step two',
    '--recommend', 'Revised recommendation'
  ], workDir);
  assert.equal(revised.status, 0);
  assert.match(revised.stdout, /^[-*]\s+.*Revised step one/m);
  assert.match(revised.stdout, /^[-*]\s+.*Revised step two/m);
  assert.match(revised.stdout, /^[-*]\s+.*Revised recommendation/m);
  assert.ok(!revised.stdout.includes('Old step one'), 'revised plan must not retain superseded steps');
  assert.ok(!revised.stdout.includes('Old recommendation'), 'revised plan must not retain superseded recommendations');
  assert.deepEqual(snapshotTree(workDir), before, 'repeated plan invocations must not write files');
});

test('AC3: sdw_yolo.cjs plan rejects empty, whitespace-only, and prefix-only prompts with exit 1 and no confirmation prompt', (t) => {
  const workDir = makeTempDir(t, 'sdw-yolo-empty-');
  const before = snapshotTree(workDir);

  const badPrompts = [
    '',
    '   \t\n  ',
    '/sdw-yolo   ',
    '@sdw-yolo',
    'sdw-yolo   '
  ];

  for (const prompt of badPrompts) {
    const res = runYolo(['plan', prompt], workDir);
    assert.equal(res.status, 1, `expected exit 1 for ${JSON.stringify(prompt)}, got ${res.status}`);
    assert.equal(res.stdout, '', `expected no confirmation prompt on stdout for ${JSON.stringify(prompt)}, got:\n${res.stdout}`);
    assert.ok(res.stderr.trim().length > 0, `expected actionable stderr error for ${JSON.stringify(prompt)}`);
    assert.doesNotMatch(res.stderr, /MODULE_NOT_FOUND|Cannot find module/i, 'failure must come from prompt validation, not missing module');
    assert.match(res.stderr, /prompt/i, `expected stderr to explain the missing/empty prompt for ${JSON.stringify(prompt)}, got: ${res.stderr}`);
  }

  assert.deepEqual(snapshotTree(workDir), before, 'invalid plan invocations must not write files');
});

function parseJsonStdout(res, label) {
  assert.equal(res.status, 0, `${label}: expected exit 0, got ${res.status}: ${res.stderr}`);
  assert.equal(res.stderr, '', `${label}: expected empty stderr on success, got: ${res.stderr}`);
  let payload;
  try {
    payload = JSON.parse(res.stdout);
  } catch (err) {
    assert.fail(`${label}: stdout must be valid JSON (${err.message}); got:\n${res.stdout}`);
  }
  assert.ok(payload && typeof payload === 'object' && !Array.isArray(payload), `${label}: JSON payload must be an object`);
  return payload;
}

function assertAc4PayloadShape(payload, label) {
  const requiredKeys = [
    'skill',
    'requestSummary',
    'steps',
    'recommendations',
    'skippedSteps',
    'confirmationPrompt',
    'confirmed',
    'writesPerformed'
  ];
  for (const key of requiredKeys) {
    assert.ok(Object.hasOwn(payload, key), `${label}: JSON payload must contain "${key}"`);
  }
  assert.equal(payload.skill, 'sdw-yolo', `${label}: skill must be exactly "sdw-yolo"`);
  assert.equal(typeof payload.requestSummary, 'string', `${label}: requestSummary must be a string`);
  assert.ok(payload.requestSummary.length > 0, `${label}: requestSummary must be non-empty`);
  assert.ok(Array.isArray(payload.steps) && payload.steps.length > 0, `${label}: steps must be a non-empty array`);
  assert.ok(Array.isArray(payload.recommendations), `${label}: recommendations must be an array`);
  assert.deepEqual(payload.skippedSteps, CANONICAL_SKIPPED_STEPS, `${label}: skippedSteps must preserve canonical pipeline order`);
  assert.equal(typeof payload.confirmationPrompt, 'string', `${label}: confirmationPrompt must be a string`);
  assert.ok(payload.confirmationPrompt.trim().length > 0, `${label}: confirmationPrompt must be non-empty`);
  assert.strictEqual(payload.confirmed, false, `${label}: confirmed must always be boolean false`);
  assert.strictEqual(payload.writesPerformed, false, `${label}: writesPerformed must always be boolean false`);
}

test('AC4: sdw_yolo.cjs plan --json emits the required JSON schema matching rendered Markdown with zero writes', (t) => {
  const workDir = makeTempDir(t, 'sdw-yolo-json-');
  fs.mkdirSync(path.join(workDir, '.sdw', 'state'), { recursive: true });
  fs.writeFileSync(path.join(workDir, 'keep.txt'), 'unchanged\n', 'utf8');
  const before = snapshotTree(workDir);

  const baseArgs = [
    'plan',
    '/sdw-yolo tighten footer spacing in docs',
    '--step', 'Update footer copy',
    '--step', 'Verify rendering locally',
    '--recommend', 'Run targeted tests afterwards',
    '--recommend', 'Keep diff minimal'
  ];

  const mdRes = runYolo(baseArgs, workDir);
  assert.equal(mdRes.status, 0, `markdown baseline must exit 0, got ${mdRes.status}: ${mdRes.stderr}`);

  const flagPositions = [
    ['--json after flags', [...baseArgs, '--json']],
    ['--json before prompt', ['plan', '--json', ...baseArgs.slice(1)]],
    ['--json between flags', [
      'plan',
      '/sdw-yolo tighten footer spacing in docs',
      '--step=Update footer copy',
      '--json',
      '--step', 'Verify rendering locally',
      '--recommend=Run targeted tests afterwards',
      '--recommend', 'Keep diff minimal'
    ]]
  ];

  for (const [label, args] of flagPositions) {
    const res = runYolo(args, workDir);
    const payload = parseJsonStdout(res, label);
    assertAc4PayloadShape(payload, label);
    assert.equal(payload.requestSummary, 'tighten footer spacing in docs', `${label}: prefix must be stripped`);
    assert.deepEqual(payload.steps, ['Update footer copy', 'Verify rendering locally'], `${label}: steps must preserve CLI order`);
    assert.deepEqual(payload.recommendations, ['Run targeted tests afterwards', 'Keep diff minimal'], `${label}: recommendations must preserve CLI order`);
    assert.equal(payload.confirmationPrompt.trim(), mdRes.stdout.trim(), `${label}: confirmationPrompt must match Markdown plan output`);
    assertInOrder(payload.confirmationPrompt, [
      payload.requestSummary,
      ...payload.steps,
      ...payload.recommendations,
      ...CANONICAL_SKIPPED_STEPS
    ], `${label}: confirmationPrompt order`);
    assert.match(payload.confirmationPrompt, /responsib/i, `${label}: confirmationPrompt must include responsibility notice`);
    assert.match(payload.confirmationPrompt, /\b(?:confirm|proceed|execute|apply|run)\b[^?\n]*\?/i, `${label}: confirmationPrompt must include confirmation question`);
  }

  // Optional --step and --recommend omitted.
  const defaultsRes = runYolo(['plan', '  @SDW-YOLO   fix typo in header', '--json'], workDir);
  const defaultsPayload = parseJsonStdout(defaultsRes, 'defaults omitted');
  assertAc4PayloadShape(defaultsPayload, 'defaults omitted');
  assert.equal(defaultsPayload.requestSummary, 'fix typo in header');
  assert.deepEqual(defaultsPayload.steps, ['Execute the confirmed request directly.']);
  assert.deepEqual(defaultsPayload.recommendations, []);

  // Multi-line collapse and long-prompt truncation.
  const rawLongBody = `alpha-start-marker ${'detail '.repeat(80)}omega-end-marker`;
  const longRes = runYolo(['plan', `/sdw-yolo ${rawLongBody}`, '--json'], workDir);
  const longPayload = parseJsonStdout(longRes, 'long prompt truncation');
  assertAc4PayloadShape(longPayload, 'long prompt truncation');
  assert.ok(longPayload.requestSummary.startsWith('alpha-start-marker'));
  assert.ok(longPayload.requestSummary.length < rawLongBody.length);
  assert.doesNotMatch(longPayload.requestSummary, /\/sdw-yolo/i);

  const multiLineRes = runYolo(['plan', 'sdw-yolo line one\n   line two\n\tline three', '--json'], workDir);
  const multiLinePayload = parseJsonStdout(multiLineRes, 'multiline collapse');
  assertAc4PayloadShape(multiLinePayload, 'multiline collapse');
  assert.equal(multiLinePayload.requestSummary, 'line one line two line three');

  assert.deepEqual(snapshotTree(workDir), before, 'sdw_yolo.cjs plan --json must perform zero disk writes');
});

test('AC4: sdw-router to sdw_yolo.cjs plan --json handoff preserves skill identity and stays unconfirmed and read-only', (t) => {
  const workDir = makeTempDir(t, 'sdw-yolo-handoff-');
  const before = snapshotTree(workDir);
  const prompt = '/sdw-yolo fix sdw-spec formatting';

  const routed = sdwRouter.routePrompt(prompt, { root: REPO_ROOT, homeDir: null, ignoreGlobal: true });
  assert.equal(routed.matched, true);
  assert.equal(routed.targetSkill, 'sdw-yolo');
  assert.equal(routed.confidence, 1);

  const res = runYolo(['plan', prompt, '--step', 'Fix formatting in spec doc', '--json'], workDir);
  const payload = parseJsonStdout(res, 'router handoff');
  assertAc4PayloadShape(payload, 'router handoff');
  assert.equal(payload.skill, routed.targetSkill);
  assert.equal(payload.requestSummary, 'fix sdw-spec formatting');
  assert.deepEqual(payload.steps, ['Fix formatting in spec doc']);
  assert.deepEqual(payload.recommendations, []);
  assert.deepEqual(snapshotTree(workDir), before, 'router-to-plan handoff must perform zero disk writes');
});

test('AC4: repeating sdw_yolo.cjs plan --json with identical and revised arguments is deterministic and never auto-confirms', (t) => {
  const workDir = makeTempDir(t, 'sdw-yolo-json-repeat-');
  const before = snapshotTree(workDir);

  const firstRes = runYolo([
    'plan',
    '/sdw-yolo tweak badge label',
    '--step', 'Old step one',
    '--recommend', 'Old recommendation',
    '--json'
  ], workDir);
  const secondRes = runYolo([
    'plan',
    '/sdw-yolo tweak badge label',
    '--step', 'Old step one',
    '--recommend', 'Old recommendation',
    '--json'
  ], workDir);
  const first = parseJsonStdout(firstRes, 'first repeat');
  const second = parseJsonStdout(secondRes, 'second repeat');
  assert.equal(secondRes.stdout, firstRes.stdout, 'identical --json invocations must produce byte-identical stdout');
  assertAc4PayloadShape(first, 'first repeat');
  assertAc4PayloadShape(second, 'second repeat');

  const revisedRes = runYolo([
    'plan',
    '/sdw-yolo tweak badge label',
    '--step', 'Revised step one',
    '--step', 'Revised step two',
    '--recommend', 'Revised recommendation',
    '--json'
  ], workDir);
  const revised = parseJsonStdout(revisedRes, 'revised repeat');
  assertAc4PayloadShape(revised, 'revised repeat');
  assert.deepEqual(revised.steps, ['Revised step one', 'Revised step two']);
  assert.deepEqual(revised.recommendations, ['Revised recommendation']);
  assert.ok(!revised.confirmationPrompt.includes('Old step one'), 'revised confirmationPrompt must drop superseded steps');
  assert.ok(!revised.confirmationPrompt.includes('Old recommendation'), 'revised confirmationPrompt must drop superseded recommendations');

  const clearedRecsRes = runYolo([
    'plan',
    '/sdw-yolo tweak badge label',
    '--step', 'Final step',
    '--json'
  ], workDir);
  const clearedRecs = parseJsonStdout(clearedRecsRes, 'cleared recommendations');
  assertAc4PayloadShape(clearedRecs, 'cleared recommendations');
  assert.deepEqual(clearedRecs.recommendations, []);
  assert.deepEqual(snapshotTree(workDir), before, 'repeated --json invocations must not write files');
});

test('AC5: sdw_yolo.cjs plan exits 1 with actionable stderr on missing, empty, whitespace-only, or prefix-only prompts', (t) => {
  const workDir = makeTempDir(t, 'sdw-yolo-ac5-prompt-');
  const before = snapshotTree(workDir);

  const cases = [
    ['missing prompt', ['plan']],
    ['missing prompt with --step only', ['plan', '--step', 'Only a step']],
    ['missing prompt with --recommend only', ['plan', '--recommend', 'Only a recommendation']],
    ['missing prompt with --json', ['plan', '--json']],
    ['empty prompt with --json', ['plan', '--json', '']],
    ['whitespace prompt with --json', ['plan', '--json', '   \t\n  ']],
    ['prefix-only slash prompt with --json', ['plan', '--json', '/sdw-yolo   ']],
    ['prefix-only uppercase at-prompt', ['plan', '  @SDW-YOLO\t\n']],
    ['prefix-only bare prompt', ['plan', 'sdw-yolo']]
  ];

  for (const [label, args] of cases) {
    const res = runYolo(args, workDir);
    assert.equal(res.status, 1, `${label}: expected exit 1, got ${res.status}`);
    assert.equal(res.stdout, '', `${label}: expected empty stdout (no confirmation prompt or JSON), got:\n${res.stdout}`);
    assert.ok(res.stderr.trim().length > 0, `${label}: expected actionable stderr error`);
    assert.doesNotMatch(res.stderr, /MODULE_NOT_FOUND|Cannot find module/i, `${label}: failure must come from prompt validation`);
    assert.doesNotMatch(res.stderr, /unknown flag "--json"/i, `${label}: --json must be accepted so prompt validation reports the error`);
    assert.match(res.stderr, /prompt/i, `${label}: stderr must explain the missing/empty prompt, got: ${res.stderr}`);
  }

  assert.deepEqual(snapshotTree(workDir), before, 'AC5 prompt errors must not write files');
});

test('AC5: sdw_yolo.cjs plan exits 1 with actionable stderr on unknown flags and --step/--recommend missing values', (t) => {
  const workDir = makeTempDir(t, 'sdw-yolo-ac5-flags-');
  const before = snapshotTree(workDir);

  const unknownFlagCases = [
    ['--force', ['plan', '/sdw-yolo fix typo', '--force']],
    ['--yes', ['plan', '/sdw-yolo fix typo', '--yes']],
    ['--confirm', ['plan', '/sdw-yolo fix typo', '--confirm']],
    ['-y', ['plan', '/sdw-yolo fix typo', '-y']],
    ['--bogus=1', ['plan', '/sdw-yolo fix typo', '--bogus=1']],
    ['--yes', ['plan', '/sdw-yolo fix typo', '--json', '--yes']]
  ];

  for (const [flag, args] of unknownFlagCases) {
    const res = runYolo(args, workDir);
    assert.equal(res.status, 1, `unknown flag ${flag}: expected exit 1, got ${res.status}`);
    assert.equal(res.stdout, '', `unknown flag ${flag}: expected empty stdout, got:\n${res.stdout}`);
    assert.ok(res.stderr.trim().length > 0, `unknown flag ${flag}: expected actionable stderr error`);
    assert.doesNotMatch(res.stderr, /MODULE_NOT_FOUND|Cannot find module/i, `unknown flag ${flag}: failure must come from flag validation`);
    assert.doesNotMatch(res.stderr, /unknown flag "--json"/i, `unknown flag ${flag}: --json must not mask the unknown flag error`);
    assert.match(res.stderr, /\bunknown\b/i, `unknown flag ${flag}: stderr must name unknown flag error, got: ${res.stderr}`);
    assert.ok(res.stderr.includes(flag), `unknown flag ${flag}: stderr must name "${flag}", got: ${res.stderr}`);
  }

  const missingValueCases = [
    ['--step', ['plan', '/sdw-yolo fix typo', '--step']],
    ['--recommend', ['plan', '/sdw-yolo fix typo', '--recommend']],
    ['--step', ['plan', '/sdw-yolo fix typo', '--step', '--recommend', 'Check diff']],
    ['--recommend', ['plan', '/sdw-yolo fix typo', '--recommend', '--step', 'Apply edit']],
    ['--step', ['plan', '/sdw-yolo fix typo', '--step', '--json']],
    ['--recommend', ['plan', '/sdw-yolo fix typo', '--recommend', '--json']],
    ['--step', ['plan', '/sdw-yolo fix typo', '--step', '']],
    ['--step', ['plan', '/sdw-yolo fix typo', '--step', '   ']],
    ['--recommend', ['plan', '/sdw-yolo fix typo', '--recommend', '']],
    ['--recommend', ['plan', '/sdw-yolo fix typo', '--recommend', '   ']],
    ['--step', ['plan', '/sdw-yolo fix typo', '--step=']],
    ['--step', ['plan', '/sdw-yolo fix typo', '--step=   ']],
    ['--recommend', ['plan', '/sdw-yolo fix typo', '--recommend=']],
    ['--recommend', ['plan', '/sdw-yolo fix typo', '--recommend=   ']]
  ];

  for (const [flag, args] of missingValueCases) {
    const res = runYolo(args, workDir);
    assert.equal(res.status, 1, `missing value ${JSON.stringify(args)}: expected exit 1, got ${res.status}`);
    assert.equal(res.stdout, '', `missing value ${JSON.stringify(args)}: expected empty stdout, got:\n${res.stdout}`);
    assert.ok(res.stderr.trim().length > 0, `missing value ${JSON.stringify(args)}: expected actionable stderr error`);
    assert.doesNotMatch(res.stderr, /MODULE_NOT_FOUND|Cannot find module/i, `missing value ${JSON.stringify(args)}: failure must come from flag validation`);
    assert.doesNotMatch(res.stderr, /unknown flag "--json"/i, `missing value ${JSON.stringify(args)}: --json must not mask missing ${flag} value`);
    assert.ok(res.stderr.includes(flag), `missing value ${JSON.stringify(args)}: stderr must name "${flag}", got: ${res.stderr}`);
    assert.match(res.stderr, /value/i, `missing value ${JSON.stringify(args)}: stderr must state a value is required, got: ${res.stderr}`);
  }

  assert.deepEqual(snapshotTree(workDir), before, 'AC5 flag errors must not write files');
});
