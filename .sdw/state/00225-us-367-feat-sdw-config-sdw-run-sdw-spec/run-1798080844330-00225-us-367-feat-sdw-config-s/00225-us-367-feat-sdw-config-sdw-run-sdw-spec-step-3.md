# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00225-us-367-feat-sdw-config-sdw-run-sdw-spec
- **Run ID:** run-1798080844330-00225-us-367-feat-sdw-config-s
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Generated At:** 2026-12-24T02:54:18.490Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 13
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00225-us-367-feat-sdw-config-sdw-run-sdw-spec — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3, AC4, AC5 | `tests/sdw_config_defaults.test.cjs`<br>`tests/sdw_config.test.cjs`<br>`tests/sdw_run.test.cjs`<br>`tests/sdw_run_runtime.test.cjs`<br>`tests/sdw_run_spec_sync.test.cjs`<br>`tests/sdw_spec.test.cjs`<br>`tests/sdw_router.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs`<br>`tests/sdw_strict_mode.test.cjs`<br>`tests/sdw_spec_grill.test.cjs` |
| task-1-impl | 00225-us-367-feat-sdw-config-sdw-run-sdw-spec — Core Logic & Foundation | task-1-test | AC1, AC2, AC3, AC4, AC5 | `skills/sdw-spec/references/grilling.md`<br>`.sdw/config.json`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-spec/scripts/sdw_spec.cjs`<br>`skills/sdw-spec/SKILL.md` |
| task-2-test | 00225-us-367-feat-sdw-config-sdw-run-sdw-spec — Test Authoring (Workflows & Integration) | task-1-impl | AC6, AC7, AC8, AC9 | `tests/sdw_config_defaults.test.cjs`<br>`tests/sdw_config.test.cjs`<br>`tests/sdw_run.test.cjs`<br>`tests/sdw_run_runtime.test.cjs`<br>`tests/sdw_run_spec_sync.test.cjs`<br>`tests/sdw_spec.test.cjs`<br>`tests/sdw_router.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs`<br>`tests/sdw_strict_mode.test.cjs`<br>`tests/sdw_spec_grill.test.cjs` |
| task-2-impl | 00225-us-367-feat-sdw-config-sdw-run-sdw-spec — Workflows & Integration | task-2-test | AC6, AC7, AC8, AC9 | `skills/sdw-router/SKILL.md`<br>`skills/sdw-config/scripts/sdw_config.cjs`<br>`.sdw/config.schema.json`<br>`skills/sdw-config/references/config.schema.json`<br>`skills/sdw-config/references/config_spec.md` |
| task-3-test | 00225-us-367-feat-sdw-config-sdw-run-sdw-spec — Test Authoring (Task 3) | task-2-impl | AC10, AC11, AC12, AC13 | `tests/sdw_config_defaults.test.cjs`<br>`tests/sdw_config.test.cjs`<br>`tests/sdw_run.test.cjs`<br>`tests/sdw_run_runtime.test.cjs`<br>`tests/sdw_run_spec_sync.test.cjs`<br>`tests/sdw_spec.test.cjs`<br>`tests/sdw_router.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs`<br>`tests/sdw_strict_mode.test.cjs`<br>`tests/sdw_spec_grill.test.cjs` |
| task-3-impl | 00225-us-367-feat-sdw-config-sdw-run-sdw-spec — Task 3 | task-3-test | AC10, AC11, AC12, AC13 | `skills/sdw-run/SKILL.md`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`scripts/build-site.cjs`<br>`docs/index.html` |
| task-4-impl | 00225-us-367-feat-sdw-config-sdw-run-sdw-spec — Ordered Step 5 | task-3-impl | all | `skills/sdw-run/SKILL.md`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`skills/sdw-config/references/config_spec.md`<br>`tests/sdw_config_defaults.test.cjs`<br>`tests/sdw_config.test.cjs`<br>`tests/sdw_strict_mode.test.cjs`<br>`tests/sdw_spec_grill.test.cjs`<br>`docs/index.html` |

## Exact Files Coverage

| Path | Assigning Tasks | Status | Waiver Reason |
|---|---|---|---|
| `skills/sdw-config/scripts/sdw_config.cjs` | task-2-impl | assigned | - |
| `.sdw/config.schema.json` | task-2-impl | assigned | - |
| `skills/sdw-config/references/config.schema.json` | task-2-impl | assigned | - |
| `.sdw/config.json` | task-1-impl | assigned | - |
| `skills/sdw-config/references/config_spec.md` | task-2-impl, task-4-impl | assigned | - |
| `skills/sdw-run/scripts/sdw_run.cjs` | task-1-impl | assigned | - |
| `skills/sdw-run/references/orchestrator_protocol.md` | task-3-impl, task-4-impl | assigned | - |
| `skills/sdw-spec/scripts/sdw_spec.cjs` | task-1-impl | assigned | - |
| `skills/sdw-spec/SKILL.md` | task-1-impl | assigned | - |
| `skills/sdw-spec/references/grilling.md` | task-1-impl | assigned | - |
| `skills/sdw-router/SKILL.md` | task-2-impl | assigned | - |
| `tests/sdw_config_defaults.test.cjs` | task-1-test, task-2-test, task-3-test, task-4-impl | assigned | - |
| `tests/sdw_config.test.cjs` | task-1-test, task-2-test, task-3-test, task-4-impl | assigned | - |
| `tests/sdw_strict_mode.test.cjs` | task-1-test, task-2-test, task-3-test, task-4-impl | assigned | - |
| `tests/sdw_spec_grill.test.cjs` | task-1-test, task-2-test, task-3-test, task-4-impl | assigned | - |
| `tests/sdw_run.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `tests/sdw_run_runtime.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `tests/sdw_run_spec_sync.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `tests/sdw_spec.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `tests/sdw_router.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `docs/index.html` | task-3-impl, task-4-impl | assigned | - |
| `scripts/build-site.cjs` | task-3-impl | assigned | - |
| `tests/sdw_site.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `tests/sdw_site_interactions.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |

## Ordered-step Coverage

| Step | Covering Task | Reason |
|---|---|---|
| 1 | task-1-impl | - |
| 2 | task-1-impl | - |
| 3 | task-1-impl | - |
| 4 | task-1-impl | - |
| 5 | task-4-impl | - |

## Task Context Prompts

### Context Prompt: `00225-task-1-test` — 00225-us-367-feat-sdw-config-sdw-run-sdw-spec — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00225-us-367-feat-sdw-config-sdw-run-sdw-spec". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The `sdw-config` defaults and both `config.schema.json` copies shall define the top-level boolean `strictMode` with default `false`.
- AC2: If `strictMode` has a non-boolean value, then the system shall reject configuration validation with an error naming `strictMode`.
- AC3: When `strictMode` is `true` and a new `sdw-run` starts on a spec whose header status is not `ready-to-implement` (including `draft`, `awaiting-approval`, `abandoned`, or missing), the system shall abort with a non-zero exit, perform no spec/branch/sandbox/run-state writes, and warn with the resolved spec path, current status, and `the spec <specfile> is not ready/refined to be implemented`.
- AC4: When `strictMode` is `true` and a new `sdw-run` starts on a spec whose header status is `ready-to-implement`, the system shall proceed without rewriting the spec header.
- AC5: While `strictMode` is `false` or absent, when `sdw-run` starts on a `draft` or `awaiting-approval` spec, the system shall advance the spec header status to `ready-to-implement` through the existing defined status transitions and shall run the workflow normally.

Architectural Approach:
Goal: Add a top-level boolean configuration key `strictMode` (default `false`) that guards `sdw-run` starts against unrefined specifications, and add a `sdw-spec grill <spec>` command (alias `refine`, with `-grill`/`-refine` accepted) that runs a structured, grill-me-style interview to settle open decisions and architecture before a specification is approved for implementation.

Test Plan:
If `strictMode: true` starts a `draft` or `awaiting-approval` spec and the run proceeds, then the strict readiness guard fails verification.
```

### Context Prompt: `00225-task-1-impl` — 00225-us-367-feat-sdw-config-sdw-run-sdw-spec — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00225-us-367-feat-sdw-config-sdw-run-sdw-spec". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The `sdw-config` defaults and both `config.schema.json` copies shall define the top-level boolean `strictMode` with default `false`.
- AC2: If `strictMode` has a non-boolean value, then the system shall reject configuration validation with an error naming `strictMode`.
- AC3: When `strictMode` is `true` and a new `sdw-run` starts on a spec whose header status is not `ready-to-implement` (including `draft`, `awaiting-approval`, `abandoned`, or missing), the system shall abort with a non-zero exit, perform no spec/branch/sandbox/run-state writes, and warn with the resolved spec path, current status, and `the spec <specfile> is not ready/refined to be implemented`.
- AC4: When `strictMode` is `true` and a new `sdw-run` starts on a spec whose header status is `ready-to-implement`, the system shall proceed without rewriting the spec header.
- AC5: While `strictMode` is `false` or absent, when `sdw-run` starts on a `draft` or `awaiting-approval` spec, the system shall advance the spec header status to `ready-to-implement` through the existing defined status transitions and shall run the workflow normally.

Architectural Approach:
Goal: Add a top-level boolean configuration key `strictMode` (default `false`) that guards `sdw-run` starts against unrefined specifications, and add a `sdw-spec grill <spec>` command (alias `refine`, with `-grill`/`-refine` accepted) that runs a structured, grill-me-style interview to settle open decisions and architecture before a specification is approved for implementation.

Test Plan:
If `strictMode: true` starts a `draft` or `awaiting-approval` spec and the run proceeds, then the strict readiness guard fails verification.
```

### Context Prompt: `00225-task-2-test` — 00225-us-367-feat-sdw-config-sdw-run-sdw-spec — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00225-us-367-feat-sdw-config-sdw-run-sdw-spec". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC6: When `sdw-run` runs with `--dry-run`, the system shall report the strictMode readiness verdict without modifying the spec header, run state, branch, or sandbox.
- AC7: When `sdw-run` resumes an existing run state or receives `--force` or `--allow-archived` on a new start, the system shall keep resume behavior and shall not let those flags bypass strictMode blocking.
- AC8: The `sdw-spec` CLI shall accept `grill <spec>` and `refine <spec>` and `-grill`/`-refine` as aliases and shall emit a read-only grilling session brief without writing the spec.
- AC9: When `/sdw-spec grill <spec>` runs on a draft or awaiting-approval spec, the skill shall execute a round-based grilling interview that walks all applicable decision-tree branches for scope, behavior, inputs, persistence, dependencies, architecture, concurrency, compatibility, security, observability, and evidence.

Architectural Approach:
Goal: Add a top-level boolean configuration key `strictMode` (default `false`) that guards `sdw-run` starts against unrefined specifications, and add a `sdw-spec grill <spec>` command (alias `refine`, with `-grill`/`-refine` accepted) that runs a structured, grill-me-style interview to settle open decisions and architecture before a specification is approved for implementation.

Test Plan:
If `strictMode: true` starts a `draft` or `awaiting-approval` spec and the run proceeds, then the strict readiness guard fails verification.
```

### Context Prompt: `00225-task-2-impl` — 00225-us-367-feat-sdw-config-sdw-run-sdw-spec — Workflows & Integration

```markdown
You are implementing Task 2 for "00225-us-367-feat-sdw-config-sdw-run-sdw-spec". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC6: When `sdw-run` runs with `--dry-run`, the system shall report the strictMode readiness verdict without modifying the spec header, run state, branch, or sandbox.
- AC7: When `sdw-run` resumes an existing run state or receives `--force` or `--allow-archived` on a new start, the system shall keep resume behavior and shall not let those flags bypass strictMode blocking.
- AC8: The `sdw-spec` CLI shall accept `grill <spec>` and `refine <spec>` and `-grill`/`-refine` as aliases and shall emit a read-only grilling session brief without writing the spec.
- AC9: When `/sdw-spec grill <spec>` runs on a draft or awaiting-approval spec, the skill shall execute a round-based grilling interview that walks all applicable decision-tree branches for scope, behavior, inputs, persistence, dependencies, architecture, concurrency, compatibility, security, observability, and evidence.

Architectural Approach:
Goal: Add a top-level boolean configuration key `strictMode` (default `false`) that guards `sdw-run` starts against unrefined specifications, and add a `sdw-spec grill <spec>` command (alias `refine`, with `-grill`/`-refine` accepted) that runs a structured, grill-me-style interview to settle open decisions and architecture before a specification is approved for implementation.

Test Plan:
If `strictMode: true` starts a `draft` or `awaiting-approval` spec and the run proceeds, then the strict readiness guard fails verification.
```

### Context Prompt: `00225-task-3-test` — 00225-us-367-feat-sdw-config-sdw-run-sdw-spec — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00225-us-367-feat-sdw-config-sdw-run-sdw-spec". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC10: The grilling interview shall present each question with the recommended option first and auto-selected by default, using the harness question mechanism when available and numbered chat options otherwise, without harness-specific scripts.
- AC11: When a grilling round's answers are settled, the system shall record the confirmed decisions in the canonical specification sections and shall validate the specification in authoring mode before the next round.
- AC12: When the grilling frontier is empty and authoring validation passes on a draft spec, the system shall transition the spec to `awaiting-approval`; when an open question remains or validation fails, the system shall leave the spec in `draft` with settled answers saved.
- AC13: When grilling targets a spec whose header status is outside `draft` or `awaiting-approval`, the system shall refuse with a clear error and shall write nothing.

Architectural Approach:
Goal: Add a top-level boolean configuration key `strictMode` (default `false`) that guards `sdw-run` starts against unrefined specifications, and add a `sdw-spec grill <spec>` command (alias `refine`, with `-grill`/`-refine` accepted) that runs a structured, grill-me-style interview to settle open decisions and architecture before a specification is approved for implementation.

Test Plan:
If `strictMode: true` starts a `draft` or `awaiting-approval` spec and the run proceeds, then the strict readiness guard fails verification.
```

### Context Prompt: `00225-task-3-impl` — 00225-us-367-feat-sdw-config-sdw-run-sdw-spec — Task 3

```markdown
You are implementing Task 3 for "00225-us-367-feat-sdw-config-sdw-run-sdw-spec". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC10: The grilling interview shall present each question with the recommended option first and auto-selected by default, using the harness question mechanism when available and numbered chat options otherwise, without harness-specific scripts.
- AC11: When a grilling round's answers are settled, the system shall record the confirmed decisions in the canonical specification sections and shall validate the specification in authoring mode before the next round.
- AC12: When the grilling frontier is empty and authoring validation passes on a draft spec, the system shall transition the spec to `awaiting-approval`; when an open question remains or validation fails, the system shall leave the spec in `draft` with settled answers saved.
- AC13: When grilling targets a spec whose header status is outside `draft` or `awaiting-approval`, the system shall refuse with a clear error and shall write nothing.

Architectural Approach:
Goal: Add a top-level boolean configuration key `strictMode` (default `false`) that guards `sdw-run` starts against unrefined specifications, and add a `sdw-spec grill <spec>` command (alias `refine`, with `-grill`/`-refine` accepted) that runs a structured, grill-me-style interview to settle open decisions and architecture before a specification is approved for implementation.

Test Plan:
If `strictMode: true` starts a `draft` or `awaiting-approval` spec and the run proceeds, then the strict readiness guard fails verification.
```

### Context Prompt: `00225-task-4-impl` — 00225-us-367-feat-sdw-config-sdw-run-sdw-spec — Ordered Step 5

```markdown
You are implementing ordered step 5 for "00225-us-367-feat-sdw-config-sdw-run-sdw-spec". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 5): **Document protocols and add regression coverage.** Do not modify unrelated skills, workflows, or release automation, and do not expand `skills/sdw-run/SKILL.md` beyond its ~120-line budget. Update `skills/sdw-run/references/orchestrator_protocol.md` with the `strictMode` guard behavior and grill handoff, update `skills/sdw-config/references/config_spec.md` with the `strictMode` default/behavior, and add focused tests in `tests/sdw_config_defaults.test.cjs`, `tests/sdw_config.test.cjs`, a new `tests/sdw_strict_mode.test.cjs`, and a new `tests/sdw_spec_grill.test.cjs` (or existing matching suites) covering config defaults/validation, readiness helper branches, status auto-transition, CLI aliases/refusals/read-only brief, and grilling documentation/contract exits. Because skill and config documentation change, regenerate the site island with `node scripts/build-site.cjs` and run the site tests every time. Done when: all named targeted tests pass, `npm test` passes, `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` passes, `node scripts/verify_skills.cjs verify` passes, `git diff --check` is clean, and the site island is regenerated with site tests passing. Exact files and symbols: `skills/sdw-config/scripts/sdw_config.cjs` (`DEFAULT_CONFIG`, `DEFAULT_SCHEMA`, `validateConfigSchema`), `.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, `.sdw/config.json`, `skills/sdw-config/references/config_spec.md`; `skills/sdw-run/scripts/sdw_run.cjs` (`cmdRun`, `parseArgs`, `parseSpecFrontmatter`, `resolveSpecPath`, `printRunDryRunPlan` readiness fields, `syncSpecHeaderImplemented`, new exported readiness helper), `skills/sdw-run/references/orchestrator_protocol.md`; `skills/sdw-spec/scripts/sdw_spec.cjs` (`parseArgs`, `showHelp`, `findSpecFile`, `cmdStatus`, `SPEC_STATUS_TRANSITIONS`, new `cmdGrill` and switch cases), `skills/sdw-spec/SKILL.md`, `skills/sdw-spec/references/grilling.md`, `skills/sdw-router/SKILL.md`; tests `tests/sdw_config_defaults.test.cjs`, `tests/sdw_config.test.cjs`, `tests/sdw_strict_mode.test.cjs`, `tests/sdw_spec_grill.test.cjs`, existing `tests/sdw_run.test.cjs`, `tests/sdw_run_runtime.test.cjs`, `tests/sdw_run_spec_sync.test.cjs`, `tests/sdw_spec.test.cjs`, `tests/sdw_router.test.cjs`; site/docs sync files `docs/index.html`, `scripts/build-site.cjs`, `tests/sdw_site.test.cjs`, `tests/sdw_site_interactions.test.cjs`.

Architectural Approach:
Goal: Add a top-level boolean configuration key `strictMode` (default `false`) that guards `sdw-run` starts against unrefined specifications, and add a `sdw-spec grill <spec>` command (alias `refine`, with `-grill`/`-refine` accepted) that runs a structured, grill-me-style interview to settle open decisions and architecture before a specification is approved for implementation.

Test Plan:
If `strictMode: true` starts a `draft` or `awaiting-approval` spec and the run proceeds, then the strict readiness guard fails verification.
```

