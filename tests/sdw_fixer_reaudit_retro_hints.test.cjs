'use strict';

// Spec 00105 AC4-AC6: post-fix producer/consumer re-audit in fixer briefs,
// retro candidate invariant/consumer hints lifted by sdw-spec import into
// the Invariants & Edge Cases section, and consistent documentation of the
// new section and brief requirements. These tests assert the assigned
// criteria only.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const REPO_ROOT = path.resolve(__dirname, '..');

const reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');
const validateCandidates = require('../skills/sdw-retro/scripts/validate_candidates.cjs');
const { importRemoteSpec } = require('../skills/sdw-spec/scripts/spec_creator.cjs');
const { validateFile } = require('../skills/sdw-spec/scripts/validate_spec.cjs');

function readRepoFile(relative) {
  return fs.readFileSync(path.join(REPO_ROOT, relative), 'utf8');
}

// ---------------------------------------------------------------------------
// AC4: fixer brief post-fix producer/consumer re-audit + regression test
// per finding. The findings below are derived from the named sibling writer
// outside the producer file itself (sdw-ship-pr consumes the run-state
// writer's updatedAt ordering key), the round-2..4 chain class from spec
// 00101 in the spec evidence.
// ---------------------------------------------------------------------------

function buildFixerPrompt() {
  assert.equal(typeof reviewEvaluator.buildFixerPrompt, 'function', 'buildFixerPrompt must be exported');
  return reviewEvaluator.buildFixerPrompt({
    slug: '00105-us-141-improve-spec-brief-quality-so-im',
    runId: 'run-test-00105',
    iteration: 2,
    findings: [
      {
        id: 'CR-001',
        defectClass: 'stale-ordering-key',
        file: 'skills/sdw-run/scripts/run_state.cjs',
        line: 120,
        evidence: 'Selection flips when the mtime changes but updatedAt does not; sdw-ship-pr is the sibling writer of the same state file.',
        suggestedFix: null,
        otherLocations: ['skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs'],
        severity: 'critical'
      },
      {
        id: 'CR-002',
        defectClass: 'display-mutation',
        file: 'skills/sdw-run/scripts/run_state.cjs',
        line: 240,
        evidence: 'The display command rewrites updatedAt on a read-only path.',
        suggestedFix: null,
        otherLocations: [],
        severity: 'warning'
      }
    ],
    targetFiles: ['skills/sdw-run/scripts/run_state.cjs'],
    skillsRoot: 'skills',
    instructions: '',
    traps: []
  });
}

test('AC4: fixer brief requires a post-fix re-audit of producers and consumers of every changed field/behavior', () => {
  const prompt = buildFixerPrompt();
  assert.match(prompt, /(?:re-audit|re-check)/i, 'brief requires a post-fix re-audit / re-check');
  assert.match(
    prompt,
    /(?:re-audit|re-check)[\s\S]{0,400}producers?[\s\S]{0,200}consumers?|producers?[\s\S]{0,200}consumers?[\s\S]{0,400}(?:re-audit|re-check)/i,
    'the re-audit covers producers and consumers of the changed field/behavior, scoped to the fix delta'
  );
  assert.match(
    prompt,
    /(?:changed|fix(?:ed)?|delta)[^\n]{0,160}(?:producers?|consumers?)|(?:producers?|consumers?)[^\n]{0,160}(?:changed|fix(?:ed)?|delta)/i,
    'the re-audit is scoped to the fields/behaviors changed by the fix, not the whole repo'
  );
});

test('AC4: fixer brief requires a regression test per finding', () => {
  const prompt = buildFixerPrompt();
  assert.match(
    prompt,
    /regression tests?[^\n]{0,160}per finding|per finding[^\n]{0,160}regression tests?/i,
    'brief requires one regression test per finding (permitted regression tests alone do not satisfy this)'
  );
});

test('AC4: fixer brief requires the evidence summary to state which neighboring writers/consumers were re-checked', () => {
  const prompt = buildFixerPrompt();
  assert.match(prompt, /summary/i, 'brief requires an evidence summary statement');
  assert.match(
    prompt,
    /(?:neighboring|neighbouring|sibling)[^\n]{0,120}(?:writers?|consumers?|producers?)|(?:producers?|consumers?|writers?)[^\n]{0,120}(?:re-checked|re-audited|rechecked|reaudited)/i,
    'summary must name the neighboring writers/consumers that were re-checked'
  );
  assert.match(
    prompt,
    /summary[\s\S]{0,600}(?:re-checked|re-audited|rechecked|reaudited)|(?:re-checked|re-audited|rechecked|reaudited)[\s\S]{0,300}summary/i,
    'the re-checked statement is tied to the evidence summary'
  );
});

// ---------------------------------------------------------------------------
// AC5: retro candidate contract carries optional invariant/consumer hints
// that sdw-spec import lifts into the enriched Invariants section.
// ---------------------------------------------------------------------------

const INVARIANTS_TOUCHED = ['updatedAt ordering across run-state writers'];
const KNOWN_CONSUMERS = ['sdw-ship-pr run-state reader'];

function makeCandidateWorkspace(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-retro-hints-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.writeFileSync(path.join(root, 'evidence.txt'), 'run evidence\n', 'utf8');
  return root;
}

function candidateWithHints(overrides = {}) {
  return {
    id: 'CAND-001',
    title: 'Run-state ordering flips latest-run selection',
    severity: 'high',
    category: 'automated-check',
    targetScope: 'upstream',
    evidence: { artifact: 'evidence.txt', ref: '#L1' },
    proposedChange: { target: '.sdw/specs/00106-run-state-ordering.md' },
    invariantsTouched: [...INVARIANTS_TOUCHED],
    knownConsumers: [...KNOWN_CONSUMERS],
    ...overrides
  };
}

test('AC5: retro candidate contract documents optional invariantsTouched and knownConsumers hints lifted into the Invariants section on import', () => {
  const contract = readRepoFile('skills/sdw-retro/references/candidate_contract.md');
  assert.match(contract, /invariantsTouched/, 'contract names the invariantsTouched hint field');
  assert.match(contract, /knownConsumers/, 'contract names the knownConsumers hint field');
  assert.match(contract, /optional/i, 'the hint fields are documented as optional');
  assert.match(
    contract,
    /(?:invariantsTouched|knownConsumers)[\s\S]{0,600}(?:import|lift)[\s\S]{0,200}Invariants & Edge Cases|Invariants & Edge Cases[\s\S]{0,400}(?:invariantsTouched|knownConsumers)/,
    'contract states sdw-spec import lifts the hints into the Invariants & Edge Cases section'
  );
});

test('AC5: candidate validator accepts hint-carrying candidates and carries the exact hints through', (t) => {
  const root = makeCandidateWorkspace(t);
  const result = validateCandidates.validateCandidates([candidateWithHints()], { root });
  assert.equal(result.valid, true, `hint-carrying candidate must be valid: ${JSON.stringify(result.rejected)}`);
  assert.equal(result.accepted.length, 1, 'exactly one candidate is accepted');
  assert.equal(result.rejected.length, 0, 'no candidate is rejected');
  assert.deepEqual(result.accepted[0].invariantsTouched, INVARIANTS_TOUCHED, 'invariantsTouched is carried exactly');
  assert.deepEqual(result.accepted[0].knownConsumers, KNOWN_CONSUMERS, 'knownConsumers is carried exactly');
});

test('AC5: candidate validator rejects malformed hints with the exact fallback of zero accepted', (t) => {
  const root = makeCandidateWorkspace(t);

  const stringHint = validateCandidates.validateCandidate(
    candidateWithHints({ invariantsTouched: 'updatedAt ordering across run-state writers' }),
    { root }
  );
  assert.equal(stringHint.valid, false, 'a non-array invariantsTouched hint must be rejected');
  assert.ok(
    stringHint.errors.some((e) => /invariantsTouched/.test(e.field || '') || /invariantsTouched/.test(e.message || '')),
    'rejection names the invariantsTouched field'
  );

  const badConsumers = validateCandidates.validateCandidates(
    [candidateWithHints({ id: 'CAND-002', knownConsumers: [''] })],
    { root }
  );
  assert.equal(badConsumers.valid, false, 'an empty knownConsumers entry must be rejected');
  assert.equal(badConsumers.accepted.length, 0, 'exact fallback: zero accepted');
  assert.equal(badConsumers.rejected.length, 1, 'exact fallback: exactly one rejected');
});

test('AC5: candidate without hints remains valid (hints are optional, exact fallback is acceptance)', (t) => {
  const root = makeCandidateWorkspace(t);
  const bare = candidateWithHints();
  delete bare.invariantsTouched;
  delete bare.knownConsumers;
  const result = validateCandidates.validateCandidates([bare], { root });
  assert.equal(result.valid, true, `hint-free candidate must stay valid: ${JSON.stringify(result.rejected)}`);
  assert.equal(result.accepted.length, 1, 'exact fallback: exactly one accepted');
  assert.equal(result.rejected.length, 0, 'exact fallback: zero rejected');
});

test('AC5: sdw-spec import lifts retro hints into the Invariants & Edge Cases section and the spec passes authoring validation', async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-import-hints-'));
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));
  const sdwDir = path.join(tmpDir, '.sdw');
  fs.mkdirSync(path.join(sdwDir, 'specs'), { recursive: true });
  fs.mkdirSync(path.join(sdwDir, 'state'), { recursive: true });
  fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    stateDir: '{projectRoot}/.sdw/state',
    scoreMin: 8
  }, null, 2), 'utf8');

  const mockProvider = {
    async fetchWorkItem(id) {
      return {
        id: String(id),
        title: 'Run-state ordering import',
        description: 'Imported item touching persisted run state shared across skills.',
        acceptanceCriteria: ['The system shall keep latest-run selection stable.'],
        source: 'github',
        url: `https://github.com/org/repo/issues/${id}`,
        state: 'open',
        tags: [],
        invariantsTouched: [...INVARIANTS_TOUCHED],
        knownConsumers: [...KNOWN_CONSUMERS]
      };
    },
    async queryWorkItems() { return []; }
  };

  const imported = await importRemoteSpec({
    root: tmpDir,
    provider: 'github',
    id: '142',
    scmProvider: mockProvider,
    invariantsTouched: [...INVARIANTS_TOUCHED],
    knownConsumers: [...KNOWN_CONSUMERS],
    candidate: { invariantsTouched: [...INVARIANTS_TOUCHED], knownConsumers: [...KNOWN_CONSUMERS] }
  });

  const content = fs.readFileSync(imported.filePath, 'utf8');
  const sectionMatch = content.match(/## Invariants & Edge Cases([\s\S]*?)(?=\n## |$)/);
  assert.ok(sectionMatch, 'imported spec carries the Invariants & Edge Cases section');
  assert.ok(
    sectionMatch[1].includes(INVARIANTS_TOUCHED[0]),
    `invariants hint is lifted verbatim into the section: ${sectionMatch[1]}`
  );
  assert.ok(
    sectionMatch[1].includes(KNOWN_CONSUMERS[0]),
    `known-consumers hint is lifted verbatim into the section: ${sectionMatch[1]}`
  );

  const val = validateFile(imported.filePath, { mode: 'authoring' });
  assert.equal(val.ok, false, 'the prepared import awaits refine authoring');
  assert.ok(
    val.errors.some((error) => error.code === 'acceptance-criteria'),
    `prepared import carries no authored acceptance criteria: ${JSON.stringify(val.errors)}`
  );
});

// ---------------------------------------------------------------------------
// AC6: consistent documentation across spec_standard.md,
// orchestrator_protocol.md, affected SKILL.md files, and FEATURES.md.
// ---------------------------------------------------------------------------

test('AC6: spec_standard.md describes retro hints lifted into the Invariants section on import', () => {
  const standard = readRepoFile('skills/sdw-spec/references/spec_standard.md');
  assert.match(standard, /## Invariants & Edge Cases/, 'standard requires the Invariants & Edge Cases section');
  assert.match(standard, /invariantsTouched/, 'standard names the invariantsTouched retro hint');
  assert.match(standard, /knownConsumers/, 'standard names the knownConsumers retro hint');
  assert.match(
    standard,
    /(?:invariantsTouched|knownConsumers|retro)[\s\S]{0,300}(?:import|lift)/i,
    'standard states import lifts retro hints into the section'
  );
});

test('AC6: orchestrator_protocol.md describes the fixer post-fix re-audit, regression test per finding, and summary re-check statement', () => {
  const protocol = readRepoFile('skills/sdw-run/references/orchestrator_protocol.md');
  assert.match(protocol, /(?:re-audit|re-check)/i, 'protocol requires the fixer post-fix re-audit');
  assert.match(protocol, /producers?/i, 'protocol re-audit covers producers');
  assert.match(protocol, /consumers?/i, 'protocol re-audit covers consumers');
  assert.match(
    protocol,
    /regression tests?[^\n]{0,160}per finding|per finding[^\n]{0,160}regression tests?/i,
    'protocol requires a regression test per finding'
  );
  assert.match(
    protocol,
    /summary[\s\S]{0,600}(?:re-checked|re-audited|neighboring|sibling)/i,
    'protocol requires the fixer evidence summary to state neighboring writers/consumers re-checked'
  );
});

test('AC6: affected SKILL.md files describe the new section and brief requirements', () => {
  const runSkill = readRepoFile('skills/sdw-run/SKILL.md');
  assert.match(runSkill, /(?:re-audit|re-check)/i, 'sdw-run SKILL.md describes the fixer post-fix re-audit');
  assert.match(
    runSkill,
    /regression tests?[^\n]{0,160}per finding|per finding[^\n]{0,160}regression tests?/i,
    'sdw-run SKILL.md requires a regression test per finding'
  );

  const specSkill = readRepoFile('skills/sdw-spec/SKILL.md');
  assert.match(specSkill, /Invariants & Edge Cases/, 'sdw-spec SKILL.md names the Invariants & Edge Cases section');
  assert.match(
    specSkill,
    /(?:invariantsTouched|knownConsumers|retro[\s\S]{0,120}hints?)/i,
    'sdw-spec SKILL.md describes retro invariant/consumer hints lifted on import'
  );

  const retroSkill = readRepoFile('skills/sdw-retro/SKILL.md');
  assert.match(retroSkill, /invariantsTouched/, 'sdw-retro SKILL.md names the invariantsTouched hint');
  assert.match(retroSkill, /knownConsumers/, 'sdw-retro SKILL.md names the knownConsumers hint');
});

test('AC6: FEATURES.md describes the fixer re-audit and retro-hint import lift', () => {
  const features = readRepoFile('FEATURES.md');
  assert.match(features, /(?:re-audit|re-check)/i, 'FEATURES.md describes the post-fix re-audit');
  assert.match(
    features,
    /regression tests?[^\n]{0,160}per finding|per finding[^\n]{0,160}regression tests?/i,
    'FEATURES.md requires a regression test per finding'
  );
  assert.match(features, /invariantsTouched/, 'FEATURES.md names the invariantsTouched retro hint');
  assert.match(features, /knownConsumers/, 'FEATURES.md names the knownConsumers retro hint');
  assert.match(
    features,
    /(?:invariantsTouched|knownConsumers)[\s\S]{0,400}(?:import|lift)[\s\S]{0,200}Invariants & Edge Cases|Invariants & Edge Cases[\s\S]{0,400}(?:invariantsTouched|knownConsumers)/,
    'FEATURES.md states import lifts the retro hints into the Invariants & Edge Cases section'
  );
});
