'use strict';

// sdw-batch status table: a running item's Status cell names the step being
// executed, derived from its run state (first step not completed/skipped),
// while completed/pending rows keep their plain status. Rendering stays
// pure: no manifest mutation, and a missing run state degrades silently.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const queue = require('../skills/sdw-batch/scripts/batch_queue.cjs');

function writeRunState(root, runId, steps, currentStep) {
  const stateDir = path.join(root, '.sdw', 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  fs.writeFileSync(path.join(stateDir, `${runId}.state.json`), JSON.stringify({
    runId,
    status: 'paused',
    specSlug: 'fixture',
    currentStep,
    totalSteps: 8,
    steps
  }, null, 2), 'utf8');
}

function completedSteps(upTo) {
  const names = { 1: 'ingestion', 2: 'refinement', 3: 'dag_generation', 4: 'implementation', 5: 'scoring', 6: 'delivery_commit', 7: 'code_review', 8: 'pr_preparation' };
  const steps = {};
  for (let n = 1; n <= upTo; n += 1) steps[String(n)] = { name: names[n], status: 'completed' };
  return steps;
}

function rowCells(output, slugPrefix) {
  const line = output.split('\n').find((l) => l.includes(slugPrefix));
  assert.ok(line, `expected a row for ${slugPrefix}:\n${output}`);
  return line.split('|').map((cell) => cell.trim());
}

test('running row shows the executing step derived from run state, completed/pending rows stay plain', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-step-'));
  try {
    // currentStep lags at 3 while Step 4 is executing: the label must be 4/8.
    const steps = completedSteps(3);
    steps['4'] = { name: 'implementation', status: 'awaiting_implementation' };
    writeRunState(root, 'run-live', steps, 3);
    const doneSteps = completedSteps(8);
    writeRunState(root, 'run-done', doneSteps, 8);

    const manifest = {
      batchId: 'batch-step',
      status: 'paused',
      total: 4,
      startedAt: '2026-12-16T08:00:00.000Z',
      queue: [
        { index: 0, slug: '00001-done', spec: '00001-done.md', status: 'completed', runId: 'run-done', startedAt: '2026-12-16T08:00:00.000Z', endedAt: '2026-12-16T08:10:00.000Z' },
        { index: 1, slug: '00002-live', spec: '00002-live.md', status: 'awaiting_implementation', runId: 'run-live', startedAt: '2026-12-16T08:10:00.000Z', endedAt: null },
        { index: 2, slug: '00003-ghost', spec: '00003-ghost.md', status: 'in_progress', runId: 'run-missing', startedAt: '2026-12-16T08:10:00.000Z', endedAt: null },
        { index: 3, slug: '00004-next', spec: '00004-next.md', status: 'pending', runId: null, startedAt: null, endedAt: null }
      ]
    };
    const before = JSON.parse(JSON.stringify(manifest));
    const config = { root, stateDir: path.join(root, '.sdw', 'state') };
    const output = queue.formatStatus(manifest, { config });
    assert.deepEqual(manifest, before, 'rendering must not mutate the manifest');

    assert.equal(rowCells(output, '00001-done')[2], 'completed', 'completed rows never carry a step label');
    assert.equal(rowCells(output, '00002-live')[2], 'awaiting_implementation · step 4/8 implementation');
    assert.equal(rowCells(output, '00003-ghost')[2], 'in_progress', 'a missing run state degrades to the plain status');
    assert.equal(rowCells(output, '00004-next')[2], 'pending', 'pending rows without a run stay plain');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('judge/review/shipping steps render by derivation, and a stateless render stays plain', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-step-'));
  try {
    const manifest = {
      batchId: 'batch-step-2',
      status: 'paused',
      total: 1,
      queue: [
        { index: 0, slug: '00001-live', spec: '00001-live.md', status: 'awaiting_implementation', runId: 'run-live', startedAt: '2026-12-16T08:00:00.000Z', endedAt: null }
      ]
    };
    const config = { root, stateDir: path.join(root, '.sdw', 'state') };

    const scoring = completedSteps(4);
    scoring['5'] = { name: 'scoring', status: 'awaiting_judgment' };
    writeRunState(root, 'run-live', scoring, 4);
    assert.equal(rowCells(queue.formatStatus(manifest, { config }), '00001-live')[2],
      'awaiting_implementation · step 5/8 scoring');

    const reviewing = completedSteps(6);
    reviewing['7'] = { name: 'code_review', status: 'awaiting_review' };
    writeRunState(root, 'run-live', reviewing, 6);
    assert.equal(rowCells(queue.formatStatus(manifest, { config }), '00001-live')[2],
      'awaiting_implementation · step 7/8 code_review');

    // Root-only resolution (loadConfig fallback) finds the same run state.
    assert.equal(rowCells(queue.formatStatus(manifest, { root }), '00001-live')[2],
      'awaiting_implementation · step 7/8 code_review');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
