'use strict';

// Spec 00088 AC9-AC12: .sdw/config.schema.json is the single source of configuration defaults.
// These tests pin the externally observable contract (init output, sync add-only behavior,
// read-only check warning, and schema-driven derivation) without touching production code.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const CLI = path.resolve(__dirname, '../skills/sdw-config/scripts/sdw_config.cjs');
const SKILLS_ROOT = path.resolve(__dirname, '../skills');
const DEFAULTS_HELPER = path.resolve(__dirname, '../skills/sdw-config/scripts/config_defaults.cjs');

function makeProject(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-defaults-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const proc = run(root, 'init');
  assert.equal(proc.status, 0, `init must succeed, got ${proc.status}: ${output(proc)}`);
  return root;
}

function run(root, subcommand, args = []) {
  return spawnSync(process.execPath, [CLI, subcommand, '--root', root, ...args], {
    encoding: 'utf8',
    env: process.env
  });
}

function runCheck(root, args = []) {
  return run(root, 'check', ['--skills-root', SKILLS_ROOT, ...args]);
}

function output(proc) {
  return `${proc.stdout || ''}${proc.stderr || ''}`;
}

function configPath(root) {
  return path.join(root, '.sdw', 'config.json');
}

function schemaPath(root) {
  return path.join(root, '.sdw', 'config.schema.json');
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeJson(file, value) {
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n', 'utf8');
}

// Independent walker: every property that declares `default`, at any depth.
function collectDefaults(schema, prefix = '') {
  const entries = [];
  const properties = schema && typeof schema === 'object' ? schema.properties : null;
  if (!properties || typeof properties !== 'object') return entries;
  for (const [key, value] of Object.entries(properties)) {
    const keyPath = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'default')) {
      entries.push([keyPath, value.default]);
    }
    if (value && typeof value === 'object') entries.push(...collectDefaults(value, keyPath));
  }
  return entries;
}

function hasPath(object, dotted) {
  return dotted.split('.').every((key) => {
    if (object === null || typeof object !== 'object' || !Object.prototype.hasOwnProperty.call(object, key)) {
      return false;
    }
    object = object[key];
    return true;
  });
}

function getPath(object, dotted) {
  return dotted.split('.').reduce((acc, key) => (
    acc !== null && typeof acc === 'object' && Object.prototype.hasOwnProperty.call(acc, key) ? acc[key] : undefined
  ), object);
}

function absentDefaultedPaths(root) {
  const schema = readJson(schemaPath(root));
  const config = readJson(configPath(root));
  return collectDefaults(schema).map(([keyPath]) => keyPath).filter((keyPath) => !hasPath(config, keyPath));
}

function assertDefaultedPathsPresent(root, label) {
  const schema = readJson(schemaPath(root));
  const config = readJson(configPath(root));
  const defaults = collectDefaults(schema);
  assert.ok(defaults.length > 0, 'the schema declares at least one default');

  const missing = defaults.filter(([keyPath]) => !hasPath(config, keyPath)).map(([keyPath]) => keyPath);
  assert.deepEqual(missing, [], `${label} must contain every schema-defaulted path; absent: ${missing.join(', ')}`);
}

function assertPopulatedDefaults(root, label) {
  const schema = readJson(schemaPath(root));
  const config = readJson(configPath(root));
  const defaults = collectDefaults(schema);
  assert.ok(defaults.length > 0, 'the schema declares at least one default');

  const missing = defaults.filter(([keyPath]) => !hasPath(config, keyPath)).map(([keyPath]) => keyPath);
  assert.deepEqual(missing, [], `${label} must populate every schema-defaulted property; absent: ${missing.join(', ')}`);

  for (const [keyPath, defaultValue] of defaults) {
    assert.deepEqual(
      getPath(config, keyPath),
      defaultValue,
      `${label} must write the schema default for "${keyPath}"`
    );
  }
}

test('AC9: init populates every schema-defaulted property recursively', (t) => {
  const root = makeProject(t);
  assertPopulatedDefaults(root, 'init');
});

test('AC10: sync adds every absent defaulted property and preserves existing values', (t) => {
  const root = makeProject(t);
  const file = configPath(root);
  const config = readJson(file);

  // Deliberate operator values that sync must never overwrite.
  config.scoreMin = 4;
  config.changelogFile = '{projectRoot}/docs/CUSTOM-CHANGELOG.md';
  config.llmConfig = config.llmConfig || {};
  delete config.llmConfig.orch;

  // A second absent defaulted key, so "every absent property" is exercised beyond one.
  delete config.branching;
  writeJson(file, config);

  const before = absentDefaultedPaths(root);
  assert.ok(before.includes('llmConfig.orch'), 'the fixture removes a defaulted key at depth');

  const proc = run(root, 'sync');
  assert.equal(proc.status, 0, `sync must succeed, got ${proc.status}: ${output(proc)}`);
  assert.match(output(proc), /llmConfig\.orch/, 'sync reports the added key');

  const synced = readJson(file);
  assert.equal(synced.scoreMin, 4, 'sync preserves an existing non-default value');
  assert.equal(synced.changelogFile, config.changelogFile, 'sync preserves an existing nested string value');
  assertDefaultedPathsPresent(root, 'sync');

  // Idempotent: a second sync changes nothing.
  const afterFirst = fs.readFileSync(file, 'utf8');
  const second = run(root, 'sync');
  assert.equal(second.status, 0, `second sync must succeed, got ${second.status}: ${output(second)}`);
  assert.equal(fs.readFileSync(file, 'utf8'), afterFirst, 'a second sync must not rewrite content that already has all defaults');
});

test('AC11: check warns about absent defaulted properties and never writes', (t) => {
  const root = makeProject(t);
  const file = configPath(root);
  const config = readJson(file);
  config.llmConfig = config.llmConfig || {};
  delete config.llmConfig.orch;
  writeJson(file, config);

  const before = fs.readFileSync(file);
  const proc = runCheck(root, ['--json']);
  assert.equal(proc.status, 0, `absent defaults must be a warning, not a failure; got ${proc.status}: ${output(proc)}`);

  const data = JSON.parse(proc.stdout);
  const warnings = JSON.stringify(data.warnings || []);
  assert.match(warnings, /config_defaults/, 'check reports the config_defaults warning');
  assert.match(warnings, /\d+ absent key/i, 'the warning counts the absent defaulted keys');
  assert.ok(
    !(data.errors || []).some((entry) => /config_defaults/i.test(String(entry))),
    'absent defaults are never reported as errors'
  );

  assert.equal(fs.readFileSync(file).toString(), before.toString(), 'check must leave the config file byte-identical');
});

test('AC12: collectDefaults and fillDefaults derive defaults from the schema', () => {
  assert.ok(fs.existsSync(DEFAULTS_HELPER), 'skills/sdw-config/scripts/config_defaults.cjs must exist');
  const { collectDefaults: collect, fillDefaults: fill } = require(DEFAULTS_HELPER);
  assert.equal(typeof collect, 'function', 'collectDefaults is exported');
  assert.equal(typeof fill, 'function', 'fillDefaults is exported');

  const schema = {
    $schema: 'http://json-schema.org/draft-07/schema#',
    $id: 'synthetic',
    title: 'Synthetic',
    description: 'ignored metadata',
    properties: {
      plain: { type: 'string' },
      top: { type: 'string', default: 'a' },
      nested: {
        type: 'object',
        properties: {
          inner: { type: 'number', default: 7 },
          deep: {
            type: 'object',
            properties: {
              leaf: { type: 'boolean', default: false }
            }
          }
        }
      }
    }
  };

  const collected = collect(schema);
  assert.deepEqual(
    collected.map(([keyPath]) => keyPath).sort(),
    ['nested.deep.leaf', 'nested.inner', 'top'],
    'collectDefaults returns only properties that declare a default'
  );
  const collectedByPath = new Map(collected);
  assert.equal(collectedByPath.get('top'), 'a');
  assert.equal(collectedByPath.get('nested.inner'), 7);
  assert.equal(collectedByPath.get('nested.deep.leaf'), false);

  const config = {
    top: 'custom',
    nested: { inner: 0 },
    preserveNull: null,
    preserveEmpty: '',
    preserveArray: []
  };
  const filled = fill(config, schema);
  assert.equal(filled.top, 'custom', 'present values win');
  assert.equal(filled.nested.inner, 0, 'present falsy values win');
  assert.equal(filled.nested.deep.leaf, false, 'absent nested defaults are added');
  assert.equal(filled.preserveNull, null);
  assert.equal(filled.preserveEmpty, '');
  assert.deepEqual(filled.preserveArray, []);
  assert.equal(config.nested.deep, undefined, 'fillDefaults does not mutate its input');
});

test('AC12: sync derives a default from the project schema that no code table could know', (t) => {
  const root = makeProject(t);
  const schema = {
    $schema: 'http://json-schema.org/draft-07/schema#',
    type: 'object',
    properties: {
      specsDir: { type: 'string' },
      spec00088Derived: { type: 'string', default: 'derived-from-schema' },
      spec00088Group: {
        type: 'object',
        properties: {
          nested: { type: 'string', default: 'nested-derived-from-schema' }
        }
      }
    }
  };
  writeJson(schemaPath(root), schema);

  const config = readJson(configPath(root));
  delete config.spec00088Derived;
  delete config.spec00088Group;
  writeJson(configPath(root), config);

  const proc = run(root, 'sync');
  assert.equal(proc.status, 0, `sync must succeed against the project schema, got ${proc.status}: ${output(proc)}`);

  const synced = readJson(configPath(root));
  assert.equal(synced.spec00088Derived, 'derived-from-schema', 'sync materializes an unknown defaulted leaf from the schema');
  assert.equal(synced.spec00088Group.nested, 'nested-derived-from-schema', 'sync materializes unknown nested defaults from the schema');
});

// ---------------------------------------------------------------------------
// 00165-us-243: sync must materialize the three retro candidate keys from the
// SHIPPED schema copy, not only from the embedded DEFAULT_SCHEMA. A workspace
// whose schema copy is refreshed from the published .sdw/config.schema.json is
// the exact scenario the fix targets. TDD-red today: that published copy omits
// the keys, so sync adds nothing; GREEN once both published copies declare them.
// ---------------------------------------------------------------------------

const REPO_SCHEMA_00165 = path.resolve(__dirname, '..', '.sdw', 'config.schema.json');

function usePublishedSchema00165(root) {
  fs.copyFileSync(REPO_SCHEMA_00165, schemaPath(root));
}

test('00165 AC3: sync materializes the three retro candidate keys from the published schema and preserves configured values', (t) => {
  const root = makeProject(t);
  usePublishedSchema00165(root);
  const file = configPath(root);
  const config = readJson(file);
  config.retro = config.retro || {};
  delete config.retro.candidateMode;
  delete config.retro.candidateModel;
  delete config.retro.candidateEffort;
  // Operator values that sync must never overwrite.
  config.retro.enabled = true;
  config.retro.followUp = 'record';
  config.scoreMin = 4;
  writeJson(file, config);

  const proc = run(root, 'sync', ['--json']);
  assert.equal(proc.status, 0, `sync must succeed, got ${proc.status}: ${output(proc)}`);

  const synced = readJson(file);
  assert.equal(synced.retro.candidateMode, 'none',
    'sync must add an absent candidateMode with the exact schema default "none"');
  assert.equal(synced.retro.candidateModel, null,
    'sync must add an absent candidateModel with the exact schema default null');
  assert.equal(synced.retro.candidateEffort, null,
    'sync must add an absent candidateEffort with the exact schema default null');
  assert.equal(synced.retro.enabled, true, 'sync preserves the configured retro.enabled');
  assert.equal(synced.retro.followUp, 'record', 'sync preserves the configured retro.followUp');
  assert.equal(synced.scoreMin, 4, 'sync preserves the configured scoreMin');

  const added = JSON.parse(proc.stdout).added || [];
  for (const keyPath of ['retro.candidateMode', 'retro.candidateModel', 'retro.candidateEffort']) {
    assert.ok(added.includes(keyPath), `sync must report adding ${keyPath}`);
  }

  // Idempotent: a second sync changes nothing.
  const afterFirst = fs.readFileSync(file, 'utf8');
  const second = run(root, 'sync');
  assert.equal(second.status, 0, `second sync must succeed, got ${second.status}: ${output(second)}`);
  assert.equal(fs.readFileSync(file, 'utf8'), afterFirst,
    'a second sync must not rewrite a config that already has all defaults');
});

test('00165 AC3: sync preserves an already-configured retro.candidateMode "command" across repeated attempts (legacy config)', (t) => {
  const root = makeProject(t);
  usePublishedSchema00165(root);
  const file = configPath(root);
  const config = readJson(file);
  config.retro = config.retro || {};
  config.retro.candidateMode = 'command'; // explicit value from a config that predates the fix
  delete config.retro.candidateModel;
  delete config.retro.candidateEffort;
  writeJson(file, config);

  for (const attempt of ['first', 'second']) {
    const proc = run(root, 'sync');
    assert.equal(proc.status, 0, `${attempt} sync must succeed: ${output(proc)}`);
    const synced = readJson(file);
    assert.equal(synced.retro.candidateMode, 'command',
      `${attempt} sync must keep the explicit candidateMode "command", never overwrite with "none"`);
    assert.equal(synced.retro.candidateModel, null,
      `${attempt} sync must add the absent candidateModel with default null`);
    assert.equal(synced.retro.candidateEffort, null,
      `${attempt} sync must add the absent candidateEffort with default null`);
  }
});

test('00165 AC3 negative: sync fails closed on an invalid published schema without touching the config', (t) => {
  const root = makeProject(t);
  fs.writeFileSync(schemaPath(root), '{ not valid JSON', 'utf8');
  const before = fs.readFileSync(configPath(root));
  const proc = run(root, 'sync');
  assert.equal(proc.status, 1, `sync must exit 1 on invalid schema: ${output(proc)}`);
  assert.match(output(proc), /Invalid JSON/i, 'the failure names invalid JSON');
  assert.equal(fs.readFileSync(configPath(root)).toString(), before.toString(),
    'config.json stays byte-identical after a failed sync');
});

// ---------------------------------------------------------------------------
// 00170-turbo-guardrail-resolution-split-00159-a: AC1 pins the new guardrail
// defaults across the embedded schema and both published schema copies, plus
// init/sync materialization. TDD-red until those schema entries land.
// ---------------------------------------------------------------------------

test('00170 AC1: embedded and both published schemas declare guardrail defaults 15/6 as non-negative integers', () => {
  const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
  const repoRoot = path.resolve(__dirname, '..');
  const copies = [
    ['DEFAULT_SCHEMA', sdwConfig.DEFAULT_SCHEMA],
    ['.sdw/config.schema.json', readJson(path.join(repoRoot, '.sdw', 'config.schema.json'))],
    ['skills/sdw-config/references/config.schema.json',
      readJson(path.join(repoRoot, 'skills', 'sdw-config', 'references', 'config.schema.json'))]
  ];
  const expected = [
    ['turboGuardrailMaxAcs', 15],
    ['turboGuardrailMaxTargetFiles', 6]
  ];
  for (const [label, schema] of copies) {
    for (const [key, defaultValue] of expected) {
      const prop = schema.properties[key];
      assert.ok(prop, `${label} declares ${key}`);
      assert.equal(prop.type, 'integer', `${label} declares ${key} as integer`);
      assert.equal(prop.minimum, 0, `${label} keeps ${key} non-negative`);
      assert.equal(prop.default, defaultValue, `${label} defaults ${key} to exactly ${defaultValue}`);
    }
  }
});

test('00170 AC1: init materializes guardrail defaults 15/6 from the schema', (t) => {
  const root = makeProject(t);
  const config = readJson(configPath(root));
  assert.equal(config.turboGuardrailMaxAcs, 15, 'init adds turboGuardrailMaxAcs as exactly 15');
  assert.equal(config.turboGuardrailMaxTargetFiles, 6, 'init adds turboGuardrailMaxTargetFiles as exactly 6');
});

// ---------------------------------------------------------------------------
// 00223 AC1/AC2: includeStateArtifacts boolean seeded false + validated.
// TDD-red until DEFAULT_CONFIG/DEFAULT_SCHEMA/validateConfigSchema land it.
// ---------------------------------------------------------------------------

test('00223 AC1: embedded and both published schemas declare includeStateArtifacts boolean default false; repo config operator override true', () => {
  const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
  const repoRoot = path.resolve(__dirname, '..');
  assert.equal(sdwConfig.DEFAULT_CONFIG.includeStateArtifacts, false,
    'DEFAULT_CONFIG seeds includeStateArtifacts exactly false');
  const copies = [
    ['DEFAULT_SCHEMA', sdwConfig.DEFAULT_SCHEMA],
    ['.sdw/config.schema.json', readJson(path.join(repoRoot, '.sdw', 'config.schema.json'))],
    ['skills/sdw-config/references/config.schema.json',
      readJson(path.join(repoRoot, 'skills', 'sdw-config', 'references', 'config.schema.json'))]
  ];
  for (const [label, schema] of copies) {
    const prop = schema.properties.includeStateArtifacts;
    assert.ok(prop, `${label} declares includeStateArtifacts`);
    assert.equal(prop.type, 'boolean', `${label} declares includeStateArtifacts as boolean`);
    assert.equal(prop.default, false, `${label} defaults includeStateArtifacts to exactly false`);
  }
  assert.equal(
    fs.readFileSync(path.join(repoRoot, '.sdw', 'config.schema.json'), 'utf8'),
    fs.readFileSync(path.join(repoRoot, 'skills', 'sdw-config', 'references', 'config.schema.json'), 'utf8'),
    'both schema copies stay byte-identical');
  assert.equal(readJson(path.join(repoRoot, '.sdw', 'config.json')).includeStateArtifacts, true,
    'repo .sdw/config.json operator override sets includeStateArtifacts exactly true (deliberate operator commit b8d6ca7f; default remains false in DEFAULT_CONFIG and both schemas)');
});

test('00223 AC1 sequence: init seeds false; sync adds absent as false and preserves configured true across repeated attempts', (t) => {
  const root = makeProject(t);
  const file = configPath(root);
  assert.equal(readJson(file).includeStateArtifacts, false, 'init seeds includeStateArtifacts exactly false');

  const cfg = readJson(file);
  delete cfg.includeStateArtifacts;
  writeJson(file, cfg);
  assert.equal(run(root, 'sync').status, 0, 'sync succeeds');
  assert.equal(readJson(file).includeStateArtifacts, false, 'sync adds absent key as exactly false');

  const configured = readJson(file);
  configured.includeStateArtifacts = true;
  writeJson(file, configured);
  for (const attempt of ['first', 'second']) {
    assert.equal(run(root, 'sync').status, 0, `${attempt} sync succeeds`);
    assert.equal(readJson(file).includeStateArtifacts, true,
      `${attempt} sync preserves configured includeStateArtifacts true exactly`);
  }
});

test('00223 AC2: validateConfigSchema rejects non-boolean includeStateArtifacts naming the key; absent loads as exactly false', (t) => {
  const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
  const base = { specsDir: '{projectRoot}/.sdw/specs' };
  for (const bad of ['yes', 1, null, []]) {
    const result = sdwConfig.validateConfigSchema({ ...base, includeStateArtifacts: bad }, path.resolve(__dirname, '..'));
    assert.equal(result.valid, false, `includeStateArtifacts=${JSON.stringify(bad)} rejected`);
    assert.ok((result.errors || []).some(e => String(e).includes('includeStateArtifacts')),
      'error names includeStateArtifacts');
  }
  assert.equal(sdwConfig.validateConfigSchema({ ...base }, path.resolve(__dirname, '..')).valid, true,
    'absent includeStateArtifacts validates');

  const root = makeTempRoot(t);
  const file = configPath(root);
  const cfg = readJson(file);
  delete cfg.includeStateArtifacts;
  writeJson(file, cfg);
  assert.equal(sdwConfig.loadConfig(root).includeStateArtifacts, false,
    'absent includeStateArtifacts loads as exactly false');
});

function makeTempRoot(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00223-cfg-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  assert.equal(run(root, 'init').status, 0, 'init succeeds');
  return root;
}

// ---------------------------------------------------------------------------
// 00225 AC1/AC2: strictMode boolean seeded false + validated.
// TDD-red until DEFAULT_CONFIG/DEFAULT_SCHEMA/validateConfigSchema land it.
// ---------------------------------------------------------------------------

test('00225 AC1: embedded and both published schemas declare strictMode boolean default false; repo config seeds false', () => {
  const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
  const repoRoot = path.resolve(__dirname, '..');
  assert.equal(sdwConfig.DEFAULT_CONFIG.strictMode, false,
    'DEFAULT_CONFIG seeds strictMode exactly false');
  const copies = [
    ['DEFAULT_SCHEMA', sdwConfig.DEFAULT_SCHEMA],
    ['.sdw/config.schema.json', readJson(path.join(repoRoot, '.sdw', 'config.schema.json'))],
    ['skills/sdw-config/references/config.schema.json',
      readJson(path.join(repoRoot, 'skills', 'sdw-config', 'references', 'config.schema.json'))]
  ];
  for (const [label, schema] of copies) {
    const prop = schema.properties.strictMode;
    assert.ok(prop, `${label} declares strictMode`);
    assert.equal(prop.type, 'boolean', `${label} declares strictMode as boolean`);
    assert.equal(prop.default, false, `${label} defaults strictMode to exactly false`);
  }
  assert.equal(
    fs.readFileSync(path.join(repoRoot, '.sdw', 'config.schema.json'), 'utf8'),
    fs.readFileSync(path.join(repoRoot, 'skills', 'sdw-config', 'references', 'config.schema.json'), 'utf8'),
    'both schema copies stay byte-identical');
  assert.equal(readJson(path.join(repoRoot, '.sdw', 'config.json')).strictMode, false,
    'repo .sdw/config.json seeds strictMode exactly false');
});

test('00225 AC1 sequence: init seeds false; sync adds absent as false and preserves configured true across repeated attempts', (t) => {
  const root = makeProject(t);
  const file = configPath(root);
  assert.equal(readJson(file).strictMode, false, 'init seeds strictMode exactly false');

  const cfg = readJson(file);
  delete cfg.strictMode;
  writeJson(file, cfg);
  assert.equal(run(root, 'sync').status, 0, 'sync succeeds');
  assert.equal(readJson(file).strictMode, false, 'sync adds absent key as exactly false');

  const configured = readJson(file);
  configured.strictMode = true;
  writeJson(file, configured);
  for (const attempt of ['first', 'second']) {
    assert.equal(run(root, 'sync').status, 0, `${attempt} sync succeeds`);
    assert.equal(readJson(file).strictMode, true,
      `${attempt} sync preserves configured strictMode true exactly`);
  }
});

test('00225 AC2: validateConfigSchema rejects non-boolean strictMode naming the key; absent loads as exactly false', (t) => {
  const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
  const base = { specsDir: '{projectRoot}/.sdw/specs' };
  for (const bad of ['yes', 1, null, []]) {
    const result = sdwConfig.validateConfigSchema({ ...base, strictMode: bad }, path.resolve(__dirname, '..'));
    assert.equal(result.valid, false, `strictMode=${JSON.stringify(bad)} rejected`);
    assert.ok((result.errors || []).some(e => String(e).includes('strictMode')),
      'error names strictMode');
  }
  assert.equal(sdwConfig.validateConfigSchema({ ...base }, path.resolve(__dirname, '..')).valid, true,
    'absent strictMode validates');

  const root = makeTempRoot(t);
  const file = configPath(root);
  const cfg = readJson(file);
  delete cfg.strictMode;
  writeJson(file, cfg);
  assert.equal(sdwConfig.loadConfig(root).strictMode, false,
    'absent strictMode loads as exactly false (legacy config predating the key)');
});

test('00170 AC1 sequence: sync adds an absent guardrail default and preserves a configured one across repeated attempts', (t) => {
  const root = makeProject(t);
  const file = configPath(root);
  const config = readJson(file);
  delete config.turboGuardrailMaxAcs;
  config.turboGuardrailMaxTargetFiles = 4; // legacy configured value
  writeJson(file, config);

  for (const attempt of ['first', 'second']) {
    const proc = run(root, 'sync');
    assert.equal(proc.status, 0, `${attempt} sync must succeed: ${output(proc)}`);
    const synced = readJson(file);
    assert.equal(synced.turboGuardrailMaxAcs, 15, `${attempt} sync adds the absent AC limit as exactly 15`);
    assert.equal(synced.turboGuardrailMaxTargetFiles, 4, `${attempt} sync never overwrites the configured file limit 4`);
  }
});
