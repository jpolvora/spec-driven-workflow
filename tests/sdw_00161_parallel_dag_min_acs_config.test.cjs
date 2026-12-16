'use strict';

// Spec 00161 (issue #234), task-4-test lane. AC12: parallelDagMinAcs validation
// and default resolution.
//
// TDD-red today: the key is absent from DEFAULT_CONFIG, DEFAULT_SCHEMA, both
// published schema copies, the init template and the validator. Invalid values
// are therefore accepted, and an absent key resolves to undefined, not 6.
// No production code is modified here; fixtures are hermetic temp projects.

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
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00161-minacs-'));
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

test('00161 AC12 (red): sdw-config check rejects negative and non-integer parallelDagMinAcs naming the key', () => {
  const root = initProject();
  try {
    const base = readConfig(root);
    delete base.parallelDagMinAcs;
    writeConfig(root, base);
    const baseline = runCheck(root);
    assert.strictEqual(baseline.status, 0, `an absent key still passes check: ${baseline.combined}`);

    for (const bad of [-1, -0.5, 1.5, '3']) {
      const config = readConfig(root);
      config.parallelDagMinAcs = bad;
      writeConfig(root, config);

      const plain = runCheck(root);
      assert.notStrictEqual(plain.status, 0,
        `check exits non-zero for parallelDagMinAcs=${JSON.stringify(bad)}`);
      assert.match(plain.combined, /parallelDagMinAcs/,
        `plain check output names the offending key (got: ${plain.combined})`);

      const json = runCheck(root, ['--json']);
      assert.notStrictEqual(json.status, 0,
        `check --json exits non-zero for parallelDagMinAcs=${JSON.stringify(bad)}`);
      assert.match(json.stdout, /parallelDagMinAcs/,
        `check --json output names the offending key (got: ${json.stdout})`);
    }

    // Non-negative integers are valid; the validator must reject only bad values,
    // not the key's presence. Zero is explicitly allowed by the non-negative rule.
    for (const good of [0, 3, 6]) {
      const config = readConfig(root);
      config.parallelDagMinAcs = good;
      writeConfig(root, config);
      assert.strictEqual(runCheck(root).status, 0,
        `parallelDagMinAcs=${good} passes check`);
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00161 AC12 (red): absent parallelDagMinAcs resolves to exactly 6 on every read site', () => {
  assert.strictEqual(sdwConfig.DEFAULT_CONFIG.parallelDagMinAcs, 6,
    'DEFAULT_CONFIG declares parallelDagMinAcs as exactly 6');

  const embedded = sdwConfig.DEFAULT_SCHEMA.properties.parallelDagMinAcs;
  assert.ok(embedded, 'DEFAULT_SCHEMA declares parallelDagMinAcs');
  assert.strictEqual(embedded.type, 'integer', 'the embedded schema types it as integer');
  assert.strictEqual(embedded.minimum, 0, 'the embedded schema forbids negatives');
  assert.strictEqual(embedded.default, 6, 'the embedded schema defaults it to exactly 6');

  for (const rel of SCHEMA_COPIES) {
    const schema = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8'));
    assert.ok(schema.properties.parallelDagMinAcs, `${rel} declares parallelDagMinAcs`);
    assert.strictEqual(schema.properties.parallelDagMinAcs.type, 'integer', `${rel} types it as integer`);
    assert.strictEqual(schema.properties.parallelDagMinAcs.minimum, 0, `${rel} forbids negatives`);
    assert.strictEqual(schema.properties.parallelDagMinAcs.default, 6, `${rel} defaults it to exactly 6`);
  }

  const root = initProject();
  try {
    const template = readConfig(root);
    assert.strictEqual(template.parallelDagMinAcs, 6, 'the init template writes parallelDagMinAcs as exactly 6');

    // Absent key: both config consumers resolve the exact fallback 6.
    delete template.parallelDagMinAcs;
    writeConfig(root, template);
    assert.strictEqual(sdwConfig.loadConfig(root).parallelDagMinAcs, 6,
      'sdw-config loadConfig resolves an absent key to exactly 6');
    assert.strictEqual(sdwRun.loadProjectConfig(root, {}).parallelDagMinAcs, 6,
      'sdw-run loadProjectConfig resolves an absent key to exactly 6');

    // An explicit valid threshold is preserved at both read sites.
    template.parallelDagMinAcs = 3;
    writeConfig(root, template);
    assert.strictEqual(sdwConfig.loadConfig(root).parallelDagMinAcs, 3, 'loadConfig preserves an explicit 3');
    assert.strictEqual(sdwRun.loadProjectConfig(root, {}).parallelDagMinAcs, 3,
      'loadProjectConfig preserves an explicit 3');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
