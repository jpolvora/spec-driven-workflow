'use strict';

// Spec 00200: Add named LLM configuration profiles (default, opencode, antigravity)
// and top-level activeProfile selector in config.json.
// Task 1 (Test Authoring): TDD red tests strictly asserting AC1-AC8.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const llmConfig = require('../skills/sdw-config/scripts/llm_config.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const SDW_CONFIG_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');
const WORKSPACE_SCHEMA_PATH = path.join(REPO_ROOT, '.sdw', 'config.schema.json');
const SKILL_SCHEMA_PATH = path.join(REPO_ROOT, 'skills', 'sdw-config', 'references', 'config.schema.json');

const LLM_ROLES = ['orch', 'implement', 'test', 'judge', 'reviewer', 'fixer', 'ship', 'retro', 'refine'];
const BUILTIN_PROFILE_NAMES = ['default', 'opencode', 'antigravity'];

const EXPECTED_OPENCODE = {
  orch: { model: 'current', effort: null },
  implement: { model: 'opencode-go/beam-contributor', effort: 'high' },
  test: { model: 'opencode-go/beam-contributor', effort: 'high' },
  judge: { model: 'opencode-go/subq-savant-1.4-free', effort: 'high' },
  reviewer: { model: 'opencode-go/beam-contributor', effort: 'high' },
  fixer: { model: 'opencode-go/beam-contributor', effort: 'high' },
  ship: { model: 'opencode-go/beam-contributor', effort: 'high' },
  retro: { model: 'opencode-go/beam-contributor', effort: 'high' },
  refine: { model: 'opencode-go/subq-savant-1.4-free', effort: 'default' }
};

const EXPECTED_ANTIGRAVITY = {
  orch: { model: 'current', effort: null },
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
    env: { ...process.env }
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

test('AC2: profiles object property with default, opencode, antigravity defaults and custom additionalProperties exists in all three schemas', () => {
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

test('AC4: opencode profile preset resolves expected models and efforts for all 9 roles', () => {
  const workspaceSchema = JSON.parse(fs.readFileSync(WORKSPACE_SCHEMA_PATH, 'utf8'));
  const opencodePreset = defaultProfileOf(workspaceSchema, 'opencode');
  const config = {
    activeProfile: 'opencode',
    profiles: { opencode: opencodePreset }
  };
  for (const role of LLM_ROLES) {
    const expected = EXPECTED_OPENCODE[role];
    const resolved = llmConfig.resolveLlmConfig(config, role);
    assert.equal(resolved.model, expected.model, `opencode/${role} model mismatch`);
    assert.equal(resolved.effort, expected.effort, `opencode/${role} effort mismatch`);
    assert.equal(resolved.source, 'llmConfig', `opencode/${role} source must be "llmConfig"`);
  }
});

// ---------------------------------------------------------------- AC5 ---

test('AC5: antigravity profile preset resolves orch to current and verified gemini-helium/gemini-4-hydrogen models', () => {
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
    if (role !== 'orch') {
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
          orch: 'current',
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
    orch: 'current',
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
        orch: 'current',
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
      judge: 'opencode-go/subq-savant-1.4-free',
      test: 'current'
    }
  };

  assert.deepEqual(
    llmConfig.resolveLlmConfig(config, 'implement'),
    { model: 'opencode-go/beam-contributor', effort: 'high', source: 'llmConfig' }
  );
  assert.deepEqual(
    llmConfig.resolveLlmConfig(config, 'judge'),
    { model: 'opencode-go/subq-savant-1.4-free', effort: null, source: 'llmConfig' }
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
    orch: 'current',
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
    orch: 'current',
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
        judge: { model: 'opencode-go/subq-savant-1.4-free', effort: 'ultra' }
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
          orch: 'current', implement: 'current', test: 'current', judge: 'current',
          reviewer: 'current', fixer: 'current', ship: 'current', retro: 'current', refine: 'current'
        },
        opencode: {
          orch: 'current',
          implement: { model: 'opencode-go/beam-contributor', effort: 'high' },
          test: { model: 'opencode-go/beam-contributor', effort: 'high' },
          judge: { model: 'opencode-go/subq-savant-1.4-free', effort: 'high' },
          reviewer: { model: 'opencode-go/beam-contributor', effort: 'high' },
          fixer: { model: 'opencode-go/beam-contributor', effort: 'high' },
          ship: { model: 'opencode-go/beam-contributor', effort: 'high' },
          retro: { model: 'opencode-go/beam-contributor', effort: 'high' },
          refine: { model: 'opencode-go/subq-savant-1.4-free', effort: 'default' }
        },
        antigravity: {
          orch: 'current',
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
        orch: 'current', implement: 'current', test: 'current', judge: 'current',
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
          orch: 'current', implement: 'current', test: 'current', judge: 'current',
          reviewer: 'current', fixer: 'current', ship: 'current', retro: 'current', refine: 'current'
        },
        antigravity: {
          orch: 'current',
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
        orch: 'current', implement: 'current', test: 'current', judge: 'current',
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
  orch: { model: 'current', effort: null },
  implement: { model: 'opencode-go/beam-contributor', effort: 'high' },
  test: { model: 'opencode-go/beam-contributor', effort: 'high' },
  judge: { model: 'opencode-go/subq-savant-1.4-free', effort: 'high' },
  reviewer: { model: 'opencode-go/beam-contributor', effort: 'high' },
  fixer: { model: 'opencode-go/beam-contributor', effort: 'high' },
  ship: { model: 'opencode-go/beam-contributor', effort: 'high' },
  retro: { model: 'opencode-go/beam-contributor', effort: 'high' },
  refine: { model: 'opencode-go/subq-savant-1.4-free', effort: 'default' }
};

const EXPECTED_OPENCODE_MAX = {
  orch: { model: 'current', effort: null },
  implement: { model: 'opencode-go/muse-ember-1.1', effort: 'max' },
  test: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'max' },
  judge: { model: 'opencode-go/kimi-k3.1-pro-fast', effort: 'high' },
  reviewer: { model: 'opencode-go/muse-ember-1.1', effort: 'high' },
  fixer: { model: 'opencode-go/kimi-k3.1-pro-fast', effort: 'high' },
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
    orch: 'current',
    implement: { model: 'opencode-go/muse-ember-1.1', effort: 'max' },
    judge: { model: 'opencode-go/kimi-k3.1-pro-fast', effort: 'high' }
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
  assert.deepEqual(
    llmConfig.resolveLlmConfig(config, 'orch'),
    { model: 'current', effort: null, source: 'llmConfig' }
  );
  assert.deepEqual(
    llmConfig.resolveLlmConfig(config, 'implement'),
    { model: 'opencode-go/muse-ember-1.1', effort: 'max', source: 'llmConfig' }
  );
  assert.deepEqual(
    llmConfig.resolveLlmConfig(config, 'judge'),
    { model: 'opencode-go/kimi-k3.1-pro-fast', effort: 'high', source: 'llmConfig' }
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
      orch: { model: 'current' },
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
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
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
      orch: 'current',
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
      writeCheckConfig(tmpDir, configWithActiveBuiltin(name, { availableModels }));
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
      writeCheckConfig(tmpDir, configWithActiveBuiltin(name));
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
    orch: 'current',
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
        judge: { model: 'opencode-go/kimi-k3.1-pro-fast', effort: 'ultra' }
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
      availableModels: ['opencode-go/beam-contributor', 'opencode-go/subq-savant-1.4-free']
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
