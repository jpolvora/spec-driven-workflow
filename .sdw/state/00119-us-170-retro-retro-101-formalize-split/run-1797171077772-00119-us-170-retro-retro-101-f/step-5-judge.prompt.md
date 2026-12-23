# Conformance judge — 00119-us-170-retro-retro-101-formalize-split

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (1)
- AC1: The system shall deliver requirements for remote work item #170: Retro RETRO-101: formalize split-judge completion for truncated Step 5 diffs

## Code diff (3 file(s), 27002 byte(s))

### Touched files
- skills/sdw-run/references/orchestrator_protocol.md
- skills/sdw-run/scripts/score_evaluator.cjs
- tests/sdw_split_judge_truncated_diff.test.cjs

```diff
diff --git a/skills/sdw-run/references/orchestrator_protocol.md b/skills/sdw-run/references/orchestrator_protocol.md
index d2c3d37..01bf8d0 100644
--- a/skills/sdw-run/references/orchestrator_protocol.md
+++ b/skills/sdw-run/references/orchestrator_protocol.md
@@ -230,6 +230,12 @@ Prohibitions carried by every prompt: no `git commit`/`push`/`branch`/`checkout`
 - **Criticity:** `scoring.judgeCriticity` = `permissive` | `strict` | `perfectionist` (default `strict`), quoted in the judge prompt with its rubric.
 - **Fail closed:** 0 criteria scores 0/10 without invoking the judge; an unavailable judge command, a missing verdict file, or a malformed verdict scores 0/10 with an actionable error and exit code 2.
 - Diff context is capped at 120000 bytes with an explicit truncation marker.
+- **Split-judge completion for truncated diffs (`diffTruncated: true`, Spec 00119):**
+  - When `diffTruncated` is true, the host may dispatch supplementary fresh-context judge(s) fenced to disjoint criterion subsets, each supplementary judge receiving only its subset diff.
+  - Merge the subset verdicts mechanically before `score submit` with `scoreEvaluator.mergeSplitVerdicts(parts, { acs })`, deriving the score from the merged per-criterion verdicts instead of trusting any subset score.
+  - Each criterion is judged exactly once by a fresh judge across the disjoint subsets, and the merge rejects overlaps, missing coverage, unknown ids, and malformed entries with `data: null`.
+  - No criterion may be host-judged: the host must not host-judge any criterion, including criteria whose hunks sit beyond the truncation point.
+  - Record the split in the merged verdict `notes` (the split note must record the split in `notes`), and submit the merged verdict through the normal `score submit` contract so `validateVerdict`/`applyVerdict` remain the only scoring derivation.
 
 
 ### Delivery Commit Guard (Step 6)
diff --git a/skills/sdw-run/scripts/score_evaluator.cjs b/skills/sdw-run/scripts/score_evaluator.cjs
index 24fcabb..6f536ef 100644
--- a/skills/sdw-run/scripts/score_evaluator.cjs
+++ b/skills/sdw-run/scripts/score_evaluator.cjs
@@ -373,6 +373,14 @@ function buildJudgePrompt(options) {
   lines.push('- `evidence` cites a file path from the diff; when failing, state the missing behaviour instead.');
   lines.push('- Judge the criteria and the diff only. Never assume work that is not visible in the diff.');
   lines.push('- When the diff is truncated, judge only what is visible and say so in `notes`.');
+  if (diff.truncated) {
+    lines.push('');
+    lines.push('## Split-judge completion for a truncated diff (diffTruncated)');
+    lines.push('- When `diffTruncated` is true, use split-judge completion: the host may dispatch supplementary fresh-context judge(s) fenced to disjoint criterion subsets, each supplementary judge receiving only its subset diff.');
+    lines.push('- The host must merge the subset verdicts mechanically before `score submit` with `mergeSplitVerdicts`, and each criterion is judged exactly once by a fresh judge across the disjoint subsets.');
+    lines.push('- No criterion may be host-judged: the host must not host-judge any criterion, and no criterion may be judged from outside its subset diff.');
+    lines.push('- Record the split in the merged verdict `notes` (the split note must record the split in `notes`), and judge only what is visible in the diff supplied to you.');
+  }
   lines.push('');
 
   const judgeMeta = [];
@@ -479,6 +487,113 @@ function validateVerdict(raw, options) {
   };
 }
 
+/**
+ * Mechanically merges disjoint split-judge subset verdicts into one verdict
+ * for `score submit` (Spec 00119): each criterion judged exactly once by a
+ * fresh judge, score derived from the merged verdicts, split recorded in
+ * `notes`. Derived score through production code only; overlaps, missing or
+ * unknown criteria, and malformed entries fail closed with `data: null`.
+ * Legacy parts carrying only `verdicts` (no score, no notes) merge the same way.
+ */
+function mergeSplitVerdicts(parts, options) {
+  const fail = (errors) => ({ valid: false, errors, data: null });
+  const acs = options && options.acs;
+  if (!Array.isArray(acs) || acs.length === 0) {
+    return fail(['mergeSplitVerdicts requires options.acs: a non-empty array of acceptance criteria.']);
+  }
+  const acIds = [];
+  const knownIds = new Set();
+  for (const ac of acs) {
+    const id = ac && typeof ac.id === 'string' ? ac.id.trim() : '';
+    if (!id) {
+      return fail(['mergeSplitVerdicts requires every criterion in options.acs to carry a non-empty string id.']);
+    }
+    if (knownIds.has(id)) {
+      return fail([`mergeSplitVerdicts requires unique criteria in options.acs: "${id}" appears more than once (duplicate).`]);
+    }
+    knownIds.add(id);
+    acIds.push(id);
+  }
+  if (!Array.isArray(parts) || parts.length === 0) {
+    return fail(['mergeSplitVerdicts requires parts: a non-empty array of subset verdicts, each with a non-empty verdicts array.']);
+  }
+
+  const errors = [];
+  const byId = new Map();
+  const partNotes = [];
+  parts.forEach((part, partIndex) => {
+    const label = `parts[${partIndex}]`;
+    if (!part || typeof part !== 'object' || Array.isArray(part)) {
+      errors.push(`${label} must be an object with a verdicts array.`);
+      return;
+    }
+    if (part.notes !== undefined && part.notes !== null && typeof part.notes !== 'string') {
+      errors.push(`${label}.notes must be a string when present.`);
+    }
+    if (part.qualitativeFindings !== undefined && part.qualitativeFindings !== null
+      && (typeof part.qualitativeFindings !== 'object' || Array.isArray(part.qualitativeFindings))) {
+      errors.push(`${label}.qualitativeFindings must be an object when present.`);
+    }
+    if (!Array.isArray(part.verdicts) || part.verdicts.length === 0) {
+      errors.push(`${label}.verdicts must be a non-empty array of verdict entries.`);
+      return;
+    }
+    if (typeof part.notes === 'string' && part.notes.trim()) partNotes.push(part.notes.trim());
+    part.verdicts.forEach((entry, entryIndex) => {
+      const entryLabel = `${label}.verdicts[${entryIndex}]`;
+      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
+        errors.push(`${entryLabel} must be an object.`);
+        return;
+      }
+      const id = typeof entry.id === 'string' ? entry.id.trim() : '';
+      if (!id) {
+        errors.push(`${entryLabel}.id must be a non-empty acceptance criterion id.`);
+        return;
+      }
+      const named = `${entryLabel} (${id})`;
+      if (!knownIds.has(id)) {
+        errors.push(`${named}.id "${id}" is not an acceptance criterion of this specification.`);
+      } else if (byId.has(id)) {
+        errors.push(`${named} judges ${id} more than once (duplicate): each criterion must be judged exactly once across the split subsets.`);
+      } else {
+        byId.set(id, entry);
+      }
+      const verdict = typeof entry.verdict === 'string' ? entry.verdict.trim().toLowerCase() : '';
+      if (!VERDICT_VALUES.includes(verdict)) {
+        errors.push(`${named}.verdict must be one of: ${VERDICT_VALUES.join(', ')} (received: ${JSON.stringify(entry.verdict)}).`);
+      }
+      const evidence = typeof entry.evidence === 'string' ? entry.evidence.trim() : '';
+      if (!evidence) {
+        errors.push(`${named}.evidence must be a non-empty string citing the diff or the missing behaviour.`);
+      }
+    });
+  });
+  for (const id of acIds) {
+    if (!byId.has(id)) {
+      errors.push(`Missing verdict for acceptance criterion ${id}: ${id} is missing from every split subset.`);
+    }
+  }
+  if (errors.length > 0) return fail(errors);
+
+  const verdicts = acIds.map(id => {
+    const entry = byId.get(id);
+    return {
+      id,
+      verdict: String(entry.verdict).trim().toLowerCase(),
+      evidence: entry.evidence.trim()
+    };
+  });
+  const verifiedCount = verdicts.filter(v => v.verdict === 'verified').length;
+  const score = Math.max(0, Math.min(10, Math.round((verifiedCount / acIds.length) * 10)));
+  const notes = ['split-judge merge: disjoint subset verdicts merged mechanically, each criterion judged exactly once by a fresh judge',
+    ...partNotes].join(' | ');
+  return {
+    valid: true,
+    errors: [],
+    data: { score, verdicts, qualitativeFindings: null, notes }
+  };
+}
+
 /**
  * Applies a validated verdict to produce the Step 5 score report (Spec 027 AC7, AC9).
  * The score is derived from the per-criterion verdicts so it stays deterministic;
@@ -655,6 +770,7 @@ module.exports = {
   collectDiff,
   buildJudgePrompt,
   validateVerdict,
+  mergeSplitVerdicts,
   applyVerdict,
   runJudgeCommand,
   readVerdictFile,
diff --git a/tests/sdw_split_judge_truncated_diff.test.cjs b/tests/sdw_split_judge_truncated_diff.test.cjs
new file mode 100644
index 0000000..7c5a42d
--- /dev/null
+++ b/tests/sdw_split_judge_truncated_diff.test.cjs
@@ -0,0 +1,342 @@
+'use strict';
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('fs');
+const path = require('path');
+const os = require('os');
+const { execSync } = require('child_process');
+
+const scoreEvaluator = require('../skills/sdw-run/scripts/score_evaluator.cjs');
+const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
+const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
+const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
+const { clearJudgeEnv } = require('./fixtures/judge_env.cjs');
+
+const SPEC_BODY = `---
+slug: split-judge-spec
+---
+# Split Judge Spec
+## Acceptance Criteria
+- AC1: The system shall record a run state file.
+- AC2: The system shall resume from that file.
+- AC3: The system shall fence judge context to criteria and diff.
+- AC4: The system shall derive score from per-criterion verdicts.
+- AC5: The system shall fail closed on a malformed verdict.
+- AC6: The system shall record the applied judge verdict.
+`;
+
+const ACS = dagPlanner.parseAcceptanceCriteria(SPEC_BODY);
+const AC_IDS = ACS.map(ac => ac.id.trim());
+
+function verdictEntry(id, verdict = 'verified', evidence = `app.cjs evidence for ${id}`) {
+  return { id, verdict, evidence };
+}
+
+// A fixture diff larger than the 120000-byte judge cap: the visible head
+// carries AC1/AC2, the AC6 hunk sits beyond the truncation point.
+function bigTruncatedDiff() {
+  const text = '+AC1 visible head\n+AC2 visible head\n'
+    + '+filler line padding the generated diff past the judge byte cap\n'.repeat(4000)
+    + '+AC6 hunk beyond the truncation point\n';
+  return {
+    text,
+    bytes: Buffer.byteLength(text, 'utf8'),
+    truncated: true,
+    files: ['app.cjs']
+  };
+}
+
+function assertMatch(text, pattern, message) {
+  // assert.ok (not assert.match) so a failure on the >120000-byte prompt
+  // does not dump the whole prompt into the test output.
+  assert.ok(pattern.test(text), `${message} (pattern: ${pattern})`);
+}
+
+function splitGuidanceAssertions(text, where) {
+  assertMatch(text, /split[-\s]judge/i, `${where} must name split-judge completion`);
+  assertMatch(text, /supplementary/i, `${where} must name supplementary judge(s)`);
+  assertMatch(text, /fresh[-\s]context/i, `${where} must require fresh-context judges`);
+  assertMatch(text, /disjoint/i, `${where} must require disjoint criterion subsets`);
+  assertMatch(text, /subset diff/i, `${where} must fence supplementary judges to subset diffs`);
+  assertMatch(text, /merge/i, `${where} must describe merging subset verdicts`);
+  assertMatch(text, /mechanically/i, `${where} must merge verdicts mechanically`);
+  assertMatch(text, /each criterion[^.]{0,90}(exactly once|judged once|only once)/i,
+    `${where} must judge each criterion exactly once`);
+  assertMatch(text, /(notes[^.]{0,90}split|split[^.]{0,90}notes)/i,
+    `${where} must record the split in the merged verdict notes`);
+  assertMatch(text, /((no|not|never|must not)[^.]{0,60}host-judged|(must not|never) host-judge)/i,
+    `${where} must forbid host-judging any criterion`);
+}
+
+test('AC1: orchestrator_protocol Step 5 formalizes split-judge completion for truncated diffs', () => {
+  const protocolPath = path.resolve(__dirname, '../skills/sdw-run/references/orchestrator_protocol.md');
+  const protocol = fs.readFileSync(protocolPath, 'utf8');
+  const start = protocol.indexOf('LLM-Judge Conformance Scoring (Step 5');
+  assert.ok(start >= 0, 'Step 5 scoring section exists in orchestrator_protocol.md');
+  let end = protocol.indexOf('Delivery Commit Guard', start);
+  if (end < 0) end = protocol.length;
+  const step5 = protocol.slice(start, end);
+
+  splitGuidanceAssertions(step5, 'orchestrator_protocol.md Step 5');
+  assertMatch(step5, /diffTruncated/, 'Step 5 procedure must trigger on diffTruncated');
+  assertMatch(step5, /before[^.]{0,60}score submit/i, 'Step 5 procedure must merge before score submit');
+});
+
+test('AC1: judge prompt guidance for a truncated diff directs split-judge completion', () => {
+  const diff = bigTruncatedDiff();
+  assert.ok(diff.bytes > scoreEvaluator.DIFF_BYTE_LIMIT,
+    `fixture diff must exceed the ${scoreEvaluator.DIFF_BYTE_LIMIT}-byte cap (got ${diff.bytes})`);
+
+  const bundle = scoreEvaluator.buildJudgePrompt({
+    slug: 'split-judge-spec',
+    acs: ACS,
+    diff,
+    criticity: 'strict',
+    skillsRoot: 'skills',
+    judge: { judgeMode: 'subagent', model: null }
+  });
+
+  assert.equal(bundle.diffTruncated, true, 'bundle flags the truncated diff');
+  assert.ok(bundle.diffBytes > scoreEvaluator.DIFF_BYTE_LIMIT, 'bundle records the over-cap byte count');
+  splitGuidanceAssertions(bundle.prompt, 'truncated judge prompt');
+  assertMatch(bundle.prompt, /diffTruncated/, 'judge prompt guidance must key on diffTruncated');
+});
+
+test('AC1 guard: a non-truncated diff is not flagged truncated and carries no truncation header', () => {
+  const bundle = scoreEvaluator.buildJudgePrompt({
+    slug: 'split-judge-spec',
+    acs: ACS,
+    diff: { text: '+small change\n', bytes: 14, truncated: false, files: ['app.cjs'] },
+    criticity: 'strict',
+    skillsRoot: 'skills',
+    judge: { judgeMode: 'subagent', model: null }
+  });
+
+  assert.equal(bundle.diffTruncated, false, 'exact fallback: diffTruncated is false for a small diff');
+  assert.ok(!bundle.prompt.includes(', TRUNCATED'), 'small-diff prompt has no TRUNCATED header flag');
+});
+
+test('AC1: disjoint subset verdicts over a >120000-byte diff merge mechanically into a valid score-submit verdict', () => {
+  const diff = bigTruncatedDiff();
+  assert.ok(diff.bytes > scoreEvaluator.DIFF_BYTE_LIMIT, 'fixture diff exceeds the judge cap');
+  assert.equal(typeof scoreEvaluator.mergeSplitVerdicts, 'function',
+    'score_evaluator exports mergeSplitVerdicts for mechanical split-judge merging');
+
+  const primary = {
+    score: 10,
+    verdicts: [verdictEntry('AC1'), verdictEntry('AC2')],
+    notes: 'primary judge: visible head of the truncated diff'
+  };
+  const supplementary = {
+    score: 10,
+    verdicts: [verdictEntry('AC3'), verdictEntry('AC4'), verdictEntry('AC5'), verdictEntry('AC6')],
+    notes: 'supplementary judge: subset diff beyond the truncation point'
+  };
+
+  const merged = scoreEvaluator.mergeSplitVerdicts([primary, supplementary], { acs: ACS });
+  assert.equal(merged.valid, true, `disjoint subset verdicts must merge (errors: ${(merged.errors || []).join('; ')})`);
+  assert.deepEqual(merged.errors, [], 'clean merge reports no errors');
+  assert.deepEqual(merged.data.verdicts.map(v => v.id), AC_IDS,
+    'merged verdicts cover every criterion exactly once, in criterion order');
+  assert.equal(merged.data.score, 10, 'merged score is derived: 6/6 verified scores exactly 10');
+  assertMatch(merged.data.notes || '', /split/i, 'merged notes record the split');
+
+  const validation = scoreEvaluator.validateVerdict(merged.data, { acs: ACS });
+  assert.equal(validation.valid, true, 'merged verdict passes the score-submit validation contract');
+
+  const report = scoreEvaluator.applyVerdict(validation.data, { acs: ACS, minScore: 9 });
+  assert.equal(report.score, 10, 'score-submit derivation yields exactly 10');
+  assert.equal(report.verifiedCount, 6, 'all six criteria verified after the split merge');
+  assert.equal(report.passed, true, 'merged verdict passes the threshold');
+});
+
+test('AC1: merge derives the exact partial score from legacy parts lacking notes and scores', () => {
+  assert.equal(typeof scoreEvaluator.mergeSplitVerdicts, 'function',
+    'score_evaluator exports mergeSplitVerdicts for mechanical split-judge merging');
+
+  // Legacy part shape predating any split marker: verdicts only, no notes, no score.
+  const primary = { verdicts: [verdictEntry('AC1'), verdictEntry('AC2'), verdictEntry('AC3')] };
+  const supplementary = {
+    verdicts: [
+      verdictEntry('AC4'),
+      verdictEntry('AC5'),
+      verdictEntry('AC6', 'failed', 'AC6 behaviour is not present in the subset diff')
+    ]
+  };
+
+  const merged = scoreEvaluator.mergeSplitVerdicts([primary, supplementary], { acs: ACS });
+  assert.equal(merged.valid, true, `legacy disjoint parts must merge (errors: ${(merged.errors || []).join('; ')})`);
+  assert.equal(merged.data.score, 8, 'exact derived score: round(5/6 * 10) is 8, not the trimmed primary verdict');
+  assert.deepEqual(merged.data.verdicts.map(v => v.id), AC_IDS, 'merged verdicts cover every criterion once');
+  assert.equal(merged.data.verdicts.find(v => v.id === 'AC6').verdict, 'failed',
+    'the failed supplementary verdict is preserved verbatim');
+  assertMatch(merged.data.notes || '', /split/i, 'merged notes record the split even for legacy parts');
+});
+
+test('AC1: merge rejects overlapping, incomplete, unknown, and malformed subset verdicts with data null', () => {
+  assert.equal(typeof scoreEvaluator.mergeSplitVerdicts, 'function',
+    'score_evaluator exports mergeSplitVerdicts for mechanical split-judge merging');
+  const merge = (parts) => scoreEvaluator.mergeSplitVerdicts(parts, { acs: ACS });
+
+  // Overlapping subsets: AC3 judged by both judges.
+  const overlap = merge([
+    { verdicts: [verdictEntry('AC1'), verdictEntry('AC2'), verdictEntry('AC3')] },
+    { verdicts: [verdictEntry('AC3'), verdictEntry('AC4'), verdictEntry('AC5'), verdictEntry('AC6')] }
+  ]);
+  assert.equal(overlap.valid, false, 'overlapping subsets are rejected');
+  assert.equal(overlap.data, null, 'exact fallback on overlap: data is null');
+  assert.ok((overlap.errors || []).some(e => /AC3/.test(e) && /(more than once|duplicate)/i.test(e)),
+    `overlap error names AC3 as judged more than once (got: ${(overlap.errors || []).join('; ')})`);
+
+  // Incomplete coverage: AC6 never judged.
+  const missing = merge([
+    { verdicts: [verdictEntry('AC1'), verdictEntry('AC2')] },
+    { verdicts: [verdictEntry('AC3'), verdictEntry('AC4'), verdictEntry('AC5')] }
+  ]);
+  assert.equal(missing.valid, false, 'a subset merge missing a criterion is rejected');
+  assert.equal(missing.data, null, 'exact fallback on missing coverage: data is null');
+  assert.ok((missing.errors || []).some(e => /AC6/.test(e) && /missing/i.test(e)),
+    `missing-coverage error names AC6 (got: ${(missing.errors || []).join('; ')})`);
+
+  // Unknown criterion from a foreign spec.
+  const unknown = merge([
+    { verdicts: [...AC_IDS.map(id => verdictEntry(id)), verdictEntry('AC99')] }
+  ]);
+  assert.equal(unknown.valid, false, 'an unknown criterion id is rejected');
+  assert.equal(unknown.data, null, 'exact fallback on unknown id: data is null');
+  assert.ok((unknown.errors || []).some(e => /AC99/.test(e)),
+    `unknown-id error names AC99 (got: ${(unknown.errors || []).join('; ')})`);
+
+  // Malformed entry: invalid verdict value and empty evidence.
+  const malformed = merge([
+    { verdicts: [verdictEntry('AC1'), { id: 'AC2', verdict: 'passed', evidence: '  ' }, ...AC_IDS.slice(2).map(id => verdictEntry(id))] }
+  ]);
+  assert.equal(malformed.valid, false, 'a malformed verdict entry is rejected');
+  assert.equal(malformed.data, null, 'exact fallback on a malformed entry: data is null');
+  assert.ok((malformed.errors || []).some(e => /AC2/.test(e)),
+    `malformed-entry error names AC2 (got: ${(malformed.errors || []).join('; ')})`);
+});
+
+test('AC1: merge rejects malformed parts and missing options with descriptive errors and data null', () => {
+  assert.equal(typeof scoreEvaluator.mergeSplitVerdicts, 'function',
+    'score_evaluator exports mergeSplitVerdicts for mechanical split-judge merging');
+
+  const cases = [
+    ['non-array parts', () => scoreEvaluator.mergeSplitVerdicts({ verdicts: [] }, { acs: ACS })],
+    ['empty parts array', () => scoreEvaluator.mergeSplitVerdicts([], { acs: ACS })],
+    ['part without a verdicts array', () => scoreEvaluator.mergeSplitVerdicts([{ notes: 'no verdicts' }], { acs: ACS })],
+    ['missing acs option', () => scoreEvaluator.mergeSplitVerdicts([{ verdicts: [verdictEntry('AC1')] }], {})],
+    ['missing options entirely', () => scoreEvaluator.mergeSplitVerdicts([{ verdicts: [verdictEntry('AC1')] }])]
+  ];
+
+  for (const [label, run] of cases) {
+    const result = run();
+    assert.equal(result.valid, false, `${label}: rejected`);
+    assert.equal(result.data, null, `${label}: exact fallback data is null`);
+    assert.ok(Array.isArray(result.errors) && result.errors.length > 0
+      && result.errors.every(e => typeof e === 'string' && e.trim().length > 0),
+      `${label}: carries descriptive non-empty error messages`);
+  }
+});
+
+test('AC1: re-judging an already merged criterion is rejected (failure after success merge)', () => {
+  assert.equal(typeof scoreEvaluator.mergeSplitVerdicts, 'function',
+    'score_evaluator exports mergeSplitVerdicts for mechanical split-judge merging');
+
+  const merged = scoreEvaluator.mergeSplitVerdicts([
+    { verdicts: [verdictEntry('AC1'), verdictEntry('AC2')] },
+    { verdicts: AC_IDS.slice(2).map(id => verdictEntry(id)) }
+  ], { acs: ACS });
+  assert.equal(merged.valid, true, 'first split merge succeeds');
+
+  // A second supplementary attempt re-judges AC1 after the successful merge.
+  const retry = scoreEvaluator.mergeSplitVerdicts([
+    merged.data,
+    { verdicts: [verdictEntry('AC1', 'failed', 'second attempt disagrees')] }
+  ], { acs: ACS });
+  assert.equal(retry.valid, false, 're-judging a merged criterion is rejected');
+  assert.equal(retry.data, null, 'exact fallback on re-judge: data is null');
+  assert.ok((retry.errors || []).some(e => /AC1/.test(e) && /(more than once|duplicate)/i.test(e)),
+    `re-judge error names AC1 as judged more than once (got: ${(retry.errors || []).join('; ')})`);
+});
+
+// Named consumer outside the spec's own files: sdw_run Step 5 (which batch
+// item judging also drives) pauses on a truncated diff, and the host merges
+// subset verdicts mechanically before `score submit`.
+test('AC1: sdw_run Step 5 over a real >120000-byte git diff pauses truncated and accepts the merged split verdict', () => {
+  const previousEnv = process.env.SDW_JUDGE_COMMAND;
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-split-judge-test-'));
+  try {
+    const specsDir = path.join(root, '.sdw', 'specs');
+    fs.mkdirSync(specsDir, { recursive: true });
+    fs.writeFileSync(path.join(specsDir, 'split-judge-spec.md'), SPEC_BODY);
+    execSync('git init -q', { cwd: root, stdio: 'ignore' });
+    execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
+    execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
+    fs.writeFileSync(path.join(root, 'app.cjs'), '// baseline\n');
+    execSync('git add .sdw app.cjs', { cwd: root, stdio: 'ignore' });
+    execSync('git commit -qm "baseline"', { cwd: root, stdio: 'ignore' });
+
+    const implScript = [
+      "const fs = require('fs');",
+      "fs.appendFileSync('app.cjs', 'x'.repeat(150000) + '\\n+AC6 tail beyond truncation\\n');",
+      'fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({',
+      "  taskId: process.env.SDW_TASK_ID,",
+      "  status: 'success',",
+      `  acIds: ${JSON.stringify(AC_IDS)},`,
+      "  filesChanged: ['app.cjs'],",
+      "  tests: [],",
+      "  summary: 'large diff implementation'",
+      '}));'
+    ].join(' ');
+
+    clearJudgeEnv();
+    const exitCode = sdwRun.cmdRun({
+      root,
+      specPath: '.sdw/specs/split-judge-spec.md',
+      skipReview: true,
+      skipPr: true,
+      implementation: {
+        mode: 'command',
+        segregateTests: false,
+        command: `node -e "${implScript.replace(/"/g, '\\"')}"`
+      }
+    });
+    assert.equal(exitCode, 5, 'Step 5 pauses awaiting judgment on the truncated diff');
+
+    const state = stateManager.findLatestRunState(root);
+    assert.equal(state.steps[5].status, 'awaiting_judgment');
+    assert.equal(state.steps[5].output.judge.diffTruncated, true,
+      'recorded judge metadata flags diffTruncated for the real git diff');
+    assert.ok(state.steps[5].output.judge.diffBytes > scoreEvaluator.DIFF_BYTE_LIMIT,
+      `recorded diffBytes exceeds the cap (got ${state.steps[5].output.judge.diffBytes})`);
+
+    const prompt = fs.readFileSync(path.resolve(root, state.steps[5].output.judgePromptPath), 'utf8');
+    splitGuidanceAssertions(prompt, 'sdw_run Step 5 judge prompt');
+
+    const merged = scoreEvaluator.mergeSplitVerdicts([
+      { verdicts: [verdictEntry('AC1'), verdictEntry('AC2')], notes: 'primary judge on the visible head' },
+      { verdicts: AC_IDS.slice(2).map(id => verdictEntry(id)), notes: 'supplementary judge on the subset diff' }
+    ], { acs: ACS });
+    assert.equal(merged.valid, true, `subset verdicts merge (errors: ${(merged.errors || []).join('; ')})`);
+
+    const verdictRel = 'merged-split-verdict.json';
+    fs.writeFileSync(path.join(root, verdictRel), JSON.stringify(merged.data, null, 2));
+
+    const submitExit = sdwRun.cmdScoreSubmit({ root, runId: state.runId, verdictPath: verdictRel });
+    assert.equal(submitExit, 0, 'score submit accepts the merged split verdict');
+
+    const submitted = stateManager.loadRunState(root, state.runId);
+    assert.equal(submitted.score, 10, 'submitted split verdict derives exactly 10/10');
+    assert.equal(submitted.steps[5].status, 'judged', 'Step 5 records the merged verdict as judged');
+    assert.equal(submitted.steps[5].output.judge.diffTruncated, true,
+      'judge metadata still records the truncated diff after submit');
+    assertMatch(submitted.steps[5].output.verdict.notes || '', /split/i,
+      'submitted verdict notes record the split');
+  } finally {
+    if (previousEnv !== undefined) process.env.SDW_JUDGE_COMMAND = previousEnv;
+    else clearJudgeEnv();
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});

```

## Qualitative evaluation instructions (sdw-rules harness)
Load and apply the `sdw-rules` skill (located at `skills/sdw-rules/SKILL.md` or `.agents/skills/sdw-rules/SKILL.md`) and its anti-patterns reference (`skills/sdw-rules/references/anti_patterns.md`).
Conduct an in-depth qualitative evaluation across the following dimensions:
1. Strict Acceptance Criteria verification against actual diff and touched files (verify each criterion independently with concrete file and diff citations).
2. Code quality, correctness, and implementation soundness.
3. Best practices, idioms, and design consistency.
4. Performance efficiency and unnecessary computational overhead.
5. Redundancy, duplicated logic, and repeated function calls.
6. Simplicity and anti-overengineering (enforce YAGNI; flag excessive abstractions or single-use patterns per sdw-rules).
7. File organization and modular structure.

## Output contract
Reply with JSON only, no prose around it:
```json
{
  "score": 0,
  "verdicts": [
    { "id": "AC1", "verdict": "verified", "evidence": "path/to/file:line" }
  ],
  "qualitativeFindings": {
    "quality": "assessment of code quality and correctness",
    "simplicity": "YAGNI compliance assessment",
    "performance": "efficiency assessment"
  },
  "notes": "optional short justification"
}
```

## Rules
- `score` is an integer from 0 to 10 and must equal round(verified criteria / total criteria * 10).
- Every criterion above appears exactly once in `verdicts`, with `verdict` set to `verified` or `failed`.
- `evidence` cites a file path from the diff; when failing, state the missing behaviour instead.
- Judge the criteria and the diff only. Never assume work that is not visible in the diff.
- When the diff is truncated, judge only what is visible and say so in `notes`.
