'use strict';

// Spec 00377 AC1-AC4: opt-in fault-injection Step 4 gate configuration,
// precedence, catalog isolation, and timeout behavior. Test-authoring only.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(REPO_ROOT, '.sdw', 'config.json');
const SCHEMA_PATH = path.join(REPO_ROOT, '.sdw', 'config.schema.json');
const REF_SCHEMA_PATH = path.join(
  REPO_ROOT,
  'skills',
  'sdw-config',
  'references',
  'config.schema.json'
);

const LIB_SOURCE = `'use strict';
function isAllowed(score, min) { return score >= min; }
module.exports = { isAllowed };
`;

const LIB_TEST_SOURCE = `'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { isAllowed } = require('./lib.js');
test('gate allows equal score', () => { assert.equal(isAllowed(8, 8), true); });
test('gate rejects below-min score', () => { assert.equal(isAllowed(7, 8), false); });
`;

const DETECTED_FAULT = {
  id: 'invert-gate',
  file: 'lib.js',
  anchor: 'score >= min',
  replacement: 'score < min',
  testCommand: 'node --test lib.test.cjs',
  requirement: 'REQ-score-gate: equal scores pass'
};

function git(cwd, args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function createProject(t, options = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-377-step4-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, '.sdw', 'state'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'lib.js'), LIB_SOURCE, 'utf8');
  fs.writeFileSync(path.join(dir, 'lib.test.cjs'), LIB_TEST_SOURCE, 'utf8');
  fs.writeFileSync(path.join(dir, 'README.md'), '# fixture\n', 'utf8');
  if (options.catalog !== undefined) {
    const raw = typeof options.catalog === 'string'
      ? options.catalog
      : `${JSON.stringify({ faults: options.catalog }, null, 2)}\n`;
    fs.writeFileSync(path.join(dir, '.sdw', 'faults.json'), raw, 'utf8');
  }
  git(dir, ['init', '-q']);
  git(dir, ['config', 'user.email', 'test@example.com']);
  git(dir, ['config', 'user.name', 'SDW Test']);
  git(dir, ['add', '-A']);
  git(dir, ['commit', '-qm', 'fixture']);
  return dir;
}

function createState(project, slug) {
  return stateManager.createRunState({
    root: project,
    specPath: '.sdw/specs/00377-fixture.md',
    slug
  });
}

function baseConfig(verification = {}, overrides = {}) {
  return {
    enableTestingFeatures: true,
    ...overrides,
    runAllTests: true,
    verification: {
      testCommand: 'node -e "process.exit(0)"',
      testScope: 'full',
      timeoutMs: 120000,
      ...verification
    },
    implementation: {
      testPatterns: ['tests/**', '**/*.test.*', '**/*.spec.*']
    }
  };
}

function captureConsole(fn) {
  const logs = [];
  const origLog = console.log;
  const origError = console.error;
  const origWarn = console.warn;
  console.log = (...args) => logs.push(args.join(' '));
  console.error = (...args) => logs.push(args.join(' '));
  console.warn = (...args) => logs.push(args.join(' '));
  try {
    return { result: fn(), logs };
  } finally {
    console.log = origLog;
    console.error = origError;
    console.warn = origWarn;
  }
}

function runGate(t, project, config, options = {}) {
  let artifactsDir = options.artifactsDir;
  if (!artifactsDir) {
    artifactsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-377-artifacts-'));
    t.after(() => fs.rmSync(artifactsDir, { recursive: true, force: true }));
  }
  const { result, logs } = captureConsole(() => sdwRun.runVerificationGates(project, config, {
    ...options,
    artifactsDir
  }));
  return { result, logs, artifactsDir };
}

function listFaultArtifacts(dirs) {
  const found = [];
  const walk = (dir) => {
    if (!dir || !fs.existsSync(dir)) return;
    for (const name of fs.readdirSync(dir)) {
      const abs = path.join(dir, name);
      const stat = fs.lstatSync(abs);
      if (stat.isSymbolicLink()) continue;
      if (stat.isDirectory()) {
        if (name === '.git') continue;
        walk(abs);
      } else if (name.endsWith('-step-4-fault-injection.json')) {
        found.push(abs);
      }
    }
  };
  for (const dir of dirs) walk(dir);
  return found;
}

function markerFaults(markerFile) {
  return [{
    id: 'marker-fault',
    file: 'lib.js',
    anchor: 'score >= min',
    replacement: 'score < min',
    testCommand: `node -e "require('fs').writeFileSync(process.argv[1], 'fault-ran')" ${JSON.stringify(markerFile)}`,
    requirement: 'REQ-marker: running the fault CLI writes a marker'
  }];
}

test('00377 AC1: config, published schemas, and embedded defaults expose the opt-in keys with exact defaults', () => {
  const config = readJson(CONFIG_PATH);
  assert.equal(
    config.verification.faultInjectionEnabled,
    false,
    '.sdw/config.json must set verification.faultInjectionEnabled to exactly false'
  );
  assert.equal(
    config.verification.faultInjectionCatalog,
    '.sdw/faults.json',
    '.sdw/config.json must set verification.faultInjectionCatalog to exactly ".sdw/faults.json"'
  );

  for (const [label, file] of [
    ['.sdw/config.schema.json', SCHEMA_PATH],
    ['skills/sdw-config/references/config.schema.json', REF_SCHEMA_PATH]
  ]) {
    const schema = readJson(file);
    const verification = schema.properties.verification;
    const enabled = verification.properties.faultInjectionEnabled;
    const catalog = verification.properties.faultInjectionCatalog;
    assert.ok(enabled, `${label} must declare verification.faultInjectionEnabled`);
    assert.equal(enabled.type, 'boolean', `${label} faultInjectionEnabled type`);
    assert.equal(enabled.default, false, `${label} faultInjectionEnabled default`);
    assert.ok(catalog, `${label} must declare verification.faultInjectionCatalog`);
    assert.equal(catalog.type, 'string', `${label} faultInjectionCatalog type`);
    assert.equal(catalog.default, '.sdw/faults.json', `${label} faultInjectionCatalog default`);
    assert.equal(verification.additionalProperties, false, `${label} verification stays closed`);
  }
  assert.equal(
    fs.readFileSync(SCHEMA_PATH, 'utf8'),
    fs.readFileSync(REF_SCHEMA_PATH, 'utf8'),
    'both published schema copies must remain byte-identical'
  );

  assert.equal(
    sdwConfig.DEFAULT_CONFIG.verification.faultInjectionEnabled,
    false,
    'DEFAULT_CONFIG.verification.faultInjectionEnabled must default to exactly false'
  );
  assert.equal(
    sdwConfig.DEFAULT_CONFIG.verification.faultInjectionCatalog,
    '.sdw/faults.json',
    'DEFAULT_CONFIG.verification.faultInjectionCatalog must default to exactly ".sdw/faults.json"'
  );
  const embedded = sdwConfig.DEFAULT_SCHEMA.properties.verification.properties;
  assert.equal(embedded.faultInjectionEnabled.type, 'boolean');
  assert.equal(embedded.faultInjectionEnabled.default, false);
  assert.equal(embedded.faultInjectionCatalog.type, 'string');
  assert.equal(embedded.faultInjectionCatalog.default, '.sdw/faults.json');
});

test('00377 AC1: validateConfigSchema rejects non-boolean faultInjectionEnabled and non-string or empty faultInjectionCatalog naming the dotted keys', () => {
  const valid = sdwConfig.validateConfigSchema({
    specsDir: '.sdw/specs',
    verification: {
      faultInjectionEnabled: true,
      faultInjectionCatalog: 'catalogs/faults.json'
    }
  });
  assert.equal(valid.valid, true, `valid fault-injection config must pass: ${valid.errors.join('; ')}`);

  for (const value of ['true', 1, null]) {
    const result = sdwConfig.validateConfigSchema({
      specsDir: '.sdw/specs',
      verification: { faultInjectionEnabled: value }
    });
    assert.equal(result.valid, false, `faultInjectionEnabled=${JSON.stringify(value)} must be rejected`);
    assert.ok(
      result.errors.some((entry) => entry.includes('verification.faultInjectionEnabled')),
      `error must name verification.faultInjectionEnabled; got: ${result.errors.join('; ')}`
    );
  }

  for (const value of [42, '', '   ', null]) {
    const result = sdwConfig.validateConfigSchema({
      specsDir: '.sdw/specs',
      verification: { faultInjectionCatalog: value }
    });
    assert.equal(result.valid, false, `faultInjectionCatalog=${JSON.stringify(value)} must be rejected`);
    assert.ok(
      result.errors.some((entry) => entry.includes('verification.faultInjectionCatalog')),
      `error must name verification.faultInjectionCatalog; got: ${result.errors.join('; ')}`
    );
  }
});

test('00377 AC1: catalog defaults to project-relative .sdw/faults.json and an explicit relative catalog resolves against the project root', (t) => {
  const defaultProject = createProject(t, { catalog: [DETECTED_FAULT] });
  const defaultRun = runGate(t, defaultProject, baseConfig({ faultInjectionEnabled: true }));
  assert.ok(defaultRun.result.gates.faultInjection, 'Step 4 must record gates.faultInjection');
  assert.equal(defaultRun.result.gates.faultInjection.status, 'passed');
  assert.equal(
    defaultRun.result.gates.faultInjection.catalog,
    '.sdw/faults.json',
    'omitting verification.faultInjectionCatalog must resolve to exactly .sdw/faults.json'
  );

  const relativeProject = createProject(t, { catalog: '{ not valid json\n' });
  fs.mkdirSync(path.join(relativeProject, 'catalogs'), { recursive: true });
  fs.writeFileSync(
    path.join(relativeProject, 'catalogs', 'faults.json'),
    `${JSON.stringify({ faults: [DETECTED_FAULT] }, null, 2)}\n`,
    'utf8'
  );
  const relativeRun = runGate(
    t,
    relativeProject,
    baseConfig({ faultInjectionEnabled: true, faultInjectionCatalog: 'catalogs/faults.json' })
  );
  assert.ok(relativeRun.result.gates.faultInjection, 'Step 4 must record gates.faultInjection');
  assert.equal(relativeRun.result.gates.faultInjection.status, 'passed');
  assert.equal(
    relativeRun.result.gates.faultInjection.catalog,
    'catalogs/faults.json',
    'explicit relative catalog must resolve against the project root and display project-relative'
  );
});

test('00377 AC1: verification.timeoutMs is the fallback fault timeout and a per-fault timeoutMs overrides it', (t) => {
  const slowFailingCommand = (delayMs) =>
    `exec node -e "setTimeout(() => { console.log('not ok 1 - inverted gate'); process.exit(1); }, ${delayMs})"`;

  const fallbackProject = createProject(t, {
    catalog: [{ ...DETECTED_FAULT, testCommand: slowFailingCommand(1500) }]
  });
  const fallbackStart = Date.now();
  const fallbackRun = runGate(
    t,
    fallbackProject,
    baseConfig({ faultInjectionEnabled: true, timeoutMs: 400 })
  );
  const fallbackElapsed = Date.now() - fallbackStart;
  assert.ok(fallbackRun.result.gates.faultInjection, 'Step 4 must record gates.faultInjection');
  assert.equal(
    fallbackRun.result.gates.faultInjection.status,
    'failed',
    'the 1500ms fault command must be cut off by the 400ms verification.timeoutMs fallback'
  );
  assert.equal(fallbackRun.result.gates.faultInjection.exitCode, 1);
  assert.equal(fallbackRun.result.gates.faultInjection.faults[0].detected, false);
  assert.match(
    fallbackRun.result.gates.faultInjection.faults[0].error || '',
    /did not complete|ETIMEDOUT|timeout/i
  );
  assert.ok(
    fallbackElapsed < 1300,
    `fallback timeout must stop the fault near 400ms, not wait the 1500ms command; elapsed ${fallbackElapsed}ms`
  );

  const overrideProject = createProject(t, {
    catalog: [{ ...DETECTED_FAULT, testCommand: slowFailingCommand(900), timeoutMs: 5000 }]
  });
  const overrideStart = Date.now();
  const overrideRun = runGate(
    t,
    overrideProject,
    baseConfig({ faultInjectionEnabled: true, timeoutMs: 400 })
  );
  const overrideElapsed = Date.now() - overrideStart;
  assert.ok(overrideRun.result.gates.faultInjection, 'Step 4 must record gates.faultInjection');
  assert.equal(
    overrideRun.result.gates.faultInjection.status,
    'passed',
    'per-fault timeoutMs 5000 must override the 400ms verification.timeoutMs fallback'
  );
  assert.equal(overrideRun.result.gates.faultInjection.exitCode, 0);
  assert.equal(overrideRun.result.gates.faultInjection.faults[0].detected, true);
  assert.ok(
    overrideElapsed >= 850,
    `per-fault timeout must let the 900ms command finish; elapsed ${overrideElapsed}ms`
  );
});

test('00377 AC2: default-off records skipped disabled repeatedly without reading the catalog, invoking fault work, or writing an artifact', (t) => {
  const markerDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-377-marker-'));
  t.after(() => fs.rmSync(markerDir, { recursive: true, force: true }));
  const marker = path.join(markerDir, 'ran.txt');
  const project = createProject(t, { catalog: '{ this is not valid json\n' });
  const artifactsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-377-artifacts-'));
  t.after(() => fs.rmSync(artifactsDir, { recursive: true, force: true }));
  const slug = '00377-default-off';
  const state = createState(project, slug);

  // Attempt 1: faultInjectionEnabled absent; malformed default catalog must not be read.
  const absent = runGate(t, project, baseConfig(), {
    slug,
    runId: state.runId,
    artifactsDir
  });
  assert.ok(absent.result.gates.faultInjection, 'Step 4 must record gates.faultInjection');
  assert.deepEqual(absent.result.gates.faultInjection, { status: 'skipped', reason: 'disabled' });
  assert.equal(absent.result.passed, true, 'default-off must leave Step 4 passing');
  assert.deepEqual(
    listFaultArtifacts([project, artifactsDir]),
    [],
    'default-off must create no fault-injection artifact'
  );

  // Attempt 2: explicit false; valid marker catalog must not invoke the CLI.
  fs.writeFileSync(
    path.join(project, '.sdw', 'faults.json'),
    `${JSON.stringify({ faults: markerFaults(marker) }, null, 2)}\n`,
    'utf8'
  );
  const explicitFalse = runGate(
    t,
    project,
    baseConfig({ faultInjectionEnabled: false }),
    { slug, runId: state.runId, artifactsDir }
  );
  assert.ok(explicitFalse.result.gates.faultInjection, 'Step 4 must record gates.faultInjection');
  assert.deepEqual(explicitFalse.result.gates.faultInjection, { status: 'skipped', reason: 'disabled' });
  assert.equal(explicitFalse.result.passed, true, 'explicit false must leave Step 4 passing');
  assert.equal(
    fs.existsSync(marker),
    false,
    'disabled fault injection must not invoke the fault-injection CLI'
  );
  assert.deepEqual(
    listFaultArtifacts([project, artifactsDir]),
    [],
    'explicit false must create no fault-injection artifact'
  );
});

test('00377 AC3: enableTestingFeatures false records the testing-features skip reason and reads no catalog even when fault injection is enabled', (t) => {
  const markerDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-377-marker-'));
  t.after(() => fs.rmSync(markerDir, { recursive: true, force: true }));
  const marker = path.join(markerDir, 'ran.txt');
  const project = createProject(t, { catalog: '{ this is not valid json\n' });
  const artifactsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-377-artifacts-'));
  t.after(() => fs.rmSync(artifactsDir, { recursive: true, force: true }));
  const slug = '00377-testing-off';
  const state = createState(project, slug);

  // fault toggle on, testing off: testing-features reason wins and malformed catalog is untouched.
  const enabledFault = runGate(
    t,
    project,
    baseConfig(
      { faultInjectionEnabled: true, faultInjectionCatalog: '.sdw/faults.json' },
      { enableTestingFeatures: false }
    ),
    { slug, runId: state.runId, artifactsDir }
  );
  assert.equal(enabledFault.result.gates.test.status, 'skipped');
  assert.equal(enabledFault.result.gates.test.reason, 'enableTestingFeatures is false');
  assert.ok(enabledFault.result.gates.faultInjection, 'Step 4 must record gates.faultInjection');
  assert.deepEqual(enabledFault.result.gates.faultInjection, {
    status: 'skipped',
    reason: 'enableTestingFeatures is false'
  });
  assert.deepEqual(
    listFaultArtifacts([project, artifactsDir]),
    [],
    'enableTestingFeatures false must create no fault-injection artifact'
  );

  // Both toggles off with a valid marker catalog must not invoke the CLI.
  fs.writeFileSync(
    path.join(project, '.sdw', 'faults.json'),
    `${JSON.stringify({ faults: markerFaults(marker) }, null, 2)}\n`,
    'utf8'
  );
  const bothOff = runGate(
    t,
    project,
    baseConfig({ faultInjectionEnabled: false }, { enableTestingFeatures: false }),
    { slug, runId: state.runId, artifactsDir }
  );
  assert.ok(bothOff.result.gates.faultInjection, 'Step 4 must record gates.faultInjection');
  assert.deepEqual(bothOff.result.gates.faultInjection, {
    status: 'skipped',
    reason: 'enableTestingFeatures is false'
  });
  assert.equal(
    fs.existsSync(marker),
    false,
    'enableTestingFeatures false must never invoke the fault-injection CLI'
  );
  assert.deepEqual(
    listFaultArtifacts([project, artifactsDir]),
    [],
    'both toggles off must create no fault-injection artifact'
  );
});

test('00377 AC4: enabled with a failing test gate records failed test-gate-not-passed and does not run fault injection', (t) => {
  const markerDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-377-marker-'));
  t.after(() => fs.rmSync(markerDir, { recursive: true, force: true }));
  const marker = path.join(markerDir, 'ran.txt');
  const project = createProject(t, { catalog: markerFaults(marker) });
  const artifactsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-377-artifacts-'));
  t.after(() => fs.rmSync(artifactsDir, { recursive: true, force: true }));
  const slug = '00377-test-failed';
  const state = createState(project, slug);

  const run = runGate(
    t,
    project,
    baseConfig({
      faultInjectionEnabled: true,
      testCommand: 'node -e "process.exit(1)"'
    }),
    { slug, runId: state.runId, artifactsDir }
  );
  assert.equal(run.result.passed, false, 'a failed test gate must keep Step 4 failed');
  assert.equal(run.result.gates.test.status, 'failed');
  assert.ok(run.result.gates.faultInjection, 'Step 4 must record gates.faultInjection');
  assert.deepEqual(
    run.result.gates.faultInjection,
    { status: 'failed', reason: 'test-gate-not-passed' }
  );
  assert.equal(
    fs.existsSync(marker),
    false,
    'fault injection must not run after a failed test gate'
  );
  assert.deepEqual(
    listFaultArtifacts([project, artifactsDir]),
    [],
    'test-gate-not-passed must create no fault-injection artifact'
  );
});

test('00377 AC4: enabled with a missing test gate or failed build fails closed with test-gate-not-passed', (t) => {
  const cases = [
    {
      label: 'missing test gate (runAllTests false)',
      config: baseConfig({ faultInjectionEnabled: true }),
      options: { runAllTests: false }
    },
    {
      label: 'failed build',
      config: baseConfig({
        faultInjectionEnabled: true,
        buildCommand: 'node -e "process.exit(1)"'
      }, { requiredBuild: true }),
      options: {}
    }
  ];

  for (const scenario of cases) {
    const markerDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-377-marker-'));
    t.after(() => fs.rmSync(markerDir, { recursive: true, force: true }));
    const marker = path.join(markerDir, 'ran.txt');
    const project = createProject(t, { catalog: markerFaults(marker) });
    const artifactsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-377-artifacts-'));
    t.after(() => fs.rmSync(artifactsDir, { recursive: true, force: true }));
    const slug = '00377-not-passed';
    const state = createState(project, slug);

    const run = runGate(t, project, scenario.config, {
      slug,
      runId: state.runId,
      artifactsDir,
      ...scenario.options
    });
    assert.equal(run.result.passed, false, `${scenario.label}: Step 4 must fail closed`);
    assert.ok(run.result.gates.faultInjection, `${scenario.label}: Step 4 must record gates.faultInjection`);
    assert.deepEqual(
      run.result.gates.faultInjection,
      { status: 'failed', reason: 'test-gate-not-passed' },
      `${scenario.label}: exact fail-closed record`
    );
    assert.equal(
      fs.existsSync(marker),
      false,
      `${scenario.label}: fault injection must not run without a passed test gate`
    );
    assert.deepEqual(
      listFaultArtifacts([project, artifactsDir]),
      [],
      `${scenario.label}: no fault-injection artifact may be written`
    );
  }
});
