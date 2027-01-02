'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');

function makeRoot() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00071-'));
  execSync('git init', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.name "SDW Tester"', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.email "tester@sdw.org"', { cwd: tmpDir, stdio: 'ignore' });
  return tmpDir;
}

function writeSpec(root, slug, status) {
  const dir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${slug}.md`);
  fs.writeFileSync(file, `---\nslug: ${slug}\ntitle: T ${slug}\nstatus: ${status}\n---\n# T\n`, 'utf8');
  return file;
}

// AC3: automation gating defaults to off and never rejects absent keys.
test('00071 AC3: isAutonomousDelivery defaults false, true only when both flags set', () => {
  assert.equal(sdwRun.isAutonomousDelivery(undefined), false);
  assert.equal(sdwRun.isAutonomousDelivery(null), false);
  assert.equal(sdwRun.isAutonomousDelivery({}), false);
  assert.equal(sdwRun.isAutonomousDelivery({ automation: undefined }), false);
  assert.equal(sdwRun.isAutonomousDelivery({ automation: { autoShip: true } }), false);
  assert.equal(sdwRun.isAutonomousDelivery({ automation: { autoMerge: true } }), false);
  assert.equal(sdwRun.isAutonomousDelivery({ automation: { autoShip: true, autoMerge: false } }), false);
  assert.equal(sdwRun.isAutonomousDelivery({ automation: { autoShip: true, autoMerge: true } }), true);
});

// AC1: header sync reuses sdw-spec status machinery (ready-to-implement -> implemented).
test('00071 AC1: syncSpecHeaderImplemented writes implemented via spec machinery', () => {
  const root = makeRoot();
  try {
    const slug = '00071-ac1-sync-check';
    writeSpec(root, slug, 'ready-to-implement');
    execSync('git add -A && git commit -m init', { cwd: root, stdio: 'ignore' });
    const ok = sdwRun.syncSpecHeaderImplemented(root, slug, {});
    assert.equal(ok, true, 'header sync must confirm implemented');
    const content = fs.readFileSync(path.join(root, '.sdw', 'specs', `${slug}.md`), 'utf8');
    assert.match(content, /^status:\s*implemented$/m, 'header must read implemented');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// AC1 force path: a draft header still lands on implemented (delivery is authoritative).
test('00071 AC1: syncSpecHeaderImplemented forces draft to implemented', () => {
  const root = makeRoot();
  try {
    const slug = '00071-ac1-force-check';
    writeSpec(root, slug, 'draft');
    execSync('git add -A && git commit -m init', { cwd: root, stdio: 'ignore' });
    const ok = sdwRun.syncSpecHeaderImplemented(root, slug, {});
    assert.equal(ok, true);
    const content = fs.readFileSync(path.join(root, '.sdw', 'specs', `${slug}.md`), 'utf8');
    assert.match(content, /^status:\s*implemented$/m);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// AC2: delivery file set carries spec file + registry row + evidence together.
test('00071 AC2: collectDeliveryFiles includes spec header file and index with evidence', async (t) => {
  const root = makeRoot();
  try {
    const slug = '00071-ac2-delivery-check';
    const specAbs = writeSpec(root, slug, 'ready-to-implement');
    const specsDir = path.join(root, '.sdw', 'specs');
    fs.writeFileSync(path.join(specsDir, 'index.specs.md'), '# Specification Index\n', 'utf8');
    execSync('git add -A && git commit -m init', { cwd: root, stdio: 'ignore' });
    const relSpec = path.relative(root, specAbs).replace(/\\/g, '/');
    const fakeState = {
      specPath: specAbs,
      steps: { 4: { tasks: { 'task-1': { status: 'completed', filesChanged: ['tracked.txt'] } } } }
    };
    const files = sdwRun.collectDeliveryFiles(root, slug, fakeState);
    assert.ok(files.includes('tracked.txt'), 'evidence file present');
    assert.ok(files.includes('.sdw/specs/index.specs.md'), 'registry present');
    assert.ok(files.includes(relSpec), 'spec header file present in same set');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }

  // 00598: Step 6 delivery commit must not sweep untracked pending registry
  // rows into the committed index.specs.md blob (issue #598).
  const row = (prefix, slug, status) =>
    `| ${prefix} | ${slug} | Title ${prefix} | ${status} | mid | local | 2027-01-01 | PASS | - |`;
  const header = [
    '# Specification Index', '',
    '| Prefix | Slug | Title | Status | Priority | Source | Spec Date | Validation | Archival Date |',
    '|---|---|---|---|---|---|---|---|---|'
  ];
  const root598 = makeRoot();
  try {
    const specsDir = path.join(root598, '.sdw', 'specs');
    fs.mkdirSync(specsDir, { recursive: true });
    writeSpec(root598, '00590-tracked-spec', 'completed');
    fs.writeFileSync(path.join(specsDir, 'index.specs.md'),
      [...header, row('00590', '00590-tracked-spec', 'completed')].join('\n') + '\n', 'utf8');
    execSync('git add -A && git commit -m init', { cwd: root598, stdio: 'ignore' });
    // Working tree now also carries the active completed row, an untracked
    // pending spec file + row, an untracked -v02- revision row for a tracked
    // base spec, and a dangling row with no file at all.
    writeSpec(root598, '00998-active-delivery', 'implemented');
    const untrackedAbs = writeSpec(root598, '00999-untracked-pending', 'ready-to-implement');
    const untrackedRevAbs = writeSpec(root598, '00590-v02-tracked-spec', 'draft');
    const untrackedBefore = fs.readFileSync(untrackedAbs, 'utf8');
    const wtIndex = [...header,
      row('00590', '00590-tracked-spec', 'completed'),
      row('00590', '00590-v02-tracked-spec', 'pending'),
      row('00996', '', 'pending'),
      row('00997', '00997-ghost-row', 'pending'),
      row('00998', '00998-active-delivery', 'completed'),
      row('00999', '00999-untracked-pending', 'pending')
    ].join('\n') + '\n';
    fs.writeFileSync(path.join(specsDir, 'index.specs.md'), wtIndex, 'utf8');
    const deliveryFiles = ['.sdw/specs/00998-active-delivery.md', '.sdw/specs/index.specs.md'];
    const res = sdwRun.stageAndCommitOnly(root598, deliveryFiles, 'feat(00998-active-delivery): implement 00998-active-delivery');
    assert.equal(res.committed, true, 'delivery commit created');
    const committedBlob = execSync('git show HEAD:.sdw/specs/index.specs.md', { cwd: root598, encoding: 'utf8' });

    await t.test('00598 AC1: committed index.specs.md omits untracked pending and dangling rows', () => {
      assert.ok(!committedBlob.includes('00999-untracked-pending'), 'untracked pending row omitted from committed blob');
      assert.ok(!committedBlob.includes('00590-v02-tracked-spec'), 'untracked revision row omitted even when base file is tracked');
      assert.ok(!committedBlob.includes('00996'), 'blank-slug row with spec prefix omitted from committed blob');
      assert.ok(!committedBlob.includes('00997-ghost-row'), 'row with no spec file omitted from committed blob');
      assert.ok(committedBlob.includes('00590-tracked-spec'), 'HEAD-tracked spec row retained');
      assert.ok(fs.existsSync(untrackedRevAbs), 'untracked revision .md still exists on disk');
    });

    await t.test('00598 AC2: untracked spec file and working-tree index remain intact on disk', () => {
      assert.ok(fs.existsSync(untrackedAbs), 'untracked spec .md still exists');
      assert.equal(fs.readFileSync(untrackedAbs, 'utf8'), untrackedBefore, 'untracked spec .md untouched');
      assert.equal(fs.readFileSync(path.join(specsDir, 'index.specs.md'), 'utf8'), wtIndex, 'working-tree index untouched');
    });

    await t.test('00598 AC3: committed blob retains active spec completed row', () => {
      const activeLine = committedBlob.split('\n').find(l => l.includes('00998-active-delivery'));
      assert.ok(activeLine, 'active spec row present in committed blob');
      assert.match(activeLine, /\|\s*completed\s*\|/, 'active spec row marked completed');
    });
  } finally {
    fs.rmSync(root598, { recursive: true, force: true });
  }

  await t.test('00598 AC4: non-git workspace and missing index continue without failing', () => {
    const plain = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00598-nongit-'));
    try {
      fs.writeFileSync(path.join(plain, 'plain.txt'), 'x\n', 'utf8');
      const res = sdwRun.stageAndCommitOnly(plain, ['plain.txt'], 'feat(x): no git');
      assert.equal(res.committed, false, 'non-git workspace commits nothing and does not throw');
    } finally {
      fs.rmSync(plain, { recursive: true, force: true });
    }
    const noIndex = makeRoot();
    try {
      fs.writeFileSync(path.join(noIndex, 'only.txt'), 'y\n', 'utf8');
      const res = sdwRun.stageAndCommitOnly(noIndex, ['only.txt', '.sdw/specs/index.specs.md'], 'feat(y): no index');
      assert.equal(res.committed, true, 'git workspace without index.specs.md still commits scoped files');
    } finally {
      fs.rmSync(noIndex, { recursive: true, force: true });
    }
  });
});
