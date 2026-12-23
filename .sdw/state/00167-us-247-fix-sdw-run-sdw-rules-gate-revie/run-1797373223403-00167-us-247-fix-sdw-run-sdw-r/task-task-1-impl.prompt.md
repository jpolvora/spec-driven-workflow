# Implementation Task Prompt: 00167-task-1-impl (00167-us-247-fix-sdw-run-sdw-rules-gate-revie)

## Task Context
- **Task ID:** 00167-task-1-impl
- **Task Title:** 00167-us-247-fix-sdw-run-sdw-rules-gate-revie — Core Logic & Foundation
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00167-us-247-fix-sdw-run-sdw-rules-gate-revie.md
- **Specification Slug:** 00167-us-247-fix-sdw-run-sdw-rules-gate-revie
- **Run ID:** run-1797373223403-00167-us-247-fix-sdw-run-sdw-r
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00167-us-247-fix-sdw-run-sdw-rules-gate-revie/run-1797373223403-00167-us-247-fix-sdw-run-sdw-r/task-task-1-impl.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- history [.sdw/state/00167-us-247-fix-sdw-run-sdw-rules-gate-revie/run-1797373223403-00167-us-247-fix-sdw-run-sdw-r/task-task-1-test.prompt.md]: # Implementation Task Prompt: 00167-task-1-test (00167-us-247-fix-sdw-run-sdw-rules-gate-revie) ## Task Context - **Task ID:** 00167-task-1-test - **Task Title:** 00167-us-247-fix-sdw-run-sdw-rules-gate-revie — Test Authoring (Core Logic & Foundation) - **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00167-us-247-fix-sdw-run-sdw-rules-ga
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.retro ; a retro
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
- constitution [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence. Pre-PR gates
- constitution [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init

## Assigned Acceptance Criteria
- AC1: When a review-fix commit is submitted, the system shall reject evidence that is not bound to the current run and round, execute the configured verification itself before committing, and refuse to commit when it fails, naming the failing tests.
- AC2: When the fix delta touches `skills/**`, templates, or island inputs, the system shall run the full test suite for review-fix verification instead of an affected selection (shared-delta widening applies).
- AC3: The `sdw-rules doctor` command shall report one violation naming the skill file and line when any `skills/*/SKILL.md` contains a root harness document token (`AGENTS.md`, `README.md`, `GLOSSARY.md`, or `FEATURES.md`).

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC4
- AC5

## Target Files
- `skills/sdw-project/SKILL.md`
- `skills/sdw-run/scripts/sdw_run.cjs`
- `skills/sdw-rules/scripts/sdw_rules.cjs`
- `skills/sdw-run/templates/fixer-scope-fence.md`
- `skills/sdw-run/templates/fixer-instructions.md`
- `scripts/build-site.cjs`
- `skills/sdw-run/references/orchestrator_protocol.md`
- `skills/sdw-rules/SKILL.md`
- `sdw-rules/SKILL.md`
- `skills/sdw-run/scripts/review_evaluator.cjs`
- `skills/sdw-run/templates/fixer-evidence-schema.md`
- `skills/sdw-spec/scripts/validate_spec.cjs`
- `.sdw/specs/00167-us-247-fix-sdw-run-sdw-rules-gate-revie.md`
- `AGENTS.md`
- `README.md`
- `GLOSSARY.md`
- `FEATURES.md`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00167-us-247-fix-sdw-run-sdw-rules-gate-revie.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-test: Add-only TDD tests for assigned AC1/AC2/AC3. AC1 binds fix evidence to run/round/findings and requires fix-finish to self-execute verification and refuse a red suite; AC2 pins shared-delta full-suite widening (skills/**, templates, docs island) and the narrow affected fallback; AC3 pins the sdw-rules doctor purity violation with skill file and 1-based line, matching the named tests/sdw_rules.test.cjs producer. New tests are intentionally red against the unfixed production code; all pre-existing tests in both files still pass. No production code or run state was modified. — files: tests/sdw_rules.test.cjs, tests/sdw_review_fix_fence_regression_tests.test.cjs

## Architectural Guidance
You are implementing Task 1 for "00167-us-247-fix-sdw-run-sdw-rules-gate-revie". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When a review-fix commit is submitted, the system shall reject evidence that is not bound to the current run and round, execute the configured verification itself before committing, and refuse to commit when it fails, naming the failing tests.
- AC2: When the fix delta touches `skills/**`, templates, or island inputs, the system shall run the full test suite for review-fix verification instead of an affected selection (shared-delta widening applies).
- AC3: The `sdw-rules doctor` command shall report one violation naming the skill file and line when any `skills/*/SKILL.md` contains a root harness document token (`AGENTS.md`, `README.md`, `GLOSSARY.md`, or `FEATURES.md`).

Architectural Approach:
A `sdw-run` delivery should not reach Step 8 (ship) with a red full test suite caused by an earlier review-fix commit, and `sdw-rules doctor` should catch product-skill purity violations at authoring time instead of leaving them for the full suite at ship time.

Test Plan:
Mismatched evidence file from another run (00152 Step 7 round 2): evidence lists `tests/sdw_site.test.cjs` from spec 00114 while the real fixer files stay dirty and the listed file is unchanged. Expected: fix-finish refuses with a binding or membership error, prints no "Recorded fix commit", and the round stays at 2 (the incident advanced it and needed manual commit `db9dfe8`).

## Implementation Instructions
Satisfy the existing test suite. Modifying test files is strictly prohibited.

## Invariant Sweep (sdw-rules)
Before coding, run a mandatory invariant sweep: grep the repository (including other skills) for producers and consumers of every touched field/symbol, sibling writers of shared state files, and ordering metadata that selection logic depends on. Cover legacy-data handling when persisted formats change.
When the change alters general inference, mapping, parsing, or classification logic, run a differential/corpus check over in-repo fixtures/specs and report the diff count.
Your evidence `summary` must list invariants considered and sibling writers checked (and the differential diff count when applicable).

## Implementation Rules (sdw-rules)
Load and follow the shared `sdw-rules` skill before acting (installed under `.agents/skills/sdw-rules/` or `skills/sdw-rules/`). It is the canonical source for the rules below.
- **Simplicity first:** write the minimum code that satisfies the assigned criteria; no speculative abstraction, layering, or configurability.
- **Surgical changes:** touch only the scope fence; no drive-by refactors, renames, or formatting churn.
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

## Evidence Schema (`.sdw/state/00167-us-247-fix-sdw-run-sdw-rules-gate-revie/run-1797373223403-00167-us-247-fix-sdw-run-sdw-r/task-task-1-impl.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797373223403-00167-us-247-fix-sdw-run-sdw-r --task task-1-impl --evidence .sdw/state/00167-us-247-fix-sdw-run-sdw-rules-gate-revie/run-1797373223403-00167-us-247-fix-sdw-run-sdw-r/task-task-1-impl.evidence.json
```
