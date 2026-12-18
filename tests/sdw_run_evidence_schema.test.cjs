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
