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
