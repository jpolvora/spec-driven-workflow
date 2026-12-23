# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00198-website-add-a-left-menu-with-topics-to-t
- **Run ID:** run-1797916306323-00198-website-add-a-left-menu-
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Fallback Reason:** no-worktrees
- **Generated At:** 2026-12-22T05:11:57.356Z

## Complexity Analysis

- **Level:** standard
- **Acceptance Criteria Count:** 6
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00198-website-add-a-left-menu-with-topics-to-t — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | `tests/sdw_site.test.cjs` |
| task-1-impl | 00198-website-add-a-left-menu-with-topics-to-t — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `docs/constitution.html`<br>`scripts/build-site.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs` |
| task-2-test | 00198-website-add-a-left-menu-with-topics-to-t — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5, AC6 | `tests/sdw_site.test.cjs` |
| task-2-impl | 00198-website-add-a-left-menu-with-topics-to-t — Workflows & Integration | task-2-test | AC4, AC5, AC6 | `docs/constitution.html`<br>`scripts/build-site.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs` |

## Exact Files Coverage

| Path | Assigning Tasks | Status | Waiver Reason |
|---|---|---|---|
| `scripts/build-site.cjs` | task-1-impl, task-2-impl | assigned | - |
| `docs/constitution.html` | task-1-impl, task-2-impl | assigned | - |
| `tests/sdw_site.test.cjs` | task-1-test, task-2-test | assigned | - |

## Task Context Prompts

### Context Prompt: `00198-task-1-test` — 00198-website-add-a-left-menu-with-topics-to-t — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00198-website-add-a-left-menu-with-topics-to-t". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When `node scripts/build-site.cjs` runs with constitution sources present, the system shall generate `docs/constitution.html` containing a left navigation menu listing constitution topics as in-page anchor links.
- AC2: The system shall assign a stable `id` attribute to each heading rendered from the constitution sources so that every topic link resolves to an existing element on the page.
- AC3: When a topic link is followed, the system shall target the heading whose `id` matches the link fragment, with no broken or duplicate anchors.

Architectural Approach:
Goal: Make the long constitution page (`docs/constitution.html`) navigable by adding a left-hand menu that lists its topics (sections and areas) as in-page anchor links, generated at build time from the same constitution sources.

Test Plan:
If constitution sources are absent, the system shall remove `docs/constitution.html` and shall not emit a partial page or menu.
```

### Context Prompt: `00198-task-1-impl` — 00198-website-add-a-left-menu-with-topics-to-t — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00198-website-add-a-left-menu-with-topics-to-t". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When `node scripts/build-site.cjs` runs with constitution sources present, the system shall generate `docs/constitution.html` containing a left navigation menu listing constitution topics as in-page anchor links.
- AC2: The system shall assign a stable `id` attribute to each heading rendered from the constitution sources so that every topic link resolves to an existing element on the page.
- AC3: When a topic link is followed, the system shall target the heading whose `id` matches the link fragment, with no broken or duplicate anchors.

Architectural Approach:
Goal: Make the long constitution page (`docs/constitution.html`) navigable by adding a left-hand menu that lists its topics (sections and areas) as in-page anchor links, generated at build time from the same constitution sources.

Test Plan:
If constitution sources are absent, the system shall remove `docs/constitution.html` and shall not emit a partial page or menu.
```

### Context Prompt: `00198-task-2-test` — 00198-website-add-a-left-menu-with-topics-to-t — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00198-website-add-a-left-menu-with-topics-to-t". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The system shall keep the existing back-to-main-page links and main-page constitution link working with relative URLs.
- AC5: The system shall add no new runtime npm dependencies and shall pass the full test suite (`npm test` on Node 22).
- AC6: The system shall keep the committed page byte-identical to a fresh render of the current sources, so the freshness and equality site tests pass.

Architectural Approach:
Goal: Make the long constitution page (`docs/constitution.html`) navigable by adding a left-hand menu that lists its topics (sections and areas) as in-page anchor links, generated at build time from the same constitution sources.

Test Plan:
If constitution sources are absent, the system shall remove `docs/constitution.html` and shall not emit a partial page or menu.
```

### Context Prompt: `00198-task-2-impl` — 00198-website-add-a-left-menu-with-topics-to-t — Workflows & Integration

```markdown
You are implementing Task 2 for "00198-website-add-a-left-menu-with-topics-to-t". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: The system shall keep the existing back-to-main-page links and main-page constitution link working with relative URLs.
- AC5: The system shall add no new runtime npm dependencies and shall pass the full test suite (`npm test` on Node 22).
- AC6: The system shall keep the committed page byte-identical to a fresh render of the current sources, so the freshness and equality site tests pass.

Architectural Approach:
Goal: Make the long constitution page (`docs/constitution.html`) navigable by adding a left-hand menu that lists its topics (sections and areas) as in-page anchor links, generated at build time from the same constitution sources.

Test Plan:
If constitution sources are absent, the system shall remove `docs/constitution.html` and shall not emit a partial page or menu.
```

