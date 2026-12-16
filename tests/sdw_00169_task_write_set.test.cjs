'use strict';

// Spec 00169 AC1 + AC3: the task and fixer prompts state a write fence (read any
// project file, write only the task write set), role segregation is preserved,
// and task finish rejects out-of-set files and flags unaddressed Exact files.
// Failing-first tests; no production code is modified here.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const implementationRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');
const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');

const TASK_ID = 'task-1-impl';
const SLUG = '00169-ac3-fixture';
const IMPL_FILE = 'src/dag_planner.cjs';
const CONFIG_FILE = '.sdw/config.json';

// ---------- AC1: write-fence wording in task and fixer prompts ----------

function scopeSection(prompt) {
  const start = prompt.indexOf('## Scope Fence');
  assert.notEqual(start, -1, 'prompt contains a Scope Fence section');
  const rest = prompt.slice(start + 1);
  const nextHeading = rest.search(/\n## /);
  return nextHeading === -1 ? prompt.slice(start) : prompt.slice(start, start + 1 + nextHeading);
}

function assertWriteFenceWording(section, label) {
  assert.match(
    section,
    /read\s+any\s+(?:project|repository|repo)\s+file/i,
    `${label}: the fence states the worker may read any project file`
  );
  assert.match(
    section,
    /write\s+only/i,
    `${label}: the fence states the restriction governs writes ("write only")`
  );
  assert.match(
    section,
    /write\s+set/i,
    `${label}: the fence names the task write set`
  );
  assert.doesNotMatch(
    section,
    /do\s+not\s+read|must\s+not\s+read|read.only|reads?\s+(?:are|is)\s+(?:restricted|limited|enclosed|confined)/i,
    `${label}: the fence carries no read-restriction or read-territory wording`
  );
}

test('AC1: implementation task prompt states the write fence with role segregation preserved', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00169-ac1-impl-'));
  try {
    const rendered = implementationRunner.renderTaskPrompt({
      targetRoot: root,
      specSlug: SLUG,
      runId: 'run-ac1-impl',
      task: {
        id: TASK_ID,
        role: 'implementation',
        title: 'Implement',
        coveredAcs: ['AC1'],
        targetFiles: [IMPL_FILE]
      },
      specAcs: [{ id: 'AC1', text: 'The system shall persist the config values.' }],
      enableTestingFeatures: true
    });
    const section = scopeSection(fs.readFileSync(rendered.promptFileAbs, 'utf8'));
    assertWriteFenceWording(section, 'implementation task prompt');
    assert.match(section, /\*\*Permitted:\*\*/, 'permitted write targets are still named');
    assert.match(section, /\*\*Forbidden:\*\*/, 'forbidden write targets are still named');
    assert.match(section, /test file/i, 'role segregation: implementation still excludes test files');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC1: test-author task prompt states the write fence with role segregation preserved', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00169-ac1-test-'));
  try {
    const rendered = implementationRunner.renderTaskPrompt({
      targetRoot: root,
      specSlug: SLUG,
      runId: 'run-ac1-test',
      task: {
        id: 'task-1-test',
        role: 'test_author',
        title: 'Author Tests',
        coveredAcs: ['AC1'],
        targetFiles: ['tests/sdw_00169_task_write_set.test.cjs']
      },
      specAcs: [{ id: 'AC1', text: 'The system shall persist the config values.' }],
      enableTestingFeatures: true
    });
    const section = scopeSection(fs.readFileSync(rendered.promptFileAbs, 'utf8'));
    assertWriteFenceWording(section, 'test-author task prompt');
    assert.match(section, /production code/i, 'role segregation: test author still excludes production files');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC1: fixer prompt states the write fence and keeps permitted and forbidden write targets', () => {
  const prompt = reviewEvaluator.buildFixerPrompt({
    slug: SLUG,
    runId: 'run-ac1-fixer',
    iteration: 1,
    findings: [],
    targetFiles: [IMPL_FILE],
    skillsRoot: 'skills',
    instructions: '',
    traps: []
  });
  const section = scopeSection(prompt);
  assertWriteFenceWording(section, 'fixer prompt');
  assert.match(section, /Permitted target files/i, 'fixer fence still names permitted target files');
  assert.match(section, /FORBIDDEN/i, 'fixer fence still forbids non-target writes');
  assert.match(section, /regression test/i, 'fixer role segregation: regression tests remain permitted');
});

// ---------- AC3: task-finish write-set enforcement ----------

function makeRoot() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00169-ac3-'));
}

function writeFixtureFiles(root, files) {
  for (const rel of files) {
    const abs = path.join(root, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    if (!fs.existsSync(abs)) {
      fs.writeFileSync(abs, rel === CONFIG_FILE ? '{}\n' : `fixture ${rel}\n`, 'utf8');
    }
  }
}

function buildSpecText(exactFiles) {
  return [
    '---',
    `slug: ${SLUG}`,
    'title: "fixture"',
    '---',
    '# Specification',
    '',
    '## Acceptance Criteria',
    '- AC1: The system shall persist the config values.',
    '',
    `Exact files and symbols: ${exactFiles.map(f => `\`${f}\``).join(', ')}.`,
    ''
  ].join('\n');
}

function seedState(root, options = {}) {
  const runId = options.runId || 'run-00169-ac3';
  const specRel = '.sdw/specs/00169-ac3-fixture.md';
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  fs.writeFileSync(path.join(root, specRel), buildSpecText(options.exactFiles || [CONFIG_FILE]), 'utf8');

  const task = {
    id: TASK_ID,
    role: 'implementation',
    title: 'Implement',
    coveredAcs: ['AC1'],
    targetFiles: options.writeSet || [IMPL_FILE]
  };
  // A second pending task keeps task finish from entering the all-tasks-done
  // verification path once an unfixed run wrongly accepts the evidence.
  const pendingTask = { id: 'task-2-impl', role: 'implementation', title: 'Later', coveredAcs: [], targetFiles: [] };
  const state = {
    orchestrator: 'sdw-run',
    runId,
    specSlug: SLUG,
    specPath: specRel,
    status: 'running',
    currentStep: 4,
    totalSteps: 8,
    // Legacy shape: no Step 3 coverage metadata. Write-set enforcement must
    // still apply to a task finished against this plan.
    steps: {
      3: { name: 'dag', status: 'completed', output: { tasks: [task, pendingTask] } },
      4: {
        name: 'implementation',
        status: 'awaiting_implementation',
        tasks: {},
        gates: {},
        dispatch: {
          activeTaskId: TASK_ID,
          sequence: 1,
          dispatchedAt: '2026-01-01T00:00:00.000Z',
          abandonments: []
        }
      }
    },
    dagTasks: [task, pendingTask]
  };
  stateManager.saveRunState(root, state);
  return runId;
}

function writeEvidence(root, filesChanged, rel = '.sdw/state/evidence.json', extra = {}) {
  const abs = path.join(root, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  const evidence = {
    taskId: TASK_ID,
    acIds: ['AC1'],
    filesChanged,
    status: 'success',
    tests: [{ name: 'focused check', status: 'passed', command: 'node --check src/dag_planner.cjs', result: 'exit 0' }],
    summary: 'fixture evidence',
    ...extra
  };
  fs.writeFileSync(abs, JSON.stringify(evidence, null, 2), 'utf8');
  return rel;
}

function finish(root, runId, evidenceRel) {
  const originalError = console.error;
  const originalLog = console.log;
  const originalWarn = console.warn;
  const output = [];
  const capture = (...args) => { output.push(args.map(String).join(' ')); };
  console.error = capture;
  console.log = capture;
  console.warn = capture;
  let code;
  try {
    code = sdwRun.cmdTaskFinish({
      root,
      runId,
      taskId: TASK_ID,
      evidencePath: evidenceRel,
      noWorktrees: true,
      noTaskCheckpoint: true,
      skipSecurity: true
    });
  } finally {
    console.error = originalError;
    console.log = originalLog;
    console.warn = originalWarn;
  }
  return { code, output: output.join('\n') };
}

function rejectedPathInState(root, runId, filePath) {
  const state = stateManager.loadRunState(root, runId);
  const taskRecord = (state.steps[4].tasks || {})[TASK_ID] || {};
  return Object.entries(taskRecord).some(([key, value]) => {
    if (!/violation|reject|forbidden|outside|write.?set|fence/i.test(key)) return false;
    return JSON.stringify(value).includes(filePath);
  });
}

test('AC3: task finish rejects an out-of-set filesChanged entry by name and leaves the task dispatched', () => {
  const root = makeRoot();
  try {
    writeFixtureFiles(root, [IMPL_FILE, 'README.md']);
    const runId = seedState(root);
    const evidenceRel = writeEvidence(root, ['README.md']);
    const { code, output } = finish(root, runId, evidenceRel);

    assert.notEqual(code, 0, 'a file outside the task write set must fail task finish');
    assert.ok(
      output.includes('README.md') || rejectedPathInState(root, runId, 'README.md'),
      `the rejection names the out-of-set path; output=${output}`
    );
    const after = stateManager.loadRunState(root, runId);
    assert.equal(after.steps[4].dispatch.activeTaskId, TASK_ID, 'the rejected task stays dispatched for a corrected retry');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC3: repeated attempts with distinct out-of-set files are each rejected by name', () => {
  const root = makeRoot();
  try {
    writeFixtureFiles(root, [IMPL_FILE, 'README.md', 'docs/guide.md']);
    const runId = seedState(root);

    const first = finish(root, runId, writeEvidence(root, ['README.md'], '.sdw/state/attempt-1.json'));
    assert.ok(
      first.output.includes('README.md') || rejectedPathInState(root, runId, 'README.md'),
      `first attempt names README.md; output=${first.output}`
    );
    const afterFirst = stateManager.loadRunState(root, runId);
    assert.equal(afterFirst.steps[4].dispatch.activeTaskId, TASK_ID, 'first rejection keeps the task dispatched');

    const second = finish(root, runId, writeEvidence(root, ['docs/guide.md'], '.sdw/state/attempt-2.json'));
    assert.ok(
      second.output.includes('docs/guide.md') || rejectedPathInState(root, runId, 'docs/guide.md'),
      `second attempt names its own out-of-set path; output=${second.output}`
    );
    const afterSecond = stateManager.loadRunState(root, runId);
    assert.equal(afterSecond.steps[4].dispatch.activeTaskId, TASK_ID, 'second rejection keeps the task dispatched');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('AC3: task finish flags an Exact file inside the write set that evidence neither changed nor waived', () => {
  const root = makeRoot();
  try {
    writeFixtureFiles(root, [IMPL_FILE, CONFIG_FILE]);
    const runId = seedState(root, { writeSet: [IMPL_FILE, CONFIG_FILE], exactFiles: [CONFIG_FILE] });
    const evidenceRel = writeEvidence(root, [IMPL_FILE]);
    const { output } = finish(root, runId, evidenceRel);

    const after = stateManager.loadRunState(root, runId);
    const taskRecord = (after.steps[4].tasks || {})[TASK_ID] || {};
    const flagEntries = Object.entries(taskRecord).filter(([key]) => /exact|unaddress|waiv|flag|missing|coverage|audit|unchange|unwritten|gap/i.test(key));
    const flaggedInState = flagEntries.some(([, value]) => JSON.stringify(value).includes(CONFIG_FILE));
    assert.ok(
      output.includes(CONFIG_FILE) || flaggedInState,
      `task finish must flag the unaddressed in-set Exact path ${CONFIG_FILE}; output=${output}`
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('CR-001/AC3: a successful waived retry clears prior write-set and Exact-file rejection markers', () => {
  const root = makeRoot();
  try {
    writeFixtureFiles(root, [IMPL_FILE, CONFIG_FILE, 'README.md']);
    const runId = seedState(root, { writeSet: [IMPL_FILE, CONFIG_FILE], exactFiles: [CONFIG_FILE] });

    const first = finish(root, runId, writeEvidence(root, ['README.md'], '.sdw/state/reject-write-set.json'));
    assert.notEqual(first.code, 0, 'an out-of-set file is rejected');
    const afterFirst = stateManager.loadRunState(root, runId);
    const firstRecord = (afterFirst.steps[4].tasks || {})[TASK_ID] || {};
    assert.ok(
      Array.isArray(firstRecord.writeSetViolations) && firstRecord.writeSetViolations.includes('README.md'),
      'the rejected attempt records honest writeSetViolations'
    );
    assert.equal(afterFirst.steps[4].dispatch.activeTaskId, TASK_ID, 'the task stays dispatched after write-set rejection');

    const second = finish(root, runId, writeEvidence(root, [IMPL_FILE], '.sdw/state/reject-exact.json'));
    assert.notEqual(second.code, 0, 'an unaddressed Exact file is rejected');
    const afterSecond = stateManager.loadRunState(root, runId);
    const secondRecord = (afterSecond.steps[4].tasks || {})[TASK_ID] || {};
    assert.ok(
      Array.isArray(secondRecord.exactFileFlags)
        && secondRecord.exactFileFlags.some((flag) => flag.path === CONFIG_FILE),
      'the rejected attempt records honest exactFileFlags'
    );
    assert.equal(afterSecond.steps[4].dispatch.activeTaskId, TASK_ID, 'the task stays dispatched after Exact-file rejection');

    const third = finish(root, runId, writeEvidence(root, [IMPL_FILE], '.sdw/state/waived-retry.json', {
      exactFileWaivers: [{ path: CONFIG_FILE, reason: 'config template is unchanged by this fixture task' }]
    }));
    assert.equal(third.code, 0, `the waived retry must be accepted; output=${third.output}`);
    const afterThird = stateManager.loadRunState(root, runId);
    const completed = (afterThird.steps[4].tasks || {})[TASK_ID] || {};
    assert.equal(completed.status, 'completed', 'the task record is completed');
    assert.equal(
      Object.prototype.hasOwnProperty.call(completed, 'writeSetViolations'),
      false,
      'the completed record carries no stale writeSetViolations'
    );
    assert.equal(
      Object.prototype.hasOwnProperty.call(completed, 'exactFileFlags'),
      false,
      'the completed record carries no stale exactFileFlags'
    );
    assert.equal(afterThird.steps[4].dispatch.activeTaskId, null, 'successful completion clears the dispatch');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
