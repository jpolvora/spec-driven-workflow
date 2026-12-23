'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execSync } = require('node:child_process');

const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const implementationRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');

let reviewEvaluator;
try {
  reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');
} catch (e) {
  reviewEvaluator = null;
}

// Regression scenario from spec 00102 (issue #132): the fixer envelope
// targetFiles are derived from finding locations only, so the regression
// tests the fixer adds are omitted from the envelope, and review
// fix-finish then rejects them as outside the target scope fence.
const FINDING_FILES = ['README.md', 'web/index.html'];
const REGRESSION_TEST_FILES = [
  'test/web-dashboard.test.mjs',
  'test/worker-pull.test.mjs'
];

function sampleFindings() {
  return [
    {
      id: 'CR-001',
      defectClass: 'stale-dashboard-docs',
      file: 'README.md',
      line: 12,
      evidence: 'Dashboard instructions no longer match the shipped web UI.',
      suggestedFix: null,
      otherLocations: ['web/index.html:40'],
      severity: 'warning'
    }
  ];
}

function buildFixerEnvelope() {
  assert.ok(reviewEvaluator, 'review_evaluator module must exist');
  assert.equal(typeof reviewEvaluator.buildFixerEnvelope, 'function', 'buildFixerEnvelope must be exported');
  return reviewEvaluator.buildFixerEnvelope({
    slug: '00102-us-132-review-fix-fence-rejects-regress',
    runId: 'run-test-00102',
    targetRoot: process.cwd(),
    iteration: 1,
    findings: sampleFindings(),
    skillsRoot: 'skills'
  });
}

test('AC1: validateFixScope allows regression test files omitted from fixer envelope targetFiles', () => {
  assert.ok(reviewEvaluator, 'review_evaluator module must exist');
  assert.equal(typeof reviewEvaluator.validateFixScope, 'function', 'validateFixScope must be exported');

  const result = reviewEvaluator.validateFixScope(
    [...FINDING_FILES, ...REGRESSION_TEST_FILES],
    FINDING_FILES
  );

  assert.equal(
    result.allowed,
    true,
    `AC1: regression tests ${REGRESSION_TEST_FILES.join(', ')} omitted from the fixer envelope must not be rejected by the review-fix fence (violations: ${(result.violations || []).join(', ')})`
  );
  assert.deepEqual(result.violations, []);
});

test('AC1: fixer envelope chain allows regression tests added for a finding fix', () => {
  const envelope = buildFixerEnvelope();
  assert.ok(
    envelope.targetFiles.includes('README.md'),
    'Envelope targetFiles must still carry the finding files'
  );

  // The exact gate review fix-finish applies to the stored envelope.
  const result = reviewEvaluator.validateFixScope(
    ['README.md', ...REGRESSION_TEST_FILES],
    envelope.targetFiles
  );

  assert.equal(
    result.allowed,
    true,
    `AC1: review fix-finish must accept regression tests omitted from the fixer envelope (violations: ${(result.violations || []).join(', ')})`
  );
  assert.deepEqual(result.violations, []);
});

test('AC1: fixer brief permits regression test additions inside the scope fence', () => {
  assert.ok(reviewEvaluator, 'review_evaluator module must exist');
  assert.equal(typeof reviewEvaluator.buildFixerPrompt, 'function', 'buildFixerPrompt must be exported');

  const envelope = buildFixerEnvelope();
  const prompt = reviewEvaluator.buildFixerPrompt({
    slug: '00102-us-132-review-fix-fence-rejects-regress',
    runId: 'run-test-00102',
    iteration: 1,
    findings: sampleFindings(),
    targetFiles: envelope.targetFiles,
    skillsRoot: 'skills',
    instructions: '',
    traps: []
  });

  assert.match(
    prompt,
    /(test\/\*\*|tests\/\*\*|\*\.test\.\*|\*\.spec\.\*)/,
    'AC1: fixer brief scope fence must state that test file additions (e.g. test/** or **/*.test.*) are permitted, so the fixer is not told regression tests are forbidden'
  );
});

test('AC1: validateFixScope still rejects non-test files outside the fixer envelope', () => {
  assert.ok(reviewEvaluator, 'review_evaluator module must exist');
  assert.equal(typeof reviewEvaluator.validateFixScope, 'function', 'validateFixScope must be exported');

  const result = reviewEvaluator.validateFixScope(
    ['README.md', 'package.json', REGRESSION_TEST_FILES[0]],
    FINDING_FILES
  );

  assert.equal(result.allowed, false, 'AC1: non-test files outside the target scope fence must still be rejected');
  assert.deepEqual(
    result.violations,
    ['package.json'],
    'AC1: only the non-test out-of-fence file may be reported as a violation; the regression test file must not be'
  );
});

test('AC1: validateFixScope allows tests/ regression files matching configured test patterns', () => {
  assert.ok(reviewEvaluator, 'review_evaluator module must exist');
  assert.equal(typeof reviewEvaluator.validateFixScope, 'function', 'validateFixScope must be exported');

  const result = reviewEvaluator.validateFixScope(
    ['README.md', 'tests/review-fix-regression.test.cjs'],
    FINDING_FILES
  );

  assert.equal(
    result.allowed,
    true,
    `AC1: a tests/** regression file omitted from the envelope must be allowed by the configured test patterns (violations: ${(result.violations || []).join(', ')})`
  );
  assert.deepEqual(result.violations, []);
});

// --- Spec 00167 AC1/AC2: review fix-finish evidence binding and self-verification ---
// Fixtures are isolated git repos under os.tmpdir(); the real tree is never
// mutated. The 00152 round-2 incident is the negative scenario: evidence from
// another run was accepted, "Recorded fix commit" printed, and the round
// advanced even though the listed file was unchanged.

const FIX_RUN_ID = 'run-167-current';

function setupFixFinishRepo({ testCommand, affectedTestCommand, testScope = 'affected', extraBaselineFiles = {}, extraConfig = {} } = {}) {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-167-fixfinish-'));
  execSync('git init -q', { cwd: repo, stdio: 'ignore' });
  execSync('git config user.email "tester@sdw.org"', { cwd: repo, stdio: 'ignore' });
  execSync('git config user.name "SDW Tester"', { cwd: repo, stdio: 'ignore' });
  fs.mkdirSync(path.join(repo, '.sdw', 'state'), { recursive: true });
  fs.mkdirSync(path.join(repo, 'src'), { recursive: true });
  fs.mkdirSync(path.join(repo, 'tests'), { recursive: true });
  fs.writeFileSync(path.join(repo, 'src', 'alpha.cjs'), 'module.exports = 1;\n', 'utf8');
  fs.writeFileSync(path.join(repo, 'tests', 'alpha.test.cjs'), "require('../src/alpha.cjs');\n", 'utf8');
  for (const [rel, content] of Object.entries(extraBaselineFiles)) {
    const abs = path.join(repo, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content, 'utf8');
  }
  const config = {
    enableTestingFeatures: true,
    runAllTests: true,
    requiredBuild: false,
    securityChecksEnabled: false,
    verification: {
      testCommand: testCommand || 'node -e "process.exit(0)"',
      testScope,
      ...(affectedTestCommand ? { affectedTestCommand } : {})
    },
    implementation: { testPatterns: ['tests/**'] },
    ...extraConfig
  };
  fs.writeFileSync(path.join(repo, '.sdw', 'config.json'), JSON.stringify(config, null, 2), 'utf8');
  execSync('git add -A', { cwd: repo, stdio: 'ignore' });
  execSync('git commit -qm baseline', { cwd: repo, stdio: 'ignore' });
  return repo;
}

function writeFixState(repo, { runId = FIX_RUN_ID, round = 2, findingIds = ['CR-001'], targetFiles = ['src/alpha.cjs'], omitRound = false, status = 'awaiting_review_fix', fixerBaseline = null } = {}) {
  const statePath = path.join(repo, '.sdw', 'state', `${runId}.state.json`);
  const state = {
    runId,
    specSlug: '00167-fix-finish',
    specPath: '.sdw/specs/00167-fix-finish.md',
    status: 'paused',
    steps: {
      7: {
        name: 'code_review',
        status,
        output: {
          codeReview: {
            ...(omitRound ? {} : { round }),
            maxIterations: 5,
            status: 'awaiting_review_fix',
            findings: findingIds.map((id) => ({ id }))
          },
          fixerEnvelope: { targetFiles },
          ...(fixerBaseline ? { fixerBaseline } : {})
        }
      }
    }
  };
  fs.writeFileSync(statePath, JSON.stringify(state, null, 2), 'utf8');
  return statePath;
}

function readFixState(statePath) {
  return JSON.parse(fs.readFileSync(statePath, 'utf8'));
}

function writeFixEvidence(repo, name, evidence) {
  const evidencePath = path.join(repo, name);
  fs.writeFileSync(evidencePath, JSON.stringify(evidence, null, 2), 'utf8');
  return evidencePath;
}

function baseFixEvidence(overrides = {}) {
  return {
    runId: FIX_RUN_ID,
    iteration: 2,
    findingsFixed: ['CR-001'],
    modifiedFiles: ['src/alpha.cjs'],
    verification: { passed: true, commands: ['node verification.cjs'] },
    summary: 're-checked neighboring writers and consumers',
    ...overrides
  };
}

function captureFixFinish(options) {
  const logs = [];
  const origLog = console.log;
  const origErr = console.error;
  console.log = (...args) => logs.push(args.map((arg) => String(arg)).join(' '));
  console.error = (...args) => logs.push(args.map((arg) => String(arg)).join(' '));
  try {
    return { code: sdwRun.cmdReviewFixFinish(options), output: logs.join('\n') };
  } finally {
    console.log = origLog;
    console.error = origErr;
  }
}

function headOf(repo) {
  return execSync('git rev-parse HEAD', { cwd: repo, encoding: 'utf8' }).trim();
}

test('00167 AC1: fix-finish rejects evidence bound to a different run and leaves the round retryable', (t) => {
  const repo = setupFixFinishRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const statePath = writeFixState(repo, { findingIds: ['CR-001'] });
  const evidencePath = writeFixEvidence(repo, 'ev-other-run.json', baseFixEvidence({ runId: 'run-00152-other' }));

  const { code, output } = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
  assert.equal(code, 1, 'evidence copied from another run must be refused');
  assert.match(output, /runId/i, 'the refusal must name the mismatched binding field runId');
  assert.doesNotMatch(output, /Recorded fix commit/, 'no fix commit may be recorded for mismatched evidence');
  const state = readFixState(statePath);
  assert.equal(state.steps[7].output.codeReview.round, 2, 'the round must stay at 2');
  assert.equal(state.steps[7].status, 'awaiting_review_fix', 'step 7 must stay retryable after a refused binding');
});

test('00167 AC1: fix-finish rejects evidence bound to a different round', (t) => {
  const repo = setupFixFinishRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const statePath = writeFixState(repo, { round: 2, findingIds: ['CR-001'] });
  const evidencePath = writeFixEvidence(repo, 'ev-other-round.json', baseFixEvidence({ iteration: 1 }));

  const { code, output } = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
  assert.equal(code, 1, 'evidence from another round must be refused');
  assert.match(output, /iteration/i, 'the refusal must name the mismatched binding field iteration');
  assert.doesNotMatch(output, /Recorded fix commit/, 'no fix commit may be recorded for a round mismatch');
  assert.equal(readFixState(statePath).steps[7].output.codeReview.round, 2, 'the round must stay at 2');
});

test('00167 AC1: fix-finish rejects findingsFixed outside the current round finding ids', (t) => {
  const repo = setupFixFinishRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const statePath = writeFixState(repo, { round: 2, findingIds: ['CR-001', 'CR-002'] });
  const evidencePath = writeFixEvidence(repo, 'ev-foreign-findings.json', baseFixEvidence({ findingsFixed: ['CR-999'] }));

  const { code, output } = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
  assert.equal(code, 1, 'findingsFixed that are not a subset of the round findings must be refused');
  assert.match(output, /findingsFixed/i, 'the refusal must name the mismatched binding field findingsFixed');
  assert.doesNotMatch(output, /Recorded fix commit/, 'no fix commit may be recorded for foreign finding ids');
  assert.equal(readFixState(statePath).steps[7].output.codeReview.round, 2, 'the round must stay at 2');
});

test('00167 AC1: legacy evidence without runId or iteration is refused', (t) => {
  const repo = setupFixFinishRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const statePath = writeFixState(repo, { round: 2, findingIds: ['CR-001'] });
  const legacy = baseFixEvidence();
  delete legacy.runId;
  delete legacy.iteration;
  const evidencePath = writeFixEvidence(repo, 'ev-legacy.json', legacy);

  const { code, output } = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
  assert.equal(code, 1, 'legacy evidence predating the binding markers must be refused');
  assert.match(output, /runId|iteration|bound/i, 'the refusal must name the missing binding field');
  assert.doesNotMatch(output, /Recorded fix commit/, 'no fix commit may be recorded for unbound legacy evidence');
  assert.equal(readFixState(statePath).steps[7].output.codeReview.round, 2, 'the round must stay at 2');
});

test('00167 AC1: fix-finish runs verification itself and refuses a red suite, naming the failing test', (t) => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-167-verify-red-'));
  t.after(() => fs.rmSync(scratch, { recursive: true, force: true }));
  const repo = setupFixFinishRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const marker = path.join(scratch, 'verification-ran.marker');
  const failingName = 'Product skills do not reference repository-root harness documents';
  const testCommand = `node -e "require('fs').writeFileSync('${marker}', 'ran'); console.error('not ok 1 - ${failingName}'); process.exit(1)"`;
  // Reconfigure the fixture with a red full verification command.
  const configPath = path.join(repo, '.sdw', 'config.json');
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  config.verification = { testCommand, testScope: 'full' };
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8');

  const statePath = writeFixState(repo, { round: 2, findingIds: ['CR-001'], targetFiles: ['src/alpha.cjs'] });
  fs.writeFileSync(path.join(repo, 'src', 'alpha.cjs'), 'module.exports = 2;\n', 'utf8');
  const evidencePath = writeFixEvidence(repo, 'ev-red-suite.json', baseFixEvidence());
  const before = headOf(repo);

  const { code, output } = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
  assert.equal(code, 1, 'a red verification must be refused even though evidence claims verification.passed true');
  assert.ok(fs.existsSync(marker), 'fix-finish must execute the configured verification itself before deciding to commit');
  assert.ok(output.includes(failingName), 'the refusal must name the failing test');
  assert.doesNotMatch(output, /Recorded fix commit/, 'no fix commit may be recorded when verification is red');
  assert.equal(readFixState(statePath).steps[7].output.codeReview.round, 2, 'the round must stay at 2 after a red verification');
  assert.equal(headOf(repo), before, 'the working tree commit must be untouched after a refused red verification');
});

test('00167 AC1: a refused verification leaves the round retryable and a later green attempt is accepted', (t) => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-167-verify-retry-'));
  t.after(() => fs.rmSync(scratch, { recursive: true, force: true }));
  const repo = setupFixFinishRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const counter = path.join(scratch, 'attempt.count');
  const testCommand = `node -e "const fs=require('fs');const p='${counter}';const n=fs.existsSync(p)?Number(fs.readFileSync(p,'utf8')):0;fs.writeFileSync(p,String(n+1));if(n===0){console.error('not ok 1 - flaky failing test');process.exit(1)}"`;
  const configPath = path.join(repo, '.sdw', 'config.json');
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  config.verification = { testCommand, testScope: 'full' };
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8');

  const statePath = writeFixState(repo, { round: 2, findingIds: ['CR-001'], targetFiles: ['src/alpha.cjs'] });
  fs.writeFileSync(path.join(repo, 'src', 'alpha.cjs'), 'module.exports = 2;\n', 'utf8');
  const evidencePath = writeFixEvidence(repo, 'ev-retry.json', baseFixEvidence());

  const first = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
  assert.equal(first.code, 1, 'the first attempt with a red verification must fail');
  assert.equal(readFixState(statePath).steps[7].output.codeReview.round, 2, 'the failed attempt must leave the round at 2');
  assert.equal(readFixState(statePath).steps[7].status, 'awaiting_review_fix', 'the failed attempt must leave step 7 retryable');

  const second = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
  assert.equal(second.code, 0, 'a corrected retry with green verification must be accepted');
  assert.equal(readFixState(statePath).steps[7].output.codeReview.round, 3, 'the successful retry must advance the round once');
});

test('00167 AC2: fix delta touching skills/**, templates, or island inputs runs the full suite', (t) => {
  for (const deltaFile of [
    'skills/sdwdemo/SKILL.md',
    'skills/sdw-run/templates/fixer-instructions.md',
    'docs/index.html'
  ]) {
    const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-167-widen-'));
    let repo;
    try {
      const fullMarker = path.join(scratch, 'full.marker');
      const affectedMarker = path.join(scratch, 'affected.marker');
      const testCommand = `node -e "require('fs').writeFileSync('${fullMarker}', 'full')"`;
      const affectedTestCommand = `node -e "require('fs').writeFileSync('${affectedMarker}', 'affected')" {files}`;
      repo = setupFixFinishRepo({
        testCommand,
        affectedTestCommand,
        testScope: 'affected',
        extraBaselineFiles: { [deltaFile]: 'fixture baseline\n' }
      });
      fs.writeFileSync(path.join(repo, deltaFile), 'fixture changed delta\n', 'utf8');
      writeFixState(repo, { round: 2, findingIds: ['CR-001'], targetFiles: [deltaFile] });
      const evidencePath = writeFixEvidence(repo, `ev-${deltaFile.replace(/[^a-z0-9]/gi, '_')}.json`, baseFixEvidence({ modifiedFiles: [deltaFile] }));

      const { code } = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
      assert.equal(code, 0, `${deltaFile}: a clean shared-delta fix must be accepted`);
      assert.ok(fs.existsSync(fullMarker), `${deltaFile}: a shared-delta fix must run the full testCommand, not an affected selection`);
      assert.ok(!fs.existsSync(affectedMarker), `${deltaFile}: a shared-delta fix must not run an affected test command`);
    } finally {
      if (repo) fs.rmSync(repo, { recursive: true, force: true });
      fs.rmSync(scratch, { recursive: true, force: true });
    }
  }
});

test('00167 AC2: an unrelated fix delta runs an affected selection, not the full suite', (t) => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-167-narrow-'));
  let repo;
  try {
    const fullMarker = path.join(scratch, 'full.marker');
    const affectedMarker = path.join(scratch, 'affected.marker');
    const testCommand = `node -e "require('fs').writeFileSync('${fullMarker}', 'full')"`;
    const affectedTestCommand = `node -e "require('fs').writeFileSync('${affectedMarker}', process.argv.slice(2).join(' '))" {files}`;
    repo = setupFixFinishRepo({ testCommand, affectedTestCommand, testScope: 'affected' });
    fs.writeFileSync(path.join(repo, 'src', 'alpha.cjs'), 'module.exports = 2;\n', 'utf8');
    writeFixState(repo, { round: 2, findingIds: ['CR-001'], targetFiles: ['src/alpha.cjs'] });
    const evidencePath = writeFixEvidence(repo, 'ev-narrow.json', baseFixEvidence({ modifiedFiles: ['src/alpha.cjs'] }));

    const { code } = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
    assert.equal(code, 0, 'a clean narrow fix must be accepted');
    assert.ok(fs.existsSync(affectedMarker), 'an unrelated delta must run the affected test command');
    assert.match(fs.readFileSync(affectedMarker, 'utf8'), /alpha\.test\.cjs/, 'the affected command must receive the covering test file');
    assert.ok(!fs.existsSync(fullMarker), 'an unrelated delta must not widen to the full suite');
  } finally {
    if (repo) fs.rmSync(repo, { recursive: true, force: true });
    fs.rmSync(scratch, { recursive: true, force: true });
  }
});

// --- Spec 00167 AC5: commit result gates the round advance ---
// cmdReviewFixFinish is the sole producer of the fix commit and the round
// transition (invariant sweep). AC5 pins that a clean delta commits through
// fix-finish with the existing formatFixCommitMessage message and that the
// round advances only after a commit containing a listed modified file. The
// 00152 Step 7 round-2 incident is the membership negative scenario: the
// listed tests/sdw_site.test.cjs is unchanged, no commit is created, yet the
// old code printed "Recorded fix commit" and advanced the round.

function headCommitMessage(repo) {
  return execSync('git log -1 --pretty=%B', { cwd: repo, encoding: 'utf8' }).trim();
}

function headCommitFiles(repo) {
  return execSync('git show --pretty=format: --name-only HEAD', { cwd: repo, encoding: 'utf8' })
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function statusText(repo) {
  return execSync('git status --short', { cwd: repo, encoding: 'utf8' });
}

test('00167 AC5: a clean fix delta commits through fix-finish with the existing commit message format and advances the round', (t) => {
  assert.ok(reviewEvaluator && typeof reviewEvaluator.formatFixCommitMessage === 'function',
    'named producer reviewEvaluator.formatFixCommitMessage must be exported');
  const repo = setupFixFinishRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const statePath = writeFixState(repo, { round: 2, findingIds: ['CR-001'], targetFiles: ['src/alpha.cjs'] });
  fs.writeFileSync(path.join(repo, 'src', 'alpha.cjs'), 'module.exports = 2;\n', 'utf8');
  const evidencePath = writeFixEvidence(repo, 'ev-clean.json', baseFixEvidence());
  const before = headOf(repo);

  const { code, output } = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
  assert.equal(code, 0, 'a clean fix delta must be accepted');
  assert.match(output, /Recorded fix commit/, 'a clean fix delta must record a fix commit');
  const after = headOf(repo);
  assert.notEqual(after, before, 'fix-finish must create a commit for the listed modified file');
  const expectedMessage = reviewEvaluator.formatFixCommitMessage('00167-fix-finish', 2);
  assert.equal(
    headCommitMessage(repo),
    expectedMessage,
    'the fix commit must keep the existing formatFixCommitMessage(slug, round) format'
  );
  assert.ok(
    headCommitFiles(repo).includes('src/alpha.cjs'),
    'the recorded commit must contain the listed modified file'
  );
  const state = readFixState(statePath);
  assert.equal(state.steps[7].output.codeReview.round, 3, 'the round must advance exactly once after the commit');
  assert.equal(state.steps[7].output.codeReview.status, 'awaiting_review', 'the next round must await review');
});

test('00167 AC5: fix-finish records no commit and does not advance when no listed file is in the commit (00152 incident)', (t) => {
  const repo = setupFixFinishRepo({ extraBaselineFiles: { 'tests/sdw_site.test.cjs': 'module.exports = 1;\n' } });
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const statePath = writeFixState(repo, {
    round: 2,
    findingIds: ['CR-001'],
    targetFiles: ['tests/sdw_site.test.cjs']
  });
  // The real fixer files stay dirty, but the evidence lists only an unchanged
  // file copied from another run (spec 00114), so no commit can contain it.
  fs.writeFileSync(path.join(repo, 'src', 'alpha.cjs'), 'module.exports = 2;\n', 'utf8');
  const evidencePath = writeFixEvidence(repo, 'ev-00152-mismatch.json', baseFixEvidence({
    modifiedFiles: ['tests/sdw_site.test.cjs'],
    summary: 'evidence copied from spec 00114 round 2'
  }));
  const before = headOf(repo);

  const { code, output } = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
  assert.equal(code, 1, 'fix-finish must refuse when the commit would contain none of the listed files');
  assert.doesNotMatch(output, /Recorded fix commit/, 'no fix commit may be recorded for unchanged listed files');
  assert.equal(headOf(repo), before, 'no commit may be created when no listed file changed');
  const state = readFixState(statePath);
  assert.equal(state.steps[7].output.codeReview.round, 2, 'the round must stay at 2 (no advance without a commit)');
  assert.equal(state.steps[7].status, 'awaiting_review_fix', 'step 7 must stay retryable');
  assert.match(statusText(repo), /src\/alpha\.cjs/, 'the real dirty fixer file must be left intact, never reset or cleaned');
});

test('00167 AC5: round advances when the recorded commit contains at least one listed modified file', (t) => {
  const repo = setupFixFinishRepo({ extraBaselineFiles: { 'tests/second.test.cjs': 'module.exports = 1;\n' } });
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const statePath = writeFixState(repo, {
    round: 2,
    findingIds: ['CR-001'],
    targetFiles: ['src/alpha.cjs', 'tests/second.test.cjs']
  });
  fs.writeFileSync(path.join(repo, 'src', 'alpha.cjs'), 'module.exports = 2;\n', 'utf8');
  const evidencePath = writeFixEvidence(repo, 'ev-partial.json', baseFixEvidence({
    modifiedFiles: ['src/alpha.cjs', 'tests/second.test.cjs']
  }));

  const { code, output } = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
  assert.equal(code, 0, 'a commit containing at least one listed file satisfies the membership rule');
  assert.match(output, /Recorded fix commit/, 'a qualifying commit must be recorded');
  const files = headCommitFiles(repo);
  assert.ok(files.includes('src/alpha.cjs'), 'the changed listed file must be in the commit');
  assert.ok(!files.includes('tests/second.test.cjs'), 'the unchanged listed file must not be fabricated into the commit');
  assert.equal(readFixState(statePath).steps[7].output.codeReview.round, 3, 'the round must advance once');
});

test('00167 AC5: a membership refusal leaves the round retryable and a later attempt that changes the listed file commits once', (t) => {
  const repo = setupFixFinishRepo({ extraBaselineFiles: { 'src/unchanged.cjs': 'module.exports = 1;\n' } });
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const statePath = writeFixState(repo, {
    round: 2,
    findingIds: ['CR-001'],
    targetFiles: ['src/alpha.cjs', 'src/unchanged.cjs']
  });
  fs.writeFileSync(path.join(repo, 'src', 'alpha.cjs'), 'module.exports = 2;\n', 'utf8');
  const evidencePath = writeFixEvidence(repo, 'ev-retry-membership.json', baseFixEvidence({
    modifiedFiles: ['src/unchanged.cjs']
  }));
  const before = headOf(repo);

  const first = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
  assert.equal(first.code, 1, 'the first attempt with an unchanged listed file must be refused');
  assert.doesNotMatch(first.output, /Recorded fix commit/, 'the refused attempt must record no commit');
  assert.equal(headOf(repo), before, 'the refused attempt must not create a commit');
  assert.equal(readFixState(statePath).steps[7].output.codeReview.round, 2, 'the refused attempt must leave the round at 2');

  fs.writeFileSync(path.join(repo, 'src', 'unchanged.cjs'), 'module.exports = 3;\n', 'utf8');
  const second = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
  assert.equal(second.code, 0, 'a corrected retry that changes the listed file must be accepted');
  assert.match(second.output, /Recorded fix commit/, 'the retry must record the fix commit');
  assert.ok(headCommitFiles(repo).includes('src/unchanged.cjs'), 'the retry commit must contain the listed file');
  assert.equal(readFixState(statePath).steps[7].output.codeReview.round, 3, 'the round must advance only once, on the retry');
  assert.match(statusText(repo), /src\/alpha\.cjs/, 'the unlisted dirty file must remain uncommitted');
});

test('00167 AC5: a later failed attempt does not roll back the recorded commit or the advanced round', (t) => {
  const repo = setupFixFinishRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const statePath = writeFixState(repo, { round: 2, findingIds: ['CR-001'], targetFiles: ['src/alpha.cjs'] });
  fs.writeFileSync(path.join(repo, 'src', 'alpha.cjs'), 'module.exports = 2;\n', 'utf8');
  const evidencePath = writeFixEvidence(repo, 'ev-then-stale.json', baseFixEvidence());

  const first = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
  assert.equal(first.code, 0, 'the first attempt must commit and advance');
  const committedSha = headOf(repo);
  assert.equal(readFixState(statePath).steps[7].output.codeReview.round, 3, 'first attempt must reach round 3');

  // Simulate a later fix round whose fixer submitted stale round-2 evidence.
  writeFixState(repo, { round: 3, findingIds: ['CR-002'], targetFiles: ['src/alpha.cjs'] });
  const stalePath = writeFixEvidence(repo, 'ev-stale.json', baseFixEvidence({
    iteration: 2,
    findingsFixed: ['CR-001']
  }));
  const second = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath: stalePath });
  assert.equal(second.code, 1, 'the later stale-evidence attempt must be refused');
  assert.doesNotMatch(second.output, /Recorded fix commit/, 'the later failure must not record another commit');
  assert.equal(headOf(repo), committedSha, 'the recorded commit must survive a later round failure');
  assert.equal(readFixState(statePath).steps[7].output.codeReview.round, 3, 'the advanced round must never roll back');
});

test('00167 AC5: a read-only evidence file is unchanged after fix-finish', (t) => {
  const repo = setupFixFinishRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  writeFixState(repo, { round: 2, findingIds: ['CR-001'], targetFiles: ['src/alpha.cjs'] });
  fs.writeFileSync(path.join(repo, 'src', 'alpha.cjs'), 'module.exports = 2;\n', 'utf8');
  const evidencePath = writeFixEvidence(repo, 'ev-readonly.json', baseFixEvidence());
  fs.chmodSync(evidencePath, 0o444);
  const beforeBytes = fs.readFileSync(evidencePath);

  const { code } = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
  assert.equal(code, 0, 'a read-only evidence file must still be accepted as input');
  assert.deepEqual(fs.readFileSync(evidencePath), beforeBytes, 'fix-finish must never mutate the evidence input');
});

test('00167 AC5: a legacy state without codeReviewState.round uses the exact round-1 fallback', (t) => {
  const repo = setupFixFinishRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const statePath = writeFixState(repo, { omitRound: true, findingIds: ['CR-001'], targetFiles: ['src/alpha.cjs'] });
  const state = readFixState(statePath);
  assert.equal(state.steps[7].output.codeReview.round, undefined, 'fixture must omit round to pin the fallback');
  fs.writeFileSync(path.join(repo, 'src', 'alpha.cjs'), 'module.exports = 2;\n', 'utf8');
  const evidencePath = writeFixEvidence(repo, 'ev-legacy-round.json', baseFixEvidence({ iteration: 1 }));

  const { code } = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
  assert.equal(code, 0, 'legacy state without a round field must still commit');
  assert.equal(
    headCommitMessage(repo),
    reviewEvaluator.formatFixCommitMessage('00167-fix-finish', 1),
    'exact fallback: commit message must use round 1 when codeReviewState.round is absent'
  );
  assert.equal(readFixState(statePath).steps[7].output.codeReview.round, 2, 'exact fallback: round 1 advances to 2');
});

// --- Spec 00214: fixerBaseline exclusion for pre-existing unowned dirt ---

test('00214 AC3: a baseline-dirty file edited by the fixer outside the fence is still rejected', (t) => {
  const repo = setupFixFinishRepo({ extraBaselineFiles: { 'docs/operator-notes.md': 'pre-existing operator dirt\n' } });
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const dirtyRel = 'docs/operator-notes.md';
  fs.writeFileSync(path.join(repo, dirtyRel), 'pending operator change\n', 'utf8');
  const fixerBaseline = implementationRunner.captureDispatchBaseline(repo);
  assert.ok(fixerBaseline.dirty.includes(dirtyRel), 'fixture baseline must capture the dirty operator file');

  writeFixState(repo, {
    round: 2,
    findingIds: ['CR-001'],
    targetFiles: ['src/alpha.cjs'],
    fixerBaseline
  });
  fs.writeFileSync(path.join(repo, 'src', 'alpha.cjs'), 'module.exports = 2;\n', 'utf8');
  fs.writeFileSync(path.join(repo, dirtyRel), 'fixer changed the operator file\n', 'utf8');
  const evidencePath = writeFixEvidence(repo, 'ev-changed-dirty.json', baseFixEvidence({
    modifiedFiles: ['src/alpha.cjs', dirtyRel]
  }));
  const before = headOf(repo);

  const { code, output } = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
  assert.equal(code, 1, 'fixer edit to baseline-dirty out-of-fence file must be rejected');
  assert.match(output, /outside target scope fence/, 'rejection must use the existing scope-fence error');
  assert.match(output, /docs\/operator-notes\.md/, 'violation must name the out-of-fence file');
  assert.equal(headOf(repo), before, 'no fix commit may be created on rejection');
});

test('00214 AC4: legacy state without fixerBaseline still rejects out-of-fence dirt listed by the fixer', (t) => {
  const repo = setupFixFinishRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  fs.mkdirSync(path.join(repo, 'docs'), { recursive: true });
  fs.writeFileSync(path.join(repo, 'docs', 'operator-notes.md'), 'pre-existing operator dirt\n', 'utf8');
  writeFixState(repo, { round: 2, findingIds: ['CR-001'], targetFiles: ['src/alpha.cjs'] });
  const state = readFixState(path.join(repo, '.sdw', 'state', `${FIX_RUN_ID}.state.json`));
  assert.equal(state.steps[7].output.fixerBaseline, undefined, 'fixture must omit fixerBaseline to pin legacy behavior');
  fs.writeFileSync(path.join(repo, 'src', 'alpha.cjs'), 'module.exports = 2;\n', 'utf8');
  const evidencePath = writeFixEvidence(repo, 'ev-legacy-dirty.json', baseFixEvidence({
    modifiedFiles: ['src/alpha.cjs', 'docs/operator-notes.md']
  }));
  const before = headOf(repo);

  const { code, output } = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
  assert.equal(code, 1, 'legacy state must preserve the prior modifiedFiles rejection');
  assert.match(output, /outside target scope fence/, 'legacy rejection must use the existing scope-fence error');
  assert.match(output, /docs\/operator-notes\.md/, 'violation must name the out-of-fence file');
  assert.equal(headOf(repo), before, 'no fix commit may be created on rejection');
});
