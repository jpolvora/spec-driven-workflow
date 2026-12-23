# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00089-us-114-feat-product-constitution-option
- **Run ID:** run-1797008352107-00089-us-114-feat-product-cons
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-11T16:59:12.136Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 15
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00089-us-114-feat-product-constitution-option — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3, AC4, AC5, AC6, AC7, AC8 | inferred |
| task-1-impl | 00089-us-114-feat-product-constitution-option — Core Logic & Foundation | task-1-test | AC1, AC2, AC3, AC4, AC5, AC6, AC7, AC8 | `.sdw/config.json`<br>`skills/sdw-config/references/config.schema.json`<br>`.sdw/specs/constitution.md`<br>`.sdw/specs/constitution/area-chatbots.md`<br>`references/constitution_format.md`<br>`scripts/sdw_project.cjs` |
| task-2-test | 00089-us-114-feat-product-constitution-option — Test Authoring (Workflows & Integration) | task-1-impl | AC9, AC10, AC11, AC12, AC13, AC14, AC15 | inferred |
| task-2-impl | 00089-us-114-feat-product-constitution-option — Workflows, Verification & PR Integration | task-2-test | AC9, AC10, AC11, AC12, AC13, AC14, AC15 | `.sdw/config.json`<br>`skills/sdw-config/references/config.schema.json`<br>`.sdw/specs/constitution.md`<br>`.sdw/specs/constitution/area-chatbots.md`<br>`references/constitution_format.md`<br>`scripts/sdw_project.cjs` |

## Task Context Prompts

### Context Prompt: `task-1-test` — 00089-us-114-feat-product-constitution-option — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 (Core Logic) of "00089-us-114-feat-product-constitution-option". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall resolve the constitution configuration from `.sdw/config.json` `constitution.enabled` (default `false`), `constitution.file` (default `{specsDir}/constitution.md`), `constitution.areasDir` (default `{fileDir}/constitution`) and `constitution.splitLines` (default `300`) when those keys are absent.
- AC2: While `constitution.enabled` is `false`, the system shall make `sdw-project update`, `sdw-project bootstrap` and the delivery hook exit `0` writing no constitution file.
- AC3: If `constitution.enabled` is not a boolean or `constitution.file` or `constitution.areasDir` resolves outside the project root, then the system shall fail validation in `sdw-config check` naming the invalid key.
- AC4: The system shall maintain the constitution router file with a managed header, a project summary, an area index linking each area subfile, and an implemented-spec ledger recording prefix, slug and processing order for every folded specification.
- AC5: Where the router file exceeds `constitution.splitLines` lines, the system shall move full area content into `{areasDir}/area-<area-slug>.md` subfiles and shall keep only summaries and links in the router file.
- AC6: When `sdw-project update --spec <slug>` runs for an implemented specification, the system shall fold that specification's delivered behavior into its area section and ledger entry without altering unrelated areas.
- AC7: When `sdw-project bootstrap` runs, the system shall process every implemented specification in registry order and shall produce the complete constitution from those specifications alone.
- AC8: The system shall derive constitution content only from implemented specification files and shall not describe any feature that no implemented specification delivered.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for feat: product constitution — optional auto-maintained current-state document (sdw-project skill).

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-1-impl` — 00089-us-114-feat-product-constitution-option — Core Logic & Foundation

```markdown
You are implementing Task 1 (Core Logic) for "00089-us-114-feat-product-constitution-option". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall resolve the constitution configuration from `.sdw/config.json` `constitution.enabled` (default `false`), `constitution.file` (default `{specsDir}/constitution.md`), `constitution.areasDir` (default `{fileDir}/constitution`) and `constitution.splitLines` (default `300`) when those keys are absent.
- AC2: While `constitution.enabled` is `false`, the system shall make `sdw-project update`, `sdw-project bootstrap` and the delivery hook exit `0` writing no constitution file.
- AC3: If `constitution.enabled` is not a boolean or `constitution.file` or `constitution.areasDir` resolves outside the project root, then the system shall fail validation in `sdw-config check` naming the invalid key.
- AC4: The system shall maintain the constitution router file with a managed header, a project summary, an area index linking each area subfile, and an implemented-spec ledger recording prefix, slug and processing order for every folded specification.
- AC5: Where the router file exceeds `constitution.splitLines` lines, the system shall move full area content into `{areasDir}/area-<area-slug>.md` subfiles and shall keep only summaries and links in the router file.
- AC6: When `sdw-project update --spec <slug>` runs for an implemented specification, the system shall fold that specification's delivered behavior into its area section and ledger entry without altering unrelated areas.
- AC7: When `sdw-project bootstrap` runs, the system shall process every implemented specification in registry order and shall produce the complete constitution from those specifications alone.
- AC8: The system shall derive constitution content only from implemented specification files and shall not describe any feature that no implemented specification delivered.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for feat: product constitution — optional auto-maintained current-state document (sdw-project skill).
```

### Context Prompt: `task-2-test` — 00089-us-114-feat-product-constitution-option — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 (Workflows & Integration) of "00089-us-114-feat-product-constitution-option". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC9: If an update or bootstrap produces content identical to the files on disk, then the system shall write nothing and report `skipped: unchanged`.
- AC10: When `sdw-ship-pr` prepares a delivery for a specification while the constitution is enabled, the system shall run `sdw-project update --spec <slug>` in the pre-PR gates and shall include the changed constitution files in the delivery commit before push.
- AC11: When `sdw-batch` delivers a specification through its delegated `sdw-run`, the system shall update the constitution through the same delivery hook with no batch-specific constitution logic.
- AC12: When `sdw-project check` runs while the constitution is enabled, the system shall report implemented specifications missing from the ledger, ledger entries without a specification file and stale areas, and shall exit `1` when any drift is found.
- AC13: The system shall provide the autoloaded `sdw-project` skill routed by `sdw-router` for constitution intents and shall record in `sdw-rules` the rule to update the constitution after delivering a specification when the constitution is enabled.
- AC14: If the constitution update fails during delivery, then the system shall record the failure in the delivery report and shall continue the delivery so a later `sdw-project check` reports the drift.
- AC15: The system shall write constitution files atomically using only the Node.js standard library.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-2-impl` — 00089-us-114-feat-product-constitution-option — Workflows, Verification & PR Integration

```markdown
You are implementing Task 2 (Workflows & Integration) for "00089-us-114-feat-product-constitution-option". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC9: If an update or bootstrap produces content identical to the files on disk, then the system shall write nothing and report `skipped: unchanged`.
- AC10: When `sdw-ship-pr` prepares a delivery for a specification while the constitution is enabled, the system shall run `sdw-project update --spec <slug>` in the pre-PR gates and shall include the changed constitution files in the delivery commit before push.
- AC11: When `sdw-batch` delivers a specification through its delegated `sdw-run`, the system shall update the constitution through the same delivery hook with no batch-specific constitution logic.
- AC12: When `sdw-project check` runs while the constitution is enabled, the system shall report implemented specifications missing from the ledger, ledger entries without a specification file and stale areas, and shall exit `1` when any drift is found.
- AC13: The system shall provide the autoloaded `sdw-project` skill routed by `sdw-router` for constitution intents and shall record in `sdw-rules` the rule to update the constitution after delivering a specification when the constitution is enabled.
- AC14: If the constitution update fails during delivery, then the system shall record the failure in the delivery report and shall continue the delivery so a later `sdw-project check` reports the drift.
- AC15: The system shall write constitution files atomically using only the Node.js standard library.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

