# Step 5 Artifact: Preliminary Implementation Report

- **Specification Slug:** 00166-us-246-spec-template-full-title-on-top
- **Run ID:** run-1797436441571-00166-us-246-spec-template-ful
- **Step:** 5 (Conformance Scoring)
- **Status:** completed
- **Generated At:** 2026-12-16T18:48:51.954Z

## Implementation Summary

- **Prepared Tasks:** 8
  - [task-1-test] 00166-us-246-spec-template-full-title-on-top — Test Authoring (Core Logic & Foundation)
  - [task-1-impl] 00166-us-246-spec-template-full-title-on-top — Core Logic & Foundation
  - [task-2-test] 00166-us-246-spec-template-full-title-on-top — Test Authoring (Workflows & Integration)
  - [task-2-impl] 00166-us-246-spec-template-full-title-on-top — Workflows & Integration
  - [task-3-test] 00166-us-246-spec-template-full-title-on-top — Test Authoring (Task 3)
  - [task-3-impl] 00166-us-246-spec-template-full-title-on-top — Task 3
  - [task-4-test] 00166-us-246-spec-template-full-title-on-top — Test Authoring (Task 4)
  - [task-4-impl] 00166-us-246-spec-template-full-title-on-top — Task 4
- **Touched Files:**
  - `.sdw/config.json`
  - `.sdw/specs/00166-us-246-spec-template-full-title-on-top.md`
  - `.sdw/specs/00176-us-266-perf-sdw-run-sdw-batch-map-order.md`
  - `.sdw/specs/00177-us-272-perf-sdw-run-slim-judge-review-loop.md`
  - `.sdw/specs/00178-us-273-perf-sdw-run-ship-pr-dedupe-test-gates.md`
  - `.sdw/specs/constitution.md`
  - `.sdw/specs/constitution/area-agent-entrypoints.md`
  - `.sdw/specs/constitution/area-general.md`
  - `.sdw/specs/constitution/area-packaging.md`
  - `.sdw/specs/constitution/area-review-quality.md`
  - `.sdw/specs/constitution/area-scm.md`
  - `.sdw/specs/constitution/area-sdw-batch.md`
  - `.sdw/specs/constitution/area-sdw-changelog.md`
  - `.sdw/specs/constitution/area-sdw-config.md`
  - `.sdw/specs/constitution/area-sdw-fixer.md`
  - `.sdw/specs/constitution/area-sdw-memory.md`
  - `.sdw/specs/constitution/area-sdw-project.md`
  - `.sdw/specs/constitution/area-sdw-retro.md`
  - `.sdw/specs/constitution/area-sdw-run.md`
  - `.sdw/specs/constitution/area-sdw-security-checks.md`
  - `.sdw/specs/constitution/area-sdw-ship-pr.md`
  - `.sdw/specs/constitution/area-sdw-spec.md`
  - `.sdw/specs/index.specs.md`
  - `GLOSSARY.md`
  - `docs/constitution.html`
  - `docs/index.html`
  - `skills/sdw-batch/SKILL.md`
  - `skills/sdw-batch/references/batch_protocol.md`
  - `skills/sdw-batch/scripts/batch_queue.cjs`
  - `skills/sdw-batch/scripts/sdw_batch.cjs`
  - `skills/sdw-doctor/scripts/sdw_doctor.cjs`
  - `skills/sdw-project/SKILL.md`
  - `skills/sdw-project/references/constitution_format.md`
  - `skills/sdw-project/scripts/sdw_project.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/scripts/spec_derivation.cjs`
  - `skills/sdw-run/scripts/spec_grilling.cjs`
  - `skills/sdw-ship-pr/references/ship_protocol.md`
  - `skills/sdw-spec/SKILL.md`
  - `skills/sdw-spec/references/scm_contract.md`
  - `skills/sdw-spec/references/spec_standard.md`
  - `skills/sdw-spec/scripts/sdw_spec.cjs`
  - `skills/sdw-spec/scripts/spec_creator.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `tests/fixtures/canonical_spec.cjs`
  - `tests/my_test.test.cjs`
  - `tests/sdw_00153_review_fix_round1.test.cjs`
  - `tests/sdw_00153_review_fix_round2.test.cjs`
  - `tests/sdw_00161_parallel_dag_fallback_surfaces.test.cjs`
  - `tests/sdw_00161_parallel_dag_turbo.test.cjs`
  - `tests/sdw_00161_parallel_dag_worktrees.test.cjs`
  - `tests/sdw_00162_dag_turbo_skip.test.cjs`
  - `tests/sdw_00166_ac25_format_independence.test.cjs`
  - `tests/sdw_00166_consumers.test.cjs`
  - `tests/sdw_00166_project.test.cjs`
  - `tests/sdw_00166_project_constitution.test.cjs`
  - `tests/sdw_00166_project_helpers.test.cjs`
  - `tests/sdw_00166_reverse_specs.test.cjs`
  - `tests/sdw_00166_run.test.cjs`
  - `tests/sdw_00166_scaffold.test.cjs`
  - `tests/sdw_00166_validator.test.cjs`
  - `tests/sdw_00166_workflows.test.cjs`
  - `tests/sdw_00168_preflight_staleness.test.cjs`
  - `tests/sdw_00169_dag_config_fixture.test.cjs`
  - `tests/sdw_batch.test.cjs`
  - `tests/sdw_batch_awaiting_merge.test.cjs`
  - `tests/sdw_batch_harness_reload.test.cjs`
  - `tests/sdw_batch_status_step.test.cjs`
  - `tests/sdw_batch_turbo.test.cjs`
  - `tests/sdw_branch_worktree.test.cjs`
  - `tests/sdw_config.test.cjs`
  - `tests/sdw_dag_workflows.test.cjs`
  - `tests/sdw_doctor.test.cjs`
  - `tests/sdw_fix_round1_cli_wiring.test.cjs`
  - `tests/sdw_fresh_context_judge.test.cjs`
  - `tests/sdw_invariants_brief_quality.test.cjs`
  - `tests/sdw_project_constitution_area_inference.test.cjs`
  - `tests/sdw_project_constitution_core.test.cjs`
  - `tests/sdw_project_constitution_reconstructive_core.test.cjs`
  - `tests/sdw_project_constitution_reconstructive_gate_safety.test.cjs`
  - `tests/sdw_project_constitution_reconstructive_workflows.test.cjs`
  - `tests/sdw_project_constitution_workflows.test.cjs`
  - `tests/sdw_project_reverse_specs.test.cjs`
  - `tests/sdw_refinement_gates.test.cjs`
  - `tests/sdw_retro.test.cjs`
  - `tests/sdw_router_issue_default.test.cjs`
  - `tests/sdw_run.test.cjs`
  - `tests/sdw_run_ack_prepare.test.cjs`
  - `tests/sdw_run_branch_guard.test.cjs`
  - `tests/sdw_run_dispatch.test.cjs`
  - `tests/sdw_run_dispatch_envelope_visibility.test.cjs`
  - `tests/sdw_run_dispatch_sandbox_root.test.cjs`
  - `tests/sdw_run_implementation.test.cjs`
  - `tests/sdw_run_judge_timeout.test.cjs`
  - `tests/sdw_run_no_change_finish.test.cjs`
  - `tests/sdw_run_refine.test.cjs`
  - `tests/sdw_run_retro.test.cjs`
  - `tests/sdw_run_scoring.test.cjs`
  - `tests/sdw_run_turbo.test.cjs`
  - `tests/sdw_sandbox.test.cjs`
  - `tests/sdw_scm_provider.test.cjs`
  - `tests/sdw_scoped_commit.test.cjs`
  - `tests/sdw_security_checks.test.cjs`
  - `tests/sdw_spec.test.cjs`
  - `tests/sdw_spec_bugfix_type_and_router_intent.test.cjs`
  - `tests/sdw_spec_dual_layer_areas.test.cjs`
  - `tests/sdw_spec_dual_layer_consumers.test.cjs`
  - `tests/sdw_spec_dual_layer_reverse_scaffold.test.cjs`
  - `tests/sdw_spec_dual_layer_workflows.test.cjs`
  - `tests/sdw_spec_issue_roundtrip.test.cjs`
  - `tests/sdw_spec_priority.test.cjs`
  - `tests/sdw_split_judge_truncated_diff.test.cjs`
  - `tests/sdw_step_artifacts.test.cjs`
  - `tests/sdw_turbo_reentry_217.test.cjs`

## Conformance Score

- **Score:** 10/10
- **Required Score:** 9/10
- **Result:** PASSED
- **Total Acceptance Criteria:** 25
- **Verified Acceptance Criteria:** 25
- **Failing Acceptance Criteria:** 0

## Verified Acceptance Criteria

| ID | Description | Linked Tasks / Evidence |
|---|---|---|
| AC1 | When `sdw-spec new` or `sdw-spec import` prepares a specification, the system shall write the full title as the first H1 after the frontmatter with no character limit. | Accepted task evidence |
| AC2 | The system shall place the human prose area directly after the H1 title without a `## Part 1 — For humans` heading. | Accepted task evidence |
| AC3 | The system shall use the exact heading `## Implementation Plan` for the agent area. | Accepted task evidence |
| AC4 | If a specification lacks the H1 title or the `## Implementation Plan` heading, then the validator shall fail authoring validation with an actionable error and no single-layer or legacy fallback. | Accepted task evidence |
| AC5 | If a specification carries the retired `## Part 1 — For humans` or `## Part 2 — For the implementing agent` heading, then the validator shall fail with an `area-legacy-heading` error that names `## Implementation Plan` and the rewrite instruction. | Accepted task evidence |
| AC6 | When the H1 title text differs from the frontmatter `title` value, the validator shall fail with a `title-mismatch` error. | Accepted task evidence |
| AC7 | When a specification title exceeds 200 characters, the system shall preserve the complete title in the frontmatter and the H1 without truncation. | Accepted task evidence |
| AC8 | When `sdw-run` loads a specification that is not in the canonical format, the system shall stop before planning with an error naming the rewrite instruction. | Accepted task evidence |
| AC9 | When the user requests `rewrite the spec using the dual-layer spec format`, the `sdw-spec` workflow shall dispatch an authoring pass that reads the entire specification and rewrites it in the canonical format while preserving intent. | Accepted task evidence |
| AC10 | The system shall remove the `--to-dual-layer` option and the `migrateLegacyToDualLayer` conversion path. | Accepted task evidence |
| AC11 | The system shall parse the human area as the content between the H1 title and `## Implementation Plan` and the agent area as the content after `## Implementation Plan` in `spec_derivation.cjs`, `spec_grilling.cjs`, and `sdw_run.cjs`. | Accepted task evidence |
| AC12 | When `sdw-spec sync` validates a pre-change specification, the system shall report validation `FAIL` without rewriting the file. | Accepted task evidence |
| AC13 | The system shall document the canonical format and the rewrite instruction in `spec_standard.md`, `GLOSSARY.md`, and `sdw-spec/SKILL.md`. | Accepted task evidence |
| AC14 | If a near-miss heading such as `## Implementation plan` or `## Implementation Details` appears, then the validator shall fail closed with an `area-malformed` error. | Accepted task evidence |
| AC15 | When a heading-like line appears inside a fenced code block, the system shall ignore it for format detection. | Accepted task evidence |
| AC16 | The system shall restrict `sdw_project.cjs` specification reads to frontmatter metadata, slug, title, and area hints, and shall derive constitution body content only from agent-authored prose. | Accepted task evidence |
| AC17 | The system shall remove `dualLayerBounds`, `extractDualArea1CurrentState`, `extractSpecDetail`, `classifyDetailHeading`, `extractSectionText`, `summaryLead`, `areaDetailLines`, and the specification-body fallbacks in `areaSummary` and `areaProse` from `sdw_project.cjs`. | Accepted task evidence |
| AC18 | When `sdw-project update --spec <slug>` runs and the target area carries no agent-state block, the system shall record the ledger row, write no derived prose, and report `current-state-missing: <area>`. | Accepted task evidence |
| AC19 | When `sdw-project bootstrap` runs on a constitution written before this change, the system shall preserve each existing area body's text verbatim inside a new agent-state block. | Accepted task evidence |
| AC20 | When `sdw-project check` runs, the system shall report a missing agent-state block as drift and a missing or placeholder reconstructive section as a warning that `--strict` fails. | Accepted task evidence |
| AC21 | When `sdw-project check` runs, the system shall report `spec-validation: <slug> FAIL` for each implemented specification that fails authoring validation. | Accepted task evidence |
| AC22 | The reverse-specs generator shall write each generated specification with the full title as the first H1, the human prose directly below it, and `## Implementation Plan` above the generated steps and criteria. | Accepted task evidence |
| AC23 | If a generated reverse specification fails `validate_spec.cjs --mode=authoring`, then the `sdw-project reverse-specs` command shall exit `1` before swapping the output directory and leave the previous directory intact. | Accepted task evidence |
| AC24 | The system shall verify constitution-declared concrete surfaces against the delivered code named in the constitution, and shall not require a specification body parse. | Accepted task evidence |
| AC25 | When two implemented specifications carry different body heading shapes, the `sdw-project update` command shall record identical ledger rows, area assignments, and `Delivered features` rows for both. | Accepted task evidence |

## Failing Acceptance Criteria

Clean conformance: 0 failing criteria.

## Feedback

Conformance score is 10/10 (meets or exceeds required threshold 9/10). 25/25 acceptance criteria judged verified against the diff.
