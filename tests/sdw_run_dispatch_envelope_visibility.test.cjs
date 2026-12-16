'use strict';

// Spec 00094 (task-1-test): dispatch envelopes must surface the resolved
// harness adapter, model, and effort in printed output, persisted run
// state, and subagent spawn instructions (AC1-AC4).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const { installJudgeEnv, clearJudgeEnv } = require('./fixtures/judge_env.cjs');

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

// The spawn line plus the two lines printed after it. The judge/reviewer/
// fixer JSON envelopes are printed BEFORE the spawn line, so a forward
// window isolates the plain-text spawn instruction from the JSON payload.
function spawnWindow(output, needle) {
  const lines = output.split(/\r?\n/);
  const idx = lines.findIndex(line => line.includes(needle));
  assert.notEqual(idx, -1, `Expected printed output to contain "${needle}":\n${output}`);
  return lines.slice(idx, idx + 3).join('\n');
}

function assertEffortInSpawnInstruction(output, needle, effort) {
  const window = spawnWindow(output, needle);
  assert.ok(
    window.includes(effort) && /(effort|variant)/i.test(window),
    `Spawn instruction for "${needle}" must state the resolved effort "${effort}" (effort/variant):\n${window}`
  );
}

function setupWorkspace(configOverride = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-94-env-'));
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

function dispatchDirect(configOverride, taskOverrides = {}, options = {}) {
  const ws = setupWorkspace(configOverride);
  const state = {
    runId: 'run-94-env',
    specSlug: 'test-spec',
    specPath: path.join(ws.tmpDir, '.sdw', 'specs', '00001-test.md'),
    steps: { 4: { status: 'pending', tasks: {} } }
  };
  const dagPlan = {
    tasks: [{
      id: 'task-1-impl',
      role: 'implementation',
      title: 'Impl task',
      coveredAcs: ['AC1'],
      dependencies: [],
      ...taskOverrides
    }]
  };
  const result = sdwRun.dispatchNextTask({
    targetRoot: ws.tmpDir,
    state,
    dagPlan,
    specAcs: [{ id: 'AC1', text: 'Test AC' }],
    specSlug: 'test-spec',
    specPath: state.specPath,
    options
  });
  return { ws, state, result };
}

const COMPLEX_SPEC = `---
slug: dispatch-demo
---
# Dispatch Demo

Exercises the CLI, run state, and git integration.

## Implementation Plan

## Acceptance Criteria
- AC1: The system shall record cli run state.
- AC2: The system shall persist state on disk.
- AC3: The system shall record git changes.
- AC4: The system shall report cli status.
- AC5: The system shall resume from state.
- AC6: The system shall finish the git workflow.
`;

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

function setupGitRepo({ specRel, specBody, config }) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-94-repo-'));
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
  return root;
}

function pauseAtDispatch(root) {
  return sdwRun.cmdRun({
    root,
    specPath: '.sdw/specs/dispatch-demo.md',
    skipReview: true,
    skipPr: true,
    segregateTests: false
  });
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

test('00094 AC1: non-JSON dispatch print shows adapter, resolved model, resolved effort, and harness command', () => {
  const root = setupGitRepo({
    specRel: '.sdw/specs/dispatch-demo.md',
    specBody: COMPLEX_SPEC,
    config: {
      harness: { adapter: 'opencode' },
      llmConfig: { implement: { model: 'impl-model-94x', effort: 'high' } }
    }
  });
  try {
    const { result: code, output } = captureConsole(() => pauseAtDispatch(root));
    assert.equal(code, 4, `Dispatch pauses at Step 4:\n${output}`);
    assert.ok(/Harness:.*opencode/.test(output), `Print must name the harness adapter:\n${output}`);

    // Non-segregated planner emits bare `task-1` with no role (dag_planner.cjs),
    // so dispatch must not infer the `implement` llmConfig role from the id
    // shape (CR-001 round 3). The already-resolved default (flash/low) prints;
    // explicit-role implement resolution is covered by the AC2/AC3 tests below.
    const lines = output.split(/\r?\n/);
    const modelHeader = lines.find(line => /^\s*Model:\s+flash\s*$/.test(line));
    const effortHeader = lines.find(line => /^\s*Effort:\s+low\s*$/.test(line));
    assert.ok(modelHeader, `Print must show a Model header line:\n${output}`);
    assert.ok(effortHeader, `Print must show an Effort header line:\n${output}`);

    assert.ok(
      output.includes('opencode run'),
      `Print must show the harness command for the dispatched task:\n${output}`
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00094 AC2: dispatchNextTask persists harness adapter, resolved model, and resolved effort on the task record', () => {
  const { ws, state, result } = dispatchDirect({
    harness: { adapter: 'opencode' },
    llmConfig: { implement: { model: 'impl-model-94x', effort: 'high' } }
  });
  try {
    assert.ok(result.ok, `Dispatch must succeed: ${result.reason || ''}`);
    assert.equal(result.envelope.harness.harness, 'opencode');
    assert.equal(result.envelope.harness.model, 'impl-model-94x');
    assert.equal(result.envelope.harness.effort, 'high');

    const record = state.steps[4].tasks['task-1-impl'];
    assert.ok(record, 'Dispatch must persist a task record in run state');
    assert.equal(record.harnessAdapter, 'opencode', 'Task record must persist the harness adapter name');
    assert.equal(record.model, 'impl-model-94x', 'Task record must persist the resolved model');
    assert.equal(record.effort, 'high', 'Task record must persist the resolved effort');
  } finally {
    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
  }
});

test('00094 AC2: dispatched task record persists harnessAdapter/model/effort in the on-disk run state after cmdTaskNext', () => {
  const ws = setupWorkspace({
    harness: { adapter: 'generic' },
    llmConfig: { implement: { model: 'impl-model-94x', effort: 'high' } }
  });
  try {
    const specsDir = path.join(ws.tmpDir, '.sdw', 'specs');
    fs.mkdirSync(specsDir, { recursive: true });
    fs.writeFileSync(path.join(specsDir, 'test.md'), SCORE_SPEC, 'utf8');
    const runId = 'run-94-ac2';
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

    const { result: code, output } = captureConsole(() => sdwRun.cmdTaskNext({ root: ws.tmpDir, runId }));
    assert.equal(code, 0, `Task next must dispatch:\n${output}`);

    const persisted = stateManager.loadRunState(ws.tmpDir, runId);
    const rec = persisted.steps[4].tasks['task-1-impl'];
    assert.ok(rec, 'Persisted run state must carry the dispatched task record');
    assert.equal(rec.harnessAdapter, 'generic', 'Persisted record must carry the harness adapter name');
    assert.equal(rec.model, 'impl-model-94x', 'Persisted record must carry the resolved model');
    assert.equal(rec.effort, 'high', 'Persisted record must carry the resolved effort');
  } finally {
    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
  }
});

test('00094 AC3+AC4: subagentBrief states the concrete resolved model (use it) and the resolved effort', () => {
  const { ws, result } = dispatchDirect({
    harness: { adapter: 'generic' },
    llmConfig: { implement: { model: 'impl-model-94x', effort: 'high' } }
  });
  try {
    assert.ok(result.ok, `Dispatch must succeed: ${result.reason || ''}`);
    const brief = result.envelope.subagentBrief;
    assert.ok(brief.includes('impl-model-94x'), `Brief must include the resolved model: ${brief}`);
    assert.ok(/model/i.test(brief), `Brief must label the model: ${brief}`);
    assert.ok(/\buse\b/i.test(brief), `Brief must instruct the orchestrator to use the model: ${brief}`);
    assert.ok(
      brief.includes('high') && /(effort|variant)/i.test(brief),
      `Brief must include the resolved effort: ${brief}`
    );
  } finally {
    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
  }
});

test('00094 AC3: subagentBrief for the "current" sentinel instructs inheriting the current host model', () => {
  const { ws, result } = dispatchDirect({
    harness: { adapter: 'generic' },
    llmConfig: { implement: 'current' }
  });
  try {
    assert.ok(result.ok, `Dispatch must succeed: ${result.reason || ''}`);
    assert.equal(result.envelope.harness.model, 'current', 'Explicit llmConfig sentinel resolves to "current"');
    const brief = result.envelope.subagentBrief;
    assert.ok(brief.includes('current'), `Brief must name the current sentinel: ${brief}`);
    assert.ok(/inherit/i.test(brief), `Brief must instruct inheriting the host model: ${brief}`);
    assert.ok(/host/i.test(brief), `Brief must reference the current host model: ${brief}`);
  } finally {
    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
  }
});

test('00094 AC3+AC4: resume redispatch brief states the resolved model and effort', () => {
  const root = setupGitRepo({
    specRel: '.sdw/specs/dispatch-demo.md',
    specBody: COMPLEX_SPEC,
    config: {
      harness: { adapter: 'generic' },
      llmConfig: { implement: { model: 'impl-model-94x', effort: 'high' } }
    }
  });
  try {
    const pause = captureConsole(() => pauseAtDispatch(root));
    assert.equal(pause.result, 4, `Dispatch pauses at Step 4:\n${pause.output}`);
    const state = stateManager.findLatestRunState(root);

    const { result: code, output } = captureConsole(() => sdwRun.cmdResume({
      root,
      runId: state.runId,
      skipReview: true,
      skipPr: true
    }));
    assert.equal(code, 4, `Resume re-emits the in-flight envelope and pauses:\n${output}`);

    // Bare `task-1` carries no role, so the persisted record carries the
    // already-resolved default (flash/low), not the unused `implement`
    // llmConfig value (CR-001 round 3).
    const window = spawnWindow(output, 'Spawn one subagent for this task only. Give it:');
    assert.ok(window.includes('flash'), `Resume brief must include the resolved model:\n${window}`);
    assert.ok(/model/i.test(window), `Resume brief must label the model:\n${window}`);
    assert.ok(
      window.includes('low') && /(effort|variant)/i.test(window),
      `Resume brief must include the resolved effort:\n${window}`
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00093 AC18: resume redispatch brief repeats the sandbox fence when the target carries a sandbox marker', () => {
  const root = setupGitRepo({
    specRel: '.sdw/specs/dispatch-demo.md',
    specBody: COMPLEX_SPEC,
    config: { harness: { adapter: 'generic' } }
  });
  try {
    const pause = captureConsole(() => pauseAtDispatch(root));
    assert.equal(pause.result, 4, `Dispatch pauses at Step 4:\n${pause.output}`);
    const state = stateManager.findLatestRunState(root);
    const markerDir = path.join(root, '.sdw', 'sandbox');
    fs.mkdirSync(markerDir, { recursive: true });
    fs.writeFileSync(path.join(markerDir, '.sandbox-marker.json'), JSON.stringify({ runId: state.runId, sourceRoot: path.dirname(root) }), 'utf8');

    const { result: code, output } = captureConsole(() => sdwRun.cmdResume({
      root,
      runId: state.runId,
      skipReview: true,
      skipPr: true
    }));
    assert.equal(code, 4, `Resume re-emits the in-flight envelope and pauses:\n${output}`);
    const window = spawnWindow(output, 'Spawn one subagent for this task only. Give it:');
    assert.match(window, /Sandbox fence: exclusive write directory/, `Resume brief must repeat the sandbox fence:\n${window}`);
    assert.ok(window.includes('node_modules junction'), `Resume brief must forbid writes through the junction:\n${window}`);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00094 AC4: printed judge spawn instruction states the resolved effort', () => {
  const previous = process.env.SDW_JUDGE_COMMAND;
  const root = setupGitRepo({
    specRel: '.sdw/specs/score-spec.md',
    specBody: SCORE_SPEC,
    config: {
      llmConfig: { judge: { model: 'judge-model-94x', effort: 'high' } }
    }
  });
  try {
    clearJudgeEnv();
    const { result: code, output } = captureConsole(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/score-spec.md',
      skipReview: true,
      skipPr: true,
      ...commandImplOptions()
    }));
    assert.equal(code, 5, `Run pauses awaiting judgment:\n${output}`);
    assertEffortInSpawnInstruction(
      output,
      'Spawn one fresh-context subagent to evaluate conformance',
      'high'
    );
  } finally {
    if (previous) process.env.SDW_JUDGE_COMMAND = previous;
    else clearJudgeEnv();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00094 AC4: printed reviewer spawn instruction states the resolved effort', () => {
  const previous = process.env.SDW_JUDGE_COMMAND;
  const root = setupGitRepo({
    specRel: '.sdw/specs/score-spec.md',
    specBody: SCORE_SPEC,
    config: {
      llmConfig: { reviewer: { model: 'reviewer-model-94x', effort: 'medium' } }
    }
  });
  try {
    installJudgeEnv();
    const { result: code, output } = captureConsole(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/score-spec.md',
      skipReview: false,
      skipPr: true,
      ...commandImplOptions()
    }));
    assert.equal(code, 5, `Run pauses awaiting review:\n${output}`);
    assertEffortInSpawnInstruction(
      output,
      'Spawn one fresh-context reviewer subagent',
      'medium'
    );
  } finally {
    if (previous) process.env.SDW_JUDGE_COMMAND = previous;
    else clearJudgeEnv();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00094 AC4: printed fixer spawn instruction states the resolved effort', () => {
  const ws = setupWorkspace({
    llmConfig: { fixer: { model: 'fixer-model-94x', effort: 'low' } }
  });
  try {
    const root = ws.tmpDir;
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

    const { result: code, output } = captureConsole(() => sdwRun.cmdReviewSubmit({
      root,
      runId,
      reportPath
    }));
    assert.equal(code, 0, `Review submit with a blocking finding dispatches the fixer:\n${output}`);
    assertEffortInSpawnInstruction(output, 'Spawn fresh fixer subagent', 'low');
  } finally {
    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
  }
});
