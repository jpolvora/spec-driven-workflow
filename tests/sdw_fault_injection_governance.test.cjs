'use strict';

// Spec 00116 (fault-injection gate) AC7-AC9: delivery gates, config sync, and the
// auditable non-revival of archived spec 00018. Test-authoring only; no production code.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { assertConfigSchemaSync } = require('./fixtures/config_schema_sync.cjs');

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
const SKILL_PATH = path.join(REPO_ROOT, 'skills', 'sdw-run', 'SKILL.md');
const RUN_CLI_PATH = path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs');
const SITE_INDEX_PATH = path.join(REPO_ROOT, 'docs', 'index.html');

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

// CR-003 regression: the gate already runs the suite, so AC7 asserts the
// wiring instead of re-running the whole suite recursively from inside it.
test('00116 AC7: npm test wiring points at the full suite and doctor passes (no nested suite)', () => {
  // The AC7 entry point itself must be the suite it claims to run.
  const pkg = readJson(path.join(REPO_ROOT, 'package.json'));
  assert.equal(pkg.scripts.test, 'node --test tests/*.test.cjs');

  const result = spawnNode([DOCTOR_CLI, 'doctor']);
  assert.equal(result.status, 0, result.output);
  assert.match(result.output, /sdw-rules doctor passed/, result.output);

  const ownSource = fs.readFileSync(__filename, 'utf8');
  assert.doesNotMatch(ownSource, /spawnSync\s*\(\s*npmBin/,
    'governance suite must not spawn a nested npm test run');
});

test('00116 AC8: every .sdw/config.json key is synced in both config schemas', () => {
  assertConfigSchemaSync({
    configPath: CONFIG_PATH,
    schemaPath: SCHEMA_PATH,
    refSchemaPath: REF_SCHEMA_PATH,
    labels: {
      schema: '.sdw/config.schema.json',
      ref: 'skills/sdw-config/references/config.schema.json'
    }
  });
});

test('00377 AC1: fault-injection config keys are synced across config.json and both schema copies', () => {
  const config = readJson(CONFIG_PATH);
  assert.equal(
    config.verification && config.verification.faultInjectionEnabled,
    false,
    '.sdw/config.json must set verification.faultInjectionEnabled to the exact default false'
  );
  assert.equal(
    config.verification && config.verification.faultInjectionCatalog,
    '.sdw/faults.json',
    '.sdw/config.json must set verification.faultInjectionCatalog to the exact default ".sdw/faults.json"'
  );

  for (const [label, file] of [['.sdw/config.schema.json', SCHEMA_PATH],
    ['skills/sdw-config/references/config.schema.json', REF_SCHEMA_PATH]]) {
    const schema = readJson(file);
    const verification = schema.properties && schema.properties.verification;
    const properties = verification && verification.properties;
    assert.ok(properties, `${label} must declare verification properties`);
    assert.equal(
      properties.faultInjectionEnabled && properties.faultInjectionEnabled.type,
      'boolean',
      `${label} verification.faultInjectionEnabled must be boolean`
    );
    assert.equal(
      properties.faultInjectionEnabled && properties.faultInjectionEnabled.default,
      false,
      `${label} verification.faultInjectionEnabled must default to exactly false`
    );
    assert.equal(
      properties.faultInjectionCatalog && properties.faultInjectionCatalog.type,
      'string',
      `${label} verification.faultInjectionCatalog must be string`
    );
    assert.equal(
      properties.faultInjectionCatalog && properties.faultInjectionCatalog.default,
      '.sdw/faults.json',
      `${label} verification.faultInjectionCatalog must default to exactly ".sdw/faults.json"`
    );
    assert.equal(verification.additionalProperties, false, `${label} verification stays closed`);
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

// CR-002 regression: fault-injection documents a direct CLI anchor, so it
// must not sit under "Subcommands" (every entry there is a sdw_run.cjs
// subcommand). It lives under "Standalone Tools" and the published site
// island carries the same placement.
test('00116 CR-002: fault-injection bullet is a standalone tool, not a sdw_run.cjs subcommand', () => {
  const skill = fs.readFileSync(SKILL_PATH, 'utf8');
  const subcommandsStart = skill.indexOf('## Subcommands');
  const standaloneStart = skill.indexOf('## Standalone Tools');
  assert.ok(subcommandsStart !== -1, 'SKILL.md carries a Subcommands section');
  assert.ok(standaloneStart > subcommandsStart, 'SKILL.md carries a Standalone Tools section after Subcommands');

  const subcommandsSection = skill.slice(subcommandsStart, standaloneStart);
  assert.doesNotMatch(subcommandsSection, /`fault-injection/,
    'fault-injection must not be listed as a sdw_run.cjs subcommand');

  const standaloneSection = skill.slice(standaloneStart, skill.indexOf('## One Specification Per Run'));
  assert.match(standaloneSection, /`fault-injection/,
    'fault-injection is documented under Standalone Tools');
  assert.ok(standaloneSection.includes('node skills/sdw-run/scripts/fault_injection.cjs'),
    'standalone bullet names the direct CLI anchor');
  assert.ok(standaloneSection.includes('not a `sdw_run.cjs` subcommand'),
    'standalone bullet states it is not a sdw_run.cjs subcommand');

  // The documented anchor is the direct CLI; sdw_run.cjs has no such subcommand.
  const help = spawnNode([CLI, '--help']);
  assert.equal(help.status, 0, help.output);
  const viaRun = spawnNode([RUN_CLI_PATH, 'fault-injection']);
  assert.equal(viaRun.status, 1, viaRun.output);
  assert.match(viaRun.output, /Unknown subcommand: "fault-injection"/, viaRun.output);

  const html = fs.readFileSync(SITE_INDEX_PATH, 'utf8');
  assert.ok(html.includes('\\n## Standalone Tools\\n\\n- `fault-injection'),
    'docs/index.html island places the fault-injection bullet directly under Standalone Tools');
});
