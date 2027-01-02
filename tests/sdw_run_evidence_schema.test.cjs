'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const implementationRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');
const { validateEvidence, validateRiskEvidenceCompleteness, validateTurboEvidenceCompleteness, validateWriteSet } = require('../skills/sdw-run/scripts/evidence_validator.cjs');

function withRenderedEvidenceSection(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-evidence-schema-'));
  try {
    const rendered = implementationRunner.renderTaskPrompt({
      targetRoot: dir,
      specSlug: '00083-us-101-sdw-run-task-prompt-evidence-sch',
      runId: 'run-evidence-schema',
      task: {
        id: 'task-1-test',
        title: 'Author Tests',
        coveredAcs: ['AC1'],
        role: 'test_author',
        targetFiles: ['tests/sdw_run_evidence_schema.test.cjs']
      },
      specAcs: [{ id: 'AC1', text: 'task prompt Evidence Schema omits required tests[] entry shape (name/status)' }]
    });
    const prompt = fs.readFileSync(rendered.promptFileAbs, 'utf8');
    const start = prompt.indexOf('## Evidence Schema');
    assert.notEqual(start, -1, 'prompt contains an Evidence Schema section');
    const end = prompt.indexOf('## Report Contract', start);
    const section = end === -1 ? prompt.slice(start) : prompt.slice(start, end);
    fn(section);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('AC1: rendered prompt documents the exact tests[] entry shape', () => {
  withRenderedEvidenceSection((section) => {
    const entry = section.match(/"tests"\s*:\s*\[\s*\{([\s\S]*?)\}\s*\]/);
    assert.ok(entry, 'Evidence Schema shows a tests[] entry object, not only tests: []');
    for (const key of ['name', 'status', 'command', 'result']) {
      assert.match(entry[1], new RegExp(`"${key}"\\s*:`), `tests[] entry documents "${key}"`);
    }
  });
});

test('AC1: rendered prompt documents the allowed tests[] status enum', () => {
  withRenderedEvidenceSection((section) => {
    for (const status of ['passed', 'failed', 'skipped']) {
      assert.ok(section.includes(status), `Evidence Schema documents tests[] status "${status}"`);
    }
    assert.match(
      section,
      /"status"\s*:[^\n]*passed[^\n]*failed[^\n]*skipped|"status"[^\n]*`passed`[^\n]*`failed`[^\n]*`skipped`|`passed`\s*\|?\s*`?failed`?\s*\|?\s*`?skipped`?/,
      'Evidence Schema ties passed|failed|skipped to the tests[] entry status'
    );
  });
});

test('AC1: rendered prompt instructs honest failed recording for TDD red runs', () => {
  withRenderedEvidenceSection((section) => {
    assert.match(
      section,
      /(?:TDD|red runs?|failing runs?)[\s\S]{0,160}`?failed`?|honest[\s\S]{0,160}`?failed`?/i,
      'Evidence Schema notes failing/TDD-red runs are recorded honestly as failed'
    );
  });
});

test('AC1: validator requires the documented shape (first-pass rejection cause)', () => {
  const root = path.resolve(__dirname, '..');
  const base = {
    taskId: 'task-1-test',
    acIds: ['AC1'],
    filesChanged: ['tests/sdw_run_evidence_schema.test.cjs'],
    summary: 'test fixture'
  };
  const options = { expectedTaskId: 'task-1-test', specAcs: ['AC1'], projectRoot: root, taskRole: 'test_author' };

  const documented = validateEvidence({
    ...base,
    tests: [{ name: 'Focused core suite', status: 'passed', command: 'node tests/test_x.js', result: 'exit 0' }]
  }, options);
  assert.equal(documented.valid, true, `documented shape accepted: ${documented.errors.join('; ')}`);

  const undocumented = validateEvidence({
    ...base,
    tests: [{ command: 'node tests/test_x.js', result: 'exit 0' }]
  }, options);
  assert.equal(undocumented.valid, false, '{command,result}-only entry rejected');
  assert.ok(undocumented.errors.some((e) => e.includes('"name"')), 'rejection names missing name');
  assert.ok(undocumented.errors.some((e) => e.includes('invalid status')), 'rejection names invalid status');
});

// ---------------------------------------------------------------------------
// 00189 AC1: every generated task prompt documents the worker-actionable
// exactFileWaivers field. A worker whose prompt omits this field is rejected at
// task finish for an undisclosed field, so the schema block is the sole brief.
// ---------------------------------------------------------------------------

function evidenceSectionFor(task, options = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-evidence-waiver-'));
  try {
    const rendered = implementationRunner.renderTaskPrompt({
      targetRoot: dir,
      specSlug: options.specSlug || '00189-us-300-fix-sdw-run-task-prompt-evidence',
      runId: options.runId || 'run-00189-evidence',
      task,
      specAcs: options.specAcs || [{ id: 'AC1', text: 'The system shall document exactFileWaivers in the evidence schema.' }],
      enableTestingFeatures: options.enableTestingFeatures
    });
    const prompt = fs.readFileSync(rendered.promptFileAbs, 'utf8');
    const start = prompt.indexOf('## Evidence Schema');
    assert.notEqual(start, -1, 'prompt contains an Evidence Schema section');
    const end = prompt.indexOf('## Report Contract', start);
    return end === -1 ? prompt.slice(start) : prompt.slice(start, end);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('00189 AC1: test-author Evidence Schema documents exactFileWaivers with the canonical {path, reason} array entry', () => {
  const section = evidenceSectionFor({
    id: 'task-1-test',
    role: 'test_author',
    title: 'Author Tests',
    coveredAcs: ['AC1'],
    targetFiles: ['tests/sdw_run_evidence_schema.test.cjs']
  });
  assert.match(section, /"exactFileWaivers"\s*:/, 'Evidence Schema lists the exactFileWaivers field');
  const entry = section.match(/"exactFileWaivers"\s*:\s*\[\s*\{([\s\S]*?)\}\s*\]/);
  assert.ok(entry, 'Evidence Schema shows exactFileWaivers as an array of entry objects, not only an empty []');
  for (const key of ['path', 'reason']) {
    assert.match(entry[1], new RegExp(`"${key}"\\s*:`), `exactFileWaivers entry documents "${key}"`);
  }
});

test('00189 AC1: Evidence Schema guidance explains when to waive, requires a non-empty reason, and forbids token edits', () => {
  const section = evidenceSectionFor({
    id: 'task-1-test',
    role: 'test_author',
    title: 'Author Tests',
    coveredAcs: ['AC1'],
    targetFiles: ['tests/sdw_run_evidence_schema.test.cjs']
  });
  assert.match(section, /exact[- ]?file/i, 'guidance names the exact-file path');
  assert.match(section, /unchanged/i, 'guidance covers an exact-file path intentionally left unchanged');
  assert.match(section, /non-empty/i, 'guidance requires a non-empty reason');
  assert.match(section, /token edit/i, 'guidance forbids a token edit made only to satisfy the gate');
});

test('00189 AC1: implementation prompt Evidence Schema documents exactFileWaivers too (every generated task prompt)', () => {
  const section = evidenceSectionFor({
    id: 'task-2-impl',
    role: 'implementation',
    title: 'Implement',
    coveredAcs: ['AC1'],
    targetFiles: ['src/required-exact.cjs']
  }, { enableTestingFeatures: true });
  assert.match(section, /"exactFileWaivers"\s*:/, 'the implementation task prompt also lists exactFileWaivers');
  const entry = section.match(/"exactFileWaivers"\s*:\s*\[\s*\{([\s\S]*?)\}\s*\]/);
  assert.ok(entry, 'the implementation task prompt shows the same canonical array entry shape');
  for (const key of ['path', 'reason']) {
    assert.match(entry[1], new RegExp(`"${key}"\\s*:`), `implementation waiver entry documents "${key}"`);
  }
});

// ---------------------------------------------------------------------------
// 00189 Task 2 (AC4/AC5/AC6): the worker-facing Evidence Schema must document
// every field `task finish` accepts from worker evidence. The named consumers
// are skills/sdw-run/scripts/sdw_run.cjs (cmdTaskFinish) and
// skills/sdw-run/scripts/evidence_validator.cjs (validateEvidence); they are the
// source of truth for the inventory below. Host-only Step 3 coverage waivers
// come from orchestrator state, not worker evidence, so they stay out of the
// worker schema.
// ---------------------------------------------------------------------------

const FINISH_SOURCE = path.resolve(__dirname, '../skills/sdw-run/scripts/sdw_run.cjs');
const VALIDATOR_SOURCE = path.resolve(__dirname, '../skills/sdw-run/scripts/evidence_validator.cjs');

function finishReadFields() {
  const fields = new Set();
  const finishSource = fs.readFileSync(FINISH_SOURCE, 'utf8');
  for (const match of finishSource.matchAll(/evidenceData\.([A-Za-z_]\w*)/g)) {
    fields.add(match[1]);
  }
  const validatorSource = fs.readFileSync(VALIDATOR_SOURCE, 'utf8');
  for (const match of validatorSource.matchAll(/\bevidence\.([A-Za-z_]\w*)/g)) {
    fields.add(match[1]);
  }
  return fields;
}

function fieldDocumented(section, field) {
  return section.includes(`"${field}"`) || section.includes(`\`${field}\``);
}

function task2Sections() {
  const worker = {
    id: 'task-2-impl', role: 'implementation', title: 'Implement',
    coveredAcs: ['AC1'], targetFiles: ['src/a.cjs']
  };
  return {
    nonTurbo: evidenceSectionFor(worker),
    turbo: evidenceSectionFor({ ...worker, id: 'task-turbo', turbo: true })
  };
}

test('00189 AC4: non-turbo Evidence Schema documents noChange/noChangeReason with their eligibility', () => {
  const { nonTurbo } = task2Sections();
  assert.ok(fieldDocumented(nonTurbo, 'noChange'), 'Evidence Schema documents the noChange field');
  assert.ok(fieldDocumented(nonTurbo, 'noChangeReason'), 'Evidence Schema documents the noChangeReason field');
  const at = nonTurbo.search(/noChange/i);
  assert.ok(at >= 0, 'the no-change contract appears in the rendered schema');
  const guidance = nonTurbo.slice(at);
  assert.match(guidance, /non-empty/i, 'no-change guidance requires a non-empty reason');
  assert.match(guidance, /passing/i, 'no-change guidance requires a named passing test');
  assert.match(guidance, /already satisfied|no-work/i, 'no-change guidance pins the honest already-satisfied completion');
});

test('00189 AC4: host-only Step 3 coverage waivers are not presented as worker evidence fields', () => {
  const { nonTurbo, turbo } = task2Sections();
  for (const section of [nonTurbo, turbo]) {
    for (const hostOnly of ['exactFileCoverage', 'waiverReason', 'coverage.waivers', 'step3Output']) {
      assert.ok(!section.includes(hostOnly), `host-only Step 3 field "${hostOnly}" must not appear in the worker Evidence Schema`);
    }
  }
  const finishSource = fs.readFileSync(FINISH_SOURCE, 'utf8');
  assert.match(
    finishSource,
    /step3Output\.exactFileCoverage[\s\S]{0,120}state\.exactFileCoverage/,
    'Step 3 coverage waivers are collected from orchestrator state, not worker evidence'
  );
  assert.ok(!/evidenceData\.exactFileCoverage/.test(finishSource),
    'task finish never reads Step 3 coverage from worker evidence');
});

test('00189 AC5: acEvidence is documented conditionally in turbo prompts only', () => {
  const { nonTurbo, turbo } = task2Sections();
  assert.ok(fieldDocumented(turbo, 'acEvidence'), 'turbo Evidence Schema documents acEvidence');
  assert.match(turbo, /acEvidence[\s\S]{0,400}assigned acceptance criterion/i,
    'the turbo gate explains that acEvidence covers every assigned criterion');
  assert.ok(!fieldDocumented(nonTurbo, 'acEvidence'), 'non-turbo Evidence Schema does not document acEvidence');
  assert.ok(!/Turbo evidence gate/.test(nonTurbo), 'non-turbo prompts carry no turbo evidence gate');
});

test('00189 AC5: non-turbo prompt rendering is deterministic across repeated renders', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00189-determinism-'));
  try {
    const options = {
      targetRoot: dir,
      specSlug: '00189-determinism',
      runId: 'run-00189-determinism',
      specAcs: [{ id: 'AC1', text: 'The system shall render prompts deterministically.' }],
      task: { id: 'task-2-impl', role: 'implementation', title: 'Implement', coveredAcs: ['AC1'], targetFiles: ['src/a.cjs'] }
    };
    const first = fs.readFileSync(implementationRunner.renderTaskPrompt(options).promptFileAbs);
    const second = fs.readFileSync(implementationRunner.renderTaskPrompt(options).promptFileAbs);
    assert.deepEqual(first, second, 'identical render inputs produce byte-identical non-turbo prompts');
    assert.ok(!second.toString('utf8').includes('acEvidence'),
      'the deterministic non-turbo prompt has no turbo-only acEvidence field');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('00189 AC6: schema-completeness guard fails when a worker-actionable finish field is undocumented', () => {
  const inventory = finishReadFields();
  // waivedExactFiles is an accepted legacy alias that the spec's human-owned
  // decision leaves undocumented; it stays valid but is not a required field.
  const compatibilityAliases = new Set(['waivedExactFiles']);
  assert.ok(inventory.has('waivedExactFiles'), 'setup: task finish accepts the waivedExactFiles alias');
  const required = [...inventory].filter((field) => !compatibilityAliases.has(field));
  for (const field of ['taskId', 'status', 'acIds', 'filesChanged', 'tests', 'summary',
    'exactFileWaivers', 'noChange', 'noChangeReason', 'acEvidence']) {
    assert.ok(required.includes(field), `audit inventory includes worker-actionable field "${field}"`);
  }
  const { nonTurbo, turbo } = task2Sections();
  const missing = required.filter((field) => {
    const section = field === 'acEvidence' ? turbo : nonTurbo;
    return !fieldDocumented(section, field);
  });
  assert.deepEqual(missing, [],
    `worker-actionable fields accepted by task finish but missing from the generated prompt schema: ${missing.join(', ')}`);
});

// ---------------------------------------------------------------------------
// 00190 AC5: prompt rendering stays deterministic per dispatch mode, and the
// intentional ownership wording is confined to the report-contract/submission
// tail. The no-mode (golden) render is covered by the hash pins in
// tests/sdw_run_prompt_templates.test.cjs and is intentionally left unchanged.
// ---------------------------------------------------------------------------
test('00190 AC5: prompt rendering is byte-identical within each dispatch mode and differs only in the submission tail', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00190-mode-'));
  try {
    const renderFor = (dispatchMode) => {
      const options = {
        targetRoot: dir,
        stateDir: path.join(dir, '.sdw', 'state'),
        specSlug: '00190-mode',
        runId: 'run-00190-mode',
        specPath: '.sdw/specs/00190-mode.md',
        enableTestingFeatures: true,
        task: {
          id: 'task-1-impl',
          role: 'implementation',
          title: 'Implement',
          coveredAcs: ['AC1'],
          targetFiles: ['lib/a.cjs']
        },
        specAcs: [{ id: 'AC1', text: 'The system shall render prompts deterministically per mode.' }],
        taskStates: {}
      };
      if (dispatchMode) options.dispatchMode = dispatchMode;
      return fs.readFileSync(implementationRunner.renderTaskPrompt(options).promptFileAbs, 'utf8');
    };

    const subagentFirst = renderFor('subagent');
    const subagentSecond = renderFor('subagent');
    const commandFirst = renderFor('command');
    const commandSecond = renderFor('command');
    assert.equal(subagentFirst, subagentSecond, 'two subagent renders of identical inputs are byte-identical');
    assert.equal(commandFirst, commandSecond, 'two command renders of identical inputs are byte-identical');
    assert.notEqual(subagentFirst, commandFirst, 'the two modes differ by ownership wording');

    const sharedBrief = (text) => text.slice(0, text.indexOf('## Report Contract'));
    assert.equal(sharedBrief(subagentFirst), sharedBrief(commandFirst),
      'only the report-contract/submission tail differs; the shared brief is stable across modes');

    assert.ok(!/task finish\s+--run-id/i.test(subagentFirst), 'subagent render has no runnable finish command');
    assert.match(subagentFirst, /parent submits `task finish`/, 'subagent render names the parent as submitter');
    assert.match(commandFirst, /CLI accepts the evidence file/, 'command render names the CLI as submitter');

    // The legacy no-mode render keeps the golden command-shaped section, so the
    // existing hash pins need no reconciliation after the mode-aware change.
    const legacy = renderFor(null);
    assert.match(legacy, /Run this once the evidence file exists/, 'no-mode render keeps the legacy submission section');
    assert.match(legacy, /task finish --run-id/, 'no-mode render keeps the runnable finish command its pins hash');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00420 AC4 / NS3: task finish must reject evidence that covers every AC but
// leaves a mapped negative scenario or invariant without a resolvable
// project-relative `riskEvidence` pointer, naming the uncovered risk ids. The
// gate runs for full and turbo runs, before any checkpoint commit, and a
// corrected retry with resolvable pointers succeeds deterministically.
// Failing-first tests; no production code is modified here.
// ---------------------------------------------------------------------------

const dagPlannerEvidence = require('../skills/sdw-run/scripts/dag_planner.cjs');
const stateManagerEvidence = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwRunEvidence = require('../skills/sdw-run/scripts/sdw_run.cjs');

const RISK_FIXTURE_TASK_ID = 'task-1-impl';
const RISK_FIXTURE_RUN_ID = 'run-00420-risk-evidence';

const RISK_FIXTURE_SPEC = `# Risk Fixture Spec

## Acceptance Criteria
- AC1: The system shall persist the record atomically.

## Invariants & Edge Cases
- **Producers & consumers:** the runner writes records and the finish gate reads them (scaffolding topic, not a testable risk).
- INV1 (AC1): A record survives an interrupted retry unchanged.

### Negative scenarios
- NS1 (AC1): A duplicate record id written in one attempt must be rejected.
- NS2 (AC1): Cleanup waivers are out of scope, waived because teardown owns cleanup.
`;

function makeRiskEvidenceRoot(mode, specOverride) {
  const specText = specOverride || RISK_FIXTURE_SPEC;
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00420-risk-evidence-'));
  const specRel = '.sdw/specs/00420-risk-fixture.md';
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  fs.writeFileSync(path.join(root, specRel), specText, 'utf8');
  fs.mkdirSync(path.join(root, 'src'), { recursive: true });
  fs.writeFileSync(path.join(root, 'src', 'impl.cjs'), 'module.exports = {};\n', 'utf8');
  fs.mkdirSync(path.join(root, 'tests'), { recursive: true });
  fs.writeFileSync(path.join(root, 'tests', 'fixture.test.cjs'), "const test = require('node:test');\ntest('fixture risk', () => {});\n", 'utf8');

  // riskObligations mirror the persisted dagTasks snapshot a real run records:
  // dag_planner attaches mapped risks to the task covering their cited ACs.
  const riskObligations = dagPlannerEvidence.parseRiskObligations(specText)
    .filter((risk) => risk.acIds.includes('AC1'));
  const task = {
    id: RISK_FIXTURE_TASK_ID,
    role: 'implementation',
    title: 'Implement',
    coveredAcs: ['AC1'],
    targetFiles: ['src/impl.cjs'],
    riskObligations
  };
  const pendingTask = { id: 'task-2-impl', role: 'implementation', title: 'Later', coveredAcs: [], targetFiles: [] };
  const state = {
    orchestrator: 'sdw-run',
    runId: RISK_FIXTURE_RUN_ID,
    specSlug: '00420-risk-fixture',
    specPath: specRel,
    status: 'running',
    currentStep: 4,
    totalSteps: 8,
    ...(mode ? { mode } : {}),
    steps: {
      3: { name: 'dag', status: 'completed', output: { tasks: [task, pendingTask] } },
      4: {
        name: 'implementation',
        status: 'awaiting_implementation',
        tasks: {},
        gates: {},
        dispatch: {
          activeTaskId: RISK_FIXTURE_TASK_ID,
          sequence: 1,
          dispatchedAt: '2026-01-01T00:00:00.000Z',
          abandonments: []
        }
      }
    },
    dagTasks: [task, pendingTask]
  };
  stateManagerEvidence.saveRunState(root, state);
  return root;
}

function writeRiskEvidence(root, extra, rel = '.sdw/state/risk-evidence.json') {
  const abs = path.join(root, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  const evidence = {
    taskId: RISK_FIXTURE_TASK_ID,
    acIds: ['AC1'],
    filesChanged: ['src/impl.cjs'],
    status: 'success',
    tests: [{ name: 'focused check', status: 'passed', command: 'node --check src/impl.cjs', result: 'exit 0' }],
    summary: 'fixture risk evidence',
    ...extra
  };
  fs.writeFileSync(abs, JSON.stringify(evidence, null, 2), 'utf8');
  return rel;
}

function finishRiskTask(root, evidenceRel) {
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
    code = sdwRunEvidence.cmdTaskFinish({
      root,
      runId: RISK_FIXTURE_RUN_ID,
      taskId: RISK_FIXTURE_TASK_ID,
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

test('00420 AC4/NS3: full-run task finish rejects complete AC evidence with no riskEvidence, naming the mapped risk ids', () => {
  const root = makeRiskEvidenceRoot();
  try {
    const evidenceRel = writeRiskEvidence(root, {});
    const { code, output } = finishRiskTask(root, evidenceRel);

    assert.notEqual(code, 0, 'evidence without riskEvidence must fail task finish');
    assert.ok(output.includes('NS1'), `the rejection names uncovered negative scenario NS1; output=${output}`);
    assert.ok(output.includes('INV1'), `the rejection names uncovered invariant INV1; output=${output}`);
    assert.ok(!output.includes('NS2'), `the waived scenario NS2 is not an obligation; output=${output}`);

    const after = stateManagerEvidence.loadRunState(root, RISK_FIXTURE_RUN_ID);
    assert.equal(after.steps[4].dispatch.activeTaskId, RISK_FIXTURE_TASK_ID, 'the rejected task stays dispatched for a corrected retry');
    assert.notEqual((after.steps[4].tasks || {})[RISK_FIXTURE_TASK_ID]?.status, 'completed', 'no checkpoint completion was recorded');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00420 AC4: supplying resolvable riskEvidence pointers accepts the same evidence and completes the retry', () => {
  const root = makeRiskEvidenceRoot();
  try {
    const evidenceRel = writeRiskEvidence(root, {
      riskEvidence: {
        NS1: 'tests/fixture.test.cjs',
        INV1: 'src/impl.cjs'
      }
    });
    const { code, output } = finishRiskTask(root, evidenceRel);

    assert.equal(code, 0, `resolvable risk pointers accept the evidence; output=${output}`);
    const after = stateManagerEvidence.loadRunState(root, RISK_FIXTURE_RUN_ID);
    assert.equal((after.steps[4].tasks || {})[RISK_FIXTURE_TASK_ID].status, 'completed', 'the corrected retry completes the task');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00420 AC4: an unresolvable riskEvidence pointer is rejected like a missing one', () => {
  const root = makeRiskEvidenceRoot();
  try {
    const evidenceRel = writeRiskEvidence(root, {
      riskEvidence: {
        NS1: 'tests/does-not-exist.test.cjs',
        INV1: 'src/impl.cjs'
      }
    });
    const { code, output } = finishRiskTask(root, evidenceRel);

    assert.notEqual(code, 0, 'a risk pointer to a nonexistent file must fail task finish');
    assert.ok(output.includes('NS1'), `the rejection names the uncovered risk NS1; output=${output}`);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00420 AC4/NS3: turbo run rejects complete acEvidence with no riskEvidence before commit', () => {
  const root = makeRiskEvidenceRoot('turbo');
  try {
    const evidenceRel = writeRiskEvidence(root, {
      acEvidence: { AC1: 'src/impl.cjs' }
    });
    const { code, output } = finishRiskTask(root, evidenceRel);

    assert.notEqual(code, 0, 'turbo evidence without riskEvidence must fail task finish');
    assert.ok(output.includes('NS1'), `the turbo rejection names uncovered NS1; output=${output}`);
    assert.ok(output.includes('INV1'), `the turbo rejection names uncovered INV1; output=${output}`);

    const after = stateManagerEvidence.loadRunState(root, RISK_FIXTURE_RUN_ID);
    assert.equal(after.steps[4].dispatch.activeTaskId, RISK_FIXTURE_TASK_ID, 'the rejected turbo task stays dispatched');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// 00420 AC7: a fixture specification carrying an unhandled negative scenario —
// the 00407 escaping-conformance-symlink scenario named verbatim by the
// specification — must block delivery at evidence validation instead of
// recording a passing, completed task. The evidence gate rejects complete AC
// evidence with no resolvable `riskEvidence` pointer for the symlink risk,
// leaves the task dispatched for a deterministic retry, and accepts the same
// evidence once the risk pointer resolves.
// ---------------------------------------------------------------------------

const AC7_SYMLINK_SCENARIO = 'A conformance file symlink or path traversing outside the project root: expect the conformance command to fail closed with exit code `2` and no file execution.';
const AC7_EVIDENCE_SPEC = `# Symlink Risk Fixture Spec

## Acceptance Criteria
- AC1: The system shall discover conformance tests safely.

## Invariants & Edge Cases
- **Producers & consumers:** discovery reads the conformance tree (scaffolding topic, not a testable risk).
- INV1 (AC1): Repeated conformance discovery returns identical results deterministically.

### Negative scenarios
- NS1 (AC1): ${AC7_SYMLINK_SCENARIO}
`;

test('00420 AC7: task finish blocks at evidence validation for the 00407 escaping-symlink fixture instead of recording a passing task', () => {
  const root = makeRiskEvidenceRoot(undefined, AC7_EVIDENCE_SPEC);
  try {
    const evidenceRel = writeRiskEvidence(root, {
      acEvidence: { AC1: 'tests/fixture.test.cjs' }
    });
    const { code, output } = finishRiskTask(root, evidenceRel);

    assert.notEqual(code, 0, 'complete AC evidence without the symlink riskEvidence pointer must fail task finish');
    assert.ok(output.includes('NS1'), `the rejection names the uncovered symlink risk NS1; output=${output}`);
    assert.ok(output.includes('riskEvidence'), `the rejection points at the riskEvidence map; output=${output}`);

    const after = stateManagerEvidence.loadRunState(root, RISK_FIXTURE_RUN_ID);
    assert.equal(after.steps[4].dispatch.activeTaskId, RISK_FIXTURE_TASK_ID, 'the blocked task stays dispatched');
    assert.notEqual((after.steps[4].tasks || {})[RISK_FIXTURE_TASK_ID]?.status, 'completed', 'no passing task completion was recorded');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00420 AC7: the same symlink fixture completes the retry once the riskEvidence pointer resolves', () => {
  const root = makeRiskEvidenceRoot(undefined, AC7_EVIDENCE_SPEC);
  try {
    const evidenceRel = writeRiskEvidence(root, {
      acEvidence: { AC1: 'tests/fixture.test.cjs' },
      riskEvidence: { NS1: 'tests/fixture.test.cjs', INV1: 'src/impl.cjs' }
    });
    const { code, output } = finishRiskTask(root, evidenceRel);

    assert.equal(code, 0, `a resolvable symlink risk pointer accepts the retry; output=${output}`);
    const after = stateManagerEvidence.loadRunState(root, RISK_FIXTURE_RUN_ID);
    assert.equal((after.steps[4].tasks || {})[RISK_FIXTURE_TASK_ID].status, 'completed', 'the corrected retry completes deterministically');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Fix round 1 regressions (CR-001 / CR-002).
// CR-001: a pointer whose symlink (file or directory) resolves outside the
// project root is not resolvable, for both riskEvidence and acEvidence.
// CR-002: placeholder bullets must not skew NS/INV indices between
// dag_planner.parseRiskObligations and validate_spec.parseRiskBullets.
// ---------------------------------------------------------------------------

function makePointerSymlinkRoots() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cr001-root-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-cr001-outside-'));
  fs.writeFileSync(path.join(outside, 'secret.txt'), 'secret\n', 'utf8');
  fs.writeFileSync(path.join(root, 'real.txt'), 'real\n', 'utf8');
  fs.writeFileSync(path.join(root, '..hidden.txt'), 'hidden\n', 'utf8');
  fs.mkdirSync(path.join(root, 'sub'), { recursive: true });
  fs.writeFileSync(path.join(root, 'sub', 'nested.txt'), 'nested\n', 'utf8');
  fs.symlinkSync(path.join(outside, 'secret.txt'), path.join(root, 'escape.txt'));
  fs.symlinkSync(outside, path.join(root, 'escape-dir'));
  fs.symlinkSync(path.join(root, 'real.txt'), path.join(root, 'inside-link.txt'));
  fs.symlinkSync(path.join(root, 'sub'), path.join(root, 'inside-dir-link'));
  fs.symlinkSync(path.join(outside, 'missing.txt'), path.join(root, 'broken.txt'));
  return { root, outside };
}

test('CR-001: riskEvidence and acEvidence pointers escaping through symlinks are uncovered', () => {
  const { root, outside } = makePointerSymlinkRoots();
  try {
    for (const pointer of ['escape.txt', 'escape-dir/secret.txt', 'broken.txt']) {
      const risk = validateRiskEvidenceCompleteness({ riskEvidence: { NS1: pointer } }, ['NS1'], root);
      assert.equal(risk.valid, false, `riskEvidence pointer "${pointer}" escaping the root must be rejected`);
      assert.deepEqual(risk.uncovered, ['NS1'], `riskEvidence pointer "${pointer}" names NS1 uncovered`);
      const turbo = validateTurboEvidenceCompleteness({ acEvidence: { AC1: pointer } }, ['AC1'], root, []);
      assert.equal(turbo.valid, false, `acEvidence pointer "${pointer}" escaping the root must be rejected`);
      assert.deepEqual(turbo.uncovered, ['AC1'], `acEvidence pointer "${pointer}" names AC1 uncovered`);
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});

test('CR-001: pointers resolving inside the root through symlinks still resolve', () => {
  const { root, outside } = makePointerSymlinkRoots();
  try {
    for (const pointer of ['real.txt', 'inside-link.txt', 'inside-dir-link/nested.txt', 'real.txt::some test', 'real.txt:12', '..hidden.txt']) {
      const risk = validateRiskEvidenceCompleteness({ riskEvidence: { NS1: pointer } }, ['NS1'], root);
      assert.equal(risk.valid, true, `riskEvidence pointer "${pointer}" inside the root must resolve: ${JSON.stringify(risk)}`);
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});

const validateSpecRisk = require('../skills/sdw-spec/scripts/validate_spec.cjs');

test('CR-002: placeholder bullets before a mapped risk do not skew NS/INV ids between parsers', async (t) => {
  const spec = [
    '## Invariants & Edge Cases',
    '',
    '- TBD',
    '- ...',
    '- **Producers & consumers:** topic scaffolding precedes the testable bullets.',
    '- INV (AC1): first real invariant risk holds.',
    '- n/a because this placeholder exception bullet is waived with a reason.',
    '- INV (AC1): second real invariant risk holds.',
    '',
    '### Negative scenarios',
    '',
    '- TBD',
    '- todo',
    '- placeholder',
    '- ???',
    '- NS (AC1): first real negative risk holds.',
    '- an unmapped bullet with no citation consumes an index in both parsers.',
    '- NS (AC1): second real negative risk holds.',
    ''
  ].join('\n');
  const dagIds = dagPlannerEvidence.parseRiskObligations(spec).map((risk) => risk.id);
  const authoringMappedIds = validateSpecRisk.parseRiskBullets(spec)
    .filter((risk) => !risk.waived && risk.acIds.length > 0)
    .map((risk) => risk.id);
  assert.deepEqual(dagIds, ['NS1', 'NS3', 'INV1', 'INV3'], 'dag_planner ids skip placeholders but keep positions of unmapped/waived bullets');
  assert.deepEqual(dagIds, authoringMappedIds, 'dag_planner and validate_spec assign identical NS/INV ids to mapped risks');

  // Angle-bracket text is not a validate_spec placeholder, so both parsers
  // treat it as a real bullet consuming NS1 and the mapped bullet is NS2.
  const angleSpec = [
    '### Negative scenarios',
    '',
    '- <fill in the scenario>',
    '- NS (AC1): mapped negative risk after angle-bracket text.',
    ''
  ].join('\n');
  assert.deepEqual(
    dagPlannerEvidence.parseRiskObligations(angleSpec).map((risk) => risk.id),
    validateSpecRisk.parseRiskBullets(angleSpec)
      .filter((risk) => !risk.waived && risk.acIds.length > 0)
      .map((risk) => risk.id),
    'angle-bracket bullets consume the same index in both parsers'
  );

  await t.test('00576 AC1/AC2/AC3: validateWriteSet accepts exactFiles with non-empty writeSetDeclarations reason', () => {
    const newLeaf = 'skills/sdw-run/scripts/runners/registry.cjs';
    const existingExact = 'skills/sdw-run/scripts/sdw_run.cjs';
    const reasonNew = 'Required new leaf module declared in Exact files.';
    const reasonExisting = 'Required existing facade declared in Exact files.';

    const res = validateWriteSet(
      ['src/impl.cjs', newLeaf, existingExact],
      ['src/impl.cjs'],
      {
        taskRole: 'implementation',
        specReferencedFiles: [],
        exactFiles: [newLeaf, existingExact],
        writeSetDeclarations: [
          { path: newLeaf, reason: reasonNew },
          { path: existingExact, reason: reasonExisting }
        ]
      }
    );
    assert.equal(res.allowed, true, `declared exactFiles with non-empty reasons must be accepted: ${JSON.stringify(res)}`);
    assert.deepEqual(res.violations, []);
    assert.deepEqual(res.extensions, [
      { path: newLeaf, reason: reasonNew },
      { path: existingExact, reason: reasonExisting }
    ]);

    const legacy = validateWriteSet(
      ['src/impl.cjs', 'src/ref.cjs', 'src/other.cjs'],
      ['src/impl.cjs'],
      {
        taskRole: 'implementation',
        specReferencedFiles: ['src/ref.cjs'],
        writeSetDeclarations: [
          { path: 'src/ref.cjs', reason: 'Referenced in spec.' },
          { path: 'src/other.cjs', reason: 'Not referenced anywhere.' }
        ]
      }
    );
    assert.equal(legacy.allowed, false);
    assert.deepEqual(legacy.violations, ['src/other.cjs']);
    assert.deepEqual(legacy.extensions, [{ path: 'src/ref.cjs', reason: 'Referenced in spec.' }]);
  });

  await t.test('00576 NS1 (AC1/AC3): validateWriteSet rejects out-of-set exactFile with missing, empty, or whitespace reason', () => {
    const exactPath = 'skills/sdw-run/scripts/runners/base_runner.cjs';
    const cases = [
      { label: 'omitted declaration', decls: [] },
      { label: 'empty reason', decls: [{ path: exactPath, reason: '' }] },
      { label: 'whitespace-only reason', decls: [{ path: exactPath, reason: '   \t  ' }] }
    ];
    for (const c of cases) {
      const res = validateWriteSet(
        ['src/impl.cjs', exactPath],
        ['src/impl.cjs'],
        {
          taskRole: 'implementation',
          specReferencedFiles: [],
          exactFiles: [exactPath],
          writeSetDeclarations: c.decls
        }
      );
      assert.equal(res.allowed, false, `${c.label} must be rejected`);
      assert.deepEqual(res.violations, [exactPath], `${c.label} must list the path in violations`);
      assert.deepEqual(res.extensions, [], `${c.label} must record empty extensions`);
    }
  });

  await t.test('00576 NS2 (AC1/AC3): validateWriteSet rejects unrelated files and .sdw/state/** paths even with non-empty reason', () => {
    const unrelated = 'src/unrelated.cjs';
    const statePath = '.sdw/state/run-1/state.json';
    const res = validateWriteSet(
      ['src/impl.cjs', unrelated, statePath],
      ['src/impl.cjs'],
      {
        taskRole: 'implementation',
        specReferencedFiles: [],
        exactFiles: [statePath],
        writeSetDeclarations: [
          { path: unrelated, reason: 'Claimed unrelated file.' },
          { path: statePath, reason: 'Attempt to touch run state.' }
        ]
      }
    );
    assert.equal(res.allowed, false, 'unrelated and .sdw/state/** paths must be rejected');
    assert.deepEqual(res.violations, [unrelated, statePath]);
    assert.deepEqual(res.extensions, []);
  });

  await t.test('00576 NS3/INV1 (AC1/AC3): role segregation and .sdw/state fencing precede exactFiles extension matching', () => {
    const testPath = 'tests/sdw_config.test.cjs';
    const statePath = '.sdw/state/x.json';
    const validLeaf = 'skills/sdw-run/scripts/runners/base_runner.cjs';
    const res = validateWriteSet(
      [testPath, statePath, validLeaf],
      ['src/impl.cjs'],
      {
        taskRole: 'implementation',
        specReferencedFiles: [],
        exactFiles: [testPath, statePath, validLeaf],
        writeSetDeclarations: [
          { path: testPath, reason: 'Declared in exact files.' },
          { path: statePath, reason: 'Declared in exact files.' },
          { path: validLeaf, reason: 'Needed leaf module.' }
        ]
      }
    );
    assert.equal(res.allowed, false, 'test file and .sdw/state path must be rejected despite exactFiles and declarations');
    assert.deepEqual(res.violations, [testPath, statePath]);
    assert.deepEqual(res.extensions, [{ path: validLeaf, reason: 'Needed leaf module.' }]);
  });

  await t.test('CR-003 regression: validateWriteSet rejects every non-canonical .sdw/state spelling despite exactFiles and declarations', () => {
    const stateVariants = [
      '.sdw/state/leak.json',
      '.sdw/state',
      '.sdw/./state/leak.json',
      '.sdw//state/leak.json',
      '.sdw/state//leak.json',
      '.sdw/state/./leak.json',
      './.sdw/state/leak.json',
      '.sdw\\state\\leak.json',
      'src/../.sdw/state/leak.json',
      '.sdw/state/../state/leak.json',
      '../.sdw/state/leak.json',
      '/.sdw/state/leak.json',
      'C:/.sdw/state/leak.json'
    ];
    for (const variant of stateVariants) {
      const res = validateWriteSet(
        ['src/impl.cjs', variant],
        ['src/impl.cjs'],
        {
          taskRole: 'implementation',
          specReferencedFiles: [variant],
          exactFiles: [variant],
          writeSetDeclarations: [{ path: variant, reason: 'Attempt to touch run state.' }]
        }
      );
      assert.equal(res.allowed, false, `CR-003: variant ${variant} must be rejected`);
      assert.equal(res.violations.length, 1, `CR-003: variant ${variant} must be the sole violation: ${JSON.stringify(res)}`);
      assert.deepEqual(res.extensions, [], `CR-003: variant ${variant} must record no extension`);
    }

    for (const notStatePath of ['src/.sdw/state/leak.json', '.sdw/statefoo/keep.cjs']) {
      const res = validateWriteSet(
        ['src/impl.cjs', notStatePath],
        ['src/impl.cjs'],
        {
          taskRole: 'implementation',
          specReferencedFiles: [],
          exactFiles: [notStatePath],
          writeSetDeclarations: [{ path: notStatePath, reason: 'Declared Exact file outside the run-state directory.' }]
        }
      );
      assert.equal(res.allowed, true, `CR-003: ${notStatePath} is not the project .sdw/state directory and must stay an ordinary declared extension: ${JSON.stringify(res)}`);
      assert.deepEqual(res.extensions, [{ path: notStatePath, reason: 'Declared Exact file outside the run-state directory.' }]);
    }
  });

  await t.test('00576 AC2/AC3: cmdTaskFinish accepts declared new exactFiles with reason and excludes .sdw/state/ and own spec path', () => {
    const exactSpec = `# Exact Files Write-Set Fixture

## Acceptance Criteria
- AC1: The system shall persist the record atomically.

Exact files and symbols:
- \`src/impl.cjs\`: primary target
- \`src/new-leaf.cjs\`: new leaf module not yet in write set
- \`.sdw/state/leak.json\`: state path must remain excluded
- \`.sdw/specs/00420-risk-fixture.md\`: own spec path must remain excluded

## Invariants & Edge Cases
- INV1 (AC1): A record survives an interrupted retry unchanged.

### Negative scenarios
- NS1 (AC1): A duplicate record id written in one attempt must be rejected.
`;
    const root = makeRiskEvidenceRoot(undefined, exactSpec);
    try {
      fs.writeFileSync(path.join(root, 'src', 'new-leaf.cjs'), 'module.exports = { leaf: true };\n', 'utf8');
      fs.mkdirSync(path.join(root, '.sdw', 'state'), { recursive: true });
      fs.writeFileSync(path.join(root, '.sdw', 'state', 'leak.json'), '{}\n', 'utf8');

      // Attempt 1: missing writeSetDeclarations -> rejected, task stays dispatched
      const ev1 = writeRiskEvidence(root, {
        filesChanged: ['src/impl.cjs', 'src/new-leaf.cjs'],
        riskEvidence: { NS1: 'tests/fixture.test.cjs', INV1: 'src/impl.cjs' }
      }, '.sdw/state/ev-attempt1.json');
      const r1 = finishRiskTask(root, ev1);
      assert.notEqual(r1.code, 0, `missing writeSetDeclarations for new exactFile must fail task finish; output=${r1.output}`);
      const s1 = stateManagerEvidence.loadRunState(root, RISK_FIXTURE_RUN_ID);
      assert.deepEqual(s1.steps[4].tasks[RISK_FIXTURE_TASK_ID].writeSetViolations, ['src/new-leaf.cjs']);
      assert.equal(s1.steps[4].dispatch.activeTaskId, RISK_FIXTURE_TASK_ID);

      // Blocked paths: .sdw/state/ and own spec path must still be rejected even with declarations
      const evBlocked = writeRiskEvidence(root, {
        filesChanged: ['src/impl.cjs', '.sdw/state/leak.json', '.sdw/specs/00420-risk-fixture.md'],
        writeSetDeclarations: [
          { path: '.sdw/state/leak.json', reason: 'Trying to modify state path.' },
          { path: '.sdw/specs/00420-risk-fixture.md', reason: 'Trying to modify own spec.' }
        ],
        riskEvidence: { NS1: 'tests/fixture.test.cjs', INV1: 'src/impl.cjs' }
      }, '.sdw/state/ev-blocked.json');
      const rBlocked = finishRiskTask(root, evBlocked);
      assert.notEqual(rBlocked.code, 0, `state and own spec paths must remain rejected; output=${rBlocked.output}`);
      const sBlocked = stateManagerEvidence.loadRunState(root, RISK_FIXTURE_RUN_ID);
      assert.deepEqual(
        sBlocked.steps[4].tasks[RISK_FIXTURE_TASK_ID].writeSetViolations,
        ['.sdw/state/leak.json', '.sdw/specs/00420-risk-fixture.md']
      );

      // Attempt 2: valid declaration for new exactFile -> accepted, extensions recorded, violations cleared
      const reason = 'Declared new Exact module required by AC1.';
      const ev2 = writeRiskEvidence(root, {
        filesChanged: ['src/impl.cjs', 'src/new-leaf.cjs'],
        writeSetDeclarations: [{ path: 'src/new-leaf.cjs', reason }],
        riskEvidence: { NS1: 'tests/fixture.test.cjs', INV1: 'src/impl.cjs' }
      }, '.sdw/state/ev-attempt2.json');
      const r2 = finishRiskTask(root, ev2);
      assert.equal(r2.code, 0, `valid writeSetDeclarations for declared new exactFile must pass task finish; output=${r2.output}`);
      const s2 = stateManagerEvidence.loadRunState(root, RISK_FIXTURE_RUN_ID);
      assert.equal(s2.steps[4].tasks[RISK_FIXTURE_TASK_ID].status, 'completed');
      assert.deepEqual(s2.steps[4].tasks[RISK_FIXTURE_TASK_ID].writeSetExtensions, [{ path: 'src/new-leaf.cjs', reason }]);
      assert.equal(s2.steps[4].tasks[RISK_FIXTURE_TASK_ID].writeSetViolations, undefined);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  await t.test('00576 AC8: orchestrator_protocol.md and evidence-notes.md document Exact files and symbols in writeSetDeclarations guidance', () => {
    const repoRoot = path.resolve(__dirname, '..');
    const protocolText = fs.readFileSync(
      path.join(repoRoot, 'skills', 'sdw-run', 'references', 'orchestrator_protocol.md'),
      'utf8'
    );
    const protocolBullet = protocolText.split('\n').find((line) => line.includes('Write-set gate:'));
    assert.ok(protocolBullet, 'orchestrator_protocol.md must contain a Write-set gate bullet');
    assert.match(protocolBullet, /normative section/i, 'orchestrator_protocol.md must retain normative section reference');
    assert.match(protocolBullet, /Exact files and symbols/i, 'orchestrator_protocol.md must document Exact files and symbols');
    assert.match(protocolBullet, /new(ly)?(?:\s+created)?\s+files?/i, 'orchestrator_protocol.md must mention newly created files');
    assert.match(protocolBullet, /non-empty reason/i, 'orchestrator_protocol.md must require a non-empty reason');

    const notesText = fs.readFileSync(
      path.join(repoRoot, 'skills', 'sdw-run', 'templates', 'evidence-notes.md'),
      'utf8'
    );
    const notesBullet = notesText.split('\n').find((line) => line.includes('`writeSetDeclarations`:'));
    assert.ok(notesBullet, 'evidence-notes.md must contain a writeSetDeclarations bullet');
    assert.match(notesBullet, /normative section/i, 'evidence-notes.md must retain normative section reference');
    assert.match(notesBullet, /Exact files and symbols/i, 'evidence-notes.md must document Exact files and symbols');
    assert.match(notesBullet, /new(ly)?(?:\s+created)?\s+files?/i, 'evidence-notes.md must mention newly created files');
    assert.match(notesBullet, /non-empty reason/i, 'evidence-notes.md must require a non-empty reason');
  });

  await t.test('00576 PR #578 review: validateWriteSet rejects root-collapsing and empty filesChanged entries', () => {
    for (const badPath of ['.', './', './/', 'a/..', '', '   ']) {
      const result = validateWriteSet(
        ['src/impl.cjs', badPath],
        ['src/impl.cjs'],
        { taskRole: 'implementation', exactFiles: [badPath], writeSetDeclarations: [{ path: badPath, reason: 'attempt root bypass' }] }
      );
      assert.equal(result.allowed, false, `must reject filesChanged entry ${JSON.stringify(badPath)}`);
      assert.equal(result.extensions.length, 0, `must not accept extension for ${JSON.stringify(badPath)}`);
      assert.ok(result.violations.length > 0, `must record violation for ${JSON.stringify(badPath)}`);
    }
  });

  // ---------------------------------------------------------------------------
  // 00583: generated task prompts pre-populate riskEvidence with every mapped
  // risk id (matching evidence_validator.cjs riskObligationIds) plus a Risk
  // evidence gate note, while prompts without mapped risks stay unchanged.
  // Nested subtests honor the 00434 top-level test() ceiling.
  // ---------------------------------------------------------------------------
  const evidenceExampleFromSection = (section) => {
    const match = section.match(/```json\n([\s\S]*?)\n```/);
    assert.ok(match, 'Evidence Schema contains a JSON template block');
    return JSON.parse(match[1]);
  };
  const riskTaskWith = (riskObligations, extra = {}) => ({
    id: 'task-risk-impl',
    role: 'implementation',
    title: 'Implement',
    coveredAcs: ['AC1'],
    targetFiles: ['src/a.cjs'],
    riskObligations,
    ...extra
  });
  const mappedRisks = [
    { id: 'INV1', text: 'first invariant holds', acIds: ['AC1'] },
    { id: 'INV2', text: 'second invariant holds', acIds: ['AC1'] },
    { id: 'NS1', text: 'negative scenario is rejected', acIds: ['AC1'] }
  ];

  await t.test('00583 AC1/AC2/NS3: prompt with mapped INV1/INV2/NS1 risks includes riskEvidence keys, placeholder, and gate note (non-turbo)', () => {
    const section = evidenceSectionFor(riskTaskWith(mappedRisks), { enableTestingFeatures: true });
    const example = evidenceExampleFromSection(section);
    assert.deepEqual(Object.keys(example.riskEvidence || {}), ['INV1', 'INV2', 'NS1'],
      'riskEvidence contains exactly the mapped risk ids in order');
    for (const id of ['INV1', 'INV2', 'NS1']) {
      assert.equal(example.riskEvidence[id], '<existing project-relative test or file>::<test name or line>',
        `riskEvidence["${id}"] uses the required placeholder`);
    }
    assert.match(section, /Risk evidence gate:/, 'prompt carries the Risk evidence gate line');
    assert.match(section, /every mapped risk id[\s\S]{0,200}resolvable project-relative pointer/,
      'gate note requires a resolvable project-relative pointer for every mapped risk id');
    assert.match(section, /optional `::testName` or `:line` suffix/, 'gate note documents the optional suffixes');
    assert.ok(!('acEvidence' in example), 'non-turbo prompt has no acEvidence field (NS3)');
    for (const field of ['taskId', 'status', 'acIds', 'filesChanged', 'exactFileWaivers',
      'writeSetDeclarations', 'noChange', 'noChangeReason', 'tests', 'summary']) {
      assert.ok(field in example, `existing evidenceExample field "${field}" is unchanged`);
    }
    assert.equal(example.taskId, 'task-risk-impl');

    const turboSection = evidenceSectionFor(riskTaskWith(mappedRisks, { id: 'task-risk-turbo', turbo: true }), { enableTestingFeatures: true });
    const turboExample = evidenceExampleFromSection(turboSection);
    assert.deepEqual(Object.keys(turboExample.riskEvidence || {}), ['INV1', 'INV2', 'NS1'],
      'turbo prompt also pre-populates the exact riskEvidence keys');
    assert.deepEqual(Object.keys(turboExample.acEvidence || {}), ['AC1'],
      'turbo prompt keeps the existing acEvidence field unchanged');
  });

  await t.test('00583 AC4/NS2/INV5: duplicate trimmed risk ids are emitted once in first-seen order deterministically', () => {
    const task = riskTaskWith([
      { id: ' INV1 ', text: 'first invariant holds', acIds: ['AC1'] },
      { id: 'INV1', text: 'duplicate invariant holds', acIds: ['AC1'] },
      '',
      { id: 'NS1', text: 'negative scenario is rejected', acIds: ['AC1'] },
      { id: ' INV1', text: 'another duplicate invariant', acIds: ['AC1'] },
      { id: 'NS1 ', text: 'duplicate negative scenario', acIds: ['AC1'] },
      { id: 'INV2', text: 'second invariant holds', acIds: ['AC1'] }
    ]);
    const first = evidenceExampleFromSection(evidenceSectionFor(task, { enableTestingFeatures: true }));
    assert.deepEqual(Object.keys(first.riskEvidence || {}), ['INV1', 'NS1', 'INV2'],
      'each unique trimmed risk id appears once in first-seen order and blank entries are ignored');
    const second = evidenceExampleFromSection(evidenceSectionFor(task, { enableTestingFeatures: true }));
    assert.deepEqual(Object.keys(second.riskEvidence || {}), Object.keys(first.riskEvidence || {}),
      're-generating the prompt produces the same riskEvidence keys deterministically');
  });

  await t.test('00583 AC3/NS1: prompt with no mapped risks omits riskEvidence and the gate note', () => {
    const section = evidenceSectionFor(riskTaskWith([]), { enableTestingFeatures: true });
    assert.ok(!section.includes('"riskEvidence"'), 'no-risk prompt omits riskEvidence from the JSON template');
    assert.ok(!section.includes('Risk evidence gate:'), 'no-risk prompt omits the Risk evidence gate line');
    const example = evidenceExampleFromSection(section);
    assert.deepEqual(Object.keys(example), ['taskId', 'status', 'acIds', 'filesChanged',
      'exactFileWaivers', 'writeSetDeclarations', 'noChange', 'noChangeReason', 'tests', 'summary'],
      'no-risk prompt keeps the existing evidenceExample fields unchanged and in order');
  });
});
