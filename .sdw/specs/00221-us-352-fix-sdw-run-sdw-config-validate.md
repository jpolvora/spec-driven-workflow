---
id: "352"
slug: 00221-us-352-fix-sdw-run-sdw-config-validate
title: "fix(sdw-run,sdw-config): validate activeProfile models against executing harness and record model fallback"
source: github
sourceIssue: 352
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/352
type: feature
status: draft
specDate: 2026-12-23
---

# fix(sdw-run,sdw-config): validate activeProfile models against executing harness and record model fallback

Goal: Deliver fix(sdw-run,sdw-config): validate activeProfile models against executing harness and record model fallback as described in this specification.
Why: fix(sdw-run,sdw-config): validate activeProfile models against executing harness and record model fallback needs a clear specification that a reviewer can decide on quickly.
User-visible change: Reviewers read the human prose first; implementers follow the Implementation Plan below.
Scope: The work described in ## Description and the Implementation Plan steps below.
Out of scope: topics outside 00221-us-352-fix-sdw-run-sdw-config-validate.
Human-owned decisions: Confirm the scope boundaries and any open questions marked for a human decision below.

## Description

# fix(sdw-run,sdw-config): validate activeProfile models against executing harness and record model fallback

## Goal

A dispatch shall not silently request a model the executing harness cannot run, and any host-substituted session model shall be recorded in run/judge attribution instead of reporting the unavailable configured model.

## Evidence (run 00218)

- Run: `run-1798023891108-00218-feat-sdw-yolo-add-sdw-yo`, spec `00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip`.
- Every prompt in the run declares `Harness: antigravity` while resolved models use the `opencode-go/*` provider (for example `opencode-go/muse-ember-1.1`, judge `opencode-go/subq-savant-1.4-free`).
- `steps.5.output.judge.notes` states: `Requested judge model opencode-go/subq-savant-1.4-free was unavailable in Antigravity CLI; ran on inherited session model.` The 10/10 score was therefore produced by an unrecorded substituted model while prompt metadata claims the configured model.
- Shared workspace `.sdw/config.json` had `activeProfile: opencode` (changed by commit `f09986c8`) while the run executed under Antigravity. A new `AGENTS.md` rule from commit `93828cb5` now instructs each harness to set `activeProfile` manually, but no runtime validation or fallback attribution exists and concurrent harness sessions can race on shared config.

## Expected change

1. Validate resolved profile models against the detected executing harness before dispatch, with an actionable warning/error naming the mismatched profile, model, and harness.
2. Preserve explicit overrides and existing profiles; any profile/config mutation must pass `node skills/sdw-config/scripts/sdw_config.cjs check`.
3. When the host falls back to an inherited session model, record the actual model/fallback in run state and judge metadata rather than attributing the result to the requested unavailable model.
4. Add regression tests for same-harness profiles, mismatched profiles, explicit overrides, and fallback recording.

Scope: `skills/sdw-config/scripts/sdw_config.cjs`, `skills/sdw-run/scripts/harness_adapters.cjs`, `skills/sdw-run/scripts/prompt_templates.cjs`, `skills/sdw-run/scripts/score_evaluator.cjs`, config/run tests.


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for fix(sdw-run,sdw-config): validate activeProfile models against executing harness and record model fallback.

## Implementation Plan

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

### Steps

1. Author the Area 1 prose and Area 2 brief from the Acceptance sketch below, keeping normative criteria only in Area 2.
   Done when: `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` passes after refine authoring.
2. Replace the Acceptance sketch with EARS criteria under ## Acceptance Criteria.
   Done when: authoring validation passes with the authored criteria in place.

Exact files and symbols: skills/sdw-spec/scripts/validate_spec.cjs `validate()`, skills/sdw-spec/scripts/spec_creator.cjs `synthesizeCanonicalSpec()`, skills/sdw-spec/references/spec_standard.md section 3.

Invariants & Edge Cases: cover producers, consumers, ordering keys, legacy data, and multi-attempt sequences in the sections below, or state n/a because <reason> where a topic does not apply.
Negative scenarios: cover failing and rejected cases under ## Validation & Observation Notes below.
Validation commands:

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Acceptance sketch


## Acceptance Criteria

## Invariants & Edge Cases

<!-- sdw-spec-import-scaffold: replace each prompt below with filled facts, or state n/a because <reason> -->
- Producers: name every known producer of each touched field, symbol, or state file (including other skills), or state `n/a because ...` when none applies.
- Consumers: name every known consumer of each touched field, symbol, or state file (including other skills), or state `n/a because ...` when none applies.
- Ordering keys: name the ordering keys selection logic depends on (timestamps, mtimes, sequence fields) and how ties or stale values are handled, or state `n/a because ...`.
- Legacy data: describe legacy on-disk data written before this change and how it is read or handled, or state `n/a because ...`.
- Multi-attempt and failure-after-success sequences: describe multi-attempt sequences, failure after success/completion, and read-only inputs, or state `n/a because ...`.

## Notes

- Imported from github as item #352.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00221-us-352-fix-sdw-run-sdw-config-validate |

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

## Memory Reconciliation

- Consulted: name the memory traps consulted while authoring this specification, or state `n/a because <reason>` when none applies.
- Fixed by this spec: name each consulted trap this specification fixes and will forget at delivery on run evidence, or state `n/a because <reason>` when none applies.
- Not fixed: name each consulted trap this specification does not fix, or state `n/a because <reason>` when none applies.
