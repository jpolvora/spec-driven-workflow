'use strict';

// Spec 00080 (issue #105): llmConfig per agent role — Test Authoring (Task 2, Workflows & Integration).
// Strictly asserts AC6-AC9 without touching production code. AC6/AC8/AC9 tests
// FAIL against the current implementation (no migration note, no unavailable-model
// fallback, no cross-skill honor-model instruction) and must PASS once the
// workflows-and-integration implementation lands. AC7 tests guard zero-break
// compatibility and already hold via the Task-1 core resolver.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const harnessAdapters = require('../skills/sdw-run/scripts/harness_adapters.cjs');
const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');
// Spec 00406: Tier 1 workflow fixtures pin "generic" explicitly so envelope
// and dispatch resolution never depends on the ambient host harness.
const { pinHarness } = require('./helpers/harness.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const LLM_ROLES = ['orch', 'implement', 'test', 'judge', 'reviewer', 'fixer', 'ship', 'retro', 'refine'];

// The central resolver is new. Accept either home so the implementer can pick:
// skills/sdw-config/scripts/llm_config.cjs (dedicated) or sdw_config.cjs export.
function loadResolver() {
  try {
    const dedicated = require('../skills/sdw-config/scripts/llm_config.cjs');
    if (dedicated && typeof dedicated.resolveLlmConfig === 'function') return dedicated.resolveLlmConfig;
    if (typeof dedicated === 'function') return dedicated;
  } catch (_) { /* dedicated module does not exist yet */ }
  if (sdwConfig && typeof sdwConfig.resolveLlmConfig === 'function') return sdwConfig.resolveLlmConfig;
  return null;
}

// Normalise resolver output: string model ID or { model, effort, source }.
function resolveFor(config, role, extra) {
  const resolver = loadResolver();
  assert.ok(resolver, 'resolveLlmConfig helper must exist (skills/sdw-config/scripts/llm_config.cjs or sdw_config.cjs export)');
  let out;
  let tried = [];
  const argSets = extra === undefined
    ? [[config, role], [role, config]]
    : [[config, role, extra], [role, config, extra]];
  for (const args of argSets) {
    try {
      out = resolver(...args);
      if (out !== undefined) break;
    } catch (e) {
      tried.push(e.message);
    }
  }
  assert.ok(out !== undefined, `resolveLlmConfig must resolve role "${role}" (tried both arg orders: ${tried.join(' | ')})`);
  if (typeof out === 'string') return { model: out, effort: null, source: null };
  assert.ok(out && typeof out === 'object', `resolveLlmConfig("${role}") must return a model ID string or { model, effort, source }`);
  return { model: out.model, effort: out.effort ?? null, source: out.source ?? null };
}

// Capture console.log/warn/error output while fn runs; always restores.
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

// ---------------------------------------------------------------- AC6 ---

function readSkillDocs(skillName) {
  const skillRoot = path.join(REPO_ROOT, 'skills', skillName);
  const texts = [];
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) { walk(full); continue; }
      if (entry.name.endsWith('.md')) {
        files.push(path.relative(REPO_ROOT, full));
        texts.push(fs.readFileSync(full, 'utf8'));
      }
    }
  };
  walk(skillRoot);
  return { files, combined: texts.join('\n') };
}

test('AC6: a migration note maps scattered legacy knobs to the unified llmConfig table', () => {
  const { files, combined } = readSkillDocs('sdw-config');
  assert.ok(files.length > 0, 'sdw-config skill docs must exist');

  for (const knob of ['judgeModel', 'codeReview', 'harness.subagent', 'defaultModel']) {
    assert.ok(
      combined.includes(knob),
      `Migration note must name the legacy knob "${knob}" (searched: ${files.join(', ')})`
    );
  }
  for (const role of ['implement', 'judge', 'reviewer']) {
    assert.ok(
      combined.includes(`"${role}"`) || combined.includes(`llmConfig.${role}`) || combined.includes(` ${role} `),
      `Migration note must map a legacy knob to the llmConfig "${role}" role`
    );
  }
  assert.ok(
    /before/i.test(combined) && /after/i.test(combined),
    'Migration note must show the before (scattered knobs) → after (one table) mapping'
  );
});

test('AC6: migration note carries copy-paste recipes for strong implement and cheap judge/reviewer models', () => {
  const { files, combined } = readSkillDocs('sdw-config');
  const lowered = combined.toLowerCase();
  assert.ok(lowered.includes('strong'), `Migration note must include a strong-implement recipe (searched: ${files.join(', ')})`);
  assert.ok(lowered.includes('cheap'), `Migration note must include a cheap judge/reviewer recipe (searched: ${files.join(', ')})`);

  const blocks = combined.match(/```json[\s\S]*?```/g) || [];
  const recipeBlocks = blocks.filter((b) => b.includes('llmConfig'));
  assert.ok(
    recipeBlocks.length >= 2,
    `Migration note must carry at least 2 copy-paste llmConfig recipe blocks (found ${recipeBlocks.length})`
  );
  const allRecipes = recipeBlocks.join('\n');
  assert.ok(allRecipes.includes('"implement"'), 'A recipe block must set llmConfig.implement (strong model)');
  assert.ok(
    allRecipes.includes('"judge"') && allRecipes.includes('"reviewer"'),
    'A recipe block must set llmConfig.judge and llmConfig.reviewer (cheap models)'
  );
});

// ---------------------------------------------------------------- AC7 ---

test('AC7: while llmConfig is absent, every role preserves existing resolution behaviour', () => {
  const legacy = {
    scoring: { judgeModel: 'legacy-judge', judgeEffort: 'high' },
    codeReview: { model: 'legacy-reviewer', effort: 'medium' },
    harness: { subagent: { defaultModel: 'legacy-default', defaultEffort: 'low' } }
  };
  assert.equal(resolveFor(legacy, 'judge').model, 'legacy-judge', 'judge must keep scoring.judgeModel');
  assert.equal(resolveFor(legacy, 'reviewer').model, 'legacy-reviewer', 'reviewer must keep codeReview.model');
  assert.equal(resolveFor(legacy, 'implement').model, 'legacy-default', 'implement must keep harness.subagent.defaultModel');
  assert.equal(resolveFor(legacy, 'test').model, 'legacy-default', 'test must share the implement default surface');
  for (const role of ['orch', 'fixer', 'ship', 'retro', 'refine']) {
    assert.equal(resolveFor(legacy, role).model, 'current', `Role "${role}" has no legacy knob and must inherit ("current")`);
  }

  const bare = {};
  for (const role of LLM_ROLES) {
    assert.equal(resolveFor(bare, role).model, 'current', `Bare config: role "${role}" must inherit ("current")`);
  }
});

test('AC7: envelopes and adapter dispatches record the legacy/current model when llmConfig is absent', () => {
  const config = pinHarness({
    scoring: { judgeModel: 'legacy-judge' },
    codeReview: { model: 'legacy-reviewer' },
    harness: { subagent: { defaultModel: 'legacy-default' } }
  }, 'generic');

  const judgeEnvelope = scoreEvaluator.buildJudgeEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    acs: [], diff: '', judge: {}, config, skillsRoot: 'skills'
  });
  assert.equal(judgeEnvelope.model, 'legacy-judge', 'Judge envelope must record scoring.judgeModel when llmConfig is absent');

  const reviewerEnvelope = reviewEvaluator.buildReviewerEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    reviewConfig: {}, config, skillsRoot: 'skills'
  });
  assert.equal(reviewerEnvelope.model, 'legacy-reviewer', 'Reviewer envelope must record codeReview.model when llmConfig is absent');

  const dispatch = harnessAdapters.formatDispatch(
    'generic',
    { taskId: 'task-1', title: 't', role: 'implementation', promptFile: '.sdw/state/x/task-1.prompt.md' },
    { config }
  );
  assert.ok(
    JSON.stringify(dispatch).includes('legacy-default'),
    `Implement dispatch must record harness.subagent.defaultModel when llmConfig is absent: ${JSON.stringify(dispatch)}`
  );
});

// ---------------------------------------------------------------- AC8 ---

test('AC8: a configured model unavailable in the active harness falls back to current with a role log', () => {
  const requested = 'unavailable-model-xyz';
  const config = pinHarness({ llmConfig: { implement: requested } }, 'generic');
  const task = { taskId: 'task-x', title: 'x', role: 'implementation', promptFile: '.sdw/state/x/task-x.prompt.md' };

  let dispatch;
  const { output } = captureConsole(() => {
    dispatch = harnessAdapters.formatDispatch('generic', task, { config, availableModels: ['some-other-model'] });
  });

  assert.equal(
    dispatch.model, 'current',
    `Unavailable model "${requested}" must fall back to "current" without failing the run (got "${dispatch.model}")`
  );
  assert.ok(output.includes('implement'), `Fallback log must name the role: ${output}`);
  assert.ok(output.includes(requested), `Fallback log must name the requested model: ${output}`);
  assert.ok(/fallback/i.test(output) && output.includes('current'), `Fallback log must name the fallback source: ${output}`);
});

test('AC8: judge path falls back to current and logs role, requested model, and source without failing', () => {
  const requested = 'unavailable-judge-model-xyz';
  const config = pinHarness({ llmConfig: { judge: requested } }, 'generic');

  const { result, output } = captureConsole(() => scoreEvaluator.resolveJudgeConfig({
    ...config, scoring: {},
    availableModels: ['some-other-model']
  }));
  const envelopeOut = captureConsole(() => scoreEvaluator.buildJudgeEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    acs: [], diff: '', judge: {}, config, skillsRoot: 'skills', availableModels: ['some-other-model']
  }));

  const models = [result && result.model, envelopeOut.result && envelopeOut.result.model];
  assert.ok(
    models.includes('current'),
    `Judge path must fall back to "current" for an unavailable model (got ${JSON.stringify(models)})`
  );
  const logs = `${output}\n${envelopeOut.output}`;
  assert.ok(logs.includes('judge'), `Judge fallback log must name the role: ${logs}`);
  assert.ok(logs.includes(requested), `Judge fallback log must name the requested model: ${logs}`);
  assert.ok(/fallback/i.test(logs), `Judge fallback log must name the fallback source: ${logs}`);
});

test('00221 AC4: judge fallback provenance is recorded on resolveJudgeConfig and buildJudgeEnvelope', () => {
  const requested = 'unavailable-judge-model-xyz';
  const config = pinHarness({ llmConfig: { judge: requested } }, 'generic');

  const { result: fbConfig } = captureConsole(() => scoreEvaluator.resolveJudgeConfig({
    ...config, scoring: {}, availableModels: ['some-other-model']
  }));
  assert.equal(fbConfig.requestedModel, requested);
  assert.equal(fbConfig.model, 'current');
  assert.equal(fbConfig.fallback, true);

  const { result: fbEnvelope } = captureConsole(() => scoreEvaluator.buildJudgeEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    acs: [], diff: '', judge: fbConfig, config, skillsRoot: 'skills',
    availableModels: ['some-other-model']
  }));
  assert.equal(fbEnvelope.requestedModel, requested);
  assert.equal(fbEnvelope.model, 'current');
  assert.equal(fbEnvelope.fallback, true);

  const okConfig = scoreEvaluator.resolveJudgeConfig({
    llmConfig: { judge: 'available-judge-model' },
    scoring: {}, availableModels: ['available-judge-model']
  });
  assert.equal(okConfig.requestedModel, 'available-judge-model');
  assert.equal(okConfig.model, 'available-judge-model');
  assert.equal(okConfig.fallback, false);
});

test('AC8: reviewer path falls back to current and logs role, requested model, and source without failing', () => {
  const requested = 'unavailable-reviewer-model-xyz';
  const config = pinHarness({ llmConfig: { reviewer: requested } }, 'generic');

  const { result, output } = captureConsole(() => reviewEvaluator.buildReviewerEnvelope({
    slug: 'spec', runId: 'run-1', targetRoot: process.cwd(),
    reviewConfig: {}, config, skillsRoot: 'skills', availableModels: ['some-other-model']
  }));

  assert.equal(
    result && result.model, 'current',
    `Reviewer path must fall back to "current" for an unavailable model (got "${result && result.model}")`
  );
  assert.ok(output.includes('reviewer'), `Reviewer fallback log must name the role: ${output}`);
  assert.ok(output.includes(requested), `Reviewer fallback log must name the requested model: ${output}`);
  assert.ok(/fallback/i.test(output), `Reviewer fallback log must name the fallback source: ${output}`);
});

// ---------------------------------------------------------------- AC9 ---

// skill → SKILL.md under test; refine is the second-pass section of sdw-run.
const HONOR_MATRIX = [
  ['sdw-run', 'skills/sdw-run/SKILL.md'],
  ['sdw-batch', 'skills/sdw-batch/SKILL.md'],
  ['ship', 'skills/sdw-ship-pr/SKILL.md'],
  ['review', 'skills/sdw-code-review/SKILL.md'],
  ['fixer', 'skills/sdw-fixer/SKILL.md'],
  ['retro', 'skills/sdw-retro/SKILL.md']
];

function honorWindow(text) {
  const idx = text.toLowerCase().indexOf('honor');
  if (idx === -1) return null;
  return text.slice(Math.max(0, idx - 400), idx + 800);
}

test('AC9: every skill dispatch prompt honors the envelope model or defaults to current, harness-agnostic', () => {
  const missing = [];
  for (const [skill, rel] of HONOR_MATRIX) {
    const full = path.join(REPO_ROOT, rel);
    assert.ok(fs.existsSync(full), `Skill doc must exist: ${rel}`);
    const text = fs.readFileSync(full, 'utf8');
    const window = honorWindow(text);
    const ok = window
      && /envelope/i.test(window)
      && /current/.test(window)
      && /harness/i.test(window)
      && /model/i.test(window);
    if (!ok) missing.push(skill);
  }
  assert.deepEqual(missing, [], `Skill dispatch prompts must instruct honoring the envelope model or defaulting to current in a harness-agnostic way; missing: ${missing.join(', ')}`);
});

test('AC9: the refine dispatch prompt honors the resolved model or defaults to current', () => {
  const text = fs.readFileSync(path.join(REPO_ROOT, 'skills/sdw-run/SKILL.md'), 'utf8');
  const marker = text.search(/second pass/i);
  assert.ok(marker !== -1, 'sdw-run SKILL.md must document the second-pass (refine) flow');
  const section = text.slice(marker, marker + 4000);
  const window = honorWindow(section);
  assert.ok(
    window && /envelope/i.test(window) && /current/.test(window) && /model/i.test(window),
    'The refine (second-pass) prompt must instruct honoring the resolved envelope model or defaulting to current'
  );
});

// ------------------------------------------------------------- 00406 ---
// Tier 1 isolation: a pinned-generic config resolves the same legacy model
// on every host, regardless of ambient ANTIGRAVITY_*/OPENCODE_* markers.

test('00406 AC2: pinned generic llmConfig dispatch stays deterministic under ambient host harness env', () => {
  const config = pinHarness({
    llmConfig: { implement: 'legacy-model-xyz' },
    harness: { subagent: { defaultModel: 'legacy-default' } }
  }, 'generic');
  assert.equal(config.harness.adapter, 'generic');
  const dispatch = harnessAdapters.formatDispatch(
    config.harness.adapter,
    { taskId: 'task-00406', title: 't', role: 'implementation', promptFile: '.sdw/state/x/task-00406.prompt.md' },
    { config }
  );
  assert.equal(dispatch.harness, 'generic', 'pinned generic config must dispatch as generic on any host');
  assert.ok(
    JSON.stringify(dispatch).includes('legacy-model-xyz'),
    `pinned llmConfig model must reach the dispatch: ${JSON.stringify(dispatch)}`
  );
  assert.throws(() => pinHarness(config, 'bogus-harness'), /unknown harness adapter/,
    'unknown adapter names must fail rather than fall back to host detection');
});
