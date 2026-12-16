'use strict';

// 00166 Task 3 (Test Authoring: Constitution Body Independence).
// AC17 pins that the legacy specification-body readers are removed from
// sdw_project.cjs. These are TDD RED assertions: the helpers still exist and
// are still exported. No production file is touched here.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const REPO_ROOT = path.resolve(__dirname, '..');
const PROJECT_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-project', 'scripts', 'sdw_project.cjs');
const source = fs.readFileSync(PROJECT_SCRIPT, 'utf8');
const sdwProject = require(PROJECT_SCRIPT);

const REMOVED_HELPERS = [
  'dualLayerBounds',
  'extractDualArea1CurrentState',
  'extractSpecDetail',
  'classifyDetailHeading',
  'extractSectionText',
  'summaryLead',
  'areaDetailLines'
];

// --- AC17: the named parsing helpers are gone -----------------------------

test('AC17 source: every named legacy spec-body helper is absent from sdw_project.cjs', () => {
  for (const name of REMOVED_HELPERS) {
    assert.ok(!source.includes(name), `${name} must not be declared, called, or exported by sdw_project.cjs`);
  }
});

test('AC17 source: no retired "Specification —" / Summary / Description body anchors remain', () => {
  assert.ok(!/^#\s+Specification\s+—/m.test(source), 'the retired "# Specification —" body anchor must be gone');
  assert.ok(!source.includes('DUAL_AREA1_HEADING'), 'the retired dual-layer Area 1 heading constant must be gone');
  assert.ok(!source.includes('DUAL_AREA2_HEADING'), 'the retired dual-layer Area 2 heading constant must be gone');
});

test('AC17 module surface: the spec-body detail helpers are not exported', () => {
  for (const name of ['extractSpecDetail', 'summaryLead', 'areaDetailLines', 'dualLayerBounds', 'classifyDetailHeading', 'extractSectionText', 'extractDualArea1CurrentState']) {
    assert.equal(sdwProject[name], undefined, `${name} must not be part of the sdw_project.cjs export surface`);
  }
});

// --- AC17: areaSummary / areaProse no longer fall back to spec body -------

test('AC17 behavioral: a legacy spec body contributes no summary or detail to the folded constitution', (t) => {
  const root = fs.mkdtempSync(path.join(require('node:os').tmpdir(), '00166-ac17-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });

  const token = 'LEGACY_BODY_TOKEN_00166_AC17';
  const spec = [
    '---', 'id: "00001"', 'slug: 00001-legacy-body-166', 'title: Legacy body fixture',
    'source: local', 'status: implemented', 'specDate: 2026-01-01', '---', '',
    '# Specification — Legacy body fixture', '',
    '## Summary', '', `${token} is the legacy summary lead.`, '',
    '## Description', '', `- ${token} is a legacy requirement bullet.`, '',
    '## Acceptance Criteria', '', `- AC1: The system shall expose ${token}.`, '',
    '## Notes', '', '- Area: alpha-166', ''
  ].join('\n');
  fs.writeFileSync(path.join(specsDir, '00001-legacy-body-166.md'), spec, 'utf8');
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    constitution: { enabled: true }
  }, null, 2) + '\n', 'utf8');

  const rawConfig = JSON.parse(fs.readFileSync(path.join(root, '.sdw', 'config.json'), 'utf8'));
  const paths = sdwProject.resolveConstitutionConfig(root, rawConfig);
  const orderedSpecs = sdwProject.listImplementedSpecs(paths.specsDir);
  assert.equal(orderedSpecs.length, 1, 'the implemented spec is still listed');
  const built = sdwProject.buildConstitution({ root, paths, orderedSpecs, agentBlocks: new Map() });
  const generated = [...built.files.values()].join('\n');
  assert.ok(!generated.includes(token), 'no spec-body prose may re-enter the constitution through areaSummary/areaProse');
});
