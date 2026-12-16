'use strict';

// Spec 00161 (issue #234), task-1-test lane. AC1/AC3 dispatch surface.
// AC1: absent/false key keeps today's one-task-at-a-time sequential dispatch,
// byte-for-byte prompt output included.
// AC3: with enableParallelDAG true and a wave of pairwise-disjoint tasks,
// `task next` emits one envelope per wave task, each bound to its own worktree.
// TDD-red today: dispatchNextTask hardcodes useWorktrees:false and emits a
// single envelope; no worktree is created. No production code is modified here.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execSync } = require('node:child_process');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const { installJudgeEnv } = require('./fixtures/judge_env.cjs');

installJudgeEnv();

const SLUG = 'fixture-00161';
const RUN_ID = 'run-00161-fixed';
const SPEC_REL = '.sdw/specs/00161-fixture.md';

function withCapturedConsole(fn) {
  const origLog = console.log;
  const origErr = console.error;
  const origWarn = console.warn;
  const lines = [];
  console.log = (...a) => { lines.push(a.join(' ')); };
  console.error = (...a) => { lines.push(a.join(' ')); };
  console.warn = (...a) => { lines.push(a.join(' ')); };
  try {
    const code = fn();
    return { code, output: lines.join('\n') };
  } finally {
    console.log = origLog;
    console.error = origErr;
    console.warn = origWarn;
  }
}

function buildSpec(acCount, files) {
  const acs = Array.from({ length: acCount }, (_, i) => `- AC${i + 1}: The system shall handle cli state git item${i + 1}.`);
  return [
    '---',
    `slug: ${SLUG}`,
    `title: "${SLUG}"`,
    '---',
    '# Specification',
    '',
    '## Description',
    'Exercises a complex wave of pairwise disjoint production files.',
    '',
    '## Target Files',
    ...files.map((f) => `- \`${f}\``),
    '',
    '## Acceptance Criteria',
    ...acs,
    ''
  ].join('\n');
}

// Nine criteria + three touchpoints => complex; six files chunk into three
// disjoint unit write sets under the default dag thresholds (5/5/3), with
// segregateTests:false so no test/impl pair can enter the wave.
function setupFixture(options = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00161-dispatch-'));
  const files = Array.from({ length: 6 }, (_, i) => `src/file${i + 1}.cjs`);
  const spec = buildSpec(9, files);
  const acs = dagPlanner.parseAcceptanceCriteria(spec);
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  fs.writeFileSync(path.join(root, SPEC_REL), spec, 'utf8');
  for (const file of files) {
    fs.mkdirSync(path.join(root, path.dirname(file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), '// baseline\n', 'utf8');
  }
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    implementation: { mode: 'subagent', segregateTests: false },
    dag: { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 },
    ...(options.enableParallelDAG !== undefined ? { enableParallelDAG: options.enableParallelDAG } : {}),
    ...(options.useWorktrees !== undefined ? { useWorktrees: options.useWorktrees } : {})
  }, null, 2), 'utf8');

  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email test@example.com', { cwd: root, stdio: 'ignore' });
  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
  execSync('git add -A', { cwd: root, stdio: 'ignore' });
  execSync('git commit -qm baseline', { cwd: root, stdio: 'ignore' });

  // Let the planner read the same config the dispatcher will read, so an
  // implemented enableParallelDAG toggle affects the planned wave too.
  const config = sdwRun.loadProjectConfig(root, {});
  const plan = dagPlanner.generateDagPlan(spec, {
    slug: SLUG,
    blueprint: { targetFiles: files },
    targetRoot: root,
    segregateTests: false,
    config,
    quiet: true
  });
  assert.notEqual(plan.refused, true, `the disjoint fixture must plan cleanly: ${plan.error || ''}`);

  const state = stateManager.createRunState({ root, specPath: SPEC_REL, slug: SLUG, runId: RUN_ID, overwrite: true });
  state.specPath = SPEC_REL;
  state.status = 'paused';
  state.currentStep = 4;
  state.dagTasks = plan.tasks;
  state.steps[3].status = 'completed';
  state.steps[3].output = plan;
  state.steps[4].status = 'awaiting_implementation';
  if (options.effectiveWorktrees) {
    // Simulate a run created with worktrees effective for parallel DAG work.
    state.useWorktrees = true;
    state.worktreeDecision = { effective: true, source: 'parallel-dag' };
    state.runtimeOverrides = { useWorktrees: true, worktreesSource: 'parallel-dag' };
  }
  stateManager.saveRunState(root, state);
  return { root, spec, acs, files, plan, stateFile: stateManager.getStateFilePath(root, RUN_ID) };
}

function freshState(stateFile) {
  return JSON.parse(fs.readFileSync(stateFile, 'utf8'));
}

// `task next --json` currently prints one envelope object. Accept an array or
// NDJSON too so the assertion pins behavior, not the serialization choice.
function parseEnvelopes(output) {
  const trimmed = output.trim();
  if (!trimmed) return [];
  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) return parsed;
    if (parsed && typeof parsed === 'object') {
      if (Array.isArray(parsed.envelopes)) return parsed.envelopes;
      if (Array.isArray(parsed.tasks)) return parsed.tasks;
      return [parsed];
    }
  } catch (_) { /* try NDJSON below */ }
  const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let parsedLines;
  try {
    parsedLines = lines.map((l) => JSON.parse(l));
  } catch (_) {
    throw new Error(`Unparseable task next --json output: ${trimmed.slice(0, 500)}`);
  }
  return parsedLines.reduce((all, entry) => {
    if (Array.isArray(entry)) return all.concat(entry);
    if (entry && Array.isArray(entry.envelopes)) return all.concat(entry.envelopes);
    return all.concat([entry]);
  }, []);
}

function envelopesOfDispatch(result) {
  if (Array.isArray(result.envelopes)) return result.envelopes;
  if (Array.isArray(result.envelope)) return result.envelope;
  return result.envelope ? [result.envelope] : [];
}

function pairKey(a, b) {
  return [a, b].sort().join('|');
}

// The expected wave is derived from the planner's own disjointness record (or
// explicit parallelizable flags), so it stays stable before and after the
// planner starts emitting a real parallel wave.
function coDispatchableIds(plan) {
  const tasks = (plan && plan.tasks) || [];
  const record = (plan && (plan.taskFileDisjointness || plan.fileDisjointness)) || {};
  const flagged = tasks.filter((t) => t.parallelizable === true).map((t) => t.id);
  if (flagged.length >= 2) return flagged;
  const disjoint = new Set();
  for (const pair of (record.disjointPairs || [])) {
    if (Array.isArray(pair) && pair.length >= 2) disjoint.add(pairKey(pair[0], pair[1]));
  }
  const chosen = [];
  for (const task of tasks) {
    if (chosen.every((id) => disjoint.has(pairKey(id, task.id)))) chosen.push(task.id);
  }
  return chosen;
}

function worktreeBinding(root, runId, envelope) {
  const expected = `.sdw/worktrees/${runId}/${envelope.taskId}`.replace(/\\/g, '/');
  const candidates = [
    envelope.worktree,
    envelope.worktreeRel,
    envelope.taskWorktree,
    envelope.taskWorktreeRel,
    envelope.workingDir,
    envelope.cwd
  ].filter((v) => typeof v === 'string' && v.trim()).map((v) => v.replace(/\\/g, '/'));
  const matched = candidates.find((v) => v === expected || v.endsWith(`/${expected}`)) || null;
  const abs = matched ? path.resolve(root, matched.replace(/^\.?\//, '')) : null;
  const isDir = Boolean(abs && fs.existsSync(abs) && fs.statSync(abs).isDirectory());
  return { expected, matched, isDir };
}

// --------------------------------------------------------------------- AC1 ---

test('00161 AC1: absent and false keys dispatch one task with identical sequential output', () => {
  const fixture = setupFixture();
  try {
    assert.equal(fixture.plan.execMode, 'sequential', 'plan records execMode sequential with the key absent');
    assert.ok(
      fixture.plan.tasks.every((t) => t.parallelizable === false),
      'every task stays parallelizable:false with the key absent'
    );

    const baseConfig = sdwRun.loadProjectConfig(fixture.root, {});
    const absentConfig = { ...baseConfig };
    delete absentConfig.enableParallelDAG;
    const falseConfig = { ...baseConfig, enableParallelDAG: false };

    const dispatch = (config) => sdwRun.dispatchNextTask({
      targetRoot: fixture.root,
      state: freshState(fixture.stateFile),
      dagPlan: { tasks: fixture.plan.tasks },
      specAcs: fixture.acs,
      specSlug: SLUG,
      specPath: SPEC_REL,
      options: {},
      config
    });

    const absentResult = dispatch(absentConfig);
    assert.equal(absentResult.ok, true, 'absent key dispatches normally');
    const absentEnvelopes = envelopesOfDispatch(absentResult);
    assert.equal(absentEnvelopes.length, 1, 'absent key emits exactly one dispatch envelope');
    const absentEnvelope = absentEnvelopes[0];
    const absentPromptPath = path.join(fixture.root, absentEnvelope.promptFile);
    const absentPrompt = fs.readFileSync(absentPromptPath, 'utf8');
    // buildProjectContextSection treats earlier prompt files as history, so
    // remove this one before the second render to compare like-for-like input.
    fs.rmSync(absentPromptPath, { force: true });

    const falseResult = dispatch(falseConfig);
    assert.equal(falseResult.ok, true, 'explicit false dispatches normally');
    const falseEnvelopes = envelopesOfDispatch(falseResult);
    assert.equal(falseEnvelopes.length, 1, 'explicit false emits exactly one dispatch envelope');
    const falseEnvelope = falseEnvelopes[0];
    const falsePrompt = fs.readFileSync(path.join(fixture.root, falseEnvelope.promptFile), 'utf8');

    assert.equal(falsePrompt, absentPrompt, 'prompt bytes are identical for absent and false (byte-identical default)');
    assert.equal(falseEnvelope.promptBytes, absentEnvelope.promptBytes, 'promptBytes is identical for absent and false');
    assert.equal(falseEnvelope.taskId, absentEnvelope.taskId, 'the same single task is dispatched');
    assert.equal(falseEnvelope.sequence, absentEnvelope.sequence, 'the same sequence is recorded');
    assert.equal(absentEnvelope.workingDir, '.', 'sequential dispatch stays in the primary working tree');
    assert.equal(falseEnvelope.workingDir, '.', 'explicit false stays in the primary working tree');
    assert.equal(
      fs.existsSync(path.join(fixture.root, '.sdw', 'worktrees')),
      false,
      'absent/false dispatch creates no task worktree'
    );
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('00161 AC1: task next is one-at-a-time when enableParallelDAG is absent', () => {
  const fixture = setupFixture();
  try {
    const first = withCapturedConsole(() => sdwRun.cmdTaskNext({ root: fixture.root, runId: RUN_ID, json: true }));
    assert.equal(first.code, 0, `first task next succeeds: ${first.output}`);
    const envelopes = parseEnvelopes(first.output);
    assert.equal(envelopes.length, 1, `one envelope per task next while sequential: ${first.output}`);
    const afterFirst = stateManager.loadRunState(fixture.root, RUN_ID);
    assert.equal(afterFirst.steps[4].dispatch.sequence, 1, 'the dispatch sequence advances once');
    assert.ok(afterFirst.steps[4].dispatch.activeTaskId, 'the single dispatched task is active');

    const second = withCapturedConsole(() => sdwRun.cmdTaskNext({ root: fixture.root, runId: RUN_ID }));
    assert.equal(second.code, 1, 'a second dispatch is refused while one task is in flight');
    assert.match(second.output, /already dispatched/i, `the refusal names the in-flight task: ${second.output}`);
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});

// --------------------------------------------------------------------- AC3 ---

test('00161 AC3 (red): parallel task next emits one envelope per disjoint wave task, each in its own worktree', () => {
  const fixture = setupFixture({ enableParallelDAG: true, useWorktrees: true, effectiveWorktrees: true });
  try {
    const expectedIds = coDispatchableIds(fixture.plan);
    assert.ok(
      expectedIds.length >= 2,
      `the fixture must hold a multi-task disjoint wave; got ${JSON.stringify(expectedIds)}`
    );

    // Precondition: the selected wave tasks have pairwise disjoint write sets.
    for (let i = 0; i < expectedIds.length; i += 1) {
      for (let j = i + 1; j < expectedIds.length; j += 1) {
        const a = fixture.plan.tasks.find((t) => t.id === expectedIds[i]);
        const b = fixture.plan.tasks.find((t) => t.id === expectedIds[j]);
        const shared = (a.targetFiles || []).filter((f) => (b.targetFiles || []).includes(f));
        assert.deepEqual(shared, [], `${a.id} and ${b.id} are pairwise disjoint`);
      }
    }

    const next = withCapturedConsole(() => sdwRun.cmdTaskNext({ root: fixture.root, runId: RUN_ID, json: true }));
    assert.equal(next.code, 0, `parallel task next succeeds: ${next.output}`);
    const envelopes = parseEnvelopes(next.output);
    assert.equal(
      envelopes.length,
      expectedIds.length,
      `task next emits one envelope per wave task (expected ${expectedIds.length}): ${next.output}`
    );
    assert.deepEqual(
      envelopes.map((e) => e.taskId).sort(),
      [...expectedIds].sort(),
      'the envelopes cover exactly the disjoint wave tasks'
    );

    const bindings = envelopes.map((e) => worktreeBinding(fixture.root, RUN_ID, e));
    for (let i = 0; i < bindings.length; i += 1) {
      assert.ok(
        bindings[i].matched,
        `envelope ${envelopes[i].taskId} is bound to ${bindings[i].expected}; got ${JSON.stringify({
          workingDir: envelopes[i].workingDir,
          worktree: envelopes[i].worktree
        })}`
      );
      assert.equal(
        bindings[i].isDir,
        true,
        `the worktree for ${envelopes[i].taskId} exists on disk at ${bindings[i].expected}`
      );
    }
    assert.equal(
      new Set(bindings.map((b) => b.matched)).size,
      envelopes.length,
      'each wave task is bound to its own distinct worktree'
    );
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true });
  }
});
