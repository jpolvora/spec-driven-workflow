'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');

const SAMPLE_SPEC = `---
slug: sample-judge-timeout-spec
---
# Sample Judge Timeout Spec

Fixture specification for judge timeouts.

## Implementation Plan

## Acceptance Criteria
- AC1: The system shall record run state.
- AC2: The system shall accept a fresh judge verdict.
`;

function setupRepo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-judge-timeout-'));
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.writeFileSync(path.join(specsDir, 'sample-judge-timeout-spec.md'), SAMPLE_SPEC);

  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
  fs.writeFileSync(path.join(root, 'index.cjs'), '// initial base\n');
  execSync('git add .sdw index.cjs', { cwd: root, stdio: 'ignore' });
  execSync('git commit -qm "baseline"', { cwd: root, stdio: 'ignore' });
  return root;
}

function pauseAwaitingJudge(root, judgeTimeoutMs) {
  const implScript = [
    "const fs = require('fs');",
    "fs.appendFileSync('index.cjs', '// implemented\\n');",
    'fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({',
    "  taskId: process.env.SDW_TASK_ID,",
    "  status: 'success',",
    "  acIds: ['AC1', 'AC2'],",
    "  filesChanged: ['index.cjs'],",
    "  tests: [],",
    "  summary: 'implemented index.cjs'",
    '}));'
  ].join(' ');

  const code = sdwRun.cmdRun({
    root,
    specPath: '.sdw/specs/sample-judge-timeout-spec.md',
    scoring: { judgeMode: 'subagent', judgeTimeoutMs },
    skipReview: true,
    skipPr: true,
    implementation: {
      mode: 'command',
      segregateTests: false,
      command: `node -e "${implScript.replace(/"/g, '\\"')}"`
    }
  });
  assert.equal(code, 5, 'the run pauses awaiting a judge verdict');
  const state = stateManager.findLatestRunState(root);
  assert.equal(state.steps[5].status, 'awaiting_judgment');
  assert.equal(state.steps[5].output.judgeResolution, 'subagent');
  assert.ok(state.steps[5].output.dispatchedAt, 'the judge dispatch timestamp is recorded');
  return state;
}

function writeVerdict(root) {
  const file = path.join(root, 'verdict.json');
  fs.writeFileSync(
    file,
    JSON.stringify({
      score: 10,
      verdicts: [
        { id: 'AC1', verdict: 'verified', evidence: 'index.cjs:1' },
        { id: 'AC2', verdict: 'verified', evidence: 'index.cjs:2' }
      ]
    })
  );
  return 'verdict.json';
}

function stateText(root, runId) {
  return JSON.stringify(stateManager.loadRunState(root, runId));
}

// --- 00087 AC7: a verdict newer than the dispatch is accepted despite elapsed time ---

test('00087-AC7: score submit accepts a fresh verdict after the judge timeout elapsed', () => {
  const root = setupRepo();
  try {
    const state = pauseAwaitingJudge(root, 1000);

    // The wall clock says the judge waited past the timeout, but the verdict
    // artifact is newer than the dispatch, so it belongs to this dispatch.
    state.steps[5].output.dispatchedAt = new Date(Date.now() - 5000).toISOString();
    stateManager.saveRunState(root, state);

    const verdictPath = writeVerdict(root);
    const exitCode = sdwRun.cmdScoreSubmit({
      root,
      runId: state.runId,
      verdictPath,
      scoring: { judgeTimeoutMs: 1000 }
    });

    assert.equal(exitCode, 0, 'a verdict newer than the dispatch is accepted');
    const finalState = stateManager.loadRunState(root, state.runId);
    assert.equal(finalState.score, 10, 'the fresh verdict score is applied');
    assert.equal(finalState.steps[5].status, 'judged', 'step 5 is judged');
    assert.notEqual(finalState.steps[5].output.judgeTimedOut, true, 'the fresh verdict is not treated as a timeout');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// --- 00087 AC8: a missing or stale verdict fails closed and records the timeout ---

test('00087-AC8: score submit fails closed when the verdict file is missing', () => {
  const root = setupRepo();
  try {
    const state = pauseAwaitingJudge(root, 1000);
    state.steps[5].output.dispatchedAt = new Date(Date.now() - 5000).toISOString();
    stateManager.saveRunState(root, state);

    const exitCode = sdwRun.cmdScoreSubmit({
      root,
      runId: state.runId,
      verdictPath: 'missing-verdict.json',
      scoring: { judgeTimeoutMs: 1000 }
    });

    assert.notEqual(exitCode, 0, 'a missing verdict fails closed');
    const finalState = stateManager.loadRunState(root, state.runId);
    assert.equal(finalState.score, 0, 'the missing verdict scores 0');
    assert.equal(finalState.steps[5].status, 'reimplementation_needed', 'the run needs reimplementation');
    assert.equal(finalState.steps[5].output.judgeTimedOut, true, 'the timeout is recorded');
    assert.match(stateText(root, state.runId), /timed out/i, 'the timeout reason is recorded');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00087-AC8: score submit fails closed when the verdict predates the dispatch', () => {
  const root = setupRepo();
  try {
    const state = pauseAwaitingJudge(root, 1000);

    // The verdict exists and the wall clock is still inside the timeout, but the
    // verdict artifact is older than the current dispatch, so it is stale.
    const verdictPath = writeVerdict(root);
    const dispatchedMs = new Date(state.steps[5].output.dispatchedAt).getTime();
    const staleTime = new Date(dispatchedMs - 60000);
    fs.utimesSync(path.join(root, verdictPath), staleTime, staleTime);

    const exitCode = sdwRun.cmdScoreSubmit({
      root,
      runId: state.runId,
      verdictPath,
      scoring: { judgeTimeoutMs: 600000 }
    });

    assert.notEqual(exitCode, 0, 'a stale verdict fails closed');
    const finalState = stateManager.loadRunState(root, state.runId);
    assert.equal(finalState.score, 0, 'the stale verdict scores 0');
    assert.equal(finalState.steps[5].status, 'reimplementation_needed', 'the run needs reimplementation');
    assert.equal(finalState.steps[5].output.judgeTimedOut, true, 'the timeout is recorded');
    assert.match(stateText(root, state.runId), /timed out|older than|stale/i, 'the timeout reason is recorded');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
