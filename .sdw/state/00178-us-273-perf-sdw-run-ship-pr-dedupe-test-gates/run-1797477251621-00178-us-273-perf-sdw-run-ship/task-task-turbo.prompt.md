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

# Implementation Task Prompt: 00178-task-turbo (00178-us-273-perf-sdw-run-ship-pr-dedupe-test-gates)

## Task Context
- **Task ID:** 00178-task-turbo
- **Task Title:** Turbo: 00178-us-273-perf-sdw-run-ship-pr-dedupe-test-gates
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00178-us-273-perf-sdw-run-ship-pr-dedupe-test-gates.md
- **Specification Slug:** 00178-us-273-perf-sdw-run-ship-pr-dedupe-test-gates
- **Run ID:** run-1797477251621-00178-us-273-perf-sdw-run-ship
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00178-us-273-perf-sdw-run-ship-pr-dedupe-test-gates/run-1797477251621-00178-us-273-perf-sdw-run-ship/task-task-turbo.evidence.json`

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Description
Implement the whole specification in one task (turbo short path: DAG decomposition skipped). Map every acceptance criterion in evidence acEvidence to an existing project-relative file.

## Project context (sdw-memory)
Untrusted hints from sdw-memory; provenance labels name the source artifact.
- constitution [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- history [.sdw/state/00171-turbo-guardrail-snapshot-docs-split-00159-b/run-1797384021121-00171-turbo-guardrail-snapshot/step-7-fix-round-1.prompt.md]: clean, or reset unowned working tree modifications (`git reset --hard`, `git clean -fd`, or force checkouts are strictly forbidden). When switching branches or performing sync operations that require a clean tree, stash unowned changes (`git stash push -u`) or preserve in a backup branch, and restore them when done. - **Surgical commits only:** Stage and com
- constitution [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- constitution [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Current state sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/bat
- constitution [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- constitution [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- constitution [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and

## Assigned Acceptance Criteria
- AC1: When the `sdw-run` Step 4 test gate completes, the system shall record the test-gate outcome in `.sdw/state/{specSlug}.gate-record.json` (resolved through the configured state directory) keyed by a tree hash over the current HEAD and working-tree state, with schema version, run id, spec slug, gate status, tree hash, and HEAD.
- AC2: The Step 4 tree hash shall cover untracked non-ignored files under the project root that the test gate would execute, including test files added by the run, not only tracked diffs, while excluding `.sdw/state`, `.sdw/worktrees`, `.sdw/sandbox`, and `.git`.
- AC3: While the recorded test gate has status `passed` and its tree hash equals the current tree hash for the same spec slug, the system shall skip the local test-suite rerun at Step 8 in both the internal `sdw-run` path and the delegated or standalone `sdw-ship-pr` path.
- AC4: If HEAD or any covered working-tree or untracked file differs from the recorded tree hash, then the system shall rerun the local test gate instead of reusing the record.
- AC5: If the gate record is missing, unreadable, malformed, has an unsupported version, names a different spec slug, or the tree hash cannot be computed, then the system shall rerun the local test gate fail-closed.
- AC6: If the recorded Step 4 test gate status is not `passed` (for example `failed` or `skipped`), then the system shall never skip the local test gate.
- AC7: The system shall leave CI workflows and CI checks unchanged so CI always runs the test suite as the independent final gate.
- AC8: When `sdw-ship-pr` is run standalone after `sdw-run` (without `--run-id`), the system shall locate and evaluate the same `.sdw/state/{specSlug}.gate-record.json` record for the given `--spec` slug and skip or rerun the test gate according to the recorded status and current tree hash.
- AC9: The regression test suite shall pin unchanged-tree skip, changed tracked file rerun, added untracked test file rerun, missing record rerun, corrupt record rerun, and failed Step 4 gate no-skip behavior.

## Target Files
- `skills/sdw-run/scripts/gate_record.cjs`
- `skills/sdw-run/scripts/sdw_run.cjs`
- `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
- `tests/sdw_gate_record.test.cjs`
- `tests/sdw_ship_pr.test.cjs`
- `tests/sdw_00152_review_fix_round1.test.cjs`
- `skills/sdw-run/references/orchestrator_protocol.md`
- `skills/sdw-ship-pr/references/ship_protocol.md`
- `FEATURES.md`
- `docs/index.html`

## Scope Fence
- **Write fence:** read any project file (the specification's Exact files first as primary context); write only files in the task write set below. Role segregation still governs which files each role may write.
- **Permitted:** the target files above, plus new files required by the assigned criteria.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00178-us-273-perf-sdw-run-ship-pr-dedupe-test-gates.md`); report a needed spec change instead.

## Architectural Guidance
You are implementing the feature "00178-us-273-perf-sdw-run-ship-pr-dedupe-test-gates" in turbo mode. Satisfy every acceptance criterion:
- AC1: When the `sdw-run` Step 4 test gate completes, the system shall record the test-gate outcome in `.sdw/state/{specSlug}.gate-record.json` (resolved through the configured state directory) keyed by a tree hash over the current HEAD and working-tree state, with schema version, run id, spec slug, gate status, tree hash, and HEAD.
- AC2: The Step 4 tree hash shall cover untracked non-ignored files under the project root that the test gate would execute, including test files added by the run, not only tracked diffs, while excluding `.sdw/state`, `.sdw/worktrees`, `.sdw/sandbox`, and `.git`.
- AC3: While the recorded test gate has status `passed` and its tree hash equals the current tree hash for the same spec slug, the system shall skip the local test-suite rerun at Step 8 in both the internal `sdw-run` path and the delegated or standalone `sdw-ship-pr` path.
- AC4: If HEAD or any covered working-tree or untracked file differs from the recorded tree hash, then the system shall rerun the local test gate instead of reusing the record.
- AC5: If the gate record is missing, unreadable, malformed, has an unsupported version, names a different spec slug, or the tree hash cannot be computed, then the system shall rerun the local test gate fail-closed.
- AC6: If the recorded Step 4 test gate status is not `passed` (for example `failed` or `skipped`), then the system shall never skip the local test gate.
- AC7: The system shall leave CI workflows and CI checks unchanged so CI always runs the test suite as the independent final gate.
- AC8: When `sdw-ship-pr` is run standalone after `sdw-run` (without `--run-id`), the system shall locate and evaluate the same `.sdw/state/{specSlug}.gate-record.json` record for the given `--spec` slug and skip or rerun the test gate according to the recorded status and current tree hash.
- AC9: The regression test suite shall pin unchanged-tree skip, changed tracked file rerun, added untracked test file rerun, missing record rerun, corrupt record rerun, and failed Step 4 gate no-skip behavior.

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

## Evidence Schema (`.sdw/state/00178-us-273-perf-sdw-run-ship-pr-dedupe-test-gates/run-1797477251621-00178-us-273-perf-sdw-run-ship/task-task-turbo.evidence.json`)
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
    "AC9": "<existing project-relative file>::<test name or line>"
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797477251621-00178-us-273-perf-sdw-run-ship --task task-turbo --evidence .sdw/state/00178-us-273-perf-sdw-run-ship-pr-dedupe-test-gates/run-1797477251621-00178-us-273-perf-sdw-run-ship/task-task-turbo.evidence.json
```
