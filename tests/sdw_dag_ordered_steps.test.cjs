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

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');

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
