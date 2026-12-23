'use strict';

// Spec 00202 review round 1 regressions:
// CR-001 blueprint/descriptive-section ingress leaks,
// CR-002 shared write-set array mutation,
// CR-003 whole-line prose-only haystack dropping same-line declarations,
// CR-004 mixed refusal precedence masking unassignable Exact files.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const specGrilling = require('../skills/sdw-run/scripts/spec_grilling.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');

function allWriteSets(plan) {
  return [...new Set((plan.tasks || []).flatMap((task) => task.targetFiles || []))];
}

function buildSpec({ slug, criteria, exactFiles = [], body = [] }) {
  const lines = [
    '---',
    `slug: ${slug}`,
    `title: "${slug}"`,
    '---',
    '# Specification',
    '',
    '### Acceptance Criteria',
    ...criteria,
    ''
  ];
  if (exactFiles.length > 0) {
    lines.push('### Exact files and symbols', ...exactFiles.map((file) => `- \`${file}\`: fixture symbol`), '');
  }
  lines.push(...body);
  return lines.join('\n');
}

test('CR-001: real 00199/00200 Step 2 blueprints are filtered to declared targets on ingress', () => {
  const fixtures = [
    {
      file: '.sdw/specs/00199-evaluate-gemini-helium-and-hydrogen-mode.md',
      slug: '00199-evaluate-gemini-helium-and-hydrogen-mode',
      forbidden: [
        'skills/sdw-rules/scripts/sdw_rules.cjs',
        'skills/sdw-spec/scripts/validate_spec.cjs',
        'skills/sdw-retro/scripts/find_session_transcript.cjs',
        '.sdw/config.json'
      ],
      required: ['skills/sdw-run/scripts/harness_adapters.cjs', 'skills/sdw-config/scripts/sdw_config.cjs']
    },
    {
      file: '.sdw/specs/00200-add-named-llm-configuration-profiles-def.md',
      slug: '00200-add-named-llm-configuration-profiles-def',
      forbidden: [
        'skills/sdw-rules/scripts/sdw_rules.cjs',
        'skills/sdw-spec/scripts/validate_spec.cjs',
        'scripts/build-site.cjs',
        'tests/sdw_config_defaults.test.cjs'
      ],
      required: ['skills/sdw-config/scripts/sdw_config.cjs', 'GLOSSARY.md', 'README.md', 'FEATURES.md']
    }
  ];
  for (const fixture of fixtures) {
    const content = fs.readFileSync(path.join(REPO_ROOT, fixture.file), 'utf8');
    const blueprint = specGrilling.generateRefinementBlueprint(content);
    const plan = dagPlanner.generateDagPlan(content, {
      slug: fixture.slug,
      blueprint,
      targetRoot: REPO_ROOT,
      segregateTests: true,
      quiet: true
    });
    assert.notEqual(plan.refused, true, `${fixture.slug} must plan: ${plan.error || ''}`);
    const files = allWriteSets(plan);
    for (const forbidden of fixture.forbidden) {
      assert.ok(!files.includes(forbidden), `${fixture.slug} must not leak ${forbidden} into write sets`);
    }
    for (const required of fixture.required) {
      assert.ok(files.includes(required), `${fixture.slug} keeps declared ${required}`);
    }

    const declared = dagPlanner.resolveDeclaredTargetFiles(content, { slug: fixture.slug, targetRoot: REPO_ROOT });
    const previewPlan = dagPlanner.generateDagPlan(content, {
      slug: fixture.slug,
      blueprint: { targetFiles: declared },
      targetRoot: REPO_ROOT,
      segregateTests: true,
      quiet: true
    });
    assert.deepEqual(
      allWriteSets(plan).sort(),
      allWriteSets(previewPlan).sort(),
      `${fixture.slug} configured run and declared-target preview write sets agree`
    );
  }
});

test('CR-001: descendant subsections of excluded headings and evidence lines stay out of referenced targets', () => {
  const slug = '00999-hidden-subsection';
  const content = buildSpec({
    slug,
    criteria: ['- AC1: The system shall update `skills/sdw-config/scripts/sdw_config.cjs`.'],
    exactFiles: ['skills/sdw-config/scripts/sdw_config.cjs'],
    body: [
      '### Architectural Design',
      '',
      '#### Detail',
      '',
      'Update `skills/sdw-rules/scripts/sdw_rules.cjs` in the detail design.',
      '',
      '### Model Evaluation & Compatibility Analysis',
      '',
      'Evidence sources: `skills/sdw-retro/scripts/find_session_transcript.cjs`.',
      '',
      '#### Compatibility Detail',
      '',
      '`skills/sdw-spec/scripts/validate_spec.cjs` is described here.',
      ''
    ]
  });
  const forbidden = [
    'skills/sdw-rules/scripts/sdw_rules.cjs',
    'skills/sdw-retro/scripts/find_session_transcript.cjs',
    'skills/sdw-spec/scripts/validate_spec.cjs'
  ];
  const referenced = dagPlanner.extractSpecReferencedTargetFiles(content, REPO_ROOT);
  const declared = dagPlanner.resolveDeclaredTargetFiles(content, { slug, targetRoot: REPO_ROOT });
  for (const file of forbidden) {
    assert.ok(!referenced.includes(file), `referenced set excludes ${file}`);
    assert.ok(!declared.includes(file), `declared set excludes ${file}`);
  }

  const blueprint = specGrilling.generateRefinementBlueprint(content);
  const plan = dagPlanner.generateDagPlan(content, {
    slug,
    blueprint,
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true
  });
  assert.notEqual(plan.refused, true);
  const files = allWriteSets(plan);
  for (const file of forbidden) {
    assert.ok(!files.includes(file), `${file} must not leak through blueprint ingress`);
  }

  const fallbackPlan = dagPlanner.generateDagPlan(content, {
    slug,
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true
  });
  finalFallbackCheck(fallbackPlan, forbidden);
});

function finalFallbackCheck(plan, forbidden) {
  assert.notEqual(plan.refused, true);
  const files = allWriteSets(plan);
  for (const file of forbidden) {
    assert.ok(!files.includes(file), `${file} must not leak through the fallback scan`);
  }
}

test('CR-002: exact-file assignment breaks shared write-set references so matching tasks stay isolated', () => {
  const slug = '00999-shared-write-set';
  const content = buildSpec({
    slug,
    criteria: [
      '- AC1: The system shall keep `skills/sdw-config/scripts/sdw_config.cjs` deterministic.',
      '- AC2: The system shall report the widget summary.',
      '- AC3: The system shall preserve the widget counter.',
      '- AC4: The system shall log the widget state.',
      '- AC5: The system shall validate the widget options.',
      '- AC6: The system shall update `GLOSSARY.md` documentation.'
    ],
    exactFiles: [
      'skills/sdw-config/scripts/sdw_config.cjs',
      'GLOSSARY.md',
      'tests/widget_ac6.test.cjs'
    ]
  });
  const plan = dagPlanner.generateDagPlan(content, {
    slug,
    blueprint: { targetFiles: ['skills/sdw-config/scripts/sdw_config.cjs'] },
    targetRoot: REPO_ROOT,
    segregateTests: true,
    quiet: true
  });
  assert.notEqual(plan.refused, true, `standard fixture must plan: ${plan.error || ''}`);
  const ac6Tasks = plan.tasks.filter((task) => task.role !== 'test_author' && (task.coveredAcs || []).includes('AC6'));
  const otherImplTasks = plan.tasks.filter((task) =>
    task.role !== 'test_author' && !(task.coveredAcs || []).includes('AC6'));
  assert.ok(ac6Tasks.some((task) => (task.targetFiles || []).includes('GLOSSARY.md')), 'AC6 task owns GLOSSARY.md');
  for (const task of otherImplTasks) {
    assert.ok(!(task.targetFiles || []).includes('GLOSSARY.md'), `${task.id} must not receive GLOSSARY.md`);
  }

  const testTasks = plan.tasks.filter((task) => task.role === 'test_author');
  assert.ok(testTasks.length >= 2, 'standard segregated fixture carries multiple test-author tasks');
  const testOwners = testTasks.filter((task) => (task.targetFiles || []).includes('tests/widget_ac6.test.cjs'));
  assert.deepEqual(testOwners.map((task) => task.id), [testTasks[0].id], 'only the assigned test-author task owns the test file');
});

test('CR-003: prose-only marker in a sibling semicolon clause does not drop same-line declarations', () => {
  const slug = '00999-widget-prose-semicolon';
  const target = 'skills/sdw-config/scripts/sdw_config.cjs';
  const content = buildSpec({
    slug,
    criteria: [`- AC1: The system shall update \`${target}\`.`],
    body: [
      '## Notes',
      '',
      'Update `README.md` with the guide; prose-only mentions of `AGENTS.md` stay out of write sets.',
      'Prose-only mentions of `AGENTS.md`, `FEATURES.md` stay out of write sets.',
      ''
    ]
  });

  const referenced = dagPlanner.extractSpecReferencedTargetFiles(content, REPO_ROOT);
  assert.ok(referenced.includes('README.md'), 'README.md affirmative clause stays in the referenced set');
  assert.ok(!referenced.includes('AGENTS.md'), 'AGENTS.md prose-only sibling stays out');
  assert.ok(!referenced.includes('FEATURES.md'), 'FEATURES.md prose-only list stays out');
  const declared = dagPlanner.resolveDeclaredTargetFiles(content, { slug, targetRoot: REPO_ROOT });
  assert.ok(declared.includes('README.md'), 'README.md stays in the declared set');
  assert.ok(!declared.includes('AGENTS.md'), 'AGENTS.md stays out of the declared set');

  for (const blueprint of [undefined, { targetFiles: [target] }]) {
    const plan = dagPlanner.generateDagPlan(content, {
      slug,
      ...(blueprint ? { blueprint } : {}),
      targetRoot: REPO_ROOT,
      segregateTests: false,
      quiet: true
    });
    assert.notEqual(plan.refused, true, `fixture must plan: ${plan.error || ''}`);
    const files = allWriteSets(plan);
    assert.ok(files.includes('README.md'), 'README.md lands in a task write set');
    assert.ok(!files.includes('AGENTS.md'), 'AGENTS.md stays out of every write set');
    assert.ok(!files.includes('FEATURES.md'), 'FEATURES.md stays out of every write set');
  }
});

test('CR-004: mixed overflow and unassignable Exact files report exact-files-uncovered naming the unassignable path', () => {
  const slug = '00999-mixed-refusal';
  const ownSpec = `.sdw/specs/${slug}.md`;
  const content = buildSpec({
    slug,
    criteria: [
      '- AC1: The system shall keep the widget deterministic.',
      '- AC2: The system shall report the widget summary.'
    ],
    exactFiles: ['GLOSSARY.md', ownSpec]
  });
  const plan = dagPlanner.generateDagPlan(content, {
    slug,
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true,
    dag: { maxUnits: 1, maxAcsPerUnit: 5, maxFilesPerUnit: 3 }
  });
  assert.equal(plan.refused, true, 'mixed scenario still refuses');
  assert.equal(plan.reason, 'exact-files-uncovered', 'own-spec unassignable path is not masked by cap-exceeded');
  assert.ok(plan.missingExactFiles.includes(ownSpec), 'missingExactFiles names the unassignable own-spec path');
  assert.match(String(plan.error || ''), /exact-files-uncovered|Exact files in no task write set/, 'error identifies uncovered Exact files');
  assert.ok(String(plan.error || '').includes(ownSpec), 'error names the unassignable own-spec path');
});
