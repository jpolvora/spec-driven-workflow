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
