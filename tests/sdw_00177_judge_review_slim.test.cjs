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

// Step 8 ship fix (PR #277 review thread): Step 4 affected-test selection
// records selected entries as {file, reason} objects. The judge prompt must
// render the file path, not "[object Object]"; string entries stay unchanged.
test('AC2: reusable gate renders object-form selected suites as file paths, never [object Object]', () => {
  const objectSelected = {
    reusable: true,
    reason: null,
    gate: {
      ...REUSABLE_GATE.gate,
      selected: [
        { file: 'tests/sdw_00177_judge_review_slim.test.cjs', reason: 'affected' },
        'tests/sdw_run_scoring.test.cjs'
      ]
    }
  };
  const frozen = JSON.stringify(objectSelected);
  const p = buildPrompt({ gateReuse: objectSelected }).prompt;

  assert.equal(JSON.stringify(objectSelected), frozen, 'gate-reuse descriptor is a read-only input');
  assert.ok(p.includes('tests/sdw_00177_judge_review_slim.test.cjs'),
    'prompt renders the file field of an object-form selected suite');
  assert.ok(p.includes('tests/sdw_run_scoring.test.cjs'),
    'prompt still renders string-form selected suites');
  assert.ok(!p.includes('[object Object]'), 'prompt never leaks [object Object] from selected suites');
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

// ---------------------------------------------------------------------------
// Task 2 (test author): AC4-AC6 pins for the Step 7 must-fix early-stop and
// the unchanged Step 5 score/verdict contract. Only test files are touched.
// ---------------------------------------------------------------------------

const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');

function captureConsole(fn) {
  const lines = [];
  const orig = { log: console.log, warn: console.warn, error: console.error };
  const sink = (...args) => lines.push(args.map(String).join(' '));
  console.log = sink;
  console.warn = sink;
  console.error = sink;
  try {
    const result = fn();
    return { result, output: lines.join('\n') };
  } finally {
    console.log = orig.log;
    console.warn = orig.warn;
    console.error = orig.error;
  }
}

function finding(id, severity, overrides = {}) {
  return {
    id,
    defectClass: overrides.defectClass || 'logic',
    file: overrides.file || 'app.cjs',
    line: overrides.line || 1,
    evidence: overrides.evidence || 'observable defect evidence',
    otherLocations: overrides.otherLocations || [],
    severity,
    status: overrides.status || 'open'
  };
}

function writeAwaitingReviewState(root, runId, extra = {}) {
  const stateDir = path.join(root, '.sdw', 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  const state = {
    runId,
    specSlug: 'slim-judge-spec',
    specPath: '.sdw/specs/slim-judge-spec.md',
    status: 'in_progress',
    ...extra,
    steps: {
      7: {
        name: 'code_review',
        status: 'awaiting_review',
        output: {
          codeReview: {
            mode: 'subagent',
            round: 1,
            maxIterations: 5,
            status: 'awaiting_review',
            rounds: []
          }
        }
      }
    }
  };
  fs.writeFileSync(path.join(stateDir, `${runId}.state.json`), JSON.stringify(state, null, 2), 'utf8');
  return state;
}

function setupReviewWorkspace(runId) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00177-ac45-'));
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    stateDir: '{projectRoot}/.sdw/state'
  }, null, 2), 'utf8');
  fs.writeFileSync(path.join(root, '.sdw', 'specs', 'slim-judge-spec.md'), SPEC_BODY, 'utf8');
  writeAwaitingReviewState(root, runId);
  return {
    root,
    runId,
    reviewDir: path.join(root, '.sdw', 'state', 'slim-judge-spec', runId)
  };
}

function submitReport(ws, runId, report) {
  const reportPath = path.join(ws.root, `report-${runId}.json`);
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf8');
  return captureConsole(() => sdwRun.cmdReviewSubmit({ root: ws.root, runId, reportPath }));
}

// AC4: a round-1 report with only advisory findings completes Step 7 after
// round 1: no fixer envelope, no fix prompt, no round 2, report preserved.
test('AC4: advisory-only round 1 completes Step 7 after round 1 with no fixer or round 2', () => {
  const runId = 'run-00177-ac4-clean';
  const ws = setupReviewWorkspace(runId);
  try {
    const { result: code, output } = submitReport(ws, runId, {
      passed: true,
      blockingCount: 0,
      findings: [finding('ADV-1', 'info', { evidence: 'advisory note only' })],
      summary: 'advisory only'
    });
    assert.equal(code, 0, `review submit must accept a clean report:\n${output}`);

    const state = stateManager.loadRunState(ws.root, runId);
    assert.equal(state.steps[7].status, 'completed', 'Step 7 must be completed after round 1');
    const cr = state.steps[7].output.codeReview;
    assert.equal(cr.status, 'completed', 'code review state must be completed');
    assert.equal(cr.round, 1, 'no round 2 may start on a clean round 1');
    assert.equal(cr.rounds.length, 1, 'exactly one review round is recorded');
    assert.equal(cr.rounds[0].report.passed, true);
    assert.equal(cr.rounds[0].report.findings[0].severity, 'info', 'advisory finding stays in the report');
    assert.equal(state.steps[7].output.fixerEnvelope, undefined, 'no fixer envelope on a clean round 1');
    assert.ok(!output.includes('Fixer envelope:'), 'no fixer dispatch on a clean round 1');
    assert.ok(!output.includes('review fix-finish'), 'no remediation follow-up on a clean round 1');
    assert.ok(!fs.existsSync(path.join(ws.reviewDir, 'step-7-fix-round-1.prompt.md')), 'no fix prompt written');
    assert.ok(!fs.existsSync(path.join(ws.reviewDir, 'step-7-review-round-2.prompt.md')), 'no round-2 prompt written');
    assert.equal(state.status, 'paused', 'run pauses for resume, not for a fix round');
    assert.ok(Object.prototype.hasOwnProperty.call(state, 'reviewCommit'),
      'review commit field is recorded on the clean path (null in a non-git fixture)');
  } finally {
    fs.rmSync(ws.root, { recursive: true, force: true });
  }
});

// AC4: severity aliases that normalize to advisory info must not trigger a
// fixer either (the subagent schema carries info/nitpick, CLI carries
// suggestion, both advisory).
test('AC4: nitpick advisory alias normalizes to info and still completes after round 1', () => {
  const runId = 'run-00177-ac4-alias';
  const ws = setupReviewWorkspace(runId);
  try {
    const { result: code, output } = submitReport(ws, runId, {
      passed: true,
      blockingCount: 0,
      findings: [finding('ADV-2', 'nitpick')]
    });
    assert.equal(code, 0, `advisory alias report must be accepted:\n${output}`);
    const state = stateManager.loadRunState(ws.root, runId);
    assert.equal(state.steps[7].status, 'completed');
    assert.equal(state.steps[7].output.codeReview.rounds[0].report.findings[0].severity, 'info',
      'nitpick is normalized to advisory info, not a must-fix severity');
    assert.equal(state.steps[7].output.fixerEnvelope, undefined);
  } finally {
    fs.rmSync(ws.root, { recursive: true, force: true });
  }
});

// AC5 (stateful sequence): a must-fix round 1 dispatches a scoped fixer, the
// fix-finish records a scoped fix commit, then round 2 re-review opens.
test('AC5: must-fix round 1 dispatches scoped fixer, records fix commit, and opens round 2', () => {
  const runId = 'run-00177-ac5-seq';
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00177-ac5-git-'));
  const reviewDir = path.join(root, '.sdw', 'state', 'slim-judge-spec', runId);
  try {
    fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
      specsDir: '{projectRoot}/.sdw/specs',
      stateDir: '{projectRoot}/.sdw/state'
    }, null, 2), 'utf8');
    fs.writeFileSync(path.join(root, '.sdw', 'specs', 'slim-judge-spec.md'), SPEC_BODY, 'utf8');
    fs.writeFileSync(path.join(root, 'app.cjs'), 'module.exports = { ok: true };\n', 'utf8');
    execSync('git init -q', { cwd: root, stdio: 'ignore' });
    execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
    execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
    execSync('git add -A', { cwd: root, stdio: 'ignore' });
    execSync('git commit -q -m baseline', { cwd: root, stdio: 'ignore' });
    const baseCommit = execSync('git rev-parse HEAD', { cwd: root, encoding: 'utf8' }).trim();
    writeAwaitingReviewState(root, runId, { baseCommit });

    const reportPath = path.join(root, 'report-ac5.json');
    fs.writeFileSync(reportPath, JSON.stringify({
      passed: false,
      blockingCount: 1,
      findings: [finding('CR-001', 'critical', { file: 'app.cjs' })]
    }, null, 2), 'utf8');
    const first = captureConsole(() => sdwRun.cmdReviewSubmit({ root, runId, reportPath }));
    assert.equal(first.result, 0, `must-fix round 1 must dispatch the fixer:\n${first.output}`);

    let state = stateManager.loadRunState(root, runId);
    assert.equal(state.steps[7].status, 'awaiting_review_fix', 'round 1 must enter the fix path');
    let cr = state.steps[7].output.codeReview;
    assert.equal(cr.round, 1, 'fix round is still round 1 before fix-finish');
    assert.equal(cr.status, 'awaiting_review_fix');
    assert.equal(cr.rounds.length, 1, 'only round 1 is recorded so far');
    const envelope = state.steps[7].output.fixerEnvelope;
    assert.ok(envelope, 'fixer envelope must be persisted');
    assert.equal(envelope.type, 'fix');
    assert.deepStrictEqual(envelope.targetFiles, ['app.cjs'], 'fixer scope is limited to the finding file');
    assert.ok(fs.existsSync(path.join(reviewDir, 'step-7-fix-round-1.prompt.md')), 'fixer prompt written for round 1');
    assert.ok(first.output.includes('review fix-finish'), 'follow-up must point at fix evidence');

    // Apply the scoped fix and submit passing, round-bound fix evidence.
    fs.writeFileSync(path.join(root, 'app.cjs'), 'module.exports = { ok: false };\n', 'utf8');
    const evidencePath = path.join(root, 'fix-evidence.json');
    fs.writeFileSync(evidencePath, JSON.stringify({
      runId,
      iteration: 1,
      modifiedFiles: ['app.cjs'],
      findingsFixed: ['CR-001'],
      verification: { passed: true, commands: ['node -e "process.exit(0)"'] },
      summary: 'scoped fix applied'
    }, null, 2), 'utf8');
    const second = captureConsole(() => sdwRun.cmdReviewFixFinish({ root, runId, evidencePath }));
    assert.equal(second.result, 0, `fix-finish must record the fix commit and advance:\n${second.output}`);

    state = stateManager.loadRunState(root, runId);
    cr = state.steps[7].output.codeReview;
    assert.equal(cr.round, 2, 'round advances to 2 only after a real fix commit');
    assert.equal(cr.status, 'awaiting_review', 'round 2 awaits re-review');
    assert.equal(state.steps[7].status, 'awaiting_review');
    assert.equal(state.steps[7].output.envelope.iteration, 2, 'round-2 reviewer envelope dispatched');
    assert.ok(fs.existsSync(path.join(reviewDir, 'step-7-review-round-2.prompt.md')), 'round-2 reviewer prompt written');

    const log = execSync('git --no-pager log --pretty=format:%s', { cwd: root, encoding: 'utf8' });
    assert.ok(log.includes('fix(slim-judge-spec): address code review findings (round 1)'),
      `scoped fix commit message preserved (log: ${log})`);
    const committed = execSync('git --no-pager show --pretty=format: --name-only HEAD', { cwd: root, encoding: 'utf8' })
      .split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    assert.deepStrictEqual(committed, ['app.cjs'], 'fix commit contains only the scoped finding file');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// Adversarial severity check derived from AC4's "no open critical or warning
// findings" precondition: a report whose counters look clean but that still
// carries an open critical finding is not a clean round 1 and must not
// early-stop. Current code checks only blockingCount/passed, so this is red
// until the explicit must-fix predicate is wired into review submit.
test('AC4/AC5: an open critical finding makes round 1 non-clean even with blockingCount 0 and passed true', () => {
  const runId = 'run-00177-ac45-severity';
  const ws = setupReviewWorkspace(runId);
  try {
    const { result: code, output } = submitReport(ws, runId, {
      passed: true,
      blockingCount: 0,
      findings: [finding('CR-ADV', 'critical')]
    });
    assert.equal(code, 0, `report must still be schema-valid:\n${output}`);
    const state = stateManager.loadRunState(ws.root, runId);
    assert.notEqual(state.steps[7].status, 'completed',
      'a round 1 carrying an open critical finding must not be treated as a clean early stop');
    assert.equal(state.steps[7].status, 'awaiting_review_fix', 'must-fix severity must dispatch the fixer');
    assert.ok(state.steps[7].output.fixerEnvelope, 'must-fix severity must carry a fixer envelope');
  } finally {
    fs.rmSync(ws.root, { recursive: true, force: true });
  }
});

// AC6: Step 5 score threshold and score computation stay unchanged.
test('AC6: Step 5 score threshold stays at default 9 with unchanged boundary behavior', () => {
  const acs = Array.from({ length: 10 }, (_, i) => ({ id: `AC${i + 1}`, text: `criterion ${i + 1}` }));
  function verdictFor(count) {
    return {
      score: count,
      verdicts: acs.map((ac, i) => ({ id: ac.id, verdict: i < count ? 'verified' : 'failed', evidence: 'diff evidence' }))
    };
  }
  function apply(count, options) {
    const validated = scoreEvaluator.validateVerdict(verdictFor(count), { acs });
    assert.equal(validated.valid, true, 'fixture verdict must satisfy the unchanged schema');
    return scoreEvaluator.applyVerdict(validated.data, options);
  }
  const nine = apply(9, { acs });
  assert.equal(nine.minScore, 9, 'default score threshold is exactly 9');
  assert.equal(nine.score, 9);
  assert.equal(nine.passed, true, 'score 9 meets the default threshold');
  const eight = apply(8, { acs });
  assert.equal(eight.score, 8);
  assert.equal(eight.passed, false, 'score 8 fails the default threshold');
  const explicit = apply(8, { acs, minScore: 8 });
  assert.equal(explicit.passed, true, 'explicit minScore is still honored');
});

// AC6: judge verdict schema and per-AC verdict format stay unchanged.
test('AC6: judge verdict schema and per-AC verdict format remain unchanged', () => {
  assert.deepStrictEqual(scoreEvaluator.VERDICT_VALUES, ['verified', 'failed'], 'verdict enum is unchanged');
  const acs = [{ id: 'AC1', text: 'one' }, { id: 'AC2', text: 'two' }];
  const validated = scoreEvaluator.validateVerdict({
    score: 10,
    verdicts: [
      { id: 'AC1', verdict: 'VERIFIED', evidence: 'diff shows it' },
      { id: 'AC2', verdict: 'failed', evidence: 'behaviour missing' }
    ]
  }, { acs });
  assert.equal(validated.valid, true);
  assert.deepStrictEqual(Object.keys(validated.data).sort(), ['notes', 'qualitativeFindings', 'score', 'verdicts'],
    'top-level verdict shape is unchanged');
  assert.deepStrictEqual(validated.data.verdicts.map(v => Object.keys(v).sort()),
    [['evidence', 'id', 'verdict'], ['evidence', 'id', 'verdict']],
    'per-AC verdict entry shape is exactly id/verdict/evidence');
  assert.equal(validated.data.verdicts[0].verdict, 'verified', 'verdict values normalize to lowercase');

  const badScore = scoreEvaluator.validateVerdict({ score: 11, verdicts: validated.data.verdicts }, { acs });
  assert.equal(badScore.valid, false, 'out-of-range score is still rejected');
  const noEvidence = scoreEvaluator.validateVerdict({
    score: 10,
    verdicts: [{ id: 'AC1', verdict: 'verified', evidence: '  ' }, { id: 'AC2', verdict: 'verified', evidence: 'e' }]
  }, { acs });
  assert.equal(noEvidence.valid, false, 'empty per-AC evidence is still rejected');
  const duplicate = scoreEvaluator.validateVerdict({
    score: 10,
    verdicts: [{ id: 'AC1', verdict: 'verified', evidence: 'e' }, { id: 'AC1', verdict: 'verified', evidence: 'e' }]
  }, { acs });
  assert.equal(duplicate.valid, false, 'duplicate per-AC verdict is still rejected');
});

// ---------------------------------------------------------------------------
// Task 3 (test author): AC7-AC9. Only test files are touched.
//
// AC7 is a green-by-design pin: turbo Step 5/7 skips already exist and must
// stay unchanged. AC8 (Step 4 tree fingerprint) and the AC9 producer/consumer
// handoff are TDD-red until task-3-impl lands the fingerprint helper.
// ---------------------------------------------------------------------------

const TURBO_SPEC = `---
slug: turbo-demo
---
# Turbo Demo

## Implementation Plan

## Acceptance Criteria
- AC1: The system shall store a greeting in \`src/app.cjs\`.
- AC2: The system shall read the greeting from \`src/app.cjs\`.
- AC3: The system shall print the greeting from \`src/app.cjs\`.

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria present | Run validate_spec.cjs in authoring mode |
`;

function setupTurboRepo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00177-ac7-turbo-'));
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(path.join(root, 'src'), { recursive: true });
  fs.mkdirSync(specsDir, { recursive: true });
  fs.writeFileSync(path.join(specsDir, 'turbo-demo.md'), TURBO_SPEC);
  fs.writeFileSync(path.join(root, 'src', 'app.cjs'), '// baseline\n');
  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
  execSync('git add .sdw src', { cwd: root, stdio: 'ignore' });
  execSync('git commit -q -m baseline', { cwd: root, stdio: 'ignore' });
  return root;
}

function walkFiles(dir, out) {
  try {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walkFiles(full, out);
      else out.push(full);
    }
  } catch (e) {}
  return out;
}

// AC7: unchanged turbo behavior. Drive a real turbo run past task finish into
// resume, then assert Steps 5/7 are skipped with reason turbo and that no
// judge prompt or review-loop artifact was ever written.
test('AC7: turbo run keeps Steps 5 and 7 skipped with reason turbo and writes no judge or review-loop artifacts', () => {
  const root = setupTurboRepo();
  try {
    const first = captureConsole(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/turbo-demo.md',
      turbo: true,
      segregateTests: false
    }));
    assert.equal(first.result, 4, 'turbo run pauses at Step 4 dispatch');
    const runId = stateManager.findLatestRunState(root).runId;

    fs.appendFileSync(path.join(root, 'src', 'app.cjs'), '// turbo work\n');
    const evidencePath = path.join(root, `${runId}.evidence.json`);
    fs.writeFileSync(evidencePath, JSON.stringify({
      taskId: 'task-turbo',
      status: 'success',
      acIds: ['AC1', 'AC2', 'AC3'],
      filesChanged: ['src/app.cjs'],
      acEvidence: { AC1: 'src/app.cjs', AC2: 'src/app.cjs::work', AC3: 'src/app.cjs:2' },
      tests: [],
      summary: 'turbo implementation'
    }), 'utf8');
    const finished = captureConsole(() => sdwRun.cmdTaskFinish({ root, runId, taskId: 'task-turbo', evidencePath }));
    assert.equal(finished.result, 0, 'turbo synthetic task is accepted');

    const resumed = captureConsole(() => sdwRun.cmdResume({ root, runId, skipPr: true }));
    assert.equal(resumed.result, 0, `turbo resume completes without Step 5/7:\n${resumed.output}`);

    const state = stateManager.loadRunState(root, runId);
    assert.equal(state.mode, 'turbo', 'mode stays locked to turbo');
    assert.equal(state.steps[5].status, 'skipped', 'Step 5 stays skipped in turbo mode');
    assert.equal(state.steps[5].output.reason, 'turbo', 'Step 5 skip reason is exactly turbo');
    assert.equal(state.steps[7].status, 'skipped', 'Step 7 stays skipped in turbo mode');
    assert.equal(state.steps[7].output.reason, 'turbo', 'Step 7 skip reason is exactly turbo');

    assert.ok(!resumed.output.includes('awaiting_judgment'), 'no judge pause in a turbo run');
    assert.ok(!resumed.output.includes('Dispatched fresh-context judge'), 'no judge dispatch in a turbo run');
    const artifacts = walkFiles(path.join(root, '.sdw', 'state'), []);
    const judgeOrReview = artifacts.filter(p => /step-5-judge|step-7-(fix|review)|judge-prompt/i.test(p));
    assert.deepEqual(judgeOrReview, [], 'no judge prompt or review-loop artifact is written in turbo mode');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

function setupGateRepo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00177-ac8-gate-'));
  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
  fs.writeFileSync(path.join(root, 'app.cjs'), 'module.exports = { ok: true };\n', 'utf8');
  execSync('git add -A', { cwd: root, stdio: 'ignore' });
  execSync('git commit -q -m baseline', { cwd: root, stdio: 'ignore' });
  return root;
}

function passingGateResult(root) {
  const config = {
    enableTestingFeatures: true,
    runAllTests: true,
    verification: {
      testCommand: 'node -e "process.exit(0)"',
      affectedTestCommand: 'node -e "process.exit(0)"'
    },
    implementation: { testPatterns: ['tests/**'] }
  };
  return captureConsole(() => sdwRun.runVerificationGates(root, config, {
    runAllTests: true, slug: 'slim-judge-spec'
  })).result;
}

// AC8: the Step 4 test gate must record a non-empty, deterministic tree
// fingerprint and it must be stable across repeated runs on the identical
// tree. TDD-red: current gates.test has no fingerprint field.
test('AC8: passing Step 4 test gate records a stable, non-empty tree fingerprint for an identical tree', () => {
  const root = setupGateRepo();
  try {
    const first = passingGateResult(root);
    assert.equal(first.gates.test.status, 'passed', 'gate fixture must pass');
    const fp1 = first.gates.test.treeFingerprint;
    assert.ok(typeof fp1 === 'string' && fp1.length > 0,
      'a passing Step 4 test gate must record a non-empty deterministic tree fingerprint');

    const second = passingGateResult(root);
    assert.equal(second.gates.test.status, 'passed', 'second gate run must also pass');
    assert.equal(second.gates.test.treeFingerprint, fp1,
      'an identical tree must yield the same fingerprint so judge gate reuse can match');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// AC8: a tracked-file edit (without a commit) must change the fingerprint,
// otherwise a Step 5 run on a changed tree could reuse stale Step 4 evidence.
test('AC8: a tracked file edit changes the recorded tree fingerprint', () => {
  const root = setupGateRepo();
  try {
    const fpBefore = passingGateResult(root).gates.test.treeFingerprint;
    assert.ok(typeof fpBefore === 'string' && fpBefore.length > 0,
      'baseline gate must record a fingerprint before the edit');

    fs.appendFileSync(path.join(root, 'app.cjs'), '\nmodule.exports.changed = true;\n', 'utf8');
    const fpAfter = passingGateResult(root).gates.test.treeFingerprint;
    assert.ok(typeof fpAfter === 'string' && fpAfter.length > 0,
      'post-edit gate must also record a fingerprint');
    assert.notEqual(fpAfter, fpBefore,
      'a tracked file edit must change the fingerprint so stale gate evidence is invalidated');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// AC8 regression pin: adding the fingerprint must not remove the existing
// gate record fields, and the fingerprint computation must not mutate the tree.
test('AC8: tree fingerprint recording preserves existing gate fields and leaves the tree unchanged', () => {
  const root = setupGateRepo();
  try {
    const before = fs.readFileSync(path.join(root, 'app.cjs'), 'utf8');
    const gitBefore = execSync('git status --porcelain', { cwd: root, encoding: 'utf8' });
    const result = passingGateResult(root);
    const gate = result.gates.test;

    assert.equal(gate.status, 'passed');
    assert.equal(gate.exitCode, 0);
    assert.ok(typeof gate.durationMs === 'number');
    assert.ok(typeof gate.scope === 'string');
    assert.ok(Object.prototype.hasOwnProperty.call(gate, 'fallbackReason'));
    assert.ok(Array.isArray(gate.selected));
    assert.ok(typeof gate.total === 'number');
    assert.ok(typeof gate.selectorMs === 'number');
    assert.ok(Object.prototype.hasOwnProperty.call(gate, 'treeFingerprint'),
      'the fingerprint field is added, not substituted for the gate record');

    assert.equal(fs.readFileSync(path.join(root, 'app.cjs'), 'utf8'), before,
      'fingerprint computation must not modify the tested tree');
    assert.equal(execSync('git status --porcelain', { cwd: root, encoding: 'utf8' }), gitBefore,
      'gate recording must leave git status unchanged');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// AC9: pin the producer (runVerificationGates) to the consumer (judge prompt)
// using the real recorded fingerprint, so the capped-only prompt, reuse on an
// identical tree, and fail-closed mismatch are pinned end to end. TDD-red
// until the Step 4 fingerprint helper is implemented.
test('AC9: real Step 4 fingerprint drives capped-only judge reuse on an identical tree and fail-closed mismatch on a changed tree', () => {
  const root = setupGateRepo();
  try {
    const fpA = passingGateResult(root).gates.test.treeFingerprint;
    assert.ok(typeof fpA === 'string' && fpA.length > 0,
      'AC9 handoff needs a real Step 4 fingerprint from the producer');

    const diff = truncatedDiff();
    const reusable = {
      reusable: true,
      reason: null,
      gate: { ...REUSABLE_GATE.gate, treeFingerprint: fpA, currentTreeFingerprint: fpA }
    };
    const sameTree = buildPrompt({ uncappedDiff: { text: `+${BEYOND_CAP}\n` }, gateReuse: reusable }, diff);
    assert.ok(sameTree.prompt.includes('+AC1 visible head'), 'capped diff head is embedded');
    assert.ok(!sameTree.prompt.includes(BEYOND_CAP), 'uncapped text is never embedded');
    assertMatch(sameTree.prompt, /\[diff truncated at \d+ bytes\]/, 'truncation marker is present');
    assert.ok(sameTree.prompt.includes(UNCAPPED_DOC), 'uncapped artifact path is advertised');
    assertMatch(sameTree.prompt, NO_FULL_SUITE, 'identical passing tree permits gate reuse');
    assert.ok(!/(missing-gate|gate-not-passed|missing-fingerprint|fingerprint-mismatch)/.test(sameTree.prompt),
      'reusable prompt carries no fail-closed reason');

    fs.appendFileSync(path.join(root, 'app.cjs'), '\nmodule.exports.changed = true;\n', 'utf8');
    const fpB = passingGateResult(root).gates.test.treeFingerprint;
    assert.notEqual(fpB, fpA, 'changed tree must yield a different fingerprint');
    const stale = {
      reusable: false,
      reason: 'fingerprint-mismatch',
      gate: { ...REUSABLE_GATE.gate, treeFingerprint: fpA, currentTreeFingerprint: fpB }
    };
    const frozen = JSON.stringify(stale);
    const changed = buildPrompt({ gateReuse: stale });
    assert.equal(JSON.stringify(stale), frozen, 'gate-reuse descriptor stays read-only');
    assert.ok(changed.prompt.includes('fingerprint-mismatch'), 'changed tree records the exact mismatch reason');
    assertMatch(changed.prompt, REUSE_UNAVAILABLE, 'changed tree marks reuse unavailable');
    assertMatch(changed.prompt, RUN_TESTS, 'changed tree instructs the judge to run tests');
    assert.ok(!NO_FULL_SUITE.test(changed.prompt), 'stale gate must not keep the no-full-suite rule');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
