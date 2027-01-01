'use strict';

// Spec 00221: activeProfile models validated against the executing harness,
// sdw-run pre-dispatch refusal, and judge fallback provenance.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const llmConfig = require('../skills/sdw-config/scripts/llm_config.cjs');
const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
// Spec 00406: Tier 1 fixtures pin their harness through the shared helper
// so ambient host markers cannot leak into check/run detection.
const { pinHarness, cleanHarnessEnv } = require('./helpers/harness.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const SDW_CONFIG_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');
const SCHEMA_PATH = path.join(REPO_ROOT, '.sdw', 'config.schema.json');

function builtinProfiles() {
  return JSON.parse(JSON.stringify(llmConfig.BUILTIN_PROFILES));
}

function allBuiltinModels() {
  const models = new Set();
  for (const profile of Object.values(BUILTIN_PROFILES_COPY)) {
    for (const value of Object.values(profile)) {
      const model = typeof value === 'string' ? value : value && value.model;
      if (model && model !== 'current') models.add(model);
    }
  }
  return [...models];
}

const BUILTIN_PROFILES_COPY = builtinProfiles();
const ALL_MODELS = allBuiltinModels();

function configWith(activeProfile, overrides = {}) {
  return {
    specsDir: '{projectRoot}/.sdw/specs',
    activeProfile,
    profiles: builtinProfiles(),
    availableModels: ALL_MODELS,
    scmProvider: 'none',
    harness: { adapter: 'auto' },
    ...overrides
  };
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

// ---------------------------------------------------------- AC1 helper ---

test('AC1: opencode profile models mismatch under antigravity harness naming profile, role, model, harness', () => {
  const mismatches = llmConfig.validateProfileHarnessCompatibility(
    configWith('opencode-cheaper'), 'antigravity');
  assert.ok(mismatches.length > 0, 'opencode-cheaper under antigravity must mismatch');
  const judge = mismatches.find((m) => m.role === 'judge');
  assert.ok(judge, 'judge role must be reported');
  assert.equal(judge.profile, 'opencode-cheaper');
  assert.equal(judge.model, 'opencode-go/subq-savant-1.5');
  assert.equal(judge.harness, 'antigravity');
  for (const token of ['opencode-cheaper', 'judge', judge.model, 'antigravity']) {
    assert.ok(judge.message.includes(token), `message must name "${token}": ${judge.message}`);
  }
});

test('AC1: antigravity profile gemini models mismatch under opencode harness', () => {
  const mismatches = llmConfig.validateProfileHarnessCompatibility(
    configWith('antigravity'), 'opencode');
  assert.ok(mismatches.length > 0, 'antigravity under opencode must mismatch');
  assert.ok(mismatches.every((m) => m.profile === 'antigravity' && m.harness === 'opencode'));
  assert.ok(mismatches.some((m) => m.model.startsWith('gemini-')));
});

// ---------------------------------------------------------- AC3 skips ----

test('AC3: matching harness, generic/undetected harness, and current models do not mismatch', () => {
  assert.deepEqual(
    llmConfig.validateProfileHarnessCompatibility(configWith('opencode-cheaper'), 'opencode'), []);
  assert.deepEqual(
    llmConfig.validateProfileHarnessCompatibility(configWith('antigravity'), 'antigravity'), []);
  assert.deepEqual(
    llmConfig.validateProfileHarnessCompatibility(configWith('opencode-cheaper'), 'generic'), []);
  assert.deepEqual(
    llmConfig.validateProfileHarnessCompatibility(configWith('opencode-cheaper'), null), []);
  assert.deepEqual(
    llmConfig.validateProfileHarnessCompatibility(configWith('opencode-cheaper'), ''), []);
  assert.deepEqual(
    llmConfig.validateProfileHarnessCompatibility(configWith('default'), 'antigravity'), [],
    'all-current default profile must never block');
  assert.deepEqual(
    llmConfig.validateProfileHarnessCompatibility(
      configWith('default', { llmConfig: { test: 'opencode-go/gpt-5.2' } }), 'antigravity'), [],
    'default profile is not harness-specific and must never be guessed at');
});

test('AC3: explicit compatible llmConfig override passes for its role; incompatible override still fails', () => {
  const cfg = configWith('opencode-cheaper', {
    llmConfig: { judge: { model: 'gemini-helium-high', effort: 'high' } }
  });
  assert.deepEqual(
    llmConfig.validateProfileHarnessCompatibility(cfg, 'antigravity', { roles: ['judge'] }), [],
    'gemini judge override under antigravity must pass for the judge role');
  assert.ok(
    llmConfig.validateProfileHarnessCompatibility(cfg, 'antigravity').some((m) => m.role === 'implement'),
    'other roles without overrides still mismatch');

  const bad = configWith('opencode-cheaper', {
    llmConfig: { judge: { model: 'opencode-go/beam-contributor', effort: 'high' } }
  });
  const badMismatches = llmConfig.validateProfileHarnessCompatibility(bad, 'antigravity', { roles: ['judge'] });
  assert.equal(badMismatches.length, 1, 'opencode-go override under antigravity must still fail');
  assert.equal(badMismatches[0].role, 'judge');
});

// ---------------------------------------------------------- AC5 read-only -

test('AC5: compatibility validation is read-only and preserves profiles and overrides', () => {
  const cfg = configWith('opencode-cheaper', {
    llmConfig: { judge: { model: 'gemini-helium-high', effort: 'high' } }
  });
  const before = JSON.stringify(cfg);
  llmConfig.validateProfileHarnessCompatibility(cfg, 'antigravity');
  llmConfig.validateProfileHarnessCompatibility(cfg, 'opencode');
  assert.equal(JSON.stringify(cfg), before, 'validation must not mutate config');
  assert.deepEqual(Object.keys(cfg.profiles).sort(),
    ['antigravity', 'default', 'opencode-cheaper', 'opencode-max']);
});

// ---------------------------------------------------------- AC1 check ----

function makeCheckableProject() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-221-check-'));
  const sdwDir = path.join(tmpDir, '.sdw');
  fs.mkdirSync(path.join(sdwDir, 'specs'), { recursive: true });
  fs.copyFileSync(SCHEMA_PATH, path.join(sdwDir, 'config.schema.json'));
  fs.writeFileSync(path.join(sdwDir, 'directory-structure.md'), '# Directory Structure\n', 'utf8');
  return tmpDir;
}

function writeConfig(tmpDir, config) {
  const configPath = path.join(tmpDir, '.sdw', 'config.json');
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2) + '\n', 'utf8');
  return configPath;
}

function cleanEnv(tmpDir, markers = {}) {
  // Tier 1 isolation (00406): PATH only from the host, HOME at the fixture
  // project (no installed-CLI markers), then the fixture's own markers.
  return cleanHarnessEnv(
    { PATH: process.env.PATH || '' },
    { home: tmpDir, markers }
  );
}

function runConfigCheck(tmpDir, env) {
  const spawnEnv = { ...env };
  delete spawnEnv.NODE_TEST_CONTEXT;
  const res = spawnSync(
    process.execPath,
    [SDW_CONFIG_SCRIPT, 'check', '--json', '--skills-root', path.join(REPO_ROOT, 'skills')],
    { cwd: tmpDir, encoding: 'utf8', env: spawnEnv }
  );
  let data = null;
  try { data = JSON.parse(res.stdout); } catch (_) { data = null; }
  return { res, data };
}

test('AC1/AC5: sdw-config check fails naming the mismatch under antigravity env, leaves config bytes unchanged, and passes for the matching profile', () => {
  const tmpDir = makeCheckableProject();
  try {
    const configPath = writeConfig(tmpDir, configWith('opencode-cheaper'));
    const before = fs.readFileSync(configPath, 'utf8');

    const agy = runConfigCheck(tmpDir, cleanEnv(tmpDir, { ANTIGRAVITY_CONVERSATION_ID: 'ses-agy' }));
    assert.ok(agy.data, `check --json must emit JSON, got: ${agy.res.stdout}${agy.res.stderr}`);
    assert.equal(agy.res.status, 1, 'check must fail under antigravity with opencode profile');
    assert.equal(agy.data.valid, false);
    const harnessCheck = (agy.data.checks || []).find((c) => c.name === 'llm_profile_harness');
    assert.ok(harnessCheck, 'check output must include llm_profile_harness');
    assert.equal(harnessCheck.passed, false);
    assert.equal(harnessCheck.status, 'fail');
    const joined = (agy.data.errors || []).join('\n');
    for (const token of ['opencode-cheaper', 'judge', 'opencode-go/subq-savant-1.5', 'antigravity']) {
      assert.ok(joined.includes(token), `error output must name "${token}": ${joined}`);
    }
    assert.equal(fs.readFileSync(configPath, 'utf8'), before,
      'check must leave .sdw/config.json byte-identical (read-only)');

    // AC5: switching activeProfile to the matching harness profile passes.
    writeConfig(tmpDir, configWith('antigravity'));
    const matching = runConfigCheck(tmpDir, cleanEnv(tmpDir, { ANTIGRAVITY_CONVERSATION_ID: 'ses-agy' }));
    assert.ok(matching.data, `check --json must emit JSON, got: ${matching.res.stdout}${matching.res.stderr}`);
    const matchingCheck = (matching.data.checks || []).find((c) => c.name === 'llm_profile_harness');
    assert.equal(matchingCheck.passed, true, `matching profile must pass: ${JSON.stringify(matchingCheck)}`);
    assert.equal(matching.res.status, 0, `check must pass for matching profile: ${(matching.data.errors || []).join('; ')}`);

    // AC3: generic env (no markers) skips the harness check.
    writeConfig(tmpDir, configWith('opencode-cheaper'));
    const generic = runConfigCheck(tmpDir, cleanEnv(tmpDir));
    assert.ok(generic.data, `check --json must emit JSON, got: ${generic.res.stdout}${generic.res.stderr}`);
    const genericCheck = (generic.data.checks || []).find((c) => c.name === 'llm_profile_harness');
    assert.equal(genericCheck.passed, true);
    assert.equal(genericCheck.status, 'skipped');
    assert.equal(generic.res.status, 0, `generic harness must not block: ${(generic.data.errors || []).join('; ')}`);

    // dsh multi-agent config validation through sdw-config check (AC1, NS1).
    const dshCatalog = [...ALL_MODELS, 'opencode-go/deepseek-v4.1-flash', 'gemini-helium-medium'];
    writeConfig(tmpDir, configWith('default', {
      enableMultiAgent: true,
      availableModels: dshCatalog,
      llmConfig: {
        implement: { agent: 'dsh', model: 'opencode-go/deepseek-v4.1-flash', effort: 'high' },
        judge: { agent: 'dsh', model: 'opencode-go/beam-contributor', effort: 'high' }
      }
    }));
    const dshOk = runConfigCheck(tmpDir, cleanEnv(tmpDir));
    assert.ok(dshOk.data, `check --json must emit JSON, got: ${dshOk.res.stdout}${dshOk.res.stderr}`);
    assert.equal(dshOk.res.status, 0,
      `AC1: dsh with opencode-go/* models must pass sdw-config check: ${(dshOk.data.errors || []).join('; ')}`);
    assert.equal(dshOk.data.valid, true);
    const dshHarnessCheck = (dshOk.data.checks || []).find((c) => c.name === 'llm_profile_harness');
    assert.equal(dshHarnessCheck.passed, true);

    writeConfig(tmpDir, configWith('default', {
      enableMultiAgent: true,
      availableModels: dshCatalog,
      llmConfig: {
        implement: { agent: 'dsh', model: 'gemini-helium-medium', effort: 'medium' }
      }
    }));
    const dshBad = runConfigCheck(tmpDir, cleanEnv(tmpDir));
    assert.ok(dshBad.data, `check --json must emit JSON, got: ${dshBad.res.stdout}${dshBad.res.stderr}`);
    assert.equal(dshBad.res.status, 1, 'NS1: dsh with gemini-helium-medium must fail sdw-config check');
    assert.equal(dshBad.data.valid, false);
    const dshErrors = (dshBad.data.errors || []).join('\n');
    for (const token of ['implement', 'dsh', 'gemini-helium-medium']) {
      assert.ok(dshErrors.includes(token), `NS1: check errors must name "${token}": ${dshErrors}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------- AC2 run ------

function listFilesRecursive(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFilesRecursive(full));
    else out.push(full);
  }
  return out;
}

test('AC2: sdw-run cmdRun exits non-zero before run state or prompt writes on harness mismatch', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-221-run-'));
  try {
    const slug = 'profile-harness-fixture';
    const specsDir = path.join(tmpDir, '.sdw', 'specs');
    fs.mkdirSync(specsDir, { recursive: true });
    fs.writeFileSync(path.join(specsDir, `${slug}.md`), [
      '---',
      `slug: ${slug}`,
      'title: profile harness fixture',
      '---',
      `# ${slug}`,
      '',
      'Fixture specification.',
      '',
      '## Acceptance Criteria',
      '',
      '- AC1: The system shall refuse mismatched dispatches.',
      ''
    ].join('\n'), 'utf8');
    const configPath = writeConfig(tmpDir, configWith('opencode-cheaper'));
    const before = fs.readFileSync(configPath, 'utf8');

    const env = cleanEnv(tmpDir, { ANTIGRAVITY_CONVERSATION_ID: 'ses-agy' });
    const { result, output } = captureConsole(() => sdwRun.cmdRun({
      root: tmpDir,
      specPath: `.sdw/specs/${slug}.md`,
      runId: 'run-221-mismatch',
      env
    }));

    assert.equal(result, 1, `cmdRun must exit non-zero on mismatch, output: ${output}`);
    for (const token of ['opencode-cheaper', 'judge', 'opencode-go/subq-savant-1.5', 'antigravity']) {
      assert.ok(output.includes(token), `refusal output must name "${token}": ${output}`);
    }
    const written = listFilesRecursive(path.join(tmpDir, '.sdw', 'state'));
    assert.deepEqual(
      written.filter((f) => f.endsWith('.state.json') || f.endsWith('.prompt.md')), [],
      `no run state or prompt artifact may be written before refusal, found: ${written.join(', ')}`);
    assert.equal(fs.readFileSync(configPath, 'utf8'), before, 'config must be unchanged');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC2/AC3: sdw-run profileHarnessMismatches honors configured harness.adapter and explicit compatible overrides', () => {
  const env = { ANTIGRAVITY_CONVERSATION_ID: 'ses-agy' };
  const mismatched = sdwRun.profileHarnessMismatches(
    configWith('opencode-cheaper'), { env });
  assert.ok(mismatched.length > 0, 'env-detected antigravity must mismatch opencode profile');

  const configured = pinHarness(configWith('opencode-cheaper'), 'antigravity');
  assert.ok(
    sdwRun.profileHarnessMismatches(configured, { env: {} }).length > 0,
    'configured harness.adapter antigravity must mismatch even with empty env');

  const overridden = configWith('opencode-cheaper', {
    llmConfig: { judge: { model: 'gemini-helium-high', effort: 'high' } }
  });
  assert.deepEqual(
    sdwRun.profileHarnessMismatches(overridden, { env, roles: ['judge'] }), [],
    'explicit compatible judge override must not block the judge dispatch');

  assert.deepEqual(
    sdwRun.profileHarnessMismatches(configWith('opencode-cheaper'), { env: {} }), [],
    'undetected harness must not block');
});

// ---------------------------------------------------------- AC4 judge ----

test('AC4: unavailable judge model records requestedModel, actual model, and fallback true in judge config, envelope, and verdict output', () => {
  const requested = 'opencode-go/subq-savant-1.5';
  const { result: judgeConfig } = captureConsole(() => scoreEvaluator.resolveJudgeConfig({
    llmConfig: { judge: { model: requested, effort: 'high' } },
    scoring: {},
    availableModels: ['some-other-model']
  }));
  assert.equal(judgeConfig.requestedModel, requested);
  assert.equal(judgeConfig.model, 'current', 'actual fallback model must be recorded, not the unavailable requested model');
  assert.equal(judgeConfig.fallback, true);

  const { result: envelope } = captureConsole(() => scoreEvaluator.buildJudgeEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    acs: [], diff: '',
    judge: judgeConfig,
    config: { llmConfig: { judge: { model: requested, effort: 'high' } } },
    skillsRoot: 'skills',
    availableModels: ['some-other-model']
  }));
  assert.equal(envelope.requestedModel, requested);
  assert.equal(envelope.model, 'current');
  assert.equal(envelope.fallback, true);

  const report = scoreEvaluator.applyVerdict(
    { score: 10, notes: 'ok', verdicts: [{ id: 'AC1', verdict: 'verified', evidence: 'done' }] },
    {
      acs: [{ id: 'AC1', text: 'shall record fallback' }],
      minScore: 9,
      judge: { ...judgeConfig, mode: 'subagent' }
    });
  assert.equal(report.judge.requestedModel, requested);
  assert.equal(report.judge.model, 'current');
  assert.equal(report.judge.fallback, true);
});

test('AC4: available judge model records fallback false', () => {
  const judgeConfig = scoreEvaluator.resolveJudgeConfig({
    llmConfig: { judge: { model: 'avail-model', effort: 'high' } },
    scoring: {},
    availableModels: ['avail-model']
  });
  assert.equal(judgeConfig.requestedModel, 'avail-model');
  assert.equal(judgeConfig.model, 'avail-model');
  assert.equal(judgeConfig.fallback, false);

  const envelope = scoreEvaluator.buildJudgeEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    acs: [], diff: '',
    judge: judgeConfig,
    config: {},
    skillsRoot: 'skills',
    availableModels: ['avail-model']
  });
  assert.equal(envelope.requestedModel, 'avail-model');
  assert.equal(envelope.model, 'avail-model');
  assert.equal(envelope.fallback, false);
});

// ------------------------------------------------------------- 00406 ---
// Tier 1 isolation (AC1/AC2): a pinned config decides the harness check
// regardless of ambient host markers, and genuinely incompatible pinned
// configs still fail llm_profile_harness (no false greens).

test('00406 AC1/AC2: pinned opencode config passes under hostile ambient antigravity env; pinned antigravity config still fails genuinely', () => {
  assert.throws(() => pinHarness(configWith('default'), 'not-a-harness'), /unknown harness adapter/);
  const tmpDir = makeCheckableProject();
  try {
    // Pinned opencode + ambient antigravity/opencode session markers in the
    // spawn env: the explicit adapter wins, so no host false failure.
    writeConfig(tmpDir, pinHarness(configWith('opencode-cheaper'), 'opencode'));
    const hostile = runConfigCheck(tmpDir, cleanEnv(tmpDir, {
      ANTIGRAVITY_CONVERSATION_ID: 'ses-agy',
      OPENCODE_SESSION_ID: 'ses-oc'
    }));
    assert.ok(hostile.data, `check --json must emit JSON, got: ${hostile.res.stdout}${hostile.res.stderr}`);
    const hostileCheck = (hostile.data.checks || []).find((c) => c.name === 'llm_profile_harness');
    assert.ok(hostileCheck, 'check output must include llm_profile_harness');
    assert.equal(hostileCheck.passed, true,
      `pinned opencode profile must pass under ambient antigravity markers: ${JSON.stringify(hostileCheck)}`);
    assert.equal(hostile.res.status, 0,
      `pinned config must pass check: ${(hostile.data.errors || []).join('; ')}`);

    // Negative scenario: the same profile pinned to antigravity under a
    // clean env must still fail, naming profile, role, model, and harness.
    writeConfig(tmpDir, pinHarness(configWith('opencode-cheaper'), 'antigravity'));
    const genuine = runConfigCheck(tmpDir, cleanEnv(tmpDir));
    assert.ok(genuine.data, `check --json must emit JSON, got: ${genuine.res.stdout}${genuine.res.stderr}`);
    assert.equal(genuine.res.status, 1, 'incompatible pinned harness must fail check');
    const genuineCheck = (genuine.data.checks || []).find((c) => c.name === 'llm_profile_harness');
    assert.equal(genuineCheck.passed, false, 'llm_profile_harness must fail for the pinned mismatch');
    const joined = (genuine.data.errors || []).join('\n');
    for (const token of ['opencode-cheaper', 'judge', 'opencode-go/subq-savant-1.5', 'antigravity']) {
      assert.ok(joined.includes(token), `error output must name "${token}": ${joined}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ------------------------------------------------------------- 00410 ---
// enableMultiAgent: per-role agent validation in sdw-config check.

function mixedAgentConfig() {
  return configWith('default', {
    enableMultiAgent: true,
    llmConfig: {
      implement: { agent: 'opencode', model: 'opencode-go/beam-contributor', effort: 'high' },
      test: { agent: 'antigravity', model: 'gemini-helium-low', effort: 'low' }
    }
  });
}

test('00410 AC3: mixed-harness config passes check under either host harness', () => {
  const tmpDir = makeCheckableProject();
  try {
    writeConfig(tmpDir, mixedAgentConfig());
    for (const markers of [
      { ANTIGRAVITY_CONVERSATION_ID: 'ses-agy' },
      { OPENCODE_SESSION_ID: 'ses-oc' }
    ]) {
      const { res, data } = runConfigCheck(tmpDir, cleanEnv(tmpDir, markers));
      assert.ok(data, `check --json must emit JSON, got: ${res.stdout}${res.stderr}`);
      assert.equal(res.status, 0, `mixed config must pass: ${(data.errors || []).join('; ')}`);
      const harnessCheck = (data.checks || []).find((c) => c.name === 'llm_profile_harness');
      assert.equal(harnessCheck.passed, true, JSON.stringify(harnessCheck));
      assert.ok(Array.isArray(harnessCheck.resolvedRoles), 'check must print resolved roles');
      const implement = harnessCheck.resolvedRoles.find((r) => r.role === 'implement');
      const testRole = harnessCheck.resolvedRoles.find((r) => r.role === 'test');
      assert.equal(implement.agent, 'opencode');
      assert.equal(implement.model, 'opencode-go/beam-contributor');
      assert.equal(testRole.agent, 'antigravity');
      assert.equal(testRole.model, 'gemini-helium-low');
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00410 AC4: incompatible model for own agent and unknown agent fail check exit 1 naming role and field', () => {
  const tmpDir = makeCheckableProject();
  try {
    writeConfig(tmpDir, configWith('default', {
      enableMultiAgent: true,
      llmConfig: { implement: { agent: 'opencode', model: 'gemini-helium-medium', effort: 'medium' } }
    }));
    const incompatible = runConfigCheck(tmpDir, cleanEnv(tmpDir, { OPENCODE_SESSION_ID: 'ses-oc' }));
    assert.ok(incompatible.data, `check --json must emit JSON, got: ${incompatible.res.stdout}${incompatible.res.stderr}`);
    assert.equal(incompatible.res.status, 1, 'incompatible model/agent must fail check');
    const joinedIncompatible = (incompatible.data.errors || []).join('\n');
    assert.ok(joinedIncompatible.includes('implement'), joinedIncompatible);
    assert.ok(joinedIncompatible.includes('implement.model') || joinedIncompatible.includes('implement.agent'), joinedIncompatible);
    assert.ok(joinedIncompatible.includes('gemini-helium-medium'), joinedIncompatible);

    writeConfig(tmpDir, configWith('default', {
      enableMultiAgent: true,
      llmConfig: { implement: { agent: 'unknown-cli', model: 'opencode-go/beam-contributor', effort: 'high' } }
    }));
    const unknown = runConfigCheck(tmpDir, cleanEnv(tmpDir, { OPENCODE_SESSION_ID: 'ses-oc' }));
    assert.ok(unknown.data, `check --json must emit JSON, got: ${unknown.res.stdout}${unknown.res.stderr}`);
    assert.equal(unknown.res.status, 1, 'unknown agent must fail check');
    const joinedUnknown = (unknown.data.errors || []).join('\n');
    assert.ok(joinedUnknown.includes('implement.agent'), joinedUnknown);
    assert.ok(joinedUnknown.includes('unknown-cli'), joinedUnknown);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00410 AC4/AC5: omitted agent defaults to host harness in multi mode; single mode preserves host validation', async (t) => {
  const omitted = {
    enableMultiAgent: true,
    llmConfig: { implement: { model: 'opencode-go/beam-contributor', effort: 'high' } }
  };
  assert.deepEqual(
    llmConfig.validateProfileHarnessCompatibility(omitted, 'opencode'), [],
    'omitted agent with opencode model must pass on opencode host');
  const mismatches = llmConfig.validateProfileHarnessCompatibility(omitted, 'antigravity');
  assert.ok(mismatches.some((m) => m.role === 'implement' && m.agent === 'antigravity'),
    'omitted agent must resolve to the antigravity host and fail there');
  // AC5: enableMultiAgent false keeps single-harness profile validation.
  const single = llmConfig.validateProfileHarnessCompatibility(configWith('opencode-cheaper'), 'antigravity');
  assert.ok(single.length > 0, 'single mode must still mismatch opencode profile under antigravity');

await t.test('00515 AC3/AC4 / NS1-NS3: sdw-config check enforces dispatchChannel and fails closed on host-model mismatch', async (t) => {
  await t.test('AC4 / NS2: omitted agent with gemini-helium-medium on opencode host fails check naming role, agent, model, and host', () => {
    const tmpDir = makeCheckableProject();
    try {
      const cfg = configWith('default', {
        enableMultiAgent: true,
        llmConfig: { implement: { model: 'gemini-helium-medium', effort: 'medium' } }
      });
      writeConfig(tmpDir, cfg);
      const before = fs.readFileSync(path.join(tmpDir, '.sdw', 'config.json'), 'utf8');
      const { res, data } = runConfigCheck(tmpDir, cleanEnv(tmpDir, { OPENCODE_SESSION_ID: 'ses-oc' }));
      assert.ok(data, `check --json must emit JSON, got: ${res.stdout}${res.stderr}`);
      assert.equal(res.status, 1, 'NS2: incompatible host/model must fail sdw-config check');
      const joined = (data.errors || []).join('\n');
      assert.ok(joined.includes('implement'), joined);
      assert.ok(joined.includes('opencode'), joined);
      assert.ok(joined.includes('gemini-helium-medium'), joined);
      assert.equal(fs.readFileSync(path.join(tmpDir, '.sdw', 'config.json'), 'utf8'), before,
        'check must leave config bytes unchanged');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  await t.test('AC2 / NS1: opencode host role with explicit antigravity agent passes check with cli-runner channel', () => {
    const tmpDir = makeCheckableProject();
    try {
      writeConfig(tmpDir, configWith('default', {
        enableMultiAgent: true,
        llmConfig: { implement: { agent: 'antigravity', model: 'gemini-helium-medium', effort: 'medium' } }
      }));
      const { res, data } = runConfigCheck(tmpDir, cleanEnv(tmpDir, { OPENCODE_SESSION_ID: 'ses-oc' }));
      assert.ok(data, `check --json must emit JSON, got: ${res.stdout}${res.stderr}`);
      assert.equal(res.status, 0, `NS1: must pass check: ${(data.errors || []).join('; ')}`);
      const harnessCheck = (data.checks || []).find((c) => c.name === 'llm_profile_harness');
      assert.ok(harnessCheck && Array.isArray(harnessCheck.resolvedRoles), 'check must report resolvedRoles');
      const implement = harnessCheck.resolvedRoles.find((r) => r.role === 'implement');
      assert.equal(implement.agent, 'antigravity');
      assert.equal(implement.model, 'gemini-helium-medium');
      assert.equal(implement.dispatchChannel, 'cli-runner', 'NS1: external agent must surface dispatchChannel cli-runner');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  await t.test('AC3 / NS3: ambient OPENCODE_CONFIG without session marker resolves generic and routes cli-runner in check', () => {
    const tmpDir = makeCheckableProject();
    try {
      writeConfig(tmpDir, configWith('default', {
        enableMultiAgent: true,
        llmConfig: { implement: { model: 'opencode-go/beam-contributor', effort: 'high' } }
      }));
      const { res, data } = runConfigCheck(tmpDir, cleanEnv(tmpDir, { OPENCODE_CONFIG: '/tmp/opencode.json' }));
      assert.ok(data, `check --json must emit JSON, got: ${res.stdout}${res.stderr}`);
      const harnessCheck = (data.checks || []).find((c) => c.name === 'llm_profile_harness');
      assert.ok(harnessCheck && Array.isArray(harnessCheck.resolvedRoles), 'check must report resolvedRoles');
      const implement = harnessCheck.resolvedRoles.find((r) => r.role === 'implement');
      assert.equal(implement.agent, 'generic', 'NS3: ambient OPENCODE_CONFIG must resolve generic, not opencode');
      assert.equal(implement.dispatchChannel, 'cli-runner', 'NS3: generic host must route cli-runner');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  await t.test('AC10: enableMultiAgent false skips host-subagent routing in sdw-config check', () => {
    const tmpDir = makeCheckableProject();
    try {
      writeConfig(tmpDir, configWith('default', {
        enableMultiAgent: false,
        llmConfig: { implement: { model: 'opencode-go/beam-contributor', effort: 'high' } }
      }));
      const { res, data } = runConfigCheck(tmpDir, cleanEnv(tmpDir, { OPENCODE_SESSION_ID: 'ses-oc' }));
      assert.ok(data, `check --json must emit JSON, got: ${res.stdout}${res.stderr}`);
      assert.equal(res.status, 0, `AC10: check must pass with enableMultiAgent false: ${(data.errors || []).join('; ')}`);
      const harnessCheck = (data.checks || []).find((c) => c.name === 'llm_profile_harness');
      const roles = (harnessCheck && Array.isArray(harnessCheck.resolvedRoles)) ? harnessCheck.resolvedRoles : [];
      for (const roleEntry of roles) {
        assert.notEqual(roleEntry.dispatchChannel, 'host-subagent',
          `AC10: no role may route host-subagent while enableMultiAgent is false; got ${JSON.stringify(roleEntry)}`);
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  await t.test('00573 CR-003: dsh and dsh-custom profiles are unknown custom profiles (never guessed) under opencode harness', () => {
    const { DshRunner } = require('../skills/sdw-run/scripts/runners/dsh_runner.cjs');
    assert.deepEqual(DshRunner.descriptor.profilePrefixes, [],
      'CR-003: dsh descriptor must not claim a profile-name family via its model-family prefix');
    const customCfg = (profile, model = 'gpt-4') => ({
      activeProfile: profile,
      profiles: {
        [profile]: Object.fromEntries(
          llmConfig.LLM_ROLES.map((role) => [role, { model, effort: 'high' }]))
      },
      availableModels: ['gpt-4', 'opencode-go/beam-contributor'],
      harness: { adapter: 'opencode' }
    });
    for (const profile of ['dsh', 'dsh-custom']) {
      assert.deepEqual(
        llmConfig.validateProfileHarnessCompatibility(customCfg(profile), 'opencode'), [],
        `CR-003: profile "${profile}" under opencode must not require the dsh harness`);
    }
    // Same-class sweep: known profile families still require their harness.
    for (const profile of ['claude', 'claude-custom', 'antigravity']) {
      assert.ok(
        llmConfig.validateProfileHarnessCompatibility(customCfg(profile), 'opencode').length > 0,
        `CR-003 sweep: known profile "${profile}" under opencode must still mismatch`);
    }
    assert.deepEqual(
      llmConfig.validateProfileHarnessCompatibility(customCfg('opencode'), 'opencode'), [],
      'CR-003 sweep: opencode profile under opencode must pass');
    // Model-family sibling: opencode-go/ reasons still come from OpencodeRunner.
    const familyMismatches = llmConfig.validateProfileHarnessCompatibility(
      customCfg('opencode', 'opencode-go/beam-contributor'), 'antigravity');
    assert.ok(familyMismatches.length > 0
      && familyMismatches.every((m) => m.message.includes('opencode-go')),
    'CR-003 sweep: opencode-go model family must still mismatch under antigravity');
  });
});
});
