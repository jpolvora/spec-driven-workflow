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
const { execSync } = require('node:child_process');

const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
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
  const state = {
    runId: RUN_ID,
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
  assert.ok(fs.existsSync(path.join(dir, 'step-7-review-round-2.prompt.md')), 'round 2 prompt must be written unsuffixed');

  const round2Path = path.join(dir, 'step-7-review-round-2.report.json');
  const round2Bytes = `${JSON.stringify(passingReport(), null, 2)}\n`;
  fs.writeFileSync(round2Path, round2Bytes, 'utf8');
  const submit2 = captureConsole(() => sdwRun.cmdReviewSubmit({ root: repo, runId: RUN_ID, reportPath: round2Path }));
  assert.equal(submit2.result, 0, `round 2 passing submit must complete Step 7:\n${submit2.output}`);

  saved = readState(repo);
  const rounds = saved.steps[7].output.codeReview.rounds;
  assert.deepEqual(rounds.map((r) => r.round), [1, 2], 'exactly one entry per round, in order');
  assert.deepEqual(rounds.map((r) => r.attempt), [1, 1]);
  assert.equal(saved.steps[7].status, 'completed');
  assert.equal(fs.readFileSync(round1Path, 'utf8'), round1Bytes, 'round 1 report bytes preserved');
  assert.equal(fs.readFileSync(round2Path, 'utf8'), round2Bytes, 'round 2 report bytes preserved');
});

test('AC5: downstream latest-round consumers read the final entry with legacy duplicates intact', (t) => {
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
});
