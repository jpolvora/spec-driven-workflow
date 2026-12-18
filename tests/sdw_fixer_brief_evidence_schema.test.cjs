'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

let reviewEvaluator;
try {
  reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');
} catch (e) {
  reviewEvaluator = null;
}

function buildFixerPrompt(overrides = {}) {
  assert.ok(reviewEvaluator, 'review_evaluator module must exist');
  assert.equal(typeof reviewEvaluator.buildFixerPrompt, 'function', 'buildFixerPrompt must be exported');
  return reviewEvaluator.buildFixerPrompt({
    slug: '00103-us-133-fixer-brief-omits-verification-p',
    runId: 'run-test-00103',
    iteration: 1,
    ...overrides,
    findings: [
      {
        id: 'CR-001',
        defectClass: 'missing-verification-schema',
        file: 'skills/sdw-run/scripts/review_evaluator.cjs',
        line: 560,
        evidence: 'Fixer brief omits the verification.passed evidence schema required by fix-finish.',
        suggestedFix: null,
        otherLocations: [],
        severity: 'warning'
      }
    ],
    targetFiles: ['skills/sdw-run/scripts/review_evaluator.cjs'],
    skillsRoot: 'skills',
    instructions: '',
    traps: []
  });
}

test('AC1: fixer brief embeds the verification.passed and commands[] schema required by fix-finish', () => {
  const prompt = buildFixerPrompt();

  assert.match(
    prompt,
    /"?verification"?\s*:\s*\{[\s\S]{0,500}?"?passed"?\s*:\s*true\b/,
    'AC1: fixer brief must state verification: { passed: true, ... } exactly as fix-finish requires (evidence.verification.passed must be true)'
  );
  assert.match(
    prompt,
    /"?commands"?\s*:\s*\[/,
    'AC1: fixer brief must state verification commands[] (a commands array), not only vague "verification results" prose'
  );
});

test('AC1: fixer brief documents modifiedFiles and findingsFixed fields', () => {
  const prompt = buildFixerPrompt();

  assert.ok(
    prompt.includes('modifiedFiles'),
    'AC1: fixer brief must name the exact "modifiedFiles" field consumed by review fix-finish'
  );
  assert.ok(
    prompt.includes('findingsFixed'),
    'AC1: fixer brief must name the exact "findingsFixed" field of the fix-evidence schema'
  );
});

test('AC1: embedded fix-evidence example binds runId and iteration to the active run and round', () => {
  const prompt = buildFixerPrompt({ runId: 'run-test-binding-00167', iteration: 2 });

  const jsonBlocks = [...prompt.matchAll(/```json\s*\n([\s\S]*?)```/g)].map((m) => m[1]);
  const example = jsonBlocks
    .map((block) => {
      try {
        return JSON.parse(block);
      } catch (_) {
        return null;
      }
    })
    .find((parsed) => parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.modifiedFiles !== undefined);

  assert.ok(example, 'AC1: fixer brief must embed a parseable fix-evidence JSON example');
  assert.equal(
    example.runId,
    'run-test-binding-00167',
    'AC1: embedded example must set runId to the active run id so review fix-finish accepts the evidence'
  );
  assert.equal(
    example.iteration,
    2,
    'AC1: embedded example must set iteration to the current review round so review fix-finish accepts the evidence'
  );
});

test('AC1: embedded fix-evidence example satisfies the fix-finish gate shape', () => {
  const prompt = buildFixerPrompt();

  const jsonBlocks = [...prompt.matchAll(/```json\s*\n([\s\S]*?)```/g)].map((m) => m[1]);
  const candidates = [];
  for (const block of jsonBlocks) {
    try {
      const parsed = JSON.parse(block);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        && (parsed.verification !== undefined || parsed.modifiedFiles !== undefined)) {
        candidates.push(parsed);
      }
    } catch (_) {
      // Unparseable blocks fall through to the prose-schema assertion below.
    }
  }

  if (candidates.length > 0) {
    const example = candidates[0];
    assert.ok(
      example.verification && example.verification.passed === true,
      'AC1: embedded example must set verification.passed to true, or fix-finish refuses to commit'
    );
    assert.ok(
      Array.isArray(example.verification.commands),
      'AC1: embedded example must provide verification.commands as an array'
    );
    assert.ok(
      Array.isArray(example.modifiedFiles),
      'AC1: embedded example must provide modifiedFiles as an array'
    );
    return;
  }

  // Prose schema (no parseable JSON example): the brief must still state the
  // exact fields fix-finish consumes, with array notation for the list fields.
  assert.match(prompt, /"?verification"?\s*:\s*\{[\s\S]{0,500}?"?passed"?\s*:\s*true\b/,
    'AC1: brief prose schema must state verification passed: true');
  assert.match(prompt, /"?commands"?\s*:\s*\[/,
    'AC1: brief prose schema must state commands[] as an array');
  assert.match(prompt, /"?modifiedFiles"?\s*:\s*\[/,
    'AC1: brief prose schema must state modifiedFiles as an array');
});

// --- Spec 00167 AC4: fixer brief rules for shared-delta fixes ---
// The fixer brief is produced by buildFixerPrompt (named producer in the
// invariant sweep). AC4 requires three explicit rules in that brief:
// product-skill purity, docs-island regeneration in the same commit, and
// purity plus site test results in evidence when skill or docs text changes.
// The rules must land via the two named template producers rendered by
// buildFixerPrompt; fixtures here never mutate production or docs/.

const FIXER_RULE_TEMPLATES = [
  'skills/sdw-run/templates/fixer-instructions.md',
  'skills/sdw-run/templates/fixer-evidence-schema.md'
];

function logicalBlocks(text) {
  return text.split(/\n\s*\n+/).map((block) => block.trim()).filter(Boolean);
}

function blockStating(text, predicates, label) {
  const blocks = logicalBlocks(text);
  const block = blocks.find((candidate) => predicates.every((p) => p.test(candidate)));
  assert.ok(
    block,
    `AC4: no single statement says "${label}"; blocks were: ${JSON.stringify(blocks.slice(-6))}`
  );
  return block;
}

// Rule 1: product skills carry no root harness document tokens.
const NO_ROOT_HARNESS_TOKENS = [
  /product skills?/i,
  /(?:no|without|not|never)/i,
  /(?:root|repository[- ]root)/i,
  /harness/i
];

// Rule 2: a SKILL.md change regenerates the docs island in the same commit.
const ISLAND_SAME_COMMIT = [
  /SKILL\.md/i,
  /island/i,
  /build-site\.cjs/i,
  /same (?:fix |remediation )?commit/i
];

// Rule 3: evidence includes purity and site test results when skill or docs text changes.
const PURITY_SITE_EVIDENCE = [
  /purity/i,
  /site/i,
  /tests?/i,
  /(?:evidence|verification)/i,
  /(?:skill|docs)/i,
  /(?:when|whenever|if)\b/i
];

test('00167 AC4: fixer prompt states product skills carry no root harness document tokens', () => {
  blockStating(
    buildFixerPrompt(),
    NO_ROOT_HARNESS_TOKENS,
    'product skills carry no root harness document tokens'
  );
});

test('00167 AC4: fixer prompt states SKILL.md changes regenerate the docs island in the same commit', () => {
  const block = blockStating(
    buildFixerPrompt(),
    ISLAND_SAME_COMMIT,
    'SKILL.md changes regenerate the docs island in the same commit'
  );
  assert.ok(
    block.includes('scripts/build-site.cjs'),
    'AC4: the regeneration rule must name the exact generator command path scripts/build-site.cjs'
  );
});

test('00167 AC4: fixer prompt states evidence includes purity and site test results when skill or docs text changes', () => {
  blockStating(
    buildFixerPrompt(),
    PURITY_SITE_EVIDENCE,
    'evidence includes purity and site test results when skill or docs text changes'
  );
});

test('00167 AC4: the named fixer template producers state all three rules', () => {
  const repoRoot = path.resolve(__dirname, '..');
  const templateText = FIXER_RULE_TEMPLATES.map((rel) => {
    const abs = path.join(repoRoot, rel);
    assert.ok(fs.existsSync(abs), `AC4: named producer ${rel} must exist`);
    return fs.readFileSync(abs, 'utf8');
  }).join('\n');

  blockStating(templateText, NO_ROOT_HARNESS_TOKENS, 'product skills carry no root harness document tokens');
  blockStating(templateText, ISLAND_SAME_COMMIT, 'SKILL.md changes regenerate the docs island in the same commit');
  blockStating(templateText, PURITY_SITE_EVIDENCE, 'evidence includes purity and site test results when skill or docs text changes');
});
