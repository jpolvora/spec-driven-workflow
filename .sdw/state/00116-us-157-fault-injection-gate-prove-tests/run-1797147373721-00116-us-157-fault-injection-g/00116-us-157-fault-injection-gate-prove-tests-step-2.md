# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00116-us-157-fault-injection-gate-prove-tests
- **Run ID:** run-1797147373721-00116-us-157-fault-injection-g
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-13T07:36:14.532Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Establish deterministic architectural standards, test criteria, and automated verification boundaries for Fault injection gate: prove tests can fail for the right reason (lean successor to archived spec 00018).
- **Test Plan:** Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- **Target Files:**
  - `.sdw/specs/index.specs.md`
  - `.sdw/config.json`
  - `skills/sdw-run/scripts/fault_injection.cjs`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `.sdw/config.schema.json`
  - `.sdw/directory-structure.md`
  - `.sdw/faults.json`
  - `.sdw/specs/00018-sdw-fresh-verify-adversarial-audit.md`

## Refined Spec Snapshot

```markdown
---
id: "157"
slug: 00116-us-157-fault-injection-gate-prove-tests
title: "Fault injection gate: prove tests can fail for the right reason (lean successor to archived spec 00018)"
source: github
sourceIssue: 157
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/157
type: feature
status: ready-to-implement
specDate: 2026-12-13
---
# Specification — Fault injection gate: prove tests can fail for the right reason (lean successor to archived spec 00018)

## Description

## Summary

Add a lean fault-injection gate to SDW: deliberately break the code in one specific way per requirement, then require the test suite to fail. If tests still pass, the tests prove nothing about that requirement. This turns "tests pass" into "tests can fail for the right reason."

This is the small, standalone successor to the archived spec `00018-sdw-fresh-verify-adversarial-audit`, **not** a revival of it. Spec 00018 bundled fresh-context verification, a scratch-worktree verifier agent, fault injection, and an audit command into 4,677 lines; the registry (`.sdw/specs/index.specs.md`) records that it was disabled (`freshVerifyEnabled: false`) and excluded from the lean baseline because the Step 5 verdict plus Step 7 review gate were judged to cover the same ground. That judgment left one hole uncovered: neither the judge nor review proves the *tests themselves* can fail. This issue targets only that hole.

Distinct from spec `00105` (issue #141, pending), which is about *writing* adversarial tests. This issue is about *proving existing tests detect faults*.

## Problem (evidence in this repo)

- Archived spec 00018, Description: "Neither prevents an implementer from marking its own work as verified based on plausible-looking files or tests that do not actually exercise the requirement."
- Registry, archived specs section: "`00018` | Fresh-context verification and adversarial audit: 4,677 lines, and it was disabled in `.sdw/config.json` (`freshVerifyEnabled: false`)."
- Current state (verified by search): no `freshVerifyEnabled` key in `.sdw/config.json`, no `fresh_verify.cjs` or fault-injection code under `skills/`. The concept survives only as active lighter forms: Step 2 grilling (`spec_grilling.cjs`), the fresh-context Step 5 judge (AC + diff only, no transcripts), and the Step 7/CI review prompt demanding a concrete failing scenario per finding.

## Proposed lean design (for the implementing spec to confirm)

1. **Deterministic CLI anchor, stdlib only.** Standalone script (candidate home: `skills/sdw-run/scripts/fault_injection.cjs`, or a small dedicated surface if grilling decides otherwise) with pass/fail exit codes and a `--json` report. No LLM in the loop for applying or judging faults.
2. **Fault catalog as data, mirroring the `sdw-fixer` trivial-patch pattern.** Each fault names: `id`, target project-relative `file`, an exact anchor match (literal line or unique substring), a replacement that breaks one behavior, and the test command expected to catch it. Example fault classes for this repo's own dogfood set:
   - invert a gate comparison (`score >= scoreMin` → `score < scoreMin`) in the run-state gate;
   - drop the closing keyword (`Closes #` → ``) in SCM issue linkage;
   - negate a security-scan positive (leak pattern → never matches);
   - return success from a validator on invalid input.
   Consumer projects extend the catalog in their own config/fixtures; the shipped catalog stays small and exact.
3. **Isolation and zero work loss.** Apply each fault only in an isolated copy/worktree (never the dirty working tree), record the pre-fault file hash, and verify byte-identical restoration after the run. Cache safety: no fault run may delete, stash, or reset unowned work.
4. **Detection rule.** A fault is `detected` only when the target test command exits non-zero **and** at least one named test failure is recorded. Exit 0, or a non-zero exit with no test failure (e.g. syntax error in the fault itself), is `undetected` and fails the gate. Optional per-fault `expectTest` pinning (test name must appear among failures) strengthens this when the mapping is known.
5. **Fail-closed edges.** Missing or ambiguous anchor (0 or 2+ matches) → distinct exit code, zero mutations, fault reported as `invalid`. Isolation/copy failure → fail closed, no scoring or shipping proceeds on a skipped fault.
6. **Report schema (per fault):** `{ id, file, anchor, replacement, testCommand, exitCode, failingTests[], detected, restored, durationMs }` plus a batch summary (detected / undetected / invalid counts).
7. **Integration order:** standalone command first. Wiring into `sdw-run` (e.g. after Step 4 evidence acceptance, before Step 5 scoring, as spec 00018 intended) is a follow-up decision after the standalone anchor proves itself on this repo's own suite; do not bundle the pipeline rewiring into the first delivery.
8. **Dogfood requirement.** The first catalog must run against this repository's own critical gates and be exercised by `npm test` (fixture mini-targets, not by mutating production files during the suite), proving detection works end to end before any consumer-facing claims are made.

## Acceptance criteria

- [ ] CLI anchor exists with documented exit codes: `0` = all faults detected, `1` = at least one fault undetected, `2` = invalid fault or isolation failure (fail closed, no mutations).
- [ ] `--json` report carries the per-fault schema above, including `restored: true` with a hash check for every applied fault.
- [ ] Faults are applied only in isolation; a test proves the working tree is byte-identical after detected, undetected, and invalid runs, including with unrelated dirty files present.
- [ ] A fault whose anchor is absent or ambiguous changes no file and exits `2`.
- [ ] An undetected fault (seeded in a fixture where tests genuinely cannot catch it) exits `1` and names the requirement as unverified in the report/console.
- [ ] At least 4 seeded faults in this repo's dogfood catalog are each proven `detected` by the existing test suite.
- [ ] `npm test` passes and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` passes.
- [ ] Any new config key is synced across `.sdw/config.json`, `.sdw/config.schema.json`, the owning skill protocol, and `.sdw/directory-structure.md` in the same change.
- [ ] The implementing PR description explicitly lists what was **not** revived from spec 00018 (verifier agent, scratch-worktree lifecycle, `audit` command, ship-blocking verdicts) and why, so the lean scope decision is auditable.

## Non-goals

- Reviving spec 00018 wholesale, or re-adding a fresh-context verifier agent.
- Shipping a general mutation-testing framework or any runtime dependency (product guarantee: zero runtime npm dependencies, Node 22 stdlib only).
- Modifying production code or test assertions to make faults detectable; faults target real code as-is, and undetectable faults are reported, not papered over.
- Running faults against a dirty working tree, or making fault injection a default `sdw-run` gate in the first delivery.
- Replacing the Step 5 judge or Step 7 review; this is an additional evidence signal about test adequacy.

## Open questions

1. Home for the anchor: `sdw-run` script (candidate above) vs. `sdw-code-review` vs. a new micro-skill surface? Preference: smallest surface that keeps the fault catalog next to verification tooling.
2. Fault definition format: JSON catalog file in the consumer workspace (`.sdw/faults.json`) or a code catalog in the skill (like `sdw-fixer`)? Preference: data file, so consumers author faults per requirement without forking skill code.
3. Test selection: full `npm test` per fault is the honest default but slow; is a per-fault `testCommand` (targeted file) acceptable evidence, with full-suite runs reserved for the dogfood set?
4. Who authors faults for a spec's acceptance criteria: implementer proposes, judge confirms coverage? Or maintainer-authored only? This decides the later `sdw-run` wiring.

References: archived `.sdw/specs/00018-sdw-fresh-verify-adversarial-audit.md` (Design Intent, AC5/AC6 fault rules), `.sdw/specs/index.specs.md` archived-specs rationale, pending spec `00105` (adversarial test briefs, complementary), issue #156 (low-effort ship/review improvements).


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for Fault injection gate: prove tests can fail for the right reason (lean successor to archived spec 00018).

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall cLI anchor exists with documented exit codes: `0` = all faults detected, `1` = at least one fault undetected, `2` = invalid fault or isolation failure (fail closed, no mutations).
- AC2: The system shall `--json` report carries the per-fault schema above, including `restored: true` with a hash check for every applied fault.
- AC3: The system shall faults are applied only in isolation; a test proves the working tree is byte-identical after detected, undetected, and invalid runs, including with unrelated dirty files present.
- AC4: The system shall a fault whose anchor is absent or ambiguous changes no file and exits `2`.
- AC5: The system shall an undetected fault (seeded in a fixture where tests genuinely cannot catch it) exits `1` and names the requirement as unverified in the report/console.
- AC6: The system shall at least 4 seeded faults in this repo's dogfood catalog are each proven `detected` by the existing test suite.
- AC7: The system shall `npm test` passes and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` passes.
- AC8: The system shall any new config key is synced across `.sdw/config.json`, `.sdw/config.schema.json`, the owning skill protocol, and `.sdw/directory-structure.md` in the same change.
- AC9: The system shall the implementing PR description explicitly lists what was **not** revived from spec 00018 (verifier agent, scratch-worktree lifecycle, `audit` command, ship-blocking verdicts) and why, so the lean scope decision is auditable.

## Notes

- Imported from github as item #157.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00116-us-157-fault-injection-gate-prove-tests |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |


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
