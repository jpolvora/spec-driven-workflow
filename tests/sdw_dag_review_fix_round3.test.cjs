'use strict';

// Spec 00202 review round 3 regressions:
// CR-201 prose-only clause boundaries for conjunctions, unlisted verbs, list items,
// CR-202 prose-only and negation marker lexicon gaps,
// CR-203 descriptive heading and evidence label exclusions,
// CR-204 fence-aware section splitting and fallback heading lines,
// CR-205 segregated test-file Exact assignment to the matching unit,
// CR-206 fence-aware and descriptive-section-aware Exact files extraction.

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');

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

function assertPaths(content, slug, { expected = [], forbidden = [] }, label = '') {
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
  for (const blueprint of [undefined, { targetFiles: [TARGET] }]) {
    const plan = dagPlanner.generateDagPlan(content, {
      slug,
      ...(blueprint ? { blueprint } : {}),
      targetRoot: REPO_ROOT,
      segregateTests: false,
      quiet: true
    });
    assert.notEqual(plan.refused, true, `${label} fixture must plan: ${plan.error || ''}`);
    const files = allWriteSets(plan);
    for (const file of expected) {
      assert.ok(files.includes(file), `${label} write sets include ${file}`);
    }
    for (const file of forbidden) {
      assert.ok(!files.includes(file), `${label} write sets exclude ${file}`);
    }
  }
}

test('CR-201: prose-only markers govern only their clause at conjunctions, verbs, and list items', () => {
  // (a) AC conjunction without a comma must keep the affirmative target.
  const slugA = '00999-cr201-ac-conjunction';
  const contentA = buildSpec({
    slug: slugA,
    criteria: [`- AC1: The system shall update \`${TARGET}\` and never update \`${RULES}\`.`]
  });
  const namedA = dagPlanner.extractSpecNamedTargetFiles(contentA, REPO_ROOT);
  assert.ok(namedA.includes(TARGET), 'AC named scanner keeps the affirmative target');
  assert.ok(!namedA.includes(RULES), 'AC named scanner drops the negated sibling');
  assertPaths(contentA, slugA, { expected: [TARGET], forbidden: [RULES] }, 'AC conjunction');

  // (b) Ordered step conjunction without a comma.
  const slugB = '00999-cr201-step-conjunction';
  const contentB = buildSpec({
    slug: slugB,
    criteria: ['- AC1: The system shall report the widget summary.'],
    orderedSteps: [`1. Update \`${TARGET}\` and never update \`${RULES}\`. Done when: fixture passes.`]
  });
  const step = dagPlanner.parseOrderedSteps(contentB)[0];
  const info = dagPlanner.extractOrderedStepFiles(step, { slug: slugB, targetRoot: REPO_ROOT });
  assert.deepEqual(info.targetFiles, [TARGET], 'ordered-step target files keep only the affirmative path');
  assert.ok(info.namedFiles.includes(TARGET), 'ordered-step named files keep the affirmative path');
  assert.ok(!info.namedFiles.includes(RULES), 'ordered-step named files drop the negated sibling');

  // (c) Notes clauses joined by a conjunction or a comma + fresh imperative verb.
  const noteFixtures = [
    'Update `README.md` and prose-only mentions of `AGENTS.md` stay out of write sets.',
    'Prose-only mentions of `AGENTS.md` stay out of write sets, add `README.md` with the guide.'
  ];
  noteFixtures.forEach((line, index) => {
    const slug = `00999-cr201-note-${index}`;
    const content = buildSpec({
      slug,
      criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
      body: ['## Notes', '', line, '']
    });
    assertPaths(content, slug, { expected: [TARGET, 'README.md'], forbidden: ['AGENTS.md'] }, `note ${index}`);
  });

  // (d) Period-less bullet list items are independent clauses.
  const slugD = '00999-cr201-bullets';
  const contentD = buildSpec({
    slug: slugD,
    criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
    body: [
      '## Notes',
      '',
      '- Prose mention of `AGENTS.md`',
      '- Update `README.md` with the guide',
      ''
    ]
  });
  assertPaths(contentD, slugD, { expected: [TARGET, 'README.md'], forbidden: ['AGENTS.md'] }, 'bullet list');
});

test('CR-202: prose-only and negation marker vocabulary covers historical, passive, and imperative forms', () => {
  const forbidden = [
    'AGENTS.md',
    RULES,
    'README.md',
    'skills/sdw-spec/scripts/validate_spec.cjs'
  ];
  const slug = '00999-cr202-lexicon';
  const content = buildSpec({
    slug,
    criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
    body: [
      '## Notes',
      '',
      'Historical mentions of `AGENTS.md` appear in earlier specifications.',
      'Mentions of `AGENTS.md` are for context only.',
      '`README.md` is never updated by this specification.',
      `Never add \`${RULES}\` to a task write set.`,
      'Do not create `skills/sdw-spec/scripts/validate_spec.cjs` from this specification.',
      ''
    ]
  });
  assertPaths(content, slug, { expected: [TARGET], forbidden }, 'notes lexicon');

  const acSlug = '00999-cr202-ac-scope';
  const acContent = buildSpec({
    slug: acSlug,
    criteria: [
      `- AC1: The system shall update \`${TARGET}\`. Do not add \`${RULES}\` to this plan.`,
      '- AC2: Historical mentions of `AGENTS.md` are context only.'
    ]
  });
  const named = dagPlanner.extractSpecNamedTargetFiles(acContent, REPO_ROOT);
  assert.ok(named.includes(TARGET), 'AC scanner keeps the affirmative target');
  assert.ok(!named.includes(RULES), 'AC scanner drops the imperative-negated path');
  assert.ok(!named.includes('AGENTS.md'), 'AC scanner drops the historical mention');
  assertPaths(acContent, acSlug, { expected: [TARGET], forbidden: ['AGENTS.md', RULES] }, 'AC scope lexicon');
});

test('CR-203: descriptive headings and evidence label variants stay out of every target scan', () => {
  const slug = '00999-cr203-descriptive';
  const forbidden = [
    RULES,
    'tests/sdw_dag_target_files.test.cjs',
    'skills/sdw-spec/scripts/validate_spec.cjs',
    'skills/sdw-retro/scripts/find_session_transcript.cjs',
    'skills/sdw-run/scripts/sdw_run.cjs',
    'skills/sdw-spec/scripts/spec_sync.cjs',
    'skills/sdw-run/scripts/harness_adapters.cjs'
  ];
  const content = buildSpec({
    slug,
    criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
    body: [
      '### Prior Work Sweep',
      '',
      `Existing suites: \`${RULES}\` and \`tests/sdw_dag_target_files.test.cjs\` were consulted.`,
      '',
      '### Negative & Failing Test Scenarios',
      '',
      '`skills/sdw-spec/scripts/validate_spec.cjs` fails validation.',
      '',
      '### Background',
      '',
      '`skills/sdw-retro/scripts/find_session_transcript.cjs` shaped the design.',
      '',
      '## Notes',
      '',
      '**Evidence:** `skills/sdw-run/scripts/sdw_run.cjs` shaped the approach.',
      '**Evidence sources** \u2014 `skills/sdw-spec/scripts/spec_sync.cjs` shaped the design.',
      '> Evidence sources: `skills/sdw-run/scripts/harness_adapters.cjs`',
      ''
    ]
  });
  assertPaths(content, slug, { expected: [TARGET], forbidden }, 'descriptive sections');
});

test('CR-204: fence-aware section splitting and fallback heading lines preserve post-fence targets', () => {
  const slug = '00999-cr204-fence';
  const content = buildSpec({
    slug,
    criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
    body: [
      '## Notes',
      '',
      '```markdown',
      '## Example',
      '',
      `\`${RULES}\` is illustrative.`,
      '```',
      '',
      'Update `README.md` with the guide.',
      ''
    ]
  });
  assertPaths(content, slug, { expected: [TARGET, 'README.md'], forbidden: [RULES] }, 'fenced section');

  const headingSlug = '00999-cr204-heading-path';
  const headingContent = buildSpec({
    slug: headingSlug,
    criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
    body: [
      '## Notes',
      '',
      `### About \`${RULES}\``,
      '',
      'Update `README.md` with the guide.',
      ''
    ]
  });
  assertPaths(headingContent, headingSlug, { expected: [TARGET, 'README.md'], forbidden: [RULES] }, 'heading path');
});

test('CR-205: segregated test-file Exact files assign to the test-author unit covering their AC', () => {
  const slug = '00999-cr205-test-unit';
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
    exactFiles: [
      TARGET,
      'GLOSSARY.md',
      'tests/widget_ac6.test.cjs',
      'tests/widget_ac1.test.cjs'
    ]
  });
  const plan = dagPlanner.generateDagPlan(content, {
    slug,
    blueprint: { targetFiles: [TARGET] },
    targetRoot: REPO_ROOT,
    segregateTests: true,
    quiet: true
  });
  assert.notEqual(plan.refused, true, `standard fixture must plan: ${plan.error || ''}`);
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
    'AC6 test file belongs only to the test-author task covering AC6'
  );
  assert.deepEqual(
    ownersOf('tests/widget_ac1.test.cjs'),
    [testTasks[0].id],
    'AC1 test file belongs only to the test-author task covering AC1'
  );
  const coverage = new Map((plan.exactFileCoverage.entries || []).map((entry) => [entry.path, entry]));
  assert.deepEqual(coverage.get('tests/widget_ac6.test.cjs').tasks, [task2Test.id], 'coverage names the AC6 test task');
  assert.deepEqual(plan.exactFileCoverage.uncovered, [], 'no declared Exact file remains uncovered');
});

test('CR-206: exact files extractor ignores fenced examples and descriptive-section declarations', () => {
  const slug = '00999-cr206-fenced';
  const ownSpec = `.sdw/specs/${slug}.md`;
  const fencedHeadingContent = buildSpec({
    slug,
    criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
    body: [
      '## Notes',
      '',
      '```markdown',
      '### Exact files and symbols',
      `- \`${ownSpec}\`: illustrative example`,
      '```',
      ''
    ]
  });
  assert.ok(
    !dagPlanner.extractExactFiles(fencedHeadingContent, { targetRoot: REPO_ROOT }).includes(ownSpec),
    'fenced Exact heading never declares the specification path'
  );
  assert.ok(
    !dagPlanner.extractExactFiles(fencedHeadingContent, { targetRoot: REPO_ROOT, headingOnly: true }).includes(ownSpec),
    'headingOnly extraction also ignores fenced Exact headings'
  );
  const fencedPlan = dagPlanner.generateDagPlan(fencedHeadingContent, {
    slug,
    blueprint: { targetFiles: [TARGET] },
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true
  });
  assert.notEqual(fencedPlan.refused, true, `fenced example must not refuse: ${fencedPlan.error || ''}`);
  assert.ok(!allWriteSets(fencedPlan).includes(ownSpec), 'fenced example path never enters a write set');

  const fencedAssignableBody = (lines) => buildSpec({
    slug,
    criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
    body: ['## Notes', '', ...lines, '']
  });
  const fencedShapes = [
    ['```markdown', '### Exact files and symbols', '- `GLOSSARY.md`: illustrative example', '```'],
    ['```markdown', 'Exact files and symbols: `GLOSSARY.md`', '```'],
    ['```', 'Exact files and symbols:', '- `GLOSSARY.md`: illustrative example', '```']
  ];
  fencedShapes.forEach((lines, index) => {
    const content = fencedAssignableBody(lines);
    assert.ok(
      !dagPlanner.extractExactFiles(content, { targetRoot: REPO_ROOT }).includes('GLOSSARY.md'),
      `fenced Exact shape ${index} never declares GLOSSARY.md`
    );
    const plan = dagPlanner.generateDagPlan(content, {
      slug,
      blueprint: { targetFiles: [TARGET] },
      targetRoot: REPO_ROOT,
      segregateTests: false,
      quiet: true
    });
    assert.notEqual(plan.refused, true, `fenced shape ${index} must plan: ${plan.error || ''}`);
    assert.ok(!allWriteSets(plan).includes('GLOSSARY.md'), `fenced shape ${index} never adds GLOSSARY.md to write sets`);
  });

  const excludedSectionContent = buildSpec({
    slug,
    criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
    body: [
      '### Why',
      '',
      '#### Exact files and symbols',
      '',
      '- `GLOSSARY.md`: illustrative history only',
      ''
    ]
  });
  assert.ok(
    !dagPlanner.extractExactFiles(excludedSectionContent, { targetRoot: REPO_ROOT }).includes('GLOSSARY.md'),
    'Exact files under an excluded descriptive heading are not declared'
  );
  const excludedPlan = dagPlanner.generateDagPlan(excludedSectionContent, {
    slug,
    blueprint: { targetFiles: [TARGET] },
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true
  });
  assert.notEqual(excludedPlan.refused, true, `excluded Exact section must plan: ${excludedPlan.error || ''}`);
  assert.ok(!allWriteSets(excludedPlan).includes('GLOSSARY.md'), 'excluded Exact section never enters write sets');
});

test('CR-204/CR-206 sweep: fenced examples never seed acceptance criteria or ordered-step parsers', () => {
  const slug = '00999-cr204-parser-fence';
  const content = buildSpec({
    slug,
    criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
    body: [
      '## Notes',
      '',
      '```markdown',
      `- AC9: The system shall update \`${RULES}\`.`,
      '',
      '### Ordered steps',
      `1. Update \`${RULES}\`. Done when: example only.`,
      '```',
      ''
    ]
  });
  assert.deepEqual(
    dagPlanner.parseAcceptanceCriteria(content).map((ac) => ac.id),
    ['AC1'],
    'fenced example acceptance criterion is ignored'
  );
  assert.deepEqual(dagPlanner.parseOrderedSteps(content), [], 'fenced example ordered step is ignored');
  assertPaths(content, slug, { expected: [TARGET], forbidden: [RULES] }, 'fenced parsers');
});
