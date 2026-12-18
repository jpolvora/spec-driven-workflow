'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const { JUDGE_STUB, installJudgeEnv, clearJudgeEnv } = require('./fixtures/judge_env.cjs');

const SPEC_BODY = `---
slug: score-spec
---
# Score Spec

Fixture specification for conformance scoring.

## Implementation Plan

## Acceptance Criteria
- AC1: The system shall record a run state file.
- AC2: The system shall resume from that file.
`;

function judgeConfig(mode = 'all') {
  return {
    scoring: {
      judgeCommand: `node "${JUDGE_STUB}" {promptFile} {verdictFile} ${mode}`
    }
  };
}

// Builds a git-backed temp repo: the judge context needs a real diff, and the
// corroboration rules need a tracked tree.
function setupRepo(options = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-score-test-'));
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.writeFileSync(path.join(specsDir, 'score-spec.md'), options.specBody !== undefined ? options.specBody : SPEC_BODY);

  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
  fs.writeFileSync(path.join(root, 'app.cjs'), '// baseline\n');
  execSync('git add .sdw app.cjs', { cwd: root, stdio: 'ignore' });
  execSync('git commit -qm "baseline"', { cwd: root, stdio: 'ignore' });
  return root;
}

// Command-mode implementer: appends to a tracked file (so the diff is real and
// the file is newer than the dispatch) and writes the evidence file.
function implementationOptions(slug = 'score-spec') {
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

test('AC1 & AC7: score derives from per-criterion verdicts and the evidence-count formula is gone', () => {
  assert.equal(typeof scoreEvaluator.evaluateScore, 'undefined', 'The static evidence-count evaluator is removed (AC1)');

  const acs = dagPlanner.parseAcceptanceCriteria(SPEC_BODY);
  assert.equal(acs.length, 2);

  const verdict = {
    score: 10,
    verdicts: [
      { id: 'AC1', verdict: 'verified', evidence: 'app.cjs:1' },
      { id: 'AC2', verdict: 'verified', evidence: 'app.cjs:2' }
    ],
    notes: 'both criteria implemented'
  };
  const validated = scoreEvaluator.validateVerdict(verdict, { acs });
  assert.equal(validated.valid, true);

  const report = scoreEvaluator.applyVerdict(validated.data, { acs, minScore: 8 });
  assert.equal(report.score, 10);
  assert.equal(report.verifiedCount, 2);
  assert.equal(report.passed, true);
  assert.equal(report.judge.reportedScore, 10);
  assert.equal(report.judge.scoreMismatch, false);

  // A judge that reports a divergent score is recorded, never trusted.
  const divergent = { ...verdict, score: 3 };
  const divergentReport = scoreEvaluator.applyVerdict(
    scoreEvaluator.validateVerdict(divergent, { acs }).data,
    { acs, minScore: 8 }
  );
  assert.equal(divergentReport.score, 10, 'Derived score wins over the reported one');
  assert.equal(divergentReport.judge.scoreMismatch, true);
});

test('AC2, AC3 & AC5: Step 5 pauses awaiting judgment with a criteria-plus-diff prompt', () => {
  const previous = process.env.SDW_JUDGE_COMMAND;
  const tmpDir = setupRepo();
  try {
    clearJudgeEnv();
    const exitCode = sdwRun.cmdRun({
      root: tmpDir,
      specPath: '.sdw/specs/score-spec.md',
      skipReview: true,
      skipPr: true,
      ...implementationOptions()
    });

    assert.equal(exitCode, 5, 'Pauses with exit code 5 while awaiting the judge (AC5)');

    const state = stateManager.findLatestRunState(tmpDir);
    assert.equal(state.status, 'paused');
    assert.equal(state.steps[5].status, 'awaiting_judgment');
    assert.equal(state.steps[4].status, 'completed', 'Implementation completed before scoring paused');

    const promptPath = path.resolve(tmpDir, state.steps[5].output.judgePromptPath);
    assert.ok(fs.existsSync(promptPath), 'Judge prompt file is written (AC2)');

    const prompt = fs.readFileSync(promptPath, 'utf8');
    assert.ok(prompt.includes('- AC1: The system shall record a run state file.'), 'Criteria text is inlined');
    assert.ok(prompt.includes('- AC2: The system shall resume from that file.'), 'All criteria are inlined');
    assert.ok(prompt.includes('// implemented'), 'The generated diff is inlined (AC3)');
    assert.ok(!prompt.includes('implemented app.cjs'), 'Evidence summaries are excluded from the judge context (AC3)');
    assert.ok(!/transcript/i.test(prompt), 'No transcript content is included (AC3)');

    const manifestPrompt = state.steps[5].output.judgeVerdictPath;
    assert.ok(manifestPrompt.endsWith('step-5-judge.verdict.json'), 'The verdict destination is advertised');
  } finally {
    withJudgeEnv(previous);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC4 & AC6: a configured judge command runs with the requested criticity and its verdict is applied', () => {
  const tmpDir = setupRepo();
  try {
    const exitCode = sdwRun.cmdRun({
      root: tmpDir,
      specPath: '.sdw/specs/score-spec.md',
      skipReview: true,
      skipPr: true,
      ...implementationOptions(),
      scoring: { ...judgeConfig('all').scoring, judgeCriticity: 'perfectionist' }
    });

    assert.equal(exitCode, 0, 'A passing verdict lets the run continue (AC4)');

    const state = stateManager.findLatestRunState(tmpDir);
    assert.equal(state.steps[5].status, 'completed');
    assert.equal(state.score, 10);
    assert.equal(state.steps[5].output.judge.criticity, 'perfectionist', 'Criticity is configurable (AC6)');
    assert.equal(state.steps[5].output.judgeResolution, 'command');

    const prompt = fs.readFileSync(path.resolve(tmpDir, state.steps[5].output.judgePromptPath), 'utf8');
    assert.ok(prompt.includes('## Criticity: perfectionist'), 'The prompt carries the requested criticity');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC8: a specification without criteria scores 0 and never invokes the judge', () => {
  const tmpDir = setupRepo({ specBody: '# No criteria here\nOnly prose.\n' });
  try {
    // Enter at Step 5 so Step 1 derivation cannot manufacture criteria: the
    // guard under test is the scoring step's own fail-closed branch.
    const runState = stateManager.createRunState({
      root: tmpDir,
      specPath: '.sdw/specs/score-spec.md',
      slug: 'score-spec'
    });
    for (const step of [1, 2, 3, 4]) {
      stateManager.updateStepState(tmpDir, runState.runId, step, 'completed', {});
    }

    const marker = path.join(tmpDir, 'judge-was-invoked.txt');
    const command = `node -e "require('fs').writeFileSync('${marker.replace(/\\/g, '/')}', 'x')"`;

    const exitCode = sdwRun.cmdRun({
      root: tmpDir,
      specPath: '.sdw/specs/score-spec.md',
      runId: runState.runId,
      step: 5,
      skipReview: true,
      skipPr: true,
      scoring: { judgeCommand: command }
    });

    assert.equal(exitCode, 2, 'Fails closed when there is nothing to judge');
    assert.equal(fs.existsSync(marker), false, 'The judge command is never invoked (AC8)');

    const state = stateManager.loadRunState(tmpDir, runState.runId);
    assert.equal(state.score, 0);
    assert.equal(state.steps[5].status, 'reimplementation_needed');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC9: a below-threshold verdict triggers the re-implementation loop', () => {
  const tmpDir = setupRepo();
  try {
    const exitCode = sdwRun.cmdRun({
      root: tmpDir,
      specPath: '.sdw/specs/score-spec.md',
      skipReview: true,
      skipPr: true,
      ...implementationOptions(),
      scoring: judgeConfig('none').scoring
    });

    assert.equal(exitCode, 2, 'Exit code 2 keeps the re-implementation loop');
    const state = stateManager.findLatestRunState(tmpDir);
    assert.equal(state.status, 'failed');
    assert.equal(state.steps[5].status, 'reimplementation_needed');
    assert.equal(state.score, 0);
    assert.ok(state.steps[5].output.feedback.includes('judged unmet'), 'Feedback names the unmet criteria');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC10: an unavailable or malformed judge fails closed with 0/10 and an actionable error', () => {
  const tmpDir = setupRepo();
  try {
    const exitCode = sdwRun.cmdRun({
      root: tmpDir,
      specPath: '.sdw/specs/score-spec.md',
      skipReview: true,
      skipPr: true,
      ...implementationOptions(),
      scoring: { judgeCommand: 'node -e "process.exit(3)"' }
    });

    assert.equal(exitCode, 2, 'An unavailable judge fails closed');
    const failedState = stateManager.findLatestRunState(tmpDir);
    assert.equal(failedState.score, 0);
    assert.ok(failedState.steps[5].output.feedback.includes('Judge command failed'), 'The error is actionable');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const malformedDir = setupRepo();
  try {
    const exitCode = sdwRun.cmdRun({
      root: malformedDir,
      specPath: '.sdw/specs/score-spec.md',
      skipReview: true,
      skipPr: true,
      ...implementationOptions(),
      scoring: judgeConfig('invalid').scoring
    });

    assert.equal(exitCode, 2, 'A malformed verdict fails closed');
    const malformedState = stateManager.findLatestRunState(malformedDir);
    assert.equal(malformedState.score, 0);
    assert.ok(malformedState.steps[5].output.feedback.includes('malformed'), 'The failure names the verdict problem');
  } finally {
    fs.rmSync(malformedDir, { recursive: true, force: true });
  }
});

test('Score submit validates the verdict, records it, and unblocks resume', () => {
  const previous = process.env.SDW_JUDGE_COMMAND;
  const tmpDir = setupRepo();
  try {
    clearJudgeEnv();
    const runCode = sdwRun.cmdRun({
      root: tmpDir,
      specPath: '.sdw/specs/score-spec.md',
      skipReview: true,
      skipPr: true,
      ...implementationOptions()
    });
    assert.equal(runCode, 5, 'Run pauses awaiting a submitted verdict');

    const state = stateManager.findLatestRunState(tmpDir);
    const verdictFile = path.join(tmpDir, 'verdict.json');

    // The run's effective criteria come from the judge prompt the CLI wrote.
    const promptText = fs.readFileSync(path.resolve(tmpDir, state.steps[5].output.judgePromptPath), 'utf8');
    const acIds = [...new Set([...promptText.matchAll(/^- (AC[1-9][0-9]*):/gm)].map(match => match[1]))];
    assert.ok(acIds.length > 0, 'The judge prompt declares the criteria to cover');

    // Unknown criterion id is rejected.
    fs.writeFileSync(verdictFile, JSON.stringify({
      score: 5,
      verdicts: [{ id: 'AC99', verdict: 'verified', evidence: 'app.cjs:1' }]
    }));
    const badSubmit = sdwRun.cmdScoreSubmit({ root: tmpDir, runId: state.runId, verdictPath: verdictFile });
    assert.equal(badSubmit, 1, 'Unknown AC ids are rejected');

    // Non-integer score is rejected.
    fs.writeFileSync(verdictFile, JSON.stringify({
      score: 9.5,
      verdicts: acIds.map(id => ({ id, verdict: 'verified', evidence: 'app.cjs:1' }))
    }));
    const badScore = sdwRun.cmdScoreSubmit({ root: tmpDir, runId: state.runId, verdictPath: verdictFile });
    assert.equal(badScore, 1, 'A non-integer score is rejected');

    // A complete verdict is accepted and unblocks the workflow.
    fs.writeFileSync(verdictFile, JSON.stringify({
      score: 10,
      verdicts: acIds.map(id => ({ id, verdict: 'verified', evidence: 'app.cjs:1' }))
    }));
    const goodSubmit = sdwRun.cmdScoreSubmit({ root: tmpDir, runId: state.runId, verdictPath: verdictFile });
    assert.equal(goodSubmit, 0, 'A valid verdict is accepted');

    const submitted = stateManager.loadRunState(tmpDir, state.runId);
    assert.equal(submitted.steps[5].status, 'judged');
    assert.equal(submitted.score, 10);
    assert.equal(submitted.steps[5].output.judgeResolution, 'submitted');

    const resumeCode = sdwRun.cmdResume({
      root: tmpDir,
      runId: state.runId,
      skipReview: true,
      skipPr: true,
      scoring: { judgeCommand: null }
    });
    assert.equal(resumeCode, 0, 'Resume applies the submitted verdict and continues');

    const resumed = stateManager.loadRunState(tmpDir, state.runId);
    assert.equal(resumed.steps[5].status, 'completed', 'Step 5 completes from the submitted verdict');
  } finally {
    withJudgeEnv(previous);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Judge config validation rejects unknown criticity and non-string model fields', () => {
  const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');

  const badCriticity = sdwConfig.validateConfigSchema({
    specsDir: '.sdw/specs',
    scoring: { judgeCriticity: 'pedantic' }
  });
  assert.equal(badCriticity.valid, false);
  assert.ok(badCriticity.errors.some(e => e.includes('scoring.judgeCriticity')), 'Unknown criticity is rejected');

  const badType = sdwConfig.validateConfigSchema({
    specsDir: '.sdw/specs',
    scoring: { judgeModel: 42 }
  });
  assert.equal(badType.valid, false);
  assert.ok(badType.errors.some(e => e.includes('scoring.judgeModel')), 'Non-string judge model is rejected');

  const okConfig = sdwConfig.validateConfigSchema({
    specsDir: '.sdw/specs',
    scoring: { judgeCriticity: 'permissive', judgeModel: 'model-x', judgeCommand: 'node judge.cjs' }
  });
  assert.equal(okConfig.valid, true, 'A valid scoring block passes');

  const judge = scoreEvaluator.resolveJudgeConfig({ scoring: {} });
  assert.equal(judge.criticity, 'strict', 'Criticity defaults to strict');
  assert.equal(judge.mode, 'agent', 'Without a command the judge is the current agent model instance');
});

test('00184 AC1/AC3/AC4: judge dispatch resolves llmConfig.judge from the current config', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-judge-dispatch-'));
  try {
    fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
    const configPath = path.join(root, '.sdw', 'config.json');
    const writeJudge = (model, effort, availableModels) => fs.writeFileSync(configPath, JSON.stringify({
      llmConfig: { judge: { model, effort } },
      availableModels
    }, null, 2), 'utf8');

    writeJudge('vendor/judge-a', 'high', ['vendor/judge-a']);
    const first = scoreEvaluator.resolveJudgeConfig(sdwRun.resolveDispatchConfig(root, {}, null));
    assert.equal(first.model, 'vendor/judge-a', 'first judge dispatch uses the current config');
    assert.equal(first.requestedEffort, 'high');

    writeJudge('vendor/judge-b', 'max', ['vendor/judge-b']);
    const second = scoreEvaluator.resolveJudgeConfig(sdwRun.resolveDispatchConfig(root, {}, null));
    assert.equal(second.model, 'vendor/judge-b', 'a mid-session judge change applies to the next dispatch');
    assert.equal(second.requestedEffort, 'max');
    assert.equal(first.model, 'vendor/judge-a', 'the earlier judge envelope is unchanged');

    const unchanged = sdwRun.loadProjectConfig(root, {});
    assert.equal(scoreEvaluator.resolveJudgeConfig(sdwRun.resolveDispatchConfig(root, {}, unchanged)).model, 'vendor/judge-b', 'an unchanged config resolves identically');

    const originalWarn = console.warn;
    console.warn = () => {};
    try {
      writeJudge('vendor/judge-missing', 'high', ['vendor/judge-b']);
      const fallback = scoreEvaluator.resolveJudgeConfig(sdwRun.resolveDispatchConfig(root, {}, null));
      assert.equal(fallback.model, 'current', 'an unavailable newest judge model falls back to the current session model');
    } finally {
      console.warn = originalWarn;
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00106 CR-001 regression: applyVerdict absent minScore resolves to 9, explicit 8 preserved', () => {
  const acs = [1, 2, 3, 4, 5].map(n => ({ id: `AC${n}`, text: `Criterion ${n}` }));
  const verdict = {
    score: 8,
    verdicts: acs.map((ac, i) => ({
      id: ac.id,
      verdict: i < 4 ? 'verified' : 'failed',
      evidence: `evidence-${i + 1}`
    })),
    notes: 'four of five criteria verified'
  };

  const absent = scoreEvaluator.applyVerdict(verdict, { acs });
  assert.equal(absent.score, 8, 'four of five verified criteria derive score 8');
  assert.equal(absent.minScore, 9, 'absent minScore resolves to exactly 9');
  assert.equal(absent.passed, false, 'score 8 fails the absent-minScore gate at 9');
  assert.match(absent.feedback, /minimum required: 9\/10/, 'feedback states the 9/10 required threshold');

  const undefinedMin = scoreEvaluator.applyVerdict(verdict, { acs, minScore: undefined });
  assert.equal(undefinedMin.minScore, 9, 'explicitly undefined minScore resolves to exactly 9');
  assert.equal(undefinedMin.passed, false, 'score 8 fails when minScore is undefined');

  const explicit = scoreEvaluator.applyVerdict(verdict, { acs, minScore: 8 });
  assert.equal(explicit.minScore, 8, 'explicit minScore 8 is preserved');
  assert.equal(explicit.passed, true, 'score 8 passes an explicit minScore of 8');
});
