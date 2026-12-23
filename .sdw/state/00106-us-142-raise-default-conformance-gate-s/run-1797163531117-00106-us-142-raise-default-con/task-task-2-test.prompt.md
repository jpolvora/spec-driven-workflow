# Implementation Task Prompt: task-2-test (00106-us-142-raise-default-conformance-gate-s)

## Task Context
- **Task ID:** task-2-test
- **Task Title:** 00106-us-142-raise-default-conformance-gate-s — Test Authoring (Workflows & Integration)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00106-us-142-raise-default-conformance-gate-s.md
- **Specification Slug:** 00106-us-142-raise-default-conformance-gate-s
- **Run ID:** run-1797163531117-00106-us-142-raise-default-con
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00106-us-142-raise-default-conformance-gate-s/run-1797163531117-00106-us-142-raise-default-con/task-task-2-test.evidence.json`

## Description
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Assigned Acceptance Criteria
- AC4: The system shall set `"scoreMin": 9` in this repository's `.sdw/config.json`.
- AC5: The system shall state the `9`/`9/10` default consistently in README, GLOSSARY, FEATURES, WS-SKILLS, skill docs and protocols, docs/llms.txt, and docs/index.html including the regenerated skills-data island, leaving no current-default 8 claims outside historical spec records.
- AC6: The system shall pass the full test suite (`npm test` on Node 22), with updated tests asserting the new `scoreMin` default.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3

## Target Files
- `tests/sdw_config.test.cjs`
- `tests/sdw_config_models.test.cjs`
- `tests/sdw_spec.test.cjs`
- `tests/sdw_sandbox.test.cjs`
- `tests/sdw_doctor.test.cjs`
- `tests/sdw_site.test.cjs`

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00106-us-142-raise-default-conformance-gate-s.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-impl: Raised every code/schema scoreMin default from 8 to 9 (15 declarations across 8 files): sdw-config DEFAULT_CONFIG and DEFAULT_SCHEMA (driving init scaffold, loadConfig merge, and schema-driven sync fill), both on-disk config.schema.json defaults, config_spec.md schema fragment/table/baseline, sdw-run loadProjectConfig default, dry-run settings, effective-min, score-submit minScore, and --min-score help text, sandbox promote threshold fallback, sdw-ship-pr run-state gate fallback, and the sdw-doctor smoke fixture (its judge scores 10, so raising the fixture to 9 is safe). Explicit values are untouched: validation stays integer 0-10 and absent-vs-explicit resolution at every site (`!== undefined` checks, spread-over-default in loadProjectConfig/loadConfig, `Number.isFinite` in the ship gate, `firstFiniteNumber(state.scoreThreshold, config.scoreMin, 9)` in sandbox, schema fillDefaults preserving present values incl. falsy 0) preserves 0/4/7/8 as-is, and sync never overwrites an explicit 8. Invariant sweep: grepped `scoreMin` and `default 8`/`8/10` across skills/, scripts/, .sdw/, and tests/ for all producers/consumers and sibling writers of config files (sdw-config init/sync are the only config writers; no other scoreMin writers exist in scripts/); deliberately left `.sdw/config.json` explicit 8 (AC4 owner; leaving it also proves non-force-migration), SKILL.md/ship_protocol/docs default mentions (AC5 owner; the site island embeds only SKILL.md, so touching them here would stale the island and break the site test), and historical spec records untouched. Differential check: full suite over all in-repo fixtures shows 0 failures (1214 pass, 1 pre-existing skip); the 15 changed default declarations produced no fixture expectation diffs beyond the 00106 red tests now green. — files: .sdw/config.schema.json, skills/sdw-config/references/config.schema.json, skills/sdw-config/references/config_spec.md, skills/sdw-config/scripts/sdw_config.cjs, skills/sdw-doctor/scripts/sdw_doctor.cjs, skills/sdw-run/scripts/sandbox.cjs, skills/sdw-run/scripts/sdw_run.cjs, skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs

## Architectural Guidance
You are authoring tests for Task 2 of "00106-us-142-raise-default-conformance-gate-s". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The system shall set `"scoreMin": 9` in this repository's `.sdw/config.json`.
- AC5: The system shall state the `9`/`9/10` default consistently in README, GLOSSARY, FEATURES, WS-SKILLS, skill docs and protocols, docs/llms.txt, and docs/index.html including the regenerated skills-data island, leaving no current-default 8 claims outside historical spec records.
- AC6: The system shall pass the full test suite (`npm test` on Node 22), with updated tests asserting the new `scoreMin` default.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Raise default conformance gate scoreMin from 8 to 9 (config schema/defaults, code fallbacks, README, website, docs).

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.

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
- **Full suite only when required:** the change touches a shared helper, an area shared by several tasks, or a gate failure outside this task's scope; record the run and the reason in `tests`.
- **Before reporting:** run the full suite once and record that run in `tests`.

## Prohibited Actions
- Do not run `git commit`, `git push`, `git branch`, `git checkout`, `git worktree`, or `git tag`. The orchestrator owns version control.
- Do not spawn subagents or delegate this task to another agent.
- Do not modify files outside the scope fence.
- Modifying production code files is strictly prohibited. You may only create or modify test files.
- Do not write run state, prompt files, or the specification.
- Do not record a test you did not execute.
- Do not report `status: "success"` while any assigned criterion is unmet.

## Evidence Schema (`.sdw/state/00106-us-142-raise-default-conformance-gate-s/run-1797163531117-00106-us-142-raise-default-con/task-task-2-test.evidence.json`)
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797163531117-00106-us-142-raise-default-con --task task-2-test --evidence .sdw/state/00106-us-142-raise-default-conformance-gate-s/run-1797163531117-00106-us-142-raise-default-con/task-task-2-test.evidence.json
```
