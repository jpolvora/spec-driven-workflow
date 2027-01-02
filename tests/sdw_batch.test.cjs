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
    assert.match(output, /#\s*\|\s*Spec\s*\|\s*Status\s*\|\s*Step\s*\|\s*Mode\s*\|\s*PR\s*\|\s*Elapsed/, 'unified closing table is printed');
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
    for (const col of ['#', 'Spec', 'Status', 'Step', 'Mode', 'PR', 'Elapsed']) {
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

const NEW_QUEUE_HEADER_RE = /#\s*\|\s*Spec\s*\|\s*Status\s*\|\s*Step\s*\|\s*Mode\s*\|\s*PR\s*\|\s*Elapsed/;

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
  assert.deepEqual(cells(rowLines[0]).slice(0, 7), ['1', '00001-alpha', 'completed', '-', 'turbo:config-auto', '#12 OPEN', '2s']);
  assert.deepEqual(cells(rowLines[1]).slice(0, 7), ['2', '00002-beta', 'pending', '-', '-', '-', '-']);
});

test('00146 AC13: a slug past the bounded Spec width truncates with an ellipsis while --json keeps exact data (consumer: --json machine reader)', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-146-ac13-'));
  try {
    const full = `00001-${'a'.repeat(60)}`;
    assert.ok(full.length > 40, 'fixture slug must exceed the bounded Spec width');
    const { manifest } = makePausedManifest(root, 'batch-long', [full, '00002-beta']);
    const truncated = `${full.slice(0, 35)}…`;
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
  assert.equal(cells('00001-alpha')[6], '-', 'missing durationMs renders exactly "-" in Elapsed');
  assert.equal(cells('00001-alpha')[4], '-', 'missing modeDecision renders exactly "-"');
  assert.equal(cells('00002-beta')[5], '-', 'missing PR text renders exactly "-"');
  assert.equal(cells('00002-beta')[6], '-', 'null durationMs renders exactly "-" in Elapsed');
  assert.equal(cells('00003-gamma')[5], '#7', 'a PR number without state renders the bare number');
  assert.equal(cells('00003-gamma')[6], '1s', 'a recorded durationMs renders humanized in Elapsed');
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
  assert.equal(pendingRow[6], '-', 'missing durationMs renders exactly "-" in Elapsed');
});

test('00146 AC17: sdw-batch SKILL.md documents the queue table, the no-batch exit-0 behavior, and --json as the machine path', () => {
  const doc = fs.readFileSync(path.join(__dirname, '..', 'skills', 'sdw-batch', 'SKILL.md'), 'utf8');
  for (const col of ['#', 'Spec', 'Status', 'Step', 'Mode', 'PR', 'Elapsed']) {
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
  for (const col of ['#', 'Spec', 'Status', 'Step', 'Mode', 'PR', 'Elapsed']) {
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

const TIMING_HEADER_RE = /#\s*\|\s*Spec\s*\|\s*Status\s*\|\s*Step\s*\|\s*Mode\s*\|\s*PR\s*\|\s*Elapsed/;

function minuteStamp(ms) {
  const d = new Date(ms);
  const pad = n => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}Z`;
}

function timingCells(output, slug) {
  const lines = output.split('\n');
  const headerIndex = lines.findIndex(line => TIMING_HEADER_RE.test(line));
  assert.ok(headerIndex >= 0, `expected an Elapsed table header, got:\n${output}`);
  const headers = lines[headerIndex].split('|').map(cell => cell.trim());
  const indexOf = name => {
    const index = headers.indexOf(name);
    assert.ok(index >= 0, `expected a ${name} column, got:\n${lines[headerIndex]}`);
    return index;
  };
  const elapsedIndex = indexOf('Elapsed');
  const row = lines.find(line => line.split('|').some(cell => cell.includes(slug)));
  assert.ok(row, `expected a row for ${slug}, got:\n${output}`);
  const cells = row.split('|').map(cell => cell.trim());
  return { elapsed: cells[elapsedIndex] };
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
    { elapsed: '42s' });
  assert.deepEqual(timingCells(at(12 * 60_000 + 20_000), '00001-alpha'),
    { elapsed: '12m20s' });
  assert.deepEqual(timingCells(at(7 * 60 * 60_000 + 58 * 60_000), '00001-alpha'),
    { elapsed: '7h58m' });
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
  assert.deepEqual(first, { elapsed: '7h58m' });

  const second = timingCells(
    queue.formatStatus(manifest, { now: Date.parse(startedAt) + 8 * 60 * 60_000 + 5 * 60_000 }),
    '00001-alpha'
  );
  assert.equal(second.elapsed, '8h05m', 'elapsed is recomputed at render time and the pause does not reset it');
});

test('00163 AC1 consumer: sdw-batch status prints Elapsed for an item started by createManifest', () => {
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
    assert.match(cells.elapsed, /^1m3[01]s$/, 'elapsed is the wall-clock time since the start stamp');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00163 AC2: completed and failed items show total elapsed; a pending item shows "-" in Elapsed', () => {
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
    { elapsed: '12m20s' });
  assert.deepEqual(timingCells(output, '00002-beta'),
    { elapsed: '1h05m' });
  assert.deepEqual(timingCells(output, '00003-gamma'),
    { elapsed: '-' }, 'a pending item pins the exact "-" fallback in Elapsed');
});

test('00163 AC2 adversarial: a retried failure shows running instead of a stale end, and a failure after completion keeps its total', () => {
  const startedAt = '2026-12-15T08:46:00.000Z';
  const retried = {
    batchId: 'batch-ac2-retry', status: 'in_progress', total: 1, currentIndex: 0,
    queue: [timingItem(0, '00001-alpha', 'in_progress', { startedAt, endedAt: null, error: 'previous failure' })]
  };
  assert.deepEqual(
    timingCells(queue.formatStatus(retried, { now: Date.parse(startedAt) + 5 * 60_000 + 5_000 }), '00001-alpha'),
    { elapsed: '5m05s' },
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
    { elapsed: '12m20s' },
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
  assert.deepEqual(first.item, { elapsed: '7h58m' });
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
    { elapsed: '42s' }, 'a completed legacy item falls back to its durationMs with "-" stamps');
  assert.deepEqual(timingCells(output, '00002-beta'),
    { elapsed: '12m20s' }, 'a failed legacy item falls back to its own durationMs');
  assert.deepEqual(timingCells(output, '00003-gamma'),
    { elapsed: '48m13s' }, 'a still-unresolved legacy item shows "-" end, not a fabricated running stamp');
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
      { elapsed: '-' }, `${slug} pins exact "-" fallbacks in all three timing cells`);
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
    { elapsed: '0s' }, 'durationMs 913 pins the exact "0s" fallback, not a live elapsed');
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
    { elapsed: '12m20s' },
    'a stamped item keeps its start-to-end total and does not fall back to durationMs');
  assert.deepEqual(timingCells(output, '00002-beta'),
    { elapsed: '5m05s' }, 'a legacy neighbour falls back to durationMs');
  assert.deepEqual(timingCells(output, '00003-gamma'),
    { elapsed: '-' }, 'a legacy pending item pins the exact "-" fallbacks');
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
    { elapsed: '2m03s' }, 'a re-delegated legacy failure shows no fabricated start or running end');
  assert.deepEqual(timingCells(output, '00002-beta'),
    { elapsed: '3m07s' }, 'a distinct legacy failure still falls back to its own durationMs');
  assert.deepEqual(timingCells(output, '00003-gamma'),
    { elapsed: '4m11s' }, 'a late failure after completion keeps the recorded durationMs with no invented stamp');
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
      { elapsed: '2m03s' }, 'the CLI renders the legacy fallback with "-" stamps');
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
      { elapsed: '7h58m' });
    assert.equal(timingCells(later, '00001-alpha').elapsed, '8h05m',
      'a paused unresolved item keeps growing wall-clock elapsed across renders');
    assert.deepEqual(manifest, before, 'formatStatus does not mutate the in-memory manifest');
    assert.equal(fs.readFileSync(manifestFile, 'utf8'), onDiskBefore,
      'formatStatus does not write the manifest on disk');

    // Named consumer: `sdw-batch status` renders through the same formatStatus.
    const { code, out } = captureStatus(['status', '--root', root, '--batch-id', manifest.batchId]);
    assert.equal(code, 0, `expected status to exit 0, got ${code}: ${out}`);
    assert.notEqual(timingCells(out, '00001-alpha').elapsed, '-', 'the CLI shows growing elapsed for the unresolved item');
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

test('00163 AC2 producer: a completed item is stamped endedAt by executeQueue and renders a fixed Elapsed', () => {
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
    assert.notEqual(cells.elapsed, '-', 'a real completed item renders its fixed total elapsed, not a running value');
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
    assert.notEqual(cells.elapsed, '-', 'a real failed item renders its fixed total elapsed, not a running value');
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
      { elapsed: '-' },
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
      { elapsed: '-' },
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
    assert.notEqual(cells.elapsed, '-', 'an awaiting_merge item renders running elapsed');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_batch_loop.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// sdw-batch --loop contract (spec 00432 AC1-AC6): default false with no SCM
// query, policy.loop persisted across pause/resume, per-boundary open-issue
// discovery with duplicate skipping, import/validate/sync/commit + enqueue,
// clean termination at zero new issues, and fail-closed SCM/validation errors.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const queue = require('../skills/sdw-batch/scripts/batch_queue.cjs');
const cli = require('../skills/sdw-batch/scripts/sdw_batch.cjs');
const { execFileSync } = require('child_process');

function writeSpec(root, name, slug, extraFrontmatter = '') {
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const file = path.join(specsDir, name);
  fs.writeFileSync(file, `---\nslug: ${slug}\ntitle: "${slug}"\n${extraFrontmatter}---\n# ${slug}\n\n## Acceptance Criteria\n\n- AC1: The system shall exist.\n`, 'utf8');
  return file;
}

function writeConfig(root, scmProvider) {
  fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), `${JSON.stringify({
    scmProvider,
    specsDir: '{projectRoot}/.sdw/specs',
    stateDir: '{projectRoot}/.sdw/state'
  }, null, 2)}\n`, 'utf8');
}

function makeRoot(scmProvider = 'github') {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-loop-'));
  writeConfig(root, scmProvider);
  const alpha = writeSpec(root, '00001-alpha.md', '00001-alpha');
  return { root, alpha };
}

function writeState(root, runId, status, extra = {}) {
  const stateDir = path.join(root, '.sdw', 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  fs.writeFileSync(path.join(stateDir, `${runId}.state.json`), JSON.stringify({
    runId,
    status,
    specSlug: extra.specSlug || 'fixture',
    deliveryCommit: extra.deliveryCommit || null,
    branch: extra.branch || 'develop'
  }, null, 2), 'utf8');
}

function completingInvoke(root, calls) {
  return ({ runId, specPath }) => {
    calls.push(specPath);
    writeState(root, runId, 'completed', { deliveryCommit: `commit-${runId}` });
    return 0;
  };
}

function loadManifest(root, batchId) {
  return queue.loadManifest(queue.loadConfig(root), batchId);
}

test('AC1/AC2: --loop defaults false and parses true on run and resume', () => {
  assert.equal(cli.parseArgs(['run', 'x.md']).loop, false);
  assert.equal(cli.parseArgs(['run', 'x.md', '--loop']).loop, true);
  const resumed = cli.parseArgs(['resume', 'batch-1', '--loop']);
  assert.equal(resumed.loop, true);
  assert.equal(resumed.batchId, 'batch-1');
});

test('AC1/NS1: omitting --loop never queries open SCM issues and completes the finite queue', () => {
  const { root, alpha } = makeRoot();
  try {
    let listCalls = 0;
    const calls = [];
    const code = queue.runBatch([alpha], {
      root,
      noSync: true,
      _invoke: completingInvoke(root, calls),
      _loopDeps: {
        listOpenIssues: () => { listCalls += 1; throw new Error('gh must not be queried'); }
      }
    });
    assert.equal(code, 0);
    assert.equal(listCalls, 0, 'no open-issue query when --loop is omitted');
    const manifest = loadManifest(root);
    assert.equal(manifest.policy.loop, false);
    assert.equal(manifest.status, 'completed');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC2: --loop is recorded in the manifest and preserved across pause/resume', () => {
  const { root, alpha } = makeRoot();
  try {
    const pausedCalls = [];
    const pauseCode = queue.runBatch([alpha], {
      root,
      noSync: true,
      loop: true,
      _invoke: ({ runId, specPath }) => {
        pausedCalls.push(specPath);
        writeState(root, runId, 'paused');
        return 4;
      },
      _loopDeps: { listOpenIssues: () => [] }
    });
    assert.equal(pauseCode, 4);
    let manifest = loadManifest(root);
    assert.equal(manifest.policy.loop, true);
    assert.equal(manifest.status, 'paused');

    const calls = [];
    const code = queue.resumeBatch(manifest.batchId, {
      root,
      noSync: true,
      _invoke: completingInvoke(root, calls),
      _loopDeps: { listOpenIssues: () => [] }
    });
    assert.equal(code, 0);
    manifest = loadManifest(root, manifest.batchId);
    assert.equal(manifest.policy.loop, true, 'resume without --loop preserves policy.loop');
    assert.equal(manifest.status, 'completed');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC2: --loop on resume enables loop mode on a batch created without it', () => {
  const { root, alpha } = makeRoot();
  try {
    const pauseCode = queue.runBatch([alpha], {
      root,
      noSync: true,
      _invoke: ({ runId }) => { writeState(root, runId, 'paused'); return 4; }
    });
    assert.equal(pauseCode, 4);
    let manifest = loadManifest(root);
    assert.equal(manifest.policy.loop, false);

    let listCalls = 0;
    const calls = [];
    const code = queue.resumeBatch(manifest.batchId, {
      root,
      noSync: true,
      loop: true,
      _invoke: completingInvoke(root, calls),
      _loopDeps: { listOpenIssues: () => { listCalls += 1; return []; } }
    });
    assert.equal(code, 0);
    assert.ok(listCalls >= 1, 'loop discovery runs after the resumed item completes');
    manifest = loadManifest(root, manifest.batchId);
    assert.equal(manifest.policy.loop, true);
    assert.equal(manifest.status, 'completed');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC3/AC4/AC5/NS2: --loop imports, validates, syncs, commits, enqueues new issues once, skips known issues, and terminates cleanly', () => {
  const { root, alpha } = makeRoot();
  try {
    // Issue 900 already has a spec backed by frontmatter source+sourceIssue.
    writeSpec(root, '00900-existing.md', '00900-existing', 'id: "900"\nsource: github\nsourceIssue: 900\n');
    const imported = [];
    const validated = [];
    const committed = [];
    let syncs = 0;
    let listCalls = 0;
    const calls = [];
    const code = queue.runBatch([alpha], {
      root,
      noSync: true,
      loop: true,
      _invoke: completingInvoke(root, calls),
      _loopDeps: {
        listOpenIssues: () => {
          listCalls += 1;
          return [
            { number: 900, title: 'already imported', url: 'https://example.test/issues/900' },
            { number: 1002, title: 'second new', url: 'https://example.test/issues/1002' },
            { number: 1001, title: 'first new', url: 'https://example.test/issues/1001' }
          ];
        },
        importIssue: ({ issue }) => {
          imported.push(issue.id);
          const slug = `010${issue.id}-loop-${issue.id}`;
          const filePath = writeSpec(root, `${slug}.md`, slug, `id: "${issue.id}"\nsource: github\nsourceIssue: ${issue.id}\n`);
          return { filePath, slug };
        },
        validateSpec: ({ issue }) => { validated.push(issue.id); return { ok: true }; },
        syncIndex: () => { syncs += 1; return true; },
        commitImportedSpecs: ({ issue }) => { committed.push(issue.id); return { committed: true }; }
      }
    });
    assert.equal(code, 0);
    assert.ok(listCalls >= 2, 'discovery runs at boundaries and again until zero new issues remain');
    assert.deepEqual(imported, ['1001', '1002'], 'new issues imported once in ascending order; spec-backed 900 skipped');
    assert.deepEqual(validated, ['1001', '1002']);
    assert.deepEqual(committed, ['1001', '1002']);
    assert.equal(syncs, 2);
    const manifest = loadManifest(root);
    assert.equal(manifest.policy.loop, true);
    assert.equal(manifest.status, 'completed');
    assert.equal(manifest.total, 3);
    assert.deepEqual(manifest.queue.map(item => item.slug), ['00001-alpha', '0101001-loop-1001', '0101002-loop-1002']);
    assert.deepEqual(manifest.queue.map(item => item.status), ['completed', 'completed', 'completed']);
    assert.equal(calls.length, 3, 'loop-enqueued specs are delegated after the initial item');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC6/NS3: --loop with scmProvider none fails closed instead of silently completing', () => {
  const { root, alpha } = makeRoot('none');
  try {
    let listCalls = 0;
    const calls = [];
    const code = queue.runBatch([alpha], {
      root,
      noSync: true,
      loop: true,
      _invoke: completingInvoke(root, calls),
      _loopDeps: { listOpenIssues: () => { listCalls += 1; return []; } }
    });
    assert.notEqual(code, 0);
    assert.equal(listCalls, 0);
    const manifest = loadManifest(root);
    assert.equal(manifest.status, 'paused');
    assert.match(manifest.loopError, /--loop requires a configured scmProvider/);
    assert.match(manifest.loopError, /scmProvider is "none"/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC6/NS3: --loop with an unauthenticated SCM provider fails closed with a diagnostic', () => {
  const { root, alpha } = makeRoot('github');
  try {
    const calls = [];
    const code = queue.runBatch([alpha], {
      root,
      noSync: true,
      loop: true,
      _invoke: completingInvoke(root, calls),
      _loopDeps: {
        listOpenIssues: () => { throw new Error('gh auth login required'); }
      }
    });
    assert.notEqual(code, 0);
    const manifest = loadManifest(root);
    assert.equal(manifest.status, 'paused');
    assert.match(manifest.loopError, /failed to query open issues from scmProvider "github"/);
    assert.match(manifest.loopError, /gh auth login required/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC4/NS4: authoring validation failure halts the loop and never delegates the invalid spec', async (t) => {
  const { root, alpha } = makeRoot();
  try {
    const calls = [];
    const code = queue.runBatch([alpha], {
      root,
      noSync: true,
      loop: true,
      _invoke: completingInvoke(root, calls),
      _loopDeps: {
        listOpenIssues: () => [{ number: 2001, title: 'bad issue', url: 'https://example.test/issues/2001' }],
        importIssue: ({ issue }) => {
          const slug = `02001-loop-${issue.id}`;
          const filePath = writeSpec(root, `${slug}.md`, slug, `id: "${issue.id}"\nsource: github\nsourceIssue: ${issue.id}\n`);
          return { filePath, slug };
        },
        validateSpec: () => ({ ok: false, error: 'missing acceptance criteria' }),
        syncIndex: () => true,
        commitImportedSpecs: () => { throw new Error('must not commit an invalid spec'); }
      }
    });
    assert.notEqual(code, 0);
    assert.equal(calls.length, 1, 'only the initial spec is delegated');
    const manifest = loadManifest(root);
    assert.equal(manifest.status, 'paused');
    assert.match(manifest.loopError, /failed authoring validation/);
    assert.match(manifest.loopError, /missing acceptance criteria/);
    assert.equal(manifest.queue.length, 1, 'the invalid imported spec is not enqueued');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }

  // Spec 00439 AC1-AC5/NS1-NS5: folded here as subtests to stay within the
  // 1938 corpus ceiling.
  const importingStub439 = (r, indexFile, imported) => ({ issue }) => {
    imported.push(issue.id);
    const slug = `02001-loop-${issue.id}`;
    const filePath = writeSpec(r, `${slug}.md`, slug, `id: "${issue.id}"\nsource: github\nsourceIssue: ${issue.id}\n`);
    fs.appendFileSync(indexFile, `- ${slug}\n`, 'utf8');
    return { filePath, slug };
  };
  const makeRoot439 = () => {
    const res = makeRoot();
    const indexFile = path.join(res.root, '.sdw', 'specs', 'index.specs.md');
    fs.writeFileSync(indexFile, '# Specs\n', 'utf8');
    return { ...res, indexFile };
  };

  await t.test('00439 AC1/AC2/AC3/NS1/NS2/NS3: validation failure leaves no orphan, resume after fix enqueues once and clears loopError', () => {
    const { root: r, alpha: a, indexFile } = makeRoot439();
    try {
      const orphanPath = path.join(r, '.sdw', 'specs', '02001-loop-2001.md');
      const imported = [];
      const calls = [];
      const failingDeps = {
        listOpenIssues: () => [{ number: 2001, title: 'bad issue', url: 'https://example.test/issues/2001' }],
        importIssue: importingStub439(r, indexFile, imported),
        validateSpec: () => ({ ok: false, error: 'missing acceptance criteria' }),
        syncIndex: () => true,
        commitImportedSpecs: () => { throw new Error('must not commit an invalid spec'); }
      };
      assert.notEqual(queue.runBatch([a], { root: r, noSync: true, loop: true, _invoke: completingInvoke(r, calls), _loopDeps: failingDeps }), 0);
      let manifest = loadManifest(r);
      assert.equal(manifest.status, 'paused');
      assert.match(manifest.loopError, /failed authoring validation/);
      assert.equal(manifest.queue.length, 1);
      assert.equal(fs.existsSync(orphanPath), false);
      assert.equal(fs.readFileSync(indexFile, 'utf8'), '# Specs\n');

      const fixedDeps = { ...failingDeps, validateSpec: () => ({ ok: true }), commitImportedSpecs: () => ({ committed: true }) };
      assert.equal(queue.resumeBatch(manifest.batchId, { root: r, noSync: true, _invoke: completingInvoke(r, calls), _loopDeps: fixedDeps }), 0);
      manifest = loadManifest(r, manifest.batchId);
      assert.equal(manifest.status, 'completed');
      assert.equal(manifest.loopError, undefined);
      assert.equal(manifest.queue.length, 2);
      assert.equal(manifest.queue.filter(item => item.sourceIssue === '2001').length, 1);
      assert.deepEqual(imported, ['2001', '2001']);
      assert.equal(fs.existsSync(orphanPath), true);
      assert.equal(fs.readFileSync(indexFile, 'utf8').split('02001-loop-2001').length - 1, 1);
      assert.equal(queue.resumeBatch(manifest.batchId, { root: r, noSync: true, _invoke: completingInvoke(r, calls), _loopDeps: fixedDeps }), 0);
      assert.equal(loadManifest(r, manifest.batchId).queue.length, 2);
    } finally {
      fs.rmSync(r, { recursive: true, force: true });
    }
  });

  await t.test('00439 AC1/AC2/NS2: still-invalid spec keeps failing closed on resume', () => {
    const { root: r, alpha: a, indexFile } = makeRoot439();
    try {
      const orphanPath = path.join(r, '.sdw', 'specs', '02001-loop-2001.md');
      const imported = [];
      const calls = [];
      const deps = {
        listOpenIssues: () => [{ number: 2001, title: 'bad issue', url: 'https://example.test/issues/2001' }],
        importIssue: importingStub439(r, indexFile, imported),
        validateSpec: () => ({ ok: false, error: 'missing acceptance criteria' }),
        syncIndex: () => true,
        commitImportedSpecs: () => ({ committed: true })
      };
      assert.notEqual(queue.runBatch([a], { root: r, noSync: true, loop: true, _invoke: completingInvoke(r, calls), _loopDeps: deps }), 0);
      let manifest = loadManifest(r);
      assert.notEqual(queue.resumeBatch(manifest.batchId, { root: r, noSync: true, _invoke: completingInvoke(r, calls), _loopDeps: deps }), 0);
      manifest = loadManifest(r, manifest.batchId);
      assert.equal(manifest.status, 'paused');
      assert.match(manifest.loopError, /failed authoring validation/);
      assert.equal(manifest.queue.length, 1);
      assert.equal(fs.existsSync(orphanPath), false);
    } finally {
      fs.rmSync(r, { recursive: true, force: true });
    }
  });

  await t.test('00439 AC1/AC2/AC3/NS2: sync failure rolls back the import and resume enqueues once', () => {
    const { root: r, alpha: a, indexFile } = makeRoot439();
    try {
      const orphanPath = path.join(r, '.sdw', 'specs', '02001-loop-2001.md');
      const imported = [];
      const calls = [];
      const baseDeps = {
        listOpenIssues: () => [{ number: 2001, title: 'sync issue', url: 'https://example.test/issues/2001' }],
        importIssue: importingStub439(r, indexFile, imported),
        validateSpec: () => ({ ok: true }),
        commitImportedSpecs: () => ({ committed: true })
      };
      assert.notEqual(queue.runBatch([a], { root: r, noSync: true, loop: true, _invoke: completingInvoke(r, calls), _loopDeps: { ...baseDeps, syncIndex: () => { throw new Error('index unavailable'); } } }), 0);
      let manifest = loadManifest(r);
      assert.equal(manifest.status, 'paused');
      assert.match(manifest.loopError, /sync specification index/);
      assert.equal(manifest.queue.length, 1);
      assert.equal(fs.existsSync(orphanPath), false);
      assert.equal(fs.readFileSync(indexFile, 'utf8'), '# Specs\n');
      assert.equal(queue.resumeBatch(manifest.batchId, { root: r, noSync: true, _invoke: completingInvoke(r, calls), _loopDeps: { ...baseDeps, syncIndex: () => true } }), 0);
      manifest = loadManifest(r, manifest.batchId);
      assert.equal(manifest.status, 'completed');
      assert.equal(manifest.loopError, undefined);
      assert.equal(manifest.queue.length, 2);
      assert.equal(manifest.queue.filter(item => item.sourceIssue === '2001').length, 1);
    } finally {
      fs.rmSync(r, { recursive: true, force: true });
    }
  });

  await t.test('00439 AC1/AC2/AC3/NS2: commit failure rolls back the import and resume enqueues once', () => {
    const { root: r, alpha: a, indexFile } = makeRoot439();
    try {
      const orphanPath = path.join(r, '.sdw', 'specs', '02001-loop-2001.md');
      const imported = [];
      const calls = [];
      const baseDeps = {
        listOpenIssues: () => [{ number: 2001, title: 'commit issue', url: 'https://example.test/issues/2001' }],
        importIssue: importingStub439(r, indexFile, imported),
        validateSpec: () => ({ ok: true }),
        syncIndex: () => true,
        commitImportedSpecs: () => { throw new Error('commit failed'); }
      };
      assert.notEqual(queue.runBatch([a], { root: r, noSync: true, loop: true, _invoke: completingInvoke(r, calls), _loopDeps: baseDeps }), 0);
      let manifest = loadManifest(r);
      assert.equal(manifest.status, 'paused');
      assert.match(manifest.loopError, /failed to commit imported spec for issue #2001/);
      assert.equal(manifest.queue.length, 1);
      assert.equal(fs.existsSync(orphanPath), false);
      assert.equal(fs.readFileSync(indexFile, 'utf8'), '# Specs\n');
      assert.equal(queue.resumeBatch(manifest.batchId, { root: r, noSync: true, _invoke: completingInvoke(r, calls), _loopDeps: { ...baseDeps, commitImportedSpecs: () => ({ committed: true }) } }), 0);
      manifest = loadManifest(r, manifest.batchId);
      assert.equal(manifest.status, 'completed');
      assert.equal(manifest.loopError, undefined);
      assert.equal(manifest.queue.length, 2);
      assert.equal(manifest.queue.filter(item => item.sourceIssue === '2001').length, 1);
    } finally {
      fs.rmSync(r, { recursive: true, force: true });
    }
  });

  // Spec 00596 supersedes the 00439 NS1 retry expectation for this shape:
  // when a spec file for the failed issue already exists on disk, resume
  // skips re-import and preserves it instead of halting on overwrite refusal.
  // The retry still applies when no file exists (see the 00596 AC3 subtest).
  await t.test('00596 AC2 supersedes 00439 NS1: pre-existing spec on disk for a failed issue is preserved and skipped on resume', () => {
    const { root: r, alpha: a, indexFile } = makeRoot439();
    try {
      const imported = [];
      const calls = [];
      const failingDeps = {
        listOpenIssues: () => [{ number: 2001, title: 'bad issue', url: 'https://example.test/issues/2001' }],
        importIssue: importingStub439(r, indexFile, imported),
        validateSpec: () => ({ ok: false, error: 'missing acceptance criteria' }),
        syncIndex: () => true,
        commitImportedSpecs: () => ({ committed: true })
      };
      assert.notEqual(queue.runBatch([a], { root: r, noSync: true, loop: true, _invoke: completingInvoke(r, calls), _loopDeps: failingDeps }), 0);
      let manifest = loadManifest(r);
      const existingPath = writeSpec(r, '02001-loop-2001.md', '02001-loop-2001', 'id: "2001"\nsource: github\nsourceIssue: 2001\n');
      const existingContent = fs.readFileSync(existingPath, 'utf8');
      assert.equal(queue.resumeBatch(manifest.batchId, { root: r, noSync: true, _invoke: completingInvoke(r, calls), _loopDeps: { ...failingDeps, validateSpec: () => ({ ok: true }) } }), 0);
      manifest = loadManifest(r, manifest.batchId);
      assert.equal(manifest.status, 'completed');
      assert.equal(manifest.queue.length, 1, 'the on-disk spec is skipped, not re-imported or enqueued');
      assert.equal(manifest.queue.filter(item => item.sourceIssue === '2001').length, 0);
      assert.deepEqual(imported, ['2001'], 'resume does not call importIssue again');
      assert.equal(fs.readFileSync(existingPath, 'utf8'), existingContent, 'the existing spec file is preserved untouched');
      assert.equal(manifest.loopError, undefined);
    } finally {
      fs.rmSync(r, { recursive: true, force: true });
    }
  });

  await t.test('00439 AC4/NS4: validly enqueued and spec-backed issues are still skipped without duplicates', () => {
    const { root: r, alpha: a, indexFile } = makeRoot439();
    try {
      writeSpec(r, '00900-existing.md', '00900-existing', 'id: "900"\nsource: github\nsourceIssue: 900\n');
      const imported = [];
      let syncs = 0;
      const calls = [];
      assert.equal(queue.runBatch([a], {
        root: r, noSync: true, loop: true, _invoke: completingInvoke(r, calls),
        _loopDeps: {
          listOpenIssues: () => [
            { number: 900, title: 'already imported', url: 'https://example.test/issues/900' },
            { number: 2001, title: 'new issue', url: 'https://example.test/issues/2001' }
          ],
          importIssue: importingStub439(r, indexFile, imported),
          validateSpec: () => ({ ok: true }),
          syncIndex: () => { syncs += 1; return true; },
          commitImportedSpecs: () => ({ committed: true })
        }
      }), 0);
      assert.deepEqual(imported, ['2001']);
      assert.equal(syncs, 1);
      const manifest = loadManifest(r);
      assert.equal(manifest.status, 'completed');
      assert.equal(manifest.queue.length, 2);
      assert.equal(manifest.queue.filter(item => item.sourceIssue === '2001').length, 1);
      assert.equal(manifest.loopError, undefined);
    } finally {
      fs.rmSync(r, { recursive: true, force: true });
    }
  });

  // Spec 00440: the real defaultCommitLoopImport (no commitImportedSpecs stub)
  // must scope the loop import commit to the imported spec and synced index,
  // even when unrelated changes are already staged on the integration branch.
  const git440 = (r, args) => execFileSync('git', args, { cwd: r, encoding: 'utf8' });
  const makeGitRoot440 = ({ unrelated }) => {
    const { root: r, alpha: a, indexFile } = makeRoot439();
    git440(r, ['init', '-q', '-b', 'develop']);
    git440(r, ['config', 'user.email', 'test@example.com']);
    git440(r, ['config', 'user.name', 'SDW Test']);
    git440(r, ['add', '--', '.sdw/config.json', '.sdw/specs/00001-alpha.md', '.sdw/specs/index.specs.md']);
    git440(r, ['commit', '-q', '-m', 'init']);
    if (unrelated) {
      fs.writeFileSync(path.join(r, 'staged-unrelated.txt'), 'operator work\n', 'utf8');
      git440(r, ['add', '--', 'staged-unrelated.txt']);
    }
    return { root: r, alpha: a, indexFile };
  };
  const loopDeps440 = (r, indexFile, state) => ({
    listOpenIssues: () => {
      state.listCalls += 1;
      return state.listCalls === 1 ? [{ number: 2002, title: 'loop issue', url: 'https://example.test/issues/2002' }] : [];
    },
    importIssue: ({ issue }) => {
      const slug = `02002-loop-${issue.id}`;
      const filePath = writeSpec(r, `${slug}.md`, slug, `id: "${issue.id}"\nsource: github\nsourceIssue: ${issue.id}\n`);
      fs.appendFileSync(indexFile, `- ${slug}\n`, 'utf8');
      return { filePath, slug };
    },
    validateSpec: () => ({ ok: true }),
    syncIndex: () => true
    // commitImportedSpecs omitted on purpose: exercises defaultCommitLoopImport.
  });
  const headFiles440 = (r) => git440(r, ['diff-tree', '--no-commit-id', '--name-only', '-r', '--root', 'HEAD'])
    .split('\n').map(line => line.trim()).filter(Boolean).sort();
  const stagedFiles440 = (r) => git440(r, ['diff', '--cached', '--name-only'])
    .split('\n').map(line => line.trim()).filter(Boolean).sort();

  await t.test('00440 AC1/AC2/NS1/NS2: loop import commit excludes a pre-staged unrelated file and keeps it staged', () => {
    const { root: r, alpha: a, indexFile } = makeGitRoot440({ unrelated: true });
    try {
      const state = { listCalls: 0 };
      const calls = [];
      assert.equal(queue.runBatch([a], {
        root: r, noSync: true, loop: true, _invoke: completingInvoke(r, calls),
        _loopDeps: loopDeps440(r, indexFile, state)
      }), 0);
      assert.deepEqual(headFiles440(r), ['.sdw/specs/02002-loop-2002.md', '.sdw/specs/index.specs.md']);
      assert.deepEqual(stagedFiles440(r), ['staged-unrelated.txt']);
      assert.equal(fs.readFileSync(path.join(r, 'staged-unrelated.txt'), 'utf8'), 'operator work\n');
      const manifest = loadManifest(r);
      assert.equal(manifest.status, 'completed');
      assert.equal(manifest.queue.length, 2);
    } finally {
      fs.rmSync(r, { recursive: true, force: true });
    }
  });

  await t.test('00440 AC3/NS3: loop import without unrelated staged changes still commits the spec and index', () => {
    const { root: r, alpha: a, indexFile } = makeGitRoot440({ unrelated: false });
    try {
      const state = { listCalls: 0 };
      const calls = [];
      assert.equal(queue.runBatch([a], {
        root: r, noSync: true, loop: true, _invoke: completingInvoke(r, calls),
        _loopDeps: loopDeps440(r, indexFile, state)
      }), 0);
      assert.deepEqual(headFiles440(r), ['.sdw/specs/02002-loop-2002.md', '.sdw/specs/index.specs.md']);
      assert.deepEqual(stagedFiles440(r), []);
      const manifest = loadManifest(r);
      assert.equal(manifest.status, 'completed');
      assert.equal(manifest.queue.length, 2);
    } finally {
      fs.rmSync(r, { recursive: true, force: true });
    }
  });

  // Spec 00458: priority-aware pending-tail reordering at loop boundaries.
  const relSpec458 = (r, file) => path.relative(r, file).replace(/\\/g, '/');
  const queueItem458 = (r, file, slug, status) => ({
    index: 0, spec: relSpec458(r, file), slug, status,
    skipReason: null, runId: null, deliveryCommit: null, branch: null,
    durationMs: null, startedAt: null, endedAt: null, error: null
  });
  const manifest458 = (batchId, items, currentIndex) => {
    items.forEach((item, index) => { item.index = index; });
    return {
      batchId, status: 'in_progress', policy: { loop: true },
      total: items.length, currentIndex, queue: items
    };
  };

  await t.test('00458 AC1/AC2/NS1/NS2: urgent/high new issues move ahead of pending mid/low, low stays behind mid, non-pending fixed, indexes/currentIndex consistent', () => {
    const { root: r } = makeRoot();
    try {
      const doneFile = writeSpec(r, '00010-done458.md', '00010-done458');
      const activeFile = writeSpec(r, '00011-active458.md', '00011-active458');
      const midFile = writeSpec(r, '00012-mid458.md', '00012-mid458', 'priority: mid\n');
      const lowFile = writeSpec(r, '00013-low458.md', '00013-low458', 'priority: low\n');
      const absentFile = writeSpec(r, '00014-absent458.md', '00014-absent458');
      const manifest = manifest458('batch-458test1', [
        queueItem458(r, doneFile, '00010-done458', 'completed'),
        queueItem458(r, activeFile, '00011-active458', 'in_progress'),
        queueItem458(r, midFile, '00012-mid458', 'pending'),
        queueItem458(r, lowFile, '00013-low458', 'pending'),
        queueItem458(r, absentFile, '00014-absent458', 'pending')
      ], 1);
      queue.saveManifest(queue.loadConfig(r), manifest);
      const priorities458 = { '3001': 'low', '3002': 'urgent', '3003': 'high' };
      const deps458 = {
        listOpenIssues: () => [
          { number: 3003, title: 'high new', url: 'https://example.test/issues/3003' },
          { number: 3001, title: 'low new', url: 'https://example.test/issues/3001' },
          { number: 3002, title: 'urgent new', url: 'https://example.test/issues/3002' }
        ],
        importIssue: ({ issue }) => {
          const slug = `030${issue.id}-new${issue.id}`;
          const filePath = writeSpec(r, `${slug}.md`, slug, `id: "${issue.id}"\nsource: github\nsourceIssue: ${issue.id}\npriority: ${priorities458[issue.id]}\n`);
          return { filePath, slug };
        },
        validateSpec: () => ({ ok: true }),
        syncIndex: () => true,
        commitImportedSpecs: () => ({ committed: true })
      };
      const found = queue.discoverAndEnqueueOpenIssues({ config: queue.loadConfig(r), manifest, options: { _loopDeps: deps458 } });
      assert.equal(found.enqueued, 3);
      assert.deepEqual(manifest.queue.map(item => item.slug), [
        '00010-done458', '00011-active458', '0303002-new3002', '0303003-new3003',
        '00012-mid458', '00014-absent458', '00013-low458', '0303001-new3001'
      ]);
      assert.equal(manifest.queue[0].status, 'completed');
      assert.equal(manifest.queue[0].index, 0);
      assert.equal(manifest.queue[1].status, 'in_progress');
      assert.equal(manifest.queue[1].index, 1);
      manifest.queue.forEach((item, index) => assert.equal(item.index, index));
      assert.equal(manifest.currentIndex, 2);
      const persisted = loadManifest(r, 'batch-458test1');
      assert.deepEqual(persisted.queue.map(item => item.slug), manifest.queue.map(item => item.slug));
      assert.equal(persisted.currentIndex, 2);
      const again = queue.discoverAndEnqueueOpenIssues({ config: queue.loadConfig(r), manifest, options: { _loopDeps: deps458 } });
      assert.equal(again.enqueued, 0);
      assert.deepEqual(manifest.queue.map(item => item.slug), [
        '00010-done458', '00011-active458', '0303002-new3002', '0303003-new3003',
        '00012-mid458', '00014-absent458', '00013-low458', '0303001-new3001'
      ], 'repeating boundary discovery with unchanged priorities is idempotent');
    } finally {
      fs.rmSync(r, { recursive: true, force: true });
    }
  });

  await t.test('00458 AC3/NS3: judgePriority override moves a pending item ahead of high; frontmatter unchanged without override', () => {
    const { root: r } = makeRoot();
    try {
      const doneFile = writeSpec(r, '00020-done458.md', '00020-done458');
      const highFile = writeSpec(r, '00021-high458.md', '00021-high458', 'priority: high\n');
      const midFile = writeSpec(r, '00022-mid458.md', '00022-mid458', 'priority: mid\n');
      const lowFile = writeSpec(r, '00023-low458.md', '00023-low458', 'priority: low\n');
      const manifest = manifest458('batch-458test2', [
        queueItem458(r, doneFile, '00020-done458', 'completed'),
        queueItem458(r, highFile, '00021-high458', 'pending'),
        queueItem458(r, midFile, '00022-mid458', 'pending'),
        queueItem458(r, lowFile, '00023-low458', 'pending')
      ], 1);
      queue.saveManifest(queue.loadConfig(r), manifest);
      queue.discoverAndEnqueueOpenIssues({ config: queue.loadConfig(r), manifest, options: { _loopDeps: { listOpenIssues: () => [] } } });
      assert.deepEqual(manifest.queue.map(item => item.slug), ['00020-done458', '00021-high458', '00022-mid458', '00023-low458'], 'absent override leaves frontmatter priority order unchanged');
      queue.discoverAndEnqueueOpenIssues({
        config: queue.loadConfig(r), manifest,
        options: { _loopDeps: { listOpenIssues: () => [], judgePriority: ({ item }) => (item.slug === '00022-mid458' ? 'urgent' : undefined) } }
      });
      assert.deepEqual(manifest.queue.map(item => item.slug), ['00020-done458', '00022-mid458', '00021-high458', '00023-low458'], 'override marking the mid item urgent moves it ahead of the high item');
      assert.equal(manifest.currentIndex, 1);
      manifest.queue.forEach((item, index) => assert.equal(item.index, index));
      queue.discoverAndEnqueueOpenIssues({
        config: queue.loadConfig(r), manifest,
        options: { _loopDeps: { listOpenIssues: () => [], priorityForItem: item => (item.slug === '00023-low458' ? 'urgent' : undefined) } }
      });
      assert.deepEqual(manifest.queue.map(item => item.slug), ['00020-done458', '00023-low458', '00021-high458', '00022-mid458'], 'priorityForItem override also drives the pending tail');
      queue.discoverAndEnqueueOpenIssues({
        config: queue.loadConfig(r), manifest,
        options: {
          _loopDeps: {
            listOpenIssues: () => [],
            judgePriority: ({ item }) => (item.slug === '00021-high458' ? 'garbage' : (item.slug === '00023-low458' ? 'URGENT' : undefined))
          }
        }
      });
      assert.deepEqual(manifest.queue.map(item => item.slug), ['00020-done458', '00021-high458', '00022-mid458', '00023-low458'], 'unrecognized or wrong-case judge priorities are ignored and fall back to frontmatter');
    } finally {
      fs.rmSync(r, { recursive: true, force: true });
    }
  });

  await t.test('00458 AC4/NS4: failed validation at loop boundary leaves queue order byte-identical', () => {
    const { root: r } = makeRoot();
    try {
      const doneFile = writeSpec(r, '00030-done458.md', '00030-done458');
      const midFile = writeSpec(r, '00031-mid458.md', '00031-mid458', 'priority: mid\n');
      const lowFile = writeSpec(r, '00032-low458.md', '00032-low458', 'priority: low\n');
      const manifest = manifest458('batch-458test3', [
        queueItem458(r, doneFile, '00030-done458', 'completed'),
        queueItem458(r, midFile, '00031-mid458', 'pending'),
        queueItem458(r, lowFile, '00032-low458', 'pending')
      ], 1);
      queue.saveManifest(queue.loadConfig(r), manifest);
      const before = JSON.stringify(manifest.queue);
      const persistedBefore = JSON.stringify(loadManifest(r, 'batch-458test3').queue);
      const badSlug = '03999-bad3999';
      assert.throws(() => queue.discoverAndEnqueueOpenIssues({
        config: queue.loadConfig(r), manifest,
        options: {
          _loopDeps: {
            listOpenIssues: () => [{ number: 3999, title: 'bad urgent', url: 'https://example.test/issues/3999' }],
            importIssue: ({ issue }) => {
              const filePath = writeSpec(r, `${badSlug}.md`, badSlug, `id: "${issue.id}"\nsource: github\nsourceIssue: ${issue.id}\npriority: urgent\n`);
              return { filePath, slug: badSlug };
            },
            validateSpec: () => ({ ok: false, error: 'invalid priority spec' }),
            syncIndex: () => { throw new Error('must not sync an invalid spec'); },
            commitImportedSpecs: () => { throw new Error('must not commit an invalid spec'); }
          }
        }
      }), /failed authoring validation/);
      assert.equal(JSON.stringify(manifest.queue), before, 'no reorder or index change on failed validation');
      assert.equal(JSON.stringify(loadManifest(r, 'batch-458test3').queue), persistedBefore);
      assert.equal(fs.existsSync(path.join(r, '.sdw', 'specs', `${badSlug}.md`)), false);
    } finally {
      fs.rmSync(r, { recursive: true, force: true });
    }
  });

  // Spec 00596: --loop discovery must skip (never re-import) an open issue
  // whose spec file already sits on disk in specsDir, even when a prior
  // loopError/loopFailedIssues entry flagged it for retry; retry only when
  // no such file exists.
  await t.test('00596 AC1: untracked spec on disk with no loopError is skipped without calling importIssue', () => {
    const { root: r, alpha: a } = makeRoot();
    try {
      const existingPath = writeSpec(r, '05901-existing.md', '05901-existing', 'id: "5901"\nsource: github\nsourceIssue: 5901\n');
      const existingContent = fs.readFileSync(existingPath, 'utf8');
      const manifest = manifest458('batch-596a', [queueItem458(r, a, '00001-alpha', 'completed')], 1);
      queue.saveManifest(queue.loadConfig(r), manifest);
      const imported = [];
      const found = queue.discoverAndEnqueueOpenIssues({
        config: queue.loadConfig(r), manifest,
        options: {
          _loopDeps: {
            listOpenIssues: () => [{ number: 5901, title: 'already authored', url: 'https://example.test/issues/5901' }],
            importIssue: ({ issue }) => { imported.push(issue.id); throw new Error('must not import an issue with a spec on disk'); },
            validateSpec: () => { throw new Error('must not validate a skipped issue'); },
            syncIndex: () => { throw new Error('must not sync a skipped issue'); },
            commitImportedSpecs: () => { throw new Error('must not commit a skipped issue'); }
          }
        }
      });
      assert.deepEqual(imported, [], 'importIssue is not called for a spec-backed issue');
      assert.equal(found.enqueued, 0);
      assert.equal(found.discovered, 1);
      assert.equal(found.skipped, 1);
      assert.equal(manifest.queue.length, 1, 'the existing spec is not enqueued again');
      assert.equal(fs.readFileSync(existingPath, 'utf8'), existingContent, 'the existing spec file is preserved untouched');
    } finally {
      fs.rmSync(r, { recursive: true, force: true });
    }
  });

  await t.test('00596 AC2: spec on disk referenced by loopError (and by loopFailedIssues on ADO) is preserved and skipped without importIssue', () => {
    // GitHub loopError mentions #5902.
    const gh = makeRoot();
    try {
      const existingPath = writeSpec(gh.root, '05902-existing.md', '05902-existing', 'id: "5902"\nsource: github\nsourceIssue: 5902\n');
      const existingContent = fs.readFileSync(existingPath, 'utf8');
      const manifest = manifest458('batch-596b', [queueItem458(gh.root, gh.alpha, '00001-alpha', 'completed')], 1);
      manifest.loopError = '--loop: failed to import open issue #5902 via sdw-spec import: Specification for remote work item #5902 already exists on disk. Overwrite rejected without --force.';
      queue.saveManifest(queue.loadConfig(gh.root), manifest);
      const imported = [];
      const found = queue.discoverAndEnqueueOpenIssues({
        config: queue.loadConfig(gh.root), manifest,
        options: {
          _loopDeps: {
            listOpenIssues: () => [{ number: 5902, title: 'already authored', url: 'https://example.test/issues/5902' }],
            importIssue: ({ issue }) => { imported.push(issue.id); throw new Error('must not re-import an issue with a spec on disk'); },
            validateSpec: () => { throw new Error('must not validate a skipped issue'); },
            syncIndex: () => { throw new Error('must not sync a skipped issue'); },
            commitImportedSpecs: () => { throw new Error('must not commit a skipped issue'); }
          }
        }
      });
      assert.deepEqual(imported, [], 'importIssue is not called when loopError names an issue backed by a spec on disk');
      assert.equal(found.enqueued, 0);
      assert.equal(found.skipped, 1);
      assert.equal(manifest.queue.length, 1);
      assert.equal(fs.readFileSync(existingPath, 'utf8'), existingContent, 'the existing spec file is preserved untouched');
      assert.equal(manifest.loopError, undefined, 'a skipped discovery clears the stale loopError instead of halting');
    } finally {
      fs.rmSync(gh.root, { recursive: true, force: true });
    }

    // Azure DevOps loopFailedIssues names 5904.
    const ado = makeRoot('azure-devops');
    try {
      const existingPath = writeSpec(ado.root, '05904-existing.md', '05904-existing', 'id: "5904"\nsource: azure-devops\nsourceIssue: 5904\n');
      const existingContent = fs.readFileSync(existingPath, 'utf8');
      const manifest = manifest458('batch-596b-ado', [queueItem458(ado.root, ado.alpha, '00001-alpha', 'completed')], 1);
      manifest.loopFailedIssues = [{ provider: 'azure-devops', id: 5904 }];
      queue.saveManifest(queue.loadConfig(ado.root), manifest);
      const imported = [];
      const found = queue.discoverAndEnqueueOpenIssues({
        config: queue.loadConfig(ado.root), manifest,
        options: {
          _loopDeps: {
            listOpenIssues: () => [{ id: 5904, title: 'already authored', url: 'https://example.test/issues/5904' }],
            importIssue: ({ issue }) => { imported.push(issue.id); throw new Error('must not re-import an ADO issue with a spec on disk'); },
            validateSpec: () => { throw new Error('must not validate a skipped issue'); },
            syncIndex: () => { throw new Error('must not sync a skipped issue'); },
            commitImportedSpecs: () => { throw new Error('must not commit a skipped issue'); }
          }
        }
      });
      assert.deepEqual(imported, [], 'importIssue is not called when loopFailedIssues names an ADO issue backed by a spec on disk');
      assert.equal(found.enqueued, 0);
      assert.equal(found.skipped, 1);
      assert.equal(fs.readFileSync(existingPath, 'utf8'), existingContent, 'the existing ADO spec file is preserved untouched');
    } finally {
      fs.rmSync(ado.root, { recursive: true, force: true });
    }
  });

  await t.test('00596 AC3: issue in loopError with no spec file on disk still retries importIssue', () => {
    const { root: r, alpha: a } = makeRoot();
    try {
      const manifest = manifest458('batch-596c', [queueItem458(r, a, '00001-alpha', 'completed')], 1);
      manifest.loopError = '--loop: failed to import open issue #5903 via sdw-spec import: transient import failure';
      queue.saveManifest(queue.loadConfig(r), manifest);
      const imported = [];
      const found = queue.discoverAndEnqueueOpenIssues({
        config: queue.loadConfig(r), manifest,
        options: {
          _loopDeps: {
            listOpenIssues: () => [{ number: 5903, title: 'retry me', url: 'https://example.test/issues/5903' }],
            importIssue: ({ issue }) => {
              imported.push(issue.id);
              const slug = `05903-loop-${issue.id}`;
              const filePath = writeSpec(r, `${slug}.md`, slug, `id: "${issue.id}"\nsource: github\nsourceIssue: ${issue.id}\n`);
              return { filePath, slug };
            },
            validateSpec: () => ({ ok: true }),
            syncIndex: () => true,
            commitImportedSpecs: () => ({ committed: true })
          }
        }
      });
      assert.deepEqual(imported, ['5903'], 'a previously failed issue with no file on disk retries importIssue');
      assert.equal(found.enqueued, 1);
      assert.equal(found.skipped, 0);
      assert.equal(manifest.queue.length, 2);
      assert.equal(manifest.queue.filter(item => item.sourceIssue === '5903').length, 1);
      assert.equal(manifest.loopError, undefined);
      assert.ok(fs.existsSync(path.join(r, '.sdw', 'specs', '05903-loop-5903.md')), 'the retried import lands its spec on disk');
    } finally {
      fs.rmSync(r, { recursive: true, force: true });
    }
  });
});
}

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_batch_status_step.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// sdw-batch status table: a running item's Status cell names the step being
// executed (dedicated Step column), derived from its run state (first step not completed/skipped),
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
    assert.equal(rowCells(output, '00002-live')[2], 'awaiting_implementation');
    assert.equal(rowCells(output, '00002-live')[3], '4/8 impl');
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
    assert.equal(rowCells(queue.formatStatus(manifest, { config }), '00001-live')[3], '5/8 scoring');

    const reviewing = completedSteps(6);
    reviewing['7'] = { name: 'code_review', status: 'awaiting_review' };
    writeRunState(root, 'run-live', reviewing, 6);
    assert.equal(rowCells(queue.formatStatus(manifest, { config }), '00001-live')[3], '7/8 review');

    // Root-only resolution (loadConfig fallback) finds the same run state.
    assert.equal(rowCells(queue.formatStatus(manifest, { root }), '00001-live')[3], '7/8 review');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
}

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_batch_resume_reconcile.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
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
}

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_batch_awaiting_merge.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// Spec 00095 AC1-AC8: sdw-batch shall await pull-request convergence and
// merge before starting the next queued spec. An item is not done because
// its run exited 0; with automation.autoMerge enabled it is done when its
// pull request landed. The batch records awaiting_merge, pauses, and on
// resume reconciles the observed pull-request state before advancing.
// With autoMerge disabled it advances on run completion, recording the
// open pull request (AC5); Step 8 records the merge outcome in run state
// (AC6); summary/status show awaiting_merge items (AC7).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const queue = require('../skills/sdw-batch/scripts/batch_queue.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const CLI = path.join(__dirname, '..', 'skills', 'sdw-batch', 'scripts', 'sdw_batch.cjs');

// Spec 027: Step 5 delegates scoring to a judge; wire the deterministic stub
// so the AC6 sdw-run integration test runs unattended past Step 4.
require('./fixtures/judge_env.cjs').installJudgeEnv();
const JUDGE_STUB = path.resolve(__dirname, 'fixtures', 'judge_stub.cjs');
function judgeScoring(mode = 'all') {
  return { judgeCommand: `node "${JUDGE_STUB}" {promptFile} {verdictFile} ${mode}` };
}

function writeSpec(root, name, slug) {
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const file = path.join(specsDir, name);
  fs.writeFileSync(file, `---\nslug: ${slug}\ntitle: "${slug}"\n---\n# ${slug}\n\nFixture specification.\n\n## Implementation Plan\n\n## Acceptance Criteria\n\n- AC1: The system shall exist.\n`, 'utf8');
  return file;
}

function writeConfig(root, { autoMerge = true, branching } = {}) {
  fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    automation: { autoShip: autoMerge, autoMerge },
    branching: branching || {
      workBranch: 'develop',
      integrationBranch: 'develop',
      syncWorkBranchAfterMerge: true,
      featurePrefix: 'feature/'
    },
    scmProvider: 'github'
  }, null, 2), 'utf8');
}

function setupProject(options) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-await-'));
  const alpha = writeSpec(root, '00001-alpha.md', '00001-alpha');
  const beta = writeSpec(root, '00002-beta.md', '00002-beta');
  writeConfig(root, options);
  return { root, specs: [alpha, beta] };
}

function openPr(number = 122, extra = {}) {
  return {
    number,
    url: `https://example.invalid/pull/${number}`,
    state: 'OPEN',
    merged: false,
    head: 'feature/00001-alpha',
    base: 'develop',
    ...extra
  };
}

function mergedPr(number = 122, extra = {}) {
  return {
    number,
    url: `https://example.invalid/pull/${number}`,
    state: 'MERGED',
    merged: true,
    head: 'feature/00001-alpha',
    base: 'develop',
    ...extra
  };
}

function mergeRefused(extra = {}) {
  return {
    requested: true,
    attempted: true,
    ok: false,
    reason: 'merge refused: checks pending',
    error: 'merge refused: checks pending',
    ...extra
  };
}

function writeRunState(root, runId, extra = {}) {
  const stateDir = path.join(root, '.sdw', 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  const state = {
    runId,
    status: 'completed',
    specSlug: 'fixture',
    deliveryCommit: null,
    branch: 'feature/00001-alpha',
    shipStatus: 'delivered',
    pullRequest: null,
    merge: null,
    branchingSync: null,
    reviewConvergence: null,
    ...extra
  };
  fs.writeFileSync(path.join(stateDir, `${runId}.state.json`), JSON.stringify(state, null, 2), 'utf8');
  return state;
}

function captureAll(fn) {
  const chunks = [];
  const originals = { log: console.log, warn: console.warn, error: console.error };
  console.log = (...args) => chunks.push(args.join(' '));
  console.warn = (...args) => chunks.push(args.join(' '));
  console.error = (...args) => chunks.push(args.join(' '));
  try {
    return { result: fn(), output: chunks.join('\n') };
  } finally {
    console.log = originals.log;
    console.warn = originals.warn;
    console.error = originals.error;
  }
}

// Resume observes the pull request through the production SCM query path:
// a stub `gh`/`az` CLI on PATH answers `pr view`/`repos pr show` from env
// vars, so the tests exercise the same command the CLI runs in production.
const GH_STUB = [
  '#!/usr/bin/env node',
  "'use strict';",
  'const args = process.argv.slice(2);',
  'if (process.env.SDW_STUB_GH_FAIL) process.exit(1);',
  "if (args[0] === 'pr' && args[1] === 'view') {",
  '  const numArg = args.find(a => /^\\d+$/.test(a));',
  "  const state = process.env.SDW_STUB_GH_STATE || 'OPEN';",
  '  const number = numArg ? Number(numArg) : 122;',
  "  console.log(JSON.stringify({ number, state, mergedAt: state === 'MERGED' ? '2026-12-12T00:00:00Z' : null, url: 'https://example.invalid/pull/' + number }));",
  '  process.exit(0);',
  '}',
  'process.exit(1);',
  ''
].join('\n');

const AZ_STUB = [
  '#!/usr/bin/env node',
  "'use strict';",
  'const args = process.argv.slice(2);',
  'if (process.env.SDW_STUB_AZ_FAIL) process.exit(1);',
  "if (args[0] === 'repos' && args[1] === 'pr' && args[2] === 'show') {",
  '  const idArg = args.find(a => /^\\d+$/.test(a));',
  "  const status = process.env.SDW_STUB_AZ_STATUS || 'completed';",
  '  const number = idArg ? Number(idArg) : 122;',
  "  console.log(JSON.stringify({ pullRequestId: number, status, url: 'https://example.invalid/pull/' + number }));",
  '  process.exit(0);',
  '}',
  'process.exit(1);',
  ''
].join('\n');

function withStubBin(root, files, env, fn) {
  const binDir = path.join(root, '.stub-bin');
  fs.mkdirSync(binDir, { recursive: true });
  for (const [name, script] of Object.entries(files)) {
    const file = path.join(binDir, name);
    fs.writeFileSync(file, script, { mode: 0o755 });
    fs.chmodSync(file, 0o755);
  }
  const previous = {};
  for (const key of Object.keys(env)) previous[key] = process.env[key];
  const previousPath = process.env.PATH;
  process.env.PATH = binDir + path.delimiter + (previousPath || '');
  for (const [key, value] of Object.entries(env)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    return fn();
  } finally {
    if (previousPath === undefined) delete process.env.PATH;
    else process.env.PATH = previousPath;
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

function withGhStub(root, { state = 'OPEN', fail = false } = {}, fn) {
  return withStubBin(root, { gh: GH_STUB }, {
    SDW_STUB_GH_STATE: state,
    SDW_STUB_GH_FAIL: fail ? '1' : undefined
  }, fn);
}

function itemPrNumber(item) {
  if (!item) return null;
  const value = item.prNumber ?? item.pullRequestNumber
    ?? (item.pullRequest && item.pullRequest.number)
    ?? (item.pr && item.pr.number);
  return value === null || value === undefined ? null : String(value);
}

function itemPrState(item) {
  if (!item) return null;
  const value = item.prState ?? item.pullRequestState ?? item.observedPrState
    ?? (item.pullRequest && item.pullRequest.state)
    ?? (item.pr && item.pr.state);
  return value === null || value === undefined ? null : String(value);
}

function itemShowsMerged(item) {
  if (!item) return false;
  if (itemPrState(item) === 'MERGED') return true;
  if (item.prMerged === true || item.merged === true) return true;
  if (item.pullRequest && item.pullRequest.merged === true) return true;
  return false;
}

function combinedText(output, manifest, item) {
  return [output || '', JSON.stringify(manifest || {}), JSON.stringify(item || {})].join('\n');
}

function awaitingManifest(root, specs, runId, { prNumber = 122, prState = 'OPEN' } = {}) {
  const config = queue.loadConfig(root);
  const manifest = queue.createManifest({ specs, options: { batchId: 'batch-pr-wait' }, config });
  const item = manifest.queue[0];
  item.status = 'awaiting_merge';
  item.runId = runId;
  item.deliveryCommit = 'commit-1';
  item.branch = 'feature/00001-alpha';
  item.pullRequest = { number: prNumber, state: prState, url: `https://example.invalid/pull/${prNumber}` };
  item.prNumber = prNumber;
  item.prState = prState;
  manifest.status = 'paused';
  queue.saveManifest(config, manifest);
  return { config, manifest };
}

function resumeAwaiting({ observed, stateExtra }) {
  const { root, specs } = setupProject({ autoMerge: true });
  const runId = 'run-pr-122';
  const { config, manifest } = awaitingManifest(root, specs, runId);
  writeRunState(root, runId, {
    deliveryCommit: 'commit-1',
    pullRequest: openPr(122),
    merge: mergeRefused(),
    branchingSync: {
      status: 'skipped',
      reason: 'pull request not observed as MERGED',
      workBranch: 'develop',
      integrationBranch: 'develop'
    },
    ...stateExtra
  });
  const calls = [];
  const { result, output } = withGhStub(root, { state: observed.state || 'OPEN' }, () => captureAll(() => queue.resumeBatch(manifest.batchId, {
    root,
    noSync: true,
    autoMerge: true,
    _invoke: (args) => {
      calls.push(args);
      writeRunState(root, args.runId, {
        deliveryCommit: 'commit-2',
        pullRequest: mergedPr(123, { head: 'feature/00002-beta' })
      });
      return 0;
    }
  })));
  const after = queue.loadManifest(config, manifest.batchId);
  return { root, config, after, calls, result, output, item: after.queue[0] };
}

test('AC1: autoMerge enabled and a completed run with an open pull request records awaiting_merge, pauses, and does not delegate the next spec', () => {
  const { root, specs } = setupProject({ autoMerge: true });
  try {
    const calls = [];
    const { result, output } = captureAll(() => queue.runBatch(specs, {
      root,
      noSync: true,
      autoMerge: true,
      _invoke: ({ runId, specPath }) => {
        calls.push({ runId, specPath });
        writeRunState(root, runId, {
          deliveryCommit: 'commit-1',
          pullRequest: openPr(122),
          merge: mergeRefused(),
          branchingSync: {
            status: 'skipped',
            reason: 'pull request not observed as MERGED',
            workBranch: 'develop',
            integrationBranch: 'develop'
          }
        });
        return 0;
      }
    }));

    assert.notEqual(result, 0, 'awaiting_merge must not report the batch as successfully completed');
    assert.equal(calls.length, 1, 'the next queued spec is not delegated while PR #122 is open');

    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.equal(manifest.status, 'paused', 'the batch manifest pauses on awaiting_merge');
    assert.equal(manifest.queue[0].status, 'awaiting_merge');
    assert.equal(manifest.queue[1].status, 'pending');
    assert.equal(itemPrNumber(manifest.queue[0]), '122', 'the awaiting item records the open pull request number');
    assert.ok(combinedText(output, manifest, manifest.queue[0]).includes('122'), 'the pause names PR #122');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC1: a pull request already observed MERGED at run completion does not pause the queue', () => {
  const { root, specs } = setupProject({ autoMerge: true });
  try {
    const calls = [];
    const { result } = captureAll(() => queue.runBatch(specs, {
      root,
      noSync: true,
      autoMerge: true,
      _invoke: ({ runId }) => {
        calls.push(runId);
        writeRunState(root, runId, {
          deliveryCommit: `commit-${calls.length}`,
          pullRequest: mergedPr(calls.length === 1 ? 122 : 123),
          merge: { requested: true, attempted: true, ok: true, reason: null },
          branchingSync: { status: 'synced', workBranch: 'develop', integrationBranch: 'develop' }
        });
        return 0;
      }
    }));

    assert.equal(result, 0);
    assert.equal(calls.length, 2, 'both specs are delegated when each pull request already landed');
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.deepEqual(manifest.queue.map(item => item.status), ['completed', 'completed']);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC2: resume reconciles an awaiting_merge item against the observed MERGED state and clears it without re-executing its run', () => {
  const { root, specs } = setupProject({ autoMerge: true });
  const runId = 'run-pr-122';
  const { config, manifest } = awaitingManifest(root, specs, runId);
  // Real ship-pr shape: the recorded pull request carries no state/merged,
  // so only the live stubbed `gh pr view` observation can clear the item.
  writeRunState(root, runId, {
    deliveryCommit: 'commit-1',
    pullRequest: { number: 122, url: 'https://example.invalid/pull/122', head: 'feature/00001-alpha', base: 'develop', reused: false, dryRun: false },
    merge: mergeRefused(),
    branchingSync: {
      status: 'skipped',
      reason: 'pull request not observed as MERGED',
      workBranch: 'develop',
      integrationBranch: 'develop'
    }
  });
  try {
    const calls = [];
    const { result } = withGhStub(root, { state: 'MERGED' }, () => captureAll(() => queue.resumeBatch(manifest.batchId, {
      root,
      noSync: true,
      autoMerge: true,
      _invoke: (args) => {
        calls.push(args);
        writeRunState(root, args.runId, {
          deliveryCommit: 'commit-2',
          pullRequest: mergedPr(123, { head: 'feature/00002-beta' })
        });
        return 0;
      }
    })));

    assert.equal(result, 0, 'the queue advances and completes after the merge is observed');
    assert.equal(calls.length, 1, 'only the next spec is delegated; the merged item is not re-executed');
    assert.notEqual(calls[0].runId, runId, 'the cleared item run is never delegated again');

    const after = queue.loadManifest(config, manifest.batchId);
    assert.equal(after.queue[0].status, 'completed', `the merged item is cleared, got status ${after.queue[0].status}`);
    assert.equal(itemPrState(after.queue[0]), 'MERGED', 'the live observed state is recorded on the item');
    assert.equal(after.queue[0].runId, runId);
    assert.equal(after.queue[0].deliveryCommit, 'commit-1');
    assert.ok(itemShowsMerged(after.queue[0]), 'the cleared item records the observed MERGED state');
    assert.equal(after.queue[1].status, 'completed');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC2: the single synchronous observePullRequest seam overrides the SCM query', () => {
  const { root, specs } = setupProject({ autoMerge: true });
  const runId = 'run-pr-122';
  const { config, manifest } = awaitingManifest(root, specs, runId);
  writeRunState(root, runId, {
    deliveryCommit: 'commit-1',
    pullRequest: openPr(122),
    merge: mergeRefused()
  });
  try {
    const calls = [];
    // The stubbed SCM CLI fails, so only the seam can clear the item.
    const { result } = withGhStub(root, { fail: true }, () => captureAll(() => queue.resumeBatch(manifest.batchId, {
      root,
      noSync: true,
      autoMerge: true,
      observePullRequest: () => ({ number: 122, state: 'MERGED', merged: true }),
      _invoke: (args) => {
        calls.push(args);
        writeRunState(root, args.runId, {
          deliveryCommit: 'commit-2',
          pullRequest: mergedPr(123, { head: 'feature/00002-beta' })
        });
        return 0;
      }
    })));
    assert.equal(result, 0);
    assert.equal(calls.length, 1, 'only the next spec is delegated');
    const after = queue.loadManifest(config, manifest.batchId);
    assert.equal(after.queue[0].status, 'completed');
    assert.equal(itemPrState(after.queue[0]), 'MERGED');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC2: async observer results and legacy observer aliases are ignored in favour of the SCM query', () => {
  const { root, specs } = setupProject({ autoMerge: true });
  const runId = 'run-pr-122';
  const { config, manifest } = awaitingManifest(root, specs, runId);
  writeRunState(root, runId, {
    deliveryCommit: 'commit-1',
    pullRequest: openPr(122),
    merge: mergeRefused()
  });
  try {
    const calls = [];
    const open = () => ({ number: 122, state: 'OPEN', merged: false });
    const { result } = withGhStub(root, { state: 'MERGED' }, () => captureAll(() => queue.resumeBatch(manifest.batchId, {
      root,
      noSync: true,
      autoMerge: true,
      observePullRequest: async () => open(),
      _observePullRequest: open,
      _isPullRequestMerged: () => false,
      _scmProvider: { isPullRequestMerged: async () => false },
      _invoke: (args) => {
        calls.push(args);
        writeRunState(root, args.runId, {
          deliveryCommit: 'commit-2',
          pullRequest: mergedPr(123, { head: 'feature/00002-beta' })
        });
        return 0;
      }
    })));
    assert.equal(result, 0, 'the live SCM observation (MERGED) wins over async/alias results');
    assert.equal(calls.length, 1, 'only the next spec is delegated');
    const after = queue.loadManifest(config, manifest.batchId);
    assert.equal(after.queue[0].status, 'completed');
    assert.equal(itemPrState(after.queue[0]), 'MERGED');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC2: readScmPullRequestState maps an Azure DevOps completed PR to MERGED', () => {
  const { root } = setupProject({ autoMerge: true });
  try {
    const config = { ...queue.loadConfig(root), scmProvider: 'ado' };
    const observed = withStubBin(root, { az: AZ_STUB }, { SDW_STUB_AZ_STATUS: 'completed' },
      () => queue.readScmPullRequestState(config, 122));
    assert.equal(observed.state, 'MERGED');
    assert.equal(observed.merged, true);
    assert.equal(observed.number, 122);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC3: after a merge the next spec is delegated from the synchronized work-branch tip containing the merged queue item', () => {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-ac3-'));
  const root = path.join(parent, 'repo');
  const origin = path.join(parent, 'origin.git');
  fs.mkdirSync(root, { recursive: true });
  const git = (...args) => {
    const run = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
    if (run.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${run.stderr}`);
    return String(run.stdout || '').trim();
  };
  try {
    git('init', '-q');
    git('config', 'user.email', 'batch-test@example.invalid');
    git('config', 'user.name', 'Batch Test');
    git('config', 'commit.gpgsign', 'false');
    // Test artifacts under the repo root are not a dirty tree for the sync.
    fs.writeFileSync(path.join(root, '.gitignore'), '.stub-bin/\n.sdw/state/\n', 'utf8');
    fs.writeFileSync(path.join(root, 'base.txt'), 'base\n', 'utf8');
    git('add', '-A');
    git('commit', '-q', '-m', 'base');
    git('branch', '-M', 'main');

    writeSpec(root, '00001-alpha.md', '00001-alpha');
    writeSpec(root, '00002-beta.md', '00002-beta');
    writeConfig(root, {
      autoMerge: true,
      branching: {
        workBranch: 'develop',
        integrationBranch: 'main',
        syncWorkBranchAfterMerge: true,
        featurePrefix: 'feature/'
      }
    });
    git('add', '-A');
    git('commit', '-q', '-m', 'fixture specs');
    git('branch', 'develop');
    git('init', '-q', '--bare', origin);
    git('remote', 'add', 'origin', origin);
    git('push', '-q', 'origin', 'main', 'develop');

    fs.writeFileSync(path.join(root, 'merged.txt'), 'merged queue item\n', 'utf8');
    git('add', '-A');
    git('commit', '-q', '-m', 'merged queue item');
    git('push', '-q', 'origin', 'main');
    const mergedSha = git('rev-parse', 'main');
    // Local develop stays at the fixture commit: it does not yet contain
    // the merged queue item until the batch syncs it before delegating.

    const specs = [
      path.join(root, '.sdw', 'specs', '00001-alpha.md'),
      path.join(root, '.sdw', 'specs', '00002-beta.md')
    ];
    const runId = 'run-pr-122';
    const { config, manifest } = awaitingManifest(root, specs, runId);
    writeRunState(root, runId, {
      deliveryCommit: 'commit-1',
      pullRequest: mergedPr(122, { base: 'main' }),
      merge: { requested: true, attempted: true, ok: true, reason: null },
      branchingSync: {
        status: 'skipped',
        reason: 'pull request not observed as MERGED',
        workBranch: 'develop',
        integrationBranch: 'main'
      }
    });

    const calls = [];
    let captured = null;
    const { result } = withGhStub(root, { state: 'MERGED' }, () => captureAll(() => queue.resumeBatch(manifest.batchId, {
      root,
      noSync: true,
      autoMerge: true,
      _invoke: (args) => {
        calls.push(args);
        const ancestor = spawnSync('git', ['merge-base', '--is-ancestor', mergedSha, 'develop'], { cwd: root, encoding: 'utf8' });
        captured = {
          specPath: args.specPath,
          developTip: git('rev-parse', 'develop'),
          developContainsMerged: ancestor.status === 0
        };
        writeRunState(root, args.runId, {
          deliveryCommit: 'commit-2',
          pullRequest: mergedPr(123, { head: 'feature/00002-beta', base: 'main' })
        });
        return 0;
      }
    })));

    assert.equal(result, 0);
    assert.equal(calls.length, 1, 'the merged item is cleared without re-execution and only the next spec runs');
    assert.ok(captured, 'the next spec was delegated');
    assert.ok(captured.specPath.includes('00002-beta'), 'the delegated spec is the next queued item');

    const after = queue.loadManifest(config, manifest.batchId);
    assert.equal(after.queue[0].status, 'completed');
    assert.equal(after.queue[1].status, 'completed');
    assert.ok(
      captured.developContainsMerged && captured.developTip === mergedSha,
      `next feature branch must start from the synchronized develop tip ${mergedSha} containing the merged item; `
      + `develop at delegation was ${captured.developTip}, containsMerged=${captured.developContainsMerged}`
    );
  } finally {
    fs.rmSync(parent, { recursive: true, force: true });
  }
});

test('AC3: syncWorkBranchAfterMerge refuses a dirty tree without switching branches or moving the work branch', () => {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-ac3-dirty-'));
  const root = path.join(parent, 'repo');
  fs.mkdirSync(root, { recursive: true });
  const git = (...args) => {
    const run = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
    if (run.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${run.stderr}`);
    return String(run.stdout || '').trim();
  };
  try {
    git('init', '-q');
    git('config', 'user.email', 'batch-test@example.invalid');
    git('config', 'user.name', 'Batch Test');
    git('config', 'commit.gpgsign', 'false');
    fs.writeFileSync(path.join(root, 'base.txt'), 'base\n', 'utf8');
    git('add', '-A');
    git('commit', '-q', '-m', 'base');
    git('branch', '-M', 'main');
    git('branch', 'develop');
    git('checkout', '-q', '-b', 'feature/x');
    // Advance main so develop could fast-forward to it.
    git('checkout', '-q', 'main');
    fs.writeFileSync(path.join(root, 'merged.txt'), 'merged queue item\n', 'utf8');
    git('add', '-A');
    git('commit', '-q', '-m', 'merged queue item');
    const mainSha = git('rev-parse', 'main');
    const developBefore = git('rev-parse', 'develop');
    git('checkout', '-q', 'feature/x');
    // Unowned unstaged edit to a file identical on both lanes: switching
    // to develop would carry it onto the work branch.
    fs.writeFileSync(path.join(root, 'base.txt'), 'dirty edit\n', 'utf8');

    const config = {
      root,
      branching: { workBranch: 'develop', integrationBranch: 'main', syncWorkBranchAfterMerge: true }
    };
    const sync = queue.syncWorkBranchAfterMerge(config, {
      item: { pullRequest: { number: 122, base: 'main' } },
      state: { pullRequest: { number: 122, base: 'main' } },
      options: {}
    });

    assert.equal(sync.status, 'failed', 'a dirty tree blocks the sync');
    assert.match(sync.reason, /dirty/, 'the refusal names the dirty tree');
    assert.equal(git('branch', '--show-current'), 'feature/x', 'the checked-out branch is unchanged');
    assert.equal(git('rev-parse', 'develop'), developBefore, 'the work branch did not move');
    assert.notEqual(git('rev-parse', 'develop'), mainSha);
    assert.equal(fs.readFileSync(path.join(root, 'base.txt'), 'utf8'), 'dirty edit\n', 'the unowned edit stays put');
  } finally {
    fs.rmSync(parent, { recursive: true, force: true });
  }
});

test('AC3: syncWorkBranchAfterMerge refreshes origin/<integration> instead of trusting a stale remote-tracking ref', () => {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-ac3-stale-'));
  const root = path.join(parent, 'repo');
  const bare = path.join(parent, 'origin.git');
  fs.mkdirSync(root, { recursive: true });
  const git = (cwd, ...args) => {
    const run = spawnSync('git', args, { cwd, encoding: 'utf8' });
    if (run.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${run.stderr}`);
    return String(run.stdout || '').trim();
  };
  try {
    git(root, 'init', '-q');
    git(root, 'config', 'user.email', 'batch-test@example.invalid');
    git(root, 'config', 'user.name', 'Batch Test');
    git(root, 'config', 'commit.gpgsign', 'false');
    fs.writeFileSync(path.join(root, 'base.txt'), 'base\n', 'utf8');
    git(root, 'add', '-A');
    git(root, 'commit', '-q', '-m', 'base');
    const baseSha = git(root, 'rev-parse', 'HEAD');
    git(root, 'branch', '-M', 'develop');
    git(root, 'clone', '-q', '--bare', root, bare);
    git(root, 'remote', 'add', 'origin', bare);
    git(root, 'fetch', '-q', 'origin', '+refs/heads/develop:refs/remotes/origin/develop');
    // Advance origin/develop past the local work branch, then rewind the
    // remote-tracking ref to the stale base sha.
    fs.writeFileSync(path.join(root, 'merged.txt'), 'merged queue item\n', 'utf8');
    git(root, 'add', '-A');
    git(root, 'commit', '-q', '-m', 'merged queue item');
    const mergedSha = git(root, 'rev-parse', 'HEAD');
    git(root, 'push', '-q', 'origin', 'develop');
    git(root, 'update-ref', 'refs/remotes/origin/develop', baseSha);
    git(root, 'update-ref', 'refs/heads/develop', baseSha);
    git(root, 'reset', '--hard', '-q', baseSha);
    git(root, 'checkout', '-q', '-b', 'feature/x', baseSha);

    const config = {
      root,
      branching: { workBranch: 'develop', integrationBranch: 'develop', syncWorkBranchAfterMerge: true }
    };
    const sync = queue.syncWorkBranchAfterMerge(config, {
      item: { pullRequest: { number: 125, base: 'develop' } },
      state: { pullRequest: { number: 125, base: 'develop' } },
      options: {}
    });

    assert.equal(sync.status, 'synced', `sync must fast-forward past the stale ref: ${JSON.stringify(sync)}`);
    assert.equal(sync.sha, mergedSha, 'synced sha is the freshly fetched integration tip');
    assert.equal(git(root, 'rev-parse', 'develop'), mergedSha, 'work branch moved to the fetched tip');
    assert.equal(git(root, 'rev-parse', 'origin/develop'), mergedSha, 'remote-tracking ref was refreshed by the fetch');
  } finally {
    fs.rmSync(parent, { recursive: true, force: true });
  }
});

test('AC4: failing required checks keep the item awaiting_merge naming the pull request and the blocking reason', () => {
  const reason = 'failing required checks: test';
  const { root, after, calls, result, output, item } = resumeAwaiting({
    observed: {
      number: 122, state: 'OPEN', merged: false,
      failingChecks: ['test'], activeThreads: 0,
      blockingReason: reason, reason
    },
    stateExtra: {
      reviewConvergence: { converged: false, failingChecks: ['test'], activeThreads: 0 },
      merge: mergeRefused({ reason, error: 'merge refused: required checks failing' })
    }
  });
  try {
    assert.notEqual(result, 0, 'the batch must not report success while checks fail');
    assert.equal(calls.length, 0, 'no spec is delegated while PR #122 has failing checks');
    assert.equal(item.status, 'awaiting_merge');
    assert.equal(after.queue[1].status, 'pending', 'the queue does not advance silently');
    assert.ok(['paused', 'halted'].includes(after.status), `manifest pauses or halts, got ${after.status}`);
    const text = combinedText(output, after, item);
    assert.ok(text.includes('122'), 'the blocking report names PR #122');
    assert.match(text, /check/i, 'the blocking report names the failing checks');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC4: unresolved blocking review threads keep the item awaiting_merge naming the pull request and the blocking reason', () => {
  const reason = 'unresolved blocking review threads: 3';
  const { root, after, calls, result, output, item } = resumeAwaiting({
    observed: {
      number: 122, state: 'OPEN', merged: false,
      failingChecks: [], activeThreads: 3, unresolvedThreads: 3,
      blockingReason: reason, reason
    },
    stateExtra: {
      reviewConvergence: { converged: false, failingChecks: [], activeThreads: 3 },
      merge: mergeRefused({ reason, error: 'merge refused: unresolved review threads' })
    }
  });
  try {
    assert.notEqual(result, 0);
    assert.equal(calls.length, 0, 'no spec is delegated while blocking threads remain');
    assert.equal(item.status, 'awaiting_merge');
    assert.equal(after.queue[1].status, 'pending');
    assert.ok(['paused', 'halted'].includes(after.status), `manifest pauses or halts, got ${after.status}`);
    const text = combinedText(output, after, item);
    assert.ok(text.includes('122'), 'the blocking report names PR #122');
    assert.match(text, /thread|review/i, 'the blocking report names the unresolved review threads');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC4: a refused merge keeps the item awaiting_merge naming the pull request and the blocking reason', () => {
  const reason = 'merge refused by branch protection: required approval missing';
  const { root, after, calls, result, output, item } = resumeAwaiting({
    observed: {
      number: 122, state: 'OPEN', merged: false,
      blockingReason: reason, reason,
      merge: { requested: true, attempted: true, ok: false, error: reason }
    },
    stateExtra: {
      merge: mergeRefused({ reason, error: reason }),
      reviewConvergence: { converged: true, failingChecks: [], activeThreads: 0 }
    }
  });
  try {
    assert.notEqual(result, 0);
    assert.equal(calls.length, 0, 'no spec is delegated after a refused merge');
    assert.equal(item.status, 'awaiting_merge');
    assert.equal(after.queue[1].status, 'pending');
    assert.ok(['paused', 'halted'].includes(after.status), `manifest pauses or halts, got ${after.status}`);
    const text = combinedText(output, after, item);
    assert.ok(text.includes('122'), 'the blocking report names PR #122');
    assert.match(text, /refused|branch protection|approval/i, 'the blocking report names the refused merge');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC4/AC2: an unrecognized observed pull-request state is rejected descriptively and never treated as merged', () => {
  const { root, after, calls, result, output, item } = resumeAwaiting({
    observed: { number: 122, state: 'SOME_FUTURE_STATE', merged: false },
    stateExtra: {
      pullRequest: openPr(122, { state: 'SOME_FUTURE_STATE' }),
      reviewConvergence: { converged: false, failingChecks: [], activeThreads: 0 }
    }
  });
  try {
    assert.notEqual(result, 0);
    assert.equal(calls.length, 0, 'an unrecognized state must not delegate the next spec');
    assert.equal(item.status, 'awaiting_merge');
    assert.equal(after.queue[1].status, 'pending');
    const text = combinedText(output, after, item);
    assert.ok(text.includes('122'), 'the rejection names PR #122');
    assert.ok(
      text.includes('SOME_FUTURE_STATE') || /unknown|unrecognized|unexpected|unrecognised/i.test(text),
      'the rejection describes the unrecognized observed state'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// AC5: with automation.autoMerge disabled the batch advances on run
// completion as today, recording the open pull request number and state.
// ---------------------------------------------------------------------------

test('AC5: autoMerge disabled in config advances on run completion with an open pull request, recording its number and state', () => {
  const { root, specs } = setupProject({ autoMerge: false });
  try {
    const calls = [];
    const { result } = captureAll(() => queue.runBatch(specs, {
      root,
      noSync: true,
      // Deliberately no options.autoMerge: the disabled config decides.
      _invoke: ({ runId }) => {
        calls.push(runId);
        writeRunState(root, runId, {
          deliveryCommit: `commit-${calls.length}`,
          pullRequest: openPr(calls.length === 1 ? 122 : 123, calls.length === 1 ? {} : { head: 'feature/00002-beta' })
        });
        return 0;
      }
    }));

    assert.equal(result, 0, 'with autoMerge disabled the queue completes on run completion');
    assert.equal(calls.length, 2, 'the next spec is delegated without waiting for the open pull request');
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.equal(manifest.status, 'completed');
    assert.deepEqual(manifest.queue.map(item => item.status), ['completed', 'completed']);
    assert.equal(itemPrNumber(manifest.queue[0]), '122', 'the advanced item records the open pull request number');
    assert.equal(itemPrState(manifest.queue[0]), 'OPEN', 'the advanced item records the open pull request state');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC5: autoMerge disabled by option (--no-auto-merge) overrides an enabled config and advances, recording the open pull request', () => {
  const { root, specs } = setupProject({ autoMerge: true });
  try {
    const calls = [];
    const { result } = captureAll(() => queue.runBatch(specs, {
      root,
      noSync: true,
      autoMerge: false,
      _invoke: ({ runId }) => {
        calls.push(runId);
        writeRunState(root, runId, {
          deliveryCommit: `commit-${calls.length}`,
          pullRequest: openPr(calls.length === 1 ? 122 : 123, calls.length === 1 ? {} : { head: 'feature/00002-beta' })
        });
        return 0;
      }
    }));

    assert.equal(result, 0);
    assert.equal(calls.length, 2, 'no awaiting_merge pause when auto-merge is disabled by option');
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.equal(manifest.queue[0].status, 'completed');
    assert.equal(itemPrNumber(manifest.queue[0]), '122');
    assert.equal(itemPrState(manifest.queue[0]), 'OPEN');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC5: resume with autoMerge disabled clears an awaiting_merge item on its recorded open pull request and advances', () => {
  const { root, specs } = setupProject({ autoMerge: false });
  const runId = 'run-pr-122';
  const { config, manifest } = awaitingManifest(root, specs, runId);
  writeRunState(root, runId, {
    deliveryCommit: 'commit-1',
    pullRequest: openPr(122),
    merge: mergeRefused()
  });
  try {
    const calls = [];
    const { result } = withGhStub(root, { fail: true }, () => captureAll(() => queue.resumeBatch(manifest.batchId, {
      root,
      noSync: true,
      autoMerge: false,
      _invoke: (args) => {
        calls.push(args);
        writeRunState(root, args.runId, {
          deliveryCommit: 'commit-2',
          pullRequest: openPr(123, { head: 'feature/00002-beta' })
        });
        return 0;
      }
    })));

    assert.equal(result, 0, 'a disabled autoMerge resume advances instead of waiting for the merge');
    assert.equal(calls.length, 1, 'only the next spec is delegated; the delivered item is not re-executed');
    assert.notEqual(calls[0].runId, runId);
    const after = queue.loadManifest(config, manifest.batchId);
    assert.equal(after.queue[0].status, 'completed');
    assert.equal(itemPrNumber(after.queue[0]), '122', 'the open pull request number stays recorded');
    assert.equal(itemPrState(after.queue[0]), 'OPEN', 'the open pull request state stays recorded');
    assert.equal(after.queue[1].status, 'completed');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC5: autoMerge disabled with the real sdw-ship-pr pull request shape observes and records the live pull request state', () => {
  const { root, specs } = setupProject({ autoMerge: false });
  try {
    const calls = [];
    // sdw-ship-pr records {number,url,head,base,reused,dryRun} with no
    // state/merged, so only the live stubbed `gh pr view` observation
    // (MERGED here, while the recorded merge outcome is absent and the
    // OPEN fallback would otherwise apply) can record the state.
    const { result } = withGhStub(root, { state: 'MERGED' }, () => captureAll(() => queue.runBatch(specs, {
      root,
      noSync: true,
      autoMerge: false,
      _invoke: ({ runId }) => {
        calls.push(runId);
        const number = calls.length === 1 ? 122 : 123;
        writeRunState(root, runId, {
          deliveryCommit: `commit-${calls.length}`,
          pullRequest: {
            number,
            url: `https://example.invalid/pull/${number}`,
            head: calls.length === 1 ? 'feature/00001-alpha' : 'feature/00002-beta',
            base: 'develop',
            reused: false,
            dryRun: false
          }
        });
        return 0;
      }
    })));

    assert.equal(result, 0, 'with autoMerge disabled the queue completes on run completion');
    assert.equal(calls.length, 2, 'the next spec is delegated without waiting for the pull request');
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.deepEqual(manifest.queue.map(item => item.status), ['completed', 'completed']);
    assert.equal(itemPrNumber(manifest.queue[0]), '122', 'the advanced item records the pull request number');
    assert.equal(itemPrState(manifest.queue[0]), 'MERGED', 'the advanced item records the live observed pull request state');
    assert.equal(manifest.queue[0].prMerged, true, 'the advanced item records the merged flag');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// AC6: Step 8 records the merge attempt outcome (requested, attempted,
// ok, reason) and the observed merged state in run state, and batch
// reconciliation reads those recorded facts.
// ---------------------------------------------------------------------------

test('AC6: sdw-run Step 8 records the ship-pr merge outcome and convergence facts in run state', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-ac6-'));
  const priorArgvFile = process.env.SDW_FAKE_SHIP_ARGV;
  try {
    const specDir = path.join(root, '.sdw', 'specs');
    const stateDir = path.join(root, '.sdw', 'state');
    fs.mkdirSync(specDir, { recursive: true });
    fs.mkdirSync(stateDir, { recursive: true });
    const slug = 'merge-recording';
    fs.writeFileSync(path.join(specDir, `${slug}.md`), [
      '---',
      `slug: ${slug}`,
      `title: ${slug}`,
      '---',
      `# ${slug}`,
      '',
      'Fixture specification.',
      '',
      '## Implementation Plan',
      '',
      '## Acceptance Criteria',
      '',
      '- AC1: The system shall record the merge outcome.',
      ''
    ].join('\n'), 'utf8');
    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
      automation: { autoShip: true, autoMerge: true },
      scmProvider: 'none'
    }, null, 2), 'utf8');

    // Fake skills root: every real skill is linked through, except
    // sdw-ship-pr, which is replaced by a stub reporting a refused merge
    // for open PR #122 (the real ship-pr report shape: no PR state field).
    const realSkillsRoot = path.join(__dirname, '..', 'skills');
    const fakeRoot = path.join(root, 'fake-skills');
    fs.mkdirSync(fakeRoot, { recursive: true });
    for (const entry of fs.readdirSync(realSkillsRoot)) {
      if (!entry.startsWith('sdw-')) continue;
      const realEntry = path.join(realSkillsRoot, entry);
      if (!fs.statSync(realEntry).isDirectory()) continue;
      if (entry === 'sdw-ship-pr') continue;
      fs.symlinkSync(realEntry, path.join(fakeRoot, entry), 'dir');
    }
    const fakeShipDir = path.join(fakeRoot, 'sdw-ship-pr', 'scripts');
    fs.mkdirSync(fakeShipDir, { recursive: true });
    fs.writeFileSync(path.join(fakeRoot, 'sdw-ship-pr', 'SKILL.md'), '# sdw-ship-pr (fake)\n', 'utf8');
    const argvFile = path.join(root, 'ship-argv.json');
    process.env.SDW_FAKE_SHIP_ARGV = argvFile;
    fs.writeFileSync(path.join(fakeShipDir, 'sdw_ship_pr.cjs'), [
      "'use strict';",
      "const fs = require('fs');",
      "if (process.env.SDW_FAKE_SHIP_ARGV) { try { fs.writeFileSync(process.env.SDW_FAKE_SHIP_ARGV, JSON.stringify(process.argv)); } catch (e) {} }",
      'const report = {',
      '  success: true,',
      "  shipStatus: 'delivered',",
      '  blocking: false,',
      '  pushed: false,',
      "  pullRequest: { number: 122, url: 'https://example.invalid/pull/122', head: 'feature/merge-recording', base: 'develop', reused: false, dryRun: false },",
      "  merge: { requested: true, attempted: true, ok: false, reason: 'merge refused: checks pending', error: 'merge refused: checks pending' },",
      "  branchingSync: { status: 'skipped', reason: 'pull request not observed as MERGED', workBranch: 'develop', integrationBranch: 'develop' },",
      "  reviewConvergence: { enabled: true, converged: false, rounds: 1, resolvedThreads: 0, activeThreads: 0, pendingThreads: [], failingChecks: ['test'], issuesFixed: [] }",
      '};',
      'console.log(JSON.stringify(report));',
      ''
    ].join('\n'), 'utf8');

    const runId = `run-${Date.now()}-${slug}`;
    const { result: exitCode } = captureAll(() => sdwRun.cmdRun({
      root,
      specPath: `.sdw/specs/${slug}.md`,
      runId,
      skillsRoot: fakeRoot,
      minScore: 0,
      skipReview: true,
      skipPr: false,
      implementation: {
        mode: 'command',
        segregateTests: false,
        command: `node -e "const fs = require('fs'); fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({ taskId: process.env.SDW_TASK_ID, acIds: ['AC1'], filesChanged: ['.sdw/specs/${slug}.md'], summary: 'merge recording done' }));"`
      },
      scoring: judgeScoring()
    }));

    assert.equal(exitCode, 0, 'a single run still reports delivered when its merge attempt was refused (fire-and-forget unchanged)');
    assert.ok(fs.existsSync(argvFile), 'the fake sdw-ship-pr was invoked through the skills root');
    const shipArgv = JSON.parse(fs.readFileSync(argvFile, 'utf8'));
    assert.ok(shipArgv.includes('--merge'), 'autonomous delivery requests the merge from sdw-ship-pr');

    const state = stateManager.loadRunState(root, runId);
    assert.equal(state.status, 'completed');
    const recordedMerge = state.merge;
    assert.ok(recordedMerge && typeof recordedMerge === 'object', 'run state top level records the Step 8 merge outcome (state.merge)');
    assert.equal(recordedMerge.requested, true, 'the merge outcome records requested');
    assert.equal(recordedMerge.attempted, true, 'the merge outcome records attempted');
    assert.equal(recordedMerge.ok, false, 'the merge outcome records ok=false for a refused merge');
    assert.match(String(recordedMerge.reason || recordedMerge.error || ''), /merge refused/i, 'the merge outcome records the refusal reason');
    assert.ok(state.pullRequest, 'run state records the pull request');
    assert.equal(state.pullRequest.number, 122);
    const step8Merge = state.steps && state.steps[8] && state.steps[8].output && state.steps[8].output.merge;
    assert.ok(step8Merge && typeof step8Merge === 'object', 'steps[8] output records the merge outcome');
    assert.equal(step8Merge.ok, false);
    assert.equal(step8Merge.requested, true);
    assert.equal(step8Merge.attempted, true);
    assert.deepEqual(
      state.reviewConvergence && state.reviewConvergence.failingChecks,
      ['test'],
      'run state top level records the convergence facts batch reconciliation reads'
    );
    const observedNotMerged = (state.branchingSync && state.branchingSync.status === 'skipped')
      || (state.steps[8].output.branchingSync && state.steps[8].output.branchingSync.status === 'skipped')
      || recordedMerge.ok === false;
    assert.ok(observedNotMerged, 'run state records that the pull request was not observed as MERGED');
  } finally {
    if (priorArgvFile === undefined) delete process.env.SDW_FAKE_SHIP_ARGV;
    else process.env.SDW_FAKE_SHIP_ARGV = priorArgvFile;
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC6: batch reconciliation reads recorded facts when the SCM CLI is unavailable: a recorded refused merge keeps awaiting_merge and names the reason', () => {
  const { root, specs } = setupProject({ autoMerge: true });
  const runId = 'run-pr-122';
  const { config, manifest } = awaitingManifest(root, specs, runId);
  writeRunState(root, runId, {
    deliveryCommit: 'commit-1',
    pullRequest: openPr(122),
    merge: mergeRefused({ reason: 'merge refused: checks pending' }),
    reviewConvergence: { converged: false, failingChecks: ['test'], activeThreads: 2 },
    branchingSync: {
      status: 'skipped',
      reason: 'pull request not observed as MERGED',
      workBranch: 'develop',
      integrationBranch: 'develop'
    }
  });
  try {
    const calls = [];
    // No observer seam and the SCM CLI fails: only the recorded run state
    // can name the block (the offline fallback path).
    const { result, output } = withGhStub(root, { fail: true }, () => captureAll(() => queue.resumeBatch(manifest.batchId, {
      root,
      noSync: true,
      autoMerge: true,
      _invoke: (args) => { calls.push(args); return 0; }
    })));

    assert.notEqual(result, 0);
    assert.equal(calls.length, 0, 'no spec is delegated on recorded refused facts alone');
    const after = queue.loadManifest(config, manifest.batchId);
    const item = after.queue[0];
    assert.equal(item.status, 'awaiting_merge');
    assert.equal(after.queue[1].status, 'pending');
    assert.equal(after.status, 'paused');
    assert.equal(itemPrNumber(item), '122');
    const text = combinedText(output, after, item);
    assert.ok(text.includes('122'), 'the recorded-fact pause names PR #122');
    assert.match(text, /merge refused/i, 'the pause names the recorded merge refusal');
    assert.match(text, /test/, 'the pause names the recorded failing check');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC6: batch reconciliation reads recorded facts when the SCM CLI is unavailable: a recorded MERGED state clears the item without re-execution', () => {
  const { root, specs } = setupProject({ autoMerge: true });
  const runId = 'run-pr-122';
  const { config, manifest } = awaitingManifest(root, specs, runId);
  writeRunState(root, runId, {
    deliveryCommit: 'commit-1',
    pullRequest: mergedPr(122),
    merge: { requested: true, attempted: true, ok: true, reason: null },
    branchingSync: { status: 'synced', workBranch: 'develop', integrationBranch: 'develop' }
  });
  try {
    const calls = [];
    const { result } = withGhStub(root, { fail: true }, () => captureAll(() => queue.resumeBatch(manifest.batchId, {
      root,
      noSync: true,
      autoMerge: true,
      _invoke: (args) => {
        calls.push(args);
        writeRunState(root, args.runId, {
          deliveryCommit: 'commit-2',
          pullRequest: mergedPr(123, { head: 'feature/00002-beta' })
        });
        return 0;
      }
    })));

    assert.equal(result, 0, 'the recorded MERGED fact clears the item and completes the queue');
    assert.equal(calls.length, 1, 'only the next spec is delegated');
    assert.notEqual(calls[0].runId, runId, 'the cleared item is never re-executed');
    const after = queue.loadManifest(config, manifest.batchId);
    assert.equal(after.queue[0].status, 'completed');
    assert.ok(itemShowsMerged(after.queue[0]), 'the cleared item records the observed MERGED state');
    assert.equal(itemPrNumber(after.queue[0]), '122');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// AC7: the batch summary and `sdw-batch status` show awaiting_merge items
// with their pull request number and observed state.
// ---------------------------------------------------------------------------

function pausedAwaitingProject() {
  const { root, specs } = setupProject({ autoMerge: true });
  const { result, output } = captureAll(() => queue.runBatch(specs, {
    root,
    noSync: true,
    autoMerge: true,
    _invoke: ({ runId }) => {
      writeRunState(root, runId, {
        deliveryCommit: 'commit-1',
        pullRequest: openPr(122),
        merge: mergeRefused(),
        branchingSync: {
          status: 'skipped',
          reason: 'pull request not observed as MERGED',
          workBranch: 'develop',
          integrationBranch: 'develop'
        }
      });
      return 0;
    }
  }));
  assert.notEqual(result, 0, 'fixture: the batch pauses awaiting_merge');
  const manifest = queue.loadManifest(queue.loadConfig(root));
  assert.equal(manifest.queue[0].status, 'awaiting_merge', 'fixture: item 1 is awaiting_merge');
  return { root, manifest, output };
}

test('AC7: the batch summary shows the awaiting_merge item with its pull request number and observed state', () => {
  const { root, manifest, output } = pausedAwaitingProject();
  try {
    assert.match(output, /#\s*\|\s*Spec\s*\|\s*Status/, 'the pause prints the unified closing table');
    const line = output.split('\n').find(l => l.includes('awaiting_merge') && l.includes('00001-alpha'));
    assert.ok(line, 'the summary has a row for the awaiting_merge item');
    assert.ok(line.includes('122'), `the summary row names PR #122 (row: ${line})`);
    assert.ok(line.includes('OPEN'), `the summary row shows the observed state OPEN (row: ${line})`);
    assert.equal(itemPrNumber(manifest.queue[0]), '122');
    assert.equal(itemPrState(manifest.queue[0]), 'OPEN');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC7: sdw-batch status shows the awaiting_merge item with its pull request number and observed state', () => {
  const { root, manifest } = pausedAwaitingProject();
  try {
    const run = spawnSync(process.execPath, [CLI, 'status', manifest.batchId, '--root', root], {
      cwd: root,
      encoding: 'utf8'
    });
    assert.equal(run.status, 0, `sdw-batch status exits 0 (stderr: ${run.stderr})`);
    const line = String(run.stdout || '').split('\n').find(l => l.includes('awaiting_merge'));
    assert.ok(line, `status output has a line for the awaiting_merge item (stdout: ${run.stdout})`);
    assert.ok(line.includes('122'), `the status line names PR #122 (line: ${line})`);
    assert.ok(line.includes('OPEN'), `the status line shows the observed state OPEN (line: ${line})`);
    assert.match(String(run.stdout), new RegExp(manifest.batchId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), 'status names the batch');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
}

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_batch_harness_reload.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// Spec 00113 (issue 153), AC1-AC5: sdw-batch records a harness digest per
// delegation, detects harness-surface changes between a completed item and
// the next delegation, prints a reload notice, and records `harnessReload`
// on the next manifest item, its delegation handoff, its run state, and its
// Step 2 artifact. The batch and orchestrator protocols must state the
// host reload obligation in host-driven mode. An unchanged harness surface
// emits no notice and no `harnessReload` record field (AC4), and a
// harness-changing fake item followed by normal items fires exactly once
// (AC5).
//
// Red-phase contract for the implementation task: tests assert the public
// behavior only (manifest fields, notice line, delegation seam, sdw-run
// state/artifact, protocol text), never internal helper names.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const queue = require('../skills/sdw-batch/scripts/batch_queue.cjs');
const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');

// Deterministic judge stub so the cmdRun case passes Step 5 unattended.
require('./fixtures/judge_env.cjs').installJudgeEnv();

const HARNESS_FILE = 'skills/example/harness.cjs';
const NON_HARNESS_FILE = 'src/feature.txt';

function git(root, args) {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, `git ${args.join(' ')} failed: ${result.stderr}`);
  return String(result.stdout || '').trim();
}

function writeSpec(root, name, slug) {
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const file = path.join(specsDir, name);
  fs.writeFileSync(file, `---\nslug: ${slug}\ntitle: "${slug}"\n---\n# ${slug}\n\nFixture specification.\n\n## Implementation Plan\n\n## Acceptance Criteria\n\n- AC1: The system shall exist.\n`, 'utf8');
  return file;
}

function writeState(root, runId, status, extra = {}) {
  const stateDir = path.join(root, '.sdw', 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  fs.writeFileSync(path.join(stateDir, `${runId}.state.json`), JSON.stringify({
    runId,
    status,
    specSlug: extra.specSlug || 'fixture',
    deliveryCommit: extra.deliveryCommit || null,
    branch: extra.branch || 'develop'
  }, null, 2), 'utf8');
}

function mutateAndCommit(root, relPath, content, message) {
  const abs = path.join(root, relPath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf8');
  git(root, ['add', '--', relPath]);
  git(root, ['commit', '-q', '-m', message]);
  return git(root, ['rev-parse', 'HEAD']);
}

function commitFiles(root, files, message) {
  for (const [relPath, content] of Object.entries(files)) {
    const abs = path.join(root, relPath);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content, 'utf8');
    git(root, ['add', '--', relPath]);
  }
  git(root, ['commit', '-q', '-m', message]);
  return git(root, ['rev-parse', 'HEAD']);
}

// A git workspace whose harness surface (skills/, AGENTS.md) and one
// non-harness file (src/) are committed at HEAD0, with three queued specs.
function setupGitRepo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-harness-'));
  git(root, ['init', '-q']);
  git(root, ['config', 'user.name', 'SDW Tester']);
  git(root, ['config', 'user.email', 'tester@example.com']);
  git(root, ['config', 'commit.gpgsign', 'false']);
  const alpha = writeSpec(root, '00001-alpha.md', '00001-alpha');
  const beta = writeSpec(root, '00002-beta.md', '00002-beta');
  const gamma = writeSpec(root, '00003-gamma.md', '00003-gamma');
  commitFiles(root, {
    [HARNESS_FILE]: "'use strict';\nmodule.exports = { version: 1 };\n",
    'AGENTS.md': '# Fixture instructions v1\n',
    [NON_HARNESS_FILE]: 'feature v1\n'
  }, 'initial fixture commit');
  const head0 = git(root, ['rev-parse', 'HEAD']);
  return { root, specs: [alpha, beta, gamma], head0 };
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

function readManifest(root) {
  return queue.loadManifest(queue.loadConfig(root));
}

function harnessNotices(logs) {
  return logs.filter(line => line.includes('Harness changed'));
}

function cleanup(root) {
  fs.rmSync(root, { recursive: true, force: true });
}

test('00113 AC1: a harness digest is recorded in the manifest per delegation and changes with the harness surface', () => {
  const { root, specs } = setupGitRepo();
  try {
    const digestAtDelegation = {};
    const { result } = captureLogs(() => queue.runBatch(specs.slice(0, 2), {
      root,
      noSync: true,
      _invoke: ({ runId, specPath }) => {
        // The digest must already be in the saved manifest when the
        // delegation happens, not only reconstructed after completion.
        const item = readManifest(root).queue[specPath.includes('alpha') ? 0 : 1];
        digestAtDelegation[item.slug] = item.harnessDigest;
        if (specPath.includes('alpha')) {
          commitFiles(root, {
            [HARNESS_FILE]: "'use strict';\nmodule.exports = { version: 2 };\n",
            [NON_HARNESS_FILE]: 'feature v2\n'
          }, 'alpha changes the harness');
        }
        writeState(root, runId, 'completed', { deliveryCommit: `commit-${specPath.includes('alpha') ? 1 : 2}` });
        return 0;
      }
    }));
    assert.equal(result, 0);

    for (const slug of ['00001-alpha', '00002-beta']) {
      assert.equal(typeof digestAtDelegation[slug], 'string', `${slug} records a harness digest at delegation time`);
      assert.match(digestAtDelegation[slug], /^[0-9a-f]{7,64}$/, `${slug} digest is a hex digest`);
    }
    assert.notEqual(
      digestAtDelegation['00002-beta'],
      digestAtDelegation['00001-alpha'],
      'the digest changes after the harness surface changed'
    );

    const manifest = readManifest(root);
    assert.equal(manifest.queue[0].harnessDigest, digestAtDelegation['00001-alpha'], 'the alpha digest persists unchanged after its delegation');
    assert.equal(manifest.queue[1].harnessDigest, digestAtDelegation['00002-beta'], 'the beta digest persists unchanged after its delegation');
  } finally {
    cleanup(root);
  }
});

test('00113 AC2+AC3: a harness change prints the notice and records harnessReload on the next item and its delegation', () => {
  const { root, specs } = setupGitRepo();
  try {
    let headAfterAlpha = null;
    const contexts = [];
    const reloadAtBetaDelegation = [];
    const { result, logs } = captureLogs(() => queue.runBatch(specs.slice(0, 2), {
      root,
      noSync: true,
      _invoke: (context) => {
        contexts.push(context);
        const { runId, specPath } = context;
        if (specPath.includes('alpha')) {
          headAfterAlpha = commitFiles(root, {
            [HARNESS_FILE]: "'use strict';\nmodule.exports = { version: 2 };\n",
            [NON_HARNESS_FILE]: 'feature v2\n'
          }, 'alpha changes the harness');
        } else {
          reloadAtBetaDelegation.push(readManifest(root).queue[1].harnessReload);
        }
        writeState(root, runId, 'completed', { deliveryCommit: 'done' });
        return 0;
      }
    }));
    assert.equal(result, 0);
    assert.ok(headAfterAlpha, 'fake alpha item committed its harness change');

    const expectedRecord = {
      previousSlug: '00001-alpha',
      changedFiles: [HARNESS_FILE],
      atHead: headAfterAlpha
    };

    // Exactly one notice, in the specified format, naming only the changed
    // harness file (the src/ change by the same item is not harness surface).
    assert.deepEqual(harnessNotices(logs), [
      `[sdw-batch] Harness changed by 00001-alpha: reload before next delegation: ${HARNESS_FILE}`
    ]);

    const manifest = readManifest(root);
    assert.deepEqual(manifest.queue[1].harnessReload, expectedRecord, 'harnessReload is recorded on the next manifest item');
    assert.equal(manifest.queue[0].harnessReload, undefined, 'no harnessReload is recorded on the item that changed the harness');
    assert.deepEqual(reloadAtBetaDelegation, [expectedRecord], 'harnessReload is already on the manifest when the next item is delegated');

    // The delegation handoff carries the record into the next run.
    assert.equal(contexts[0].harnessReload, undefined, 'the first delegation carries no harnessReload');
    assert.deepEqual(contexts[1].harnessReload, expectedRecord, 'the next delegation receives harnessReload');
  } finally {
    cleanup(root);
  }
});

test('00113 AC3: the reload record applies only to the immediate next item in a three-item sequence', () => {
  const { root, specs } = setupGitRepo();
  try {
    let headAfterAlpha = null;
    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: ({ runId, specPath }) => {
        if (specPath.includes('alpha')) {
          headAfterAlpha = mutateAndCommit(root, HARNESS_FILE, "'use strict';\nmodule.exports = { version: 2 };\n", 'alpha changes the harness');
        }
        writeState(root, runId, 'completed', { deliveryCommit: 'done' });
        return 0;
      }
    }));
    assert.equal(result, 0);

    assert.deepEqual(harnessNotices(logs), [
      `[sdw-batch] Harness changed by 00001-alpha: reload before next delegation: ${HARNESS_FILE}`
    ], 'exactly one notice is printed for the whole sequence');

    const manifest = readManifest(root);
    assert.deepEqual(manifest.queue[1].harnessReload, {
      previousSlug: '00001-alpha',
      changedFiles: [HARNESS_FILE],
      atHead: headAfterAlpha
    });
    assert.equal(manifest.queue[2].harnessReload, undefined, 'gamma gets no reload record: beta changed no harness file since its delegation');
    assert.equal(typeof manifest.queue[2].harnessDigest, 'string');
    assert.equal(manifest.queue[2].harnessDigest, manifest.queue[1].harnessDigest, 'an unchanged harness surface keeps the same digest');
  } finally {
    cleanup(root);
  }
});

test('00113 AC2+AC3: pause and resume neither duplicate nor rewrite the reload record', () => {
  const { root, specs } = setupGitRepo();
  try {
    let headAfterAlpha = null;
    let betaRunId = null;
    const first = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: ({ runId, specPath }) => {
        if (specPath.includes('alpha')) {
          headAfterAlpha = mutateAndCommit(root, HARNESS_FILE, "'use strict';\nmodule.exports = { version: 2 };\n", 'alpha changes the harness');
          writeState(root, runId, 'completed', { deliveryCommit: 'alpha-done' });
          return 0;
        }
        betaRunId = runId;
        writeState(root, runId, 'paused');
        return 4;
      }
    }));
    assert.equal(first.result, 4, 'the queue pauses on beta');

    const pausedManifest = readManifest(root);
    const expectedBetaRecord = {
      previousSlug: '00001-alpha',
      changedFiles: [HARNESS_FILE],
      atHead: headAfterAlpha
    };
    assert.deepEqual(pausedManifest.queue[1].harnessReload, expectedBetaRecord, 'the reload record survives the pause in the manifest');
    assert.deepEqual(harnessNotices(first.logs).length, 1);

    // The harness changes again while beta is paused.
    const headDuringPause = mutateAndCommit(root, 'AGENTS.md', '# Fixture instructions v2\n', 'external harness change during pause');

    const resumedContexts = [];
    const second = captureLogs(() => queue.resumeBatch(pausedManifest.batchId, {
      root,
      noSync: true,
      _invoke: (context) => {
        resumedContexts.push(context);
        writeState(root, context.runId, 'completed', { deliveryCommit: 'done' });
        return 0;
      }
    }));
    assert.equal(second.result, 0);

    assert.equal(resumedContexts[0].runId, betaRunId, 'beta resumes its paused run instead of starting a new delegation');
    assert.equal(resumedContexts[0].resume, true);

    const manifest = readManifest(root);
    assert.deepEqual(manifest.queue[1].harnessReload, expectedBetaRecord, 'resuming beta keeps the original reload record verbatim');
    assert.equal(
      harnessNotices([...first.logs, ...second.logs]).filter(line => line.includes('00001-alpha')).length,
      1,
      'the alpha notice fires exactly once across pause and resume'
    );
    // The change made during beta's pause is detected against beta's own
    // delegation (not alpha's) when gamma is delegated.
    assert.deepEqual(manifest.queue[2].harnessReload, {
      previousSlug: '00002-beta',
      changedFiles: ['AGENTS.md'],
      atHead: headDuringPause
    });
    assert.deepEqual(harnessNotices(second.logs), [
      '[sdw-batch] Harness changed by 00002-beta: reload before next delegation: AGENTS.md'
    ]);
  } finally {
    cleanup(root);
  }
});

test('00113 AC2: a failed item does not trigger a harness-change notice for the next item', () => {
  const { root, specs } = setupGitRepo();
  try {
    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      continueOnError: true,
      _invoke: ({ runId, specPath }) => {
        if (specPath.includes('alpha')) {
          mutateAndCommit(root, HARNESS_FILE, "'use strict';\nmodule.exports = { version: 2 };\n", 'failed alpha still changed the harness');
          writeState(root, runId, 'failed');
          return 1;
        }
        writeState(root, runId, 'completed', { deliveryCommit: 'done' });
        return 0;
      }
    }));
    assert.equal(result, 1, 'the queue finishes with errors');

    assert.deepEqual(harnessNotices(logs), [], 'detection is gated on a completed item: no notice names the failed alpha');
    const manifest = readManifest(root);
    assert.equal(manifest.queue[0].status, 'failed');
    assert.equal(manifest.queue[1].harnessReload, undefined, 'beta carries no reload record after a failed predecessor');
    assert.equal(manifest.queue[2].harnessReload, undefined, 'gamma carries no reload record either');
    assert.equal(typeof manifest.queue[1].harnessDigest, 'string', 'beta still records its delegation digest as the new baseline');
  } finally {
    cleanup(root);
  }
});

test('00113 AC3: a failure after the reload fired does not erase or re-fire the record', () => {
  const { root, specs } = setupGitRepo();
  try {
    let headAfterAlpha = null;
    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      continueOnError: true,
      _invoke: ({ runId, specPath }) => {
        if (specPath.includes('alpha')) {
          headAfterAlpha = mutateAndCommit(root, HARNESS_FILE, "'use strict';\nmodule.exports = { version: 2 };\n", 'alpha changes the harness');
          writeState(root, runId, 'completed', { deliveryCommit: 'alpha-done' });
          return 0;
        }
        if (specPath.includes('beta')) {
          writeState(root, runId, 'failed');
          return 1;
        }
        writeState(root, runId, 'completed', { deliveryCommit: 'gamma-done' });
        return 0;
      }
    }));
    assert.equal(result, 1, 'the queue finishes with errors');

    assert.deepEqual(harnessNotices(logs), [
      `[sdw-batch] Harness changed by 00001-alpha: reload before next delegation: ${HARNESS_FILE}`
    ], 'the notice fires once, at beta delegation, and never again');

    const manifest = readManifest(root);
    assert.deepEqual(manifest.queue[1].harnessReload, {
      previousSlug: '00001-alpha',
      changedFiles: [HARNESS_FILE],
      atHead: headAfterAlpha
    }, 'the failed beta keeps the reload record it was delegated with');
    assert.equal(manifest.queue[2].harnessReload, undefined, 'gamma gets no record: the surface did not change since beta delegation');
    assert.equal(manifest.queue[2].harnessDigest, manifest.queue[1].harnessDigest);
  } finally {
    cleanup(root);
  }
});

test('00113 AC1+AC2: a legacy manifest without harness fields resumes without fabricating a digest or a notice', () => {
  const { root, specs } = setupGitRepo();
  try {
    const config = queue.loadConfig(root);
    const manifest = queue.createManifest({ specs: specs.slice(0, 2), options: { batchId: 'batch-legacy' }, config });
    // Predates this feature: no harnessDigest/harnessReload anywhere, alpha
    // already ran to completion, beta is pending.
    manifest.queue[0].status = 'awaiting_implementation';
    manifest.queue[0].runId = 'run-legacy-alpha';
    manifest.status = 'paused';
    manifest.currentIndex = 0;
    queue.saveManifest(config, manifest);
    writeState(root, 'run-legacy-alpha', 'completed', { deliveryCommit: 'legacy-done' });

    const calls = [];
    const { result, logs } = captureLogs(() => queue.resumeBatch('batch-legacy', {
      root,
      noSync: true,
      _invoke: ({ runId, specPath }) => {
        calls.push(specPath);
        writeState(root, runId, 'completed', { deliveryCommit: 'beta-done' });
        return 0;
      }
    }));
    assert.equal(result, 0);
    assert.equal(calls.length, 1, 'only beta is delegated; the completed legacy alpha reconciles');
    assert.ok(calls[0].includes('beta'));

    assert.deepEqual(harnessNotices(logs), [], 'no-baseline legacy records produce no notice');
    const updated = queue.loadManifest(config, 'batch-legacy');
    assert.equal(updated.queue[0].status, 'completed');
    assert.equal(updated.queue[0].deliveryCommit, 'legacy-done');
    assert.equal(updated.queue[0].harnessDigest, undefined, 'the legacy alpha digest is not fabricated after the fact');
    assert.equal(updated.queue[1].harnessReload, undefined, 'beta gets the exact fallback: no reload record without a previous digest');
    assert.equal(typeof updated.queue[1].harnessDigest, 'string', 'beta records its own delegation digest as the baseline');
    assert.match(updated.queue[1].harnessDigest, /^[0-9a-f]{7,64}$/);
  } finally {
    cleanup(root);
  }
});

test('00113 AC1: a non-git workspace records the exact null digest fallback and never notices', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-harness-nogit-'));
  try {
    const specs = [
      writeSpec(root, '00001-alpha.md', '00001-alpha'),
      writeSpec(root, '00002-beta.md', '00002-beta')
    ];
    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: ({ runId }) => {
        writeState(root, runId, 'completed', { deliveryCommit: 'done' });
        return 0;
      }
    }));
    assert.equal(result, 0, 'a non-git workspace still completes the queue');
    assert.deepEqual(harnessNotices(logs), []);

    const manifest = readManifest(root);
    assert.equal(manifest.queue[0].harnessDigest, null, 'exact fallback when no HEAD exists: null, not a fabricated digest');
    assert.equal(manifest.queue[1].harnessDigest, null);
    assert.equal(manifest.queue[1].harnessReload, undefined);
  } finally {
    cleanup(root);
  }
});

test('00113 AC3: sdw-run records harnessReload in run state and renders it in the Step 2 artifact', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-run-harness-'));
  try {
    git(root, ['init', '-q']);
    git(root, ['config', 'user.name', 'SDW Tester']);
    git(root, ['config', 'user.email', 'tester@example.com']);
    git(root, ['config', 'commit.gpgsign', 'false']);
    sdwConfig.cmdInit({ root, force: true });
    fs.writeFileSync(path.join(root, '.gitignore'), '.sdw/state/*\n!.sdw/state/.gitkeep\n.sdw/worktrees/\n', 'utf8');
    fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 'test-harness-reload', version: '1.0.0' }, null, 2), 'utf8');

    const slug = '00113-harness-reload-fixture';
    const specsDir = path.join(root, '.sdw', 'specs');
    const specPath = path.join(specsDir, `${slug}.md`);
    fs.writeFileSync(specPath, `---
id: null
slug: ${slug}
title: "Harness Reload Fixture ${slug}"
source: local

status: draft
specDate: 2026-12-13
---

# Harness Reload Fixture ${slug}

Fixture specification for the harness-reload run-state contract.
Affects file: skills/${slug}/scripts/worker.cjs

### Design Intent
Verify that a delegated harnessReload record reaches run state and Step 2.

## Implementation Plan

## Acceptance Criteria
- AC1: The system shall persist the harness reload record in run state.
- AC2: The system shall render the harness reload record in the Step 2 artifact.

## Notes
Implementation notes.

## Out of Scope
| Feature | Reason |
|---|---|
| None | None |

## Assumptions & Open Questions
| Assumption | Chosen default | Rationale | Confirmed |
|---|---|---|---|
| None | None | None | y |

## Definition of Ready (DoR)
| Readiness Item | Requirement | Verification Method |
|---|---|---|
| Ready | Valid | Check |

## Validation & Observation Notes
### Telemetry & Observable Signals
Artifacts written to disk.

### Negative & Failing Test Scenarios
- Scenario 1: Fails on invalid input.
`, 'utf8');

    git(root, ['add', '-A']);
    git(root, ['commit', '-q', '-m', 'initial fixture commit']);

    const harnessReload = {
      previousSlug: '00001-alpha',
      changedFiles: [HARNESS_FILE],
      atHead: '0123456789abcdef0123456789abcdef01234567'
    };
    const runId = `run-harness-reload-${Date.now()}`;
    const res = sdwRun.cmdRun({
      specPath,
      root,
      runId,
      skipSecurity: true,
      skipReview: true,
      unattended: true,
      harnessReload,
      implementation: {
        mode: 'command',
        segregateTests: false,
        command: 'node -e "const fs = require(\'fs\'); const acs = process.env.SDW_AC_IDS ? process.env.SDW_AC_IDS.split(\',\').filter(Boolean) : [\'AC1\', \'AC2\']; fs.writeFileSync(\'artifact-task.txt\', \'done\'); fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({ taskId: process.env.SDW_TASK_ID, acIds: acs.length > 0 ? acs : [\'AC1\'], filesChanged: [\'artifact-task.txt\'], summary: \'done\' }));"'
      }
    });
    assert.equal(res, 0);

    const state = stateManager.loadRunState(root, runId);
    assert.deepEqual(state.harnessReload, harnessReload, 'run state carries the harnessReload record verbatim');

    const step2Abs = path.join(root, state.steps[2].artifact);
    assert.ok(fs.existsSync(step2Abs), 'the Step 2 artifact exists');
    const step2 = fs.readFileSync(step2Abs, 'utf8');
    assert.ok(step2.includes('00001-alpha'), 'the Step 2 artifact names the previous slug');
    assert.ok(step2.includes(HARNESS_FILE), 'the Step 2 artifact lists the changed harness file');
    assert.ok(step2.includes(harnessReload.atHead), 'the Step 2 artifact records the head the reload applies at');
  } finally {
    cleanup(root);
  }
});

test('00113 AC3: both protocols state the host reload obligation in host-driven mode', () => {
  const protocols = [
    path.join(__dirname, '..', 'skills', 'sdw-batch', 'references', 'batch_protocol.md'),
    path.join(__dirname, '..', 'skills', 'sdw-run', 'references', 'orchestrator_protocol.md')
  ];
  for (const file of protocols) {
    const content = fs.readFileSync(file, 'utf8');
    const obligationLines = content.split('\n').filter(line => line.includes('harnessReload'));
    assert.ok(obligationLines.length > 0, `${path.basename(file)} mentions harnessReload`);
    assert.ok(
      obligationLines.some(line => line.includes('host-driven') && /re-read|reload/i.test(line)),
      `${path.basename(file)} states that in host-driven mode the host must re-read/reload before the next delegation`
    );
  }
});

test('00113 AC4: an unchanged harness surface across three items emits no notice and no harnessReload record', () => {
  const { root, specs } = setupGitRepo();
  try {
    const contexts = [];
    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: (context) => {
        contexts.push(context);
        writeState(root, context.runId, 'completed', { deliveryCommit: 'done' });
        return 0;
      }
    }));
    assert.equal(result, 0);

    // Exact silence: no harness-change notice anywhere in the whole run,
    // across every delegation boundary in the three-item sequence.
    assert.deepEqual(harnessNotices(logs), []);
    assert.deepEqual(logs.filter(line => line.includes('reload before next delegation')), []);
    assert.deepEqual(contexts.map(context => context.harnessReload), [undefined, undefined, undefined]);

    const manifest = readManifest(root);
    assert.equal(manifest.queue.length, 3);
    for (const item of manifest.queue) {
      assert.equal(item.harnessReload, undefined, `${item.slug} carries the exact fallback: no harnessReload field`);
      assert.equal(
        Object.prototype.hasOwnProperty.call(item, 'harnessReload'),
        false,
        `${item.slug} has no harnessReload property at all when the surface is unchanged`
      );
      assert.equal(typeof item.harnessDigest, 'string', `${item.slug} still records its delegation digest`);
    }
    assert.equal(manifest.queue[1].harnessDigest, manifest.queue[0].harnessDigest, 'beta reuses the unchanged digest');
    assert.equal(manifest.queue[2].harnessDigest, manifest.queue[0].harnessDigest, 'gamma reuses the unchanged digest');
  } finally {
    cleanup(root);
  }
});

test('00113 AC4: a non-harness-only change between items still emits no notice and no harnessReload record', () => {
  const { root, specs, head0 } = setupGitRepo();
  try {
    const contexts = [];
    let headAfterAlpha = null;
    const { result, logs } = captureLogs(() => queue.runBatch(specs.slice(0, 2), {
      root,
      noSync: true,
      _invoke: (context) => {
        contexts.push(context);
        if (context.specPath.includes('alpha')) {
          headAfterAlpha = mutateAndCommit(root, NON_HARNESS_FILE, 'feature v2\n', 'alpha changes only non-harness surface');
        }
        writeState(root, context.runId, 'completed', { deliveryCommit: 'done' });
        return 0;
      }
    }));
    assert.equal(result, 0);
    assert.notEqual(headAfterAlpha, head0, 'premise: HEAD moved between alpha delegation and beta delegation');

    assert.deepEqual(harnessNotices(logs), [], 'a HEAD move outside the harness surface is silent');
    assert.deepEqual(contexts.map(context => context.harnessReload), [undefined, undefined]);

    const manifest = readManifest(root);
    assert.equal(manifest.queue[1].harnessReload, undefined, 'beta carries the exact fallback: no harnessReload field');
    assert.equal(Object.prototype.hasOwnProperty.call(manifest.queue[1], 'harnessReload'), false);
    assert.equal(
      manifest.queue[1].harnessDigest,
      manifest.queue[0].harnessDigest,
      'the harness digest is unchanged by a non-harness-only commit'
    );
  } finally {
    cleanup(root);
  }
});

test('00113 AC5: a harness-changing fake item followed by normal items fires the notice/record exactly once, then stays silent', () => {
  const { root, specs } = setupGitRepo();
  try {
    const contexts = [];
    let headAfterAlpha = null;
    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
      root,
      noSync: true,
      _invoke: (context) => {
        contexts.push(context);
        if (context.specPath.includes('alpha')) {
          headAfterAlpha = commitFiles(root, {
            [HARNESS_FILE]: "'use strict';\nmodule.exports = { version: 2 };\n",
            [NON_HARNESS_FILE]: 'feature v2\n'
          }, 'alpha changes the harness');
        }
        writeState(root, context.runId, 'completed', { deliveryCommit: 'done' });
        return 0;
      }
    }));
    assert.equal(result, 0);

    const expectedRecord = {
      previousSlug: '00001-alpha',
      changedFiles: [HARNESS_FILE],
      atHead: headAfterAlpha
    };
    assert.deepEqual(harnessNotices(logs), [
      `[sdw-batch] Harness changed by 00001-alpha: reload before next delegation: ${HARNESS_FILE}`
    ], 'exactly one notice for the crossing, naming only the changed harness file');

    assert.equal(contexts[0].harnessReload, undefined, 'the harness-changing item itself carries no record');
    assert.deepEqual(contexts[1].harnessReload, expectedRecord, 'the normal item after it receives the record');
    assert.equal(contexts[2].harnessReload, undefined, 'the following normal item carries no record');

    const manifest = readManifest(root);
    assert.equal(manifest.queue[0].harnessReload, undefined);
    assert.equal(Object.prototype.hasOwnProperty.call(manifest.queue[0], 'harnessReload'), false);
    assert.deepEqual(manifest.queue[1].harnessReload, expectedRecord, 'the record lands on the immediate next item');
    assert.equal(manifest.queue[2].harnessReload, undefined, 'gamma carries the exact fallback: no harnessReload field');
    assert.equal(Object.prototype.hasOwnProperty.call(manifest.queue[2], 'harnessReload'), false);
    assert.notEqual(manifest.queue[1].harnessDigest, manifest.queue[0].harnessDigest, 'the digest moved with the harness change');
    assert.equal(manifest.queue[2].harnessDigest, manifest.queue[1].harnessDigest, 'the digest is stable again after the crossing');
  } finally {
    cleanup(root);
  }
});
}

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_batch_turbo.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// Spec 00142 AC14-AC17: sdw-batch turboBatch auto/on/off selection, the batch
// --turbo override, manifest snapshotting, and invalid-value rejection.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const queue = require('../skills/sdw-batch/scripts/batch_queue.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');

function writeGitRepoSpec(root, acCount) {
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(path.join(root, 'src'), { recursive: true });
  fs.mkdirSync(specsDir, { recursive: true });
  fs.writeFileSync(path.join(root, 'src', 'app.cjs'), '// baseline\n');
  const acs = Array.from({ length: acCount }, (_, i) => `- AC${i + 1}: The system shall handle case ${i + 1} in \`src/app.cjs\`.`);
  const spec = path.join(specsDir, '00001-snapshot.md');
  fs.writeFileSync(spec, `---\nslug: 00001-snapshot\n---\n# 00001-snapshot\n\nExercises snapshot guardrail enforcement.\n\n## Implementation Plan\n\n## Acceptance Criteria\n\n${acs.join('\n')}\n\n## Definition of Ready (DoR)\n\n| Readiness Item | Requirement | Verification Method |\n|----------------|-------------|---------------------|\n| Specification schema | YAML frontmatter and EARS acceptance criteria present | Run validate_spec.cjs in authoring mode |\n`, 'utf8');
  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  require('child_process').execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: root, stdio: 'ignore' });
  require('child_process').execFileSync('git', ['config', 'user.name', 'SDW Test'], { cwd: root, stdio: 'ignore' });
  execSync('git add .sdw src', { cwd: root, stdio: 'ignore' });
  execSync('git commit -qm "baseline"', { cwd: root, stdio: 'ignore' });
  return spec;
}

function writeSpec(root, name, slug, acCount, extraText = '') {
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const acs = Array.from({ length: acCount }, (_, i) => `- AC${i + 1}: The system shall handle case ${i + 1}.`);
  const file = path.join(specsDir, name);
  fs.writeFileSync(file, `---\nslug: ${slug}\n---\n# ${slug}\n\nFixture specification for ${slug}.\n\n## Implementation Plan\n\n## Acceptance Criteria\n\n${acs.join('\n')}\n\n${extraText}\n`, 'utf8');
  return file;
}

function writeConfig(root, config) {
  const dir = path.join(root, '.sdw');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(config, null, 2), 'utf8');
}

function writeRunnerState(root, runId, extra = {}) {
  const stateDir = path.join(root, '.sdw', 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  fs.writeFileSync(path.join(stateDir, `${runId}.state.json`), JSON.stringify({
    runId,
    status: 'completed',
    specSlug: 'fixture',
    deliveryCommit: 'abc123',
    branch: 'develop',
    ...extra
  }, null, 2), 'utf8');
}

function setupRoot() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-turbo-'));
}

// 00171: the durable surfaces (manifest policy and per-item modeDecision) carry
// the resolved limits. Accept either the shared-resolver field names or the
// config key names so the storage shape stays an implementation choice; the
// exact resolved values are asserted by every caller.
function recordedLimitsOf(record) {
  const source = record || {};
  return {
    acLimit: source.acLimit !== undefined ? source.acLimit : source.turboGuardrailMaxAcs,
    targetFileLimit: source.targetFileLimit !== undefined ? source.targetFileLimit : source.turboGuardrailMaxTargetFiles
  };
}

function stripPolicyLimits(manifest) {
  for (const key of ['acLimit', 'targetFileLimit', 'turboGuardrailMaxAcs', 'turboGuardrailMaxTargetFiles']) {
    delete manifest.policy[key];
  }
  return manifest;
}

test('AC14-AC17: resolveBatchTurboDecision applies CLI over snapshot over absent default with spec-text counts', () => {
  const root = setupRoot();
  try {
    fs.writeFileSync(path.join(root, 'target-a.cjs'), '// a\n');
    fs.writeFileSync(path.join(root, 'target-b.md'), '# b\n');
    // 00176 AC4: targets must be declared, so the fixture names them as Exact
    // files rather than in a free-text `Targets:` line. The count and mode
    // assertions below stay unchanged.
    const small = writeSpec(root, '00001-small.md', '00001-small', 3, 'Exact files and symbols: `target-a.cjs`, `target-b.md`.');
    const big = writeSpec(root, '00002-big.md', '00002-big', 16);
    const config = { root };

    const decide = (policy, spec) => queue.resolveBatchTurboDecision({
      config,
      manifest: { policy },
      item: { spec: path.relative(root, spec) }
    });

    assert.equal(queue.countSpecAcceptanceCriteria(fs.readFileSync(small, 'utf8')), 3);
    assert.equal(queue.countNamedExistingTargetFiles(fs.readFileSync(small, 'utf8'), root), 2);

    const autoSmall = decide({ turboBatch: 'auto', turboBatchPresent: true }, small);
    assert.deepEqual(
      { mode: autoSmall.mode, basis: autoSmall.basis, forced: autoSmall.forced, acCount: autoSmall.acCount },
      { mode: 'turbo', basis: 'config-auto', forced: false, acCount: 3 }
    );
    const autoBig = decide({ turboBatch: 'auto', turboBatchPresent: true }, big);
    assert.equal(autoBig.mode, 'full');
    assert.equal(autoBig.basis, 'config-auto');
    assert.equal(autoBig.acCount, 16);

    const onBig = decide({ turboBatch: 'on', turboBatchPresent: true }, big);
    assert.equal(onBig.mode, 'turbo');
    assert.equal(onBig.basis, 'config-on');
    assert.equal(onBig.forced, true);

    const cliWins = decide({ turboBatch: 'off', turboBatchPresent: true, turboCli: true }, big);
    assert.equal(cliWins.mode, 'turbo');
    assert.equal(cliWins.basis, 'cli-forced');

    const off = decide({ turboBatch: 'off', turboBatchPresent: true }, small);
    assert.equal(off.mode, 'full');
    assert.equal(off.basis, 'config-off');

    const absent = decide({}, small);
    assert.equal(absent.mode, 'full');
    assert.equal(absent.basis, 'config-absent');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC14/AC17: runBatch with turboBatch auto delegates small items turbo and large items full, recording modeDecision', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto' });
    const small = writeSpec(root, '00001-small.md', '00001-small', 2);
    const big = writeSpec(root, '00002-big.md', '00002-big', 16);
    const calls = [];
    const code = queue.runBatch([small, big], {
      root,
      noSync: true,
      _invoke: ({ runId, turboDecision }) => {
        calls.push({ runId, decision: turboDecision });
        writeRunnerState(root, runId);
        return 0;
      }
    });
    assert.equal(code, 0);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].decision.mode, 'turbo');
    assert.equal(calls[0].decision.basis, 'config-auto');
    assert.equal(calls[1].decision.mode, 'full');
    assert.equal(calls[1].decision.basis, 'config-auto');

    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.equal(manifest.policy.turboBatch, 'auto', 'config snapshotted into the manifest');
    assert.equal(manifest.queue[0].modeDecision.mode, 'turbo');
    assert.equal(manifest.queue[1].modeDecision.mode, 'full');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC15/AC16: batch --turbo overrides an off config and forces every item', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'off' });
    const big = writeSpec(root, '00002-big.md', '00002-big', 20);
    const calls = [];
    const code = queue.runBatch([big], {
      root,
      noSync: true,
      turbo: true,
      _invoke: ({ runId, turboDecision }) => {
        calls.push(turboDecision);
        writeRunnerState(root, runId);
        return 0;
      }
    });
    assert.equal(code, 0);
    assert.equal(calls[0].mode, 'turbo');
    assert.equal(calls[0].basis, 'cli-forced');
    assert.equal(calls[0].forced, true);
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.equal(manifest.policy.turboCli, true);
    assert.equal(manifest.policy.turboBatch, 'off', 'snapshot keeps the configured value alongside the CLI override');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC14: an auto item whose run records a Step 3 fallback finalizes modeDecision to auto-fallback', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto' });
    const small = writeSpec(root, '00001-small.md', '00001-small', 2);
    const code = queue.runBatch([small], {
      root,
      noSync: true,
      _invoke: ({ runId, turboDecision }) => {
        assert.equal(turboDecision.mode, 'turbo');
        writeRunnerState(root, runId, {
          mode: 'full',
          turboFallback: { acCount: 2, targetFileCount: 9, basis: 'auto-fallback' }
        });
        return 0;
      }
    });
    assert.equal(code, 0);
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.equal(manifest.queue[0].modeDecision.mode, 'full');
    assert.equal(manifest.queue[0].modeDecision.basis, 'auto-fallback');
    assert.equal(manifest.queue[0].modeDecision.targetFileCount, 9);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC16/AC17: resume uses the creation snapshot, ignoring mid-batch config edits', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'off' });
    const first = writeSpec(root, '00001-first.md', '00001-first', 2);
    const second = writeSpec(root, '00002-second.md', '00002-second', 2);
    let delegated = 0;
    const firstRun = queue.runBatch([first, second], {
      root,
      noSync: true,
      _invoke: ({ runId }) => {
        delegated += 1;
        writeRunnerState(root, runId, { status: 'paused' });
        return 4;
      }
    });
    assert.equal(firstRun, 4, 'queue pauses on the dispatched item');

    writeConfig(root, { turboBatch: 'on' });
    const decisions = [];
    const resumed = queue.resumeBatch(null, {
      root,
      noSync: true,
      _invoke: ({ runId, turboDecision }) => {
        decisions.push(turboDecision);
        writeRunnerState(root, runId);
        return 0;
      }
    });
    assert.equal(resumed, 0);
    assert.ok(decisions.length >= 1, 'pending item delegated after resume');
    for (const decision of decisions) {
      assert.equal(decision.basis, 'config-off', 'snapshot decision survives the mid-batch config edit');
      assert.equal(decision.mode, 'full');
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('invalid turboBatch value fails batch start naming the key and allowed values', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'turbo' });
    const spec = writeSpec(root, '00001-small.md', '00001-small', 2);
    let invoked = false;
    assert.throws(
      () => queue.runBatch([spec], {
        root,
        noSync: true,
        _invoke: () => { invoked = true; return 0; }
      }),
      /invalid turboBatch "turbo".*auto, on, off/
    );
    assert.equal(invoked, false, 'nothing delegated on invalid config');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00170-turbo-guardrail-resolution-split-00159-a (AC1-AC4). TDD-red: the batch
// config reader still uses the hardcoded 15/6 constants and never validates the
// new keys, so the configured-limit and invalid-limit cases below fail today.
// ---------------------------------------------------------------------------

test('00170 AC1: absent guardrail keys keep the 15/6 auto boundary', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto' });
    const atLimit = writeSpec(root, '00001-at-limit.md', '00001-at-limit', 15);
    const pastLimit = writeSpec(root, '00002-past-limit.md', '00002-past-limit', 16);
    const decide = (spec) => queue.resolveBatchTurboDecision({
      config: queue.loadConfig(root),
      manifest: { policy: { turboBatch: 'auto', turboBatchPresent: true } },
      item: { spec: path.relative(root, spec) }
    });
    assert.equal(decide(atLimit).mode, 'turbo', '15 ACs still fit the absent-key default');
    assert.equal(decide(pastLimit).mode, 'full', '16 ACs still exceed the absent-key default');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00170 AC2: configured guardrail limits drive batch auto selection (16 ACs turbo, 21 ACs full)', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
    const within = writeSpec(root, '00001-within.md', '00001-within', 16);
    const beyond = writeSpec(root, '00002-beyond.md', '00002-beyond', 21);
    const calls = [];
    const code = queue.runBatch([within, beyond], {
      root,
      noSync: true,
      _invoke: ({ runId, turboDecision }) => {
        calls.push(turboDecision);
        writeRunnerState(root, runId);
        return 0;
      }
    });
    assert.equal(code, 0);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].mode, 'turbo', '16 ACs fit the configured 20 AC limit');
    assert.equal(calls[0].basis, 'config-auto');
    assert.equal(calls[1].mode, 'full', '21 ACs exceed the configured 20 AC limit');
    assert.equal(calls[1].basis, 'config-auto');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00170 AC3: forced batch paths bypass the configured guardrail and stay forced', () => {
  for (const scenario of [
    { name: 'turboBatch on', config: { turboBatch: 'on', turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 }, cli: false, basis: 'config-on' },
    { name: 'batch --turbo', config: { turboBatch: 'off', turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 }, cli: true, basis: 'cli-forced' }
  ]) {
    const root = setupRoot();
    try {
      writeConfig(root, scenario.config);
      const big = writeSpec(root, '00001-big.md', '00001-big', 21);
      const calls = [];
      const code = queue.runBatch([big], {
        root,
        noSync: true,
        turbo: scenario.cli,
        _invoke: ({ runId, turboDecision }) => {
          calls.push(turboDecision);
          writeRunnerState(root, runId);
          return 0;
        }
      });
      assert.equal(code, 0, `${scenario.name} still delegates`);
      assert.equal(calls[0].mode, 'turbo', `${scenario.name} bypasses the configured guardrail`);
      assert.equal(calls[0].basis, scenario.basis);
      assert.equal(calls[0].forced, true);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }
});

test('CR-002: batch loadConfig exposes canonical flat limits only, not a nested turboGuardrailLimits alias', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
    const config = queue.loadConfig(root);
    assert.equal(config.turboGuardrailMaxAcs, 20);
    assert.equal(config.turboGuardrailMaxTargetFiles, 4);
    assert.equal(
      Object.prototype.hasOwnProperty.call(config, 'turboGuardrailLimits'),
      false,
      'loadConfig does not re-export a nested resolved-limits alias'
    );
    writeConfig(root, { turboBatch: 'auto', turboGuardrailLimits: { acLimit: 1, targetFileLimit: 1 } });
    const nestedOnly = queue.loadConfig(root);
    assert.equal(nestedOnly.turboGuardrailMaxAcs, 15, 'nested alias is ignored; default 15 applies');
    assert.equal(nestedOnly.turboGuardrailMaxTargetFiles, 6, 'nested alias is ignored; default 6 applies');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00170 AC4: an invalid guardrail limit fails batch start naming the key and delegates nothing', () => {
  const cases = [
    ['turboGuardrailMaxAcs', -1],
    ['turboGuardrailMaxAcs', 1.5],
    ['turboGuardrailMaxAcs', '15'],
    ['turboGuardrailMaxTargetFiles', -1],
    ['turboGuardrailMaxTargetFiles', 1.5],
    ['turboGuardrailMaxTargetFiles', '15']
  ];
  for (const [key, value] of cases) {
    const root = setupRoot();
    try {
      writeConfig(root, { turboBatch: 'auto', [key]: value });
      const spec = writeSpec(root, '00001-small.md', '00001-small', 2);
      let delegated = false;
      assert.throws(
        () => queue.runBatch([spec], {
          root,
          noSync: true,
          _invoke: () => { delegated = true; return 0; }
        }),
        new RegExp(key),
        `batch start rejects ${key}=${JSON.stringify(value)} naming the key`
      );
      assert.equal(delegated, false, 'nothing is delegated on invalid config');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }
});

test('00170 AC4 negative: an invalid limit plus batch --turbo still fails closed naming the key', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxTargetFiles: -1 });
    const spec = writeSpec(root, '00001-small.md', '00001-small', 2);
    let delegated = false;
    assert.throws(
      () => queue.runBatch([spec], {
        root,
        noSync: true,
        turbo: true,
        _invoke: () => { delegated = true; return 0; }
      }),
      /turboGuardrailMaxTargetFiles/,
      'the forced switch does not bypass config validation'
    );
    assert.equal(delegated, false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00170 zero limit: 0 AC limit excludes positive-AC items from batch auto turbo and falls back to full', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 0, turboGuardrailMaxTargetFiles: 6 });
    const spec = writeSpec(root, '00001-one-ac.md', '00001-one-ac', 1);
    const calls = [];
    const code = queue.runBatch([spec], {
      root,
      noSync: true,
      _invoke: ({ runId, turboDecision }) => {
        calls.push(turboDecision);
        writeRunnerState(root, runId);
        return 0;
      }
    });
    assert.equal(code, 0);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].mode, 'full', 'a 1-AC item cannot fit a 0 AC auto limit');
    assert.equal(calls[0].basis, 'config-auto');
    assert.equal(calls[0].acCount, 1);
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.equal(manifest.queue[0].modeDecision.mode, 'full');
    assert.equal(manifest.queue[0].modeDecision.basis, 'config-auto');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00171-turbo-guardrail-snapshot-docs-split-00159-b (AC1-AC2). TDD-red: the
// manifest policy and modeDecision do not yet carry the resolved limits, and
// resolveBatchTurboDecision still reads live config instead of the snapshot.
// ---------------------------------------------------------------------------

test('00171 AC1: the manifest policy snapshots the resolved guardrail limits at creation', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
    const spec = writeSpec(root, '00001-spec.md', '00001-spec', 2);
    const code = queue.runBatch([spec], {
      root,
      noSync: true,
      _invoke: ({ runId }) => { writeRunnerState(root, runId); return 0; }
    });
    assert.equal(code, 0);
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.deepEqual(
      recordedLimitsOf(manifest.policy),
      { acLimit: 20, targetFileLimit: 4 },
      'creation snapshots the configured limits, not the absent-key defaults'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00171 AC2: each item modeDecision carries the applied limits before delegation', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
    const small = writeSpec(root, '00001-small.md', '00001-small', 2);
    const medium = writeSpec(root, '00002-medium.md', '00002-medium', 16);
    const decisions = [];
    const code = queue.runBatch([small, medium], {
      root,
      noSync: true,
      _invoke: ({ runId, turboDecision }) => {
        decisions.push(turboDecision);
        writeRunnerState(root, runId);
        return 0;
      }
    });
    assert.equal(code, 0);
    assert.equal(decisions.length, 2);
    for (const decision of decisions) {
      assert.deepEqual(
        recordedLimitsOf(decision),
        { acLimit: 20, targetFileLimit: 4 },
        'the decision handed to sdw-run records the applied limits'
      );
    }
    const manifest = queue.loadManifest(queue.loadConfig(root));
    for (const item of manifest.queue) {
      assert.deepEqual(
        recordedLimitsOf(item.modeDecision),
        { acLimit: 20, targetFileLimit: 4 },
        'the persisted modeDecision records the applied limits'
      );
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00171 AC1: a mid-batch config edit leaves later items on the 20/4 snapshot', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
    const first = writeSpec(root, '00001-first.md', '00001-first', 2);
    const second = writeSpec(root, '00002-second.md', '00002-second', 16);
    const firstRun = queue.runBatch([first, second], {
      root,
      noSync: true,
      _invoke: ({ runId }) => { writeRunnerState(root, runId, { status: 'paused' }); return 4; }
    });
    assert.equal(firstRun, 4, 'first item pauses the queue');

    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 5, turboGuardrailMaxTargetFiles: 1 });
    const decisions = [];
    const resumed = queue.resumeBatch(null, {
      root,
      noSync: true,
      _invoke: ({ runId, turboDecision }) => {
        decisions.push(turboDecision);
        writeRunnerState(root, runId);
        return 0;
      }
    });
    assert.equal(resumed, 0);
    const sixteenAcs = decisions.find(decision => decision.acCount === 16);
    assert.ok(sixteenAcs, 'the 16-AC item was delegated after resume');
    assert.equal(
      sixteenAcs.mode,
      'turbo',
      '16 ACs still fit the snapshotted 20; the edited 5 must not apply mid-batch'
    );
    assert.deepEqual(
      recordedLimitsOf(sixteenAcs),
      { acLimit: 20, targetFileLimit: 4 },
      'the resumed item records the snapshot, not the edited config'
    );
    for (const decision of decisions) {
      assert.deepEqual(recordedLimitsOf(decision), { acLimit: 20, targetFileLimit: 4 });
    }
    const manifest = queue.loadManifest(queue.loadConfig(root));
    assert.deepEqual(
      recordedLimitsOf(manifest.policy),
      { acLimit: 20, targetFileLimit: 4 },
      'the snapshot itself is unchanged by the mid-batch edit'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00171 AC1/AC4: a legacy manifest without limit fields resumes on exactly 15/6 despite an edited config', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto' });
    const first = writeSpec(root, '00001-first.md', '00001-first', 2);
    const fitsDefault = writeSpec(root, '00002-fits.md', '00002-fits', 10);
    const exceedsDefault = writeSpec(root, '00003-exceeds.md', '00003-exceeds', 16);
    const created = queue.runBatch([first, fitsDefault, exceedsDefault], {
      root,
      noSync: true,
      _invoke: ({ runId }) => { writeRunnerState(root, runId, { status: 'paused' }); return 4; }
    });
    assert.equal(created, 4);

    const config = queue.loadConfig(root);
    const manifest = queue.loadManifest(config);
    const legacy = stripPolicyLimits(manifest);
    fs.writeFileSync(queue.manifestFilePath(config, legacy.batchId), JSON.stringify(legacy, null, 2) + '\n', 'utf8');

    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 5, turboGuardrailMaxTargetFiles: 1 });
    const decisions = [];
    const resumed = queue.resumeBatch(null, {
      root,
      noSync: true,
      _invoke: ({ runId, turboDecision }) => {
        decisions.push(turboDecision);
        writeRunnerState(root, runId);
        return 0;
      }
    });
    assert.equal(resumed, 0);

    const fits = decisions.find(decision => decision.acCount === 10);
    const exceeds = decisions.find(decision => decision.acCount === 16);
    assert.ok(fits && exceeds, 'both remaining legacy items were delegated');
    assert.equal(fits.mode, 'turbo', '10 ACs fit the exact 15/6 legacy fallback, not the edited 5/1');
    assert.deepEqual(
      recordedLimitsOf(fits),
      { acLimit: 15, targetFileLimit: 6 },
      'legacy fallback pins the exact default limits'
    );
    assert.equal(exceeds.mode, 'full', '16 ACs exceed the exact 15 AC legacy fallback');
    assert.deepEqual(recordedLimitsOf(exceeds), { acLimit: 15, targetFileLimit: 6 });
    for (const decision of decisions) {
      assert.deepEqual(recordedLimitsOf(decision), { acLimit: 15, targetFileLimit: 6 });
    }
    const after = queue.loadManifest(queue.loadConfig(root));
    assert.equal(
      ['acLimit', 'targetFileLimit', 'turboGuardrailMaxAcs', 'turboGuardrailMaxTargetFiles']
        .some(key => Object.prototype.hasOwnProperty.call(after.policy, key)),
      false,
      'the legacy manifest policy is never rewritten with limit fields'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00171 AC2: auto-fallback finalization retains the applied limits beside post-run counts', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
    const small = writeSpec(root, '00001-small.md', '00001-small', 2);
    const code = queue.runBatch([small], {
      root,
      noSync: true,
      _invoke: ({ runId }) => {
        writeRunnerState(root, runId, {
          mode: 'full',
          turboFallback: { acCount: 2, targetFileCount: 9, basis: 'auto-fallback', acLimit: 20, targetFileLimit: 4 },
          steps: { 3: { output: { acCount: 2, targetFileCount: 9, acLimit: 20, targetFileLimit: 4 } } }
        });
        return 0;
      }
    });
    assert.equal(code, 0);
    const decision = queue.loadManifest(queue.loadConfig(root)).queue[0].modeDecision;
    assert.equal(decision.mode, 'full');
    assert.equal(decision.basis, 'auto-fallback');
    assert.equal(decision.targetFileCount, 9, 'post-run counts still update the finalized decision');
    assert.deepEqual(
      recordedLimitsOf(decision),
      { acLimit: 20, targetFileLimit: 4 },
      'finalization keeps the applied limits from the creation snapshot'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00171 AC1/AC2 sequence: repeated failing attempts keep the snapshot and recorded limits, then succeed', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
    const spec = writeSpec(root, '00001-spec.md', '00001-spec', 10);
    const first = queue.runBatch([spec], {
      root,
      noSync: true,
      _invoke: () => { throw new Error('attempt-one-failed'); }
    });
    assert.equal(first, 1);
    let item = queue.loadManifest(queue.loadConfig(root)).queue[0];
    assert.equal(item.error, 'attempt-one-failed', 'first distinct error is recorded');
    assert.deepEqual(recordedLimitsOf(item.modeDecision), { acLimit: 20, targetFileLimit: 4 });

    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 5, turboGuardrailMaxTargetFiles: 1 });
    const second = queue.resumeBatch(null, {
      root,
      noSync: true,
      _invoke: () => { throw new Error('attempt-two-failed'); }
    });
    assert.equal(second, 1);
    item = queue.loadManifest(queue.loadConfig(root)).queue[0];
    assert.equal(item.error, 'attempt-two-failed', 'a different error replaces the first on a new attempt');
    assert.deepEqual(recordedLimitsOf(item.modeDecision), { acLimit: 20, targetFileLimit: 4 });

    const decisions = [];
    const third = queue.resumeBatch(null, {
      root,
      noSync: true,
      _invoke: ({ runId, turboDecision }) => {
        decisions.push(turboDecision);
        writeRunnerState(root, runId);
        return 0;
      }
    });
    assert.equal(third, 0, 'a later successful attempt completes the queue');
    assert.equal(decisions.length, 1);
    assert.equal(decisions[0].mode, 'turbo', '10 ACs still fit 20 after two failures and a config edit');
    assert.deepEqual(recordedLimitsOf(decisions[0]), { acLimit: 20, targetFileLimit: 4 });
    item = queue.loadManifest(queue.loadConfig(root)).queue[0];
    assert.equal(item.status, 'completed');
    assert.deepEqual(recordedLimitsOf(item.modeDecision), { acLimit: 20, targetFileLimit: 4 });
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00171 AC1/AC4: dry-run projects configured limits without writing a manifest (read-only input)', () => {
  const root = setupRoot();
  try {
    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
    const spec = writeSpec(root, '00001-spec.md', '00001-spec', 16);
    const logs = [];
    const orig = console.log;
    console.log = (...args) => logs.push(args.join(' '));
    let code;
    try {
      code = queue.runBatch([spec], { root, noSync: true, dryRun: true });
    } finally {
      console.log = orig;
    }
    assert.equal(code, 0);
    assert.match(logs.join('\n'), /turbo \(config-auto, ACs 16/, '16 ACs fit the configured 20 in the dry-run projection');
    const stateDir = path.join(root, '.sdw', 'state');
    const manifests = fs.existsSync(stateDir)
      ? fs.readdirSync(stateDir).filter(name => name.startsWith('batch-') && name.endsWith('.json'))
      : [];
    assert.deepEqual(manifests, [], 'the dry-run policy is a projection only and writes no manifest');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00171 CR-001 end-to-end: an edited config mid-batch cannot break the delegated Step 3 verdict against the snapshot', () => {
  const root = setupRoot();
  try {
    const spec = writeGitRepoSpec(root, 16);
    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
    const configBefore = queue.loadConfig(root);
    const manifest = queue.createManifest({ specs: [spec], options: { noSync: true }, config: configBefore });

    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 5, turboGuardrailMaxTargetFiles: 1 });
    const configAfter = queue.loadConfig(root);
    const code = queue.executeQueue(manifest, configAfter, { root, noSync: true });
    assert.equal(code, 4, 'the delegated auto item passes Step 3 on the 20/4 snapshot and pauses at dispatch');

    const item = queue.loadManifest(queue.loadConfig(root)).queue[0];
    assert.equal(item.modeDecision.mode, 'turbo');
    assert.deepEqual(recordedLimitsOf(item.modeDecision), { acLimit: 20, targetFileLimit: 4 });
    const state = stateManager.loadRunState(root, item.runId);
    assert.equal(state.mode, 'turbo');
    assert.equal(state.steps[3].status, 'skipped');
    assert.equal(state.steps[3].output.guardrail, 'pass');
    assert.equal(state.steps[3].output.acCount, 16);
    assert.equal(state.steps[3].output.acLimit, 20, 'the delegated run enforced the snapshot AC limit, not the live 5');
    assert.equal(state.steps[3].output.targetFileLimit, 4, 'the delegated run enforced the snapshot target-file limit, not the live 1');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00171 CR-001 end-to-end: a legacy manifest without limit fields delegates the 15/6 defaults, not live edits', () => {
  const root = setupRoot();
  try {
    const spec = writeGitRepoSpec(root, 10);
    writeConfig(root, { turboBatch: 'auto' });
    const configBefore = queue.loadConfig(root);
    const created = queue.createManifest({ specs: [spec], options: { noSync: true }, config: configBefore });
    const legacy = stripPolicyLimits(created);
    queue.saveManifest(configBefore, legacy);

    writeConfig(root, { turboBatch: 'auto', turboGuardrailMaxAcs: 5, turboGuardrailMaxTargetFiles: 1 });
    const configAfter = queue.loadConfig(root);
    const code = queue.executeQueue(legacy, configAfter, { root, noSync: true });
    assert.equal(code, 4, 'the 10-AC legacy item passes Step 3 on the 15/6 defaults and pauses at dispatch');

    const item = queue.loadManifest(queue.loadConfig(root)).queue[0];
    assert.equal(item.modeDecision.mode, 'turbo');
    assert.deepEqual(recordedLimitsOf(item.modeDecision), { acLimit: 15, targetFileLimit: 6 });
    const state = stateManager.loadRunState(root, item.runId);
    assert.equal(state.steps[3].output.guardrail, 'pass');
    assert.equal(state.steps[3].output.acLimit, 15, 'the delegated run enforced the legacy 15 default, not the live 5');
    assert.equal(state.steps[3].output.targetFileLimit, 6, 'the delegated run enforced the legacy 6 default, not the live 1');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00176 AC4: the turbo auto target-file count includes only declared files
// (acceptance-criterion targets, ordered-step deliverables, declared new files,
// and exact-file declarations). Validation-command arguments, regeneration
// scripts and the specification file itself do not count unless declared.
// ---------------------------------------------------------------------------

const DECLARED_TARGET_PATHS = [
  'skills/widget/scripts/widget.cjs',
  'tests/widget.test.cjs',
  'docs/index.html',
  'scripts/build-site.cjs',
  'skills/sdw-rules/scripts/sdw_rules.cjs',
  'tests/sdw_site.test.cjs',
  'tests/sdw_site_interactions.test.cjs',
  'skills/sdw-spec/scripts/validate_spec.cjs'
];

function writeDeclaredTargetSpec(root, options = {}) {
  const slug = options.slug || '00175-shape';
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  for (const file of DECLARED_TARGET_PATHS) {
    const absolute = path.join(root, file);
    fs.mkdirSync(path.dirname(absolute), { recursive: true });
    fs.writeFileSync(absolute, `// fixture ${file}\n`, 'utf8');
  }
  const acs = options.acs || [
    '- AC1: The system shall add `fetchWidget` in `skills/widget/scripts/widget.cjs`.',
    '- AC2: The system shall add exact-text tests in `tests/widget.test.cjs`.',
    '- AC3: The system shall keep the explicit-body path unchanged.',
    '- AC4: The system shall preserve the turbo disclosure.',
    '- AC5: The system shall bound the delivery summary.',
    '- AC6: The system shall preserve a caller-supplied body.'
  ];
  const orderedSteps = options.orderedSteps === undefined ? [
    '5. **Document the contract.** Update `docs/index.html` to describe the widget contract,',
    '   regenerate the skills-data island with `node scripts/build-site.cjs`, and run the site tests.',
    '   Done when: `node scripts/build-site.cjs` succeeds and',
    '   `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` passes.'
  ] : options.orderedSteps;
  const exactLine = options.exactLine === undefined
    ? 'Exact files and symbols: `skills/widget/scripts/widget.cjs`, `tests/widget.test.cjs`.'
    : options.exactLine;
  const newFileLine = options.newFile === undefined
    ? '- `skills/widget/references/widget.md`'
    : options.newFile;
  const lines = [
    '---',
    `slug: ${slug}`,
    'title: "declared target count fixture"',
    '---',
    '# declared target count fixture',
    '',
    '## Implementation Plan',
    '',
    '### Ordered steps',
    '',
    ...orderedSteps,
    '',
    '### Acceptance Criteria',
    ...acs,
    '',
    exactLine,
    '',
    '## New files',
    '',
    newFileLine,
    '',
    '### Validation commands',
    '',
    '- `node scripts/build-site.cjs`',
    '- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`',
    '- `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`',
    `- \`node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/${slug}.md\``,
    ''
  ];
  const spec = path.join(specsDir, `${slug}.md`);
  fs.writeFileSync(spec, lines.join('\n'), 'utf8');
  return spec;
}

function autoDecision(root, spec, policy = { turboBatch: 'auto', turboBatchPresent: true }) {
  return queue.resolveBatchTurboDecision({
    config: { root },
    manifest: { policy },
    item: { spec: path.relative(root, spec) }
  });
}

test('00176 AC4: declared targets count as four and a spec-00175 shape stays turbo under the default 6', () => {
  const root = setupRoot();
  try {
    const spec = writeDeclaredTargetSpec(root);
    const content = fs.readFileSync(spec, 'utf8');
    const decision = autoDecision(root, spec);

    assert.equal(decision.acCount, 6);
    assert.equal(
      decision.targetFileCount,
      4,
      'exactly the two AC/exact files, the ordered-step doc, and the declared new file count'
    );
    assert.equal(decision.mode, 'turbo', 'validation commands and scripts do not inflate the count past 6');
    assert.equal(decision.basis, 'config-auto');
    assert.equal(content.includes('`node scripts/build-site.cjs`'), true, 'fixture still names the regeneration script');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00176 AC4 negative: command, script and spec paths with no declarations count as exactly zero', () => {
  const root = setupRoot();
  try {
    const spec = writeDeclaredTargetSpec(root, {
      slug: 'validation-only',
      acs: [
        '- AC1: The system shall preserve the first behaviour.',
        '- AC2: The system shall preserve the second behaviour.',
        '- AC3: The system shall preserve the third behaviour.'
      ],
      orderedSteps: [],
      exactLine: '',
      newFile: ''
    });
    const decision = autoDecision(root, spec);

    assert.equal(decision.acCount, 3);
    assert.equal(decision.targetFileCount, 0, 'no declared target file exists in this specification');
    assert.equal(decision.mode, 'turbo');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00176 AC4: a declared new file counts before it exists', () => {
  const root = setupRoot();
  try {
    const spec = writeDeclaredTargetSpec(root, {
      slug: 'declared-new-file',
      acs: [
        '- AC1: The system shall preserve the first behaviour.',
        '- AC2: The system shall preserve the second behaviour.'
      ],
      orderedSteps: [],
      exactLine: ''
    });
    const declared = path.join(root, 'skills/widget/references/widget.md');
    assert.equal(fs.existsSync(declared), false, 'the declared new file is absent on disk');
    assert.equal(autoDecision(root, spec).targetFileCount, 1, 'the declared new file is counted entirely');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00176 AC4: spec 00175 stays turbo-eligible at default limits despite its validation paths', () => {
  const spec = path.join(
    path.resolve(__dirname, '..'),
    '.sdw/specs/00175-us-265-feat-sdw-ship-pr-include-a-spec.md'
  );
  const content = fs.readFileSync(spec, 'utf8');
  const decision = queue.resolveBatchTurboDecision({
    config: { root: path.resolve(__dirname, '..') },
    manifest: { policy: { turboBatch: 'auto', turboBatchPresent: true } },
    item: { spec: path.relative(path.resolve(__dirname, '..'), spec) }
  });
  assert.equal(decision.acCount, 6);
  assert.ok(decision.targetFileCount <= 6, 'declared targets fit the default target-file guardrail');
  assert.ok(decision.targetFileCount < 9, 'validation commands, scripts and the spec path are not counted');
  assert.equal(decision.mode, 'turbo', 'the one-script-plus-one-test-shaped item stays on the turbo path');
  assert.equal(content.includes('`node scripts/build-site.cjs`'), true, 'the producer still names regeneration in validation');
});

// ---------------------------------------------------------------------------
// 00176 AC5 (Task 3): the turbo auto count excludes validation-command
// arguments, regeneration script paths, and the specification file itself
// unless a declaration names them. These paths are created on disk and named
// inside acceptance criteria, so a whole-spec backtick scan would count them;
// the declared count must be exactly zero (or exactly the declared subset).
// TDD-red for the task-3-impl-owned extraction behavior.
// ---------------------------------------------------------------------------

const AC5_COMMAND_PATHS = [
  'tests/sdw_site.test.cjs',
  'scripts/build-site.cjs',
  '.sdw/specs/ac5-command-paths.md'
];

function writeAcCommandSpec(root, options = {}) {
  const slug = options.slug || 'ac5-command-paths';
  const spec = writeDeclaredTargetSpec(root, {
    slug,
    acs: [
      '- AC1: The system shall validate with `node --test tests/sdw_site.test.cjs` and keep behaviour.',
      '- AC2: The system shall regenerate with `node scripts/build-site.cjs`.',
      `- AC3: The system shall preserve the source at \`.sdw/specs/${slug}.md\`.`
    ],
    orderedSteps: [],
    exactLine: options.exactLine === undefined ? '' : options.exactLine,
    newFile: ''
  });
  return spec;
}

test('00176 AC5: command arguments, regeneration scripts and the spec path named in ACs count as exactly zero', () => {
  const root = setupRoot();
  try {
    const spec = writeAcCommandSpec(root);
    const content = fs.readFileSync(spec, 'utf8');
    for (const file of AC5_COMMAND_PATHS) {
      assert.equal(fs.existsSync(path.join(root, file)), true, `${file} exists, so exclusion is not a missing file`);
      assert.equal(content.includes(file), true, `fixture names ${file}`);
    }
    const decision = autoDecision(root, spec);
    assert.equal(decision.targetFileCount, 0, 'none of the command, script, or spec paths is a declared target');
    assert.equal(decision.mode, 'turbo', 'the empty declared count stays turbo-eligible');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00176 AC5: command/script paths count only when declared, and the spec path stays excluded unless declared', () => {
  const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
  const cases = [
    {
      slug: 'ac5-declared-scripts',
      exactLine: 'Exact files and symbols: `scripts/build-site.cjs`, `tests/sdw_site.test.cjs`.',
      expected: ['scripts/build-site.cjs', 'tests/sdw_site.test.cjs']
    },
    {
      slug: 'ac5-declared-spec',
      exactLine: 'Exact files and symbols: `.sdw/specs/ac5-declared-spec.md`.',
      expected: ['.sdw/specs/ac5-declared-spec.md']
    }
  ];
  for (const scenario of cases) {
    const root = setupRoot();
    try {
      const spec = writeAcCommandSpec(root, { slug: scenario.slug, exactLine: scenario.exactLine });
      const resolved = dagPlanner.resolveDeclaredTargetFiles(fs.readFileSync(spec, 'utf8'), {
        targetRoot: root,
        slug: scenario.slug
      });
      assert.deepEqual(
        [...resolved].sort(),
        [...scenario.expected].sort(),
        'only the declared subset counts; command and spec paths are otherwise excluded'
      );
      const decision = autoDecision(root, spec);
      assert.equal(decision.targetFileCount, scenario.expected.length, 'the batch count matches the declared subset exactly');
      assert.equal(decision.mode, 'turbo', 'the declared subset stays under the default 6-file guardrail');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }
});

// ---------------------------------------------------------------------------
// 00176 AC7: a multi-subsystem specification whose declared targets exceed
// turboGuardrailMaxTargetFiles keeps the item on the full path under turbo auto.
// AC8: the spec-00175 shape (one script plus one test, six ACs, validation
// commands naming site tests and scripts) stays turbo-eligible at default
// limits. These fixtures declare targets through exact-file lines so the count
// is driven by declarations, not by whole-spec backtick scans.
// ---------------------------------------------------------------------------

function writeMultiSubsystemSpec(root, declaredCount, options = {}) {
  const slug = options.slug || '00001-multi-subsystem';
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const files = Array.from({ length: declaredCount }, (_, i) => `src/subsystem-${i + 1}.cjs`);
  for (const file of files) {
    const absolute = path.join(root, file);
    fs.mkdirSync(path.dirname(absolute), { recursive: true });
    fs.writeFileSync(absolute, `// fixture ${file}\n`, 'utf8');
  }
  const acs = Array.from(
    { length: options.acCount || 4 },
    (_, i) => `- AC${i + 1}: The system shall handle subsystem case ${i + 1}.`
  );
  const exactLine = 'Exact files and symbols: ' + files.map((file) => `\`${file}\``).join(', ') + '.';
  const spec = path.join(specsDir, `${slug}.md`);
  fs.writeFileSync(spec, [
    '---',
    `slug: ${slug}`,
    '---',
    `# ${slug}`,
    '',
    'Fixture specification for a multi-subsystem change.',
    '',
    '## Implementation Plan',
    '',
    '### Acceptance Criteria',
    ...acs,
    '',
    exactLine,
    ''
  ].join('\n'), 'utf8');
  return spec;
}

test('00176 AC7: an over-limit multi-subsystem spec stays full under turbo auto', () => {
  const root = setupRoot();
  try {
    const spec = writeMultiSubsystemSpec(root, 7);
    const decision = autoDecision(root, spec);
    assert.equal(decision.acCount, 4);
    assert.equal(decision.acLimit, 15, 'default AC guardrail limit');
    assert.equal(decision.targetFileCount, 7, 'all seven declared subsystem files count');
    assert.equal(decision.targetFileLimit, 6, 'default target-file guardrail limit');
    assert.equal(decision.mode, 'full', 'an over-limit auto item keeps the full path');
    assert.equal(decision.basis, 'config-auto');
    assert.equal(decision.forced, false, 'the full decision is not a forced path');
    assert.equal(decision.auto, true);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00176 AC7: the exact 6-file boundary stays turbo while 7 goes full', () => {
  const root = setupRoot();
  try {
    const atLimit = writeMultiSubsystemSpec(root, 6, { slug: '00001-at-limit' });
    const overLimit = writeMultiSubsystemSpec(root, 7, { slug: '00002-over-limit' });
    const at = autoDecision(root, atLimit);
    const over = autoDecision(root, overLimit);
    assert.equal(at.targetFileCount, 6);
    assert.equal(at.mode, 'turbo', 'exactly six declared files fit the default guardrail');
    assert.equal(over.targetFileCount, 7);
    assert.equal(over.mode, 'full', 'seven declared files exceed it');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00176 AC7: a raised target limit admits the over-limit spec under auto while forced paths still turbo', () => {
  const root = setupRoot();
  try {
    const spec = writeMultiSubsystemSpec(root, 7);
    const raised = queue.resolveBatchTurboDecision({
      config: { root },
      manifest: { policy: { turboBatch: 'auto', turboBatchPresent: true, targetFileLimit: 9, acLimit: 15 } },
      item: { spec: path.relative(root, spec) }
    });
    assert.equal(raised.targetFileCount, 7);
    assert.equal(raised.targetFileLimit, 9);
    assert.equal(raised.mode, 'turbo', 'a raised declared target limit admits the same spec under auto');
    const forced = queue.resolveBatchTurboDecision({
      config: { root },
      manifest: { policy: { turboBatch: 'on', turboBatchPresent: true } },
      item: { spec: path.relative(root, spec) }
    });
    assert.equal(forced.mode, 'turbo', 'a forced path bypasses the guardrail');
    assert.equal(forced.forced, true);
    assert.equal(forced.basis, 'config-on');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00176 AC8: a one-script-plus-one-test 6-AC spec with site-test validation commands stays turbo', async (t) => {
  const root = setupRoot();
  try {
    const spec = writeDeclaredTargetSpec(root, {
      slug: '00175-one-script-one-test',
      orderedSteps: [],
      exactLine: 'Exact files and symbols: `skills/widget/scripts/widget.cjs`, `tests/widget.test.cjs`.',
      newFile: ''
    });
    const content = fs.readFileSync(spec, 'utf8');
    assert.equal(queue.countSpecAcceptanceCriteria(content), 6, 'the pinned shape has six criteria');
    for (const named of [
      'tests/sdw_site.test.cjs',
      'tests/sdw_site_interactions.test.cjs',
      'scripts/build-site.cjs'
    ]) {
      assert.equal(content.includes(named), true, `validation commands name ${named}`);
    }
    const decision = autoDecision(root, spec);
    assert.equal(decision.acCount, 6);
    assert.equal(decision.targetFileCount, 2, 'only the one script and one test are declared targets');
    assert.equal(decision.mode, 'turbo', 'the spec-00175 shape stays under the default guardrail');
    assert.equal(decision.basis, 'config-auto');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }

  // 00464: durable context-compaction regression subtests, folded here as
  // subtests to stay within the 1938 corpus ceiling (no new top-level test).
  const ctx = require('../skills/sdw-run/scripts/context_compaction.cjs');
  const enabledCfg = { contextCompaction: { enabled: true, thresholdPercent: 50, mode: 'contract' } };
  const validAbove = { contextPercent: 72, compactionAvailable: true, nativeCompactionCommand: 'host-compact-command', recommendation: 'compact_then_proceed' };
  const validBelow = { contextPercent: 40, compactionAvailable: true, nativeCompactionCommand: 'host-compact-command', recommendation: 'proceed' };

  await t.test('00464 AC1/AC2: missing answer records fail-open proceed in state.contextChecks', () => {
    const state = {};
    const res = ctx.runRunContextCheck({ state, config: enabledCfg, checkpoint: 'run-entry', step: 1, answer: null, missing: true, at: '2026-12-27T00:00:00.000Z' });
    assert.equal(res.action, 'proceed');
    assert.equal(res.entry.validation, 'missing');
    assert.equal(res.entry.reason, 'missing-answer');
    assert.equal(state.contextChecks.length, 1);
    assert.equal(state.contextChecks[0].action, 'proceed');
  });

  await t.test('00464 AC1/NS1: malformed answer proceeds and never blocks advance', () => {
    const state = {};
    const badField = ctx.runRunContextCheck({ state, config: enabledCfg, checkpoint: 'run-entry', step: 1, answer: { contextPercent: 'high', compactionAvailable: true, nativeCompactionCommand: 'host-compact-command', recommendation: 'proceed', extra: 1 }, at: '2026-12-27T00:00:00.000Z' });
    assert.equal(badField.action, 'proceed', 'malformed answer must fail open');
    assert.equal(badField.entry.validation, 'malformed');
    assert.equal(badField.entry.reason, 'malformed-answer');
    const loaded = ctx.loadHostAnswer('{not-json', '.');
    const badJson = ctx.runRunContextCheck({ state, config: enabledCfg, checkpoint: 'run-entry', step: 1, answer: loaded.raw, parseError: loaded.parseError, at: '2026-12-27T00:00:00.000Z' });
    assert.equal(badJson.action, 'proceed');
    assert.equal(badJson.entry.validation, 'malformed');
    assert.equal(state.contextChecks.filter((c) => c.action !== 'proceed').length, 0);
  });

  await t.test('00464 AC1: contradictory and unknown answers proceed fail-open', () => {
    const state = {};
    const contra = ctx.runRunContextCheck({ state, config: enabledCfg, checkpoint: 'run-entry', step: 1, answer: { contextPercent: 72, compactionAvailable: false, nativeCompactionCommand: 'host-compact-command', recommendation: 'compact_then_proceed' }, at: '2026-12-27T00:00:00.000Z' });
    assert.equal(contra.action, 'proceed');
    assert.equal(contra.entry.validation, 'contradictory');
    assert.equal(contra.entry.reason, 'contradictory-answer');
    const unknown = ctx.runRunContextCheck({ state, config: enabledCfg, checkpoint: 'run-entry', step: 1, answer: { contextPercent: null, compactionAvailable: false, nativeCompactionCommand: null, recommendation: 'unknown' }, at: '2026-12-27T00:00:00.000Z' });
    assert.equal(unknown.action, 'proceed');
    assert.equal(unknown.entry.reason, 'unknown-context');
  });

  await t.test('00464 AC1/AC2: above-threshold valid answer requests compaction and records state', () => {
    const state = {};
    const res = ctx.runRunContextCheck({ state, config: enabledCfg, checkpoint: 'run-entry', step: 1, answer: validAbove, at: '2026-12-27T00:00:00.000Z' });
    assert.equal(res.action, 'compact_requested');
    assert.equal(res.compactionRequested, true);
    assert.equal(state.contextChecks.length, 1);
    assert.equal(state.contextChecks[0].compactionRequested, true);
    assert.equal(state.contextChecks[0].nativeCompactionCommand, 'host-compact-command');
  });

  await t.test('00464 AC1: below-threshold valid answer proceeds without a request', () => {
    const state = {};
    const res = ctx.runRunContextCheck({ state, config: enabledCfg, checkpoint: 'run-entry', step: 1, answer: validBelow, at: '2026-12-27T00:00:00.000Z' });
    assert.equal(res.action, 'proceed');
    assert.equal(res.entry.reason, 'below-or-at-threshold');
    assert.equal(res.compactionRequested, false);
    assert.equal(state.contextChecks.length, 1);
  });

  await t.test('00464 AC1/AC2/NS3: duplicate crossing is suppressed once per crossing and re-arms after a drop', () => {
    const state = {};
    const first = ctx.runRunContextCheck({ state, config: enabledCfg, checkpoint: 'run-entry', step: 2, answer: validAbove, at: '2026-12-27T00:00:00.000Z' });
    const dup = ctx.runRunContextCheck({ state, config: enabledCfg, checkpoint: 'run-entry', step: 2, answer: validAbove, at: '2026-12-27T00:00:01.000Z' });
    assert.equal(first.compactionRequested, true);
    assert.equal(dup.action, 'proceed');
    assert.equal(dup.entry.reason, 'already-compacted-this-crossing');
    assert.equal(dup.compactionRequested, false, 'a second request in the same crossing must fail');
    assert.equal(state.contextChecks.filter((c) => c.compactionRequested === true).length, 1);
    ctx.runRunContextCheck({ state, config: enabledCfg, checkpoint: 'run-entry', step: 2, answer: validBelow, at: '2026-12-27T00:00:02.000Z' });
    const rearmed = ctx.runRunContextCheck({ state, config: enabledCfg, checkpoint: 'run-entry', step: 2, answer: validAbove, at: '2026-12-27T00:00:03.000Z' });
    assert.equal(rearmed.compactionRequested, true, 'a drop to/below threshold re-arms a later crossing');
  });

  await t.test('00464 AC2: enabled batch check records manifest.contextChecks', () => {
    const batchRoot = setupRoot();
    try {
      const spec = writeSpec(batchRoot, '00001-alpha.md', '00001-alpha', 1);
      writeConfig(batchRoot, { contextCompaction: { enabled: true, thresholdPercent: 50, mode: 'contract' } });
      const code = queue.runBatch([spec], {
        root: batchRoot,
        noSync: true,
        contextAnswer: validAbove,
        _invoke: ({ runId }) => { writeRunnerState(batchRoot, runId); return 0; }
      });
      assert.equal(code, 0);
      const manifest = queue.loadManifest(queue.loadConfig(batchRoot));
      assert.equal(Array.isArray(manifest.contextChecks), true, 'manifest records the enabled check');
      assert.equal(manifest.contextChecks.length >= 1, true);
      assert.equal(manifest.contextChecks[0].compactionRequested, true);
    } finally {
      fs.rmSync(batchRoot, { recursive: true, force: true });
    }
  });

  await t.test('00464 AC1/AC2/NS2: disabled or absent config leaves state and manifest untouched', () => {
    assert.equal(ctx.isEnabled({}), false);
    assert.equal(ctx.isEnabled({ contextCompaction: { enabled: false, thresholdPercent: 50 } }), false);
    assert.deepEqual(ctx.resolveConfig({}).enabled, false);
    const batchRoot = setupRoot();
    try {
      const spec = writeSpec(batchRoot, '00001-alpha.md', '00001-alpha', 1);
      const code = queue.runBatch([spec], {
        root: batchRoot,
        noSync: true,
        contextAnswer: validAbove,
        _invoke: ({ runId }) => { writeRunnerState(batchRoot, runId); return 0; }
      });
      assert.equal(code, 0);
      const manifest = queue.loadManifest(queue.loadConfig(batchRoot));
      assert.equal(manifest.contextChecks, undefined, 'absent/disabled config must not write contextChecks');
    } finally {
      fs.rmSync(batchRoot, { recursive: true, force: true });
    }
  });

  await t.test('00464 AC3/NS4: 00216 study documents cite no retired test path', () => {
    const stale = ['tests/', 'sdw_00216', '_context_compaction.test.cjs'].join('');
    const repoRoot = path.join(__dirname, '..');
    for (const rel of ['docs/00216-context-compaction-feasibility.md', 'docs/00216-context-compaction-go-no-go-draft.md']) {
      const text = fs.readFileSync(path.join(repoRoot, rel), 'utf8');
      assert.equal(text.includes(stale), false, `${rel} must not cite the retired test path`);
    }
    assert.equal(fs.existsSync(path.join(repoRoot, 'tests', 'sdw_batch.test.cjs')), true);
  });

  // 00538 (US-538): durable scm-created receipt resolution precedence.
  // Subtests stay inside this existing async (t) top-level test() to honor
  // the 00434 corpus ceiling (1,938 top-level test calls, 87 files).
  const cleanupCore = require('../skills/sdw-cleanup/scripts/cleanup_core.cjs');
  const specCreator = require('../skills/sdw-spec/scripts/spec_creator.cjs');
  const { canonicalSpec } = require('./fixtures/canonical_spec.cjs');
  const { scanProject, buildPlan } = cleanupCore;

  const runCleanupGit = (cwd, args) => {
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    delete env.GIT_DIR;
    delete env.GIT_WORK_TREE;
    delete env.GIT_INDEX_FILE;
    const res = spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', env });
    if (res.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${res.stderr || res.stdout}`);
    return res.stdout;
  };
  const writeCleanupJson = (abs, data) => {
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, `${JSON.stringify(data, null, 2)}\n`);
  };
  const makeReceiptRepo = (rows) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cleanup-00538-'));
    runCleanupGit(root, ['init', '-b', 'develop']);
    runCleanupGit(root, ['config', 'user.email', 'test@example.com']);
    runCleanupGit(root, ['config', 'user.name', 'Test User']);
    const specsDir = path.join(root, '.sdw', 'specs');
    fs.mkdirSync(specsDir, { recursive: true });
    const lines = [
      '# Specification Index',
      '',
      '| Prefix | Slug | Title | Status | Source | Spec Date | Validation | Archival Date |',
      '|---|---|---|---|---|---|---|---|',
      ...rows.map((r) => `| ${r.prefix} | ${r.slug} | ${r.title} | ${r.status} | ${r.source || 'github'} | 2026-12-29 | PASS | - |`),
      ''
    ];
    fs.writeFileSync(path.join(specsDir, 'index.specs.md'), lines.join('\n'), 'utf8');
    fs.writeFileSync(path.join(root, 'README.md'), '00538 fixture\n');
    runCleanupGit(root, ['add', '.sdw/specs/index.specs.md', 'README.md']);
    runCleanupGit(root, ['commit', '-m', 'init 00538 fixture']);
    return { root, cleanup() { fs.rmSync(root, { recursive: true, force: true }); } };
  };
  const baseRows = () => [
    { prefix: '00800', slug: '00800-done', title: 'Completed Alpha', status: 'completed', source: 'github' },
    { prefix: '00802', slug: '00802-pend', title: 'Pending Beta', status: 'pending', source: 'github' },
    { prefix: '00803', slug: '00803-arch', title: 'Archived Gamma', status: 'archived', source: 'ado' },
    { prefix: '00804', slug: '00804-blocked', title: 'Blocked Delta', status: 'completed', source: 'github' },
    { prefix: '00805', slug: '00805-dup-a', title: 'Duplicate Title', status: 'completed', source: 'github' },
    { prefix: '00806', slug: '00806-dup-b', title: 'Duplicate Title', status: 'completed', source: 'github' }
  ];
  const receiptRel = (name) => `.sdw/state/scm-created/${name}.json`;
  const receiptAbs = (root, name) => path.join(root, receiptRel(name));
  const entryOf = (scan, rel) => scan.entries.find((e) => e.path === rel) || null;

  await t.test('00538 AC1/NS1: an existing pending direct specSlug stays authoritative over provider/id and title', () => {
    const repo = makeReceiptRepo(baseRows());
    try {
      const rel = receiptRel('ns1-pending-direct');
      const abs = receiptAbs(repo.root, 'ns1-pending-direct');
      writeCleanupJson(abs, {
        specSlug: '00802-pend',
        provider: 'github',
        id: 800,
        title: 'Completed Alpha'
      });
      const before = fs.readFileSync(abs, 'utf8');
      const scan = scanProject(repo.root);
      const entry = entryOf(scan, rel);
      assert.equal(entry.category, 'keep', 'existing pending direct slug must never become disposable');
      assert.match(entry.evidence, /\(receipt slug 00802-pend\)/, 'direct slug is the resolution source');
      assert.match(entry.evidence, /status=pending for 00802-pend/, 'pending registry status blocks deletion');
      assert.equal(scan.disposablePaths.includes(rel), false);
      assert.equal(buildPlan(scan, 'plan-ns1').disposablePaths.includes(rel), false);
      assert.equal(fs.readFileSync(abs, 'utf8'), before, 'receipts are read-only during classification');
    } finally {
      repo.cleanup();
    }
  });

  await t.test('00538 AC1: an existing direct slug resolves without provider/id or title fallthrough', () => {
    const repo = makeReceiptRepo(baseRows());
    try {
      const rel = receiptRel('ac1-direct-slug');
      writeCleanupJson(receiptAbs(repo.root, 'ac1-direct-slug'), {
        slug: '00800-done',
        provider: 'github',
        id: 802,
        itemTitle: 'Pending Beta'
      });
      const scan = scanProject(repo.root);
      const entry = entryOf(scan, rel);
      assert.equal(entry.category, 'disposable');
      assert.match(entry.evidence, /\(receipt slug 00800-done\)/, 'existing direct slug is authoritative');
      assert.match(entry.evidence, /status=completed for 00800-done/);
      assert.equal(entry.evidence.includes('receipt (github, 802)'), false, 'provider/id must not run');
      assert.equal(entry.evidence.includes('(receipt title)'), false, 'title fallback must not run');
    } finally {
      repo.cleanup();
    }
  });

  await t.test('00538 AC2: missing direct slug falls through to a unique numeric (provider, id) row', () => {
    const repo = makeReceiptRepo(baseRows());
    try {
      const cases = [
        { name: 'ac2-github-int', rec: { specSlug: '00999-missing', provider: 'github', id: 800 }, slug: '00800-done', status: 'completed', via: '(receipt (github, 800))' },
        { name: 'ac2-ado-archived', rec: { slug: '00999-missing', provider: 'ado', id: 803, itemTitle: 'Pending Beta' }, slug: '00803-arch', status: 'archived', via: '(receipt (ado, 803))' },
        { name: 'ac2-numeric-string', rec: { specSlug: '00999-missing', provider: 'GITHUB', id: '800' }, slug: '00800-done', status: 'completed', via: '(receipt (github, 800))' }
      ];
      for (const c of cases) {
        const abs = receiptAbs(repo.root, c.name);
        writeCleanupJson(abs, c.rec);
        const before = fs.readFileSync(abs, 'utf8');
        const scan = scanProject(repo.root);
        const entry = entryOf(scan, receiptRel(c.name));
        assert.equal(entry.category, 'disposable', `${c.name}: unique (provider, id) must resolve`);
        assert.equal(entry.evidence.includes(c.via), true, `${c.name}: evidence must cite exact fallback ${c.via}`);
        assert.match(entry.evidence, new RegExp(`status=${c.status} for ${c.slug}`), `${c.name}: registry status must be cited`);
        assert.match(entry.reason, new RegExp(`${c.status} specification ${c.slug}`), `${c.name}: reason must cite the resolved row`);
        assert.equal(fs.readFileSync(abs, 'utf8'), before, `${c.name}: classification must not mutate the receipt`);
      }
    } finally {
      repo.cleanup();
    }
  });

  await t.test('00538 AC2/NS2: missing direct slug with pending (provider, id) row classifies keep', () => {
    const repo = makeReceiptRepo(baseRows());
    try {
      const rel = receiptRel('ns2-pending-fallback');
      writeCleanupJson(receiptAbs(repo.root, 'ns2-pending-fallback'), {
        specSlug: '00999-missing',
        provider: 'github',
        id: 802,
        title: 'Completed Alpha'
      });
      const scan = scanProject(repo.root);
      const entry = entryOf(scan, rel);
      assert.equal(entry.category, 'keep');
      assert.match(entry.evidence, /\(receipt \(github, 802\)\)/, 'fallback resolution is cited');
      assert.match(entry.evidence, /status=pending for 00802-pend/, 'pending registry status blocks deletion');
      assert.equal(scan.disposablePaths.includes(rel), false);
      assert.equal(buildPlan(scan, 'plan-ns2').disposablePaths.includes(rel), false);
    } finally {
      repo.cleanup();
    }
  });

  await t.test('00538 AC3: missing direct slug with zero (provider, id) matches falls back to unique case-insensitive title/itemTitle', () => {
    const repo = makeReceiptRepo(baseRows());
    try {
      const cases = [
        { name: 'ac3-title-case', rec: { specSlug: '00999-missing', provider: 'github', id: 99999, title: 'completed alpha' }, slug: '00800-done', status: 'completed' },
        { name: 'ac3-itemtitle-no-id', rec: { slug: '00999-missing', itemTitle: 'ARCHIVED GAMMA' }, slug: '00803-arch', status: 'archived' }
      ];
      for (const c of cases) {
        writeCleanupJson(receiptAbs(repo.root, c.name), c.rec);
      }
      const scan = scanProject(repo.root);
      for (const c of cases) {
        const entry = entryOf(scan, receiptRel(c.name));
        assert.equal(entry.category, 'disposable', `${c.name}: unique title fallback must resolve`);
        assert.equal(entry.evidence.includes('(receipt title)'), true, `${c.name}: evidence must cite receipt title`);
        assert.match(entry.evidence, new RegExp(`status=${c.status} for ${c.slug}`), `${c.name}: registry status must be cited`);
      }
    } finally {
      repo.cleanup();
    }
  });

  await t.test('00538 AC3/NS3: missing direct slug fallback into a run-blocked completed spec classifies keep', () => {
    const repo = makeReceiptRepo(baseRows());
    try {
      writeCleanupJson(path.join(repo.root, '.sdw', 'state', '00804-blocked', 'run-rerun-1.state.json'), {
        runId: 'run-rerun-1',
        status: 'running',
        specSlug: '00804-blocked'
      });
      const cases = [
        { name: 'ns3-blocked-provider', rec: { specSlug: '00999-missing', provider: 'github', id: 804 }, via: '(receipt (github, 804))' },
        { name: 'ns3-blocked-title', rec: { slug: '00999-missing', title: 'Blocked Delta' }, via: '(receipt title)' }
      ];
      for (const c of cases) writeCleanupJson(receiptAbs(repo.root, c.name), c.rec);
      const scan = scanProject(repo.root);
      const plan = buildPlan(scan, 'plan-ns3');
      for (const c of cases) {
        const rel = receiptRel(c.name);
        const entry = entryOf(scan, rel);
        assert.equal(entry.category, 'keep', `${c.name}: non-terminal run state blocks deletion`);
        assert.equal(entry.evidence.includes(c.via), true, `${c.name}: resolvedVia must be cited`);
        assert.match(entry.evidence, /blocked by non-terminal run state/);
        assert.equal(scan.disposablePaths.includes(rel), false);
        assert.equal(plan.disposablePaths.includes(rel), false);
      }
    } finally {
      repo.cleanup();
    }
  });

  await t.test('00538 AC3/NS4: ambiguous (provider, id) stops immediately without title fallthrough', () => {
    const repo = makeReceiptRepo([
      { prefix: '00800', slug: '00800-done', title: 'Alpha Done', status: 'completed', source: 'github' },
      { prefix: '00800', slug: '00800-alt', title: 'Unique Fallback Title', status: 'completed', source: 'github' }
    ]);
    try {
      const rel = receiptRel('ns4-ambiguous-id');
      writeCleanupJson(receiptAbs(repo.root, 'ns4-ambiguous-id'), {
        specSlug: '00999-missing',
        provider: 'github',
        id: 800,
        title: 'Unique Fallback Title'
      });
      const scan = scanProject(repo.root);
      const entry = entryOf(scan, rel);
      assert.equal(entry.category, 'keep', 'ambiguous provider/id must classify keep, never warn or disposable');
      assert.equal(entry.reason.includes('receipt title'), false, 'must stop before title fallback');
      assert.equal(entry.evidence.includes('(receipt title)'), false, 'must stop before title fallback');
      assert.equal(scan.disposablePaths.includes(rel), false);
      assert.equal(buildPlan(scan, 'plan-ns4').disposablePaths.includes(rel), false);
    } finally {
      repo.cleanup();
    }
  });

  await t.test('00538 AC3/NS5: missing direct slug with unmatched or ambiguous fallback classifies keep', () => {
    const repo = makeReceiptRepo(baseRows());
    try {
      const cases = [
        { name: 'ns5-no-title-match', rec: { specSlug: '00999-missing', provider: 'github', id: 99999, title: 'No Such Title' } },
        { name: 'ns5-no-title', rec: { specSlug: '00999-missing', provider: 'github', id: 99999 } },
        { name: 'ns5-ambiguous-title', rec: { specSlug: '00999-missing', provider: 'github', id: 99999, itemTitle: 'Duplicate Title' } }
      ];
      for (const c of cases) writeCleanupJson(receiptAbs(repo.root, c.name), c.rec);
      fs.mkdirSync(path.dirname(receiptAbs(repo.root, 'ns5-corrupt')), { recursive: true });
      fs.writeFileSync(receiptAbs(repo.root, 'ns5-corrupt'), '{invalid\n');
      const scan = scanProject(repo.root);
      const plan = buildPlan(scan, 'plan-ns5');
      for (const name of [...cases.map((c) => c.name), 'ns5-corrupt']) {
        const rel = receiptRel(name);
        const entry = entryOf(scan, rel);
        assert.equal(entry.category, 'keep', `${name}: exact fallback value must be keep`);
        assert.equal(scan.disposablePaths.includes(rel), false);
        assert.equal(plan.disposablePaths.includes(rel), false);
      }
    } finally {
      repo.cleanup();
    }
  });

  await t.test('00538 INV1/INV4: producer-written no-slug receipt and stale-slug update classify deterministically read-only', async () => {
    const repo = makeReceiptRepo([
      { prefix: '00800', slug: '00800-done', title: 'Completed Alpha', status: 'completed', source: 'github' }
    ]);
    try {
      const body = canonicalSpec({ source: 'github', title: 'Completed Alpha', slug: '00800-done', type: 'bugfix' });
      const created = await specCreator.createRemoteIssue({
        root: repo.root,
        title: 'Completed Alpha',
        body,
        provider: 'github',
        scmProvider: {
          async createWorkItem(options) {
            return { id: '800', title: options.title, url: 'https://github.com/org/repo/issues/800', state: 'closed' };
          }
        }
      });
      assert.equal(created.id, '800');
      const dir = path.join(repo.root, '.sdw', 'state', 'scm-created');
      const files = fs.readdirSync(dir).filter((n) => n.endsWith('.json'));
      assert.equal(files.length, 1, 'producer writes one sha256 receipt');
      const abs = path.join(dir, files[0]);
      const rel = `.sdw/state/scm-created/${files[0]}`;
      const rec = JSON.parse(fs.readFileSync(abs, 'utf8'));
      for (const field of ['provider', 'id', 'title', 'itemTitle', 'body', 'status', 'url', 'state', 'createdAt']) {
        assert.ok(rec[field] !== undefined, `producer receipt carries ${field}`);
      }
      assert.equal(rec.specSlug, undefined, 'v2 producer receipts omit specSlug');
      assert.equal(rec.slug, undefined, 'v2 producer receipts omit slug');

      const before = fs.readFileSync(abs, 'utf8');
      const first = scanProject(repo.root);
      const firstEntry = entryOf(first, rel);
      assert.equal(firstEntry.category, 'disposable');
      assert.equal(firstEntry.evidence.includes('(receipt (github, 800))'), true);
      assert.match(firstEntry.evidence, /status=completed for 00800-done/);
      assert.equal(fs.readFileSync(abs, 'utf8'), before, 'classifier reads receipts read-only');

      // Legacy/stale direct slug added to an existing receipt must not strand it as keep.
      writeCleanupJson(abs, { ...rec, specSlug: '00999-missing' });
      const staleBytes = fs.readFileSync(abs, 'utf8');
      const second = scanProject(repo.root);
      const secondEntry = entryOf(second, rel);
      assert.equal(secondEntry.category, 'disposable', 'stale missing direct slug falls through to provider/id');
      assert.equal(secondEntry.evidence.includes('(receipt (github, 800))'), true);
      assert.equal(secondEntry.evidence, firstEntry.evidence, 'resolution evidence stays identical');
      assert.equal(fs.readFileSync(abs, 'utf8'), staleBytes, 'stale receipt is never migrated or rewritten');
      assert.equal(JSON.stringify(second), JSON.stringify(scanProject(repo.root)), 'repeated scans are byte-identical');
      const paths = second.entries.map((e) => e.path);
      assert.deepEqual(paths, [...paths].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)), 'entries are sorted by POSIX path');
    } finally {
      repo.cleanup();
    }
  });

  await t.test('00538 INV3: strict precedence (direct slug, provider/id, title) is timestamp-independent', () => {
    const repo = makeReceiptRepo(baseRows());
    try {
      const rel1 = receiptRel('inv3-direct');
      const rel2 = receiptRel('inv3-provider');
      const rel3 = receiptRel('inv3-title');
      writeCleanupJson(receiptAbs(repo.root, 'inv3-direct'), {
        specSlug: '00802-pend', provider: 'github', id: 800, title: 'Completed Alpha'
      });
      writeCleanupJson(receiptAbs(repo.root, 'inv3-provider'), {
        slug: '00999-missing', provider: 'github', id: 800, itemTitle: 'Pending Beta'
      });
      const titleAbs = receiptAbs(repo.root, 'inv3-title');
      writeCleanupJson(titleAbs, {
        specSlug: '00999-missing', provider: 'github', id: 99999, itemTitle: 'Completed Alpha'
      });
      fs.utimesSync(titleAbs, new Date('2000-01-01T00:00:00Z'), new Date('2000-01-01T00:00:00Z'));

      const scan = scanProject(repo.root);
      assert.equal(entryOf(scan, rel1).category, 'keep', 'precedence 1: existing direct slug wins');
      assert.match(entryOf(scan, rel1).evidence, /\(receipt slug 00802-pend\)/);
      assert.equal(entryOf(scan, rel2).category, 'disposable', 'precedence 2: provider/id wins over conflicting title');
      assert.equal(entryOf(scan, rel2).evidence.includes('(receipt (github, 800))'), true);
      assert.equal(entryOf(scan, rel2).evidence.includes('(receipt title)'), false);
      assert.equal(entryOf(scan, rel3).category, 'disposable', 'precedence 3: title only when provider/id has zero matches');
      assert.equal(entryOf(scan, rel3).evidence.includes('(receipt title)'), true);
      assert.equal(JSON.stringify(scan), JSON.stringify(scanProject(repo.root)), 'old mtime produces byte-identical scan JSON');
      const paths = scan.entries.map((e) => e.path);
      assert.deepEqual(paths, [...paths].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)), 'entries sorted by POSIX path');
    } finally {
      repo.cleanup();
    }
  });

  await t.test('00538 INV5: pending retry lacking an id, blocked fallback, terminal unblock, and failure after success', () => {
    const repo = makeReceiptRepo(baseRows());
    try {
      const abs = receiptAbs(repo.root, 'inv5-sequence');
      const rel = receiptRel('inv5-sequence');
      const stateAbs = path.join(repo.root, '.sdw', 'state', '00804-blocked', 'run-rerun-1.state.json');

      // Attempt 1: pending retry lacking id, stale direct slug, unmatched title.
      writeCleanupJson(abs, { specSlug: '00999-missing', provider: 'github', status: 'pending', title: 'Unresolved Retry Title' });
      let entry = entryOf(scanProject(repo.root), rel);
      assert.equal(entry.category, 'keep', 'pending retry lacking id with no fallback match stays keep');

      // Attempt 2: distinct error, provider/id now resolves to a pending registry row.
      writeCleanupJson(abs, { specSlug: '00999-missing', provider: 'github', id: 802, status: 'pending' });
      entry = entryOf(scanProject(repo.root), rel);
      assert.equal(entry.category, 'keep');
      assert.match(entry.evidence, /\(receipt \(github, 802\)\)/);
      assert.match(entry.evidence, /status=pending for 00802-pend/);

      // Attempt 3: completed row with an active non-terminal re-run in blockingSlugs.
      writeCleanupJson(stateAbs, { runId: 'run-rerun-1', status: 'running', specSlug: '00804-blocked' });
      writeCleanupJson(abs, { specSlug: '00999-missing', provider: 'github', id: 804 });
      entry = entryOf(scanProject(repo.root), rel);
      assert.equal(entry.category, 'keep');
      assert.match(entry.evidence, /blocked by non-terminal run state/);

      // Attempt 4: unblocked terminal evidence permits disposable.
      writeCleanupJson(stateAbs, { runId: 'run-rerun-1', status: 'completed', specSlug: '00804-blocked' });
      let scan = scanProject(repo.root);
      entry = entryOf(scan, rel);
      assert.equal(entry.category, 'disposable');
      assert.equal(entry.evidence.includes('(receipt (github, 804))'), true);
      assert.equal(scan.disposablePaths.includes(rel), true);

      // Attempt 5: failure after success fails safe to keep with no deletion proposed.
      fs.writeFileSync(abs, '{corrupt-after-success\n');
      const corruptBytes = fs.readFileSync(abs, 'utf8');
      scan = scanProject(repo.root);
      entry = entryOf(scan, rel);
      assert.equal(entry.category, 'keep');
      assert.equal(scan.disposablePaths.includes(rel), false);
      assert.equal(buildPlan(scan, 'plan-inv5').disposablePaths.includes(rel), false);
      assert.equal(fs.readFileSync(abs, 'utf8'), corruptBytes);
    } finally {
      repo.cleanup();
    }
  });

  // Task 2 (workflows & integration): AC4/AC5 plus NS1-NS5 and INV2/INV5 via
  // the sdw_cleanup CLI and plan/apply deletion gate. Subtests stay inside
  // this existing async (t) top-level test() for the 00434 corpus ceiling.
  const cleanupCli = path.join(__dirname, '..', 'skills', 'sdw-cleanup', 'scripts', 'sdw_cleanup.cjs');
  const runCleanupCli = (root, args) => {
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    delete env.GIT_DIR;
    delete env.GIT_WORK_TREE;
    delete env.GIT_INDEX_FILE;
    return spawnSync(process.execPath, [cleanupCli, ...args, '--root', root], { encoding: 'utf8', env });
  };

  await t.test('00538 AC4/INV2: sdw_cleanup scan --json and confirmed clean delete resolved terminal receipts with cited evidence', () => {
    const repo = makeReceiptRepo(baseRows());
    try {
      const providerRel = receiptRel('inv2-provider-done');
      const titleRel = receiptRel('inv2-title-arch');
      const keepRel = receiptRel('inv2-ns1-keep');
      writeCleanupJson(receiptAbs(repo.root, 'inv2-provider-done'), {
        specSlug: '00999-missing', provider: 'github', id: 800
      });
      writeCleanupJson(receiptAbs(repo.root, 'inv2-title-arch'), {
        slug: '00999-missing', itemTitle: 'ARCHIVED GAMMA'
      });
      writeCleanupJson(receiptAbs(repo.root, 'inv2-ns1-keep'), {
        specSlug: '00802-pend', provider: 'github', id: 800, title: 'Completed Alpha'
      });
      const keepBefore = fs.readFileSync(receiptAbs(repo.root, 'inv2-ns1-keep'), 'utf8');

      const scanRes = runCleanupCli(repo.root, ['scan', '--json']);
      assert.equal(scanRes.status, 0, scanRes.stderr);
      const scan = JSON.parse(scanRes.stdout);
      assert.deepEqual(scan.disposablePaths, [providerRel, titleRel], 'only uniquely resolved terminal receipts are disposable');
      assert.equal(scanRes.stdout, runCleanupCli(repo.root, ['scan', '--json']).stdout, 'scan --json is byte-identical across runs');
      const paths = scan.entries.map((e) => e.path);
      assert.deepEqual(paths, [...paths].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)), 'entries are sorted by POSIX path');

      const providerEntry = entryOf(scan, providerRel);
      assert.equal(providerEntry.category, 'disposable');
      assert.equal(providerEntry.evidence.includes('(receipt (github, 800))'), true, 'resolution path is cited');
      assert.match(providerEntry.evidence, /status=completed for 00800-done/, 'registry status is cited in evidence');
      assert.match(providerEntry.reason, /completed specification 00800-done/, 'registry status and row are cited in reason');
      assert.equal(providerEntry.action, 'delete after confirmed cleanup plan');

      const titleEntry = entryOf(scan, titleRel);
      assert.equal(titleEntry.category, 'disposable');
      assert.equal(titleEntry.evidence.includes('(receipt title)'), true, 'title fallback resolution is cited');
      assert.match(titleEntry.evidence, /status=archived for 00803-arch/);
      assert.match(titleEntry.reason, /archived specification 00803-arch/);
      assert.equal(entryOf(scan, keepRel).category, 'keep', 'NS1: existing pending direct slug stays keep');

      const planId = 'plan-00538-inv2';
      const writeRes = runCleanupCli(repo.root, ['clean', '--plan', planId, '--json']);
      assert.equal(writeRes.status, 0, writeRes.stderr);
      const plan = JSON.parse(fs.readFileSync(path.join(repo.root, '.sdw', 'state', 'cleanup-plans', `${planId}.json`), 'utf8'));
      assert.deepEqual(plan.disposablePaths, [providerRel, titleRel], 'plan proposes only resolved terminal receipts');
      for (const [rel, pattern] of [
        [providerRel, /status=completed for 00800-done/],
        [titleRel, /status=archived for 00803-arch/]
      ]) {
        const entry = plan.entries.find((e) => e.path === rel);
        assert.match(entry.reason, /(completed|archived) specification /);
        assert.match(entry.evidence, pattern, `${rel}: plan artifact cites registry status`);
      }
      const applyRes = runCleanupCli(repo.root, ['clean', '--plan', planId, '--yes']);
      assert.equal(applyRes.status, 0, applyRes.stderr);
      assert.equal(fs.existsSync(receiptAbs(repo.root, 'inv2-provider-done')), false);
      assert.equal(fs.existsSync(receiptAbs(repo.root, 'inv2-title-arch')), false);
      assert.equal(fs.readFileSync(receiptAbs(repo.root, 'inv2-ns1-keep'), 'utf8'), keepBefore, 'keep receipt stays byte-identical');
      const after = JSON.parse(runCleanupCli(repo.root, ['scan', '--json']).stdout);
      assert.equal(after.disposablePaths.includes(keepRel), false, 'keep receipt is never proposed after apply');
    } finally {
      repo.cleanup();
    }
  });

  await t.test('00538 AC5/NS1-NS5/INV2: non-terminal, blocked, ambiguous, and unresolved receipts classify keep with no deletion proposed', () => {
    const repo = makeReceiptRepo([
      ...baseRows(),
      { prefix: '00800', slug: '00800-ambiguous', title: 'Ambiguous Provider Sibling', status: 'completed', source: 'github' },
      { prefix: '00807', slug: '00807-title', title: 'Unique Fallback Title', status: 'completed', source: 'github' }
    ]);
    try {
      writeCleanupJson(path.join(repo.root, '.sdw', 'state', '00804-blocked', 'run-rerun-1.state.json'), {
        runId: 'run-rerun-1', status: 'running', specSlug: '00804-blocked'
      });
      const cases = [
        { name: 'ns1-pending-direct', rec: { specSlug: '00802-pend', provider: 'github', id: 800, title: 'Completed Alpha' } },
        { name: 'ns2-pending-fallback', rec: { specSlug: '00999-missing', provider: 'github', id: 802, title: 'Completed Alpha' } },
        { name: 'ns3-blocked-provider', rec: { specSlug: '00999-missing', provider: 'github', id: 804 } },
        { name: 'ns3-blocked-title', rec: { slug: '00999-missing', title: 'Blocked Delta' } },
        { name: 'ns4-ambiguous-provider', rec: { specSlug: '00999-missing', provider: 'github', id: 800, title: 'Unique Fallback Title' } },
        { name: 'ns5-ambiguous-title', rec: { specSlug: '00999-missing', provider: 'github', id: 99999, itemTitle: 'Duplicate Title' } },
        { name: 'ns5-no-title', rec: { specSlug: '00999-missing', provider: 'github', id: 99999 } },
        { name: 'ns5-unmatched-title', rec: { specSlug: '00999-missing', provider: 'github', id: 99999, title: 'No Such Title' } }
      ];
      for (const c of cases) writeCleanupJson(receiptAbs(repo.root, c.name), c.rec);
      const disposableName = 'ac4-ado-archived';
      writeCleanupJson(receiptAbs(repo.root, disposableName), {
        slug: '00999-missing', provider: 'ado', id: 803
      });
      const before = new Map([...cases.map((c) => c.name), disposableName]
        .map((name) => [name, fs.readFileSync(receiptAbs(repo.root, name), 'utf8')]));

      const scan = scanProject(repo.root);
      const plan = buildPlan(scan, 'plan-00538-ac5');
      assert.deepEqual(plan.disposablePaths, [receiptRel(disposableName)], 'only the uniquely resolved archived receipt is proposed');
      assert.equal(entryOf(scan, receiptRel(disposableName)).category, 'disposable');
      assert.match(entryOf(scan, receiptRel(disposableName)).evidence, /\(receipt \(ado, 803\)\)/);
      assert.match(entryOf(scan, receiptRel(disposableName)).evidence, /status=archived for 00803-arch/);
      for (const c of cases) {
        const rel = receiptRel(c.name);
        const entry = entryOf(scan, rel);
        assert.equal(entry.category, 'keep', `${c.name}: exact fallback value is keep`);
        assert.equal(plan.disposablePaths.includes(rel), false, `${c.name}: no deletion proposed`);
        assert.equal(plan.reportOnlyPaths.includes(rel), true, `${c.name}: report-only evidence only`);
      }
      const ns4 = entryOf(scan, receiptRel('ns4-ambiguous-provider'));
      assert.match(ns4.evidence, /ambiguous across 2 registry rows/, 'NS4 stops at ambiguous (provider, id)');
      assert.equal(ns4.evidence.includes('(receipt title)'), false, 'NS4 never falls through to unique title');
      assert.equal(ns4.reason.includes('receipt title'), false);
      assert.match(entryOf(scan, receiptRel('ns3-blocked-provider')).evidence, /blocked by non-terminal run state/);

      const applied = cleanupCore.applyPlan(plan, { yes: true, planId: plan.planId }, { root: repo.root });
      assert.deepEqual(applied.deleted, [receiptRel(disposableName)], 'apply deletes only the resolved terminal receipt');
      for (const c of cases) {
        assert.equal(fs.readFileSync(receiptAbs(repo.root, c.name), 'utf8'), before.get(c.name), `${c.name}: untouched by apply`);
      }
      assert.throws(
        () => cleanupCore.applyPlan(plan, { yes: true, planId: plan.planId }, { root: repo.root, paths: [receiptRel('ns1-pending-direct')] }),
        /only disposable entries can be deleted/,
        'deletion gate refuses targeted deletion of a keep receipt'
      );
    } finally {
      repo.cleanup();
    }
  });

  await t.test('00538 AC4/AC5/INV5: registry change between writePlan and applyPlan refuses stale apply until terminal unblocked evidence holds', () => {
    const repo = makeReceiptRepo(baseRows());
    try {
      const indexAbs = path.join(repo.root, '.sdw', 'specs', 'index.specs.md');
      const indexOriginal = fs.readFileSync(indexAbs, 'utf8');
      const setBlockedStatus = (status) => {
        fs.writeFileSync(indexAbs, indexOriginal.replace(
          '| 00804 | 00804-blocked | Blocked Delta | completed |',
          `| 00804 | 00804-blocked | Blocked Delta | ${status} |`
        ), 'utf8');
      };
      const stateAbs = path.join(repo.root, '.sdw', 'state', '00804-blocked', 'run-rerun-1.state.json');
      const abs = receiptAbs(repo.root, 'inv5-revalidate');
      const rel = receiptRel('inv5-revalidate');
      const dirs = cleanupCore.resolveProjectDirs(repo.root);
      const writeReceipt = () => writeCleanupJson(abs, {
        specSlug: '00999-missing', provider: 'github', id: 804
      });

      // Attempt 1: resolved completed row with no blocking run state disposes through a confirmed plan.
      writeReceipt();
      let scan = scanProject(repo.root);
      let entry = entryOf(scan, rel);
      assert.equal(entry.category, 'disposable');
      assert.equal(entry.evidence.includes('(receipt (github, 804))'), true);
      assert.match(entry.evidence, /status=completed for 00804-blocked/);
      let plan = cleanupCore.writePlan(cleanupCore.buildPlan(scan, 'plan-00538-revalidate-1'), dirs.stateDir);
      let applied = cleanupCore.applyPlan(plan, { yes: true, planId: plan.planId }, { root: repo.root });
      assert.deepEqual(applied.deleted, [rel], 'confirmed plan deletes the resolved terminal receipt');
      assert.equal(fs.existsSync(abs), false);

      // Attempt 2: failure after success, registry row changes to pending between writePlan and applyPlan.
      writeReceipt();
      scan = scanProject(repo.root);
      plan = cleanupCore.writePlan(cleanupCore.buildPlan(scan, 'plan-00538-revalidate-2'), dirs.stateDir);
      setBlockedStatus('pending');
      const pendingScan = scanProject(repo.root);
      entry = entryOf(pendingScan, rel);
      assert.equal(entry.category, 'keep', 'changed registry row classifies keep');
      assert.match(entry.evidence, /\(receipt \(github, 804\)\)/);
      assert.match(entry.evidence, /status=pending for 00804-blocked/);
      assert.equal(buildPlan(pendingScan, 'plan-00538-revalidate-fresh').disposablePaths.includes(rel), false);
      const changedBytes = fs.readFileSync(abs, 'utf8');
      assert.throws(
        () => cleanupCore.applyPlan(plan, { yes: true, planId: plan.planId }, { root: repo.root }),
        /is now keep .*stale/,
        'stale plan refuses deletion after registry status changed'
      );
      assert.equal(fs.readFileSync(abs, 'utf8'), changedBytes, 'receipt stays byte-identical on stale apply');

      // Attempt 3: distinct error, terminal row gains an active non-terminal re-run.
      setBlockedStatus('completed');
      writeCleanupJson(stateAbs, { runId: 'run-rerun-1', status: 'running', specSlug: '00804-blocked' });
      scan = scanProject(repo.root);
      entry = entryOf(scan, rel);
      assert.equal(entry.category, 'keep', 'non-terminal re-run blocks deletion');
      assert.match(entry.evidence, /blocked by non-terminal run state/);
      assert.throws(
        () => cleanupCore.applyPlan(plan, { yes: true, planId: plan.planId }, { root: repo.root }),
        /stale/,
        'stale plan still refuses while re-run is non-terminal'
      );
      assert.equal(fs.readFileSync(abs, 'utf8'), changedBytes);

      // Attempt 4: run state turns terminal and unblocked evidence permits a fresh confirmed plan.
      writeCleanupJson(stateAbs, { runId: 'run-rerun-1', status: 'completed', specSlug: '00804-blocked' });
      scan = scanProject(repo.root);
      entry = entryOf(scan, rel);
      assert.equal(entry.category, 'disposable');
      assert.equal(entry.evidence.includes('(receipt (github, 804))'), true);
      plan = cleanupCore.writePlan(cleanupCore.buildPlan(scan, 'plan-00538-revalidate-final'), dirs.stateDir);
      applied = cleanupCore.applyPlan(plan, { yes: true, planId: plan.planId }, { root: repo.root });
      assert.equal(applied.deleted.includes(rel), true, 'fresh plan deletes the receipt once terminal unblocked evidence holds');
      assert.equal(fs.existsSync(abs), false);
    } finally {
      repo.cleanup();
    }
  });

  await t.test('00538 AC6/NS6/INV1/INV4: no-slug unresolvable/ambiguous receipts stay warn and unreadable JSON stays keep with byte-identical scan --json', () => {
    const repo = makeReceiptRepo([
      ...baseRows(),
      { prefix: '00800', slug: '00800-alt', title: 'Unique Fallback Title', status: 'completed', source: 'github' }
    ]);
    try {
      const cases = [
        {
          name: 'ns6-no-slug-unresolvable',
          content: { provider: 'github', id: 99999, title: 'No Such Title' },
          category: 'warn',
          reason: 'scm-created receipt has no resolvable specification reference',
          action: 'review manually; no deletion proposed'
        },
        {
          name: 'ns6-no-slug-ambiguous-id',
          content: { provider: 'github', id: 800, title: 'Unique Fallback Title' },
          category: 'warn',
          reason: 'scm-created receipt (github, 800) matches multiple specifications in the registry',
          evidence: /ambiguous across 2 registry rows/
        },
        {
          name: 'ns6-no-slug-ambiguous-title',
          content: { itemTitle: 'Duplicate Title' },
          category: 'warn',
          reason: 'scm-created receipt title matches multiple specifications in the registry',
          evidence: /title is ambiguous across 2 registry rows/
        },
        {
          name: 'ns6-invalid-json',
          content: null,
          category: 'keep',
          reason: 'scm-created receipt is unreadable or invalid JSON',
          action: 'keep in place; no action proposed'
        }
      ];
      const before = new Map();
      for (const c of cases) {
        const abs = receiptAbs(repo.root, c.name);
        if (c.content) writeCleanupJson(abs, c.content);
        else fs.writeFileSync(abs, '{invalid\n');
        before.set(c.name, fs.readFileSync(abs, 'utf8'));
      }
      const controlRel = receiptRel('ns6-control-disposable');
      writeCleanupJson(receiptAbs(repo.root, 'ns6-control-disposable'), {
        specSlug: '00999-missing', provider: 'ado', id: 803
      });

      const first = runCleanupCli(repo.root, ['scan', '--json']);
      assert.equal(first.status, 0, first.stderr);
      const second = runCleanupCli(repo.root, ['scan', '--json']);
      assert.equal(second.status, 0, second.stderr);
      assert.equal(first.stdout, second.stdout, '00535 classifications stay byte-identical across scan --json runs');
      const scan = JSON.parse(first.stdout);
      assert.deepEqual(scan.disposablePaths, [controlRel], 'AC6 cases never become disposable');
      const control = entryOf(scan, controlRel);
      assert.equal(control.category, 'disposable');
      assert.equal(control.evidence.includes('(receipt (ado, 803))'), true);
      assert.match(control.evidence, /status=archived for 00803-arch/);
      assert.match(control.reason, /archived specification 00803-arch/);
      const paths = scan.entries.map((e) => e.path);
      assert.deepEqual(paths, [...paths].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)), 'entries stay sorted by POSIX path');

      const plan = buildPlan(scan, 'plan-00538-ns6');
      assert.deepEqual(plan.disposablePaths, [controlRel], 'no AC6 case is proposed for deletion');
      for (const c of cases) {
        const rel = receiptRel(c.name);
        const entry = entryOf(scan, rel);
        assert.equal(entry.category, c.category, `${c.name}: exact 00535 category is preserved`);
        assert.equal(entry.reason, c.reason, `${c.name}: exact 00535 reason is preserved`);
        assert.equal(plan.reportOnlyPaths.includes(rel), true, `${c.name}: report-only evidence only`);
        if (c.action) assert.equal(entry.action, c.action, `${c.name}: exact 00535 action is preserved`);
        if (c.evidence) assert.match(entry.evidence, c.evidence, `${c.name}: exact 00535 ambiguity evidence is preserved`);
        if (c.name === 'ns6-no-slug-ambiguous-id') {
          assert.equal(entry.evidence.includes('(receipt title)'), false, 'ambiguous provider/id must not fall through to title');
        }
        assert.equal(fs.readFileSync(receiptAbs(repo.root, c.name), 'utf8'), before.get(c.name), `${c.name}: receipt is read-only`);
      }
    } finally {
      repo.cleanup();
    }
  });

  await t.test('00538 AC6/NS6/INV2: escaping symlink under scm-created/ stays warn with byte-identical scan --json', () => {
    const repo = makeReceiptRepo(baseRows());
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cleanup-00538-outside-'));
    try {
      const outsideFile = path.join(outside, 'escape.json');
      const outsideBytes = '{"provider":"github","id":800}\n';
      fs.writeFileSync(outsideFile, outsideBytes);
      const linkRel = receiptRel('ns6-escape-symlink');
      const linkAbs = receiptAbs(repo.root, 'ns6-escape-symlink');
      fs.mkdirSync(path.dirname(linkAbs), { recursive: true });
      fs.symlinkSync(outsideFile, linkAbs);
      const noSlugRel = receiptRel('ns6-no-slug-unresolvable');
      writeCleanupJson(receiptAbs(repo.root, 'ns6-no-slug-unresolvable'), { provider: 'github', id: 99999 });
      const controlRel = receiptRel('ns6-control-done');
      writeCleanupJson(receiptAbs(repo.root, 'ns6-control-done'), {
        specSlug: '00999-missing', provider: 'github', id: 800
      });

      const first = runCleanupCli(repo.root, ['scan', '--json']);
      assert.equal(first.status, 0, first.stderr);
      const second = runCleanupCli(repo.root, ['scan', '--json']);
      assert.equal(second.status, 0, second.stderr);
      assert.equal(first.stdout, second.stdout, 'escaping symlink scan --json is byte-identical across runs');
      const scan = JSON.parse(first.stdout);
      const symlinkEntry = entryOf(scan, linkRel);
      assert.equal(symlinkEntry.category, 'warn', 'escaping symlink stays warn');
      assert.equal(symlinkEntry.reason, 'path resolves outside the project root through a symlink');
      assert.match(symlinkEntry.evidence, /symlink realpath resolves outside the project root \(confinement\)/);
      assert.equal(symlinkEntry.action, 'review manually; no deletion proposed');
      assert.equal(entryOf(scan, noSlugRel).category, 'warn');
      assert.equal(entryOf(scan, controlRel).category, 'disposable');
      assert.deepEqual(scan.disposablePaths, [controlRel]);
      const plan = buildPlan(scan, 'plan-00538-ns6-symlink');
      assert.equal(plan.reportOnlyPaths.includes(linkRel), true);
      assert.equal(plan.disposablePaths.includes(linkRel), false);
      assert.equal(fs.readFileSync(outsideFile, 'utf8'), outsideBytes, 'symlink target stays untouched');
      assert.equal(fs.lstatSync(linkAbs).isSymbolicLink(), true, 'symlink remains a symlink');
    } finally {
      repo.cleanup();
      fs.rmSync(outside, { recursive: true, force: true });
    }
  });

  await t.test('00538 AC7: cleanup_protocol.md documents direct-slug precedence and missing-slug fallthrough rules', () => {
    const protocol = fs.readFileSync(path.join(__dirname, '..', 'skills', 'sdw-cleanup', 'references', 'cleanup_protocol.md'), 'utf8');
    const evidenceSection = protocol.split('## Evidence Rules')[1].split('\n## ')[0];
    const bullet = evidenceSection.split('\n').find((line) => line.includes('**SCM-created receipts (`scm-created/*.json`):**'));
    assert.ok(bullet, 'Evidence Rules documents SCM-created receipt resolution');
    assert.match(bullet, /a `specSlug`\/`slug` present in `index\.specs\.md` is authoritative and stops resolution/);
    assert.match(bullet, /only when the direct slug is absent or missing from `index\.specs\.md`, `\(provider, id\)` matched numerically against `\(source, prefix\)`/);
    assert.match(bullet, /stopping without falling through to title matching on multiple matches/);
    assert.match(bullet, /only when `\(provider, id\)` yields zero matches, case-insensitive unique `title`\/`itemTitle` matching/);
    assert.match(bullet, /`disposable` only when the resolved row's registry `status` is `completed` or `archived`/);
    assert.match(bullet, /citing the resolution path and registry `status` in both `reason` and `evidence`/);
    assert.match(bullet, /`keep` when unreadable, when a missing direct slug's fallback yields zero or multiple matches/);
    assert.match(bullet, /`warn` when a receipt with no direct slug is unresolvable or ambiguous across multiple registry rows/);
  });

  // 00539 (US-539): fail-safe registry-completed fallback for pre-existing
  // terminal runner/ship-pr leftovers whose canonical run state is absent.
  // Subtests stay inside this existing async (t) top-level test() to honor
  // the 00434 corpus ceiling (1,938 top-level test calls, 87 files).
  const runnerRel = (name) => `.sdw/state/runner/${name}.json`;
  const runnerAbs = (root, name) => path.join(root, runnerRel(name));
  const shipPrRel = (name) => `.sdw/state/ship-pr-${name}.log`;
  const shipPrAbs = (root, name) => path.join(root, shipPrRel(name));
  const writeShipPr = (root, name, content = 'ship-pr log fixture\n') => {
    const abs = shipPrAbs(root, name);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content);
    return abs;
  };
  const fallbackRows = () => [
    { prefix: '00800', slug: '00800-done', title: 'Completed Alpha', status: 'completed', source: 'github' },
    { prefix: '00801', slug: '00801-archived-alpha', title: 'Archived Beta', status: 'archived', source: 'github' },
    { prefix: '00802', slug: '00802-pend', title: 'Pending Gamma', status: 'pending', source: 'github' },
    { prefix: '00803', slug: '00803-blocked', title: 'Completed Blocked', status: 'completed', source: 'github' },
    { prefix: '00804', slug: '00805-dup-a', title: 'Duplicate A', status: 'completed', source: 'github' },
    { prefix: '00804', slug: '00805-dup-b', title: 'Duplicate B', status: 'completed', source: 'github' },
    { prefix: '00806', slug: '00806-us-539-fix-sdw-cleanup-resolve-pre-exis', title: 'Long Completed', status: 'completed', source: 'github' }
  ];
  const writeRunner = (root, name, rec) => writeCleanupJson(runnerAbs(root, name), rec);
  const makeRunnerRec = (status, slug, runId, extra = {}) => ({
    dispatchId: `${runId}-${status}`,
    role: 'test',
    status,
    endedAt: '2026-12-29T00:00:00.000Z',
    evidenceFile: `.sdw/state/${slug}/${runId}/task-task-1.evidence.json`,
    ...extra
  });
  const sortedPaths = (paths) => [...paths].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const assertFallbackEvidence = (entry, slug, status) => {
    for (const field of ['reason', 'evidence']) {
      assert.match(entry[field], /fallback/i, `${field} cites registry-completed fallback`);
      assert.match(entry[field], /registry/i, `${field} cites the specification registry`);
      assert.match(entry[field], /canonical run state/i, `${field} cites absent canonical run state`);
      assert.ok(entry[field].includes(slug), `${field} cites spec slug ${slug}`);
      assert.match(entry[field], new RegExp(status), `${field} cites registry status ${status}`);
    }
  };

  await t.test('00539 AC1/INV1/INV4: terminal runner records with absent canonical run state resolve disposable via registry-completed fallback', () => {
    const repo = makeReceiptRepo(fallbackRows());
    try {
      const cases = [
        { name: 'completed-absent-dir', status: 'completed', slug: '00800-done', runId: 'run-1798573689001-00800-done', emptyDir: false },
        { name: 'completed-recovered-empty-dir', status: 'completed_recovered', slug: '00800-done', runId: 'run-1798573689002-00800-done', emptyDir: true },
        { name: 'reconciled-orphan-empty-dir', status: 'reconciled_orphan', slug: '00801-archived-alpha', runId: 'run-1798573689003-00801-arch', emptyDir: true },
        { name: 'failed-absent-dir', status: 'failed', slug: '00800-done', runId: 'run-1798573689004-00800-done', emptyDir: false },
        { name: 'timed-out-absent-dir', status: 'timed_out', slug: '00801-archived-alpha', runId: 'run-1798573689005-00801-arch', emptyDir: false },
        { name: 'abandoned-empty-dir', status: 'abandoned', slug: '00800-done', runId: 'run-1798573689006-00800-done', emptyDir: true }
      ];
      const before = new Map();
      for (const c of cases) {
        if (c.emptyDir) fs.mkdirSync(path.join(repo.root, '.sdw', 'state', c.slug, c.runId), { recursive: true });
        const abs = runnerAbs(repo.root, c.name);
        writeRunner(repo.root, c.name, makeRunnerRec(c.status, c.slug, c.runId));
        before.set(c.name, fs.readFileSync(abs, 'utf8'));
      }
      const scan = scanProject(repo.root);
      const plan = buildPlan(scan, 'plan-00539-ac1');
      const expected = sortedPaths(cases.map((c) => runnerRel(c.name)));
      assert.deepEqual(scan.disposablePaths, expected, 'all six terminal statuses resolve via the fallback');
      assert.deepEqual(plan.disposablePaths, expected, 'plan proposes only resolved runner records');
      for (const c of cases) {
        const entry = entryOf(scan, runnerRel(c.name));
        assert.equal(entry.category, 'disposable', `${c.name}: registry-completed fallback applies`);
        assert.equal(entry.action, 'delete after confirmed cleanup plan');
        assertFallbackEvidence(entry, c.slug, c.slug === '00800-done' ? 'completed' : 'archived');
        assert.equal(fs.readFileSync(runnerAbs(repo.root, c.name), 'utf8'), before.get(c.name), `${c.name}: runner record is read-only`);
      }
      assert.deepEqual(scan.entries.map((e) => e.path), sortedPaths(scan.entries.map((e) => e.path)), 'entries stay sorted by POSIX path');
      assert.equal(JSON.stringify(scan), JSON.stringify(scanProject(repo.root)), 'repeated scans are byte-identical');
    } finally {
      repo.cleanup();
    }
  });

  await t.test('00539 AC2/NS3: non-terminal status or missing/blank endedAt runner records stay keep', () => {
    const repo = makeReceiptRepo(fallbackRows());
    try {
      const cases = [
        { name: 'running', rec: makeRunnerRec('running', '00800-done', 'run-nonterm-1') },
        { name: 'native-dispatched', rec: makeRunnerRec('native_dispatched', '00800-done', 'run-nonterm-2') },
        { name: 'missing-ended-at', rec: makeRunnerRec('completed', '00800-done', 'run-nonterm-3', { endedAt: null }) },
        { name: 'blank-ended-at', rec: makeRunnerRec('completed', '00800-done', 'run-nonterm-4', { endedAt: '   ' }) },
        { name: 'omitted-ended-at', rec: { status: 'timed_out', evidenceFile: '.sdw/state/00800-done/run-nonterm-5/task-task-1.evidence.json' } }
      ];
      const before = new Map();
      for (const c of cases) {
        const abs = runnerAbs(repo.root, c.name);
        writeRunner(repo.root, c.name, c.rec);
        before.set(c.name, fs.readFileSync(abs, 'utf8'));
      }
      const scan = scanProject(repo.root);
      const plan = buildPlan(scan, 'plan-00539-ns3');
      assert.deepEqual(scan.disposablePaths, [], 'no non-terminal or unstamped runner record is disposable');
      assert.deepEqual(plan.disposablePaths, []);
      for (const c of cases) {
        const rel = runnerRel(c.name);
        assert.equal(entryOf(scan, rel).category, 'keep', `${c.name}: exact fallback value is keep`);
        assert.equal(fs.readFileSync(runnerAbs(repo.root, c.name), 'utf8'), before.get(c.name), `${c.name}: read-only`);
      }
    } finally {
      repo.cleanup();
    }
  });

  await t.test('00539 AC2/NS1: existing evidenceFile or non-empty run directory forces keep on a completed spec', () => {
    const repo = makeReceiptRepo(fallbackRows());
    try {
      const evRel = '.sdw/state/00800-done/run-existing-ev/task-task-1.evidence.json';
      writeCleanupJson(path.join(repo.root, evRel), { kind: 'evidence' });
      writeRunner(repo.root, 'ns1-existing-evidence', makeRunnerRec('completed', '00800-done', 'run-existing-ev'));
      const siblingRel = '.sdw/state/00800-done/run-nonempty-dir/task-task-1.prompt.md';
      writeCleanupJson(path.join(repo.root, siblingRel), { kind: 'prompt' });
      writeRunner(repo.root, 'ns1-nonempty-dir', makeRunnerRec('completed', '00800-done', 'run-nonempty-dir'));

      const scan = scanProject(repo.root);
      const plan = buildPlan(scan, 'plan-00539-ns1');
      for (const name of ['ns1-existing-evidence', 'ns1-nonempty-dir']) {
        const rel = runnerRel(name);
        assert.equal(entryOf(scan, rel).category, 'keep', `${name}: exact fallback value is keep`);
        assert.equal(scan.disposablePaths.includes(rel), false, `${name}: never proposed for deletion`);
        assert.equal(plan.disposablePaths.includes(rel), false);
      }
    } finally {
      repo.cleanup();
    }
  });

  await t.test('00539 AC2/NS2/INV4: pending, unknown, non-spec, and outside-stateDir runner records stay keep', () => {
    const repo = makeReceiptRepo(fallbackRows());
    try {
      const cases = [
        { name: 'pending-spec', rec: makeRunnerRec('completed', '00802-pend', 'run-ns2-pend') },
        { name: 'unknown-spec', rec: makeRunnerRec('completed', '09999-ghost', 'run-ns2-unknown') },
        { name: 'non-spec-evidence', rec: { status: 'completed', endedAt: '2026-12-29T00:00:00.000Z', evidenceFile: '.sdw/state/yolo-constitution-menu-evidence.json' } },
        { name: 'outside-state-dir', rec: makeRunnerRec('completed', '00800-done', 'run-ns2-outside', { evidenceFile: 'docs/outside-evidence.json' }) },
        { name: 'outside-state-dir-with-slug', rec: { status: 'completed', endedAt: '2026-12-29T00:00:00.000Z', specSlug: '00800-done', runId: 'run-ns2-with-slug', evidenceFile: 'docs/outside-evidence.json' } }
      ];
      for (const c of cases) writeRunner(repo.root, c.name, c.rec);
      const scan = scanProject(repo.root);
      const plan = buildPlan(scan, 'plan-00539-ns2');
      assert.deepEqual(scan.disposablePaths, [], 'no unsafe runner record enters disposablePaths');
      assert.deepEqual(plan.disposablePaths, []);
      for (const c of cases) {
        assert.equal(entryOf(scan, runnerRel(c.name)).category, 'keep', `${c.name}: exact fallback value is keep`);
      }
    } finally {
      repo.cleanup();
    }
  });

  await t.test('00539 AC3/INV3/INV4: ship-pr logs with absent canonical run state resolve unique completed/archived specs by truncated prefix or direct slug', () => {
    const repo = makeReceiptRepo(fallbackRows());
    try {
      const cases = [
        { name: 'run-1798573689111-00800-done', slug: '00800-done', status: 'completed' },
        { name: 'run-1798573689111-00801-arch', slug: '00801-archived-alpha', status: 'archived' },
        { name: '00800-done', slug: '00800-done', status: 'completed' },
        { name: 'run-1798573689111-00806-us-539-fix-sdw-cleanup-r', slug: '00806-us-539-fix-sdw-cleanup-resolve-pre-exis', status: 'completed' }
      ];
      const before = new Map();
      for (const c of cases) {
        const abs = writeShipPr(repo.root, c.name, `ship-pr log for ${c.slug}\n`);
        before.set(c.name, fs.readFileSync(abs, 'utf8'));
      }
      fs.utimesSync(shipPrAbs(repo.root, cases[0].name), new Date('2000-01-01T00:00:00Z'), new Date('2000-01-01T00:00:00Z'));
      const first = scanProject(repo.root);
      const expected = sortedPaths(cases.map((c) => shipPrRel(c.name)));
      assert.deepEqual(first.disposablePaths, expected, 'both truncated run prefixes and direct slugs resolve');
      assert.deepEqual(buildPlan(first, 'plan-00539-ac3').disposablePaths, expected);
      for (const c of cases) {
        const entry = entryOf(first, shipPrRel(c.name));
        assert.equal(entry.category, 'disposable', `${c.name}: registry-completed fallback applies`);
        assert.equal(entry.action, 'delete after confirmed cleanup plan');
        assertFallbackEvidence(entry, c.slug, c.status);
        assert.equal(fs.readFileSync(shipPrAbs(repo.root, c.name), 'utf8'), before.get(c.name), `${c.name}: log is read-only`);
      }
      assert.deepEqual(first.entries.map((e) => e.path), sortedPaths(first.entries.map((e) => e.path)), 'entries stay sorted by POSIX path');
      assert.equal(JSON.stringify(first), JSON.stringify(scanProject(repo.root)), 'old mtime produces byte-identical scan JSON');
    } finally {
      repo.cleanup();
    }
  });

  await t.test('00539 INV3/INV4: ambiguous, non-numeric, pending, and unknown ship-pr prefixes stay warn with no deletion proposed', () => {
    const repo = makeReceiptRepo(fallbackRows());
    try {
      const cases = [
        { name: 'run-1798573689111-00805-dup', reason: /ambiguous/i },
        { name: 'run-1798573689111-yolo-constitution-menu', reason: /warn/i },
        { name: 'run-1798573689111-00802-pend', reason: /warn/i },
        { name: 'run-1798573689111-09999-unknown', reason: /warn/i }
      ];
      for (const c of cases) writeShipPr(repo.root, c.name);
      const scan = scanProject(repo.root);
      const plan = buildPlan(scan, 'plan-00539-inv3');
      assert.deepEqual(scan.disposablePaths, [], 'no ambiguous or non-spec log enters disposablePaths');
      assert.deepEqual(plan.disposablePaths, []);
      for (const c of cases) {
        const rel = shipPrRel(c.name);
        const entry = entryOf(scan, rel);
        assert.equal(entry.category, 'warn', `${c.name}: exact fail-safe value is warn`);
        assert.equal(entry.action, 'review manually; no deletion proposed');
        assert.equal(plan.reportOnlyPaths.includes(rel), true, `${c.name}: report-only evidence only`);
      }
    } finally {
      repo.cleanup();
    }
  });

  await t.test('00539 INV1: generateRunId producer prefix resolves through ship-pr fallback and sdw_cleanup scan --json stays read-only', () => {
    const { generateRunId } = require('../skills/sdw-run/scripts/state_manager.cjs');
    const repo = makeReceiptRepo(fallbackRows());
    try {
      const runId = generateRunId('00806-us-539-fix-sdw-cleanup-resolve-pre-exis');
      assert.match(runId, /^run-\d+-00806-us-539-fix-sdw-cleanup-r$/, 'generateRunId truncates the sanitized slug to 30 characters');
      const rel = shipPrRel(runId);
      writeShipPr(repo.root, runId);
      const producerPaths = [
        path.join(__dirname, '..', 'skills', 'sdw-run', 'scripts', 'state_manager.cjs'),
        path.join(__dirname, '..', 'skills', 'sdw-run', 'scripts', 'sdw_runner.cjs'),
        path.join(__dirname, '..', 'skills', 'sdw-ship-pr', 'scripts', 'sdw_ship_pr.cjs'),
        path.join(__dirname, '..', 'skills', 'sdw-spec', 'scripts', 'spec_index.cjs'),
        path.join(repo.root, '.sdw', 'specs', 'index.specs.md'),
        path.join(repo.root, 'README.md')
      ];
      const before = producerPaths.map((abs) => fs.readFileSync(abs, 'utf8'));
      const first = runCleanupCli(repo.root, ['scan', '--json']);
      assert.equal(first.status, 0, first.stderr);
      const second = runCleanupCli(repo.root, ['scan', '--json']);
      assert.equal(second.status, 0, second.stderr);
      assert.equal(first.stdout, second.stdout, 'scan --json is byte-identical across runs');
      const scan = JSON.parse(first.stdout);
      assert.deepEqual(scan.disposablePaths, [rel], 'producer-shaped run id resolves uniquely');
      const entry = entryOf(scan, rel);
      assert.equal(entry.category, 'disposable');
      assertFallbackEvidence(entry, '00806-us-539-fix-sdw-cleanup-resolve-pre-exis', 'completed');
      producerPaths.forEach((abs, i) => assert.equal(fs.readFileSync(abs, 'utf8'), before[i], `${path.basename(abs)} is read-only during scan`));
    } finally {
      repo.cleanup();
    }
  });

  await t.test('00539 AC2/INV5: blocking non-terminal retry suppresses fallback and refuses an earlier plan with nothing deleted', () => {
    const repo = makeReceiptRepo(fallbackRows());
    try {
      const recRel = runnerRel('inv5-runner');
      const logName = 'run-1798573689999-00803-blocked';
      const logRel = shipPrRel(logName);
      const recAbs = runnerAbs(repo.root, 'inv5-runner');
      const logAbs = shipPrAbs(repo.root, logName);
      writeRunner(repo.root, 'inv5-runner', makeRunnerRec('completed', '00803-blocked', logName));
      writeShipPr(repo.root, logName);
      const before = [fs.readFileSync(recAbs, 'utf8'), fs.readFileSync(logAbs, 'utf8')];

      let scan = scanProject(repo.root);
      assert.equal(entryOf(scan, recRel).category, 'disposable', 'attempt 1: unblocked runner fallback');
      assert.equal(entryOf(scan, logRel).category, 'disposable', 'attempt 1: unblocked ship-pr fallback');
      const dirs = cleanupCore.resolveProjectDirs(repo.root);
      const plan = cleanupCore.writePlan(cleanupCore.buildPlan(scan, 'plan-00539-inv5'), dirs.stateDir);

      // Attempt 2: distinct error, a later retry creates a non-terminal run state for the same specSlug.
      const stateAbs = path.join(repo.root, '.sdw', 'state', '00803-blocked', 'run-rerun-blocker.state.json');
      writeCleanupJson(stateAbs, { runId: 'run-rerun-blocker', status: 'running', specSlug: '00803-blocked' });
      scan = scanProject(repo.root);
      assert.equal(entryOf(scan, recRel).category, 'keep', 'blockingSlugs suppresses runner fallback back to keep');
      assert.equal(entryOf(scan, logRel).category, 'warn', 'blockingSlugs suppresses ship-pr fallback back to warn');
      assert.equal(scan.disposablePaths.includes(recRel), false);
      assert.equal(scan.disposablePaths.includes(logRel), false);
      assert.throws(
        () => cleanupCore.applyPlan(plan, { yes: true, planId: plan.planId }, { root: repo.root }),
        /stale/,
        'earlier plan is refused on re-scan validation'
      );
      assert.equal(fs.readFileSync(recAbs, 'utf8'), before[0], 'runner record stays byte-identical');
      assert.equal(fs.readFileSync(logAbs, 'utf8'), before[1], 'ship-pr log stays byte-identical');

      // Attempt 3: retry finishes and its canonical run state is removed; fallback resolves both again.
      fs.rmSync(stateAbs);
      scan = scanProject(repo.root);
      assert.equal(entryOf(scan, recRel).category, 'disposable');
      assert.equal(entryOf(scan, logRel).category, 'disposable');
    } finally {
      repo.cleanup();
    }
  });

  // Task 2 (workflows & integration): AC4/AC5/AC6 plus NS4-NS7 and INV2/INV3.
  await t.test('00539 AC4/NS4/NS5: ship-pr logs without canonical run state pin warn for pending, unknown, ambiguous, non-numeric, and blocked cases', () => {
    const repo = makeReceiptRepo(fallbackRows());
    try {
      const stateDir = path.join(repo.root, '.sdw', 'state');
      // Concurrent non-terminal retry for 00800-done (different runId) blocks by specSlug.
      writeCleanupJson(path.join(stateDir, '00800-done', 'run-retry-spec.state.json'), {
        runId: 'run-retry-spec', status: 'running', specSlug: '00800-done'
      });
      // Non-terminal batch manifest blocks by runId without a canonical *.state.json for that run.
      writeCleanupJson(path.join(stateDir, 'batch-block-by-run.json'), {
        status: 'running',
        queue: [{ slug: '00801-archived-alpha', runId: 'run-1798573689992-00801-arch' }]
      });
      const cases = [
        'run-1798573689111-00802-pend',
        'run-1798573689111-09999-unknown',
        'run-1798573689111-00805-dup',
        'run-1798573689111-yolo-constitution-menu',
        'run-1798573689991-00800-done',
        'run-1798573689992-00801-arch'
      ];
      for (const name of cases) writeShipPr(repo.root, name);
      const scan = scanProject(repo.root);
      const plan = buildPlan(scan, 'plan-00539-ac4');
      assert.deepEqual(scan.disposablePaths, [], 'no pending, unknown, ambiguous, or blocked log enters disposablePaths');
      assert.deepEqual(plan.disposablePaths, []);
      for (const name of cases) {
        const rel = shipPrRel(name);
        const entry = entryOf(scan, rel);
        assert.equal(entry.category, 'warn', `${name}: exact fail-safe value is warn`);
        assert.equal(entry.action, 'review manually; no deletion proposed');
        assert.equal(entry.reason.includes('registry-completed fallback'), false, `${name}: fallback must not classify warn`);
        assert.equal(entry.evidence.includes('registry-completed fallback'), false, `${name}: fallback must not appear in evidence`);
        assert.equal(plan.reportOnlyPaths.includes(rel), true, `${name}: report-only evidence only`);
      }
      assert.deepEqual(scan.entries.map((e) => e.path), sortedPaths(scan.entries.map((e) => e.path)), 'entries stay sorted');
      assert.equal(JSON.stringify(scan), JSON.stringify(scanProject(repo.root)), 'repeated scans are byte-identical');
    } finally {
      repo.cleanup();
    }
  });

  await t.test('00539 AC5/NS6: canonical non-terminal run state keeps runner record and ship-pr log on the primary path across state transitions', () => {
    const repo = makeReceiptRepo(fallbackRows());
    try {
      const runId = 'run-1798573689111-00800-done';
      const recRel = runnerRel('ns6-runner');
      const logRel = shipPrRel(runId);
      const recAbs = runnerAbs(repo.root, 'ns6-runner');
      const stateAbs = path.join(repo.root, '.sdw/state/00800-done', `${runId}.state.json`);
      writeRunner(repo.root, 'ns6-runner', makeRunnerRec('completed', '00800-done', runId));
      writeShipPr(repo.root, runId);
      const recBefore = fs.readFileSync(recAbs, 'utf8');

      // Attempt 1: non-terminal canonical state for a completed spec wins over fallback.
      writeCleanupJson(stateAbs, { runId, status: 'running', specSlug: '00800-done' });
      let scan = scanProject(repo.root);
      for (const rel of [recRel, logRel]) {
        const entry = entryOf(scan, rel);
        assert.equal(entry.category, 'keep', `${rel}: primary canonical path keeps non-terminal run`);
        assert.equal(entry.action, 'keep in place; no action proposed');
        assert.equal(entry.reason.includes('fallback'), false, `${rel}: primary path does not enter fallback`);
        assert.match(entry.reason, /non-terminal run/);
        assert.match(entry.evidence, /run state .*status=running/);
      }
      assert.deepEqual(scan.disposablePaths, []);

      // Attempt 2: canonical state becomes terminal; primary verdict flips to disposable without fallback.
      writeCleanupJson(stateAbs, { runId, status: 'completed', specSlug: '00800-done' });
      scan = scanProject(repo.root);
      for (const rel of [recRel, logRel]) {
        const entry = entryOf(scan, rel);
        assert.equal(entry.category, 'disposable', `${rel}: terminal canonical state is primary disposable`);
        assert.equal(entry.reason.includes('fallback'), false, `${rel}: canonical terminal verdict never cites fallback`);
        assert.match(entry.reason, /terminal run/);
        assert.match(entry.evidence, new RegExp(`run state .*status=completed`));
      }
      assert.deepEqual(scan.disposablePaths, sortedPaths([
        '.sdw/state/00800-done/run-1798573689111-00800-done.state.json', recRel, logRel
      ]));

      // Attempt 3: canonical state is deleted; only now does registry-completed fallback apply.
      fs.rmSync(stateAbs);
      scan = scanProject(repo.root);
      assert.deepEqual(scan.disposablePaths, sortedPaths([recRel, logRel]));
      for (const rel of [recRel, logRel]) {
        assertFallbackEvidence(entryOf(scan, rel), '00800-done', 'completed');
      }
      assert.equal(fs.readFileSync(recAbs, 'utf8'), recBefore, 'runner record stays read-only across transitions');
    } finally {
      repo.cleanup();
    }
  });

  await t.test('00539 AC5/NS7: escaping symlinks under runner/ and ship-pr-*.log stay warn before fallback classification', () => {
    const repo = makeReceiptRepo(fallbackRows());
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cleanup-escape-'));
    try {
      const outsideRec = path.join(outside, 'escape-runner.json');
      const outsideLog = path.join(outside, 'ship-pr-run-1798573689111-00800-done.log');
      writeCleanupJson(outsideRec, makeRunnerRec('completed', '00800-done', 'run-1798573689111-00800-done'));
      fs.writeFileSync(outsideLog, 'ship-pr log fixture\n');
      const recBefore = fs.readFileSync(outsideRec, 'utf8');
      const logBefore = fs.readFileSync(outsideLog, 'utf8');
      const recLink = runnerAbs(repo.root, 'escape-runner');
      const logAbs = shipPrAbs(repo.root, 'run-1798573689111-00800-done');
      fs.mkdirSync(path.dirname(recLink), { recursive: true });
      fs.symlinkSync(outsideRec, recLink);
      fs.symlinkSync(outsideLog, logAbs);

      const scan = scanProject(repo.root);
      const plan = buildPlan(scan, 'plan-00539-ns7');
      assert.deepEqual(scan.disposablePaths, [], 'escaping symlinks never become disposable');
      assert.deepEqual(plan.disposablePaths, []);
      for (const rel of [runnerRel('escape-runner'), shipPrRel('run-1798573689111-00800-done')]) {
        const entry = entryOf(scan, rel);
        assert.equal(entry.category, 'warn', `${rel}: exact confinement value is warn`);
        assert.equal(entry.reason, 'path resolves outside the project root through a symlink');
        assert.match(entry.evidence, /confinement/);
        assert.equal(entry.reason.includes('fallback'), false, `${rel}: confinement runs before fallback`);
        assert.equal(entry.evidence.includes('fallback'), false, `${rel}: no fallback evidence`);
        assert.equal(plan.reportOnlyPaths.includes(rel), true, `${rel}: report-only evidence only`);
      }
      assert.equal(fs.readFileSync(outsideRec, 'utf8'), recBefore, 'external runner target is read-only');
      assert.equal(fs.readFileSync(outsideLog, 'utf8'), logBefore, 'external log target is read-only');
    } finally {
      repo.cleanup();
      fs.rmSync(outside, { recursive: true, force: true });
    }
  });

  await t.test('00539 AC6/INV3: fallback disposables cite exact reason, slug, registry status, and absent canonical run state without timestamp or size reads', () => {
    const repo = makeReceiptRepo(fallbackRows());
    try {
      const runnerName = 'ac6-runner';
      const logName = 'run-1798573689111-00801-arch';
      writeRunner(repo.root, runnerName, makeRunnerRec('timed_out', '00800-done', 'run-ac6-done'));
      writeShipPr(repo.root, logName);
      const cases = [
        { rel: runnerRel(runnerName), slug: '00800-done', status: 'completed' },
        { rel: shipPrRel(logName), slug: '00801-archived-alpha', status: 'archived' }
      ];

      // Fail closed if classification touches mtime/ctime/birthtime or size on any stat result.
      const forbidden = new Set(['mtime', 'mtimeMs', 'ctime', 'ctimeMs', 'birthtime', 'birthtimeMs', 'size']);
      const forbidStatFields = (stat) => new Proxy(stat, {
        get(target, prop, receiver) {
          if (forbidden.has(String(prop))) throw new Error(`forbidden filesystem metadata read: ${String(prop)}`);
          const value = Reflect.get(target, prop, receiver);
          return typeof value === 'function' ? value.bind(target) : value;
        }
      });
      const origStatSync = fs.statSync;
      const origLstatSync = fs.lstatSync;
      fs.statSync = (...args) => forbidStatFields(origStatSync.apply(fs, args));
      fs.lstatSync = (...args) => forbidStatFields(origLstatSync.apply(fs, args));
      let scan;
      try {
        scan = scanProject(repo.root);
      } finally {
        fs.statSync = origStatSync;
        fs.lstatSync = origLstatSync;
      }

      assert.deepEqual(scan.disposablePaths, sortedPaths(cases.map((c) => c.rel)), 'both fallback disposables resolve');
      for (const c of cases) {
        const entry = entryOf(scan, c.rel);
        assert.equal(entry.category, 'disposable');
        assert.match(entry.reason, /registry-completed fallback/, `${c.rel}: reason cites fallback`);
        assert.match(entry.evidence, /registry-completed fallback/, `${c.rel}: evidence cites fallback`);
        assert.match(entry.reason, new RegExp(`\\b${c.status}\\b specification ${c.slug} via registry-completed fallback`), `${c.rel}: reason cites registry status and slug`);
        assert.match(entry.evidence, new RegExp(`status=${c.status} for ${c.slug}`), `${c.rel}: evidence cites registry status and slug`);
        assert.match(entry.reason, /no canonical run state found/i, `${c.rel}: reason cites absent canonical run state`);
        assert.match(entry.evidence, /no canonical run state file found/i, `${c.rel}: evidence cites absent canonical run state`);
      }
      assert.deepEqual(scan.disposablePaths, sortedPaths(scan.disposablePaths), 'disposablePaths stay sorted');
      assert.deepEqual(buildPlan(scan, 'plan-00539-ac6').disposablePaths, sortedPaths(scan.disposablePaths), 'plan entries stay sorted');
      assert.equal(JSON.stringify(scan), JSON.stringify(scanProject(repo.root)), 'fallback scans are byte-identical');
    } finally {
      repo.cleanup();
    }
  });

  await t.test('00539 INV2: sdw_cleanup, batch_queue, and sdw_run consumers keep the scanProject/buildPlan/applyPlan schema and single removal site', () => {
    const repo = makeReceiptRepo(fallbackRows());
    try {
      const cleanRel = runnerRel('inv2-runner');
      const logRel = shipPrRel('run-1798573689111-00800-done');
      const keepRel = runnerRel('inv2-non-spec');
      writeRunner(repo.root, 'inv2-runner', makeRunnerRec('abandoned', '00800-done', 'run-inv2-done'));
      writeShipPr(repo.root, 'run-1798573689111-00800-done');
      writeRunner(repo.root, 'inv2-non-spec', {
        status: 'completed', endedAt: '2026-12-29T00:00:00.000Z',
        evidenceFile: '.sdw/state/yolo-constitution-menu-evidence.json'
      });

      const cliScan = runCleanupCli(repo.root, ['scan', '--json']);
      assert.equal(cliScan.status, 0, cliScan.stderr);
      const data = JSON.parse(cliScan.stdout);
      const direct = scanProject(repo.root);
      assert.deepEqual(data, direct, 'sdw_cleanup scan --json emits the exact scanProject schema');
      assert.deepEqual(Object.keys(data).sort(), ['counts', 'disposablePaths', 'entries', 'root', 'sandbox', 'stateDirRel', 'worktrees']);
      for (const entry of data.entries) {
        assert.deepEqual(Object.keys(entry).sort(), ['action', 'category', 'evidence', 'path', 'proposedAction', 'reason', 'risk']);
      }
      assert.deepEqual(data.disposablePaths, sortedPaths([cleanRel, logRel]));
      assert.equal(entryOf(data, keepRel).category, 'keep', 'non-spec runner record stays keep');

      const planRes = runCleanupCli(repo.root, ['clean', '--plan', 'plan-00539-inv2', '--write-plan', '--json']);
      assert.equal(planRes.status, 0, planRes.stderr);
      const planPayload = JSON.parse(planRes.stdout);
      const plan = planPayload.plan;
      assert.deepEqual(plan.disposablePaths, data.disposablePaths, 'buildPlan preserves disposablePaths');
      assert.deepEqual(Object.keys(plan).sort(), [
        'confirmation', 'confirmed', 'disposablePaths', 'entries', 'entryHash', 'hash', 'id',
        'planHash', 'planId', 'reportEntries', 'reportOnlyPaths', 'scope', 'snapshotPaths'
      ]);
      assert.equal(planPayload.planId, plan.planId);

      const applyRes = runCleanupCli(repo.root, ['clean', '--plan', plan.planId, '--yes', '--json']);
      assert.equal(applyRes.status, 0, applyRes.stderr);
      const apply = JSON.parse(applyRes.stdout);
      assert.deepEqual(apply.deleted.sort(), sortedPaths([cleanRel, logRel]), 'applyPlan deletes only fallback disposables');
      assert.equal(fs.existsSync(path.join(repo.root, keepRel)), true, 'non-spec runner record survives apply');

      // Named consumers route through cleanup_core.cjs; none parses human text or adds a removal site.
      const readSource = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
      const cleanupCliSrc = readSource('skills/sdw-cleanup/scripts/sdw_cleanup.cjs');
      const batchSrc = readSource('skills/sdw-batch/scripts/batch_queue.cjs');
      const sdwRunSrc = readSource('skills/sdw-run/scripts/sdw_run.cjs');
      const sandboxSrc = readSource('skills/sdw-run/scripts/sandbox.cjs');
      const implRunnerSrc = readSource('skills/sdw-run/scripts/implementation_runner.cjs');
      assert.match(cleanupCliSrc, /require\('\.\/cleanup_core\.cjs'\)/);
      assert.match(batchSrc, /require\('\.\.\/\.\.\/sdw-cleanup\/scripts\/cleanup_core\.cjs'\)/);
      for (const [label, src] of [['sdw_cleanup.cjs', cleanupCliSrc], ['batch_queue.cjs', batchSrc], ['sandbox.cjs', sandboxSrc], ['implementation_runner.cjs', implRunnerSrc]]) {
        assert.match(src, /core\.(scanProject|buildPlan|applyPlan)|cleanupCore\.(scanProject|buildPlan|applyPlan)/, `${label} calls cleanup core plan functions`);
      }
      assert.match(sdwRunSrc, /require\('\.\/sandbox\.cjs'\)/);
      assert.match(sdwRunSrc, /require\('\.\/implementation_runner\.cjs'\)/);
      for (const [label, src] of [['sdw_cleanup.cjs', cleanupCliSrc], ['batch_queue.cjs', batchSrc], ['sdw_run.cjs', sdwRunSrc]]) {
        assert.equal(/\b(?:rmSync|unlinkSync)\s*\([^)]*\b(?:disposable|entry|plan|cleanup)/i.test(src), false,
          `${label} has no second cleanup-target removal site`);
      }
    } finally {
      repo.cleanup();
    }
  });

  // Task 3 (determinism & documentation): AC7/AC8 plus NS2, INV2, INV3, INV4.
  await t.test('00539 AC7/NS2/INV3/INV4: repeated scan --json is byte-identical and keeps cleanup-plans, verify history, and non-spec runner records at their fail-safe verdicts', () => {
    const repo = makeReceiptRepo(fallbackRows());
    try {
      const stateDir = path.join(repo.root, '.sdw', 'state');
      // INV4: legacy terminal runner records whose canonical run state was deleted.
      const legacyStatuses = ['completed', 'completed_recovered', 'reconciled_orphan', 'failed', 'timed_out', 'abandoned'];
      const legacyRunners = legacyStatuses.map((status, i) => {
        const name = `ac7-legacy-${i}`;
        const runId = `run-9000${i}-00800-done`;
        writeRunner(repo.root, name, makeRunnerRec(status, '00800-done', runId));
        return runnerRel(name);
      });
      // INV4: both ship-pr log forms resolve through the same unique-slug helper.
      const legacyLogs = ['run-1798573689111-00801-arch', '00800-done'];
      for (const name of legacyLogs) writeShipPr(repo.root, name);
      // NS2 / AC7: non-spec, pending, unknown, and outside-stateDir runner records stay keep.
      const failSafeRunners = [
        { name: 'ac7-non-spec', rec: { status: 'completed', endedAt: '2026-12-29T00:00:00.000Z', evidenceFile: '.sdw/state/yolo-constitution-menu-evidence.json' } },
        { name: 'ac7-pending', rec: makeRunnerRec('completed', '00802-pend', 'run-ac7-pend') },
        { name: 'ac7-unknown', rec: makeRunnerRec('timed_out', '09999-ghost', 'run-ac7-unknown') },
        { name: 'ac7-outside', rec: makeRunnerRec('abandoned', '00800-done', 'run-ac7-outside', { evidenceFile: 'docs/ac7-evidence.json' }) }
      ];
      for (const c of failSafeRunners) writeRunner(repo.root, c.name, c.rec);
      const failSafeRels = failSafeRunners.map((c) => runnerRel(c.name));
      // Protected plan artifact and verify history entry.
      const planRel = '.sdw/state/cleanup-plans/plan-manual-20261229.json';
      writeCleanupJson(path.join(repo.root, planRel), { planId: 'plan-manual-20261229', hash: 'legacy', entries: [] });
      const verifyRel = '.sdw/verify/00800-done.ndjson';
      fs.mkdirSync(path.dirname(path.join(repo.root, verifyRel)), { recursive: true });
      fs.writeFileSync(path.join(repo.root, verifyRel), '{"verdict":"pass"}\n');

      const gitStatusBefore = runCleanupGit(repo.root, ['status', '--porcelain=v1', '-z']);
      const first = runCleanupCli(repo.root, ['scan', '--json']);
      assert.equal(first.status, 0, first.stderr);
      const second = runCleanupCli(repo.root, ['scan', '--json']);
      assert.equal(second.status, 0, second.stderr);
      assert.equal(first.stdout, second.stdout, 'two scan --json runs emit byte-identical output');
      assert.equal(runCleanupGit(repo.root, ['status', '--porcelain=v1', '-z']), gitStatusBefore, 'scan is read-only');

      const scan = JSON.parse(first.stdout);
      const expectedDisposable = sortedPaths([...legacyRunners, ...legacyLogs.map((n) => shipPrRel(n))]);
      assert.deepEqual(scan.disposablePaths, expectedDisposable, 'only legacy completed-spec leftovers are disposable');
      assert.deepEqual(scan.entries.map((e) => e.path), sortedPaths(scan.entries.map((e) => e.path)), 'entries stay sorted');
      const plan = buildPlan(scan, 'plan-00539-ac7');
      assert.deepEqual(plan.disposablePaths, expectedDisposable, 'INV2: plan preserves the scan schema');
      assert.equal(plan.entryHash, buildPlan(scan, 'plan-00539-ac7').entryHash, 'plan entry hash is deterministic');
      // INV3: no timestamp/size reads influence classification; shifting mtimes keeps identical output.
      fs.utimesSync(runnerAbs(repo.root, 'ac7-legacy-0'), new Date('2000-01-01T00:00:00Z'), new Date('2000-01-01T00:00:00Z'));
      assert.equal(first.stdout, runCleanupCli(repo.root, ['scan', '--json']).stdout, 'mtime change does not alter scan output');

      assert.equal(entryOf(scan, planRel).category, 'keep', 'cleanup plan artifact stays keep');
      assert.match(entryOf(scan, planRel).reason, /cleanup plan artifact/);
      assert.equal(entryOf(scan, verifyRel).category, 'warn', 'verify history entry stays warn');
      assert.equal(entryOf(scan, verifyRel).action, 'review manually; no deletion proposed');
      for (const rel of [planRel, verifyRel, ...failSafeRels]) {
        assert.equal(scan.disposablePaths.includes(rel), false, `${rel}: never disposable`);
        const entry = entryOf(scan, rel);
        assert.ok(entry.category === 'keep' || entry.category === 'warn', `${rel}: fail-safe keep or warn verdict`);
        assert.equal(entry.evidence.includes('registry-completed fallback'), false, `${rel}: fallback must not classify protected paths`);
      }
      for (const rel of failSafeRels) {
        assert.equal(entryOf(scan, rel).category, 'keep', `${rel}: exact fail-safe value is keep`);
      }
      for (const rel of legacyRunners) {
        assertFallbackEvidence(entryOf(scan, rel), '00800-done', 'completed');
      }
      const expectedLogs = [
        [legacyLogs[0], '00801-archived-alpha', 'archived'],
        [legacyLogs[1], '00800-done', 'completed']
      ];
      for (const [name, slug, status] of expectedLogs) {
        assertFallbackEvidence(entryOf(scan, shipPrRel(name)), slug, status);
      }
    } finally {
      repo.cleanup();
    }
  });

  await t.test('00539 AC8: cleanup protocol documents registry-completed fallback rules and corpus stays within the 00434 ceiling', () => {
    const protocol = fs.readFileSync(path.join(__dirname, '..', 'skills/sdw-cleanup/references/cleanup_protocol.md'), 'utf8');
    const bulletFor = (label) => {
      const line = protocol.split('\n').find((l) => l.startsWith(`- **${label}`));
      assert.ok(line, `protocol has a ${label} bullet`);
      return line;
    };
    const shipBullet = bulletFor('Ship-pr run logs');
    const runnerBullet = bulletFor('Runner dispatch records');
    assert.match(shipBullet, /registry-completed fallback/, 'ship-pr bullet documents the fallback');
    assert.match(shipBullet, /no canonical run state|canonical run state.*(absent|missing|not found|does not exist)/i, 'ship-pr bullet scopes fallback to absent canonical run state');
    assert.match(shipBullet, /(unique|unambiguous).*(prefix|slug)|index\.specs\.md/, 'ship-pr bullet requires registry resolution');
    assert.match(shipBullet, /completed.*archived/, 'ship-pr bullet cites terminal registry statuses');
    assert.match(shipBullet, /`warn`/, 'ship-pr bullet keeps warn fail-safe');
    assert.match(runnerBullet, /registry-completed fallback/, 'runner bullet documents the fallback');
    assert.match(runnerBullet, /timed_out/, 'runner bullet lists timed_out');
    assert.match(runnerBullet, /abandoned/, 'runner bullet lists abandoned');
    assert.match(runnerBullet, /endedAt/, 'runner bullet requires endedAt');
    assert.match(runnerBullet, /empty.*(run directory|directory)|absent.*(run directory|directory)/i, 'runner bullet requires absent or empty run directory');
    assert.match(runnerBullet, /without traversing a symlink/, 'CR-002: runner bullet documents symlink confinement on run directory');
    assert.match(runnerBullet, /`rec\.specSlug` \/ `rec\.slug` when `evidenceFile` has no run directory/, 'CR-003: runner bullet matches fallback slug extraction');
    assert.equal(runnerBullet.includes('`rec.specSlug` / `rec.runId` when present'), false, 'CR-003: stale rec.runId extraction claim removed');
    assert.match(runnerBullet, /`keep`/, 'runner bullet keeps keep fail-safe');

    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    delete env.GIT_DIR;
    delete env.GIT_WORK_TREE;
    delete env.GIT_INDEX_FILE;
    const audit = spawnSync(process.execPath, [path.join(__dirname, '..', 'skills/sdw-run/scripts/conformance_tests.cjs'), 'audit', '--check', '--json'], { encoding: 'utf8', env });
    assert.equal(audit.status, 0, audit.stderr || audit.stdout);
    const summary = JSON.parse(audit.stdout).summary;
    assert.ok(summary.fileCount <= 100, `top-level test files ${summary.fileCount} <= 100`);
    assert.ok(summary.testCallCount <= 1938, `top-level test() calls ${summary.testCallCount} <= 1938`);
    assert.deepEqual(summary.unexplainedCandidates, [], 'every corpus candidate has a disposition');
  });

  await t.test('00539 CR-001/CR-003: runner fallback checks rec.specSlug, rec.slug, runId-derived blocking slugs, primary rec.runId blocking, and legacy evidenceFile without run directory', () => {
    const repo = makeReceiptRepo(fallbackRows());
    try {
      // Non-terminal canonical run state under 00803-blocked (also test filename/dir-derived blocking without JSON specSlug/runId).
      writeCleanupJson(path.join(repo.root, '.sdw', 'state', '00803-blocked', 'run-retry.state.json'), {
        status: 'running'
      });
      // Terminal canonical run state under 00800-done to verify primary-path rec.runId blocking.
      writeCleanupJson(path.join(repo.root, '.sdw', 'state', '00800-done', 'run-term-primary.state.json'), {
        runId: 'run-term-primary', status: 'completed', specSlug: '00800-done'
      });
      const keepCases = [
        // CR-001 exact probe: mismatched rec.specSlug names blocked spec while evidenceFile points under completed spec.
        {
          name: 'cr001-mismatched-specslug',
          rec: makeRunnerRec('completed', '00800-done', 'run-p4-mismatch', {
            specSlug: '00803-blocked', runId: 'run-p4-blocked'
          })
        },
        // Sibling: mismatched rec.slug names blocked spec.
        {
          name: 'cr001-mismatched-slug',
          rec: makeRunnerRec('completed', '00800-done', 'run-p4-mismatch-slug', {
            slug: '00803-blocked', runId: 'run-p4-blocked-2'
          })
        },
        // Sibling: rec.specSlug is completed while rec.slug names blocked spec.
        {
          name: 'cr001-dual-slug-one-blocked',
          rec: makeRunnerRec('completed', '00800-done', 'run-p4-dual', {
            specSlug: '00800-done', slug: '00803-blocked'
          })
        },
        // Sibling: mismatched rec.specSlug names pending spec with no active run state.
        {
          name: 'cr001-mismatched-pending-specslug',
          rec: makeRunnerRec('completed', '00800-done', 'run-p4-pending', {
            specSlug: '00802-pend'
          })
        },
        // Sibling: rec.runId encodes blocked spec prefix while evidenceFile points under completed spec.
        {
          name: 'cr001-runid-encoded-blocked-spec',
          rec: makeRunnerRec('completed', '00800-done', 'run-p4-runid-mismatch', {
            runId: 'run-1798573689999-00803-blocked'
          })
        },
        // Sibling: primary-path terminal run directory with rec.runId pointing to active blocked runId.
        {
          name: 'cr001-primary-blocked-rec-runid',
          rec: makeRunnerRec('completed', '00800-done', 'run-term-primary', {
            runId: 'run-retry'
          })
        },
        // CR-003 documented behavior: legacy evidenceFile without run directory and only rec.runId stays keep.
        {
          name: 'cr003-legacy-evidence-only-runid',
          rec: {
            dispatchId: 'cr003-legacy',
            role: 'test',
            status: 'completed',
            endedAt: '2026-12-29T00:00:00.000Z',
            runId: 'run-1798573689111-00800-done',
            evidenceFile: '.sdw/state/legacy-evidence.json'
          }
        }
      ];
      for (const c of keepCases) writeRunner(repo.root, c.name, c.rec);
      const controlRel = runnerRel('cr001-control-done');
      writeRunner(repo.root, 'cr001-control-done', makeRunnerRec('completed', '00800-done', 'run-p4-clean-control', {
        specSlug: '00800-done'
      }));

      const scan = scanProject(repo.root);
      const plan = buildPlan(scan, 'plan-00539-cr001');
      assert.equal(entryOf(scan, controlRel).category, 'disposable', 'aligned unblocked completed record resolves disposable');
      for (const c of keepCases) {
        const rel = runnerRel(c.name);
        const entry = entryOf(scan, rel);
        assert.equal(entry.category, 'keep', `${c.name}: must fail safe to keep`);
        assert.equal(scan.disposablePaths.includes(rel), false, `${c.name}: never in disposablePaths`);
        assert.equal(plan.disposablePaths.includes(rel), false, `${c.name}: never in plan.disposablePaths`);
      }
    } finally {
      repo.cleanup();
    }
  });

  await t.test('00539 CR-002: runner fallback and symlink confinement reject symlinked, dangling, and ancestor-symlinked run directories plus dangling escaping ship-pr logs', () => {
    const repo = makeReceiptRepo(fallbackRows());
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cleanup-cr002-outside-'));
    try {
      const outsideEmpty = path.join(outside, 'empty-dir');
      fs.mkdirSync(outsideEmpty, { recursive: true });
      const outsideParent = path.join(outside, 'outside-spec-dir');
      fs.mkdirSync(path.join(outsideParent, 'run-ancestor-empty'), { recursive: true });

      const stateDir = path.join(repo.root, '.sdw', 'state');
      const doneDir = path.join(stateDir, '00800-done');
      fs.mkdirSync(doneDir, { recursive: true });

      // CR-002 exact probe: escaping symlinked empty run directory.
      const escapingRunLink = path.join(doneDir, 'run-p4-symlink');
      fs.symlinkSync(outsideEmpty, escapingRunLink);
      writeRunner(repo.root, 'cr002-escaping-run-dir', makeRunnerRec('completed', '00800-done', 'run-p4-symlink'));

      // Sibling 1: dangling symlink at run directory.
      const danglingRunLink = path.join(doneDir, 'run-p4-dangling');
      fs.symlinkSync(path.join(outside, 'does-not-exist'), danglingRunLink);
      writeRunner(repo.root, 'cr002-dangling-run-dir', makeRunnerRec('completed', '00800-done', 'run-p4-dangling'));

      // Sibling 2: internal symlink at run directory pointing to another empty dir inside stateDir.
      const internalEmpty = path.join(doneDir, 'run-real-empty-target');
      fs.mkdirSync(internalEmpty, { recursive: true });
      fs.symlinkSync(internalEmpty, path.join(doneDir, 'run-p4-internal-symlink'));
      writeRunner(repo.root, 'cr002-internal-symlink-run-dir', makeRunnerRec('completed', '00800-done', 'run-p4-internal-symlink'));

      // Sibling 3: symlinked spec parent directory escaping outside project root (both absent and empty child).
      fs.symlinkSync(outsideParent, path.join(stateDir, '00801-archived-alpha'));
      writeRunner(repo.root, 'cr002-ancestor-symlink-absent', makeRunnerRec('completed', '00801-archived-alpha', 'run-ancestor-absent'));
      writeRunner(repo.root, 'cr002-ancestor-symlink-empty', makeRunnerRec('completed', '00801-archived-alpha', 'run-ancestor-empty'));

      // Sibling 4: nested evidenceFile inside non-empty run directory (sub/ absent, sibling file present).
      const nestedRunDir = path.join(doneDir, 'run-p4-nested');
      writeCleanupJson(path.join(nestedRunDir, 'sibling.json'), { keep: true });
      writeRunner(repo.root, 'cr002-nested-nonempty', {
        dispatchId: 'cr002-nested',
        role: 'test',
        status: 'completed',
        endedAt: '2026-12-29T00:00:00.000Z',
        evidenceFile: '.sdw/state/00800-done/run-p4-nested/sub/task-task-1.evidence.json'
      });

      // Sibling 5: dangling escaping symlink at ship-pr-*.log.
      const danglingShipRel = shipPrRel('run-1798573689111-00800-done');
      fs.symlinkSync(path.join(outside, 'nonexistent-ship-pr.log'), shipPrAbs(repo.root, 'run-1798573689111-00800-done'));

      // Control: normal absent run directory under real spec dir still resolves disposable.
      const controlRel = runnerRel('cr002-control-absent');
      writeRunner(repo.root, 'cr002-control-absent', makeRunnerRec('completed', '00800-done', 'run-p4-normal-absent'));

      const scan = scanProject(repo.root);
      const plan = buildPlan(scan, 'plan-00539-cr002');
      assert.equal(entryOf(scan, controlRel).category, 'disposable', 'real absent run-dir control resolves disposable');
      assert.equal(scan.disposablePaths.includes(controlRel), true);
      assert.equal(plan.disposablePaths.includes(controlRel), true);

      const keptRunners = [
        'cr002-escaping-run-dir',
        'cr002-dangling-run-dir',
        'cr002-internal-symlink-run-dir',
        'cr002-ancestor-symlink-absent',
        'cr002-ancestor-symlink-empty',
        'cr002-nested-nonempty'
      ];
      for (const name of keptRunners) {
        const rel = runnerRel(name);
        assert.equal(entryOf(scan, rel).category, 'keep', `${name}: symlinked or non-empty run dir stays keep`);
        assert.equal(scan.disposablePaths.includes(rel), false, `${name}: never in disposablePaths`);
        assert.equal(plan.disposablePaths.includes(rel), false, `${name}: never in plan.disposablePaths`);
      }

      const danglingShipEntry = entryOf(scan, danglingShipRel);
      assert.equal(danglingShipEntry.category, 'warn', 'dangling escaping ship-pr symlink stays warn');
      assert.equal(danglingShipEntry.reason, 'path resolves outside the project root through a symlink');
      assert.match(danglingShipEntry.evidence, /confinement/);
      for (const escapeRel of [
        danglingShipRel,
        '.sdw/state/00800-done/run-p4-symlink',
        '.sdw/state/00800-done/run-p4-dangling',
        '.sdw/state/00801-archived-alpha'
      ]) {
        assert.equal(entryOf(scan, escapeRel).category, 'warn', `${escapeRel}: escaping symlink stays warn`);
        assert.equal(scan.disposablePaths.includes(escapeRel), false, `${escapeRel}: never disposable`);
        assert.equal(plan.disposablePaths.includes(escapeRel), false, `${escapeRel}: never in plan`);
      }

      // Also verify applyPlan confinement refuses a crafted plan targeting a dangling escaping symlink.
      const forgedPlan = cleanupCore.buildPlan({
        entries: [{ path: danglingShipRel, category: 'disposable', reason: 'forged', evidence: 'forged', action: 'delete' }]
      }, 'plan-00539-cr002-forged');
      assert.throws(
        () => cleanupCore.applyPlan(forgedPlan, { yes: true, planId: forgedPlan.planId }, {
          root: repo.root,
          scan: { entries: [{ path: danglingShipRel, category: 'disposable', reason: 'forged', evidence: 'forged', action: 'delete' }], worktrees: [] }
        }),
        /escaping the project root/,
        'applyPlan confinement refuses dangling escaping symlinks'
      );
      assert.equal(fs.existsSync(outsideEmpty), true, 'external empty directory stays untouched');
      assert.equal(fs.lstatSync(escapingRunLink).isSymbolicLink(), true, 'escaping symlink stays intact');
    } finally {
      repo.cleanup();
      fs.rmSync(outside, { recursive: true, force: true });
    }
  });

  await t.test('00572 AC2/AC3/NS2: sdw-batch emits a single-line notice when primary .sdw/config.json changes between items and stays silent when unchanged', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-00572-'));
    try {
      const cfgPath = path.join(root, '.sdw', 'config.json');
      fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
      const writeCfg = (idleTimeoutMs) => fs.writeFileSync(cfgPath, JSON.stringify({
        specsDir: '{projectRoot}/.sdw/specs',
        runner: { idleTimeoutMs }
      }, null, 2), 'utf8');
      writeCfg(300000);

      const alpha = writeSpec(root, '00001-alpha.md', '00001-alpha');
      const beta = writeSpec(root, '00002-beta.md', '00002-beta');
      const gamma = writeSpec(root, '00003-gamma.md', '00003-gamma');

      let count = 0;
      const { result, logs } = captureLogs(() => queue.runBatch([alpha, beta, gamma], {
        root,
        noSync: true,
        _invoke: ({ runId }) => {
          count += 1;
          writeState(root, runId, 'completed', { deliveryCommit: `c-${count}` });
          if (count === 1) {
            // Mutate reloadable runner timeout between item 1 and item 2 only.
            writeCfg(12345);
          }
          return 0;
        }
      }));

      assert.equal(result, 0, 'batch must succeed with valid config reload');
      const notices = logs.filter((line) => /config\.json reloaded/.test(line));
      assert.equal(notices.length, 1, `AC2/AC3/NS2: expected exactly 1 reload notice across 3 items, got: ${JSON.stringify(notices)}`);
      assert.match(notices[0], /runner/, `AC2: notice must name changed key runner, got: ${notices[0]}`);
      const manifest = queue.loadManifest(queue.loadConfig(root));
      assert.equal(typeof manifest.lastConfigDigest, 'string', 'AC2: manifest must persist lastConfigDigest');
      assert.ok(manifest.lastConfigDigest.length > 0, 'AC2: persisted manifest lastConfigDigest must be non-empty');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('00572 AC4/NS3/NS4: sdw-batch fails closed (exit 1) on malformed JSON and schema-invalid runner timeout between items without delegating next item, and recovers on resume', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-00572-fail-'));
    try {
      const cfgPath = path.join(root, '.sdw', 'config.json');
      fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
      const writeRaw = (text) => fs.writeFileSync(cfgPath, text, 'utf8');
      writeRaw(JSON.stringify({
        specsDir: '{projectRoot}/.sdw/specs',
        runner: { idleTimeoutMs: 300000 }
      }, null, 2));

      const alpha = writeSpec(root, '00001-alpha.md', '00001-alpha');
      const beta = writeSpec(root, '00002-beta.md', '00002-beta');

      let count = 0;
      const invoke = ({ runId }) => {
        count += 1;
        writeState(root, runId, 'completed', { deliveryCommit: `c-${count}` });
        if (count === 1) {
          writeRaw('{ invalid json');
        }
        return 0;
      };

      // NS3 (AC4): malformed JSON fails closed before item 2 delegation.
      const run1 = captureLogs(() => queue.runBatch([alpha, beta], {
        root,
        noSync: true,
        _invoke: invoke
      }));
      assert.equal(run1.result, 1, `AC4/NS3: batch must exit 1 on malformed JSON, got ${run1.result}`);
      assert.equal(count, 1, 'AC4/NS3: malformed JSON must not delegate item 2');
      assert.match(run1.logs.join('\n'), /invalid|json|parse|syntax/i, `AC4/NS3: logs must name parse error, got: ${run1.logs.join('\n')}`);

      // NS4 (AC4): schema-invalid runner timeout fails closed before item 2 delegation.
      writeRaw(JSON.stringify({
        specsDir: '{projectRoot}/.sdw/specs',
        runner: { idleTimeoutMs: -500 }
      }, null, 2));
      const run2 = captureLogs(() => queue.resumeBatch({
        root,
        noSync: true,
        _invoke: invoke
      }));
      assert.equal(run2.result, 1, `AC4/NS4: batch resume must exit 1 on schema-invalid runner timeout, got ${run2.result}`);
      assert.equal(count, 1, 'AC4/NS4: schema-invalid config must not delegate item 2');
      assert.match(run2.logs.join('\n'), /runner|idleTimeoutMs|positive|schema|invalid/i, `AC4/NS4: logs must name schema/runner error, got: ${run2.logs.join('\n')}`);

      // Recovery: fixing .sdw/config.json allows resumeBatch to delegate item 2 cleanly.
      writeRaw(JSON.stringify({
        specsDir: '{projectRoot}/.sdw/specs',
        runner: { idleTimeoutMs: 42000 }
      }, null, 2));
      const run3 = captureLogs(() => queue.resumeBatch({
        root,
        noSync: true,
        _invoke: invoke
      }));
      assert.equal(run3.result, 0, `AC4 recovery: batch resume must succeed after config fix, got ${run3.result}`);
      assert.equal(count, 2, 'AC4 recovery: item 2 must be delegated after config fix');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('00572 AC4: falsy non-object JSON config roots (null, false, 0, "") fail closed at every batch config reader', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-00572-root-'));
    try {
      const cfgPath = path.join(root, '.sdw', 'config.json');
      fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
      for (const content of ['null', 'false', '0', '""']) {
        fs.writeFileSync(cfgPath, content, 'utf8');
        assert.throws(() => queue.loadConfig(root), /invalid \.sdw\/config\.json: expected a JSON object/, `loadConfig must reject root ${content}`);
        assert.throws(() => queue.readReloadableSnapshot(root), /invalid \.sdw\/config\.json: expected a JSON object/, `readReloadableSnapshot must reject root ${content}`);
        assert.throws(() => cli.multiAgentPreflightForBatch(root), /invalid \.sdw\/config\.json: expected a JSON object/, `multiAgentPreflightForBatch must reject root ${content}`);
      }
      fs.writeFileSync(cfgPath, '{}', 'utf8');
      queue.loadConfig(root);
      queue.readReloadableSnapshot(root);
      assert.deepStrictEqual(
        cli.multiAgentPreflightForBatch(root),
        { ok: true, skipped: true, failures: [] },
        'empty-object config root stays accepted and skips multi-agent preflight'
      );
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('00572 AC5/AC6/NS6/INV2: sdw-batch reloads primary .sdw/config.json between items while preserving locked manifest.policy snapshots (acLimit, targetFileLimit, loop)', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-00572-lock-'));
    try {
      const cfgPath = path.join(root, '.sdw', 'config.json');
      fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
      const writeCfg = (cfg) => fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');
      writeCfg({
        specsDir: '{projectRoot}/.sdw/specs',
        turboBatch: 'auto',
        turboGuardrailMaxAcs: 6,
        turboGuardrailMaxTargetFiles: 4,
        activeProfile: 'baseline',
        enableMultiAgent: false,
        runner: { idleTimeoutMs: 300000 }
      });

      const alpha = writeSpec(root, '00001-alpha.md', '00001-alpha');
      const beta = writeSpec(root, '00002-beta.md', '00002-beta');

      let count = 0;
      let digestBefore = null;
      let policyBefore = null;
      const { result, logs } = captureLogs(() => queue.runBatch([alpha, beta], {
        root,
        noSync: true,
        _invoke: ({ runId }) => {
          count += 1;
          writeState(root, runId, 'completed', { deliveryCommit: `c-${count}` });
          if (count === 1) {
            const m = queue.loadManifest(queue.loadConfig(root));
            digestBefore = m.lastConfigDigest;
            policyBefore = structuredClone(m.policy);
            // Mutate both reloadable keys and locked policy keys between item 1 and item 2.
            writeCfg({
              specsDir: '{projectRoot}/.sdw/specs',
              turboBatch: 'off',
              turboGuardrailMaxAcs: 99,
              turboGuardrailMaxTargetFiles: 99,
              activeProfile: 'updated',
              enableMultiAgent: false,
              runner: { idleTimeoutMs: 11111 }
            });
          }
          return 0;
        }
      }));

      assert.equal(result, 0, 'AC6: batch must succeed with updated valid config between items');
      assert.equal(count, 2, 'AC6: both queued items must be delegated');
      const manifestAfter = queue.loadManifest(queue.loadConfig(root));
      assert.notEqual(manifestAfter.lastConfigDigest, digestBefore, 'AC6: manifest lastConfigDigest must update on reloadable change');
      assert.deepEqual(manifestAfter.policy.acLimit, policyBefore.acLimit, 'AC5/AC6/NS6/INV2: manifest.policy.acLimit must stay locked');
      assert.deepEqual(manifestAfter.policy.targetFileLimit, policyBefore.targetFileLimit, 'AC5/AC6/NS6/INV2: manifest.policy.targetFileLimit must stay locked');
      assert.deepEqual(manifestAfter.policy.loop, policyBefore.loop, 'AC5/AC6/NS6/INV2: manifest.policy.loop must stay locked');
      assert.deepEqual(manifestAfter.policy.turboBatch, policyBefore.turboBatch, 'AC5/AC6/NS6/INV2: manifest.policy.turboBatch must stay locked');
      assert.match(logs.filter((l) => /config\.json reloaded/.test(l)).join('\n'), /activeProfile|runner/,
        'AC6: reload notice must name changed reloadable keys');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('CR-004: sdw-batch boundary validation resolves harness explicit-adapter-first, ignoring contradictory session markers', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-cr004-'));
    try {
      const cfgPath = path.join(root, '.sdw', 'config.json');
      fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
      const writeCfg = (adapter, profile) => fs.writeFileSync(cfgPath, JSON.stringify({
        specsDir: '{projectRoot}/.sdw/specs',
        harness: { adapter },
        enableMultiAgent: false,
        activeProfile: profile,
        profiles: { [profile]: { test: { model: 'gemini-2.5-pro', effort: 'high' } } },
        llmConfig: { test: { model: 'gemini-2.5-pro', effort: 'high' } }
      }, null, 2), 'utf8');
      const config = { root, stateDir: path.join(root, '.sdw', 'state'), specsDir: path.join(root, '.sdw', 'specs') };

      writeCfg('antigravity', 'antigravity');
      const manifestOk = { batchId: 'cr004-ok', lastConfigDigest: 'prior-cr004', lastConfigSnapshot: null };
      const okRun = captureLogs(() => queue.reloadBatchConfigAtBoundary({
        config,
        manifest: manifestOk,
        options: { env: { OPENCODE_SESSION_ID: 'cr004-session' } }
      }));
      assert.notEqual(manifestOk.lastConfigDigest, 'prior-cr004',
        'CR-004: pinned antigravity adapter with a gemini profile must pass under an opencode session env and update the digest');

      writeCfg('opencode', 'antigravity');
      const manifestBad = { batchId: 'cr004-bad', lastConfigDigest: manifestOk.lastConfigDigest, lastConfigSnapshot: manifestOk.lastConfigSnapshot };
      assert.throws(
        () => queue.reloadBatchConfigAtBoundary({
          config,
          manifest: manifestBad,
          options: { env: { ANTIGRAVITY_CONVERSATION_ID: 'cr004-session' } }
        }),
        /incompatible \(model, agent\) binding/,
        'CR-004: pinned opencode adapter with a gemini profile must fail closed under an antigravity session env'
      );
      assert.equal(manifestBad.lastConfigDigest, manifestOk.lastConfigDigest,
        'CR-004: failed boundary validation must not mutate the manifest digest');
      void okRun;
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('00605 AC1: reconciling an awaiting_merge item on MERGED PR updates failed and awaiting_merge run states to completed while preserving Step 8 error', () => {
    for (const priorStatus of ['failed', 'awaiting_merge']) {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-batch-00605-${priorStatus}-`));
      try {
        const specFile = writeSpec(root, '00598-alpha.md', '00598-alpha');
        const cfgPath = path.join(root, '.sdw', 'config.json');
        fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
        fs.writeFileSync(cfgPath, JSON.stringify({
          specsDir: '{projectRoot}/.sdw/specs',
          branching: { autoMerge: true }
        }, null, 2), 'utf8');

        const config = queue.loadConfig(root);
        const runId = `run-00605-${priorStatus}`;
        const priorError = 'Pull request did not converge: 2 failing check(s), 1 active thread(s) remain';
        const statePath = path.join(root, '.sdw', 'state', `${runId}.state.json`);
        fs.mkdirSync(path.dirname(statePath), { recursive: true });
        fs.writeFileSync(statePath, JSON.stringify({
          runId,
          status: priorStatus,
          specSlug: '00598-alpha',
          deliveryCommit: 'commit-00598',
          branch: 'feature/00598-alpha',
          pullRequest: { number: 601, state: 'OPEN', url: 'https://example.invalid/pull/601' },
          steps: {
            '8': {
              name: 'pr_preparation',
              status: priorStatus === 'failed' ? 'failed' : 'awaiting_merge',
              output: { error: priorError }
            }
          }
        }, null, 2), 'utf8');

        const manifest = queue.createManifest({ specs: [specFile], options: { batchId: `batch-00605-${priorStatus}` }, config });
        manifest.status = 'paused';
        manifest.queue[0].status = 'awaiting_merge';
        manifest.queue[0].runId = runId;
        manifest.queue[0].deliveryCommit = 'commit-00598';
        manifest.queue[0].branch = 'feature/00598-alpha';
        manifest.queue[0].pullRequest = { number: 601, state: 'OPEN', url: 'https://example.invalid/pull/601' };
        manifest.queue[0].prNumber = 601;
        manifest.queue[0].prState = 'OPEN';
        queue.saveManifest(config, manifest);

        // Ordering check: while PR is still OPEN, run state must NOT be reconciled to completed.
        const { result: openCode } = captureLogs(() => queue.resumeBatch(manifest.batchId, {
          root,
          noSync: true,
          autoMerge: true,
          observePullRequest: () => ({ number: 601, state: 'OPEN', merged: false }),
          _invoke: () => { throw new Error('must not re-invoke'); }
        }));
        assert.equal(openCode, 1, `AC1 (${priorStatus}): OPEN PR keeps batch paused`);
        const stillUnchanged = JSON.parse(fs.readFileSync(statePath, 'utf8'));
        assert.equal(stillUnchanged.status, priorStatus, `AC1 (${priorStatus}): OPEN PR must not transition run state`);
        assert.equal(stillUnchanged.steps['8'].reconciledFrom, undefined, `AC1 (${priorStatus}): OPEN PR must not stamp reconciledFrom`);

        // Now PR is observed MERGED: run state must transition to completed and preserve Step 8 error.
        const { result: mergedCode } = captureLogs(() => queue.resumeBatch(manifest.batchId, {
          root,
          noSync: true,
          autoMerge: true,
          observePullRequest: () => ({ number: 601, state: 'MERGED', merged: true }),
          _invoke: () => { throw new Error('must not re-invoke'); }
        }));
        assert.equal(mergedCode, 0, `AC1 (${priorStatus}): MERGED PR completes batch`);
        const afterManifest = queue.loadManifest(config, manifest.batchId);
        assert.equal(afterManifest.queue[0].status, 'completed', `AC1 (${priorStatus}): batch item is completed`);
        const afterState = JSON.parse(fs.readFileSync(statePath, 'utf8'));
        assert.equal(afterState.status, 'completed', `AC1 (${priorStatus}): run state status must reconcile to completed`);
        assert.equal(afterState.steps['8'].reconciledFrom, priorStatus, `AC1 (${priorStatus}): steps[8].reconciledFrom must record prior status`);
        assert.equal(afterState.steps['8'].output.error, priorError, `AC1 (${priorStatus}): prior Step 8 error must be preserved verbatim`);
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }
  });

  await t.test('00605 AC1/INV: reconciling an already-completed run state is a no-op', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-00605-noop-'));
    try {
      const specFile = writeSpec(root, '00598-noop.md', '00598-noop');
      const cfgPath = path.join(root, '.sdw', 'config.json');
      fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
      fs.writeFileSync(cfgPath, JSON.stringify({
        specsDir: '{projectRoot}/.sdw/specs',
        branching: { autoMerge: true }
      }, null, 2), 'utf8');

      const config = queue.loadConfig(root);
      const runId = 'run-00605-already-completed';
      const priorError = 'Pull request did not converge: 1 failing check(s), 0 active thread(s) remain';
      const statePath = path.join(root, '.sdw', 'state', `${runId}.state.json`);
      fs.mkdirSync(path.dirname(statePath), { recursive: true });
      const initialState = {
        runId,
        status: 'completed',
        specSlug: '00598-noop',
        deliveryCommit: 'commit-noop',
        branch: 'feature/00598-noop',
        pullRequest: { number: 602, state: 'MERGED', url: 'https://example.invalid/pull/602' },
        steps: {
          '8': {
            name: 'pr_preparation',
            status: 'completed',
            reconciledFrom: 'failed',
            output: { error: priorError }
          }
        }
      };
      fs.writeFileSync(statePath, JSON.stringify(initialState, null, 2), 'utf8');

      const manifest = queue.createManifest({ specs: [specFile], options: { batchId: 'batch-00605-noop' }, config });
      manifest.status = 'paused';
      manifest.queue[0].status = 'awaiting_merge';
      manifest.queue[0].runId = runId;
      manifest.queue[0].pullRequest = { number: 602, state: 'OPEN', url: 'https://example.invalid/pull/602' };
      manifest.queue[0].prNumber = 602;
      manifest.queue[0].prState = 'OPEN';
      queue.saveManifest(config, manifest);

      const { result } = captureLogs(() => queue.resumeBatch(manifest.batchId, {
        root,
        noSync: true,
        autoMerge: true,
        observePullRequest: () => ({ number: 602, state: 'MERGED', merged: true }),
        _invoke: () => { throw new Error('must not re-invoke'); }
      }));
      assert.equal(result, 0);
      const afterState = JSON.parse(fs.readFileSync(statePath, 'utf8'));
      assert.deepEqual(afterState, initialState, 'AC1/INV: already-completed run state must be unchanged');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('00605 AC3: missing or unreadable run state file completes batch reconciliation without throwing and records a diagnostic note', () => {
    for (const mode of ['missing', 'corrupt']) {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-batch-00605-${mode}-`));
      try {
        const specFile = writeSpec(root, `00598-${mode}.md`, `00598-${mode}`);
        const cfgPath = path.join(root, '.sdw', 'config.json');
        fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
        fs.writeFileSync(cfgPath, JSON.stringify({
          specsDir: '{projectRoot}/.sdw/specs',
          branching: { autoMerge: true }
        }, null, 2), 'utf8');

        const config = queue.loadConfig(root);
        const runId = mode === 'missing' ? 'run-00605-case-a' : 'run-00605-case-b';
        const statePath = path.join(root, '.sdw', 'state', `${runId}.state.json`);
        fs.mkdirSync(path.dirname(statePath), { recursive: true });
        if (mode === 'corrupt') {
          fs.writeFileSync(statePath, '{not valid json', 'utf8');
        }

        const manifest = queue.createManifest({ specs: [specFile], options: { batchId: `batch-00605-ac3-${mode}` }, config });
        manifest.status = 'paused';
        manifest.queue[0].status = 'awaiting_merge';
        manifest.queue[0].runId = runId;
        manifest.queue[0].pullRequest = { number: 603, state: 'OPEN', url: 'https://example.invalid/pull/603' };
        manifest.queue[0].prNumber = 603;
        manifest.queue[0].prState = 'OPEN';
        queue.saveManifest(config, manifest);

        const { result, logs } = captureLogs(() => queue.resumeBatch(manifest.batchId, {
          root,
          noSync: true,
          autoMerge: true,
          observePullRequest: () => ({ number: 603, state: 'MERGED', merged: true }),
          _invoke: () => { throw new Error('must not re-invoke'); }
        }));
        assert.equal(result, 0, `AC3 (${mode}): reconciliation must complete without throwing`);
        const afterManifest = queue.loadManifest(config, manifest.batchId);
        assert.equal(afterManifest.queue[0].status, 'completed', `AC3 (${mode}): batch item reconciles to completed`);
        const diagnosticSource = `${logs.join('\n')}\n${JSON.stringify(afterManifest.queue[0].runStateReconciliation || '')}`;
        assert.match(diagnosticSource, /run[- ]state.*(missing|unreadable|not found|invalid|skip|could not|failed)|reconcil.*(missing|unreadable|not found|invalid|skip|could not|failed)/i,
          `AC3 (${mode}): reconciliation must record a diagnostic note when run state is ${mode}`);
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }
  });

  await t.test('CR-001 (00605 fix round 1): traversal and symlinked runIds do not reconcile state outside the state dir', () => {
    for (const mode of ['traversal', 'symlink']) {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-batch-00605-cr001-${mode}-`));
      try {
        const specFile = writeSpec(root, `00598-cr001-${mode}.md`, `00598-cr001-${mode}`);
        const cfgPath = path.join(root, '.sdw', 'config.json');
        fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
        fs.writeFileSync(cfgPath, JSON.stringify({
          specsDir: '{projectRoot}/.sdw/specs',
          branching: { autoMerge: true }
        }, null, 2), 'utf8');

        const config = queue.loadConfig(root);
        const stateDir = path.join(root, '.sdw', 'state');
        fs.mkdirSync(stateDir, { recursive: true });
        const runId = mode === 'traversal' ? '../../evil-outside' : 'run-00605-symlink-escape';
        const targetPath = mode === 'traversal'
          ? path.join(root, 'evil-outside.state.json')
          : path.join(root, 'outside-target.state.json');
        const targetState = {
          runId: 'evil-outside',
          status: 'failed',
          specSlug: '00598-cr001',
          steps: {
            '8': {
              name: 'pr_preparation',
              status: 'failed',
              output: { error: 'sentinel-outside-state' }
            }
          }
        };
        fs.writeFileSync(targetPath, JSON.stringify(targetState, null, 2), 'utf8');
        if (mode === 'symlink') {
          fs.symlinkSync(targetPath, path.join(stateDir, `${runId}.state.json`));
        }

        const manifest = queue.createManifest({ specs: [specFile], options: { batchId: `batch-00605-cr001-${mode}` }, config });
        manifest.status = 'paused';
        manifest.queue[0].status = 'awaiting_merge';
        manifest.queue[0].runId = runId;
        manifest.queue[0].pullRequest = { number: 604, state: 'OPEN', url: 'https://example.invalid/pull/604' };
        manifest.queue[0].prNumber = 604;
        manifest.queue[0].prState = 'OPEN';
        queue.saveManifest(config, manifest);

        const { result, logs } = captureLogs(() => queue.resumeBatch(manifest.batchId, {
          root,
          noSync: true,
          autoMerge: true,
          observePullRequest: () => ({ number: 604, state: 'MERGED', merged: true }),
          _invoke: () => { throw new Error('must not re-invoke'); }
        }));
        assert.equal(result, 0, `CR-001 (${mode}): MERGED reconciliation completes the batch item without throwing`);
        const afterManifest = queue.loadManifest(config, manifest.batchId);
        assert.equal(afterManifest.queue[0].status, 'completed', `CR-001 (${mode}): batch item completes`);
        assert.deepEqual(JSON.parse(fs.readFileSync(targetPath, 'utf8')), targetState,
          `CR-001 (${mode}): state file outside the state dir must be unchanged`);
        const diagnosticSource = `${logs.join('\n')}\n${JSON.stringify(afterManifest.queue[0].runStateReconciliation || '')}`;
        assert.match(diagnosticSource, /invalid runId|escapes state dir/i,
          `CR-001 (${mode}): reconciliation records a diagnostic (${mode})`);
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }
  });

  await t.test('CR-003 (00605 fix round 1): degenerate run-state shapes are diagnosed and left unchanged, not silently skipped or normalized', () => {
    const cases = {
      'missing-status': {
        makeState: (runId) => ({
          runId,
          specSlug: '00598-cr003',
          steps: { '8': { name: 'pr_preparation', status: 'failed', output: { error: 'sentinel' } } }
        }),
        diagnostic: /invalid \(missing status\)/i
      },
      'steps-array': {
        makeState: (runId) => ({
          runId,
          status: 'failed',
          specSlug: '00598-cr003',
          steps: ['junk', { note: 'keep-me' }]
        }),
        diagnostic: /invalid \(steps\)/i
      },
      'step8-string': {
        makeState: (runId) => ({
          runId,
          status: 'failed',
          specSlug: '00598-cr003',
          steps: { '8': 'junk' }
        }),
        diagnostic: /invalid \(steps\[8\]\)/i
      }
    };
    for (const [mode, fixture] of Object.entries(cases)) {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-batch-00605-cr003-${mode}-`));
      try {
        const specFile = writeSpec(root, `00598-cr003-${mode}.md`, `00598-cr003-${mode}`);
        const cfgPath = path.join(root, '.sdw', 'config.json');
        fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
        fs.writeFileSync(cfgPath, JSON.stringify({
          specsDir: '{projectRoot}/.sdw/specs',
          branching: { autoMerge: true }
        }, null, 2), 'utf8');

        const config = queue.loadConfig(root);
        const runId = `run-00605-cr003-${mode}`;
        const statePath = path.join(root, '.sdw', 'state', `${runId}.state.json`);
        fs.mkdirSync(path.dirname(statePath), { recursive: true });
        const initialState = fixture.makeState(runId);
        fs.writeFileSync(statePath, JSON.stringify(initialState, null, 2), 'utf8');

        const manifest = queue.createManifest({ specs: [specFile], options: { batchId: `batch-00605-cr003-${mode}` }, config });
        manifest.status = 'paused';
        manifest.queue[0].status = 'awaiting_merge';
        manifest.queue[0].runId = runId;
        manifest.queue[0].pullRequest = { number: 605, state: 'OPEN', url: 'https://example.invalid/pull/605' };
        manifest.queue[0].prNumber = 605;
        manifest.queue[0].prState = 'OPEN';
        queue.saveManifest(config, manifest);

        const { result, logs } = captureLogs(() => queue.resumeBatch(manifest.batchId, {
          root,
          noSync: true,
          autoMerge: true,
          observePullRequest: () => ({ number: 605, state: 'MERGED', merged: true }),
          _invoke: () => { throw new Error('must not re-invoke'); }
        }));
        assert.equal(result, 0, `CR-003 (${mode}): MERGED reconciliation completes without throwing`);
        const afterManifest = queue.loadManifest(config, manifest.batchId);
        assert.equal(afterManifest.queue[0].status, 'completed', `CR-003 (${mode}): batch item completes`);
        assert.deepEqual(JSON.parse(fs.readFileSync(statePath, 'utf8')), initialState,
          `CR-003 (${mode}): degenerate run state must be unchanged (no silent skip, no destructive normalization)`);
        const diagnosticSource = `${logs.join('\n')}\n${JSON.stringify(afterManifest.queue[0].runStateReconciliation || '')}`;
        assert.match(diagnosticSource, fixture.diagnostic,
          `CR-003 (${mode}): reconciliation records a diagnostic for the degenerate shape`);
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }
  });

  await t.test('CR-001 (00605 fix round 2): in-dir symlink, hardlink and internal-runId aliases do not overwrite or adopt a sibling run state', () => {
    for (const mode of ['symlink', 'hardlink', 'mismatch']) {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-batch-00605-cr001r2-${mode}-`));
      try {
        const specFile = writeSpec(root, `00598-cr001r2-${mode}.md`, `00598-cr001r2-${mode}`);
        const cfgPath = path.join(root, '.sdw', 'config.json');
        fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
        fs.writeFileSync(cfgPath, JSON.stringify({
          specsDir: '{projectRoot}/.sdw/specs',
          branching: { autoMerge: true }
        }, null, 2), 'utf8');

        const config = queue.loadConfig(root);
        const stateDir = path.join(root, '.sdw', 'state');
        fs.mkdirSync(stateDir, { recursive: true });
        const victimId = 'run-00605-victim';
        const aliasId = 'run-00605-alias';
        const victimPath = path.join(stateDir, `${victimId}.state.json`);
        const aliasPath = path.join(stateDir, `${aliasId}.state.json`);
        const victimState = {
          runId: victimId,
          status: 'failed',
          specSlug: '00598-cr001r2',
          steps: {
            '8': {
              name: 'pr_preparation',
              status: 'failed',
              output: { error: 'sentinel-victim-state' }
            }
          }
        };
        fs.writeFileSync(victimPath, JSON.stringify(victimState, null, 2), 'utf8');
        let aliasState = null;
        if (mode === 'symlink') {
          fs.symlinkSync(victimPath, aliasPath);
        } else if (mode === 'hardlink') {
          fs.linkSync(victimPath, aliasPath);
        } else {
          aliasState = {
            runId: victimId,
            status: 'failed',
            specSlug: '00598-cr001r2',
            steps: {
              '8': {
                name: 'pr_preparation',
                status: 'failed',
                output: { error: 'sentinel-alias-mismatch' }
              }
            }
          };
          fs.writeFileSync(aliasPath, JSON.stringify(aliasState, null, 2), 'utf8');
        }

        const manifest = queue.createManifest({ specs: [specFile], options: { batchId: `batch-00605-cr001r2-${mode}` }, config });
        manifest.status = 'paused';
        manifest.queue[0].status = 'awaiting_merge';
        manifest.queue[0].runId = aliasId;
        manifest.queue[0].pullRequest = { number: 606, state: 'OPEN', url: 'https://example.invalid/pull/606' };
        manifest.queue[0].prNumber = 606;
        manifest.queue[0].prState = 'OPEN';
        queue.saveManifest(config, manifest);

        const { result, logs } = captureLogs(() => queue.resumeBatch(manifest.batchId, {
          root,
          noSync: true,
          autoMerge: true,
          observePullRequest: () => ({ number: 606, state: 'MERGED', merged: true }),
          _invoke: () => { throw new Error('must not re-invoke'); }
        }));
        assert.equal(result, 0, `CR-001 round 2 (${mode}): MERGED reconciliation completes the batch item without throwing`);
        const afterManifest = queue.loadManifest(config, manifest.batchId);
        assert.equal(afterManifest.queue[0].status, 'completed', `CR-001 round 2 (${mode}): batch item completes`);
        assert.equal(afterManifest.queue[0].runId, aliasId,
          `CR-001 round 2 (${mode}): batch item must not adopt the sibling runId`);
        assert.deepEqual(JSON.parse(fs.readFileSync(victimPath, 'utf8')), victimState,
          `CR-001 round 2 (${mode}): sibling victim run state must be unchanged`);
        if (aliasState) {
          assert.deepEqual(JSON.parse(fs.readFileSync(aliasPath, 'utf8')), aliasState,
            `CR-001 round 2 (${mode}): identity-mismatched alias run state must be unchanged`);
        }
        const diagnosticSource = `${logs.join('\n')}\n${JSON.stringify(afterManifest.queue[0].runStateReconciliation || '')}`;
        assert.match(diagnosticSource, /escapes state dir|identity mismatch/i,
          `CR-001 round 2 (${mode}): reconciliation records an alias diagnostic`);
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }
  });

  await t.test('CR-001 (00605 fix round 3): FIFO at the run-state path does not hang and completes with an escapes-state-dir diagnostic', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-00605-cr001r3-fifo-'));
    try {
      const specFile = writeSpec(root, '00598-cr001r3-fifo.md', '00598-cr001r3-fifo');
      const cfgPath = path.join(root, '.sdw', 'config.json');
      fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
      fs.writeFileSync(cfgPath, JSON.stringify({
        specsDir: '{projectRoot}/.sdw/specs',
        branching: { autoMerge: true }
      }, null, 2), 'utf8');

      const config = queue.loadConfig(root);
      const runId = 'run-00605-cr001r3-fifo';
      const stateDir = path.join(root, '.sdw', 'state');
      fs.mkdirSync(stateDir, { recursive: true });
      const statePath = path.join(stateDir, `${runId}.state.json`);
      const mkfifo = spawnSync('mkfifo', [statePath], { encoding: 'utf8' });
      assert.equal(mkfifo.status, 0, `CR-001 round 3: mkfifo must succeed: ${mkfifo.stderr || ''}`);

      const manifest = queue.createManifest({ specs: [specFile], options: { batchId: 'batch-00605-cr001r3-fifo' }, config });
      manifest.status = 'paused';
      manifest.queue[0].status = 'awaiting_merge';
      manifest.queue[0].runId = runId;
      manifest.queue[0].pullRequest = { number: 607, state: 'OPEN', url: 'https://example.invalid/pull/607' };
      manifest.queue[0].prNumber = 607;
      manifest.queue[0].prState = 'OPEN';
      queue.saveManifest(config, manifest);

      const { result, logs } = captureLogs(() => queue.resumeBatch(manifest.batchId, {
        root,
        noSync: true,
        autoMerge: true,
        observePullRequest: () => ({ number: 607, state: 'MERGED', merged: true }),
        _invoke: () => { throw new Error('must not re-invoke'); }
      }));
      assert.equal(result, 0, 'CR-001 round 3: FIFO run state must not hang MERGED reconciliation');
      const afterManifest = queue.loadManifest(config, manifest.batchId);
      assert.equal(afterManifest.queue[0].status, 'completed', 'CR-001 round 3: batch item completes');
      assert.equal(fs.statSync(statePath).isFile(), false, 'CR-001 round 3: FIFO is left in place, not read or overwritten');
      const diagnosticSource = `${logs.join('\n')}\n${JSON.stringify(afterManifest.queue[0].runStateReconciliation || '')}`;
      assert.match(diagnosticSource, /escapes state dir/i,
        'CR-001 round 3: non-regular run state records an escapes-state-dir diagnostic');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('CR-002 (00605 fix round 3): merged-sync pause still reconciles run state to completed while the queue stays paused', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-00605-cr002r3-'));
    const git = (...args) => {
      const run = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
      if (run.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${run.stderr}`);
      return String(run.stdout || '').trim();
    };
    try {
      const alpha = writeSpec(root, '00598-cr002r3-alpha.md', '00598-cr002r3-alpha');
      const beta = writeSpec(root, '00598-cr002r3-beta.md', '00598-cr002r3-beta');
      const cfgPath = path.join(root, '.sdw', 'config.json');
      fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
      fs.writeFileSync(cfgPath, JSON.stringify({
        specsDir: '{projectRoot}/.sdw/specs',
        automation: { autoMerge: true },
        branching: {
          workBranch: 'develop',
          integrationBranch: 'develop',
          syncWorkBranchAfterMerge: true,
          featurePrefix: 'feature/'
        },
        scmProvider: 'github'
      }, null, 2), 'utf8');

      git('init', '-q');
      git('config', 'user.email', 'batch-test@example.invalid');
      git('config', 'user.name', 'Batch Test');
      git('config', 'commit.gpgsign', 'false');
      fs.writeFileSync(path.join(root, 'base.txt'), 'base\n', 'utf8');
      git('add', '-A');
      git('commit', '-q', '-m', 'base');
      git('branch', '-M', 'develop');
      // Broken origin: `remote get-url` succeeds but the fetch fails, so
      // syncWorkBranchAfterMerge returns failed and (with a next item
      // pending) the queue pauses.
      git('remote', 'add', 'origin', path.join(root, 'missing-origin.git'));

      const config = queue.loadConfig(root);
      const runId = 'run-00605-cr002r3';
      const priorError = 'Pull request did not converge: 2 failing check(s), 1 active thread(s) remain';
      const statePath = path.join(root, '.sdw', 'state', `${runId}.state.json`);
      fs.mkdirSync(path.dirname(statePath), { recursive: true });
      fs.writeFileSync(statePath, JSON.stringify({
        runId,
        status: 'failed',
        specSlug: '00598-cr002r3-alpha',
        deliveryCommit: 'commit-cr002r3',
        branch: 'feature/00598-cr002r3-alpha',
        pullRequest: { number: 608, state: 'OPEN', url: 'https://example.invalid/pull/608' },
        branchingSync: {
          status: 'skipped',
          reason: 'pull request not observed as MERGED',
          workBranch: 'develop',
          integrationBranch: 'develop'
        },
        steps: {
          '8': {
            name: 'pr_preparation',
            status: 'failed',
            output: { error: priorError }
          }
        }
      }, null, 2), 'utf8');

      const manifest = queue.createManifest({ specs: [alpha, beta], options: { batchId: 'batch-00605-cr002r3' }, config });
      manifest.status = 'paused';
      manifest.queue[0].status = 'awaiting_merge';
      manifest.queue[0].runId = runId;
      manifest.queue[0].deliveryCommit = 'commit-cr002r3';
      manifest.queue[0].branch = 'feature/00598-cr002r3-alpha';
      manifest.queue[0].pullRequest = { number: 608, state: 'OPEN', url: 'https://example.invalid/pull/608' };
      manifest.queue[0].prNumber = 608;
      manifest.queue[0].prState = 'OPEN';
      queue.saveManifest(config, manifest);

      const { result } = captureLogs(() => queue.resumeBatch(manifest.batchId, {
        root,
        noSync: true,
        autoMerge: true,
        observePullRequest: () => ({ number: 608, state: 'MERGED', merged: true }),
        _invoke: () => { throw new Error('must not delegate the next item while paused'); }
      }));

      assert.equal(result, 1, 'CR-002 round 3: sync failure with a pending next item pauses the queue');
      const afterManifest = queue.loadManifest(config, manifest.batchId);
      assert.equal(afterManifest.status, 'paused', 'CR-002 round 3: manifest stays paused');
      assert.equal(afterManifest.queue[0].status, 'awaiting_merge', 'CR-002 round 3: item stays awaiting_merge on sync failure');
      assert.equal(afterManifest.queue[0].workBranchSync.status, 'failed', 'CR-002 round 3: work-branch sync failure is recorded');
      const afterState = JSON.parse(fs.readFileSync(statePath, 'utf8'));
      assert.equal(afterState.status, 'completed',
        'CR-002 round 3: observed MERGED must reconcile the failed run state even on the sync-pause path');
      assert.equal(afterState.steps['8'].reconciledFrom, 'failed', 'CR-002 round 3: reconciledFrom records the prior status');
      assert.equal(afterState.steps['8'].output.error, priorError, 'CR-002 round 3: prior Step 8 error is preserved verbatim');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('CR-003 (00605 fix round 3): non-string internal runId is diagnosed as identity mismatch and left unchanged, missing runId still reconciles', () => {
    for (const mode of ['numeric', 'missing']) {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-batch-00605-cr003r3-${mode}-`));
      try {
        const specFile = writeSpec(root, `00598-cr003r3-${mode}.md`, `00598-cr003r3-${mode}`);
        const cfgPath = path.join(root, '.sdw', 'config.json');
        fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
        fs.writeFileSync(cfgPath, JSON.stringify({
          specsDir: '{projectRoot}/.sdw/specs',
          branching: { autoMerge: true }
        }, null, 2), 'utf8');

        const config = queue.loadConfig(root);
        const runId = `run-00605-cr003r3-${mode}`;
        const priorError = 'Pull request did not converge: 1 failing check(s), 0 active thread(s) remain';
        const statePath = path.join(root, '.sdw', 'state', `${runId}.state.json`);
        fs.mkdirSync(path.dirname(statePath), { recursive: true });
        const initialState = {
          ...(mode === 'numeric' ? { runId: 123 } : {}),
          status: 'failed',
          specSlug: `00598-cr003r3-${mode}`,
          deliveryCommit: 'commit-cr003r3',
          branch: 'feature/00598-cr003r3',
          pullRequest: { number: 609, state: 'OPEN', url: 'https://example.invalid/pull/609' },
          steps: {
            '8': {
              name: 'pr_preparation',
              status: 'failed',
              output: { error: priorError }
            }
          }
        };
        fs.writeFileSync(statePath, JSON.stringify(initialState, null, 2), 'utf8');

        const manifest = queue.createManifest({ specs: [specFile], options: { batchId: `batch-00605-cr003r3-${mode}` }, config });
        manifest.status = 'paused';
        manifest.queue[0].status = 'awaiting_merge';
        manifest.queue[0].runId = runId;
        manifest.queue[0].pullRequest = { number: 609, state: 'OPEN', url: 'https://example.invalid/pull/609' };
        manifest.queue[0].prNumber = 609;
        manifest.queue[0].prState = 'OPEN';
        queue.saveManifest(config, manifest);

        const { result, logs } = captureLogs(() => queue.resumeBatch(manifest.batchId, {
          root,
          noSync: true,
          autoMerge: true,
          observePullRequest: () => ({ number: 609, state: 'MERGED', merged: true }),
          _invoke: () => { throw new Error('must not re-invoke'); }
        }));
        assert.equal(result, 0, `CR-003 round 3 (${mode}): MERGED reconciliation completes without throwing`);
        const afterManifest = queue.loadManifest(config, manifest.batchId);
        assert.equal(afterManifest.queue[0].status, 'completed', `CR-003 round 3 (${mode}): batch item completes`);
        assert.equal(afterManifest.queue[0].runId, runId,
          `CR-003 round 3 (${mode}): batch item must not adopt a non-string internal runId`);
        const afterState = JSON.parse(fs.readFileSync(statePath, 'utf8'));
        if (mode === 'numeric') {
          assert.deepEqual(afterState, initialState,
            'CR-003 round 3 (numeric): identity-mismatched run state must be unchanged, not silently rewritten');
          const diagnosticSource = `${logs.join('\n')}\n${JSON.stringify(afterManifest.queue[0].runStateReconciliation || '')}`;
          assert.match(diagnosticSource, /identity mismatch/i,
            'CR-003 round 3 (numeric): reconciliation records an identity-mismatch diagnostic');
        } else {
          assert.equal(afterState.status, 'completed',
            'CR-003 round 3 (missing): a missing internal runId remains allowed and reconciles');
          assert.equal(afterState.steps['8'].reconciledFrom, 'failed',
            'CR-003 round 3 (missing): reconciledFrom records the prior status');
          assert.equal(afterState.steps['8'].output.error, priorError,
            'CR-003 round 3 (missing): prior Step 8 error is preserved verbatim');
        }
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }
  });

  // Spec 00609: concurrent-session guard at batch/working-tree level (AC1-AC4).
  await t.test('00609 AC1: run without --force or --dry-run refuses when an in_progress or paused manifest exists', () => {
    for (const activeStatus of ['in_progress', 'paused']) {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-batch-00609-ac1-${activeStatus}-`));
      try {
        const alpha = writeSpec(root, '00001-alpha.md', '00001-alpha');
        const beta = writeSpec(root, '00002-beta.md', '00002-beta');
        const config = queue.loadConfig(root);
        const existing = queue.createManifest({
          specs: [alpha, beta],
          options: { batchId: `batch-active-${activeStatus}` },
          config
        });
        existing.status = activeStatus;
        existing.currentIndex = 1;
        existing.queue[0].status = 'completed';
        existing.queue[1].status = activeStatus === 'paused' ? 'awaiting_implementation' : 'pending';
        queue.saveManifest(config, existing);

        const stateDir = queue.loadConfig(root).stateDir;
        const beforeFiles = fs.readdirSync(stateDir).filter(name => name.startsWith('batch-') && name.endsWith('.json')).sort();
        const beforeRaw = fs.readFileSync(queue.manifestFilePath(config, existing.batchId), 'utf8');

        let invoked = false;
        const { result, logs, errs } = captureAll(() => queue.runBatch([alpha], {
          root,
          noSync: true,
          batchId: 'batch-blocked',
          _invoke: () => { invoked = true; return 0; }
        }));
        const combined = `${logs}\n${errs}`;

        assert.notEqual(result, 0, `AC1 (${activeStatus}): must exit non-zero when active batch exists`);
        assert.equal(invoked, false, `AC1 (${activeStatus}): must not delegate any spec`);
        const afterFiles = fs.readdirSync(stateDir).filter(name => name.startsWith('batch-') && name.endsWith('.json')).sort();
        assert.deepEqual(afterFiles, beforeFiles, `AC1 (${activeStatus}): must not create a new manifest`);
        assert.equal(fs.readFileSync(queue.manifestFilePath(config, existing.batchId), 'utf8'), beforeRaw,
          `AC1 (${activeStatus}): existing manifest must remain untouched`);
        assert.ok(combined.includes(existing.batchId),
          `AC1 (${activeStatus}): refusal must name active batchId (${existing.batchId}), got:\n${combined}`);
        assert.ok(combined.includes(activeStatus),
          `AC1 (${activeStatus}): refusal must name active status (${activeStatus}), got:\n${combined}`);
        assert.ok(combined.includes('00002-beta'),
          `AC1 (${activeStatus}): refusal must name current item slug (00002-beta), got:\n${combined}`);
        assert.ok(combined.includes(`sdw-batch resume ${existing.batchId}`) && combined.includes('--force'),
          `AC1 (${activeStatus}): refusal must include resume and --force recovery hints, got:\n${combined}`);
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }
  });

  await t.test('00609 AC1 invariants: legacy manifest without currentIndex refuses, malformed JSON ignored, --dry-run allowed', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-00609-ac1-inv-'));
    try {
      const alpha = writeSpec(root, '00001-alpha.md', '00001-alpha');
      const config = queue.loadConfig(root);
      const stateDir = config.stateDir;
      fs.mkdirSync(stateDir, { recursive: true });
      // Malformed JSON file sorted before the real active manifest.
      fs.writeFileSync(path.join(stateDir, 'batch-000-corrupt.json'), '{not valid json', 'utf8');
      // Legacy manifest without currentIndex field.
      const legacyId = 'batch-001-legacy';
      fs.writeFileSync(path.join(stateDir, `${legacyId}.json`), JSON.stringify({
        batchId: legacyId,
        status: 'in_progress',
        queue: [{ index: 0, slug: '00001-alpha', status: 'pending' }]
      }, null, 2), 'utf8');

      const { result: dryResult, logs: dryLogs, errs: dryErrs } = captureAll(() => queue.runBatch([alpha], {
        root,
        noSync: true,
        dryRun: true,
        _invoke: () => { throw new Error('--dry-run must not delegate'); }
      }));
      assert.equal(dryResult, 0, 'AC1 inv: --dry-run must succeed even alongside an active manifest');
      assert.ok(`${dryLogs}\n${dryErrs}`.includes('Dry-run plan'),
        'AC1 inv: --dry-run prints the dry-run plan');
      assert.deepEqual(
        fs.readdirSync(stateDir).filter(name => name.startsWith('batch-') && name.endsWith('.json')).sort(),
        ['batch-000-corrupt.json', `${legacyId}.json`],
        'AC1 inv: --dry-run must not create any manifest'
      );

      let invoked = false;
      const { result: runResult, logs: runLogs, errs: runErrs } = captureAll(() => queue.runBatch([alpha], {
        root,
        noSync: true,
        batchId: 'batch-002-new',
        _invoke: () => { invoked = true; return 0; }
      }));
      const combined = `${runLogs}\n${runErrs}`;
      assert.notEqual(runResult, 0, 'AC1 inv: legacy manifest without currentIndex still refuses');
      assert.equal(invoked, false, 'AC1 inv: legacy refusal does not delegate');
      assert.ok(combined.includes(legacyId), `AC1 inv: refusal names legacy batchId, got:\n${combined}`);
      assert.ok(combined.includes('in_progress'), `AC1 inv: refusal names status, got:\n${combined}`);
      assert.ok(combined.includes('00001-alpha'), `AC1 inv: refusal names fallback first item slug, got:\n${combined}`);
      assert.deepEqual(
        fs.readdirSync(stateDir).filter(name => name.startsWith('batch-') && name.endsWith('.json')).sort(),
        ['batch-000-corrupt.json', `${legacyId}.json`],
        'AC1 inv: refusal writes no new manifest'
      );
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('00609 AC2: --force is parsed by CLI and allows starting a new batch alongside an active manifest', () => {
    const parsed = cli.parseArgs(['run', 'a.md', '--force']);
    assert.equal(parsed.force, true, 'AC2: CLI parseArgs recognizes --force');
    const parsedDefault = cli.parseArgs(['run', 'a.md']);
    assert.equal(Boolean(parsedDefault.force), false, 'AC2: CLI parseArgs defaults force to false');

    for (const activeStatus of ['in_progress', 'paused']) {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-batch-00609-ac2-${activeStatus}-`));
      try {
        const alpha = writeSpec(root, '00001-alpha.md', '00001-alpha');
        const config = queue.loadConfig(root);
        const existing = queue.createManifest({
          specs: [alpha],
          options: { batchId: `batch-prior-${activeStatus}` },
          config
        });
        existing.status = activeStatus;
        queue.saveManifest(config, existing);
        const priorRaw = fs.readFileSync(queue.manifestFilePath(config, existing.batchId), 'utf8');

        let calls = 0;
        const { result } = captureAll(() => queue.runBatch([alpha], {
          root,
          noSync: true,
          force: true,
          batchId: `batch-forced-${activeStatus}`,
          _invoke: ({ runId }) => {
            calls += 1;
            writeState(root, runId, 'completed', { deliveryCommit: 'forced-ok' });
            return 0;
          }
        }));
        assert.equal(result, 0, `AC2 (${activeStatus}): --force must allow starting a new batch`);
        assert.equal(calls, 1, `AC2 (${activeStatus}): --force delegates the new batch`);
        const created = queue.loadManifest(config, `batch-forced-${activeStatus}`);
        assert.equal(created.status, 'completed', `AC2 (${activeStatus}): new batch manifest exists and completes`);
        assert.equal(fs.readFileSync(queue.manifestFilePath(config, existing.batchId), 'utf8'), priorRaw,
          `AC2 (${activeStatus}): prior non-terminal manifest is preserved untouched`);
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }
  });

  await t.test('00609 AC3: read-only status succeeds without being blocked while a batch is in_progress or paused', () => {
    for (const activeStatus of ['in_progress', 'paused']) {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-batch-00609-ac3-${activeStatus}-`));
      try {
        const alpha = writeSpec(root, '00001-alpha.md', '00001-alpha');
        const config = queue.loadConfig(root);
        const manifest = queue.createManifest({
          specs: [alpha],
          options: { batchId: `batch-status-${activeStatus}` },
          config
        });
        manifest.status = activeStatus;
        queue.saveManifest(config, manifest);
        const manifestFile = queue.manifestFilePath(config, manifest.batchId);
        const beforeRaw = fs.readFileSync(manifestFile, 'utf8');
        const beforeMtime = fs.statSync(manifestFile).mtimeMs;

        const textRes = captureStatus(['status', '--root', root]);
        assert.equal(textRes.code, 0, `AC3 (${activeStatus}): status must exit 0`);
        assert.ok(textRes.out.includes(manifest.batchId), `AC3 (${activeStatus}): status names the active batchId`);

        const jsonRes = captureStatus(['status', '--root', root, '--json']);
        assert.equal(jsonRes.code, 0, `AC3 (${activeStatus}): status --json must exit 0`);
        assert.equal(JSON.parse(jsonRes.out).batchId, manifest.batchId);

        assert.equal(fs.readFileSync(manifestFile, 'utf8'), beforeRaw, `AC3 (${activeStatus}): status is read-only`);
        assert.equal(fs.statSync(manifestFile).mtimeMs, beforeMtime, `AC3 (${activeStatus}): status leaves mtime untouched`);
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }
  });

  await t.test('00609 AC4: terminal manifests (completed, completed_with_errors, halted) allow new batch without --force', () => {
    const terminalStatuses = ['completed', 'completed_with_errors', 'halted'];
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-00609-ac4-'));
    try {
      const alpha = writeSpec(root, '00001-alpha.md', '00001-alpha');
      const config = queue.loadConfig(root);
      for (const status of terminalStatuses) {
        const m = queue.createManifest({
          specs: [alpha],
          options: { batchId: `batch-term-${status}` },
          config
        });
        m.status = status;
        queue.saveManifest(config, m);
      }

      let calls = 0;
      const { result } = captureAll(() => queue.runBatch([alpha], {
        root,
        noSync: true,
        batchId: 'batch-after-terminal',
        _invoke: ({ runId }) => {
          calls += 1;
          writeState(root, runId, 'completed', { deliveryCommit: 'after-terminal-ok' });
          return 0;
        }
      }));
      assert.equal(result, 0, 'AC4: runBatch without --force succeeds when all manifests are terminal');
      assert.equal(calls, 1, 'AC4: new batch delegates normally');
      assert.equal(queue.loadManifest(config, 'batch-after-terminal').status, 'completed');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('00609 sequence: refused while active -> allowed once completed -> refused again on new paused manifest', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-00609-seq-'));
    try {
      const alpha = writeSpec(root, '00001-alpha.md', '00001-alpha');
      const config = queue.loadConfig(root);
      const first = queue.createManifest({
        specs: [alpha],
        options: { batchId: 'batch-seq-1' },
        config
      });
      first.status = 'in_progress';
      queue.saveManifest(config, first);

      // Step 1: blocked while in_progress.
      const blocked1 = captureAll(() => queue.runBatch([alpha], {
        root,
        noSync: true,
        batchId: 'batch-seq-blocked-1',
        _invoke: () => { throw new Error('must not invoke while blocked'); }
      }));
      assert.notEqual(blocked1.result, 0, 'seq 1: blocked while batch-seq-1 is in_progress');

      // Step 2: once batch-seq-1 completes, a new batch runs without --force.
      first.status = 'completed';
      queue.saveManifest(config, first);
      const allowed = captureAll(() => queue.runBatch([alpha], {
        root,
        noSync: true,
        batchId: 'batch-seq-2',
        _invoke: ({ runId }) => {
          writeState(root, runId, 'completed', { deliveryCommit: 'seq-ok' });
          return 0;
        }
      }));
      assert.equal(allowed.result, 0, 'seq 2: allowed after batch-seq-1 completes');

      // Step 3: failure-after-success — a later paused batch blocks again.
      const third = queue.createManifest({
        specs: [alpha],
        options: { batchId: 'batch-seq-3' },
        config
      });
      third.status = 'paused';
      queue.saveManifest(config, third);
      const blocked2 = captureAll(() => queue.runBatch([alpha], {
        root,
        noSync: true,
        batchId: 'batch-seq-blocked-2',
        _invoke: () => { throw new Error('must not invoke while paused batch exists'); }
      }));
      assert.notEqual(blocked2.result, 0, 'seq 3: blocked again once batch-seq-3 is paused');
      assert.ok(`${blocked2.logs}\n${blocked2.errs}`.includes('batch-seq-3'),
        'seq 3: refusal names batch-seq-3');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  // Step 7 review round 1 regressions (CR-001..CR-004).
  await t.test('CR-001 regression: stateDir scan ignores non-regular/unreadable entries without throwing or hanging', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-cr001-scan-'));
    try {
      const config = queue.loadConfig(root);
      const stateDir = config.stateDir;
      fs.mkdirSync(stateDir, { recursive: true });
      const outsideDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-cr001-outside-'));
      try {
        const outsideManifest = path.join(outsideDir, 'outside.json');
        fs.writeFileSync(outsideManifest, JSON.stringify({
          batchId: 'outside-batch',
          status: 'in_progress',
          currentIndex: 0,
          queue: [{ index: 0, slug: '00009-outside', status: 'pending' }]
        }, null, 2), 'utf8');
        // Symlink and hardlink entries sorted before the real manifest must
        // never be followed, and a directory entry must be skipped.
        fs.symlinkSync(outsideManifest, path.join(stateDir, 'batch-00-link.json'));
        fs.linkSync(outsideManifest, path.join(stateDir, 'batch-01-hard.json'));
        fs.mkdirSync(path.join(stateDir, 'batch-02-dir.json'));
        let fifoCreated = false;
        try {
          const mkfifo = spawnSync('mkfifo', [path.join(stateDir, 'batch-03-fifo.json')]);
          fifoCreated = mkfifo.status === 0;
        } catch (e) { fifoCreated = false; }
        fs.writeFileSync(path.join(stateDir, 'batch-real.json'), JSON.stringify({
          batchId: 'batch-real',
          status: 'paused',
          currentIndex: 0,
          queue: [{ index: 0, slug: '00001-alpha', status: 'pending' }]
        }, null, 2), 'utf8');

        const active = queue.findActiveBatchManifest(config);
        assert.equal(active && active.batchId, 'batch-real',
          `CR-001: symlink/hardlink/dir${fifoCreated ? '/fifo' : ''} entries are ignored and the real manifest wins, got ${JSON.stringify(active)}`);
        assert.equal(queue.loadManifest(config, 'batch-real').batchId, 'batch-real',
          'CR-001 sibling: loadManifest still reads the real contained manifest');
        assert.equal(queue.loadManifest(config, 'batch-00-link'), null,
          'CR-001 sibling: loadManifest does not follow a symlinked manifest entry');
      } finally {
        fs.rmSync(outsideDir, { recursive: true, force: true });
      }
      // stateDir as a regular file (ENOTDIR) and as an unreadable directory
      // (EACCES for non-root) must read as "no active batch", never throw.
      const fileAsDir = path.join(root, 'state-as-file');
      fs.writeFileSync(fileAsDir, 'not a directory', 'utf8');
      assert.equal(queue.findActiveBatchManifest({ stateDir: fileAsDir }), null,
        'CR-001: regular-file stateDir returns null instead of throwing ENOTDIR');
      assert.equal(queue.loadManifest({ stateDir: fileAsDir }), null,
        'CR-001 sibling: loadManifest on a regular-file stateDir returns null');
      const unreadableDir = path.join(root, 'unreadable-state');
      fs.mkdirSync(unreadableDir, { recursive: true });
      fs.chmodSync(unreadableDir, 0o000);
      try {
        assert.equal(queue.findActiveBatchManifest({ stateDir: unreadableDir }), null,
          'CR-001: unreadable stateDir returns null instead of throwing EACCES');
      } finally {
        fs.chmodSync(unreadableDir, 0o755);
      }
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('CR-002 regression: resume refuses while a different batch is in_progress, --force and self-resume allowed', () => {
    const makeBatch = (root, batchId, status) => {
      const alpha = writeSpec(root, '00001-alpha.md', '00001-alpha');
      const config = queue.loadConfig(root);
      const manifest = queue.createManifest({
        specs: [alpha],
        options: { batchId },
        config
      });
      manifest.status = status;
      queue.saveManifest(config, manifest);
      return { config, manifest };
    };
    // Case 1: holder sorts first (batch-A in_progress, batch-B paused).
    {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-cr002-a-'));
      try {
        const { config, manifest: holder } = makeBatch(root, 'batch-A', 'in_progress');
        const { manifest: target } = makeBatch(root, 'batch-B', 'paused');
        const targetFile = queue.manifestFilePath(config, target.batchId);
        const beforeRaw = fs.readFileSync(targetFile, 'utf8');
        let invoked = false;
        const refused = captureAll(() => queue.resumeBatch(target.batchId, {
          root,
          noSync: true,
          _invoke: () => { invoked = true; return 0; }
        }));
        const combined = `${refused.logs}\n${refused.errs}`;
        assert.equal(refused.result, 1, 'CR-002: resume of a different batch while batch-A is in_progress exits 1');
        assert.equal(invoked, false, 'CR-002: refused resume delegates nothing');
        assert.equal(fs.readFileSync(targetFile, 'utf8'), beforeRaw,
          'CR-002: refused resume leaves the target manifest untouched');
        assert.ok(combined.includes('refusing to resume') && combined.includes('batch-A')
          && combined.includes('in_progress') && combined.includes(`sdw-batch resume ${holder.batchId}`)
          && combined.includes('--force'),
          `CR-002: refusal names target, holder, resume and --force remedies, got:\n${combined}`);

        const forced = captureAll(() => queue.resumeBatch(target.batchId, {
          root,
          noSync: true,
          force: true,
          _invoke: ({ runId }) => {
            invoked = true;
            writeState(root, runId, 'completed', { deliveryCommit: 'cr002-forced-ok' });
            return 0;
          }
        }));
        assert.equal(forced.result, 0, 'CR-002: resume --force delegates despite the in_progress holder');
        assert.equal(invoked, true, 'CR-002: forced resume invokes the delegated run');
        assert.equal(queue.loadManifest(config, target.batchId).status, 'completed',
          'CR-002: forced resume completes the target batch');
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }
    // Case 2: target sorts before the holder, so the first sorted active
    // manifest is the paused target itself; the holder must still be found.
    {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-cr002-b-'));
      try {
        makeBatch(root, 'batch-999-holder', 'in_progress');
        const { manifest: target } = makeBatch(root, 'batch-001-target', 'paused');
        let invoked = false;
        const refused = captureAll(() => queue.resumeBatch(target.batchId, {
          root,
          noSync: true,
          _invoke: () => { invoked = true; return 0; }
        }));
        assert.equal(refused.result, 1,
          'CR-002: resume refuses even when the paused target sorts before the in_progress holder');
        assert.equal(invoked, false, 'CR-002 (sorted-first target): refused resume delegates nothing');
        assert.ok(`${refused.logs}\n${refused.errs}`.includes('batch-999-holder'),
          'CR-002 (sorted-first target): refusal names the later-sorted holder');
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }
    // Case 3: resuming the in_progress holder itself, and resuming while
    // only paused manifests exist, stay allowed without --force.
    {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-cr002-c-'));
      try {
        const { manifest: self } = makeBatch(root, 'batch-self', 'in_progress');
        let calls = 0;
        const selfResume = captureAll(() => queue.resumeBatch(self.batchId, {
          root,
          noSync: true,
          _invoke: ({ runId }) => {
            calls += 1;
            writeState(root, runId, 'completed', { deliveryCommit: 'cr002-self-ok' });
            return 0;
          }
        }));
        assert.equal(selfResume.result, 0, 'CR-002: resuming the in_progress holder itself is allowed');
        assert.equal(calls, 1, 'CR-002: self-resume delegates exactly once');
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }
  });

  await t.test('CR-003 regression: degenerate manifest summary fields fall back to strings and open slug items', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-cr003-'));
    try {
      const config = queue.loadConfig(root);
      const stateDir = config.stateDir;
      fs.mkdirSync(stateDir, { recursive: true });
      const writeRaw = (name, manifest) => {
        fs.writeFileSync(path.join(stateDir, name), JSON.stringify(manifest, null, 2), 'utf8');
      };
      const clearState = () => {
        for (const name of fs.readdirSync(stateDir)) {
          fs.rmSync(path.join(stateDir, name), { recursive: true, force: true });
        }
      };

      writeRaw('batch-001-numeric.json', {
        batchId: 123,
        status: 'in_progress',
        currentIndex: 0,
        queue: [{ index: 0, slug: '00001-alpha', status: 'pending' }]
      });
      let active = queue.findActiveBatchManifest(config);
      assert.equal(typeof active.batchId, 'string', 'CR-003: numeric batchId is never returned as a number');
      assert.equal(active.batchId, 'batch-001-numeric',
        'CR-003: non-string batchId falls back to the filename-derived id');
      clearState();

      writeRaw('batch-002-slugless.json', {
        batchId: 'batch-002-slugless',
        status: 'paused',
        currentIndex: 0,
        queue: [
          { index: 0, status: 'pending' },
          { index: 1, slug: '00002-beta', status: 'pending' }
        ]
      });
      active = queue.findActiveBatchManifest(config);
      assert.equal(active.currentItem, '00002-beta',
        'CR-003: slugless currentIndex item falls back to the next slug-bearing open item');
      clearState();

      writeRaw('batch-003-failed.json', {
        batchId: 'batch-003-failed',
        status: 'in_progress',
        queue: [
          { index: 0, slug: '00001-failed', status: 'failed' },
          { index: 1, slug: '00002-beta', status: 'pending' }
        ]
      });
      active = queue.findActiveBatchManifest(config);
      assert.equal(active.currentItem, '00002-beta',
        'CR-003: a failed item is not treated as the open current item');
      clearState();

      writeRaw('batch-004-numslug.json', {
        batchId: 'batch-004-numslug',
        status: 'paused',
        currentIndex: 0,
        queue: [
          { index: 0, slug: 42, status: 'pending' },
          { index: 1, slug: '00002-beta', status: 'pending' }
        ]
      });
      active = queue.findActiveBatchManifest(config);
      assert.equal(active.currentItem, '00002-beta',
        'CR-003: a non-string slug is ignored in favour of the next string slug');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('CR-004 regression: --force run/resume refusal and flag are documented in SKILL.md, batch_protocol.md, and CLI usage', () => {
    const repoRoot = path.join(__dirname, '..');
    const skillText = fs.readFileSync(path.join(repoRoot, 'skills', 'sdw-batch', 'SKILL.md'), 'utf8');
    assert.ok(skillText.includes('`run <specPath...> [--turbo] [--loop] [--force]`'),
      'CR-004: SKILL.md documents run with [--force]');
    assert.ok(skillText.includes('--force') && skillText.includes('refuses')
      && skillText.includes('in_progress') && skillText.includes('paused'),
      'CR-004: SKILL.md describes the in_progress/paused run refusal and --force remedy');
    assert.ok(skillText.includes('`resume [batchId] [--loop] [--force]`'),
      'CR-004: SKILL.md documents resume with [--force]');
    assert.ok(skillText.includes('different batch manifest is `in_progress`'),
      'CR-004: SKILL.md describes the resume refusal while a different batch is in_progress');

    const protocolText = fs.readFileSync(
      path.join(repoRoot, 'skills', 'sdw-batch', 'references', 'batch_protocol.md'), 'utf8');
    assert.ok(protocolText.includes('Concurrent-session guard'),
      'CR-004: batch_protocol.md names the concurrent-session guard');
    assert.ok(protocolText.includes('--force') && protocolText.includes('in_progress')
      && protocolText.includes('paused'),
      'CR-004: batch_protocol.md documents the start guard statuses and --force remedy');
    assert.ok(protocolText.includes('Resume is refused'),
      'CR-004: batch_protocol.md documents the resume refusal');

    assert.ok(cli.USAGE.includes('--force'), 'CR-004: CLI usage lists --force');
    assert.equal(cli.parseArgs(['resume', 'batch-x', '--force']).force, true,
      'CR-004: CLI parseArgs accepts --force on resume');
    assert.equal(cli.parseArgs(['run', 'a.md', '--force']).force, true,
      'CR-004: CLI parseArgs accepts --force on run');
  });

  // Step 7 review round 2 regression (CR-001): resume-guard identity is keyed
  // on the contained manifest filename (fileBatchId), not the internal
  // manifest.batchId field, which may diverge from the filename.
  await t.test('CR-001 round 2 regression: resume guard keys on manifest filename, not internal batchId', () => {
    const makeBatch = (root, batchId, status) => {
      const alpha = writeSpec(root, '00001-alpha.md', '00001-alpha');
      const config = queue.loadConfig(root);
      const manifest = queue.createManifest({
        specs: [alpha],
        options: { batchId },
        config
      });
      manifest.status = status;
      queue.saveManifest(config, manifest);
      return { alpha, config, manifest };
    };
    const setInternalId = (config, batchId, value) => {
      const file = queue.manifestFilePath(config, batchId);
      const stored = JSON.parse(fs.readFileSync(file, 'utf8'));
      stored.batchId = value;
      fs.writeFileSync(file, JSON.stringify(stored, null, 2) + '\n', 'utf8');
      return file;
    };
    const completingInvoke = (root, counter) => ({ runId }) => {
      counter.calls += 1;
      writeState(root, runId, 'completed', { deliveryCommit: 'cr001-round2-ok' });
      return 0;
    };

    // Numeric and empty internal ids: the in_progress holder must not
    // refuse its own resume (no fail-closed loop).
    for (const [label, internalId] of [['numeric', 123], ['empty', '']]) {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-batch-cr001r2-${label}-`));
      try {
        const fileId = 'batch-001-num';
        const { config } = makeBatch(root, fileId, 'in_progress');
        setInternalId(config, fileId, internalId);
        const active = queue.findActiveBatchManifest(config);
        assert.equal(active && active.fileBatchId, fileId,
          `CR-001 round 2 (${label}): scan entry carries the filename-derived fileBatchId`);
        const counter = { calls: 0 };
        const resumed = captureAll(() => queue.resumeBatch(fileId, {
          root,
          noSync: true,
          _invoke: completingInvoke(root, counter)
        }));
        const combined = `${resumed.logs}\n${resumed.errs}`;
        assert.equal(resumed.result, 0,
          `CR-001 round 2 (${label}): self-resume of the in_progress holder delegates, got:\n${combined}`);
        assert.equal(counter.calls, 1,
          `CR-001 round 2 (${label}): self-resume delegates exactly once`);
        assert.ok(!combined.includes('refusing to resume'),
          `CR-001 round 2 (${label}): self-resume is not refused`);
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }

    // Duplicate internal id: a paused target sharing the holder's internal
    // batchId must still be refused while the holder file is in_progress,
    // and the remedy must name the holder's filename id.
    {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-cr001r2-dup-'));
      try {
        const { config } = makeBatch(root, 'batch-999-holder', 'in_progress');
        makeBatch(root, 'batch-001-target', 'paused');
        setInternalId(config, 'batch-999-holder', 'batch-dup');
        setInternalId(config, 'batch-001-target', 'batch-dup');
        let invoked = false;
        const refused = captureAll(() => queue.resumeBatch('batch-001-target', {
          root,
          noSync: true,
          _invoke: () => { invoked = true; return 0; }
        }));
        const combined = `${refused.logs}\n${refused.errs}`;
        assert.equal(refused.result, 1,
          'CR-001 round 2 (duplicate): resume refuses despite the shared internal batchId');
        assert.equal(invoked, false,
          'CR-001 round 2 (duplicate): refused resume delegates nothing');
        assert.ok(combined.includes('batch-999-holder')
          && combined.includes('sdw-batch resume batch-999-holder'),
          `CR-001 round 2 (duplicate): refusal names the holder filename id and remedy, got:\n${combined}`);
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }

    // Renamed file (filename diverges from a string internal id): the run
    // guard remedy must name a resumable filename id, not the stale
    // internal id that no manifest file resolves to.
    {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-cr001r2-renamed-'));
      try {
        const { alpha, config } = makeBatch(root, 'batch-001-renamed', 'paused');
        setInternalId(config, 'batch-001-renamed', 'old-id');
        const refused = captureAll(() => queue.runBatch([alpha], {
          root,
          noSync: true,
          batchId: 'batch-new-run',
          _invoke: () => { throw new Error('must not invoke while a paused batch exists'); }
        }));
        const combined = `${refused.logs}\n${refused.errs}`;
        assert.equal(refused.result, 1,
          'CR-001 round 2 (renamed): run refuses while the renamed paused manifest exists');
        assert.ok(combined.includes('sdw-batch resume batch-001-renamed')
          && !combined.includes('sdw-batch resume old-id'),
          `CR-001 round 2 (renamed): run remedy names the filename id, got:\n${combined}`);
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }
  });

  // Step 7 review round 3 regressions (CR-001, CR-002): resume persistence
  // must key saves on the contained manifest filename, not the internal
  // batchId field, and CLI --force help must not overclaim a paused block
  // for resume.
  await t.test('CR-001 round 3 regression: resume persistence keys on manifest filename, not internal batchId', () => {
    const makeBatch = (root, batchId, status) => {
      const alpha = writeSpec(root, '00001-alpha.md', '00001-alpha');
      const config = queue.loadConfig(root);
      const manifest = queue.createManifest({
        specs: [alpha],
        options: { batchId },
        config
      });
      manifest.status = status;
      queue.saveManifest(config, manifest);
      return { alpha, config, manifest };
    };
    const editStored = (config, batchId, mutate) => {
      const file = queue.manifestFilePath(config, batchId);
      const stored = JSON.parse(fs.readFileSync(file, 'utf8'));
      mutate(stored);
      fs.writeFileSync(file, JSON.stringify(stored, null, 2) + '\n', 'utf8');
      return file;
    };
    const completingInvoke = (root, counter) => ({ runId }) => {
      counter.calls += 1;
      writeState(root, runId, 'completed', { deliveryCommit: 'cr001-round3-ok' });
      return 0;
    };
    const manifestJsonFiles = (config) => fs.readdirSync(config.stateDir)
      .filter(name => name.endsWith('.json') && !name.endsWith('.state.json'))
      .sort();

    // Numeric, empty, and renamed internal ids: self-resume must complete
    // into the contained filename with no stray file, and a later run must
    // not be refused by a stale in_progress/paused contained manifest.
    for (const [label, fileId, internalId, status] of [
      ['numeric', 'batch-001-num', 123, 'in_progress'],
      ['empty', 'batch-002-empty', '', 'in_progress'],
      ['renamed', 'batch-001-renamed', 'old-id', 'paused']
    ]) {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-batch-cr001r3-${label}-`));
      try {
        const { alpha, config } = makeBatch(root, fileId, status);
        editStored(config, fileId, stored => { stored.batchId = internalId; });
        const counter = { calls: 0 };
        const resumed = captureAll(() => queue.resumeBatch(fileId, {
          root,
          noSync: true,
          _invoke: completingInvoke(root, counter)
        }));
        const combined = `${resumed.logs}\n${resumed.errs}`;
        assert.equal(resumed.result, 0,
          `CR-001 round 3 (${label}): self-resume delegates and completes, got:\n${combined}`);
        assert.equal(counter.calls, 1,
          `CR-001 round 3 (${label}): self-resume delegates exactly once`);
        assert.deepEqual(manifestJsonFiles(config), [`${fileId}.json`],
          `CR-001 round 3 (${label}): completion writes only the contained manifest file, no stray`);
        const stored = JSON.parse(fs.readFileSync(queue.manifestFilePath(config, fileId), 'utf8'));
        assert.equal(stored.batchId, fileId,
          `CR-001 round 3 (${label}): persisted batchId is normalized to the filename id`);
        assert.equal(stored.status, 'completed',
          `CR-001 round 3 (${label}): contained manifest reaches completed`);
        assert.equal(queue.findActiveBatchManifest(config), null,
          `CR-001 round 3 (${label}): no stale active manifest remains after completion`);
        const afterCounter = { calls: 0 };
        const rerun = captureAll(() => queue.runBatch([alpha], {
          root,
          noSync: true,
          batchId: 'batch-after-resume',
          _invoke: completingInvoke(root, afterCounter)
        }));
        assert.equal(rerun.result, 0,
          `CR-001 round 3 (${label}): a later run is not refused by the completed contained manifest, got:\n${rerun.logs}\n${rerun.errs}`);
        assert.equal(afterCounter.calls, 1,
          `CR-001 round 3 (${label}): later run delegates normally`);
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }

    // Latest-by-mtime resume (no explicit batchId) with a divergent
    // internal id follows the same contained-filename persistence.
    {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-cr001r3-latest-'));
      try {
        const fileId = 'batch-009-latest';
        const { config } = makeBatch(root, fileId, 'paused');
        editStored(config, fileId, stored => { stored.batchId = 456; });
        const counter = { calls: 0 };
        const resumed = captureAll(() => queue.resumeBatch(undefined, {
          root,
          noSync: true,
          _invoke: completingInvoke(root, counter)
        }));
        assert.equal(resumed.result, 0,
          `CR-001 round 3 (latest): latest resume delegates and completes, got:\n${resumed.logs}\n${resumed.errs}`);
        assert.equal(counter.calls, 1, 'CR-001 round 3 (latest): delegates exactly once');
        assert.deepEqual(manifestJsonFiles(config), [`${fileId}.json`],
          'CR-001 round 3 (latest): completion writes only the contained manifest file');
        const stored = JSON.parse(fs.readFileSync(queue.manifestFilePath(config, fileId), 'utf8'));
        assert.equal(stored.batchId, fileId,
          'CR-001 round 3 (latest): persisted batchId is normalized to the filename id');
        assert.equal(stored.status, 'completed',
          'CR-001 round 3 (latest): contained manifest reaches completed');
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }

    // --force resume while a different batch is in_progress: the guard is
    // bypassed but persistence still keys on the target filename, and the
    // holder manifest is untouched.
    {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-cr001r3-force-'));
      try {
        const { config } = makeBatch(root, 'batch-999-holder', 'in_progress');
        const holderFile = queue.manifestFilePath(config, 'batch-999-holder');
        const holderRaw = fs.readFileSync(holderFile, 'utf8');
        const fileId = 'batch-001-renamed';
        makeBatch(root, fileId, 'paused');
        editStored(config, fileId, stored => { stored.batchId = 'old-id'; });
        const counter = { calls: 0 };
        const resumed = captureAll(() => queue.resumeBatch(fileId, {
          root,
          noSync: true,
          force: true,
          _invoke: completingInvoke(root, counter)
        }));
        assert.equal(resumed.result, 0,
          `CR-001 round 3 (force): forced resume delegates and completes, got:\n${resumed.logs}\n${resumed.errs}`);
        assert.equal(counter.calls, 1, 'CR-001 round 3 (force): delegates exactly once');
        assert.deepEqual(manifestJsonFiles(config), [`${fileId}.json`, 'batch-999-holder.json'],
          'CR-001 round 3 (force): no stray manifest file is written');
        const stored = JSON.parse(fs.readFileSync(queue.manifestFilePath(config, fileId), 'utf8'));
        assert.equal(stored.batchId, fileId,
          'CR-001 round 3 (force): persisted batchId is normalized to the filename id');
        assert.equal(stored.status, 'completed',
          'CR-001 round 3 (force): contained manifest reaches completed');
        assert.equal(fs.readFileSync(holderFile, 'utf8'), holderRaw,
          'CR-001 round 3 (force): in_progress holder manifest is untouched');
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }

    // Already-completed manifest with a loopError cleanup save on the
    // resume early-return path: that save also keys on the filename.
    {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-cr001r3-done-'));
      try {
        const fileId = 'batch-003-done';
        const { config } = makeBatch(root, fileId, 'completed');
        editStored(config, fileId, stored => {
          stored.batchId = 999;
          stored.loopError = 'stale-loop-error';
        });
        let invoked = false;
        const resumed = captureAll(() => queue.resumeBatch(fileId, {
          root,
          noSync: true,
          _invoke: () => { invoked = true; return 0; }
        }));
        assert.equal(resumed.result, 0,
          `CR-001 round 3 (completed): completed resume reports finished, got:\n${resumed.logs}\n${resumed.errs}`);
        assert.equal(invoked, false, 'CR-001 round 3 (completed): nothing is delegated');
        assert.deepEqual(manifestJsonFiles(config), [`${fileId}.json`],
          'CR-001 round 3 (completed): loopError cleanup writes only the contained manifest file');
        const stored = JSON.parse(fs.readFileSync(queue.manifestFilePath(config, fileId), 'utf8'));
        assert.equal(stored.batchId, fileId,
          'CR-001 round 3 (completed): persisted batchId is normalized to the filename id');
        assert.equal(stored.loopError, undefined,
          'CR-001 round 3 (completed): loopError cleanup still applies to the contained file');
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    }
  });

  await t.test('CR-002 round 3 regression: CLI --force help separates run (in_progress or paused) from resume (in_progress only)', () => {
    assert.match(cli.USAGE,
      /--force\s+Start a new batch while another batch is in_progress or paused, or resume while a different batch is in_progress/,
      'CR-002 round 3: --force help states the run condition (in_progress or paused) and the resume condition (in_progress only)');
    assert.ok(!cli.USAGE.includes('resume a batch while a different batch is in_progress or paused'),
      'CR-002 round 3: --force help no longer overclaims a paused block for resume');
  });
});
}
