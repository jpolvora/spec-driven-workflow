'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const evidenceValidator = require('../skills/sdw-run/scripts/evidence_validator.cjs');
const implementationRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');
const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');

// Spec 027: wire the deterministic judge stub for unattended runs past Step 4.
require('./fixtures/judge_env.cjs').installJudgeEnv();

function setupTestRepo() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-impl-test-'));
  execSync('git init', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.name "SDW Tester"', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git config user.email "tester@sdw.org"', { cwd: tmpDir, stdio: 'ignore' });

  // Baseline SDW workspace
  sdwConfig.cmdInit({ root: tmpDir, force: true });
  fs.writeFileSync(path.join(tmpDir, '.gitignore'), '.sdw/state/*\n!.sdw/state/.gitkeep\n.sdw/worktrees/\n', 'utf8');

  // Initial commit
  fs.writeFileSync(path.join(tmpDir, 'package.json'), JSON.stringify({ name: 'test-impl-project', version: '1.0.0' }, null, 2), 'utf8');
  execSync('git add -A', { cwd: tmpDir, stdio: 'ignore' });
  execSync('git commit -m "initial commit"', { cwd: tmpDir, stdio: 'ignore' });

  return tmpDir;
}

function createTestSpec(repoRoot, slug, acCount = 2) {
  const specsDir = path.join(repoRoot, '.sdw', 'specs');
  if (!fs.existsSync(specsDir)) fs.mkdirSync(specsDir, { recursive: true });

  const specPath = path.join(specsDir, `${slug}.md`);
  let acsText = '';
  for (let i = 1; i <= acCount; i++) {
    acsText += `- AC${i}: The system shall satisfy acceptance condition ${i} for ${slug}.\n`;
  }

  const content = `---
id: null
slug: ${slug}
title: "Feature ${slug}"
source: local

status: draft
specDate: 2026-10-19
---

# Feature ${slug}

Implementation test specification for ${slug}.
Affects file: src/${slug}.cjs

### Design Intent
Architectural intent for ${slug}.

## Implementation Plan

## Acceptance Criteria
${acsText}
## Notes
Notes for ${slug}.

## Out of Scope
| Feature | Reason |
|---|---|
| None | None |

## Assumptions & Open Questions
| Assumption | Chosen default | Rationale | Confirmed |
|---|---|---|---|
| None | None | None | y |

## Definition of Ready (DoR)
| Readiness Item | Requirement | Verification Method |
|---|---|---|
| None | None | None |

## Validation & Observation Notes
### Telemetry & Observable Signals
None.

### Negative & Failing Test Scenarios
- AC1-ERR: If invalid, then fail.
`;

  fs.writeFileSync(specPath, content, 'utf8');
  return specPath;
}

// ---------------------------------------------------------------------------
// AC1 - AC5: Handoff Mode Default, Task Prompts, Pause State, Exit Code 4
// ---------------------------------------------------------------------------
test('Spec 028 AC1, AC2, AC4, AC5, AC14, AC15, AC29: subagent mode dispatches exactly one task and pauses', () => {
  const tmpDir = setupTestRepo();
  try {
    createTestSpec(tmpDir, 'dispatch-demo', 2);

    const exitCode = sdwRun.cmdRun({
      root: tmpDir,
      specPath: '.sdw/specs/dispatch-demo.md',
      skipReview: true,
      skipPr: true
    });

    assert.equal(exitCode, 4, 'Subagent mode pauses with exit code 4 (AC29)');

    const state = stateManager.findLatestRunState(tmpDir);
    assert.equal(state.status, 'paused', 'Run status must be paused');
    assert.equal(state.steps[4].status, 'awaiting_implementation', 'Step 4 awaits implementation');

    const dispatch = state.steps[4].dispatch;
    assert.ok(dispatch.activeTaskId, 'A task is dispatched (AC5)');
    assert.equal(dispatch.sequence, 1, 'The first dispatch has sequence 1');
    assert.ok(dispatch.dispatchedAt, 'The dispatch timestamp is recorded');

    const dispatchedTasks = Object.values(state.steps[4].tasks).filter(task => task.status === 'dispatched');
    assert.equal(dispatchedTasks.length, 1, 'Exactly one task is in flight');

    const task = state.steps[4].tasks[dispatch.activeTaskId];
    assert.ok(task.promptPath, 'The dispatched task records its prompt path (AC14)');
    assert.ok(task.evidencePath, 'The dispatched task records its evidence path');

    const absPromptPath = path.resolve(tmpDir, task.promptPath);
    assert.ok(fs.existsSync(absPromptPath), 'The prompt file is rendered before the task is marked dispatched (AC14)');

    const promptContent = fs.readFileSync(absPromptPath, 'utf8');
    [
      '## Task Context',
      '## Assigned Acceptance Criteria',
      '## Target Files',
      '## Scope Fence',
      '## Prohibited Actions',
      '## Evidence Schema',
      '## Report Contract',
      '## Finish Command'
    ].forEach(section => {
      assert.ok(promptContent.includes(section), `Prompt contains ${section} (AC18-AC23)`);
    });
    assert.ok(promptContent.includes('Do not spawn subagents'), 'Prompt forbids recursive subagents (AC20)');
    assert.ok(promptContent.includes('git commit'), 'Prompt forbids git mutation (AC19)');
    assert.ok(!promptContent.includes('"status": "passed"'), 'The evidence template never pre-fills a passing test (AC22)');
    assert.ok(promptContent.includes('"status": ""'), 'The evidence status is not pre-filled (AC22, AC25)');
    assert.ok(promptContent.includes('`partial`') && promptContent.includes('`blocked`'), 'Allowed status values are documented (AC25)');
    // 00190: this is a subagent-mode dispatch, so the terminal section is
    // host-addressed. The worker must not receive a runnable finish command;
    // the parent submits `task finish` after the worker reports.
    assert.ok(!promptContent.includes('task finish --run-id'),
      'a subagent prompt carries no runnable task finish command; the host owns submission (00190 AC1)');
    assert.ok(promptContent.includes('parent submits `task finish`'),
      'a subagent prompt names the parent as the submitting owner (00190 AC1)');
    assert.ok(promptContent.includes('sdw-rules'), 'The prompt requires the shared sdw-rules skill');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// AC6 - AC9: Task Finish Subcommand & Evidence Validation
// ---------------------------------------------------------------------------
test('AC6, AC7, AC8, AC9: task finish subcommand validates evidence schema, rejects invalid paths & missing dependencies', () => {
  const tmpDir = setupTestRepo();
  try {
    createTestSpec(tmpDir, 'task-finish-demo', 2);

    // Run to step 4 handoff
    sdwRun.cmdRun({
      root: tmpDir,
      specPath: '.sdw/specs/task-finish-demo.md',
      skipReview: true,
      skipPr: true
    });

    const state = stateManager.findLatestRunState(tmpDir);
    const taskId = Object.keys(state.steps[4].tasks)[0];

    // AC7: Reject missing required fields
    const invalidEvidence1 = {
      taskId,
      // missing acIds, filesChanged, summary
    };
    const evPath1 = path.join(tmpDir, 'invalid1.json');
    fs.writeFileSync(evPath1, JSON.stringify(invalidEvidence1), 'utf8');

    const code1 = sdwRun.cmdTaskFinish({
      root: tmpDir,
      runId: state.runId,
      taskId,
      evidencePath: 'invalid1.json'
    });
    assert.equal(code1, 1, 'Must reject evidence missing required fields (AC7)');

    // AC7: Reject directory traversal and absolute paths in filesChanged
    const invalidEvidence2 = {
      taskId,
      acIds: ['AC1'],
      filesChanged: ['../secret.txt', '/etc/passwd', '.git/config'],
      summary: 'exploit'
    };
    const evPath2 = path.join(tmpDir, 'invalid2.json');
    fs.writeFileSync(evPath2, JSON.stringify(invalidEvidence2), 'utf8');

    const code2 = sdwRun.cmdTaskFinish({
      root: tmpDir,
      runId: state.runId,
      taskId,
      evidencePath: 'invalid2.json'
    });
    assert.equal(code2, 1, 'Must reject evidence with invalid file paths (AC7)');

    // AC8: Reject unknown AC IDs
    const invalidEvidence3 = {
      taskId,
      acIds: ['AC999'],
      filesChanged: ['package.json'],
      summary: 'unknown AC'
    };
    const evPath3 = path.join(tmpDir, 'invalid3.json');
    fs.writeFileSync(evPath3, JSON.stringify(invalidEvidence3), 'utf8');

    const code3 = sdwRun.cmdTaskFinish({
      root: tmpDir,
      runId: state.runId,
      taskId,
      evidencePath: 'invalid3.json'
    });
    assert.equal(code3, 1, 'Must reject evidence with unknown AC IDs (AC8)');

    // AC9: Reject completion when DAG dependency is not completed
    const multiTaskSpec = path.join(tmpDir, '.sdw', 'specs', 'multi-dep.md');
    fs.writeFileSync(multiTaskSpec, `---
slug: multi-dep
---
# Multi Dep

Fixture specification for dependent tasks.

## Implementation Plan

## Acceptance Criteria
- AC1: The system shall run first task.
- AC2: The system shall run second task.
- AC3: The system shall run third task.
- AC4: The system shall run fourth task.
- AC5: The system shall run fifth task.
- AC6: The system shall run sixth task.
`);

    sdwRun.cmdRun({
      root: tmpDir,
      specPath: '.sdw/specs/multi-dep.md',
      skipReview: true,
      skipPr: true
    });

    const multiState = stateManager.findLatestRunState(tmpDir);
    const plan = multiState.steps[3].output;
    const taskWithDeps = plan.tasks.find(t => t.dependencies && t.dependencies.length > 0);

    if (taskWithDeps) {
      // Modify a file so changes exist
      fs.writeFileSync(path.join(tmpDir, 'package.json'), JSON.stringify({ updated: true }, null, 2), 'utf8');

      const depEvidence = {
        taskId: taskWithDeps.id,
        acIds: taskWithDeps.coveredAcs,
        filesChanged: ['package.json'],
        summary: 'premature finish'
      };
      const depEvPath = path.join(tmpDir, 'dep-ev.json');
      fs.writeFileSync(depEvPath, JSON.stringify(depEvidence), 'utf8');

      const depCode = sdwRun.cmdTaskFinish({
        root: tmpDir,
        runId: multiState.runId,
        taskId: taskWithDeps.id,
        evidencePath: 'dep-ev.json'
      });
      assert.equal(depCode, 1, 'Must reject task finish when DAG dependencies are uncompleted (AC9)');
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// AC10 - AC15: Worktree Creation, Change Verification, Cherry-pick & Cleanup
// ---------------------------------------------------------------------------
test('AC10, AC11, AC12, AC13, AC14, AC15: Worktree lifecycle, change detection, cherry-pick integration & cleanup', () => {
  const tmpDir = setupTestRepo();
  try {
    const runId = 'run-wt-test';
    const taskId = 'task-wt-1';

    // AC10: Create worktree
    const wtInfo = implementationRunner.createTaskWorktree(tmpDir, runId, taskId);
    assert.ok(fs.existsSync(wtInfo.worktreeAbs), 'Worktree directory must exist (AC10)');

    // AC14: Check changes on unchanged worktree -> returns false
    const unchanged = implementationRunner.checkTaskChanges(tmpDir, wtInfo.worktreeAbs, ['new-file.cjs']);
    assert.equal(unchanged, false, 'checkTaskChanges returns false when no changes exist (AC14)');

    // Author changes inside worktree
    const newFileAbs = path.join(wtInfo.worktreeAbs, 'new-file.cjs');
    fs.writeFileSync(newFileAbs, 'module.exports = "hello from worktree";\n', 'utf8');

    // AC14: Check changes on modified worktree -> returns true
    const changed = implementationRunner.checkTaskChanges(tmpDir, wtInfo.worktreeAbs, ['new-file.cjs']);
    assert.equal(changed, true, 'checkTaskChanges returns true when changes exist (AC14)');

    // AC11, AC12, AC13: Integrate task worktree into primary tree
    const integration = implementationRunner.integrateTaskWorktree({
      targetRoot: tmpDir,
      specSlug: 'wt-test',
      taskId,
      taskWorktreeAbs: wtInfo.worktreeAbs,
      taskWorktreeRel: wtInfo.worktreeRel,
      taskBranch: wtInfo.branch
    });

    assert.ok(integration.commitSha, 'Integration returns commit SHA (AC11)');
    assert.equal(integration.integrated, true);

    // AC12: File must now exist in primary tree via cherry-pick
    const primaryFile = path.join(tmpDir, 'new-file.cjs');
    assert.ok(fs.existsSync(primaryFile), 'Cherry-picked file must exist in primary tree (AC12)');
    assert.equal(fs.readFileSync(primaryFile, 'utf8').trim(), 'module.exports = "hello from worktree";');

    // AC13: Worktree directory must be removed after integration
    assert.equal(fs.existsSync(wtInfo.worktreeAbs), false, 'Worktree directory must be removed after integration (AC13)');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// AC16: Non-testable Tasks Allowed with Empty tests: [] Array
// ---------------------------------------------------------------------------
test('AC16: Non-testable task evidence accepted with empty tests: [] array', () => {
  const tmpDir = setupTestRepo();
  try {
    const validEvidence = {
      taskId: 'task-doc-1',
      acIds: ['AC1'],
      filesChanged: ['package.json'],
      tests: [],
      summary: 'Documentation or non-testable configuration task'
    };

    const validation = evidenceValidator.validateEvidence(validEvidence, {
      expectedTaskId: 'task-doc-1',
      specAcs: [{ id: 'AC1', text: 'Some AC' }],
      projectRoot: tmpDir
    });

    assert.equal(validation.valid, true, 'Evidence with empty tests array must be valid (AC16)');
    assert.deepEqual(validation.data.tests, [], 'Tests array preserved as empty array');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// AC17 - AC22: Build and Test Verification Gates
// ---------------------------------------------------------------------------
test('AC17, AC18, AC19, AC20, AC21, AC22: Verification gates run build/test, record state, halt on failure', () => {
  const tmpDir = setupTestRepo();
  try {
    createTestSpec(tmpDir, 'gate-spec', 1);

    // Configure failing build gate
    const cfgPath = path.join(tmpDir, '.sdw', 'config.json');
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    cfg.implementation = {
      mode: 'command',
      segregateTests: false,
      command: 'node -e "const fs = require(\'fs\'); fs.writeFileSync(\'gate-task.txt\', \'done\'); fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({ taskId: process.env.SDW_TASK_ID, acIds: [\'AC1\'], filesChanged: [\'gate-task.txt\'], summary: \'done\' }));"'
    };
    cfg.verification = {
      buildCommand: 'node -e "console.error(\'build error\'); process.exit(1);"',
      testCommand: null
    };
    fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');

    const exitCode = sdwRun.cmdRun({
      root: tmpDir,
      specPath: '.sdw/specs/gate-spec.md',
      skipReview: true,
      skipPr: true
    });

    assert.equal(exitCode, 1, 'Workflow must exit with code 1 when build verification gate fails (AC17)');

    const state = stateManager.findLatestRunState(tmpDir);
    assert.equal(state.status, 'failed');
    assert.equal(state.steps[4].status, 'failed');
    assert.ok(state.steps[4].gates.build, 'Build gate recorded');
    assert.equal(state.steps[4].gates.build.status, 'failed');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// AC23 - AC24: Evidence-Based Conformance Scoring & Closed Failure
// ---------------------------------------------------------------------------
test('Spec 027: Conformance score derives from judge verdicts and fails closed with 0 when no ACs exist', () => {
  const tmpDir = setupTestRepo();
  try {
    const specWithAcs = `## Acceptance Criteria
- AC1: First criterion.
- AC2: Second criterion.
- AC3: Third criterion.
- AC4: Fourth criterion.
`;
    const acs = dagPlanner.parseAcceptanceCriteria(specWithAcs);

    // Two of four criteria verified by the judge => round(2/4 * 10) = 5
    const partialVerdict = {
      score: 5,
      verdicts: [
        { id: 'AC1', verdict: 'verified', evidence: 'package.json:1' },
        { id: 'AC2', verdict: 'verified', evidence: 'package.json:2' },
        { id: 'AC3', verdict: 'failed', evidence: 'Not implemented.' },
        { id: 'AC4', verdict: 'failed', evidence: 'Not implemented.' }
      ]
    };
    const validated = scoreEvaluator.validateVerdict(partialVerdict, { acs });
    assert.equal(validated.valid, true, 'A complete verdict validates');

    const reportPartial = scoreEvaluator.applyVerdict(validated.data, { acs, minScore: 5 });
    assert.equal(reportPartial.score, 5, 'Math.round(2/4 * 10) = 5');
    assert.equal(reportPartial.verifiedCount, 2);
    assert.equal(reportPartial.failingCount, 2);
    assert.equal(reportPartial.passed, true, 'Passes when score >= minScore 5');

    // Zero ACs => score 0 and fail closed without a judge verdict.
    const emptySpec = `# No ACs Here\nJust some notes.`;
    const emptyAcs = dagPlanner.parseAcceptanceCriteria(emptySpec);
    assert.equal(emptyAcs.length, 0);
    const reportEmpty = scoreEvaluator.applyVerdict({ score: 0, verdicts: [] }, { acs: emptyAcs, minScore: 0 });
    assert.equal(reportEmpty.score, 0, 'Must score 0 when 0 ACs present');
    assert.equal(reportEmpty.passed, false, 'Must fail closed when 0 ACs present');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// AC25: Step 6 Delivery Commit Quality Guard
// ---------------------------------------------------------------------------
test('AC25: Step 6 delivery commit blocked if Step 4 is incomplete or tasks unaccepted', () => {
  const tmpDir = setupTestRepo();
  try {
    createTestSpec(tmpDir, 'guard-spec', 1);

    const runState = stateManager.createRunState({
      root: tmpDir,
      specPath: '.sdw/specs/guard-spec.md',
      slug: 'guard-spec'
    });

    // Mark steps 1, 2, 3 completed, step 4 still awaiting_implementation
    stateManager.updateStepState(tmpDir, runState.runId, 1, 'completed');
    stateManager.updateStepState(tmpDir, runState.runId, 2, 'completed');
    stateManager.updateStepState(tmpDir, runState.runId, 3, 'completed', {
      tasks: [{ id: 'task-1', title: 'Task 1', dependencies: [] }]
    });
    stateManager.updateStepState(tmpDir, runState.runId, 4, 'awaiting_implementation', {
      tasks: {
        'task-1': { status: 'pending' }
      }
    });

    // Attempt to resume from step 6 directly
    const exitCode = sdwRun.cmdResume({
      root: tmpDir,
      runId: runState.runId
    });

    // In handoff mode with incomplete tasks, resume stops at Step 4 with code 4
    assert.equal(exitCode, 4, 'Resume must pause at Step 4 if tasks remain pending (AC25)');

    const loaded = stateManager.loadRunState(tmpDir, runState.runId);
    assert.notEqual(loaded.steps[6].status, 'completed', 'Step 6 must not complete without accepted tasks');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// AC26 - AC30: Command Mode Execution, Token Substitutions & Environment
// ---------------------------------------------------------------------------
test('AC26, AC27, AC28, AC29, AC30: Command mode token substitution, env allowlist, and automated completion', () => {
  const tmpDir = setupTestRepo();
  try {
    createTestSpec(tmpDir, 'cmd-mode-spec', 1);

    const outLog = path.join(tmpDir, 'cmd-output.json');

    // Command writes out its env and tokens, generates valid evidence and updates package.json
    const cmdStr = `node -e "const fs = require('fs'); const info = { taskId: process.env.SDW_TASK_ID, promptFile: process.env.SDW_PROMPT_FILE, workingDir: process.env.SDW_WORKING_DIR, targetRoot: process.env.SDW_TARGET_ROOT }; fs.writeFileSync('${outLog.replace(/\\/g, '/')}', JSON.stringify(info)); const ev = { taskId: process.env.SDW_TASK_ID, acIds: ['AC1'], filesChanged: ['package.json'], summary: 'automated completion' }; fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify(ev)); const p = JSON.parse(fs.readFileSync('package.json', 'utf8')); p.commandDone = true; fs.writeFileSync('package.json', JSON.stringify(p, null, 2));"`;

    const exitCode = sdwRun.cmdRun({
      root: tmpDir,
      specPath: '.sdw/specs/cmd-mode-spec.md',
      skipReview: true,
      skipPr: true,
      minScore: 0,
      implementation: {
        mode: 'command',
        segregateTests: false,
        command: cmdStr
      }
    });

    assert.equal(exitCode, 0, 'Command mode execution must exit 0 on success (AC26, AC28)');

    assert.ok(fs.existsSync(outLog), 'Subprocess output log must exist');
    const recorded = JSON.parse(fs.readFileSync(outLog, 'utf8'));
    assert.ok(recorded.taskId.startsWith('task-'), 'SDW_TASK_ID passed (AC30)');
    assert.ok(fs.existsSync(recorded.promptFile), 'SDW_PROMPT_FILE passed and exists on disk (AC30)');
    assert.ok(recorded.targetRoot, 'SDW_TARGET_ROOT passed (AC30)');

    const state = stateManager.findLatestRunState(tmpDir);
    assert.equal(state.status, 'completed', 'Run completes through step 8');
    assert.equal(state.steps[4].status, 'completed');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// AC33 - AC36: Config Schema & Legacy Run State Rejection
// ---------------------------------------------------------------------------
test('AC33, AC34, AC35, AC36: Config schema validates implementation/verification, and rejects legacy runs without tasks', () => {
  const tmpDir = setupTestRepo();
  try {
    // AC33, AC34: Config schema validation
    const cfgPath = path.join(tmpDir, '.sdw', 'config.json');
    const validCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    validCfg.implementation = {
      mode: 'subagent',
      timeoutMs: 120000
    };
    validCfg.verification = {
      buildCommand: 'npm run build',
      testCommand: 'npm test'
    };
    fs.writeFileSync(cfgPath, JSON.stringify(validCfg, null, 2), 'utf8');

    const skillsFixture = path.resolve(__dirname, '../skills');
    const schemaValidation = sdwConfig.cmdCheck({ root: tmpDir, skillsRoot: skillsFixture });
    assert.equal(schemaValidation, 0, 'Config with implementation & verification sections validates cleanly (AC33, AC34)');

    // AC35, AC36: Reject legacy state with only { tasksPrepared }
    const legacyState = stateManager.createRunState({
      root: tmpDir,
      specPath: '.sdw/specs/legacy.md',
      slug: 'legacy'
    });
    // Simulate legacy Step 4
    legacyState.steps[4] = {
      step: 4,
      name: 'Subagent Context Fencing & Dispatch',
      status: 'completed',
      output: { tasksPrepared: 2 } // Legacy schema without tasks map or gates
    };
    stateManager.saveRunState(tmpDir, legacyState);

    const resumeCode = sdwRun.cmdResume({
      root: tmpDir,
      runId: legacyState.runId
    });

    assert.equal(resumeCode, 1, 'Must reject resumption of legacy run state lacking task evidence records with code 1 (AC35, AC36)');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-run rejects unsafe specification slugs before shell execution', () => {
  const tmpDir = setupTestRepo();
  try {
    const specPath = path.join(tmpDir, '.sdw', 'specs', 'unsafe.md');
    fs.writeFileSync(specPath, '---\nslug: x$(touch pwned)\n---\n# Unsafe\n', 'utf8');
    const code = sdwRun.cmdRun({
      root: tmpDir,
      specPath,
      skipPr: true,
      skipReview: true,
      skipSecurity: true,
      noFeatureBranch: true
    });
    assert.strictEqual(code, 1);
    assert.strictEqual(fs.existsSync(path.join(tmpDir, 'pwned')), false, 'Slug must never reach a shell');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sdw-run rejects unchanged claimed files even when unrelated dirt exists', () => {
  const tmpDir = setupTestRepo();
  try {
    fs.writeFileSync(path.join(tmpDir, 'unrelated-scratch.txt'), 'dirty', 'utf8');
    const changed = implementationRunner.checkTaskChanges(tmpDir, null, false, ['package.json']);
    assert.strictEqual(changed, false, 'An unchanged claimed file must not pass because unrelated dirt exists');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00189 AC2 + AC3: exactFileWaivers documented shape honored at task finish,
// while an in-set Exact file left unaddressed is still rejected by name.
// These exercise the named producer (implementation_runner.renderTaskPrompt)
// and the named consumer (sdw_run.cmdTaskFinish) as a single fixture, so a
// worker following only its prompt can finish without a host amendment.
// ---------------------------------------------------------------------------
const EXACT_FILE = 'src/required-exact.cjs';
const IMPL_FILE = 'src/impl-00189.cjs';
const EXACT_TASK_ID = 'task-1-impl';
const EXACT_SLUG = '00189-exact-fixture';

function exactFixtureRoot() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00189-exact-'));
}

function seedExactState(root, options = {}) {
  const runId = options.runId || 'run-00189-exact';
  const writeSet = options.writeSet || [IMPL_FILE, EXACT_FILE];
  const exactFiles = options.exactFiles || [EXACT_FILE];
  const specRel = `.sdw/specs/${EXACT_SLUG}.md`;
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  fs.writeFileSync(path.join(root, specRel), [
    '---',
    `slug: ${EXACT_SLUG}`,
    'title: "00189 Exact fixture"',
    '---',
    '# 00189 Exact fixture',
    '',
    '## Acceptance Criteria',
    '- AC1: The system shall document exactFileWaivers in the evidence schema.',
    '',
    `Exact files and symbols: ${exactFiles.map((f) => `\`${f}\``).join(', ')}.`,
    ''
  ].join('\n'), 'utf8');

  for (const rel of [IMPL_FILE, EXACT_FILE]) {
    const abs = path.join(root, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    if (!fs.existsSync(abs)) fs.writeFileSync(abs, `fixture ${rel}\n`, 'utf8');
  }

  const task = { id: EXACT_TASK_ID, role: 'implementation', title: 'Implement', coveredAcs: ['AC1'], targetFiles: writeSet };
  const later = { id: 'task-2-impl', role: 'implementation', title: 'Later', coveredAcs: [], targetFiles: [] };
  const state = {
    orchestrator: 'sdw-run',
    runId,
    specSlug: EXACT_SLUG,
    specPath: specRel,
    status: 'running',
    currentStep: 4,
    totalSteps: 8,
    steps: {
      3: { name: 'dag', status: 'completed', output: { tasks: [task, later] } },
      4: {
        name: 'implementation',
        status: 'awaiting_implementation',
        tasks: {
          [EXACT_TASK_ID]: {
            id: EXACT_TASK_ID,
            role: 'implementation',
            title: 'Implement',
            status: 'dispatched',
            coveredAcs: ['AC1'],
            targetFiles: writeSet
          }
        },
        gates: {},
        dispatch: {
          activeTaskId: EXACT_TASK_ID,
          sequence: 1,
          dispatchedAt: '2026-01-01T00:00:00.000Z',
          abandonments: []
        }
      }
    },
    dagTasks: [task, later]
  };
  stateManager.saveRunState(root, state);
  return runId;
}

function writeExactEvidence(root, filesChanged, extra = {}, rel = '.sdw/state/00189-evidence.json') {
  const abs = path.join(root, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, JSON.stringify({
    taskId: EXACT_TASK_ID,
    status: 'success',
    acIds: ['AC1'],
    filesChanged,
    tests: [{ name: 'focused check', status: 'passed', command: 'node --check src/impl-00189.cjs', result: 'exit 0' }],
    summary: '00189 exact-file fixture evidence',
    ...extra
  }, null, 2), 'utf8');
  return rel;
}

function finishExact(root, runId, evidenceRel) {
  const captured = [];
  const originals = { error: console.error, log: console.log, warn: console.warn };
  const capture = (...args) => { captured.push(args.map(String).join(' ')); };
  console.error = capture;
  console.log = capture;
  console.warn = capture;
  let code;
  try {
    code = sdwRun.cmdTaskFinish({
      root,
      runId,
      taskId: EXACT_TASK_ID,
      evidencePath: evidenceRel,
      noWorktrees: true,
      noTaskCheckpoint: true,
      skipSecurity: true
    });
  } finally {
    console.error = originals.error;
    console.log = originals.log;
    console.warn = originals.warn;
  }
  return { code, output: captured.join('\n') };
}

test('00189 AC2: a documented-shape waiver lets task finish accept an unchanged in-set Exact file without host amendment', () => {
  const root = exactFixtureRoot();
  try {
    const runId = seedExactState(root);
    const rendered = implementationRunner.renderTaskPrompt({
      targetRoot: root,
      specSlug: EXACT_SLUG,
      runId,
      task: { id: EXACT_TASK_ID, role: 'implementation', title: 'Implement', coveredAcs: ['AC1'], targetFiles: [IMPL_FILE, EXACT_FILE] },
      specAcs: [{ id: 'AC1', text: 'The system shall document exactFileWaivers in the evidence schema.' }],
      enableTestingFeatures: true
    });
    const prompt = fs.readFileSync(rendered.promptFileAbs, 'utf8');
    const start = prompt.indexOf('## Evidence Schema');
    assert.notEqual(start, -1, 'the worker prompt has an Evidence Schema section');
    const end = prompt.indexOf('## Report Contract', start);
    const section = end === -1 ? prompt.slice(start) : prompt.slice(start, end);
    const entry = section.match(/"exactFileWaivers"\s*:\s*\[\s*\{([\s\S]*?)\}\s*\]/);
    assert.ok(entry, 'the worker prompt teaches the exactFileWaivers array entry shape it will accept');
    for (const key of ['path', 'reason']) {
      assert.match(entry[1], new RegExp(`"${key}"\\s*:`), `the documented waiver entry uses "${key}"`);
    }

    const evidenceRel = writeExactEvidence(root, [IMPL_FILE], {
      exactFileWaivers: [{ path: EXACT_FILE, reason: 'Exact file intentionally unchanged; already satisfied by the baseline.' }]
    });
    const { code, output } = finishExact(root, runId, evidenceRel);
    assert.equal(code, 0, `task finish accepts the prompt-documented waiver; output=${output}`);
    const state = stateManager.loadRunState(root, runId);
    assert.equal(state.steps[4].tasks[EXACT_TASK_ID].status, 'completed', 'the task completes with no host amendment');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00189 AC3: an in-set Exact file neither changed nor waived is rejected by name and stays dispatched', () => {
  const root = exactFixtureRoot();
  try {
    const runId = seedExactState(root);
    const { code, output } = finishExact(root, runId, writeExactEvidence(root, [IMPL_FILE]));
    assert.notEqual(code, 0, 'an unchanged, unwaived in-set Exact file must reject task finish');
    assert.ok(output.includes(EXACT_FILE), `the rejection names the exact path; output=${output}`);
    const state = stateManager.loadRunState(root, runId);
    assert.equal(state.steps[4].dispatch.activeTaskId, EXACT_TASK_ID, 'the rejected task stays dispatched');
    const record = state.steps[4].tasks[EXACT_TASK_ID];
    assert.ok(
      Array.isArray(record.exactFileFlags) && record.exactFileFlags.some((flag) => flag.path === EXACT_FILE),
      'the rejected attempt records the exact path in exactFileFlags'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00189 AC3: an empty-reason waiver is not a waiver, so rejection still names the path across repeated attempts', () => {
  const root = exactFixtureRoot();
  try {
    const runId = seedExactState(root);

    const first = finishExact(root, runId, writeExactEvidence(root, [IMPL_FILE], {
      exactFileWaivers: [{ path: EXACT_FILE, reason: '   ' }]
    }, '.sdw/state/00189-empty-reason.json'));
    assert.notEqual(first.code, 0, 'a whitespace-only reason is ignored, not accepted as a waiver');
    assert.ok(first.output.includes(EXACT_FILE), `the first rejection names the path; output=${first.output}`);
    const afterFirst = stateManager.loadRunState(root, runId);
    assert.equal(afterFirst.steps[4].dispatch.activeTaskId, EXACT_TASK_ID, 'the task stays dispatched after the first rejection');

    const second = finishExact(root, runId, writeExactEvidence(root, [IMPL_FILE], {}, '.sdw/state/00189-no-waiver.json'));
    assert.notEqual(second.code, 0, 'a second attempt with no waiver is still rejected');
    assert.ok(second.output.includes(EXACT_FILE), `the second rejection names its own path; output=${second.output}`);

    const third = finishExact(root, runId, writeExactEvidence(root, [IMPL_FILE], {
      exactFileWaivers: [{ path: EXACT_FILE, reason: 'Exact file intentionally unchanged by this fixture task.' }]
    }, '.sdw/state/00189-valid-waiver.json'));
    assert.equal(third.code, 0, `the corrected waiver is accepted; output=${third.output}`);
    const afterThird = stateManager.loadRunState(root, runId);
    const completed = afterThird.steps[4].tasks[EXACT_TASK_ID];
    assert.equal(completed.status, 'completed', 'the task completes on the corrected retry');
    assert.equal(
      Object.prototype.hasOwnProperty.call(completed, 'exactFileFlags'),
      false,
      'the completed record carries no stale exactFileFlags'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00189 AC4: the no-change completion path is already accepted by `task finish`
// (see tests/sdw_run_no_change_finish.test.cjs). The missing piece is the
// worker-facing contract: a worker whose prompt omits noChange/noChangeReason
// cannot discover the accepted path. This ties the rendered prompt to the
// documented-shape no-change evidence the finish consumer accepts.
// ---------------------------------------------------------------------------
test('00189 AC4: a prompt-documented no-change contract finishes an already-satisfied task without host amendment', () => {
  const root = exactFixtureRoot();
  try {
    const runId = seedExactState(root, { writeSet: [IMPL_FILE], exactFiles: [] });
    const rendered = implementationRunner.renderTaskPrompt({
      targetRoot: root,
      specSlug: EXACT_SLUG,
      runId,
      task: { id: EXACT_TASK_ID, role: 'implementation', title: 'Implement', coveredAcs: ['AC1'], targetFiles: [IMPL_FILE] },
      specAcs: [{ id: 'AC1', text: 'The system shall document noChange/noChangeReason in the evidence schema.' }],
      enableTestingFeatures: true
    });
    const prompt = fs.readFileSync(rendered.promptFileAbs, 'utf8');
    const start = prompt.indexOf('## Evidence Schema');
    assert.notEqual(start, -1, 'the worker prompt has an Evidence Schema section');
    const end = prompt.indexOf('## Report Contract', start);
    const section = end === -1 ? prompt.slice(start) : prompt.slice(start, end);

    const evidenceRel = writeExactEvidence(root, [], {
      noChange: true,
      noChangeReason: 'AC1 is already satisfied by the baseline; verified by the named passing test.'
    });
    const { code, output } = finishExact(root, runId, evidenceRel);
    assert.equal(code, 0, `task finish accepts a documented-shape no-change completion; output=${output}`);
    const state = stateManager.loadRunState(root, runId);
    const record = state.steps[4].tasks[EXACT_TASK_ID];
    assert.equal(record.status, 'completed', 'the task completes with no host amendment');
    assert.equal(record.noChange, true, 'the no-change marker is recorded');

    assert.match(section, /"noChange"\s*:/, 'the worker prompt teaches the noChange field it will accept');
    assert.match(section, /"noChangeReason"\s*:/, 'the worker prompt teaches the noChangeReason field it will accept');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00190 AC1-AC3: a generated prompt must agree with the submission owner of
// the dispatch mode it was rendered for. Subagent mode: the host submits
// `task finish` after the worker reports, so the worker-addressed prompt must
// not carry a runnable finish command. Command mode: the owning submitter is
// named explicitly. Both modes: the Report Contract and the terminal
// submission section name the same submitter and the same next action.
//
// These are black-box tests through both real render call sites in sdw_run.cjs
// (command dispatch and `task next` subagent dispatch). They deliberately do
// not assume the internal name of the mode/ownership option so a correct fix
// is free to choose it.
// ---------------------------------------------------------------------------

function promptForDispatchedTask(root) {
  const state = stateManager.findLatestRunState(root);
  assert.ok(state && state.steps && state.steps[4], 'run state contains Step 4');
  const tasks = state.steps[4].tasks || {};
  const taskIds = Object.keys(tasks);
  assert.ok(taskIds.length > 0, 'Step 4 recorded at least one dispatched task');
  const taskId = (state.steps[4].dispatch && state.steps[4].dispatch.activeTaskId) || taskIds[0];
  const promptRel = tasks[taskId].promptPath;
  assert.ok(promptRel, `task ${taskId} records a prompt path`);
  const promptAbs = path.resolve(root, promptRel);
  assert.ok(fs.existsSync(promptAbs), `rendered prompt exists at ${promptRel}`);
  return fs.readFileSync(promptAbs, 'utf8');
}

function subagentPromptFor(root, slug) {
  createTestSpec(root, slug, 1);
  const exitCode = sdwRun.cmdRun({
    root,
    specPath: `.sdw/specs/${slug}.md`,
    skipReview: true,
    skipPr: true
  });
  assert.equal(exitCode, 4, 'subagent mode pauses at the dispatch handoff');
  return promptForDispatchedTask(root);
}

function commandPromptFor(root, slug) {
  createTestSpec(root, slug, 1);
  sdwRun.cmdRun({
    root,
    specPath: `.sdw/specs/${slug}.md`,
    skipReview: true,
    skipPr: true,
    minScore: 0,
    implementation: {
      mode: 'command',
      segregateTests: false,
      command: `node -e "const fs=require('fs'); fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({taskId: process.env.SDW_TASK_ID, acIds:['AC1'], filesChanged:['package.json'], summary:'00190 prompt fixture'})); fs.writeFileSync('package.json', JSON.stringify({name:'00190-fixture',version:'1.0.0',commandDone:true},null,2));"`
    }
  });
  return promptForDispatchedTask(root);
}

function promptSections(prompt) {
  const at = prompt.indexOf('## Report Contract');
  assert.notEqual(at, -1, 'prompt has a Report Contract section');
  const tail = prompt.slice(at);
  const firstNewline = tail.indexOf('\n');
  assert.ok(firstNewline >= 0, 'Report Contract section has body text');
  const next = tail.indexOf('\n## ', firstNewline);
  const report = next === -1 ? tail : tail.slice(0, next);
  const terminal = next === -1 ? '' : tail.slice(next + 1);
  assert.ok(terminal.trim(), 'prompt ends with a terminal submission section after the Report Contract');
  return { report, terminal };
}

// "parent" and "host" are the same submitting owner in this protocol, so they
// share one group: an implementation may name either in a section without
// breaking the "same submitter" invariant.
const SUBMITTER_OWNERS = [
  { name: 'parentHost', re: /\b(?:parent|host)\b/i },
  { name: 'CLI', re: /\bCLI\b/i },
  { name: 'orchestrator', re: /\borchestrator\b/i }
];

function ownerNames(section) {
  return SUBMITTER_OWNERS.filter(owner => owner.re.test(section)).map(owner => owner.name);
}

test('00190 AC1: subagent prompt carries no runnable task finish command addressed to the worker', () => {
  const root = setupTestRepo();
  try {
    const prompt = subagentPromptFor(root, '00190-t1-subagent');
    assert.ok(!/task finish\s+--run-id/i.test(prompt), 'no runnable `task finish --run-id` line in a worker-addressed prompt');
    assert.ok(!/node[^\n]*sdw_run\.cjs[^\n]*task finish/i.test(prompt), 'no `node ... task finish` command line in a worker-addressed prompt');
    const { terminal } = promptSections(prompt);
    assert.ok(!/Run this once the evidence file exists/i.test(terminal),
      'the terminal submission section does not invite the worker to run a finish command');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00190 AC1: subagent prompt states the parent/host submits task finish from the evidence path after the worker report', () => {
  const root = setupTestRepo();
  try {
    const prompt = subagentPromptFor(root, '00190-t2-subagent');
    const { terminal } = promptSections(prompt);
    assert.match(terminal, /task finish/i, 'terminal section names the submission command');
    assert.match(terminal, /\bsubmit/i, 'terminal section states who submits');
    assert.match(terminal, /\b(parent|host)\b/i, 'terminal section names the parent/host as the submitting owner');
    assert.match(terminal, /evidence/i, 'terminal section points at the evidence path');
    assert.match(terminal, /report/i, 'terminal section sequences submission after the worker report');
    assert.match(terminal, /\b(?:do not|don't|must not|never)\b[\s\S]{0,60}\brun\b/i,
      'terminal section explicitly tells the worker not to run it');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00190 AC2: command-mode terminal submission section names the owning submitter explicitly', () => {
  const root = setupTestRepo();
  try {
    const prompt = commandPromptFor(root, '00190-t3-command');
    const { terminal } = promptSections(prompt);
    assert.match(terminal, /\bsubmit/i, 'command-mode terminal section explicitly states who submits');
    assert.ok(ownerNames(terminal).length > 0,
      `command-mode terminal section names an owning submitter; got owners=[${ownerNames(terminal)}]`);
    assert.match(terminal, /evidence/i, 'command-mode terminal section points at the evidence path');
    assert.ok(/\b(?:do not|don't|must not|never)\b/i.test(terminal) || /\breason\b/i.test(terminal),
      'command-mode section either tells the worker not to submit or documents why the named owner must submit');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00190 AC3: subagent Report Contract and terminal section name the same submitter and next action', () => {
  const root = setupTestRepo();
  try {
    const prompt = subagentPromptFor(root, '00190-t4-subagent');
    const { report, terminal } = promptSections(prompt);
    const shared = ownerNames(report).filter(name => ownerNames(terminal).includes(name));
    assert.ok(shared.length > 0,
      `both sections name the same submitter; report=[${ownerNames(report)}], terminal=[${ownerNames(terminal)}]`);
    assert.match(report, /task finish|submit/i, 'Report Contract names the submission next action');
    assert.match(terminal, /task finish|submit/i, 'terminal section names the same submission next action');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00190 AC3: command-mode Report Contract and terminal section name the same submitter and next action', () => {
  const root = setupTestRepo();
  try {
    const prompt = commandPromptFor(root, '00190-t5-command');
    const { report, terminal } = promptSections(prompt);
    const shared = ownerNames(report).filter(name => ownerNames(terminal).includes(name));
    assert.ok(shared.length > 0,
      `both sections name the same submitter; report=[${ownerNames(report)}], terminal=[${ownerNames(terminal)}]`);
    assert.match(report, /task finish|submit/i, 'Report Contract names the submission next action');
    assert.match(terminal, /task finish|submit/i, 'terminal section names the same submission next action');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00190 AC4: mode-aware prompt text must not change the host submission flow.
// A subagent worker writes evidence and reports; the host submits `task finish`
// once, which accepts and checkpoints exactly once. A second host submission is
// rejected and cannot create a second checkpoint. The worker brief carries no
// runnable finish command, so this host path is the only submission path.
// ---------------------------------------------------------------------------
test('00190 AC4: host-submitted task finish accepts and checkpoints exactly once for a subagent-dispatched task', () => {
  const root = setupTestRepo();
  try {
    createTestSpec(root, '00190-t6-ac4', 1);
    const pauseCode = sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/00190-t6-ac4.md',
      skipReview: true,
      skipPr: true
    });
    assert.equal(pauseCode, 4, 'subagent mode pauses at the dispatch handoff');

    const prompt = promptForDispatchedTask(root);
    assert.ok(!/task finish\s+--run-id/i.test(prompt),
      'the worker brief carries no runnable finish command; only the host may submit');

    const state = stateManager.findLatestRunState(root);
    const taskId = state.steps[4].dispatch.activeTaskId;
    assert.ok(taskId, 'a task is dispatched for the host to submit');

    fs.writeFileSync(path.join(root, 'impl-00190.cjs'), 'module.exports = 1;\n', 'utf8');
    const evidenceRel = '.sdw/state/00190-t6-ac4.evidence.json';
    fs.writeFileSync(path.join(root, evidenceRel), JSON.stringify({
      taskId,
      status: 'success',
      acIds: ['AC1'],
      filesChanged: ['impl-00190.cjs'],
      tests: [{ name: 'focused check', status: 'passed', command: 'node --check impl-00190.cjs', result: 'exit 0' }],
      summary: '00190 AC4 host-submission fixture'
    }, null, 2), 'utf8');

    const captureFinish = () => {
      const captured = [];
      const originals = { error: console.error, log: console.log, warn: console.warn };
      const capture = (...args) => { captured.push(args.map(String).join(' ')); };
      console.error = capture;
      console.log = capture;
      console.warn = capture;
      let code;
      try {
        code = sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId, evidencePath: evidenceRel, noWorktrees: true });
      } finally {
        console.error = originals.error;
        console.log = originals.log;
        console.warn = originals.warn;
      }
      return { code, output: captured.join('\n') };
    };

    const first = captureFinish();
    assert.equal(first.code, 0, `the host submission is accepted; output=${first.output}`);
    const afterFirst = stateManager.loadRunState(root, state.runId);
    const record = afterFirst.steps[4].tasks[taskId];
    assert.equal(record.status, 'completed', 'the host submission completes the task');
    assert.ok(record.checkpointTag, 'the host submission creates one checkpoint tag');
    assert.equal(afterFirst.steps[4].dispatch.activeTaskId, null, 'no task stays dispatched after acceptance');
    const firstCheckpoint = record.checkpointTag;
    const firstCompletedAt = record.completedAt;

    const second = captureFinish();
    assert.notEqual(second.code, 0, 'a second host submission is rejected, not a second acceptance');
    const afterSecond = stateManager.loadRunState(root, state.runId);
    const secondRecord = afterSecond.steps[4].tasks[taskId];
    assert.equal(secondRecord.checkpointTag, firstCheckpoint, 'the single checkpoint tag is unchanged by the rejected retry');
    assert.equal(secondRecord.completedAt, firstCompletedAt, 'the accepted completion timestamp is unchanged');
    const completed = Object.values(afterSecond.steps[4].tasks).filter(t => t.status === 'completed');
    assert.equal(completed.length, 1, 'exactly one task is completed; no double checkpoint');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00191 AC1/AC2: the command-mode report-contract rewrite is fail-closed.
//
// The shared report-contract template ("skills/sdw-run/templates/report-contract.md")
// carries two anchor substrings. A dedicated exported helper must apply both
// replacements and throw an error naming any anchor that is absent, instead of
// the old inline chained String.replace calls that silently no-op when the
// template prose changes (which would emit a parent-worded command prompt).
//
// These tests call the producer named in the spec's Exact files and symbols
// (implementation_runner.applyCommandModeReportContract) directly, plus the
// black-box consumer path (renderTaskPrompt) for the byte-for-byte wording and
// for the subagent/legacy regression guard. They deliberately pin the exact
// current wording so a correct implementation must preserve it.
// ---------------------------------------------------------------------------

const COMMAND_CONTRACT_ANCHORS = [
  { from: 'Reply to the parent agent', to: 'Reply to the CLI' },
  { from: 'the parent will abandon', to: 'the CLI will abandon' }
];

function reportContractTemplate191() {
  return fs.readFileSync(
    path.join(__dirname, '..', 'skills', 'sdw-run', 'templates', 'report-contract.md'),
    'utf8'
  );
}

function expectedCommandContract191(text) {
  let out = text;
  for (const anchor of COMMAND_CONTRACT_ANCHORS) out = out.replace(anchor.from, anchor.to);
  return out;
}

test('00191 AC2: applyCommandModeReportContract is exported and rewrites both present anchors byte-for-byte', () => {
  const helper = implementationRunner.applyCommandModeReportContract;
  assert.equal(typeof helper, 'function',
    'implementation_runner must export applyCommandModeReportContract for direct unit tests');
  const template = reportContractTemplate191();
  for (const anchor of COMMAND_CONTRACT_ANCHORS) {
    assert.ok(template.includes(anchor.from), `setup: template must still carry anchor "${anchor.from}"`);
  }
  const actual = helper(template);
  assert.equal(actual, expectedCommandContract191(template),
    'both anchors are rewritten to the exact current command-mode wording, byte-for-byte');
  assert.ok(actual.includes('Reply to the CLI'), 'output uses the current "Reply to the CLI" wording');
  assert.ok(actual.includes('the CLI will abandon'), 'output uses the current "the CLI will abandon" wording');
  assert.ok(!actual.includes('Reply to the parent agent'), 'no parent-agent wording survives');
  assert.ok(!actual.includes('the parent will abandon'), 'no parent-will-abandon wording survives');
});

test('00191 AC1: text missing the first anchor throws naming it, never a silently rewritten string', () => {
  const helper = implementationRunner.applyCommandModeReportContract;
  assert.equal(typeof helper, 'function',
    'implementation_runner must export applyCommandModeReportContract for direct unit tests');
  // Retains the second anchor but drops "Reply to the parent agent".
  const input = 'Report to the operator in one line.\nthe parent will abandon and re-dispatch is still here.';
  assert.throws(() => helper(input), (err) => {
    assert.ok(err instanceof Error, 'a missing anchor throws an Error, not a returned string');
    assert.match(err.message, /Reply to the parent agent/, 'the error names the missing first anchor');
    return true;
  }, 'the helper fails closed instead of returning parent-worded text');
});

test('00191 AC1: text missing the second anchor throws naming it, never a first-only partial rewrite', () => {
  const helper = implementationRunner.applyCommandModeReportContract;
  assert.equal(typeof helper, 'function',
    'implementation_runner must export applyCommandModeReportContract for direct unit tests');
  // Retains the first anchor but drops "the parent will abandon".
  const input = 'Reply to the parent agent with a compact report.\nOnly the first anchor is present.';
  assert.throws(() => helper(input), (err) => {
    assert.ok(err instanceof Error, 'a missing anchor throws an Error, not a returned string');
    assert.match(err.message, /the parent will abandon/, 'the error names the missing second anchor');
    return true;
  }, 'the helper fails closed instead of returning a partially rewritten string');
});

test('00191 AC1: text with neither anchor throws naming both, not returned unchanged', () => {
  const helper = implementationRunner.applyCommandModeReportContract;
  assert.equal(typeof helper, 'function',
    'implementation_runner must export applyCommandModeReportContract for direct unit tests');
  const input = 'A custom report contract with no mode anchors.\nNo ownership wording here.';
  assert.throws(() => helper(input), (err) => {
    assert.ok(err instanceof Error, 'a missing-anchors input throws an Error');
    assert.match(err.message, /Reply to the parent agent/, 'the error names the first missing anchor');
    assert.match(err.message, /the parent will abandon/, 'the error names the second missing anchor');
    return true;
  }, 'both missing anchors are named in a single error');
});

test('00191 AC1: a re-render after the template loses an anchor fails loudly instead of mixing wordings', () => {
  const helper = implementationRunner.applyCommandModeReportContract;
  assert.equal(typeof helper, 'function',
    'implementation_runner must export applyCommandModeReportContract for direct unit tests');
  const good = reportContractTemplate191();
  const first = helper(good);
  assert.equal(first, expectedCommandContract191(good), 'the first attempt rewrites a template with both anchors');

  // Model a template prose edit between two dispatches that removes the first anchor.
  const edited = good.replace('Reply to the parent agent with a compact report', 'Reply with a compact report');
  assert.ok(!edited.includes('Reply to the parent agent'), 'setup: edited prose lost the first anchor');
  assert.ok(edited.includes('the parent will abandon'), 'setup: the second anchor is still present');
  assert.throws(() => helper(edited), (err) => {
    assert.ok(err instanceof Error);
    assert.match(err.message, /Reply to the parent agent/, 'the later render names the vanished anchor');
    return true;
  }, 'the later render fails loudly instead of emitting a parent-worded command prompt');
});

test('00191 AC2/AC3: renderTaskPrompt command mode emits CLI wording while subagent and legacy modes keep parent wording', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00191-mode-'));
  try {
    const baseOptions = {
      targetRoot: dir,
      stateDir: path.join(dir, '.sdw', 'state'),
      specSlug: '00191-mode',
      runId: 'run-00191-mode',
      specPath: '.sdw/specs/00191-mode.md',
      enableTestingFeatures: true,
      task: {
        id: 'task-1-impl', role: 'implementation', title: 'Implement',
        coveredAcs: ['AC1'], targetFiles: ['lib/a.cjs']
      },
      specAcs: [{ id: 'AC1', text: 'The system shall fail closed on missing command-mode anchors.' }],
      taskStates: {}
    };
    const render = (dispatchMode) => {
      const options = dispatchMode ? { ...baseOptions, dispatchMode } : { ...baseOptions };
      return fs.readFileSync(implementationRunner.renderTaskPrompt(options).promptFileAbs, 'utf8');
    };
    const reportSection = (text) => text.slice(
      text.indexOf('## Report Contract'), text.indexOf('## Finish Command')
    );

    const command = render('command');
    const commandReport = reportSection(command);
    assert.ok(commandReport.includes('Reply to the CLI'), 'command mode report contract uses "Reply to the CLI"');
    assert.ok(commandReport.includes('the CLI will abandon'), 'command mode report contract uses "the CLI will abandon"');
    assert.ok(!commandReport.includes('Reply to the parent agent'), 'command mode has no parent-agent wording');
    assert.ok(!commandReport.includes('the parent will abandon'), 'command mode has no parent-will-abandon wording');

    // The two unchanged modes keep the template's parent wording byte-for-byte.
    const subagentReport = reportSection(render('subagent'));
    assert.ok(subagentReport.includes('Reply to the parent agent'), 'subagent mode keeps the original wording');
    assert.ok(subagentReport.includes('the parent will abandon'), 'subagent mode keeps the original abandon wording');
    const legacyReport = reportSection(render(null));
    assert.ok(legacyReport.includes('Reply to the parent agent'), 'legacy no-mode keeps the original wording');
    assert.ok(legacyReport.includes('the parent will abandon'), 'legacy no-mode keeps the original abandon wording');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00192 US-308 AC1-AC3: pre-dispatch out-of-fence stale test probing.
//
// AC1 pins the pure selection helper contract exported from the producer named
// in the spec (skills/sdw-run/scripts/sdw_run.cjs):
//   selectOutOfFenceTestCandidates({ root, changedFiles, taskFence })
//     -> repo-relative test paths, deduplicated and lexicographically sorted.
// It scans test files under <root>/tests, keeps a test whose content contains
// the basename of a changed NON-test file, and drops tests inside the task
// fence or already changed since the base commit.
//
// AC2/AC3 exercise the real dispatch envelope (task-next site) with a git
// fixture, so a correct implementation only needs to wire one shared probe
// into dispatchNextTask; the resume site shares that producer by invariant.
// ---------------------------------------------------------------------------

function ofWriteTest(root, rel, content) {
  const abs = path.join(root, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf8');
  return rel;
}

function ofStaleTestContent({ basename, testName, marker }) {
  const lines = [
    "'use strict';",
    "const test = require('node:test');",
    "const assert = require('node:assert/strict');",
    `// stale assertion referencing ${basename} outside the dispatched fence`
  ];
  if (marker) {
    lines.push("const fs = require('fs');");
    lines.push(`fs.writeFileSync(${JSON.stringify(marker)}, 'ran');`);
  }
  lines.push(`const REFERENCED = '${basename}';`);
  lines.push(`test('${testName}', () => { assert.equal(REFERENCED, '__never__'); });`);
  lines.push('');
  return lines.join('\n');
}

function ofWorkspace() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-192-of-'));
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  fs.mkdirSync(path.join(root, '.sdw', 'state'), { recursive: true });
  fs.mkdirSync(path.join(root, 'tests'), { recursive: true });
  fs.mkdirSync(path.join(root, 'src'), { recursive: true });
  fs.writeFileSync(path.join(root, '.gitignore'), '.sdw/state/*\n', 'utf8');
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    stateDir: '{projectRoot}/.sdw/state'
  }, null, 2), 'utf8');
  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
  return root;
}

function ofCommitAll(root, message) {
  execSync('git add -A', { cwd: root, stdio: 'ignore' });
  execSync(`git commit -qm "${message}"`, { cwd: root, stdio: 'ignore' });
  return execSync('git rev-parse HEAD', { cwd: root, encoding: 'utf8' }).trim();
}

function ofDispatch(root, baseCommit, taskFence) {
  const state = {
    runId: 'run-00192-of',
    specSlug: '00192-of-fixture',
    specPath: '.sdw/specs/00192-of-fixture.md',
    baseCommit,
    steps: { 4: { status: 'pending', tasks: {} } }
  };
  const dagPlan = {
    tasks: [{
      id: 'task-1-impl',
      role: 'implementation',
      title: 'Impl',
      coveredAcs: ['AC1'],
      dependencies: [],
      targetFiles: taskFence
    }]
  };
  return sdwRun.dispatchNextTask({
    targetRoot: root,
    state,
    dagPlan,
    specAcs: [{ id: 'AC1', text: 'fixture' }],
    specSlug: '00192-of-fixture',
    specPath: state.specPath,
    options: {}
  });
}

test('00192 AC1: selectOutOfFenceTestCandidates is exported and selects a test referencing a changed non-test basename', () => {
  const helper = sdwRun.selectOutOfFenceTestCandidates;
  assert.equal(typeof helper, 'function',
    'sdw_run must export the pure selection helper selectOutOfFenceTestCandidates');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-192-select-'));
  try {
    ofWriteTest(root, 'tests/a-stale.test.cjs', '// references implementation_runner.cjs\nmodule.exports = 1;\n');
    ofWriteTest(root, 'tests/b-unrelated.test.cjs', 'module.exports = 2;\n');
    const actual = helper({
      root,
      changedFiles: ['skills/sdw-run/scripts/implementation_runner.cjs'],
      taskFence: ['src/other.cjs']
    });
    assert.deepEqual(actual, ['tests/a-stale.test.cjs'],
      'only the test whose content carries the changed basename is selected');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00192 AC1: a test file inside the dispatched task fence is excluded from candidates', () => {
  const helper = sdwRun.selectOutOfFenceTestCandidates;
  assert.equal(typeof helper, 'function', 'selector helper must be exported');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-192-fence-'));
  try {
    ofWriteTest(root, 'tests/in-fence.test.cjs', '// impl.cjs\n');
    ofWriteTest(root, 'tests/out-of-fence.test.cjs', '// impl.cjs\n');
    const actual = helper({
      root,
      changedFiles: ['src/impl.cjs'],
      taskFence: ['tests/in-fence.test.cjs']
    });
    assert.deepEqual(actual, ['tests/out-of-fence.test.cjs'],
      'the fenced test is excluded even though it references the changed basename');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00192 AC1: a test file already changed since the base commit is excluded from candidates', () => {
  const helper = sdwRun.selectOutOfFenceTestCandidates;
  assert.equal(typeof helper, 'function', 'selector helper must be exported');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-192-changed-'));
  try {
    ofWriteTest(root, 'tests/changed.test.cjs', '// impl.cjs\n');
    ofWriteTest(root, 'tests/clean.test.cjs', '// impl.cjs\n');
    const actual = helper({
      root,
      changedFiles: ['src/impl.cjs', 'tests/changed.test.cjs'],
      taskFence: []
    });
    assert.deepEqual(actual, ['tests/clean.test.cjs'],
      'a test already changed since base is not probed');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00192 AC1: changed test files do not supply basenames; only changed non-test files do', () => {
  const helper = sdwRun.selectOutOfFenceTestCandidates;
  assert.equal(typeof helper, 'function', 'selector helper must be exported');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-192-nontest-'));
  try {
    ofWriteTest(root, 'tests/ref.test.cjs', '// other.test.cjs\n');
    ofWriteTest(root, 'tests/other.test.cjs', 'module.exports = 1;\n');
    const actual = helper({
      root,
      changedFiles: ['tests/other.test.cjs'],
      taskFence: []
    });
    assert.deepEqual(actual, [],
      'exact fallback: no candidates when the only changed file is itself a test file');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00192 AC1: candidates are deduplicated and sorted lexicographically on every call', () => {
  const helper = sdwRun.selectOutOfFenceTestCandidates;
  assert.equal(typeof helper, 'function', 'selector helper must be exported');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-192-sort-'));
  try {
    ofWriteTest(root, 'tests/z.test.cjs', '// impl.cjs\n// impl.cjs\n');
    ofWriteTest(root, 'tests/a.test.cjs', '// impl.cjs\n');
    ofWriteTest(root, 'tests/m.test.cjs', '// impl.cjs\n');
    const first = helper({ root, changedFiles: ['src/impl.cjs'], taskFence: [] });
    assert.deepEqual(first, ['tests/a.test.cjs', 'tests/m.test.cjs', 'tests/z.test.cjs'],
      'paths sort lexicographically and a duplicated basename reference yields one entry');
    const second = helper({ root, changedFiles: ['src/impl.cjs'], taskFence: [] });
    assert.deepEqual(second, first, 'repeated selection returns the same deterministic order');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00192 AC2: a failing out-of-fence candidate is recorded on the dispatch envelope without blocking dispatch', () => {
  const root = ofWorkspace();
  try {
    const staleRel = ofWriteTest(root, 'tests/stale-00190.test.cjs', ofStaleTestContent({
      basename: 'implementation_runner.cjs',
      testName: 'stale out-of-fence assertion 00192'
    }));
    const baseCommit = ofCommitAll(root, 'baseline with stale out-of-fence test');

    // Earlier checkpoint on the branch changes a production file whose basename
    // the stale test references; the stale test itself is unchanged since base.
    fs.writeFileSync(path.join(root, 'src', 'implementation_runner.cjs'), 'module.exports = 1;\n', 'utf8');
    ofCommitAll(root, 'checkpoint changing implementation_runner.cjs');

    const result = ofDispatch(root, baseCommit, ['src/task-owned.cjs']);
    assert.equal(result.ok, true, 'a stale out-of-fence test is a warning, never a dispatch blocker');
    const refs = result.envelope && result.envelope.outOfFenceTestReferences;
    assert.ok(Array.isArray(refs), 'the dispatch envelope carries outOfFenceTestReferences');
    const entry = refs.find((r) => String(r.file).endsWith(path.basename(staleRel)));
    assert.ok(entry, 'the stale out-of-fence test file is named in the envelope');
    assert.equal(entry.status, 'failed', 'the probed candidate is recorded with status failed');
    assert.ok(JSON.stringify(entry.failures).includes('stale out-of-fence assertion 00192'),
      'the failing test name is recorded with the candidate');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00192 AC3: more than ten candidates are recorded skipped-too-many and are not run', () => {
  const root = ofWorkspace();
  try {
    const marker = path.join(root, 'candidate-was-run.marker');
    const count = 11;
    for (let i = 0; i < count; i += 1) {
      ofWriteTest(root, `tests/stale-many-${i}.test.cjs`, ofStaleTestContent({
        basename: 'many_source.cjs',
        testName: `many candidate ${i}`,
        marker
      }));
    }
    const baseCommit = ofCommitAll(root, 'baseline with many stale tests');
    fs.writeFileSync(path.join(root, 'src', 'many_source.cjs'), 'module.exports = 1;\n', 'utf8');
    ofCommitAll(root, 'checkpoint changing many_source.cjs');

    const result = ofDispatch(root, baseCommit, ['src/task-owned.cjs']);
    assert.equal(result.ok, true, 'an oversized candidate set must not block dispatch');
    const refs = result.envelope && result.envelope.outOfFenceTestReferences;
    assert.ok(Array.isArray(refs), 'the dispatch envelope carries outOfFenceTestReferences');
    assert.equal(refs.length, count, 'each candidate is recorded');
    assert.ok(refs.every((r) => r.status === 'skipped-too-many'),
      'every candidate is recorded as skipped-too-many');
    assert.equal(fs.existsSync(marker), false,
      'no candidate test file was actually run when the cap is exceeded');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// 00192 US-308 AC4/AC5: the two non-blocking paths of the pre-dispatch probe.
//
// AC4: "When no candidates are selected or the probe cannot run, the
// orchestrator shall proceed with dispatch unchanged, with probe errors
// recorded as warnings and never raised as dispatch failures."
//
// These exercise the real dispatchNextTask envelope (the same producer wired
// at both dispatch sites) so dispatch-unchanged and warning-only are pinned at
// the boundary the host consumes.  `probeOutOfFenceTests` is intentionally not
// exported: it is a shared producer, not a second candidate selector.
//
// A probe spawn failure is simulated by temporarily pointing process.execPath
// at a missing binary for the duration of one synchronous dispatch call.  The
// probe reads process.execPath at call time; no production file is edited and
// the real value is restored in a finally block before the test ends.

function ofDispatchWithBrokenProbeNode(root, baseCommit, taskFence) {
  const realExecPath = process.execPath;
  Object.defineProperty(process, 'execPath', {
    value: path.join(root, 'missing-node-binary-for-probe'),
    configurable: true,
    writable: true
  });
  try {
    return ofDispatch(root, baseCommit, taskFence);
  } finally {
    Object.defineProperty(process, 'execPath', {
      value: realExecPath,
      configurable: true,
      writable: true
    });
  }
}

test('00192 AC4: no checkpoint delta selects no candidates and leaves dispatch unchanged', () => {
  const root = ofWorkspace();
  try {
    // A stale assertion exists, but the production file it names has NOT
    // changed since base: there is no checkpoint delta to probe.
    ofWriteTest(root, 'tests/stale-no-delta.test.cjs', ofStaleTestContent({
      basename: 'implementation_runner.cjs',
      testName: 'stale assertion with no checkpoint delta'
    }));
    const baseCommit = ofCommitAll(root, 'baseline with stale assertion but no production delta');

    const result = ofDispatch(root, baseCommit, ['src/task-owned.cjs']);
    assert.equal(result.ok, true, 'no candidates must not block dispatch');
    assert.equal(result.envelope && result.envelope.taskId, 'task-1-impl',
      'the dispatched task envelope is still produced');
    assert.equal(result.envelope && result.envelope.outOfFenceTestReferences, undefined,
      'exact fallback: no warning field is added when no candidates are selected');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00192 AC4: a run without a recorded base tolerates the missing base and probes nothing', () => {
  const root = ofWorkspace();
  try {
    const marker = path.join(root, 'probe-ran-without-base.marker');
    ofWriteTest(root, 'tests/stale-missing-base.test.cjs', ofStaleTestContent({
      basename: 'implementation_runner.cjs',
      testName: 'stale assertion with a missing base commit',
      marker
    }));
    ofCommitAll(root, 'baseline');
    fs.writeFileSync(path.join(root, 'src', 'implementation_runner.cjs'), 'module.exports = 1;\n', 'utf8');
    ofCommitAll(root, 'checkpoint changing implementation_runner.cjs');

    // Legacy / in-flight run predating baseCommit: the probe cannot run.
    const result = ofDispatch(root, undefined, ['src/task-owned.cjs']);
    assert.equal(result.ok, true, 'a missing base never raises a dispatch failure');
    assert.equal(result.envelope && result.envelope.outOfFenceTestReferences, undefined,
      'exact fallback: no warning field when the probe cannot establish a delta');
    assert.equal(fs.existsSync(marker), false,
      'no candidate test ran when the probe could not establish a delta');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00192 AC4: an unresolvable base makes the probe git step fail without blocking dispatch', () => {
  const root = ofWorkspace();
  try {
    ofWriteTest(root, 'tests/stale-bad-base.test.cjs', ofStaleTestContent({
      basename: 'implementation_runner.cjs',
      testName: 'stale assertion with an unresolvable base'
    }));
    ofCommitAll(root, 'baseline');

    const result = ofDispatch(root, 'no-such-base-ref-00192', ['src/task-owned.cjs']);
    assert.equal(result.ok, true, 'a failing probe git step is never a dispatch failure');
    assert.equal(result.envelope && result.envelope.outOfFenceTestReferences, undefined,
      'exact fallback: the probe could not run, so no warning field is attached');
    assert.equal(result.envelope && result.envelope.taskId, 'task-1-impl',
      'the normal dispatch envelope is still returned');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00192 AC4: a probe that cannot spawn its child is a probe-error warning, never a dispatch failure', () => {
  const root = ofWorkspace();
  try {
    const marker = path.join(root, 'probe-child-ran.marker');
    const staleRel = ofWriteTest(root, 'tests/stale-probe-error.test.cjs', ofStaleTestContent({
      basename: 'implementation_runner.cjs',
      testName: 'stale assertion for the probe-error fixture',
      marker
    }));
    const baseCommit = ofCommitAll(root, 'baseline with stale out-of-fence test');
    fs.writeFileSync(path.join(root, 'src', 'implementation_runner.cjs'), 'module.exports = 1;\n', 'utf8');
    ofCommitAll(root, 'checkpoint changing implementation_runner.cjs');

    const result = ofDispatchWithBrokenProbeNode(root, baseCommit, ['src/task-owned.cjs']);
    assert.equal(result.ok, true, 'a probe spawn failure is a warning, never a dispatch failure');
    const refs = result.envelope && result.envelope.outOfFenceTestReferences;
    assert.ok(Array.isArray(refs), 'the warning field is attached to the dispatch envelope');
    const entry = refs.find((r) => r && String(r.file).endsWith(path.basename(staleRel)));
    assert.ok(entry, 'the candidate whose probe failed is named');
    assert.equal(entry.status, 'probe-error', 'the un-runnable probe is recorded as probe-error');
    assert.ok(JSON.stringify(entry.failures).toLowerCase().includes('enoent'),
      'the warning carries the spawn failure detail (ENOENT)');
    assert.equal(fs.existsSync(marker), false,
      'the candidate child test never actually ran');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00192 AC4: repeated dispatch probes again and keeps warnings non-blocking across attempts', () => {
  const root = ofWorkspace();
  try {
    ofWriteTest(root, 'tests/stale-repeat.test.cjs', ofStaleTestContent({
      basename: 'implementation_runner.cjs',
      testName: 'stale assertion for repeated dispatch'
    }));
    const baseCommit = ofCommitAll(root, 'baseline with stale out-of-fence test');

    // First attempt: no checkpoint delta, dispatch unchanged.
    const first = ofDispatch(root, baseCommit, ['src/task-owned.cjs']);
    assert.equal(first.ok, true, 'first attempt dispatches when there is no delta');
    assert.equal(first.envelope.outOfFenceTestReferences, undefined,
      'first attempt carries no warning field');

    // A checkpoint then changes the referenced production file.  Re-dispatch
    // the same task against the same tree with a broken probe binary: the same
    // warning is reported again, and dispatch still proceeds.
    fs.writeFileSync(path.join(root, 'src', 'implementation_runner.cjs'), 'module.exports = 1;\n', 'utf8');
    ofCommitAll(root, 'checkpoint changing implementation_runner.cjs');
    const second = ofDispatchWithBrokenProbeNode(root, baseCommit, ['src/task-owned.cjs']);
    assert.equal(second.ok, true, 'second attempt is not blocked by the probe warning');
    const refs = second.envelope && second.envelope.outOfFenceTestReferences;
    assert.ok(Array.isArray(refs), 'second attempt re-probes and attaches the warning field');
    assert.ok(refs.some((r) => r && r.status === 'probe-error'),
      'the re-probe records the same non-blocking probe-error warning');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// Review round 1 regression CR-001: a child terminated by a signal surfaces
// with status null, a non-null signal, and no error. It must be classified as
// a non-blocking 'probe-error' warning, not as a normal assertion 'failed'
// entry with the misleading "exited with code null" message.
test('00192 CR-001: a signal-terminated probe child is a probe-error warning, not a test failure', () => {
  const root = ofWorkspace();
  try {
    const staleRel = ofWriteTest(root, 'tests/stale-signal.test.cjs', [
      "'use strict';",
      '// stale assertion referencing implementation_runner.cjs outside the dispatched fence',
      "const REFERENCED = 'implementation_runner.cjs';",
      // Killing the node --test runner (this file's parent) makes the probe's
      // spawnSync return status null with a non-null signal and no error.
      "process.kill(process.ppid, 'SIGKILL');",
      ''
    ].join('\n'));
    const baseCommit = ofCommitAll(root, 'baseline with stale out-of-fence test');
    fs.writeFileSync(path.join(root, 'src', 'implementation_runner.cjs'), 'module.exports = 1;\n', 'utf8');
    ofCommitAll(root, 'checkpoint changing implementation_runner.cjs');

    const result = ofDispatch(root, baseCommit, ['src/task-owned.cjs']);
    assert.equal(result.ok, true, 'a signal-terminated probe is a warning, never a dispatch failure');
    const refs = result.envelope && result.envelope.outOfFenceTestReferences;
    assert.ok(Array.isArray(refs), 'the warning field is attached to the dispatch envelope');
    const entry = refs.find((r) => r && String(r.file).endsWith(path.basename(staleRel)));
    assert.ok(entry, 'the candidate whose probe was signal-terminated is named');
    assert.equal(entry.status, 'probe-error', 'a signal termination is classified as probe-error');
    assert.ok(JSON.stringify(entry.failures).includes('SIGKILL'),
      'the warning carries the terminating signal name');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// Review round 1 regression CR-002: Node indents nested (subtest) TAP
// failures (e.g. "    not ok 1 - inner fail"). The failure-name extractor must
// capture those indented names, not just column-zero top-level failures.
test('00192 CR-002: indented nested TAP failure names are recorded in the warning', () => {
  const root = ofWorkspace();
  try {
    ofWriteTest(root, 'tests/stale-nested-tap.test.cjs', [
      "'use strict';",
      "const test = require('node:test');",
      "const assert = require('node:assert/strict');",
      '// stale assertion referencing implementation_runner.cjs outside the dispatched fence',
      "const REFERENCED = 'implementation_runner.cjs';",
      "test('outer parent', (t) => {",
      "  t.test('inner nested failure name', () => { assert.equal(REFERENCED, '__never__'); });",
      '});',
      ''
    ].join('\n'));
    const baseCommit = ofCommitAll(root, 'baseline with stale out-of-fence test');
    fs.writeFileSync(path.join(root, 'src', 'implementation_runner.cjs'), 'module.exports = 1;\n', 'utf8');
    ofCommitAll(root, 'checkpoint changing implementation_runner.cjs');

    const result = ofDispatch(root, baseCommit, ['src/task-owned.cjs']);
    assert.equal(result.ok, true, 'a stale nested test is a warning, never a dispatch failure');
    const refs = result.envelope && result.envelope.outOfFenceTestReferences;
    assert.ok(Array.isArray(refs), 'the warning field is attached to the dispatch envelope');
    const entry = refs.find((r) => r && String(r.file).endsWith('stale-nested-tap.test.cjs'));
    assert.ok(entry, 'the stale nested test file is named in the envelope');
    assert.equal(entry.status, 'failed', 'the probe records a real assertion failure');
    assert.ok(entry.failures.some((f) => String(f).includes('inner nested failure name')),
      'the indented nested TAP failure name is captured in the failures list');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00445 AC1/NS1: Step 4 dispatch persists non-null startedAt before the first task dispatch', () => {
  const tmpDir = setupTestRepo();
  try {
    createTestSpec(tmpDir, '00445-dispatch-timing', 2);

    const exitCode = sdwRun.cmdRun({
      root: tmpDir,
      specPath: '.sdw/specs/00445-dispatch-timing.md',
      skipReview: true,
      skipPr: true
    });
    assert.equal(exitCode, 4, 'subagent mode pauses at the first dispatch');

    const state = stateManager.findLatestRunState(tmpDir);
    assert.ok(state.steps[4].startedAt, 'Step 4 startedAt is persisted before dispatch (AC1/NS1)');
    assert.ok(Number.isFinite(Date.parse(state.steps[4].startedAt)), 'Step 4 startedAt is a valid timestamp');
    const task = state.steps[4].tasks[state.steps[4].dispatch.activeTaskId];
    assert.ok(task && task.dispatchedAt, 'the dispatched task records dispatchedAt');
    assert.ok(
      Date.parse(state.steps[4].startedAt) <= Date.parse(task.dispatchedAt),
      'Step 4 starts no later than the first task dispatch');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00445 AC1/INV1 + AC2: resumed Step 4 keeps the earliest start and skipped transitions persist startedAt', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00445-timing-'));
  try {
    const created = stateManager.createRunState({ root: tmpDir, slug: '00445-timing', runId: 'run-00445-timing' });

    const earliest = '2026-01-01T00:00:00.000Z';
    let loaded = stateManager.loadRunState(tmpDir, created.runId);
    loaded.steps[4].startedAt = earliest;
    loaded.steps[4].status = 'awaiting_implementation';
    stateManager.saveRunState(tmpDir, loaded);
    const resumed = stateManager.updateStepState(tmpDir, created.runId, 4, 'in_progress');
    assert.equal(resumed.steps[4].startedAt, earliest, 'a resumed Step 4 keeps the earliest recorded start (INV1)');

    loaded = stateManager.loadRunState(tmpDir, created.runId);
    loaded.steps[3].startedAt = earliest;
    stateManager.saveRunState(tmpDir, loaded);

    for (const stepNum of [3, 5, 7, 8]) {
      const skipped = stateManager.updateStepState(tmpDir, created.runId, stepNum, 'skipped', { reason: 'turbo' });
      assert.ok(skipped.steps[stepNum].startedAt, `skipped Step ${stepNum} persists startedAt (AC2)`);
      assert.ok(skipped.steps[stepNum].completedAt, `skipped Step ${stepNum} persists completedAt`);
      assert.ok(
        Date.parse(skipped.steps[stepNum].startedAt) <= Date.parse(skipped.steps[stepNum].completedAt),
        `skipped Step ${stepNum} duration is non-negative`);
    }
    const afterSkip = stateManager.loadRunState(tmpDir, created.runId);
    assert.equal(afterSkip.steps[3].startedAt, earliest, 'an existing Step 3 start is preserved on skip');

    const fresh = stateManager.createRunState({ root: tmpDir, slug: '00445-timing', runId: 'run-00445-fresh' });
    const started = stateManager.updateStepState(tmpDir, fresh.runId, 4, 'in_progress');
    assert.ok(started.steps[4].startedAt, 'a fresh Step 4 in_progress transition stamps startedAt');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
