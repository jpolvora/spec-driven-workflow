'use strict';

// Spec 00169 AC2: Step 3 must not let a specification-required Exact file fall
// out of every task write set and surface only as a Step 4 full-suite failure.
// These are failing-first tests for the Exact-files parser and the Step 3
// coverage decision; no production code is modified here.

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const CONFIG_FILE = '.sdw/config.json';
const TARGET_FILE = 'skills/sdw-config/scripts/sdw_config.cjs';
const SLUG = '00999-config-sync-coverage';

function buildSpec(options = {}) {
  const exactFiles = options.exactFiles || [CONFIG_FILE];
  const lines = [
    '---',
    `slug: ${SLUG}`,
    `title: "${SLUG}"`,
    '---',
    '# Specification',
    '',
    '## Description',
    'Exercises Exact-files write-set coverage.',
    '',
    '## Acceptance Criteria',
    '- AC1: The system shall persist the dag thresholds in the config template.',
    '- AC2: The system shall keep the config schemas in sync.',
    ''
  ];
  if (!options.noExact) {
    lines.push(`Exact files and symbols: ${exactFiles.map(f => `\`${f}\``).join(', ')}.`);
    lines.push('');
  }
  return lines.join('\n');
}

function planFor(options = {}) {
  return dagPlanner.generateDagPlan(buildSpec(options), {
    slug: SLUG,
    blueprint: { targetFiles: options.targetFiles || [TARGET_FILE] },
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true
  });
}

// A coverage decision may surface as a refusal, a coverage table, a blocking
// advisory, or a waiver record. Accept any of those shapes but not silence.
function coverageSignal(plan, filePath) {
  for (const [key, value] of Object.entries(plan || {})) {
    if (!/coverage|advis|waiv|uncover|exact|missing/i.test(key)) continue;
    if (JSON.stringify(value).includes(filePath)) return true;
  }
  return false;
}

test('AC2: dagPlanner exposes an Exact-files parser for Step 3', () => {
  assert.equal(
    typeof dagPlanner.extractExactFiles,
    'function',
    'Step 3 needs dagPlanner.extractExactFiles to read the Exact files and symbols line'
  );
});

test('AC2: extractExactFiles returns normalized project-relative paths from the Exact files line', () => {
  const spec = buildSpec({
    exactFiles: ['./.sdw/config.json', 'skills\\sdw-run\\scripts\\dag_planner.cjs']
  });
  assert.deepStrictEqual(
    dagPlanner.extractExactFiles(spec),
    [CONFIG_FILE, 'skills/sdw-run/scripts/dag_planner.cjs'],
    'Exact paths are forward-slashed and stripped of a leading ./, in declaration order'
  );
});

test('AC2: a specification with no Exact files line parses an empty Exact-files set', () => {
  assert.deepStrictEqual(
    dagPlanner.extractExactFiles(buildSpec({ noExact: true })),
    [],
    'a specification that declares no Exact files has nothing to cover, not a failure'
  );
});

// Spec 00196 AC1-AC4: the canonical refined shape is a plain label followed
// by a bullet or numbered list; parsing stops at a heading or non-list block.
test('00196 AC1/AC2: plain Exact-files label with a bullet list parses paths and strips hints', () => {
  const spec = [
    '# Spec',
    '',
    'Exact files and symbols:',
    '',
    '- `skills/sdw-run/scripts/dag_planner.cjs` (`extractExactFiles`)',
    '- `tests/sdw_315_write_set_extension.test.cjs` (new)',
    '- `skills/sdw-run/scripts/evidence_validator.cjs` — `validateWriteSet`',
    ''
  ].join('\n');
  assert.deepStrictEqual(
    dagPlanner.extractExactFiles(spec),
    [
      'skills/sdw-run/scripts/dag_planner.cjs',
      'tests/sdw_315_write_set_extension.test.cjs',
      'skills/sdw-run/scripts/evidence_validator.cjs'
    ],
    'bullet entries parse in declaration order with parenthetical hints stripped'
  );
});

test('00196 AC1/AC2: plain label with a numbered list and bare paths parses normalized paths', () => {
  const spec = [
    'Exact files and symbols:',
    '',
    '1. ./skills/sdw-spec/scripts/spec_creator.cjs (`synthesizeCanonicalSpec`)',
    '2) skills/sdw-spec/scripts/validate_spec.cjs (conflictTokens)',
    ''
  ].join('\n');
  assert.deepStrictEqual(
    dagPlanner.extractExactFiles(spec),
    ['skills/sdw-spec/scripts/spec_creator.cjs', 'skills/sdw-spec/scripts/validate_spec.cjs'],
    'numbered bare entries normalize slashes and leading ./ in declaration order'
  );
});

test('00196 AC3: a label list stops at the next heading and at a non-list block', () => {
  const spec = [
    'Exact files and symbols:',
    '',
    '- `src/a.cjs`',
    '- `src/a.cjs`',
    '- `tests/a.test.cjs`',
    '',
    '### Validation commands',
    '',
    '- `node --test tests/validation_only.test.cjs`',
    '',
    'Exact files and symbols:',
    '',
    '- `src/b.cjs`',
    '',
    'A plain paragraph interrupts the list.',
    '',
    '- `src/after_paragraph.cjs`',
    ''
  ].join('\n');
  assert.deepStrictEqual(
    dagPlanner.extractExactFiles(spec),
    ['src/a.cjs', 'tests/a.test.cjs', 'src/b.cjs'],
    'duplicates collapse in order, validation commands stay excluded, and parsing ends at a non-list block'
  );
});

test('AC2: Step 3 does not silently omit an unassigned, unwaived Exact config path', () => {
  const plan = planFor({ targetFiles: [TARGET_FILE] });
  const assigned = (plan.tasks || []).some((task) => (task.targetFiles || []).includes(CONFIG_FILE));
  const refused = plan.refused === true;
  const surfaced = coverageSignal(plan, CONFIG_FILE);
  assert.ok(
    assigned || refused || surfaced,
    `Step 3 must assign, waive, refuse, or record a blocking advisory for ${CONFIG_FILE} instead of dispatching a plan that omits it; plan=${JSON.stringify(plan).slice(0, 800)}`
  );
});

test('AC2: a refused Step 3 names the Exact path no write set covers', () => {
  const plan = planFor({ targetFiles: [TARGET_FILE] });
  if (plan.refused === true) {
    assert.match(
      JSON.stringify(plan),
      /\.sdw\/config\.json/,
      'a fail-closed Step 3 names the uncovered Exact path so dispatch can report it'
    );
  }
});

test('AC2: complete coverage does not fail Step 3 or raise an advisory for the covered path', () => {
  const plan = planFor({ targetFiles: [CONFIG_FILE, TARGET_FILE] });
  assert.notEqual(plan.refused, true, 'an Exact file assigned to a task write set keeps Step 3 green');
  const assigned = (plan.tasks || []).some((task) => (task.targetFiles || []).includes(CONFIG_FILE));
  assert.equal(assigned, true, 'the covered Exact file is present in a task write set');
});
