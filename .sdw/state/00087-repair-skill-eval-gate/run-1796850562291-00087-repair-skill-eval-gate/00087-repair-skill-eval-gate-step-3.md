# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00087-repair-skill-eval-gate
- **Run ID:** run-1796850562291-00087-repair-skill-eval-gate
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-09T21:09:23.005Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 9
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00087-repair-skill-eval-gate — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3, AC4, AC5 | `tests/sdw_packaging.test.cjs`<br>`tests/sdw_evals.test.cjs`<br>`tests/sdw_run_judge_timeout.test.cjs` |
| task-1-impl | 00087-repair-skill-eval-gate — Core Logic & Foundation | task-1-test | AC1, AC2, AC3, AC4, AC5 | `scripts/validate_evals.cjs`<br>`skills/sdw-doctor/references/evals.md`<br>`scripts/verify_skills.cjs`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-batch/evals/evals.json`<br>`skills/sdw-changelog/evals/evals.json`<br>`skills/sdw-code-review/evals/evals.json`<br>`skills/sdw-config/evals/evals.json`<br>`skills/sdw-doctor/evals/evals.json`<br>`skills/sdw-fixer/evals/evals.json`<br>`skills/sdw-memory/evals/evals.json`<br>`skills/sdw-retro/evals/evals.json`<br>`skills/sdw-router/evals/evals.json`<br>`skills/sdw-rules/evals/evals.json`<br>`skills/sdw-run/evals/evals.json`<br>`skills/sdw-security-checks/evals/evals.json`<br>`skills/sdw-ship-pr/evals/evals.json`<br>`skills/sdw-spec/evals/evals.json`<br>`evals/evals.json` |
| task-2-test | 00087-repair-skill-eval-gate — Test Authoring (Workflows & Integration) | task-1-impl | AC6, AC7, AC8, AC9 | `tests/sdw_packaging.test.cjs`<br>`tests/sdw_evals.test.cjs`<br>`tests/sdw_run_judge_timeout.test.cjs` |
| task-2-impl | 00087-repair-skill-eval-gate — Workflows, Verification & PR Integration | task-2-test | AC6, AC7, AC8, AC9 | `scripts/validate_evals.cjs`<br>`skills/sdw-doctor/references/evals.md`<br>`scripts/verify_skills.cjs`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-batch/evals/evals.json`<br>`skills/sdw-changelog/evals/evals.json`<br>`skills/sdw-code-review/evals/evals.json`<br>`skills/sdw-config/evals/evals.json`<br>`skills/sdw-doctor/evals/evals.json`<br>`skills/sdw-fixer/evals/evals.json`<br>`skills/sdw-memory/evals/evals.json`<br>`skills/sdw-retro/evals/evals.json`<br>`skills/sdw-router/evals/evals.json`<br>`skills/sdw-rules/evals/evals.json`<br>`skills/sdw-run/evals/evals.json`<br>`skills/sdw-security-checks/evals/evals.json`<br>`skills/sdw-ship-pr/evals/evals.json`<br>`skills/sdw-spec/evals/evals.json`<br>`evals/evals.json` |

## Task Context Prompts

### Context Prompt: `task-1-test` — 00087-repair-skill-eval-gate — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 (Core Logic) of "00087-repair-skill-eval-gate". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When the `verifySkills()` function is called, the system shall validate the skill eval files and append every eval violation to the returned errors before returning.
- AC2: When `verifySkills()` returns, the system shall report the validated eval file count and skill count in its result.
- AC3: When `scripts/validate_evals.cjs` validates an eval case, the system shall require the case prompt to contain at least one entry from that skill's `invocation_names`.
- AC4: Where a skill dispatches subagents, the system shall require at least one eval assertion in that skill's eval file to name the resolved dispatch-envelope model or `current`.
- AC5: The system shall require every second eval case to carry assertions that its own prompt and expected output can trigger.

Architectural Approach:
Keep one deterministic gate per rule. A rule that matters for packaging belongs in the exported verification API, not only in a CLI branch. A rule that matters for eval content belongs in the validator, so hand-authored content cannot drift again without a failing test. Judge freshness is a property of the verdict artifact, not of how long a provider throttled the subagent.

Test Plan:
A fixture root with a skill directory and no `evals/evals.json` makes `verifySkills()` return `ok: false`.
```

### Context Prompt: `task-1-impl` — 00087-repair-skill-eval-gate — Core Logic & Foundation

```markdown
You are implementing Task 1 (Core Logic) for "00087-repair-skill-eval-gate". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When the `verifySkills()` function is called, the system shall validate the skill eval files and append every eval violation to the returned errors before returning.
- AC2: When `verifySkills()` returns, the system shall report the validated eval file count and skill count in its result.
- AC3: When `scripts/validate_evals.cjs` validates an eval case, the system shall require the case prompt to contain at least one entry from that skill's `invocation_names`.
- AC4: Where a skill dispatches subagents, the system shall require at least one eval assertion in that skill's eval file to name the resolved dispatch-envelope model or `current`.
- AC5: The system shall require every second eval case to carry assertions that its own prompt and expected output can trigger.

Architectural Approach:
Keep one deterministic gate per rule. A rule that matters for packaging belongs in the exported verification API, not only in a CLI branch. A rule that matters for eval content belongs in the validator, so hand-authored content cannot drift again without a failing test. Judge freshness is a property of the verdict artifact, not of how long a provider throttled the subagent.
```

### Context Prompt: `task-2-test` — 00087-repair-skill-eval-gate — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 (Workflows & Integration) of "00087-repair-skill-eval-gate". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC6: The system shall require eval case ids to be unique integers that start at 1 and run consecutively.
- AC7: When `score submit` receives a judge verdict file newer than the current judge dispatch, the system shall accept the verdict even when elapsed wall-clock time exceeds the judge timeout.
- AC8: If the judge verdict file is missing or older than the current judge dispatch, then the system shall fail closed and record the timeout reason.
- AC9: The system shall document the invocation-name rule, the consecutive-id rule, and the assertable-case rule in `skills/sdw-doctor/references/evals.md`.

Test Plan:
A fixture root with a skill directory and no `evals/evals.json` makes `verifySkills()` return `ok: false`.
```

### Context Prompt: `task-2-impl` — 00087-repair-skill-eval-gate — Workflows, Verification & PR Integration

```markdown
You are implementing Task 2 (Workflows & Integration) for "00087-repair-skill-eval-gate". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC6: The system shall require eval case ids to be unique integers that start at 1 and run consecutively.
- AC7: When `score submit` receives a judge verdict file newer than the current judge dispatch, the system shall accept the verdict even when elapsed wall-clock time exceeds the judge timeout.
- AC8: If the judge verdict file is missing or older than the current judge dispatch, then the system shall fail closed and record the timeout reason.
- AC9: The system shall document the invocation-name rule, the consecutive-id rule, and the assertable-case rule in `skills/sdw-doctor/references/evals.md`.

Test Plan:
A fixture root with a skill directory and no `evals/evals.json` makes `verifySkills()` return `ok: false`.
```

