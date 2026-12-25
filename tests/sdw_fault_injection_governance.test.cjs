'use strict';

// Spec 00116 (fault-injection gate) AC7-AC9: delivery gates, config sync, and the
// auditable non-revival of archived spec 00018. Test-authoring only; no production code.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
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

// ---------------------------------------------------------------------------
// Spec 00377 AC10: documentation, config/schema copies, ship evidence contract,
// and generated site claims stay synchronized with the opt-in Step 4 gate.
// ---------------------------------------------------------------------------

const ORCHESTRATOR_PATH = path.join(REPO_ROOT, 'skills', 'sdw-run', 'references', 'orchestrator_protocol.md');
const SHIP_PROTOCOL_PATH = path.join(REPO_ROOT, 'skills', 'sdw-ship-pr', 'references', 'ship_protocol.md');
const CONFIG_SPEC_PATH = path.join(REPO_ROOT, 'skills', 'sdw-config', 'references', 'config_spec.md');
const README_PATH = path.join(REPO_ROOT, 'README.md');
const FEATURES_PATH = path.join(REPO_ROOT, 'FEATURES.md');
const CONFIG_CLI_PATH = path.join(REPO_ROOT, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');

function sliceBetween(text, startMarker, endMarker) {
  const start = text.indexOf(startMarker);
  assert.ok(start !== -1, `missing section start: ${startMarker}`);
  const end = endMarker ? text.indexOf(endMarker, start + startMarker.length) : -1;
  assert.ok(!endMarker || end !== -1, `missing section end: ${endMarker}`);
  return text.slice(start, end === -1 ? undefined : end);
}

function readSkillsDataIsland(html) {
  const match = html.match(/<script[^>]*type=["']application\/json["'][^>]*\bid=["']skills-data["'][^>]*>([\s\S]*?)<\/script>/i)
    || html.match(/<script[^>]*\bid=["']skills-data["'][^>]*>([\s\S]*?)<\/script>/i);
  assert.ok(match, 'docs/index.html carries the generated skills-data island');
  return JSON.parse(match[1].trim());
}

test('00377 AC10: sdw-run SKILL.md Step 4 and Standalone Tools document the opt-in Step 4 fault-injection gate', () => {
  const skill = fs.readFileSync(SKILL_PATH, 'utf8');
  const step4 = sliceBetween(skill, '4. **Implementation Execution', '5. **Evaluate Conformance Score');
  assert.match(step4, /fault[- ]injection/i, 'SKILL.md Step 4 must document the opt-in fault-injection substep');
  assert.ok(step4.includes('faultInjectionEnabled'), 'Step 4 must name verification.faultInjectionEnabled');
  assert.ok(step4.includes('faultInjectionCatalog'), 'Step 4 must name verification.faultInjectionCatalog');
  assert.ok(step4.includes('.sdw/faults.json'), 'Step 4 must name the default catalog .sdw/faults.json');
  assert.match(step4, /default[^\n]{0,12}false/i, 'Step 4 must document the default-off setting');
  assert.match(step4, /gates\.faultInjection|gate\.faultInjection|step 4[^\n]{0,40}fault/i,
    'Step 4 must document the recorded gate entry');
  assert.ok(step4.includes('step-4-fault-injection.json'), 'Step 4 must name the Step 4 fault-injection artifact');
  assert.match(step4, /blockedGate[^\n]{0,100}faultInjection|faultInjection[^\n]{0,100}blockedGate/i,
    'Step 4 must document faultInjection failure mapping');

  const standaloneStart = skill.indexOf('## Standalone Tools');
  const standaloneEnd = skill.indexOf('## One Specification Per Run');
  assert.ok(standaloneStart !== -1 && standaloneEnd > standaloneStart, 'Standalone Tools section exists');
  const standalone = skill.slice(standaloneStart, standaloneEnd);
  assert.match(standalone, /`?fault-injection/, 'standalone fault-injection bullet stays in Standalone Tools');
  assert.match(standalone, /opt-in[^\n]{0,120}Step 4|Step 4[^\n]{0,120}opt-in/i,
    'standalone bullet must state the CLI is also the opt-in Step 4 substep');
  assert.ok(standalone.includes('faultInjectionEnabled'),
    'standalone bullet must name verification.faultInjectionEnabled for the opt-in wiring');

  assert.doesNotMatch(skill, /not a default `sdw-run` gate in this delivery/i,
    'SKILL.md must drop the stale "not a default gate in this delivery" claim');
  assert.doesNotMatch(skill, /Standalone-first: not a default/i,
    'SKILL.md must drop the stale standalone-only claim');
});

test('00377 AC10: orchestrator_protocol documents precedence, ordering, report/artifact, failure mapping, and node_modules isolation', () => {
  const protocol = fs.readFileSync(ORCHESTRATOR_PATH, 'utf8');
  const gateSection = sliceBetween(protocol, '### Build & Test Verification Gates', '### LLM-Judge Conformance Scoring');
  const faultSection = sliceBetween(protocol, '#### Fault Injection Gate', '### LLM-Judge Conformance Scoring');

  assert.match(gateSection, /fault[- ]injection/i, 'Build & Test Verification Gates must mention the fault-injection substep');
  assert.ok(gateSection.includes('verification.faultInjectionEnabled'),
    'Build & Test Verification Gates must name verification.faultInjectionEnabled');
  assert.ok(gateSection.includes('verification.faultInjectionCatalog'),
    'Build & Test Verification Gates must name verification.faultInjectionCatalog');

  for (const needle of [
    'verification.faultInjectionEnabled',
    'verification.faultInjectionCatalog',
    '.sdw/faults.json',
    'gates.faultInjection',
    'artifactPath',
    'treeHash',
    'blockedGate',
    'faultInjection',
    'disabled',
    'enableTestingFeatures is false',
    'test-gate-not-passed',
    'node_modules'
  ]) {
    assert.ok(faultSection.includes(needle), `Fault Injection Gate subsection must document "${needle}"`);
  }
  assert.match(faultSection, /after[^\n]{0,100}test gate|after the existing test/i,
    'gate ordering must run after the test gate');
  assert.match(faultSection, /before[^\n]{0,80}Step 4|before[^\n]{0,80}returns/i,
    'gate ordering must finish within Step 4 before it completes');
  assert.ok(faultSection.includes('step-4-fault-injection.json'),
    'Fault Injection Gate subsection must name the Step 4 artifact file');
  assert.match(faultSection, /failedDeliveryGates|deliver[^\n]{0,60}prevent|prevent[^\n]{0,60}deliver/i,
    'failure must map through delivery blocking');
  assert.match(faultSection, /ship/i, 'failure must note shipping prevention');
  assert.match(faultSection, /preserv[^\n]{0,80}exit|exit[^\n]{0,80}preserv|standalone exit/i,
    'standalone exit code provenance must be documented');
  assert.match(faultSection, /symlink|junction/i, 'node_modules isolation must name symlink/junction exposure');
  assert.match(faultSection, /read-?only/i, 'node_modules isolation must state read-only exposure');
  assert.match(faultSection, /module-resolution/i, 'node_modules isolation must retain the module-resolution rule');
  assert.match(faultSection, /undetected/i, 'module-resolution failures must remain undetected');
  assert.match(faultSection, /node skills\/sdw-run\/scripts\/fault_injection\.cjs/,
    'standalone CLI anchor remains documented');

  assert.doesNotMatch(protocol, /Fault injection is \*\*not\*\* a default `sdw-run` gate/i,
    'orchestrator protocol must drop the stale no Step 4 wiring claim');
  assert.doesNotMatch(protocol, /no Step 4\/5 wiring/i, 'orchestrator protocol must drop the stale no-wiring note');
  assert.doesNotMatch(protocol, /therefore fails to load in the copy/i,
    'orchestrator protocol must drop the stale node_modules-excluded failure expectation');
});

test('00377 AC10: config schema/defaults, root config copies, config_spec, ship_protocol, and directory-structure stay synced', () => {
  const config = readJson(CONFIG_PATH);
  assert.equal(config.verification.faultInjectionEnabled, false);
  assert.equal(config.verification.faultInjectionCatalog, '.sdw/faults.json');
  assert.equal(
    fs.readFileSync(SCHEMA_PATH, 'utf8'),
    fs.readFileSync(REF_SCHEMA_PATH, 'utf8'),
    '.sdw/config.schema.json and skills/sdw-config/references/config.schema.json must stay byte-identical'
  );
  for (const file of [CONFIG_SPEC_PATH]) {
    const text = fs.readFileSync(file, 'utf8');
    assert.ok(text.includes('faultInjectionEnabled'), `${path.relative(REPO_ROOT, file)} must document faultInjectionEnabled`);
    assert.ok(text.includes('faultInjectionCatalog'), `${path.relative(REPO_ROOT, file)} must document faultInjectionCatalog`);
    assert.ok(text.includes('.sdw/faults.json'), `${path.relative(REPO_ROOT, file)} must document the .sdw/faults.json default`);
  }
  const shipProtocol = fs.readFileSync(SHIP_PROTOCOL_PATH, 'utf8');
  assert.ok(shipProtocol.includes('faultInjection'), 'ship_protocol must surface faultInjection evidence');
  assert.ok(shipProtocol.includes('blockedGate'), 'ship_protocol must surface blockedGate failure state');
  assert.match(shipProtocol, /Step 4[^\n]{0,120}failed|failed[^\n]{0,120}Step 4/i,
    'ship_protocol must note a failed fault-injection gate leaves Step 4 failed');
  assert.match(shipProtocol, /refuses shipping|refuse shipping/i,
    'ship_protocol must state shipping refuses through the Step 4 check');

  // Validate the repository config without depending on host SCM credentials:
  // copy the config into a temp project with scmProvider "none" so the check
  // stays deterministic in CI where the SCM CLI is unauthenticated.
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00377-config-'));
  try {
    const tmpSdw = path.join(tmpRoot, '.sdw');
    fs.mkdirSync(path.join(tmpSdw, 'specs'), { recursive: true });
    fs.copyFileSync(
      path.join(REPO_ROOT, '.sdw', 'config.schema.json'),
      path.join(tmpSdw, 'config.schema.json')
    );
    fs.copyFileSync(
      path.join(REPO_ROOT, '.sdw', 'directory-structure.md'),
      path.join(tmpSdw, 'directory-structure.md')
    );
    const configForCheck = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    configForCheck.scmProvider = 'none';
    fs.writeFileSync(path.join(tmpSdw, 'config.json'), JSON.stringify(configForCheck, null, 2), 'utf8');

    const check = spawnNode([
      CONFIG_CLI_PATH,
      'check',
      '--root',
      tmpRoot,
      '--skills-root',
      path.join(REPO_ROOT, 'skills'),
      '--json'
    ]);
    assert.equal(check.status, 0, `sdw-config check must pass with the synced config/schema:\n${check.output}`);
    assert.match(check.output, /"valid":\s*true/, `sdw-config check must report valid: true:\n${check.output}`);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  // Chosen design adds only a file inside the existing artifacts directory and
  // reuses .sdw/faults.json, so directory-structure needs no new layout.
  const structure = fs.readFileSync(DIRECTORY_STRUCTURE_PATH, 'utf8');
  assert.ok(structure.includes('.sdw/faults.json'), 'directory-structure keeps documenting .sdw/faults.json');
  assert.match(structure, /\{slug\}\/\{runId\}\//, 'directory-structure documents the existing per-run artifact tree');
});

test('00377 AC10: README, FEATURES, docs/index.html prose and skills-data island carry the opt-in Step 4 claims', () => {
  const readme = fs.readFileSync(README_PATH, 'utf8');
  assert.ok(readme.includes('faultInjectionEnabled'), 'README.md must name verification.faultInjectionEnabled');
  assert.ok(readme.includes('faultInjectionCatalog'), 'README.md must name verification.faultInjectionCatalog');
  assert.ok(readme.includes('.sdw/faults.json'), 'README.md must name the .sdw/faults.json catalog default');
  assert.match(readme, /opt-in[^\n]{0,120}fault[- ]injection|fault[- ]injection[^\n]{0,120}opt-in/i,
    'README.md must describe the opt-in fault-injection gate');
  assert.match(readme, /Step 4/i, 'README.md must place fault injection in Step 4');

  const features = fs.readFileSync(FEATURES_PATH, 'utf8');
  assert.ok(features.includes('faultInjectionEnabled'), 'FEATURES.md must name verification.faultInjectionEnabled');
  assert.ok(features.includes('faultInjectionCatalog'), 'FEATURES.md must name verification.faultInjectionCatalog');
  assert.ok(features.includes('.sdw/faults.json'), 'FEATURES.md must name the .sdw/faults.json catalog default');
  assert.match(features, /opt-in[^\n]{0,120}Step 4|Step 4[^\n]{0,120}opt-in/i,
    'FEATURES.md must describe the opt-in Step 4 gate');
  assert.match(features, /node_modules/i, 'FEATURES.md must document node_modules isolation');
  assert.doesNotMatch(features, /not as a default `sdw-run` gate/i,
    'FEATURES.md must drop the stale not-a-default-gate claim');

  const html = fs.readFileSync(SITE_INDEX_PATH, 'utf8');
  const island = readSkillsDataIsland(html);
  const islandText = island['sdw-run'] || '';
  assert.ok(islandText.includes('faultInjectionEnabled'), 'skills-data island must carry the updated sdw-run fault-injection docs');
  assert.ok(islandText.includes('faultInjectionCatalog'), 'skills-data island must carry the catalog key');
  assert.ok(islandText.includes('.sdw/faults.json'), 'skills-data island must carry the catalog default');
  assert.ok(islandText.includes('step-4-fault-injection.json'), 'skills-data island must carry the Step 4 artifact name');
  assert.doesNotMatch(islandText, /not a default `sdw-run` gate in this delivery/i,
    'skills-data island must not carry the stale standalone-only claim');

  const prose = html.replace(/<script[^>]*\bid=["']skills-data["'][^>]*>[\s\S]*?<\/script>/i, '');
  assert.ok(prose.includes('faultInjectionEnabled'), 'docs/index.html prose must name verification.faultInjectionEnabled');
  assert.match(prose, /opt-in[^\n]{0,160}fault[- ]injection|fault[- ]injection[^\n]{0,160}opt-in/i,
    'docs/index.html prose must describe the opt-in fault-injection gate');
  assert.match(prose, /Step 4/i, 'docs/index.html prose must place the gate in Step 4');
});
