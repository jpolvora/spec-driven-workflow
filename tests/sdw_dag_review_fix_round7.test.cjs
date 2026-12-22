'use strict';

// Spec 00202 review fix round 6 regressions (CR-701..CR-705):
// CR-701 clause-boundary over-split severing governors (lead-in lists,
// fronted subjects wrapped across a newline, participial including),
// CR-702 prose-only after-predicates gated by non-edit verbs (load/read)
// and verb substrings inside path tokens,
// CR-703 shared-list exclusion/instead-of scope not propagated,
// CR-704 cannot/can't/couldn't/wouldn't negation forms,
// CR-705 plain mention verbs governing a token classified prose-only.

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

test('CR-701: lead-in lists, fronted subjects, and including keep their governing clause', () => {
  const dropCases = [
    [['Do not modify the following files:', '- `AGENTS.md`', '', 'Update `README.md`.'], ['README.md']],
    [['The following are prose-only mentions:', '- `AGENTS.md`'], []],
    [['Prose-only mentions:', '- `AGENTS.md`'], []],
    [['`AGENTS.md`', 'shall not be updated.'], []],
    [['`AGENTS.md`', 'should stay out of write sets.'], []],
    [['`AGENTS.md`', 'must be left unchanged.'], []],
    [['`AGENTS.md`,', 'shall not be updated.'], []],
    [['Do not modify the guide, including `AGENTS.md`.'], []],
    [['Do not modify', '`AGENTS.md`.'], []],
    [['The system shall not', 'update `AGENTS.md`.'], []]
  ];
  dropCases.forEach(([bodyLines, extraExpected], index) => {
    const slug = `00999-cr701-drop-${index}`;
    assertScans(
      notesSpec(slug, bodyLines),
      slug,
      { expected: [TARGET, ...extraExpected], forbidden: ['AGENTS.md'] },
      `drop ${index} ${JSON.stringify(bodyLines)}`
    );
  });

  // A numbered lead-in list stays under its governor for every item.
  const slug = '00999-cr701-numbered';
  assertScans(
    notesSpec(slug, ['Do not modify the following files:', '1. `AGENTS.md`', '2. `README.md`']),
    slug,
    { expected: [TARGET], forbidden: ['AGENTS.md', 'README.md'] },
    'numbered lead-in list'
  );
});

test('CR-702: read-only verbs and path-token verb substrings do not gate prose-only predicates', () => {
  const proseLines = [
    'Read `AGENTS.md` only as context.',
    'Load `AGENTS.md` for reference only.',
    'Loading `AGENTS.md` for reference only.',
    'Read `AGENTS.md` for context.',
    'See `skills/sdw-run/scripts/update.cjs` for `AGENTS.md` only as context.',
    'See skills/sdw-run/scripts/update.cjs for `AGENTS.md` only as context.'
  ];
  proseLines.forEach((line, index) => {
    const slug = `00999-cr702-prose-${index}`;
    assertScans(notesSpec(slug, line), slug, { expected: [TARGET], forbidden: ['AGENTS.md'] }, `prose ${index} ${line}`);
  });

  // Affirmative write verbs still govern their object (CR-602 stays green).
  const affirmativeLines = [
    'Document `README.md` for context.',
    'Update `README.md` only as context for the widget.'
  ];
  affirmativeLines.forEach((line, index) => {
    const slug = `00999-cr702-affirm-${index}`;
    assertScans(notesSpec(slug, line), slug, { expected: [TARGET, 'README.md'], forbidden: ['AGENTS.md'] }, `affirmative ${index} ${line}`);
  });

  const readLine = 'Read `AGENTS.md` only as context.';
  const at = readLine.indexOf('`AGENTS.md`');
  assert.equal(
    specGrilling.isProseOnlyMentionClause(readLine, at, at + '`AGENTS.md`'.length),
    true,
    'Read ... only as context is prose-only'
  );
});

test('CR-703: exclusion and instead-of governors propagate across shared lists', () => {
  const dropLines = [
    'Skip `AGENTS.md` and `README.md`.',
    'Ignore `AGENTS.md` and `README.md`.',
    'Exclude `AGENTS.md`, `README.md`.',
    'Omit `AGENTS.md` and `GLOSSARY.md`.',
    'Avoid `AGENTS.md`, `README.md`.',
    'Skip updating `AGENTS.md` and `README.md`.'
  ];
  dropLines.forEach((line, index) => {
    const slug = `00999-cr703-drop-${index}`;
    const forbidden = line.includes('GLOSSARY.md') ? ['AGENTS.md', 'GLOSSARY.md'] : ['AGENTS.md', 'README.md'];
    assertScans(notesSpec(slug, line), slug, { expected: [TARGET], forbidden }, `shared ${index} ${line}`);
  });

  const insteadLines = [
    'Update `README.md` instead of modifying `AGENTS.md` and `GLOSSARY.md`.',
    'Update `README.md` rather than modifying `AGENTS.md`, `GLOSSARY.md`.',
    'Update `README.md` instead of `AGENTS.md` and `GLOSSARY.md`.'
  ];
  insteadLines.forEach((line, index) => {
    const slug = `00999-cr703-instead-${index}`;
    assertScans(
      notesSpec(slug, line),
      slug,
      { expected: [TARGET, 'README.md'], forbidden: ['AGENTS.md', 'GLOSSARY.md'] },
      `instead ${index} ${line}`
    );
  });

  const leadIn = ['Exclude the following files:', '- `AGENTS.md`', '- `README.md`'];
  const leadSlug = '00999-cr703-leadin';
  assertScans(
    notesSpec(leadSlug, leadIn),
    leadSlug,
    { expected: [TARGET], forbidden: ['AGENTS.md', 'README.md'] },
    'exclusion lead-in list'
  );

  // A fresh verb after the shared list keeps its object; a negated
  // exclusion keeps the whole list.
  const keptLines = [
    ['Skip `AGENTS.md` and update `README.md`.', ['README.md'], ['AGENTS.md']],
    ['Do not skip `AGENTS.md` and `README.md`.', ['AGENTS.md', 'README.md'], []],
    ['Cannot skip `README.md`.', ['README.md'], ['AGENTS.md']]
  ];
  keptLines.forEach(([line, expectedFiles, forbiddenFiles], index) => {
    const slug = `00999-cr703-kept-${index}`;
    assertScans(
      notesSpec(slug, line),
      slug,
      { expected: [TARGET, ...expectedFiles], forbidden: forbiddenFiles },
      `kept ${index} ${line}`
    );
  });
});

test('CR-704: cannot/can\'t/couldn\'t/wouldn\'t negations prohibit like other modals', () => {
  const prohibitedLines = [
    'Cannot update `AGENTS.md`.',
    "Can't modify `AGENTS.md`.",
    'Can’t modify `AGENTS.md`.',
    "Couldn't update `AGENTS.md`.",
    'Could not update `AGENTS.md`.',
    'Can not update `AGENTS.md`.',
    "Wouldn't modify `AGENTS.md`.",
    'Wouldn’t modify `AGENTS.md`.',
    '`AGENTS.md` cannot be updated.',
    '`AGENTS.md` can\'t be updated.',
    '`AGENTS.md` could not be updated.',
    '`AGENTS.md` couldn’t be updated.'
  ];
  prohibitedLines.forEach((line, index) => {
    const slug = `00999-cr704-prohibit-${index}`;
    assertScans(notesSpec(slug, line), slug, { expected: [TARGET], forbidden: ['AGENTS.md'] }, `prohibit ${index} ${line}`);
  });
});

test('CR-705: a plain mention verb governing the token classifies it prose-only', () => {
  const proseLines = [
    'Update the guide to mention `AGENTS.md`.',
    'Mention `AGENTS.md` in the guide.',
    'Update the guide to note `AGENTS.md`.',
    'Reference `AGENTS.md` in the guide.',
    'List `AGENTS.md` among the files.',
    'Cite `AGENTS.md` in the guide.',
    'Quote `AGENTS.md` in the guide.'
  ];
  proseLines.forEach((line, index) => {
    const slug = `00999-cr705-prose-${index}`;
    assertScans(notesSpec(slug, line), slug, { expected: [TARGET], forbidden: ['AGENTS.md'] }, `mention ${index} ${line}`);
  });

  const sharedSlug = '00999-cr705-shared';
  assertScans(
    notesSpec(sharedSlug, 'Mention `AGENTS.md` and `GLOSSARY.md` in the guide.'),
    sharedSlug,
    { expected: [TARGET], forbidden: ['AGENTS.md', 'GLOSSARY.md'] },
    'shared mention list'
  );

  // An edit verb governing the token, even after a mention verb, keeps it.
  const keptLines = [
    'Update `README.md` to mention the new flag.',
    'Mention updating `README.md` in the guide.'
  ];
  keptLines.forEach((line, index) => {
    const slug = `00999-cr705-kept-${index}`;
    assertScans(notesSpec(slug, line), slug, { expected: [TARGET, 'README.md'], forbidden: ['AGENTS.md'] }, `kept ${index} ${line}`);
  });
});
