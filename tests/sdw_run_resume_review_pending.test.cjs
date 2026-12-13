'use strict';

// Spec 00120 (issue #171, Retro RETRO-102) AC1: `sdw-run resume` must
// re-drive Step 8 ship convergence/merge for a run whose steps all
// resolved but whose delivery never landed: `shipStatus: review_pending`
// (producer: sdw-ship-pr reports it when convergence has not settled), or
// a merge recorded `ok: false` (attempted/refused, or accepted but never
// observed MERGED; producer shape: `shipStatus: awaiting_merge`, and the
// delivered-but-refused merge the sdw-batch awaiting-merge reconciliation
// consumes via `state.merge.ok`). A merge recorded `ok: null` was requested
// but never applied (review convergence disabled, no pull request, SCM
// provider disabled) and is NOT pending: producers re-record that shape on
// every re-drive, so it must stay a no-op. A run with `shipStatus:
// delivered` and an observed merge stays a no-op, including when only one
// mirror observed it and the other still carries stale `ok: false`.
//
// Expected (issue #171):
// - completed + review_pending -> resume invokes sdw-ship-pr instead of
//   declaring "Workflow completed successfully" without shipping;
// - completed + delivered/observed-merge -> resume is a no-op (exact
//   fallback: zero ship invocations, Step 8 timestamp untouched);
// - legacy completed records predating the shipStatus/merge markers ->
//   same exact no-op fallback (no marker, no proven pending delivery).

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');

const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');

const SLUG = 'resume-review-pending-demo';
const SPEC_CONTENT = [
  '---',
  `slug: ${SLUG}`,
  `title: ${SLUG}`,
  '---',
  `# ${SLUG}`,
  '',
  '## Acceptance Criteria',
  '',
  '- AC1: The orchestrator shall re-drive ship convergence on resume for review_pending runs.',
  ''
].join('\n');

const STEP_COMPLETED_AT = {
  1: '2026-01-01T00:00:01.000Z',
  2: '2026-01-01T00:00:02.000Z',
  3: '2026-01-01T00:00:03.000Z',
  4: '2026-01-01T00:00:04.000Z',
  5: '2026-01-01T00:00:05.000Z',
  6: '2026-01-01T00:00:06.000Z',
  7: '2026-01-01T00:00:07.000Z',
  8: '2026-01-01T00:00:08.000Z'
};
const STEPS_1_TO_7_COMPLETED_AT = [1, 2, 3, 4, 5, 6, 7].map((s) => STEP_COMPLETED_AT[s]);

const PR_OPEN = { number: 9, url: 'https://example.invalid/pull/9', state: 'OPEN' };
const PR_MERGED = { number: 9, url: 'https://example.invalid/pull/9', state: 'MERGED' };
const MERGE_OBSERVED = {
  requested: true, attempted: true, ok: true, status: 'merged',
  sha: '8d3b33e0000000000000000000000000000000'
};

// Reports in the real sdw-ship-pr shape (sdw_ship_pr.cjs): a settled delivery
// whose merge was observed MERGED, and a still-pending one.
function deliveredMergedReport() {
  return {
    success: true,
    shipStatus: 'delivered',
    blocking: false,
    pushed: true,
    head: `feature/${SLUG}`,
    pullRequest: PR_MERGED,
    merge: MERGE_OBSERVED,
    reviewConvergence: { enabled: true, converged: true, activeThreads: 0, failingChecks: [] }
  };
}

function reviewPendingReport() {
  return {
    success: false,
    shipStatus: 'review_pending',
    blocking: false,
    nonBlocking: true,
    pushed: false,
    pullRequest: PR_OPEN,
    merge: { requested: true, attempted: false, ok: false, reason: 'review did not converge' },
    reviewConvergence: { enabled: true, converged: false, activeThreads: 0, failingChecks: [] }
  };
}

function captureAll(fn) {
  const chunks = [];
  const originals = { log: console.log, warn: console.warn, error: console.error };
  console.log = (...args) => chunks.push(args.join(' '));
  console.warn = (...args) => chunks.push(args.join(' '));
  console.error = (...args) => chunks.push(args.join(' '));
  try {
    return { result: fn(), output: chunks.join('\n') };
  } finally {
    console.log = originals.log;
    console.warn = originals.warn;
    console.error = originals.error;
  }
}

// Fake skills root: real skills linked through, sdw-ship-pr replaced by a
// stub that appends its argv (one JSON line per invocation) and answers the
// per-invocation report from `reports` (last one repeats).
function installFakeShipPr(root, reports) {
  const realSkillsRoot = path.join(__dirname, '..', 'skills');
  const fakeRoot = path.join(root, 'fake-skills');
  fs.mkdirSync(fakeRoot, { recursive: true });
  for (const entry of fs.readdirSync(realSkillsRoot)) {
    if (!entry.startsWith('sdw-')) continue;
    const realEntry = path.join(realSkillsRoot, entry);
    if (!fs.statSync(realEntry).isDirectory()) continue;
    if (entry === 'sdw-ship-pr') continue;
    fs.symlinkSync(realEntry, path.join(fakeRoot, entry), 'dir');
  }
  const fakeShipDir = path.join(fakeRoot, 'sdw-ship-pr', 'scripts');
  fs.mkdirSync(fakeShipDir, { recursive: true });
  fs.writeFileSync(path.join(fakeRoot, 'sdw-ship-pr', 'SKILL.md'), '# sdw-ship-pr (fake)\n', 'utf8');
  const argvFile = path.join(root, 'ship-argv.jsonl');
  fs.writeFileSync(path.join(fakeShipDir, 'sdw_ship_pr.cjs'), [
    "'use strict';",
    "const fs = require('fs');",
    `const argvFile = ${JSON.stringify(argvFile)};`,
    `const reports = ${JSON.stringify(reports)};`,
    'let idx = 0;',
    'try {',
    "  if (fs.existsSync(argvFile)) idx = fs.readFileSync(argvFile, 'utf8').split('\\n').filter(Boolean).length;",
    "  fs.appendFileSync(argvFile, JSON.stringify(process.argv) + '\\n');",
    '} catch (e) {}',
    'console.log(JSON.stringify(reports[Math.min(idx, reports.length - 1)]));',
    ''
  ].join('\n'), 'utf8');
  return {
    fakeRoot,
    readArgvs() {
      if (!fs.existsSync(argvFile)) return [];
      return fs.readFileSync(argvFile, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
    }
  };
}

// A run state exactly as the first Step 8 left it: every step completed,
// header status completed, and the ship facts recorded both at top level
// and in steps[8].output (the two places sdw-run/sdw-ship-pr persist them).
function writeCompletedRun(root, { runId, shipStatus, merge, pullRequest = PR_OPEN }) {
  stateManager.createRunState({
    root, slug: SLUG, runId, specPath: `.sdw/specs/${SLUG}.md`, overwrite: true
  });
  for (let s = 1; s <= 7; s++) {
    stateManager.updateStepState(root, runId, s, 'completed', s === 5 ? { score: 10, passed: true } : {});
  }
  const step8Output = { pullRequest };
  if (shipStatus !== undefined) step8Output.shipStatus = shipStatus;
  if (merge !== undefined) step8Output.merge = merge;
  stateManager.updateStepState(root, runId, 8, 'completed', step8Output);

  const state = stateManager.loadRunState(root, runId);
  state.status = 'completed';
  state.currentStep = 8;
  state.score = 10;
  state.pullRequest = pullRequest;
  if (shipStatus !== undefined) state.shipStatus = shipStatus;
  if (merge !== undefined) state.merge = merge;
  for (let s = 1; s <= 8; s++) state.steps[s].completedAt = STEP_COMPLETED_AT[s];
  return stateManager.saveRunState(root, state);
}

function makeProject(t, { config = {}, reports, initial }) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-run-resume-review-pending-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const specsDir = path.join(root, '.sdw', 'specs');
  fs.mkdirSync(specsDir, { recursive: true });
  fs.writeFileSync(path.join(specsDir, `${SLUG}.md`), SPEC_CONTENT, 'utf8');
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
    scmProvider: 'none',
    ...config
  }, null, 2), 'utf8');

  const ship = installFakeShipPr(root, reports);
  const runId = `run-${Date.now()}-${SLUG}`;
  writeCompletedRun(root, { runId, ...initial });

  return {
    root,
    runId,
    readArgvs: ship.readArgvs,
    state: () => stateManager.loadRunState(root, runId),
    resume() {
      const { result: code, output } = captureAll(() => sdwRun.cmdResume({
        root,
        runId,
        skillsRoot: ship.fakeRoot
      }));
      return { code, output };
    }
  };
}

const AUTONOMOUS = { automation: { autoShip: true, autoMerge: true } };

test('AC1: resume on a completed review_pending run re-drives ship convergence/merge for the existing PR', (t) => {
  const ctx = makeProject(t, {
    config: AUTONOMOUS,
    reports: [deliveredMergedReport()],
    initial: {
      shipStatus: 'review_pending',
      merge: { requested: true, attempted: false, ok: false, reason: 'review did not converge' }
    }
  });

  const { code, output } = ctx.resume();

  assert.equal(code, 0, output);
  const argvs = ctx.readArgvs();
  assert.equal(argvs.length, 1, `resume must invoke sdw-ship-pr exactly once for a review_pending run; output:\n${output}`);
  assert.equal(argvs[0][argvs[0].indexOf('--run-id') + 1], ctx.runId, 'the re-drive targets the existing run');
  assert.equal(argvs[0][argvs[0].indexOf('--spec') + 1], SLUG, 'the re-drive targets the existing spec/PR');
  assert.ok(argvs[0].includes('--push'), `the re-drive pushes like the manual ship workaround; argv: ${JSON.stringify(argvs[0])}`);
  assert.ok(argvs[0].includes('--poll-pr'), `the re-drive polls review convergence; argv: ${JSON.stringify(argvs[0])}`);
  assert.ok(argvs[0].includes('--merge'), `the re-drive merges once checks are green; argv: ${JSON.stringify(argvs[0])}`);

  const state = ctx.state();
  assert.equal(state.status, 'completed', 'the run completes through the re-driven Step 8');
  assert.equal(state.shipStatus, 'delivered', 'the re-drive records the delivered ship outcome');
  assert.equal(state.steps[8].output.shipStatus, 'delivered', 'Step 8 output records the delivered outcome');
  // The facts sdw-batch awaiting-merge reconciliation reads (state.merge.ok):
  assert.equal(state.merge && state.merge.ok, true, 'the observed merge is recorded for batch reconciliation');
  assert.equal(state.pullRequest && state.pullRequest.number, 9, 'the existing PR is kept');

  assert.deepEqual(
    [1, 2, 3, 4, 5, 6, 7].map((s) => state.steps[s].completedAt),
    STEPS_1_TO_7_COMPLETED_AT,
    'steps 1-7 are read-only inputs to the re-drive and keep their exact timestamps'
  );
  assert.ok(state.steps[8].completedAt > STEP_COMPLETED_AT[8], 'Step 8 is re-executed, so its completedAt advances');
  assert.equal(
    fs.readFileSync(path.join(ctx.root, '.sdw', 'specs', `${SLUG}.md`), 'utf8'),
    SPEC_CONTENT,
    'the spec file is a read-only input to resume'
  );
});

test('AC1: resume re-drives ship convergence for a review_pending run even without autonomous delivery config', (t) => {
  const ctx = makeProject(t, {
    reports: [deliveredMergedReport()],
    initial: { shipStatus: 'review_pending', merge: null }
  });

  const { code, output } = ctx.resume();

  assert.equal(code, 0, output);
  const argvs = ctx.readArgvs();
  assert.equal(argvs.length, 1, `resume must re-invoke ship-pr for a review_pending run regardless of automation config; output:\n${output}`);
  assert.equal(argvs[0][argvs[0].indexOf('--run-id') + 1], ctx.runId, 'the re-drive targets the existing run');
  assert.equal(ctx.state().shipStatus, 'delivered', 'the re-drive outcome is recorded');
});

test('AC1: resume re-drives merge when shipStatus is awaiting_merge (merge requested, not observed)', (t) => {
  const ctx = makeProject(t, {
    config: AUTONOMOUS,
    reports: [deliveredMergedReport()],
    initial: {
      shipStatus: 'awaiting_merge',
      merge: {
        requested: true, attempted: true, ok: false, status: 'awaiting_merge',
        error: 'merge for PR #9 was accepted but the MERGED state was not observed'
      }
    }
  });

  const { code, output } = ctx.resume();

  assert.equal(code, 0, output);
  const argvs = ctx.readArgvs();
  assert.equal(argvs.length, 1, `resume must re-invoke sdw-ship-pr for an awaiting_merge run; output:\n${output}`);
  assert.ok(argvs[0].includes('--merge'), `the re-drive requests the merge again; argv: ${JSON.stringify(argvs[0])}`);
  const state = ctx.state();
  assert.equal(state.shipStatus, 'delivered', 'the re-drive records the delivered outcome');
  assert.equal(state.merge && state.merge.ok, true, 'the observed merge is recorded');
});

test('AC1: resume re-drives a delivered-status run whose requested merge was refused (batch awaiting-merge shape)', (t) => {
  // Producer shape recorded by sdw-run Step 8 in the batch evidence: the ship
  // report says delivered, but the merge was requested and refused, so
  // state.merge.ok stays false and sdw-batch pauses as awaiting_merge.
  const ctx = makeProject(t, {
    config: AUTONOMOUS,
    reports: [deliveredMergedReport()],
    initial: {
      shipStatus: 'delivered',
      merge: { requested: true, attempted: true, ok: false, reason: 'merge refused: checks pending' }
    }
  });

  const { code, output } = ctx.resume();

  assert.equal(code, 0, output);
  const argvs = ctx.readArgvs();
  assert.equal(argvs.length, 1, `a requested-but-unobserved merge is resumable Step 8 work; output:\n${output}`);
  assert.ok(argvs[0].includes('--merge'), `the re-drive requests the merge again; argv: ${JSON.stringify(argvs[0])}`);
  const state = ctx.state();
  assert.equal(state.shipStatus, 'delivered', 'the re-drive records the delivered outcome');
  assert.equal(state.merge && state.merge.ok, true, 'the observed merge is recorded');
});

test('AC1: repeated resumes re-drive each time while pending, then stop exactly at the observed merge', (t) => {
  const ctx = makeProject(t, {
    config: AUTONOMOUS,
    reports: [reviewPendingReport(), deliveredMergedReport()],
    initial: {
      shipStatus: 'review_pending',
      merge: { requested: true, attempted: false, ok: false, reason: 'review did not converge' }
    }
  });

  const first = ctx.resume();
  assert.equal(first.code, 0, first.output);
  assert.equal(ctx.readArgvs().length, 1, 'first resume re-drives ship once');
  let state = ctx.state();
  assert.equal(state.status, 'completed', 'a still-pending re-drive keeps the Step 8 completed semantics');
  assert.equal(state.shipStatus, 'review_pending', 'the first re-drive is still pending (checks not settled yet)');
  assert.equal(state.merge && state.merge.ok, false, 'no merge is observed on the pending attempt');

  const second = ctx.resume();
  assert.equal(second.code, 0, second.output);
  assert.equal(ctx.readArgvs().length, 2, 'second resume re-drives ship again while still pending');
  state = ctx.state();
  assert.equal(state.shipStatus, 'delivered', 'the second re-drive lands the delivery');
  assert.equal(state.merge && state.merge.ok, true, 'the merge is observed on the second attempt');

  const third = ctx.resume();
  assert.equal(third.code, 0, third.output);
  assert.equal(ctx.readArgvs().length, 2, 'once delivered with an observed merge, resume is a no-op');
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6, 7].map((s) => ctx.state().steps[s].completedAt),
    STEPS_1_TO_7_COMPLETED_AT,
    'steps 1-7 keep their exact timestamps across every attempt'
  );
});

test('AC1: failure recorded after completion does not pin the run; resume re-drives ship and clears the tagged failures', (t) => {
  const ctx = makeProject(t, {
    config: AUTONOMOUS,
    reports: [deliveredMergedReport()],
    initial: {
      shipStatus: 'review_pending',
      merge: { requested: true, attempted: false, ok: false, reason: 'review did not converge' }
    }
  });
  stateManager.recordError(ctx.root, ctx.runId, 8, 'post-completion ship attempt A failed: checks still red');
  stateManager.recordError(ctx.root, ctx.runId, 8, 'post-completion ship attempt B failed: review threads still open');
  const failed = ctx.state();
  assert.equal(failed.status, 'failed', 'precondition: the post-completion failures downgrade the run');
  assert.equal(failed.steps[8].status, 'failed', 'precondition: Step 8 is failed after the later attempts');

  const { code, output } = ctx.resume();

  assert.equal(code, 0, output);
  assert.equal(ctx.readArgvs().length, 1, 'resume re-drives ship after the post-completion failures');
  const state = ctx.state();
  assert.equal(state.status, 'completed', 'the successful re-drive completes the run');
  assert.equal(state.shipStatus, 'delivered', 'the re-drive records the delivered outcome');
  assert.equal(state.merge && state.merge.ok, true, 'the observed merge is recorded');
  assert.equal(
    (state.errors || []).filter((e) => e.step === 8 && e.stepFailure).length,
    0,
    'both distinct post-completion tagged failures are superseded by the successful re-drive'
  );
});

test('AC1 negative: a delivered run with an observed merge is an exact no-op on resume', (t) => {
  const ctx = makeProject(t, {
    config: AUTONOMOUS,
    reports: [deliveredMergedReport()],
    initial: { shipStatus: 'delivered', merge: MERGE_OBSERVED, pullRequest: PR_MERGED }
  });

  const { code, output } = ctx.resume();

  assert.equal(code, 0, output);
  assert.equal(ctx.readArgvs().length, 0, 'exact fallback: sdw-ship-pr is never invoked for a delivered run');
  const state = ctx.state();
  assert.equal(state.status, 'completed', 'the exact fallback status is completed');
  assert.equal(state.shipStatus, 'delivered', 'the exact fallback shipStatus is delivered');
  assert.equal(state.merge && state.merge.ok, true, 'the exact fallback merge.ok is true');
  assert.equal(state.steps[8].completedAt, STEP_COMPLETED_AT[8], 'Step 8 keeps its exact completedAt (not re-executed)');
});

test('AC1 negative: a legacy completed run predating the shipStatus/merge markers is an exact no-op on resume', (t) => {
  const ctx = makeProject(t, {
    config: AUTONOMOUS,
    reports: [deliveredMergedReport()],
    initial: {}
  });
  const before = ctx.state();
  assert.equal(before.shipStatus, undefined, 'precondition: legacy record carries no shipStatus marker');
  assert.equal(before.merge, undefined, 'precondition: legacy record carries no merge marker');

  const { code, output } = ctx.resume();

  assert.equal(code, 0, output);
  assert.equal(ctx.readArgvs().length, 0, 'exact fallback: no marker means no proven pending delivery, so ship-pr is never invoked');
  const state = ctx.state();
  assert.equal(state.status, 'completed', 'the exact fallback status is completed');
  assert.equal(state.shipStatus, undefined, 'the exact fallback leaves shipStatus absent');
  assert.equal(state.steps[8].completedAt, STEP_COMPLETED_AT[8], 'Step 8 keeps its exact completedAt (not re-executed)');
});

// CR-001 regression: sdw-ship-pr records {requested:true, attempted:false,
// ok:null, reason} for merges that were requested but never applicable
// (review convergence disabled, no pull request, SCM provider disabled,
// dry-run, delivery did not reach the merge step) while shipStatus stays
// 'delivered'. The re-drive re-records the identical shape, so treating
// ok:null as pending re-drives Step 8 forever. It must be an exact no-op.
test('CR-001: a delivered run whose requested merge never applied (merge.ok null) is an exact no-op on resume', (t) => {
  const ctx = makeProject(t, {
    config: AUTONOMOUS,
    reports: [deliveredMergedReport()],
    initial: {
      shipStatus: 'delivered',
      merge: { requested: true, attempted: false, ok: null, reason: 'review convergence disabled' }
    }
  });

  const { code, output } = ctx.resume();

  assert.equal(code, 0, output);
  assert.equal(ctx.readArgvs().length, 0, 'exact fallback: sdw-ship-pr is never invoked when the merge never applied');
  const state = ctx.state();
  assert.equal(state.status, 'completed', 'the exact fallback status is completed');
  assert.equal(state.shipStatus, 'delivered', 'the exact fallback shipStatus is delivered');
  assert.equal(state.merge && state.merge.ok, null, 'the exact fallback merge.ok stays null');
  assert.equal(state.steps[8].completedAt, STEP_COMPLETED_AT[8], 'Step 8 keeps its exact completedAt (not re-executed)');
});

// CR-001/CR-002 sweep: full truth table of hasPendingShipDelivery over
// shipStatus x merge.ok (requested/attempted flags do not decide; ok does),
// across the top-level and steps[8].output mirrors. Real failed deliveries
// are not persisted as a completed Step 8 with shipStatus 'failed' (both
// producers downgrade steps[8] itself), so 'failed' alone carries no
// pending marker here; only its merge.ok:false cell re-drives.
test('CR-001 sweep: hasPendingShipDelivery truth table over shipStatus x merge.ok x mirrors', () => {
  const pending = (state) => sdwRun.hasPendingShipDelivery(state);
  const both = (top, step8) => ({ ...top, steps: { 8: { output: step8 } } });

  // delivered row: only an observed refusal/unobserved merge (ok:false) re-drives.
  assert.equal(pending(both(
    { shipStatus: 'delivered', merge: MERGE_OBSERVED },
    { shipStatus: 'delivered', merge: MERGE_OBSERVED }
  )), false, 'delivered + observed MERGED (ok:true) is a no-op');
  assert.equal(pending(both(
    { shipStatus: 'delivered', merge: { requested: true, attempted: true, ok: false } },
    { shipStatus: 'delivered', merge: { requested: true, attempted: true, ok: false } }
  )), true, 'delivered + requested-but-unobserved merge (ok:false) re-drives');
  assert.equal(pending(both(
    { shipStatus: 'delivered', merge: { requested: true, attempted: false, ok: false, reason: 'review did not converge' } },
    { shipStatus: 'delivered', merge: { requested: true, attempted: false, ok: false, reason: 'review did not converge' } }
  )), true, 'delivered + ok:false with attempted:false still re-drives (ok decides, not attempted)');
  for (const reason of ['review convergence disabled', 'no pull request', 'scm provider disabled', 'dry-run', 'delivery did not reach merge step']) {
    assert.equal(pending(both(
      { shipStatus: 'delivered', merge: { requested: true, attempted: false, ok: null, reason } },
      { shipStatus: 'delivered', merge: { requested: true, attempted: false, ok: null, reason } }
    )), false, `delivered + merge never applied (ok:null, reason '${reason}') is a no-op`);
  }
  assert.equal(pending(both(
    { shipStatus: 'delivered', merge: { requested: true, attempted: false } },
    { shipStatus: 'delivered', merge: { requested: true, attempted: false } }
  )), false, 'delivered + merge.ok undefined (no refusal observed) is a no-op');
  assert.equal(pending(both(
    { shipStatus: 'delivered', merge: null },
    { shipStatus: 'delivered', merge: null }
  )), false, 'delivered + merge null (never requested) is a no-op');
  assert.equal(pending({ shipStatus: 'delivered', merge: { ok: false } }),
    true, 'merge.ok:false re-drives even without requested/attempted flags (batch shape)');

  // review_pending row: the explicit pending marker re-drives for every ok.
  for (const merge of [MERGE_OBSERVED, { requested: true, attempted: false, ok: false }, { requested: true, attempted: false, ok: null }, { requested: true }, null, undefined]) {
    assert.equal(pending(both(
      { shipStatus: 'review_pending', merge },
      { shipStatus: 'review_pending', merge }
    )), true, `review_pending re-drives (merge.ok=${merge && merge.ok})`);
  }

  // awaiting_merge row: the explicit pending marker re-drives for every ok.
  for (const merge of [{ requested: true, attempted: true, ok: false, status: 'awaiting_merge' }, { requested: true, attempted: false, ok: null }, undefined]) {
    assert.equal(pending(both(
      { shipStatus: 'awaiting_merge', merge },
      { shipStatus: 'awaiting_merge', merge }
    )), true, `awaiting_merge re-drives (merge.ok=${merge && merge.ok})`);
  }

  // failed row: no producer persists a completed Step 8 with shipStatus
  // 'failed' (sdw-ship-pr and sdw-run failures downgrade steps[8] itself,
  // and resume re-executes Step 8 from that resumption point), so only the
  // merge.ok:false cell carries a pending marker in this predicate.
  assert.equal(pending(both(
    { shipStatus: 'failed', merge: { requested: true, attempted: true, ok: false } },
    { shipStatus: 'failed', merge: { requested: true, attempted: true, ok: false } }
  )), true, 'failed + ok:false re-drives via the merge cell');
  for (const merge of [MERGE_OBSERVED, { requested: true, attempted: false, ok: null }, undefined]) {
    assert.equal(pending(both(
      { shipStatus: 'failed', merge },
      { shipStatus: 'failed', merge }
    )), false, `failed alone (merge.ok=${merge && merge.ok}) carries no pending marker on a completed Step 8`);
  }

  // undefined shipStatus row: legacy records. Only merge.ok:false is proven
  // pending; markerless records keep the exact no-op fallback.
  assert.equal(pending(both(
    { merge: { requested: true, attempted: true, ok: false } },
    { merge: { requested: true, attempted: true, ok: false } }
  )), true, 'undefined shipStatus + ok:false (legacy awaiting shape) re-drives');
  assert.equal(pending(both(
    { merge: { requested: true, attempted: false, ok: null } },
    { merge: { requested: true, attempted: false, ok: null } }
  )), false, 'undefined shipStatus + ok:null is a no-op');
  assert.equal(pending({}), false, 'legacy record with no markers is a no-op');
  assert.equal(pending({ steps: {} }), false, 'legacy record with no Step 8 output is a no-op');
  assert.equal(pending(null), false, 'null state is a no-op');
  assert.equal(pending(undefined), false, 'undefined state is a no-op');

  // Mirror cells: either mirror proving pending re-drives (one re-drive, after
  // which sdw-run rewrites both mirrors); ok:null in a single mirror is still
  // just ok:null. Two cells flipped from the earlier sweep (explicitly): an
  // observed merge (delivered + ok:true in either mirror) now settles a
  // divergent ok:false mirror, because direct sdw-ship-pr invocations wrote
  // the observed merge only to steps[8].output.merge and left the other
  // mirror stale false; re-driving would attack an already-merged PR. An
  // explicit pending shipStatus in either mirror still re-drives.
  assert.equal(pending(both(
    { shipStatus: 'review_pending' },
    { shipStatus: 'delivered', merge: MERGE_OBSERVED }
  )), true, 'top-level-only review_pending re-drives over a settled Step 8 mirror');
  assert.equal(pending(both(
    { shipStatus: 'delivered', merge: MERGE_OBSERVED },
    { shipStatus: 'awaiting_merge', merge: { requested: true, attempted: true, ok: false } }
  )), true, 'Step 8-only awaiting_merge re-drives over a settled top-level mirror');
  assert.equal(pending(both(
    { shipStatus: 'delivered', merge: { requested: true, attempted: true, ok: false } },
    { shipStatus: 'delivered', merge: MERGE_OBSERVED }
  )), false, 'FLIPPED: top-level-only stale ok:false is settled by an observed Step 8 merge (delivered in both mirrors)');
  assert.equal(pending(both(
    { shipStatus: 'delivered', merge: MERGE_OBSERVED },
    { shipStatus: 'delivered', merge: { requested: true, attempted: true, ok: false } }
  )), false, 'FLIPPED: Step 8-only stale ok:false is settled by an observed top-level merge (delivered in both mirrors)');
  assert.equal(pending(both(
    { shipStatus: 'delivered', merge: { requested: true, attempted: false, ok: null } },
    { shipStatus: 'delivered' }
  )), false, 'top-level-only ok:null with a markerless Step 8 mirror is a no-op');
  assert.equal(pending(both(
    { shipStatus: 'delivered' },
    { shipStatus: 'delivered', merge: { requested: true, attempted: false, ok: null } }
  )), false, 'Step 8-only ok:null with a markerless top-level mirror is a no-op');

  // Divergent ok:false vs ok:null (neither mirror observed): still pending.
  assert.equal(pending(both(
    { shipStatus: 'delivered', merge: { requested: true, attempted: true, ok: false } },
    { shipStatus: 'delivered', merge: { requested: true, attempted: false, ok: null } }
  )), true, 'top-level ok:false re-drives over a divergent ok:null Step 8 mirror (no observed merge)');
  assert.equal(pending(both(
    { shipStatus: 'delivered', merge: { requested: true, attempted: false, ok: null } },
    { shipStatus: 'delivered', merge: { requested: true, attempted: true, ok: false } }
  )), true, 'Step 8 ok:false re-drives over a divergent ok:null top-level mirror (no observed merge)');
  assert.equal(pending(both(
    { shipStatus: 'delivered', merge: MERGE_OBSERVED },
    { shipStatus: 'delivered', merge: { requested: true, attempted: false, ok: null } }
  )), false, 'an observed merge settles a divergent ok:null mirror');

  // Explicit pending shipStatus still wins over an observed merge elsewhere.
  assert.equal(pending(both(
    { shipStatus: 'delivered', merge: MERGE_OBSERVED },
    { shipStatus: 'review_pending' }
  )), true, 'Step 8-only review_pending re-drives over an observed top-level merge');
  assert.equal(pending(both(
    { shipStatus: 'awaiting_merge', merge: MERGE_OBSERVED },
    { shipStatus: 'awaiting_merge', merge: MERGE_OBSERVED }
  )), true, 'awaiting_merge re-drives even with merge.ok:true (explicit pending marker decides)');

  // Legacy one-mirror-missing shapes.
  assert.equal(pending({ shipStatus: 'delivered', merge: MERGE_OBSERVED }),
    false, 'top-level-only observed merge (no Step 8 output) is a no-op');
  assert.equal(pending({ steps: { 8: { output: { shipStatus: 'delivered', merge: { requested: true, attempted: true, ok: false } } } } }),
    true, 'Step 8-only ok:false (no top-level markers) re-drives');
  assert.equal(pending({ steps: { 8: { output: { shipStatus: 'review_pending' } } } }),
    true, 'Step 8-only review_pending (no top-level markers) re-drives');
  assert.equal(pending({ shipStatus: 'delivered', merge: { requested: true, attempted: true, ok: false }, steps: {} }),
    true, 'top-level-only ok:false (no Step 8 output) re-drives');
});

// Divergent-mirror regression (PR #177 thread): a successful direct
// sdw-ship-pr invocation wrote the observed merge only to steps[8].output,
// leaving top-level merge.ok stale false with shipStatus delivered in both
// mirrors. Resume must treat the observed merge as settled, not re-drive
// ship against the already-merged PR.
test('AC1 divergent mirrors: steps-only observed merge with stale top-level ok:false is an exact no-op on resume', (t) => {
  const ctx = makeProject(t, {
    config: AUTONOMOUS,
    reports: [deliveredMergedReport()],
    initial: {
      shipStatus: 'delivered',
      merge: { requested: true, attempted: true, ok: false, reason: 'merge refused: checks pending' }
    }
  });
  const divergent = ctx.state();
  divergent.steps[8].output.merge = MERGE_OBSERVED;
  stateManager.saveRunState(ctx.root, divergent);

  const { code, output } = ctx.resume();

  assert.equal(code, 0, output);
  assert.equal(ctx.readArgvs().length, 0, 'exact fallback: an observed merge in either mirror settles the run');
  const state = ctx.state();
  assert.equal(state.status, 'completed', 'the exact fallback status is completed');
  assert.equal(state.steps[8].output.merge.ok, true, 'precondition: the Step 8 mirror observed the merge');
  assert.equal(state.merge.ok, false, 'the no-op leaves the stale top-level mirror untouched');
  assert.equal(state.steps[8].completedAt, STEP_COMPLETED_AT[8], 'Step 8 keeps its exact completedAt (not re-executed)');
});

test('AC1 divergent mirrors: top-level-only observed merge with stale Step 8 ok:false is an exact no-op on resume', (t) => {
  const ctx = makeProject(t, {
    config: AUTONOMOUS,
    reports: [deliveredMergedReport()],
    initial: {
      shipStatus: 'delivered',
      merge: { requested: true, attempted: true, ok: false, reason: 'merge refused: checks pending' }
    }
  });
  const divergent = ctx.state();
  divergent.merge = MERGE_OBSERVED;
  stateManager.saveRunState(ctx.root, divergent);

  const { code, output } = ctx.resume();

  assert.equal(code, 0, output);
  assert.equal(ctx.readArgvs().length, 0, 'exact fallback: an observed merge in either mirror settles the run');
  assert.equal(ctx.state().steps[8].completedAt, STEP_COMPLETED_AT[8], 'Step 8 keeps its exact completedAt (not re-executed)');
});

// Writer symmetry regression: a direct sdw-ship-pr invocation must mirror
// the merge at top level alongside shipStatus (sdw-batch reads
// state.merge.ok), clearing a stale top-level refusal. The fake executor
// plays the settled GitHub PR #42 merge, mirroring sdw_ship_pr.test.cjs.
test('direct sdw-ship-pr mirrors merge at top level alongside shipStatus', async (t) => {
  const realShipPr = require('../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-ship-top-merge-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, '.sdw', 'state'), { recursive: true });
  const config = {
    scmProvider: 'github',
    baseBranch: 'master',
    pushDelivery: false,
    scmCodeReviewEnabled: true,
    requiredBuild: false,
    runAllTests: false,
    securityChecksEnabled: false
  };
  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify(config, null, 2), 'utf8');
  const runId = 'run-ship-top-merge';
  const stateFile = path.join(root, '.sdw', 'state', `${runId}.state.json`);
  const staleMerge = { requested: true, attempted: true, ok: false, reason: 'merge refused: checks pending' };
  fs.writeFileSync(stateFile, JSON.stringify({
    runId,
    status: 'completed',
    score: 9,
    shipStatus: 'delivered',
    merge: staleMerge,
    steps: {
      4: { step: 4, name: 'code_review', status: 'completed' },
      6: { step: 6, name: 'conformance_score', status: 'completed' },
      7: { step: 7, name: 'delegated_review', status: 'completed' },
      8: {
        step: 8, name: 'pr_preparation', status: 'completed',
        output: { shipStatus: 'delivered', merge: staleMerge }
      }
    }
  }, null, 2), 'utf8');

  const fakeExecutor = (cmd) => {
    if (cmd.includes('--input')) {
      const match = cmd.match(/--input\s+"([^"]+)"/);
      if (match && fs.existsSync(match[1]) && fs.readFileSync(match[1], 'utf8').includes('reviewThreads')) {
        return JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes: [] } } } } });
      }
    }
    if (cmd.includes('gh pr view') && cmd.includes('--json state')) return 'MERGED';
    if (cmd.includes('pr checks')) return JSON.stringify([{ name: 'ci/build', state: 'pass', bucket: 'pass' }]);
    if (cmd.includes('gh repo view')) return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
    if (cmd.includes('gh pr list')) {
      return JSON.stringify([{ number: 42, url: 'https://example.invalid/pull/42', headRefName: 'develop', baseRefName: 'master' }]);
    }
    if (cmd.includes('where gh') || cmd.includes('command -v gh')) return '/usr/bin/gh';
    if (cmd.includes('gh auth status')) return 'Logged in';
    if (cmd.includes('gh pr merge')) return '';
    return '';
  };

  const report = await realShipPr.runShipPr({
    projectRoot: root, config, head: 'develop', base: 'master', runId,
    maxIterations: 1, pollIntervalMs: 0, merge: true
  }, fakeExecutor);
  assert.equal(report.merge.ok, true, 'precondition: the direct ship observed the merge');

  let saved = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  assert.equal(saved.shipStatus, 'delivered');
  assert.equal(saved.merge && saved.merge.ok, true, 'top-level merge mirrors the observed merge for batch reconciliation');
  assert.deepEqual(saved.merge, saved.steps[8].output.merge, 'top-level and Step 8 merge mirrors agree');

  // A later invocation recording no merge clears both mirrors to null.
  await realShipPr.runShipPr({
    projectRoot: root, config, head: 'develop', base: 'master', runId,
    maxIterations: 1, pollIntervalMs: 0
  }, fakeExecutor);
  saved = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  assert.equal(saved.merge, null, 'a merge-less invocation clears the stale top-level merge');
  assert.equal(saved.steps[8].output.merge, null, 'both mirrors stay in agreement');
});
