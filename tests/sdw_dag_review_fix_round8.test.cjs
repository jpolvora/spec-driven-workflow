'use strict';

// Spec 00202 review fix round 8 regressions (CR-706..CR-708):
// CR-706 mention-verb homograph nouns (note/reference/list) drop
// affirmative edit targets,
// CR-707 passive and `that`-complement prose mentions leak,
// CR-708 shared-list prohibition scope lost with fillers/quantifiers.

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const specGrilling = require('../skills/sdw-run/scripts/spec_grilling.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const TARGET = 'skills/sdw-config/scripts/sdw_config.cjs';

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

function notesSpec(slug, bodyLines) {
  return buildSpec({
    slug,
    criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
    body: ['## Notes', '', ...(Array.isArray(bodyLines) ? bodyLines : [bodyLines]), '']
  });
}

test('CR-706: mention-verb homograph nouns keep the affirmative edit target', () => {
  const keptLines = [
    ['Add a note to `README.md`.', 'README.md'],
    ['Update the reference in `README.md`.', 'README.md'],
    ['Add a reference to `GLOSSARY.md`.', 'GLOSSARY.md'],
    ['Update the list in `README.md`.', 'README.md'],
    ['Document the note in `README.md`.', 'README.md'],
    ['Include a note about `README.md`.', 'README.md'],
    ['Add a note about `README.md`.', 'README.md'],
    ['Update the notes in `README.md`.', 'README.md'],
    ['Add a new note to `README.md` for context.', 'README.md'],
    ['Include a reference to `GLOSSARY.md`.', 'GLOSSARY.md']
  ];
  keptLines.forEach(([line, file], index) => {
    const slug = `00999-cr706-kept-${index}`;
    assertScans(notesSpec(slug, line), slug, { expected: [TARGET, file], forbidden: ['AGENTS.md'] }, `kept ${index} ${line}`);
    const at = line.indexOf(`\`${file}\``);
    assert.equal(
      specGrilling.isProseOnlyMentionClause(line, at, at + file.length + 2),
      false,
      `kept ${index} ${line} is not prose-only`
    );
  });

  // A genuine mention verb governing the token stays prose-only (CR-705),
  // as does a mention noun buried after another object.
  const proseSlug = '00999-cr706-prose-control';
  assertScans(
    notesSpec(proseSlug, 'Update the guide to mention `AGENTS.md`.'),
    proseSlug,
    { expected: [TARGET], forbidden: ['AGENTS.md'] },
    'mention-verb control'
  );
  const buriedSlug = '00999-cr706-prose-buried';
  assertScans(
    notesSpec(buriedSlug, 'Update the guide with a mention of `AGENTS.md`.'),
    buriedSlug,
    { expected: [TARGET], forbidden: ['AGENTS.md'] },
    'buried mention-noun control'
  );

  // AC ingress: the homograph noun must not drop the named target.
  const acSlug = '00999-cr706-ac';
  const acContent = buildSpec({
    slug: acSlug,
    criteria: [
      '- AC1: The system shall add a note to `README.md`.',
      `- AC2: The system shall update \`${TARGET}\`.`
    ]
  });
  const named = dagPlanner.extractSpecNamedTargetFiles(acContent, REPO_ROOT);
  assert.ok(named.includes('README.md'), 'AC homograph noun keeps README.md as a named target');
  assert.ok(named.includes(TARGET), 'AC ingress keeps the blueprint target');

  // Ordered-step ingress: targetFiles and namedFiles both keep the path.
  const stepSlug = '00999-cr706-step';
  const stepContent = buildSpec({
    slug: stepSlug,
    criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
    orderedSteps: ['1. Add a note to `README.md`. Done when: passes.']
  });
  const step = dagPlanner.parseOrderedSteps(stepContent)[0];
  assert.ok(step, 'ordered-step fixture parses one step');
  const info = dagPlanner.extractOrderedStepFiles(step, { slug: stepSlug, targetRoot: REPO_ROOT });
  assert.ok(info.targetFiles.includes('README.md'), 'ordered-step homograph noun keeps README.md in targetFiles');
  assert.ok(info.namedFiles.includes('README.md'), 'ordered-step homograph noun keeps README.md in namedFiles');
  const stepPlan = dagPlanner.generateDagPlan(stepContent, {
    slug: stepSlug,
    blueprint: { targetFiles: [TARGET] },
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true
  });
  assert.notEqual(stepPlan.refused, true, `ordered-step fixture must plan: ${stepPlan.error || ''}`);
  assert.ok(allWriteSets(stepPlan).includes('README.md'), 'ordered-step homograph noun reaches write sets');
});

test('CR-707: passive and that-complement prose mentions stay out of write sets', () => {
  const proseLines = [
    'The file `AGENTS.md` is referenced in the guide.',
    '`AGENTS.md` is mentioned in the guide.',
    '`AGENTS.md` is cited in the guide.',
    '`AGENTS.md` shall be mentioned in the guide.',
    '`AGENTS.md` is only cited in the guide.',
    '`AGENTS.md` is listed in the guide.',
    'The guide notes that `AGENTS.md` is referenced.',
    'Note that `AGENTS.md` is mentioned in the guide.',
    'It is noted that `AGENTS.md` appears in the guide.'
  ];
  proseLines.forEach((line, index) => {
    const slug = `00999-cr707-prose-${index}`;
    assertScans(notesSpec(slug, line), slug, { expected: [TARGET], forbidden: ['AGENTS.md'] }, `prose ${index} ${line}`);
    const at = line.indexOf('`AGENTS.md`');
    assert.equal(
      specGrilling.isProseOnlyMentionClause(line, at, at + '`AGENTS.md`'.length),
      true,
      `prose ${index} ${line} is prose-only`
    );
  });

  // A normative predicate after the token keeps it declared: the passive
  // mention verb must not reclassify an `is updated` / `shall be updated` path.
  const keptLines = [
    'Note that `README.md` is updated.',
    'The guide notes that `README.md` shall be updated.',
    '`README.md` is updated in the guide.'
  ];
  keptLines.forEach((line, index) => {
    const slug = `00999-cr707-kept-${index}`;
    assertScans(notesSpec(slug, line), slug, { expected: [TARGET, 'README.md'], forbidden: ['AGENTS.md'] }, `kept ${index} ${line}`);
  });
});

test('CR-708: shared-list scope survives fillers, quantifiers, and as-well-as', () => {
  const dropCases = [
    ['Skip `AGENTS.md` and also `README.md`.', ['AGENTS.md', 'README.md'], [TARGET]],
    ['Exclude `AGENTS.md`, and also `README.md`.', ['AGENTS.md', 'README.md'], [TARGET]],
    ['Skip both `AGENTS.md` and `README.md`.', ['AGENTS.md', 'README.md'], [TARGET]],
    ['Skip any `AGENTS.md` and `README.md`.', ['AGENTS.md', 'README.md'], [TARGET]],
    ['Skip all `AGENTS.md` and `README.md`.', ['AGENTS.md', 'README.md'], [TARGET]],
    ['Skip `AGENTS.md` as well as `README.md`.', ['AGENTS.md', 'README.md'], [TARGET]],
    ['Exclude `AGENTS.md` and then also `README.md`.', ['AGENTS.md', 'README.md'], [TARGET]],
    ['Omit `AGENTS.md` and then `README.md`.', ['AGENTS.md', 'README.md'], [TARGET]],
    ['Avoid any changes to `AGENTS.md` and `README.md`.', ['AGENTS.md', 'README.md'], [TARGET]],
    ['Avoid all changes to `AGENTS.md` and `README.md`.', ['AGENTS.md', 'README.md'], [TARGET]],
    ['Avoid changes to `AGENTS.md` and also `README.md`.', ['AGENTS.md', 'README.md'], [TARGET]],
    ['Refrain from making any changes to `AGENTS.md` and `README.md`.', ['AGENTS.md', 'README.md'], [TARGET]],
    ['Avoid making any changes to `AGENTS.md` and also `README.md`.', ['AGENTS.md', 'README.md'], [TARGET]],
    ['Do not make any changes to `AGENTS.md` and `README.md`.', ['AGENTS.md', 'README.md'], [TARGET]],
    [
      'Update `README.md` instead of making any changes to `AGENTS.md` and also `GLOSSARY.md`.',
      ['AGENTS.md', 'GLOSSARY.md'],
      [TARGET, 'README.md']
    ],
    [
      'Update `README.md` instead of modifying `AGENTS.md` and also `GLOSSARY.md`.',
      ['AGENTS.md', 'GLOSSARY.md'],
      [TARGET, 'README.md']
    ],
    [
      'Update `README.md` instead of modifying `AGENTS.md` as well as `GLOSSARY.md`.',
      ['AGENTS.md', 'GLOSSARY.md'],
      [TARGET, 'README.md']
    ]
  ];
  dropCases.forEach(([line, forbiddenFiles, expectedFiles], index) => {
    const slug = `00999-cr708-drop-${index}`;
    assertScans(
      notesSpec(slug, line),
      slug,
      { expected: expectedFiles, forbidden: forbiddenFiles },
      `drop ${index} ${line}`
    );
  });

  // A negated exclusion keeps the whole shared list, filler included.
  const keptLines = [
    ['Do not skip `AGENTS.md` and also `README.md`.', ['AGENTS.md', 'README.md']],
    ['Do not skip both `AGENTS.md` and `README.md`.', ['AGENTS.md', 'README.md']],
    ['Skip `AGENTS.md` and also update `README.md`.', ['README.md']]
  ];
  keptLines.forEach(([line, expectedFiles], index) => {
    const slug = `00999-cr708-kept-${index}`;
    const forbiddenFiles = expectedFiles.includes('AGENTS.md') ? [] : ['AGENTS.md'];
    assertScans(
      notesSpec(slug, line),
      slug,
      { expected: [TARGET, ...expectedFiles], forbidden: forbiddenFiles },
      `kept ${index} ${line}`
    );
  });
});
