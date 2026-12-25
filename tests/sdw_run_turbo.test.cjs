'use strict';

// Spec 00142: sdw-run --turbo short path. Covers the recorded mode lock, the
// size guardrail at the Step 3 slot, Step 2-lite, the evidence-completeness
// gate, submit refusals, dry-run planning, and the ship-pr turbo gate.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
const { installJudgeEnv } = require('./fixtures/judge_env.cjs');
const { canonicalSpec } = require('./fixtures/canonical_spec.cjs');

installJudgeEnv();

function specWithAcs(slug, acs) {
  const lines = acs.map((ac, i) => `- AC${i + 1}: ${ac}`);
  return `---\nslug: ${slug}\n---\n# ${slug}\n\nExercises the turbo short path.\n\n## Implementation Plan\n\n## Acceptance Criteria\n\n${lines.join('\n')}\n\n## Definition of Ready (DoR)\n\n| Readiness Item | Requirement | Verification Method |\n|----------------|-------------|---------------------|\n| Specification schema | YAML frontmatter and EARS acceptance criteria present | Run validate_spec.cjs in authoring mode |\n`;
}

const SMALL_SPEC = specWithAcs('turbo-demo', [
  'The system shall store a greeting in `src/app.cjs`.',
  'The system shall read the greeting from `src/app.cjs`.',
  'The system shall print the greeting from `src/app.cjs`.'
]);

function setupRepo(specContent) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-turbo-'));
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(path.join(root, 'src'), { recursive: true });
  fs.mkdirSync(specsDir, { recursive: true });
  fs.writeFileSync(path.join(specsDir, 'turbo-demo.md'), specContent);
  fs.writeFileSync(path.join(root, 'src', 'app.cjs'), '// baseline\n');
  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
  execSync('git add .sdw src', { cwd: root, stdio: 'ignore' });
  execSync('git commit -qm "baseline"', { cwd: root, stdio: 'ignore' });
  return root;
}

function captureLogs(fn) {
  const logs = [];
  const origLog = console.log;
  const origErr = console.error;
  console.log = (...args) => logs.push(args.join(' '));
  console.error = (...args) => logs.push(args.join(' '));
  try {
    return { result: fn(), logs };
  } finally {
    console.log = origLog;
    console.error = origErr;
  }
}

function writeEvidence(root, runId, evidence) {
  const evidencePath = path.join(root, `${runId}.evidence.json`);
  fs.writeFileSync(evidencePath, JSON.stringify(evidence, null, 2), 'utf8');
  return evidencePath;
}

test('AC9/flags: parseArgs records --turbo, --turbo-forced, and --turbo-auto; legacy states read as full', () => {
  const parsed = sdwRun.parseArgs(['run', 'spec.md', '--turbo', '--turbo-auto']);
  assert.equal(parsed.turbo, true);
  assert.equal(parsed.turboForced, false);
  assert.equal(parsed.turboAuto, true);
  assert.equal(sdwRun.parseArgs(['resume']).turbo, false);
  assert.equal(sdwRun.runModeOf({}), 'full', 'legacy state without a mode reads as full');
  assert.equal(sdwRun.runModeOf({ mode: 'turbo' }), 'turbo');
  const defaultLimits = { acLimit: 15, targetFileLimit: 6 };
  assert.deepEqual(sdwRun.turboGuardrailVerdict(15, 6, defaultLimits), { pass: true, acCount: 15, targetFileCount: 6, acLimit: 15, targetFileLimit: 6 });
  assert.equal(sdwRun.turboGuardrailVerdict(16, 6, defaultLimits).pass, false);
  assert.equal(sdwRun.turboGuardrailVerdict(15, 7, defaultLimits).pass, false);
});

test('AC2/AC4: a turbo run records Steps 3/5/7 skipped with one synthetic task and Step 2-lite resolutions', () => {
  const root = setupRepo(SMALL_SPEC);
  try {
    const { result } = captureLogs(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/turbo-demo.md',
      turbo: true,
      segregateTests: false
    }));
    assert.equal(result, 4, 'turbo dispatch pauses like a full run');

    const state = stateManager.findLatestRunState(root);
    assert.equal(state.mode, 'turbo', 'mode recorded at creation');
    assert.equal(state.steps[3].status, 'skipped');
    assert.equal(state.steps[3].output.reason, 'turbo');
    assert.equal(state.steps[3].output.guardrail, 'pass');
    assert.equal(state.dagTasks.length, 1);
    assert.equal(state.dagTasks[0].id, 'task-turbo');
    assert.deepEqual(state.dagTasks[0].coveredAcs, ['AC1', 'AC2', 'AC3']);
    assert.equal(state.steps[4].dispatch.activeTaskId, 'task-turbo');
    assert.equal(state.worktrees.length, 0, 'turbo creates no per-task worktrees');

    // Step 2-lite: gaps auto-resolved with recorded defaults, blueprint kept.
    const gapsResolved = (state.steps[2].output.gapsResolved || []);
    assert.ok(gapsResolved.length > 0, 'minimal spec has decision gaps');
    for (const gap of gapsResolved) assert.ok(gap.chosenOption, `gap ${gap.dimension} records a default`);
    assert.ok(Array.isArray(state.steps[2].output.blueprint.targetFiles));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00174 CR-001 regression: real turbo dispatch prompt resolves the implementation brief and config identity', () => {
  const root = setupRepo(SMALL_SPEC);
  try {
    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
      llmConfig: { implement: { model: 'opencode-go/impl-model', effort: 'xhigh' } },
      harness: { adapter: 'opencode' }
    }, null, 2), 'utf8');
    const { result } = captureLogs(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/turbo-demo.md',
      turbo: true,
      segregateTests: false
    }));
    assert.equal(result, 4, 'turbo dispatch pauses like a full run');
    const state = stateManager.findLatestRunState(root);
    assert.equal(state.steps[4].dispatch.activeTaskId, 'task-turbo');
    const promptPath = path.resolve(root, state.steps[4].tasks['task-turbo'].promptPath);
    const prompt = fs.readFileSync(promptPath, 'utf8');
    assert.equal(prompt.split('\n')[0], '## Role Brief: implementation',
      'real turbo dispatch prompt must open with the implementation role brief');
    for (const line of [
      '- Provider: opencode-go',
      '- Model: opencode-go/impl-model#xhigh',
      '- Effective effort: xhigh',
      '- Harness: opencode'
    ]) {
      assert.ok(prompt.includes(line), `real turbo dispatch prompt must carry resolved identity line "${line}"`);
    }
    assert.ok(!prompt.includes('- unresolved role brief:'), 'turbo dispatch prompt must not render an unresolved role brief');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00184 AC1/AC2: a mid-session model change applies to the next turbo dispatch, not the in-flight one', () => {
  const root = setupRepo(SMALL_SPEC);
  try {
    const configPath = path.join(root, '.sdw', 'config.json');
    const writeLlm = (model, effort) => fs.writeFileSync(configPath, JSON.stringify({
      llmConfig: { implement: { model, effort } },
      harness: { adapter: 'opencode' }
    }, null, 2), 'utf8');

    writeLlm('vendor/first-model', 'high');
    const first = captureLogs(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/turbo-demo.md',
      turbo: true,
      segregateTests: false
    }));
    assert.equal(first.result, 4, 'first turbo dispatch pauses like a full run');
    const firstState = stateManager.findLatestRunState(root);
    const runId = firstState.runId;
    const firstPromptPath = path.resolve(root, firstState.steps[4].tasks['task-turbo'].promptPath);
    const firstPrompt = fs.readFileSync(firstPromptPath, 'utf8');
    assert.ok(firstPrompt.includes('- Model: vendor/first-model#high'), 'first dispatch carries its resolved model');
    assert.equal(firstState.steps[4].tasks['task-turbo'].model, 'vendor/first-model', 'in-flight dispatch keeps its model');

    // Operator tries a different model mid-session.
    writeLlm('vendor/second-model', 'max');
    assert.equal(sdwRun.cmdTaskAbandon({ root, runId, taskId: 'task-turbo', reason: 'try a new model' }), 0);
    const second = captureLogs(() => sdwRun.cmdTaskNext({ root, runId, json: true }));
    assert.equal(second.result, 0, 'a released turbo task dispatches again');
    const nextState = stateManager.findLatestRunState(root);
    assert.equal(nextState.steps[4].tasks['task-turbo'].model, 'vendor/second-model', 'next dispatch uses the newest config');
    const secondPrompt = fs.readFileSync(firstPromptPath, 'utf8');
    const secondModelLine = secondPrompt.split('\n').find(line => line.startsWith('- Model:'));
    assert.equal(secondModelLine, '- Model: vendor/second-model#max', 'next dispatch identity names the new model');
    assert.ok(firstPrompt.includes('- Model: vendor/first-model#high'), 'the earlier prompt snapshot is unchanged');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC4: turbo with --interactive keeps the grilling pause', () => {
  const root = setupRepo(SMALL_SPEC);
  try {
    const { result } = captureLogs(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/turbo-demo.md',
      turbo: true,
      interactive: true,
      segregateTests: false
    }));
    assert.equal(result, 3, 'interactive turbo pauses at the grilling gate');
    const state = stateManager.findLatestRunState(root);
    assert.equal(state.steps[2].status, 'paused_grilling_gate');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC3: turbo over 15 acceptance criteria refuses at Step 3 before dispatch, naming counts and remedy', () => {
  const acs = Array.from({ length: 16 }, (_, i) => `The system shall handle case ${i + 1} in \`src/app.cjs\`.`);
  const root = setupRepo(specWithAcs('turbo-demo', acs));
  try {
    const { result, logs } = captureLogs(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/turbo-demo.md',
      turbo: true,
      segregateTests: false
    }));
    assert.equal(result, 1);
    const state = stateManager.findLatestRunState(root);
    assert.equal(state.mode, 'turbo', 'mode stays locked on refusal');
    assert.equal(state.steps[3].status, 'failed');
    assert.equal(state.steps[3].output.turboIneligible, true);
    assert.equal(state.steps[3].output.acCount, 16);
    assert.equal(state.dagTasks.length, 0, 'no synthetic task is dispatched');
    assert.match(logs.join('\n'), /Turbo refused/);
    assert.match(logs.join('\n'), /16 acceptance criteria \(limit 15\)/);
    assert.match(logs.join('\n'), /new full run/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC3: turbo over 6 resolved target files refuses naming the file count', () => {
  const root = setupRepo(specWithAcs('turbo-demo', [
    'The system shall update `src/a.cjs`, `src/b.cjs`, `src/c.cjs`, and `src/d.cjs`.',
    'The system shall update `src/e.cjs`, `src/f.cjs`, and `src/g.cjs`.'
  ]));
  try {
    const { result, logs } = captureLogs(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/turbo-demo.md',
      turbo: true,
      segregateTests: false
    }));
    assert.equal(result, 1);
    const state = stateManager.findLatestRunState(root);
    assert.equal(state.steps[3].output.targetFileCount, 7);
    assert.match(logs.join('\n'), /7 resolved target files \(limit 6\)/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC5/AC6: turbo evidence gate rejects missing and unresolvable pointers before checkpoint, then accepts complete pointers', () => {
  const root = setupRepo(SMALL_SPEC);
  try {
    captureLogs(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/turbo-demo.md',
      turbo: true,
      segregateTests: false
    }));
    const state = stateManager.findLatestRunState(root);
    const runId = state.runId;
    fs.appendFileSync(path.join(root, 'src', 'app.cjs'), '// turbo work\n');
    const base = {
      taskId: 'task-turbo',
      status: 'success',
      acIds: ['AC1', 'AC2', 'AC3'],
      filesChanged: ['src/app.cjs'],
      tests: [],
      summary: 'turbo implementation'
    };

    const missing = captureLogs(() => sdwRun.cmdTaskFinish({
      root, runId, taskId: 'task-turbo',
      evidencePath: writeEvidence(root, runId, { ...base })
    }));
    assert.equal(missing.result, 1, 'evidence without acEvidence rejects');
    assert.match(missing.logs.join('\n'), /AC1, AC2, AC3/);
    let after = stateManager.loadRunState(root, runId);
    assert.equal(after.steps[4].dispatch.activeTaskId, 'task-turbo', 'task stays dispatched');

    const badPointer = captureLogs(() => sdwRun.cmdTaskFinish({
      root, runId, taskId: 'task-turbo',
      evidencePath: writeEvidence(root, runId, {
        ...base,
        acEvidence: { AC1: 'src/app.cjs', AC2: 'src/missing.cjs', AC3: 'src/app.cjs::work' }
      })
    }));
    assert.equal(badPointer.result, 1, 'unresolvable pointer rejects');
    assert.match(badPointer.logs.join('\n'), /AC2/);
    after = stateManager.loadRunState(root, runId);
    assert.equal(after.steps[4].dispatch.activeTaskId, 'task-turbo', 'task still dispatched after rejection');
    const tags = execSync('git tag --list', { cwd: root, encoding: 'utf8' }).trim();
    assert.equal(tags, '', 'no checkpoint tag was created for rejected evidence');

    const accepted = captureLogs(() => sdwRun.cmdTaskFinish({
      root, runId, taskId: 'task-turbo',
      evidencePath: writeEvidence(root, runId, {
        ...base,
        acEvidence: { AC1: 'src/app.cjs', AC2: 'src/app.cjs::work', AC3: 'src/app.cjs:2' }
      })
    }));
    assert.equal(accepted.result, 0, 'complete resolvable pointers accept');
    const done = stateManager.loadRunState(root, runId);
    assert.equal(done.steps[4].tasks['task-turbo'].status, 'completed');
    assert.deepEqual(done.steps[4].tasks['task-turbo'].acEvidence.AC2, 'src/app.cjs::work');
    assert.ok(done.steps[4].tasks['task-turbo'].checkpointTag, 'checkpoint saved like the full path');
    assert.equal(done.steps[4].status, 'completed');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC10: score submit and review submit refuse on a turbo run', () => {
  const root = setupRepo(SMALL_SPEC);
  try {
    captureLogs(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/turbo-demo.md',
      turbo: true,
      segregateTests: false
    }));
    const state = stateManager.findLatestRunState(root);
    const score = captureLogs(() => sdwRun.cmdScoreSubmit({ root, runId: state.runId, verdictPath: 'verdict.json' }));
    assert.equal(score.result, 1);
    assert.match(score.logs.join('\n'), /Step 5.*skipped/i);
    const review = captureLogs(() => sdwRun.cmdReviewSubmit({ root, runId: state.runId, reportPath: 'report.json' }));
    assert.equal(review.result, 1);
    assert.match(review.logs.join('\n'), /Step 7.*skipped/i);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC9: --turbo on resume of a full run refuses without mutating state', () => {
  const root = setupRepo(SMALL_SPEC);
  try {
    captureLogs(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/turbo-demo.md',
      segregateTests: false
    }));
    const state = stateManager.findLatestRunState(root);
    assert.equal(state.mode, 'full');
    const stateFile = stateManager.getStateFilePath(root, state.runId);
    const before = fs.readFileSync(stateFile, 'utf8');
    const { result, logs } = captureLogs(() => sdwRun.cmdResume({ root, runId: state.runId, turbo: true }));
    assert.equal(result, 1);
    assert.match(logs.join('\n'), /recorded mode "full"/);
    assert.equal(fs.readFileSync(stateFile, 'utf8'), before, 'no state mutation on refusal');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC11: dry-run with --turbo prints the short-path plan and preliminary guardrail verdict', (t) => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-turbo-dry-'));
  t.after(() => fs.rmSync(tmpRoot, { recursive: true, force: true }));
  const spec = path.join(tmpRoot, '.sdw', 'specs', '00142-feat-sdw-run-turbo-short-path-skips-dag-.md');
  fs.mkdirSync(path.dirname(spec), { recursive: true });
  fs.writeFileSync(spec, canonicalSpec({
    slug: '00142-feat-sdw-run-turbo-short-path-skips-dag-',
    title: 'Turbo short path fixture',
    acs: Array.from({ length: 18 }, (_, i) => `The system shall satisfy turbo criterion ${i + 1}.`),
  }), 'utf8');
  const capture = (specPath, slug) => {
    const logs = [];
    const orig = console.log;
    console.log = (...args) => logs.push(args.join(' '));
    try {
      const code = sdwRun.printRunDryRunPlan({
        targetRoot: tmpRoot,
        resolvedSpec: specPath,
        specSlug: slug,
        config: {},
        options: { turbo: true }
      });
      return { code, output: logs.join('\n') };
    } finally {
      console.log = orig;
    }
  };

  const refused = capture(spec, '00142-feat-sdw-run-turbo-short-path-skips-dag-');
  assert.equal(refused.code, 0);
  assert.match(refused.output, /3 dag_generation \(skipped: turbo\)/);
  assert.match(refused.output, /5 scoring \(skipped: turbo\)/);
  assert.match(refused.output, /7 code_review \(skipped: turbo\)/);
  assert.match(refused.output, /8 pr_preparation \(retained/);
  assert.match(refused.output, /18 acceptance criteria \(limit 15\) -> refuse/);

  const passingSpec = path.join(tmpRoot, '.sdw', 'specs', '00040-sdw-branching-strategy.md');
  fs.writeFileSync(passingSpec, canonicalSpec({
    slug: '00040-sdw-branching-strategy',
    title: 'Branching strategy fixture',
    acs: [
      'The system shall plan the trunk strategy.',
      'The system shall plan the gitflow strategy.',
      'The system shall record the branch plan.',
    ],
  }), 'utf8');
  const passing = capture(passingSpec, '00040-sdw-branching-strategy');
  assert.equal(passing.code, 0);
  assert.match(passing.output, /Turbo guardrail \(preliminary\): \d+ acceptance criteria \(limit 15\) -> pass/);
});

test('AC8/AC13: ship-pr gate passes a recorded turbo Step 5 skip as turbo-satisfied and the PR body discloses the waiver', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-turbo-ship-'));
  try {
    const stateDir = path.join(root, '.sdw', 'state');
    fs.mkdirSync(stateDir, { recursive: true });
    const turboState = {
      runId: 'run-turbo',
      specSlug: 'turbo-demo',
      mode: 'turbo',
      score: null,
      steps: {
        4: { status: 'completed' },
        5: { status: 'skipped', output: { reason: 'turbo' } },
        6: { status: 'completed' },
        7: { status: 'skipped', output: { reason: 'turbo' } }
      }
    };
    fs.writeFileSync(path.join(stateDir, 'run-turbo.state.json'), JSON.stringify(turboState), 'utf8');
    const gate = sdwShipPr.evaluateRunStateGate(root, 'run-turbo', 'turbo-demo', { scoreMin: 9 }, { scmCodeReviewEnabled: true });
    assert.equal(gate.passed, true, 'turbo-satisfied score and turbo-skipped review pass');
    assert.equal(gate.turboSatisfied, true);
    assert.equal(gate.scoreResult, 'turbo-satisfied');

    const fullState = { ...turboState, runId: 'run-full', mode: 'full', steps: { 4: { status: 'completed' }, 5: { status: 'pending' }, 6: { status: 'completed' }, 7: { status: 'completed' } } };
    delete fullState.score;
    fs.writeFileSync(path.join(stateDir, 'run-full.state.json'), JSON.stringify(fullState), 'utf8');
    const fullGate = sdwShipPr.evaluateRunStateGate(root, 'run-full', 'turbo-demo', { scoreMin: 9 }, { scmCodeReviewEnabled: false });
    assert.equal(fullGate.passed, false, 'full run with missing score still fails');
    assert.equal(fullGate.scoreResult, 'missing');

    const body = sdwShipPr.buildPrBody({
      specSlug: 'turbo-demo', head: 'feature/x', base: 'develop',
      commits: [{ short: 'abc', subject: 'feat: x', author: 'me', date: 'now' }],
      files: ['src/app.cjs'], config: {}, turbo: true
    });
    assert.match(body, /Turbo delivery: judge scoring \(Step 5\) and local code review \(Step 7\) were skipped/);
    assert.match(body, /not a passed review/);
    const fullBody = sdwShipPr.buildPrBody({
      specSlug: 'turbo-demo', head: 'feature/x', base: 'develop',
      commits: [{ short: 'abc', subject: 'feat: x', author: 'me', date: 'now' }],
      files: ['src/app.cjs'], config: {}
    });
    assert.doesNotMatch(fullBody, /Turbo delivery/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00153 AC3: --full-tests coexists with --turbo in parseArgs', () => {
  const parsed = sdwRun.parseArgs(['run', 'spec.md', '--turbo', '--full-tests']);
  assert.equal(parsed.turbo, true, '--turbo still parses alongside --full-tests');
  assert.strictEqual(parsed.fullTests, true, '--full-tests must parse alongside --turbo');
  assert.strictEqual(sdwRun.parseArgs(['run', 'spec.md', '--turbo']).fullTests, false, 'omitted --full-tests reads as exactly false');
});

test('00153 AC3: --full-tests does not bypass the turbo mode lock', () => {
  const root = setupRepo(SMALL_SPEC);
  try {
    const state = stateManager.createRunState({
      root,
      specPath: '.sdw/specs/turbo-demo.md',
      slug: 'turbo-demo'
    });
    assert.equal(sdwRun.runModeOf(state), 'full', 'fresh state reads as mode full');
    const { result, logs } = captureLogs(() => sdwRun.cmdRun({
      root,
      runId: state.runId,
      specPath: '.sdw/specs/turbo-demo.md',
      turbo: true,
      fullTests: true
    }));
    assert.equal(result, 1, 'turbo on a full-mode run must refuse even with --full-tests');
    assert.match(
      logs.join('\n'),
      /--turbo conflicts with the recorded mode "full"/,
      'the refusal must name the recorded turbo mode lock'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00170-turbo-guardrail-resolution-split-00159-a (AC1-AC3). TDD-red: sdw-run
// still uses the hardcoded 15/6 constants, so configured-limit cases below fail
// until the resolved limits are threaded into Step 3 and the dry-run plan.
// ---------------------------------------------------------------------------

function writeGuardrailConfig(root, limits) {
  fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify(limits, null, 2), 'utf8');
}

function acsOf(count) {
  return Array.from({ length: count }, (_, i) => `The system shall handle case ${i + 1}.`);
}

test('00170 AC2: a configured AC limit lets a 16-AC single-run --turbo pass (default 15 would refuse)', () => {
  const root = setupRepo(specWithAcs('turbo-demo', acsOf(16)));
  try {
    writeGuardrailConfig(root, { turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
    const { result } = captureLogs(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/turbo-demo.md',
      turbo: true,
      segregateTests: false
    }));
    assert.equal(result, 4, '16 ACs fit the configured limit 20 and dispatch like a normal turbo run');
    const state = stateManager.findLatestRunState(root);
    assert.equal(state.steps[3].status, 'skipped');
    assert.equal(state.steps[3].output.guardrail, 'pass');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00170 AC2: unforced --turbo beyond a configured limit refuses naming the configured values and remedy', () => {
  const root = setupRepo(specWithAcs('turbo-demo', acsOf(21)));
  try {
    writeGuardrailConfig(root, { turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
    const { result, logs } = captureLogs(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/turbo-demo.md',
      turbo: true,
      segregateTests: false
    }));
    assert.equal(result, 1);
    assert.match(logs.join('\n'), /21 acceptance criteria \(limit 20\)/, 'the refusal prints the configured 20');
    assert.match(logs.join('\n'), /new full run/, 'the remedy is still offered');
    const state = stateManager.findLatestRunState(root);
    assert.equal(state.steps[3].output.acCount, 21);
    assert.equal(state.steps[3].output.turboIneligible, true);
    assert.equal(state.dagTasks.length, 0, 'no synthetic task dispatched');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00170 AC3: --turbo-forced bypasses the configured guardrail and records counts plus limits in the bypassed warning', () => {
  const root = setupRepo(specWithAcs('turbo-demo', acsOf(21)));
  try {
    writeGuardrailConfig(root, { turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
    const { result } = captureLogs(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/turbo-demo.md',
      turbo: true,
      turboForced: true,
      segregateTests: false
    }));
    assert.equal(result, 4, 'forced turbo dispatches despite exceeding the configured limit');
    const state = stateManager.findLatestRunState(root);
    assert.equal(state.steps[3].output.guardrail, 'bypassed');
    const warning = state.steps[3].output.bypassedWarning || '';
    assert.match(warning, /21/, 'the warning records the actual AC count');
    assert.match(warning, /20/, 'the warning records the configured AC limit');
    assert.match(warning, /4/, 'the warning records the configured target-file limit');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('CR-003: degraded loadProjectConfig fallback omits guardrail literals and resolver defaults 15/6', () => {
  const root = setupRepo(SMALL_SPEC);
  try {
    // Legacy flat verification keys make sdw-config loadConfig throw, forcing
    // loadProjectConfig's degraded fallback.
    writeGuardrailConfig(root, { testCommand: 'node -e "process.exit(0)"' });
    const config = sdwRun.loadProjectConfig(root, {});
    assert.equal(Object.prototype.hasOwnProperty.call(config, 'turboGuardrailMaxAcs'), false,
      'degraded fallback carries no turboGuardrailMaxAcs literal');
    assert.equal(Object.prototype.hasOwnProperty.call(config, 'turboGuardrailMaxTargetFiles'), false,
      'degraded fallback carries no turboGuardrailMaxTargetFiles literal');
    assert.deepEqual(sdwConfig.resolveTurboGuardrailLimits(config), { acLimit: 15, targetFileLimit: 6 },
      'absent keys resolve through the single shared resolver to 15/6');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00170 AC2: dry-run preliminary guardrail prints the configured AC limit', (t) => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-turbo-dry-limit-'));
  t.after(() => fs.rmSync(tmpRoot, { recursive: true, force: true }));
  const spec = path.join(tmpRoot, '.sdw', 'specs', '00142-feat-sdw-run-turbo-short-path-skips-dag-.md');
  fs.mkdirSync(path.dirname(spec), { recursive: true });
  fs.writeFileSync(spec, canonicalSpec({
    slug: '00142-feat-sdw-run-turbo-short-path-skips-dag-',
    title: 'Turbo short path fixture',
    acs: Array.from({ length: 18 }, (_, i) => `The system shall satisfy turbo criterion ${i + 1}.`),
  }), 'utf8');
  const logs = [];
  const orig = console.log;
  console.log = (...args) => logs.push(args.join(' '));
  try {
    const code = sdwRun.printRunDryRunPlan({
      targetRoot: tmpRoot,
      resolvedSpec: spec,
      specSlug: '00142-feat-sdw-run-turbo-short-path-skips-dag-',
      config: { turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 },
      options: { turbo: true }
    });
    assert.equal(code, 0);
    assert.match(logs.join('\n'), /18 acceptance criteria \(limit 20\) -> pass/,
      'the preliminary guardrail uses the configured 20, not the hardcoded 15');
  } finally {
    console.log = orig;
  }
});

test('00170 zero limit: verdict at 0 AC limit rejects a positive-AC spec and unforced --turbo refuses naming limit 0', () => {
  const root = setupRepo(specWithAcs('turbo-demo', acsOf(1)));
  try {
    writeGuardrailConfig(root, { turboGuardrailMaxAcs: 0, turboGuardrailMaxTargetFiles: 6 });
    const verdict = sdwRun.turboGuardrailVerdict(1, 0, { acLimit: 0, targetFileLimit: 6 });
    assert.equal(verdict.acLimit, 0, 'resolver keeps the configured 0 AC limit without clamping to 1');
    assert.equal(verdict.pass, false, '1 AC does not fit a 0 AC limit');
    const { result, logs } = captureLogs(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/turbo-demo.md',
      turbo: true,
      segregateTests: false
    }));
    assert.equal(result, 1, 'unforced --turbo refuses a positive-AC spec at limit 0');
    assert.match(logs.join('\n'), /1 acceptance criteria \(limit 0\)/, 'the refusal names the configured 0 AC limit');
    assert.match(logs.join('\n'), /new full run/, 'the remedy is still offered');
    const state = stateManager.findLatestRunState(root);
    assert.equal(state.steps[3].status, 'failed');
    assert.equal(state.steps[3].output.turboIneligible, true);
    assert.equal(state.steps[3].output.acCount, 1);
    assert.equal(state.dagTasks.length, 0, 'no synthetic task dispatched');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00171-turbo-guardrail-snapshot-docs-split-00159-b (AC2). TDD-red: the Step 3
// skipped/refusal/bypass outputs and state.turboFallback do not yet record the
// resolved acLimit / targetFileLimit beside the counts.
// ---------------------------------------------------------------------------

test('00171 AC2: a passing Step 3 records the applied limits beside the counts', () => {
  const root = setupRepo(specWithAcs('turbo-demo', acsOf(16)));
  try {
    writeGuardrailConfig(root, { turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
    const { result } = captureLogs(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/turbo-demo.md',
      turbo: true,
      segregateTests: false
    }));
    assert.equal(result, 4, '16 ACs fit the configured 20 and dispatch');
    const output = stateManager.findLatestRunState(root).steps[3].output;
    assert.equal(output.guardrail, 'pass');
    assert.equal(output.acCount, 16);
    assert.equal(output.acLimit, 20, 'the run state records the applied AC limit');
    assert.equal(output.targetFileLimit, 4, 'the run state records the applied target-file limit');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00171 AC2: an unforced refusal records the applied limits beside the counts', () => {
  const root = setupRepo(specWithAcs('turbo-demo', acsOf(21)));
  try {
    writeGuardrailConfig(root, { turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
    const { result } = captureLogs(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/turbo-demo.md',
      turbo: true,
      segregateTests: false
    }));
    assert.equal(result, 1);
    const output = stateManager.findLatestRunState(root).steps[3].output;
    assert.equal(output.turboIneligible, true);
    assert.equal(output.acCount, 21);
    assert.equal(output.acLimit, 20, 'the refusal records the configured AC limit');
    assert.equal(output.targetFileLimit, 4, 'the refusal records the configured target-file limit');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00171 AC2: a forced bypass records the applied limits beside the counts and warning', () => {
  const root = setupRepo(specWithAcs('turbo-demo', acsOf(21)));
  try {
    writeGuardrailConfig(root, { turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
    const { result } = captureLogs(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/turbo-demo.md',
      turbo: true,
      turboForced: true,
      segregateTests: false
    }));
    assert.equal(result, 4, 'forced turbo dispatches beyond the limit');
    const output = stateManager.findLatestRunState(root).steps[3].output;
    assert.equal(output.guardrail, 'bypassed');
    assert.equal(output.acCount, 21);
    assert.equal(output.acLimit, 20, 'the bypass records the configured AC limit');
    assert.equal(output.targetFileLimit, 4, 'the bypass records the configured target-file limit');
    assert.match(output.bypassedWarning, /21/);
    assert.match(output.bypassedWarning, /20/);
    assert.match(output.bypassedWarning, /4/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00171 AC2: a batch-auto Step 3 fallback records the applied limits in state.turboFallback', () => {
  const root = setupRepo(specWithAcs('turbo-demo', acsOf(21)));
  try {
    writeGuardrailConfig(root, { turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
    captureLogs(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/turbo-demo.md',
      turbo: true,
      turboAuto: true,
      segregateTests: false
    }));
    const state = stateManager.findLatestRunState(root);
    assert.ok(state.turboFallback, 'an auto item beyond the limit finalizes to a full-path fallback');
    assert.equal(state.turboFallback.basis, 'auto-fallback');
    assert.equal(
      state.turboFallback.acLimit,
      20,
      'the fallback record explains which AC limit caused it'
    );
    assert.equal(
      state.turboFallback.targetFileLimit,
      4,
      'the fallback record explains which target-file limit caused it'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00171 AC1/AC2: a legacy run state without limit fields stays readable and resumes without rewrite', () => {
  const root = setupRepo(SMALL_SPEC);
  try {
    writeGuardrailConfig(root, { turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
    captureLogs(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/turbo-demo.md',
      turbo: true,
      segregateTests: false
    }));
    const state = stateManager.findLatestRunState(root);
    const statePath = stateManager.getStateFilePath(root, state.runId);
    const legacy = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    delete legacy.steps[3].output.acLimit;
    delete legacy.steps[3].output.targetFileLimit;
    if (legacy.turboFallback) {
      delete legacy.turboFallback.acLimit;
      delete legacy.turboFallback.targetFileLimit;
    }
    fs.writeFileSync(statePath, JSON.stringify(legacy, null, 2), 'utf8');

    const { result } = captureLogs(() => sdwRun.cmdResume({ root, runId: state.runId, segregateTests: false }));
    assert.equal(result, 4, 'a legacy turbo state resumes to the dispatch pause');
    const resumed = stateManager.loadRunState(root, state.runId);
    assert.equal(sdwRun.runModeOf(resumed), 'turbo', 'the locked mode is still readable');
    assert.equal(
      Object.prototype.hasOwnProperty.call(resumed.steps[3].output, 'acLimit'),
      false,
      'a legacy Step 3 output is not rewritten with a limit field on resume'
    );
    assert.equal(
      Object.prototype.hasOwnProperty.call(resumed.steps[3].output, 'targetFileLimit'),
      false,
      'a legacy Step 3 output is not rewritten with a limit field on resume'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00171 AC2 sequence: a failure recorded after a passed guardrail keeps the recorded limits', () => {
  const root = setupRepo(SMALL_SPEC);
  try {
    writeGuardrailConfig(root, { turboGuardrailMaxAcs: 20, turboGuardrailMaxTargetFiles: 4 });
    captureLogs(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/turbo-demo.md',
      turbo: true,
      segregateTests: false
    }));
    const state = stateManager.findLatestRunState(root);
    const before = state.steps[3].output;
    assert.equal(before.acLimit, 20, 'the passed guardrail records its limit first');

    const base = {
      taskId: 'task-turbo',
      status: 'success',
      acIds: ['AC1', 'AC2', 'AC3'],
      filesChanged: ['src/app.cjs'],
      tests: [],
      summary: 'turbo implementation'
    };
    const rejected = captureLogs(() => sdwRun.cmdTaskFinish({
      root,
      runId: state.runId,
      taskId: 'task-turbo',
      evidencePath: writeEvidence(root, state.runId, { ...base })
    }));
    assert.equal(rejected.result, 1, 'evidence without acEvidence is rejected after the passed guardrail');
    const after = stateManager.loadRunState(root, state.runId);
    assert.equal(after.steps[4].dispatch.activeTaskId, 'task-turbo', 'the task stays dispatched');
    assert.equal(after.steps[3].output.acLimit, 20, 'the recorded AC limit survives the later failure');
    assert.equal(after.steps[3].output.targetFileLimit, 4, 'the recorded target-file limit survives the later failure');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00171 AC4: invalid configured limits fail closed in run consumption naming the key', () => {
  const root = setupRepo(SMALL_SPEC);
  try {
    writeGuardrailConfig(root, { turboGuardrailMaxAcs: -1, turboGuardrailMaxTargetFiles: 4 });
    assert.throws(
      () => sdwRun.cmdRun({
        root,
        specPath: '.sdw/specs/turbo-demo.md',
        turbo: true,
        segregateTests: false
      }),
      /turboGuardrailMaxAcs/,
      'the downstream consumption surfaces the companion validation failure naming the key'
    );
    const state = stateManager.findLatestRunState(root);
    assert.notEqual(state.steps[3].status, 'skipped', 'no turbo guardrail decision is recorded from an invalid limit');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00171 CR-001: batch-delegated runs receive the manifest snapshot limits over
// the CLI and apply them at Step 3 over live .sdw/config.json edits.
// ---------------------------------------------------------------------------

test('00171 CR-001: parseArgs records snapshot guardrail limit flags only when present', () => {
  const withSnapshot = sdwRun.parseArgs(['run', 'spec.md', '--turbo', '--turbo-auto', '--turbo-ac-limit', '20', '--turbo-file-limit=4']);
  assert.equal(withSnapshot.turboAcLimit, 20);
  assert.equal(withSnapshot.turboFileLimit, 4);
  const plain = sdwRun.parseArgs(['run', 'spec.md', '--turbo']);
  assert.equal(plain.turboAcLimit, undefined);
  assert.equal(plain.turboFileLimit, undefined);
});

test('00171 CR-001: a forwarded snapshot outranks a lowered live config at Step 3 while a plain single run still uses live config', () => {
  const root = setupRepo(specWithAcs('turbo-demo', acsOf(16)));
  try {
    writeGuardrailConfig(root, { turboGuardrailMaxAcs: 5, turboGuardrailMaxTargetFiles: 1 });
    const parsed = sdwRun.parseArgs(['run', '.sdw/specs/turbo-demo.md', '--turbo', '--turbo-ac-limit', '20', '--turbo-file-limit', '4']);
    const { result } = captureLogs(() => sdwRun.cmdRun({
      ...parsed,
      root,
      specPath: '.sdw/specs/turbo-demo.md',
      segregateTests: false
    }));
    assert.equal(result, 4, '16 ACs are admitted by the forwarded 20/4 snapshot despite the live 5/1 config');
    const state = stateManager.findLatestRunState(root);
    assert.equal(state.mode, 'turbo');
    assert.equal(state.steps[3].status, 'skipped');
    assert.equal(state.steps[3].output.guardrail, 'pass');
    assert.equal(state.steps[3].output.acLimit, 20);
    assert.equal(state.steps[3].output.targetFileLimit, 4);

    const plainRoot = setupRepo(specWithAcs('turbo-demo', acsOf(16)));
    try {
      writeGuardrailConfig(plainRoot, { turboGuardrailMaxAcs: 5, turboGuardrailMaxTargetFiles: 1 });
      const plain = captureLogs(() => sdwRun.cmdRun({
        root: plainRoot,
        specPath: '.sdw/specs/turbo-demo.md',
        turbo: true,
        segregateTests: false
      }));
      assert.equal(plain.result, 1, 'a single interactive run with no snapshot still uses the live configured limits');
      assert.match(plain.logs.join('\n'), /16 acceptance criteria \(limit 5\)/);
      const plainState = stateManager.findLatestRunState(plainRoot);
      assert.equal(plainState.steps[3].output.turboIneligible, true);
      assert.equal(plainState.steps[3].output.acLimit, 5);
    } finally {
      fs.rmSync(plainRoot, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00171 CR-001: legacy fallback snapshot limits 15/6 outrank a lowered live config at Step 3', () => {
  const root = setupRepo(specWithAcs('turbo-demo', acsOf(10)));
  try {
    writeGuardrailConfig(root, { turboGuardrailMaxAcs: 5, turboGuardrailMaxTargetFiles: 1 });
    const parsed = sdwRun.parseArgs(['run', '.sdw/specs/turbo-demo.md', '--turbo', '--turbo-ac-limit', '15', '--turbo-file-limit', '6']);
    const { result } = captureLogs(() => sdwRun.cmdRun({
      ...parsed,
      root,
      specPath: '.sdw/specs/turbo-demo.md',
      segregateTests: false
    }));
    assert.equal(result, 4, '10 ACs fit the 15/6 legacy fallback snapshot despite the live 5/1 config');
    const output = stateManager.findLatestRunState(root).steps[3].output;
    assert.equal(output.guardrail, 'pass');
    assert.equal(output.acLimit, 15);
    assert.equal(output.targetFileLimit, 6);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00176 AC4: the Step 3 turbo guardrail consumes the same declared target-file
// set as the batch auto decision. Command arguments, regeneration scripts, and
// the specification file itself never inflate it; declared new files count
// before they exist.
// ---------------------------------------------------------------------------

const DECLARED_TURBO_FILES = [
  'skills/widget/scripts/widget.cjs',
  'tests/widget.test.cjs',
  'docs/index.html',
  'scripts/build-site.cjs',
  'skills/sdw-rules/scripts/sdw_rules.cjs',
  'tests/sdw_site.test.cjs',
  'tests/sdw_site_interactions.test.cjs',
  'skills/sdw-spec/scripts/validate_spec.cjs'
];

function writeDeclaredTurboFiles(root) {
  for (const file of DECLARED_TURBO_FILES) {
    const absolute = path.join(root, file);
    fs.mkdirSync(path.dirname(absolute), { recursive: true });
    fs.writeFileSync(absolute, `// fixture ${file}\n`, 'utf8');
  }
}

function declaredTargetSpec(options = {}) {
  const acs = options.acs || [
    '- AC1: The system shall add `fetchWidget` in `skills/widget/scripts/widget.cjs`.',
    '- AC2: The system shall add exact-text tests in `tests/widget.test.cjs`.',
    '- AC3: The system shall keep the explicit-body path unchanged.',
    '- AC4: The system shall preserve the turbo disclosure.',
    '- AC5: The system shall bound the delivery summary.',
    '- AC6: The system shall preserve a caller-supplied body.'
  ];
  const steps = options.steps === undefined ? [
    '5. **Document the contract.** Update `docs/index.html` to describe the widget contract,',
    '   regenerate the skills-data island with `node scripts/build-site.cjs`, and run the site tests.',
    '   Done when: `node scripts/build-site.cjs` succeeds and',
    '   `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` passes.'
  ] : options.steps;
  const exactLine = options.exactLine === undefined
    ? 'Exact files and symbols: `skills/widget/scripts/widget.cjs`, `tests/widget.test.cjs`.'
    : options.exactLine;
  const newFile = options.newFile === undefined
    ? '- `skills/widget/references/widget.md`'
    : options.newFile;
  return [
    '---',
    'slug: turbo-demo',
    '---',
    '# turbo-demo',
    '',
    'Declared target count fixture.',
    '',
    '## Implementation Plan',
    '',
    '### Ordered steps',
    '',
    ...steps,
    '',
    '### Acceptance Criteria',
    ...acs,
    '',
    exactLine,
    '',
    '## New files',
    '',
    newFile,
    '',
    '### Validation commands',
    '',
    '- `node scripts/build-site.cjs`',
    '- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`',
    '- `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`',
    '- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/turbo-demo.md`',
    ''
  ].join('\n');
}

function runDeclaredTurbo(root) {
  return captureLogs(() => sdwRun.cmdRun({
    root,
    specPath: '.sdw/specs/turbo-demo.md',
    turbo: true,
    segregateTests: false
  }));
}

test('00176 AC4: Step 3 counts four declared targets and keeps the spec-00175 shape turbo-eligible', () => {
  const root = setupRepo(declaredTargetSpec());
  try {
    writeDeclaredTurboFiles(root);
    const { result } = runDeclaredTurbo(root);
    assert.equal(result, 4, 'a declared target count within 6 dispatches instead of refusing');
    const state = stateManager.findLatestRunState(root);
    const output = state.steps[3].output;
    assert.equal(output.guardrail, 'pass');
    assert.equal(output.targetFileCount, 4, 'validation commands, scripts and the spec path are excluded');
    assert.deepEqual(
      [...(output.targetFiles || [])].sort(),
      [
        'docs/index.html',
        'skills/widget/references/widget.md',
        'skills/widget/scripts/widget.cjs',
        'tests/widget.test.cjs'
      ],
      'the exact declared target set is recorded at Step 3'
    );
    assert.equal(state.dagTasks[0].targetFiles.length, 4, 'the synthetic task fences only declared files');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00176 AC4 negative: with no declarations Step 3 counts exactly zero target files', () => {
  const root = setupRepo(declaredTargetSpec({
    acs: [
      '- AC1: The system shall preserve the first behaviour.',
      '- AC2: The system shall preserve the second behaviour.',
      '- AC3: The system shall preserve the third behaviour.'
    ],
    steps: [],
    exactLine: '',
    newFile: ''
  }));
  try {
    writeDeclaredTurboFiles(root);
    const { result } = runDeclaredTurbo(root);
    assert.equal(result, 4);
    const output = stateManager.findLatestRunState(root).steps[3].output;
    assert.equal(output.targetFileCount, 0, 'backticked validation paths are not declared targets');
    assert.deepEqual(output.targetFiles, [], 'the exact fallback is an empty target set');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00176 AC4: Step 3 counts a declared new file before it exists', () => {
  const root = setupRepo(declaredTargetSpec({
    acs: [
      '- AC1: The system shall preserve the first behaviour.',
      '- AC2: The system shall preserve the second behaviour.'
    ],
    steps: [],
    exactLine: ''
  }));
  try {
    writeDeclaredTurboFiles(root);
    assert.equal(
      fs.existsSync(path.join(root, 'skills/widget/references/widget.md')),
      false,
      'the declared new file is absent on disk'
    );
    const { result } = runDeclaredTurbo(root);
    assert.equal(result, 4, 'the declared count of one stays under the default guardrail');
    const output = stateManager.findLatestRunState(root).steps[3].output;
    assert.equal(output.targetFileCount, 1, 'the new file is counted without an existence check');
    assert.deepEqual(output.targetFiles, ['skills/widget/references/widget.md']);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00176 AC5 (Task 3): the Step 3 turbo guardrail excludes validation-command
// arguments, regeneration script paths, and the specification file itself when
// they appear inside acceptance criteria but are not declared targets. TDD-red
// for the task-3-impl-owned extraction behavior.
// ---------------------------------------------------------------------------

test('00176 AC5: Step 3 excludes command/script/spec paths named in ACs, counting exactly zero', () => {
  const root = setupRepo(declaredTargetSpec({
    acs: [
      '- AC1: The system shall validate with `node --test tests/sdw_site.test.cjs` and keep behaviour.',
      '- AC2: The system shall regenerate with `node scripts/build-site.cjs`.',
      '- AC3: The system shall preserve the source at `.sdw/specs/turbo-demo.md`.'
    ],
    steps: [],
    exactLine: '',
    newFile: ''
  }));
  try {
    writeDeclaredTurboFiles(root);
    const { result } = runDeclaredTurbo(root);
    assert.equal(result, 4, 'an empty declared count stays turbo-eligible and dispatches');
    const output = stateManager.findLatestRunState(root).steps[3].output;
    assert.equal(output.guardrail, 'pass');
    assert.equal(output.targetFileCount, 0, 'no command argument, script, or spec path is declared');
    assert.deepEqual(output.targetFiles, [], 'the exact fallback is an empty target set');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00176 AC6: batch preflight and the sdw-run Step 3 guardrail resolve the same
// declared target-file count, so an item judged turbo-eligible by the batch
// does not fall back to full when the delegated run reaches Step 3.
// ---------------------------------------------------------------------------

function writeBatchAgreementRepo(root) {
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const files = [
    'src/app.cjs',
    'tests/widget.test.cjs',
    'tests/sdw_site.test.cjs',
    'tests/sdw_site_interactions.test.cjs',
    'scripts/build-site.cjs',
    'skills/sdw-rules/scripts/sdw_rules.cjs',
    'skills/sdw-spec/scripts/validate_spec.cjs'
  ];
  for (const file of files) {
    const absolute = path.join(root, file);
    fs.mkdirSync(path.dirname(absolute), { recursive: true });
    fs.writeFileSync(absolute, `// fixture ${file}\n`, 'utf8');
  }
  const spec = path.join(specsDir, '00176-batch-agree.md');
  fs.writeFileSync(spec, [
    '---',
    'slug: 00176-batch-agree',
    '---',
    '# 00176-batch-agree',
    '',
    'Declared count fixture for batch/Step 3 agreement.',
    '',
    '## Implementation Plan',
    '',
    '### Acceptance Criteria',
    '- AC1: The system shall add the widget in `src/app.cjs`.',
    '- AC2: The system shall add exact-text tests in `tests/widget.test.cjs`.',
    '- AC3: The system shall preserve the disclosure.',
    '',
    '### Validation commands',
    '',
    '- `node scripts/build-site.cjs`',
    '- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`',
    '- `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`',
    '- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00176-batch-agree.md`',
    ''
  ].join('\n'), 'utf8');
  fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({ turboBatch: 'auto' }, null, 2), 'utf8');
  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
  execSync('git add -A', { cwd: root, stdio: 'ignore' });
  execSync('git commit -qm "baseline"', { cwd: root, stdio: 'ignore' });
  return spec;
}

test('00176 AC6: batch auto and Step 3 share the declared count and the item does not fall back to full', () => {
  const queue = require('../skills/sdw-batch/scripts/batch_queue.cjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ac6-agree-'));
  try {
    const spec = writeBatchAgreementRepo(root);
    const contentBefore = fs.readFileSync(spec, 'utf8');
    const code = queue.runBatch([spec], { root, noSync: true });
    assert.equal(code, 4, 'the delegated auto item pauses at dispatch on the turbo short path');

    const manifest = queue.loadManifest(queue.loadConfig(root));
    const item = manifest.queue[0];
    assert.equal(item.modeDecision.mode, 'turbo', 'batch preflight judges the item turbo-eligible');
    assert.equal(item.modeDecision.basis, 'config-auto');
    assert.equal(item.modeDecision.acCount, 3);
    assert.equal(item.modeDecision.targetFileCount, 2, 'only the two AC-declared files count at preflight');

    const state = stateManager.findLatestRunState(root);
    assert.equal(state.mode, 'turbo', 'the delegated run stays in turbo mode');
    assert.equal(state.steps[3].status, 'skipped');
    const output = state.steps[3].output;
    assert.equal(output.guardrail, 'pass');
    assert.equal(output.targetFileCount, 2, 'validation-command and script paths do not inflate Step 3');
    assert.deepEqual(
      [...(output.targetFiles || [])].sort(),
      ['src/app.cjs', 'tests/widget.test.cjs'],
      'the same declared target set is recorded at Step 3'
    );
    assert.equal(
      output.targetFileCount,
      item.modeDecision.targetFileCount,
      'the batch count and the Step 3 guardrail count are identical for the same specification'
    );
    assert.ok(!state.turboFallback, 'a turbo-eligible item does not fall back to full at Step 3');
    assert.equal(fs.readFileSync(spec, 'utf8'), contentBefore, 'the read-only specification is unchanged by both decisions');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00176 AC6: the batch count and Step 3 count both equal the shared declared resolver count', () => {
  const queue = require('../skills/sdw-batch/scripts/batch_queue.cjs');
  const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ac6-resolver-'));
  try {
    const spec = writeBatchAgreementRepo(root);
    const content = fs.readFileSync(spec, 'utf8');
    const declared = dagPlanner.resolveDeclaredTargetFiles(content, {
      targetRoot: root,
      slug: '00176-batch-agree'
    });
    assert.equal(declared.length, 2, 'the shared resolver returns exactly the declared files');
    assert.equal(queue.countNamedExistingTargetFiles(content, root), declared.length, 'batch delegates to the shared resolver');
    const decision = queue.resolveBatchTurboDecision({
      config: { root },
      manifest: { policy: { turboBatch: 'auto', turboBatchPresent: true } },
      item: { spec: path.relative(root, spec) }
    });
    assert.equal(decision.targetFileCount, declared.length, 'the batch decision reports the shared count');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00176 AC7: the sdw-run Step 3 turbo guardrail consumes the same declared
// target-file count as the batch auto decision. When declared targets exceed
// the default 6, a batch-auto item falls back to the full path instead of
// running the turbo short path.
// ---------------------------------------------------------------------------

test('00176 AC7: Step 3 batch-auto falls back to full when declared targets exceed the default 6', () => {
  const files = Array.from({ length: 7 }, (_, i) => `src/subsystem-${i + 1}.cjs`);
  const exactLine = 'Exact files and symbols: ' + files.map((file) => `\`${file}\``).join(', ') + '.';
  const content = declaredTargetSpec({
    acs: Array.from({ length: 4 }, (_, i) => `- AC${i + 1}: The system shall handle subsystem case ${i + 1}.`),
    steps: [],
    exactLine,
    newFile: ''
  });
  const root = setupRepo(content);
  try {
    for (const file of files) {
      const absolute = path.join(root, file);
      fs.mkdirSync(path.dirname(absolute), { recursive: true });
      fs.writeFileSync(absolute, `// fixture ${file}\n`, 'utf8');
    }
    const { result, logs } = captureLogs(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/turbo-demo.md',
      turbo: true,
      turboAuto: true,
      segregateTests: false
    }));
    assert.equal(result, 4, 'an over-limit auto item proceeds on the full path to dispatch');
    assert.match(logs.join('\n'), /falling back to the full path/);
    const state = stateManager.findLatestRunState(root);
    assert.equal(state.mode, 'full', 'the recorded mode is full after the auto fallback');
    assert.ok(state.turboFallback, 'a fallback record explains the full-path decision');
    assert.equal(state.turboFallback.basis, 'auto-fallback');
    assert.equal(state.turboFallback.acCount, 4);
    assert.equal(state.turboFallback.targetFileCount, 7, 'all seven declared targets count at Step 3');
    assert.equal(state.turboFallback.targetFileLimit, 6, 'the default target-file limit caused the fallback');
    assert.equal(
      (state.dagTasks || []).some((task) => task.id === 'task-turbo'),
      false,
      'no synthetic turbo task is dispatched after the fallback'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00183 AC1-AC3: turbo dispatch puts spec-declared regression test files in
// the write set and gates evidence on them, while a specification naming no
// test file keeps today's dispatch and finish behavior.
// ---------------------------------------------------------------------------

test('00183 AC1: declaredRegressionTestFiles reads ordered-step and Exact-files declarations only', () => {
  const spec = [
    '---',
    'slug: turbo-demo',
    '---',
    '# turbo-demo',
    '',
    'Regression declaration fixture.',
    '',
    '## Implementation Plan',
    '',
    '### Ordered steps',
    '',
    '1. **Add a regression test.** Create `tests/declared_in_step.test.cjs` as a new file.',
    '   Done when: `node --test tests/done_when_only.test.cjs` passes.',
    '',
    '### Acceptance Criteria',
    '- AC1: The system shall validate with `node --test tests/ac_command_only.test.cjs`.',
    '- AC2: The system shall mention tests/ac_prose_only.test.cjs in prose only.',
    '',
    '### Exact files and symbols',
    '',
    'Exact files and symbols: `tests/declared_in_exact.test.cjs`.',
    '',
    '### Validation commands',
    '',
    '- `node --test tests/validation_only.test.cjs`',
    ''
  ].join('\n');
  const declared = sdwRun.declaredRegressionTestFiles(spec);

  assert.deepEqual(
    declared,
    ['tests/declared_in_exact.test.cjs', 'tests/declared_in_step.test.cjs'],
    'only a declaration in Exact files or an ordered step yields a regression test file'
  );
  for (const excluded of [
    'tests/done_when_only.test.cjs',
    'tests/ac_command_only.test.cjs',
    'tests/ac_prose_only.test.cjs',
    'tests/validation_only.test.cjs'
  ]) {
    assert.ok(
      !declared.includes(excluded),
      `${excluded} is named only in a Done when clause, AC prose, or a Validation command and is not declared`
    );
  }
  assert.deepEqual(sdwRun.declaredRegressionTestFiles(SMALL_SPEC), [], 'a spec naming no test file declares none');

  // Spec 00196 AC1: canonical refined specs emit a plain label followed by a
  // bullet list; declaredRegressionTestFiles must see the declared test files.
  const labelListSpec = [
    '# turbo-demo',
    '',
    '## Implementation Plan',
    '',
    'Exact files and symbols:',
    '',
    '- `src/app.cjs` (`main`)',
    '- `tests/label_list_declared.test.cjs` (new)',
    '',
    '### Acceptance Criteria',
    '- AC1: The system shall work.',
    ''
  ].join('\n');
  assert.deepEqual(
    sdwRun.declaredRegressionTestFiles(labelListSpec),
    ['tests/label_list_declared.test.cjs'],
    'a plain Exact-files label with a bullet list declares its test file'
  );
});

function turboRegressionSpec() {
  return [
    '---',
    'slug: turbo-demo',
    '---',
    '# turbo-demo',
    '',
    'Turbo regression-test persistence fixture.',
    '',
    '## Implementation Plan',
    '',
    '### Ordered steps',
    '',
    '1. **Add the regression test.** Create `tests/turbo_regression.test.cjs` with a passing assertion.',
    '   Done when: `node --test tests/turbo_regression.test.cjs` passes.',
    '',
    '### Acceptance Criteria',
    '- AC1: The system shall store the greeting in `src/app.cjs`.',
    '- AC2: The system shall preserve the turbo disclosure.',
    '',
    '### Exact files and symbols',
    '',
    '`src/app.cjs`.',
    '',
    '### Validation commands',
    '',
    '- `node --test tests/turbo_regression.test.cjs`',
    ''
  ].join('\n');
}

test('00183 AC1/AC2: a declared regression test is dispatched with a scoped exception and gates turbo evidence', () => {
  const declaredTestFile = 'tests/turbo_regression.test.cjs';
  const root = setupRepo(turboRegressionSpec());
  try {
    const { result } = captureLogs(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/turbo-demo.md',
      turbo: true,
      segregateTests: false
    }));
    assert.equal(result, 4, 'turbo dispatch pauses with the declared test in scope');
    const state = stateManager.findLatestRunState(root);
    const runId = state.runId;
    assert.deepEqual(state.dagTasks[0].declaredTestFiles, [declaredTestFile], 'the dispatched task records the declared test');
    assert.deepEqual(state.steps[3].output.declaredTestFiles, [declaredTestFile], 'Step 3 records the same declaration');
    assert.ok(state.dagTasks[0].targetFiles.includes(declaredTestFile), 'the declared test is inside the task write set');
    const prompt = fs.readFileSync(path.resolve(root, state.steps[4].tasks['task-turbo'].promptPath), 'utf8');
    assert.match(prompt, /Scoped regression-test exception \(turbo\)/, 'the task prompt carries the scoped exception');
    assert.ok(prompt.includes(declaredTestFile), 'the scoped exception names the declared test file');

    fs.appendFileSync(path.join(root, 'src', 'app.cjs'), '// turbo work\n');
    const base = {
      taskId: 'task-turbo',
      status: 'success',
      acIds: ['AC1', 'AC2'],
      filesChanged: ['src/app.cjs'],
      tests: [],
      summary: 'turbo implementation without the declared test'
    };
    const pointers = { AC1: 'src/app.cjs', AC2: 'src/app.cjs::work' };
    const rejected = captureLogs(() => sdwRun.cmdTaskFinish({
      root, runId, taskId: 'task-turbo',
      evidencePath: writeEvidence(root, runId, { ...base, acEvidence: pointers })
    }));
    assert.equal(rejected.result, 1, 'turbo evidence without the declared test change is rejected');
    assert.match(rejected.logs.join('\n'), /spec-declared regression test file/, 'the rejection names the gate');
    assert.match(rejected.logs.join('\n'), /tests\/turbo_regression\.test\.cjs/, 'the rejection names the declared file');
    const after = stateManager.loadRunState(root, runId);
    assert.equal(after.steps[4].dispatch.activeTaskId, 'task-turbo', 'the task stays dispatched after rejection');
    const tags = execSync('git tag --list', { cwd: root, encoding: 'utf8' }).trim();
    assert.equal(tags, '', 'no checkpoint tag was created for the rejected evidence');

    const testAbs = path.join(root, declaredTestFile);
    fs.mkdirSync(path.dirname(testAbs), { recursive: true });
    fs.writeFileSync(testAbs, [
      "'use strict';",
      "const test = require('node:test');",
      "const assert = require('node:assert/strict');",
      "test('00183 declared regression test is persisted', () => {",
      '  assert.equal(1 + 1, 2);',
      '});',
      ''
    ].join('\n'));

    const accepted = captureLogs(() => sdwRun.cmdTaskFinish({
      root, runId, taskId: 'task-turbo',
      evidencePath: writeEvidence(root, runId, {
        ...base,
        filesChanged: ['src/app.cjs', declaredTestFile],
        tests: [{
          name: '00183 declared regression test',
          status: 'passed',
          command: `node --test ${declaredTestFile}`,
          result: 'ok'
        }],
        summary: 'turbo implementation with the declared regression test',
        acEvidence: pointers
      })
    }));
    assert.equal(accepted.result, 0, 'the same evidence accepts once the declared test file changed');
    const done = stateManager.loadRunState(root, runId);
    assert.equal(done.steps[4].tasks['task-turbo'].status, 'completed');
    assert.ok(done.steps[4].tasks['task-turbo'].checkpointTag, 'checkpoint saved like the full path');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// Spec 00196 AC6/AC7: a changed declared regression test file requires a
// passing tests[] entry naming it in the entry's name or command.
test('00196 AC6/AC7: declared regression test gate requires a passing entry naming the declared file', () => {
  const declaredTestFile = 'tests/turbo_regression.test.cjs';
  const pointers = { AC1: 'src/app.cjs', AC2: 'src/app.cjs::work' };
  const startRun = () => {
    const root = setupRepo(turboRegressionSpec());
    const { result } = captureLogs(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/turbo-demo.md',
      turbo: true,
      segregateTests: false
    }));
    assert.equal(result, 4, 'turbo dispatch pauses with the declared test in scope');
    const runId = stateManager.findLatestRunState(root).runId;
    fs.appendFileSync(path.join(root, 'src', 'app.cjs'), '// turbo work\n');
    const testAbs = path.join(root, declaredTestFile);
    fs.mkdirSync(path.dirname(testAbs), { recursive: true });
    fs.writeFileSync(testAbs, "'use strict';\n", 'utf8');
    return { root, runId };
  };
  const evidence = (tests) => ({
    taskId: 'task-turbo',
    status: 'success',
    acIds: ['AC1', 'AC2'],
    filesChanged: ['src/app.cjs', declaredTestFile],
    tests,
    summary: 'turbo implementation with a declared regression test',
    acEvidence: pointers
  });

  const rejectedRoot = startRun();
  try {
    for (const [label, tests] of [
      ['empty tests[]', []],
      ['failed entry naming the file', [{ name: 'regression', status: 'failed', command: `node --test ${declaredTestFile}`, result: 'failed' }]],
      ['passed entry naming a different file', [{ name: 'other', status: 'passed', command: 'node --test tests/other.test.cjs', result: 'ok' }]]
    ]) {
      const rejected = captureLogs(() => sdwRun.cmdTaskFinish({
        root: rejectedRoot.root,
        runId: rejectedRoot.runId,
        taskId: 'task-turbo',
        evidencePath: writeEvidence(rejectedRoot.root, rejectedRoot.runId, evidence(tests))
      }));
      assert.equal(rejected.result, 1, `${label}: rejected`);
      assert.match(rejected.logs.join('\n'), new RegExp(declaredTestFile.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), `${label}: names the declared file`);
      assert.match(rejected.logs.join('\n'), /passing/i, `${label}: names the passing-entry requirement`);
      const after = stateManager.loadRunState(rejectedRoot.root, rejectedRoot.runId);
      assert.equal(after.steps[4].dispatch.activeTaskId, 'task-turbo', `${label}: task stays dispatched`);
      const tags = execSync('git tag --list', { cwd: rejectedRoot.root, encoding: 'utf8' }).trim();
      assert.equal(tags, '', `${label}: no checkpoint tag is created`);
    }
  } finally {
    fs.rmSync(rejectedRoot.root, { recursive: true, force: true });
  }

  for (const [label, tests] of [
    ['name-only passing entry', [{ name: `${declaredTestFile} covers the flow`, status: 'passed', command: 'node --test', result: 'ok' }]],
    ['command-only passing entry', [{ name: 'regression flow', status: 'passed', command: `node --test ./${declaredTestFile}`, result: 'ok' }]]
  ]) {
    const acceptedRoot = startRun();
    try {
      const accepted = captureLogs(() => sdwRun.cmdTaskFinish({
        root: acceptedRoot.root,
        runId: acceptedRoot.runId,
        taskId: 'task-turbo',
        evidencePath: writeEvidence(acceptedRoot.root, acceptedRoot.runId, evidence(tests))
      }));
      assert.equal(accepted.result, 0, `${label}: accepted: ${accepted.logs.join('\n')}`);
      const done = stateManager.loadRunState(acceptedRoot.root, acceptedRoot.runId);
      assert.equal(done.steps[4].tasks['task-turbo'].status, 'completed', `${label}: task completed`);
    } finally {
      fs.rmSync(acceptedRoot.root, { recursive: true, force: true });
    }
  }
});

test('00183 AC3: a turbo spec naming no test file dispatches and finishes as today', () => {
  const root = setupRepo(SMALL_SPEC);
  try {
    const { result } = captureLogs(() => sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/turbo-demo.md',
      turbo: true,
      segregateTests: false
    }));
    assert.equal(result, 4, 'a spec with no declaration still pauses at turbo dispatch');
    const state = stateManager.findLatestRunState(root);
    const runId = state.runId;
    assert.ok(
      !Object.prototype.hasOwnProperty.call(state.dagTasks[0], 'declaredTestFiles'),
      'the synthetic task records no declaredTestFiles field'
    );
    assert.ok(
      !Object.prototype.hasOwnProperty.call(state.steps[3].output, 'declaredTestFiles'),
      'Step 3 records no declaredTestFiles field'
    );
    const prompt = fs.readFileSync(path.resolve(root, state.steps[4].tasks['task-turbo'].promptPath), 'utf8');
    assert.ok(!prompt.includes('Scoped regression-test exception (turbo)'), 'the prompt carries no scoped exception');

    fs.appendFileSync(path.join(root, 'src', 'app.cjs'), '// turbo work\n');
    const accepted = captureLogs(() => sdwRun.cmdTaskFinish({
      root, runId, taskId: 'task-turbo',
      evidencePath: writeEvidence(root, runId, {
        taskId: 'task-turbo',
        status: 'success',
        acIds: ['AC1', 'AC2', 'AC3'],
        filesChanged: ['src/app.cjs'],
        tests: [],
        summary: 'turbo implementation',
        acEvidence: { AC1: 'src/app.cjs', AC2: 'src/app.cjs::work', AC3: 'src/app.cjs:2' }
      })
    }));
    assert.equal(accepted.result, 0, 'today\'s evidence still finishes a spec with no declared test');
    const done = stateManager.loadRunState(root, runId);
    assert.equal(done.steps[4].tasks['task-turbo'].status, 'completed');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00186 AC1-AC3: turbo declared-target resolution must count the canonical
// Exact-files declaration (an `### Exact files and symbols` heading followed
// by a backticked paragraph), not just the one AC-prose backtick path.
// TDD-red: dagPlanner.extractExactFiles only matches an inline
// "Exact files and symbols:" line, so every declared file below except the
// AC-prose path is missing from the synthetic task write set and task finish
// rejects the specification's own work.
// ---------------------------------------------------------------------------

const CANONICAL_EXACT_FILES = [
  'src/app.cjs',
  'src/helper.cjs',
  'skills/sdw-run/scripts/dag_planner.cjs',
  'tests/turbo_exact.test.cjs',
  'docs/index.html'
];

function canonicalExactFilesSpec() {
  return [
    '---',
    'slug: turbo-demo',
    '---',
    '# turbo-demo',
    '',
    'Turbo target-file resolution fixture.',
    '',
    '## Implementation Plan',
    '',
    '### Acceptance Criteria',
    '- AC1: The system shall resolve the greeting in `src/app.cjs`.',
    '- AC2: The system shall format the greeting.',
    '- AC3: The system shall preserve the turbo disclosure.',
    '',
    '### Exact files and symbols',
    '',
    '`src/app.cjs` (`resolveGreeting`), `src/helper.cjs` (`formatGreeting`), '
      + '`skills/sdw-run/scripts/dag_planner.cjs` (`resolveDeclaredTargetFiles`), '
      + '`tests/turbo_exact.test.cjs`, `docs/index.html`.',
    '',
    '### Validation commands',
    '',
    '- `node --test tests/turbo_exact.test.cjs`',
    ''
  ].join('\n');
}

function writeCanonicalExactFiles(root) {
  for (const file of CANONICAL_EXACT_FILES) {
    const absolute = path.join(root, file);
    fs.mkdirSync(path.dirname(absolute), { recursive: true });
    fs.writeFileSync(absolute, `// fixture ${file}\n`, 'utf8');
  }
}

function dispatchCanonicalTurbo(root) {
  return captureLogs(() => sdwRun.cmdRun({
    root,
    specPath: '.sdw/specs/turbo-demo.md',
    turbo: true,
    segregateTests: false
  }));
}

function canonicalEvidence(overrides = {}) {
  return {
    taskId: 'task-turbo',
    status: 'success',
    acIds: ['AC1', 'AC2', 'AC3'],
    filesChanged: [...CANONICAL_EXACT_FILES],
    tests: [{
      name: 'turbo exact declared files',
      status: 'passed',
      command: 'node --test tests/turbo_exact.test.cjs',
      result: 'ok'
    }],
    summary: 'turbo implementation of every declared Exact file',
    acEvidence: { AC1: 'src/app.cjs', AC2: 'src/app.cjs::work', AC3: 'src/app.cjs:2' },
    ...overrides
  };
}

test('00186 AC1: canonical Exact-files declarations enter the turbo synthetic task targetFiles write set', () => {
  const root = setupRepo(canonicalExactFilesSpec());
  try {
    writeCanonicalExactFiles(root);
    const { result } = dispatchCanonicalTurbo(root);
    assert.equal(result, 4, 'five declared targets fit the guardrail and dispatch');
    const state = stateManager.findLatestRunState(root);
    const task = state.dagTasks[0];
    assert.deepEqual(
      [...(task.targetFiles || [])].sort(),
      [...CANONICAL_EXACT_FILES].sort(),
      'the synthetic task write set is the declared Exact-files set, not only the AC-prose path'
    );
    assert.equal(state.steps[3].output.targetFileCount, CANONICAL_EXACT_FILES.length);
    const prompt = fs.readFileSync(path.resolve(root, state.steps[4].tasks['task-turbo'].promptPath), 'utf8');
    for (const file of CANONICAL_EXACT_FILES) {
      assert.ok(prompt.includes(`- \`${file}\``), `the prompt Target Files section lists ${file}`);
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00186 AC2: turbo finish accepts evidence changing only the corrected declared write set', () => {
  const root = setupRepo(canonicalExactFilesSpec());
  try {
    writeCanonicalExactFiles(root);
    const { result } = dispatchCanonicalTurbo(root);
    assert.equal(result, 4);
    const runId = stateManager.findLatestRunState(root).runId;
    for (const file of CANONICAL_EXACT_FILES) {
      fs.appendFileSync(path.join(root, file), '// turbo work\n');
    }
    const accepted = captureLogs(() => sdwRun.cmdTaskFinish({
      root,
      runId,
      taskId: 'task-turbo',
      evidencePath: writeEvidence(root, runId, canonicalEvidence())
    }));
    assert.equal(
      accepted.result,
      0,
      `the declared files are the write set, so no host correction is needed: ${accepted.logs.join('\n')}`
    );
    const done = stateManager.loadRunState(root, runId);
    const finished = done.steps[4].tasks['task-turbo'];
    assert.equal(finished.status, 'completed');
    assert.ok(finished.checkpointTag, 'checkpoint saved like an uncorrected turbo finish');
    assert.ok(
      !Object.prototype.hasOwnProperty.call(finished, 'writeSetViolations'),
      'no write-set violation was recorded against the declared files'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00186 AC2 sequence: an undeclared production file is still rejected after a rejected finish', () => {
  const root = setupRepo(canonicalExactFilesSpec());
  try {
    writeCanonicalExactFiles(root);
    const { result } = dispatchCanonicalTurbo(root);
    assert.equal(result, 4);
    const state = stateManager.findLatestRunState(root);
    const runId = state.runId;
    fs.mkdirSync(path.join(root, 'src'), { recursive: true });
    fs.writeFileSync(path.join(root, 'src', 'rogue.cjs'), '// undeclared work\n', 'utf8');
    fs.appendFileSync(path.join(root, 'src', 'app.cjs'), '// declared work\n');
    fs.appendFileSync(path.join(root, 'tests', 'turbo_exact.test.cjs'), '// declared test work\n');

    const rejected = captureLogs(() => sdwRun.cmdTaskFinish({
      root,
      runId,
      taskId: 'task-turbo',
      evidencePath: writeEvidence(root, runId, canonicalEvidence({
        filesChanged: ['src/app.cjs', 'tests/turbo_exact.test.cjs', 'src/rogue.cjs'],
        summary: 'turbo implementation including an undeclared production file'
      }))
    }));
    assert.equal(rejected.result, 1, 'the write-set gate still rejects an undeclared production file');
    assert.match(rejected.logs.join('\n'), /src\/rogue\.cjs/, 'the rejection names the undeclared file');
    const after = stateManager.loadRunState(root, runId);
    assert.equal(after.steps[4].dispatch.activeTaskId, 'task-turbo', 'the rejected task stays dispatched');
    assert.ok(
      (after.steps[4].tasks['task-turbo'].writeSetViolations || []).includes('src/rogue.cjs'),
      'the violation record names the undeclared file'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00186 AC3: a turbo spec with no Exact-files declaration resolves and finishes exactly as today', () => {
  const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
  const root = setupRepo(SMALL_SPEC);
  try {
    assert.deepEqual(dagPlanner.extractExactFiles(SMALL_SPEC), [], 'no Exact files are declared');
    assert.deepEqual(
      dagPlanner.resolveDeclaredTargetFiles(SMALL_SPEC, { targetRoot: root, slug: 'turbo-demo' }),
      ['src/app.cjs'],
      'the no-declaration resolution stays the single AC-prose path'
    );
    const { result } = dispatchCanonicalTurbo(root);
    assert.equal(result, 4);
    const state = stateManager.findLatestRunState(root);
    const runId = state.runId;
    assert.deepEqual(state.dagTasks[0].targetFiles, ['src/app.cjs']);
    assert.equal(state.steps[3].output.targetFileCount, 1);
    assert.ok(
      !Object.prototype.hasOwnProperty.call(state.dagTasks[0], 'declaredTestFiles'),
      'no declared-test exception is synthesized without a declaration'
    );

    fs.appendFileSync(path.join(root, 'src', 'app.cjs'), '// turbo work\n');
    const accepted = captureLogs(() => sdwRun.cmdTaskFinish({
      root,
      runId,
      taskId: 'task-turbo',
      evidencePath: writeEvidence(root, runId, {
        taskId: 'task-turbo',
        status: 'success',
        acIds: ['AC1', 'AC2', 'AC3'],
        filesChanged: ['src/app.cjs'],
        tests: [],
        summary: 'turbo implementation with no Exact-files declaration',
        acEvidence: { AC1: 'src/app.cjs', AC2: 'src/app.cjs::work', AC3: 'src/app.cjs:2' }
      })
    }));
    assert.equal(accepted.result, 0, 'today\'s evidence still finishes a spec with no declaration');
    assert.equal(stateManager.loadRunState(root, runId).steps[4].tasks['task-turbo'].status, 'completed');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
