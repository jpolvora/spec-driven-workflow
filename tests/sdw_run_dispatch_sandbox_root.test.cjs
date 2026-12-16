'use strict';

// Spec 00094 (task-2-test): follow-up commands emitted in evaluator
// envelopes and printed instructions must carry `--root "<clonePath>"`
// while a run executes in a sandbox clone (AC5), omit it otherwise
// (AC6), and printed dispatch lines must be omitted (never fabricated)
// when the harness payload carries no model or no command (AC7).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');
const harnessAdapters = require('../skills/sdw-run/scripts/harness_adapters.cjs');
const { installJudgeEnv, clearJudgeEnv } = require('./fixtures/judge_env.cjs');

function norm(p) {
  return String(p).replace(/\\/g, '/');
}

function rootFlag(root) {
  return `--root "${norm(root)}"`;
}

function captureConsole(fn) {
  const lines = [];
  const orig = { log: console.log, warn: console.warn, error: console.error };
  const sink = (...args) => lines.push(args.map(String).join(' '));
  console.log = sink;
  console.warn = sink;
  console.error = sink;
  try {
    const result = fn();
    return { result, output: lines.join('\n') };
  } finally {
    console.log = orig.log;
    console.warn = orig.warn;
    console.error = orig.error;
  }
}

// The sandbox single source of truth is the marker file readMarker()
// checks: <root>/.sdw/sandbox/.sandbox-marker.json with a runId.
function writeSandboxMarker(root, runId = 'run-94-sbx') {
  const dir = path.join(root, '.sdw', 'sandbox');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, '.sandbox-marker.json'), JSON.stringify({
    runId,
    branch: `sdw-sandbox/${runId}`,
    sourceRoot: root
  }, null, 2), 'utf8');
}

// Printed follow-up instruction lines, excluding the envelope JSON
// payload lines (which carry the same command under a JSON key).
function followUpLines(output, needle) {
  return output.split(/\r?\n/).filter(line =>
    line.includes(needle) && !line.includes('"submitCommand"') && !line.includes('"finishCommand"'));
}

function assertRootOnPrintedFollowUp(output, needle, root) {
  const lines = followUpLines(output, needle);
  assert.ok(lines.length > 0, `Printed output must contain a "${needle}" instruction:\n${output}`);
  assert.ok(
    lines.some(line => line.includes(rootFlag(root))),
    `Printed "${needle}" instruction must include ${rootFlag(root)}:\n${lines.join('\n')}`
  );
}

function assertNoRootOnPrintedFollowUp(output, needle) {
  const lines = followUpLines(output, needle);
  assert.ok(lines.length > 0, `Printed output must contain a "${needle}" instruction:\n${output}`);
  assert.ok(
    lines.every(line => !line.includes('--root')),
    `Printed "${needle}" instruction must omit --root outside a sandbox:\n${lines.join('\n')}`
  );
}

function setupWorkspace(configOverride = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-94-sbx-'));
  const sdwDir = path.join(tmpDir, '.sdw');
  fs.mkdirSync(sdwDir, { recursive: true });
  const config = {
    specsDir: '{projectRoot}/.sdw/specs',
    stateDir: '{projectRoot}/.sdw/state',
    ...configOverride
  };
  fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify(config, null, 2), 'utf8');
  return { tmpDir, sdwDir };
}

const SCORE_SPEC = `---
slug: score-spec
---
# Score Spec

Fixture specification for score processing.

## Implementation Plan

## Acceptance Criteria
- AC1: The system shall record a run state file.
- AC2: The system shall resume from that file.
`;

function setupGitRepo({ specRel, specBody, config, sandbox = false }) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-94-sbx-repo-'));
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.writeFileSync(path.join(root, specRel), specBody);
  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
  fs.writeFileSync(path.join(root, 'app.cjs'), '// baseline\n');
  execSync('git add .sdw app.cjs', { cwd: root, stdio: 'ignore' });
  execSync('git commit -qm "baseline"', { cwd: root, stdio: 'ignore' });
  if (config) {
    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify(config, null, 2), 'utf8');
  }
  if (sandbox) writeSandboxMarker(root);
  return root;
}

// Command-mode implementer (mirrors sdw_run_scoring.test.cjs): runs unattended.
function commandImplOptions() {
  const script = [
    "const fs = require('fs');",
    "fs.appendFileSync('app.cjs', '// implemented\\n');",
    'fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({',
    "  taskId: process.env.SDW_TASK_ID,",
    "  status: 'success',",
    "  acIds: ['AC1', 'AC2'],",
    "  filesChanged: ['app.cjs'],",
    "  tests: [],",
    "  summary: 'implemented app.cjs'",
    '}));'
  ].join(' ');
  return {
    implementation: {
      mode: 'command',
      segregateTests: false,
      command: `node -e "${script.replace(/"/g, '\\"')}"`
    }
  };
}

function withJudgeEnv(previous) {
  if (previous) process.env.SDW_JUDGE_COMMAND = previous;
  else clearJudgeEnv();
}

// ---------------------------------------------------------------------------
// AC5/AC6: evaluator envelope commands (unit level)
// ---------------------------------------------------------------------------

test('00094 AC5: judge envelope score submit command includes --root in a sandbox clone', () => {
  const ws = setupWorkspace();
  try {
    writeSandboxMarker(ws.tmpDir);
    const envelope = scoreEvaluator.buildJudgeEnvelope({
      slug: 'score-spec',
      runId: 'run-94-sbx',
      targetRoot: ws.tmpDir,
      acs: [{ id: 'AC1', text: 'records state' }],
      judge: { model: 'judge-model-94x', effort: 'high' },
      skillsRoot: 'skills'
    });
    assert.ok(
      envelope.submitCommand.includes(rootFlag(ws.tmpDir)),
      `Judge submitCommand must include ${rootFlag(ws.tmpDir)}:\n${envelope.submitCommand}`
    );
  } finally {
    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
  }
});

test('00094 AC6: judge envelope score submit command omits --root outside a sandbox', () => {
  const ws = setupWorkspace();
  try {
    const envelope = scoreEvaluator.buildJudgeEnvelope({
      slug: 'score-spec',
      runId: 'run-94-plain',
      targetRoot: ws.tmpDir,
      acs: [{ id: 'AC1', text: 'records state' }],
      judge: { model: 'judge-model-94x', effort: 'high' },
      skillsRoot: 'skills'
    });
    assert.ok(envelope.submitCommand.includes('score submit'), 'Envelopes still shows the score submit command');
    assert.ok(
      !envelope.submitCommand.includes('--root'),
      `Judge submitCommand must omit --root outside a sandbox:\n${envelope.submitCommand}`
    );
  } finally {
    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
  }
});

test('00094 AC5: reviewer envelope review submit command includes --root in a sandbox clone', () => {
  const ws = setupWorkspace();
  try {
    writeSandboxMarker(ws.tmpDir);
    const envelope = reviewEvaluator.buildReviewerEnvelope({
      slug: 'score-spec',
      runId: 'run-94-sbx',
      targetRoot: ws.tmpDir,
      skillsRoot: 'skills',
      reviewConfig: { mode: 'subagent', maxIterations: 5, model: 'reviewer-model-94x', effort: 'medium' },
      iteration: 1,
      config: { llmConfig: { reviewer: { model: 'reviewer-model-94x', effort: 'medium' } } }
    });
    assert.ok(
      envelope.submitCommand.includes(rootFlag(ws.tmpDir)),
      `Reviewer submitCommand must include ${rootFlag(ws.tmpDir)}:\n${envelope.submitCommand}`
    );
  } finally {
    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
  }
});

test('00094 AC6: reviewer envelope review submit command omits --root outside a sandbox', () => {
  const ws = setupWorkspace();
  try {
    const envelope = reviewEvaluator.buildReviewerEnvelope({
      slug: 'score-spec',
      runId: 'run-94-plain',
      targetRoot: ws.tmpDir,
      skillsRoot: 'skills',
      reviewConfig: { mode: 'subagent', maxIterations: 5, model: 'reviewer-model-94x', effort: 'medium' },
      iteration: 1,
      config: { llmConfig: { reviewer: { model: 'reviewer-model-94x', effort: 'medium' } } }
    });
    assert.ok(envelope.submitCommand.includes('review submit'), 'Envelope still shows the review submit command');
    assert.ok(
      !envelope.submitCommand.includes('--root'),
      `Reviewer submitCommand must omit --root outside a sandbox:\n${envelope.submitCommand}`
    );
  } finally {
    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
  }
});

test('00094 AC5: fixer envelope review fix-finish command includes --root in a sandbox clone', () => {
  const ws = setupWorkspace();
  try {
    writeSandboxMarker(ws.tmpDir);
    const envelope = reviewEvaluator.buildFixerEnvelope({
      slug: 'score-spec',
      runId: 'run-94-sbx',
      targetRoot: ws.tmpDir,
      skillsRoot: 'skills',
      iteration: 1,
      findings: [{ id: 'F1', defectClass: 'bug', file: 'app.cjs', line: 1, evidence: 'broken', otherLocations: [], severity: 'critical' }],
      config: { llmConfig: { fixer: { model: 'fixer-model-94x', effort: 'low' } } }
    });
    assert.ok(
      envelope.finishCommand.includes(rootFlag(ws.tmpDir)),
      `Fixer finishCommand must include ${rootFlag(ws.tmpDir)}:\n${envelope.finishCommand}`
    );
  } finally {
    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
  }
});

test('00094 AC6: fixer envelope review fix-finish command omits --root outside a sandbox', () => {
  const ws = setupWorkspace();
  try {
    const envelope = reviewEvaluator.buildFixerEnvelope({
      slug: 'score-spec',
      runId: 'run-94-plain',
      targetRoot: ws.tmpDir,
      skillsRoot: 'skills',
      iteration: 1,
      findings: [{ id: 'F1', defectClass: 'bug', file: 'app.cjs', line: 1, evidence: 'broken', otherLocations: [], severity: 'critical' }],
      config: { llmConfig: { fixer: { model: 'fixer-model-94x', effort: 'low' } } }
    });
    assert.ok(envelope.finishCommand.includes('review fix-finish'), 'Envelope still shows the fix-finish command');
    assert.ok(
      !envelope.finishCommand.includes('--root'),
      `Fixer finishCommand must omit --root outside a sandbox:\n${envelope.finishCommand}`
    );
  } finally {
    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// AC5/AC6: printed follow-up instructions and persisted envelopes (workflow)
// ---------------------------------------------------------------------------

function runJudgePause(root) {
  const previous = process.env.SDW_JUDGE_COMMAND;
  try {
    clearJudgeEnv();
    return captureConsole(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/score-spec.md',
      skipReview: true,
      skipPr: true,
      ...commandImplOptions()
    }));
  } finally {
    withJudgeEnv(previous);
  }
}

test('00094 AC5: printed score submit instruction and judge envelope include --root in a sandbox clone', () => {
  const root = setupGitRepo({
    specRel: '.sdw/specs/score-spec.md',
    specBody: SCORE_SPEC,
    config: { llmConfig: { judge: { model: 'judge-model-94x', effort: 'high' } } },
    sandbox: true
  });
  try {
    const { result: code, output } = runJudgePause(root);
    assert.equal(code, 5, `Run pauses awaiting judgment:\n${output}`);
    assertRootOnPrintedFollowUp(output, 'score submit', root);

    const state = stateManager.findLatestRunState(root);
    const envelope = state.steps[5].output.envelope;
    assert.ok(envelope, 'Persisted step 5 output must carry the judge envelope');
    assert.ok(
      envelope.submitCommand.includes(rootFlag(root)),
      `Persisted judge submitCommand must include ${rootFlag(root)}:\n${envelope.submitCommand}`
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00094 AC6: printed score submit instruction and judge envelope omit --root outside a sandbox', () => {
  const root = setupGitRepo({
    specRel: '.sdw/specs/score-spec.md',
    specBody: SCORE_SPEC,
    config: { llmConfig: { judge: { model: 'judge-model-94x', effort: 'high' } } }
  });
  try {
    const { result: code, output } = runJudgePause(root);
    assert.equal(code, 5, `Run pauses awaiting judgment:\n${output}`);
    assertNoRootOnPrintedFollowUp(output, 'score submit');

    const state = stateManager.findLatestRunState(root);
    const envelope = state.steps[5].output.envelope;
    assert.ok(envelope, 'Persisted step 5 output must carry the judge envelope');
    assert.ok(
      !envelope.submitCommand.includes('--root'),
      `Persisted judge submitCommand must omit --root:\n${envelope.submitCommand}`
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

function runReviewPause(root) {
  const previous = process.env.SDW_JUDGE_COMMAND;
  try {
    installJudgeEnv();
    return captureConsole(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/score-spec.md',
      skipReview: false,
      skipPr: true,
      ...commandImplOptions()
    }));
  } finally {
    withJudgeEnv(previous);
  }
}

test('00094 AC5: printed review submit instruction and reviewer envelope include --root in a sandbox clone', () => {
  const root = setupGitRepo({
    specRel: '.sdw/specs/score-spec.md',
    specBody: SCORE_SPEC,
    config: { llmConfig: { reviewer: { model: 'reviewer-model-94x', effort: 'medium' } } },
    sandbox: true
  });
  try {
    const { result: code, output } = runReviewPause(root);
    assert.equal(code, 5, `Run pauses awaiting review:\n${output}`);
    assertRootOnPrintedFollowUp(output, 'review submit', root);

    const state = stateManager.findLatestRunState(root);
    const envelope = state.steps[7].output.envelope;
    assert.ok(envelope, 'Persisted step 7 output must carry the reviewer envelope');
    assert.ok(
      envelope.submitCommand.includes(rootFlag(root)),
      `Persisted reviewer submitCommand must include ${rootFlag(root)}:\n${envelope.submitCommand}`
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00094 AC6: printed review submit instruction and reviewer envelope omit --root outside a sandbox', () => {
  const root = setupGitRepo({
    specRel: '.sdw/specs/score-spec.md',
    specBody: SCORE_SPEC,
    config: { llmConfig: { reviewer: { model: 'reviewer-model-94x', effort: 'medium' } } }
  });
  try {
    const { result: code, output } = runReviewPause(root);
    assert.equal(code, 5, `Run pauses awaiting review:\n${output}`);
    assertNoRootOnPrintedFollowUp(output, 'review submit');

    const state = stateManager.findLatestRunState(root);
    const envelope = state.steps[7].output.envelope;
    assert.ok(envelope, 'Persisted step 7 output must carry the reviewer envelope');
    assert.ok(
      !envelope.submitCommand.includes('--root'),
      `Persisted reviewer submitCommand must omit --root:\n${envelope.submitCommand}`
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

function runFixerDispatch(root) {
  const runId = 'run-94-fixer';
  const stateDir = path.join(root, '.sdw', 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  const state = {
    runId,
    specSlug: 'fixer-spec',
    specPath: '.sdw/specs/fixer-spec.md',
    status: 'in_progress',
    steps: {
      7: {
        name: 'code_review',
        status: 'awaiting_review',
        output: {
          codeReview: {
            mode: 'subagent',
            round: 1,
            maxIterations: 5,
            status: 'awaiting_review',
            rounds: []
          }
        }
      }
    }
  };
  fs.writeFileSync(path.join(stateDir, `${runId}.state.json`), JSON.stringify(state, null, 2), 'utf8');

  const reportPath = path.join(root, 'report.json');
  fs.writeFileSync(reportPath, JSON.stringify({
    passed: false,
    blockingCount: 1,
    findings: [{
      id: 'F1',
      defectClass: 'bug',
      file: 'app.cjs',
      line: 1,
      evidence: 'broken behaviour',
      otherLocations: [],
      severity: 'critical'
    }]
  }, null, 2), 'utf8');

  return captureConsole(() => sdwRun.cmdReviewSubmit({ root, runId, reportPath }));
}

test('00094 AC5: printed review fix-finish instruction and fixer envelope include --root in a sandbox clone', () => {
  const ws = setupWorkspace({
    llmConfig: { fixer: { model: 'fixer-model-94x', effort: 'low' } }
  });
  try {
    writeSandboxMarker(ws.tmpDir);
    const { result: code, output } = runFixerDispatch(ws.tmpDir);
    assert.equal(code, 0, `Review submit with a blocking finding dispatches the fixer:\n${output}`);
    assertRootOnPrintedFollowUp(output, 'review fix-finish', ws.tmpDir);

    const state = stateManager.loadRunState(ws.tmpDir, 'run-94-fixer');
    const envelope = state.steps[7].output.fixerEnvelope;
    assert.ok(envelope, 'Persisted step 7 output must carry the fixer envelope');
    assert.ok(
      envelope.finishCommand.includes(rootFlag(ws.tmpDir)),
      `Persisted fixer finishCommand must include ${rootFlag(ws.tmpDir)}:\n${envelope.finishCommand}`
    );
  } finally {
    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
  }
});

test('00094 AC6: printed review fix-finish instruction and fixer envelope omit --root outside a sandbox', () => {
  const ws = setupWorkspace({
    llmConfig: { fixer: { model: 'fixer-model-94x', effort: 'low' } }
  });
  try {
    const { result: code, output } = runFixerDispatch(ws.tmpDir);
    assert.equal(code, 0, `Review submit with a blocking finding dispatches the fixer:\n${output}`);
    assertNoRootOnPrintedFollowUp(output, 'review fix-finish');

    const state = stateManager.loadRunState(ws.tmpDir, 'run-94-fixer');
    const envelope = state.steps[7].output.fixerEnvelope;
    assert.ok(envelope, 'Persisted step 7 output must carry the fixer envelope');
    assert.ok(
      !envelope.finishCommand.includes('--root'),
      `Persisted fixer finishCommand must omit --root:\n${envelope.finishCommand}`
    );
  } finally {
    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// AC7: printed dispatch lines are omitted when the harness payload has
// no resolved model or no harness command/instruction.
// ---------------------------------------------------------------------------

const AC7_SPEC = `---
slug: test-spec
---
# Test Spec

Fixture specification for harness dispatch.

## Implementation Plan

## Acceptance Criteria
- AC1: The system shall do the thing.
`;

function setupAc7Workspace(runId) {
  const ws = setupWorkspace({ harness: { adapter: 'generic' } });
  const specsDir = path.join(ws.tmpDir, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.writeFileSync(path.join(specsDir, 'test.md'), AC7_SPEC, 'utf8');
  const stateDir = path.join(ws.tmpDir, '.sdw', 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  const state = {
    runId,
    specSlug: 'test-spec',
    specPath: '.sdw/specs/test.md',
    status: 'paused',
    dagTasks: [{
      id: 'task-1-impl',
      role: 'implementation',
      title: 'Impl task',
      coveredAcs: ['AC1'],
      dependencies: []
    }],
    steps: { 4: { status: 'pending', tasks: {} } }
  };
  fs.writeFileSync(path.join(stateDir, `${runId}.state.json`), JSON.stringify(state, null, 2), 'utf8');
  return ws;
}

// Drives the real non-JSON dispatch print (cmdTaskNext ->
// printDispatchEnvelope) with a stubbed harness payload.
function dispatchWithPayload(payload) {
  const runId = 'run-94-ac7';
  const ws = setupAc7Workspace(runId);
  const original = harnessAdapters.formatDispatch;
  harnessAdapters.formatDispatch = () => payload;
  try {
    const captured = captureConsole(() => sdwRun.cmdTaskNext({ root: ws.tmpDir, runId }));
    return { ws, ...captured };
  } finally {
    harnessAdapters.formatDispatch = original;
    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
  }
}

test('00094 AC7: dispatch print omits the model and harness command lines when the payload carries neither', () => {
  const { result: code, output } = dispatchWithPayload({
    harness: 'generic',
    mode: 'instruction',
    model: null,
    effort: null
  });
  assert.equal(code, 0, `Task next must dispatch:\n${output}`);
  assert.ok(/Harness:/.test(output), `Print still names the harness:\n${output}`);
  assert.ok(!/^\s*Model:/m.test(output), `No model line may print without a resolved model:\n${output}`);
  assert.ok(!/^\s*Effort:/m.test(output), 'No effort line may print without a resolved effort');
  assert.ok(!/Harness command:/.test(output), `No harness command line may print without a command:\n${output}`);
  assert.ok(
    !/(Model|Effort|Harness command):[^\n]*(undefined|null)/.test(output),
    `Print must not fabricate empty model/effort/command values:\n${output}`
  );
});

test('00094 AC7: dispatch print shows the model line but omits the harness command line when only the command is absent', () => {
  const { result: code, output } = dispatchWithPayload({
    harness: 'generic',
    mode: 'instruction',
    model: 'ac7-model-x',
    effort: 'high'
  });
  assert.equal(code, 0, `Task next must dispatch:\n${output}`);
  const modelLine = output.split(/\r?\n/).find(line => /Model:/.test(line));
  assert.ok(modelLine && modelLine.includes('ac7-model-x'), `Model line must show the resolved model:\n${output}`);
  const effortHeader = output.split(/\r?\n/).find(line => /^\s*Effort:\s+high\s*$/.test(line));
  assert.ok(effortHeader, `Print must show an Effort header line:\n${output}`);
  assert.ok(!/Harness command:/.test(output), `No harness command line may print without a command:\n${output}`);
});

test('00094 AC7: dispatch print shows the harness command line but omits the model line when only the model is absent', () => {
  const { result: code, output } = dispatchWithPayload({
    harness: 'opencode',
    mode: 'cli',
    command: 'opencode run "do it"',
    model: null,
    effort: null
  });
  assert.equal(code, 0, `Task next must dispatch:\n${output}`);
  assert.ok(!/^\s*Model:/m.test(output), `No model line may print without a resolved model:\n${output}`);
  assert.ok(!/^\s*Effort:/m.test(output), 'No effort line may print without a resolved effort');
  const commandLine = output.split(/\r?\n/).find(line => /Harness command:/.test(line));
  assert.ok(commandLine && commandLine.includes('opencode run'), `Harness command line must show the command:\n${output}`);
});
