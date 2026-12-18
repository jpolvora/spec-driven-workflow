'use strict';

// 00166 Task 2 (Test Authoring: Workflows & Integration).
// AC16 pins that sdw-project reads only frontmatter metadata, slug, title and
// area hints from a specification, and that constitution body prose comes only
// from agent-authored prose. These are TDD RED assertions: parseSpecFile()
// still lifts Summary/Description body text into summary/detail/currentState.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const REPO_ROOT = path.resolve(__dirname, '..');
const sdwProject = require(path.join(REPO_ROOT, 'skills', 'sdw-project', 'scripts', 'sdw_project.cjs'));

const CANONICAL_TOKEN = 'CANONICAL_BODY_TOKEN_00166';
const LEGACY_SUMMARY_TOKEN = 'LEGACY_SUMMARY_TOKEN_00166';
const LEGACY_DETAIL_TOKEN = 'LEGACY_DETAIL_TOKEN_00166';

function frontmatter() {
  return [
    '---', 'id: "166"', 'title: "Project body independence fixture"',
    'source: local', 'status: implemented', 'specDate: 2026-01-01', '---', '',
  ].join('\n');
}

function canonicalBody() {
  return [
    frontmatter(),
    '# Project body independence fixture',
    '',
    `Goal: ${CANONICAL_TOKEN} is the canonical body prose.`,
    '',
    '## Implementation Plan',
    '',
    '### Steps',
    '',
    '1. Fold the specification.',
    '   Done when: no body prose is read.',
    '',
    '- AC1: The system shall fold by metadata only.',
    '',
    '- Area: sdw-spec',
  ].join('\n');
}

function legacyBody() {
  return [
    frontmatter(),
    '# Specification — Project body independence fixture',
    '',
    '## Summary',
    '',
    `${LEGACY_SUMMARY_TOKEN} is the legacy summary prose.`,
    '',
    '## Description',
    '',
    `${LEGACY_DETAIL_TOKEN} is the legacy detail prose.`,
    '',
    '## Acceptance Criteria',
    '',
    '- AC1: The system shall fold by metadata only.',
    '',
    '## Notes',
    '',
    '- Area: sdw-spec',
  ].join('\n');
}

function makeProject(t, body, filename) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), '00166-project-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const specFile = path.join(specsDir, filename);
  fs.writeFileSync(specFile, body, 'utf8');
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    constitution: { enabled: true },
  }, null, 2) + '\n', 'utf8');
  return { root, specsDir, specFile };
}

function withoutIdentity(record) {
  const { slug, filePath, ...rest } = record;
  return rest;
}

// --- AC16: only metadata, slug, title and area hints are read -------------

test('AC16: two specs with identical metadata but different body shapes produce identical parsed fold inputs', (t) => {
  const a = makeProject(t, canonicalBody(), '00166-alpha.md');
  const b = makeProject(t, legacyBody(), '00166-beta.md');
  const listA = sdwProject.listImplementedSpecs(a.specsDir);
  const listB = sdwProject.listImplementedSpecs(b.specsDir);
  assert.equal(listA.length, 1, 'canonical spec is listed once');
  assert.equal(listB.length, 1, 'legacy-shape spec is listed once');
  assert.deepEqual(withoutIdentity(listA[0]), withoutIdentity(listB[0]), 'body shape must not change the fold input');
});

test('AC16: no specification body prose leaks into the parsed record', (t) => {
  const legacy = makeProject(t, legacyBody(), '00166-beta.md');
  const record = sdwProject.listImplementedSpecs(legacy.specsDir)[0];
  const serialized = JSON.stringify(record);
  assert.ok(!serialized.includes(LEGACY_SUMMARY_TOKEN), 'the ## Summary body text must not be read');
  assert.ok(!serialized.includes(LEGACY_DETAIL_TOKEN), 'the ## Description body text must not be read');

  const canonical = makeProject(t, canonicalBody(), '00166-alpha.md');
  const canonicalRecord = sdwProject.listImplementedSpecs(canonical.specsDir)[0];
  assert.ok(!JSON.stringify(canonicalRecord).includes(CANONICAL_TOKEN), 'canonical human prose must not be read');
});

test('AC16: the area hint and metadata still survive the reduced spec read', (t) => {
  const canonical = makeProject(t, canonicalBody(), '00166-alpha.md');
  const record = sdwProject.listImplementedSpecs(canonical.specsDir)[0];
  assert.equal(record.area, 'sdw-spec', 'the Notes - Area: hint is still read by metadata');
  assert.equal(record.title, 'Project body independence fixture', 'frontmatter title is still read');
  assert.equal(record.status, 'implemented', 'frontmatter status is still read');
  assert.equal(record.specDate, '2026-01-01', 'frontmatter specDate is still read');
});

test('AC16 read-only: listing implemented specs never rewrites the specification', (t) => {
  const project = makeProject(t, legacyBody(), '00166-beta.md');
  const before = fs.readFileSync(project.specFile, 'utf8');
  sdwProject.listImplementedSpecs(project.specsDir);
  assert.equal(fs.readFileSync(project.specFile, 'utf8'), before, 'the spec file stays byte-identical');
});

test('AC16: constitution body content is not derived from specification body prose', (t) => {
  const legacy = makeProject(t, legacyBody(), '00166-beta.md');
  const rawConfig = JSON.parse(fs.readFileSync(path.join(legacy.root, '.sdw', 'config.json'), 'utf8'));
  const paths = sdwProject.resolveConstitutionConfig(legacy.root, rawConfig);
  const orderedSpecs = sdwProject.listImplementedSpecs(paths.specsDir);
  const built = sdwProject.buildConstitution({
    root: legacy.root, paths, orderedSpecs, agentBlocks: new Map(),
  });
  const generated = [...built.files.values()].join('\n');
  assert.ok(!generated.includes(LEGACY_SUMMARY_TOKEN), 'no machine summary may be lifted from the spec body');
  assert.ok(!generated.includes(LEGACY_DETAIL_TOKEN), 'no reconstructive detail may be lifted from the spec body');
});
