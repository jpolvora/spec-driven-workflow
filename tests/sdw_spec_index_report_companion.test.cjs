'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const {
  parseSpecFilename,
  scanSpecsDir,
  findSpecGroupFiles,
} = require('../skills/sdw-spec/scripts/spec_index.cjs');

const SPEC = [
  '---',
  'id: "38"',
  'slug: 00038-foo',
  'title: "Foo"',
  'status: draft',
  'specDate: 2026-12-15',
  '---',
  '# Specification — Foo',
  '',
  '## Acceptance Criteria',
  '',
  '- AC1: When foo runs, the system shall bar.',
  '',
].join('\n');

function workspace() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-spec-index-'));
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.writeFileSync(path.join(specsDir, '00038-foo.md'), SPEC);
  fs.writeFileSync(path.join(specsDir, '00038-foo-report.md'), '# Delivery Report - Foo\n');
  return { root, specsDir };
}

test('report companion: parseSpecFilename rejects a -report.md companion', () => {
  assert.equal(parseSpecFilename('00038-foo-report.md'), null);
  assert.equal(parseSpecFilename('00038-v01-foo-report.md'), null);
  assert.ok(parseSpecFilename('00038-foo.md'));
  assert.ok(parseSpecFilename('00038-v01-foo.md'));
});

test('report companion: scanSpecsDir does not register the companion as a specification', () => {
  const { root } = workspace();
  try {
    const slugs = scanSpecsDir({ root }).map((entry) => entry.slug);
    assert.deepEqual(slugs, ['00038-foo']);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('report companion: a prefix key resolves to the specification, not the companion', () => {
  const { root, specsDir } = workspace();
  try {
    const group = findSpecGroupFiles(specsDir, '00038');
    assert.ok(group);
    assert.deepEqual(group.files.map((file) => file.filename), ['00038-foo.md']);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
