'use strict';

// Spec 00184: per-dispatch llmConfig resolution. Every dispatch reads the role
// model and effort from .sdw/config.json as it reads at dispatch start. A
// mid-session edit applies from the next dispatch; an envelope already built
// for an in-flight dispatch keeps the values it resolved with.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const harnessAdapters = require('../skills/sdw-run/scripts/harness_adapters.cjs');

function writeConfig(root, llmConfig, availableModels) {
  fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    scoreMin: 9,
    llmConfig,
    availableModels,
    harness: { adapter: 'opencode' }
  }, null, 2), 'utf8');
}

function fixtureRoot(llmConfig, availableModels) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-dispatch-config-'));
  writeConfig(root, llmConfig, availableModels);
  return root;
}

function silentWarn(fn) {
  const original = console.warn;
  console.warn = () => {};
  try {
    return fn();
  } finally {
    console.warn = original;
  }
}

test('00184 AC1: a dispatch resolves the newest llmConfig and availableModels from disk', () => {
  const root = fixtureRoot({ implement: { model: 'vendor/alpha', effort: 'high' } }, ['vendor/alpha']);
  try {
    const base = {
      scoreMin: 9,
      harness: { adapter: 'opencode' },
      llmConfig: { implement: 'old/model' },
      availableModels: ['old/model']
    };
    const first = sdwRun.resolveDispatchConfig(root, {}, base);
    assert.equal(first.llmConfig.implement.model, 'vendor/alpha');
    assert.equal(first.llmConfig.implement.effort, 'high');
    assert.deepEqual(first.availableModels, ['vendor/alpha']);

    writeConfig(root, { implement: { model: 'vendor/beta', effort: 'max' } }, ['vendor/beta']);
    const second = sdwRun.resolveDispatchConfig(root, {}, base);
    assert.equal(second.llmConfig.implement.model, 'vendor/beta', 'the next dispatch sees the mid-session model change');
    assert.equal(second.llmConfig.implement.effort, 'max', 'the next dispatch sees the mid-session effort change');
    assert.deepEqual(second.availableModels, ['vendor/beta']);
    assert.equal(base.llmConfig.implement, 'old/model', 'the caller config object is not mutated');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00184 AC3: an unchanged config resolves exactly as it does today', () => {
  const root = fixtureRoot({ implement: { model: 'vendor/alpha', effort: 'high' } }, ['vendor/alpha']);
  try {
    const base = sdwRun.loadProjectConfig(root, {});
    const resolved = sdwRun.resolveDispatchConfig(root, {}, base);
    assert.deepEqual(resolved.llmConfig, base.llmConfig);
    assert.deepEqual(resolved.availableModels, base.availableModels);
    assert.equal(resolved.scoreMin, base.scoreMin, 'non-model keys keep their entry-time values');
    assert.deepEqual(resolved.harness, base.harness);
    const envelope = harnessAdapters.resolveDispatchModel(
      { role: 'implementation' },
      { config: resolved, availableModels: resolved.availableModels }
    );
    assert.equal(envelope.model, 'vendor/alpha');
    assert.equal(envelope.requestedEffort, 'high');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00184 AC2: an in-flight dispatch keeps its model; the next dispatch uses the new model', () => {
  const root = fixtureRoot({ implement: { model: 'vendor/alpha', effort: 'high' } }, ['vendor/alpha']);
  try {
    const firstConfig = sdwRun.resolveDispatchConfig(root, {}, null);
    const inFlight = harnessAdapters.resolveDispatchModel(
      { role: 'implementation' },
      { config: firstConfig, availableModels: firstConfig.availableModels }
    );
    assert.equal(inFlight.model, 'vendor/alpha');

    writeConfig(root, { implement: { model: 'vendor/beta', effort: 'max' } }, ['vendor/beta']);
    const nextConfig = sdwRun.resolveDispatchConfig(root, {}, null);
    const next = harnessAdapters.resolveDispatchModel(
      { role: 'implementation' },
      { config: nextConfig, availableModels: nextConfig.availableModels }
    );

    assert.equal(inFlight.model, 'vendor/alpha', 'the in-flight envelope is never mutated by a later config change');
    assert.equal(next.model, 'vendor/beta', 'the next dispatch uses the newest config');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00184 AC4: an unavailable newest model falls back to the current session model', () => {
  const root = fixtureRoot({ implement: 'vendor/missing' }, ['vendor/alpha']);
  try {
    const config = sdwRun.resolveDispatchConfig(root, {}, null);
    const envelope = silentWarn(() => harnessAdapters.resolveDispatchModel(
      { role: 'implementation' },
      { config, availableModels: config.availableModels }
    ));
    assert.equal(envelope.model, 'current', 'the unavailable model falls back to current session model');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
