'use strict';

// Spec 00377 review round 1 regression coverage:
// - CR-001 malformed or fault-free exit-0 fault-injection reports fail closed.
// - CR-002 all three Step 4 gate callers forward state.artifactsDir.
// - CR-003 faultInjectionCatalog validation and resolution stay project-relative.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');

require('./fixtures/judge_env.cjs').installJudgeEnv();

const REPO_ROOT = path.resolve(__dirname, '..');
const RUN_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs');
const ARTIFACT_SUFFIX = '-step-4-fault-injection.json';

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

const IMPL_SCRIPT = `'use strict';
const fs = require('fs');
const libPath = 'lib.js';
const source = fs.readFileSync(libPath, 'utf8');
if (!source.includes('// task work')) fs.appendFileSync(libPath, '// task work\\n');
const ids = String(process.env.SDW_AC_IDS || '').split(',').filter(Boolean);
const acEvidence = {};
for (const id of ids) acEvidence[id] = 'lib.js';
fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({
  taskId: process.env.SDW_TASK_ID,
  status: 'success',
  acIds: ids,
  filesChanged: ['lib.js'],
  acEvidence,
  tests: [],
  summary: 'command task work'
}), 'utf8');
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

function workflowSpec(slug) {
  return [
    '---',
    'id: "377"',
    `slug: ${slug}`,
    'title: "Fault injection workflow fixture"',
    'source: local',
    'status: ready-to-implement',
    'specDate: 2026-12-24',
    'type: feature',
    '---',
    '',
    '# Fault injection workflow fixture',
    '',
    'Goal: exercise the Step 4 fault-injection gate across workflow paths.',
    'Why: tests need a fixture with an opted-in fault gate.',
    'User-visible change: Step 4 runs the fault-injection gate.',
    'Scope: the workflow fixture only.',
    'Out of scope: behavior beyond Step 4.',
    'Human-owned decisions: keep the canonical format.',
    '',
    '## Implementation Plan',
    '',
    '### Acceptance Criteria',
    '',
    '- AC1: The system shall gate equal scores.',
    '',
    '## Target Files',
    '',
    '- `lib.js`',
    ''
  ].join('\n');
}

function makeConfig(overrides = {}) {
  const base = {
    specsDir: '{projectRoot}/.sdw/specs',
    enableTestingFeatures: true,
    runAllTests: true,
    useWorktrees: false,
    pushDelivery: false,
    implementation: {
      mode: 'command',
      segregateTests: false,
      command: 'node impl-task.cjs',
      testPatterns: ['tests/**', '**/*.test.*', '**/*.spec.*']
    },
    verification: {
      testCommand: 'node --test lib.test.cjs',
      testScope: 'full',
      timeoutMs: 120000,
      faultInjectionEnabled: true,
      faultInjectionCatalog: '.sdw/faults.json'
    }
  };
  return {
    ...base,
    ...overrides,
    implementation: { ...base.implementation, ...(overrides.implementation || {}) },
    verification: { ...base.verification, ...(overrides.verification || {}) }
  };
}

function createProject(t, options = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-377-round1-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const slug = options.slug || '00377-round1-fixture';
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  fs.mkdirSync(path.join(root, '.sdw', 'state'), { recursive: true });
  fs.writeFileSync(path.join(root, '.gitignore'), '.sdw/state/\n.sdw/sandbox/\n', 'utf8');
  fs.writeFileSync(path.join(root, 'lib.js'), LIB_SOURCE, 'utf8');
  fs.writeFileSync(path.join(root, 'lib.test.cjs'), LIB_TEST_SOURCE, 'utf8');
  fs.writeFileSync(path.join(root, 'impl-task.cjs'), IMPL_SCRIPT, 'utf8');
  fs.writeFileSync(path.join(root, '.sdw', 'specs', `${slug}.md`), workflowSpec(slug), 'utf8');
  fs.writeFileSync(
    path.join(root, '.sdw', 'faults.json'),
    `${JSON.stringify({ faults: [DETECTED_FAULT] }, null, 2)}\n`,
    'utf8'
  );
  fs.writeFileSync(
    path.join(root, '.sdw', 'config.json'),
    `${JSON.stringify(makeConfig(options.config || {}), null, 2)}\n`,
    'utf8'
  );
  git(root, ['init', '-q']);
  git(root, ['config', 'user.email', 'test@example.com']);
  git(root, ['config', 'user.name', 'SDW Test']);
  git(root, ['add', '-A']);
  git(root, ['commit', '-qm', 'baseline']);
  return { root, slug, specRel: `.sdw/specs/${slug}.md`, config: makeConfig(options.config || {}) };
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

function runFaultGateWithCliResponse(t, stdout, status = 0) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-377-cr001-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.writeFileSync(path.join(root, 'lib.js'), 'module.exports = 1;\n', 'utf8');
  const resultFile = path.join(root, 'result.json');
  const scriptPath = path.join(root, 'mock-fault.js');
  fs.writeFileSync(scriptPath, `
    'use strict';
    const cp = require('child_process');
    const fs = require('fs');
    const originalSpawnSync = cp.spawnSync;
    cp.spawnSync = function(command, args, options) {
      const list = Array.isArray(args) ? args : [];
      if (list.some((arg) => String(arg).includes('fault_injection.cjs'))) {
        return {
          status: Number(process.env.SDW_FAKE_STATUS),
          stdout: process.env.SDW_FAKE_STDOUT,
          stderr: '',
          error: null,
          pid: 1,
          output: []
        };
      }
      return originalSpawnSync.apply(this, arguments);
    };
    const sdwRun = require(process.env.SDW_RUN_SCRIPT);
    const gates = { test: { status: 'passed' } };
    const context = {
      gates,
      specSlug: null,
      runId: null,
      verificationConfig: { faultInjectionEnabled: true },
      gateTimeoutMs: 1000,
      enableTestingFeatures: true
    };
    const passed = sdwRun.runFaultInjectionGate(
      process.env.SDW_FAKE_ROOT,
      { enableTestingFeatures: true, verification: { faultInjectionEnabled: true } },
      {},
      context
    );
    fs.writeFileSync(process.env.SDW_RESULT_FILE, JSON.stringify({ passed, gate: gates.faultInjection }), 'utf8');
  `, 'utf8');
  const env = {
    ...process.env,
    SDW_RUN_SCRIPT: RUN_SCRIPT,
    SDW_FAKE_ROOT: root,
    SDW_FAKE_STDOUT: stdout,
    SDW_FAKE_STATUS: String(status),
    SDW_RESULT_FILE: resultFile
  };
  delete env.NODE_TEST_CONTEXT;
  const proc = spawnSync(process.execPath, [scriptPath], { encoding: 'utf8', env });
  assert.equal(proc.status, 0, `mock child failed: ${proc.stderr}\n${proc.stdout}`);
  return JSON.parse(fs.readFileSync(resultFile, 'utf8'));
}

test('CR-001: malformed or fault-free exit-0 fault-injection reports fail closed', (t) => {
  const cases = [
    ['null JSON', 'null', /malformed report/i],
    ['array JSON', '[]', /malformed report/i],
    ['scalar JSON', '42', /malformed report/i],
    ['empty object', '{}', /missing faults\/summary/i],
    ['faults without summary', '{"faults":[{"detected":false}]}', /missing faults\/summary/i],
    ['empty evaluated report', '{"faults":[],"summary":{"detected":0,"undetected":0,"invalid":0,"total":0}}', /did not prove all faults detected/i],
    ['summary totals with no entries', '{"faults":[],"summary":{"detected":1,"undetected":0,"invalid":0,"total":1}}', /did not prove all faults detected/i],
    ['undetected entry on exit 0', '{"faults":[{"id":"f","detected":false,"status":"undetected"}],"summary":{"detected":0,"undetected":0,"invalid":0,"total":1}}', /did not prove all faults detected/i]
  ];
  for (const [label, stdout, pattern] of cases) {
    const outcome = runFaultGateWithCliResponse(t, stdout, 0);
    assert.equal(outcome.passed, false, `${label}: exit 0 malformed report must fail the gate`);
    assert.equal(outcome.gate.status, 'failed', `${label}: gate status must be failed`);
    assert.equal(outcome.gate.exitCode, 0, `${label}: CLI exit code stays recorded`);
    assert.match(outcome.gate.error || '', pattern, `${label}: error names the malformed or unproven report`);
  }

  const valid = runFaultGateWithCliResponse(t, JSON.stringify({
    faults: [{ id: 'f', detected: true, status: 'detected' }],
    summary: { detected: 1, undetected: 0, invalid: 0, total: 1 }
  }), 0);
  assert.equal(valid.passed, true, 'a valid exit 0 all-detected report still passes');
  assert.equal(valid.gate.status, 'passed');
});

test('CR-002: cmdRun forwards a custom state.artifactsDir to the fault-injection artifact', (t) => {
  const fixture = createProject(t, { slug: '00377-cr002-run' });
  const customArtifactsDir = '.sdw/state/custom-artifacts/run-00377-custom-run';
  const runId = 'run-00377-custom-run';
  stateManager.createRunState({
    root: fixture.root,
    specPath: fixture.specRel,
    slug: fixture.slug,
    runId,
    artifactsDir: customArtifactsDir,
    overwrite: true
  });

  const output = captureConsole(() => sdwRun.cmdRun({
    root: fixture.root,
    specPath: fixture.specRel,
    runId,
    skipReview: true,
    skipPr: true,
    segregateTests: false
  }));
  assert.equal(output.result, 0, `direct run must complete:\n${output.logs.join('\n')}`);
  const finished = stateManager.loadRunState(fixture.root, runId);
  const gate = finished.steps[4].gates.faultInjection;
  const expected = `${customArtifactsDir}/${fixture.slug}${ARTIFACT_SUFFIX}`;
  assert.equal(gate.artifactPath, expected, 'fault artifactPath must use state.artifactsDir');
  assert.equal(fs.existsSync(path.join(fixture.root, expected)), true, 'fault artifact exists under the custom artifactsDir');
  assert.equal(
    fs.existsSync(path.join(fixture.root, '.sdw/state', fixture.slug, runId, `${fixture.slug}${ARTIFACT_SUFFIX}`)),
    false,
    'fault artifact must not fall back to the default artifacts directory'
  );
});

test('CR-002: cmdTaskFinish forwards a custom state.artifactsDir to the fault-injection artifact', (t) => {
  const fixture = createProject(t, {
    slug: '00377-cr002-finish',
    config: { implementation: { mode: 'subagent' } }
  });
  const customArtifactsDir = '.sdw/state/custom-artifacts/run-00377-custom-finish';
  const runId = 'run-00377-custom-finish';
  stateManager.createRunState({
    root: fixture.root,
    specPath: fixture.specRel,
    slug: fixture.slug,
    runId,
    artifactsDir: customArtifactsDir,
    overwrite: true
  });

  const dispatch = captureConsole(() => sdwRun.cmdRun({
    root: fixture.root,
    specPath: fixture.specRel,
    runId,
    skipReview: true,
    skipPr: true,
    segregateTests: false
  }));
  assert.equal(dispatch.result, 4, `subagent dispatch pauses at Step 4:\n${dispatch.logs.join('\n')}`);
  const dispatched = stateManager.loadRunState(fixture.root, runId);
  const taskId = dispatched.steps[4].dispatch.activeTaskId;
  assert.ok(taskId, 'subagent dispatch records an active task');
  fs.appendFileSync(path.join(fixture.root, 'lib.js'), '// task work\n');
  const evidencePath = path.join(fixture.root, 'task-evidence.json');
  fs.writeFileSync(evidencePath, JSON.stringify({
    taskId,
    status: 'success',
    acIds: ['AC1'],
    filesChanged: ['lib.js'],
    tests: [],
    summary: 'task finish work'
  }), 'utf8');

  const finish = captureConsole(() => sdwRun.cmdTaskFinish({
    root: fixture.root,
    runId,
    taskId,
    evidencePath
  }));
  assert.equal(finish.result, 0, `task finish must complete:\n${finish.logs.join('\n')}`);
  const finished = stateManager.loadRunState(fixture.root, runId);
  const gate = finished.steps[4].gates.faultInjection;
  const expected = `${customArtifactsDir}/${fixture.slug}${ARTIFACT_SUFFIX}`;
  assert.equal(gate.artifactPath, expected, 'task finish fault artifactPath must use state.artifactsDir');
  assert.equal(fs.existsSync(path.join(fixture.root, expected)), true, 'task finish artifact exists under the custom artifactsDir');
});

test('CR-002: cmdResume forwards a custom state.artifactsDir to the fault-injection artifact', (t) => {
  const fixture = createProject(t, { slug: '00377-cr002-resume' });
  const customArtifactsDir = '.sdw/state/custom-artifacts/run-00377-custom-resume';
  const runId = 'run-00377-custom-resume';
  const state = stateManager.createRunState({
    root: fixture.root,
    specPath: fixture.specRel,
    slug: fixture.slug,
    runId,
    artifactsDir: customArtifactsDir,
    overwrite: true
  });
  const completedAt = '2026-12-01T00:00:00.000Z';
  for (const step of [1, 2, 3]) {
    state.steps[step].status = 'completed';
    state.steps[step].completedAt = completedAt;
  }
  state.dagTasks = [{
    id: 'task-1',
    title: 'Legacy task',
    coveredAcs: ['AC1'],
    dependencies: [],
    status: 'pending'
  }];
  state.steps[4] = {
    ...state.steps[4],
    status: 'failed',
    tasks: {
      'task-1': {
        id: 'task-1',
        status: 'completed',
        acIds: ['AC1'],
        filesChanged: ['lib.js'],
        summary: 'legacy task evidence'
      }
    },
    gates: { test: { status: 'passed', exitCode: 0, durationMs: 1 } }
  };
  state.status = 'failed';
  stateManager.saveRunState(fixture.root, state);

  const resumed = captureConsole(() => sdwRun.cmdResume({
    root: fixture.root,
    runId,
    skipReview: true,
    skipPr: true
  }));
  assert.equal(resumed.result, 0, `resume must complete:\n${resumed.logs.join('\n')}`);
  const finished = stateManager.loadRunState(fixture.root, runId);
  const gate = finished.steps[4].gates.faultInjection;
  const expected = `${customArtifactsDir}/${fixture.slug}${ARTIFACT_SUFFIX}`;
  assert.equal(gate.artifactPath, expected, 'resume fault artifactPath must use state.artifactsDir');
  assert.equal(fs.existsSync(path.join(fixture.root, expected)), true, 'resume artifact exists under the custom artifactsDir');
});

test('CR-003: validateConfigSchema rejects absolute and escaping faultInjectionCatalog paths rooted and rootless', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-377-cr003-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const catalog of ['.sdw/faults.json', 'catalogs/faults.json', 'catalogs/../faults.json']) {
    for (const [label, projectRoot] of [['rootless', undefined], ['rooted', root]]) {
      const result = sdwConfig.validateConfigSchema(
        { specsDir: '.sdw/specs', verification: { faultInjectionCatalog: catalog } },
        projectRoot
      );
      assert.equal(result.valid, true, `${label} accepts ${catalog}: ${result.errors.join('; ')}`);
    }
  }
  const escaping = [
    '/tmp/outside-faults.json',
    path.join(root, 'faults.json'),
    '../outside-faults.json',
    'catalogs/../../outside-faults.json',
    '..\\outside-faults.json',
    'C:\\outside-faults.json',
    'C:/outside-faults.json'
  ];
  for (const catalog of escaping) {
    for (const [label, projectRoot] of [['rootless', undefined], ['rooted', root]]) {
      const result = sdwConfig.validateConfigSchema(
        { specsDir: '.sdw/specs', verification: { faultInjectionCatalog: catalog } },
        projectRoot
      );
      assert.equal(result.valid, false, `${label} rejects ${catalog}`);
      assert.ok(
        result.errors.some((entry) => entry.includes('verification.faultInjectionCatalog')),
        `${label} rejects ${catalog} naming the key; got: ${result.errors.join('; ')}`
      );
      assert.ok(
        result.errors.some((entry) => entry.includes('project-relative path inside the project root')),
        `${label} rejects ${catalog} with the containment message; got: ${result.errors.join('; ')}`
      );
    }
  }
});

test('CR-003: fault injection fails closed without running the CLI for absolute or escaping catalogs', (t) => {
  const fixture = createProject(t, { slug: '00377-cr003-runtime' });
  const outsideDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-377-cr003-outside-'));
  t.after(() => fs.rmSync(outsideDir, { recursive: true, force: true }));
  const marker = path.join(outsideDir, 'fault-cli-ran.txt');
  const outsideCatalog = path.join(outsideDir, 'faults.json');
  fs.writeFileSync(outsideCatalog, `${JSON.stringify({
    faults: [{
      id: 'outside-fault',
      file: 'lib.js',
      anchor: 'score >= min',
      replacement: 'score < min',
      testCommand: `node -e "require('fs').writeFileSync(${JSON.stringify(marker)}, 'ran')"`,
      requirement: 'REQ-outside: must never run'
    }]
  }, null, 2)}\n`, 'utf8');

  const state = stateManager.createRunState({
    root: fixture.root,
    specPath: fixture.specRel,
    slug: fixture.slug,
    artifactsDir: '.sdw/state/custom-artifacts/run-00377-cr003',
    overwrite: true
  });
  assert.throws(
    () => sdwRun.resolveFaultInjectionCatalog(fixture.root, { faultInjectionCatalog: '../outside-faults.json' }),
    /outside the project root/
  );
  assert.throws(
    () => sdwRun.resolveFaultInjectionCatalog(fixture.root, { faultInjectionCatalog: outsideCatalog }),
    /project-relative path/
  );

  for (const catalog of ['../outside-faults.json', outsideCatalog]) {
    const config = makeConfig({
      verification: { faultInjectionEnabled: true, faultInjectionCatalog: catalog }
    });
    const output = captureConsole(() => sdwRun.runVerificationGates(fixture.root, config, {
      runId: state.runId,
      slug: fixture.slug,
      artifactsDir: state.artifactsDir
    }));
    assert.equal(output.result.passed, false, `${catalog}: containment rejection must fail Step 4`);
    const gate = output.result.gates.faultInjection;
    assert.equal(gate.status, 'failed', `${catalog}: gate status is failed`);
    assert.equal(gate.exitCode, null, `${catalog}: no CLI process ran`);
    assert.match(gate.error || '', /faultInjectionCatalog/, `${catalog}: error names the rejected config key`);
    assert.equal(fs.existsSync(marker), false, `${catalog}: outside catalog testCommand must never execute`);
  }
});
