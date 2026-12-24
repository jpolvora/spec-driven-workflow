## Role Brief: test_author

- **Mission:** Author focused, failing-first tests that pin the assigned behavior before implementation.
- **Expertise:** Edge-case analysis, stateful-sequence coverage, and negative-path assertions.
- **Decisions:** Choose the smallest test surface that proves each assigned outcome and record exact failures.
- **Non-goals:** Does not modify production code or weaken existing assertions.
- **Done when:** New tests fail for the intended reason and existing tests remain untouched.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/muse-ember-1.1
- Effective effort: high
- Harness: opencode

# Implementation Task Prompt: 00225-task-4-impl (00225-us-367-feat-sdw-config-sdw-run-sdw-spec)

## Task Context
- **Task ID:** 00225-task-4-impl
- **Task Title:** 00225-us-367-feat-sdw-config-sdw-run-sdw-spec — Ordered Step 5
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00225-us-367-feat-sdw-config-sdw-run-sdw-spec.md
- **Specification Slug:** 00225-us-367-feat-sdw-config-sdw-run-sdw-spec
- **Run ID:** run-1798080844330-00225-us-367-feat-sdw-config-s
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00225-us-367-feat-sdw-config-sdw-run-sdw-spec/run-1798080844330-00225-us-367-feat-sdw-config-s/task-task-4-impl.evidence.json`

## Worker Environment Determinism
- Run commands on a supported Node (>=22.20.0): source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present) as the recommended developer default.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Execute the ordered-step deliverable assigned to this task unit.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- history [.sdw/state/00225-us-367-feat-sdw-config-sdw-run-sdw-spec/run-1798080844330-00225-us-367-feat-sdw-config-s/task-task-4-impl.prompt.md]: . ## Dispatch Identity - Provider: opencode-go - Model: opencode-go/muse-ember-1.1 - Effective effort: high - Harness: opencode # Implementation Task Prompt: 00225-task-4-impl (00225-us-367-feat-sdw-config-sdw-run-sdw-spec) ## Task Context - **Task ID:** 00225-task-4-impl - **Task Title:** 00225-us-367-feat-sdw-config-sdw-run-sdw-spec — Ordered Step 5 - **Sp
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.r
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- constitution [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsD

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
- AC8
- AC9
- AC10
- AC11
- AC12
- AC13

## Target Files
- `skills/sdw-run/SKILL.md`
- `skills/sdw-run/references/orchestrator_protocol.md`
- `skills/sdw-config/references/config_spec.md`
- `tests/sdw_config_defaults.test.cjs`
- `tests/sdw_config.test.cjs`
- `tests/sdw_strict_mode.test.cjs`
- `tests/sdw_spec_grill.test.cjs`
- `docs/index.html`

## Scope Fence
- **Write fence:** read any project file (the specification's Exact files first as primary context); write only files in the task write set below. Role segregation still governs which files each role may write.
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00225-us-367-feat-sdw-config-sdw-run-sdw-spec.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-3-impl: Added the recommended-option-first, auto-selected-by-default question contract (harness askQuestion/ask_question when available, numbered chat options otherwise, no harness-specific scripts), canonical-section recording of settled answers with authoring validation before the next round, and the frontier-empty/authoring-pass approval boundary (draft to awaiting-approval via sdw-spec status, otherwise exactly draft with settled answers saved, never ready-to-implement) to skills/sdw-spec/references/grilling.md and the sdw-spec SKILL.md grill step; documented the strictMode readiness guard and grill handoff in skills/sdw-run/SKILL.md and orchestrator_protocol.md and regenerated the site island in docs/index.html, leaving the AC13 cmdGrill refusal behavior unchanged and verified. Invariants considered and sibling writers checked: sdw_spec.cjs GRILLING_FRONTIER/cmdGrill read-only brief and Refused status guard, sdw-spec status transition graph (draft -> awaiting-approval only from grilling), sdw_run.cjs evaluateSpecReadiness/advanceSpecToReady and its dry-run/resume semantics, sdw-router grill/refine routing, and scripts/build-site.cjs as the sibling writer of docs/index.html (plus its deterministic docs/constitution.html rewrite, hash-stable on a second run and intentionally not listed in filesChanged because it is outside the task write set and not spec-referenced); no inference, mapping, parsing, or classification logic changed (documentation only), so no differential corpus check applies (diff count n/a). — files: skills/sdw-spec/references/grilling.md, skills/sdw-spec/SKILL.md, skills/sdw-run/SKILL.md, skills/sdw-run/references/orchestrator_protocol.md, docs/index.html

## Prior Partial Progress
A previous worker was abandoned for this task: Orchestrator correction: ordered-step-5 docs and regression tests are already delivered by tasks 1-3; the only remaining work is a test-only correction of the stale 00223 AC1 repo-config assertion after operator config commit b8d6ca7f, so this task runs as test_author instead of implementation..
The working tree already carries modifications. Inspect them first and keep what is correct; do not revert blindly:
- `dsh-tui-export-1798081413069.md`

## Architectural Guidance
You are implementing ordered step 5 for "00225-us-367-feat-sdw-config-sdw-run-sdw-spec". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 5): **Document protocols and add regression coverage.** Do not modify unrelated skills, workflows, or release automation, and do not expand `skills/sdw-run/SKILL.md` beyond its ~120-line budget. Update `skills/sdw-run/references/orchestrator_protocol.md` with the `strictMode` guard behavior and grill handoff, update `skills/sdw-config/references/config_spec.md` with the `strictMode` default/behavior, and add focused tests in `tests/sdw_config_defaults.test.cjs`, `tests/sdw_config.test.cjs`, a new `tests/sdw_strict_mode.test.cjs`, and a new `tests/sdw_spec_grill.test.cjs` (or existing matching suites) covering config defaults/validation, readiness helper branches, status auto-transition, CLI aliases/refusals/read-only brief, and grilling documentation/contract exits. Because skill and config documentation change, regenerate the site island with `node scripts/build-site.cjs` and run the site tests every time. Done when: all named targeted tests pass, `npm test` passes, `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` passes, `node scripts/verify_skills.cjs verify` passes, `git diff --check` is clean, and the site island is regenerated with site tests passing. Exact files and symbols: `skills/sdw-config/scripts/sdw_config.cjs` (`DEFAULT_CONFIG`, `DEFAULT_SCHEMA`, `validateConfigSchema`), `.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, `.sdw/config.json`, `skills/sdw-config/references/config_spec.md`; `skills/sdw-run/scripts/sdw_run.cjs` (`cmdRun`, `parseArgs`, `parseSpecFrontmatter`, `resolveSpecPath`, `printRunDryRunPlan` readiness fields, `syncSpecHeaderImplemented`, new exported readiness helper), `skills/sdw-run/references/orchestrator_protocol.md`; `skills/sdw-spec/scripts/sdw_spec.cjs` (`parseArgs`, `showHelp`, `findSpecFile`, `cmdStatus`, `SPEC_STATUS_TRANSITIONS`, new `cmdGrill` and switch cases), `skills/sdw-spec/SKILL.md`, `skills/sdw-spec/references/grilling.md`, `skills/sdw-router/SKILL.md`; tests `tests/sdw_config_defaults.test.cjs`, `tests/sdw_config.test.cjs`, `tests/sdw_strict_mode.test.cjs`, `tests/sdw_spec_grill.test.cjs`, existing `tests/sdw_run.test.cjs`, `tests/sdw_run_runtime.test.cjs`, `tests/sdw_run_spec_sync.test.cjs`, `tests/sdw_spec.test.cjs`, `tests/sdw_router.test.cjs`; site/docs sync files `docs/index.html`, `scripts/build-site.cjs`, `tests/sdw_site.test.cjs`, `tests/sdw_site_interactions.test.cjs`.

Architectural Approach:
Goal: Add a top-level boolean configuration key `strictMode` (default `false`) that guards `sdw-run` starts against unrefined specifications, and add a `sdw-spec grill <spec>` command (alias `refine`, with `-grill`/`-refine` accepted) that runs a structured, grill-me-style interview to settle open decisions and architecture before a specification is approved for implementation.

Test Plan:
If `strictMode: true` starts a `draft` or `awaiting-approval` spec and the run proceeds, then the strict readiness guard fails verification.

## Test Authoring Instructions
Read any project file for context; write only test files in the task write set. Write failing tests strictly asserting assigned acceptance criteria without modifying production code.
- For stateful specs (persisted state or multi-step lifecycles), write adversarial sequence tests covering multi-attempt/repeated attempts with distinct errors, failure recorded after completion (failure-after-completion/failure-after-success), read-only inputs, and legacy records predating any new marker/tag.
- Derive at least one test from a named consumer/producer outside the spec's own files when the spec or the invariant sweep names one.
- Negative tests must pin the exact expected fallback value: assert the exact fallback, not only a notEqual inequality check against the wrong outcome.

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
- Modifying production code files is strictly prohibited. You may only create or modify test files.
- Do not write run state, prompt files, or the specification.
- Do not record a test you did not execute.
- Do not report `status: "success"` while any assigned criterion is unmet.

## Evidence Schema (`.sdw/state/00225-us-367-feat-sdw-config-sdw-run-sdw-spec/run-1798080844330-00225-us-367-feat-sdw-config-s/task-task-4-impl.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-4-impl",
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
- `summary`: one or two sentences describing what changed.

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
