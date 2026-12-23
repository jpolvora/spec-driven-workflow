'use strict';

// Fix-round regressions for spec 00203 (run-1797985187253):
// CR-001: Step 4 command-mode evidence validation must treat overflow and
// ordered-step units (coveredAcs []) like cmdTaskFinish does, so empty acIds
// is valid for them instead of failing a successfully finished task.
// CR-002: bin/review-dry-run.cjs must resolve the default target branch only
// from an OPEN pull request for the head branch, never a closed/merged one.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execSync, spawnSync } = require('child_process');

const REVIEW_DRY_RUN = require('../bin/review-dry-run.cjs');
const evidenceValidator = require('../skills/sdw-run/scripts/evidence_validator.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const { installJudgeEnv } = require('./fixtures/judge_env.cjs');

installJudgeEnv();

const REPO_ROOT = path.resolve(__dirname, '..');
const SDW_RUN_SOURCE = fs.readFileSync(path.join(REPO_ROOT, 'skills/sdw-run/scripts/sdw_run.cjs'), 'utf8');

function gitOut(cwd, args) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
  assert.equal(result.status, 0, `git ${args.join(' ')} failed: ${result.stderr}`);
  return String(result.stdout || '').trim();
}

function cleanup(dir) {
  if (dir) fs.rmSync(dir, { recursive: true, force: true });
}

// ---------------------------------------------------------------------------
// CR-001: Step 4 command mode accepts empty acIds from ordered-step units.
// The ordered step naming README.md gets its own unit with coveredAcs [], so
// its command evidence submits acIds []. Before the fix the Step 4 validator
// call passed no orderedStepNumber and rejected that evidence.
// ---------------------------------------------------------------------------
test('CR-001 regression: Step 4 command mode accepts empty acIds for an ordered-step unit', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00203-cr001-'));
  try {
    const specsDir = path.join(root, '.sdw', 'specs');
    fs.mkdirSync(specsDir, { recursive: true });
    const spec = [
      '---',
      'slug: ordered-cmd',
      '---',
      '# Ordered Cmd',
      '',
      'Exercises Step 4 command-mode evidence for an ordered-step unit.',
      '',
      '## Implementation Plan',
      '',
      '### Ordered steps',
      '',
      '1. **Wire it.** Extend `app.cjs` with the helper.',
      '   Done when: the helper is callable.',
      '2. **Document it.** Update `README.md` describing the helper.',
      '   Done when: the notes describe the helper.',
      '',
      '## Acceptance Criteria',
      '- AC1: The system shall update `app.cjs` deterministically.',
      '- AC2: The system shall report the `app.cjs` summary.',
      '',
    ].join('\n');
    fs.writeFileSync(path.join(specsDir, 'ordered-cmd.md'), spec, 'utf8');

    gitOut(root, ['init', '-q', '-b', 'main']);
    gitOut(root, ['config', 'user.email', 'test@example.com']);
    gitOut(root, ['config', 'user.name', 'SDW Test']);
    fs.writeFileSync(path.join(root, 'app.cjs'), '// baseline\n', 'utf8');
    fs.writeFileSync(path.join(root, 'README.md'), '# baseline\n', 'utf8');
    gitOut(root, ['add', '-A']);
    gitOut(root, ['commit', '-qm', 'baseline']);

    const script = [
      "const fs = require('fs');",
      "const prompt = fs.readFileSync(process.env.SDW_PROMPT_FILE, 'utf8');",
      "const emptyAc = /ordered step \\d/i.test(prompt);",
      "fs.appendFileSync('app.cjs', '// touched by ' + process.env.SDW_TASK_ID + '\\n');",
      'fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({',
      "  taskId: process.env.SDW_TASK_ID, status: 'success',",
      "  acIds: emptyAc ? [] : ['AC1', 'AC2'], filesChanged: ['app.cjs'], tests: [], summary: 'command mode'",
      '}));',
    ].join(' ');

    const code = sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/ordered-cmd.md',
      skipReview: true,
      skipPr: true,
      implementation: { mode: 'command', segregateTests: false, command: `node -e "${script.replace(/"/g, '\\"')}"` },
    });

    const state = stateManager.findLatestRunState(root);
    const orderedTask = (state.dagTasks || []).find((task) => task.orderedStepNumber === 2);
    assert.ok(orderedTask, 'fixture plan must carry an ordered-step unit for step 2');
    assert.deepEqual(orderedTask.coveredAcs, [], 'ordered-step unit owns no acceptance criteria');
    assert.equal(code, 0, 'command-mode run must succeed when the ordered-step unit submits empty acIds');
    assert.equal(state.steps[4].status, 'completed', 'Step 4 completes');
    assert.equal(
      state.steps[4].tasks[orderedTask.id] && state.steps[4].tasks[orderedTask.id].status,
      'completed',
      'the ordered-step unit is accepted with empty acIds',
    );
  } finally {
    cleanup(root);
  }
});

// CR-001 overflow branch: planner-produced overflow tasks carry overflowUnit
// with coveredAcs []. The Step 4 validation block (first validateEvidenceFile
// call) must derive the sentinel the same way cmdTaskFinish does, and the
// validator must accept empty acIds under that sentinel while still fencing
// out claimed criteria and keeping plain tasks fail-closed.
test('CR-001 regression: Step 4 validation derives the overflow sentinel like cmdTaskFinish', () => {
  const firstCall = SDW_RUN_SOURCE.indexOf('evidenceValidator.validateEvidenceFile(');
  const secondCall = SDW_RUN_SOURCE.indexOf('evidenceValidator.validateEvidenceFile(', firstCall + 1);
  assert.ok(firstCall > -1 && secondCall > firstCall, 'both validateEvidenceFile call sites exist');
  const step4Block = SDW_RUN_SOURCE.slice(Math.max(0, firstCall - 2200), firstCall + 900);

  assert.match(step4Block, /overflowUnit === true/, 'Step 4 block reads the overflowUnit flag');
  assert.match(step4Block, /exact files overflow/i, 'Step 4 block keeps the legacy overflow title inference');
  assert.match(
    step4Block,
    /orderedStepNumber:\s*hasStep4OrderedStep \? step4OrderedStepNumber : \(isStep4OverflowTask \? 0 : undefined\)/,
    'Step 4 passes the ordered-step number or the overflow 0 sentinel',
  );

  const baseEvidence = {
    taskId: 'task-9-impl',
    status: 'success',
    filesChanged: ['package.json'],
    tests: [{ name: 'fixture', status: 'passed' }],
    summary: 'overflow unit done',
  };
  const emptyAc = { ...baseEvidence, acIds: [] };
  const overflowOptions = {
    expectedTaskId: 'task-9-impl',
    specAcs: ['AC1'],
    assignedAcIds: [],
    orderedStepNumber: 0,
    projectRoot: REPO_ROOT,
  };
  assert.equal(
    evidenceValidator.validateEvidence(emptyAc, overflowOptions).valid,
    true,
    'overflow sentinel accepts empty acIds',
  );
  const claimedAc = evidenceValidator.validateEvidence({ ...baseEvidence, acIds: ['AC1'] }, overflowOptions);
  assert.equal(claimedAc.valid, false, 'overflow unit claiming an AC stays outside its empty fence');
  assert.equal(
    evidenceValidator.validateEvidence(emptyAc, { ...overflowOptions, orderedStepNumber: undefined }).valid,
    false,
    'plain AC-assigned tasks keep the fail-closed empty-acIds rule',
  );
});

// ---------------------------------------------------------------------------
// CR-002: resolvePrBaseTargetBranch uses `gh pr list --state open`, so a
// branch whose only PR is closed/merged keeps the documented fallback
// (null here) instead of adopting the closed PR base.
// ---------------------------------------------------------------------------
function createGhStubDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00203-gh-stub-'));
  const script = [
    '#!/bin/sh',
    'mode="${SDW_FIX_GH_MODE:-open}"',
    'if [ "$mode" = "fail" ]; then exit 1; fi',
    'args="$*"',
    'case "$args" in',
    '  *"pr view"*) printf "closed-base\\n" ;;',
    '  *"pr list"*)',
    '    case "$args" in',
    '      *"--state open"*|*"--state=open"*)',
    '        case "$mode" in',
    '          open) printf "develop\\n" ;;',
    '          prefixed) printf "refs/heads/release/x\\n" ;;',
    '          none-null) printf "null\\n" ;;',
    '          invalid) printf "../evil\\n" ;;',
    '          *) printf "\\n" ;;',
    '        esac',
    '        ;;',
    '      *) printf "closed-base\\n" ;;',
    '    esac',
    '    ;;',
    'esac',
    'exit 0',
    '',
  ].join('\n');
  const ghPath = path.join(dir, 'gh');
  fs.writeFileSync(ghPath, script, 'utf8');
  fs.chmodSync(ghPath, 0o755);
  return dir;
}

function createBranchRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00203-repo-'));
  gitOut(dir, ['init', '-q', '-b', 'main']);
  gitOut(dir, ['config', 'user.email', 'test@example.com']);
  gitOut(dir, ['config', 'user.name', 'SDW Test']);
  fs.writeFileSync(path.join(dir, 'README.md'), '# test\n', 'utf8');
  gitOut(dir, ['add', 'README.md']);
  gitOut(dir, ['commit', '-qm', 'init']);
  gitOut(dir, ['checkout', '-qb', 'feature/fix-test']);
  return dir;
}

test('CR-002 regression: only an open PR supplies the default target branch', () => {
  const stubDir = createGhStubDir();
  const repo = createBranchRepo();
  try {
    const resolveForMode = (mode) => {
      const env = { ...process.env, PATH: `${stubDir}${path.delimiter}${process.env.PATH || ''}`, SDW_FIX_GH_MODE: mode };
      delete env.NODE_TEST_CONTEXT;
      return REVIEW_DRY_RUN.resolvePrBaseTargetBranch(env, repo);
    };

    assert.equal(resolveForMode('open'), 'refs/heads/develop', 'open PR base wins over the closed-PR base the stub reports for pr view');
    assert.equal(resolveForMode('prefixed'), 'refs/heads/release/x', 'an already-qualified base ref passes through');
    assert.equal(resolveForMode('none'), null, 'no open PR keeps the fallback instead of a closed PR base');
    assert.equal(resolveForMode('none-null'), null, "jq 'null' for an empty open list is not a branch name");
    assert.equal(resolveForMode('fail'), null, 'gh failure keeps the fallback');
    assert.equal(resolveForMode('invalid'), null, 'an invalid base ref keeps the fallback');
  } finally {
    cleanup(stubDir);
    cleanup(repo);
  }
});
