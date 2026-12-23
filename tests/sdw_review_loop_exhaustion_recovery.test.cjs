'use strict';

// Spec 00111 (issue #149, RETRO-005): document review-loop exhaustion recovery.
// The recovery sequence is already implemented in sdw_run.cjs Step 7
// (submit at the ceiling records `review_failed`; `resume` with a raised
// `--review-max-iterations` overwrites the ceiling and re-dispatches the
// same round), but operators could not find it in the run/batch protocols.
// These tests pin that documentation, plus the behavioral anchors it
// describes, in the named producer (sdw_run.cjs) / resolver
// (review_evaluator.cjs).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');

const ROOT = path.join(__dirname, '..');
const ORCHESTRATOR = path.join(ROOT, 'skills', 'sdw-run', 'references', 'orchestrator_protocol.md');
const BATCH = path.join(ROOT, 'skills', 'sdw-batch', 'references', 'batch_protocol.md');
const RUN_SKILL = path.join(ROOT, 'skills', 'sdw-run', 'SKILL.md');

function read(file) {
  assert.ok(fs.existsSync(file), `expected file to exist: ${path.relative(ROOT, file)}`);
  return fs.readFileSync(file, 'utf8');
}

function sliceBetween(content, startMarker, endMarker, label) {
  const start = content.indexOf(startMarker);
  assert.notEqual(start, -1, `${label}: start marker not found: ${startMarker}`);
  const end = endMarker ? content.indexOf(endMarker, start) : -1;
  assert.notEqual(end, -1, `${label}: end marker not found: ${endMarker}`);
  return content.slice(start, end);
}

function orchestratorStep7() {
  return sliceBetween(
    read(ORCHESTRATOR),
    '## 8. Delegated Code Review',
    '## 9. Second Pass',
    'orchestrator_protocol.md Step 7 section'
  );
}

function assertWindowHasAll(content, patterns, label) {
  for (const [pattern, what] of patterns) {
    const m = content.match(pattern);
    assert.ok(m, `${label}: missing ${what} (expected /${pattern.source}/)`);
  }
}

test('AC1: orchestrator_protocol Step 7 documents the exhaustion-recovery sequence in order', () => {
  const step7 = orchestratorStep7();

  const resumeMatch = step7.match(/resume[^\n`]*--review-max-iterations/);
  assert.ok(
    resumeMatch,
    'Step 7 must document resuming with a raised ceiling, e.g. ' +
      '`sdw_run.cjs resume --run-id <id> --review-max-iterations <higher>`'
  );
  const resumeIdx = step7.indexOf(resumeMatch[0]);

  const beforeResume = step7.slice(0, resumeIdx);
  assert.match(beforeResume, /submit/i, 'sequence step 1: submitting the capped report at the ceiling must precede the resume command');
  assert.match(beforeResume, /review_failed/, 'sequence step 2: submit at the ceiling records review_failed before resume');

  const afterResume = step7.slice(resumeIdx);
  assert.match(afterResume, /same round/i, 'sequence step 4: resume re-dispatches a fresh reviewer at the same round');
  assert.match(afterResume, /fresh[- ]context reviewer|fresh reviewer/i, 'sequence step 4 must name the fresh reviewer dispatch');
  assert.match(
    afterResume,
    /fixer[^\n]{0,120}resum|resum[^\n]{0,120}fixer|re-enter[^\n]{0,80}fix/i,
    'sequence step 5: the fixer loop resumes after the fresh reviewer dispatch'
  );
});

test('AC1: orchestrator_protocol Step 7 guides when to raise the ceiling vs. seek a maintainer waiver', () => {
  const step7 = orchestratorStep7();
  assertWindowHasAll(step7, [
    [/exhaustion/i, 'the exhaustion-recovery topic'],
    [/--review-max-iterations/, 'the --review-max-iterations resume flag'],
    [/\b(higher|raised|raise)\b/i, 'raising the ceiling to a higher value'],
    [/residual/i, 'residual findings left after exhaustion'],
    [/waiver/i, 'treating residual findings as a waiver decision'],
    [/maintainer/i, 'the waiver decision belonging to the maintainer'],
    [/(appropriate|when to raise)/i, 'guidance on when raising the ceiling is appropriate']
  ], 'orchestrator_protocol.md Step 7 exhaustion recovery');
});

test('AC1: batch_protocol failure/pause policy documents exhaustion recovery for a halted queue item', () => {
  const batch = read(BATCH);
  // Co-location window: all recovery tokens must appear within one 1500-char
  // window (failure/pause policy), not scattered across unrelated sections.
  const tokens = [
    [/review_failed/, 'review_failed, the state a capped submit records'],
    [/resume[^\n`]*--review-max-iterations/, 'resuming the run with --review-max-iterations'],
    [/exhaustion/i, 'review-loop exhaustion'],
    [/same round/i, 'fresh reviewer dispatch at the same round']
  ];
  let windowOk = false;
  for (let i = 0; i < batch.length && !windowOk; i++) {
    const window = batch.slice(i, i + 1500);
    windowOk = tokens.every(([pattern]) => pattern.test(window));
  }
  assert.ok(
    windowOk,
    'batch_protocol.md failure/pause policy must document, together: review_failed at the ' +
      'ceiling, then `sdw-run resume --run-id <id> --review-max-iterations <higher>` re-dispatching ' +
      'a fresh reviewer at the same round (exhaustion recovery)'
  );
});

test('AC1: sdw-run SKILL.md Step 7 carries a pointer to exhaustion recovery', () => {
  const step7 = sliceBetween(
    read(RUN_SKILL),
    '7. **Delegated Code Review',
    '\n8. **PR Preparation',
    'sdw-run SKILL.md Step 7'
  );
  assertWindowHasAll(step7, [
    [/review_failed/, 'review_failed at the iteration ceiling'],
    [/resume[^\n`]*--review-max-iterations/, 'resume with --review-max-iterations as the recovery'],
    [/orchestrator_protocol\.md/, 'a pointer to orchestrator_protocol.md Step 7 for the full sequence']
  ], 'sdw-run SKILL.md Step 7 pointer line');
});

test('AC1 behavioral anchor: resume flag parses and a raised ceiling overwrites the recorded maxIterations', () => {
  // Named producer outside this spec's doc files: sdw_run.cjs argument parsing.
  assert.equal(typeof sdwRun.parseArgs, 'function', 'sdw_run.cjs must export parseArgs');
  assert.equal(sdwRun.parseArgs(['resume', '--run-id', 'run-x', '--review-max-iterations', '7']).reviewMaxIterations, 7);
  assert.equal(sdwRun.parseArgs(['resume', '--run-id', 'run-x', '--review-max-iterations=7']).reviewMaxIterations, 7);

  // Resolver used at Step 7 dispatch: a raised CLI ceiling replaces the
  // configured/recorded ceiling (5), so the same round is no longer capped.
  const raised = reviewEvaluator.resolveReviewConfig(
    { codeReview: { maxIterations: 5 } },
    { reviewMaxIterations: 7 }
  );
  assert.equal(raised.maxIterations, 7, 'resume --review-max-iterations 7 must overwrite maxIterations 5');
});

test('AC1 behavioral anchor: adversarial sequence across two exhaustions at the same round', () => {
  // Round 5 exhausts the default ceiling 5 (submit records review_failed).
  assert.equal(reviewEvaluator.isMaxIterationsReached(5, 5), true, 'round 5 at ceiling 5 is exhausted');
  // After resume with ceiling 7, the same round 5 may be dispatched again.
  assert.equal(reviewEvaluator.isMaxIterationsReached(5, 7), false, 'round 5 under raised ceiling 7 is not exhausted');
  // A second exhaustion is possible when the raised ceiling is reached.
  assert.equal(reviewEvaluator.isMaxIterationsReached(7, 7), true, 'round 7 at raised ceiling 7 exhausts again');
  // Legacy records predating any recorded ceiling use the default ceiling 5 exactly.
  assert.equal(reviewEvaluator.isMaxIterationsReached(4), false, 'round 4 under the default ceiling 5 is not exhausted');
  assert.equal(reviewEvaluator.isMaxIterationsReached(5), true, 'round 5 under the default ceiling 5 is exhausted');
});

test('00220 AC1/AC4 behavioral anchor: exhaustion recovery re-dispatch at the same round allocates a new attempt', () => {
  // Spec 00220: resuming an exhausted round with a raised ceiling
  // re-dispatches the same round number, so the redispatch must use an
  // attempt-suffixed report path instead of overwriting the capped
  // round's report (the duplicate-round corruption from issue #351).
  assert.equal(typeof sdwRun.nextReviewAttempt, 'function', 'sdw_run.cjs must export nextReviewAttempt');
  const tmpRoot = fs.mkdtempSync(path.join(require('os').tmpdir(), 'sdw-00220-exhaustion-'));
  try {
    const reviewDir = path.join(tmpRoot, '.sdw', 'state', 'exhaustion-spec', 'run-exhausted');
    fs.mkdirSync(reviewDir, { recursive: true });
    const cappedReport = path.join(reviewDir, 'step-7-review-round-5.report.json');
    fs.writeFileSync(cappedReport, '{"passed":false,"blockingCount":1}\n', 'utf8');

    const codeReviewState = {
      round: 5,
      rounds: [{ round: 5, attempt: 1, report: { passed: false, blockingCount: 1, findings: [] }, reportFile: 'exhaustion-spec/run-exhausted/step-7-review-round-5.report.json' }]
    };
    const attempt = sdwRun.nextReviewAttempt({
      slug: 'exhaustion-spec', runId: 'run-exhausted', targetRoot: tmpRoot,
      stateDir: '.sdw/state', iteration: 5, codeReviewState
    });
    assert.equal(attempt, 2, 're-dispatching the exhausted round 5 must allocate attempt 2');

    const paths = reviewEvaluator.resolveReviewPaths({
      slug: 'exhaustion-spec', runId: 'run-exhausted', targetRoot: tmpRoot, iteration: 5, attempt
    });
    assert.ok(paths.reportFileAbs.endsWith('step-7-review-round-5-attempt-2.report.json'));
    assert.equal(fs.readFileSync(cappedReport, 'utf8'), '{"passed":false,"blockingCount":1}\n',
      'the capped round report must survive the recovery re-dispatch');

    // A round with no recorded entry and no report file still starts at attempt 1.
    assert.equal(sdwRun.nextReviewAttempt({
      slug: 'exhaustion-spec', runId: 'run-exhausted', targetRoot: tmpRoot,
      stateDir: '.sdw/state', iteration: 6, codeReviewState: { round: 6, rounds: [] }
    }), 1);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('AC1 behavioral anchor: invalid --review-max-iterations inputs fall back to exactly 5 and inputs are not mutated', () => {
  const config = { codeReview: { maxIterations: 3 } };
  const badCli = { reviewMaxIterations: 0 };
  // Exact fallback pinned: an invalid CLI override yields the default 5,
  // not the configured 3 and not the invalid value itself.
  assert.equal(reviewEvaluator.resolveReviewConfig(config, badCli).maxIterations, 5);
  assert.equal(reviewEvaluator.resolveReviewConfig(config, { reviewMaxIterations: -2 }).maxIterations, 5);
  assert.equal(reviewEvaluator.resolveReviewConfig(config, { reviewMaxIterations: NaN }).maxIterations, 5);
  assert.equal(reviewEvaluator.resolveReviewConfig(config, { reviewMaxIterations: 'abc' }).maxIterations, 5);
  assert.ok(
    Number.isNaN(sdwRun.parseArgs(['resume', '--review-max-iterations', 'abc']).reviewMaxIterations),
    'a non-numeric resume ceiling parses to NaN and must resolve to the exact default 5 above'
  );
  // Read-only inputs: resolving must not mutate the caller's objects.
  assert.deepEqual(config, { codeReview: { maxIterations: 3 } });
  assert.deepEqual(badCli, { reviewMaxIterations: 0 });
});
