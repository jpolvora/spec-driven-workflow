# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00202-us-327-fix-sdw-run-dag-planner-extracts
- **Run ID:** run-1797970630352-00202-us-327-fix-sdw-run-dag-p
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-22T20:17:34.978Z

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Fix `skills/sdw-run/scripts/dag_planner.cjs` so DAG task write sets contain only valid, declared project files: prose and inline-code fragments stay out of write sets, and every path declared under `### Exact files and symbols` lands in a covering task, an overflow task, or a `split-required` refusal.
- **Test Plan:** Fixture with an inline `console.log(JSON.stringify(require(...` expression in prose → token absent from all write sets.
- **Target Files:**
  - `skills/sdw-run/scripts/dag_planner.cjs`
  - `skills/sdw-run/scripts/harness_adapters.cjs`
  - `tests/sdw_dag_target_files.test.cjs`
  - `tests/sdw_dag_spec_named_target_files.test.cjs`
  - `tests/sdw_dag_ordered_steps.test.cjs`
  - `tests/sdw_dag_exact_files_coverage.test.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`

## Refined Spec Snapshot

```markdown
---
id: "327"
slug: 00202-us-327-fix-sdw-run-dag-planner-extracts
title: "fix(sdw-run): dag_planner extracts prose/code fragments and drops declared Exact files from task write sets"
source: github
sourceIssue: 327
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/327
type: bugfix
status: draft
specDate: 2026-12-22
---

# fix(sdw-run): dag_planner extracts prose/code fragments and drops declared Exact files from task write sets

### Goal

Fix `skills/sdw-run/scripts/dag_planner.cjs` so DAG task write sets contain only valid, declared project files: prose and inline-code fragments stay out of write sets, and every path declared under `### Exact files and symbols` lands in a covering task, an overflow task, or a `split-required` refusal.

### Why

During `sdw-batch` delivery of specs `00199` (PR #325) and `00200` (PR #326), the planner produced broken write sets that forced manual DAG state repair before execution could continue. Evidence from issue #327:

- Spec `00199`: `task-2-impl` (AC6-AC10, targeting `skills/sdw-run/scripts/harness_adapters.cjs`) received invalid extracted targets, including the prose fragment `` `console.log(JSON.stringify(require('./skills/sdw-run/scripts/harness_adapters.cjs').diagnoseHarness(process.env` ``, plus undeclared `AGENTS.md`, `skills/sdw-retro/scripts/find_session_transcript.cjs`, `skills/sdw-rules/scripts/sdw_rules.cjs`, and `skills/sdw-spec/scripts/validate_spec.cjs`. `task-3-impl` (AC11-AC15) received only `README.md` instead of `skills/sdw-config/scripts/sdw_config.cjs`, `skills/sdw-config/references/llm_config_migration.md`, and `skills/sdw-run/references/orchestrator_protocol.md`.
- Spec `00200`: Step 3 refused with `exact-files-uncovered: Exact files in no task write set: GLOSSARY.md, README.md, FEATURES.md` even though all three paths were declared under `### Exact files and symbols` and AC14. Raising `dag.maxFilesPerUnit` from `5` to `8` did not resolve the refusal in `dag preview`, showing the defect is extraction/assignment, not capacity.

Project memory enrichment confirms the surrounding contract this fix must preserve: constitution area `sdw-run` requires every Exact-files path to be assigned to a write set, recorded waived with a reason, or refused at Step 3 with a blocking advisory (spec 00169 lineage), `task finish` rejects files outside the write set, and resume re-evaluates coverage against the recorded plan.

### User-visible change

`dag preview --spec` on specs shaped like `00199`/`00200` exits `0` with zero uncovered declared Exact files; no task write set contains code expressions or prose-extracted paths that the spec did not declare for that task; runs that previously needed manual DAG state repair proceed without intervention.

### Scope

- Tighten candidate target-file extraction in `dag_planner.cjs` (reject invalid path tokens and out-of-scope prose mentions).
- Guarantee assignment completeness for declared Exact files, with an overflow task inside `dag.maxUnits` before any `split-required` refusal.
- Regression tests with `00199`/`00200`-shaped fixtures.

### Out of scope

- Changing the write-fence, waiver, or coverage-record semantics from spec 00169.
- Changing `dag.maxUnits` / `dag.maxFilesPerUnit` defaults.
- Rewriting historical run state files from the `00199`/`00200` runs.

### Human-owned decisions

- Overflow behavior (grilled 2026-12-22): assign leftover declared files to a dedicated overflow task within the unit cap first; report `split-required` only when coverage still exceeds `dag.maxUnits` after overflow.
- The `### Exact files and symbols` declaration is authoritative for coverage; prose/validation-block mentions may add candidate targets for a task only when they are valid project-relative path tokens, never when they are code expressions.

## Implementation Plan

### Prior Work Sweep

Tracker source (github #327): no prior spec fixes this extraction defect; spec 00169 established Exact-files coverage/waiver semantics that this fix preserves. Existing planner tests: `tests/sdw_dag_target_files.test.cjs`, `tests/sdw_dag_spec_named_target_files.test.cjs`, `tests/sdw_dag_ordered_steps.test.cjs`. Constitution area `sdw-run` coverage invariants consulted (see Memory Reconciliation).

### Architectural Design & Compatibility Invariants

- Extraction sources keep their current precedence (`extractExactFiles` → ordered-step files → spec-referenced candidates), but candidate tokens from prose, validation commands, and inline code must pass a strict valid-path test: project-relative, no whitespace, no `(`, `)`, `'`, or `"`, no shell fragments (for example `console.log(...require(...).diagnoseHarness(process.env`).
- Assignment completeness runs after AC/step task grouping: every path returned by `extractExactFiles` (line 531) must land in exactly the coverage record as assigned (matching task or overflow task) or the plan refuses with `exact-files-uncovered` naming the path (existing reason at `dag_planner.cjs:1151`, consumed at `sdw_run.cjs:1649`).
- The 00169 coverage contract is unchanged: assigned, waived-with-reason, or refuse; `task finish` fence verdicts and resume re-evaluation behave as today.
- Raising per-unit file caps is not a fix path: capacity knobs stay as configured; overflow/split-required is the only capacity escape.

### Ordered steps

1. **Tighten extraction in `skills/sdw-run/scripts/dag_planner.cjs`.**
   In `extractSpecNamedTargetFiles` (line 97), `extractSpecReferencedTargetFiles` (line 218), and `extractOrderedStepFiles` (line 345), reject any candidate token containing whitespace, `(`, `)`, `'`, or `"`, and reject tokens that are fragments of inline code expressions rather than standalone paths. Document/root mentions (for example `AGENTS.md`) enter a write set only when declared for that task (Exact files or ordered step), not from prose/validation mentions.
   Done when: a `00199`-shaped fixture emits no `console.log(...` token and no undeclared `AGENTS.md`/`sdw-retro`/`sdw-rules`/`validate_spec.cjs` targets in any task write set.

2. **Guarantee Exact-files assignment completeness in the planner.**
   After task grouping, diff `extractExactFiles` output against the union of task write sets; assign uncovered declared paths to their matching AC/ordered-step task when mappable, otherwise to a dedicated overflow task within `dag.maxUnits`; only when coverage still exceeds the cap, return `split-required`. Genuinely unassignable paths keep the existing `exact-files-uncovered` refusal naming each path.
   Done when: `dag preview --spec` on a `00200`-shaped fixture (Exact files include `GLOSSARY.md`, `README.md`, `FEATURES.md`) exits `0` with zero uncovered Exact files, without raising `dag.maxFilesPerUnit`.

3. **Add regression tests.**
   Add `tests/sdw_dag_exact_files_coverage.test.cjs` (or extend `tests/sdw_dag_target_files.test.cjs`) covering: code-expression rejection, declared `AGENTS.md` kept when declared, `00199`-shaped write sets (`harness_adapters.cjs` on its task; `sdw_config.cjs`, `llm_config_migration.md`, `orchestrator_protocol.md` on theirs), `00200`-shaped completeness without cap raises, overflow-task assignment, and `split-required` only past cap.
   Done when: `node --test tests/sdw_dag_exact_files_coverage.test.cjs` (plus touched DAG suites) and `npm test` pass on Node 22 with no test-assertion changes to force a pass.

### Exact files and symbols

- `skills/sdw-run/scripts/dag_planner.cjs`: `extractSpecNamedTargetFiles`, `extractSpecReferencedTargetFiles`, `extractOrderedStepFiles`, `extractExactFiles`, coverage refusal `exact-files-uncovered` (line 1151), `generateDagPlan` task grouping/overflow assignment.
- `skills/sdw-run/scripts/sdw_run.cjs`: Step 3 coverage consumption of `plan.reason === 'exact-files-uncovered'` (line 1649), unchanged behavior.
- `tests/sdw_dag_target_files.test.cjs`, `tests/sdw_dag_spec_named_target_files.test.cjs`, `tests/sdw_dag_ordered_steps.test.cjs`: existing suites kept green; new regression file `tests/sdw_dag_exact_files_coverage.test.cjs`.
- Fixtures shaped like `.sdw/specs/00199-evaluate-gemini-helium-and-hydrogen-mode.md` and `.sdw/specs/00200-add-named-llm-configuration-profiles-def.md` (inline fixture content in tests, no new fixture files required).

### Acceptance Criteria

- AC1: When `dag_planner.cjs` extracts candidate target files from a specification, the system shall exclude code expressions and invalid path tokens containing parentheses, quotes, or whitespace from every task write set.
- AC2: When a specification declares valid project-relative paths under `### Exact files and symbols`, the system shall assign each declared path to a covering task write set or a dedicated overflow task within `dag.maxUnits`, and shall report `split-required` only when coverage still exceeds the cap after overflow.
- AC3: When `dag preview --spec` runs against fixtures shaped like `00199` and `00200`, the system shall keep `harness_adapters.cjs`, `sdw_config.cjs`, `GLOSSARY.md`, `README.md`, and `FEATURES.md` in their matching task write sets with zero uncovered Exact files.
- AC4: If a declared Exact file cannot be assigned within the cap and no waiver applies, then the system shall refuse with `exact-files-uncovered` naming the path, preserving the 00169 coverage behavior.
- AC5: While a path is mentioned only in prose or validation text and is not declared for a task under Exact files or an ordered step, the system shall not add that path to any task write set.
- AC6: The system shall pass the DAG regression suites and `npm test` on Node 22 without raising `dag.maxFilesPerUnit` or `dag.maxUnits` defaults.

## Invariants & Edge Cases

- Producers: `dag_planner.cjs` `generateDagPlan` produces task write sets (`targetFiles`) and the coverage verdict; `sdw_run.cjs` Step 3 records coverage in run state.
- Consumers: `implementation_runner.cjs` build-task-prompt write fences, `cmdTaskFinish` write-set verdict, Step 3 artifact coverage table, fixer envelope validation in `review_evaluator.cjs`.
- Ordering keys: ordered-step number and AC-group mapping decide the matching task for a declared path; overflow assignment is deterministic (declared order) so previews are reproducible.
- Legacy data: run states written before this fix carry recorded `dagTasks`; resume trusts the recorded plan and does not re-run extraction (constitution area `sdw-run`, 00169 legacy rule). A spec with no Exact files declaration records `n/a: no Exact files declared` and never fails coverage.
- Multi-attempt sequences: a rejected `task finish` retried against the same write set keeps the same coverage/waiver record; a coverage failure is a failed Step 3, never a dispatched task, and resume re-evaluates against the recorded plan.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00202-us-327-fix-sdw-run-dag-planner-extracts.md`
- `node --test tests/sdw_dag_exact_files_coverage.test.cjs tests/sdw_dag_target_files.test.cjs tests/sdw_dag_spec_named_target_files.test.cjs tests/sdw_dag_ordered_steps.test.cjs`
- `npm test`

## Notes

- Imported from github #327; the issue body evidence above is quoted facts, and the Implementation Plan refines the issue's three plan items with exact symbols and the grilled overflow decision.
- No new runtime dependencies; Node 22 standard library only.

## Out of Scope

| Feature | Reason |
|---|---|
| Write-fence/waiver semantics changes | Spec 00169 contract is preserved, not redesigned |
| DAG capacity default changes | Defect is extraction/assignment, proven by the failed cap raise on `00200` |
| Repairing historical `00199`/`00200` run states | One-time manual repair already done; fix is prospective |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Overflow behavior past per-unit capacity | Dedicated overflow task within `dag.maxUnits` first; `split-required` only if still over cap | Grilled 2026-12-22; reconciles issue plan item 2 with issue AC2 | y |
| Exact-files declaration is authoritative | Prose/validation mentions add candidates only as valid standalone path tokens | `00200` refusal showed declared files dropped while prose fragments were accepted | y |
| Raising `dag.maxFilesPerUnit` is not the fix | Cap raise 5→8 already proven ineffective on `00200` | Issue #327 evidence | y |

## Definition of Ready (DoR)

| Row | Verification method |
|---|---|
| Defect reproduced from issue evidence | `00199`/`00200`-shaped fixtures fail preview/extraction before fix, pass after |
| Exact symbols located | `extractExactFiles:531`, `exact-files-uncovered:1151` in `dag_planner.cjs` |
| Coverage contract preserved | Constitution area `sdw-run` 00169 invariants (assigned/waived/refuse) |
| Overflow decision settled | Grill answer recorded in Assumptions |

## Validation & Observation Notes

### Telemetry & Observable Signals

- `dag preview --spec` exit code and `exact-files-uncovered`/`split-required` reason strings naming offending paths.
- Task write sets in preview output contain no token with `(`, `)`, quotes, or whitespace.

### Negative & Failing Test Scenarios

- Fixture with an inline `console.log(JSON.stringify(require(...` expression in prose → token absent from all write sets.
- Fixture declaring `AGENTS.md` only in prose → absent; same path under Exact files → present in its matching task.
- Fixture whose declared Exact files exceed `dag.maxUnits` even after overflow → `split-required`, not silent drop and not `exact-files-uncovered` for assignable paths.
- Spec with no Exact files declaration → coverage `n/a`, preview proceeds.

## Memory Reconciliation

- Consulted: `sdw-memory query` for `dag_planner exact-files-uncovered targetFiles extraction sdw-run` (constitution area `sdw-run`, spec 00169 run history; returned trap `ship-pr-needs-gh-json-checks` unrelated); `memo search "dag_planner exact files uncovered"` (no matching records); constitution area `sdw-run` coverage invariants (lines 95-101, 527-538).
- Fixed by this spec: n/a because no applicable trap record was consulted; the defect evidence comes from issue #327 run history, and no trap is forgotten at delivery.
- Not fixed: n/a because the consulted trap (`ship-pr-needs-gh-json-checks`) is unrelated to DAG planning and remains owned by its own context.
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.r
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
