# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00377-us-377-sdw-run-wire-fault-injection-ver
- **Run ID:** run-1798154624695-00377-us-377-sdw-run-wire-faul
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Generated At:** 2026-12-24T23:23:59.998Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 12
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00377-us-377-sdw-run-wire-fault-injection-ver — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3, AC4 | `tests/sdw_fault_injection.test.cjs`<br>`tests/sdw_fault_injection_governance.test.cjs`<br>`tests/sdw_00177_judge_review_slim.test.cjs`<br>`tests/sdw_run.test.cjs`<br>`tests/sdw_config.test.cjs`<br>`tests/sdw_config_defaults.test.cjs`<br>`tests/sdw_sandbox.test.cjs`<br>`tests/sdw_fault_injection_step4.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-1-impl | 00377-us-377-sdw-run-wire-fault-injection-ver — Core Logic & Foundation | task-1-test | AC1, AC2, AC3, AC4 | `skills/sdw-run/scripts/fault_injection.cjs`<br>`.sdw/faults.json`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-config/scripts/sdw_config.cjs` |
| task-2-test | 00377-us-377-sdw-run-wire-fault-injection-ver — Test Authoring (Workflows & Integration) | task-1-impl | AC5, AC6, AC7, AC8 | inferred |
| task-2-impl | 00377-us-377-sdw-run-wire-fault-injection-ver — Workflows & Integration | task-2-test | AC5, AC6, AC7, AC8 | `skills/sdw-config/references/config.schema.json`<br>`skills/sdw-config/references/config_spec.md`<br>`skills/sdw-ship-pr/references/ship_protocol.md` |
| task-3-test | 00377-us-377-sdw-run-wire-fault-injection-ver — Test Authoring (Task 3) | task-2-impl | AC9, AC10, AC11, AC12 | inferred |
| task-3-impl | 00377-us-377-sdw-run-wire-fault-injection-ver — Task 3 | task-3-test | AC9, AC10, AC11, AC12 | `docs/index.html`<br>`.sdw/config.json`<br>`.sdw/directory-structure.md`<br>`.sdw/config.schema.json`<br>`skills/sdw-run/SKILL.md`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`README.md`<br>`FEATURES.md` |

## Exact Files Coverage

| Path | Assigning Tasks | Status | Waiver Reason |
|---|---|---|---|
| `skills/sdw-run/scripts/fault_injection.cjs` | task-1-impl | assigned | - |
| `skills/sdw-run/scripts/sdw_run.cjs` | task-1-impl | assigned | - |
| `.sdw/config.json` | task-3-impl | assigned | - |
| `.sdw/config.schema.json` | task-3-impl | assigned | - |
| `skills/sdw-config/references/config.schema.json` | task-2-impl | assigned | - |
| `skills/sdw-config/references/config_spec.md` | task-2-impl | assigned | - |
| `skills/sdw-config/scripts/sdw_config.cjs` | task-1-impl | assigned | - |
| `skills/sdw-run/SKILL.md` | task-3-impl | assigned | - |
| `skills/sdw-run/references/orchestrator_protocol.md` | task-3-impl | assigned | - |
| `skills/sdw-ship-pr/references/ship_protocol.md` | task-2-impl | assigned | - |
| `README.md` | task-3-impl | assigned | - |
| `FEATURES.md` | task-3-impl | assigned | - |
| `docs/index.html` | task-3-impl | assigned | - |
| `.sdw/directory-structure.md` | task-3-impl | assigned | - |
| `tests/sdw_fault_injection_step4.test.cjs` | task-1-test | assigned | - |
| `tests/sdw_fault_injection.test.cjs` | task-1-test | assigned | - |
| `tests/sdw_fault_injection_governance.test.cjs` | task-1-test | assigned | - |
| `tests/sdw_00177_judge_review_slim.test.cjs` | task-1-test | assigned | - |
| `tests/sdw_run.test.cjs` | task-1-test | assigned | - |
| `tests/sdw_config.test.cjs` | task-1-test | assigned | - |
| `tests/sdw_config_defaults.test.cjs` | task-1-test | assigned | - |
| `tests/sdw_sandbox.test.cjs` | task-1-test | assigned | - |
| `tests/sdw_site.test.cjs` | task-1-test | assigned | - |
| `tests/sdw_site_interactions.test.cjs` | task-1-test | assigned | - |

## Ordered-step Coverage

| Step | Covering Task | Reason |
|---|---|---|
| 1 | task-1-impl | - |
| 2 | task-1-impl | - |
| 3 | task-1-impl | - |
| 4 | task-1-impl | - |
| 5 | task-1-impl | - |

## Task Context Prompts

### Context Prompt: `00377-task-1-test` — 00377-us-377-sdw-run-wire-fault-injection-ver — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00377-us-377-sdw-run-wire-fault-injection-ver". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall provide opt-in `verification.faultInjectionEnabled` (boolean, default `false`) and `verification.faultInjectionCatalog` (string, default `.sdw/faults.json`, project-relative), reuse `verification.timeoutMs` as the fallback timeout, and let a per-fault `timeoutMs` override it.
- AC2: When `verification.faultInjectionEnabled` is false or absent, the system shall record Step 4 `gates.faultInjection` as `skipped` with reason `disabled` and invoke no fault-injection work.
- AC3: When `enableTestingFeatures` is false, the system shall record Step 4 `gates.faultInjection` as `skipped` with the existing testing-features skip reason `enableTestingFeatures is false` and read no catalog.
- AC4: When fault injection is enabled and the Step 4 test gate did not pass, the system shall fail closed by recording `gates.faultInjection` as `failed` with reason `test-gate-not-passed` and not running fault injection.

Architectural Approach:
Goal: wire the existing isolated fault-injection gate (`skills/sdw-run/scripts/fault_injection.cjs`, delivered standalone by spec 00116) into `sdw-run` as an opt-in substep of Step 4 Build & Test Verification Gates. The substep runs after the test gate passes and before Step 4 completes, so the eight-step workflow keeps its current shape and no new step is added.

Test Plan:
Default-off (`faultInjectionEnabled` absent or `false`, testing features enabled and test gate passing) records `{ status: 'skipped', reason: 'disabled' }`, reads no catalog, and creates no fault artifact; `enableTestingFeatures: false` (including when both toggles are off) records `{ status: 'skipped', reason: 'enableTestingFeatures is false' }`, reads no catalog, and never invokes the CLI.
```

### Context Prompt: `00377-task-1-impl` — 00377-us-377-sdw-run-wire-fault-injection-ver — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00377-us-377-sdw-run-wire-fault-injection-ver". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall provide opt-in `verification.faultInjectionEnabled` (boolean, default `false`) and `verification.faultInjectionCatalog` (string, default `.sdw/faults.json`, project-relative), reuse `verification.timeoutMs` as the fallback timeout, and let a per-fault `timeoutMs` override it.
- AC2: When `verification.faultInjectionEnabled` is false or absent, the system shall record Step 4 `gates.faultInjection` as `skipped` with reason `disabled` and invoke no fault-injection work.
- AC3: When `enableTestingFeatures` is false, the system shall record Step 4 `gates.faultInjection` as `skipped` with the existing testing-features skip reason `enableTestingFeatures is false` and read no catalog.
- AC4: When fault injection is enabled and the Step 4 test gate did not pass, the system shall fail closed by recording `gates.faultInjection` as `failed` with reason `test-gate-not-passed` and not running fault injection.

Architectural Approach:
Goal: wire the existing isolated fault-injection gate (`skills/sdw-run/scripts/fault_injection.cjs`, delivered standalone by spec 00116) into `sdw-run` as an opt-in substep of Step 4 Build & Test Verification Gates. The substep runs after the test gate passes and before Step 4 completes, so the eight-step workflow keeps its current shape and no new step is added.

Test Plan:
Default-off (`faultInjectionEnabled` absent or `false`, testing features enabled and test gate passing) records `{ status: 'skipped', reason: 'disabled' }`, reads no catalog, and creates no fault artifact; `enableTestingFeatures: false` (including when both toggles are off) records `{ status: 'skipped', reason: 'enableTestingFeatures is false' }`, reads no catalog, and never invokes the CLI.
```

### Context Prompt: `00377-task-2-test` — 00377-us-377-sdw-run-wire-fault-injection-ver — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00377-us-377-sdw-run-wire-fault-injection-ver". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC5: When fault injection is enabled and the Step 4 test gate passed, the system shall run the existing isolated fault-injection gate against the integrated tree and record `gates.faultInjection` with `status`, `exitCode`, `summary`, `faults`, `catalog`, `artifactPath`, `durationMs`, and `treeHash`.
- AC6: If all faults are detected, then the system shall record `gates.faultInjection` as `passed` and allow Step 4 to complete.
- AC7: If any fault is undetected, or the catalog is missing, malformed, has a missing or ambiguous anchor, or isolation fails, then the system shall record `gates.faultInjection` as `failed`, block Step 4 with `blockedGate: faultInjection`, prevent delivery and shipping, and report the requirement as unverified while preserving standalone exit code `2` in the gate report and exiting `1` from `sdw-run`.
- AC8: When any Step 4 verification path runs (`task finish`, direct `run` execution, `resume`, turbo, or sandbox), the system shall run the fault-injection gate and leave the original working tree byte-identical, including unrelated dirty and untracked files.

Architectural Approach:
Goal: wire the existing isolated fault-injection gate (`skills/sdw-run/scripts/fault_injection.cjs`, delivered standalone by spec 00116) into `sdw-run` as an opt-in substep of Step 4 Build & Test Verification Gates. The substep runs after the test gate passes and before Step 4 completes, so the eight-step workflow keeps its current shape and no new step is added.

Test Plan:
Default-off (`faultInjectionEnabled` absent or `false`, testing features enabled and test gate passing) records `{ status: 'skipped', reason: 'disabled' }`, reads no catalog, and creates no fault artifact; `enableTestingFeatures: false` (including when both toggles are off) records `{ status: 'skipped', reason: 'enableTestingFeatures is false' }`, reads no catalog, and never invokes the CLI.
```

### Context Prompt: `00377-task-2-impl` — 00377-us-377-sdw-run-wire-fault-injection-ver — Workflows & Integration

```markdown
You are implementing Task 2 for "00377-us-377-sdw-run-wire-fault-injection-ver". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC5: When fault injection is enabled and the Step 4 test gate passed, the system shall run the existing isolated fault-injection gate against the integrated tree and record `gates.faultInjection` with `status`, `exitCode`, `summary`, `faults`, `catalog`, `artifactPath`, `durationMs`, and `treeHash`.
- AC6: If all faults are detected, then the system shall record `gates.faultInjection` as `passed` and allow Step 4 to complete.
- AC7: If any fault is undetected, or the catalog is missing, malformed, has a missing or ambiguous anchor, or isolation fails, then the system shall record `gates.faultInjection` as `failed`, block Step 4 with `blockedGate: faultInjection`, prevent delivery and shipping, and report the requirement as unverified while preserving standalone exit code `2` in the gate report and exiting `1` from `sdw-run`.
- AC8: When any Step 4 verification path runs (`task finish`, direct `run` execution, `resume`, turbo, or sandbox), the system shall run the fault-injection gate and leave the original working tree byte-identical, including unrelated dirty and untracked files.

Architectural Approach:
Goal: wire the existing isolated fault-injection gate (`skills/sdw-run/scripts/fault_injection.cjs`, delivered standalone by spec 00116) into `sdw-run` as an opt-in substep of Step 4 Build & Test Verification Gates. The substep runs after the test gate passes and before Step 4 completes, so the eight-step workflow keeps its current shape and no new step is added.

Test Plan:
Default-off (`faultInjectionEnabled` absent or `false`, testing features enabled and test gate passing) records `{ status: 'skipped', reason: 'disabled' }`, reads no catalog, and creates no fault artifact; `enableTestingFeatures: false` (including when both toggles are off) records `{ status: 'skipped', reason: 'enableTestingFeatures is false' }`, reads no catalog, and never invokes the CLI.
```

### Context Prompt: `00377-task-3-test` — 00377-us-377-sdw-run-wire-fault-injection-ver — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00377-us-377-sdw-run-wire-fault-injection-ver". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC9: When the fault-injection gate passes or is skipped, the Step 5 judge prompt, envelope, and score derivation shall remain unchanged.
- AC10: When fault-injection documentation or claims change, the system shall synchronize `skills/sdw-run/SKILL.md` Step 4, `skills/sdw-run/references/orchestrator_protocol.md`, the `sdw-ship-pr` evidence contract where surfaced, the `sdw-config` schema/defaults, `.sdw/config.json`, `.sdw/config.schema.json`, and `.sdw/directory-structure.md` only when layout changes, plus repository `README.md`, `FEATURES.md`, and the regenerated `docs/index.html` skills-data island.
- AC11: The system shall add tests covering default-off, enabled-pass, enabled-undetected, invalid catalog, ambiguous anchor, `enableTestingFeatures: false`, `test-gate-not-passed`, restoration, and unchanged judge and score output.
- AC12: When the project root contains `node_modules`, the fault-injection isolated copy shall expose it read-only through a symlink or Windows junction without mutating the original tree, and module-resolution failures shall remain undetected.

Architectural Approach:
Goal: wire the existing isolated fault-injection gate (`skills/sdw-run/scripts/fault_injection.cjs`, delivered standalone by spec 00116) into `sdw-run` as an opt-in substep of Step 4 Build & Test Verification Gates. The substep runs after the test gate passes and before Step 4 completes, so the eight-step workflow keeps its current shape and no new step is added.

Test Plan:
Default-off (`faultInjectionEnabled` absent or `false`, testing features enabled and test gate passing) records `{ status: 'skipped', reason: 'disabled' }`, reads no catalog, and creates no fault artifact; `enableTestingFeatures: false` (including when both toggles are off) records `{ status: 'skipped', reason: 'enableTestingFeatures is false' }`, reads no catalog, and never invokes the CLI.
```

### Context Prompt: `00377-task-3-impl` — 00377-us-377-sdw-run-wire-fault-injection-ver — Task 3

```markdown
You are implementing Task 3 for "00377-us-377-sdw-run-wire-fault-injection-ver". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC9: When the fault-injection gate passes or is skipped, the Step 5 judge prompt, envelope, and score derivation shall remain unchanged.
- AC10: When fault-injection documentation or claims change, the system shall synchronize `skills/sdw-run/SKILL.md` Step 4, `skills/sdw-run/references/orchestrator_protocol.md`, the `sdw-ship-pr` evidence contract where surfaced, the `sdw-config` schema/defaults, `.sdw/config.json`, `.sdw/config.schema.json`, and `.sdw/directory-structure.md` only when layout changes, plus repository `README.md`, `FEATURES.md`, and the regenerated `docs/index.html` skills-data island.
- AC11: The system shall add tests covering default-off, enabled-pass, enabled-undetected, invalid catalog, ambiguous anchor, `enableTestingFeatures: false`, `test-gate-not-passed`, restoration, and unchanged judge and score output.
- AC12: When the project root contains `node_modules`, the fault-injection isolated copy shall expose it read-only through a symlink or Windows junction without mutating the original tree, and module-resolution failures shall remain undetected.

Architectural Approach:
Goal: wire the existing isolated fault-injection gate (`skills/sdw-run/scripts/fault_injection.cjs`, delivered standalone by spec 00116) into `sdw-run` as an opt-in substep of Step 4 Build & Test Verification Gates. The substep runs after the test gate passes and before Step 4 completes, so the eight-step workflow keeps its current shape and no new step is added.

Test Plan:
Default-off (`faultInjectionEnabled` absent or `false`, testing features enabled and test gate passing) records `{ status: 'skipped', reason: 'disabled' }`, reads no catalog, and creates no fault artifact; `enableTestingFeatures: false` (including when both toggles are off) records `{ status: 'skipped', reason: 'enableTestingFeatures is false' }`, reads no catalog, and never invokes the CLI.
```


## Worktree Policy

- **Worktree policy:** effective (source=parallel-dag; root=.sdw/worktrees)
