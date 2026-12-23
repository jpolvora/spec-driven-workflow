# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00207-us-333-enhance-docs-sticky-constitution
- **Run ID:** run-1797999088820-00207-us-333-enhance-docs-stic
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Fallback Reason:** no-worktrees
- **Generated At:** 2026-12-23T04:11:46.859Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 8
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00207-us-333-enhance-docs-sticky-constitution — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | `tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-1-impl | 00207-us-333-enhance-docs-sticky-constitution — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `docs/constitution.html`<br>`scripts/build-site.cjs` |
| task-2-test | 00207-us-333-enhance-docs-sticky-constitution — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5, AC6 | `tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-2-impl | 00207-us-333-enhance-docs-sticky-constitution — Workflows & Integration | task-2-test | AC4, AC5, AC6 | `docs/assets/css/style.css` |
| task-3-test | 00207-us-333-enhance-docs-sticky-constitution — Test Authoring (Task 3) | task-2-impl | AC7, AC8 | `tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-3-impl | 00207-us-333-enhance-docs-sticky-constitution — Task 3 | task-3-test | AC7, AC8 | `docs/index.html` |
| task-4-impl | 00207-us-333-enhance-docs-sticky-constitution — Ordered Step 7 | task-3-impl | all | `docs/constitution.html`<br>`docs/index.html` |

## Exact Files Coverage

| Path | Assigning Tasks | Status | Waiver Reason |
|---|---|---|---|
| `scripts/build-site.cjs` | task-1-impl | assigned | - |
| `docs/constitution.html` | task-1-impl, task-4-impl | assigned | - |
| `tests/sdw_site.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `tests/sdw_site_interactions.test.cjs` | task-1-test, task-2-test, task-3-test | assigned | - |
| `docs/assets/css/style.css` | task-2-impl | assigned | - |

## Ordered-step Coverage

| Step | Covering Task | Reason |
|---|---|---|
| 1 | task-1-impl | - |
| 2 | task-1-impl | - |
| 3 | task-1-impl | - |
| 4 | task-2-impl | - |
| 5 | task-1-impl | - |
| 6 | task-1-test | - |
| 7 | task-4-impl | - |

## Task Context Prompts

### Context Prompt: `00207-task-1-test` — 00207-us-333-enhance-docs-sticky-constitution — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00207-us-333-enhance-docs-sticky-constitution". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: While scrolling the desktop constitution page, the system shall keep `.constitution-sidebar` pinned in view with its topic links reachable at any scroll position despite `overflow-x` rules on `html` and `body`.
- AC2: When the topic menu is taller than the viewport, the system shall constrain it to the viewport height and enable internal scrolling so all topic links remain reachable while pinned.
- AC3: The system shall provide a keyboard-focusable floating rounded control (a `<button>` or an `<a>` targeting `#top`) with an upward arrow and an accessible label such as "Back to top", fixed at the bottom-right corner without covering the sidebar or main content on desktop or mobile.

Architectural Approach:
Goal: Make the generated constitution page (`docs/constitution.html`) easier to navigate by keeping its left topic menu pinned while scrolling and adding a floating rounded "go to top" button in the bottom-right corner.

Test Plan:
If an ancestor `html` or `body` overflow rule still creates a scroll container, then the sidebar must not be treated as pinned merely because `position: sticky` is present; the sticky-safe fix and its test must fail on the pre-change setup.
```

### Context Prompt: `00207-task-1-impl` — 00207-us-333-enhance-docs-sticky-constitution — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00207-us-333-enhance-docs-sticky-constitution". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: While scrolling the desktop constitution page, the system shall keep `.constitution-sidebar` pinned in view with its topic links reachable at any scroll position despite `overflow-x` rules on `html` and `body`.
- AC2: When the topic menu is taller than the viewport, the system shall constrain it to the viewport height and enable internal scrolling so all topic links remain reachable while pinned.
- AC3: The system shall provide a keyboard-focusable floating rounded control (a `<button>` or an `<a>` targeting `#top`) with an upward arrow and an accessible label such as "Back to top", fixed at the bottom-right corner without covering the sidebar or main content on desktop or mobile.

Architectural Approach:
Goal: Make the generated constitution page (`docs/constitution.html`) easier to navigate by keeping its left topic menu pinned while scrolling and adding a floating rounded "go to top" button in the bottom-right corner.

Test Plan:
If an ancestor `html` or `body` overflow rule still creates a scroll container, then the sidebar must not be treated as pinned merely because `position: sticky` is present; the sticky-safe fix and its test must fail on the pre-change setup.
```

### Context Prompt: `00207-task-2-test` — 00207-us-333-enhance-docs-sticky-constitution — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00207-us-333-enhance-docs-sticky-constitution". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: When the go-to-top control is activated, the system shall return the page to the top, and where smooth scrolling is used the system shall honor `prefers-reduced-motion`.
- AC5: Where a scroll-threshold behavior is chosen, the system shall hide the go-to-top control at the top of the page and show it after the user scrolls down; otherwise the system shall keep the control always visible with that choice documented.
- AC6: The system shall keep existing left-menu anchor resolution, the back-to-main-page link, and byte-for-byte freshness checks from specs 00114 and 00198 passing.

Architectural Approach:
Goal: Make the generated constitution page (`docs/constitution.html`) easier to navigate by keeping its left topic menu pinned while scrolling and adding a floating rounded "go to top" button in the bottom-right corner.

Test Plan:
If an ancestor `html` or `body` overflow rule still creates a scroll container, then the sidebar must not be treated as pinned merely because `position: sticky` is present; the sticky-safe fix and its test must fail on the pre-change setup.
```

### Context Prompt: `00207-task-2-impl` — 00207-us-333-enhance-docs-sticky-constitution — Workflows & Integration

```markdown
You are implementing Task 2 for "00207-us-333-enhance-docs-sticky-constitution". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: When the go-to-top control is activated, the system shall return the page to the top, and where smooth scrolling is used the system shall honor `prefers-reduced-motion`.
- AC5: Where a scroll-threshold behavior is chosen, the system shall hide the go-to-top control at the top of the page and show it after the user scrolls down; otherwise the system shall keep the control always visible with that choice documented.
- AC6: The system shall keep existing left-menu anchor resolution, the back-to-main-page link, and byte-for-byte freshness checks from specs 00114 and 00198 passing.

Architectural Approach:
Goal: Make the generated constitution page (`docs/constitution.html`) easier to navigate by keeping its left topic menu pinned while scrolling and adding a floating rounded "go to top" button in the bottom-right corner.

Test Plan:
If an ancestor `html` or `body` overflow rule still creates a scroll container, then the sidebar must not be treated as pinned merely because `position: sticky` is present; the sticky-safe fix and its test must fail on the pre-change setup.
```

### Context Prompt: `00207-task-3-test` — 00207-us-333-enhance-docs-sticky-constitution — Test Authoring (Task 3)

```markdown
You are authoring tests for Task 3 of "00207-us-333-enhance-docs-sticky-constitution". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC7: When `node scripts/build-site.cjs` runs, the system shall regenerate `docs/constitution.html` from constitution sources without hand edits and shall add no new runtime npm dependencies.
- AC8: The system shall include tests in `tests/sdw_site.test.cjs` or `tests/sdw_site_interactions.test.cjs` covering the sticky menu constraints and the go-to-top control's presence, positioning, label, and top-navigation behavior.

Architectural Approach:
Goal: Make the generated constitution page (`docs/constitution.html`) easier to navigate by keeping its left topic menu pinned while scrolling and adding a floating rounded "go to top" button in the bottom-right corner.

Test Plan:
If an ancestor `html` or `body` overflow rule still creates a scroll container, then the sidebar must not be treated as pinned merely because `position: sticky` is present; the sticky-safe fix and its test must fail on the pre-change setup.
```

### Context Prompt: `00207-task-3-impl` — 00207-us-333-enhance-docs-sticky-constitution — Task 3

```markdown
You are implementing Task 3 for "00207-us-333-enhance-docs-sticky-constitution". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC7: When `node scripts/build-site.cjs` runs, the system shall regenerate `docs/constitution.html` from constitution sources without hand edits and shall add no new runtime npm dependencies.
- AC8: The system shall include tests in `tests/sdw_site.test.cjs` or `tests/sdw_site_interactions.test.cjs` covering the sticky menu constraints and the go-to-top control's presence, positioning, label, and top-navigation behavior.

Architectural Approach:
Goal: Make the generated constitution page (`docs/constitution.html`) easier to navigate by keeping its left topic menu pinned while scrolling and adding a floating rounded "go to top" button in the bottom-right corner.

Test Plan:
If an ancestor `html` or `body` overflow rule still creates a scroll container, then the sidebar must not be treated as pinned merely because `position: sticky` is present; the sticky-safe fix and its test must fail on the pre-change setup.
```

### Context Prompt: `00207-task-4-impl` — 00207-us-333-enhance-docs-sticky-constitution — Ordered Step 7

```markdown
You are implementing ordered step 7 for "00207-us-333-enhance-docs-sticky-constitution". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 7): **Regenerate and verify.** Run `node scripts/build-site.cjs` to refresh `docs/constitution.html`, then run the site tests, full suite, and authoring validation. Do not bypass or hand-edit generated output; do not add runtime npm dependencies. Done when: `node scripts/build-site.cjs` exits 0, `npm test` exits 0, and `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00207-us-333-enhance-docs-sticky-constitution.md` reports PASS. Exact files and symbols: `scripts/build-site.cjs` (`writeConstitutionPage()`, `markdownToHtml()`, `slugifyHeading()`, `main()`, the inline `<style>` block, and the `<aside class="constitution-sidebar">` template); `docs/assets/css/style.css` (`html` and `body` `overflow-x: hidden`, `html { scroll-behavior: smooth; }`, and `@media (prefers-reduced-motion: reduce)`); generated `docs/constitution.html`; `tests/sdw_site.test.cjs` (00114 and 00198 assertions plus the horizontal-overflow check); `tests/sdw_site_interactions.test.cjs` (site guardrails).

Architectural Approach:
Goal: Make the generated constitution page (`docs/constitution.html`) easier to navigate by keeping its left topic menu pinned while scrolling and adding a floating rounded "go to top" button in the bottom-right corner.

Test Plan:
If an ancestor `html` or `body` overflow rule still creates a scroll container, then the sidebar must not be treated as pinned merely because `position: sticky` is present; the sticky-safe fix and its test must fail on the pre-change setup.
```

