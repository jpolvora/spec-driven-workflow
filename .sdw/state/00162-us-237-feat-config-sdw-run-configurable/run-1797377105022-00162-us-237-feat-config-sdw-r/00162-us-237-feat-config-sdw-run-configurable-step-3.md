# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00162-us-237-feat-config-sdw-run-configurable
- **Run ID:** run-1797377105022-00162-us-237-feat-config-sdw-r
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-15T23:25:06.224Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 7
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00162-us-237-feat-config-sdw-run-configurable — Test Authoring (Core Logic & Foundation) | none | AC1, AC2 | `tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-1-impl | 00162-us-237-feat-config-sdw-run-configurable — Core Logic & Foundation | task-1-test | AC1, AC2 | `skills/sdw-run/scripts/dag_planner.cjs`<br>`.sdw/config.json`<br>`skills/sdw-run/references/orchestrator_protocol.md` |
| task-2-test | 00162-us-237-feat-config-sdw-run-configurable — Test Authoring (Workflows & Integration) | task-1-impl | AC3, AC4 | `tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-2-impl | 00162-us-237-feat-config-sdw-run-configurable — Workflows & Integration | task-2-test | AC3, AC4 | `skills/sdw-config/scripts/sdw_config.cjs`<br>`.sdw/config.schema.json`<br>`skills/sdw-config/references/config.schema.json` |
| task-3-test | 00162-us-237-feat-config-sdw-run-configurable — Test Authoring (Task 3) | task-2-impl | AC5 | `tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-3-impl | 00162-us-237-feat-config-sdw-run-configurable — Task 3 | task-3-test | AC5 | `skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-config/references/config_spec.md`<br>`skills/sdw-run/SKILL.md` |
| task-4-test | 00162-us-237-feat-config-sdw-run-configurable — Test Authoring (Task 4) | task-3-impl | AC6 | `tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-4-impl | 00162-us-237-feat-config-sdw-run-configurable — Task 4 | task-4-test | AC6 | `docs/index.html`<br>`scripts/build-site.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs` |
| task-5-test | 00162-us-237-feat-config-sdw-run-configurable — Test Authoring (Task 5) | task-4-impl | AC7 | `tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-5-impl | 00162-us-237-feat-config-sdw-run-configurable — Task 5 | task-5-test | AC7 | `.sdw/specs/00162-us-237-feat-config-sdw-run-configurable.md`<br>`skills/sdw-rules/scripts/sdw_rules.cjs`<br>`skills/sdw-memory/scripts/sdw_memory.cjs` |

## Task Context Prompts

### Context Prompt: `00162-task-1-test` — 00162-us-237-feat-config-sdw-run-configurable — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00162-us-237-feat-config-sdw-run-configurable". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: While the `dag` object is absent from config, the system shall decompose exactly as today with a 5-unit cap, at most 5 acceptance criteria and 3 production files per complex unit.
- AC2: When `dag.maxUnits` is configured above 5, the system shall decompose a specification needing that many units instead of refusing, with any remaining refusal naming the configured cap.

Architectural Approach:
Let projects configure the `sdw-run` DAG decomposition thresholds instead of editing code, so a large but coherent specification can run unsplit when the maintainer judges the extra sequential tasks acceptable.

Test Plan:
`dag.maxUnits: "eight"` in config: expect `sdw-config check` to exit non-zero naming `dag.maxUnits`, and no run to start.
```

### Context Prompt: `00162-task-1-impl` — 00162-us-237-feat-config-sdw-run-configurable — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00162-us-237-feat-config-sdw-run-configurable". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: While the `dag` object is absent from config, the system shall decompose exactly as today with a 5-unit cap, at most 5 acceptance criteria and 3 production files per complex unit.
- AC2: When `dag.maxUnits` is configured above 5, the system shall decompose a specification needing that many units instead of refusing, with any remaining refusal naming the configured cap.

Architectural Approach:
Let projects configure the `sdw-run` DAG decomposition thresholds instead of editing code, so a large but coherent specification can run unsplit when the maintainer judges the extra sequential tasks acceptable.

Test Plan:
`dag.maxUnits: "eight"` in config: expect `sdw-config check` to exit non-zero naming `dag.maxUnits`, and no run to start.
```

### Context Prompt: `00162-task-2-test` — 00162-us-237-feat-config-sdw-run-configurable — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00162-us-237-feat-config-sdw-run-configurable". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC3: When `dag.maxAcsPerUnit` or `dag.maxFilesPerUnit` is configured, the system shall chunk complex execution units by the configured sizes.
- AC4: When any `dag` threshold holds a non-positive-integer value, the `sdw-config check` command shall fail naming the offending key before any run starts.

Architectural Approach:
Let projects configure the `sdw-run` DAG decomposition thresholds instead of editing code, so a large but coherent specification can run unsplit when the maintainer judges the extra sequential tasks acceptable.

Test Plan:
`dag.maxUnits: "eight"` in config: expect `sdw-config check` to exit non-zero naming `dag.maxUnits`, and no run to start.
```

### Context Prompt: `00162-task-2-impl` — 00162-us-237-feat-config-sdw-run-configurable — Workflows & Integration

```markdown
You are implementing Task 2 for "00162-us-237-feat-config-sdw-run-configurable". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC3: When `dag.maxAcsPerUnit` or `dag.maxFilesPerUnit` is configured, the system shall chunk complex execution units by the configured sizes.
- AC4: When any `dag` threshold holds a non-positive-integer value, the `sdw-config check` command shall fail naming the offending key before any run starts.

Architectural Approach:
Let projects configure the `sdw-run` DAG decomposition thresholds instead of editing code, so a large but coherent specification can run unsplit when the maintainer judges the extra sequential tasks acceptable.

Test Plan:
`dag.maxUnits: "eight"` in config: expect `sdw-config check` to exit non-zero naming `dag.maxUnits`, and no run to start.
```

### Context Prompt: `00162-task-3-test` — 00162-us-237-feat-config-sdw-run-configurable — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00162-us-237-feat-config-sdw-run-configurable". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC5: The system shall snapshot the resolved `dag` thresholds into run state at creation, reuse that snapshot on resume, and read the defaults for legacy run states and configs without the `dag` object.

Architectural Approach:
Let projects configure the `sdw-run` DAG decomposition thresholds instead of editing code, so a large but coherent specification can run unsplit when the maintainer judges the extra sequential tasks acceptable.

Test Plan:
`dag.maxUnits: "eight"` in config: expect `sdw-config check` to exit non-zero naming `dag.maxUnits`, and no run to start.
```

### Context Prompt: `00162-task-3-impl` — 00162-us-237-feat-config-sdw-run-configurable — Task 3

```markdown
You are implementing Task 3 for "00162-us-237-feat-config-sdw-run-configurable". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC5: The system shall snapshot the resolved `dag` thresholds into run state at creation, reuse that snapshot on resume, and read the defaults for legacy run states and configs without the `dag` object.

Architectural Approach:
Let projects configure the `sdw-run` DAG decomposition thresholds instead of editing code, so a large but coherent specification can run unsplit when the maintainer judges the extra sequential tasks acceptable.

Test Plan:
`dag.maxUnits: "eight"` in config: expect `sdw-config check` to exit non-zero naming `dag.maxUnits`, and no run to start.
```

### Context Prompt: `00162-task-4-test` — 00162-us-237-feat-config-sdw-run-configurable — Test Authoring (Task 4)

```markdown
You are authoring tests for Task 4 of "00162-us-237-feat-config-sdw-run-configurable". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC6: While a run executes in turbo mode, the system shall skip Step 3 and never consult the `dag` thresholds.

Architectural Approach:
Let projects configure the `sdw-run` DAG decomposition thresholds instead of editing code, so a large but coherent specification can run unsplit when the maintainer judges the extra sequential tasks acceptable.

Test Plan:
`dag.maxUnits: "eight"` in config: expect `sdw-config check` to exit non-zero naming `dag.maxUnits`, and no run to start.
```

### Context Prompt: `00162-task-4-impl` — 00162-us-237-feat-config-sdw-run-configurable — Task 4

```markdown
You are implementing Task 4 for "00162-us-237-feat-config-sdw-run-configurable". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC6: While a run executes in turbo mode, the system shall skip Step 3 and never consult the `dag` thresholds.

Architectural Approach:
Let projects configure the `sdw-run` DAG decomposition thresholds instead of editing code, so a large but coherent specification can run unsplit when the maintainer judges the extra sequential tasks acceptable.

Test Plan:
`dag.maxUnits: "eight"` in config: expect `sdw-config check` to exit non-zero naming `dag.maxUnits`, and no run to start.
```

### Context Prompt: `00162-task-5-test` — 00162-us-237-feat-config-sdw-run-configurable — Test Authoring (Task 5)

```markdown
You are authoring tests for Task 5 of "00162-us-237-feat-config-sdw-run-configurable". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC7: The system shall name the `dag` keys, their defaults, and the snapshot semantics in every document that describes the five-unit cap.

Architectural Approach:
Let projects configure the `sdw-run` DAG decomposition thresholds instead of editing code, so a large but coherent specification can run unsplit when the maintainer judges the extra sequential tasks acceptable.

Test Plan:
`dag.maxUnits: "eight"` in config: expect `sdw-config check` to exit non-zero naming `dag.maxUnits`, and no run to start.
```

### Context Prompt: `00162-task-5-impl` — 00162-us-237-feat-config-sdw-run-configurable — Task 5

```markdown
You are implementing Task 5 for "00162-us-237-feat-config-sdw-run-configurable". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC7: The system shall name the `dag` keys, their defaults, and the snapshot semantics in every document that describes the five-unit cap.

Architectural Approach:
Let projects configure the `sdw-run` DAG decomposition thresholds instead of editing code, so a large but coherent specification can run unsplit when the maintainer judges the extra sequential tasks acceptable.

Test Plan:
`dag.maxUnits: "eight"` in config: expect `sdw-config check` to exit non-zero naming `dag.maxUnits`, and no run to start.
```

