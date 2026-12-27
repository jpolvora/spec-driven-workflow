'use strict';

// Review-fix round 1 regressions for spec 00105:
// CR-001 retro hints reachable through the shipped sdw-spec CLI,
// CR-002 untouched import scaffold prompts flagged by validation,
// CR-003 sdw-rules audit-spec mirrors the invariants applicability signal.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const sdwSpec = require('../skills/sdw-spec/scripts/sdw_spec.cjs');
const { importRemoteSpec } = require('../skills/sdw-spec/scripts/spec_creator.cjs');
const { validate, validateFile } = require('../skills/sdw-spec/scripts/validate_spec.cjs');
const sdwRules = require('../skills/sdw-rules/scripts/sdw_rules.cjs');

const INVARIANTS_HEADING = '## Invariants & Edge Cases';
const CANDIDATE_INVARIANTS = ['candidate invariant: updatedAt ordering across run-state writers'];
const CANDIDATE_CONSUMERS = ['candidate consumer: sdw-ship-pr run-state reader'];

function makeWorkspace(t) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-fix-round1-'));
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));
  const sdwDir = path.join(tmpDir, '.sdw');
  fs.mkdirSync(path.join(sdwDir, 'specs'), { recursive: true });
  fs.mkdirSync(path.join(sdwDir, 'state'), { recursive: true });
  fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    stateDir: '{projectRoot}/.sdw/state',
    scoreMin: 8
  }, null, 2), 'utf8');
  return tmpDir;
}

function hintFreeProvider() {
  return {
    async fetchWorkItem(id) {
      return {
        id: String(id),
        title: 'Stateful marker import',
        description: 'Imported item touching persisted run state shared across skills.',
        acceptanceCriteria: ['The system shall persist the run marker.'],
        source: 'github',
        url: `https://github.com/org/repo/issues/${id}`,
        state: 'open',
        tags: []
      };
    },
    async queryWorkItems() { return []; }
  };
}

// CR-001: parseArgs must accept the candidate file and repeatable hint flags.
test('CR-001: sdw-spec parseArgs accepts --candidate and repeatable hint flags', () => {
  const parsed = sdwSpec.parseArgs([
    'import', '--provider', 'github', '--id', '143',
    '--candidate', '/tmp/retro-candidate.json',
    '--invariants-touched', 'flag invariant one',
    '--invariants-touched=flag invariant two',
    '--known-consumers', 'flag consumer one',
    '--known-consumers=flag consumer two'
  ]);
  assert.equal(parsed.subcommand, 'import');
  assert.equal(parsed.candidatePath, '/tmp/retro-candidate.json', '--candidate <path> is parsed');
  assert.deepEqual(parsed.invariantsTouched, ['flag invariant one', 'flag invariant two'], 'repeated --invariants-touched accumulates');
  assert.deepEqual(parsed.knownConsumers, ['flag consumer one', 'flag consumer two'], 'repeated --known-consumers accumulates');

  const absent = sdwSpec.parseArgs(['import', '--provider', 'github', '--id', '143']);
  assert.equal(absent.candidatePath, null, 'candidatePath defaults to null');
  assert.deepEqual(absent.invariantsTouched, [], 'invariantsTouched defaults to []');
  assert.deepEqual(absent.knownConsumers, [], 'knownConsumers defaults to []');

  const help = execFileSync(process.execPath, [path.join(REPO_ROOT, 'skills', 'sdw-spec', 'scripts', 'sdw_spec.cjs'), '--help'], { encoding: 'utf8' });
  assert.match(help, /--candidate/, 'CLI help documents --candidate');
});

// CR-001: cmdImport must read the candidate file and lift candidate + flag hints
// even when the fetched tracker item carries no hint fields.
test('CR-001: sdw-spec cmdImport lifts --candidate and flag hints from the CLI layer', async (t) => {
  const tmpDir = makeWorkspace(t);
  const candidatePath = path.join(tmpDir, 'retro-candidate.json');
  fs.writeFileSync(candidatePath, JSON.stringify({
    id: 'CAND-143',
    invariantsTouched: [...CANDIDATE_INVARIANTS],
    knownConsumers: [...CANDIDATE_CONSUMERS]
  }, null, 2), 'utf8');

  const parsed = sdwSpec.parseArgs([
    'import', '--provider', 'github', '--id', '143', '--root', tmpDir,
    '--candidate', candidatePath,
    '--invariants-touched', 'flag invariant hint',
    '--known-consumers=flag consumer hint'
  ]);
  const code = await sdwSpec.cmdImport({ ...parsed, scmProvider: hintFreeProvider() });
  assert.equal(code, 0, 'cmdImport succeeds with candidate and flag hints');

  const specsDir = path.join(tmpDir, '.sdw', 'specs');
  const specFile = fs.readdirSync(specsDir).find((f) => f.endsWith('.md') && f !== 'index.specs.md');
  assert.ok(specFile, 'imported spec file was written');
  const content = fs.readFileSync(path.join(specsDir, specFile), 'utf8');
  const section = content.match(/## Invariants & Edge Cases([\s\S]*?)(?=\n## |$)/);
  assert.ok(section, 'imported spec carries the Invariants section');
  for (const hint of [...CANDIDATE_INVARIANTS, ...CANDIDATE_CONSUMERS, 'flag invariant hint', 'flag consumer hint']) {
    assert.ok(section[1].includes(hint), `hint lifted verbatim into the section: ${hint}`);
  }
  // Spec 00131 supersedes the old synthesized-AC contract: preparation keeps
  // each source checklist item verbatim in the Acceptance sketch, authors no
  // criteria, and registers FAIL until llmConfig.refine authoring passes
  // authoring validation. A freshly imported draft must therefore not pass.
  const sketch = content.match(/## Acceptance sketch([\s\S]*?)(?=\n## )/);
  assert.ok(sketch, 'imported spec carries the Acceptance sketch');
  assert.match(
    sketch[1],
    /^[ \t]*-[ \t]+The system shall persist the run marker\.[ \t]*$/m,
    'the source checklist item is preserved verbatim in the Acceptance sketch'
  );
  assert.doesNotMatch(content, /^- AC\d+:/m, 'preparation fabricates no acceptance criteria');

  const val = validateFile(path.join(specsDir, specFile), { mode: 'authoring' });
  assert.equal(val.ok, false, `a prepared-only import does not pass authoring validation yet: ${JSON.stringify(val.errors)}`);
  assert.ok(
    (val.errors || []).some((error) => error.code === 'acceptance-criteria'),
    `authoring validation reports the unauthored acceptance-criteria kind: ${JSON.stringify(val.errors)}`
  );

  const indexLines = fs.readFileSync(path.join(specsDir, 'index.specs.md'), 'utf8')
    .split('\n')
    .map((line) => line.trim());
  const headerCells = indexLines.find((line) => /^\|.*\|/.test(line) && line.includes('Validation')).split('|').map((cell) => cell.trim());
  const validationColumn = headerCells.indexOf('Validation');
  assert.ok(validationColumn > 0, 'registry header carries the Validation column');
  const registryRow = indexLines.find((line) => line.includes(specFile.replace(/\.md$/, '')));
  assert.ok(registryRow, 'the prepared import is registered in index.specs.md');
  assert.equal(
    registryRow.split('|').map((cell) => cell.trim())[validationColumn],
    'FAIL',
    'a prepared-but-unauthored import registers FAIL, never PASS'
  );
});

test('CR-001: cmdImport fails cleanly (exit 1) when the --candidate file is missing', async (t) => {
  const tmpDir = makeWorkspace(t);
  const parsed = sdwSpec.parseArgs([
    'import', '--provider', 'github', '--id', '144', '--root', tmpDir,
    '--candidate', path.join(tmpDir, 'does-not-exist.json')
  ]);
  const code = await sdwSpec.cmdImport({ ...parsed, scmProvider: hintFreeProvider() });
  assert.equal(code, 1, 'missing candidate file is an error, not a silent hint-free import');
});

// CR-002: an untouched scaffold (sentinel/prompts only) is flagged, while a
// filled section and an explicit n/a with reason are not.
function specWithInvariants(invariantsBody) {
  const section = invariantsBody === undefined
    ? ''
    : `\n${INVARIANTS_HEADING}\n\n${invariantsBody}\n`;
  return `---
id: "141"
slug: 00999-imported-invariants
title: "Imported invariants fixture"
source: github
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
const SCAFFOLD_BODY = [
  '<!-- sdw-spec-import-scaffold: replace each prompt below with filled facts, or state n/a because <reason> -->',
  '- Producers: name every known producer of each touched field, symbol, or state file (including other skills), or state `n/a because ...` when none applies.',
  '- Consumers: name every known consumer of each touched field, symbol, or state file (including other skills), or state `n/a because ...` when none applies.',
  '- Ordering keys: name the ordering keys selection logic depends on (timestamps, mtimes, sequence fields) and how ties or stale values are handled, or state `n/a because ...`.',
  '- Legacy data: describe legacy on-disk data written before this change and how it is read or handled, or state `n/a because ...`.',
  '- Multi-attempt and failure-after-success sequences: describe multi-attempt sequences, failure after success/completion, and read-only inputs, or state `n/a because ...`.'
].join('\n');

const FILLED_BODY = [
  '- Producers: the run writer module is the only producer of the marker field.',
  '- Consumers: the status reader and the ship-pr gate consume the marker field.',
  '- Ordering keys: updatedAt and the attempt sequence decide which entry wins.',
  '- Legacy data: records written before the marker existed read as unmarked.',
  '- Multi-attempt and failure-after-success sequences: a repeated attempt after success must not overwrite the completed entry.'
].join('\n');

function hasScaffoldWarning(result) {
  return (result.warnings || []).some((w) => w.code === 'invariants-scaffold');
}

test('CR-002: untouched scaffold prompts are flagged as invariants-scaffold, filled and n/a sections are not', () => {
  const scaffold = validate(specWithInvariants(SCAFFOLD_BODY), { mode: 'authoring' });
  assert.ok(scaffold.errors.every((e) => !/invariants-scaffold/.test(e.code || '')), 'scaffold flag is a warning, not an invariants error');
  assert.ok(hasScaffoldWarning(scaffold), 'untouched scaffold prompts are flagged so they cannot pass as filled facts');

  const filled = validate(specWithInvariants(FILLED_BODY), { mode: 'authoring' });
  assert.equal(filled.ok, true, `filled section passes: ${JSON.stringify(filled.errors)}`);
  assert.ok(!hasScaffoldWarning(filled), 'filled section carries no scaffold warning');

  const na = validate(specWithInvariants('n/a because this fixture touches no persisted state.'), { mode: 'authoring' });
  assert.equal(na.ok, true, `n/a with reason passes: ${JSON.stringify(na.errors)}`);
  assert.ok(!hasScaffoldWarning(na), 'explicit n/a with reason carries no scaffold warning');
});

test('CR-002: a freshly imported hint-free spec is flagged as untouched scaffold', async (t) => {
  const tmpDir = makeWorkspace(t);
  const imported = await importRemoteSpec({ root: tmpDir, provider: 'github', id: '145', scmProvider: hintFreeProvider() });
  const content = fs.readFileSync(imported.filePath, 'utf8');
  assert.match(content, /sdw-spec-import-scaffold/, 'import writes the scaffold sentinel');
  const val = validateFile(imported.filePath, { mode: 'authoring' });
  assert.ok(hasScaffoldWarning(val), 'untouched imported scaffold is flagged by authoring validation');
});

// CR-003: audit-spec mirrors the validate applicability signal.
function auditSpecFixture({ source = 'github', status = 'draft', withSection = false } = {}) {
  const section = withSection
    ? `\n${INVARIANTS_HEADING}\n\nn/a because the fixture touches no shared state.\n`
    : '';
  return `---
id: "141"
slug: 00999-audit-fixture
title: "Audit fixture"
source: ${source}
status: ${status}
specDate: 2026-12-13
---

# Audit fixture

Goal: Persisted run state shared across skills.
Why: Verify audit-spec mirrors the invariants applicability signal.
User-visible change: Applicable imported specs missing the section are flagged.
Scope: The audit-spec invariants signal.
Out of scope: Unrelated audit rules.
Human-owned decisions: Applicability mirrors authoring validation.

## Implementation Plan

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
`;
}
test('CR-003: audit-spec flags an applicable imported spec missing the Invariants section', (t) => {
  const tmpDir = makeWorkspace(t);
  const specPath = path.join(tmpDir, '.sdw', 'specs', '00999-audit-fixture.md');
  fs.writeFileSync(specPath, auditSpecFixture(), 'utf8');
  const result = sdwRules.cmdAuditSpec(specPath, { root: tmpDir });
  assert.ok(
    result.findings.some((f) => f.rule === 'missing_invariants_section'),
    `audit-spec flags the missing section: ${JSON.stringify(result.findings)}`
  );

  fs.writeFileSync(specPath, auditSpecFixture({ withSection: true }), 'utf8');
  const covered = sdwRules.cmdAuditSpec(specPath, { root: tmpDir });
  assert.ok(
    !covered.findings.some((f) => f.rule === 'missing_invariants_section' || f.rule === 'invariants_section_empty'),
    'audit-spec does not flag a spec carrying the section'
  );

  fs.writeFileSync(specPath, auditSpecFixture({ source: 'local' }), 'utf8');
  const local = sdwRules.cmdAuditSpec(specPath, { root: tmpDir });
  assert.ok(
    !local.findings.some((f) => f.rule === 'missing_invariants_section'),
    'local specs stay outside the audit invariants signal, mirroring validate_spec'
  );
});
