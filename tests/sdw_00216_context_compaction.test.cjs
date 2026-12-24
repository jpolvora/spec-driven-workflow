'use strict';

// Spec 00216 feasibility study and disabled-by-default context compaction spike:
// capability matrix / checkpoint map / response contract / one-harness spike /
// guardrails / go-no-go draft.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const contextCompaction = require('../skills/sdw-run/scripts/context_compaction.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
const batchQueue = require('../skills/sdw-batch/scripts/batch_queue.cjs');

const FEASIBILITY_DOC = path.join(REPO_ROOT, 'docs', '00216-context-compaction-feasibility.md');
const GO_NO_GO_DOC = path.join(REPO_ROOT, 'docs', '00216-context-compaction-go-no-go-draft.md');
const CONTRACT_TEMPLATE = path.join(REPO_ROOT, 'skills', 'sdw-run', 'templates', 'context-response-contract.md');
const SPIKE_SLUG = 'context-spike-demo';
const SPIKE_SPEC = [
  '---',
  `slug: ${SPIKE_SLUG}`,
  `title: ${SPIKE_SLUG}`,
  'status: ready-to-implement',
  '---',
  `# ${SPIKE_SLUG}`,
  '',
  '## Acceptance Criteria',
  '',
  '- AC1: The system shall exercise a context checkpoint.',
  ''
].join('\n');

function readDocLines(file) {
  return fs.readFileSync(file, 'utf8').split('\n');
}

function captureLogs(fn) {
  const logs = [];
  const originals = { log: console.log, warn: console.warn, error: console.error };
  console.log = (...args) => logs.push(args.join(' '));
  console.warn = (...args) => logs.push(args.join(' '));
  console.error = (...args) => logs.push(args.join(' '));
  try {
    return { result: fn(), logs };
  } finally {
    console.log = originals.log;
    console.warn = originals.warn;
    console.error = originals.error;
  }
}

function hostCompactionAnswer(overrides = {}) {
  return {
    contextPercent: 72,
    compactionAvailable: true,
    nativeCompactionCommand: 'opencode api post /api/session/ses_spike/compact --data {}',
    recommendation: 'compact_then_proceed',
    ...overrides
  };
}

function setupRunProject(t, { config = {}, specContent = SPIKE_SPEC } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00216-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.writeFileSync(path.join(specsDir, `${SPIKE_SLUG}.md`), specContent, 'utf8');
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    retro: { enabled: false },
    scmProvider: 'none',
    ...config
  }, null, 2), 'utf8');
  return root;
}

function writeSpikeState(root, runId, { pausedAtStep8 = true } = {}) {
  stateManager.createRunState({
    root,
    slug: SPIKE_SLUG,
    runId,
    specPath: `.sdw/specs/${SPIKE_SLUG}.md`,
    overwrite: true
  });
  for (let step = 1; step <= 7; step += 1) {
    const output = step === 4
      ? {
          tasks: {
            'task-1': {
              id: 'task-1',
              status: 'completed',
              filesChanged: ['src/app.cjs'],
              commitSha: 'spike-task-sha'
            }
          },
          gates: { tests: { status: 'passed' } }
        }
      : (step === 5 ? { score: 9, passed: true } : {});
    stateManager.updateStepState(root, runId, step, 'completed', output);
  }
  const state = stateManager.loadRunState(root, runId);
  state.status = 'paused';
  state.currentStep = pausedAtStep8 ? 8 : 4;
  state.score = 9;
  state.scoreIteration = 2;
  state.deliveryCommit = 'spike-delivery-sha';
  state.baseCommit = 'spike-base-sha';
  state.steps[4].tasks = {
    'task-1': {
      id: 'task-1',
      status: 'completed',
      filesChanged: ['src/app.cjs'],
      commitSha: 'spike-task-sha'
    }
  };
  if (!pausedAtStep8) state.steps[8].status = 'pending';
  return stateManager.saveRunState(root, state);
}

function writeMinimalSpec(root, name, slug) {
  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  const file = path.join(specsDir, name);
  fs.writeFileSync(file, `---\nslug: ${slug}\ntitle: "${slug}"\n---\n# ${slug}\n\n## Acceptance Criteria\n\n- AC1: The system shall exist.\n`, 'utf8');
  return file;
}

function writeCompletedState(root, runId) {
  const stateDir = path.join(root, '.sdw', 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  fs.writeFileSync(path.join(stateDir, `${runId}.state.json`), JSON.stringify({
    runId,
    status: 'completed',
    specSlug: 'batch-fixture',
    deliveryCommit: `commit-${runId}`,
    branch: 'develop'
  }, null, 2), 'utf8');
}

function rowForLine(lines, label) {
  const line = lines.find((candidate) => candidate.startsWith(`| ${label}`));
  assert.ok(line, `expected matrix/map row for ${label}`);
  return line;
}

function tableCells(line) {
  return line.split('|').slice(1, -1).map((cell) => cell.trim());
}

test('AC1: capability matrix covers opencode, antigravity/agy, claude, cursor, and codex with sourced or explicit unknown cells', () => {
  const lines = readDocLines(FEASIBILITY_DOC);
  const matrixStart = lines.findIndex((line) => line.startsWith('| Harness | Context query | Programmatic compaction | Session effect | Headless / subagent access |'));
  assert.ok(matrixStart >= 0, 'capability matrix table exists');
  const header = tableCells(lines[matrixStart]);
  assert.equal(header.length, 5, 'matrix has harness plus four capability columns');
  const rows = lines.slice(matrixStart + 2).filter((line) => line.startsWith('| `'));
  assert.equal(rows.length, 5, 'matrix has five harness rows');
  const harnesses = ['opencode', 'antigravity', 'claude', 'cursor', 'codex'];
  for (const harness of harnesses) {
    const row = rows.find((line) => tableCells(line)[0].includes(harness));
    assert.ok(row, `matrix row covers ${harness}`);
    const cells = tableCells(row);
    assert.equal(cells.length, 5, `${harness} row keeps five cells`);
    for (const cell of cells.slice(1)) {
      assert.ok(/`docs: https?:\/\/|`help: |explicit unknown/i.test(cell), `${harness} cell cites docs/help/unknown: ${cell}`);
    }
  }
  const doc = lines.join('\n');
  for (const helpAnchor of ['opencode --help', 'opencode api --help', 'opencode run --help', 'agy --help', 'agy conversations --help']) {
    assert.ok(doc.includes(helpAnchor), `study records captured help output for ${helpAnchor}`);
  }
});

test('AC2: checkpoint map names every sdw-run step-advance and sdw-batch item-boundary anchor, owner, and pre-advance feasibility', () => {
  const lines = readDocLines(FEASIBILITY_DOC);
  const mapStart = lines.findIndex((line) => line.startsWith('| Checkpoint | File / function anchor | Owner | Pre-advance host query possible? |'));
  assert.ok(mapStart >= 0, 'checkpoint map table exists');
  const rows = lines.slice(mapStart + 2).filter((line) => line.startsWith('|'));
  const anchors = [
    ['Run start', 'cmdRun'],
    ['Resume re-entry', 'cmdResume'],
    ['Task dispatch', 'cmdTaskNext'],
    ['Task finish', 'cmdTaskFinish'],
    ['Step 5 judge dispatch', 'cmdScoreSubmit'],
    ['Step 7 review rounds', 'cmdReviewFixFinish'],
    ['Step 8 entry', 'step-8-entry'],
    ['sdw-batch item boundary', 'executeQueue']
  ];
  for (const [label, anchor] of anchors) {
    const row = rows.find((line) => line.startsWith(`| ${label}`));
    assert.ok(row, `checkpoint map has row for ${label}`);
    const cells = tableCells(row);
    assert.equal(cells.length, 4, `${label} row has four columns`);
    assert.ok(cells[1].includes(anchor), `${label} names anchor ${anchor}: ${cells[1]}`);
    assert.ok(/\b(CLI|Host agent|host agent)\b/.test(cells[2]), `${label} names CLI or host agent owner: ${cells[2]}`);
    assert.ok(/^(Yes|Only)/i.test(cells[3]), `${label} states pre-advance query feasibility: ${cells[3]}`);
  }
  const protocol = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-run', 'references', 'orchestrator_protocol.md'), 'utf8');
  for (const checkpointLabel of ['run-entry', 'resume-entry', 'task-finish', 'task-dispatch', 'score-submit', 'step-5-judge-dispatch', 'step-7-review-round', 'step-8-entry', 'review-round', 'batch-item-boundary']) {
    assert.ok(protocol.includes(checkpointLabel), `orchestrator protocol documents checkpoint ${checkpointLabel}`);
  }
  const runSource = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs'), 'utf8');
  const batchSource = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-batch', 'scripts', 'batch_queue.cjs'), 'utf8');
  for (const fn of ['function cmdRun', 'function cmdResume', 'function cmdTaskNext', 'function cmdTaskFinish', 'function cmdScoreSubmit', 'function cmdReviewFixFinish']) {
    assert.ok(runSource.includes(fn), `sdw_run.cjs keeps anchor ${fn}`);
  }
  assert.ok(batchSource.includes('function executeQueue'), 'batch_queue.cjs keeps executeQueue anchor');
});

test('AC3: response contract validates all fields and maps missing, malformed, or contradictory answers to proceed-and-record', () => {
  const template = fs.readFileSync(CONTRACT_TEMPLATE, 'utf8');
  for (const field of ['contextPercent', 'compactionAvailable', 'nativeCompactionCommand', 'recommendation']) {
    assert.ok(template.includes(field), `contract template defines ${field}`);
  }
  assert.doesNotMatch(template, /\/compact\b|opencode\s+api|agy\s+-|claude\s+|cursor\s+|codex\s+/i, 'contract template contains no harness-specific command');
  for (const rec of ['proceed', 'compact_then_proceed', 'unknown']) {
    assert.ok(template.includes(rec), `contract template defines recommendation ${rec}`);
  }

  const validAnswer = hostCompactionAnswer();
  const valid = contextCompaction.validateContextResponse(validAnswer);
  assert.equal(valid.status, 'valid');
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.data, validAnswer);
  assert.equal(contextCompaction.validateContextResponse({ ...validAnswer, contextPercent: null, recommendation: 'unknown' }).valid, true);
  assert.equal(contextCompaction.validateContextResponse({ ...validAnswer, contextPercent: 0 }).valid, true);
  assert.equal(contextCompaction.validateContextResponse({ ...validAnswer, contextPercent: 100 }).valid, true);
  assert.equal(contextCompaction.validateContextResponse({ ...validAnswer, compactionAvailable: false, nativeCompactionCommand: null, recommendation: 'proceed' }).valid, true);

  const missingCases = [undefined, null];
  for (const raw of missingCases) {
    const result = contextCompaction.validateContextResponse(raw);
    assert.equal(result.status, 'missing');
    assert.equal(result.valid, false);
    const decision = contextCompaction.evaluateContextCheck({ raw, config: { contextCompaction: { enabled: true } }, checkpoint: 'unit' });
    assert.equal(decision.action, 'proceed');
    assert.equal(decision.reason, 'missing-answer');
    assert.equal(decision.compactionRequested, false);
  }

  const malformedCases = [
    'not-an-object',
    42,
    [],
    {},
    { contextPercent: 62, compactionAvailable: true, nativeCompactionCommand: 'cmd' },
    { ...validAnswer, contextPercent: 101 },
    { ...validAnswer, contextPercent: -1 },
    { ...validAnswer, contextPercent: '62' },
    { ...validAnswer, contextPercent: Number.NaN },
    { ...validAnswer, contextPercent: Infinity },
    { ...validAnswer, compactionAvailable: 'yes' },
    { ...validAnswer, nativeCompactionCommand: '' },
    { ...validAnswer, nativeCompactionCommand: 42 },
    { ...validAnswer, recommendation: 'compact' },
    { ...validAnswer, unexpected: true }
  ];
  for (const raw of malformedCases) {
    const validation = contextCompaction.validateContextResponse(raw);
    assert.equal(validation.status, 'malformed', `malformed answer rejected: ${JSON.stringify(raw)}`);
    const decision = contextCompaction.evaluateContextCheck({ raw, config: { contextCompaction: { enabled: true } }, checkpoint: 'unit' });
    assert.equal(decision.action, 'proceed', `malformed maps to proceed: ${JSON.stringify(raw)}`);
    assert.equal(decision.reason, 'malformed-answer');
    assert.equal(decision.compactionRequested, false);
  }
  const parseErrorDecision = contextCompaction.evaluateContextCheck({
    raw: null,
    parseError: 'invalid JSON',
    config: { contextCompaction: { enabled: true } },
    checkpoint: 'unit'
  });
  assert.equal(parseErrorDecision.action, 'proceed');
  assert.equal(parseErrorDecision.reason, 'malformed-answer');
  assert.equal(parseErrorDecision.compactionRequested, false);

  const contradictoryCases = [
    { ...validAnswer, compactionAvailable: false, nativeCompactionCommand: null },
    { ...validAnswer, nativeCompactionCommand: null },
    { ...validAnswer, compactionAvailable: false },
    { ...validAnswer, contextPercent: null }
  ];
  for (const raw of contradictoryCases) {
    const validation = contextCompaction.validateContextResponse(raw);
    assert.equal(validation.status, 'contradictory', `contradictory answer classified: ${JSON.stringify(raw)}`);
    assert.equal(validation.valid, false);
    const decision = contextCompaction.evaluateContextCheck({ raw, config: { contextCompaction: { enabled: true } }, checkpoint: 'unit' });
    assert.equal(decision.action, 'proceed', `contradictory maps to proceed: ${JSON.stringify(raw)}`);
    assert.equal(decision.reason, 'contradictory-answer');
    assert.equal(decision.compactionRequested, false);
  }

  // Contradictory compact_then_proceed with availability false even with a command.
  const contradictoryWithCommand = { ...validAnswer, compactionAvailable: false };
  const contradicted = contextCompaction.validateContextResponse(contradictoryWithCommand);
  assert.equal(contradicted.status, 'contradictory');

  // Above threshold without capability records unknown-capability and proceeds.
  const unknownCapability = contextCompaction.evaluateContextCheck({
    raw: { contextPercent: 80, compactionAvailable: false, nativeCompactionCommand: null, recommendation: 'proceed' },
    config: { contextCompaction: { enabled: true, thresholdPercent: 50 } },
    checkpoint: 'unit'
  });
  assert.equal(unknownCapability.action, 'proceed');
  assert.equal(unknownCapability.reason, 'unknown-capability');
  assert.equal(unknownCapability.compactionRequested, false);

  // Below threshold proceeds even with a valid compact recommendation.
  const below = contextCompaction.evaluateContextCheck({
    raw: hostCompactionAnswer({ contextPercent: 50 }),
    config: { contextCompaction: { enabled: true, thresholdPercent: 50 } },
    checkpoint: 'unit'
  });
  assert.equal(below.action, 'proceed');
  assert.equal(below.reason, 'below-or-at-threshold');
  assert.equal(below.compactionRequested, false);

  // Threshold is configurable.
  const customThreshold = contextCompaction.evaluateContextCheck({
    raw: hostCompactionAnswer({ contextPercent: 40 }),
    config: { contextCompaction: { enabled: true, thresholdPercent: 30 } },
    checkpoint: 'unit'
  });
  assert.equal(customThreshold.action, 'compact_requested');
  assert.equal(customThreshold.compactionRequested, true);
});

test('AC4: one-harness spike records above-threshold check, requests host compaction, and resumes from disk without losing task, score, or delivery progress', (t) => {
  // Pure-state guard checks first.
  const state = { contextChecks: [] };
  const first = contextCompaction.runRunContextCheck({
    state,
    config: { contextCompaction: { enabled: true, thresholdPercent: 50 } },
    checkpoint: 'resume-entry',
    step: 8,
    answer: hostCompactionAnswer()
  });
  assert.equal(first.action, 'compact_requested');
  assert.equal(first.compactionRequested, true);
  assert.equal(state.contextChecks.length, 1);
  assert.equal(state.contextChecks[0].checkpoint, 'resume-entry');
  assert.equal(state.contextChecks[0].contextPercent, 72);
  assert.equal(state.contextChecks[0].thresholdPercent, 50);
  assert.equal(state.contextChecks[0].nativeCompactionCommand, hostCompactionAnswer().nativeCompactionCommand);
  assert.equal(state.contextChecks[0].validation, 'valid');

  const duplicate = contextCompaction.runRunContextCheck({
    state,
    config: { contextCompaction: { enabled: true, thresholdPercent: 50 } },
    checkpoint: 'run-entry',
    step: 8,
    answer: hostCompactionAnswer()
  });
  assert.equal(duplicate.action, 'proceed');
  assert.equal(duplicate.reason, 'already-compacted-this-crossing');
  assert.equal(duplicate.compactionRequested, false);
  assert.equal(state.contextChecks.length, 2);

  const afterDrop = contextCompaction.runRunContextCheck({
    state,
    config: { contextCompaction: { enabled: true, thresholdPercent: 50 } },
    checkpoint: 'run-entry',
    step: 8,
    answer: hostCompactionAnswer({ contextPercent: 30, recommendation: 'proceed' })
  });
  assert.equal(afterDrop.action, 'proceed');
  assert.equal(afterDrop.reason, 'below-or-at-threshold');
  const newCrossing = contextCompaction.runRunContextCheck({
    state,
    config: { contextCompaction: { enabled: true, thresholdPercent: 50 } },
    checkpoint: 'run-entry',
    step: 8,
    answer: hostCompactionAnswer()
  });
  assert.equal(newCrossing.action, 'compact_requested', 'usage drop re-arms a later threshold crossing');
  assert.equal(newCrossing.compactionRequested, true);

  const stepState = {
    contextChecks: [{
      at: new Date().toISOString(),
      checkpoint: 'task-finish',
      step: 4,
      contextPercent: 72,
      compactionAvailable: true,
      nativeCompactionCommand: hostCompactionAnswer().nativeCompactionCommand,
      recommendation: 'compact_then_proceed',
      validation: 'valid',
      issues: [],
      thresholdPercent: 50,
      action: 'compact_requested',
      reason: 'threshold-crossed',
      compactionRequested: true
    }]
  };
  const nextStep = contextCompaction.runRunContextCheck({
    state: stepState,
    config: { contextCompaction: { enabled: true, thresholdPercent: 50 } },
    checkpoint: 'score-submit',
    step: 5,
    answer: hostCompactionAnswer()
  });
  assert.equal(nextStep.action, 'compact_requested', 'step change re-arms a request');

  // Real resume path against an on-disk paused run state.
  const root = setupRunProject(t, {
    config: { contextCompaction: { enabled: true, thresholdPercent: 50, mode: 'contract' } }
  });
  const runId = 'run-spike-opencode';
  writeSpikeState(root, runId);
  const answer = hostCompactionAnswer();
  const { result: code, logs } = captureLogs(() => sdwRun.cmdResume({
    root,
    runId,
    skipPr: true,
    contextAnswer: JSON.stringify(answer)
  }));
  assert.equal(code, 0, `resume exits 0 after the spike check; output:\n${logs.join('\n')}`);
  const finalState = stateManager.loadRunState(root, runId);
  assert.equal(finalState.status, 'completed', 'workflow continued from on-disk state through the resume contract');
  assert.equal(finalState.score, 9, 'score preserved');
  assert.equal(finalState.deliveryCommit, 'spike-delivery-sha', 'delivery progress preserved');
  assert.equal(finalState.steps[4].tasks['task-1'].status, 'completed', 'completed task preserved');
  assert.equal(finalState.steps[4].tasks['task-1'].commitSha, 'spike-task-sha', 'task commit preserved');
  assert.ok(Array.isArray(finalState.contextChecks), 'state.contextChecks recorded');
  assert.equal(finalState.contextChecks.length, 2, 'resume-entry and run-entry checks recorded');
  const firstCheck = finalState.contextChecks[0];
  assert.equal(firstCheck.checkpoint, 'resume-entry');
  assert.equal(firstCheck.step, 8);
  assert.equal(firstCheck.action, 'compact_requested');
  assert.equal(firstCheck.compactionRequested, true);
  assert.equal(firstCheck.contextPercent, 72);
  assert.equal(firstCheck.thresholdPercent, 50);
  assert.equal(firstCheck.nativeCompactionCommand, answer.nativeCompactionCommand);
  const secondCheck = finalState.contextChecks[1];
  assert.equal(secondCheck.checkpoint, 'run-entry');
  assert.equal(secondCheck.action, 'proceed');
  assert.equal(secondCheck.reason, 'already-compacted-this-crossing');
  assert.equal(secondCheck.compactionRequested, false);
  const output = logs.join('\n');
  assert.match(output, /requesting native compaction through the host response contract/);
  assert.ok(output.includes(answer.nativeCompactionCommand), 'host-supplied command printed for the host to execute');
  assert.match(output, /resume the workflow|resume from on-disk state/i);
});

test('AC5: disabled or absent gate preserves sdw-run and sdw-batch behavior, exit codes, and state/manifest shape', (t) => {
  // sdw-run: absent gate and explicit disabled gate ignore host answers and add no contextChecks.
  for (const variant of ['absent', 'disabled']) {
    const config = variant === 'disabled' ? { contextCompaction: { enabled: false } } : {};
    const root = setupRunProject(t, { config });
    const runId = `run-disabled-${variant}`;
    writeSpikeState(root, runId);
    const { result: code, logs } = captureLogs(() => sdwRun.cmdResume({
      root,
      runId,
      skipPr: true,
      contextAnswer: JSON.stringify(hostCompactionAnswer())
    }));
    assert.equal(code, 0, `${variant}: resume still exits 0; output:\n${logs.join('\n')}`);
    const state = stateManager.loadRunState(root, runId);
    assert.equal(state.status, 'completed', `${variant}: workflow completes`);
    assert.equal(state.score, 9, `${variant}: score unchanged`);
    assert.equal(state.deliveryCommit, 'spike-delivery-sha', `${variant}: delivery commit unchanged`);
    assert.equal(state.steps[4].tasks['task-1'].status, 'completed', `${variant}: task progress unchanged`);
    assert.equal(Object.prototype.hasOwnProperty.call(state, 'contextChecks'), false, `${variant}: no contextChecks field added`);
    assert.doesNotMatch(logs.join('\n'), /Context check at/, `${variant}: no checkpoint output emitted`);
  }

  // sdw-batch: absent and disabled gates keep manifest shape and outcomes.
  for (const variant of ['absent', 'disabled']) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-batch-disabled-${variant}-`));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    const alpha = writeMinimalSpec(root, '00001-alpha.md', '00001-alpha');
    const beta = writeMinimalSpec(root, '00002-beta.md', '00002-beta');
    if (variant === 'disabled') {
      fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
        specsDir: '{projectRoot}/.sdw/specs',
        contextCompaction: { enabled: false }
      }, null, 2), 'utf8');
    }
    const { result: code } = captureLogs(() => batchQueue.runBatch([alpha, beta], {
      root,
      noSync: true,
      contextAnswer: hostCompactionAnswer(),
      _invoke: ({ runId }) => {
        writeCompletedState(root, runId);
        return 0;
      }
    }));
    assert.equal(code, 0, `${variant}: batch exits 0`);
    const manifest = batchQueue.loadManifest(batchQueue.loadConfig(root));
    assert.equal(manifest.status, 'completed', `${variant}: batch completes`);
    assert.deepEqual(manifest.queue.map((item) => item.status), ['completed', 'completed'], `${variant}: items complete`);
    assert.equal(Object.prototype.hasOwnProperty.call(manifest, 'contextChecks'), false, `${variant}: manifest has no contextChecks`);
  }

  // sdw-config schema/defaults and validator.
  const schemaCopies = [
    sdwConfig.DEFAULT_SCHEMA,
    JSON.parse(fs.readFileSync(path.join(REPO_ROOT, '.sdw', 'config.schema.json'), 'utf8')),
    JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-config', 'references', 'config.schema.json'), 'utf8'))
  ];
  for (const schema of schemaCopies) {
    const section = schema.properties.contextCompaction;
    assert.ok(section, 'schema declares contextCompaction');
    assert.equal(section.properties.enabled.type, 'boolean');
    assert.equal(section.properties.enabled.default, false, 'gate disabled by default');
    assert.equal(section.properties.thresholdPercent.type, 'number');
    assert.equal(section.properties.thresholdPercent.default, 50);
    assert.deepEqual(section.properties.mode.enum, ['contract']);
    assert.equal(section.properties.mode.default, 'contract');
  }
  assert.equal(
    fs.readFileSync(path.join(REPO_ROOT, '.sdw', 'config.schema.json'), 'utf8'),
    fs.readFileSync(path.join(REPO_ROOT, 'skills', 'sdw-config', 'references', 'config.schema.json'), 'utf8'),
    'schema copies stay byte-identical'
  );
  assert.equal(sdwConfig.DEFAULT_CONFIG.contextCompaction.enabled, false);
  assert.equal(sdwConfig.DEFAULT_CONFIG.contextCompaction.thresholdPercent, 50);
  assert.equal(sdwConfig.loadConfig(REPO_ROOT).contextCompaction.enabled, false);
  assert.equal(sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', contextCompaction: { enabled: true, thresholdPercent: 50, mode: 'contract' } }).valid, true);
  for (const bad of [
    { contextCompaction: 'yes' },
    { contextCompaction: { enabled: 'yes' } },
    { contextCompaction: { thresholdPercent: 101 } },
    { contextCompaction: { thresholdPercent: -1 } },
    { contextCompaction: { mode: 'probe' } }
  ]) {
    const result = sdwConfig.validateConfigSchema({ specsDir: '.sdw/specs', ...bad });
    assert.equal(result.valid, false, `invalid contextCompaction rejected: ${JSON.stringify(bad)}`);
    assert.ok(result.errors.some((error) => error.includes('contextCompaction')), 'error names contextCompaction');
  }
});

test('AC5: enabled batch records every item-boundary check in manifest.contextChecks and enforces at-most-once per crossing', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-enabled-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const alpha = writeMinimalSpec(root, '00001-alpha.md', '00001-alpha');
  const beta = writeMinimalSpec(root, '00002-beta.md', '00002-beta');
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    contextCompaction: { enabled: true, thresholdPercent: 50 }
  }, null, 2), 'utf8');
  const { result: code } = captureLogs(() => batchQueue.runBatch([alpha, beta], {
    root,
    noSync: true,
    contextAnswer: [hostCompactionAnswer(), hostCompactionAnswer()],
    _invoke: ({ runId }) => {
      writeCompletedState(root, runId);
      return 0;
    }
  }));
  assert.equal(code, 0);
  const manifest = batchQueue.loadManifest(batchQueue.loadConfig(root));
  assert.equal(manifest.status, 'completed');
  assert.equal(manifest.contextChecks.length, 2, 'every item boundary check recorded');
  assert.equal(manifest.contextChecks[0].checkpoint, 'batch-item-boundary');
  assert.equal(manifest.contextChecks[0].itemSlug, '00001-alpha');
  assert.equal(manifest.contextChecks[0].action, 'compact_requested');
  assert.equal(manifest.contextChecks[0].compactionRequested, true);
  assert.equal(manifest.contextChecks[0].nativeCompactionCommand, hostCompactionAnswer().nativeCompactionCommand);
  assert.equal(manifest.contextChecks[1].itemSlug, '00002-beta');
  assert.equal(manifest.contextChecks[1].action, 'proceed');
  assert.equal(manifest.contextChecks[1].reason, 'already-compacted-this-crossing');
  assert.equal(manifest.contextChecks[1].compactionRequested, false);

  // Malformed and missing batch answers fail open and are recorded.
  const root2 = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-enabled-malformed-'));
  t.after(() => fs.rmSync(root2, { recursive: true, force: true }));
  const gamma = writeMinimalSpec(root2, '00001-gamma.md', '00001-gamma');
  const delta = writeMinimalSpec(root2, '00002-delta.md', '00002-delta');
  fs.writeFileSync(path.join(root2, '.sdw', 'config.json'), JSON.stringify({
    specsDir: '{projectRoot}/.sdw/specs',
    contextCompaction: { enabled: true, thresholdPercent: 50 }
  }, null, 2), 'utf8');
  const { result: malformedCode, logs } = captureLogs(() => batchQueue.runBatch([gamma, delta], {
    root: root2,
    noSync: true,
    contextAnswer: ['{ not json', undefined],
    _invoke: ({ runId }) => {
      writeCompletedState(root2, runId);
      return 0;
    }
  }));
  assert.equal(malformedCode, 0, 'malformed batch answers never fail the queue');
  const manifest2 = batchQueue.loadManifest(batchQueue.loadConfig(root2));
  assert.equal(manifest2.status, 'completed');
  assert.equal(manifest2.contextChecks.length, 2);
  assert.equal(manifest2.contextChecks[0].validation, 'malformed');
  assert.equal(manifest2.contextChecks[0].action, 'proceed');
  assert.equal(manifest2.contextChecks[0].compactionRequested, false);
  assert.equal(manifest2.contextChecks[1].validation, 'missing');
  assert.equal(manifest2.contextChecks[1].action, 'proceed');
  assert.equal(manifest2.contextChecks[1].compactionRequested, false);
  assert.match(logs.join('\n'), /proceed \(malformed-answer\)/);
});

test('AC6: go/no-go draft names each harness mechanism, config surface, and fail-open rule; no vendor compaction command is hardcoded under skills/', () => {
  const draft = fs.readFileSync(GO_NO_GO_DOC, 'utf8');
  for (const harness of ['opencode', 'antigravity', 'claude', 'cursor', 'codex']) {
    assert.ok(new RegExp(harness, 'i').test(draft), `draft names harness ${harness}`);
  }
  assert.match(draft, /documented-API/);
  assert.match(draft, /response contract/i);
  assert.match(draft, /unsupported/i);
  for (const key of ['contextCompaction', 'thresholdPercent', 'enabled', 'mode']) {
    assert.ok(draft.includes(key), `draft names config key ${key}`);
  }
  assert.match(draft, /fail[- ]open/i);

  const validator = path.join(REPO_ROOT, 'skills', 'sdw-spec', 'scripts', 'validate_spec.cjs');
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const validated = spawnSync(process.execPath, [validator, '--mode=authoring', GO_NO_GO_DOC], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env
  });
  assert.equal(validated.status, 0, `draft passes authoring validation:\n${validated.stdout}\n${validated.stderr}`);

  const forbiddenPatterns = [
    /(?:^|[^A-Za-z0-9_-])\/compact\b/,
    /opencode\s+api\s+post\s+[^\n]*\/compact/i,
    /agy\s+[^\n]*\/compact/i,
    /codex\s+exec\s+[^\n]*compact/i,
    /claude\s+[^\n]*\/compact/i,
    /cursor\s+[^\n]*\/compact/i
  ];
  const walk = (dir) => {
    const files = [];
    for (const name of fs.readdirSync(dir)) {
      const abs = path.join(dir, name);
      if (fs.statSync(abs).isDirectory()) files.push(...walk(abs));
      else files.push(abs);
    }
    return files;
  };
  for (const file of walk(path.join(REPO_ROOT, 'skills'))) {
    const content = fs.readFileSync(file, 'utf8');
    for (const pattern of forbiddenPatterns) {
      assert.doesNotMatch(content, pattern, `no vendor-specific compaction command hardcoded in ${path.relative(REPO_ROOT, file)}`);
    }
  }
  const template = fs.readFileSync(CONTRACT_TEMPLATE, 'utf8');
  assert.doesNotMatch(template, /\/compact\b/i, 'contract template has no vendor-specific compaction command');
});
