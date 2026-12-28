'use strict';

// Spec 00501 conformance tests (Task 3: AC6, AC7, NS1, NS2, NS3, INV4, INV5).
// Change-scoped conformance suite under tests/conformance/{specSlug}/ because
// the top-level product suite is at the 1,938-call corpus ceiling (spec 00434)
// and these assertions pin the spec-00501 dual-table contract references.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const stateManager = require('../../../skills/sdw-run/scripts/state_manager.cjs');

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const RUN_TABLE_REL = 'skills/sdw-run/references/status_table.md';
const BATCH_TABLE_REL = 'skills/sdw-batch/references/status_table.md';
const RUN_TABLE_PATH = path.join(REPO_ROOT, ...RUN_TABLE_REL.split('/'));
const BATCH_TABLE_PATH = path.join(REPO_ROOT, ...BATCH_TABLE_REL.split('/'));
const CONFIG_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');
const BATCH_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-batch', 'scripts', 'sdw_batch.cjs');
const RUN_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs');

const TABLE2_HEADER =
  '| Step / item | Status | Role | Agent / harness CLI | Model (effort) | Started (UTC) | Ended / last event (UTC) | Elapsed |';
const TABLE1_HEADER =
  '| # | Spec | Status | Step | Mode | PR | Agent / role | LLM (effort) | Started (UTC) | Elapsed |';

const VERBATIM_STATUSES = [
  'pending',
  'awaiting_implementation',
  'awaiting_judgment',
  'awaiting_merge',
  'running',
  'blocked',
  'completed',
  'skipped',
  'failed',
];

const EXPECTED_ROLE_STEP_MAP = {
  refine: /refine[^\n]{0,40}Step\s*2/i,
  test: /test[^\n]{0,40}Step\s*4/i,
  implement: /implement[^\n]{0,40}Step\s*4/i,
  judge: /judge[^\n]{0,40}Step\s*5/i,
  reviewer: /reviewer[^\n]{0,40}Step\s*7/i,
  fixer: /fixer[^\n]{0,40}Step\s*7/i,
  ship: /ship[^\n]{0,40}Step\s*8/i,
  retro: /retro[^\n]{0,40}retro\s+follow-up/i,
};

const ROOT_DOC_TOKENS = [
  'sdw-run-status-table.md',
  'AGENTS.md',
  'GLOSSARY.md',
  'FEATURES.md',
  'README.md',
];

const ABS_OS_PATH_RE = /(?:^|[\s`"'(])(?:\/(?:home|Users|tmp|var|opt|usr)\/[^\s`"')]+|[A-Za-z]:\\[^\s`"')]+)/g;

function cleanEnv() {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return env;
}

function readContract(filePath, relPath) {
  assert.equal(
    fs.existsSync(filePath),
    true,
    `${relPath} must exist before status table contract assertions can pass`
  );
  return fs.readFileSync(filePath, 'utf8');
}

function runNode(scriptPath, args) {
  return spawnSync(process.execPath, [scriptPath, ...args], {
    cwd: REPO_ROOT,
    env: cleanEnv(),
    encoding: 'utf8',
  });
}

function readEffectiveRoles() {
  const res = runNode(CONFIG_SCRIPT, ['check', '--root', REPO_ROOT, '--json']);
  assert.equal(res.status, 0, `sdw_config check failed: ${res.stderr}`);
  const parsed = JSON.parse(res.stdout);
  assert.ok(parsed && parsed.llmConfig && typeof parsed.llmConfig === 'object', 'llmConfig must be present');
  return Object.keys(parsed.llmConfig).sort();
}

test('AC6 / NS3: Run Progress & Model Table requires No active batch / run row plus all eight effective role rows', () => {
  const doc = readContract(RUN_TABLE_PATH, RUN_TABLE_REL);

  assert.ok(
    doc.includes(TABLE2_HEADER),
    `Table 2 must declare exact 8-column header: ${TABLE2_HEADER}`
  );
  assert.match(
    doc,
    /As of <UTC timestamp> \(activeProfile: <profile>, enableMultiAgent: <bool>, preflight: <ok>\/<n> roles\)\./,
    'Table 2 must define the exact first-line summary format'
  );
  assert.ok(
    doc.includes('No active batch / run'),
    'Table 2 must require emitting exact row label "No active batch / run" when inactive (AC6/NS3)'
  );
  assert.match(
    doc,
    /(?:still emit|must emit|always emit|not skip|never skip)[^\n]{0,120}No active batch \/ run/i,
    'Table 2 must forbid skipping the table or returning an empty response when inactive (NS3)'
  );
  assert.match(
    doc,
    /No active batch \/ run[^\n]*\n?[^\n]{0,160}effective role configuration rows|effective role configuration rows/i,
    'Table 2 must require listing the effective role configuration rows after "No active batch / run" (AC6/NS3)'
  );
});

test('INV4 (AC2, AC6): all eight effective roles from sdw-config check map exactly once across Table 2', () => {
  const roles = readEffectiveRoles();
  assert.deepEqual(roles, Object.keys(EXPECTED_ROLE_STEP_MAP).sort(), 'producer sdw-config must emit the 8 canonical roles');

  const doc = readContract(RUN_TABLE_PATH, RUN_TABLE_REL);
  for (const role of roles) {
    assert.match(
      doc,
      EXPECTED_ROLE_STEP_MAP[role],
      `Table 2 must map configured role "${role}" to its assigned step/follow-up (INV4)`
    );
  }
  assert.ok(
    doc.includes('Follow-up / unassigned (<role>)'),
    'Table 2 must define trailing "Follow-up / unassigned (<role>)" label for unbound roles (INV4)'
  );
  assert.match(
    doc,
    /all eight configured roles appear exactly once/i,
    'Table 2 must require all eight configured roles to appear exactly once (INV4)'
  );
});

test('AC7: both status table contracts preserve verbatim statuses, UTC timestamps, human-readable durations, and optional Blocker cause -> fix: line', () => {
  const runDoc = readContract(RUN_TABLE_PATH, RUN_TABLE_REL);
  const batchDoc = readContract(BATCH_TABLE_PATH, BATCH_TABLE_REL);

  assert.ok(batchDoc.includes(TABLE1_HEADER), `Table 1 must declare exact 10-column header: ${TABLE1_HEADER}`);
  assert.ok(
    batchDoc.includes('../../sdw-run/references/status_table.md'),
    'Table 1 must delegate Table 2 to ../../sdw-run/references/status_table.md instead of duplicating it'
  );

  for (const [label, doc] of [[RUN_TABLE_REL, runDoc], [BATCH_TABLE_REL, batchDoc]]) {
    for (const status of VERBATIM_STATUSES) {
      assert.ok(
        doc.includes(`\`${status}\``),
        `${label} must list verbatim status \`${status}\` (AC7)`
      );
    }
    assert.ok(
      doc.includes('YYYY-MM-DD HH:MMZ'),
      `${label} must specify UTC timestamp format YYYY-MM-DD HH:MMZ (AC7)`
    );
    assert.match(doc, /human-readabl/i, `${label} must require human-readable durations (AC7)`);
    assert.match(doc, /\b\d+ms\b/, `${label} must illustrate millisecond duration format (AC7)`);
    assert.match(doc, /\b\d+(?:\.\d+)?s\b/, `${label} must illustrate second duration format (AC7)`);
    assert.match(doc, /\b\d+m\d{2}s\b/, `${label} must illustrate minute/second duration format (AC7)`);
  }

  assert.ok(
    runDoc.includes('YYYY-MM-DDTHH:MM:SSZ'),
    'Table 2 must specify step-precision UTC timestamp format YYYY-MM-DDTHH:MM:SSZ (AC7)'
  );
  assert.match(
    runDoc,
    /heartbeat|last event/i,
    'Table 2 must require heartbeat or last event for a still-running step/worker (AC7)'
  );
  assert.match(
    runDoc,
    /elapsed[- ]as[- ]of/i,
    'Table 2 must mark running durations as elapsed-as-of a stated timestamp (AC7)'
  );
  for (const footerLabel of ['`Status:`', '`Blocker cause -> fix:`', '`Next:`']) {
    assert.ok(
      runDoc.includes(footerLabel),
      `Table 2 footer contract must include ${footerLabel} (AC7)`
    );
  }
  assert.match(
    runDoc,
    /Blocker cause -> fix:[\s\S]{0,160}only when a gate or dispatch failed[\s\S]{0,120}omit otherwise/i,
    'Table 2 must mark Blocker cause -> fix: optional (only on failure, omitted otherwise) (AC7)'
  );
});

test('NS1 (AC2, AC7): evidence failure or missing state file emits exact "-" fallback and one-line gap note without inferring', () => {
  const doc = readContract(RUN_TABLE_PATH, RUN_TABLE_REL);

  const requiredEvidence = [
    'node skills/sdw-batch/scripts/sdw_batch.cjs status',
    'node skills/sdw-run/scripts/sdw_run.cjs status --run-id <runId> --root .',
    '.sdw/state/<runId>.state.json',
    'node skills/sdw-run/scripts/sdw_runner.cjs status --json',
    'node skills/sdw-config/scripts/sdw_config.cjs check --root . --json',
    'node skills/sdw-run/scripts/sdw_runner.cjs preflight --root . --json',
  ];
  let prevIdx = -1;
  for (const needle of requiredEvidence) {
    const idx = doc.indexOf(needle);
    assert.ok(idx > prevIdx, `Table 2 evidence collection must list "${needle}" in order (NS1)`);
    prevIdx = idx;
  }

  assert.match(
    doc,
    /fails or a file is missing[^\n]{0,80}`-`|emit `-`[^\n]{0,80}(?:gap|missing|fail)/i,
    'Table 2 must pin exact fallback cell value `-` when an evidence command fails or a state file is missing (NS1)'
  );
  assert.match(doc, /one line/i, 'Table 2 must require noting the evidence gap in one line (NS1)');
  assert.match(
    doc,
    /(?:never|must not|do not)\s+infer/i,
    'Table 2 must explicitly forbid inferring missing values (NS1)'
  );
});

test('NS2 (AC7): worker finished with task finish blocked by gate must not report simply completed', () => {
  const doc = readContract(RUN_TABLE_PATH, RUN_TABLE_REL);

  assert.match(
    doc,
    /worker finished but `task finish` is blocked by a gate/i,
    'Table 2 must explicitly cover the finished-worker / blocked task finish case (NS2)'
  );
  assert.match(
    doc,
    /blocked gate explicitly|state that explicitly in the status cell/i,
    'Table 2 must require stating the blocked gate explicitly in the status cell (NS2)'
  );
  assert.match(
    doc,
    /must not[^\n]{0,80}`completed`|not report the step as simply `completed`|instead of[^\n]{0,40}`completed`/i,
    'Table 2 must forbid reporting a gate-blocked step as simply completed (NS2)'
  );
  assert.match(
    doc,
    /Blocker cause -> fix:/,
    'Table 2 must require emitting Blocker cause -> fix: when task finish is blocked by a gate (NS2)'
  );
});

test('INV5 (AC3, AC7): neither status table contract permits absolute OS paths or references repository-root docs', () => {
  const runDoc = readContract(RUN_TABLE_PATH, RUN_TABLE_REL);
  const batchDoc = readContract(BATCH_TABLE_PATH, BATCH_TABLE_REL);

  assert.ok(
    runDoc.includes('<agent> / <binary>'),
    'Table 2 must specify "<agent> / <binary>" for Agent / harness CLI (INV5)'
  );
  assert.match(
    runDoc,
    /no absolute OS paths|do not include machine-specific absolute binary paths/i,
    'Table 2 must prohibit absolute OS/binary paths (INV5)'
  );
  for (const token of ['{projectRoot}', '{stateDir}', '{runId}']) {
    assert.ok(runDoc.includes(token), `Table 2 must use portable token ${token} (INV5)`);
  }

  for (const [label, doc] of [[RUN_TABLE_REL, runDoc], [BATCH_TABLE_REL, batchDoc]]) {
    const absHits = [...doc.matchAll(ABS_OS_PATH_RE)].map((m) => m[0].trim());
    assert.deepEqual(absHits, [], `${label} must not contain absolute OS paths (INV5): ${absHits.join(', ')}`);
    for (const rootDoc of ROOT_DOC_TOKENS) {
      assert.equal(
        doc.includes(rootDoc),
        false,
        `${label} must not reference repository-root file "${rootDoc}" (one-way self-containment)`
      );
    }
    assert.match(
      doc,
      /read-only/i,
      `${label} must explicitly state the read-only guarantee`
    );
  }
});

test('producer/consumer sequence: no-active fallback, repeated read-only blocked-gate queries, and failure-after-completion preservation', (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00501-ac6-ac7-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

  // 1. Empty workspace exact fallback values (AC6 / NS3 producer surface).
  const batchEmpty = runNode(BATCH_SCRIPT, ['status', '--root', tmp]);
  assert.equal(batchEmpty.status, 0);
  assert.equal(
    batchEmpty.stdout.trim(),
    'No batch running\nStart one with: sdw-batch run <specPath...>'
  );
  const runEmpty = runNode(RUN_SCRIPT, ['status', '--root', tmp]);
  assert.equal(runEmpty.status, 1);
  assert.equal(runEmpty.stderr.trim(), 'No run state files found.');

  // 2. Blocked gate state queried repeatedly remains read-only and preserves status.
  const state = stateManager.createRunState({
    root: tmp,
    specPath: '.sdw/specs/sample.md',
    slug: 'sample',
    baseCommit: 'abc1234',
  });
  state.status = 'paused';
  state.currentStep = 4;
  state.blockedGate = 'securityGate';
  state.steps[1].status = 'completed';
  state.steps[2].status = 'completed';
  state.steps[3].status = 'completed';
  state.steps[4].status = 'blocked';
  state.steps[4].startedAt = '2026-12-27T10:00:00.000Z';
  state.steps[4].error = 'secret scan failed';
  state.updatedAt = '2026-12-27T10:05:00.000Z';
  const statePath = stateManager.getStateFilePath(tmp, state.runId);
  fs.writeFileSync(statePath, JSON.stringify(state, null, 2) + '\n', 'utf8');
  const mtimeBefore = fs.statSync(statePath).mtimeMs;
  const contentBefore = fs.readFileSync(statePath, 'utf8');

  const q1 = runNode(RUN_SCRIPT, ['status', '--run-id', state.runId, '--root', tmp]);
  const q2 = runNode(RUN_SCRIPT, ['status', '--run-id', state.runId, '--root', tmp]);
  assert.equal(q1.status, 0);
  assert.equal(q2.status, 0);
  assert.equal(q1.stdout, q2.stdout, 'repeated status queries must produce identical output');
  assert.match(q1.stdout, /Status:\s+paused/);
  assert.match(q1.stdout, /\[Step 4\] \[WAIT\] implementation:\s+blocked/);
  assert.equal(fs.readFileSync(statePath, 'utf8'), contentBefore, 'status query must not mutate blocked run state');
  assert.equal(fs.statSync(statePath).mtimeMs, mtimeBefore, 'status query must not modify state file mtime');

  // 3. Failure recorded after completion (failure-after-success) is NOT superseded to completed.
  const postFailState = stateManager.createRunState({
    root: tmp,
    specPath: '.sdw/specs/post-fail.md',
    slug: 'post-fail',
    baseCommit: 'def5678',
  });
  for (let i = 1; i <= 8; i += 1) {
    postFailState.steps[i].status = 'completed';
    postFailState.steps[i].startedAt = `2026-12-27T10:0${i - 1}:00.000Z`;
    postFailState.steps[i].completedAt = `2026-12-27T10:0${i - 1}:30.000Z`;
  }
  postFailState.status = 'failed';
  postFailState.currentStep = 8;
  postFailState.updatedAt = '2026-12-27T10:09:00.000Z';
  postFailState.errors = [
    {
      step: 8,
      stepFailure: true,
      error: 'push rejected after step completedAt',
      timestamp: '2026-12-27T10:08:45.000Z',
    },
  ];
  const postFailPath = stateManager.getStateFilePath(tmp, postFailState.runId);
  fs.writeFileSync(postFailPath, JSON.stringify(postFailState, null, 2) + '\n', 'utf8');

  const q3 = runNode(RUN_SCRIPT, ['status', '--run-id', postFailState.runId, '--root', tmp]);
  assert.equal(q3.status, 0);
  const reloaded = JSON.parse(fs.readFileSync(postFailPath, 'utf8'));
  assert.equal(reloaded.status, 'completed', 'reconcileCompletedState reconciles terminal status to completed');
  assert.equal(reloaded.errors.length, 1, 'stepFailure after completedAt must not be superseded');
  assert.equal(reloaded.errors[0].error, 'push rejected after step completedAt');
  assert.equal(reloaded.updatedAt, '2026-12-27T10:09:00.000Z', 'status must preserve updatedAt');
});
