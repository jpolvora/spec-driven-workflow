---
id: "350"
slug: 00219-us-350-fix-sdw-retro-aggregate-local-st
title: "fix(sdw-retro): aggregate local Step 7 code-review rounds and findings"
source: github
sourceIssue: 350
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/350
type: bugfix
status: implemented
specDate: 2026-12-23
---
# fix(sdw-retro): aggregate local Step 7 code-review rounds and findings

Goal: Make `sdw-retro` report the local subagent code-review loop accurately from `steps.7.output.codeReview.rounds`, instead of reading only the final round's `steps.7.output.findings` and the CI convergence counter.

Why: In run `run-1798023891108-00218-feat-sdw-yolo-add-sdw-yo` the automatic retro reported `Review iterations: 0`, `Review rounds: 2`, and `Review findings total: 0`, while `steps.7.output.codeReview.rounds` actually recorded 7 round entries, 12 findings across six blocking rounds, and five fix commits before passing at round 6. The report called a heavily repaired delivery smooth because `retro.cjs` reads `state.reviewIteration` (never incremented, 0), `steps.8.output.reviewConvergence.rounds` (the CI thread loop, 2), and only the final `steps.7.output.findings` (empty after the pass).

User-visible change: Retrospective JSON and Markdown reports show the real local code-review round count, local remediation iterations, CI convergence rounds as a separate counter, and every finding from every local review round with an exact state reference.

Scope: `skills/sdw-retro/scripts/retro.cjs` signal collection and Markdown rendering, `skills/sdw-retro/references/retro_protocol.md` signal table, and retro tests. It covers local subagent review rounds and CI convergence counters separately; it does not change review execution, scoring, or delivery behavior.

Out of scope: Changing Step 7 review/fix behavior or files, modifying `sdw-batch` follow-up policy, re-evaluating historical report files on disk, or changing the candidate validator contract.

Human-owned decisions: None. Signal names and sources follow the stored run-state schema; CI convergence stays a distinct counter.

## Implementation Plan

### Design Intent

Read local review history from the single authoritative state path that Step 7 already writes, `steps.7.output.codeReview.rounds`, and keep CI thread convergence (`steps.8.output.reviewConvergence.rounds`) as its own counter. Preserve legacy run states that only have `steps.7.output.findings` so old reports remain readable, and never fabricate findings for malformed or missing round entries.

### Prior Work Sweep

- `skills/sdw-retro/scripts/retro.cjs:845-852` computes `reviewIterations` from `state.reviewIteration`, `reviewRounds` from `steps.8.output.reviewConvergence.rounds`, and sums them into `retries.total`; `state.reviewIteration` stays 0 on subagent review runs.
- `skills/sdw-retro/scripts/retro.cjs:899-930` reads only `steps.7.output.findings` and normalizes `finding.path`; local review reports store findings under `codeReview.rounds[i].report.findings` using `file` (for example CR-001 `file: skills/sdw-router/scripts/sdw_router.cjs`), and the final round is empty after a pass.
- `skills/sdw-retro/scripts/retro.cjs:1063-1066` renders retry lines and `:1097-1103` renders findings; `skills/sdw-retro/references/retro_protocol.md:127,131` documents the current `retries` and `reviewFindings` sources.
- Run 00218 state: `steps.7.output.codeReview.rounds` has 7 entries with round numbers `[1,2,3,4,5,5,6]`, 12 findings total (blocking counts `2,1,1,1,1,1,0`), and `steps.8.output.reviewConvergence.rounds` is 2.
- Tests: `tests/sdw_retro.test.cjs:36-104` builds state fixtures with `steps.7.output.findings` and step 8 convergence; `tests/sdw_retro_events.test.cjs:545-549` constructs a synthetic report with `retries` and `reviewFindings`; no existing test covers multi-round local review aggregation.
- Memory consult (2026-12-23): `sdw-memory query "sdw-retro review rounds findings codeReview rounds signal protocol"` returned general constitution and retro history hints plus unrelated traps `ship-pr-needs-gh-json-checks` and `sdw-spec-import-duplicate-ac-section`; no active record conflicts with these signal names.

### Ordered Steps

1. **Aggregate local round counters in `collectSignals()`.** In `skills/sdw-retro/scripts/retro.cjs`, read `steps.7.output.codeReview.rounds` when it is an array. Set `retries.reviewRounds` to the number of local round entries, `retries.reviewIterations` to the number of local rounds whose report has `blockingCount > 0`, and add `retries.ciReviewRounds` from `steps.8.output.reviewConvergence.rounds` (0 when absent). Keep `retries.total` counting score iterations, local remediation iterations, CI convergence rounds, and dispatch abandonments once each. When no local rounds array exists, keep legacy `state.reviewIteration` as `reviewIterations`, set `reviewRounds` to 0, and keep CI rounds in `ciReviewRounds`. Do not conflate local and CI counters.
   Done when: a multi-round fixture produces local round count, remediation count, and separate CI count; a legacy fixture without `codeReview.rounds` still resolves `reviewIterations` from `state.reviewIteration`.

2. **Aggregate all local findings without losing round references.** When `codeReview.rounds` exists, traverse each round's `report.findings` array and emit one normalized finding per entry with `id`, `severity`, `path` (`finding.path || finding.file`), `line`, `status`, `round`, and `ref: "#steps.7.output.codeReview.rounds[<roundIndex>].report.findings[<findingIndex>]"`. Compute `reviewFindings.total`, `open`, `bySeverity`, and `blockingCount` (sum of each round report's numeric `blockingCount`, falling back to final `steps.7.output.blockingCount` when no round values exist). Skip malformed/missing round reports without throwing. When no `codeReview.rounds` array exists, keep the existing `steps.7.output.findings` path and refs. Do not drop legacy findings or overwrite existing report files.
   Done when: the run-00218 shape yields 12 aggregated findings with `file` paths resolved, distinct round refs, and severity counts; a legacy state keeps its current one-finding signal.

3. **Render local and CI counters distinctly in Markdown.** Update `renderMarkdown()` to print local review iterations, local review rounds, CI review rounds, and aggregated finding totals/summary lines; include each finding's round when present while preserving existing line formats for legacy entries. Default missing new fields in hand-built report fixtures to 0 so `renderMarkdown()` stays safe. Do not merge local review counters with CI review counters.
   Done when: the Markdown report shows `Review rounds: 7` and `CI review rounds: 2` for the run-00218 fixture and lists all aggregated findings with refs; the synthetic report fixture in `tests/sdw_retro_events.test.cjs` renders without new required fields.

4. **Document the signal contract.** Update the `retries` and `reviewFindings` rows in `skills/sdw-retro/references/retro_protocol.md` to name local `codeReview.rounds` sources, `ciReviewRounds`, and the `file`/`path` finding normalization. Do not exceed this step's scope.
   Done when: the protocol table matches implemented fields and cites the local versus CI distinction.

5. **Add regression tests.** Add `tests/sdw_retro_review_rounds.test.cjs` (or extend `tests/sdw_retro.test.cjs`) with a multi-round fixture matching run 00218 (7 entries, 12 findings including `file` keys, blocking counts, CI rounds 2), a legacy fixture without `codeReview.rounds`, and a malformed-round fixture. Assert JSON fields, refs, Markdown lines, and no crash. Do not weaken existing retro assertions.
   Done when: `node --test tests/sdw_retro_review_rounds.test.cjs tests/sdw_retro.test.cjs tests/sdw_retro_events.test.cjs` passes under Node 22 and `npm test` passes.

### Exact files and symbols

- `skills/sdw-retro/scripts/retro.cjs` (`collectSignals()` around line 806, `renderMarkdown()` around line 1027)
- `skills/sdw-retro/references/retro_protocol.md` (Signals table lines 126-138)
- `tests/sdw_retro_review_rounds.test.cjs` (new) and existing `tests/sdw_retro.test.cjs`, `tests/sdw_retro_events.test.cjs`

### Acceptance Criteria

- AC1: When a run state contains `steps.7.output.codeReview.rounds`, the system shall derive `retries.reviewRounds` from the local round entries and expose CI convergence as a separate `retries.ciReviewRounds` field.
- AC2: When local round reports contain findings, the system shall aggregate every finding across all rounds into `reviewFindings` with id, severity, path or file, line, round, and an exact `#steps.7.output.codeReview.rounds[i].report.findings[j]` reference.
- AC3: If a run state has no `steps.7.output.codeReview.rounds` array, then the system shall preserve legacy signal derivation from `steps.7.output.findings` and `state.reviewIteration`.
- AC4: The system shall render local review iterations, local review rounds, CI review rounds, and aggregated finding totals separately in the Markdown retrospective report.
- AC5: The system shall include regression tests for multi-round aggregation, legacy fallback, and malformed or missing round reports without failing the retro command.

## Invariants & Edge Cases

- Producers: `sdw-run` writes `steps.7.output.codeReview.rounds` and `steps.8.output.reviewConvergence` in run state; `sdw-retro` consumes them read-only.
- Consumers: `sdw-retro` Markdown/JSON reports, operators reading retro reports, and tests; `sdw-batch` reads only `candidates`, not these signal fields.
- Ordering keys: round entries preserve stored array order and finding refs use the stored array indexes; no re-sorting or deduplication across rounds because the same finding id can recur in different rounds.
- Legacy data: run states without `codeReview.rounds` keep the old `steps.7.output.findings` and `state.reviewIteration` behavior; missing `steps.8` convergence yields `ciReviewRounds: 0`.
- Multi-attempt and failure-after-success sequences: a passed final round with empty findings still reports earlier round findings; malformed/missing round reports are skipped without throwing; repeated retro runs are idempotent and read-only.

### Negative scenarios

- If local `reviewRounds` is populated from CI `reviewConvergence.rounds` instead of local round entries, then AC1 verification fails.
- If findings stored with `file` are dropped or refs point only to final `steps.7.output.findings`, then AC2 verification fails.
- If a legacy state without `codeReview.rounds` loses its existing finding signal, then AC3 verification fails.
- If the Markdown report merges or omits either review counter, then AC4 verification fails.
- If a malformed round report crashes `sdw-retro`, then AC5 verification fails.

### Validation commands

- `node --test tests/sdw_retro_review_rounds.test.cjs tests/sdw_retro.test.cjs tests/sdw_retro_events.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00219-us-350-fix-sdw-retro-aggregate-local-st.md`
- `node skills/sdw-rules/scripts/sdw_rules.cjs audit-spec .sdw/specs/00219-us-350-fix-sdw-retro-aggregate-local-st.md`
- `npm test`

## Memory Reconciliation

- Consulted: `sdw-memory query "sdw-retro review rounds findings codeReview rounds signal protocol"` returned general constitution and retro history hints plus unrelated traps `ship-pr-needs-gh-json-checks` and `sdw-spec-import-duplicate-ac-section`; no active record conflicts with the new sources.
- Fixed by this spec: the retro report under-reporting local Step 7 review rounds and findings for run 00218 and future subagent-review runs.
- Not fixed: duplicate Step 7 round records and overwritten report artifacts remain separate issue #351, and monitor lifecycle ingestion remains a separate enhancement.
