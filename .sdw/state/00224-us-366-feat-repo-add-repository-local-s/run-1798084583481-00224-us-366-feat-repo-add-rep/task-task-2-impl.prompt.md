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
- Harness: opencode

# Implementation Task Prompt: 00224-task-2-impl (00224-us-366-feat-repo-add-repository-local-s)

## Task Context
- **Task ID:** 00224-task-2-impl
- **Task Title:** 00224-us-366-feat-repo-add-repository-local-s — Workflows & Integration
- **Specification:** /root/source/spec-driven-workflow/.sdw/specs/00224-us-366-feat-repo-add-repository-local-s.md
- **Specification Slug:** 00224-us-366-feat-repo-add-repository-local-s
- **Run ID:** run-1798084583481-00224-us-366-feat-repo-add-rep
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00224-us-366-feat-repo-add-repository-local-s/run-1798084583481-00224-us-366-feat-repo-add-rep/task-task-2-impl.evidence.json`

## Worker Environment Determinism
- Run commands on a supported Node (>=22.20.0): source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present) as the recommended developer default.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- history [.sdw/state/00224-us-366-feat-repo-add-repository-local-s/run-1798083654879-00224-us-366-feat-repo-add-rep/task-task-1-test.prompt.md]: . ## Dispatch Identity - Provider: opencode-go - Model: opencode-go/muse-ember-1.1 - Effective effort: high - Harness: opencode # Implementation Task Prompt: 00224-task-1-test (00224-us-366-feat-repo-add-repository-local-s) ## Task Context - **Task ID:** 00224-task-1-test - **Task Title:** 00224-us-366-feat-repo-add-repository-local-s — Test Authoring (Core 
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-agent-entrypoints.md] area:agent-entrypoints: Current state agent-entrypoints is the always-loaded front door of SDW: sdw-router routes each prompt to the one skill it needs, and sdw-rules supplies the product rules every skill applies. sdw-router scans the canonical skills/ tree and installed .agents/skills/ skills, then matches prompt intent against its determin
- constitution [.sdw/specs/constitution/area-agent-entrypoints.md] area:agent-entrypoints: Prefix Feature --- --- 00003 SDW Router Autoload Skill 00008 SDW Rules Shared Skill — Simplicity, Scope Enclosure, and Anti-Overengineering 00204 feat(sdw-monitor): add read-only monitoring skill core and sdw-router integration 00218 feat(sdw-yolo): add sdw-yolo workflow-skip skill and sdw-router integration 00003-sdw-
- constitution [.sdw/specs/constitution/area-packaging.md] area:packaging: Current state packaging keeps SDW distributable as plain Markdown and Node.js files, installable through several topologies without dependence on any single harness, vendor runtime, or IDE. The repository ships skills as portable files that any agent or harness can consume directly; distribution is an optional convenie
- constitution [.sdw/specs/constitution/area-packaging.md] area:packaging: Prefix Feature --- --- 00006 Packaging, Distribution, and Vercel Skills Compatibility 00026 Ensure Hybrid Mode Compatibility — Global and Local Skills Resolution 00006-packaging-installer-updater Packaging, Distribution, and Vercel Skills Compatibility 00026-ensure-hybrid-mode-compatiblity Ensure Hybrid Mode Compatibil
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvem

## Assigned Acceptance Criteria
- AC4: If a required check fails, an unresolved review thread remains, the merge is refused, or the release workflow fails, then the skill instructions shall stop and report the blocking condition without merging or tagging.
- AC5: The skill instructions shall forbid `--admin`, `--force`, `--delete-branch`, history rewrites, and bypassing failed gates, and shall preserve zero unowned work loss and surgical release-only commits.
- AC6: The change shall not modify `skills/`, `scripts/`, `.github/workflows/release.yml`, or site skill-catalog data, and existing product skill validation checks shall remain green.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3

## Target Files
- `.agents/skills/sdw-release/SKILL.md`

## Scope Fence
- **Write fence:** read any project file (the specification's Exact files first as primary context); write only files in the task write set below. Role segregation still governs which files each role may write.
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/root/source/spec-driven-workflow/.sdw/specs/00224-us-366-feat-repo-add-repository-local-s.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-2-test: Added failing-first tests in tests/sdw_00224_sdw_release_gates.test.cjs pinning AC4 (stop-and-report without merging/tagging on failed checks, unresolved threads, refused merge, failed release workflow; merge gated on green checks and zero unresolved threads; retry with no duplicate PR/tag, named consumer release.yml), AC5 (every --admin/--force/--delete-branch, history-rewrite, and gate-bypass mention must be prohibited, derived from AGENTS.md Never-pass rule; zero unowned work loss; surgical release-only commits; no stage-everything), and AC6 (exact empty git status over skills/, scripts/, .github/workflows/release.yml, docs/index.html plus green product validators). No production code modified. — files: tests/sdw_00224_sdw_release_gates.test.cjs
- task-1-impl: Created instructions-only .agents/skills/sdw-release/SKILL.md covering the ordered release sequence (bump via npm version, changelog, site build, validators, surgical release-only commit on develop, develop-to-master promotion PR, checks/review-thread convergence gated merge with --merge, v<version> tag triggering .github/workflows/release.yml, release workflow watch, gh release view verification, return to develop) with stop-and-report and forbidden-flag guards, and registered scoped autoload plus /sdw-release explicit-authorization routing in AGENTS.md sections 5 and 6. Invariants considered: repository-only boundary vs product skills/, release.yml v* tag trigger, AGENTS.md Never-pass tokens (--admin/--force/--delete-branch), zero unowned work loss, ordering keys (bump/validate before commit/push/PR, green checks and zero unresolved threads before merge, merge before tag, tag before workflow watch/verify, verify before return to develop), and package.json version-sourced v<version> rendering. Sibling writers checked: grep for sdw-release found only the two 00224 test files, the specification, and run state (no existing producer/consumer to update); also checked the .agents/skills/ws-memo precedent and protected paths (git status over skills/, scripts/, .github/workflows/release.yml, docs/index.html was empty). Differential/corpus check: not applicable, no general inference/mapping/parsing/classification logic changed (diff count 0). — files: .agents/skills/sdw-release/SKILL.md, AGENTS.md

## Architectural Guidance
You are implementing Task 2 for "00224-us-366-feat-repo-add-repository-local-s". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: If a required check fails, an unresolved review thread remains, the merge is refused, or the release workflow fails, then the skill instructions shall stop and report the blocking condition without merging or tagging.
- AC5: The skill instructions shall forbid `--admin`, `--force`, `--delete-branch`, history rewrites, and bypassing failed gates, and shall preserve zero unowned work loss and surgical release-only commits.
- AC6: The change shall not modify `skills/`, `scripts/`, `.github/workflows/release.yml`, or site skill-catalog data, and existing product skill validation checks shall remain green.

Architectural Approach:
Goal: Add a repository-only development skill at `.agents/skills/sdw-release/SKILL.md` that automates the full release sequence for `spec-driven-workflow`: bump the version, commit, open a promotion pull request to `master`, converge required checks and review threads, merge, and publish the release tag and GitHub Release. Register the skill in `AGENTS.md` so invoking `/sdw-release` runs the documented release workflow end to end without per-step confirmation.

Test Plan:
If `.agents/skills/sdw-release/` contains a script, binary, or `scripts/` directory, then the instructions-only requirement fails verification.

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

## Evidence Schema (`.sdw/state/00224-us-366-feat-repo-add-repository-local-s/run-1798084583481-00224-us-366-feat-repo-add-rep/task-task-2-impl.evidence.json`)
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
