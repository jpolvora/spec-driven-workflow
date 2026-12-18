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
  const micro = fs.readFileSync(path.join(REPO_ROOT, 'tests', 'sdw_dag_micro.test.cjs'), 'utf8');
  const workflows = fs.readFileSync(__filename, 'utf8');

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
