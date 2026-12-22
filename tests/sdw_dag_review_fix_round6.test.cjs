'use strict';

// Spec 00202 review fix round 5 regressions (CR-601..CR-604):
// CR-601 prohibition boundaries missing newline/list/blank-line separators,
// CR-602 prose-only after-token predicates overriding affirmative edit objects,
// CR-603 prohibition lexicon gaps (mention/reference/list/ignore/include,
// contractions, instead-of, be-left/out-of-scope predicates, avoid-changes),
// CR-604 clause filler/conjunction gaps and review-of over-splitting.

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

test('CR-601: newline, blank-line, and list-item boundaries stop prohibition leaking into the next clause', () => {
  const keepCases = [
    ['- Never update `AGENTS.md`', '- Update `README.md`'],
    ['Do not modify `AGENTS.md`', 'Update `README.md`'],
    ['Never update `AGENTS.md`', '', 'Update `README.md`'],
    ['1. Never update `AGENTS.md`', '2. Update `README.md`'],
    ['* Never update `AGENTS.md`', '* Update `README.md`'],
    ['Never update `AGENTS.md`', 'then update `README.md`'],
    ['Never update `AGENTS.md`', 'The system shall update `README.md`'],
    ['Never update `AGENTS.md`', '`README.md` must be updated for the widget.']
  ];
  keepCases.forEach((bodyLines, index) => {
    const slug = `00999-cr601-newline-${index}`;
    assertScans(
      notesSpec(slug, bodyLines),
      slug,
      { expected: [TARGET, 'README.md'], forbidden: ['AGENTS.md'] },
      `newline ${index} ${JSON.stringify(bodyLines)}`
    );
  });

  // A shared prohibition list stays prohibited on one line and when wrapped
  // after a comma; a wrapped prose mention keeps its governing marker.
  const dropCases = [
    ['Never update `AGENTS.md`, `README.md`.'],
    ['Never update `AGENTS.md`,', '`README.md`.'],
    ['Prose-only mentions of', '`AGENTS.md` stay out of write sets.']
  ];
  dropCases.forEach((bodyLines, index) => {
    const slug = `00999-cr601-shared-${index}`;
    assertScans(
      notesSpec(slug, bodyLines),
      slug,
      { expected: [TARGET], forbidden: ['AGENTS.md', 'README.md'] },
      `shared ${index} ${JSON.stringify(bodyLines)}`
    );
  });
});

test('CR-602: trailing context phrases do not override an affirmative edit object', () => {
  const affirmativeLines = [
    'Update `README.md` for context on the widget.',
    'Update `README.md` in passing to fix a typo.',
    'Modify `README.md` incidentally.',
    'Document `README.md` for context.',
    'Update `README.md` for reference only.',
    'Add `README.md` for context only.',
    'Update `README.md` only as context for the widget.'
  ];
  affirmativeLines.forEach((line, index) => {
    const slug = `00999-cr602-affirm-${index}`;
    assertScans(notesSpec(slug, line), slug, { expected: [TARGET, 'README.md'], forbidden: ['AGENTS.md'] }, `affirmative ${index} ${line}`);
  });

  const proseLines = [
    'The spec mentions `AGENTS.md` only as context.',
    'Update the guide to mention `AGENTS.md` only as context.',
    '`AGENTS.md` is mentioned only as context.'
  ];
  proseLines.forEach((line, index) => {
    const slug = `00999-cr602-prose-${index}`;
    assertScans(notesSpec(slug, line), slug, { expected: [TARGET], forbidden: ['AGENTS.md'] }, `prose ${index} ${line}`);
  });
});

test('CR-603: prohibition lexicon covers mention-type verbs, contractions, instead-of, and unchanged/out-of-scope predicates', () => {
  const prohibitedLines = [
    'Do not mention `AGENTS.md` in the guide.',
    'Never mention `AGENTS.md` in the guide.',
    'Do not reference `AGENTS.md` in the guide.',
    'Never reference `AGENTS.md`.',
    'Do not list `AGENTS.md` among the files.',
    'Do not include `AGENTS.md` in the guide.',
    'Do not quote `AGENTS.md` in the guide.',
    'Ignore `AGENTS.md` for this change.',
    'Ignore updating `AGENTS.md`.',
    'Please ignore `AGENTS.md`.',
    '`AGENTS.md` is out of scope.',
    '`AGENTS.md` is out-of-scope.',
    '`AGENTS.md` must be left untouched.',
    '`AGENTS.md` is to be left unchanged.',
    '`AGENTS.md` should be left unchanged.',
    '`AGENTS.md` stays as-is.',
    '`AGENTS.md` must be left as-is.',
    'Leave `AGENTS.md` as-is.',
    'Avoid all changes to `AGENTS.md`.',
    'Avoid any changes to `AGENTS.md`.',
    'Avoid edits to `AGENTS.md`.',
    'Refrain from modifying `AGENTS.md`.',
    "Don't modify `AGENTS.md`.",
    'Don’t modify `AGENTS.md`.',
    "Please don't modify `AGENTS.md`.",
    "The system shouldn't update `AGENTS.md`.",
    '`AGENTS.md` mustn’t be updated.',
    'Do not replace `AGENTS.md`.',
    'Never overwrite `AGENTS.md`.'
  ];
  prohibitedLines.forEach((line, index) => {
    const slug = `00999-cr603-prohibit-${index}`;
    assertScans(notesSpec(slug, line), slug, { expected: [TARGET], forbidden: ['AGENTS.md'] }, `prohibit ${index} ${line}`);
  });

  const insteadLines = [
    'Update `README.md` instead of modifying `AGENTS.md`.',
    'Update `README.md` rather than modify `AGENTS.md`.',
    'Update `README.md` instead of mentioning `AGENTS.md`.',
    'Update `README.md` instead of `AGENTS.md`.'
  ];
  insteadLines.forEach((line, index) => {
    const slug = `00999-cr603-instead-${index}`;
    assertScans(notesSpec(slug, line), slug, { expected: [TARGET, 'README.md'], forbidden: ['AGENTS.md'] }, `instead ${index} ${line}`);
  });

  // Negated exclusions keep their object; a merely co-occurring unchanged
  // predicate does not taint an affirmative sibling object.
  const keptLines = [
    'Do not ignore `README.md`.',
    "Don't skip `README.md`.",
    'Never skip `README.md`.',
    'Update `README.md` so the guide remains unchanged.'
  ];
  keptLines.forEach((line, index) => {
    const slug = `00999-cr603-kept-${index}`;
    assertScans(notesSpec(slug, line), slug, { expected: [TARGET, 'README.md'], forbidden: ['AGENTS.md'] }, `kept ${index} ${line}`);
  });
});

test('CR-604: filler/conjunction boundaries keep affirmative siblings and review-of stays in a shared prose phrase', () => {
  const keepLines = [
    'The system must not update `AGENTS.md`, but simply update `README.md`.',
    'Never update `AGENTS.md` and now update `README.md`.',
    'The system must not update `AGENTS.md` yet update `README.md`.',
    'The system must not update `AGENTS.md` so update `README.md`.',
    'Never update `AGENTS.md`, but just update `README.md`.',
    'Never update `AGENTS.md` and actually update `README.md`.',
    'Never update `AGENTS.md`, simply update `README.md`.',
    'Never update `AGENTS.md` and directly update `README.md`.',
    'The system must not update `AGENTS.md` yet shall update `README.md`.',
    'The system must not update `AGENTS.md`, so shall update `README.md`.',
    'Prose-only mentions of `AGENTS.md` stay out, yet update `README.md`.',
    'Prose-only mentions of `AGENTS.md` stay out but review `README.md`.',
    'Never update `AGENTS.md` and replace `README.md`.'
  ];
  keepLines.forEach((line, index) => {
    const slug = `00999-cr604-keep-${index}`;
    assertScans(notesSpec(slug, line), slug, { expected: [TARGET, 'README.md'], forbidden: ['AGENTS.md'] }, `keep ${index} ${line}`);
  });

  const proseLines = [
    'Prose-only mentions of `AGENTS.md` and review of `README.md`.',
    'Prose-only mentions of `AGENTS.md` and reviews of `README.md`.'
  ];
  proseLines.forEach((line, index) => {
    const slug = `00999-cr604-prose-${index}`;
    assertScans(notesSpec(slug, line), slug, { expected: [TARGET], forbidden: ['AGENTS.md', 'README.md'] }, `prose ${index} ${line}`);
  });

  // Direct clause checks for the shared guards exported to dag_planner.
  const shared = 'Prose-only mentions of `AGENTS.md` and review of `README.md`.';
  const readmeAt = shared.indexOf('`README.md`');
  assert.equal(
    specGrilling.isProseOnlyMentionClause(shared, readmeAt, readmeAt + '`README.md`'.length),
    true,
    'shared prose-only phrase governs the review-of token'
  );
  const direct = 'Prose-only mentions of `AGENTS.md` stay out but review `README.md`.';
  const directAt = direct.indexOf('`README.md`');
  assert.equal(
    specGrilling.isProseOnlyMentionClause(direct, directAt, directAt + '`README.md`'.length),
    false,
    'direct-object review opens a fresh clause'
  );
});
