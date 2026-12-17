'use strict';

// Spec 00178 AC1/AC2/AC4/AC5/AC6/AC9: shared gate-record hashing, durable
// record, and fail-closed reuse evaluator.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const gateRecord = require('../skills/sdw-run/scripts/gate_record.cjs');

function setupRepo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-gate-record-'));
  execSync('git init', { cwd: root, stdio: 'ignore' });
  execSync('git config user.name "SDW Tester"', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email "tester@sdw.org"', { cwd: root, stdio: 'ignore' });
  fs.mkdirSync(path.join(root, 'tests'), { recursive: true });
  fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
  fs.writeFileSync(path.join(root, 'src.cjs'), 'module.exports = 1;\n', 'utf8');
  fs.writeFileSync(path.join(root, 'tests', 'base.test.cjs'), "require('../src.cjs');\n", 'utf8');
  execSync('git add -A', { cwd: root, stdio: 'ignore' });
  execSync('git commit -m baseline', { cwd: root, stdio: 'ignore' });
  return root;
}

function recordFor(root, overrides = {}) {
  const hash = gateRecord.computeTreeHash(root);
  return {
    version: 1,
    gate: 'test',
    status: 'passed',
    runId: 'run-1-probe-spec',
    specSlug: 'probe-spec',
    treeHash: hash,
    head: gateRecord.readHead(root),
    generatedAt: new Date().toISOString(),
    ...overrides
  };
}

test('gate_record - AC1/AC2: an unchanged tree produces a stable hash', () => {
  const root = setupRepo();
  try {
    const first = gateRecord.computeTreeHash(root);
    const second = gateRecord.computeTreeHash(root);
    assert.match(first, /^[0-9a-f]{64}$/);
    assert.strictEqual(first, second);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('gate_record - AC4: editing a tracked file changes the hash', () => {
  const root = setupRepo();
  try {
    const before = gateRecord.computeTreeHash(root);
    fs.writeFileSync(path.join(root, 'src.cjs'), 'module.exports = 2;\n', 'utf8');
    assert.notStrictEqual(gateRecord.computeTreeHash(root), before);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('gate_record - AC2: adding an untracked test file changes the hash', () => {
  const root = setupRepo();
  try {
    const before = gateRecord.computeTreeHash(root);
    fs.writeFileSync(path.join(root, 'tests', 'added.test.cjs'), 'void 0;\n', 'utf8');
    assert.notStrictEqual(gateRecord.computeTreeHash(root), before);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('gate_record - AC4: deleting a tracked file changes the hash', () => {
  const root = setupRepo();
  try {
    const before = gateRecord.computeTreeHash(root);
    fs.unlinkSync(path.join(root, 'src.cjs'));
    assert.notStrictEqual(gateRecord.computeTreeHash(root), before);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('gate_record - AC2: excluded run-state and .git paths do not change the hash', () => {
  const root = setupRepo();
  try {
    const before = gateRecord.computeTreeHash(root);
    fs.mkdirSync(path.join(root, '.sdw', 'state'), { recursive: true });
    fs.writeFileSync(path.join(root, '.sdw', 'state', 'run.state.json'), '{"x":1}\n', 'utf8');
    fs.writeFileSync(path.join(root, '.sdw', 'state', 'probe-spec.gate-record.json'), '{"version":1}\n', 'utf8');
    fs.mkdirSync(path.join(root, '.sdw', 'worktrees'), { recursive: true });
    fs.writeFileSync(path.join(root, '.sdw', 'worktrees', 'w.txt'), 'w\n', 'utf8');
    fs.mkdirSync(path.join(root, '.sdw', 'sandbox'), { recursive: true });
    fs.writeFileSync(path.join(root, '.sdw', 'sandbox', 's.txt'), 's\n', 'utf8');
    assert.strictEqual(gateRecord.computeTreeHash(root), before);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('gate_record - AC1: records write atomically and resolve through configured stateDir', () => {
  const root = setupRepo();
  try {
    const customDir = path.join(root, '.sdw', 'custom-state');
    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({ stateDir: '{projectRoot}/.sdw/custom-state' }), 'utf8');
    const expected = path.join(customDir, 'probe-spec.gate-record.json');
    assert.strictEqual(gateRecord.gateRecordPath(root, 'probe-spec'), expected);
    const written = gateRecord.writeGateRecord(root, 'probe-spec', recordFor(root));
    assert.strictEqual(written, expected);
    const read = gateRecord.readGateRecord(root, 'probe-spec');
    assert.strictEqual(read.ok, true);
    assert.strictEqual(read.record.version, 1);
    assert.strictEqual(read.record.gate, 'test');
    assert.strictEqual(read.record.status, 'passed');
    assert.strictEqual(read.record.runId, 'run-1-probe-spec');
    assert.strictEqual(read.record.specSlug, 'probe-spec');
    assert.strictEqual(read.record.head, gateRecord.readHead(root));
    assert.match(read.record.treeHash, /^[0-9a-f]{64}$/);
    const decision = gateRecord.shouldReuseTestGate(read.record, gateRecord.computeTreeHash(root), 'probe-spec');
    assert.deepStrictEqual(decision, { reuse: true, reason: null });
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('gate_record - AC5: a missing record fails closed', () => {
  const root = setupRepo();
  try {
    const read = gateRecord.readGateRecord(root, 'probe-spec');
    assert.strictEqual(read.ok, false);
    assert.strictEqual(read.reason, 'missing-record');
    const decision = gateRecord.shouldReuseTestGate(read.record, gateRecord.computeTreeHash(root), 'probe-spec');
    assert.strictEqual(decision.reuse, false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('gate_record - AC5: a corrupt record fails closed', () => {
  const root = setupRepo();
  try {
    const file = gateRecord.gateRecordPath(root, 'probe-spec');
    fs.writeFileSync(file, '{not json', 'utf8');
    const read = gateRecord.readGateRecord(root, 'probe-spec');
    assert.strictEqual(read.ok, false);
    assert.strictEqual(read.reason, 'unreadable-record');
    assert.strictEqual(gateRecord.shouldReuseTestGate(read.record, gateRecord.computeTreeHash(root), 'probe-spec').reuse, false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('gate_record - AC5/AC6: version, slug, gate, status and hash checks fail closed', () => {
  const root = setupRepo();
  try {
    const hash = gateRecord.computeTreeHash(root);
    const cases = [
      [{ ...recordFor(root, { version: 2 }) }, 'unsupported-version'],
      [{ ...recordFor(root, { specSlug: 'other-spec' }) }, 'spec-slug-mismatch'],
      [{ ...recordFor(root, { gate: 'build' }) }, 'wrong-gate'],
      [{ ...recordFor(root, { status: 'failed' }) }, 'gate-not-passed'],
      [{ ...recordFor(root, { status: 'skipped' }) }, 'gate-not-passed'],
      [{ ...recordFor(root, { treeHash: '' }) }, 'missing-recorded-hash']
    ];
    for (const [record, reason] of cases) {
      const decision = gateRecord.shouldReuseTestGate(record, hash, 'probe-spec');
      assert.strictEqual(decision.reuse, false, `${reason} must not reuse`);
      assert.strictEqual(decision.reason, reason);
    }
    assert.strictEqual(gateRecord.shouldReuseTestGate(recordFor(root), 'different-hash', 'probe-spec').reason, 'tree-hash-mismatch');
    assert.strictEqual(gateRecord.shouldReuseTestGate(recordFor(root), null, 'probe-spec').reason, 'missing-current-hash');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
