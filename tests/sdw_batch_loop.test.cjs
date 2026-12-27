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

test('AC4/NS4: authoring validation failure halts the loop and never delegates the invalid spec', () => {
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
});
