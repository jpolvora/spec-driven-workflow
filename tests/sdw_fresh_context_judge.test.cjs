'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');

const SAMPLE_SPEC = `---
slug: sample-judge-spec
---
# Sample Judge Spec

Fixture specification for fresh-context judging.

## Implementation Plan

## Acceptance Criteria
- AC1: The system shall record run state.
- AC2: The system shall provide fresh-context evaluation.
`;

function setupRepo(specContent = SAMPLE_SPEC) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-judge-test-'));
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.writeFileSync(path.join(specsDir, 'sample-judge-spec.md'), specContent);

  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
  fs.writeFileSync(path.join(root, 'index.cjs'), '// initial base\n');
  execSync('git add .sdw index.cjs', { cwd: root, stdio: 'ignore' });
  execSync('git commit -qm "baseline"', { cwd: root, stdio: 'ignore' });
  return root;
}

test('AC1: scoring.judgeMode defaults to "subagent" and supports "command" and "host"', () => {
  // Default when omitted
  const confDefault = scoreEvaluator.resolveJudgeConfig({});
  assert.equal(confDefault.judgeMode, 'subagent', 'Default judgeMode must be "subagent"');

  // Explicit values
  const confSubagent = scoreEvaluator.resolveJudgeConfig({ scoring: { judgeMode: 'subagent' } });
  assert.equal(confSubagent.judgeMode, 'subagent');

  const confCommand = scoreEvaluator.resolveJudgeConfig({ scoring: { judgeMode: 'command', judgeCommand: 'echo ok' } });
  assert.equal(confCommand.judgeMode, 'command');

  const confHost = scoreEvaluator.resolveJudgeConfig({ scoring: { judgeMode: 'host' } });
  assert.equal(confHost.judgeMode, 'host');
});

test('AC4, AC7: judge dispatch envelope applies configured model, effort, and resolved skillsRoot', () => {
  const acs = dagPlanner.parseAcceptanceCriteria(SAMPLE_SPEC);
  const diff = { text: 'diff content', bytes: 12, truncated: false, files: ['index.cjs'] };
  const judgeConfig = {
    judgeMode: 'subagent',
    model: 'custom-judge-model',
    effort: 'high',
    skillsRoot: 'skills'
  };

  const envelope = scoreEvaluator.buildJudgeEnvelope({
    slug: 'sample-judge-spec',
    runId: 'run-12345',
    targetRoot: process.cwd(),
    acs,
    diff,
    judge: judgeConfig,
    skillsRoot: 'skills'
  });

  assert.ok(envelope, 'Judge dispatch envelope should be created');
  assert.equal(envelope.type, 'judge');
  assert.equal(envelope.role, 'conformance_judge');
  assert.equal(envelope.model, 'custom-judge-model');
  assert.equal(envelope.effort, 'high');
  assert.ok(envelope.skillsRoot, 'Harness skillsRoot must be included in envelope');
  assert.ok(envelope.promptFile, 'Prompt file path must be in envelope');
  assert.ok(envelope.verdictFile, 'Verdict file path must be in envelope');
  assert.ok(envelope.submitCommand.includes('skills/sdw-run/scripts/sdw_run.cjs'));

  // Test custom stateDir forwarding and skillsRoot in envelope
  const customEnvelope = scoreEvaluator.buildJudgeEnvelope({
    slug: 'sample-judge-spec',
    runId: 'run-12345',
    targetRoot: process.cwd(),
    stateDir: '.sdw/custom-state',
    acs,
    diff,
    judge: judgeConfig,
    skillsRoot: '.agents/skills'
  });
  assert.ok(customEnvelope.promptFile.startsWith('.sdw/custom-state/'));
  assert.ok(customEnvelope.verdictFile.startsWith('.sdw/custom-state/'));
  assert.ok(customEnvelope.submitCommand.includes('.agents/skills/sdw-run/scripts/sdw_run.cjs'));
});

test('AC5, AC6, AC7, AC8: judge prompt bundles criteria, diff, touched files, and sdw-rules qualitative instructions', () => {
  const acs = dagPlanner.parseAcceptanceCriteria(SAMPLE_SPEC);
  const diff = {
    text: '+ // implemented change',
    bytes: 23,
    truncated: false,
    files: ['index.cjs']
  };

  const promptResult = scoreEvaluator.buildJudgePrompt({
    slug: 'sample-judge-spec',
    acs,
    diff,
    criticity: 'strict',
    skillsRoot: 'skills',
    judge: {
      judgeMode: 'subagent',
      model: 'flash',
      effort: 'medium'
    }
  });

  const prompt = promptResult.prompt;
  assert.ok(prompt.includes('AC1: The system shall record run state.'), 'Prompt inlines AC1');
  assert.ok(prompt.includes('AC2: The system shall provide fresh-context evaluation.'), 'Prompt inlines AC2');
  assert.ok(prompt.includes('+ // implemented change'), 'Prompt includes diff');
  assert.ok(prompt.includes('index.cjs'), 'Prompt includes touched files');

  // AC6 & AC7 qualitative instructions and harness reference
  assert.ok(prompt.includes('sdw-rules'), 'Prompt explicitly references sdw-rules harness');
  assert.ok(prompt.includes('anti_patterns.md') || prompt.includes('anti-patterns'), 'Prompt cites anti-patterns');
  assert.ok(prompt.includes('YAGNI') || prompt.includes('simplicity'), 'Prompt cites simplicity / YAGNI');
  assert.ok(prompt.includes('qualitative') || prompt.includes('quality'), 'Prompt requires qualitative review');

  // Isolated context check (no prior transcripts)
  assert.ok(!/transcript/i.test(prompt), 'No transcript content inlined in fresh judge prompt');
});

test('AC9: verdict validation requires per-criterion verdicts, overall score, and supports qualitative findings', () => {
  const acs = dagPlanner.parseAcceptanceCriteria(SAMPLE_SPEC);
  const validVerdict = {
    score: 10,
    verdicts: [
      { id: 'AC1', verdict: 'verified', evidence: 'index.cjs:1' },
      { id: 'AC2', verdict: 'verified', evidence: 'index.cjs:2' }
    ],
    qualitativeFindings: {
      quality: 'high',
      simplicity: 'adheres to YAGNI with zero superfluous abstractions',
      performance: 'optimal'
    },
    notes: 'criteria verified'
  };

  const validation = scoreEvaluator.validateVerdict(validVerdict, { acs });
  assert.equal(validation.valid, true, 'Valid verdict with qualitative findings should pass validation');
  assert.ok(validation.data.qualitativeFindings, 'Preserves qualitative findings in verdict data');

  // Missing an AC should fail validation
  const incompleteVerdict = {
    score: 5,
    verdicts: [
      { id: 'AC1', verdict: 'verified', evidence: 'index.cjs:1' }
    ]
  };
  const incompleteValidation = scoreEvaluator.validateVerdict(incompleteVerdict, { acs });
  assert.equal(incompleteValidation.valid, false, 'Incomplete verdict must fail validation');

  // Non-object qualitative findings should fail validation
  const invalidQualitative = {
    score: 10,
    verdicts: [
      { id: 'AC1', verdict: 'verified', evidence: 'index.cjs:1' },
      { id: 'AC2', verdict: 'verified', evidence: 'index.cjs:2' }
    ],
    qualitativeFindings: 'not-an-object'
  };
  const invalidQualValidation = scoreEvaluator.validateVerdict(invalidQualitative, { acs });
  assert.equal(invalidQualValidation.valid, false, 'Non-object qualitative findings must fail validation');
});

test('AC15: sdwConfig validates scoring.judgeMode enum', () => {
  const validConfigs = ['subagent', 'command', 'host'].map(mode =>
    sdwConfig.validateConfigSchema({
      specsDir: '.sdw/specs',
      scoring: { judgeMode: mode }
    })
  );
  validConfigs.forEach(res => assert.equal(res.valid, true));

  const invalid = sdwConfig.validateConfigSchema({
    specsDir: '.sdw/specs',
    scoring: { judgeMode: 'magic' }
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.some(e => e.includes('scoring.judgeMode')));
});

test('AC12, AC13: Step 5 respects judgeMode for command and host execution', () => {
  const tmpDir = setupRepo();
  try {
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

    const hostExit = sdwRun.cmdRun({
      root: tmpDir,
      specPath: '.sdw/specs/sample-judge-spec.md',
      scoring: { judgeMode: 'host' },
      skipReview: true,
      skipPr: true,
      implementation: {
        mode: 'command',
        segregateTests: false,
        command: `node -e "${implScript.replace(/"/g, '\\"')}"`
      }
    });
    assert.equal(hostExit, 5);
    const hostState = stateManager.findLatestRunState(tmpDir);
    assert.equal(hostState.steps[5].output.judgeResolution, 'host');
    assert.equal(typeof hostState.steps[5].output.envelope, 'undefined');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC16: documentation in orchestrator_protocol.md and skills/sdw-run/SKILL.md records fresh-context judge protocol', () => {
  const protocolPath = path.resolve(__dirname, '../skills/sdw-run/references/orchestrator_protocol.md');
  const protocol = fs.readFileSync(protocolPath, 'utf8');
  assert.ok(protocol.includes('judgeMode') || protocol.includes('subagent judge') || protocol.includes('conformance judge'),
    'orchestrator_protocol.md must document fresh-context subagent judge protocol');

  const skillPath = path.resolve(__dirname, '../skills/sdw-run/SKILL.md');
  const skill = fs.readFileSync(skillPath, 'utf8');
  assert.ok(skill.includes('judge') || skill.includes('scoring'),
    'sdw-run SKILL.md must document scoring step');
});

test('AC14: judge subagent fails closed with score 0 when timeout expires without a valid verdict', () => {
  const tmpDir = setupRepo();
  try {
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

    const initialExit = sdwRun.cmdRun({
      root: tmpDir,
      specPath: '.sdw/specs/sample-judge-spec.md',
      scoring: { judgeMode: 'subagent', judgeTimeoutMs: 1000 },
      skipReview: true,
      skipPr: true,
      implementation: {
        mode: 'command',
        segregateTests: false,
        command: `node -e "${implScript.replace(/"/g, '\\"')}"`
      }
    });
    assert.equal(initialExit, 5);

    const state = stateManager.findLatestRunState(tmpDir);
    assert.equal(state.steps[5].status, 'awaiting_judgment');

    // Artificially age the dispatchedAt timestamp past the timeout
    state.steps[5].output.dispatchedAt = new Date(Date.now() - 5000).toISOString();
    stateManager.saveRunState(tmpDir, state);

    // Resuming past timeout must fail closed with score 0
    const resumeExit = sdwRun.cmdResume({
      root: tmpDir,
      runId: state.runId,
      scoring: { judgeTimeoutMs: 1000 }
    });
    assert.equal(resumeExit, 2);

    const finalState = stateManager.findLatestRunState(tmpDir);
    assert.equal(finalState.score, 0);
    assert.equal(finalState.status, 'failed');
    assert.ok(finalState.errors.some(e => e.error.includes('timed out')));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC13: host mode preserves legacy indefinite pause on resume even past judgeTimeoutMs', () => {
  const tmpDir = setupRepo();
  try {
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

    const initialExit = sdwRun.cmdRun({
      root: tmpDir,
      specPath: '.sdw/specs/sample-judge-spec.md',
      scoring: { judgeMode: 'host', judgeTimeoutMs: 1000 },
      skipReview: true,
      skipPr: true,
      implementation: {
        mode: 'command',
        segregateTests: false,
        command: `node -e "${implScript.replace(/"/g, '\\"')}"`
      }
    });
    assert.equal(initialExit, 5);

    const state = stateManager.findLatestRunState(tmpDir);
    assert.equal(state.steps[5].output.judgeResolution, 'host');

    // Artificially age the dispatchedAt timestamp past the timeout
    state.steps[5].output.dispatchedAt = new Date(Date.now() - 5000).toISOString();
    stateManager.saveRunState(tmpDir, state);

    // Resuming in host mode must re-pause with 5 awaiting judgment, NOT fail closed
    const resumeExit = sdwRun.cmdResume({
      root: tmpDir,
      runId: state.runId,
      scoring: { judgeMode: 'host', judgeTimeoutMs: 1000 }
    });
    assert.equal(resumeExit, 5);

    const finalState = stateManager.findLatestRunState(tmpDir);
    assert.equal(finalState.status, 'paused');
    assert.equal(finalState.steps[5].status, 'awaiting_judgment');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC14: cmdScoreSubmit accepts a valid verdict newer than the dispatch despite wall-clock elapsed past the timeout', () => {
  const tmpDir = setupRepo();
  try {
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

    const initialExit = sdwRun.cmdRun({
      root: tmpDir,
      specPath: '.sdw/specs/sample-judge-spec.md',
      scoring: { judgeMode: 'subagent', judgeTimeoutMs: 1000 },
      skipReview: true,
      skipPr: true,
      implementation: {
        mode: 'command',
        segregateTests: false,
        command: `node -e "${implScript.replace(/"/g, '\\"')}"`
      }
    });
    assert.equal(initialExit, 5);

    const state = stateManager.findLatestRunState(tmpDir);
    assert.equal(state.steps[5].output.judgeResolution, 'subagent');

    // Artificially age the dispatchedAt timestamp past the timeout: wall-clock
    // elapsed time exceeds judgeTimeoutMs, but the verdict below is written after
    // the dispatch, so it is fresh for this dispatch and must be accepted.
    state.steps[5].output.dispatchedAt = new Date(Date.now() - 5000).toISOString();
    stateManager.saveRunState(tmpDir, state);
    assert.ok(
      Date.now() - new Date(state.steps[5].output.dispatchedAt).getTime() > 1000,
      'wall-clock elapsed time must exceed the configured judge timeout'
    );

    // Create valid verdict file; written after the dispatch so its mtime is newer
    const verdictPath = path.join(tmpDir, 'verdict.json');
    fs.writeFileSync(verdictPath, JSON.stringify({
      score: 10,
      verdicts: [
        { id: 'AC1', verdict: 'verified', evidence: 'index.cjs:1' },
        { id: 'AC2', verdict: 'verified', evidence: 'index.cjs:2' }
      ]
    }));

    // Submitting a verdict newer than the dispatch must be accepted even though
    // wall-clock elapsed time exceeds the timeout
    const submitExit = sdwRun.cmdScoreSubmit({
      root: tmpDir,
      runId: state.runId,
      verdictPath: 'verdict.json',
      scoring: { judgeTimeoutMs: 1000 }
    });
    assert.equal(submitExit, 0);

    const finalState = stateManager.findLatestRunState(tmpDir);
    assert.equal(finalState.score, 10);
    assert.notEqual(finalState.status, 'failed');
    assert.equal(finalState.steps[5].status, 'judged');
    assert.notEqual(finalState.steps[5].output.judgeTimedOut, true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AC14: cmdScoreSubmit rejects a malformed verdict newer than the dispatch as invalid with exit 1', () => {
  const tmpDir = setupRepo();
  try {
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

    const initialExit = sdwRun.cmdRun({
      root: tmpDir,
      specPath: '.sdw/specs/sample-judge-spec.md',
      scoring: { judgeMode: 'subagent', judgeTimeoutMs: 1000 },
      skipReview: true,
      skipPr: true,
      implementation: {
        mode: 'command',
        segregateTests: false,
        command: `node -e "${implScript.replace(/"/g, '\\"')}"`
      }
    });
    assert.equal(initialExit, 5);

    const state = stateManager.findLatestRunState(tmpDir);
    assert.equal(state.steps[5].output.judgeResolution, 'subagent');

    // Artificially age the dispatchedAt timestamp past the timeout: wall-clock
    // elapsed time exceeds judgeTimeoutMs, but the malformed verdict below is
    // written after the dispatch, so it reaches validation rather than the
    // timeout branch.
    state.steps[5].output.dispatchedAt = new Date(Date.now() - 5000).toISOString();
    stateManager.saveRunState(tmpDir, state);
    assert.ok(
      Date.now() - new Date(state.steps[5].output.dispatchedAt).getTime() > 1000,
      'wall-clock elapsed time must exceed the configured judge timeout'
    );

    // Create MALFORMED verdict file (missing ACs, invalid schema); written after
    // the dispatch so its mtime is newer
    const verdictPath = path.join(tmpDir, 'bad_verdict.json');
    fs.writeFileSync(verdictPath, JSON.stringify({ score: 'invalid', verdicts: [] }));

    // A malformed verdict newer than the dispatch is rejected as invalid with
    // exit 1, not folded into the timeout fail-closed path (exit 2, score 0)
    const submitExit = sdwRun.cmdScoreSubmit({
      root: tmpDir,
      runId: state.runId,
      verdictPath: 'bad_verdict.json',
      scoring: { judgeTimeoutMs: 1000 }
    });
    assert.equal(submitExit, 1);

    const finalState = stateManager.findLatestRunState(tmpDir);
    assert.notEqual(finalState.status, 'failed');
    assert.notEqual(finalState.score, 0);
    assert.equal(finalState.steps[5].status, 'awaiting_judgment');
    assert.notEqual(finalState.steps[5].output.judgeTimedOut, true);
    assert.ok(!(finalState.errors || []).some(e => String(e.error).includes('timed out')));
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch (_) {}
  }
});

test('AC12, AC14: runJudgeCommand honors scoring.judgeTimeoutMs in command mode', () => {
  const tmpDir = setupRepo();
  try {
    const res = scoreEvaluator.runJudgeCommand({
      config: { scoring: { judgeCommand: 'node -e "setTimeout(() => {}, 5000);"', judgeTimeoutMs: 500 } },
      targetRoot: tmpDir,
      promptFileAbs: path.join(tmpDir, 'prompt.md'),
      verdictFileAbs: path.join(tmpDir, 'verdict.json'),
      diffFileAbs: path.join(tmpDir, 'diff.txt'),
      criteriaFileAbs: path.join(tmpDir, 'criteria.txt'),
      slug: 'sample-judge-spec'
    });
    assert.equal(res.success, false);
    assert.equal(res.timedOut, true);
    assert.ok(res.error.includes('timed out after 500ms'));
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch (_) {}
  }
});

test('AC14: after timeout fail-closed, subsequent run re-dispatches with fresh dispatchedAt', () => {
  const tmpDir = setupRepo();
  try {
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

    const initialExit = sdwRun.cmdRun({
      root: tmpDir,
      specPath: '.sdw/specs/sample-judge-spec.md',
      scoring: { judgeMode: 'subagent', judgeTimeoutMs: 1000 },
      skipReview: true,
      skipPr: true,
      implementation: {
        mode: 'command',
        segregateTests: false,
        command: `node -e "${implScript.replace(/"/g, '\\"')}"`
      }
    });
    assert.equal(initialExit, 5);

    const state = stateManager.findLatestRunState(tmpDir);
    state.steps[5].output.dispatchedAt = new Date(Date.now() - 5000).toISOString();
    stateManager.saveRunState(tmpDir, state);

    // Timeout fails closed
    const timeoutExit = sdwRun.cmdResume({
      root: tmpDir,
      runId: state.runId,
      scoring: { judgeTimeoutMs: 1000 }
    });
    assert.equal(timeoutExit, 2);

    // Re-dispatching by running cmdRun again must pause with fresh awaiting_judgment, not fail closed
    const redispatchExit = sdwRun.cmdRun({
      root: tmpDir,
      specPath: '.sdw/specs/sample-judge-spec.md',
      runId: state.runId,
      startStep: 5,
      scoring: { judgeMode: 'subagent', judgeTimeoutMs: 1000 },
      skipReview: true,
      skipPr: true
    });
    assert.equal(redispatchExit, 5);

    const newState = stateManager.findLatestRunState(tmpDir);
    assert.equal(newState.steps[5].status, 'awaiting_judgment');
    assert.ok(newState.steps[5].output.dispatchedAt);
    const age = Date.now() - new Date(newState.steps[5].output.dispatchedAt).getTime();
    assert.ok(age < 2000, `Expected fresh dispatchedAt timestamp, got age ${age}ms`);
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch (_) {}
  }
});

test('AC14: cmdScoreSubmit rejects late verdict after timeout fail-closed with exit code 2', () => {
  const tmpDir = setupRepo();
  try {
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

    const initialExit = sdwRun.cmdRun({
      root: tmpDir,
      specPath: '.sdw/specs/sample-judge-spec.md',
      scoring: { judgeMode: 'subagent', judgeTimeoutMs: 1000 },
      skipReview: true,
      skipPr: true,
      implementation: {
        mode: 'command',
        segregateTests: false,
        command: `node -e "${implScript.replace(/"/g, '\\"')}"`
      }
    });
    assert.equal(initialExit, 5);

    const state = stateManager.findLatestRunState(tmpDir);
    state.steps[5].output.dispatchedAt = new Date(Date.now() - 5000).toISOString();
    stateManager.saveRunState(tmpDir, state);

    // Timeout fails closed via resume
    const timeoutExit = sdwRun.cmdResume({
      root: tmpDir,
      runId: state.runId,
      scoring: { judgeTimeoutMs: 1000 }
    });
    assert.equal(timeoutExit, 2);

    const timedOutState = stateManager.findLatestRunState(tmpDir);
    assert.equal(timedOutState.status, 'failed');
    assert.equal(timedOutState.steps[5].output.judgeTimedOut, true);

    // Late verdict submitted after fail-closed must be rejected with exit code 2
    const verdictPath = path.join(tmpDir, 'late-verdict.json');
    fs.writeFileSync(verdictPath, JSON.stringify({
      score: 10,
      passed: true,
      criteriaVerdicts: [
        { id: 'AC1', passed: true, score: 5, notes: 'ok' },
        { id: 'AC2', passed: true, score: 5, notes: 'ok' }
      ]
    }));

    const lateSubmitExit = sdwRun.cmdScoreSubmit({
      root: tmpDir,
      runId: state.runId,
      verdictPath
    });
    assert.equal(lateSubmitExit, 2, 'Late verdict after fail-closed must exit 2');

    // Run state must remain failed, not revived
    const finalState = stateManager.findLatestRunState(tmpDir);
    assert.equal(finalState.status, 'failed');
    assert.equal(finalState.score, 0);
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch (_) {}
  }
});

test('00221 AC4: judge envelope and verdict report carry requestedModel/fallback provenance', () => {
  const requested = 'opencode-go/subq-savant-1.5';
  const judgeConfig = scoreEvaluator.resolveJudgeConfig({
    llmConfig: { judge: { model: requested, effort: 'high' } },
    scoring: {},
    availableModels: ['some-other-model']
  });
  assert.equal(judgeConfig.requestedModel, requested);
  assert.equal(judgeConfig.model, 'current');
  assert.equal(judgeConfig.fallback, true);

  const envelope = scoreEvaluator.buildJudgeEnvelope({
    slug: 'spec', runId: 'run-221', targetRoot: process.cwd(),
    acs: [], diff: '', judge: judgeConfig,
    config: { llmConfig: { judge: { model: requested, effort: 'high' } } },
    skillsRoot: 'skills', availableModels: ['some-other-model']
  });
  assert.equal(envelope.requestedModel, requested);
  assert.equal(envelope.model, 'current');
  assert.equal(envelope.fallback, true);

  const report = scoreEvaluator.applyVerdict(
    { score: 10, notes: 'ok', verdicts: [{ id: 'AC1', verdict: 'verified', evidence: 'done' }] },
    {
      acs: [{ id: 'AC1', text: 'shall record fallback provenance' }],
      minScore: 9,
      judge: { ...judgeConfig, mode: 'subagent' }
    });
  assert.equal(report.judge.requestedModel, requested);
  assert.equal(report.judge.model, 'current');
  assert.equal(report.judge.fallback, true);

  const okConfig = scoreEvaluator.resolveJudgeConfig({
    llmConfig: { judge: { model: 'avail-model', effort: 'high' } },
    scoring: {}, availableModels: ['avail-model']
  });
  assert.equal(okConfig.fallback, false);
  assert.equal(okConfig.requestedModel, 'avail-model');
  assert.equal(okConfig.model, 'avail-model');
});

// ---------------------------------------------------------------------------
// 00420 AC5 / NS4: the Step 5 judge prompt must carry the specification's
// invariants and negative scenarios beside the acceptance criteria and require
// a per-risk verdict with evidence, failing closed when a mapped risk lacks
// one. Risks come from the named producer, dag_planner.parseRiskObligations.
// Failing-first tests; no production code is modified here.
// ---------------------------------------------------------------------------

const RISK_JUDGE_SPEC = `---
slug: risk-judge-spec
---
# Risk Judge Spec

Fixture specification for risk-carrying judge prompts.

## Implementation Plan

## Acceptance Criteria
- AC1: The system shall record run state.
- AC2: The system shall provide fresh-context evaluation.

## Invariants & Edge Cases
- **Producers & consumers:** topic scaffolding, not a testable risk.
- INV1 (AC1): Run state survives an interrupted retry unchanged.

### Negative scenarios
- NS1 (AC2): A missing run-state file must fail closed with exit code 1.
`;

const RISK_JUDGE_ACS = dagPlanner.parseAcceptanceCriteria(RISK_JUDGE_SPEC);
const RISK_JUDGE_RISKS = dagPlanner.parseRiskObligations(RISK_JUDGE_SPEC);

test('setup 00420: the fixture yields one mapped negative scenario and one mapped invariant', () => {
  assert.deepEqual(
    RISK_JUDGE_RISKS.map((risk) => risk.id),
    ['NS1', 'INV1'],
    'parseRiskObligations maps NS1 and INV1 for the judge fixture'
  );
});

test('00420 AC5: judge prompt includes invariants and negative scenarios beside the acceptance criteria', () => {
  const promptResult = scoreEvaluator.buildJudgePrompt({
    slug: 'risk-judge-spec',
    acs: RISK_JUDGE_ACS,
    risks: RISK_JUDGE_RISKS,
    diff: { text: '+ // implemented change', bytes: 23, truncated: false, files: ['index.cjs'] },
    criticity: 'strict',
    skillsRoot: 'skills',
    judge: { judgeMode: 'subagent', model: 'flash', effort: 'medium' }
  });
  const prompt = promptResult.prompt;

  assert.ok(prompt.includes('AC1: The system shall record run state.'), 'the acceptance criteria stay inlined');
  assert.ok(prompt.includes('NS1'), 'the prompt names the mapped negative scenario id NS1');
  assert.ok(prompt.includes('A missing run-state file must fail closed with exit code 1.'), 'the prompt inlines the NS1 scenario text');
  assert.ok(prompt.includes('INV1'), 'the prompt names the mapped invariant id INV1');
  assert.ok(prompt.includes('Run state survives an interrupted retry unchanged.'), 'the prompt inlines the INV1 invariant text');
  assert.ok(
    /(?:every|each|all|per)[- ]risk[\s\S]{0,200}verdict|verdict[\s\S]{0,200}(?:every|each|all|per)[- ]risk/i.test(prompt),
    'the prompt requires a per-risk verdict'
  );
  assert.match(prompt, /evidence/i, 'the risk verdict requirement demands evidence');
});

test('00420 AC5: a judge prompt without mapped risks stays free of risk sections (additive contract)', () => {
  const promptResult = scoreEvaluator.buildJudgePrompt({
    slug: 'risk-judge-spec',
    acs: RISK_JUDGE_ACS,
    diff: { text: '+ // implemented change', bytes: 23, truncated: false, files: ['index.cjs'] },
    criticity: 'strict',
    skillsRoot: 'skills',
    judge: { judgeMode: 'subagent', model: 'flash', effort: 'medium' }
  });
  assert.ok(!promptResult.prompt.includes('NS1'), 'a riskless judge prompt names no negative scenario');
  assert.ok(!promptResult.prompt.includes('INV1'), 'a riskless judge prompt names no invariant');
});

test('00420 NS4/AC5: a verdict marking every AC verified but omitting a mapped risk fails closed', () => {
  const verdict = {
    score: 10,
    verdicts: [
      { id: 'AC1', verdict: 'verified', evidence: 'index.cjs:1' },
      { id: 'AC2', verdict: 'verified', evidence: 'index.cjs:2' }
    ]
  };
  const validation = scoreEvaluator.validateVerdict(verdict, { acs: RISK_JUDGE_ACS, risks: RISK_JUDGE_RISKS });
  assert.equal(validation.valid, false, 'an omitted mapped risk verdict must fail validation, not score 10/10');
  assert.equal(validation.data, null, 'the invalid verdict yields no appliable data');
  assert.ok(
    validation.errors.some((e) => e.includes('NS1')),
    `the failure names the uncovered risk NS1; errors=${validation.errors.join('; ')}`
  );
  assert.ok(
    validation.errors.some((e) => e.includes('INV1')),
    `the failure names the uncovered risk INV1; errors=${validation.errors.join('; ')}`
  );
});

test('00420 AC5: verdicts covering every acceptance criterion and every mapped risk validate with evidence', () => {
  const verdict = {
    score: 10,
    verdicts: [
      { id: 'AC1', verdict: 'verified', evidence: 'index.cjs:1' },
      { id: 'AC2', verdict: 'verified', evidence: 'index.cjs:2' },
      { id: 'NS1', verdict: 'verified', evidence: 'index.cjs:3 handles the missing state file' },
      { id: 'INV1', verdict: 'verified', evidence: 'index.cjs:4 retries leave state intact' }
    ]
  };
  const validation = scoreEvaluator.validateVerdict(verdict, { acs: RISK_JUDGE_ACS, risks: RISK_JUDGE_RISKS });
  assert.equal(validation.valid, true, `a complete per-risk verdict validates; errors=${validation.errors.join('; ')}`);
  assert.ok(validation.data.verdicts.some((v) => v.id === 'NS1' && v.evidence), 'the risk verdict carries its evidence');
});

// ---------------------------------------------------------------------------
// 00420 AC7: a fixture specification carrying an unhandled negative scenario —
// the 00407 escaping-conformance-symlink scenario named verbatim by the
// specification — must block delivery at judge validation and review instead
// of recording a passing score and zero findings. The judge leg pins
// validateVerdict + applyVerdict fail-closed behavior; the review leg
// requires the Step 7 report validation to fail closed when a passed report
// leaves a mapped risk unverified. Failing-first tests; no production code is
// modified here.
// ---------------------------------------------------------------------------

const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');

const AC7_SYMLINK_SCENARIO = 'A conformance file symlink or path traversing outside the project root: expect the conformance command to fail closed with exit code `2` and no file execution.';
const AC7_JUDGE_SPEC = `---
slug: risk-symlink-spec
---
# Risk Symlink Spec

Fixture specification carrying the 00407 escaping-conformance-symlink negative scenario.

## Implementation Plan

## Acceptance Criteria
- AC1: The system shall discover conformance tests safely.

## Invariants & Edge Cases
- **Producers & consumers:** topic scaffolding, not a testable risk.
- INV1 (AC1): Repeated conformance discovery returns identical results deterministically.

### Negative scenarios
- NS1 (AC1): ${AC7_SYMLINK_SCENARIO}
`;

const AC7_ACS = dagPlanner.parseAcceptanceCriteria(AC7_JUDGE_SPEC);
const AC7_RISKS = dagPlanner.parseRiskObligations(AC7_JUDGE_SPEC);
const AC7_ALL_ACS_VERIFIED_VERDICT = {
  score: 10,
  verdicts: [
    { id: 'AC1', verdict: 'verified', evidence: 'index.cjs:1' }
  ]
};

test('setup 00420 AC7: the symlink fixture yields the mapped negative scenario and invariant', () => {
  assert.deepEqual(
    AC7_RISKS.map((risk) => risk.id),
    ['NS1', 'INV1'],
    'parseRiskObligations maps NS1 (escaping symlink) and INV1 for the AC7 fixture'
  );
});

test('00420 AC7: a verdict omitting the symlink risk fails validation and applyVerdict records no passing score', () => {
  const validation = scoreEvaluator.validateVerdict(AC7_ALL_ACS_VERIFIED_VERDICT, { acs: AC7_ACS, risks: AC7_RISKS });
  assert.equal(validation.valid, false, 'an omitted symlink risk verdict must fail judge validation');
  assert.ok(
    validation.errors.some((error) => error.includes('NS1')),
    `the failure names the uncovered symlink risk NS1; errors=${validation.errors.join('; ')}`
  );

  const applied = scoreEvaluator.applyVerdict(AC7_ALL_ACS_VERIFIED_VERDICT, { acs: AC7_ACS, risks: AC7_RISKS });
  assert.equal(applied.passed, false, 'applyVerdict records no passing score while the symlink risk is unverified');
  assert.equal(applied.score, 10, 'every criterion verified computes a nominal 10/10 score');
  assert.ok(applied.failingRisks.some((risk) => risk.id === 'NS1'), 'the applied report names the unverified symlink risk');
  assert.match(applied.feedback, /NS1/, 'the fail-closed feedback names the uncovered symlink risk NS1');
});

test('00420 AC7: judging the symlink risk verified records the passing score', () => {
  const completeVerdict = {
    score: 10,
    verdicts: [
      ...AC7_ALL_ACS_VERIFIED_VERDICT.verdicts,
      { id: 'NS1', verdict: 'verified', evidence: 'discoverConformanceTests fails closed on escaping symlinks' },
      { id: 'INV1', verdict: 'verified', evidence: 'discovery is deterministic across repeated runs' }
    ]
  };
  const applied = scoreEvaluator.applyVerdict(completeVerdict, { acs: AC7_ACS, risks: AC7_RISKS });
  assert.equal(applied.passed, true, `a complete per-risk verdict records the passing score; feedback=${applied.feedback}`);
  assert.deepEqual(applied.failingRisks, [], 'no mapped risk is left unverified');
});

test('00420 AC7: a passed zero-findings review of the symlink fixture fails closed naming the uncovered risks', () => {
  const report = { passed: true, blockingCount: 0, findings: [] };
  const validation = reviewEvaluator.validateReviewReport(report, { risks: AC7_RISKS });
  assert.equal(validation.valid, false, 'a zero-findings passed review must fail closed while a mapped risk is unverified');
  assert.ok(
    validation.errors.some((error) => error.includes('NS1')),
    `the failure names the uncovered symlink risk NS1; errors=${validation.errors.join('; ')}`
  );
  assert.ok(
    validation.errors.some((error) => error.includes('INV1')),
    `the failure names the uncovered invariant INV1; errors=${validation.errors.join('; ')}`
  );
});

test('00420 AC7: a review that verifies every mapped risk with evidence validates', () => {
  const report = {
    passed: true,
    blockingCount: 0,
    findings: [],
    riskChecks: [
      { id: 'NS1', outcome: 'verified', evidence: 'escaping symlinks fail closed with exit code 2' },
      { id: 'INV1', outcome: 'verified', evidence: 'discovery is deterministic across repeated runs' }
    ]
  };
  const validation = reviewEvaluator.validateReviewReport(report, { risks: AC7_RISKS });
  assert.equal(validation.valid, true, `a per-risk review report validates; errors=${validation.errors.join('; ')}`);
});

test('00420 AC7: a review reporting a mapped-risk mismatch cannot pass report validation', () => {
  const report = {
    passed: true,
    blockingCount: 0,
    findings: [],
    riskChecks: [
      { id: 'NS1', outcome: 'mismatch', evidence: 'discoverConformanceTests still skips escaping symlinks silently' },
      { id: 'INV1', outcome: 'verified', evidence: 'discovery is deterministic across repeated runs' }
    ]
  };
  const validation = reviewEvaluator.validateReviewReport(report, { risks: AC7_RISKS });
  assert.equal(validation.valid, false, 'a risk mismatch must fail the report validation');
  assert.ok(
    validation.errors.some((error) => error.includes('NS1')),
    `the failure names the mismatched risk NS1; errors=${validation.errors.join('; ')}`
  );
});


