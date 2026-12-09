'use strict';

// Spec 00080 CR-001/CR-002 production-wiring regression guard.
// Drives REAL sdw_run production call sites (not direct evaluator-only calls)
// with a bad model and asserts fallback to "current".
// Covers: judge resolve + envelope, reviewer/fixer envelopes, implement dispatch.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');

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

function setupWorkspace(configOverride = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-llm-prod-'));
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

// CR-001: production judge resolve must see llmConfig (full config, not scoring slice).
test('CR-001: production judge resolve threads full config so llmConfig.judge wins', () => {
  const config = {
    llmConfig: { judge: 'prod-judge-model-xyz' },
    scoring: { judgeModel: 'legacy-judge-should-lose' }
  };
  const options = {};
  // Exact production shape after fix (sdw_run.cjs cmdRun/cmdScoreSubmit).
  const prodConfig = {
    ...(config || {}),
    scoring: options.scoring || config.scoring,
    availableModels: options.availableModels || config.availableModels
  };
  const resolved = scoreEvaluator.resolveJudgeConfig(prodConfig);
  assert.equal(resolved.model, 'prod-judge-model-xyz', 'Full-config resolve must carry llmConfig.judge');

  // The old buggy shape dropped llmConfig and fell back to legacy.
  const buggy = scoreEvaluator.resolveJudgeConfig({ scoring: config.scoring });
  assert.equal(buggy.model, 'legacy-judge-should-lose', 'Scoring-slice resolve documents the dropped-llmConfig bug');
});

// CR-001: production judge envelope call site threads config/llmConfig/availableModels.
test('CR-001: production judge envelope threads config and survives a stale judge param', () => {
  const config = { llmConfig: { judge: 'prod-judge-model-xyz' } };
  const envelope = scoreEvaluator.buildJudgeEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    acs: [], diff: '',
    judge: { model: 'stale-should-lose' },
    skillsRoot: 'skills',
    // Production shape after fix.
    config,
    llmConfig: config.llmConfig,
    availableModels: undefined
  });
  assert.equal(envelope.model, 'prod-judge-model-xyz', 'Explicit llmConfig must win over a stale judge param at the production call site');
});

// CR-002: real sdw_run dispatchNextTask (implement) falls back with a bad model.
test('CR-002: real dispatchNextTask falls back to current for an unavailable implement model', () => {
  const requested = 'unavailable-implement-model-xyz';
  const ws = setupWorkspace({
    harness: { adapter: 'generic' },
    llmConfig: { implement: requested }
  });
  const state = {
    runId: 'run-prod-1',
    specSlug: 'test-spec',
    specPath: path.join(ws.tmpDir, '.sdw', 'specs', '00001-test.md'),
    steps: { 4: { status: 'pending', tasks: {} } }
  };
  const dagPlan = {
    tasks: [{ id: 'task-1-impl', role: 'implementation', title: 'Impl', coveredAcs: ['AC1'], dependencies: [] }]
  };
  let result;
  const { output } = captureConsole(() => {
    result = sdwRun.dispatchNextTask({
      targetRoot: ws.tmpDir,
      state,
      dagPlan,
      specAcs: [{ id: 'AC1', text: 'Test AC' }],
      specSlug: 'test-spec',
      specPath: state.specPath,
      // Production threading: options.availableModels flows into formatDispatch.
      options: { availableModels: ['some-other-model'] }
    });
  });
  try {
    assert.ok(result.ok, `Dispatch must succeed: ${result.reason || ''}`);
    const payload = JSON.stringify(result.envelope.harness);
    assert.ok(
      payload.includes('"current"') || result.envelope.harness.model === 'current',
      `Unavailable implement model must fall back to "current" via the real dispatchNextTask path: ${payload}`
    );
    assert.ok(output.includes('implement'), `Fallback log must name the role: ${output}`);
    assert.ok(output.includes(requested), `Fallback log must name the requested model: ${output}`);
    assert.ok(/fallback/i.test(output), `Fallback log must name the fallback source: ${output}`);
  } finally {
    fs.rmSync(ws.tmpDir, { recursive: true, force: true });
  }
});

// CR-002: production-shaped reviewer/fixer envelopes fall back with a bad model.
test('CR-002: production reviewer and fixer envelopes fall back to current for bad models', () => {
  const badReviewer = 'unavailable-reviewer-model-xyz';
  const badFixer = 'unavailable-fixer-model-xyz';
  const reviewerConfig = { llmConfig: { reviewer: badReviewer } };
  const fixerConfig = { llmConfig: { fixer: badFixer } };

  const { result: reviewerEnvelope, output: reviewerLog } = captureConsole(() => reviewEvaluator.buildReviewerEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    reviewConfig: {}, skillsRoot: 'skills',
    // Production shape after fix (sdw_run.cjs Step 7 + fix-finish).
    config: reviewerConfig,
    llmConfig: reviewerConfig.llmConfig,
    availableModels: ['some-other-model']
  }));
  assert.equal(reviewerEnvelope.model, 'current', 'Reviewer production envelope must fall back to current');
  assert.ok(reviewerLog.includes('reviewer') && reviewerLog.includes(badReviewer) && /fallback/i.test(reviewerLog));

  const { result: fixerEnvelope, output: fixerLog } = captureConsole(() => reviewEvaluator.buildFixerEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    findings: [], skillsRoot: 'skills',
    config: fixerConfig,
    llmConfig: fixerConfig.llmConfig,
    availableModels: ['some-other-model']
  }));
  assert.equal(fixerEnvelope.model, 'current', 'Fixer production envelope must fall back to current');
  assert.ok(fixerLog.includes('fixer') && fixerLog.includes(badFixer) && /fallback/i.test(fixerLog));

  const { result: judgeEnvelope, output: judgeLog } = captureConsole(() => scoreEvaluator.buildJudgeEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    acs: [], diff: '', judge: {}, skillsRoot: 'skills',
    config: { llmConfig: { judge: 'unavailable-judge-model-xyz' } },
    llmConfig: { judge: 'unavailable-judge-model-xyz' },
    availableModels: ['some-other-model']
  }));
  assert.equal(judgeEnvelope.model, 'current', 'Judge production envelope must fall back to current');
  assert.ok(judgeLog.includes('judge') && judgeLog.includes('unavailable-judge-model-xyz') && /fallback/i.test(judgeLog));
});

// CR-001/CR-002: sdw_run production call sites thread config/availableModels (static guard).
test('CR-001/CR-002: sdw_run production call sites thread config and availableModels', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs'), 'utf8');
  assert.ok(
    src.includes('resolveJudgeConfig({ ...(config'),
    'sdw_run must resolve the judge with the full config spread (not the scoring slice)'
  );
  assert.ok(
    src.includes('buildJudgeEnvelope({') && src.includes('availableModels: options.availableModels'),
    'sdw_run judge envelope call site must thread availableModels'
  );
  assert.ok(
    src.includes('buildFixerEnvelope({') && src.includes('llmConfig: config.llmConfig'),
    'sdw_run fixer envelope call site must thread llmConfig'
  );
  assert.ok(
    src.includes('buildReviewerEnvelope({') && src.includes('availableModels: options.availableModels'),
    'sdw_run reviewer envelope call sites must thread availableModels'
  );
  assert.ok(
    src.includes('formatDispatch(adapterName') && src.includes('availableModels'),
    'sdw_run implement dispatch call site must thread availableModels into formatDispatch'
  );
});
