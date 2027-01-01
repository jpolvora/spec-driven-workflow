'use strict';

// Spec 00097 (issue 47), task-2-test lane: downstream workflow and
// integration criteria AC14-AC25. The planner-level criteria (AC14-AC16,
// parts of AC21) run against dag_planner.cjs directly; the run-level
// criteria (AC17-AC20, AC22-AC23) drive sdw_run.cjs in a temp workspace or
// through its CLI, mirroring tests/sdw_run_dispatch.test.cjs fixtures.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync, spawnSync } = require('child_process');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const { installJudgeEnv } = require('./fixtures/judge_env.cjs');

installJudgeEnv();

const REPO_ROOT = path.resolve(__dirname, '..');
const RUN_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs');
const SLUG = '00097-workflows-fixture';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function buildSpec(acCount, options = {}) {
  const slug = options.slug || SLUG;
  const lines = [];
  for (let i = 1; i <= acCount; i += 1) {
    lines.push(`- AC${i}: The system shall handle item${i}.`);
  }
  const fileLines = (options.files || []).map((f) => `- \`${f}\``);
  return [
    '---',
    `slug: ${slug}`,
    `title: "${slug}"`,
    '---',
    `# ${slug}`,
    '',
    'Exercises downstream DAG workflows.',
    '',
    '## Implementation Plan',
    '',
    '## Target Files',
    ...fileLines,
    '',
    '## Acceptance Criteria',
    ...lines,
    ''
  ].join('\n');
}

function declaredAcIds(count) {
  return Array.from({ length: count }, (_, i) => `AC${i + 1}`);
}

function fileList(count, prefix = 'src/file') {
  return Array.from({ length: count }, (_, i) => `${prefix}${i + 1}.cjs`);
}

function levelOf(complexity) {
  return typeof complexity === 'string' ? complexity : complexity && complexity.level;
}

function acsOf(task) {
  return task.coveredAcs || task.acIds || [];
}

function planFor(acCount, options = {}) {
  return dagPlanner.generateDagPlan(buildSpec(acCount, options), {
    slug: options.slug || SLUG,
    blueprint: { targetFiles: options.files || [] },
    targetRoot: REPO_ROOT,
    segregateTests: Boolean(options.segregateTests)
  });
}

function unitKey(id) {
  return String(id).replace(/-(test|impl)$/, '');
}

function unitsOf(plan) {
  const units = [];
  const byKey = new Map();
  for (const task of plan.tasks || []) {
    const key = unitKey(task.id);
    if (!byKey.has(key)) {
      const unit = { key, tasks: [], acIds: acsOf(task) };
      byKey.set(key, unit);
      units.push(unit);
    }
    byKey.get(key).tasks.push(task);
  }
  for (const unit of units) {
    const impls = unit.tasks.filter((t) => t.role !== 'test_author');
    unit.targetFiles = impls.flatMap((t) => t.targetFiles || []);
    unit.dependencies = (impls[0] || unit.tasks[0]).dependencies || [];
  }
  return units;
}

function implTasksOf(plan) {
  return (plan.tasks || []).filter((task) => task.role !== 'test_author');
}

// The recorded plan may live at steps[3].output itself or under a dagPlan key.
function recordedPlan(state) {
  const out = (state.steps && state.steps[3] && state.steps[3].output) || {};
  return out.dagPlan && typeof out.dagPlan === 'object' ? { ...out, ...out.dagPlan } : out;
}

function pairKey(a, b) {
  return [unitKey(a), unitKey(b)].sort().join('|');
}

function pairFromEntry(entry) {
  if (Array.isArray(entry) && entry.length >= 2) return [entry[0], entry[1]];
  if (entry && typeof entry === 'object') {
    if (Array.isArray(entry.tasks) && entry.tasks.length >= 2) return [entry.tasks[0], entry.tasks[1]];
    if (Array.isArray(entry.pair) && entry.pair.length >= 2) return [entry.pair[0], entry.pair[1]];
    if (Array.isArray(entry.taskIds) && entry.taskIds.length >= 2) return [entry.taskIds[0], entry.taskIds[1]];
    const a = entry.taskA || entry.a || entry.first;
    const b = entry.taskB || entry.b || entry.second;
    if (a && b) return [a, b];
  }
  return null;
}

// Normalises whichever disjointness record the plan carries (top-level field
// or per-task disjointWith/overlapsWith lists) into overlapping unit pairs.
function disjointnessOf(plan) {
  const overlapping = new Set();
  const disjointPairs = new Set();
  let disjointFlag = null;
  let found = false;

  const ingestPairList = (list, assumedDisjoint) => {
    for (const entry of list || []) {
      const pair = pairFromEntry(entry);
      if (!pair) continue;
      found = true;
      let isDisjoint = assumedDisjoint;
      if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
        if (typeof entry.disjoint === 'boolean') isDisjoint = entry.disjoint;
        else if (Array.isArray(entry.sharedFiles) && entry.sharedFiles.length > 0) isDisjoint = false;
        else if (typeof entry.overlaps === 'boolean') isDisjoint = !entry.overlaps;
      }
      (isDisjoint ? disjointPairs : overlapping).add(pairKey(pair[0], pair[1]));
    }
  };

  const ingestValue = (value, fieldName) => {
    if (value === undefined || value === null) return;
    found = true;
    if (typeof value === 'boolean') { disjointFlag = value; return; }
    if (Array.isArray(value)) {
      ingestPairList(value, !/overlap/i.test(fieldName));
      return;
    }
    if (typeof value === 'object') {
      if (typeof value.disjoint === 'boolean') disjointFlag = value.disjoint;
      ingestPairList(value.overlappingPairs || value.overlaps || value.conflictingPairs, false);
      ingestPairList(value.disjointPairs || value.disjointWith, true);
      ingestPairList(value.pairs, null);
    }
  };

  for (const field of ['fileDisjointness', 'disjointness', 'fileDisjoint', 'fileOverlaps', 'overlaps']) {
    ingestValue(plan[field], field);
  }
  for (const task of plan.tasks || []) {
    if (Array.isArray(task.disjointWith)) {
      found = true;
      task.disjointWith.forEach((other) => disjointPairs.add(pairKey(task.id, other)));
    }
    if (Array.isArray(task.overlapsWith) || Array.isArray(task.overlappingWith)) {
      found = true;
      (task.overlapsWith || task.overlappingWith).forEach((other) => overlapping.add(pairKey(task.id, other)));
    }
  }
  return found ? { overlapping, disjointPairs, disjointFlag } : null;
}

function actualOverlappingPairs(plan) {
  const units = unitsOf(plan);
  const overlapping = new Set();
  for (let i = 0; i < units.length; i += 1) {
    for (let j = i + 1; j < units.length; j += 1) {
      const mine = new Set(units[i].targetFiles);
      if (units[j].targetFiles.some((f) => mine.has(f))) {
        overlapping.add(pairKey(units[i].key, units[j].key));
      }
    }
  }
  return overlapping;
}

function runCli(root, args) {
  const proc = spawnSync(process.execPath, [RUN_SCRIPT, ...args, '--root', root], { encoding: 'utf8' });
  return {
    status: proc.status,
    stdout: proc.stdout || '',
    stderr: proc.stderr || '',
    combined: `${proc.stdout || ''}\n${proc.stderr || ''}`
  };
}

function createTempRepo(specRelPath, specContent, options = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-dag-workflows-'));
  const specAbs = path.join(root, specRelPath);
  fs.mkdirSync(path.dirname(specAbs), { recursive: true });
  fs.writeFileSync(specAbs, specContent, 'utf8');
  if (options.git !== false) {
    execSync('git init -q', { cwd: root, stdio: 'ignore' });
    execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
    execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
    fs.writeFileSync(path.join(root, 'app.cjs'), '// baseline\n');
    execSync('git add .', { cwd: root, stdio: 'ignore' });
    execSync('git commit -qm "baseline"', { cwd: root, stdio: 'ignore' });
  }
  return root;
}

function snapshotTree(root) {
  const snapshot = {};
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const abs = path.join(dir, entry.name);
      const rel = path.relative(root, abs);
      if (entry.isDirectory()) walk(abs);
      else snapshot[rel] = fs.readFileSync(abs, 'utf8');
    }
  };
  walk(root);
  return snapshot;
}

// Six declared criteria carrying cli/state/git touchpoints; derivation expands
// them to 18, so the classifier emits 4 complex units (task-1..task-4).
const DISPATCH_SPEC = `---
slug: workflows-demo
---
# Workflows Demo

Exercises the CLI, run state, and git integration.

## Implementation Plan

## Acceptance Criteria
- AC1: The system shall record cli run state.
- AC2: The system shall persist state on disk.
- AC3: The system shall record git changes.
- AC4: The system shall report cli status.
- AC5: The system shall resume from state.
- AC6: The system shall finish the git workflow.
- AC7: The system shall satisfy complex unit criterion 7.
- AC8: The system shall satisfy complex unit criterion 8.
- AC9: The system shall satisfy complex unit criterion 9.
- AC10: The system shall satisfy complex unit criterion 10.
- AC11: The system shall satisfy complex unit criterion 11.
- AC12: The system shall satisfy complex unit criterion 12.
- AC13: The system shall satisfy complex unit criterion 13.
- AC14: The system shall satisfy complex unit criterion 14.
- AC15: The system shall satisfy complex unit criterion 15.
- AC16: The system shall satisfy complex unit criterion 16.
- AC17: The system shall satisfy complex unit criterion 17.
- AC18: The system shall satisfy complex unit criterion 18.
`;

function pauseAtDispatch(root) {
  const code = sdwRun.cmdRun({
    root,
    specPath: '.sdw/specs/workflows-demo.md',
    skipReview: true,
    skipPr: true,
    segregateTests: false
  });
  assert.equal(code, 4, 'run pauses at the first dispatch');
  return stateManager.findLatestRunState(root);
}

function touchAndEvidence(root, state, taskId, acIds) {
  fs.appendFileSync(path.join(root, 'app.cjs'), `// ${taskId} work ${acIds.join(',')}\n`);
  const evidence = {
    taskId,
    status: 'success',
    acIds,
    filesChanged: ['app.cjs'],
    tests: [],
    summary: `${taskId} implemented`
  };
  const evidencePath = path.join(root, `${taskId}.evidence.json`);
  fs.writeFileSync(evidencePath, JSON.stringify(evidence, null, 2), 'utf8');
  return evidencePath;
}

// ---------------------------------------------------------------------------
// AC14: split proposal on cap refusal
// ---------------------------------------------------------------------------

test('AC14: cap refusal emits a split proposal naming two focused specifications', () => {
  const files = fileList(9);
  const refused = planFor(26, { files, slug: SLUG });

  assert.equal(refused.refused, true);
  assert.deepStrictEqual(refused.tasks, [], 'no plan tasks are emitted on refusal');
  assert.equal(refused.totalTasks, 0);

  // Spec 00097 names the shape: splitProposal [{ slug: <orig>-a, acIds },
  // { slug: <orig>-b, acIds }] with file partitions, at tasks-needed=6 cap=5.
  const proposal = refused.splitProposal || refused.split_proposal || refused.proposal;
  assert.ok(Array.isArray(proposal), 'refusal carries a splitProposal array');
  assert.equal(proposal.length, 2, 'exactly two focused follow-up specifications are named');

  const slugs = proposal.map((entry) => entry.slug || entry.specSlug || entry.id);
  assert.ok(slugs.every((s) => typeof s === 'string' && s.length > 0), 'each proposal entry names a slug');
  assert.equal(new Set(slugs).size, 2, 'the two proposed slugs are distinct');
  assert.ok(slugs[0].startsWith(SLUG) && slugs[1].startsWith(SLUG), 'proposed slugs derive from the refused specification');
  assert.match(slugs[0], /-a$/, 'first split specification is the -a half');
  assert.match(slugs[1], /-b$/, 'second split specification is the -b half');

  const assigned = proposal.flatMap((entry) => entry.acIds || entry.coveredAcs || []);
  assert.deepStrictEqual(assigned.slice().sort(), declaredAcIds(26).sort(), 'split halves cover every criterion exactly once');
  const firstHalf = proposal[0].acIds || proposal[0].coveredAcs || [];
  const secondHalf = proposal[1].acIds || proposal[1].coveredAcs || [];
  assert.ok(firstHalf.length > 0 && secondHalf.length > 0, 'both halves carry criteria');
  assert.deepStrictEqual([...firstHalf, ...secondHalf], declaredAcIds(26), 'halves partition the criteria in declaration order');

  const fileEntries = proposal.map((entry) => entry.targetFiles || entry.files || entry.filePartition || entry.filesPartition);
  assert.ok(fileEntries.every((list) => Array.isArray(list) && list.length > 0), 'each split half carries a file partition');
  const partitioned = fileEntries.flat();
  assert.deepStrictEqual(partitioned.slice().sort(), files.slice().sort(), 'file partitions cover every declared file');
  assert.equal(new Set(partitioned).size, partitioned.length, 'file partitions are disjoint');

  const serialized = JSON.stringify(refused);
  const needed = refused.tasksNeeded ?? refused.neededTasks ?? refused.requiredTasks;
  assert.ok(needed === 6 || /tasks-needed=6\b/.test(serialized), 'refusal names tasks-needed=6 for a 26-criterion spec at cap five');
  const cap = refused.cap ?? refused.capLimit ?? refused.maxTasks;
  assert.ok(cap === 5 || /cap=5\b/.test(serialized) || /cap of five/.test(serialized), 'refusal names the cap of five');
  assert.match(serialized, /split-required/, 'refusal is the split-required signal');
});

test('AC14: CLI run over the cap exits non-zero, prints the split proposal, and writes no plan', () => {
  const root = createTempRepo('.sdw/specs/oversized-demo.md', buildSpec(26, { slug: 'oversized-demo' }));
  try {
    const result = runCli(root, ['run', '.sdw/specs/oversized-demo.md', '--skip-review', '--skip-pr', '--no-segregate-tests']);
    assert.notEqual(result.status, 0, 'cap overflow exits non-zero');
    assert.match(result.combined, /split-required/, 'output carries the split-required signal');
    const neededMatch = result.combined.match(/tasks-needed=(\d+)/);
    assert.ok(neededMatch && Number(neededMatch[1]) > 5, 'output names tasks-needed above the cap');
    assert.match(result.combined, /cap=5\b|cap of five/, 'output names the cap of five');
    assert.match(result.combined, /oversized-demo-a/, 'output prints the first split slug');
    assert.match(result.combined, /oversized-demo-b/, 'output prints the second split slug');

    const stateDir = path.join(root, '.sdw', 'state');
    const stateFiles = fs.readdirSync(stateDir).filter((name) => name.endsWith('.state.json'));
    assert.equal(stateFiles.length, 1, 'one run state was created');
    const state = JSON.parse(fs.readFileSync(path.join(stateDir, stateFiles[0]), 'utf8'));
    assert.equal(state.steps[3].status, 'failed', 'Step 3 records the refused plan as failed');
    const output = state.steps[3].output || {};
    const recordedTasks = output.tasks || (output.dagPlan && output.dagPlan.tasks) || [];
    assert.deepStrictEqual(recordedTasks, [], 'no DAG plan tasks are written on refusal');
    assert.deepStrictEqual(state.dagTasks || [], [], 'run state carries no dispatched tasks');
    const allFiles = Object.keys(snapshotTree(root));
    assert.ok(!allFiles.some((rel) => rel.includes('step-3')), 'no Step 3 plan artifact is written');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// AC15: file disjointness across task pairs
// ---------------------------------------------------------------------------

test('AC15: decomposition records file disjointness across task pairs', () => {
  const files = fileList(7);
  const complex = planFor(11, { files });
  assert.notEqual(complex.refused, true);

  const actualComplex = actualOverlappingPairs(complex);
  assert.deepStrictEqual([...actualComplex], [], 'complex file slices are pairwise disjoint');

  const record = disjointnessOf(complex);
  assert.ok(record, 'complex plan records file disjointness (fileDisjointness field or per-task disjointWith/overlapsWith)');
  assert.deepStrictEqual([...record.overlapping].sort(), [...actualComplex].sort(), 'recorded overlaps match the computed file pairs');
  const unitKeys = unitsOf(complex).map((u) => u.key);
  const allPairs = [];
  for (let i = 0; i < unitKeys.length; i += 1) {
    for (let j = i + 1; j < unitKeys.length; j += 1) allPairs.push(pairKey(unitKeys[i], unitKeys[j]));
  }
  assert.ok(
    record.disjointFlag === true || allPairs.every((key) => record.disjointPairs.has(key)),
    'disjoint complex pairs are recorded as disjoint'
  );

  // Standard units share the production files, so the computed record must
  // report the task-1/task-2 overlap instead of claiming disjointness.
  const standard = planFor(7, { files: fileList(3) });
  const actualStandard = actualOverlappingPairs(standard);
  assert.deepStrictEqual([...actualStandard], [pairKey('task-1', 'task-2')], 'standard units overlap on shared files');
  const standardRecord = disjointnessOf(standard);
  assert.ok(standardRecord, 'standard plan records file disjointness');
  assert.ok(standardRecord.overlapping.has(pairKey('task-1', 'task-2')), 'standard record names the overlapping pair');
  assert.notEqual(standardRecord.disjointFlag, true, 'standard plan is not recorded as fully disjoint');
});

// ---------------------------------------------------------------------------
// AC16: execMode, wave levels, parallelizable flags in the DAG plan
// ---------------------------------------------------------------------------

test('AC16: the DAG plan records execMode with wave levels and parallelizable flags', () => {
  const plan = planFor(11, { files: fileList(7) });
  assert.notEqual(plan.refused, true);
  assert.equal(plan.execMode, 'sequential', 'plan records execMode sequential');

  const units = unitsOf(plan);
  assert.equal(units.length, 3);
  assert.ok(Array.isArray(plan.levels), 'plan records wave levels');
  assert.deepStrictEqual(plan.levels, [['task-1'], ['task-2'], ['task-3']], 'chained units form one wave each');

  for (const task of plan.tasks) {
    assert.ok(Number.isInteger(task.level), `${task.id} records its wave level`);
    assert.equal(typeof task.parallelizable, 'boolean', `${task.id} records a parallelizable flag`);
  }
  const byLevel = new Map();
  for (const task of plan.tasks) {
    if (!byLevel.has(task.level)) byLevel.set(task.level, []);
    byLevel.get(task.level).push(unitKey(task.id));
  }
  plan.levels.forEach((wave, index) => {
    assert.deepStrictEqual([...new Set(wave.map(unitKey))], [...new Set(byLevel.get(index) || [])], `wave ${index} matches the tasks at level ${index}`);
    for (const id of wave) assert.ok(units.some((u) => u.key === unitKey(id)), `wave ${index} names a planned unit`);
  });
  assert.equal(plan.tasks.find((t) => unitKey(t.id) === 'task-1').level, 0);
  assert.equal(plan.tasks.find((t) => unitKey(t.id) === 'task-2').level, 1);
});

// ---------------------------------------------------------------------------
// AC17 + AC18: sequential dispatch and run-state recording
// ---------------------------------------------------------------------------

test('AC18: run state records complexity, task count, dependencies, and execMode', () => {
  const root = createTempRepo('.sdw/specs/workflows-demo.md', DISPATCH_SPEC);
  try {
    const state = pauseAtDispatch(root);
    assert.deepEqual(
      state.dagTasks.map((t) => t.id),
      ['task-1', 'task-2', 'task-3', 'task-4'],
      'the derived 18-criterion complex spec decomposes into 4 units'
    );

    const recorded = recordedPlan(state);
    assert.equal(levelOf(recorded.complexity), 'complex', 'run state records complex complexity');
    assert.equal(recorded.execMode, 'sequential', 'run state records execMode sequential');
    const recordedCount = recorded.taskCount ?? recorded.totalTasks;
    assert.equal(recordedCount, state.dagTasks.length, 'run state records the task count');

    const recordedTasks = recorded.tasks || [];
    assert.ok(recordedTasks.length > 0, 'run state records the DAG tasks');
    assert.deepEqual(
      recordedTasks.map((t) => t.dependencies || []),
      state.dagTasks.map((t) => t.dependencies || []),
      'run state records task dependencies'
    );
    assert.deepEqual(recordedTasks.map((t) => t.id), state.dagTasks.map((t) => t.id), 'recorded task ids match the dispatched queue');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC17: parallelizable flags never break one-task-at-a-time dispatch', () => {
  const root = createTempRepo('.sdw/specs/workflows-demo.md', DISPATCH_SPEC);
  try {
    const state = pauseAtDispatch(root);
    const recorded = recordedPlan(state);
    const recordedExecMode = recorded.execMode;
    const recordedFlags = (recorded.tasks || []).map((task) => task.parallelizable);

    // Force every queued task parallelizable in run state: dispatch must
    // still admit exactly one in-flight task.
    const tampered = stateManager.loadRunState(root, state.runId);
    for (const task of tampered.dagTasks) task.parallelizable = true;
    const outTasks = tampered.steps[3].output && (tampered.steps[3].output.dagPlan || tampered.steps[3].output).tasks;
    if (Array.isArray(outTasks)) for (const task of outTasks) task.parallelizable = true;
    stateManager.saveRunState(root, tampered);

    const activeBefore = tampered.steps[4].dispatch.activeTaskId;
    const sequenceBefore = tampered.steps[4].dispatch.sequence;
    assert.equal(sdwRun.cmdTaskNext({ root, runId: state.runId }), 1, 'a second concurrent dispatch is refused');
    const afterRefusal = stateManager.loadRunState(root, state.runId);
    assert.equal(afterRefusal.steps[4].dispatch.activeTaskId, activeBefore, 'the in-flight task is unchanged');
    assert.equal(afterRefusal.steps[4].dispatch.sequence, sequenceBefore, 'no extra dispatch sequence is consumed');

    // Finishing the active task admits exactly the next one, still singly.
    const evidencePath = touchAndEvidence(root, afterRefusal, activeBefore, [afterRefusal.dagTasks[0].coveredAcs[0]]);
    assert.equal(sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId: activeBefore, evidencePath }), 0);
    assert.equal(sdwRun.cmdTaskNext({ root, runId: state.runId }), 0, 'the next task dispatches after acceptance');
    const dispatched = stateManager.loadRunState(root, state.runId);
    assert.equal(dispatched.steps[4].dispatch.activeTaskId, 'task-2');
    assert.equal(dispatched.steps[4].dispatch.sequence, sequenceBefore + 1);
    assert.equal(sdwRun.cmdTaskNext({ root, runId: state.runId }), 1, 'dispatch stays one-at-a-time for later tasks too');
    assert.equal(stateManager.loadRunState(root, state.runId).steps[4].dispatch.activeTaskId, 'task-2');

    // The recorded plan itself must carry sequential execMode and flags.
    assert.equal(recordedExecMode, 'sequential', 'execMode stays sequential with flags present');
    assert.ok(recordedFlags.length > 0 && recordedFlags.every((flag) => typeof flag === 'boolean'), 'recorded tasks carry parallelizable flags');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// AC19 + AC20: dag preview subcommand
// ---------------------------------------------------------------------------

test('AC19: dag preview prints the plan without side effects', () => {
  const files = fileList(7, 'src/preview-file');
  const root = createTempRepo(
    '.sdw/specs/preview-demo.md',
    buildSpec(11, { slug: 'preview-demo', files }),
    { git: false }
  );
  try {
    const before = snapshotTree(root);
    const result = runCli(root, ['dag', 'preview', '--spec', '.sdw/specs/preview-demo.md']);
    assert.equal(result.status, 0, `preview exits 0 (stderr: ${result.stderr.slice(0, 400)})`);
    assert.match(result.combined, /complex/, 'preview prints the complexity tier');
    assert.match(result.combined, /sequential/, 'preview prints execMode sequential');
    assert.match(result.combined, /task-1/, 'preview prints the first task');
    assert.match(result.combined, /task-2/, 'preview prints the second task');
    assert.ok(result.combined.includes(files[0]), 'preview prints planned files');

    assert.deepStrictEqual(snapshotTree(root), before, 'preview writes no files');
    assert.ok(!fs.existsSync(path.join(root, '.sdw', 'state')), 'preview creates no run state');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC19: dag preview naming a missing specification exits non-zero and names the path', () => {
  const root = createTempRepo('.sdw/specs/preview-demo.md', buildSpec(3, { slug: 'preview-demo' }), { git: false });
  try {
    const before = snapshotTree(root);
    const result = runCli(root, ['dag', 'preview', '--spec', '.sdw/specs/missing-demo.md']);
    assert.notEqual(result.status, 0, 'unknown specification exits non-zero');
    assert.match(result.combined, /missing-demo\.md/, 'the error names the missing path');
    assert.deepStrictEqual(snapshotTree(root), before, 'a failed preview writes nothing');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC20: dag preview --json emits task identifiers with dependencies and file lists', () => {
  const files = fileList(7, 'src/preview-file');
  const root = createTempRepo(
    '.sdw/specs/preview-demo.md',
    buildSpec(11, { slug: 'preview-demo', files }),
    { git: false }
  );
  try {
    const before = snapshotTree(root);
    const result = runCli(root, ['dag', 'preview', '--spec', '.sdw/specs/preview-demo.md', '--json']);
    assert.equal(result.status, 0, `preview --json exits 0 (stderr: ${result.stderr.slice(0, 400)})`);

    let parsed = null;
    assert.doesNotThrow(() => { parsed = JSON.parse(result.stdout); }, 'preview --json prints pure JSON on stdout');
    assert.equal(parsed.execMode, 'sequential', 'JSON preview records execMode sequential');
    assert.equal(levelOf(parsed.complexity), 'complex', 'JSON preview records complex complexity');
    assert.ok(Array.isArray(parsed.tasks) && parsed.tasks.length > 0, 'JSON preview lists tasks');

    for (const task of parsed.tasks) {
      assert.equal(typeof task.id, 'string', 'each task carries an identifier');
      assert.ok(task.id.length > 0);
      assert.ok(Array.isArray(task.dependencies), `${task.id} carries dependencies`);
      assert.ok(Array.isArray(task.targetFiles), `${task.id} carries a file list`);
      assert.ok(Array.isArray(acsOf(task)) && acsOf(task).length > 0, `${task.id} carries its criteria`);
      assert.equal(typeof task.parallelizable, 'boolean', `${task.id} carries a parallelizable flag`);
      assert.ok(Number.isInteger(task.level), `${task.id} carries a wave level`);
    }

    const units = unitsOf({ tasks: parsed.tasks });
    assert.equal(units.length, 3, 'an 11-criterion spec previews as 3 units');
    assert.deepStrictEqual(units.flatMap((u) => u.acIds), declaredAcIds(11), 'preview units cover every criterion once, in order');
    assert.deepStrictEqual(units[0].targetFiles, files.slice(0, 3), 'first unit carries the first file slice');
    assert.deepStrictEqual(
      units.flatMap((u) => u.targetFiles),
      files,
      'preview file lists partition the declared files in blueprint order'
    );
    assert.deepStrictEqual(units[0].dependencies, [], 'first unit has no dependencies');
    assert.ok(units[1].dependencies.map(unitKey).includes('task-1'), 'second unit depends on the first');
    assert.ok(Array.isArray(parsed.levels), 'JSON preview records wave levels');
    assert.deepStrictEqual(
      [...new Set(parsed.levels.flat().map(unitKey))],
      ['task-1', 'task-2', 'task-3'],
      'waves name the three units in order'
    );
    if (parsed.taskCount !== undefined) {
      assert.ok(
        parsed.taskCount === parsed.tasks.length || parsed.taskCount === units.length,
        'taskCount matches the emitted tasks or units'
      );
    }
    assert.deepStrictEqual(snapshotTree(root), before, 'JSON preview writes nothing');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC19/AC20: dag preview honors project configuration segregation (PR127 review thread)', () => {
  const files = fileList(7, 'src/preview-file');
  const root = createTempRepo(
    '.sdw/specs/preview-demo.md',
    buildSpec(11, { slug: 'preview-demo', files }),
    { git: false }
  );
  try {
    const specArg = ['dag', 'preview', '--spec', '.sdw/specs/preview-demo.md', '--json'];
    const writeConfig = (segregateTests) => {
      fs.mkdirSync(path.join(root, '.sdw'), { recursive: true });
      fs.writeFileSync(
        path.join(root, '.sdw', 'config.json'),
        JSON.stringify({ enableTestingFeatures: true, implementation: { segregateTests } }),
        'utf8'
      );
    };

    writeConfig(true);
    const byDefault = runCli(root, specArg);
    assert.equal(byDefault.status, 0, `default preview exits 0 (stderr: ${byDefault.stderr.slice(0, 400)})`);
    const defaultPlan = JSON.parse(byDefault.stdout);
    assert.equal(defaultPlan.tasks.length, 6, 'default configuration previews segregated test+impl pairs (3 units x 2 tasks)');
    assert.ok(defaultPlan.tasks.some((t) => t.role === 'test_author'), 'default preview includes test-author tasks');
    assert.deepStrictEqual(
      defaultPlan.levels,
      [
        ['task-1-test', 'task-1-impl'],
        ['task-2-test', 'task-2-impl'],
        ['task-3-test', 'task-3-impl']
      ],
      'segregated preview levels name real task ids joined to the tasks array'
    );
    const taskIds = new Set(defaultPlan.tasks.map((t) => t.id));
    for (const pair of [...(defaultPlan.fileDisjointness.disjointPairs || []), ...(defaultPlan.fileDisjointness.overlappingPairs || [])]) {
      assert.ok(pair.every((id) => taskIds.has(id)), `disjointness pair ${pair.join(',')} references real task ids`);
    }

    writeConfig(false);
    const unsegregated = runCli(root, specArg);
    assert.equal(unsegregated.status, 0, `configured preview exits 0 (stderr: ${unsegregated.stderr.slice(0, 400)})`);
    const configuredPlan = JSON.parse(unsegregated.stdout);
    assert.equal(configuredPlan.tasks.length, 3, 'segregateTests:false previews exactly one task per unit');
    assert.ok(!configuredPlan.tasks.some((t) => t.role === 'test_author'), 'configured preview has no test-author tasks');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// AC21: dispatched prompt limited to assigned criteria
// ---------------------------------------------------------------------------

test('AC21: a dispatched task prompt is limited to its assigned acceptance criteria', () => {
  // Planner layer: each unit prompt carries only its own criteria lines.
  const plan = planFor(11);
  const second = plan.tasks.find((t) => t.id === 'task-2');
  const promptAcs = [...second.contextPrompt.matchAll(/^- (AC\d+):/gm)].map((m) => m[1]);
  assert.deepStrictEqual(promptAcs, ['AC6', 'AC7', 'AC8', 'AC9', 'AC10'], 'planner prompt for task-2 carries only its chunk');

  // Rendered dispatch layer: the Assigned section of the prompt file holds
  // exactly the dispatched task criteria, and no other criterion text leaks
  // in as an assigned line anywhere in the prompt.
  const root = createTempRepo('.sdw/specs/workflows-demo.md', DISPATCH_SPEC);
  try {
    const state = pauseAtDispatch(root);
    const active = state.steps[4].dispatch.activeTaskId;
    const record = state.steps[4].tasks[active];
    const prompt = fs.readFileSync(path.resolve(root, record.promptPath), 'utf8');

    const assignedSection = prompt.split('## Assigned Acceptance Criteria')[1].split(/\n## /)[0];
    const assignedIds = [...new Set([...assignedSection.matchAll(/^- (AC\d+):/gm)].map((m) => m[1]))];
    assert.deepStrictEqual(assignedIds, record.coveredAcs, 'assigned section lists exactly the task criteria');

    const everyAssignedLine = [...new Set([...prompt.matchAll(/^- (AC\d+):/gm)].map((m) => m[1]))];
    assert.deepStrictEqual(
      everyAssignedLine.slice().sort(),
      [...new Set(record.coveredAcs)].slice().sort(),
      'no other criterion is presented as assigned anywhere in the prompt'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// AC22: task finish rejects out-of-scope acceptance evidence
// ---------------------------------------------------------------------------

test('AC22: task finish rejects evidence claiming criteria assigned to another task', () => {
  const root = createTempRepo('.sdw/specs/workflows-demo.md', DISPATCH_SPEC);
  try {
    const state = pauseAtDispatch(root);
    const active = state.steps[4].dispatch.activeTaskId;
    const first = state.dagTasks.find((t) => t.id === active);
    const second = state.dagTasks.find((t) => t.id !== active);
    const ownAc = first.coveredAcs[0];
    const foreignAc = second.coveredAcs.find((ac) => !first.coveredAcs.includes(ac));
    assert.ok(foreignAc, 'fixture tasks own disjoint criteria');

    const headBefore = execSync('git rev-parse HEAD', { cwd: root, encoding: 'utf8' }).trim();

    const foreignOnly = touchAndEvidence(root, state, active, [foreignAc]);
    assert.equal(
      sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId: active, evidencePath: foreignOnly }),
      1,
      'evidence for a foreign criterion is rejected'
    );
    let after = stateManager.loadRunState(root, state.runId);
    assert.equal(after.steps[4].dispatch.activeTaskId, active, 'rejected task stays dispatched');
    assert.notEqual((after.steps[4].tasks[active] || {}).status, 'completed', 'rejected task is not accepted');
    assert.equal(execSync('git rev-parse HEAD', { cwd: root, encoding: 'utf8' }).trim(), headBefore, 'no checkpoint commit is created');

    const mixed = touchAndEvidence(root, state, active, [ownAc, foreignAc]);
    assert.equal(
      sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId: active, evidencePath: mixed }),
      1,
      'evidence mixing own and foreign criteria is rejected'
    );
    after = stateManager.loadRunState(root, state.runId);
    assert.equal(after.steps[4].dispatch.activeTaskId, active, 'task stays dispatched after mixed evidence');

    const own = touchAndEvidence(root, state, active, [ownAc]);
    assert.equal(
      sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId: active, evidencePath: own }),
      0,
      'evidence limited to the assigned criterion is accepted'
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// AC23: status reports remaining queue depth
// ---------------------------------------------------------------------------

test('AC23: status reports the remaining queue depth while tasks are incomplete', () => {
  const root = createTempRepo('.sdw/specs/workflows-demo.md', DISPATCH_SPEC);
  try {
    const state = pauseAtDispatch(root);
    assert.equal(state.dagTasks.length, 4);

    const before = runCli(root, ['status', '--run-id', state.runId]);
    assert.equal(before.status, 0);
    assert.match(before.stdout, /Queue: 4 remaining/, 'status reports all 4 incomplete tasks as remaining');

    const active = state.steps[4].dispatch.activeTaskId;
    const evidencePath = touchAndEvidence(root, state, active, [state.dagTasks[0].coveredAcs[0]]);
    assert.equal(sdwRun.cmdTaskFinish({ root, runId: state.runId, taskId: active, evidencePath }), 0);

    const after = runCli(root, ['status', '--run-id', state.runId]);
    assert.equal(after.status, 0);
    assert.match(after.stdout, /Queue: 3 remaining/, 'status depth drops as tasks complete');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// AC24: skill docs document thresholds and cap behavior
// ---------------------------------------------------------------------------

test('AC24: skill docs document classifier thresholds with cap behavior', () => {
  const docPaths = [
    path.join(REPO_ROOT, 'skills', 'sdw-run', 'SKILL.md'),
    path.join(REPO_ROOT, 'skills', 'sdw-run', 'references', 'orchestrator_protocol.md')
  ];
  const corpus = docPaths.map((p) => fs.readFileSync(p, 'utf8')).join('\n\n');
  const paragraphs = corpus.split(/\n\s*\n/);
  const paraHas = (...patterns) => paragraphs.some((para) => patterns.every((pattern) => pattern.test(para)));

  assert.ok(paraHas(/low/i, /\b4\b|four/i), 'docs state the low threshold (four or fewer criteria)');
  assert.ok(paraHas(/standard/i, /\b5\b/, /\b10\b|ten/i), 'docs state the standard band (five to ten criteria)');
  assert.ok(paraHas(/complex/i, /more than (ten|10)|\b>\s*10\b|exceeds? ten/i), 'docs state the complex threshold (more than ten criteria)');
  assert.ok(paraHas(/touchpoint/i, /\b3\b|three/i, /\b7\b|seven/i), 'docs state the touchpoint escalation (three touchpoints with seven criteria)');
  assert.ok(paraHas(/cap/i, /\b5\b|five/i), 'docs state the five-unit cap');
  assert.match(corpus, /split-required|split proposal/i, 'docs describe the split proposal on cap refusal');
  assert.match(corpus, /dag preview/i, 'docs describe the dag preview subcommand');
  assert.ok(paraHas(/execMode/, /sequential/i), 'docs record execMode sequential');
  assert.match(corpus, /parallelizable/i, 'docs describe the parallelizable flag as record-only');
});

// ---------------------------------------------------------------------------
// AC25: classifier, grouping, and cap covered by tests
// ---------------------------------------------------------------------------

test('AC25: classifier with grouping with cap are covered by tests across AC1-AC25', () => {
  // Spec 00448: sdw_dag_micro tests are consolidated into this suite below.
  const micro = fs.readFileSync(__filename, 'utf8');
  const workflows = micro;

  for (let n = 1; n <= 13; n += 1) {
    assert.match(micro, new RegExp(`AC${n}:`), `classifier/grouping coverage names AC${n} in the planner suite`);
  }
  for (let n = 14; n <= 25; n += 1) {
    assert.match(workflows, new RegExp(`AC${n}:`), `workflow coverage names AC${n} in this suite`);
  }

  // The tier thresholds themselves stay pinned by executable assertions, not
  // only by test titles.
  assert.equal(levelOf(dagPlanner.analyzeComplexity(buildSpec(4))), 'low');
  assert.equal(levelOf(dagPlanner.analyzeComplexity(buildSpec(7))), 'standard');
  assert.equal(levelOf(dagPlanner.analyzeComplexity(buildSpec(11))), 'complex');
  assert.equal(unitsOf(planFor(7)).length, 2, 'standard grouping emits two units');
  assert.equal(planFor(26).refused, true, 'over-cap grouping refuses');
});

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_dag_micro.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// Spec 00097 (issue 47): complexity-gated DAG planning. The classifier
// consumes declared acceptance criteria plus Step 2 blueprint target files
// and emits 1 low unit, 2 standard units, or 3-5 complex units, refusing
// any decomposition that needs more than five units. An execution unit is
// one task, or a test-author plus implementation pair when test
// segregation is enabled.

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const SLUG = '00097-classifier-fixture';
const LEVELS = new Set(['low', 'standard', 'complex']);

const TOUCHPOINT_PHRASES = [
  'The system shall accept cli command input.',
  'The system shall persist state in a json store.',
  'The system shall read a git diff.'
];

function buildSpec(acCount, options = {}) {
  const touchpoints = options.touchpoints || 0;
  const lines = [];
  for (let i = 1; i <= acCount; i += 1) {
    const text = i <= touchpoints
      ? TOUCHPOINT_PHRASES[i - 1]
      : `The system shall handle item${i}.`;
    lines.push(`- AC${i}: ${text}`);
  }
  return [
    '---',
    `slug: ${SLUG}`,
    `title: "${SLUG}"`,
    '---',
    '# Specification',
    '',
    '## Description',
    'Exercises classifier tiers.',
    '',
    '## Acceptance Criteria',
    ...lines,
    ''
  ].join('\n');
}

function declaredAcIds(acCount) {
  return Array.from({ length: acCount }, (_, i) => `AC${i + 1}`);
}

function fileList(count) {
  return Array.from({ length: count }, (_, i) => `src/file${i + 1}.cjs`);
}

function levelOf(complexity) {
  return typeof complexity === 'string' ? complexity : complexity.level;
}

function acsOf(task) {
  return task.coveredAcs || task.acIds || [];
}

function planFor(acCount, options = {}) {
  const files = options.files || [];
  return dagPlanner.generateDagPlan(buildSpec(acCount, options), {
    slug: SLUG,
    blueprint: { targetFiles: files },
    targetRoot: REPO_ROOT,
    segregateTests: Boolean(options.segregateTests)
  });
}

// Groups tasks into execution units: task-1-test and task-1-impl are one
// unit, a lone task-1 is one unit.
function unitsOf(plan) {
  const units = [];
  const byKey = new Map();
  for (const task of plan.tasks) {
    const key = task.id.replace(/-(test|impl)$/, '');
    if (!byKey.has(key)) {
      const unit = { key, tasks: [], acIds: acsOf(task) };
      byKey.set(key, unit);
      units.push(unit);
    }
    byKey.get(key).tasks.push(task);
  }
  return units;
}

function implTasksOf(plan) {
  return plan.tasks.filter((task) => task.role !== 'test_author');
}

function assertSegregatedPairs(units) {
  for (const unit of units) {
    assert.equal(unit.tasks.length, 2, `${unit.key} pairs a test-author with an implementation task`);
    assert.ok(unit.tasks.some((task) => task.role === 'test_author'), `${unit.key} has a test-author task`);
    assert.ok(unit.tasks.some((task) => task.role === 'implementation'), `${unit.key} has an implementation task`);
    for (const task of unit.tasks) {
      assert.deepStrictEqual(acsOf(task), unit.acIds, `${task.id} shares its unit criteria`);
    }
  }
}

test('AC1: every refined specification classifies as low, standard, or complex', () => {
  assert.equal(levelOf(dagPlanner.analyzeComplexity(buildSpec(2))), 'low');
  assert.equal(levelOf(dagPlanner.analyzeComplexity(buildSpec(7))), 'standard');
  assert.equal(levelOf(dagPlanner.analyzeComplexity(buildSpec(12))), 'complex');
  for (const count of [1, 4, 5, 10, 11]) {
    assert.ok(LEVELS.has(levelOf(dagPlanner.analyzeComplexity(buildSpec(count)))), `${count} ACs classify into a tier`);
  }
});

test('AC2: the planner consumes Step 2 blueprint target files', () => {
  const files = fileList(7);
  const plan = planFor(11, { files });

  assert.notEqual(plan.refused, true);
  assert.equal(levelOf(plan.complexity), 'complex');
  const planned = implTasksOf(plan).flatMap((task) => task.targetFiles || []);
  assert.deepStrictEqual(planned, files, 'blueprint files reach the plan in blueprint order');
});

test('AC3: four or fewer acceptance criteria assign low complexity', () => {
  for (const count of [1, 4]) {
    assert.equal(levelOf(dagPlanner.analyzeComplexity(buildSpec(count))), 'low', `${count} ACs are low`);
    assert.equal(levelOf(planFor(count).complexity), 'low', `${count} ACs plan as low`);
  }
});

test('AC4: five to ten acceptance criteria assign standard complexity', () => {
  for (const count of [5, 7, 10]) {
    assert.equal(levelOf(dagPlanner.analyzeComplexity(buildSpec(count))), 'standard', `${count} ACs are standard`);
  }
  assert.equal(levelOf(planFor(10).complexity), 'standard');
});

test('AC5: more than ten acceptance criteria assign complex complexity', () => {
  for (const count of [11, 25]) {
    assert.equal(levelOf(dagPlanner.analyzeComplexity(buildSpec(count))), 'complex', `${count} ACs are complex`);
  }
});

test('AC6: three touchpoints with seven acceptance criteria assign complex complexity', () => {
  const dense = dagPlanner.analyzeComplexity(buildSpec(7, { touchpoints: 3 }));
  assert.ok(dense.touchpoints.length >= 3, 'fixture carries three touchpoints');
  assert.equal(levelOf(dense), 'complex');

  const control = dagPlanner.analyzeComplexity(buildSpec(7, { touchpoints: 2 }));
  assert.equal(levelOf(control), 'standard', 'seven ACs below three touchpoints stay standard');

  const sixDense = dagPlanner.analyzeComplexity(buildSpec(6, { touchpoints: 3 }));
  assert.equal(levelOf(sixDense), 'standard', 'six ACs with three touchpoints stay standard (AC4 band)');
});

test('AC7: low complexity emits exactly one execution unit', () => {
  const direct = planFor(3);
  assert.equal(unitsOf(direct).length, 1);
  assert.equal(direct.totalTasks, 1);

  const segregated = planFor(3, { segregateTests: true });
  const units = unitsOf(segregated);
  assert.equal(units.length, 1);
  assert.equal(segregated.totalTasks, 2);
  assertSegregatedPairs(units);
});

test('AC8: standard complexity emits exactly two foundation-plus-integration units', () => {
  const direct = planFor(7);
  const directUnits = unitsOf(direct);
  assert.equal(levelOf(direct.complexity), 'standard');
  assert.equal(directUnits.length, 2);
  assert.equal(direct.totalTasks, 2);
  assert.deepStrictEqual(directUnits[0].acIds, declaredAcIds(7).slice(0, 4));
  assert.deepStrictEqual(directUnits[1].acIds, declaredAcIds(7).slice(4));

  const segregated = planFor(7, { segregateTests: true });
  const segregatedUnits = unitsOf(segregated);
  assert.equal(segregatedUnits.length, 2);
  assert.equal(segregated.totalTasks, 4);
  assertSegregatedPairs(segregatedUnits);
});

test('AC9: complex complexity emits between three and five execution units', () => {
  assert.equal(unitsOf(planFor(11)).length, 3);
  assert.equal(unitsOf(planFor(25)).length, 5);

  const segregated = planFor(11, { segregateTests: true });
  assert.equal(unitsOf(segregated).length, 3);
  assert.equal(segregated.totalTasks, 6);

  const denseUnits = unitsOf(planFor(7, { touchpoints: 3, files: fileList(9) }));
  assert.ok(denseUnits.length >= 3 && denseUnits.length <= 5, 'touchpoint-complex emits 3-5 units');

  assert.equal(unitsOf(planFor(7, { touchpoints: 3 })).length, 3, 'touchpoint-complex with no files still emits 3 units');
  assert.equal(unitsOf(planFor(7, { touchpoints: 3, files: fileList(3) })).length, 3, 'touchpoint-complex with 3 files still emits 3 units');
  assert.equal(unitsOf(planFor(10, { touchpoints: 3 })).length, 3, 'touchpoint-complex with 10 criteria still emits 3 units');
});

test('AC10: complex units hold criteria in declaration order, at most five each', () => {
  const units = unitsOf(planFor(11));

  assert.deepStrictEqual(units[0].acIds, ['AC1', 'AC2', 'AC3', 'AC4', 'AC5']);
  assert.deepStrictEqual(units[1].acIds, ['AC6', 'AC7', 'AC8', 'AC9', 'AC10']);
  assert.deepStrictEqual(units[2].acIds, ['AC11']);
  for (const unit of units) {
    assert.ok(unit.acIds.length <= 5, `${unit.key} holds at most five criteria`);
  }
});

test('AC11: complex units slice production files by blueprint order, at most three each, remainder to the last', async (t) => {
  const files = fileList(7);
  const expected = [files.slice(0, 3), files.slice(3, 6), files.slice(6)];

  const direct = planFor(11, { files });
  assert.deepStrictEqual(implTasksOf(direct).map((task) => task.targetFiles), expected);

  const segregated = planFor(11, { files, segregateTests: true });
  assert.deepStrictEqual(implTasksOf(segregated).map((task) => task.targetFiles), expected);
  for (const task of implTasksOf(segregated)) {
    assert.ok(task.targetFiles.length <= 3, `${task.id} holds at most three files`);
  }

  const sixFiles = fileList(6);
  assert.deepStrictEqual(
    implTasksOf(planFor(11, { files: sixFiles })).map((task) => task.targetFiles),
    [sixFiles.slice(0, 3), sixFiles.slice(3, 5), sixFiles.slice(5)],
    'six files over three units distribute 3,2,1 with no empty trailing unit'
  );

  const sevenFiles = fileList(7);
  assert.deepStrictEqual(
    implTasksOf(planFor(25, { files: sevenFiles })).map((task) => task.targetFiles),
    [sevenFiles.slice(0, 3), sevenFiles.slice(3, 4), sevenFiles.slice(4, 5), sevenFiles.slice(5, 6), sevenFiles.slice(6)],
    'seven files over five units leave no empty trailing unit'
  );

  // Spec 00576 (AC4, AC5, AC6, NS4, INV3): new leaf directory ordering,
  // contiguous slicing, and Exact-files non-demotion. Nested inside AC11 to
  // honor the 00434 corpus ceiling (1,938 top-level test() calls).
  const fsMod = require('fs');
  const osMod = require('os');
  const withTempTargetRoot = (existingFiles, fn) => {
    const tmpRoot = fsMod.mkdtempSync(path.join(osMod.tmpdir(), 'sdw-00576-dag-'));
    try {
      for (const rel of existingFiles) {
        const abs = path.join(tmpRoot, rel);
        fsMod.mkdirSync(path.dirname(abs), { recursive: true });
        fsMod.writeFileSync(abs, '// existing\n', 'utf8');
      }
      return fn(tmpRoot);
    } finally {
      fsMod.rmSync(tmpRoot, { recursive: true, force: true });
    }
  };
  const assertPartitionComplete = (plan, expectedProdFiles) => {
    const impls = implTasksOf(plan);
    const assigned = impls.flatMap((task) => task.targetFiles || []);
    const counts = new Map();
    for (const file of assigned) counts.set(file, (counts.get(file) || 0) + 1);
    const duplicates = [...counts.entries()].filter(([, n]) => n > 1).map(([f]) => f);
    assert.deepStrictEqual(duplicates, [], 'INV3: no production file duplicated across impl tasks');
    assert.deepStrictEqual(
      assigned.slice().sort(),
      expectedProdFiles.slice().sort(),
      'INV3: every production file appears in the complex unit partition with zero dropped paths'
    );
    assert.deepStrictEqual(plan.exactFileCoverage.uncovered, [], 'INV3: exactFileCoverage has zero uncovered paths');
    assert.equal(
      (plan.tasks || []).some((task) => task.overflowUnit === true),
      false,
      'INV3: no bogus overflowUnit task created for files placed in unit slices'
    );
  };

  await t.test('00576 AC4/AC5/AC6 (NS4, INV3): 00573-shaped spec orders new leaf runners ahead of existing facades without demoting registry.cjs', () => {
    const leafRunners = [
      'skills/sdw-run/scripts/runners/base_runner.cjs',
      'skills/sdw-run/scripts/runners/registry.cjs',
      'skills/sdw-run/scripts/runners/antigravity_runner.cjs',
      'skills/sdw-run/scripts/runners/dsh_runner.cjs',
      'skills/sdw-run/scripts/runners/claude_runner.cjs',
      'skills/sdw-run/scripts/runners/opencode_runner.cjs',
      'skills/sdw-run/scripts/runners/cursor_runner.cjs',
      'skills/sdw-run/scripts/runners/muse_runner.cjs',
      'skills/sdw-run/scripts/runners/generic_runner.cjs'
    ];
    const consumerFacades = [
      'skills/sdw-run/scripts/harness_adapters.cjs',
      'skills/sdw-run/scripts/sdw_runner.cjs',
      'skills/sdw-config/scripts/llm_config.cjs',
      'skills/sdw-config/scripts/sdw_config.cjs'
    ];
    const existingDocs = [
      'skills/sdw-config/references/config_spec.md',
      'skills/sdw-run/references/orchestrator_protocol.md',
      'GLOSSARY.md'
    ];
    const existingFiles = [...consumerFacades, ...existingDocs];
    const allProdFiles = [...leafRunners, ...existingFiles];
    // Simulate Step 2 whole-spec blueprint order where Prior Work Sweep lists facades first.
    const blueprintOrder = [...consumerFacades, ...leafRunners, ...existingDocs];

    const spec00573Shaped = [
      '---',
      'slug: 00573-shaped-fixture',
      'title: "00573 shaped fixture"',
      '---',
      '# 00573 shaped fixture',
      '',
      '## Implementation Plan',
      '',
      '### Prior Work Sweep',
      '',
      ...consumerFacades.map((f) => `- \`${f}\`: existing consumer facade.`),
      '',
      '### Steps',
      '',
      'Exact files and symbols:',
      '',
      ...leafRunners.map((f) => `- \`${f}\`: new leaf runner module.`),
      ...consumerFacades.map((f) => `- \`${f}\`: existing consumer facade.`),
      ...existingDocs.map((f) => `- \`${f}\`: reference doc.`),
      '',
      '### Acceptance Criteria',
      '',
      '- AC1: The system shall define the runner contract and CLI mapping.',
      '- AC2: The system shall provide the leaf runner registry and factory.',
      '- AC3: The system shall preserve state and git dispatch behavior.',
      '- AC4: The system shall preserve role modes and env allowlists.',
      '- AC5: The system shall derive agent enums solely from `skills/sdw-run/scripts/runners/registry.cjs`.',
      '- AC6: The system shall support registering a custom runner subclass.',
      '- AC7: The system shall verify runner descriptors and absence of duplicate tables.',
      '- AC8: The system shall update reference docs and glossary.',
      ''
    ].join('\n');

    withTempTargetRoot(existingFiles, (tmpRoot) => {
      const plan = dagPlanner.generateDagPlan(spec00573Shaped, {
        slug: '00573-shaped-fixture',
        blueprint: { targetFiles: blueprintOrder },
        targetRoot: tmpRoot,
        segregateTests: true,
        dag: { maxUnits: 7, maxAcsPerUnit: 5, maxFilesPerUnit: 5 }
      });

      assert.notEqual(plan.refused, true, `00573-shaped plan must not be refused (got ${plan.reason}: ${plan.error})`);
      assert.equal(plan.complexity.level, 'complex');

      const impls = implTasksOf(plan);
      const task1 = impls.find((task) => task.id === 'task-1-impl');
      assert.ok(task1, 'plan contains task-1-impl');

      // NS4 + AC5: base_runner.cjs and registry.cjs stay together in task-1-impl.
      assert.ok(
        task1.targetFiles.includes('skills/sdw-run/scripts/runners/base_runner.cjs'),
        'task-1-impl includes runners/base_runner.cjs'
      );
      assert.ok(
        task1.targetFiles.includes('skills/sdw-run/scripts/runners/registry.cjs'),
        'AC6/NS4: task-1-impl retains runners/registry.cjs and does not demote it to a later AC5 task'
      );

      // NS4 + AC4: no existing consumer facade in task-1-impl ahead of runners/.
      for (const facade of consumerFacades) {
        assert.equal(
          task1.targetFiles.includes(facade),
          false,
          `AC4/NS4: existing consumer facade ${facade} must not be assigned to task-1-impl ahead of runners/`
        );
      }

      // AC4: every new leaf runner appears at or before the earliest existing consumer facade level.
      const taskLevelByFile = new Map();
      for (const task of impls) {
        for (const f of task.targetFiles || []) taskLevelByFile.set(f, task.level);
      }
      const maxLeafLevel = Math.max(...leafRunners.map((f) => taskLevelByFile.get(f)));
      const minFacadeLevel = Math.min(...consumerFacades.map((f) => taskLevelByFile.get(f)));
      assert.ok(
        maxLeafLevel <= minFacadeLevel,
        `AC4: new leaf runners (max level ${maxLeafLevel}) must be ordered ahead of existing facades (min level ${minFacadeLevel})`
      );

      assertPartitionComplete(plan, allProdFiles);
    });
  });

  await t.test('CR-002 regression: a standalone Exact label under a descriptive heading stays descriptive and declares no files', () => {
    const specText = [
      '---',
      'slug: 00576-cr002-fixture',
      'title: "CR-002 descriptive-gate fixture"',
      '---',
      '# CR-002 descriptive-gate fixture',
      '',
      '## Implementation Plan',
      '',
      '### Steps',
      '',
      'Exact files and symbols:',
      '',
      '- `src/core.cjs`: declared under Steps.',
      '',
      '### Prior Work Sweep',
      '',
      'Exact files and symbols:',
      '',
      '- `src/legacy.cjs`: mentioned only in a descriptive section.',
      '- `src/deprecated.cjs`: mentioned only in a descriptive section.',
      '',
      '## Out of Scope',
      '',
      'Exact files and symbols:',
      '',
      '- `src/legacy.cjs`: mentioned only in a descriptive section.',
      ''
    ].join('\n');

    withTempTargetRoot(['src/core.cjs', 'src/legacy.cjs', 'src/deprecated.cjs'], (tmpRoot) => {
      assert.deepStrictEqual(
        dagPlanner.extractExactFiles(specText, { targetRoot: tmpRoot }),
        ['src/core.cjs'],
        'CR-002: only the Steps-declared Exact label is a declaration; labels under Prior Work Sweep / Out of Scope stay gated'
      );
    });
  });

  await t.test('00576 AC5 (INV3): small new leaf directory fitting within maxFilesPerUnit stays whole in task-1-impl ahead of existing consumer files', () => {
    const leafFiles = [
      'src/leaf/alpha.cjs',
      'src/leaf/beta.cjs'
    ];
    const existingConsumers = [
      'src/consumer_a.cjs',
      'src/consumer_b.cjs',
      'src/consumer_c.cjs',
      'src/consumer_d.cjs',
      'src/consumer_e.cjs'
    ];
    const allProdFiles = [...leafFiles, ...existingConsumers];
    const blueprintOrder = [...existingConsumers, ...leafFiles];
    const specText = [
      '---',
      'slug: 00576-small-leaf-fixture',
      'title: "00576 small leaf fixture"',
      '---',
      '# 00576 small leaf fixture',
      '',
      '## Implementation Plan',
      '',
      'Exact files and symbols:',
      '',
      ...leafFiles.map((f) => `- \`${f}\`: new leaf module.`),
      ...existingConsumers.map((f) => `- \`${f}\`: existing consumer.`),
      '',
      '### Acceptance Criteria',
      '',
      ...Array.from({ length: 11 }, (_, i) => `- AC${i + 1}: The system shall satisfy criterion ${i + 1}.`),
      ''
    ].join('\n');

    withTempTargetRoot(existingConsumers, (tmpRoot) => {
      const plan = dagPlanner.generateDagPlan(specText, {
        slug: '00576-small-leaf-fixture',
        blueprint: { targetFiles: blueprintOrder },
        targetRoot: tmpRoot,
        segregateTests: true,
        dag: { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 }
      });

      assert.notEqual(plan.refused, true, `plan must not be refused (got ${plan.reason}: ${plan.error})`);
      const impls = implTasksOf(plan);
      assert.deepStrictEqual(
        impls[0].targetFiles,
        leafFiles,
        'AC5: new leaf directory (size 2 <= maxFilesPerUnit 3) stays whole in declaration order in task-1-impl without mixing existing consumer files'
      );
      assertPartitionComplete(plan, allProdFiles);
    });
  });

  await t.test('00576 AC5 (INV3): fitting new leaf directory stays whole even when later units would slice empty or hold one existing file', () => {
    const leafFiles = ['src/leaf/alpha.cjs', 'src/leaf/beta.cjs'];
    const buildSpec = (extraFiles) => [
      '---',
      'slug: 00576-leaf-only-fixture',
      'title: "00576 leaf only fixture"',
      '---',
      '# 00576 leaf only fixture',
      '',
      '## Implementation Plan',
      '',
      'Exact files and symbols:',
      '',
      ...leafFiles.map((f) => `- \`${f}\`: new leaf module.`),
      ...extraFiles.map((f) => `- \`${f}\`: existing consumer.`),
      '',
      '### Acceptance Criteria',
      '',
      ...Array.from({ length: 11 }, (_, i) => `- AC${i + 1}: The system shall satisfy criterion ${i + 1}.`),
      ''
    ].join('\n');
    const planFor = (extraFiles, tmpRoot) => dagPlanner.generateDagPlan(buildSpec(extraFiles), {
      slug: '00576-leaf-only-fixture',
      blueprint: { targetFiles: [...extraFiles, ...leafFiles] },
      targetRoot: tmpRoot,
      segregateTests: true,
      dag: { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 }
    });

    withTempTargetRoot([], (tmpRoot) => {
      const plan = planFor([], tmpRoot);
      assert.notEqual(plan.refused, true, `plan must not be refused (got ${plan.reason}: ${plan.error})`);
      assert.deepStrictEqual(
        implTasksOf(plan)[0].targetFiles,
        leafFiles,
        'AC5: leaf-only directory (2 <= maxFilesPerUnit 3) stays whole in task-1-impl even though later units slice empty'
      );
      assertPartitionComplete(plan, leafFiles);
    });

    const existing = ['src/consumer_a.cjs'];
    withTempTargetRoot(existing, (tmpRoot) => {
      const plan = planFor(existing, tmpRoot);
      assert.notEqual(plan.refused, true, `plan must not be refused (got ${plan.reason}: ${plan.error})`);
      assert.deepStrictEqual(
        implTasksOf(plan)[0].targetFiles,
        leafFiles,
        'AC5: leaf directory stays whole in task-1-impl when only one existing file follows it'
      );
      assertPartitionComplete(plan, [...leafFiles, ...existing]);
    });
  });

  await t.test('00576 AC4/AC5 (INV3): multiple new leaf directories stay contiguous and ordered ahead of existing facades', () => {
    const dirA = ['src/dir_a/one.cjs', 'src/dir_a/two.cjs'];
    const dirB = ['src/dir_b/three.cjs', 'src/dir_b/four.cjs'];
    const facades = ['src/facade_1.cjs', 'src/facade_2.cjs', 'src/facade_3.cjs'];
    const allProdFiles = [...dirA, ...dirB, ...facades];
    const blueprintOrder = [facades[0], dirB[1], facades[1], dirA[1], facades[2], dirA[0], dirB[0]];
    const specText = [
      '---',
      'slug: 00576-multi-leaf-fixture',
      'title: "00576 multi leaf fixture"',
      '---',
      '# 00576 multi leaf fixture',
      '',
      '## Implementation Plan',
      '',
      'Exact files and symbols:',
      '',
      ...dirA.map((f) => `- \`${f}\`: new dir_a module.`),
      ...dirB.map((f) => `- \`${f}\`: new dir_b module.`),
      ...facades.map((f) => `- \`${f}\`: existing facade.`),
      '',
      '### Acceptance Criteria',
      '',
      ...Array.from({ length: 11 }, (_, i) => `- AC${i + 1}: The system shall satisfy criterion ${i + 1}.`),
      ''
    ].join('\n');

    withTempTargetRoot(facades, (tmpRoot) => {
      const plan = dagPlanner.generateDagPlan(specText, {
        slug: '00576-multi-leaf-fixture',
        blueprint: { targetFiles: blueprintOrder },
        targetRoot: tmpRoot,
        segregateTests: false,
        dag: { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 }
      });

      assert.notEqual(plan.refused, true, `plan must not be refused (got ${plan.reason}: ${plan.error})`);
      const impls = implTasksOf(plan);
      assert.deepStrictEqual(impls[0].targetFiles, dirA, 'AC5: dir_a stays whole and in declaration order in task-1');
      assert.deepStrictEqual(impls[1].targetFiles, dirB, 'AC5: dir_b stays whole and in declaration order in task-2');
      assert.deepStrictEqual(impls[2].targetFiles, facades, 'AC4: existing facades follow both new leaf directories in task-3');
      assertPartitionComplete(plan, allProdFiles);
    });
  });

  await t.test('00576 AC7: when all declared production target files already exist on disk, planner preserves existing relative file ordering', () => {
    const facades = ['src/facade_1.cjs', 'src/facade_2.cjs', 'src/facade_3.cjs'];
    const leafDir = ['src/leaf/a.cjs', 'src/leaf/b.cjs', 'src/leaf/c.cjs'];
    const blueprintOrder = [facades[0], leafDir[1], facades[1], leafDir[0], facades[2], leafDir[2]];
    const specText = [
      '---',
      'slug: 00576-all-existing-fixture',
      'title: "00576 all existing fixture"',
      '---',
      '# 00576 all existing fixture',
      '',
      '## Implementation Plan',
      '',
      'Exact files and symbols:',
      '',
      ...leafDir.map((f) => `- \`${f}\`: existing leaf module.`),
      ...facades.map((f) => `- \`${f}\`: existing facade.`),
      '',
      '### Acceptance Criteria',
      '',
      ...Array.from({ length: 11 }, (_, i) => `- AC${i + 1}: The system shall satisfy criterion ${i + 1}.`),
      ''
    ].join('\n');

    withTempTargetRoot(blueprintOrder, (tmpRoot) => {
      const plan = dagPlanner.generateDagPlan(specText, {
        slug: '00576-all-existing-fixture',
        blueprint: { targetFiles: blueprintOrder },
        targetRoot: tmpRoot,
        segregateTests: false,
        dag: { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 }
      });

      assert.notEqual(plan.refused, true, `plan must not be refused (got ${plan.reason}: ${plan.error})`);
      const impls = implTasksOf(plan);
      const flattened = impls.flatMap((task) => task.targetFiles);
      assert.deepStrictEqual(
        flattened,
        blueprintOrder,
        'AC7: when every production target exists on disk, original relative file ordering must be preserved'
      );
      assertPartitionComplete(plan, blueprintOrder);
    });
  });
});

test('AC12: every acceptance criterion is assigned to exactly one execution unit', () => {
  const cases = [
    planFor(3),
    planFor(7, { segregateTests: true }),
    planFor(11, { segregateTests: true })
  ];
  const counts = [3, 7, 11];

  cases.forEach((plan, index) => {
    const assigned = unitsOf(plan).flatMap((unit) => unit.acIds);
    assert.deepStrictEqual(assigned, declaredAcIds(counts[index]), 'unit criteria cover the declaration once, in order');
    assert.equal(new Set(assigned).size, assigned.length, 'no criterion is assigned twice');
  });
});

test('AC13: a decomposition needing more than five units is refused, naming the cap', () => {
  const refused = planFor(26);
  assert.equal(refused.refused, true);
  assert.deepStrictEqual(refused.tasks, []);
  assert.equal(refused.totalTasks, 0);
  assert.match(`${refused.reason || ''} ${refused.error || ''}`, /cap|split|exceed|too-many|maximum/i);

  const atCap = planFor(25);
  assert.notEqual(atCap.refused, true, 'five units fit the cap');
  assert.equal(unitsOf(atCap).length, 5);
});
}

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_dag_overflow_finish.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// Overflow-unit finish regressions (found live in the 00203 run):
// 00202 overflow tasks carry coveredAcs [] and no orderedStepNumber, so the
// evidence validator rejected every finish (empty acIds invalid, any claimed
// AC outside the empty assignment). Overflow units now carry overflowUnit and
// the finish gate treats them like ordered-step units (empty acIds valid).

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const evidenceValidator = require('../skills/sdw-run/scripts/evidence_validator.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');

function buildOverflowSpec() {
  return [
    '---',
    'slug: overflow-finish-fixture',
    'title: "Overflow finish fixture"',
    'type: feature',
    'status: draft',
    '---',
    '',
    '# Overflow finish fixture',
    '',
    '### Goal',
    '',
    'Exercise overflow assignment.',
    '',
    '### Acceptance Criteria',
    '',
    '- AC1: The system shall keep the widget deterministic.',
    '- AC2: The system shall report the widget summary.',
    '',
    '### Exact files and symbols',
    '',
    '- `GLOSSARY.md`: glossary sync.',
    '- `README.md`: readme sync.',
    '- `FEATURES.md`: features sync.',
    '',
  ].join('\n');
}

test('planner flags the overflow unit with overflowUnit and empty coveredAcs', () => {
  const plan = dagPlanner.generateDagPlan(buildOverflowSpec(), {
    slug: 'overflow-finish-fixture',
    blueprint: { targetFiles: ['skills/sdw-config/scripts/sdw_config.cjs'] },
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true,
    dag: { maxUnits: 4, maxAcsPerUnit: 5, maxFilesPerUnit: 3 },
  });
  assert.notEqual(plan.reason, 'split-required', `expected an overflow task, got refusal: ${plan.reason}`);
  const overflow = (plan.tasks || []).find((task) => task.overflowUnit === true);
  assert.ok(overflow, 'an overflowUnit task must exist');
  assert.deepEqual(overflow.coveredAcs, []);
  assert.ok((overflow.targetFiles || []).length > 0, 'overflow unit carries declared Exact files');
});

test('evidence validator accepts empty acIds for overflow finishes (sentinel orderedStepNumber)', () => {
  const evidence = {
    taskId: 'task-9-impl',
    status: 'success',
    acIds: [],
    filesChanged: ['package.json'],
    tests: [{ name: 'fixture', status: 'passed', command: 'node --check package.json', result: 'exit 0' }],
    summary: 'Overflow unit applied declared Exact files.',
  };
  const overflowResult = evidenceValidator.validateEvidence(evidence, {
    expectedTaskId: 'task-9-impl',
    specAcs: ['AC1'],
    assignedAcIds: [],
    orderedStepNumber: 0,
    projectRoot: REPO_ROOT,
  });
  assert.equal(overflowResult.valid, true, overflowResult.errors.join('; '));

  const plainResult = evidenceValidator.validateEvidence(evidence, {
    expectedTaskId: 'task-9-impl',
    specAcs: ['AC1'],
    assignedAcIds: [],
    projectRoot: REPO_ROOT,
  });
  assert.equal(plainResult.valid, false, 'non-overflow empty acIds must stay fail-closed');
});
}

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_dag_target_files.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// Spec 00069: target-file resolution draws only from paths the specification
// names plus the files it declares new. A known real-file bucket is accepted
// only when every file it names exists, and a specification that promises no
// file is refused instead of dispatching a slice that cannot touch anything.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const specGrilling = require('../skills/sdw-run/scripts/spec_grilling.cjs');
const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');

function buildSpec(slug, options = {}) {
  const criteria = options.criteria || [
    '- AC1: The system shall record the widget target.',
    '- AC2: The system shall report the widget target.'
  ];
  const body = options.body || '';
  return [
    '---',
    `slug: ${slug}`,
    `title: "${slug}"`,
    '---',
    '# Specification',
    '',
    '## Description',
    'Exercises target-file resolution.',
    '',
    '## Acceptance Criteria',
    ...criteria,
    '',
    body
  ].join('\n');
}

function tempRoot() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-dag-'));
}

test('AC1: a pathless specification never synthesizes a target file from its slug', () => {
  const slug = '00999-widget-polish';
  const content = buildSpec(slug);

  const blueprint = specGrilling.generateRefinementBlueprint(content, { slug });
  assert.deepStrictEqual(blueprint.targetFiles, []);

  const plan = dagPlanner.generateDagPlan(content, { slug, blueprint, targetRoot: REPO_ROOT, segregateTests: false });
  assert.equal(plan.refused, undefined);
  assert.equal(plan.totalTasks, 1);
  assert.deepStrictEqual(plan.tasks[0].targetFiles, []);
  assert.equal(fs.existsSync(path.join(REPO_ROOT, `skills/${slug}/scripts/${slug}.cjs`)), false);
});

test('AC2: a fallback bucket file missing from the repository refuses the plan with its path and rule', () => {
  const root = tempRoot();
  const content = buildSpec('00999-sdw-spec-widget-sync');

  const plan = dagPlanner.generateDagPlan(content, { targetRoot: root, segregateTests: false });
  assert.equal(plan.refused, true);
  assert.equal(plan.reason, 'missing-target-file');
  assert.equal(plan.fallbackRule, 'spec');
  assert.ok(plan.missingFiles.includes('skills/sdw-spec/scripts/sdw_spec.cjs'));
  assert.equal(plan.totalTasks, 0);
});

test('AC2 negative: a bucket whose files all exist plans those files', () => {
  const content = buildSpec('00999-sdw-router-widget');
  const plan = dagPlanner.generateDagPlan(content, { targetRoot: REPO_ROOT, segregateTests: false });

  assert.ok(!plan.refused);
  assert.ok(Array.isArray(plan.tasks[0].targetFiles));
  assert.ok(plan.tasks[0].targetFiles.includes('skills/sdw-router/SKILL.md'));
});

test('AC3: a declared new file under a New files note is planned without existing', () => {
  const declared = 'skills/widget/scripts/widget.cjs';
  const content = buildSpec('00999-widget-tool', {
    body: ['## New files', `- \`${declared}\``, ''].join('\n')
  });

  const blueprint = specGrilling.generateRefinementBlueprint(content, { slug: '00999-widget-tool' });
  assert.deepStrictEqual(blueprint.targetFiles, [declared]);

  const plan = dagPlanner.generateDagPlan(content, { slug: '00999-widget-tool', blueprint, targetRoot: REPO_ROOT, segregateTests: false });
  assert.ok(!plan.refused);
  assert.ok(plan.tasks[0].targetFiles.includes(declared));
  assert.equal(fs.existsSync(path.join(REPO_ROOT, declared)), false);
});

test('AC5: a specification with real backticked paths plans those files', () => {
  const named = 'skills/sdw-doctor/scripts/sdw_doctor.cjs';
  const content = buildSpec('00999-doctor-widget', {
    body: ['## Notes', `- Implementation surfaces: \`${named}\``, ''].join('\n')
  });

  const plan = dagPlanner.generateDagPlan(content, { slug: '00999-doctor-widget', targetRoot: REPO_ROOT, segregateTests: false });
  assert.ok(!plan.refused);
  assert.ok(plan.tasks[0].targetFiles.includes(named));
});

test('AC6: an empty blueprint with no named path and no declaration plans no file fence', () => {
  const content = buildSpec('00999-widget-plain');
  const plan = dagPlanner.generateDagPlan(content, {
    slug: '00999-widget-plain',
    blueprint: { targetFiles: [] },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });

  assert.equal(plan.refused, undefined);
  assert.equal(plan.totalTasks, 1);
  assert.deepStrictEqual(plan.tasks[0].targetFiles, []);
});
}

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_dag_exact_files_coverage.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// Spec 00202 (issue 327): dag_planner target extraction must reject prose and
// inline code fragments, declared Exact files must be covered by a task write
// set (with a dedicated overflow task before any split-required refusal), and
// `dag preview --spec` on 00199/00200-shaped fixtures must keep the required
// files in their matching task write sets with zero uncovered Exact files.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const SDW_RUN = path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs');
const VALID_PATH = /^[^\s()'"]+$/;
const CODE_EXPRESSION = "console.log(JSON.stringify(require('./skills/sdw-run/scripts/harness_adapters.cjs').diagnoseHarness(process.env";

function buildSpec({ slug, criteria, orderedSteps = [], exactFiles = [], body = [] }) {
  const lines = [
    '---',
    `slug: ${slug}`,
    `title: "${slug}"`,
    '---',
    '# Specification',
    '',
    '### Acceptance Criteria',
    ...criteria,
    ''
  ];
  if (orderedSteps.length > 0) {
    lines.push('### Ordered steps', ...orderedSteps, '');
  }
  if (exactFiles.length > 0) {
    lines.push(
      '### Exact files and symbols',
      ...exactFiles.map((file) => `- \`${file}\`: fixture symbol`),
      ''
    );
  }
  lines.push(...body);
  return lines.join('\n');
}

function allWriteSets(plan) {
  return (plan.tasks || []).flatMap((task) => task.targetFiles || []);
}

function assertValidWriteSets(plan) {
  for (const file of allWriteSets(plan)) {
    assert.ok(
      VALID_PATH.test(file),
      `task write set must not contain parentheses, quotes, or whitespace: ${JSON.stringify(file)}`
    );
    assert.ok(!/console\.log|diagnoseHarness\(|require\(/.test(file), `code expression leaked into write set: ${file}`);
  }
}

function assertCoverageAssigned(plan) {
  assert.deepEqual(plan.exactFileCoverage.uncovered, [], 'no declared Exact file may remain uncovered');
  for (const entry of plan.exactFileCoverage.entries || []) {
    assert.equal(entry.status, 'assigned', `${entry.path} must be assigned`);
    assert.ok(Array.isArray(entry.tasks) && entry.tasks.length > 0, `${entry.path} must name its assigning task`);
    for (const taskId of entry.tasks) {
      const task = (plan.tasks || []).find((candidate) => candidate.id === taskId);
      assert.ok(task, `assigning task ${taskId} exists`);
      assert.ok((task.targetFiles || []).includes(entry.path), `${taskId} carries ${entry.path}`);
    }
  }
}

function runPreview(specContent, slug) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00202-dag-preview-'));
  const specPath = path.join(dir, `${slug}.md`);
  fs.writeFileSync(specPath, specContent);
  try {
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const result = spawnSync(
      process.execPath,
      [SDW_RUN, 'dag', 'preview', '--spec', specPath, '--root', REPO_ROOT, '--json'],
      { encoding: 'utf8', env, maxBuffer: 10 * 1024 * 1024 }
    );
    assert.equal(result.status, 0, `dag preview exited ${result.status}: ${result.stderr}${result.stdout}`);
    return JSON.parse(result.stdout);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// ------------------------------------------------------------------ AC1 ---

test('AC1: inline code expressions and invalid path tokens never enter task write sets', () => {
  const slug = '00999-dag-extract-sanitize';
  const content = buildSpec({
    slug,
    criteria: [
      `- AC1: The system shall diagnose \`skills/sdw-run/scripts/harness_adapters.cjs\` using \`${CODE_EXPRESSION})\` output.`
    ],
    body: [
      '### Architectural Design',
      '',
      `The diagnostic probe \`${CODE_EXPRESSION}\` must stay out of write sets.`,
      '',
      "Invalid path tokens `skills/sdw-config/scripts/(paren).cjs`, `skills/sdw-config/scripts/'quoted'.cjs`, `skills/sdw-config/scripts/it's-config.cjs`, and `skills/sdw-config/scripts/with space.cjs` are prose only.",
      ''
    ]
  });

  const plan = dagPlanner.generateDagPlan(content, {
    slug,
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true
  });

  assert.notEqual(plan.refused, true, `valid declared path must keep the plan runnable: ${plan.error || ''}`);
  const files = allWriteSets(plan);
  assert.ok(
    files.includes('skills/sdw-run/scripts/harness_adapters.cjs'),
    'valid declared project path stays in the write set'
  );
  assertValidWriteSets(plan);
});

test('AC1: ordered-step extraction rejects inline code expressions from its write set', () => {
  const slug = '00999-dag-ordered-sanitize';
  const content = buildSpec({
    slug,
    criteria: ['- AC1: The system shall keep the widget deterministic.'],
    orderedSteps: [
      `1. **Sanitize the probe.** Edit \`skills/sdw-run/scripts/harness_adapters.cjs\` and remove the probe \`${CODE_EXPRESSION})\`. Done when: only valid project paths remain.`
    ]
  });

  const plan = dagPlanner.generateDagPlan(content, {
    slug,
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true
  });

  assert.notEqual(plan.refused, true, `valid ordered-step deliverable must plan: ${plan.error || ''}`);
  assert.ok(
    allWriteSets(plan).includes('skills/sdw-run/scripts/harness_adapters.cjs'),
    'valid ordered-step path stays in the write set'
  );
  assertValidWriteSets(plan);
});

// ------------------------------------------------------------------ AC2 ---

test('AC2: declared Exact files not in any task are assigned to an overflow task within dag.maxUnits', () => {
  const slug = '00999-dag-exact-overflow';
  const declared = ['GLOSSARY.md', 'README.md', 'FEATURES.md'];
  const content = buildSpec({
    slug,
    criteria: [
      '- AC1: The system shall keep the widget deterministic.',
      '- AC2: The system shall report the widget summary.'
    ],
    exactFiles: declared
  });

  const plan = dagPlanner.generateDagPlan(content, {
    slug,
    blueprint: { targetFiles: ['skills/sdw-config/scripts/sdw_config.cjs'] },
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true,
    dag: { maxUnits: 4, maxAcsPerUnit: 5, maxFilesPerUnit: 3 }
  });

  assert.notEqual(plan.refused, true, `declared Exact files must be covered, not refused: ${plan.error || ''}`);
  assertCoverageAssigned(plan);
  assert.deepEqual(plan.exactFileCoverage.exactFiles, declared, 'coverage preserves declaration order');
  const files = allWriteSets(plan);
  for (const file of declared) {
    assert.ok(files.includes(file), `${file} must land in a task write set`);
  }
  const overflow = (plan.tasks || []).find((task) =>
    declared.every((file) => (task.targetFiles || []).includes(file))
  );
  assert.ok(overflow, 'leftover declared files land together in a dedicated overflow task');
  assert.deepEqual(
    overflow.targetFiles.filter((file) => declared.includes(file)),
    declared,
    'overflow assignment is deterministic in declared order'
  );
  assert.ok((plan.tasks || []).length >= 2, 'overflow gets a dedicated task');
  assert.ok((plan.tasks || []).length <= 4, 'overflow task stays within dag.maxUnits');
  assert.equal(plan.error, undefined, 'coverage within the cap is not a split-required refusal');
});

test('AC2: split-required is reported only when coverage still exceeds dag.maxUnits after overflow', () => {
  const slug = '00999-dag-exact-overcap';
  const content = buildSpec({
    slug,
    criteria: [
      '- AC1: The system shall keep the widget deterministic.',
      '- AC2: The system shall report the widget summary.'
    ],
    exactFiles: ['GLOSSARY.md', 'README.md', 'FEATURES.md']
  });

  const plan = dagPlanner.generateDagPlan(content, {
    slug,
    blueprint: { targetFiles: ['skills/sdw-config/scripts/sdw_config.cjs'] },
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true,
    dag: { maxUnits: 1, maxAcsPerUnit: 5, maxFilesPerUnit: 3 }
  });

  assert.equal(plan.refused, true, 'declared files past the unit cap refuse the plan');
  assert.match(String(plan.error || ''), /^split-required\b/, 'the refusal reports split-required');
  assert.notEqual(plan.reason, 'exact-files-uncovered', 'assignable declared paths are not reported as uncovered');
  assert.deepEqual(plan.tasks, []);
});

// ------------------------------------------------------------------ AC3 ---

function build199ShapedFixture() {
  return buildSpec({
    slug: '00999-00199-shaped-dag-preview',
    criteria: [
      '- AC1: When the environment carries `ANTIGRAVITY_CONVERSATION_ID`, the system shall classify the `antigravity` match as session evidence in `isSessionEvidence()`.',
      '- AC2: When both session markers are present, the system shall detect `antigravity` ahead of `opencode`.',
      '- AC3: When only the filesystem marker is present, the system shall detect `opencode` ahead of `antigravity`.',
      '- AC4: When the resolved effort is `default`, the system shall omit `--effort`.',
      '- AC5: When a valid effort is configured, the system shall emit `--effort <value>`.',
      '- AC6: When `formatDispatch()` targets `antigravity` for `skills/sdw-run/scripts/harness_adapters.cjs`, the system shall omit `--effort` for suffixed model IDs.',
      '- AC7: When `formatDispatch()` targets `antigravity`, the system shall include `--disable-slash-commands`.',
      '- AC8: When `formatDispatch()` targets `antigravity`, the system shall map read-only roles to `--mode plan`.',
      '- AC9: When `formatDispatch()` targets `antigravity`, the system shall map writer roles to `--mode accept-edits`.',
      '- AC10: Where a positive timeout is passed, the system shall emit `--print-timeout`.',
      '- AC11: When catalog sources are absent, the system shall query `agy models` in `skills/sdw-config/scripts/sdw_config.cjs`.',
      '- AC12: While `--models` is supplied, the system shall preserve catalog precedence in `skills/sdw-config/scripts/sdw_config.cjs`.',
      '- AC13: The system shall preserve existing dispatch command shapes for non-Antigravity adapters.',
      '- AC14: The system shall document Profiles A, B, and C in `skills/sdw-config/references/llm_config_migration.md`.',
      '- AC15: The system shall document the updated dispatch contract in `skills/sdw-run/references/orchestrator_protocol.md`.'
    ],
    orderedSteps: [
      '1. **Recognize session markers.** In `skills/sdw-run/scripts/harness_adapters.cjs`, extend `isSessionEvidence()`. Done when: markers classify correctly.',
      '2. **Harden command emission.** In `skills/sdw-run/scripts/harness_adapters.cjs`, update `formatDispatch()`. Done when: flags are valid.',
      '3. **Add catalog fallback.** In `skills/sdw-config/scripts/sdw_config.cjs`, update `resolveModelCatalog()`. Done when: fallback works.',
      '4. **Document profiles.** Update `skills/sdw-config/references/llm_config_migration.md`, `skills/sdw-run/references/orchestrator_protocol.md`, and `FEATURES.md`. Done when: docs match behavior.',
      '5. **Run verification.** Execute `npm test`. Done when: checks pass.'
    ],
    exactFiles: [
      'skills/sdw-run/scripts/harness_adapters.cjs',
      'skills/sdw-config/scripts/sdw_config.cjs',
      'skills/sdw-config/references/llm_config_migration.md',
      'skills/sdw-run/references/orchestrator_protocol.md',
      'FEATURES.md',
      'tests/sdw_harness_adapters.test.cjs',
      'tests/sdw_config_models.test.cjs'
    ],
    body: [
      '### Architectural Design',
      '',
      `The diagnostic probe \`node -e "${CODE_EXPRESSION}, null, 2))"\` must not become a target file.`,
      ''
    ]
  });
}

function build200ShapedFixture() {
  return buildSpec({
    slug: '00999-00200-shaped-dag-preview',
    criteria: [
      '- AC1: The system shall define `activeProfile` with default `"default"` in `.sdw/config.schema.json`.',
      '- AC2: The system shall define `profiles` in `skills/sdw-config/scripts/sdw_config.cjs` and both schema copies.',
      '- AC3: While the `default` profile is active, the system shall set all 9 roles to `"current"`.',
      '- AC4: While the `opencode` profile is active, the system shall resolve the opencode role models.',
      '- AC5: While the `antigravity` profile is active, the system shall resolve the antigravity role models.',
      '- AC6: When `sdw-config init` or `sdw-config sync` runs, the system shall materialize the profiles.',
      '- AC7: When `activeProfile` selects a profile, the system shall resolve its role model and effort.',
      '- AC8: When `llmConfig.<role>` sets a non-current model, the system shall prefer the override.',
      '- AC9: If `activeProfile` is unknown, then the system shall fail validation naming `activeProfile`.',
      '- AC10: If a profile has an invalid role or effort, then the system shall fail validation naming the profile entry.',
      '- AC11: When `sdw-config check` validates models, the system shall validate the active profile only.',
      '- AC12: When `activeProfile` changes mid-run, the system shall apply it on the next dispatch.',
      '- AC13: The system shall update `.sdw/config.json` with the profile entries.',
      '- AC14: The system shall synchronize `sdw-config` docs, `GLOSSARY.md`, `README.md`, `FEATURES.md`, and `docs/index.html` with the `activeProfile` and `profiles` contract.',
      '- AC15: The system shall pass the rules audit and `npm test`.'
    ],
    orderedSteps: [
      '1. **Extend config resolution.** In `skills/sdw-config/scripts/llm_config.cjs`, add profile resolution. Done when: resolution tests pass.',
      '2. **Update schema and validation.** In `skills/sdw-config/scripts/sdw_config.cjs`, update schemas and validation. Done when: init/sync round-trip passes.',
      '3. **Refresh dispatch config.** In `skills/sdw-run/scripts/sdw_run.cjs`, refresh per dispatch. Done when: mid-session edit applies.',
      '4. **Update config and docs.** Update `.sdw/config.json`, `skills/sdw-config/SKILL.md`, and `skills/sdw-config/references/config_spec.md`. Done when: config validates.',
      '5. **Synchronize root documentation and site.** Update `GLOSSARY.md`, `README.md`, `FEATURES.md`, and `docs/index.html`. Done when: site tests pass.',
      '6. **Author dedicated tests.** Create `tests/sdw_llm_profiles.test.cjs`. Done when: tests pass.'
    ],
    exactFiles: [
      'skills/sdw-config/scripts/llm_config.cjs',
      'skills/sdw-config/scripts/sdw_config.cjs',
      'skills/sdw-config/references/config.schema.json',
      '.sdw/config.schema.json',
      '.sdw/config.json',
      'skills/sdw-run/scripts/sdw_run.cjs',
      'skills/sdw-config/SKILL.md',
      'skills/sdw-config/references/config_spec.md',
      'skills/sdw-config/references/llm_config_migration.md',
      'GLOSSARY.md',
      'README.md',
      'FEATURES.md',
      'docs/index.html',
      'tests/sdw_llm_profiles.test.cjs'
    ]
  });
}

test('AC3: dag preview keeps 00199-shaped write sets valid and covered', () => {
  const plan = runPreview(build199ShapedFixture(), '00999-00199-shaped-dag-preview');

  assert.ok(!plan.refused, `00199-shaped preview must plan without refusal: ${plan.error || ''}`);
  assertCoverageAssigned(plan);
  assertValidWriteSets(plan);

  const implTasks = (plan.tasks || []).filter((task) => task.role !== 'test_author');
  const files = allWriteSets(plan);
  for (const required of [
    'skills/sdw-run/scripts/harness_adapters.cjs',
    'skills/sdw-config/scripts/sdw_config.cjs',
    'FEATURES.md'
  ]) {
    assert.ok(files.includes(required), `${required} must stay in a task write set`);
  }

  const ac6Tasks = implTasks.filter((task) => (task.coveredAcs || []).includes('AC6'));
  assert.ok(ac6Tasks.length > 0, 'plan carries the task covering AC6');
  assert.ok(
    ac6Tasks.some((task) => (task.targetFiles || []).includes('skills/sdw-run/scripts/harness_adapters.cjs')),
    'harness_adapters.cjs stays in its matching AC6 task write set'
  );

  const ac11Tasks = implTasks.filter((task) => (task.coveredAcs || []).includes('AC11'));
  assert.ok(ac11Tasks.length > 0, 'plan carries the task covering AC11');
  assert.ok(
    ac11Tasks.some((task) => (task.targetFiles || []).includes('skills/sdw-config/scripts/sdw_config.cjs')),
    'sdw_config.cjs stays in its matching AC11 task write set'
  );
});

test('AC3: dag preview keeps 00200-shaped Exact files covered in their matching task write sets', () => {
  const plan = runPreview(build200ShapedFixture(), '00999-00200-shaped-dag-preview');

  assert.ok(!plan.refused, `00200-shaped preview must plan without refusal: ${plan.error || ''}`);
  assertCoverageAssigned(plan);
  assertValidWriteSets(plan);

  const implTasks = (plan.tasks || []).filter((task) => task.role !== 'test_author');
  const files = allWriteSets(plan);
  for (const required of [
    'skills/sdw-config/scripts/sdw_config.cjs',
    'GLOSSARY.md',
    'README.md',
    'FEATURES.md'
  ]) {
    assert.ok(files.includes(required), `${required} must stay in a task write set`);
  }

  const ac14Tasks = implTasks.filter((task) => (task.coveredAcs || []).includes('AC14'));
  assert.ok(ac14Tasks.length > 0, 'plan carries the task covering AC14');
  for (const doc of ['GLOSSARY.md', 'README.md', 'FEATURES.md']) {
    assert.ok(
      ac14Tasks.some((task) => (task.targetFiles || []).includes(doc)),
      `${doc} stays in its matching AC14 task write set`
    );
  }

  const ac2Tasks = implTasks.filter((task) => (task.coveredAcs || []).includes('AC2'));
  assert.ok(ac2Tasks.length > 0, 'plan carries the task covering AC2');
  assert.ok(
    ac2Tasks.some((task) => (task.targetFiles || []).includes('skills/sdw-config/scripts/sdw_config.cjs')),
    'sdw_config.cjs stays in its matching AC2 task write set'
  );
});

// ------------------------------------------------------------------ AC4 ---

function buildInlineExactSpec({ slug, criteria, inlineExactFiles }) {
  return [
    '---',
    `slug: ${slug}`,
    `title: "${slug}"`,
    '---',
    '# Specification',
    '',
    '### Acceptance Criteria',
    ...criteria,
    '',
    `Exact files and symbols: ${inlineExactFiles.map((file) => `\`${file}\``).join(', ')}.`,
    ''
  ].join('\n');
}

test('AC4: an unassignable inline-declared Exact file refuses exact-files-uncovered naming the path', async (t) => {
  const slug = '00999-ac4-inline-uncovered';
  const target = 'skills/sdw-config/scripts/sdw_config.cjs';
  const uncovered = '.sdw/config.json';
  const content = buildInlineExactSpec({
    slug,
    criteria: [`- AC1: The system shall update \`${target}\`.`],
    inlineExactFiles: [target, uncovered]
  });

  const plan = dagPlanner.generateDagPlan(content, {
    slug,
    blueprint: { targetFiles: [target] },
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true
  });

  assert.equal(plan.refused, true, 'an unassigned, unwaived Exact path refuses the plan');
  assert.equal(plan.reason, 'exact-files-uncovered', 'the refusal preserves the 00169 coverage reason');
  assert.equal(plan.error, `Exact files in no task write set: ${uncovered}`, 'the refusal names the Exact path');
  assert.deepEqual(plan.missingExactFiles, [uncovered], 'missingExactFiles pins the uncovered path');
  assert.deepEqual(plan.exactFileCoverage.uncovered, [uncovered], 'coverage records the uncovered path');
  assert.deepEqual(plan.tasks, [], 'no task is dispatched from a refused coverage plan');
  assert.equal(
    plan.declaration,
    'assign each Exact path to a task write set or split the specification',
    'the refusal keeps the 00169 assign-or-split declaration'
  );

  const undiscovered = plan.exactFileCoverage.entries.find((entry) => entry.path === uncovered);
  assert.ok(undiscovered, 'coverage table carries a row for the uncovered path');
  assert.equal(undiscovered.status, 'uncovered', 'the row status is uncovered');
  assert.deepEqual(undiscovered.tasks, [], 'the uncovered path names no assigning task');
  assert.equal('waiverReason' in undiscovered, false, 'no waiver applies to the refused path');
  assert.equal('advisories' in plan.exactFileCoverage, false, 'no advisory replaces the fail-closed refusal');

  await t.test('00576 INV2 (AC2/AC7): extractSpecReferencedTargetFiles continues excluding exactSet', () => {
    const exactFiles = dagPlanner.extractExactFiles(content, { targetRoot: REPO_ROOT });
    assert.ok(exactFiles.includes(target), 'extractExactFiles includes declared target');
    assert.ok(exactFiles.includes(uncovered), 'extractExactFiles includes declared uncovered path');
    const referenced = dagPlanner.extractSpecReferencedTargetFiles(content, REPO_ROOT);
    assert.ok(!referenced.includes(target), 'extractSpecReferencedTargetFiles excludes exactSet target');
    assert.ok(!referenced.includes(uncovered), 'extractSpecReferencedTargetFiles excludes exactSet uncovered path');
  });
});

test('AC4: section-declared own-spec and state Exact paths stay unassignable and refuse exact-files-uncovered', () => {
  const slug = '00999-ac4-own-spec';
  const target = 'skills/sdw-config/scripts/sdw_config.cjs';
  const ownSpec = `.sdw/specs/${slug}.md`;
  const statePath = '.sdw/state/00999-ac4-own-spec.state.json';
  const content = buildSpec({
    slug,
    criteria: [`- AC1: The system shall update \`${target}\`.`],
    exactFiles: [target, ownSpec, statePath]
  });

  const plan = dagPlanner.generateDagPlan(content, {
    slug,
    blueprint: { targetFiles: [target] },
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true
  });

  assert.equal(plan.refused, true, 'genuinely unassignable paths cannot be covered by an overflow task');
  assert.equal(plan.reason, 'exact-files-uncovered', 'the refusal reports exact-files-uncovered');
  assert.deepEqual(plan.missingExactFiles, [ownSpec, statePath], 'the refusal names both unassignable paths in order');
  assert.equal(
    plan.error,
    `Exact files in no task write set: ${ownSpec}, ${statePath}`,
    'the refusal message pins both paths'
  );
  assert.deepEqual(plan.exactFileCoverage.uncovered, [ownSpec, statePath], 'coverage records both uncovered paths');
  assert.deepEqual(plan.tasks, [], 'no task is dispatched when an unassignable Exact path remains');

  const targetEntry = plan.exactFileCoverage.entries.find((entry) => entry.path === target);
  assert.ok(targetEntry, 'the assignable declared path still has a coverage row');
  assert.equal(targetEntry.status, 'assigned', 'the assignable path is assigned');
  assert.ok(targetEntry.tasks.length > 0, 'the assignable path names its task');
  for (const uncoveredPath of [ownSpec, statePath]) {
    const entry = plan.exactFileCoverage.entries.find((candidate) => candidate.path === uncoveredPath);
    assert.ok(entry, `coverage row exists for ${uncoveredPath}`);
    assert.equal(entry.status, 'uncovered', `${uncoveredPath} is uncovered`);
    assert.equal('waiverReason' in entry, false, `${uncoveredPath} carries no waiver`);
  }
});

// ------------------------------------------------------------------ AC5 ---

function ac5Content({ slug, withDeclarations = false }) {
  const target = 'skills/sdw-config/scripts/sdw_config.cjs';
  if (withDeclarations) {
    return buildSpec({
      slug,
      criteria: [`- AC1: The system shall update \`${target}\`.`],
      exactFiles: [target, 'AGENTS.md'],
      body: [
        '## Notes',
        '',
        'Prose-only mentions of `README.md` and `skills/sdw-spec/scripts/validate_spec.cjs` stay out of write sets.',
        ''
      ]
    });
  }
  return buildSpec({
    slug,
    criteria: [`- AC1: The system shall update \`${target}\`.`],
    body: [
      '## Architectural Design',
      '',
      `The diagnostic probe \`${CODE_EXPRESSION})\` is prose only.`,
      'Historical prose mentions `AGENTS.md`, `README.md`, and `skills/sdw-retro/scripts/find_session_transcript.cjs`.',
      '',
      '### Validation commands',
      '',
      '- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`',
      ''
    ]
  });
}

test('AC5: prose-only and validation-only mentions never enter any task write set', () => {
  const slug = '00999-ac5-prose-exclusion';
  const target = 'skills/sdw-config/scripts/sdw_config.cjs';
  const forbidden = [
    'AGENTS.md',
    'README.md',
    'skills/sdw-retro/scripts/find_session_transcript.cjs',
    'skills/sdw-rules/scripts/sdw_rules.cjs'
  ];
  const content = ac5Content({ slug });

  const plan = dagPlanner.generateDagPlan(content, {
    slug,
    blueprint: { targetFiles: [target] },
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true
  });

  assert.notEqual(plan.refused, true, `declared target must keep the plan runnable: ${plan.error || ''}`);
  const files = allWriteSets(plan);
  assert.ok(files.includes(target), 'the AC-declared path stays in a write set');
  for (const pathEntry of forbidden) {
    assert.ok(!files.includes(pathEntry), `prose/validation-only path must stay out of write sets: ${pathEntry}`);
  }
  assertValidWriteSets(plan);
});

test('AC5: dag preview excludes prose-only and validation-only mentions from write sets', () => {
  const slug = '00999-ac5-preview-exclusion';
  const target = 'skills/sdw-config/scripts/sdw_config.cjs';
  const forbidden = [
    'AGENTS.md',
    'README.md',
    'skills/sdw-retro/scripts/find_session_transcript.cjs',
    'skills/sdw-rules/scripts/sdw_rules.cjs'
  ];
  const plan = runPreview(ac5Content({ slug }), slug);

  assert.ok(!plan.refused, `preview must plan the prose-only fixture: ${plan.error || ''}`);
  const files = allWriteSets(plan);
  assert.ok(files.includes(target), 'the AC-declared path stays in the preview write sets');
  for (const pathEntry of forbidden) {
    assert.ok(!files.includes(pathEntry), `preview write sets must exclude prose/validation-only path: ${pathEntry}`);
  }
  assertValidWriteSets(plan);
});

test('AC5: a path declared under Exact files stays in its covering task while prose-only paths stay out', () => {
  const slug = '00999-ac5-declared-exact';
  const target = 'skills/sdw-config/scripts/sdw_config.cjs';
  const content = ac5Content({ slug, withDeclarations: true });

  const plan = dagPlanner.generateDagPlan(content, {
    slug,
    blueprint: { targetFiles: [target] },
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true
  });

  assert.notEqual(plan.refused, true, `declared Exact paths must plan: ${plan.error || ''}`);
  const files = allWriteSets(plan);
  assert.ok(files.includes('AGENTS.md'), 'declared AGENTS.md lands in a covering task write set');
  assert.ok(!files.includes('README.md'), 'prose-only README.md stays out');
  assert.ok(!files.includes('skills/sdw-spec/scripts/validate_spec.cjs'), 'prose-only validate_spec.cjs stays out');
  assertValidWriteSets(plan);

  const entry = plan.exactFileCoverage.entries.find((candidate) => candidate.path === 'AGENTS.md');
  assert.ok(entry, 'AGENTS.md has an Exact-files coverage row');
  assert.equal(entry.status, 'assigned', 'declared AGENTS.md is assigned');
  assert.ok(Array.isArray(entry.tasks) && entry.tasks.length > 0, 'AGENTS.md names its assigning task');
  for (const taskId of entry.tasks) {
    const task = plan.tasks.find((candidate) => candidate.id === taskId);
    assert.ok(task, `assigning task ${taskId} exists`);
    assert.ok((task.targetFiles || []).includes('AGENTS.md'), `${taskId} carries AGENTS.md`);
  }
});

test('AC5: a path declared in an ordered step stays in its ordered-step task while prose-only paths stay out', () => {
  const slug = '00999-ac5-declared-ordered';
  const target = 'skills/sdw-config/scripts/sdw_config.cjs';
  const content = buildSpec({
    slug,
    criteria: [`- AC1: The system shall update \`${target}\`.`],
    orderedSteps: [
      '1. **Document the contract.** Update `AGENTS.md` with the widget contract. Done when: docs match the contract.'
    ],
    body: ['## Notes', '', 'Prose-only mention of `README.md` stays out of write sets.', '']
  });

  const plan = dagPlanner.generateDagPlan(content, {
    slug,
    blueprint: { targetFiles: [target] },
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true
  });

  assert.notEqual(plan.refused, true, `ordered-step deliverable must plan: ${plan.error || ''}`);
  const files = allWriteSets(plan);
  assert.ok(files.includes('AGENTS.md'), 'ordered-step AGENTS.md lands in its task write set');
  assert.ok(!files.includes('README.md'), 'prose-only README.md stays out');
  assertValidWriteSets(plan);

  const orderedTask = (plan.tasks || []).find((task) => task.orderedStepNumber === 1);
  assert.ok(orderedTask, 'the ordered-step task exists');
  assert.ok((orderedTask.targetFiles || []).includes('AGENTS.md'), 'the ordered-step task owns AGENTS.md');
});

// ------------------------------------------------------------------ AC6 ---

test('AC6: planner defaults stay exactly maxUnits 5, maxAcsPerUnit 5, and maxFilesPerUnit 3', () => {
  assert.deepEqual(
    dagPlanner.DEFAULT_DAG_THRESHOLDS,
    { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 },
    'DEFAULT_DAG_THRESHOLDS pins the unmodified default caps'
  );
  assert.deepEqual(
    dagPlanner.resolveDagThresholds({}),
    { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 },
    'absent dag config resolves to the exact default caps'
  );
  assert.deepEqual(
    dagPlanner.resolveDagThresholds({ dag: {} }),
    { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 },
    'an empty dag object preserves every default cap'
  );
});

test('AC6: the 00200-shaped fixture plans at unmodified default caps without raising them', () => {
  const slug = '00999-00200-shaped-dag-preview';
  const before = { ...dagPlanner.DEFAULT_DAG_THRESHOLDS };
  const plan = dagPlanner.generateDagPlan(build200ShapedFixture(), {
    slug,
    targetRoot: REPO_ROOT,
    segregateTests: false,
    quiet: true
  });

  assert.notEqual(plan.refused, true, `00200-shaped fixture must plan at defaults: ${plan.error || ''}`);
  assertCoverageAssigned(plan);
  assert.ok(
    (plan.tasks || []).length <= dagPlanner.DEFAULT_DAG_THRESHOLDS.maxUnits,
    'the default plan stays within the default maxUnits cap'
  );
  assert.deepEqual(
    dagPlanner.DEFAULT_DAG_THRESHOLDS,
    before,
    'planning never mutates the default cap values'
  );
  assert.deepEqual(before, { maxUnits: 5, maxAcsPerUnit: 5, maxFilesPerUnit: 3 }, 'default caps are pinned');
});
}

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_dag_ordered_steps.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// Spec 00176 (issue 266): Step 3 DAG planning must account for ordered-step
// deliverables. An ordered step that names concrete files no acceptance
// criterion mentions still gets a task unit that owns those files and the
// step text. A deliverable that cannot be assigned to any task write set fails
// Step 3 with an `unmapped-ordered-step` refusal naming the step and the
// deliverable, instead of being silently dropped until judge or review.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const implementationRunnerForRiskPrompts = require('../skills/sdw-run/scripts/implementation_runner.cjs');
const specGrilling = require('../skills/sdw-run/scripts/spec_grilling.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const { installJudgeEnv } = require('./fixtures/judge_env.cjs');

installJudgeEnv();

const REPO_ROOT = path.resolve(__dirname, '..');
const SPEC_00175 = path.join(
  REPO_ROOT,
  '.sdw/specs/00175-us-265-feat-sdw-ship-pr-include-a-spec.md'
);

function buildSpec(criteria, orderedSteps, options = {}) {
  return [
    '---',
    `slug: ${options.slug || '00999-ordered-step-widget'}`,
    'title: "ordered-step widget"',
    '---',
    '# Specification',
    '',
    '## Description',
    'Exercises ordered-step DAG mapping.',
    '',
    '### Ordered steps',
    '',
    ...orderedSteps,
    '',
    '## Acceptance Criteria',
    ...criteria,
    ''
  ].join('\n');
}

function planFor(content, options = {}) {
  return dagPlanner.generateDagPlan(content, {
    slug: '00999-ordered-step-widget',
    targetRoot: REPO_ROOT,
    segregateTests: false,
    ...options
  });
}

function taskOwning(plan, files) {
  return plan.tasks.find((task) => files.every((file) => (task.targetFiles || []).includes(file)));
}

function serialized(value) {
  return JSON.stringify(value, (key, item) => (item === undefined ? null : item));
}

// AC1: an ordered-step documentation deliverable that no AC names must reach a
// task write set before Step 4 dispatch. The blueprint names only the
// production file, so the docs can reach the plan only through ordered-step
// mapping.
test('AC1: an uncovered ordered-step documentation deliverable gets a task unit owning its files', () => {
  const content = buildSpec(
    [
      '- AC1: The system shall add `fetchWidget` in `skills/widget/scripts/widget.cjs`.',
      '- AC2: The system shall keep the widget counter stable.'
    ],
    [
      '1. **Wire the helper.** Extend `skills/widget/scripts/widget.cjs` with `fetchWidget`.',
      '   Done when: the helper is callable.',
      '2. **Document the helper.** Update `docs/index.html` and',
      '   `skills/sdw-batch/references/batch_protocol.md` to describe the widget reference page;',
      '   regenerate the site.',
      '   Done when: the generated site reflects the helper.'
    ]
  );

  const plan = planFor(content, {
    blueprint: { targetFiles: ['skills/widget/scripts/widget.cjs'] }
  });

  assert.notEqual(plan.refused, true, 'plan is not refused');
  const docTask = taskOwning(plan, ['docs/index.html', 'skills/sdw-batch/references/batch_protocol.md']);
  assert.ok(docTask, 'a task unit owns both ordered-step documentation files');
});

// AC1: assigning the files alone is not enough; the ordered-step deliverable
// text must travel in the task brief so Step 4 knows what to deliver.
test('AC1: the task brief carries the ordered-step deliverable text', () => {
  const content = buildSpec(
    [
      '- AC1: The system shall add `fetchWidget` in `skills/widget/scripts/widget.cjs`.',
      '- AC2: The system shall keep the widget counter stable.'
    ],
    [
      '1. **Wire the helper.** Extend `skills/widget/scripts/widget.cjs` with `fetchWidget`.',
      '   Done when: the helper is callable.',
      '2. **Document the helper.** Update `docs/index.html` and',
      '   `skills/sdw-batch/references/batch_protocol.md` to describe the widget reference page;',
      '   regenerate the site.',
      '   Done when: the generated site reflects the helper.'
    ]
  );

  const plan = planFor(content, {
    blueprint: { targetFiles: ['skills/widget/scripts/widget.cjs'] }
  });

  assert.notEqual(plan.refused, true, 'plan is not refused');
  const docTask = taskOwning(plan, ['docs/index.html', 'skills/sdw-batch/references/batch_protocol.md']);
  assert.ok(docTask, 'a task unit owns the ordered-step documentation files');
  assert.match(
    serialized(docTask),
    /widget reference page/,
    'the ordered-step deliverable text is carried in the task brief'
  );
});

// AC1 regression (judge repro): the real Step 2 blueprint scans the whole
// specification, so docs/index.html is already in task-1's write set. That
// scan must not count as AC coverage: the step still gets its own unit
// carrying the deliverable text, and coverage maps step 2 to that unit.
test('AC1 regression: a whole-spec blueprint scan does not make an ordered step AC-covered', () => {
  const content = buildSpec(
    [
      '- AC1: The system shall add `fetchWidget` in `src/widget.cjs`.',
      '- AC2: The system shall keep the widget counter stable.'
    ],
    [
      '1. **Wire the helper.** Extend `src/widget.cjs` with `fetchWidget`.',
      '   Done when: the helper is callable.',
      '2. **Document the helper.** Update `docs/index.html` to describe the widget reference page.',
      '   Done when: the generated site reflects the helper.'
    ]
  );

  const blueprint = specGrilling.generateRefinementBlueprint(content);
  assert.ok(blueprint.targetFiles.includes('docs/index.html'), 'the Step 2 whole-spec scan already swept the step file in');
  const plan = planFor(content, { blueprint });

  assert.notEqual(plan.refused, true, 'plan is not refused');
  const docTask = plan.tasks.find((task) => task.orderedStepNumber === 2);
  assert.ok(docTask, 'the uncovered ordered step gets its own task unit despite the blueprint scan');
  assert.ok(docTask.targetFiles.includes('docs/index.html'), 'the ordered unit owns the step file');
  assert.match(serialized(docTask), /widget reference page/, 'the ordered unit brief carries the deliverable text');
  const coverage = coverageWithSteps(plan, 2);
  assert.equal(dispositionOf(coverage[1]).id, docTask.id, 'coverage maps step 2 to the unit carrying its deliverable');
});

// AC1 regression from the named producer: spec 00175 step 5 names protocol and
// site files that none of its acceptance criteria names. Those files must not
// vanish from the plan.
test('AC1: spec 00175 ordered step 5 documentation files are assigned to a task', () => {
  const content = fs.readFileSync(SPEC_00175, 'utf8');
  const plan = planFor(content, {
    slug: '00175-us-265-feat-sdw-ship-pr-include-a-spec',
    blueprint: { targetFiles: ['skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs'] }
  });

  assert.notEqual(plan.refused, true, 'spec 00175 plan is not refused');
  const docTask = taskOwning(plan, [
    'skills/sdw-ship-pr/references/ship_protocol.md',
    'docs/index.html'
  ]);
  assert.ok(docTask, 'step 5 protocol and site files are assigned to a task unit');
});

// AC2: an ordered-step deliverable whose only named path is a regeneration
// script is excluded from assignable targets, so it cannot enter any task
// write set. Step 3 must refuse with `unmapped-ordered-step` and name both the
// step number and the deliverable.
test('AC2: an unassignable ordered-step deliverable refuses Step 3 with unmapped-ordered-step', () => {
  const content = buildSpec(
    [
      '- AC1: The system shall add `fetchWidget` in `skills/widget/scripts/widget.cjs`.',
      '- AC2: The system shall keep the widget counter stable.'
    ],
    [
      '1. **Wire the helper.** Extend `skills/widget/scripts/widget.cjs` with `fetchWidget`.',
      '   Done when: the helper is callable.',
      '2. **Preserve the contract.** Keep the early return unchanged.',
      '   Done when: the existing tests pass.',
      '3. **Regenerate the site island.** Run `node scripts/build-site.cjs` to refresh the',
      '   skills-data island for the operator; no other file is changed.',
      '   Done when: the island reflects the helper.'
    ]
  );

  const plan = planFor(content, {
    blueprint: { targetFiles: ['skills/widget/scripts/widget.cjs'] }
  });

  assert.equal(plan.refused, true, 'Step 3 refuses the plan');
  assert.equal(plan.reason, 'unmapped-ordered-step', 'refusal reason is explicit');
  assert.deepEqual(plan.tasks, [], 'no Step 4 task is dispatched on refusal');
  const notice = serialized(plan);
  assert.match(notice, /step/i, 'notice names a step');
  assert.match(notice, /\b3\b/, 'notice names the step number');
  assert.match(notice, /skills-data island/, 'notice names the deliverable');
});

// AC2 adversarial sequence: a refused Step 3 must re-plan from the read-only
// specification after the deliverable gains an assignable file, and the
// corrected plan must own that file.
test('AC2 sequence: a corrected ordered-step deliverable re-plans and is covered', () => {
  const criteria = [
    '- AC1: The system shall add `fetchWidget` in `skills/widget/scripts/widget.cjs`.',
    '- AC2: The system shall keep the widget counter stable.'
  ];
  const before = buildSpec(criteria, [
    '1. **Publish the report.** Run `node scripts/build-site.cjs` to refresh the',
    '   skills-data island for the operator; no other file is changed.',
    '   Done when: the island reflects the helper.'
  ]);
  const refused = planFor(before, {
    blueprint: { targetFiles: ['skills/widget/scripts/widget.cjs'] }
  });
  assert.equal(refused.refused, true, 'first attempt refuses');
  assert.equal(refused.reason, 'unmapped-ordered-step');

  const after = buildSpec(criteria, [
    '1. **Publish the report.** Update `docs/index.html` to record the widget',
    '   reference page for the operator.',
    '   Done when: the report is published.'
  ]);
  const planned = planFor(after, {
    blueprint: { targetFiles: ['skills/widget/scripts/widget.cjs'] }
  });
  assert.notEqual(planned.refused, true, 'corrected specification plans');
  assert.ok(taskOwning(planned, ['docs/index.html']), 'corrected deliverable is covered by a task');
});

// ---------------------------------------------------------------------------
// AC3: Step 3 plan output records ordered-step coverage (spec 00176).
//
// The coverage field name is an implementation choice, so these tests locate
// the record structurally: an array of per-step entries where each entry has a
// step number and either a covering task id or a refusal reason. The record is
// asserted on the planner plan, on the refusal plan, and on the Step 3 state
// output so judge scoring or Step 7 review are not the first detectors.
// ---------------------------------------------------------------------------

const COVERAGE_DISPOSITION_KEYS = ['task', 'taskId', 'coveredBy', 'coveringTask', 'tasks', 'reason', 'status', 'refusal', 'notice'];

function looksLikeCoverageEntry(entry) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return false;
  const stepValue = entry.step !== undefined ? entry.step
    : entry.stepNumber !== undefined ? entry.stepNumber
    : entry.number !== undefined ? entry.number
    : entry.orderedStep;
  const hasStep = typeof stepValue === 'number'
    || (stepValue && typeof stepValue === 'object' && typeof stepValue.number === 'number');
  const hasDisposition = COVERAGE_DISPOSITION_KEYS.some(
    (key) => entry[key] !== undefined && entry[key] !== null
  );
  return hasStep && hasDisposition;
}

function coverageEntriesOf(carrier) {
  const found = [];
  const seen = new WeakSet();
  const visit = (value, key) => {
    if (!value || typeof value !== 'object' || seen.has(value)) return;
    seen.add(value);
    if (Array.isArray(value)) {
      if (value.length > 0 && value.every(looksLikeCoverageEntry)) found.push({ key, entries: value });
      for (const item of value) visit(item, key);
      return;
    }
    for (const [childKey, child] of Object.entries(value)) visit(child, childKey);
  };
  visit(carrier, null);
  return found;
}

function stepNumberOf(entry) {
  const value = entry.step !== undefined ? entry.step
    : entry.stepNumber !== undefined ? entry.stepNumber
    : entry.number !== undefined ? entry.number
    : entry.orderedStep;
  return typeof value === 'number' ? value : (value && value.number);
}

function dispositionOf(entry) {
  const task = entry.task !== undefined ? entry.task
    : entry.taskId !== undefined ? entry.taskId
    : entry.coveredBy !== undefined ? entry.coveredBy
    : entry.coveringTask !== undefined ? entry.coveringTask
    : (Array.isArray(entry.tasks) && entry.tasks.length > 0 ? entry.tasks[0] : undefined);
  if (task !== undefined && task !== null) return { kind: 'task', id: String(task) };
  const reason = entry.reason !== undefined ? entry.reason
    : entry.refusal !== undefined ? entry.refusal
    : entry.notice !== undefined ? entry.notice
    : entry.status;
  return { kind: 'notice', reason: String(reason === undefined ? '' : reason) };
}

function coverageWithSteps(carrier, count) {
  const candidates = coverageEntriesOf(carrier)
    .map(({ entries }) => entries)
    .filter((entries) => entries.length === count);
  assert.ok(candidates.length > 0, `carrier records one coverage entry per ordered step (${count})`);
  return candidates[0];
}

// AC3: every ordered step maps to a covering task, including the uncovered
// documentation step that earns its own unit. No step is silently dropped.
test('AC3: the Step 3 plan records coverage for every ordered step with its covering task', () => {
  const content = buildSpec(
    [
      '- AC1: The system shall add `fetchWidget` in `skills/widget/scripts/widget.cjs`.',
      '- AC2: The system shall keep the widget counter stable.'
    ],
    [
      '1. **Wire the helper.** Extend `skills/widget/scripts/widget.cjs` with `fetchWidget`.',
      '   Done when: the helper is callable.',
      '2. **Document the helper.** Update `docs/index.html` and',
      '   `skills/sdw-batch/references/batch_protocol.md` to describe the widget reference page.',
      '   Done when: the generated site reflects the helper.',
      '3. **Record the decision.** Update `FEATURES.md` with the widget reference page note.',
      '   Done when: the feature list names the helper.'
    ]
  );

  const plan = planFor(content, {
    blueprint: { targetFiles: ['skills/widget/scripts/widget.cjs'] }
  });

  assert.notEqual(plan.refused, true, 'plan is not refused');
  const coverage = coverageWithSteps(plan, 3);
  assert.deepEqual(coverage.map(stepNumberOf), [1, 2, 3], 'coverage follows ordered-step order');

  const expectedFiles = [
    ['skills/widget/scripts/widget.cjs'],
    ['docs/index.html', 'skills/sdw-batch/references/batch_protocol.md'],
    ['FEATURES.md']
  ];
  for (const [index, files] of expectedFiles.entries()) {
    const disposition = dispositionOf(coverage[index]);
    assert.equal(disposition.kind, 'task', `step ${index + 1} maps to a covering task`);
    const task = plan.tasks.find((candidate) => candidate.id === disposition.id);
    assert.ok(task, `step ${index + 1} names a task present in the plan`);
    for (const file of files) {
      assert.ok((task.targetFiles || []).includes(file), `covering task ${task.id} owns ${file}`);
    }
  }
});

// AC3 adversarial path: the coverage record must still enumerate every ordered
// step when one of them is unassignable, mapping that step to the
// `unmapped-ordered-step` notice instead of only exposing a single reason.
test('AC3: an unmapped-ordered-step refusal still records coverage for every ordered step', () => {
  const content = buildSpec(
    [
      '- AC1: The system shall add `fetchWidget` in `skills/widget/scripts/widget.cjs`.',
      '- AC2: The system shall keep the widget counter stable.'
    ],
    [
      '1. **Wire the helper.** Extend `skills/widget/scripts/widget.cjs` with `fetchWidget`.',
      '   Done when: the helper is callable.',
      '2. **Document the helper.** Update `docs/index.html` to describe the widget reference page.',
      '   Done when: the generated site reflects the helper.',
      '3. **Regenerate the site island.** Run `node scripts/build-site.cjs` to refresh the',
      '   skills-data island for the operator; no other file is changed.',
      '   Done when: the island reflects the helper.'
    ]
  );

  const plan = planFor(content, {
    blueprint: { targetFiles: ['skills/widget/scripts/widget.cjs'] }
  });

  assert.equal(plan.refused, true, 'Step 3 refuses the plan');
  assert.equal(plan.reason, 'unmapped-ordered-step', 'refusal reason is explicit');
  const coverage = coverageWithSteps(plan, 3);
  assert.deepEqual(coverage.map(stepNumberOf), [1, 2, 3], 'coverage names all three steps');
  assert.equal(dispositionOf(coverage[0]).kind, 'task', 'step 1 maps to a task');
  assert.equal(dispositionOf(coverage[1]).kind, 'task', 'step 2 maps to a task');
  const refused = dispositionOf(coverage[2]);
  assert.equal(refused.kind, 'notice', 'step 3 maps to a refusal notice');
  assert.match(refused.reason, /unmapped-ordered-step/, 'the notice is the unmapped-ordered-step reason');
});

// AC2/AC3 regression (judge repro): a command-led step is not exempt from
// the output-deliverable check. "Run ... to regenerate ..." names only the
// regeneration script, so Step 3 must refuse naming the step, and coverage
// must map the step to the notice instead of a task owning no such file.
test('AC2/AC3: a command-led regeneration step refuses and maps to the notice, never a bogus task', () => {
  const content = buildSpec(
    [
      '- AC1: The system shall add `fetchWidget` in `skills/widget/scripts/widget.cjs`.',
      '- AC2: The system shall keep the widget counter stable.'
    ],
    [
      '1. **Wire the helper.** Extend `skills/widget/scripts/widget.cjs` with `fetchWidget`.',
      '   Done when: the helper is callable.',
      '2. Run `node scripts/build-site.cjs` to regenerate the skills-data island for the operator.',
      '   Done when: the island reflects the helper.'
    ]
  );

  const plan = planFor(content, {
    blueprint: { targetFiles: ['skills/widget/scripts/widget.cjs'] }
  });

  assert.equal(plan.refused, true, 'Step 3 refuses the plan');
  assert.equal(plan.reason, 'unmapped-ordered-step', 'refusal reason is explicit');
  assert.deepEqual(plan.tasks, [], 'no Step 4 task is dispatched on refusal');
  const notice = serialized(plan);
  assert.match(notice, /\b2\b/, 'notice names the step number');
  assert.match(notice, /skills-data island/, 'notice names the deliverable');
  const coverage = coverageWithSteps(plan, 2);
  assert.equal(dispositionOf(coverage[0]).kind, 'task', 'step 1 maps to a task');
  assert.equal(coverage[1].taskId, undefined, 'step 2 names no covering task');
  const refused = dispositionOf(coverage[1]);
  assert.equal(refused.kind, 'notice', 'step 2 maps to a refusal notice');
  assert.match(refused.reason, /unmapped-ordered-step/, 'the notice is the unmapped-ordered-step reason');
});

// CR-001 false-refusal shape: "generate" as an adjective in validation prose
// must not be read as an output promise. A pure validation step naming only a
// command path keeps the pre-existing plan and maps to the first impl unit,
// contributing no file to any task write set.
test('CR-001: a validation step mentioning "generated" stays planned and maps to the first implementation unit', () => {
  const content = buildSpec(
    [
      '- AC1: The system shall add `fetchWidget` in `src/widget.cjs`.',
      '- AC2: The system shall keep the widget counter stable.'
    ],
    [
      '1. **Wire the helper.** Extend `src/widget.cjs` with `fetchWidget`.',
      '   Done when: the helper is callable.',
      '2. **Run site tests.** Run `node --test tests/sdw_site.test.cjs` to verify the generated skills data island.',
      '   Done when: the site tests pass.'
    ]
  );

  const plan = planFor(content, { blueprint: { targetFiles: ['src/widget.cjs'] } });

  assert.notEqual(plan.refused, true, 'a pure validation step does not refuse the plan');
  assert.deepEqual(plan.tasks.map((task) => task.id), ['task-1'], 'the pre-existing single unit stays intact');
  const coverage = coverageWithSteps(plan, 2);
  const disposition = dispositionOf(coverage[1]);
  assert.equal(disposition.kind, 'task', 'the validation step maps to a covering task');
  const coveringTask = plan.tasks.find((task) => task.id === disposition.id);
  assert.ok(coveringTask, 'the covering task exists in the plan');
  assert.deepEqual(coveringTask.targetFiles, ['src/widget.cjs'], 'the validation command adds no write-set file');
});

// CR-001 missed-refusal shape: a command-only output step led by "Build"
// promises an artifact but names no assignable file. Its output verb is in a
// bold label ("**Build the island.**") and in the leading action, with no
// `to <verb>` purpose clause, so Step 3 must still refuse (00176 AC2).
test('CR-001: a command-only "Build the site island" step refuses Step 3 and maps to the notice', () => {
  const content = buildSpec(
    [
      '- AC1: The system shall add `fetchWidget` in `src/widget.cjs`.',
      '- AC2: The system shall keep the widget counter stable.'
    ],
    [
      '1. **Wire the helper.** Extend `src/widget.cjs` with `fetchWidget`.',
      '   Done when: the helper is callable.',
      '2. **Build the island.** Build the site island with `node scripts/build-site.cjs`.',
      '   Done when: the island reflects the helper.'
    ]
  );

  const plan = planFor(content, { blueprint: { targetFiles: ['src/widget.cjs'] } });

  assert.equal(plan.refused, true, 'the command-only output step refuses Step 3');
  assert.equal(plan.reason, 'unmapped-ordered-step', 'the refusal reason is explicit');
  assert.deepEqual(plan.tasks, [], 'no Step 4 task is dispatched on refusal');
  const coverage = coverageWithSteps(plan, 2);
  assert.equal(dispositionOf(coverage[0]).kind, 'task', 'step 1 still maps to a task');
  const refused = dispositionOf(coverage[1]);
  assert.equal(refused.kind, 'notice', 'step 2 maps to a refusal notice');
  assert.match(refused.reason, /unmapped-ordered-step/, 'the notice is the unmapped-ordered-step reason');
});

// A canonical-format spec (H1 matches the frontmatter title and exactly one
// `## Implementation Plan` heading) for the full cmdRun consumer tests.
function fullRunSpec(slug, criteria, orderedSteps) {
  const title = `Ordered step widget ${slug}`;
  return [
    '---',
    'id: "999"',
    `slug: ${slug}`,
    `title: "${title}"`,
    'type: feature',
    'status: ready-to-implement',
    'specDate: 2026-12-16',
    '---',
    `# ${title}`,
    '',
    'Goal: Exercise ordered-step coverage in the Step 3 plan output.',
    'Why: Coverage must surface before judge scoring and Step 7 review.',
    'User-visible change: Uncovered ordered steps stop at Step 3.',
    'Scope: This fixture.',
    'Out of scope: Legacy spec formats.',
    'Human-owned decisions: Canonical format only.',
    '',
    '## Implementation Plan',
    '',
    '### Ordered steps',
    '',
    ...orderedSteps,
    '',
    '### Acceptance Criteria',
    '',
    ...criteria,
    '',
    '## Invariants & Edge Cases',
    '',
    '- Producers: this fixture.',
    '- Consumers: the Step 3 plan output.',
    '- Ordering keys: ordered-step order.',
    '- Legacy data: none.',
    '- Multi-attempt and failure-after-success sequences: repeated planning stays stable.',
    '',
    '### Validation commands',
    '',
    '- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`',
    ''
  ].join('\n');
}

function setupFullRepo(specContent, slug) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ordered-step-'));
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.writeFileSync(path.join(specsDir, `${slug}.md`), specContent, 'utf8');
  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  require('child_process').execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: root, stdio: 'ignore' });
  require('child_process').execFileSync('git', ['config', 'user.name', 'SDW Test'], { cwd: root, stdio: 'ignore' });
  execSync('git add .sdw', { cwd: root, stdio: 'ignore' });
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

// AC3 consumer: the Step 3 state output is what judge and review read. The
// coverage record from generateDagPlan must be carried there unchanged.
test('AC3: the Step 3 state output carries one coverage entry per ordered step', () => {
  const slug = '00999-ordered-state';
  const specPath = `.sdw/specs/${slug}.md`;
  const content = fullRunSpec(slug, [
    '- AC1: The system shall add `fetchWidget` in `src/widget.cjs`.',
    '- AC2: The system shall keep the widget counter stable.'
  ], [
    '1. **Wire the helper.** Extend `src/widget.cjs` with `fetchWidget`.',
    '   Done when: the helper is callable.',
    '2. **Document the helper.** Update `FEATURES.md` with the widget reference page.',
    '   Done when: the feature list names the helper.'
  ]);
  const root = setupFullRepo(content, slug);
  try {
    const { result } = captureLogs(() => sdwRun.cmdRun({
      root,
      specPath,
      skipReview: true,
      skipPr: true,
      segregateTests: false
    }));
    assert.equal(result, 4, 'a covered plan pauses at dispatch');
    const state = stateManager.findLatestRunState(root);
    assert.equal(state.steps[3].status, 'completed');
    const coverage = coverageWithSteps(state.steps[3].output, 2);
    assert.deepEqual(coverage.map(stepNumberOf), [1, 2]);
    for (const entry of coverage) {
      assert.equal(dispositionOf(entry).kind, 'task', 'each ordered step maps to a covering task');
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// AC3 refusal surface: refuseDagPlan prints an unmapped-ordered-step notice that
// names the step number and deliverable and leaves no Step 4 dispatch.
test('AC3: an unmapped-ordered-step refusal prints the notice and dispatches no task', () => {
  const slug = '00999-ordered-refused';
  const specPath = `.sdw/specs/${slug}.md`;
  const content = fullRunSpec(slug, [
    '- AC1: The system shall add `fetchWidget` in `src/widget.cjs`.',
    '- AC2: The system shall keep the widget counter stable.'
  ], [
    '1. **Regenerate the site island.** Run `node scripts/build-site.cjs` to refresh the',
    '   skills-data island for the operator; no other file is changed.',
    '   Done when: the island reflects the helper.'
  ]);
  const root = setupFullRepo(content, slug);
  try {
    const { result, logs } = captureLogs(() => sdwRun.cmdRun({
      root,
      specPath,
      skipReview: true,
      skipPr: true,
      segregateTests: false
    }));
    assert.equal(result, 1, 'the run fails at Step 3');
    const output = logs.join('\n');
    const refusalLine = output.split('\n').find((line) => /DAG plan refused \(unmapped-ordered-step\)/.test(line));
    assert.ok(refusalLine, 'console names the unmapped-ordered-step refusal reason');
    assert.match(refusalLine, /\b1\b/, 'the refusal notice names the step number');
    assert.match(refusalLine, /skills-data island/, 'the refusal notice names the deliverable');
    const state = stateManager.findLatestRunState(root);
    assert.equal(state.steps[3].status, 'failed');
    assert.deepEqual(state.dagTasks || [], [], 'no Step 4 task is dispatched');
    const coverage = coverageWithSteps(state.steps[3].output, 1);
    assert.match(dispositionOf(coverage[0]).reason, /unmapped-ordered-step/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00176 AC8: pin the spec 00175 shape from the named producer file: six
// acceptance criteria whose ordered documentation steps (step 5) yield
// covering DAG tasks rather than being silently dropped until judge or review.
// ---------------------------------------------------------------------------

test('00176 AC8: the six-criterion spec 00175 shape maps every ordered documentation step to a covering task', () => {
  const content = fs.readFileSync(SPEC_00175, 'utf8');
  assert.equal(dagPlanner.parseAcceptanceCriteria(content).length, 6, 'the pinned producer has six criteria');

  const plan = planFor(content, {
    slug: '00175-us-265-feat-sdw-ship-pr-include-a-spec',
    blueprint: { targetFiles: ['skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs'] }
  });

  assert.notEqual(plan.refused, true, 'the six-criterion spec plans without refusal');
  const coverage = coverageWithSteps(plan, 5);
  assert.deepEqual(coverage.map(stepNumberOf), [1, 2, 3, 4, 5], 'coverage names all five ordered steps');
  for (const entry of coverage) {
    const disposition = dispositionOf(entry);
    assert.equal(disposition.kind, 'task', `ordered step ${stepNumberOf(entry)} maps to a covering task`);
    assert.ok(plan.tasks.find((task) => task.id === disposition.id), 'the covering task is present in the plan');
  }

  const step5Task = plan.tasks.find((task) => task.id === dispositionOf(coverage[4]).id);
  for (const file of [
    'skills/sdw-ship-pr/references/ship_protocol.md',
    'FEATURES.md',
    'docs/index.html'
  ]) {
    assert.ok(step5Task.targetFiles.includes(file), `the ordered documentation step owns ${file}`);
  }
});

// ---------------------------------------------------------------------------
// 00420 AC3: mapped negative scenarios and invariants travel into task
// prompts. The fixture's negative scenario is the 00407 symlink-escaping
// conformance scenario named by the specification: prompt tests for a spec
// carrying that scenario must show the risk obligation in implementation,
// test-author, and turbo task prompts, linked to its cited acceptance
// criterion.
// ---------------------------------------------------------------------------

const RISK_SYMLINK_SCENARIO = 'A conformance file symlink escaping the project root must fail closed with exit code 2 and no file execution.';
const RISK_INVARIANT_TEXT = 'Repeated planning of the same specification returns identical risk ids deterministically.';

function riskObligationSpec(slug) {
  const title = `Risk obligation widget ${slug}`;
  return [
    '---',
    'id: "998"',
    `slug: ${slug}`,
    `title: "${title}"`,
    'type: feature',
    'status: ready-to-implement',
    'specDate: 2026-12-27',
    '---',
    `# ${title}`,
    '',
    'Goal: Exercise mapped risk obligations in Step 4 task prompts.',
    'Why: Risks must reach the workers that verify them.',
    'User-visible change: Mapped negative scenarios and invariants appear in task prompts.',
    'Scope: This fixture.',
    'Out of scope: Legacy prompt shapes.',
    'Human-owned decisions: None.',
    '',
    '## Implementation Plan',
    '',
    '### Ordered steps',
    '',
    '1. **Wire the helper.** Extend `src/widget.cjs` with `fetchWidget`.',
    '   Done when: the helper is callable.',
    '',
    '### Acceptance Criteria',
    '',
    '- AC1: The system shall add `fetchWidget` in `src/widget.cjs`.',
    '- AC2: The system shall keep the widget counter stable.',
    '',
    '## Invariants & Edge Cases',
    '',
    '- Producers: this fixture.',
    '- Consumers: the Step 4 task prompts.',
    `- INV1 (AC1): ${RISK_INVARIANT_TEXT}`,
    '',
    '### Negative scenarios',
    '',
    `- NS1 (AC2): ${RISK_SYMLINK_SCENARIO}`,
    '',
    '### Validation commands',
    '',
    '- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`',
    ''
  ].join('\n');
}

function riskPlan(slug) {
  return planFor(riskObligationSpec(slug), {
    slug,
    blueprint: { targetFiles: ['src/widget.cjs'] }
  });
}

function renderRiskPrompt(task, overrides = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-risk-prompt-'));
  try {
    const rendered = dagPlanner && implementationRunnerForRiskPrompts.renderTaskPrompt({
      targetRoot: dir,
      specSlug: '00999-risk-obligations',
      runId: 'run-00999-risk',
      task: { ...task, ...overrides },
      specAcs: [
        { id: 'AC1', text: 'The system shall add `fetchWidget` in `src/widget.cjs`.' },
        { id: 'AC2', text: 'The system shall keep the widget counter stable.' }
      ]
    });
    return fs.readFileSync(rendered.promptFileAbs, 'utf8');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function riskSectionOf(prompt) {
  const start = prompt.indexOf('## Risk Obligations');
  return start === -1 ? '' : prompt.slice(start);
}

test('00420 AC3: the Step 3 plan attaches mapped negative scenarios and invariants to the tasks covering their cited ACs', () => {
  const plan = riskPlan('00999-risk-obligations');
  assert.notEqual(plan.refused, true, 'plan is not refused');
  const notice = serialized(plan);
  assert.match(notice, /escaping the project root/, 'the plan carries the mapped negative scenario');
  assert.match(notice, /identical risk ids/, 'the plan carries the mapped invariant');
  const riskTask = plan.tasks.find((task) => serialized(task).includes('escaping the project root'));
  assert.ok(riskTask, 'a task covering the scenario-cited AC carries the negative scenario obligation');
  assert.ok((riskTask.coveredAcs || []).includes('AC2'), 'the carrying task covers the scenario-cited AC');
});

test('00420 AC3: implementation, test-author, and turbo task prompts include mapped risk obligations linked to their cited ACs', () => {
  const plan = riskPlan('00999-risk-obligations');
  assert.notEqual(plan.refused, true, 'plan is not refused');
  const riskTask = plan.tasks.find((task) => serialized(task).includes('escaping the project root'))
    || taskOwning(plan, ['src/widget.cjs']);
  assert.ok(riskTask, 'a planner task carries the risk obligations into prompt rendering');

  const variants = [
    ['implementation', { role: 'implementation' }],
    ['test-author', { role: 'test_author' }],
    ['turbo', { role: 'implementation', turbo: true }]
  ];
  for (const [label, overrides] of variants) {
    const prompt = renderRiskPrompt(riskTask, overrides);
    const section = riskSectionOf(prompt);
    assert.notEqual(section, '', `the ${label} prompt carries a ## Risk Obligations section`);
    assert.match(section, /escaping the project root/, `the ${label} prompt names the mapped negative scenario`);
    assert.match(section, /AC2/, `the ${label} prompt links the scenario to its cited acceptance criterion`);
    assert.match(section, /identical risk ids/, `the ${label} prompt names the mapped invariant`);
    assert.match(section, /AC1/, `the ${label} prompt links the invariant to its cited acceptance criterion`);
  }
});

// ---------------------------------------------------------------------------
// 00420 AC9: when rendering implementation instructions for a specification
// that removes or renames a config role, key, or CLI token, the rendered task
// prompt must require a repository-wide retired-token search across skills/,
// docs, and tests/, and must require the worker to report the sweep result in
// its evidence (issue #415: eight stale "orch" entries survived in two
// sdw-config reference docs because no gate required the sweep).
// Failing-first tests; no production code is modified here.
// ---------------------------------------------------------------------------

const RETIRED_TOKEN_SPEC = [
  '---',
  'id: "997"',
  'slug: 00998-retired-token-sweep',
  'title: "Retired token sweep widget"',
  'type: feature',
  'status: ready-to-implement',
  'specDate: 2026-12-27',
  '---',
  '# Retired Token Sweep Widget',
  '',
  'Goal: Exercise the retired-token sweep obligation in Step 4 task prompts.',
  'Why: Removed or renamed tokens must not survive anywhere in the repository.',
  'User-visible change: Task prompts require a repository-wide retired-token search.',
  'Scope: This fixture.',
  'Out of scope: Legacy prompt shapes.',
  'Human-owned decisions: None.',
  '',
  '## Implementation Plan',
  '',
  '### Ordered steps',
  '',
  '1. **Remove the retired role.** Remove the `orch` config role from `.sdw/config.json`, the schema, and all runtime consumers.',
  '   Done when: no `orch` reference survives.',
  '',
  '### Acceptance Criteria',
  '',
  '- AC1: The system shall remove the retired `orch` config role from runtime, schema, and `.sdw/config.json`.',
  '',
  '## Invariants & Edge Cases',
  '',
  '- Producers: this fixture.',
  '- Consumers: the Step 4 task prompts.',
  '',
  '### Negative scenarios',
  '',
  '- NS1 (AC1): A surviving `orch` reference anywhere in the repository must fail the delivery gates.',
  '',
  '### Validation commands',
  '',
  '- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`',
  ''
].join('\n');

test('00420 AC9: the implementation prompt for a spec removing a config role requires the repository-wide retired-token sweep reported in evidence', () => {
  const plan = planFor(RETIRED_TOKEN_SPEC, {
    slug: '00998-retired-token-sweep',
    blueprint: { targetFiles: ['.sdw/config.json'] }
  });
  assert.notEqual(plan.refused, true, 'the removal spec plans without refusal');
  const removalTask = plan.tasks.find((task) => (task.coveredAcs || []).includes('AC1'))
    || taskOwning(plan, ['.sdw/config.json']);
  assert.ok(removalTask, 'a planner task covers the removal criterion');

  const prompt = renderRiskPrompt(removalTask, { role: 'implementation' });

  assert.match(prompt, /retired[- ]token/i, 'the prompt requires a retired-token sweep');
  assert.match(prompt, /repository[- ]wide/i, 'the sweep is a repository-wide search');
  assert.match(prompt, /skills\//, 'the sweep covers the skills/ tree');
  assert.match(prompt, /\bdocs?\b|documentation/i, 'the sweep covers documentation');
  assert.match(prompt, /tests?\//, 'the sweep covers the tests/ tree');
  assert.match(
    prompt,
    /report[\s\S]{0,300}evidence|evidence[\s\S]{0,300}report/i,
    'the prompt requires the sweep result to be reported in worker evidence'
  );
});
}

// ---------------------------------------------------------------------------
// Spec 00448 consolidation: tests from tests/sdw_dag_spec_named_target_files.test.cjs merged verbatim below
// (block-scoped so its helpers cannot collide with this suite's helpers).
// ---------------------------------------------------------------------------
{
'use strict';

// Spec 00084 (issue 102): DAG target files must not omit files the
// specification explicitly names. Heuristic, blueprint, or fallback-bucket
// targets are unioned with (a) spec-named production files and (b) the
// documentation files a documentation AC names (root docs such as
// `AGENTS.md` have no directory prefix), so dispatch briefs and the scope
// fence agree with the specification instead of forcing hand-authorization.

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');

const REPO_ROOT = path.resolve(__dirname, '..');
const SLUG = '00084-wzp-chatbot-widget';

function buildSpec(criteria, body = '') {
  return [
    '---',
    `slug: ${SLUG}`,
    'title: "wzp chatbot widget"',
    '---',
    '# Specification',
    '',
    '## Description',
    'Exercises spec-named target-file union.',
    '',
    '## Acceptance Criteria',
    ...criteria,
    '',
    body
  ].join('\n');
}

function implTargetFiles(plan) {
  const impl = plan.tasks.find((t) => t.role !== 'test_author');
  assert.ok(impl, 'plan carries an implementation task');
  return impl.targetFiles || [];
}

const HEURISTIC_FILES = [
  'chatbots/responder.js',
  'chatbots/prompt.js',
  'chatbots/index.js'
];

test('AC1: blueprint targets union with the spec-named production file', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: The system shall keep responder behaviour unchanged.'
  ]);

  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });

  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  for (const file of HEURISTIC_FILES) {
    assert.ok(files.includes(file), `heuristic target ${file} retained`);
  }
  assert.ok(
    files.includes('chatbots/evolutionService.js'),
    'spec-named production file added to DAG targets'
  );
  assert.equal(
    files.filter((f) => f === 'chatbots/evolutionService.js').length,
    1,
    'spec-named file is not duplicated'
  );
});

test('AC1: documentation files named by a doc AC join the DAG targets', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC9: The system shall update `AGENTS.md` section 10.C and `README.md` for the new helper.'
  ]);

  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });

  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(files.includes('chatbots/evolutionService.js'), 'named production file included');
  assert.ok(files.includes('AGENTS.md'), 'AGENTS.md named by the doc AC included');
  assert.ok(files.includes('README.md'), 'README.md named by the doc AC included');
});

test('AC1: without a blueprint, named production and documentation files are planned', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: The system shall update `AGENTS.md` and `README.md` documentation.'
  ]);

  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    targetRoot: REPO_ROOT,
    segregateTests: false
  });

  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(files.includes('chatbots/evolutionService.js'), 'named production file included');
  assert.ok(files.includes('AGENTS.md'), 'named documentation file AGENTS.md included');
  assert.ok(files.includes('README.md'), 'named documentation file README.md included');
});

test('AC1: fallback-bucket targets union with spec-named files', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: The system shall update `README.md` documentation.'
  ]);

  const plan = dagPlanner.generateDagPlan(content, {
    slug: '00084-sdw-router-widget',
    targetRoot: REPO_ROOT,
    segregateTests: false
  });

  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(files.includes('skills/sdw-router/SKILL.md'), 'bucket target retained');
  assert.ok(files.includes('chatbots/evolutionService.js'), 'spec-named production file included');
  assert.ok(files.includes('README.md'), 'spec-named documentation file included');
});

test('AC1: segregated implementation task carries named files, test-author task does not', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: The system shall update `README.md` documentation.'
  ]);

  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: true
  });

  assert.ok(!plan.refused);
  const impl = plan.tasks.find((t) => t.role === 'implementation');
  const testAuthor = plan.tasks.find((t) => t.role === 'test_author');
  assert.ok(impl, 'segregated plan carries an implementation task');
  assert.ok(testAuthor, 'segregated plan carries a test-author task');
  assert.ok(impl.targetFiles.includes('chatbots/evolutionService.js'), 'impl carries named production file');
  assert.ok(impl.targetFiles.includes('README.md'), 'impl carries named documentation file');
  assert.ok(!testAuthor.targetFiles.includes('chatbots/evolutionService.js'), 'test-author fence excludes production file');
  assert.ok(!testAuthor.targetFiles.includes('README.md'), 'test-author fence excludes documentation file');
});

test('AC1 negative: no documentation AC invents no documentation targets, and globs are not targets', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`; the `chatbots/*.js` glob is illustrative only.',
    '- AC2: The system shall keep responder behaviour unchanged.'
  ]);

  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });

  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(files.includes('chatbots/evolutionService.js'), 'named production file included');
  assert.ok(!files.includes('AGENTS.md'), 'no invented AGENTS.md target without a doc AC');
  assert.ok(!files.includes('README.md'), 'no invented README.md target without a doc AC');
  assert.ok(files.every((f) => !f.includes('*')), 'glob pattern is not a literal target file');
});

test('AC1 negative: an ambiguous or placeholder doc token is not planned as a root target', () => {
  const content = buildSpec([
    "- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.",
    "- AC2: The system shall enforce the `SKILL.md` budget and write `000NN-v01-slug.md` on versioning."
  ]);
  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });
  const files = implTargetFiles(plan);
  assert.ok(!files.includes('SKILL.md'), 'ambiguous basename is not a root target');
  assert.ok(!files.includes('000NN-v01-slug.md'), 'placeholder is not a root target');
});

test('AC1 negative: a prohibited root doc named by an AC is not fenced', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: The system shall document the rule in the `skills/sdw-run/references/orchestrator_protocol.md` section and shall not duplicate it in `AGENTS.md`.'
  ]);
  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: ['skills/sdw-run/references/orchestrator_protocol.md'] },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });
  const files = implTargetFiles(plan);
  assert.ok(!files.includes('AGENTS.md'), 'prohibited root doc is not a target');
});

test('AC1 regression: an unrelated earlier negation does not omit a doc updated in a coordinating clause', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: The system shall not expose secrets and shall update `README.md`.'
  ]);
  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });
  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(files.includes('README.md'), 'README.md updated in a positive coordinating clause is a target');
});

test('AC1 regression: negated and positive docs in one AC resolve per clause', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: The system shall not duplicate it in `AGENTS.md` and shall update `README.md`.'
  ]);
  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });
  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(!files.includes('AGENTS.md'), 'AGENTS.md in the negated clause is not a target');
  assert.ok(files.includes('README.md'), 'README.md in the positive clause is a target');
});

test('AC1 regression: semicolon-separated clauses resolve per clause', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: The system shall not duplicate it in `AGENTS.md`; the system shall update `README.md`.'
  ]);
  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });
  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(!files.includes('AGENTS.md'), 'AGENTS.md in the semicolon-negated clause is not a target');
  assert.ok(files.includes('README.md'), 'README.md in the following clause is a target');
});

test('AC1 regression: a negated comma-separated list excludes every listed doc', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: The system shall not update `AGENTS.md`, `README.md`.'
  ]);
  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });
  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(!files.includes('AGENTS.md'), 'AGENTS.md in the negated list is not a target');
  assert.ok(!files.includes('README.md'), 'README.md later in the negated list is not a target');
});

test('AC1 regression: a fronted doc subject with a negated modal is not fenced', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: `README.md` shall not be updated.'
  ]);
  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });
  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(!files.includes('README.md'), 'README.md as a negated fronted subject is not a target');
});

test('AC1 regression: a plain comma-separated list includes every listed doc', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: The system shall update `README.md`, `FEATURES.md`.'
  ]);
  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });
  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(files.includes('README.md'), 'README.md in a positive comma list is a target');
  assert.ok(files.includes('FEATURES.md'), 'FEATURES.md later in a positive comma list is a target');
});

test('AC1 regression: coordinated fronted clauses resolve per clause in either order', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: `AGENTS.md` shall not be updated and `README.md` shall be updated.',
    '- AC3: `FEATURES.md` shall be updated and `AGENTS.md` shall not be updated.'
  ]);
  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });
  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(!files.includes('AGENTS.md'), 'AGENTS.md in a negated fronted clause is not a target');
  assert.ok(files.includes('README.md'), 'README.md in the following positive fronted clause is a target');
  assert.ok(files.includes('FEATURES.md'), 'FEATURES.md in a positive fronted clause before a negated one is a target');
});

test('AC1 regression: a fronted list shares its negated predicate', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: `AGENTS.md` and `README.md` shall not be updated.'
  ]);
  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });
  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(!files.includes('AGENTS.md'), 'first doc in a negated fronted list is not a target');
  assert.ok(!files.includes('README.md'), 'second doc in a negated fronted list is not a target');
});

test('AC1 regression (PR150 thread A): slash paths outside acceptance criteria do not seed the union', () => {
  const body = [
    '',
    '## Evidence',
    '- An earlier run touched `chatbots/evidenceOnly.js` and `src/legacy.js`.',
    '',
    '```js',
    'examples/demo.js',
    '```',
    ''
  ].join('\n');
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: The system shall keep responder behaviour unchanged.'
  ], body);

  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });
  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(files.includes('chatbots/evolutionService.js'), 'slash path named in an AC is a target');
  assert.ok(!files.includes('chatbots/evidenceOnly.js'), 'slash path named only in Evidence is not a target');
  assert.ok(!files.includes('src/legacy.js'), 'historical slash path outside the ACs is not a target');
  assert.ok(!files.includes('examples/demo.js'), 'slash path named only in a fenced block is not a target');
});

test('AC1 regression (PR150 thread A): a prohibited slash path in an AC is not fenced', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: The system shall not modify `src/legacy.js`.'
  ]);

  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });
  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(files.includes('chatbots/evolutionService.js'), 'positive slash path in an AC is a target');
  assert.ok(!files.includes('src/legacy.js'), 'slash path under a prohibiting clause is not a target');
});

test('AC1 regression (PR150 thread B): a negation of another phrase does not omit the doc being updated', () => {
  const content = buildSpec([
    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
    '- AC2: The system shall, without exposing secrets, update `README.md`.',
    '- AC3: The system shall never update `FEATURES.md`.'
  ]);

  const plan = dagPlanner.generateDagPlan(content, {
    slug: SLUG,
    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
    targetRoot: REPO_ROOT,
    segregateTests: false
  });
  assert.ok(!plan.refused);
  const files = implTargetFiles(plan);
  assert.ok(files.includes('README.md'), 'README.md updates after a parenthetical without-phrase is a target');
  assert.ok(!files.includes('FEATURES.md'), 'doc under a directly negated modal (shall never) is not a target');
});
}
