'use strict';

// 00166 AC8 (Test Authoring: Consumers — sdw-run).
// TDD RED: an old Part 1/Part 2 spec currently passes authoring validation, so
// the dry-run plan proceeds instead of stopping before planning with the
// rewrite instruction. These assertions fail until sdw-run fails closed.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const specDerivation = require('../skills/sdw-run/scripts/spec_derivation.cjs');
const { canonicalSpec: sharedCanonicalSpec } = require('./fixtures/canonical_spec.cjs');

const REWRITE = 'rewrite the spec using the dual-layer spec format';

function oldFormatSpec() {
  return [
    '---',
    'id: "166"',
    'slug: 00166-run-old',
    'title: "Old format run fixture"',
    'source: local',
    'status: ready-to-implement',
    'specDate: 2026-12-15',
    '---',
    '',
    '# Specification — Old format run fixture',
    '',
    '## Part 1 — For humans',
    '',
    'Goal: Decide whether the run can start from this old spec.',
    '',
    'Why: the retired headings must fail closed.',
    '',
    'User-visible change: the run stops before planning.',
    '',
    'Scope: the run format gate.',
    '',
    'Out of scope: rewriting the file automatically.',
    '',
    'Human-owned decisions: the rewrite is ordered explicitly.',
    '',
    '## Part 2 — For the implementing agent',
    '',
    '### Steps',
    '',
    '1. Add the canonical format gate.',
    '   Done when: the run stops on an old spec.',
    '',
    'Exact files and symbols: skills/sdw-run/scripts/sdw_run.cjs printRunDryRunPlan().',
    '',
    '### Acceptance Criteria',
    '',
    '- AC1: The system shall stop before planning on an old spec.',
    '',
    '### Invariants & Edge Cases',
    '',
    '- Producers: sdw-spec authoring.',
    '- Consumers: sdw-run.',
    '- Ordering keys: format detection precedes planning.',
    '- Legacy data: old specs are invalid until rewritten.',
    '- Multi-attempt and failure-after-success sequences: a rewrite then retry passes.',
    '',
    '### Negative scenarios',
    '',
    '- An old spec never reaches planning.',
    '',
    '### Validation commands',
    '',
    '- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`',
  ].join('\n');
}

function canonicalSpec() {
  return [
    '---',
    'id: "166"',
    'slug: 00166-run-old',
    'title: "Canonical run fixture"',
    'source: local',
    'status: ready-to-implement',
    'specDate: 2026-12-15',
    '---',
    '',
    '# Canonical run fixture',
    '',
    'Goal: Decide whether the run can start from this canonical spec.',
    '',
    'Why: the canonical format serves both readers.',
    '',
    'User-visible change: the run reaches planning.',
    '',
    'Scope: the run format gate.',
    '',
    'Out of scope: rewriting the file automatically.',
    '',
    'Human-owned decisions: the heading name is fixed.',
    '',
    '## Implementation Plan',
    '',
    '### Steps',
    '',
    '1. Add the canonical format gate.',
    '   Done when: the run stops on an old spec.',
    '',
    'Exact files and symbols: skills/sdw-run/scripts/sdw_run.cjs printRunDryRunPlan().',
    '',
    '### Acceptance Criteria',
    '',
    '- AC1: The system shall stop before planning on an old spec.',
    '',
    '### Invariants & Edge Cases',
    '',
    '- Producers: sdw-spec authoring.',
    '- Consumers: sdw-run.',
    '- Ordering keys: format detection precedes planning.',
    '- Legacy data: old specs are invalid until rewritten.',
    '- Multi-attempt and failure-after-success sequences: a rewrite then retry passes.',
    '',
    '### Negative scenarios',
    '',
    '- An old spec never reaches planning.',
    '',
    '### Validation commands',
    '',
    '- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`',
  ].join('\n');
}

function captureDryRun(specFile, root) {
  const logs = [];
  const origLog = console.log;
  const origError = console.error;
  console.log = (...parts) => logs.push(parts.join(' '));
  console.error = (...parts) => logs.push(parts.join(' '));
  let result;
  try {
    result = sdwRun.printRunDryRunPlan({
      targetRoot: root,
      resolvedSpec: specFile,
      specSlug: '00166-run-old',
      config: {
        useFeatureBranches: false,
        useWorktrees: false,
        scmProvider: 'none',
        branching: { strategy: 'trunk', featurePrefix: 'feature/', workBranch: null, integrationBranch: null },
      },
      options: {},
      branching: {
        strategy: 'trunk',
        source: 'test',
        featurePrefix: 'feature/',
        workBranch: null,
        integrationBranch: null,
        updateWorkBranch: false,
        syncWorkBranchAfterMerge: false,
        pushSyncedWorkBranch: false,
      },
    });
  } finally {
    console.log = origLog;
    console.error = origError;
  }
  return { result, output: logs.join('\n') };
}

function makeRoot(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), '00166-run-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}

test('00166 AC8: dry-run on a pre-change spec stops before planning and names the rewrite instruction', (t) => {
  const root = makeRoot(t);
  const specFile = path.join(root, '00166-run-old.md');
  fs.writeFileSync(specFile, oldFormatSpec(), 'utf8');

  const { result, output } = captureDryRun(specFile, root);
  assert.equal(result, 1, 'a non-canonical spec must stop the run before planning (exact fallback 1)');
  assert.ok(output.includes(REWRITE), `the failure must name "${REWRITE}", got: ${output}`);
  assert.ok(!output.includes('No steps executed'), 'a refused spec must not print a planning result');
});

test('00166 AC8: dry-run on a canonical spec reaches the planning output', (t) => {
  const root = makeRoot(t);
  const specFile = path.join(root, '00166-run-old.md');
  fs.writeFileSync(specFile, canonicalSpec(), 'utf8');

  const { result, output } = captureDryRun(specFile, root);
  assert.equal(result, 0, `a canonical spec must pass the format gate (exact fallback 0), got: ${output}`);
  assert.ok(output.includes('No steps executed'), 'a valid spec proceeds to the dry-run plan');
});

test('00166 AC8 stateful: an old spec fails, then a rewrite of the same file passes on retry', (t) => {
  const root = makeRoot(t);
  const specFile = path.join(root, '00166-run-old.md');
  fs.writeFileSync(specFile, oldFormatSpec(), 'utf8');

  const first = captureDryRun(specFile, root);
  assert.equal(first.result, 1, 'the first attempt must fail closed');
  assert.ok(first.output.includes(REWRITE), 'the first failure names the rewrite instruction');

  fs.writeFileSync(specFile, canonicalSpec(), 'utf8');
  const second = captureDryRun(specFile, root);
  assert.equal(second.result, 0, `the rewritten spec must pass on retry (exact fallback 0), got: ${second.output}`);
  assert.ok(second.output.includes('No steps executed'), 'the retry reaches planning');
});

const RUN_CONFIG = {
  scmProvider: 'none',
  useFeatureBranches: false,
  useWorktrees: false,
  runAllTests: false,
  requiredBuild: false,
  securityChecksEnabled: false,
  pushDelivery: false,
  implementation: { mode: 'subagent', segregateTests: false }
};

function canonicalRunSpec() {
  return sharedCanonicalSpec({ slug: '00166-run-old', title: 'Canonical run fixture' });
}

function titleMismatchSpec() {
  return canonicalRunSpec().replace('# Canonical run fixture', '# A different run title');
}

function titleNotFirstSpec() {
  return canonicalRunSpec().replace('\n# Canonical run fixture\n', '\nPreface before the H1.\n\n# Canonical run fixture\n');
}

function makeRunProject(t, specContent, label) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `00166-run-${label}-`));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify(RUN_CONFIG, null, 2) + '\n', 'utf8');
  const specFile = path.join(specsDir, '00166-run-old.md');
  fs.writeFileSync(specFile, specContent, 'utf8');
  return { root, specFile };
}

function captureCmdRun(root, specFile, extraOptions = {}) {
  const logs = [];
  const origLog = console.log;
  const origWarn = console.warn;
  const origError = console.error;
  const sink = (...parts) => logs.push(parts.join(' '));
  console.log = sink;
  console.warn = sink;
  console.error = sink;
  const options = {
    root,
    specPath: path.relative(root, specFile),
    skipReview: true,
    skipPr: true,
    runId: 'run-00166-cmdrun-fixture',
    ...extraOptions
  };
  let result;
  try {
    result = sdwRun.cmdRun(options);
  } finally {
    console.log = origLog;
    console.warn = origWarn;
    console.error = origError;
  }
  return { result, output: logs.join('\n'), options };
}

test('00166 AC8: spec_derivation treats title-mismatch and title-not-first specs as not agent-ready', () => {
  assert.equal(specDerivation.isAgentReadySpec(titleMismatchSpec()), false, 'title-mismatch is non-canonical');
  assert.equal(specDerivation.isAgentReadySpec(titleNotFirstSpec()), false, 'title-not-first is non-canonical');
  assert.equal(specDerivation.isAgentReadySpec(canonicalRunSpec()), true, 'canonical spec remains agent-ready');
});

for (const [label, buildSpec] of [['title-mismatch', titleMismatchSpec], ['title-not-first', titleNotFirstSpec]]) {
  test(`00166 AC8: non-dry-run cmdRun stops before planning for ${label} with the rewrite instruction`, (t) => {
    const { root, specFile } = makeRunProject(t, buildSpec(), label);
    const { result, output, options } = captureCmdRun(root, specFile);
    assert.equal(result, 1, `a ${label} spec must stop the run before planning (exact fallback 1)`);
    assert.ok(output.includes(REWRITE), `the failure must name "${REWRITE}", got: ${output}`);
    assert.ok(options._runResult.error.includes(REWRITE), 'the run result error names the rewrite instruction');
    assert.ok(!output.includes('[Step 2: Refinement]'), 'the run must stop before Step 2 planning');
    assert.ok(!output.includes('Blueprint generated'), 'no blueprint is generated');
    const stateDir = path.join(root, '.sdw', 'state');
    const stateEntries = fs.existsSync(stateDir) ? fs.readdirSync(stateDir) : [];
    assert.deepEqual(stateEntries, [], 'no run state or blueprint artifact is created');
  });
}

test('00166 AC8: non-dry-run cmdRun proceeds to the usual pause for a canonical spec', (t) => {
  const { root, specFile } = makeRunProject(t, canonicalRunSpec(), 'canonical');
  const { result, output, options } = captureCmdRun(root, specFile);
  assert.equal(result, 4, `a canonical spec reaches the normal Step 4 dispatch pause, got: ${output}`);
  assert.equal(options._runResult.status, 'awaiting_implementation', 'the usual Step 4 pause is reported');
  assert.ok(output.includes('[Step 2: Refinement] Refinement complete. Blueprint generated'), 'planning runs for a canonical spec');
  assert.ok(!output.includes(REWRITE), 'a canonical spec never reports the rewrite instruction');
});

test('00166 AC8: non-dry-run cmdRun gates only canonical-format findings, not unrelated validation findings', (t) => {
  const spec = canonicalRunSpec().replace('source: local', 'source: github');
  const { root, specFile } = makeRunProject(t, spec, 'unrelated-validation');
  const { result, output, options } = captureCmdRun(root, specFile);
  assert.equal(result, 4, `an unrelated validation finding keeps existing behavior and reaches the usual pause, got: ${output}`);
  assert.equal(options._runResult.status, 'awaiting_implementation');
  assert.ok(!output.includes(REWRITE), 'unrelated validation findings do not emit the canonical-format rewrite error');
});

// CR-001: a spec can pass the canonical-format gate (H1 + plan heading) yet
// fail deriveAgentSpec (no EARS criteria, or no YAML frontmatter). cmdRun
// must return a controlled error instead of throwing after persisting state.
function missingEarsSpec() {
  return sharedCanonicalSpec({
    slug: '00166-run-old',
    title: 'Canonical run fixture',
    acs: ['Publish the fixture results for reviewers.'],
  });
}

function missingFrontmatterSpec() {
  return [
    '# Canonical run fixture',
    '',
    'Goal: Decide whether the run can start without frontmatter.',
    '',
    '## Implementation Plan',
    '',
    '### Steps',
    '',
    '1. Add the canonical format gate.',
    '   Done when: the run stops cleanly.',
    '',
    'Exact files and symbols: skills/sdw-run/scripts/sdw_run.cjs cmdRun().',
    '',
    '### Acceptance Criteria',
    '',
    '- AC1: The system shall stop cleanly without frontmatter.',
    '',
    '## Invariants & Edge Cases',
    '',
    '- Producers: sdw-spec authoring.',
    '- Consumers: sdw-run.',
    '- Ordering keys: format detection precedes planning.',
    '- Legacy data: old specs are invalid until rewritten.',
    '- Multi-attempt and failure-after-success sequences: a rewrite then retry passes.',
    '',
    '### Negative scenarios',
    '',
    '- A spec without frontmatter never reaches planning.',
    '',
    '### Validation commands',
    '',
    '- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`',
  ].join('\n');
}

for (const [label, buildSpec] of [['missing-ears', missingEarsSpec], ['missing-frontmatter', missingFrontmatterSpec]]) {
  test(`CR-001: non-dry-run cmdRun on a canonical-but-${label} spec exits 1 with a readable error and no crash`, (t) => {
    const spec = buildSpec();
    assert.equal(specDerivation.canonicalFormatError(spec), null, `${label} fixture must pass the canonical-format gate`);
    assert.equal(specDerivation.isAgentReadySpec(spec), false, `${label} fixture must not be agent-ready`);
    const { root, specFile } = makeRunProject(t, spec, label);
    let captured;
    assert.doesNotThrow(() => {
      captured = captureCmdRun(root, specFile);
    }, 'cmdRun must not throw an uncaught derivation error (no stack trace crash)');
    const { result, output, options } = captured;
    assert.equal(result, 1, `a ${label} spec must stop with a controlled error (exact fallback 1), got: ${output}`);
    assert.ok(output.includes(REWRITE), `the failure must name "${REWRITE}", got: ${output}`);
    assert.ok(options._runResult.error.includes(REWRITE), 'the run result error names the rewrite instruction');
    assert.ok(!/^\s+at\s+/m.test(output), 'the failure must not print a stack trace');
    assert.ok(!output.includes('[Step 2: Refinement]'), 'the run must stop before Step 2 planning');
    const stateFile = path.join(root, '.sdw', 'state', 'run-00166-cmdrun-fixture.state.json');
    assert.ok(fs.existsSync(stateFile), 'run state was persisted before derivation');
    const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
    assert.equal(state.steps[1].status, 'failed', 'Step 1 must be marked failed, not left in_progress');
  });
}

// CR-004: the canonical-format gate runs before sandbox clone creation, so a
// non-canonical spec with --sandbox fails closed with no clone side effect.
test('CR-004: non-dry-run cmdRun with --sandbox on a non-canonical spec creates no sandbox clone', (t) => {
  const { root, specFile } = makeRunProject(t, titleMismatchSpec(), 'sandbox-gate');
  const { result, output, options } = captureCmdRun(root, specFile, { sandbox: true });
  assert.equal(result, 1, `a non-canonical spec must stop before sandbox creation (exact fallback 1), got: ${output}`);
  assert.ok(output.includes(REWRITE), `the failure must name "${REWRITE}", got: ${output}`);
  assert.ok(options._runResult.error.includes(REWRITE), 'the run result error names the rewrite instruction');
  assert.ok(!output.includes('[sandbox] Clone created'), 'no sandbox clone is announced');
  const sandboxClone = path.join(root, '.sdw', 'sandbox', 'run-00166-cmdrun-fixture');
  assert.ok(!fs.existsSync(sandboxClone), 'no sandbox clone directory is created as a side effect');
  const stateDir = path.join(root, '.sdw', 'state');
  const stateEntries = fs.existsSync(stateDir) ? fs.readdirSync(stateDir) : [];
  assert.deepEqual(stateEntries, [], 'no run state is created');
});
