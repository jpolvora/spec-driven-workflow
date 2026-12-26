'use strict';

// Spec 00088 AC1-AC6: canonical model-name validation performed by `sdw-config check`.
// These tests pin the externally observable contract (exit code, named role/value/source,
// deterministic catalog injection) without touching production code.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');

const CLI = path.resolve(__dirname, '../skills/sdw-config/scripts/sdw_config.cjs');
const SKILLS_ROOT = path.resolve(__dirname, '../skills');
const MODELS_FIXTURE = path.resolve(__dirname, 'fixtures', 'models.txt');
const ALL_ROLES = ['implement', 'test', 'judge', 'reviewer', 'fixer', 'ship', 'retro', 'refine'];

function makeProject(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-models-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  sdwConfig.cmdInit({ root });
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  return root;
}

function writeConfig(root, overrides) {
  const config = {
    $schema: './config.schema.json',
    specsDir: '{projectRoot}/.sdw/specs',
    scoreMin: 8,
    scmProvider: 'none',
    ...overrides
  };
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify(config, null, 2), 'utf8');
}

function runCheck(root, args = [], env = {}) {
  return spawnSync(process.execPath, [CLI, 'check', '--root', root, '--skills-root', SKILLS_ROOT, ...args], {
    encoding: 'utf8',
    env: { ...process.env, ...env }
  });
}

function output(proc) {
  return `${proc.stdout || ''}${proc.stderr || ''}`;
}

test('AC1: rejects an llmConfig role whose model is not in the catalog', (t) => {
  const root = makeProject(t);
  writeConfig(root, { llmConfig: { test: 'deepseek 41' } });

  const proc = runCheck(root, ['--models', MODELS_FIXTURE]);
  const text = output(proc);

  assert.equal(proc.status, 1, `expected non-zero exit, got ${proc.status}: ${text}`);
  assert.match(text, /llmConfig\.test/, 'names the offending role');
  assert.match(text, /deepseek 41/, 'names the offending model');
  assert.match(text, /source/i, 'names the catalog source');
  assert.match(text, /models\.txt/, 'names the catalog file that was resolved');
});

test('AC1: rejects an llmConfig role object whose model is not in the catalog', (t) => {
  const root = makeProject(t);
  writeConfig(root, { llmConfig: { judge: { model: 'deepseek 41', effort: 'high' } } });

  const proc = runCheck(root, ['--models', MODELS_FIXTURE]);
  const text = output(proc);

  assert.equal(proc.status, 1, `expected non-zero exit, got ${proc.status}: ${text}`);
  assert.match(text, /llmConfig\.judge/, 'names the offending role');
  assert.match(text, /deepseek 41/, 'names the offending model');
});

test('AC1: JSON output carries the llm_models_canonical check with errors, source, and roles', (t) => {
  const root = makeProject(t);
  writeConfig(root, { llmConfig: { test: 'deepseek 41' } });

  const proc = runCheck(root, ['--models', MODELS_FIXTURE, '--json']);
  assert.equal(proc.status, 1, `expected non-zero exit, got ${proc.status}: ${output(proc)}`);

  const data = JSON.parse(proc.stdout);
  const check = (data.checks || []).find(entry => entry.id === 'llm_models_canonical');
  assert.ok(check, 'JSON carries a check with id llm_models_canonical');
  assert.ok('status' in check, 'the check carries a status');
  assert.ok('source' in check, 'the check carries the catalog source');
  assert.ok('roles' in check, 'the check carries the validated role count');
  assert.ok(Array.isArray(check.errors) && check.errors.length > 0, 'the check carries at least one error');
  assert.ok(
    check.errors.some(err => err.includes('llmConfig.test') && err.includes('deepseek 41')),
    'the error names the role and the offending model'
  );
});

test('AC2: accepts current for every llmConfig role without treating it as a catalog entry', (t) => {
  const root = makeProject(t);
  const roles = {};
  for (const role of ALL_ROLES) roles[role] = 'current';
  writeConfig(root, { llmConfig: roles });

  const proc = runCheck(root, ['--models', MODELS_FIXTURE]);
  const text = output(proc);

  assert.equal(proc.status, 0, `expected success, got ${proc.status}: ${text}`);
  assert.match(text, /\[PASS\].*llm_models_canonical/, 'reports the canonical model check as passing');
  assert.doesNotMatch(text, /is not in the catalog/, 'current is never looked up in the catalog');
});

test('AC2: accepts current with no catalog available', (t) => {
  const root = makeProject(t);
  const roles = {};
  for (const role of ALL_ROLES) roles[role] = 'current';
  writeConfig(root, { llmConfig: roles });

  const proc = runCheck(root, [], { PATH: '' });
  const text = output(proc);

  assert.equal(proc.status, 0, `expected success, got ${proc.status}: ${text}`);
  assert.match(text, /catalog check skipped|llm_models_canonical/, 'the check reports an accepted or skipped catalog');
  assert.doesNotMatch(text, /is not in the catalog/, 'current is never looked up in the catalog');
});

test('AC4: --models reads the catalog file and never invokes the host command', (t) => {
  const root = makeProject(t);

  // Positive: an indented, blank-line-padded fixture entry is a valid catalog ID.
  writeConfig(root, { llmConfig: { implement: 'opencode-go/gpt-5.2' } });
  const ok = runCheck(root, ['--models', MODELS_FIXTURE], { PATH: '' });
  assert.equal(ok.status, 0, `expected success from the file catalog, got ${ok.status}: ${output(ok)}`);
  assert.match(output(ok), /\[PASS\].*llm_models_canonical/, 'reports the canonical model check as passing');

  // Negative: an ID that appears only in a comment is still rejected.
  writeConfig(root, { llmConfig: { implement: 'opencode-go/commented-out' } });
  const bad = runCheck(root, ['--models', MODELS_FIXTURE], { PATH: '' });
  assert.equal(bad.status, 1, `expected failure from the file catalog, got ${bad.status}: ${output(bad)}`);
  assert.match(output(bad), /opencode-go\/commented-out/, 'names the offending model');
  assert.match(output(bad), /models\.txt/, 'names the catalog file');
});

test('AC5: availableModels is used as the catalog when --models is absent', (t) => {
  const root = makeProject(t);

  writeConfig(root, {
    availableModels: ['opencode-go/deepseek-v4.1-flash'],
    llmConfig: { test: 'opencode-go/deepseek-v4.1-flash' }
  });
  const ok = runCheck(root, [], { PATH: '' });
  assert.equal(ok.status, 0, `expected success from availableModels, got ${ok.status}: ${output(ok)}`);
  assert.match(output(ok), /\[PASS\].*llm_models_canonical/, 'reports the canonical model check as passing');

  writeConfig(root, {
    availableModels: ['opencode-go/deepseek-v4.1-flash'],
    llmConfig: { test: 'deepseek 41' }
  });
  const bad = runCheck(root, [], { PATH: '' });
  const badText = output(bad);
  assert.equal(bad.status, 1, `expected failure from availableModels, got ${bad.status}: ${badText}`);
  assert.match(badText, /llmConfig\.test/, 'names the offending role');
  assert.match(badText, /deepseek 41/, 'names the offending model');
});

test('AC3: legacy scoring.judgeModel gets the same canonical-name check', (t) => {
  const root = makeProject(t);
  writeConfig(root, { scoring: { judgeModel: 'gemini-4-argon' } });

  const proc = runCheck(root, ['--models', MODELS_FIXTURE]);
  const text = output(proc);

  // The catalog holds only the provider-prefixed "opencode-go/gemini-4-argon", so the unprefixed legacy value is absent.
  assert.equal(proc.status, 1, `expected non-zero exit, got ${proc.status}: ${text}`);
  assert.match(text, /scoring\.judgeModel/, 'names the legacy key');
  assert.match(text, /gemini-4-argon/, 'names the offending model');
});

test('AC3: codeReview.model is catalog-checked while harness.subagent.defaultModel stays shape-only', (t) => {
  const root = makeProject(t);

  // The catalog holds only the provider-prefixed "opencode-go/gemini-4-argon", so the unprefixed value is absent.
  writeConfig(root, { codeReview: { model: 'gemini-4-argon' } });
  const reviewer = runCheck(root, ['--models', MODELS_FIXTURE]);
  assert.equal(reviewer.status, 1, `expected non-zero exit, got ${reviewer.status}: ${output(reviewer)}`);
  assert.match(output(reviewer), /codeReview\.model/, 'names codeReview.model');
  assert.match(output(reviewer), /gemini-4-argon/, 'names the offending model');

  // harness.subagent.defaultModel is a harness tier alias, not a catalog ID: the scaffold default passes.
  writeConfig(root, { harness: { subagent: { defaultModel: 'flash' } } });
  const alias = runCheck(root, ['--models', MODELS_FIXTURE]);
  assert.equal(alias.status, 0, `the scaffold tier alias must not be catalog-checked, got ${alias.status}: ${output(alias)}`);
  assert.doesNotMatch(output(alias), /harness\.subagent\.defaultModel.*not in the catalog/, 'no catalog rejection for the tier alias');

  // It is still shape-checked: a non-string value fails validation.
  writeConfig(root, { harness: { subagent: { defaultModel: 42 } } });
  const badShape = runCheck(root, ['--models', MODELS_FIXTURE]);
  assert.equal(badShape.status, 1, `expected non-zero exit, got ${badShape.status}: ${output(badShape)}`);
  assert.match(output(badShape), /harness\.subagent\.defaultModel/, 'names harness.subagent.defaultModel');
  assert.match(output(badShape), /must be a string/, 'reports the shape violation');
});

test('AC7: sdw-config SKILL.md documents catalog sources, --models, and the current default', () => {
  const skill = fs.readFileSync(path.resolve(SKILLS_ROOT, 'sdw-config', 'SKILL.md'), 'utf8');

  assert.match(skill, /--models/, 'documents the --models option');
  assert.match(skill, /availableModels/, 'documents the config.availableModels catalog source');
  assert.match(skill, /opencode models/, 'documents the host catalog command');
  assert.match(skill, /\bcurrent\b/, 'documents current as the default');
});

test('AC8: sdw-rules SKILL.md requires canonical validation through sdw-config and names current as the default', () => {
  const skill = fs.readFileSync(path.resolve(SKILLS_ROOT, 'sdw-rules', 'SKILL.md'), 'utf8');
  const directive = skill
    .split(/\n\s*\n/)
    .find((block) => /sdw-config/.test(block) && /llmConfig/.test(block));

  assert.ok(directive, 'sdw-rules carries a directive that routes model changes through sdw-config');
  assert.match(directive, /validat/i, 'states that canonical model names are validated');
  assert.match(directive, /before/i, 'validates before applying the change');
  assert.match(directive, /\bcurrent\b/, 'names current as the valid default');
});

test('AC6: a missing catalog warns and does not change the exit code', (t) => {
  const root = makeProject(t);
  writeConfig(root, { llmConfig: { test: 'deepseek 41' } });

  const proc = runCheck(root, [], { PATH: '' });
  const text = output(proc);

  assert.equal(proc.status, 0, `a skipped catalog must not fail the command, got ${proc.status}: ${text}`);
  assert.match(text, /catalog check skipped/, 'reports the skipped catalog check');
  assert.match(text, /--models|availableModels/, 'names the remediation');
  assert.doesNotMatch(text, /is not in the catalog/, 'no model is rejected without a catalog');
});

function makeCatalogBin(t, logFile, { agyStdout = 'gemini-helium-low\ngemini-helium-medium\n', opencodeStdout = 'opencode-go/gpt-5.2\n' } = {}) {
  const binDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00199-bin-'));
  t.after(() => fs.rmSync(binDir, { recursive: true, force: true }));
  const writeShim = (name, out) => {
    const file = path.join(binDir, name);
    const lines = String(out).split(/\r?\n/).filter(Boolean)
      .map((line) => `printf '%s\\n' '${line.replace(/'/g, "'\\''")}'`)
      .join('\n');
    const body = `#!/bin/sh\necho "${name} $@" >> "${logFile}"\n${lines}\n`;
    fs.writeFileSync(file, body, { mode: 0o755 });
  };
  writeShim('agy', agyStdout);
  writeShim('opencode', opencodeStdout);
  return binDir;
}

test('00199 AC11: under active antigravity harness, resolveModelCatalog queries agy models before opencode models', (t) => {
  const root = makeProject(t);
  const logFile = path.join(root, 'cli-calls.log');
  const binDir = makeCatalogBin(t, logFile);
  writeConfig(root, { llmConfig: { test: 'gemini-helium-low' } });

  const proc = runCheck(root, ['--json'], {
    PATH: binDir,
    ANTIGRAVITY_CONVERSATION_ID: 'conv-00199-ac11'
  });
  const text = output(proc);
  assert.equal(proc.status, 0, `expected success with agy models catalog, got ${proc.status}: ${text}`);
  const data = JSON.parse(proc.stdout);
  const check = (data.checks || []).find(entry => entry.id === 'llm_models_canonical');
  assert.ok(check, 'JSON carries llm_models_canonical check');
  assert.equal(check.source, 'agy models', `expected catalog source "agy models", got ${check.source}`);
  const calls = fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8').trim().split('\n').filter(Boolean) : [];
  assert.equal(calls[0], 'agy models', `expected first CLI call to be "agy models", got ${JSON.stringify(calls)}`);
});

test('00199 CR-002: harness.adapter alias "agy" resolves through resolveCanonicalAdapter to query agy models', (t) => {
  const harnessAdapters = require('../skills/sdw-run/scripts/harness_adapters.cjs');
  assert.equal(typeof harnessAdapters.resolveCanonicalAdapter, 'function', 'resolveCanonicalAdapter must be exported');
  assert.equal(harnessAdapters.normalizeAdapter, undefined, 'legacy normalizeAdapter export must not exist');

  const root = makeProject(t);
  const logFile = path.join(root, 'cli-calls.log');
  const binDir = makeCatalogBin(t, logFile);
  writeConfig(root, {
    harness: { adapter: 'agy' },
    llmConfig: { test: 'gemini-helium-low' }
  });

  const proc = runCheck(root, ['--json'], { PATH: binDir });
  const text = output(proc);
  assert.equal(proc.status, 0, `expected success with harness.adapter=agy, got ${proc.status}: ${text}`);
  const data = JSON.parse(proc.stdout);
  const check = (data.checks || []).find(entry => entry.id === 'llm_models_canonical');
  assert.ok(check, 'JSON carries llm_models_canonical check');
  assert.equal(check.source, 'agy models', `expected catalog source "agy models", got ${check.source}`);
});

test('00199 AC12: --models and non-empty availableModels preserve precedence without invoking agy models', (t) => {
  const root = makeProject(t);
  const logFile = path.join(root, 'cli-calls.log');
  const binDir = makeCatalogBin(t, logFile);

  // Case 1: --models supplied
  writeConfig(root, { llmConfig: { test: 'opencode-go/gpt-5.2' } });
  const procFile = runCheck(root, ['--models', MODELS_FIXTURE, '--json'], {
    PATH: binDir,
    ANTIGRAVITY_CONVERSATION_ID: 'conv-00199-ac12-file'
  });
  assert.equal(procFile.status, 0, `expected success from --models: ${output(procFile)}`);
  assert.equal(fs.existsSync(logFile), false, 'agy models must not be invoked when --models is supplied');

  // Case 2: non-empty config.availableModels supplied
  writeConfig(root, {
    availableModels: ['gemini-helium-low'],
    llmConfig: { test: 'gemini-helium-low' }
  });
  const procAvail = runCheck(root, ['--json'], {
    PATH: binDir,
    ANTIGRAVITY_CONVERSATION_ID: 'conv-00199-ac12-avail'
  });
  assert.equal(procAvail.status, 0, `expected success from availableModels: ${output(procAvail)}`);
  assert.equal(fs.existsSync(logFile), false, 'agy models must not be invoked when availableModels is non-empty');
});

test('00199 AC14: llm_config_migration.md documents Profiles A, B, and C with verified agy models IDs', () => {
  const refPath = path.resolve(SKILLS_ROOT, 'sdw-config', 'references', 'llm_config_migration.md');
  const content = fs.readFileSync(refPath, 'utf8');
  assert.match(content, /Profile A/i, 'documents Profile A');
  assert.match(content, /Profile B/i, 'documents Profile B');
  assert.match(content, /Profile C/i, 'documents Profile C');
  assert.ok(content.includes('gemini-helium-low'), 'includes verified ID gemini-helium-low');
  assert.ok(content.includes('gemini-helium-medium'), 'includes verified ID gemini-helium-medium');
  assert.ok(content.includes('gemini-helium-high'), 'includes verified ID gemini-helium-high');
  assert.ok(content.includes('gemini-4-hydrogen-'), 'includes verified Hydrogen model IDs');
  assert.ok(content.includes('gemini-pro-orchestrator'), 'includes verified Orchestrator model ID');
});
