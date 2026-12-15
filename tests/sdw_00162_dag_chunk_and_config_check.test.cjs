'use strict';

// Spec 00162 AC3-AC4: configurable DAG chunk sizes and fail-closed config
// validation. AC3 pins that complex units are chunked by the configured
// dag.maxAcsPerUnit / dag.maxFilesPerUnit while sibling thresholds keep their
// exact defaults (5 / 3). AC4 pins that `sdw-config check` exits non-zero and
// names the offending dag.<key> for any non-positive-integer value, before a
// run can start, and stays fail-closed (no config writes).
//
// Written against the not-yet-complete config plumbing: the AC3 cases assert
// behaviour already present in the planner core, while the AC4 cases are
// intentional TDD reds until validateConfigSchema rejects dag values.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const SLUG = '00162-dag-chunk-config-check-fixture';
const CONFIG_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');
const SKILLS_ROOT = path.join(REPO_ROOT, 'skills');

function acLines(count) {
  const lines = [];
  for (let i = 1; i <= count; i += 1) {
    lines.push(`- AC${i}: The system shall satisfy fixture criterion ${i}.`);
  }
  return lines;
}

function prodFiles(count) {
  const files = [];
  for (let i = 1; i <= count; i += 1) {
    files.push(`src/module${String(i).padStart(2, '0')}.cjs`);
  }
  return files;
}

// >=7 ACs plus a command/state/git/PR/component body is 'complex' under the
// unchanged classifier; no backticked paths appear in the criteria, so only
// opts.targetFiles seeds production files (same fixture shape as task-1-test).
function buildSpec(acCount) {
  return [
    '---',
    `slug: ${SLUG}`,
    'title: "fixture for configurable DAG chunk sizes"',
    '---',
    '# Specification',
    '',
    '## Acceptance Criteria',
    ...acLines(acCount),
    '',
    '## Body',
    'This fixture names a command, persists state, uses git, opens a pull request, and renders a component.'
  ].join('\n');
}

function runPlan({ acs, files, dag }) {
  const opts = {
    slug: SLUG,
    targetRoot: REPO_ROOT,
    targetFiles: prodFiles(files),
    segregateTests: false,
    quiet: true
  };
  if (dag !== undefined) {
    // Mirror the production call site (sdw_run.cjs forwards the resolved
    // config object); scalar aliases make the assertion behavioural.
    opts.config = { dag };
    opts.dag = dag;
    if (Number.isInteger(dag.maxUnits)) opts.maxUnits = dag.maxUnits;
    if (Number.isInteger(dag.maxAcsPerUnit)) opts.maxAcsPerUnit = dag.maxAcsPerUnit;
    if (Number.isInteger(dag.maxFilesPerUnit)) opts.maxFilesPerUnit = dag.maxFilesPerUnit;
  }
  return dagPlanner.generateDagPlan(buildSpec(acs), opts);
}

// ------------------------------------------------------------------ AC3 ---

test('AC3: dag.maxAcsPerUnit 3 chunks a 9-AC complex spec into exactly [3,3,3] criteria per unit', () => {
  const plan = runPlan({ acs: 9, files: 3, dag: { maxAcsPerUnit: 3 } });

  assert.ok(!plan.refused, `expected decomposition, got: ${plan.error}`);
  assert.equal(plan.complexity.level, 'complex');
  assert.equal(plan.taskCount, 3);
  assert.deepEqual(
    plan.tasks.map((task) => task.coveredAcs.length),
    [3, 3, 3],
    'AC chunk sizes must follow the configured maxAcsPerUnit, not the hardcoded 5'
  );
  for (const task of plan.tasks) {
    assert.ok(task.coveredAcs.length <= 3, 'no unit may carry more than the configured 3 criteria');
  }
});

test('AC3: dag.maxFilesPerUnit 2 chunks a 12-file complex spec into exactly [2,2,2,2,2,2] files per unit', () => {
  const plan = runPlan({ acs: 9, files: 12, dag: { maxFilesPerUnit: 2, maxUnits: 8 } });

  assert.ok(!plan.refused, `configured cap 8 must admit 6 units, got: ${plan.error}`);
  assert.equal(plan.complexity.level, 'complex');
  assert.equal(plan.taskCount, 6);
  assert.deepEqual(
    plan.tasks.map((task) => task.targetFiles.length),
    [2, 2, 2, 2, 2, 2],
    'file chunk sizes must follow the configured maxFilesPerUnit, not the hardcoded 3'
  );
  for (const task of plan.tasks) {
    assert.ok(task.targetFiles.length <= 2, 'no unit may carry more than the configured 2 production files');
  }
});

test('AC3: both thresholds configured chunk complex units by both configured sizes at once', () => {
  const plan = runPlan({ acs: 9, files: 12, dag: { maxAcsPerUnit: 2, maxFilesPerUnit: 3, maxUnits: 6 } });

  assert.ok(!plan.refused, `expected decomposition, got: ${plan.error}`);
  assert.equal(plan.taskCount, 5);
  assert.deepEqual(plan.tasks.map((task) => task.coveredAcs.length), [2, 2, 2, 2, 1]);
  assert.deepEqual(plan.tasks.map((task) => task.targetFiles.length), [3, 3, 3, 2, 1]);
  for (const task of plan.tasks) {
    assert.ok(task.coveredAcs.length <= 2, 'configured AC cap must hold on every unit');
    assert.ok(task.targetFiles.length <= 3, 'configured file cap must hold on every unit');
  }
  assert.equal(plan.fileDisjointness.disjoint, true, 'configured file chunks stay disjoint');
});

test('AC3: configuring only maxAcsPerUnit keeps the exact default file size 3 and default cap 5', () => {
  const plan = runPlan({ acs: 13, files: 6, dag: { maxAcsPerUnit: 4 } });

  assert.ok(!plan.refused, `expected decomposition, got: ${plan.error}`);
  assert.deepEqual(plan.tasks.map((task) => task.coveredAcs.length), [4, 4, 4, 1], 'AC size follows the configured 4');
  const fileCounts = plan.tasks.map((task) => task.targetFiles.length);
  assert.equal(Math.max(...fileCounts), 3, 'negative fallback: sibling maxFilesPerUnit resolves to exactly 3, not a changed value');
  assert.equal(plan.cap, undefined, 'a non-refused plan records no cap');
  const refused = runPlan({ acs: 13, files: 21, dag: { maxAcsPerUnit: 4 } });
  assert.equal(refused.cap, 5, 'negative fallback: sibling maxUnits resolves to exactly 5 when only AC size is configured');
});

test('AC3: named producer resolveDagThresholds preserves sibling defaults for partial dag objects', () => {
  assert.deepEqual(
    dagPlanner.resolveDagThresholds({ config: { dag: { maxAcsPerUnit: 4 } } }),
    { maxUnits: 5, maxAcsPerUnit: 4, maxFilesPerUnit: 3 }
  );
  assert.deepEqual(
    dagPlanner.resolveDagThresholds({ config: { dag: { maxFilesPerUnit: 2 } } }),
    { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 2 }
  );
  assert.deepEqual(
    dagPlanner.resolveDagThresholds({}),
    { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 },
    'absent dag resolves to exactly today’s 5 / 5 / 3'
  );
});

test('AC3: repeated planning follows the current chunk config and reverting restores exact default chunks', () => {
  const configured = runPlan({ acs: 13, files: 6, dag: { maxAcsPerUnit: 4 } });
  assert.deepEqual(configured.tasks.map((task) => task.coveredAcs.length), [4, 4, 4, 1]);

  const reverted = runPlan({ acs: 13, files: 6 });
  assert.deepEqual(
    reverted.tasks.map((task) => task.coveredAcs.length),
    [5, 5, 3],
    'removing the config restores the exact default 5 / 5 / 3 chunks'
  );
  assert.deepEqual(reverted.tasks.map((task) => task.targetFiles.length), [3, 2, 1]);
});

// ------------------------------------------------------------------ AC4 ---

function makeCheckRoot(dag) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00162-dag-check-'));
  const code = sdwConfig.cmdInit({ root, json: true });
  assert.equal(code, 0, 'cmdInit must succeed for the fixture root');
  const configPath = path.join(root, '.sdw', 'config.json');
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  if (dag === undefined) delete config.dag;
  else config.dag = dag;
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8');
  return { root, configPath };
}

function runCheck(root) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return spawnSync(
    process.execPath,
    [CONFIG_SCRIPT, 'check', '--root', root, '--skills-root', SKILLS_ROOT],
    { encoding: 'utf8', env }
  );
}

function outputOf(result) {
  return `${result.stdout || ''}\n${result.stderr || ''}`;
}

test('AC4: dag.maxUnits "eight" fails sdw-config check naming the key and writes nothing', () => {
  const { root, configPath } = makeCheckRoot({ maxUnits: 'eight' });
  try {
    const before = fs.readFileSync(configPath, 'utf8');
    const result = runCheck(root);
    assert.equal(result.status, 1, `check must exit non-zero for a non-integer cap: ${outputOf(result)}`);
    assert.match(outputOf(result), /dag\.maxUnits/, 'failure must name dag.maxUnits');
    assert.equal(
      fs.readFileSync(configPath, 'utf8'),
      before,
      'fail-closed: a rejected config.json stays byte-identical so no run can start from it'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC4: every non-positive-integer dag threshold fails check naming that exact key', () => {
  const cases = [
    ['dag.maxUnits', { maxUnits: 0 }],
    ['dag.maxUnits', { maxUnits: -1 }],
    ['dag.maxUnits', { maxUnits: 2.5 }],
    ['dag.maxUnits', { maxUnits: null }],
    ['dag.maxAcsPerUnit', { maxAcsPerUnit: 0 }],
    ['dag.maxAcsPerUnit', { maxAcsPerUnit: 'five' }],
    ['dag.maxAcsPerUnit', { maxAcsPerUnit: 1.5 }],
    ['dag.maxFilesPerUnit', { maxFilesPerUnit: -1 }],
    ['dag.maxFilesPerUnit', { maxFilesPerUnit: 0 }],
    ['dag.maxFilesPerUnit', { maxFilesPerUnit: 'two' }]
  ];
  for (const [key, dag] of cases) {
    const { root } = makeCheckRoot(dag);
    try {
      const result = runCheck(root);
      assert.equal(result.status, 1, `${key}=${JSON.stringify(dag[key])} must fail check: ${outputOf(result)}`);
      assert.match(outputOf(result), new RegExp(key.replace('.', '\\.')), `failure must name ${key}`);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }
});

test('AC4: valid dag passes, then distinct invalid values fail after success on repeated checks', () => {
  const { root, configPath } = makeCheckRoot({ maxAcsPerUnit: 4, maxFilesPerUnit: 2 });
  try {
    const good = runCheck(root);
    assert.equal(good.status, 0, `positive-integer dag thresholds must pass check: ${outputOf(good)}`);

    const writeDag = (dag) => {
      const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      config.dag = dag;
      fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8');
    };
    writeDag({ maxFilesPerUnit: 0 });
    const firstFailure = runCheck(root);
    assert.equal(firstFailure.status, 1, `maxFilesPerUnit 0 must fail after a prior success: ${outputOf(firstFailure)}`);
    assert.match(outputOf(firstFailure), /dag\.maxFilesPerUnit/);

    writeDag({ maxAcsPerUnit: 2.5 });
    const secondFailure = runCheck(root);
    assert.equal(secondFailure.status, 1, `a distinct invalid value must fail on the next attempt: ${outputOf(secondFailure)}`);
    assert.match(outputOf(secondFailure), /dag\.maxAcsPerUnit/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC4: named validator validateConfigSchema rejects a non-positive dag value by key', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00162-dag-validator-'));
  try {
    const result = sdwConfig.validateConfigSchema(
      { specsDir: '{projectRoot}/.sdw/specs', dag: { maxUnits: 0 } },
      root
    );
    assert.equal(result.valid, false, 'a non-positive dag.maxUnits must make the schema validation fail');
    assert.ok(
      result.errors.some((error) => error.includes('dag.maxUnits')),
      `the validation error must name dag.maxUnits, got: ${JSON.stringify(result.errors)}`
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
