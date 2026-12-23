# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00118-us-162-review-loop-proactive-same-class
- **Run ID:** run-1797167237933-00118-us-162-review-loop-proac
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-13T13:07:18.738Z

## Harness Reload

- **Previous Slug:** 00122-us-173-retro-retro-104-pin-worker-envir
- **Changed Files:**
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-run/scripts/implementation_runner.cjs`
  - `skills/sdw-run/scripts/review_evaluator.cjs`
  - `skills/sdw-run/scripts/score_evaluator.cjs`
  - `skills/sdw-run/scripts/worker_environment.cjs`
- **At Head:** c11db5eb47112bea942426b16c27dd7a88eefa31

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Establish deterministic architectural standards, test criteria, and automated verification boundaries for Review loop: proactive same-class sweep in fixer prompts + defect-class hint in reviewer prompts (prompt/protocol only).
- **Test Plan:** Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- **Target Files:**
  - `skills/sdw-run/scripts/fault_injection.cjs`
  - `.github/agentic-code-reviewers-prompt.md`
  - `skills/sdw-run/scripts/review_evaluator.cjs`
  - `skills/sdw-ship-pr/references/ship_protocol.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`

## Refined Spec Snapshot

```markdown
---
id: "162"
slug: 00118-us-162-review-loop-proactive-same-class
title: "Review loop: proactive same-class sweep in fixer prompts + defect-class hint in reviewer prompts (prompt/protocol only)"
source: github
sourceIssue: 162
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/162
type: feature
status: ready-to-implement
specDate: 2026-12-13
---
# Specification — Review loop: proactive same-class sweep in fixer prompts + defect-class hint in reviewer prompts (prompt/protocol only)

## Description

## Summary

Add one bounded instruction to the fixer prompts used by the review loops: after fixing the reported finding, proactively sweep the same function/area for other shapes of the same defect class, fix in-fence gaps with regression tests, and list the shapes considered in the evidence summary. Add a matching one-line instruction to reviewer prompts: name the defect class and sibling shapes probed, so the fixer sweeps the right neighborhood. No new config, no new CLI, no scoring changes — prompt and protocol text only.

## Evidence (spec 00116 / PR #161, 2026-12-13)

Four successive CI review threads on one detection function in `skills/sdw-run/scripts/fault_injection.cjs`, one shape per round:

1. Module-resolution load failures counted as detected (thread 1, PR-local review round 1 had already fixed the top-level-require shape).
2. Syntax/load-time failures counted as detected.
3. Module-resolution failure inside a named test body counted as detected.
4. Malformed catalog fields (`timeoutMs: "abc"`, `expectTest: 0`) silently dropped instead of invalid.

Each fixer fixed exactly the named shape, correctly. When the third fixer was briefed to sweep the same defect class proactively (enumerate shapes: load vs in-body, syntax vs module vs generic throw, timeouts, empty output, pin variants), it found and fixed an additional gap in the same pass (generic file-level load failures counted as detected) that CI would otherwise have caught in round 4. The loop cost is one CI round per unconsidered shape; the sweep collapses most of them into the first fix.

Related prior work: spec 00105 (#141) already added a post-fix producer/consumer re-audit to the Step 7 fixer brief (`buildFixerPrompt` in `review_evaluator.cjs`). This issue is the complementary half: sibling *shapes of the defect itself*, and it applies the same idea to PR-thread fixers in `sdw-ship-pr` convergence, which today have no prompt contract at all (host-dispatched briefs vary). Do not duplicate or weaken the 00105 re-audit; extend alongside it.

## Proposed change (keep it small)

1. **Fixer prompt clause** (Step 7 `buildFixerPrompt`, and the ship-pr PR-thread fixer guidance in `ship_protocol.md`): one short paragraph: "After fixing the reported finding, sweep the same function/area for other shapes of the same defect class: enumerate the variants you considered, fix any in-fence gap with a regression test, and list the shapes considered in your evidence summary. Out-of-fence suspicions are noted in the summary, not fixed."
2. **Reviewer prompt clause** (Step 7 reviewer prompt generation + CI review prompt guidance): "For each finding, name its defect class and the sibling shapes you probed in the same area, so the fixer sweep starts from your map instead of rediscovering it."
3. **Protocol sync:** one short paragraph each in `orchestrator_protocol.md` (Step 7 fix loop) and `ship_protocol.md` (PR-thread handling): the sweep is bounded to the changed function/area and the same defect class; it is not an open-ended refactor license; fence rules still win.

## Acceptance criteria (draft for the imported spec)

- Criterion 1: The system shall embed the same-class sweep instruction in Step 7 fixer prompts, requiring a shapes-considered list in fix evidence summaries.
- Criterion 2: The system shall embed the sweep instruction in `sdw-ship-pr` PR-thread fixer guidance (`ship_protocol.md`), with the same bounded scope.
- Criterion 3: The system shall embed the defect-class/sibling-shapes instruction in reviewer prompt generation for Step 7 and the CI review prompt guidance shipped in `.github/agentic-code-reviewers-prompt.md` (or record why the CI prompt is runner-owned and out of scope here).
- Criterion 4: Sweep fixes shall remain fence-bound: in-fence gaps get regression tests; out-of-fence suspicions are summary notes only; no new config keys, CLI surface, or scoring changes.
- Criterion 5: Tests shall assert the sweep wording exists in generated fixer/reviewer prompts and protocol docs; full suite (`npm test` on Node 22) passes.

## Out of scope

- Open-ended whole-file or whole-repo audits during fix rounds.
- Reviewer or fixer model changes, effort bumps, or new sweep tooling/CLI.
- Rewriting the 00105 re-audit requirement (this complements it).
- Guaranteeing zero CI rounds: the sweep reduces shape-by-shape loops, it does not promise the reviewer finds nothing new.

## Notes

- Import later as its own spec. Implementation surface: `skills/sdw-run/scripts/review_evaluator.cjs` (fixer/reviewer prompt builders), `skills/sdw-ship-pr/references/ship_protocol.md`, `skills/sdw-run/references/orchestrator_protocol.md`, possibly `.github/agentic-code-reviewers-prompt.md`, plus prompt-content tests.
- Motivating incident: PR #161 threads `PRRT_kwDOVPKGU87Dbdfv`, `PRRT_kwDOVPKGU87Dbf7z`, `PRRT_kwDOVPKGU87Dbh4f`, `PRRT_kwDOVPKGU87Dblod`.


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for Review loop: proactive same-class sweep in fixer prompts + defect-class hint in reviewer prompts (prompt/protocol only).

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall embed the same-class sweep instruction in Step 7 fixer prompts, requiring a shapes-considered list in fix evidence summaries.
- AC2: The system shall embed the sweep instruction in `sdw-ship-pr` PR-thread fixer guidance (`ship_protocol.md`), with the same bounded scope.
- AC3: The system shall embed the defect-class/sibling-shapes instruction in reviewer prompt generation for Step 7 and the CI review prompt guidance shipped in `.github/agentic-code-reviewers-prompt.md` (or record why the CI prompt is runner-owned and out of scope here).
- AC4: The system shall keep sweep fixes fence-bound, with regression tests for in-fence gaps, summary notes only for out-of-fence suspicions, and no new config keys, CLI surface, or scoring changes.
- AC5: The system shall pass the full test suite (`npm test` on Node 22), with tests asserting the sweep wording exists in generated fixer/reviewer prompts and protocol docs.

## Invariants & Edge Cases

<!-- sdw-spec-import-scaffold: replace each prompt below with filled facts, or state n/a because <reason> -->
- Producers: name every known producer of each touched field, symbol, or state file (including other skills), or state `n/a because ...` when none applies.
- Consumers: name every known consumer of each touched field, symbol, or state file (including other skills), or state `n/a because ...` when none applies.
- Ordering keys: name the ordering keys selection logic depends on (timestamps, mtimes, sequence fields) and how ties or stale values are handled, or state `n/a because ...`.
- Legacy data: describe legacy on-disk data written before this change and how it is read or handled, or state `n/a because ...`.
- Multi-attempt and failure-after-success sequences: describe multi-attempt sequences, failure after success/completion, and read-only inputs, or state `n/a because ...`.

## Notes

- Imported from github as item #162.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00118-us-162-review-loop-proactive-same-class |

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
