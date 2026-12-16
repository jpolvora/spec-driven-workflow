'use strict';

// Spec 00168 (issue #251): sdw-batch maps the run-level already-implemented
// outcome (exit code 6) to already_implemented with a skip reason naming the
// delivering specification/run and continues the queue in the same invocation;
// registry-completed skips and pause/halt behavior stay unchanged.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const queue = require('../skills/sdw-batch/scripts/batch_queue.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');

function writeSpec(root, name, slug, { id = '251', source = 'github', title = 'Batch Fixture' } = {}) {
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const file = path.join(specsDir, name);
  fs.writeFileSync(file, `---
id: "${id}"
slug: ${slug}
title: "${title}"
source: ${source}
type: feature
status: ready-to-implement
specDate: 2026-12-15
---
# Specification — ${title}

## Description
Batch fixture specification.

## Acceptance Criteria
- AC1: The system shall exist.
`, 'utf8');
  return file;
}

function writeRegistry(root, rows) {
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const lines = [
    '# Specification Index',
    '',
    '| Prefix | Slug | Title | Status | Source | Spec Date | Validation | Archival Date |',
    '|---|---|---|---|---|---|---|---|',
    ...rows.map(row => `| ${row.prefix || '00168'} | ${row.slug} | ${row.title || row.slug} | ${row.status} | ${row.source || 'github'} | 2026-12-15 | PASS | - |`),
    ''
  ];
  fs.writeFileSync(path.join(specsDir, 'index.specs.md'), lines.join('\n'), 'utf8');
}

function writeState(root, runId, status, extra = {}) {
  const stateDir = path.join(root, '.sdw', 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  fs.writeFileSync(path.join(stateDir, `${runId}.state.json`), JSON.stringify({
    orchestrator: 'sdw-run',
    runId,
    status,
    specSlug: extra.specSlug || 'fixture',
    specPath: extra.specPath || null,
    deliveryCommit: extra.deliveryCommit || null,
    updatedAt: extra.updatedAt || '2026-12-15T10:00:00.000Z',
    branch: 'develop'
  }, null, 2), 'utf8');
}

function setup() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00168-batch-'));
  const alpha = writeSpec(root, '00001-alpha.md', '00001-alpha', { id: '101', title: 'Alpha Fixture' });
  const beta = writeSpec(root, '00002-beta.md', '00002-beta', { id: '102', title: 'Beta Fixture' });
  writeRegistry(root, [
    { prefix: '00001', slug: '00001-alpha', status: 'pending' },
    { prefix: '00002', slug: '00002-beta', status: 'pending' }
  ]);
  return { root, specs: [alpha, beta] };
}

function captureLogs(fn) {
  const logs = [];
  const orig = { log: console.log, warn: console.warn, error: console.error };
  const sink = (...args) => logs.push(args.join(' '));
  console.log = sink;
  console.warn = sink;
  console.error = sink;
  try {
    return { result: fn(), logs };
  } finally {
    Object.assign(console, orig);
  }
}

test('00168 AC4: delegated exit 6 marks already_implemented by delivering spec+run and continues the next item', (t) => {
  const { root, specs } = setup();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  writeState(root, 'run-alpha-delivered', 'completed', { specSlug: '00001-alpha', deliveryCommit: 'aaa111' });
  const calls = [];
  const { result, logs } = captureLogs(() => queue.runBatch(specs, {
    root,
    noSync: true,
    _invoke: ({ runId, specPath }) => {
      calls.push({ runId, specPath });
      if (specPath.includes('alpha')) {
        return sdwRun.cmdRun({
          root,
          specPath,
          runId,
          unattended: true,
          batchDelegated: true
        });
      }
      writeState(root, runId, 'completed', { specSlug: '00002-beta', deliveryCommit: 'bbb222' });
      return 0;
    }
  }));
  assert.equal(result, 0, 'the queue completes without pausing or halting');
  assert.equal(calls.length, 2, 'the next item is delegated in the same invocation');
  const manifest = queue.loadManifest(queue.loadConfig(root));
  assert.equal(manifest.status, 'completed');
  assert.equal(manifest.queue[0].status, 'already_implemented');
  assert.match(manifest.queue[0].skipReason, /already implemented by 00001-alpha \(run run-alpha-delivered\)/);
  assert.equal(manifest.queue[1].status, 'completed');
  assert.ok(calls[1].specPath.includes('beta'), 'the second item is beta');
  assert.match(logs.join('\n'), /already implemented by 00001-alpha/);
});

test('00168 AC4: exit 6 with id+source drift names the delivering specification and continues without --continue-on-error', (t) => {
  const { root } = setup();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const gamma = writeSpec(root, '00003-gamma.md', '00003-gamma', { id: '777', source: 'github', title: 'Gamma Fixture' });
  const delta = writeSpec(root, '00004-delta.md', '00004-delta', { id: '778', source: 'github', title: 'Delta Fixture' });
  writeRegistry(root, [
    { prefix: '00003', slug: '00003-gamma', status: 'pending' },
    { prefix: '00004', slug: '00004-delta', status: 'pending' }
  ]);
  writeSpec(root, '00090-delivered-gamma.md', '00090-delivered-gamma', { id: '777', source: 'github', title: 'Delivered Gamma' });
  writeState(root, 'run-gamma-source-match', 'completed', {
    specSlug: '00090-delivered-gamma',
    specPath: '.sdw/specs/00090-delivered-gamma.md',
    deliveryCommit: 'ccc333'
  });
  const delegated = [];
  const { result } = captureLogs(() => queue.runBatch([gamma, delta], {
    root,
    noSync: true,
    continueOnError: false,
    _invoke: ({ runId, specPath }) => {
      delegated.push(specPath);
      if (specPath.includes('gamma')) return queue.ALREADY_IMPLEMENTED_EXIT;
      writeState(root, runId, 'completed', { specSlug: '00004-delta', deliveryCommit: 'ddd444' });
      return 0;
    }
  }));
  assert.equal(result, 0, 'no --continue-on-error is needed for the already-implemented outcome');
  assert.equal(delegated.length, 2, 'gamma outcome skips and delta is delegated in the same invocation');
  const manifest = queue.loadManifest(queue.loadConfig(root));
  assert.equal(manifest.status, 'completed');
  assert.equal(manifest.queue[0].status, 'already_implemented');
  assert.equal(manifest.queue[0].skipReason, 'already implemented by 00090-delivered-gamma (run run-gamma-source-match)');
  assert.equal(manifest.queue[1].status, 'completed');
});

test('00168 AC4: registry-completed items stay skipped without delegation and genuine failures keep halt/pause behavior', (t) => {
  const { root, specs } = setup();
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  writeRegistry(root, [
    { prefix: '00001', slug: '00001-alpha', status: 'completed' },
    { prefix: '00002', slug: '00002-beta', status: 'pending' }
  ]);
  const calls = [];
  const { result: skipCode } = captureLogs(() => queue.runBatch(specs, {
    root,
    noSync: true,
    _invoke: ({ runId, specPath }) => {
      calls.push(specPath);
      writeState(root, runId, 'completed', { specSlug: '00002-beta', deliveryCommit: 'bbb222' });
      return 0;
    }
  }));
  assert.equal(skipCode, 0);
  assert.equal(calls.length, 1, 'registry-completed alpha is not delegated');
  assert.ok(calls[0].includes('beta'));
  const skipped = queue.loadManifest(queue.loadConfig(root));
  assert.equal(skipped.queue[0].status, 'already_implemented');
  assert.match(skipped.queue[0].skipReason, /already implemented \(index\.specs.md status: completed\)/);

  // Genuine failure still halts the queue (default continueOnError false).
  const failing = setup();
  t.after(() => fs.rmSync(failing.root, { recursive: true, force: true }));
  const failCalls = [];
  const { result: failCode } = captureLogs(() => queue.runBatch(failing.specs, {
    root: failing.root,
    noSync: true,
    _invoke: ({ specPath }) => {
      failCalls.push(specPath);
      return 1;
    }
  }));
  assert.equal(failCode, 1, 'a genuine failure still halts');
  assert.equal(failCalls.length, 1, 'the next item is not delegated after a halt');
  const halted = queue.loadManifest(queue.loadConfig(failing.root));
  assert.equal(halted.status, 'halted');
  assert.equal(halted.queue[0].status, 'failed');
  assert.equal(halted.queue[1].status, 'pending');

  // Pause statuses remain pauses.
  const pausing = setup();
  t.after(() => fs.rmSync(pausing.root, { recursive: true, force: true }));
  const { result: pauseCode } = captureLogs(() => queue.runBatch(pausing.specs, {
    root: pausing.root,
    noSync: true,
    _invoke: ({ runId }) => {
      writeState(pausing.root, runId, 'paused');
      return 4;
    }
  }));
  assert.equal(pauseCode, 4, 'dispatch pause is still propagated');
  const paused = queue.loadManifest(queue.loadConfig(pausing.root));
  assert.equal(paused.status, 'paused');
  assert.equal(paused.queue[0].status, 'awaiting_implementation');
  assert.equal(paused.queue[1].status, 'pending');
});
