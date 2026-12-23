'use strict';

// Spec 00202 review round 2 regressions:
// CR-101 prose-only guards in AC/ordered-step scanners, bold evidence labels,
//        and fallback fence stripping,
// CR-102 comma-joined mixed prose-only/affirmative sentences,
// CR-103 H1 document title poisoning the ancestor heading chain.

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

function assertFallbackAndReferenced(content, slug, expected, forbidden) {
  const referenced = dagPlanner.extractSpecReferencedTargetFiles(content, REPO_ROOT);
  const declared = dagPlanner.resolveDeclaredTargetFiles(content, { slug, targetRoot: REPO_ROOT });
  for (const file of expected) {
    assert.ok(referenced.includes(file), `referenced set keeps ${file}`);
    assert.ok(declared.includes(file), `declared set keeps ${file}`);
  }
  for (const file of forbidden) {
    assert.ok(!referenced.includes(file), `referenced set excludes ${file}`);
    assert.ok(!declared.includes(file), `declared set excludes ${file}`);
  }
  for (const blueprint of [undefined, { targetFiles: [TARGET] }]) {
    const plan = dagPlanner.generateDagPlan(content, {
      slug,
      ...(blueprint ? { blueprint } : {}),
      targetRoot: REPO_ROOT,
      segregateTests: false,
      quiet: true
    });
    assert.notEqual(plan.refused, true, `fixture must plan: ${plan.error || ''}`);
    const files = allWriteSets(plan);
    for (const file of expected) {
      assert.ok(files.includes(file), `${file} lands in a task write set`);
    }
    for (const file of forbidden) {
      assert.ok(!files.includes(file), `${file} stays out of every write set`);
    }
  }
}

test('CR-101: AC prose-only mentions stay out of named targets, declared targets, and write sets', () => {
  const slug = '00999-ac-prose-only';
  const content = buildSpec({
    slug,
    criteria: [
      `- AC1: The system shall update \`${TARGET}\`. Prose-only mentions of \`AGENTS.md\` and \`${RULES}\` stay out of write sets.`
    ]
  });
  const named = dagPlanner.extractSpecNamedTargetFiles(content, REPO_ROOT);
  assert.ok(named.includes(TARGET), 'AC named scanner keeps the affirmative target');
  assert.ok(!named.includes('AGENTS.md'), 'AC named scanner excludes prose-only AGENTS.md');
  assert.ok(!named.includes(RULES), 'AC named scanner excludes prose-only sdw_rules.cjs');
  assertFallbackAndReferenced(content, slug, [TARGET], ['AGENTS.md', RULES]);
});

test('CR-101: ordered-step prose-only mentions stay out of step and task write sets', () => {
  const slug = '00999-step-prose-only';
  const content = buildSpec({
    slug,
    criteria: ['- AC1: The system shall report the widget summary.'],
    orderedSteps: [
      `1. Update \`${TARGET}\`. Prose-only mentions of \`README.md\` and \`${RULES}\` stay out of write sets. Done when: fixture passes.`
    ]
  });
  const step = dagPlanner.parseOrderedSteps(content)[0];
  const info = dagPlanner.extractOrderedStepFiles(step, { slug, targetRoot: REPO_ROOT });
  assert.deepEqual(info.targetFiles, [TARGET], 'ordered-step target files keep only the affirmative declaration');
  for (const file of ['README.md', RULES]) {
    assert.ok(!info.namedFiles.includes(file), `ordered-step named files excludes prose-only ${file}`);
  }
  const referenced = dagPlanner.extractSpecReferencedTargetFiles(content, REPO_ROOT);
  const declared = dagPlanner.resolveDeclaredTargetFiles(content, { slug, targetRoot: REPO_ROOT });
  assert.ok(declared.includes(TARGET), 'declared set keeps the ordered-step target');
  for (const file of ['README.md', RULES]) {
    assert.ok(!referenced.includes(file), `referenced set excludes prose-only ${file}`);
    assert.ok(!declared.includes(file), `declared set excludes prose-only ${file}`);
  }
  for (const blueprint of [undefined, { targetFiles: [TARGET] }]) {
    const plan = dagPlanner.generateDagPlan(content, {
      slug,
      ...(blueprint ? { blueprint } : {}),
      targetRoot: REPO_ROOT,
      segregateTests: false,
      quiet: true
    });
    assert.notEqual(plan.refused, true, `fixture must plan: ${plan.error || ''}`);
    const files = allWriteSets(plan);
    assert.ok(files.includes(TARGET), 'ordered-step target lands in a task write set');
    for (const file of ['README.md', RULES]) {
      assert.ok(!files.includes(file), `${file} stays out of every write set`);
    }
  }
});

test('CR-101: bold evidence labels are descriptive and do not seed referenced or fallback targets', () => {
  const slug = '00999-bold-evidence';
  const content = buildSpec({
    slug,
    criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
    body: [
      '## Notes',
      '',
      '**Evidence sources:** `skills/sdw-retro/scripts/find_session_transcript.cjs` informed this design.',
      '- **Evidence source:** `skills/sdw-spec/scripts/validate_spec.cjs` shaped the approach.',
      ''
    ]
  });
  const forbidden = [
    'skills/sdw-retro/scripts/find_session_transcript.cjs',
    'skills/sdw-spec/scripts/validate_spec.cjs'
  ];
  const referenced = dagPlanner.extractSpecReferencedTargetFiles(content, REPO_ROOT);
  for (const file of forbidden) {
    assert.ok(!referenced.includes(file), `referenced set excludes bold evidence path ${file}`);
  }
  const plan = dagPlanner.generateDagPlan(content, {
    slug,
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true
  });
  assert.notEqual(plan.refused, true, `fixture must plan: ${plan.error || ''}`);
  const files = allWriteSets(plan);
  for (const file of forbidden) {
    assert.ok(!files.includes(file), `fallback write sets exclude bold evidence path ${file}`);
  }
});

test('CR-101: fenced command blocks under Notes do not seed fallback or referenced targets', () => {
  const slug = '00999-fallback-fence';
  const content = buildSpec({
    slug,
    criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
    body: [
      '## Notes',
      '',
      '```',
      `node ${RULES} doctor`,
      '```',
      '',
      '~~~',
      `npm ${RULES}`,
      '~~~',
      ''
    ]
  });
  const referenced = dagPlanner.extractSpecReferencedTargetFiles(content, REPO_ROOT);
  assert.ok(!referenced.includes(RULES), 'referenced set excludes fenced command path');
  const plan = dagPlanner.generateDagPlan(content, {
    slug,
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true
  });
  assert.notEqual(plan.refused, true, `fixture must plan: ${plan.error || ''}`);
  const files = allWriteSets(plan);
  assert.ok(files.includes(TARGET), 'affirmative AC target stays in write sets');
  assert.ok(!files.includes(RULES), 'fenced command path stays out of fallback write sets');
});

test('CR-102: comma-joined mixed prose-only/affirmative sentences keep the affirmative declaration', () => {
  const lines = [
    {
      line: 'Update `README.md` with the guide, prose-only mentions of `AGENTS.md` stay out of write sets.',
      expected: [TARGET, 'README.md'],
      forbidden: ['AGENTS.md']
    },
    {
      line: 'Prose-only mentions of `AGENTS.md` stay out of write sets, update `README.md` with the guide.',
      expected: [TARGET, 'README.md'],
      forbidden: ['AGENTS.md']
    },
    {
      line: 'Prose-only mentions of `AGENTS.md`, `FEATURES.md` stay out of write sets.',
      expected: [TARGET],
      forbidden: ['AGENTS.md', 'FEATURES.md', 'README.md']
    }
  ];
  for (const [index, fixture] of lines.entries()) {
    const slug = `00999-comma-mixed-${index}`;
    const content = buildSpec({
      slug,
      criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
      body: ['## Notes', '', fixture.line, '']
    });
    assertFallbackAndReferenced(content, slug, fixture.expected, fixture.forbidden);
  }
});

test('CR-103: H1 document title starting with an excluded word never poisons descendant targets', () => {
  for (const title of [
    'Why the widget planner drops files',
    'Evidence for the widget planner',
    'Model evaluation of the widget planner'
  ]) {
    const slug = `00999-h1-title-${title.split(' ')[0].toLowerCase()}`;
    const content = buildSpec({
      slug,
      title,
      criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
      body: [
        '## Notes',
        '',
        `Update \`${RULES}\` with the widget guide.`,
        '',
        '## Why',
        '',
        'Update `skills/sdw-spec/scripts/validate_spec.cjs` in an excluded subsection.',
        ''
      ]
    });
    const forbidden = ['skills/sdw-spec/scripts/validate_spec.cjs'];
    const referenced = dagPlanner.extractSpecReferencedTargetFiles(content, REPO_ROOT);
    assert.ok(referenced.includes(RULES), `H1 title "${title}" does not poison referenced target`);
    assert.ok(!referenced.includes(forbidden[0]), 'real excluded H2 section remains excluded');
    assertFallbackAndReferenced(content, slug, [TARGET, RULES], forbidden);
  }
});
