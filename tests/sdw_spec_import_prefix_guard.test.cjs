'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const { createNewSpec, importRemoteSpec } = require('../skills/sdw-spec/scripts/spec_creator.cjs');
const { readIndex, DuplicatePrefixCollisionError } = require('../skills/sdw-spec/scripts/spec_index.cjs');
const sdwSpec = require('../skills/sdw-spec/scripts/sdw_spec.cjs');

function setupWorkspace() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-spec-prefix-guard-'));
  const sdwDir = path.join(tmpDir, '.sdw');
  const specsDir = path.join(sdwDir, 'specs');
  const stateDir = path.join(sdwDir, 'state');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.mkdirSync(stateDir, { recursive: true });
  fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    stateDir: '{projectRoot}/.sdw/state',
    scoreMin: 8
  }, null, 2), 'utf8');
  return { tmpDir, sdwDir, specsDir, stateDir };
}

function itemProvider(itemId, overrides = {}) {
  const item = {
    id: String(itemId),
    title: overrides.title || `Tracker item ${itemId}`,
    description: overrides.description || `Tracker description for item ${itemId}.`,
    acceptanceCriteria: overrides.acceptanceCriteria || [`The system shall handle item ${itemId}.`],
    source: overrides.source || 'github',
    url: `https://github.com/org/repo/issues/${itemId}`,
    state: 'open',
    tags: []
  };
  return {
    async fetchWorkItem(id) {
      return { ...item, id: String(id) };
    },
    async queryWorkItems() {
      return [];
    }
  };
}

function writeState(stateDir, file, state) {
  fs.writeFileSync(path.join(stateDir, file), JSON.stringify(state, null, 2), 'utf8');
}

test('00211 AC1/AC2: completed delivery state refuses import naming the state file and writes nothing', async () => {
  const { tmpDir, specsDir, stateDir } = setupWorkspace();
  try {
    writeState(stateDir, 'run-00007.state.json', {
      runId: 'run-00007',
      specSlug: '00007-us-42-fix-login',
      specPath: path.join(specsDir, '00007-us-42-fix-login.md'),
      status: 'completed',
      deliveryCommit: 'abc123def456',
      branch: 'feature/00007-us-42-fix-login',
      pullRequest: { number: '107', url: 'https://github.com/org/repo/pull/107' }
    });

    await assert.rejects(
      () => importRemoteSpec({ root: tmpDir, provider: 'github', id: '42', scmProvider: itemProvider(42) }),
      (err) => {
        assert.match(err.message, /run-00007\.state\.json/, 'error names the state file');
        assert.match(err.message, /00007-us-42-fix-login/, 'error names the recorded spec slug');
        assert.match(err.message, /feature\/00007-us-42-fix-login/, 'error names the branch');
        assert.match(err.message, /pull\/107/, 'error names the pull request');
        assert.match(err.message, /(restore|converge)/i, 'error advises restore or converge');
        return true;
      }
    );

    assert.deepEqual(fs.readdirSync(specsDir), [], 'refusal writes no specification file or registry row');

    let stderr = '';
    const origError = console.error;
    console.error = (...args) => { stderr += args.join(' '); };
    let exitCode;
    try {
      exitCode = await sdwSpec.cmdImport({
        root: tmpDir,
        provider: 'github',
        id: '42',
        scmProvider: itemProvider(42)
      });
    } finally {
      console.error = origError;
    }
    assert.equal(exitCode, 1, 'CLI import exits non-zero on refusal');
    assert.match(stderr, /run-00007\.state\.json/, 'CLI error names the state file');
    assert.deepEqual(fs.readdirSync(specsDir), [], 'CLI refusal still leaves specsDir unchanged');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00211 AC1: unmerged delivery evidence (PR, pending ship, completed step 8) refuses import', async () => {
  const { tmpDir, specsDir, stateDir } = setupWorkspace();
  try {
    const variants = [
      {
        id: '51',
        file: 'run-51.state.json',
        state: {
          specSlug: '00001-us-51-awaiting-pr',
          status: 'in_progress',
          pullRequest: { number: '12', url: 'https://github.com/org/repo/pull/12' }
        }
      },
      {
        id: '52',
        file: 'run-52.state.json',
        state: {
          specPath: path.join(specsDir, '00002-us-52-review-pending.md'),
          status: 'in_progress',
          shipStatus: 'review_pending'
        }
      },
      {
        id: '53',
        file: 'run-53.state.json',
        state: {
          specSlug: '00003-us-53-awaiting-merge',
          status: 'in_progress',
          shipStatus: 'awaiting_merge'
        }
      },
      {
        id: '54',
        file: 'run-54.state.json',
        state: {
          specSlug: '00004-us-54-step-8-done',
          status: 'in_progress',
          steps: { 8: { status: 'completed' } }
        }
      }
    ];

    for (const variant of variants) {
      writeState(stateDir, variant.file, variant.state);
      await assert.rejects(
        () => importRemoteSpec({
          root: tmpDir,
          provider: 'github',
          id: variant.id,
          scmProvider: itemProvider(variant.id)
        }),
        new RegExp(variant.file.replace(/\./g, '\\.')),
        `state file ${variant.file} must refuse import`
      );
      assert.deepEqual(fs.readdirSync(specsDir), [], `no spec written for item ${variant.id}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00211 AC3: no matching delivery state imports with frontmatter, source-aware dedupe, and registry row', async () => {
  const { tmpDir, specsDir, stateDir } = setupWorkspace();
  try {
    // Unrelated completed delivery, failed state for the same item without
    // delivery evidence, and a corrupted state file must not block import.
    writeState(stateDir, 'run-unrelated.state.json', {
      specSlug: '00004-us-99-unrelated-item',
      status: 'completed',
      deliveryCommit: 'deadbeef'
    });
    writeState(stateDir, 'run-failed.state.json', {
      specSlug: '00005-us-77-failed-item',
      status: 'failed',
      deliveryCommit: null,
      pullRequest: null,
      shipStatus: 'pending',
      steps: { 8: { status: 'failed' } }
    });
    fs.writeFileSync(path.join(stateDir, 'run-corrupt.state.json'), '{ not valid json', 'utf8');

    // Source-aware dedupe: a local spec whose sequential id collides with the
    // tracker item number must not block the import.
    fs.writeFileSync(path.join(specsDir, '00077-local-collision.md'), `---
id: "77"
slug: 00077-local-collision
title: "Local spec with colliding sequential id"
source: local
status: draft
specDate: 2026-01-01
---
# Local spec
`, 'utf8');

    const imported = await importRemoteSpec({
      root: tmpDir,
      provider: 'github',
      id: '77',
      scmProvider: itemProvider(77)
    });

    assert.equal(imported.prefix, '00077', 'SCM prefix is derived deterministically from the provider id');
    assert.match(imported.slug, /^00077-us-77-/);
    assert.ok(fs.existsSync(path.join(specsDir, '00077-local-collision.md')), 'local 00077 spec coexists as a distinct identity');
    assert.notEqual(imported.slug, '00077-local-collision');
    const content = fs.readFileSync(imported.filePath, 'utf8');
    assert.match(content, /^id: "77"$/m);
    assert.match(content, /^source: github$/m);
    assert.match(content, /^sourceIssue: 77$/m);
    const row = readIndex({ root: tmpDir }).entries.find((entry) => entry.slug === imported.slug);
    assert.ok(row, 'imported specification is registered');
    assert.equal(row.status, 'pending');
    assert.equal(row.validation, 'FAIL');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00211 AC4: import collision fails closed with DuplicatePrefixCollisionError without overwriting or retrying', async () => {
  const { tmpDir, specsDir } = setupWorkspace();
  const origWrite = fs.writeFileSync;
  try {
    let injected = false;
    fs.writeFileSync = function (file, data, options) {
      if (!injected && typeof file === 'string' && file.startsWith(specsDir)
        && file.endsWith('.md') && options && options.flag === 'wx') {
        injected = true;
        origWrite.call(fs, file, 'EXISTING-SENTINEL', 'utf8');
      }
      return origWrite.apply(fs, arguments);
    };

    await assert.rejects(
      () => importRemoteSpec({
        root: tmpDir,
        provider: 'github',
        id: '42',
        scmProvider: itemProvider(42, { title: 'Race Target' })
      }),
      (err) => {
        assert.ok(err instanceof DuplicatePrefixCollisionError);
        assert.equal(err.name, 'DuplicatePrefixCollisionError');
        assert.match(err.message, /00042-us-42-race-target\.md/);
        return true;
      }
    );

    fs.writeFileSync = origWrite;
    assert.equal(injected, true, 'competing target path was created before the exclusive write');
    const existingFile = path.join(specsDir, '00042-us-42-race-target.md');
    assert.equal(fs.readFileSync(existingFile, 'utf8'), 'EXISTING-SENTINEL', 'existing file was not overwritten');
    const files = fs.readdirSync(specsDir).filter((file) => file.endsWith('.md')).sort();
    assert.deepEqual(files, ['00042-us-42-race-target.md'], 'failed import did not advance to a retry prefix');
    assert.equal(fs.existsSync(path.join(specsDir, 'index.specs.md')), false, 'failed import registers no registry row');
  } finally {
    fs.writeFileSync = origWrite;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00211 AC5: failed write removes the partial reservation and leaves no dangling spec file', () => {
  const { tmpDir, specsDir } = setupWorkspace();
  const origWrite = fs.writeFileSync;
  try {
    fs.writeFileSync = function (file, data, options) {
      if (typeof file === 'string' && file.startsWith(specsDir) && file.endsWith('.md')) {
        origWrite.call(fs, file, 'PARTIAL-RESERVATION', 'utf8');
        const err = new Error('simulated disk full');
        err.code = 'ENOSPC';
        throw err;
      }
      return origWrite.apply(fs, arguments);
    };

    assert.throws(
      () => createNewSpec('Write failure demo', { root: tmpDir, title: 'Write Failure Demo' }),
      /simulated disk full/
    );

    fs.writeFileSync = origWrite;
    assert.deepEqual(fs.readdirSync(specsDir), [], 'partial reservation removed and no registry written');
  } finally {
    fs.writeFileSync = origWrite;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00211 AC6: concurrent imports under stale directory visibility derive distinct deterministic prefixes', async () => {
  const { tmpDir, specsDir } = setupWorkspace();
  const origReaddir = fs.readdirSync;
  try {
    // Both invocations see the same stale empty specs directory listing; the
    // deterministic derived prefixes still keep the imports distinct.
    fs.readdirSync = function (dir, options) {
      if (typeof dir === 'string' && path.resolve(dir) === path.resolve(specsDir)) return [];
      return origReaddir.apply(fs, arguments);
    };

    const [first, second] = await Promise.all([
      importRemoteSpec({ root: tmpDir, provider: 'github', id: '61', scmProvider: itemProvider(61, { title: 'Concurrent A' }) }),
      importRemoteSpec({ root: tmpDir, provider: 'github', id: '62', scmProvider: itemProvider(62, { title: 'Concurrent B' }) })
    ]);

    assert.equal(first.prefix, '00061');
    assert.equal(second.prefix, '00062');
    assert.notEqual(first.filePath, second.filePath);

    fs.readdirSync = origReaddir;
    const files = fs.readdirSync(specsDir)
      .filter((file) => file.endsWith('.md') && file !== 'index.specs.md')
      .sort();
    assert.equal(files.length, 2, 'two distinct non-overlapping spec files');
    assert.ok(files[0].startsWith('00061-us-61-'));
    assert.ok(files[1].startsWith('00062-us-62-'));
    const prefixes = readIndex({ root: tmpDir }).entries.map((entry) => entry.prefix).sort();
    assert.deepEqual(prefixes, ['00061', '00062']);
  } finally {
    fs.readdirSync = origReaddir;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
