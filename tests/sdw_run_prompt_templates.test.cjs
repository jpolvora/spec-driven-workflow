'use strict';

// Spec 00127 (candidate F + A): dispatch prompt texts live in
// skills/sdw-run/templates/ and render byte-identical to the pre-refactor
// inline builders. Hash pins below were computed from the pre-refactor
// golden captures; changing a prompt text deliberately must update them.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const implementationRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');
const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');
const promptTemplates = require('../skills/sdw-run/scripts/prompt_templates.cjs');
const workerEnvironment = require('../skills/sdw-run/scripts/worker_environment.cjs');

const SKILL_DIR = path.join(__dirname, '..', 'skills', 'sdw-run');
const sha256 = (text) => crypto.createHash('sha256').update(text, 'utf8').digest('hex');

const ACS = [
  { id: 'AC1', text: 'The system shall do the first thing.' },
  { id: 'AC2', text: 'The system shall do the second thing.' },
  { id: 'AC3', text: 'The system shall not regress the third thing.' }
];

test('AC3: implementation prompt hash matches the pre-refactor golden', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-golden-'));
  try {
    const root = path.join(base, 'golden-root');
    fs.mkdirSync(path.join(root, 'lib'), { recursive: true });
    fs.writeFileSync(path.join(root, 'lib', 'a.cjs'), "'use strict';\n");
    const rendered = implementationRunner.renderTaskPrompt({
      targetRoot: root,
      stateDir: path.join(base, 'golden-state', 'impl-testing-on'),
      specSlug: '00127-golden',
      runId: 'run-golden-impl-testing-on',
      specPath: '.sdw/specs/00127-golden.md',
      enableTestingFeatures: true,
      task: {
        id: 'task-1-impl', role: 'implementation', title: 'Implement the thing',
        description: 'Build the thing described by assigned criteria.',
        coveredAcs: ['AC1', 'AC2'], dependencies: ['task-1-test'],
        targetFiles: ['lib/a.cjs'], contextPrompt: 'Architectural guidance: keep the loader deterministic.'
      },
      specAcs: ACS,
      taskStates: { 'task-1-test': { status: 'completed', filesChanged: ['tests/a.test.cjs'], summary: 'Tests authored for AC1 and AC2.' } }
    });
    const prompt = fs.readFileSync(rendered.promptFileAbs, 'utf8');
    // The finish command embeds the checkout-absolute sdw_run.cjs path,
    // which differs per machine (CI checkout path != local path); normalize
    // it before hashing so the pin stays byte-exact everywhere else.
    const scriptAbs = path.join(__dirname, '..', 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs').replace(/\\/g, '/');
    const normalized = prompt.split(scriptAbs).join('skills/sdw-run/scripts/sdw_run.cjs');
    assert.equal(sha256(normalized), '2d10e0f4d1dcd1c48dc37a05af5903118f3187732f49ee20d1b4fb1de104a198');
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test('AC3: supplementary judge prompt hash matches the pre-refactor golden', () => {
  const result = scoreEvaluator.buildSupplementaryJudgePrompt({
    slug: '00127-golden', label: 'supp-a', acs: [ACS[0]], criticity: 'strict', skillsRoot: 'skills',
    diff: { text: 'diff --git a/lib/a.cjs b/lib/a.cjs\n+const x = 1;\n... [diff truncated at 120000 bytes]', bytes: 120000, truncated: true, files: ['lib/a.cjs'] }
  });
  assert.equal(sha256(result.prompt), '06ec81b79fb7245f4d05b3c997626abe3937b8ea72f05c277d613a713b8e7ec1');
});

test('AC3: reviewer prompt hash matches the pre-refactor golden', () => {
  const prompt = reviewEvaluator.buildReviewerPrompt({
    slug: '00127-golden', runId: 'run-golden-review', iteration: 2, skillsRoot: 'skills',
    instructions: '# Project Instructions\n- Enforce strict YAGNI\n',
    traps: [{ slug: 'avoid-regex', scenario: 'Parsing JSON with regex', recommendation: 'Use JSON.parse' }],
    diff: { text: '+ const x = 1;', files: ['lib/a.cjs'], bytes: 15 },
    touchedFiles: ['lib/a.cjs'],
    acs: [{ id: 'AC1', text: 'The system shall do the first thing.' }]
  });
  assert.equal(sha256(prompt), '0982acd354dd59ef9fe2079d79bca23e824ab0e5cecdd17dd2899538adc1c3ff');
});

test('AC3: fixer prompt hash matches the pre-refactor golden', () => {
  const prompt = reviewEvaluator.buildFixerPrompt({
    slug: '00127-golden', runId: 'run-golden-review', iteration: 2, skillsRoot: 'skills',
    instructions: '# Project Instructions\n- Enforce strict YAGNI\n',
    traps: [{ slug: 'avoid-regex', scenario: 'Parsing JSON with regex', rule: 'Use JSON.parse' }],
    findings: [{
      id: 'CR-001', defectClass: 'missing-check', file: 'lib/a.cjs', line: 10,
      evidence: 'Guard missing on empty input.', suggestedFix: '- old\n+ new',
      otherLocations: ['lib/b.cjs:25'], severity: 'warning'
    }],
    targetFiles: ['lib/a.cjs', 'lib/b.cjs']
  });
  assert.equal(sha256(prompt), '23325273a422bc5dbe8c47b2df58cfc77ac35b7e81f0a7bed4c605453ea1d40b');
});

test('AC1: template inventory present under skills/sdw-run/templates/', () => {
  const expected = [
    'criticity-rubric.json', 'evidence-notes.md', 'fixer-evidence-schema.md',
    'fixer-instructions.md', 'fixer-quality-standards.md', 'fixer-reaudit.md',
    'fixer-scope-fence.md', 'implementation-instructions.md', 'implementation-rules.md',
    'invariant-sweep.md', 'judge-output-contract.md', 'judge-qualitative-instructions.md',
    'judge-rules.md', 'judge-split-truncated.md', 'prohibited-actions.md', 'refine-mode.md',
    'report-contract.md', 'reviewer-defect-policy.md', 'reviewer-guardrails.md',
    'reviewer-output-contract.md', 'reviewer-quality-standards.md',
    'supplementary-judge-rules.md',
    'test-author-instructions.md', 'test-discipline.md', 'worker-environment.md'
  ];
  for (const name of expected) {
    assert.ok(fs.existsSync(path.join(SKILL_DIR, 'templates', name)), `missing template ${name}`);
  }
  const rubric = promptTemplates.loadJsonTemplate('criticity-rubric');
  assert.ok(rubric.strict.startsWith('A criterion passes only'));
  assert.equal(scoreEvaluator.CRITICITY_RUBRIC.strict, rubric.strict);
});

test('AC4: loader fails closed on missing, invalid, and unresolved templates', () => {
  assert.throws(() => promptTemplates.renderTemplate('does-not-exist'), /templates\/does-not-exist\.md/);
  assert.throws(() => promptTemplates.loadTemplate('../secret'), /invalid name/);
  assert.throws(
    () => promptTemplates.renderTemplate('implementation-instructions', {}),
    /unresolved placeholder \{\{IMPL_INSTRUCTIONS\}\}/);
  const block = promptTemplates.loadTemplate('worker-environment');
  assert.ok(block.startsWith('## Worker Environment Determinism'));
  assert.equal(workerEnvironment.WORKER_ENVIRONMENT_BLOCK, block);
});

test('AC5: split-judge protocol moved behind a stub link', () => {
  const protocol = fs.readFileSync(path.join(SKILL_DIR, 'references', 'orchestrator_protocol.md'), 'utf8');
  const splitRef = fs.readFileSync(path.join(SKILL_DIR, 'references', 'split_judge_protocol.md'), 'utf8');
  assert.ok(protocol.includes('(split_judge_protocol.md)'), 'protocol links the split reference');
  assert.ok(protocol.includes('loaded on demand only when `diffTruncated` is true'), 'stub states the load trigger');
  assert.ok(!protocol.includes('never a later capture'), 'moved bullet text no longer lives in the protocol');
  assert.ok(splitRef.includes('Disjointness with the primary Step 5 judge'));
  assert.ok(splitRef.includes('Coverage-by-provenance guard'));
  assert.ok(splitRef.includes('Merged-field carry-through'));
});
