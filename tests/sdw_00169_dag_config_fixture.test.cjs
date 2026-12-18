'use strict';

// Spec 00169 AC4/AC5: a fixture specification mirroring 00162 (a schema key
// plus its template value for `dag`, with `.sdw/config.json` in Exact files)
// must plan DAG tasks whose write sets cover `.sdw/config.json`, and the
// complete-coverage happy path must still pass. These tests pin the planner
// output, the Step 3 coverage artifact, and the 00116 AC8 config/schema sync
// invariant. No production code is modified here.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const artifactWriter = require('../skills/sdw-run/scripts/artifact_writer.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const { assertConfigSchemaSync } = require('./fixtures/config_schema_sync.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const SLUG = '00162-dag-chunk-config-check-fixture';
const CONFIG_FILE = '.sdw/config.json';
const SCHEMA_FILE = '.sdw/config.schema.json';
const REF_SCHEMA_FILE = 'skills/sdw-config/references/config.schema.json';
const CONFIG_SCRIPT = 'skills/sdw-config/scripts/sdw_config.cjs';
const DAG_TEMPLATE = { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 };

// Mirrors 00162: the spec declares `dag` template values, names its schema /
// config / planner surfaces in prose, and lists `.sdw/config.json` in the
// Exact files line. When targetFiles omits CONFIG_FILE this is exactly the
// shape that used to surface only as a Step 4 full-suite failure.
function buildFixture(options = {}) {
  const exactFiles = options.exactFiles || [
    CONFIG_SCRIPT,
    SCHEMA_FILE,
    REF_SCHEMA_FILE,
    CONFIG_FILE
  ];
  const lines = [
    '---',
    `slug: ${SLUG}`,
    'title: "fixture for DAG task write-set coverage of the config template"',
    '---',
    '# fixture for DAG task write-set coverage of the config template',
    '',
    'The `dag` schema key carries its template value in `.sdw/config.json`.',
    '',
    '## Implementation Plan',
    '',
    '## Acceptance Criteria',
    '- AC1: The system shall persist the dag thresholds in .sdw/config.json.',
    '- AC2: The system shall keep both config schemas in sync with the template.',
    '- AC3: The system shall chunk complex units by the configured dag sizes.',
    '- AC4: The system shall reject a non-positive dag value by key.',
    '',
    '## Body',
    `The \`dag\` schema key defaults to ${JSON.stringify(DAG_TEMPLATE)}; ` +
    'the template config carries the same values so schema and template stay in sync.',
    '',
    `Exact files and symbols: ${exactFiles.map((f) => `\`${f}\``).join(', ')}.`,
    ''
  ];
  return lines.join('\n');
}

function planFor(options = {}) {
  const targetFiles = options.targetFiles || [CONFIG_FILE, SCHEMA_FILE, REF_SCHEMA_FILE, CONFIG_SCRIPT];
  return dagPlanner.generateDagPlan(buildFixture(options), {
    slug: SLUG,
    blueprint: { targetFiles },
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true
  });
}

function allWriteSets(plan) {
  return (plan.tasks || []).flatMap((task) => task.targetFiles || []);
}

function coverageEntry(plan, filePath) {
  const entries = (plan.exactFileCoverage && plan.exactFileCoverage.entries) || [];
  return entries.find((entry) => entry.path === filePath);
}

// ------------------------------------------------------------------ AC4 ---

test('AC4: a fixture mirroring 00162 produces DAG write sets covering .sdw/config.json', () => {
  const plan = planFor();

  assert.notEqual(plan.refused, true, `complete coverage must not refuse Step 3: ${plan.error || ''}`);
  assert.ok((plan.tasks || []).length > 0, 'a covered fixture still produces DAG tasks');
  assert.ok(
    allWriteSets(plan).includes(CONFIG_FILE),
    `some task write set must contain ${CONFIG_FILE}; got ${JSON.stringify(allWriteSets(plan))}`
  );
});

test('AC4: the complete-coverage happy path records .sdw/config.json as assigned to a task', () => {
  const plan = planFor();

  const entry = coverageEntry(plan, CONFIG_FILE);
  assert.ok(entry, `the coverage table names ${CONFIG_FILE}`);
  assert.equal(entry.status, 'assigned', 'a written Exact path is assigned, not uncovered or waived');
  assert.ok(Array.isArray(entry.tasks) && entry.tasks.length > 0, 'the coverage row names the assigning task ids');
  for (const taskId of entry.tasks) {
    const task = (plan.tasks || []).find((t) => t.id === taskId);
    assert.ok(task, `assigning task ${taskId} exists in the plan`);
    assert.ok(
      (task.targetFiles || []).includes(CONFIG_FILE),
      `assigning task ${taskId} actually carries ${CONFIG_FILE} in its write set`
    );
  }
});

test('AC4: the coverage decision is byte-stable and deduplicates repeated Exact paths in declaration order', () => {
  const first = planFor();
  const second = planFor();
  assert.deepStrictEqual(
    second.exactFileCoverage,
    first.exactFileCoverage,
    're-planning the same fixture yields a byte-stable coverage table'
  );

  const duplicateSpec = buildFixture({ exactFiles: [CONFIG_FILE, './' + CONFIG_FILE, SCHEMA_FILE] });
  assert.deepStrictEqual(
    dagPlanner.extractExactFiles(duplicateSpec),
    [CONFIG_FILE, SCHEMA_FILE],
    'Exact paths are normalized and deduplicated in declaration order'
  );
});

test('AC4: a fixture with duplicate declarations keeps one assigned coverage row for .sdw/config.json', () => {
  const plan = dagPlanner.generateDagPlan(
    buildFixture({ exactFiles: [CONFIG_FILE, './' + CONFIG_FILE, SCHEMA_FILE] }),
    {
      slug: SLUG,
      blueprint: { targetFiles: [CONFIG_FILE, SCHEMA_FILE] },
      targetRoot: REPO_ROOT,
      segregateTests: false,
      quiet: true
    }
  );

  assert.notEqual(plan.refused, true, 'duplicate declarations are deduplicated, not refused');
  const rows = (plan.exactFileCoverage.entries || []).filter((entry) => entry.path === CONFIG_FILE);
  assert.equal(rows.length, 1, 'the config path appears once in the coverage table');
  assert.equal(rows[0].status, 'assigned');
});

test('AC4: the Step 3 artifact renders the coverage table with the assigning task and status', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00169-step3-artifact-'));
  try {
    const plan = planFor();
    const artifactsDir = path.join(root, 'artifacts');
    const rel = artifactWriter.writeStep3Artifact({
      targetRoot: root,
      specSlug: SLUG,
      runId: 'run-ac4-step3',
      dagPlan: plan,
      artifactsDir
    });
    assert.ok(rel, 'Step 3 artifact is persisted');

    const artifact = fs.readFileSync(path.join(artifactsDir, `${SLUG}-step-3.md`), 'utf8');
    assert.match(artifact, /## Exact Files Coverage/, 'artifact carries the coverage section');
    assert.match(artifact, /\|\s*`\.sdw\/config\.json`\s*\|/, 'coverage table has a row for the config path');
    assert.match(artifact, /assigned/, 'the row shows the path as assigned');
    const entry = coverageEntry(plan, CONFIG_FILE);
    for (const taskId of entry.tasks) {
      assert.ok(artifact.includes(taskId), `coverage row names assigning task ${taskId}`);
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC4: a spec with no Exact files line keeps the happy path and records the n/a note', () => {
  const lines = buildFixture().split('\n').filter((line) => !line.startsWith('Exact files and symbols:'));
  const plan = dagPlanner.generateDagPlan(lines.join('\n'), {
    slug: SLUG,
    blueprint: { targetFiles: [CONFIG_SCRIPT] },
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true
  });

  assert.notEqual(plan.refused, true, 'a spec declaring no Exact files stays green');
  assert.ok((plan.tasks || []).length > 0);
  assert.deepStrictEqual(dagPlanner.extractExactFiles(lines.join('\n')), [], 'no Exact files are declared');
  assert.equal(
    plan.exactFileCoverage.note,
    'n/a: no Exact files declared',
    'the negative fallback is the exact n/a note, not an empty or failing table'
  );
});

test('AC4: an uncovered Exact path refuses Step 3 and dispatches no tasks', () => {
  // Boundary of the happy path: the fixture is green only while coverage is
  // complete. Remove the config path from every write set and Step 3 refuses.
  const plan = planFor({ exactFiles: [CONFIG_FILE], targetFiles: [SCHEMA_FILE, CONFIG_SCRIPT] });

  assert.equal(plan.refused, true, 'an unassigned, unwaived Exact path refuses the plan');
  assert.equal(plan.reason, 'exact-files-uncovered', 'the refusal names the coverage decision');
  assert.ok(plan.missingExactFiles.includes(CONFIG_FILE), 'the refusal names the uncovered config path');
  assert.match(plan.error, /\.sdw\/config\.json/, 'the refusal message pins the exact path');
  assert.deepEqual(plan.tasks, [], 'no task is dispatched from a refused coverage plan');
});

test('AC2: Step 3 coverage uses fail-closed refusal as its sole posture with no dormant waiver/advisory rows', () => {
  const plan = planFor({ exactFiles: [CONFIG_FILE], targetFiles: [SCHEMA_FILE, CONFIG_SCRIPT] });

  assert.equal(plan.refused, true, 'the uncovered path is refused by the live posture');
  assert.equal(plan.exactFileCoverage.entries.length, 1, 'one coverage row is emitted');
  assert.equal(plan.exactFileCoverage.entries[0].status, 'uncovered', 'the row records the uncovered status');
  assert.equal('waiverReason' in plan.exactFileCoverage.entries[0], false, 'no unreachable waiver reason is emitted');
  assert.equal('advisories' in plan.exactFileCoverage, false, 'no unreachable advisory list is emitted');
  assert.equal(
    plan.declaration,
    'assign each Exact path to a task write set or split the specification',
    'the refusal names the live assign-or-split remedy only'
  );
});

test('AC2: an exact-files-uncovered refusal persists the coverage table in state and the Step 3 artifact', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00169-refusal-artifact-'));
  try {
    fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
    fs.mkdirSync(path.join(root, 'src'), { recursive: true });
    fs.writeFileSync(path.join(root, 'src', 'app.cjs'), '// fixture\n', 'utf8');
    const spec = [
      '---',
      'slug: 00169-step3-refusal-artifact',
      'title: "fixture"',
      '---',
      '# fixture',
      '',
      'Exact-files refusal artifact fixture.',
      '',
      '## Implementation Plan',
      '',
      '## Acceptance Criteria',
      '- AC1: The system shall update `src/app.cjs`.',
      '',
      'Exact files and symbols: .sdw/config.json, src/app.cjs',
      ''
    ].join('\n');
    fs.writeFileSync(path.join(root, '.sdw', 'specs', '00169-step3-refusal-artifact.md'), spec, 'utf8');

    const code = sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/00169-step3-refusal-artifact.md',
      skipReview: true,
      skipPr: true,
      segregateTests: false,
      unattended: true
    });
    assert.notEqual(code, 0, 'the uncovered Exact path refuses the run at Step 3');

    const state = stateManager.findLatestRunState(root);
    assert.equal(state.steps[3].status, 'failed', 'Step 3 records the refusal');
    const coverage = state.steps[3].output.exactFileCoverage;
    assert.ok(coverage, 'run state carries the coverage table');
    const row = coverage.entries.find((entry) => entry.path === CONFIG_FILE);
    assert.ok(row, 'coverage names the uncovered config path');
    assert.equal(row.status, 'uncovered', 'the row records the uncovered status');
    assert.deepEqual(state.exactFileCoverage, coverage, 'run state keeps the top-level coverage record');
    assert.ok(state.steps[3].artifact, 'the failed Step 3 records the artifact path');

    const artifact = fs.readFileSync(path.join(root, state.steps[3].artifact), 'utf8');
    assert.match(artifact, /## Exact Files Coverage/, 'the refusal artifact carries the coverage table');
    assert.match(
      artifact,
      /\|\s*`\.sdw\/config\.json`\s*\|[^\n]*\|\s*uncovered\s*\|/,
      'the artifact names the uncovered config path'
    );
    assert.match(artifact, /-\s*\*\*Status:\*\*\s*failed/, 'the refusal artifact is marked failed, not completed');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC4: the 00116 AC8 sync invariant fails without the dag template value and passes once written', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00169-config-sync-fixture-'));
  try {
    const fixtureConfigPath = path.join(root, CONFIG_FILE);
    const fixtureSchemaPath = path.join(root, SCHEMA_FILE);
    const fixtureRefSchemaPath = path.join(root, REF_SCHEMA_FILE);
    fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
    fs.mkdirSync(path.join(root, 'skills', 'sdw-config', 'references'), { recursive: true });
    fs.copyFileSync(path.join(REPO_ROOT, SCHEMA_FILE), fixtureSchemaPath);
    fs.copyFileSync(path.join(REPO_ROOT, REF_SCHEMA_FILE), fixtureRefSchemaPath);

    const baseConfig = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, CONFIG_FILE), 'utf8'));
    const missingDag = { ...baseConfig };
    delete missingDag.dag;
    fs.writeFileSync(fixtureConfigPath, JSON.stringify(missingDag, null, 2), 'utf8');

    const labels = {
      schema: '.sdw/config.schema.json',
      ref: 'skills/sdw-config/references/config.schema.json'
    };
    assert.throws(
      () => assertConfigSchemaSync({
        configPath: fixtureConfigPath,
        schemaPath: fixtureSchemaPath,
        refSchemaPath: fixtureRefSchemaPath,
        labels
      }),
      /dag/,
      'the real 00116 AC8 invariant flags the missing dag template value'
    );

    const synced = { ...missingDag, dag: DAG_TEMPLATE };
    fs.writeFileSync(fixtureConfigPath, JSON.stringify(synced, null, 2), 'utf8');
    const checked = assertConfigSchemaSync({
      configPath: fixtureConfigPath,
      schemaPath: fixtureSchemaPath,
      refSchemaPath: fixtureRefSchemaPath,
      labels
    });
    assert.deepEqual(checked.config.dag, DAG_TEMPLATE, 'the fixture writes the dag template value into .sdw/config.json');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
