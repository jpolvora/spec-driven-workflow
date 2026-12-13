'use strict';

// RETRO-001 (issue #145): batch resume must reconcile a paused/in-progress
// recorded run before applying the already-implemented registry skip.
// Step 6 writes the registry row to `completed` before Step 8 runs, so a
// run paused after Step 6 (Step 7 judgment pause) must still be delegated
// through `sdw-run resume` on batch resume; it must never be skipped past
// delivery as `already_implemented`. The registry skip applies only to
// items with no open run. A `failed` recorded run is treated the same way
// (CR-002): it must be delegated again with its recorded runId, never
// masked as `already_implemented` with the failure dropped.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const queue = require('../skills/sdw-batch/scripts/batch_queue.cjs');

function writeSpec(root, name, slug) {
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const file = path.join(specsDir, name);
  fs.writeFileSync(file, `---\nslug: ${slug}\ntitle: "${slug}"\n---\n# ${slug}\n\n## Acceptance Criteria\n\n- AC1: The system shall exist.\n`, 'utf8');
  return file;
}

function writeState(root, runId, status, extra = {}) {
  const stateDir = path.join(root, '.sdw', 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  fs.writeFileSync(path.join(stateDir, `${runId}.state.json`), JSON.stringify({
    runId,
    status,
    specSlug: 'fixture',
    deliveryCommit: extra.deliveryCommit || null,
    branch: extra.branch || 'develop'
  }, null, 2), 'utf8');
}

function setup() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-resume-'));
  const alpha = writeSpec(root, '00001-alpha.md', '00001-alpha');
  const beta = writeSpec(root, '00002-beta.md', '00002-beta');
  return { root, specs: [alpha, beta] };
}

function writeRegistry(root, rows) {
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const lines = [
    '# Specification Index',
    '',
    '| Prefix | Slug | Title | Status | Source | Spec Date | Validation | Archival Date |',
    '|---|---|---|---|---|---|---|---|',
    ...rows.map(row => `| ${row.prefix} | ${row.slug} | ${row.title || row.slug} | ${row.status} | local | 2026-10-21 | PASS | - |`),
    ''
  ];
  fs.writeFileSync(path.join(specsDir, 'index.specs.md'), lines.join('\n'), 'utf8');
}

function captureLogs(fn) {
  const logs = [];
  const original = console.log;
  console.log = (...args) => logs.push(args.join(' '));
  try {
    return { result: fn(), logs };
  } finally {
    console.log = original;
  }
}

// Drives the real sequence: the first run pauses at judgment (exit 5) after
// Step 6 has already synced the registry, then the registry row for the
// paused spec reads `completed` when the batch is resumed.
function pauseAtJudgment(root, specs) {
  const { result } = captureLogs(() => queue.runBatch(specs, {
    root,
    noSync: true,
    _invoke: ({ runId }) => { writeState(root, runId, 'paused'); return 5; }
  }));
  assert.equal(result, 5, 'the initial run pauses at judgment');
  const manifest = queue.loadManifest(queue.loadConfig(root));
  assert.equal(manifest.queue[0].status, 'awaiting_judgment');
  assert.ok(manifest.queue[0].runId, 'the paused item records its run id');
  return manifest;
}

test('resume: a judgment-paused run is resumed before the registry skip, even when the registry already reads completed', () => {
  const { root, specs } = setup();
  try {
    const paused = pauseAtJudgment(root, specs);
    const firstRunId = paused.queue[0].runId;

    // Step 6 delivery sync: the registry now marks alpha completed, even
    // though Step 8 (delivery) has not run yet.
    writeRegistry(root, [
      { prefix: '00001', slug: '00001-alpha', status: 'completed' },
      { prefix: '00002', slug: '00002-beta', status: 'pending' }
    ]);

    const calls = [];
    const { result } = captureLogs(() => queue.resumeBatch(paused.batchId, {
      root,
      noSync: true,
      _invoke: ({ runId, resume }) => {
        calls.push({ runId, resume });
        if (runId === firstRunId) {
          // Simulates Step 8 executing on resume.
          writeState(root, runId, 'completed', { deliveryCommit: 'step8-done' });
          return 0;
        }
        writeState(root, runId, 'paused');
        return 4;
      }
    }));

    assert.equal(result, 4, 'the queue advances past alpha and pauses on beta');
    assert.deepEqual(calls[0], { runId: firstRunId, resume: true },
      'the paused run is delegated through sdw-run resume with its recorded id, not skipped');

    const manifest = queue.loadManifest(queue.loadConfig(root), paused.batchId);
    assert.equal(manifest.queue[0].status, 'completed',
      'a run reconciled past delivery completes; it is never already_implemented');
    assert.notEqual(manifest.queue[0].status, 'already_implemented');
    assert.equal(manifest.queue[0].runId, firstRunId);
    assert.equal(manifest.queue[0].deliveryCommit, 'step8-done');
    assert.equal(manifest.queue[1].status, 'awaiting_implementation');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('resume: a paused run that pauses again on resume stays paused and blocks the next item', () => {
  const { root, specs } = setup();
  try {
    const paused = pauseAtJudgment(root, specs);
    const firstRunId = paused.queue[0].runId;

    writeRegistry(root, [
      { prefix: '00001', slug: '00001-alpha', status: 'completed' },
      { prefix: '00002', slug: '00002-beta', status: 'pending' }
    ]);

    const calls = [];
    const { result } = captureLogs(() => queue.resumeBatch(paused.batchId, {
      root,
      noSync: true,
      _invoke: ({ runId, resume }) => {
        calls.push({ runId, resume });
        writeState(root, runId, 'paused');
        return 5;
      }
    }));

    assert.equal(result, 5, 'the re-paused run pauses the queue again');
    assert.deepEqual(calls, [{ runId: firstRunId, resume: true }],
      'only the paused run is delegated; the next item is not reached');

    const manifest = queue.loadManifest(queue.loadConfig(root), paused.batchId);
    assert.equal(manifest.status, 'paused');
    assert.equal(manifest.queue[0].status, 'awaiting_judgment',
      'a still-paused run is never skipped past delivery as already_implemented');
    assert.equal(manifest.queue[0].runId, firstRunId);
    assert.equal(manifest.queue[1].status, 'pending');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('resume: an in_progress run is resumed before the registry skip', () => {
  const { root, specs } = setup();
  try {
    const config = queue.loadConfig(root);
    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-manual' }, config });
    manifest.status = 'paused';
    manifest.queue[0].status = 'in_progress';
    manifest.queue[0].runId = 'run-open';
    queue.saveManifest(config, manifest);
    writeState(root, 'run-open', 'in_progress');
    writeRegistry(root, [
      { prefix: '00001', slug: '00001-alpha', status: 'archived' },
      { prefix: '00002', slug: '00002-beta', status: 'pending' }
    ]);

    const calls = [];
    const { result } = captureLogs(() => queue.resumeBatch('batch-manual', {
      root,
      noSync: true,
      _invoke: ({ runId, resume }) => {
        calls.push({ runId, resume });
        if (runId === 'run-open') {
          writeState(root, runId, 'completed', { deliveryCommit: 'open-done' });
          return 0;
        }
        writeState(root, runId, 'paused');
        return 4;
      }
    }));

    assert.equal(result, 4);
    assert.deepEqual(calls[0], { runId: 'run-open', resume: true },
      'an in_progress recorded run resumes before any registry skip is applied');

    const updated = queue.loadManifest(config, 'batch-manual');
    assert.equal(updated.queue[0].status, 'completed');
    assert.notEqual(updated.queue[0].status, 'already_implemented');
    assert.equal(updated.queue[0].deliveryCommit, 'open-done');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('resume: a completed run state is reconciled before the registry skip, without re-execution', () => {
  const { root, specs } = setup();
  try {
    const config = queue.loadConfig(root);
    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-manual' }, config });
    manifest.status = 'paused';
    manifest.queue[0].status = 'awaiting_judgment';
    manifest.queue[0].runId = 'run-done';
    queue.saveManifest(config, manifest);
    writeState(root, 'run-done', 'completed', { deliveryCommit: 'done-123' });
    writeRegistry(root, [
      { prefix: '00001', slug: '00001-alpha', status: 'completed' },
      { prefix: '00002', slug: '00002-beta', status: 'pending' }
    ]);

    const invoked = [];
    const { result } = captureLogs(() => queue.resumeBatch('batch-manual', {
      root,
      noSync: true,
      _invoke: ({ runId }) => {
        invoked.push(runId);
        writeState(root, runId, 'paused');
        return 4;
      }
    }));

    assert.equal(result, 4, 'the queue advances to the second item and pauses there');
    assert.ok(!invoked.includes('run-done'), 'the completed run is reconciled, not delegated again');

    const updated = queue.loadManifest(config, 'batch-manual');
    assert.equal(updated.queue[0].status, 'completed',
      'a completed recorded run reconciles to completed, not already_implemented');
    assert.equal(updated.queue[0].deliveryCommit, 'done-123');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('resume: a registry-completed item with no open run is still skipped', () => {
  const { root, specs } = setup();
  try {
    const config = queue.loadConfig(root);
    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-manual' }, config });
    manifest.status = 'paused';
    queue.saveManifest(config, manifest);
    // No runId and no run state for alpha: there is no open run to reconcile.
    writeRegistry(root, [
      { prefix: '00001', slug: '00001-alpha', status: 'completed' },
      { prefix: '00002', slug: '00002-beta', status: 'pending' }
    ]);

    const calls = [];
    const { result } = captureLogs(() => queue.resumeBatch('batch-manual', {
      root,
      noSync: true,
      _invoke: ({ runId, specPath, resume }) => {
        calls.push({ runId, specPath, resume });
        writeState(root, runId, 'completed', { deliveryCommit: 'beta-done' });
        return 0;
      }
    }));

    assert.equal(result, 0);
    assert.equal(calls.length, 1, 'only the pending item with no registry completion is delegated');
    assert.ok(calls[0].specPath.includes('beta'), 'alpha is skipped, beta is delegated');

    const updated = queue.loadManifest(config, 'batch-manual');
    assert.equal(updated.queue[0].status, 'already_implemented');
    assert.match(updated.queue[0].skipReason, /already implemented/);
    assert.equal(updated.queue[1].status, 'completed');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('resume: a failed run is delegated again before the registry skip, never masked as already_implemented', () => {
  const { root, specs } = setup();
  try {
    const config = queue.loadConfig(root);
    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-failed' }, config });
    manifest.status = 'halted';
    manifest.queue[0].status = 'failed';
    manifest.queue[0].runId = 'run-failed';
    manifest.queue[0].error = 'step 8 exploded';
    queue.saveManifest(config, manifest);
    // The run failed after Step 6, so the registry already reads completed.
    writeState(root, 'run-failed', 'failed');
    writeRegistry(root, [
      { prefix: '00001', slug: '00001-alpha', status: 'completed' },
      { prefix: '00002', slug: '00002-beta', status: 'pending' }
    ]);

    const calls = [];
    let alphaAttempts = 0;
    const invoke = ({ runId }) => {
      calls.push(runId);
      if (runId === 'run-failed') {
        alphaAttempts += 1;
        if (alphaAttempts === 1) {
          writeState(root, runId, 'failed');
          return 1;
        }
        writeState(root, runId, 'completed', { deliveryCommit: 'failed-then-done' });
        return 0;
      }
      writeState(root, runId, 'paused');
      return 4;
    };

    // First resume: the failed run is re-delegated and fails again, so the
    // failure stays visible instead of becoming already_implemented exit 0.
    const first = captureLogs(() => queue.resumeBatch('batch-failed', { root, noSync: true, _invoke: invoke }));
    assert.equal(first.result, 1, 'a re-delegated run that fails again halts the queue with failure');
    assert.deepEqual(calls, ['run-failed'], 'only the failed recorded run is delegated; beta is not reached');
    let updated = queue.loadManifest(config, 'batch-failed');
    assert.equal(updated.status, 'halted');
    assert.equal(updated.queue[0].status, 'failed',
      'a failed recorded run is never rewritten as already_implemented');
    assert.match(updated.queue[0].error, /exited with code 1/);
    assert.equal(updated.queue[1].status, 'pending');

    // Second resume: the same recorded run now completes through delivery.
    const second = captureLogs(() => queue.resumeBatch('batch-failed', { root, noSync: true, _invoke: invoke }));
    assert.equal(second.result, 4, 'the queue advances past alpha and pauses on beta');
    assert.equal(calls.length, 3, 'alpha is delegated on each resume before beta is reached');
    assert.deepEqual(calls.slice(0, 2), ['run-failed', 'run-failed'],
      'the failed run is delegated again with its recorded runId before beta');
    updated = queue.loadManifest(config, 'batch-failed');
    assert.equal(updated.queue[0].status, 'completed');
    assert.equal(updated.queue[0].runId, 'run-failed');
    assert.equal(updated.queue[0].deliveryCommit, 'failed-then-done');
    assert.equal(updated.queue[0].error, null);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

for (const variant of ['absent', 'unparsable']) {
  test(`resume: a failed manifest item with an ${variant === 'absent' ? 'absent' : 'unparsable'} run state is delegated again before the registry skip`, () => {
    const { root, specs } = setup();
    try {
      const config = queue.loadConfig(root);
      const manifest = queue.createManifest({ specs, options: { batchId: 'batch-failed-missing-state' }, config });
      manifest.status = 'halted';
      manifest.queue[0].status = 'failed';
      manifest.queue[0].runId = 'run-failed';
      manifest.queue[0].error = 'step 8 exploded';
      queue.saveManifest(config, manifest);
      if (variant === 'unparsable') {
        const stateDir = path.join(root, '.sdw', 'state');
        fs.mkdirSync(stateDir, { recursive: true });
        fs.writeFileSync(path.join(stateDir, 'run-failed.state.json'), '{"runId":"run-failed","status":"failed",', 'utf8');
      }
      // Absent/unparsable run state reads as null, so the manifest `failed`
      // status alone must keep the item out of the registry skip (CR-001).
      writeRegistry(root, [
        { prefix: '00001', slug: '00001-alpha', status: 'completed' },
        { prefix: '00002', slug: '00002-beta', status: 'pending' }
      ]);

      const calls = [];
      const { result } = captureLogs(() => queue.resumeBatch('batch-failed-missing-state', {
        root,
        noSync: true,
        _invoke: ({ runId, resume }) => {
          calls.push({ runId, resume });
          if (runId === 'run-failed') {
            writeState(root, runId, 'completed', { deliveryCommit: 'recovered-done' });
            return 0;
          }
          writeState(root, runId, 'paused');
          return 4;
        }
      }));

      assert.equal(result, 4, 'the queue advances past alpha and pauses on beta');
      assert.deepEqual(calls[0], { runId: 'run-failed', resume: false },
        'the failed recorded run is delegated again with its recorded id, not skipped');
      const updated = queue.loadManifest(config, 'batch-failed-missing-state');
      assert.equal(updated.queue[0].status, 'completed',
        'a failed recorded run is never masked as already_implemented');
      assert.notEqual(updated.queue[0].status, 'already_implemented');
      assert.equal(updated.queue[0].runId, 'run-failed');
      assert.equal(updated.queue[0].deliveryCommit, 'recovered-done');
      assert.equal(updated.queue[0].error, null);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
}

test('resume: an already_implemented item with a paused recorded run is resumed, not skipped again', () => {
  const { root, specs } = setup();
  try {
    const config = queue.loadConfig(root);
    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-incident' }, config });
    manifest.status = 'paused';
    manifest.queue[0].status = 'already_implemented';
    manifest.queue[0].runId = 'run-incident';
    manifest.queue[0].skipReason = 'already implemented (index.specs.md status: completed)';
    queue.saveManifest(config, manifest);
    writeState(root, 'run-incident', 'paused');
    writeRegistry(root, [
      { prefix: '00001', slug: '00001-alpha', status: 'completed' },
      { prefix: '00002', slug: '00002-beta', status: 'pending' }
    ]);
    const calls = [];
    const { result } = captureLogs(() => queue.resumeBatch('batch-incident', {
      root,
      noSync: true,
      _invoke: ({ runId, resume }) => {
        calls.push({ runId, resume });
        writeState(root, runId, 'completed', { deliveryCommit: 'incident-done' });
        return 0;
      }
    }));
    assert.equal(result, 0);
    assert.deepEqual(calls[0], { runId: 'run-incident', resume: true });
    const updated = queue.loadManifest(config, 'batch-incident');
    assert.equal(updated.queue[0].status, 'completed');
    assert.equal(updated.queue[0].skipReason, null);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('resume: an unknown batch id is rejected without delegating anything', () => {
  const { root } = setup();
  try {
    let invoked = false;
    const code = queue.resumeBatch('batch-does-not-exist', {
      root,
      noSync: true,
      _invoke: () => { invoked = true; return 0; }
    });
    assert.equal(code, 1);
    assert.equal(invoked, false, 'no delegation happens for a missing manifest');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
