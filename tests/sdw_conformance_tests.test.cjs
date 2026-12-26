'use strict';

// Spec 00407 (AC1/AC2): the change-scoped spec conformance suite.
// - AC1: the configured product test command executes only top-level product
//   tests and never runs anything under tests/conformance/**.
// - AC2: conformance tests live under tests/conformance/{specSlug}/ and the
//   deterministic conformance CLI runs only the named spec's files, exiting
//   0 (pass), 1 (fail), or 2 (invalid/unreadable input).
// TDD RED against baseline: skills/sdw-run/scripts/conformance_tests.cjs does
// not exist yet, so every module/CLI assertion below fails for that reason.

const test = require('node:test');
const assert = require('node:assert/strict');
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
