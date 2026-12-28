'use strict';

// Spec 00220 (issue #351): Step 7 review round integrity.
// A round number is recorded at most once, a same-round redispatch gets a
// new attempt-suffixed artifact path (never overwriting the earlier
// report), and a verified fix advances exactly one round.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execSync, spawnSync } = require('node:child_process');

const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');
const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const sandbox = require('../skills/sdw-run/scripts/sandbox.cjs');
const testSelection = require('../skills/sdw-run/scripts/test_selection.cjs');
const retro = require('../skills/sdw-retro/scripts/retro.cjs');

const SPEC_SLUG = '00220-fixture-spec';
const RUN_ID = 'run-00220-integrity';

function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

function captureConsole(fn) {
  const logs = [];
  const origLog = console.log;
  const origErr = console.error;
  console.log = (...args) => logs.push(args.map((arg) => String(arg)).join(' '));
  console.error = (...args) => logs.push(args.map((arg) => String(arg)).join(' '));
  try {
    return { result: fn(), output: logs.join('\n') };
  } finally {
    console.log = origLog;
    console.error = origErr;
  }
}

function setupRepo(t) {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00220-integrity-'));
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  execSync('git init -q', { cwd: repo, stdio: 'ignore' });
  execSync('git config user.email "tester@sdw.org"', { cwd: repo, stdio: 'ignore' });
  execSync('git config user.name "SDW Tester"', { cwd: repo, stdio: 'ignore' });
  fs.mkdirSync(path.join(repo, '.sdw', 'state'), { recursive: true });
  fs.mkdirSync(path.join(repo, '.sdw', 'specs'), { recursive: true });
  fs.mkdirSync(path.join(repo, 'src'), { recursive: true });
  fs.writeFileSync(path.join(repo, '.sdw', 'specs', `${SPEC_SLUG}.md`), '# fixture spec\n## Acceptance Criteria\n- AC1: fixture\n', 'utf8');
  fs.writeFileSync(path.join(repo, '.sdw', 'config.json'), JSON.stringify({
    enableTestingFeatures: false,
    securityChecksEnabled: false,
    implementation: { testPatterns: ['tests/**'] }
  }, null, 2), 'utf8');
  fs.writeFileSync(path.join(repo, 'src', 'alpha.cjs'), 'module.exports = 1;\n', 'utf8');
  execSync('git add -A', { cwd: repo, stdio: 'ignore' });
  execSync('git commit -qm baseline', { cwd: repo, stdio: 'ignore' });
  return repo;
}

function reviewDir(repo) {
  return path.join(repo, '.sdw', 'state', SPEC_SLUG, RUN_ID);
}

function writeState(repo, codeReview, status = 'awaiting_review') {
  const statePath = path.join(repo, '.sdw', 'state', `${RUN_ID}.state.json`);
  // CR-001: production runs always carry a verifiable baseCommit; fixtures
  // mirror that so a missing/invalid base fails closed on probes instead.
  const baseCommit = execSync('git rev-parse HEAD', { cwd: repo, encoding: 'utf8' }).trim();
  const state = {
    runId: RUN_ID,
    baseCommit,
    specSlug: SPEC_SLUG,
    specPath: `.sdw/specs/${SPEC_SLUG}.md`,
    status: 'paused',
    steps: {
      7: {
        name: 'code_review',
        status,
        output: { codeReview }
      }
    }
  };
  fs.writeFileSync(statePath, JSON.stringify(state, null, 2), 'utf8');
  return statePath;
}

function readState(repo) {
  return JSON.parse(fs.readFileSync(path.join(repo, '.sdw', 'state', `${RUN_ID}.state.json`), 'utf8'));
}

function blockingReport() {
  return {
    passed: false,
    blockingCount: 1,
    findings: [{
      id: 'CR-001',
      defectClass: 'wrong-export',
      file: 'src/alpha.cjs',
      line: 1,
      evidence: 'alpha exports the wrong value',
      otherLocations: [],
      severity: 'warning'
    }],
    summary: 'one blocking finding'
  };
}

function passingReport() {
  return { passed: true, blockingCount: 0, findings: [], summary: 'clean' };
}

test('AC3: first-attempt review paths keep unsuffixed filenames byte-for-byte', () => {
  const root = '/tmp/sdw-00220-ac3';
  const attempt1 = reviewEvaluator.resolveReviewPaths({
    slug: SPEC_SLUG, runId: RUN_ID, targetRoot: root, iteration: 5
  });
  assert.equal(attempt1.attempt, 1);
  assert.ok(attempt1.reportFileAbs.endsWith('step-7-review-round-5.report.json'));
  assert.ok(attempt1.promptFileAbs.endsWith('step-7-review-round-5.prompt.md'));
  assert.ok(attempt1.fixPromptFileAbs.endsWith('step-7-fix-round-5.prompt.md'));
  assert.ok(attempt1.fixEvidenceFileAbs.endsWith('step-7-fix-round-5.evidence.json'));
  assert.ok(!attempt1.reportFileRel.includes('-attempt-'));

  const explicit1 = reviewEvaluator.resolveReviewPaths({
    slug: SPEC_SLUG, runId: RUN_ID, targetRoot: root, iteration: 5, attempt: 1
  });
  assert.deepEqual(
    [explicit1.promptFileAbs, explicit1.reportFileAbs, explicit1.fixPromptFileAbs, explicit1.fixEvidenceFileAbs],
    [attempt1.promptFileAbs, attempt1.reportFileAbs, attempt1.fixPromptFileAbs, attempt1.fixEvidenceFileAbs],
    'attempt 1 (explicit or default) must return the existing names exactly'
  );

  const envelope = reviewEvaluator.buildReviewerEnvelope({
    slug: SPEC_SLUG, runId: RUN_ID, targetRoot: root, iteration: 5, skillsRoot: 'skills',
    reviewConfig: { mode: 'subagent', maxIterations: 5 }
  });
  assert.equal(envelope.attempt, 1);
  assert.ok(envelope.reportFile.endsWith('step-7-review-round-5.report.json'));
  assert.ok(envelope.submitCommand.includes('step-7-review-round-5.report.json'));
});

test('AC3: first submit records one entry with round/attempt/report/reportFile', (t) => {
  const repo = setupRepo(t);
  writeState(repo, { mode: 'subagent', round: 1, attempt: 1, maxIterations: 5, status: 'awaiting_review', rounds: [] });
  const reportPath = path.join(repo, '.sdw', 'state', 'review-report.json');
  fs.writeFileSync(reportPath, JSON.stringify(passingReport()), 'utf8');

  const { result: code, output } = captureConsole(() => sdwRun.cmdReviewSubmit({ root: repo, runId: RUN_ID, reportPath }));
  assert.equal(code, 0, `first submit must succeed:\n${output}`);

  const saved = readState(repo);
  const rounds = saved.steps[7].output.codeReview.rounds;
  assert.equal(rounds.length, 1);
  assert.equal(rounds[0].round, 1);
  assert.equal(rounds[0].attempt, 1);
  assert.equal(rounds[0].report.passed, true);
  assert.equal(rounds[0].report.blockingCount, 0);
  assert.equal(rounds[0].reportFile, '.sdw/state/review-report.json');

  // Spec 00511 AC1/AC3/INV1: fixture state has no steps[7].startedAt
  // (legacy shape); a passing submit completes Step 7 and backfills
  // startedAt with a UTC ISO timestamp <= completedAt.
  assert.match(saved.steps[7].startedAt || '', /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/, 'AC1/AC3: startedAt must be a UTC ISO-8601 timestamp');
  assert.match(saved.steps[7].completedAt || '', /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/, 'AC3: completedAt must be a UTC ISO-8601 timestamp');
  assert.equal(Number.isNaN(Date.parse(saved.steps[7].startedAt)), false, 'AC1: startedAt must parse as a date');
  assert.equal(Number.isNaN(Date.parse(saved.steps[7].completedAt)), false, 'AC3: completedAt must parse as a date');
  assert.ok(Date.parse(saved.steps[7].completedAt) >= Date.parse(saved.steps[7].startedAt), 'INV3: completedAt must be >= startedAt');
});

test('AC1: same-round redispatch allocates attempt-2 paths and preserves the original report bytes', (t) => {
  const repo = setupRepo(t);
  const dir = reviewDir(repo);
  fs.mkdirSync(dir, { recursive: true });
  const originalReport = `${JSON.stringify(blockingReport(), null, 2)}\n`;
  const originalPath = path.join(dir, 'step-7-review-round-5.report.json');
  fs.writeFileSync(originalPath, originalReport, 'utf8');
  const codeReviewState = {
    round: 5,
    rounds: [{
      round: 5,
      attempt: 1,
      report: blockingReport(),
      reportFile: `${SPEC_SLUG}/${RUN_ID}/step-7-review-round-5.report.json`
    }]
  };

  const attempt = sdwRun.nextReviewAttempt({
    slug: SPEC_SLUG, runId: RUN_ID, targetRoot: repo,
    stateDir: '.sdw/state', iteration: 5, codeReviewState
  });
  assert.equal(attempt, 2, 'a recorded round-5 entry must allocate the next attempt');

  const paths = reviewEvaluator.resolveReviewPaths({
    slug: SPEC_SLUG, runId: RUN_ID, targetRoot: repo, iteration: 5, attempt
  });
  assert.ok(paths.reportFileAbs.endsWith('step-7-review-round-5-attempt-2.report.json'));
  assert.ok(paths.promptFileAbs.endsWith('step-7-review-round-5-attempt-2.prompt.md'));
  assert.ok(paths.fixEvidenceFileAbs.endsWith('step-7-fix-round-5-attempt-2.evidence.json'));
  assert.notEqual(paths.reportFileAbs, originalPath);

  const envelope = reviewEvaluator.buildReviewerEnvelope({
    slug: SPEC_SLUG, runId: RUN_ID, targetRoot: repo, iteration: 5, attempt, skillsRoot: 'skills',
    reviewConfig: { mode: 'subagent', maxIterations: 5 }
  });
  assert.equal(envelope.attempt, 2);
  assert.ok(envelope.reportFile.includes('step-7-review-round-5-attempt-2.report.json'));
  assert.ok(envelope.submitCommand.includes('step-7-review-round-5-attempt-2.report.json'));

  const fixer = reviewEvaluator.buildFixerEnvelope({
    slug: SPEC_SLUG, runId: RUN_ID, targetRoot: repo, iteration: 5, attempt, skillsRoot: 'skills',
    findings: blockingReport().findings
  });
  assert.equal(fixer.attempt, 2);
  assert.ok(fixer.evidenceFile.includes('step-7-fix-round-5-attempt-2.evidence.json'));

  assert.equal(sha256(fs.readFileSync(originalPath, 'utf8')), sha256(originalReport),
    'the original attempt-1 report bytes must be untouched');
});

test('AC1: an existing report file without a state entry also forces attempt 2', (t) => {
  const repo = setupRepo(t);
  const dir = reviewDir(repo);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'step-7-review-round-3.report.json'), '{"passed":true}\n', 'utf8');

  const attempt = sdwRun.nextReviewAttempt({
    slug: SPEC_SLUG, runId: RUN_ID, targetRoot: repo,
    stateDir: '.sdw/state', iteration: 3, codeReviewState: { round: 3, rounds: [] }
  });
  assert.equal(attempt, 2);

  const fresh = sdwRun.nextReviewAttempt({
    slug: SPEC_SLUG, runId: RUN_ID, targetRoot: repo,
    stateDir: '.sdw/state', iteration: 4, codeReviewState: { round: 4, rounds: [] }
  });
  assert.equal(fresh, 1, 'a round with no entry and no report file stays at attempt 1');
});

test('AC2: duplicate review submit for a recorded round is refused without state or file mutation', (t) => {
  const repo = setupRepo(t);
  const dir = reviewDir(repo);
  fs.mkdirSync(dir, { recursive: true });
  const existingBytes = `${JSON.stringify(blockingReport(), null, 2)}\n`;
  const existingPath = path.join(dir, 'step-7-review-round-2.report.json');
  fs.writeFileSync(existingPath, existingBytes, 'utf8');

  const statePath = writeState(repo, {
    mode: 'subagent',
    round: 2,
    attempt: 1,
    maxIterations: 5,
    status: 'awaiting_review',
    rounds: [
      { round: 1, attempt: 1, report: blockingReport(), reportFile: `${SPEC_SLUG}/${RUN_ID}/step-7-review-round-1.report.json` },
      { round: 2, attempt: 1, report: blockingReport(), reportFile: `${SPEC_SLUG}/${RUN_ID}/step-7-review-round-2.report.json` }
    ]
  });
  const stateBytesBefore = fs.readFileSync(statePath, 'utf8');

  const duplicatePath = path.join(dir, 'step-7-review-round-2-attempt-2.report.json');
  const duplicateBytes = `${JSON.stringify(passingReport(), null, 2)}\n`;
  fs.writeFileSync(duplicatePath, duplicateBytes, 'utf8');

  const { result: code, output } = captureConsole(() => sdwRun.cmdReviewSubmit({
    root: repo, runId: RUN_ID, reportPath: duplicatePath
  }));
  assert.equal(code, 1, 'duplicate submission must exit non-zero');
  assert.match(output, /round 2 is already recorded/, 'error must name the duplicate round');
  assert.match(output, /step-7-review-round-2\.report\.json/, 'error must name the existing report path');

  assert.equal(fs.readFileSync(statePath, 'utf8'), stateBytesBefore, 'run state bytes must be unchanged');
  const saved = readState(repo);
  assert.equal(saved.steps[7].output.codeReview.rounds.length, 2, 'no second entry may be appended');
  assert.equal(fs.readFileSync(existingPath, 'utf8'), existingBytes, 'existing report file must be unchanged');
  assert.equal(fs.readFileSync(duplicatePath, 'utf8'), duplicateBytes, 'submitted report file must be unchanged');

  // Raised-ceiling recovery: resume --review-max-iterations allocates the
  // next attempt at the same round (state attempt = report attempt, ceiling
  // now above the round). That attempt is a legitimate new submission, not
  // a duplicate; resubmitting it again is refused.
  const raisedState = JSON.parse(fs.readFileSync(statePath, 'utf8'));
  raisedState.steps[7].output.codeReview.attempt = 2;
  raisedState.steps[7].output.codeReview.maxIterations = 7;
  fs.writeFileSync(statePath, JSON.stringify(raisedState, null, 2), 'utf8');
  const retry = captureConsole(() => sdwRun.cmdReviewSubmit({
    root: repo, runId: RUN_ID, reportPath: duplicatePath
  }));
  assert.equal(retry.result, 0, `raised-ceiling attempt-2 submit must be accepted:\n${retry.output}`);
  const afterRetry = readState(repo);
  assert.equal(afterRetry.steps[7].output.codeReview.rounds.length, 3, 'attempt-2 entry is appended, attempt-1 entry preserved');
  assert.equal(afterRetry.steps[7].output.codeReview.rounds[2].attempt, 2, 'attempt-2 entry records its attempt');
  const again = captureConsole(() => sdwRun.cmdReviewSubmit({
    root: repo, runId: RUN_ID, reportPath: duplicatePath
  }));
  assert.equal(again.result, 1, 'resubmitting the recorded attempt-2 report must be refused');
});

test('AC4: verified fix advances exactly one round and preserves every earlier entry and report file', (t) => {
  const repo = setupRepo(t);
  writeState(repo, { mode: 'subagent', round: 1, attempt: 1, maxIterations: 5, status: 'awaiting_review', rounds: [] });

  const dir = reviewDir(repo);
  fs.mkdirSync(dir, { recursive: true });
  const round1Path = path.join(dir, 'step-7-review-round-1.report.json');
  const round1Bytes = `${JSON.stringify(blockingReport(), null, 2)}\n`;
  fs.writeFileSync(round1Path, round1Bytes, 'utf8');

  const submit1 = captureConsole(() => sdwRun.cmdReviewSubmit({ root: repo, runId: RUN_ID, reportPath: round1Path }));
  assert.equal(submit1.result, 0, `round 1 blocking submit must dispatch the fixer:\n${submit1.output}`);
  let saved = readState(repo);
  assert.equal(saved.steps[7].status, 'awaiting_review_fix');
  assert.equal(saved.steps[7].output.codeReview.rounds.length, 1);

  // Spec 00511 AC1/NS2/INV4: round 1 stamps startedAt; the non-terminal
  // awaiting_review_fix transition must not set completedAt.
  const step7StartedAt = saved.steps[7].startedAt;
  assert.match(step7StartedAt || '', /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/, 'AC1: startedAt must be stamped on round 1');
  assert.equal(Number.isNaN(Date.parse(step7StartedAt)), false, 'AC1: startedAt must parse as a date');
  assert.ok(!saved.steps[7].completedAt, 'NS2/INV4: awaiting_review_fix must leave completedAt unset');

  fs.writeFileSync(path.join(repo, 'src', 'alpha.cjs'), 'module.exports = 2;\n', 'utf8');
  const evidencePath = path.join(dir, 'step-7-fix-round-1.evidence.json');
  fs.writeFileSync(evidencePath, JSON.stringify({
    runId: RUN_ID,
    iteration: 1,
    findingsFixed: ['CR-001'],
    modifiedFiles: ['src/alpha.cjs'],
    verification: { passed: true, commands: ['node -e "process.exit(0)"'] },
    summary: 'fixed alpha'
  }, null, 2), 'utf8');

  const fix = captureConsole(() => sdwRun.cmdReviewFixFinish({ root: repo, runId: RUN_ID, evidencePath }));
  assert.equal(fix.result, 0, `fix-finish must advance after a verified fix:\n${fix.output}`);
  saved = readState(repo);
  assert.equal(saved.steps[7].output.codeReview.round, 2, 'round must advance exactly once (1 -> 2)');
  assert.equal(saved.steps[7].output.codeReview.rounds.length, 1, 'fix-finish must not record a round entry itself');
  assert.equal(saved.steps[7].output.envelope.iteration, 2);
  assert.equal(saved.steps[7].output.envelope.attempt, 1);
  // Spec 00511 AC2/NS1: advancing to round 2 preserves the original
  // startedAt and still leaves completedAt unset.
  assert.equal(saved.steps[7].startedAt, step7StartedAt, 'AC2/NS1: startedAt must be preserved across fix/re-review rounds');
  assert.ok(!saved.steps[7].completedAt, 'NS2/INV4: awaiting_review round 2 must leave completedAt unset');
  assert.ok(fs.existsSync(path.join(dir, 'step-7-review-round-2.prompt.md')), 'round 2 prompt must be written unsuffixed');

  const round2Path = path.join(dir, 'step-7-review-round-2.report.json');
  // Round 2 diff vs the baseline baseCommit touches src/alpha.cjs, so the
  // passed report must carry a passing probe (00504 AC2/CR-001).
  const round2Bytes = `${JSON.stringify({
    ...passingReport(),
    probes: [{ hypothesis: 'alpha exports the fixed value', command: 'node -e "process.exit(0)"', outcome: 'pass' }]
  }, null, 2)}\n`;
  fs.writeFileSync(round2Path, round2Bytes, 'utf8');
  const submit2 = captureConsole(() => sdwRun.cmdReviewSubmit({ root: repo, runId: RUN_ID, reportPath: round2Path }));
  assert.equal(submit2.result, 0, `round 2 passing submit must complete Step 7:\n${submit2.output}`);

  saved = readState(repo);
  const rounds = saved.steps[7].output.codeReview.rounds;
  assert.deepEqual(rounds.map((r) => r.round), [1, 2], 'exactly one entry per round, in order');
  assert.deepEqual(rounds.map((r) => r.attempt), [1, 1]);
  assert.equal(saved.steps[7].status, 'completed');
  // Spec 00511 AC2/AC3/INV3: completion preserves the original startedAt
  // and stamps completedAt >= startedAt.
  assert.equal(saved.steps[7].startedAt, step7StartedAt, 'AC2: startedAt must survive completion unchanged');
  assert.match(saved.steps[7].completedAt || '', /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/, 'AC3: completedAt must be a UTC ISO-8601 timestamp');
  assert.equal(Number.isNaN(Date.parse(saved.steps[7].completedAt)), false, 'AC3: completedAt must parse as a date');
  assert.ok(Date.parse(saved.steps[7].completedAt) >= Date.parse(saved.steps[7].startedAt), 'INV3: completedAt must be >= startedAt');
  assert.equal(fs.readFileSync(round1Path, 'utf8'), round1Bytes, 'round 1 report bytes preserved');
  assert.equal(fs.readFileSync(round2Path, 'utf8'), round2Bytes, 'round 2 report bytes preserved');
});

test('AC5: downstream latest-round consumers read the final entry with legacy duplicates intact', async (t) => {
  const repo = setupRepo(t);
  // Legacy corrupted shape from issue #351: duplicate round-5 entries
  // pointing at one file. Consumers must keep reading the last entry.
  const state = {
    runId: RUN_ID,
    steps: {
      7: {
        name: 'code_review',
        status: 'completed',
        output: {
          passed: false,
          codeReview: {
            round: 6,
            rounds: [
              { round: 5, report: blockingReport(), reportFile: `${SPEC_SLUG}/${RUN_ID}/step-7-review-round-5.report.json` },
              { round: 5, report: passingReport(), reportFile: `${SPEC_SLUG}/${RUN_ID}/step-7-review-round-5.report.json` },
              { round: 6, attempt: 1, report: passingReport(), reportFile: `${SPEC_SLUG}/${RUN_ID}/step-7-review-round-6.report.json` }
            ]
          }
        }
      }
    }
  };

  const rounds = state.steps[7].output.codeReview.rounds;
  const last = rounds[rounds.length - 1];
  assert.equal(last.round, 6, 'latest-round readers (sandbox.cjs) take the last array entry');
  assert.equal(last.report.passed, true);
  assert.equal(last.report.blockingCount, 0);

  const signals = retro.collectSignals(state, { missingArtifacts: [] });
  assert.equal(signals.retries.reviewRounds, 3, 'retro counts every recorded round entry');
  assert.equal(signals.retries.reviewIterations, 1, 'retro counts blocking rounds across history');
  assert.equal(signals.reviewFindings.total, 1, 'retro aggregates findings from all entries');

  // Spec 00504 AC1-AC3 / NS1-NS3 / INV1-INV2: Step 7 adversarial runtime probes.
  // Kept as subtests of this existing block to stay within the spec 00434 corpus ceiling.
  const validPassProbe = {
    hypothesis: 'Scalar JSON input is rejected without crashing',
    command: 'node -e "process.exit(0)"',
    outcome: 'pass'
  };
  const validFailProbe = {
    hypothesis: 'Empty probes array is rejected on code diff',
    command: 'node -e "process.exit(1)"',
    outcome: 'fail'
  };
  const writeStateWithBase = (targetRepo, codeReview, baseCommit) => {
    const statePath = writeState(targetRepo, codeReview);
    if (baseCommit) {
      const parsed = JSON.parse(fs.readFileSync(statePath, 'utf8'));
      parsed.baseCommit = baseCommit;
      fs.writeFileSync(statePath, JSON.stringify(parsed, null, 2), 'utf8');
    }
    return statePath;
  };
  const gitHead = (targetRepo) => execSync('git rev-parse HEAD', { cwd: targetRepo, encoding: 'utf8' }).trim();
  const nonStateStatus = (targetRepo) => execSync('git status --porcelain', { cwd: targetRepo, encoding: 'utf8' })
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.includes('.sdw/state/'));

  await t.test('00504 AC1/INV1: buildReviewerPrompt instructs read-only or disposable /tmp adversarial probes recorded in probes[]', () => {
    const prompt = reviewEvaluator.buildReviewerPrompt({
      slug: SPEC_SLUG,
      runId: RUN_ID,
      skillsRoot: 'skills',
      diff: { files: ['skills/sdw-run/scripts/sdw_run.cjs'], bytes: 12, text: '+module.exports = 1;' },
      touchedFiles: ['skills/sdw-run/scripts/sdw_run.cjs'],
      acs: [{ id: 'AC1', text: 'fixture' }],
      iteration: 1
    });

    assert.match(prompt, /adversarial/i, 'prompt must instruct adversarial runtime probing');
    assert.match(prompt, /probe/i, 'prompt must reference runtime probes');
    assert.match(prompt, /\/tmp\b/, 'prompt must require disposable /tmp isolation for write probes');
    assert.match(prompt, /clean(?:ed|up|\s+up)/i, 'prompt must require cleanup of disposable /tmp artifacts on exit');
    assert.match(prompt, /strictly forbidden from modifying|zero file mutations|without mutating/i, 'INV1: prompt must forbid mutating the workspace');
    assert.match(prompt, /mutating git commands|git commit/i, 'INV1: prompt must forbid mutating git history');
    assert.match(prompt, /boundary|degenerate/i, 'prompt must cover boundary/degenerate inputs');
    assert.match(prompt, /container|environment|symlink/i, 'prompt must cover container/environment bypasses');
    assert.match(prompt, /production caller|caller wiring|entry point/i, 'prompt must cover production caller wiring');
    assert.match(prompt, /"probes"\s*:/, 'output contract must include probes array');
    assert.match(prompt, /"hypothesis"/, 'output contract must specify probe hypothesis');
    assert.match(prompt, /"command"/, 'output contract must specify probe command');
    assert.match(prompt, /"outcome"/, 'output contract must specify probe outcome');
  });

  await t.test('00504 AC2/NS2: validateReviewReport enforces probes[] for executable code extensions and rejects outcome "fail" on passed reports', () => {
    const codeExtensions = [
      'skills/sdw-run/scripts/sdw_run.cjs',
      'src/helper.js',
      'src/module.mjs',
      'src/types.ts',
      'scripts/check.sh'
    ];

    for (const file of codeExtensions) {
      const missingRes = reviewEvaluator.validateReviewReport(passingReport(), { touchedFiles: [file] });
      assert.equal(missingRes.valid, false, `missing probes must be rejected for ${file}`);
      assert.equal(missingRes.data, null, `invalid report for ${file} must return data: null`);
      assert.ok(missingRes.errors.some((e) => /probes/i.test(e)), `error for ${file} must name probes: ${missingRes.errors.join('; ')}`);

      const emptyRes = reviewEvaluator.validateReviewReport({ ...passingReport(), probes: [] }, { touchedFiles: [file] });
      assert.equal(emptyRes.valid, false, `empty probes[] must be rejected for ${file}`);
      assert.equal(emptyRes.data, null);
      assert.ok(emptyRes.errors.some((e) => /probes/i.test(e)), `error for empty probes on ${file} must name probes: ${emptyRes.errors.join('; ')}`);

      const passRes = reviewEvaluator.validateReviewReport({ ...passingReport(), probes: [validPassProbe] }, { touchedFiles: [file] });
      assert.equal(passRes.valid, true, `passing probe must validate for ${file}: ${passRes.errors.join('; ')}`);
      assert.deepEqual(passRes.data.probes, [validPassProbe]);
    }

    // NS2: passed: true with outcome: "fail" must be rejected even with findings: [] and blockingCount: 0.
    for (const opts of [
      { touchedFiles: ['skills/sdw-run/scripts/sdw_run.cjs'] },
      { touchedFiles: ['README.md'] },
      { risks: [] }
    ]) {
      const failRes = reviewEvaluator.validateReviewReport({ ...passingReport(), probes: [validFailProbe] }, opts);
      assert.equal(failRes.valid, false, `passed report with failed probe must fail for ${JSON.stringify(opts)}`);
      assert.equal(failRes.data, null);
      assert.ok(failRes.errors.some((e) => /probe/i.test(e) && /fail/i.test(e)),
        `error must identify failed probe: ${failRes.errors.join('; ')}`);
    }

    // Failed probe on a failing report (blockingCount > 0) stays valid so it can route to fixer.
    const blockingWithFailProbe = reviewEvaluator.validateReviewReport(
      { ...blockingReport(), probes: [validFailProbe] },
      { touchedFiles: ['skills/sdw-run/scripts/sdw_run.cjs'] }
    );
    assert.equal(blockingWithFailProbe.valid, true, `blocking report with failed probe must remain valid: ${blockingWithFailProbe.errors.join('; ')}`);
    assert.deepEqual(blockingWithFailProbe.data.probes, [validFailProbe]);
  });

  await t.test('00504 AC3/NS3/INV2: docs-only diffs exempt missing probes while malformed probes[] fail regardless of touchedFiles', () => {
    const docFiles = ['README.md', 'docs/index.html', '.sdw/config.json'];
    for (const docOpts of [
      { touchedFiles: docFiles },
      { touchedFiles: ['README.md'] },
      { touchedFiles: ['docs/index.html'] },
      { touchedFiles: ['.sdw/config.json'] },
      { risks: [] }
    ]) {
      const omitted = reviewEvaluator.validateReviewReport(passingReport(), docOpts);
      assert.equal(omitted.valid, true, `missing probes must be allowed for ${JSON.stringify(docOpts)}: ${omitted.errors.join('; ')}`);

      const empty = reviewEvaluator.validateReviewReport({ ...passingReport(), probes: [] }, docOpts);
      assert.equal(empty.valid, true, `empty probes[] must be allowed for ${JSON.stringify(docOpts)}: ${empty.errors.join('; ')}`);
    }

    const malformedCases = [
      ['object instead of array', {}],
      ['scalar string', 'pass'],
      ['scalar number', 42],
      ['scalar boolean', true],
      ['string entry', ['not-an-object']],
      ['null entry', [null]],
      ['missing hypothesis', [{ command: 'node -e "1"', outcome: 'pass' }]],
      ['whitespace hypothesis', [{ hypothesis: '   ', command: 'node -e "1"', outcome: 'pass' }]],
      ['missing command', [{ hypothesis: 'h', outcome: 'pass' }]],
      ['whitespace command', [{ hypothesis: 'h', command: '   ', outcome: 'pass' }]],
      ['missing outcome', [{ hypothesis: 'h', command: 'node -e "1"' }]],
      ['invalid outcome', [{ hypothesis: 'h', command: 'node -e "1"', outcome: 'skipped' }]]
    ];

    for (const opts of [
      { touchedFiles: ['skills/sdw-run/scripts/sdw_run.cjs'] },
      { touchedFiles: ['README.md'] },
      { risks: [] }
    ]) {
      for (const [label, badProbes] of malformedCases) {
        const res = reviewEvaluator.validateReviewReport({ ...passingReport(), probes: badProbes }, opts);
        assert.equal(res.valid, false, `malformed probes (${label}) must fail for ${JSON.stringify(opts)}`);
        assert.equal(res.data, null, `malformed probes (${label}) must return data: null`);
        assert.ok(res.errors.some((e) => /probes/i.test(e)),
          `malformed probes (${label}) error must name probes: ${res.errors.join('; ')}`);
      }
    }
  });

  await t.test('00504 AC2/NS1/INV1/INV2: production cmdReviewSubmit enforces probes[] on committed code diff and allows docs-only diff', (subt) => {
    // 1. Committed change to skills/sdw-run/scripts/sdw_run.cjs (clean working tree vs state.baseCommit).
    const codeRepo = setupRepo(subt);
    const codeBase = gitHead(codeRepo);
    const targetScriptRel = 'skills/sdw-run/scripts/sdw_run.cjs';
    const targetScriptAbs = path.join(codeRepo, targetScriptRel);
    fs.mkdirSync(path.dirname(targetScriptAbs), { recursive: true });
    fs.writeFileSync(targetScriptAbs, '// fixture sdw_run change\n', 'utf8');
    execSync(`git add "${targetScriptRel}"`, { cwd: codeRepo, stdio: 'ignore' });
    execSync('git commit -qm "touch sdw_run.cjs"', { cwd: codeRepo, stdio: 'ignore' });
    const headBefore = gitHead(codeRepo);
    const statusBefore = nonStateStatus(codeRepo);

    const statePath = writeStateWithBase(codeRepo, { mode: 'subagent', round: 1, attempt: 1, maxIterations: 5, status: 'awaiting_review', rounds: [] }, codeBase);
    const stateBefore = fs.readFileSync(statePath, 'utf8');

    const reportPath = path.join(codeRepo, '.sdw', 'state', 'probe-check.report.json');
    for (const [label, report] of [
      ['omitted probes', passingReport()],
      ['empty probes[]', { ...passingReport(), probes: [] }],
      ['failed probe', { ...passingReport(), probes: [validFailProbe] }]
    ]) {
      fs.writeFileSync(reportPath, JSON.stringify(report), 'utf8');
      const res = captureConsole(() => sdwRun.cmdReviewSubmit({ root: codeRepo, runId: RUN_ID, reportPath }));
      assert.equal(res.result, 1, `NS1/NS2: ${label} must fail cmdReviewSubmit on code diff:\n${res.output}`);
      assert.match(res.output, /probes/i, `NS1/NS2: ${label} error must name probes:\n${res.output}`);
      assert.equal(fs.readFileSync(statePath, 'utf8'), stateBefore, `rejected ${label} must not mutate run state`);
      assert.equal(gitHead(codeRepo), headBefore, 'INV1: rejected submit must not mutate git HEAD');
      assert.deepEqual(nonStateStatus(codeRepo), statusBefore, 'INV1: rejected submit must not mutate workspace');
    }

    // Valid blocking report with failed probe routes to fixer; after fix & round 2, empty probes[] still fails, passing probe succeeds.
    const dir = reviewDir(codeRepo);
    fs.mkdirSync(dir, { recursive: true });
    const round1Path = path.join(dir, 'step-7-review-round-1.report.json');
    fs.writeFileSync(round1Path, JSON.stringify({
      ...blockingReport(),
      findings: [{ ...blockingReport().findings[0], file: targetScriptRel }],
      probes: [validFailProbe]
    }), 'utf8');
    const r1 = captureConsole(() => sdwRun.cmdReviewSubmit({ root: codeRepo, runId: RUN_ID, reportPath: round1Path }));
    assert.equal(r1.result, 0, `round 1 blocking report with failed probe must route to fixer:\n${r1.output}`);
    assert.equal(readState(codeRepo).steps[7].status, 'awaiting_review_fix');

    fs.writeFileSync(targetScriptAbs, '// fixture sdw_run fixed\n', 'utf8');
    const evidencePath = path.join(dir, 'step-7-fix-round-1.evidence.json');
    fs.writeFileSync(evidencePath, JSON.stringify({
      runId: RUN_ID,
      iteration: 1,
      findingsFixed: ['CR-001'],
      modifiedFiles: [targetScriptRel],
      verification: { passed: true, commands: ['node -e "process.exit(0)"'] },
      summary: 'fixed sdw_run fixture'
    }), 'utf8');
    const fix = captureConsole(() => sdwRun.cmdReviewFixFinish({ root: codeRepo, runId: RUN_ID, evidencePath }));
    assert.equal(fix.result, 0, `fix-finish must advance to round 2:\n${fix.output}`);

    const round2Path = path.join(dir, 'step-7-review-round-2.report.json');
    fs.writeFileSync(round2Path, JSON.stringify({ ...passingReport(), probes: [] }), 'utf8');
    const r2Bad = captureConsole(() => sdwRun.cmdReviewSubmit({ root: codeRepo, runId: RUN_ID, reportPath: round2Path }));
    assert.equal(r2Bad.result, 1, `round 2 passing report with empty probes[] must fail:\n${r2Bad.output}`);
    assert.match(r2Bad.output, /probes/i);
    assert.equal(readState(codeRepo).steps[7].output.codeReview.rounds.length, 1, 'rejected round 2 must not record a round entry');

    fs.writeFileSync(round2Path, JSON.stringify({ ...passingReport(), probes: [validPassProbe] }), 'utf8');
    const r2Good = captureConsole(() => sdwRun.cmdReviewSubmit({ root: codeRepo, runId: RUN_ID, reportPath: round2Path }));
    assert.equal(r2Good.result, 0, `round 2 passing report with passing probe must succeed:\n${r2Good.output}`);
    const saved = readState(codeRepo);
    assert.equal(saved.steps[7].status, 'completed');
    assert.equal(saved.steps[7].output.codeReview.rounds.length, 2);
    assert.deepEqual(saved.steps[7].output.codeReview.rounds[1].report.probes, [validPassProbe]);

    // 2. Docs-only committed diff allows passed: true without probes via production cmdReviewSubmit.
    const docsRepo = setupRepo(subt);
    const docsBase = gitHead(docsRepo);
    fs.writeFileSync(path.join(docsRepo, 'README.md'), '# docs only update\n', 'utf8');
    fs.writeFileSync(path.join(docsRepo, 'notes.html'), '<p>docs</p>\n', 'utf8');
    fs.writeFileSync(path.join(docsRepo, 'meta.json'), '{"ok":true}\n', 'utf8');
    execSync('git add README.md notes.html meta.json', { cwd: docsRepo, stdio: 'ignore' });
    execSync('git commit -qm "docs only"', { cwd: docsRepo, stdio: 'ignore' });
    writeStateWithBase(docsRepo, { mode: 'subagent', round: 1, attempt: 1, maxIterations: 5, status: 'awaiting_review', rounds: [] }, docsBase);

    const docsReportPath = path.join(docsRepo, '.sdw', 'state', 'docs-only.report.json');
    fs.writeFileSync(docsReportPath, JSON.stringify(passingReport()), 'utf8');
    const docsRes = captureConsole(() => sdwRun.cmdReviewSubmit({ root: docsRepo, runId: RUN_ID, reportPath: docsReportPath }));
    assert.equal(docsRes.result, 0, `AC3: docs-only diff must pass without probes:\n${docsRes.output}`);
    assert.equal(readState(docsRepo).steps[7].status, 'completed');
  });

  await t.test('00504 AC4/INV3: sdw-config check resolves opencode-agy reviewer to muse-ember-1.1 max while preserving other roles and profiles', () => {
    const repoRoot = path.resolve(__dirname, '..');
    const configPath = path.join(repoRoot, '.sdw', 'config.json');
    const rawConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    const configScript = path.join(repoRoot, 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');

    // Validate the repository config without depending on host SCM credentials:
    // copy the config into a temp project with scmProvider "none" so the check
    // stays deterministic in CI where the SCM CLI is unauthenticated (mirrors
    // 00224/00377).
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00504-config-'));
    let res;
    try {
      const tmpSdw = path.join(tmpRoot, '.sdw');
      fs.mkdirSync(path.join(tmpSdw, 'specs'), { recursive: true });
      fs.copyFileSync(
        path.join(repoRoot, '.sdw', 'config.schema.json'),
        path.join(tmpSdw, 'config.schema.json')
      );
      fs.copyFileSync(
        path.join(repoRoot, '.sdw', 'directory-structure.md'),
        path.join(tmpSdw, 'directory-structure.md')
      );
      const configForCheck = JSON.parse(JSON.stringify(rawConfig));
      configForCheck.scmProvider = 'none';
      fs.writeFileSync(path.join(tmpSdw, 'config.json'), JSON.stringify(configForCheck, null, 2), 'utf8');

      res = spawnSync(process.execPath, [
        configScript,
        'check',
        '--root',
        tmpRoot,
        '--skills-root',
        path.join(repoRoot, 'skills'),
        '--json'
      ], {
        cwd: repoRoot,
        encoding: 'utf8'
      });
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
    assert.equal(res.status, 0, `sdw-config check must exit 0:\nstdout: ${res.stdout}\nstderr: ${res.stderr}`);

    const parsed = JSON.parse(res.stdout);
    assert.equal(parsed.valid, true, 'sdw-config check report must be valid');
    assert.equal(parsed.activeProfile, 'opencode-agy', 'activeProfile must be opencode-agy');

    assert.equal(parsed.llmConfig.reviewer.agent, 'opencode', 'AC4: reviewer agent must be opencode');
    assert.equal(parsed.llmConfig.reviewer.model, 'opencode-go/muse-ember-1.1', 'AC4: reviewer model must be opencode-go/muse-ember-1.1');
    assert.equal(parsed.llmConfig.reviewer.effort, 'max', 'AC4: reviewer effort must be max');

    const schemaCheck = parsed.checks.find((c) => c.name === 'config_schema_validation');
    assert.ok(schemaCheck && schemaCheck.passed === true, 'INV3: config_schema_validation must pass');
    const modelsCheck = parsed.checks.find((c) => c.id === 'llm_models_canonical');
    assert.ok(modelsCheck && modelsCheck.passed === true, 'INV3: llm_models_canonical must pass against availableModels');
    const harnessCheck = parsed.checks.find((c) => c.id === 'llm_profile_harness');
    assert.ok(harnessCheck && harnessCheck.passed === true, 'INV3: llm_profile_harness must pass');
    const resolvedReviewer = harnessCheck.resolvedRoles.find((r) => r.role === 'reviewer');
    assert.deepEqual(
      resolvedReviewer && { agent: resolvedReviewer.agent, model: resolvedReviewer.model, effort: resolvedReviewer.effort },
      { agent: 'opencode', model: 'opencode-go/muse-ember-1.1', effort: 'max' },
      'AC4: llm_profile_harness resolvedRoles.reviewer must match opencode / opencode-go/muse-ember-1.1 / max'
    );

    assert.equal(rawConfig.activeProfile, 'opencode-agy');
    assert.deepEqual(rawConfig.profiles['opencode-agy'].reviewer, {
      model: 'opencode-go/muse-ember-1.1',
      effort: 'max',
      agent: 'opencode'
    }, 'AC4: profiles.opencode-agy.reviewer must be updated to muse-ember-1.1 max');
    assert.ok(rawConfig.availableModels.includes('opencode-go/muse-ember-1.1'), 'INV3: model must exist in availableModels');
    assert.ok(
      rawConfig.harness.effortVariants['opencode-go/muse-ember-1.1'].includes('max'),
      'INV3: effort "max" must be listed in effortVariants for opencode-go/muse-ember-1.1'
    );

    // INV3: preserve every other role in profiles.opencode-agy (except the
    // deliberately updated reviewer and the maintainer-approved fixer from
    // chore commit ae9c6ab4) and every other profile entry.
    assert.deepEqual(Object.keys(rawConfig.profiles), [
      'default',
      'opencode',
      'opencode-agy',
      'opencode-cheaper',
      'opencode-max',
      'antigravity'
    ], 'INV3: all profiles must be preserved');
    assert.deepEqual(rawConfig.profiles['opencode-agy'].implement, { model: 'opencode-go/muse-ember-1.1', effort: 'max', agent: 'opencode' });
    assert.deepEqual(rawConfig.profiles['opencode-agy'].test, { model: 'gemini-helium-high', effort: 'high', agent: 'antigravity' });
    assert.deepEqual(rawConfig.profiles['opencode-agy'].judge, { model: 'opencode-go/deepseek-v4.1-flash', effort: 'default', agent: 'opencode' }, 'maintainer decision: profiles.opencode-agy.judge effort set to default (609e9ad3)');
    assert.deepEqual(rawConfig.profiles['opencode-agy'].fixer, { model: 'gemini-helium-xhigh', effort: 'xhigh', agent: 'antigravity' }, 'CR-001 maintainer decision: profiles.opencode-agy.fixer stays at gemini-helium-xhigh xhigh antigravity (ae9c6ab4)');
    assert.ok(rawConfig.availableModels.includes('gemini-helium-xhigh'), 'CR-001: fixer model must exist in availableModels');
    assert.deepEqual(
      { agent: parsed.llmConfig.fixer.agent, model: parsed.llmConfig.fixer.model, effort: parsed.llmConfig.fixer.effort },
      { agent: 'antigravity', model: 'gemini-helium-xhigh', effort: 'xhigh' },
      'CR-001: sdw-config check llmConfig.fixer must resolve to antigravity / gemini-helium-xhigh / xhigh'
    );
    const resolvedFixer = harnessCheck.resolvedRoles.find((r) => r.role === 'fixer');
    assert.deepEqual(
      resolvedFixer && { agent: resolvedFixer.agent, model: resolvedFixer.model, effort: resolvedFixer.effort },
      { agent: 'antigravity', model: 'gemini-helium-xhigh', effort: 'xhigh' },
      'CR-001: llm_profile_harness resolvedRoles.fixer must match antigravity / gemini-helium-xhigh / xhigh'
    );
    assert.deepEqual(rawConfig.profiles['opencode-agy'].ship, { model: 'gemini-helium-medium', effort: 'medium', agent: 'antigravity' });
    assert.deepEqual(rawConfig.profiles['opencode-agy'].retro, { model: 'gemini-helium-medium', effort: 'medium', agent: 'antigravity' });
    assert.deepEqual(rawConfig.profiles['opencode-agy'].refine, { model: 'gemini-helium-medium', effort: 'medium', agent: 'antigravity' });
    assert.equal(rawConfig.profiles.default.reviewer, 'current', 'INV3: default profile reviewer preserved');
    assert.equal(rawConfig.profiles.default.fixer, 'current', 'INV3: default profile fixer preserved');
    assert.equal(rawConfig.profiles.opencode.reviewer.model, 'opencode-go/beam-contributor', 'INV3: opencode profile reviewer preserved');
    assert.equal(rawConfig.profiles.opencode.fixer.model, 'opencode-go/muse-ember-1.1', 'INV3: opencode profile fixer preserved');
  });

  // CR-001 (review round 1): probe enforcement fails closed when
  // baseCommit is missing/unverifiable. Folded in as subtests of this
  // existing block to stay within the spec 00434 corpus ceiling.
  await t.test('00504 CR-001/INV2: invalid or missing baseCommit fails closed on probe-less passed reports', async (subt) => {
    const codeReview = { mode: 'subagent', round: 1, attempt: 1, maxIterations: 5, status: 'awaiting_review', rounds: [] };
    const setupCodeRepo = (tctx) => {
      const repo = setupRepo(tctx);
      const base = gitHead(repo);
      const rel = 'skills/sdw-run/scripts/sdw_run.cjs';
      const abs = path.join(repo, rel);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, '// fixture code change\n', 'utf8');
      execSync(`git add "${rel}"`, { cwd: repo, stdio: 'ignore' });
      execSync('git commit -qm "touch sdw_run.cjs"', { cwd: repo, stdio: 'ignore' });
      return { repo, base, rel };
    };
    const writeCRState = (repo, baseValue) => {
      const statePath = writeState(repo, { ...codeReview, rounds: [] });
      const parsed = JSON.parse(fs.readFileSync(statePath, 'utf8'));
      if (baseValue === undefined) delete parsed.baseCommit;
      else parsed.baseCommit = baseValue;
      fs.writeFileSync(statePath, JSON.stringify(parsed, null, 2), 'utf8');
      return statePath;
    };
    const submitCR = (repo, report) => {
      const reportPath = path.join(repo, '.sdw', 'state', 'cr001.report.json');
      fs.writeFileSync(reportPath, JSON.stringify(report), 'utf8');
      return captureConsole(() => sdwRun.cmdReviewSubmit({ root: repo, runId: RUN_ID, reportPath }));
    };

    for (const [label, baseValue] of [['invalid sha', 'invalid-base-sha-xyz'], ['missing baseCommit', undefined], ['empty baseCommit', '']]) {
      const { repo } = setupCodeRepo(subt);
      const statePath = writeCRState(repo, baseValue);
      const stateBefore = fs.readFileSync(statePath, 'utf8');
      const headBefore = gitHead(repo);
      const res = submitCR(repo, passingReport());
      assert.equal(res.result, 1, `${label}: probe-less passed report must be rejected:\n${res.output}`);
      assert.match(res.output, /probes/i, `${label}: error must name probes:\n${res.output}`);
      assert.equal(fs.readFileSync(statePath, 'utf8'), stateBefore, `${label}: rejected submit must not mutate run state`);
      assert.equal(gitHead(repo), headBefore, `${label}: rejected submit must not mutate HEAD`);
    }

    for (const [label, baseValue] of [['invalid sha', 'invalid-base-sha-xyz'], ['missing baseCommit', undefined]]) {
      const { repo } = setupCodeRepo(subt);
      writeCRState(repo, baseValue);
      const res = submitCR(repo, { ...passingReport(), probes: [validPassProbe] });
      assert.equal(res.result, 0, `${label}: passed report with a passing probe must succeed:\n${res.output}`);
      assert.equal(readState(repo).steps[7].status, 'completed', `${label}: Step 7 must complete`);
      assert.deepEqual(readState(repo).steps[7].output.codeReview.rounds[0].report.probes, [validPassProbe]);
    }

    {
      const { repo } = setupCodeRepo(subt);
      const marker = path.join(repo, 'pwned-marker.txt');
      writeCRState(repo, `HEAD; touch "${marker}"`);
      const res = submitCR(repo, passingReport());
      assert.equal(res.result, 1, `metachar baseCommit must fail closed:\n${res.output}`);
      assert.match(res.output, /probes/i);
      assert.equal(fs.existsSync(marker), false, 'baseCommit must never reach a shell');
    }

    {
      const { repo } = setupCodeRepo(subt);
      writeCRState(repo, 'invalid-base-sha-xyz');
      const res = submitCR(repo, blockingReport());
      assert.equal(res.result, 0, `blocking report must route to fixer:\n${res.output}`);
      assert.equal(readState(repo).steps[7].status, 'awaiting_review_fix');
    }

    {
      const { repo, base, rel } = setupCodeRepo(subt);
      fs.writeFileSync(path.join(repo, rel), '// uncommitted edit\n', 'utf8');
      assert.ok(scoreEvaluator.getTouchedFiles('invalid-base-sha-xyz', repo).includes(rel),
        'invalid base must not abort before git status');
      assert.ok(scoreEvaluator.getTouchedFiles(base, repo).includes(rel),
        'valid base must still report the touched code file');
      assert.ok(scoreEvaluator.getTouchedFiles(`bad; touch "${path.join(repo, 'pwned2.txt')}"`, repo).includes(rel),
        'metachar base must fail the diff probe only, not status or shell execution');
      assert.equal(fs.existsSync(path.join(repo, 'pwned2.txt')), false);
    }

    {
      const { repo, base, rel } = setupCodeRepo(subt);
      const marker = path.join(repo, 'pwned3.txt');
      const bad = scoreEvaluator.collectDiff(repo, `HEAD; touch "${marker}"`);
      assert.deepEqual(bad.files, [], 'unverifiable base must yield no diff files');
      assert.equal(fs.existsSync(marker), false, 'collectDiff must never reach a shell');
      const good = scoreEvaluator.collectDiff(repo, base);
      assert.ok(good.files.includes(rel), 'valid base must still collect the committed code diff');
    }

    // CR-001 (review round 2): a leading-dash baseCommit is an option
    // value, not a rev. `--end-of-options` must keep git diff/log from
    // honoring `--output=<file>` (create/truncate) at every consumer.
    {
      const { repo } = setupCodeRepo(subt);
      const marker = path.join(repo, 'option-output.txt');
      fs.writeFileSync(marker, 'KEEP\n', 'utf8');
      writeCRState(repo, `--output=${marker}`);
      const res = submitCR(repo, passingReport());
      assert.equal(res.result, 1, `leading-dash baseCommit must fail closed:\n${res.output}`);
      assert.match(res.output, /probes/i);
      assert.equal(fs.readFileSync(marker, 'utf8'), 'KEEP\n', 'git diff must not honor --output from baseCommit');
    }

    {
      const { repo, base, rel } = setupCodeRepo(subt);
      fs.writeFileSync(path.join(repo, rel), '// uncommitted edit\n', 'utf8');
      const touchedMarker = path.join(repo, 'touched-option-output.txt');
      fs.writeFileSync(touchedMarker, 'KEEP\n', 'utf8');
      assert.ok(scoreEvaluator.getTouchedFiles(`--output=${touchedMarker}`, repo).includes(rel),
        'option-like base must fail the diff probe only, not status');
      assert.equal(fs.readFileSync(touchedMarker, 'utf8'), 'KEEP\n', 'getTouchedFiles must not honor --output');
      const diffMarker = path.join(repo, 'diff-option-output.txt');
      fs.writeFileSync(diffMarker, 'KEEP\n', 'utf8');
      const badDiff = scoreEvaluator.collectDiff(repo, `--output=${diffMarker}`);
      assert.deepEqual(badDiff.files, [], 'option-like base must yield no diff files');
      assert.equal(fs.readFileSync(diffMarker, 'utf8'), 'KEEP\n', 'collectDiff must not honor --output');
      const badUncapped = scoreEvaluator.collectUncappedDiff(repo, `--output=${diffMarker}`);
      assert.deepEqual(badUncapped.files, [], 'option-like base must yield no uncapped diff files');
      assert.equal(fs.readFileSync(diffMarker, 'utf8'), 'KEEP\n', 'collectUncappedDiff must not honor --output');
      assert.ok(scoreEvaluator.collectDiff(repo, base).files.includes(rel),
        'valid base must still collect the committed code diff');
    }

    {
      const { repo, base, rel } = setupCodeRepo(subt);
      const marker = path.join(repo, 'selection-option-output.txt');
      fs.writeFileSync(marker, 'KEEP\n', 'utf8');
      testSelection.computeChangedFiles(repo, { baseCommit: `--output=${marker}` });
      assert.equal(fs.readFileSync(marker, 'utf8'), 'KEEP\n', 'computeChangedFiles range diff must not honor --output');
      assert.ok(testSelection.computeChangedFiles(repo, { baseCommit: base }).includes(rel),
        'valid base must still contribute committed files');
      const report = sandbox.renderReport(repo, {
        runId: RUN_ID,
        sourceRoot: repo,
        root: '',
        branch: 'feature/fixture',
        baseCommit: `--output=${marker}`,
        createdAt: new Date().toISOString()
      });
      assert.match(report, /Commits Since Base/);
      assert.equal(fs.readFileSync(marker, 'utf8'), 'KEEP\n', 'sandbox gitFacts log/diff must not honor --output');
    }

    // CR-001 (review round 3): git C-quotes non-ASCII/control paths in
    // plain --name-only/status output ("src/caf\303\251-tool.cjs"), and
    // the trailing quote evaded the $-anchored executable-extension test.
    // Every producer must use '-z' raw listings and the probe gate must
    // unquote legacy quoted tokens, so quoting can never hide code files.
    {
      const repo = setupRepo(subt);
      const base = gitHead(repo);
      const committedRel = 'src/café-tool.cjs';
      const newlineRel = 'src/with\nnewline.cjs';
      const tabRel = 'src/with\ttab.cjs';
      fs.writeFileSync(path.join(repo, committedRel), '// unicode code\n', 'utf8');
      fs.writeFileSync(path.join(repo, newlineRel), '// newline code\n', 'utf8');
      fs.writeFileSync(path.join(repo, tabRel), '// tab code\n', 'utf8');
      execSync('git add -A', { cwd: repo, stdio: 'ignore' });
      execSync('git commit -qm "unicode code files"', { cwd: repo, stdio: 'ignore' });

      const touched = scoreEvaluator.getTouchedFiles(base, repo);
      assert.ok(touched.includes(committedRel), `committed unicode path must survive raw listing: ${JSON.stringify(touched)}`);
      assert.ok(touched.includes(newlineRel), 'newline filename must survive raw listing unsplit');
      assert.ok(touched.includes(tabRel), 'tab filename must survive raw listing');
      assert.ok(scoreEvaluator.collectDiff(repo, base).files.includes(committedRel),
        'collectDiff files must list the decoded unicode path');
      assert.ok(scoreEvaluator.collectUncappedDiff(repo, base).files.includes(newlineRel),
        'collectUncappedDiff files must keep the newline filename whole');
      assert.ok(testSelection.computeChangedFiles(repo, { baseCommit: base }).includes(committedRel),
        'computeChangedFiles range listing must list the decoded unicode path');

      // Untracked (status) and staged-new shapes share the same quoting.
      const untrackedRel = 'src/未追跡.cjs';
      const stagedRel = 'src/仮ファイル.cjs';
      fs.writeFileSync(path.join(repo, untrackedRel), '// untracked\n', 'utf8');
      fs.writeFileSync(path.join(repo, stagedRel), '// staged\n', 'utf8');
      const addStaged = spawnSync('git', ['add', '--', stagedRel], { cwd: repo, encoding: 'utf8' });
      assert.equal(addStaged.status, 0, `git add staged unicode file: ${addStaged.stderr}`);
      const touchedAfter = scoreEvaluator.getTouchedFiles(base, repo);
      assert.ok(touchedAfter.includes(untrackedRel), 'untracked unicode status path must survive raw listing');
      assert.ok(touchedAfter.includes(stagedRel), 'staged unicode status path must survive raw listing');
      const changedAfter = testSelection.computeChangedFiles(repo, { baseCommit: base });
      assert.ok(changedAfter.includes(untrackedRel), 'computeChangedFiles status must list untracked unicode path');
      assert.ok(changedAfter.includes(stagedRel), 'computeChangedFiles status must list staged unicode path');

      // Staged rename under '-z' is two tokens (new, bare origin): both count.
      const renamedRel = 'src/café-renamed.cjs';
      const mv = spawnSync('git', ['mv', '--', committedRel, renamedRel], { cwd: repo, encoding: 'utf8' });
      assert.equal(mv.status, 0, `git mv unicode file: ${mv.stderr}`);
      const touchedRenamed = scoreEvaluator.getTouchedFiles(base, repo);
      assert.ok(touchedRenamed.includes(renamedRel), 'renamed unicode destination must be listed');
      assert.ok(touchedRenamed.includes(committedRel), 'renamed unicode origin must be listed');
      const changedRenamed = testSelection.computeChangedFiles(repo, { baseCommit: base });
      assert.ok(changedRenamed.includes(renamedRel) && changedRenamed.includes(committedRel),
        'computeChangedFiles must list both rename sides');

      // C-quoted diff headers decode to the same paths and carve cleanly.
      const uncapped = scoreEvaluator.collectUncappedDiff(repo, base);
      assert.ok(scoreEvaluator.parseDiffSections(uncapped.text).some((s) => s.file === renamedRel),
        'parseDiffSections must decode the C-quoted diff header');
      const carved = scoreEvaluator.carveSubsetDiff(uncapped.text, [renamedRel]);
      assert.deepEqual(carved.missingFiles, [], 'carveSubsetDiff must find the unicode file in quoted-header diff text');
      assert.ok(carved.files.includes(renamedRel), 'carved subset must name the decoded unicode path');

      // Probe gate: producer output and legacy quoted tokens both require probes.
      const noProbe = reviewEvaluator.validateReviewReport(passingReport(), { touchedFiles: touchedRenamed });
      assert.equal(noProbe.valid, false, 'probe-less passed report must be rejected for unicode code files');
      assert.ok(noProbe.errors.some((e) => /probes/i.test(e)), `error must name probes: ${noProbe.errors.join('; ')}`);
      const legacyQuoted = '"src/caf\\303\\251-tool.cjs"';
      const legacyRes = reviewEvaluator.validateReviewReport(passingReport(), { touchedFiles: [legacyQuoted] });
      assert.equal(legacyRes.valid, false, 'legacy C-quoted code token must still require probes');
      assert.ok(legacyRes.errors.some((e) => /probes/i.test(e)), `error must name probes: ${legacyRes.errors.join('; ')}`);
      assert.equal(
        reviewEvaluator.validateReviewReport({ ...passingReport(), probes: [validPassProbe] }, { touchedFiles: [legacyQuoted] }).valid,
        true, 'passing probe must satisfy the legacy quoted code token');
      assert.equal(
        reviewEvaluator.validateReviewReport(passingReport(), { touchedFiles: ['"docs/caf\\303\\251.md"'] }).valid,
        true, 'docs-only quoted token must not falsely require probes');

      // Production CLI headline: a valid base plus a committed unicode
      // code file must fail closed on a probe-less passed report.
      writeCRState(repo, base);
      const rejected = submitCR(repo, passingReport());
      assert.equal(rejected.result, 1, `probe-less unicode report must be rejected:\n${rejected.output}`);
      assert.match(rejected.output, /probes/i, `rejection must name probes:\n${rejected.output}`);
      assert.notEqual(readState(repo).steps[7].status, 'completed', 'rejected unicode submit must not complete Step 7');
      const accepted = submitCR(repo, { ...passingReport(), probes: [validPassProbe] });
      assert.equal(accepted.result, 0, `passed report with probe must succeed for unicode code:\n${accepted.output}`);
      assert.equal(readState(repo).steps[7].status, 'completed', 'Step 7 must complete with a passing probe');
    }

    // CR-001 (review round 4): git status without '-uall' collapses an
    // untracked brand-new directory to '?? newcode/', so the touched set
    // never contains the .cjs file and the $-anchored executable-extension
    // probe gate misses it. Status must list untracked files individually.
    {
      const repo = setupRepo(subt);
      const base = gitHead(repo);
      const asciiRel = 'newcode/evil.cjs';
      const unicodeRel = '새폴더/evil.cjs';
      const nestedRel = 'newcode/deep/nested.cjs';
      const stagedRel = 'stagednew/staged.cjs';
      const stateRelFile = '.sdw/state/newcode/state-evil.cjs';
      for (const rel of [asciiRel, unicodeRel, nestedRel, stagedRel, stateRelFile, 'newcode/readme.md']) {
        fs.mkdirSync(path.dirname(path.join(repo, rel)), { recursive: true });
        fs.writeFileSync(path.join(repo, rel), '// untracked\n', 'utf8');
      }
      const addStaged = spawnSync('git', ['add', '--', stagedRel], { cwd: repo, encoding: 'utf8' });
      assert.equal(addStaged.status, 0, `git add staged new-dir file: ${addStaged.stderr}`);

      const touched = scoreEvaluator.getTouchedFiles(base, repo);
      assert.ok(touched.includes(asciiRel), `untracked code file in a brand-new directory must be listed individually: ${JSON.stringify(touched)}`);
      assert.ok(touched.includes(unicodeRel), 'untracked code file in a brand-new unicode directory must be listed individually');
      assert.ok(touched.includes(nestedRel), 'untracked code file in nested brand-new directories must be listed individually');
      assert.ok(touched.includes(stagedRel), 'staged code file in a brand-new directory must be listed');
      assert.ok(touched.includes('newcode/readme.md'), 'docs file beside untracked code in a new directory must be listed');
      assert.equal(touched.includes(stateRelFile), false, 'state-rel filter must drop untracked code under .sdw/state even with -uall listing');
      assert.equal(touched.includes('newcode/'), false, 'collapsed directory token must not replace individual untracked files');

      // Same defect class in the sibling in-fence producer: getStatusFiles
      // feeds snapshot deltas, Step 4 test-selection delta discovery, and
      // the fix-finish modifiedFiles fallback, so it must also list
      // untracked files individually instead of the collapsed dir token.
      const statusFiles = sdwRun.getStatusFiles(repo);
      assert.ok(statusFiles.includes(asciiRel), `getStatusFiles must list untracked new-directory code file individually: ${JSON.stringify(statusFiles)}`);
      assert.ok(statusFiles.includes(nestedRel), 'getStatusFiles must list nested untracked code file individually');
      assert.equal(statusFiles.includes('newcode/'), false, 'getStatusFiles must not return the collapsed directory token');

      const noProbe = reviewEvaluator.validateReviewReport(passingReport(), { touchedFiles: touched });
      assert.equal(noProbe.valid, false, 'probe-less passed report must be rejected for untracked new-directory code files');
      assert.ok(noProbe.errors.some((e) => /probes/i.test(e)), `error must name probes: ${noProbe.errors.join('; ')}`);

      // Production CLI headline: valid base plus untracked new-directory
      // code must fail closed on a probe-less passed report.
      writeCRState(repo, base);
      const rejected = submitCR(repo, passingReport());
      assert.equal(rejected.result, 1, `probe-less new-directory report must be rejected:\n${rejected.output}`);
      assert.match(rejected.output, /probes/i, `rejection must name probes:\n${rejected.output}`);
      assert.notEqual(readState(repo).steps[7].status, 'completed', 'rejected new-directory submit must not complete Step 7');
      const accepted = submitCR(repo, { ...passingReport(), probes: [validPassProbe] });
      assert.equal(accepted.result, 0, `passed report with probe must succeed for untracked new-directory code:\n${accepted.output}`);
      assert.equal(readState(repo).steps[7].status, 'completed', 'Step 7 must complete with a passing probe');
    }

    // CR-001 (review round 5): sibling status/diff producers in sdw_run and
    // sandbox must use '-z' raw listings. Plain porcelain/name-only quotes
    // non-ASCII/control paths ("src/caf\303\251.cjs") and keeps rename
    // arrows, so slash-mangled tokens broke snapshot deltas, the Step 4
    // fence probe, fix-finish membership, and sandbox promote changed lists.
    {
      const repo = setupRepo(subt);
      const unicodeRel = 'src/café.cjs';
      const newlineRel = 'src/with\nnewline.cjs';
      const plainRel = 'src/plain.cjs';
      const renamedRel = 'src/renamed.cjs';
      const newDirRel = '새폴더/evil.cjs';
      for (const rel of [unicodeRel, newlineRel, plainRel]) {
        fs.writeFileSync(path.join(repo, rel), '// tracked\n', 'utf8');
      }
      execSync('git add -A', { cwd: repo, stdio: 'ignore' });
      execSync('git commit -qm "tracked unicode and newline files"', { cwd: repo, stdio: 'ignore' });
      const base = gitHead(repo);

      fs.appendFileSync(path.join(repo, unicodeRel), '// modified\n', 'utf8');
      fs.appendFileSync(path.join(repo, newlineRel), '// modified\n', 'utf8');
      fs.mkdirSync(path.join(repo, '새폴더'), { recursive: true });
      fs.writeFileSync(path.join(repo, newDirRel), '// untracked\n', 'utf8');
      const mv = spawnSync('git', ['mv', '--', plainRel, renamedRel], { cwd: repo, encoding: 'utf8' });
      assert.equal(mv.status, 0, `git mv plain file: ${mv.stderr}`);

      const statusFiles = sdwRun.getStatusFiles(repo);
      assert.ok(statusFiles.includes(unicodeRel), `getStatusFiles must list modified unicode path exactly: ${JSON.stringify(statusFiles)}`);
      assert.ok(statusFiles.includes(newlineRel), 'getStatusFiles must keep newline filename whole');
      assert.ok(statusFiles.includes(newDirRel), 'getStatusFiles must list untracked file in a brand-new unicode directory');
      assert.ok(statusFiles.includes(renamedRel), 'getStatusFiles must list staged rename destination');
      assert.ok(statusFiles.includes(plainRel), 'getStatusFiles must list staged rename origin');
      assert.equal(statusFiles.some((f) => f.includes('->')), false, 'getStatusFiles must not return a porcelain rename arrow token');
      assert.equal(statusFiles.some((f) => f.includes('303') || f.includes('\\')), false, 'getStatusFiles must not return C-quoted octal escapes');

      const beforeSnapshot = sdwRun.snapshotStats(repo);
      fs.appendFileSync(path.join(repo, unicodeRel), '// second edit\n', 'utf8');
      assert.ok(sdwRun.diffSinceSnapshot(repo, beforeSnapshot).includes(unicodeRel),
        'diffSinceSnapshot must surface a second edit to a unicode file');

      const dirtyFiles = sandbox.parsePorcelainFiles(sandbox.tryGitZ(repo, ['status', '--porcelain', '-z']));
      assert.ok(dirtyFiles.includes(unicodeRel), `sandbox porcelain '-z' parse must list unicode path: ${JSON.stringify(dirtyFiles)}`);
      assert.ok(dirtyFiles.includes(renamedRel), 'sandbox porcelain parse must list rename destination');
      assert.equal(dirtyFiles.includes(plainRel), false, 'sandbox porcelain parse must skip the rename origin token');

      execSync('git add -A', { cwd: repo, stdio: 'ignore' });
      execSync('git commit -qm "second change"', { cwd: repo, stdio: 'ignore' });
      const changedSinceBase = sdwRun.changedFilesSinceBase(repo, base);
      assert.ok(changedSinceBase.includes(unicodeRel), `changedFilesSinceBase must list unicode path: ${JSON.stringify(changedSinceBase)}`);
      assert.ok(changedSinceBase.includes(newlineRel), 'changedFilesSinceBase must keep newline filename whole');
      assert.ok(changedSinceBase.includes(newDirRel), 'changedFilesSinceBase must list committed unicode new-directory file');
      assert.ok(changedSinceBase.includes(renamedRel), 'changedFilesSinceBase must list rename destination');
      assert.equal(changedSinceBase.some((f) => f.includes('303') || f.includes('\\')), false, 'changedFilesSinceBase must not return C-quoted octal escapes');

      const sandboxChanged = sandbox.parseNameOnlyZ(
        sandbox.tryGitZ(repo, ['diff', '--name-only', '-z', '--end-of-options', `${base}..HEAD`]));
      assert.ok(sandboxChanged.includes(unicodeRel), `sandbox promote changed list must include unicode path: ${JSON.stringify(sandboxChanged)}`);
      assert.ok(sandboxChanged.includes(newlineRel), 'sandbox promote changed list must keep newline filename whole');
      assert.ok(sandboxChanged.includes(newDirRel), 'sandbox promote changed list must include committed unicode new-directory file');
      assert.ok(sandboxChanged.includes(renamedRel), 'sandbox promote changed list must include rename destination');
    }

    {
      // Fix-finish membership sibling: the recorded commit is re-listed with
      // `git show --name-only`; a C-quoted unicode token would never match
      // the evidence listedFiles set and would refuse to advance the round.
      const repo = setupRepo(subt);
      const unicodeRel = 'src/café.cjs';
      fs.writeFileSync(path.join(repo, unicodeRel), 'module.exports = 1;\n', 'utf8');
      execSync('git add -A', { cwd: repo, stdio: 'ignore' });
      execSync('git commit -qm "tracked unicode fix target"', { cwd: repo, stdio: 'ignore' });
      writeState(repo, { mode: 'subagent', round: 1, attempt: 1, maxIterations: 5, status: 'awaiting_review', rounds: [] });
      const dir = reviewDir(repo);
      fs.mkdirSync(dir, { recursive: true });
      const round1Path = path.join(dir, 'step-7-review-round-1.report.json');
      const unicodeReport = blockingReport();
      unicodeReport.findings = unicodeReport.findings.map((finding) => ({ ...finding, file: unicodeRel }));
      fs.writeFileSync(round1Path, `${JSON.stringify(unicodeReport, null, 2)}\n`, 'utf8');
      const submit1 = captureConsole(() => sdwRun.cmdReviewSubmit({ root: repo, runId: RUN_ID, reportPath: round1Path }));
      assert.equal(submit1.result, 0, `round 1 blocking submit must dispatch the fixer:\n${submit1.output}`);

      fs.writeFileSync(path.join(repo, unicodeRel), 'module.exports = 2;\n', 'utf8');
      const evidencePath = path.join(dir, 'step-7-fix-round-1.evidence.json');
      fs.writeFileSync(evidencePath, JSON.stringify({
        runId: RUN_ID,
        iteration: 1,
        findingsFixed: ['CR-001'],
        modifiedFiles: [unicodeRel],
        verification: { passed: true, commands: ['node -e "process.exit(0)"'] },
        summary: 'fixed unicode file'
      }, null, 2), 'utf8');
      const fix = captureConsole(() => sdwRun.cmdReviewFixFinish({ root: repo, runId: RUN_ID, evidencePath }));
      assert.equal(fix.result, 0, `fix-finish must advance for a unicode committed file:\n${fix.output}`);
      assert.equal(readState(repo).steps[7].output.codeReview.round, 2, 'round must advance exactly once for the unicode fix');
    }

    {
      // Docs-only and ignored untracked files in brand-new directories
      // stay exempt: '-uall' lists real files only (ignored paths and
      // empty directories never appear), and .md files miss the gate.
      const repo = setupRepo(subt);
      const base = gitHead(repo);
      fs.mkdirSync(path.join(repo, 'newdocs'), { recursive: true });
      fs.writeFileSync(path.join(repo, 'newdocs', 'readme.md'), '# docs\n', 'utf8');
      fs.mkdirSync(path.join(repo, 'ignoredcode'), { recursive: true });
      fs.writeFileSync(path.join(repo, 'ignoredcode', 'evil.cjs'), '// ignored untracked\n', 'utf8');
      fs.appendFileSync(path.join(repo, '.git', 'info', 'exclude'), '\nignoredcode/\n', 'utf8');

      const touched = scoreEvaluator.getTouchedFiles(base, repo);
      assert.ok(touched.includes('newdocs/readme.md'), 'untracked docs file in a brand-new directory must be listed individually');
      assert.equal(touched.includes('ignoredcode/evil.cjs'), false, 'ignored untracked code file must not appear in touched files');
      assert.equal(
        reviewEvaluator.validateReviewReport(passingReport(), { touchedFiles: touched }).valid,
        true, 'docs-only new-directory diff must not falsely require probes');

      writeCRState(repo, base);
      const accepted = submitCR(repo, passingReport());
      assert.equal(accepted.result, 0, `docs-only passed report without probes must succeed:\n${accepted.output}`);
      assert.equal(readState(repo).steps[7].status, 'completed', 'Step 7 must complete for docs-only new-directory diff');
    }
  });
});
