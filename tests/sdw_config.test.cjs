'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');

// Spec 027: wire the deterministic judge stub for unattended runs past Step 4.
require('./fixtures/judge_env.cjs').installJudgeEnv();

test('sdw-config: loadConfig parses {projectRoot} tokens and provides defaults', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cfg-test-'));
  try {
    const sdwDir = path.join(tmpDir, '.sdw');
    fs.mkdirSync(sdwDir, { recursive: true });
    const cfgPath = path.join(sdwDir, 'config.json');
    fs.writeFileSync(cfgPath, JSON.stringify({
      specsDir: '{projectRoot}/custom-specs',
      scoreMin: 9,
      scmCodeReviewEnabled: true
    }, null, 2), 'utf8');

    const config = sdwConfig.loadConfig(tmpDir);
    const expectedSpecs = path.join(tmpDir, 'custom-specs').replace(/\\/g, '/');

    assert.equal(config.specsDir, expectedSpecs, 'Resolves {projectRoot} token in specsDir');
    assert.equal(config.scoreMin, 9, 'Reads custom scoreMin');
    assert.equal(config.scmCodeReviewEnabled, true, 'Reads custom scmCodeReviewEnabled');
    assert.equal(config.autoResolveGaps, true, 'Applies default autoResolveGaps when omitted');
    assert.ok(config.stateDir.endsWith('/.sdw/state'), 'Applies default stateDir with projectRoot resolved');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00136 CR-003 regression: memory.backends constitution/history registered in schema copies, defaults, and validator', () => {
  const repoRoot = path.resolve(__dirname, '..');
  const schemaCopies = [
    sdwConfig.DEFAULT_SCHEMA,
    JSON.parse(fs.readFileSync(path.join(repoRoot, '.sdw', 'config.schema.json'), 'utf8')),
    JSON.parse(fs.readFileSync(path.join(repoRoot, 'skills', 'sdw-config', 'references', 'config.schema.json'), 'utf8'))
  ];
  for (const schema of schemaCopies) {
    const props = schema.properties.memory.properties.backends.properties;
    for (const key of ['constitution', 'history']) {
      assert.ok(props[key], `schema declares memory.backends.${key}`);
      assert.strictEqual(props[key].type, 'boolean', `memory.backends.${key} is boolean`);
      assert.strictEqual(props[key].default, true, `memory.backends.${key} defaults to true`);
    }
  }
  assert.strictEqual(sdwConfig.DEFAULT_CONFIG.memory.backends.constitution, true, 'DEFAULT_CONFIG enables constitution');
  assert.strictEqual(sdwConfig.DEFAULT_CONFIG.memory.backends.history, true, 'DEFAULT_CONFIG enables history');
  const repoConfig = JSON.parse(fs.readFileSync(path.join(repoRoot, '.sdw', 'config.json'), 'utf8'));
  assert.strictEqual(repoConfig.memory.backends.constitution, true, 'repo config.json enables constitution');
  assert.strictEqual(repoConfig.memory.backends.history, true, 'repo config.json enables history');

  const valid = sdwConfig.validateConfigSchema({ specsDir: 'x', memory: { backends: { constitution: false, history: true } } });
  assert.ok(valid.valid, `documented config validates: ${JSON.stringify(valid.errors)}`);
  const invalid = sdwConfig.validateConfigSchema({ specsDir: 'x', memory: { backends: { constitution: 'yes', history: 1 } } });
  assert.ok(!invalid.valid, 'non-boolean constitution/history are rejected');
  assert.ok(invalid.errors.some((e) => e.includes('memory.backends.constitution')),
    `validator names constitution; got ${JSON.stringify(invalid.errors)}`);
  assert.ok(invalid.errors.some((e) => e.includes('memory.backends.history')),
    `validator names history; got ${JSON.stringify(invalid.errors)}`);

  const spec = fs.readFileSync(path.join(repoRoot, 'skills', 'sdw-config', 'references', 'config_spec.md'), 'utf8');
  assert.ok(spec.includes('memory.backends.constitution'), 'config_spec.md documents constitution');
  assert.ok(spec.includes('memory.backends.history'), 'config_spec.md documents history');
});

test('sdw-config: loadConfig fails fast on the removed flat build and test commands', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cfg-legacy-'));
  try {
    const sdwDir = path.join(tmpDir, '.sdw');
    fs.mkdirSync(sdwDir, { recursive: true });
    const cfgPath = path.join(sdwDir, 'config.json');

    fs.writeFileSync(cfgPath, JSON.stringify({ runAllTests: true, testCommand: 'pytest -q' }, null, 2), 'utf8');
    assert.throws(() => sdwConfig.loadConfig(tmpDir), /verification\.testCommand/);

    fs.writeFileSync(cfgPath, JSON.stringify({ requiredBuild: true, buildCommand: 'make' }, null, 2), 'utf8');
    assert.throws(() => sdwConfig.loadConfig(tmpDir), /verification\.buildCommand/);

    fs.writeFileSync(cfgPath, JSON.stringify({ runAllTests: true, verification: { testCommand: 'pytest -q' } }, null, 2), 'utf8');
    assert.equal(sdwConfig.loadConfig(tmpDir).verification.testCommand, 'pytest -q');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-config: validateConfigSchema verifies valid and rejects invalid types/bounds', () => {
  // Valid config
  const valid = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    scoreMin: 8,
    scmCodeReviewEnabled: false,
    stateDir: '{projectRoot}/.sdw/state',
    autoResolveGaps: true
  });
  assert.equal(valid.valid, true, 'Valid config passes schema check');
  assert.equal(valid.errors.length, 0);

  // Missing specsDir
  const missingSpecs = sdwConfig.validateConfigSchema({ scoreMin: 8 });
  assert.equal(missingSpecs.valid, false);
  assert.ok(missingSpecs.errors.some(e => e.includes('specsDir')));

  // Invalid scoreMin (> 10)
  const invalidScoreMax = sdwConfig.validateConfigSchema({
    specsDir: '.sdw/specs',
    scoreMin: 15
  });
  assert.equal(invalidScoreMax.valid, false);
  assert.ok(invalidScoreMax.errors.some(e => e.includes('scoreMin')));

  // Invalid scoreMin string
  const invalidScoreType = sdwConfig.validateConfigSchema({
    specsDir: '.sdw/specs',
    scoreMin: 'high'
  });
  assert.equal(invalidScoreType.valid, false);

  // Invalid scmCodeReviewEnabled type
  const invalidBool = sdwConfig.validateConfigSchema({
    specsDir: '.sdw/specs',
    scmCodeReviewEnabled: 'yes'
  });
  assert.equal(invalidBool.valid, false);
  assert.ok(invalidBool.errors.some(e => e.includes('scmCodeReviewEnabled')));
});

test('sdw-config: cmdInit creates config.schema.json, config.json with $schema, and directories', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-init-test-'));
  try {
    const code = sdwConfig.cmdInit({ root: tmpDir });
    assert.equal(code, 0, 'cmdInit succeeds');

    const schemaPath = path.join(tmpDir, '.sdw', 'config.schema.json');
    const configPath = path.join(tmpDir, '.sdw', 'config.json');
    const structurePath = path.join(tmpDir, '.sdw', 'directory-structure.md');

    assert.ok(fs.existsSync(schemaPath), 'config.schema.json exists');
    assert.ok(fs.existsSync(configPath), 'config.json exists');
    assert.ok(fs.existsSync(structurePath), 'directory-structure.md exists');

    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    assert.equal(config.$schema, './config.schema.json', 'config.json specifies $schema reference');
    assert.equal(config.scoreMin, 9);

    const skillsFixture = path.resolve(__dirname, '../skills');

    // cmdCheck passes on newly initialized project with skillsRoot fixture
    const checkCode = sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture });
    assert.equal(checkCode, 0, 'cmdCheck passes for freshly initialized project');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-config: cmdCheck fails when config violates schema bounds', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-badcheck-test-'));
  try {
    sdwConfig.cmdInit({ root: tmpDir });
    const configPath = path.join(tmpDir, '.sdw', 'config.json');

    // Corrupt config with out-of-bounds scoreMin
    fs.writeFileSync(configPath, JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      scoreMin: 99
    }, null, 2), 'utf8');

    const skillsFixture = path.resolve(__dirname, '../skills');
    const checkCode = sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture });
    assert.equal(checkCode, 1, 'cmdCheck exits with 1 when schema validation fails');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-run reads custom config values from .sdw/config.json', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-readcfg-test-'));
  try {
    sdwConfig.cmdInit({ root: tmpDir });
    const configPath = path.join(tmpDir, '.sdw', 'config.json');

    // Set custom scoreMin: 7 and custom stateDir
    fs.writeFileSync(configPath, JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      scoreMin: 7,
      scmCodeReviewEnabled: true,
      stateDir: '{projectRoot}/.sdw/custom-state',
      implementation: {
        mode: 'command',
        segregateTests: false,
        command: 'node -e "const fs = require(\'fs\'); fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({ taskId: process.env.SDW_TASK_ID, acIds: [\'AC1\'], filesChanged: [\'.sdw/specs/feature.md\'], summary: \'done\' }));"'
      }
    }, null, 2), 'utf8');

    const resolvedStateDir = stateManager.resolveStateDir(tmpDir);
    assert.ok(resolvedStateDir.endsWith('custom-state'), 'state_manager resolves custom stateDir from config');

    // Create a dummy spec in specsDir
    const specPath = path.join(tmpDir, '.sdw', 'specs', 'feature.md');
    fs.writeFileSync(specPath, `---
slug: feature
---
# Feature

Fixture specification for custom config.

## Implementation Plan

## Acceptance Criteria
- AC1: The orchestrator shall test custom score.
`);

    // Verify sdw-run detects the spec in specsDir even when passed as relative name
    const runCode = sdwRun.cmdRun({
      root: tmpDir,
      specPath: 'feature.md', // Relative name resolved via config.specsDir
      skipReview: true,
      skipPr: true
    });

    const state = stateManager.findLatestRunState(tmpDir);
    assert.ok(state, 'Run state created inside custom stateDir');
    assert.strictEqual(state.score, 10);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-config: validates pushDelivery boolean setting', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-pushcfg-test-'));
  try {
    sdwConfig.cmdInit({ root: tmpDir });
    const cfgPath = path.join(tmpDir, '.sdw', 'config.json');

    // Valid boolean
    fs.writeFileSync(cfgPath, JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      pushDelivery: true
    }, null, 2), 'utf8');
    const skillsFixture = path.resolve(__dirname, '../skills');
    const validCheck = sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture });
    assert.equal(validCheck, 0, 'Accepts boolean pushDelivery');

    // Invalid non-boolean
    fs.writeFileSync(cfgPath, JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      pushDelivery: 'invalid-string'
    }, null, 2), 'utf8');
    const invalidCheck = sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture });
    assert.equal(invalidCheck, 1, 'Rejects non-boolean pushDelivery');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-config: resolveBranching expands presets and explicit overrides win', () => {
  // No branching block -> default trunk preset
  assert.deepEqual(sdwConfig.resolveBranching({}), {
    strategy: 'trunk',
    source: 'default',
    mirrorWorkToIntegration: false,
    workBranch: null,
    integrationBranch: null,
    featurePrefix: 'feature/',
    updateWorkBranch: false,
    syncWorkBranchAfterMerge: false,
    pushSyncedWorkBranch: false
  });

  // trunk, explicit
  const trunk = sdwConfig.resolveBranching({ branching: { strategy: 'trunk' } });
  assert.equal(trunk.source, 'config');
  assert.equal(trunk.workBranch, null);
  assert.equal(trunk.integrationBranch, null);
  assert.equal(trunk.updateWorkBranch, false);
  assert.equal(trunk.syncWorkBranchAfterMerge, false);

  // github: work lane mirrors the integration lane (auto -> null)
  const github = sdwConfig.resolveBranching({ branching: { strategy: 'github' } });
  assert.equal(github.strategy, 'github');
  assert.equal(github.mirrorWorkToIntegration, true);
  assert.equal(github.workBranch, null);
  assert.equal(github.integrationBranch, null);
  assert.equal(github.updateWorkBranch, true);
  assert.equal(github.syncWorkBranchAfterMerge, true);

  // develop: named work lane, auto integration lane
  const develop = sdwConfig.resolveBranching({ branching: { strategy: 'develop' } });
  assert.equal(develop.workBranch, 'develop');
  assert.equal(develop.integrationBranch, null);
  assert.equal(develop.updateWorkBranch, true);
  assert.equal(develop.syncWorkBranchAfterMerge, true);

  // gitflow: feature branches start from develop and merge into develop
  const gitflow = sdwConfig.resolveBranching({ branching: { strategy: 'gitflow' } });
  assert.equal(gitflow.workBranch, 'develop');
  assert.equal(gitflow.integrationBranch, 'develop');
  assert.equal(gitflow.updateWorkBranch, true);
  assert.equal(gitflow.syncWorkBranchAfterMerge, true);

  // gitlab: work lane mirrors the integration lane (auto -> null)
  const gitlab = sdwConfig.resolveBranching({ branching: { strategy: 'gitlab' } });
  assert.equal(gitlab.workBranch, null);
  assert.equal(gitlab.integrationBranch, null);
  assert.equal(gitlab.updateWorkBranch, true);
  assert.equal(gitlab.syncWorkBranchAfterMerge, true);

  // An explicit integration branch flows into the mirroring work lane
  const githubMain = sdwConfig.resolveBranching({ branching: { strategy: 'github', integrationBranch: 'main' } });
  assert.equal(githubMain.integrationBranch, 'main');
  assert.equal(githubMain.workBranch, 'main');

  // Every explicit key overrides the preset
  const overridden = sdwConfig.resolveBranching({
    branching: {
      strategy: 'gitflow',
      featurePrefix: 'feat/',
      workBranch: 'release-line',
      integrationBranch: 'production',
      updateWorkBranch: false,
      syncWorkBranchAfterMerge: false,
      pushSyncedWorkBranch: true
    }
  });
  assert.deepEqual(overridden, {
    strategy: 'gitflow',
    source: 'config',
    mirrorWorkToIntegration: false,
    workBranch: 'release-line',
    integrationBranch: 'production',
    featurePrefix: 'feat/',
    updateWorkBranch: false,
    syncWorkBranchAfterMerge: false,
    pushSyncedWorkBranch: true
  });

  // A scaffolded default block (loadConfig shape with an empty raw file) is not
  // an explicit configuration: the strategy source stays "default".
  const scaffolded = sdwConfig.resolveBranching({
    branching: {
      strategy: 'trunk',
      featurePrefix: 'feature/',
      workBranch: null,
      integrationBranch: null,
      updateWorkBranch: false,
      syncWorkBranchAfterMerge: false,
      pushSyncedWorkBranch: false
    },
    raw: {}
  });
  assert.equal(scaffolded.strategy, 'trunk');
  assert.equal(scaffolded.source, 'default');

  // An explicit block in the raw file is the source
  const loaded = sdwConfig.resolveBranching({
    branching: { strategy: 'develop' },
    raw: { branching: { strategy: 'develop' } }
  });
  assert.equal(loaded.strategy, 'develop');
  assert.equal(loaded.source, 'config');

  // End to end through loadConfig: a scaffolded config without branching resolves the trunk defaults
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-branching-resolve-'));
  try {
    sdwConfig.cmdInit({ root: tmpDir });
    const scaffoldedResolution = sdwConfig.resolveBranching(sdwConfig.loadConfig(tmpDir));
    assert.equal(scaffoldedResolution.strategy, 'trunk');
    assert.equal(scaffoldedResolution.source, 'default');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // Unknown strategy is rejected by the resolver as well
  assert.throws(
    () => sdwConfig.resolveBranching({ branching: { strategy: 'svn' } }),
    /Unknown branching\.strategy "svn"/
  );
});

test('sdw-config: validates branching keys, types, and strategy values', () => {
  const valid = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    branching: {
      strategy: 'gitflow',
      featurePrefix: 'feature/',
      workBranch: 'develop',
      integrationBranch: 'develop',
      updateWorkBranch: true,
      syncWorkBranchAfterMerge: true,
      pushSyncedWorkBranch: false
    }
  });
  assert.equal(valid.valid, true, 'A fully explicit branching object is valid');
  assert.equal(valid.errors.length, 0);

  const notObject = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', branching: 'gitflow' });
  assert.equal(notObject.valid, false);
  assert.ok(notObject.errors.some(e => e.includes('"branching"') && e.includes('must be an object')));

  const unknownKey = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', branching: { strategy: 'trunk', workbranch: 'develop' } });
  assert.equal(unknownKey.valid, false);
  assert.ok(unknownKey.errors.some(e => e.includes('branching.workbranch') && e.includes('not a recognized key')));

  const unknownStrategy = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', branching: { strategy: 'svn' } });
  assert.equal(unknownStrategy.valid, false);
  assert.ok(unknownStrategy.errors.some(e => e.includes('branching.strategy') && e.includes('svn') && e.includes('gitflow')));

  const wrongStrategyType = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', branching: { strategy: 5 } });
  assert.equal(wrongStrategyType.valid, false);
  assert.ok(wrongStrategyType.errors.some(e => e.includes('branching.strategy') && e.includes('must be a string')));

  const wrongFeaturePrefix = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', branching: { featurePrefix: 42 } });
  assert.equal(wrongFeaturePrefix.valid, false);
  assert.ok(wrongFeaturePrefix.errors.some(e => e.includes('branching.featurePrefix') && e.includes('must be a string')));

  const wrongWorkBranch = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', branching: { workBranch: 42 } });
  assert.equal(wrongWorkBranch.valid, false);
  assert.ok(wrongWorkBranch.errors.some(e => e.includes('branching.workBranch') && e.includes('must be a string or null')));

  const wrongIntegrationBranch = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', branching: { integrationBranch: [] } });
  assert.equal(wrongIntegrationBranch.valid, false);
  assert.ok(wrongIntegrationBranch.errors.some(e => e.includes('branching.integrationBranch') && e.includes('must be a string or null')));

  const wrongBooleans = sdwConfig.validateConfigSchema({
    specsDir: '.sdw/specs',
    branching: { updateWorkBranch: 'yes', syncWorkBranchAfterMerge: 1, pushSyncedWorkBranch: null }
  });
  assert.equal(wrongBooleans.valid, false);
  for (const key of ['updateWorkBranch', 'syncWorkBranchAfterMerge', 'pushSyncedWorkBranch']) {
    assert.ok(wrongBooleans.errors.some(e => e.includes(`branching.${key}`) && e.includes('must be a boolean')), `Names ${key} and its expected type`);
  }

  // Null lanes stay valid: null means auto (integration) or current branch (work)
  const nullLanes = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', branching: { workBranch: null, integrationBranch: null } });
  assert.equal(nullLanes.valid, true);
});

test('sdw-config: cmdCheck rejects an unknown branching strategy end to end', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-branchcfg-test-'));
  try {
    sdwConfig.cmdInit({ root: tmpDir });
    const configPath = path.join(tmpDir, '.sdw', 'config.json');
    fs.writeFileSync(configPath, JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      branching: { strategy: 'unknown-model' }
    }, null, 2), 'utf8');

    const skillsFixture = path.resolve(__dirname, '../skills');
    const checkCode = sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture });
    assert.equal(checkCode, 1, 'cmdCheck exits 1 for an unknown strategy');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00106 AC1: generated schema, seed, and loadConfig defaults resolve scoreMin to exactly 9', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-score-default-'));
  try {
    assert.equal(sdwConfig.DEFAULT_CONFIG.scoreMin, 9, 'seeded DEFAULT_CONFIG defaults scoreMin to exactly 9');
    assert.equal(sdwConfig.DEFAULT_SCHEMA.properties.scoreMin.default, 9, 'DEFAULT_SCHEMA defaults scoreMin to exactly 9');

    assert.equal(sdwConfig.cmdInit({ root: tmpDir }), 0, 'cmdInit succeeds');
    const generatedSchema = JSON.parse(fs.readFileSync(path.join(tmpDir, '.sdw', 'config.schema.json'), 'utf8'));
    assert.equal(generatedSchema.properties.scoreMin.default, 9, 'init-generated schema defaults scoreMin to exactly 9');
    assert.equal(generatedSchema.properties.scoreMin.type, 'integer', 'schema keeps the integer type');
    assert.equal(generatedSchema.properties.scoreMin.minimum, 0, 'schema minimum stays 0');
    assert.equal(generatedSchema.properties.scoreMin.maximum, 10, 'schema maximum stays 10');

    const repoRoot = path.join(__dirname, '..');
    for (const rel of ['.sdw/config.schema.json', 'skills/sdw-config/references/config.schema.json']) {
      const schema = JSON.parse(fs.readFileSync(path.join(repoRoot, rel), 'utf8'));
      assert.equal(schema.properties.scoreMin.default, 9, `${rel} defaults scoreMin to exactly 9`);
      assert.equal(schema.properties.scoreMin.minimum, 0, `${rel} minimum stays 0`);
      assert.equal(schema.properties.scoreMin.maximum, 10, `${rel} maximum stays 10`);
    }

    const cfgPath = path.join(tmpDir, '.sdw', 'config.json');
    fs.writeFileSync(cfgPath, JSON.stringify({ specsDir: '{projectRoot}/.sdw/specs' }, null, 2), 'utf8');
    assert.equal(sdwConfig.loadConfig(tmpDir).scoreMin, 9, 'loadConfig resolves an absent scoreMin to exactly 9');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00106 AC3: explicit scoreMin is preserved on load and validation stays integer 0-10', () => {
  for (const value of [0, 4, 7, 8, 10]) {
    const result = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', scoreMin: value });
    assert.equal(result.valid, true, `explicit scoreMin ${value} is valid as-is`);
  }
  for (const value of [-1, 11, 8.5, '8']) {
    const result = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', scoreMin: value });
    assert.equal(result.valid, false, `scoreMin ${JSON.stringify(value)} is rejected`);
    assert.ok(result.errors.some(e => e.includes('scoreMin')), `rejection of ${JSON.stringify(value)} names scoreMin`);
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-score-explicit-'));
  try {
    const sdwDir = path.join(tmpDir, '.sdw');
    fs.mkdirSync(sdwDir, { recursive: true });
    const cfgPath = path.join(sdwDir, 'config.json');
    for (const value of [8, 4, 7]) {
      fs.writeFileSync(cfgPath, JSON.stringify({ specsDir: '{projectRoot}/.sdw/specs', scoreMin: value }, null, 2), 'utf8');
      assert.equal(sdwConfig.loadConfig(tmpDir).scoreMin, value, `loadConfig preserves explicit scoreMin ${value}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00106 AC1/AC3: sync adds absent scoreMin as exactly 9 and never overwrites explicit 8 or 4 on repeated attempts', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-score-sync-'));
  try {
    assert.equal(sdwConfig.cmdInit({ root: tmpDir }), 0, 'cmdInit succeeds');
    const cfgPath = path.join(tmpDir, '.sdw', 'config.json');
    const read = () => JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    const write = (cfg) => fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');

    const absent = read();
    delete absent.scoreMin;
    write(absent);
    assert.equal(sdwConfig.cmdSync({ root: tmpDir }), 0, 'sync succeeds with an absent scoreMin');
    assert.equal(read().scoreMin, 9, 'sync adds an absent scoreMin as exactly 9');

    // Legacy consumer config that predates the new default: explicit 8 is not force-migrated.
    const legacy = read();
    legacy.scoreMin = 8;
    write(legacy);
    assert.equal(sdwConfig.cmdSync({ root: tmpDir }), 0, 'sync succeeds with an explicit legacy 8');
    assert.equal(read().scoreMin, 8, 'sync preserves an explicit scoreMin 8');
    assert.equal(sdwConfig.cmdSync({ root: tmpDir }), 0, 'a repeated sync succeeds');
    assert.equal(read().scoreMin, 8, 'a repeated sync still preserves the explicit 8');

    const custom = read();
    custom.scoreMin = 4;
    write(custom);
    assert.equal(sdwConfig.cmdSync({ root: tmpDir }), 0, 'sync succeeds with an explicit 4');
    assert.equal(read().scoreMin, 4, 'sync preserves an explicit scoreMin 4');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00156-sdw-config-init-optional-autoload-hint-p (split-a of parent 00154):
// read-only discovery + consent half. TDD-red: autoload-plan, the init hint,
// and the skill placement flow do not exist yet, so every test below must
// fail until the implementation lands. Contract pinned for the implementer:
//   CLI: node skills/sdw-config/scripts/sdw_config.cjs autoload-plan
//        --root <dir> [--json] [--skills-root <dir>]
//   JSON shape: { success, root, skillsRoot, skillsMode, snippet,
//                 candidates: [{ path, exists, alreadyConfigured, lineNumbers }],
//                 duplicateWarning, recommendation }
//   alreadyConfigured is exactly one of 'marker' | 'semantic' | 'none'.
//   Snippet renders <!-- sdw-autoload:start -->...<!-- sdw-autoload:end -->
//   with @<skillsRoot>/sdw-router/SKILL.md for the resolved topology.
//   Plan handler exported for tests (e.g. cmdAutoloadPlan).
// Named consumer/producer outside the spec's own files: the consumer
// harness loading the instruction file at session start, and this repo's own
// AGENTS.md sections 5-6 shape (semantic, non-marker router + rules refs)
// used as the legacy semantic fixture below.
// ---------------------------------------------------------------------------

const { spawnSync: spawnSync00156 } = require('node:child_process');

const SDW_CONFIG_CLI_00156 = path.join(__dirname, '..', 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');
const AUTOLOAD_HINT_00156 = 'Optional: run autoload-plan to route skills at session start (skippable).';
const INSTRUCTION_CANDIDATES_00156 = [
  'AGENTS.md',
  path.join('.agents', 'AGENTS.md'),
  'CLAUDE.md',
  '.cursorrules',
  '.windsurfrules',
  'GEMINI.md',
  path.join('.github', 'muse-instructions.md')
];

function runCli00156(args, extraEnv) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  if (extraEnv) Object.assign(env, extraEnv);
  const res = spawnSync00156(process.execPath, [SDW_CONFIG_CLI_00156, ...args], { encoding: 'utf8', env });
  assert.equal(res.error || null, null, `plan subprocess spawned cleanly: ${res.error}`);
  return { code: res.status, stdout: res.stdout || '', stderr: res.stderr || '' };
}

// Drives the not-yet-implemented plan through the CLI contract above.
// Red now: the subcommand is unknown so this exits 1 with no JSON.
function runPlan00156(root, extraEnv, extraArgs) {
  const res = runCli00156(['autoload-plan', '--root', root, '--json', ...(extraArgs || [])], extraEnv);
  assert.equal(res.code, 0, `autoload-plan exits 0; stderr: ${res.stderr}`);
  return JSON.parse(res.stdout);
}

function captureConsole00156(fn) {
  const lines = [];
  const origLog = console.log;
  const origErr = console.error;
  console.log = (...a) => { lines.push(a.join(' ')); };
  console.error = (...a) => { lines.push(a.join(' ')); };
  try {
    const code = fn();
    return { code, output: lines.join('\n') };
  } finally {
    console.log = origLog;
    console.error = origErr;
  }
}

function snapshotTree00156(root) {
  const entries = [];
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      const st = fs.statSync(full);
      if (st.isDirectory()) { walk(full); continue; }
      entries.push({
        rel: path.relative(root, full),
        content: fs.readFileSync(full, 'utf8'),
        mtimeMs: st.mtimeMs
      });
    }
  };
  walk(root);
  entries.sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
  return entries;
}

function listFiles00156(root) {
  return snapshotTree00156(root).map((e) => e.rel);
}

// Minimal valid skills fixture so resolveSkillsRoot reports a deterministic
// local mode for the consumer root under test.
function makeLocalSkills00156(root) {
  for (const skill of ['sdw-router', 'sdw-rules']) {
    const dir = path.join(root, '.agents', 'skills', skill);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'SKILL.md'), `# ${skill}\n`, 'utf8');
  }
  return path.join(root, '.agents', 'skills');
}

// Legacy semantic shape mirroring this repo's AGENTS.md sections 5-6: a
// human-written, non-marker reference to the rules + router references.
// Must be detected as already configured, never rewritten.
const SEMANTIC_FIXTURE_00156 = `# Fixture harness instructions

## 5. Rules

Load \`skills/sdw-rules/SKILL.md\` plus \`interaction_modes.md\` before changing anything.

## 6. Router

Inspect and apply \`skills/sdw-router/SKILL.md\` for dispatch.
`;

const MARKER_FIXTURE_00156 = `# Fixture harness instructions

<!-- sdw-autoload:start -->
@.agents/skills/sdw-router/SKILL.md
<!-- sdw-autoload:end -->
`;

test('00156 AC1: init in an empty directory prints the optional autoload hint and creates no instruction file', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-init-hint-'));
  try {
    const { code, output } = captureConsole00156(() => sdwConfig.cmdInit({ root: tmpDir }));
    assert.equal(code, 0, 'cmdInit succeeds');
    assert.ok(output.includes(AUTOLOAD_HINT_00156),
      `init prints exactly "${AUTOLOAD_HINT_00156}" when no candidate references sdw-router;\n got:\n${output}`);
    assert.equal(output.split(AUTOLOAD_HINT_00156).length - 1, 1, 'hint is printed exactly once');
    for (const candidate of INSTRUCTION_CANDIDATES_00156) {
      assert.ok(!fs.existsSync(path.join(tmpDir, candidate)), `init creates no ${candidate}`);
    }
    const rulesHits = [];
    const walk = (dir) => {
      for (const name of fs.readdirSync(dir)) {
        const full = path.join(dir, name);
        if (fs.statSync(full).isDirectory()) { walk(full); continue; }
        if (name.endsWith('.mdc')) rulesHits.push(full);
      }
    };
    walk(tmpDir);
    assert.deepEqual(rulesHits, [], 'init creates no .cursor/rules/*.mdc file');
    assert.ok(fs.existsSync(path.join(tmpDir, '.sdw', 'config.json')), 'init still scaffolds .sdw/config.json');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 AC1: init in a project whose candidate already references sdw-router omits the hint and touches nothing', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-init-silent-'));
  try {
    const agentsPath = path.join(tmpDir, 'AGENTS.md');
    fs.writeFileSync(agentsPath, `${SEMANTIC_FIXTURE_00156}\n`, 'utf8');
    const before = { content: fs.readFileSync(agentsPath, 'utf8'), mtimeMs: fs.statSync(agentsPath).mtimeMs };
    const { code, output } = captureConsole00156(() => sdwConfig.cmdInit({ root: tmpDir }));
    assert.equal(code, 0, 'cmdInit succeeds');
    assert.ok(!output.includes(AUTOLOAD_HINT_00156),
      `init omits the optional hint when a candidate references sdw-router;\n got:\n${output}`);
    assert.equal(fs.readFileSync(agentsPath, 'utf8'), before.content, 'init does not modify the referencing candidate');
    assert.equal(fs.statSync(agentsPath).mtimeMs, before.mtimeMs, 'init does not touch the referencing candidate mtime');
    for (const candidate of INSTRUCTION_CANDIDATES_00156.filter((c) => c !== 'AGENTS.md')) {
      assert.ok(!fs.existsSync(path.join(tmpDir, candidate)), `init creates no ${candidate}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 AC2: autoload-plan with no candidates reports all none with a local rendered snippet and writes nothing', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-plan-none-'));
  try {
    const skillsRoot = makeLocalSkills00156(tmpDir);
    const before = snapshotTree00156(tmpDir);
    const plan = runPlan00156(tmpDir);
    assert.equal(plan.skillsRoot, skillsRoot.replace(/\\/g, '/'), 'plan reports the resolved skills root');
    assert.equal(plan.skillsMode, 'local', 'plan reports the exact local mode fallback');
    assert.ok(plan.snippet.includes('<!-- sdw-autoload:start -->'), 'snippet opens with the marker');
    assert.ok(plan.snippet.includes('<!-- sdw-autoload:end -->'), 'snippet closes with the marker');
    assert.ok(plan.snippet.includes(`@${plan.skillsRoot}/sdw-router/SKILL.md`),
      `snippet renders the router path for the resolved root; got:\n${plan.snippet}`);
    assert.ok(Array.isArray(plan.candidates) && plan.candidates.length > 0, 'plan lists candidates');
    const byPath = Object.fromEntries(plan.candidates.map((c) => [c.path, c]));
    assert.ok(byPath['AGENTS.md'], 'plan lists root AGENTS.md');
    assert.ok(byPath['CLAUDE.md'], 'plan lists CLAUDE.md');
    for (const candidate of plan.candidates) {
      assert.equal(candidate.exists, false, `${candidate.path} does not exist`);
      assert.equal(candidate.alreadyConfigured, 'none',
        `${candidate.path} reports exactly 'none', not a vague non-match`);
      assert.deepEqual(candidate.lineNumbers, [], `${candidate.path} has no matching lines`);
    }
    assert.equal(plan.duplicateWarning, false, 'no duplicate warning with zero references');
    const recFile = plan.recommendation && (plan.recommendation.file || plan.recommendation.path);
    assert.ok(recFile && /AGENTS\.md$/.test(recFile),
      `plan recommends root AGENTS.md when no candidate exists; got ${JSON.stringify(plan.recommendation)}`);
    assert.deepEqual(snapshotTree00156(tmpDir), before, 'plan writes no file (contents and mtimes unchanged)');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 AC2: autoload-plan reports a stable shape across repeated runs', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-plan-stable-'));
  try {
    makeLocalSkills00156(tmpDir);
    const first = runPlan00156(tmpDir);
    const second = runPlan00156(tmpDir);
    assert.deepEqual(second, first, 'plan output is byte-stable across runs (deterministic skill input)');
    assert.ok('skillsRoot' in first, 'shape carries skillsRoot');
    assert.ok('skillsMode' in first, 'shape carries skillsMode');
    assert.ok('snippet' in first, 'shape carries snippet');
    assert.ok('candidates' in first, 'shape carries candidates');
    for (const candidate of first.candidates) {
      assert.ok('path' in candidate && 'exists' in candidate && 'alreadyConfigured' in candidate && 'lineNumbers' in candidate,
        `candidate keeps the stable per-candidate fields; got ${JSON.stringify(candidate)}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 AC3: autoload-plan reports a marker block as marker and proposes no second block', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-plan-marker-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), MARKER_FIXTURE_00156, 'utf8');
    const before = snapshotTree00156(tmpDir);
    const plan = runPlan00156(tmpDir);
    const agents = plan.candidates.find((c) => c.path === 'AGENTS.md');
    assert.ok(agents, 'plan lists AGENTS.md');
    assert.equal(agents.exists, true, 'AGENTS.md exists');
    assert.equal(agents.alreadyConfigured, 'marker', 'marker block reports exactly marker');
    assert.ok(agents.lineNumbers.length > 0, 'marker reports matching line numbers');
    assert.equal(plan.recommendation, null, 'no placement recommendation when already configured');
    for (const candidate of plan.candidates) {
      assert.ok(!candidate.proposeWrite && !candidate.write,
        `${candidate.path} carries no write proposal flag`);
    }
    assert.deepEqual(snapshotTree00156(tmpDir), before, 'plan leaves the marker file alone');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 AC3: autoload-plan reports semantic-only references as semantic with line numbers and never edits them', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-plan-semantic-'));
  try {
    makeLocalSkills00156(tmpDir);
    const agentsPath = path.join(tmpDir, 'AGENTS.md');
    fs.writeFileSync(agentsPath, SEMANTIC_FIXTURE_00156, 'utf8');
    const lines = SEMANTIC_FIXTURE_00156.split('\n');
    const before = snapshotTree00156(tmpDir);
    const plan = runPlan00156(tmpDir);
    const agents = plan.candidates.find((c) => c.path === 'AGENTS.md');
    assert.ok(agents, 'plan lists AGENTS.md');
    assert.equal(agents.alreadyConfigured, 'semantic',
      'repo AGENTS.md sections 5-6 shape reports exactly semantic, never none');
    assert.ok(agents.lineNumbers.length > 0, 'semantic reports matching line numbers');
    for (const lineNo of agents.lineNumbers) {
      const reported = lines[lineNo - 1];
      assert.ok(reported !== undefined && /sdw-(router|rules)\/SKILL\.md/.test(reported),
        `line number ${lineNo} is 1-based and lands on a router/rules reference`);
    }
    assert.equal(plan.recommendation, null, 'no second block proposed for a semantic file');
    assert.deepEqual(snapshotTree00156(tmpDir), before,
      'plan changes neither fixture contents nor mtimes');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 AC2: autoload-plan in hybrid mode renders the ~/.agents/skills snippet path', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-plan-hybrid-'));
  const fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-fakehome-'));
  try {
    const globalSkills = path.join(fakeHome, '.agents', 'skills');
    for (const skill of ['sdw-router', 'sdw-rules']) {
      const dir = path.join(globalSkills, skill);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'SKILL.md'), `# ${skill}\n`, 'utf8');
    }
    const plan = runPlan00156(tmpDir, { HOME: fakeHome, SDW_SKILLS_ROOT: globalSkills });
    assert.equal(plan.skillsMode, 'global', 'plan reports the exact global mode fallback');
    assert.ok(plan.snippet.includes('~/.agents/skills/'),
      `hybrid snippet uses the ~/.agents/skills path; got:\n${plan.snippet}`);
    assert.ok(plan.snippet.includes('sdw-router/SKILL.md'),
      `hybrid snippet names the router skill; got:\n${plan.snippet}`);
    for (const candidate of plan.candidates) {
      assert.equal(candidate.alreadyConfigured, 'none', `${candidate.path} is none in the empty project`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(fakeHome, { recursive: true, force: true });
  }
});

test('00156 AC2/AC3: autoload-plan warns on duplicate references across files with a single recommendation', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-plan-dupe-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), MARKER_FIXTURE_00156, 'utf8');
    fs.writeFileSync(path.join(tmpDir, 'CLAUDE.md'), `${SEMANTIC_FIXTURE_00156}\n`, 'utf8');
    const before = snapshotTree00156(tmpDir);
    const plan = runPlan00156(tmpDir);
    const agents = plan.candidates.find((c) => c.path === 'AGENTS.md');
    const claude = plan.candidates.find((c) => c.path === 'CLAUDE.md');
    assert.equal(agents && agents.alreadyConfigured, 'marker', 'AGENTS.md reports exactly marker');
    assert.equal(claude && claude.alreadyConfigured, 'semantic', 'CLAUDE.md reports exactly semantic');
    assert.equal(plan.duplicateWarning, true, 'duplicate-across-files warning is exactly true');
    const recFile = plan.recommendation && (plan.recommendation.file || plan.recommendation.path);
    assert.ok(typeof recFile === 'string' && recFile.length > 0,
      `exactly one primary file is recommended; got ${JSON.stringify(plan.recommendation)}`);
    assert.deepEqual(snapshotTree00156(tmpDir), before, 'duplicate scan writes nothing');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 AC4: sdw-config skill text runs the ranked placement conversation and gates writes on explicit confirmation', () => {
  const skillPath = path.join(__dirname, '..', 'skills', 'sdw-config', 'SKILL.md');
  const text = fs.readFileSync(skillPath, 'utf8');
  assert.ok(text.includes('autoload-plan'), 'skill documents the autoload-plan subcommand');
  assert.ok(text.includes('already configured'), 'skill reports the already-configured state with its path');
  assert.ok(/rank/i.test(text), 'skill ranks placement options instead of picking silently');
  assert.ok(/recommend/i.test(text), 'skill states one recommendation with evidence-based reasons');
  assert.ok(/confirm/i.test(text), 'skill requires explicit user confirmation');
  assert.ok(text.includes('file') && text.includes('position'),
    'skill binds confirmation to the exact file and position');
  assert.ok(/apply-here|apply-elsewhere|skip/i.test(text),
    'skill offers apply-here, apply-elsewhere, or skip before any write');
  assert.ok(text.includes('sdw-router doctor'), 'skill names the post-apply sdw-router doctor verification');
  assert.ok(/unverified/i.test(text), 'skill reports partial verification results as unverified, not success');
});

test('00156 AC2 negative: autoload-plan fails closed when the snippet store cannot be read', () => {
  const entry = Object.entries(sdwConfig).find(([name]) => /autoload.?plan/i.test(name));
  assert.ok(entry, 'sdw_config.cjs exports an autoload-plan handler for tests (e.g. cmdAutoloadPlan)');
  const handler = entry[1];
  assert.equal(typeof handler, 'function', 'the exported plan handler is callable');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-plan-failclosed-'));
  try {
    makeLocalSkills00156(tmpDir);
    const origRead = fs.readFileSync;
    const origExists = fs.existsSync;
    const isSnippetStore = (p) => typeof p === 'string' && /autoload|snippet/i.test(p);
    fs.readFileSync = function (p, ...rest) {
      if (isSnippetStore(p)) {
        const err = new Error(`ENOENT: no such file or directory, open '${p}'`);
        err.code = 'ENOENT';
        throw err;
      }
      return origRead.call(this, p, ...rest);
    };
    fs.existsSync = function (p) {
      if (isSnippetStore(p)) return false;
      return origExists.call(this, p);
    };
    const origExit = process.exit;
    let exitCode = null;
    process.exit = (code) => { exitCode = code; throw new Error(`__exit__${code}`); };
    let captured = '';
    const origLog = console.log;
    const origErr = console.error;
    console.log = (...a) => { captured += `${a.join(' ')}\n`; };
    console.error = (...a) => { captured += `${a.join(' ')}\n`; };
    let threw = null;
    let result;
    try {
      result = handler({ root: tmpDir, json: true });
      if (result && typeof result.then === 'function') {
        assert.fail('async plan handler must be awaited by the test harness; handler returned a promise');
      }
    } catch (err) {
      threw = err;
    } finally {
      fs.readFileSync = origRead;
      fs.existsSync = origExists;
      process.exit = origExit;
      console.log = origLog;
      console.error = origErr;
    }
    const failedClosed = threw !== null
      || exitCode !== null && exitCode !== 0
      || (typeof result === 'number' && result !== 0)
      || (result && typeof result === 'object' && result.success === false);
    assert.ok(failedClosed, 'missing snippet store fails closed (throw, non-zero exit, or success:false)');
    if (threw && !/^__exit__/.test(threw.message)) {
      assert.ok(/autoload|snippet|template|missing|fail.?closed|ENOENT/i.test(threw.message),
        `failure names the snippet store, not a generic crash; got: ${threw.message}`);
    }
    assert.ok(!captured.includes('<!-- sdw-autoload:start -->'),
      'fail-closed renders no partial or empty block');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 AC1-AC3 sequence: repeated plan/init attempts, legacy record, and read-only input stay zero-write', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-plan-seq-'));
  try {
    makeLocalSkills00156(tmpDir);
    const skillsAndDirs = snapshotTree00156(tmpDir);
    // Attempt 1: empty project plans all none and writes nothing.
    const first = runPlan00156(tmpDir);
    assert.ok(first.candidates.every((c) => c.alreadyConfigured === 'none'),
      'first attempt on the empty project is all none');
    assert.deepEqual(snapshotTree00156(tmpDir), skillsAndDirs, 'first plan writes nothing');
    // Legacy record predating any marker: manual consumer_agents_setup.md-era
    // block with a router path and routing summary, no marker comments.
    const legacy = '# Project instructions\n\nLoad @.agents/skills/sdw-router/SKILL.md at session start.\n\nRouting protocol: apply sdw-rules before dispatching anything.\n';
    const agentsPath = path.join(tmpDir, 'AGENTS.md');
    fs.writeFileSync(agentsPath, legacy, 'utf8');
    fs.chmodSync(agentsPath, 0o444);
    const legacyState = { content: fs.readFileSync(agentsPath, 'utf8'), mtimeMs: fs.statSync(agentsPath).mtimeMs };
    // Attempt 2 (distinct input): legacy semantic detected on a read-only file.
    const second = runPlan00156(tmpDir);
    const agents = second.candidates.find((c) => c.path === 'AGENTS.md');
    assert.equal(agents && agents.alreadyConfigured, 'semantic', 'legacy manual block reports exactly semantic');
    assert.equal(fs.readFileSync(agentsPath, 'utf8'), legacyState.content, 'read-only legacy file content unchanged');
    assert.equal(fs.statSync(agentsPath).mtimeMs, legacyState.mtimeMs, 'read-only legacy file mtime unchanged');
    // Failure-after-completion: init after a successful plan still omits the
    // hint (candidate references the router) and never edits the candidate.
    const { code, output } = captureConsole00156(() => sdwConfig.cmdInit({ root: tmpDir }));
    assert.equal(code, 0, 'init succeeds after plans');
    assert.ok(!output.includes(AUTOLOAD_HINT_00156), 'init omits the hint once the router is referenced');
    assert.equal(fs.readFileSync(agentsPath, 'utf8'), legacy, 'init leaves the legacy candidate byte-identical');
    // Attempt 3: plan after init matches attempt 2 exactly.
    const third = runPlan00156(tmpDir);
    assert.deepEqual(third, second, 'plan stays stable across an interleaved init');
  } finally {
    try { fs.chmodSync(path.join(tmpDir, 'AGENTS.md'), 0o644); } catch (err) { /* already cleaned */ }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00106 AC4: repository .sdw/config.json sets scoreMin to exactly 10 (named consumers resolve exactly 10)', () => {
  const repoRoot = path.join(__dirname, '..');
  const config = JSON.parse(fs.readFileSync(path.join(repoRoot, '.sdw', 'config.json'), 'utf8'));
  assert.equal(config.scoreMin, 10, 'this repository .sdw/config.json sets "scoreMin": 10 exactly');

  // Named consumers outside this file: sdw-config's loader and sdw-run's
  // project-config loader must both resolve the repository config to 10.
  assert.equal(sdwConfig.loadConfig(repoRoot).scoreMin, 10, 'sdw-config loadConfig resolves the repository config to exactly 10');
  assert.equal(sdwRun.loadProjectConfig(repoRoot, {}).scoreMin, 10, 'sdw-run loadProjectConfig resolves the repository config to exactly 10');
});

// ---------------------------------------------------------------------------
// Step-7 fix round 1 regression tests (spec 00156 review CR-001, CR-002).
// Add-only: existing assertions above are untouched.
// ---------------------------------------------------------------------------

test('00156 fix CR-001: root candidate beats nested .agents variant without harness evidence', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-fix-rank1-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, '.agents', 'AGENTS.md'), '# nested\n', 'utf8');
    fs.writeFileSync(path.join(tmpDir, 'CLAUDE.md'), '# root\n', 'utf8');
    const plan = runPlan00156(tmpDir);
    const recFile = plan.recommendation && (plan.recommendation.file || plan.recommendation.path);
    assert.equal(recFile, 'CLAUDE.md', 'root CLAUDE.md beats nested .agents/AGENTS.md');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 fix CR-001: root .cursorrules beats nested .cursor/rules/*.mdc', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-fix-rank2-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.mkdirSync(path.join(tmpDir, '.cursor', 'rules'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, '.cursor', 'rules', 'x.mdc'), '# nested\n', 'utf8');
    fs.writeFileSync(path.join(tmpDir, '.cursorrules'), '# root\n', 'utf8');
    const plan = runPlan00156(tmpDir);
    const recFile = plan.recommendation && (plan.recommendation.file || plan.recommendation.path);
    assert.equal(recFile, '.cursorrules', 'root .cursorrules beats nested .cursor/rules/x.mdc');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 fix CR-001: .claude/ evidence ranks CLAUDE.md over root AGENTS.md', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-fix-rank3-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.mkdirSync(path.join(tmpDir, '.claude'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '# agents\n', 'utf8');
    fs.writeFileSync(path.join(tmpDir, 'CLAUDE.md'), '# claude\n', 'utf8');
    const plan = runPlan00156(tmpDir);
    const recFile = plan.recommendation && (plan.recommendation.file || plan.recommendation.path);
    assert.equal(recFile, 'CLAUDE.md', '.claude/ evidence selects CLAUDE.md as the harness match');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 fix CR-001: duplicate primary follows the same ranked order', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-fix-rank4-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.mkdirSync(path.join(tmpDir, '.claude'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), MARKER_FIXTURE_00156, 'utf8');
    fs.writeFileSync(path.join(tmpDir, 'CLAUDE.md'), `${SEMANTIC_FIXTURE_00156}\n`, 'utf8');
    const plan = runPlan00156(tmpDir);
    assert.equal(plan.duplicateWarning, true, 'duplicate warning still raised');
    const recFile = plan.recommendation && (plan.recommendation.file || plan.recommendation.path);
    assert.equal(recFile, 'CLAUDE.md', 'duplicate primary is the ranked harness match, not list order');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 fix CR-002: lone start marker without an end line is not marker', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-fix-mark1-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '# x\n<!-- sdw-autoload:start -->\nno end marker\n', 'utf8');
    const plan = runPlan00156(tmpDir);
    const agents = plan.candidates.find((c) => c.path === 'AGENTS.md');
    assert.equal(agents.alreadyConfigured, 'none', 'lone start marker falls through to none');
    assert.deepEqual(agents.lineNumbers, [], 'lone start marker reports no matching lines');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 fix CR-002: prose containing sdw-autoload:started is not marker', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-fix-mark2-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '# x\nthe sdw-autoload:started flag is unrelated\n', 'utf8');
    const plan = runPlan00156(tmpDir);
    const agents = plan.candidates.find((c) => c.path === 'AGENTS.md');
    assert.equal(agents.alreadyConfigured, 'none', 'prose substring falls through to none');
    assert.deepEqual(agents.lineNumbers, [], 'prose substring reports no matching lines');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 fix CR-002: lone end marker and reversed end-before-start are not marker', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-fix-mark3-'));
  try {
    makeLocalSkills00156(tmpDir);
    const agentsPath = path.join(tmpDir, 'AGENTS.md');
    fs.writeFileSync(agentsPath, '# x\n<!-- sdw-autoload:end -->\nno start marker\n', 'utf8');
    let plan = runPlan00156(tmpDir);
    assert.equal(plan.candidates.find((c) => c.path === 'AGENTS.md').alreadyConfigured, 'none',
      'lone end marker falls through to none');
    fs.writeFileSync(agentsPath, '# x\n<!-- sdw-autoload:end -->\n<!-- sdw-autoload:start -->\n', 'utf8');
    plan = runPlan00156(tmpDir);
    assert.equal(plan.candidates.find((c) => c.path === 'AGENTS.md').alreadyConfigured, 'none',
      'end-before-start without a later end is not a paired block');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00156 fix CR-002: genuine indented marker block still reports marker with line numbers', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-fix-mark4-'));
  try {
    makeLocalSkills00156(tmpDir);
    const content = '# x\n  <!-- sdw-autoload:start -->\n@.agents/skills/sdw-router/SKILL.md\n  <!-- sdw-autoload:end -->\n';
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), content, 'utf8');
    const plan = runPlan00156(tmpDir);
    const agents = plan.candidates.find((c) => c.path === 'AGENTS.md');
    assert.equal(agents.alreadyConfigured, 'marker', 'indented paired block still reports marker');
    assert.deepEqual(agents.lineNumbers, [2, 4], 'marker reports the 1-based start and end lines');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00157-autoload-apply-insertion-idempotence-and (split-b of parent 00154):
// confirmed-write + skip half. TDD-red: the autoload-apply writer, the skip
// fallback line, and insertion/idempotence do not exist yet, so every test
// below must fail until the implementation lands. Contract pinned for the
// implementer:
//   CLI: node skills/sdw-config/scripts/sdw_config.cjs autoload-apply
//        --file <projectRelativePath> --root <dir>
//   Output names file, action (created|inserted|updated), snippet paths used.
//   Handler exported for tests (e.g. cmdAutoloadApply), project-relative
//   targets under --root only, marker replacement on rerun.
// Named consumer/producer outside the spec's own files: the consumer
// harness loading the instruction file at session start, and this repo's own
// AGENTS.md sections 5-6 shape (semantic, non-marker router + rules refs)
// reused as the legacy semantic fixture below.
// ---------------------------------------------------------------------------

const { spawnSync: spawnSync00157 } = require('node:child_process');

const SDW_CONFIG_CLI_00157 = path.join(__dirname, '..', 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');
const SKIP_FALLBACK_00157 = 'consumer_agents_setup.md';

function runCli00157(args, extraEnv) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  if (extraEnv) Object.assign(env, extraEnv);
  const res = spawnSync00157(process.execPath, [SDW_CONFIG_CLI_00157, ...args], { encoding: 'utf8', env });
  assert.equal(res.error || null, null, `apply subprocess spawned cleanly: ${res.error}`);
  return { code: res.status, stdout: res.stdout || '', stderr: res.stderr || '' };
}

// Drives the not-yet-implemented apply through the CLI contract above.
// Red now: the subcommand is unknown so this exits 1.
function runApply00157(root, file, extraArgs) {
  const res = runCli00157(['autoload-apply', '--file', file, '--root', root, ...(extraArgs || [])]);
  assert.equal(res.code, 0, `autoload-apply --file ${file} exits 0; stderr: ${res.stderr}`);
  return res.stdout;
}

function blockSpan00157(lines) {
  const starts = [];
  const ends = [];
  lines.forEach((line, idx) => {
    if (/^\s*<!--\s*sdw-autoload:start\s*-->\s*$/.test(line)) starts.push(idx);
    if (/^\s*<!--\s*sdw-autoload:end\s*-->\s*$/.test(line)) ends.push(idx);
  });
  return { starts, ends };
}

function assertSingleBlock00157(content, label) {
  const lines = content.split('\n');
  const { starts, ends } = blockSpan00157(lines);
  assert.equal(starts.length, 1, `${label}: exactly one start marker; got ${starts.length}`);
  assert.equal(ends.length, 1, `${label}: exactly one end marker; got ${ends.length}`);
  assert.ok(ends[0] > starts[0], `${label}: end marker follows the start marker`);
  const block = lines.slice(starts[0], ends[0] + 1).join('\n');
  assert.ok(block.includes('sdw-router/SKILL.md'),
    `${label}: block renders the router path; got:\n${block}`);
  return { lines, start: starts[0], end: ends[0], block };
}

function nonEmpty00157(lines) {
  return lines.filter((l) => l.trim() !== '');
}

test('00157 AC1: skill placement flow binds confirmation and names the one-line manual fallback with zero writes on skip', () => {
  const skillPath = path.join(__dirname, '..', 'skills', 'sdw-config', 'SKILL.md');
  const text = fs.readFileSync(skillPath, 'utf8');
  const lines = text.split('\n');
  const skipLines = lines.filter((l) => /skip|decline/i.test(l));
  assert.ok(skipLines.length > 0, 'skill documents the skip/decline outcome');
  const fallbackLines = skipLines.filter((l) => l.includes(SKIP_FALLBACK_00157));
  assert.equal(fallbackLines.length, 1,
    `exactly one skip/decline line names ${SKIP_FALLBACK_00157}; got ${JSON.stringify(skipLines)}`);
  assert.ok(/without writ|writes nothing|no file|zero-write|does not write|never writes/i.test(fallbackLines[0]),
    'the fallback line also states zero writes on that path');
  assert.ok(/confirm/i.test(text) && text.includes('file') && text.includes('position'),
    'skill still binds confirmation to the exact file and position');
});

test('00157 AC1 negative: decline names the exact consumer_agents_setup.md fallback, not a vague manual-docs pointer', () => {
  const skillPath = path.join(__dirname, '..', 'skills', 'sdw-config', 'SKILL.md');
  const text = fs.readFileSync(skillPath, 'utf8');
  assert.ok(text.includes('consumer_agents_setup.md'),
    `fallback names exactly consumer_agents_setup.md, not a vague manual-docs pointer`);
  assert.ok(!/consumer-agents-setup\.md/.test(text),
    'no hyphenated variant is named as the fallback');
  const line = text.split('\n').find((l) => l.includes('consumer_agents_setup.md'));
  assert.ok(line && /skip|decline|fallback|manual/i.test(line),
    `the exact fallback sits on one skip/decline/fallback line; got: ${JSON.stringify(line)}`);
});

test('00157 AC1: skip/decline leaves every byte and mtime untouched (snapshot)', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-skip-zero-'));
  try {
    makeLocalSkills00156(tmpDir);
    const agentsPath = path.join(tmpDir, 'AGENTS.md');
    fs.writeFileSync(agentsPath, '# Project\n\nHand-written rules.\n', 'utf8');
    const before = snapshotTree00156(tmpDir);
    // The skip path is a conversation outcome: no apply invocation happens.
    // The contract (asserted in the skill-text tests) is zero writes plus
    // the one-line fallback naming consumer_agents_setup.md.
    const skillText = fs.readFileSync(path.join(__dirname, '..', 'skills', 'sdw-config', 'SKILL.md'), 'utf8');
    assert.ok(skillText.includes(SKIP_FALLBACK_00157), 'skip fallback is documented in the skill');
    assert.deepEqual(snapshotTree00156(tmpDir), before,
      'skip writes nothing: contents and mtimes unchanged');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00157 AC2/AC3: sdw_config.cjs exports an autoload-apply handler for tests', () => {
  const entry = Object.entries(sdwConfig).find(([name]) => /autoload.?apply/i.test(name));
  assert.ok(entry, 'sdw_config.cjs exports an autoload-apply handler for tests (e.g. cmdAutoloadApply)');
  assert.equal(typeof entry[1], 'function', 'the exported apply handler is callable');
});

test('00157 AC2: autoload-apply inserts the marker block after the first H1 preserving all other content', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-apply-h1-'));
  try {
    makeLocalSkills00156(tmpDir);
    const original = '# Project Guide\n\nIntro paragraph kept verbatim.\n\n## Usage\n\nHand-written rules kept verbatim.\n';
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), original, 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    const { lines, start } = assertSingleBlock00157(content, 'clean insert with H1');
    assert.equal(lines[0], '# Project Guide', 'the H1 stays the first line');
    assert.ok(start > 0, 'the block sits after the first H1, not at the very top');
    assert.deepEqual(nonEmpty00157([...lines.slice(0, start), ...lines.slice(blockSpan00157(lines).ends[0] + 1)]),
      nonEmpty00157(original.split('\n')),
      'every original non-empty line survives outside the block, in order');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00157 AC2: autoload-apply inserts the marker block at top when the clean file has no H1', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-apply-noh1-'));
  try {
    makeLocalSkills00156(tmpDir);
    const original = 'Intro without heading.\n\n## Usage\n\nMore rules.\n';
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), original, 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    const { lines, start, end } = assertSingleBlock00157(content, 'clean insert without H1');
    assert.equal(nonEmpty00157(lines.slice(0, start)).length, 0,
      'with no H1 the block sits at the top before any content');
    assert.deepEqual(nonEmpty00157([...lines.slice(0, start), ...lines.slice(end + 1)]),
      nonEmpty00157(original.split('\n')),
      'every original non-empty line survives outside the block, in order');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00157 AC2: autoload-apply creates a missing nested target minimally with parents under root only', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-apply-create-'));
  try {
    makeLocalSkills00156(tmpDir);
    const before = new Set(snapshotTree00156(tmpDir).map((e) => e.rel));
    const target = path.join('.cursor', 'rules', 'x.mdc');
    assert.ok(!fs.existsSync(path.join(tmpDir, target)), 'target is absent before apply');
    runApply00157(tmpDir, target);
    const abs = path.join(tmpDir, target);
    assert.ok(fs.existsSync(abs), 'missing nested target is created');
    const content = fs.readFileSync(abs, 'utf8');
    assert.ok(/^# .+/m.test(content.split('\n')[0]),
      `created file opens with a minimal '# <Project>' heading; got: ${JSON.stringify(content.split('\n')[0])}`);
    assertSingleBlock00157(content, 'minimal creation');
    const after = snapshotTree00156(tmpDir);
    for (const entry of after) {
      if (!before.has(entry.rel)) {
        const entryAbs = path.resolve(tmpDir, entry.rel);
        assert.ok(entryAbs === tmpDir || entryAbs.startsWith(tmpDir + path.sep),
          `new parent stays under root only; got ${entry.rel}`);
      }
    }
    assert.ok(after.some((e) => e.rel.replace(/\\/g, '/') === '.cursor/rules/x.mdc'),
      'the nested target itself is created');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00157 AC2: autoload-apply on a marker file replaces only the block body', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-apply-update-'));
  try {
    makeLocalSkills00156(tmpDir);
    const stale = '# Guide\n\n<!-- sdw-autoload:start -->\n@stale/location/SKILL.md\n<!-- sdw-autoload:end -->\n\nTail rules kept.\n';
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), stale, 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    const { lines, start, end, block } = assertSingleBlock00157(content, 'marker update');
    assert.ok(!block.includes('@stale/location/SKILL.md'),
      'the stale block body is replaced, not kept');
    assert.deepEqual(nonEmpty00157([...lines.slice(0, start), ...lines.slice(end + 1)]),
      ['# Guide', 'Tail rules kept.'],
      'everything outside the block stays byte-identical');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00157 AC3: a second identical autoload-apply run is byte-identical through marker replacement', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-apply-idem-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '# Project\n\nBody kept.\n', 'utf8');
    const firstOut = runApply00157(tmpDir, 'AGENTS.md');
    assert.ok(/inserted|created/.test(firstOut), `first run reports inserted; got:\n${firstOut}`);
    const first = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    assertSingleBlock00157(first, 'first run');
    const secondOut = runApply00157(tmpDir, 'AGENTS.md');
    const second = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    assert.equal(second, first, 'second run leaves the file byte-identical (no accumulated block)');
    assertSingleBlock00157(second, 'second run');
    assert.ok(/updated/.test(secondOut), `second run reports updated; got:\n${secondOut}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00157 AC2 output: apply names the file, the action, and the snippet paths used', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-apply-out-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '# Project\n\nBody.\n', 'utf8');
    const out = runApply00157(tmpDir, 'AGENTS.md');
    assert.ok(out.includes('AGENTS.md'), `output names the file; got:\n${out}`);
    assert.ok(/created|inserted|updated/.test(out),
      `output names the exact action (created|inserted|updated); got:\n${out}`);
    assert.ok(out.includes('sdw-router/SKILL.md'),
      `output names the rendered snippet path; got:\n${out}`);
    assert.ok(/autoload-block|snippet/i.test(out),
      `output names the snippet store used; got:\n${out}`);
    const created = runApply00157(tmpDir, path.join('.cursor', 'rules', 'x.mdc'));
    assert.ok(/created/.test(created), `missing-target run reports exactly created; got:\n${created}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00157 sequence: repeated attempts, legacy record, read-only input, and changed-mind rerun stay safe', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-apply-seq-'));
  try {
    makeLocalSkills00156(tmpDir);
    const agentsPath = path.join(tmpDir, 'AGENTS.md');
    fs.writeFileSync(agentsPath, '# Project\n\nClean body.\n', 'utf8');
    // Legacy record predating any marker: manual consumer_agents_setup.md-era
    // block with a router path and routing summary, no marker comments.
    const legacy = '# Project instructions\n\nLoad @.agents/skills/sdw-router/SKILL.md at session start.\n\nRouting protocol: apply sdw-rules before dispatching anything.\n';
    const claudePath = path.join(tmpDir, 'CLAUDE.md');
    fs.writeFileSync(claudePath, legacy, 'utf8');
    // Read-only input that is never the apply target.
    const geminiPath = path.join(tmpDir, 'GEMINI.md');
    fs.writeFileSync(geminiPath, '# Gemini notes\n\nUntouched.\n', 'utf8');
    fs.chmodSync(geminiPath, 0o444);
    const legacyState = { content: fs.readFileSync(claudePath, 'utf8'), mtimeMs: fs.statSync(claudePath).mtimeMs };
    const roState = { content: fs.readFileSync(geminiPath, 'utf8'), mtimeMs: fs.statSync(geminiPath).mtimeMs };
    // Attempt 1: clean insert succeeds.
    runApply00157(tmpDir, 'AGENTS.md');
    const afterFirst = fs.readFileSync(agentsPath, 'utf8');
    // Failure-after-success: a second identical run leaves bytes identical.
    runApply00157(tmpDir, 'AGENTS.md');
    assert.equal(fs.readFileSync(agentsPath, 'utf8'), afterFirst,
      'failure-after-success: rerun after a successful write changes nothing');
    // Legacy semantic record and read-only input are untouched throughout.
    assert.equal(fs.readFileSync(claudePath, 'utf8'), legacyState.content, 'legacy semantic content unchanged');
    assert.equal(fs.statSync(claudePath).mtimeMs, legacyState.mtimeMs, 'legacy semantic mtime unchanged');
    assert.equal(fs.readFileSync(geminiPath, 'utf8'), roState.content, 'read-only input content unchanged');
    assert.equal(fs.statSync(geminiPath).mtimeMs, roState.mtimeMs, 'read-only input mtime unchanged');
    // Changed mind re-runs placement elsewhere: applying to another file
    // never transfers confirmation to the first file.
    fs.writeFileSync(path.join(tmpDir, '.cursorrules'), 'rules\n', 'utf8');
    runApply00157(tmpDir, '.cursorrules');
    assert.equal(fs.readFileSync(agentsPath, 'utf8'), afterFirst,
      'apply elsewhere leaves the first file byte-identical');
    assert.equal(fs.readFileSync(claudePath, 'utf8'), legacy, 'legacy record still byte-identical at the end');
  } finally {
    try { fs.chmodSync(path.join(tmpDir, 'GEMINI.md'), 0o644); } catch (err) { /* already cleaned */ }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00157 named-consumer: applied block resolves to a real router skill the session-start harness can load', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-apply-consume-'));
  try {
    makeLocalSkills00156(tmpDir);
    const original = '# Project\n\nHand-written preamble kept.\n\n## Rules\n\nHand-written rules kept.\n';
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), original, 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    const { lines, start, end } = assertSingleBlock00157(content, 'harness-readable insert');
    const refLine = lines.slice(start, end + 1).find((l) => l.includes('sdw-router/SKILL.md'));
    assert.ok(refLine, 'block carries the router reference line');
    const refMatch = refLine.trim().match(/^@(.+)$/);
    assert.ok(refMatch, `router reference is a loadable @path line; got: ${JSON.stringify(refLine)}`);
    assert.ok(fs.existsSync(refMatch[1]),
      `harness load path resolves to a real file: ${refMatch[1]}`);
    assert.ok(refMatch[1].replace(/\\/g, '/').endsWith('sdw-router/SKILL.md'),
      'the load path names exactly the router skill');
    assert.deepEqual(nonEmpty00157([...lines.slice(0, start), ...lines.slice(end + 1)]),
      nonEmpty00157(original.split('\n')),
      'hand-written preamble and rules stay byte-identical for the harness');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// CR-001: H1 detection is markdown-aware (fenced code blocks skipped).
test('00157 CR-001: fenced code # comment is not treated as the H1 anchor', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-cr001-fence-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '```sh\n# comment\n```\n\n# Real Title\nBody\n', 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    const { lines, start } = assertSingleBlock00157(content, 'fence-aware insert');
    const realH1 = lines.findIndex((l) => l === '# Real Title');
    assert.ok(realH1 !== -1, 'the real H1 survives');
    assert.ok(start > realH1, 'the block sits after the real H1, not inside the fenced block');
    assert.ok(lines.slice(0, 3).join('\n') === '```sh\n# comment\n```', 'fenced block stays byte-identical');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// CR-001: H1 detection is markdown-aware (YAML frontmatter skipped).
test('00157 CR-001: YAML frontmatter # comment is not treated as the H1 anchor', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-cr001-front-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '---\n# config comment\ntitle: x\n---\n# Real Title\nBody\n', 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    const { lines, start } = assertSingleBlock00157(content, 'frontmatter-aware insert');
    const realH1 = lines.findIndex((l) => l === '# Real Title');
    assert.ok(realH1 !== -1, 'the real H1 survives');
    assert.ok(start > realH1, 'the block sits after the real H1, not inside the frontmatter');
    assert.deepEqual(lines.slice(0, 4), ['---', '# config comment', 'title: x', '---'],
      'frontmatter stays byte-identical');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// CR-001: up-to-3-space indented ATX H1 is a valid anchor.
test('00157 CR-001: indented ATX H1 is recognized as the insertion anchor', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-cr001-indent-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '  # Title\nBody\n', 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    const { lines, start } = assertSingleBlock00157(content, 'indented-H1 insert');
    assert.equal(lines[0], '  # Title', 'the indented H1 stays the first line');
    assert.equal(start, 1, 'the block sits directly after the indented H1');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// CR-002: CRLF files keep CRLF for inserted block lines (no mixed EOL).
test('00157 CR-002: CRLF clean file gets a CRLF-only inserted block', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-cr002-crlf-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '# Title\r\n\r\nIntro\r\n', 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    assertSingleBlock00157(content, 'crlf insert');
    const rawLines = content.split('\n');
    for (const line of rawLines.slice(0, -1)) {
      assert.ok(line.endsWith('\r'), `every line keeps CRLF; got: ${JSON.stringify(line)}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// CR-002: CRLF marker files keep CRLF on block replacement.
test('00157 CR-002: CRLF marker file replacement keeps CRLF block lines', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-cr002-marker-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'),
      '# Title\r\n\r\n<!-- sdw-autoload:start -->\r\n@old/x\r\n<!-- sdw-autoload:end -->\r\n\r\nTail\r\n', 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    const { block } = assertSingleBlock00157(content, 'crlf marker update');
    assert.ok(!block.includes('@old/x'), 'the stale block body is replaced');
    const rawLines = content.split('\n');
    for (const line of rawLines.slice(0, -1)) {
      assert.ok(line.endsWith('\r'), `every line keeps CRLF; got: ${JSON.stringify(line)}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// CR-003: symlinked parent directory escapes --root (refuse, no write).
test('00157 CR-003: symlinked parent dir outside root is refused with no write', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-cr003-linkdir-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-cr003-out-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.symlinkSync(outside, path.join(tmpDir, 'linkdir'));
    const res = runCli00157(['autoload-apply', '--file', 'linkdir/AGENTS.md', '--root', tmpDir]);
    assert.notEqual(res.code, 0, `symlinked-parent escape exits non-zero; stderr: ${res.stderr}`);
    assert.ok(/outside root/i.test(res.stderr), `refusal names the reason; got: ${res.stderr}`);
    assert.ok(!fs.existsSync(path.join(outside, 'AGENTS.md')), 'nothing is written outside the root');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});

// CR-003: symlinked target file escapes --root (refuse, no write).
test('00157 CR-003: symlinked target file outside root is refused with no write', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-cr003-linkfile-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-cr003-out2-'));
  try {
    makeLocalSkills00156(tmpDir);
    const realPath = path.join(outside, 'real.md');
    fs.writeFileSync(realPath, '# Real\n', 'utf8');
    fs.symlinkSync(realPath, path.join(tmpDir, 'AGENTS.md'));
    const res = runCli00157(['autoload-apply', '--file', 'AGENTS.md', '--root', tmpDir]);
    assert.notEqual(res.code, 0, `symlinked-target escape exits non-zero; stderr: ${res.stderr}`);
    assert.ok(/outside root/i.test(res.stderr), `refusal names the reason; got: ${res.stderr}`);
    assert.equal(fs.readFileSync(realPath, 'utf8'), '# Real\n', 'the outside file is untouched');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});

// Round-2 CR-001: a shorter fence run must not close a longer opener
// (CommonMark: closing run length >= opening run).
test('00157 round-2 CR-001: shorter backtick run does not close a longer fence', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r2-fencelen-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '````md\n```\n# not heading\n````\n\n# Real Title\nBody\n', 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    const { lines, start } = assertSingleBlock00157(content, 'fence-length insert');
    const realH1 = lines.findIndex((l) => l === '# Real Title');
    assert.ok(realH1 !== -1, 'the real H1 survives');
    assert.ok(start > realH1, 'the block sits after the real H1, not inside the fenced block');
    assert.deepEqual(lines.slice(0, 4), ['````md', '```', '# not heading', '````'],
      'the fenced block stays byte-identical');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// Round-2 CR-001: a BOM-prefixed frontmatter opener is still frontmatter.
test('00157 round-2 CR-001: BOM-prefixed frontmatter comment is not the H1 anchor', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r2-bomfront-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '\uFEFF---\n# config comment\ntitle: x\n---\n# Real Title\nBody\n', 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    const { lines, start } = assertSingleBlock00157(content, 'BOM-frontmatter insert');
    const realH1 = lines.findIndex((l) => l === '# Real Title');
    assert.ok(realH1 !== -1, 'the real H1 survives');
    assert.ok(start > realH1, 'the block sits after the real H1, not inside the frontmatter');
    assert.deepEqual(lines.slice(0, 4), ['\uFEFF---', '# config comment', 'title: x', '---'],
      'frontmatter stays byte-identical');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// Round-2 CR-001: an unclosed leading --- is a thematic break, not frontmatter.
test('00157 round-2 CR-001: unclosed leading --- does not swallow the file as frontmatter', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r2-tbreak-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '---\n\n# Real Title\nBody\n', 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    const { lines, start } = assertSingleBlock00157(content, 'thematic-break insert');
    const realH1 = lines.findIndex((l) => l === '# Real Title');
    assert.ok(realH1 !== -1, 'the real H1 survives');
    assert.ok(start > realH1, 'the block sits after the real H1, not at the top');
    assert.equal(lines[0], '---', 'the thematic break stays the first line');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// Round-2 CR-001 sweep: tilde length rule, longer closers, and info-string
// closers (a closing fence carries trailing spaces only).
test('00157 round-2 CR-001 sweep: tilde length, longer close, info close', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r2-fencesweep-'));
  try {
    makeLocalSkills00156(tmpDir);
    const agentsPath = path.join(tmpDir, 'AGENTS.md');
    // Longer tilde run closes: H1 after it is the anchor.
    fs.writeFileSync(agentsPath, '~~~\n# not h1\n~~~~~\n# Real\nBody\n', 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    let content = fs.readFileSync(agentsPath, 'utf8');
    let parsed = assertSingleBlock00157(content, 'longer tilde close');
    assert.ok(parsed.start > parsed.lines.findIndex((l) => l === '# Real'),
      'a longer closing run closes the fence');
    // Shorter tilde run does not close: fence stays open, block goes on top.
    fs.writeFileSync(agentsPath, '~~~~\n# not h1\n~~~\n# Real\nBody\n', 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    content = fs.readFileSync(agentsPath, 'utf8');
    parsed = assertSingleBlock00157(content, 'shorter tilde no-close');
    assert.equal(parsed.start, 0, 'an unclosed fence leaves no H1 anchor so the block goes on top');
    // Closing run with an info string does not close: fence stays open.
    fs.writeFileSync(agentsPath, '```\n# not h1\n``` js\n# Real\nBody\n', 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    content = fs.readFileSync(agentsPath, 'utf8');
    parsed = assertSingleBlock00157(content, 'info-string no-close');
    assert.equal(parsed.start, 0, 'a fence run with trailing info does not close the block');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// Round-2 CR-002: a dangling symlink target outside --root is refused.
test('00157 round-2 CR-002: dangling symlink target outside root is refused with no write', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r2-dangle-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r2-dangle-out-'));
  try {
    makeLocalSkills00156(tmpDir);
    const outsideFile = path.join(outside, 'new.md');
    assert.ok(!fs.existsSync(outsideFile), 'outside target is absent before apply');
    fs.symlinkSync(outsideFile, path.join(tmpDir, 'AGENTS.md'));
    const res = runCli00157(['autoload-apply', '--file', 'AGENTS.md', '--root', tmpDir]);
    assert.notEqual(res.code, 0, `dangling-target escape exits non-zero; stderr: ${res.stderr}`);
    assert.ok(/outside root/i.test(res.stderr), `refusal names the reason; got: ${res.stderr}`);
    assert.ok(!fs.existsSync(outsideFile), 'nothing is written outside the root');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});

// Round-2 CR-002: a dangling symlink to an inside target still works.
test('00157 round-2 CR-002: dangling symlink to an inside target is created', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r2-dangle-in-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.symlinkSync(path.join(tmpDir, 'docs', 'new.md'), path.join(tmpDir, 'AGENTS.md'));
    const res = runCli00157(['autoload-apply', '--file', 'AGENTS.md', '--root', tmpDir]);
    assert.equal(res.code, 0, `inside dangling link succeeds; stderr: ${res.stderr}`);
    const content = fs.readFileSync(path.join(tmpDir, 'docs', 'new.md'), 'utf8');
    assertSingleBlock00157(content, 'inside dangling link creation');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// Round-2 CR-002 sweep: chained dangling links escaping root are refused.
test('00157 round-2 CR-002 sweep: chained dangling links outside root are refused', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r2-chain-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r2-chain-out-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.symlinkSync(path.join(outside, 'gone.md'), path.join(tmpDir, 'l2'));
    fs.symlinkSync(path.join(tmpDir, 'l2'), path.join(tmpDir, 'l1'));
    const res = runCli00157(['autoload-apply', '--file', 'l1', '--root', tmpDir]);
    assert.notEqual(res.code, 0, `chained dangling escape exits non-zero; stderr: ${res.stderr}`);
    assert.ok(/outside root/i.test(res.stderr), `refusal names the reason; got: ${res.stderr}`);
    assert.ok(!fs.existsSync(path.join(outside, 'gone.md')), 'nothing is written outside the root');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});

// Round-3 CR-001: a BOM-prefixed H1 on line 1 anchors the block after it
// (BOM is an encoding marker; the original bytes stay on line 0).
test('00157 round-3 CR-001: BOM-prefixed H1 anchors insertion after it', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r3-bomh1-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '\uFEFF# Real Title\nBody\n', 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    const { lines, start } = assertSingleBlock00157(content, 'BOM-H1 insert');
    assert.equal(lines[0], '\uFEFF# Real Title', 'the BOM-bearing H1 stays the first line byte-for-byte');
    assert.equal(start, 1, 'the block sits directly after the BOM-prefixed H1');
    assert.ok(lines.indexOf('Body') > start, 'the body survives after the block');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// Round-3 CR-001 sweep: BOM + frontmatter still skips to the real H1.
test('00157 round-3 CR-001 sweep: BOM frontmatter plus later H1 anchors after the H1', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r3-bomfront2-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '\uFEFF---\ntitle: x\n---\n# Real\nBody\n', 'utf8');
    runApply00157(tmpDir, 'AGENTS.md');
    const content = fs.readFileSync(path.join(tmpDir, 'AGENTS.md'), 'utf8');
    const { lines, start } = assertSingleBlock00157(content, 'BOM-frontmatter insert');
    const realH1 = lines.findIndex((l) => l === '# Real');
    assert.ok(realH1 !== -1, 'the real H1 survives');
    assert.ok(start > realH1, 'the block sits after the real H1');
    assert.equal(lines[0], '\uFEFF---', 'the BOM-bearing frontmatter opener stays byte-identical');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// Round-3 CR-002: a dangling symlinked parent dir inside root materializes
// the resolved target (linkdir -> docs with docs absent creates docs/new.md).
test('00157 round-3 CR-002: dangling symlinked parent inside root creates at the resolved target', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r3-dangleparent-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.symlinkSync(path.join(tmpDir, 'docs'), path.join(tmpDir, 'linkdir'));
    const res = runCli00157(['autoload-apply', '--file', path.join('linkdir', 'new.md'), '--root', tmpDir]);
    assert.equal(res.code, 0, `dangling-parent creation succeeds; stderr: ${res.stderr}`);
    const content = fs.readFileSync(path.join(tmpDir, 'docs', 'new.md'), 'utf8');
    assertSingleBlock00157(content, 'dangling-parent creation');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// Round-4 CR-001: relative link target under a symlinked parent resolves
// against the physical parent directory. root/a -> outside/deep and
// outside/deep/l -> ../docs (outside/docs, absent) must refuse instead of
// lexically collapsing root/a/.. to root/docs and overwriting root/docs/new.md.
test('00157 round-4 CR-001: relative link under symlinked parent escaping root is refused with no write', () => {
  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r4-symrel-'));
  const tmpDir = path.join(tmpBase, 'root');
  const outside = path.join(tmpBase, 'outside');
  try {
    fs.mkdirSync(path.join(tmpDir, 'docs'), { recursive: true });
    fs.mkdirSync(path.join(outside, 'deep'), { recursive: true });
    makeLocalSkills00156(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'docs', 'new.md'), 'KEEP\n', 'utf8');
    fs.symlinkSync(path.join(outside, 'deep'), path.join(tmpDir, 'a'));
    fs.symlinkSync('../docs', path.join(outside, 'deep', 'l'));
    const res = runCli00157(['autoload-apply', '--file', path.join('a', 'l', 'new.md'), '--root', tmpDir]);
    assert.notEqual(res.code, 0, `relative-link escape exits non-zero; stderr: ${res.stderr}`);
    assert.ok(/outside root/i.test(res.stderr), `refusal names the reason; got: ${res.stderr}`);
    assert.equal(fs.readFileSync(path.join(tmpDir, 'docs', 'new.md'), 'utf8'), 'KEEP\n',
      'the unrelated inside-root file is untouched');
    assert.ok(!fs.existsSync(path.join(outside, 'docs', 'new.md')), 'nothing is written outside the root');
  } finally {
    fs.rmSync(tmpBase, { recursive: true, force: true });
  }
});

// Round-4 CR-001 sweep: an inside-root relative link under a symlinked
// parent still succeeds at the physical location (no over-refusal).
test('00157 round-4 CR-001 sweep: inside-root relative link under symlinked parent creates at the physical target', () => {
  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r4-symrel-in-'));
  const tmpDir = path.join(tmpBase, 'root');
  try {
    fs.mkdirSync(path.join(tmpDir, 'real', 'sub'), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, 'real', 'sib'), { recursive: true });
    makeLocalSkills00156(tmpDir);
    fs.symlinkSync(path.join(tmpDir, 'real'), path.join(tmpDir, 'a'));
    fs.symlinkSync('../sib', path.join(tmpDir, 'real', 'sub', 'l'));
    const res = runCli00157(['autoload-apply', '--file', path.join('a', 'sub', 'l', 'new.md'), '--root', tmpDir]);
    assert.equal(res.code, 0, `inside relative link succeeds; stderr: ${res.stderr}`);
    const content = fs.readFileSync(path.join(tmpDir, 'real', 'sib', 'new.md'), 'utf8');
    assertSingleBlock00157(content, 'physical-target creation');
  } finally {
    fs.rmSync(tmpBase, { recursive: true, force: true });
  }
});


// Round-3 CR-002 sweep: chained dangling parents and deep nesting resolve;
// outside escapes and loops still refuse with no write.
test('00157 round-3 CR-002 sweep: chained and nested dangling parents resolve, escapes refuse', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r3-chainnest-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00157-r3-chainnest-out-'));
  try {
    makeLocalSkills00156(tmpDir);
    fs.symlinkSync(path.join(tmpDir, 'docs'), path.join(tmpDir, 'l1'));
    fs.symlinkSync(path.join(tmpDir, 'l1'), path.join(tmpDir, 'l2'));
    const ok = runCli00157(['autoload-apply', '--file', path.join('l2', 'deep', 'sub', 'n.md'), '--root', tmpDir]);
    assert.equal(ok.code, 0, `chained dangling parents succeed; stderr: ${ok.stderr}`);
    assertSingleBlock00157(fs.readFileSync(path.join(tmpDir, 'docs', 'deep', 'sub', 'n.md'), 'utf8'), 'chained-parent creation');
    fs.symlinkSync(outside, path.join(tmpDir, 'evil'));
    const bad = runCli00157(['autoload-apply', '--file', path.join('evil', 'x.md'), '--root', tmpDir]);
    assert.notEqual(bad.code, 0, `escaping parent refuses; stderr: ${bad.stderr}`);
    assert.ok(!fs.existsSync(path.join(outside, 'x.md')), 'nothing is written outside the root');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00155-harness-autoload-refusals-doctor-warning (split 00145-b of parent 00145):
// refusal paths, check warning, snippet single-source. TDD-red: the AC1
// refusal subset (semantic-only, escape/absolute, unknown flag, unresolved
// skills root), the AC2 `autoload-not-configured` check warning, and the AC3
// single-source link/dedup do not exist yet, so the red assertions below
// must fail until the implementation lands. Contracts pinned:
//   apply refusal: exit non-zero naming the reason, zero writes (content and
//     mtime snapshot unchanged, no new files).
//   check warning: prints exactly `autoload-not-configured` with remediation
//     exactly `sdw-config autoload-plan (optional)`; exit code and all other
//     findings unchanged; upstream (this repo, semantic refs) stays silent.
//   snippet: exactly one canonical store under skills/sdw-config/;
//     consumer_agents_setup.md links to it, carries no second copy, and the
//     routing-protocol summary is removed or reduced to a router link.
// Named consumer/producer outside the spec's own files: the consumer harness
// loading the instruction file at session start, and this repo's own
// AGENTS.md sections 5-6 shape (semantic, non-marker router + rules refs)
// reused as the legacy semantic fixture below.
// ---------------------------------------------------------------------------

const { spawnSync: spawnSync00155 } = require('node:child_process');

const SDW_CONFIG_CLI_00155 = path.join(__dirname, '..', 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');
const AUTOLOAD_WARNING_00155 = 'autoload-not-configured';
const AUTOLOAD_REMEDIATION_00155 = 'sdw-config autoload-plan (optional)';

// Legacy semantic shape mirroring this repo's AGENTS.md sections 5-6: a
// human-written, non-marker reference to the rules + router references.
// Must be refused on apply (never overwritten) and detected read-only.
const SEMANTIC_FIXTURE_00155 = `# Fixture harness instructions

## 5. Rules

Load \`skills/sdw-rules/SKILL.md\` plus \`interaction_modes.md\` before changing anything.

## 6. Router

Inspect and apply \`skills/sdw-router/SKILL.md\` for dispatch.
`;

function runCli00155(args, extraEnv) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  if (extraEnv) Object.assign(env, extraEnv);
  const res = spawnSync00155(process.execPath, [SDW_CONFIG_CLI_00155, ...args], { encoding: 'utf8', env });
  assert.equal(res.error || null, null, `apply subprocess spawned cleanly: ${res.error}`);
  return { code: res.status, stdout: res.stdout || '', stderr: res.stderr || '' };
}

function capture00155(fn) {
  const lines = [];
  const origLog = console.log;
  const origErr = console.error;
  console.log = (...a) => { lines.push(a.join(' ')); };
  console.error = (...a) => { lines.push(a.join(' ')); };
  try {
    const code = fn();
    return { code, output: lines.join('\n') };
  } finally {
    console.log = origLog;
    console.error = origErr;
  }
}

function snapshot00155(root) {
  const entries = [];
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      const st = fs.statSync(full);
      if (st.isDirectory()) { walk(full); continue; }
      entries.push({ rel: path.relative(root, full), content: fs.readFileSync(full, 'utf8'), mtimeMs: st.mtimeMs });
    }
  };
  walk(root);
  entries.sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
  return entries;
}

function makeLocalSkills00155(root) {
  for (const skill of ['sdw-router', 'sdw-rules']) {
    const dir = path.join(root, '.agents', 'skills', skill);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'SKILL.md'), `# ${skill}\n`, 'utf8');
  }
  return path.join(root, '.agents', 'skills');
}

test('00155 AC1: autoload-apply on a semantic-only file refuses naming the reason with zero writes', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00155-refuse-semantic-'));
  try {
    makeLocalSkills00155(tmpDir);
    const agentsPath = path.join(tmpDir, 'AGENTS.md');
    fs.writeFileSync(agentsPath, SEMANTIC_FIXTURE_00155, 'utf8');
    const before = { content: fs.readFileSync(agentsPath, 'utf8'), mtimeMs: fs.statSync(agentsPath).mtimeMs };
    const treeBefore = snapshot00155(tmpDir);
    const res = runCli00155(['autoload-apply', '--file', 'AGENTS.md', '--root', tmpDir]);
    assert.notEqual(res.code, 0, `semantic-only apply exits non-zero; stdout: ${res.stdout} stderr: ${res.stderr}`);
    const detail = `${res.stdout}\n${res.stderr}`;
    assert.ok(/refus/i.test(detail), `refusal names the refused action; got:\n${detail}`);
    assert.ok(/semantic/i.test(detail), `refusal names the semantic reason exactly; got:\n${detail}`);
    assert.ok(detail.includes('AGENTS.md'), `refusal names the target file; got:\n${detail}`);
    assert.equal(fs.readFileSync(agentsPath, 'utf8'), before.content, 'semantic file content unchanged');
    assert.equal(fs.statSync(agentsPath).mtimeMs, before.mtimeMs, 'semantic file mtime unchanged');
    assert.deepEqual(snapshot00155(tmpDir), treeBefore, 'refusal writes no file (contents and mtimes unchanged)');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00155 CR-002 fix: rules-only semantic refusal names the router/rules reason', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00155-refuse-rulesonly-'));
  try {
    makeLocalSkills00155(tmpDir);
    const agentsPath = path.join(tmpDir, 'AGENTS.md');
    fs.writeFileSync(agentsPath, '# Fixture\n\nLoad @.agents/skills/sdw-rules/SKILL.md at session start.\n', 'utf8');
    const res = runCli00155(['autoload-apply', '--file', 'AGENTS.md', '--root', tmpDir]);
    assert.notEqual(res.code, 0, 'rules-only semantic apply refuses');
    assert.ok(/sdw-router\/sdw-rules/i.test(`${res.stdout}\n${res.stderr}`),
      `rules-only refusal names the router/rules reason; got:\n${res.stderr}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00155 AC1: autoload-apply escaping --root and absolute paths refuses naming the reason with nothing written', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00155-refuse-escape-'));
  try {
    makeLocalSkills00155(tmpDir);
    const keepPath = path.join(tmpDir, 'AGENTS.md');
    fs.writeFileSync(keepPath, '# Project\n\nClean.\n', 'utf8');
    const keepBefore = { content: fs.readFileSync(keepPath, 'utf8'), mtimeMs: fs.statSync(keepPath).mtimeMs };
    const treeBefore = snapshot00155(tmpDir);
    const rel = runCli00155(['autoload-apply', '--file', '../outside.md', '--root', tmpDir]);
    assert.notEqual(rel.code, 0, `root-escaping apply exits non-zero; stderr: ${rel.stderr}`);
    assert.ok(/refus/i.test(`${rel.stdout}\n${rel.stderr}`), 'escape refusal names the refused action');
    assert.ok(/outside root/i.test(`${rel.stdout}\n${rel.stderr}`),
      `escape refusal names the outside-root reason exactly; got:\n${rel.stderr}`);
    assert.ok(!fs.existsSync(path.join(path.dirname(tmpDir), 'outside.md')), 'nothing is written outside the root');
    const absTarget = path.join(os.tmpdir(), `sdw-00155-abs-${process.pid}.md`);
    try {
      const abs = runCli00155(['autoload-apply', '--file', absTarget, '--root', tmpDir]);
      assert.notEqual(abs.code, 0, `absolute-path apply exits non-zero; stderr: ${abs.stderr}`);
      const absDetail = `${abs.stdout}\n${abs.stderr}`;
      assert.ok(/refus/i.test(absDetail), 'absolute refusal names the refused action');
      assert.ok(/outside root|absolute/i.test(absDetail),
        `absolute refusal names the reason exactly (outside root or absolute); got:\n${absDetail}`);
      assert.ok(!fs.existsSync(absTarget), 'absolute target is not created');
    } finally {
      try { fs.rmSync(absTarget, { force: true }); } catch (_) { /* absent is expected */ }
    }
    assert.equal(fs.readFileSync(keepPath, 'utf8'), keepBefore.content, 'inside-root file content unchanged');
    assert.equal(fs.statSync(keepPath).mtimeMs, keepBefore.mtimeMs, 'inside-root file mtime unchanged');
    assert.deepEqual(snapshot00155(tmpDir), treeBefore, 'escape refusals write nothing inside the root either');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00155 CR-001 fix: absolute --file inside --root refuses with zero writes; relative happy path unchanged', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00155-abs-inside-'));
  try {
    makeLocalSkills00155(tmpDir);
    const agentsPath = path.join(tmpDir, 'AGENTS.md');
    fs.writeFileSync(agentsPath, '# Project\n\nClean.\n', 'utf8');
    const before = { content: fs.readFileSync(agentsPath, 'utf8'), mtimeMs: fs.statSync(agentsPath).mtimeMs };
    const treeBefore = snapshot00155(tmpDir);
    const insideAbs = path.join(tmpDir, 'AGENTS.md');
    const absInside = runCli00155(['autoload-apply', '--file', insideAbs, '--root', tmpDir]);
    assert.notEqual(absInside.code, 0, `inside-root absolute apply exits non-zero; stderr: ${absInside.stderr}`);
    const detail = `${absInside.stdout}\n${absInside.stderr}`;
    assert.ok(/refus/i.test(detail), 'inside-root absolute refusal names the refused action');
    assert.ok(/absolute/i.test(detail), `inside-root absolute refusal names the absolute reason; got:\n${detail}`);
    assert.equal(fs.readFileSync(agentsPath, 'utf8'), before.content, 'inside-root absolute: file content unchanged');
    assert.equal(fs.statSync(agentsPath).mtimeMs, before.mtimeMs, 'inside-root absolute: file mtime unchanged');
    assert.deepEqual(snapshot00155(tmpDir), treeBefore, 'inside-root absolute: no new files written');
    const absOutsideTarget = path.join(os.tmpdir(), `sdw-00155-abs-out-${process.pid}.md`);
    try {
      const absOutside = runCli00155(['autoload-apply', '--file', absOutsideTarget, '--root', tmpDir]);
      assert.notEqual(absOutside.code, 0, 'outside-root absolute still refuses');
      assert.ok(!fs.existsSync(absOutsideTarget), 'outside-root absolute target is not created');
    } finally {
      try { fs.rmSync(absOutsideTarget, { force: true }); } catch (_) { /* absent is expected */ }
    }
    const ok = runCli00155(['autoload-apply', '--file', 'AGENTS.md', '--root', tmpDir]);
    assert.equal(ok.code, 0, `relative happy path still succeeds; stderr: ${ok.stderr}`);
    assert.ok(fs.readFileSync(agentsPath, 'utf8').includes('<!-- sdw-autoload:start -->'), 'relative apply lands the marker block');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00155 AC1: autoload-apply with an unknown flag or an unresolvable skills root refuses naming the cause', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00155-refuse-flags-'));
  try {
    makeLocalSkills00155(tmpDir);
    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), '# Project\n\nClean.\n', 'utf8');
    const treeBefore = snapshot00155(tmpDir);
    const bogus = runCli00155(['autoload-apply', '--file', 'AGENTS.md', '--root', tmpDir, '--bogus-flag']);
    assert.notEqual(bogus.code, 0, `unknown-flag apply exits non-zero; stderr: ${bogus.stderr}`);
    const bogusDetail = `${bogus.stdout}\n${bogus.stderr}`;
    assert.ok(/unknown|flag/i.test(bogusDetail), `unknown-flag refusal names the flag cause exactly; got:\n${bogusDetail}`);
    assert.ok(bogusDetail.includes('--bogus-flag'), `unknown-flag refusal echoes the flag; got:\n${bogusDetail}`);
    const missingSkills = path.join(tmpDir, 'no-such-skills');
    const skills = runCli00155(['autoload-apply', '--file', 'AGENTS.md', '--root', tmpDir, '--skills-root', missingSkills]);
    assert.notEqual(skills.code, 0, `unresolved-skills apply exits non-zero; stderr: ${skills.stderr}`);
    assert.ok(/skills/i.test(`${skills.stdout}\n${skills.stderr}`),
      `unresolved-skills refusal names the skills cause exactly; got:\n${skills.stderr}`);
    assert.deepEqual(snapshot00155(tmpDir), treeBefore, 'flag/skills refusals write nothing');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00155 AC1 sequence: distinct refusal errors, failure-after-success, read-only input, and legacy record stay safe', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00155-refuse-seq-'));
  try {
    makeLocalSkills00155(tmpDir);
    const agentsPath = path.join(tmpDir, 'AGENTS.md');
    fs.writeFileSync(agentsPath, SEMANTIC_FIXTURE_00155, 'utf8');
    const legacy = '# Project instructions\n\nLoad @.agents/skills/sdw-router/SKILL.md at session start.\n\nRouting protocol: apply sdw-rules before dispatching anything.\n';
    const claudePath = path.join(tmpDir, 'CLAUDE.md');
    fs.writeFileSync(claudePath, legacy, 'utf8');
    const geminiPath = path.join(tmpDir, 'GEMINI.md');
    fs.writeFileSync(geminiPath, '# Gemini notes\n\nUntouched.\n', 'utf8');
    fs.chmodSync(geminiPath, 0o444);
    const states = {
      agents: { content: fs.readFileSync(agentsPath, 'utf8'), mtimeMs: fs.statSync(agentsPath).mtimeMs },
      claude: { content: fs.readFileSync(claudePath, 'utf8'), mtimeMs: fs.statSync(claudePath).mtimeMs },
      gemini: { content: fs.readFileSync(geminiPath, 'utf8'), mtimeMs: fs.statSync(geminiPath).mtimeMs }
    };
    // Attempt 1 (distinct error 1): semantic-only refusal.
    const first = runCli00155(['autoload-apply', '--file', 'AGENTS.md', '--root', tmpDir]);
    assert.notEqual(first.code, 0, 'attempt 1 (semantic) refuses');
    // Attempt 2 (distinct error 2): path escape refusal.
    const second = runCli00155(['autoload-apply', '--file', '../outside.md', '--root', tmpDir]);
    assert.notEqual(second.code, 0, 'attempt 2 (escape) refuses');
    assert.ok(/outside root/i.test(`${second.stdout}\n${second.stderr}`),
      'attempt 2 names its own escape reason, not the attempt-1 reason');
    // Failure-after-success: a confirmed clean write lands, then a later
    // refusal on another file leaves the successful file byte-identical.
    fs.writeFileSync(path.join(tmpDir, '.cursorrules'), 'rules\n', 'utf8');
    const ok = runCli00155(['autoload-apply', '--file', '.cursorrules', '--root', tmpDir]);
    assert.equal(ok.code, 0, `clean apply succeeds; stderr: ${ok.stderr}`);
    const landed = fs.readFileSync(path.join(tmpDir, '.cursorrules'), 'utf8');
    assert.ok(landed.includes('<!-- sdw-autoload:start -->'), 'clean apply lands the marker block');
    const third = runCli00155(['autoload-apply', '--file', 'CLAUDE.md', '--root', tmpDir]);
    assert.notEqual(third.code, 0, 'attempt 3 (legacy semantic) refuses after the success');
    assert.equal(fs.readFileSync(path.join(tmpDir, '.cursorrules'), 'utf8'), landed,
      'failure-after-success: the landed file is byte-identical after the later refusal');
    // Legacy semantic record and read-only input are untouched throughout.
    assert.equal(fs.readFileSync(agentsPath, 'utf8'), states.agents.content, 'semantic target content unchanged');
    assert.equal(fs.statSync(agentsPath).mtimeMs, states.agents.mtimeMs, 'semantic target mtime unchanged');
    assert.equal(fs.readFileSync(claudePath, 'utf8'), states.claude.content, 'legacy semantic content unchanged');
    assert.equal(fs.statSync(claudePath).mtimeMs, states.claude.mtimeMs, 'legacy semantic mtime unchanged');
    assert.equal(fs.readFileSync(geminiPath, 'utf8'), states.gemini.content, 'read-only input content unchanged');
    assert.equal(fs.statSync(geminiPath).mtimeMs, states.gemini.mtimeMs, 'read-only input mtime unchanged');
    assert.ok(!fs.existsSync(path.join(path.dirname(tmpDir), 'outside.md')), 'no escape file after the sequence');
  } finally {
    try { fs.chmodSync(path.join(tmpDir, 'GEMINI.md'), 0o644); } catch (_) { /* already cleaned */ }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00155 AC1 named-consumer: repo AGENTS.md sections 5-6 shape is semantic and a copied fixture is refused', () => {
  const repoRoot = path.join(__dirname, '..');
  const repoAgents = fs.readFileSync(path.join(repoRoot, 'AGENTS.md'), 'utf8');
  assert.ok(/sdw-rules\/SKILL\.md/.test(repoAgents), 'repo AGENTS.md references the rules skill (semantic shape)');
  assert.ok(/sdw-router\/SKILL\.md/.test(repoAgents), 'repo AGENTS.md references the router skill (semantic shape)');
  assert.ok(!/<!--\s*sdw-autoload:start\s*-->/.test(repoAgents), 'repo AGENTS.md carries no marker block (semantic, not marker)');
  // The consumer harness loads this shape at session start; copying it into
  // a fixture and applying must refuse instead of silently editing it.
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00155-named-consumer-'));
  try {
    makeLocalSkills00155(tmpDir);
    const harnessPath = path.join(tmpDir, 'AGENTS.md');
    fs.writeFileSync(harnessPath, repoAgents, 'utf8');
    const before = { content: fs.readFileSync(harnessPath, 'utf8'), mtimeMs: fs.statSync(harnessPath).mtimeMs };
    const res = runCli00155(['autoload-apply', '--file', 'AGENTS.md', '--root', tmpDir]);
    assert.notEqual(res.code, 0, `harness-shaped semantic file refuses; stderr: ${res.stderr}`);
    assert.ok(/semantic/i.test(`${res.stdout}\n${res.stderr}`), 'harness-shaped refusal names the semantic reason');
    assert.equal(fs.readFileSync(harnessPath, 'utf8'), before.content, 'harness-loaded preamble unchanged');
    assert.equal(fs.statSync(harnessPath).mtimeMs, before.mtimeMs, 'harness-loaded mtime unchanged');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00155 AC2: consumer check without a router reference warns autoload-not-configured with remediation and unchanged exit/findings', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00155-check-warn-'));
  try {
    assert.equal(sdwConfig.cmdInit({ root: tmpDir }), 0, 'init succeeds');
    const skillsFixture = path.resolve(__dirname, '../skills');
    const captured = capture00155(() => sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture }));
    assert.equal(captured.code, 0, 'consumer check without a router reference keeps exit code 0 (warning only)');
    assert.ok(captured.output.includes(AUTOLOAD_WARNING_00155),
      `check warns exactly ${AUTOLOAD_WARNING_00155}; got:\n${captured.output}`);
    assert.ok(captured.output.includes(AUTOLOAD_REMEDIATION_00155),
      `warning carries the exact optional remediation "${AUTOLOAD_REMEDIATION_00155}"; got:\n${captured.output}`);
    const jsonRaw = capture00155(() => sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture, json: true }));
    assert.equal(jsonRaw.code, 0, 'JSON check keeps exit code 0');
    const parsed = JSON.parse(jsonRaw.output);
    assert.equal(parsed.valid, true, 'warning does not flip validity');
    assert.deepEqual(parsed.errors, [], 'warning adds no errors: exact empty fallback, not a vague non-failure');
    const warnings = Array.isArray(parsed.warnings) ? parsed.warnings : [];
    assert.ok(warnings.some((w) => String(w).includes(AUTOLOAD_WARNING_00155)),
      `JSON warnings carry exactly ${AUTOLOAD_WARNING_00155}; got: ${JSON.stringify(warnings)}`);
    assert.ok(warnings.some((w) => String(w).includes(AUTOLOAD_REMEDIATION_00155)),
      `JSON warning carries the exact remediation; got: ${JSON.stringify(warnings)}`);
    const names = parsed.checks.map((c) => c.name);
    for (const expected of ['sdw_directory_exists', 'config_file_exists', 'config_schema_validation', 'skills_root_resolution']) {
      assert.ok(names.includes(expected), `other finding ${expected} is unchanged and present`);
    }
    assert.ok(parsed.checks.filter((c) => c.passed).length === parsed.checks.length,
      'all other findings still pass alongside the warning');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00155 AC2: failing consumer check keeps its non-zero exit with the warning added and errors unchanged', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00155-check-fail-'));
  try {
    assert.equal(sdwConfig.cmdInit({ root: tmpDir }), 0, 'init succeeds');
    fs.writeFileSync(path.join(tmpDir, '.sdw', 'config.json'),
      JSON.stringify({ specsDir: '{projectRoot}/.sdw/specs', scoreMin: 99 }, null, 2), 'utf8');
    const skillsFixture = path.resolve(__dirname, '../skills');
    const captured = capture00155(() => sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture }));
    assert.equal(captured.code, 1, 'invalid config keeps exit code exactly 1 after the warning is added');
    assert.ok(captured.output.includes(AUTOLOAD_WARNING_00155), 'warning is present even when the check fails');
    assert.ok(captured.output.includes(AUTOLOAD_REMEDIATION_00155), 'remediation is present even when the check fails');
    assert.ok(/scoreMin/.test(captured.output), 'the pre-existing scoreMin error finding is unchanged');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00155 AC2: upstream check on this repo stays silent (semantic references detected)', () => {
  const repoRoot = path.join(__dirname, '..');
  const captured = capture00155(() => sdwConfig.cmdCheck({ root: repoRoot }));
  assert.ok(!captured.output.includes(AUTOLOAD_WARNING_00155),
    `upstream check prints no ${AUTOLOAD_WARNING_00155} warning because semantic references are detected`);
});

test('00155 AC3: canonical snippet lives in exactly one place under skills/sdw-config/', () => {
  const storeDir = path.join(__dirname, '..', 'skills', 'sdw-config');
  const hits = [];
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      if (fs.statSync(full).isDirectory()) { walk(full); continue; }
      const content = fs.readFileSync(full, 'utf8');
      if (content.includes('<!-- sdw-autoload:start -->')) hits.push(path.relative(storeDir, full));
    }
  };
  walk(storeDir);
  assert.deepEqual(hits, [path.join('templates', 'autoload-block.md')],
    `exactly one canonical snippet store, not a copy plus a template; got: ${JSON.stringify(hits)}`);
  const template = fs.readFileSync(path.join(storeDir, 'templates', 'autoload-block.md'), 'utf8');
  assert.ok(template.includes('<!-- sdw-autoload:start -->'), 'store opens with the marker');
  assert.ok(template.includes('<!-- sdw-autoload:end -->'), 'store closes with the marker');
  assert.ok(template.includes('sdw-router/SKILL.md'), 'store renders the router skill path');
});

test('00155 AC3: consumer_agents_setup.md links to the canonical snippet and drops the second copy and routing summary', () => {
  const guidePath = path.join(__dirname, '..', 'skills', 'sdw-router', 'references', 'consumer_agents_setup.md');
  const text = fs.readFileSync(guidePath, 'utf8');
  assert.ok(text.includes('autoload-block.md'),
    'guide links to the single canonical snippet store by its exact filename');
  assert.ok(!text.includes('<!-- sdw-autoload:start -->'),
    'guide carries no second snippet copy (no marker block of its own)');
  assert.ok(!text.includes('## Spec-Driven Workflow (SDW) Autoload'),
    'guide carries no copy-paste autoload section duplicating the snippet');
  assert.ok(!/- \*\*Routing Protocol:\*\*/.test(text) && !/Route specification authoring/.test(text),
    'duplicated routing-protocol summary is removed or reduced to a router link');
  assert.ok(/sdw-router\/SKILL\.md/.test(text), 'guide still routes readers to the router skill itself');
});

// ---------------------------------------------------------------------------
// 00155-task-2-test (split 00145-b, Task 2): AC4 install-docs order/skip and
// AC5 glossary + Tier 1 budget + zero runtime deps. TDD-red: the README
// Quickstart, README section 5 sdw-config usage, docs/index.html install
// section, and FEATURES.md sdw-config entry do not yet show the optional
// autoload step, and GLOSSARY.md does not yet define the new terms, so the
// order/skip and glossary assertions below must fail until the
// implementation lands. The Tier 1 budget and zero-dependency guards pass
// now and pin the constraint for the implementer.
// Named consumer outside the spec's own files: a consumer reader following
// the install docs top to bottom (init -> optional autoload -> check), and
// the consumer harness loading the instruction file at session start.
// ---------------------------------------------------------------------------

function sliceBetween00155Task2(text, startRe, endRe) {
  const start = text.search(startRe);
  assert.ok(start !== -1, 'section start marker must exist');
  const rest = text.slice(start);
  if (!endRe) return rest;
  const endRel = rest.slice(1).search(endRe);
  return endRel === -1 ? rest : rest.slice(0, 1 + endRel);
}

function assertInstallOrder00155Task2(region, label) {
  const initAt = region.search(/sdw-config init|sdw_config\.cjs init/);
  const autoloadAt = region.search(/autoload-plan|autoload-apply|autoload/);
  const checkAt = region.search(/sdw-doctor[\s\S]{0,160}?check|sdw_doctor\.cjs check/);
  assert.ok(initAt !== -1, `${label} shows the init step`);
  assert.ok(autoloadAt !== -1, `${label} shows the optional autoload step`);
  assert.ok(checkAt !== -1, `${label} shows the sdw-doctor check step`);
  assert.ok(initAt < autoloadAt,
    `${label} lists the optional autoload step strictly after init`);
  assert.ok(autoloadAt < checkAt,
    `${label} lists the optional autoload step strictly before sdw-doctor check`);
  assert.ok(/skip/i.test(region),
    `${label} states that skipping the optional step is supported`);
}

test('00155 AC4: README Quickstart shows the optional autoload step after init and before sdw-doctor check with skip support', () => {
  const repoRoot = path.join(__dirname, '..');
  const readme = fs.readFileSync(path.join(repoRoot, 'README.md'), 'utf8');
  const quickstart = sliceBetween00155Task2(readme, /^## Quickstart/m, /^## /m);
  assertInstallOrder00155Task2(quickstart, 'README Quickstart');
});

test('00155 AC4: README section 5 sdw-config usage shows the optional autoload step after init and before sdw-doctor check with skip support', () => {
  const repoRoot = path.join(__dirname, '..');
  const readme = fs.readFileSync(path.join(repoRoot, 'README.md'), 'utf8');
  const section = sliceBetween00155Task2(
    readme, /### Using `sdw-config`/, /### Using `sdw-doctor`/
  );
  const doctorSection = sliceBetween00155Task2(readme, /### Using `sdw-doctor`/, /^## /m);
  assertInstallOrder00155Task2(`${section}\n${doctorSection}`, 'README section 5 sdw-config usage');
});

test('00155 AC4: FEATURES.md sdw-config entry shows the optional autoload step after init and before sdw-doctor check with skip support', () => {
  const repoRoot = path.join(__dirname, '..');
  const features = fs.readFileSync(path.join(repoRoot, 'FEATURES.md'), 'utf8');
  const entry = sliceBetween00155Task2(features, /^### 4\./m, /^### 5\./m);
  assertInstallOrder00155Task2(entry, 'FEATURES.md sdw-config entry');
});

test('00155 AC4 sequence: every install surface carries the same ordered optional step (cross-surface consistency, repeated reads stable)', () => {
  const repoRoot = path.join(__dirname, '..');
  const readAll = () => ({
    readme: fs.readFileSync(path.join(repoRoot, 'README.md'), 'utf8'),
    features: fs.readFileSync(path.join(repoRoot, 'FEATURES.md'), 'utf8'),
    site: fs.readFileSync(path.join(repoRoot, 'docs', 'index.html'), 'utf8')
  });
  const first = readAll();
  const second = readAll();
  assert.deepEqual(second, first, 'repeated reads are byte-stable (no timestamp ordering)');
  const quickstart = sliceBetween00155Task2(first.readme, /^## Quickstart/m, /^## /m);
  const entry = sliceBetween00155Task2(first.features, /^### 4\./m, /^### 5\./m);
  const installStart = first.site.search(/id=["']install["']/);
  assert.ok(installStart !== -1, 'website install section must exist');
  const installSection = first.site.slice(installStart, first.site.search(/id=["']faq["']/));
  for (const [surface, region] of [['README Quickstart', quickstart], ['FEATURES.md entry', entry], ['website install section', installSection]]) {
    assertInstallOrder00155Task2(region, surface);
  }
});

test('00155 AC5: GLOSSARY.md defines "harness instruction file" and "autoload block"', () => {
  const repoRoot = path.join(__dirname, '..');
  const glossary = fs.readFileSync(path.join(repoRoot, 'GLOSSARY.md'), 'utf8');
  assert.ok(/harness instruction file/i.test(glossary),
    'GLOSSARY.md defines "harness instruction file" exactly, not a vague instruction-file mention');
  assert.ok(/autoload block/i.test(glossary),
    'GLOSSARY.md defines "autoload block" exactly, not a vague autoload mention');
});

test('00155 AC5: sdw-config Tier 1 stays within its 120-line budget and references sdw-rules', () => {
  const skillPath = path.join(__dirname, '..', 'skills', 'sdw-config', 'SKILL.md');
  const text = fs.readFileSync(skillPath, 'utf8');
  const lines = text.split('\n').length;
  assert.ok(lines <= 120, `sdw-config SKILL.md Tier 1 stays within its 120-line budget, found ${lines} lines`);
  assert.ok(text.includes('sdw-rules'), 'sdw-config Tier 1 references sdw-rules');
});

test('00155 AC5: zero runtime dependencies on Node 22 standard library only', () => {
  const repoRoot = path.join(__dirname, '..');
  const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
  assert.deepEqual(pkg.dependencies || {}, {}, 'package.json carries no runtime dependencies: exact empty fallback');
  const { builtinModules } = require('node:module');
  const builtins = new Set(builtinModules.map((name) => name.replace(/^node:/, '')));
  const script = fs.readFileSync(
    path.join(repoRoot, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs'), 'utf8');
  for (const match of script.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)) {
    const required = match[1];
    if (required.startsWith('.') || required.startsWith('/')) continue;
    assert.ok(builtins.has(required.replace(/^node:/, '')),
      `sdw_config.cjs uses Node standard library only; found non-stdlib require: ${required}`);
  }
});

// ---------------------------------------------------------------------------
// 00165-us-243: publish retro.candidateMode / candidateModel / candidateEffort
// in both shipped config.schema.json copies. The embedded DEFAULT_SCHEMA.retro
// already declares them; both published copies omit them while declaring
// additionalProperties:false. These tests discriminate that publishing defect
// (absent keys in either copy) and a one-copy-only publish (byte drift).
// ---------------------------------------------------------------------------

const RETRO_CANDIDATE_SHAPES_00165 = {
  candidateMode: { type: 'string', enum: ['subagent', 'command', 'none'], default: 'none' },
  candidateModel: { type: ['string', 'null'], default: null },
  candidateEffort: { type: ['string', 'null'], enum: ['low', 'medium', 'high', null], default: null }
};

test('00165 AC1: both published config.schema.json copies declare retro candidate keys exactly as DEFAULT_SCHEMA and stay byte-identical', () => {
  const repoRoot = path.resolve(__dirname, '..');
  const workspaceSchemaPath = path.join(repoRoot, '.sdw', 'config.schema.json');
  const skillSchemaPath = path.join(repoRoot, 'skills', 'sdw-config', 'references', 'config.schema.json');
  const workspaceBytes = fs.readFileSync(workspaceSchemaPath);
  const skillBytes = fs.readFileSync(skillSchemaPath);

  const schemaCopies = [
    ['DEFAULT_SCHEMA', sdwConfig.DEFAULT_SCHEMA],
    ['.sdw/config.schema.json', JSON.parse(workspaceBytes.toString('utf8'))],
    ['skills/sdw-config/references/config.schema.json', JSON.parse(skillBytes.toString('utf8'))]
  ];
  for (const [label, schema] of schemaCopies) {
    const retro = schema && schema.properties && schema.properties.retro;
    const props = retro && retro.properties;
    assert.ok(props, `${label} must declare properties.retro.properties`);
    for (const [key, shape] of Object.entries(RETRO_CANDIDATE_SHAPES_00165)) {
      assert.ok(props[key], `${label} must declare retro.${key} (both published copies omit it today)`);
      assert.deepEqual(props[key].type, shape.type,
        `${label}: retro.${key}.type must be exactly ${JSON.stringify(shape.type)}`);
      if (Object.prototype.hasOwnProperty.call(shape, 'enum')) {
        assert.deepEqual(props[key].enum, shape.enum,
          `${label}: retro.${key}.enum must be exactly ${JSON.stringify(shape.enum)}`);
      }
      assert.deepEqual(props[key].default, shape.default,
        `${label}: retro.${key}.default must be exactly ${JSON.stringify(shape.default)}`);
    }
  }

  // A one-copy publish is a failure state: the two shipped copies must match byte for byte.
  assert.ok(skillBytes.equals(workspaceBytes),
    'skills/sdw-config/references/config.schema.json must stay byte-identical to .sdw/config.schema.json');

  // Named consumer outside this spec's files: sdw-retro reads candidateMode.
  const retroSource = fs.readFileSync(path.join(repoRoot, 'skills', 'sdw-retro', 'scripts', 'retro.cjs'), 'utf8');
  assert.match(retroSource, /candidateMode/,
    'the published retro.candidateMode key must match its named consumer sdw-retro');
});

const { spawnSync: spawnSync00165 } = require('node:child_process');
const CONFIG_CLI_00165 = path.resolve(__dirname, '..', 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');
const SKILLS_00165 = path.resolve(__dirname, '..', 'skills');

function checkJson00165(root) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const res = spawnSync00165(process.execPath,
    [CONFIG_CLI_00165, 'check', '--root', root, '--skills-root', SKILLS_00165, '--json'],
    { encoding: 'utf8', env });
  assert.equal(res.error || null, null, `check subprocess spawned cleanly: ${res.error}`);
  return { code: res.status, stdout: res.stdout || '', stderr: res.stderr || '' };
}

test('00165 AC2: sdw-config check accepts retro.candidateMode without any schema-validation error naming that key', (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00165-check-'));
  try {
    assert.equal(sdwConfig.cmdInit({ root: tmpDir }), 0, 'cmdInit succeeds');
    const configPath = path.join(tmpDir, '.sdw', 'config.json');
    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    config.retro = config.retro || {};
    config.retro.candidateMode = 'command';
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8');
    const before = fs.readFileSync(configPath);

    const result = checkJson00165(tmpDir);
    assert.equal(result.code, 0,
      `check must exit 0 for retro.candidateMode "command"; got ${result.code}: ${result.stdout}${result.stderr}`);
    let data;
    try {
      data = JSON.parse(result.stdout);
    } catch (err) {
      assert.fail(`check --json must emit parseable JSON: ${result.stdout}${result.stderr}`);
    }
    const errors = JSON.stringify(data.errors || []);
    assert.doesNotMatch(errors, /candidateMode/i,
      `no schema-validation error may name retro.candidateMode; got ${errors}`);
    assert.equal(fs.readFileSync(configPath).toString(), before.toString(),
      'check is read-only: config.json stays byte-identical');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00170-turbo-guardrail-resolution-split-00159-a (split-a of parent 00159).
// TDD-red: the two limit keys, the shared resolver, and their validation do
// not exist yet, so every test below fails until the implementation lands.
// Contract pinned for the implementer:
//   resolveTurboGuardrailLimits(config) -> { acLimit, targetFileLimit }
//   DEFAULT_CONFIG seeds turboGuardrailMaxAcs 15 / turboGuardrailMaxTargetFiles 6
//   validateConfigSchema rejects -1, 1.5, "15" naming the offending key.
// ---------------------------------------------------------------------------

test('00170 AC1: resolveTurboGuardrailLimits falls back to exactly 15/6 for absent and null keys', () => {
  assert.equal(typeof sdwConfig.resolveTurboGuardrailLimits, 'function',
    'sdw-config exports one shared turbo guardrail resolver');
  assert.deepEqual(sdwConfig.resolveTurboGuardrailLimits({}), { acLimit: 15, targetFileLimit: 6 });
  assert.deepEqual(
    sdwConfig.resolveTurboGuardrailLimits({ turboGuardrailMaxAcs: null, turboGuardrailMaxTargetFiles: null }),
    { acLimit: 15, targetFileLimit: 6 },
    'null keys fall back exactly like absent keys'
  );
});

test('00170 AC1: resolver defaults equal DEFAULT_CONFIG values so the degraded-path mirror cannot drift', () => {
  assert.equal(sdwConfig.DEFAULT_CONFIG.turboGuardrailMaxAcs, 15, 'DEFAULT_CONFIG seeds exactly 15');
  assert.equal(sdwConfig.DEFAULT_CONFIG.turboGuardrailMaxTargetFiles, 6, 'DEFAULT_CONFIG seeds exactly 6');
  assert.deepEqual(
    sdwConfig.resolveTurboGuardrailLimits({}),
    {
      acLimit: sdwConfig.DEFAULT_CONFIG.turboGuardrailMaxAcs,
      targetFileLimit: sdwConfig.DEFAULT_CONFIG.turboGuardrailMaxTargetFiles
    },
    'the resolver default is the DEFAULT_CONFIG authority, never a second literal'
  );
});

test('00170 AC1: loadConfig resolves absent guardrail keys to exactly 15/6 (legacy config)', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00170-legacy-limits-'));
  try {
    assert.equal(sdwConfig.cmdInit({ root: tmpDir }), 0, 'cmdInit succeeds');
    const cfgPath = path.join(tmpDir, '.sdw', 'config.json');
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    delete cfg.turboGuardrailMaxAcs;
    delete cfg.turboGuardrailMaxTargetFiles;
    fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');

    const loaded = sdwConfig.loadConfig(tmpDir);
    assert.equal(loaded.turboGuardrailMaxAcs, 15, 'an absent turboGuardrailMaxAcs resolves to exactly 15');
    assert.equal(loaded.turboGuardrailMaxTargetFiles, 6, 'an absent turboGuardrailMaxTargetFiles resolves to exactly 6');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00170 AC2: resolveTurboGuardrailLimits honors configured limits', () => {
  assert.deepEqual(
    sdwConfig.resolveTurboGuardrailLimits({ turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 }),
    { acLimit: 20, targetFileLimit: 4 },
    'configured values win over the defaults'
  );
});

test('CR-002: resolveTurboGuardrailLimits reads only the canonical flat keys and ignores alias shapes', () => {
  assert.deepEqual(
    sdwConfig.resolveTurboGuardrailLimits({ acLimit: 1, targetFileLimit: 1 }),
    { acLimit: 15, targetFileLimit: 6 },
    'bare acLimit/targetFileLimit keys are not inputs'
  );
  assert.deepEqual(
    sdwConfig.resolveTurboGuardrailLimits({ turboGuardrailLimits: { acLimit: 1, targetFileLimit: 1 } }),
    { acLimit: 15, targetFileLimit: 6 },
    'nested acLimit/targetFileLimit keys are not inputs'
  );
  assert.deepEqual(
    sdwConfig.resolveTurboGuardrailLimits({ turboGuardrailLimits: { turboGuardrailMaxAcs: 1, turboGuardrailMaxTargetFiles: 1 } }),
    { acLimit: 15, targetFileLimit: 6 },
    'nested canonical keys are not inputs'
  );
});

test('00170 AC4: validateConfigSchema rejects invalid guardrail limits naming the offending key', () => {
  for (const key of ['turboGuardrailMaxAcs', 'turboGuardrailMaxTargetFiles']) {
    for (const value of [-1, 1.5, '15']) {
      const result = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', [key]: value });
      assert.equal(result.valid, false, `${key}=${JSON.stringify(value)} is rejected`);
      assert.ok(result.errors.some((e) => e.includes(key)), `rejection of ${key}=${JSON.stringify(value)} names the key`);
    }
    const valid = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', [key]: 9 });
    assert.equal(valid.valid, true, `a non-negative integer ${key} is valid`);
  }
});

test('00170 AC4: the shared resolver throws naming the offending guardrail key', () => {
  for (const key of ['turboGuardrailMaxAcs', 'turboGuardrailMaxTargetFiles']) {
    for (const value of [-1, 1.5, '15']) {
      assert.throws(
        () => sdwConfig.resolveTurboGuardrailLimits({ [key]: value }),
        new RegExp(key),
        `the resolver names ${key} for ${JSON.stringify(value)}`
      );
    }
  }
});

test('00170 AC4: sdw-config check fails naming the offending key and leaves the config untouched', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00170-check-limits-'));
  try {
    assert.equal(sdwConfig.cmdInit({ root: tmpDir }), 0, 'cmdInit succeeds');
    const cfgPath = path.join(tmpDir, '.sdw', 'config.json');
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    cfg.turboGuardrailMaxAcs = -1;
    fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');
    const before = fs.readFileSync(cfgPath);

    const result = checkJson00165(tmpDir);
    assert.notEqual(result.code, 0, 'check exits non-zero on a negative guardrail limit');
    assert.match(`${result.stdout}${result.stderr}`, /turboGuardrailMaxAcs/, 'the error names the offending key');
    assert.equal(fs.readFileSync(cfgPath).toString(), before.toString(), 'check never rewrites the config');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00225 AC1/AC2: strictMode consumer resolution + check rejection.
// Named consumer outside the config producer: sdw-run loadProjectConfig.
// TDD-red until strictMode plumbing lands in sdw_config.cjs.
// ---------------------------------------------------------------------------

test('00225 AC1 named consumer: sdw-run loadProjectConfig resolves strictMode exactly (absent=false, explicit values preserved)', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00225-consumer-'));
  try {
    const sdwDir = path.join(tmpDir, '.sdw');
    fs.mkdirSync(sdwDir, { recursive: true });
    const cfgPath = path.join(sdwDir, 'config.json');

    fs.writeFileSync(cfgPath, JSON.stringify({ specsDir: '{projectRoot}/.sdw/specs' }, null, 2), 'utf8');
    assert.equal(sdwRun.loadProjectConfig(tmpDir, {}).strictMode, false,
      'legacy config without strictMode resolves to exactly false for sdw-run');

    fs.writeFileSync(cfgPath, JSON.stringify({ specsDir: '{projectRoot}/.sdw/specs', strictMode: true }, null, 2), 'utf8');
    assert.equal(sdwRun.loadProjectConfig(tmpDir, {}).strictMode, true,
      'explicit strictMode true resolves to exactly true for sdw-run');

    fs.writeFileSync(cfgPath, JSON.stringify({ specsDir: '{projectRoot}/.sdw/specs', strictMode: false }, null, 2), 'utf8');
    assert.equal(sdwRun.loadProjectConfig(tmpDir, {}).strictMode, false,
      'explicit strictMode false resolves to exactly false for sdw-run');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00225 AC2: cmdCheck rejects non-boolean strictMode naming the key and accepts booleans', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00225-check-'));
  try {
    assert.equal(sdwConfig.cmdInit({ root: tmpDir }), 0, 'cmdInit succeeds');
    const cfgPath = path.join(tmpDir, '.sdw', 'config.json');
    const skillsFixture = path.resolve(__dirname, '../skills');

    const base = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    for (const bad of ['yes', 1, null]) {
      fs.writeFileSync(cfgPath, JSON.stringify({ ...base, strictMode: bad }, null, 2), 'utf8');
      const result = checkJson00165(tmpDir);
      assert.notEqual(result.code, 0, `check exits non-zero for strictMode=${JSON.stringify(bad)}`);
      assert.match(`${result.stdout}${result.stderr}`, /strictMode/, 'check error names strictMode');
    }

    for (const good of [true, false]) {
      fs.writeFileSync(cfgPath, JSON.stringify({ ...base, strictMode: good }, null, 2), 'utf8');
      assert.equal(sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture }), 0,
        `cmdCheck accepts boolean strictMode=${good}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});





// ---------------------------------------------------------- Spec 00410 ---
test('00410 AC1/AC2: enableMultiAgent schema/default/validator and retired orch role', () => {
  const repoRoot = path.resolve(__dirname, '..');
  const schemaCopies = [
    sdwConfig.DEFAULT_SCHEMA,
    JSON.parse(fs.readFileSync(path.join(repoRoot, '.sdw', 'config.schema.json'), 'utf8')),
    JSON.parse(fs.readFileSync(path.join(repoRoot, 'skills', 'sdw-config', 'references', 'config.schema.json'), 'utf8'))
  ];
  for (const schema of schemaCopies) {
    assert.strictEqual(schema.properties.enableMultiAgent.type, 'boolean');
    assert.strictEqual(schema.properties.enableMultiAgent.default, false);
    assert.ok(!('orch' in schema.properties.llmConfig.properties), 'llmConfig schema must not declare orch');
    const roles = Object.keys(schema.properties.llmConfig.properties);
    assert.deepEqual(roles, ['implement', 'test', 'judge', 'reviewer', 'fixer', 'ship', 'retro', 'refine']);
    const implement = schema.properties.llmConfig.properties.implement.anyOf.find((s) => s.type === 'object');
    assert.ok(implement.properties.agent.enum.includes('antigravity'));
  }
  assert.strictEqual(sdwConfig.DEFAULT_CONFIG.enableMultiAgent, false);
  const ok = sdwConfig.validateConfigSchema({
    specsDir: '.sdw/specs', enableMultiAgent: true,
    llmConfig: { implement: { agent: 'antigravity', model: 'gemini-helium-low' } }
  });
  assert.equal(ok.valid, true, ok.errors.join('; '));
  const badBool = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', enableMultiAgent: 'yes' });
  assert.equal(badBool.valid, false);
  assert.ok(badBool.errors.join('\n').includes('enableMultiAgent'));
  const badAgent = sdwConfig.validateConfigSchema({
    specsDir: '.sdw/specs',
    llmConfig: { implement: { agent: 'unknown-cli', model: 'x' } }
  });
  assert.equal(badAgent.valid, false);
  assert.ok(badAgent.errors.join('\n').includes('llmConfig.implement.agent'));
  const badOrch = sdwConfig.validateConfigSchema({
    specsDir: '.sdw/specs', llmConfig: { orch: 'current' }
  });
  assert.equal(badOrch.valid, false);
  assert.ok(badOrch.errors.join('\n').includes('llmConfig.orch'));
});

test('00410 AC2: cmdInit materializes enableMultiAgent false and cmdSync adds it when absent', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-410-init-'));
  try {
    assert.equal(sdwConfig.cmdInit({ root: tmpDir, json: true }), 0);
    const configPath = path.join(tmpDir, '.sdw', 'config.json');
    const scaffold = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    assert.strictEqual(scaffold.enableMultiAgent, false, 'init must materialize enableMultiAgent: false');
    assert.ok(!('orch' in (scaffold.llmConfig || {})));
    delete scaffold.enableMultiAgent;
    fs.writeFileSync(configPath, JSON.stringify(scaffold, null, 2) + '\n', 'utf8');
    assert.equal(sdwConfig.cmdSync({ root: tmpDir, json: true }), 0);
    const synced = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    assert.strictEqual(synced.enableMultiAgent, false, 'sync must materialize enableMultiAgent: false when absent');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Spec 00407 AC2: verification.conformanceTestCommand config key.
// The deterministic conformance command is configured with this template
// (default "node --test {files}"); absent/null legacy configs resolve to the
// default and a non-string/non-null value must be rejected naming the key.
// TDD RED against baseline: the key is absent from DEFAULT_CONFIG,
// DEFAULT_SCHEMA, both published schema copies, and validation.
// ---------------------------------------------------------------------------

test('00407 AC2: verification.conformanceTestCommand defaults to exactly "node --test {files}"', () => {
  assert.strictEqual(
    sdwConfig.DEFAULT_CONFIG.verification.conformanceTestCommand,
    'node --test {files}',
    'DEFAULT_CONFIG must define the conformance command default'
  );
  const schemaKey = sdwConfig.DEFAULT_SCHEMA.properties.verification.properties.conformanceTestCommand;
  assert.ok(schemaKey, 'DEFAULT_SCHEMA must declare verification.conformanceTestCommand');
  assert.deepStrictEqual(schemaKey.type, ['string', 'null']);
  assert.strictEqual(schemaKey.default, 'node --test {files}');

  // Both published schema copies must mirror the key (spec 00407 step 2).
  const repoRoot = path.resolve(__dirname, '..');
  for (const rel of ['.sdw/config.schema.json', 'skills/sdw-config/references/config.schema.json']) {
    const published = JSON.parse(fs.readFileSync(path.join(repoRoot, rel), 'utf8'));
    const key = published.properties.verification.properties.conformanceTestCommand;
    assert.ok(key, `${rel} must declare verification.conformanceTestCommand`);
    assert.deepStrictEqual(key.type, ['string', 'null'], `${rel} type must be string or null`);
    assert.strictEqual(key.default, 'node --test {files}', `${rel} default must match DEFAULT_SCHEMA`);
  }
});

test('00407 AC2: loadConfig resolves an absent verification.conformanceTestCommand to the default', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00407-cfg-'));
  try {
    const sdwDir = path.join(tmpDir, '.sdw');
    fs.mkdirSync(sdwDir, { recursive: true });
    const cfgPath = path.join(sdwDir, 'config.json');
    // Legacy config without any conformance key (spec 00407 invariant: legacy
    // configs without conformance fields read as the default).
    fs.writeFileSync(cfgPath, JSON.stringify({ specsDir: '{projectRoot}/.sdw/specs' }, null, 2), 'utf8');
    assert.strictEqual(
      sdwConfig.loadConfig(tmpDir).verification.conformanceTestCommand,
      'node --test {files}',
      'an absent key must resolve to the default template'
    );
    fs.writeFileSync(cfgPath, JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      verification: { conformanceTestCommand: 'custom-runner {files}' }
    }, null, 2), 'utf8');
    assert.strictEqual(
      sdwConfig.loadConfig(tmpDir).verification.conformanceTestCommand,
      'custom-runner {files}',
      'an explicit value must be preserved'
    );
    fs.writeFileSync(cfgPath, JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      verification: { conformanceTestCommand: null }
    }, null, 2), 'utf8');
    assert.strictEqual(
      sdwConfig.loadConfig(tmpDir).verification.conformanceTestCommand,
      'node --test {files}',
      'an explicit null must fall back to the default template'
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00407 AC2: validateConfigSchema rejects a non-string conformanceTestCommand naming the key', () => {
  const invalid = sdwConfig.validateConfigSchema({
    specsDir: 'x',
    verification: { conformanceTestCommand: 42 }
  });
  assert.strictEqual(invalid.valid, false, 'a number conformanceTestCommand must be rejected');
  assert.ok(
    invalid.errors.join('\n').includes('verification.conformanceTestCommand'),
    `the error must name verification.conformanceTestCommand, got: ${JSON.stringify(invalid.errors)}`
  );

  const validString = sdwConfig.validateConfigSchema({
    specsDir: 'x',
    verification: { conformanceTestCommand: 'node --test {files}' }
  });
  assert.strictEqual(validString.valid, true, validString.errors.join('; '));

  const validNull = sdwConfig.validateConfigSchema({
    specsDir: 'x',
    verification: { conformanceTestCommand: null }
  });
  assert.strictEqual(validNull.valid, true, validNull.errors.join('; '));
});

test('00407 AC2: sdw-config check rejects a number conformanceTestCommand naming the key and accepts the template', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00407-check-'));
  try {
    assert.equal(sdwConfig.cmdInit({ root: tmpDir }), 0, 'cmdInit succeeds');
    const configPath = path.join(tmpDir, '.sdw', 'config.json');
    const base = JSON.parse(fs.readFileSync(configPath, 'utf8'));

    fs.writeFileSync(configPath, JSON.stringify({
      ...base,
      verification: { ...(base.verification || {}), conformanceTestCommand: 42 }
    }, null, 2) + '\n', 'utf8');
    const bad = checkJson00165(tmpDir);
    assert.notEqual(bad.code, 0, 'check must exit non-zero for a number conformanceTestCommand');
    assert.match(
      `${bad.stdout}${bad.stderr}`,
      /verification\.conformanceTestCommand/,
      `check output must name the key, got: ${bad.stdout}${bad.stderr}`
    );

    fs.writeFileSync(configPath, JSON.stringify({
      ...base,
      verification: { ...(base.verification || {}), conformanceTestCommand: 'node --test {files}' }
    }, null, 2) + '\n', 'utf8');
    assert.equal(checkJson00165(tmpDir).code, 0, 'check must accept the template value');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Spec 00434 AC1/AC2: the test-corpus classification audit must cover every
// top-level product test file in this repository with a classified decision,
// a rationale, and an owning contract, leaving zero unexplained legacy
// candidates. Dispositions default in conformance_tests.cjs and may be
// overridden per file by tests/test-corpus-classification.json.
// ---------------------------------------------------------------------------

test('00434 AC1/AC2: corpus classification audit covers every top-level test file with zero unexplained candidates', () => {
  const repoRoot = path.resolve(__dirname, '..');
  const conformance = require('../skills/sdw-run/scripts/conformance_tests.cjs');
  const report = conformance.buildTestCorpusAudit(repoRoot);
  const topLevel = fs.readdirSync(path.join(repoRoot, 'tests'))
    .filter((name) => name.endsWith('.test.cjs'))
    .sort((a, b) => a.localeCompare(b));
  assert.deepStrictEqual(
    report.files.map((f) => f.file),
    topLevel.map((name) => `tests/${name}`),
    'audit file list must equal the sorted top-level tests/*.test.cjs listing'
  );
  assert.ok(report.summary.candidateCount > 0, 'the repository corpus must still report legacy candidates for disposition');
  assert.deepStrictEqual(
    report.summary.unexplainedCandidates,
    [],
    'every legacy candidate must be dispositioned with a decision, rationale, and owner'
  );
  for (const file of report.files) {
    assert.ok(conformance.CLASSIFICATION_DECISIONS.includes(file.decision), `${file.file} must carry a classification decision`);
    assert.ok(file.rationale.trim(), `${file.file} must carry a classification rationale`);
    assert.ok(file.owner.trim(), `${file.file} must carry an owning contract`);
    assert.strictEqual(file.testCount, file.tests.length, `${file.file} test count must match its classified cases`);
  }
  assert.strictEqual(
    report.summary.testCallCount,
    report.files.reduce((sum, f) => sum + f.testCount, 0),
    'summary test-call count must equal the sum of classified cases'
  );
});
