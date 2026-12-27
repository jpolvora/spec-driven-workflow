'use strict';

// Spec 00398: configured effort variants must be encoded into the spawn
// model reference as provider/model#variant across sdw-run dispatch
// (task/judge/reviewer/fixer) and sdw-ship-pr attribution, with plain
// references for absent/default/current and clamped reporting.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const harnessAdapters = require('../skills/sdw-run/scripts/harness_adapters.cjs');
const promptTemplates = require('../skills/sdw-run/scripts/prompt_templates.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const shipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');

const MODEL = 'opencode-go/deepseek-v4.1-flash';

test('00398 AC1/AC2/AC6: encodeModelReference suffixes real efforts, keeps plain for absent/default/current/invalid', () => {
  assert.equal(harnessAdapters.encodeModelReference(MODEL, 'max'), `${MODEL}#max`);
  assert.equal(harnessAdapters.encodeModelReference(MODEL, 'high'), `${MODEL}#high`);
  assert.equal(harnessAdapters.encodeModelReference(MODEL, 'default'), MODEL);
  assert.equal(harnessAdapters.encodeModelReference(MODEL, null), MODEL);
  assert.equal(harnessAdapters.encodeModelReference(MODEL, undefined), MODEL);
  assert.equal(harnessAdapters.encodeModelReference(MODEL, 'ultra'), MODEL);
  assert.equal(harnessAdapters.encodeModelReference('current', 'max'), 'current');
  assert.equal(harnessAdapters.encodeModelReference(null, 'max'), null);
  // A stale encoded suffix is replaced by the effective effort, never doubled.
  assert.equal(harnessAdapters.encodeModelReference(`${MODEL}#xhigh`, 'high'), `${MODEL}#high`);
  assert.equal(harnessAdapters.encodeModelReference(`${MODEL}#xhigh`, 'default'), MODEL);
});

test('00398 AC1/AC4/AC5: formatDispatch envelopes carry encoded modelRef for every adapter, plain model preserved', () => {
  const config = {
    llmConfig: {
      implement: { model: MODEL, effort: 'xhigh' },
      judge: { model: MODEL, effort: 'xhigh' },
      reviewer: { model: MODEL, effort: 'xhigh' },
      fixer: { model: MODEL, effort: 'xhigh' }
    },
    harness: { adapter: 'opencode', effortVariants: { [MODEL]: ['low', 'high', 'max'] } }
  };
  for (const adapter of ['antigravity', 'opencode', 'dsh', 'claude-code', 'cursor', 'muse', 'cursor-sdk', 'generic']) {
    const dispatch = harnessAdapters.formatDispatch(adapter, {
      taskId: 'task-1-impl', role: 'implementation', promptFile: '.sdw/state/x/task.prompt.md'
    }, { config });
    assert.equal(dispatch.model, MODEL, `${adapter}: plain model field preserved for fallback hosts`);
    assert.equal(dispatch.modelRef, `${MODEL}#high`, `${adapter}: clamped effective effort encoded`);
    assert.equal(dispatch.requestedEffort, 'xhigh', `${adapter}: requested effort reported`);
    assert.equal(dispatch.effectiveEffort, 'high', `${adapter}: effective effort reported`);
  }
  const opencode = harnessAdapters.formatDispatch('opencode', {
    taskId: 'task-1', role: 'implementation', model: MODEL, effort: 'max'
  }, {});
  assert.equal(opencode.modelRef, `${MODEL}#max`);
  assert.ok(opencode.command.includes(`-m ${MODEL}#max`), `opencode command keeps -m model#effort flag: ${opencode.command}`);
  const antigravity = harnessAdapters.formatDispatch('antigravity', {
    taskId: 'task-1', role: 'implementation', model: MODEL, effort: 'max'
  }, {});
  assert.equal(antigravity.modelRef, `${MODEL}#max`);
  assert.ok(antigravity.command.includes(`--model ${MODEL}`), `agy command keeps plain model flag (fallback channel): ${antigravity.command}`);
  assert.ok(antigravity.command.includes('--effort max'), `agy command carries effort flag: ${antigravity.command}`);
});

test('00398 AC2/AC6: formatDispatch emits plain modelRef for default sentinel and current model', () => {
  const def = harnessAdapters.formatDispatch('opencode', {
    taskId: 'task-1', role: 'implementation', model: MODEL, effort: 'default'
  }, {});
  assert.equal(def.modelRef, MODEL);
  assert.ok(!def.command.includes('#default'), `no #default suffix ever: ${def.command}`);

  const current = harnessAdapters.formatDispatch('opencode', {
    taskId: 'task-1', role: 'implementation', model: 'current', effort: 'max'
  }, {});
  assert.equal(current.model, 'current');
  assert.equal(current.modelRef, 'current');
  assert.ok(!current.command.includes('#'), `current gains no suffix: ${current.command}`);
});

test('00398 AC3/AC4/AC5: dispatch identity renders encoded reference, effective effort, and deviation for task/judge/reviewer/fixer', () => {
  for (const role of ['implementation', 'test_author', 'conformance_judge', 'code_reviewer', 'review_fixer', 'ship']) {
    const identity = promptTemplates.resolveDispatchIdentity(role, {
      model: MODEL, requestedEffort: 'xhigh', effectiveEffort: 'high', harness: 'opencode'
    });
    assert.equal(identity.modelRef, `${MODEL}#high`, `${role}: identity modelRef encoded with effective effort`);
    const rendered = promptTemplates.renderDispatchIdentity(identity);
    assert.ok(rendered.includes(`- Model: ${MODEL}#high`), `${role}: identity names encoded reference:\n${rendered}`);
    assert.ok(rendered.includes('- Effective effort: high'), `${role}: identity states effective effort:\n${rendered}`);
    assert.ok(rendered.includes('- Effort deviation: requested xhigh, effective high'),
      `${role}: clamp deviation stated (AC7 fallback reporting):\n${rendered}`);
    const prompt = promptTemplates.prependRoleBrief('prompt body', { ...identity, role });
    assert.ok(prompt.includes(`- Model: ${MODEL}#high`), `${role}: prompt identity uses encoded reference`);
  }
  // Raw render (no resolved identity) encodes from the effective effort too.
  const raw = promptTemplates.renderDispatchIdentity({
    provider: 'opencode-go', model: MODEL, effectiveEffort: 'max', harness: 'opencode'
  });
  assert.ok(raw.includes(`- Model: ${MODEL}#max`), `raw render encodes:\n${raw}`);
  const plain = promptTemplates.renderDispatchIdentity({
    provider: 'opencode-go', model: MODEL, effectiveEffort: 'default', harness: 'opencode'
  });
  assert.ok(plain.includes(`- Model: ${MODEL}\n`) || plain.endsWith(`- Model: ${MODEL}`) || plain.includes(`- Model: ${MODEL}\r`),
    `default sentinel renders plain model:\n${plain}`);
  assert.ok(!plain.includes('#default'), 'never emit #default');
});

test('00398 AC3/AC5: Step 4 subagent brief instructs the exact encoded reference matching the prompt identity', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-398-dispatch-'));
  try {
    const specsDir = path.join(root, '.sdw', 'specs');
    fs.mkdirSync(specsDir, { recursive: true });
    fs.writeFileSync(path.join(specsDir, 'variant-demo.md'),
      '---\nslug: variant-demo\neffort: xhigh\n---\n# Variant Demo\n## Acceptance Criteria\n- AC1: The system shall encode effort.\n', 'utf8');
    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      stateDir: '{projectRoot}/.sdw/state',
      llmConfig: { implement: { model: MODEL, effort: 'low' } },
      harness: { adapter: 'opencode', effortVariants: { [MODEL]: ['low', 'high', 'max'] } }
    }, null, 2), 'utf8');
    const state = {
      runId: 'run-398-dispatch', specSlug: 'variant-demo',
      specPath: '.sdw/specs/variant-demo.md',
      steps: { 4: { status: 'pending', tasks: {} } }
    };
    const dagPlan = {
      tasks: [{
        id: 'task-1-impl', role: 'implementation', title: 'Variant task',
        coveredAcs: ['AC1'], dependencies: [], targetFiles: ['lib/a.cjs']
      }]
    };
    const result = sdwRun.dispatchNextTask({
      targetRoot: root, state, dagPlan,
      specAcs: [{ id: 'AC1', text: 'The system shall encode effort.' }],
      specSlug: 'variant-demo', specPath: state.specPath, options: {}
    });
    assert.ok(result.ok, `Dispatch must succeed: ${result.reason || ''}`);
    assert.equal(result.envelope.harness.model, MODEL, 'plain model preserved');
    assert.equal(result.envelope.harness.modelRef, `${MODEL}#high`, 'envelope modelRef encodes clamped effort');
    assert.equal(result.envelope.harness.requestedEffort, 'xhigh');
    assert.equal(result.envelope.harness.effectiveEffort, 'high');
    assert.ok(result.envelope.subagentBrief.includes(`Use model "${MODEL}#high"`),
      `brief instructs exact encoded reference:\n${result.envelope.subagentBrief}`);
    assert.ok(result.envelope.subagentBrief.includes('use effort "high"'),
      `brief states effective effort:\n${result.envelope.subagentBrief}`);
    const prompt = fs.readFileSync(path.resolve(root, result.envelope.promptFile), 'utf8');
    assert.ok(prompt.includes(`- Model: ${MODEL}#high`), `prompt identity names encoded reference:\n${prompt.slice(0, 600)}`);
    assert.ok(prompt.includes('- Effective effort: high'), 'prompt identity states effective effort');
    assert.ok(prompt.includes('- Effort deviation: requested xhigh, effective high'), 'prompt identity states deviation');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00398 AC5/AC6: sdw-ship-pr attribution encodes configured/clamped effort, plain for default/current', () => {
  const shipConfig = (effort, extra = {}) => ({
    llmConfig: { ship: { model: 'opencode-go/hy4-flash', effort } },
    ...extra
  });
  assert.equal(
    shipPr.resolveResolutionModel(shipConfig('max'), null, 'ship'),
    'opencode-go/hy4-flash#max',
    'configured ship effort encodes into attribution');
  assert.equal(
    shipPr.resolveResolutionModel(shipConfig('default'), null, 'ship'),
    'opencode-go/hy4-flash',
    'default sentinel stays plain');
  assert.equal(
    shipPr.resolveResolutionModel(shipConfig('xhigh', {
      harness: { effortVariants: { 'opencode-go/hy4-flash': ['low', 'high'] } }
    }), null, 'ship'),
    'opencode-go/hy4-flash#high',
    'unsupported ship effort clamps through effortVariants');
  assert.equal(
    shipPr.resolveResolutionModel(shipConfig('max'), 'anthropic/claude-sonnet-4', 'ship'),
    'anthropic/claude-sonnet-4#max',
    'explicit model encodes with the role effort');
  assert.equal(
    shipPr.resolveResolutionModel({}, 'anthropic/claude-sonnet-4', 'ship'),
    'anthropic/claude-sonnet-4',
    'no configured effort invents no suffix');
  assert.equal(
    shipPr.resolveResolutionModel({}, 'anthropic/claude-sonnet-4#high', 'ship'),
    'anthropic/claude-sonnet-4#high',
    'already-encoded explicit reference preserved verbatim');
  const current = shipPr.resolveResolutionModel({ llmConfig: { ship: { model: 'current', effort: 'max' } } }, null, 'ship');
  assert.ok(current.startsWith('unknown - maybe current'), `current keeps unknown fallback, no suffix: ${current}`);
  assert.ok(!current.includes('#'), 'current attribution gains no suffix');
});
