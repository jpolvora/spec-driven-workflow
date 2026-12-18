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

// ---------------------------------------------------------------------------
// 00186 AC1/AC4: the shared declared-target resolver is the single count used
// by turbo Step 3 and batch preflight. TDD-red: a canonical
// `### Exact files and symbols` heading plus paragraph is invisible to
// extractExactFiles, so both consumers undercount the declared files.
// ---------------------------------------------------------------------------

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const batchQueue = require('../skills/sdw-batch/scripts/batch_queue.cjs');
const { execSync } = require('child_process');

const CANONICAL_BATCH_FILES = [
  'src/app.cjs',
  'src/helper.cjs',
  'skills/sdw-run/scripts/dag_planner.cjs',
  'tests/turbo_exact.test.cjs',
  'docs/index.html'
];

function canonicalBatchSpec(slug) {
  return [
    '---',
    `slug: ${slug}`,
    '---',
    `# ${slug}`,
    '',
    'Canonical Exact-files fixture for batch and Step 3 agreement.',
    '',
    '## Implementation Plan',
    '',
    '### Acceptance Criteria',
    '- AC1: The system shall resolve the greeting in `src/app.cjs`.',
    '- AC2: The system shall format the greeting.',
    '- AC3: The system shall preserve the turbo disclosure.',
    '',
    '### Exact files and symbols',
    '',
    '`src/app.cjs` (`resolveGreeting`), `src/helper.cjs` (`formatGreeting`), '
      + '`skills/sdw-run/scripts/dag_planner.cjs` (`resolveDeclaredTargetFiles`), '
      + '`tests/turbo_exact.test.cjs`, `docs/index.html`.',
    '',
    '### Validation commands',
    '',
    '- `node --test tests/turbo_exact.test.cjs`',
    ''
  ].join('\n');
}

test('00186 AC1 resolver: a canonical Exact-files heading yields every declared file', () => {
  const content = canonicalBatchSpec('00186-resolver');
  assert.deepEqual(
    dagPlanner.extractExactFiles(content),
    CANONICAL_BATCH_FILES,
    'the canonical heading and paragraph declare all five files'
  );
  assert.deepEqual(
    dagPlanner.resolveDeclaredTargetFiles(content, { targetRoot: process.cwd() }),
    CANONICAL_BATCH_FILES,
    'the shared resolver deduplicates the AC-prose path and returns the declared set'
  );
});

test('00186 AC4: batch preflight and Step 3 both report the canonical Exact-files count', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00186-batch-'));
  try {
    const specDir = path.join(root, '.sdw', 'specs');
    fs.mkdirSync(specDir, { recursive: true });
    for (const file of CANONICAL_BATCH_FILES) {
      const absolute = path.join(root, file);
      fs.mkdirSync(path.dirname(absolute), { recursive: true });
      fs.writeFileSync(absolute, `// fixture ${file}\n`, 'utf8');
    }
    const spec = path.join(specDir, '00186-batch-agree.md');
    fs.writeFileSync(spec, canonicalBatchSpec('00186-batch-agree'), 'utf8');
    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({ turboBatch: 'auto' }, null, 2), 'utf8');
    execSync('git init -q', { cwd: root, stdio: 'ignore' });
    execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
    execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
    execSync('git add -A', { cwd: root, stdio: 'ignore' });
    execSync('git commit -qm "baseline"', { cwd: root, stdio: 'ignore' });

    const code = batchQueue.runBatch([spec], { root, noSync: true });
    assert.equal(code, 4, 'a 3-AC, 5-file item is turbo-eligible and pauses at dispatch');

    const manifest = batchQueue.loadManifest(batchQueue.loadConfig(root));
    const item = manifest.queue[0];
    assert.equal(item.modeDecision.mode, 'turbo', 'batch preflight selects turbo');
    assert.equal(
      item.modeDecision.targetFileCount,
      CANONICAL_BATCH_FILES.length,
      'batch preflight counts every declared Exact file'
    );

    const state = stateManager.findLatestRunState(root);
    const output = state.steps[3].output;
    assert.equal(state.mode, 'turbo', 'the delegated run stays in turbo mode');
    assert.equal(output.targetFileCount, CANONICAL_BATCH_FILES.length, 'Step 3 counts the same declared set');
    assert.deepEqual(
      [...(output.targetFiles || [])].sort(),
      [...CANONICAL_BATCH_FILES].sort(),
      'the declared target set is recorded at Step 3'
    );
    assert.equal(
      output.targetFileCount,
      item.modeDecision.targetFileCount,
      'the batch preflight count equals the Step 3 guardrail count'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
