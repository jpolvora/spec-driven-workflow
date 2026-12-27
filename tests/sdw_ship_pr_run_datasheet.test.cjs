'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const sdwShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');

// Spec 00453: preserve Step 8 startedAt across persistShipState and keep the
// refreshed PR datasheet consistent with the final persisted run state.

const SLUG = '00427-run-datasheet';
const ROLES = ['implement', 'test', 'judge', 'reviewer', 'fixer', 'ship', 'retro', 'refine'];
const STEP8_STARTED_AT = '2026-01-01T00:00:50.000Z';

function setupWorkspace() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00453-datasheet-'));
  fs.mkdirSync(path.join(tmpDir, '.sdw', 'specs'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, '.sdw', 'state'), { recursive: true });
  const profiles = {};
  for (const role of ROLES) {
    profiles[role] = { agent: 'opencode', model: `provider/${role}-model`, effort: role === 'implement' ? 'max' : 'high' };
  }
  const config = {
    scmProvider: 'github',
    baseBranch: 'master',
    pushDelivery: false,
    scmCodeReviewEnabled: false,
    requiredBuild: false,
    runAllTests: false,
    securityChecksEnabled: false,
    enableTestingFeatures: true,
    scoreMin: 9,
    prePrCommand: '',
    prePrInstructions: '',
    constitution: { enabled: false },
    activeProfile: 'opencode',
    profiles: { opencode: profiles },
    harness: { adapter: 'opencode' }
  };
  fs.writeFileSync(path.join(tmpDir, '.sdw', 'config.json'), JSON.stringify(config, null, 2), 'utf8');
  fs.writeFileSync(path.join(tmpDir, '.sdw', 'specs', `${SLUG}.md`), [
    '---',
    'id: "453"',
    `slug: ${SLUG}`,
    'title: "Preserve Step 8 startedAt"',
    'source: github',
    'sourceIssue: 453',
    '---',
    '# Specification — Preserve Step 8 startedAt',
    '',
    '### Goal',
    '',
    'Step 8 shows a real started timestamp and duration in the PR datasheet.',
    '',
    '### User-visible change',
    '',
    '- Reviewers see the Step 8 start time and duration.',
    '',
    '### Acceptance Criteria',
    '',
    '- AC1: preserve Step 8 startedAt.',
    ''
  ].join('\n'), 'utf8');
  return { tmpDir, config };
}

function completedSteps() {
  const step = (name, status, startedAt, completedAt, output) => ({
    name, status, startedAt, completedAt, output: output || {}
  });
  return {
    1: step('derivation', 'skipped', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:05.000Z', { reason: 'turbo' }),
    2: step('refinement', 'completed', '2026-01-01T00:00:05.000Z', '2026-01-01T00:00:10.000Z'),
    3: step('dag_generation', 'completed', '2026-01-01T00:00:10.000Z', '2026-01-01T00:00:15.000Z', { guardrail: 'pass', tasks: [] }),
    4: step('implementation', 'completed', '2026-01-01T00:00:15.000Z', '2026-01-01T00:00:45.000Z'),
    5: step('scoring', 'completed', '2026-01-01T00:00:45.000Z', '2026-01-01T00:00:50.000Z'),
    6: step('delivery_commit', 'completed', '2026-01-01T00:00:50.000Z', '2026-01-01T00:00:52.000Z'),
    7: step('code_review', 'completed', '2026-01-01T00:00:52.000Z', '2026-01-01T00:00:58.000Z')
  };
}

function runState(overrides = {}) {
  return {
    runId: 'run-00453-1',
    specSlug: SLUG,
    specPath: `.sdw/specs/${SLUG}.md`,
    mode: 'full',
    turboForced: false,
    turboAuto: false,
    turboFallback: null,
    refineMode: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:01:00.000Z',
    score: 9,
    worktrees: [],
    worktreeSkipReason: null,
    steps: completedSteps(),
    ...overrides
  };
}

function writeRunState(tmpDir, state) {
  fs.writeFileSync(
    path.join(tmpDir, '.sdw', 'state', `${state.runId}.state.json`),
    JSON.stringify(state, null, 2),
    'utf8'
  );
}

function readRunState(tmpDir, runId) {
  return JSON.parse(fs.readFileSync(path.join(tmpDir, '.sdw', 'state', `${runId}.state.json`), 'utf8'));
}

// Fake git/gh executor for a reused PR #88, modeled on the 00436 retry test.
function reusePrExecutor(box) {
  return (cmd) => {
    if (cmd.startsWith('git log')) {
      return 'a1b2c3d4e5f6\x1fa1b2c3d\x1ffeat(datasheet): add run datasheet\x1fSDW Tester\x1f2026-01-01';
    }
    if (cmd.startsWith('git diff')) return 'M\tskills/sdw-ship-pr/scripts/sdw_ship_pr.cjs';
    if (cmd.startsWith('git rev-parse --short HEAD')) return 'a1b2c3d';
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo', visibility: 'PRIVATE' });
    if (cmd.includes('gh pr list')) {
      return JSON.stringify([{ number: 88, url: 'https://example.test/pull/88', headRefName: 'feature/datasheet', baseRefName: 'master', title: 'Existing PR' }]);
    }
    if (cmd.includes('gh pr view 88 --json body')) {
      return JSON.stringify({ body: box.storedBody });
    }
    if (cmd.includes('gh api') && cmd.includes('/pulls/') && cmd.includes('-X PATCH')) {
      const match = cmd.match(/--input\s+"([^"]+)"/) || cmd.match(/--input\s+(\S+)/);
      if (match && fs.existsSync(match[1])) {
        box.storedBody = JSON.parse(fs.readFileSync(match[1], 'utf8')).body;
        box.patchBodies.push(box.storedBody);
      }
      return '{}';
    }
    return '';
  };
}

async function runReuseShip(tmpDir, config, state) {
  writeRunState(tmpDir, state);
  const box = {
    storedBody: 'Foreign reviewer notes\n\n## Run datasheet\n\n- Run id: stale-run\n\n## Notes\nKeep me.',
    patchBodies: []
  };
  const report = await sdwShipPr.runShipPr({
    projectRoot: tmpDir, config, head: 'feature/datasheet', base: 'master',
    specSlug: SLUG, runId: state.runId
  }, reusePrExecutor(box));
  assert.strictEqual(report.success, true);
  assert.ok(box.patchBodies.length > 0, 'reused PR body was rewritten');
  return { report, finalBody: box.patchBodies[box.patchBodies.length - 1] };
}

test('00453 AC1/AC2/NS1/NS2: persistShipState preserves Step 8 startedAt and refreshed datasheet renders duration and started time', async () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    const state = runState({
      runId: 'run-00453-ac1',
      steps: {
        ...completedSteps(),
        8: { name: 'pr_preparation', status: 'failed', startedAt: STEP8_STARTED_AT, completedAt: '2026-01-01T00:01:30.000Z', timestamp: '2026-01-01T00:01:30.000Z', output: {} }
      }
    });
    const { finalBody } = await runReuseShip(tmpDir, config, state);
    const persisted = readRunState(tmpDir, state.runId);
    assert.strictEqual(persisted.steps[8].status, 'completed', 'persisted Step 8 is completed');
    assert.strictEqual(persisted.steps[8].startedAt, STEP8_STARTED_AT,
      'persisted Step 8 startedAt is preserved instead of being overwritten with null/absent');
    assert.ok(Date.parse(persisted.steps[8].completedAt) >= Date.parse(STEP8_STARTED_AT),
      'persisted Step 8 completion is at or after the preserved start');
    const row = finalBody.split('\n').find((line) => line.startsWith('| 8 |'));
    assert.ok(row, 'final body renders a Step 8 row');
    const cells = row.split('|').map((cell) => cell.trim());
    // cells: ['', '8', '`pr_preparation`', '`completed`', duration, started, completed, skip, '']
    assert.strictEqual(cells[3], '`completed`', 'Step 8 row is completed');
    assert.notStrictEqual(cells[4], 'n/a', `Step 8 duration is not n/a: ${row}`);
    assert.notStrictEqual(cells[4], '-', `Step 8 duration is rendered: ${row}`);
    assert.strictEqual(cells[5], STEP8_STARTED_AT, `Step 8 started renders the preserved start: ${row}`);
    assert.strictEqual(cells[6], persisted.steps[8].completedAt, `Step 8 completed renders the persisted completion: ${row}`);
    assert.match(finalBody, /Total duration: (?!n\/a)/, 'total duration is rendered from persisted timestamps');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00453 AC3/NS3: sdw-run adoption of ship-persisted Step 8 leaves datasheet total and row matching final persisted state', () => {
  const { tmpDir, config } = setupWorkspace();
  try {
    assert.strictEqual(typeof sdwRun.adoptShipPersistedStep8, 'function',
      'sdw_run exports the Step 8 adoption finalization used after ship-pr');
    const shipCompletedAt = '2026-01-01T00:10:00.000Z';
    const state = runState({
      runId: 'run-00453-ac3',
      updatedAt: shipCompletedAt,
      blockedGate: { gate: 'convergence', step: 8, detail: 'stale', at: '2026-01-01T00:02:00.000Z' },
      steps: {
        ...completedSteps(),
        8: {
          name: 'pr_preparation', status: 'completed', startedAt: STEP8_STARTED_AT,
          timestamp: shipCompletedAt, completedAt: shipCompletedAt,
          output: { pullRequest: { number: 88, url: 'https://example.test/pull/88' }, shipStatus: 'delivered' }
        }
      }
    });
    writeRunState(tmpDir, state);
    const beforeLines = sdwShipPr.buildRunDatasheetLines({
      projectRoot: tmpDir, specSlug: SLUG, runId: state.runId, config, state
    });
    const beforeRow = beforeLines.find((line) => line.startsWith('| 8 |'));
    const beforeTotal = beforeLines.find((line) => line.startsWith('- Total duration:'));
    assert.ok(beforeRow && beforeRow.includes('| 9m 10s |'), `pre-adoption Step 8 row: ${beforeRow}`);

    const adopted = sdwRun.adoptShipPersistedStep8(tmpDir, { runId: state.runId }, {
      title: `feat(${SLUG}): implement ${SLUG}`,
      head: 'feature/datasheet',
      base: 'master',
      pullRequest: { number: 88, url: 'https://example.test/pull/88' },
      shipStatus: 'delivered',
      merge: { ok: true }
    });
    assert.ok(adopted, 'completed ship-persisted Step 8 is adopted');

    const persisted = readRunState(tmpDir, state.runId);
    assert.strictEqual(persisted.updatedAt, shipCompletedAt, 'final updatedAt is not rewritten after the datasheet refresh');
    assert.strictEqual(persisted.steps[8].completedAt, shipCompletedAt, 'final Step 8 completedAt is not rewritten');
    assert.strictEqual(persisted.steps[8].startedAt, STEP8_STARTED_AT, 'final Step 8 startedAt is preserved');
    assert.strictEqual(persisted.steps[8].output.head, 'feature/datasheet', 'orchestrator payload head is merged into Step 8 output');
    assert.strictEqual(persisted.steps[8].output.shipStatus, 'delivered', 'ship output is retained');
    assert.deepStrictEqual(persisted.merge, { ok: true }, 'top-level merge mirror is applied');
    assert.strictEqual(persisted.blockedGate, undefined, 'stale blockedGate marker is cleared');

    const afterLines = sdwShipPr.buildRunDatasheetLines({
      projectRoot: tmpDir, specSlug: SLUG, runId: state.runId, config, state: persisted
    });
    const afterRow = afterLines.find((line) => line.startsWith('| 8 |'));
    const afterTotal = afterLines.find((line) => line.startsWith('- Total duration:'));
    assert.strictEqual(afterRow, beforeRow, 'final Step 8 row matches the refreshed body row');
    assert.strictEqual(afterTotal, beforeTotal, 'final total duration matches the refreshed body total');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('00453 AC3: adoption declines when ship-pr did not persist a completed Step 8', () => {
  const { tmpDir } = setupWorkspace();
  try {
    const state = runState({
      runId: 'run-00453-ac3-decline',
      steps: {
        ...completedSteps(),
        8: { name: 'pr_preparation', status: 'in_progress', startedAt: STEP8_STARTED_AT, completedAt: null, output: null }
      }
    });
    writeRunState(tmpDir, state);
    const adopted = sdwRun.adoptShipPersistedStep8(tmpDir, { runId: state.runId }, { head: 'feature/datasheet' });
    assert.strictEqual(adopted, null, 'in-progress Step 8 keeps the legacy updateStepState finalization path');
    const persisted = readRunState(tmpDir, state.runId);
    assert.strictEqual(persisted.steps[8].status, 'in_progress', 'declined adoption does not rewrite persisted state');
    assert.strictEqual(persisted.steps[8].startedAt, STEP8_STARTED_AT, 'declined adoption preserves startedAt');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
