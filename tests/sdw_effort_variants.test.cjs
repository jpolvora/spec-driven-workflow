'use strict';

// Spec 00174 AC3: production dispatch effort resolution clamps requested effort
// through harness.effortVariants and reports the deviation in real prompts and
// envelopes (not test-only option injection).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const harnessAdapters = require('../skills/sdw-run/scripts/harness_adapters.cjs');
const promptTemplates = require('../skills/sdw-run/scripts/prompt_templates.cjs');
const implementationRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');
const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');

const MODEL = 'opencode-go/deepseek-v4.1-flash';

function variantsConfig(overrides = {}) {
  return {
    llmConfig: {
      implement: { model: MODEL, effort: 'xhigh' },
      test: { model: MODEL, effort: 'xhigh' },
      judge: { model: MODEL, effort: 'xhigh' },
      reviewer: { model: MODEL, effort: 'xhigh' },
      fixer: { model: MODEL, effort: 'xhigh' }
    },
    harness: {
      adapter: 'opencode',
      effortVariants: { [MODEL]: ['low', 'high', 'max'] }
    },
    ...overrides
  };
}

function assertDeviationPrompt(prompt, label) {
  assert.ok(prompt.includes('- Effective effort: high'),
    `${label} must render the clamped effective effort "high"`);
  assert.ok(prompt.includes('- Effort deviation: requested xhigh, effective high'),
    `${label} must state the requested-to-effective deviation`);
}

test('00174 effortVariants helper clamps ranked efforts and preserves sentinels/unknown models', () => {
  const config = variantsConfig();

  assert.deepEqual(
    harnessAdapters.resolveEffectiveEffort('xhigh', MODEL, config),
    { requestedEffort: 'xhigh', effectiveEffort: 'high', deviated: true },
    'xhigh clamps to the highest supported effort below it'
  );
  assert.deepEqual(
    harnessAdapters.resolveEffectiveEffort('low', MODEL, {
      harness: { effortVariants: { [MODEL]: ['medium', 'high'] } }
    }),
    { requestedEffort: 'low', effectiveEffort: 'medium', deviated: true },
    'when no supported effort is below, clamp to the lowest supported effort'
  );
  assert.deepEqual(
    harnessAdapters.resolveEffectiveEffort('default', MODEL, config),
    { requestedEffort: 'default', effectiveEffort: 'default', deviated: false },
    'the default sentinel is never clamped'
  );
  assert.deepEqual(
    harnessAdapters.resolveEffectiveEffort('high', MODEL, config),
    { requestedEffort: 'high', effectiveEffort: 'high', deviated: false },
    'a supported effort is unchanged'
  );
  assert.deepEqual(
    harnessAdapters.resolveEffectiveEffort('xhigh', 'unknown/model', config),
    { requestedEffort: 'xhigh', effectiveEffort: 'xhigh', deviated: false },
    'an unknown model is unchanged'
  );
  assert.deepEqual(
    harnessAdapters.resolveEffectiveEffort('xhigh', MODEL, {}),
    { requestedEffort: 'xhigh', effectiveEffort: 'xhigh', deviated: false },
    'an absent variant map leaves effort unchanged'
  );
  assert.deepEqual(
    harnessAdapters.resolveEffectiveEffort('xhigh', MODEL, {
      harness: { effortVariants: { [MODEL]: [] } }
    }),
    { requestedEffort: 'xhigh', effectiveEffort: 'xhigh', deviated: false },
    'an empty variant list leaves effort unchanged'
  );
  assert.deepEqual(
    harnessAdapters.resolveEffectiveEffort('ultra', MODEL, config),
    { requestedEffort: 'ultra', effectiveEffort: 'ultra', deviated: false },
    'legacy free-form effort values are preserved verbatim'
  );
});

test('00174 formatDispatch envelopes carry effective effort plus requested/effective fields for every adapter', () => {
  const config = variantsConfig();
  const adapters = [
    'antigravity', 'opencode', 'dsh', 'claude-code', 'cursor', 'muse', 'cursor-sdk', 'generic'
  ];
  for (const adapter of adapters) {
    const dispatch = harnessAdapters.formatDispatch(adapter, {
      taskId: 'task-1-impl',
      role: 'implementation',
      title: 'Variant task',
      promptFile: '.sdw/state/x/task-1-impl.prompt.md'
    }, { config });
    assert.equal(dispatch.effort, 'high', `${adapter}: envelope effort must be effective "high"`);
    assert.equal(dispatch.requestedEffort, 'xhigh', `${adapter}: envelope must preserve requested "xhigh"`);
    assert.equal(dispatch.effectiveEffort, 'high', `${adapter}: envelope must expose effective "high"`);
  }

  const opencode = harnessAdapters.formatDispatch('opencode', {
    taskId: 'task-1-impl',
    role: 'implementation',
    title: 'Variant task',
    promptFile: '.sdw/state/x/task-1-impl.prompt.md'
  }, { config });
  assert.ok(opencode.command.includes('--variant high'),
    `opencode command must carry the effective effort: ${opencode.command}`);
  assert.ok(!opencode.command.includes('--variant xhigh'),
    `opencode command must not claim the unsupported requested effort: ${opencode.command}`);

  const antigravity = harnessAdapters.formatDispatch('antigravity', {
    taskId: 'task-1-impl',
    role: 'implementation',
    title: 'Variant task',
    promptFile: '.sdw/state/x/task-1-impl.prompt.md'
  }, { config });
  assert.ok(antigravity.command.includes('--effort high'),
    `antigravity command must carry the effective effort: ${antigravity.command}`);
});

test('00174 production prompt builders resolve effort variants and render the deviation line', () => {
  const config = variantsConfig();
  const diff = { text: '+ const x = 1;', files: ['lib/a.cjs'], bytes: 15, truncated: false };

  const judgeConfig = scoreEvaluator.resolveJudgeConfig(config);
  assert.equal(judgeConfig.effort, 'high');
  assert.equal(judgeConfig.requestedEffort, 'xhigh');
  const judgeBundle = scoreEvaluator.buildJudgePrompt({
    slug: 'variant-demo',
    acs: [{ id: 'AC1', text: 'The system shall render the deviation.' }],
    diff,
    criticity: 'strict',
    judge: judgeConfig,
    config,
    skillsRoot: 'skills'
  });
  assertDeviationPrompt(judgeBundle.prompt, 'judge prompt');
  const judgeEnvelope = scoreEvaluator.buildJudgeEnvelope({
    slug: 'variant-demo',
    runId: 'run-variant-judge',
    targetRoot: process.cwd(),
    acs: [{ id: 'AC1', text: 'The system shall render the deviation.' }],
    diff,
    judge: judgeConfig,
    config,
    skillsRoot: 'skills'
  });
  assert.equal(judgeEnvelope.effort, 'high');
  assert.equal(judgeEnvelope.requestedEffort, 'xhigh');
  assert.equal(judgeEnvelope.effectiveEffort, 'high');

  const reviewConfig = reviewEvaluator.resolveReviewConfig(config, {});
  assert.equal(reviewConfig.effort, 'high');
  assert.equal(reviewConfig.requestedEffort, 'xhigh');
  const reviewerPrompt = reviewEvaluator.buildReviewerPrompt({
    slug: 'variant-demo',
    runId: 'run-variant-review',
    diff,
    touchedFiles: ['lib/a.cjs'],
    acs: [{ id: 'AC1', text: 'The system shall render the deviation.' }],
    config,
    reviewConfig
  });
  assertDeviationPrompt(reviewerPrompt, 'reviewer prompt');
  const reviewerEnvelope = reviewEvaluator.buildReviewerEnvelope({
    slug: 'variant-demo',
    runId: 'run-variant-review',
    targetRoot: process.cwd(),
    reviewConfig,
    config
  });
  assert.equal(reviewerEnvelope.effort, 'high');
  assert.equal(reviewerEnvelope.requestedEffort, 'xhigh');
  assert.equal(reviewerEnvelope.effectiveEffort, 'high');

  const fixerPrompt = reviewEvaluator.buildFixerPrompt({
    slug: 'variant-demo',
    runId: 'run-variant-fix',
    findings: [],
    targetFiles: [],
    config
  });
  assertDeviationPrompt(fixerPrompt, 'fixer prompt');
  const fixerEnvelope = reviewEvaluator.buildFixerEnvelope({
    slug: 'variant-demo',
    runId: 'run-variant-fix',
    targetRoot: process.cwd(),
    findings: [],
    config
  });
  assert.equal(fixerEnvelope.effort, 'high');
  assert.equal(fixerEnvelope.requestedEffort, 'xhigh');
  assert.equal(fixerEnvelope.effectiveEffort, 'high');

  const supplementary = scoreEvaluator.buildSupplementaryJudgePrompt({
    slug: 'variant-demo',
    label: 'supp-a',
    acs: [{ id: 'AC1', text: 'The system shall render the deviation.' }],
    criticity: 'strict',
    diff,
    config
  });
  assertDeviationPrompt(supplementary.prompt, 'supplementary judge prompt');
});

test('00174 task prompt direct path clamps a task effort override through config variants', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-variant-direct-'));
  try {
    const rendered = implementationRunner.renderTaskPrompt({
      targetRoot: base,
      stateDir: path.join(base, '.sdw', 'state'),
      specSlug: 'variant-demo',
      runId: 'run-variant-direct',
      specPath: '.sdw/specs/variant-demo.md',
      task: {
        id: 'task-1-impl',
        role: 'implementation',
        title: 'Variant task',
        description: 'Apply the override.',
        coveredAcs: ['AC1'],
        dependencies: [],
        targetFiles: ['lib/a.cjs'],
        effort: 'xhigh'
      },
      specAcs: [{ id: 'AC1', text: 'The system shall render the deviation.' }],
      taskStates: {},
      config: variantsConfig()
    });
    const prompt = fs.readFileSync(rendered.promptFileAbs, 'utf8');
    assertDeviationPrompt(prompt, 'direct task prompt');
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

function setupTaskWorkspace({ specEffort, taskEffort, configRoleEffort = 'low' } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-variant-task-'));
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const frontmatterEffort = specEffort ? `effort: ${specEffort}\n` : '';
  fs.writeFileSync(path.join(specsDir, 'variant-demo.md'), `---\nslug: variant-demo\n${frontmatterEffort}---\n# Variant Demo\n## Acceptance Criteria\n- AC1: The system shall render the deviation.\n`, 'utf8');
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    stateDir: '{projectRoot}/.sdw/state',
    llmConfig: {
      implement: { model: MODEL, effort: configRoleEffort }
    },
    harness: {
      adapter: 'opencode',
      effortVariants: { [MODEL]: ['low', 'high', 'max'] }
    }
  }, null, 2), 'utf8');
  const state = {
    runId: 'run-variant-task',
    specSlug: 'variant-demo',
    specPath: '.sdw/specs/variant-demo.md',
    steps: { 4: { status: 'pending', tasks: {} } }
  };
  const dagPlan = {
    tasks: [{
      id: 'task-1-impl',
      role: 'implementation',
      title: 'Variant task',
      coveredAcs: ['AC1'],
      dependencies: [],
      targetFiles: ['lib/a.cjs'],
      ...(taskEffort ? { effort: taskEffort } : {})
    }]
  };
  return { root, state, dagPlan };
}

test('00174 Step 4 dispatchNextTask uses spec frontmatter effort override and renders deviation in the real prompt', () => {
  const { root, state, dagPlan } = setupTaskWorkspace({ specEffort: 'xhigh' });
  try {
    const result = sdwRun.dispatchNextTask({
      targetRoot: root,
      state,
      dagPlan,
      specAcs: [{ id: 'AC1', text: 'The system shall render the deviation.' }],
      specSlug: 'variant-demo',
      specPath: state.specPath,
      options: {}
    });
    assert.ok(result.ok, `Dispatch must succeed: ${result.reason || ''}`);
    assert.equal(result.envelope.harness.model, MODEL);
    assert.equal(result.envelope.harness.effort, 'high');
    assert.equal(result.envelope.harness.requestedEffort, 'xhigh');
    assert.equal(result.envelope.harness.effectiveEffort, 'high');
    assert.ok(result.envelope.subagentBrief.includes('use effort "high"'),
      `subagent brief must instruct the effective effort: ${result.envelope.subagentBrief}`);
    assert.ok(!result.envelope.subagentBrief.includes('use effort "xhigh"'),
      'subagent brief must not instruct the unsupported requested effort');

    const promptPath = path.resolve(root, result.envelope.promptFile);
    const prompt = fs.readFileSync(promptPath, 'utf8');
    assertDeviationPrompt(prompt, 'Step 4 task prompt');
    assert.ok(prompt.includes(`- Model: ${MODEL}`), 'task prompt identity must name the resolved model');
    const record = result.state.steps[4].tasks['task-1-impl'];
    assert.equal(record.model, MODEL);
    assert.equal(record.effort, 'high');
    assert.equal(record.requestedEffort, 'xhigh');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00174 Step 4 dispatchNextTask uses a task-level effort override and renders deviation in the real prompt', () => {
  const { root, state, dagPlan } = setupTaskWorkspace({ taskEffort: 'xhigh' });
  try {
    const result = sdwRun.dispatchNextTask({
      targetRoot: root,
      state,
      dagPlan,
      specAcs: [{ id: 'AC1', text: 'The system shall render the deviation.' }],
      specSlug: 'variant-demo',
      specPath: state.specPath,
      options: {}
    });
    assert.ok(result.ok, `Dispatch must succeed: ${result.reason || ''}`);
    assert.equal(result.envelope.harness.effort, 'high');
    assert.equal(result.envelope.harness.requestedEffort, 'xhigh');
    assert.equal(result.envelope.harness.effectiveEffort, 'high');
    const prompt = fs.readFileSync(path.resolve(root, result.envelope.promptFile), 'utf8');
    assertDeviationPrompt(prompt, 'Step 4 task override prompt');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00174 unresolved identity still renders named unresolved markers without throwing', () => {
  const identity = promptTemplates.resolveDispatchIdentity('implementation', {
    config: { harness: { effortVariants: null } }
  });
  assert.equal(identity.model, null);
  assert.equal(identity.requestedEffort, null);
  assert.equal(identity.effectiveEffort, null);
  const rendered = promptTemplates.renderDispatchIdentity(identity);
  for (const line of [
    '- Provider: unresolved',
    '- Model: unresolved',
    '- Effective effort: unresolved',
    '- Harness: unresolved'
  ]) {
    assert.ok(rendered.includes(line), `unresolved identity must render "${line}": ${rendered}`);
  }
});

test('00174 harness.effortVariants is declared identically in all schema copies and validated', () => {
  const repoRoot = path.resolve(__dirname, '..');
  const workspaceSchemaPath = path.join(repoRoot, '.sdw', 'config.schema.json');
  const skillSchemaPath = path.join(repoRoot, 'skills', 'sdw-config', 'references', 'config.schema.json');
  assert.ok(
    fs.readFileSync(skillSchemaPath).equals(fs.readFileSync(workspaceSchemaPath)),
    'schema copies must stay byte-identical'
  );
  for (const [label, schema] of [
    ['DEFAULT_SCHEMA', sdwConfig.DEFAULT_SCHEMA],
    ['.sdw/config.schema.json', JSON.parse(fs.readFileSync(workspaceSchemaPath, 'utf8'))]
  ]) {
    const prop = schema && schema.properties && schema.properties.harness
      && schema.properties.harness.properties && schema.properties.harness.properties.effortVariants;
    assert.ok(prop, `${label} must declare harness.effortVariants`);
    assert.equal(prop.type, 'object', `${label} effortVariants must be an object`);
    assert.deepEqual(prop.default, {}, `${label} effortVariants must default to {}`);
    assert.equal(prop.additionalProperties.type, 'array');
    assert.equal(prop.additionalProperties.minItems, 1);
    assert.equal(prop.additionalProperties.uniqueItems, true);
    assert.deepEqual(prop.additionalProperties.items.enum, ['low', 'medium', 'high', 'xhigh', 'max', 'default']);
  }

  const valid = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    harness: { effortVariants: { [MODEL]: ['low', 'high', 'max'] } }
  });
  assert.equal(valid.valid, true, `valid effortVariants must pass validation: ${JSON.stringify(valid.errors)}`);

  const emptyList = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    harness: { effortVariants: { [MODEL]: [] } }
  });
  assert.equal(emptyList.valid, false, 'empty effort list must be rejected');
  assert.ok(emptyList.errors.some((e) => e.includes('harness.effortVariants')));

  const duplicate = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    harness: { effortVariants: { [MODEL]: ['low', 'low'] } }
  });
  assert.equal(duplicate.valid, false, 'duplicate effort entries must be rejected');
  assert.ok(duplicate.errors.some((e) => e.includes('harness.effortVariants')));

  const unknown = sdwConfig.validateConfigSchema({
    specsDir: '{projectRoot}/.sdw/specs',
    harness: { effortVariants: { [MODEL]: ['ultra'] } }
  });
  assert.equal(unknown.valid, false, 'unknown effort entries must be rejected');
  assert.ok(unknown.errors.some((e) => e.includes('harness.effortVariants')));
});
