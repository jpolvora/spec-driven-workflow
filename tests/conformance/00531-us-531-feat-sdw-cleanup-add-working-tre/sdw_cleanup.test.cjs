'use strict';

// Task 1 conformance tests (00531): read-only scan classification (AC1-AC4)
// and the mapped foundation risk obligations (NS1, NS2, NS3, NS7, INV1,
// INV3, INV4, INV11, INV14). All git commands below operate exclusively on
// temporary fixture repositories created under os.tmpdir().

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const CLI = path.join(REPO_ROOT, 'skills', 'sdw-cleanup', 'scripts', 'sdw_cleanup.cjs');
const CATEGORIES = new Set(['needs-commit', 'disposable', 'keep', 'warn']);
const EVIDENCE_PRODUCERS = /git[\s-]?status|porcelain|git[\s-]?worktree|index\.specs\.md|registry|run[\s-]?state|state[\s-]?file|\.state\.json|git[\s-]?stash|branch|manifest/i;
const DELETION_ACTION = /^\s*(delete|remove|rm|unlink)\b/i;

function cleanEnv() {
  const env = { ...process.env };
  for (const key of ['NODE_TEST_CONTEXT', 'GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE']) {
    delete env[key];
  }
  return env;
}

function git(root, ...args) {
  return execFileSync('git', ['-C', root, ...args], {
    encoding: 'utf8',
    env: cleanEnv(),
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 10 * 1024 * 1024
  });
}

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function normalizeRel(value) {
  return String(value || '').replace(/\\/g, '/').replace(/^\.\//, '');
}

function runCli(args, cwd) {
  return spawnSync(process.execPath, [CLI, ...args], {
    cwd,
    encoding: 'utf8',
    env: cleanEnv(),
    maxBuffer: 10 * 1024 * 1024
  });
}

function scan(root, extraArgs = []) {
  const res = runCli(['scan', '--root', root, '--json', ...extraArgs], root);
  assert.equal(res.status, 0, `scan failed (exit ${res.status}): ${res.stderr}\n${res.stdout}`);
  let data;
  try {
    data = JSON.parse(res.stdout);
  } catch (err) {
    assert.fail(`scan --json must emit JSON: ${err.message}\nstdout: ${res.stdout}\nstderr: ${res.stderr}`);
  }
  const entries = Array.isArray(data) ? data : Array.isArray(data.entries) ? data.entries : null;
  assert.ok(entries, `scan --json must emit an entries array: ${res.stdout}`);
  return { res, data, entries };
}

function assertEntryShape(entry) {
  assert.ok(entry && typeof entry === 'object', 'entry must be an object');
  assert.equal(typeof entry.path, 'string', 'entry.path must be a string');
  assert.ok(entry.path.trim(), 'entry.path must be non-empty');
  assert.ok(CATEGORIES.has(entry.category), `invalid category "${entry.category}" for ${entry.path}`);
  assert.ok(typeof entry.reason === 'string' && entry.reason.trim(), `entry.reason required for ${entry.path}`);
  assert.ok(entry.evidence !== undefined && entry.evidence !== null && String(entry.evidence).trim(),
    `entry.evidence required for ${entry.path}`);
  assert.ok(EVIDENCE_PRODUCERS.test(JSON.stringify(entry.evidence)),
    `entry.evidence for ${entry.path} must name a permitted evidence producer: ${JSON.stringify(entry.evidence)}`);
  const action = entry.action === undefined ? entry.proposedAction : entry.action;
  assert.ok(typeof action === 'string' && action.trim(), `entry.action required for ${entry.path}`);
  return action;
}

function assertNoDeletionProposed(entry) {
  const action = assertEntryShape(entry);
  assert.ok(!DELETION_ACTION.test(action), `entry ${entry.path} (${entry.category}) must not propose deletion: ${action}`);
}

function entryFor(entries, relPath) {
  const target = normalizeRel(relPath);
  return entries.find((entry) => normalizeRel(entry.path) === target);
}

function coveredBy(entries, relPath) {
  const target = normalizeRel(relPath);
  return entries.some((entry) => {
    const p = normalizeRel(entry.path);
    return p === target || target.startsWith(`${p}/`) || p.startsWith(`${target}/`);
  });
}

function porcelainPaths(root) {
  const out = git(root, 'status', '--porcelain=v1', '-z', '--untracked-files=all');
  const tokens = out.split('\0').filter(Boolean);
  const paths = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token[0] === 'R' || token[0] === 'C') i += 1;
    paths.push(normalizeRel(token.slice(3)));
  }
  return paths;
}

function extraWorktreePaths(root) {
  return git(root, 'worktree', 'list', '--porcelain')
    .split(/\r?\n/)
    .filter((line) => line.startsWith('worktree '))
    .map((line) => line.slice('worktree '.length))
    .filter((p) => path.resolve(p) !== path.resolve(root))
    .map((p) => normalizeRel(path.relative(root, p)));
}

function fileInventoryHash(root) {
  const rows = [];
  function walk(dir) {
    for (const name of fs.readdirSync(dir).sort()) {
      if (name === '.git') continue;
      const abs = path.join(dir, name);
      const rel = normalizeRel(path.relative(root, abs));
      const st = fs.lstatSync(abs);
      if (st.isSymbolicLink()) rows.push(`${rel} -> ${fs.readlinkSync(abs)}`);
      else if (st.isDirectory()) walk(abs);
      else rows.push(`${rel}:${sha256(fs.readFileSync(abs))}`);
    }
  }
  walk(root);
  return sha256(rows.join('\n'));
}

function snapshot(root) {
  return {
    status: sha256(git(root, 'status', '--porcelain')),
    stash: sha256(git(root, 'stash', 'list')),
    branches: sha256(git(root, 'branch', '--format=%(refname:short)')),
    index: sha256(git(root, 'ls-files', '-s')),
    files: fileInventoryHash(root)
  };
}

function writeJson(relPath, value) {
  fs.mkdirSync(path.dirname(relPath), { recursive: true });
  fs.writeFileSync(relPath, `${JSON.stringify(value, null, 2)}\n`);
}

function registryTable(rows) {
  const header = [
    '# Specification Index',
    '',
    '## Specifications',
    '',
    '| Prefix | Slug | Title | Status | Priority | Source | Spec Date | Validation | Archival Date |',
    '|---|---|---|---|---|---|---|---|---|'
  ];
  for (const [prefix, slug, title, status] of rows) {
    header.push(`| ${prefix} | ${slug} | ${title} | ${status} | mid | local | 2026-01-01 | PASS | - |`);
  }
  return `${header.join('\n')}\n`;
}

const DEFAULT_REGISTRY_ROWS = [
  ['00001', '00001-done', 'Completed Spec', 'completed'],
  ['00002', '00002-arch', 'Archived Spec', 'archived'],
  ['00003', '00003-pending', 'Pending Spec', 'pending'],
  ['00005', '00005-active', 'Active Run Spec', 'completed']
];

function createFixture(options = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cleanup-'));
  git(root, 'init', '-q');
  git(root, 'config', 'user.email', 'test@example.com');
  git(root, 'config', 'user.name', 'Test');
  const config = {
    specsDir: '{projectRoot}/.sdw/specs',
    stateDir: '{projectRoot}/.sdw/state',
    sandboxDir: '{projectRoot}/.sdw/sandbox'
  };
  Object.assign(config, options.config || {});
  writeJson(path.join(root, '.sdw', 'config.json'), config);
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  fs.mkdirSync(path.join(root, '.sdw', 'state'), { recursive: true });
  fs.mkdirSync(path.join(root, '.sdw', 'sandbox'), { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'specs', 'index.specs.md'),
    registryTable(options.registryRows || DEFAULT_REGISTRY_ROWS));
  fs.writeFileSync(path.join(root, 'README.md'), '# fixture\n');
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'init');
  return root;
}

function removeFixture(root) {
  try {
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  } catch (_) {}
}

function disposablePathsFromPlan(data) {
  const found = new Set();
  function visit(arr) {
    if (!Array.isArray(arr)) return;
    for (const item of arr) {
      if (typeof item === 'string') found.add(normalizeRel(item));
      else if (item && typeof item === 'object') {
        if ((item.category === 'disposable' || item.disposable === true) && typeof item.path === 'string') {
          found.add(normalizeRel(item.path));
        }
      }
    }
  }
  if (Array.isArray(data)) visit(data);
  else if (data && typeof data === 'object') {
    visit(data.entries);
    visit(data.disposable);
    visit(data.disposablePaths);
    if (data.plan && typeof data.plan === 'object') {
      visit(data.plan.entries);
      visit(data.plan.disposable);
      visit(data.plan.disposablePaths);
    }
  }
  return [...found];
}

test('AC1/NS7/INV1/INV11: scan classifies every status entry and worktree/sandbox inventory row with evidence and writes no file', () => {
  const root = createFixture();
  let outsideWorktree;
  try {
    fs.writeFileSync(path.join(root, 'README.md'), '# fixture\nedited\n');
    fs.writeFileSync(path.join(root, '.sdw', 'state', '00001-done.gate-record.json'), '{"status":"pass"}\n');
    fs.mkdirSync(path.join(root, '.sdw', 'sandbox', 'run-1-00001-done', 'repo'), { recursive: true });
    fs.writeFileSync(path.join(root, '.sdw', 'sandbox', 'run-1-00001-done', 'repo', 'sandbox.json'), '{}\n');
    outsideWorktree = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cleanup-wt-'));
    git(root, 'worktree', 'add', '-q', '--detach', outsideWorktree);

    const before = snapshot(root);
    const { data, entries } = scan(root);
    assert.deepEqual(snapshot(root), before, 'scan must not mutate tree, index, stash, branches, or any file');

    for (const entry of entries) assertEntryShape(entry);
    for (const key of ['sandbox', 'worktrees']) {
      const extra = data[key];
      if (Array.isArray(extra)) for (const row of extra) assertEntryShape(row);
    }

    const expectedPaths = porcelainPaths(root);
    assert.ok(expectedPaths.length > 0, 'fixture must have git status entries');
    for (const rel of expectedPaths) {
      assert.ok(coveredBy(entries, rel), `git status entry "${rel}" has no classification`);
    }

    const sandboxRow = entries.find((e) => {
      const p = normalizeRel(e.path);
      return p.startsWith('.sdw/sandbox/')
        && ('.sdw/sandbox/run-1-00001-done/repo/sandbox.json'.startsWith(`${p}/`)
          || p.startsWith('.sdw/sandbox/run-1-00001-done/repo'));
    }) || (Array.isArray(data.sandbox)
      ? data.sandbox.find((e) => normalizeRel(e.path).includes('run-1-00001-done'))
      : null);
    assert.ok(sandboxRow, 'sandbox subtree inventory row missing');
    assertEntryShape(sandboxRow);

    const worktreeRow = entries.find((e) => normalizeRel(e.path).includes('sdw-cleanup-wt-'))
      || (Array.isArray(data.worktrees)
        ? data.worktrees.find((e) => normalizeRel(e.path).includes('sdw-cleanup-wt-'))
        : null);
    assert.ok(worktreeRow, 'git worktree list inventory row missing');
    assertEntryShape(worktreeRow);
  } finally {
    if (outsideWorktree) removeFixture(outsideWorktree);
    removeFixture(root);
  }
});

test('AC2/NS1: staged and unstaged tracked modifications classify needs-commit and clean --path refuses', () => {
  const root = createFixture();
  try {
    fs.writeFileSync(path.join(root, 'README.md'), '# fixture\nunstaged change\n');
    fs.writeFileSync(path.join(root, 'staged.txt'), 'staged content\n');
    git(root, 'add', 'staged.txt');
    fs.writeFileSync(path.join(root, '.sdw', 'state', '00001-done.gate-record.json'), '{"status":"pass"}\n');

    const { entries } = scan(root);
    for (const rel of ['README.md', 'staged.txt']) {
      const matches = entries.filter((e) => normalizeRel(e.path) === rel);
      assert.equal(matches.length, 1, `expected exactly one classification for ${rel}`);
      assert.equal(matches[0].category, 'needs-commit', `${rel} must classify as needs-commit`);
      assertNoDeletionProposed(matches[0]);
    }
    assert.ok(!entries.some((e) => (e.category === 'disposable')
      && ['README.md', 'staged.txt'].includes(normalizeRel(e.path))), 'modified tracked files are never disposable');

    const beforeBytes = fs.readFileSync(path.join(root, 'README.md'));
    const clean = runCli(['clean', '--root', root, '--plan', 'plan-test', '--yes', '--path', 'README.md'], root);
    assert.notEqual(clean.status, 0,
      'clean --plan <id> --yes --path <modified tracked file> must be refused');
    const output = `${clean.stdout}\n${clean.stderr}`;
    assert.match(output, /README\.md|needs-commit|tracked|refus/i,
      `refusal must name the protected path or reason: ${output}`);
    assert.deepEqual(fs.readFileSync(path.join(root, 'README.md')), beforeBytes,
      'refused tracked file must stay byte-identical');
  } finally {
    removeFixture(root);
  }
});

test('AC3/NS2: unknown untracked paths near stateDir classify keep or warn and never enter disposable plan', () => {
  const root = createFixture();
  try {
    const notes = path.join(root, '.sdw', 'state', 'notes.txt');
    const mystery = path.join(root, '.sdw', 'state', 'legacy-mystery.json');
    fs.writeFileSync(notes, 'hand-written notes\n');
    fs.writeFileSync(mystery, '{"unknownShape":true}\n');
    fs.writeFileSync(path.join(root, '.sdw', 'state', '00001-done.gate-record.json'), '{"status":"pass"}\n');

    const { entries } = scan(root);
    for (const rel of ['.sdw/state/notes.txt', '.sdw/state/legacy-mystery.json']) {
      const entry = entryFor(entries, rel);
      assert.ok(entry, `missing classification for ${rel}`);
      assert.ok(['keep', 'warn'].includes(entry.category),
        `${rel} must fall back to keep or warn, got "${entry.category}"`);
      assertNoDeletionProposed(entry);
    }

    const clean = runCli(['clean', '--root', root, '--json'], root);
    assert.equal(clean.status, 0, `bare clean must succeed: ${clean.stderr}\n${clean.stdout}`);
    let plan = {};
    try { plan = JSON.parse(clean.stdout); } catch (_) {}
    const planned = disposablePathsFromPlan(plan);
    for (const rel of ['.sdw/state/notes.txt', '.sdw/state/legacy-mystery.json']) {
      assert.ok(!planned.includes(rel), `${rel} must not enter the disposable plan`);
    }
    assert.equal(fs.readFileSync(notes, 'utf8'), 'hand-written notes\n', 'unknown file untouched by bare clean');
    assert.equal(fs.readFileSync(mystery, 'utf8'), '{"unknownShape":true}\n', 'legacy shape untouched by bare clean');
  } finally {
    removeFixture(root);
  }
});

test('AC4: completed and archived spec state entries are disposable only when no non-terminal run references them', () => {
  const root = createFixture();
  try {
    fs.writeFileSync(path.join(root, '.sdw', 'state', '00001-done.gate-record.json'), '{"status":"pass"}\n');
    fs.mkdirSync(path.join(root, '.sdw', 'state', '00002-arch'), { recursive: true });
    fs.writeFileSync(path.join(root, '.sdw', 'state', '00002-arch', 'summary.json'), '{"archived":true}\n');
    writeJson(path.join(root, '.sdw', 'state', 'run-2-00001-done.state.json'), {
      runId: 'run-2-00001-done',
      specSlug: '00001-done',
      status: 'completed'
    });
    fs.writeFileSync(path.join(root, '.sdw', 'state', '00005-active.gate-record.json'), '{"status":"pass"}\n');
    writeJson(path.join(root, '.sdw', 'state', 'run-1-00005-active.state.json'), {
      runId: 'run-1-00005-active',
      specSlug: '00005-active',
      status: 'in_progress'
    });

    const { entries } = scan(root);
    for (const rel of ['.sdw/state/00001-done.gate-record.json', '.sdw/state/00002-arch/summary.json']) {
      const entry = entryFor(entries, rel);
      assert.ok(entry, `missing classification for ${rel}`);
      assert.equal(entry.category, 'disposable', `${rel} must classify as disposable`);
      assert.match(JSON.stringify(entry.evidence), /completed|archived|index\.specs\.md|registry/i,
        `${rel} disposable evidence must cite registry status`);
    }
    const activeEntry = entryFor(entries, '.sdw/state/00005-active.gate-record.json')
      || entryFor(entries, '.sdw/state/00005-active');
    assert.ok(activeEntry, 'missing classification for active spec state');
    assert.equal(activeEntry.category, 'keep', 'non-terminal run state forces keep');

    // State transition: closing the run makes the same spec state disposable.
    writeJson(path.join(root, '.sdw', 'state', 'run-1-00005-active.state.json'), {
      runId: 'run-1-00005-active',
      specSlug: '00005-active',
      status: 'completed'
    });
    const after = scan(root);
    const closedEntry = entryFor(after.entries, '.sdw/state/00005-active.gate-record.json')
      || entryFor(after.entries, '.sdw/state/00005-active');
    assert.ok(closedEntry, 'missing classification after run completion');
    assert.equal(closedEntry.category, 'disposable', 'completed run no longer blocks disposable');
  } finally {
    removeFixture(root);
  }
});

test('AC4/NS3: pending, unregistered, and active-run spec state entries fall back to exact keep', () => {
  const root = createFixture();
  try {
    fs.writeFileSync(path.join(root, '.sdw', 'state', '00003-pending.gate-record.json'), '{"status":"pass"}\n');
    fs.writeFileSync(path.join(root, '.sdw', 'state', '00009-missing.gate-record.json'), '{"status":"pass"}\n');
    fs.mkdirSync(path.join(root, '.sdw', 'state', '00005-active'), { recursive: true });
    fs.writeFileSync(path.join(root, '.sdw', 'state', '00005-active', 'task-1.evidence.json'), '{}' + '\n');
    writeJson(path.join(root, '.sdw', 'state', 'run-9-00005-active.state.json'), {
      runId: 'run-9-00005-active',
      specSlug: '00005-active',
      status: 'paused'
    });

    const { entries } = scan(root);
    const pend = entryFor(entries, '.sdw/state/00003-pending.gate-record.json');
    assert.ok(pend);
    assert.equal(pend.category, 'keep', 'pending spec state must fall back to keep');
    assertNoDeletionProposed(pend);

    const missing = entryFor(entries, '.sdw/state/00009-missing.gate-record.json');
    assert.ok(missing);
    assert.equal(missing.category, 'keep', 'unregistered spec state must fall back to keep');
    assertNoDeletionProposed(missing);

    const active = entryFor(entries, '.sdw/state/00005-active')
      || entryFor(entries, '.sdw/state/00005-active/task-1.evidence.json');
    assert.ok(active);
    assert.equal(active.category, 'keep', 'state subtree referenced by non-terminal run must fall back to keep');
    assertNoDeletionProposed(active);
  } finally {
    removeFixture(root);
  }
});

test('INV3: path tokens resolve inside project root and outside-root stateDir is refused', () => {
  const root = createFixture({
    config: { stateDir: '{projectRoot}/.sdw/custom-state' }
  });
  let outsideState;
  try {
    fs.mkdirSync(path.join(root, '.sdw', 'custom-state'), { recursive: true });
    fs.writeFileSync(path.join(root, '.sdw', 'custom-state', '00001-done.gate-record.json'), '{"status":"pass"}\n');
    const { entries } = scan(root);
    const custom = entryFor(entries, '.sdw/custom-state/00001-done.gate-record.json');
    assert.ok(custom, 'resolved custom stateDir artifacts must be classified');
    assert.equal(custom.category, 'disposable', 'completed-spec state under custom stateDir must classify disposable');

    outsideState = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cleanup-outside-'));
    fs.writeFileSync(path.join(outsideState, '00001-done.gate-record.json'), '{"status":"pass"}\n');
    writeJson(path.join(root, '.sdw', 'config.json'), {
      specsDir: '{projectRoot}/.sdw/specs',
      stateDir: outsideState,
      sandboxDir: '{projectRoot}/.sdw/sandbox'
    });
    const refused = runCli(['scan', '--root', root, '--json'], root);
    assert.notEqual(refused.status, 0, 'scan must refuse stateDir resolving outside the project root');
    assert.match(`${refused.stdout}\n${refused.stderr}`, /outside|project root|confin|escape/i,
      'refusal must name the outside-root confinement violation');
    assert.equal(fs.readFileSync(path.join(outsideState, '00001-done.gate-record.json'), 'utf8'),
      '{"status":"pass"}\n', 'outside-root file untouched');
  } finally {
    if (outsideState) removeFixture(outsideState);
    removeFixture(root);
  }
});

test('INV3/INV14: symlink under stateDir escaping project root is never disposable', () => {
  const root = createFixture();
  let outsideDir;
  try {
    outsideDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cleanup-link-target-'));
    const target = path.join(outsideDir, '00001-done.gate-record.json');
    fs.writeFileSync(target, '{"status":"pass"}\n');
    const link = path.join(root, '.sdw', 'state', '00001-done-link.json');
    fs.symlinkSync(target, link);

    const res = runCli(['scan', '--root', root, '--json'], root);
    if (res.status !== 0) {
      assert.match(`${res.stdout}\n${res.stderr}`, /symlink|outside|project root|confin|escape/i,
        'symlink escape refusal must name the violation');
    } else {
      const data = JSON.parse(res.stdout);
      const entries = Array.isArray(data) ? data : data.entries;
      const entry = entryFor(entries, '.sdw/state/00001-done-link.json');
      assert.ok(entry, 'escaping symlink must be inventoried or refused');
      assert.ok(['keep', 'warn'].includes(entry.category),
        `escaping symlink must not classify disposable, got "${entry.category}"`);
      assertNoDeletionProposed(entry);
    }
    assert.equal(fs.readFileSync(target, 'utf8'), '{"status":"pass"}\n', 'outside target untouched');
  } finally {
    if (outsideDir) removeFixture(outsideDir);
    removeFixture(root);
  }
});

test('INV11/INV14: filesystem timestamps never produce disposable and legacy unknown shapes fall back to keep or warn', () => {
  const root = createFixture();
  try {
    const old = new Date(Date.UTC(2015, 0, 1));
    const oldUnknown = path.join(root, '.sdw', 'state', '00001-done-unknown-shape.bin');
    fs.writeFileSync(oldUnknown, Buffer.from([0, 1, 2, 3]));
    fs.utimesSync(oldUnknown, old, old);
    const oldManifest = path.join(root, '.sdw', 'state', 'batch-legacy.json');
    fs.writeFileSync(oldManifest, '{"batchId":"batch-legacy","status":"completed","items":[]}\n');
    fs.utimesSync(oldManifest, old, old);

    const { entries } = scan(root);
    for (const rel of ['.sdw/state/00001-done-unknown-shape.bin', '.sdw/state/batch-legacy.json']) {
      const entry = entryFor(entries, rel);
      assert.ok(entry, `missing classification for legacy artifact ${rel}`);
      assert.ok(['keep', 'warn'].includes(entry.category),
        `old mtime must not create a disposable verdict for ${rel}, got "${entry.category}"`);
      assertNoDeletionProposed(entry);
    }

    const fresh = path.join(root, '.sdw', 'state', '00002-arch.gate-record.json');
    fs.writeFileSync(fresh, '{"status":"pass"}\n');
    const after = scan(root);
    const freshEntry = entryFor(after.entries, '.sdw/state/00002-arch.gate-record.json');
    assert.ok(freshEntry);
    assert.equal(freshEntry.category, 'disposable', 'disposable must come from registry evidence, not mtime');
    assert.match(JSON.stringify(freshEntry.evidence), /index\.specs\.md|registry|archived/i,
      'disposable evidence must cite registry status');
  } finally {
    removeFixture(root);
  }
});

test('INV1: bare clean prints the disposable plan without mutating tree, index, stash, or branches', () => {
  const root = createFixture();
  try {
    fs.writeFileSync(path.join(root, 'README.md'), '# fixture\nlocal edit\n');
    fs.writeFileSync(path.join(root, '.sdw', 'state', '00001-done.gate-record.json'), '{"status":"pass"}\n');
    const before = snapshot(root);
    const res = runCli(['clean', '--root', root], root);
    assert.equal(res.status, 0, `bare clean must succeed: ${res.stderr}\n${res.stdout}`);
    assert.deepEqual(snapshot(root), before, 'bare clean must not mutate tree, index, stash, or branches');
  } finally {
    removeFixture(root);
  }
});

test('INV4: scan on a non-git root fails closed naming the root as not a git repository', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cleanup-nogit-'));
  try {
    fs.mkdirSync(path.join(root, '.sdw', 'state'), { recursive: true });
    fs.writeFileSync(path.join(root, '.sdw', 'state', '00001-done.gate-record.json'), '{"status":"pass"}\n');
    const before = fileInventoryHash(root);
    const res = runCli(['scan', '--root', root, '--json'], root);
    assert.equal(res.status, 1, `scan on a non-git root must exit 1, got ${res.status}`);
    const output = `${res.stdout}\n${res.stderr}`;
    assert.match(output, /not a git repositor/i, `error must name non-git root: ${output}`);
    assert.match(output, new RegExp(path.basename(root).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
      'error must name the offending root');
    assert.equal(fileInventoryHash(root), before, 'failed scan must not write files');
  } finally {
    removeFixture(root);
  }
});
