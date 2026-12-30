'use strict';

// Spec 00118 AC1-AC5: proactive same-class sweep in fixer prompts,
// sdw-ship-pr PR-thread fixer guidance, defect-class/sibling-shapes
// hint in reviewer prompts (prompt/protocol text only), fence-bound
// sweep fixes with no new config keys, CLI surface, or scoring changes
// (AC4), and sweep wording across generated prompts and protocol docs
// (AC5). Finding shapes below are derived from the spec Evidence
// consumer named outside the spec files:
// skills/sdw-run/scripts/fault_injection.cjs (load vs in-body, syntax
// vs module shapes from PR #161).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');

function readRepoFile(relative) {
  return fs.readFileSync(path.join(REPO_ROOT, relative), 'utf8');
}

function readRepoJson(relative) {
  return JSON.parse(readRepoFile(relative));
}

function collectKeyNames(value, acc = []) {
  if (Array.isArray(value)) {
    value.forEach((item) => collectKeyNames(item, acc));
  } else if (value && typeof value === 'object') {
    for (const [key, nested] of Object.entries(value)) {
      acc.push(key);
      collectKeyNames(nested, acc);
    }
  }
  return acc;
}

const SWEEP_KEY_RE = /sweep|same[-_]?class|shapes?[-_]?considered|sibling[-_]?shapes|defect[-_]?class/i;

function spawnSdWRunHelp() {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const proc = spawnSync(process.execPath, [path.join(REPO_ROOT, 'skills/sdw-run/scripts/sdw_run.cjs'), '--help'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    timeout: 60000,
    maxBuffer: 16 * 1024 * 1024,
    env
  });
  assert.equal(proc.error, undefined, proc.error ? proc.error.message : '');
  return { status: proc.status, output: `${proc.stdout || ''}\n${proc.stderr || ''}` };
}

const FINDING = {
  id: 'CR-001',
  defectClass: 'load-failure-counted-as-detected',
  file: 'skills/sdw-run/scripts/fault_injection.cjs',
  line: 120,
  evidence: 'Syntax/load-time failure counted as detected, sibling shape of the module-resolution finding.',
  suggestedFix: null,
  otherLocations: [],
  severity: 'critical'
};

function buildFixerPrompt(overrides = {}) {
  assert.equal(typeof reviewEvaluator.buildFixerPrompt, 'function', 'buildFixerPrompt must be exported');
  return reviewEvaluator.buildFixerPrompt({
    slug: '00118-us-162-review-loop-proactive-same-class',
    runId: 'run-test-00118',
    iteration: 1,
    findings: [{ ...FINDING }],
    targetFiles: ['skills/sdw-run/scripts/fault_injection.cjs'],
    skillsRoot: 'skills',
    instructions: '',
    traps: [],
    ...overrides
  });
}

function buildReviewerPrompt() {
  assert.equal(typeof reviewEvaluator.buildReviewerPrompt, 'function', 'buildReviewerPrompt must be exported');
  return reviewEvaluator.buildReviewerPrompt({
    slug: '00118-us-162-review-loop-proactive-same-class',
    runId: 'run-test-00118',
    skillsRoot: 'skills',
    diff: { text: '+ load failure treated as detected\n', files: ['skills/sdw-run/scripts/fault_injection.cjs'], bytes: 42 },
    touchedFiles: ['skills/sdw-run/scripts/fault_injection.cjs'],
    acs: [{ id: 'AC1', text: 'The system shall embed the same-class sweep instruction in Step 7 fixer prompts.' }],
    instructions: '',
    traps: [],
    iteration: 1
  });
}

test('AC1: Step 7 fixer prompt requires sweeping the same function/area for other shapes of the same defect class', () => {
  const prompt = buildFixerPrompt();
  assert.match(prompt, /sweep[\s\S]{0,300}same defect class/i, 'fixer prompt sweeps for other shapes of the same defect class');
  assert.match(prompt, /other shapes/i, 'fixer prompt names other shapes of the defect');
  assert.match(
    prompt,
    /(?:sweep|same defect class)[\s\S]{0,300}same (?:function\/area|function|area)|same (?:function\/area|function|area)[\s\S]{0,300}(?:sweep|shapes)/i,
    'sweep is bounded to the same function/area'
  );
});

test('AC1: Step 7 fixer prompt requires a shapes-considered list in the fix evidence summary', () => {
  const prompt = buildFixerPrompt();
  assert.match(prompt, /shapes[- ]considered/i, 'fixer prompt requires a shapes-considered list');
  assert.match(
    prompt,
    /(?:list|enumerate)[^\n]{0,160}shapes[- ]considered|shapes[- ]considered[^\n]{0,160}(?:summary|evidence)/i,
    'shapes considered are listed, not merely considered silently'
  );
  assert.match(
    prompt,
    /summary[\s\S]{0,600}shapes[- ]considered|shapes[- ]considered[\s\S]{0,600}summary/i,
    'shapes-considered list is tied to the evidence summary'
  );
});

test('AC1: sweep wording is present on repeated rounds, not only the first fixer prompt', () => {
  for (const iteration of [1, 3]) {
    const prompt = buildFixerPrompt({
      iteration,
      findings: [{ ...FINDING, id: `CR-00${iteration}`, evidence: 'Module-resolution failure inside a named test body counted as detected.' }]
    });
    assert.match(prompt, /sweep[\s\S]{0,300}same defect class/i, `round ${iteration} fixer prompt embeds the sweep`);
    assert.match(prompt, /shapes[- ]considered/i, `round ${iteration} fixer prompt requires shapes considered`);
  }
});

test('AC1: fixer prompt does not weaken the 00105 post-fix re-audit alongside the sweep', () => {
  const prompt = buildFixerPrompt();
  assert.match(prompt, /(?:re-audit|re-check)[\s\S]{0,400}producers?[\s\S]{0,200}consumers?/i, '00105 re-audit of producers/consumers remains');
  assert.match(prompt, /regression tests?[^\n]{0,160}per finding|per finding[^\n]{0,160}regression tests?/i, 'regression test per finding remains');
  assert.match(prompt, /summary[\s\S]{0,600}(?:re-checked|re-audited)/i, 'summary re-checked statement remains');
});

test('AC2: ship_protocol PR-thread fixer guidance embeds the same-class sweep with shapes considered in the summary', () => {
  const protocol = readRepoFile('skills/sdw-ship-pr/references/ship_protocol.md');
  assert.match(protocol, /sweep[\s\S]{0,300}same defect class/i, 'ship_protocol sweeps for other shapes of the same defect class');
  assert.match(protocol, /shapes[- ]considered/i, 'ship_protocol requires a shapes-considered list');
  assert.match(
    protocol,
    /(?:list|enumerate)[^\n]{0,160}shapes[- ]considered|shapes[- ]considered[^\n]{0,300}(?:summary|evidence)|(?:summary|evidence)[\s\S]{0,400}shapes[- ]considered/i,
    'ship_protocol ties the shapes-considered list to the evidence/summary'
  );
});

test('AC2: ship_protocol sweep keeps the same bounded scope and fence rule', () => {
  const protocol = readRepoFile('skills/sdw-ship-pr/references/ship_protocol.md');
  assert.match(
    protocol,
    /(?:sweep|bounded)[\s\S]{0,300}same (?:function\/area|function|area)|same (?:function\/area|function|area)[\s\S]{0,300}(?:sweep|shapes|defect class)/i,
    'ship_protocol sweep is bounded to the same function/area and defect class'
  );
  assert.match(
    protocol,
    /(?:out-of-fence|outside[^\n]{0,40}fence)[\s\S]{0,300}summary|summary[\s\S]{0,300}(?:out-of-fence|outside[^\n]{0,40}fence)/i,
    'out-of-fence suspicions are tied to the summary, not fixed in the sweep'
  );
  assert.match(
    protocol,
    /(?:not fixed|noted[^\n]{0,120}summary|summary[^\n]{0,120}noted)/i,
    'out-of-fence suspicions are noted, not fixed'
  );
});

test('AC3: Step 7 reviewer prompt generation names the defect class and sibling shapes probed per finding', () => {
  const prompt = buildReviewerPrompt();
  assert.match(prompt, /name[^\n]{0,160}defect class/i, 'reviewer prompt instructs naming the defect class');
  assert.match(prompt, /sibling shapes/i, 'reviewer prompt instructs naming sibling shapes probed');
  assert.match(
    prompt,
    /sibling shapes[\s\S]{0,300}probed|probed[\s\S]{0,300}sibling shapes/i,
    'reviewer prompt requires sibling shapes probed in the same area'
  );
  assert.match(
    prompt,
    /defect class[\s\S]{0,400}sibling shapes|sibling shapes[\s\S]{0,400}defect class/i,
    'defect-class/sibling-shapes instruction is one tied instruction'
  );
});

test('AC3: reviewer prompt carries the instruction with empty optional inputs (exact fallback wording)', () => {
  const prompt = buildReviewerPrompt();
  // Exact fallback: a minimal read-only brief (no traps, no instructions)
  // still carries the sibling-shapes instruction verbatim in concept.
  assert.ok(/sibling shapes/i.test(prompt), 'exact fallback: "sibling shapes" present in minimal reviewer prompt');
  assert.ok(/probed/i.test(prompt), 'exact fallback: "probed" present in minimal reviewer prompt');
});

test('AC3: CI review prompt guidance carries the defect-class hint, or records the exact runner-owned out-of-scope fallback', () => {
  const ciPrompt = readRepoFile('.github/agentic-code-reviewers-prompt.md');
  const hasSiblingInstruction =
    /defect class/i.test(ciPrompt) &&
    /sibling shapes[\s\S]{0,400}probed|probed[\s\S]{0,400}sibling shapes/i.test(ciPrompt);

  const candidateFiles = [
    ciPrompt,
    readRepoFile('skills/sdw-ship-pr/references/ship_protocol.md'),
    readRepoFile('skills/sdw-run/references/orchestrator_protocol.md')
  ];
  const hasRunnerOwnedNote = candidateFiles.some((text) =>
    /(?:agentic-code-reviewers-prompt|CI review prompt|CI prompt)[\s\S]{0,500}(?:runner-owned|runner owned|out of scope)/i.test(text) ||
    /(?:runner-owned|runner owned)[\s\S]{0,400}(?:out of scope|agentic-code-reviewers-prompt|CI review prompt|CI prompt)/i.test(text)
  );

  assert.ok(
    hasSiblingInstruction || hasRunnerOwnedNote,
    'AC3: .github/agentic-code-reviewers-prompt.md must embed the defect-class/sibling-shapes instruction, ' +
    'or a shipped doc must record the exact fallback: the CI prompt is runner-owned and out of scope here'
  );
});

test('AC4: Step 7 fixer prompt fence-binds the sweep: in-fence gaps get a regression test, out-of-fence suspicions are summary-only', () => {
  const prompt = buildFixerPrompt();
  assert.match(prompt, /fix any in-fence gap with a regression test/i, 'in-fence sweep gaps get a regression test');
  assert.match(
    prompt,
    /Out-of-fence suspicions are noted in the summary only, not fixed/i,
    'exact fallback: out-of-fence suspicions are summary notes only, not fixed'
  );
  assert.match(prompt, /list shapes-considered in the evidence summary/i, 'shapes considered are listed in the evidence summary');
  assert.ok(
    prompt.indexOf('## Scope Fence') < prompt.indexOf('sweep the same function/area'),
    'the scope fence precedes the sweep instruction in the fixer prompt'
  );
});

test('AC4: fixer prompt keeps the fence-bound sweep clauses with empty findings and target files (exact fallback)', () => {
  const prompt = buildFixerPrompt({ findings: [], targetFiles: [] });
  assert.match(prompt, /fix any in-fence gap with a regression test/i, 'exact fallback: in-fence regression-test clause present with no findings');
  assert.match(
    prompt,
    /Out-of-fence suspicions are noted in the summary only, not fixed/i,
    'exact fallback: out-of-fence summary-only clause present with no findings'
  );
});

test('AC4: validateFixScope pins exact fence outcomes for in-fence, regression-test, and out-of-fence files', () => {
  assert.equal(typeof reviewEvaluator.validateFixScope, 'function', 'validateFixScope must be exported');
  const target = 'skills/sdw-run/scripts/fault_injection.cjs';
  assert.deepEqual(
    reviewEvaluator.validateFixScope([target], [target]),
    { allowed: true, violations: [] },
    'exact fallback: the in-fence target file is allowed with no violations'
  );
  assert.deepEqual(
    reviewEvaluator.validateFixScope(['tests/sdw_review_loop_same_class_sweep.test.cjs'], [target]),
    { allowed: true, violations: [] },
    'exact fallback: a regression test file omitted from the envelope is allowed with no violations'
  );
  assert.deepEqual(
    reviewEvaluator.validateFixScope(['skills/sdw-run/scripts/score_evaluator.cjs'], [target]),
    { allowed: false, violations: ['skills/sdw-run/scripts/score_evaluator.cjs'] },
    'exact fallback: the out-of-fence production file is rejected and named verbatim as the only violation'
  );
});

test('AC4: ship_protocol and orchestrator_protocol fence-bind the sweep (bounded, fence rules win, not a refactor license)', () => {
  const ship = readRepoFile('skills/sdw-ship-pr/references/ship_protocol.md');
  assert.match(ship, /fix any in-fence gap with a regression test/i, 'ship_protocol: in-fence gaps get a regression test');
  assert.match(
    ship,
    /Out-of-fence suspicions are noted in the summary only, not fixed/i,
    'ship_protocol exact fallback: out-of-fence suspicions are summary notes only, not fixed'
  );
  assert.match(ship, /fence rules still win/i, 'ship_protocol: fence rules still win over the sweep');
  assert.match(ship, /not an open-ended refactor license/i, 'ship_protocol: the sweep is not an open-ended refactor license');

  const orchestrator = readRepoFile('skills/sdw-run/references/orchestrator_protocol.md');
  assert.match(orchestrator, /fix in-fence gaps with regression tests/i, 'orchestrator_protocol: in-fence gaps get regression tests');
  assert.match(
    orchestrator,
    /note out-of-fence suspicions in the summary only \(not fixed\)/i,
    'orchestrator_protocol exact fallback: out-of-fence suspicions are summary notes only (not fixed)'
  );
  assert.match(
    orchestrator,
    /bounded to the changed function\/area and the same defect class/i,
    'orchestrator_protocol: the sweep is bounded to the changed function/area and defect class'
  );
  assert.match(orchestrator, /not an open-ended refactor license/i, 'orchestrator_protocol: the sweep is not an open-ended refactor license');
  assert.match(orchestrator, /fence rules still win/i, 'orchestrator_protocol: fence rules still win over the sweep');
});

test('AC4: no sweep config keys in config.json or either config schema (exact empty match)', () => {
  for (const relative of [
    '.sdw/config.json',
    '.sdw/config.schema.json',
    'skills/sdw-config/references/config.schema.json'
  ]) {
    const keys = collectKeyNames(readRepoJson(relative));
    const sweepKeys = keys.filter((key) => SWEEP_KEY_RE.test(key));
    assert.deepEqual(sweepKeys, [], `${relative} must carry no sweep-related config key; found: ${sweepKeys.join(', ')}`);
  }
});

test('AC4: sdw-run CLI adds no sweep option and keeps the exact scoring defaults (no CLI or scoring changes)', () => {
  const help = spawnSdWRunHelp();
  assert.equal(help.status, 0, `sdw_run.cjs --help must exit 0: ${help.output}`);
  const flags = [...new Set(help.output.match(/--[a-z][a-z0-9-]*/gi) || [])];
  const sweepFlags = flags.filter((flag) => SWEEP_KEY_RE.test(flag));
  assert.deepEqual(sweepFlags, [], `sdw_run.cjs must expose no sweep-related CLI flag; found: ${sweepFlags.join(', ')}`);
  assert.match(
    help.output,
    /--min-score\s+<n>\s+Minimum acceptable conformance score \(default: 9\)/,
    'exact fallback: --min-score help still documents the default conformance score of 9'
  );

  const schema = readRepoJson('.sdw/config.schema.json');
  assert.equal(schema.properties.scoreMin.default, 9, 'exact fallback: schema scoreMin default is exactly 9');
  assert.equal(
    schema.properties.scoring.properties.judgeCriticity.default,
    'strict',
    'exact fallback: schema judgeCriticity default is exactly "strict"'
  );
  assert.equal(
    schema.properties.codeReview.properties.maxIterations.default,
    5,
    'exact fallback: schema codeReview.maxIterations default is exactly 5'
  );
  const repoScoreMin = readRepoJson('.sdw/config.json').scoreMin;
  assert.ok(
    Number.isInteger(repoScoreMin)
      && repoScoreMin >= schema.properties.scoreMin.minimum
      && repoScoreMin <= schema.properties.scoreMin.maximum,
    'repository config scoreMin is an integer within schema bounds'
  );

  const scoreEvaluator = readRepoFile('skills/sdw-run/scripts/score_evaluator.cjs');
  assert.doesNotMatch(
    scoreEvaluator,
    /same[- ]class sweep|shapes[- ]considered|sibling shapes/i,
    'scoring code must carry no sweep instruction (no scoring changes for the sweep)'
  );
});

test('AC5: sweep wording exists across generated fixer/reviewer prompts, both protocol docs, and the CI review prompt', () => {
  const fixerPrompt = buildFixerPrompt();
  assert.match(fixerPrompt, /sweep[\s\S]{0,300}same defect class/i, 'generated fixer prompt carries the sweep wording');
  assert.match(fixerPrompt, /shapes[- ]considered/i, 'generated fixer prompt carries the shapes-considered wording');

  const reviewerPrompt = buildReviewerPrompt();
  assert.match(reviewerPrompt, /name[^\n]{0,160}defect class/i, 'generated reviewer prompt names the defect class');
  assert.match(
    reviewerPrompt,
    /sibling shapes[\s\S]{0,300}probed|probed[\s\S]{0,300}sibling shapes/i,
    'generated reviewer prompt names sibling shapes probed'
  );

  const ship = readRepoFile('skills/sdw-ship-pr/references/ship_protocol.md');
  assert.match(ship, /sweep[\s\S]{0,300}same defect class/i, 'ship_protocol carries the sweep wording');
  assert.match(ship, /shapes[- ]considered/i, 'ship_protocol carries the shapes-considered wording');

  const orchestrator = readRepoFile('skills/sdw-run/references/orchestrator_protocol.md');
  assert.match(orchestrator, /Same-class sweep:/i, 'orchestrator_protocol carries the same-class sweep paragraph');
  assert.match(orchestrator, /sibling shapes probed/i, 'orchestrator_protocol carries the reviewer sibling-shapes wording');

  const ciPrompt = readRepoFile('.github/agentic-code-reviewers-prompt.md');
  assert.match(ciPrompt, /name its defect class and the sibling shapes probed/i, 'CI review prompt carries the defect-class/sibling-shapes wording');
});

test('AC5: named consumers outside the spec files inherit the sweep wording (sandbox reviewer path and sdw_run.cjs callers)', () => {
  // skills/sdw-run/scripts/sandbox.cjs is a named consumer of
  // buildReviewerPrompt (Step 7 sandbox dispatch); the sandboxed
  // reviewer prompt must inherit the sibling-shapes instruction.
  const sandboxRoot = path.join(REPO_ROOT, '.sdw', 'sandbox', 'nonexistent-00118-consumer');
  const sandboxedReviewer = reviewEvaluator.buildReviewerPrompt({
    slug: '00118-us-162-review-loop-proactive-same-class',
    runId: 'run-test-00118-sandbox',
    skillsRoot: 'skills',
    diff: { text: '+ sandbox consumer probe\n', files: ['skills/sdw-run/scripts/fault_injection.cjs'], bytes: 24 },
    touchedFiles: ['skills/sdw-run/scripts/fault_injection.cjs'],
    acs: [{ id: 'AC5', text: 'Tests shall assert the sweep wording exists in generated prompts.' }],
    instructions: '',
    traps: [],
    iteration: 1,
    sandboxRoot,
    fenceRoot: sandboxRoot,
    sourceRoot: REPO_ROOT
  });
  assert.match(
    sandboxedReviewer,
    /sibling shapes[\s\S]{0,300}probed|probed[\s\S]{0,300}sibling shapes/i,
    'sandbox-consumer reviewer prompt inherits the sibling-shapes probed instruction'
  );

  // skills/sdw-run/scripts/sdw_run.cjs is the remaining named caller of
  // both builders (Step 7 dispatch); it must call them directly so the
  // generated prompts inherit the sweep wording without stripping.
  const sdwRunSource = readRepoFile('skills/sdw-run/scripts/sdw_run.cjs');
  assert.match(sdwRunSource, /buildFixerPrompt\(/, 'sdw_run.cjs dispatches fixer prompts via buildFixerPrompt');
  assert.match(sdwRunSource, /buildReviewerPrompt\(/, 'sdw_run.cjs dispatches reviewer prompts via buildReviewerPrompt');
  const sandboxSource = readRepoFile('skills/sdw-run/scripts/sandbox.cjs');
  assert.match(sandboxSource, /buildReviewerPrompt\(/, 'sandbox.cjs dispatches reviewer prompts via buildReviewerPrompt');
});

test('AC5: npm test entry point is the full suite wiring (exact fallback, no nested suite run)', () => {
  const pkg = readRepoJson('package.json');
  assert.equal(
    pkg.scripts.test,
    'node --test tests/*.test.cjs',
    'exact fallback: npm test runs node --test tests/*.test.cjs on Node 22'
  );
});
