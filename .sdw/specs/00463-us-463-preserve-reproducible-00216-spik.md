---
id: "463"
slug: 00463-us-463-preserve-reproducible-00216-spik
title: "Preserve reproducible 00216 spike contextChecks evidence"
source: github
sourceIssue: 463
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/463
type: feature
status: implemented
specDate: 2026-12-27
---
# Preserve reproducible 00216 spike contextChecks evidence

**Goal:** Make the one-harness spike evidence claimed by `docs/00216-context-compaction-feasibility.md` auditable from committed artifacts by preserving or reproducing the recorded `contextChecks` entries that show the check, compaction request, resume, and at-most-once recheck.

**Why:** Post-verify of spec `00216-us-342-feat-sdw-run-brainstorm-native-h` found that section 4 of `docs/00216-context-compaction-feasibility.md` claims the spike observed `resume-entry` recording `validation: "valid"`, `action: "compact_requested"`, `compactionRequested: true`, `contextPercent: 72`, `thresholdPercent: 50`, and a native command from the host answer, followed by a `run-entry` recheck recording `already-compacted-this-crossing` and a resumed run exit `0`. However, the only committed 00216 run state (`run-1798106870092-00216-us-342-feat-sdw-run-brai.state.json`) has `status: "paused"`, `currentStep: 8`, and `contextChecks: null`, and no committed state or evidence artifact contains those `contextChecks` entries. Spec AC4 requires the spike to record the check, request native compaction through the host response contract, and continue from on-disk run state; without a preserved artifact the AC4 evidence is not reproducible.

**User-visible change:** Maintainers can inspect committed spike evidence showing the recorded context checks and resume behavior, and the feasibility study's claims match that artifact.

**Scope:** Committed spike evidence artifact or fixture plus the spike-evidence section of `docs/00216-context-compaction-feasibility.md`; no production behavior change.

**Out of scope:** Enabling context compaction by default, changing checkpoint hook behavior, or implementing the go/no-go feature spec.

**Human-owned decisions:** None - preserve or re-run an isolated spike fixture that records the existing documented cycle and reference it from the feasibility study.

## Implementation Plan

### Prior Work Sweep

Inspected merged tree `a016ede2`, the 00216 run state (`status: "paused"`, `currentStep: 8`, `contextChecks: null`), and the 00216 state artifact directory; searched the repository for `contextChecks` and `compactionRequested` and found claims only in docs and code, with no recorded check entries in committed state. Read `docs/00216-context-compaction-feasibility.md` section 4 and spec AC4. Queried SDW memory: no conflicting spec or trap.

### Ordered Steps

1. Reproduce or preserve an isolated spike fixture that runs the documented `--context-answer` resume cycle with `contextPercent: 72`, captures the recorded `resume-entry` and `run-entry` checks, and retains completed task, score, and delivery progress.
   - Done when: a committed evidence file shows `compactionRequested: true` on the threshold crossing and `already-compacted-this-crossing` on the recheck, with preserved task/score/delivery fields.
2. Reference the committed evidence artifact from section 4 of `docs/00216-context-compaction-feasibility.md` and align any conflicting run-state statement with what is committed.
   - Done when: the feasibility study points to an existing artifact and AC4 claims are reproducible.

### Exact Files and Symbols

- `docs/00216-context-compaction-feasibility.md` (section 4 spike evidence)
- Committed spike evidence artifact under `docs/` or `.sdw/state/00216-.../` (or a test fixture produced by the spike command)

### Acceptance Criteria

- AC1: When the committed spike evidence artifact is inspected, the system shall show a recorded `compact_requested` entry with `contextPercent: 72`, `thresholdPercent: 50`, and the host-supplied `nativeCompactionCommand`.
- AC2: When the spike resume continues on the same step, the committed evidence shall show a follow-up check with reason `already-compacted-this-crossing` and `compactionRequested: false`.
- AC3: When the spike finishes, the committed evidence shall preserve the prior completed task, score, and delivery progress without rewinding or re-dispatching completed work.
- AC4: When `docs/00216-context-compaction-feasibility.md` section 4 is read, the system shall ensure every referenced evidence artifact exists in the repository.

## Invariants & Edge Cases

- **Producers & consumers:** The host response contract supplies the answer; `sdw-run` records it in state; maintainers consume the evidence artifact to audit AC4.
- **Ordering keys:** The threshold-crossing entry is recorded at `resume-entry` before the same-step recheck records `already-compacted-this-crossing`.
- **Legacy data:** Run states without `contextChecks` remain valid; the evidence fixture must not rewrite production run states.
- **Multi-attempt/failure-after-success sequences:** A repeated above-threshold answer on the same step must record `proceed` without a second compaction request.

### Negative scenarios

- NS1 (AC1): Evidence that omits the recorded threshold-crossing check must fail AC4 verification.
- NS2 (AC2): A second `compactionRequested: true` on the same step must fail verification.
- NS3 (AC3): Rewinding or re-dispatching the completed task after resume must fail verification.
- NS4 (AC4): A feasibility-study reference to a non-committed temporary file must fail review.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring docs/00216-context-compaction-feasibility.md`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring docs/00216-context-compaction-go-no-go-draft.md`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`

## Memory Reconciliation

- Consulted: SDW memory query during watch-verify returned no conflicting records; evidence captured from merged tree `a016ede2` and 00216 run state inspection.
- Fixed by this spec: n/a (newly filed post-verify follow-up issue).
- Not fixed: n/a.
