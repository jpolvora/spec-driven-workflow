# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00114-us-154-website-dedicated-page-rendering
- **Run ID:** run-1797160717780-00114-us-154-website-dedicated
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-13T11:18:38.604Z

## Harness Reload

- **Previous Slug:** 00112-us-151-after-promoting-a-sandboxed-run
- **Changed Files:**
  - `skills/sdw-run/SKILL.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-run/scripts/sandbox.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
- **At Head:** 220ae8e5234bfc96ad3b16c886931dd754c6405f

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| concurrency_and_ordering | How should task execution ordering be scheduled? | (Recommended) Execute sequentially by default, parallelizing only independent DAG tasks | Recommended default |
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 2
- **Gaps Resolved:** 2

## Technical Blueprint

- **Architectural Approach:** Establish deterministic architectural standards, test criteria, and automated verification boundaries for Website: dedicated page rendering the current constitution, linked from the main page.
- **Test Plan:** Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- **Target Files:**
  - `docs/index.html`
  - `scripts/build-site.cjs`
  - `tests/sdw_site.test.cjs`
  - `.sdw/config.json`
  - `.sdw/specs/constitution.md`
  - `docs/constitution.html`

## Refined Spec Snapshot

```markdown
---
id: "154"
slug: 00114-us-154-website-dedicated-page-rendering
title: "Website: dedicated page rendering the current constitution, linked from the main page"
source: github
sourceIssue: 154
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/154
type: feature
status: ready-to-implement
specDate: 2026-12-13
---
# Specification — Website: dedicated page rendering the current constitution, linked from the main page

## Description

## Summary

Add a full dedicated page to the project website that renders the current product constitution, and link it from the main page. The page must stay current: it is generated at site build time from the constitution source files, never hand-copied.

## Background

- The website is the static site under `docs/` (`docs/index.html`, generated/refreshed by `node scripts/build-site.cjs`, which also embeds the skills-data island). Site freshness is guarded by tests (`tests/sdw_site.test.cjs` and related site tests).
- The constitution (`constitution.enabled: true` in `.sdw/config.json`) lives at `.sdw/specs/constitution.md` with per-area files under `.sdw/specs/constitution/area-*.md`, maintained by the `sdw-project` constitution hook on delivery. Today it is only readable in-repo as Markdown; the website gives it no surface, even though it is the project's current-state rollup a visitor would want.

## Expected behavior

- A dedicated page (e.g. `docs/constitution.html`) renders the current constitution: the main `constitution.md` document plus its area files, in area order, with the same headings/tables/lists a Markdown reader sees.
- `node scripts/build-site.cjs` ( extended as needed) generates that page from the constitution sources at build time, with zero new runtime npm dependencies (build-time Markdown-to-HTML for the subset the constitution uses: headings, paragraphs, lists, tables, code spans/blocks, links, emphasis).
- The main page (`docs/index.html`) contains a visible link to the constitution page (navigation and/or footer), and the constitution page links back to the main page.
- Paths stay portable/relative: the page works from any static host subpath, including project-relative consumer deployments.
- If constitution files are absent, the build degrades gracefully (page omitted or clearly marked unavailable) rather than failing the whole site build unexpectedly; pin chosen behavior in the spec.

## Acceptance criteria (draft for the imported spec)

- Criterion 1: The system shall generate a dedicated constitution page from `.sdw/specs/constitution.md` and `.sdw/specs/constitution/area-*.md` sources during `node scripts/build-site.cjs`, with no hand-maintained copy of constitution content in `docs/`.
- Criterion 2: The main page shall link to the constitution page, and the constitution page shall link back to the main page, using relative URLs.
- Criterion 3: Site tests shall assert the page exists, the main-page link resolves, and rendered content matches the constitution sources (freshness check in the same spirit as the skills-data island test), failing when sources change without regeneration.
- Criterion 4: The rendered page shall preserve constitution structure (headings, area sections in order, tables, lists) for the Markdown subset present in the generated constitution files.
- Criterion 5: No new runtime npm dependencies shall be added; full suite (`npm test` on Node 22) passes.

## Out of scope

- Editing constitution content or the `sdw-project` update/fold logic.
- Client-side Markdown rendering in the browser.
- Restyling the existing main page beyond adding the constitution link.

## Notes

- Import later as its own spec; implementation surface is `scripts/build-site.cjs`, a small build-time Markdown renderer (or reuse of an existing in-repo renderer if one fits), `docs/index.html` link placement, generated `docs/constitution.html`, and site tests.
- Coordinate with the host website-sync rule (AGENTS.md section 7): constitution changes on delivery should keep the page current via the same regeneration step.


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for Website: dedicated page rendering the current constitution, linked from the main page.

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall generate a dedicated constitution page from `.sdw/specs/constitution.md` and `.sdw/specs/constitution/area-*.md` sources during `node scripts/build-site.cjs`, with no hand-maintained copy of constitution content in `docs/`.
- AC2: The main page shall link to the constitution page, and the constitution page shall link back to the main page, using relative URLs.
- AC3: The system shall fail site tests when the constitution page is missing, the main-page link does not resolve, or rendered content differs from the constitution sources without regeneration.
- AC4: The rendered page shall preserve constitution structure (headings, area sections in order, tables, lists) for the Markdown subset present in the generated constitution files.
- AC5: The system shall add no new runtime npm dependencies and shall pass the full test suite (`npm test` on Node 22).

## Notes

- Imported from github as item #154.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00114-us-154-website-dedicated-page-rendering |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |

| concurrency_and_ordering | Execute sequentially by default, parallelizing only independent DAG tasks | Grilling decision confirmed | y |


| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Deterministic command execution logs and structured console progress reports.
- Non-zero exit codes returned upon validation or verification failures.

### Negative & Failing Test Scenarios

- Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```
