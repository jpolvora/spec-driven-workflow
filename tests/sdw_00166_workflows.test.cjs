'use strict';

// 00166 Task 2 (Test Authoring: Workflows & Integration).
// AC9, AC10, AC13 pin the rewrite instruction, the removal of the mechanical
// --to-dual-layer / migrateLegacyToDualLayer conversion surface, and the
// canonical-format documentation. These are TDD RED assertions: the rewrite
// step and canonical documentation do not exist yet, and sdw_spec.cjs still
// parses and advertises --to-dual-layer.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const SDW_SPEC_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-spec', 'scripts', 'sdw_spec.cjs');
const SPEC_CREATOR = path.join(REPO_ROOT, 'skills', 'sdw-spec', 'scripts', 'spec_creator.cjs');
const SDW_SPEC_SKILL = path.join(REPO_ROOT, 'skills', 'sdw-spec', 'SKILL.md');
const SPEC_STANDARD = path.join(REPO_ROOT, 'skills', 'sdw-spec', 'references', 'spec_standard.md');
const SCM_CONTRACT = path.join(REPO_ROOT, 'skills', 'sdw-spec', 'references', 'scm_contract.md');
const SHIP_PROTOCOL = path.join(REPO_ROOT, 'skills', 'sdw-ship-pr', 'references', 'ship_protocol.md');
const GLOSSARY = path.join(REPO_ROOT, 'GLOSSARY.md');

const sdwSpec = require(SDW_SPEC_SCRIPT);
const specCreator = require(SPEC_CREATOR);

const REWRITE = 'rewrite the spec using the dual-layer spec format';
const PLAN_HEADING = '## Implementation Plan';
const RETIRED_A1 = '## Part 1 — For humans';
const RETIRED_A2 = '## Part 2 — For the implementing agent';

function read(file) {
  return fs.readFileSync(file, 'utf8');
}

function helpOutput() {
  const proc = spawnSync(process.execPath, [SDW_SPEC_SCRIPT, '--help'], { encoding: 'utf8' });
  assert.equal(proc.status, 0, `sdw-spec --help must exit 0: ${proc.stderr || ''}`);
  return `${proc.stdout || ''}${proc.stderr || ''}`;
}

// --- AC9: explicit LLM rewrite dispatch -----------------------------------

test('AC9: sdw-spec skill documents a full-document authoring rewrite when the user orders the dual-layer rewrite', () => {
  const skill = read(SDW_SPEC_SKILL);
  assert.ok(skill.includes(REWRITE), `sdw-spec/SKILL.md must name the exact rewrite instruction "${REWRITE}"`);
  assert.match(skill, /refine/i, 'the rewrite must dispatch the refine authoring role');
  assert.match(skill, /entire|whole|every section/i, 'the rewrite must read every section of the existing specification');
  assert.match(skill, /sdw-spec sync/i, 'the host must run sdw-spec sync after writing the rewritten document');
});

test('AC9 negative: the rewrite instruction is an LLM authoring pass, not the removed mechanical conversion flag', () => {
  const skill = read(SDW_SPEC_SKILL);
  assert.doesNotMatch(skill, /--to-dual-layer/, 'the rewrite step must not instruct users to run the retired conversion flag');
});

// --- AC10: remove --to-dual-layer and migrateLegacyToDualLayer -------------

test('AC10: parseArgs no longer turns --to-dual-layer into an option (exact fallback: absent/false)', () => {
  const flags = ['--to-dual-layer', '--to-dual-layer=true', '--to-dual-layer=false'];
  for (const flag of flags) {
    const parsed = sdwSpec.parseArgs(['update', '00166-fixture', flag]);
    assert.ok(!parsed.toDualLayer, `${flag} must not set a toDualLayer option; got ${JSON.stringify(parsed.toDualLayer)}`);
  }
});

test('AC10: help output no longer advertises --to-dual-layer', () => {
  const output = helpOutput();
  assert.ok(!output.includes('--to-dual-layer'), `help must not list --to-dual-layer, got: ${output}`);
});

test('AC10 source: the conversion option and migration symbol are absent from the CLI surface', () => {
  const cli = read(SDW_SPEC_SCRIPT);
  assert.ok(!cli.includes('--to-dual-layer'), 'sdw_spec.cjs must not parse or document --to-dual-layer');
  const creator = read(SPEC_CREATOR);
  assert.ok(!creator.includes('migrateLegacyToDualLayer'), 'spec_creator.cjs must not define the migration path');
  assert.equal(specCreator.migrateLegacyToDualLayer, undefined, 'spec_creator.cjs must not export the migration path');
});

// --- AC13: canonical format and rewrite instruction are documented --------

test('AC13: spec_standard.md documents the one canonical format and drops retired headings and the conversion flag', () => {
  const doc = read(SPEC_STANDARD);
  assert.ok(doc.includes(PLAN_HEADING), 'spec_standard.md must document the exact ## Implementation Plan heading');
  assert.ok(doc.includes(REWRITE), 'spec_standard.md must document the explicit rewrite instruction');
  assert.ok(!doc.includes(RETIRED_A1), 'spec_standard.md must not pin the retired Part 1 heading as a format marker');
  assert.ok(!doc.includes(RETIRED_A2), 'spec_standard.md must not pin the retired Part 2 heading as a format marker');
  assert.ok(!doc.includes('--to-dual-layer'), 'spec_standard.md must not document the removed conversion flag');
});

test('AC13: GLOSSARY.md uses title-led and ## Implementation Plan vocabulary for the spec areas', () => {
  const glossary = read(GLOSSARY);
  assert.ok(glossary.includes(PLAN_HEADING), 'GLOSSARY.md must name ## Implementation Plan as the agent area');
  assert.ok(glossary.includes(REWRITE), `GLOSSARY.md must name the explicit rewrite instruction "${REWRITE}"`);
  assert.ok(!glossary.includes(RETIRED_A1), 'GLOSSARY.md must not define Area 1 by the retired Part 1 heading');
  assert.ok(!glossary.includes(RETIRED_A2), 'GLOSSARY.md must not define Area 2 by the retired Part 2 heading');
});

test('AC13: SCM contract and ship protocol use canonical area vocabulary, not retired Part headings', () => {
  for (const [label, file] of [['scm_contract.md', SCM_CONTRACT], ['ship_protocol.md', SHIP_PROTOCOL]]) {
    const doc = read(file);
    assert.ok(!doc.includes('Part 1') && !doc.includes('Part 2'), `${label} must not present retired Part 1/Part 2 headings as current format`);
  }
});

test('AC13: sdw-spec/SKILL.md no longer describes spec authoring via retired Part headings', () => {
  const skill = read(SDW_SPEC_SKILL);
  const lower = skill.toLowerCase();
  assert.ok(!lower.includes('part 1 for humans'), 'SKILL.md must not describe the human area as "Part 1 for humans"');
  assert.ok(!lower.includes('part 2 for the implementing agent'), 'SKILL.md must not describe the agent area as "Part 2 for the implementing agent"');
});
