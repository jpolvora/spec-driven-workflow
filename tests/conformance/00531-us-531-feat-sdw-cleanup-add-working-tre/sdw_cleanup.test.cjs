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

// ---------------------------------------------------------------------------
// Task 2 conformance tests (00531): AC5-AC8 and mapped workflow risk
// obligations (NS1, NS4, NS5, NS6, NS11, NS13, INV1, INV2, INV3, INV6,
// INV7, INV8, INV15). Fixtures stay inside os.tmpdir() temp git repos; the
// CLI surface exercised here is the documented sdw-cleanup contract:
// clean [--plan <id> --yes] [--path <rel>], stash --path <rel>
// [--include-untracked], restore --stash <ref> [--drop], branches [--apply],
// and worktrees [--apply].
// ---------------------------------------------------------------------------

const CORE_PATH = path.join(REPO_ROOT, 'skills', 'sdw-cleanup', 'scripts', 'cleanup_core.cjs');

function cliOutput(res) {
  return `${res.stdout}\n${res.stderr}`;
}

function isParseError(output) {
  return /unknown argument|unknown subcommand|^usage:/im.test(output);
}

function firstSuccess(variants, cwd) {
  for (const args of variants) {
    const res = runCli(args, cwd);
    if (res.status === 0) return { args, res, output: cliOutput(res) };
  }
  const args = variants[0];
  const res = runCli(args, cwd);
  return { args, res, output: cliOutput(res) };
}

function semanticRefusal(variants, cwd) {
  let first = null;
  for (const args of variants) {
    const res = runCli(args, cwd);
    const output = cliOutput(res);
    if (res.status !== 0 && !isParseError(output)) return { args, res, output };
    if (!first) first = { args, res, output };
  }
  return first;
}

function coreDigest(root) {
  const rows = [
    sha256(git(root, 'status', '--porcelain')),
    sha256(git(root, 'stash', 'list')),
    sha256(git(root, 'branch', '--format=%(refname:short)')),
    sha256(git(root, 'ls-files', '-s'))
  ];
  const files = [];
  function walk(dir) {
    for (const name of fs.readdirSync(dir).sort()) {
      if (name === '.git') continue;
      const abs = path.join(dir, name);
      const rel = normalizeRel(path.relative(root, abs));
      if (rel.split('/').includes('cleanup-plans')) continue;
      const st = fs.lstatSync(abs);
      if (st.isSymbolicLink()) files.push(`${rel} -> ${fs.readlinkSync(abs)}`);
      else if (st.isDirectory()) walk(abs);
      else files.push(`${rel}:${sha256(fs.readFileSync(abs))}`);
    }
  }
  walk(root);
  rows.push(sha256(files.join('\n')));
  return rows.join('|');
}

function planFiles(root, stateRel = '.sdw/state') {
  const dir = path.join(root, stateRel, 'cleanup-plans');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((name) => name.endsWith('.json')).sort();
}

function parsePlanFile(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (_) {
    return null;
  }
}

function assertPlanArtifact(root, planId, stateRel = '.sdw/state') {
  const file = path.join(root, stateRel, 'cleanup-plans', `${planId}.json`);
  assert.ok(fs.existsSync(file), `cleanup plan artifact ${normalizeRel(path.relative(root, file))} must be written before mutation`);
  const plan = parsePlanFile(file);
  assert.ok(plan && typeof plan === 'object', 'plan artifact must be valid JSON object');
  const keys = JSON.stringify(plan);
  assert.match(keys, /"(planId|id)"/, 'plan artifact must carry a plan id');
  assert.match(keys, /"(hash|entryHash|planHash|digest)"/i, 'plan artifact must carry an entry hash');
  assert.match(keys, /"scope"/i, 'plan artifact must carry scope');
  assert.match(keys, /"confirm/i, 'plan artifact must carry confirmation state');
  return { file, plan };
}

function ensurePlan(root, planId, stateRel = '.sdw/state') {
  const candidates = [
    ['clean', '--root', root, '--plan', planId],
    ['clean', '--root', root, '--plan', planId, '--json'],
    ['clean', '--root', root, '--write-plan', '--plan', planId],
    ['clean', '--root', root, '--write-plan', '--plan', planId, '--json'],
    ['clean', '--root', root, '--json'],
    ['clean', '--root', root]
  ];
  for (const args of candidates) {
    const res = runCli(args, root);
    if (res.status !== 0) continue;
    const direct = path.join(root, stateRel, 'cleanup-plans', `${planId}.json`);
    if (fs.existsSync(direct)) {
      return { args, planId, ...assertPlanArtifact(root, planId, stateRel) };
    }
    let discovered = planId;
    try {
      const data = JSON.parse(res.stdout);
      discovered = data.planId || (data.plan && data.plan.id) || planId;
    } catch (_) {
      const match = `${res.stdout}\n${res.stderr}`.match(/plan(?:\s+id)?[:=\s]+([A-Za-z0-9._-]+)/i);
      if (match) discovered = match[1];
    }
    const found = planFiles(root, stateRel).find((name) => name.replace(/\.json$/, '') === discovered)
      || planFiles(root, stateRel)[0];
    if (found) {
      const id = found.replace(/\.json$/, '');
      return { args, planId: id, ...assertPlanArtifact(root, id, stateRel) };
    }
  }
  assert.fail(`no cleanup plan artifact appeared under ${stateRel}/cleanup-plans/ after dry-run clean invocations`);
}

function restoreVariants(root, ref, extra = []) {
  return [
    ['restore', '--root', root, '--stash', ref, ...extra],
    ['restore', '--root', root, ref, ...extra],
    ['restore', '--root', root, '--stash', ref, '--json', ...extra],
    ['restore', '--root', root, ref, '--json', ...extra]
  ];
}

function branchesApplyVariants(root, names, extra = []) {
  const named = names.flatMap((name) => ['--branch', name]);
  return [
    ['branches', '--root', root, '--apply', ...named, ...extra],
    ['branches', '--root', root, '--apply', ...names, ...extra],
    ['branches', '--root', root, '--apply', ...named, '--yes', ...extra],
    ['branches', '--root', root, '--apply', ...names, '--yes', ...extra]
  ];
}

function worktreeApplyVariants(root, planId, targets = []) {
  const pathArgs = targets.flatMap((p) => ['--path', p]);
  return [
    ['worktrees', '--apply', '--root', root, '--plan', planId, '--yes', ...pathArgs],
    ['worktrees', '--apply', '--root', root, '--plan', planId, '--yes', ...targets],
    ['worktrees', '--apply', '--root', root, '--plan', planId, '--yes', ...targets.flatMap((p) => ['--worktree', p])],
    ['worktrees', '--apply', '--root', root, '--plan', planId, '--yes']
  ];
}

function branchNamesFromJson(stdout) {
  let data;
  try { data = JSON.parse(stdout); } catch (_) { return null; }
  const rows = Array.isArray(data) ? data
    : Array.isArray(data.branches) ? data.branches
      : Array.isArray(data.entries) ? data.entries : null;
  if (!rows) return null;
  return rows.map((row) => typeof row === 'string' ? row : (row && (row.name || row.branch || row.path)));
}

test('AC5/INV1: clean without a confirmed plan prints the disposable plan and deletes nothing', () => {
  const root = createFixture();
  try {
    const readme = path.join(root, 'README.md');
    const disposable = path.join(root, '.sdw', 'state', '00001-done.gate-record.json');
    const unknown = path.join(root, '.sdw', 'state', 'notes.txt');
    fs.writeFileSync(readme, '# fixture\nlocal edit\n');
    fs.writeFileSync(disposable, '{"status":"pass"}\n');
    fs.writeFileSync(unknown, 'hand-written\n');
    const before = coreDigest(root);

    const dry = runCli(['clean', '--root', root, '--json'], root);
    assert.equal(dry.status, 0, `bare clean must succeed: ${cliOutput(dry)}`);
    assert.match(dry.stdout, /00001-done\.gate-record\.json/,
      `bare clean must print the disposable plan: ${dry.stdout}`);
    assert.deepEqual(coreDigest(root), before,
      'bare clean must not mutate tree, index, stash, branches, or files outside cleanup-plans');
    assert.equal(fs.readFileSync(readme, 'utf8'), '# fixture\nlocal edit\n');
    assert.equal(fs.readFileSync(disposable, 'utf8'), '{"status":"pass"}\n');
    assert.equal(fs.readFileSync(unknown, 'utf8'), 'hand-written\n');

    const yesOnly = semanticRefusal([['clean', '--root', root, '--yes']], root);
    assert.notEqual(yesOnly.res.status, 0, 'clean --yes without --plan must be refused');
    assert.ok(!isParseError(yesOnly.output), `unexpected CLI parse error: ${yesOnly.output}`);
    assert.match(yesOnly.output, /--plan|plan/i, `refusal must require a plan: ${yesOnly.output}`);
    assert.deepEqual(coreDigest(root), before, 'unconfirmed clean --yes must delete nothing');

    const planOnly = runCli(['clean', '--root', root, '--plan', 'unconfirmed-plan'], root);
    assert.ok(planOnly.status !== 0 || coreDigest(root) === before,
      'clean --plan without --yes must never delete files');
    assert.ok(fs.existsSync(disposable), 'disposable artifact survives without confirmation');
  } finally {
    removeFixture(root);
  }
});

test('AC5/AC14/INV6: confirmed plan deletes only revalidated disposable paths and replay reports skipped', () => {
  const root = createFixture();
  try {
    const readme = path.join(root, 'README.md');
    const done = path.join(root, '.sdw', 'state', '00001-done.gate-record.json');
    const arch = path.join(root, '.sdw', 'state', '00002-arch.gate-record.json');
    const keep = path.join(root, '.sdw', 'state', '00003-pending.gate-record.json');
    const notes = path.join(root, 'notes.txt');
    fs.writeFileSync(readme, '# fixture\nlocal edit\n');
    fs.writeFileSync(done, '{"status":"pass"}\n');
    fs.writeFileSync(arch, '{"status":"pass"}\n');
    fs.writeFileSync(keep, '{"status":"pass"}\n');
    fs.writeFileSync(notes, 'unknown file\n');

    const planned = ensurePlan(root, 'plan-clean-1');
    assert.ok(planned.planId, 'plan id must be available before confirmation');

    const applied = runCli(['clean', '--root', root, '--plan', planned.planId, '--yes'], root);
    assert.equal(applied.status, 0, `confirmed clean must succeed: ${cliOutput(applied)}`);
    assert.ok(!fs.existsSync(done), 'completed-spec disposable artifact must be deleted');
    assert.ok(!fs.existsSync(arch), 'archived-spec disposable artifact must be deleted');
    assert.equal(fs.readFileSync(keep, 'utf8'), '{"status":"pass"}\n', 'pending-spec keep artifact untouched');
    assert.equal(fs.readFileSync(notes, 'utf8'), 'unknown file\n', 'unknown untracked file untouched');
    assert.equal(fs.readFileSync(readme, 'utf8'), '# fixture\nlocal edit\n',
      'modified tracked file stays byte-identical');
    assert.equal(sha256(git(root, 'stash', 'list')), sha256(''), 'apply must not touch stash');

    const replay = runCli(['clean', '--root', root, '--plan', planned.planId, '--yes'], root);
    assert.equal(replay.status, 0, `replaying a confirmed plan after full apply must be safe: ${cliOutput(replay)}`);
    assert.match(cliOutput(replay), /skip|already|no disposable/i,
      `already-deleted disposable paths must be reported as skipped: ${cliOutput(replay)}`);
  } finally {
    removeFixture(root);
  }
});

test('NS13/INV15: stale plan is refused until re-planned; partial apply replay reports per-entry results', () => {
  const root = createFixture();
  try {
    const done = path.join(root, '.sdw', 'state', '00001-done.gate-record.json');
    const arch = path.join(root, '.sdw', 'state', '00002-arch.gate-record.json');
    fs.writeFileSync(done, '{"status":"pass"}\n');
    fs.writeFileSync(arch, '{"status":"pass"}\n');

    const planned = ensurePlan(root, 'plan-stale');
    const extra = path.join(root, '.sdw', 'state', '00001-done.gate-record-2.json');
    fs.writeFileSync(extra, '{"status":"pass"}\n');

    const stale = runCli(['clean', '--root', root, '--plan', planned.planId, '--yes'], root);
    assert.notEqual(stale.status, 0, 'apply with an entry hash that differs from a fresh re-scan must be refused');
    const staleOut = cliOutput(stale);
    assert.ok(!isParseError(staleOut), `unexpected CLI parse error: ${staleOut}`);
    assert.match(staleOut, /hash|stale|re-scan|rescan|plan/i,
      `stale plan refusal must name plan revalidation: ${staleOut}`);
    assert.equal(fs.readFileSync(extra, 'utf8'), '{"status":"pass"}\n',
      'refused stale apply must leave the new disposable path untouched');

    const replanned = ensurePlan(root, 'plan-fresh');
    assert.notEqual(replanned.planId, planned.planId, 'a new plan id must be written after re-scan');
    fs.rmSync(arch, { force: true }); // simulate failure after partial apply
    const partial = runCli(['clean', '--root', root, '--plan', replanned.planId, '--yes'], root);
    assert.equal(partial.status, 0, `replay after partial apply must report per-entry results: ${cliOutput(partial)}`);
    assert.match(cliOutput(partial), /skip/i, 'missing partial-apply path must be reported as skipped');
    assert.ok(!fs.existsSync(done), 'remaining disposable path must be deleted on replay');
    assert.ok(!fs.existsSync(extra), 'new disposable path must be deleted on replay');
  } finally {
    removeFixture(root);
  }
});

test('NS1: clean with a confirmed plan still refuses a modified tracked --path byte-identically', () => {
  const root = createFixture();
  try {
    const readme = path.join(root, 'README.md');
    const disposable = path.join(root, '.sdw', 'state', '00001-done.gate-record.json');
    fs.writeFileSync(readme, '# fixture\nprotected edit\n');
    fs.writeFileSync(disposable, '{"status":"pass"}\n');
    const planned = ensurePlan(root, 'plan-ns1');
    const beforeBytes = fs.readFileSync(readme);

    const refused = runCli(['clean', '--root', root, '--plan', planned.planId, '--yes', '--path', 'README.md'], root);
    assert.notEqual(refused.status, 0, 'clean --plan <id> --yes --path <modified tracked file> must be refused');
    const output = cliOutput(refused);
    assert.ok(!isParseError(output), `unexpected CLI parse error: ${output}`);
    assert.match(output, /README\.md|needs-commit|tracked|refus/i,
      `refusal must name the protected path or reason: ${output}`);
    assert.deepEqual(fs.readFileSync(readme), beforeBytes, 'refused tracked file must stay byte-identical');
    assert.equal(fs.readFileSync(disposable, 'utf8'), '{"status":"pass"}\n',
      'refusal must not delete unrelated disposable entries');
  } finally {
    removeFixture(root);
  }
});

test('NS4/INV3: escaping symlink under stateDir is refused by apply even with a disposable-shaped name', () => {
  const root = createFixture();
  let outsideDir;
  try {
    outsideDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cleanup-escape-'));
    const target = path.join(outsideDir, '00001-done.gate-record.json');
    fs.writeFileSync(target, '{"status":"pass"}\n');
    const linkRel = '.sdw/state/00001-done.gate-record.json';
    fs.symlinkSync(target, path.join(root, linkRel));
    const realDisposable = path.join(root, '.sdw', 'state', '00002-arch.gate-record.json');
    fs.writeFileSync(realDisposable, '{"status":"pass"}\n');

    const { entries } = scan(root);
    const linkEntry = entryFor(entries, linkRel);
    assert.ok(linkEntry, 'escaping symlink must be inventoried');
    assert.ok(['keep', 'warn'].includes(linkEntry.category),
      `escaping symlink must not be classified disposable, got "${linkEntry.category}"`);
    assertNoDeletionProposed(linkEntry);

    const planned = ensurePlan(root, 'plan-ns4');
    const refused = runCli(['clean', '--root', root, '--plan', planned.planId, '--yes', '--path', linkRel], root);
    assert.notEqual(refused.status, 0, 'apply must refuse an escaping symlink under stateDir');
    const output = cliOutput(refused);
    assert.ok(!isParseError(output), `unexpected CLI parse error: ${output}`);
    assert.match(output, /outside|symlink|confin|escape|refus/i,
      `refusal must name the confinement violation: ${output}`);
    assert.equal(fs.readFileSync(target, 'utf8'), '{"status":"pass"}\n',
      'outside-root target must stay byte-identical');
    assert.equal(fs.lstatSync(path.join(root, linkRel)).isSymbolicLink(), true,
      'escaping symlink must not be removed by apply');
  } finally {
    if (outsideDir) removeFixture(outsideDir);
    removeFixture(root);
  }
});

test('AC6/INV8: stash creates one named stash of listed tracked paths and restore applies or drops explicitly', () => {
  const root = createFixture();
  try {
    const readme = path.join(root, 'README.md');
    const extra = path.join(root, 'tracked.txt');
    const untracked = path.join(root, 'notes.txt');
    fs.writeFileSync(extra, 'tracked base\n');
    git(root, 'add', 'tracked.txt');
    git(root, 'commit', '-qm', 'add tracked.txt');
    fs.writeFileSync(readme, '# fixture\nstashed edit\n');
    fs.writeFileSync(extra, 'tracked edit\n');
    fs.writeFileSync(untracked, 'hand-written\n');

    const untrackedOnly = semanticRefusal([['stash', '--root', root, '--path', 'notes.txt']], root);
    assert.notEqual(untrackedOnly.res.status, 0,
      'stash must refuse an untracked-only path list without --include-untracked');
    assert.ok(!isParseError(untrackedOnly.output), `unexpected CLI parse error: ${untrackedOnly.output}`);
    assert.match(untrackedOnly.output, /untracked|include-untracked|refus/i,
      `refusal must name --include-untracked: ${untrackedOnly.output}`);
    assert.equal(git(root, 'stash', 'list'), '', 'refused stash must leave stash list empty');

    const stashed = runCli(['stash', '--root', root, '--path', 'README.md'], root);
    assert.equal(stashed.status, 0, `stash must succeed: ${cliOutput(stashed)}`);
    const stashList = git(root, 'stash', 'list').trim().split(/\r?\n/).filter(Boolean);
    assert.equal(stashList.length, 1, 'stash must create exactly one stash entry');
    assert.match(stashList[0], /sdw-cleanup/i, `stash must be named sdw-cleanup: ${stashList[0]}`);
    assert.equal(git(root, 'stash', 'show', '--name-only', 'stash@{0}').trim(), 'README.md',
      'named stash must contain only the listed tracked path');
    assert.equal(fs.readFileSync(readme, 'utf8'), '# fixture\n',
      'stashed tracked path must be restored to committed content');
    assert.equal(fs.readFileSync(extra, 'utf8'), 'tracked edit\n',
      'unlisted tracked modification must stay in the working tree');
    assert.equal(fs.readFileSync(untracked, 'utf8'), 'hand-written\n',
      'untracked file must stay in the working tree');

    const included = runCli(['stash', '--root', root, '--path', 'notes.txt', '--include-untracked'], root);
    assert.equal(included.status, 0, `stash --include-untracked must succeed: ${cliOutput(included)}`);
    assert.match(cliOutput(included), /warn|untracked/i,
      `--include-untracked must print a warning: ${cliOutput(included)}`);
    assert.equal(git(root, 'stash', 'list').trim().split(/\r?\n/).filter(Boolean).length, 2,
      'second stash must create exactly one additional entry');
    assert.equal(fs.existsSync(untracked), false, 'included untracked file must be stashed away');
    // Drop the extra stash so the named tracked stash stays at stash@{0}.
    git(root, 'stash', 'drop', 'stash@{0}');
    assert.equal(fs.readFileSync(readme, 'utf8'), '# fixture\n');

    const restored = firstSuccess(restoreVariants(root, 'stash@{0}'), root);
    assert.equal(restored.res.status, 0, `restore must apply the named stash: ${restored.output}`);
    assert.equal(fs.readFileSync(readme, 'utf8'), '# fixture\nstashed edit\n',
      'restore must reproduce the stashed edits');
    assert.equal(git(root, 'stash', 'list').trim().split(/\r?\n/).filter(Boolean).length, 1,
      'restore without --drop must keep the stash entry');

    const dropped = firstSuccess(restoreVariants(root, 'stash@{0}', ['--drop']), root);
    assert.equal(dropped.res.status, 0, `restore --drop must succeed after a successful apply: ${dropped.output}`);
    assert.equal(fs.readFileSync(readme, 'utf8'), '# fixture\nstashed edit\n',
      'edits survive dropping the applied stash');
    assert.equal(git(root, 'stash', 'list').trim(), '', '--drop must drop the stash after apply');

    const repeat = semanticRefusal(restoreVariants(root, 'stash@{0}'), root);
    assert.notEqual(repeat.res.status, 0, 'restoring an already dropped stash must refuse');
    assert.equal(git(root, 'stash', 'list').trim(), '', 'failed repeat restore must leave stash list empty');
  } finally {
    removeFixture(root);
  }
});

test('NS5/INV15: conflicting restore leaves stash intact, names the stash ref, and never drops on failed apply', () => {
  const root = createFixture();
  try {
    const readme = path.join(root, 'README.md');
    fs.writeFileSync(readme, '# fixture\nstashed edit\n');
    const stashed = runCli(['stash', '--root', root, '--path', 'README.md'], root);
    assert.equal(stashed.status, 0, `stash setup failed: ${cliOutput(stashed)}`);
    const before = git(root, 'stash', 'list').trim();
    assert.match(before, /sdw-cleanup/i, 'conflict fixture needs a named sdw-cleanup stash');

    fs.writeFileSync(readme, '# fixture\nconflicting edit\n');
    const conflictBytes = fs.readFileSync(readme);
    const conflict = semanticRefusal(restoreVariants(root, 'stash@{0}', ['--drop']), root);
    assert.notEqual(conflict.res.status, 0, 'conflicting restore --drop must be refused');
    assert.ok(!isParseError(conflict.output), `unexpected CLI parse error: ${conflict.output}`);
    assert.match(conflict.output, /stash@\{0\}|sdw-cleanup/i,
      `conflict error must name the stash reference: ${conflict.output}`);
    assert.equal(git(root, 'stash', 'list').trim(), before,
      'conflicting restore must leave the stash entry intact (no drop after failed apply)');
    assert.deepEqual(fs.readFileSync(readme), conflictBytes,
      'conflicting restore must leave the working tree byte-identical');

    const plainConflict = semanticRefusal(restoreVariants(root, 'stash@{0}'), root);
    assert.notEqual(plainConflict.res.status, 0, 'conflicting restore without --drop must be refused');
    assert.match(plainConflict.output, /stash@\{0\}|sdw-cleanup/i,
      `conflict error must name the stash reference: ${plainConflict.output}`);
    assert.equal(git(root, 'stash', 'list').trim(), before, 'stash entry must survive repeated failed restores');
  } finally {
    removeFixture(root);
  }
});

test('AC7/INV7: branches lists merged local branches and --apply deletes only named merged unprotected ones', () => {
  const root = createFixture({
    config: { workBranch: 'develop', integrationBranch: 'main' }
  });
  try {
    git(root, 'branch', 'main');
    git(root, 'branch', 'develop');
    git(root, 'checkout', '-q', 'develop');
    git(root, 'checkout', '-q', '-b', 'feature/merged');
    fs.writeFileSync(path.join(root, 'merged.txt'), 'merged work\n');
    git(root, 'add', 'merged.txt');
    git(root, 'commit', '-qm', 'merged work');
    git(root, 'checkout', '-q', 'develop');
    git(root, 'merge', '-q', '--no-ff', 'feature/merged', '-m', 'merge feature/merged');
    git(root, 'checkout', '-q', '-b', 'feature/unmerged');
    fs.writeFileSync(path.join(root, 'unmerged.txt'), 'unmerged work\n');
    git(root, 'add', 'unmerged.txt');
    git(root, 'commit', '-qm', 'unmerged work');
    git(root, 'checkout', '-q', 'develop');
    git(root, 'branch', 'release/1.0');
    git(root, 'branch', 'hotfix/1.0');

    const listed = firstSuccess([['branches', '--root', root, '--json'], ['branches', '--root', root]], root);
    assert.equal(listed.res.status, 0, `branches must succeed: ${listed.output}`);
    const names = branchNamesFromJson(listed.res.stdout);
    if (names) {
      assert.ok(names.includes('feature/merged'), `merged branch must be listed: ${listed.output}`);
      assert.ok(!names.includes('feature/unmerged'), 'unmerged branch must not be listed as merged');
      for (const protectedName of ['develop', 'main', 'master', 'release/1.0', 'hotfix/1.0']) {
        if (names.includes(protectedName)) {
          const rows = Array.isArray(JSON.parse(listed.res.stdout)) ? JSON.parse(listed.res.stdout)
            : (JSON.parse(listed.res.stdout).branches || JSON.parse(listed.res.stdout).entries || []);
          const row = rows.find((r) => r && (r.name || r.branch) === protectedName);
          assert.ok(!row || !DELETION_ACTION.test(String(row.action || row.proposedAction || '')),
            `protected branch ${protectedName} must never be a deletion candidate`);
        }
      }
    } else {
      assert.match(listed.output, /feature\/merged/, `merged branch must be listed: ${listed.output}`);
      assert.ok(!/feature\/unmerged/.test(listed.output), 'unmerged branch must not be listed as merged');
    }

    const applied = firstSuccess(branchesApplyVariants(root, ['feature/merged']), root);
    assert.equal(applied.res.status, 0, `branches --apply must delete a named merged branch: ${applied.output}`);
    assert.equal(git(root, 'branch', '--list', 'feature/merged').trim(), '',
      'named merged branch must be deleted');
    assert.ok(git(root, 'branch', '--list', 'feature/unmerged').trim(), 'unmerged branch must survive');
    assert.ok(git(root, 'branch', '--list', 'develop').trim(), 'current branch must survive');
  } finally {
    removeFixture(root);
  }
});

test('NS6/INV7: branches --apply refuses current, develop, protected prefix, and unmerged branches individually', () => {
  const root = createFixture({ config: { workBranch: 'develop', integrationBranch: 'main' } });
  try {
    git(root, 'branch', 'main');
    git(root, 'branch', 'develop');
    git(root, 'checkout', '-q', 'develop');
    git(root, 'checkout', '-q', '-b', 'feature/unmerged');
    fs.writeFileSync(path.join(root, 'unmerged.txt'), 'unmerged\n');
    git(root, 'add', 'unmerged.txt');
    git(root, 'commit', '-qm', 'unmerged work');
    git(root, 'checkout', '-q', 'develop');
    git(root, 'branch', 'release/1.0');
    git(root, 'branch', 'hotfix/1.0');

    for (const target of ['develop', 'main', 'feature/unmerged', 'release/1.0', 'hotfix/1.0']) {
      const refused = semanticRefusal(branchesApplyVariants(root, [target]), root);
      assert.notEqual(refused.res.status, 0, `branches --apply must refuse ${target}`);
      assert.ok(!isParseError(refused.output), `unexpected CLI parse error for ${target}: ${refused.output}`);
      assert.match(refused.output, new RegExp(target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'),
        `refusal for ${target} must name the branch: ${refused.output}`);
      assert.ok(git(root, 'branch', '--list', target).trim(), `refused branch ${target} must still exist`);
    }
    assert.ok(git(root, 'branch', '--list', 'develop').trim(), 'current branch must still exist');
  } finally {
    removeFixture(root);
  }
});

test('AC8/NS11: worktree scan keeps dirty and leased subtrees and allows prunable removal only via plan-bound apply', () => {
  const root = createFixture();
  const extraWorktrees = [];
  try {
    const wtRoot = path.join(root, '.sdw', 'worktrees');
    fs.mkdirSync(wtRoot, { recursive: true });
    const addWorktree = (name) => {
      const dir = path.join(wtRoot, name);
      extraWorktrees.push(dir);
      git(root, 'worktree', 'add', '-q', '--detach', dir, 'HEAD');
      return normalizeRel(path.relative(root, dir));
    };
    const dirtyRel = addWorktree('dirty');
    const leasedRel = addWorktree('leased');
    const prunableRel = addWorktree('prunable');
    fs.writeFileSync(path.join(root, dirtyRel, 'README.md'), '# fixture\ndirty worktree edit\n');
    // Active lease shape mirrors sdw_run.cjs recordWorktreeLease in a non-terminal <runId>.state.json.
    writeJson(path.join(root, '.sdw', 'state', 'run-1-00001-done.state.json'), {
      runId: 'run-1-00001-done',
      specSlug: '00001-done',
      status: 'in_progress',
      worktrees: [{ taskId: 'task-1', worktreeRel: leasedRel, status: 'active' }]
    });
    fs.rmSync(path.join(root, prunableRel), { recursive: true, force: true });

    const { entries } = scan(root);
    const dirtyEntry = entryFor(entries, dirtyRel);
    const leasedEntry = entryFor(entries, leasedRel);
    const prunableEntry = entryFor(entries, prunableRel);
    assert.ok(dirtyEntry && leasedEntry && prunableEntry,
      `all three worktree subtrees must be inventoried: ${JSON.stringify(entries)}`);
    assert.ok(['keep', 'needs-commit'].includes(dirtyEntry.category),
      `dirty worktree must classify keep or needs-commit, got "${dirtyEntry.category}"`);
    assertNoDeletionProposed(dirtyEntry);
    assert.ok(['keep', 'needs-commit'].includes(leasedEntry.category),
      `actively leased worktree must classify keep or needs-commit, got "${leasedEntry.category}"`);
    assertNoDeletionProposed(leasedEntry);
    assert.equal(prunableEntry.category, 'disposable',
      `prunable/missing worktree must classify disposable, got "${prunableEntry.category}"`);

    const listed = firstSuccess([['worktrees', '--root', root, '--json'], ['worktrees', '--root', root]], root);
    assert.equal(listed.res.status, 0, `worktrees listing must succeed: ${listed.output}`);
    assert.match(listed.output, /dirty|leased|prunable/,
      `worktrees listing must inventory the subtrees: ${listed.output}`);

    const planned = ensurePlan(root, 'plan-wt');
    for (const target of [dirtyRel, leasedRel]) {
      const refused = semanticRefusal(worktreeApplyVariants(root, planned.planId, [target]), root);
      assert.notEqual(refused.res.status, 0, `worktree apply must refuse ${target}`);
      assert.ok(!isParseError(refused.output), `unexpected CLI parse error for ${target}: ${refused.output}`);
      assert.match(refused.output, new RegExp(`${path.basename(target)}|dirty|leased|keep|needs-commit|refus`, 'i'),
        `refusal for ${target} must name the path or reason: ${refused.output}`);
      assert.ok(fs.existsSync(path.join(root, target)), `refused worktree ${target} must survive`);
    }
    assert.equal(fs.readFileSync(path.join(root, dirtyRel, 'README.md'), 'utf8'),
      '# fixture\ndirty worktree edit\n', 'dirty worktree contents stay byte-identical');

    const applied = firstSuccess(worktreeApplyVariants(root, planned.planId, [prunableRel]), root);
    assert.equal(applied.res.status, 0, `plan-bound worktree apply must remove prunable entry: ${applied.output}`);
    assert.ok(!git(root, 'worktree', 'list', '--porcelain').includes(prunableRel),
      'prunable worktree entry must be removed by plan-bound apply');
    assert.ok(fs.existsSync(path.join(root, dirtyRel)) && fs.existsSync(path.join(root, leasedRel)),
      'dirty and leased worktrees must survive plan-bound apply');
  } finally {
    for (const dir of extraWorktrees) {
      try { git(root, 'worktree', 'prune'); } catch (_) {}
    }
    removeFixture(root);
  }
});

test('INV2: applyPlan lives in cleanup_core.cjs and no skill shells out to banned git cleanup commands', () => {
  const core = require(CORE_PATH);
  assert.equal(typeof core.applyPlan, 'function',
    'cleanup_core.cjs must export the single applyPlan removal implementation');
  const coreSrc = fs.readFileSync(CORE_PATH, 'utf8');
  assert.match(coreSrc, /function\s+applyPlan\b/,
    'applyPlan implementation must live in cleanup_core.cjs');

  const banned = /\bgit\s+(?:clean\s+-[a-z]*f[a-z]*d|reset\s+--hard|checkout\s+--\s*\.)\b|["']git["']\s*,\s*\[?\s*["'](?:clean|reset|checkout)["'][^\n]*?(?:-fd|--hard|--\s*\.)/;
  const files = [];
  function walk(dir) {
    for (const name of fs.readdirSync(dir).sort()) {
      const abs = path.join(dir, name);
      if (fs.statSync(abs).isDirectory()) walk(abs);
      else if (name.endsWith('.cjs')) files.push(abs);
    }
  }
  walk(path.join(REPO_ROOT, 'skills'));
  for (const file of files) {
    const src = fs.readFileSync(file, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    assert.ok(!banned.test(src),
      `${normalizeRel(path.relative(REPO_ROOT, file))} must not shell out to git clean -fd, git reset --hard, or git checkout -- .`);
  }
});

test('AC5/AC14: plan-bound apply honors header-resolved registry columns and resolved stateDir tokens (named producer/consumer)', () => {
  const headerReorderedRegistry = [
    '# Specification Index',
    '',
    '## Specifications',
    '',
    '| Status | Slug | Title | Prefix | Priority | Source | Spec Date | Validation | Archival Date |',
    '|---|---|---|---|---|---|---|---|---|',
    '| completed | 00001-done | Completed Spec | 00001 | mid | local | 2026-01-01 | PASS | - |',
    '| pending | 00003-pending | Pending Spec | 00003 | mid | local | 2026-01-01 | PASS | - |',
    ''
  ].join('\n');
  const root = createFixture({
    config: { stateDir: '{projectRoot}/.sdw/custom-state' }
  });
  try {
    fs.mkdirSync(path.join(root, '.sdw', 'custom-state'), { recursive: true });
    fs.writeFileSync(path.join(root, '.sdw', 'specs', 'index.specs.md'), headerReorderedRegistry);
    const disposable = path.join(root, '.sdw', 'custom-state', '00001-done.gate-record.json');
    const keep = path.join(root, '.sdw', 'custom-state', '00003-pending.gate-record.json');
    fs.writeFileSync(disposable, '{"status":"pass"}\n');
    fs.writeFileSync(keep, '{"status":"pass"}\n');

    const { entries } = scan(root);
    assert.equal(entryFor(entries, '.sdw/custom-state/00001-done.gate-record.json').category, 'disposable',
      'header-resolved registry status must drive disposable classification');
    assert.equal(entryFor(entries, '.sdw/custom-state/00003-pending.gate-record.json').category, 'keep',
      'pending registry status must stay keep');

    const planned = ensurePlan(root, 'plan-tokens', '.sdw/custom-state');
    assert.ok(fs.existsSync(path.join(root, '.sdw', 'custom-state', 'cleanup-plans', `${planned.planId}.json`)),
      'plan artifact must be written under the resolved stateDir');
    const applied = runCli(['clean', '--root', root, '--plan', planned.planId, '--yes'], root);
    assert.equal(applied.status, 0, `resolved stateDir apply must succeed: ${cliOutput(applied)}`);
    assert.ok(!fs.existsSync(disposable), 'disposable custom-state artifact must be deleted');
    assert.equal(fs.readFileSync(keep, 'utf8'), '{"status":"pass"}\n',
      'pending custom-state artifact must survive apply');

    // Config token resolving outside the project root must refuse apply.
    const outsideState = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cleanup-plan-outside-'));
    try {
      const outsideTarget = path.join(outsideState, '00001-done.gate-record.json');
      fs.writeFileSync(outsideTarget, '{"status":"pass"}\n');
      writeJson(path.join(root, '.sdw', 'config.json'), {
        specsDir: '{projectRoot}/.sdw/specs',
        stateDir: outsideState,
        sandboxDir: '{projectRoot}/.sdw/sandbox'
      });
      const refused = runCli(['clean', '--root', root, '--plan', planned.planId, '--yes'], root);
      assert.notEqual(refused.status, 0, 'apply must refuse a stateDir resolving outside the project root');
      assert.match(cliOutput(refused), /outside|project root|confin|escape/i,
        `outside-root apply refusal must name confinement: ${cliOutput(refused)}`);
      assert.equal(fs.readFileSync(outsideTarget, 'utf8'), '{"status":"pass"}\n',
        'outside-root target must stay byte-identical');
    } finally {
      removeFixture(outsideState);
    }
  } finally {
    removeFixture(root);
  }
});

// ---------------------------------------------------------------------------
// Task 3 conformance tests (00531): AC9-AC12 and mapped risk obligations
// (NS7, NS8, NS9, NS10, INV5, INV9, INV12, INV13, INV14). Fixtures stay in
// os.tmpdir(); only the declared conformance test file is modified.
// ---------------------------------------------------------------------------

const AUDIT_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'conformance_tests.cjs');
const CONFIG_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');
const ROUTER_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-router', 'scripts', 'sdw_router.cjs');
const RULES_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-rules', 'scripts', 'sdw_rules.cjs');
const BATCH_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-batch', 'scripts', 'sdw_batch.cjs');
const CONFORMANCE_REL = 'tests/conformance/00531-us-531-feat-sdw-cleanup-add-working-tre/sdw_cleanup.test.cjs';

function runNode(scriptPath, args, cwd = REPO_ROOT) {
  return spawnSync(process.execPath, [scriptPath, ...args], {
    cwd,
    encoding: 'utf8',
    env: cleanEnv(),
    maxBuffer: 20 * 1024 * 1024
  });
}

function riskOf(entry) {
  if (!entry || !Object.prototype.hasOwnProperty.call(entry, 'risk')) return null;
  const value = entry.risk;
  if (typeof value === 'string') return value.trim() || null;
  if (value && typeof value === 'object') {
    const parts = Object.values(value).map((v) => (typeof v === 'string' ? v.trim() : String(v))).filter(Boolean);
    return parts.length ? parts.join(':') : null;
  }
  return value === null || value === undefined ? null : String(value);
}

function assertSortedPaths(paths, label) {
  assert.deepEqual(paths, [...paths].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
    `${label} must be sorted by project-relative path (INV5/INV13)`);
  for (const p of paths) {
    assert.ok(!String(p).includes('\\'), `${label} path must use forward slashes: ${p}`);
    assert.ok(!String(p).startsWith('/'), `${label} path must be project-relative: ${p}`);
  }
}

function createJsonFixture() {
  const root = createFixture();
  fs.writeFileSync(path.join(root, 'README.md'), '# fixture modified\n');
  fs.writeFileSync(path.join(root, 'notes.txt'), 'unknown\n');
  const disposable = path.join(root, '.sdw', 'state', '00001-done.gate-record.json');
  const keep = path.join(root, '.sdw', 'state', '00003-pending.gate-record.json');
  fs.writeFileSync(disposable, '{"gate":"pass"}\n');
  fs.writeFileSync(keep, '{"gate":"pass"}\n');
  return { root, disposable, keep };
}

function createBatchFixture(autoCleanUp) {
  const { root, disposable } = createJsonFixture();
  const cfgPath = path.join(root, '.sdw', 'config.json');
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  if (autoCleanUp !== undefined) cfg.autoCleanUp = autoCleanUp;
  writeJson(cfgPath, cfg);
  const outOfScope = path.join(root, '.sdw', 'state', '00002-arch.gate-record.json');
  const legacyUnknown = path.join(root, '.sdw', 'state', 'legacy-unknown.bin');
  fs.writeFileSync(outOfScope, '{"gate":"archived"}\n');
  fs.writeFileSync(legacyUnknown, 'legacy bytes\n');
  const batchId = 'batch-finish';
  const manifestPath = path.join(root, '.sdw', 'state', `${batchId}.json`);
  writeJson(manifestPath, {
    batchId,
    status: 'in_progress',
    currentIndex: 0,
    total: 1,
    policy: { loop: false, syncIndex: false, continueOnError: false },
    queue: [{
      index: 0,
      slug: '00001-done',
      spec: '.sdw/specs/00001-done.md',
      runId: 'run-1-done',
      status: 'completed'
    }]
  });
  writeJson(path.join(root, '.sdw', 'state', 'run-1-done.state.json'), {
    runId: 'run-1-done',
    specSlug: '00001-done',
    status: 'completed'
  });
  return { root, batchId, manifestPath, disposable, outOfScope, legacyUnknown };
}

function finishBatch(root, batchId) {
  return runNode(BATCH_SCRIPT, ['resume', batchId, '--root', root, '--no-sync'], root);
}

test('AC9/NS7/INV5/INV12/INV13: scan --json emits deterministic sorted entries with stable fields including risk', () => {
  const { root, disposable, keep } = createJsonFixture();
  try {
    const before = snapshot(root);
    const first = scan(root);
    const second = scan(root);
    assert.deepEqual(snapshot(root), before, 'NS7: scan must leave git status and stash list hashes unchanged');
    assert.equal(second.res.stdout, first.res.stdout, 'scan --json output must be byte-identical across runs');
    assert.ok(first.entries.length > 0, 'scan must report entries');

    const paths = first.entries.map((e) => normalizeRel(e.path));
    assert.equal(new Set(paths).size, paths.length, 'INV5: one classification per reported path');
    assertSortedPaths(paths, 'scan entries');
    assert.deepEqual(paths, porcelainPaths(root).sort(),
      'INV5: every git status entry collapses to exactly one reported path');

    for (const entry of first.entries) {
      assertEntryShape(entry);
      assert.ok(riskOf(entry), `entry ${entry.path} must carry a stable risk field (AC9)`);
    }
    const disposableEntry = entryFor(first.entries, '.sdw/state/00001-done.gate-record.json');
    const needsCommitEntry = entryFor(first.entries, 'README.md');
    assert.equal(disposableEntry.category, 'disposable');
    assert.equal(needsCommitEntry.category, 'needs-commit');
    assert.notEqual(riskOf(disposableEntry), riskOf(needsCommitEntry),
      'risk must distinguish disposable state from modified tracked files');
    assert.equal(entryFor(first.entries, 'notes.txt').category, 'warn');

    const expectedDisposable = first.entries
      .filter((e) => e.category === 'disposable')
      .map((e) => normalizeRel(e.path));
    assert.deepEqual((first.data.disposablePaths || []).map(normalizeRel), expectedDisposable,
      'disposablePaths must match sorted disposable entries');
    assertSortedPaths(expectedDisposable, 'disposablePaths');
    for (const entry of second.entries) {
      const prior = entryFor(first.entries, entry.path);
      for (const field of ['category', 'reason', 'evidence', 'action', 'risk']) {
        assert.deepEqual(entry[field], prior[field],
          `AC9: ${field} for ${entry.path} must be stable across runs`);
      }
    }
    assert.equal(fs.readFileSync(disposable, 'utf8'), '{"gate":"pass"}\n', 'scan must not delete disposable paths');
    assert.equal(fs.readFileSync(keep, 'utf8'), '{"gate":"pass"}\n', 'scan must not delete kept paths');
  } finally {
    removeFixture(root);
  }
});

test('AC9/INV12/INV13/INV16: plan artifact carries plan id, entry hash, scope, confirmation state, and risk', () => {
  const { root, disposable } = createJsonFixture();
  try {
    const first = scan(root);
    const planned = runCli(['clean', '--root', root, '--plan', 'ac9-plan'], root);
    assert.equal(planned.status, 0, `clean --plan must succeed: ${cliOutput(planned)}`);
    const planPath = path.join(root, '.sdw', 'state', 'cleanup-plans', 'ac9-plan.json');
    assert.ok(fs.existsSync(planPath), 'writing a plan must persist its artifact under stateDir/cleanup-plans/');
    const plan = JSON.parse(fs.readFileSync(planPath, 'utf8'));
    assert.equal(plan.planId || plan.id, 'ac9-plan', 'plan artifact must carry its plan id');
    const hash = plan.entryHash || plan.hash || plan.planHash;
    assert.match(String(hash), /^[a-f0-9]{32,64}$/i, 'plan artifact must carry an entry hash');
    assert.ok((plan.scope && typeof plan.scope === 'object') || typeof plan.scope === 'string',
      'plan artifact must carry scope');
    assert.ok(plan.confirmation && typeof plan.confirmation === 'object'
      && Object.prototype.hasOwnProperty.call(plan.confirmation, 'confirmed'),
      'plan artifact must carry confirmation state');
    assert.equal(plan.confirmation.confirmed, false, 'an unconfirmed plan must not claim confirmation');

    const planEntries = plan.entries || [];
    assert.ok(planEntries.length > 0, 'plan must carry disposable entries');
    assertSortedPaths(planEntries.map((e) => normalizeRel(e.path)), 'plan entries');
    for (const entry of planEntries) {
      assert.equal(entry.category, 'disposable', 'plan entries must be disposable');
      assertEntryShape(entry);
      assert.notEqual(normalizeRel(entry.path), '.sdw/state/cleanup-plans/ac9-plan.json',
        'INV16: a plan must never list its own artifact as disposable');
    }
    assert.deepEqual(planEntries.map((e) => normalizeRel(e.path)),
      (first.data.disposablePaths || []).map(normalizeRel),
      'INV12/INV13: plan entries must match the sorted JSON report disposable paths');

    const again = runCli(['clean', '--root', root, '--plan', 'ac9-plan'], root);
    assert.equal(again.status, 0, `rewriting the same plan must succeed: ${cliOutput(again)}`);
    const secondPlan = JSON.parse(fs.readFileSync(planPath, 'utf8'));
    assert.equal(secondPlan.entryHash || secondPlan.hash || secondPlan.planHash, hash,
      'INV13: plan entry hash must be deterministic for the same entries');
    assert.equal(fs.readFileSync(disposable, 'utf8'), '{"gate":"pass"}\n',
      'writing a plan must delete nothing');
  } finally {
    removeFixture(root);
  }
});

test('AC10: sdw-cleanup ships as Tier 1 referencing sdw-rules, routed from sdw-router, with doctors passing', () => {
  const skillMd = path.join(REPO_ROOT, 'skills', 'sdw-cleanup', 'SKILL.md');
  assert.ok(fs.existsSync(skillMd), 'skills/sdw-cleanup/SKILL.md must exist');
  const src = fs.readFileSync(skillMd, 'utf8');
  const lines = src.split(/\r?\n/);
  assert.ok(lines.length <= 120, `Tier 1 SKILL.md budget exceeded: ${lines.length} lines`);
  assert.match(src, /^---\r?\n[\s\S]*?^name:\s*sdw-cleanup\s*$/m, 'Tier 1 frontmatter must name sdw-cleanup');
  assert.match(src, /^description:\s*.+/m, 'Tier 1 frontmatter must carry a one-line description');
  assert.match(src, /^invocation_names:/m, 'Tier 1 frontmatter must declare invocation_names');
  assert.match(src, /sdw-rules/i, 'sdw-cleanup must reference sdw-rules');
  assert.match(src, /Done when:/, 'Tier 1 steps must include Done when gates');
  const routerSrc = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-router', 'SKILL.md'), 'utf8');
  assert.match(routerSrc, /sdw-cleanup/, 'sdw-router routing matrix must route hygiene intent to sdw-cleanup');

  const routed = runNode(ROUTER_SCRIPT, ['route', 'clean up my working tree', '--json']);
  assert.equal(routed.status, 0, `router route failed: ${routed.stderr}`);
  const route = JSON.parse(routed.stdout);
  assert.equal(route.matched, true, 'router must recognize working-tree cleanup intent');
  assert.equal(route.targetSkill, 'sdw-cleanup', 'router must target sdw-cleanup');

  const rulesDoctor = runNode(RULES_SCRIPT, ['doctor']);
  assert.equal(rulesDoctor.status, 0, `sdw-rules doctor must pass: ${rulesDoctor.stdout}\n${rulesDoctor.stderr}`);
  const routerDoctor = runNode(ROUTER_SCRIPT, ['doctor']);
  assert.equal(routerDoctor.status, 0, `router doctor must pass: ${routerDoctor.stdout}\n${routerDoctor.stderr}`);
});

test('AC11: conformance audit --check exits 0 at the 1,938 test-call ceiling and excludes spec conformance files', () => {
  const audit = runNode(AUDIT_SCRIPT, ['audit', '--check', '--root', REPO_ROOT]);
  assert.equal(audit.status, 0,
    `conformance_tests.cjs audit --check must exit 0: ${audit.stdout.slice(-2000)}\n${audit.stderr}`);
  const report = JSON.parse(audit.stdout);
  assert.ok(report.summary.testCallCount <= 1938,
    `top-level corpus must stay at or below the 1,938 test-call ceiling (got ${report.summary.testCallCount})`);
  assert.ok(report.summary.fileCount <= 100,
    `top-level corpus must stay at or below the 100-file ceiling (got ${report.summary.fileCount})`);
  assert.equal(report.summary.exceedsCeiling.testCalls, false);
  assert.equal(report.summary.exceedsCeiling.files, false);
  assert.deepEqual(report.summary.unexplainedCandidates, [], 'every candidate needs a disposition rationale');
  assert.ok(!report.files.some((f) => f.file === CONFORMANCE_REL),
    'change-scoped spec conformance tests must stay under tests/conformance/ and out of the top-level corpus');
});

test('NS8: promoting cleanup tests into top-level tests/ without an equal audit disposition fails audit until balanced', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cleanup-audit-'));
  try {
    const testsDir = path.join(root, 'tests');
    fs.mkdirSync(testsDir, { recursive: true });
    const twoCases = ['use strict();\n', "const test = require('node:test');\n",
      "test('durable contract a', () => {});\n", "test('durable contract b', () => {});\n"].join('');
    fs.writeFileSync(path.join(testsDir, 'durable_a.test.cjs'), twoCases);
    fs.writeFileSync(path.join(testsDir, 'durable_b.test.cjs'), twoCases);
    writeJson(path.join(testsDir, 'test-corpus-classification.json'), {
      ceilings: { files: 2, testCalls: 4 },
      files: {}
    });

    const baseline = runNode(AUDIT_SCRIPT, ['audit', '--check', '--root', root]);
    assert.equal(baseline.status, 0, `balanced baseline fixture must pass audit: ${baseline.stderr}`);

    fs.writeFileSync(path.join(testsDir, 'sdw_cleanup_promoted.test.cjs'), twoCases);
    const promoted = runNode(AUDIT_SCRIPT, ['audit', '--check', '--root', root]);
    assert.equal(promoted.status, 1,
      'promoting cleanup tests without an equal audit disposition must make audit --check exit 1');
    const unbalanced = JSON.parse(promoted.stdout);
    assert.equal(unbalanced.summary.exceedsCeiling.files, true);
    assert.equal(unbalanced.summary.exceedsCeiling.testCalls, true);

    // Retire an equal number of top-level test calls and record the disposition.
    const manifestPath = path.join(testsDir, 'test-corpus-classification.json');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    manifest.files['tests/durable_b.test.cjs'] = {
      decision: 'retire',
      rationale: 'Retired two test calls to balance the promoted cleanup tests (spec 00434).',
      owner: 'corpus ceiling disposition'
    };
    writeJson(manifestPath, manifest);
    fs.rmSync(path.join(testsDir, 'durable_b.test.cjs'));
    const balanced = runNode(AUDIT_SCRIPT, ['audit', '--check', '--root', root]);
    assert.equal(balanced.status, 0,
      `equal retire disposition must restore audit --check exit 0: ${balanced.stdout.slice(-1000)}\n${balanced.stderr}`);
    assert.equal(JSON.parse(balanced.stdout).summary.testCallCount, 4);
  } finally {
    removeFixture(root);
  }
});

test('AC12/INV9: sdw-config check accepts absent/false/true autoCleanUp, defaults to false, and rejects non-boolean by name', () => {
  for (const schemaRel of ['.sdw/config.schema.json', 'skills/sdw-config/references/config.schema.json']) {
    const schema = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, schemaRel), 'utf8'));
    assert.equal(schema.properties && schema.properties.autoCleanUp && schema.properties.autoCleanUp.type,
      'boolean', `${schemaRel} must declare autoCleanUp as boolean`);
    assert.equal(schema.properties.autoCleanUp.default, false,
      `${schemaRel} must default autoCleanUp to false`);
  }

  const { root } = createJsonFixture();
  try {
    fs.copyFileSync(path.join(REPO_ROOT, '.sdw/config.schema.json'),
      path.join(root, '.sdw', 'config.schema.json'));
    fs.copyFileSync(path.join(REPO_ROOT, '.sdw/directory-structure.md'),
      path.join(root, '.sdw', 'directory-structure.md'));
    const cfgPath = path.join(root, '.sdw', 'config.json');
    const base = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    const checkArgs = ['check', '--root', root, '--skills-root', path.join(REPO_ROOT, 'skills')];

    for (const value of [undefined, false, true]) {
      const cfg = { ...base };
      if (value !== undefined) cfg.autoCleanUp = value;
      writeJson(cfgPath, cfg);
      const res = runNode(CONFIG_SCRIPT, checkArgs, root);
      assert.equal(res.status, 0,
        `sdw-config check must accept autoCleanUp=${String(value)}: ${res.stdout.slice(-1500)}\n${res.stderr}`);
      assert.match(res.stdout, /\[PASS\] config_schema_validation/,
        'schema validation must pass for boolean autoCleanUp or absent key');
    }

    for (const invalid of ['true', 1, null]) {
      writeJson(cfgPath, { ...base, autoCleanUp: invalid });
      const res = runNode(CONFIG_SCRIPT, checkArgs, root);
      assert.notEqual(res.status, 0, `sdw-config check must reject non-boolean autoCleanUp=${JSON.stringify(invalid)}`);
      assert.match(`${res.stdout}\n${res.stderr}`, /autoCleanUp/,
        'non-boolean autoCleanUp rejection must name autoCleanUp (INV9)');
    }

    const live = runNode(CONFIG_SCRIPT, ['check', '--root', REPO_ROOT, '--skills-root', path.join(REPO_ROOT, 'skills')]);
    assert.equal(live.status, 0, `repository config check must pass with absent autoCleanUp: ${live.stderr}`);
  } finally {
    removeFixture(root);
  }
});

test('NS9/INV14: batch finish with autoCleanUp absent or false invokes no cleanup and preserves disposable and legacy data', () => {
  for (const autoCleanUp of [undefined, false]) {
    const { root, batchId, manifestPath, disposable, outOfScope, legacyUnknown } = createBatchFixture(autoCleanUp);
    try {
      const modified = path.join(root, 'README.md');
      const before = fs.readFileSync(modified, 'utf8');
      const res = finishBatch(root, batchId);
      assert.equal(res.status, 0, `batch finish must succeed with autoCleanUp=${String(autoCleanUp)}: ${res.stderr}`);
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      assert.equal(manifest.status, 'completed', 'batch must reach terminal completed status');
      assert.equal(fs.readFileSync(modified, 'utf8'), before, 'modified tracked file must stay byte-identical');
      assert.equal(fs.readFileSync(disposable, 'utf8'), '{"gate":"pass"}\n',
        'disposable artifact must survive when autoCleanUp is absent or false');
      assert.equal(fs.readFileSync(outOfScope, 'utf8'), '{"gate":"archived"}\n');
      assert.equal(fs.readFileSync(legacyUnknown, 'utf8'), 'legacy bytes\n');
      assert.ok(!('cleanup' in manifest) || (Array.isArray(manifest.cleanup.deleted) && manifest.cleanup.deleted.length === 0),
        'no cleanup outcome may record deletions when autoCleanUp is absent or false');
      assert.ok(!fs.existsSync(path.join(root, '.sdw', 'state', 'cleanup-plans')),
        'absent or false autoCleanUp must not invoke the shared cleanup core');

      const { entries } = scan(root);
      assert.equal(entryFor(entries, 'README.md').category, 'needs-commit');
      assert.equal(entryFor(entries, '.sdw/state/00001-done.gate-record.json').category, 'disposable');
      assert.equal(entryFor(entries, '.sdw/state/legacy-unknown.bin').category, 'warn',
        'INV14: unknown legacy state artifact must fall back to exact warn, never disposable');
    } finally {
      removeFixture(root);
    }
  }
});

test('NS10/INV12: batch finish with autoCleanUp true keeps modified tracked files byte-identical and records needs-commit in the plan', () => {
  const { root, batchId, manifestPath, disposable, outOfScope, legacyUnknown } = createBatchFixture(true);
  try {
    const modified = path.join(root, 'README.md');
    const before = fs.readFileSync(modified, 'utf8');
    const cfg = JSON.parse(fs.readFileSync(path.join(root, '.sdw', 'config.json'), 'utf8'));
    assert.equal(cfg.autoCleanUp, true);

    const res = finishBatch(root, batchId);
    assert.equal(res.status, 0, `batch finish must succeed with autoCleanUp true: ${res.stdout}\n${res.stderr}`);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    assert.equal(manifest.status, 'completed');
    assert.equal(fs.readFileSync(modified, 'utf8'), before,
      'NS10: modified tracked file must stay byte-identical after automatic batch cleanup');
    assert.ok(!fs.existsSync(disposable), 'touched disposable artifact must be removed by the automatic hook');
    assert.equal(fs.readFileSync(outOfScope, 'utf8'), '{"gate":"archived"}\n',
      'out-of-scope disposable artifact must survive automatic cleanup');
    assert.equal(fs.readFileSync(legacyUnknown, 'utf8'), 'legacy bytes\n',
      'unknown legacy artifact must never be deleted');

    assert.ok(manifest.cleanup && typeof manifest.cleanup === 'object',
      'INV12: batch manifest must record structured cleanup outcome, not parsed human text');
    assert.ok(manifest.cleanup.planId || manifest.cleanup.plan,
      'batch cleanup outcome must reference the plan id');
    assert.ok(Array.isArray(manifest.cleanup.deleted),
      'batch cleanup outcome must record deleted paths');
    const planDir = path.join(root, '.sdw', 'state', 'cleanup-plans');
    assert.ok(fs.existsSync(planDir), 'automatic cleanup must write its plan artifact before mutating');
    const artifacts = fs.readdirSync(planDir).filter((name) => name.endsWith('.json'))
      .map((name) => JSON.parse(fs.readFileSync(path.join(planDir, name), 'utf8')));
    const evidence = JSON.stringify({ manifestCleanup: manifest.cleanup, plans: artifacts });
    assert.match(evidence, /needs-commit/,
      'NS10: the cleanup plan must record the modified tracked file as needs-commit');
    assert.match(evidence, /README\.md/,
      'NS10: the cleanup plan must name the modified tracked file');
  } finally {
    removeFixture(root);
  }
});

// ---------------------------------------------------------------------------
// Task 4 conformance tests (00531): AC13-AC15 and mapped risk obligations
// (NS10, NS12, NS13, INV1, INV2, INV10, INV11, INV12, INV13, INV15, INV16).
// Fixtures stay in os.tmpdir() temp git repositories; only this conformance
// test file is modified.
// ---------------------------------------------------------------------------

const SDW_RUN_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs');
const SANDBOX_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'sandbox.cjs');
const IMPLEMENTATION_RUNNER_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'implementation_runner.cjs');
const BATCH_CORE_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-batch', 'scripts', 'batch_queue.cjs');

function batchPlanArtifact(root, planId) {
  const file = path.join(root, '.sdw', 'state', 'cleanup-plans', `${planId}.json`);
  assert.ok(fs.existsSync(file), `batch cleanup plan artifact ${planId}.json must be written before mutation`);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

test('AC13/NS12/INV12/INV13: autoCleanUp writes a touched-set plan, keeps out-of-scope disposables report-only, and records sorted outcomes', () => {
  const { root, batchId, manifestPath, disposable, outOfScope, legacyUnknown } = createBatchFixture(true);
  try {
    const modified = path.join(root, 'README.md');
    const beforeReadme = fs.readFileSync(modified);
    const res = finishBatch(root, batchId);
    assert.equal(res.status, 0, `batch finish must succeed: ${cliOutput(res)}`);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    assert.equal(manifest.status, 'completed');
    assert.deepEqual(fs.readFileSync(modified), beforeReadme,
      'NS10: modified tracked file must stay byte-identical under automatic apply');
    assert.ok(!fs.existsSync(disposable), 'touched disposable artifact must be deleted');
    assert.equal(fs.readFileSync(outOfScope, 'utf8'), '{"gate":"archived"}\n',
      'NS12: out-of-scope disposable artifact must survive automatic apply');
    assert.equal(fs.readFileSync(legacyUnknown, 'utf8'), 'legacy bytes\n',
      'unknown legacy artifact must survive automatic apply');

    assert.ok(manifest.cleanup && typeof manifest.cleanup === 'object',
      'INV12: manifest.cleanup must carry structured outcome, not parsed human text');
    const planId = manifest.cleanup.planId;
    assert.ok(planId, 'manifest.cleanup must name the plan id');
    const plan = batchPlanArtifact(root, planId);
    assert.equal(manifest.cleanup.entryHash, plan.entryHash || plan.hash,
      'manifest cleanup entryHash must bind to the written plan hash');
    assert.equal(plan.scope.batchId, batchId, 'plan scope must name the batch id');
    assert.ok(plan.scope.specSlugs.includes('00001-done'), 'plan scope must carry item spec slugs');
    assert.ok(plan.scope.runIds.includes('run-1-done'), 'plan scope must carry item run ids');
    const plannedPaths = plan.entries.map((e) => normalizeRel(e.path));
    const touched = [batchId, ...plan.scope.specSlugs, ...plan.scope.runIds];
    assert.deepEqual(plannedPaths,
      ['.sdw/state/00001-done.gate-record.json', '.sdw/state/run-1-done.state.json'],
      'scoped plan lists only disposable entries under the batch touched set');
    for (const p of plannedPaths) {
      assert.ok(touched.some((token) => p.includes(token)),
        `planned path ${p} must belong to the batch touched set`);
    }
    assert.deepEqual(manifest.cleanup.deleted, plannedPaths);

    const reportOnlyPaths = (plan.reportOnlyPaths || []).map(normalizeRel);
    assert.ok(reportOnlyPaths.includes('.sdw/state/00002-arch.gate-record.json'),
      'NS12: out-of-scope disposable must appear as report-only in the batch plan');
    assert.ok(reportOnlyPaths.includes('README.md'),
      'NS10: modified tracked file must appear as report-only in the batch plan');
    assertSortedPaths(reportOnlyPaths, 'plan reportOnlyPaths');
    assertSortedPaths(plan.entries.map((e) => normalizeRel(e.path)), 'plan entries');

    const manifestReportOnly = (manifest.cleanup.reportOnly || []).map((e) => normalizeRel(e.path));
    assert.ok(manifestReportOnly.includes('.sdw/state/00002-arch.gate-record.json'),
      'NS12: out-of-scope disposable must appear in manifest.cleanup.reportOnly');
    assertSortedPaths(manifestReportOnly, 'manifest.cleanup.reportOnly');
    const archivedRow = (manifest.cleanup.reportOnly || [])
      .find((e) => normalizeRel(e.path) === '.sdw/state/00002-arch.gate-record.json');
    assert.equal(archivedRow.category, 'disposable',
      'report-only out-of-scope disposable must retain its disposable classification');
    const readmeRow = (plan.reportEntries || []).find((e) => normalizeRel(e.path) === 'README.md');
    assert.equal(readmeRow.category, 'needs-commit',
      'NS10: modified tracked file must be recorded as needs-commit in the plan');
    assert.match(res.stdout, /report-only \.sdw\/state\/00002-arch\.gate-record\.json \(disposable\)/,
      'AC13: batch summary must print the report-only out-of-scope disposable');
    assert.match(res.stdout, new RegExp(`cleanup plan ${planId}`),
      'AC13: batch summary must print the plan id');
  } finally {
    removeFixture(root);
  }
});

test('AC13/INV10: batch cleanup hook failure is recorded on manifest and printed without changing item outcomes or exit code', () => {
  const { root, batchId, manifestPath, disposable } = createBatchFixture(true);
  try {
    const manifestBefore = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const itemsBefore = JSON.stringify(manifestBefore.queue);
    // A regular file at the plan directory path deterministically fails writePlan
    // before any mutation, even for privileged test runners.
    const plansFile = path.join(root, '.sdw', 'state', 'cleanup-plans');
    fs.writeFileSync(plansFile, 'blocked by fixture\n');

    const res = finishBatch(root, batchId);
    assert.equal(res.status, 0,
      `INV10: a cleanup hook failure must not change the completed batch exit code: ${cliOutput(res)}`);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    assert.equal(manifest.status, 'completed', 'INV10: batch status stays terminal completed');
    assert.equal(JSON.stringify(manifest.queue), itemsBefore,
      'INV10: hook failure must not rewrite item statuses or outcomes');
    assert.ok(manifest.cleanup && typeof manifest.cleanup.error === 'string'
      && manifest.cleanup.error.trim(),
      `INV10: hook failure must be recorded on manifest.cleanup.error: ${JSON.stringify(manifest.cleanup)}`);
    assert.match(res.stdout, /cleanup error:/,
      `INV10: hook failure must be printed in the batch summary: ${res.stdout}`);
    assert.equal(fs.readFileSync(disposable, 'utf8'), '{"gate":"pass"}\n',
      'a failed cleanup hook must leave disposable artifacts untouched');
    assert.equal(fs.readFileSync(plansFile, 'utf8'), 'blocked by fixture\n',
      'failed plan writing must not overwrite existing state');
  } finally {
    removeFixture(root);
  }
});

test('AC13/INV11/INV14: batch cleanup evidence uses only permitted producers and old mtimes never classify disposable', () => {
  const { root, batchId, manifestPath, outOfScope, legacyUnknown } = createBatchFixture(true);
  try {
    const old = new Date(Date.UTC(2012, 0, 1));
    const oldLegacy = path.join(root, '.sdw', 'state', 'legacy-old-mtime.bin');
    fs.writeFileSync(oldLegacy, 'old unknown bytes\n');
    fs.utimesSync(oldLegacy, old, old);
    fs.utimesSync(legacyUnknown, old, old);

    const res = finishBatch(root, batchId);
    assert.equal(res.status, 0, `batch finish must succeed: ${cliOutput(res)}`);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const plan = batchPlanArtifact(root, manifest.cleanup.planId);
    const scanned = scan(root);
    const byPath = new Map(scanned.entries.map((e) => [normalizeRel(e.path), e]));

    for (const rel of ['.sdw/state/legacy-old-mtime.bin', '.sdw/state/legacy-unknown.bin']) {
      const classified = byPath.get(rel);
      assert.ok(classified, `missing classification for ${rel}`);
      assert.equal(classified.category, 'warn',
        `INV11: old filesystem mtime must never produce a disposable verdict for ${rel}`);
      assert.match(JSON.stringify(classified.evidence), EVIDENCE_PRODUCERS,
        `INV11: evidence for ${rel} must name a permitted producer`);
      assert.ok(!/mtime|timestamp|age/i.test(`${classified.reason} ${JSON.stringify(classified.evidence)}`),
        `INV11: classification for ${rel} must not rely on filesystem timestamps`);
    }
    assert.deepEqual(plan.entries.map((e) => normalizeRel(e.path)),
      ['.sdw/state/00001-done.gate-record.json', '.sdw/state/run-1-done.state.json'],
      'INV11: only registry/run-state evidence enters the batch deletable plan');
    assert.match(JSON.stringify(plan.entries[0].evidence), /index\.specs\.md|registry|completed/i,
      'INV11: disposable evidence must cite the specification registry');
    assert.equal(fs.readFileSync(outOfScope, 'utf8'), '{"gate":"archived"}\n',
      'NS12: out-of-scope disposable must survive');
    assert.equal(fs.readFileSync(oldLegacy, 'utf8'), 'old unknown bytes\n',
      'old unknown legacy artifact must survive');
  } finally {
    removeFixture(root);
  }
});

test('AC13/INV12: autoCleanUp at completed_with_errors also uses a scoped plan and preserves item outcomes and exit code', () => {
  const { root, batchId, manifestPath, disposable, outOfScope } = createBatchFixture(true);
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    manifest.status = 'paused';
    manifest.currentIndex = 2;
    manifest.total = 2;
    manifest.policy.continueOnError = true;
    manifest.queue = [
      { index: 0, slug: '00001-done', spec: '.sdw/specs/00001-done.md', runId: 'run-1-done',
        status: 'failed', error: 'injected failure' },
      { index: 1, slug: '00003-pending', spec: '.sdw/specs/00003-pending.md', runId: 'run-3-pending',
        status: 'completed' }
    ];
    writeJson(manifestPath, manifest);

    const res = finishBatch(root, batchId);
    assert.equal(res.status, 1, 'completed_with_errors batch keeps its non-zero exit code');
    const after = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    assert.equal(after.status, 'completed_with_errors', 'terminal status stays completed_with_errors');
    assert.equal(after.queue[0].status, 'failed', 'INV10: failed item outcome is unchanged');
    assert.equal(after.queue[1].status, 'completed', 'INV10: completed item outcome is unchanged');
    assert.ok(after.cleanup && after.cleanup.planId,
      'AC13: autoCleanUp must also run at the completed_with_errors terminal transition');
    const plan = batchPlanArtifact(root, after.cleanup.planId);
    const plannedPaths = plan.entries.map((e) => normalizeRel(e.path));
    const touched = [batchId, ...plan.scope.specSlugs, ...plan.scope.runIds];
    assert.deepEqual(plannedPaths,
      ['.sdw/state/00001-done.gate-record.json', '.sdw/state/run-1-done.state.json'],
      'AC13: completed_with_errors plan is still confined to the batch touched set');
    for (const p of plannedPaths) {
      assert.ok(touched.some((token) => p.includes(token)),
        `completed_with_errors planned path ${p} must belong to the batch touched set`);
    }
    assert.ok(!fs.existsSync(disposable), 'touched disposable must be deleted');
    assert.equal(fs.readFileSync(outOfScope, 'utf8'), '{"gate":"archived"}\n',
      'NS12: out-of-scope disposable survives completed_with_errors cleanup');
    assert.equal(sha256(git(root, 'stash', 'list')), sha256(''),
      'automatic cleanup must not touch the stash list');
  } finally {
    removeFixture(root);
  }
});

test('AC14: destructive branches --apply writes a plan artifact before deleting a named merged branch', () => {
  const root = createFixture({ config: { workBranch: 'develop', integrationBranch: 'main' } });
  try {
    git(root, 'branch', 'main');
    git(root, 'branch', 'develop');
    git(root, 'checkout', '-q', 'develop');
    git(root, 'checkout', '-q', '-b', 'feature/merged');
    fs.writeFileSync(path.join(root, 'merged.txt'), 'merged work\n');
    git(root, 'add', 'merged.txt');
    git(root, 'commit', '-qm', 'merged work');
    git(root, 'checkout', '-q', 'develop');
    git(root, 'merge', '-q', '--no-ff', 'feature/merged', '-m', 'merge feature/merged');

    const planId = 'plan-branch-apply';
    runCli(['branches', '--root', root, '--plan', planId], root);
    const variants = [
      ['branches', '--root', root, '--apply', '--branch', 'feature/merged', '--plan', planId, '--yes'],
      ['branches', '--root', root, '--apply', '--plan', planId, '--yes', '--branch', 'feature/merged'],
      ...branchesApplyVariants(root, ['feature/merged'])
    ];
    const applied = firstSuccess(variants, root);
    assert.equal(applied.res.status, 0, `branches --apply must delete the named merged branch: ${applied.output}`);
    assert.equal(git(root, 'branch', '--list', 'feature/merged').trim(), '',
      'named merged branch must be deleted');

    const artifacts = planFiles(root).map((name) =>
      JSON.parse(fs.readFileSync(path.join(root, '.sdw', 'state', 'cleanup-plans', name), 'utf8')));
    assert.ok(artifacts.length > 0,
      'AC14: destructive branches --apply must write a cleanup plan artifact before mutating');
    const evidence = JSON.stringify(artifacts);
    assert.match(evidence, /feature\/merged/,
      'AC14: the plan artifact written before branch deletion must name the branch');
    assert.match(evidence, /"(hash|entryHash|planHash)"/i,
      'AC14: the branch-deletion plan must carry an entry hash for confirmation binding');
  } finally {
    removeFixture(root);
  }
});

test('INV16/INV1: plan artifacts never list sibling plans as disposable and plan writing mutates nothing else', () => {
  const { root, disposable } = createJsonFixture();
  try {
    const before = coreDigest(root);
    assert.ok(scan(root).entries.length > 0, 'fixture must have scannable status entries');
    assert.deepEqual(coreDigest(root), before, 'INV1: scan must not mutate tree, index, stash, branches, or files');
    const planA = ensurePlan(root, 'plan-sibling-a');
    const planB = ensurePlan(root, 'plan-sibling-b');
    assert.deepEqual(coreDigest(root), before,
      'INV1: writing plans must not mutate anything outside stateDir/cleanup-plans/');

    const aPath = '.sdw/state/cleanup-plans/plan-sibling-a.json';
    const bPath = '.sdw/state/cleanup-plans/plan-sibling-b.json';
    for (const [plan, self] of [[planA.plan, aPath], [planB.plan, bPath]]) {
      const deletable = [...(plan.entries || []).map((e) => normalizeRel(e.path)),
        ...(plan.disposablePaths || []).map(normalizeRel)];
      assert.ok(!deletable.includes(self), `INV16: plan must not list its own artifact ${self} as disposable`);
      assert.ok(!deletable.some((p) => p.startsWith('.sdw/state/cleanup-plans/')),
        'INV16: plan must never list any cleanup-plans artifact as disposable');
    }
    const afterPlans = scan(root);
    assert.equal(entryFor(afterPlans.entries, aPath)?.category, 'keep',
      'INV16: sibling plan artifact must classify keep, not disposable');
    const siblingBefore = fs.readFileSync(path.join(root, bPath));

    const applied = runCli(['clean', '--root', root, '--plan', planA.planId, '--yes'], root);
    assert.equal(applied.status, 0, `confirmed apply must succeed: ${cliOutput(applied)}`);
    assert.ok(!fs.existsSync(disposable), 'planned disposable entry must be deleted');
    assert.ok(fs.existsSync(path.join(root, bPath)), 'INV16: sibling plan artifact file must exist');
    assert.deepEqual(fs.readFileSync(path.join(root, bPath)), siblingBefore,
      'INV16: sibling plan artifact must survive the apply byte-identical');
  } finally {
    removeFixture(root);
  }
});

test('AC14/INV13/INV15: fresh-scan divergence refuses the old plan until re-planned and partial-apply replay reports per-entry results', () => {
  const root = createFixture();
  try {
    const done = path.join(root, '.sdw', 'state', '00001-done.gate-record.json');
    const arch = path.join(root, '.sdw', 'state', '00002-arch.gate-record.json');
    fs.writeFileSync(done, '{"gate":"pass"}\n');
    fs.writeFileSync(arch, '{"gate":"pass"}\n');
    const planned = ensurePlan(root, 'plan-divergence');
    const before = coreDigest(root);

    // Divergence not visible in planned disposable entries: a new untracked
    // path appears after the plan was written.
    fs.writeFileSync(path.join(root, '.sdw', 'state', '00001-done.gate-record-2.json'), '{"gate":"pass"}\n');
    const stale = runCli(['clean', '--root', root, '--plan', planned.planId, '--yes', '--json'], root);
    assert.notEqual(stale.status, 0, 'AC14: apply must refuse when a fresh re-scan differs from the plan');
    assert.match(cliOutput(stale), /stale|hash|re-scan|rescan/i,
      `stale-plan refusal must name revalidation: ${cliOutput(stale)}`);
    assert.deepEqual(coreDigest(root).replace(/\|[^\|]*$/, ''), before.replace(/\|[^\|]*$/, ''),
      'a refused apply must not mutate tree, index, stash, or branches');
    assert.equal(fs.readFileSync(done, 'utf8'), '{"gate":"pass"}\n',
      'refused stale apply must leave planned disposable entries untouched');

    const replanned = ensurePlan(root, 'plan-divergence-fresh');
    assert.notEqual(replanned.planId, planned.planId, 'a new plan must be written after re-scan');
    fs.rmSync(arch, { force: true }); // simulate a partial apply before replay
    const replay = runCli(['clean', '--root', root, '--plan', replanned.planId, '--yes', '--json'], root);
    assert.equal(replay.status, 0, `INV15: replay after partial apply must report per-entry results: ${cliOutput(replay)}`);
    let results = null;
    try { results = JSON.parse(replay.stdout); } catch (_) {}
    assert.ok(results && Array.isArray(results.results),
      `INV15: replay must emit structured per-entry results: ${replay.stdout}`);
    assert.ok(results.results.some((r) => normalizeRel(r.path) === '.sdw/state/00002-arch.gate-record.json'
      && r.status === 'skipped'), 'INV15: already-deleted partial-apply path must be reported skipped');
    assert.ok(results.results.some((r) => normalizeRel(r.path) === '.sdw/state/00001-done.gate-record.json'
      && r.status === 'deleted'), 'INV15: remaining disposable path must be reported deleted');
    assert.ok(!fs.existsSync(done), 'remaining disposable path must actually be deleted');
    assert.ok(!fs.existsSync(path.join(root, '.sdw/state/00001-done.gate-record-2.json')),
      'new disposable path must actually be deleted by the fresh plan');
  } finally {
    removeFixture(root);
  }
});

test('AC15/INV2/INV12: sdw-run sandbox clean delegates removal to cleanup_core applyPlan with a plan artifact and keeps metadata', () => {
  const root = createFixture();
  const runId = 'run-1-00001-done';
  try {
    const sandboxRoot = path.join(root, '.sdw', 'sandbox', runId);
    const cloneRoot = path.join(sandboxRoot, 'repo');
    fs.mkdirSync(cloneRoot, { recursive: true });
    fs.writeFileSync(path.join(cloneRoot, 'README.md'), '# sandbox clone\n');
    git(cloneRoot, 'init', '-q');
    git(cloneRoot, 'add', 'README.md');
    git(cloneRoot, 'commit', '-qm', 'sandbox clone');
    writeJson(path.join(sandboxRoot, 'sandbox.json'), {
      runId, slug: '00001-done', sourceRoot: root,
      root: '.sdw/sandbox/run-1-00001-done/repo',
      branch: `sdw-sandbox/${runId}`, status: 'active'
    });
    fs.writeFileSync(path.join(sandboxRoot, 'report.md'), '# sandbox report\n');

    const res = runNode(SDW_RUN_SCRIPT, ['sandbox', 'clean', '--run-id', runId, '--root', root], root);
    assert.equal(res.status, 0, `sandbox clean must succeed: ${cliOutput(res)}`);
    assert.ok(!fs.existsSync(cloneRoot), 'sandbox clone must be removed by the shared core');
    assert.ok(fs.existsSync(path.join(sandboxRoot, 'sandbox.json')), 'sandbox.json must be kept');
    assert.ok(fs.existsSync(path.join(sandboxRoot, 'report.md')), 'report.md must be kept');

    const artifacts = planFiles(root).map((name) =>
      JSON.parse(fs.readFileSync(path.join(root, '.sdw', 'state', 'cleanup-plans', name), 'utf8')));
    assert.ok(artifacts.length > 0,
      'AC15/INV12: sdw-run sandbox clean must write a cleanup plan artifact through cleanup_core');
    const evidence = JSON.stringify(artifacts);
    assert.match(evidence, /\.sdw\/sandbox\/run-1-00001-done\/repo/,
      'AC15: sandbox plan artifact must name the removed clone subtree');
    for (const plan of artifacts) {
      const deletable = [...(plan.entries || []).map((e) => normalizeRel(e.path)),
        ...(plan.disposablePaths || []).map(normalizeRel)];
      assert.ok(!deletable.includes('.sdw/sandbox/run-1-00001-done/sandbox.json'),
        'AC15: sandbox plan must keep sandbox.json');
      assert.ok(!deletable.includes('.sdw/sandbox/run-1-00001-done/report.md'),
        'AC15: sandbox plan must keep report.md');
    }
  } finally {
    removeFixture(root);
  }
});

test('AC15/INV2/INV12: sdw-cleanup, sdw-batch, sdw-run sandbox, and implementation_runner all consume one cleanup_core removal site', () => {
  const consumers = [
    [CLI, 'sdw-cleanup'],
    [BATCH_CORE_SCRIPT, 'sdw-batch finish hook'],
    [SANDBOX_SCRIPT, 'sdw-run sandbox teardown'],
    [IMPLEMENTATION_RUNNER_SCRIPT, 'sdw-run worktree cleanup']
  ];
  for (const [file, label] of consumers) {
    const src = fs.readFileSync(file, 'utf8');
    assert.match(src, /require\([^)]*cleanup_core\.cjs['"]\)/,
      `AC15: ${label} must require cleanup_core.cjs`);
    assert.match(src, /\bwritePlan\b/, `AC15: ${label} must write plans through cleanup_core.writePlan`);
    assert.match(src, /\bapplyPlan\b/, `AC15: ${label} must remove through cleanup_core.applyPlan`);
  }
  const sandboxSrc = fs.readFileSync(SANDBOX_SCRIPT, 'utf8');
  assert.ok(!/function\s+removeTree\b/.test(sandboxSrc),
    'AC15/INV2: sandbox.cjs must not carry its own removeTree deletion implementation');
  assert.ok(!/fs\.rmSync\(\s*(?:dir|cloneRoot|sandboxDir|orphanDir)\b/.test(sandboxSrc),
    'AC15/INV2: sandbox.cjs must not delete sandbox directories outside cleanup_core.applyPlan');
  const runnerSrc = fs.readFileSync(IMPLEMENTATION_RUNNER_SCRIPT, 'utf8');
  assert.ok(!/spawnSync\(\s*'git'\s*,\s*\[\s*'worktree'\s*,\s*'remove'/.test(runnerSrc),
    'AC15/INV2: implementation_runner.cjs must not run its own worktree removal outside cleanup_core.applyPlan');
  const coreSrc = fs.readFileSync(CORE_PATH, 'utf8');
  assert.equal((coreSrc.match(/function\s+applyPlan\b/g) || []).length, 1,
    'INV2: applyPlan must be implemented exactly once in cleanup_core.cjs');
});
