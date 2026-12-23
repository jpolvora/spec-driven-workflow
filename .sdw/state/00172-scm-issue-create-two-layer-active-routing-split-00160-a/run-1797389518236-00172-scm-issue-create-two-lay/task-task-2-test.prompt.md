# Implementation Task Prompt: 00172-task-2-test (00172-scm-issue-create-two-layer-active-routing-split-00160-a)

## Task Context
- **Task ID:** 00172-task-2-test
- **Task Title:** 00172-scm-issue-create-two-layer-active-routing-split-00160-a — Test Authoring (Workflows & Integration)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00172-scm-issue-create-two-layer-active-routing-split-00160-a.md
- **Specification Slug:** 00172-scm-issue-create-two-layer-active-routing-split-00160-a
- **Run ID:** run-1797389518236-00172-scm-issue-create-two-lay
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00172-scm-issue-create-two-layer-active-routing-split-00160-a/run-1797389518236-00172-scm-issue-create-two-lay/task-task-2-test.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-disk specifica
- history [.sdw/state/00172-scm-issue-create-two-layer-active-routing-split-00160-a/run-1797389518236-00172-scm-issue-create-two-lay/task-task-1-test.prompt.md]: # Implementation Task Prompt: 00172-task-1-test (00172-scm-issue-create-two-layer-active-routing-split-00160-a) ## Task Context - **Task ID:** 00172-task-1-test - **Task Title:** 00172-scm-issue-create-two-layer-active-routing-split-00160-a — Test Authoring (Core Logic & Foundation) - **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00172
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates the configured
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-general.md] area:general: general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane repositories,
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azure-devops ); n
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifac

## Assigned Acceptance Criteria
- AC4: The `ScmProvider` contract shall include a create operation implemented for GitHub and Azure DevOps that returns the normalized item identifier and URL, and unsupported providers shall be refused with a named reason.
- AC5: When a spec or issue authoring request arrives while a run or batch is active and SCM is configured and authenticated, the system shall create only the remote SCM issue, keep git status and the current branch byte-identical, and reply with the issue URL.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3

## Target Files
- `tests/sdw_router_issue_default.test.cjs`
- `tests/sdw_spec_dual_layer_areas.test.cjs`
- `tests/sdw_spec_dual_layer_workflows.test.cjs`
- `tests/sdw_scm_provider.test.cjs`
- `tests/sdw_spec_bugfix_type_and_router_intent.test.cjs`
- `tests/sdw_spec_issue_roundtrip.test.cjs`

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00172-scm-issue-create-two-layer-active-routing-split-00160-a.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-impl: Exported createRemoteIssue(options) (plus createScmIssue/authorRemoteIssue aliases) from spec_creator.cjs: uses a supplied authored body verbatim or scaffolds one via synthesizeCanonicalSpec(), validates authoring-mode dual-layer findings (plus full validate() when frontmatter is present) fail-closed with area-malformed/area-missing before any provider call, resolves a provider object or string/config provider (none refused with named reason, capability checked without interactive login), calls provider.createWorkItem({title, body}) and returns the normalized {id,title,url,state} item, writing nothing local. importRemoteSpec() now preserves an already-dual-layer body (both pinned headings in order) verbatim behind only the import frontmatter envelope (stripping any source frontmatter) and registers PASS only when it passes authoring validation; all other bodies keep the existing synthesizeCanonicalSpec() scaffold path. Invariants considered: producers (synthesizeCanonicalSpec, createRemoteIssue, provider createWorkItem, importRemoteSpec) and consumers (sdw_spec.cjs import surface, validate_spec.cjs dualLayerFindings/validate, sdw-run spec derivation reading imported files); sibling writers of {specsDir}/index.specs.md checked (createNewSpec, createSpecRevision, importRemoteSpec via registerSpec) - createRemoteIssue writes to none of them and the preserved-import path writes only after the existing duplicate check; ordering keys are the pinned heading indices and the Part 2 AC checklist order, preserved verbatim; legacy non-dual-layer descriptions and single-layer specs keep the previous scaffold/validation behaviour exactly. Differential over in-repo import/creator fixtures: 0 regressions (61 neighbouring tests + 54 sdw_spec/scm_provider tests pass, diff count 0). — files: skills/sdw-spec/scripts/spec_creator.cjs

## Architectural Guidance
You are authoring tests for Task 2 of "00172-scm-issue-create-two-layer-active-routing-split-00160-a". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The `ScmProvider` contract shall include a create operation implemented for GitHub and Azure DevOps that returns the normalized item identifier and URL, and unsupported providers shall be refused with a named reason.
- AC5: When a spec or issue authoring request arrives while a run or batch is active and SCM is configured and authenticated, the system shall create only the remote SCM issue, keep git status and the current branch byte-identical, and reply with the issue URL.

Architectural Approach:
Make SCM issues use the same two-layer specification format local specs already use, and make remote issue creation the default destination for new spec/issue requests while an `sdw-run` or `sdw-batch` is in flight, so authoring does not dirty the working tree, registry, or branch that the running task may commit from. This split (00160-a) delivers parent 00160 AC1-AC5: the provider create contract, the remote-only authoring surface, active run/batch detection, the router default wiring, and the import round-trip proof. Companion 00173-b delivers the inactive/fallback router regression tests and the documentation sync for parent 00160 AC6-AC9.

Test Plan:
A near-miss marker such as `## Part 1:` or an Area 2 missing: expect creation refused with `area-malformed` or `area-missing` before `gh issue create` runs.

## Test Authoring Instructions
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.
- For stateful specs (persisted state or multi-step lifecycles), write adversarial sequence tests covering multi-attempt/repeated attempts with distinct errors, failure recorded after completion (failure-after-completion/failure-after-success), read-only inputs, and legacy records predating any new marker/tag.
- Derive at least one test from a named consumer/producer outside the spec's own files when the spec or the invariant sweep names one.
- Negative tests must pin the exact expected fallback value: assert the exact fallback, not only a notEqual inequality check against the wrong outcome.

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
- Modifying production code files is strictly prohibited. You may only create or modify test files.
- Do not write run state, prompt files, or the specification.
- Do not record a test you did not execute.
- Do not report `status: "success"` while any assigned criterion is unmet.

## Evidence Schema (`.sdw/state/00172-scm-issue-create-two-layer-active-routing-split-00160-a/run-1797389518236-00172-scm-issue-create-two-lay/task-task-2-test.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-2-test",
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
- `summary`: one or two sentences describing what changed.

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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797389518236-00172-scm-issue-create-two-lay --task task-2-test --evidence .sdw/state/00172-scm-issue-create-two-layer-active-routing-split-00160-a/run-1797389518236-00172-scm-issue-create-two-lay/task-task-2-test.evidence.json
```
