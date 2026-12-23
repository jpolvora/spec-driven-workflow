# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00086-skill-evals
- **Run ID:** run-1796828107174-00086-skill-evals
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-09T14:55:07.207Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 13
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00086-skill-evals — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3, AC4, AC5, AC6, AC7 | `tests/sdw_evals.test.cjs` |
| task-1-impl | 00086-skill-evals — Core Logic & Foundation | task-1-test | AC1, AC2, AC3, AC4, AC5, AC6, AC7 | `evals/evals.json`<br>`.agents/skills/ws-ship-pr/evals/evals.json`<br>`bin/validate-evals.cjs`<br>`test/test-evals-schema.js`<br>`scripts/validate_evals.cjs`<br>`scripts/verify_skills.cjs`<br>`.github/workflows/ci.yml`<br>`.github/workflows/release.yml`<br>`.sdw/specs/index.specs.md`<br>`skills/sdw-spec/scripts/sdw_spec.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00086-skill-evals.md`<br>`skills/sdw-run/evals/evals.json`<br>`.sdw/config.json` |
| task-2-test | 00086-skill-evals — Test Authoring (Workflows & Integration) | task-1-impl | AC8, AC9, AC10, AC11, AC12, AC13 | `tests/sdw_evals.test.cjs` |
| task-2-impl | 00086-skill-evals — Workflows, Verification & PR Integration | task-2-test | AC8, AC9, AC10, AC11, AC12, AC13 | `evals/evals.json`<br>`.agents/skills/ws-ship-pr/evals/evals.json`<br>`bin/validate-evals.cjs`<br>`test/test-evals-schema.js`<br>`scripts/validate_evals.cjs`<br>`scripts/verify_skills.cjs`<br>`.github/workflows/ci.yml`<br>`.github/workflows/release.yml`<br>`.sdw/specs/index.specs.md`<br>`skills/sdw-spec/scripts/sdw_spec.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00086-skill-evals.md`<br>`skills/sdw-run/evals/evals.json`<br>`.sdw/config.json` |

## Task Context Prompts

### Context Prompt: `task-1-test` — 00086-skill-evals — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 (Core Logic) of "00086-skill-evals". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall provide an eval file at `skills/<skill>/evals/evals.json` for every product skill directory under `skills/`.
- AC2: The system shall require each eval file to declare a `skill_name` equal to the skill folder name and a non-empty `evals` array.
- AC3: The system shall require each eval case to declare `id`, `prompt`, `expected_output`, and `assertions` with no additional keys.
- AC4: The system shall require at least two eval cases per skill.
- AC5: The system shall require at least three non-empty assertions per eval case.
- AC6: The system shall require unique integer `id` values starting at 1 within each eval file.
- AC7: When `node scripts/validate_evals.cjs` executes, the system shall validate every eval file and print the validated file count.

Architectural Approach:
Keep eval coverage colocated with the skill it describes, so the skill owner edits the prompt contract and its evaluation cases in one place. Reuse the proven `workflow-skills` shape (`skill_name`, `evals[]` with `id`, `prompt`, `expected_output`, `assertions`) instead of inventing a new format. Reject a bulk generator on purpose: the `workflow-skills` memory note `2026-09-18-eval-regenerator-deletes-hand-evals` records 233 lines of hand-added cases lost when its generator was rerun, so SDW authors evals by hand and validates them mechanically.

Test Plan:
Missing `skills/sdw-run/evals/evals.json` fails with `missing eval file`.
```

### Context Prompt: `task-1-impl` — 00086-skill-evals — Core Logic & Foundation

```markdown
You are implementing Task 1 (Core Logic) for "00086-skill-evals". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall provide an eval file at `skills/<skill>/evals/evals.json` for every product skill directory under `skills/`.
- AC2: The system shall require each eval file to declare a `skill_name` equal to the skill folder name and a non-empty `evals` array.
- AC3: The system shall require each eval case to declare `id`, `prompt`, `expected_output`, and `assertions` with no additional keys.
- AC4: The system shall require at least two eval cases per skill.
- AC5: The system shall require at least three non-empty assertions per eval case.
- AC6: The system shall require unique integer `id` values starting at 1 within each eval file.
- AC7: When `node scripts/validate_evals.cjs` executes, the system shall validate every eval file and print the validated file count.

Architectural Approach:
Keep eval coverage colocated with the skill it describes, so the skill owner edits the prompt contract and its evaluation cases in one place. Reuse the proven `workflow-skills` shape (`skill_name`, `evals[]` with `id`, `prompt`, `expected_output`, `assertions`) instead of inventing a new format. Reject a bulk generator on purpose: the `workflow-skills` memory note `2026-09-18-eval-regenerator-deletes-hand-evals` records 233 lines of hand-added cases lost when its generator was rerun, so SDW authors evals by hand and validates them mechanically.
```

### Context Prompt: `task-2-test` — 00086-skill-evals — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 (Workflows & Integration) of "00086-skill-evals". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC8: If an eval file is missing, unreadable, or violates the contract, then the system shall exit non-zero and name the file and the failing field.
- AC9: When `node scripts/verify_skills.cjs verify` executes, the system shall run eval validation and fail packaging on any eval violation.
- AC10: The system shall expose eval validation through the `evals:validate` npm script.
- AC11: The system shall keep eval prompts and assertions harness-neutral, without hardcoded product versions, model names, or absolute consumer paths.
- AC12: The system shall document the eval location, contract, and authoring rules in `AGENTS.md` and `README.md`.
- AC13: The system shall not provide a bulk eval generator that rewrites hand-authored eval cases.

Test Plan:
Missing `skills/sdw-run/evals/evals.json` fails with `missing eval file`.
```

### Context Prompt: `task-2-impl` — 00086-skill-evals — Workflows, Verification & PR Integration

```markdown
You are implementing Task 2 (Workflows & Integration) for "00086-skill-evals". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC8: If an eval file is missing, unreadable, or violates the contract, then the system shall exit non-zero and name the file and the failing field.
- AC9: When `node scripts/verify_skills.cjs verify` executes, the system shall run eval validation and fail packaging on any eval violation.
- AC10: The system shall expose eval validation through the `evals:validate` npm script.
- AC11: The system shall keep eval prompts and assertions harness-neutral, without hardcoded product versions, model names, or absolute consumer paths.
- AC12: The system shall document the eval location, contract, and authoring rules in `AGENTS.md` and `README.md`.
- AC13: The system shall not provide a bulk eval generator that rewrites hand-authored eval cases.

Test Plan:
Missing `skills/sdw-run/evals/evals.json` fails with `missing eval file`.
```

