'use strict';

// Spec 00118 AC1-AC3: proactive same-class sweep in fixer prompts,
// sdw-ship-pr PR-thread fixer guidance, and defect-class/sibling-shapes
// hint in reviewer prompts (prompt/protocol text only). Finding shapes
// below are derived from the spec Evidence consumer named outside the
// spec files: skills/sdw-run/scripts/fault_injection.cjs (load vs
// in-body, syntax vs module shapes from PR #161).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..');
const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');

function readRepoFile(relative) {
  return fs.readFileSync(path.join(REPO_ROOT, relative), 'utf8');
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
