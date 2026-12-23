# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00119-us-170-retro-retro-101-formalize-split
- **Run ID:** run-1797171077772-00119-us-170-retro-retro-101-f
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-13T14:11:18.554Z

## Harness Reload

- **Previous Slug:** 00120-us-171-retro-retro-102-sdw-run-resume-m
- **Changed Files:**
  - `skills/sdw-run/SKILL.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
- **At Head:** 3735193b1fdb717f20e20f3a5ac86bc58ce93a77

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Establish deterministic architectural standards, test criteria, and automated verification boundaries for Retro RETRO-101: formalize split-judge completion for truncated Step 5 diffs.
- **Test Plan:** Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- **Target Files:**
  - `.sdw/state/retro-session-batch-1797144572858.md`

## Refined Spec Snapshot

```markdown
---
id: "170"
slug: 00119-us-170-retro-retro-101-formalize-split
title: "Retro RETRO-101: formalize split-judge completion for truncated Step 5 diffs"
source: github
sourceIssue: 170
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/170
type: feature
status: ready-to-implement
specDate: 2026-12-13
---
# Specification — Retro RETRO-101: formalize split-judge completion for truncated Step 5 diffs

## Description

Retro candidate RETRO-101 (severity: high, category: automated-check) from sdw-retro over batch `batch-1797144572858` (run `run-1797163531117-00106-…`, captured transcript `.sdw/state/retro-session-batch-1797144572858.md`).

**Observed:** The Step 5 judge diff is hard-capped at 120000 bytes (`score_evaluator.cjs`). On spec 00105 (122439+ byte diff across the batch) the judge correctly followed its prompt ("judge only what is visible") and scored 5/10 with AC1/AC5/AC6 `failed` solely because their hunks were beyond the truncation point. Submitting that verdict would have entered the re-implementation loop, which cannot fix invisibility (the cumulative diff only grows). The host improvised a supplementary fresh judge fenced to the AC1/AC5/AC6 subset diff and merged verdicts mechanically to reach an honest 10/10. Spec 00106's judge also hit truncation (139666 bytes) and had to corroborate truncated regions read-only. The workaround is sound but undocumented: every future large-diff spec reinvents it (or fails unfairly).

**Evidence:** `.sdw/state/retro-session-batch-1797144572858.md#L13` (00105 split-judge episode), `#L21` (00106 truncation corroboration). Invariants touched: judge diff byte cap, per-criterion verdict coverage, score derivation. Known consumers: `score_evaluator.cjs`, orchestrator protocol Step 5, batch item judging.

**Expected:** The protocol formalizes split-judge completion: when `diffTruncated` is true, the host may dispatch supplementary fresh-context judge(s) fenced to disjoint criterion subsets with their subset diffs, then merge verdicts mechanically (each criterion judged once, by a fresh judge) before `score submit`. The merged verdict notes record the split. No criterion may be host-judged.

**Proposed change (spec route):** Author the spec and implement through sdw-run: document the split-judge completion procedure in `orchestrator_protocol.md` Step 5 and the judge prompt guidance in `score_evaluator.cjs`; optionally have the judge bundle emit per-criterion subset diffs when truncated. Add a regression test with a >120000-byte fixture diff proving the documented procedure path (subset verdicts merge to a valid score-submit verdict).


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for Retro RETRO-101: formalize split-judge completion for truncated Step 5 diffs.

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall deliver requirements for remote work item #170: Retro RETRO-101: formalize split-judge completion for truncated Step 5 diffs

## Invariants & Edge Cases

<!-- sdw-spec-import-scaffold: replace each prompt below with filled facts, or state n/a because <reason> -->
- Producers: name every known producer of each touched field, symbol, or state file (including other skills), or state `n/a because ...` when none applies.
- Consumers: name every known consumer of each touched field, symbol, or state file (including other skills), or state `n/a because ...` when none applies.
- Ordering keys: name the ordering keys selection logic depends on (timestamps, mtimes, sequence fields) and how ties or stale values are handled, or state `n/a because ...`.
- Legacy data: describe legacy on-disk data written before this change and how it is read or handled, or state `n/a because ...`.
- Multi-attempt and failure-after-success sequences: describe multi-attempt sequences, failure after success/completion, and read-only inputs, or state `n/a because ...`.

## Notes

- Imported from github as item #170.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00119-us-170-retro-retro-101-formalize-split |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Deterministic command execution logs and structured console progress reports.
- Non-zero exit codes returned upon validation or verification failures.

### Negative & Failing Test Scenarios

- Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```
