# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip
- **Run ID:** run-1798023891108-00218-feat-sdw-yolo-add-sdw-yo
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Fallback Reason:** no-worktrees
- **Generated At:** 2026-12-23T11:05:13.284Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 7
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | `tests/sdw_yolo.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-1-impl | 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `scripts/build-site.cjs`<br>`docs/index.html`<br>`docs/llms.txt`<br>`skills/sdw-router/scripts/sdw_router.cjs`<br>`skills/sdw-yolo/evals/evals.json` |
| task-2-test | 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5 | `tests/sdw_yolo.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-2-impl | 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip — Workflows & Integration | task-2-test | AC4, AC5 | `skills/sdw-yolo/SKILL.md`<br>`skills/sdw-yolo/references/yolo_protocol.md`<br>`skills/sdw-yolo/scripts/sdw_yolo.cjs`<br>`skills/sdw-router/SKILL.md`<br>`skills/sdw-router/references/routing_table.md` |
| task-3-test | 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip — Test Authoring (Task 3) | task-2-impl | AC6, AC7 | `tests/sdw_yolo.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-3-impl | 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip — Task 3 | task-3-test | AC6, AC7 | `skills/sdw-doctor/scripts/sdw_doctor.cjs`<br>`README.md`<br>`FEATURES.md`<br>`GLOSSARY.md` |
| task-4-impl | 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip — Ordered Step 1 | task-3-impl | all | `skills/sdw-yolo/SKILL.md`<br>`skills/sdw-yolo/references/yolo_protocol.md`<br>`skills/sdw-yolo/evals/evals.json`<br>`skills/sdw-yolo/scripts/sdw_yolo.cjs` |
| task-5-impl | 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip — Ordered Step 2 | task-4-impl | all | `skills/sdw-router/SKILL.md`<br>`skills/sdw-router/references/routing_table.md`<br>`skills/sdw-router/scripts/sdw_router.cjs` |
| task-6-impl | 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip — Ordered Step 3 | task-5-impl | all | `tests/sdw_yolo.test.cjs` |
| task-7-impl | 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip — Ordered Step 4 | task-6-impl | all | `skills/sdw-doctor/scripts/sdw_doctor.cjs`<br>`scripts/build-site.cjs`<br>`README.md`<br>`FEATURES.md`<br>`GLOSSARY.md`<br>`docs/llms.txt`<br>`docs/index.html`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |

## Exact Files Coverage

n/a: no Exact files declared

## Ordered-step Coverage

| Step | Covering Task | Reason |
|---|---|---|
| 1 | task-4-impl | - |
| 2 | task-5-impl | - |
| 3 | task-6-impl | - |
| 4 | task-7-impl | - |

## Task Context Prompts

### Context Prompt: `00218-task-1-test` — 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When a developer invokes `sdw-yolo` via `/sdw-yolo <prompt>`, `@sdw-yolo <prompt>`, or `sdw-yolo <prompt>`, the system shall route the request to `sdw-yolo` with `confidence: 1` via `sdw-router`, even when the prompt mentions another SDW skill name.
- AC2: When `sdw-yolo` receives a natural-language intent such as `skip workflow`, `skip sdw workflow`, `yolo mode`, `run yolo`, or `bypass sdw workflow`, the system shall route the request to `sdw-yolo` via `sdw-router`.
- AC3: When `node skills/sdw-yolo/scripts/sdw_yolo.cjs plan "<prompt>"` executes, the system shall strip the leading `sdw-yolo` invocation prefix, render a one-line request summary, bulleted plan steps (`--step`), optional recommendations (`--recommend`), the skipped SDW workflow list, a responsibility notice, and an explicit confirmation question without writing any files on disk.

Architectural Approach:
**Goal:** Add the `sdw-yolo` skill and integrate it with `sdw-router` so developers can intentionally skip the full SDW `spec -> run -> ship` pipeline for small, ad-hoc requests after reviewing a proposed plan and explicitly confirming.

Test Plan:
Empty, whitespace-only, or prefix-only prompt (`"/sdw-yolo   "`): exits `1` with actionable stderr error and emits no confirmation prompt.
```

### Context Prompt: `00218-task-1-impl` — 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When a developer invokes `sdw-yolo` via `/sdw-yolo <prompt>`, `@sdw-yolo <prompt>`, or `sdw-yolo <prompt>`, the system shall route the request to `sdw-yolo` with `confidence: 1` via `sdw-router`, even when the prompt mentions another SDW skill name.
- AC2: When `sdw-yolo` receives a natural-language intent such as `skip workflow`, `skip sdw workflow`, `yolo mode`, `run yolo`, or `bypass sdw workflow`, the system shall route the request to `sdw-yolo` via `sdw-router`.
- AC3: When `node skills/sdw-yolo/scripts/sdw_yolo.cjs plan "<prompt>"` executes, the system shall strip the leading `sdw-yolo` invocation prefix, render a one-line request summary, bulleted plan steps (`--step`), optional recommendations (`--recommend`), the skipped SDW workflow list, a responsibility notice, and an explicit confirmation question without writing any files on disk.

Architectural Approach:
**Goal:** Add the `sdw-yolo` skill and integrate it with `sdw-router` so developers can intentionally skip the full SDW `spec -> run -> ship` pipeline for small, ad-hoc requests after reviewing a proposed plan and explicitly confirming.

Test Plan:
Empty, whitespace-only, or prefix-only prompt (`"/sdw-yolo   "`): exits `1` with actionable stderr error and emits no confirmation prompt.
```

### Context Prompt: `00218-task-2-test` — 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: Where `--json` is passed to `sdw_yolo.cjs plan`, the system shall emit valid JSON containing `skill`, `requestSummary`, `steps`, `recommendations`, `skippedSteps`, `confirmationPrompt`, `confirmed: false`, and `writesPerformed: false`.
- AC5: If `sdw_yolo.cjs plan` receives a missing or empty prompt (including whitespace or prefix-only input), an unknown flag, or a `--step`/`--recommend` flag missing its value, then the system shall exit with code `1` and print an actionable error message to stderr.

Architectural Approach:
**Goal:** Add the `sdw-yolo` skill and integrate it with `sdw-router` so developers can intentionally skip the full SDW `spec -> run -> ship` pipeline for small, ad-hoc requests after reviewing a proposed plan and explicitly confirming.

Test Plan:
Empty, whitespace-only, or prefix-only prompt (`"/sdw-yolo   "`): exits `1` with actionable stderr error and emits no confirmation prompt.
```

### Context Prompt: `00218-task-2-impl` — 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip — Workflows & Integration

```markdown
You are implementing Task 2 for "00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: Where `--json` is passed to `sdw_yolo.cjs plan`, the system shall emit valid JSON containing `skill`, `requestSummary`, `steps`, `recommendations`, `skippedSteps`, `confirmationPrompt`, `confirmed: false`, and `writesPerformed: false`.
- AC5: If `sdw_yolo.cjs plan` receives a missing or empty prompt (including whitespace or prefix-only input), an unknown flag, or a `--step`/`--recommend` flag missing its value, then the system shall exit with code `1` and print an actionable error message to stderr.

Architectural Approach:
**Goal:** Add the `sdw-yolo` skill and integrate it with `sdw-router` so developers can intentionally skip the full SDW `spec -> run -> ship` pipeline for small, ad-hoc requests after reviewing a proposed plan and explicitly confirming.

Test Plan:
Empty, whitespace-only, or prefix-only prompt (`"/sdw-yolo   "`): exits `1` with actionable stderr error and emits no confirmation prompt.
```

### Context Prompt: `00218-task-3-test` — 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC6: While the developer has not explicitly confirmed the proposed `sdw-yolo` plan, the `sdw-yolo` skill contract shall instruct agents to perform zero file edits, commits, pushes, or workflow dispatches and to wait for explicit confirmation.
- AC7: When `sdw-yolo` is added to the repository, the system shall pass `sdw-rules doctor`, `verify_skills.cjs verify`, `sdw-doctor check`, and the regenerated `docs/index.html` site tests with `17` `sdw-*` skills (`18` discoverable including `ws-memo`).

Architectural Approach:
**Goal:** Add the `sdw-yolo` skill and integrate it with `sdw-router` so developers can intentionally skip the full SDW `spec -> run -> ship` pipeline for small, ad-hoc requests after reviewing a proposed plan and explicitly confirming.

Test Plan:
Empty, whitespace-only, or prefix-only prompt (`"/sdw-yolo   "`): exits `1` with actionable stderr error and emits no confirmation prompt.
```

### Context Prompt: `00218-task-3-impl` — 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip — Task 3

```markdown
You are implementing Task 3 for "00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC6: While the developer has not explicitly confirmed the proposed `sdw-yolo` plan, the `sdw-yolo` skill contract shall instruct agents to perform zero file edits, commits, pushes, or workflow dispatches and to wait for explicit confirmation.
- AC7: When `sdw-yolo` is added to the repository, the system shall pass `sdw-rules doctor`, `verify_skills.cjs verify`, `sdw-doctor check`, and the regenerated `docs/index.html` site tests with `17` `sdw-*` skills (`18` discoverable including `ws-memo`).

Architectural Approach:
**Goal:** Add the `sdw-yolo` skill and integrate it with `sdw-router` so developers can intentionally skip the full SDW `spec -> run -> ship` pipeline for small, ad-hoc requests after reviewing a proposed plan and explicitly confirming.

Test Plan:
Empty, whitespace-only, or prefix-only prompt (`"/sdw-yolo   "`): exits `1` with actionable stderr error and emits no confirmation prompt.
```

### Context Prompt: `00218-task-4-impl` — 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip — Ordered Step 1

```markdown
You are implementing ordered step 1 for "00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 1): **Author `skills/sdw-yolo/` 3-tier skill and evals** Create `skills/sdw-yolo/SKILL.md` (`<= 120` lines, frontmatter with `name: sdw-yolo`, single-line `description`, `invocation_names: [sdw-yolo]`, load banner `> When this skill is loaded, output "sdw-yolo loaded."`, version directive reading the product manifest version, reference to `sdw-rules`, zero root harness doc references), `skills/sdw-yolo/references/yolo_protocol.md` (confirmation template, skipped-workflow list, responsibility notice, explicit-confirmation rules), `skills/sdw-yolo/evals/evals.json` (2 cases, >= 3 assertions each referencing `sdw-yolo`), and `skills/sdw-yolo/scripts/sdw_yolo.cjs` (`plan "<prompt>" [--step "<text>"]... [--recommend "<text>"]... [--json]`, zero runtime dependencies, zero disk writes, exit `1` on empty prompt or invalid flags/missing flag values). - Done when: `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` and `node scripts/verify_skills.cjs verify` exit `0`.

Architectural Approach:
**Goal:** Add the `sdw-yolo` skill and integrate it with `sdw-router` so developers can intentionally skip the full SDW `spec -> run -> ship` pipeline for small, ad-hoc requests after reviewing a proposed plan and explicitly confirming.

Test Plan:
Empty, whitespace-only, or prefix-only prompt (`"/sdw-yolo   "`): exits `1` with actionable stderr error and emits no confirmation prompt.
```

### Context Prompt: `00218-task-5-impl` — 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip — Ordered Step 2

```markdown
You are implementing ordered step 2 for "00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 2): **Integrate `sdw-yolo` into `sdw-router`** Update `skills/sdw-router/SKILL.md`, `skills/sdw-router/references/routing_table.md`, and `skills/sdw-router/scripts/sdw_router.cjs`: add `sdw-yolo` to `INTENT_RULES` (phrases: `skip workflow`, `skip sdw workflow`, `yolo mode`, `run yolo`, `bypass sdw workflow`), add `'sdw-yolo'` to `knownExplicitSkills`, and check leading explicit `/sdw-yolo` / `@sdw-yolo` / `sdw-yolo` invocations before the generic `availableSkills` loop so free-form prompts mentioning other skills still route to `sdw-yolo` with `confidence: 1.0`. - Done when: `node skills/sdw-router/scripts/sdw_router.cjs route "/sdw-yolo fix sdw-spec formatting" --json` returns `targetSkill: "sdw-yolo"` and `confidence: 1`.

Architectural Approach:
**Goal:** Add the `sdw-yolo` skill and integrate it with `sdw-router` so developers can intentionally skip the full SDW `spec -> run -> ship` pipeline for small, ad-hoc requests after reviewing a proposed plan and explicitly confirming.

Test Plan:
Empty, whitespace-only, or prefix-only prompt (`"/sdw-yolo   "`): exits `1` with actionable stderr error and emits no confirmation prompt.
```

### Context Prompt: `00218-task-6-impl` — 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip — Ordered Step 3

```markdown
You are implementing ordered step 3 for "00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 3): **Add unit tests in `tests/sdw_yolo.test.cjs`** Cover `sdw_yolo.cjs plan` Markdown output, `--json` schema, leading prefix stripping (`/sdw-yolo`, `@sdw-yolo`, `sdw-yolo`), prompt summarization/truncation, repeatable `--step` and `--recommend` flags, skipped workflow disclosure, responsibility notice, zero disk writes, exit `1` on missing/empty prompt and unknown/incomplete flags, plus `sdw-router` tests for leading explicit `/sdw-yolo` (including prompts mentioning `sdw-spec`, `sdw-run`, and `sdw-ship-pr`), natural-language yolo/skip-workflow phrases, and missing-skill error handling. - Done when: `node --test tests/sdw_yolo.test.cjs` exits `0`.

Architectural Approach:
**Goal:** Add the `sdw-yolo` skill and integrate it with `sdw-router` so developers can intentionally skip the full SDW `spec -> run -> ship` pipeline for small, ad-hoc requests after reviewing a proposed plan and explicitly confirming.

Test Plan:
Empty, whitespace-only, or prefix-only prompt (`"/sdw-yolo   "`): exits `1` with actionable stderr error and emits no confirmation prompt.
```

### Context Prompt: `00218-task-7-impl` — 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip — Ordered Step 4

```markdown
You are implementing ordered step 4 for "00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 4): **Sync doctor, site generator, docs, glossary, and skill-count tests** Add `'sdw-yolo'` to `EXPECTED_SKILLS` in `skills/sdw-doctor/scripts/sdw_doctor.cjs` and to `GROUPS` (`Orchestration`) in `scripts/build-site.cjs`; update skill counts (`16` -> `17` `sdw-*`, `17` -> `18` discoverable) and descriptions in `README.md`, `FEATURES.md`, `GLOSSARY.md`, `docs/llms.txt`, and `docs/index.html`; regenerate `docs/index.html` with `node scripts/build-site.cjs`; update `Orchestration` and skill-count assertions in `tests/sdw_site.test.cjs` and `tests/sdw_site_interactions.test.cjs`. - Done when: `node scripts/build-site.cjs`, `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs tests/sdw_doctor.test.cjs tests/sdw_router.test.cjs tests/sdw_yolo.test.cjs`, and `node skills/sdw-doctor/scripts/sdw_doctor.cjs check` exit `0`.

Architectural Approach:
**Goal:** Add the `sdw-yolo` skill and integrate it with `sdw-router` so developers can intentionally skip the full SDW `spec -> run -> ship` pipeline for small, ad-hoc requests after reviewing a proposed plan and explicitly confirming.

Test Plan:
Empty, whitespace-only, or prefix-only prompt (`"/sdw-yolo   "`): exits `1` with actionable stderr error and emits no confirmation prompt.
```

