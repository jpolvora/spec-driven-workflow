'use strict';

// Spec 00202 review round 4 regressions:
// CR-401 declared-new-files ingress fence/descriptive/prose/prohibition gates,
// CR-402 prose-only and negation lexicon and clause-boundary gaps,
// CR-403 fence marker identity, blockquote fences, and indented code lines,
// CR-404 Exact-files label declarations under excluded sections,
// CR-405 Exact assignment isolation when a file is pre-seeded or pre-carried,
// CR-406 candidate validity requires project-relative paths.

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const specGrilling = require('../skills/sdw-run/scripts/spec_grilling.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const TARGET = 'skills/sdw-config/scripts/sdw_config.cjs';
const RULES = 'skills/sdw-rules/scripts/sdw_rules.cjs';
const VALIDATE = 'skills/sdw-spec/scripts/validate_spec.cjs';
const RETRO = 'skills/sdw-retro/scripts/find_session_transcript.cjs';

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

test('CR-401: declared new files skip fences, descriptive sections, and prose/prohibited clauses at every ingress', () => {
  const slug = '00999-cr401-declared-new';
  const forbidden = [RULES, VALIDATE, RETRO];
  const content = buildSpec({
    slug,
    criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
    body: [
      '```markdown',
      `New files: - \`${RULES}\``,
      '```',
      '',
      '### Why',
      '',
      `New files: \`${VALIDATE}\``,
      `- \`${RETRO}\``,
      '',
      '## Notes',
      '',
      'New files: prose-only mention of `skills/other/scripts/prose_only.cjs` stays out.',
      'New files: do not create `skills/other/scripts/prohibited.cjs`.',
      ''
    ]
  });
  const extracted = specGrilling.extractDeclaredNewFiles(content);
  for (const file of [...forbidden, 'skills/other/scripts/prose_only.cjs', 'skills/other/scripts/prohibited.cjs']) {
    assert.ok(!extracted.includes(file), `extractDeclaredNewFiles excludes ${file}`);
  }

  assertScans(content, slug, {
    expected: [TARGET],
    forbidden: [...forbidden, 'skills/other/scripts/prose_only.cjs', 'skills/other/scripts/prohibited.cjs']
  }, 'declared-new gates');

  const blueprint = specGrilling.generateRefinementBlueprint(content);
  for (const options of [
    { blueprint },
    { declaredNewFiles: [...forbidden] }
  ]) {
    const plan = dagPlanner.generateDagPlan(content, {
      slug,
      ...options,
      targetRoot: REPO_ROOT,
      segregateTests: false,
      quiet: true
    });
    assert.notEqual(plan.refused, true, `declared-new ingress fixture must plan: ${plan.error || ''}`);
    const files = allWriteSets(plan);
    for (const file of forbidden) {
      assert.ok(!files.includes(file), `declared-new ingress never writes ${file}`);
    }
  }

  const explicit = dagPlanner.generateDagPlan(content, {
    slug,
    declaredNewFiles: ['skills/new/scripts/widget.cjs'],
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true
  });
  assert.notEqual(explicit.refused, true, 'explicit unmentioned target fixture must plan');
  assert.ok(allWriteSets(explicit).includes('skills/new/scripts/widget.cjs'), 'explicit unmentioned caller target stays trusted');
});

test('CR-402: prohibition lexicon and clause boundaries cover conjunction, passive, imperative, and excerpt shapes', () => {
  const prohibitedLines = [
    'Update `README.md`, but not `AGENTS.md`.',
    'Update `README.md` and not `AGENTS.md`.',
    'Update `README.md` without modifying `AGENTS.md`.',
    '`AGENTS.md` is not to be updated.',
    '`AGENTS.md` is never to be edited.',
    'Do not ever update `AGENTS.md`.',
    'Leave `AGENTS.md` unchanged.',
    'Update `README.md` except `AGENTS.md`.',
    'Make no changes to `AGENTS.md`.',
    'Never synchronize `AGENTS.md`.',
    'Never refresh `AGENTS.md`.',
    'Do not synchronize `AGENTS.md`.'
  ];
  prohibitedLines.forEach((line, index) => {
    const slug = `00999-cr402-prohibit-${index}`;
    const content = buildSpec({
      slug,
      criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
      body: ['## Notes', '', line, '']
    });
    const expected = [TARGET, ...(line.includes('README.md') ? ['README.md'] : [])];
    assertScans(content, slug, { expected, forbidden: ['AGENTS.md'] }, `prohibit ${index}`);
  });

  const proseOnlyLines = [
    'For reference only: `AGENTS.md`.',
    '`AGENTS.md` mentioned only in passing.',
    'Earlier references to `AGENTS.md`.',
    'Contextual mention of `AGENTS.md`.',
    'Background mention of `AGENTS.md`.',
    '`AGENTS.md` appears only in this narrative.'
  ];
  proseOnlyLines.forEach((line, index) => {
    const slug = `00999-cr402-prose-${index}`;
    const content = buildSpec({
      slug,
      criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
      body: ['## Notes', '', line, '']
    });
    assertScans(content, slug, { expected: [TARGET], forbidden: ['AGENTS.md'] }, `prose-only ${index}`);
  });

  const affirmativeLines = [
    'Prose-only mentions of `AGENTS.md` stay out of write sets and synchronize `README.md`.',
    'Prose-only mentions of `AGENTS.md` stay out, and refresh `README.md`.',
    'Prose-only mentions of `AGENTS.md` stay out, keeping `README.md` current.',
    'Never update `AGENTS.md`, but preserve `README.md`.'
  ];
  affirmativeLines.forEach((line, index) => {
    const slug = `00999-cr402-affirm-${index}`;
    const content = buildSpec({
      slug,
      criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
      body: ['## Notes', '', line, '']
    });
    assertScans(content, slug, { expected: [TARGET, 'README.md'], forbidden: ['AGENTS.md'] }, `affirmative ${index}`);
  });

  const acSlug = '00999-cr402-ac-second-clause';
  const acContent = buildSpec({
    slug: acSlug,
    criteria: ['- AC1: The system shall not update `AGENTS.md` and update `README.md`.']
  });
  const named = dagPlanner.extractSpecNamedTargetFiles(acContent, REPO_ROOT);
  assert.ok(named.includes('README.md'), 'AC second clause keeps the affirmative path');
  assert.ok(!named.includes('AGENTS.md'), 'AC first clause drops the prohibited path');
  const acPlan = dagPlanner.generateDagPlan(acContent, {
    slug: acSlug,
    blueprint: { targetFiles: ['README.md'] },
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true
  });
  assert.notEqual(acPlan.refused, true, `AC second-clause fixture must plan: ${acPlan.error || ''}`);
  assert.ok(allWriteSets(acPlan).includes('README.md'), 'AC second clause path reaches write sets');
  assert.ok(!allWriteSets(acPlan).includes('AGENTS.md'), 'AC prohibited path stays out of write sets');

  const stepSlug = '00999-cr402-step-second-clause';
  const stepContent = buildSpec({
    slug: stepSlug,
    criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
    orderedSteps: [
      '1. The system shall not update `AGENTS.md` and update `README.md`. Done when: fixture passes.',
      '2. Update `FEATURES.md` and not `GLOSSARY.md`. Done when: fixture passes.'
    ]
  });
  const steps = dagPlanner.parseOrderedSteps(stepContent);
  const first = dagPlanner.extractOrderedStepFiles(steps[0], { slug: stepSlug, targetRoot: REPO_ROOT });
  assert.deepEqual(first.targetFiles, ['README.md'], 'ordered-step second clause keeps only the affirmative path');
  assert.ok(!first.targetFiles.includes('AGENTS.md'), 'ordered-step first clause drops the prohibited path');
  const second = dagPlanner.extractOrderedStepFiles(steps[1], { slug: stepSlug, targetRoot: REPO_ROOT });
  assert.deepEqual(second.targetFiles, ['FEATURES.md'], 'ordered-step "and not" drops the negated sibling');
  const stepPlan = dagPlanner.generateDagPlan(stepContent, {
    slug: stepSlug,
    blueprint: { targetFiles: [TARGET] },
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true
  });
  assert.notEqual(stepPlan.refused, true, `ordered-step second-clause fixture must plan: ${stepPlan.error || ''}`);
  const stepFiles = allWriteSets(stepPlan);
  assert.ok(stepFiles.includes('README.md'), 'ordered-step affirmative path reaches write sets');
  assert.ok(stepFiles.includes('FEATURES.md'), 'ordered-step second affirmative path reaches write sets');
  assert.ok(!stepFiles.includes('AGENTS.md'), 'ordered-step prohibited path stays out of write sets');
  assert.ok(!stepFiles.includes('GLOSSARY.md'), 'ordered-step negated sibling stays out of write sets');
});

test('CR-403: fence identity, blockquote fences, and indented code blocks never leak illustrative paths', () => {
  const slugA = '00999-cr403-mismatched';
  const contentA = buildSpec({
    slug: slugA,
    criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
    body: [
      '## Notes',
      '',
      '```markdown',
      '~~~',
      `\`${RULES}\` is illustrative.`,
      '```',
      '',
      'Update `README.md` with the guide.',
      ''
    ]
  });
  assertScans(contentA, slugA, { expected: [TARGET, 'README.md'], forbidden: [RULES] }, 'mismatched fence marker');

  const slugB = '00999-cr403-nested-fence';
  const contentB = buildSpec({
    slug: slugB,
    criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
    body: [
      '## Notes',
      '',
      '````markdown',
      '```markdown',
      '### Exact files and symbols',
      `- \`${RULES}\`: illustrative example`,
      '```',
      '````',
      '',
      'Update `README.md` with the guide.',
      ''
    ]
  });
  assert.ok(
    !dagPlanner.extractExactFiles(contentB, { targetRoot: REPO_ROOT }).includes(RULES),
    'nested Exact-files example inside four-backtick fence is not declared'
  );
  assert.ok(
    !dagPlanner.extractExactFiles(contentB, { targetRoot: REPO_ROOT, headingOnly: true }).includes(RULES),
    'headingOnly extraction also ignores the nested example'
  );
  assertScans(contentB, slugB, { expected: [TARGET, 'README.md'], forbidden: [RULES] }, 'nested four-backtick fence');

  const slugC = '00999-cr403-blockquote';
  const contentC = buildSpec({
    slug: slugC,
    criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
    body: [
      '## Notes',
      '',
      '> ```markdown',
      `> \`${RULES}\` is illustrative.`,
      '> ```',
      '',
      'Update `README.md` with the guide.',
      ''
    ]
  });
  assertScans(contentC, slugC, { expected: [TARGET, 'README.md'], forbidden: [RULES] }, 'blockquote fence');

  const slugD = '00999-cr403-indented';
  const contentD = buildSpec({
    slug: slugD,
    criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
    body: [
      '## Notes',
      '',
      `    \`${RULES}\` is an indented code example.`,
      '',
      'Update `README.md` with the guide.',
      ''
    ]
  });
  assertScans(contentD, slugD, { expected: [TARGET, 'README.md'], forbidden: [RULES] }, 'indented code line');
});

test('CR-404: Exact-files label declarations under excluded descriptive sections are ignored', () => {
  const slugInline = '00999-cr404-inline-label';
  const inlineContent = buildSpec({
    slug: slugInline,
    criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
    body: ['### Why', '', 'Exact files and symbols: `GLOSSARY.md`', '']
  });
  assert.ok(
    !dagPlanner.extractExactFiles(inlineContent, { targetRoot: REPO_ROOT }).includes('GLOSSARY.md'),
    'inline Exact label under Why is not declared'
  );
  const inlinePlan = dagPlanner.generateDagPlan(inlineContent, {
    slug: slugInline,
    blueprint: { targetFiles: [TARGET] },
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true
  });
  assert.notEqual(inlinePlan.refused, true, `inline label under Why must not refuse: ${inlinePlan.error || ''}`);
  assert.ok(!allWriteSets(inlinePlan).includes('GLOSSARY.md'), 'inline label under Why never enters write sets');

  const slugList = '00999-cr404-label-list';
  const listContent = buildSpec({
    slug: slugList,
    criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
    body: ['### Evidence', '', 'Exact files and symbols:', '- `GLOSSARY.md`: historical declaration', '']
  });
  assert.ok(
    !dagPlanner.extractExactFiles(listContent, { targetRoot: REPO_ROOT }).includes('GLOSSARY.md'),
    'label-list Exact files under Evidence are not declared'
  );
  assert.ok(
    !dagPlanner.extractExactFiles(listContent, { targetRoot: REPO_ROOT, headingOnly: true }).includes('GLOSSARY.md'),
    'headingOnly extraction ignores label-list under Evidence'
  );
  const listPlan = dagPlanner.generateDagPlan(listContent, {
    slug: slugList,
    blueprint: { targetFiles: [TARGET] },
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true
  });
  assert.notEqual(listPlan.refused, true, `label-list under Evidence must not refuse: ${listPlan.error || ''}`);
  assert.ok(!allWriteSets(listPlan).includes('GLOSSARY.md'), 'label-list under Evidence never enters write sets');
});

test('CR-405: Exact assignment isolation strips pre-seeded test files and pre-carried production files', () => {
  const slug = '00999-cr405-real-blueprint';
  const content = buildSpec({
    slug,
    criteria: [
      `- AC1: The system shall update \`${TARGET}\` and assert \`tests/widget_ac1.test.cjs\`.`,
      '- AC2: The system shall report the widget summary.',
      '- AC3: The system shall preserve the widget counter.',
      '- AC4: The system shall log the widget state.',
      '- AC5: The system shall validate the widget options.',
      '- AC6: The system shall update `GLOSSARY.md` and assert `tests/widget_ac6.test.cjs`.'
    ],
    exactFiles: [TARGET, 'GLOSSARY.md', 'tests/widget_ac6.test.cjs', 'tests/widget_ac1.test.cjs']
  });
  const blueprint = specGrilling.generateRefinementBlueprint(content);
  const plan = dagPlanner.generateDagPlan(content, {
    slug,
    blueprint,
    targetRoot: REPO_ROOT,
    segregateTests: true,
    quiet: true
  });
  assert.notEqual(plan.refused, true, `real-blueprint fixture must plan: ${plan.error || ''}`);
  const testTasks = plan.tasks.filter((task) => task.role === 'test_author');
  assert.ok(testTasks.length >= 2, 'standard segregated fixture carries multiple test-author tasks');
  const task2Test = testTasks.find((task) => (task.coveredAcs || []).includes('AC6'));
  assert.ok(task2Test, 'AC6 is covered by a test-author task');
  const ownersOf = (filePath) => testTasks
    .filter((task) => (task.targetFiles || []).includes(filePath))
    .map((task) => task.id);
  assert.deepEqual(
    ownersOf('tests/widget_ac6.test.cjs'),
    [task2Test.id],
    'pre-seeded AC6 test file is stripped from sibling test-author tasks'
  );
  assert.deepEqual(
    ownersOf('tests/widget_ac1.test.cjs'),
    [testTasks.find((task) => (task.coveredAcs || []).includes('AC1')).id],
    'pre-seeded AC1 test file is stripped from sibling test-author tasks'
  );
  const coverage = new Map((plan.exactFileCoverage.entries || []).map((entry) => [entry.path, entry]));
  assert.deepEqual(coverage.get('tests/widget_ac6.test.cjs').tasks, [task2Test.id], 'coverage names only the AC6 test task');
  assert.deepEqual(
    coverage.get('tests/widget_ac1.test.cjs').tasks,
    [testTasks.find((task) => (task.coveredAcs || []).includes('AC1')).id],
    'coverage names only the AC1 test task'
  );

  const complexSlug = '00999-cr405-complex-precarried';
  const criteria = [];
  for (let index = 1; index <= 11; index += 1) {
    criteria.push(index === 6
      ? `- AC6: The system shall update \`${TARGET}\` for the widget.`
      : `- AC${index}: The system shall handle widget behavior number ${index}.`);
  }
  const complexContent = buildSpec({
    slug: complexSlug,
    criteria,
    exactFiles: [TARGET],
    orderedSteps: [`1. Update \`${TARGET}\` and create \`skills/new/scripts/other.cjs\`. Done when: fixture passes.`],
    body: ['## Notes', '', 'Update `skills/new/scripts/other.cjs` with the widget helper.', '']
  });
  const complexPlan = dagPlanner.generateDagPlan(complexContent, {
    slug: complexSlug,
    blueprint: { targetFiles: [TARGET] },
    targetRoot: REPO_ROOT,
    segregateTests: true,
    quiet: true
  });
  assert.notEqual(complexPlan.refused, true, `complex fixture must plan: ${complexPlan.error || ''}`);
  const orderedTask = complexPlan.tasks.find((task) => task.orderedStepNumber === 1);
  assert.ok(orderedTask, 'complex fixture keeps the ordered-step unit');
  assert.ok((orderedTask.targetFiles || []).includes(TARGET), 'ordered-step unit owns the pre-carried Exact file');
  const owners = complexPlan.tasks
    .filter((task) => (task.targetFiles || []).includes(TARGET))
    .map((task) => task.id);
  assert.deepEqual(owners, [orderedTask.id], 'pre-carried Exact file is stripped from sibling units');
  const complexCoverage = new Map((complexPlan.exactFileCoverage.entries || []).map((entry) => [entry.path, entry]));
  assert.deepEqual(complexCoverage.get(TARGET).tasks, [orderedTask.id], 'coverage names only the ordered-step unit');
});

test('CR-406: candidate validity rejects parent traversal, absolute paths, and globs at every ingress', () => {
  const slug = '00999-cr406-project-relative';
  const invalid = ['../outside.cjs', 'skills/*/x.cjs', '/abs/path.cjs'];
  const content = buildSpec({
    slug,
    criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
    body: [
      '## Notes',
      '',
      `Exact files and symbols: ${invalid.map((file) => `\`${file}\``).join(', ')}`,
      ''
    ]
  });
  const exact = dagPlanner.extractExactFiles(content, { targetRoot: REPO_ROOT });
  for (const file of invalid) {
    assert.ok(!exact.includes(file), `extractExactFiles rejects ${file}`);
  }
  const declared = dagPlanner.resolveDeclaredTargetFiles(content, { slug, targetRoot: REPO_ROOT });
  for (const file of invalid) {
    assert.ok(!declared.includes(file), `resolveDeclaredTargetFiles rejects ${file}`);
  }
  for (const blueprint of [undefined, { targetFiles: [TARGET] }]) {
    const plan = dagPlanner.generateDagPlan(content, {
      slug,
      ...(blueprint ? { blueprint } : {}),
      targetRoot: REPO_ROOT,
      segregateTests: false,
      quiet: true
    });
    assert.notEqual(plan.refused, true, `project-relative fixture must plan: ${plan.error || ''}`);
    const files = allWriteSets(plan);
    assert.ok(files.includes(TARGET), 'valid project-relative target stays in write sets');
    for (const file of invalid) {
      assert.ok(!files.includes(file), `write sets reject ${file}`);
    }
  }
});
