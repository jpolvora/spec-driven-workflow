'use strict';

// Spec 00084 (issue 102): DAG target files must not omit files the
// specification explicitly names. Heuristic, blueprint, or fallback-bucket
// targets are unioned with (a) spec-named production files and (b) the
// documentation files a documentation AC names (root docs such as
// `AGENTS.md` have no directory prefix), so dispatch briefs and the scope
// fence agree with the specification instead of forcing hand-authorization.

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const SLUG = '00084-wzp-chatbot-widget';

function buildSpec(criteria, body = '') {
  return [
    '---',
    `slug: ${SLUG}`,
    'title: "wzp chatbot widget"',
    '---',
    '# Specification',
    '',
    '## Description',
    'Exercises spec-named target-file union.',
    '',
    '## Acceptance Criteria',
    ...criteria,
    '',
    body
  ].join('\n');
}

function implTargetFiles(plan) {
  const impl = plan.tasks.find((t) => t.role !== 'test_author');
  assert.ok(impl, 'plan carries an implementation task');
  return impl.targetFiles || [];
}

const HEURISTIC_FILES = [
  'chatbots/responder.js',
  'chatbots/prompt.js',
  'chatbots/index.js'
];

test('AC1: blueprint targets union with the spec-named production file', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: The system shall keep responder behaviour unchanged.'
  ]);

  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });

  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  for (const file of HEURISTIC_FILES) {
    assert.ok(files.includes(file), `heuristic target ${file} retained`);
  }
  assert.ok(
    files.includes('chatbots/evolutionService.js'),
    'spec-named production file added to DAG targets'
  );
  assert.equal(
    files.filter((f) => f === 'chatbots/evolutionService.js').length,
    1,
    'spec-named file is not duplicated'
  );
});

test('AC1: documentation files named by a doc AC join the DAG targets', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC9: The system shall update `AGENTS.md` section 10.C and `README.md` for the new helper.'
  ]);

  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });

  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(files.includes('chatbots/evolutionService.js'), 'named production file included');
  assert.ok(files.includes('AGENTS.md'), 'AGENTS.md named by the doc AC included');
  assert.ok(files.includes('README.md'), 'README.md named by the doc AC included');
});

test('AC1: without a blueprint, named production and documentation files are planned', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: The system shall update `AGENTS.md` and `README.md` documentation.'
  ]);

  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    targetRoot: REPO_ROOT,
    segregateTests: false
  });

  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(files.includes('chatbots/evolutionService.js'), 'named production file included');
  assert.ok(files.includes('AGENTS.md'), 'named documentation file AGENTS.md included');
  assert.ok(files.includes('README.md'), 'named documentation file README.md included');
});

test('AC1: fallback-bucket targets union with spec-named files', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: The system shall update `README.md` documentation.'
  ]);

  const plan = dagPlanner.generateDagPlan(content, {
    slug: '00084-sdw-router-widget',
    targetRoot: REPO_ROOT,
    segregateTests: false
  });

  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(files.includes('skills/sdw-router/SKILL.md'), 'bucket target retained');
  assert.ok(files.includes('chatbots/evolutionService.js'), 'spec-named production file included');
  assert.ok(files.includes('README.md'), 'spec-named documentation file included');
});

test('AC1: segregated implementation task carries named files, test-author task does not', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: The system shall update `README.md` documentation.'
  ]);

  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: true
  });

  assert.ok(!plan.refused);
  const impl = plan.tasks.find((t) => t.role === 'implementation');
  const testAuthor = plan.tasks.find((t) => t.role === 'test_author');
  assert.ok(impl, 'segregated plan carries an implementation task');
  assert.ok(testAuthor, 'segregated plan carries a test-author task');
  assert.ok(impl.targetFiles.includes('chatbots/evolutionService.js'), 'impl carries named production file');
  assert.ok(impl.targetFiles.includes('README.md'), 'impl carries named documentation file');
  assert.ok(!testAuthor.targetFiles.includes('chatbots/evolutionService.js'), 'test-author fence excludes production file');
  assert.ok(!testAuthor.targetFiles.includes('README.md'), 'test-author fence excludes documentation file');
});

test('AC1 negative: no documentation AC invents no documentation targets, and globs are not targets', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`; the `chatbots/*.js` glob is illustrative only.',
    '- AC2: The system shall keep responder behaviour unchanged.'
  ]);

  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });

  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(files.includes('chatbots/evolutionService.js'), 'named production file included');
  assert.ok(!files.includes('AGENTS.md'), 'no invented AGENTS.md target without a doc AC');
  assert.ok(!files.includes('README.md'), 'no invented README.md target without a doc AC');
  assert.ok(files.every((f) => !f.includes('*')), 'glob pattern is not a literal target file');
});

test('AC1 negative: an ambiguous or placeholder doc token is not planned as a root target', () => {
  const content = buildSpec([
    "- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.",
    "- AC2: The system shall enforce the `SKILL.md` budget and write `000NN-v01-slug.md` on versioning."
  ]);
  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });
  const files = implTargetFiles(plan);
  assert.ok(!files.includes('SKILL.md'), 'ambiguous basename is not a root target');
  assert.ok(!files.includes('000NN-v01-slug.md'), 'placeholder is not a root target');
});

test('AC1 negative: a prohibited root doc named by an AC is not fenced', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: The system shall document the rule in the `skills/sdw-run/references/orchestrator_protocol.md` section and shall not duplicate it in `AGENTS.md`.'
  ]);
  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: ['skills/sdw-run/references/orchestrator_protocol.md'] },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });
  const files = implTargetFiles(plan);
  assert.ok(!files.includes('AGENTS.md'), 'prohibited root doc is not a target');
});

test('AC1 regression: an unrelated earlier negation does not omit a doc updated in a coordinating clause', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: The system shall not expose secrets and shall update `README.md`.'
  ]);
  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });
  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(files.includes('README.md'), 'README.md updated in a positive coordinating clause is a target');
});

test('AC1 regression: negated and positive docs in one AC resolve per clause', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: The system shall not duplicate it in `AGENTS.md` and shall update `README.md`.'
  ]);
  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });
  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(!files.includes('AGENTS.md'), 'AGENTS.md in the negated clause is not a target');
  assert.ok(files.includes('README.md'), 'README.md in the positive clause is a target');
});

test('AC1 regression: semicolon-separated clauses resolve per clause', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: The system shall not duplicate it in `AGENTS.md`; the system shall update `README.md`.'
  ]);
  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });
  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(!files.includes('AGENTS.md'), 'AGENTS.md in the semicolon-negated clause is not a target');
  assert.ok(files.includes('README.md'), 'README.md in the following clause is a target');
});

test('AC1 regression: a negated comma-separated list excludes every listed doc', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: The system shall not update `AGENTS.md`, `README.md`.'
  ]);
  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });
  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(!files.includes('AGENTS.md'), 'AGENTS.md in the negated list is not a target');
  assert.ok(!files.includes('README.md'), 'README.md later in the negated list is not a target');
});

test('AC1 regression: a fronted doc subject with a negated modal is not fenced', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: `README.md` shall not be updated.'
  ]);
  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });
  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(!files.includes('README.md'), 'README.md as a negated fronted subject is not a target');
});

test('AC1 regression: a plain comma-separated list includes every listed doc', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: The system shall update `README.md`, `FEATURES.md`.'
  ]);
  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });
  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(files.includes('README.md'), 'README.md in a positive comma list is a target');
  assert.ok(files.includes('FEATURES.md'), 'FEATURES.md later in a positive comma list is a target');
});

test('AC1 regression: coordinated fronted clauses resolve per clause in either order', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: `AGENTS.md` shall not be updated and `README.md` shall be updated.',
    '- AC3: `FEATURES.md` shall be updated and `AGENTS.md` shall not be updated.'
  ]);
  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });
  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(!files.includes('AGENTS.md'), 'AGENTS.md in a negated fronted clause is not a target');
  assert.ok(files.includes('README.md'), 'README.md in the following positive fronted clause is a target');
  assert.ok(files.includes('FEATURES.md'), 'FEATURES.md in a positive fronted clause before a negated one is a target');
});

test('AC1 regression: a fronted list shares its negated predicate', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: `AGENTS.md` and `README.md` shall not be updated.'
  ]);
  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });
  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(!files.includes('AGENTS.md'), 'first doc in a negated fronted list is not a target');
  assert.ok(!files.includes('README.md'), 'second doc in a negated fronted list is not a target');
});

test('AC1 regression (PR150 thread A): slash paths outside acceptance criteria do not seed the union', () => {
  const body = [
    '',
    '## Evidence',
    '- An earlier run touched `chatbots/evidenceOnly.js` and `src/legacy.js`.',
    '',
    '```js',
    'examples/demo.js',
    '```',
    ''
  ].join('\n');
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: The system shall keep responder behaviour unchanged.'
  ], body);

  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });
  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(files.includes('chatbots/evolutionService.js'), 'slash path named in an AC is a target');
  assert.ok(!files.includes('chatbots/evidenceOnly.js'), 'slash path named only in Evidence is not a target');
  assert.ok(!files.includes('src/legacy.js'), 'historical slash path outside the ACs is not a target');
  assert.ok(!files.includes('examples/demo.js'), 'slash path named only in a fenced block is not a target');
});

test('AC1 regression (PR150 thread A): a prohibited slash path in an AC is not fenced', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: The system shall not modify `src/legacy.js`.'
  ]);

  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });
  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(files.includes('chatbots/evolutionService.js'), 'positive slash path in an AC is a target');
  assert.ok(!files.includes('src/legacy.js'), 'slash path under a prohibiting clause is not a target');
});

test('AC1 regression (PR150 thread B): a negation of another phrase does not omit the doc being updated', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: The system shall, without exposing secrets, update `README.md`.',
    '- AC3: The system shall never update `FEATURES.md`.'
  ]);

  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });
  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(files.includes('README.md'), 'README.md updates after a parenthetical without-phrase is a target');
  assert.ok(!files.includes('FEATURES.md'), 'doc under a directly negated modal (shall never) is not a target');
});
