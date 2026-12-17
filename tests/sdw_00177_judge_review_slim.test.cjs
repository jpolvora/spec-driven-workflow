'use strict';

// Spec 00177, Task 1 (test author): AC1-AC3 judge-prompt contract.
//
// Gate-reuse descriptor contract exercised below (passed by Step 5 capture to
// scoreEvaluator.buildJudgePrompt / buildJudgeEnvelope as the `gateReuse`
// option):
//   { reusable: boolean, reason: string|null,
//     gate: { status, scope, fallbackReason, selected, total, durationMs } }
// Reusable => reason is null; not reusable => reason is one of
// missing-gate | gate-not-passed | missing-fingerprint | fingerprint-mismatch.
// Field names inside `gate` mirror the Step 4 `steps.4.gates.test` record.

const test = require('node:test');
const assert = require('node:assert/strict');

const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');

const SPEC_BODY = `---
slug: slim-judge-spec
---
# Slim Judge Spec

## Acceptance Criteria
- AC1: The system shall embed only the capped diff in the judge prompt.
- AC2: The system shall reuse a matching Step 4 test gate.
`;
const ACS = dagPlanner.parseAcceptanceCriteria(SPEC_BODY);

const BEYOND_CAP = 'BEYOND-CAP-UNCAPPED-TEXT-00177';
const UNCAPPED_DOC = 'step-5-judge-uncapped.diff.txt';

function truncatedDiff() {
  const text = '+AC1 visible head\n'
    + '+filler line padding the generated diff past the judge byte cap\n'.repeat(4000)
    + `+${BEYOND_CAP}\n`;
  return {
    text,
    bytes: Buffer.byteLength(text, 'utf8'),
    truncated: true,
    files: ['app.cjs']
  };
}

function smallDiff() {
  const text = '+AC1 visible head\n+AC2 visible change\n';
  return { text, bytes: Buffer.byteLength(text, 'utf8'), truncated: false, files: ['app.cjs'] };
}

function buildPrompt(extra = {}, diff = smallDiff()) {
  return scoreEvaluator.buildJudgePrompt({
    slug: 'slim-judge-spec',
    acs: ACS,
    diff,
    criticity: 'strict',
    skillsRoot: 'skills',
    judge: { judgeMode: 'subagent', model: null },
    ...extra
  });
}

const REUSABLE_GATE = {
  reusable: true,
  reason: null,
  gate: {
    status: 'passed',
    scope: 'affected',
    fallbackReason: null,
    selected: ['tests/sdw_run_scoring.test.cjs'],
    total: 42,
    durationMs: 3210
  }
};

const NO_FULL_SUITE = /(do not|don't|never|must not|should not)[^.]{0,160}(full|entire|whole)[ -]?(test )?suite|rerun[^.]{0,80}(full|entire|whole)[ -]?(test )?suite/i;
const TARGETED_OK = /(affected|targeted)[^.]{0,100}(suite|test)/i;
const REUSE_UNAVAILABLE = /(reuse[^.]{0,70}(unavailable|not available|not reusable|cannot be reused)|(unavailable|not reusable)[^.]{0,70}reuse)/i;
const RUN_TESTS = /(run|execute)[^.]{0,90}(required|needed|necessary)[^.]{0,40}tests?/i;
const FABRICATED_PASS = /step 4[^.]{0,100}(tests?|gate)[^.]{0,60}passed on (the )?(identical|same) tree/i;

function assertMatch(text, pattern, message) {
  // assert.ok (not assert.match) so a failure on a >120000-byte prompt does
  // not dump the whole prompt into the test output.
  assert.ok(pattern.test(text), `${message} (pattern: ${pattern})`);
}

// ---------------------------------------------------------------------------
// AC1: capped-only judge prompt, uncapped artifact advertised, never embedded.
// This guard was already satisfied by spec 00119; it stays green here so the
// Step 5 gate-reuse work cannot regress the bounded-prompt contract.
// ---------------------------------------------------------------------------
test('AC1: truncated judge prompt embeds only the capped diff, never uncapped text, and advertises the uncapped artifact path', () => {
  const diff = truncatedDiff();
  assert.ok(diff.bytes > scoreEvaluator.DIFF_BYTE_LIMIT,
    `fixture diff must exceed the ${scoreEvaluator.DIFF_BYTE_LIMIT}-byte cap (got ${diff.bytes})`);

  const bundle = buildPrompt({ uncappedDiff: { text: `+${BEYOND_CAP}\n` } }, diff);

  assert.equal(bundle.diffTruncated, true, 'bundle flags the truncated diff');
  assert.ok(bundle.diffBytes > scoreEvaluator.DIFF_BYTE_LIMIT, 'bundle records the over-cap byte count');
  assert.equal(bundle.uncappedDiffFileName, UNCAPPED_DOC, 'bundle advertises the uncapped artifact file name');

  assert.ok(bundle.prompt.includes('+AC1 visible head'), 'prompt embeds the visible head of the capped diff');
  assertMatch(bundle.prompt, /\[diff truncated at \d+ bytes\]/, 'prompt carries the truncation marker');
  assert.ok(bundle.prompt.includes(UNCAPPED_DOC), 'prompt names the uncapped artifact path for direct inspection');
  assert.ok(!bundle.prompt.includes(BEYOND_CAP), 'prompt must never embed beyond-cap uncapped diff text');

  // The diff block itself is bounded: cap marker aside, no uncapped tail.
  const diffStart = bundle.prompt.indexOf('```diff');
  const diffEnd = bundle.prompt.indexOf('```', diffStart + '```diff'.length);
  const diffBlock = bundle.prompt.slice(diffStart, diffEnd);
  assert.ok(Buffer.byteLength(diffBlock, 'utf8') < diff.bytes,
    'embedded diff block is strictly smaller than the uncapped source diff');
});

// ---------------------------------------------------------------------------
// AC2: identical passing Step 4 gate => gate summary in prompt + rely-on rule.
// ---------------------------------------------------------------------------
test('AC2: reusable Step 4 gate summary is embedded and the judge is told to rely on it instead of rerunning the full suite', () => {
  const bundle = buildPrompt({ gateReuse: REUSABLE_GATE });
  const p = bundle.prompt;

  assertMatch(p, /step 4/i, 'judge prompt names the Step 4 test gate');
  assert.ok(p.includes('passed'), 'judge prompt carries the passing gate status');
  assert.ok(p.includes('affected'), 'judge prompt carries the recorded gate scope');
  assert.ok(p.includes('3210'), 'judge prompt carries the recorded gate durationMs');
  assert.ok(p.includes('42'), 'judge prompt carries the recorded gate total');
  assert.ok(p.includes('tests/sdw_run_scoring.test.cjs'), 'judge prompt carries the recorded selected suite');

  assertMatch(p, NO_FULL_SUITE, 'judge prompt forbids rerunning the full test suite');
  assertMatch(p, TARGETED_OK, 'judge prompt still allows affected or targeted suites');
  assert.ok(!/(missing-gate|gate-not-passed|missing-fingerprint|fingerprint-mismatch)/.test(p),
    'reusable prompt carries no fail-closed fallback reason');
  assert.ok(!REUSE_UNAVAILABLE.test(p), 'reusable prompt must not mark gate reuse unavailable');
});

test('AC2: judge dispatch envelope forwards the gate-reuse descriptor to the fresh-context consumer', () => {
  const envelope = scoreEvaluator.buildJudgeEnvelope({
    slug: 'slim-judge-spec',
    runId: 'run-00177-test',
    targetRoot: process.cwd(),
    acs: ACS,
    diff: smallDiff(),
    judge: { judgeMode: 'subagent', model: null },
    skillsRoot: 'skills',
    gateReuse: REUSABLE_GATE
  });
  const serialized = JSON.stringify(envelope);
  assert.ok(serialized.includes('3210') && serialized.includes('affected')
    && serialized.includes('tests/sdw_run_scoring.test.cjs'),
  'envelope must carry the reusable Step 4 gate summary for the judge');
});

test('AC2/AC3 sequence: a fresh passing gate is reusable, then a tree change makes reuse unavailable on re-attempt', () => {
  const first = buildPrompt({ gateReuse: REUSABLE_GATE });
  assertMatch(first.prompt, NO_FULL_SUITE, 'first attempt reuses the matching passing gate');

  const changed = {
    reusable: false,
    reason: 'fingerprint-mismatch',
    gate: { ...REUSABLE_GATE.gate, treeFingerprint: 'fp-tree-A', currentTreeFingerprint: 'fp-tree-B' }
  };
  const before = JSON.stringify(changed);
  const second = buildPrompt({ gateReuse: changed });
  assert.equal(JSON.stringify(changed), before, 'gate-reuse descriptor is a read-only input');

  assert.ok(second.prompt.includes('fingerprint-mismatch'), 'changed tree records the mismatch reason');
  assertMatch(second.prompt, REUSE_UNAVAILABLE, 'changed tree marks gate reuse unavailable');
  assertMatch(second.prompt, RUN_TESTS, 'changed tree instructs the judge to run tests');
  assert.ok(!NO_FULL_SUITE.test(second.prompt), 'stale gate must not keep the no-full-suite instruction');
});

// ---------------------------------------------------------------------------
// AC3: fail-closed fallback for every unusable Step 4 gate record shape.
// ---------------------------------------------------------------------------
const FALLBACK_CASES = [
  {
    name: 'missing Step 4 gate record',
    reason: 'missing-gate',
    descriptor: { reusable: false, reason: 'missing-gate', gate: null }
  },
  {
    name: 'non-passing Step 4 gate record',
    reason: 'gate-not-passed',
    descriptor: {
      reusable: false,
      reason: 'gate-not-passed',
      gate: { status: 'failed', scope: 'affected', selected: [], total: 42, durationMs: 3210 }
    }
  },
  {
    name: 'legacy gate record predating the tree-fingerprint marker',
    reason: 'missing-fingerprint',
    descriptor: {
      reusable: false,
      reason: 'missing-fingerprint',
      gate: { status: 'passed', exitCode: 0, treeFingerprint: null }
    }
  },
  {
    name: 'Step 4 fingerprint recorded on a different tree',
    reason: 'fingerprint-mismatch',
    descriptor: {
      reusable: false,
      reason: 'fingerprint-mismatch',
      gate: { status: 'passed', treeFingerprint: 'fp-tree-A', currentTreeFingerprint: 'fp-tree-B' }
    }
  }
];

for (const { name, reason, descriptor } of FALLBACK_CASES) {
  test(`AC3: ${name} => ${reason}, reuse unavailable, judge must run tests`, () => {
    const frozen = JSON.stringify(descriptor);
    const bundle = buildPrompt({ gateReuse: descriptor });
    const p = bundle.prompt;

    assert.equal(JSON.stringify(descriptor), frozen, 'descriptor is unchanged by prompt building');
    assert.ok(p.includes(reason), `prompt names the exact fallback reason ${reason}`);
    assertMatch(p, REUSE_UNAVAILABLE, 'prompt marks gate reuse unavailable');
    assertMatch(p, RUN_TESTS, 'prompt instructs the judge to run the required tests');
    assert.ok(!NO_FULL_SUITE.test(p), 'fallback prompt must not carry the reusable no-full-suite rule');
    assert.ok(!FABRICATED_PASS.test(p), 'fallback prompt must not claim tests passed on the identical tree');
  });
}

test('AC3: no gate-reuse descriptor at all is the exact missing-gate fallback, not an implicit pass', () => {
  const bundle = buildPrompt({});
  const p = bundle.prompt;
  assert.ok(p.includes('missing-gate'), 'absent descriptor is reported as missing-gate');
  assertMatch(p, REUSE_UNAVAILABLE, 'absent descriptor marks reuse unavailable');
  assertMatch(p, RUN_TESTS, 'absent descriptor instructs the judge to run tests');
  assert.ok(!FABRICATED_PASS.test(p), 'absent descriptor must not fabricate a Step 4 pass');
});
