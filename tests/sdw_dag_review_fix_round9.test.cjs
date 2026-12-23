'use strict';

// Spec 00202 review fix round 9 regressions (CR-709..CR-710):
// CR-709 candidate-validity leak in looksLikeProjectPath (paren/quote tokens
// surviving into the Step 2 blueprint),
// CR-710 prose-only trailing qualifier `as reference only` (active and
// passive forms) treated as a declaration.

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

test('CR-709: looksLikeProjectPath rejects paren and quote candidate tokens', () => {
  const invalid = [
    'skills/sdw-config/scripts/(paren).cjs',
    'skills/sdw-config/scripts/a(b).cjs',
    'skills/sdw-config/scripts/a)b.cjs',
    "skills/sdw-config/scripts/'quoted'.cjs",
    "skills/sdw-config/scripts/a'b.cjs",
    'skills/sdw-config/scripts/"quoted".cjs',
    'skills/sdw-config/scripts/`tick`.cjs',
    'skills/sdw-config/scripts/{brace}.cjs',
    'skills/sdw-config/scripts/}brace.cjs',
    'skills/sdw-config/scripts/<angle>.cjs',
    'skills/sdw-config/scripts/star*.cjs',
    'skills/sdw-config/scripts/with space.cjs'
  ];
  for (const token of invalid) {
    assert.equal(specGrilling.looksLikeProjectPath(token), null, `rejects ${token}`);
  }
  const valid = [
    'skills/sdw-config/scripts/sdw_config.cjs',
    'skills/sdw-run/scripts/spec_grilling.cjs',
    'skills/x-y_z/scripts/a.b1.cjs',
    'skills/x/real.cjs'
  ];
  for (const token of valid) {
    assert.equal(specGrilling.looksLikeProjectPath(token), token, `keeps ${token}`);
  }

  // The Step 2 blueprint and direct consumers never receive the dirty tokens.
  const content = [
    'Update `skills/sdw-config/scripts/(paren).cjs`.',
    "Update `skills/sdw-config/scripts/'quoted'.cjs`.",
    'Update `skills/x/real.cjs`.'
  ].join('\n');
  const blueprint = specGrilling.generateRefinementBlueprint(content);
  assert.ok(blueprint.targetFiles.includes('skills/x/real.cjs'), 'blueprint keeps the valid path');
  for (const token of invalid) {
    assert.ok(!blueprint.targetFiles.includes(token), `blueprint excludes ${token}`);
    assert.ok(!specGrilling.extractTargetFiles(content).includes(token), `extractTargetFiles excludes ${token}`);
  }

  // Declared-new ingress uses the same candidate test.
  const declaredContent = [
    '# T', '', '## Implementation Plan', '', '### Tasks', '',
    'New files: `skills/sdw-config/scripts/(paren).cjs`, `skills/sdw-config/scripts/real.cjs`',
    ''
  ].join('\n');
  assert.deepEqual(
    specGrilling.extractDeclaredNewFiles(declaredContent),
    ['skills/sdw-config/scripts/real.cjs'],
    'declared-new keeps only the valid path'
  );

  // Planner integration: the invalid token never reaches a write set, and
  // the Exact-files validator agrees with looksLikeProjectPath.
  const parenPath = 'skills/sdw-config/scripts/(paren).cjs';
  const slug = '00999-cr709-notes';
  assertScans(notesSpec(slug, `Update \`${parenPath}\`.`), slug, { expected: [TARGET], forbidden: [parenPath] }, 'paren notes');
  const exactSlug = '00999-cr709-exact';
  const exactContent = buildSpec({
    slug: exactSlug,
    criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
    exactFiles: ["skills/sdw-config/scripts/'quoted'.cjs", TARGET]
  });
  const exactFiles = dagPlanner.extractExactFiles(exactContent, { targetRoot: REPO_ROOT });
  assert.ok(exactFiles.includes(TARGET), 'exact-files keeps the valid path');
  assert.ok(!exactFiles.includes("skills/sdw-config/scripts/'quoted'.cjs"), 'exact-files excludes the quoted token');
});

test('CR-710: as-reference-only qualifiers stay out of write sets', () => {
  const proseLines = [
    'Load `AGENTS.md` as reference only.',
    '`AGENTS.md` is loaded as reference only.',
    '`AGENTS.md` was loaded as reference only.',
    'Consider `AGENTS.md` as reference only.',
    '`AGENTS.md` should be loaded as reference only.',
    '`AGENTS.md` is shown as reference only.',
    'As reference only: `AGENTS.md`.',
    'As reference only, load `AGENTS.md`.',
    'For reference only, load `AGENTS.md`.',
    'The guide mentions, as reference only, `AGENTS.md`.'
  ];
  proseLines.forEach((line, index) => {
    const slug = `00999-cr710-prose-${index}`;
    assertScans(notesSpec(slug, line), slug, { expected: [TARGET], forbidden: ['AGENTS.md'] }, `prose ${index} ${line}`);
    const at = line.indexOf('`AGENTS.md`');
    assert.equal(
      specGrilling.isProseOnlyMentionClause(line, at, at + '`AGENTS.md`'.length),
      true,
      `prose ${index} ${line} is prose-only`
    );
  });

  // A shared list under one trailing qualifier stays prose-only per token.
  const sharedLine = 'Load `AGENTS.md` and `README.md` as reference only.';
  const sharedSlug = '00999-cr710-shared';
  assertScans(notesSpec(sharedSlug, sharedLine), sharedSlug, { expected: [TARGET], forbidden: ['AGENTS.md', 'README.md'] }, 'shared as-reference-only');
  for (const file of ['AGENTS.md', 'README.md']) {
    const at = sharedLine.indexOf(`\`${file}\``);
    assert.equal(
      specGrilling.isProseOnlyMentionClause(sharedLine, at, at + file.length + 2),
      true,
      `shared token ${file} is prose-only`
    );
  }

  // Affirmative-edit parity (CR-602): an edit verb governing the token wins
  // over the trailing qualifier, in both for- and as-forms, and a passive
  // edit predicate without the reference-only qualifier stays declared.
  const keptLines = [
    'Update `README.md` as reference only.',
    'Update `README.md` for reference only.',
    '`README.md` is updated for context.',
    '`README.md` is updated in the guide.'
  ];
  keptLines.forEach((line, index) => {
    const slug = `00999-cr710-kept-${index}`;
    assertScans(notesSpec(slug, line), slug, { expected: [TARGET, 'README.md'], forbidden: ['AGENTS.md'] }, `kept ${index} ${line}`);
  });

  // AC ingress: a load-only-as-reference criterion names no target.
  const acSlug = '00999-cr710-ac';
  const acContent = buildSpec({
    slug: acSlug,
    criteria: [
      '- AC1: The system shall load `AGENTS.md` as reference only.',
      `- AC2: The system shall update \`${TARGET}\`.`
    ]
  });
  const named = dagPlanner.extractSpecNamedTargetFiles(acContent, REPO_ROOT);
  assert.ok(!named.includes('AGENTS.md'), 'AC load-as-reference names no target');
  assert.ok(named.includes(TARGET), 'AC ingress keeps the blueprint target');

  // Ordered-step ingress: load-only-as-reference names no assignable file.
  const stepSlug = '00999-cr710-step';
  const stepContent = buildSpec({
    slug: stepSlug,
    criteria: [`- AC1: The system shall update \`${TARGET}\`.`],
    orderedSteps: ['1. Load `AGENTS.md` as reference only. Done when: passes.']
  });
  const step = dagPlanner.parseOrderedSteps(stepContent)[0];
  assert.ok(step, 'ordered-step fixture parses one step');
  const info = dagPlanner.extractOrderedStepFiles(step, { slug: stepSlug, targetRoot: REPO_ROOT });
  assert.ok(!info.targetFiles.includes('AGENTS.md'), 'ordered-step targetFiles excludes as-reference-only path');
  assert.ok(!info.namedFiles.includes('AGENTS.md'), 'ordered-step namedFiles excludes as-reference-only path');
});
