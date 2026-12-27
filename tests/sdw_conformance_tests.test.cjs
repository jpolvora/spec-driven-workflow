'use strict';

// Spec 00407 (AC1/AC2/AC8/AC9): the change-scoped spec conformance suite.
// - AC1: the configured product test command executes only top-level product
//   tests and never runs anything under tests/conformance/**.
// - AC2: conformance tests live under tests/conformance/{specSlug}/ and the
//   deterministic conformance CLI runs only the named spec's files, exiting
//   0 (pass), 1 (fail), or 2 (invalid/unreadable input).
// - AC8: CI product test execution (ci.yml, release.yml -> npm test) stays
//   free of tests/conformance/** and free of historical spec conformance
//   suites.
// - AC9: the inventory CLI emits existing spec-numbered test files as
//   migration candidates strictly read-only (no delete, move, or add).
// TDD RED against baseline: skills/sdw-run/scripts/conformance_tests.cjs does
// not exist yet, so every module/CLI assertion below fails for that reason.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync, spawnSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const MODULE_PATH = path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'conformance_tests.cjs');

let conformance = null;
let moduleLoadError = null;
try {
  conformance = require(MODULE_PATH);
} catch (err) {
  moduleLoadError = err;
}

function requireModule() {
  assert.ok(
    conformance,
    `conformance_tests.cjs must exist and expose the conformance API (TDD red: ${moduleLoadError && moduleLoadError.message})`
  );
  return conformance;
}

function cleanEnv() {
  const env = { ...process.env };
  // Nested node --test runs must not inherit an outer runner context.
  delete env.NODE_TEST_CONTEXT;
  return env;
}

function writeFixtureFile(root, rel, content) {
  const abs = path.join(root, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf8');
}

// Fixture with two spec conformance suites (spec-a passes, spec-b fails) plus
// a top-level product test, so "runs only that spec's files" is observable.
function makeConformanceFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-conf-fixture-'));
  writeFixtureFile(root, 'tests/product.test.cjs',
    "'use strict';\nconst test = require('node:test');\ntest('product-suite-marker', () => {});\n");
  writeFixtureFile(root, 'tests/conformance/spec-a/one.test.cjs',
    "'use strict';\nconst test = require('node:test');\ntest('spec-a-conformance-pass', () => {});\n");
  writeFixtureFile(root, 'tests/conformance/spec-a/two.test.cjs',
    "'use strict';\nconst test = require('node:test');\ntest('spec-a-conformance-second', () => {});\n");
  writeFixtureFile(root, 'tests/conformance/spec-b/fail.test.cjs',
    "'use strict';\nconst test = require('node:test');\ntest('spec-b-conformance-fail', () => { throw new Error('spec-b must not execute for --spec spec-a'); });\n");
  return root;
}

function runCli(root, args) {
  return spawnSync(process.execPath, [MODULE_PATH, ...args], {
    cwd: root,
    encoding: 'utf8',
    env: cleanEnv()
  });
}

function assertCliExists(res) {
  assert.ok(
    !/Cannot find module/.test(String(res.stderr || '')),
    `conformance CLI must exist and execute (TDD red: ${String(res.stderr).split('\n')[0]})`
  );
}

// ---------------------------------------------------------------------------
// AC2: module surface
// ---------------------------------------------------------------------------

test('00407 AC2: conformance module exposes CONFORMANCE_ROOT, conformanceDir, and isConformancePath', () => {
  const mod = requireModule();
  assert.strictEqual(mod.CONFORMANCE_ROOT, 'tests/conformance');
  assert.strictEqual(typeof mod.conformanceDir, 'function');
  assert.strictEqual(mod.conformanceDir('my-spec'), 'tests/conformance/my-spec');
  assert.strictEqual(typeof mod.isConformancePath, 'function');
  assert.strictEqual(mod.isConformancePath('tests/conformance/my-spec/a.test.cjs'), true);
  assert.strictEqual(mod.isConformancePath('tests/product.test.cjs'), false);
  assert.strictEqual(
    mod.isConformancePath('tests/conformance/../escape/a.test.cjs'),
    false,
    'a path traversing out of tests/conformance/ must fail closed, not classify as conformance'
  );
  assert.strictEqual(typeof mod.discoverConformanceTests, 'function');
  assert.strictEqual(typeof mod.resolveConformanceCommand, 'function');
});

// ---------------------------------------------------------------------------
// AC2: discovery returns only the named spec's files
// ---------------------------------------------------------------------------

test('00407 AC2: discovery returns only the named spec conformance files with / separators', () => {
  const mod = requireModule();
  const root = makeConformanceFixture();
  try {
    const patterns = ['tests/**', '**/*.test.*', '**/*.spec.*'];
    const specA = mod.discoverConformanceTests(root, 'spec-a', patterns);
    assert.deepStrictEqual(
      specA,
      ['tests/conformance/spec-a/one.test.cjs', 'tests/conformance/spec-a/two.test.cjs'],
      'spec-a discovery must list exactly its own files and no other spec or product test'
    );
    const specB = mod.discoverConformanceTests(root, 'spec-b', patterns);
    assert.deepStrictEqual(specB, ['tests/conformance/spec-b/fail.test.cjs']);
    for (const file of [...specA, ...specB]) {
      assert.ok(!file.includes('\\'), `discovery paths must be normalized to /: ${file}`);
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// AC2: deterministic command resolution
// ---------------------------------------------------------------------------

test('00407 AC2: resolveConformanceCommand substitutes quoted files and pins the default template', () => {
  const mod = requireModule();
  const files = ['tests/conformance/spec-a/one.test.cjs'];

  const explicit = mod.resolveConformanceCommand({ conformanceTestCommand: 'my-runner {files}' }, files);
  assert.strictEqual(typeof explicit, 'string');
  assert.ok(explicit.startsWith('my-runner '), `command must start with the configured template: ${explicit}`);
  assert.ok(!explicit.includes('{files}'), 'the {files} token must be substituted');
  const escaped = files[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  assert.match(explicit, new RegExp(`["']${escaped}["']`), 'substituted file paths must be quoted');

  const noToken = mod.resolveConformanceCommand({ conformanceTestCommand: 'runner-a' }, files);
  assert.strictEqual(noToken, 'runner-a', 'a template without {files} must run verbatim');

  const fallback = mod.resolveConformanceCommand({}, files);
  assert.ok(
    fallback.startsWith('node --test '),
    `an absent conformanceTestCommand must fall back to the default template, got: ${fallback}`
  );
  assert.ok(!fallback.includes('{files}'), 'the default template must also substitute {files}');
});

// ---------------------------------------------------------------------------
// AC2: CLI run exit codes 0 / 1 / 2
// ---------------------------------------------------------------------------

test('00407 AC2: run --spec exits 0 when only the named spec conformance tests pass', () => {
  const root = makeConformanceFixture();
  try {
    const res = runCli(root, ['run', '--spec', 'spec-a']);
    assert.strictEqual(res.status, 0, `expected exit 0, got ${res.status}; stderr: ${res.stderr}`);
    assertCliExists(res);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00407 AC2: run --spec exits 1 when the named spec conformance test fails', () => {
  const root = makeConformanceFixture();
  try {
    const res = runCli(root, ['run', '--spec', 'spec-b']);
    assert.strictEqual(res.status, 1, `expected exit 1, got ${res.status}; stdout: ${res.stdout}`);
    assertCliExists(res);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00407 AC2: run --spec fails closed with exit 2 on invalid or missing slugs', () => {
  const root = makeConformanceFixture();
  try {
    const traversal = runCli(root, ['run', '--spec', '../escape']);
    assert.strictEqual(traversal.status, 2, `a traversal slug must exit 2, got ${traversal.status}`);
    assertCliExists(traversal);
    const missing = runCli(root, ['run']);
    assert.strictEqual(missing.status, 2, `a missing --spec must exit 2, got ${missing.status}`);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// AC1: the configured product test command excludes tests/conformance/**
// ---------------------------------------------------------------------------

test('00407 AC1: the package.json product test command is top-level and free of tests/conformance', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'));
  assert.strictEqual(pkg.scripts.test, 'node --test tests/*.test.cjs');
  assert.ok(!pkg.scripts.test.includes('conformance'), 'the product test command must not reference tests/conformance');
});

test('00407 AC1: node --test tests/*.test.cjs does not execute a fixture under tests/conformance/', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-conf-product-'));
  try {
    const productMarker = path.join(root, 'product-ran.marker');
    const confMarker = path.join(root, 'conf-ran.marker');
    writeFixtureFile(root, 'tests/product.test.cjs',
      "'use strict';\nconst test = require('node:test');\nconst fs = require('fs');\n" +
      `test('product marker', () => { fs.writeFileSync(${JSON.stringify(productMarker)}, 'ran'); });\n`);
    writeFixtureFile(root, 'tests/conformance/spec-a/conf.test.cjs',
      "'use strict';\nconst test = require('node:test');\nconst fs = require('fs');\n" +
      `test('conformance marker', () => { fs.writeFileSync(${JSON.stringify(confMarker)}, 'ran'); throw new Error('conformance must not run under the product command'); });\n`);
    execSync('node --test tests/*.test.cjs', { cwd: root, stdio: 'pipe', env: cleanEnv() });
    assert.ok(fs.existsSync(productMarker), 'the product test must execute');
    assert.ok(!fs.existsSync(confMarker), 'the conformance fixture must not execute under the product test command');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// AC8: CI product test execution stays free of tests/conformance/**
// ---------------------------------------------------------------------------

test('00407 AC8: CI and release workflows execute only the product npm test command', () => {
  for (const rel of ['.github/workflows/ci.yml', '.github/workflows/release.yml']) {
    const content = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
    assert.match(
      content,
      /run:\s*npm test\b/,
      `${rel} must run the product test command "npm test"`
    );
    assert.ok(
      !/conformance/i.test(content),
      `${rel} must not reference conformance execution (AC8): CI product test execution stays free of tests/conformance/**`
    );
    assert.ok(
      !content.includes('tests/conformance'),
      `${rel} must not invoke tests/conformance/**`
    );
  }
});

test('00407 AC8: the CI product command executes zero tests from historical spec conformance suites', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'));
  // Pin the exact command CI runs through `npm test`.
  assert.strictEqual(pkg.scripts.test, 'node --test tests/*.test.cjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-conf-ci-'));
  try {
    const productMarker = path.join(root, 'product-ran.marker');
    const histMarker152 = path.join(root, 'hist-00152-ran.marker');
    const histMarker161 = path.join(root, 'hist-00161-ran.marker');
    writeFixtureFile(root, 'tests/product.test.cjs',
      "'use strict';\nconst test = require('node:test');\nconst fs = require('fs');\n" +
      `test('product marker', () => { fs.writeFileSync(${JSON.stringify(productMarker)}, 'ran'); });\n`);
    // Historical spec conformance suites: spec-numbered files under nested
    // tests/conformance/{slug}/ directories, as CI would see them if any
    // delivered spec left suites behind.
    writeFixtureFile(root, 'tests/conformance/00152-review-fix/sdw_00152_hist.test.cjs',
      "'use strict';\nconst test = require('node:test');\nconst fs = require('fs');\n" +
      `test('historical 00152 conformance', () => { fs.writeFileSync(${JSON.stringify(histMarker152)}, 'ran'); throw new Error('historical conformance suite must never run in CI product execution'); });\n`);
    writeFixtureFile(root, 'tests/conformance/00161-parallel-dag/sdw_00161_hist.test.cjs',
      "'use strict';\nconst test = require('node:test');\nconst fs = require('fs');\n" +
      `test('historical 00161 conformance', () => { fs.writeFileSync(${JSON.stringify(histMarker161)}, 'ran'); throw new Error('historical conformance suite must never run in CI product execution'); });\n`);
    // Execute exactly the script string CI reaches through `npm test`.
    execSync(pkg.scripts.test, { cwd: root, stdio: 'pipe', env: cleanEnv() });
    assert.strictEqual(fs.existsSync(productMarker), true, 'the product test must execute');
    assert.strictEqual(fs.existsSync(histMarker152), false, 'the historical 00152 conformance suite must not execute');
    assert.strictEqual(fs.existsSync(histMarker161), false, 'the historical 00161 conformance suite must not execute');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// AC9: read-only inventory of spec-numbered migration candidates
// ---------------------------------------------------------------------------

// Content-and-path snapshot: any delete, move, or edit changes the digest list.
function snapshotTree(root) {
  const out = [];
  const walk = (dir) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true })
      .sort((a, b) => String(a.name).localeCompare(String(b.name)));
    for (const entry of entries) {
      const abs = path.join(dir, entry.name);
      const rel = path.relative(root, abs).split(path.sep).join('/');
      if (entry.isDirectory()) {
        out.push(`${rel}/`);
        walk(abs);
      } else if (entry.isFile()) {
        const digest = crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex');
        out.push(`${rel}:${digest}`);
      } else {
        out.push(`${rel}:non-regular`);
      }
    }
  };
  walk(root);
  return out;
}

test('00407 AC9: inventory emits spec-numbered migration candidates and deletes or moves nothing', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-conf-inventory-'));
  try {
    writeFixtureFile(root, 'tests/sdw_00161_widget.test.cjs',
      "'use strict';\nconst test = require('node:test');\ntest('widget', () => {});\n");
    writeFixtureFile(root, 'tests/mentions_ref.test.cjs',
      "'use strict';\n// migration candidate: references spec 00042\nconst test = require('node:test');\ntest('ref', () => {});\n");
    writeFixtureFile(root, 'tests/plain.test.cjs',
      "'use strict';\nconst test = require('node:test');\ntest('plain', () => {});\n");
    const before = snapshotTree(root);

    const res = runCli(root, ['inventory']);
    assertCliExists(res);
    assert.strictEqual(res.status, 0, `inventory must exit 0, got ${res.status}; stderr: ${res.stderr}`);

    const parsed = JSON.parse(res.stdout);
    // Exact expected output: spec-numbered name wins, explicit reference is
    // detected from content, and the plain test is never a candidate.
    assert.deepStrictEqual(
      parsed.candidates,
      [
        { file: 'tests/mentions_ref.test.cjs', reason: 'explicit-spec-reference' },
        { file: 'tests/sdw_00161_widget.test.cjs', reason: 'spec-numbered-name' }
      ],
      'inventory must emit exactly the migration candidates with their exact reasons'
    );
    assert.strictEqual(
      parsed.candidates.some((c) => c.file === 'tests/plain.test.cjs'),
      false,
      'a test without a spec number or spec reference must not be a candidate'
    );
    assert.deepStrictEqual(
      snapshotTree(root),
      before,
      'inventory must be strictly read-only: no test deleted, moved, added, or edited'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00407 AC9: inventory lists the repository\'s existing legacy candidate tests without changing tests/', () => {
  const testsDir = path.join(REPO_ROOT, 'tests');
  const before = snapshotTree(testsDir);
  try {
    const res = runCli(REPO_ROOT, ['inventory', '--root', REPO_ROOT]);
    assertCliExists(res);
    assert.strictEqual(res.status, 0, `inventory must exit 0, got ${res.status}; stderr: ${res.stderr}`);

    const parsed = JSON.parse(res.stdout);
    assert.ok(
      Array.isArray(parsed.candidates) && parsed.candidates.length > 0,
      'the repository inventory must name migration candidates'
    );
    // Exact fallback: a known legacy candidate file is inventoried with its
    // exact reason. The pre-00407 spec-numbered files were retired by spec
    // 00446, so the surviving candidates carry explicit-spec-reference.
    const knownFile = 'tests/sdw_auto_cleanup_feature_branches.test.cjs';
    const known = parsed.candidates.find((c) => c.file === knownFile);
    assert.deepStrictEqual(
      known,
      { file: knownFile, reason: 'explicit-spec-reference' },
      `the known candidate test must be inventoried with reason explicit-spec-reference, got: ${JSON.stringify(known)}`
    );
    for (const candidate of parsed.candidates) {
      assert.ok(
        !candidate.file.startsWith('tests/conformance/'),
        `the inventory lists existing product tests only, got: ${candidate.file}`
      );
      assert.ok(
        fs.existsSync(path.join(REPO_ROOT, candidate.file)),
        `a candidate must name an existing file (nothing moved or deleted): ${candidate.file}`
      );
    }
    assert.deepStrictEqual(
      snapshotTree(testsDir),
      before,
      'inventory must not delete or move any existing test in tests/'
    );
  } finally {
    // read-only: nothing to clean up
  }
});

// ---------------------------------------------------------------------------
// 00418 AC1/AC2: symlinks fail closed with exit 2 instead of silently skipping
// ---------------------------------------------------------------------------

test('00418 AC1: escaping file symlink fails closed with exit 2 and executes zero files', () => {
  const root = makeConformanceFixture();
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-conf-outside-'));
  try {
    const marker = path.join(outside, 'evil-ran.marker');
    writeFixtureFile(outside, 'evil.test.cjs',
      "'use strict';\nconst test = require('node:test');\nconst fs = require('fs');\n" +
      `test('evil escaping symlink target', () => { fs.writeFileSync(${JSON.stringify(marker)}, 'ran'); });\n`);
    writeFixtureFile(root, 'tests/conformance/spec-sym/ok.test.cjs',
      "'use strict';\nconst test = require('node:test');\ntest('ok inside spec', () => {});\n");
    fs.symlinkSync(
      path.join(outside, 'evil.test.cjs'),
      path.join(root, 'tests', 'conformance', 'spec-sym', 'link.test.cjs')
    );
    const res = runCli(root, ['run', '--spec', 'spec-sym']);
    assertCliExists(res);
    assert.strictEqual(res.status, 2, `escaping file symlink must exit 2, got ${res.status}; stdout: ${res.stdout} stderr: ${res.stderr}`);
    assert.match(res.stderr, /symlink/);
    assert.ok(!fs.existsSync(marker), 'the escaping symlink target must never execute');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});

test('00418 AC1: escaping directory symlink fails closed with exit 2 and executes zero files', () => {
  const root = makeConformanceFixture();
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-conf-outside-dir-'));
  try {
    const marker = path.join(outside, 'evil-dir-ran.marker');
    writeFixtureFile(outside, 'evil.test.cjs',
      "'use strict';\nconst test = require('node:test');\nconst fs = require('fs');\n" +
      `test('evil escaping directory target', () => { fs.writeFileSync(${JSON.stringify(marker)}, 'ran'); });\n`);
    writeFixtureFile(root, 'tests/conformance/spec-sym/ok.test.cjs',
      "'use strict';\nconst test = require('node:test');\ntest('ok inside spec', () => {});\n");
    fs.symlinkSync(
      outside,
      path.join(root, 'tests', 'conformance', 'spec-sym', 'sub')
    );
    const res = runCli(root, ['run', '--spec', 'spec-sym']);
    assertCliExists(res);
    assert.strictEqual(res.status, 2, `escaping directory symlink must exit 2, got ${res.status}; stdout: ${res.stdout} stderr: ${res.stderr}`);
    assert.match(res.stderr, /symlink/);
    assert.ok(!fs.existsSync(marker), 'files reachable through the escaping directory symlink must never execute');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});

test('00423 AC1: symlinked tests/conformance root escaping project fails closed with exit 2 and executes zero files', () => {
  const root = makeConformanceFixture();
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-conf-outside-root-'));
  try {
    const marker = path.join(outside, 'evil-root-ran.marker');
    writeFixtureFile(outside, 'conformance/spec-link/outer.test.cjs',
      "'use strict';\nconst test = require('node:test');\nconst fs = require('fs');\n" +
      `test('evil escaping conformance root target', () => { fs.writeFileSync(${JSON.stringify(marker)}, 'ran'); });\n`);
    fs.rmSync(path.join(root, 'tests', 'conformance'), { recursive: true, force: true });
    fs.symlinkSync(
      path.join(outside, 'conformance'),
      path.join(root, 'tests', 'conformance')
    );
    const res = runCli(root, ['run', '--spec', 'spec-link']);
    assertCliExists(res);
    assert.strictEqual(res.status, 2, `escaping conformance root symlink must exit 2, got ${res.status}; stdout: ${res.stdout} stderr: ${res.stderr}`);
    assert.match(res.stderr, /symlink/);
    assert.ok(!fs.existsSync(marker), 'files under the escaping conformance root must never execute');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});

test('00423 AC2: symlinked tests/conformance/{specSlug} directory escaping project fails closed with exit 2 and executes zero files', () => {
  const root = makeConformanceFixture();
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-conf-outside-spec-'));
  try {
    const marker = path.join(outside, 'evil-spec-ran.marker');
    writeFixtureFile(outside, 'spec-link/outer.test.cjs',
      "'use strict';\nconst test = require('node:test');\nconst fs = require('fs');\n" +
      `test('evil escaping spec directory target', () => { fs.writeFileSync(${JSON.stringify(marker)}, 'ran'); });\n`);
    fs.symlinkSync(
      path.join(outside, 'spec-link'),
      path.join(root, 'tests', 'conformance', 'spec-link')
    );
    const res = runCli(root, ['run', '--spec', 'spec-link']);
    assertCliExists(res);
    assert.strictEqual(res.status, 2, `escaping spec directory symlink must exit 2, got ${res.status}; stdout: ${res.stdout} stderr: ${res.stderr}`);
    assert.match(res.stderr, /symlink/);
    assert.ok(!fs.existsSync(marker), 'files under the escaping spec directory must never execute');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});

test('00418 AC2: broken symlink fails closed with exit 2 instead of no-conformance-tests', () => {
  const root = makeConformanceFixture();
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-conf-broken-'));
  try {
    writeFixtureFile(root, 'tests/conformance/spec-sym/ok.test.cjs',
      "'use strict';\nconst test = require('node:test');\ntest('ok inside spec', () => {});\n");
    fs.symlinkSync(
      path.join(outside, 'missing.test.cjs'),
      path.join(root, 'tests', 'conformance', 'spec-sym', 'link.test.cjs')
    );
    const res = runCli(root, ['run', '--spec', 'spec-sym']);
    assertCliExists(res);
    assert.strictEqual(res.status, 2, `broken symlink must exit 2, got ${res.status}; stdout: ${res.stdout} stderr: ${res.stderr}`);
    assert.match(res.stderr, /symlink/);
    assert.ok(!String(res.stdout).includes('no-conformance-tests'), 'broken symlink must not be silently skipped as no-conformance-tests');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00434 AC1/AC8: deterministic test-corpus classification audit
// ---------------------------------------------------------------------------

function makeAuditFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-conf-audit-'));
  writeFixtureFile(root, 'tests/zeta.test.cjs',
    "'use strict';\nconst test = require('node:test');\ntest('zeta second', () => {});\ntest('zeta first', () => {});\n");
  writeFixtureFile(root, 'tests/sdw_00099_legacy.test.cjs',
    "'use strict';\nconst test = require('node:test');\ntest('legacy fragment', () => {});\n");
  writeFixtureFile(root, 'tests/alpha.test.cjs',
    "'use strict';\nconst test = require('node:test');\ntest(someName, () => {});\n");
  return root;
}

test('00434 AC1: extractTestCases names quoted cases and falls back to test#index', () => {
  const mod = requireModule();
  const cases = mod.extractTestCases(
    "test('one', () => {});\ntest(dynamicName, () => {});\nconst x = \"test('in string')\";\n"
  );
  assert.deepStrictEqual(cases.map((c) => c.name), ['one', 'test#2']);
  assert.deepStrictEqual(cases.map((c) => c.index), [1, 2]);
});

// ---------------------------------------------------------------------------
// 00449 AC1/AC2/AC3: extraction ignores regex .test() calls and
// string/comment text, keeps real declarations and the dynamic fallback
// ---------------------------------------------------------------------------

test('00449 AC1/NS1: regex .test() method calls add no test case', () => {
  const mod = requireModule();
  const cases = mod.extractTestCases([
    'const ok = /regex/.test(value);',
    "test('real one', () => { const again = /x/.test(value); });"
  ].join('\n'));
  assert.deepStrictEqual(cases, [{ name: 'real one', index: 1 }]);
  // Spec 00466 AC1/NS1: regex literals in statement position after `)` or
  // `}` are skipped, so their fake-test text adds no case.
  assert.deepStrictEqual(
    mod.extractTestCases("if (ok) /test('fake')/.test(x);"),
    []
  );
  assert.deepStrictEqual(
    mod.extractTestCases("function f(){} /test('fake')/.test(x);"),
    []
  );
  assert.deepStrictEqual(
    mod.extractTestCases("for await (const x of y) /test('fake')/.test(x);"),
    []
  );
  assert.deepStrictEqual(
    mod.extractTestCases("for /* c */ await (const x of y) /test('fake')/.test(x);"),
    []
  );
  assert.deepStrictEqual(
    mod.extractTestCases("try {} catch {} /test('fake')/.test(x);"),
    []
  );
  assert.deepStrictEqual(
    mod.extractTestCases("class Foo {} /test('fake')/.test(x);"),
    []
  );
  assert.deepStrictEqual(
    mod.extractTestCases("class Foo extends Bar { static {} /test('fake')/.test(x); } /test('fake2')/.test(x);"),
    []
  );
  assert.deepStrictEqual(
    mod.extractTestCases("label: {} /test('fake')/.test(x);"),
    []
  );
});

test('00449 AC1/NS2: test() text in strings and comments adds no test case', () => {
  const mod = requireModule();
  const cases = mod.extractTestCases([
    'const a = "test(\'double fake\')";',
    "const b = 'test(\"single fake\")';",
    "// test('commented fake')",
    "/* test('block fake') */",
    "test('real two', () => {});"
  ].join('\n'));
  assert.deepStrictEqual(cases, [{ name: 'real two', index: 1 }]);
});

test('00449 AC2/NS3: real single, double, and template declarations extract once with stable indexes', () => {
  const mod = requireModule();
  const cases = mod.extractTestCases([
    "test('single', () => {});",
    'test("double", () => {});',
    'test(`template`, () => {});',
    'test(dynamicName, () => {});',
    "test ('spaced', () => {});",
    // Spec 00466 AC2/NS2: comment trivia between the callee and `(`.
    "test /* hi */ ('real', () => {});"
  ].join('\n'));
  assert.deepStrictEqual(
    cases.map((c) => c.name),
    ['single', 'double', 'template', 'test#4', 'spaced', 'real']
  );
  assert.deepStrictEqual(cases.map((c) => c.index), [1, 2, 3, 4, 5, 6]);
  // Spec 00466 AC3/NS3: a division slash is not a regex opener, so a real
  // declaration after a division expression still extracts.
  assert.deepStrictEqual(
    mod.extractTestCases("const q = (10) / 2; test('after division', () => {});"),
    [{ name: 'after division', index: 1 }]
  );
  assert.deepStrictEqual(
    mod.extractTestCases("const r = value / other; test('after ident division', () => {});"),
    [{ name: 'after ident division', index: 1 }]
  );
  // Spec 00467 AC1/NS1: interpolated template-literal name falls back to test#1.
  assert.deepStrictEqual(
    mod.extractTestCases('test(`dyn-${s}`, () => {});'),
    [{ name: 'test#1', index: 1 }]
  );
  // Spec 00467 AC2/NS2: static template-literal name keeps its parsed name.
  assert.deepStrictEqual(
    mod.extractTestCases('test(`static`, () => {});'),
    [{ name: 'static', index: 1 }]
  );
  // Spec 00467 AC3/NS3: escaped interpolation marker keeps parsed literal name.
  assert.deepStrictEqual(
    mod.extractTestCases('test(`a-\\${b}`, () => {});'),
    [{ name: 'a-${b}', index: 1 }]
  );
});

test('00449 AC3/NS4: repository corpus audit stays within the Node runner ceiling with no phantom fallback cases', () => {
  const mod = requireModule();
  const report = mod.buildTestCorpusAudit(REPO_ROOT);
  assert.ok(
    report.summary.testCallCount <= 3235,
    `corpus audit must not exceed the Node runner count of 3235, got ${report.summary.testCallCount}`
  );
  // Spec 00448 AC4/NS4: the live repository corpus itself must meet both
  // ceilings and carry no retire-classified file; a corpus over a ceiling
  // must fail here even though fixture-scoped audits above still pass.
  assert.ok(
    report.summary.fileCount <= report.ceilings.files,
    `live corpus files ${report.summary.fileCount} must not exceed ceiling ${report.ceilings.files}`
  );
  assert.ok(
    report.summary.testCallCount <= report.ceilings.testCalls,
    `live corpus test calls ${report.summary.testCallCount} must not exceed ceiling ${report.ceilings.testCalls}`
  );
  assert.deepStrictEqual(report.summary.exceedsCeiling, { files: false, testCalls: false });
  assert.strictEqual(report.summary.decisionCounts.retire, 0, 'no retire-classified file may remain under tests/');
  const phantom = report.files.flatMap((f) => f.tests
    .filter((t) => /^test#\d+$/.test(t.name))
    .map((t) => `${f.file} ${t.name}`));
  // Spec 00467: genuine interpolated template-literal declarations in loops
  // fall back to test#<index>; pin exactly those two so any other phantom
  // fallback still fails.
  assert.deepStrictEqual(phantom, [
    'tests/sdw_auto_cleanup_gating_protection.test.cjs test#1',
    'tests/sdw_batch.test.cjs test#99'
  ], 'corpus audit must contain no phantom test#N cases beyond the genuine 00467 dynamic template fallbacks');
});

test('00448 AC1/AC4/NS1/NS2: audit --check exits 0 on the live repository corpus within both ceilings', () => {
  // The live audit report exceeds spawnSync's default stdout buffer, so
  // this spawn raises maxBuffer instead of using the fixture-sized runCli.
  const res = spawnSync(process.execPath, [MODULE_PATH, 'audit', '--check'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env: cleanEnv(),
    maxBuffer: 32 * 1024 * 1024
  });
  assertCliExists(res);
  assert.strictEqual(res.status, 0, `audit --check must exit 0 on the live corpus, got ${res.status}: ${String(res.stderr).split('\n')[0]}`);
  const report = JSON.parse(res.stdout);
  assert.deepStrictEqual(report.summary.exceedsCeiling, { files: false, testCalls: false });
  assert.deepStrictEqual(report.summary.unexplainedCandidates, []);
  assert.strictEqual(report.summary.decisionCounts.retire, 0, 'no retire-classified file may remain under tests/');
});

test('00434 AC1/AC8: audit covers every file and test case deterministically with classified decisions', () => {
  const mod = requireModule();
  const root = makeAuditFixture();
  try {
    const first = mod.buildTestCorpusAudit(root);
    const second = mod.buildTestCorpusAudit(root);
    assert.deepStrictEqual(second, first, 'audit rerun must be idempotent with identical ordering');
    assert.deepStrictEqual(
      first.files.map((f) => f.file),
      ['tests/alpha.test.cjs', 'tests/sdw_00099_legacy.test.cjs', 'tests/zeta.test.cjs'],
      'files must be ordered by path'
    );
    assert.strictEqual(first.summary.fileCount, 3);
    assert.strictEqual(first.summary.testCallCount, 4);
    assert.strictEqual(first.summary.candidateCount, 1);
    assert.deepStrictEqual(first.summary.unexplainedCandidates, [], 'every candidate must carry a disposition');
    const legacy = first.files.find((f) => f.file === 'tests/sdw_00099_legacy.test.cjs');
    assert.strictEqual(legacy.candidateReason, 'spec-numbered-name');
    assert.strictEqual(legacy.decision, 'retire', 'pre-00407 spec-numbered fragments disposition as retire');
    for (const file of first.files) {
      assert.ok(mod.CLASSIFICATION_DECISIONS.includes(file.decision), `${file.file} decision must be classified`);
      assert.ok(file.rationale.trim(), `${file.file} must carry a rationale`);
      assert.ok(file.owner.trim(), `${file.file} must carry an owning contract`);
      assert.strictEqual(file.testCount, file.tests.length);
      for (const t of file.tests) {
        assert.ok(mod.CLASSIFICATION_DECISIONS.includes(t.decision), `${file.file} test "${t.name}" must be classified`);
        assert.ok(t.rationale.trim() && t.owner.trim(), `${file.file} test "${t.name}" must carry rationale and owner`);
      }
    }
    const zeta = first.files.find((f) => f.file === 'tests/zeta.test.cjs');
    assert.deepStrictEqual(zeta.tests.map((t) => t.name), ['zeta first', 'zeta second'], 'tests must be ordered by name');
    assert.deepStrictEqual(first.baseline, { files: 206, testCalls: 3876, wallMs: 234212 });
    assert.deepStrictEqual(first.ceilings, { files: 100, testCalls: 1938 });
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00434 AC2/NS1: a legacy candidate kept without rationale is unexplained and audit --check exits 1', () => {
  const root = makeAuditFixture();
  try {
    writeFixtureFile(root, 'tests/test-corpus-classification.json', JSON.stringify({
      files: {
        'tests/sdw_00099_legacy.test.cjs': { decision: 'keep', owner: 'legacy product contract' }
      }
    }));
    const bad = runCli(root, ['audit', '--check']);
    assertCliExists(bad);
    assert.strictEqual(bad.status, 1, `unexplained legacy candidate must fail --check, got ${bad.status}`);
    const badReport = JSON.parse(bad.stdout);
    assert.deepStrictEqual(
      badReport.summary.unexplainedCandidates,
      ['tests/sdw_00099_legacy.test.cjs'],
      'the unexplained legacy candidate must be named'
    );

    writeFixtureFile(root, 'tests/test-corpus-classification.json', JSON.stringify({
      files: {
        'tests/sdw_00099_legacy.test.cjs': {
          decision: 'keep',
          owner: 'legacy product contract',
          rationale: 'Durable contract: still valid after an implementation rewrite under the same external contract.'
        }
      }
    }));
    const good = runCli(root, ['audit', '--check']);
    assert.strictEqual(good.status, 0, `a candidate with an explicit keep rationale must pass, got ${good.status}`);
    assert.deepStrictEqual(JSON.parse(good.stdout).summary.unexplainedCandidates, []);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00434 AC3/NS2: audit --check exits 1 when file or test-call counts exceed the ceiling', () => {
  const root = makeAuditFixture();
  try {
    writeFixtureFile(root, 'tests/test-corpus-classification.json', JSON.stringify({
      ceilings: { files: 1, testCalls: 1 }
    }));
    const res = runCli(root, ['audit', '--check']);
    assertCliExists(res);
    assert.strictEqual(res.status, 1, `exceeding the ceiling must fail --check, got ${res.status}`);
    const report = JSON.parse(res.stdout);
    assert.deepStrictEqual(report.summary.exceedsCeiling, { files: true, testCalls: true });
    assert.deepStrictEqual(report.summary.unexplainedCandidates, [], 'ceiling failure must be independent of disposition');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00434 AC1: malformed classification manifest fails closed with exit 2', () => {
  const root = makeAuditFixture();
  try {
    writeFixtureFile(root, 'tests/test-corpus-classification.json', '{not json');
    const res = runCli(root, ['audit']);
    assertCliExists(res);
    assert.strictEqual(res.status, 2, `malformed manifest must exit 2, got ${res.status}`);
    assert.match(res.stderr, /classification manifest/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
