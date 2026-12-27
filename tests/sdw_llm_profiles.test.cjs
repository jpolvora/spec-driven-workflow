'use strict';

// Spec 00200: Add named LLM configuration profiles (default, opencode-cheaper, opencode-max, antigravity)
// and top-level activeProfile selector in config.json. (00201 renamed the opencode builtin to opencode-cheaper.)
// Task 1 (Test Authoring): TDD red tests strictly asserting AC1-AC8.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const llmConfig = require('../skills/sdw-config/scripts/llm_config.cjs');
// Spec 00406: Tier 1 fixtures pin their harness via the shared helper so
// ambient host markers never leak into sdw-config spawns; the Tier 2 live
// catalog test below is gated by skipUnlessLiveHarness.
const { pinHarness, cleanHarnessEnv, skipUnlessLiveHarness } = require('./helpers/harness.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const SDW_CONFIG_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');
const WORKSPACE_SCHEMA_PATH = path.join(REPO_ROOT, '.sdw', 'config.schema.json');
const SKILL_SCHEMA_PATH = path.join(REPO_ROOT, 'skills', 'sdw-config', 'references', 'config.schema.json');

const LLM_ROLES = ['implement', 'test', 'judge', 'reviewer', 'fixer', 'ship', 'retro', 'refine'];
const BUILTIN_PROFILE_NAMES = ['default', 'opencode-cheaper', 'opencode-max', 'antigravity'];

const EXPECTED_OPENCODE = {
  implement: { model: 'opencode-go/beam-contributor', effort: 'high' },
  test: { model: 'opencode-go/beam-contributor', effort: 'high' },
  judge: { model: 'opencode-go/subq-savant-1.5', effort: 'high' },
  reviewer: { model: 'opencode-go/beam-contributor', effort: 'high' },
  fixer: { model: 'opencode-go/beam-contributor', effort: 'high' },
  ship: { model: 'opencode-go/beam-contributor', effort: 'high' },
  retro: { model: 'opencode-go/beam-contributor', effort: 'high' },
  refine: { model: 'opencode-go/subq-savant-1.5', effort: 'default' }
};

const EXPECTED_ANTIGRAVITY = {
  implement: { model: 'gemini-helium-medium', effort: 'medium' },
  test: { model: 'gemini-helium-low', effort: 'low' },
  judge: { model: 'gemini-helium-high', effort: 'high' },
  reviewer: { model: 'gemini-helium-high', effort: 'high' },
  fixer: { model: 'gemini-helium-medium', effort: 'medium' },
  ship: { model: 'gemini-4-hydrogen-low', effort: 'low' },
  retro: { model: 'gemini-4-hydrogen-low', effort: 'low' },
  refine: { model: 'gemini-helium-medium', effort: 'medium' }
};

function loadAllSchemas() {
  const workspaceSchema = JSON.parse(fs.readFileSync(WORKSPACE_SCHEMA_PATH, 'utf8'));
  const skillSchema = JSON.parse(fs.readFileSync(SKILL_SCHEMA_PATH, 'utf8'));
  return [
    ['.sdw/config.schema.json', workspaceSchema],
    ['skills/sdw-config/references/config.schema.json', skillSchema],
    ['DEFAULT_SCHEMA', sdwConfig.DEFAULT_SCHEMA]
  ];
}

function makeTempProject() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-llm-profiles-'));
}

function runSdwConfig(cwd, args) {
  return spawnSync(process.execPath, [SDW_CONFIG_SCRIPT, ...args], {
    cwd,
    encoding: 'utf8',
    // Tier 1 isolation (00406): neutral HOME + no host harness markers.
    env: cleanHarnessEnv(process.env, { home: cwd })
  });
}

function cleanupDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
}

function defaultProfileOf(schema, name) {
  assert.ok(schema && schema.properties && schema.properties.profiles, 'schema must define properties.profiles');
  const profilesProps = schema.properties.profiles.properties || {};
  assert.ok(profilesProps[name], `schema profiles.properties must define "${name}"`);
  assert.ok(
    profilesProps[name].default && typeof profilesProps[name].default === 'object',
    `schema profiles.properties.${name} must define an object default`
  );
  return profilesProps[name].default;
}

// ---------------------------------------------------------------- AC1 ---

test('AC1: activeProfile string property with default "default" exists in all three schemas', () => {
  for (const [label, schema] of loadAllSchemas()) {
    assert.ok(schema && schema.properties, `${label} must define properties`);
    const prop = schema.properties.activeProfile;
    assert.ok(prop, `${label} must define properties.activeProfile`);
    assert.equal(prop.type, 'string', `${label} activeProfile must have type "string"`);
    assert.equal(prop.default, 'default', `${label} activeProfile must default to "default"`);
  }
});

// ---------------------------------------------------------------- AC2 ---

test('AC2: profiles object property with default, opencode-cheaper, opencode-max, antigravity defaults and custom additionalProperties exists in all three schemas', () => {
  for (const [label, schema] of loadAllSchemas()) {
    assert.ok(schema && schema.properties, `${label} must define properties`);
    const profiles = schema.properties.profiles;
    assert.ok(profiles, `${label} must define properties.profiles`);
    assert.equal(profiles.type, 'object', `${label} profiles must have type "object"`);
    for (const presetName of BUILTIN_PROFILE_NAMES) {
      const presetDefault = defaultProfileOf(schema, presetName);
      for (const role of LLM_ROLES) {
        assert.ok(
          Object.prototype.hasOwnProperty.call(presetDefault, role),
          `${label} profiles.properties.${presetName}.default must define role "${role}"`
        );
      }
    }
    const addProps = profiles.additionalProperties;
    assert.ok(
      addProps && typeof addProps === 'object',
      `${label} profiles.additionalProperties must be a schema object accepting custom 9-role profiles`
    );
    assert.equal(addProps.type, 'object', `${label} profiles.additionalProperties must have type "object"`);
    assert.ok(addProps.properties, `${label} profiles.additionalProperties must define role properties`);
    for (const role of LLM_ROLES) {
      assert.ok(
        addProps.properties[role],
        `${label} profiles.additionalProperties.properties must define role "${role}"`
      );
    }
  }
});

// ---------------------------------------------------------------- AC3 ---

test('AC3: default profile preset sets all 9 roles to "current" without overrides', () => {
  const workspaceSchema = JSON.parse(fs.readFileSync(WORKSPACE_SCHEMA_PATH, 'utf8'));
  const defaultPreset = defaultProfileOf(workspaceSchema, 'default');
  const config = {
    activeProfile: 'default',
    profiles: { default: defaultPreset }
  };
  for (const role of LLM_ROLES) {
    assert.equal(defaultPreset[role], 'current', `default preset role "${role}" must be "current"`);
    const resolved = llmConfig.resolveLlmConfig(config, role);
    assert.equal(resolved.model, 'current', `resolveLlmConfig default/${role} model must be "current"`);
    assert.equal(resolved.effort, null, `resolveLlmConfig default/${role} effort must be null`);
  }
});

// ---------------------------------------------------------------- AC4 ---

test('AC4: opencode-cheaper profile preset resolves expected models and efforts for all 9 roles', () => {
  const workspaceSchema = JSON.parse(fs.readFileSync(WORKSPACE_SCHEMA_PATH, 'utf8'));
  const opencodePreset = defaultProfileOf(workspaceSchema, 'opencode-cheaper');
  const config = {
    activeProfile: 'opencode-cheaper',
    profiles: { 'opencode-cheaper': opencodePreset }
  };
  for (const role of LLM_ROLES) {
    const expected = EXPECTED_OPENCODE[role];
    const resolved = llmConfig.resolveLlmConfig(config, role);
    assert.equal(resolved.model, expected.model, `opencode-cheaper/${role} model mismatch`);
    assert.equal(resolved.effort, expected.effort, `opencode-cheaper/${role} effort mismatch`);
    assert.equal(resolved.source, 'llmConfig', `opencode-cheaper/${role} source must be "llmConfig"`);
  }
});

// ---------------------------------------------------------------- AC5 ---

test('AC5: antigravity profile preset resolves verified gemini-helium/gemini-4-hydrogen models', () => {
  const workspaceSchema = JSON.parse(fs.readFileSync(WORKSPACE_SCHEMA_PATH, 'utf8'));
  const antigravityPreset = defaultProfileOf(workspaceSchema, 'antigravity');
  const config = {
    activeProfile: 'antigravity',
    profiles: { antigravity: antigravityPreset }
  };
  for (const role of LLM_ROLES) {
    const expected = EXPECTED_ANTIGRAVITY[role];
    const resolved = llmConfig.resolveLlmConfig(config, role);
    assert.equal(resolved.model, expected.model, `antigravity/${role} model mismatch`);
    assert.equal(resolved.effort, expected.effort, `antigravity/${role} effort mismatch`);
    {
      assert.match(
        resolved.model,
        /^gemini-(helium|4-hydrogen)-(low|medium|high)$/,
        `antigravity/${role} must use a verified gemini-helium-* or gemini-4-hydrogen-* model`
      );
    }
  }
});

// ---------------------------------------------------------------- AC6 ---

test('AC6: sdw-config init materializes activeProfile and built-in profiles from schema defaults', () => {
  const tmpDir = makeTempProject();
  try {
    const res = runSdwConfig(tmpDir, ['init']);
    assert.equal(res.status, 0, `sdw-config init failed: ${res.stderr || res.stdout}`);
    const configPath = path.join(tmpDir, '.sdw', 'config.json');
    assert.ok(fs.existsSync(configPath), 'sdw-config init must create .sdw/config.json');
    const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    assert.equal(cfg.activeProfile, 'default', 'init must materialize activeProfile as "default"');
    assert.ok(cfg.profiles && typeof cfg.profiles === 'object', 'init must materialize profiles object');
    for (const presetName of BUILTIN_PROFILE_NAMES) {
      assert.ok(
        cfg.profiles[presetName] && typeof cfg.profiles[presetName] === 'object',
        `init must materialize profiles.${presetName}`
      );
      for (const role of LLM_ROLES) {
        assert.ok(
          Object.prototype.hasOwnProperty.call(cfg.profiles[presetName], role),
          `init profiles.${presetName} must include role "${role}"`
        );
      }
    }
  } finally {
    cleanupDir(tmpDir);
  }
});

test('AC6: sdw-config sync adds missing activeProfile/profiles without overwriting existing operator values', () => {
  const tmpDir = makeTempProject();
  try {
    const sdwDir = path.join(tmpDir, '.sdw');
    fs.mkdirSync(sdwDir, { recursive: true });
    fs.copyFileSync(WORKSPACE_SCHEMA_PATH, path.join(sdwDir, 'config.schema.json'));
    const configPath = path.join(sdwDir, 'config.json');
    fs.writeFileSync(configPath, JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      activeProfile: 'opencode',
      profiles: {
        custom: {
          implement: { model: 'custom/model', effort: 'high' },
          test: 'current',
          judge: 'current',
          reviewer: 'current',
          fixer: 'current',
          ship: 'current',
          retro: 'current',
          refine: 'current'
        }
      }
    }, null, 2) + '\n', 'utf8');

    const res = runSdwConfig(tmpDir, ['sync']);
    assert.equal(res.status, 0, `sdw-config sync failed: ${res.stderr || res.stdout}`);
    const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    assert.equal(cfg.activeProfile, 'opencode', 'sync must preserve existing activeProfile');
    assert.ok(cfg.profiles.custom, 'sync must preserve existing custom profile');
    assert.deepEqual(cfg.profiles.custom.implement, { model: 'custom/model', effort: 'high' });
    for (const presetName of BUILTIN_PROFILE_NAMES) {
      assert.ok(
        cfg.profiles[presetName] && typeof cfg.profiles[presetName] === 'object',
        `sync must materialize missing built-in profiles.${presetName}`
      );
    }
  } finally {
    cleanupDir(tmpDir);
  }
});

// ---------------------------------------------------------------- AC7 ---

test('AC7: resolveLlmConfig uses profiles[activeProfile][role] when llmConfig.<role> is absent, null, or "current"', () => {
  const profileEntry = {
    implement: { model: 'gemini-helium-medium', effort: 'medium' },
    test: { model: 'gemini-helium-low', effort: 'low' },
    judge: { model: 'gemini-helium-high', effort: 'high' },
    reviewer: { model: 'gemini-helium-high', effort: 'high' },
    fixer: { model: 'gemini-helium-medium', effort: 'medium' },
    ship: { model: 'gemini-4-hydrogen-low', effort: 'low' },
    retro: { model: 'gemini-4-hydrogen-low', effort: 'low' },
    refine: { model: 'gemini-helium-medium', effort: 'medium' }
  };

  // Absent llmConfig.<role>
  const absentCfg = {
    activeProfile: 'antigravity',
    profiles: { antigravity: profileEntry },
    llmConfig: {}
  };
  assert.deepEqual(
    llmConfig.resolveLlmConfig(absentCfg, 'implement'),
    { model: 'gemini-helium-medium', effort: 'medium', source: 'llmConfig' }
  );

  // Null llmConfig.<role>
  const nullCfg = {
    activeProfile: 'antigravity',
    profiles: { antigravity: profileEntry },
    llmConfig: { judge: null }
  };
  assert.deepEqual(
    llmConfig.resolveLlmConfig(nullCfg, 'judge'),
    { model: 'gemini-helium-high', effort: 'high', source: 'llmConfig' }
  );

  // Scaffolded "current" string in llmConfig.<role>
  const currentCfg = {
    activeProfile: 'antigravity',
    profiles: { antigravity: profileEntry },
    llmConfig: { test: 'current' }
  };
  assert.deepEqual(
    llmConfig.resolveLlmConfig(currentCfg, 'test'),
    { model: 'gemini-helium-low', effort: 'low', source: 'llmConfig' }
  );
});

// ---------------------------------------------------------------- AC8 ---

test('AC8: resolveLlmConfig prefers explicit non-"current" llmConfig.<role> override over active profile', () => {
  const config = {
    activeProfile: 'antigravity',
    profiles: {
      antigravity: {
        implement: { model: 'gemini-helium-medium', effort: 'medium' },
        test: { model: 'gemini-helium-low', effort: 'low' },
        judge: { model: 'gemini-helium-high', effort: 'high' },
        reviewer: { model: 'gemini-helium-high', effort: 'high' },
        fixer: { model: 'gemini-helium-medium', effort: 'medium' },
        ship: { model: 'gemini-4-hydrogen-low', effort: 'low' },
        retro: { model: 'gemini-4-hydrogen-low', effort: 'low' },
        refine: { model: 'gemini-helium-medium', effort: 'medium' }
      }
    },
    llmConfig: {
      implement: { model: 'opencode-go/beam-contributor', effort: 'high' },
      judge: 'opencode-go/subq-savant-1.5',
      test: 'current'
    }
  };

  assert.deepEqual(
    llmConfig.resolveLlmConfig(config, 'implement'),
    { model: 'opencode-go/beam-contributor', effort: 'high', source: 'llmConfig' }
  );
  assert.deepEqual(
    llmConfig.resolveLlmConfig(config, 'judge'),
    { model: 'opencode-go/subq-savant-1.5', effort: null, source: 'llmConfig' }
  );
  // Non-overridden "current" still resolves to the active profile entry.
  assert.deepEqual(
    llmConfig.resolveLlmConfig(config, 'test'),
    { model: 'gemini-helium-low', effort: 'low', source: 'llmConfig' }
  );
});

// ---------------------------------------------------------------- AC9 ---

test('AC9: validateConfigSchema fails naming activeProfile when empty, non-string, or absent from profiles', () => {
  const baseProfile = {
    implement: 'current',
    test: 'current',
    judge: 'current',
    reviewer: 'current',
    fixer: 'current',
    ship: 'current',
    retro: 'current',
    refine: 'current'
  };

  // Empty string
  const emptyRes = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    activeProfile: '',
    profiles: { default: baseProfile }
  });
  assert.equal(emptyRes.valid, false, 'empty activeProfile must fail validation');
  assert.ok(
    emptyRes.errors.some((e) => e.includes('activeProfile')),
    `expected error naming activeProfile, got: ${emptyRes.errors.join('; ')}`
  );

  // Non-string
  const nonStringRes = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    activeProfile: 123,
    profiles: { default: baseProfile }
  });
  assert.equal(nonStringRes.valid, false, 'non-string activeProfile must fail validation');
  assert.ok(
    nonStringRes.errors.some((e) => e.includes('activeProfile')),
    `expected error naming activeProfile, got: ${nonStringRes.errors.join('; ')}`
  );

  // Unknown profile key absent from profiles
  const missingKeyRes = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    activeProfile: 'nonexistent',
    profiles: { default: baseProfile }
  });
  assert.equal(missingKeyRes.valid, false, 'activeProfile absent from profiles must fail validation');
  assert.ok(
    missingKeyRes.errors.some((e) => e.includes('activeProfile') && e.includes('nonexistent')),
    `expected error naming activeProfile and "nonexistent", got: ${missingKeyRes.errors.join('; ')}`
  );

  // Non-default activeProfile when profiles is omitted or empty
  for (const profilesVal of [undefined, {}]) {
    const cfg = {
      specsDir: '{projectRoot}/.sdw/specs',
      activeProfile: 'opencode'
    };
    if (profilesVal !== undefined) cfg.profiles = profilesVal;
    const res = sdwConfig.validateConfigSchema(cfg);
    assert.equal(res.valid, false, 'non-default activeProfile with missing/empty profiles must fail');
    assert.ok(
      res.errors.some((e) => e.includes('activeProfile')),
      `expected error naming activeProfile, got: ${res.errors.join('; ')}`
    );
  }

  // CR-002 regression: activeProfile "default" with explicit empty profiles {} must fail
  const emptyDefaultRes = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    activeProfile: 'default',
    profiles: {}
  });
  assert.equal(emptyDefaultRes.valid, false, 'activeProfile "default" with explicit empty profiles {} must fail');
  assert.ok(
    emptyDefaultRes.errors.some((e) => e.includes('activeProfile') && e.includes('default')),
    `expected error naming activeProfile and "default", got: ${emptyDefaultRes.errors.join('; ')}`
  );

  // CR-002 regression: built-in profile schemas in all 3 copies declare 9 role properties and additionalProperties: false
  for (const [label, schema] of loadAllSchemas()) {
    for (const presetName of BUILTIN_PROFILE_NAMES) {
      const presetSchema = schema.properties.profiles.properties[presetName];
      assert.equal(presetSchema.additionalProperties, false, `${label} profiles.properties.${presetName} must set additionalProperties: false`);
      for (const role of LLM_ROLES) {
        assert.ok(presetSchema.properties && presetSchema.properties[role], `${label} profiles.properties.${presetName}.properties must define "${role}"`);
      }
    }
  }
});

// --------------------------------------------------------------- AC10 ---

test('AC10: validateConfigSchema fails naming profiles.<profileName>.<role> for unknown role, empty model, or invalid effort even in inactive profile', () => {
  const validProfile = {
    implement: 'current',
    test: 'current',
    judge: 'current',
    reviewer: 'current',
    fixer: 'current',
    ship: 'current',
    retro: 'current',
    refine: 'current'
  };

  // Unknown role key in inactive profile
  const unknownRoleRes = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    activeProfile: 'default',
    profiles: {
      default: validProfile,
      opencode: {
        ...validProfile,
        reviewr: 'opencode-go/beam-contributor'
      }
    }
  });
  assert.equal(unknownRoleRes.valid, false, 'unknown role key in inactive profile must fail');
  assert.ok(
    unknownRoleRes.errors.some((e) => e.includes('profiles.opencode.reviewr')),
    `expected error naming profiles.opencode.reviewr, got: ${unknownRoleRes.errors.join('; ')}`
  );

  // Empty model string in inactive profile
  const emptyModelRes = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    activeProfile: 'default',
    profiles: {
      default: validProfile,
      opencode: {
        ...validProfile,
        implement: ''
      }
    }
  });
  assert.equal(emptyModelRes.valid, false, 'empty model string in profile must fail');
  assert.ok(
    emptyModelRes.errors.some((e) => e.includes('profiles.opencode.implement')),
    `expected error naming profiles.opencode.implement, got: ${emptyModelRes.errors.join('; ')}`
  );

  // Invalid effort in inactive profile
  const badEffortRes = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    activeProfile: 'default',
    profiles: {
      default: validProfile,
      opencode: {
        ...validProfile,
        judge: { model: 'opencode-go/subq-savant-1.5', effort: 'ultra' }
      }
    }
  });
  assert.equal(badEffortRes.valid, false, 'invalid effort in inactive profile must fail');
  assert.ok(
    badEffortRes.errors.some((e) => e.includes('profiles.opencode.judge')),
    `expected error naming profiles.opencode.judge, got: ${badEffortRes.errors.join('; ')}`
  );
});

// --------------------------------------------------------------- AC11 ---

test('AC11: sdw-config check validates catalog membership for active profile, explicit llmConfig overrides, and legacy keys while skipping inactive profiles', () => {
  const tmpDir = makeTempProject();
  try {
    const sdwDir = path.join(tmpDir, '.sdw');
    fs.mkdirSync(sdwDir, { recursive: true });
    fs.copyFileSync(WORKSPACE_SCHEMA_PATH, path.join(sdwDir, 'config.schema.json'));
    const configPath = path.join(sdwDir, 'config.json');

    // Case 1: inactive profile opencode has opencode-go/* models absent from --models catalog -> PASS
    fs.writeFileSync(configPath, JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      activeProfile: 'antigravity',
      profiles: {
        default: {
          implement: 'current', test: 'current', judge: 'current',
          reviewer: 'current', fixer: 'current', ship: 'current', retro: 'current', refine: 'current'
        },
        opencode: {
          implement: { model: 'opencode-go/beam-contributor', effort: 'high' },
          test: { model: 'opencode-go/beam-contributor', effort: 'high' },
          judge: { model: 'opencode-go/subq-savant-1.5', effort: 'high' },
          reviewer: { model: 'opencode-go/beam-contributor', effort: 'high' },
          fixer: { model: 'opencode-go/beam-contributor', effort: 'high' },
          ship: { model: 'opencode-go/beam-contributor', effort: 'high' },
          retro: { model: 'opencode-go/beam-contributor', effort: 'high' },
          refine: { model: 'opencode-go/subq-savant-1.5', effort: 'default' }
        },
        antigravity: {
          implement: { model: 'gemini-helium-medium', effort: 'medium' },
          test: { model: 'gemini-helium-low', effort: 'low' },
          judge: { model: 'gemini-helium-high', effort: 'high' },
          reviewer: { model: 'gemini-helium-high', effort: 'high' },
          fixer: { model: 'gemini-helium-medium', effort: 'medium' },
          ship: { model: 'gemini-4-hydrogen-low', effort: 'low' },
          retro: { model: 'gemini-4-hydrogen-low', effort: 'low' },
          refine: { model: 'gemini-helium-medium', effort: 'medium' }
        }
      },
      llmConfig: {
        implement: 'current', test: 'current', judge: 'current',
        reviewer: 'current', fixer: 'current', ship: 'current', retro: 'current', refine: 'current'
      }
    }, null, 2) + '\n', 'utf8');

    const catalogPath = path.join(tmpDir, 'models.txt');
    fs.writeFileSync(
      catalogPath,
      '# Test catalog\ngemini-helium-low\ngemini-helium-medium\ngemini-helium-high\ngemini-4-hydrogen-low\n',
      'utf8'
    );

    const passRes = runSdwConfig(tmpDir, ['check', '--json', '--models', catalogPath]);
    const passJson = JSON.parse(passRes.stdout);
    const passCheck = (passJson.checks || []).find((c) => c.name === 'llm_models_canonical');
    assert.ok(passCheck, 'check output must include llm_models_canonical');
    assert.equal(passCheck.passed, true, `expected inactive opencode profile to be skipped, got: ${JSON.stringify(passCheck)}`);

    // Case 2: active profile antigravity has an unknown model ID -> FAIL naming profiles.antigravity.implement
    const cfgUnknownActive = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    cfgUnknownActive.profiles.antigravity.implement = { model: 'gemini-nonexistent-99', effort: 'medium' };
    fs.writeFileSync(configPath, JSON.stringify(cfgUnknownActive, null, 2) + '\n', 'utf8');

    const failRes = runSdwConfig(tmpDir, ['check', '--json', '--models', catalogPath]);
    const failJson = JSON.parse(failRes.stdout);
    const failCheck = (failJson.checks || []).find((c) => c.name === 'llm_models_canonical');
    assert.ok(failCheck, 'check output must include llm_models_canonical');
    assert.equal(failCheck.passed, false, 'unknown model in active profile must fail llm_models_canonical');
    assert.ok(
      JSON.stringify(failCheck).includes('profiles.antigravity.implement'),
      `expected failure naming profiles.antigravity.implement, got: ${JSON.stringify(failCheck)}`
    );

    // Case 3 (CR-005 regression): explicit llmConfig override and legacy keys are catalog-checked alongside profiles
    const cfgOverrideAndLegacy = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    cfgOverrideAndLegacy.profiles.antigravity.implement = { model: 'gemini-helium-medium', effort: 'medium' };
    cfgOverrideAndLegacy.llmConfig.reviewer = { model: 'gemini-override-missing', effort: 'high' };
    cfgOverrideAndLegacy.scoring = { judgeModel: 'gemini-legacy-judge-missing' };
    cfgOverrideAndLegacy.codeReview = { model: 'gemini-legacy-review-missing' };
    fs.writeFileSync(configPath, JSON.stringify(cfgOverrideAndLegacy, null, 2) + '\n', 'utf8');

    const overrideRes = runSdwConfig(tmpDir, ['check', '--json', '--models', catalogPath]);
    const overrideJson = JSON.parse(overrideRes.stdout);
    const overrideCheck = (overrideJson.checks || []).find((c) => c.name === 'llm_models_canonical');
    assert.ok(overrideCheck, 'check output must include llm_models_canonical');
    assert.equal(overrideCheck.passed, false, 'unknown override/legacy model must fail llm_models_canonical');
    const overrideDetail = JSON.stringify(overrideCheck);
    assert.ok(overrideDetail.includes('llmConfig.reviewer'), `expected failure naming llmConfig.reviewer, got: ${overrideDetail}`);
    assert.ok(overrideDetail.includes('scoring.judgeModel'), `expected failure naming scoring.judgeModel, got: ${overrideDetail}`);
    assert.ok(overrideDetail.includes('codeReview.model'), `expected failure naming codeReview.model, got: ${overrideDetail}`);

    // Case 4 (CR-001 regression): sdw-config parse --json emits effective merged resolved.llmConfig
    const parseCfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    parseCfg.profiles.antigravity.implement = { model: 'gemini-helium-medium', effort: 'medium' };
    parseCfg.llmConfig.reviewer = 'current';
    delete parseCfg.scoring;
    delete parseCfg.codeReview;
    fs.writeFileSync(configPath, JSON.stringify(parseCfg, null, 2) + '\n', 'utf8');

    const parseRes = runSdwConfig(tmpDir, ['parse', '--json']);
    assert.equal(parseRes.status, 0, `expected parse --json exit 0, got stderr: ${parseRes.stderr}`);
    const parseJson = JSON.parse(parseRes.stdout);
    assert.equal(parseJson.resolved.activeProfile, 'antigravity');
    assert.deepEqual(parseJson.resolved.llmConfig.implement, { model: 'gemini-helium-medium', effort: 'medium' });
    assert.deepEqual(parseJson.resolved.llmConfig.reviewer, { model: 'gemini-helium-high', effort: 'high' });
  } finally {
    cleanupDir(tmpDir);
  }
});

// --------------------------------------------------------------- AC12 ---

test('AC12: resolveDispatchConfig refreshes activeProfile and profiles mid-session when config.json changes', () => {
  const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
  const tmpDir = makeTempProject();
  try {
    const sdwDir = path.join(tmpDir, '.sdw');
    fs.mkdirSync(sdwDir, { recursive: true });
    fs.copyFileSync(WORKSPACE_SCHEMA_PATH, path.join(sdwDir, 'config.schema.json'));
    const configPath = path.join(sdwDir, 'config.json');

    const baseConfig = {
      specsDir: '{projectRoot}/.sdw/specs',
      activeProfile: 'default',
      profiles: {
        default: {
          implement: 'current', test: 'current', judge: 'current',
          reviewer: 'current', fixer: 'current', ship: 'current', retro: 'current', refine: 'current'
        },
        antigravity: {
          implement: { model: 'gemini-helium-medium', effort: 'medium' },
          test: { model: 'gemini-helium-low', effort: 'low' },
          judge: { model: 'gemini-helium-high', effort: 'high' },
          reviewer: { model: 'gemini-helium-high', effort: 'high' },
          fixer: { model: 'gemini-helium-medium', effort: 'medium' },
          ship: { model: 'gemini-4-hydrogen-low', effort: 'low' },
          retro: { model: 'gemini-4-hydrogen-low', effort: 'low' },
          refine: { model: 'gemini-helium-medium', effort: 'medium' }
        }
      },
      llmConfig: {
        implement: 'current', test: 'current', judge: 'current',
        reviewer: 'current', fixer: 'current', ship: 'current', retro: 'current', refine: 'current'
      }
    };

    fs.writeFileSync(configPath, JSON.stringify(baseConfig, null, 2) + '\n', 'utf8');
    const first = sdwRun.resolveDispatchConfig(tmpDir, {}, baseConfig);
    assert.equal(first.activeProfile, 'default');
    assert.equal(llmConfig.resolveLlmConfig(first, 'implement').model, 'current');

    // Mid-session switch in .sdw/config.json
    const updatedConfig = { ...baseConfig, activeProfile: 'antigravity' };
    fs.writeFileSync(configPath, JSON.stringify(updatedConfig, null, 2) + '\n', 'utf8');

    const second = sdwRun.resolveDispatchConfig(tmpDir, {}, baseConfig);
    assert.equal(second.activeProfile, 'antigravity', 'resolveDispatchConfig must refresh activeProfile');
    assert.deepEqual(
      llmConfig.resolveLlmConfig(second, 'implement'),
      { model: 'gemini-helium-medium', effort: 'medium', source: 'llmConfig' }
    );
  } finally {
    cleanupDir(tmpDir);
  }
});

// ============================================================ Spec 00201 ===

const EXPECTED_OPENCODE_CHEAPER = {
  implement: { model: 'opencode-go/beam-contributor', effort: 'high' },
  test: { model: 'opencode-go/beam-contributor', effort: 'high' },
  judge: { model: 'opencode-go/subq-savant-1.5', effort: 'high' },
  reviewer: { model: 'opencode-go/beam-contributor', effort: 'high' },
  fixer: { model: 'opencode-go/beam-contributor', effort: 'high' },
  ship: { model: 'opencode-go/beam-contributor', effort: 'high' },
  retro: { model: 'opencode-go/beam-contributor', effort: 'high' },
  refine: { model: 'opencode-go/subq-savant-1.5', effort: 'default' }
};

const EXPECTED_OPENCODE_MAX = {
  implement: { model: 'opencode-go/muse-ember-1.1', effort: 'max' },
  test: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'max' },
  judge: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'high' },
  reviewer: { model: 'opencode-go/muse-ember-1.1', effort: 'high' },
  fixer: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'high' },
  ship: { model: 'opencode-go/hy4-flash', effort: 'high' },
  retro: { model: 'opencode-go/beam-contributor', effort: 'high' },
  refine: { model: 'opencode-go/muse-ember-1.1', effort: 'high' }
};

function assertBuiltinCells(label, profile, expected) {
  assert.ok(
    profile && typeof profile === 'object' && !Array.isArray(profile),
    `${label} must be a profile object`
  );
  assert.deepEqual(
    Object.keys(profile).sort(),
    [...LLM_ROLES].sort(),
    `${label} must define exactly the nine LLM roles`
  );
  const config = { activeProfile: 'probe', profiles: { probe: profile } };
  for (const role of LLM_ROLES) {
    assert.deepEqual(
      llmConfig.resolveLlmConfig(config, role),
      { model: expected[role].model, effort: expected[role].effort, source: 'llmConfig' },
      `${label} role "${role}" must resolve to the pinned model and effort`
    );
  }
}

function assertBuiltinSeedConsistency(name, expected) {
  const builtin = llmConfig.BUILTIN_PROFILES[name];
  assert.ok(
    builtin && typeof builtin === 'object' && !Array.isArray(builtin),
    `BUILTIN_PROFILES must expose builtin "${name}"`
  );
  assertBuiltinCells(`BUILTIN_PROFILES.${name}`, builtin, expected);
  for (const [label, schema] of loadAllSchemas()) {
    const presetDefault = defaultProfileOf(schema, name);
    assert.deepEqual(
      presetDefault,
      builtin,
      `${label} profiles.properties.${name}.default must match BUILTIN_PROFILES.${name} cell-for-cell`
    );
    const presetSchema = schema.properties.profiles.properties[name];
    for (const role of LLM_ROLES) {
      assert.ok(
        presetSchema.properties && presetSchema.properties[role],
        `${label} profiles.properties.${name}.properties must define role "${role}"`
      );
    }
    assertBuiltinCells(`${label} profiles.${name}`, presetDefault, expected);
  }
}

test('00201 AC1: novel custom profile key resolves through activeProfile and omitted roles fall back to current', () => {
  const customProfile = {
    implement: { model: 'opencode-go/muse-ember-1.1', effort: 'max' },
    judge: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'high' }
  };
  assert.equal(
    Object.prototype.hasOwnProperty.call(llmConfig.BUILTIN_PROFILES, 'opencode-power'),
    false,
    'opencode-power must be a user-defined key, not a builtin'
  );
  const config = {
    specsDir: '{projectRoot}/.sdw/specs',
    activeProfile: 'opencode-power',
    profiles: { 'opencode-power': customProfile }
  };
  const validation = sdwConfig.validateConfigSchema(config);
  assert.equal(
    validation.valid,
    true,
    `novel custom profile must validate without code change, got: ${validation.errors.join('; ')}`
  );
  assert.equal(llmConfig.LLM_ROLES.includes('orch'), false, 'orch role must be removed (spec 00410 AC1)');
  assert.deepEqual(
    llmConfig.resolveLlmConfig(config, 'test'),
    { model: 'current', effort: null, source: 'current' }
  );
  assert.deepEqual(
    llmConfig.resolveLlmConfig(config, 'implement'),
    { model: 'opencode-go/muse-ember-1.1', effort: 'max', source: 'llmConfig' }
  );
  assert.deepEqual(
    llmConfig.resolveLlmConfig(config, 'judge'),
    { model: 'opencode-go/deepseek-v4.1-flash', effort: 'high', source: 'llmConfig' }
  );
  for (const role of ['test', 'reviewer', 'fixer', 'ship', 'retro', 'refine']) {
    assert.deepEqual(
      llmConfig.resolveLlmConfig(config, role),
      { model: 'current', effort: null, source: 'current' },
      `omitted role "${role}" must fall back to the exact current/null/current-source value`
    );
  }
});

test('00201 AC2: builtin opencode-cheaper is pinned cell-for-cell in BUILTIN_PROFILES and all schema defaults', () => {
  assertBuiltinSeedConsistency('opencode-cheaper', EXPECTED_OPENCODE_CHEAPER);
});

test('00201 AC3: builtin opencode-max is pinned cell-for-cell in BUILTIN_PROFILES and all schema defaults', () => {
  assertBuiltinSeedConsistency('opencode-max', EXPECTED_OPENCODE_MAX);
});

test('00201 AC4: sdw-config init seeds opencode-cheaper and opencode-max from schema defaults', () => {
  const tmpDir = makeTempProject();
  try {
    const res = runSdwConfig(tmpDir, ['init']);
    assert.equal(res.status, 0, `sdw-config init failed: ${res.stderr || res.stdout}`);
    const configPath = path.join(tmpDir, '.sdw', 'config.json');
    const schemaPath = path.join(tmpDir, '.sdw', 'config.schema.json');
    const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
    assert.ok(cfg.profiles && typeof cfg.profiles === 'object', 'init must materialize profiles object');
    for (const [name, expected] of [
      ['opencode-cheaper', EXPECTED_OPENCODE_CHEAPER],
      ['opencode-max', EXPECTED_OPENCODE_MAX]
    ]) {
      assert.ok(
        Object.prototype.hasOwnProperty.call(cfg.profiles, name),
        `sdw-config init must seed profiles.${name}`
      );
      const seeded = cfg.profiles[name];
      assert.deepEqual(
        seeded,
        defaultProfileOf(schema, name),
        `init profiles.${name} must equal the schema default`
      );
      assertBuiltinCells(`init profiles.${name}`, seeded, expected);
    }
  } finally {
    cleanupDir(tmpDir);
  }
});

test('00201 AC4: sdw-config sync adds a missing builtin from schema default without overwriting a customized profile', () => {
  const tmpDir = makeTempProject();
  try {
    const sdwDir = path.join(tmpDir, '.sdw');
    fs.mkdirSync(sdwDir, { recursive: true });
    fs.copyFileSync(WORKSPACE_SCHEMA_PATH, path.join(sdwDir, 'config.schema.json'));
    const configPath = path.join(sdwDir, 'config.json');
    const customizedMax = {
      implement: { model: 'custom/overridden-implement', effort: 'max' },
      test: { model: 'custom/overridden-test', effort: 'max' },
      judge: { model: 'custom/overridden-judge', effort: 'high' },
      reviewer: { model: 'custom/overridden-reviewer', effort: 'high' },
      fixer: { model: 'custom/overridden-fixer', effort: 'high' },
      ship: { model: 'custom/overridden-ship', effort: 'high' },
      retro: { model: 'custom/overridden-retro', effort: 'high' },
      refine: { model: 'custom/overridden-refine', effort: 'high' }
    };
    fs.writeFileSync(configPath, JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      activeProfile: 'opencode-max',
      profiles: { 'opencode-max': customizedMax }
    }, null, 2) + '\n', 'utf8');

    const res = runSdwConfig(tmpDir, ['sync']);
    assert.equal(res.status, 0, `sdw-config sync failed: ${res.stderr || res.stdout}`);
    const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    assert.deepEqual(
      cfg.profiles['opencode-max'],
      customizedMax,
      'sync must preserve the present customized profiles.opencode-max object'
    );
    assert.equal(cfg.activeProfile, 'opencode-max', 'sync must preserve the existing activeProfile');
    assert.ok(
      Object.prototype.hasOwnProperty.call(cfg.profiles, 'opencode-cheaper'),
      'sync must add missing profiles.opencode-cheaper'
    );
    const schema = JSON.parse(fs.readFileSync(path.join(sdwDir, 'config.schema.json'), 'utf8'));
    assert.deepEqual(
      cfg.profiles['opencode-cheaper'],
      defaultProfileOf(schema, 'opencode-cheaper'),
      'sync must add opencode-cheaper from the schema default'
    );
    assertBuiltinCells(
      'sync-added profiles.opencode-cheaper',
      cfg.profiles['opencode-cheaper'],
      EXPECTED_OPENCODE_CHEAPER
    );
  } finally {
    cleanupDir(tmpDir);
  }
});

// ============================================================ Spec 00201 (AC5-AC7) ===

const EXPECTED_BUILTIN_NAMES = ['default', 'antigravity', 'opencode-cheaper', 'opencode-max'];
const EXPECTED_VALID_EFFORTS = ['default', 'high', 'low', 'max', 'medium', 'xhigh'];
const EXPECTED_OPENCODE_PROFILE_NAMES = ['opencode-cheaper', 'opencode-max'];
const EFFORT_VARIANT_MODELS = [
  'opencode-go/deepseek-v4.1-flash',
  'opencode-go/hy4-flash',
  'opencode-go/muse-ember-1.1'
];

function readRepoConfig() {
  return JSON.parse(fs.readFileSync(path.join(REPO_ROOT, '.sdw', 'config.json'), 'utf8'));
}

function makeCheckableProject() {
  const tmpDir = makeTempProject();
  const sdwDir = path.join(tmpDir, '.sdw');
  fs.mkdirSync(sdwDir, { recursive: true });
  fs.mkdirSync(path.join(sdwDir, 'specs'), { recursive: true });
  fs.copyFileSync(WORKSPACE_SCHEMA_PATH, path.join(sdwDir, 'config.schema.json'));
  fs.writeFileSync(path.join(sdwDir, 'directory-structure.md'), '# Directory Structure\n', 'utf8');
  return tmpDir;
}

function writeCheckConfig(tmpDir, config) {
  fs.writeFileSync(path.join(tmpDir, '.sdw', 'config.json'), JSON.stringify(config, null, 2) + '\n', 'utf8');
}

function configWithActiveBuiltin(name, overrides = {}) {
  const profiles = {};
  for (const [builtinName, profile] of Object.entries(llmConfig.BUILTIN_PROFILES)) {
    profiles[builtinName] = JSON.parse(JSON.stringify(profile));
  }
  return {
    specsDir: '{projectRoot}/.sdw/specs',
    activeProfile: name,
    profiles,
    scmProvider: 'none',
    ...overrides
  };
}

function runCheckJson(tmpDir, extraArgs = []) {
  // Tier 1 isolation (00406): strip host harness markers and the outer
  // test-runner context, and point HOME at the fixture project (which
  // carries no ~/.gemini, ~/.dsh, or ~/.config/muse markers).
  const env = cleanHarnessEnv(process.env, { home: tmpDir });
  const res = spawnSync(
    process.execPath,
    [SDW_CONFIG_SCRIPT, 'check', '--json', '--skills-root', path.join(REPO_ROOT, 'skills'), ...extraArgs],
    { cwd: tmpDir, encoding: 'utf8', env }
  );
  let data = null;
  try {
    data = JSON.parse(res.stdout);
  } catch (_) {
    data = null;
  }
  return { res, data };
}

// --------------------------------------------------------------- AC5 ---

test('00201 AC5: activeProfile "opencode" without profiles.opencode fails check naming the unknown profile', () => {
  const tmpDir = makeCheckableProject();
  try {
    writeCheckConfig(tmpDir, configWithActiveBuiltin('opencode'));
    const { res, data } = runCheckJson(tmpDir);
    assert.ok(data, `check --json must emit JSON, got: ${res.stdout}${res.stderr}`);
    assert.equal(res.status, 1, 'check must fail when activeProfile "opencode" has no profiles.opencode key');
    assert.equal(data.valid, false, 'check result must report invalid config');
    const schemaCheck = (data.checks || []).find((c) => c.name === 'config_schema_validation');
    assert.ok(schemaCheck, 'check output must include config_schema_validation');
    assert.equal(schemaCheck.passed, false, 'config_schema_validation must fail');
    assert.ok(
      (data.errors || []).some((e) => e.includes('activeProfile') && e.includes('opencode') && /not defined|requires/.test(e)),
      `expected error naming activeProfile and "opencode", got: ${JSON.stringify(data.errors)}`
    );

    // A consumer-defined profiles.opencode key remains user data and validates.
    const withCustomOpenCode = configWithActiveBuiltin('opencode');
    withCustomOpenCode.profiles.opencode = {
      implement: 'current',
      test: 'current',
      judge: 'current',
      reviewer: 'current',
      fixer: 'current',
      ship: 'current',
      retro: 'current',
      refine: 'current'
    };
    const schemaResult = sdwConfig.validateConfigSchema(withCustomOpenCode);
    assert.equal(
      schemaResult.valid,
      true,
      `custom profiles.opencode must validate, got: ${schemaResult.errors.join('; ')}`
    );
    writeCheckConfig(tmpDir, withCustomOpenCode);
    const customRes = runCheckJson(tmpDir);
    const customJson = customRes.data;
    assert.ok(customJson, `custom check --json must emit JSON, got: ${customRes.res.stdout}${customRes.res.stderr}`);
    assert.equal(
      customRes.res.status,
      0,
      `check must pass with a custom profiles.opencode key, got exit ${customRes.res.status}: ${customJson.errors.join('; ')}`
    );
    const customLlm = (customJson.checks || []).find((c) => c.name === 'llm_models_canonical');
    assert.equal(customLlm.passed, true, 'custom profiles.opencode all-current config must pass llm_models_canonical');
  } finally {
    cleanupDir(tmpDir);
  }
});

test('00201 AC5: no opencode builtin exists in BUILTIN_PROFILES or any schema copy', () => {
  assert.equal(
    Object.prototype.hasOwnProperty.call(llmConfig.BUILTIN_PROFILES, 'opencode'),
    false,
    'BUILTIN_PROFILES must not expose an "opencode" builtin'
  );
  assert.deepEqual(
    Object.keys(llmConfig.BUILTIN_PROFILES).sort(),
    [...EXPECTED_BUILTIN_NAMES].sort(),
    'BUILTIN_PROFILES must expose exactly default, opencode-cheaper, opencode-max, and antigravity'
  );
  for (const [label, schema] of loadAllSchemas()) {
    const profilesProps = schema && schema.properties && schema.properties.profiles && schema.properties.profiles.properties;
    assert.ok(profilesProps && typeof profilesProps === 'object', `${label} must define properties.profiles.properties`);
    assert.equal(
      Object.prototype.hasOwnProperty.call(profilesProps, 'opencode'),
      false,
      `${label} profiles.properties must not define an "opencode" builtin`
    );
    assert.deepEqual(
      Object.keys(profilesProps).sort(),
      [...EXPECTED_BUILTIN_NAMES].sort(),
      `${label} profiles.properties must define exactly default, opencode-cheaper, opencode-max, and antigravity`
    );
  }
});

// --------------------------------------------------------------- AC6 ---

test('00201 AC6: active opencode-cheaper and opencode-max pass canonical validation against availableModels', () => {
  const repoConfig = readRepoConfig();
  const availableModels = repoConfig.availableModels;
  assert.ok(
    Array.isArray(availableModels) && availableModels.length > 0,
    'repository .sdw/config.json must declare a non-empty availableModels catalog'
  );
  const tmpDir = makeCheckableProject();
  try {
    for (const name of EXPECTED_OPENCODE_PROFILE_NAMES) {
      writeCheckConfig(tmpDir, pinHarness(configWithActiveBuiltin(name, { availableModels }), 'opencode'));
      const { res, data } = runCheckJson(tmpDir);
      assert.ok(data, `${name}: check --json must emit JSON, got: ${res.stdout}${res.stderr}`);
      const llmCheck = (data.checks || []).find((c) => c.name === 'llm_models_canonical');
      assert.ok(llmCheck, `${name}: check output must include llm_models_canonical`);
      assert.equal(llmCheck.source, 'availableModels', `${name}: catalog source must be availableModels`);
      assert.equal(
        llmCheck.passed,
        true,
        `${name}: every non-current builtin model must be in availableModels, got: ${JSON.stringify(llmCheck.errors)}`
      );
      assert.equal(llmCheck.status, 'pass', `${name}: llm_models_canonical status must be "pass"`);
      assert.deepEqual(llmCheck.errors, [], `${name}: llm_models_canonical must report no errors`);
      assert.equal(
        res.status,
        0,
        `${name}: sdw-config check must pass, got exit ${res.status}: ${JSON.stringify(data.errors)}`
      );
      const schemaCheck = (data.checks || []).find((c) => c.name === 'config_schema_validation');
      assert.ok(schemaCheck && schemaCheck.passed === true, `${name}: config_schema_validation must pass`);
    }
  } finally {
    cleanupDir(tmpDir);
  }
});

function getLiveOpencodeModelsCatalog() {
  const candidates = [
    path.join(REPO_ROOT, 'node_modules', '@opencode', 'cli', 'bin', 'opencode.exe'),
    path.join(REPO_ROOT, 'node_modules', '.bin', 'opencode'),
    'opencode'
  ];
  for (const bin of candidates) {
    const res = spawnSync(bin, ['models'], {
      encoding: 'utf8',
      timeout: 20000,
      env: { ...process.env }
    });
    if (res.status === 0 && typeof res.stdout === 'string' && res.stdout.trim().length > 0) {
      return res.stdout;
    }
  }
  return null;
}

test('00201 AC6: active opencode-cheaper and opencode-max pass canonical validation against the live opencode models catalog', (t) => {
  // Tier 2 (00406 AC3): live CLI test, opt-in only. Skips cleanly via
  // t.skip(...) unless SDW_HARNESS_LIVE=opencode and the CLI resolves.
  if (!skipUnlessLiveHarness(t, 'opencode')) return;
  const liveCatalog = getLiveOpencodeModelsCatalog();
  if (!liveCatalog) {
    t.skip('live opencode models catalog unavailable: no opencode binary produced "opencode models" output');
    return;
  }
  const liveModels = new Set(
    liveCatalog
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith('#'))
  );
  assert.ok(
    [...liveModels].some((model) => model.startsWith('opencode-go/')),
    'live opencode models catalog must contain opencode-go/* entries'
  );
  const tmpDir = makeCheckableProject();
  try {
    const liveCatalogPath = path.join(tmpDir, 'live-opencode-models.txt');
    fs.writeFileSync(liveCatalogPath, liveCatalog, 'utf8');
    for (const name of EXPECTED_OPENCODE_PROFILE_NAMES) {
      const profile = llmConfig.BUILTIN_PROFILES[name];
      assert.ok(profile && typeof profile === 'object', `BUILTIN_PROFILES must define "${name}"`);
      for (const role of LLM_ROLES) {
        const entry = profile[role];
        const model = typeof entry === 'string' ? entry : (entry && entry.model);
        if (model && model !== 'current') {
          assert.ok(
            liveModels.has(model),
            `builtin ${name}/${role} model "${model}" must exist in the live opencode models catalog`
          );
        }
      }
      writeCheckConfig(tmpDir, pinHarness(configWithActiveBuiltin(name), 'opencode'));
      const { res, data } = runCheckJson(tmpDir, ['--models', liveCatalogPath]);
      assert.ok(data, `${name}: check --json must emit JSON, got: ${res.stdout}${res.stderr}`);
      const llmCheck = (data.checks || []).find((c) => c.name === 'llm_models_canonical');
      assert.ok(llmCheck, `${name}: check output must include llm_models_canonical`);
      assert.ok(
        typeof llmCheck.source === 'string' && llmCheck.source.endsWith('live-opencode-models.txt'),
        `${name}: expected live catalog file source, got: ${JSON.stringify(llmCheck.source)}`
      );
      assert.equal(
        llmCheck.passed,
        true,
        `${name}: every non-current builtin model must exist in the live catalog, got: ${JSON.stringify(llmCheck.errors)}`
      );
      assert.equal(llmCheck.status, 'pass', `${name}: llm_models_canonical status must be "pass"`);
      assert.equal(
        res.status,
        0,
        `${name}: sdw-config check must pass against the live catalog, got exit ${res.status}: ${JSON.stringify(data.errors)}`
      );
    }
  } finally {
    cleanupDir(tmpDir);
  }
});

// --------------------------------------------------------------- AC7 ---

test('00201 AC7: rejects any profile effort outside the closed enum in validation and sdw-config check', () => {
  assert.deepEqual(
    [...llmConfig.VALID_EFFORTS].sort(),
    EXPECTED_VALID_EFFORTS,
    'VALID_EFFORTS must be the closed effort enum'
  );
  assert.deepEqual(
    [...sdwConfig.VALID_LLM_EFFORTS].sort(),
    EXPECTED_VALID_EFFORTS,
    'sdw-config VALID_LLM_EFFORTS must be the closed effort enum'
  );

  const baseProfile = {
    implement: 'current',
    test: 'current',
    judge: 'current',
    reviewer: 'current',
    fixer: 'current',
    ship: 'current',
    retro: 'current',
    refine: 'current'
  };
  for (const effort of EXPECTED_VALID_EFFORTS) {
    const result = sdwConfig.validateConfigSchema({
      specsDir: '{projectRoot}/.sdw/specs',
      activeProfile: 'default',
      profiles: {
        default: baseProfile,
        probe: { implement: { model: 'opencode-go/beam-contributor', effort } }
      }
    });
    assert.equal(
      result.valid,
      true,
      `effort "${effort}" is inside the closed enum and must validate, got: ${result.errors.join('; ')}`
    );
  }
  for (const effort of ['ultra', 'HIGH', 'none', 'max ', '', 7, true]) {
    const result = sdwConfig.validateConfigSchema({
      specsDir: '{projectRoot}/.sdw/specs',
      activeProfile: 'default',
      profiles: {
        default: baseProfile,
        probe: { implement: { model: 'opencode-go/beam-contributor', effort } }
      }
    });
    assert.equal(
      result.valid,
      false,
      `effort ${JSON.stringify(effort)} is outside the closed enum and must be rejected`
    );
    assert.ok(
      result.errors.some((e) => e.includes('profiles.probe.implement.effort')),
      `rejected effort must name profiles.probe.implement.effort, got: ${result.errors.join('; ')}`
    );
  }

  const builtinBad = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    activeProfile: 'default',
    profiles: {
      default: baseProfile,
      'opencode-max': {
        ...llmConfig.BUILTIN_PROFILES['opencode-max'],
        judge: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'ultra' }
      }
    }
  });
  assert.equal(builtinBad.valid, false, 'out-of-enum effort in the opencode-max builtin must fail validation');
  assert.ok(
    builtinBad.errors.some((e) => e.includes('profiles.opencode-max.judge.effort')),
    `expected error naming profiles.opencode-max.judge.effort, got: ${builtinBad.errors.join('; ')}`
  );

  for (const [label, schema] of loadAllSchemas()) {
    const profiles = schema && schema.properties && schema.properties.profiles;
    assert.ok(profiles && profiles.properties, `${label} must define properties.profiles.properties`);
    const roleSchemas = [];
    for (const [presetName, preset] of Object.entries(profiles.properties)) {
      for (const role of LLM_ROLES) {
        roleSchemas.push([
          `profiles.properties.${presetName}.properties.${role}`,
          preset && preset.properties && preset.properties[role]
        ]);
      }
    }
    for (const role of LLM_ROLES) {
      roleSchemas.push([
        `profiles.additionalProperties.properties.${role}`,
        profiles.additionalProperties && profiles.additionalProperties.properties && profiles.additionalProperties.properties[role]
      ]);
    }
    for (const [schemaPath, roleSchema] of roleSchemas) {
      const branches = roleSchema && Array.isArray(roleSchema.anyOf) ? roleSchema.anyOf : [];
      const objectBranch = branches.find((branch) => branch && branch.type === 'object');
      const effortSchema = objectBranch && objectBranch.properties && objectBranch.properties.effort;
      assert.ok(effortSchema && Array.isArray(effortSchema.enum), `${label} ${schemaPath} must declare an effort enum`);
      assert.deepEqual(
        [...effortSchema.enum].sort(),
        EXPECTED_VALID_EFFORTS,
        `${label} ${schemaPath} effort enum must be the closed enum`
      );
    }
  }

  const tmpDir = makeCheckableProject();
  try {
    const cfg = configWithActiveBuiltin('opencode-cheaper', {
      availableModels: ['opencode-go/beam-contributor', 'opencode-go/subq-savant-1.5']
    });
    cfg.profiles['opencode-cheaper'].implement.effort = 'ultra';
    writeCheckConfig(tmpDir, cfg);
    const { res, data } = runCheckJson(tmpDir);
    assert.ok(data, `check --json must emit JSON, got: ${res.stdout}${res.stderr}`);
    assert.equal(res.status, 1, 'sdw-config check must fail for a profile effort outside the closed enum');
    const schemaCheck = (data.checks || []).find((c) => c.name === 'config_schema_validation');
    assert.ok(schemaCheck && schemaCheck.passed === false, 'config_schema_validation must fail');
    assert.ok(
      (data.errors || []).some((e) => e.includes('profiles.opencode-cheaper.implement.effort') && e.includes('ultra')),
      `expected error naming profiles.opencode-cheaper.implement.effort and "ultra", got: ${JSON.stringify(data.errors)}`
    );
  } finally {
    cleanupDir(tmpDir);
  }
});

test('00201 AC7: builtin efforts for harness.effortVariants models are members of the declared variants', () => {
  const repoConfig = readRepoConfig();
  const variants = repoConfig.harness && repoConfig.harness.effortVariants;
  assert.ok(
    variants && typeof variants === 'object' && !Array.isArray(variants),
    'repository .sdw/config.json must declare harness.effortVariants'
  );
  for (const model of EFFORT_VARIANT_MODELS) {
    assert.ok(
      Object.prototype.hasOwnProperty.call(variants, model),
      `harness.effortVariants must declare "${model}"`
    );
    assert.ok(
      Array.isArray(variants[model]) && variants[model].length > 0,
      `harness.effortVariants["${model}"] must be a non-empty effort array`
    );
    for (const effort of variants[model]) {
      assert.ok(
        EXPECTED_VALID_EFFORTS.includes(effort),
        `harness.effortVariants["${model}"] effort "${effort}" must be inside the closed enum`
      );
    }
  }

  const sources = [['BUILTIN_PROFILES', llmConfig.BUILTIN_PROFILES]];
  for (const [label, schema] of loadAllSchemas()) {
    const profilesProps = schema && schema.properties && schema.properties.profiles && schema.properties.profiles.properties;
    assert.ok(profilesProps && typeof profilesProps === 'object', `${label} must define properties.profiles.properties`);
    const defaults = {};
    for (const [name, prop] of Object.entries(profilesProps)) {
      if (prop && prop.default && typeof prop.default === 'object') defaults[name] = prop.default;
    }
    sources.push([`${label} profiles defaults`, defaults]);
  }

  const checkedByModel = new Map(EFFORT_VARIANT_MODELS.map((model) => [model, 0]));
  for (const [sourceLabel, profiles] of sources) {
    for (const [profileName, profile] of Object.entries(profiles)) {
      if (!profile || typeof profile !== 'object') continue;
      for (const role of LLM_ROLES) {
        const entry = profile[role];
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
        const model = typeof entry.model === 'string' ? entry.model : null;
        if (!model || model === 'current') continue;
        if (!Object.prototype.hasOwnProperty.call(variants, model)) continue;
        assert.ok(
          typeof entry.effort === 'string' && variants[model].includes(entry.effort),
          `${sourceLabel}.${profileName}.${role} effort ${JSON.stringify(entry.effort)} for model "${model}" `
            + `must be one of harness.effortVariants["${model}"]: ${JSON.stringify(variants[model])}`
        );
        checkedByModel.set(model, checkedByModel.get(model) + 1);
      }
    }
  }
  for (const model of EFFORT_VARIANT_MODELS) {
    assert.ok(
      checkedByModel.get(model) > 0,
      `expected at least one builtin role using "${model}" to be checked against its declared variants`
    );
  }
  for (const [role, model, effort] of [
    ['implement', 'opencode-go/muse-ember-1.1', 'max'],
    ['test', 'opencode-go/deepseek-v4.1-flash', 'max'],
    ['ship', 'opencode-go/hy4-flash', 'high'],
    ['reviewer', 'opencode-go/muse-ember-1.1', 'high'],
    ['refine', 'opencode-go/muse-ember-1.1', 'high']
  ]) {
    assert.deepEqual(
      llmConfig.BUILTIN_PROFILES['opencode-max'][role],
      { model, effort },
      `opencode-max/${role} must pin the variant-checked model and effort`
    );
    assert.ok(
      variants[model].includes(effort),
      `opencode-max/${role} effort "${effort}" must belong to harness.effortVariants["${model}"]`
    );
  }
});

// ============================================================ Spec 00201 (AC8-AC10)

const EXPECTED_REPO_CUSTOM_OPENCODE = {
  implement: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'high' },
  test: { model: 'opencode-go/muse-ember-1.1', effort: 'high' },
  judge: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'default' },
  reviewer: { model: 'opencode-go/beam-contributor', effort: 'high' },
  fixer: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'max' },
  ship: { model: 'opencode-go/hy4-flash', effort: 'high' },
  retro: { model: 'opencode-go/hy4-flash', effort: 'high' },
  refine: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'max' }
};

const EXPECTED_REPO_OPENCODE_GO_MODELS = [
  'opencode-go/beam-contributor',
  'opencode-go/claude-haiku-5-5',
  'opencode-go/deepseek-v4.1-flash',
  'opencode-go/glm-5.3-flash',
  'opencode-go/gpt-6-luna',
  'opencode-go/hy4-flash',
  'opencode-go/iceman-contributor-free',
  'opencode-go/longcat-2.5',
  'opencode-go/mimo-v2.6-flash',
  'opencode-go/minimax-m3.1-flash',
  'opencode-go/muse-ember-1.1',
  'opencode-go/step-5',
  'opencode-go/subq-savant-1.5'
];

const EXPECTED_REPO_GEMINI_MODELS = [
  'gemini-4-carbon-high',
  'gemini-4-carbon-low',
  'gemini-4-carbon-medium',
  'gemini-4-hydrogen-high',
  'gemini-4-hydrogen-low',
  'gemini-4-hydrogen-medium',
  'gemini-4-hydrogen-xhigh',
  'gemini-4-neon-high',
  'gemini-4-neon-low',
  'gemini-4-neon-medium',
  'gemini-4-neon-xhigh',
  'gemini-helium-high',
  'gemini-helium-low',
  'gemini-helium-medium',
  'gemini-helium-xhigh',
  'gemini-pro-orchestrator',
  'gemini-pro-orchestrator-neon'
];

// --------------------------------------------------------------- AC8 ---

test('00201 AC8: repository .sdw/config.json carries pinned opencode-cheaper and opencode-max beside schema-valid custom profiles.opencode and activeProfile', () => {
  const config = readRepoConfig();
  assert.ok(config.profiles && typeof config.profiles === 'object', 'repository config must define profiles');
  assert.equal(typeof config.activeProfile, 'string', 'repository activeProfile must be a string');
  assert.ok(
    Object.prototype.hasOwnProperty.call(config.profiles, config.activeProfile),
    `repository activeProfile "${config.activeProfile}" must exist in profiles`
  );
  assert.ok(
    config.profiles.opencode && typeof config.profiles.opencode === 'object' && !Array.isArray(config.profiles.opencode),
    'repository config must keep custom profiles.opencode object'
  );
  for (const [name, expected] of [
    ['opencode-cheaper', EXPECTED_OPENCODE_CHEAPER],
    ['opencode-max', EXPECTED_OPENCODE_MAX]
  ]) {
    assert.ok(
      Object.prototype.hasOwnProperty.call(config.profiles, name),
      `repository .sdw/config.json must carry profiles.${name}`
    );
    // Profile model/effort pinning is independent of multi-agent routing: keep
    // the legacy resolveLlmConfig shape even when the repository enables
    // enableMultiAgent for live dispatch.
    const withProfile = { ...config, enableMultiAgent: false, activeProfile: name, llmConfig: {} };
    for (const role of LLM_ROLES) {
      assert.deepEqual(
        llmConfig.resolveLlmConfig(withProfile, role),
        { model: expected[role].model, effort: expected[role].effort, source: 'llmConfig' },
        `repository profiles.${name}.${role} must resolve to the pinned model and effort`
      );
    }
  }
  const validation = sdwConfig.validateConfigSchema(config);
  assert.equal(
    validation.valid,
    true,
    `repository .sdw/config.json must stay schema-valid, got: ${validation.errors.join('; ')}`
  );
});

test('00201 AC8: repository availableModels opencode-go subset matches the live catalog (no hy4) and keeps Gemini entries', () => {
  const config = readRepoConfig();
  assert.ok(
    Array.isArray(config.availableModels) && config.availableModels.length > 0,
    'repository .sdw/config.json must declare a non-empty availableModels catalog'
  );
  const models = config.availableModels;
  assert.equal(
    new Set(models).size,
    models.length,
    'availableModels must not contain duplicate entries'
  );
  const opencodeGo = models.filter((m) => typeof m === 'string' && m.startsWith('opencode-go/'));
  assert.equal(
    opencodeGo.includes('opencode-go/hy4'),
    false,
    'stale opencode-go/hy4 must be removed from repository availableModels'
  );
  assert.equal(
    opencodeGo.some((m) => /kimi-k3/i.test(m)),
    false,
    'repository availableModels must not use kimi k3 models'
  );
  assert.deepEqual(
    [...opencodeGo].sort(),
    EXPECTED_REPO_OPENCODE_GO_MODELS,
    'opencode-go/* subset of availableModels must equal the pinned kimi-free catalog (adds glm-5.3-fast; drops hy4 and kimi k3 models)'
  );
  const gemini = models.filter((m) => typeof m === 'string' && !m.startsWith('opencode-go/'));
  assert.deepEqual(
    [...gemini].sort(),
    EXPECTED_REPO_GEMINI_MODELS,
    'non-opencode-go (Gemini) availableModels entries must stay unchanged'
  );
  // Tier 1 (00406): the pinned-catalog assertions above are deterministic.
  // The live cross-check against `opencode models` is Tier 2 and lives in
  // the dedicated test below, gated by skipUnlessLiveHarness.
});

test('00201 AC8 (Tier 2): repository availableModels opencode-go subset matches the live catalog when opted in', (t) => {
  if (!skipUnlessLiveHarness(t, 'opencode')) return;
  const config = readRepoConfig();
  const opencodeGo = config.availableModels.filter((m) => typeof m === 'string' && m.startsWith('opencode-go/'));
  const liveCatalog = getLiveOpencodeModelsCatalog();
  if (!liveCatalog) {
    t.skip('live opencode models catalog unavailable: no opencode binary produced "opencode models" output');
    return;
  }
  const liveGo = liveCatalog
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.startsWith('opencode-go/') && !/kimi-k3/i.test(line))
    .sort();
  assert.deepEqual(
    [...opencodeGo].sort(),
    liveGo,
    'opencode-go/* subset of availableModels must equal the kimi-free live "opencode models" catalog'
  );
});

// --------------------------------------------------------------- AC9 ---

const AC9_SKILL_DOC_PATHS = [
  'skills/sdw-config/SKILL.md',
  'skills/sdw-config/references/config_spec.md',
  'skills/sdw-config/references/llm_config_migration.md'
];
const AC9_PROFILE_DOC_SURFACES = [...AC9_SKILL_DOC_PATHS, 'FEATURES.md', 'GLOSSARY.md'];
const STALE_OPENCODE_BUILTIN_LIST = /(?:`default`|"default"|\bdefault\b)[^\n]{0,100}(?:`opencode`|"opencode"|\bopencode\b)(?![-A-Za-z0-9_])[^\n]{0,100}(?:`antigravity`|"antigravity"|\bantigravity\b)/;

function readRepoDoc(relPath) {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
}

function visibleSiteCopy(indexHtml) {
  return indexHtml
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ');
}

function assertProfileDocsConsistent(text, label) {
  assert.match(text, /opencode-cheaper/, `${label} must name the opencode-cheaper builtin`);
  assert.match(text, /opencode-max/, `${label} must name the opencode-max builtin`);
  assert.match(
    text,
    /custom\s+(?:key|profile)s?|opencode-power/i,
    `${label} must describe custom profiles (for example opencode-power)`
  );
  assert.ok(
    !STALE_OPENCODE_BUILTIN_LIST.test(text),
    `${label} must not list the removed builtin triple default/opencode/antigravity`
  );
}

test('00201 AC9: sdw-config docs, FEATURES, GLOSSARY, and regenerated site state opencode-cheaper, opencode-max, custom profiles, and no stale opencode builtin', () => {
  for (const relPath of AC9_PROFILE_DOC_SURFACES) {
    assertProfileDocsConsistent(readRepoDoc(relPath), relPath);
  }

  const indexHtml = readRepoDoc('docs/index.html');
  const visibleCopy = visibleSiteCopy(indexHtml);
  assertProfileDocsConsistent(visibleCopy, 'docs/index.html visible copy');

  const islandMatch = indexHtml.match(/<script[^>]*\bid=["']skills-data["'][^>]*>([\s\S]*?)<\/script>/i);
  assert.ok(islandMatch, 'docs/index.html must contain the embedded skills-data island');
  const island = JSON.parse(islandMatch[1].trim());
  const skillDoc = readRepoDoc('skills/sdw-config/SKILL.md');
  assert.equal(
    island['sdw-config'],
    skillDoc,
    'regenerated skills-data island must embed the current skills/sdw-config/SKILL.md verbatim (rerun scripts/build-site.cjs)'
  );
  assertProfileDocsConsistent(island['sdw-config'], 'docs/index.html skills-data island sdw-config entry');
});

test('00201 AC9: cheap/max/custom recipes in sdw-config docs agree with the pinned builtin model families and custom-key example', () => {
  const migration = readRepoDoc('skills/sdw-config/references/llm_config_migration.md');
  const cheapStart = migration.indexOf('**`opencode-cheaper`**');
  const maxStart = migration.indexOf('**`opencode-max`**');
  const antiStart = migration.indexOf('**`antigravity`**');
  assert.ok(cheapStart >= 0, 'llm_config_migration.md must define the opencode-cheaper recipe');
  assert.ok(maxStart > cheapStart, 'llm_config_migration.md must define the opencode-max recipe after opencode-cheaper');
  assert.ok(antiStart > maxStart, 'llm_config_migration.md must keep antigravity after the new builtins');
  const cheapSection = migration.slice(cheapStart, maxStart);
  const maxSection = migration.slice(maxStart, antiStart);
  for (const token of ['opencode-go/beam-contributor', 'opencode-go/subq-savant-1.5', '`high`', '`default`']) {
    assert.ok(
      cheapSection.includes(token),
      `opencode-cheaper recipe must state ${token}`
    );
  }
  for (const token of [
    'opencode-go/muse-ember-1.1',
    'opencode-go/deepseek-v4.1-flash',
    'opencode-go/hy4-flash',
    'opencode-go/beam-contributor',
    '`max`',
    '`high`'
  ]) {
    assert.ok(
      maxSection.includes(token),
      `opencode-max recipe must state ${token}`
    );
  }
  assert.match(migration, /opencode-power/, 'llm_config_migration.md must keep the opencode-power custom-key example');
  for (const relPath of AC9_SKILL_DOC_PATHS) {
    const text = readRepoDoc(relPath);
    assert.match(text, /opencode-cheaper/);
    assert.match(text, /opencode-max/);
  }
});

// --------------------------------------------------------------- AC10 ---

test('00201 AC10: inactive opencode-max schema shape is validated even when another profile is active', () => {
  const cfg = configWithActiveBuiltin('opencode-cheaper', {
    availableModels: EXPECTED_REPO_OPENCODE_GO_MODELS
  });
  cfg.profiles['opencode-max'].implement.effort = 'ultra';

  const schemaResult = sdwConfig.validateConfigSchema(cfg);
  assert.equal(schemaResult.valid, false, 'invalid effort in inactive opencode-max must fail schema validation');
  assert.ok(
    schemaResult.errors.some((e) => e.includes('profiles.opencode-max.implement.effort') && e.includes('ultra')),
    `expected error naming profiles.opencode-max.implement.effort and "ultra", got: ${schemaResult.errors.join('; ')}`
  );

  const tmpDir = makeCheckableProject();
  try {
    writeCheckConfig(tmpDir, cfg);
    const { res, data } = runCheckJson(tmpDir);
    assert.ok(data, `check --json must emit JSON, got: ${res.stdout}${res.stderr}`);
    assert.equal(res.status, 1, 'check must fail for invalid schema in inactive opencode-max');
    const schemaCheck = (data.checks || []).find((c) => c.name === 'config_schema_validation');
    assert.ok(schemaCheck, 'check output must include config_schema_validation');
    assert.equal(schemaCheck.passed, false, 'config_schema_validation must fail');
    assert.ok(
      (data.errors || []).some((e) => e.includes('profiles.opencode-max.implement.effort') && e.includes('ultra')),
      `expected check error naming profiles.opencode-max.implement.effort and "ultra", got: ${JSON.stringify(data.errors)}`
    );
  } finally {
    cleanupDir(tmpDir);
  }
});

test('00201 AC10: catalog membership checks only active profile plus explicit llmConfig overrides across check sequences', () => {
  const tmpDir = makeCheckableProject();
  try {
    const catalogPath = path.join(tmpDir, 'models.txt');
    fs.writeFileSync(
      catalogPath,
      '# Cheap-only catalog\nopencode-go/beam-contributor\nopencode-go/subq-savant-1.5\n',
      'utf8'
    );

    // Attempt 1 (success): inactive opencode-max has models absent from the catalog but is skipped.
    const cheapCfg = pinHarness(configWithActiveBuiltin('opencode-cheaper'), 'opencode');
    writeCheckConfig(tmpDir, cheapCfg);
    const first = runCheckJson(tmpDir, ['--models', catalogPath]);
    assert.ok(first.data, `check --json must emit JSON, got: ${first.res.stdout}${first.res.stderr}`);
    assert.equal(first.res.status, 0, `active opencode-cheaper must pass with cheap-only catalog, got: ${JSON.stringify(first.data.errors)}`);
    const firstLlm = (first.data.checks || []).find((c) => c.name === 'llm_models_canonical');
    assert.ok(firstLlm, 'check output must include llm_models_canonical');
    assert.equal(firstLlm.passed, true, 'inactive opencode-max catalog entries must be skipped');
    assert.deepEqual(firstLlm.errors, [], 'inactive profiles must contribute no catalog errors');

    // Attempt 2 (failure-after-success): activating opencode-max checks its catalog membership and fails naming the role/model.
    const maxCfg = pinHarness(configWithActiveBuiltin('opencode-max'), 'opencode');
    writeCheckConfig(tmpDir, maxCfg);
    const second = runCheckJson(tmpDir, ['--models', catalogPath]);
    assert.ok(second.data, `check --json must emit JSON, got: ${second.res.stdout}${second.res.stderr}`);
    assert.equal(second.res.status, 1, 'active opencode-max with models absent from catalog must fail check');
    const secondLlm = (second.data.checks || []).find((c) => c.name === 'llm_models_canonical');
    assert.ok(secondLlm, 'check output must include llm_models_canonical');
    assert.equal(secondLlm.passed, false, 'llm_models_canonical must fail for active opencode-max');
    const secondDetail = JSON.stringify(secondLlm);
    assert.ok(
      secondDetail.includes('profiles.opencode-max.implement') && secondDetail.includes('opencode-go/muse-ember-1.1'),
      `expected failure naming profiles.opencode-max.implement and its model, got: ${secondDetail}`
    );

    // Attempt 3 (distinct failure): explicit non-current llmConfig override is checked even under the cheap profile.
    const overrideCfg = configWithActiveBuiltin('opencode-cheaper', {
      llmConfig: {
        reviewer: { model: 'opencode-go/not-in-catalog', effort: 'high' },
        ship: 'current'
      }
    });
    writeCheckConfig(tmpDir, overrideCfg);
    const third = runCheckJson(tmpDir, ['--models', catalogPath]);
    assert.ok(third.data, `check --json must emit JSON, got: ${third.res.stdout}${third.res.stderr}`);
    assert.equal(third.res.status, 1, 'explicit non-current llmConfig override absent from catalog must fail check');
    const thirdLlm = (third.data.checks || []).find((c) => c.name === 'llm_models_canonical');
    assert.ok(thirdLlm, 'check output must include llm_models_canonical');
    assert.equal(thirdLlm.passed, false, 'llm_models_canonical must fail for explicit override');
    const thirdDetail = JSON.stringify(thirdLlm);
    assert.ok(
      thirdDetail.includes('llmConfig.reviewer') && thirdDetail.includes('opencode-go/not-in-catalog'),
      `expected failure naming llmConfig.reviewer and its model, got: ${thirdDetail}`
    );
    assert.ok(
      !thirdDetail.includes('llmConfig.ship'),
      `explicit "current" override must not be catalog-checked, got: ${thirdDetail}`
    );

    // Attempt 4 (recovery): returning to the cheap config passes again on the same project files.
    writeCheckConfig(tmpDir, cheapCfg);
    const fourth = runCheckJson(tmpDir, ['--models', catalogPath]);
    assert.ok(fourth.data, `check --json must emit JSON, got: ${fourth.res.stdout}${fourth.res.stderr}`);
    assert.equal(fourth.res.status, 0, `recovered opencode-cheaper config must pass, got: ${JSON.stringify(fourth.data.errors)}`);
    const fourthLlm = (fourth.data.checks || []).find((c) => c.name === 'llm_models_canonical');
    assert.equal(fourthLlm && fourthLlm.passed, true, 'recovered cheap config must pass llm_models_canonical');
  } finally {
    cleanupDir(tmpDir);
  }
});

test('00201 AC10: mid-session activeProfile edits between opencode-cheaper and opencode-max apply from the next dispatch without mutating the base config', () => {
  const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
  const tmpDir = makeTempProject();
  try {
    const sdwDir = path.join(tmpDir, '.sdw');
    fs.mkdirSync(sdwDir, { recursive: true });
    fs.copyFileSync(WORKSPACE_SCHEMA_PATH, path.join(sdwDir, 'config.schema.json'));
    const configPath = path.join(sdwDir, 'config.json');

    const profiles = {};
    for (const [name, profile] of Object.entries(llmConfig.BUILTIN_PROFILES)) {
      profiles[name] = JSON.parse(JSON.stringify(profile));
    }
    const baseConfig = {
      specsDir: '{projectRoot}/.sdw/specs',
      activeProfile: 'opencode-cheaper',
      profiles,
      llmConfig: {
        implement: 'current', test: 'current', judge: 'current',
        reviewer: 'current', fixer: 'current', ship: 'current', retro: 'current', refine: 'current'
      }
    };
    const baseSnapshot = JSON.stringify(baseConfig);
    fs.writeFileSync(configPath, JSON.stringify(baseConfig, null, 2) + '\n', 'utf8');

    const first = sdwRun.resolveDispatchConfig(tmpDir, {}, baseConfig);
    assert.equal(first.activeProfile, 'opencode-cheaper', 'first dispatch must resolve opencode-cheaper');
    assert.deepEqual(
      llmConfig.resolveLlmConfig(first, 'implement'),
      { model: 'opencode-go/beam-contributor', effort: 'high', source: 'llmConfig' },
      'first dispatch implement must resolve the cheap recipe'
    );
    assert.deepEqual(
      llmConfig.resolveLlmConfig(first, 'judge'),
      { model: 'opencode-go/subq-savant-1.5', effort: 'high', source: 'llmConfig' }
    );
    assert.deepEqual(
      llmConfig.resolveLlmConfig(first, 'refine'),
      { model: 'opencode-go/subq-savant-1.5', effort: 'default', source: 'llmConfig' }
    );
    assert.equal(JSON.stringify(baseConfig), baseSnapshot, 'resolveDispatchConfig must not mutate its read-only baseConfig input');

    // Mid-session edit to opencode-max applies from the next dispatch.
    fs.writeFileSync(
      configPath,
      JSON.stringify({ ...baseConfig, activeProfile: 'opencode-max' }, null, 2) + '\n',
      'utf8'
    );
    const second = sdwRun.resolveDispatchConfig(tmpDir, {}, baseConfig);
    assert.equal(second.activeProfile, 'opencode-max', 'second dispatch must pick up the mid-session opencode-max edit');
    assert.equal(first.activeProfile, 'opencode-cheaper', 'earlier dispatch result must stay unchanged');
    assert.deepEqual(
      llmConfig.resolveLlmConfig(second, 'implement'),
      { model: 'opencode-go/muse-ember-1.1', effort: 'max', source: 'llmConfig' },
      'second dispatch implement must resolve the max recipe'
    );
    assert.deepEqual(
      llmConfig.resolveLlmConfig(second, 'test'),
      { model: 'opencode-go/deepseek-v4.1-flash', effort: 'max', source: 'llmConfig' }
    );
    assert.deepEqual(
      llmConfig.resolveLlmConfig(second, 'ship'),
      { model: 'opencode-go/hy4-flash', effort: 'high', source: 'llmConfig' }
    );
    assert.equal(JSON.stringify(baseConfig), baseSnapshot, 'baseConfig must stay unchanged after the max switch');

    // Repeated switch back to opencode-cheaper resolves the cheap recipe on the following dispatch.
    fs.writeFileSync(configPath, JSON.stringify(baseConfig, null, 2) + '\n', 'utf8');
    const third = sdwRun.resolveDispatchConfig(tmpDir, {}, baseConfig);
    assert.equal(third.activeProfile, 'opencode-cheaper', 'third dispatch must pick up the switch back to opencode-cheaper');
    assert.deepEqual(
      llmConfig.resolveLlmConfig(third, 'implement'),
      { model: 'opencode-go/beam-contributor', effort: 'high', source: 'llmConfig' },
      'third dispatch implement must resolve the cheap recipe again'
    );
    assert.deepEqual(
      llmConfig.resolveLlmConfig(third, 'ship'),
      { model: 'opencode-go/beam-contributor', effort: 'high', source: 'llmConfig' }
    );
    assert.equal(JSON.stringify(baseConfig), baseSnapshot, 'baseConfig must stay unchanged after repeated switches');
  } finally {
    cleanupDir(tmpDir);
  }
});

test('00201 AC10: legacy 00200 consumer config with a custom profiles.opencode active key keeps dispatching unchanged', () => {
  const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
  const tmpDir = makeTempProject();
  try {
    const sdwDir = path.join(tmpDir, '.sdw');
    fs.mkdirSync(sdwDir, { recursive: true });
    fs.copyFileSync(WORKSPACE_SCHEMA_PATH, path.join(sdwDir, 'config.schema.json'));
    const configPath = path.join(sdwDir, 'config.json');
    const legacyConfig = {
      specsDir: '{projectRoot}/.sdw/specs',
      activeProfile: 'opencode',
      profiles: {
        opencode: JSON.parse(JSON.stringify(EXPECTED_REPO_CUSTOM_OPENCODE))
      },
      llmConfig: {
        implement: 'current', test: 'current', judge: 'current',
        reviewer: 'current', fixer: 'current', ship: 'current', retro: 'current', refine: 'current'
      }
    };
    fs.writeFileSync(configPath, JSON.stringify(legacyConfig, null, 2) + '\n', 'utf8');

    const dispatch = sdwRun.resolveDispatchConfig(tmpDir, {}, legacyConfig);
    assert.equal(dispatch.activeProfile, 'opencode', 'legacy activeProfile opencode must stay selectable when profiles.opencode exists');
    assert.deepEqual(
      llmConfig.resolveLlmConfig(dispatch, 'implement'),
      { model: 'opencode-go/deepseek-v4.1-flash', effort: 'high', source: 'llmConfig' }
    );
    assert.deepEqual(
      llmConfig.resolveLlmConfig(dispatch, 'judge'),
      { model: 'opencode-go/deepseek-v4.1-flash', effort: 'default', source: 'llmConfig' }
    );
    assert.deepEqual(
      llmConfig.resolveLlmConfig(dispatch, 'reviewer'),
      { model: 'opencode-go/beam-contributor', effort: 'high', source: 'llmConfig' }
    );
    assert.deepEqual(
      Object.keys(dispatch.profiles),
      ['opencode'],
      'dispatch must not seed new builtins into or rewrite a legacy custom-key config'
    );
  } finally {
    cleanupDir(tmpDir);
  }
});

// --------------------------------------------------------------- 00221 ---

test('00221 AC1/AC3/AC5: validateProfileHarnessCompatibility reports mismatches, honors overrides, and preserves config', () => {
  const profiles = {};
  for (const [name, profile] of Object.entries(llmConfig.BUILTIN_PROFILES)) {
    profiles[name] = JSON.parse(JSON.stringify(profile));
  }
  const cfg = {
    activeProfile: 'opencode-cheaper',
    profiles,
    llmConfig: { judge: { model: 'gemini-helium-high', effort: 'high' } }
  };
  const before = JSON.stringify(cfg);

  const mismatches = llmConfig.validateProfileHarnessCompatibility(cfg, 'antigravity');
  assert.ok(mismatches.length > 0, 'opencode profile under antigravity must mismatch');
  assert.ok(mismatches.some((m) => m.role === 'implement' && m.model === 'opencode-go/beam-contributor'));
  assert.ok(!mismatches.some((m) => m.role === 'judge'), 'explicit gemini judge override must pass for judge');
  assert.deepEqual(
    llmConfig.validateProfileHarnessCompatibility(cfg, 'antigravity', { roles: ['judge'] }), []);
  const profileOnly = { activeProfile: 'opencode-cheaper', profiles };
  assert.deepEqual(
    llmConfig.validateProfileHarnessCompatibility(profileOnly, 'opencode'), [],
    'matching opencode harness must pass for the opencode profile');
  assert.deepEqual(
    llmConfig.validateProfileHarnessCompatibility(cfg, 'opencode', { roles: ['judge'] })
      .map((m) => m.role),
    ['judge'],
    'gemini judge override is incompatible with the opencode harness (model family rule)');
  assert.deepEqual(llmConfig.validateProfileHarnessCompatibility(cfg, 'generic'), []);
  assert.equal(JSON.stringify(cfg), before, 'validation must be read-only');
  assert.deepEqual(Object.keys(cfg.profiles).sort(), [...BUILTIN_PROFILE_NAMES].sort());

  const fallback = llmConfig.applyModelFallback('judge',
    { model: 'missing-model', effort: 'high', source: 'llmConfig' }, ['other-model']);
  assert.equal(fallback.model, 'current');
  assert.equal(fallback.requestedModel, 'missing-model');
  assert.equal(fallback.fallback, true);
  const noFallback = llmConfig.applyModelFallback('judge',
    { model: 'present-model', effort: 'high', source: 'llmConfig' }, ['present-model']);
  assert.equal(noFallback.model, 'present-model');
  assert.equal(noFallback.requestedModel, 'present-model');
  assert.equal(noFallback.fallback, false);
});

// ------------------------------------------------------------- 00406 ---
// Tier 1 isolation: pinHarness sets an explicit adapter without mutating
// the fixture, rejects unknown adapters instead of falling back to host
// detection, and the pinned/cleaned env strips ambient host markers.

test('00406 AC1/AC4: pinHarness pins adapter without mutating input and rejects unknown adapters', () => {
  const { pinHarnessEnv } = require('./helpers/harness.cjs');
  const cfg = configWithActiveBuiltin('opencode-cheaper');
  const pinned = pinHarness(cfg, 'opencode');
  assert.equal(pinned.harness.adapter, 'opencode');
  assert.equal(cfg.harness, undefined, 'pinHarness must not mutate its input config');
  assert.throws(() => pinHarness(cfg, 'not-a-harness'), /unknown harness adapter/);
  assert.throws(() => pinHarnessEnv('not-a-harness', {}), /unknown harness adapter/);

  const tmpDir = makeTempProject();
  try {
    const hostile = {
      ...process.env,
      ANTIGRAVITY_CONVERSATION_ID: 'ambient-agy',
      OPENCODE_SESSION_ID: 'ambient-oc',
      DSH_USER_AGENT_SUFFIX: 'dsh-profile/headless'
    };
    const pinnedEnv = pinHarnessEnv('opencode', hostile, { home: tmpDir });
    assert.equal(pinnedEnv.OPENCODE_SESSION_ID, 'pinned-opencode');
    assert.ok(!('ANTIGRAVITY_CONVERSATION_ID' in pinnedEnv), 'ambient antigravity marker must be stripped');
    assert.ok(!('DSH_USER_AGENT_SUFFIX' in pinnedEnv), 'ambient dsh marker must be stripped');
    assert.ok(!('NODE_TEST_CONTEXT' in pinnedEnv), 'outer test-runner marker must be stripped');
    assert.equal(pinnedEnv.HOME, tmpDir, 'HOME must point at the isolated fixture home');

    const genericEnv = cleanHarnessEnv(hostile, { home: tmpDir });
    assert.ok(!('OPENCODE_SESSION_ID' in genericEnv), 'clean env must carry no opencode marker');
    assert.ok(!('ANTIGRAVITY_CONVERSATION_ID' in genericEnv), 'clean env must carry no antigravity marker');
  } finally {
    cleanupDir(tmpDir);
  }
});

// ---------------------------------------------------------- Spec 00410 ---
// Remove orch role; enableMultiAgent + per-role agent config.

test('00410 AC1: only the 8 worker roles remain in LLM_ROLES, builtin profiles, schemas, and repo config', () => {
  const expected = ['implement', 'test', 'judge', 'reviewer', 'fixer', 'ship', 'retro', 'refine'];
  assert.deepEqual(llmConfig.LLM_ROLES, expected);
  for (const profile of Object.values(llmConfig.BUILTIN_PROFILES)) {
    assert.deepEqual(Object.keys(profile).sort(), [...expected].sort());
    assert.ok(!('orch' in profile));
  }
  for (const schemaPath of [WORKSPACE_SCHEMA_PATH, SKILL_SCHEMA_PATH]) {
    const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
    assert.deepEqual(Object.keys(schema.properties.llmConfig.properties), expected);
    assert.ok(!('orch' in schema.properties.llmConfig.properties));
    assert.ok(!('orch' in schema.properties.profiles.properties.default.properties));
    assert.ok(!('orch' in schema.properties.profiles.properties.default.default));
  }
  const repoConfig = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, '.sdw', 'config.json'), 'utf8'));
  assert.ok(!('orch' in (repoConfig.llmConfig || {})), 'repo .sdw/config.json llmConfig must not contain orch');
  for (const profile of Object.values(repoConfig.profiles || {})) {
    assert.ok(!('orch' in profile), 'repo .sdw/config.json profiles must not contain orch');
  }
  // Unknown role keys (including retired orch) fail schema validation.
  const bad = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    llmConfig: { orch: 'current' }
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.join('\n').includes('llmConfig.orch'));
});

test('00410 AC2: schemas declare enableMultiAgent (default false) and per-role agent enum; init materializes enableMultiAgent false', () => {
  for (const schemaPath of [WORKSPACE_SCHEMA_PATH, SKILL_SCHEMA_PATH]) {
    const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
    assert.equal(schema.properties.enableMultiAgent.type, 'boolean');
    assert.equal(schema.properties.enableMultiAgent.default, false);
    const implement = schema.properties.llmConfig.properties.implement.anyOf.find((s) => s.type === 'object');
    assert.ok(implement.properties.agent.enum.includes('opencode'));
    assert.ok(implement.properties.agent.enum.includes('antigravity'));
    const customImplement = schema.properties.profiles.additionalProperties.properties.implement.anyOf.find((s) => s.type === 'object');
    assert.ok(customImplement.properties.agent.enum.includes('opencode'));
  }
  assert.equal(sdwConfig.DEFAULT_SCHEMA.properties.enableMultiAgent.default, false);
  const tmpDir = makeTempProject();
  try {
    const res = runSdwConfig(tmpDir, ['init']);
    assert.equal(res.status, 0, `sdw-config init failed: ${res.stderr || res.stdout}`);
    const scaffold = JSON.parse(fs.readFileSync(path.join(tmpDir, '.sdw', 'config.json'), 'utf8'));
    assert.equal(scaffold.enableMultiAgent, false, 'init must materialize enableMultiAgent: false');
    assert.ok(!('orch' in (scaffold.llmConfig || {})), 'init llmConfig must not contain orch');
    // sync preserves an explicit enableMultiAgent: true and adds it when absent
    scaffold.enableMultiAgent = true;
    delete scaffold.scoreMin;
    fs.writeFileSync(path.join(tmpDir, '.sdw', 'config.json'), JSON.stringify(scaffold, null, 2) + '\n', 'utf8');
    const syncRes = runSdwConfig(tmpDir, ['sync']);
    assert.equal(syncRes.status, 0, `sdw-config sync failed: ${syncRes.stderr || syncRes.stdout}`);
    const synced = JSON.parse(fs.readFileSync(path.join(tmpDir, '.sdw', 'config.json'), 'utf8'));
    assert.equal(synced.enableMultiAgent, true, 'sync must preserve enableMultiAgent: true');
    assert.equal(synced.scoreMin, 9, 'sync must materialize absent schema defaults');
  } finally {
    cleanupDir(tmpDir);
  }
});

test('00410 AC3/AC4: resolveRoleConfig returns agent; omitted agent defaults to host harness; unknown agent rejected', () => {
  const mixed = {
    enableMultiAgent: true,
    llmConfig: {
      implement: { agent: 'opencode', model: 'opencode-go/beam-contributor', effort: 'high' },
      test: { agent: 'antigravity', model: 'gemini-helium-low', effort: 'low' }
    }
  };
  assert.deepEqual(llmConfig.resolveRoleConfig(mixed, 'implement', 'antigravity'), {
    agent: 'opencode', model: 'opencode-go/beam-contributor', effort: 'high', source: 'llmConfig'
  });
  assert.equal(llmConfig.resolveRoleConfig(mixed, 'test', 'opencode').agent, 'antigravity');
  const omitted = llmConfig.resolveRoleConfig(
    { enableMultiAgent: true, llmConfig: { implement: { model: 'opencode-go/beam-contributor' } } },
    'implement', 'opencode');
  assert.equal(omitted.agent, 'opencode', 'omitted agent must default to the current host harness');
  const unknown = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    enableMultiAgent: true,
    llmConfig: { implement: { agent: 'unknown-cli', model: 'opencode-go/beam-contributor' } }
  });
  assert.equal(unknown.valid, false);
  assert.ok(unknown.errors.join('\n').includes('llmConfig.implement.agent'),
    `unknown agent must name implement.agent: ${unknown.errors.join('; ')}`);
  const mismatches = llmConfig.validateProfileHarnessCompatibility(
    { enableMultiAgent: true, llmConfig: { implement: { agent: 'unknown-cli', model: 'x' } } }, 'opencode');
  assert.ok(mismatches.some((m) => m.role === 'implement' && m.message.includes('implement.agent')));
});

test('00410 AC5: with enableMultiAgent false, resolveLlmConfig keeps legacy shape and no agent is required', () => {
  const resolved = llmConfig.resolveLlmConfig(
    { llmConfig: { implement: { model: 'opencode-go/beam-contributor', effort: 'high' } } }, 'implement');
  assert.deepEqual(resolved, { model: 'opencode-go/beam-contributor', effort: 'high', source: 'llmConfig' });
  const validation = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    llmConfig: { implement: { model: 'opencode-go/beam-contributor', effort: 'high' } }
  });
  assert.equal(validation.valid, true, 'agent must not be required in single-harness mode');
});

// ---------------------------------------------------------------------------
// Spec 00420 AC8 / NS5: every fenced JSON configuration example in
// skills/sdw-config/references/config_spec.md and
// skills/sdw-config/references/llm_config_migration.md must validate against
// the active role list (sdwConfig.LLM_ROLES) and the config schema, so stale
// role keys such as the retired `orch` (issue #415) fail the product test
// suite. The NS5 injection tests prove the fail-closed path by validating an
// in-memory copy of the markdown with `"orch"` injected; the repository docs
// themselves are never modified.
// ---------------------------------------------------------------------------

const SPEC_00420_REFERENCE_DOCS = [
  'skills/sdw-config/references/config_spec.md',
  'skills/sdw-config/references/llm_config_migration.md'
];
const SPEC_00420_ROLE_PLACEHOLDER_KEYS = ['...'];
const SPEC_00420_SCHEMA_NODE_KEYS = ['type', 'properties', 'description', 'additionalProperties', '$ref', 'definitions', '$defs'];
const SPEC_00420_ROLE_CONTEXT_KEYS = ['llmConfig', 'profiles'];

function isPlainObject00420(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isSchemaNode00420(node) {
  return SPEC_00420_SCHEMA_NODE_KEYS.some((key) => Object.prototype.hasOwnProperty.call(node, key));
}

function checkRoleMapKeys00420(keys, where, errors) {
  for (const key of keys) {
    if (!sdwConfig.LLM_ROLES.includes(key) && !SPEC_00420_ROLE_PLACEHOLDER_KEYS.includes(key)) {
      errors.push(`${where}: role key "${key}" is not in the active role list (${sdwConfig.LLM_ROLES.join(', ')})`);
    }
  }
}

function visitRoleMap00420(node, where, errors) {
  if (!isPlainObject00420(node)) return;
  if (isSchemaNode00420(node)) {
    if (isPlainObject00420(node.properties)) {
      checkRoleMapKeys00420(Object.keys(node.properties), `${where}.properties`, errors);
    }
    if (isPlainObject00420(node.additionalProperties) && isPlainObject00420(node.additionalProperties.properties)) {
      checkRoleMapKeys00420(
        Object.keys(node.additionalProperties.properties),
        `${where}.additionalProperties.properties`,
        errors
      );
    }
    return;
  }
  checkRoleMapKeys00420(Object.keys(node), where, errors);
}

function walkRoleMaps00420(node, where, roleKey, errors) {
  if (!isPlainObject00420(node)) return;
  if (roleKey === 'profiles') {
    // Config shape: values are role maps. Schema shape: named profile schemas
    // are profile names (an open set), so only the generic role-map shape
    // (additionalProperties.properties) carries role keys.
    if (isSchemaNode00420(node)) {
      if (isPlainObject00420(node.additionalProperties) && isPlainObject00420(node.additionalProperties.properties)) {
        checkRoleMapKeys00420(
          Object.keys(node.additionalProperties.properties),
          `${where}.additionalProperties.properties`,
          errors
        );
      }
      return;
    }
    for (const [name, value] of Object.entries(node)) visitRoleMap00420(value, `${where}.${name}`, errors);
    return;
  }
  if (roleKey === 'llmConfig') {
    visitRoleMap00420(node, where, errors);
    return;
  }
  for (const [key, value] of Object.entries(node)) {
    walkRoleMaps00420(value, `${where}.${key}`, SPEC_00420_ROLE_CONTEXT_KEYS.includes(key) ? key : null, errors);
  }
}

function extractFencedJsonExamples00420(markdown) {
  const examples = [];
  const parseErrors = [];
  const fence = /```json\n([\s\S]*?)```/g;
  let match;
  let index = 0;
  while ((match = fence.exec(markdown))) {
    index += 1;
    try {
      examples.push({ index, json: JSON.parse(match[1]) });
    } catch (error) {
      parseErrors.push(`fenced json block ${index}: invalid JSON (${error.message})`);
    }
  }
  return { examples, parseErrors };
}

function validateReferenceDocExamples00420(markdown, label) {
  const errors = [];
  const { examples, parseErrors } = extractFencedJsonExamples00420(markdown);
  errors.push(...parseErrors.map((error) => `${label} ${error}`));
  for (const example of examples) {
    walkRoleMaps00420(example.json, `${label} fenced json block ${example.index}`, null, errors);
    if (example.json.specsDir) {
      const schemaValidation = sdwConfig.validateConfigSchema(example.json);
      if (!schemaValidation.valid) {
        errors.push(...schemaValidation.errors.map((error) => `${label} fenced json block ${example.index}: ${error}`));
      }
    }
  }
  return errors;
}

function injectStaleOrchRole00420(markdown) {
  // Mirrors issue #415: a retired `orch` role entry re-appearing inside a
  // role map of a fenced JSON example. Targets the first role map found.
  const injections = [
    ['"default": {\n      "implement": "current",', '"default": {\n      "orch": "current",\n      "implement": "current",'],
    ['"profiles": {', '"profiles": { "legacy-orch": { "orch": "current" },']
  ];
  for (const [needle, replacement] of injections) {
    if (markdown.includes(needle)) return markdown.replace(needle, replacement);
  }
  return null;
}

test('00420 AC8: every fenced JSON example in both sdw-config reference docs parses as JSON', () => {
  for (const rel of SPEC_00420_REFERENCE_DOCS) {
    const markdown = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
    const { examples, parseErrors } = extractFencedJsonExamples00420(markdown);
    assert.ok(examples.length > 0, `${rel} contains fenced JSON config examples`);
    assert.deepEqual(parseErrors, [], `${rel} fenced JSON examples parse cleanly`);
  }
});

test('00420 AC8: every llmConfig and profiles role key matches the active LLM_ROLES list and schema', () => {
  for (const rel of SPEC_00420_REFERENCE_DOCS) {
    const markdown = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
    const errors = validateReferenceDocExamples00420(markdown, rel);
    assert.deepEqual(errors, [], `${rel} examples validate against the active role list and schema`);
    assert.doesNotMatch(markdown, /["']orch["']\s*:/, `${rel} carries no stale "orch" role key`);
  }
});

test('00420 AC8/NS5: injecting the retired "orch" role into config_spec.md fails validation naming the stale key', () => {
  const rel = 'skills/sdw-config/references/config_spec.md';
  const mutated = injectStaleOrchRole00420(fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8'));
  assert.notEqual(mutated, null, 'config_spec.md contains an injectable role map');
  const errors = validateReferenceDocExamples00420(mutated, rel);
  assert.ok(errors.length > 0, 'the mutated doc must fail validation (NS5)');
  assert.ok(
    errors.some((error) => error.includes('"orch"') && error.includes('active role list')),
    `the failure names the stale role key "orch"; errors=${errors.slice(0, 3).join(' | ')}`
  );
});

test('00420 AC8/NS5: injecting the retired "orch" role into llm_config_migration.md fails validation naming the stale key', () => {
  const rel = 'skills/sdw-config/references/llm_config_migration.md';
  const mutated = injectStaleOrchRole00420(fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8'));
  assert.notEqual(mutated, null, 'llm_config_migration.md contains an injectable role map');
  const errors = validateReferenceDocExamples00420(mutated, rel);
  assert.ok(errors.length > 0, 'the mutated doc must fail validation (NS5)');
  assert.ok(
    errors.some((error) => error.includes('"orch"') && error.includes('active role list')),
    `the failure names the stale role key "orch"; errors=${errors.slice(0, 3).join(' | ')}`
  );
});
