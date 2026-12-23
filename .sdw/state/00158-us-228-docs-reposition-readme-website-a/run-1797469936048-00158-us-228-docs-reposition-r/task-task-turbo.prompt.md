## Role Brief: implementation

- **Mission:** Make the smallest production change that satisfies the assigned outcomes and existing tests.
- **Expertise:** Reading the surrounding codebase, preserving invariants, and verifying with focused checks.
- **Decisions:** Match existing patterns; prefer clarity over new abstraction; stop at the requested scope.
- **Non-goals:** Does not edit tests, restate requirements, or refactor unrelated code.
- **Done when:** Focused checks pass and every changed file is inside the permitted scope.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/hy4-flash
- Effective effort: default
- Harness: dsh

# Implementation Task Prompt: 00158-task-turbo (00158-us-228-docs-reposition-readme-website-a)

## Task Context
- **Task ID:** 00158-task-turbo
- **Task Title:** Turbo: 00158-us-228-docs-reposition-readme-website-a
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00158-us-228-docs-reposition-readme-website-a.md
- **Specification Slug:** 00158-us-228-docs-reposition-readme-website-a
- **Run ID:** run-1797469936048-00158-us-228-docs-reposition-r
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00158-us-228-docs-reposition-readme-website-a/run-1797469936048-00158-us-228-docs-reposition-r/task-task-turbo.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Implement the whole specification in one task (turbo short path: DAG decomposition skipped). Map every acceptance criterion in evidence acEvidence to an existing project-relative file.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- history [.sdw/state/00171-turbo-guardrail-snapshot-docs-split-00159-b/run-1797384021121-00171-turbo-guardrail-snapshot/step-7-fix-round-1.prompt.md]: # Code Review Remediation Brief: 00171-turbo-guardrail-snapshot-docs-split-00159-b (Round 1) - **Run ID:** run-1797384021121-00171-turbo-guardrail-snapshot - **Role:** review_fixer (surgical remediation subagent) ## Worker Environment Determinism - Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where p
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Current state sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/bat
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
- constitution [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step

## Assigned Acceptance Criteria
- AC1: The README.md, FEATURES.md, and docs/index.html copy shall contain no workflow-skills remake or reimagining framing, and README.md shall replace the removed introduction and Why the Rework subsection with self-standing positioning.
- AC2: When a reader opens the README or the website hero and FAQ, the documentation shall describe SDW as spec-driven development plus test-driven development: spec-first contract, fenced test-backed implementation, scored gates, review loops, and fail-closed advancement.
- AC3: The rewritten copy shall name the mechanism (gate, fence, score, or loop) behind every virtue claim and shall remove or substantiate unbacked superlatives such as unprecedented and guaranteed.
- AC4: The documentation shall highlight the constitution-ready story: the generated constitution bundle, the automatic delivery-time update hook, the area-split current-state and reconstructive fold, memory query-back, and fenced reverse-specs.
- AC5: The documentation shall highlight flexible configuration: one schema-validated .sdw/config.json covering per-role models and efforts, judge mode and thresholds, SCM provider, branching presets and lanes, execution modes, and feature toggles.
- AC6: The documentation shall present the turbo fast path with its guardrails (explicit opt-in, size limits, retained evidence gate, and PR disclosure) and shall not present turbo as a quality bypass.
- AC7: The documentation shall represent the configuration schema audit grouped by feature: autonomy dials (autoShip, autoMerge, push, and fast cleanup), nine-role llmConfig routing with availableModels validation, judge and review execution modes and timeouts, verification gates and test segregation, pre-PR discovery obligations, retro follow-up policy, 17-adapter harness auto-detection, portable path tokens, and the convergence preemption budget.
- AC8: The documentation shall highlight configurable subagents: one fresh context-fenced worker per task, bounded memory enrichment of at most 10 hints at dispatch and authoring, judge and reviewer bundles fenced to criteria and diff, per-role model and effort routing in llmConfig, and on-disk state, artifacts, and evidence that keep orchestrator context lean and token spend proportional to the change.
- AC9: The documentation shall highlight DAG decomposition: the criteria-count classifier with unit caps and split-required proposals, the wave and dependency structure with test-before-implementation pairing, context-fenced per-task dispatch, and one checkpoint commit per accepted task.
- AC10: The documentation shall highlight delegated code review: sdw-code-review as the sole review authority, a fresh-context reviewer, a separate fixer role with re-audit and same-class sweep duties, bounded rounds with ceiling-exhaustion recovery, continuous-integration agentic review, and the local review dry run.
- AC11: The documentation shall mention each front-door, discipline, and distribution feature: sdw-router intent routing with its clarification gate and pass-through, sdw-rules doctor, audit-spec, and log-trap tooling, three-tier progressive disclosure as tested token efficiency, and npx skills project or global installation with sdw-config and sdw-doctor lifecycle.
- AC12: The documentation shall mention crash safety and standalone tools: resumable run state with checkpoint commits and tags, command-mode DAG execution, standalone sdw-code-review with the local review dry run, and the fault-injection-proven native test suite.
- AC13: The documentation shall explain the self-improvement loop: dogfooded specification runs upgrade skills/ through the same gates, retro candidates and memory records feed future authoring and dispatch under operator decisions rather than silent self-modification, and regression tests plus constitution refresh make each lesson permanent.
- AC14: The documentation shall explain ship, converge, and retro as first-class features: gated idempotent pull-request shipping with observed-merge recording, thread convergence that pushes fixes before resolving and never self-approves, and evidence-bound retrospectives whose candidates route to specifications, memory, or operator edits.
- AC15: The documentation shall explain two-layer specifications: human prose in Part 1 and an executor brief in Part 2 of one file, single-sourced normative criteria, dual-area scaffolding on new and import, format-aware fail-closed validation that leaves legacy specs unchanged, and Area 1 and Area 2 as constitution fold sources.
- AC16: The documentation shall mention at least once in README or website copy each remaining inventory item: memory backends, batch, sandbox, and second-pass modes, ship, security, fault-injection, retro, and doctor machinery, the specification lifecycle, and the harness-agnostic zero-dependency platform.
- AC17: When the copy edits are complete, the system shall regenerate the site island with node scripts/build-site.cjs, pass the site tests, and update GLOSSARY.md if new terms were introduced.

## Target Files
- `README.md`
- `FEATURES.md`
- `docs/index.html`
- `GLOSSARY.md`
- `scripts/build-site.cjs`
- `tests/sdw_site.test.cjs`
- `tests/sdw_site_interactions.test.cjs`

## Scope Fence
- **Write fence:** read any project file (the specification's Exact files first as primary context); write only files in the task write set below. Role segregation still governs which files each role may write.
- **Permitted:** the target files above, plus new files required by the assigned criteria.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00158-us-228-docs-reposition-readme-website-a.md`); report a needed spec change instead.

## Architectural Guidance
You are implementing the feature "00158-us-228-docs-reposition-readme-website-a" in turbo mode. Satisfy every acceptance criterion:
- AC1: The README.md, FEATURES.md, and docs/index.html copy shall contain no workflow-skills remake or reimagining framing, and README.md shall replace the removed introduction and Why the Rework subsection with self-standing positioning.
- AC2: When a reader opens the README or the website hero and FAQ, the documentation shall describe SDW as spec-driven development plus test-driven development: spec-first contract, fenced test-backed implementation, scored gates, review loops, and fail-closed advancement.
- AC3: The rewritten copy shall name the mechanism (gate, fence, score, or loop) behind every virtue claim and shall remove or substantiate unbacked superlatives such as unprecedented and guaranteed.
- AC4: The documentation shall highlight the constitution-ready story: the generated constitution bundle, the automatic delivery-time update hook, the area-split current-state and reconstructive fold, memory query-back, and fenced reverse-specs.
- AC5: The documentation shall highlight flexible configuration: one schema-validated .sdw/config.json covering per-role models and efforts, judge mode and thresholds, SCM provider, branching presets and lanes, execution modes, and feature toggles.
- AC6: The documentation shall present the turbo fast path with its guardrails (explicit opt-in, size limits, retained evidence gate, and PR disclosure) and shall not present turbo as a quality bypass.
- AC7: The documentation shall represent the configuration schema audit grouped by feature: autonomy dials (autoShip, autoMerge, push, and fast cleanup), nine-role llmConfig routing with availableModels validation, judge and review execution modes and timeouts, verification gates and test segregation, pre-PR discovery obligations, retro follow-up policy, 17-adapter harness auto-detection, portable path tokens, and the convergence preemption budget.
- AC8: The documentation shall highlight configurable subagents: one fresh context-fenced worker per task, bounded memory enrichment of at most 10 hints at dispatch and authoring, judge and reviewer bundles fenced to criteria and diff, per-role model and effort routing in llmConfig, and on-disk state, artifacts, and evidence that keep orchestrator context lean and token spend proportional to the change.
- AC9: The documentation shall highlight DAG decomposition: the criteria-count classifier with unit caps and split-required proposals, the wave and dependency structure with test-before-implementation pairing, context-fenced per-task dispatch, and one checkpoint commit per accepted task.
- AC10: The documentation shall highlight delegated code review: sdw-code-review as the sole review authority, a fresh-context reviewer, a separate fixer role with re-audit and same-class sweep duties, bounded rounds with ceiling-exhaustion recovery, continuous-integration agentic review, and the local review dry run.
- AC11: The documentation shall mention each front-door, discipline, and distribution feature: sdw-router intent routing with its clarification gate and pass-through, sdw-rules doctor, audit-spec, and log-trap tooling, three-tier progressive disclosure as tested token efficiency, and npx skills project or global installation with sdw-config and sdw-doctor lifecycle.
- AC12: The documentation shall mention crash safety and standalone tools: resumable run state with checkpoint commits and tags, command-mode DAG execution, standalone sdw-code-review with the local review dry run, and the fault-injection-proven native test suite.
- AC13: The documentation shall explain the self-improvement loop: dogfooded specification runs upgrade skills/ through the same gates, retro candidates and memory records feed future authoring and dispatch under operator decisions rather than silent self-modification, and regression tests plus constitution refresh make each lesson permanent.
- AC14: The documentation shall explain ship, converge, and retro as first-class features: gated idempotent pull-request shipping with observed-merge recording, thread convergence that pushes fixes before resolving and never self-approves, and evidence-bound retrospectives whose candidates route to specifications, memory, or operator edits.
- AC15: The documentation shall explain two-layer specifications: human prose in Part 1 and an executor brief in Part 2 of one file, single-sourced normative criteria, dual-area scaffolding on new and import, format-aware fail-closed validation that leaves legacy specs unchanged, and Area 1 and Area 2 as constitution fold sources.
- AC16: The documentation shall mention at least once in README or website copy each remaining inventory item: memory backends, batch, sandbox, and second-pass modes, ship, security, fault-injection, retro, and doctor machinery, the specification lifecycle, and the harness-agnostic zero-dependency platform.
- AC17: When the copy edits are complete, the system shall regenerate the site island with node scripts/build-site.cjs, pass the site tests, and update GLOSSARY.md if new terms were introduced.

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
- Do not write run state, prompt files, or the specification.
- Do not record a test you did not execute.
- Do not report `status: "success"` while any assigned criterion is unmet.

## Evidence Schema (`.sdw/state/00158-us-228-docs-reposition-readme-website-a/run-1797469936048-00158-us-228-docs-reposition-r/task-task-turbo.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-turbo",
  "status": "",
  "acIds": [],
  "filesChanged": [],
  "acEvidence": {
    "AC1": "<existing project-relative file>::<test name or line>",
    "AC2": "<existing project-relative file>::<test name or line>",
    "AC3": "<existing project-relative file>::<test name or line>",
    "AC4": "<existing project-relative file>::<test name or line>",
    "AC5": "<existing project-relative file>::<test name or line>",
    "AC6": "<existing project-relative file>::<test name or line>",
    "AC7": "<existing project-relative file>::<test name or line>",
    "AC8": "<existing project-relative file>::<test name or line>",
    "AC9": "<existing project-relative file>::<test name or line>",
    "AC10": "<existing project-relative file>::<test name or line>",
    "AC11": "<existing project-relative file>::<test name or line>",
    "AC12": "<existing project-relative file>::<test name or line>",
    "AC13": "<existing project-relative file>::<test name or line>",
    "AC14": "<existing project-relative file>::<test name or line>",
    "AC15": "<existing project-relative file>::<test name or line>",
    "AC16": "<existing project-relative file>::<test name or line>",
    "AC17": "<existing project-relative file>::<test name or line>"
  },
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

Turbo evidence gate: `acEvidence` must map EVERY assigned acceptance criterion to a non-empty pointer naming an existing project-relative file, optionally suffixed with `::testName` or `:line` (for example `skills/example.cjs::my test`). A missing or unresolvable pointer rejects acceptance before the checkpoint commit and names the uncovered criteria.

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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797469936048-00158-us-228-docs-reposition-r --task task-turbo --evidence .sdw/state/00158-us-228-docs-reposition-readme-website-a/run-1797469936048-00158-us-228-docs-reposition-r/task-task-turbo.evidence.json
```
