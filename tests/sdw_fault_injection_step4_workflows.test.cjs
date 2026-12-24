'use strict';

// Spec 00377 AC5-AC8: Step 4 fault-injection gate across the workflow paths
// (task finish, direct run, resume, turbo, sandbox), the recorded gate shape,
// fail-closed workflow blocking, and working-tree preservation.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const gateRecord = require('../skills/sdw-run/scripts/gate_record.cjs');
const sandbox = require('../skills/sdw-run/scripts/sandbox.cjs');
const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
const { installJudgeEnv } = require('./fixtures/judge_env.cjs');

installJudgeEnv();

const LIB_SOURCE = `'use strict';
function isAllowed(score, min) { return score >= min; }
module.exports = { isAllowed };
`;

const UNUSED_SOURCE = `'use strict';
function label() { return 'original'; }
module.exports = { label };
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

const UNDETECTED_FAULT = {
  id: 'change-unused-label',
  file: 'unused.js',
  anchor: "'original'",
  replacement: "'mutated'",
  testCommand: 'node --test lib.test.cjs',
  requirement: 'REQ-unused-label: label stays original'
};

const ARTIFACT_SUFFIX = '-step-4-fault-injection.json';

function sha256(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function git(cwd, args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
}

function normalizePath(value) {
  return String(value || '').replace(/\\/g, '/');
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

function writeCatalog(root, catalog) {
  const file = path.join(root, '.sdw', 'faults.json');
  if (catalog === null || catalog === undefined) {
    fs.rmSync(file, { force: true });
    return;
  }
  if (typeof catalog === 'string') {
    fs.writeFileSync(file, catalog, 'utf8');
    return;
  }
  const doc = Array.isArray(catalog) ? { faults: catalog } : catalog;
  fs.writeFileSync(file, `${JSON.stringify(doc, null, 2)}\n`, 'utf8');
}

function createProject(t, options = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-377-wf-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const slug = options.slug || '00377-wf';
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  fs.writeFileSync(path.join(root, '.gitignore'), '.sdw/state/\n.sdw/sandbox/\n', 'utf8');
  fs.writeFileSync(path.join(root, 'lib.js'), LIB_SOURCE, 'utf8');
  fs.writeFileSync(path.join(root, 'unused.js'), UNUSED_SOURCE, 'utf8');
  fs.writeFileSync(path.join(root, 'lib.test.cjs'), LIB_TEST_SOURCE, 'utf8');
  fs.writeFileSync(path.join(root, 'README.md'), '# fixture\n', 'utf8');
  fs.writeFileSync(path.join(root, '.sdw', 'specs', `${slug}.md`), workflowSpec(slug), 'utf8');
  fs.writeFileSync(path.join(root, 'impl-task.cjs'), IMPL_SCRIPT, 'utf8');
  writeCatalog(root, options.catalog === undefined ? [DETECTED_FAULT] : options.catalog);
  const config = makeConfig(options.config || {});
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify(config, null, 2) + '\n', 'utf8');
  git(root, ['init', '-q']);
  git(root, ['config', 'user.email', 'test@example.com']);
  git(root, ['config', 'user.name', 'SDW Test']);
  git(root, ['add', '-A']);
  git(root, ['commit', '-qm', 'baseline']);
  if (options.dirty !== false) {
    fs.appendFileSync(path.join(root, 'README.md'), 'unrelated dirty change\n', 'utf8');
    fs.writeFileSync(path.join(root, 'unrelated-notes.txt'), 'unrelated untracked notes\n', 'utf8');
  }
  return { root, slug, specRel: `.sdw/specs/${slug}.md`, config };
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

function assertUnrelatedFilesPreserved(root, before = {}) {
  assert.equal(
    fs.readFileSync(path.join(root, 'README.md'), 'utf8'),
    before.readme || '# fixture\nunrelated dirty change\n',
    'unrelated dirty tracked file must stay byte-identical'
  );
  assert.equal(
    fs.readFileSync(path.join(root, 'unrelated-notes.txt'), 'utf8'),
    before.notes || 'unrelated untracked notes\n',
    'unrelated untracked file must stay byte-identical'
  );
  const status = git(root, ['status', '--porcelain']);
  assert.match(status, /^\s*M README\.md$/m, 'unrelated tracked dirt stays modified');
  assert.match(status, /^\s*\?\? unrelated-notes\.txt$/m, 'untracked file stays untracked');
}

function snapshotTree(root, excludePrefixes = ['.git', '.sdw/state', '.sdw/sandbox']) {
  const entries = [];
  const walk = (absDir, relDir) => {
    for (const name of fs.readdirSync(absDir).sort()) {
      const rel = relDir ? `${relDir}/${name}` : name;
      if (excludePrefixes.some((prefix) => rel === prefix || rel.startsWith(`${prefix}/`))) continue;
      const abs = path.join(absDir, name);
      const stat = fs.lstatSync(abs);
      if (stat.isDirectory()) {
        walk(abs, rel);
      } else if (stat.isSymbolicLink()) {
        entries.push(`${rel}:link:${fs.readlinkSync(abs)}`);
      } else if (stat.isFile()) {
        entries.push(`${rel}:${sha256(fs.readFileSync(abs))}`);
      }
    }
  };
  walk(root, '');
  return entries;
}

function expectedArtifactPath(state, slug) {
  return `${normalizePath(state.artifactsDir)}/${slug}${ARTIFACT_SUFFIX}`;
}

function assertFaultRecordShape(record, options = {}) {
  const state = options.state;
  const slug = options.slug;
  assert.ok(record && typeof record === 'object', 'gates.faultInjection must be recorded');
  for (const key of ['status', 'exitCode', 'summary', 'faults', 'catalog', 'artifactPath', 'durationMs', 'treeHash']) {
    assert.ok(Object.prototype.hasOwnProperty.call(record, key), `gates.faultInjection must record "${key}"`);
  }
  assert.equal(record.status, options.status || 'passed');
  assert.equal(record.exitCode, options.exitCode === undefined ? 0 : options.exitCode);
  assert.equal(typeof record.summary, 'object');
  assert.ok(Array.isArray(record.faults), 'faults must be an array preserving catalog order');
  assert.equal(record.catalog, options.catalog || '.sdw/faults.json');
  assert.equal(typeof record.durationMs, 'number');
  assert.ok(record.durationMs >= 0, 'durationMs must be non-negative');
  assert.match(String(record.treeHash), /^[0-9a-f]{64}$/, 'treeHash must be a computed tree hash');
  if (state && slug) {
    assert.equal(
      record.artifactPath,
      expectedArtifactPath(state, slug),
      'artifactPath must point at the Step 4 artifact in state.artifactsDir'
    );
    const artifactAbs = path.join(options.root, record.artifactPath);
    assert.equal(fs.existsSync(artifactAbs), true, `artifact must exist at ${record.artifactPath}`);
    const artifact = JSON.parse(fs.readFileSync(artifactAbs, 'utf8'));
    assert.deepEqual(artifact.faults, record.faults, 'artifact must carry the parsed fault report');
    assert.deepEqual(artifact.summary, record.summary, 'artifact must carry the parsed summary');
  }
  return record;
}

function assertUndetectedLog(logs, requirement) {
  const text = Array.isArray(logs) ? logs.join('\n') : String(logs || '');
  assert.ok(
    text.includes(`UNVERIFIED: requirement unverified: ${requirement}`),
    `failure output must report the unverified requirement; got:\n${text}`
  );
}

function runDirect(t, fixture, options = {}) {
  const { result, logs } = captureConsole(() => sdwRun.cmdRun({
    root: fixture.root,
    specPath: fixture.specRel,
    skipReview: true,
    skipPr: true,
    segregateTests: false,
    ...options
  }));
  return { result, logs, state: stateManager.findLatestRunState(fixture.root) };
}

test('00377 AC5/AC6/AC8: direct run records the full fault-injection gate against the integrated tree and preserves dirty and untracked files', (t) => {
  const fixture = createProject(t);
  const { result, logs, state } = runDirect(t, fixture);
  assert.equal(result, 0, `direct run must complete after the fault gate passes:\n${logs}`);
  assert.equal(state.status, 'completed', 'Step 4 completion allows the direct run to finish');
  assert.equal(state.steps[4].status, 'completed', 'Step 4 must complete when all faults are detected');
  assert.equal(state.steps[4].gates.test.status, 'passed', 'test gate passed before fault injection');
  const record = assertFaultRecordShape(state.steps[4].gates.faultInjection, {
    root: fixture.root,
    state,
    slug: fixture.slug
  });
  assert.deepEqual(record.summary, { detected: 1, undetected: 0, invalid: 0, total: 1 });
  assert.equal(record.faults.length, 1);
  assert.equal(record.faults[0].id, DETECTED_FAULT.id);
  assert.equal(record.faults[0].detected, true);
  assert.equal(record.faults[0].restored, true);
  assert.equal(record.treeHash, state.steps[4].gates.test.treeHash, 'fault gate runs against the same integrated tree as the test gate');
  const integratedLib = fs.readFileSync(path.join(fixture.root, 'lib.js'));
  assert.ok(integratedLib.toString('utf8').includes('// task work'), 'fixture: task command changed the integrated tree');
  assert.equal(record.faults[0].hash, sha256(integratedLib), 'fault injection hashed the integrated tree file');
  assert.equal(state.blockedGate, undefined, 'a passing gate records no blockedGate');
  assertUnrelatedFilesPreserved(fixture.root);
});

test('00377 AC5/AC6/AC8: task finish runs the fault-injection gate and writes the Step 4 artifact without touching unrelated work', (t) => {
  const fixture = createProject(t, { config: { implementation: { mode: 'subagent' } } });
  const dispatch = runDirect(t, fixture);
  assert.equal(dispatch.result, 4, `subagent dispatch pauses at Step 4:\n${dispatch.logs}`);
  const state = dispatch.state;
  const taskId = state.steps[4].dispatch.activeTaskId;
  assert.ok(taskId, 'fixture dispatched a task');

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
  const libHash = sha256(fs.readFileSync(path.join(fixture.root, 'lib.js')));

  const { result, logs } = captureConsole(() => sdwRun.cmdTaskFinish({
    root: fixture.root,
    runId: state.runId,
    taskId,
    evidencePath
  }));
  assert.equal(result, 0, `task finish must run the passing fault gate and return 0:\n${logs}`);
  const finished = stateManager.loadRunState(fixture.root, state.runId);
  assert.equal(finished.steps[4].status, 'completed', 'Step 4 completes when all faults are detected');
  const record = assertFaultRecordShape(finished.steps[4].gates.faultInjection, {
    root: fixture.root,
    state: finished,
    slug: fixture.slug
  });
  assert.deepEqual(record.summary, { detected: 1, undetected: 0, invalid: 0, total: 1 });
  assert.equal(record.faults[0].hash, libHash, 'fault injection ran against the task-finished integrated tree');
  assert.equal(record.treeHash, gateRecord.computeTreeHash(fixture.root), 'recorded treeHash matches the integrated tree');
  assert.equal(finished.blockedGate, undefined, 'a passing gate leaves no blockedGate');
  assertUnrelatedFilesPreserved(fixture.root);
});

test('00377 AC7/AC8: a failed task finish records blockedGate faultInjection, reports the requirement unverified, and preserves unrelated work', (t) => {
  const fixture = createProject(t, {
    config: { implementation: { mode: 'subagent' } },
    catalog: [UNDETECTED_FAULT]
  });
  const dispatch = runDirect(t, fixture);
  assert.equal(dispatch.result, 4, `subagent dispatch pauses at Step 4:\n${dispatch.logs}`);
  const state = dispatch.state;
  const taskId = state.steps[4].dispatch.activeTaskId;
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

  const { result, logs } = captureConsole(() => sdwRun.cmdTaskFinish({
    root: fixture.root,
    runId: state.runId,
    taskId,
    evidencePath
  }));
  assert.equal(result, 1, `task finish must exit 1 when a fault is undetected:\n${logs}`);
  const failed = stateManager.loadRunState(fixture.root, state.runId);
  assert.equal(failed.status, 'failed');
  assert.equal(failed.steps[4].status, 'failed');
  assert.equal(failed.blockedGate.gate, 'faultInjection');
  assert.equal(failed.blockedGate.step, 4);
  const record = assertFaultRecordShape(failed.steps[4].gates.faultInjection, {
    root: fixture.root,
    state: failed,
    slug: fixture.slug,
    status: 'failed',
    exitCode: 1
  });
  assert.equal(record.faults[0].detected, false);
  assertUndetectedLog(logs, UNDETECTED_FAULT.requirement);
  assert.equal(failed.deliveryCommit, null, 'delivery is prevented');
  assertUnrelatedFilesPreserved(fixture.root);
});

test('00377 AC5/AC6/AC7/AC8: resume reruns the gate after a failed attempt, clears the block on success, and overwrites the artifact idempotently', (t) => {
  const fixture = createProject(t, { catalog: '{ malformed catalog\n' });
  const first = runDirect(t, fixture);
  assert.equal(first.result, 1, 'a malformed catalog must exit 1 from sdw-run');
  assert.equal(first.state.status, 'failed');
  assert.equal(first.state.steps[4].status, 'failed');
  assert.equal(first.state.blockedGate.gate, 'faultInjection');
  assert.equal(first.state.blockedGate.step, 4);
  assert.equal(first.state.steps[4].gates.faultInjection.status, 'failed');
  assert.equal(first.state.steps[4].gates.faultInjection.exitCode, 2, 'standalone exit code 2 preserved in the gate report');
  assert.match(first.state.steps[4].gates.faultInjection.error || '', /catalog/i);
  assert.equal(first.state.deliveryCommit, null, 'delivery is prevented when the fault gate fails');
  assertUnrelatedFilesPreserved(fixture.root);

  writeCatalog(fixture.root, [DETECTED_FAULT]);
  const resumed = captureConsole(() => sdwRun.cmdResume({
    root: fixture.root,
    runId: first.state.runId,
    skipReview: true,
    skipPr: true
  }));
  assert.equal(resumed.result, 0, `resume after fixing the catalog must complete the run:\n${resumed.logs}`);
  const finished = stateManager.loadRunState(fixture.root, first.state.runId);
  assert.equal(finished.status, 'completed');
  assert.equal(finished.steps[4].status, 'completed');
  assert.equal(finished.blockedGate, undefined, 'a later pass clears the blockedGate');
  const record = assertFaultRecordShape(finished.steps[4].gates.faultInjection, {
    root: fixture.root,
    state: finished,
    slug: fixture.slug
  });
  assert.equal(record.exitCode, 0);
  assert.equal(record.summary.detected, 1);
  assert.equal(record.summary.undetected, 0);
  assertUnrelatedFilesPreserved(fixture.root);
});

test('00377 AC5/AC6/AC8: turbo run executes the fault-injection gate in Step 4 and preserves dirty and untracked files', (t) => {
  const fixture = createProject(t);
  const { result, logs } = captureConsole(() => sdwRun.cmdRun({
    root: fixture.root,
    specPath: fixture.specRel,
    turbo: true,
    skipReview: true,
    skipPr: true,
    segregateTests: false
  }));
  assert.equal(result, 0, `turbo run must complete after the fault gate passes:\n${logs}`);
  const state = stateManager.findLatestRunState(fixture.root);
  assert.equal(state.mode, 'turbo', 'turbo mode stays recorded');
  assert.equal(state.steps[3].status, 'skipped', 'Step 3 remains skipped in turbo');
  assert.equal(state.steps[5].status, 'skipped', 'Step 5 remains skipped in turbo');
  assert.equal(state.steps[4].status, 'completed', 'Step 4 still runs and completes in turbo');
  const record = assertFaultRecordShape(state.steps[4].gates.faultInjection, {
    root: fixture.root,
    state,
    slug: fixture.slug
  });
  assert.equal(record.status, 'passed');
  assert.deepEqual(record.summary, { detected: 1, undetected: 0, invalid: 0, total: 1 });
  assertUnrelatedFilesPreserved(fixture.root);
});

test('00377 AC5/AC6/AC8: sandboxed run executes the fault-injection gate in the clone and leaves the source working tree byte-identical', (t) => {
  const fixture = createProject(t, { slug: '00377-sandbox' });
  const runId = 'run-377-sandbox';
  const before = snapshotTree(fixture.root);
  const headBefore = git(fixture.root, ['rev-parse', 'HEAD']);
  const libBefore = fs.readFileSync(path.join(fixture.root, 'lib.js'), 'utf8');

  const { result, logs } = captureConsole(() => sdwRun.cmdRun({
    root: fixture.root,
    specPath: fixture.specRel,
    runId,
    sandbox: true,
    skipReview: true,
    skipPr: true,
    segregateTests: false
  }));
  assert.equal(result, 0, `sandboxed run must complete after the fault gate passes:\n${logs}`);

  const cloneRoot = sandbox.getCloneDir(fixture.root, runId);
  assert.equal(fs.existsSync(cloneRoot), true, 'sandbox clone exists');
  const cloneState = stateManager.loadRunState(cloneRoot, runId);
  assert.equal(cloneState.status, 'completed');
  assert.equal(cloneState.steps[4].status, 'completed');
  const record = assertFaultRecordShape(cloneState.steps[4].gates.faultInjection, {
    root: cloneRoot,
    state: cloneState,
    slug: fixture.slug
  });
  assert.equal(record.status, 'passed');
  assert.equal(record.exitCode, 0);
  assert.ok(fs.readFileSync(path.join(cloneRoot, 'lib.js'), 'utf8').includes('// task work'), 'task work landed in the clone');

  assert.equal(fs.readFileSync(path.join(fixture.root, 'lib.js'), 'utf8'), libBefore, 'source lib.js stays byte-identical');
  assert.equal(git(fixture.root, ['rev-parse', 'HEAD']), headBefore, 'source HEAD stays unchanged');
  assert.deepEqual(snapshotTree(fixture.root), before, 'source working tree stays byte-identical excluding state and sandbox dirs');
});

test('00377 AC7: an undetected fault blocks Step 4, prevents delivery and shipping, reports the requirement unverified, and exits 1', (t) => {
  const fixture = createProject(t, { catalog: [UNDETECTED_FAULT] });
  const headBefore = git(fixture.root, ['rev-parse', 'HEAD']);
  const { result, logs, state } = runDirect(t, fixture);
  assert.equal(result, 1, 'sdw-run must exit 1 when a fault is undetected');
  assert.equal(state.status, 'failed');
  assert.equal(state.steps[4].status, 'failed');
  assert.deepEqual(state.blockedGate && {
    gate: state.blockedGate.gate,
    step: state.blockedGate.step
  }, { gate: 'faultInjection', step: 4 });
  const record = assertFaultRecordShape(state.steps[4].gates.faultInjection, {
    root: fixture.root,
    state,
    slug: fixture.slug,
    status: 'failed',
    exitCode: 1
  });
  assert.deepEqual(record.summary, { detected: 0, undetected: 1, invalid: 0, total: 1 });
  assert.equal(record.faults[0].detected, false);
  assert.equal(record.faults[0].requirement, UNDETECTED_FAULT.requirement);
  assertUndetectedLog(logs, UNDETECTED_FAULT.requirement);
  assert.equal(state.deliveryCommit, null, 'delivery is prevented');
  assert.equal(git(fixture.root, ['rev-parse', 'HEAD']), headBefore, 'no delivery commit is created');
  const shipGate = sdwShipPr.evaluateRunStateGate(fixture.root, state.runId, fixture.slug, fixture.config, {
    scmCodeReviewEnabled: false
  });
  assert.equal(shipGate.passed, false, 'shipping refuses a run with a failed Step 4 fault gate');
  assert.match(shipGate.reason || '', /step 4 is "failed"/);
  assertUnrelatedFilesPreserved(fixture.root);
});

test('00377 AC7: an ambiguous anchor fails closed with standalone exit 2 in the gate report and sdw-run exit 1', (t) => {
  const fixture = createProject(t, {
    catalog: [{
      id: 'ambiguous-anchor',
      file: 'lib.js',
      anchor: 'min',
      replacement: 'max',
      testCommand: 'node --test lib.test.cjs',
      requirement: 'REQ-ambiguous: unique anchor required'
    }]
  });
  const headBefore = git(fixture.root, ['rev-parse', 'HEAD']);
  const { result, logs, state } = runDirect(t, fixture);
  assert.equal(result, 1, 'sdw-run exits 1 when the fault catalog has an ambiguous anchor');
  assert.equal(state.steps[4].status, 'failed');
  assert.equal(state.blockedGate.gate, 'faultInjection');
  assert.equal(state.blockedGate.step, 4);
  const record = assertFaultRecordShape(state.steps[4].gates.faultInjection, {
    root: fixture.root,
    state,
    slug: fixture.slug,
    status: 'failed',
    exitCode: 2
  });
  assert.deepEqual(record.summary, { detected: 0, undetected: 0, invalid: 1, total: 1 });
  assert.equal(record.faults[0].status, 'invalid');
  assert.match(record.faults[0].error || '', /anchor occurs \d+ times/i);
  assertUndetectedLog(logs, 'REQ-ambiguous: unique anchor required');
  assert.equal(state.deliveryCommit, null, 'delivery is prevented');
  assert.equal(git(fixture.root, ['rev-parse', 'HEAD']), headBefore, 'no delivery commit is created');
  const shipGate = sdwShipPr.evaluateRunStateGate(fixture.root, state.runId, fixture.slug, fixture.config, {
    scmCodeReviewEnabled: false
  });
  assert.equal(shipGate.passed, false);
  assertUnrelatedFilesPreserved(fixture.root);
});

test('00377 AC7: repeated gate attempts fail closed for every invalid catalog and isolation outcome with distinct errors and preserve inputs', (t) => {
  const fixture = createProject(t);
  const state = stateManager.createRunState({
    root: fixture.root,
    specPath: fixture.specRel,
    slug: fixture.slug
  });
  const artifactsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-377-artifacts-'));
  t.after(() => fs.rmSync(artifactsDir, { recursive: true, force: true }));
  const options = { runId: state.runId, slug: fixture.slug, artifactsDir };
  const inputFiles = ['lib.js', 'unused.js', 'lib.test.cjs', 'README.md', 'unrelated-notes.txt'];
  const inputBefore = Object.fromEntries(inputFiles.map((file) => [
    file,
    sha256(fs.readFileSync(path.join(fixture.root, file)))
  ]));
  const statusBefore = git(fixture.root, ['status', '--porcelain']);

  const runGate = () => {
    const output = captureConsole(() => sdwRun.runVerificationGates(fixture.root, fixture.config, options));
    assert.equal(output.result.passed, false, 'every failure outcome must keep Step 4 failed');
    assert.equal(output.result.gates.test.status, 'passed', 'failure occurs after a passing test gate');
    return output;
  };
  const statusWithoutCatalog = (status) => status
    .split('\n')
    .map((line) => line.trimStart())
    .filter((line) => !/\.sdw\/faults\.json/.test(line))
    .join('\n');
  const assertInputsPreserved = () => {
    for (const file of inputFiles) {
      assert.equal(
        sha256(fs.readFileSync(path.join(fixture.root, file))),
        inputBefore[file],
        `${file} must stay byte-identical after the failed gate`
      );
    }
    assert.equal(
      statusWithoutCatalog(git(fixture.root, ['status', '--porcelain'])),
      statusWithoutCatalog(statusBefore),
      'working tree status stays unchanged'
    );
  };

  // 1. Malformed JSON catalog.
  writeCatalog(fixture.root, '{ not valid json\n');
  const malformed = runGate();
  assert.equal(malformed.result.gates.faultInjection.status, 'failed');
  assert.equal(malformed.result.gates.faultInjection.exitCode, 2);
  assert.deepEqual(malformed.result.gates.faultInjection.faults, []);
  assert.match(malformed.result.gates.faultInjection.error || '', /catalog/i);
  assertInputsPreserved();

  // 2. Missing catalog file.
  writeCatalog(fixture.root, null);
  const missing = runGate();
  assert.equal(missing.result.gates.faultInjection.status, 'failed');
  assert.equal(missing.result.gates.faultInjection.exitCode, 2);
  assert.match(missing.result.gates.faultInjection.error || '', /cannot read|no such file/i);
  assertInputsPreserved();

  // 3. Empty fault list.
  writeCatalog(fixture.root, { faults: [] });
  const empty = runGate();
  assert.equal(empty.result.gates.faultInjection.status, 'failed');
  assert.equal(empty.result.gates.faultInjection.exitCode, 2);
  assert.match(empty.result.gates.faultInjection.error || '', /no faults defined/i);
  assertInputsPreserved();

  // 4. Missing anchor.
  writeCatalog(fixture.root, [{ ...DETECTED_FAULT, anchor: 'score > max' }]);
  const missingAnchor = runGate();
  assert.equal(missingAnchor.result.gates.faultInjection.status, 'failed');
  assert.equal(missingAnchor.result.gates.faultInjection.exitCode, 2);
  assert.deepEqual(missingAnchor.result.gates.faultInjection.summary, { detected: 0, undetected: 0, invalid: 1, total: 1 });
  assert.match(missingAnchor.result.gates.faultInjection.faults[0].error || '', /anchor occurs 0 times/i);
  assertUndetectedLog(missingAnchor.logs, DETECTED_FAULT.requirement);
  assertInputsPreserved();

  // 5. Ambiguous anchor.
  writeCatalog(fixture.root, [{
    ...DETECTED_FAULT,
    id: 'ambiguous-anchor',
    file: 'lib.js',
    anchor: 'min',
    replacement: 'max'
  }]);
  const ambiguous = runGate();
  assert.equal(ambiguous.result.gates.faultInjection.status, 'failed');
  assert.equal(ambiguous.result.gates.faultInjection.exitCode, 2);
  assert.deepEqual(ambiguous.result.gates.faultInjection.summary, { detected: 0, undetected: 0, invalid: 1, total: 1 });
  assert.match(ambiguous.result.gates.faultInjection.faults[0].error || '', /anchor occurs \d+ times/i);
  assertUndetectedLog(ambiguous.logs, DETECTED_FAULT.requirement);
  assertInputsPreserved();

  // 6. Isolation copy failure (broken symlink cannot be copied by dereferencing).
  writeCatalog(fixture.root, [DETECTED_FAULT]);
  const brokenLink = path.join(fixture.root, 'isolation-broken-link');
  fs.symlinkSync(path.join(fixture.root, 'missing-target'), brokenLink);
  try {
    const isolation = runGate();
    assert.equal(isolation.result.gates.faultInjection.status, 'failed');
    assert.equal(isolation.result.gates.faultInjection.exitCode, 2);
    assert.deepEqual(isolation.result.gates.faultInjection.summary, { detected: 0, undetected: 0, invalid: 1, total: 1 });
    assert.match(isolation.result.gates.faultInjection.faults[0].error || '', /isolation failure copying root/i);
    assertUndetectedLog(isolation.logs, DETECTED_FAULT.requirement);
  } finally {
    fs.rmSync(brokenLink, { force: true });
  }
  assertInputsPreserved();

  // 7. Undetected fault (standalone exit 1 stays preserved).
  writeCatalog(fixture.root, [UNDETECTED_FAULT]);
  const undetected = runGate();
  assert.equal(undetected.result.gates.faultInjection.status, 'failed');
  assert.equal(undetected.result.gates.faultInjection.exitCode, 1);
  assert.deepEqual(undetected.result.gates.faultInjection.summary, { detected: 0, undetected: 1, invalid: 0, total: 1 });
  assertUndetectedLog(undetected.logs, UNDETECTED_FAULT.requirement);
  assertInputsPreserved();

  // 8. Artifact persistence failure fails closed even when the CLI exits 0.
  writeCatalog(fixture.root, [DETECTED_FAULT]);
  const blockedArtifacts = path.join(fixture.root, 'blocked-artifacts-file');
  fs.writeFileSync(blockedArtifacts, 'not a directory\n', 'utf8');
  const blocked = captureConsole(() => sdwRun.runVerificationGates(fixture.root, fixture.config, {
    ...options,
    artifactsDir: blockedArtifacts
  }));
  assert.equal(blocked.result.passed, false);
  assert.equal(blocked.result.gates.faultInjection.status, 'failed');
  assert.equal(blocked.result.gates.faultInjection.artifactPath, null);
  assert.match(blocked.result.gates.faultInjection.error || '', /artifact write failed/i);
  fs.rmSync(blockedArtifacts, { force: true });
  assertInputsPreserved();

  // Passing attempt, then a failure after success must fail again (no cached pass).
  const passed = captureConsole(() => sdwRun.runVerificationGates(fixture.root, fixture.config, options));
  assert.equal(passed.result.passed, true);
  assert.equal(passed.result.gates.faultInjection.status, 'passed');
  assert.equal(passed.result.gates.faultInjection.exitCode, 0);
  writeCatalog(fixture.root, [UNDETECTED_FAULT]);
  const failedAfterSuccess = runGate();
  assert.equal(failedAfterSuccess.result.gates.faultInjection.status, 'failed');
  assert.equal(failedAfterSuccess.result.gates.faultInjection.exitCode, 1);
  assertUndetectedLog(failedAfterSuccess.logs, UNDETECTED_FAULT.requirement);
  assertInputsPreserved();

  const persisted = stateManager.loadRunState(fixture.root, state.runId);
  const messages = new Set((persisted.errors || []).map((entry) => entry.error));
  assert.ok(messages.size >= 3, `distinct failures must record distinct errors; got: ${JSON.stringify([...messages])}`);
  assert.ok([...messages].some((message) => /catalog/i.test(message)), 'malformed catalog error is recorded');
  assert.ok([...messages].some((message) => /undetected=1/i.test(message)), 'undetected fault error is recorded');
});

test('00377 AC8 (legacy state): a run state predating gates.faultInjection resumes and records the new gate without rewriting prior steps', (t) => {
  const fixture = createProject(t);
  const state = stateManager.createRunState({
    root: fixture.root,
    specPath: fixture.specRel,
    slug: fixture.slug,
    runId: 'run-377-legacy'
  });
  const completedAt = '2026-12-01T00:00:00.000Z';
  for (const step of [1, 2, 3]) {
    state.steps[step].status = 'completed';
    state.steps[step].completedAt = completedAt;
  }
  state.dagTasks = [{ id: 'task-1', title: 'Legacy task', coveredAcs: ['AC1'], dependencies: [], status: 'pending' }];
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

  const { result, logs } = captureConsole(() => sdwRun.cmdResume({
    root: fixture.root,
    runId: state.runId,
    skipReview: true,
    skipPr: true
  }));
  assert.equal(result, 0, `legacy failed run must resume once the fault gate passes:\n${logs}`);
  const resumed = stateManager.loadRunState(fixture.root, state.runId);
  assert.equal(resumed.steps[1].completedAt, completedAt, 'prior step 1 stays untouched');
  assert.equal(resumed.steps[2].completedAt, completedAt, 'prior step 2 stays untouched');
  assert.equal(resumed.steps[3].completedAt, completedAt, 'prior step 3 stays untouched');
  assert.equal(resumed.steps[4].status, 'completed');
  const record = assertFaultRecordShape(resumed.steps[4].gates.faultInjection, {
    root: fixture.root,
    state: resumed,
    slug: fixture.slug
  });
  assert.equal(record.status, 'passed');
  assert.equal(resumed.blockedGate, undefined);
  assertUnrelatedFilesPreserved(fixture.root);
});
