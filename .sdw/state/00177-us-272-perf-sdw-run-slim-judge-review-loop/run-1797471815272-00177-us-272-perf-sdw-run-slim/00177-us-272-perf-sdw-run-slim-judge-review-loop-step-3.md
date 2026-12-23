# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00177-us-272-perf-sdw-run-slim-judge-review-loop
- **Run ID:** run-1797471815272-00177-us-272-perf-sdw-run-slim
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Fallback Reason:** no-worktrees
- **Generated At:** 2026-12-17T01:43:51.822Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 9
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00177-us-272-perf-sdw-run-slim-judge-review-loop — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | `tests/sdw_run_scoring.test.cjs`<br>`tests/sdw_fresh_context_judge.test.cjs`<br>`tests/sdw_split_judge_truncated_diff.test.cjs`<br>`tests/sdw_run_turbo.test.cjs`<br>`tests/sdw_batch_turbo.test.cjs`<br>`tests/sdw_00177_judge_review_slim.test.cjs` |
| task-1-impl | 00177-us-272-perf-sdw-run-slim-judge-review-loop — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-run/scripts/score_evaluator.cjs`<br>`skills/sdw-run/references/role_briefs.md`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`skills/sdw-run/references/split_judge_protocol.md` |
| task-2-test | 00177-us-272-perf-sdw-run-slim-judge-review-loop — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5, AC6 | `tests/sdw_run_scoring.test.cjs`<br>`tests/sdw_fresh_context_judge.test.cjs`<br>`tests/sdw_split_judge_truncated_diff.test.cjs`<br>`tests/sdw_run_turbo.test.cjs`<br>`tests/sdw_batch_turbo.test.cjs`<br>`tests/sdw_00177_judge_review_slim.test.cjs` |
| task-2-impl | 00177-us-272-perf-sdw-run-slim-judge-review-loop — Workflows & Integration | task-2-test | AC4, AC5, AC6 | `skills/sdw-run/scripts/review_evaluator.cjs`<br>`skills/sdw-run/templates/judge-rules.md`<br>`skills/sdw-run/templates/judge-split-truncated.md`<br>`skills/sdw-run/templates/judge-qualitative-instructions.md`<br>`skills/sdw-code-review/scripts/sdw_code_review.cjs` |
| task-3-test | 00177-us-272-perf-sdw-run-slim-judge-review-loop — Test Authoring (Task 3) | task-2-impl | AC7, AC8, AC9 | `tests/sdw_run_scoring.test.cjs`<br>`tests/sdw_fresh_context_judge.test.cjs`<br>`tests/sdw_split_judge_truncated_diff.test.cjs`<br>`tests/sdw_run_turbo.test.cjs`<br>`tests/sdw_batch_turbo.test.cjs`<br>`tests/sdw_00177_judge_review_slim.test.cjs` |
| task-3-impl | 00177-us-272-perf-sdw-run-slim-judge-review-loop — Task 3 | task-3-test | AC7, AC8, AC9 | `skills/sdw-run/templates/judge-step4-gate.md`<br>`skills/sdw-rules/scripts/sdw_rules.cjs`<br>`skills/sdw-run/scripts/prompt_templates.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs` |
| task-4-impl | 00177-us-272-perf-sdw-run-slim-judge-review-loop — Ordered Step 1 | task-3-impl | all | `skills/sdw-run/scripts/sdw_run.cjs` |
| task-5-impl | 00177-us-272-perf-sdw-run-slim-judge-review-loop — Ordered Step 2 | task-4-impl | all | `skills/sdw-run/scripts/sdw_run.cjs` |
| task-6-impl | 00177-us-272-perf-sdw-run-slim-judge-review-loop — Ordered Step 3 | task-5-impl | all | `skills/sdw-run/scripts/score_evaluator.cjs`<br>`skills/sdw-run/templates/judge-step4-gate.md`<br>`skills/sdw-run/references/role_briefs.md` |
| task-7-impl | 00177-us-272-perf-sdw-run-slim-judge-review-loop — Ordered Step 4 | task-6-impl | all | `skills/sdw-run/scripts/review_evaluator.cjs` |
| task-8-impl | 00177-us-272-perf-sdw-run-slim-judge-review-loop — Ordered Step 5 | task-7-impl | all | `skills/sdw-run/references/orchestrator_protocol.md`<br>`skills/sdw-run/references/split_judge_protocol.md` |
| task-9-impl | 00177-us-272-perf-sdw-run-slim-judge-review-loop — Ordered Step 6 | task-8-impl | all | `tests/sdw_00177_judge_review_slim.test.cjs`<br>`tests/sdw_run_scoring.test.cjs`<br>`tests/sdw_fresh_context_judge.test.cjs`<br>`tests/sdw_split_judge_truncated_diff.test.cjs`<br>`tests/sdw_run_turbo.test.cjs`<br>`tests/sdw_batch_turbo.test.cjs` |

## Exact Files Coverage

n/a: no Exact files declared

## Ordered-step Coverage

| Step | Covering Task | Reason |
|---|---|---|
| 1 | task-4-impl | - |
| 2 | task-5-impl | - |
| 3 | task-6-impl | - |
| 4 | task-7-impl | - |
| 5 | task-8-impl | - |
| 6 | task-9-impl | - |
| 7 | task-1-impl | - |

## Task Context Prompts

### Context Prompt: `00177-task-1-test` — 00177-us-272-perf-sdw-run-slim-judge-review-loop — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00177-us-272-perf-sdw-run-slim-judge-review-loop". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When the Step 5 judge prompt is built, the system shall embed only the capped diff bounded by `DIFF_BYTE_LIMIT` and shall not embed uncapped diff text, while still writing the uncapped diff artifact to disk and advertising its path for direct file inspection when truncated.
- AC2: When `steps.4.gates.test` records a passing test gate whose recorded tree fingerprint matches the current Step 5 tree, the system shall include that gate pass summary in the judge prompt and instruct the judge to rely on it instead of rerunning the full test suite, allowing affected or targeted suites only.
- AC3: If the Step 4 test gate record is missing, not passing, lacks a tree fingerprint, or its fingerprint differs from the current Step 5 tree, then the system shall mark gate reuse unavailable and instruct the judge to run the required tests instead of reusing stale evidence.

Architectural Approach:
Keep the Step 5 conformance judge prompt bounded to the capped diff and stop the judge from rerunning the full test suite when Step 4 already passed tests on the identical tree, while keeping the fail-closed fallback when that gate evidence is absent or stale. Make Step 7 exit after review round 1 when the round-1 report has no must-fix findings, and keep the fix-and-re-review path whenever a must-fix finding exists.

Test Plan:
Judge prompt with a truncated diff: expect capped diff text plus truncation marker and uncapped artifact path only; never expect beyond-cap uncapped text embedded in the prompt.
```

### Context Prompt: `00177-task-1-impl` — 00177-us-272-perf-sdw-run-slim-judge-review-loop — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00177-us-272-perf-sdw-run-slim-judge-review-loop". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When the Step 5 judge prompt is built, the system shall embed only the capped diff bounded by `DIFF_BYTE_LIMIT` and shall not embed uncapped diff text, while still writing the uncapped diff artifact to disk and advertising its path for direct file inspection when truncated.
- AC2: When `steps.4.gates.test` records a passing test gate whose recorded tree fingerprint matches the current Step 5 tree, the system shall include that gate pass summary in the judge prompt and instruct the judge to rely on it instead of rerunning the full test suite, allowing affected or targeted suites only.
- AC3: If the Step 4 test gate record is missing, not passing, lacks a tree fingerprint, or its fingerprint differs from the current Step 5 tree, then the system shall mark gate reuse unavailable and instruct the judge to run the required tests instead of reusing stale evidence.

Architectural Approach:
Keep the Step 5 conformance judge prompt bounded to the capped diff and stop the judge from rerunning the full test suite when Step 4 already passed tests on the identical tree, while keeping the fail-closed fallback when that gate evidence is absent or stale. Make Step 7 exit after review round 1 when the round-1 report has no must-fix findings, and keep the fix-and-re-review path whenever a must-fix finding exists.

Test Plan:
Judge prompt with a truncated diff: expect capped diff text plus truncation marker and uncapped artifact path only; never expect beyond-cap uncapped text embedded in the prompt.
```

### Context Prompt: `00177-task-2-test` — 00177-us-272-perf-sdw-run-slim-judge-review-loop — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00177-us-272-perf-sdw-run-slim-judge-review-loop". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: When the Step 7 review round-1 report contains no must-fix findings (no open `critical` or `warning` findings; `blockingCount === 0` and `passed === true`), the system shall complete Step 7 after round 1 without dispatching a fixer or starting round 2, treating `info` and `suggestion` findings as advisory.
- AC5: When the Step 7 review round-1 report contains at least one must-fix finding (`critical` or `warning`; `blockingCount > 0` and `passed === false`), the system shall preserve the existing fixer dispatch, scoped fix commit, and round-2 re-review path.
- AC6: The system shall keep the Step 5 score threshold, judge verdict schema, and per-AC verdict format unchanged.

Architectural Approach:
Keep the Step 5 conformance judge prompt bounded to the capped diff and stop the judge from rerunning the full test suite when Step 4 already passed tests on the identical tree, while keeping the fail-closed fallback when that gate evidence is absent or stale. Make Step 7 exit after review round 1 when the round-1 report has no must-fix findings, and keep the fix-and-re-review path whenever a must-fix finding exists.

Test Plan:
Judge prompt with a truncated diff: expect capped diff text plus truncation marker and uncapped artifact path only; never expect beyond-cap uncapped text embedded in the prompt.
```

### Context Prompt: `00177-task-2-impl` — 00177-us-272-perf-sdw-run-slim-judge-review-loop — Workflows & Integration

```markdown
You are implementing Task 2 for "00177-us-272-perf-sdw-run-slim-judge-review-loop". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: When the Step 7 review round-1 report contains no must-fix findings (no open `critical` or `warning` findings; `blockingCount === 0` and `passed === true`), the system shall complete Step 7 after round 1 without dispatching a fixer or starting round 2, treating `info` and `suggestion` findings as advisory.
- AC5: When the Step 7 review round-1 report contains at least one must-fix finding (`critical` or `warning`; `blockingCount > 0` and `passed === false`), the system shall preserve the existing fixer dispatch, scoped fix commit, and round-2 re-review path.
- AC6: The system shall keep the Step 5 score threshold, judge verdict schema, and per-AC verdict format unchanged.

Architectural Approach:
Keep the Step 5 conformance judge prompt bounded to the capped diff and stop the judge from rerunning the full test suite when Step 4 already passed tests on the identical tree, while keeping the fail-closed fallback when that gate evidence is absent or stale. Make Step 7 exit after review round 1 when the round-1 report has no must-fix findings, and keep the fix-and-re-review path whenever a must-fix finding exists.

Test Plan:
Judge prompt with a truncated diff: expect capped diff text plus truncation marker and uncapped artifact path only; never expect beyond-cap uncapped text embedded in the prompt.
```

### Context Prompt: `00177-task-3-test` — 00177-us-272-perf-sdw-run-slim-judge-review-loop — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00177-us-272-perf-sdw-run-slim-judge-review-loop". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC7: While a run is in turbo mode, the system shall keep Steps 5 and 7 skipped with reason `turbo` and shall not build a judge prompt or execute the review loop.
- AC8: The system shall record in the Step 4 test gate result a deterministic tree fingerprint of the tested tree so a later tree change invalidates judge gate reuse.
- AC9: The test suite shall pin capped-only judge prompt contents (uncapped text absent, truncation marker present, uncapped artifact on disk), gate-record reuse on an identical passed tree, fail-closed fallback for missing, non-passing, and mismatched gate records, clean-round-1 early stop, must-fix round continuation, and unchanged turbo behavior.

Architectural Approach:
Keep the Step 5 conformance judge prompt bounded to the capped diff and stop the judge from rerunning the full test suite when Step 4 already passed tests on the identical tree, while keeping the fail-closed fallback when that gate evidence is absent or stale. Make Step 7 exit after review round 1 when the round-1 report has no must-fix findings, and keep the fix-and-re-review path whenever a must-fix finding exists.

Test Plan:
Judge prompt with a truncated diff: expect capped diff text plus truncation marker and uncapped artifact path only; never expect beyond-cap uncapped text embedded in the prompt.
```

### Context Prompt: `00177-task-3-impl` — 00177-us-272-perf-sdw-run-slim-judge-review-loop — Task 3

```markdown
You are implementing Task 3 for "00177-us-272-perf-sdw-run-slim-judge-review-loop". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC7: While a run is in turbo mode, the system shall keep Steps 5 and 7 skipped with reason `turbo` and shall not build a judge prompt or execute the review loop.
- AC8: The system shall record in the Step 4 test gate result a deterministic tree fingerprint of the tested tree so a later tree change invalidates judge gate reuse.
- AC9: The test suite shall pin capped-only judge prompt contents (uncapped text absent, truncation marker present, uncapped artifact on disk), gate-record reuse on an identical passed tree, fail-closed fallback for missing, non-passing, and mismatched gate records, clean-round-1 early stop, must-fix round continuation, and unchanged turbo behavior.

Architectural Approach:
Keep the Step 5 conformance judge prompt bounded to the capped diff and stop the judge from rerunning the full test suite when Step 4 already passed tests on the identical tree, while keeping the fail-closed fallback when that gate evidence is absent or stale. Make Step 7 exit after review round 1 when the round-1 report has no must-fix findings, and keep the fix-and-re-review path whenever a must-fix finding exists.

Test Plan:
Judge prompt with a truncated diff: expect capped diff text plus truncation marker and uncapped artifact path only; never expect beyond-cap uncapped text embedded in the prompt.
```

### Context Prompt: `00177-task-4-impl` — 00177-us-272-perf-sdw-run-slim-judge-review-loop — Ordered Step 1

```markdown
You are implementing ordered step 1 for "00177-us-272-perf-sdw-run-slim-judge-review-loop". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 1): **Add a deterministic tree fingerprint helper and record it on the Step 4 test gate.** Add one shared helper in `skills/sdw-run/scripts/sdw_run.cjs` (or a small existing helper module it already imports) that computes a deterministic fingerprint of the current worktree tree without modifying the tree. Call it in `runVerificationGates` when a test gate passes (and on failure paths where a record is written) and store it in `steps.4.gates.test` (for example `treeFingerprint`), preserving existing gate fields and gate scope/selection behavior. Treat git failures as absent fingerprint rather than throwing; this step does not change gate selection. Done when: `runVerificationGates` records a stable fingerprint for an identical tree, the fingerprint changes after a tracked file edit or commit, and all existing gate record assertions still pass.

Architectural Approach:
Keep the Step 5 conformance judge prompt bounded to the capped diff and stop the judge from rerunning the full test suite when Step 4 already passed tests on the identical tree, while keeping the fail-closed fallback when that gate evidence is absent or stale. Make Step 7 exit after review round 1 when the round-1 report has no must-fix findings, and keep the fix-and-re-review path whenever a must-fix finding exists.

Test Plan:
Judge prompt with a truncated diff: expect capped diff text plus truncation marker and uncapped artifact path only; never expect beyond-cap uncapped text embedded in the prompt.
```

### Context Prompt: `00177-task-5-impl` — 00177-us-272-perf-sdw-run-slim-judge-review-loop — Ordered Step 2

```markdown
You are implementing ordered step 2 for "00177-us-272-perf-sdw-run-slim-judge-review-loop". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 2): **Build the Step 5 gate-reuse input for the judge prompt.** In `skills/sdw-run/scripts/sdw_run.cjs` Step 5 capture, read `state.steps[4].gates.test`, recompute the current tree fingerprint at capture time, and pass a gate-reuse descriptor to `scoreEvaluator.buildJudgePrompt` and `buildJudgeEnvelope`. Descriptor states reusable only when status is `passed` and fingerprints are present and equal; include gate summary fields (`status`, `scope`, `fallbackReason`, `selected` count or list, `total`, `durationMs`) when reusable, otherwise include the fallback reason (`missing-gate`, `gate-not-passed`, `missing-fingerprint`, `fingerprint-mismatch`) and does not claim tests passed. Done when: an identical passing tree yields a reusable descriptor, a missing or legacy gate record yields `missing-gate`/`missing-fingerprint`, a failing gate yields `gate-not-passed`, and a changed tree yields `fingerprint-mismatch`.

Architectural Approach:
Keep the Step 5 conformance judge prompt bounded to the capped diff and stop the judge from rerunning the full test suite when Step 4 already passed tests on the identical tree, while keeping the fail-closed fallback when that gate evidence is absent or stale. Make Step 7 exit after review round 1 when the round-1 report has no must-fix findings, and keep the fix-and-re-review path whenever a must-fix finding exists.

Test Plan:
Judge prompt with a truncated diff: expect capped diff text plus truncation marker and uncapped artifact path only; never expect beyond-cap uncapped text embedded in the prompt.
```

### Context Prompt: `00177-task-6-impl` — 00177-us-272-perf-sdw-run-slim-judge-review-loop — Ordered Step 3

```markdown
You are implementing ordered step 3 for "00177-us-272-perf-sdw-run-slim-judge-review-loop". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 3): **Embed capped diff only and add the gate-reuse/fallback guidance to the judge prompt.** In `skills/sdw-run/scripts/score_evaluator.cjs` (`buildJudgePrompt`, `buildJudgeEnvelope`) keep embedding only `diff.text` from the capped diff and never embed `uncappedDiff` text; keep writing `step-5-judge-uncapped.diff.txt` and advertising its path when truncated. Add a prompt template fragment (for example `skills/sdw-run/templates/judge-step4-gate.md` rendered through `prompt_templates.cjs`, or extend `judge-rules.md` if no new fragment is needed) that: when reusable, tells the judge the Step 4 test gate passed on the identical tree and forbids rerunning the full test suite while allowing affected/targeted suites; when not reusable, states reuse is unavailable and instructs the judge to run required tests. Update `skills/sdw-run/references/role_briefs.md` `conformance_judge` non-goals/decisions to match. Keep prompt full-suite prohibition out of non-reusable fallback and keep existing split-judge truncated guidance intact. Done when: a truncated fixture prompt contains the capped text and truncation marker but not the beyond-cap uncapped text, names the uncapped artifact path, includes the reuse instruction with gate facts for an identical passing tree, includes the fallback instruction for missing/stale/mismatched records, and stays unchanged in score/verdict contract sections.

Architectural Approach:
Keep the Step 5 conformance judge prompt bounded to the capped diff and stop the judge from rerunning the full test suite when Step 4 already passed tests on the identical tree, while keeping the fail-closed fallback when that gate evidence is absent or stale. Make Step 7 exit after review round 1 when the round-1 report has no must-fix findings, and keep the fix-and-re-review path whenever a must-fix finding exists.

Test Plan:
Judge prompt with a truncated diff: expect capped diff text plus truncation marker and uncapped artifact path only; never expect beyond-cap uncapped text embedded in the prompt.
```

### Context Prompt: `00177-task-7-impl` — 00177-us-272-perf-sdw-run-slim-judge-review-loop — Ordered Step 4

```markdown
You are implementing ordered step 4 for "00177-us-272-perf-sdw-run-slim-judge-review-loop". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 4): **Make the Step 7 must-fix predicate explicit and early-stop clean round 1.** Add a shared helper (in `skills/sdw-run/scripts/review_evaluator.cjs` or `sdw_run.cjs`) that defines must-fix findings as open `critical` or `warning` findings in the subagent report schema and open `critical` or `warning` (`severity !== 'suggestion'` in `sdw_code_review.cjs`) in the CLI report schema, with `blockingCount > 0`/`passed === false` as the report-level check. Use it in `cmdReviewSubmit` and the CLI Step 7 loop (`reviewIteration`/`while` condition) so a round-1 report with no must-fix findings completes Step 7 after round 1 without dispatching a fixer, writing a fix commit, or starting round 2; treat `info` and `suggestion` findings as advisory and preserve them in the recorded report. Keep the existing max-iteration refusal and round-2 path when must-fix findings exist; this step does not weaken either path. Done when: a clean round-1 report (only `info`/`suggestion` or empty findings) marks Step 7 completed with `reviewIteration` 0 or no fix iteration and no fixer envelope/commit; a round-1 report with a `critical` or `warning` finding still dispatches the fixer and advances to round 2.

Architectural Approach:
Keep the Step 5 conformance judge prompt bounded to the capped diff and stop the judge from rerunning the full test suite when Step 4 already passed tests on the identical tree, while keeping the fail-closed fallback when that gate evidence is absent or stale. Make Step 7 exit after review round 1 when the round-1 report has no must-fix findings, and keep the fix-and-re-review path whenever a must-fix finding exists.

Test Plan:
Judge prompt with a truncated diff: expect capped diff text plus truncation marker and uncapped artifact path only; never expect beyond-cap uncapped text embedded in the prompt.
```

### Context Prompt: `00177-task-8-impl` — 00177-us-272-perf-sdw-run-slim-judge-review-loop — Ordered Step 5

```markdown
You are implementing ordered step 5 for "00177-us-272-perf-sdw-run-slim-judge-review-loop". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 5): **Keep score, verdict, and turbo contracts unchanged and align references.** Verify no changes to `applyVerdict`/score threshold/verdict validation, and no changes to turbo Step 5/7 skip branches except leaving them untouched. Update `skills/sdw-run/references/orchestrator_protocol.md` and `skills/sdw-run/references/split_judge_protocol.md` to describe the gate-reuse handoff, capped-only prompt rule, and must-fix early stop when behavior text changes. Do not change `skills/sdw-code-review` rule behavior or config schema. Done when: existing score/verdict and turbo tests stay green, and protocol references describe the new Step 5 handoff and Step 7 early stop.

Architectural Approach:
Keep the Step 5 conformance judge prompt bounded to the capped diff and stop the judge from rerunning the full test suite when Step 4 already passed tests on the identical tree, while keeping the fail-closed fallback when that gate evidence is absent or stale. Make Step 7 exit after review round 1 when the round-1 report has no must-fix findings, and keep the fix-and-re-review path whenever a must-fix finding exists.

Test Plan:
Judge prompt with a truncated diff: expect capped diff text plus truncation marker and uncapped artifact path only; never expect beyond-cap uncapped text embedded in the prompt.
```

### Context Prompt: `00177-task-9-impl` — 00177-us-272-perf-sdw-run-slim-judge-review-loop — Ordered Step 6

```markdown
You are implementing ordered step 6 for "00177-us-272-perf-sdw-run-slim-judge-review-loop". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 6): **Add and run regression tests for the slim judge and review loop.** Add or extend focused tests (for example `tests/sdw_00177_judge_review_slim.test.cjs` plus coverage in `tests/sdw_run_scoring.test.cjs`, `tests/sdw_fresh_context_judge.test.cjs`, `tests/sdw_split_judge_truncated_diff.test.cjs`, and `tests/sdw_run_turbo.test.cjs` / `tests/sdw_batch_turbo.test.cjs` spot checks) covering: capped-only prompt contents with uncapped artifact on disk and not embedded; gate-record reuse on an identical passed tree; fail-closed fallback for missing, legacy, failed, and fingerprint-mismatched gate records; clean round-1 early stop in subagent submit and CLI report paths; must-fix round-1 continuation to fixer plus round 2; and unchanged turbo skip behavior. Done when: new tests fail before implementation steps and pass after them, cited existing suites stay green under Node 22, and this step does not alter production behavior.

Architectural Approach:
Keep the Step 5 conformance judge prompt bounded to the capped diff and stop the judge from rerunning the full test suite when Step 4 already passed tests on the identical tree, while keeping the fail-closed fallback when that gate evidence is absent or stale. Make Step 7 exit after review round 1 when the round-1 report has no must-fix findings, and keep the fix-and-re-review path whenever a must-fix finding exists.

Test Plan:
Judge prompt with a truncated diff: expect capped diff text plus truncation marker and uncapped artifact path only; never expect beyond-cap uncapped text embedded in the prompt.
```

