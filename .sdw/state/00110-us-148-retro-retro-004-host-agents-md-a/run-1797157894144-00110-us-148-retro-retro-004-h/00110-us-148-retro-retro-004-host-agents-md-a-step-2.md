# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00110-us-148-retro-retro-004-host-agents-md-a
- **Run ID:** run-1797157894144-00110-us-148-retro-retro-004-h
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-13T10:31:34.929Z

## Harness Reload

- **Previous Slug:** 00111-us-149-retro-retro-005-document-review
- **Changed Files:**
  - `skills/sdw-batch/references/batch_protocol.md`
  - `skills/sdw-run/SKILL.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
- **At Head:** 209be010173cbcf822574fc99bf03f04a5f66a71

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| concurrency_and_ordering | How should task execution ordering be scheduled? | (Recommended) Execute sequentially by default, parallelizing only independent DAG tasks | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Establish deterministic architectural standards, test criteria, and automated verification boundaries for Retro RETRO-004: host AGENTS.md add website/docs sync and island regeneration rule (host-only, no product skill change).
- **Test Plan:** Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- **Target Files:**
  - `docs/index.html`
  - `scripts/build-site.cjs`
  - `skills/sdw-run/SKILL.md`
  - `.sdw/specs/00108-host-agents-website-sync-rule.md`

## Refined Spec Snapshot

```markdown
---
id: "148"
slug: 00110-us-148-retro-retro-004-host-agents-md-a
title: "Retro RETRO-004: host AGENTS.md add website/docs sync and island regeneration rule (host-only, no product skill change)"
source: github
sourceIssue: 148
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/148
type: feature
status: ready-to-implement
specDate: 2026-12-13
---
# Specification — Retro RETRO-004: host AGENTS.md add website/docs sync and island regeneration rule (host-only, no product skill change)

## Description

Retro candidate RETRO-004 (severity: medium, category: harness-directive) from sdw-retro run over `run-1797130362830-00101-us-131-run-state-status-`. **Host-only scope by maintainer decision: do not change product skills (`skills/`); each consuming project maintainer carries this rule in their own AGENTS.md.**

**Observed:** This repo's `AGENTS.md` §7 mandates README/FEATURES/GLOSSARY/directory-structure sync after every task, but never mentions the website (`docs/index.html`) or the skills-data island regeneration (`node scripts/build-site.cjs`). During spec 00101 delivery, a fixer-round edit to `skills/sdw-run/SKILL.md` made the committed island stale; the site-island test failed the full suite, the fixer's fence could not include `docs/index.html`, and the orchestrator had to regenerate and commit the island manually (`chore(delivery)` commit `63096d7`) before final review. Website prose sync (hero/meta/FAQ claims) is likewise covered only partially by enumerated site tests, not by a stated host rule.

**Evidence:** `.sdw/state/retro-session-run-1797130362830-00101-us-131-run-state-status-.md#L20-L23` (host-level audit recorded in session).

**Expected (host harness only):** `AGENTS.md` §7 (this repo) gains an explicit website bullet: when skills/docs/claims change, update `docs/index.html` copy and regenerate the island with `node scripts/build-site.cjs`, then run the site tests. §8 PR checklist gains the same step so host-driven sdw-run/sdw-batch sessions include it in delivery. Consumer projects mirror the bullet in their own AGENTS.md with their own doc surfaces; product skills remain untouched.

**Proposed change (spec route):** Author `.sdw/specs/00108-host-agents-website-sync-rule.md` covering AGENTS.md §7/§8 edits in this repo only, plus a grep-based completeness check that no "default"-style claims in docs/index.html source drift from config defaults (see also #142 inventory overlap — coordinate, do not duplicate edits).


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for Retro RETRO-004: host AGENTS.md add website/docs sync and island regeneration rule (host-only, no product skill change).

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall deliver requirements for remote work item #148: Retro RETRO-004: host AGENTS.md add website/docs sync and island regeneration rule (host-only, no product skill change)

## Notes

- Imported from github as item #148.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00110-us-148-retro-retro-004-host-agents-md-a |

## Assumptions & Open Questions
| concurrency_and_ordering | Execute sequentially by default, parallelizing only independent DAG tasks | Grilling decision confirmed | y |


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
