'use strict';

// Spec 00116 (fault-injection gate) AC7-AC9: delivery gates, config sync, and the
// auditable non-revival of archived spec 00018. Test-authoring only; no production code.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const CLI = path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'fault_injection.cjs');
const DOCTOR_CLI = path.join(REPO_ROOT, 'skills', 'sdw-rules', 'scripts', 'sdw_rules.cjs');
const SPEC_PATH =
  path.join(REPO_ROOT, '.sdw', 'specs', '00116-us-157-fault-injection-gate-prove-tests.md');
const CONFIG_PATH = path.join(REPO_ROOT, '.sdw', 'config.json');
const SCHEMA_PATH = path.join(REPO_ROOT, '.sdw', 'config.schema.json');
const REF_SCHEMA_PATH =
  path.join(REPO_ROOT, 'skills', 'sdw-config', 'references', 'config.schema.json');
const DIRECTORY_STRUCTURE_PATH = path.join(REPO_ROOT, '.sdw', 'directory-structure.md');
const NESTED_NPM_GUARD = 'SDW_00116_AC7_NESTED_NPM_TEST';

function cleanEnv(extra = {}) {
  const env = { ...process.env, ...extra };
  delete env.NODE_TEST_CONTEXT;
  return env;
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function spawnNode(args, extraEnv = {}) {
  const proc = spawnSync(process.execPath, args, {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    timeout: 120000,
    maxBuffer: 16 * 1024 * 1024,
    env: cleanEnv(extraEnv)
  });
  assert.equal(proc.error, undefined, proc.error ? proc.error.message : '');
  return { status: proc.status, stdout: proc.stdout || '', stderr: proc.stderr || '',
    output: `${proc.stdout || ''}\n${proc.stderr || ''}` };
}

function listFilesRecursive(dir) {
  const files = [];
  for (const name of fs.readdirSync(dir).sort()) {
    const abs = path.join(dir, name);
    if (fs.lstatSync(abs).isDirectory()) files.push(...listFilesRecursive(abs));
    else files.push(path.relative(REPO_ROOT, abs));
  }
  return files;
}

test('00116 AC7: sdw-rules doctor passes with exit exactly 0', () => {
  const result = spawnNode([DOCTOR_CLI, 'doctor']);
  assert.equal(result.status, 0, result.output);
  assert.match(result.output, /sdw-rules doctor passed/, result.output);
  assert.match(result.output, /0 violations/, result.output);
});

test('00116 AC7: npm test passes', {
  skip: process.env[NESTED_NPM_GUARD]
    ? 'nested npm test run: re-running the full suite here would recurse'
    : false,
  timeout: 900000
}, () => {
  // The AC7 entry point itself must be the suite it claims to run.
  const pkg = readJson(path.join(REPO_ROOT, 'package.json'));
  assert.equal(pkg.scripts.test, 'node --test tests/*.test.cjs');

  const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const proc = spawnSync(npmBin, ['test'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    timeout: 840000,
    maxBuffer: 64 * 1024 * 1024,
    env: cleanEnv({ [NESTED_NPM_GUARD]: '1' })
  });
  assert.equal(proc.error, undefined, proc.error ? proc.error.message : '');
  const output = `${proc.stdout || ''}\n${proc.stderr || ''}`;
  assert.equal(proc.status, 0, `nested npm test failed; tail:\n${output.slice(-3000)}`);
});

test('00116 AC8: every .sdw/config.json key is synced in both config schemas', () => {
  const config = readJson(CONFIG_PATH);
  const schemaText = fs.readFileSync(SCHEMA_PATH, 'utf8');
  const refSchemaText = fs.readFileSync(REF_SCHEMA_PATH, 'utf8');
  assert.equal(refSchemaText, schemaText,
    'skills/sdw-config/references/config.schema.json must stay byte-identical to .sdw/config.schema.json');

  const schemaOnly = [];
  for (const [label, schema] of [['.sdw/config.schema.json', JSON.parse(schemaText)],
    ['skills/sdw-config/references/config.schema.json', JSON.parse(refSchemaText)]]) {
    assert.ok(schema.properties && typeof schema.properties === 'object',
      `${label} must declare top-level properties`);
    const missing = Object.keys(config).filter((key) => !(key in schema.properties));
    assert.deepEqual(missing, [], `${label} must declare every config.json key; absent: ${missing.join(', ')}`);
    schemaOnly.push(Object.keys(schema.properties).filter((key) => !(key in config)).sort());
  }
  // Exact pin: availableModels is the one schema-only key (default []), nothing else drifts.
  assert.deepEqual(schemaOnly[0], ['availableModels']);
  assert.deepEqual(schemaOnly[1], ['availableModels']);
});

test('00116 AC8: this spec adds no fault-injection config key, so no config sync is owed', () => {
  for (const [label, file] of [['.sdw/config.json', CONFIG_PATH],
    ['.sdw/config.schema.json', SCHEMA_PATH],
    ['skills/sdw-config/references/config.schema.json', REF_SCHEMA_PATH]]) {
    const parsed = readJson(file);
    const properties = label.endsWith('config.json') ? Object.keys(parsed) : Object.keys(parsed.properties || {});
    const faultKeys = properties.filter((key) => /fault/i.test(key));
    assert.deepEqual(faultKeys, [], `${label} must carry no fault-injection config key; found: ${faultKeys.join(', ')}`);
    for (const key of ['faultInjection', 'faults', 'faultCatalog']) {
      assert.equal(properties.includes(key), false, `${label} must not define "${key}"`);
    }
  }
});

test('00116 AC8: directory-structure and the owning CLI sync the faults.json artifact', () => {
  assert.ok(fs.existsSync(CLI), 'owning CLI anchor exists at skills/sdw-run/scripts/fault_injection.cjs');
  const structure = fs.readFileSync(DIRECTORY_STRUCTURE_PATH, 'utf8');
  for (const needle of ['.sdw/config.json', '.sdw/config.schema.json', '.sdw/faults.json',
    'skills/sdw-run/scripts/fault_injection.cjs']) {
    assert.ok(structure.includes(needle), `.sdw/directory-structure.md must mention ${needle}`);
  }

  const help = spawnNode([CLI, '--help']);
  assert.equal(help.status, 0, help.output);
  assert.ok(help.stdout.includes('<root>/.sdw/faults.json'),
    `CLI help must document the default catalog path .sdw/faults.json: ${help.output}`);
});

test('00116 AC9: the spec lists exactly what was not revived from spec 00018, and why', () => {
  assert.ok(fs.existsSync(SPEC_PATH), 'spec 00116 exists');
  const spec = fs.readFileSync(SPEC_PATH, 'utf8');
  for (const item of ['verifier agent', 'scratch-worktree lifecycle', '`audit` command',
    'ship-blocking verdicts']) {
    assert.ok(spec.includes(item), `spec must explicitly list the not-revived item: ${item}`);
  }
  assert.ok(spec.includes('not** a revival'), 'spec must frame 00116 as not a revival of 00018');
  assert.ok(spec.includes('lean successor'), 'spec must name the lean-successor rationale');
  assert.ok(spec.includes('excluded from the lean baseline because'),
    'spec must state why 00018 was excluded from the lean baseline');
});

test('00116 AC9: no 00018 surface was revived in config, scripts, or the CLI', () => {
  for (const [label, file] of [['.sdw/config.json', CONFIG_PATH],
    ['.sdw/config.schema.json', SCHEMA_PATH],
    ['skills/sdw-config/references/config.schema.json', REF_SCHEMA_PATH]]) {
    const parsed = readJson(file);
    const properties = label.endsWith('config.json') ? parsed : (parsed.properties || {});
    assert.equal(properties.freshVerifyEnabled, undefined,
      `${label} must not revive the freshVerifyEnabled key from spec 00018`);
  }

  const scriptsDir = path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts');
  const revived = listFilesRecursive(scriptsDir)
    .filter((file) => /fresh|verif|audit/i.test(path.basename(file)));
  assert.deepEqual(revived, [], `no fresh-verify/verifier/audit script may be revived; found: ${revived.join(', ')}`);

  const help = spawnNode([CLI, '--help']);
  assert.equal(help.status, 0, help.output);
  assert.doesNotMatch(help.stdout, /worktree|verdict|ship-blocking|fresh/i,
    `CLI help must not revive scratch-worktree lifecycle or ship-blocking verdicts: ${help.output}`);

  // Repeated attempts: both forms are rejected fail-closed with distinct messages (exit exactly 2).
  const positional = spawnNode([CLI, 'audit']);
  assert.equal(positional.status, 2, positional.output);
  assert.match(positional.output, /unknown argument audit/, positional.output);
  const option = spawnNode([CLI, '--audit']);
  assert.equal(option.status, 2, option.output);
  assert.match(option.output, /unknown option --audit/, option.output);
});
