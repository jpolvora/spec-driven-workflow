const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const memory = require('../skills/sdw-memory/scripts/sdw_memory.cjs');

process.env.SDW_MEMORY_NO_MEMO = '1';

function findRepoRoot() {
  return path.resolve(__dirname, '..');
}

function setupRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-memory-test-'));
  fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
  return root;
}

test('sdw-memory - record validates kind, title, avoid, action', () => {
  const root = setupRoot();
  try {
    const r = memory.recordMemory(root, { kind: 'nope', title: 'T', avoid: 'A', action: 'X' }, { backend: 'traps' });
    assert.strictEqual(r.exit, 1);
    const r2 = memory.recordMemory(root, { kind: 'trap', title: '', avoid: 'A', action: 'X' }, { backend: 'traps' });
    assert.strictEqual(r2.exit, 1);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('sdw-memory - record writes a traps row and dedupes by slug', () => {
  const root = setupRoot();
  try {
    const r = memory.recordMemory(root,
      { kind: 'trap', title: 'No debugger statements', avoid: 'Committed debugger lines', action: 'Delete them' },
      { backend: 'traps' });
    assert.strictEqual(r.exit, 0);
    assert.strictEqual(r.report.slug, 'no-debugger-statements');
    assert.deepStrictEqual(r.report.recorded, [{ backend: 'traps', slug: 'no-debugger-statements' }]);
    const rows = fs.readFileSync(path.join(root, '.sdw', 'memory', 'traps.md'), 'utf8')
      .split('\n').filter(l => l.includes('| no-debugger-statements |'));
    assert.strictEqual(rows.length, 1);
    const dup = memory.recordMemory(root,
      { kind: 'trap', title: 'No debugger statements', avoid: 'A', action: 'B' },
      { backend: 'traps' });
    assert.strictEqual(dup.exit, 1);
    assert.match(dup.error, /already registered/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('sdw-memory - query finds related traps by keyword', () => {
  const root = setupRoot();
  try {
    memory.recordMemory(root,
      { kind: 'error', title: 'Windows path separators', avoid: 'Backslash paths', action: 'Normalize slashes' },
      { backend: 'traps' });
    const q = memory.queryMemory(root, 'windows separators', { backend: 'traps', limit: 5 });
    assert.ok(!q.error);
    assert.strictEqual(q.hints.length, 1);
    assert.strictEqual(q.hints[0].slug, 'windows-path-separators');
    assert.ok(q.sources.some(s => s.startsWith('memory-traps:')));
    const miss = memory.queryMemory(root, 'unrelated zebra topic', { backend: 'traps' });
    assert.strictEqual(miss.hints.length, 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('sdw-memory - recordTrap compat wrapper records and dedupes', () => {
  const root = setupRoot();
  try {
    const r = memory.recordTrap({ slug: 'surgical-diff', title: 'Surgical diff', avoid: 'A', action: 'B', root });
    assert.strictEqual(r.recorded, true);
    assert.strictEqual(r.slug, 'surgical-diff');
    const dup = memory.recordTrap({ slug: 'surgical-diff', title: 'Surgical diff', avoid: 'A', action: 'B', root });
    assert.strictEqual(dup.recorded, false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('sdw-memory - consolidate merges duplicate slugs', () => {
  const root = setupRoot();
  try {
    memory.recordMemory(root, { kind: 'trap', title: 'Dup', avoid: 'A', action: 'B' }, { backend: 'traps' });
    fs.appendFileSync(path.join(root, '.sdw', 'memory', 'traps.md'), '| dup | Dup | general | A2 | B2 | 2026-01-01 |\n', 'utf8');
    const before = fs.readFileSync(path.join(root, '.sdw', 'memory', 'traps.md'), 'utf8').split('\n').filter(l => l.includes('| dup |')).length;
    assert.strictEqual(before, 2);
    const c = memory.consolidateMemory(root, { backend: 'traps' });
    assert.strictEqual(c.exit, 0);
    assert.strictEqual(c.report.removed, 1);
    assert.strictEqual(c.report.kept, 1);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('sdw-memory - classify suggests deterministic kinds', () => {
  assert.strictEqual(memory.classifyMemory('leaked api token in logs').kind, 'trap');
  assert.strictEqual(memory.classifyMemory('missing coverage for timeouts').kind, 'gap');
  assert.strictEqual(memory.classifyMemory('preferred error-handling pattern').kind, 'pattern');
  assert.strictEqual(memory.classifyMemory('crash on null input').kind, 'error');
  const c = memory.classifyMemory('leaked api token in logs');
  assert.ok(c.slug && c.slug.length > 0);
});

test('sdw-memory - files backend scans .sdw/memory entries but excludes the traps table', () => {
  const root = setupRoot();
  try {
    fs.mkdirSync(path.join(root, '.sdw', 'memory'), { recursive: true });
    fs.writeFileSync(path.join(root, '.sdw', 'memory', 'traps.md'),
      '# Anti-Regression Traps Log\n\n| Slug | Title | Layer | Avoid | Action | Date |\n|---|---|---|---|---|---|\n| dup-risk | Dup risk | general | Repeating queries | Consult once per rule | 2026-01-01 |\n', 'utf8');
    fs.writeFileSync(path.join(root, '.sdw', 'memory', 'gaps.md'),
      '# Gaps\n\n- Unverified retry loop in ship convergence needs a regression test.\n', 'utf8');
    const q = memory.queryMemory(root, 'retry loop ship convergence', { backend: 'files' });
    assert.ok(!q.error);
    assert.strictEqual(q.hints.length, 1);
    assert.strictEqual(q.hints[0].file, '.sdw/memory/gaps.md');
    const dup = memory.queryMemory(root, 'dup risk', { backend: 'files' });
    assert.strictEqual(dup.hints.length, 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('sdw-memory - doctor passes on a complete skill', () => {
  const r = memory.cmdDoctor({});
  assert.strictEqual(r.exit, 0);
  assert.strictEqual(r.result.passed, true);
});

test('sdw-memory - ws-memo skill compatibility resolves the installed skill', () => {
  const { resolveSkillDir, wsMemoStatus } = require('../skills/sdw-memory/scripts/backends/wsmemo.cjs');
  const root = findRepoRoot();
  const dir = resolveSkillDir(root, 'ws-memo');
  assert.ok(dir, 'ws-memo skill must resolve in this repo');
  assert.ok(fs.existsSync(path.join(dir, 'SKILL.md')));
  const st = wsMemoStatus(root);
  assert.strictEqual(st.hasSkill, true);
  assert.strictEqual(st.skillDir, dir);
});

test('sdw-memory - memo launcher resolves without a shell', () => {
  delete process.env.SDW_MEMORY_NO_MEMO;
  try {
    const { resolveMemoLauncher, runMemo } = require('../skills/sdw-memory/scripts/backends/wsmemo.cjs');
    const launcher = resolveMemoLauncher();
    assert.ok(launcher === null || typeof launcher.argv0 === 'string');
    const r = runMemo(['--help'], { timeout: 20000 });
    if (launcher) {
      assert.strictEqual(r.ok, true);
    } else {
      assert.strictEqual(r.ok, false);
      assert.ok(typeof r.reason === 'string' && r.reason.length > 0);
    }
  } finally {
    process.env.SDW_MEMORY_NO_MEMO = '1';
  }
});

test('sdw-memory - files backend is read-only and queryable', () => {
  const root = setupRoot();
  try {
    fs.writeFileSync(path.join(root, 'MEMORY.md'), '# Notes\n\nAvoid committing debugger statements.\n', 'utf8');
    const q = memory.queryMemory(root, 'debugger statements', { backend: 'files' });
    assert.ok(!q.error);
    assert.strictEqual(q.hints.length, 1);
    assert.strictEqual(q.hints[0].source, 'memory-files');
    const r = memory.recordMemory(root,
      { kind: 'trap', title: 'X', avoid: 'Y', action: 'Z' },
      { backend: 'files' });
    assert.strictEqual(r.exit, 1);
    assert.match(r.error, /read-only/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('sdw-memory - memory.backends config disables backends without errors', () => {
  const root = setupRoot();
  try {
    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
      memory: { backends: { wsMemo: false, traps: false, files: false } }
    }), 'utf8');
    const cfg = memory.loadMemoryConfig(root);
    assert.strictEqual(cfg.backends.wsMemo, false);
    const q = memory.queryMemory(root, 'anything', { backend: 'traps' });
    assert.ok(!q.error);
    assert.strictEqual(q.hints.length, 0);
    assert.ok(q.sources.every(s => s.includes('consult-skipped')));
    const all = memory.queryMemory(root, 'anything', { backend: 'all' });
    assert.ok(!all.error);
    assert.strictEqual(all.hints.length, 0);
    const rec = memory.recordMemory(root,
      { kind: 'trap', title: 'T', avoid: 'A', action: 'B' },
      { backend: 'auto' });
    assert.strictEqual(rec.exit, 0);
    assert.deepStrictEqual(rec.report.recorded, []);
    assert.strictEqual(rec.report.noop, true);
    const explicit = memory.recordMemory(root,
      { kind: 'trap', title: 'T', avoid: 'A', action: 'B' },
      { backend: 'ws-memo' });
    assert.strictEqual(explicit.exit, 0);
    assert.strictEqual(explicit.report.noop, true);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('sdw-memory - memory.backends config defaults to enabled', () => {
  const root = setupRoot();
  try {
    const cfg = memory.loadMemoryConfig(root);
    assert.deepStrictEqual(cfg, {});
    const res = memory.backendsEnabled(root, 'ws-memo');
    assert.strictEqual(res.enabled['ws-memo'], true);
    assert.strictEqual(res.enabled.traps, true);
    assert.strictEqual(res.enabled.files, true);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// Spec 00141 AC3 & AC4: sdw-memory forget removes or archives one slug on each
// enabled backend and reports forgotten versus skipped.
// Contract under test (the implementation task owns sdw_memory.cjs + backends):
//   forgetMemory(root, slug, { backend }) -> { exit, report?, error? }
//   report = { slug, forgotten: [{ backend, slug }], skipped: [{ backend, reason }] }
// CLI: node skills/sdw-memory/scripts/sdw_memory.cjs forget <slug> [--backend ...] [--json]
// exits 0 when the slug is forgotten or when every backend is disabled/noop.
// Named consumers outside this spec's files: queryTraps (the sdw-run Step 8
// reconciliation hook reads through it, so retired traps must stop appearing)
// and consolidate's vault-lifecycle note (vault records are never
// auto-deleted; forget is the only legal retirement path: soft-archive,
// never purge).
const { spawnSync: spawnSyncForForget } = require('child_process');
const SDW_MEMORY_CLI = path.join(__dirname, '..', 'skills', 'sdw-memory', 'scripts', 'sdw_memory.cjs');

function runForgetCli(root, args, extraEnv = {}) {
  return spawnSyncForForget(process.execPath, [SDW_MEMORY_CLI, ...args], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, ...extraEnv }
  });
}

function trapsHasSlug(root, slug) {
  const { readTrapRows } = require('../skills/sdw-memory/scripts/backends/traps.cjs');
  return readTrapRows(root).rows.some((r) => r.slug === slug);
}

test('00141 AC3: forgetMemory removes a traps entry and reports forgotten versus skipped', () => {
  const root = setupRoot();
  try {
    const rec = memory.recordMemory(root,
      { kind: 'trap', title: 'Forgettable trap entry', avoid: 'Keeping stale traps', action: 'Forget them' },
      { backend: 'traps' });
    assert.strictEqual(rec.exit, 0);
    const slug = rec.report.slug;
    assert.ok(trapsHasSlug(root, slug), 'the recorded row exists before forget');

    const r = memory.forgetMemory(root, slug, { backend: 'traps' });
    assert.strictEqual(r.exit, 0, 'forget exits 0 when the entry is removed');
    assert.strictEqual(r.report.slug, slug, 'the report names the forgotten slug');
    assert.deepStrictEqual(r.report.forgotten, [{ backend: 'traps', slug }], 'forgotten pins the backend and slug');
    assert.deepStrictEqual(r.report.skipped, [], 'nothing is skipped when the backend succeeds');
    assert.strictEqual(trapsHasSlug(root, slug), false, 'the traps row is gone after forget');

    // Read-only input check through the query surface: the retired trap stays gone.
    const q = memory.queryMemory(root, 'Forgettable trap entry', { backend: 'traps' });
    assert.strictEqual(q.hints.filter((h) => h.slug === slug).length, 0, 'later queries omit the forgotten trap');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00141 AC3: forgetMemory removes a files stanza while leaving the traps table untouched', () => {
  const root = setupRoot();
  try {
    fs.mkdirSync(path.join(root, '.sdw', 'memory'), { recursive: true });
    fs.writeFileSync(path.join(root, '.sdw', 'memory', 'notes.md'),
      '# Notes\n\n- follow-up on forgettable-stanza-slug: verify the retry loop converges.\n- unrelated line about caching.\n', 'utf8');
    const rec = memory.recordMemory(root,
      { kind: 'trap', title: 'Unrelated traps row', avoid: 'A', action: 'B' },
      { backend: 'traps' });
    assert.strictEqual(rec.exit, 0);

    const r = memory.forgetMemory(root, 'forgettable-stanza-slug', { backend: 'files' });
    assert.strictEqual(r.exit, 0, 'forget exits 0 when the stanza is removed');
    assert.deepStrictEqual(r.report.forgotten, [{ backend: 'files', slug: 'forgettable-stanza-slug' }]);
    assert.deepStrictEqual(r.report.skipped, []);
    const notes = fs.readFileSync(path.join(root, '.sdw', 'memory', 'notes.md'), 'utf8');
    assert.ok(!notes.includes('forgettable-stanza-slug'), 'the stanza line is removed');
    assert.ok(notes.includes('unrelated line about caching'), 'sibling lines survive');
    assert.ok(trapsHasSlug(root, rec.report.slug), 'the traps table is untouched by a files forget');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00141 AC3 legacy: forgetMemory removes a hand-written traps row predating any marker', () => {
  const root = setupRoot();
  try {
    fs.mkdirSync(path.join(root, '.sdw', 'memory'), { recursive: true });
    fs.writeFileSync(path.join(root, '.sdw', 'memory', 'traps.md'),
      '# Anti-Regression Traps Log\n\n| Slug | Title | Layer | Avoid | Action | Date |\n|---|---|---|---|---|---|\n| legacy-hand-row | Legacy row | general | Old habit | New habit | 2025-01-01 |\n', 'utf8');
    const r = memory.forgetMemory(root, 'legacy-hand-row', { backend: 'traps' });
    assert.strictEqual(r.exit, 0, 'a legacy row without any new marker is still forgettable');
    assert.deepStrictEqual(r.report.forgotten, [{ backend: 'traps', slug: 'legacy-hand-row' }]);
    assert.strictEqual(trapsHasSlug(root, 'legacy-hand-row'), false, 'the legacy row is gone');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00141 AC3: repeated forget after success records skipped with exit 0', () => {
  const root = setupRoot();
  try {
    const rec = memory.recordMemory(root,
      { kind: 'trap', title: 'Twice forgotten trap', avoid: 'A', action: 'B' },
      { backend: 'traps' });
    assert.strictEqual(rec.exit, 0);
    const first = memory.forgetMemory(root, rec.report.slug, { backend: 'traps' });
    assert.strictEqual(first.exit, 0);
    assert.deepStrictEqual(first.report.forgotten, [{ backend: 'traps', slug: rec.report.slug }]);

    // Failure-after-success: the second attempt records a skip, never throws.
    const second = memory.forgetMemory(root, rec.report.slug, { backend: 'traps' });
    assert.strictEqual(second.exit, 0, 'a repeated forget still exits 0');
    assert.deepStrictEqual(second.report.forgotten, [], 'nothing is forgotten twice');
    assert.strictEqual(second.report.skipped.length, 1, 'the repeat is recorded as skipped');
    assert.strictEqual(second.report.skipped[0].backend, 'traps');
    assert.match(second.report.skipped[0].reason, /no record|not found|nothing to forget|already forgotten/i);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00141 AC3: forgetting an absent slug exits 0 with skipped and never throws', () => {
  const root = setupRoot();
  try {
    const r = memory.forgetMemory(root, 'never-recorded-slug', { backend: 'traps' });
    assert.strictEqual(r.exit, 0, 'an absent slug exits 0');
    assert.deepStrictEqual(r.report.forgotten, [], 'the exact fallback forgets nothing');
    assert.strictEqual(r.report.skipped.length, 1, 'the absent slug is recorded as skipped');
    assert.strictEqual(r.report.skipped[0].backend, 'traps');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00141 AC3 negative: forget with an unknown backend pins the exact error', () => {
  const root = setupRoot();
  try {
    const r = memory.forgetMemory(root, 'any-slug', { backend: 'nope' });
    assert.strictEqual(r.exit, 1, 'an unknown backend exits non-zero');
    assert.strictEqual(r.error, 'unknown backend "nope" (expected auto|ws-memo|traps|files|all)');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00141 AC3 consumer: queryTraps omits a forgotten trap (sdw-run Step 8 consumer)', () => {
  const root = setupRoot();
  try {
    const rec = memory.recordMemory(root,
      { kind: 'trap', title: 'Step eight retires this trap', avoid: 'Stale consult noise', action: 'Forget on delivery' },
      { backend: 'traps' });
    assert.strictEqual(rec.exit, 0);
    const before = memory.queryTraps({ root, slug: 'Step eight retires' });
    assert.ok(before.some((h) => h.slug === rec.report.slug), 'queryTraps finds the trap before forget');

    const r = memory.forgetMemory(root, rec.report.slug, { backend: 'traps' });
    assert.strictEqual(r.exit, 0);
    const after = memory.queryTraps({ root, slug: 'Step eight retires' });
    assert.strictEqual(after.filter((h) => h.slug === rec.report.slug).length, 0,
      'queryTraps omits the forgotten trap so Step 8 reconciliation stops returning it');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00141 AC3 vault: ws-memo forget soft-archives through the vault executor and never purges', () => {
  const root = setupRoot();
  const binDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-memo-bin-'));
  const logFile = path.join(root, 'memo-argv.log');
  try {
    fs.writeFileSync(path.join(binDir, 'memo'),
      '#!/bin/sh\nif [ "$1" = "--help" ]; then echo "memo mock"; exit 0; fi\nprintf \'%s\\n\' "$*" >> "$MEMO_ARGV_LOG"\necho \'{"ok":true}\'\nexit 0\n', 'utf8');
    fs.chmodSync(path.join(binDir, 'memo'), 0o755);

    const savedNoMemo = process.env.SDW_MEMORY_NO_MEMO;
    const savedPath = process.env.PATH;
    delete process.env.SDW_MEMORY_NO_MEMO;
    process.env.PATH = `${binDir}${path.delimiter}${savedPath}`;
    process.env.MEMO_ARGV_LOG = logFile;
    const wsmemoPath = require.resolve('../skills/sdw-memory/scripts/backends/wsmemo.cjs');
    const memPath = require.resolve('../skills/sdw-memory/scripts/sdw_memory.cjs');
    delete require.cache[wsmemoPath];
    delete require.cache[memPath];
    try {
      const fresh = require('../skills/sdw-memory/scripts/sdw_memory.cjs');
      const r = fresh.forgetMemory(root, 'vault-archived-slug', { backend: 'ws-memo' });
      assert.strictEqual(r.exit, 0, 'vault forget exits 0 on soft-archive');
      assert.deepStrictEqual(r.report.forgotten, [{ backend: 'ws-memo', slug: 'vault-archived-slug' }]);
      const log = fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8') : '';
      assert.ok(log.length > 0, 'the vault executor must invoke the memo CLI');
      assert.ok(/(^|\s)(forget|archive)(\s|$)/m.test(log), `the vault call archives instead of deleting: ${JSON.stringify(log)}`);
      assert.ok(!/purge/i.test(log), 'vault forget must never purge');
      assert.ok(log.includes('vault-archived-slug'), 'the slug reaches the vault executor');
    } finally {
      if (savedNoMemo === undefined) delete process.env.SDW_MEMORY_NO_MEMO;
      else process.env.SDW_MEMORY_NO_MEMO = savedNoMemo;
      process.env.PATH = savedPath;
      delete process.env.MEMO_ARGV_LOG;
      delete require.cache[require.resolve('../skills/sdw-memory/scripts/backends/wsmemo.cjs')];
      delete require.cache[require.resolve('../skills/sdw-memory/scripts/sdw_memory.cjs')];
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(binDir, { recursive: true, force: true });
  }
});

test('00141 CR-001: WsMemoBackend.query excludes soft-archived traps while keeping active hits', () => {
  const root = setupRoot();
  const binDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-memo-query-'));
  try {
    const payload = '{"hits":['
      + '{"id":"forgotten-trap","slug":"forgotten-trap","title":"Forgotten trap","snippet":"stale","status":"archived","purged":false},'
      + '{"id":"live-trap","slug":"live-trap","title":"Live trap","snippet":"fresh","status":"active","purged":false},'
      + '{"id":"legacy-hit","slug":"legacy-hit","title":"Legacy hit","snippet":"no status field"}'
      + ']}';
    fs.writeFileSync(path.join(binDir, 'memo'),
      '#!/bin/sh\nif [ "$1" = "--help" ]; then echo "memo mock"; exit 0; fi\n'
      + "echo '" + payload + "'\nexit 0\n", 'utf8');
    fs.chmodSync(path.join(binDir, 'memo'), 0o755);

    const savedNoMemo = process.env.SDW_MEMORY_NO_MEMO;
    const savedPath = process.env.PATH;
    delete process.env.SDW_MEMORY_NO_MEMO;
    process.env.PATH = `${binDir}${path.delimiter}${savedPath}`;
    const wsmemoPath = require.resolve('../skills/sdw-memory/scripts/backends/wsmemo.cjs');
    delete require.cache[wsmemoPath];
    try {
      const { WsMemoBackend } = require('../skills/sdw-memory/scripts/backends/wsmemo.cjs');
      const backend = new WsMemoBackend({ root });
      const r = backend.query('forgotten live trap', { limit: 5 });
      assert.strictEqual(r.skipped, false, 'a valid vault response is not skipped');
      const ids = r.hints.map((h) => h.id);
      assert.ok(!ids.includes('forgotten-trap'), 'a soft-archived trap never reappears in later queries (AC5)');
      assert.ok(ids.includes('live-trap'), 'an active trap is still returned');
      assert.ok(ids.includes('legacy-hit'), 'hits without a status field keep passing through');
    } finally {
      if (savedNoMemo === undefined) delete process.env.SDW_MEMORY_NO_MEMO;
      else process.env.SDW_MEMORY_NO_MEMO = savedNoMemo;
      process.env.PATH = savedPath;
      delete require.cache[require.resolve('../skills/sdw-memory/scripts/backends/wsmemo.cjs')];
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(binDir, { recursive: true, force: true });
  }
});

test('00141 AC3 CLI: forget removes a traps entry through the command surface', () => {
  const root = setupRoot();
  try {
    const rec = memory.recordMemory(root,
      { kind: 'trap', title: 'Forget me via CLI', avoid: 'A', action: 'B' },
      { backend: 'traps' });
    assert.strictEqual(rec.exit, 0);
    const r = runForgetCli(root, ['forget', rec.report.slug, '--backend', 'traps', '--json'], { SDW_MEMORY_NO_MEMO: '1' });
    assert.strictEqual(r.status, 0, `CLI forget exits 0: ${r.stderr}`);
    assert.strictEqual(trapsHasSlug(root, rec.report.slug), false, 'the CLI forget removes the traps row');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00141 AC4: every backend disabled records skipped and exits 0 without blocking', () => {
  const root = setupRoot();
  try {
    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
      memory: { backends: { wsMemo: false, traps: false, files: false, constitution: false, history: false } }
    }), 'utf8');
    const r = memory.forgetMemory(root, 'any-stale-slug', { backend: 'auto' });
    assert.strictEqual(r.exit, 0, 'forget exits 0 when every backend is disabled');
    assert.deepStrictEqual(r.report.forgotten, [], 'the exact fallback forgets nothing');
    assert.ok(Array.isArray(r.report.skipped) && r.report.skipped.length > 0, 'skipped is recorded instead of blocking');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// Spec 00141 AC5 & AC6: sdw-run Step 8 memory reconciliation — a delivered run
// that fixes a listed trap with run evidence records it forgotten in Step 8
// `memoryReconciliation` and later queries omit it; a backend failure is
// recorded while delivery continues with its outcome unchanged.
// Contract under test (the Step 8 implementation task owns sdw_ship_pr.cjs,
// where Step 8 already delegates; the hook mirrors the constitution hook):
//   reconcileStep8Memory(projectRoot, { fixed: [{ slug, evidence }], backend })
//   -> { exit, memoryReconciliation: {
//          forgotten: [{ backend, slug }],
//          skipped: [{ backend, reason }],
//          failed: [{ backend, slug?, reason }] } }
// Rules pinned here:
// - AC5: only a fixed entry carrying non-empty run evidence (a criterion or
//   test reference from the delivering run) is forgotten; the report preserves
//   the fixed list's declared order.
// - AC5 boundary: a listed slug without run evidence stays active (skipped,
//   retained) — forgetting requires evidence, never listing alone.
// - AC6: a backend failure is recorded in `failed` and the call still exits 0,
//   so delivery continues with its outcome unchanged.
// Named consumer outside this spec's files: the sdw-run Step 8 hook reads
// through queryTraps/queryMemory, so retired traps must stop appearing there.
const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');

function reconcileOrThrow(root, options) {
  assert.strictEqual(typeof sdwShipPr.reconcileStep8Memory, 'function',
    'Step 8 exposes reconcileStep8Memory(projectRoot, { fixed, backend })');
  return sdwShipPr.reconcileStep8Memory(root, options);
}

test('00141 AC5: reconcileStep8Memory forgets an evidenced fixed trap and later queries omit it', () => {
  const root = setupRoot();
  try {
    const rec = memory.recordMemory(root,
      { kind: 'trap', title: 'Delivered run retires this trap', avoid: 'Stale consult noise', action: 'Forget on delivery' },
      { backend: 'traps' });
    assert.strictEqual(rec.exit, 0);
    const slug = rec.report.slug;
    assert.ok(trapsHasSlug(root, slug), 'the trap exists before reconciliation');

    const r = reconcileOrThrow(root, {
      fixed: [{ slug, evidence: 'AC1 verified by tests/sdw_memory.test.cjs' }],
      backend: 'traps'
    });
    assert.strictEqual(r.exit, 0, 'reconciliation exits 0 when the trap is forgotten');
    assert.deepStrictEqual(r.memoryReconciliation.forgotten, [{ backend: 'traps', slug }],
      'forgotten pins the backend and slug');
    assert.deepStrictEqual(r.memoryReconciliation.failed, [], 'nothing fails on the happy path');
    assert.strictEqual(trapsHasSlug(root, slug), false, 'the traps row is gone after reconciliation');

    // The Step 8 consumer surface: retired traps stop appearing in later queries.
    assert.strictEqual(memory.queryMemory(root, 'Delivered run retires', { backend: 'traps' }).hints
      .filter((h) => h.slug === slug).length, 0, 'queryMemory omits the reconciled trap');
    assert.strictEqual(memory.queryTraps({ root, slug: 'Delivered run retires' })
      .filter((h) => h.slug === slug).length, 0, 'queryTraps omits the reconciled trap');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00141 AC5: declared order is preserved across multiple evidenced fixed traps', () => {
  const root = setupRoot();
  try {
    const slugs = [];
    for (const title of ['First fixed trap', 'Second fixed trap']) {
      const rec = memory.recordMemory(root,
        { kind: 'trap', title, avoid: 'A', action: 'B' },
        { backend: 'traps' });
      assert.strictEqual(rec.exit, 0);
      slugs.push(rec.report.slug);
    }
    const r = reconcileOrThrow(root, {
      fixed: slugs.map((slug) => ({ slug, evidence: 'AC1 verified by tests/sdw_memory.test.cjs' })),
      backend: 'traps'
    });
    assert.strictEqual(r.exit, 0);
    assert.deepStrictEqual(r.memoryReconciliation.forgotten.map((f) => f.slug), slugs,
      'forgotten follows the fixed list declared order');
    for (const slug of slugs) assert.strictEqual(trapsHasSlug(root, slug), false, `the ${slug} row is gone`);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00141 AC5: a listed trap without run evidence stays active', () => {
  const root = setupRoot();
  try {
    const rec = memory.recordMemory(root,
      { kind: 'trap', title: 'Unevidenced listed trap', avoid: 'A', action: 'B' },
      { backend: 'traps' });
    assert.strictEqual(rec.exit, 0);
    const slug = rec.report.slug;

    // Negative case pins the exact fallback: forgotten is empty, never merely falsy.
    const r = reconcileOrThrow(root, { fixed: [{ slug }], backend: 'traps' });
    assert.strictEqual(r.exit, 0, 'an unevidenced listing still exits 0');
    assert.deepStrictEqual(r.memoryReconciliation.forgotten, [], 'the exact fallback forgets nothing without evidence');
    assert.strictEqual(r.memoryReconciliation.skipped.length, 1, 'the unevidenced listing is recorded as skipped');
    assert.match(r.memoryReconciliation.skipped[0].reason, /evidence/i, 'the skip reason names the missing evidence');
    assert.strictEqual(trapsHasSlug(root, slug), true, 'the trap stays active without run evidence');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00141 AC5: repeated reconciliation after success records skipped with exit 0', () => {
  const root = setupRoot();
  try {
    const rec = memory.recordMemory(root,
      { kind: 'trap', title: 'Twice reconciled trap', avoid: 'A', action: 'B' },
      { backend: 'traps' });
    assert.strictEqual(rec.exit, 0);
    const fixed = [{ slug: rec.report.slug, evidence: 'AC1 verified by tests/sdw_memory.test.cjs' }];
    const first = reconcileOrThrow(root, { fixed, backend: 'traps' });
    assert.strictEqual(first.exit, 0);
    assert.strictEqual(first.memoryReconciliation.forgotten.length, 1);

    // Failure-after-success: the repeat records a skip, never throws.
    const second = reconcileOrThrow(root, { fixed, backend: 'traps' });
    assert.strictEqual(second.exit, 0, 'a repeated reconciliation still exits 0');
    assert.deepStrictEqual(second.memoryReconciliation.forgotten, [], 'nothing is forgotten twice');
    assert.strictEqual(second.memoryReconciliation.skipped.length, 1, 'the repeat is recorded as skipped');
    assert.match(second.memoryReconciliation.skipped[0].reason, /no record|not found|nothing to forget|already forgotten/i);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00141 AC5 legacy: a hand-written traps row with run evidence is forgotten at delivery', () => {
  const root = setupRoot();
  try {
    fs.mkdirSync(path.join(root, '.sdw', 'memory'), { recursive: true });
    fs.writeFileSync(path.join(root, '.sdw', 'memory', 'traps.md'),
      '# Anti-Regression Traps Log\n\n| Slug | Title | Layer | Avoid | Action | Date |\n|---|---|---|---|---|---|\n| legacy-fixed-row | Legacy row | general | Old habit | New habit | 2025-01-01 |\n', 'utf8');
    const r = reconcileOrThrow(root, {
      fixed: [{ slug: 'legacy-fixed-row', evidence: 'AC3 verified by tests/sdw_memory.test.cjs' }],
      backend: 'traps'
    });
    assert.strictEqual(r.exit, 0, 'a legacy row with evidence reconciles cleanly');
    assert.deepStrictEqual(r.memoryReconciliation.forgotten, [{ backend: 'traps', slug: 'legacy-fixed-row' }]);
    assert.strictEqual(trapsHasSlug(root, 'legacy-fixed-row'), false, 'the legacy row is gone');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00141 AC6: a backend failure is recorded and delivery continues with exit 0', () => {
  const root = setupRoot();
  try {
    const r = reconcileOrThrow(root, {
      fixed: [{ slug: 'any-fixed-slug', evidence: 'AC1 verified by tests/sdw_memory.test.cjs' }],
      backend: 'nope'
    });
    // Negative case pins the exact fallback from the forget surface.
    assert.strictEqual(r.exit, 0, 'a backend failure still exits 0 so delivery continues');
    assert.deepStrictEqual(r.memoryReconciliation.forgotten, [], 'the exact fallback forgets nothing on backend failure');
    assert.strictEqual(r.memoryReconciliation.failed.length, 1, 'the backend failure is recorded');
    assert.strictEqual(r.memoryReconciliation.failed[0].reason,
      'unknown backend "nope" (expected auto|ws-memo|traps|files|all)',
      'the failure pins the exact backend error');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00141 AC4 CLI: forget exits 0 with skipped recorded when backends are disabled', () => {
  const root = setupRoot();
  try {
    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
      memory: { backends: { wsMemo: false, traps: false, files: false, constitution: false, history: false } }
    }), 'utf8');
    const r = runForgetCli(root, ['forget', 'any-stale-slug', '--json'], { SDW_MEMORY_NO_MEMO: '1' });
    assert.strictEqual(r.status, 0, `CLI forget exits 0 on a fully skipped run: ${r.stderr}`);
    assert.match(r.stdout, /skipped/, 'the CLI output reports skipped');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// Spec 00141 AC7: forgetting requires passing criterion or test evidence from
// the delivering run — no trap is forgotten on topic similarity alone.
// reconcileStep8Memory only forgets fixed entries carrying non-empty string
// evidence; a topically similar trap that is not listed with evidence stays
// active and keeps appearing in later queries.
test('00141 AC7: a topic-similar trap not listed in fixed stays active after reconciliation', () => {
  const root = setupRoot();
  try {
    const recA = memory.recordMemory(root,
      { kind: 'trap', title: 'AC7 similar topic listed trap', avoid: 'A', action: 'B' },
      { backend: 'traps' });
    const recB = memory.recordMemory(root,
      { kind: 'trap', title: 'AC7 similar topic unlisted trap', avoid: 'A', action: 'B' },
      { backend: 'traps' });
    assert.strictEqual(recA.exit, 0);
    assert.strictEqual(recB.exit, 0);
    const listed = recA.report.slug;
    const similar = recB.report.slug;

    const r = reconcileOrThrow(root, {
      fixed: [{ slug: listed, evidence: 'AC7 verified by tests/sdw_memory.test.cjs' }],
      backend: 'traps'
    });
    assert.strictEqual(r.exit, 0, 'reconciliation exits 0');
    assert.deepStrictEqual(r.memoryReconciliation.forgotten, [{ backend: 'traps', slug: listed }],
      'only the evidenced listed trap is forgotten');
    assert.strictEqual(trapsHasSlug(root, listed), false, 'the listed trap is gone');
    assert.strictEqual(trapsHasSlug(root, similar), true, 'the similar but unlisted trap stays active');

    // Named consumer surface: the unlisted trap keeps appearing in later queries.
    const q = memory.queryMemory(root, 'AC7 similar topic', { backend: 'traps' });
    assert.ok(q.hints.some((h) => h.slug === similar), 'queryMemory still returns the similar unlisted trap');
    assert.strictEqual(memory.queryTraps({ root, slug: 'AC7 similar topic' })
      .filter((h) => h.slug === similar).length, 1, 'queryTraps still returns the similar unlisted trap');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00141 AC7: similarity-shaped entries without run evidence forget nothing (exact fallback)', () => {
  const root = setupRoot();
  try {
    const rec = memory.recordMemory(root,
      { kind: 'trap', title: 'AC7 similarity only trap', avoid: 'A', action: 'B' },
      { backend: 'traps' });
    assert.strictEqual(rec.exit, 0);
    const slug = rec.report.slug;
    const trapsFile = path.join(root, '.sdw', 'memory', 'traps.md');
    const snapshot = fs.readFileSync(trapsFile, 'utf8');

    // Multi-attempt with distinct evidence defects: missing, empty, blank,
    // non-string, and a bare topic string carrying no evidence at all.
    const r = reconcileOrThrow(root, {
      fixed: [
        { slug },
        { slug, evidence: '' },
        { slug, evidence: '   ' },
        { slug, evidence: 42 },
        slug
      ],
      backend: 'traps'
    });
    assert.strictEqual(r.exit, 0, 'evidence-free listings still exit 0');
    assert.deepStrictEqual(r.memoryReconciliation.forgotten, [], 'the exact fallback forgets nothing without evidence');
    assert.deepStrictEqual(r.memoryReconciliation.failed, [], 'nothing fails on the similarity-only path');
    assert.strictEqual(r.memoryReconciliation.skipped.length, 5, 'every evidence-free listing is recorded as skipped');
    for (const skipped of r.memoryReconciliation.skipped) {
      assert.match(skipped.reason, /evidence/i, 'each skip reason names the missing evidence');
    }
    assert.strictEqual(fs.readFileSync(trapsFile, 'utf8'), snapshot, 'the traps store is unchanged without evidence');
    assert.strictEqual(trapsHasSlug(root, slug), true, 'the trap stays active on similarity alone');
    assert.strictEqual(memory.queryTraps({ root, slug: 'AC7 similarity only' })
      .filter((h) => h.slug === slug).length, 1, 'queryTraps still returns the unevidenced trap');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00141 AC7 legacy: a hand-written similar-topic row survives an empty fixed list', () => {
  const root = setupRoot();
  try {
    fs.mkdirSync(path.join(root, '.sdw', 'memory'), { recursive: true });
    fs.writeFileSync(path.join(root, '.sdw', 'memory', 'traps.md'),
      '# Anti-Regression Traps Log\n\n| Slug | Title | Layer | Avoid | Action | Date |\n|---|---|---|---|---|---|\n| legacy-similar-row | Legacy similar topic | general | Old habit | New habit | 2025-01-01 |\n', 'utf8');
    const r = reconcileOrThrow(root, { fixed: [], backend: 'traps' });
    assert.strictEqual(r.exit, 0, 'an empty fixed list exits 0');
    assert.deepStrictEqual(r.memoryReconciliation.forgotten, [], 'the exact fallback forgets nothing');
    assert.deepStrictEqual(r.memoryReconciliation.skipped, [], 'nothing is skipped when nothing is listed');
    assert.deepStrictEqual(r.memoryReconciliation.failed, [], 'nothing fails when nothing is listed');
    assert.strictEqual(trapsHasSlug(root, 'legacy-similar-row'), true, 'the legacy row stays active');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
