'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const implementationRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');
const { validateEvidence } = require('../skills/sdw-run/scripts/evidence_validator.cjs');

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
