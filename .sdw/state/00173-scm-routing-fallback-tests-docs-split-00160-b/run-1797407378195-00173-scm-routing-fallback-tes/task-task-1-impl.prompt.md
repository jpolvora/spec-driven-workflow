# Implementation Task Prompt: 00173-task-1-impl (00173-scm-routing-fallback-tests-docs-split-00160-b)

## Task Context
- **Task ID:** 00173-task-1-impl
- **Task Title:** Implement 00173-scm-routing-fallback-tests-docs-split-00160-b
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00173-scm-routing-fallback-tests-docs-split-00160-b.md
- **Specification Slug:** 00173-scm-routing-fallback-tests-docs-split-00160-b
- **Run ID:** run-1797407378195-00173-scm-routing-fallback-tes
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00173-scm-routing-fallback-tests-docs-split-00160-b/run-1797407378195-00173-scm-routing-fallback-tes/task-task-1-impl.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- history [.sdw/state/00172-scm-issue-create-two-layer-active-routing-split-00160-a/run-1797389518236-00172-scm-issue-create-two-lay/step-7-fix-round-1.prompt.md]: # Code Review Remediation Brief: 00172-scm-issue-create-two-layer-active-routing-split-00160-a (Round 1) - **Run ID:** run-1797389518236-00172-scm-issue-create-two-lay - **Role:** review_fixer (surgical remediation subagent) ## Worker Environment Determinism - Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azure-devops ); n
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/batch-{batchId}.j
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step

## Assigned Acceptance Criteria
- AC1: While no run or batch is active, the system shall keep today's routing, sending issue wording to SCM in two-layer format and spec wording to a local specification.
- AC2: If SCM is unconfigured or unauthenticated during an active run or batch, then the system shall fall back to a local specification with a notice naming the reason and shall start no interactive authentication flow.
- AC3: The system shall provide router tests covering active with configured and authenticated SCM routing to an issue, active with unconfigured SCM routing to a local spec with a notice, and inactive routing unchanged.
- AC4: The system shall update `skills/sdw-router/SKILL.md` and its routing table, `skills/sdw-spec/SKILL.md` and `scm_contract.md`, `FEATURES.md`, and `docs/index.html` in the same change, regenerating the skills-data island and running the site tests.

## Target Files
- `skills/sdw-router/SKILL.md`
- `skills/sdw-spec/SKILL.md`
- `docs/index.html`
- `skills/sdw-router/references/routing_table.md`
- `skills/sdw-spec/references/scm_contract.md`
- `scripts/build-site.cjs`
- `skills/sdw-spec/scripts/providers/base.cjs`
- `skills/sdw-router/scripts/sdw_router.cjs`
- `references/routing_table.md`
- `skills/sdw-spec/scripts/scm_provider_contract.cjs`
- `skills/sdw-config/scripts/sdw_config.cjs`
- `.sdw/config.json`
- `skills/sdw-run/scripts/sdw_run.cjs`
- `skills/sdw-batch/scripts/batch_queue.cjs`
- `skills/sdw-spec/scripts/validate_spec.cjs`
- `.sdw/specs/00173-scm-routing-fallback-tests-docs-split-00160-b.md`
- `skills/sdw-rules/scripts/sdw_rules.cjs`
- `skills/sdw-memory/scripts/sdw_memory.cjs`
- `FEATURES.md`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00173-scm-routing-fallback-tests-docs-split-00160-b.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-test: Authored 10 tests across three test files for all four ACs. AC1/AC2/AC3 are regression pins for the inactive, unconfigured/none, unauthenticated, missing-CLI, and tri-state router branches delivered by companion 00172-a and are green (the spec's step-1 Done-when explicitly requires them green); they assert exact fallback values and assert no interactive auth flow. AC4 has four TDD-red doc/island assertions pinning the active-run default, two-layer body, inactive routing, named fallback notice, tree-clean guarantee, and regenerated skills-data island, plus one green generator-regeneration pin. No production or non-test file was modified. — files: tests/sdw_router_issue_default.test.cjs, tests/sdw_site.test.cjs, tests/sdw_site_interactions.test.cjs

## Architectural Guidance
You are implementing the feature "00173-scm-routing-fallback-tests-docs-split-00160-b". Satisfy the existing test suite for the following acceptance criteria without modifying test files:
- AC1: While no run or batch is active, the system shall keep today's routing, sending issue wording to SCM in two-layer format and spec wording to a local specification.
- AC2: If SCM is unconfigured or unauthenticated during an active run or batch, then the system shall fall back to a local specification with a notice naming the reason and shall start no interactive authentication flow.
- AC3: The system shall provide router tests covering active with configured and authenticated SCM routing to an issue, active with unconfigured SCM routing to a local spec with a notice, and inactive routing unchanged.
- AC4: The system shall update `skills/sdw-router/SKILL.md` and its routing table, `skills/sdw-spec/SKILL.md` and `scm_contract.md`, `FEATURES.md`, and `docs/index.html` in the same change, regenerating the skills-data island and running the site tests.

Architectural Approach:
Pin and document the routing behaviour around the new SCM issue creation path: while no run or batch is active, routing stays exactly as today (issue wording to SCM in two-layer format, spec wording to a local specification); while a run or batch is active but SCM is unconfigured or unauthenticated, authoring falls back to a local specification with a one-line notice naming the reason and no interactive login; and the router, spec, contract, feature, and site documentation describe that contract. This split (00160-b) delivers parent 00160 AC6-AC9, renumbered locally AC1-AC4; companion 00172-a delivers parent AC1-AC5 (provider create, remote-only authoring, active-run detection, router wiring, import round-trip).

Test Plan:
`scmProvider: "none"` during an active run: expect a local specification and the notice `SCM provider is disabled (none)`, with no remote call.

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

## Evidence Schema (`.sdw/state/00173-scm-routing-fallback-tests-docs-split-00160-b/run-1797407378195-00173-scm-routing-fallback-tes/task-task-1-impl.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797407378195-00173-scm-routing-fallback-tes --task task-1-impl --evidence .sdw/state/00173-scm-routing-fallback-tests-docs-split-00160-b/run-1797407378195-00173-scm-routing-fallback-tes/task-task-1-impl.evidence.json
```
