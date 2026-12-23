# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00105-us-141-improve-spec-brief-quality-so-im
- **Run ID:** run-1797144572895-00105-us-141-improve-spec-brie
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-13T06:49:33.708Z

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Establish deterministic architectural standards, test criteria, and automated verification boundaries for Improve spec/brief quality so implementation passes review in 1-2 rounds: invariant-rich specs, implementer sweep, adversarial tests, fixer re-audit.
- **Test Plan:** Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- **Target Files:**
  - `skills/sdw-spec/references/spec_standard.md`
  - `skills/sdw-retro/references/candidate_contract.md`
  - `skills/sdw-run/scripts/implementation_runner.cjs`
  - `skills/sdw-run/scripts/review_evaluator.cjs`

## Refined Spec Snapshot

```markdown
---
id: "141"
slug: 00105-us-141-improve-spec-brief-quality-so-im
title: "Improve spec/brief quality so implementation passes review in 1-2 rounds: invariant-rich specs, implementer sweep, adversarial tests, fixer re-audit"
source: github
sourceIssue: 141
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/141
type: feature
status: ready-to-implement
specDate: 2026-12-13
---
# Specification — Improve spec/brief quality so implementation passes review in 1-2 rounds: invariant-rich specs, implementer sweep, adversarial tests, fixer re-audit

## Description

## Summary

Improve SDW skills so specifications carry the invariants, edge cases, and producer/consumer context implementers need to pass delegated review in 1–2 rounds, instead of the reviewer discovering unenumerated behavior round by round. The review/fix loop stays; this issue targets the quality of inputs to implementation (specs, test-author brief, implementer brief, fixer brief), not review removal and not a model swap.

## Evidence (specs 00099–00104, imported GitHub issues #129–#134, run through sdw-batch)

All six specs scored judge 10/10 with the full suite green at every round; no acceptance-criterion misses and no syntax/type defects. Review rounds needed before a clean pass:

| Spec | Issue | Review rounds | Blocking findings were |
|---|---|---|---|
| 00100 | #130 ack-prepare forwarding | 1 (info-only) | none blocking |
| 00102 | #132 fixer fence tests | 1 (clean) | none |
| 00103 | #133 fixer brief schema | 2 | example prefilled `modifiedFiles` sweeping unowned files; brief claimed unenforced gate requirements |
| 00099 | #129 ship-pr convergence | 2 | confirmation settle zero-length on native-watch path; contract docs not updated |
| 00104 | #134 constitution inference | 2 | 3-token leading-phrase cap regressed 4/90 real specs to `general` |
| 00101 | #131 run-state status | 6+ (limit raised 5→7 mid-run) | stale `blockedGate`; display command flipping latest-run selection via mtime, then via `updatedAt`; superseded-error clearing missing legacy/untagged and multi-attempt entries; other writer (sdw-ship-pr) not enumerated; read-only state file crash |

Pattern: blockers are almost never "code does not do what the spec says". They are "spec never named this invariant, consumer, producer, ordering key, or legacy-data case". The imported specs each carried a single generic acceptance criterion; Step 2 refinement produced a minimal blueprint; the segregated test author locked tests to the happy path plus the spec's own negative case. The reviewer (different model family, by design) then probed the surrounding state surface one round at a time, and several later rounds were fix-induced edges (each fix created the next ordering/metadata side effect).

## Problem

1. Imported/retro specs are thin: issue body becomes the spec description with one generic AC. No structured place for invariants, known consumers/producers, legacy-data handling, or failure-after-success sequences.
2. Implementer briefs do not require an invariant sweep: grep all producers/consumers of touched fields/symbols, check sibling writers in other skills, run corpus/differential checks for general mapping/inference logic.
3. Test-author briefs reward spec-literal tests (happy path + named negative), not adversarial state sequences: multi-attempt, failure-after-completion, read-only inputs, legacy records written before a new marker existed.
4. Fixer briefs scope strictly to the finding's files, with no re-audit of neighboring producers/consumers of the changed field, so fixes regularly create the next round's finding (00101 rounds 2–4 chain: persistence → mtime → `updatedAt` → untagged ship-pr writer).
5. Retro candidates (the source of these issues) carry evidence and a suggested fix, but no "invariants touched / known consumers" hint for the downstream spec author to lift into the spec.

## Proposed changes

### 1. Spec enrichment gate for imported and retro-originated specs

- Extend the spec standard (`skills/sdw-spec/references/spec_standard.md`) with a required-when-applicable section, e.g. `## Invariants & Edge Cases`, naming: state fields/variables touched, all known producers and consumers (including other skills), ordering keys (timestamps, mtimes, sequence fields), legacy on-disk data written before the change, and failure-after-success / multi-attempt sequences.
- `sdw-spec import` scaffolds the section (empty template with prompts) so imported specs pass authoring validation only when the section is present and explicitly marked `n/a` with a reason when truly inapplicable.
- Retro candidate contract (`skills/sdw-retro/references/candidate_contract.md`) gains optional candidate fields (`invariantsTouched`, `knownConsumers` or similar) that import lifts into the new section, so evidence gathered by retro is not lost.
- `sdw-rules audit-spec` flags specs that touch persisted state, shared files, or cross-skill contracts without the section.

### 2. Implementer brief: mandatory invariant sweep

In the Step 4 implementation dispatch prompt generation (`skills/sdw-run/scripts/implementation_runner.cjs` and protocol):

- Require a pre-coding sweep recorded in evidence: producers/consumers of every touched field/symbol (repo-wide grep, including other skills), sibling writers of shared state files, and ordering metadata that selection logic depends on.
- Require a differential/corpus check when the change alters general inference, mapping, parsing, or classification logic (compare old vs new behavior over all in-repo fixtures/specs and report the diff count).
- Require an explicit "invariants considered" list in `summary`, including legacy-data handling when persisted formats change.

### 3. Test-author brief: adversarial state sequences

In the test-author dispatch prompt:

- For specs touching persisted state or multi-step lifecycles, require sequence tests: repeated attempts with distinct errors, failure recorded after completion, read-only inputs, and legacy records predating any new marker/tag.
- Require at least one test derived from a named consumer/producer outside the spec's own files when the sweep (item 2) identifies one.
- Negative tests must pin the exact expected fallback value, not only `notEqual` against the wrong outcome (00104 round-1 info finding).

### 4. Fixer brief: post-fix producer/consumer re-audit

In `buildFixerPrompt` (`skills/sdw-run/scripts/review_evaluator.cjs`):

- After applying the fix, require re-checking producers/consumers of every changed field/behavior (the item-2 sweep, scoped to the fix delta) and a regression test per finding.
- Require the evidence `summary` to state which neighboring writers/consumers were re-checked.

### 5. Optional, later

- Per-spec reviewer effort bump (low → medium) for specs flagged stateful/cross-skill in the new Invariants section, via config or envelope override. Explicitly not the primary fix: evidence above shows input quality, not reviewer capacity or implementer model choice, is the bottleneck. Do not remove or weaken the review/fix loop, judge, or severity gates.

## Acceptance criteria

- Criterion 1: The system shall require an `Invariants & Edge Cases` section (or explicit `n/a` with reason) in imported specs, validated in authoring mode, covering producers, consumers, ordering keys, legacy data, and multi-attempt/failure-after-success sequences where applicable.
- Criterion 2: The system shall embed a mandatory invariant-sweep requirement in implementation dispatch briefs, and evidence summaries shall list invariants considered and sibling writers checked.
- Criterion 3: The system shall embed adversarial sequence requirements in test-author briefs for stateful specs (multi-attempt, failure-after-completion, read-only input, legacy records), with pinned exact fallback assertions.
- Criterion 4: The system shall embed a post-fix producer/consumer re-audit requirement in fixer briefs, with regression tests per finding.
- Criterion 5: The retro candidate contract shall carry optional invariant/consumer hints that `sdw-spec import` lifts into the enriched section.
- Criterion 6: Documentation (`spec_standard.md`, `orchestrator_protocol.md`, affected `SKILL.md` files) shall describe the new section and brief requirements consistently; `FEATURES.md` updated when behavior changes.

## Out of scope

- Removing, skipping, or auto-waiving review findings or the fix loop.
- Changing default implementer/judge/reviewer models as the primary remedy.
- Rewriting already-imported specs 00099–00104 (delivered under this batch).

## Notes

- Source batch: specs 00099–00104 (issues #129–#134), batch `batch-1797124825481`, 2026-12-13. Per-spec round counts and finding classes above are taken from that run's Step 7 reports.
- Suggested sequencing: items 1–4 are independent small changes in `sdw-spec`, `sdw-run` prompt generation, and `sdw-retro` contract; each is a candidate for its own spec. Item 5 only if 1–4 prove insufficient on the next batch.


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for Improve spec/brief quality so implementation passes review in 1-2 rounds: invariant-rich specs, implementer sweep, adversarial tests, fixer re-audit.

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall require an `Invariants & Edge Cases` section (or explicit `n/a` with reason) in imported specs, validated in authoring mode, covering producers, consumers, ordering keys, legacy data, and multi-attempt/failure-after-success sequences where applicable.
- AC2: The system shall embed a mandatory invariant-sweep requirement in implementation dispatch briefs, and evidence summaries shall list invariants considered and sibling writers checked.
- AC3: The system shall embed adversarial sequence requirements in test-author briefs for stateful specs (multi-attempt, failure-after-completion, read-only input, legacy records), with pinned exact fallback assertions.
- AC4: The system shall embed a post-fix producer/consumer re-audit requirement in fixer briefs, with regression tests per finding.
- AC5: The retro candidate contract shall carry optional invariant/consumer hints that `sdw-spec import` lifts into the enriched section.
- AC6: The system shall describe the new section and brief requirements consistently in `spec_standard.md`, `orchestrator_protocol.md`, and affected `SKILL.md` files, updating `FEATURES.md` when behavior changes.

## Notes

- Imported from github as item #141.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00105-us-141-improve-spec-brief-quality-so-im |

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
