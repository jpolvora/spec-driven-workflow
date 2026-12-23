# Implementation Task Prompt: task-2-impl (00106-us-142-raise-default-conformance-gate-s)

## Task Context
- **Task ID:** task-2-impl
- **Task Title:** 00106-us-142-raise-default-conformance-gate-s — Workflows & Integration
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00106-us-142-raise-default-conformance-gate-s.md
- **Specification Slug:** 00106-us-142-raise-default-conformance-gate-s
- **Run ID:** run-1797163531117-00106-us-142-raise-default-con
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00106-us-142-raise-default-conformance-gate-s/run-1797163531117-00106-us-142-raise-default-con/task-task-2-impl.evidence.json`

## Description
Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.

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
- `.sdw/config.json`
- `.sdw/config.schema.json`
- `skills/sdw-config/scripts/sdw_config.cjs`
- `skills/sdw-config/references/config.schema.json`
- `skills/sdw-config/references/config_spec.md`
- `skills/sdw-run/scripts/sdw_run.cjs`
- `skills/sdw-run/scripts/sandbox.cjs`
- `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
- `skills/sdw-doctor/scripts/sdw_doctor.cjs`
- `skills/sdw-run/SKILL.md`
- `skills/sdw-run/references/orchestrator_protocol.md`
- `skills/sdw-ship-pr/SKILL.md`
- `skills/sdw-ship-pr/references/ship_protocol.md`
- `docs/index.html`
- `scripts/build-site.cjs`
- `docs/llms.txt`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00106-us-142-raise-default-conformance-gate-s.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-2-test: Authored red tests for AC4-AC6: AC4 asserts this repository's .sdw/config.json sets scoreMin to exactly 9 and that named consumers (sdw-config loadConfig, sdw-run loadProjectConfig) resolve it to exactly 9; AC5 sweeps README, GLOSSARY, FEATURES, WS-SKILLS.MD, skills/sdw-run SKILL.md and orchestrator_protocol.md, skills/sdw-ship-pr SKILL.md and ship_protocol.md (incl. "scoreMin": 9 example payload), docs/llms.txt, and docs/index.html including the regenerated skills-data island, forbidding every current-default 8 claim (8/10, default 8, "scoreMin": 8, scoreMin 8) outside historical .sdw/specs/ records with positive exact-9 assertions per surface (FEATURES keeps its generic scoreMin prose per spec Notes, sweep forbids 8); AC6 updated the sdw_site hero/metrics/steps 8/10 assertions to 9/10 so the suite asserts the new default throughout. sdw_config_models/sdw_spec/sdw_sandbox/sdw_doctor explicit-8 fixtures left unchanged as arbitrary explicit values per spec inventory. Production code untouched; all 3 full-suite failures are the expected TDD red set for the AC4/AC5 implementation tasks. — files: tests/sdw_config.test.cjs, tests/sdw_site.test.cjs

## Architectural Guidance
You are implementing Task 2 for "00106-us-142-raise-default-conformance-gate-s". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: The system shall set `"scoreMin": 9` in this repository's `.sdw/config.json`.
- AC5: The system shall state the `9`/`9/10` default consistently in README, GLOSSARY, FEATURES, WS-SKILLS, skill docs and protocols, docs/llms.txt, and docs/index.html including the regenerated skills-data island, leaving no current-default 8 claims outside historical spec records.
- AC6: The system shall pass the full test suite (`npm test` on Node 22), with updated tests asserting the new `scoreMin` default.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Raise default conformance gate scoreMin from 8 to 9 (config schema/defaults, code fallbacks, README, website, docs).

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.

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
- **Full suite only when required:** the change touches a shared helper, an area shared by several tasks, or a gate failure outside this task's scope; record the run and the reason in `tests`.
- **Before reporting:** run the full suite once and record that run in `tests`.

## Prohibited Actions
- Do not run `git commit`, `git push`, `git branch`, `git checkout`, `git worktree`, or `git tag`. The orchestrator owns version control.
- Do not spawn subagents or delegate this task to another agent.
- Do not modify files outside the scope fence.
- Modifying test files is strictly prohibited. Test suite assertions must not be weakened or altered.
- Do not write run state, prompt files, or the specification.
- Do not record a test you did not execute.
- Do not report `status: "success"` while any assigned criterion is unmet.

## Evidence Schema (`.sdw/state/00106-us-142-raise-default-conformance-gate-s/run-1797163531117-00106-us-142-raise-default-con/task-task-2-impl.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-2-impl",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797163531117-00106-us-142-raise-default-con --task task-2-impl --evidence .sdw/state/00106-us-142-raise-default-conformance-gate-s/run-1797163531117-00106-us-142-raise-default-con/task-task-2-impl.evidence.json
```
