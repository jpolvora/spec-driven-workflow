# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00177-us-272-perf-sdw-run-slim-judge-review-loop
- **Run ID:** run-1797471815272-00177-us-272-perf-sdw-run-slim
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-17T01:43:51.796Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Keep the Step 5 conformance judge prompt bounded to the capped diff and stop the judge from rerunning the full test suite when Step 4 already passed tests on the identical tree, while keeping the fail-closed fallback when that gate evidence is absent or stale. Make Step 7 exit after review round 1 when the round-1 report has no must-fix findings, and keep the fix-and-re-review path whenever a must-fix finding exists.
- **Test Plan:** Judge prompt with a truncated diff: expect capped diff text plus truncation marker and uncapped artifact path only; never expect beyond-cap uncapped text embedded in the prompt.
- **Target Files:**
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/scripts/score_evaluator.cjs`
  - `skills/sdw-run/references/role_briefs.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-run/references/split_judge_protocol.md`
  - `skills/sdw-run/scripts/review_evaluator.cjs`
  - `skills/sdw-run/templates/judge-rules.md`
  - `skills/sdw-run/templates/judge-split-truncated.md`
  - `skills/sdw-run/templates/judge-qualitative-instructions.md`
  - `skills/sdw-code-review/scripts/sdw_code_review.cjs`
  - `tests/sdw_run_scoring.test.cjs`
  - `tests/sdw_fresh_context_judge.test.cjs`
  - `tests/sdw_split_judge_truncated_diff.test.cjs`
  - `tests/sdw_run_turbo.test.cjs`
  - `tests/sdw_batch_turbo.test.cjs`
  - `skills/sdw-run/templates/judge-step4-gate.md`
  - `tests/sdw_00177_judge_review_slim.test.cjs`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `skills/sdw-run/scripts/prompt_templates.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`

## Refined Spec Snapshot

```markdown
---
id: "272"
slug: 00177-us-272-perf-sdw-run-slim-judge-review-loop
title: "perf(sdw-run): slim Step 5 judge (capped diff, no judge-internal full-suite rerun) and early-stop Step 7 review after clean round 1"
source: github
sourceIssue: 272
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/272
type: feature
status: ready-to-implement
specDate: 2026-12-16
---
# perf(sdw-run): slim Step 5 judge (capped diff, no judge-internal full-suite rerun) and early-stop Step 7 review after clean round 1

### Goal

Keep the Step 5 conformance judge prompt bounded to the capped diff and stop the judge from rerunning the full test suite when Step 4 already passed tests on the identical tree, while keeping the fail-closed fallback when that gate evidence is absent or stale. Make Step 7 exit after review round 1 when the round-1 report has no must-fix findings, and keep the fix-and-re-review path whenever a must-fix finding exists.

### Why

Batch `batch-1797409623403` timing analysis (specs 00175/00174/00169/00161, run-state step times plus artifact timestamps) shows full-mode verification loops, not implementation, dominate small-spec wall time:

- Step 5 judge took 10-38m per spec. On 00174 the judge prompt was about 125KB and the pass took 38m. Judge verdict notes on 00175/00166 show the judge itself rerunning the full `npm test` suite (about 2,150-2,289 tests) even though the Step 4 gate already ran it on the same tree.
- Step 7 review executed a fix round and review round 2 on full runs costing 16-39m (00161: 39m, 00169: 31m, 00174: 28m), so a clean round 1 still paid for a remediation cycle.

Spec 00119 already introduced the capped judge diff (`DIFF_BYTE_LIMIT` = 120000 bytes in `score_evaluator.cjs`) and the uncapped artifact (`collectUncappedDiff` written as `step-5-judge-uncapped.diff.txt` at Step 5 capture). The remaining costs are the judge prompt's lack of reusable Step 4 gate evidence (so the judge reruns the suite) and the review flow's reliance on report shape alone to decide whether a remediation round is needed instead of an explicit must-fix threshold. This spec pins the capped-only prompt contract and adds a fail-closed gate-record handoff plus an explicit must-fix early-exit rule.

### User-visible change

- The Step 5 judge prompt embeds only the capped diff bounded by `DIFF_BYTE_LIMIT`; the uncapped artifact remains on disk for direct file inspection but its text is never embedded in the prompt.
- When `steps.4.gates.test` records a passing test gate whose tree fingerprint matches the current Step 5 tree, the judge prompt carries that gate summary and tells the judge to rely on it instead of rerunning the full test suite; the judge may still run affected or targeted suites.
- If the Step 4 test gate record is missing, not passing, lacks a tree fingerprint, or its fingerprint differs from the current Step 5 tree, the judge prompt marks reuse unavailable and instructs the judge to run tests (fail-closed).
- Step 7 completes after review round 1 when the round-1 report has no must-fix findings; `info` or `suggestion` entries are advisory and do not trigger a fixer dispatch or round 2.
- When round 1 has a must-fix finding (`critical` or `warning`), the existing fixer dispatch, scoped fix commit, and round-2 review continue unchanged.
- Score threshold, AC verdict format, and turbo behavior (Steps 5 and 7 skipped with reason `turbo`) stay unchanged.

### Scope

In scope: Step 4 test gate tree-fingerprint recording and Step 5 gate-reuse handoff in `skills/sdw-run/scripts/sdw_run.cjs`; judge prompt builders, envelope, and capped/uncapped diff handling in `skills/sdw-run/scripts/score_evaluator.cjs`; judge prompt templates under `skills/sdw-run/templates/`; role brief text in `skills/sdw-run/references/role_briefs.md`; Step 7 review loop and `review submit` early-stop behavior in `sdw_run.cjs`; protocol references in `skills/sdw-run/references/orchestrator_protocol.md` and `skills/sdw-run/references/split_judge_protocol.md` when described behavior changes; and regression tests.

### Out of scope

| Feature | Reason |
|---------|--------|
| Changing Step 4 gate scope, command selection, affected-test fallback, or `--full-tests` behavior | Gate selection stays as delivered; only a tree fingerprint and pass evidence are added to the recorded gate |
| Deduplicating Step 4 and Step 8 full-suite runs | Tracked separately as issue #273 / its own specification |
| Changing CI checks, pre-PR gates, or `sdw-ship-pr` | Separate delivery surfaces |
| Changing Step 5 scoring thresholds, verdict schema, criticity rubric, or split-judge merge semantics | Explicitly preserved by issue #272 |
| Changing turbo mode or re-enabling waived Steps 5/7 | Turbo behavior stays unchanged |
| Reworking `sandbox promote` post-merge re-evaluation | Promote has no Step 4 run gate record for the merged tree; shared prompt builder changes must remain backward compatible, but promote-specific reuse is out of scope |
| Changing `sdw-code-review` deterministic rule set or reviewer finding schema | Step 7 consumes the existing report severities |

### Human-owned decisions

- A judge gate record is reusable only when `steps.4.gates.test.status === 'passed'` and the recorded tree fingerprint equals the current Step 5 tree fingerprint; the exact fingerprint field name and hash format are implementation choices, but both producers and consumers must use the same deterministic function over the current tree.
- Reuse is fail-closed: any absent, non-passing, unreadable, legacy, or mismatched fingerprint makes the prompt instruct the judge to run tests.
- Must-fix findings are open `critical` or `warning` findings in the existing review report schema (equivalently `blockingCount > 0` / `passed === false`); `info` and `suggestion` entries are advisory.
- The uncapped diff artifact stays on disk and its path stays recorded where Step 5 already advertises `judgeUncappedDiffPath`; only its text is excluded from the prompt.

## Implementation Plan

### Prior Work Sweep

Reviewed `skills/sdw-run/scripts/sdw_run.cjs` (`runVerificationGates`, Step 4 gate recording around lines 970-1206, Step 5 judge capture around lines 2830-3140, Step 7 review loop around lines 3429-3720, `cmdReviewSubmit` around lines 6106-6305, `review fix-finish` around lines 6427-6560), `skills/sdw-run/scripts/score_evaluator.cjs` (`collectDiff`, `collectUncappedDiff`, `capDiffInput`, `buildJudgePrompt`, `buildJudgeEnvelope`), `skills/sdw-run/scripts/review_evaluator.cjs` (`validateReviewReport`, `SEVERITIES`, `normalizeSeverity`), `skills/sdw-run/templates/judge-rules.md`, `skills/sdw-run/templates/judge-split-truncated.md`, `skills/sdw-run/templates/judge-qualitative-instructions.md`, `skills/sdw-run/references/role_briefs.md`, `skills/sdw-code-review/scripts/sdw_code_review.cjs`, and related suites (`tests/sdw_run_scoring.test.cjs`, `tests/sdw_fresh_context_judge.test.cjs`, `tests/sdw_split_judge_truncated_diff.test.cjs`, `tests/sdw_run_turbo.test.cjs`, `tests/sdw_batch_turbo.test.cjs`). Vault bootstrap listed no active traps; existing decisions (`affected-tests-enchances-runalltests`, `parallel-dag-small-work-threshold`) do not conflict. No tracker item besides #272 covers judge gate reuse or Step 7 clean-round early stop.

### Dependency

None blocking. Extends existing `sdw_run.cjs`, `score_evaluator.cjs`, templates, and role briefs; keeps Node 22 standard library only and no new runtime dependency. Related follow-up: issue #273 for Step 4/Step 8 gate deduplication.

### Evidence (verified in this repository, 2026-12-16)

- `collectDiff` (`skills/sdw-run/scripts/score_evaluator.cjs:319`) caps raw diff text with `capSubsetDiff` at `DIFF_BYTE_LIMIT` (120000 bytes) and returns `bytes` as pre-cap size plus `truncated`; `collectUncappedDiff` (`score_evaluator.cjs:330`) returns full text. Step 5 calls `buildJudgePrompt` with `judgeDiff` (`sdw_run.cjs:2961-2962`) and writes `step-5-judge-uncapped.diff.txt` when truncated (`sdw_run.cjs:2988-2998`). `buildJudgePrompt` embeds `diff.text` only, but `judge-split-truncated.md` names the uncapped file path without carrying gate evidence, and no judge prompt template tells the judge about the Step 4 test result.
- Step 4 `gates.test` records `{ status, exitCode, durationMs, scope, fallbackReason, selected, total, selectorMs }` on success (`sdw_run.cjs:1161`) or a failure subset (`sdw_run.cjs:1171`), with no tree fingerprint or commit identity. Step 5 currently reads `state.steps[4].gates` only for Step 6 delivery refusal (`sdw_run.cjs:3197-3200`), not for judge input.
- `buildJudgePrompt` (`score_evaluator.cjs:475`) fences criteria plus diff; `judge-rules.md` states judge criteria and diff only and never tells the judge whether Step 4 tests already passed, so a fresh-context judge can rerun `npm test` itself. `role_briefs.md` `conformance_judge` says it verifies independently but includes no no-full-suite-rerun rule.
- Step 7 subagent validation uses `SEVERITIES = ['critical', 'warning', 'info']` and `validateReviewReport` (`review_evaluator.cjs:345-420`) enforcing `passed`/`blockingCount` consistency; `cmdReviewSubmit` (`sdw_run.cjs:6181`) completes when `blockingCount === 0 && passed !== false`, and otherwise dispatches the fixer and advances rounds through `review fix-finish` (`sdw_run.cjs:6544`). CLI Step 7 loops `while (reviewReport && !reviewReport.passed && reviewLoop < 3)` (`sdw_run.cjs:3662`) using `sdw_code_review.cjs`, where `passed = (critical + warning open) === 0` (`sdw_code_review.cjs:625-629`) and `suggestion` is advisory. The early-stop rule must be explicit and pinned for both subagent and CLI report surfaces.
- Turbo Step 5/7 branches (`sdw_run.cjs:2829`, `3412`, `3712`) skip judge/review with reason `turbo`; no change is allowed.

### Ordered steps

1. **Add a deterministic tree fingerprint helper and record it on the Step 4 test gate.** Add one shared helper in `skills/sdw-run/scripts/sdw_run.cjs` (or a small existing helper module it already imports) that computes a deterministic fingerprint of the current worktree tree without modifying the tree. Call it in `runVerificationGates` when a test gate passes (and on failure paths where a record is written) and store it in `steps.4.gates.test` (for example `treeFingerprint`), preserving existing gate fields and gate scope/selection behavior. Treat git failures as absent fingerprint rather than throwing; this step does not change gate selection.
   Done when: `runVerificationGates` records a stable fingerprint for an identical tree, the fingerprint changes after a tracked file edit or commit, and all existing gate record assertions still pass.

2. **Build the Step 5 gate-reuse input for the judge prompt.** In `skills/sdw-run/scripts/sdw_run.cjs` Step 5 capture, read `state.steps[4].gates.test`, recompute the current tree fingerprint at capture time, and pass a gate-reuse descriptor to `scoreEvaluator.buildJudgePrompt` and `buildJudgeEnvelope`. Descriptor states reusable only when status is `passed` and fingerprints are present and equal; include gate summary fields (`status`, `scope`, `fallbackReason`, `selected` count or list, `total`, `durationMs`) when reusable, otherwise include the fallback reason (`missing-gate`, `gate-not-passed`, `missing-fingerprint`, `fingerprint-mismatch`) and does not claim tests passed.
   Done when: an identical passing tree yields a reusable descriptor, a missing or legacy gate record yields `missing-gate`/`missing-fingerprint`, a failing gate yields `gate-not-passed`, and a changed tree yields `fingerprint-mismatch`.

3. **Embed capped diff only and add the gate-reuse/fallback guidance to the judge prompt.** In `skills/sdw-run/scripts/score_evaluator.cjs` (`buildJudgePrompt`, `buildJudgeEnvelope`) keep embedding only `diff.text` from the capped diff and never embed `uncappedDiff` text; keep writing `step-5-judge-uncapped.diff.txt` and advertising its path when truncated. Add a prompt template fragment (for example `skills/sdw-run/templates/judge-step4-gate.md` rendered through `prompt_templates.cjs`, or extend `judge-rules.md` if no new fragment is needed) that: when reusable, tells the judge the Step 4 test gate passed on the identical tree and forbids rerunning the full test suite while allowing affected/targeted suites; when not reusable, states reuse is unavailable and instructs the judge to run required tests. Update `skills/sdw-run/references/role_briefs.md` `conformance_judge` non-goals/decisions to match. Keep prompt full-suite prohibition out of non-reusable fallback and keep existing split-judge truncated guidance intact.
   Done when: a truncated fixture prompt contains the capped text and truncation marker but not the beyond-cap uncapped text, names the uncapped artifact path, includes the reuse instruction with gate facts for an identical passing tree, includes the fallback instruction for missing/stale/mismatched records, and stays unchanged in score/verdict contract sections.

4. **Make the Step 7 must-fix predicate explicit and early-stop clean round 1.** Add a shared helper (in `skills/sdw-run/scripts/review_evaluator.cjs` or `sdw_run.cjs`) that defines must-fix findings as open `critical` or `warning` findings in the subagent report schema and open `critical` or `warning` (`severity !== 'suggestion'` in `sdw_code_review.cjs`) in the CLI report schema, with `blockingCount > 0`/`passed === false` as the report-level check. Use it in `cmdReviewSubmit` and the CLI Step 7 loop (`reviewIteration`/`while` condition) so a round-1 report with no must-fix findings completes Step 7 after round 1 without dispatching a fixer, writing a fix commit, or starting round 2; treat `info` and `suggestion` findings as advisory and preserve them in the recorded report. Keep the existing max-iteration refusal and round-2 path when must-fix findings exist; this step does not weaken either path.
   Done when: a clean round-1 report (only `info`/`suggestion` or empty findings) marks Step 7 completed with `reviewIteration` 0 or no fix iteration and no fixer envelope/commit; a round-1 report with a `critical` or `warning` finding still dispatches the fixer and advances to round 2.

5. **Keep score, verdict, and turbo contracts unchanged and align references.** Verify no changes to `applyVerdict`/score threshold/verdict validation, and no changes to turbo Step 5/7 skip branches except leaving them untouched. Update `skills/sdw-run/references/orchestrator_protocol.md` and `skills/sdw-run/references/split_judge_protocol.md` to describe the gate-reuse handoff, capped-only prompt rule, and must-fix early stop when behavior text changes. Do not change `skills/sdw-code-review` rule behavior or config schema.
   Done when: existing score/verdict and turbo tests stay green, and protocol references describe the new Step 5 handoff and Step 7 early stop.

6. **Add and run regression tests for the slim judge and review loop.** Add or extend focused tests (for example `tests/sdw_00177_judge_review_slim.test.cjs` plus coverage in `tests/sdw_run_scoring.test.cjs`, `tests/sdw_fresh_context_judge.test.cjs`, `tests/sdw_split_judge_truncated_diff.test.cjs`, and `tests/sdw_run_turbo.test.cjs` / `tests/sdw_batch_turbo.test.cjs` spot checks) covering: capped-only prompt contents with uncapped artifact on disk and not embedded; gate-record reuse on an identical passed tree; fail-closed fallback for missing, legacy, failed, and fingerprint-mismatched gate records; clean round-1 early stop in subagent submit and CLI report paths; must-fix round-1 continuation to fixer plus round 2; and unchanged turbo skip behavior.
   Done when: new tests fail before implementation steps and pass after them, cited existing suites stay green under Node 22, and this step does not alter production behavior.

7. **Run authoring and repository validation.** Run the specification validator, the focused test suites, `npm test`, and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`; fix any regressions without widening scope, and do not add unrequested changes.
   Done when: all commands in Validation below pass and the working tree contains only task-owned changes.

### Exact files and symbols

`skills/sdw-run/scripts/sdw_run.cjs` (`runVerificationGates`, Step 4 `gates.test` recording, Step 5 judge capture around `collectDiff`/`buildJudgePrompt`/`buildJudgeEnvelope`, `cmdReviewSubmit`, Step 7 CLI review loop `reviewIteration`, `review fix-finish`, new tree fingerprint helper), `skills/sdw-run/scripts/score_evaluator.cjs` (`collectDiff`, `collectUncappedDiff`, `capDiffInput`, `buildJudgePrompt`, `buildJudgeEnvelope`, gate-reuse prompt input), `skills/sdw-run/scripts/review_evaluator.cjs` (`validateReviewReport`, `SEVERITIES`, `normalizeSeverity`, must-fix predicate helper), `skills/sdw-run/scripts/prompt_templates.cjs` (template loading only if a new fragment is added), `skills/sdw-run/templates/judge-step4-gate.md` (new fragment when chosen) or `skills/sdw-run/templates/judge-rules.md` and `skills/sdw-run/templates/judge-split-truncated.md`, `skills/sdw-run/references/role_briefs.md` (`conformance_judge`), `skills/sdw-run/references/orchestrator_protocol.md`, `skills/sdw-run/references/split_judge_protocol.md`, `tests/sdw_00177_judge_review_slim.test.cjs` (new), `tests/sdw_run_scoring.test.cjs`, `tests/sdw_fresh_context_judge.test.cjs`, `tests/sdw_split_judge_truncated_diff.test.cjs`, `tests/sdw_run_turbo.test.cjs`, `tests/sdw_batch_turbo.test.cjs`.

### Acceptance Criteria

- AC1: When the Step 5 judge prompt is built, the system shall embed only the capped diff bounded by `DIFF_BYTE_LIMIT` and shall not embed uncapped diff text, while still writing the uncapped diff artifact to disk and advertising its path for direct file inspection when truncated.
- AC2: When `steps.4.gates.test` records a passing test gate whose recorded tree fingerprint matches the current Step 5 tree, the system shall include that gate pass summary in the judge prompt and instruct the judge to rely on it instead of rerunning the full test suite, allowing affected or targeted suites only.
- AC3: If the Step 4 test gate record is missing, not passing, lacks a tree fingerprint, or its fingerprint differs from the current Step 5 tree, then the system shall mark gate reuse unavailable and instruct the judge to run the required tests instead of reusing stale evidence.
- AC4: When the Step 7 review round-1 report contains no must-fix findings (no open `critical` or `warning` findings; `blockingCount === 0` and `passed === true`), the system shall complete Step 7 after round 1 without dispatching a fixer or starting round 2, treating `info` and `suggestion` findings as advisory.
- AC5: When the Step 7 review round-1 report contains at least one must-fix finding (`critical` or `warning`; `blockingCount > 0` and `passed === false`), the system shall preserve the existing fixer dispatch, scoped fix commit, and round-2 re-review path.
- AC6: The system shall keep the Step 5 score threshold, judge verdict schema, and per-AC verdict format unchanged.
- AC7: While a run is in turbo mode, the system shall keep Steps 5 and 7 skipped with reason `turbo` and shall not build a judge prompt or execute the review loop.
- AC8: The system shall record in the Step 4 test gate result a deterministic tree fingerprint of the tested tree so a later tree change invalidates judge gate reuse.
- AC9: The test suite shall pin capped-only judge prompt contents (uncapped text absent, truncation marker present, uncapped artifact on disk), gate-record reuse on an identical passed tree, fail-closed fallback for missing, non-passing, and mismatched gate records, clean-round-1 early stop, must-fix round continuation, and unchanged turbo behavior.

## Invariants & Edge Cases

- Producers: `runVerificationGates` in `sdw_run.cjs` produces `steps.4.gates.test` including the tree fingerprint and existing scope/selection fields; Step 5 capture produces the gate-reuse descriptor and the capped/uncapped judge artifacts; `score_evaluator.cjs` produces the judge prompt and envelope; `review_evaluator.cjs`/`sdw_run.cjs` produce the must-fix predicate and Step 7 completion state; Step 7 review report producers (`sdw-code-review` CLI and subagent `review submit`) produce `passed`, `blockingCount`, and severity-tagged findings.
- Consumers: the Step 5 fresh-context judge, command-mode judge, and host-mode prompt reader consume the capped diff and gate-reuse instructions; `cmdReviewSubmit` and the Step 7 CLI loop consume the must-fix predicate; existing scoring, review, split-judge, and turbo tests consume the prompt builders and report validators.
- Ordering keys: gate reuse compares only the recorded tree fingerprint against the current tree fingerprint at Step 5 capture; findings order and reports remain unchanged; Step 7 round counters advance only after a must-fix fixer commit and never advance on an advisory-only round 1. No wall-clock timestamps decide reuse or early stop.
- Legacy data: run states written before this change have no gate tree fingerprint, so Step 5 treats them as reuse-unavailable and falls back to instructing the judge to run tests; legacy reports without severity fields are handled through existing validation (`blockingCount`/`passed`) without weakening contradictions; turbo states keep their existing skipped Steps 5/7.
- Multi-attempt and failure-after-success sequences: a Step 5 re-run after a re-implementation loop recomputes the current tree fingerprint and can reuse a fresh passing Step 4 gate only when fingerprints match; a judge timeout/submission reuse path keeps existing behavior; a Step 7 round-1 must-fix round that fixes all findings completes after round 2; a round-1 clean report never writes a fix commit or dispatches a fixer even after resume; failed gates never become reusable evidence.

### Negative scenarios

- Judge prompt with a truncated diff: expect capped diff text plus truncation marker and uncapped artifact path only; never expect beyond-cap uncapped text embedded in the prompt.
- Step 4 test gate recorded on tree A but Step 5 runs on changed tree B: expect reuse marked unavailable with a mismatch reason and the judge instructed to run required tests.
- Legacy run state with `steps.4.gates.test = { status: 'passed', exitCode: 0 }` and no fingerprint: expect fail-closed reuse-unavailable behavior, not a claim that tests passed on the current tree.
- Missing or failed `steps.4.gates.test`: expect the judge prompt to state reuse is unavailable and require tests; expect no fabricated pass evidence.
- Step 7 round-1 report containing only `info`/`suggestion` findings: expect Step 7 completed after round 1, no fixer envelope, no fix commit, and no round-2 prompt.
- Step 7 round-1 report containing a `critical` or `warning` finding: expect fixer dispatch, scoped fix commit, round-2 review, and the existing max-iteration failure path if unresolved.
- Turbo run: expect Steps 5 and 7 skipped with reason `turbo` and no judge prompt or review loop side effects.

### Validation

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00177-us-272-perf-sdw-run-slim-judge-review-loop.md` exits 0 and prints `PASS`.
- `node --test tests/sdw_00177_judge_review_slim.test.cjs` passes after step 6.
- `node --test tests/sdw_run_scoring.test.cjs tests/sdw_fresh_context_judge.test.cjs tests/sdw_split_judge_truncated_diff.test.cjs` passes after step 6.
- `node --test tests/sdw_run_turbo.test.cjs tests/sdw_batch_turbo.test.cjs` passes after step 5/6.
- `npm test` passes.
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exits 0 with all skills valid and 0 violations.

## Memory Reconciliation

- Consulted: `memo bootstrap` returned active decisions (`branch-deletion-never-touches-long-lived-branches`, `refine-model-subq-savant-adequate`, `affected-tests-enchances-runalltests`, `parallel-dag-small-work-threshold`) and no active traps; none cover judge gate-record reuse or Step 7 clean-round early stop.
- Fixed by this spec: n/a because no consulted trap describes a defect in Step 5 judge prompt reuse or Step 7 review early exit.
- Not fixed: n/a because no consulted trap applies.

<!-- Decision Gate: [state_persistence] -> (Recommended) Persist to .sdw/state/{runId}.state.json -->
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.r
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
