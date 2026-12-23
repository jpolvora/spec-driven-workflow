# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00114-us-154-website-dedicated-page-rendering
- **Run ID:** run-1797160717780-00114-us-154-website-dedicated
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-13T11:18:38.619Z

## Complexity Analysis

- **Level:** standard
- **Acceptance Criteria Count:** 5
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00114-us-154-website-dedicated-page-rendering — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | `tests/sdw_site.test.cjs` |
| task-1-impl | 00114-us-154-website-dedicated-page-rendering — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `docs/index.html`<br>`scripts/build-site.cjs`<br>`.sdw/config.json`<br>`.sdw/specs/constitution.md`<br>`docs/constitution.html` |
| task-2-test | 00114-us-154-website-dedicated-page-rendering — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5 | `tests/sdw_site.test.cjs` |
| task-2-impl | 00114-us-154-website-dedicated-page-rendering — Workflows & Integration | task-2-test | AC4, AC5 | `docs/index.html`<br>`scripts/build-site.cjs`<br>`.sdw/config.json`<br>`.sdw/specs/constitution.md`<br>`docs/constitution.html` |

## Task Context Prompts

### Context Prompt: `task-1-test` — 00114-us-154-website-dedicated-page-rendering — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00114-us-154-website-dedicated-page-rendering". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall generate a dedicated constitution page from `.sdw/specs/constitution.md` and `.sdw/specs/constitution/area-*.md` sources during `node scripts/build-site.cjs`, with no hand-maintained copy of constitution content in `docs/`.
- AC2: The main page shall link to the constitution page, and the constitution page shall link back to the main page, using relative URLs.
- AC3: The system shall fail site tests when the constitution page is missing, the main-page link does not resolve, or rendered content differs from the constitution sources without regeneration.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Website: dedicated page rendering the current constitution, linked from the main page.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-1-impl` — 00114-us-154-website-dedicated-page-rendering — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00114-us-154-website-dedicated-page-rendering". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall generate a dedicated constitution page from `.sdw/specs/constitution.md` and `.sdw/specs/constitution/area-*.md` sources during `node scripts/build-site.cjs`, with no hand-maintained copy of constitution content in `docs/`.
- AC2: The main page shall link to the constitution page, and the constitution page shall link back to the main page, using relative URLs.
- AC3: The system shall fail site tests when the constitution page is missing, the main-page link does not resolve, or rendered content differs from the constitution sources without regeneration.

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Website: dedicated page rendering the current constitution, linked from the main page.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-2-test` — 00114-us-154-website-dedicated-page-rendering — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00114-us-154-website-dedicated-page-rendering". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: The rendered page shall preserve constitution structure (headings, area sections in order, tables, lists) for the Markdown subset present in the generated constitution files.
- AC5: The system shall add no new runtime npm dependencies and shall pass the full test suite (`npm test` on Node 22).

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Website: dedicated page rendering the current constitution, linked from the main page.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

### Context Prompt: `task-2-impl` — 00114-us-154-website-dedicated-page-rendering — Workflows & Integration

```markdown
You are implementing Task 2 for "00114-us-154-website-dedicated-page-rendering". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: The rendered page shall preserve constitution structure (headings, area sections in order, tables, lists) for the Markdown subset present in the generated constitution files.
- AC5: The system shall add no new runtime npm dependencies and shall pass the full test suite (`npm test` on Node 22).

Architectural Approach:
Establish deterministic architectural standards, test criteria, and automated verification boundaries for Website: dedicated page rendering the current constitution, linked from the main page.

Test Plan:
Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```

