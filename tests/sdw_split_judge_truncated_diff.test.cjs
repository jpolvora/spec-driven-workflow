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
  const step5 = protocol.slice(start, end);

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
  const step5 = protocol.slice(protocol.indexOf('LLM-Judge Conformance Scoring (Step 5'),
    protocol.indexOf('Delivery Commit Guard'));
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
