# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00147-v01-us-222-feat-check-analyze-and-adapt-pro
- **Run ID:** run-1797329910027-00147-v01-us-222-feat-check-an
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-15T10:18:31.149Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 13
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00147-v01-us-222-feat-check-analyze-and-adapt-pro — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3, AC4 | `tests/sdw_node_version_check.test.cjs`<br>`tests/sdw_retro.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-1-impl | 00147-v01-us-222-feat-check-analyze-and-adapt-pro — Core Logic & Foundation | task-1-test | AC1, AC2, AC3, AC4 | `skills/sdw-retro/scripts/retro.cjs`<br>`docs/index.html`<br>`skills/sdw-run/scripts/node_version_check.cjs` |
| task-2-test | 00147-v01-us-222-feat-check-analyze-and-adapt-pro — Test Authoring (Workflows & Integration) | task-1-impl | AC5, AC6, AC7 | `tests/sdw_node_version_check.test.cjs`<br>`tests/sdw_retro.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-2-impl | 00147-v01-us-222-feat-check-analyze-and-adapt-pro — Workflows & Integration | task-2-test | AC5, AC6, AC7 | `references/product_guarantees.md`<br>`.github/workflows/ci.yml`<br>`skills/sdw-rules/references/product_guarantees.md` |
| task-3-test | 00147-v01-us-222-feat-check-analyze-and-adapt-pro — Test Authoring (Task 3) | task-2-impl | AC8, AC9, AC10 | `tests/sdw_node_version_check.test.cjs`<br>`tests/sdw_retro.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-3-impl | 00147-v01-us-222-feat-check-analyze-and-adapt-pro — Task 3 | task-3-test | AC8, AC9, AC10 | `scripts/build-site.cjs`<br>`skills/sdw-rules/scripts/sdw_rules.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs` |
| task-4-test | 00147-v01-us-222-feat-check-analyze-and-adapt-pro — Test Authoring (Task 4) | task-3-impl | AC11, AC12, AC13 | `tests/sdw_node_version_check.test.cjs`<br>`tests/sdw_retro.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-4-impl | 00147-v01-us-222-feat-check-analyze-and-adapt-pro — Task 4 | task-4-test | AC11, AC12, AC13 | `.sdw/specs/00147-v01-us-222-feat-check-analyze-and-adapt-pro.md`<br>`skills/sdw-memory/scripts/sdw_memory.cjs` |

## Task Context Prompts

### Context Prompt: `00147-task-1-test` — 00147-v01-us-222-feat-check-analyze-and-adapt-pro — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00147-v01-us-222-feat-check-analyze-and-adapt-pro". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When compatibility analysis begins, the system shall inventory version-sensitive surfaces across `node:test`, `node:zlib` zstd, `child_process`, `fs`, URL and URLPattern, global `fetch`, `crypto`, test-runner globbing, `process.version`, and CI or config Node pins.
- AC2: When the compatibility matrix is reproduced, the system shall record per-version pass or fail with the exact failing tests for `npm test` and the `sdw-run`, `sdw-batch`, and `sdw-ship-pr` gate entry points under Node 22.x, 24.x, and 26.x.
- AC3: When a version-specific failure appears, the system shall classify each failure as a product incompatibility, a test assuming old-runtime behaviour, or an environment artefact.
- AC4: The system shall pass the full test suite under Node 22.x, 24.x, and 26.x, with per-version evidence recorded in the delivery PR.

Architectural Approach:
Goal: Make this project officially run on Node 22.20 and later, including Node 24 and Node 26, with no upper bound, instead of the current pinned range `>=22.20.0 <23`. The work proves compatibility first, widens the declared range second, and brings every restated claim into agreement third. The 22.20 floor stays.

Test Plan:
Injected Node 20.x and below-floor 22.x versions: expect the fail-fast check to reject with the single actionable error line naming the declared range.
```

### Context Prompt: `00147-task-1-impl` — 00147-v01-us-222-feat-check-analyze-and-adapt-pro — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00147-v01-us-222-feat-check-analyze-and-adapt-pro". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When compatibility analysis begins, the system shall inventory version-sensitive surfaces across `node:test`, `node:zlib` zstd, `child_process`, `fs`, URL and URLPattern, global `fetch`, `crypto`, test-runner globbing, `process.version`, and CI or config Node pins.
- AC2: When the compatibility matrix is reproduced, the system shall record per-version pass or fail with the exact failing tests for `npm test` and the `sdw-run`, `sdw-batch`, and `sdw-ship-pr` gate entry points under Node 22.x, 24.x, and 26.x.
- AC3: When a version-specific failure appears, the system shall classify each failure as a product incompatibility, a test assuming old-runtime behaviour, or an environment artefact.
- AC4: The system shall pass the full test suite under Node 22.x, 24.x, and 26.x, with per-version evidence recorded in the delivery PR.

Architectural Approach:
Goal: Make this project officially run on Node 22.20 and later, including Node 24 and Node 26, with no upper bound, instead of the current pinned range `>=22.20.0 <23`. The work proves compatibility first, widens the declared range second, and brings every restated claim into agreement third. The 22.20 floor stays.

Test Plan:
Injected Node 20.x and below-floor 22.x versions: expect the fail-fast check to reject with the single actionable error line naming the declared range.
```

### Context Prompt: `00147-task-2-test` — 00147-v01-us-222-feat-check-analyze-and-adapt-pro — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00147-v01-us-222-feat-check-analyze-and-adapt-pro". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC5: The system shall declare `engines.node` as `>=22.20.0` in `package.json`, keeping 22.20 as the floor with no upper bound.
- AC6: When the spec 00138 version check is exercised with injected versions, the system shall accept Node 22.20 and later, Node 24.x, and Node 26.x.
- AC7: If an injected version is below 22.20, then the system shall reject it, covering 20.x and below-floor 22.x without host dependence.

Architectural Approach:
Goal: Make this project officially run on Node 22.20 and later, including Node 24 and Node 26, with no upper bound, instead of the current pinned range `>=22.20.0 <23`. The work proves compatibility first, widens the declared range second, and brings every restated claim into agreement third. The 22.20 floor stays.

Test Plan:
Injected Node 20.x and below-floor 22.x versions: expect the fail-fast check to reject with the single actionable error line naming the declared range.
```

### Context Prompt: `00147-task-2-impl` — 00147-v01-us-222-feat-check-analyze-and-adapt-pro — Workflows & Integration

```markdown
You are implementing Task 2 for "00147-v01-us-222-feat-check-analyze-and-adapt-pro". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC5: The system shall declare `engines.node` as `>=22.20.0` in `package.json`, keeping 22.20 as the floor with no upper bound.
- AC6: When the spec 00138 version check is exercised with injected versions, the system shall accept Node 22.20 and later, Node 24.x, and Node 26.x.
- AC7: If an injected version is below 22.20, then the system shall reject it, covering 20.x and below-floor 22.x without host dependence.

Architectural Approach:
Goal: Make this project officially run on Node 22.20 and later, including Node 24 and Node 26, with no upper bound, instead of the current pinned range `>=22.20.0 <23`. The work proves compatibility first, widens the declared range second, and brings every restated claim into agreement third. The 22.20 floor stays.

Test Plan:
Injected Node 20.x and below-floor 22.x versions: expect the fail-fast check to reject with the single actionable error line naming the declared range.
```

### Context Prompt: `00147-task-3-test` — 00147-v01-us-222-feat-check-analyze-and-adapt-pro — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00147-v01-us-222-feat-check-analyze-and-adapt-pro". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC8: If the retro zstd multi-frame decoding fails under Node 26, then the system shall fix it or record an explicit classification with a tracked follow-up, and shall not silently skip it.
- AC9: When the widened range is delivered, the system shall leave no doc, CI, or config claim stating Node 22 only or `<23` where the widened range applies.
- AC10: While `.nvmrc` remains the recommended developer default, the system shall retain `22` there unless analysis evidence names another default, and dispatch prompts shall name a supported Node with the pinned `.nvmrc` as the recommended default.

Architectural Approach:
Goal: Make this project officially run on Node 22.20 and later, including Node 24 and Node 26, with no upper bound, instead of the current pinned range `>=22.20.0 <23`. The work proves compatibility first, widens the declared range second, and brings every restated claim into agreement third. The 22.20 floor stays.

Test Plan:
Injected Node 20.x and below-floor 22.x versions: expect the fail-fast check to reject with the single actionable error line naming the declared range.
```

### Context Prompt: `00147-task-3-impl` — 00147-v01-us-222-feat-check-analyze-and-adapt-pro — Task 3

```markdown
You are implementing Task 3 for "00147-v01-us-222-feat-check-analyze-and-adapt-pro". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC8: If the retro zstd multi-frame decoding fails under Node 26, then the system shall fix it or record an explicit classification with a tracked follow-up, and shall not silently skip it.
- AC9: When the widened range is delivered, the system shall leave no doc, CI, or config claim stating Node 22 only or `<23` where the widened range applies.
- AC10: While `.nvmrc` remains the recommended developer default, the system shall retain `22` there unless analysis evidence names another default, and dispatch prompts shall name a supported Node with the pinned `.nvmrc` as the recommended default.

Architectural Approach:
Goal: Make this project officially run on Node 22.20 and later, including Node 24 and Node 26, with no upper bound, instead of the current pinned range `>=22.20.0 <23`. The work proves compatibility first, widens the declared range second, and brings every restated claim into agreement third. The 22.20 floor stays.

Test Plan:
Injected Node 20.x and below-floor 22.x versions: expect the fail-fast check to reject with the single actionable error line naming the declared range.
```

### Context Prompt: `00147-task-4-test` — 00147-v01-us-222-feat-check-analyze-and-adapt-pro — Test Authoring (Task 4)

```markdown
You are authoring tests for Task 4 of "00147-v01-us-222-feat-check-analyze-and-adapt-pro". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC11: When CI runs, the system shall execute the test suite on Node 22, 24, and 26 through a matrix or equivalent legs.
- AC12: When the test pretest gate or an `sdw-run` verification gate starts, the system shall read the declared range from `package.json` `engines.node` as the single source.
- AC13: The system shall preserve zero runtime dependencies, `.cjs` scripts using the Node standard library only, and deterministic CLI anchors.

Architectural Approach:
Goal: Make this project officially run on Node 22.20 and later, including Node 24 and Node 26, with no upper bound, instead of the current pinned range `>=22.20.0 <23`. The work proves compatibility first, widens the declared range second, and brings every restated claim into agreement third. The 22.20 floor stays.

Test Plan:
Injected Node 20.x and below-floor 22.x versions: expect the fail-fast check to reject with the single actionable error line naming the declared range.
```

### Context Prompt: `00147-task-4-impl` — 00147-v01-us-222-feat-check-analyze-and-adapt-pro — Task 4

```markdown
You are implementing Task 4 for "00147-v01-us-222-feat-check-analyze-and-adapt-pro". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC11: When CI runs, the system shall execute the test suite on Node 22, 24, and 26 through a matrix or equivalent legs.
- AC12: When the test pretest gate or an `sdw-run` verification gate starts, the system shall read the declared range from `package.json` `engines.node` as the single source.
- AC13: The system shall preserve zero runtime dependencies, `.cjs` scripts using the Node standard library only, and deterministic CLI anchors.

Architectural Approach:
Goal: Make this project officially run on Node 22.20 and later, including Node 24 and Node 26, with no upper bound, instead of the current pinned range `>=22.20.0 <23`. The work proves compatibility first, widens the declared range second, and brings every restated claim into agreement third. The 22.20 floor stays.

Test Plan:
Injected Node 20.x and below-floor 22.x versions: expect the fail-fast check to reject with the single actionable error line naming the declared range.
```

