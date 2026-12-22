'use strict';

// Spec 00202 (issue 327): dag_planner target extraction must reject prose and
// inline code fragments, declared Exact files must be covered by a task write
// set (with a dedicated overflow task before any split-required refusal), and
// `dag preview --spec` on 00199/00200-shaped fixtures must keep the required
// files in their matching task write sets with zero uncovered Exact files.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const SDW_RUN = path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs');
const VALID_PATH = /^[^\s()'"]+$/;
const CODE_EXPRESSION = "console.log(JSON.stringify(require('./skills/sdw-run/scripts/harness_adapters.cjs').diagnoseHarness(process.env";

function buildSpec({ slug, criteria, orderedSteps = [], exactFiles = [], body = [] }) {
  const lines = [
    '---',
    `slug: ${slug}`,
    `title: "${slug}"`,
    '---',
    '# Specification',
    '',
    '### Acceptance Criteria',
    ...criteria,
    ''
  ];
  if (orderedSteps.length > 0) {
    lines.push('### Ordered steps', ...orderedSteps, '');
  }
  if (exactFiles.length > 0) {
    lines.push(
      '### Exact files and symbols',
      ...exactFiles.map((file) => `- \`${file}\`: fixture symbol`),
      ''
    );
  }
  lines.push(...body);
  return lines.join('\n');
}

function allWriteSets(plan) {
  return (plan.tasks || []).flatMap((task) => task.targetFiles || []);
}

function assertValidWriteSets(plan) {
  for (const file of allWriteSets(plan)) {
    assert.ok(
      VALID_PATH.test(file),
      `task write set must not contain parentheses, quotes, or whitespace: ${JSON.stringify(file)}`
    );
    assert.ok(!/console\.log|diagnoseHarness\(|require\(/.test(file), `code expression leaked into write set: ${file}`);
  }
}

function assertCoverageAssigned(plan) {
  assert.deepEqual(plan.exactFileCoverage.uncovered, [], 'no declared Exact file may remain uncovered');
  for (const entry of plan.exactFileCoverage.entries || []) {
    assert.equal(entry.status, 'assigned', `${entry.path} must be assigned`);
    assert.ok(Array.isArray(entry.tasks) && entry.tasks.length > 0, `${entry.path} must name its assigning task`);
    for (const taskId of entry.tasks) {
      const task = (plan.tasks || []).find((candidate) => candidate.id === taskId);
      assert.ok(task, `assigning task ${taskId} exists`);
      assert.ok((task.targetFiles || []).includes(entry.path), `${taskId} carries ${entry.path}`);
    }
  }
}

function runPreview(specContent, slug) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00202-dag-preview-'));
  const specPath = path.join(dir, `${slug}.md`);
  fs.writeFileSync(specPath, specContent);
  try {
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const result = spawnSync(
      process.execPath,
      [SDW_RUN, 'dag', 'preview', '--spec', specPath, '--root', REPO_ROOT, '--json'],
      { encoding: 'utf8', env, maxBuffer: 10 * 1024 * 1024 }
    );
    assert.equal(result.status, 0, `dag preview exited ${result.status}: ${result.stderr}${result.stdout}`);
    return JSON.parse(result.stdout);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// ------------------------------------------------------------------ AC1 ---

test('AC1: inline code expressions and invalid path tokens never enter task write sets', () => {
  const slug = '00999-dag-extract-sanitize';
  const content = buildSpec({
    slug,
    criteria: [
      `- AC1: The system shall diagnose \`skills/sdw-run/scripts/harness_adapters.cjs\` using \`${CODE_EXPRESSION})\` output.`
    ],
    body: [
      '### Architectural Design',
      '',
      `The diagnostic probe \`${CODE_EXPRESSION}\` must stay out of write sets.`,
      '',
      "Invalid path tokens `skills/sdw-config/scripts/(paren).cjs`, `skills/sdw-config/scripts/'quoted'.cjs`, `skills/sdw-config/scripts/it's-config.cjs`, and `skills/sdw-config/scripts/with space.cjs` are prose only.",
      ''
    ]
  });

  const plan = dagPlanner.generateDagPlan(content, {
    slug,
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true
  });

  assert.notEqual(plan.refused, true, `valid declared path must keep the plan runnable: ${plan.error || ''}`);
  const files = allWriteSets(plan);
  assert.ok(
    files.includes('skills/sdw-run/scripts/harness_adapters.cjs'),
    'valid declared project path stays in the write set'
  );
  assertValidWriteSets(plan);
});

test('AC1: ordered-step extraction rejects inline code expressions from its write set', () => {
  const slug = '00999-dag-ordered-sanitize';
  const content = buildSpec({
    slug,
    criteria: ['- AC1: The system shall keep the widget deterministic.'],
    orderedSteps: [
      `1. **Sanitize the probe.** Edit \`skills/sdw-run/scripts/harness_adapters.cjs\` and remove the probe \`${CODE_EXPRESSION})\`. Done when: only valid project paths remain.`
    ]
  });

  const plan = dagPlanner.generateDagPlan(content, {
    slug,
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true
  });

  assert.notEqual(plan.refused, true, `valid ordered-step deliverable must plan: ${plan.error || ''}`);
  assert.ok(
    allWriteSets(plan).includes('skills/sdw-run/scripts/harness_adapters.cjs'),
    'valid ordered-step path stays in the write set'
  );
  assertValidWriteSets(plan);
});

// ------------------------------------------------------------------ AC2 ---

test('AC2: declared Exact files not in any task are assigned to an overflow task within dag.maxUnits', () => {
  const slug = '00999-dag-exact-overflow';
  const declared = ['GLOSSARY.md', 'README.md', 'FEATURES.md'];
  const content = buildSpec({
    slug,
    criteria: [
      '- AC1: The system shall keep the widget deterministic.',
      '- AC2: The system shall report the widget summary.'
    ],
    exactFiles: declared
  });

  const plan = dagPlanner.generateDagPlan(content, {
    slug,
    blueprint: { targetFiles: ['skills/sdw-config/scripts/sdw_config.cjs'] },
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true,
    dag: { maxUnits: 4, maxAcsPerUnit: 5, maxFilesPerUnit: 3 }
  });

  assert.notEqual(plan.refused, true, `declared Exact files must be covered, not refused: ${plan.error || ''}`);
  assertCoverageAssigned(plan);
  assert.deepEqual(plan.exactFileCoverage.exactFiles, declared, 'coverage preserves declaration order');
  const files = allWriteSets(plan);
  for (const file of declared) {
    assert.ok(files.includes(file), `${file} must land in a task write set`);
  }
  const overflow = (plan.tasks || []).find((task) =>
    declared.every((file) => (task.targetFiles || []).includes(file))
  );
  assert.ok(overflow, 'leftover declared files land together in a dedicated overflow task');
  assert.deepEqual(
    overflow.targetFiles.filter((file) => declared.includes(file)),
    declared,
    'overflow assignment is deterministic in declared order'
  );
  assert.ok((plan.tasks || []).length >= 2, 'overflow gets a dedicated task');
  assert.ok((plan.tasks || []).length <= 4, 'overflow task stays within dag.maxUnits');
  assert.equal(plan.error, undefined, 'coverage within the cap is not a split-required refusal');
});

test('AC2: split-required is reported only when coverage still exceeds dag.maxUnits after overflow', () => {
  const slug = '00999-dag-exact-overcap';
  const content = buildSpec({
    slug,
    criteria: [
      '- AC1: The system shall keep the widget deterministic.',
      '- AC2: The system shall report the widget summary.'
    ],
    exactFiles: ['GLOSSARY.md', 'README.md', 'FEATURES.md']
  });

  const plan = dagPlanner.generateDagPlan(content, {
    slug,
    blueprint: { targetFiles: ['skills/sdw-config/scripts/sdw_config.cjs'] },
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true,
    dag: { maxUnits: 1, maxAcsPerUnit: 5, maxFilesPerUnit: 3 }
  });

  assert.equal(plan.refused, true, 'declared files past the unit cap refuse the plan');
  assert.match(String(plan.error || ''), /^split-required\b/, 'the refusal reports split-required');
  assert.notEqual(plan.reason, 'exact-files-uncovered', 'assignable declared paths are not reported as uncovered');
  assert.deepEqual(plan.tasks, []);
});

// ------------------------------------------------------------------ AC3 ---

function build199ShapedFixture() {
  return buildSpec({
    slug: '00999-00199-shaped-dag-preview',
    criteria: [
      '- AC1: When the environment carries `ANTIGRAVITY_CONVERSATION_ID`, the system shall classify the `antigravity` match as session evidence in `isSessionEvidence()`.',
      '- AC2: When both session markers are present, the system shall detect `antigravity` ahead of `opencode`.',
      '- AC3: When only the filesystem marker is present, the system shall detect `opencode` ahead of `antigravity`.',
      '- AC4: When the resolved effort is `default`, the system shall omit `--effort`.',
      '- AC5: When a valid effort is configured, the system shall emit `--effort <value>`.',
      '- AC6: When `formatDispatch()` targets `antigravity` for `skills/sdw-run/scripts/harness_adapters.cjs`, the system shall omit `--effort` for suffixed model IDs.',
      '- AC7: When `formatDispatch()` targets `antigravity`, the system shall include `--disable-slash-commands`.',
      '- AC8: When `formatDispatch()` targets `antigravity`, the system shall map read-only roles to `--mode plan`.',
      '- AC9: When `formatDispatch()` targets `antigravity`, the system shall map writer roles to `--mode accept-edits`.',
      '- AC10: Where a positive timeout is passed, the system shall emit `--print-timeout`.',
      '- AC11: When catalog sources are absent, the system shall query `agy models` in `skills/sdw-config/scripts/sdw_config.cjs`.',
      '- AC12: While `--models` is supplied, the system shall preserve catalog precedence in `skills/sdw-config/scripts/sdw_config.cjs`.',
      '- AC13: The system shall preserve existing dispatch command shapes for non-Antigravity adapters.',
      '- AC14: The system shall document Profiles A, B, and C in `skills/sdw-config/references/llm_config_migration.md`.',
      '- AC15: The system shall document the updated dispatch contract in `skills/sdw-run/references/orchestrator_protocol.md`.'
    ],
    orderedSteps: [
      '1. **Recognize session markers.** In `skills/sdw-run/scripts/harness_adapters.cjs`, extend `isSessionEvidence()`. Done when: markers classify correctly.',
      '2. **Harden command emission.** In `skills/sdw-run/scripts/harness_adapters.cjs`, update `formatDispatch()`. Done when: flags are valid.',
      '3. **Add catalog fallback.** In `skills/sdw-config/scripts/sdw_config.cjs`, update `resolveModelCatalog()`. Done when: fallback works.',
      '4. **Document profiles.** Update `skills/sdw-config/references/llm_config_migration.md`, `skills/sdw-run/references/orchestrator_protocol.md`, and `FEATURES.md`. Done when: docs match behavior.',
      '5. **Run verification.** Execute `npm test`. Done when: checks pass.'
    ],
    exactFiles: [
      'skills/sdw-run/scripts/harness_adapters.cjs',
      'skills/sdw-config/scripts/sdw_config.cjs',
      'skills/sdw-config/references/llm_config_migration.md',
      'skills/sdw-run/references/orchestrator_protocol.md',
      'FEATURES.md',
      'tests/sdw_harness_adapters.test.cjs',
      'tests/sdw_config_models.test.cjs'
    ],
    body: [
      '### Architectural Design',
      '',
      `The diagnostic probe \`node -e "${CODE_EXPRESSION}, null, 2))"\` must not become a target file.`,
      ''
    ]
  });
}

function build200ShapedFixture() {
  return buildSpec({
    slug: '00999-00200-shaped-dag-preview',
    criteria: [
      '- AC1: The system shall define `activeProfile` with default `"default"` in `.sdw/config.schema.json`.',
      '- AC2: The system shall define `profiles` in `skills/sdw-config/scripts/sdw_config.cjs` and both schema copies.',
      '- AC3: While the `default` profile is active, the system shall set all 9 roles to `"current"`.',
      '- AC4: While the `opencode` profile is active, the system shall resolve the opencode role models.',
      '- AC5: While the `antigravity` profile is active, the system shall resolve the antigravity role models.',
      '- AC6: When `sdw-config init` or `sdw-config sync` runs, the system shall materialize the profiles.',
      '- AC7: When `activeProfile` selects a profile, the system shall resolve its role model and effort.',
      '- AC8: When `llmConfig.<role>` sets a non-current model, the system shall prefer the override.',
      '- AC9: If `activeProfile` is unknown, then the system shall fail validation naming `activeProfile`.',
      '- AC10: If a profile has an invalid role or effort, then the system shall fail validation naming the profile entry.',
      '- AC11: When `sdw-config check` validates models, the system shall validate the active profile only.',
      '- AC12: When `activeProfile` changes mid-run, the system shall apply it on the next dispatch.',
      '- AC13: The system shall update `.sdw/config.json` with the profile entries.',
      '- AC14: The system shall synchronize `sdw-config` docs, `GLOSSARY.md`, `README.md`, `FEATURES.md`, and `docs/index.html` with the `activeProfile` and `profiles` contract.',
      '- AC15: The system shall pass the rules audit and `npm test`.'
    ],
    orderedSteps: [
      '1. **Extend config resolution.** In `skills/sdw-config/scripts/llm_config.cjs`, add profile resolution. Done when: resolution tests pass.',
      '2. **Update schema and validation.** In `skills/sdw-config/scripts/sdw_config.cjs`, update schemas and validation. Done when: init/sync round-trip passes.',
      '3. **Refresh dispatch config.** In `skills/sdw-run/scripts/sdw_run.cjs`, refresh per dispatch. Done when: mid-session edit applies.',
      '4. **Update config and docs.** Update `.sdw/config.json`, `skills/sdw-config/SKILL.md`, and `skills/sdw-config/references/config_spec.md`. Done when: config validates.',
      '5. **Synchronize root documentation and site.** Update `GLOSSARY.md`, `README.md`, `FEATURES.md`, and `docs/index.html`. Done when: site tests pass.',
      '6. **Author dedicated tests.** Create `tests/sdw_llm_profiles.test.cjs`. Done when: tests pass.'
    ],
    exactFiles: [
      'skills/sdw-config/scripts/llm_config.cjs',
      'skills/sdw-config/scripts/sdw_config.cjs',
      'skills/sdw-config/references/config.schema.json',
      '.sdw/config.schema.json',
      '.sdw/config.json',
      'skills/sdw-run/scripts/sdw_run.cjs',
      'skills/sdw-config/SKILL.md',
      'skills/sdw-config/references/config_spec.md',
      'skills/sdw-config/references/llm_config_migration.md',
      'GLOSSARY.md',
      'README.md',
      'FEATURES.md',
      'docs/index.html',
      'tests/sdw_llm_profiles.test.cjs'
    ]
  });
}

test('AC3: dag preview keeps 00199-shaped write sets valid and covered', () => {
  const plan = runPreview(build199ShapedFixture(), '00999-00199-shaped-dag-preview');

  assert.ok(!plan.refused, `00199-shaped preview must plan without refusal: ${plan.error || ''}`);
  assertCoverageAssigned(plan);
  assertValidWriteSets(plan);

  const implTasks = (plan.tasks || []).filter((task) => task.role !== 'test_author');
  const files = allWriteSets(plan);
  for (const required of [
    'skills/sdw-run/scripts/harness_adapters.cjs',
    'skills/sdw-config/scripts/sdw_config.cjs',
    'FEATURES.md'
  ]) {
    assert.ok(files.includes(required), `${required} must stay in a task write set`);
  }

  const ac6Tasks = implTasks.filter((task) => (task.coveredAcs || []).includes('AC6'));
  assert.ok(ac6Tasks.length > 0, 'plan carries the task covering AC6');
  assert.ok(
    ac6Tasks.some((task) => (task.targetFiles || []).includes('skills/sdw-run/scripts/harness_adapters.cjs')),
    'harness_adapters.cjs stays in its matching AC6 task write set'
  );

  const ac11Tasks = implTasks.filter((task) => (task.coveredAcs || []).includes('AC11'));
  assert.ok(ac11Tasks.length > 0, 'plan carries the task covering AC11');
  assert.ok(
    ac11Tasks.some((task) => (task.targetFiles || []).includes('skills/sdw-config/scripts/sdw_config.cjs')),
    'sdw_config.cjs stays in its matching AC11 task write set'
  );
});

test('AC3: dag preview keeps 00200-shaped Exact files covered in their matching task write sets', () => {
  const plan = runPreview(build200ShapedFixture(), '00999-00200-shaped-dag-preview');

  assert.ok(!plan.refused, `00200-shaped preview must plan without refusal: ${plan.error || ''}`);
  assertCoverageAssigned(plan);
  assertValidWriteSets(plan);

  const implTasks = (plan.tasks || []).filter((task) => task.role !== 'test_author');
  const files = allWriteSets(plan);
  for (const required of [
    'skills/sdw-config/scripts/sdw_config.cjs',
    'GLOSSARY.md',
    'README.md',
    'FEATURES.md'
  ]) {
    assert.ok(files.includes(required), `${required} must stay in a task write set`);
  }

  const ac14Tasks = implTasks.filter((task) => (task.coveredAcs || []).includes('AC14'));
  assert.ok(ac14Tasks.length > 0, 'plan carries the task covering AC14');
  for (const doc of ['GLOSSARY.md', 'README.md', 'FEATURES.md']) {
    assert.ok(
      ac14Tasks.some((task) => (task.targetFiles || []).includes(doc)),
      `${doc} stays in its matching AC14 task write set`
    );
  }

  const ac2Tasks = implTasks.filter((task) => (task.coveredAcs || []).includes('AC2'));
  assert.ok(ac2Tasks.length > 0, 'plan carries the task covering AC2');
  assert.ok(
    ac2Tasks.some((task) => (task.targetFiles || []).includes('skills/sdw-config/scripts/sdw_config.cjs')),
    'sdw_config.cjs stays in its matching AC2 task write set'
  );
});
