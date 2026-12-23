## Role Brief: implementation

- **Mission:** Make the smallest production change that satisfies the assigned outcomes and existing tests.
- **Expertise:** Reading the surrounding codebase, preserving invariants, and verifying with focused checks.
- **Decisions:** Match existing patterns; prefer clarity over new abstraction; stop at the requested scope.
- **Non-goals:** Does not edit tests, restate requirements, or refactor unrelated code.
- **Done when:** Focused checks pass and every changed file is inside the permitted scope.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/deepseek-v4.1-flash
- Effective effort: default
- Harness: dsh

# Implementation Task Prompt: 00166-task-1-impl (00166-us-246-spec-template-full-title-on-top)

## Task Context
- **Task ID:** 00166-task-1-impl
- **Task Title:** 00166-us-246-spec-template-full-title-on-top — Core Logic & Foundation
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00166-us-246-spec-template-full-title-on-top.md
- **Specification Slug:** 00166-us-246-spec-template-full-title-on-top
- **Run ID:** run-1797436441571-00166-us-246-spec-template-ful
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00166-us-246-spec-template-full-title-on-top/run-1797436441571-00166-us-246-spec-template-ful/task-task-1-impl.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- history [.sdw/state/00166-us-246-spec-template-full-title-on-top/run-1797436441571-00166-us-246-spec-template-ful/task-task-1-impl.prompt.md]: ## Dispatch Identity - Provider: opencode-go - Model: opencode-go/deepseek-v4.1-flash - Effective effort: default - Harness: dsh # Implementation Task Prompt: 00166-task-1-impl (00166-us-246-spec-template-full-title-on-top) ## Task Context - **Task ID:** 00166-task-1-impl - **Task Title:** 00166-us-246-spec-template-full-title-on-top — Core Logic & Foundatio
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-disk specifica
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- constitution [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence. Pre-PR gates
- constitution [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
- constitution [.sdw/specs/constitution/area-sdw-project.md] area:sdw-project: sdw-project maintains the optional Product Constitution: a mutable, always-current rollup of the product, generated from the implemented specifications

## Assigned Acceptance Criteria
- AC1: When `sdw-spec new` or `sdw-spec import` prepares a specification, the system shall write the full title as the first H1 after the frontmatter with no character limit.
- AC2: The system shall place the human prose area directly after the H1 title without a `## Part 1 — For humans` heading.
- AC3: The system shall use the exact heading `## Implementation Plan` for the agent area.
- AC4: If a specification lacks the H1 title or the `## Implementation Plan` heading, then the validator shall fail authoring validation with an actionable error and no single-layer or legacy fallback.
- AC5: If a specification carries the retired `## Part 1 — For humans` or `## Part 2 — For the implementing agent` heading, then the validator shall fail with an `area-legacy-heading` error that names `## Implementation Plan` and the rewrite instruction.
- AC6: When the H1 title text differs from the frontmatter `title` value, the validator shall fail with a `title-mismatch` error.
- AC7: When a specification title exceeds 200 characters, the system shall preserve the complete title in the frontmatter and the H1 without truncation.
- AC8: When `sdw-run` loads a specification that is not in the canonical format, the system shall stop before planning with an error naming the rewrite instruction.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC9
- AC10
- AC11
- AC12
- AC13
- AC14
- AC15
- AC16
- AC17
- AC18
- AC19
- AC20
- AC21
- AC22
- AC23
- AC24
- AC25

## Target Files
- `skills/sdw-spec/scripts/validate_spec.cjs`
- `skills/sdw-spec/scripts/spec_creator.cjs`
- `skills/sdw-spec/scripts/sdw_spec.cjs`
- `skills/sdw-run/scripts/sdw_run.cjs`
- `skills/sdw-run/scripts/spec_derivation.cjs`
- `skills/sdw-spec/references/spec_standard.md`
- `skills/sdw-spec/SKILL.md`
- `skills/sdw-project/SKILL.md`
- `skills/sdw-project/references/constitution_format.md`
- `GLOSSARY.md`

## Scope Fence
- **Write fence:** read any project file (the specification's Exact files first as primary context); write only files in the task write set below. Role segregation still governs which files each role may write.
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00166-us-246-spec-template-full-title-on-top.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-test: Added three new focused test files pinning AC1-AC8 red-first without modifying production code, existing tests, docs, or the specification. tests/sdw_00166_validator.test.cjs pins the canonical-format validator findings (title-missing, plan-missing, area-legacy-heading, title-mismatch), tests/sdw_00166_scaffold.test.cjs pins the title-led scaffold with one Implementation Plan area and untruncated long titles, and tests/sdw_00166_run.test.cjs pins sdw-run dry-run failing closed with the rewrite instruction. All AC assertions are red for the intended reasons; no collateral failures or files changed outside the three new test files. — files: tests/sdw_00166_validator.test.cjs, tests/sdw_00166_scaffold.test.cjs, tests/sdw_00166_run.test.cjs

## Prior Partial Progress
A previous worker was abandoned for this task: DAG target-file extraction omitted spec_creator/sdw_spec/sdw_run; AC1-AC8 need canonical scaffold, validator, run format gate; re-dispatch with corrected write set.
The working tree carries no modifications, so start from the current files.

## Architectural Guidance
You are implementing Task 1 for "00166-us-246-spec-template-full-title-on-top". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When `sdw-spec new` or `sdw-spec import` prepares a specification, the system shall write the full title as the first H1 after the frontmatter with no character limit.
- AC2: The system shall place the human prose area directly after the H1 title without a `## Part 1 — For humans` heading.
- AC3: The system shall use the exact heading `## Implementation Plan` for the agent area.
- AC4: If a specification lacks the H1 title or the `## Implementation Plan` heading, then the validator shall fail authoring validation with an actionable error and no single-layer or legacy fallback.
- AC5: If a specification carries the retired `## Part 1 — For humans` or `## Part 2 — For the implementing agent` heading, then the validator shall fail with an `area-legacy-heading` error that names `## Implementation Plan` and the rewrite instruction.
- AC6: When the H1 title text differs from the frontmatter `title` value, the validator shall fail with a `title-mismatch` error.
- AC7: When a specification title exceeds 200 characters, the system shall preserve the complete title in the frontmatter and the H1 without truncation.
- AC8: When `sdw-run` loads a specification that is not in the canonical format, the system shall stop before planning with an error naming the rewrite instruction.

Architectural Approach:
Replace the current dual-layer specification template's reader-named headings with one canonical format whose structure is implicit. The full human-readable title becomes the H1 with no SDW character limit, plain human prose follows it directly, and the implementing agent area is named `## Implementation Plan`. Remove every legacy single-layer fallback, old-heading parser, near-miss marker, and mechanical migration path so the validator recognizes exactly one format. Make the Product Constitution independent of the specification body shape: the agent reads each specification as one artifact and writes the constitution area from its own understanding, while the script keeps only bookkeeping, layout, markers, ledger, and drift checks. Reverse-specs emits the canonical specification shape and is validator-gated before it swaps its output.

Test Plan:
A pre-change spec with `## Part 1 — For humans` and `## Part 2 — For the implementing agent` fails with `area-legacy-heading` and names the rewrite instruction; it never passes as a legacy format.

## Implementation Instructions
Satisfy the existing test suite. Modifying test files is strictly prohibited.

## Invariant Sweep (sdw-rules)
Before coding, run a mandatory invariant sweep: grep the repository (including other skills) for producers and consumers of every touched field/symbol, sibling writers of shared state files, and ordering metadata that selection logic depends on. Cover legacy-data handling when persisted formats change.
When the change alters general inference, mapping, parsing, or classification logic, run a differential/corpus check over in-repo fixtures/specs and report the diff count.
Your evidence `summary` must list invariants considered and sibling writers checked (and the differential diff count when applicable).

## Implementation Rules (sdw-rules)
Load and follow the shared `sdw-rules` skill before acting (installed under `.agents/skills/sdw-rules/` or `skills/sdw-rules/`). It is the canonical source for the rules below.
- **Simplicity first:** write the minimum code that satisfies the assigned criteria; no speculative abstraction, layering, or configurability.
- **Surgical changes:** write only files in the task write set (the scope fence); read any project file for context as needed; no drive-by refactors, renames, or formatting churn.
- **No unrequested features:** implement exactly what the assigned criteria require.

## Test Discipline
- **While iterating:** run only the focused check for the files you touched, such as the single test file that covers them, one case, or `node --check` for syntax; do not re-run the full suite after every edit.
- **Gate-side selection:** the orchestrator gates select the affected tests for the changed delta, with recorded fallbacks to the full suite; workers run focused checks only. Record each focused check you ran in evidence `tests`.

## Prohibited Actions
- Do not run `git commit`, `git push`, `git branch`, `git checkout`, `git worktree`, or `git tag`. The orchestrator owns version control.
- Do not spawn subagents or delegate this task to another agent.
- Do not modify files outside the scope fence.
- Modifying test files is strictly prohibited. Test suite assertions must not be weakened or altered.
- Do not write run state, prompt files, or the specification.
- Do not record a test you did not execute.
- Do not report `status: "success"` while any assigned criterion is unmet.

## Evidence Schema (`.sdw/state/00166-us-246-spec-template-full-title-on-top/run-1797436441571-00166-us-246-spec-template-ful/task-task-1-impl.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-1-impl",
  "status": "",
  "acIds": [],
  "filesChanged": [],
  "tests": [
    {
      "name": "<short test name>",
      "status": "",
      "command": "<command you ran>",
      "result": "<exit code and summary>"
    }
  ],
  "summary": ""
}
```
- `status`: `success` when every assigned criterion is met; otherwise `partial`, `failed`, or `blocked`.
- `acIds`: the assigned criteria this task satisfies.
- `filesChanged`: project-relative paths you actually modified or created.
- `tests`: only commands you actually ran, with their real result; `[]` when nothing is testable. Each entry must be `{"name": "...", "status": "passed|failed|skipped", "command": "...", "result": "..."}` with a non-empty `name` and `status` one of `passed` | `failed` | `skipped`. Record TDD red runs and other failing runs honestly as `failed`; never omit a failing run or mark it `passed`.
- `summary`: one or two sentences describing what changed; the summary must also list invariants considered and sibling writers checked (and the differential diff count when applicable).

## Report Contract
Reply to the parent agent with a compact report, not code and not logs:
1. `taskId` and `status` (`success`, `partial`, `failed`, or `blocked`).
2. The project-relative `filesChanged` list.
3. The acceptance criteria ids satisfied.
4. Each test command executed with its result.
5. Blockers, when any criterion could not be met.
When `status` is not `success`, do not write a success evidence file; the parent will abandon and re-dispatch.

## Finish Command
Run this once the evidence file exists:
```bash
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797436441571-00166-us-246-spec-template-ful --task task-1-impl --evidence .sdw/state/00166-us-246-spec-template-full-title-on-top/run-1797436441571-00166-us-246-spec-template-ful/task-task-1-impl.evidence.json
```
