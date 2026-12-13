'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

let reviewEvaluator;
try {
  reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');
} catch (e) {
  reviewEvaluator = null;
}

function buildFixerPrompt() {
  assert.ok(reviewEvaluator, 'review_evaluator module must exist');
  assert.equal(typeof reviewEvaluator.buildFixerPrompt, 'function', 'buildFixerPrompt must be exported');
  return reviewEvaluator.buildFixerPrompt({
    slug: '00103-us-133-fixer-brief-omits-verification-p',
    runId: 'run-test-00103',
    iteration: 1,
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
