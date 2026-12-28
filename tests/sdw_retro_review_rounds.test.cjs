'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const retro = require('../skills/sdw-retro/scripts/retro.cjs');

function inspection() {
  return { missingArtifacts: [], inputs: [], excludedInputs: [], artifacts: [] };
}

function collect(state) {
  return retro.collectSignals(state, inspection());
}

function baseState(step7Output, overrides = {}) {
  return {
    runId: 'run-00218-fixture',
    specSlug: '00218-fixture',
    status: 'completed',
    scoreIteration: 1,
    reviewIteration: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T01:00:00.000Z',
    ...overrides,
    steps: {
      '4': { dispatch: { abandonments: [] } },
      '5': { output: { score: 9, minScore: 8, passed: true } },
      '7': { output: step7Output },
      '8': { output: { reviewConvergence: { rounds: 2, activeThreads: 0, resolvedThreads: 2, pendingThreads: [] } } }
    }
  };
}

function finding(id, file, line, severity = 'warning') {
  return { id, severity, file, line, status: 'open' };
}

// Run-00218 shape: 7 round entries, round numbers [1,2,3,4,5,5,6],
// blocking counts [2,1,1,1,1,1,0], 12 findings, CI rounds 2.
function multiRoundState() {
  const perRound = [
    { round: 1, blockingCount: 2, findings: [finding('CR-001', 'skills/a.cjs', 10), finding('CR-002', 'skills/b.cjs', 20), finding('CR-003', 'skills/c.cjs', 30, 'info')] },
    { round: 2, blockingCount: 1, findings: [finding('CR-001', 'skills/a.cjs', 11), finding('CR-004', 'skills/d.cjs', 40)] },
    { round: 3, blockingCount: 1, findings: [finding('CR-005', 'skills/e.cjs', 50), finding('CR-006', 'skills/f.cjs', 60, 'info')] },
    { round: 4, blockingCount: 1, findings: [finding('CR-007', 'skills/g.cjs', 70, 'high'), finding('CR-008', 'skills/h.cjs', 80)] },
    { round: 5, blockingCount: 1, findings: [finding('CR-009', 'skills/i.cjs', 90)] },
    { round: 5, blockingCount: 1, findings: [finding('CR-010', 'skills/j.cjs', 100), finding('CR-011', 'skills/k.cjs', 110)] },
    { round: 6, blockingCount: 0, findings: [] }
  ];
  return baseState({
    findings: [],
    blockingCount: 0,
    codeReview: {
      rounds: perRound.map((r) => ({ round: r.round, report: { passed: r.blockingCount === 0, blockingCount: r.blockingCount, findings: r.findings } }))
    }
  });
}

test('AC1/AC2: multi-round fixture aggregates local rounds, CI rounds, and every finding', () => {
  const signals = collect(multiRoundState());

  assert.equal(signals.retries.reviewRounds, 7, 'local round entries, not CI rounds');
  assert.equal(signals.retries.reviewIterations, 6, 'rounds with blockingCount > 0');
  assert.equal(signals.retries.ciReviewRounds, 2, 'CI convergence kept separate');
  assert.equal(signals.retries.total, 1 + 6 + 2 + 0);

  assert.equal(signals.reviewFindings.total, 12);
  assert.equal(signals.reviewFindings.blockingCount, 7);
  assert.equal(signals.reviewFindings.bySeverity.warning, 9);
  assert.equal(signals.reviewFindings.bySeverity.info, 2);
  assert.equal(signals.reviewFindings.bySeverity.high, 1);

  const first = signals.reviewFindings.findings[0];
  assert.equal(first.id, 'CR-001');
  assert.equal(first.path, 'skills/a.cjs', 'file key normalized to path');
  assert.equal(first.line, 10);
  assert.equal(first.round, 1);
  assert.equal(first.ref, '#steps.7.output.codeReview.rounds[0].report.findings[0]');

  const refs = signals.reviewFindings.findings.map((f) => f.ref);
  assert.equal(new Set(refs).size, 12, 'distinct refs across rounds');
  assert.ok(refs.includes('#steps.7.output.codeReview.rounds[5].report.findings[1]'));
  const lastRoundFinding = signals.reviewFindings.findings[11];
  assert.equal(lastRoundFinding.round, 5);
  assert.equal(lastRoundFinding.ref, '#steps.7.output.codeReview.rounds[5].report.findings[1]');
});

test('AC4: Markdown renders local iterations, local rounds, CI rounds, and findings separately', () => {
  const signals = collect(multiRoundState());
  const report = {
    runId: 'run-00218-fixture',
    specSlug: '00218-fixture',
    status: 'completed',
    statePath: '.sdw/state/run-00218-fixture.state.json',
    artifactsDir: '.sdw/state/00218-fixture/run-00218-fixture',
    generatedAt: '2026-01-01T01:00:00.000Z',
    inputs: [],
    transcripts: [],
    excludedInputs: [],
    candidates: [],
    candidateContract: retro.candidateContract(),
    signals
  };
  const md = retro.renderMarkdown(report);
  assert.match(md, /- Review iterations: 6/);
  assert.match(md, /- Review rounds: 7/);
  assert.match(md, /- CI review rounds: 2/);
  assert.match(md, /- Total: 12/);
  assert.match(md, /round 1 \(#steps\.7\.output\.codeReview\.rounds\[0\]\.report\.findings\[0\]\)/);
});

test('AC3: legacy state without codeReview.rounds preserves findings and reviewIteration', () => {
  const state = baseState({
    findings: [{ id: 'CR-001', severity: 'warning', path: 'skills/x.cjs', line: 3, status: 'open' }],
    blockingCount: 1
  }, { reviewIteration: 3 });
  state.steps['8'].output.reviewConvergence.rounds = 1;

  const signals = collect(state);
  assert.equal(signals.retries.reviewIterations, 3);
  assert.equal(signals.retries.reviewRounds, 0);
  assert.equal(signals.retries.ciReviewRounds, 1);
  assert.equal(signals.retries.total, 1 + 3 + 1);
  assert.equal(signals.reviewFindings.total, 1);
  assert.equal(signals.reviewFindings.blockingCount, 1);
  assert.deepEqual(signals.reviewFindings.findings[0], {
    id: 'CR-001',
    severity: 'warning',
    path: 'skills/x.cjs',
    line: 3,
    status: 'open',
    ref: '#steps.7.output.findings[0]'
  });
});

test('AC3: legacy findings using the file key retain their path', () => {
  const state = baseState({
    findings: [{ id: 'CR-001', severity: 'warning', file: 'skills/x.cjs', line: 3, status: 'open' }],
    blockingCount: 1
  }, { reviewIteration: 2 });

  const signals = collect(state);
  assert.equal(signals.reviewFindings.total, 1);
  assert.equal(signals.reviewFindings.findings[0].path, 'skills/x.cjs');
  assert.equal(signals.reviewFindings.findings[0].ref, '#steps.7.output.findings[0]');
});

test('AC5: malformed or missing round reports are skipped without throwing', async (t) => {
  const state = baseState({
    findings: [{ id: 'LEGACY-IGNORED', severity: 'warning', path: 'skills/legacy.cjs', line: 1, status: 'open' }],
    blockingCount: 9,
    codeReview: {
      rounds: [
        null,
        {},
        { round: 3 },
        { round: 4, report: null },
        { round: 5, report: { findings: 'nope', blockingCount: 'x' } },
        { round: 6, report: { blockingCount: 1, findings: [finding('CR-100', 'skills/ok.cjs', 7), null, 'junk'] } }
      ]
    }
  });

  let signals;
  assert.doesNotThrow(() => { signals = collect(state); });
  assert.equal(signals.retries.reviewRounds, 6, 'entry count includes malformed entries');
  assert.equal(signals.retries.reviewIterations, 1);
  assert.equal(signals.retries.ciReviewRounds, 2);
  assert.equal(signals.reviewFindings.total, 1);
  assert.equal(signals.reviewFindings.blockingCount, 1);
  assert.equal(signals.reviewFindings.findings[0].id, 'CR-100');
  assert.equal(signals.reviewFindings.findings[0].round, 6);
  assert.equal(signals.reviewFindings.findings[0].ref, '#steps.7.output.codeReview.rounds[5].report.findings[0]');

  await t.test('00512 AC1/NS2: duplicate same-round retry tuple is counted once and latest occurrence wins', () => {
    const latest = { ...finding('CR-001', 'skills/sdw-run/scripts/sdw_run.cjs', 626, 'critical'), status: 'closed' };
    const dupState = baseState({
      findings: [],
      blockingCount: 0,
      codeReview: {
        rounds: [
          { round: 5, report: { blockingCount: 1, findings: [finding('CR-001', 'skills/sdw-run/scripts/sdw_run.cjs', 626)] } },
          { round: 5, report: { blockingCount: 1, findings: [latest] } }
        ]
      }
    });
    const snapshot = JSON.stringify(dupState);

    const dupSignals = collect(dupState);

    assert.equal(JSON.stringify(dupState), snapshot, 'run state input is not mutated');
    assert.equal(dupSignals.retries.reviewRounds, 2, 'raw recorded round count preserved');
    assert.equal(dupSignals.reviewFindings.total, 1);
    assert.equal(dupSignals.reviewFindings.blockingCount, 1);
    assert.equal(dupSignals.reviewFindings.duplicatesCollapsed, 1);
    assert.equal(dupSignals.reviewFindings.findings.length, 1);
    assert.equal(dupSignals.reviewFindings.findings[0].severity, 'critical', 'latest severity wins');
    assert.equal(dupSignals.reviewFindings.findings[0].status, 'closed', 'latest status wins');
    assert.equal(dupSignals.reviewFindings.findings[0].ref, '#steps.7.output.codeReview.rounds[1].report.findings[0]');

    const md = retro.renderMarkdown({
      runId: 'run-00218-fixture',
      specSlug: '00218-fixture',
      status: 'completed',
      statePath: '.sdw/state/run-00218-fixture.state.json',
      artifactsDir: '.sdw/state/00218-fixture/run-00218-fixture',
      generatedAt: '2026-01-01T01:00:00.000Z',
      inputs: [],
      transcripts: [],
      excludedInputs: [],
      candidates: [],
      candidateContract: retro.candidateContract(),
      signals: dupSignals
    });
    assert.match(md, /- Duplicates collapsed: 1/);
  });

  await t.test('00512 AC2/NS1: same id in different rounds or at different lines is preserved', () => {
    const diffState = baseState({
      findings: [],
      blockingCount: 0,
      codeReview: {
        rounds: [
          { round: 1, report: { blockingCount: 1, findings: [finding('CR-001', 'skills/a.cjs', 10)] } },
          { round: 2, report: { blockingCount: 1, findings: [finding('CR-001', 'skills/a.cjs', 10)] } },
          { round: 2, report: { blockingCount: 1, findings: [finding('CR-001', 'skills/a.cjs', 11)] } }
        ]
      }
    });

    const diffSignals = collect(diffState);

    assert.equal(diffSignals.reviewFindings.total, 3);
    assert.equal(diffSignals.reviewFindings.blockingCount, 3);
    assert.equal(diffSignals.reviewFindings.duplicatesCollapsed, 0);
    assert.equal(new Set(diffSignals.reviewFindings.findings.map((f) => f.ref)).size, 3);
  });

  await t.test('00512 AC1/AC2 invariants: missing fields do not collapse unrelated findings and legacy fallbacks hold', () => {
    const missingId = baseState({
      findings: [],
      blockingCount: 0,
      codeReview: {
        rounds: [
          {
            round: 1,
            report: {
              blockingCount: 2,
              findings: [
                { severity: 'warning', file: 'skills/a.cjs', line: 10, status: 'open' },
                { severity: 'warning', file: 'skills/b.cjs', line: 20, status: 'open' }
              ]
            }
          }
        ]
      }
    });
    assert.equal(collect(missingId).reviewFindings.total, 2, 'missing id with different file/line stays separate');

    const legacy = baseState({
      findings: [],
      blockingCount: 4,
      codeReview: {
        rounds: [
          { report: { findings: [finding('CR-001', 'skills/a.cjs', 10)] } },
          { report: { findings: [finding('CR-001', 'skills/a.cjs', 10)] } }
        ]
      }
    });
    const legacySignals = collect(legacy);
    assert.deepEqual(legacySignals.reviewFindings.findings.map((f) => f.round), [1, 2], 'missing round falls back to roundIndex + 1');
    assert.equal(legacySignals.reviewFindings.total, 2);
    assert.equal(legacySignals.reviewFindings.blockingCount, 4, 'missing round blockingCount falls back to step 7 blockingCount');
  });

  await t.test('00512 PR #526: advisory/info duplicates and intra-entry repeats never deflate blockingCount', () => {
    const mixedState = baseState({
      findings: [],
      blockingCount: 0,
      codeReview: {
        rounds: [
          {
            round: 5,
            report: {
              blockingCount: 0,
              findings: [finding('CR-002', 'skills/sdw-run/SKILL.md', 35, 'info')]
            }
          },
          {
            round: 5,
            report: {
              blockingCount: 1,
              findings: [
                finding('CR-001', 'skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs', 2129, 'warning'),
                finding('CR-002', 'skills/sdw-run/SKILL.md', 35, 'info'),
                finding('CR-002', 'skills/sdw-run/SKILL.md', 35, 'info')
              ]
            }
          }
        ]
      }
    });
    const mixedSignals = collect(mixedState);
    assert.equal(mixedSignals.reviewFindings.total, 2);
    assert.equal(mixedSignals.reviewFindings.blockingCount, 1, 'info duplicate must not subtract the retry warning');
    assert.equal(mixedSignals.reviewFindings.duplicatesCollapsed, 2);

    const upgradedState = baseState({
      findings: [],
      blockingCount: 0,
      codeReview: {
        rounds: [
          { round: 2, report: { blockingCount: 0, findings: [finding('CR-003', 'skills/a.cjs', 5, 'info')] } },
          { round: 2, report: { blockingCount: 1, findings: [finding('CR-003', 'skills/a.cjs', 5, 'warning')] } }
        ]
      }
    });
    assert.equal(collect(upgradedState).reviewFindings.blockingCount, 1, 'info->warning upgrade must not subtract');

    const intraRepeatBlocking = baseState({
      findings: [],
      blockingCount: 0,
      codeReview: {
        rounds: [
          { round: 3, report: { blockingCount: 1, findings: [finding('CR-004', 'skills/b.cjs', 9, 'warning')] } },
          {
            round: 3,
            report: {
              blockingCount: 2,
              findings: [
                finding('CR-004', 'skills/b.cjs', 9, 'warning'),
                finding('CR-004', 'skills/b.cjs', 9, 'warning'),
                finding('CR-005', 'skills/b.cjs', 12, 'warning')
              ]
            }
          }
        ]
      }
    });
    assert.equal(collect(intraRepeatBlocking).reviewFindings.blockingCount, 2, 'repeated blocking key inside retry entry subtracts once');

    const mixedLegacyState = baseState({
      findings: [],
      blockingCount: 0,
      codeReview: {
        rounds: [
          { round: 5, report: { findings: [finding('CR-001', 'skills/a.cjs', 10, 'warning')] } },
          { round: 5, report: { blockingCount: 1, findings: [finding('CR-001', 'skills/a.cjs', 10, 'warning')] } }
        ]
      }
    });
    const mixedLegacySignals = collect(mixedLegacyState);
    assert.equal(mixedLegacySignals.reviewFindings.total, 1);
    assert.equal(mixedLegacySignals.reviewFindings.duplicatesCollapsed, 1);
    assert.equal(mixedLegacySignals.reviewFindings.blockingCount, 1, 'prior entry without numeric blockingCount must not subtract retry blockingCount');

    const downgradeState = baseState({
      findings: [],
      blockingCount: 0,
      codeReview: {
        rounds: [
          { round: 5, report: { blockingCount: 1, findings: [finding('CR-001', 'skills/a.cjs', 10, 'warning')] } },
          { round: 5, report: { blockingCount: 0, findings: [finding('CR-001', 'skills/a.cjs', 10, 'info')] } }
        ]
      }
    });
    const downgradeSignals = collect(downgradeState);
    assert.equal(downgradeSignals.reviewFindings.total, 1);
    assert.equal(downgradeSignals.reviewFindings.findings[0].severity, 'info');
    assert.equal(downgradeSignals.reviewFindings.blockingCount, 0, 'warning->info downgrade must decrement prior blockingCount');

    const zeroThenOneState = baseState({
      findings: [],
      blockingCount: 0,
      codeReview: {
        rounds: [
          { round: 5, report: { blockingCount: 0, findings: [{ ...finding('CR-001', 'skills/a.cjs', 10, 'warning'), status: 'fixed' }] } },
          { round: 5, report: { blockingCount: 1, findings: [{ ...finding('CR-001', 'skills/a.cjs', 10, 'warning'), status: 'open' }] } }
        ]
      }
    });
    const zeroThenOneSignals = collect(zeroThenOneState);
    assert.equal(zeroThenOneSignals.reviewFindings.total, 1);
    assert.equal(zeroThenOneSignals.reviewFindings.blockingCount, 1, 'blockingCount 0 report must not mark key as counted');
  });
});
