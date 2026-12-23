'use strict';

// Spec 00214: pre-existing unowned dirt captured at review submit as
// fixerBaseline is ignored at review fix-finish while unchanged, but a fixer
// edit to that dirt outside the target fence is still rejected.

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execSync } = require('node:child_process');

const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');

const RUN_ID = 'run-214-dirty-baseline';
const SPEC_SLUG = '00214-sdw-run-review-fix-dirty-baseline';

function setupRepo() {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-214-dirty-'));
  execSync('git init -q', { cwd: repo, stdio: 'ignore' });
  execSync('git config user.email "tester@sdw.org"', { cwd: repo, stdio: 'ignore' });
  execSync('git config user.name "SDW Tester"', { cwd: repo, stdio: 'ignore' });
  fs.mkdirSync(path.join(repo, '.sdw', 'state'), { recursive: true });
  fs.mkdirSync(path.join(repo, '.sdw', 'specs'), { recursive: true });
  fs.mkdirSync(path.join(repo, 'src'), { recursive: true });
  fs.mkdirSync(path.join(repo, 'tests'), { recursive: true });
  fs.mkdirSync(path.join(repo, 'docs'), { recursive: true });
  fs.writeFileSync(path.join(repo, '.sdw', 'specs', `${SPEC_SLUG}.md`), '# fixture spec\n', 'utf8');
  fs.writeFileSync(path.join(repo, '.sdw', 'config.json'), JSON.stringify({
    enableTestingFeatures: false,
    securityChecksEnabled: false,
    implementation: { testPatterns: ['tests/**'] }
  }, null, 2), 'utf8');
  fs.writeFileSync(path.join(repo, 'src', 'alpha.cjs'), 'module.exports = 1;\n', 'utf8');
  fs.writeFileSync(path.join(repo, 'tests', 'alpha.test.cjs'), "require('../src/alpha.cjs');\n", 'utf8');
  fs.writeFileSync(path.join(repo, 'docs', 'operator-notes.md'), 'operator pending work\n', 'utf8');
  fs.writeFileSync(path.join(repo, 'docs', 'obsolete.md'), 'to be deleted by operator\n', 'utf8');
  execSync('git add -A', { cwd: repo, stdio: 'ignore' });
  execSync('git commit -qm baseline', { cwd: repo, stdio: 'ignore' });
  return repo;
}

function writeReviewState(repo, { runId = RUN_ID, round = 1 } = {}) {
  const statePath = path.join(repo, '.sdw', 'state', `${runId}.state.json`);
  const state = {
    runId,
    specSlug: SPEC_SLUG,
    specPath: `.sdw/specs/${SPEC_SLUG}.md`,
    status: 'paused',
    steps: {
      7: {
        name: 'code_review',
        status: 'awaiting_review',
        output: {
          codeReview: {
            mode: 'subagent',
            round,
            maxIterations: 5,
            status: 'awaiting_review',
            rounds: []
          }
        }
      }
    }
  };
  fs.writeFileSync(statePath, JSON.stringify(state, null, 2), 'utf8');
  return statePath;
}

function writeFixStateWithoutBaseline(repo, { runId = RUN_ID, round = 1 } = {}) {
  const statePath = path.join(repo, '.sdw', 'state', `${runId}.state.json`);
  const state = {
    runId,
    specSlug: SPEC_SLUG,
    specPath: `.sdw/specs/${SPEC_SLUG}.md`,
    status: 'paused',
    steps: {
      7: {
        name: 'code_review',
        status: 'awaiting_review_fix',
        output: {
          codeReview: {
            mode: 'subagent',
            round,
            maxIterations: 5,
            status: 'awaiting_review_fix',
            findings: [{ id: 'CR-001' }]
          },
          fixerEnvelope: { targetFiles: ['src/alpha.cjs'] }
        }
      }
    }
  };
  fs.writeFileSync(statePath, JSON.stringify(state, null, 2), 'utf8');
  return statePath;
}

function writeReport(repo) {
  const reportPath = path.join(repo, '.sdw', 'state', 'review-report.json');
  fs.writeFileSync(reportPath, JSON.stringify({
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
    }]
  }, null, 2), 'utf8');
  return reportPath;
}

function writeEvidence(repo, name, overrides = {}) {
  const evidencePath = path.join(repo, '.sdw', 'state', name);
  fs.writeFileSync(evidencePath, JSON.stringify({
    runId: RUN_ID,
    iteration: 1,
    findingsFixed: ['CR-001'],
    modifiedFiles: ['src/alpha.cjs'],
    verification: { passed: true, commands: ['node -e "process.exit(0)"'] },
    summary: 'fixed alpha',
    ...overrides
  }, null, 2), 'utf8');
  return evidencePath;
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

function headOf(repo) {
  return execSync('git rev-parse HEAD', { cwd: repo, encoding: 'utf8' }).trim();
}

function headCommitFiles(repo) {
  return execSync('git show --pretty=format: --name-only HEAD', { cwd: repo, encoding: 'utf8' })
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);
}

function statusShort(repo) {
  return execSync('git status --short', { cwd: repo, encoding: 'utf8' });
}

function sha256File(repo, rel) {
  return crypto.createHash('sha256').update(fs.readFileSync(path.join(repo, rel))).digest('hex');
}

test('00214 AC1: review submit records pre-existing dirty paths and content hashes as fixerBaseline', (t) => {
  const repo = setupRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const statePath = writeReviewState(repo);

  // Pre-existing unowned dirt: operator notes and a pending config.json edit.
  fs.writeFileSync(path.join(repo, 'docs', 'operator-notes.md'), 'operator pending work\nplus pending note\n', 'utf8');
  fs.writeFileSync(path.join(repo, '.sdw', 'config.json'),
    `${JSON.stringify({ enableTestingFeatures: false, securityChecksEnabled: false, implementation: { testPatterns: ['tests/**'] } }, null, 2)}\n`,
    'utf8');

  const reportPath = writeReport(repo);
  const { result: code, output } = captureConsole(() => sdwRun.cmdReviewSubmit({
    root: repo,
    runId: RUN_ID,
    reportPath
  }));
  assert.equal(code, 0, `review submit must dispatch the fixer:\n${output}`);

  const saved = JSON.parse(fs.readFileSync(statePath, 'utf8'));
  const output7 = saved.steps[7].output;
  assert.equal(saved.steps[7].status, 'awaiting_review_fix', 'step 7 must await fixer evidence');
  assert.ok(output7.fixerBaseline && typeof output7.fixerBaseline === 'object', 'fixerBaseline must be persisted in run state');
  assert.ok(Array.isArray(output7.fixerBaseline.dirty), 'fixerBaseline.dirty must be an array');
  assert.ok(output7.fixerBaseline.hashes && typeof output7.fixerBaseline.hashes === 'object', 'fixerBaseline.hashes must be a map');
  assert.ok(output7.fixerBaseline.dirty.includes('docs/operator-notes.md'), 'dirty list must include the modified operator notes');
  assert.ok(output7.fixerBaseline.dirty.includes('.sdw/config.json'), 'dirty list must include the pending config edit');
  assert.equal(output7.fixerBaseline.hashes['docs/operator-notes.md'], sha256File(repo, 'docs/operator-notes.md'),
    'baseline hash must match the pre-fixer content hash');
  assert.equal(output7.fixerBaseline.hashes['.sdw/config.json'], sha256File(repo, '.sdw/config.json'),
    'baseline hash must match the pending config edit hash');
});

test('00214 AC2/AC5: fix-finish excludes unchanged baseline dirt from validation and commit and leaves it dirty', (t) => {
  const repo = setupRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  writeReviewState(repo);
  fs.writeFileSync(path.join(repo, 'docs', 'operator-notes.md'), 'operator pending work\nplus pending note\n', 'utf8');
  const dirtyContent = fs.readFileSync(path.join(repo, 'docs', 'operator-notes.md'), 'utf8');
  const reportPath = writeReport(repo);
  assert.equal(sdwRun.cmdReviewSubmit({ root: repo, runId: RUN_ID, reportPath }), 0, 'review submit must succeed');

  // Fixer changes the in-scope target only; evidence also lists the untouched operator dirt.
  fs.writeFileSync(path.join(repo, 'src', 'alpha.cjs'), 'module.exports = 2;\n', 'utf8');
  const evidencePath = writeEvidence(repo, 'fix-evidence.json', {
    modifiedFiles: ['src/alpha.cjs', 'docs/operator-notes.md']
  });
  const before = headOf(repo);
  const { result: code, output } = captureConsole(() => sdwRun.cmdReviewFixFinish({
    root: repo,
    runId: RUN_ID,
    evidencePath
  }));
  assert.equal(code, 0, `fix-finish must accept unchanged baseline dirt:\n${output}`);
  assert.match(output, /Recorded fix commit/, 'fix-finish must record the in-scope fix commit');
  const after = headOf(repo);
  assert.notEqual(after, before, 'fix-finish must create the fix commit');
  const committed = headCommitFiles(repo);
  assert.deepEqual(committed, ['src/alpha.cjs'], 'fix commit must contain only the in-scope changed file');
  assert.ok(!committed.includes('docs/operator-notes.md'), 'unchanged pre-existing dirt must not be committed');
  assert.match(statusShort(repo), /M docs\/operator-notes\.md/,
    'unchanged pre-existing dirt must remain modified in the working tree');
  assert.equal(fs.readFileSync(path.join(repo, 'docs', 'operator-notes.md'), 'utf8'), dirtyContent,
    'pre-existing dirt content must remain untouched');
  const state = JSON.parse(fs.readFileSync(path.join(repo, '.sdw', 'state', `${RUN_ID}.state.json`), 'utf8'));
  assert.equal(state.steps[7].output.codeReview.round, 2, 'successful fix-finish must advance the review round');
});

test('00214 AC2/AC5: fix-finish filters status-file candidates when evidence omits modifiedFiles', (t) => {
  const repo = setupRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  writeReviewState(repo);
  fs.writeFileSync(path.join(repo, 'docs', 'operator-notes.md'), 'operator pending work\nplus pending note\n', 'utf8');
  const reportPath = writeReport(repo);
  assert.equal(sdwRun.cmdReviewSubmit({ root: repo, runId: RUN_ID, reportPath }), 0, 'review submit must succeed');

  fs.writeFileSync(path.join(repo, 'src', 'alpha.cjs'), 'module.exports = 2;\n', 'utf8');
  const evidencePath = writeEvidence(repo, 'fix-evidence-status.json', { modifiedFiles: [] });
  const { result: code, output } = captureConsole(() => sdwRun.cmdReviewFixFinish({
    root: repo,
    runId: RUN_ID,
    evidencePath
  }));
  assert.equal(code, 0, `fix-finish must ignore unchanged status dirt:\n${output}`);
  assert.deepEqual(headCommitFiles(repo), ['src/alpha.cjs'], 'status-derived candidates must commit only the in-scope change');
  assert.match(statusShort(repo), /M docs\/operator-notes\.md/, 'pre-existing status dirt must stay dirty');
});

test('00214 AC2 edge: unchanged baseline deletion (null hash) is excluded and stays deleted', (t) => {
  const repo = setupRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  writeReviewState(repo);
  fs.rmSync(path.join(repo, 'docs', 'obsolete.md'));
  const reportPath = writeReport(repo);
  assert.equal(sdwRun.cmdReviewSubmit({ root: repo, runId: RUN_ID, reportPath }), 0, 'review submit must succeed');

  fs.writeFileSync(path.join(repo, 'src', 'alpha.cjs'), 'module.exports = 3;\n', 'utf8');
  const evidencePath = writeEvidence(repo, 'fix-evidence-deleted.json', {
    modifiedFiles: ['src/alpha.cjs', 'docs/obsolete.md']
  });
  const { result: code, output } = captureConsole(() => sdwRun.cmdReviewFixFinish({
    root: repo,
    runId: RUN_ID,
    evidencePath
  }));
  assert.equal(code, 0, `unchanged baseline deletion must not block fix-finish:\n${output}`);
  assert.deepEqual(headCommitFiles(repo), ['src/alpha.cjs'], 'baseline deletion must not be staged or committed');
  assert.equal(fs.existsSync(path.join(repo, 'docs', 'obsolete.md')), false, 'deleted operator file must stay deleted');
});

test('00214 AC3: fixer edit to a baseline-dirty file outside the fence is rejected', (t) => {
  const repo = setupRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  writeReviewState(repo);
  fs.writeFileSync(path.join(repo, 'docs', 'operator-notes.md'), 'operator pending work\nplus pending note\n', 'utf8');
  const reportPath = writeReport(repo);
  assert.equal(sdwRun.cmdReviewSubmit({ root: repo, runId: RUN_ID, reportPath }), 0, 'review submit must succeed');

  // Fixer edits the baseline-dirty out-of-fence file (hash changes) and the target.
  fs.writeFileSync(path.join(repo, 'src', 'alpha.cjs'), 'module.exports = 2;\n', 'utf8');
  fs.writeFileSync(path.join(repo, 'docs', 'operator-notes.md'), 'fixer touched operator file\n', 'utf8');
  const evidencePath = writeEvidence(repo, 'fix-evidence-changed-dirt.json', {
    modifiedFiles: ['src/alpha.cjs', 'docs/operator-notes.md']
  });
  const before = headOf(repo);
  const { result: code, output } = captureConsole(() => sdwRun.cmdReviewFixFinish({
    root: repo,
    runId: RUN_ID,
    evidencePath
  }));
  assert.equal(code, 1, 'a changed baseline-dirty out-of-fence file must be rejected');
  assert.match(output, /outside target scope fence/, 'rejection must use the existing scope-fence error');
  assert.match(output, /docs\/operator-notes\.md/, 'violation must name the out-of-fence file');
  assert.equal(headOf(repo), before, 'rejected fix-finish must create no commit');
  const state = JSON.parse(fs.readFileSync(path.join(repo, '.sdw', 'state', `${RUN_ID}.state.json`), 'utf8'));
  assert.equal(state.steps[7].output.codeReview.round, 1, 'rejected fix-finish must keep the round');
});

test('00214 AC3: fixer new out-of-fence file is rejected even with a baseline', (t) => {
  const repo = setupRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  writeReviewState(repo);
  fs.writeFileSync(path.join(repo, 'docs', 'operator-notes.md'), 'operator pending work\nplus pending note\n', 'utf8');
  const reportPath = writeReport(repo);
  assert.equal(sdwRun.cmdReviewSubmit({ root: repo, runId: RUN_ID, reportPath }), 0, 'review submit must succeed');

  fs.writeFileSync(path.join(repo, 'src', 'alpha.cjs'), 'module.exports = 2;\n', 'utf8');
  fs.writeFileSync(path.join(repo, 'docs', 'new-out-of-fence.md'), 'fixer added this\n', 'utf8');
  const evidencePath = writeEvidence(repo, 'fix-evidence-new-file.json', {
    modifiedFiles: ['src/alpha.cjs', 'docs/new-out-of-fence.md']
  });
  const before = headOf(repo);
  const { result: code, output } = captureConsole(() => sdwRun.cmdReviewFixFinish({
    root: repo,
    runId: RUN_ID,
    evidencePath
  }));
  assert.equal(code, 1, 'a new out-of-fence file must still be rejected');
  assert.match(output, /outside target scope fence/, 'rejection must use the existing scope-fence error');
  assert.match(output, /docs\/new-out-of-fence\.md/, 'violation must name the new out-of-fence file');
  assert.equal(headOf(repo), before, 'rejected fix-finish must create no commit');
});

test('00214 AC4: legacy state without fixerBaseline preserves the modifiedFiles rejection behavior', (t) => {
  const repo = setupRepo();
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  writeFixStateWithoutBaseline(repo);
  fs.writeFileSync(path.join(repo, 'src', 'alpha.cjs'), 'module.exports = 2;\n', 'utf8');
  fs.writeFileSync(path.join(repo, 'docs', 'operator-notes.md'), 'operator pending work\nplus pending note\n', 'utf8');
  const evidencePath = writeEvidence(repo, 'fix-evidence-legacy.json', {
    findingsFixed: [],
    modifiedFiles: ['src/alpha.cjs', 'docs/operator-notes.md']
  });
  const before = headOf(repo);
  const { result: code, output } = captureConsole(() => sdwRun.cmdReviewFixFinish({
    root: repo,
    runId: RUN_ID,
    evidencePath
  }));
  assert.equal(code, 1, 'legacy state without a baseline must still reject out-of-fence dirt listed in modifiedFiles');
  assert.match(output, /outside target scope fence/, 'rejection must use the existing scope-fence error');
  assert.match(output, /docs\/operator-notes\.md/, 'violation must name the out-of-fence file');
  assert.equal(headOf(repo), before, 'rejected legacy fix-finish must create no commit');
});
