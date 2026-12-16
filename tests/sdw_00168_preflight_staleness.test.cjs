'use strict';

// Spec 00168 (issue #251): pre-flight staleness gate in sdw-run: completed
// registry refusal naming --second-pass/--force, structured already-implemented
// outcome for prior delivery while pending, --force/--second-pass/archived
// contracts, and the non-blocking Step 2 already-satisfied advisory.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { execSync } = require('child_process');

const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const implementationRunner = require('../skills/sdw-run/scripts/implementation_runner.cjs');

const CONFIG = {
  scmProvider: 'none',
  useFeatureBranches: false,
  useWorktrees: false,
  runAllTests: false,
  requiredBuild: false,
  securityChecksEnabled: false,
  pushDelivery: false,
  implementation: { mode: 'subagent', segregateTests: false }
};

const AREA_REL = '.sdw/specs/constitution/area-general.md';

function writeSpec(root, filename, { slug, id = '251', source = 'github', title = 'Pre-flight Staleness', ac = 'The system shall detect prior delivery.' } = {}) {
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const file = path.join(specsDir, filename);
  fs.writeFileSync(file, `---
id: "${id}"
slug: ${slug}
title: "${title}"
source: ${source}
type: feature
status: ready-to-implement
specDate: 2026-12-15
---
# Specification — ${title}

## Description
Fixture specification for the pre-flight staleness gate.

## Acceptance Criteria
- AC1: ${ac}
`, 'utf8');
  return file;
}

function writeRegistry(root, rows) {
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const lines = [
    '# Specification Index',
    '',
    '| Prefix | Slug | Title | Status | Source | Spec Date | Validation | Archival Date |',
    '|---|---|---|---|---|---|---|---|',
    ...rows.map(row => `| ${row.prefix || '00168'} | ${row.slug} | ${row.title || row.slug} | ${row.status} | ${row.source || 'github'} | 2026-12-15 | PASS | - |`),
    ''
  ];
  fs.writeFileSync(path.join(specsDir, 'index.specs.md'), lines.join('\n'), 'utf8');
}

function writeCompletedRun(root, { runId, specSlug, deliveryCommit = 'deadbeef', updatedAt = '2026-12-15T10:00:00.000Z', specPath = null }) {
  const stateDir = path.join(root, '.sdw', 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  fs.writeFileSync(path.join(stateDir, `${runId}.state.json`), JSON.stringify({
    orchestrator: 'sdw-run',
    runId,
    specSlug,
    specPath: specPath || `.sdw/specs/${specSlug}.md`,
    status: 'completed',
    deliveryCommit,
    updatedAt,
    branch: 'develop'
  }, null, 2), 'utf8');
}

function writeConstitution(root, { matching = true } = {}) {
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(path.join(specsDir, 'constitution'), { recursive: true });
  const feature = matching
    ? '| 00100 | 00100-matching-widget 00100-matching-widget Matching widget refresh cached widgets |'
    : '| 00100 | 00100-unrelated-billing 00100-unrelated-billing Unrelated billing invoice export |';
  const router = `# Product Constitution — fixture
<!-- sdw-constitution:managed -->
- Updated: 2026-12-15 · Specs folded: 1 · Areas: 1
## Areas
| Area | Summary | Specs | Details |
|---|---|---|---|
| general | Cross-cutting execution controls | 1 | [area-general.md](constitution/area-general.md) |
## Implemented specs
| Order | Prefix | Slug | Title | Area |
|---|---|---|---|---|
| 1 | 00100 | 00100-legacy | Legacy baseline | general |
<!-- /sdw-constitution:managed -->
`;
  const area = `# Area — general
<!-- sdw-constitution:managed area:general -->
## Current state
<!-- sdw-constitution:agent-state area:general -->
<!-- synthesized-through: 1 -->
Shipped baseline controls.
<!-- /sdw-constitution:agent-state -->
## Delivered features
| Prefix | Feature |
|---|---|
${feature}
<!-- /sdw-constitution:managed -->
`;
  fs.writeFileSync(path.join(specsDir, 'constitution.md'), router, 'utf8');
  fs.writeFileSync(path.join(root, AREA_REL), area, 'utf8');
}

function setupRepo(options = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00168-run-'));
  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
  const config = {
    ...CONFIG,
    ...(options.constitution || options.stableNoHistory ? {
      memory: {
        backends: {
          wsMemo: false,
          traps: false,
          files: false,
          ...(options.stableNoHistory ? { history: false } : {})
        }
      }
    } : {}),
    ...(options.constitution ? {
      constitution: {
        enabled: true,
        file: '{specsDir}/constitution.md',
        areasDir: '{fileDir}/constitution'
      }
    } : {})
  };
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify(config, null, 2) + '\n', 'utf8');
  const slug = options.slug || '00168-preflight-fixture';
  const spec = writeSpec(root, `${slug}.md`, {
    slug,
    id: options.id || '251',
    source: options.source || 'github',
    title: options.title || 'Pre-flight Staleness',
    ac: options.ac || 'The system shall detect prior delivery.'
  });
  writeRegistry(root, options.rows || [{ slug, status: options.registryStatus || 'pending' }]);
  if (options.constitution) writeConstitution(root, { matching: options.constitution === 'matching' });
  execSync('git init -q', { cwd: root, stdio: 'ignore' });
  execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
  fs.writeFileSync(path.join(root, 'app.cjs'), '// fixture\n', 'utf8');
  execSync('git add -A', { cwd: root, stdio: 'ignore' });
  execSync('git commit -qm "fixture"', { cwd: root, stdio: 'ignore' });
  return { root, spec };
}

function capture(fn) {
  const lines = [];
  const orig = { log: console.log, warn: console.warn, error: console.error };
  const sink = (...args) => lines.push(args.map(String).join(' '));
  console.log = sink;
  console.warn = sink;
  console.error = sink;
  try {
    return { result: fn(), output: lines.join('\n') };
  } finally {
    console.log = orig.log;
    console.warn = orig.warn;
    console.error = orig.error;
  }
}

function runOptions(root, spec, extra = {}) {
  return {
    root,
    specPath: path.relative(root, spec),
    skipReview: true,
    skipPr: true,
    ...extra
  };
}

test('00168 AC1: completed registry refuses a normal run before blueprint/state and names --second-pass and --force', (t) => {
  const { root, spec } = setupRepo({ registryStatus: 'completed' });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const options = runOptions(root, spec);
  const { result: code, output } = capture(() => sdwRun.cmdRun(options));
  assert.equal(code, 1, 'normal run refuses a completed specification');
  assert.match(options._runResult.error, /--second-pass/, 'error names the --second-pass remedy');
  assert.match(options._runResult.error, /--force/, 'error names the --force remedy');
  assert.match(output, /--second-pass/);
  assert.match(output, /--force/);
  assert.equal(fs.existsSync(path.join(root, '.sdw', 'state')), false, 'no run state is created');
  const artifacts = fs.existsSync(path.join(root, '.sdw', 'state'))
    ? fs.readdirSync(path.join(root, '.sdw', 'state'))
    : [];
  assert.deepEqual(artifacts, [], 'no blueprint artifact is generated');
});

test('00168 AC2: pending registry with a prior delivery run exits structured already-implemented naming delivering spec and run', (t) => {
  const { root, spec } = setupRepo({ registryStatus: 'pending', slug: '00168-drift-fixture' });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  writeCompletedRun(root, { runId: 'run-prior-delivery', specSlug: '00168-drift-fixture', deliveryCommit: 'abc123' });

  const options = runOptions(root, spec, { batchDelegated: true });
  const { result: code, output } = capture(() => sdwRun.cmdRun(options));
  assert.equal(code, 6, 'batch-delegated detection exits with the reserved already-implemented code');
  assert.equal(options._runResult.status, 'already-implemented');
  assert.equal(options._runResult.deliveringSpecSlug, '00168-drift-fixture');
  assert.equal(options._runResult.deliveringRunId, 'run-prior-delivery');
  assert.equal(options._runResult.deliveryCommit, 'abc123');
  assert.match(output, /00168-drift-fixture/);
  assert.match(output, /run-prior-delivery/);
  assert.equal(fs.existsSync(path.join(root, '.sdw', 'state', 'run-prior-delivery.state.json')), true, 'prior state untouched');
  const stateFiles = fs.readdirSync(path.join(root, '.sdw', 'state')).filter(name => name.endsWith('.state.json'));
  assert.deepEqual(stateFiles, ['run-prior-delivery.state.json'], 'no new run state is written');
});

test('00168 AC2: pending registry with prior delivery for the same frontmatter id+source names the delivering spec and run', (t) => {
  const { root, spec } = setupRepo({
    registryStatus: 'pending',
    slug: '00168-new-slug',
    id: '777',
    source: 'github',
    rows: [
      { prefix: '00160', slug: '00160-earlier-slug', status: 'completed' },
      { prefix: '00168', slug: '00168-new-slug', status: 'pending' }
    ]
  });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  writeSpec(root, '00160-earlier-slug.md', { slug: '00160-earlier-slug', id: '777', source: 'github', title: 'Earlier Delivery' });
  writeCompletedRun(root, {
    runId: 'run-id-source-match',
    specSlug: '00160-earlier-slug',
    deliveryCommit: 'feed01',
    specPath: '.sdw/specs/00160-earlier-slug.md'
  });

  const options = runOptions(root, spec, { batchDelegated: true });
  const { result: code, output } = capture(() => sdwRun.cmdRun(options));
  assert.equal(code, 6, 'id+source drift is detected');
  assert.equal(options._runResult.deliveringSpecSlug, '00160-earlier-slug');
  assert.equal(options._runResult.deliveringRunId, 'run-id-source-match');
  assert.match(output, /00160-earlier-slug/);
  assert.match(output, /run-id-source-match/);
});

test('00168 AC3: --force proceeds on a completed spec and records the forced reason in run state', (t) => {
  const { root, spec } = setupRepo({ registryStatus: 'completed', slug: '00168-force-fixture' });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const options = runOptions(root, spec, { force: true, reason: 'maintainer approved rerun', runId: 'run-force-00168' });
  const { result: code } = capture(() => sdwRun.cmdRun(options));
  assert.equal(code, 4, 'forced rerun proceeds to the normal Step 4 dispatch pause');
  const state = stateManager.loadRunState(root, 'run-force-00168');
  assert.ok(state, 'run state exists');
  assert.equal(state.forcedReason, 'maintainer approved rerun', 'the forced reason is recorded in run state');
  assert.equal(state.forceOverride.reason, 'maintainer approved rerun');
  assert.equal(state.forceOverride.flag, '--force');
});

test('00168 AC3: --second-pass still qualifies on a completed spec and archived refusal/override behavior is unchanged', (t) => {
  const completed = setupRepo({ registryStatus: 'completed', slug: '00168-refine-fixture' });
  t.after(() => fs.rmSync(completed.root, { recursive: true, force: true }));
  const refineOptions = runOptions(completed.root, completed.spec, { refineMode: true, runId: 'run-refine-00168' });
  const { result: refineCode } = capture(() => sdwRun.cmdRun(refineOptions));
  assert.equal(refineCode, 4, '--second-pass proceeds under its refinement contract');
  const refineState = stateManager.loadRunState(completed.root, 'run-refine-00168');
  assert.equal(refineState.refineMode, true);

  const archived = setupRepo({ registryStatus: 'archived', slug: '00168-archived-fixture' });
  t.after(() => fs.rmSync(archived.root, { recursive: true, force: true }));
  const blockedOptions = runOptions(archived.root, archived.spec, { runId: 'run-archived-blocked' });
  const { result: blockedCode, output } = capture(() => sdwRun.cmdRun(blockedOptions));
  assert.equal(blockedCode, 1, 'archived still refuses without an override');
  assert.match(output, /archived/);
  assert.match(output, /--force or --allow-archived/);
  assert.match(blockedOptions._runResult.error, /archived/);
  assert.equal(fs.existsSync(path.join(archived.root, '.sdw', 'state', 'run-archived-blocked.state.json')), false);

  const allowedOptions = runOptions(archived.root, archived.spec, { allowArchived: true, runId: 'run-archived-allowed' });
  const { result: allowedCode } = capture(() => sdwRun.cmdRun(allowedOptions));
  assert.equal(allowedCode, 4, '--allow-archived proceeds under the existing archived override');
  assert.ok(stateManager.loadRunState(archived.root, 'run-archived-allowed'));
});

test('00168 AC5/AC7: a matching constitution delivered-feature hint records a non-blocking Step 2 advisory in console, artifact, and state', (t) => {
  const matching = setupRepo({
    registryStatus: 'pending',
    slug: '00168-matching-widget',
    title: 'Matching widget refresh cached widgets',
    ac: 'The system shall refresh cached widgets.',
    constitution: 'matching'
  });
  t.after(() => fs.rmSync(matching.root, { recursive: true, force: true }));
  const matchOptions = runOptions(matching.root, matching.spec, { runId: 'run-advisory-match' });
  const { result: matchCode, output } = capture(() => sdwRun.cmdRun(matchOptions));
  assert.equal(matchCode, 4, 'the advisory never blocks or changes the normal dispatch-pause exit code');
  const matchState = stateManager.loadRunState(matching.root, 'run-advisory-match');
  assert.equal(matchState.steps[2].status, 'completed', 'Step 2 completes normally');
  assert.ok(matchState.steps[2].output.advisory, 'the advisory is recorded in Step 2 output');
  assert.ok(matchState.step2.advisory, 'the advisory is recorded in run state step2');
  const signals = matchState.steps[2].output.advisory.signals;
  assert.ok(signals.length > 0, 'at least one signal is named');
  const constitutionSignal = signals.find(s => s.kind === 'constitution-delivered-feature'
    && /matching-widget|cached widgets/i.test(String(s.snippet || '')));
  assert.ok(constitutionSignal, 'the constitution delivered-feature signal is named');
  assert.equal(constitutionSignal.path, AREA_REL);
  assert.match(output, /Already-Satisfied|already-satisfied|Advisory/i);
  assert.match(output, /constitution-delivered-feature|constitution/i);
  assert.ok(output.includes(AREA_REL), 'console output names the signal artifact');
  assert.ok(output.includes('matching-widget') || output.includes('cached widgets'), 'console names the signal detail');
  const artifact = fs.readFileSync(path.join(matching.root, matchState.steps[2].artifact), 'utf8');
  assert.match(artifact, /## Already-Satisfied Advisory/);
  assert.ok(artifact.includes(AREA_REL), 'the Step 2 artifact names the signal artifact');
  assert.ok(artifact.includes('00168-matching-widget') || artifact.includes('cached widgets'), 'the artifact names the signal detail');

  const clean = setupRepo({
    registryStatus: 'pending',
    slug: '00168-clean-widget',
    title: 'Clean widget refresh',
    ac: 'The system shall refresh cached widgets.',
    constitution: false
  });
  t.after(() => fs.rmSync(clean.root, { recursive: true, force: true }));
  const cleanOptions = runOptions(clean.root, clean.spec, { runId: 'run-advisory-clean' });
  const { result: cleanCode, output: cleanOutput } = capture(() => sdwRun.cmdRun(cleanOptions));
  assert.equal(cleanCode, matchCode, 'the advisory does not change the exit code');
  assert.equal(cleanOutput.includes('Already-Satisfied Advisory'), false, 'console emits no advisory when no signal fires');
  const cleanState = stateManager.loadRunState(clean.root, 'run-advisory-clean');
  assert.equal(cleanState.steps[2].output.advisory, undefined, 'no advisory is recorded when no signal fires');
  assert.equal(cleanState.step2, undefined, 'run state carries no advisory when no signal fires');
  const cleanArtifact = fs.readFileSync(path.join(clean.root, cleanState.steps[2].artifact), 'utf8');
  assert.equal(cleanArtifact.includes('Already-Satisfied Advisory'), false, 'clean artifact carries no advisory section');
});

test('00168 AC6: without an already-satisfied signal dispatch prompts stay byte-identical to the hint-free shape', (t) => {
  const first = setupRepo({
    registryStatus: 'pending',
    slug: '00168-prompt-stable',
    title: 'Prompt stable fixture',
    ac: 'The system shall keep prompts identical.',
    constitution: false,
    stableNoHistory: true
  });
  t.after(() => fs.rmSync(first.root, { recursive: true, force: true }));
  const second = setupRepo({
    registryStatus: 'pending',
    slug: '00168-prompt-stable',
    title: 'Prompt stable fixture',
    ac: 'The system shall keep prompts identical.',
    constitution: 'unrelated',
    stableNoHistory: true
  });
  t.after(() => fs.rmSync(second.root, { recursive: true, force: true }));
  const runId = 'run-prompt-stable-00168';
  const firstOptions = runOptions(first.root, first.spec, { runId });
  const secondOptions = runOptions(second.root, second.spec, { runId });
  const { result: firstCode } = capture(() => sdwRun.cmdRun(firstOptions));
  const { result: secondCode } = capture(() => sdwRun.cmdRun(secondOptions));
  assert.equal(firstCode, 4);
  assert.equal(secondCode, 4, 'an unrelated constitution hint does not fire an advisory');
  const firstState = stateManager.loadRunState(first.root, runId);
  const secondState = stateManager.loadRunState(second.root, runId);
  assert.equal(firstState.steps[2].output.advisory, undefined);
  assert.equal(secondState.steps[2].output.advisory, undefined);
  const firstPromptRel = firstState.steps[4].tasks['task-1-impl']?.promptPath || firstState.steps[4].tasks['task-1']?.promptPath
    || Object.values(firstState.steps[4].tasks || {}).map(task => task.promptPath).find(Boolean);
  const secondPromptRel = secondState.steps[4].tasks['task-1-impl']?.promptPath || secondState.steps[4].tasks['task-1']?.promptPath
    || Object.values(secondState.steps[4].tasks || {}).map(task => task.promptPath).find(Boolean);
  if (firstPromptRel && secondPromptRel) {
    const hash = (text, root) => crypto.createHash('sha256')
      .update(implementationRunner.normalizePromptPaths(text, root), 'utf8')
      .digest('hex');
    const firstPrompt = fs.readFileSync(path.join(first.root, firstPromptRel), 'utf8');
    const secondPrompt = fs.readFileSync(path.join(second.root, secondPromptRel), 'utf8');
    assert.equal(hash(firstPrompt, first.root), hash(secondPrompt, second.root),
      'dispatch prompts hash identically to the hint-free shape');
  } else {
    const firstArtifact = fs.readFileSync(path.join(first.root, firstState.steps[2].artifact), 'utf8');
    const secondArtifact = fs.readFileSync(path.join(second.root, secondState.steps[2].artifact), 'utf8');
    assert.equal(firstArtifact.includes('Already-Satisfied Advisory'), false);
    assert.equal(secondArtifact.includes('Already-Satisfied Advisory'), false);
  }
});
