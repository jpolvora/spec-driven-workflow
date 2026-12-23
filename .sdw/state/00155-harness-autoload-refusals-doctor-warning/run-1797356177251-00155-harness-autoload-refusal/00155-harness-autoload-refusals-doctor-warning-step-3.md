# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00155-harness-autoload-refusals-doctor-warning
- **Run ID:** run-1797356177251-00155-harness-autoload-refusal
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-15T17:36:18.215Z

## Complexity Analysis

- **Level:** standard
- **Acceptance Criteria Count:** 6
- **Detected Touchpoints:** cli, state, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00155-harness-autoload-refusals-doctor-warning — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | `tests/sdw_config.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-1-impl | 00155-harness-autoload-refusals-doctor-warning — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `scripts/build-site.cjs`<br>`skills/sdw-config/scripts/sdw_config.cjs`<br>`skills/sdw-router/references/consumer_agents_setup.md`<br>`docs/index.html`<br>`skills/sdw-config/SKILL.md`<br>`skills/sdw-rules/scripts/sdw_rules.cjs`<br>`templates/autoload-block.md`<br>`skills/sdw-doctor/references/checks.md`<br>`sdw-router/references/consumer_agents_setup.md`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00155-harness-autoload-refusals-doctor-warning.md`<br>`skills/sdw-config/templates/autoload-block.md`<br>`.sdw/directory-structure.md`<br>`.cursor/rules/x.mdc`<br>`FEATURES.md`<br>`GLOSSARY.md` |
| task-2-test | 00155-harness-autoload-refusals-doctor-warning — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5, AC6 | `tests/sdw_config.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-2-impl | 00155-harness-autoload-refusals-doctor-warning — Workflows & Integration | task-2-test | AC4, AC5, AC6 | `scripts/build-site.cjs`<br>`skills/sdw-config/scripts/sdw_config.cjs`<br>`skills/sdw-router/references/consumer_agents_setup.md`<br>`docs/index.html`<br>`skills/sdw-config/SKILL.md`<br>`skills/sdw-rules/scripts/sdw_rules.cjs`<br>`templates/autoload-block.md`<br>`skills/sdw-doctor/references/checks.md`<br>`sdw-router/references/consumer_agents_setup.md`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00155-harness-autoload-refusals-doctor-warning.md`<br>`skills/sdw-config/templates/autoload-block.md`<br>`.sdw/directory-structure.md`<br>`.cursor/rules/x.mdc`<br>`FEATURES.md`<br>`GLOSSARY.md` |

## Task Context Prompts

### Context Prompt: `00155-task-1-test` — 00155-harness-autoload-refusals-doctor-warning — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00155-harness-autoload-refusals-doctor-warning". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: If `autoload-apply` targets a file with a semantic reference but no marker or a path escaping the project root, then the system shall refuse with a non-zero exit naming the reason and shall write nothing.
- AC2: When `sdw-config check` runs in a consumer project with no router reference in any candidate file, the system shall warn `autoload-not-configured` with the optional remediation and shall keep its exit code and all other findings unchanged.
- AC3: The canonical snippet text shall exist in exactly one place under `skills/sdw-config/`, `consumer_agents_setup.md` shall link to it instead of carrying a second copy, and the routing-protocol summary duplicated there shall be removed or reduced to a link to the router.

Architectural Approach:
Goal: Complete the consumer-facing safety, visibility, and documentation half of the optional harness autoload flow from parent spec 00145 (source issue 215), split 00145-b: make `autoload-apply` refusal paths explicit, surface the missing autoload hint in `sdw-config check`, keep the canonical snippet in one place, document the optional step in the install surfaces, and define the new vocabulary.

Test Plan:
Semantic-only target on `autoload-apply`: expect non-zero exit naming the reason and the target file unchanged (content and mtime snapshot).
```

### Context Prompt: `00155-task-1-impl` — 00155-harness-autoload-refusals-doctor-warning — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00155-harness-autoload-refusals-doctor-warning". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: If `autoload-apply` targets a file with a semantic reference but no marker or a path escaping the project root, then the system shall refuse with a non-zero exit naming the reason and shall write nothing.
- AC2: When `sdw-config check` runs in a consumer project with no router reference in any candidate file, the system shall warn `autoload-not-configured` with the optional remediation and shall keep its exit code and all other findings unchanged.
- AC3: The canonical snippet text shall exist in exactly one place under `skills/sdw-config/`, `consumer_agents_setup.md` shall link to it instead of carrying a second copy, and the routing-protocol summary duplicated there shall be removed or reduced to a link to the router.

Architectural Approach:
Goal: Complete the consumer-facing safety, visibility, and documentation half of the optional harness autoload flow from parent spec 00145 (source issue 215), split 00145-b: make `autoload-apply` refusal paths explicit, surface the missing autoload hint in `sdw-config check`, keep the canonical snippet in one place, document the optional step in the install surfaces, and define the new vocabulary.

Test Plan:
Semantic-only target on `autoload-apply`: expect non-zero exit naming the reason and the target file unchanged (content and mtime snapshot).
```

### Context Prompt: `00155-task-2-test` — 00155-harness-autoload-refusals-doctor-warning — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00155-harness-autoload-refusals-doctor-warning". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The implementation shall update install documentation so the optional autoload step appears after `sdw-config init` and before `sdw-doctor check` in README Quickstart and section 5 `sdw-config` usage, the website install section, and the `FEATURES.md` `sdw-config` entry, and each mention shall state that skipping is supported.
- AC5: The system shall add the terms "harness instruction file" and "autoload block" to `GLOSSARY.md` and shall keep `sdw-config` Tier 1 within its 120-line budget and zero runtime dependencies (Node 22 standard library only).
- AC6: If skill descriptions change, then the system shall regenerate the website skills-data island with `node scripts/build-site.cjs` (never hand-edit it) and shall run `tests/sdw_site.test.cjs` and `tests/sdw_site_interactions.test.cjs` before delivery.

Architectural Approach:
Goal: Complete the consumer-facing safety, visibility, and documentation half of the optional harness autoload flow from parent spec 00145 (source issue 215), split 00145-b: make `autoload-apply` refusal paths explicit, surface the missing autoload hint in `sdw-config check`, keep the canonical snippet in one place, document the optional step in the install surfaces, and define the new vocabulary.

Test Plan:
Semantic-only target on `autoload-apply`: expect non-zero exit naming the reason and the target file unchanged (content and mtime snapshot).
```

### Context Prompt: `00155-task-2-impl` — 00155-harness-autoload-refusals-doctor-warning — Workflows & Integration

```markdown
You are implementing Task 2 for "00155-harness-autoload-refusals-doctor-warning". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: The implementation shall update install documentation so the optional autoload step appears after `sdw-config init` and before `sdw-doctor check` in README Quickstart and section 5 `sdw-config` usage, the website install section, and the `FEATURES.md` `sdw-config` entry, and each mention shall state that skipping is supported.
- AC5: The system shall add the terms "harness instruction file" and "autoload block" to `GLOSSARY.md` and shall keep `sdw-config` Tier 1 within its 120-line budget and zero runtime dependencies (Node 22 standard library only).
- AC6: If skill descriptions change, then the system shall regenerate the website skills-data island with `node scripts/build-site.cjs` (never hand-edit it) and shall run `tests/sdw_site.test.cjs` and `tests/sdw_site_interactions.test.cjs` before delivery.

Architectural Approach:
Goal: Complete the consumer-facing safety, visibility, and documentation half of the optional harness autoload flow from parent spec 00145 (source issue 215), split 00145-b: make `autoload-apply` refusal paths explicit, surface the missing autoload hint in `sdw-config check`, keep the canonical snippet in one place, document the optional step in the install surfaces, and define the new vocabulary.

Test Plan:
Semantic-only target on `autoload-apply`: expect non-zero exit naming the reason and the target file unchanged (content and mtime snapshot).
```

