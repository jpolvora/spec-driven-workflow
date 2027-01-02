'use strict';

// Spec 00049: the finder derives candidates from controlled environment facts,
// reports its search bounds, exits 0 on every outcome, never prints a transcript
// line body, and never writes a file. A preload clears the environment that the
// platform injects into the child, so no real host variable can win.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const FINDER = path.join(REPO_ROOT, 'skills', 'sdw-retro', 'scripts', 'find_session_transcript.cjs');
const RETRO = path.join(REPO_ROOT, 'skills', 'sdw-retro', 'scripts', 'retro.cjs');
const SKILL_DIR = path.join(REPO_ROOT, 'skills', 'sdw-retro');

function makeDir(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function writeFile(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
}

function ageFile(file, hours) {
  const when = new Date(Date.now() - hours * 60 * 60 * 1000);
  fs.utimesSync(file, when, when);
}

function snapshotTree(root) {
  const entries = [];
  const walk = (dir) => {
    const children = fs.readdirSync(dir, { withFileTypes: true })
      .sort((left, right) => (left.name < right.name ? -1 : 1));
    for (const child of children) {
      const absolute = path.join(dir, child.name);
      const stat = fs.statSync(absolute);
      entries.push({
        path: path.relative(root, absolute).split(path.sep).join('/'),
        type: child.isDirectory() ? 'dir' : 'file',
        size: stat.size,
        mtimeMs: stat.mtimeMs
      });
      if (child.isDirectory()) walk(absolute);
    }
  };
  walk(root);
  return entries;
}

function runFinder(env, args = [], cwd = REPO_ROOT, preloadLines = []) {
  const preload = path.join(os.tmpdir(), `sdw-finder-env-${process.pid}-${crypto.randomUUID()}.cjs`);
  fs.writeFileSync(preload, [
    "'use strict';",
    'const supplied = JSON.parse(process.env.SDW_FINDER_ENV);',
    'for (const key of Object.keys(process.env)) delete process.env[key];',
    'Object.assign(process.env, supplied);',
    ...preloadLines,
    ''
  ].join('\n'), 'utf8');

  const childEnv = { SDW_FINDER_ENV: JSON.stringify(env) };
  if (process.platform === 'win32') {
    childEnv.SystemRoot = process.env.SystemRoot;
    childEnv.WINDIR = process.env.WINDIR;
  }

  try {
    return spawnSync(process.execPath, ['--require', preload, FINDER, ...args], {
      cwd,
      encoding: 'utf8',
      env: childEnv
    });
  } finally {
    fs.rmSync(preload, { force: true });
  }
}

function parseResult(run) {
  assert.equal(run.signal, null);
  assert.equal(run.status, 0, run.stderr);
  const stdout = run.stdout.trim();
  assert.ok(stdout, 'the finder prints one JSON object');
  assert.equal(stdout.split(/\r?\n/).length, 1, 'stdout is exactly one JSON object');
  return JSON.parse(stdout);
}

function readSkillDoc(...segments) {
  return fs.readFileSync(path.join(SKILL_DIR, ...segments), 'utf8').replace(/\s+/g, ' ');
}

test('AC3: a session-id path segment under a home root is found and scored', (t) => {
  const root = makeDir(t, 'sdw-retro-discovery-');
  const home = path.join(root, 'home');
  const sessionId = 'abc12345';
  const transcript = path.join(home, 'projects', 'workspace', `session-${sessionId}`, 'messages.jsonl');
  writeFile(transcript, 'user: fixture message\nassistant: fixture reply\n');
  ageFile(transcript, 48);

  const output = parseResult(runFinder({
    SDW_FIXTURE_HOME: home,
    SDW_FIXTURE_SESSION_ID: sessionId
  }, ['--root', root], root));

  assert.equal(output.found, true);
  assert.equal(output.source, 'search-root');
  assert.equal(output.sessionId, sessionId);
  assert.equal(output.path, 'home/projects/workspace/session-abc12345/messages.jsonl');
  assert.equal(path.resolve(root, output.path), transcript);
  assert.equal(output.score, 90);
  assert.ok(output.entriesScanned > 0);
  assert.equal(output.roots.length, 1);
  assert.equal(output.roots[0].variable, 'SDW_FIXTURE_HOME');
  assert.equal(output.roots[0].path, home);
});

test('AC3: a file-valued variable resolves its transcript directly', (t) => {
  const root = makeDir(t, 'sdw-retro-file-');
  const transcript = path.join(root, 'transcripts', 'session.jsonl');
  writeFile(transcript, 'user: direct file fixture\n');

  const output = parseResult(runFinder({ SDW_FIXTURE_TRANSCRIPT_FILE: transcript }, [], root));

  assert.equal(output.found, true);
  assert.equal(output.source, 'env-file');
  assert.equal(output.sessionId, null);
  assert.equal(output.path, transcript);
  assert.equal(output.score, 30);
  assert.equal(output.entriesScanned, 0);
  assert.deepEqual(output.roots, []);
});

test('AC3: a directory value without a root-like variable name is ignored', (t) => {
  const root = makeDir(t, 'sdw-retro-ignored-');
  const container = path.join(root, 'store');
  writeFile(path.join(container, 'nested', 'transcript.jsonl'), 'user: should stay unseen\n');

  const output = parseResult(runFinder({ SDW_FIXTURE_STORE: container }, [], root));

  assert.equal(output.found, false);
  assert.equal(output.path, null);
  assert.equal(output.entriesScanned, 0);
  assert.deepEqual(output.roots, []);
});

test('AC3: without a session id a recent non-transcript extension is rejected', (t) => {
  const root = makeDir(t, 'sdw-retro-extension-');
  const home = path.join(root, 'home');
  writeFile(path.join(home, 'notes.txt'), 'user: not a transcript\n');

  const output = parseResult(runFinder({ SDW_FIXTURE_HOME: home }, [], root));

  assert.equal(output.found, false);
  assert.equal(output.path, null);
});

test('AC3: an operating-system root variable is skipped', (t) => {
  const root = makeDir(t, 'sdw-retro-os-');
  const system = path.join(root, 'system');
  const data = path.join(root, 'data');
  writeFile(path.join(system, 'session.v4.jsonl'), 'user: os fixture\n');
  writeFile(path.join(data, 'sessions', 'session-abc12345', 'transcript.jsonl'), 'user: data fixture\n');

  const output = parseResult(runFinder({
    SDW_FIXTURE_SYSTEM_ROOT: system,
    SDW_FIXTURE_DATA: data,
    SDW_FIXTURE_SESSION_ID: 'abc12345'
  }, ['--root', root], root));

  assert.equal(output.roots.length, 1);
  assert.equal(output.roots[0].variable, 'SDW_FIXTURE_DATA');
  assert.equal(output.found, true);
  assert.equal(output.path, 'data/sessions/session-abc12345/transcript.jsonl');
});

test('AC3/AC4: an empty root reports no candidate and still reports its bounds', (t) => {
  const root = makeDir(t, 'sdw-retro-empty-');
  const home = path.join(root, 'home');
  fs.mkdirSync(home, { recursive: true });

  const output = parseResult(runFinder({ SDW_FIXTURE_HOME: home }, [], root));

  assert.equal(output.found, false);
  assert.equal(output.path, null);
  assert.equal(output.sessionId, null);
  assert.equal(output.entriesScanned, 0);
  assert.equal(Number.isInteger(output.elapsedMs), true);
  assert.ok(output.elapsedMs >= 0);
  assert.equal(output.roots.length, 1);
});

test('AC4: --max-entries stops a tree of many files at the bound', (t) => {
  const root = makeDir(t, 'sdw-retro-bound-');
  const home = path.join(root, 'home');
  const nested = path.join(home, 'nested');
  fs.mkdirSync(nested, { recursive: true });
  for (let index = 0; index < 100; index += 1) {
    fs.writeFileSync(path.join(nested, `entry-${String(index).padStart(3, '0')}.bin`), 'x');
  }

  const output = parseResult(runFinder({ SDW_FIXTURE_HOME: home }, ['--max-entries', '3'], root));

  assert.equal(output.entriesScanned, 3);
  assert.equal(output.found, false);
  assert.equal(Number.isInteger(output.elapsedMs), true);
});

test('AC4: a per-root budget and the session-id rule reject a noisy-root decoy', (t) => {
  const root = makeDir(t, 'sdw-retro-budget-');
  const noisy = path.join(root, 'noisy');
  const store = path.join(root, 'store');
  const sessionId = 'feed1234';
  fs.mkdirSync(noisy, { recursive: true });
  for (let index = 0; index < 100; index += 1) {
    fs.writeFileSync(path.join(noisy, `decoy-${String(index).padStart(3, '0')}.txt`), 'user: decoy\n');
  }
  writeFile(path.join(noisy, 'newest.txt'), 'user: recent decoy\n');
  const match = path.join(store, 'sessions', `session-${sessionId}`, 'transcript.jsonl');
  writeFile(match, 'user: match\n');

  const output = parseResult(runFinder({
    SDW_FIXTURE_DATA: noisy,
    SDW_FIXTURE_DIR: store
  }, ['--root', root, '--max-entries', '40'], root));

  assert.equal(output.roots.length, 2);
  assert.equal(output.roots[0].variable, 'SDW_FIXTURE_DATA');
  assert.equal(output.found, true);
  assert.equal(output.path, 'store/sessions/session-feed1234/transcript.jsonl');
  assert.equal(path.resolve(root, output.path), match);
  assert.ok(output.entriesScanned > 0 && output.entriesScanned <= 30, `entriesScanned=${output.entriesScanned}`);
});

test('AC5: an unreadable root still exits 0 with one JSON object', (t) => {
  const root = makeDir(t, 'sdw-retro-unreadable-');
  const home = path.join(root, 'home');
  writeFile(path.join(home, 'nested', 'session.jsonl'), 'user: fixture\n');

  const output = parseResult(runFinder({ SDW_FIXTURE_HOME: home }, [], root, [
    "const fs = require('fs');",
    'const blocked = process.env.SDW_FIXTURE_HOME;',
    'const readdir = fs.readdirSync;',
    'fs.readdirSync = function (dir, options) {',
    '  if (dir === blocked) {',
    '    fs.rmSync(blocked, { recursive: true, force: true });',
    "    const error = new Error('root removed after resolution');",
    "    error.code = 'ENOENT';",
    '    throw error;',
    '  }',
    '  return readdir.call(fs, dir, options);',
    '};'
  ]));

  assert.equal(output.found, false);
  assert.equal(output.path, null);
  assert.equal(output.entriesScanned, 0);
  assert.equal(output.roots.length, 1);
});

test('AC5: an expired budget still exits 0 with one JSON object', (t) => {
  const root = makeDir(t, 'sdw-retro-timeout-');
  const home = path.join(root, 'home');
  writeFile(path.join(home, 'nested', 'session.jsonl'), 'user: fixture\n');

  const output = parseResult(runFinder({ SDW_FIXTURE_HOME: home }, ['--timeout-ms', '0'], root));

  assert.equal(output.found, false);
  assert.equal(output.path, null);
  assert.equal(output.entriesScanned, 0);
  assert.equal(output.roots.length, 1);
  assert.equal(Number.isInteger(output.elapsedMs), true);
});

test('AC7: finder output never contains a transcript line body and changes no file', async (t) => {
  const root = makeDir(t, 'sdw-retro-content-');
  const marker = 'TRANSCRIPT_LINE_SHOULD_NOT_LEAK_00049';
  const transcript = path.join(root, 'transcripts', 'session.jsonl');
  writeFile(transcript, `user: ${marker}\nassistant: another line\n`);
  const before = snapshotTree(root);

  const run = runFinder({ SDW_FIXTURE_TRANSCRIPT_FILE: transcript }, [], root);
  const output = parseResult(run);

  assert.equal(output.found, true);
  assert.equal(run.stdout.includes(marker), false);
  assert.equal(run.stderr.includes(marker), false);
  assert.deepEqual(snapshotTree(root), before);

  await t.test('00513 AC1: a newer scratch draft does not beat .system_generated/logs/transcript.jsonl', (subt) => {
    const r = makeDir(subt, 'sdw-retro-scratch-vs-transcript-');
    const home = path.join(r, 'home');
    const sessionId = 'abc12345';
    const brain = path.join(home, 'brain', `session-${sessionId}`);
    const realTranscript = path.join(brain, '.system_generated', 'logs', 'transcript.jsonl');
    const scratch = path.join(brain, 'scratch', 'issue-draft.md');
    writeFile(realTranscript, 'user: real transcript fixture\n');
    ageFile(realTranscript, 2);
    writeFile(scratch, 'user: scratch draft fixture\n');

    const res = parseResult(runFinder({
      SDW_FIXTURE_HOME: home,
      SDW_FIXTURE_SESSION_ID: sessionId
    }, ['--root', r], r));

    assert.equal(res.found, true);
    assert.equal(res.path, 'home/brain/session-abc12345/.system_generated/logs/transcript.jsonl');
    assert.equal(path.resolve(r, res.path), realTranscript);
  });

  await t.test('00513 AC2: only a scratch draft in the search root returns found: false', (subt) => {
    const r = makeDir(subt, 'sdw-retro-scratch-only-');
    const home = path.join(r, 'home');
    const sessionId = 'abc12345';
    writeFile(path.join(home, 'brain', `session-${sessionId}`, 'scratch', 'issue-draft.md'), 'user: scratch draft fixture\n');

    const res = parseResult(runFinder({
      SDW_FIXTURE_HOME: home,
      SDW_FIXTURE_SESSION_ID: sessionId
    }, ['--root', r], r));

    assert.equal(res.found, false);
    assert.equal(res.path, null);
  });

  await t.test('00580 AC1-AC5: Antigravity direct transcript_full.jsonl probe', async (subt) => {
    const sid = 'session-antigravity-00580-alpha';
    const marker = 'FIXTURE_TRANSCRIPT_BODY_00580';
    const buildDirectFixture = (ctx) => {
      const r = makeDir(ctx, 'sdw-retro-antigravity-direct-');
      const appData = path.join(r, 'antigravity-app-data');
      const tPath = path.join(appData, 'brain', sid, '.system_generated', 'logs', 'transcript_full.jsonl');
      writeFile(tPath, `user: ${marker}\nassistant: fixture reply\n`);
      return { root: r, appData, transcript: tPath, env: { ANTIGRAVITY_APP_DATA_DIR: appData, ANTIGRAVITY_CONVERSATION_ID: sid } };
    };
    const fallbackTranscript = (tPath) => {
      const fb = tPath.replace(/transcript_full\.jsonl$/, 'transcript.jsonl');
      writeFile(fb, 'user: fallback transcript fixture\n');
      return fb;
    };

    await subt.test('AC1: direct hit with >4000 unrelated files returns entriesScanned 0', (ct) => {
      const fx = buildDirectFixture(ct);
      for (let i = 0; i < 4100; i += 1) {
        fs.writeFileSync(path.join(fx.appData, `flood-${String(i).padStart(4, '0')}.txt`), 'user: flood\n');
      }
      const run = runFinder(fx.env, ['--root', fx.root], fx.root);
      const out = parseResult(run);
      assert.equal(out.found, true);
      assert.equal(out.source, 'antigravity-direct');
      assert.equal(out.entriesScanned, 0);
      assert.equal(out.sessionId, sid);
      assert.equal(out.score, 140);
      assert.equal(path.resolve(fx.root, out.path), fx.transcript);
      assert.equal(run.stdout.includes(marker), false);
    });

    await subt.test('AC2: absent direct transcript falls back to searchRoots', (ct) => {
      const fx = buildDirectFixture(ct);
      fs.rmSync(fx.transcript);
      const fb = fallbackTranscript(fx.transcript);
      const out = parseResult(runFinder(fx.env, ['--root', fx.root], fx.root));
      assert.equal(out.found, true);
      assert.equal(out.source, 'search-root');
      assert.ok(out.entriesScanned > 0);
      assert.equal(path.resolve(fx.root, out.path), fb);
    });

    await subt.test('AC2: directory or binary direct transcript falls back to searchRoots', (ct) => {
      const fxDir = buildDirectFixture(ct);
      fs.rmSync(fxDir.transcript);
      fs.mkdirSync(fxDir.transcript, { recursive: true });
      const fbDir = fallbackTranscript(fxDir.transcript);
      const outDir = parseResult(runFinder(fxDir.env, ['--root', fxDir.root], fxDir.root));
      assert.equal(outDir.found, true);
      assert.equal(outDir.source, 'search-root');
      assert.equal(path.resolve(fxDir.root, outDir.path), fbDir);

      const fxBin = buildDirectFixture(ct);
      fs.writeFileSync(fxBin.transcript, Buffer.from([0x00, 0x01, 0x02, 0x1f, 0xff]));
      const fbBin = fallbackTranscript(fxBin.transcript);
      const outBin = parseResult(runFinder(fxBin.env, ['--root', fxBin.root], fxBin.root));
      assert.equal(outBin.found, true);
      assert.equal(outBin.source, 'search-root');
      assert.equal(path.resolve(fxBin.root, outBin.path), fbBin);
    });

    await subt.test('AC3: missing ANTIGRAVITY_APP_DATA_DIR or sessionId skips direct probe', (ct) => {
      const r = makeDir(ct, 'sdw-retro-antigravity-missing-');
      const home = path.join(r, 'home');
      const tp = path.join(home, 'brain', sid, '.system_generated', 'logs', 'transcript_full.jsonl');
      writeFile(tp, 'user: home fixture\n');
      for (const env of [
        { SDW_FIXTURE_HOME: home, ANTIGRAVITY_CONVERSATION_ID: sid },
        { SDW_FIXTURE_HOME: home, ANTIGRAVITY_APP_DATA_DIR: '', ANTIGRAVITY_CONVERSATION_ID: sid }
      ]) {
        const out = parseResult(runFinder(env, ['--root', r], r));
        assert.equal(out.found, true);
        assert.equal(out.source, 'search-root');
      }
      const fx = buildDirectFixture(ct);
      for (const env of [
        { ANTIGRAVITY_APP_DATA_DIR: fx.appData },
        { ANTIGRAVITY_APP_DATA_DIR: fx.appData, ANTIGRAVITY_CONVERSATION_ID: '' }
      ]) {
        const out = parseResult(runFinder(env, ['--root', fx.root], fx.root));
        assert.equal(out.found, true);
        assert.equal(out.source, 'search-root');
        assert.equal(out.sessionId, null);
      }
    });

    await subt.test('AC4/AC5: read-only determinism and traversal rejection', (ct) => {
      const fx = buildDirectFixture(ct);
      const before = snapshotTree(fx.root);
      const first = parseResult(runFinder(fx.env, ['--root', fx.root], fx.root));
      const second = parseResult(runFinder(fx.env, ['--root', fx.root], fx.root));
      assert.equal(first.source, 'antigravity-direct');
      assert.deepEqual(first.path, second.path);
      assert.deepEqual(snapshotTree(fx.root), before);

      const travRoot = makeDir(ct, 'sdw-retro-antigravity-traversal-');
      const appData = path.join(travRoot, 'antigravity-app-data');
      fs.mkdirSync(path.join(appData, 'brain'), { recursive: true });
      writeFile(path.join(travRoot, 'canary-session', '.system_generated', 'logs', 'transcript_full.jsonl'), `user: ${marker}\n`);
      const travRun = runFinder({ ANTIGRAVITY_APP_DATA_DIR: appData, ANTIGRAVITY_CONVERSATION_ID: '../../canary-session' }, ['--root', travRoot], travRoot);
      const travOut = parseResult(travRun);
      assert.equal(travOut.found, false);
      assert.notEqual(travOut.source, 'antigravity-direct');
      assert.equal(travRun.stdout.includes(marker), false);
    });
  });

  await t.test('00606 AC1-AC3: Antigravity sqlite .db transcript ingestion', async (subt) => {
    let nodeSqlite = null;
    try {
      nodeSqlite = require('node:sqlite');
    } catch {
      nodeSqlite = null;
    }

    const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

    const makeRetroFixture = (ctx, suffix) => {
      const r = makeDir(ctx, `sdw-retro-sqlite-${suffix}-`);
      const slug = `00606-fixture-${suffix}`;
      const runId = `run-00606-${suffix}`;
      const artifactsDir = `.sdw/state/${slug}/${runId}`;
      fs.mkdirSync(path.join(r, artifactsDir), { recursive: true });
      const state = {
        orchestrator: 'sdw-run',
        runId,
        specSlug: slug,
        status: 'completed',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:01:00.000Z',
        artifactsDir,
        steps: {
          '1': { name: 'derivation', status: 'skipped', artifact: null },
          '2': { name: 'refinement', status: 'completed', artifact: null },
          '3': { name: 'dag_generation', status: 'completed', artifact: null },
          '4': { name: 'implementation', status: 'completed', artifact: null, tasks: {} },
          '5': { name: 'scoring', status: 'completed', artifact: null, output: { score: 9, minScore: 8, passed: true } },
          '6': { name: 'delivery_commit', status: 'completed', artifact: null },
          '7': { name: 'code_review', status: 'completed', artifact: null, output: { findings: [], blockingCount: 0 } },
          '8': { name: 'pr_preparation', status: 'completed', artifact: null }
        }
      };
      writeFile(path.join(r, '.sdw', 'state', `${slug}-${runId}.state.json`), JSON.stringify(state, null, 2));
      writeFile(path.join(r, '.sdw', 'config.json'), JSON.stringify({ retro: { enabled: false, transcripts: [] } }, null, 2));
      return { root: r, runId, slug };
    };

    const runRetro = (cwd, args, preloadLines = []) => {
      const nodeArgs = [];
      let preload = null;
      if (preloadLines.length > 0) {
        preload = path.join(os.tmpdir(), `sdw-retro-preload-${process.pid}-${crypto.randomUUID()}.cjs`);
        fs.writeFileSync(preload, ["'use strict';", ...preloadLines, ''].join('\n'), 'utf8');
        nodeArgs.push('--require', preload);
      }
      nodeArgs.push(RETRO, ...args);
      try {
        return spawnSync(process.execPath, nodeArgs, { cwd, encoding: 'utf8' });
      } finally {
        if (preload) fs.rmSync(preload, { force: true });
      }
    };

    const createSqliteTranscript = (dbFile, rows, { wal = false, keepOpen = false } = {}) => {
      fs.mkdirSync(path.dirname(dbFile), { recursive: true });
      const db = new nodeSqlite.DatabaseSync(dbFile);
      try {
        if (wal) db.exec('PRAGMA journal_mode = WAL;');
        db.exec('CREATE TABLE messages (id INTEGER PRIMARY KEY, role TEXT, content TEXT);');
        const insert = db.prepare('INSERT INTO messages (role, content) VALUES (?, ?);');
        for (const [role, content] of rows) {
          insert.run(role, content);
        }
      } finally {
        if (!keepOpen) db.close();
      }
      return db;
    };

    await subt.test('AC1/AC2: readable .db emits repeated_run_invocation without mutating .db or -wal or leaking bodies', (ct) => {
      if (!nodeSqlite) {
        ct.skip('node:sqlite unavailable in current Node runtime');
        return;
      }
      const fx = makeRetroFixture(ct, 'ac12');
      const marker = 'SQLITE_BODY_MARKER_00606';
      const dbRel = 'conversations/session-00606.db';
      const dbAbs = path.join(fx.root, dbRel);
      const writer = createSqliteTranscript(dbAbs, [
        ['user', `sdw-run run --spec 00606-target ${marker}`],
        ['assistant', `acknowledged step one ${marker}`],
        ['user', `sdw-run run --spec 00606-target ${marker}`]
      ], { wal: true, keepOpen: true });
      ct.after(() => { try { writer.close(); } catch { /* already closed */ } });
      const walAbs = `${dbAbs}-wal`;
      const beforeDb = sha256(dbAbs);
      assert.equal(fs.existsSync(walAbs), true, 'fixture must leave a live -wal while the writer is open');
      const beforeWal = sha256(walAbs);

      const run = runRetro(fx.root, ['run', '--run-id', fx.runId, '--transcript', dbRel, '--json']);
      assert.equal(run.status, 0, run.stderr);
      const report = JSON.parse(run.stdout);

      assert.deepEqual(report.signals.transcript_unreadable, []);
      assert.equal(report.transcripts.length, 1);
      assert.equal(report.transcripts[0].path, dbRel);
      assert.ok(report.transcripts[0].lines >= 3, `expected >= 3 extracted lines, got ${report.transcripts[0].lines}`);

      assert.equal(report.signals.repeated_run_invocation.length, 1);
      const finding = report.signals.repeated_run_invocation[0];
      assert.equal(finding.path, dbRel);
      assert.equal(finding.specification, '00606-target');
      assert.equal(finding.lines.length, 2);
      assert.ok(finding.lines.every((n) => Number.isInteger(n) && n >= 1));
      assert.ok(finding.lines[0] < finding.lines[1]);

      assert.equal(JSON.stringify(report).includes(marker), false, 'transcript body marker must not enter JSON report');
      assert.equal(JSON.stringify(report.signals.repeated_run_invocation).includes('sdw-run'), false);

      // Re-scan purity and zero mutation on .db (and -wal when present).
      const second = runRetro(fx.root, ['run', '--run-id', fx.runId, '--transcript', dbRel, '--json']);
      assert.equal(second.status, 0, second.stderr);
      assert.equal(sha256(dbAbs), beforeDb, '.db file bytes must be identical after scanning');
      assert.equal(fs.existsSync(walAbs), true, '-wal file must remain intact');
      assert.equal(sha256(walAbs), beforeWal, '-wal file bytes must be identical after scanning');
      writer.close();
    });

    await subt.test('AC3: corrupt .db exits 0 and records transcript_unreadable', (ct) => {
      const fx = makeRetroFixture(ct, 'corrupt');
      const dbRel = 'conversations/corrupt-00606.db';
      const dbAbs = path.join(fx.root, dbRel);
      fs.mkdirSync(path.dirname(dbAbs), { recursive: true });
      fs.writeFileSync(dbAbs, Buffer.concat([Buffer.from('SQLite format 3\0'), Buffer.from([0xde, 0xad, 0xbe, 0xef, 0x00, 0xff])]));

      const run = runRetro(fx.root, ['run', '--run-id', fx.runId, '--transcript', dbRel, '--json']);
      assert.equal(run.status, 0, run.stderr);
      const report = JSON.parse(run.stdout);
      assert.deepEqual(report.signals.transcript_unreadable, [{ path: dbRel, reason: 'not-text' }]);
      assert.deepEqual(report.signals.repeated_run_invocation, []);
    });

    await subt.test('AC3: missing .db exits 0 and records transcript_unreadable not-found', (ct) => {
      const fx = makeRetroFixture(ct, 'missing');
      const dbRel = 'conversations/missing-00606.db';

      const run = runRetro(fx.root, ['run', '--run-id', fx.runId, '--transcript', dbRel, '--json']);
      assert.equal(run.status, 0, run.stderr);
      const report = JSON.parse(run.stdout);
      assert.deepEqual(report.signals.transcript_unreadable, [{ path: dbRel, reason: 'not-found' }]);
      assert.deepEqual(report.signals.repeated_run_invocation, []);
    });

    await subt.test('AC3: valid .db when node:sqlite is unavailable exits 0 and records transcript_unreadable', (ct) => {
      if (!nodeSqlite) {
        ct.skip('node:sqlite unavailable in current Node runtime');
        return;
      }
      const fx = makeRetroFixture(ct, 'nosqlite');
      const dbRel = 'conversations/valid-no-sqlite-00606.db';
      const dbAbs = path.join(fx.root, dbRel);
      createSqliteTranscript(dbAbs, [
        ['user', 'sdw-run run --spec 00606-target'],
        ['assistant', 'ok'],
        ['user', 'sdw-run run --spec 00606-target']
      ]);

      const run = runRetro(fx.root, ['run', '--run-id', fx.runId, '--transcript', dbRel, '--json'], [
        "const Module = require('module');",
        'const origLoad = Module._load;',
        'Module._load = function (request, parent, isMain) {',
        "  if (request === 'node:sqlite') {",
        "    const err = new Error(\"No such built-in module: node:sqlite\");",
        "    err.code = 'ERR_UNKNOWN_BUILTIN_MODULE';",
        '    throw err;',
        '  }',
        '  return origLoad.call(this, request, parent, isMain);',
        '};'
      ]);
      assert.equal(run.status, 0, run.stderr);
      const report = JSON.parse(run.stdout);
      assert.deepEqual(report.signals.transcript_unreadable, [{ path: dbRel, reason: 'not-text' }]);
      assert.deepEqual(report.signals.repeated_run_invocation, []);
    });

    await subt.test('CR-001: invocations inside BLOB payload columns emit repeated_run_invocation', async (ct) => {
      if (!nodeSqlite) {
        ct.skip('node:sqlite unavailable in current Node runtime');
        return;
      }
      const fx = makeRetroFixture(ct, 'blob');
      const marker = 'BLOB_BODY_MARKER_00606';
      const dbRel = 'conversations/blob-00606.db';
      const dbAbs = path.join(fx.root, dbRel);
      fs.mkdirSync(path.dirname(dbAbs), { recursive: true });
      const db = new nodeSqlite.DatabaseSync(dbAbs);
      try {
        db.exec('CREATE TABLE steps (id TEXT PRIMARY KEY, step_payload BLOB, metadata BLOB, render_info BLOB);');
        db.exec('CREATE TABLE trajectory_metadata_blob (data BLOB);');
        const payload = (text) => Buffer.concat([
          Buffer.from([0x00, 0x1a, 0x08, 0xff]),
          Buffer.from(text, 'utf8'),
          Buffer.from([0x00, 0x07])
        ]);
        const insert = db.prepare('INSERT INTO steps (id, step_payload, metadata, render_info) VALUES (?, ?, ?, ?);');
        insert.run('step-1', payload(`sdw-run run --spec 00606-blob ${marker}`), payload('noise step one'), payload('render one'));
        insert.run('step-2', payload('intervening assistant text'), Buffer.from([0xde, 0xad, 0x00, 0x01]), payload('more noise'));
        insert.run('step-3', payload(`sdw-run run --spec 00606-blob ${marker}`), payload('noise step three'), payload('render three'));
        db.prepare('INSERT INTO trajectory_metadata_blob (data) VALUES (?);').run(payload('trajectory noise'));
      } finally {
        db.close();
      }

      const run = runRetro(fx.root, ['run', '--run-id', fx.runId, '--transcript', dbRel, '--json']);
      assert.equal(run.status, 0, run.stderr);
      const report = JSON.parse(run.stdout);
      assert.deepEqual(report.signals.transcript_unreadable, []);
      assert.equal(report.transcripts.length, 1);
      assert.ok(report.transcripts[0].lines >= 3, `expected >= 3 extracted lines, got ${report.transcripts[0].lines}`);
      assert.equal(report.signals.repeated_run_invocation.length, 1);
      assert.equal(report.signals.repeated_run_invocation[0].specification, '00606-blob');
      assert.equal(report.signals.repeated_run_invocation[0].lines.length, 2);
      assert.equal(JSON.stringify(report).includes(marker), false, 'BLOB transcript body must not enter JSON report');
    });

    await subt.test('CR-002: sqlite decoding iterates many rows and preserves the WITHOUT ROWID fallback', async (ct) => {
      if (!nodeSqlite) {
        ct.skip('node:sqlite unavailable in current Node runtime');
        return;
      }
      const fx = makeRetroFixture(ct, 'stream');
      const dbRel = 'conversations/stream-00606.db';
      const dbAbs = path.join(fx.root, dbRel);
      fs.mkdirSync(path.dirname(dbAbs), { recursive: true });
      const db = new nodeSqlite.DatabaseSync(dbAbs);
      try {
        db.exec('CREATE TABLE events (id TEXT PRIMARY KEY, body TEXT) WITHOUT ROWID;');
        const insert = db.prepare('INSERT INTO events (id, body) VALUES (?, ?);');
        for (let index = 0; index < 300; index += 1) {
          const body = index === 0 || index === 299
            ? 'sdw-run run --spec 00606-stream'
            : `filler row ${index}`;
          insert.run(`event-${String(index).padStart(3, '0')}`, body);
        }
      } finally {
        db.close();
      }

      const run = runRetro(fx.root, ['run', '--run-id', fx.runId, '--transcript', dbRel, '--json']);
      assert.equal(run.status, 0, run.stderr);
      const report = JSON.parse(run.stdout);
      assert.deepEqual(report.signals.transcript_unreadable, []);
      assert.ok(report.transcripts[0].lines >= 300, `expected >= 300 extracted lines, got ${report.transcripts[0].lines}`);
      assert.equal(report.signals.repeated_run_invocation.length, 1);
      assert.equal(report.signals.repeated_run_invocation[0].specification, '00606-stream');
    });

    await subt.test('CR-005: plain-text .db file routes by sqlite magic and decodes as text', async (ct) => {
      const fx = makeRetroFixture(ct, 'plaindb');
      const dbRel = 'conversations/plain-00606.db';
      writeFile(path.join(fx.root, dbRel), [
        'sdw-run run --spec 00606-plain',
        'assistant filler line',
        'sdw-run run --spec 00606-plain',
        ''
      ].join('\n'));

      const run = runRetro(fx.root, ['run', '--run-id', fx.runId, '--transcript', dbRel, '--json']);
      assert.equal(run.status, 0, run.stderr);
      const report = JSON.parse(run.stdout);
      assert.deepEqual(report.signals.transcript_unreadable, []);
      assert.equal(report.signals.repeated_run_invocation.length, 1);
      assert.equal(report.signals.repeated_run_invocation[0].specification, '00606-plain');
    });

    await subt.test('CR-003 finder: conversations/<id>.db resolves only when transcript_full.jsonl is absent', async (ct) => {
      const sid = 'session-00606-finder-alpha';
      const writeSqliteMagic = (file) => {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, Buffer.concat([
          Buffer.from('SQLite format 3\0', 'utf8'),
          Buffer.from([0x01, 0x02, 0x03, 0x04])
        ]));
        return file;
      };

      const r = makeDir(ct, 'sdw-retro-finder-db-');
      const appData = path.join(r, 'appdata');
      const dbAbs = writeSqliteMagic(path.join(appData, 'conversations', `${sid}.db`));
      let out = parseResult(runFinder(
        { ANTIGRAVITY_APP_DATA_DIR: appData, ANTIGRAVITY_CONVERSATION_ID: sid },
        ['--root', r],
        r
      ));
      assert.equal(out.found, true);
      assert.equal(out.source, 'antigravity-db');
      assert.equal(out.entriesScanned, 0);
      assert.equal(path.resolve(r, out.path), dbAbs);

      const jsonl = path.join(appData, 'brain', sid, '.system_generated', 'logs', 'transcript_full.jsonl');
      writeFile(jsonl, 'user: jsonl preferred fixture\n');
      out = parseResult(runFinder(
        { ANTIGRAVITY_APP_DATA_DIR: appData, ANTIGRAVITY_CONVERSATION_ID: sid },
        ['--root', r],
        r
      ));
      assert.equal(out.found, true);
      assert.equal(out.source, 'antigravity-direct');
      assert.equal(path.resolve(r, out.path), jsonl);

      const home = path.join(r, 'home');
      const homeDb = writeSqliteMagic(path.join(home, '.gemini', 'antigravity', 'conversations', `${sid}.db`));
      out = parseResult(runFinder(
        { HOME: home, ANTIGRAVITY_CONVERSATION_ID: sid },
        ['--root', r],
        r
      ));
      assert.equal(out.found, true);
      assert.equal(out.source, 'antigravity-db');
      assert.equal(path.resolve(r, out.path), homeDb);

      const plainAppData = path.join(r, 'appdata-plain');
      const plainDb = path.join(plainAppData, 'conversations', `${sid}.db`);
      fs.mkdirSync(path.dirname(plainDb), { recursive: true });
      fs.writeFileSync(plainDb, Buffer.from([0x00, 0x01, 0x02, 0x1f, 0xff]));
      out = parseResult(runFinder(
        { ANTIGRAVITY_APP_DATA_DIR: plainAppData, ANTIGRAVITY_CONVERSATION_ID: sid },
        ['--root', r],
        r
      ));
      assert.equal(out.source, null);
      assert.equal(out.found, false);

      const textAppData = path.join(r, 'appdata-text');
      const textDb = path.join(textAppData, 'conversations', `${sid}.db`);
      writeFile(textDb, 'user: not sqlite magic\n');
      out = parseResult(runFinder(
        { ANTIGRAVITY_APP_DATA_DIR: textAppData, ANTIGRAVITY_CONVERSATION_ID: sid },
        ['--root', r],
        r
      ));
      assert.notEqual(out.source, 'antigravity-db', 'plain-text .db must fail the sqlite-magic gate for the db probe');
    });

    await subt.test('CR-004 finder: symlinked conversations dir, db file, and jsonl file stay confined', async (ct) => {
      const sid = 'session-00606-symlink-alpha';
      const r = makeDir(ct, 'sdw-retro-finder-symlink-');
      const external = path.join(r, 'external');
      fs.mkdirSync(external, { recursive: true });
      fs.writeFileSync(path.join(external, `${sid}.db`), Buffer.concat([
        Buffer.from('SQLite format 3\0', 'utf8'),
        Buffer.from([0x01, 0x02, 0x03, 0x04])
      ]));
      writeFile(path.join(external, 'transcript_full.jsonl'), 'user: external jsonl fixture\n');

      const link = (target, linkPath, type) => {
        fs.mkdirSync(path.dirname(linkPath), { recursive: true });
        try {
          fs.symlinkSync(target, linkPath, type);
        } catch (error) {
          ct.skip(`symlink unavailable: ${error.message}`);
          return false;
        }
        return true;
      };

      const homeDirLink = path.join(r, 'home-dir-link');
      if (link(external, path.join(homeDirLink, '.gemini', 'antigravity', 'conversations'), 'dir')) {
        const out = parseResult(runFinder(
          { HOME: homeDirLink, ANTIGRAVITY_CONVERSATION_ID: sid },
          ['--root', r],
          r
        ));
        assert.equal(out.found, false);
        assert.notEqual(out.source, 'antigravity-db');
        assert.equal(out.path, null);
      }

      const homeFileLink = path.join(r, 'home-file-link');
      const realConversations = path.join(homeFileLink, '.gemini', 'antigravity', 'conversations');
      fs.mkdirSync(realConversations, { recursive: true });
      if (link(path.join(external, `${sid}.db`), path.join(realConversations, `${sid}.db`), 'file')) {
        const out = parseResult(runFinder(
          { HOME: homeFileLink, ANTIGRAVITY_CONVERSATION_ID: sid },
          ['--root', r],
          r
        ));
        assert.equal(out.found, false);
        assert.notEqual(out.source, 'antigravity-db');
        assert.equal(out.path, null);
      }

      const appData = path.join(r, 'appdata-jsonl-link');
      const logsDir = path.join(appData, 'brain', sid, '.system_generated', 'logs');
      fs.mkdirSync(logsDir, { recursive: true });
      if (link(path.join(external, 'transcript_full.jsonl'), path.join(logsDir, 'transcript_full.jsonl'), 'file')) {
        const out = parseResult(runFinder(
          { ANTIGRAVITY_APP_DATA_DIR: appData, ANTIGRAVITY_CONVERSATION_ID: sid },
          ['--root', r],
          r
        ));
        assert.equal(out.found, false);
        assert.notEqual(out.source, 'antigravity-direct');
        assert.equal(out.path, null);
      }

      const externalBrainSession = path.join(r, 'external-brain', sid);
      writeFile(path.join(externalBrainSession, '.system_generated', 'logs', 'transcript_full.jsonl'), 'user: external brain fixture\n');
      const appDataBrainLink = path.join(r, 'appdata-brain-link');
      fs.mkdirSync(path.join(appDataBrainLink, 'brain'), { recursive: true });
      if (link(externalBrainSession, path.join(appDataBrainLink, 'brain', sid), 'dir')) {
        const out = parseResult(runFinder(
          { ANTIGRAVITY_APP_DATA_DIR: appDataBrainLink, ANTIGRAVITY_CONVERSATION_ID: sid },
          ['--root', r],
          r
        ));
        assert.equal(out.found, false);
        assert.notEqual(out.source, 'antigravity-direct');
        assert.equal(out.path, null);
      }
    });

    await subt.test('CR-001 round2 finder: ancestor symlinks above the store dirs stay confined', async (ct) => {
      const sid = 'session-00606-ancestor-alpha';
      const r = makeDir(ct, 'sdw-retro-finder-ancestor-link-');
      const link = (target, linkPath, type) => {
        fs.mkdirSync(path.dirname(linkPath), { recursive: true });
        try {
          fs.symlinkSync(target, linkPath, type);
        } catch (error) {
          ct.skip(`symlink unavailable: ${error.message}`);
          return false;
        }
        return true;
      };
      const writeSqliteMagic = (file) => {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, Buffer.concat([
          Buffer.from('SQLite format 3\0', 'utf8'),
          Buffer.from([0x01, 0x02, 0x03, 0x04])
        ]));
        return file;
      };

      const externalBrain = path.join(r, 'external-brain-store');
      writeFile(path.join(externalBrain, sid, '.system_generated', 'logs', 'transcript_full.jsonl'), 'user: external ancestor brain fixture\n');
      const appDataBrainLink = path.join(r, 'appdata-brain-ancestor-link');
      fs.mkdirSync(appDataBrainLink, { recursive: true });
      if (link(externalBrain, path.join(appDataBrainLink, 'brain'), 'dir')) {
        const out = parseResult(runFinder(
          { ANTIGRAVITY_APP_DATA_DIR: appDataBrainLink, ANTIGRAVITY_CONVERSATION_ID: sid },
          ['--root', r],
          r
        ));
        assert.equal(out.found, false);
        assert.notEqual(out.source, 'antigravity-direct');
        assert.equal(out.path, null);
      }

      const externalAppData = path.join(r, 'external-antigravity-store');
      writeSqliteMagic(path.join(externalAppData, 'conversations', `${sid}.db`));
      const homeAntigravityLink = path.join(r, 'home-antigravity-ancestor-link');
      fs.mkdirSync(path.join(homeAntigravityLink, '.gemini'), { recursive: true });
      if (link(externalAppData, path.join(homeAntigravityLink, '.gemini', 'antigravity'), 'dir')) {
        const out = parseResult(runFinder(
          { HOME: homeAntigravityLink, ANTIGRAVITY_CONVERSATION_ID: sid },
          ['--root', r],
          r
        ));
        assert.equal(out.found, false);
        assert.notEqual(out.source, 'antigravity-db');
        assert.equal(out.path, null);
      }

      const externalGemini = path.join(r, 'external-gemini-store');
      writeSqliteMagic(path.join(externalGemini, 'antigravity', 'conversations', `${sid}.db`));
      const homeGeminiLink = path.join(r, 'home-gemini-ancestor-link');
      fs.mkdirSync(homeGeminiLink, { recursive: true });
      if (link(externalGemini, path.join(homeGeminiLink, '.gemini'), 'dir')) {
        const out = parseResult(runFinder(
          { HOME: homeGeminiLink, ANTIGRAVITY_CONVERSATION_ID: sid },
          ['--root', r],
          r
        ));
        assert.equal(out.found, false);
        assert.notEqual(out.source, 'antigravity-db');
        assert.equal(out.path, null);
      }

      const homeReal = path.join(r, 'home-real-ancestor');
      const realDb = writeSqliteMagic(path.join(homeReal, '.gemini', 'antigravity', 'conversations', `${sid}.db`));
      const realOut = parseResult(runFinder(
        { HOME: homeReal, ANTIGRAVITY_CONVERSATION_ID: sid },
        ['--root', r],
        r
      ));
      assert.equal(realOut.found, true);
      assert.equal(realOut.source, 'antigravity-db');
      assert.equal(path.resolve(r, realOut.path), realDb);
    });

    await subt.test('CR-002 round2: 200k-row sqlite tables decode without a spread RangeError', async (ct) => {
      if (!nodeSqlite) {
        ct.skip('node:sqlite unavailable in current Node runtime');
        return;
      }
      const fx = makeRetroFixture(ct, 'large');
      const dbRel = 'conversations/large-00606.db';
      const dbAbs = path.join(fx.root, dbRel);
      fs.mkdirSync(path.dirname(dbAbs), { recursive: true });
      const db = new nodeSqlite.DatabaseSync(dbAbs);
      try {
        db.exec('CREATE TABLE events (id TEXT, body TEXT);');
        db.exec('CREATE TABLE events_w (id TEXT PRIMARY KEY, body TEXT) WITHOUT ROWID;');
        const insertRowid = db.prepare('INSERT INTO events (id, body) VALUES (?, ?);');
        db.exec('BEGIN');
        try {
          for (let index = 0; index < 200000; index += 1) {
            const body = index === 0 || index === 199999
              ? 'sdw-run run --spec 00606-large'
              : `filler row ${index}`;
            insertRowid.run(`event-${index}`, body);
          }
          db.exec('COMMIT');
        } catch (error) {
          db.exec('ROLLBACK');
          throw error;
        }
        const insertWithoutRowid = db.prepare('INSERT INTO events_w (id, body) VALUES (?, ?);');
        db.exec('BEGIN');
        try {
          for (let index = 0; index < 200000; index += 1) {
            insertWithoutRowid.run(`event-w-${index}`, `filler row w ${index}`);
          }
          db.exec('COMMIT');
        } catch (error) {
          db.exec('ROLLBACK');
          throw error;
        }
      } finally {
        db.close();
      }

      const run = runRetro(fx.root, ['run', '--run-id', fx.runId, '--transcript', dbRel, '--json']);
      assert.equal(run.status, 0, run.stderr);
      const report = JSON.parse(run.stdout);
      assert.deepEqual(report.signals.transcript_unreadable, []);
      assert.ok(report.transcripts[0].lines >= 400000, `expected >= 400000 extracted lines, got ${report.transcripts[0].lines}`);
      assert.equal(report.signals.repeated_run_invocation.length, 1);
      assert.equal(report.signals.repeated_run_invocation[0].specification, '00606-large');
      assert.equal(report.signals.repeated_run_invocation[0].lines.length, 2);
    });
  });
});

test('AC6: the skill states both discovery branches and the host default', () => {
  for (const doc of [
    readSkillDoc('SKILL.md'),
    readSkillDoc('references', 'session_discovery.md'),
    readSkillDoc('references', 'retro_protocol.md')
  ]) {
    assert.match(doc, /found[^\n]{0,10}true/);
    assert.match(doc, /--transcript <path>/);
    assert.match(doc, /retro-session-\{runId\}\.md/);
    assert.match(doc, /--transcript <file> --transcript-mode captured/);
    assert.equal(/--transcript-mode host\b/.test(doc), false);
  }
});
