'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const promptTemplates = require('../skills/sdw-run/scripts/prompt_templates.cjs');

const GEMINI_MODELS = [
  'gemini-helium-medium',
  'gemini-helium-high',
  'gemini-helium-low',
  'gemini-4-hydrogen-low'
];

test('AC1 slashless Gemini models on antigravity resolve provider google and render it', () => {
  for (const model of GEMINI_MODELS) {
    const identity = promptTemplates.resolveDispatchIdentity('implementation', {
      model,
      effort: 'medium',
      harness: 'antigravity'
    });
    assert.equal(identity.provider, 'google', `${model} must resolve to google`);
    const rendered = promptTemplates.renderDispatchIdentity(identity);
    assert.ok(rendered.includes('- Provider: google'), `rendered identity must name google for ${model}: ${rendered}`);
    assert.ok(rendered.includes('- Model: ' + model), `rendered identity must keep model ${model}`);
  }
});

test('AC2 explicit opts.provider preserves precedence over inferred google', () => {
  const identity = promptTemplates.resolveDispatchIdentity('implementation', {
    model: 'gemini-helium-medium',
    effort: 'medium',
    harness: 'antigravity',
    provider: 'vertex'
  });
  assert.equal(identity.provider, 'vertex');
});

test('AC2 explicit judge.provider preserves precedence over inferred google', () => {
  const identity = promptTemplates.resolveDispatchIdentity('implementation', {
    model: 'gemini-helium-medium',
    harness: 'antigravity',
    judge: { provider: 'vertex', model: 'gemini-helium-medium' }
  });
  assert.equal(identity.provider, 'vertex');
});

test('AC2 explicit reviewConfig.provider preserves precedence over inferred google', () => {
  const identity = promptTemplates.resolveDispatchIdentity('code_reviewer', {
    model: 'gemini-helium-medium',
    harness: 'antigravity',
    reviewConfig: { provider: 'vertex', model: 'gemini-helium-medium' }
  });
  assert.equal(identity.provider, 'vertex');
});

test('AC2 judge scoring.judgeProvider preserves precedence over inferred google', () => {
  for (const role of ['conformance_judge', 'split_judge']) {
    const identity = promptTemplates.resolveDispatchIdentity(role, {
      model: 'gemini-helium-medium',
      harness: 'antigravity',
      config: { scoring: { judgeProvider: 'custom-judge' } }
    });
    assert.equal(identity.provider, 'custom-judge', `${role} must keep scoring.judgeProvider`);
  }
});

test('AC3 slash prefix provider is preserved when no explicit provider is set', () => {
  const identity = promptTemplates.resolveDispatchIdentity('implementation', {
    model: 'opencode-go/deepseek-v4.1-flash',
    effort: 'low',
    harness: 'opencode'
  });
  assert.equal(identity.provider, 'opencode-go');
  const rendered = promptTemplates.renderDispatchIdentity(identity);
  assert.ok(rendered.includes('- Provider: opencode-go'), rendered);
});

test('AC2 explicit provider also preserves precedence over slash prefix', () => {
  const identity = promptTemplates.resolveDispatchIdentity('implementation', {
    model: 'opencode-go/deepseek-v4.1-flash',
    provider: 'vertex'
  });
  assert.equal(identity.provider, 'vertex');
});

test('AC4 missing model keeps provider null and renders unresolved', () => {
  const identity = promptTemplates.resolveDispatchIdentity('implementation', {
    harness: 'antigravity'
  });
  assert.equal(identity.provider, null);
  assert.ok(promptTemplates.renderDispatchIdentity(identity).includes('- Provider: unresolved'));
});

test('AC4 current model keeps provider null and renders unresolved without fabricating a plan', () => {
  const identity = promptTemplates.resolveDispatchIdentity('implementation', {
    model: 'current',
    harness: 'antigravity'
  });
  assert.equal(identity.provider, null);
  const rendered = promptTemplates.renderDispatchIdentity(identity);
  assert.ok(rendered.includes('- Provider: unresolved'), rendered);
  assert.ok(!/Google AI (Plus|Pro|Ultra)/.test(rendered), rendered);
});

test('AC4 unknown slashless model keeps provider null and renders unresolved', () => {
  const identity = promptTemplates.resolveDispatchIdentity('implementation', {
    model: 'custom-local-model',
    harness: 'antigravity'
  });
  assert.equal(identity.provider, null);
  assert.ok(promptTemplates.renderDispatchIdentity(identity).includes('- Provider: unresolved'));
});

test('AC4 malformed model values degrade to null provider without throwing', () => {
  for (const model of [null, undefined, '', '   ']) {
    const identity = promptTemplates.resolveDispatchIdentity('implementation', { model });
    assert.equal(identity.provider, null);
  }
});

test('AC5 inferred google applies consistently across all dispatch roles without fabricating a plan', () => {
  const roles = [
    'implementation',
    'test_author',
    'conformance_judge',
    'split_judge',
    'code_reviewer',
    'review_fixer'
  ];
  for (const role of roles) {
    const identity = promptTemplates.resolveDispatchIdentity(role, {
      model: 'gemini-helium-medium',
      effort: 'medium',
      harness: 'antigravity'
    });
    assert.equal(identity.provider, 'google', `${role} must resolve to google`);
    const prompt = promptTemplates.prependRoleBrief('prompt body', { ...identity, role });
    assert.ok(prompt.includes('- Provider: google'), `${role} prompt must render google: ${prompt}`);
    assert.ok(!/Google AI (Plus|Pro|Ultra)/.test(prompt), `${role} prompt must not fabricate a plan: ${prompt}`);
    assert.ok(!prompt.includes('- Provider: unresolved'), `${role} prompt must not render unresolved`);
  }
});

test('AC6 slash-prefix Gemini model keeps its slash provider rather than inferred google alias', () => {
  const identity = promptTemplates.resolveDispatchIdentity('implementation', {
    model: 'vertex/gemini-helium-medium',
    harness: 'antigravity'
  });
  assert.equal(identity.provider, 'vertex');
});
