# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00092-sdw-static-site-github-pages
- **Run ID:** run-1797021864631-00092-sdw-static-site-github-p
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-11T20:44:24.676Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 15
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00092-sdw-static-site-github-pages — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3, AC4, AC5, AC6, AC7, AC8 | inferred |
| task-1-impl | 00092-sdw-static-site-github-pages — Core Logic & Foundation | task-1-test | AC1, AC2, AC3, AC4, AC5, AC6, AC7, AC8 | `docs/index.html`<br>`bin/build-site.js`<br>`docs/assets/css/style.css`<br>`.sdw/config.json`<br>`docs/assets/js/site.js`<br>`docs/llms.txt`<br>`scripts/build-site.cjs`<br>`.github/workflows/deploy-site.yml` |
| task-2-test | 00092-sdw-static-site-github-pages — Test Authoring (Workflows & Integration) | task-1-impl | AC9, AC10, AC11, AC12, AC13, AC14, AC15 | inferred |
| task-2-impl | 00092-sdw-static-site-github-pages — Workflows, Verification & PR Integration | task-2-test | AC9, AC10, AC11, AC12, AC13, AC14, AC15 | `docs/index.html`<br>`bin/build-site.js`<br>`docs/assets/css/style.css`<br>`.sdw/config.json`<br>`docs/assets/js/site.js`<br>`docs/llms.txt`<br>`scripts/build-site.cjs`<br>`.github/workflows/deploy-site.yml` |

## Task Context Prompts

### Context Prompt: `task-1-test` — 00092-sdw-static-site-github-pages — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 (Core Logic) of "00092-sdw-static-site-github-pages". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The system shall serve the SDW presentation site as static files from `docs/` at `https://jpolvora.github.io/spec-driven-workflow/` with no server-side runtime.
- AC2: When a commit lands on `master`, when a `v*.*.*` release tag is pushed, or when the workflow is dispatched manually, the system shall regenerate and deploy the site without a manual step.
- AC3: The system shall render a hero with a benefit-led headline, the conformance proof tag, Install and Explore calls to action, an install terminal with Project/Global scope tabs and a copy button, and a metrics strip carrying the headline stats (8-step pipeline, 15 skills, configurable conformance gate, zero runtime dependencies).
- AC4: The system shall render a features section of benefit-led cards whose claims trace to FEATURES.md and README.md and shall introduce no capability that neither document states.
- AC5: The system shall render the 8 `sdw-run` steps in order with the step names and gate outcomes stated in README.md section 2, with tabbed views for single run, batch, second-pass, and sandbox.
- AC6: The system shall provide dark and light themes switchable from the header toggle, defaulting to the stored preference or to `prefers-color-scheme` on first visit, and persisted across reloads.
- AC7: The system shall define typography through font tokens (Plus Jakarta Sans for text and display, JetBrains Mono for code, each with system fallbacks) and shall lay out responsively down to mobile widths without horizontal scrolling.
- AC8: The system shall generate skills catalog cards from `skills/*/SKILL.md` frontmatter showing name, description, invocation names, and group badge, so a skill change updates the catalog without a site edit.

Architectural Approach:
The reference site proves the pattern inside the same author's ecosystem: Pages with `build_type: workflow`, source `docs/`, a catalog regenerated on every deploy (`node bin/build-site.js`, never `--bump` in CI), a footer-version check against `package.json`, one deploy at a time (`concurrency: pages`, `cancel-in-progress: false`), and a design system in `docs/assets/css/style.css` built on CSS custom-property tokens with `[data-theme="light"]` overrides, a persisted theme toggle, Google Fonts typography tokens with system fallbacks, responsive breakpoints down to 480px, `prefers-reduced-motion` support, sticky header with scrollspy dot-nav, skill cards with search/filter, and a modal that shows each skill's full text. SDW adopts the mechanism and design discipline, replacing the content: 15 skills instead of 62, an 8-step pipeline instead of 10, and a default conformance gate of 8/10 instead of 9.

Test Plan:
Remove `description` from one `SKILL.md` frontmatter in a scratch copy: the generator exits non-zero naming the skill, and no Pages artifact is uploaded (AC11).
```

### Context Prompt: `task-1-impl` — 00092-sdw-static-site-github-pages — Core Logic & Foundation

```markdown
You are implementing Task 1 (Core Logic) for "00092-sdw-static-site-github-pages". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall serve the SDW presentation site as static files from `docs/` at `https://jpolvora.github.io/spec-driven-workflow/` with no server-side runtime.
- AC2: When a commit lands on `master`, when a `v*.*.*` release tag is pushed, or when the workflow is dispatched manually, the system shall regenerate and deploy the site without a manual step.
- AC3: The system shall render a hero with a benefit-led headline, the conformance proof tag, Install and Explore calls to action, an install terminal with Project/Global scope tabs and a copy button, and a metrics strip carrying the headline stats (8-step pipeline, 15 skills, configurable conformance gate, zero runtime dependencies).
- AC4: The system shall render a features section of benefit-led cards whose claims trace to FEATURES.md and README.md and shall introduce no capability that neither document states.
- AC5: The system shall render the 8 `sdw-run` steps in order with the step names and gate outcomes stated in README.md section 2, with tabbed views for single run, batch, second-pass, and sandbox.
- AC6: The system shall provide dark and light themes switchable from the header toggle, defaulting to the stored preference or to `prefers-color-scheme` on first visit, and persisted across reloads.
- AC7: The system shall define typography through font tokens (Plus Jakarta Sans for text and display, JetBrains Mono for code, each with system fallbacks) and shall lay out responsively down to mobile widths without horizontal scrolling.
- AC8: The system shall generate skills catalog cards from `skills/*/SKILL.md` frontmatter showing name, description, invocation names, and group badge, so a skill change updates the catalog without a site edit.

Architectural Approach:
The reference site proves the pattern inside the same author's ecosystem: Pages with `build_type: workflow`, source `docs/`, a catalog regenerated on every deploy (`node bin/build-site.js`, never `--bump` in CI), a footer-version check against `package.json`, one deploy at a time (`concurrency: pages`, `cancel-in-progress: false`), and a design system in `docs/assets/css/style.css` built on CSS custom-property tokens with `[data-theme="light"]` overrides, a persisted theme toggle, Google Fonts typography tokens with system fallbacks, responsive breakpoints down to 480px, `prefers-reduced-motion` support, sticky header with scrollspy dot-nav, skill cards with search/filter, and a modal that shows each skill's full text. SDW adopts the mechanism and design discipline, replacing the content: 15 skills instead of 62, an 8-step pipeline instead of 10, and a default conformance gate of 8/10 instead of 9.
```

### Context Prompt: `task-2-test` — 00092-sdw-static-site-github-pages — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 (Workflows & Integration) of "00092-sdw-static-site-github-pages". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC9: When a visitor activates a card's View-skill action, the system shall open an accessible dialog showing the full `SKILL.md` text embedded at build time, with Copy Raw, a View-on-GitHub link, and close on Escape or backdrop click.
- AC10: Where a visitor types in the catalog search or selects a group filter pill, the system shall filter the skill cards client-side by name, description, and group without reloading the page.
- AC11: If any skill folder lacks `SKILL.md`, lacks a required frontmatter field, or lacks a group assignment, then the site build shall exit non-zero naming the skill and the workflow shall not deploy.
- AC12: The system shall stamp the `package.json` version into the site footer on every build and the deploy workflow shall fail when the displayed version differs from `package.json`.
- AC13: The system shall include project-scope and global-scope `npx skills` install commands matching the Quickstart in README.md, each with a copy button.
- AC14: When the first deploy succeeds, the system shall set the repository homepage to the Pages URL.
- AC15: When the build script runs twice on unchanged inputs, the system shall produce byte-identical generated output.

Test Plan:
Remove `description` from one `SKILL.md` frontmatter in a scratch copy: the generator exits non-zero naming the skill, and no Pages artifact is uploaded (AC11).
```

### Context Prompt: `task-2-impl` — 00092-sdw-static-site-github-pages — Workflows, Verification & PR Integration

```markdown
You are implementing Task 2 (Workflows & Integration) for "00092-sdw-static-site-github-pages". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC9: When a visitor activates a card's View-skill action, the system shall open an accessible dialog showing the full `SKILL.md` text embedded at build time, with Copy Raw, a View-on-GitHub link, and close on Escape or backdrop click.
- AC10: Where a visitor types in the catalog search or selects a group filter pill, the system shall filter the skill cards client-side by name, description, and group without reloading the page.
- AC11: If any skill folder lacks `SKILL.md`, lacks a required frontmatter field, or lacks a group assignment, then the site build shall exit non-zero naming the skill and the workflow shall not deploy.
- AC12: The system shall stamp the `package.json` version into the site footer on every build and the deploy workflow shall fail when the displayed version differs from `package.json`.
- AC13: The system shall include project-scope and global-scope `npx skills` install commands matching the Quickstart in README.md, each with a copy button.
- AC14: When the first deploy succeeds, the system shall set the repository homepage to the Pages URL.
- AC15: When the build script runs twice on unchanged inputs, the system shall produce byte-identical generated output.

Test Plan:
Remove `description` from one `SKILL.md` frontmatter in a scratch copy: the generator exits non-zero naming the skill, and no Pages artifact is uploaded (AC11).
```

