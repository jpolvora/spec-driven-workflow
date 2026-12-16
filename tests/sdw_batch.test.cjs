'use strict';

// sdw-batch queue contract: delegation to single sdw-run runs, pause/resume
// continuity, completed-run reconciliation, failure policy, and summary output.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const CLI = path.join(__dirname, '..', 'skills', 'sdw-batch', 'scripts', 'sdw_batch.cjs');

const queue = require('../skills/sdw-batch/scripts/batch_queue.cjs');
const cli = require('../skills/sdw-batch/scripts/sdw_batch.cjs');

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
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-'));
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

test('pre-flight: a missing specification rejects the batch before any manifest exists', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-pre-'));
  try {
    let invoked = false;
    const code = queue.runBatch(['missing-spec.md'], {
      root,
      noSync: true,
      _invoke: () => { invoked = true; return 0; }
    });
    assert.equal(code, 1);
    assert.equal(invoked, false, 'no delegation happens on pre-flight failure');
    const stateDir = path.join(root, '.sdw', 'state');
    const manifests = fs.existsSync(stateDir)
      ? fs.readdirSync(stateDir).filter(name => name.startsWith('batch-'))
      : [];
    assert.equal(manifests.length, 0, 'no batch manifest is created');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('run: delegates every item to one single-spec run and completes the queue', () => {
  const { root, specs } = setup();
  try {
    const calls = [];
    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: ({ runId, specPath, resume }) => {
        calls.push({ runId, specPath, resume });
        writeState(root, runId, 'completed', { deliveryCommit: `commit-${calls.length}` });
        return 0;
      }
    }));

    assert.equal(result, 0);
    assert.equal(calls.length, 2, 'one delegation per specification');
    assert.equal(calls[0].resume, false);
    assert.notEqual(calls[0].runId, calls[1].runId, 'each item gets its own run id');

    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.equal(manifest.status, 'completed');
    assert.deepEqual(manifest.queue.map(item => item.status), ['completed', 'completed']);
    assert.equal(manifest.queue[0].deliveryCommit, 'commit-1');
    assert.equal(manifest.queue[1].deliveryCommit, 'commit-2');

    const output = logs.join('\n');
    assert.match(output, /#\s*\|\s*Spec\s*\|\s*Status\s*\|\s*Step\s*\|\s*Mode\s*\|\s*PR\s*\|\s*Start\s*\|\s*End\s*\|\s*Elapsed/, 'unified closing table is printed');
    assert.ok(output.includes('00001-alpha') && output.includes('00002-beta'), 'summary names both items');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('run: a dispatch pause records the run id, pauses the queue, and returns code 4', () => {
  const { root, specs } = setup();
  try {
    const code = queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: ({ runId }) => {
        writeState(root, runId, 'paused');
        return 4;
      }
    });
    assert.equal(code, 4);
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.equal(manifest.status, 'paused');
    assert.equal(manifest.queue[0].status, 'awaiting_implementation');
    assert.ok(manifest.queue[0].runId, 'paused item records its run id');
    assert.equal(manifest.queue[1].status, 'pending');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('run: a judgment pause records the run id, pauses the queue, and returns code 5', () => {
  const { root, specs } = setup();
  try {
    let delegatedRunId = null;
    const code = queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: ({ runId }) => {
        delegatedRunId = runId;
        writeState(root, runId, 'paused');
        return 5;
      }
    });
    assert.equal(code, 5);
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.equal(manifest.status, 'paused');
    assert.equal(manifest.queue[0].status, 'awaiting_judgment');
    assert.equal(manifest.queue[0].runId, delegatedRunId, 'judgment pause records its run id');
    assert.equal(manifest.queue[1].status, 'pending');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('resume: continues the same run and advances only after it completes', () => {
  const { root, specs } = setup();
  try {
    assert.equal(queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: ({ runId }) => { writeState(root, runId, 'paused'); return 4; }
    }), 4);

    let manifest = queue.loadManifest(queue.loadConfig(root));
    const firstRunId = manifest.queue[0].runId;
    const observed = [];

    const code = queue.resumeBatch(manifest.batchId, {
      root,
      noSync: true,
      _invoke: ({ runId, resume }) => {
        observed.push({ runId, resume });
        if (runId === firstRunId) {
          writeState(root, runId, 'completed', { deliveryCommit: 'first-done' });
          return 0;
        }
        writeState(root, runId, 'paused');
        return 4;
      }
    });

    assert.equal(code, 4, 'queue pauses on the second item after completing the first');
    assert.deepEqual(observed[0], { runId: firstRunId, resume: true }, 'the paused run is resumed, not restarted');

    manifest = queue.loadManifest(queue.loadConfig(root), manifest.batchId);
    assert.equal(manifest.queue[0].status, 'completed');
    assert.equal(manifest.queue[0].runId, firstRunId);
    assert.equal(manifest.queue[0].deliveryCommit, 'first-done');
    assert.equal(manifest.queue[1].status, 'awaiting_implementation');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('resume: a completed run state is reconciled without a second delegation', () => {
  const { root, specs } = setup();
  try {
    const config = queue.loadConfig(root);
    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-manual' }, config });
    manifest.queue[0].status = 'awaiting_implementation';
    manifest.queue[0].runId = 'run-completed';
    queue.saveManifest(config, manifest);
    writeState(root, 'run-completed', 'completed', { deliveryCommit: 'done-123' });

    const invoked = [];
    const code = queue.resumeBatch('batch-manual', {
      root,
      noSync: true,
      _invoke: ({ runId }) => {
        invoked.push(runId);
        writeState(root, runId, 'paused');
        return 4;
      }
    });

    assert.equal(code, 4, 'queue advances to the second item and pauses there');
    assert.equal(invoked.length, 1, 'the completed item is not delegated again');
    assert.notEqual(invoked[0], 'run-completed');

    const updated = queue.loadManifest(config, 'batch-manual');
    assert.equal(updated.queue[0].status, 'completed');
    assert.equal(updated.queue[0].deliveryCommit, 'done-123');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('failure: halts by default and continues with --continue-on-error', () => {
  const { root, specs } = setup();
  try {
    const halted = queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: ({ runId }) => { writeState(root, runId, 'failed'); return 1; }
    });
    assert.equal(halted, 1);
    let manifest = queue.loadManifest(queue.loadConfig(root));
    assert.equal(manifest.status, 'halted');
    assert.equal(manifest.queue[0].status, 'failed');
    assert.equal(manifest.queue[1].status, 'pending');

    fs.rmSync(path.join(root, '.sdw', 'state'), { recursive: true, force: true });

    const continued = queue.runBatch(specs, {
      root,
      noSync: true,
      continueOnError: true,
      _invoke: ({ runId, specPath }) => {
        if (specPath.includes('alpha')) { writeState(root, runId, 'failed'); return 1; }
        writeState(root, runId, 'completed', { deliveryCommit: 'second-ok' });
        return 0;
      }
    });
    assert.equal(continued, 1, 'queue finishes with errors');
    manifest = queue.loadManifest(queue.loadConfig(root));
    assert.equal(manifest.status, 'completed_with_errors');
    assert.equal(manifest.queue[0].status, 'failed');
    assert.equal(manifest.queue[1].status, 'completed');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('resume: --no-sync and --continue-on-error override the preserved manifest policy', () => {
  const { root, specs } = setup();
  const three = [...specs, writeSpec(root, '00003-gamma.md', '00003-gamma')];
  try {
    assert.equal(queue.runBatch(three, {
      root,
      _invoke: ({ runId }) => { writeState(root, runId, 'paused'); return 4; }
    }), 4);

    let manifest = queue.loadManifest(queue.loadConfig(root));
    assert.equal(manifest.policy.continueOnError, false, 'manifest policy starts without continue-on-error');
    assert.equal(manifest.policy.syncIndex, true, 'manifest policy starts with sync enabled');

    const specSync = require('../skills/sdw-spec/scripts/spec_sync.cjs');
    const originalSyncIndex = specSync.syncIndex;
    let syncCalls = 0;
    specSync.syncIndex = () => { syncCalls += 1; return true; };

    const delegated = [];
    let code;
    try {
      code = queue.resumeBatch(manifest.batchId, {
        root,
        noSync: true,
        continueOnError: true,
        _invoke: ({ runId, resume }) => {
          delegated.push({ runId, resume });
          if (resume) {
            writeState(root, runId, 'completed', { deliveryCommit: 'first-ok' });
            return 0;
          }
          if (delegated.length === 2) {
            writeState(root, runId, 'failed');
            return 1;
          }
          writeState(root, runId, 'completed', { deliveryCommit: `commit-${delegated.length}` });
          return 0;
        }
      });
    } finally {
      specSync.syncIndex = originalSyncIndex;
    }

    assert.equal(code, 1, 'the queue reports the failure after continuing');
    assert.equal(syncCalls, 0, '--no-sync suppresses spec sync even though the manifest enables it');
    assert.deepEqual(delegated.map(entry => entry.resume), [true, false, false], 'the paused run resumes and later items are delegated');
    manifest = queue.loadManifest(queue.loadConfig(root), manifest.batchId);
    assert.deepEqual(manifest.queue.map(item => item.status), ['completed', 'failed', 'completed']);
    assert.equal(manifest.status, 'completed_with_errors', '--continue-on-error overrides the manifest policy');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('review: a custom --batch-id is normalized to the batch- prefix and stays discoverable', () => {
  const { root, specs } = setup();
  try {
    const config = queue.loadConfig(root);
    const manifest = queue.createManifest({ specs, options: { batchId: 'nightly' }, config });
    assert.equal(manifest.batchId, 'batch-nightly', 'the custom id gains the discovery prefix');
    assert.ok(fs.existsSync(queue.manifestFilePath(config, 'batch-nightly')), 'the manifest uses the prefixed file name');

    assert.equal(queue.loadManifest(config).batchId, 'batch-nightly', 'resume without an id discovers the custom batch');
    assert.equal(queue.loadManifest(config, 'nightly').batchId, 'batch-nightly', 'resume with the raw id still finds it');
    assert.equal(
      queue.createManifest({ specs, options: { batchId: 'batch-manual' }, config }).batchId,
      'batch-manual',
      'an already-prefixed id is left untouched'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('review: a failed spec index sync warns the operator instead of failing silently', () => {
  const { root } = setup();
  const specSync = require('../skills/sdw-spec/scripts/spec_sync.cjs');
  const originalSyncIndex = specSync.syncIndex;
  const originalWarn = console.warn;
  const warnings = [];
  try {
    const config = queue.loadConfig(root);
    specSync.syncIndex = () => { throw new Error('index unavailable'); };
    console.warn = (...args) => warnings.push(args.join(' '));
    assert.equal(queue.triggerSpecSync(config), false, 'the sync stays non-fatal for the queue');
    assert.equal(warnings.length, 1, 'exactly one warning reaches the operator');
    assert.match(warnings[0], /spec index sync failed: index unavailable/);
  } finally {
    specSync.syncIndex = originalSyncIndex;
    console.warn = originalWarn;
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('review: resuming a completed_with_errors batch reports the failure instead of success', () => {
  const { root, specs } = setup();
  try {
    const code = queue.runBatch(specs, {
      root,
      noSync: true,
      continueOnError: true,
      _invoke: ({ runId, specPath }) => {
        if (specPath.includes('alpha')) { writeState(root, runId, 'failed'); return 1; }
        writeState(root, runId, 'completed', { deliveryCommit: 'beta-done' });
        return 0;
      }
    });
    assert.equal(code, 1, 'the run finishes with errors');

    const config = queue.loadConfig(root);
    const manifest = queue.loadManifest(config);
    assert.equal(manifest.status, 'completed_with_errors');

    const { result: resumed } = captureLogs(() => queue.resumeBatch(manifest.batchId, {
      root,
      noSync: true,
      _invoke: () => { throw new Error('a finished batch must not delegate'); }
    }));
    assert.equal(resumed, 1, 'resuming a finished-with-errors batch stays a failure');

    const after = queue.loadManifest(config, manifest.batchId);
    assert.equal(after.status, 'completed_with_errors', 'the failure is never relabeled as completed');
    assert.equal(after.queue[0].status, 'failed');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('review: an existing batch id is rejected instead of overwriting the queue', () => {
  const { root, specs } = setup();
  try {
    const config = queue.loadConfig(root);
    const first = queue.createManifest({ specs: [specs[0]], options: { batchId: 'nightly' }, config });

    assert.throws(
      () => queue.createManifest({ specs, options: { batchId: 'nightly' }, config }),
      /already exists/,
      'a colliding batch id is refused'
    );

    const reloaded = queue.loadManifest(config, 'nightly');
    assert.equal(reloaded.total, 1, 'the original queue is untouched');
    assert.equal(reloaded.createdAt, first.createdAt);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('review: a delegated exit code 3 is a failure, not a pause', () => {
  const { root, specs } = setup();
  try {
    const { result } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: ({ runId }) => { writeState(root, runId, 'paused'); return 3; }
    }));

    assert.equal(result, 1, 'the batch reports a plain failure');
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.equal(manifest.status, 'halted');
    assert.equal(manifest.queue[0].status, 'failed', 'exit 3 never maps to awaiting_grilling');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('review: --json emits one manifest document on stdout and progress on stderr', () => {
  const { root, specs } = setup();
  const stdoutChunks = [];
  const progress = [];
  const originalWrite = process.stdout.write;
  const originalLog = console.log;
  const originalError = console.error;
  let code;
  try {
    process.stdout.write = (chunk) => { stdoutChunks.push(String(chunk)); return true; };
    console.log = (...args) => { throw new Error(`unexpected stdout log: ${args.join(' ')}`); };
    console.error = (...args) => { progress.push(args.join(' ')); };
    code = queue.runBatch(specs, {
      root,
      noSync: true,
      json: true,
      _invoke: ({ runId }) => { writeState(root, runId, 'completed', { deliveryCommit: 'ok' }); return 0; }
    });
  } finally {
    process.stdout.write = originalWrite;
    console.log = originalLog;
    console.error = originalError;
    fs.rmSync(root, { recursive: true, force: true });
  }

  assert.equal(code, 0);
  const manifest = JSON.parse(stdoutChunks.join(''));
  assert.equal(manifest.status, 'completed');
  assert.equal(manifest.total, 2);
  assert.ok(progress.some(line => line.includes('Delegating')), 'progress lines move to stderr');
});

test('review: a malformed .sdw/config.json exits 1 with a clear error', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-config-'));
  try {
    fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), '{"specsDir": ', 'utf8');
    const result = spawnSync(process.execPath, [CLI, 'status', '--root', root], { encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /invalid \.sdw\/config\.json/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('skip: an implemented specification is never delegated again', () => {
  const { root, specs } = setup();
  try {
    writeRegistry(root, [
      { prefix: '00001', slug: '00001-alpha', status: 'completed' },
      { prefix: '00002', slug: '00002-beta', status: 'pending' }
    ]);
    const calls = [];
    const { result } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: ({ runId, specPath }) => {
        calls.push(specPath);
        writeState(root, runId, 'completed', { deliveryCommit: 'beta-done' });
        return 0;
      }
    }));

    assert.equal(result, 0);
    assert.equal(calls.length, 1, 'only the pending specification is delegated');
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.deepEqual(manifest.queue.map(item => item.status), ['already_implemented', 'completed']);
    assert.match(manifest.queue[0].skipReason, /already implemented/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('skip: a fully implemented queue completes with zero delegations', () => {
  const { root, specs } = setup();
  try {
    writeRegistry(root, [
      { prefix: '00001', slug: '00001-alpha', status: 'completed' },
      { prefix: '00002', slug: '00002-beta', status: 'archived' }
    ]);
    const { result } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: () => { throw new Error('a skipped specification must not delegate'); }
    }));

    assert.equal(result, 0, 'an all-skipped batch is a success');
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.deepEqual(manifest.queue.map(item => item.status), ['already_implemented', 'already_implemented']);
    assert.equal(manifest.status, 'completed');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('skip: the registry wins over stale spec frontmatter', () => {
  const { root, specs } = setup();
  try {
    fs.writeFileSync(
      specs[0],
      '---\nslug: 00001-alpha\nstatus: completed\n---\n# 00001-alpha\n\n## Acceptance Criteria\n\n- AC1: The system shall exist.\n',
      'utf8'
    );
    writeRegistry(root, [
      { prefix: '00001', slug: '00001-alpha', status: 'pending' },
      { prefix: '00002', slug: '00002-beta', status: 'pending' }
    ]);
    const calls = [];
    const { result } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: ({ runId, specPath }) => {
        calls.push(specPath);
        writeState(root, runId, 'completed', { deliveryCommit: 'done' });
        return 0;
      }
    }));

    assert.equal(result, 0);
    assert.equal(calls.length, 2, 'frontmatter status does not skip a registry-pending spec');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('skip: resume re-checks the registry before delegating a pending item', () => {
  const { root, specs } = setup();
  try {
    const { result: paused } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: ({ runId }) => { writeState(root, runId, 'paused'); return 4; }
    }));
    assert.equal(paused, 4);

    // The pending (never-started) item is the one implemented during the
    // pause; the paused item's own registry row stays pending, so its
    // recorded run resumes. A paused run whose registry row already reads
    // completed is covered by sdw_batch_resume_reconcile.test.cjs.
    writeRegistry(root, [
      { prefix: '00001', slug: '00001-alpha', status: 'pending' },
      { prefix: '00002', slug: '00002-beta', status: 'completed' }
    ]);
    const calls = [];
    const { result: resumed } = captureLogs(() => queue.resumeBatch(undefined, {
      root,
      noSync: true,
      _invoke: ({ runId, specPath }) => {
        calls.push(specPath);
        writeState(root, runId, 'completed', { deliveryCommit: 'alpha-done' });
        return 0;
      }
    }));

    assert.equal(resumed, 0);
    assert.equal(calls.length, 1, 'the pending item implemented during the pause is skipped');
    assert.ok(calls[0].includes('alpha'), 'the paused run is resumed, not the skipped pending item');
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.equal(manifest.queue[0].status, 'completed');
    assert.equal(manifest.queue[1].status, 'already_implemented');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('cli: run parses a specification list and batch options', () => {
  const options = cli.parseArgs(['run', 'a.md', 'b.md', '--continue-on-error', '--no-sync', '--batch-id', 'batch-x']);
  assert.deepEqual(options.specPaths, ['a.md', 'b.md']);
  assert.equal(options.continueOnError, true);
  assert.equal(options.noSync, true);
  assert.equal(options.batchId, 'batch-x');
  assert.equal(cli.parseArgs(['resume', 'batch-x']).batchId, 'batch-x');
});

// 00146-v01 Task 1 (AC1-AC5): status auto-shows queue table, no-batch/paused
// messaging, unknown-id error, --json stability, read-only status. TDD-red:
// AC1-AC3 fail against the legacy plain line-list renderer by design.

function captureStatus(argv) {
  const out = [];
  const err = [];
  const origLog = console.log;
  const origErr = console.error;
  console.log = (...args) => out.push(args.join(' '));
  console.error = (...args) => err.push(args.join(' '));
  let code;
  try {
    code = cli.main(argv);
  } finally {
    console.log = origLog;
    console.error = origErr;
  }
  return { code, out: out.join('\n'), err: err.join('\n') };
}

function makePausedManifest(root, batchId, slugs) {
  const specs = slugs.map((slug, i) => writeSpec(root, `${slug}.md`, slug));
  const config = queue.loadConfig(root);
  const manifest = queue.createManifest({ specs, options: { batchId }, config });
  manifest.status = 'paused';
  manifest.currentIndex = 0;
  manifest.queue[0].status = 'awaiting_implementation';
  manifest.queue[0].runId = 'run-paused-1';
  manifest.queue[0].modeDecision = { mode: 'full', basis: 'config-auto', acCount: 1, targetFileCount: 0 };
  manifest.queue[0].durationMs = 1500;
  queue.saveManifest(config, manifest);
  return { config, manifest };
}

test('00146 AC1: status without an id auto-selects the newest paused batch and prints an aligned table with paused header and resume command', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-146-ac1-'));
  try {
    const old = makePausedManifest(root, 'batch-old', ['00001-alpha', '00002-beta']);
    // Age the older manifest so newest-by-mtime discovery is deterministic.
    const oldFile = queue.manifestFilePath(old.config, old.manifest.batchId);
    const past = new Date(Date.now() - 60000);
    fs.utimesSync(oldFile, past, past);
    const fresh = makePausedManifest(root, 'batch-new', ['00001-alpha', '00002-beta']);

    const { code, out } = captureStatus(['status', '--root', root]);
    assert.equal(code, 0);
    // Newest-by-mtime auto-selection: the fresh batch id must be shown.
    assert.ok(out.includes(fresh.manifest.batchId), `expected newest batch id in output, got:\n${out}`);
    // Aligned table column vocabulary from the spec.
    for (const col of ['#', 'Spec', 'Status', 'Step', 'Mode', 'PR', 'Start', 'End', 'Elapsed']) {
      assert.ok(out.includes(col), `expected column ${col} in output, got:\n${out}`);
    }
    // Paused header names the item position and the exact resume command.
    assert.ok(/paused at item 1\/2/i.test(out), `expected "paused at item 1/2" header, got:\n${out}`);
    assert.ok(out.includes(`sdw-batch resume ${fresh.manifest.batchId}`), `expected exact resume command, got:\n${out}`);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00146 AC1 adversarial: repeated status calls and legacy manifests without optional fields render the same table', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-146-ac1adv-'));
  try {
    const { manifest } = makePausedManifest(root, 'batch-legacy', ['00001-alpha', '00002-beta']);
    // Legacy record predating any new marker: strip optional fields entirely.
    const config = queue.loadConfig(root);
    const stored = queue.loadManifest(config, manifest.batchId);
    for (const item of stored.queue) {
      delete item.modeDecision;
      delete item.prNumber;
      delete item.pullRequest;
      delete item.prState;
      delete item.durationMs;
      delete item.runId;
    }
    queue.saveManifest(config, stored);

    const first = captureStatus(['status', '--root', root]);
    const second = captureStatus(['status', '--root', root]);
    assert.equal(first.code, 0);
    assert.equal(second.out, first.out, 'repeated status attempts return identical output');
    // Missing PR / durationMs pin the exact "-" fallback cell, not just absence.
    assert.ok(first.out.includes('-'), `expected "-" placeholder for missing fields, got:\n${first.out}`);
    assert.ok(/paused at item 1\/2/i.test(first.out), `expected paused header for legacy record, got:\n${first.out}`);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00146 AC2: status with no batch manifest prints No batch running guidance and exits 0', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-146-ac2-'));
  try {
    const { code, out } = captureStatus(['status', '--root', root]);
    assert.equal(code, 0, `expected exit 0 with no manifest, got ${code}: ${out}`);
    // Exact fallback wording pinned (not a notEqual check against the old message).
    assert.ok(out.includes('No batch running'), `expected exact "No batch running" fallback, got:\n${out}`);
    assert.ok(out.includes('sdw-batch run <specPath...>'), `expected start guidance, got:\n${out}`);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00146 AC3: status with an explicit unknown batch id exits non-zero naming that id', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-146-ac3-'));
  try {
    const { code, out, err } = captureStatus(['status', '--root', root, '--batch-id', 'batch-does-not-exist']);
    const combined = `${out}\n${err}`;
    assert.notEqual(code, 0, `expected non-zero exit for unknown id, got ${code}`);
    // Exact fallback: the error must name the requested id verbatim.
    assert.ok(combined.includes('batch-does-not-exist'), `expected error naming the id, got:\n${combined}`);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00146 AC4: status --json prints byte-identical raw manifest JSON', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-146-ac4-'));
  try {
    const { config, manifest } = makePausedManifest(root, 'batch-json', ['00001-alpha', '00002-beta']);
    const raw = fs.readFileSync(queue.manifestFilePath(config, manifest.batchId), 'utf8');
    const { code, out } = captureStatus(['status', '--root', root, '--batch-id', manifest.batchId, '--json']);
    assert.equal(code, 0);
    assert.equal(`${out.trim()}\n`, raw, 'stdout must be byte-identical to the raw manifest file');
    assert.deepEqual(JSON.parse(out), JSON.parse(raw));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00146 AC5: status while a batch/run is in flight writes neither the manifest nor sdw-run run state (producer: sdw-run)', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-146-ac5-'));
  try {
    const { config, manifest } = makePausedManifest(root, 'batch-readonly', ['00001-alpha', '00002-beta']);
    // In-flight run state produced by the external sdw-run consumer/producer.
    writeState(root, 'run-paused-1', 'paused');
    const manifestFile = queue.manifestFilePath(config, manifest.batchId);
    const runFile = path.join(root, '.sdw', 'state', 'run-paused-1.state.json');
    const beforeManifest = fs.readFileSync(manifestFile, 'utf8');
    const beforeRun = fs.readFileSync(runFile, 'utf8');
    const beforeManifestMtime = fs.statSync(manifestFile).mtimeMs;
    const beforeRunMtime = fs.statSync(runFile).mtimeMs;

    const { code } = captureStatus(['status', '--root', root, '--batch-id', manifest.batchId]);
    assert.equal(code, 0);

    assert.equal(fs.readFileSync(manifestFile, 'utf8'), beforeManifest, 'manifest content must be byte-identical');
    assert.equal(fs.readFileSync(runFile, 'utf8'), beforeRun, 'run state content must be byte-identical');
    assert.equal(fs.statSync(manifestFile).mtimeMs, beforeManifestMtime, 'manifest mtime must be unchanged');
    assert.equal(fs.statSync(runFile).mtimeMs, beforeRunMtime, 'run state mtime must be unchanged');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// 00146-v01 Task 2 (AC6-AC10): transition auto-show during run/resume,
// unified closing table, render-failure isolation, --json suppression.
// TDD-red: run/resume never render the queue table today (no formatStatus
// call outside `status`), printSummary uses its own legacy format, and
// transition renders have no best-effort guard by design.

const NEW_QUEUE_HEADER_RE = /#\s*\|\s*Spec\s*\|\s*Status\s*\|\s*Step\s*\|\s*Mode\s*\|\s*PR\s*\|\s*Start\s*\|\s*End\s*\|\s*Elapsed/;

function rowFor(output, slug, fragment) {
  const line = output.split('\n').find(entry => entry.includes(slug) && (!fragment || entry.includes(fragment)));
  assert.ok(line, `expected a table row for ${slug}, got:\n${output}`);
  return line;
}

function captureAll(fn) {
  const logs = [];
  const errs = [];
  const chunks = [];
  const origLog = console.log;
  const origErr = console.error;
  const origWrite = process.stdout.write;
  console.log = (...args) => logs.push(args.join(' '));
  console.error = (...args) => errs.push(args.join(' '));
  process.stdout.write = chunk => { chunks.push(String(chunk)); return true; };
  let result;
  try {
    result = fn();
  } finally {
    console.log = origLog;
    console.error = origErr;
    process.stdout.write = origWrite;
  }
  return { result, logs: logs.join('\n'), errs: errs.join('\n'), stdout: chunks.join('') };
}

test('00146 AC6: run prints the full all-pending queue table after creation before the first delegation', () => {
  const { root, specs } = setup();
  const beforeSpecs = specs.map(file => fs.readFileSync(file, 'utf8'));
  try {
    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: ({ runId }) => { writeState(root, runId, 'completed', { deliveryCommit: 'ok' }); return 0; }
    }));
    assert.equal(result, 0);
    const firstDelegation = logs.findIndex(line => line.includes('Delegating'));
    assert.notEqual(firstDelegation, -1, 'expected a delegation line in run output');
    const head = logs.slice(0, firstDelegation).join('\n');
    assert.match(head, NEW_QUEUE_HEADER_RE, 'expected the queue table header before the first delegation');
    assert.ok(head.includes('Batch ID:'), 'expected the table batch line before the first delegation');
    for (const slug of ['00001-alpha', '00002-beta']) {
      assert.match(head, new RegExp(slug + '[^\\n]*pending'), `expected ${slug} pending in the init table`);
    }
    // Read-only inputs: the spec files themselves are untouched by the run.
    specs.forEach((file, index) => assert.equal(fs.readFileSync(file, 'utf8'), beforeSpecs[index], 'spec input must be unchanged'));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00146 AC7: a multi-item run re-renders the full table after each transition with updated statuses', () => {
  const { root, specs } = setup();
  try {
    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: ({ runId }) => { writeState(root, runId, 'completed', { deliveryCommit: 'ok' }); return 0; }
    }));
    assert.equal(result, 0);
    const output = logs.join('\n');
    const tables = output.split('Batch ID:').length - 1;
    assert.ok(tables >= 3, `expected init + per-transition renders (>=3 tables), got ${tables}:\n${output}`);
    assert.match(output, NEW_QUEUE_HEADER_RE, 'expected the unified queue table vocabulary in transition renders');
    assert.ok(!output.includes('SDW Batch Execution Summary'), 'exactly one table format: no legacy summary marker');
    const lastTable = output.slice(output.lastIndexOf('Batch ID:'));
    assert.match(lastTable, /00001-alpha[^\n]*completed/, 'expected the final table to show the first item completed');
    assert.match(lastTable, /00002-beta[^\n]*completed/, 'expected the final table to show the second item completed');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00146 AC7 adversarial: pause-then-resume re-renders from the current in-memory manifest with distinct pause outcomes', () => {
  const { root, specs } = setup();
  try {
    const first = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: ({ runId }) => { writeState(root, runId, 'paused'); return 4; }
    }));
    assert.equal(first.result, 4);
    const firstOut = first.logs.join('\n');
    assert.match(firstOut, NEW_QUEUE_HEADER_RE, 'expected the queue table in the pause render');
    assert.match(firstOut, /paused at item 1\/2/i, 'expected the paused header naming item 1/2');
    assert.match(firstOut, /00001-alpha[^\n]*awaiting_implementation/, 'expected the paused row in the pause render');

    const resumed = captureLogs(() => queue.resumeBatch(undefined, {
      root,
      noSync: true,
      _invoke: ({ runId, resume }) => {
        if (resume) { writeState(root, runId, 'completed', { deliveryCommit: 'alpha-done' }); return 0; }
        writeState(root, runId, 'paused');
        return 5;
      }
    }));
    assert.equal(resumed.result, 5, 'queue pauses on the second item with the distinct judgment outcome');
    const resumedOut = resumed.logs.join('\n');
    assert.match(resumedOut, NEW_QUEUE_HEADER_RE, 'expected the queue table in the resume renders');
    assert.match(resumedOut, /00001-alpha[^\n]*completed/, 'expected the resumed item completed in the resume render');
    assert.match(resumedOut, /00002-beta[^\n]*awaiting_judgment/, 'expected the distinct second pause outcome in the resume render');
    assert.match(resumedOut, /paused at item 2\/2/i, 'expected the paused header naming item 2/2');

    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.deepEqual(manifest.queue.map(item => item.status), ['completed', 'awaiting_judgment']);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00146 AC7 adversarial: failure after completion records the exact fallback error and a halted table', () => {
  const { root, specs } = setup();
  try {
    let calls = 0;
    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: ({ runId, specPath }) => {
        calls += 1;
        // Failure-after-success: the second delegation exits 0 but records
        // no completed run state, so the queue must record the exact
        // exited-0-without-completing fallback (not a generic failure).
        if (specPath.includes('alpha')) { writeState(root, runId, 'completed', { deliveryCommit: 'first-ok' }); return 0; }
        return 0;
      }
    }));
    assert.equal(result, 1, 'the halted queue reports failure');
    assert.equal(calls, 2, 'both items are attempted in order');
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.equal(manifest.status, 'halted');
    assert.equal(manifest.queue[0].status, 'completed');
    assert.equal(manifest.queue[0].deliveryCommit, 'first-ok', 'the earlier success keeps its delegation outcome');
    assert.equal(manifest.queue[1].status, 'failed');
    assert.equal(
      manifest.queue[1].error,
      `Run "${manifest.queue[1].runId}" exited 0 without completing`,
      'the failure pins the exact fallback error text'
    );
    const output = logs.join('\n');
    assert.match(output, NEW_QUEUE_HEADER_RE, 'expected the queue table in the halted render');
    assert.match(output, /halted: item 2 failed: /, 'expected the halted header naming item 2 with its error');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00146 AC7: skipped (already_implemented) items appear in transition renders', () => {
  const { root, specs } = setup();
  try {
    writeRegistry(root, [
      { prefix: '00001', slug: '00001-alpha', status: 'completed' },
      { prefix: '00002', slug: '00002-beta', status: 'pending' }
    ]);
    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: ({ runId }) => { writeState(root, runId, 'completed', { deliveryCommit: 'beta-done' }); return 0; }
    }));
    assert.equal(result, 0);
    const output = logs.join('\n');
    assert.match(output, NEW_QUEUE_HEADER_RE, 'expected the queue table in transition renders');
    assert.match(rowFor(output, '00001-alpha'), /already_implemented/, 'expected the skipped item in the rendered table');
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.deepEqual(manifest.queue.map(item => item.status), ['already_implemented', 'completed']);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00146 AC7: an open pull request pauses as awaiting_merge with a re-rendered table (producer: sdw-run run state)', () => {
  const { root, specs } = setup();
  try {
    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      autoMerge: true,
      _invoke: ({ runId }) => {
        // External sdw-run producer record: completed run with an OPEN pull
        // request, so the queue must pause as awaiting_merge (AC7 status).
        fs.writeFileSync(
          path.join(root, '.sdw', 'state', `${runId}.state.json`),
          JSON.stringify({ runId, status: 'completed', specSlug: 'fixture', deliveryCommit: 'c1', branch: 'develop', pullRequest: { number: 7, state: 'OPEN' } }, null, 2),
          'utf8'
        );
        return 0;
      }
    }));
    assert.equal(result, 1, 'the queue pauses while the pull request is unmerged');
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.equal(manifest.queue[0].status, 'awaiting_merge');
    assert.equal(manifest.queue[1].status, 'pending', 'the next item is not delegated while paused');
    const output = logs.join('\n');
    assert.match(output, NEW_QUEUE_HEADER_RE, 'expected the queue table in the awaiting_merge render');
    assert.match(rowFor(output, '00001-alpha', 'awaiting_merge'), /awaiting_merge/, 'expected the awaiting_merge row in the rendered table');
    assert.match(output, /paused at item 1\/2/i, 'expected the paused header naming item 1/2');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00146 AC8: the terminal closing table is the shared formatStatus render, leaving exactly one table format', () => {
  const { root, specs } = setup();
  try {
    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: ({ runId }) => { writeState(root, runId, 'completed', { deliveryCommit: 'ok' }); return 0; }
    }));
    assert.equal(result, 0);
    const output = logs.join('\n');
    // Derived from the named consumer outside this transition path: the
    // `status` case in sdw_batch.cjs (the only formatStatus caller today).
    // Run/resume closing output must share its renderer byte-for-byte.
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.ok(output.includes(queue.formatStatus(manifest)), 'expected the closing table to match the shared status renderer verbatim');
    assert.ok(!output.includes('SDW Batch Execution Summary'), 'exactly one table format: no legacy summary marker');
    assert.ok(!output.includes('Delivery Commit'), 'exactly one column vocabulary: no legacy summary columns');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00146 AC8: printSummary routes terminal states through the shared renderer and keeps the Retro Follow-Ups block', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-146-ac8-'));
  try {
    for (const status of ['completed', 'completed_with_errors', 'halted', 'paused']) {
      const manifest = {
        batchId: 'batch-fixture',
        status,
        total: 2,
        currentIndex: status === 'paused' ? 0 : 1,
        queue: [
          { index: 0, slug: '00001-alpha', spec: '00001-alpha.md', status: status === 'halted' ? 'failed' : 'completed', error: status === 'halted' ? 'boom' : null, runId: 'run-1', modeDecision: { mode: 'full', basis: 'config-auto' }, durationMs: 1200 },
          { index: 1, slug: '00002-beta', spec: '00002-beta.md', status: status === 'completed' ? 'completed' : 'pending', error: null, runId: null, durationMs: null }
        ]
      };
      const { logs } = captureAll(() => queue.printSummary(manifest, {}));
      assert.ok(logs.includes(queue.formatStatus(manifest)), `expected printSummary(${status}) to embed the shared renderer output`);
      assert.ok(!logs.includes('SDW Batch Execution Summary'), `expected no legacy summary marker for ${status}`);
    }

    const followUpManifest = {
      batchId: 'batch-fixture',
      status: 'completed',
      total: 1,
      currentIndex: 0,
      queue: [{
        index: 0, slug: '00001-alpha', spec: '00001-alpha.md', status: 'completed', error: null, runId: 'run-1', durationMs: 500,
        retroFollowUp: { status: 'queued', candidates: 1, bySeverity: { high: 1 }, queued: [{ spec: 'retro-1.md' }], failures: [] }
      }]
    };
    const withFollowUps = captureAll(() => queue.printSummary(followUpManifest, {}));
    assert.ok(withFollowUps.logs.includes(queue.formatStatus(followUpManifest)), 'expected the shared table above the follow-ups');
    assert.ok(withFollowUps.logs.includes('Retro Follow-Ups'), 'expected the Retro Follow-Ups block retained after the closing table');

    const jsonOut = captureAll(() => queue.printSummary(followUpManifest, { json: true }));
    assert.deepEqual(JSON.parse(jsonOut.stdout), followUpManifest, 'expected the --json branch to emit raw manifest JSON only');
    assert.equal(jsonOut.logs, '', 'expected no human table on stdout under --json');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00146 AC8: resuming an already-finished batch closes with the unified table (consumer: already-finished resumeBatch)', () => {
  const { root, specs } = setup();
  try {
    const code = queue.runBatch(specs, {
      root,
      noSync: true,
      continueOnError: true,
      _invoke: ({ runId, specPath }) => {
        if (specPath.includes('alpha')) { writeState(root, runId, 'failed'); return 1; }
        writeState(root, runId, 'completed', { deliveryCommit: 'beta-done' });
        return 0;
      }
    });
    assert.equal(code, 1);
    const config = queue.loadConfig(root);
    const finished = queue.loadManifest(config);

    const { result, logs } = captureLogs(() => queue.resumeBatch(finished.batchId, {
      root,
      noSync: true,
      _invoke: () => { throw new Error('a finished batch must not delegate'); }
    }));
    assert.equal(result, 1, 'resuming a finished-with-errors batch stays a failure');
    const output = logs.join('\n');
    const after = queue.loadManifest(config, finished.batchId);
    assert.ok(output.includes(queue.formatStatus(after)), 'expected the already-finished close to use the shared renderer');
    assert.ok(!output.includes('SDW Batch Execution Summary'), 'exactly one table format on the already-finished path');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00146 AC9: a throwing transition render leaves the delegation outcome unchanged and the queue advancing', () => {
  const { root, specs } = setup();
  const origLog = console.log;
  const logs = [];
  let armed = true;
  console.log = (...args) => {
    const text = args.join(' ');
    // Forced render-throw seam: the transition table is the render carrying
    // the batch line, so fail exactly that emission. The queue must catch it
    // (best-effort) and continue with the delegation outcome unchanged.
    if (armed && text.includes('Batch ID:')) { armed = false; throw new Error('forced transition render failure'); }
    logs.push(text);
  };
  let code;
  let threw = null;
  try {
    try {
      code = queue.runBatch(specs, {
        root,
        noSync: true,
        _invoke: ({ runId }) => { writeState(root, runId, 'completed', { deliveryCommit: `ok-${runId}` }); return 0; }
      });
    } catch (err) {
      threw = err;
    }
    assert.equal(threw, null, `a throwing transition render must never escape the queue, got: ${threw && threw.message}`);
    assert.equal(code, 0, 'the queue still reports success');
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.deepEqual(manifest.queue.map(item => item.status), ['completed', 'completed'], 'the queue advances past the failed render');
    assert.ok(manifest.queue.every(item => item.deliveryCommit && item.deliveryCommit.startsWith('ok-')), 'delegation outcomes are recorded unchanged');
  } finally {
    console.log = origLog;
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00146 AC10: --json run emits one manifest document with no human transition tables (consumer: --json machine reader)', () => {
  const { root, specs } = setup();
  try {
    const { result, logs, errs, stdout } = captureAll(() => queue.runBatch(specs, {
      root,
      noSync: true,
      json: true,
      _invoke: ({ runId }) => { writeState(root, runId, 'completed', { deliveryCommit: 'ok' }); return 0; }
    }));
    assert.equal(result, 0);
    const manifest = JSON.parse(stdout);
    assert.equal(manifest.status, 'completed', 'expected the single stdout document to be the completed manifest');
    assert.equal(manifest.total, 2);
    for (const text of [stdout, logs, errs]) {
      assert.ok(!text.includes('Batch ID:'), `expected no human transition table, got:\n${text}`);
      assert.ok(!text.includes('-+-'), 'expected no table rule lines outside the machine document');
      assert.ok(!/paused at item/i.test(text), 'expected no state-sentence header outside the machine document');
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00146 AC10: --json resume emits one manifest document with no human transition tables', () => {
  const { root, specs } = setup();
  try {
    assert.equal(queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: ({ runId }) => { writeState(root, runId, 'paused'); return 4; }
    }), 4);
    const { result, logs, errs, stdout } = captureAll(() => queue.resumeBatch(undefined, {
      root,
      noSync: true,
      json: true,
      _invoke: ({ runId }) => { writeState(root, runId, 'completed', { deliveryCommit: 'ok' }); return 0; }
    }));
    assert.equal(result, 0);
    const manifest = JSON.parse(stdout);
    assert.deepEqual(manifest.queue.map(item => item.status), ['completed', 'completed']);
    for (const text of [stdout, logs, errs]) {
      assert.ok(!text.includes('Batch ID:'), `expected no human transition table, got:\n${text}`);
      assert.ok(!text.includes('-+-'), 'expected no table rule lines outside the machine document');
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00146 AC7/AC8 adversarial: legacy manifest items without optional fields render in transition tables without new state', () => {
  const { root, specs } = setup();
  try {
    const config = queue.loadConfig(root);
    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-legacy' }, config });
    // Legacy record predating any new marker: strip every optional field.
    for (const item of manifest.queue) {
      delete item.modeDecision;
      delete item.prNumber;
      delete item.pullRequest;
      delete item.prState;
      delete item.durationMs;
      delete item.runId;
    }
    queue.saveManifest(config, manifest);

    const { result, logs } = captureLogs(() => queue.resumeBatch('batch-legacy', {
      root,
      noSync: true,
      _invoke: ({ runId }) => { writeState(root, runId, 'paused'); return 4; }
    }));
    assert.equal(result, 4);
    const output = logs.join('\n');
    assert.match(output, NEW_QUEUE_HEADER_RE, 'expected the queue table in the legacy pause render');
    assert.match(output, /paused at item 1\/2/i, 'expected the paused header for the legacy record');
    const pendingRow = rowFor(output, '00002-beta');
    assert.match(pendingRow, /pending/, 'expected the untouched legacy item still pending in the render');
    assert.match(pendingRow, /\|\s*-\s*\|/, 'expected "-" placeholder cells for the legacy item without optional fields');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// 00146-v01 Task 3 (AC11-AC15): in-memory transition renders, aligned columns
// from existing fields, ellipsis truncation with exact --json data,
// "-" fallbacks, and header state sentences. The implementation (task-1/2)
// already renders these, so these assertions verify the contract.

test('00146 AC11: transition renders use the in-memory manifest with no extra manifest reads and no new persisted files', () => {
  const { root, specs } = setup();
  const origRead = fs.readFileSync;
  const origWrite = fs.writeFileSync;
  const batchReads = [];
  const batchWrites = [];
  const isBatchManifest = value => /^batch-.*\.json$/.test(path.basename(String(value)));
  fs.readFileSync = (...args) => {
    if (isBatchManifest(args[0])) {
      batchReads.push(path.basename(String(args[0])));
      throw new Error(`banned manifest re-read during transition render: ${args[0]}`);
    }
    return origRead(...args);
  };
  fs.writeFileSync = (...args) => {
    if (isBatchManifest(args[0])) batchWrites.push(path.basename(String(args[0])));
    return origWrite(...args);
  };
  let result;
  let output;
  try {
    const captured = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: ({ runId }) => { writeState(root, runId, 'completed', { deliveryCommit: 'ok' }); return 0; }
    }));
    result = captured.result;
    output = captured.logs.join('\n');
  } finally {
    fs.readFileSync = origRead;
    fs.writeFileSync = origWrite;
  }
  try {
    assert.equal(result, 0, 'the queue completes without re-reading the manifest');
    assert.deepEqual(batchReads, [], 'no manifest reads beyond the in-memory render');
    assert.ok(batchWrites.length > 0, 'the existing queue saves still persist');
    assert.match(output, NEW_QUEUE_HEADER_RE, 'transition tables still render from the in-memory manifest');
    // No new persisted state: exactly one batch manifest on disk.
    const stateDir = path.join(root, '.sdw', 'state');
    const batchFiles = fs.readdirSync(stateDir).filter(name => isBatchManifest(name));
    assert.equal(batchFiles.length, 1, `expected exactly one batch manifest, got: ${batchFiles.join(', ')}`);
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.deepEqual(manifest.queue.map(item => item.status), ['completed', 'completed']);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00146 AC12: the human table derives aligned columns from existing item fields with no new persisted state (consumer: status case in sdw_batch.cjs)', () => {
  const manifest = {
    batchId: 'batch-ac12',
    status: 'in_progress',
    total: 2,
    currentIndex: 0,
    queue: [
      { index: 0, slug: '00001-alpha', spec: '00001-alpha.md', status: 'completed', runId: 'run-1', modeDecision: { mode: 'turbo', basis: 'config-auto' }, pullRequest: { number: 12, state: 'OPEN' }, durationMs: 2500 },
      { index: 1, slug: '00002-beta', spec: '00002-beta.md', status: 'pending', runId: null, modeDecision: null, durationMs: null }
    ]
  };
  const before = JSON.parse(JSON.stringify(manifest));
  const output = queue.formatStatus(manifest);
  assert.deepEqual(manifest, before, 'rendering adds no new persisted fields');
  const lines = output.split('\n');
  const headerIdx = lines.findIndex(line => NEW_QUEUE_HEADER_RE.test(line));
  assert.notEqual(headerIdx, -1, `expected the column header, got:\n${output}`);
  const rowLines = lines.slice(headerIdx + 2, headerIdx + 4);
  assert.equal(rowLines.length, 2, `expected two data rows, got:\n${output}`);
  const pipePositions = line => line.split('').map((ch, i) => (ch === '|' ? i : -1)).filter(i => i >= 0);
  const expected = pipePositions(lines[headerIdx]);
  for (const row of rowLines) {
    assert.deepEqual(pipePositions(row), expected, `columns must align:\n${lines[headerIdx]}\n${row}`);
  }
  const cells = row => row.split('|').map(cell => cell.trim());
  assert.deepEqual(cells(rowLines[0]).slice(0, 9), ['1', '00001-alpha', 'completed', '-', 'turbo:config-auto', '#12 OPEN', '-', '-', '2s']);
  assert.deepEqual(cells(rowLines[1]).slice(0, 9), ['2', '00002-beta', 'pending', '-', '-', '-', '-', '-', '-']);
});

test('00146 AC13: a slug past the bounded Spec width truncates with an ellipsis while --json keeps exact data (consumer: --json machine reader)', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-146-ac13-'));
  try {
    const full = `00001-${'a'.repeat(60)}`;
    assert.ok(full.length > 40, 'fixture slug must exceed the bounded Spec width');
    const { manifest } = makePausedManifest(root, 'batch-long', [full, '00002-beta']);
    const truncated = `${full.slice(0, 39)}…`;
    const { code, out } = captureStatus(['status', '--root', root, '--batch-id', manifest.batchId]);
    assert.equal(code, 0);
    const row = rowFor(out, truncated.slice(0, 20));
    assert.ok(row.includes(truncated), `expected the exact ellipsis truncation, got:\n${out}`);
    assert.ok(!row.includes(full), 'the Spec column cell must not carry the full slug');
    assert.match(row, /…/, 'expected the U+2026 ellipsis marker');
    const json = captureStatus(['status', '--root', root, '--batch-id', manifest.batchId, '--json']);
    assert.equal(json.code, 0);
    assert.ok(json.out.includes(full), 'the --json path retains the exact slug data');
    assert.deepEqual(JSON.parse(json.out).queue[0].slug, full);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00146 AC14: missing PR text or durationMs renders exactly "-" in the PR and Elapsed cells', () => {
  const manifest = {
    batchId: 'batch-ac14',
    status: 'in_progress',
    total: 3,
    currentIndex: 0,
    queue: [
      { index: 0, slug: '00001-alpha', spec: '00001-alpha.md', status: 'completed', runId: 'run-1' },
      { index: 1, slug: '00002-beta', spec: '00002-beta.md', status: 'in_progress', runId: 'run-2', durationMs: null },
      { index: 2, slug: '00003-gamma', spec: '00003-gamma.md', status: 'pending', runId: null, pullRequest: { number: 7 }, durationMs: 1500 }
    ]
  };
  const output = queue.formatStatus(manifest);
  const cells = slug => rowFor(output, slug).split('|').map(cell => cell.trim());
  // Exact fallback pins: the cell is "-", not merely the absence of data.
  assert.equal(cells('00001-alpha')[5], '-', 'missing PR text renders exactly "-"');
  assert.equal(cells('00001-alpha')[8], '-', 'missing durationMs renders exactly "-" in Elapsed');
  assert.equal(cells('00001-alpha')[4], '-', 'missing modeDecision renders exactly "-"');
  assert.equal(cells('00002-beta')[5], '-', 'missing PR text renders exactly "-"');
  assert.equal(cells('00002-beta')[8], '-', 'null durationMs renders exactly "-" in Elapsed');
  assert.equal(cells('00003-gamma')[5], '#7', 'a PR number without state renders the bare number');
  assert.equal(cells('00003-gamma')[6], '-', 'a legacy item without stamps renders "-" Start');
  assert.equal(cells('00003-gamma')[7], '-', 'a legacy item without stamps renders "-" End');
  assert.equal(cells('00003-gamma')[8], '1s', 'a recorded durationMs renders humanized in Elapsed');
});

test('00146 AC15: the header state sentence derives paused, in-progress, halted, completed, and completed-with-errors wording from status and the first non-completed item', () => {
  const item = (index, slug, status, error) => ({
    index, slug, spec: `${slug}.md`, status, error: error === undefined ? null : error, runId: `run-${index + 1}`, durationMs: 1000
  });
  const cases = [
    {
      name: 'paused',
      manifest: { batchId: 'batch-ac15', status: 'paused', total: 2, currentIndex: 0, queue: [item(0, '00001-alpha', 'awaiting_implementation'), item(1, '00002-beta', 'pending')] },
      expected: 'paused at item 1/2 (00001-alpha: awaiting_implementation); resume with: sdw-batch resume batch-ac15'
    },
    {
      name: 'in_progress',
      manifest: { batchId: 'batch-ac15', status: 'in_progress', total: 2, currentIndex: 0, queue: [item(0, '00001-alpha', 'completed'), item(1, '00002-beta', 'in_progress')] },
      expected: 'in progress: item 2/2'
    },
    {
      name: 'halted-with-error',
      manifest: { batchId: 'batch-ac15', status: 'halted', total: 2, currentIndex: 1, queue: [item(0, '00001-alpha', 'completed'), item(1, '00002-beta', 'failed', 'boom')] },
      expected: 'halted: item 2 failed: boom'
    },
    {
      name: 'halted-without-error',
      manifest: { batchId: 'batch-ac15', status: 'halted', total: 2, currentIndex: 1, queue: [item(0, '00001-alpha', 'completed'), item(1, '00002-beta', 'failed')] },
      expected: 'halted: item 2 failed'
    },
    {
      name: 'completed',
      manifest: { batchId: 'batch-ac15', status: 'completed', total: 2, currentIndex: 1, queue: [item(0, '00001-alpha', 'completed'), item(1, '00002-beta', 'completed')] },
      expected: 'completed 2/2'
    },
    {
      name: 'completed_with_errors',
      manifest: { batchId: 'batch-ac15', status: 'completed_with_errors', total: 2, currentIndex: 1, queue: [item(0, '00001-alpha', 'completed'), item(1, '00002-beta', 'failed', 'boom')] },
      expected: 'completed with errors 1/2'
    }
  ];
  for (const { name, manifest, expected } of cases) {
    const header = queue.formatStatus(manifest).split('\n').at(-1);
    assert.equal(header, expected, `expected the exact ${name} header sentence`);
  }
});

// 00146-v01 Task 4 (AC16-AC17): default table formatting unit coverage per
// manifest state, plus docs sync assertions. AC17 is TDD-red by design: the
// two docs targets do not yet describe the queue table, the no-batch exit-0
// behavior, or --json as the machine path (docs edits are outside this
// tests-only task fence).

test('00146 AC16: formatStatus renders the default table for none, paused, in_progress, and halted-failed manifests', () => {
  // none: pin the exact fallback value, not a notEqual check against another message.
  assert.equal(
    queue.formatStatus(null),
    'No batch running\nStart one with: sdw-batch run <specPath...>',
    'a none manifest renders the exact no-batch fallback'
  );
  assert.equal(
    queue.formatStatus(undefined),
    'No batch running\nStart one with: sdw-batch run <specPath...>',
    'an undefined manifest renders the exact no-batch fallback'
  );

  const item = (index, slug, status, extra = {}) => ({
    index, slug, spec: `${slug}.md`, status, error: null, runId: `run-${index + 1}`,
    modeDecision: { mode: 'full', basis: 'config-auto' }, durationMs: 1500, ...extra
  });
  const cases = [
    {
      name: 'paused',
      manifest: { batchId: 'batch-ac16', status: 'paused', total: 2, currentIndex: 0, queue: [item(0, '00001-alpha', 'awaiting_implementation'), item(1, '00002-beta', 'pending')] },
      header: 'paused at item 1/2 (00001-alpha: awaiting_implementation); resume with: sdw-batch resume batch-ac16'
    },
    {
      name: 'in_progress',
      manifest: { batchId: 'batch-ac16', status: 'in_progress', total: 2, currentIndex: 0, queue: [item(0, '00001-alpha', 'completed'), item(1, '00002-beta', 'in_progress', { durationMs: null })] },
      header: 'in progress: item 2/2'
    },
    {
      name: 'halted-failed',
      manifest: { batchId: 'batch-ac16', status: 'halted', total: 2, currentIndex: 1, queue: [item(0, '00001-alpha', 'completed'), { ...item(1, '00002-beta', 'failed'), error: 'boom' }] },
      header: 'halted: item 2 failed: boom'
    }
  ];
  for (const { name, manifest, header } of cases) {
    const before = JSON.parse(JSON.stringify(manifest));
    const output = queue.formatStatus(manifest);
    assert.deepEqual(manifest, before, `rendering the ${name} manifest adds no new persisted fields`);
    assert.match(output, NEW_QUEUE_HEADER_RE, `expected the aligned default table for ${name}`);
    assert.equal(output.split('\n').at(-1), header, `expected the exact ${name} header sentence`);
  }
  // Aligned columns: every data-row pipe must sit under the header pipe.
  const aligned = queue.formatStatus(cases[0].manifest).split('\n');
  const headerIdx = aligned.findIndex(line => NEW_QUEUE_HEADER_RE.test(line));
  const pipes = line => line.split('').map((ch, i) => (ch === '|' ? i : -1)).filter(i => i >= 0);
  const expected = pipes(aligned[headerIdx]);
  for (const row of aligned.slice(headerIdx + 2, -1)) {
    assert.deepEqual(pipes(row), expected, `columns must align:\n${aligned[headerIdx]}\n${row}`);
  }
});

test('00146 AC16: formatStatus renders the default table for an awaiting_merge item, completed, and completed_with_errors manifests', () => {
  const item = (index, slug, status, extra = {}) => ({
    index, slug, spec: `${slug}.md`, status, error: null, runId: `run-${index + 1}`,
    modeDecision: { mode: 'full', basis: 'config-auto' }, durationMs: 1500, ...extra
  });
  const cases = [
    {
      name: 'awaiting_merge item',
      manifest: {
        batchId: 'batch-ac16', status: 'paused', total: 2, currentIndex: 0,
        queue: [
          { ...item(0, '00001-alpha', 'awaiting_merge'), pullRequest: { number: 7, state: 'OPEN' } },
          item(1, '00002-beta', 'pending', { modeDecision: null, durationMs: null })
        ]
      },
      header: 'paused at item 1/2 (00001-alpha: awaiting_merge); resume with: sdw-batch resume batch-ac16',
      row: /00001-alpha[^\n]*awaiting_merge[^\n]*#7 OPEN/
    },
    {
      name: 'completed',
      manifest: { batchId: 'batch-ac16', status: 'completed', total: 2, currentIndex: 1, queue: [item(0, '00001-alpha', 'completed'), item(1, '00002-beta', 'completed')] },
      header: 'completed 2/2',
      row: /00002-beta[^\n]*completed/
    },
    {
      name: 'completed_with_errors',
      manifest: { batchId: 'batch-ac16', status: 'completed_with_errors', total: 2, currentIndex: 1, queue: [item(0, '00001-alpha', 'completed'), { ...item(1, '00002-beta', 'failed'), error: 'boom' }] },
      header: 'completed with errors 1/2',
      row: /00002-beta[^\n]*failed/
    }
  ];
  for (const { name, manifest, header, row } of cases) {
    const before = JSON.parse(JSON.stringify(manifest));
    const output = queue.formatStatus(manifest);
    assert.deepEqual(manifest, before, `rendering the ${name} manifest adds no new persisted fields`);
    assert.match(output, NEW_QUEUE_HEADER_RE, `expected the aligned default table for ${name}`);
    assert.equal(output.split('\n').at(-1), header, `expected the exact ${name} header sentence`);
    assert.match(output, row, `expected the ${name} row in the rendered table`);
  }
  // Missing modeDecision/durationMs pin the exact "-" fallback cell.
  const pendingRow = rowFor(queue.formatStatus(cases[0].manifest), '00002-beta').split('|').map(cell => cell.trim());
  assert.equal(pendingRow[4], '-', 'missing modeDecision renders exactly "-"');
  assert.equal(pendingRow[8], '-', 'missing durationMs renders exactly "-" in Elapsed');
});

test('00146 AC17: sdw-batch SKILL.md documents the queue table, the no-batch exit-0 behavior, and --json as the machine path', () => {
  const doc = fs.readFileSync(path.join(__dirname, '..', 'skills', 'sdw-batch', 'SKILL.md'), 'utf8');
  for (const col of ['#', 'Spec', 'Status', 'Step', 'Mode', 'PR', 'Start', 'End', 'Elapsed']) {
    assert.ok(doc.includes(col), `expected SKILL.md to name the queue table column ${col}`);
  }
  assert.ok(!doc.includes('| Duration'), 'expected SKILL.md to stop documenting the retired Duration column');
  assert.ok(doc.includes('startedAt') && doc.includes('endedAt'), 'expected SKILL.md to document the timing stamp fields');
  assert.ok(doc.includes('No batch running'), 'expected SKILL.md to document the no-batch guidance');
  assert.ok(doc.includes('sdw-batch run <specPath...>'), 'expected SKILL.md to document how to start a batch');
  assert.match(doc, /exit 0/, 'expected SKILL.md to document the no-batch exit-0 behavior');
  assert.ok(doc.includes('--json'), 'expected SKILL.md to document --json as the machine path');
  assert.match(doc, /machine/, 'expected SKILL.md to name --json as the machine path');
});

test('00146 AC17: batch_protocol.md documents the queue table, the no-batch exit-0 behavior, and --json as the machine path', () => {
  const doc = fs.readFileSync(path.join(__dirname, '..', 'skills', 'sdw-batch', 'references', 'batch_protocol.md'), 'utf8');
  for (const col of ['#', 'Spec', 'Status', 'Step', 'Mode', 'PR', 'Start', 'End', 'Elapsed']) {
    assert.ok(doc.includes(col), `expected batch_protocol.md to name the queue table column ${col}`);
  }
  assert.ok(!doc.includes('| Duration'), 'expected batch_protocol.md to stop documenting the retired Duration column');
  assert.ok(doc.includes('startedAt') && doc.includes('endedAt'), 'expected batch_protocol.md to document the timing stamp fields');
  assert.ok(doc.includes('No batch running'), 'expected batch_protocol.md to document the no-batch guidance');
  assert.match(doc, /exit 0/, 'expected batch_protocol.md to document the no-batch exit-0 behavior');
  assert.ok(doc.includes('--json'), 'expected batch_protocol.md to document --json as the machine path');
  assert.match(doc, /machine/, 'expected batch_protocol.md to name --json as the machine path');
});

// 00163 (issue #241) Task 1 (AC1-AC2): per-item Start / End / Elapsed timing in
// `sdw-batch status`. TDD-red by design: the current renderer still emits one
// Duration column from durationMs and ignores the injected `now`, so every test
// below fails until the timestamp fields and timing renderer land. AC3-AC7
// (queue header, human-duration unit coverage, legacy fallback, stamping
// purity, --json) are owned by other tasks and are deliberately not asserted.

const TIMING_HEADER_RE = /#\s*\|\s*Spec\s*\|\s*Status\s*\|\s*Step\s*\|\s*Mode\s*\|\s*PR\s*\|\s*Start\s*\|\s*End\s*\|\s*Elapsed/;

function minuteStamp(ms) {
  const d = new Date(ms);
  const pad = n => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}Z`;
}

function timingCells(output, slug) {
  const lines = output.split('\n');
  const headerIndex = lines.findIndex(line => TIMING_HEADER_RE.test(line));
  assert.ok(headerIndex >= 0, `expected a Start/End/Elapsed table header, got:\n${output}`);
  const headers = lines[headerIndex].split('|').map(cell => cell.trim());
  const indexOf = name => {
    const index = headers.indexOf(name);
    assert.ok(index >= 0, `expected a ${name} column, got:\n${lines[headerIndex]}`);
    return index;
  };
  const startIndex = indexOf('Start');
  const endIndex = indexOf('End');
  const elapsedIndex = indexOf('Elapsed');
  const row = lines.find(line => line.split('|').some(cell => cell.includes(slug)));
  assert.ok(row, `expected a row for ${slug}, got:\n${output}`);
  const cells = row.split('|').map(cell => cell.trim());
  return { start: cells[startIndex], end: cells[endIndex], elapsed: cells[elapsedIndex] };
}

function timingItem(index, slug, status, extra = {}) {
  return { index, slug, spec: `${slug}.md`, status, runId: `run-${index + 1}`, ...extra };
}

test('00163 AC1: an executing item shows its start stamp and running elapsed computed from the injected now', () => {
  const startedAt = '2026-12-15T08:46:00.000Z';
  const manifest = {
    batchId: 'batch-ac1-exec', status: 'in_progress', total: 1, currentIndex: 0,
    queue: [timingItem(0, '00001-alpha', 'awaiting_implementation', { startedAt, endedAt: null })]
  };
  const at = offsetMs => queue.formatStatus(manifest, { now: Date.parse(startedAt) + offsetMs });

  assert.deepEqual(timingCells(at(42_000), '00001-alpha'),
    { start: '2026-12-15 08:46Z', end: 'running', elapsed: '42s' });
  assert.deepEqual(timingCells(at(12 * 60_000 + 20_000), '00001-alpha'),
    { start: '2026-12-15 08:46Z', end: 'running', elapsed: '12m20s' });
  assert.deepEqual(timingCells(at(7 * 60 * 60_000 + 58 * 60_000), '00001-alpha'),
    { start: '2026-12-15 08:46Z', end: 'running', elapsed: '7h58m' });
});

test('00163 AC1 adversarial: a paused-for-hours item keeps running elapsed and a later render grows it', () => {
  const startedAt = '2026-12-15T08:46:00.000Z';
  const manifest = {
    batchId: 'batch-ac1-paused', status: 'paused', total: 2, currentIndex: 0,
    queue: [
      timingItem(0, '00001-alpha', 'awaiting_implementation', { startedAt, endedAt: null }),
      timingItem(1, '00002-beta', 'pending')
    ]
  };
  const first = timingCells(
    queue.formatStatus(manifest, { now: Date.parse(startedAt) + 7 * 60 * 60_000 + 58 * 60_000 }),
    '00001-alpha'
  );
  assert.deepEqual(first, { start: '2026-12-15 08:46Z', end: 'running', elapsed: '7h58m' });

  const second = timingCells(
    queue.formatStatus(manifest, { now: Date.parse(startedAt) + 8 * 60 * 60_000 + 5 * 60_000 }),
    '00001-alpha'
  );
  assert.equal(second.start, first.start, 'the pause does not restamp the start');
  assert.equal(second.elapsed, '8h05m', 'elapsed is recomputed at render time and the pause does not reset it');
});

test('00163 AC1 consumer: sdw-batch status prints Start/End/Elapsed for an item started by createManifest', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-163-cli-'));
  try {
    const specs = [writeSpec(root, '00001-alpha.md', '00001-alpha')];
    const config = queue.loadConfig(root);
    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-163-cli' }, config });
    const anchor = Date.now();
    manifest.status = 'in_progress';
    manifest.queue[0].status = 'awaiting_implementation';
    manifest.queue[0].startedAt = new Date(anchor - 90_000).toISOString();
    manifest.queue[0].endedAt = null;
    queue.saveManifest(config, manifest);

    const { code, out } = captureStatus(['status', '--root', root, '--batch-id', manifest.batchId]);
    assert.equal(code, 0, `expected status to exit 0, got ${code}: ${out}`);
    const cells = timingCells(out, '00001-alpha');
    assert.equal(cells.start, minuteStamp(anchor - 90_000), 'the CLI shows the persisted UTC start stamp');
    assert.equal(cells.end, 'running', 'an unresolved item with a start stamp shows running');
    assert.match(cells.elapsed, /^1m3[01]s$/, 'elapsed is the wall-clock time since the start stamp');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00163 AC2: completed and failed items show start, end and total elapsed; a pending item shows "-" in all three columns', () => {
  const manifest = {
    batchId: 'batch-ac2', status: 'completed_with_errors', total: 3, currentIndex: 2,
    queue: [
      timingItem(0, '00001-alpha', 'completed', { startedAt: '2026-12-15T08:46:00.000Z', endedAt: '2026-12-15T08:58:20.000Z' }),
      timingItem(1, '00002-beta', 'failed', { startedAt: '2026-12-15T09:00:00.000Z', endedAt: '2026-12-15T10:05:00.000Z', error: 'boom' }),
      timingItem(2, '00003-gamma', 'pending')
    ]
  };
  const before = JSON.parse(JSON.stringify(manifest));
  const output = queue.formatStatus(manifest, { now: Date.parse('2026-12-15T12:00:00.000Z') });
  assert.deepEqual(manifest, before, 'rendering does not write timing fields back to the manifest');

  // A far-later injected now must not change a terminal item's elapsed: it is
  // the total between its start and end, not now minus start.
  assert.deepEqual(timingCells(output, '00001-alpha'),
    { start: '2026-12-15 08:46Z', end: '2026-12-15 08:58Z', elapsed: '12m20s' });
  assert.deepEqual(timingCells(output, '00002-beta'),
    { start: '2026-12-15 09:00Z', end: '2026-12-15 10:05Z', elapsed: '1h05m' });
  assert.deepEqual(timingCells(output, '00003-gamma'),
    { start: '-', end: '-', elapsed: '-' }, 'a pending item pins the exact "-" fallback in every timing column');
});

test('00163 AC2 adversarial: a retried failure shows running instead of a stale end, and a failure after completion keeps its total', () => {
  const startedAt = '2026-12-15T08:46:00.000Z';
  const retried = {
    batchId: 'batch-ac2-retry', status: 'in_progress', total: 1, currentIndex: 0,
    queue: [timingItem(0, '00001-alpha', 'in_progress', { startedAt, endedAt: null, error: 'previous failure' })]
  };
  assert.deepEqual(
    timingCells(queue.formatStatus(retried, { now: Date.parse(startedAt) + 5 * 60_000 + 5_000 }), '00001-alpha'),
    { start: '2026-12-15 08:46Z', end: 'running', elapsed: '5m05s' },
    'a failed item re-delegated on resume keeps its start and shows running until the next terminal stamp'
  );

  const failedAfterSuccess = {
    batchId: 'batch-ac2-late-failure', status: 'halted', total: 1, currentIndex: 0,
    queue: [timingItem(0, '00001-beta', 'failed', {
      startedAt: '2026-12-15T08:46:00.000Z', endedAt: '2026-12-15T08:58:20.000Z', error: 'post-completion failure'
    })]
  };
  assert.deepEqual(
    timingCells(queue.formatStatus(failedAfterSuccess, { now: Date.parse('2026-12-15T18:00:00.000Z') }), '00001-beta'),
    { start: '2026-12-15 08:46Z', end: '2026-12-15 08:58Z', elapsed: '12m20s' },
    'a failure recorded after completion keeps the original start-to-end total'
  );
});

// 00163 (issue #241) Task 2 (AC3-AC4): the queue header timing lines and the
// human-readable duration formatter. TDD-red by design: the renderer emits no
// Started/Ended/Elapsed queue header today, so every assertion that reads the
// header fails until the queue timing lines land. AC3 pins the header contract;
// AC4 pins its Ns/NmNNs/NhNNm values and the exact 0s/- fallbacks. AC1-AC2 and
// AC5-AC7 remain owned by other tasks and are not claimed here.

function queueTimingLine(output) {
  const lines = output.split('\n');
  const statusIndex = lines.findIndex(line => /^Status:\s/.test(line));
  assert.ok(statusIndex >= 0, `expected a Status: line, got:\n${output}`);
  const line = lines.slice(statusIndex + 1).find(entry => /^Started:\s/.test(entry));
  assert.ok(line, `expected a queue Started: timing line after Status:, got:\n${output}`);
  return line;
}

// Tolerant of field spacing, strict about each field's value: a timestamp may
// carry one inner space (YYYY-MM-DD HH:MMZ), so splitting on runs of whitespace
// alone is not enough.
function parseQueueTiming(line) {
  const fields = {};
  const re = /(Started|Ended|Elapsed):\s*(.*?)(?=\s+(?:Started|Ended|Elapsed):|\s*\(queue\s|\s*$)/g;
  let match;
  while ((match = re.exec(line)) !== null) fields[match[1]] = match[2].trim();
  const label = line.match(/\((queue [^)]*)\)/);
  fields.label = label ? `(${label[1]})` : null;
  return fields;
}

test('00163 AC3: an in-progress queue header shows the batch start and a live elapsed with the running label', () => {
  const startedMs = Date.parse('2026-12-15T08:46:00.000Z');
  const stamp = new Date(startedMs).toISOString();
  const manifest = {
    batchId: 'batch-ac3-running', status: 'in_progress', total: 1, currentIndex: 0,
    startedAt: stamp, endedAt: null,
    queue: [timingItem(0, '00001-alpha', 'in_progress', { startedAt: stamp, endedAt: null })]
  };
  const at = offsetMs => parseQueueTiming(queueTimingLine(
    queue.formatStatus(manifest, { now: startedMs + offsetMs })
  ));

  const first = at(7 * 60 * 60_000 + 58 * 60_000);
  assert.equal(first.Started, '2026-12-15 08:46Z', 'the queue start renders as a UTC minute stamp');
  assert.equal(first.Elapsed, '7h58m', 'a non-terminal queue elapsed is counted from the batch start');
  assert.equal(first.label, '(queue running)', 'an in-progress queue names its running state');
  assert.equal(first.Ended, undefined, 'a non-terminal queue header carries no Ended field');

  const later = at(8 * 60 * 60_000 + 5 * 60_000);
  assert.equal(later.Started, first.Started, 'the batch start does not restamp between renders');
  assert.equal(later.Elapsed, '8h05m', 'a non-terminal queue elapsed grows with the injected now');
});

test('00163 AC3: paused and halted queue headers keep counting from the batch start with their own label', () => {
  const startedMs = Date.parse('2026-12-15T08:46:00.000Z');
  const stamp = new Date(startedMs).toISOString();
  for (const [status, label] of [['paused', '(queue paused)'], ['halted', '(queue halted)']]) {
    const manifest = {
      batchId: `batch-ac3-${status}`, status, total: 2, currentIndex: 0,
      startedAt: stamp, endedAt: null,
      queue: [
        timingItem(0, '00001-alpha', status === 'halted' ? 'failed' : 'awaiting_implementation', { startedAt: stamp, endedAt: null }),
        timingItem(1, '00002-beta', 'pending')
      ]
    };
    const timing = parseQueueTiming(queueTimingLine(queue.formatStatus(manifest, {
      now: startedMs + 7 * 60 * 60_000 + 58 * 60_000
    })));
    assert.equal(timing.Started, '2026-12-15 08:46Z');
    assert.equal(timing.Elapsed, '7h58m', `${status} keeps elapsed from the batch start across the pause`);
    assert.equal(timing.label, label, `${status} names its own state in the header`);
  }
});

test('00163 AC3: a terminal queue header shows the batch end and a fixed elapsed that ignores a later now', () => {
  const startedMs = Date.parse('2026-12-15T08:46:00.000Z');
  const endedMs = Date.parse('2026-12-15T16:44:00.000Z');
  for (const [status, itemStatus] of [['completed', 'completed'], ['completed_with_errors', 'failed']]) {
    const manifest = {
      batchId: `batch-ac3-${status}`, status, total: 1, currentIndex: 0,
      startedAt: new Date(startedMs).toISOString(), endedAt: new Date(endedMs).toISOString(),
      queue: [timingItem(0, '00001-alpha', itemStatus, {
        startedAt: new Date(startedMs).toISOString(), endedAt: new Date(endedMs).toISOString()
      })]
    };
    const at = now => parseQueueTiming(queueTimingLine(queue.formatStatus(manifest, { now })));
    const first = at(endedMs);
    assert.equal(first.Started, '2026-12-15 08:46Z');
    assert.equal(first.Ended, '2026-12-15 16:44Z', `${status} shows the batch end stamp`);
    assert.equal(first.Elapsed, '7h58m', `${status} elapsed is start-to-end`);
    assert.equal(first.label, null, `${status} has no running/paused/halted label`);

    const muchLater = at(endedMs + 5 * 60 * 60_000);
    assert.equal(muchLater.Elapsed, '7h58m', 'a terminal queue elapsed never grows with a later now');
  }
});

test('00163 AC3 adversarial: a legacy terminal queue without timing fields renders exact "-" fallbacks', () => {
  const createdAt = '2026-12-15T08:46:00.000Z';
  const manifest = {
    batchId: 'batch-ac3-legacy', status: 'completed', total: 2, currentIndex: 1,
    createdAt,
    queue: [
      timingItem(0, '00001-alpha', 'completed', { durationMs: 12_340 }),
      timingItem(1, '00002-beta', 'completed', { durationMs: 1_500 })
    ]
  };
  const before = JSON.parse(JSON.stringify(manifest));
  const timing = parseQueueTiming(queueTimingLine(queue.formatStatus(manifest, {
    now: Date.parse(createdAt) + 9 * 60 * 60_000
  })));
  assert.deepEqual(manifest, before, 'rendering a legacy manifest adds no timing fields');
  assert.equal(timing.Started, minuteStamp(Date.parse(createdAt)), 'legacy queue start falls back to createdAt');
  assert.equal(timing.Ended, '-', 'a legacy terminal queue pins the exact "-" end fallback');
  assert.equal(timing.Elapsed, '-', 'legacy terminal elapsed pins "-" instead of now - createdAt');
});

test('00163 AC3 consumer: sdw-batch status prints the queue timing header after Status (consumer: status case in sdw_batch.cjs)', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-163-ac3-cli-'));
  try {
    const specs = [writeSpec(root, '00001-alpha.md', '00001-alpha')];
    const config = queue.loadConfig(root);
    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-163-ac3' }, config });
    const startedMs = Date.now() - (7 * 60 * 60_000 + 58 * 60_000);
    const stamp = new Date(startedMs).toISOString();
    manifest.status = 'in_progress';
    manifest.startedAt = stamp;
    manifest.endedAt = null;
    manifest.queue[0].status = 'awaiting_implementation';
    manifest.queue[0].startedAt = stamp;
    manifest.queue[0].endedAt = null;
    queue.saveManifest(config, manifest);

    const { code, out } = captureStatus(['status', '--root', root, '--batch-id', manifest.batchId]);
    assert.equal(code, 0, `expected status to exit 0, got ${code}: ${out}`);
    const timing = parseQueueTiming(queueTimingLine(out));
    assert.equal(timing.Started, minuteStamp(startedMs), 'the CLI shows the persisted UTC queue start');
    assert.equal(timing.label, '(queue running)');
    assert.match(timing.Elapsed, /^7h5[89]m$/, 'the CLI queue elapsed spans the wall-clock time since the batch start');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00163 AC3/AC4: a batch paused for hours shows a multi-hour elapsed on both the item and the queue header without resetting', () => {
  const startedMs = Date.parse('2026-12-15T08:46:00.000Z');
  const stamp = new Date(startedMs).toISOString();
  const manifest = {
    batchId: 'batch-ac3-ac4-pause', status: 'paused', total: 2, currentIndex: 0,
    startedAt: stamp, endedAt: null,
    queue: [
      timingItem(0, '00001-alpha', 'awaiting_implementation', { startedAt: stamp, endedAt: null }),
      timingItem(1, '00002-beta', 'pending')
    ]
  };
  const render = offsetMs => {
    const output = queue.formatStatus(manifest, { now: startedMs + offsetMs });
    return { timing: parseQueueTiming(queueTimingLine(output)), item: timingCells(output, '00001-alpha') };
  };
  const first = render(7 * 60 * 60_000 + 58 * 60_000);
  assert.deepEqual(first.item, { start: '2026-12-15 08:46Z', end: 'running', elapsed: '7h58m' });
  assert.equal(first.timing.Elapsed, first.item.elapsed, 'the queue header elapsed matches the unresolved item elapsed');

  const second = render(8 * 60 * 60_000 + 5 * 60_000);
  assert.equal(second.timing.Started, first.timing.Started, 'the pause does not restamp the queue start');
  assert.equal(second.item.start, first.item.start, 'the pause does not restamp the item start');
  assert.equal(second.timing.Elapsed, '8h05m', 'the queue elapsed keeps counting across the pause');
  assert.equal(second.item.elapsed, '8h05m', 'the item elapsed keeps counting across the pause');
});

test('00163 AC4: the queue header renders elapsed as Ns, NmNNs, and NhNNm instead of raw seconds', () => {
  const startedMs = Date.parse('2026-12-15T08:46:00.000Z');
  const stamp = new Date(startedMs).toISOString();
  const cases = [
    [42_000, '42s'],
    [60_000, '1m00s'],
    [12 * 60_000 + 20_000, '12m20s'],
    [3_600_000, '1h00m'],
    [7 * 60 * 60_000 + 58 * 60_000, '7h58m']
  ];
  for (const [elapsedMs, expected] of cases) {
    const manifest = {
      batchId: 'batch-ac4-header', status: 'in_progress', total: 1, currentIndex: 0,
      startedAt: stamp, endedAt: null,
      queue: [timingItem(0, '00001-alpha', 'in_progress', { startedAt: stamp, endedAt: null })]
    };
    const output = queue.formatStatus(manifest, { now: startedMs + elapsedMs });
    const timing = parseQueueTiming(queueTimingLine(output));
    assert.equal(timing.Elapsed, expected, `queue elapsed ${elapsedMs}ms must render ${expected}, not raw seconds`);
    assert.ok(!timing.Elapsed.includes('.'), `${elapsedMs}ms rendered with a decimal (raw seconds): ${timing.Elapsed}`);
    assert.equal(timingCells(output, '00001-alpha').elapsed, expected, 'the item and queue share the same human duration formatter');
  }
});

test('00163 AC4 adversarial: a clock-skewed now renders the exact "0s" fallback at the queue header and the item', () => {
  const startedMs = Date.parse('2026-12-15T08:46:00.000Z');
  const stamp = new Date(startedMs).toISOString();
  const manifest = {
    batchId: 'batch-ac4-skew', status: 'in_progress', total: 1, currentIndex: 0,
    startedAt: stamp, endedAt: null,
    queue: [timingItem(0, '00001-alpha', 'in_progress', { startedAt: stamp, endedAt: null })]
  };
  const output = queue.formatStatus(manifest, { now: startedMs - 5 * 60_000 });
  const timing = parseQueueTiming(queueTimingLine(output));
  assert.equal(timing.Elapsed, '0s', 'negative queue elapsed clamps to the exact "0s" fallback');
  assert.equal(timingCells(output, '00001-alpha').elapsed, '0s', 'negative item elapsed clamps to "0s" too');
});

// 00163 (issue #241) Task 3 (AC5): a manifest with no timing fields renders item
// elapsed from the recorded durationMs with "-" start/end stamps and needs no
// migration. The legacy fallback already landed with the shared renderer in an
// earlier task, so these are strict pins of the assigned criterion, not TDD-red.
// AC1-AC4 and AC6-AC7 are owned by other tasks and are not claimed here.

test('00163 AC5: legacy items with only durationMs render "-" stamps and humanized elapsed', () => {
  const manifest = {
    batchId: 'batch-ac5-legacy', status: 'completed', total: 3, currentIndex: 2,
    createdAt: '2026-12-15T08:46:00.000Z',
    queue: [
      timingItem(0, '00001-alpha', 'completed', { durationMs: 42_000 }),
      timingItem(1, '00002-beta', 'failed', { durationMs: 12 * 60_000 + 20_000, error: 'boom' }),
      timingItem(2, '00003-gamma', 'awaiting_implementation', { durationMs: 2_893_497 })
    ]
  };
  const output = queue.formatStatus(manifest, { now: Date.parse('2026-12-15T09:00:00.000Z') });
  assert.deepEqual(timingCells(output, '00001-alpha'),
    { start: '-', end: '-', elapsed: '42s' }, 'a completed legacy item falls back to its durationMs with "-" stamps');
  assert.deepEqual(timingCells(output, '00002-beta'),
    { start: '-', end: '-', elapsed: '12m20s' }, 'a failed legacy item falls back to its own durationMs');
  assert.deepEqual(timingCells(output, '00003-gamma'),
    { start: '-', end: '-', elapsed: '48m13s' }, 'a still-unresolved legacy item shows "-" end, not a fabricated running stamp');
});

test('00163 AC5 adversarial: a legacy item without a durationMs pins the exact "-" elapsed fallback', () => {
  const manifest = {
    batchId: 'batch-ac5-noduration', status: 'paused', total: 3, currentIndex: 0,
    createdAt: '2026-12-15T08:46:00.000Z',
    queue: [
      timingItem(0, '00001-alpha', 'awaiting_implementation'),
      timingItem(1, '00002-beta', 'in_progress', { durationMs: null }),
      timingItem(2, '00003-gamma', 'pending', { durationMs: undefined })
    ]
  };
  const output = queue.formatStatus(manifest, { now: Date.parse('2026-12-15T09:00:00.000Z') });
  for (const slug of ['00001-alpha', '00002-beta', '00003-gamma']) {
    assert.deepEqual(timingCells(output, slug),
      { start: '-', end: '-', elapsed: '-' }, `${slug} pins exact "-" fallbacks in all three timing cells`);
  }
});

test('00163 AC5 adversarial: repeated renders of a legacy manifest never migrate it and never grow elapsed', () => {
  const manifest = {
    batchId: 'batch-ac5-readonly', status: 'paused', total: 2, currentIndex: 0,
    createdAt: '2026-12-15T08:46:00.000Z',
    queue: [
      timingItem(0, '00001-alpha', 'in_progress', { durationMs: 913 }),
      timingItem(1, '00002-beta', 'pending', { durationMs: null })
    ]
  };
  const before = JSON.parse(JSON.stringify(manifest));
  const first = queue.formatStatus(manifest, { now: Date.parse('2026-12-15T08:46:00.000Z') });
  const later = queue.formatStatus(manifest, { now: Date.parse('2026-12-15T18:00:00.000Z') });
  assert.deepEqual(manifest, before, 'rendering a legacy manifest adds no timing fields (no migration)');
  const earlyItem = timingCells(first, '00001-alpha');
  const laterItem = timingCells(later, '00001-alpha');
  assert.deepEqual(earlyItem, laterItem,
    'legacy item elapsed is fixed from durationMs, so a later now cannot grow it');
  assert.deepEqual(earlyItem,
    { start: '-', end: '-', elapsed: '0s' }, 'durationMs 913 pins the exact "0s" fallback, not a live elapsed');
});

test('00163 AC5 adversarial: the durationMs fallback is per item and leaves stamped items untouched', () => {
  const startedAt = '2026-12-15T08:46:00.000Z';
  const manifest = {
    batchId: 'batch-ac5-mixed', status: 'in_progress', total: 3, currentIndex: 1,
    startedAt, endedAt: null,
    queue: [
      timingItem(0, '00001-alpha', 'completed', {
        startedAt, endedAt: '2026-12-15T08:58:20.000Z', durationMs: 999
      }),
      timingItem(1, '00002-beta', 'awaiting_implementation', { durationMs: 5 * 60_000 + 5_000 }),
      timingItem(2, '00003-gamma', 'pending', { startedAt: null, endedAt: null, durationMs: null })
    ]
  };
  const output = queue.formatStatus(manifest, { now: Date.parse(startedAt) + 42_000 });
  assert.deepEqual(timingCells(output, '00001-alpha'),
    { start: '2026-12-15 08:46Z', end: '2026-12-15 08:58Z', elapsed: '12m20s' },
    'a stamped item keeps its start-to-end total and does not fall back to durationMs');
  assert.deepEqual(timingCells(output, '00002-beta'),
    { start: '-', end: '-', elapsed: '5m05s' }, 'a legacy neighbour falls back to durationMs');
  assert.deepEqual(timingCells(output, '00003-gamma'),
    { start: '-', end: '-', elapsed: '-' }, 'a legacy pending item pins the exact "-" fallbacks');
});

test('00163 AC5 adversarial: a retried legacy failure and a late legacy failure keep durationMs elapsed with "-" stamps', () => {
  const attempts = [
    ['00001-alpha', 'in_progress', { durationMs: 2 * 60_000 + 3_000, error: 'first failure' }],
    ['00002-beta', 'failed', { durationMs: 3 * 60_000 + 7_000, error: 'second, distinct failure' }],
    ['00003-gamma', 'completed', { durationMs: 4 * 60_000 + 11_000, error: 'failure recorded after completion' }]
  ];
  const manifest = {
    batchId: 'batch-ac5-retry', status: 'in_progress', total: attempts.length, currentIndex: 0,
    createdAt: '2026-12-15T08:46:00.000Z',
    queue: attempts.map(([slug, status, extra], index) => timingItem(index, slug, status, extra))
  };
  const output = queue.formatStatus(manifest, { now: Date.parse('2026-12-15T18:00:00.000Z') });
  assert.deepEqual(timingCells(output, '00001-alpha'),
    { start: '-', end: '-', elapsed: '2m03s' }, 'a re-delegated legacy failure shows no fabricated start or running end');
  assert.deepEqual(timingCells(output, '00002-beta'),
    { start: '-', end: '-', elapsed: '3m07s' }, 'a distinct legacy failure still falls back to its own durationMs');
  assert.deepEqual(timingCells(output, '00003-gamma'),
    { start: '-', end: '-', elapsed: '4m11s' }, 'a late failure after completion keeps the recorded durationMs with no invented stamp');
});

test('00163 AC5 consumer: sdw-batch status prints the legacy durationMs fallback without migrating the manifest (producer: createManifest, consumer: status case)', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-163-ac5-cli-'));
  try {
    const specs = [writeSpec(root, '00001-alpha.md', '00001-alpha')];
    const config = queue.loadConfig(root);
    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-163-ac5' }, config });
    // Model a record written before the timing fields existed: strip every
    // startedAt/endedAt and keep only the recorded durationMs.
    delete manifest.startedAt;
    delete manifest.endedAt;
    for (const item of manifest.queue) {
      delete item.startedAt;
      delete item.endedAt;
      item.durationMs = 2 * 60_000 + 3_000;
    }
    manifest.status = 'in_progress';
    manifest.queue[0].status = 'awaiting_implementation';
    queue.saveManifest(config, manifest);
    const manifestFile = path.join(root, '.sdw', 'state', `${manifest.batchId}.json`);
    const onDiskBefore = fs.readFileSync(manifestFile, 'utf8');

    const { code, out } = captureStatus(['status', '--root', root, '--batch-id', manifest.batchId]);
    assert.equal(code, 0, `expected status to exit 0, got ${code}: ${out}`);
    assert.deepEqual(timingCells(out, '00001-alpha'),
      { start: '-', end: '-', elapsed: '2m03s' }, 'the CLI renders the legacy fallback with "-" stamps');
    assert.equal(fs.readFileSync(manifestFile, 'utf8'), onDiskBefore,
      'status does not migrate the legacy manifest on disk');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// 00163 (issue #241) Task 4 (AC6): first delegation stamps the item start once,
// the stamp survives pause and resume, and status rendering is read-only.
// TDD-red by design for the stamping half: executeQueue still records only
// durationMs and never writes item.startedAt / item.endedAt on delegation or
// retry, so the stamp and clear assertions below fail until step 1 lands. The
// rendering-purity test pins an already-pure surface and is expected green.
// AC1-AC5 and AC7 are owned by other tasks and are not asserted here.

test('00163 AC6: first delegation stamps startedAt once and resume preserves the original stamp', () => {
  const { root, specs } = setup();
  try {
    // A paused run makes the batch pause immediately after delegating item 0.
    const invoke = ({ runId }) => {
      writeState(root, runId, 'paused');
      return 4;
    };
    const before = Date.now();
    assert.equal(queue.runBatch(specs, { root, noSync: true, _invoke: invoke }), 4,
      'a paused run pauses the batch after the first delegation');
    const after = Date.now();

    const config = queue.loadConfig(root);
    let manifest = queue.loadManifest(config);
    assert.equal(manifest.status, 'paused');
    const firstStamp = manifest.queue[0].startedAt;
    assert.ok(firstStamp && Number.isFinite(Date.parse(firstStamp)),
      'the first delegation persists an ISO startedAt on the item');
    const stampMs = Date.parse(firstStamp);
    assert.ok(stampMs >= before - 2000 && stampMs <= after + 2000,
      'the start stamp is taken at delegation time, not reused from manifest creation');
    assert.equal(manifest.queue[0].endedAt, null, 'a paused, unresolved item has no end stamp');

    // Simulate hours passing, then resume while the run is still paused. The
    // item is delegated again; its original start must survive untouched.
    assert.equal(queue.resumeBatch(manifest.batchId, { root, noSync: true, _invoke: invoke }), 4,
      'resume re-delegates the still-paused item and pauses again');

    manifest = queue.loadManifest(config, manifest.batchId);
    assert.equal(manifest.queue[0].startedAt, firstStamp,
      'resume preserves the original start stamp and does not restamp the item');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00163 AC6 adversarial: a failed item re-delegated on resume keeps its start and clears its end', () => {
  const { root, specs } = setup();
  try {
    const config = queue.loadConfig(root);
    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-ac6-retry' }, config });
    const startedAt = new Date(Date.now() - 60_000).toISOString();
    const endedAt = new Date(Date.now() - 30_000).toISOString();
    manifest.status = 'paused';
    manifest.currentIndex = 0;
    Object.assign(manifest.queue[0], {
      status: 'failed', runId: 'run-ac6-failed', error: 'first failure', startedAt, endedAt
    });
    queue.saveManifest(config, manifest);

    const invoke = ({ runId }) => {
      writeState(root, runId, 'paused');
      return 4;
    };
    assert.equal(queue.resumeBatch(manifest.batchId, { root, noSync: true, _invoke: invoke }), 4,
      'resume re-delegates the failed item and pauses again');

    const retried = queue.loadManifest(config, manifest.batchId);
    assert.equal(retried.queue[0].startedAt, startedAt,
      'the retried item keeps its original start across the new delegation');
    assert.equal(retried.queue[0].endedAt, null,
      're-delegation clears the prior end so a retry shows running, not a stale end');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00163 AC6 adversarial: a legacy item with no start stamp is stamped on its first delegation after resume', () => {
  const { root, specs } = setup();
  try {
    const config = queue.loadConfig(root);
    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-ac6-legacy' }, config });
    // A record written before the timing fields existed: no stamps anywhere,
    // an unresolved item with only durationMs and a runId of a paused run.
    delete manifest.startedAt;
    delete manifest.endedAt;
    for (const item of manifest.queue) {
      delete item.startedAt;
      delete item.endedAt;
      item.durationMs = 2 * 60_000 + 3_000;
    }
    manifest.status = 'paused';
    manifest.queue[0].status = 'awaiting_implementation';
    manifest.queue[0].runId = 'run-ac6-legacy';
    writeState(root, 'run-ac6-legacy', 'paused');
    queue.saveManifest(config, manifest);

    const before = Date.now();
    const invoke = ({ runId }) => {
      writeState(root, runId, 'paused');
      return 4;
    };
    assert.equal(queue.resumeBatch(manifest.batchId, { root, noSync: true, _invoke: invoke }), 4,
      'resume re-delegates the legacy item and pauses again');
    const after = Date.now();

    const updated = queue.loadManifest(config, manifest.batchId);
    const stamp = updated.queue[0].startedAt;
    assert.ok(stamp && Number.isFinite(Date.parse(stamp)),
      'the first delegation after upgrade stamps the legacy item start');
    assert.ok(Date.parse(stamp) >= before - 2000 && Date.parse(stamp) <= after + 2000,
      'the legacy start is stamped at delegation, not reconstructed from run state');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00163 AC6: a paused batch for hours keeps a growing item elapsed while status rendering never writes the manifest', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-163-ac6-purity-'));
  try {
    const specs = [writeSpec(root, '00001-alpha.md', '00001-alpha')];
    const config = queue.loadConfig(root);
    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-ac6-purity' }, config });
    const startedMs = Date.parse('2026-12-15T08:46:00.000Z');
    manifest.status = 'paused';
    manifest.startedAt = new Date(startedMs).toISOString();
    manifest.endedAt = null;
    manifest.queue[0].status = 'awaiting_implementation';
    manifest.queue[0].startedAt = new Date(startedMs).toISOString();
    manifest.queue[0].endedAt = null;
    queue.saveManifest(config, manifest);

    const before = JSON.parse(JSON.stringify(manifest));
    const manifestFile = queue.manifestFilePath(config, manifest.batchId);
    const onDiskBefore = fs.readFileSync(manifestFile, 'utf8');

    const first = queue.formatStatus(manifest, { now: startedMs + 7 * 60 * 60_000 + 58 * 60_000 });
    const later = queue.formatStatus(manifest, { now: startedMs + 8 * 60 * 60_000 + 5 * 60_000 });
    assert.deepEqual(timingCells(first, '00001-alpha'),
      { start: '2026-12-15 08:46Z', end: 'running', elapsed: '7h58m' });
    assert.equal(timingCells(later, '00001-alpha').elapsed, '8h05m',
      'a paused unresolved item keeps growing wall-clock elapsed across renders');
    assert.deepEqual(manifest, before, 'formatStatus does not mutate the in-memory manifest');
    assert.equal(fs.readFileSync(manifestFile, 'utf8'), onDiskBefore,
      'formatStatus does not write the manifest on disk');

    // Named consumer: `sdw-batch status` renders through the same formatStatus.
    const { code, out } = captureStatus(['status', '--root', root, '--batch-id', manifest.batchId]);
    assert.equal(code, 0, `expected status to exit 0, got ${code}: ${out}`);
    assert.equal(timingCells(out, '00001-alpha').end, 'running', 'the CLI shows the unresolved item as running');
    assert.equal(fs.readFileSync(manifestFile, 'utf8'), onDiskBefore,
      'status rendering never writes the manifest through the CLI consumer either');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// 00163 (issue #241) Task 5 (AC7): `sdw-batch status --json` prints the raw
// manifest unchanged, including the new queue- and item-level timestamp fields.
// The machine path prints JSON.stringify(manifest) directly, so it must surface
// persisted stamps verbatim and never leak the human timing table. AC1-AC6 are
// owned by other tasks and are deliberately not claimed here.

function jsonStatus(root, batchId) {
  const argv = ['status', '--root', root];
  if (batchId) argv.push('--batch-id', batchId);
  argv.push('--json');
  return captureStatus(argv);
}

test('00163 AC7: status --json prints the raw manifest byte-for-byte including queue and item timestamp fields', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-163-ac7-'));
  try {
    const specs = [writeSpec(root, '00001-alpha.md', '00001-alpha'), writeSpec(root, '00002-beta.md', '00002-beta')];
    const config = queue.loadConfig(root);
    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-ac7-json' }, config });
    const queueStarted = '2026-12-15T08:46:37.187Z';
    const queueEnded = '2026-12-15T16:44:12.500Z';
    Object.assign(manifest, { status: 'completed_with_errors', startedAt: queueStarted, endedAt: queueEnded });
    Object.assign(manifest.queue[0], {
      status: 'completed', startedAt: '2026-12-15T08:46:40.000Z', endedAt: '2026-12-15T08:58:20.000Z'
    });
    Object.assign(manifest.queue[1], {
      status: 'failed', startedAt: '2026-12-15T09:00:00.000Z', endedAt: '2026-12-15T10:05:00.000Z', error: 'boom'
    });
    queue.saveManifest(config, manifest);

    const raw = fs.readFileSync(queue.manifestFilePath(config, manifest.batchId), 'utf8');
    const { code, out, err } = jsonStatus(root, manifest.batchId);
    assert.equal(code, 0, `expected status --json to exit 0, got ${code}: ${out}\n${err}`);
    assert.equal(`${out.trim()}\n`, raw, 'stdout must be byte-identical to the raw manifest file');
    assert.deepEqual(JSON.parse(out), JSON.parse(raw));

    const printed = JSON.parse(out);
    assert.equal(printed.startedAt, queueStarted, 'the new queue startedAt field prints unchanged');
    assert.equal(printed.endedAt, queueEnded, 'the new queue endedAt field prints unchanged');
    assert.equal(printed.queue[0].startedAt, '2026-12-15T08:46:40.000Z', 'the first item startedAt prints unchanged');
    assert.equal(printed.queue[0].endedAt, '2026-12-15T08:58:20.000Z', 'the first item endedAt prints unchanged');
    assert.equal(printed.queue[1].startedAt, '2026-12-15T09:00:00.000Z', 'the failed item startedAt prints unchanged');
    assert.equal(printed.queue[1].endedAt, '2026-12-15T10:05:00.000Z', 'the failed item endedAt prints unchanged');

    // Machine path: no human timing table or header leaks into stdout/stderr.
    for (const text of [out, err]) {
      assert.ok(!/^Status:/m.test(text), `no human Status header in --json output: ${text}`);
      assert.ok(!/^Started:/m.test(text), `no human Started timing line in --json output: ${text}`);
      assert.ok(!text.includes('-+-'), 'no ASCII table rule in --json output');
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00163 AC7 adversarial: repeated --json status calls stay byte-identical and write nothing', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-163-ac7-readonly-'));
  try {
    const specs = [writeSpec(root, '00001-alpha.md', '00001-alpha')];
    const config = queue.loadConfig(root);
    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-ac7-readonly' }, config });
    Object.assign(manifest, { status: 'paused' });
    Object.assign(manifest.queue[0], {
      status: 'awaiting_implementation', startedAt: '2026-12-15T08:46:40.000Z', endedAt: null
    });
    queue.saveManifest(config, manifest);
    const file = queue.manifestFilePath(config, manifest.batchId);
    const before = fs.readFileSync(file, 'utf8');
    const beforeMtime = fs.statSync(file).mtimeMs;

    const first = jsonStatus(root, manifest.batchId);
    const second = jsonStatus(root, manifest.batchId);
    const third = jsonStatus(root, manifest.batchId);
    assert.equal(first.code, 0);
    assert.equal(second.code, 0);
    assert.equal(third.code, 0);
    assert.equal(second.out, first.out, 'a repeated read emits identical JSON');
    assert.equal(third.out, first.out, 'a third read emits identical JSON');
    assert.equal(JSON.parse(first.out).queue[0].startedAt, '2026-12-15T08:46:40.000Z');
    assert.equal(fs.readFileSync(file, 'utf8'), before, 'the raw manifest is unchanged on disk');
    assert.equal(fs.statSync(file).mtimeMs, beforeMtime, 'status --json does not write or touch the manifest');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00163 AC7 adversarial: a legacy manifest without timing fields prints raw unchanged with no fabricated stamps', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-163-ac7-legacy-'));
  try {
    const specs = [writeSpec(root, '00001-alpha.md', '00001-alpha')];
    const config = queue.loadConfig(root);
    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-ac7-legacy' }, config });
    delete manifest.startedAt;
    delete manifest.endedAt;
    for (const item of manifest.queue) {
      delete item.startedAt;
      delete item.endedAt;
      item.durationMs = 2 * 60_000 + 3_000;
    }
    manifest.status = 'in_progress';
    manifest.queue[0].status = 'awaiting_implementation';
    queue.saveManifest(config, manifest);
    const raw = fs.readFileSync(queue.manifestFilePath(config, manifest.batchId), 'utf8');

    const { code, out } = jsonStatus(root, manifest.batchId);
    assert.equal(code, 0);
    assert.equal(`${out.trim()}\n`, raw, 'the legacy raw manifest prints byte-identically');
    const printed = JSON.parse(out);
    assert.equal(printed.startedAt, undefined, 'no fabricated queue startedAt');
    assert.equal(printed.endedAt, undefined, 'no fabricated queue endedAt');
    assert.equal(printed.queue[0].startedAt, undefined, 'no fabricated item startedAt');
    assert.equal(printed.queue[0].endedAt, undefined, 'no fabricated item endedAt');
    assert.equal(printed.queue[0].durationMs, 2 * 60_000 + 3_000, 'the recorded durationMs is preserved unchanged');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00163 AC7 adversarial: a failure recorded after completion keeps its exact timestamps and error in the raw --json output', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-163-ac7-late-failure-'));
  try {
    const specs = [writeSpec(root, '00001-alpha.md', '00001-alpha')];
    const config = queue.loadConfig(root);
    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-ac7-late' }, config });
    Object.assign(manifest, { status: 'halted' });
    Object.assign(manifest.queue[0], {
      status: 'failed',
      startedAt: '2026-12-15T08:46:00.000Z',
      endedAt: '2026-12-15T08:58:20.000Z',
      error: 'failure recorded after completion'
    });
    queue.saveManifest(config, manifest);
    const raw = fs.readFileSync(queue.manifestFilePath(config, manifest.batchId), 'utf8');

    const { code, out } = jsonStatus(root, manifest.batchId);
    assert.equal(code, 0);
    assert.equal(`${out.trim()}\n`, raw, 'the raw manifest with the late failure prints byte-identically');
    const printed = JSON.parse(out);
    assert.equal(printed.queue[0].startedAt, '2026-12-15T08:46:00.000Z');
    assert.equal(printed.queue[0].endedAt, '2026-12-15T08:58:20.000Z');
    assert.equal(printed.queue[0].error, 'failure recorded after completion', 'the late failure text is preserved verbatim');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00163 AC7 consumer: a stamp written by executeQueue delegation surfaces verbatim through status --json (producer: batch_queue.cjs)', () => {
  const { root, specs } = setup();
  try {
    const invoke = ({ runId }) => { writeState(root, runId, 'paused'); return 4; };
    assert.equal(queue.runBatch(specs, { root, noSync: true, _invoke: invoke }), 4);
    const config = queue.loadConfig(root);
    const manifest = queue.loadManifest(config);
    const stamped = manifest.queue[0].startedAt;
    assert.ok(stamped && Number.isFinite(Date.parse(stamped)), 'the producer stamped the item start on delegation');

    const { code, out } = jsonStatus(root, manifest.batchId);
    assert.equal(code, 0);
    assert.equal(
      `${out.trim()}\n`,
      fs.readFileSync(queue.manifestFilePath(config, manifest.batchId), 'utf8'),
      'the printed document equals the on-disk manifest'
    );
    assert.equal(JSON.parse(out).queue[0].startedAt, stamped, 'the producer stamp reaches the --json consumer unchanged');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// 00163 remediation (judge AC2/AC3): producer paths stamp item.endedAt at
// terminal transitions and manifest.endedAt at the terminal queue transition.
// These tests drive the real runBatch/executeQueue delegation paths with the
// fake-runner fixtures above; no test injects an endedAt into a manifest.

test('00163 AC2 producer: a completed item is stamped endedAt by executeQueue and renders a fixed End/Elapsed', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-163-ac2-done-'));
  try {
    const specs = [writeSpec(root, '00001-alpha.md', '00001-alpha')];
    const before = Date.now();
    const { result } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: ({ runId }) => { writeState(root, runId, 'completed', { deliveryCommit: 'done' }); return 0; }
    }));
    const after = Date.now();
    assert.equal(result, 0);
    const manifest = queue.loadManifest(queue.loadConfig(root));
    const item = manifest.queue[0];
    assert.equal(item.status, 'completed');
    assert.ok(item.startedAt && Number.isFinite(Date.parse(item.startedAt)),
      'delegation stamped the item start');
    assert.ok(item.endedAt && Number.isFinite(Date.parse(item.endedAt)),
      'the completion transition stamped the item end');
    assert.ok(Date.parse(item.endedAt) >= Date.parse(item.startedAt),
      'the item end is not before its start');
    assert.ok(Date.parse(item.endedAt) >= before - 2000 && Date.parse(item.endedAt) <= after + 2000,
      'the item end is stamped at the completion transition time');

    const later = queue.formatStatus(manifest, { now: Date.parse(item.endedAt) + 3600_000 });
    const cells = timingCells(later, '00001-alpha');
    assert.equal(cells.start, minuteStamp(Date.parse(item.startedAt)));
    assert.equal(cells.end, minuteStamp(Date.parse(item.endedAt)),
      'a real completed item renders its end stamp, not running');
    const evenLater = timingCells(
      queue.formatStatus(manifest, { now: Date.parse(item.endedAt) + 7200_000 }), '00001-alpha');
    assert.equal(evenLater.elapsed, cells.elapsed, 'a terminal item elapsed does not grow with now');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00163 AC2 producer: finishFailure stamps endedAt on the failed item and leaves the halted queue unstamped', () => {
  const { root, specs } = setup();
  try {
    const before = Date.now();
    assert.equal(queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: ({ runId }) => { writeState(root, runId, 'failed'); return 1; }
    }), 1);
    const after = Date.now();
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.equal(manifest.status, 'halted');
    const item = manifest.queue[0];
    assert.equal(item.status, 'failed');
    assert.ok(item.endedAt && Number.isFinite(Date.parse(item.endedAt)),
      'finishFailure stamped the failed item end');
    assert.ok(Date.parse(item.endedAt) >= Date.parse(item.startedAt),
      'the failed item end is not before its start');
    assert.ok(Date.parse(item.endedAt) >= before - 2000 && Date.parse(item.endedAt) <= after + 2000,
      'the failed item end is stamped at the failure transition time');
    assert.equal(manifest.endedAt, null,
      'a halted queue is resumable, not terminal, so the queue end stays unstamped');

    const cells = timingCells(
      queue.formatStatus(manifest, { now: Date.parse(item.endedAt) + 3600_000 }), '00001-alpha');
    assert.equal(cells.end, minuteStamp(Date.parse(item.endedAt)),
      'a real failed item renders its end stamp, not running');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00163 AC2 producer: the already_implemented skip without a start stamp leaves endedAt null and rendering unchanged', () => {
  const { root, specs } = setup();
  try {
    writeRegistry(root, [
      { prefix: '00001', slug: '00001-alpha', status: 'completed' },
      { prefix: '00002', slug: '00002-beta', status: 'pending' }
    ]);
    const { result } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: ({ runId }) => { writeState(root, runId, 'completed', { deliveryCommit: 'beta-done' }); return 0; }
    }));
    assert.equal(result, 0);
    const manifest = queue.loadManifest(queue.loadConfig(root));
    const skipped = manifest.queue[0];
    assert.equal(skipped.status, 'already_implemented');
    assert.equal(skipped.startedAt, null, 'the skip never delegates, so no start is stamped');
    assert.equal(skipped.endedAt, null,
      'an item without a start stamp is never given an end stamp');
    assert.deepEqual(timingCells(queue.formatStatus(manifest), '00001-alpha'),
      { start: '-', end: '-', elapsed: '-' },
      'the skipped item keeps its legacy-style dash cells');
    assert.equal(manifest.queue[1].status, 'completed');
    assert.ok(manifest.queue[1].startedAt, 'the delegated item carries its start stamp');
    assert.ok(manifest.queue[1].endedAt && Number.isFinite(Date.parse(manifest.queue[1].endedAt)),
      'the delegated item after the skip still carries its end stamp');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00163 AC2 producer: a legacy awaiting_merge item reconciled MERGED without a start stamp leaves endedAt null', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-163-merged-legacy-'));
  try {
    const specs = [writeSpec(root, '00001-alpha.md', '00001-alpha')];
    const config = queue.loadConfig(root);
    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-163-merged-legacy' }, config });
    const item = manifest.queue[0];
    item.status = 'awaiting_merge';
    item.runId = 'run-legacy-merged';
    item.startedAt = null;
    item.endedAt = null;
    item.pullRequest = { number: 122, state: 'OPEN', url: 'https://example.invalid/pull/122' };
    manifest.status = 'paused';
    queue.saveManifest(config, manifest);

    const { result } = captureLogs(() => queue.resumeBatch(manifest.batchId, {
      root,
      noSync: true,
      autoMerge: true,
      observePullRequest: () => ({ number: 122, state: 'MERGED', merged: true }),
      _invoke: () => { throw new Error('a reconciled MERGED item must not be re-delegated'); }
    }));
    assert.equal(result, 0);
    const after = queue.loadManifest(config, manifest.batchId);
    assert.equal(after.queue[0].status, 'completed');
    assert.equal(after.queue[0].startedAt, null, 'legacy reconciled item still has no start stamp');
    assert.equal(after.queue[0].endedAt, null,
      'reconciling MERGED without a start stamp must not stamp endedAt');
    assert.deepEqual(timingCells(queue.formatStatus(after), '00001-alpha'),
      { start: '-', end: '-', elapsed: '-' },
      'the legacy reconciled row renders unchanged dash cells');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00163 AC3 producer: a terminal queue stamps manifest.endedAt once and the header shows Ended plus total elapsed', () => {
  const { root, specs } = setup();
  try {
    const before = Date.now();
    const { result } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      continueOnError: true,
      _invoke: ({ runId, specPath }) => {
        if (specPath.includes('alpha')) { writeState(root, runId, 'failed'); return 1; }
        writeState(root, runId, 'completed', { deliveryCommit: 'beta-done' });
        return 0;
      }
    }));
    const after = Date.now();
    assert.equal(result, 1, 'a queue with a failed item finishes with errors');
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.equal(manifest.status, 'completed_with_errors');
    assert.ok(manifest.endedAt && Number.isFinite(Date.parse(manifest.endedAt)),
      'the terminal transition stamped the queue end');
    assert.ok(Date.parse(manifest.endedAt) >= before - 2000 && Date.parse(manifest.endedAt) <= after + 2000,
      'the queue end is stamped at the terminal transition time');
    assert.ok(Date.parse(manifest.endedAt) >= Date.parse(manifest.startedAt),
      'the queue end is not before the queue start');
    for (const item of manifest.queue) {
      assert.ok(Date.parse(manifest.endedAt) >= Date.parse(item.endedAt),
        'the queue end is stamped after every item end');
    }

    const output = queue.formatStatus(manifest, { now: Date.parse(manifest.endedAt) + 7200_000 });
    assert.match(output, new RegExp(`Ended: ${minuteStamp(Date.parse(manifest.endedAt))}`),
      'the terminal header renders the producer-stamped queue end, not "-"');
    const timingLine = output.split('\n').find(line => line.startsWith('Started:'));
    assert.ok(timingLine, 'expected a Started timing line');
    assert.match(timingLine, /Elapsed: (?!-)\d/, 'the terminal header renders a total elapsed, not "-"');
    const laterLine = queue.formatStatus(manifest, { now: Date.parse(manifest.endedAt) + 14400_000 })
      .split('\n').find(line => line.startsWith('Started:'));
    assert.equal(laterLine, timingLine, 'a terminal queue header is fixed and ignores a later now');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00163 AC2 producer: an awaiting_merge item stays running and unstamped while the queue is paused', () => {
  const { root, specs } = setup();
  try {
    const { result } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      autoMerge: true,
      _invoke: ({ runId }) => {
        fs.writeFileSync(
          path.join(root, '.sdw', 'state', `${runId}.state.json`),
          JSON.stringify({ runId, status: 'completed', specSlug: 'fixture', deliveryCommit: 'c1', branch: 'develop', pullRequest: { number: 7, state: 'OPEN' } }, null, 2),
          'utf8'
        );
        return 0;
      }
    }));
    assert.equal(result, 1, 'the queue pauses while the pull request is unmerged');
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.equal(manifest.queue[0].status, 'awaiting_merge');
    assert.ok(manifest.queue[0].startedAt, 'the delegated item carries its start stamp');
    assert.equal(manifest.queue[0].endedAt, null,
      'awaiting_merge is non-terminal, so no item end is stamped');
    assert.equal(manifest.endedAt, null, 'a paused queue has no queue end stamp');
    const cells = timingCells(queue.formatStatus(manifest), '00001-alpha');
    assert.equal(cells.end, 'running', 'an awaiting_merge item renders as running');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
