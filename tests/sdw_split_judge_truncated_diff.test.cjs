'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync, spawnSync } = require('child_process');

const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
const { clearJudgeEnv } = require('./fixtures/judge_env.cjs');

const SPEC_BODY = `---
slug: split-judge-spec
---
# Split Judge Spec

Fixture specification for split judge diffs.

## Implementation Plan

## Acceptance Criteria
- AC1: The system shall record a run state file.
- AC2: The system shall resume from that file.
- AC3: The system shall fence judge context to criteria and diff.
- AC4: The system shall derive score from per-criterion verdicts.
- AC5: The system shall fail closed on a malformed verdict.
- AC6: The system shall record the applied judge verdict.
`;

const ACS = dagPlanner.parseAcceptanceCriteria(SPEC_BODY);
const AC_IDS = ACS.map(ac => ac.id.trim());

function verdictEntry(id, verdict = 'verified', evidence = `app.cjs evidence for ${id}`) {
  return { id, verdict, evidence };
}

// A fixture diff larger than the 120000-byte judge cap: the visible head
// carries AC1/AC2, the AC6 hunk sits beyond the truncation point.
function bigTruncatedDiff() {
  const text = '+AC1 visible head\n+AC2 visible head\n'
    + '+filler line padding the generated diff past the judge byte cap\n'.repeat(4000)
    + '+AC6 hunk beyond the truncation point\n';
  return {
    text,
    bytes: Buffer.byteLength(text, 'utf8'),
    truncated: true,
    files: ['app.cjs']
  };
}

function assertMatch(text, pattern, message) {
  // assert.ok (not assert.match) so a failure on the >120000-byte prompt
  // does not dump the whole prompt into the test output.
  assert.ok(pattern.test(text), `${message} (pattern: ${pattern})`);
}

function splitGuidanceAssertions(text, where) {
  assertMatch(text, /split[-\s]judge/i, `${where} must name split-judge completion`);
  assertMatch(text, /supplementary/i, `${where} must name supplementary judge(s)`);
  assertMatch(text, /fresh[-\s]context/i, `${where} must require fresh-context judges`);
  assertMatch(text, /disjoint/i, `${where} must require disjoint criterion subsets`);
  assertMatch(text, /subset diff/i, `${where} must fence supplementary judges to subset diffs`);
  assertMatch(text, /merge/i, `${where} must describe merging subset verdicts`);
  assertMatch(text, /mechanically/i, `${where} must merge verdicts mechanically`);
  assertMatch(text, /each criterion[^.]{0,90}(exactly once|judged once|only once)/i,
    `${where} must judge each criterion exactly once`);
  assertMatch(text, /(notes[^.]{0,90}split|split[^.]{0,90}notes)/i,
    `${where} must record the split in the merged verdict notes`);
  assertMatch(text, /((no|not|never|must not)[^.]{0,60}host-judged|(must not|never) host-judge)/i,
    `${where} must forbid host-judging any criterion`);
}

test('AC1: orchestrator_protocol Step 5 formalizes split-judge completion for truncated diffs', () => {
  const protocolPath = path.resolve(__dirname, '../skills/sdw-run/references/orchestrator_protocol.md');
  const protocol = fs.readFileSync(protocolPath, 'utf8');
  const start = protocol.indexOf('LLM-Judge Conformance Scoring (Step 5');
  assert.ok(start >= 0, 'Step 5 scoring section exists in orchestrator_protocol.md');
  let end = protocol.indexOf('Delivery Commit Guard', start);
  if (end < 0) end = protocol.length;
  const protocolStep5 = protocol.slice(start, end);
  // Spec 00127 candidate A: split-judge protocol moved to
  // references/split_judge_protocol.md behind a stub; pin combined text.
  assertMatch(protocolStep5, /loaded on demand only when `diffTruncated` is true/,
    'Step 5 stub must state the split-judge load trigger');
  const step5 = protocolStep5 + '\n' +
    fs.readFileSync(path.resolve(__dirname, '../skills/sdw-run/references/split_judge_protocol.md'), 'utf8');

  splitGuidanceAssertions(step5, 'orchestrator_protocol.md Step 5');
  assertMatch(step5, /diffTruncated/, 'Step 5 procedure must trigger on diffTruncated');
  assertMatch(step5, /before[^.]{0,60}score submit/i, 'Step 5 procedure must merge before score submit');
});

test('AC1: judge prompt guidance for a truncated diff directs split-judge completion', () => {
  const diff = bigTruncatedDiff();
  assert.ok(diff.bytes > scoreEvaluator.DIFF_BYTE_LIMIT,
    `fixture diff must exceed the ${scoreEvaluator.DIFF_BYTE_LIMIT}-byte cap (got ${diff.bytes})`);

  const bundle = scoreEvaluator.buildJudgePrompt({
    slug: 'split-judge-spec',
    acs: ACS,
    diff,
    criticity: 'strict',
    skillsRoot: 'skills',
    judge: { judgeMode: 'subagent', model: null }
  });

  assert.equal(bundle.diffTruncated, true, 'bundle flags the truncated diff');
  assert.ok(bundle.diffBytes > scoreEvaluator.DIFF_BYTE_LIMIT, 'bundle records the over-cap byte count');
  splitGuidanceAssertions(bundle.prompt, 'truncated judge prompt');
  assertMatch(bundle.prompt, /diffTruncated/, 'judge prompt guidance must key on diffTruncated');
});

test('AC1 guard: a non-truncated diff is not flagged truncated and carries no truncation header', () => {
  const bundle = scoreEvaluator.buildJudgePrompt({
    slug: 'split-judge-spec',
    acs: ACS,
    diff: { text: '+small change\n', bytes: 14, truncated: false, files: ['app.cjs'] },
    criticity: 'strict',
    skillsRoot: 'skills',
    judge: { judgeMode: 'subagent', model: null }
  });

  assert.equal(bundle.diffTruncated, false, 'exact fallback: diffTruncated is false for a small diff');
  assert.ok(!bundle.prompt.includes(', TRUNCATED'), 'small-diff prompt has no TRUNCATED header flag');
});

test('AC1: disjoint subset verdicts over a >120000-byte diff merge mechanically into a valid score-submit verdict', () => {
  const diff = bigTruncatedDiff();
  assert.ok(diff.bytes > scoreEvaluator.DIFF_BYTE_LIMIT, 'fixture diff exceeds the judge cap');
  assert.equal(typeof scoreEvaluator.mergeSplitVerdicts, 'function',
    'score_evaluator exports mergeSplitVerdicts for mechanical split-judge merging');

  const primary = {
    score: 10,
    verdicts: [verdictEntry('AC1'), verdictEntry('AC2')],
    notes: 'primary judge: visible head of the truncated diff'
  };
  const supplementary = {
    score: 10,
    verdicts: [verdictEntry('AC3'), verdictEntry('AC4'), verdictEntry('AC5'), verdictEntry('AC6')],
    notes: 'supplementary judge: subset diff beyond the truncation point'
  };

  const merged = scoreEvaluator.mergeSplitVerdicts([primary, supplementary], { acs: ACS });
  assert.equal(merged.valid, true, `disjoint subset verdicts must merge (errors: ${(merged.errors || []).join('; ')})`);
  assert.deepEqual(merged.errors, [], 'clean merge reports no errors');
  assert.deepEqual(merged.data.verdicts.map(v => v.id), AC_IDS,
    'merged verdicts cover every criterion exactly once, in criterion order');
  assert.equal(merged.data.score, 10, 'merged score is derived: 6/6 verified scores exactly 10');
  assertMatch(merged.data.notes || '', /split/i, 'merged notes record the split');

  const validation = scoreEvaluator.validateVerdict(merged.data, { acs: ACS });
  assert.equal(validation.valid, true, 'merged verdict passes the score-submit validation contract');

  const report = scoreEvaluator.applyVerdict(validation.data, { acs: ACS, minScore: 9 });
  assert.equal(report.score, 10, 'score-submit derivation yields exactly 10');
  assert.equal(report.verifiedCount, 6, 'all six criteria verified after the split merge');
  assert.equal(report.passed, true, 'merged verdict passes the threshold');
});

test('AC1: merge derives the exact partial score from legacy parts lacking notes and scores', () => {
  assert.equal(typeof scoreEvaluator.mergeSplitVerdicts, 'function',
    'score_evaluator exports mergeSplitVerdicts for mechanical split-judge merging');

  // Legacy part shape predating any split marker: verdicts only, no notes, no score.
  const primary = { verdicts: [verdictEntry('AC1'), verdictEntry('AC2'), verdictEntry('AC3')] };
  const supplementary = {
    verdicts: [
      verdictEntry('AC4'),
      verdictEntry('AC5'),
      verdictEntry('AC6', 'failed', 'AC6 behaviour is not present in the subset diff')
    ]
  };

  const merged = scoreEvaluator.mergeSplitVerdicts([primary, supplementary], { acs: ACS });
  assert.equal(merged.valid, true, `legacy disjoint parts must merge (errors: ${(merged.errors || []).join('; ')})`);
  assert.equal(merged.data.score, 8, 'exact derived score: round(5/6 * 10) is 8, not the trimmed primary verdict');
  assert.deepEqual(merged.data.verdicts.map(v => v.id), AC_IDS, 'merged verdicts cover every criterion once');
  assert.equal(merged.data.verdicts.find(v => v.id === 'AC6').verdict, 'failed',
    'the failed supplementary verdict is preserved verbatim');
  assertMatch(merged.data.notes || '', /split/i, 'merged notes record the split even for legacy parts');
});

test('AC1: merge rejects overlapping, incomplete, unknown, and malformed subset verdicts with data null', () => {
  assert.equal(typeof scoreEvaluator.mergeSplitVerdicts, 'function',
    'score_evaluator exports mergeSplitVerdicts for mechanical split-judge merging');
  const merge = (parts) => scoreEvaluator.mergeSplitVerdicts(parts, { acs: ACS });

  // Overlapping subsets: AC3 judged by both judges.
  const overlap = merge([
    { verdicts: [verdictEntry('AC1'), verdictEntry('AC2'), verdictEntry('AC3')] },
    { verdicts: [verdictEntry('AC3'), verdictEntry('AC4'), verdictEntry('AC5'), verdictEntry('AC6')] }
  ]);
  assert.equal(overlap.valid, false, 'overlapping subsets are rejected');
  assert.equal(overlap.data, null, 'exact fallback on overlap: data is null');
  assert.ok((overlap.errors || []).some(e => /AC3/.test(e) && /(more than once|duplicate)/i.test(e)),
    `overlap error names AC3 as judged more than once (got: ${(overlap.errors || []).join('; ')})`);

  // Incomplete coverage: AC6 never judged.
  const missing = merge([
    { verdicts: [verdictEntry('AC1'), verdictEntry('AC2')] },
    { verdicts: [verdictEntry('AC3'), verdictEntry('AC4'), verdictEntry('AC5')] }
  ]);
  assert.equal(missing.valid, false, 'a subset merge missing a criterion is rejected');
  assert.equal(missing.data, null, 'exact fallback on missing coverage: data is null');
  assert.ok((missing.errors || []).some(e => /AC6/.test(e) && /missing/i.test(e)),
    `missing-coverage error names AC6 (got: ${(missing.errors || []).join('; ')})`);

  // Unknown criterion from a foreign spec.
  const unknown = merge([
    { verdicts: [...AC_IDS.map(id => verdictEntry(id)), verdictEntry('AC99')] }
  ]);
  assert.equal(unknown.valid, false, 'an unknown criterion id is rejected');
  assert.equal(unknown.data, null, 'exact fallback on unknown id: data is null');
  assert.ok((unknown.errors || []).some(e => /AC99/.test(e)),
    `unknown-id error names AC99 (got: ${(unknown.errors || []).join('; ')})`);

  // Malformed entry: invalid verdict value and empty evidence.
  const malformed = merge([
    { verdicts: [verdictEntry('AC1'), { id: 'AC2', verdict: 'passed', evidence: '  ' }, ...AC_IDS.slice(2).map(id => verdictEntry(id))] }
  ]);
  assert.equal(malformed.valid, false, 'a malformed verdict entry is rejected');
  assert.equal(malformed.data, null, 'exact fallback on a malformed entry: data is null');
  assert.ok((malformed.errors || []).some(e => /AC2/.test(e)),
    `malformed-entry error names AC2 (got: ${(malformed.errors || []).join('; ')})`);
});

test('AC1: merge rejects malformed parts and missing options with descriptive errors and data null', () => {
  assert.equal(typeof scoreEvaluator.mergeSplitVerdicts, 'function',
    'score_evaluator exports mergeSplitVerdicts for mechanical split-judge merging');

  const cases = [
    ['non-array parts', () => scoreEvaluator.mergeSplitVerdicts({ verdicts: [] }, { acs: ACS })],
    ['empty parts array', () => scoreEvaluator.mergeSplitVerdicts([], { acs: ACS })],
    ['part without a verdicts array', () => scoreEvaluator.mergeSplitVerdicts([{ notes: 'no verdicts' }], { acs: ACS })],
    ['missing acs option', () => scoreEvaluator.mergeSplitVerdicts([{ verdicts: [verdictEntry('AC1')] }], {})],
    ['missing options entirely', () => scoreEvaluator.mergeSplitVerdicts([{ verdicts: [verdictEntry('AC1')] }])]
  ];

  for (const [label, run] of cases) {
    const result = run();
    assert.equal(result.valid, false, `${label}: rejected`);
    assert.equal(result.data, null, `${label}: exact fallback data is null`);
    assert.ok(Array.isArray(result.errors) && result.errors.length > 0
      && result.errors.every(e => typeof e === 'string' && e.trim().length > 0),
      `${label}: carries descriptive non-empty error messages`);
  }
});

test('AC1: re-judging an already merged criterion is rejected (failure after success merge)', () => {
  assert.equal(typeof scoreEvaluator.mergeSplitVerdicts, 'function',
    'score_evaluator exports mergeSplitVerdicts for mechanical split-judge merging');

  const merged = scoreEvaluator.mergeSplitVerdicts([
    { verdicts: [verdictEntry('AC1'), verdictEntry('AC2')] },
    { verdicts: AC_IDS.slice(2).map(id => verdictEntry(id)) }
  ], { acs: ACS });
  assert.equal(merged.valid, true, 'first split merge succeeds');

  // A second supplementary attempt re-judges AC1 after the successful merge.
  const retry = scoreEvaluator.mergeSplitVerdicts([
    merged.data,
    { verdicts: [verdictEntry('AC1', 'failed', 'second attempt disagrees')] }
  ], { acs: ACS });
  assert.equal(retry.valid, false, 're-judging a merged criterion is rejected');
  assert.equal(retry.data, null, 'exact fallback on re-judge: data is null');
  assert.ok((retry.errors || []).some(e => /AC1/.test(e) && /(more than once|duplicate)/i.test(e)),
    `re-judge error names AC1 as judged more than once (got: ${(retry.errors || []).join('; ')})`);
});

// Named consumer outside the spec's own files: sdw_run Step 5 (which batch
// item judging also drives) pauses on a truncated diff, and the host merges
// subset verdicts mechanically before `score submit`.
test('AC1: sdw_run Step 5 over a real >120000-byte git diff pauses truncated and accepts the merged split verdict', () => {
  const previousEnv = process.env.SDW_JUDGE_COMMAND;
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-split-judge-test-'));
  try {
    const specsDir = path.join(root, '.sdw', 'specs');
    fs.mkdirSync(specsDir, { recursive: true });
    fs.writeFileSync(path.join(specsDir, 'split-judge-spec.md'), SPEC_BODY);
    execSync('git init -q', { cwd: root, stdio: 'ignore' });
    execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
    execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
    fs.writeFileSync(path.join(root, 'app.cjs'), '// baseline\n');
    execSync('git add .sdw app.cjs', { cwd: root, stdio: 'ignore' });
    execSync('git commit -qm "baseline"', { cwd: root, stdio: 'ignore' });

    const implScript = [
      "const fs = require('fs');",
      "fs.appendFileSync('app.cjs', 'x'.repeat(150000) + '\\n+AC6 tail beyond truncation\\n');",
      'fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({',
      "  taskId: process.env.SDW_TASK_ID,",
      "  status: 'success',",
      `  acIds: ${JSON.stringify(AC_IDS)},`,
      "  filesChanged: ['app.cjs'],",
      "  tests: [],",
      "  summary: 'large diff implementation'",
      '}));'
    ].join(' ');

    clearJudgeEnv();
    const exitCode = sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/split-judge-spec.md',
      skipReview: true,
      skipPr: true,
      implementation: {
        mode: 'command',
        segregateTests: false,
        command: `node -e "${implScript.replace(/"/g, '\\"')}"`
      }
    });
    assert.equal(exitCode, 5, 'Step 5 pauses awaiting judgment on the truncated diff');

    const state = stateManager.findLatestRunState(root);
    assert.equal(state.steps[5].status, 'awaiting_judgment');
    assert.equal(state.steps[5].output.judge.diffTruncated, true,
      'recorded judge metadata flags diffTruncated for the real git diff');
    assert.ok(state.steps[5].output.judge.diffBytes > scoreEvaluator.DIFF_BYTE_LIMIT,
      `recorded diffBytes exceeds the cap (got ${state.steps[5].output.judge.diffBytes})`);

    const prompt = fs.readFileSync(path.resolve(root, state.steps[5].output.judgePromptPath), 'utf8');
    splitGuidanceAssertions(prompt, 'sdw_run Step 5 judge prompt');

    const merged = scoreEvaluator.mergeSplitVerdicts([
      { verdicts: [verdictEntry('AC1'), verdictEntry('AC2')], notes: 'primary judge on the visible head' },
      { verdicts: AC_IDS.slice(2).map(id => verdictEntry(id)), notes: 'supplementary judge on the subset diff' }
    ], { acs: ACS });
    assert.equal(merged.valid, true, `subset verdicts merge (errors: ${(merged.errors || []).join('; ')})`);

    const verdictRel = 'merged-split-verdict.json';
    fs.writeFileSync(path.join(root, verdictRel), JSON.stringify(merged.data, null, 2));

    const submitExit = sdwRun.cmdScoreSubmit({ root, runId: state.runId, verdictPath: verdictRel });
    assert.equal(submitExit, 0, 'score submit accepts the merged split verdict');

    const submitted = stateManager.loadRunState(root, state.runId);
    assert.equal(submitted.score, 10, 'submitted split verdict derives exactly 10/10');
    assert.equal(submitted.steps[5].status, 'judged', 'Step 5 records the merged verdict as judged');
    assert.equal(submitted.steps[5].output.judge.diffTruncated, true,
      'judge metadata still records the truncated diff after submit');
    assertMatch(submitted.steps[5].output.verdict.notes || '', /split/i,
      'submitted verdict notes record the split');
  } finally {
    if (previousEnv !== undefined) process.env.SDW_JUDGE_COMMAND = previousEnv;
    else clearJudgeEnv();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// CR-001 regression: merged verdict carries every Step 5 contract field
// through the merge (qualitativeFindings per dimension, notes, derived
// score, verdict evidence), pinned deterministically.
test('CR-001 regression: merge carries qualitativeFindings per dimension across all part shapes', () => {
  const p1 = {
    score: 0,
    notes: '   ',
    qualitativeFindings: { quality: ' sound ', simplicity: '', performance: null, security: ' audited ', elsewhere: '   ' },
    unexpectedTopLevel: 'dropped',
    verdicts: [
      { id: 'AC1', verdict: ' Verified ', evidence: '  app.cjs evidence for AC1  ', unexpectedEntryField: 'dropped' },
      verdictEntry('AC2')
    ]
  };
  const p2 = {
    score: 'bogus',
    notes: null,
    qualitativeFindings: { quality: 'sound', simplicity: 'simple', performance: 'fast' },
    verdicts: [verdictEntry('AC3'), verdictEntry('AC4')]
  };
  const p3 = {
    score: 10,
    notes: '  supp note  ',
    qualitativeFindings: { quality: 'weaker', ' simplicity ': 'simple' },
    verdicts: [
      verdictEntry('AC5'),
      verdictEntry('AC6', 'failed', 'AC6 behaviour is not present in the subset diff')
    ]
  };

  const merged = scoreEvaluator.mergeSplitVerdicts([p1, p2, p3], { acs: ACS });
  assert.equal(merged.valid, true, `three-part merge succeeds (errors: ${(merged.errors || []).join('; ')})`);
  assert.equal(merged.data.score, 8,
    'part scores (0, bogus, 10) are ignored: score derived as round(5/6 * 10) = 8');
  assert.deepEqual(merged.data.qualitativeFindings, {
    quality: 'sound | weaker',
    security: 'audited',
    simplicity: 'simple',
    performance: 'fast'
  }, 'per-dimension union in part order: duplicates collapse, empty/null dimensions omitted, unknown dimension kept');
  assert.ok(!('elsewhere' in merged.data.qualitativeFindings),
    'a dimension whose only value is empty is omitted, not carried as an empty string');
  assert.equal(merged.data.notes,
    'split-judge merge: disjoint subset verdicts merged mechanically, each criterion judged exactly once by a fresh judge | supp note',
    'whitespace-only and null notes contribute nothing; non-empty notes trim and join in part order');
  assert.deepEqual(merged.data.verdicts.map(v => v.id), AC_IDS, 'merged verdicts stay in criterion order');
  assert.deepEqual(merged.data.verdicts[0],
    { id: 'AC1', verdict: 'verified', evidence: 'app.cjs evidence for AC1' },
    'verdict value normalizes case/whitespace and evidence trims');
  assert.deepEqual(Object.keys(merged.data.verdicts[0]).sort(), ['evidence', 'id', 'verdict'],
    'unknown verdict-entry fields are dropped');
  assert.deepEqual(Object.keys(merged.data).sort(), ['notes', 'qualitativeFindings', 'score', 'verdicts'],
    'unknown top-level part fields are dropped from the merged verdict');
  assert.equal(scoreEvaluator.validateVerdict(merged.data, { acs: ACS }).valid, true,
    'merged verdict passes the score-submit validation contract');

  const reversed = scoreEvaluator.mergeSplitVerdicts([p3, p2, p1], { acs: ACS });
  assert.equal(reversed.valid, true, 'reversed part order still merges');
  assert.equal(reversed.data.qualitativeFindings.quality, 'weaker | sound',
    'same-dimension join order follows part order deterministically');
  assert.equal(reversed.data.score, 8, 'score derivation is part-order independent');

  const noFindings = scoreEvaluator.mergeSplitVerdicts([
    { verdicts: [verdictEntry('AC1'), verdictEntry('AC2')] },
    { qualitativeFindings: {}, verdicts: AC_IDS.slice(2).map(id => verdictEntry(id)) }
  ], { acs: ACS });
  assert.equal(noFindings.valid, true, 'parts with no findings still merge (legacy shape)');
  assert.equal(noFindings.data.qualitativeFindings, null,
    'no non-empty findings in any part yields qualitativeFindings null');
});

test('CR-001 regression: malformed qualitativeFindings shapes fail closed with data null', () => {
  const allVerdicts = () => AC_IDS.map(id => verdictEntry(id));
  const cases = [
    ['numeric dimension value', { qualitativeFindings: { quality: 42 }, verdicts: allVerdicts() }],
    ['array dimension value', { qualitativeFindings: { quality: ['sound'] }, verdicts: allVerdicts() }],
    ['empty dimension name', { qualitativeFindings: { '': 'sound' }, verdicts: allVerdicts() }],
    ['array qualitativeFindings', { qualitativeFindings: ['sound'], verdicts: allVerdicts() }],
    ['string qualitativeFindings', { qualitativeFindings: 'sound', verdicts: allVerdicts() }]
  ];
  for (const [label, part] of cases) {
    const result = scoreEvaluator.mergeSplitVerdicts([part], { acs: ACS });
    assert.equal(result.valid, false, `${label}: rejected`);
    assert.equal(result.data, null, `${label}: exact fallback data is null`);
    assert.ok((result.errors || []).some(e => /qualitativeFindings/.test(e)),
      `${label}: error names qualitativeFindings (got: ${(result.errors || []).join('; ')})`);
  }
});

// CR-002 regression: the judge prompt must not hand the judge host-only
// merge work; merging is attributed to the host, judging stays judge work.
test('CR-002 regression: truncated judge prompt attributes merging to the host, not the judge', () => {
  const bundle = scoreEvaluator.buildJudgePrompt({
    slug: 'split-judge-spec',
    acs: ACS,
    diff: bigTruncatedDiff(),
    criticity: 'strict',
    skillsRoot: 'skills',
    judge: { judgeMode: 'subagent', model: null }
  });
  assert.ok(!/host must merge/i.test(bundle.prompt), 'prompt must not instruct a merge as host obligation to the judge');
  assert.ok(!/host may dispatch supplementary/i.test(bundle.prompt), 'prompt must not instruct the judge about host dispatch');
  assert.ok(!/must merge the subset verdicts/i.test(bundle.prompt), 'prompt must not instruct the judge to merge subset verdicts');
  assertMatch(bundle.prompt, /do not merge subset verdicts yourself/i, 'prompt tells the judge merging is not its work');
  assertMatch(bundle.prompt, /merging is host work/i, 'prompt attributes merging to the host');
  assertMatch(bundle.prompt, /supplementary fresh-context judge/i, 'prompt still names the supplementary judge role');
  assertMatch(bundle.prompt, /state in `notes` that this is a split-judge subset/i, 'prompt still requires the subset note');

  const small = scoreEvaluator.buildJudgePrompt({
    slug: 'split-judge-spec',
    acs: ACS,
    diff: { text: '+small change\n', bytes: 14, truncated: false, files: ['app.cjs'] },
    criticity: 'strict',
    skillsRoot: 'skills',
    judge: { judgeMode: 'subagent', model: null }
  });
  assert.ok(!small.prompt.includes('split-judge subset'), 'non-truncated prompt carries no split-judge subset guidance');
  assert.ok(!/do not merge subset verdicts/i.test(small.prompt), 'non-truncated prompt carries no merge guidance');
});

// CR-003 regression: the protocol documents the subset-diff file convention
// and a deterministic CLI merge anchor, and that anchor executes for real.
test('CR-003 regression: protocol subset-diff convention and score_evaluator merge CLI anchor execute', () => {
  const protocolPath = path.resolve(__dirname, '../skills/sdw-run/references/orchestrator_protocol.md');
  const protocol = fs.readFileSync(protocolPath, 'utf8');
  // Spec 00127 candidate A: the split-judge protocol moved to
  // references/split_judge_protocol.md behind a stub in this section;
  // pin the combined Step 5 text (stub plus referenced protocol).
  const step5 = protocol.slice(protocol.indexOf('LLM-Judge Conformance Scoring (Step 5'),
    protocol.indexOf('Delivery Commit Guard')) + '\n' +
    fs.readFileSync(path.resolve(__dirname, '../skills/sdw-run/references/split_judge_protocol.md'), 'utf8');
  assertMatch(step5, /step-5-judge-subset-<label>\.criteria\.txt/, 'protocol states the subset criteria file convention');
  assertMatch(step5, /step-5-judge-subset-<label>\.diff\.txt/, 'protocol states the subset diff file convention');
  assertMatch(step5, /step-5-judge-subset-<label>\.verdict\.json/, 'protocol states the subset verdict file convention');
  assertMatch(step5, /score_evaluator\.cjs merge --spec/, 'protocol anchors the deterministic merge CLI');
  assertMatch(step5, /differing non-empty string assessments/, 'protocol states the qualitativeFindings per-dimension merge semantics');

  const scriptPath = path.resolve(__dirname, '../skills/sdw-run/scripts/score_evaluator.cjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-split-judge-cli-'));
  try {
    const specPath = path.join(root, 'split-judge-spec.md');
    fs.writeFileSync(specPath, SPEC_BODY);
    const partA = path.join(root, 'step-5-judge-subset-supp-a.verdict.json');
    const partB = path.join(root, 'step-5-judge-subset-supp-b.verdict.json');
    fs.writeFileSync(partA, JSON.stringify({
      score: 0,
      notes: 'subset a',
      qualitativeFindings: { quality: 'sound' },
      verdicts: [verdictEntry('AC1'), verdictEntry('AC2')]
    }));
    fs.writeFileSync(partB, JSON.stringify({
      score: 10,
      qualitativeFindings: { performance: 'fast' },
      verdicts: AC_IDS.slice(2).map(id => verdictEntry(id))
    }));

    const outPath = path.join(root, 'merged-verdict.json');
    const ok = spawnSync(process.execPath,
      [scriptPath, 'merge', '--spec', specPath, '--parts', `${partA},${partB}`, '--out', outPath],
      { encoding: 'utf8' });
    assert.equal(ok.status, 0, `merge CLI exits 0 (stderr: ${ok.stderr || ''})`);
    const mergedData = JSON.parse(fs.readFileSync(outPath, 'utf8'));
    assert.deepEqual(mergedData.qualitativeFindings, { quality: 'sound', performance: 'fast' },
      'CLI-merged verdict carries qualitativeFindings from every subset');
    assert.equal(mergedData.score, 10, 'CLI-merged score derives from the merged verdicts');
    assert.equal(scoreEvaluator.validateVerdict(mergedData, { acs: ACS }).valid, true,
      'CLI output passes the score-submit validation contract');

    const overlapPath = path.join(root, 'overlap-verdict.json');
    fs.writeFileSync(overlapPath, JSON.stringify({ verdicts: [verdictEntry('AC1')] }));
    const badOut = path.join(root, 'merged-bad.json');
    const bad = spawnSync(process.execPath,
      [scriptPath, 'merge', '--spec', specPath, '--parts', `${partA},${overlapPath}`, '--out', badOut],
      { encoding: 'utf8' });
    assert.equal(bad.status, 1, `overlapping CLI merge exits 1 (stderr: ${bad.stderr || ''})`);
    assert.ok(!fs.existsSync(badOut), 'rejected CLI merge writes no output file');

    const usage = spawnSync(process.execPath, [scriptPath], { encoding: 'utf8' });
    assert.equal(usage.status, 2, 'merge CLI with no subcommand exits 2 (usage)');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Round 2 regression coverage (CR-001 / CR-002 same-class sweep):
// uncapped subset carve source, supplementary output contract, stale --out
// removal, and coverage-by-provenance in the merge.
// ---------------------------------------------------------------------------

function sectionDiff(file, body, start = 1) {
  return `diff --git a/${file} b/${file}\n--- a/${file}\n+++ b/${file}\n@@ -${start},1 +${start},1 @@\n+${body}\n`;
}

const APP_SECTION = sectionDiff('app.cjs', 'AC1 visible head');
const TAIL_SECTION = sectionDiff('tail.cjs', 'AC6 hunk beyond truncation', 10);
const OTHER_SECTION = sectionDiff('other.cjs', 'unrelated hunk');
const TRUNCATED_APP_DIFF = APP_SECTION + '\n... [diff truncated at 120000 bytes]\n';
const ROUND2_UNCAPPED = APP_SECTION + TAIL_SECTION + OTHER_SECTION;

function provenanceParts(primaryVerdicts, suppVerdicts) {
  return [{ verdicts: primaryVerdicts }, { verdicts: suppVerdicts }];
}

function visiblePart(ids, evidenceFor, verdict = 'verified') {
  return ids.map(id => verdictEntry(id, verdict, evidenceFor(id)));
}

test('CR-001 round 2 regression: protocol and judge prompt pin uncapped carve source and supplementary contract', () => {
  const protocolPath = path.resolve(__dirname, '../skills/sdw-run/references/orchestrator_protocol.md');
  const protocol = fs.readFileSync(protocolPath, 'utf8');
  // Spec 00127 candidate A: the split-judge protocol moved to
  // references/split_judge_protocol.md behind a stub in this section;
  // pin the combined Step 5 text (stub plus referenced protocol).
  const step5 = protocol.slice(protocol.indexOf('LLM-Judge Conformance Scoring (Step 5'),
    protocol.indexOf('Delivery Commit Guard')) + '\n' +
    fs.readFileSync(path.resolve(__dirname, '../skills/sdw-run/references/split_judge_protocol.md'), 'utf8');
  assertMatch(step5, /step-5-judge\.diff\.txt` is capped at 120000 bytes/, 'protocol states the capped judge diff byte cap');
  assertMatch(step5, /step-5-judge-uncapped\.diff\.txt/, 'protocol names the uncapped Step 5 artifact as the carve source');
  assertMatch(step5, /judgeUncappedDiffPath/, 'protocol records where the uncapped artifact path is recorded');
  assertMatch(step5, /git diff <state\.baseCommit>/, 'protocol regeneration fallback uses the full diff from the base commit');
  assertMatch(step5, /Never reuse the capped `step-5-judge\.diff\.txt` as a subset diff/, 'protocol forbids carving from the capped artifact');
  assertMatch(step5, /score_evaluator\.cjs subset --spec/, 'protocol anchors the deterministic subset emitter');
  assertMatch(step5, /step-5-judge-subset-<label>\.prompt\.md/, 'protocol states the supplementary prompt file convention');
  assertMatch(step5, /buildSupplementaryJudgePrompt/, 'protocol anchors the supplementary prompt builder');
  assertMatch(step5, /one entry per supplied criterion/, 'protocol requires the supplementary prompt to restate the one-entry rule');
  assertMatch(step5, /criticity rubric/, 'protocol requires the supplementary prompt to restate the criticity rubric');
  assertMatch(step5, /--diffs/, 'protocol merge anchor carries per-part visible diffs');
  assertMatch(step5, /--uncapped-diff/, 'protocol merge anchor carries the uncapped diff source');
  assertMatch(step5, /pre-existing `--out` file is removed/, 'protocol states stale --out removal on merge failure');
  assertMatch(step5, /coverage-by-provenance/i, 'protocol states the coverage-by-provenance guard');

  const bundle = scoreEvaluator.buildJudgePrompt({
    slug: 'split-judge-spec',
    acs: ACS,
    diff: bigTruncatedDiff(),
    criticity: 'strict',
    skillsRoot: 'skills',
    judge: { judgeMode: 'subagent', model: null }
  });
  assertMatch(bundle.prompt, /step-5-judge-uncapped\.diff\.txt/, 'truncated judge prompt names the uncapped artifact');
  assertMatch(bundle.prompt, /never from the capped judge diff/, 'truncated judge prompt forbids the capped artifact as carve source');
  assertMatch(bundle.prompt, /Each supplementary dispatch prompt restates the verdict output contract/, 'truncated judge prompt states the supplementary contract restatement');
  assertMatch(bundle.prompt, /one entry per supplied criterion, non-empty evidence, `qualitativeFindings`, and the subset note/, 'truncated judge prompt enumerates the supplementary contract fields');
});

test('CR-001 round 2 regression: supplementary prompt builder restates the verdict contract and criticity rubric', () => {
  const subsetAcs = ACS.slice(2, 4); // AC3, AC4 only
  const bundle = scoreEvaluator.buildSupplementaryJudgePrompt({
    slug: 'split-judge-spec',
    label: 'supp-a',
    acs: subsetAcs,
    diff: { text: APP_SECTION, files: ['app.cjs'], bytes: Buffer.byteLength(APP_SECTION), truncated: false },
    criticity: 'perfectionist',
    skillsRoot: 'skills'
  });
  assert.equal(bundle.diffTruncated, false, 'non-truncated subset diff stays unflagged');
  assert.deepEqual(bundle.acIds, ['AC3', 'AC4'], 'builder records only the supplied subset ids');
  assert.ok(!bundle.prompt.includes('- AC1:'), 'supplementary prompt carries no non-subset criteria');
  assert.ok(!bundle.prompt.includes('"AC1"'), 'supplementary output example uses a supplied criterion id, not an unsupplied one');
  assertMatch(bundle.prompt, /## Criticity: perfectionist/, 'supplementary prompt restates the criticity level');
  assert.ok(bundle.prompt.includes(scoreEvaluator.CRITICITY_RUBRIC.perfectionist), 'supplementary prompt restates the criticity rubric verbatim');
  assertMatch(bundle.prompt, /## Output contract/, 'supplementary prompt carries an output contract');
  assertMatch(bundle.prompt, /One entry per supplied criterion/, 'supplementary prompt states the one-entry-per-criterion rule');
  assertMatch(bundle.prompt, /exactly once in `verdicts`/, 'supplementary prompt states each supplied criterion appears exactly once');
  assertMatch(bundle.prompt, /`evidence` is a non-empty string citing a file path visible in the subset diff/, 'supplementary prompt requires non-empty visible evidence');
  assertMatch(bundle.prompt, /`qualitativeFindings` is required/, 'supplementary prompt requires qualitativeFindings for the subset part');
  assertMatch(bundle.prompt, /must state that this is a split-judge subset \(supp-a\)/, 'supplementary prompt requires the subset note naming the label');
  assertMatch(bundle.prompt, /carved from the uncapped full diff, never from the capped/, 'supplementary prompt states subset diff provenance');
  assertMatch(bundle.prompt, /Do not merge subset verdicts yourself/, 'supplementary prompt forbids judge-side merging');
  assertMatch(bundle.prompt, /merging is host work/, 'supplementary prompt attributes merging to the host');
  assert.equal(bundle.criteriaText, ACS.slice(2, 4).map(ac => `- ${ac.id}: ${ac.text}`).join('\n') + '\n',
    'supplementary criteria text carries only the subset criteria');

  const truncated = scoreEvaluator.buildSupplementaryJudgePrompt({
    slug: 'split-judge-spec',
    label: 'supp-b',
    acs: subsetAcs,
    diff: { text: TRUNCATED_APP_DIFF, files: ['app.cjs'] },
    criticity: 'strict'
  });
  assert.equal(truncated.diffTruncated, true, 'a truncation marker in the supplied subset diff flags it truncated even without a flag');
  assert.ok(truncated.prompt.includes(', TRUNCATED'), 'truncated supplementary prompt carries the TRUNCATED header flag');
  assertMatch(truncated.prompt, /judge only what is visible and say so in `notes`/, 'truncated supplementary prompt requires visible-only judging disclosed in notes');
});

test('CR-001 round 2 regression: subset carve and deterministic subset artifacts carve only from the uncapped diff', () => {
  const carved = scoreEvaluator.carveSubsetDiff(ROUND2_UNCAPPED, ['tail.cjs']);
  assert.deepEqual(carved.files, ['tail.cjs'], 'carve reports only the requested file present in the uncapped diff');
  assert.deepEqual(carved.missingFiles, [], 'carve of a present file reports no missing files');
  assert.ok(carved.text.includes('a/tail.cjs b/tail.cjs'), 'carve contains the requested file section');
  assert.ok(!carved.text.includes('a/app.cjs b/app.cjs'), 'carve excludes non-requested file sections');

  const carvedMissing = scoreEvaluator.carveSubsetDiff(ROUND2_UNCAPPED, ['tail.cjs', 'nope.cjs']);
  assert.deepEqual(carvedMissing.missingFiles, ['nope.cjs'], 'carve names requested files absent from the uncapped diff instead of silently dropping them');

  const carvedAll = scoreEvaluator.carveSubsetDiff(ROUND2_UNCAPPED);
  assert.deepEqual(carvedAll.files, ['app.cjs', 'tail.cjs', 'other.cjs'], 'carve with no file list returns every file in diff order');

  const built = scoreEvaluator.buildSplitSubsetArtifacts({
    slug: 'split-judge-spec',
    label: 'supp-a',
    acs: ACS,
    criterionIds: ['AC6', 'AC3'],
    uncappedDiffText: ROUND2_UNCAPPED,
    files: ['tail.cjs'],
    criticity: 'strict'
  });
  assert.equal(built.valid, true, `subset artifacts build (errors: ${(built.errors || []).join('; ')})`);
  assert.deepEqual(built.data.acIds, ['AC3', 'AC6'], 'subset criteria follow specification order regardless of listed id order');
  assert.equal(built.data.criteriaFileName, 'step-5-judge-subset-supp-a.criteria.txt', 'subset criteria file follows the convention name');
  assert.equal(built.data.diffFileName, 'step-5-judge-subset-supp-a.diff.txt', 'subset diff file follows the convention name');
  assert.equal(built.data.promptFileName, 'step-5-judge-subset-supp-a.prompt.md', 'subset prompt file follows the convention name');
  assert.equal(built.data.verdictFileName, 'step-5-judge-subset-supp-a.verdict.json', 'subset verdict file follows the convention name');
  assert.ok(!built.data.criteriaText.includes('- AC1:'), 'subset criteria artifacts carry no non-subset criteria');
  assert.ok(!built.data.diffText.includes('a/other.cjs'), 'subset diff artifacts carry no non-requested hunks');
  assertMatch(built.data.prompt, /One entry per supplied criterion/, 'emitted subset prompt restates the verdict contract');

  const invalidCases = [
    ['unknown criterion id', { criterionIds: ['AC99'] }],
    ['duplicate criterion id', { criterionIds: ['AC3', 'AC3'] }],
    ['empty criterion ids', { criterionIds: [] }],
    ['unsafe label', { label: '../x' }],
    ['requested file absent from uncapped diff', { files: ['nope.cjs'] }],
    ['empty uncapped diff', { uncappedDiffText: '  \n' }]
  ];
  for (const [label2, overrides] of invalidCases) {
    const result = scoreEvaluator.buildSplitSubsetArtifacts({
      slug: 'split-judge-spec',
      label: 'supp-a',
      acs: ACS,
      criterionIds: ['AC3'],
      uncappedDiffText: ROUND2_UNCAPPED,
      files: ['app.cjs'],
      ...overrides
    });
    assert.equal(result.valid, false, `${label2}: rejected`);
    assert.equal(result.data, null, `${label2}: exact fallback data is null`);
    assert.ok(Array.isArray(result.errors) && result.errors.length > 0, `${label2}: carries descriptive errors`);
  }
});

test('CR-001 round 2 regression: subset CLI emits artifacts and removes stale artifacts on a rejected re-emit', () => {
  const scriptPath = path.resolve(__dirname, '../skills/sdw-run/scripts/score_evaluator.cjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-split-subset-cli-'));
  try {
    const specPath = path.join(root, 'split-judge-spec.md');
    fs.writeFileSync(specPath, SPEC_BODY);
    const uncappedPath = path.join(root, 'step-5-judge-uncapped.diff.txt');
    fs.writeFileSync(uncappedPath, ROUND2_UNCAPPED);
    const outDir = path.join(root, 'run');
    const runSubset = (extra) => spawnSync(process.execPath,
      [scriptPath, 'subset', '--spec', specPath, '--uncapped', uncappedPath, '--label', 'supp-a', '--ids', 'AC6,AC3', '--files', 'tail.cjs', '--out-dir', outDir, ...extra],
      { encoding: 'utf8' });

    const ok = runSubset([]);
    assert.equal(ok.status, 0, `subset CLI exits 0 (stderr: ${ok.stderr || ''})`);
    const criteriaText = fs.readFileSync(path.join(outDir, 'step-5-judge-subset-supp-a.criteria.txt'), 'utf8');
    assert.ok(criteriaText.includes('- AC3:') && criteriaText.includes('- AC6:'), 'subset CLI criteria file carries the requested subset');
    assert.ok(!criteriaText.includes('- AC1:'), 'subset CLI criteria file carries no non-subset criteria');
    const diffText = fs.readFileSync(path.join(outDir, 'step-5-judge-subset-supp-a.diff.txt'), 'utf8');
    assert.ok(diffText.includes('a/tail.cjs b/tail.cjs') && !diffText.includes('a/app.cjs b/app.cjs'),
      'subset CLI diff file carries only the carved file hunks');
    const promptText = fs.readFileSync(path.join(outDir, 'step-5-judge-subset-supp-a.prompt.md'), 'utf8');
    assertMatch(promptText, /One entry per supplied criterion/, 'subset CLI prompt restates the verdict contract');

    const rejected = spawnSync(process.execPath,
      [scriptPath, 'subset', '--spec', specPath, '--uncapped', uncappedPath, '--label', 'supp-a', '--ids', 'AC99', '--out-dir', outDir],
      { encoding: 'utf8' });
    assert.equal(rejected.status, 1, `rejected subset re-emit exits 1 (stderr: ${rejected.stderr || ''})`);
    for (const name of ['step-5-judge-subset-supp-a.criteria.txt', 'step-5-judge-subset-supp-a.diff.txt', 'step-5-judge-subset-supp-a.prompt.md']) {
      assert.ok(!fs.existsSync(path.join(outDir, name)), `stale ${name} does not survive a rejected subset re-emit`);
    }

    const okAgain = runSubset([]);
    assert.equal(okAgain.status, 0, 'subset CLI re-emit succeeds after the rejected attempt');
    const unreadable = spawnSync(process.execPath,
      [scriptPath, 'subset', '--spec', specPath, '--uncapped', path.join(root, 'missing.diff.txt'), '--label', 'supp-a', '--ids', 'AC3', '--out-dir', outDir],
      { encoding: 'utf8' });
    assert.equal(unreadable.status, 2, `unreadable uncapped input exits 2 (stderr: ${unreadable.stderr || ''})`);
    assert.ok(!fs.existsSync(path.join(outDir, 'step-5-judge-subset-supp-a.diff.txt')),
      'stale subset diff does not survive an unreadable-input failure');

    // An artifact path aliased as the --uncapped input is preserved on
    // failure (it is an input, not a stale output); its sibling artifacts
    // for the same label are still removed.
    const okAgain2 = runSubset([]);
    assert.equal(okAgain2.status, 0, 'subset CLI re-emit succeeds for the aliasing shape');
    const emittedDiff = path.join(outDir, 'step-5-judge-subset-supp-a.diff.txt');
    const aliased = spawnSync(process.execPath,
      [scriptPath, 'subset', '--spec', specPath, '--uncapped', emittedDiff, '--label', 'supp-a', '--ids', 'AC99', '--out-dir', outDir],
      { encoding: 'utf8' });
    assert.equal(aliased.status, 1, `aliased-input subset failure exits 1 (stderr: ${aliased.stderr || ''})`);
    assert.ok(fs.existsSync(emittedDiff), 'subset artifact aliased as an input is preserved on failure');
    assert.ok(!fs.existsSync(path.join(outDir, 'step-5-judge-subset-supp-a.criteria.txt')),
      'non-aliased stale subset criteria are still removed on failure');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('00174 CR-002 regression: subset CLI loads project config and emits the resolved split-judge identity', () => {
  const scriptPath = path.resolve(__dirname, '../skills/sdw-run/scripts/score_evaluator.cjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-split-subset-cli-config-'));
  try {
    const specsDir = path.join(root, '.sdw', 'specs');
    fs.mkdirSync(specsDir, { recursive: true });
    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
      llmConfig: { judge: { model: 'opencode-go/judge-model', effort: 'low' } },
      scoring: { judgeProvider: 'opencode-go' },
      harness: { adapter: 'opencode' }
    }, null, 2), 'utf8');
    const specPath = path.join(specsDir, 'split-judge-spec.md');
    fs.writeFileSync(specPath, SPEC_BODY);
    const uncappedPath = path.join(root, 'step-5-judge-uncapped.diff.txt');
    fs.writeFileSync(uncappedPath, ROUND2_UNCAPPED);
    const outDir = path.join(root, 'run');
    const run = spawnSync(process.execPath,
      [scriptPath, 'subset', '--spec', specPath, '--uncapped', uncappedPath, '--label', 'supp-a', '--ids', 'AC6,AC3', '--files', 'tail.cjs', '--out-dir', outDir],
      { encoding: 'utf8', cwd: root });
    assert.equal(run.status, 0, `subset CLI exits 0 (stderr: ${run.stderr || ''})`);
    const promptText = fs.readFileSync(path.join(outDir, 'step-5-judge-subset-supp-a.prompt.md'), 'utf8');
    assert.equal(promptText.split('\n')[0], '## Role Brief: split_judge',
      'subset CLI prompt must open with the split_judge role brief');
    for (const line of [
      '- Provider: opencode-go',
      '- Model: opencode-go/judge-model',
      '- Effective effort: low',
      '- Harness: opencode'
    ]) {
      assert.ok(promptText.includes(line), `subset CLI prompt must carry resolved identity line "${line}"`);
    }
    assert.ok(!promptText.includes('- Model: unresolved'), 'subset CLI prompt must not render an unresolved model');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('CR-001 round 2 regression: merge coverage-by-provenance rejects verdicts the part judge could not have seen', () => {
  const primaryIds = ['AC1', 'AC2'];
  const suppIds = ['AC3', 'AC4', 'AC5', 'AC6'];
  const appEvidence = (id) => `app.cjs:1 evidence for ${id}`;
  const tailEvidence = (id) => `tail.cjs:10 evidence for ${id}`;
  const mergeProv = (parts, visibleDiffs, uncappedDiffText) => scoreEvaluator.mergeSplitVerdicts(parts, {
    acs: ACS,
    visibleDiffs,
    ...(uncappedDiffText !== undefined ? { uncappedDiffText } : {})
  });
  const expectReject = (result, label2, patterns) => {
    assert.equal(result.valid, false, `${label2}: rejected`);
    assert.equal(result.data, null, `${label2}: exact fallback data is null`);
    for (const pattern of patterns) {
      assert.ok((result.errors || []).some(e => pattern.test(e)),
        `${label2}: error matches ${pattern} (got: ${(result.errors || []).join('; ')})`);
    }
  };

  // Accept: every verified verdict cites a file visible in its part diff,
  // including the primary head criteria in a truncated visible diff.
  const accepted = mergeProv(
    provenanceParts(visiblePart(primaryIds, appEvidence), visiblePart(suppIds, tailEvidence)),
    [TRUNCATED_APP_DIFF, TAIL_SECTION]
  );
  assert.equal(accepted.valid, true, `visible-citation split merges (errors: ${(accepted.errors || []).join('; ')})`);
  assert.equal(accepted.data.score, 10, 'accepted provenance merge derives exactly 10');

  // Verified citing a file that only sat beyond truncation (supplementary
  // diff wrongly carved from the capped head): must not count.
  expectReject(mergeProv(
    provenanceParts(
      visiblePart(primaryIds, appEvidence),
      [...visiblePart(['AC3', 'AC4', 'AC5'], appEvidence), verdictEntry('AC6', 'verified', 'tail.cjs:10 beyond the cap')]
    ),
    [TRUNCATED_APP_DIFF, APP_SECTION]
  ), 'verified beyond truncation', [/AC6/, /visible diff/]);

  // Verified with no file citation at all in a truncated visible diff.
  expectReject(mergeProv(
    provenanceParts(
      [verdictEntry('AC1', 'verified', 'AC1 looks done'), verdictEntry('AC2', 'verified', appEvidence('AC2'))],
      visiblePart(suppIds, tailEvidence)
    ),
    [TRUNCATED_APP_DIFF, TAIL_SECTION]
  ), 'verified without citation in truncated diff', [/AC1/, /no file visible/]);

  // Verified with no file citation in a complete (non-truncated) diff counts.
  const noPathFull = mergeProv(
    provenanceParts(
      [verdictEntry('AC1', 'verified', 'AC1 looks done'), verdictEntry('AC2', 'verified', appEvidence('AC2'))],
      visiblePart(suppIds, tailEvidence)
    ),
    [APP_SECTION, TAIL_SECTION]
  );
  assert.equal(noPathFull.valid, true, 'verified without a file citation counts when the part diff is complete');

  // Verified against an empty visible diff counts for nothing.
  expectReject(mergeProv(
    provenanceParts(visiblePart(primaryIds, appEvidence), visiblePart(suppIds, tailEvidence)),
    ['', TAIL_SECTION]
  ), 'verified against empty visible diff', [/AC1/, /no hunks|empty/]);

  // Verified citing a line outside the visible hunks of a truncated diff.
  expectReject(mergeProv(
    provenanceParts(
      [verdictEntry('AC1', 'verified', 'app.cjs:999 evidence beyond the visible hunks'), verdictEntry('AC2', 'verified', appEvidence('AC2'))],
      visiblePart(suppIds, tailEvidence)
    ),
    [TRUNCATED_APP_DIFF, TAIL_SECTION]
  ), 'verified citing a line beyond the visible hunks', [/AC1/, /line outside/]);

  // Failed solely because the hunks were beyond truncation (marker-truncated
  // visible diff, evidence cites the invisible file): must not silently count.
  expectReject(mergeProv(
    provenanceParts(
      visiblePart(primaryIds, appEvidence),
      [...visiblePart(['AC3', 'AC4', 'AC5'], appEvidence), verdictEntry('AC6', 'failed', 'tail.cjs does not implement AC6')]
    ),
    [APP_SECTION, TRUNCATED_APP_DIFF]
  ), 'failed beyond truncation in a truncated visible diff', [/AC6/, /beyond truncation/]);

  // Same shape without a marker: the cited file section starts beyond the
  // 120000-byte cap in the uncapped source supplied to the merge.
  const beyondCapUncapped = APP_SECTION + sectionDiff('filler.cjs', 'x'.repeat(125000)) + TAIL_SECTION;
  expectReject(mergeProv(
    provenanceParts(
      visiblePart(primaryIds, appEvidence),
      [...visiblePart(['AC3', 'AC4', 'AC5'], appEvidence), verdictEntry('AC6', 'failed', 'tail.cjs does not implement AC6')]
    ),
    [APP_SECTION, APP_SECTION],
    beyondCapUncapped
  ), 'failed on a file beyond the cap in the uncapped source', [/AC6/, /beyond truncation/]);

  // Failed with no file citation still counts (fail-closed direction).
  const failedNoPath = mergeProv(
    provenanceParts(
      visiblePart(primaryIds, appEvidence),
      [...visiblePart(['AC3', 'AC4', 'AC5'], tailEvidence), verdictEntry('AC6', 'failed', 'AC6 behaviour is not present in the subset diff')]
    ),
    [TRUNCATED_APP_DIFF, TAIL_SECTION]
  );
  assert.equal(failedNoPath.valid, true, 'failed verdict without a file citation still counts');
  assert.equal(failedNoPath.data.score, 8, 'failed no-citation merge derives exactly 8');
  assert.equal(failedNoPath.data.verdicts.find(v => v.id === 'AC6').verdict, 'failed', 'the failed verdict is preserved');

  // Failed citing a file absent from a complete subset diff counts (the
  // behaviour is genuinely missing from what that judge was supplied).
  const failedAbsent = mergeProv(
    provenanceParts(
      visiblePart(primaryIds, appEvidence),
      [...visiblePart(['AC3', 'AC4', 'AC5'], tailEvidence), verdictEntry('AC6', 'failed', 'missing.cjs does not implement AC6')]
    ),
    [TRUNCATED_APP_DIFF, TAIL_SECTION],
    APP_SECTION + TAIL_SECTION
  );
  assert.equal(failedAbsent.valid, true, 'failed verdict citing an absent file in a complete subset diff still counts');
  assert.equal(failedAbsent.data.score, 8, 'failed absent-file merge derives exactly 8');

  // A truncation marker in the text wins over an explicit truncated:false.
  expectReject(mergeProv(
    provenanceParts(
      [verdictEntry('AC1', 'verified', 'AC1 looks done'), verdictEntry('AC2', 'verified', appEvidence('AC2'))],
      visiblePart(suppIds, tailEvidence)
    ),
    [{ text: TRUNCATED_APP_DIFF, truncated: false }, TAIL_SECTION]
  ), 'truncation marker overrides truncated:false', [/AC1/, /no file visible/]);

  // criterionIds attestation: a part counts only for criteria it was supplied.
  expectReject(mergeProv(
    provenanceParts(visiblePart(primaryIds, appEvidence), visiblePart(suppIds, tailEvidence)),
    [{ text: TRUNCATED_APP_DIFF, criterionIds: ['AC1'] }, { text: TAIL_SECTION, criterionIds: suppIds }]
  ), 'part judges a criterion it was not supplied', [/AC2/, /criterionIds/]);

  expectReject(mergeProv(
    provenanceParts(
      visiblePart(['AC1', 'AC2', 'AC6'], (id) => id === 'AC6' ? tailEvidence(id) : appEvidence(id)),
      visiblePart(['AC3', 'AC4', 'AC5'], tailEvidence)
    ),
    [
      { text: APP_SECTION + TAIL_SECTION, criterionIds: ['AC1', 'AC2', 'AC6'] },
      { text: TAIL_SECTION, criterionIds: ['AC3', 'AC4', 'AC5', 'AC6'] }
    ]
  ), 'supplied criterion missing from the part that was supplied it', [/AC6/, /supplied/]);

  // Malformed provenance shapes fail closed.
  expectReject(mergeProv(
    provenanceParts(visiblePart(primaryIds, appEvidence), visiblePart(suppIds, tailEvidence)),
    [TRUNCATED_APP_DIFF]
  ), 'visibleDiffs length mismatch', [/visibleDiffs/]);

  expectReject(mergeProv(
    provenanceParts(visiblePart(primaryIds, appEvidence), visiblePart(suppIds, tailEvidence)),
    [{}, TAIL_SECTION]
  ), 'visibleDiffs entry without diff text', [/visibleDiffs\[0\]/]);

  // Legacy id-only merge (no visibleDiffs) is unchanged.
  const legacy = scoreEvaluator.mergeSplitVerdicts(
    provenanceParts(visiblePart(primaryIds, appEvidence), visiblePart(suppIds, tailEvidence)),
    { acs: ACS }
  );
  assert.equal(legacy.valid, true, 'legacy merge without visibleDiffs remains valid');
  assert.equal(legacy.data.score, 10, 'legacy merge still derives exactly 10');
});

test('CR-002 round 2 regression: merge CLI removes a stale --out on every failure shape and enforces --diffs provenance', () => {
  const scriptPath = path.resolve(__dirname, '../skills/sdw-run/scripts/score_evaluator.cjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-split-stale-out-'));
  try {
    const specPath = path.join(root, 'split-judge-spec.md');
    fs.writeFileSync(specPath, SPEC_BODY);
    const partA = path.join(root, 'a.verdict.json');
    const partB = path.join(root, 'b.verdict.json');
    fs.writeFileSync(partA, JSON.stringify({ verdicts: ['AC1', 'AC2'].map(id => verdictEntry(id, 'verified', `app.cjs:1 ${id}`)) }));
    fs.writeFileSync(partB, JSON.stringify({ verdicts: ['AC3', 'AC4', 'AC5', 'AC6'].map(id => verdictEntry(id, 'verified', `tail.cjs:10 ${id}`)) }));
    const primaryDiff = path.join(root, 'primary.diff.txt');
    fs.writeFileSync(primaryDiff, TRUNCATED_APP_DIFF);
    const suppDiff = path.join(root, 'supp.diff.txt');
    fs.writeFileSync(suppDiff, TAIL_SECTION);
    const uncappedPath = path.join(root, 'uncapped.diff.txt');
    fs.writeFileSync(uncappedPath, APP_SECTION + TAIL_SECTION);
    const outPath = path.join(root, 'merged-verdict.json');
    const staleOut = () => fs.writeFileSync(outPath, '{"score":10,"stale":true}\n');
    const mergeWith = (partsArg, diffsArg) => spawnSync(process.execPath,
      [scriptPath, 'merge', '--spec', specPath, '--parts', partsArg,
        ...(diffsArg ? ['--diffs', diffsArg, '--uncapped-diff', uncappedPath] : []),
        '--out', outPath],
      { encoding: 'utf8' });

    const ok = mergeWith(`${partA},${partB}`, `${primaryDiff},${suppDiff}`);
    assert.equal(ok.status, 0, `provenance merge CLI exits 0 (stderr: ${ok.stderr || ''})`);
    assert.equal(JSON.parse(fs.readFileSync(outPath, 'utf8')).score, 10, 'provenance CLI merge derives exactly 10');

    // Rejected merge (supplementary diff wrongly carved from the capped
    // head, so AC6 cites a file its judge never saw): stale out removed.
    staleOut();
    const wrongCarve = mergeWith(`${partA},${partB}`, `${primaryDiff},${primaryDiff}`);
    assert.equal(wrongCarve.status, 1, `provenance rejection exits 1 (stderr: ${wrongCarve.stderr || ''})`);
    assert.ok(/AC6/.test(wrongCarve.stderr || '') && /visible diff/.test(wrongCarve.stderr || ''),
      `rejection names the provenance failure (got: ${wrongCarve.stderr || ''})`);
    assert.ok(!fs.existsSync(outPath), 'stale merged verdict does not survive a provenance-rejected merge');

    // Rejected merge (overlap): stale out removed.
    const overlapPath = path.join(root, 'overlap.verdict.json');
    fs.writeFileSync(overlapPath, JSON.stringify({ verdicts: [verdictEntry('AC1')] }));
    staleOut();
    const overlap = mergeWith(`${partA},${overlapPath}`, null);
    assert.equal(overlap.status, 1, `overlapping merge exits 1 (stderr: ${overlap.stderr || ''})`);
    assert.ok(!fs.existsSync(outPath), 'stale merged verdict does not survive an overlap-rejected merge');

    // Malformed JSON input (exit 2): stale out removed.
    const badJsonPath = path.join(root, 'bad.verdict.json');
    fs.writeFileSync(badJsonPath, '{not json');
    staleOut();
    const badJson = mergeWith(`${partA},${badJsonPath}`, null);
    assert.equal(badJson.status, 2, `malformed JSON exits 2 (stderr: ${badJson.stderr || ''})`);
    assert.ok(!fs.existsSync(outPath), 'stale merged verdict does not survive a malformed-input failure');

    // Usage error after --out was supplied: stale out removed.
    staleOut();
    const usage = spawnSync(process.execPath,
      [scriptPath, 'merge', '--spec', specPath, '--parts', `${partA},${partB}`, '--out', outPath, '--bogus', 'x'],
      { encoding: 'utf8' });
    assert.equal(usage.status, 2, `unknown argument exits 2 (stderr: ${usage.stderr || ''})`);
    assert.ok(!fs.existsSync(outPath), 'stale merged verdict does not survive a usage failure');

    // --diffs count mismatch (exit 2): stale out removed.
    staleOut();
    const mismatch = spawnSync(process.execPath,
      [scriptPath, 'merge', '--spec', specPath, '--parts', `${partA},${partB}`, '--diffs', primaryDiff, '--out', outPath],
      { encoding: 'utf8' });
    assert.equal(mismatch.status, 2, `--diffs count mismatch exits 2 (stderr: ${mismatch.stderr || ''})`);
    assert.ok(!fs.existsSync(outPath), 'stale merged verdict does not survive a --diffs mismatch');

    // Unreadable diff input (exit 2): stale out removed.
    staleOut();
    const unreadable = mergeWith(`${partA},${partB}`, `${primaryDiff},${path.join(root, 'missing.diff.txt')}`);
    assert.equal(unreadable.status, 2, `unreadable diff input exits 2 (stderr: ${unreadable.stderr || ''})`);
    assert.ok(!fs.existsSync(outPath), 'stale merged verdict does not survive an unreadable-diff failure');

    // --out aliasing an input path: a usage failure before the inputs are
    // read preserves the input file, while a rejected merge after the
    // inputs were read removes the aliased path like any stale output.
    const partABefore = fs.readFileSync(partA, 'utf8');
    const aliasUsage = spawnSync(process.execPath,
      [scriptPath, 'merge', '--spec', specPath, '--parts', `${partA},${partB}`, '--out', partA, '--bogus', 'x'],
      { encoding: 'utf8' });
    assert.equal(aliasUsage.status, 2, `aliased --out usage failure exits 2 (stderr: ${aliasUsage.stderr || ''})`);
    assert.equal(fs.readFileSync(partA, 'utf8'), partABefore, 'input aliased as --out survives a failure before inputs are read');

    const aliasRejected = mergeWith(`${partA},${overlapPath}`, null);
    // mergeWith writes to outPath, so drive the aliased path explicitly:
    assert.equal(aliasRejected.status, 1, `aliased sanity merge exits 1 (stderr: ${aliasRejected.stderr || ''})`);
    const aliasReject = spawnSync(process.execPath,
      [scriptPath, 'merge', '--spec', specPath, '--parts', `${partA},${overlapPath}`, '--out', partA],
      { encoding: 'utf8' });
    assert.equal(aliasReject.status, 1, `aliased --out rejected merge exits 1 (stderr: ${aliasReject.stderr || ''})`);
    assert.ok(!fs.existsSync(partA), 'input aliased as --out is removed once inputs were read and the merge is rejected');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('CR-001 round 2 regression: collectDiff caps while collectUncappedDiff returns the full diff from the same source', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-uncapped-collect-'));
  try {
    execSync('git init -q', { cwd: root, stdio: 'ignore' });
    execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
    execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
    fs.writeFileSync(path.join(root, 'app.cjs'), '// baseline\n');
    execSync('git add app.cjs', { cwd: root, stdio: 'ignore' });
    execSync('git commit -qm baseline', { cwd: root, stdio: 'ignore' });
    const base = execSync('git rev-parse HEAD', { cwd: root, encoding: 'utf8' }).trim();
    fs.appendFileSync(path.join(root, 'app.cjs'), 'x'.repeat(130000) + '\n+tail beyond the cap\n');

    const capped = scoreEvaluator.collectDiff(root, base);
    assert.equal(capped.truncated, true, 'collectDiff still flags truncation');
    assert.ok(capped.bytes > scoreEvaluator.DIFF_BYTE_LIMIT, 'collectDiff records the over-cap byte count');
    assert.ok(Buffer.byteLength(capped.text, 'utf8') <= scoreEvaluator.DIFF_BYTE_LIMIT + 100, 'collectDiff text stays at the cap plus the marker');
    assert.ok(!capped.text.includes('tail beyond the cap'), 'capped text does not contain the beyond-cap tail');

    const uncapped = scoreEvaluator.collectUncappedDiff(root, base);
    assert.equal(uncapped.truncated, false, 'collectUncappedDiff never flags truncation');
    assert.ok(uncapped.text.includes('tail beyond the cap'), 'uncapped text contains the beyond-cap tail from the same git diff source');
    assert.equal(uncapped.bytes, Buffer.byteLength(uncapped.text, 'utf8'), 'uncapped byte count matches the full text');
    assert.ok(uncapped.bytes > scoreEvaluator.DIFF_BYTE_LIMIT, 'uncapped byte count exceeds the cap');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('CR-001 round 2 regression: sdw_run Step 5 emits the uncapped diff artifact beside the capped judge diff', () => {
  const previousEnv = process.env.SDW_JUDGE_COMMAND;
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-split-uncapped-emit-'));
  try {
    const specsDir = path.join(root, '.sdw', 'specs');
    fs.mkdirSync(specsDir, { recursive: true });
    fs.writeFileSync(path.join(specsDir, 'split-judge-spec.md'), SPEC_BODY);
    execSync('git init -q', { cwd: root, stdio: 'ignore' });
    execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
    execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
    fs.writeFileSync(path.join(root, 'app.cjs'), '// baseline\n');
    execSync('git add .sdw app.cjs', { cwd: root, stdio: 'ignore' });
    execSync('git commit -qm "baseline"', { cwd: root, stdio: 'ignore' });

    const implScript = [
      "const fs = require('fs');",
      "fs.appendFileSync('app.cjs', 'x'.repeat(150000) + '\\n+AC6 tail beyond truncation\\n');",
      'fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({',
      "  taskId: process.env.SDW_TASK_ID,",
      "  status: 'success',",
      `  acIds: ${JSON.stringify(AC_IDS)},`,
      "  filesChanged: ['app.cjs'],",
      "  tests: [],",
      "  summary: 'large diff implementation'",
      '}));'
    ].join(' ');

    clearJudgeEnv();
    const exitCode = sdwRun.cmdRun({
      root,
      specPath: '.sdw/specs/split-judge-spec.md',
      skipReview: true,
      skipPr: true,
      implementation: {
        mode: 'command',
        segregateTests: false,
        command: `node -e "${implScript.replace(/"/g, '\\"')}"`
      }
    });
    assert.equal(exitCode, 5, 'Step 5 pauses awaiting judgment on the truncated diff');

    const state = stateManager.findLatestRunState(root);
    assert.equal(state.steps[5].output.judge.diffTruncated, true, 'judge metadata flags the truncated diff');
    const uncappedRel = state.steps[5].output.judgeUncappedDiffPath;
    assert.ok(typeof uncappedRel === 'string' && uncappedRel.endsWith('step-5-judge-uncapped.diff.txt'),
      `Step 5 output records the uncapped diff path (got: ${uncappedRel})`);
    const runDir = path.dirname(path.resolve(root, state.steps[5].output.judgePromptPath));
    const uncappedText = fs.readFileSync(path.resolve(root, uncappedRel), 'utf8');
    assert.ok(Buffer.byteLength(uncappedText, 'utf8') > scoreEvaluator.DIFF_BYTE_LIMIT, 'emitted uncapped diff exceeds the cap');
    assert.ok(uncappedText.includes('AC6 tail beyond truncation'), 'emitted uncapped diff contains the beyond-cap tail');

    const cappedText = fs.readFileSync(path.join(runDir, 'step-5-judge.diff.txt'), 'utf8');
    assert.ok(Buffer.byteLength(cappedText, 'utf8') <= scoreEvaluator.DIFF_BYTE_LIMIT + 100, 'capped judge diff stays at the cap plus the marker');
    assert.ok(!cappedText.includes('AC6 tail beyond truncation'), 'capped judge diff does not contain the beyond-cap tail');

    const prompt = fs.readFileSync(path.resolve(root, state.steps[5].output.judgePromptPath), 'utf8');
    assertMatch(prompt, /step-5-judge-uncapped\.diff\.txt/, 'emitted judge prompt names the uncapped artifact');
    assertMatch(prompt, /never from the capped judge diff/, 'emitted judge prompt forbids carving from the capped diff');

    const merged = scoreEvaluator.mergeSplitVerdicts([
      { verdicts: [verdictEntry('AC1'), verdictEntry('AC2')], notes: 'primary judge on the visible head' },
      { verdicts: AC_IDS.slice(2).map(id => verdictEntry(id)), notes: 'supplementary judge on the subset diff' }
    ], { acs: ACS });
    assert.equal(merged.valid, true, `subset verdicts merge (errors: ${(merged.errors || []).join('; ')})`);
    const verdictRel = 'merged-split-verdict.json';
    fs.writeFileSync(path.join(root, verdictRel), JSON.stringify(merged.data, null, 2));
    const submitExit = sdwRun.cmdScoreSubmit({ root, runId: state.runId, verdictPath: verdictRel });
    assert.equal(submitExit, 0, 'score submit accepts the merged split verdict');
    const submitted = stateManager.loadRunState(root, state.runId);
    assert.ok(typeof submitted.steps[5].output.judgeUncappedDiffPath === 'string'
      && submitted.steps[5].output.judgeUncappedDiffPath.endsWith('step-5-judge-uncapped.diff.txt'),
      'submitted Step 5 output carries the uncapped diff path through');
  } finally {
    if (previousEnv !== undefined) process.env.SDW_JUDGE_COMMAND = previousEnv;
    else clearJudgeEnv();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Round 3 regression coverage (CR-001 / CR-002 / CR-003 same-class sweep):
// primary-verdict disjointness (sliced full-coverage primary and re-emitted
// head-subset primary), supplementary prompt qualitative instructions, and
// stale judgeUncappedDiffPath across score iterations.
// ---------------------------------------------------------------------------

const { JUDGE_STUB: ROUND3_JUDGE_STUB } = require('./fixtures/judge_env.cjs');

test('CR-001 round 3 regression: protocol pins primary disjointness, the slice anchor, and the stale-uncapped rule', () => {
  const protocolPath = path.resolve(__dirname, '../skills/sdw-run/references/orchestrator_protocol.md');
  const protocol = fs.readFileSync(protocolPath, 'utf8');
  // Spec 00127 candidate A: the split-judge protocol moved to
  // references/split_judge_protocol.md behind a stub in this section;
  // pin the combined Step 5 text (stub plus referenced protocol).
  const step5 = protocol.slice(protocol.indexOf('LLM-Judge Conformance Scoring (Step 5'),
    protocol.indexOf('Delivery Commit Guard')) + '\n' +
    fs.readFileSync(path.resolve(__dirname, '../skills/sdw-run/references/split_judge_protocol.md'), 'utf8');
  assertMatch(step5, /full-coverage primary verdict is never merged as-is beside a supplementary part/,
    'protocol states the full-coverage primary verdict is never merged as-is');
  assertMatch(step5, /score_evaluator\.cjs slice --in <step-5-judge\.verdict\.json>/, 'protocol anchors the deterministic slice CLI');
  assertMatch(step5, /sliceVerdictToIds\(verdict, ids\)/, 'protocol anchors the exported slice helper');
  assertMatch(step5, /step-5-judge-subset-primary\.verdict\.json/, 'protocol names the sliced/re-emitted primary part file');
  assertMatch(step5, /--label primary --ids <visible ids> --files <visible files>/, 'protocol documents re-emitting the head subset as its own labelled part');
  assertMatch(step5, /slicing only drops entries and never edits a verdict value/, 'protocol states slicing never edits verdict values');
  assertMatch(step5, /partial overlap between supplementary subsets/, 'protocol states supplementary-versus-supplementary overlap is still rejected');
  assertMatch(step5, /supplementary-first is valid/, 'protocol states supplementary-first part ordering is valid with aligned --diffs');
  assertMatch(step5, /deletes any stale `step-5-judge-uncapped\.diff\.txt`/, 'protocol states a non-truncated iteration deletes the stale uncapped artifact');
  assertMatch(step5, /records no `judgeUncappedDiffPath`/, 'protocol states a non-truncated iteration records no uncapped path');
  assertMatch(step5, /Qualitative evaluation instructions \(sdw-rules harness\)/, 'protocol requires the qualitative instructions in the supplementary prompt');
});

test('CR-001 round 3 regression: full-coverage primary plus AC-tail supplementary merges through the slice and merge CLIs', () => {
  const scriptPath = path.resolve(__dirname, '../skills/sdw-run/scripts/score_evaluator.cjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-split-primary-slice-'));
  try {
    const specPath = path.join(root, 'split-judge-spec.md');
    fs.writeFileSync(specPath, SPEC_BODY);
    // The shape Step 5 actually emits: the primary judge covers every
    // criterion and fails the truncated tail from the visible diff alone.
    const primaryFull = {
      score: 7,
      notes: 'primary judge: full coverage on the truncated diff',
      qualitativeFindings: { quality: 'sound head' },
      verdicts: [
        ...['AC1', 'AC2', 'AC3', 'AC4'].map(id => verdictEntry(id, 'verified', `app.cjs:1 evidence for ${id}`)),
        verdictEntry('AC5', 'failed', 'AC5 behaviour is not visible in the truncated diff'),
        verdictEntry('AC6', 'failed', 'AC6 behaviour is not visible in the truncated diff')
      ]
    };
    const suppTail = {
      score: 10,
      notes: 'supplementary judge: AC tail subset',
      qualitativeFindings: { performance: 'fast tail' },
      verdicts: ['AC5', 'AC6'].map(id => verdictEntry(id, 'verified', `tail.cjs:10 evidence for ${id}`))
    };
    const primaryPath = path.join(root, 'step-5-judge.verdict.json');
    const suppPath = path.join(root, 'step-5-judge-subset-supp-tail.verdict.json');
    fs.writeFileSync(primaryPath, JSON.stringify(primaryFull, null, 2));
    fs.writeFileSync(suppPath, JSON.stringify(suppTail, null, 2));
    const primaryDiff = path.join(root, 'primary.diff.txt');
    fs.writeFileSync(primaryDiff, TRUNCATED_APP_DIFF);
    const tailDiff = path.join(root, 'tail.diff.txt');
    fs.writeFileSync(tailDiff, TAIL_SECTION);
    const uncappedPath = path.join(root, 'step-5-judge-uncapped.diff.txt');
    fs.writeFileSync(uncappedPath, APP_SECTION + TAIL_SECTION);
    const outPath = path.join(root, 'merged-verdict.json');
    const runMerge = (parts, diffs) => spawnSync(process.execPath,
      [scriptPath, 'merge', '--spec', specPath, '--parts', parts, '--diffs', diffs, '--uncapped-diff', uncappedPath, '--out', outPath],
      { encoding: 'utf8' });

    // Unsliced: the full-coverage primary beside the supplementary tail is
    // rejected and removes a stale merged verdict.
    fs.writeFileSync(outPath, '{"score":10,"stale":true}\n');
    const unsliced = runMerge(`${primaryPath},${suppPath}`, `${primaryDiff},${tailDiff}`);
    assert.equal(unsliced.status, 1, `unsliced full-coverage primary merge exits 1 (stderr: ${unsliced.stderr || ''})`);
    assert.ok(/AC5/.test(unsliced.stderr || '') && /(more than once|duplicate)/i.test(unsliced.stderr || ''),
      `unsliced rejection names the duplicated tail criterion (got: ${unsliced.stderr || ''})`);
    assert.ok(!fs.existsSync(outPath), 'stale merged verdict does not survive the unsliced rejection');

    // Programmatic slice: entries drop, values never edit, source untouched.
    const slicedProgrammatic = scoreEvaluator.sliceVerdictToIds(primaryFull, ['AC1', 'AC2', 'AC3', 'AC4']);
    assert.equal(slicedProgrammatic.valid, true, `sliceVerdictToIds succeeds (errors: ${(slicedProgrammatic.errors || []).join('; ')})`);
    assert.deepEqual(slicedProgrammatic.data.verdicts, primaryFull.verdicts.slice(0, 4),
      'sliced entries are the untouched head entries in source order');
    assert.equal(primaryFull.verdicts.length, 6, 'slicing does not mutate the source verdict');
    assert.equal(slicedProgrammatic.data.notes, primaryFull.notes, 'sliced notes carry through unchanged');
    assert.deepEqual(slicedProgrammatic.data.qualitativeFindings, { quality: 'sound head' }, 'sliced findings carry through unchanged');
    for (const [label2, ids] of [['absent id', ['AC1', 'AC99']], ['duplicate id', ['AC1', 'AC1']], ['empty ids', []]]) {
      const badSlice = scoreEvaluator.sliceVerdictToIds(primaryFull, ids);
      assert.equal(badSlice.valid, false, `${label2}: programmatic slice rejected`);
      assert.equal(badSlice.data, null, `${label2}: exact fallback data is null`);
    }

    // Documented slice CLI, then the merge CLI over the sliced primary.
    const slicedPath = path.join(root, 'step-5-judge-subset-primary.verdict.json');
    const sliceRun = spawnSync(process.execPath,
      [scriptPath, 'slice', '--in', primaryPath, '--ids', 'AC1,AC2,AC3,AC4', '--out', slicedPath],
      { encoding: 'utf8' });
    assert.equal(sliceRun.status, 0, `slice CLI exits 0 (stderr: ${sliceRun.stderr || ''})`);
    const slicedFile = JSON.parse(fs.readFileSync(slicedPath, 'utf8'));
    assert.deepEqual(slicedFile.verdicts.map(v => v.id), ['AC1', 'AC2', 'AC3', 'AC4'], 'slice CLI file keeps only the head ids');

    // Slice CLI failure shapes remove a stale sliced output.
    fs.writeFileSync(slicedPath, '{"stale":true}\n');
    const sliceBad = spawnSync(process.execPath,
      [scriptPath, 'slice', '--in', primaryPath, '--ids', 'AC1,AC99', '--out', slicedPath],
      { encoding: 'utf8' });
    assert.equal(sliceBad.status, 1, `slice CLI with an absent id exits 1 (stderr: ${sliceBad.stderr || ''})`);
    assert.ok(!fs.existsSync(slicedPath), 'stale sliced verdict does not survive a rejected re-slice');
    const sliceUnreadable = spawnSync(process.execPath,
      [scriptPath, 'slice', '--in', path.join(root, 'missing.verdict.json'), '--ids', 'AC1', '--out', slicedPath],
      { encoding: 'utf8' });
    assert.equal(sliceUnreadable.status, 2, `slice CLI with unreadable input exits 2 (stderr: ${sliceUnreadable.stderr || ''})`);

    const reSliced = spawnSync(process.execPath,
      [scriptPath, 'slice', '--in', primaryPath, '--ids', 'AC1,AC2,AC3,AC4', '--out', slicedPath],
      { encoding: 'utf8' });
    assert.equal(reSliced.status, 0, 'slice CLI re-slice succeeds after the failures');

    const mergedRun = runMerge(`${slicedPath},${suppPath}`, `${primaryDiff},${tailDiff}`);
    assert.equal(mergedRun.status, 0, `sliced-primary merge CLI exits 0 (stderr: ${mergedRun.stderr || ''})`);
    const mergedData = JSON.parse(fs.readFileSync(outPath, 'utf8'));
    assert.equal(mergedData.score, 10, 'sliced full-coverage primary plus AC-tail supplementary derives exactly 10');
    assert.deepEqual(mergedData.verdicts.map(v => v.id), AC_IDS, 'merged verdicts cover every criterion once in criterion order');
    assert.deepEqual(mergedData.verdicts.find(v => v.id === 'AC5'),
      { id: 'AC5', verdict: 'verified', evidence: 'tail.cjs:10 evidence for AC5' },
      'tail criteria come from the supplementary judge, not the sliced-away primary failures');
    assert.deepEqual(mergedData.qualitativeFindings, { quality: 'sound head', performance: 'fast tail' },
      'findings from the sliced primary and the supplementary tail both carry through');
    assert.equal(scoreEvaluator.validateVerdict(mergedData, { acs: ACS }).valid, true,
      'sliced-primary merged verdict passes the score-submit validation contract');

    // Supplementary-first ordering: same coverage and score, diffs aligned.
    const suppFirst = runMerge(`${suppPath},${slicedPath}`, `${tailDiff},${primaryDiff}`);
    assert.equal(suppFirst.status, 0, `supplementary-first merge CLI exits 0 (stderr: ${suppFirst.stderr || ''})`);
    const suppFirstData = JSON.parse(fs.readFileSync(outPath, 'utf8'));
    assert.equal(suppFirstData.score, 10, 'supplementary-first merge derives the same score');
    assert.deepEqual(suppFirstData.verdicts.map(v => v.id), AC_IDS, 'supplementary-first merged verdicts stay in criterion order');

    // Partial overlap between supplementary parts is still rejected: slicing
    // the primary never cures supplementary-versus-supplementary overlap.
    const overlapSupp = {
      verdicts: ['AC4', 'AC5', 'AC6'].map(id => verdictEntry(id, 'verified', `tail.cjs:10 evidence for ${id}`))
    };
    const overlap = scoreEvaluator.mergeSplitVerdicts([slicedProgrammatic.data, overlapSupp], { acs: ACS });
    assert.equal(overlap.valid, false, 'a supplementary part overlapping the sliced primary ids is rejected');
    assert.equal(overlap.data, null, 'exact fallback on partial overlap: data is null');
    assert.ok((overlap.errors || []).some(e => /AC4/.test(e) && /(more than once|duplicate)/i.test(e)),
      `partial-overlap error names AC4 (got: ${(overlap.errors || []).join('; ')})`);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('CR-001 round 3 regression: re-emitted head-subset primary plus two supplementary parts merges as a three-part split', () => {
  const scriptPath = path.resolve(__dirname, '../skills/sdw-run/scripts/score_evaluator.cjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-split-head-primary-'));
  try {
    const specPath = path.join(root, 'split-judge-spec.md');
    fs.writeFileSync(specPath, SPEC_BODY);
    const uncappedPath = path.join(root, 'step-5-judge-uncapped.diff.txt');
    fs.writeFileSync(uncappedPath, ROUND2_UNCAPPED);
    const outDir = path.join(root, 'run');
    const runSubset = (label2, ids, files) => spawnSync(process.execPath,
      [scriptPath, 'subset', '--spec', specPath, '--uncapped', uncappedPath, '--label', label2, '--ids', ids, '--files', files, '--skills-root', 'custom-skills', '--out-dir', outDir],
      { encoding: 'utf8' });

    const primaryEmit = runSubset('primary', 'AC2,AC1', 'app.cjs');
    assert.equal(primaryEmit.status, 0, `head-subset primary emit exits 0 (stderr: ${primaryEmit.stderr || ''})`);
    const primaryCriteria = fs.readFileSync(path.join(outDir, 'step-5-judge-subset-primary.criteria.txt'), 'utf8');
    assert.ok(primaryCriteria.includes('- AC1:') && primaryCriteria.includes('- AC2:'), 'head-subset criteria carry only the visible ids');
    assert.ok(!primaryCriteria.includes('- AC3:'), 'head-subset criteria carry no supplementary ids');
    const primaryPrompt = fs.readFileSync(path.join(outDir, 'step-5-judge-subset-primary.prompt.md'), 'utf8');
    assertMatch(primaryPrompt, /primary \(head\) subset/, 'head-subset prompt names the primary subset role');
    assertMatch(primaryPrompt, /## Qualitative evaluation instructions \(sdw-rules harness\)/, 'head-subset prompt carries the qualitative instructions');
    assert.ok(primaryPrompt.includes('`custom-skills/sdw-rules/SKILL.md`'), 'subset CLI --skills-root reaches the emitted prompt');
    assert.equal(runSubset('supp-a', 'AC3,AC4', 'tail.cjs').status, 0, 'supp-a subset emit exits 0');
    assert.equal(runSubset('supp-b', 'AC5,AC6', 'other.cjs').status, 0, 'supp-b subset emit exits 0');

    const writePart = (label2, ids, evidence) => {
      const p = path.join(outDir, `step-5-judge-subset-${label2}.verdict.json`);
      fs.writeFileSync(p, JSON.stringify({ verdicts: ids.map(id => verdictEntry(id, 'verified', evidence(id))) }));
      return p;
    };
    const parts = [
      writePart('primary', ['AC1', 'AC2'], id => `app.cjs:1 evidence for ${id}`),
      writePart('supp-a', ['AC3', 'AC4'], id => `tail.cjs:10 evidence for ${id}`),
      writePart('supp-b', ['AC5', 'AC6'], id => `other.cjs:1 evidence for ${id}`)
    ];
    const diffs = ['primary', 'supp-a', 'supp-b'].map(l => path.join(outDir, `step-5-judge-subset-${l}.diff.txt`));
    const outPath = path.join(root, 'merged-verdict.json');
    const mergedRun = spawnSync(process.execPath,
      [scriptPath, 'merge', '--spec', specPath, '--parts', parts.join(','), '--diffs', diffs.join(','), '--uncapped-diff', uncappedPath, '--out', outPath],
      { encoding: 'utf8' });
    assert.equal(mergedRun.status, 0, `three-part head-subset merge exits 0 (stderr: ${mergedRun.stderr || ''})`);
    const mergedData = JSON.parse(fs.readFileSync(outPath, 'utf8'));
    assert.equal(mergedData.score, 10, 'three-part split derives exactly 10');
    assert.deepEqual(mergedData.verdicts.map(v => v.id), AC_IDS, 'three-part merged verdicts cover every criterion once');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('CR-003 round 3 regression: supplementary prompt carries the qualitative evaluation instructions and wires skillsRoot', () => {
  const subsetAcs = ACS.slice(2, 4); // AC3, AC4 only
  const bundle = scoreEvaluator.buildSupplementaryJudgePrompt({
    slug: 'split-judge-spec',
    label: 'supp-a',
    acs: subsetAcs,
    diff: { text: APP_SECTION, files: ['app.cjs'], bytes: Buffer.byteLength(APP_SECTION), truncated: false },
    criticity: 'strict',
    skillsRoot: 'custom-skills'
  });
  assertMatch(bundle.prompt, /## Qualitative evaluation instructions \(sdw-rules harness\)/, 'supplementary prompt carries the qualitative instructions section');
  assert.ok(bundle.prompt.includes('`custom-skills/sdw-rules/SKILL.md`'), 'supplementary prompt cites sdw-rules under the supplied skillsRoot');
  assert.ok(bundle.prompt.includes('`custom-skills/sdw-rules/references/anti_patterns.md`'), 'supplementary prompt cites the anti-patterns reference under the supplied skillsRoot');
  assertMatch(bundle.prompt, /Code quality, correctness, and implementation soundness/, 'supplementary prompt lists the quality dimension');
  assertMatch(bundle.prompt, /Best practices, idioms, and design consistency/, 'supplementary prompt lists the best-practices dimension');
  assertMatch(bundle.prompt, /Performance efficiency/, 'supplementary prompt lists the performance dimension');
  assertMatch(bundle.prompt, /Redundancy, duplicated logic/, 'supplementary prompt lists the redundancy dimension');
  assertMatch(bundle.prompt, /Simplicity and anti-overengineering \(enforce YAGNI/, 'supplementary prompt lists the simplicity/YAGNI dimension');
  assertMatch(bundle.prompt, /File organization and modular structure/, 'supplementary prompt lists the file-organization dimension');
  assertMatch(bundle.prompt, /for this subset only/, 'supplementary prompt scopes the qualitative assessment to the subset');

  const defaulted = scoreEvaluator.buildSupplementaryJudgePrompt({
    slug: 'split-judge-spec',
    label: 'supp-a',
    acs: subsetAcs,
    diff: { text: APP_SECTION, files: ['app.cjs'] },
    criticity: 'strict'
  });
  assert.ok(defaulted.prompt.includes('`skills/sdw-rules/SKILL.md`'), 'supplementary prompt falls back to the default skills root');

  const built = scoreEvaluator.buildSplitSubsetArtifacts({
    slug: 'split-judge-spec',
    label: 'supp-a',
    acs: ACS,
    criterionIds: ['AC3'],
    uncappedDiffText: ROUND2_UNCAPPED,
    files: ['app.cjs'],
    criticity: 'strict',
    skillsRoot: 'custom-skills'
  });
  assert.equal(built.valid, true, `subset artifacts build with a skillsRoot (errors: ${(built.errors || []).join('; ')})`);
  assert.ok(built.data.prompt.includes('`custom-skills/sdw-rules/SKILL.md`'),
    'buildSplitSubsetArtifacts forwards skillsRoot into the emitted prompt (no dead option)');
  assertMatch(built.data.prompt, /## Qualitative evaluation instructions \(sdw-rules harness\)/, 'emitted subset prompt carries the qualitative instructions');
});

test('CR-002 round 3 regression: stale uncapped artifact is neither kept nor advertised across score iterations', () => {
  const previousEnv = process.env.SDW_JUDGE_COMMAND;
  const commandJudge = { judgeCommand: `node "${ROUND3_JUDGE_STUB}" {promptFile} {verdictFile} all` };
  const setupRepo = () => {
    const repoRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-split-stale-uncapped-'));
    const specsDir = path.join(repoRoot, '.sdw', 'specs');
    fs.mkdirSync(specsDir, { recursive: true });
    fs.writeFileSync(path.join(specsDir, 'split-judge-spec.md'), SPEC_BODY);
    execSync('git init -q', { cwd: repoRoot, stdio: 'ignore' });
    execSync('git config user.email "test@example.com"', { cwd: repoRoot, stdio: 'ignore' });
    execSync('git config user.name "SDW Test"', { cwd: repoRoot, stdio: 'ignore' });
    fs.writeFileSync(path.join(repoRoot, 'app.cjs'), '// baseline\n');
    execSync('git add .sdw app.cjs', { cwd: repoRoot, stdio: 'ignore' });
    execSync('git commit -qm "baseline"', { cwd: repoRoot, stdio: 'ignore' });
    return repoRoot;
  };
  const implCommand = (appendCode) => {
    const script = [
      "const fs = require('fs');",
      `fs.appendFileSync('app.cjs', ${appendCode});`,
      'fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({',
      "  taskId: process.env.SDW_TASK_ID,",
      "  status: 'success',",
      `  acIds: ${JSON.stringify(AC_IDS)},`,
      "  filesChanged: ['app.cjs'],",
      '  tests: [],',
      "  summary: 'round 3 stale uncapped fixture'",
      '}));'
    ].join(' ');
    return `node -e "${script.replace(/"/g, '\\"')}"`;
  };
  const runPaused = (repoRoot, appendCode) => {
    clearJudgeEnv();
    const exitCode = sdwRun.cmdRun({
      root: repoRoot,
      specPath: '.sdw/specs/split-judge-spec.md',
      skipReview: true,
      skipPr: true,
      implementation: { mode: 'command', segregateTests: false, command: implCommand(appendCode) }
    });
    assert.equal(exitCode, 5, 'first iteration pauses awaiting judgment');
    return stateManager.findLatestRunState(repoRoot);
  };
  const uncappedAbsIn = (repoRoot, state) => path.join(
    path.dirname(path.resolve(repoRoot, state.steps[5].output.judgePromptPath)),
    'step-5-judge-uncapped.diff.txt');

  // Truncated iteration, then a non-truncated iteration in command mode:
  // the scored output must not advertise the earlier iteration's artifact,
  // and the stale file itself must be gone.
  const rootA = setupRepo();
  try {
    const stateA1 = runPaused(rootA, `'x'.repeat(150000) + '\\n+AC6 tail beyond truncation\\n'`);
    assert.equal(stateA1.steps[5].output.judge.diffTruncated, true, 'iteration 1 diff is truncated');
    assert.ok(typeof stateA1.steps[5].output.judgeUncappedDiffPath === 'string'
      && stateA1.steps[5].output.judgeUncappedDiffPath.endsWith('step-5-judge-uncapped.diff.txt'),
      'iteration 1 records its fresh uncapped artifact');
    const uncappedAbsA = uncappedAbsIn(rootA, stateA1);
    assert.ok(fs.existsSync(uncappedAbsA), 'iteration 1 uncapped artifact exists on disk');
    assert.ok(fs.readFileSync(uncappedAbsA, 'utf8').includes('AC6 tail beyond truncation'),
      'iteration 1 uncapped artifact contains the beyond-cap tail');

    fs.writeFileSync(path.join(rootA, 'app.cjs'), '// baseline\n+small change\n');
    const exitA2 = sdwRun.cmdRun({
      root: rootA,
      runId: stateA1.runId,
      specPath: '.sdw/specs/split-judge-spec.md',
      step: 5,
      skipReview: true,
      skipPr: true,
      scoring: commandJudge
    });
    assert.equal(exitA2, 0, 'non-truncated command-mode iteration completes');
    const stateA2 = stateManager.loadRunState(rootA, stateA1.runId);
    assert.equal(stateA2.steps[5].output.judge.diffTruncated, false, 'iteration 2 diff is not truncated');
    assert.ok(!('judgeUncappedDiffPath' in stateA2.steps[5].output),
      'iteration 2 scored output does not advertise the stale uncapped path');
    assert.ok(!fs.existsSync(uncappedAbsA), 'stale uncapped artifact from iteration 1 is deleted');
  } finally {
    fs.rmSync(rootA, { recursive: true, force: true });
  }

  // Vice versa: a non-truncated iteration, then a truncated iteration in
  // command mode: the fresh artifact is written and advertised.
  const rootB = setupRepo();
  try {
    const stateB1 = runPaused(rootB, `'+small change\\n'`);
    assert.equal(stateB1.steps[5].output.judge.diffTruncated, false, 'iteration 1 diff is not truncated');
    assert.ok(!('judgeUncappedDiffPath' in stateB1.steps[5].output),
      'non-truncated iteration 1 records no uncapped path');
    const uncappedAbsB = uncappedAbsIn(rootB, stateB1);
    assert.ok(!fs.existsSync(uncappedAbsB), 'non-truncated iteration 1 writes no uncapped artifact');

    fs.appendFileSync(path.join(rootB, 'app.cjs'), 'x'.repeat(150000) + '\n+AC6 tail beyond truncation\n');
    clearJudgeEnv();
    const exitB2 = sdwRun.cmdRun({
      root: rootB,
      runId: stateB1.runId,
      specPath: '.sdw/specs/split-judge-spec.md',
      step: 5,
      skipReview: true,
      skipPr: true,
      scoring: commandJudge
    });
    assert.equal(exitB2, 0, 'truncated command-mode iteration completes');
    const stateB2 = stateManager.loadRunState(rootB, stateB1.runId);
    assert.equal(stateB2.steps[5].output.judge.diffTruncated, true, 'iteration 2 diff is truncated');
    assert.ok(typeof stateB2.steps[5].output.judgeUncappedDiffPath === 'string'
      && stateB2.steps[5].output.judgeUncappedDiffPath.endsWith('step-5-judge-uncapped.diff.txt'),
      'truncated iteration 2 advertises the artifact it just wrote');
    assert.ok(fs.existsSync(uncappedAbsB), 'iteration 2 uncapped artifact exists on disk');
    assert.ok(fs.readFileSync(uncappedAbsB, 'utf8').includes('AC6 tail beyond truncation'),
      'iteration 2 uncapped artifact contains the beyond-cap tail from this capture');
  } finally {
    if (previousEnv !== undefined) process.env.SDW_JUDGE_COMMAND = previousEnv;
    else clearJudgeEnv();
    fs.rmSync(rootB, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Round 4 regression coverage (CR-001 / CR-002 / CR-003 same-class sweep):
// an over-cap subset carve (one oversized file, or many files together) must
// be emitted truncated-flagged with the marker and a visible-files prompt,
// merge provenance must reject citations past the actually visible lines of
// a truncated subset, a rejected subset re-emit must not leave a stale
// verdict behind, and the protocol must name the sliced primary's --diffs
// entry while scoping the capped-diff prohibition to carving.
// ---------------------------------------------------------------------------

function bigSectionDiff(file, lineCount, tailLine) {
  const total = lineCount + 1;
  return `diff --git a/${file} b/${file}\n--- a/${file}\n+++ b/${file}\n@@ -1,1 +1,${total} @@\n`
    + '+aaaa\n'.repeat(lineCount)
    + `+${tailLine}\n`;
}

const BIG_BUNDLE_SECTION = bigSectionDiff('bundle.js', 30000, 'BEYOND-CAP-TAIL bundle.js');

test('CR-001 round 4 regression: oversized single-file subset is emitted truncated-flagged and provenance rejects beyond-visible citations in a three-part split', () => {
  const built = scoreEvaluator.buildSplitSubsetArtifacts({
    slug: 'split-judge-spec',
    label: 'supp-big',
    acs: ACS,
    criterionIds: ['AC3', 'AC4'],
    uncappedDiffText: BIG_BUNDLE_SECTION + TAIL_SECTION,
    files: ['bundle.js'],
    criticity: 'strict'
  });
  assert.equal(built.valid, true, `oversized subset builds (errors: ${(built.errors || []).join('; ')})`);
  const bigBytes = Buffer.byteLength(BIG_BUNDLE_SECTION, 'utf8');
  assert.ok(bigBytes > scoreEvaluator.DIFF_BYTE_LIMIT, 'fixture single-file section exceeds the judge cap');
  assert.equal(built.data.diffTruncated, true, 'oversized subset is flagged truncated in its bundle data');
  assert.equal(built.data.diffBytes, bigBytes, 'bundle records the pre-cap byte count of the carved subset');
  assert.ok(Buffer.byteLength(built.data.diffText, 'utf8') <= scoreEvaluator.DIFF_BYTE_LIMIT + 100,
    'emitted subset diff text stays at the cap plus the truncation marker');
  assert.ok(built.data.diffText.includes('... [diff truncated at 120000 bytes]'),
    'emitted subset diff carries the explicit truncation marker');
  assert.ok(!built.data.diffText.includes('BEYOND-CAP-TAIL'), 'emitted subset diff hides the beyond-cap tail');
  assert.deepEqual(built.data.diffFiles, ['bundle.js'], 'emitted subset diff files name only the visible file');
  assert.ok(built.data.prompt.includes(', TRUNCATED'), 'subset prompt carries the TRUNCATED header flag');
  assert.ok(built.data.prompt.includes(`${bigBytes} byte(s), TRUNCATED`),
    'subset prompt header reports the true pre-cap size with the TRUNCATED flag');
  assert.ok(built.data.prompt.includes('... [diff truncated at 120000 bytes]'),
    'subset prompt inlines the capped diff with its truncation marker');
  assert.ok(!built.data.prompt.includes('BEYOND-CAP-TAIL'),
    'subset prompt never shows hunks past the truncation cut as if visible');
  assertMatch(built.data.prompt, /judge only what is visible and say so in `notes`/,
    'truncated subset prompt requires visible-only judging disclosed in notes');

  const primary = { verdicts: ['AC1', 'AC2'].map(id => verdictEntry(id, 'verified', `app.cjs:1 evidence for ${id}`)) };
  const tailPart = { verdicts: ['AC5', 'AC6'].map(id => verdictEntry(id, 'verified', `tail.cjs:10 evidence for ${id}`)) };
  const visibleDiffs = [APP_SECTION, built.data.diffText, TAIL_SECTION];
  const mergeBig = (ac3Evidence) => scoreEvaluator.mergeSplitVerdicts([
    primary,
    { verdicts: [verdictEntry('AC3', 'verified', ac3Evidence), verdictEntry('AC4', 'verified', 'bundle.js:1 evidence for AC4')] },
    tailPart
  ], { acs: ACS, visibleDiffs });

  // Line 25000 sits inside the hunk header's declared range (30001 lines)
  // but past the lines actually present in the capped text: the judge
  // could not have seen it, so the verified verdict must not count.
  const beyondPresent = mergeBig('bundle.js:25000 evidence past the truncation cut');
  assert.equal(beyondPresent.valid, false, 'three-part split with an oversized part rejects a citation past the visible lines');
  assert.equal(beyondPresent.data, null, 'exact fallback on beyond-visible citation: data is null');
  assert.ok((beyondPresent.errors || []).some(e => /AC3/.test(e) && /line outside/.test(e) && /beyond truncation/.test(e)),
    `rejection names the beyond-visible line (got: ${(beyondPresent.errors || []).join('; ')})`);

  const beyondDeclared = mergeBig('bundle.js:999999 hunk that no judge could see');
  assert.equal(beyondDeclared.valid, false, 'three-part split rejects a citation past the declared hunk range too');
  assert.equal(beyondDeclared.data, null, 'exact fallback on past-range citation: data is null');

  const withinVisible = mergeBig('bundle.js:1 evidence for AC3');
  assert.equal(withinVisible.valid, true, `citation inside the visible window merges (errors: ${(withinVisible.errors || []).join('; ')})`);
  assert.equal(withinVisible.data.score, 10, 'accepted three-part split with an oversized part derives exactly 10');
});

test('CR-001 round 4 regression: many-files carve past the cap is truncated and claims no beyond-cap files', () => {
  const manyFiles = ['f1.cjs', 'f2.cjs', 'f3.cjs', 'f4.cjs'];
  const uncapped = manyFiles.map(f => bigSectionDiff(f, 10000, `${f} beyond-cap tail`)).join('');
  assert.ok(Buffer.byteLength(uncapped, 'utf8') > scoreEvaluator.DIFF_BYTE_LIMIT, 'fixture many-files diff exceeds the judge cap');

  const built = scoreEvaluator.buildSplitSubsetArtifacts({
    slug: 'split-judge-spec',
    label: 'supp-many',
    acs: ACS,
    criterionIds: ['AC3', 'AC4'],
    uncappedDiffText: uncapped,
    files: manyFiles,
    criticity: 'strict'
  });
  assert.equal(built.valid, true, `many-files subset builds (errors: ${(built.errors || []).join('; ')})`);
  assert.equal(built.data.diffTruncated, true, 'many-files carve past the cap is flagged truncated');
  assert.ok(built.data.diffText.includes('... [diff truncated at 120000 bytes]'),
    'many-files emitted diff carries the truncation marker');
  assert.ok(!built.data.diffText.includes('a/f4.cjs b/f4.cjs'),
    'many-files emitted diff contains no beyond-cap file section');
  assert.ok(!built.data.diffFiles.includes('f4.cjs'),
    'many-files bundle diffFiles names only files visible in the capped text');
  assert.ok(!built.data.prompt.includes('- f4.cjs'),
    'many-files prompt touched-files list claims no beyond-cap file');
  assert.ok(built.data.prompt.includes(', TRUNCATED'), 'many-files prompt carries the TRUNCATED header flag');

  const primary = { verdicts: ['AC1', 'AC2'].map(id => verdictEntry(id, 'verified', `app.cjs:1 evidence for ${id}`)) };
  const tailPart = { verdicts: ['AC5', 'AC6'].map(id => verdictEntry(id, 'verified', `tail.cjs:10 evidence for ${id}`)) };
  const visibleDiffs = [APP_SECTION, built.data.diffText, TAIL_SECTION];
  const beyondCapFile = scoreEvaluator.mergeSplitVerdicts([
    primary,
    { verdicts: [verdictEntry('AC3', 'verified', 'f4.cjs:1 evidence for AC3'), verdictEntry('AC4', 'verified', 'f1.cjs:1 evidence for AC4')] },
    tailPart
  ], { acs: ACS, visibleDiffs });
  assert.equal(beyondCapFile.valid, false, 'verified citing a beyond-cap file of a many-files carve is rejected');
  assert.equal(beyondCapFile.data, null, 'exact fallback on beyond-cap file citation: data is null');
  assert.ok((beyondCapFile.errors || []).some(e => /AC3/.test(e) && /visible diff/.test(e)),
    `rejection names the invisible file (got: ${(beyondCapFile.errors || []).join('; ')})`);

  const withinVisible = scoreEvaluator.mergeSplitVerdicts([
    primary,
    { verdicts: [verdictEntry('AC3', 'verified', 'f1.cjs:1 evidence for AC3'), verdictEntry('AC4', 'verified', 'f2.cjs:1 evidence for AC4')] },
    tailPart
  ], { acs: ACS, visibleDiffs });
  assert.equal(withinVisible.valid, true, `citations inside the visible many-files window merge (errors: ${(withinVisible.errors || []).join('; ')})`);
  assert.equal(withinVisible.data.score, 10, 'accepted many-files split derives exactly 10');

  // The no-`--files` shape (judge supplied the whole uncapped diff) caps
  // through the same emitter boundary.
  const whole = scoreEvaluator.buildSplitSubsetArtifacts({
    slug: 'split-judge-spec',
    label: 'supp-whole',
    acs: ACS,
    criterionIds: ['AC3'],
    uncappedDiffText: BIG_BUNDLE_SECTION + TAIL_SECTION,
    criticity: 'strict'
  });
  assert.equal(whole.valid, true, `whole-diff subset builds (errors: ${(whole.errors || []).join('; ')})`);
  assert.equal(whole.data.diffTruncated, true, 'whole-diff over-cap subset is flagged truncated');
  assert.ok(!whole.data.diffText.includes('BEYOND-CAP-TAIL'), 'whole-diff emitted diff hides the beyond-cap tail');
  assert.ok(!whole.data.diffText.includes('a/tail.cjs b/tail.cjs'),
    'whole-diff emitted diff contains no file section past the cap');
  assert.deepEqual(whole.data.diffFiles, ['bundle.js'], 'whole-diff bundle names only the visible file');
});

test('CR-001 round 4 regression: prompt builders cap a directly supplied over-cap diff and truncated provenance rejects lines with no visible hunk', () => {
  const supp = scoreEvaluator.buildSupplementaryJudgePrompt({
    slug: 'split-judge-spec',
    label: 'supp-big',
    acs: ACS.slice(2, 4),
    diff: { text: BIG_BUNDLE_SECTION, files: ['bundle.js', 'tail.cjs'], bytes: 999, truncated: false },
    criticity: 'strict'
  });
  assert.equal(supp.diffTruncated, true, 'directly supplied over-cap supplementary diff is flagged truncated');
  assert.ok(supp.diffBytes > scoreEvaluator.DIFF_BYTE_LIMIT,
    'supplementary bundle reports the true pre-cap byte count, not the supplied understated one');
  assert.deepEqual(supp.diffFiles, ['bundle.js'], 'supplementary prompt files trim to the visible window');
  assert.ok(supp.prompt.includes(', TRUNCATED'), 'direct supplementary prompt carries the TRUNCATED header flag');
  assert.ok(supp.prompt.includes('... [diff truncated at 120000 bytes]'),
    'direct supplementary prompt inlines the marker');
  assert.ok(!supp.prompt.includes('BEYOND-CAP-TAIL'), 'direct supplementary prompt hides the beyond-cap tail');
  assert.ok(!supp.prompt.includes('- tail.cjs'), 'direct supplementary prompt claims no file outside its visible window');

  const prim = scoreEvaluator.buildJudgePrompt({
    slug: 'split-judge-spec',
    acs: ACS,
    diff: { text: BIG_BUNDLE_SECTION, files: ['bundle.js'], bytes: Buffer.byteLength(BIG_BUNDLE_SECTION, 'utf8'), truncated: false },
    criticity: 'strict',
    skillsRoot: 'skills',
    judge: { judgeMode: 'subagent', model: null }
  });
  assert.equal(prim.diffTruncated, true, 'directly supplied over-cap primary diff is flagged truncated');
  assert.ok(prim.prompt.includes(', TRUNCATED'), 'direct primary prompt carries the TRUNCATED header flag');
  assert.ok(!prim.prompt.includes('BEYOND-CAP-TAIL'), 'direct primary prompt hides the beyond-cap tail');

  // A file whose header survives the cut but whose hunks never become
  // visible: a line citation for it is outside every visible hunk.
  const headerOnly = 'diff --git a/ghost.cjs b/ghost.cjs\n--- a/ghost.cjs\n+++ b/ghost.cjs\n... [diff truncated at 120000 bytes]\n';
  const ghostMerge = scoreEvaluator.mergeSplitVerdicts([
    {
      verdicts: ACS.map(ac => verdictEntry(
        ac.id,
        'verified',
        ac.id === 'AC1' ? 'ghost.cjs:5 evidence with no visible hunk' : 'app.cjs:1 evidence'
      ))
    }
  ], { acs: ACS, visibleDiffs: [APP_SECTION + headerOnly] });
  assert.equal(ghostMerge.valid, false, 'line citation in a file with no visible hunks is rejected for a truncated diff');
  assert.equal(ghostMerge.data, null, 'exact fallback on hunk-less line citation: data is null');
  assert.ok((ghostMerge.errors || []).some(e => /AC1/.test(e) && /line outside/.test(e)),
    `rejection names the hunk-less line citation (got: ${(ghostMerge.errors || []).join('; ')})`);
});

test('CR-002 round 4 regression: rejected subset re-emit removes a stale verdict and a successful re-emit invalidates the previous verdict', () => {
  const scriptPath = path.resolve(__dirname, '../skills/sdw-run/scripts/score_evaluator.cjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-split-stale-verdict-'));
  try {
    const specPath = path.join(root, 'split-judge-spec.md');
    fs.writeFileSync(specPath, SPEC_BODY);
    const uncappedPath = path.join(root, 'step-5-judge-uncapped.diff.txt');
    fs.writeFileSync(uncappedPath, ROUND2_UNCAPPED);
    const outDir = path.join(root, 'run');
    const verdictPath = path.join(outDir, 'step-5-judge-subset-supp-a.verdict.json');
    const artifactNames = [
      'step-5-judge-subset-supp-a.criteria.txt',
      'step-5-judge-subset-supp-a.diff.txt',
      'step-5-judge-subset-supp-a.prompt.md'
    ];
    const runSubset = (ids) => spawnSync(process.execPath,
      [scriptPath, 'subset', '--spec', specPath, '--uncapped', uncappedPath, '--label', 'supp-a', '--ids', ids, '--files', 'tail.cjs', '--out-dir', outDir],
      { encoding: 'utf8' });
    const writeStaleVerdict = () => fs.writeFileSync(verdictPath, JSON.stringify({
      verdicts: [verdictEntry('AC3', 'verified', 'tail.cjs:10 evidence for AC3')]
    }, null, 2));

    assert.equal(runSubset('AC3').status, 0, 'subset emit exits 0 before the stale-verdict shape');
    writeStaleVerdict();
    assert.ok(fs.existsSync(verdictPath), 'judge verdict exists after the first emit round');

    const rejected = runSubset('AC99');
    assert.equal(rejected.status, 1, `rejected subset re-emit exits 1 (stderr: ${rejected.stderr || ''})`);
    assert.ok(!fs.existsSync(verdictPath), 'stale subset verdict does not survive a rejected re-emit');
    for (const name of artifactNames) {
      assert.ok(!fs.existsSync(path.join(outDir, name)), `stale ${name} does not survive the rejected re-emit`);
    }

    assert.equal(runSubset('AC3').status, 0, 'subset re-emit succeeds after the rejected attempt');
    writeStaleVerdict();
    const reEmitted = runSubset('AC3');
    assert.equal(reEmitted.status, 0, `successful subset re-emit exits 0 (stderr: ${reEmitted.stderr || ''})`);
    assert.ok(!fs.existsSync(verdictPath),
      'a successful re-emit invalidates the previous verdict so only a fresh judge write can merge');
    for (const name of artifactNames) {
      assert.ok(fs.existsSync(path.join(outDir, name)), `fresh ${name} is written by the successful re-emit`);
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('CR-003 round 4 regression: protocol names the sliced-primary --diffs entry and scopes the capped-diff prohibition to carving', () => {
  const protocolPath = path.resolve(__dirname, '../skills/sdw-run/references/orchestrator_protocol.md');
  const protocol = fs.readFileSync(protocolPath, 'utf8');
  // Spec 00127 candidate A: the split-judge protocol moved to
  // references/split_judge_protocol.md behind a stub in this section;
  // pin the combined Step 5 text (stub plus referenced protocol).
  const step5 = protocol.slice(protocol.indexOf('LLM-Judge Conformance Scoring (Step 5'),
    protocol.indexOf('Delivery Commit Guard')) + '\n' +
    fs.readFileSync(path.resolve(__dirname, '../skills/sdw-run/references/split_judge_protocol.md'), 'utf8');
  assertMatch(step5, /--diffs` entry for the sliced primary part is the capped `step-5-judge\.diff\.txt` that the primary judge actually saw/,
    'protocol names the capped judge diff as the sliced primary --diffs entry');
  assertMatch(step5, /never the uncapped full diff/,
    'protocol forbids the uncapped diff as the sliced primary --diffs entry');
  assertMatch(step5, /in option \(b\) it is the emitted head-subset diff file `step-5-judge-subset-primary\.diff\.txt`/,
    'protocol names the head carve as the re-emitted primary --diffs entry');
  assertMatch(step5, /scopes to carving supplementary subset diffs only, not to attesting the primary part's own visible provenance/,
    'protocol scopes the capped-diff prohibition to carving, not primary provenance attestation');
  assertMatch(step5, /its `--diffs` entry is the capped `step-5-judge\.diff\.txt` the primary judge saw \(option \(a\)\)/,
    'protocol merge anchor restates the sliced primary --diffs entry');
  assertMatch(step5, /emitted subset diff is itself capped at 120000 bytes/,
    'protocol states the subset emitter caps an over-cap carve');
  assertMatch(step5, /one oversized file section, or many files whose sections sum past the cap/,
    'protocol names both over-cap carve shapes');
  assertMatch(step5, /successful \(re-\)emit likewise removes that previous verdict file/,
    'protocol states a successful re-emit removes the previous verdict file');
});

// ---------------------------------------------------------------------------
// Round 5 regression coverage (sandbox-promote split-judge sweep): the same
// buildJudgePrompt builder serves Step 5 (step-5-judge.* artifacts from
// state.baseCommit) and the sandbox post-merge judge (promote-judge.*
// artifacts in promote-eval from prePromoteTip). A truncated prompt must
// promise exactly the uncapped artifact its producer emits in that context,
// and a non-truncated prompt must promise none, in both contexts.
// ---------------------------------------------------------------------------

test('00119 round 5 regression: judge prompt names the caller artifacts in both Step 5 and promote contexts', () => {
  const step5 = scoreEvaluator.buildJudgePrompt({
    slug: 'split-judge-spec',
    acs: ACS,
    diff: bigTruncatedDiff(),
    criticity: 'strict',
    skillsRoot: 'skills',
    judge: { judgeMode: 'subagent', model: null }
  });
  assert.equal(step5.diffFileName, 'step-5-judge.diff.txt', 'default capped diff artifact is the Step 5 file');
  assert.equal(step5.uncappedDiffFileName, 'step-5-judge-uncapped.diff.txt', 'default uncapped artifact is the Step 5 file');
  assertMatch(step5.prompt, /written `step-5-judge\.diff\.txt` is capped at 120000 bytes/,
    'Step 5 prompt names its capped artifact');
  assertMatch(step5.prompt, /`step-5-judge-uncapped\.diff\.txt` emitted beside it at Step 5 when truncated, otherwise regenerated with `git diff <baseCommit>`/,
    'Step 5 prompt promises the Step 5 uncapped artifact and baseCommit regeneration');

  const promote = scoreEvaluator.buildJudgePrompt({
    slug: 'split-judge-spec',
    acs: ACS,
    diff: bigTruncatedDiff(),
    criticity: 'strict',
    skillsRoot: 'skills',
    judge: { judgeMode: 'subagent', model: null },
    diffFileName: 'promote-judge.diff.txt',
    uncappedDiffFileName: 'promote-judge-uncapped.diff.txt',
    uncappedDiffBaseLabel: 'prePromoteTip',
    uncappedDiffEmission: 'in the promote-eval directory'
  });
  assert.equal(promote.diffTruncated, true, 'promote-context bundle flags the truncated diff');
  assert.equal(promote.diffFileName, 'promote-judge.diff.txt', 'promote bundle records its capped artifact name');
  assert.equal(promote.uncappedDiffFileName, 'promote-judge-uncapped.diff.txt', 'promote bundle records its uncapped artifact name');
  assertMatch(promote.prompt, /written `promote-judge\.diff\.txt` is capped at 120000 bytes/,
    'promote prompt names the capped artifact the sandbox producer writes');
  assertMatch(promote.prompt, /`promote-judge-uncapped\.diff\.txt` emitted beside it in the promote-eval directory when truncated, otherwise regenerated with `git diff <prePromoteTip>`/,
    'promote prompt promises the promote-eval uncapped artifact and prePromoteTip regeneration');
  assert.ok(!promote.prompt.includes('step-5-judge-uncapped.diff.txt'),
    'promote prompt never promises the Step 5 uncapped artifact its producer does not emit');
  assert.ok(!promote.prompt.includes('`step-5-judge.diff.txt`'),
    'promote prompt never names the Step 5 capped artifact in its split-judge guidance');

  for (const [label, extra] of [
    ['Step 5 default', {}],
    ['promote context', {
      diffFileName: 'promote-judge.diff.txt',
      uncappedDiffFileName: 'promote-judge-uncapped.diff.txt',
      uncappedDiffBaseLabel: 'prePromoteTip',
      uncappedDiffEmission: 'in the promote-eval directory'
    }]
  ]) {
    const small = scoreEvaluator.buildJudgePrompt({
      slug: 'split-judge-spec',
      acs: ACS,
      diff: { text: '+small change\n', bytes: 14, truncated: false, files: ['app.cjs'] },
      criticity: 'strict',
      skillsRoot: 'skills',
      judge: { judgeMode: 'subagent', model: null },
      ...extra
    });
    assert.equal(small.diffTruncated, false, `${label}: non-truncated bundle stays unflagged`);
    assert.ok(!small.prompt.includes('uncapped'), `${label}: non-truncated prompt promises no uncapped artifact`);
    assert.ok(!small.prompt.includes('Split-judge completion'), `${label}: non-truncated prompt carries no split-judge section`);
  }
});
