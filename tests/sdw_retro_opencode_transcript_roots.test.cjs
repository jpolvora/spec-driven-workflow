'use strict';

// Spec 00129 (issue 193): the sdw-retro transcript finder misses the current
// OpenCode session because its roots exclude the OpenCode data directory.
// These tests pin the fix contract: OpenCode data/state roots (XDG data home
// `opencode` paths) are first-class search roots ahead of generic
// environment-variable roots, a session transcript under them is returned
// with found/path/source/sessionId/score and no transcript content, and a
// no-match run returns the exact not-found fallback and writes nothing.
// The preload clears the environment the platform injects into the child,
// so only the fixture facts below reach the finder.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const FINDER = path.join(REPO_ROOT, 'skills', 'sdw-retro', 'scripts', 'find_session_transcript.cjs');
const SESSION_ID = 'ses_a1b2c3d4e5f60718293a4b5c';
const MARKER = 'SECRET_TRANSCRIPT_BODY_OPCODE_00129';

function makeDir(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function writeFile(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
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
        mtimeMs: stat.mtimeMs,
        sha256: child.isFile()
          ? crypto.createHash('sha256').update(fs.readFileSync(absolute)).digest('hex')
          : null
      });
      if (child.isDirectory()) walk(absolute);
    }
  };
  walk(root);
  return entries;
}

function runFinder(env, args = [], cwd = REPO_ROOT) {
  const preload = path.join(os.tmpdir(), `sdw-finder-env-${process.pid}-${crypto.randomUUID()}.cjs`);
  fs.writeFileSync(preload, [
    "'use strict';",
    'const supplied = JSON.parse(process.env.SDW_FINDER_ENV);',
    'for (const key of Object.keys(process.env)) delete process.env[key];',
    'Object.assign(process.env, supplied);',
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

function opencodeHostEnv(overrides = {}) {
  return {
    OPENCODE: '1',
    OPENCODE_RUN: '1',
    OPENCODE_SESSION_ID: SESSION_ID,
    AI_AGENT: 'opencode',
    ...overrides
  };
}

function buildXdgFixture(t) {
  const root = makeDir(t, 'sdw-retro-opencode-xdg-');
  const genericHome = path.join(root, 'home');
  const xdgData = path.join(root, 'xdg-data');
  const xdgState = path.join(root, 'xdg-state');
  const opencodeData = path.join(xdgData, 'opencode');
  const opencodeState = path.join(xdgState, 'opencode');
  fs.mkdirSync(path.join(genericHome, '.local', 'share', 'opencode'), { recursive: true });
  fs.mkdirSync(opencodeData, { recursive: true });
  fs.mkdirSync(opencodeState, { recursive: true });
  const env = opencodeHostEnv({
    HOME: genericHome,
    XDG_DATA_HOME: xdgData,
    XDG_STATE_HOME: xdgState
  });
  return { root, genericHome, xdgData, xdgState, opencodeData, opencodeState, env };
}

function buildHomeFixture(t) {
  const root = makeDir(t, 'sdw-retro-opencode-home-');
  const home = path.join(root, 'home');
  const transcript = path.join(home, '.local', 'share', 'opencode', 'projects', SESSION_ID, 'messages.jsonl');
  writeFile(transcript, `user: ${MARKER}\nassistant: fixture reply\n`);
  // Flood entries that sort ahead of `.local`: a bounded breadth-first scan
  // of the generic HOME root exhausts its budget on these before it ever
  // descends into `.local/share/opencode`, which is the live-session miss.
  for (let index = 0; index < 40; index += 1) {
    const dir = path.join(home, `.flood${String(index).padStart(2, '0')}`);
    for (let file = 0; file < 5; file += 1) {
      writeFile(path.join(dir, `flood-${file}.txt`), 'user: flood fixture\n');
    }
  }
  const env = opencodeHostEnv({ HOME: home });
  return { root, home, transcript, env };
}

test('AC1: OpenCode data and state roots precede generic environment roots', async (t) => {
  const fixture = buildXdgFixture(t);

  const output = parseResult(runFinder(fixture.env, [], fixture.root));

  assert.equal(output.found, false);
  assert.equal(output.sessionId, SESSION_ID);
  const rootPaths = output.roots.map((entry) => entry.path);
  const genericIndex = rootPaths.indexOf(fixture.genericHome);
  assert.ok(genericIndex >= 0, `generic HOME root reported, roots=${JSON.stringify(rootPaths)}`);
  const dataIndex = rootPaths.indexOf(fixture.opencodeData);
  const stateIndex = rootPaths.indexOf(fixture.opencodeState);
  assert.ok(dataIndex >= 0, `OpenCode data root ${fixture.opencodeData} reported, roots=${JSON.stringify(rootPaths)}`);
  assert.ok(stateIndex >= 0, `OpenCode state root ${fixture.opencodeState} reported, roots=${JSON.stringify(rootPaths)}`);
  assert.ok(dataIndex < genericIndex, `data root ahead of generic HOME root: data=${dataIndex} generic=${genericIndex}`);
  assert.ok(stateIndex < genericIndex, `state root ahead of generic HOME root: state=${stateIndex} generic=${genericIndex}`);

  await t.test('excludes FONTCONFIG_PATH, XDG_CACHE_HOME, and /etc/* roots while ordering OpenCode roots ahead of generic HOME', (st) => {
    const sub = buildXdgFixture(st);
    const xdgCache = path.join(sub.root, 'xdg-cache');
    const xdgConfig = path.join(sub.root, 'xdg-config');
    const fakeFontconfig = path.join(sub.root, 'fontconfig');
    fs.mkdirSync(xdgCache, { recursive: true });
    fs.mkdirSync(xdgConfig, { recursive: true });
    fs.mkdirSync(fakeFontconfig, { recursive: true });
    const fontconfigPath = fs.existsSync('/etc/fonts') ? '/etc/fonts' : fakeFontconfig;
    const etcConfigPath = fs.existsSync('/etc/ssl') ? '/etc/ssl' : null;
    const env = {
      ...sub.env,
      XDG_CACHE_HOME: xdgCache,
      XDG_CONFIG_HOME: xdgConfig,
      FONTCONFIG_PATH: fontconfigPath,
      FONTCONFIG_FILE_DIR: fakeFontconfig
    };
    if (etcConfigPath) env.CUSTOM_ETC_DIR = etcConfigPath;

    const result = parseResult(runFinder(env, [], sub.root));
    const vars = result.roots.map((entry) => entry.variable);
    const paths = result.roots.map((entry) => entry.path);

    assert.equal(vars.includes('FONTCONFIG_PATH'), false, `FONTCONFIG_PATH must be excluded, roots=${JSON.stringify(result.roots)}`);
    assert.equal(vars.includes('FONTCONFIG_FILE_DIR'), false, `FONTCONFIG* env var must be excluded, roots=${JSON.stringify(result.roots)}`);
    assert.equal(vars.includes('XDG_CACHE_HOME'), false, `XDG_CACHE_HOME must be excluded, roots=${JSON.stringify(result.roots)}`);
    assert.equal(paths.includes(xdgCache), false, `cache path must be excluded, roots=${JSON.stringify(result.roots)}`);
    assert.equal(paths.includes(fakeFontconfig), false, `fontconfig path must be excluded, roots=${JSON.stringify(result.roots)}`);
    assert.equal(
      paths.some((p) => p === '/etc' || p.startsWith('/etc/') || p === '/private/etc' || p.startsWith('/private/etc/')),
      false,
      `/etc/* and /private/etc/* paths must be excluded, roots=${JSON.stringify(result.roots)}`
    );

    const subDataIndex = paths.indexOf(sub.opencodeData);
    const subStateIndex = paths.indexOf(sub.opencodeState);
    const subHomeIndex = paths.indexOf(sub.genericHome);
    const subConfigIndex = paths.indexOf(xdgConfig);
    assert.ok(subDataIndex >= 0, `OpenCode data root included, roots=${JSON.stringify(paths)}`);
    assert.ok(subStateIndex >= 0, `OpenCode state root included, roots=${JSON.stringify(paths)}`);
    assert.ok(subHomeIndex >= 0, `generic HOME included, roots=${JSON.stringify(paths)}`);
    assert.ok(subDataIndex < subHomeIndex, `data root ahead of generic HOME: data=${subDataIndex} home=${subHomeIndex}`);
    assert.ok(subStateIndex < subHomeIndex, `state root ahead of generic HOME: state=${subStateIndex} home=${subHomeIndex}`);
    if (subConfigIndex >= 0) {
      assert.ok(subDataIndex < subConfigIndex, `data root ahead of XDG_CONFIG_HOME: data=${subDataIndex} config=${subConfigIndex}`);
      assert.ok(subStateIndex < subConfigIndex, `state root ahead of XDG_CONFIG_HOME: state=${subStateIndex} config=${subConfigIndex}`);
    }
  });

  await t.test('CR-001 regression: symlink roots resolving under /etc are excluded (direct, chain, and intermediate)', (st) => {
    if (process.platform === 'win32' || !fs.existsSync('/etc')) return;
    const sub = makeDir(st, 'sdw-retro-etc-symlink-');
    const good = path.join(sub, 'good-data');
    fs.mkdirSync(good, { recursive: true });

    const directLink = path.join(sub, 'etc-direct-link');
    fs.symlinkSync('/etc', directLink, 'dir');
    const chainLink = path.join(sub, 'etc-chain-link');
    fs.symlinkSync(directLink, chainLink, 'dir');
    const parentLink = path.join(sub, 'etc-parent-link');
    fs.symlinkSync('/etc', parentLink, 'dir');
    const intermediatePath = fs.existsSync('/etc/fonts')
      ? path.join(parentLink, 'fonts')
      : parentLink;

    const env = {
      CUSTOM_ETC_DIR: directLink,
      CHAIN_ETC_DIR: chainLink,
      INTERMEDIATE_ETC_DIR: intermediatePath,
      GOOD_DATA_DIR: good
    };

    const result = parseResult(runFinder(env, [], sub));
    const vars = result.roots.map((entry) => entry.variable);
    const paths = result.roots.map((entry) => entry.path);

    assert.equal(vars.includes('CUSTOM_ETC_DIR'), false, `direct /etc symlink root must be excluded, roots=${JSON.stringify(result.roots)}`);
    assert.equal(vars.includes('CHAIN_ETC_DIR'), false, `symlink-chain /etc root must be excluded, roots=${JSON.stringify(result.roots)}`);
    assert.equal(vars.includes('INTERMEDIATE_ETC_DIR'), false, `intermediate-symlink /etc root must be excluded, roots=${JSON.stringify(result.roots)}`);
    assert.equal(paths.includes(directLink), false, `direct /etc symlink path must be excluded, roots=${JSON.stringify(result.roots)}`);
    assert.ok(paths.includes(good), `control root must still be listed, roots=${JSON.stringify(result.roots)}`);
  });

  await t.test('CR-001 round-2 regression: canonicalization-out (/etc lexical, /private/etc realpath) roots are excluded in both forms', (st) => {
    if (process.platform === 'win32') return;
    if (!fs.existsSync('/etc') && !fs.existsSync('/private/etc')) return;
    const sub = makeDir(st, 'sdw-retro-etc-round2-');
    const good = path.join(sub, 'good-data');
    fs.mkdirSync(good, { recursive: true });

    const env = { GOOD_DATA_DIR: good };
    const excludedVars = [];
    const addEtcRoot = (variable, value) => { env[variable] = value; excludedVars.push(variable); };

    // Lexical /etc form: on darwin realpathSync('/etc') is '/private/etc', so
    // a realpath-only check admits it; the lexical form must also be checked.
    // Non-FONTCONFIG variable names keep the exclusion path-based.
    if (fs.existsSync('/etc')) addEtcRoot('CUSTOM_ETC_DIR', '/etc');
    if (fs.existsSync('/etc/fonts')) addEtcRoot('CUSTOM_ETC_FONTS_DIR', '/etc/fonts');

    // Canonical /private/etc form (darwin target of /etc): direct, subpath,
    // symlink, chain, and intermediate-component shapes.
    if (fs.existsSync('/private/etc')) {
      addEtcRoot('CUSTOM_PRIVATE_ETC_DIR', '/private/etc');
      if (fs.existsSync('/private/etc/fonts')) addEtcRoot('CUSTOM_PRIVATE_ETC_FONTS_DIR', '/private/etc/fonts');
      const privateLink = path.join(sub, 'private-etc-link');
      fs.symlinkSync('/private/etc', privateLink, 'dir');
      addEtcRoot('PRIVATE_ETC_LINK_DIR', privateLink);
      const privateChain = path.join(sub, 'private-etc-chain-link');
      fs.symlinkSync(privateLink, privateChain, 'dir');
      addEtcRoot('PRIVATE_ETC_CHAIN_DIR', privateChain);
      if (fs.existsSync('/private/etc/fonts')) addEtcRoot('PRIVATE_ETC_INTERMEDIATE_DIR', path.join(privateLink, 'fonts'));
    }

    // Symlink to /etc: on darwin its realpath canonicalizes out to
    // /private/etc; on Linux it resolves to /etc. Either form excludes it.
    if (fs.existsSync('/etc')) {
      const etcLink = path.join(sub, 'etc-link-round2');
      fs.symlinkSync('/etc', etcLink, 'dir');
      addEtcRoot('ETC_LINK_DIR', etcLink);
      const etcChain = path.join(sub, 'etc-chain-link-round2');
      fs.symlinkSync(etcLink, etcChain, 'dir');
      addEtcRoot('ETC_CHAIN_DIR', etcChain);
      if (fs.existsSync('/etc/fonts')) addEtcRoot('ETC_INTERMEDIATE_DIR', path.join(etcLink, 'fonts'));
    }

    const result = parseResult(runFinder(env, [], sub));
    const vars = result.roots.map((entry) => entry.variable);
    const paths = result.roots.map((entry) => entry.path);

    for (const variable of excludedVars) {
      assert.equal(vars.includes(variable), false, `${variable} must be excluded, roots=${JSON.stringify(result.roots)}`);
    }
    assert.equal(
      paths.some((p) => p === '/etc' || p === '/private/etc' || p.startsWith('/etc/') || p.startsWith('/private/etc/')),
      false,
      `/etc and /private/etc paths must be excluded, roots=${JSON.stringify(result.roots)}`
    );
    assert.ok(paths.includes(good), `control root must still be listed, roots=${JSON.stringify(result.roots)}`);
  });

  await t.test('CR-001 sibling sweep: symlink roots resolving into an OS tree or the filesystem root are excluded', (st) => {
    if (process.platform === 'win32') return;
    const sub = makeDir(st, 'sdw-retro-os-symlink-');
    const osRoot = path.join(sub, 'os-root');
    const osSub = path.join(osRoot, 'sub');
    fs.mkdirSync(osSub, { recursive: true });
    const good = path.join(sub, 'good-data');
    fs.mkdirSync(good, { recursive: true });

    const osLink = path.join(sub, 'os-link');
    fs.symlinkSync(osSub, osLink, 'dir');
    const fsRootLink = path.join(sub, 'fs-root-link');
    fs.symlinkSync('/', fsRootLink, 'dir');

    const env = {
      SYSTEMROOT: osRoot,
      CUSTOM_OS_DIR: osLink,
      CUSTOM_ROOT_DIR: fsRootLink,
      GOOD_DATA_DIR: good
    };

    const result = parseResult(runFinder(env, [], sub));
    const vars = result.roots.map((entry) => entry.variable);
    const paths = result.roots.map((entry) => entry.path);

    assert.equal(vars.includes('CUSTOM_OS_DIR'), false, `OS-tree symlink root must be excluded, roots=${JSON.stringify(result.roots)}`);
    assert.equal(vars.includes('CUSTOM_ROOT_DIR'), false, `filesystem-root symlink root must be excluded, roots=${JSON.stringify(result.roots)}`);
    assert.ok(paths.includes(good), `control root must still be listed, roots=${JSON.stringify(result.roots)}`);
  });
});

test('AC2: the current OpenCode session transcript under the data root is found without printing content', async (t) => {
  const fixture = buildHomeFixture(t);

  const run = runFinder(fixture.env, ['--root', fixture.root, '--max-entries', '60'], fixture.root);
  const output = parseResult(run);

  assert.equal(output.found, true);
  assert.equal(output.path, `home/.local/share/opencode/projects/${SESSION_ID}/messages.jsonl`);
  assert.equal(path.resolve(fixture.root, output.path), fixture.transcript);
  assert.equal(output.source, 'search-root');
  assert.equal(output.sessionId, SESSION_ID);
  assert.equal(output.score, 100);
  assert.equal(run.stdout.includes(MARKER), false);
  assert.equal(run.stderr.includes(MARKER), false);

  await t.test('finds active OpenCode session under prioritized data root alongside large HOME and noisy env roots within 4,000-entry budget', (st) => {
    const sub = buildXdgFixture(st);
    const xdgCache = path.join(sub.root, 'xdg-cache');
    const xdgConfig = path.join(sub.root, 'xdg-config');
    const fakeFontconfig = path.join(sub.root, 'fontconfig');
    const extraDir = path.join(sub.root, 'extra-root');
    fs.mkdirSync(xdgCache, { recursive: true });
    fs.mkdirSync(xdgConfig, { recursive: true });
    fs.mkdirSync(fakeFontconfig, { recursive: true });
    fs.mkdirSync(extraDir, { recursive: true });

    // Place 700 prior entries under opencodeData so the first root share
    // (ceil(4000 / 6) = 667) cannot reach the transcript. Pre-fix,
    // FONTCONFIG_PATH and XDG_CACHE_HOME filled the 6-root cap and pushed
    // the generic XDG_DATA_HOME root (whose recomputed share exceeds 700)
    // out of the cap; excluding them lets that root find the session.
    const historyDir = path.join(sub.opencodeData, 'history');
    for (let index = 0; index < 700; index += 1) {
      writeFile(path.join(historyDir, `old-${String(index).padStart(4, '0')}.txt`), 'old\n');
    }
    const transcript = path.join(sub.opencodeData, 'projects', SESSION_ID, 'messages.jsonl');
    writeFile(transcript, `user: ${MARKER}\nassistant: fixture reply\n`);

    // Large HOME directory that sorts ahead of any fallback session discovery.
    for (let index = 0; index < 40; index += 1) {
      const dir = path.join(sub.genericHome, `.flood${String(index).padStart(2, '0')}`);
      for (let file = 0; file < 10; file += 1) {
        writeFile(path.join(dir, `file-${file}.txt`), 'home flood\n');
      }
    }
    // Noisy cache root that must be excluded.
    for (let index = 0; index < 20; index += 1) {
      writeFile(path.join(xdgCache, `cache-${String(index).padStart(2, '0')}.txt`), 'cache flood\n');
    }

    const fontconfigPath = fs.existsSync('/etc/fonts') ? '/etc/fonts' : fakeFontconfig;
    const env = {
      ...sub.env,
      XDG_CACHE_HOME: xdgCache,
      XDG_CONFIG_HOME: xdgConfig,
      FONTCONFIG_PATH: fontconfigPath,
      EXTRA_APP_DIR: extraDir
    };

    const subRun = runFinder(env, ['--root', sub.root], sub.root);
    const result = parseResult(subRun);

    assert.equal(result.found, true, `expected active session hit within 4,000-entry budget, result=${JSON.stringify(result)}`);
    assert.equal(result.path, `xdg-data/opencode/projects/${SESSION_ID}/messages.jsonl`);
    assert.equal(path.resolve(sub.root, result.path), transcript);
    assert.equal(result.source, 'search-root');
    assert.equal(result.sessionId, SESSION_ID);
    assert.equal(result.score, 100);
    assert.ok(Number.isInteger(result.entriesScanned) && result.entriesScanned > 0 && result.entriesScanned <= 4000,
      `entriesScanned within 4,000-entry budget: ${result.entriesScanned}`);
    assert.ok(Number.isInteger(result.elapsedMs) && result.elapsedMs >= 0);
    assert.equal(subRun.stdout.includes(MARKER), false);
    assert.equal(subRun.stderr.includes(MARKER), false);
    const rootVars = result.roots.map((entry) => entry.variable);
    assert.equal(rootVars.includes('FONTCONFIG_PATH'), false);
    assert.equal(rootVars.includes('XDG_CACHE_HOME'), false);
  });
});

test('AC2: repeated finder invocations are idempotent and read-only', (t) => {
  const fixture = buildHomeFixture(t);
  const before = snapshotTree(fixture.root);
  const args = ['--root', fixture.root, '--max-entries', '60'];

  const first = parseResult(runFinder(fixture.env, args, fixture.root));
  const second = parseResult(runFinder(fixture.env, args, fixture.root));

  assert.equal(first.found, true);
  assert.equal(second.found, first.found);
  assert.equal(second.path, first.path);
  assert.equal(second.source, first.source);
  assert.equal(second.sessionId, first.sessionId);
  assert.equal(second.score, first.score);
  assert.equal(second.entriesScanned, first.entriesScanned);
  assert.deepEqual(snapshotTree(fixture.root), before);
});

test('AC3: no match returns the exact not-found fallback within bounds and writes no files', async (t) => {
  const fixture = buildXdgFixture(t);
  for (let index = 0; index < 20; index += 1) {
    writeFile(path.join(fixture.genericHome, `flood-${String(index).padStart(2, '0')}.txt`), 'user: flood fixture\n');
  }
  const legacy = path.join(fixture.root, '.sdw', 'state', 'retro-session-run-fixture.md');
  writeFile(legacy, 'captured fallback fixture\n');
  const before = snapshotTree(fixture.root);

  const output = parseResult(runFinder(fixture.env, [], fixture.root));

  assert.equal(output.found, false);
  assert.equal(output.path, null);
  assert.equal(output.source, null);
  assert.equal(output.score, 0);
  assert.equal(output.sessionId, SESSION_ID);
  assert.ok(Number.isInteger(output.entriesScanned) && output.entriesScanned >= 0);
  assert.ok(Number.isInteger(output.elapsedMs) && output.elapsedMs >= 0);
  const rootPaths = output.roots.map((entry) => entry.path);
  const dataIndex = rootPaths.indexOf(fixture.opencodeData);
  const genericIndex = rootPaths.indexOf(fixture.genericHome);
  assert.ok(dataIndex >= 0, `OpenCode data root reported on no-match, roots=${JSON.stringify(rootPaths)}`);
  assert.ok(dataIndex < genericIndex, `data root ahead of generic HOME root: data=${dataIndex} generic=${genericIndex}`);
  assert.deepEqual(snapshotTree(fixture.root), before);

  const bounded = parseResult(runFinder(fixture.env, ['--max-entries', '3'], fixture.root));
  assert.equal(bounded.found, false);
  assert.equal(bounded.path, null);
  assert.equal(bounded.source, null);
  assert.equal(bounded.score, 0);
  assert.equal(bounded.entriesScanned, 3);
  assert.ok(Number.isInteger(bounded.elapsedMs) && bounded.elapsedMs >= 0);
  assert.deepEqual(snapshotTree(fixture.root), before);

  await t.test('preserves 4,000-entry bound, no-content guarantee, and reports entriesScanned/elapsedMs when no match exists with noisy roots', (st) => {
    const sub = buildXdgFixture(st);
    const xdgCache = path.join(sub.root, 'xdg-cache');
    const fakeFontconfig = path.join(sub.root, 'fontconfig');
    fs.mkdirSync(xdgCache, { recursive: true });
    fs.mkdirSync(fakeFontconfig, { recursive: true });
    writeFile(path.join(sub.opencodeData, 'unrelated.jsonl'), `user: ${MARKER}\n`);
    const fontconfigPath = fs.existsSync('/etc/fonts') ? '/etc/fonts' : fakeFontconfig;
    const env = {
      ...sub.env,
      XDG_CACHE_HOME: xdgCache,
      FONTCONFIG_PATH: fontconfigPath
    };
    const subBefore = snapshotTree(sub.root);

    const subRun = runFinder(env, [], sub.root);
    const result = parseResult(subRun);

    assert.equal(result.found, false);
    assert.equal(result.path, null);
    assert.equal(result.source, null);
    assert.equal(result.score, 0);
    assert.equal(result.sessionId, SESSION_ID);
    assert.ok(Number.isInteger(result.entriesScanned) && result.entriesScanned >= 0 && result.entriesScanned <= 4000);
    assert.ok(Number.isInteger(result.elapsedMs) && result.elapsedMs >= 0);
    assert.equal(subRun.stdout.includes(MARKER), false);
    assert.equal(subRun.stderr.includes(MARKER), false);
    const rootVars = result.roots.map((entry) => entry.variable);
    assert.equal(rootVars.includes('FONTCONFIG_PATH'), false, `FONTCONFIG_PATH must be excluded on no-match, roots=${JSON.stringify(result.roots)}`);
    assert.equal(rootVars.includes('XDG_CACHE_HOME'), false, `XDG_CACHE_HOME must be excluded on no-match, roots=${JSON.stringify(result.roots)}`);
    assert.deepEqual(snapshotTree(sub.root), subBefore);
  });
});

test('consumer contract: sdw-retro Step 2 finds the session under the OpenCode root and reads every documented JSON key', (t) => {
  // Derived from the named consumer outside this spec's files: sdw-retro
  // Step 2 (skills/sdw-retro/references/session_discovery.md) parses the
  // documented JSON object and forwards `path` to `--transcript`.
  const fixture = buildHomeFixture(t);

  const output = parseResult(runFinder(fixture.env, ['--root', fixture.root, '--max-entries', '60'], fixture.root));

  const doc = fs.readFileSync(
    path.join(REPO_ROOT, 'skills', 'sdw-retro', 'references', 'session_discovery.md'),
    'utf8'
  );
  const block = doc.match(/prints one JSON object:\s*```json\s*([\s\S]*?)```/);
  assert.ok(block, 'session_discovery.md documents the finder JSON object');
  const documentedKeys = Object.keys(JSON.parse(block[1]));
  assert.ok(documentedKeys.length > 0);
  for (const key of documentedKeys) {
    assert.ok(
      Object.hasOwn(output, key),
      `consumer key "${key}" missing from finder output, keys=${JSON.stringify(Object.keys(output))}`
    );
  }

  assert.equal(output.found, true);
  assert.equal(output.path, `home/.local/share/opencode/projects/${SESSION_ID}/messages.jsonl`);
  assert.equal(path.resolve(fixture.root, output.path), fixture.transcript);
  assert.equal(output.source, 'search-root');
  assert.equal(output.sessionId, SESSION_ID);
});

test('documentation contract: session_discovery.md names the OpenCode host roots and their precedence', () => {
  // Regression for CR-001: the facts section claimed "no product-specific
  // layout" after the finder gained isOpenCodeHost/collectOpenCodeRoots, and
  // the candidate-roots list omitted the OpenCode data/state roots.
  const doc = fs.readFileSync(
    path.join(REPO_ROOT, 'skills', 'sdw-retro', 'references', 'session_discovery.md'),
    'utf8'
  );

  assert.match(doc, /no product-specific layout beyond the OpenCode host roots/);
  const openCodeIndex = doc.indexOf('**OpenCode host roots.**');
  const genericIndex = doc.indexOf('**Candidate roots.**');
  assert.ok(openCodeIndex >= 0, 'the facts list documents the OpenCode host roots');
  assert.ok(genericIndex >= 0, 'the facts list still documents generic candidate roots');
  assert.ok(openCodeIndex < genericIndex, 'OpenCode roots are listed ahead of generic candidate roots');

  for (const needle of [
    'OPENCODE_RUN',
    'OPENCODE_SESSION_ID',
    'AI_AGENT=opencode',
    'XDG_DATA_HOME/opencode',
    'XDG_STATE_HOME/opencode',
    '.local/share/opencode',
    '.local/state/opencode',
    'USERPROFILE',
    'searched before every environment-derived root'
  ]) {
    assert.ok(doc.includes(needle), `session_discovery.md names "${needle}"`);
  }

  for (const needle of ['FONTCONFIG*', '_CACHE', 'XDG_CACHE_HOME', '/etc']) {
    assert.ok(
      doc.slice(genericIndex).includes(needle),
      `candidate-roots description names the non-session exclusion "${needle}"`
    );
  }
});

test('AC1: Windows USERPROFILE home (no HOME, no XDG) still yields the OpenCode roots', (t) => {
  // Remote review on PR #198: native Windows PowerShell/cmd leaves HOME and
  // the XDG variables unset, so the fallback home must resolve from
  // USERPROFILE (then os.homedir()) instead of being dropped entirely.
  const root = makeDir(t, 'sdw-retro-opencode-userprofile-');
  const profile = path.join(root, 'profile');
  const transcript = path.join(profile, '.local', 'share', 'opencode', 'projects', SESSION_ID, 'messages.jsonl');
  writeFile(transcript, `user: ${MARKER}\nassistant: fixture reply\n`);
  const env = opencodeHostEnv({ USERPROFILE: profile });

  const output = parseResult(runFinder(env, ['--root', root, '--max-entries', '60'], root));

  assert.equal(output.found, true, `USERPROFILE fallback root must be searched, roots=${JSON.stringify(output.roots)}`);
  assert.equal(output.path, `profile/.local/share/opencode/projects/${SESSION_ID}/messages.jsonl`);
  assert.equal(path.resolve(root, output.path), transcript);
  assert.equal(output.sessionId, SESSION_ID);
  assert.equal(output.score, 100);
});

test('input rejection: a malformed --max-entries value exits non-zero with a descriptive message', (t) => {
  // Spec negative/failing scenario: malformed options must be rejected with a
  // descriptive error instead of silently falling back to the default bound.
  const fixture = buildXdgFixture(t);

  const run = runFinder(fixture.env, ['--max-entries', 'many'], fixture.root);

  assert.notEqual(run.status, 0, `expected a non-zero exit, stderr=${JSON.stringify(run.stderr)}`);
  assert.ok(run.stderr.trim().length > 0, 'the rejection is described on stderr');
  assert.match(run.stderr, /max-entries/, 'the message names the offending option');
});
