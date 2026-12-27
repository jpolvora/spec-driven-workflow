'use strict';

// Spec 00176 (issue 266): Step 3 DAG planning must account for ordered-step
// deliverables. An ordered step that names concrete files no acceptance
// criterion mentions still gets a task unit that owns those files and the
// step text. A deliverable that cannot be assigned to any task write set fails
// Step 3 with an `unmapped-ordered-step` refusal naming the step and the
// deliverable, instead of being silently dropped until judge or review.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const implementationRunnerForRiskPrompts = require('../skills/sdw-run/scripts/implementation_runner.cjs');
const specGrilling = require('../skills/sdw-run/scripts/spec_grilling.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const { installJudgeEnv } = require('./fixtures/judge_env.cjs');

installJudgeEnv();

const REPO_ROOT = path.resolve(__dirname, '..');
const SPEC_00175 = path.join(
  REPO_ROOT,
  '.sdw/specs/00175-us-265-feat-sdw-ship-pr-include-a-spec.md'
);

function buildSpec(criteria, orderedSteps, options = {}) {
  return [
    '---',
    `slug: ${options.slug || '00999-ordered-step-widget'}`,
    'title: "ordered-step widget"',
    '---',
    '# Specification',
    '',
    '## Description',
    'Exercises ordered-step DAG mapping.',
    '',
    '### Ordered steps',
    '',
    ...orderedSteps,
    '',
    '## Acceptance Criteria',
    ...criteria,
    ''
  ].join('\n');
}

function planFor(content, options = {}) {
  return dagPlanner.generateDagPlan(content, {
    slug: '00999-ordered-step-widget',
    targetRoot: REPO_ROOT,
    segregateTests: false,
    ...options
  });
}

function taskOwning(plan, files) {
  return plan.tasks.find((task) => files.every((file) => (task.targetFiles || []).includes(file)));
}

function serialized(value) {
  return JSON.stringify(value, (key, item) => (item === undefined ? null : item));
}

// AC1: an ordered-step documentation deliverable that no AC names must reach a
// task write set before Step 4 dispatch. The blueprint names only the
// production file, so the docs can reach the plan only through ordered-step
// mapping.
test('AC1: an uncovered ordered-step documentation deliverable gets a task unit owning its files', () => {
  const content = buildSpec(
    [
      '- AC1: The system shall add `fetchWidget` in `skills/widget/scripts/widget.cjs`.',
      '- AC2: The system shall keep the widget counter stable.'
    ],
    [
      '1. **Wire the helper.** Extend `skills/widget/scripts/widget.cjs` with `fetchWidget`.',
      '   Done when: the helper is callable.',
      '2. **Document the helper.** Update `docs/index.html` and',
      '   `skills/sdw-batch/references/batch_protocol.md` to describe the widget reference page;',
      '   regenerate the site.',
      '   Done when: the generated site reflects the helper.'
    ]
  );

  const plan = planFor(content, {
    blueprint: { targetFiles: ['skills/widget/scripts/widget.cjs'] }
  });

  assert.notEqual(plan.refused, true, 'plan is not refused');
  const docTask = taskOwning(plan, ['docs/index.html', 'skills/sdw-batch/references/batch_protocol.md']);
  assert.ok(docTask, 'a task unit owns both ordered-step documentation files');
});

// AC1: assigning the files alone is not enough; the ordered-step deliverable
// text must travel in the task brief so Step 4 knows what to deliver.
test('AC1: the task brief carries the ordered-step deliverable text', () => {
  const content = buildSpec(
    [
      '- AC1: The system shall add `fetchWidget` in `skills/widget/scripts/widget.cjs`.',
      '- AC2: The system shall keep the widget counter stable.'
    ],
    [
      '1. **Wire the helper.** Extend `skills/widget/scripts/widget.cjs` with `fetchWidget`.',
      '   Done when: the helper is callable.',
      '2. **Document the helper.** Update `docs/index.html` and',
      '   `skills/sdw-batch/references/batch_protocol.md` to describe the widget reference page;',
      '   regenerate the site.',
      '   Done when: the generated site reflects the helper.'
    ]
  );

  const plan = planFor(content, {
    blueprint: { targetFiles: ['skills/widget/scripts/widget.cjs'] }
  });

  assert.notEqual(plan.refused, true, 'plan is not refused');
  const docTask = taskOwning(plan, ['docs/index.html', 'skills/sdw-batch/references/batch_protocol.md']);
  assert.ok(docTask, 'a task unit owns the ordered-step documentation files');
  assert.match(
    serialized(docTask),
    /widget reference page/,
    'the ordered-step deliverable text is carried in the task brief'
  );
});

// AC1 regression (judge repro): the real Step 2 blueprint scans the whole
// specification, so docs/index.html is already in task-1's write set. That
// scan must not count as AC coverage: the step still gets its own unit
// carrying the deliverable text, and coverage maps step 2 to that unit.
test('AC1 regression: a whole-spec blueprint scan does not make an ordered step AC-covered', () => {
  const content = buildSpec(
    [
      '- AC1: The system shall add `fetchWidget` in `src/widget.cjs`.',
      '- AC2: The system shall keep the widget counter stable.'
    ],
    [
      '1. **Wire the helper.** Extend `src/widget.cjs` with `fetchWidget`.',
      '   Done when: the helper is callable.',
      '2. **Document the helper.** Update `docs/index.html` to describe the widget reference page.',
      '   Done when: the generated site reflects the helper.'
    ]
  );

  const blueprint = specGrilling.generateRefinementBlueprint(content);
  assert.ok(blueprint.targetFiles.includes('docs/index.html'), 'the Step 2 whole-spec scan already swept the step file in');
  const plan = planFor(content, { blueprint });

  assert.notEqual(plan.refused, true, 'plan is not refused');
  const docTask = plan.tasks.find((task) => task.orderedStepNumber === 2);
  assert.ok(docTask, 'the uncovered ordered step gets its own task unit despite the blueprint scan');
  assert.ok(docTask.targetFiles.includes('docs/index.html'), 'the ordered unit owns the step file');
  assert.match(serialized(docTask), /widget reference page/, 'the ordered unit brief carries the deliverable text');
  const coverage = coverageWithSteps(plan, 2);
  assert.equal(dispositionOf(coverage[1]).id, docTask.id, 'coverage maps step 2 to the unit carrying its deliverable');
});

// AC1 regression from the named producer: spec 00175 step 5 names protocol and
// site files that none of its acceptance criteria names. Those files must not
// vanish from the plan.
test('AC1: spec 00175 ordered step 5 documentation files are assigned to a task', () => {
  const content = fs.readFileSync(SPEC_00175, 'utf8');
  const plan = planFor(content, {
    slug: '00175-us-265-feat-sdw-ship-pr-include-a-spec',
    blueprint: { targetFiles: ['skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs'] }
  });

  assert.notEqual(plan.refused, true, 'spec 00175 plan is not refused');
  const docTask = taskOwning(plan, [
    'skills/sdw-ship-pr/references/ship_protocol.md',
    'docs/index.html'
  ]);
  assert.ok(docTask, 'step 5 protocol and site files are assigned to a task unit');
});

// AC2: an ordered-step deliverable whose only named path is a regeneration
// script is excluded from assignable targets, so it cannot enter any task
// write set. Step 3 must refuse with `unmapped-ordered-step` and name both the
// step number and the deliverable.
test('AC2: an unassignable ordered-step deliverable refuses Step 3 with unmapped-ordered-step', () => {
  const content = buildSpec(
    [
      '- AC1: The system shall add `fetchWidget` in `skills/widget/scripts/widget.cjs`.',
      '- AC2: The system shall keep the widget counter stable.'
    ],
    [
      '1. **Wire the helper.** Extend `skills/widget/scripts/widget.cjs` with `fetchWidget`.',
      '   Done when: the helper is callable.',
      '2. **Preserve the contract.** Keep the early return unchanged.',
      '   Done when: the existing tests pass.',
      '3. **Regenerate the site island.** Run `node scripts/build-site.cjs` to refresh the',
      '   skills-data island for the operator; no other file is changed.',
      '   Done when: the island reflects the helper.'
    ]
  );

  const plan = planFor(content, {
    blueprint: { targetFiles: ['skills/widget/scripts/widget.cjs'] }
  });

  assert.equal(plan.refused, true, 'Step 3 refuses the plan');
  assert.equal(plan.reason, 'unmapped-ordered-step', 'refusal reason is explicit');
  assert.deepEqual(plan.tasks, [], 'no Step 4 task is dispatched on refusal');
  const notice = serialized(plan);
  assert.match(notice, /step/i, 'notice names a step');
  assert.match(notice, /\b3\b/, 'notice names the step number');
  assert.match(notice, /skills-data island/, 'notice names the deliverable');
});

// AC2 adversarial sequence: a refused Step 3 must re-plan from the read-only
// specification after the deliverable gains an assignable file, and the
// corrected plan must own that file.
test('AC2 sequence: a corrected ordered-step deliverable re-plans and is covered', () => {
  const criteria = [
    '- AC1: The system shall add `fetchWidget` in `skills/widget/scripts/widget.cjs`.',
    '- AC2: The system shall keep the widget counter stable.'
  ];
  const before = buildSpec(criteria, [
    '1. **Publish the report.** Run `node scripts/build-site.cjs` to refresh the',
    '   skills-data island for the operator; no other file is changed.',
    '   Done when: the island reflects the helper.'
  ]);
  const refused = planFor(before, {
    blueprint: { targetFiles: ['skills/widget/scripts/widget.cjs'] }
  });
  assert.equal(refused.refused, true, 'first attempt refuses');
  assert.equal(refused.reason, 'unmapped-ordered-step');

  const after = buildSpec(criteria, [
    '1. **Publish the report.** Update `docs/index.html` to record the widget',
    '   reference page for the operator.',
    '   Done when: the report is published.'
  ]);
  const planned = planFor(after, {
    blueprint: { targetFiles: ['skills/widget/scripts/widget.cjs'] }
  });
  assert.notEqual(planned.refused, true, 'corrected specification plans');
  assert.ok(taskOwning(planned, ['docs/index.html']), 'corrected deliverable is covered by a task');
});

// ---------------------------------------------------------------------------
// AC3: Step 3 plan output records ordered-step coverage (spec 00176).
//
// The coverage field name is an implementation choice, so these tests locate
// the record structurally: an array of per-step entries where each entry has a
// step number and either a covering task id or a refusal reason. The record is
// asserted on the planner plan, on the refusal plan, and on the Step 3 state
// output so judge scoring or Step 7 review are not the first detectors.
// ---------------------------------------------------------------------------

const COVERAGE_DISPOSITION_KEYS = ['task', 'taskId', 'coveredBy', 'coveringTask', 'tasks', 'reason', 'status', 'refusal', 'notice'];

function looksLikeCoverageEntry(entry) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return false;
  const stepValue = entry.step !== undefined ? entry.step
    : entry.stepNumber !== undefined ? entry.stepNumber
    : entry.number !== undefined ? entry.number
    : entry.orderedStep;
  const hasStep = typeof stepValue === 'number'
    || (stepValue && typeof stepValue === 'object' && typeof stepValue.number === 'number');
  const hasDisposition = COVERAGE_DISPOSITION_KEYS.some(
    (key) => entry[key] !== undefined && entry[key] !== null
  );
  return hasStep && hasDisposition;
}

function coverageEntriesOf(carrier) {
  const found = [];
  const seen = new WeakSet();
  const visit = (value, key) => {
    if (!value || typeof value !== 'object' || seen.has(value)) return;
    seen.add(value);
    if (Array.isArray(value)) {
      if (value.length > 0 && value.every(looksLikeCoverageEntry)) found.push({ key, entries: value });
      for (const item of value) visit(item, key);
      return;
    }
    for (const [childKey, child] of Object.entries(value)) visit(child, childKey);
  };
  visit(carrier, null);
  return found;
}

function stepNumberOf(entry) {
  const value = entry.step !== undefined ? entry.step
    : entry.stepNumber !== undefined ? entry.stepNumber
    : entry.number !== undefined ? entry.number
    : entry.orderedStep;
  return typeof value === 'number' ? value : (value && value.number);
}

function dispositionOf(entry) {
  const task = entry.task !== undefined ? entry.task
    : entry.taskId !== undefined ? entry.taskId
    : entry.coveredBy !== undefined ? entry.coveredBy
    : entry.coveringTask !== undefined ? entry.coveringTask
    : (Array.isArray(entry.tasks) && entry.tasks.length > 0 ? entry.tasks[0] : undefined);
  if (task !== undefined && task !== null) return { kind: 'task', id: String(task) };
  const reason = entry.reason !== undefined ? entry.reason
    : entry.refusal !== undefined ? entry.refusal
    : entry.notice !== undefined ? entry.notice
    : entry.status;
  return { kind: 'notice', reason: String(reason === undefined ? '' : reason) };
}

function coverageWithSteps(carrier, count) {
  const candidates = coverageEntriesOf(carrier)
    .map(({ entries }) => entries)
    .filter((entries) => entries.length === count);
  assert.ok(candidates.length > 0, `carrier records one coverage entry per ordered step (${count})`);
  return candidates[0];
}

// AC3: every ordered step maps to a covering task, including the uncovered
// documentation step that earns its own unit. No step is silently dropped.
test('AC3: the Step 3 plan records coverage for every ordered step with its covering task', () => {
  const content = buildSpec(
    [
      '- AC1: The system shall add `fetchWidget` in `skills/widget/scripts/widget.cjs`.',
      '- AC2: The system shall keep the widget counter stable.'
    ],
    [
      '1. **Wire the helper.** Extend `skills/widget/scripts/widget.cjs` with `fetchWidget`.',
      '   Done when: the helper is callable.',
      '2. **Document the helper.** Update `docs/index.html` and',
      '   `skills/sdw-batch/references/batch_protocol.md` to describe the widget reference page.',
      '   Done when: the generated site reflects the helper.',
      '3. **Record the decision.** Update `FEATURES.md` with the widget reference page note.',
      '   Done when: the feature list names the helper.'
    ]
  );

  const plan = planFor(content, {
    blueprint: { targetFiles: ['skills/widget/scripts/widget.cjs'] }
  });

  assert.notEqual(plan.refused, true, 'plan is not refused');
  const coverage = coverageWithSteps(plan, 3);
  assert.deepEqual(coverage.map(stepNumberOf), [1, 2, 3], 'coverage follows ordered-step order');

  const expectedFiles = [
    ['skills/widget/scripts/widget.cjs'],
    ['docs/index.html', 'skills/sdw-batch/references/batch_protocol.md'],
    ['FEATURES.md']
  ];
  for (const [index, files] of expectedFiles.entries()) {
    const disposition = dispositionOf(coverage[index]);
    assert.equal(disposition.kind, 'task', `step ${index + 1} maps to a covering task`);
    const task = plan.tasks.find((candidate) => candidate.id === disposition.id);
    assert.ok(task, `step ${index + 1} names a task present in the plan`);
    for (const file of files) {
      assert.ok((task.targetFiles || []).includes(file), `covering task ${task.id} owns ${file}`);
    }
  }
});

// AC3 adversarial path: the coverage record must still enumerate every ordered
// step when one of them is unassignable, mapping that step to the
// `unmapped-ordered-step` notice instead of only exposing a single reason.
test('AC3: an unmapped-ordered-step refusal still records coverage for every ordered step', () => {
  const content = buildSpec(
    [
      '- AC1: The system shall add `fetchWidget` in `skills/widget/scripts/widget.cjs`.',
      '- AC2: The system shall keep the widget counter stable.'
    ],
    [
      '1. **Wire the helper.** Extend `skills/widget/scripts/widget.cjs` with `fetchWidget`.',
      '   Done when: the helper is callable.',
      '2. **Document the helper.** Update `docs/index.html` to describe the widget reference page.',
      '   Done when: the generated site reflects the helper.',
      '3. **Regenerate the site island.** Run `node scripts/build-site.cjs` to refresh the',
      '   skills-data island for the operator; no other file is changed.',
      '   Done when: the island reflects the helper.'
    ]
  );

  const plan = planFor(content, {
    blueprint: { targetFiles: ['skills/widget/scripts/widget.cjs'] }
  });

  assert.equal(plan.refused, true, 'Step 3 refuses the plan');
  assert.equal(plan.reason, 'unmapped-ordered-step', 'refusal reason is explicit');
  const coverage = coverageWithSteps(plan, 3);
  assert.deepEqual(coverage.map(stepNumberOf), [1, 2, 3], 'coverage names all three steps');
  assert.equal(dispositionOf(coverage[0]).kind, 'task', 'step 1 maps to a task');
  assert.equal(dispositionOf(coverage[1]).kind, 'task', 'step 2 maps to a task');
  const refused = dispositionOf(coverage[2]);
  assert.equal(refused.kind, 'notice', 'step 3 maps to a refusal notice');
  assert.match(refused.reason, /unmapped-ordered-step/, 'the notice is the unmapped-ordered-step reason');
});

// AC2/AC3 regression (judge repro): a command-led step is not exempt from
// the output-deliverable check. "Run ... to regenerate ..." names only the
// regeneration script, so Step 3 must refuse naming the step, and coverage
// must map the step to the notice instead of a task owning no such file.
test('AC2/AC3: a command-led regeneration step refuses and maps to the notice, never a bogus task', () => {
  const content = buildSpec(
    [
      '- AC1: The system shall add `fetchWidget` in `skills/widget/scripts/widget.cjs`.',
      '- AC2: The system shall keep the widget counter stable.'
    ],
    [
      '1. **Wire the helper.** Extend `skills/widget/scripts/widget.cjs` with `fetchWidget`.',
      '   Done when: the helper is callable.',
      '2. Run `node scripts/build-site.cjs` to regenerate the skills-data island for the operator.',
      '   Done when: the island reflects the helper.'
    ]
  );

  const plan = planFor(content, {
    blueprint: { targetFiles: ['skills/widget/scripts/widget.cjs'] }
  });

  assert.equal(plan.refused, true, 'Step 3 refuses the plan');
  assert.equal(plan.reason, 'unmapped-ordered-step', 'refusal reason is explicit');
  assert.deepEqual(plan.tasks, [], 'no Step 4 task is dispatched on refusal');
  const notice = serialized(plan);
  assert.match(notice, /\b2\b/, 'notice names the step number');
  assert.match(notice, /skills-data island/, 'notice names the deliverable');
  const coverage = coverageWithSteps(plan, 2);
  assert.equal(dispositionOf(coverage[0]).kind, 'task', 'step 1 maps to a task');
  assert.equal(coverage[1].taskId, undefined, 'step 2 names no covering task');
  const refused = dispositionOf(coverage[1]);
  assert.equal(refused.kind, 'notice', 'step 2 maps to a refusal notice');
  assert.match(refused.reason, /unmapped-ordered-step/, 'the notice is the unmapped-ordered-step reason');
});

// CR-001 false-refusal shape: "generate" as an adjective in validation prose
// must not be read as an output promise. A pure validation step naming only a
// command path keeps the pre-existing plan and maps to the first impl unit,
// contributing no file to any task write set.
test('CR-001: a validation step mentioning "generated" stays planned and maps to the first implementation unit', () => {
  const content = buildSpec(
    [
      '- AC1: The system shall add `fetchWidget` in `src/widget.cjs`.',
      '- AC2: The system shall keep the widget counter stable.'
    ],
    [
      '1. **Wire the helper.** Extend `src/widget.cjs` with `fetchWidget`.',
      '   Done when: the helper is callable.',
      '2. **Run site tests.** Run `node --test tests/sdw_site.test.cjs` to verify the generated skills data island.',
      '   Done when: the site tests pass.'
    ]
  );

  const plan = planFor(content, { blueprint: { targetFiles: ['src/widget.cjs'] } });

  assert.notEqual(plan.refused, true, 'a pure validation step does not refuse the plan');
  assert.deepEqual(plan.tasks.map((task) => task.id), ['task-1'], 'the pre-existing single unit stays intact');
  const coverage = coverageWithSteps(plan, 2);
  const disposition = dispositionOf(coverage[1]);
  assert.equal(disposition.kind, 'task', 'the validation step maps to a covering task');
  const coveringTask = plan.tasks.find((task) => task.id === disposition.id);
  assert.ok(coveringTask, 'the covering task exists in the plan');
  assert.deepEqual(coveringTask.targetFiles, ['src/widget.cjs'], 'the validation command adds no write-set file');
});

// CR-001 missed-refusal shape: a command-only output step led by "Build"
// promises an artifact but names no assignable file. Its output verb is in a
// bold label ("**Build the island.**") and in the leading action, with no
// `to <verb>` purpose clause, so Step 3 must still refuse (00176 AC2).
test('CR-001: a command-only "Build the site island" step refuses Step 3 and maps to the notice', () => {
  const content = buildSpec(
    [
      '- AC1: The system shall add `fetchWidget` in `src/widget.cjs`.',
      '- AC2: The system shall keep the widget counter stable.'
    ],
    [
      '1. **Wire the helper.** Extend `src/widget.cjs` with `fetchWidget`.',
      '   Done when: the helper is callable.',
      '2. **Build the island.** Build the site island with `node scripts/build-site.cjs`.',
      '   Done when: the island reflects the helper.'
    ]
  );

  const plan = planFor(content, { blueprint: { targetFiles: ['src/widget.cjs'] } });

  assert.equal(plan.refused, true, 'the command-only output step refuses Step 3');
  assert.equal(plan.reason, 'unmapped-ordered-step', 'the refusal reason is explicit');
  assert.deepEqual(plan.tasks, [], 'no Step 4 task is dispatched on refusal');
  const coverage = coverageWithSteps(plan, 2);
  assert.equal(dispositionOf(coverage[0]).kind, 'task', 'step 1 still maps to a task');
  const refused = dispositionOf(coverage[1]);
  assert.equal(refused.kind, 'notice', 'step 2 maps to a refusal notice');
  assert.match(refused.reason, /unmapped-ordered-step/, 'the notice is the unmapped-ordered-step reason');
});

// A canonical-format spec (H1 matches the frontmatter title and exactly one
// `## Implementation Plan` heading) for the full cmdRun consumer tests.
function fullRunSpec(slug, criteria, orderedSteps) {
  const title = `Ordered step widget ${slug}`;
  return [
    '---',
    'id: "999"',
    `slug: ${slug}`,
    `title: "${title}"`,
    'type: feature',
    'status: ready-to-implement',
    'specDate: 2026-12-16',
    '---',
    `# ${title}`,
    '',
    'Goal: Exercise ordered-step coverage in the Step 3 plan output.',
    'Why: Coverage must surface before judge scoring and Step 7 review.',
    'User-visible change: Uncovered ordered steps stop at Step 3.',
    'Scope: This fixture.',
    'Out of scope: Legacy spec formats.',
    'Human-owned decisions: Canonical format only.',
    '',
    '## Implementation Plan',
    '',
    '### Ordered steps',
    '',
    ...orderedSteps,
    '',
    '### Acceptance Criteria',
    '',
    ...criteria,
    '',
    '## Invariants & Edge Cases',
    '',
    '- Producers: this fixture.',
    '- Consumers: the Step 3 plan output.',
    '- Ordering keys: ordered-step order.',
    '- Legacy data: none.',
    '- Multi-attempt and failure-after-success sequences: repeated planning stays stable.',
    '',
    '### Validation commands',
    '',
    '- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`',
    ''
  ].join('\n');
}

function setupFullRepo(specContent, slug) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ordered-step-'));
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.writeFileSync(path.join(specsDir, `${slug}.md`), specContent, 'utf8');
  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
  execSync('git add .sdw', { cwd: root, stdio: 'ignore' });
  execSync('git commit -qm "baseline"', { cwd: root, stdio: 'ignore' });
  return root;
}

function captureLogs(fn) {
  const logs = [];
  const origLog = console.log;
  const origErr = console.error;
  console.log = (...args) => logs.push(args.join(' '));
  console.error = (...args) => logs.push(args.join(' '));
  try {
    return { result: fn(), logs };
  } finally {
    console.log = origLog;
    console.error = origErr;
  }
}

// AC3 consumer: the Step 3 state output is what judge and review read. The
// coverage record from generateDagPlan must be carried there unchanged.
test('AC3: the Step 3 state output carries one coverage entry per ordered step', () => {
  const slug = '00999-ordered-state';
  const specPath = `.sdw/specs/${slug}.md`;
  const content = fullRunSpec(slug, [
    '- AC1: The system shall add `fetchWidget` in `src/widget.cjs`.',
    '- AC2: The system shall keep the widget counter stable.'
  ], [
    '1. **Wire the helper.** Extend `src/widget.cjs` with `fetchWidget`.',
    '   Done when: the helper is callable.',
    '2. **Document the helper.** Update `FEATURES.md` with the widget reference page.',
    '   Done when: the feature list names the helper.'
  ]);
  const root = setupFullRepo(content, slug);
  try {
    const { result } = captureLogs(() => sdwRun.cmdRun({
      root,
      specPath,
      skipReview: true,
      skipPr: true,
      segregateTests: false
    }));
    assert.equal(result, 4, 'a covered plan pauses at dispatch');
    const state = stateManager.findLatestRunState(root);
    assert.equal(state.steps[3].status, 'completed');
    const coverage = coverageWithSteps(state.steps[3].output, 2);
    assert.deepEqual(coverage.map(stepNumberOf), [1, 2]);
    for (const entry of coverage) {
      assert.equal(dispositionOf(entry).kind, 'task', 'each ordered step maps to a covering task');
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// AC3 refusal surface: refuseDagPlan prints an unmapped-ordered-step notice that
// names the step number and deliverable and leaves no Step 4 dispatch.
test('AC3: an unmapped-ordered-step refusal prints the notice and dispatches no task', () => {
  const slug = '00999-ordered-refused';
  const specPath = `.sdw/specs/${slug}.md`;
  const content = fullRunSpec(slug, [
    '- AC1: The system shall add `fetchWidget` in `src/widget.cjs`.',
    '- AC2: The system shall keep the widget counter stable.'
  ], [
    '1. **Regenerate the site island.** Run `node scripts/build-site.cjs` to refresh the',
    '   skills-data island for the operator; no other file is changed.',
    '   Done when: the island reflects the helper.'
  ]);
  const root = setupFullRepo(content, slug);
  try {
    const { result, logs } = captureLogs(() => sdwRun.cmdRun({
      root,
      specPath,
      skipReview: true,
      skipPr: true,
      segregateTests: false
    }));
    assert.equal(result, 1, 'the run fails at Step 3');
    const output = logs.join('\n');
    const refusalLine = output.split('\n').find((line) => /DAG plan refused \(unmapped-ordered-step\)/.test(line));
    assert.ok(refusalLine, 'console names the unmapped-ordered-step refusal reason');
    assert.match(refusalLine, /\b1\b/, 'the refusal notice names the step number');
    assert.match(refusalLine, /skills-data island/, 'the refusal notice names the deliverable');
    const state = stateManager.findLatestRunState(root);
    assert.equal(state.steps[3].status, 'failed');
    assert.deepEqual(state.dagTasks || [], [], 'no Step 4 task is dispatched');
    const coverage = coverageWithSteps(state.steps[3].output, 1);
    assert.match(dispositionOf(coverage[0]).reason, /unmapped-ordered-step/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00176 AC8: pin the spec 00175 shape from the named producer file: six
// acceptance criteria whose ordered documentation steps (step 5) yield
// covering DAG tasks rather than being silently dropped until judge or review.
// ---------------------------------------------------------------------------

test('00176 AC8: the six-criterion spec 00175 shape maps every ordered documentation step to a covering task', () => {
  const content = fs.readFileSync(SPEC_00175, 'utf8');
  assert.equal(dagPlanner.parseAcceptanceCriteria(content).length, 6, 'the pinned producer has six criteria');

  const plan = planFor(content, {
    slug: '00175-us-265-feat-sdw-ship-pr-include-a-spec',
    blueprint: { targetFiles: ['skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs'] }
  });

  assert.notEqual(plan.refused, true, 'the six-criterion spec plans without refusal');
  const coverage = coverageWithSteps(plan, 5);
  assert.deepEqual(coverage.map(stepNumberOf), [1, 2, 3, 4, 5], 'coverage names all five ordered steps');
  for (const entry of coverage) {
    const disposition = dispositionOf(entry);
    assert.equal(disposition.kind, 'task', `ordered step ${stepNumberOf(entry)} maps to a covering task`);
    assert.ok(plan.tasks.find((task) => task.id === disposition.id), 'the covering task is present in the plan');
  }

  const step5Task = plan.tasks.find((task) => task.id === dispositionOf(coverage[4]).id);
  for (const file of [
    'skills/sdw-ship-pr/references/ship_protocol.md',
    'FEATURES.md',
    'docs/index.html'
  ]) {
    assert.ok(step5Task.targetFiles.includes(file), `the ordered documentation step owns ${file}`);
  }
});

// ---------------------------------------------------------------------------
// 00420 AC3: mapped negative scenarios and invariants travel into task
// prompts. The fixture's negative scenario is the 00407 symlink-escaping
// conformance scenario named by the specification: prompt tests for a spec
// carrying that scenario must show the risk obligation in implementation,
// test-author, and turbo task prompts, linked to its cited acceptance
// criterion.
// ---------------------------------------------------------------------------

const RISK_SYMLINK_SCENARIO = 'A conformance file symlink escaping the project root must fail closed with exit code 2 and no file execution.';
const RISK_INVARIANT_TEXT = 'Repeated planning of the same specification returns identical risk ids deterministically.';

function riskObligationSpec(slug) {
  const title = `Risk obligation widget ${slug}`;
  return [
    '---',
    'id: "998"',
    `slug: ${slug}`,
    `title: "${title}"`,
    'type: feature',
    'status: ready-to-implement',
    'specDate: 2026-12-27',
    '---',
    `# ${title}`,
    '',
    'Goal: Exercise mapped risk obligations in Step 4 task prompts.',
    'Why: Risks must reach the workers that verify them.',
    'User-visible change: Mapped negative scenarios and invariants appear in task prompts.',
    'Scope: This fixture.',
    'Out of scope: Legacy prompt shapes.',
    'Human-owned decisions: None.',
    '',
    '## Implementation Plan',
    '',
    '### Ordered steps',
    '',
    '1. **Wire the helper.** Extend `src/widget.cjs` with `fetchWidget`.',
    '   Done when: the helper is callable.',
    '',
    '### Acceptance Criteria',
    '',
    '- AC1: The system shall add `fetchWidget` in `src/widget.cjs`.',
    '- AC2: The system shall keep the widget counter stable.',
    '',
    '## Invariants & Edge Cases',
    '',
    '- Producers: this fixture.',
    '- Consumers: the Step 4 task prompts.',
    `- INV1 (AC1): ${RISK_INVARIANT_TEXT}`,
    '',
    '### Negative scenarios',
    '',
    `- NS1 (AC2): ${RISK_SYMLINK_SCENARIO}`,
    '',
    '### Validation commands',
    '',
    '- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`',
    ''
  ].join('\n');
}

function riskPlan(slug) {
  return planFor(riskObligationSpec(slug), {
    slug,
    blueprint: { targetFiles: ['src/widget.cjs'] }
  });
}

function renderRiskPrompt(task, overrides = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-risk-prompt-'));
  try {
    const rendered = dagPlanner && implementationRunnerForRiskPrompts.renderTaskPrompt({
      targetRoot: dir,
      specSlug: '00999-risk-obligations',
      runId: 'run-00999-risk',
      task: { ...task, ...overrides },
      specAcs: [
        { id: 'AC1', text: 'The system shall add `fetchWidget` in `src/widget.cjs`.' },
        { id: 'AC2', text: 'The system shall keep the widget counter stable.' }
      ]
    });
    return fs.readFileSync(rendered.promptFileAbs, 'utf8');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function riskSectionOf(prompt) {
  const start = prompt.indexOf('## Risk Obligations');
  return start === -1 ? '' : prompt.slice(start);
}

test('00420 AC3: the Step 3 plan attaches mapped negative scenarios and invariants to the tasks covering their cited ACs', () => {
  const plan = riskPlan('00999-risk-obligations');
  assert.notEqual(plan.refused, true, 'plan is not refused');
  const notice = serialized(plan);
  assert.match(notice, /escaping the project root/, 'the plan carries the mapped negative scenario');
  assert.match(notice, /identical risk ids/, 'the plan carries the mapped invariant');
  const riskTask = plan.tasks.find((task) => serialized(task).includes('escaping the project root'));
  assert.ok(riskTask, 'a task covering the scenario-cited AC carries the negative scenario obligation');
  assert.ok((riskTask.coveredAcs || []).includes('AC2'), 'the carrying task covers the scenario-cited AC');
});

test('00420 AC3: implementation, test-author, and turbo task prompts include mapped risk obligations linked to their cited ACs', () => {
  const plan = riskPlan('00999-risk-obligations');
  assert.notEqual(plan.refused, true, 'plan is not refused');
  const riskTask = plan.tasks.find((task) => serialized(task).includes('escaping the project root'))
    || taskOwning(plan, ['src/widget.cjs']);
  assert.ok(riskTask, 'a planner task carries the risk obligations into prompt rendering');

  const variants = [
    ['implementation', { role: 'implementation' }],
    ['test-author', { role: 'test_author' }],
    ['turbo', { role: 'implementation', turbo: true }]
  ];
  for (const [label, overrides] of variants) {
    const prompt = renderRiskPrompt(riskTask, overrides);
    const section = riskSectionOf(prompt);
    assert.notEqual(section, '', `the ${label} prompt carries a ## Risk Obligations section`);
    assert.match(section, /escaping the project root/, `the ${label} prompt names the mapped negative scenario`);
    assert.match(section, /AC2/, `the ${label} prompt links the scenario to its cited acceptance criterion`);
    assert.match(section, /identical risk ids/, `the ${label} prompt names the mapped invariant`);
    assert.match(section, /AC1/, `the ${label} prompt links the invariant to its cited acceptance criterion`);
  }
});

// ---------------------------------------------------------------------------
// 00420 AC9: when rendering implementation instructions for a specification
// that removes or renames a config role, key, or CLI token, the rendered task
// prompt must require a repository-wide retired-token search across skills/,
// docs, and tests/, and must require the worker to report the sweep result in
// its evidence (issue #415: eight stale "orch" entries survived in two
// sdw-config reference docs because no gate required the sweep).
// Failing-first tests; no production code is modified here.
// ---------------------------------------------------------------------------

const RETIRED_TOKEN_SPEC = [
  '---',
  'id: "997"',
  'slug: 00998-retired-token-sweep',
  'title: "Retired token sweep widget"',
  'type: feature',
  'status: ready-to-implement',
  'specDate: 2026-12-27',
  '---',
  '# Retired Token Sweep Widget',
  '',
  'Goal: Exercise the retired-token sweep obligation in Step 4 task prompts.',
  'Why: Removed or renamed tokens must not survive anywhere in the repository.',
  'User-visible change: Task prompts require a repository-wide retired-token search.',
  'Scope: This fixture.',
  'Out of scope: Legacy prompt shapes.',
  'Human-owned decisions: None.',
  '',
  '## Implementation Plan',
  '',
  '### Ordered steps',
  '',
  '1. **Remove the retired role.** Remove the `orch` config role from `.sdw/config.json`, the schema, and all runtime consumers.',
  '   Done when: no `orch` reference survives.',
  '',
  '### Acceptance Criteria',
  '',
  '- AC1: The system shall remove the retired `orch` config role from runtime, schema, and `.sdw/config.json`.',
  '',
  '## Invariants & Edge Cases',
  '',
  '- Producers: this fixture.',
  '- Consumers: the Step 4 task prompts.',
  '',
  '### Negative scenarios',
  '',
  '- NS1 (AC1): A surviving `orch` reference anywhere in the repository must fail the delivery gates.',
  '',
  '### Validation commands',
  '',
  '- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`',
  ''
].join('\n');

test('00420 AC9: the implementation prompt for a spec removing a config role requires the repository-wide retired-token sweep reported in evidence', () => {
  const plan = planFor(RETIRED_TOKEN_SPEC, {
    slug: '00998-retired-token-sweep',
    blueprint: { targetFiles: ['.sdw/config.json'] }
  });
  assert.notEqual(plan.refused, true, 'the removal spec plans without refusal');
  const removalTask = plan.tasks.find((task) => (task.coveredAcs || []).includes('AC1'))
    || taskOwning(plan, ['.sdw/config.json']);
  assert.ok(removalTask, 'a planner task covers the removal criterion');

  const prompt = renderRiskPrompt(removalTask, { role: 'implementation' });

  assert.match(prompt, /retired[- ]token/i, 'the prompt requires a retired-token sweep');
  assert.match(prompt, /repository[- ]wide/i, 'the sweep is a repository-wide search');
  assert.match(prompt, /skills\//, 'the sweep covers the skills/ tree');
  assert.match(prompt, /\bdocs?\b|documentation/i, 'the sweep covers documentation');
  assert.match(prompt, /tests?\//, 'the sweep covers the tests/ tree');
  assert.match(
    prompt,
    /report[\s\S]{0,300}evidence|evidence[\s\S]{0,300}report/i,
    'the prompt requires the sweep result to be reported in worker evidence'
  );
});
