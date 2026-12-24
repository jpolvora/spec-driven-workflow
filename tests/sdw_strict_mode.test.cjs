'use strict';

// Spec 00225 AC1-AC5: strictMode readiness guard for sdw-run starts.
// AC1/AC2 (config defaults + validation) are pinned in
// tests/sdw_config_defaults.test.cjs and tests/sdw_config.test.cjs; this
// suite pins the sdw-run consumer behavior (AC3-AC5) plus the named
// consumer sdwRun.loadProjectConfig resolving absent strictMode.
// TDD-red until the strictMode guard + non-strict auto-ready land.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync, execFileSync } = require('child_process');

const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const { canonicalSpec } = require('./fixtures/canonical_spec.cjs');
require('./fixtures/judge_env.cjs').installJudgeEnv();

const REPO_ROOT = path.resolve(__dirname, '..');
const SKILLS_ROOT = path.join(REPO_ROOT, 'skills');
const JUDGE_STUB = path.resolve(__dirname, 'fixtures', 'judge_stub.cjs');
const REL_SPEC = '.sdw/specs/strict-fixture.md';
const NOT_READY_PHRASE = /the spec .+ is not ready\/refined to be implemented/;

function judgeScoring(mode = 'all') {
  return { judgeCommand: `node "${JUDGE_STUB}" {promptFile} {verdictFile} ${mode}` };
}

// Fixture implementation command: records the spec header status observed
// during Step 4, so tests pin the status in effect when the workflow runs
// (not whatever delivery sync writes afterwards).
const IMPL_SCRIPT = `'use strict';
const fs = require('fs');
const path = require('path');
const [specPath, capturePath, relSpec] = process.argv.slice(2);
const content = fs.readFileSync(specPath, 'utf8');
const m = content.match(/^status:\\s*(.+)$/m);
fs.writeFileSync(capturePath, m ? m[1].trim() : '<missing>');
// Real task work: a body note (header untouched) + output file, so Step 4
// sees modifications in the declared filesChanged set.
if (!content.includes('Fixture implementation note.')) {
  fs.appendFileSync(specPath, '\\nFixture implementation note.\\n', 'utf8');
}
fs.writeFileSync(path.join(path.dirname(capturePath), 'strict-output.txt'), 'fixture output\\n', 'utf8');
fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({
  taskId: process.env.SDW_TASK_ID, acIds: ['AC1'], filesChanged: [relSpec, 'strict-output.txt'], summary: 'strict fixture done'
}));
`;

function makeWorkspace(t, { strictMode, status } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00225-strict-'));
  t.after(() => {
    try { fs.chmodSync(path.join(root, '.sdw', 'specs', 'strict-fixture.md'), 0o644); } catch (_) {}
    fs.rmSync(root, { recursive: true, force: true });
  });
  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  execSync('git config user.name "SDW Tester"', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email "tester@sdw.org"', { cwd: root, stdio: 'ignore' });

  const specDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specDir, { recursive: true });
  const specAbs = path.join(specDir, 'strict-fixture.md');
  const statusLine = status === null || status === undefined ? '' : `status: ${status}\n`;
  fs.writeFileSync(specAbs, `---
slug: strict-fixture
title: Strict Mode Fixture
${statusLine}---
# Strict Mode Fixture

Fixture specification for the strictMode readiness guard.

## Implementation Plan

### Acceptance Criteria
- AC1: The orchestrator shall complete the strict fixture.
`, 'utf8');

  const implScriptAbs = path.join(root, 'strict-impl.cjs');
  fs.writeFileSync(implScriptAbs, IMPL_SCRIPT, 'utf8');
  const captureAbs = path.join(root, 'strict-capture.txt');

  const configPath = path.join(root, '.sdw', 'config.json');
  const config = {
    specsDir: '{projectRoot}/.sdw/specs',
    stateDir: '{projectRoot}/.sdw/state',
    sandboxDir: '{projectRoot}/.sdw/sandbox',
    skillsRoot: SKILLS_ROOT.replace(/\\/g, '/')
  };
  if (strictMode !== undefined) config.strictMode = strictMode;
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2) + '\n', 'utf8');

  execSync('git add -A && git commit -qm init', { cwd: root, stdio: 'ignore' });

  return {
    root, specAbs, captureAbs, configPath,
    relSpec: REL_SPEC,
    implOptions: {
      mode: 'command',
      segregateTests: false,
      command: `node "${implScriptAbs}" "${specAbs}" "${captureAbs}" "${REL_SPEC}"`
    }
  };
}

// Canonical (authoring-valid) variant for AC6 dry-run tests: the text
// dry-run plan only reaches the readiness lines on a valid spec.
function makeCanonicalWorkspace(t, { strictMode, status } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00225-strict-dry-'));
  const relSpec = '.sdw/specs/00225-strict-fixture.md';
  const specAbs = path.join(root, '.sdw', 'specs', '00225-strict-fixture.md');
  t.after(() => {
    try { fs.chmodSync(specAbs, 0o644); } catch (_) {}
    fs.rmSync(root, { recursive: true, force: true });
  });
  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  execSync('git config user.name "SDW Tester"', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email "tester@sdw.org"', { cwd: root, stdio: 'ignore' });
  fs.mkdirSync(path.dirname(specAbs), { recursive: true });
  fs.writeFileSync(specAbs, canonicalSpec({
    id: '225', slug: '00225-strict-fixture', title: 'Strict Mode Fixture', status
  }), 'utf8');
  const implScriptAbs = path.join(root, 'strict-impl.cjs');
  fs.writeFileSync(implScriptAbs, IMPL_SCRIPT, 'utf8');
  const captureAbs = path.join(root, 'strict-capture.txt');
  const configPath = path.join(root, '.sdw', 'config.json');
  const config = {
    specsDir: '{projectRoot}/.sdw/specs',
    stateDir: '{projectRoot}/.sdw/state',
    sandboxDir: '{projectRoot}/.sdw/sandbox',
    skillsRoot: SKILLS_ROOT.replace(/\\/g, '/')
  };
  if (strictMode !== undefined) config.strictMode = strictMode;
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2) + '\n', 'utf8');
  execSync('git add -A && git commit -qm init', { cwd: root, stdio: 'ignore' });
  return {
    root, specAbs, captureAbs, configPath,
    relSpec,
    implOptions: {
      mode: 'command',
      segregateTests: false,
      command: `node "${implScriptAbs}" "${specAbs}" "${captureAbs}" "${relSpec}"`
    }
  };
}

function snapshotTree(root) {
  const entries = {};
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir).sort()) {
      if (name === '.git') continue;
      const full = path.join(dir, name);
      if (fs.statSync(full).isDirectory()) { walk(full); continue; }
      entries[path.relative(root, full).replace(/\\/g, '/')] = fs.readFileSync(full, 'utf8');
    }
  };
  walk(root);
  return entries;
}

function listStateFiles(root) {
  const stateDir = path.join(root, '.sdw', 'state');
  if (!fs.existsSync(stateDir)) return [];
  const found = [];
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      if (fs.statSync(full).isDirectory()) { walk(full); continue; }
      found.push(path.relative(root, full).replace(/\\/g, '/'));
    }
  };
  walk(stateDir);
  return found.sort();
}

function listBranches(root) {
  const out = execFileSync('git', ['branch', '--format=%(refname:short)'], { cwd: root, encoding: 'utf8' });
  return out.split('\n').filter(Boolean).sort();
}

function runStart(ws, overrides = {}) {
  const lines = [];
  const origLog = console.log;
  const origErr = console.error;
  const origWarn = console.warn;
  console.log = (...a) => { lines.push(a.join(' ')); };
  console.error = (...a) => { lines.push(a.join(' ')); };
  console.warn = (...a) => { lines.push(a.join(' ')); };
  let code;
  try {
    code = sdwRun.cmdRun({
      root: ws.root,
      specPath: ws.relSpec,
      skillsRoot: SKILLS_ROOT,
      skipReview: true,
      skipPr: true,
      implementation: ws.implOptions,
      scoring: judgeScoring('all'),
      ...overrides
    });
  } finally {
    console.log = origLog;
    console.error = origErr;
    console.warn = origWarn;
  }
  return { code, output: lines.join('\n') };
}

function assertStrictAbort(ws, result, statusLabel) {
  assert.notEqual(result.code, 0, `strict start must abort non-zero; got ${result.code}:\n${result.output}`);
  assert.match(result.output, NOT_READY_PHRASE,
    `warning carries the exact readiness phrase; got:\n${result.output}`);
  assert.ok(result.output.includes(ws.relSpec) || result.output.includes('strict-fixture.md'),
    `warning names the resolved spec path; got:\n${result.output}`);
  if (statusLabel) {
    assert.ok(result.output.includes(statusLabel),
      `warning names current status "${statusLabel}"; got:\n${result.output}`);
  } else {
    assert.match(result.output, /missing|unknown|none/i,
      `warning for a missing status names the exact fallback (missing/unknown/none); got:\n${result.output}`);
  }
  assert.deepEqual(listStateFiles(ws.root), [], 'strict abort creates no run-state files');
  assert.ok(!fs.existsSync(path.join(ws.root, '.sdw', 'sandbox')),
    'strict abort creates no sandbox');
  assert.ok(!fs.existsSync(ws.captureAbs), 'strict abort never reaches implementation');
}

// AC3: strictMode true blocks every non-ready status with zero writes.
for (const [status, label] of [['draft', 'draft'], ['awaiting-approval', 'awaiting-approval'], ['abandoned', 'abandoned'], [null, 'missing']]) {
  test(`00225 AC3: strictMode true aborts a ${label} spec with no spec/branch/sandbox/run-state writes`, { timeout: 180000 }, (t) => {
    const ws = makeWorkspace(t, { strictMode: true, status });
    const before = snapshotTree(ws.root);
    const branchesBefore = listBranches(ws.root);
    const result = runStart(ws);
    assertStrictAbort(ws, result, status === null ? null : label);
    assert.deepEqual(snapshotTree(ws.root), before, 'strict abort leaves the whole tree byte-identical');
    assert.deepEqual(listBranches(ws.root), branchesBefore, 'strict abort creates no branch');
  });
}

// AC3 sequence (stateful): repeated strict attempts keep aborting
// byte-identical (multi-attempt), a read-only spec still aborts cleanly,
// and the same spec runs once strictMode is relaxed (retry after abort).
test('00225 AC3 sequence: repeated strict aborts stay byte-identical, read-only spec aborts cleanly, relaxed retry auto-readies', { timeout: 180000 }, (t) => {
  const ws = makeWorkspace(t, { strictMode: true, status: 'draft' });
  const before = snapshotTree(ws.root);

  for (const attempt of ['first', 'second']) {
    const result = runStart(ws);
    assertStrictAbort(ws, result, 'draft');
    assert.deepEqual(snapshotTree(ws.root), before, `${attempt} strict attempt leaves the tree byte-identical`);
  }

  // Read-only input: the guard reports readiness, never a write error.
  fs.chmodSync(ws.specAbs, 0o444);
  const roBefore = fs.readFileSync(ws.specAbs, 'utf8');
  const roResult = runStart(ws);
  assertStrictAbort(ws, roResult, 'draft');
  assert.equal(fs.readFileSync(ws.specAbs, 'utf8'), roBefore, 'read-only spec content unchanged after strict abort');
  fs.chmodSync(ws.specAbs, 0o644);

  // Retry after abort with strictMode relaxed: the draft auto-readies
  // (AC5) and the workflow runs normally on the untouched spec.
  const relaxed = JSON.parse(fs.readFileSync(ws.configPath, 'utf8'));
  relaxed.strictMode = false;
  fs.writeFileSync(ws.configPath, JSON.stringify(relaxed, null, 2) + '\n', 'utf8');
  const retry = runStart(ws);
  assert.equal(retry.code, 0, `relaxed retry after strict aborts must succeed; got ${retry.code}:\n${retry.output}`);
  assert.equal(fs.readFileSync(ws.captureAbs, 'utf8'), 'ready-to-implement',
    'the workflow runs with the header advanced to exactly ready-to-implement');
});

// AC4: strictMode true on a ready spec proceeds without the guard
// rewriting the header (status observed during implementation is exact).
test('00225 AC4: strictMode true proceeds on ready-to-implement without rewriting the header at start', { timeout: 180000 }, (t) => {
  const ws = makeWorkspace(t, { strictMode: true, status: 'ready-to-implement' });
  const result = runStart(ws);
  assert.equal(result.code, 0, `strict ready run must proceed; got ${result.code}:\n${result.output}`);
  assert.doesNotMatch(result.output, NOT_READY_PHRASE, 'strict ready run emits no readiness refusal');
  assert.equal(fs.readFileSync(ws.captureAbs, 'utf8'), 'ready-to-implement',
    'implementation observes the header status exactly ready-to-implement (guard did not rewrite it)');
  assert.ok(listStateFiles(ws.root).length > 0, 'strict ready run creates run state (workflow proceeded)');
});

// AC5: strictMode false advances draft to ready-to-implement before running.
test('00225 AC5: strictMode false advances a draft spec to exactly ready-to-implement and runs normally', { timeout: 180000 }, (t) => {
  const ws = makeWorkspace(t, { strictMode: false, status: 'draft' });
  const result = runStart(ws);
  assert.equal(result.code, 0, `non-strict draft run must succeed; got ${result.code}:\n${result.output}`);
  assert.equal(fs.readFileSync(ws.captureAbs, 'utf8'), 'ready-to-implement',
    'implementation observes the header advanced to exactly ready-to-implement via defined transitions');
});

// AC5 legacy: a config predating strictMode (key absent) reads as false
// (exact fallback) and auto-readies an awaiting-approval spec.
test('00225 AC5 legacy: absent strictMode in a pre-existing config auto-readies awaiting-approval to exactly ready-to-implement', { timeout: 180000 }, (t) => {
  const ws = makeWorkspace(t, { status: 'awaiting-approval' });
  assert.equal(sdwRun.loadProjectConfig(ws.root, {}).strictMode, false,
    'named consumer sdw-run loadProjectConfig resolves absent strictMode to exactly false');
  const result = runStart(ws);
  assert.equal(result.code, 0, `legacy-config run must succeed; got ${result.code}:\n${result.output}`);
  assert.equal(fs.readFileSync(ws.captureAbs, 'utf8'), 'ready-to-implement',
    'implementation observes the header advanced to exactly ready-to-implement');
});

// AC6: --dry-run reports the strictMode readiness verdict (text) without
// modifying the spec header, run state, branch, or sandbox.
test('00225 AC6: dry-run text reports strictMode readiness verdict for a blocked draft with zero writes', { timeout: 180000 }, (t) => {
  const ws = makeCanonicalWorkspace(t, { strictMode: true, status: 'draft' });
  const before = snapshotTree(ws.root);
  const branchesBefore = listBranches(ws.root);
  const result = runStart(ws, { dryRun: true });
  assert.equal(result.code, 0, `dry-run on a valid spec exits exactly 0; got ${result.code}:\n${result.output}`);
  assert.match(result.output, /Readiness: strictMode=true, status=draft, ready=no/,
    `text dry-run names the exact verdict; got:\n${result.output}`);
  assert.match(result.output, NOT_READY_PHRASE, `blocked dry-run carries the readiness warning; got:\n${result.output}`);
  assert.match(result.output, /\/sdw-spec grill /, `blocked dry-run points at the grill handoff; got:\n${result.output}`);
  assert.deepEqual(snapshotTree(ws.root), before, 'dry-run leaves the whole tree byte-identical (header untouched)');
  assert.deepEqual(listBranches(ws.root), branchesBefore, 'dry-run creates no branch');
  assert.deepEqual(listStateFiles(ws.root), [], 'dry-run creates no run-state files');
  assert.ok(!fs.existsSync(path.join(ws.root, '.sdw', 'sandbox')), 'dry-run creates no sandbox');
  assert.ok(!fs.existsSync(ws.captureAbs), 'dry-run never reaches implementation');
});

// AC6: --dry-run reports the verdict in JSON with exact readiness fields.
test('00225 AC6: dry-run JSON reports exact readiness fields for a blocked draft with zero writes', { timeout: 180000 }, (t) => {
  const ws = makeCanonicalWorkspace(t, { strictMode: true, status: 'draft' });
  const before = snapshotTree(ws.root);
  const branchesBefore = listBranches(ws.root);
  const result = runStart(ws, { dryRun: true, json: true });
  assert.equal(result.code, 0, `JSON dry-run on a valid spec exits exactly 0; got ${result.code}:\n${result.output}`);
  const start = result.output.indexOf('{');
  const end = result.output.lastIndexOf('}');
  assert.ok(start >= 0 && end > start, `JSON dry-run emits a JSON object; got:\n${result.output}`);
  const plan = JSON.parse(result.output.slice(start, end + 1));
  assert.equal(plan.mode, 'dry-run');
  assert.equal(plan.executed, false, 'dry-run plan is not executed');
  assert.equal(plan.strictMode, true, 'top-level strictMode is exactly true');
  assert.equal(plan.settings.strictMode, true, 'settings.strictMode is exactly true');
  assert.equal(plan.specStatus, 'draft', 'specStatus is exactly draft');
  assert.deepEqual(plan.readiness, { strictMode: true, status: 'draft', ready: false, blocked: true },
    'readiness block pins the exact blocked verdict');
  assert.deepEqual(snapshotTree(ws.root), before, 'JSON dry-run leaves the tree byte-identical');
  assert.deepEqual(listBranches(ws.root), branchesBefore, 'JSON dry-run creates no branch');
  assert.deepEqual(listStateFiles(ws.root), [], 'JSON dry-run creates no run-state files');
});

// AC6 edge: non-strict dry-run reports ready=no/blocked=false and must NOT
// auto-advance the header (dry-run never mutates, even in non-strict mode).
test('00225 AC6: non-strict dry-run reports blocked=false and leaves a draft header exactly draft', { timeout: 180000 }, (t) => {
  const ws = makeCanonicalWorkspace(t, { strictMode: false, status: 'draft' });
  const before = snapshotTree(ws.root);
  const branchesBefore = listBranches(ws.root);
  const jsonResult = runStart(ws, { dryRun: true, json: true });
  assert.equal(jsonResult.code, 0, `non-strict JSON dry-run exits exactly 0; got:\n${jsonResult.output}`);
  const plan = JSON.parse(jsonResult.output.slice(jsonResult.output.indexOf('{'), jsonResult.output.lastIndexOf('}') + 1));
  assert.deepEqual(plan.readiness, { strictMode: false, status: 'draft', ready: false, blocked: false },
    'non-strict dry-run readiness is exactly ready=false, blocked=false');
  const textResult = runStart(ws, { dryRun: true });
  assert.match(textResult.output, /Readiness: strictMode=false, status=draft, ready=no/,
    `non-strict text dry-run names the exact verdict; got:\n${textResult.output}`);
  assert.deepEqual(snapshotTree(ws.root), before, 'non-strict dry-run never auto-advances the header');
  assert.deepEqual(listBranches(ws.root), branchesBefore, 'non-strict dry-run creates no branch');
  assert.deepEqual(listStateFiles(ws.root), [], 'non-strict dry-run creates no run-state files');
});

// AC6: a ready spec under strictMode reports ready=yes/blocked=false.
test('00225 AC6: strict dry-run on ready-to-implement reports ready=yes, blocked=false, zero writes', { timeout: 180000 }, (t) => {
  const ws = makeCanonicalWorkspace(t, { strictMode: true, status: 'ready-to-implement' });
  const before = snapshotTree(ws.root);
  const result = runStart(ws, { dryRun: true });
  assert.equal(result.code, 0, `strict ready dry-run exits exactly 0; got:\n${result.output}`);
  assert.match(result.output, /Readiness: strictMode=true, status=ready-to-implement, ready=yes/,
    `ready dry-run names the exact verdict; got:\n${result.output}`);
  assert.doesNotMatch(result.output, NOT_READY_PHRASE, 'ready dry-run emits no readiness refusal');
  assert.deepEqual(snapshotTree(ws.root), before, 'ready dry-run leaves the tree byte-identical');
});

// AC6 sequence (stateful): repeated dry-runs on a read-only spec keep
// reporting the identical verdict and never write.
test('00225 AC6 sequence: repeated dry-runs on a read-only spec report the identical verdict', { timeout: 180000 }, (t) => {
  const ws = makeCanonicalWorkspace(t, { strictMode: true, status: 'awaiting-approval' });
  fs.chmodSync(ws.specAbs, 0o444);
  const before = fs.readFileSync(ws.specAbs, 'utf8');
  for (const attempt of ['first', 'second']) {
    const result = runStart(ws, { dryRun: true });
    assert.equal(result.code, 0, `${attempt} read-only dry-run exits exactly 0; got:\n${result.output}`);
    assert.match(result.output, /Readiness: strictMode=true, status=awaiting-approval, ready=no/,
      `${attempt} dry-run verdict is identical; got:\n${result.output}`);
    assert.equal(fs.readFileSync(ws.specAbs, 'utf8'), before, `${attempt} dry-run leaves the read-only spec byte-identical`);
  }
  fs.chmodSync(ws.specAbs, 0o644);
  assert.deepEqual(listStateFiles(ws.root), [], 'repeated dry-runs create no run state');
});

// AC7: --force on a new start does not bypass strictMode blocking.
test('00225 AC7: --force does not bypass strictMode blocking on a new start', { timeout: 180000 }, (t) => {
  const ws = makeWorkspace(t, { strictMode: true, status: 'draft' });
  const before = snapshotTree(ws.root);
  const branchesBefore = listBranches(ws.root);
  const result = runStart(ws, { force: true });
  assertStrictAbort(ws, result, 'draft');
  assert.deepEqual(snapshotTree(ws.root), before, '--force strict abort leaves the tree byte-identical');
  assert.deepEqual(listBranches(ws.root), branchesBefore, '--force strict abort creates no branch');
});

// AC7: --allow-archived on a new start does not bypass strictMode blocking.
test('00225 AC7: --allow-archived does not bypass strictMode blocking on a new start', { timeout: 180000 }, (t) => {
  const ws = makeWorkspace(t, { strictMode: true, status: 'awaiting-approval' });
  const before = snapshotTree(ws.root);
  const branchesBefore = listBranches(ws.root);
  const result = runStart(ws, { allowArchived: true });
  assertStrictAbort(ws, result, 'awaiting-approval');
  assert.deepEqual(snapshotTree(ws.root), before, '--allow-archived strict abort leaves the tree byte-identical');
  assert.deepEqual(listBranches(ws.root), branchesBefore, '--allow-archived strict abort creates no branch');
});

// AC7 named consumer (invariant sweep): a batch-delegated new start is
// guarded exactly like a human start; batch delegation never bypasses.
test('00225 AC7 named consumer: batch-delegated strict start is blocked like a human start', { timeout: 180000 }, (t) => {
  const ws = makeWorkspace(t, { strictMode: true, status: 'draft' });
  const before = snapshotTree(ws.root);
  const branchesBefore = listBranches(ws.root);
  const result = runStart(ws, { batchDelegated: true });
  assertStrictAbort(ws, result, 'draft');
  assert.deepEqual(snapshotTree(ws.root), before, 'batch-delegated strict abort leaves the tree byte-identical');
  assert.deepEqual(listBranches(ws.root), branchesBefore, 'batch-delegated strict abort creates no branch');
});

// AC7 sequence (stateful, failure-after-success shape): a legacy run state
// seeded before strictMode existed blocks --new-run reuse of that runId,
// then a plain resume of the same runId skips the guard and runs with the
// header observed exactly draft (guard neither blocks nor rewrites it).
test('00225 AC7 sequence: --new-run on a seeded runId stays blocked, plain resume of it skips the guard', { timeout: 180000 }, (t) => {
  const ws = makeWorkspace(t, { strictMode: true, status: 'draft' });
  const runId = 'run-00225-legacy-resume';
  stateManager.createRunState({
    root: ws.root, specPath: ws.relSpec, slug: 'strict-fixture', runId
  });
  const before = snapshotTree(ws.root);
  const branchesBefore = listBranches(ws.root);

  const guarded = runStart(ws, { runId, newRun: true });
  assert.notEqual(guarded.code, 0, `--new-run must stay strict-blocked; got ${guarded.code}:\n${guarded.output}`);
  assert.match(guarded.output, NOT_READY_PHRASE, `--new-run carries the readiness warning; got:\n${guarded.output}`);
  assert.deepEqual(snapshotTree(ws.root), before, '--new-run blocked attempt leaves the seeded tree byte-identical');
  assert.deepEqual(listBranches(ws.root), branchesBefore, '--new-run blocked attempt creates no branch');
  assert.ok(!fs.existsSync(ws.captureAbs), '--new-run blocked attempt never reaches implementation');

  const resumed = runStart(ws, { runId });
  assert.doesNotMatch(resumed.output, NOT_READY_PHRASE,
    `resume of an existing run state skips the guard; got:\n${resumed.output}`);
  assert.equal(resumed.code, 0, `resumed run proceeds normally; got ${resumed.code}:\n${resumed.output}`);
  assert.equal(fs.readFileSync(ws.captureAbs, 'utf8'), 'draft',
    'resumed implementation observes the header exactly draft (guard skipped, header not rewritten)');
});

// CR-001 regression: `implemented` counts as ready in the strictMode guard,
// while draft/awaiting-approval/abandoned/missing stay blocked.
test('CR-001: evaluateSpecReadiness treats implemented as ready and keeps other non-ready statuses blocked', () => {
  const contentFor = (statusLine) => `---\nslug: strict-fixture\n${statusLine}---\n# Strict Mode Fixture\n`;
  const implemented = sdwRun.evaluateSpecReadiness({ strictMode: true }, contentFor('status: implemented\n'));
  assert.deepEqual(
    { status: implemented.status, ready: implemented.ready, blocked: implemented.blocked },
    { status: 'implemented', ready: true, blocked: false },
    'strictMode reports an implemented spec ready/not blocked');
  for (const [statusLine, label] of [
    ['status: draft\n', 'draft'],
    ['status: awaiting-approval\n', 'awaiting-approval'],
    ['status: abandoned\n', 'abandoned'],
    ['', 'missing']
  ]) {
    const verdict = sdwRun.evaluateSpecReadiness({ strictMode: true }, contentFor(statusLine));
    assert.equal(verdict.ready, false, `${label} stays not-ready under strictMode`);
    assert.equal(verdict.blocked, true, `${label} stays blocked under strictMode`);
  }
  const readyVerdict = sdwRun.evaluateSpecReadiness({ strictMode: true }, contentFor('status: ready-to-implement\n'));
  assert.equal(readyVerdict.ready, true, 'ready-to-implement stays ready under strictMode');
  assert.equal(readyVerdict.blocked, false, 'ready-to-implement stays not blocked under strictMode');
});

test('CR-001 follow-up: evaluateSpecReadiness strips only a matching quote pair from status', () => {
  const contentFor = (statusLine) => `---\nslug: strict-fixture\n${statusLine}---\n# Strict Mode Fixture\n`;
  const matched = sdwRun.evaluateSpecReadiness({ strictMode: true }, contentFor('status: "draft"\n'));
  assert.equal(matched.currentStatus, 'draft', 'matching double quotes strip to the bare status');
  assert.equal(matched.blocked, true, 'matching-quoted draft stays strict-blocked');
  for (const [statusLine, expected] of [
    ['status: "draft\'\n', '"draft\''],
    ['status: \'draft"\n', '\'draft"']
  ]) {
    const mismatched = sdwRun.evaluateSpecReadiness({ strictMode: true }, contentFor(statusLine));
    assert.equal(mismatched.currentStatus, expected,
      `mismatched quotes stay intact as ${expected}, matching sdw-spec readHeaderStatus`);
    assert.equal(mismatched.ready, false, 'mismatched-quoted status is not treated as ready');
    assert.equal(mismatched.blocked, true, 'mismatched-quoted status stays strict-blocked');
    const nonStrict = sdwRun.evaluateSpecReadiness({ strictMode: false }, contentFor(statusLine));
    assert.equal(nonStrict.currentStatus, expected, 'non-strict readiness keeps the mismatched status intact');
  }
});

test('PR #369 follow-up: sibling frontmatter parsers agree on mismatched-quoted statuses', () => {
  const mismatched = '---\nslug: q\nstatus: "draft\'\n---\n# Q\n';
  const matched = '---\nslug: q\nstatus: "draft"\n---\n# Q\n';
  const parsers = [
    ['sdw-spec spec_index', require('../skills/sdw-spec/scripts/spec_index.cjs').parseFrontmatter],
    ['sdw-router', require('../skills/sdw-router/scripts/sdw_router.cjs').parseFrontmatter],
    ['sdw-doctor', require('../skills/sdw-doctor/scripts/sdw_doctor.cjs').parseFrontmatter],
    ['verify-skills', require('../scripts/verify_skills.cjs').parseFrontmatter]
  ];
  for (const [label, parse] of parsers) {
    assert.equal(parse(mismatched).status, '"draft\'', `${label} keeps mismatched quotes intact`);
    assert.equal(parse(matched).status, 'draft', `${label} strips matching quotes`);
  }
  const unsafeSingleFirst = `.replace(/^['"]|['"]$/g, '')`;
  const unsafeDoubleFirst = `.replace(/^["']|["']$/g, '')`;
  for (const rel of [
    'skills/sdw-spec/scripts/spec_index.cjs',
    'skills/sdw-spec/scripts/validate_spec.cjs',
    'skills/sdw-router/scripts/sdw_router.cjs',
    'skills/sdw-doctor/scripts/sdw_doctor.cjs',
    'skills/sdw-batch/scripts/batch_queue.cjs',
    'skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs',
    'skills/sdw-rules/scripts/sdw_rules.cjs',
    'scripts/verify_skills.cjs',
    'scripts/validate_evals.cjs'
  ]) {
    const source = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
    assert.match(source, /function stripMatchingSurroundingQuotes\(value\)/, `${rel} uses the matching-pair quote helper`);
    assert.ok(!source.includes(unsafeSingleFirst), `${rel} has no unsafe single-first quote stripping`);
    assert.ok(!source.includes(unsafeDoubleFirst), `${rel} has no unsafe double-first quote stripping`);
  }
});

// CR-001 regression (integration): a strictMode + implemented start with
// --force is not stopped by the readiness guard; the existing lifecycle
// gates govern the rerun instead.
test('CR-001: strictMode implemented spec with --force is not stopped by the readiness guard', { timeout: 180000 }, (t) => {
  const ws = makeWorkspace(t, { strictMode: true, status: 'implemented' });
  const result = runStart(ws, { force: true });
  assert.doesNotMatch(result.output, NOT_READY_PHRASE,
    `strict implemented --force start must not emit the readiness refusal; got:\n${result.output}`);
  assert.equal(result.code, 0, `strict implemented --force start proceeds; got ${result.code}:\n${result.output}`);
  assert.equal(fs.readFileSync(ws.captureAbs, 'utf8'), 'implemented',
    'implementation observes the header exactly implemented (guard did not block or rewrite it)');
});

// CR-001 regression (integration): --second-pass on an implemented spec is
// governed by the refine lifecycle gate, not blocked by strictMode.
test('CR-001: strictMode implemented spec with --second-pass reaches the refine gate, not the readiness guard', { timeout: 180000 }, (t) => {
  const ws = makeWorkspace(t, { strictMode: true, status: 'implemented' });
  const result = runStart(ws, { refineMode: true });
  assert.doesNotMatch(result.output, NOT_READY_PHRASE,
    `--second-pass must not emit the strictMode readiness refusal; got:\n${result.output}`);
  assert.ok(!fs.existsSync(ws.captureAbs), '--second-pass lifecycle refusal never reaches implementation');
});

// CR-002 regression: advanceSpecToReady is a no-op (ok, no transitions) for
// statuses with no defined transition, and the caller only logs the advance
// message when transitions actually occurred.
test('CR-002: advanceSpecToReady no-op shapes carry no transitions and the advance log is guarded by transitions.length', () => {
  for (const status of ['implemented', 'abandoned', 'ready-to-implement', 'missing', null]) {
    const advanced = sdwRun.advanceSpecToReady('.', 'strict-fixture', status);
    assert.equal(advanced.ok, true, `${status} advance is a no-op ok result`);
    assert.deepEqual(advanced.transitions, [], `${status} advance carries exactly no transitions`);
  }
  const source = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs'), 'utf8');
  assert.match(source,
    /Array\.isArray\(advanced\.transitions\) && advanced\.transitions\.length > 0\) \{[\s\S]{0,200}Advanced spec/,
    'the "Advanced spec" log is emitted only when advanced.transitions is a non-empty array');
});

// CR-002 regression (integration): a non-strict implemented run performs no
// transition and must not claim the spec was advanced to ready-to-implement.
test('CR-002: non-strict implemented run emits no misleading advance log', { timeout: 180000 }, (t) => {
  const ws = makeWorkspace(t, { strictMode: false, status: 'implemented' });
  const result = runStart(ws);
  assert.equal(result.code, 0, `non-strict implemented run proceeds; got ${result.code}:\n${result.output}`);
  assert.doesNotMatch(result.output, /Advanced spec .+ to ready-to-implement/,
    `no-op transition must not log an advance; got:\n${result.output}`);
  assert.equal(fs.readFileSync(ws.captureAbs, 'utf8'), 'implemented',
    'implementation observes the header exactly implemented (no advance occurred)');
});
