'use strict';

// Spec 00202 review round 5 regressions:
// CR-501 canonical human-area and validation headings leak prose targets,
// CR-502 Exact-files heading paragraph parses indented code lines,
// CR-503 prohibition lexicon gaps leak negated paths,
// CR-504 prose-only predicate drops affirmative siblings and misses markers,
// CR-505 clause boundaries break on filler adverbs and unlisted verbs,
// CR-506 Exact test file is owned by both test-author and ordered-step tasks.

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const specGrilling = require('../skills/sdw-run/scripts/spec_grilling.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const TARGET = 'skills/sdw-config/scripts/sdw_config.cjs';
const RULES = 'skills/sdw-rules/scripts/sdw_rules.cjs';

function allWriteSets(plan) {
  return [...new Set((plan.tasks || []).flatMap((task) => task.targetFiles || []))];
}

function buildSpec({ slug, title = slug, criteria, exactFiles = [], orderedSteps = [], body = [] }) {
  const lines = [
    '---',
    `slug: ${slug}`,
    `title: "${title}"`,
    '---',
    `# ${title}`,
    '',
    '### Acceptance Criteria',
    ...criteria,
    ''
  ];
  if (exactFiles.length > 0) {
    lines.push('### Exact files and symbols', ...exactFiles.map((file) => `- \`${file}\`: fixture symbol`), '');
  }
  if (orderedSteps.length > 0) {
    lines.push('### Ordered steps', ...orderedSteps, '');
  }
  lines.push(...body);
  return lines.join('\n');
}

function assertScans(content, slug, { expected = [], forbidden = [] }, label = '') {
  const referenced = dagPlanner.extractSpecReferencedTargetFiles(content, REPO_ROOT);
  const declared = dagPlanner.resolveDeclaredTargetFiles(content, { slug, targetRoot: REPO_ROOT });
  for (const file of expected) {
    assert.ok(referenced.includes(file), `${label} referenced set keeps ${file}`);
    assert.ok(declared.includes(file), `${label} declared set keeps ${file}`);
  }
  for (const file of forbidden) {
    assert.ok(!referenced.includes(file), `${label} referenced set excludes ${file}`);
    assert.ok(!declared.includes(file), `${label} declared set excludes ${file}`);
  }
  const plans = [
    { name: 'fallback', options: {} },
    { name: 'blueprint', options: { blueprint: { targetFiles: [TARGET] } } }
  ];
  for (const { name, options } of plans) {
    const plan = dagPlanner.generateDagPlan(content, {
      slug,
      ...options,
      targetRoot: REPO_ROOT,
      segregateTests: false,
      quiet: true
    });
    assert.notEqual(plan.refused, true, `${label} ${name} fixture must plan: ${plan.error || ''}`);
    const files = allWriteSets(plan);
    for (const file of expected) {
      assert.ok(files.includes(file), `${label} ${name} write sets include ${file}`);
    }
    for (const file of forbidden) {
      assert.ok(!files.includes(file), `${label} ${name} write sets exclude ${file}`);
    }
  }
}

test('CR-501: canonical human-area and validation headings never seed prose targets', () => {
  const headings = [
    '### User-visible change',
    '## Design Intent',
    '### Scope',
    '### Human-owned decisions',
    '### Summary',
    '## Context',
    '## Problem',
    '### Proposed Fix',
    '### Suggested Fix',
    '## Validation',
    '### Validation Notes',
    '## Verification',
    '### Test Plan'
  ];
  headings.forEach((heading, index) => {
    const slug = `00999-cr501-heading-${index}`;
    const content = buildSpec({
      slug,
      criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
      body: [
        heading,
        '',
        'The implementation touches `README.md` and `skills/sdw-rules/scripts/sdw_rules.cjs` as described above.',
        ''
      ]
    });
    assertScans(content, slug, { expected: [TARGET], forbidden: ['README.md', RULES] }, `heading ${heading}`);
  });

  // Canonical boundary gate: with a `## Implementation Plan` heading present,
  // the whole human area before it (preamble prose and unlisted headings such
  // as Goal) is non-normative, while declarations after it still count.
  const canonicalSlug = '00999-cr501-canonical-boundary';
  const canonical = [
    '---',
    `slug: ${canonicalSlug}`,
    `title: "cr501 canonical boundary"`,
    '---',
    '# cr501 canonical boundary',
    '',
    `The preamble mentions \`${RULES}\` only descriptively.`,
    '',
    '### Goal',
    '',
    'The implementation touches `README.md` as described above.',
    '',
    '## Implementation Plan',
    '',
    '### Acceptance Criteria',
    '',
    `- AC1: The system shall update \`${TARGET}\`.`,
    ''
  ].join('\n');
  assertScans(canonical, canonicalSlug, { expected: [TARGET], forbidden: ['README.md', RULES] }, 'canonical human area');
});

test('CR-502: Exact-files heading paragraph skips indented code lines', () => {
  const slug = '00999-cr502-indented-exact';
  const content = buildSpec({
    slug,
    criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
    body: [
      '### Exact files and symbols',
      '',
      `- \`${TARGET}\`: real declaration`,
      `    \`${RULES}\`: indented code example`,
      ''
    ]
  });
  for (const options of [{ targetRoot: REPO_ROOT }, { targetRoot: REPO_ROOT, headingOnly: true }]) {
    const exact = dagPlanner.extractExactFiles(content, options);
    assert.ok(exact.includes(TARGET), 'Exact heading keeps the real declaration');
    assert.ok(!exact.includes(RULES), 'Exact heading skips the indented code example');
  }
  const plan = dagPlanner.generateDagPlan(content, {
    slug,
    blueprint: { targetFiles: [TARGET] },
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true
  });
  assert.notEqual(plan.refused, true, `indented Exact fixture must plan: ${plan.error || ''}`);
  const files = allWriteSets(plan);
  assert.ok(files.includes(TARGET), 'real Exact declaration reaches write sets');
  assert.ok(!files.includes(RULES), 'indented code example never reaches write sets');
});

test('CR-503: prohibition lexicon covers avoid, alter/rewrite, as-is, remains-unchanged, skip/exclude, and nothing-in shapes', () => {
  const prohibitedLines = [
    'Avoid modifying `AGENTS.md`.',
    'Avoid editing `AGENTS.md`.',
    'Do not alter `AGENTS.md`.',
    'Do not rewrite `AGENTS.md`.',
    'Keep `AGENTS.md` as is.',
    'Leave `AGENTS.md` as is.',
    '`AGENTS.md` remains unchanged.',
    '`AGENTS.md` stays unchanged.',
    '`AGENTS.md` should stay unchanged.',
    'Skip `AGENTS.md`.',
    'Skip updating `AGENTS.md`.',
    '`AGENTS.md` is excluded from this change.',
    'Exclude `AGENTS.md` from this change.',
    'Nothing in `AGENTS.md` changes.',
    'Update `README.md` and exclude `AGENTS.md`.'
  ];
  prohibitedLines.forEach((line, index) => {
    const slug = `00999-cr503-prohibit-${index}`;
    const content = buildSpec({
      slug,
      criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
      body: ['## Notes', '', line, '']
    });
    const expected = [TARGET, ...(line.includes('README.md') ? ['README.md'] : [])];
    assertScans(content, slug, { expected, forbidden: ['AGENTS.md'] }, `prohibit ${index} ${line}`);
  });
});

test('CR-504: prose-only predicate keeps affirmative edits and drops incidental/passing/informational markers', () => {
  const affirmativeLines = [
    'Update `README.md` with a prose mention of the new CLI flag.',
    'Update `README.md` to document the historical mention of the old flag.',
    'Update `README.md` to note the earlier reference to the API.',
    'Add a contextual reference to the new option in `README.md`.'
  ];
  affirmativeLines.forEach((line, index) => {
    const slug = `00999-cr504-affirm-${index}`;
    const content = buildSpec({
      slug,
      criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
      body: ['## Notes', '', line, '']
    });
    assertScans(content, slug, { expected: [TARGET, 'README.md'], forbidden: ['AGENTS.md'] }, `affirmative ${index} ${line}`);
  });

  const proseOnlyLines = [
    'The spec mentions `AGENTS.md` only as context.',
    '`AGENTS.md` is referenced incidentally.',
    'An incidental mention of `AGENTS.md`.',
    'A passing mention of `AGENTS.md`.',
    '`AGENTS.md` was mentioned, not edited.',
    'Informational mention: `AGENTS.md`.'
  ];
  proseOnlyLines.forEach((line, index) => {
    const slug = `00999-cr504-prose-${index}`;
    const content = buildSpec({
      slug,
      criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
      body: ['## Notes', '', line, '']
    });
    assertScans(content, slug, { expected: [TARGET], forbidden: ['AGENTS.md'] }, `prose-only ${index} ${line}`);
  });
});

test('CR-505: clause boundaries survive filler adverbs and unlisted verbs after negation/prose-only clauses', () => {
  const lines = [
    'Never update `AGENTS.md` and also update `README.md`.',
    'Do not update `AGENTS.md`, and also update `README.md`.',
    'Never update `AGENTS.md`, then update `README.md`.',
    'Do not modify `AGENTS.md`, instead update `README.md`.',
    'The system shall not update `AGENTS.md` and always update `README.md`.',
    'Do not modify `AGENTS.md`, instead please update `README.md`.',
    'Prose-only mentions of `AGENTS.md` stay out of write sets but check `README.md`.'
  ];
  lines.forEach((line, index) => {
    const slug = `00999-cr505-boundary-${index}`;
    const content = buildSpec({
      slug,
      criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
      body: ['## Notes', '', line, '']
    });
    assertScans(content, slug, { expected: [TARGET, 'README.md'], forbidden: ['AGENTS.md'] }, `boundary ${index} ${line}`);
  });

  const acSlug = '00999-cr505-ac-boundary';
  const acContent = buildSpec({
    slug: acSlug,
    criteria: ['- AC1: The system shall not update `AGENTS.md` and always update `README.md`.']
  });
  const named = dagPlanner.extractSpecNamedTargetFiles(acContent, REPO_ROOT);
  assert.ok(named.includes('README.md'), 'AC filler boundary keeps the affirmative path');
  assert.ok(!named.includes('AGENTS.md'), 'AC filler boundary drops the prohibited path');

  const stepSlug = '00999-cr505-step-boundary';
  const stepContent = buildSpec({
    slug: stepSlug,
    criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
    orderedSteps: ['1. The system shall not update `AGENTS.md` and also update `README.md`. Done when: fixture passes.']
  });
  const step = dagPlanner.parseOrderedSteps(stepContent)[0];
  assert.ok(step, 'ordered-step fixture parses one step');
  const info = dagPlanner.extractOrderedStepFiles(step, { slug: stepSlug, targetRoot: REPO_ROOT });
  assert.ok(info.targetFiles.includes('README.md'), 'ordered-step filler boundary keeps the affirmative path');
  assert.ok(!info.targetFiles.includes('AGENTS.md'), 'ordered-step filler boundary drops the prohibited path');
  const stepPlan = dagPlanner.generateDagPlan(stepContent, {
    slug: stepSlug,
    blueprint: { targetFiles: [TARGET] },
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true
  });
  assert.notEqual(stepPlan.refused, true, `ordered-step boundary fixture must plan: ${stepPlan.error || ''}`);
  assert.ok(allWriteSets(stepPlan).includes('README.md'), 'ordered-step affirmative path reaches write sets');
  assert.ok(!allWriteSets(stepPlan).includes('AGENTS.md'), 'ordered-step prohibited path stays out of write sets');
});

test('CR-506: section-declared Exact test file is stripped from the ordered-step implementation task', () => {
  const slug = '00999-cr506-exact-test-ordered';
  const testFile = 'tests/widget_helper.test.cjs';
  const helper = 'skills/new/scripts/widget_helper.cjs';
  const content = buildSpec({
    slug,
    criteria: [
      `- AC1: The system shall update \`${TARGET}\`.`,
      '- AC2: The system shall report the widget summary.',
      '- AC3: The system shall preserve the widget counter.',
      '- AC4: The system shall log the widget state.',
      '- AC5: The system shall validate the widget options.',
      '- AC6: The system shall update `GLOSSARY.md` for the widget.'
    ],
    exactFiles: [TARGET, testFile],
    orderedSteps: [`1. Create \`${helper}\` and update \`${testFile}\`. Done when: fixture passes.`]
  });
  const plan = dagPlanner.generateDagPlan(content, {
    slug,
    blueprint: { targetFiles: [TARGET, testFile] },
    targetRoot: REPO_ROOT,
    segregateTests: true,
    quiet: true
  });
  assert.notEqual(plan.refused, true, `Exact test-file fixture must plan: ${plan.error || ''}`);
  const owners = plan.tasks
    .filter((task) => (task.targetFiles || []).includes(testFile))
    .map((task) => task.id);
  assert.equal(owners.length, 1, `Exact test file has exactly one owner: ${owners.join(', ')}`);
  const owner = plan.tasks.find((task) => task.id === owners[0]);
  assert.equal(owner.role, 'test_author', 'Exact test file owner is the test-author task');
  const orderedTask = plan.tasks.find((task) => task.orderedStepNumber === 1);
  assert.ok(orderedTask, 'ordered-step task exists');
  assert.ok((orderedTask.targetFiles || []).includes(helper), 'ordered-step task keeps its production helper');
  assert.ok(!(orderedTask.targetFiles || []).includes(testFile), 'ordered-step implementation task does not carry the Exact test file');
  const coverage = new Map((plan.exactFileCoverage.entries || []).map((entry) => [entry.path, entry]));
  assert.deepEqual(coverage.get(testFile).tasks, owners, 'coverage names only the test-author owner');
  // Blueprint ingress sanity: the shared helpers stay available to consumers.
  assert.equal(typeof specGrilling.isProhibitedByClause, 'function', 'shared prohibition gate is exported');
});
