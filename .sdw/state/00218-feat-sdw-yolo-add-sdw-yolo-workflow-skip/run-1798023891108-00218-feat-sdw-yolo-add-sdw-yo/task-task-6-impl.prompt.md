## Role Brief: implementation

- **Mission:** Make the smallest production change that satisfies the assigned outcomes and existing tests.
- **Expertise:** Reading the surrounding codebase, preserving invariants, and verifying with focused checks.
- **Decisions:** Match existing patterns; prefer clarity over new abstraction; stop at the requested scope.
- **Non-goals:** Does not edit tests, restate requirements, or refactor unrelated code.
- **Done when:** Focused checks pass and every changed file is inside the permitted scope.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/muse-ember-1.1
- Effective effort: high
- Harness: antigravity

# Implementation Task Prompt: 00218-task-6-impl (00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip)

## Task Context
- **Task ID:** 00218-task-6-impl
- **Task Title:** 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip — Ordered Step 3
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip.md
- **Specification Slug:** 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip
- **Run ID:** run-1798023891108-00218-feat-sdw-yolo-add-sdw-yo
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip/run-1798023891108-00218-feat-sdw-yolo-add-sdw-yo/task-task-6-impl.evidence.json`

## Worker Environment Determinism
- Run commands on a supported Node (>=22.20.0): source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present) as the recommended developer default.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Execute the ordered-step deliverable assigned to this task unit.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.r
- history [.sdw/state/00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip/run-1798023891108-00218-feat-sdw-yolo-add-sdw-yo/task-task-1-impl.prompt.md]: ## Dispatch Identity - Provider: opencode-go - Model: opencode-go/muse-ember-1.1 - Effective effort: high - Harness: antigravity # Implementation Task Prompt: 00218-task-1-impl (00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip) ## Task Context - **Task ID:** 00218-task-1-impl - **Task Title:** 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip — Core Logic & Found
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions,

## Assigned Acceptance Criteria
- (none assigned; treat the task description as the requirement)

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC4
- AC5
- AC6
- AC7

## Target Files
- `tests/sdw_yolo.test.cjs`

## Scope Fence
- **Write fence:** read any project file (the specification's Exact files first as primary context); write only files in the task write set below. Role segregation still governs which files each role may write.
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-5-impl: Added sdw-yolo routing documentation to skills/sdw-router/SKILL.md (one Routing Matrix row, now 76 lines <= 120 budget) and skills/sdw-router/references/routing_table.md (### Skill: `sdw-yolo` section matching existing entries), and waived skills/sdw-router/scripts/sdw_router.cjs because commit cc931313 already implemented INTENT_RULES['sdw-yolo'], knownExplicitSkills membership, and leading explicit invocation precedence. Invariants considered: <= 120-line Tier 1 budget, sdw-rules cross-reference and product-skill purity (no AGENTS.md/README.md/GLOSSARY.md/FEATURES.md tokens), canonical skippedSteps order, explicit confirmation before execution, leading invocation precedence over mentioned skills, and missing-skill fail-closed error. Sibling writers/consumers checked via git grep: skills/sdw-router/scripts/sdw_router.cjs, skills/sdw-router/references/consumer_agents_setup.md, skills/sdw-run/scripts/dag_planner.cjs, skills/sdw-project/scripts/sdw_project.cjs, tests/sdw_router.test.cjs, tests/sdw_yolo.test.cjs, tests/sdw_00166_fix_round1.test.cjs, tests/sdw_code_review.test.cjs, tests/sdw_site.test.cjs, and docs/index.html (intentionally not regenerated here; owned by task-7-impl). Differential diff count: n/a (no inference, parsing, or mapping code modified). Environment notes: node v26.14.0 (>=22.20.0); memo search "sdw-yolo" returned no records and memo search "sdw-router" returned 4 records (1 active trap: never-implement-from-spec-request, 3 archived). — files: skills/sdw-router/SKILL.md, skills/sdw-router/references/routing_table.md

## Architectural Guidance
You are implementing ordered step 3 for "00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 3): **Add unit tests in `tests/sdw_yolo.test.cjs`** Cover `sdw_yolo.cjs plan` Markdown output, `--json` schema, leading prefix stripping (`/sdw-yolo`, `@sdw-yolo`, `sdw-yolo`), prompt summarization/truncation, repeatable `--step` and `--recommend` flags, skipped workflow disclosure, responsibility notice, zero disk writes, exit `1` on missing/empty prompt and unknown/incomplete flags, plus `sdw-router` tests for leading explicit `/sdw-yolo` (including prompts mentioning `sdw-spec`, `sdw-run`, and `sdw-ship-pr`), natural-language yolo/skip-workflow phrases, and missing-skill error handling. - Done when: `node --test tests/sdw_yolo.test.cjs` exits `0`.

Architectural Approach:
**Goal:** Add the `sdw-yolo` skill and integrate it with `sdw-router` so developers can intentionally skip the full SDW `spec -> run -> ship` pipeline for small, ad-hoc requests after reviewing a proposed plan and explicitly confirming.

Test Plan:
Empty, whitespace-only, or prefix-only prompt (`"/sdw-yolo   "`): exits `1` with actionable stderr error and emits no confirmation prompt.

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
- **Spec-declared regression tests:** test files declared in the specification's ordered steps or Exact files list are mandatory deliverables: create or update them, run them, list them in `filesChanged`, and record a passing `tests` entry naming each declared file. Never report an acceptance criterion satisfied while a declared regression test file is unchanged or unrun.

## Test Discipline
- **While iterating:** run only the focused check for the files you touched, such as the single test file that covers them, one case, or `node --check` for syntax; do not re-run the full suite after every edit.
- **Gate-side selection:** the orchestrator gates select the affected tests for the changed delta, with recorded fallbacks to the full suite; workers run focused checks only. Record each focused check you ran in evidence `tests`.
- **Declared regression tests:** run each spec-declared regression test file you create or update itself, and record a `passed` entry whose `name` or `command` names that file in evidence `tests`.

## Prohibited Actions
- Do not run `git commit`, `git push`, `git branch`, `git checkout`, `git worktree`, or `git tag`. The orchestrator owns version control.
- Do not spawn subagents or delegate this task to another agent.
- Do not modify files outside the scope fence.
- Modifying test files is strictly prohibited. Test suite assertions must not be weakened or altered.
- Do not write run state, prompt files, or the specification.
- Do not record a test you did not execute.
- Do not report `status: "success"` while any assigned criterion is unmet.

## Evidence Schema (`.sdw/state/00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip/run-1798023891108-00218-feat-sdw-yolo-add-sdw-yo/task-task-6-impl.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-6-impl",
  "status": "",
  "acIds": [],
  "filesChanged": [],
  "exactFileWaivers": [
    {
      "path": "<project-relative exact-file path intentionally left unchanged>",
      "reason": "<non-empty truthful reason it was left unchanged; never a token edit made only to satisfy the gate>"
    }
  ],
  "writeSetDeclarations": [
    {
      "path": "<project-relative file referenced by the specification but outside the task write set>",
      "reason": "<non-empty truthful reason the file had to change>"
    }
  ],
  "noChange": false,
  "noChangeReason": "<non-empty reason; required only when noChange is true>",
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
- `exactFileWaivers`: use only when an exact-file path inside your write set is intentionally left unchanged. Record one entry per such path as `{"path": "<project-relative exact-file path>", "reason": "<non-empty, truthful reason it was left unchanged>"}`. The reason must be non-empty; never make a token edit solely to satisfy the exact-file coverage gate. Omit the field (or use `[]`) when every exact-file path is changed or none applies.
- `writeSetDeclarations`: declare an out-of-set changed file only when the specification references that path in a normative section and the change is genuinely required. Record `{"path": "<project-relative file>", "reason": "<non-empty truthful reason>"}`. Only a specification-referenced file with a non-empty reason is accepted; never use this to widen the fence for an unrelated file.
- `noChange` / `noChangeReason`: use only when the assigned criteria are already satisfied by the baseline and no work is needed (an honest no-work completion). Set `noChange: true`, `filesChanged: []`, `status: "success"`, a non-empty `noChangeReason`, and at least one named passing test. Leave `noChange` false (or omit both fields) otherwise; `noChange` is never a substitute for an exact-file waiver.
- `tests`: only commands you actually ran, with their real result; `[]` when nothing is testable. Each entry must be `{"name": "...", "status": "passed|failed|skipped", "command": "...", "result": "..."}` with a non-empty `name` and `status` one of `passed` | `failed` | `skipped`. Record TDD red runs and other failing runs honestly as `failed`; never omit a failing run or mark it `passed`. When the specification declares regression test files, record at least one `passed` entry whose `name` or `command` names each declared file.
- `summary`: one or two sentences describing what changed; the summary must also list invariants considered and sibling writers checked (and the differential diff count when applicable).

## Report Contract
Reply to the parent agent with a compact report, not code and not logs:
1. `taskId` and `status` (`success`, `partial`, `failed`, or `blocked`).
2. The project-relative `filesChanged` list.
3. The acceptance criteria ids satisfied.
4. Each test command executed with its result.
5. Blockers, when any criterion could not be met.
When `status` is not `success`, do not write a success evidence file; the parent will abandon and re-dispatch.
The parent submits `task finish` from the evidence file path after the worker reports; do not run it yourself.

## Finish Command
Do not run `task finish` yourself. After the worker reports, the parent submits `task finish` from the evidence file path; the parent owns submission and the worker must not run it.
