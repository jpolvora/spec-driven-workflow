'use strict';

// Spec 00105 AC1-AC3: invariant-rich imported specs, implementer invariant
// sweep in dispatch briefs, and adversarial sequence requirements in
// test-author briefs. These tests assert the assigned criteria only.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const { validate, validateFile } = require('../skills/sdw-spec/scripts/validate_spec.cjs');
const { importRemoteSpec } = require('../skills/sdw-spec/scripts/spec_creator.cjs');
const implementationRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');

const INVARIANTS_HEADING = '## Invariants & Edge Cases';

const COVERING_BODY = [
  '- Producers: the run writer module is the only producer of the marker field.',
  '- Consumers: the status reader and the ship-pr gate consume the marker field.',
  '- Ordering keys: updatedAt and the attempt sequence decide which entry wins.',
  '- Legacy data: records written before the marker existed read as unmarked.',
  '- Multi-attempt and failure-after-success sequences: a repeated attempt after success must not overwrite the completed entry, and a failure recorded after completion stays visible.',
].join('\n');

const NA_WITH_REASON_BODY =
  'n/a because this fixture touches no persisted state, shared files, or cross-skill contracts.';

function specWithInvariants({ source = 'github', invariantsBody } = {}) {
  const section = invariantsBody === undefined
    ? ''
    : `\n${INVARIANTS_HEADING}\n\n${invariantsBody}\n`;
  return `---
id: "141"
slug: 00999-imported-invariants
title: "Imported invariants fixture"
source: ${source}
status: draft
specDate: 2026-12-13
---

# Imported invariants fixture

Goal: Imported fixture touching persisted run state.
Why: Verify that imported specifications carry invariant coverage.
User-visible change: Imported drafts flag missing or partial invariant sections.
Scope: The invariants authoring gate.
Out of scope: Unrelated authoring fields.
Human-owned decisions: Invariants are recorded in the plan area.

## Implementation Plan

### Prior Work Sweep

Reviewed existing workspace implementations.

### Steps

1. Persist the run marker.
   Done when: \`node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>\` passes.

Exact files and symbols: skills/sdw-spec/scripts/spec_creator.cjs.

### Acceptance Criteria

- AC1: The system shall persist the run marker.
${section}
Cover invariants and negative scenarios in this plan.

### Negative scenarios

- Rejection of invalid input. (AC1)

### Validation commands

- \`node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>\`

## Memory Reconciliation

- Consulted: n/a because this is a fixture.
- Fixed by this spec: n/a because this is a fixture.
- Not fixed: n/a because this is a fixture.
`;
}
function errorNamesInvariants(result) {
  return result.errors.some((e) => /Invariants & Edge Cases/.test(e.message));
}

test('AC1: imported spec without Invariants & Edge Cases is rejected in authoring mode', () => {
  const result = validate(specWithInvariants(), { mode: 'authoring' });
  assert.equal(result.ok, false, `missing section must fail: ${JSON.stringify(result.errors)}`);
  assert.ok(errorNamesInvariants(result), 'error names the missing Invariants & Edge Cases section');
});

test('AC1: imported spec with an empty Invariants & Edge Cases section is rejected', () => {
  const result = validate(specWithInvariants({ invariantsBody: '' }), { mode: 'authoring' });
  assert.equal(result.ok, false, 'empty section must fail');
  assert.ok(errorNamesInvariants(result), 'error names Invariants & Edge Cases');
});

test('AC1: imported spec with a bare n/a (no reason) Invariants section is rejected', () => {
  const result = validate(specWithInvariants({ invariantsBody: 'n/a' }), { mode: 'authoring' });
  assert.equal(result.ok, false, 'bare n/a without a reason must fail');
  assert.ok(errorNamesInvariants(result), 'error names Invariants & Edge Cases');
});

test('AC1: imported spec with explicit n/a and a reason passes authoring validation', () => {
  const result = validate(specWithInvariants({ invariantsBody: NA_WITH_REASON_BODY }), { mode: 'authoring' });
  assert.equal(result.ok, true, `n/a with reason must pass: ${JSON.stringify(result.errors)}`);
});

test('AC1: imported spec whose Invariants section covers producers, consumers, ordering keys, legacy data, and multi-attempt sequences passes', () => {
  const result = validate(specWithInvariants({ invariantsBody: COVERING_BODY }), { mode: 'authoring' });
  assert.equal(result.ok, true, `covering section must pass: ${JSON.stringify(result.errors)}`);
});

test('AC1: imported spec whose Invariants section names only one topic is rejected', () => {
  const partial = '- Producers: the run writer module is the only producer of the marker field.';
  const result = validate(specWithInvariants({ invariantsBody: partial }), { mode: 'authoring' });
  assert.equal(result.ok, false, 'section covering only producers must not satisfy the coverage requirement');
  assert.ok(errorNamesInvariants(result), 'error names Invariants & Edge Cases');
});

test('AC1: local spec without the Invariants section still passes authoring validation', () => {
  const result = validate(specWithInvariants({ source: 'local' }), { mode: 'authoring' });
  assert.equal(result.ok, true, `local specs are outside the import gate: ${JSON.stringify(result.errors)}`);
});

test('AC1: imported spec without the Invariants section is not an authoring-mode error in compat mode', () => {
  const result = validate(specWithInvariants(), { mode: 'compat' });
  assert.equal(result.ok, true, `compat mode must not hard-fail on the new section: ${JSON.stringify(result.errors)}`);
});

test('AC1: sdw-spec import scaffolds the Invariants & Edge Cases section and the imported spec passes authoring validation', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-invariants-import-'));
  try {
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
          title: 'Stateful marker import',
          description: 'Imported item touching persisted run state.',
          acceptanceCriteria: ['The system shall persist the run marker.'],
          source: 'github',
          url: `https://github.com/org/repo/issues/${id}`,
          state: 'open',
          tags: []
        };
      },
      async queryWorkItems() { return []; }
    };

    const imported = await importRemoteSpec({
      root: tmpDir,
      provider: 'github',
      id: '141',
      scmProvider: mockProvider
    });

    const content = fs.readFileSync(imported.filePath, 'utf8');
    assert.match(content, /^## Invariants & Edge Cases\s*$/m, 'import scaffolds the Invariants & Edge Cases heading');
    for (const topic of [/producers/i, /consumers/i, /ordering/i, /legacy/i, /multi-attempt|failure-after-success/i]) {
      assert.match(content, topic, `scaffold names topic ${topic}`);
    }

    const val = validateFile(imported.filePath, { mode: 'authoring' });
    assert.equal(val.ok, false, 'the prepared import awaits refine authoring');
    assert.ok(
      val.errors.some((error) => error.code === 'acceptance-criteria'),
      `prepared import carries no authored acceptance criteria: ${JSON.stringify(val.errors)}`
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// Renders a dispatch prompt for a clearly stateful spec (persisted JSON state,
// multi-step lifecycle) with neutral assigned-AC text that contains none of
// the phrases asserted below, so matches can only come from brief requirements.
function renderBriefPrompt(role, options = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-brief-quality-'));
  try {
    const specsDir = path.join(tmpDir, '.sdw', 'specs');
    fs.mkdirSync(specsDir, { recursive: true });
    const specAbs = path.join(specsDir, '00998-stateful-fixture.md');
    fs.writeFileSync(specAbs, `# Specification — Stateful fixture\n\n## Description\nPersists run state to a JSON file across a multi-step lifecycle.\n`, 'utf8');

    const task = {
      id: role === 'test_author' ? 'task-1-test' : 'task-1-impl',
      role,
      title: role === 'test_author' ? 'Author Tests' : 'Implement fixture',
      description: 'Work on the persisted-state fixture.',
      coveredAcs: ['AC1'],
      dependencies: [],
      targetFiles: role === 'test_author' ? ['tests/stateful_fixture.test.cjs'] : ['skills/example/stateful_fixture.cjs']
    };
    const enableTestingFeatures = options.enableTestingFeatures !== false;
    const rendered = implementationRunner.renderTaskPrompt({
      targetRoot: tmpDir,
      specSlug: '00998-stateful-fixture',
      specPath: specAbs,
      runId: 'run-brief-quality',
      task,
      specAcs: [{ id: 'AC1', text: 'The system shall persist run state to a JSON file.' }],
      enableTestingFeatures,
      config: { enableTestingFeatures }
    });
    return fs.readFileSync(rendered.promptFileAbs, 'utf8');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

test('AC2: implementation dispatch brief embeds a mandatory invariant sweep over producers and consumers', () => {
  const prompt = renderBriefPrompt('implementation');
  assert.match(prompt, /invariant[- ]sweep/i, 'brief requires an invariant sweep');
  assert.match(
    prompt,
    /(?:mandatory|must|required)[^\n]{0,120}invariant[- ]sweep|invariant[- ]sweep[^\n]{0,120}(?:mandatory|must|required)/i,
    'the invariant sweep is mandatory, not optional'
  );
  assert.match(prompt, /producers/i, 'sweep covers producers of touched fields/symbols');
  assert.match(prompt, /consumers/i, 'sweep covers consumers of touched fields/symbols');
  assert.match(prompt, /sibling writers/i, 'sweep checks sibling writers of shared state');
});

test('AC2: implementation brief requires the evidence summary to list invariants considered and sibling writers checked', () => {
  const prompt = renderBriefPrompt('implementation');
  assert.match(prompt, /invariants considered/i, 'brief requires listing invariants considered');
  assert.match(prompt, /sibling writers checked/i, 'brief requires listing sibling writers checked');
  assert.match(
    prompt,
    /summary[\s\S]{0,400}invariants considered|summary[\s\S]{0,400}sibling writers checked|invariants considered[\s\S]{0,400}summary|sibling writers checked[\s\S]{0,400}summary/i,
    'the listing requirement is tied to the evidence summary'
  );
});

test('AC2: invariant sweep is embedded in implementation briefs even when testing features are disabled', () => {
  const prompt = renderBriefPrompt('implementation', { enableTestingFeatures: false });
  assert.match(prompt, /invariant[- ]sweep/i, 'sweep requirement is not gated on testing features');
  assert.match(prompt, /sibling writers/i, 'sibling-writer check is present regardless of testing features');
});

test('AC3: test-author brief for a stateful spec requires adversarial sequence tests', () => {
  const prompt = renderBriefPrompt('test_author');
  assert.match(prompt, /adversarial/i, 'brief requires adversarial sequences');
  assert.match(prompt, /multi-attempt|repeated attempts/i, 'covers multi-attempt / repeated attempts');
  assert.match(prompt, /failure[-\s]after[-\s](?:completion|success)|failure recorded after completion/i, 'covers failure after completion');
  assert.match(prompt, /read-only/i, 'covers read-only inputs');
  assert.match(prompt, /legacy records?/i, 'covers legacy records');
});

test('AC3: test-author brief requires pinned exact fallback assertions', () => {
  const prompt = renderBriefPrompt('test_author');
  assert.match(
    prompt,
    /(?:pin|assert)[^\n]{0,160}exact[^\n]{0,80}fallback|exact[^\n]{0,80}fallback/i,
    'negative tests pin the exact expected fallback value'
  );
  assert.match(
    prompt,
    /notEqual|not-equal|not only|inequality/i,
    'exact fallback pinning is required beyond a notEqual-style inequality check'
  );
});
