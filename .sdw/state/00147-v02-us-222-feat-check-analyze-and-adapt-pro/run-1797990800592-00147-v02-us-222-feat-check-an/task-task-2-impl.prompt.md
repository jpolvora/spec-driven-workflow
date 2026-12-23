## Role Brief: implementation

- **Mission:** Make the smallest production change that satisfies the assigned outcomes and existing tests.
- **Expertise:** Reading the surrounding codebase, preserving invariants, and verifying with focused checks.
- **Decisions:** Match existing patterns; prefer clarity over new abstraction; stop at the requested scope.
- **Non-goals:** Does not edit tests, restate requirements, or refactor unrelated code.
- **Done when:** Focused checks pass and every changed file is inside the permitted scope.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/deepseek-v4.1-flash
- Effective effort: high
- Harness: opencode

# Implementation Task Prompt: 00147-task-2-impl (00147-v02-us-222-feat-check-analyze-and-adapt-pro)

## Task Context
- **Task ID:** 00147-task-2-impl
- **Task Title:** 00147-v02-us-222-feat-check-analyze-and-adapt-pro — Workflows & Integration
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00147-v02-us-222-feat-check-analyze-and-adapt-pro.md
- **Specification Slug:** 00147-v02-us-222-feat-check-analyze-and-adapt-pro
- **Run ID:** run-1797990800592-00147-v02-us-222-feat-check-an
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00147-v02-us-222-feat-check-analyze-and-adapt-pro/run-1797990800592-00147-v02-us-222-feat-check-an/task-task-2-impl.evidence.json`

## Worker Environment Determinism
- Run commands on a supported Node (>=22.20.0): source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present) as the recommended developer default.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- history [.sdw/state/00147-v02-us-222-feat-check-analyze-and-adapt-pro/run-1797990800592-00147-v02-us-222-feat-check-an/task-task-1-impl.prompt.md]: Dispatch Identity - Provider: opencode-go - Model: opencode-go/deepseek-v4.1-flash - Effective effort: high - Harness: opencode # Implementation Task Prompt: 00147-task-1-impl (00147-v02-us-222-feat-check-analyze-and-adapt-pro) ## Task Context - **Task ID:** 00147-task-1-impl - **Task Title:** 00147-v02-us-222-feat-check-analyze-and-adapt-pro — Core Logic & 
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.r
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
- constitution [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and m

## Assigned Acceptance Criteria
- AC4: When CI runs, the system shall execute `npm test` on Node 22, 24, and 26 through a matrix strategy in `.github/workflows/ci.yml` asserted by `tests/sdw_github_actions.test.cjs` while operational workflows keep the supported recommended default Node 22.
- AC5: While `.nvmrc` remains `22` as the recommended developer default, the system shall state the widened `>=22.20.0` range consistently across AGENTS.md, README.md, FEATURES.md, docs/index.html regenerated by `node scripts/build-site.cjs`, docs/constitution.html, skills docs and prompts, product guarantees, and constitution stack claims without live `>=22.20.0 <23` or Node-22-only claims remaining, verified by `tests/sdw_site.test.cjs` and `tests/sdw_site_interactions.test.cjs`.
- AC6: The system shall preserve zero runtime dependencies, `.cjs` standard-library-only scripts, deterministic CLI anchors, and version-agnostic test assertions across Node 22, 24, and 26 without per-version branching or version-specific configuration.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3

## Target Files
- `skills/sdw-run/scripts/node_version_check.cjs`
- `skills/sdw-run/templates/worker-environment.md`
- `docs/index.html`
- `skills/sdw-rules/SKILL.md`
- `skills/sdw-rules/references/product_guarantees.md`
- `skills/sdw-security-checks/SKILL.md`
- `skills/sdw-code-review/scripts/sdw_code_review.cjs`
- `docs/constitution.html`
- `skills/sdw-run/references/orchestrator_protocol.md`
- `scripts/build-site.cjs`
- `.sdw/state/run-1797329910027-00147-v01-feat-check-an.state.json`
- `skills/sdw-memory/scripts/sdw_memory.cjs`
- `.github/workflows/ci.yml`
- `skills/sdw-run/scripts/sdw_run.cjs`
- `skills/sdw-retro/scripts/retro.cjs`
- `skills/sdw-config/scripts/sdw_config.cjs`
- `skills/sdw-rules/scripts/sdw_rules.cjs`
- `skills/sdw-spec/scripts/sdw_spec.cjs`
- `.github/workflows/release.yml`
- `.github/workflows/deploy-site.yml`
- `.github/workflows/agentic-code-review.yml`
- `skills/sdw-spec/scripts/validate_spec.cjs`
- `$NVM_DIR/nvm.sh`
- `22//.20//.0`

## Scope Fence
- **Write fence:** read any project file (the specification's Exact files first as primary context); write only files in the task write set below. Role segregation still governs which files each role may write.
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00147-v02-us-222-feat-check-analyze-and-adapt-pro.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-2-test: Authored failing-first tests for AC4-AC6: tests/sdw_github_actions.test.cjs now asserts the Node 22/24/26 CI test matrix and Node 22 operational workflow default; tests/sdw_site.test.cjs and tests/sdw_site_interactions.test.cjs sweep live docs, skills, prompts, package metadata, constitution stack claims, docs/index.html/island copy, and generator regeneration for widened >=22.20.0 wording with no stale Node-22-only or <23 claims, while pinning zero runtime dependencies, stdlib-only .cjs scripts, deterministic CLI anchors, and version-agnostic tests/configuration with no per-major branching. Two unrelated target test files were left unchanged with exact-file waivers. — files: tests/sdw_github_actions.test.cjs, tests/sdw_site.test.cjs, tests/sdw_site_interactions.test.cjs

## Architectural Guidance
You are implementing Task 2 for "00147-v02-us-222-feat-check-analyze-and-adapt-pro". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: When CI runs, the system shall execute `npm test` on Node 22, 24, and 26 through a matrix strategy in `.github/workflows/ci.yml` asserted by `tests/sdw_github_actions.test.cjs` while operational workflows keep the supported recommended default Node 22.
- AC5: While `.nvmrc` remains `22` as the recommended developer default, the system shall state the widened `>=22.20.0` range consistently across AGENTS.md, README.md, FEATURES.md, docs/index.html regenerated by `node scripts/build-site.cjs`, docs/constitution.html, skills docs and prompts, product guarantees, and constitution stack claims without live `>=22.20.0 <23` or Node-22-only claims remaining, verified by `tests/sdw_site.test.cjs` and `tests/sdw_site_interactions.test.cjs`.
- AC6: The system shall preserve zero runtime dependencies, `.cjs` standard-library-only scripts, deterministic CLI anchors, and version-agnostic test assertions across Node 22, 24, and 26 without per-version branching or version-specific configuration.

Architectural Approach:
Make this project run transparently on every Node.js version from 22.20 upward (22, 24, 26 and beyond, with no upper bound) instead of the pinned `>=22.20.0 <23`: the same commands, gates, test suite, and user workflow behave identically on any supported major, with no per-version branching, no per-version configuration, and no runtime dependency changes. The declared range stays single-sourced in `package.json` `engines.node`, `.nvmrc` stays the recommended developer default (`22`), and every live claim, test, CI leg, doc, site page, agent instruction, and constitution entry agrees on the widened range. Delivery runs end to end through the normal skill lifecycle: refine/validate, feature branch, full `sdw-run`, ship PR, review convergence, merge to `develop`, and patch release.

Test Plan:
Mocked below-floor Node (v22.19.9 or v20.x) at pretest, `sdw-run` CLI, or `runVerificationGates`: expect exactly one actionable error line naming the range and `nvm use`, non-zero exit, and zero test files/gate work executed.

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

## Evidence Schema (`.sdw/state/00147-v02-us-222-feat-check-analyze-and-adapt-pro/run-1797990800592-00147-v02-us-222-feat-check-an/task-task-2-impl.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-2-impl",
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
