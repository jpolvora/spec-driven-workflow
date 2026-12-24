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
