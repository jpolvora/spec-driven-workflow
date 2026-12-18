'use strict';

// Spec 00161 (issue #234), task-1-test lane. AC1/AC2 config surface.
// AC1: `enableParallelDAG` absent/false resolves to exactly false everywhere.
// AC2: a non-boolean `enableParallelDAG` makes `sdw-config check` fail naming the key.
// These are TDD-red today: the key is absent from the validator, the defaults,
// both published schema copies, and the config template. No production code is
// modified here; fixtures are hermetic temp projects.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const CONFIG_CLI = path.join(REPO_ROOT, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');
const SKILLS_ROOT = path.join(REPO_ROOT, 'skills');
const SCHEMA_COPIES = [
  '.sdw/config.schema.json',
  'skills/sdw-config/references/config.schema.json'
];

function withCapturedConsole(fn) {
  const origLog = console.log;
  const origErr = console.error;
  const origWarn = console.warn;
  const lines = [];
  console.log = (...a) => { lines.push(a.join(' ')); };
  console.error = (...a) => { lines.push(a.join(' ')); };
  console.warn = (...a) => { lines.push(a.join(' ')); };
  try {
    const code = fn();
    return { code, output: lines.join('\n') };
  } finally {
    console.log = origLog;
    console.error = origErr;
    console.warn = origWarn;
  }
}

function initProject() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00161-config-'));
  withCapturedConsole(() => sdwConfig.cmdInit({ root }));
  return root;
}

function readConfig(root) {
  return JSON.parse(fs.readFileSync(path.join(root, '.sdw', 'config.json'), 'utf8'));
}

function writeConfig(root, config) {
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), `${JSON.stringify(config, null, 2)}\n`, 'utf8');
}

// Drive the real `sdw-config check` command, not just the validator function.
function runCheck(root, args = []) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const res = spawnSync(process.execPath, [CONFIG_CLI, 'check', '--root', root, '--skills-root', SKILLS_ROOT, ...args], {
    encoding: 'utf8',
    env
  });
  assert.equal(res.error || null, null, `check subprocess spawned cleanly: ${res.error}`);
  return {
    status: res.status,
    stdout: res.stdout || '',
    stderr: res.stderr || '',
    combined: `${res.stdout || ''}\n${res.stderr || ''}`
  };
}

test('00161 AC1 (red): enableParallelDAG absent or false resolves to exactly false on every config surface', () => {
  assert.strictEqual(
    sdwConfig.DEFAULT_CONFIG.enableParallelDAG,
    false,
    'DEFAULT_CONFIG declares enableParallelDAG as exactly false'
  );

  const embedded = sdwConfig.DEFAULT_SCHEMA;
  assert.ok(embedded.properties.enableParallelDAG, 'DEFAULT_SCHEMA declares enableParallelDAG');
  assert.strictEqual(embedded.properties.enableParallelDAG.type, 'boolean', 'the embedded schema types it as boolean');
  assert.strictEqual(embedded.properties.enableParallelDAG.default, false, 'the embedded schema defaults it to exactly false');

  for (const rel of SCHEMA_COPIES) {
    const schema = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8'));
    assert.ok(schema.properties.enableParallelDAG, `${rel} declares enableParallelDAG`);
    assert.strictEqual(schema.properties.enableParallelDAG.type, 'boolean', `${rel} types it as boolean`);
    assert.strictEqual(schema.properties.enableParallelDAG.default, false, `${rel} defaults it to exactly false`);
  }

  const root = initProject();
  try {
    const template = readConfig(root);
    assert.strictEqual(template.enableParallelDAG, false, 'the init template writes enableParallelDAG as exactly false');

    // Absent key: both config consumers resolve the exact fallback false.
    delete template.enableParallelDAG;
    writeConfig(root, template);
    assert.strictEqual(sdwConfig.loadConfig(root).enableParallelDAG, false, 'sdw-config loadConfig resolves an absent key to exactly false');
    assert.strictEqual(sdwRun.loadProjectConfig(root, {}).enableParallelDAG, false, 'sdw-run loadProjectConfig resolves an absent key to exactly false');

    // Explicit false is preserved, and explicit true is read (not hardcoded false).
    template.enableParallelDAG = false;
    writeConfig(root, template);
    assert.strictEqual(sdwConfig.loadConfig(root).enableParallelDAG, false, 'explicit false stays false');
    template.enableParallelDAG = true;
    writeConfig(root, template);
    assert.strictEqual(sdwConfig.loadConfig(root).enableParallelDAG, true, 'explicit true is read as true');
    assert.strictEqual(sdwRun.loadProjectConfig(root, {}).enableParallelDAG, true, 'sdw-run reads an explicit true');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00161 AC2 (red): sdw-config check fails and names enableParallelDAG for non-boolean values', () => {
  const root = initProject();
  try {
    const base = readConfig(root);
    delete base.enableParallelDAG;
    writeConfig(root, base);
    const baseline = runCheck(root);
    assert.strictEqual(baseline.status, 0, `an absent key still passes check: ${baseline.combined}`);

    for (const bad of ['yes', 1, { mode: 'on' }]) {
      const config = readConfig(root);
      config.enableParallelDAG = bad;
      writeConfig(root, config);

      const plain = runCheck(root);
      assert.notStrictEqual(plain.status, 0,
        `check exits non-zero for enableParallelDAG=${JSON.stringify(bad)}`);
      assert.match(plain.combined, /enableParallelDAG/,
        `plain check output names the offending key (got: ${plain.combined})`);

      const json = runCheck(root, ['--json']);
      assert.notStrictEqual(json.status, 0,
        `check --json exits non-zero for enableParallelDAG=${JSON.stringify(bad)}`);
      assert.match(json.stdout, /enableParallelDAG/,
        `check --json output names the offending key (got: ${json.stdout})`);
    }

    // A genuine boolean is accepted; the validator is not rejecting presence.
    const valid = readConfig(root);
    valid.enableParallelDAG = true;
    writeConfig(root, valid);
    const booleanCheck = runCheck(root);
    assert.strictEqual(booleanCheck.status, 0, `boolean true passes check: ${booleanCheck.combined}`);
    const falseCheckConfig = readConfig(root);
    falseCheckConfig.enableParallelDAG = false;
    writeConfig(root, falseCheckConfig);
    assert.strictEqual(runCheck(root).status, 0, 'boolean false passes check');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
