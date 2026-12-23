# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00148-v01-us-223-feat-sdw-project-init-llm-guided
- **Run ID:** run-1797358765987-00148-v01-us-223-feat-sdw-proj
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-15T18:19:26.907Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 15
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00148-v01-us-223-feat-sdw-project-init-llm-guided — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | `tests/sdw_project_constitution_core.test.cjs` |
| task-1-impl | 00148-v01-us-223-feat-sdw-project-init-llm-guided — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `.sdw/config.json`<br>`.sdw/specs/index.specs.md`<br>`skills/sdw-project/scripts/sdw_project.cjs` |
| task-2-test | 00148-v01-us-223-feat-sdw-project-init-llm-guided — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5, AC6 | `tests/sdw_project_constitution_core.test.cjs` |
| task-2-impl | 00148-v01-us-223-feat-sdw-project-init-llm-guided — Workflows & Integration | task-2-test | AC4, AC5, AC6 | `skills/sdw-config/scripts/sdw_config.cjs`<br>`skills/sdw-router/references/consumer_agents_setup.md`<br>`skills/sdw-project/SKILL.md` |
| task-3-test | 00148-v01-us-223-feat-sdw-project-init-llm-guided — Test Authoring (Task 3) | task-2-impl | AC7, AC8, AC9 | `tests/sdw_project_constitution_core.test.cjs` |
| task-3-impl | 00148-v01-us-223-feat-sdw-project-init-llm-guided — Task 3 | task-3-test | AC7, AC8, AC9 | `skills/sdw-spec/scripts/validate_spec.cjs`<br>`skills/sdw-router/SKILL.md`<br>`scripts/sdw_project.cjs` |
| task-4-test | 00148-v01-us-223-feat-sdw-project-init-llm-guided — Test Authoring (Task 4) | task-3-impl | AC10, AC11, AC12 | `tests/sdw_project_constitution_core.test.cjs` |
| task-4-impl | 00148-v01-us-223-feat-sdw-project-init-llm-guided — Task 4 | task-4-test | AC10, AC11, AC12 | `.sdw/specs/00148-v01-us-223-feat-sdw-project-init-llm-guided.md`<br>`skills/sdw-rules/scripts/sdw_rules.cjs`<br>`skills/sdw-memory/scripts/sdw_memory.cjs` |
| task-5-test | 00148-v01-us-223-feat-sdw-project-init-llm-guided — Test Authoring (Task 5) | task-4-impl | AC13, AC14, AC15 | `tests/sdw_project_constitution_core.test.cjs` |
| task-5-impl | 00148-v01-us-223-feat-sdw-project-init-llm-guided — Task 5 | task-5-test | AC13, AC14, AC15 | `.sdw/specs/constitution/area-sdw-spec.md`<br>`AGENTS.md` |

## Task Context Prompts

### Context Prompt: `00148-task-1-test` — 00148-v01-us-223-feat-sdw-project-init-llm-guided — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00148-v01-us-223-feat-sdw-project-init-llm-guided". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When `sdw-project init "<idea>"` runs through the guided flow in an empty directory, the system shall create the skeleton: `.sdw/config.json`, a valid `.sdw/specs/index.specs.md`, constitution directories, populated `.agents/skills/`, consumer `AGENTS.md`, and `PROJECT.PRD.md`.
- AC2: The generated `.sdw/config.json` shall carry `constitution.enabled: true`, produced by reusing `sdw-config init` scaffolding rather than a second config writer.
- AC3: When the guided flow runs, the host agent shall ask one decision at a time, each question carrying a recommended default, covering goal, primary users, scope in/out, stack preferences, data and integration constraints, and success criteria.

Architectural Approach:
Goal: Give a new project one guided starting point. From a one-line idea in a fresh directory, such as "I want a dashboard to manage stock of my products", an LLM-guided flow asks about the project step by step, then lands the complete SDW skeleton: configuration with the constitution switched on, the SDW skills, a consumer `AGENTS.md`, and the `.sdw/` workspace with its specs registry. The grilled answers also become an initial PROJECT.PRD draft, ready to break into the first specifications. The design keeps one established split: deterministic scripts own every file write, the host agent owns the questions and the prose, and nothing is implemented without a separate explicit order.

Test Plan:
Init in an existing SDW project without `--force`: expect non-zero refusal naming the doctor/check path, and the existing tree byte-identical afterwards.
```

### Context Prompt: `00148-task-1-impl` — 00148-v01-us-223-feat-sdw-project-init-llm-guided — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00148-v01-us-223-feat-sdw-project-init-llm-guided". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When `sdw-project init "<idea>"` runs through the guided flow in an empty directory, the system shall create the skeleton: `.sdw/config.json`, a valid `.sdw/specs/index.specs.md`, constitution directories, populated `.agents/skills/`, consumer `AGENTS.md`, and `PROJECT.PRD.md`.
- AC2: The generated `.sdw/config.json` shall carry `constitution.enabled: true`, produced by reusing `sdw-config init` scaffolding rather than a second config writer.
- AC3: When the guided flow runs, the host agent shall ask one decision at a time, each question carrying a recommended default, covering goal, primary users, scope in/out, stack preferences, data and integration constraints, and success criteria.

Architectural Approach:
Goal: Give a new project one guided starting point. From a one-line idea in a fresh directory, such as "I want a dashboard to manage stock of my products", an LLM-guided flow asks about the project step by step, then lands the complete SDW skeleton: configuration with the constitution switched on, the SDW skills, a consumer `AGENTS.md`, and the `.sdw/` workspace with its specs registry. The grilled answers also become an initial PROJECT.PRD draft, ready to break into the first specifications. The design keeps one established split: deterministic scripts own every file write, the host agent owns the questions and the prose, and nothing is implemented without a separate explicit order.

Test Plan:
Init in an existing SDW project without `--force`: expect non-zero refusal naming the doctor/check path, and the existing tree byte-identical afterwards.
```

### Context Prompt: `00148-task-2-test` — 00148-v01-us-223-feat-sdw-project-init-llm-guided — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00148-v01-us-223-feat-sdw-project-init-llm-guided". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The `sdw-project init` script shall make no LLM or API calls; all questioning and prose generation stay with the host agent.
- AC5: When the grilled answers are recorded, the system shall draft `PROJECT.PRD.md` containing goal, users, scope in/out, candidate capability areas, stack choice split into replaceable choices versus binding contracts, constraints, and open questions.
- AC6: When the PRD draft exists, the system shall present it for user review and shall break down only the approved PRD content into first specifications.

Architectural Approach:
Goal: Give a new project one guided starting point. From a one-line idea in a fresh directory, such as "I want a dashboard to manage stock of my products", an LLM-guided flow asks about the project step by step, then lands the complete SDW skeleton: configuration with the constitution switched on, the SDW skills, a consumer `AGENTS.md`, and the `.sdw/` workspace with its specs registry. The grilled answers also become an initial PROJECT.PRD draft, ready to break into the first specifications. The design keeps one established split: deterministic scripts own every file write, the host agent owns the questions and the prose, and nothing is implemented without a separate explicit order.

Test Plan:
Init in an existing SDW project without `--force`: expect non-zero refusal naming the doctor/check path, and the existing tree byte-identical afterwards.
```

### Context Prompt: `00148-task-2-impl` — 00148-v01-us-223-feat-sdw-project-init-llm-guided — Workflows & Integration

```markdown
You are implementing Task 2 for "00148-v01-us-223-feat-sdw-project-init-llm-guided". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: The `sdw-project init` script shall make no LLM or API calls; all questioning and prose generation stay with the host agent.
- AC5: When the grilled answers are recorded, the system shall draft `PROJECT.PRD.md` containing goal, users, scope in/out, candidate capability areas, stack choice split into replaceable choices versus binding contracts, constraints, and open questions.
- AC6: When the PRD draft exists, the system shall present it for user review and shall break down only the approved PRD content into first specifications.

Architectural Approach:
Goal: Give a new project one guided starting point. From a one-line idea in a fresh directory, such as "I want a dashboard to manage stock of my products", an LLM-guided flow asks about the project step by step, then lands the complete SDW skeleton: configuration with the constitution switched on, the SDW skills, a consumer `AGENTS.md`, and the `.sdw/` workspace with its specs registry. The grilled answers also become an initial PROJECT.PRD draft, ready to break into the first specifications. The design keeps one established split: deterministic scripts own every file write, the host agent owns the questions and the prose, and nothing is implemented without a separate explicit order.

Test Plan:
Init in an existing SDW project without `--force`: expect non-zero refusal naming the doctor/check path, and the existing tree byte-identical afterwards.
```

### Context Prompt: `00148-task-3-test` — 00148-v01-us-223-feat-sdw-project-init-llm-guided — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00148-v01-us-223-feat-sdw-project-init-llm-guided". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC7: When the first specifications are proposed from the PRD, the system shall present only drafts that pass `validate_spec.cjs --mode=authoring` and trace to a PRD section.
- AC8: The system shall implement no specification and no application code during init; first specs remain drafts awaiting an explicit `sdw-run` order.
- AC9: If init runs in an existing SDW project directory without `--force`, then the system shall refuse non-destructively and shall name the doctor/check path.

Architectural Approach:
Goal: Give a new project one guided starting point. From a one-line idea in a fresh directory, such as "I want a dashboard to manage stock of my products", an LLM-guided flow asks about the project step by step, then lands the complete SDW skeleton: configuration with the constitution switched on, the SDW skills, a consumer `AGENTS.md`, and the `.sdw/` workspace with its specs registry. The grilled answers also become an initial PROJECT.PRD draft, ready to break into the first specifications. The design keeps one established split: deterministic scripts own every file write, the host agent owns the questions and the prose, and nothing is implemented without a separate explicit order.

Test Plan:
Init in an existing SDW project without `--force`: expect non-zero refusal naming the doctor/check path, and the existing tree byte-identical afterwards.
```

### Context Prompt: `00148-task-3-impl` — 00148-v01-us-223-feat-sdw-project-init-llm-guided — Task 3

```markdown
You are implementing Task 3 for "00148-v01-us-223-feat-sdw-project-init-llm-guided". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC7: When the first specifications are proposed from the PRD, the system shall present only drafts that pass `validate_spec.cjs --mode=authoring` and trace to a PRD section.
- AC8: The system shall implement no specification and no application code during init; first specs remain drafts awaiting an explicit `sdw-run` order.
- AC9: If init runs in an existing SDW project directory without `--force`, then the system shall refuse non-destructively and shall name the doctor/check path.

Architectural Approach:
Goal: Give a new project one guided starting point. From a one-line idea in a fresh directory, such as "I want a dashboard to manage stock of my products", an LLM-guided flow asks about the project step by step, then lands the complete SDW skeleton: configuration with the constitution switched on, the SDW skills, a consumer `AGENTS.md`, and the `.sdw/` workspace with its specs registry. The grilled answers also become an initial PROJECT.PRD draft, ready to break into the first specifications. The design keeps one established split: deterministic scripts own every file write, the host agent owns the questions and the prose, and nothing is implemented without a separate explicit order.

Test Plan:
Init in an existing SDW project without `--force`: expect non-zero refusal naming the doctor/check path, and the existing tree byte-identical afterwards.
```

### Context Prompt: `00148-task-4-test` — 00148-v01-us-223-feat-sdw-project-init-llm-guided — Test Authoring (Task 4)

```markdown
You are authoring tests for Task 4 of "00148-v01-us-223-feat-sdw-project-init-llm-guided". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC10: If init runs with `--force` in an existing SDW project directory, then the system shall record the explicit overwrite semantics in its output.
- AC11: When init re-runs on a scaffolded project without `--force`, the system shall leave user-edited files such as the PRD and `AGENTS.md` intact.
- AC12: The init script shall keep all writes inside the project root, with atomic writes, standard-library-only code, and no network access.

Architectural Approach:
Goal: Give a new project one guided starting point. From a one-line idea in a fresh directory, such as "I want a dashboard to manage stock of my products", an LLM-guided flow asks about the project step by step, then lands the complete SDW skeleton: configuration with the constitution switched on, the SDW skills, a consumer `AGENTS.md`, and the `.sdw/` workspace with its specs registry. The grilled answers also become an initial PROJECT.PRD draft, ready to break into the first specifications. The design keeps one established split: deterministic scripts own every file write, the host agent owns the questions and the prose, and nothing is implemented without a separate explicit order.

Test Plan:
Init in an existing SDW project without `--force`: expect non-zero refusal naming the doctor/check path, and the existing tree byte-identical afterwards.
```

### Context Prompt: `00148-task-4-impl` — 00148-v01-us-223-feat-sdw-project-init-llm-guided — Task 4

```markdown
You are implementing Task 4 for "00148-v01-us-223-feat-sdw-project-init-llm-guided". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC10: If init runs with `--force` in an existing SDW project directory, then the system shall record the explicit overwrite semantics in its output.
- AC11: When init re-runs on a scaffolded project without `--force`, the system shall leave user-edited files such as the PRD and `AGENTS.md` intact.
- AC12: The init script shall keep all writes inside the project root, with atomic writes, standard-library-only code, and no network access.

Architectural Approach:
Goal: Give a new project one guided starting point. From a one-line idea in a fresh directory, such as "I want a dashboard to manage stock of my products", an LLM-guided flow asks about the project step by step, then lands the complete SDW skeleton: configuration with the constitution switched on, the SDW skills, a consumer `AGENTS.md`, and the `.sdw/` workspace with its specs registry. The grilled answers also become an initial PROJECT.PRD draft, ready to break into the first specifications. The design keeps one established split: deterministic scripts own every file write, the host agent owns the questions and the prose, and nothing is implemented without a separate explicit order.

Test Plan:
Init in an existing SDW project without `--force`: expect non-zero refusal naming the doctor/check path, and the existing tree byte-identical afterwards.
```

### Context Prompt: `00148-task-5-test` — 00148-v01-us-223-feat-sdw-project-init-llm-guided — Test Authoring (Task 5)

```markdown
You are authoring tests for Task 5 of "00148-v01-us-223-feat-sdw-project-init-llm-guided". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC13: When `sdw-project check` runs on the fresh skeleton, the system shall exit clean with an empty ledger and a bootstrappable constitution.
- AC14: When `sdw-rules doctor` runs on the fresh skeleton, the doctor shall pass.
- AC15: When a project-creation request reaches `sdw-router`, the router shall route it to `sdw-project init`.

Architectural Approach:
Goal: Give a new project one guided starting point. From a one-line idea in a fresh directory, such as "I want a dashboard to manage stock of my products", an LLM-guided flow asks about the project step by step, then lands the complete SDW skeleton: configuration with the constitution switched on, the SDW skills, a consumer `AGENTS.md`, and the `.sdw/` workspace with its specs registry. The grilled answers also become an initial PROJECT.PRD draft, ready to break into the first specifications. The design keeps one established split: deterministic scripts own every file write, the host agent owns the questions and the prose, and nothing is implemented without a separate explicit order.

Test Plan:
Init in an existing SDW project without `--force`: expect non-zero refusal naming the doctor/check path, and the existing tree byte-identical afterwards.
```

### Context Prompt: `00148-task-5-impl` — 00148-v01-us-223-feat-sdw-project-init-llm-guided — Task 5

```markdown
You are implementing Task 5 for "00148-v01-us-223-feat-sdw-project-init-llm-guided". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC13: When `sdw-project check` runs on the fresh skeleton, the system shall exit clean with an empty ledger and a bootstrappable constitution.
- AC14: When `sdw-rules doctor` runs on the fresh skeleton, the doctor shall pass.
- AC15: When a project-creation request reaches `sdw-router`, the router shall route it to `sdw-project init`.

Architectural Approach:
Goal: Give a new project one guided starting point. From a one-line idea in a fresh directory, such as "I want a dashboard to manage stock of my products", an LLM-guided flow asks about the project step by step, then lands the complete SDW skeleton: configuration with the constitution switched on, the SDW skills, a consumer `AGENTS.md`, and the `.sdw/` workspace with its specs registry. The grilled answers also become an initial PROJECT.PRD draft, ready to break into the first specifications. The design keeps one established split: deterministic scripts own every file write, the host agent owns the questions and the prose, and nothing is implemented without a separate explicit order.

Test Plan:
Init in an existing SDW project without `--force`: expect non-zero refusal naming the doctor/check path, and the existing tree byte-identical afterwards.
```

