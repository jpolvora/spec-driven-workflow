# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00092-sdw-static-site-github-pages
- **Run ID:** run-1797021864631-00092-sdw-static-site-github-p
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-11T20:44:24.657Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** The reference site proves the pattern inside the same author's ecosystem: Pages with `build_type: workflow`, source `docs/`, a catalog regenerated on every deploy (`node bin/build-site.js`, never `--bump` in CI), a footer-version check against `package.json`, one deploy at a time (`concurrency: pages`, `cancel-in-progress: false`), and a design system in `docs/assets/css/style.css` built on CSS custom-property tokens with `[data-theme="light"]` overrides, a persisted theme toggle, Google Fonts typography tokens with system fallbacks, responsive breakpoints down to 480px, `prefers-reduced-motion` support, sticky header with scrollspy dot-nav, skill cards with search/filter, and a modal that shows each skill's full text. SDW adopts the mechanism and design discipline, replacing the content: 15 skills instead of 62, an 8-step pipeline instead of 10, and a default conformance gate of 8/10 instead of 9.
- **Test Plan:** Remove `description` from one `SKILL.md` frontmatter in a scratch copy: the generator exits non-zero naming the skill, and no Pages artifact is uploaded (AC11).
- **Target Files:**
  - `docs/index.html`
  - `bin/build-site.js`
  - `docs/assets/css/style.css`
  - `.sdw/config.json`
  - `docs/assets/js/site.js`
  - `docs/llms.txt`
  - `scripts/build-site.cjs`
  - `.github/workflows/deploy-site.yml`

## Refined Spec Snapshot

```markdown
---
id: null
slug: 00092-sdw-static-site-github-pages
title: "SDW static presentation site (GitHub Pages) mirroring workflow-skills"
source: local
type: feature
status: ready-to-implement
specDate: 2026-12-11
priority: medium
---
# Specification — SDW static presentation site (GitHub Pages) mirroring workflow-skills

## Description

Publish a static presentation site for Spec-Driven Workflow at `https://jpolvora.github.io/spec-driven-workflow/`, mirroring the structure, design system, and delivery mechanism of the sibling project's site ([workflow-skills](https://jpolvora.github.io/workflow-skills/)) and adapting every claim to SDW facts. The site is a marketing page for this project: it sells the outcome (a spec becomes a verified, reviewed pull request through named gates) and proves it with the pipeline, the feature grid, and a live catalog of the shipped skills.

It is a single page served from `docs/` by GitHub Pages, built and deployed by a GitHub Actions workflow on every push to `master` and every release tag. Narrative sections are hand-authored HTML; the mechanically drift-prone parts, the skills catalog, the full skill texts behind the catalog modal, and the release version, are generated at build time so the site cannot silently disagree with the repository.

Page structure, mapped from the reference site to their SDW content source:

| Section | Content | Source of truth |
|---|---|---|
| Skip link + sticky header | Brand, section links, theme toggle, Install CTA, GitHub Star button | Hand-authored in `docs/index.html` |
| Dot-nav (wide screens) | Fixed section dots with tooltips and scrollspy highlighting | Hand-authored; hidden on narrow screens |
| Hero | Version badge, display headline, benefit subtitle, conformance proof tag, Install/Explore CTAs, install terminal widget with Project/Global scope tabs and copy button, metrics strip | README.md top section |
| Features | Benefit-led feature cards (outcome headline, short benefit copy, signature glyph): spec as contract, fail-closed gates, evidence baseline, lean context, auditable artifacts, batch queue | FEATURES.md pillars; no claim beyond it |
| How it works | Tabbed views (single run, batch, second-pass, sandbox); the 8 `sdw-run` steps in order with step artifacts as handoffs | README.md section 2 |
| Workflows | Cards for `sdw-run`, `sdw-batch`, `--second-pass`, and `--sandbox` | README.md sections 2 and 5 |
| Skills catalog | Search input, group filter pills, visible-count readout, and one card per skill: name, group badge, description, invocation-name chips, View-skill action | Generated from `skills/*/SKILL.md` frontmatter |
| Skill modal | Accessible dialog showing the full `SKILL.md` text embedded at build time, with Copy Raw, a View-on-GitHub link, and close on backdrop/Escape | Generated data island in `docs/index.html` |
| Installation | Interactive install terminal (scope tabs, copy buttons) with project and global `npx skills` commands, plus the workspace init commands | README.md Quickstart and section 4 |
| FAQ / Contribute | Native accordion answers plus pointers to README.md, FEATURES.md, GLOSSARY.md | README.md, FEATURES.md, GLOSSARY.md |
| Footer | Release version, repository links, generated-catalog note | `package.json` version, stamped at build |

### Design Intent

The reference site proves the pattern inside the same author's ecosystem: Pages with `build_type: workflow`, source `docs/`, a catalog regenerated on every deploy (`node bin/build-site.js`, never `--bump` in CI), a footer-version check against `package.json`, one deploy at a time (`concurrency: pages`, `cancel-in-progress: false`), and a design system in `docs/assets/css/style.css` built on CSS custom-property tokens with `[data-theme="light"]` overrides, a persisted theme toggle, Google Fonts typography tokens with system fallbacks, responsive breakpoints down to 480px, `prefers-reduced-motion` support, sticky header with scrollspy dot-nav, skill cards with search/filter, and a modal that shows each skill's full text. SDW adopts the mechanism and design discipline, replacing the content: 15 skills instead of 62, an 8-step pipeline instead of 10, and a default conformance gate of 8/10 instead of 9.

Two deliberate deviations from the reference implementation serve SDW's guarantees. First, the catalog modal reads full skill texts embedded at build time instead of fetching them from `raw.githubusercontent.com` at runtime, so the page is deterministic, works offline, and needs no Markdown renderer CDN. Second, the theme defaults to the visitor's `prefers-color-scheme` on first visit instead of a fixed dark default.

### Marketing concept

The audience is a developer evaluating agent frameworks: someone who has felt prompt soup, skipped verification, and "done" claims without evidence. The page follows one promise hierarchy: **pain** (monolithic prompts burn context; agents skip gates; completion is a claim) → **promise** (spec in, verified PR out, through named gates on any coding agent) → **proof** (8-step pipeline, fail-closed conformance scoring, hash-baselined evidence, zero runtime dependencies, dual SCM) → **action** (one copy-paste install command). Every feature card leads with the outcome in benefit language before any internal term, and every number on the page traces to README.md, FEATURES.md, or `.sdw/config.json` defaults.

## Acceptance Criteria

- AC1: The system shall serve the SDW presentation site as static files from `docs/` at `https://jpolvora.github.io/spec-driven-workflow/` with no server-side runtime.
- AC2: When a commit lands on `master`, when a `v*.*.*` release tag is pushed, or when the workflow is dispatched manually, the system shall regenerate and deploy the site without a manual step.
- AC3: The system shall render a hero with a benefit-led headline, the conformance proof tag, Install and Explore calls to action, an install terminal with Project/Global scope tabs and a copy button, and a metrics strip carrying the headline stats (8-step pipeline, 15 skills, configurable conformance gate, zero runtime dependencies).
- AC4: The system shall render a features section of benefit-led cards whose claims trace to FEATURES.md and README.md and shall introduce no capability that neither document states.
- AC5: The system shall render the 8 `sdw-run` steps in order with the step names and gate outcomes stated in README.md section 2, with tabbed views for single run, batch, second-pass, and sandbox.
- AC6: The system shall provide dark and light themes switchable from the header toggle, defaulting to the stored preference or to `prefers-color-scheme` on first visit, and persisted across reloads.
- AC7: The system shall define typography through font tokens (Plus Jakarta Sans for text and display, JetBrains Mono for code, each with system fallbacks) and shall lay out responsively down to mobile widths without horizontal scrolling.
- AC8: The system shall generate skills catalog cards from `skills/*/SKILL.md` frontmatter showing name, description, invocation names, and group badge, so a skill change updates the catalog without a site edit.
- AC9: When a visitor activates a card's View-skill action, the system shall open an accessible dialog showing the full `SKILL.md` text embedded at build time, with Copy Raw, a View-on-GitHub link, and close on Escape or backdrop click.
- AC10: Where a visitor types in the catalog search or selects a group filter pill, the system shall filter the skill cards client-side by name, description, and group without reloading the page.
- AC11: If any skill folder lacks `SKILL.md`, lacks a required frontmatter field, or lacks a group assignment, then the site build shall exit non-zero naming the skill and the workflow shall not deploy.
- AC12: The system shall stamp the `package.json` version into the site footer on every build and the deploy workflow shall fail when the displayed version differs from `package.json`.
- AC13: The system shall include project-scope and global-scope `npx skills` install commands matching the Quickstart in README.md, each with a copy button.
- AC14: When the first deploy succeeds, the system shall set the repository homepage to the Pages URL.
- AC15: When the build script runs twice on unchanged inputs, the system shall produce byte-identical generated output.

## Notes

- **Files:** `docs/index.html` (single page), `docs/assets/css/style.css` (design tokens and layout), `docs/assets/js/site.js` (theme, tabs, search/filter, modal, copy buttons, scrollspy), `docs/llms.txt` (short LLM-readable summary), `docs/.nojekyll`, and the generator at `scripts/build-site.cjs`. No wiki subtree (see Out of Scope).
- **Design tokens:** CSS custom properties on `:root` for the dark theme (deep navy canvas, cyan/blue accents, emerald pass / amber gate / rose fail status tokens mirroring SDW gate semantics, radius, shadow, and transition tokens) with a `[data-theme="light"]` block overriding every color token. The implementation shall follow the reference token structure and breakpoint set (1280px, 1100px, 900px, 768px, 480px) adapted to SDW content: sticky header, scroll progress bar, dot-nav on wide screens, docs-shell sidebar collapsing behind the header toggle on narrow screens, `prefers-reduced-motion` disabling transitions, and visible focus styles.
- **Fonts:** Google Fonts stylesheet loading Plus Jakarta Sans (400–800) and JetBrains Mono (400–700) with `display=swap`, consumed only through the `--font-sans`, `--font-display`, and `--font-mono` tokens whose fallback stacks (system-ui, Segoe UI, Roboto, Helvetica, Arial; SFMono-Regular, Consolas, monospace) keep the page fully readable when the font request is unavailable. This is the sole permitted external runtime request; all project content (including skill texts) is embedded, never fetched.
- **Generator contract:** Node.js 22 CommonJS, standard library only (`fs`, `path`), no npm dependencies. It reads `skills/*/SKILL.md` frontmatter (`name`, `description`, `invocation_names`) and full file text, assigns each skill to exactly one catalog group via an explicit group map in the generator (Foundation: `sdw-router`, `sdw-rules`; Spec and config: `sdw-spec`, `sdw-config`, `sdw-doctor`, `sdw-project`; Orchestration: `sdw-run`, `sdw-batch`, `sdw-retro`; Quality: `sdw-code-review`, `sdw-fixer`, `sdw-security-checks`; Delivery: `sdw-ship-pr`, `sdw-changelog`; Knowledge: `sdw-memory`), sorts deterministically, and writes three generated regions of `docs/index.html`: the catalog cards, a `<script type="application/json">` data island holding each skill's full text keyed by name, and the footer version. It fails with exit `1` naming the offending skill on any missing file, field, or group assignment (AC11) and is byte-identical across runs (AC15). The committed generated regions may go stale between deploys; every deploy regenerates them.
- **Modal:** `role="dialog"`, `aria-modal="true"`, labelled by the skill name; body scroll locks while open; focus returns to the invoking card action on close. Full text (frontmatter included) renders via `textContent` into a scrollable monospace pane, so no Markdown renderer or CDN is required and skill text can never inject markup. Copy Raw copies the embedded text verbatim.
- **Release generation contract:** CI never bumps the version (the reference site's hard lesson); it only stamps `package.json`'s version into the footer and verifies the match (AC12). Version bumps land in the repository through the normal release flow, so a `v*.*.*` tag rebuilds the site with the tagged version in the same run that publishes the GitHub Release.
- **SEO/social:** title, description, canonical, Open Graph and Twitter meta adapted to SDW, plus `SoftwareApplication` and `FAQPage` JSON-LD with SDW answers (15 skills, 8 steps, gate default 8/10, dual SCM). No `og:image` asset in v1 (Out of Scope).
- **Workflow:** `.github/workflows/deploy-site.yml`, mirroring the reference: triggers on push to `master`, push of `v*.*.*` tags, and `workflow_dispatch`; `concurrency: group: pages` with `cancel-in-progress: false`; least-privilege permissions (`contents: read`, `pages: write`, `id-token: write`); build job runs the generator, verifies the footer version, then uploads `docs/` as the Pages artifact; deploy job publishes it. Action majors are pinned at implementation time to the then-current majors. Enabling Pages with `build_type=workflow` is a one-time operator step of the implementation.
- **Branch flow:** site code follows `feature/*` → `develop` → `master`; deploys trigger only from `master`/tags, so the site goes live at promotion. The same rule applies to README.md: the GitHub repo home renders the default-branch README.
- **Repository metadata:** description and topics were set when this spec was authored (`gh repo edit`); AC14 adds the homepage after the first successful deploy so the About website link never points at a 404.
- **Sequencing:** (1) hand-authored `docs/index.html` narrative sections, `style.css` tokens/layout, and `site.js` shell (theme, tabs, copy); (2) `scripts/build-site.cjs` generated regions (cards, modal data island, footer version, group validation) with fixture tests; (3) search/filter and modal wiring; (4) `deploy-site.yml` and Pages enablement; (5) verify the live URL in both themes at desktop and mobile widths, then set the repository homepage (AC14).

## Out of Scope

| Feature | Reason |
|---|---|
| Multi-page wiki (the reference site's `wiki/` subtree) | Explicitly excluded: this is the project's single-page presentation site; documentation already lives in README.md and FEATURES.md |
| Runtime fetching of `SKILL.md` texts (the reference modal's approach) | Embedded-at-build texts keep the page deterministic and offline-capable; fetching would need network and a Markdown CDN |
| Rendered Markdown preview tab inside the modal | V1 shows the full verbatim text (AC9); a dependency-free preview renderer is a later enhancement |
| Custom domain (CNAME) | `jpolvora.github.io/spec-driven-workflow/` is sufficient for the project's public home |
| Portuguese (PT-BR) translation of the site | English matches the repository documentation standard and the reference site; translation can follow later |
| Jekyll, Astro, or any site framework | Static HTML plus a standard-library generator preserves the zero-dependency guarantee |
| Auto-generating narrative sections from FEATURES.md | Prose is reviewed documentation; only the catalog, modal texts, and version, the mechanically drift-prone parts, are generated |
| Custom hero illustration or `og:image` asset | Launch without one; meta tags ship, artwork follows when designed |
| Analytics, trackers, or external content requests | Fonts are the only permitted external request, with system fallbacks |
| Deploying previews for feature branches or pull requests | Production deploys come from `master` and release tags only, matching the branch promotion model |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |


| Assumption | Chosen default | Rationale | Confirmed |
|---|---|---|---|
| Site language is English | English primary, PT-BR deferred | All repository documentation and the reference site are English; the GitHub audience is primarily international | No |
| Pages build type is workflow-based from `master` | Actions workflow uploading `docs/`, triggered on `master` and `v*.*.*` tags | Mirrors the reference site (branch `main` there, `master` here because SDW promotes to `master`) and ties site generation to releases | No |
| First-visit theme follows the OS setting | `prefers-color-scheme` when no stored preference exists, then persisted | Respecting the visitor's environment on first load; the reference site's fixed dark default is overridden deliberately | No |
| Google Fonts is acceptable as the one external request | Plus Jakarta Sans + JetBrains Mono with full system fallback stacks | Matches the reference typography; offline or blocked-font visits degrade to system fonts without losing content | No |
| Modal shows verbatim full text in v1 | Raw monospace pane with Copy Raw | Delivers the requested full-text popup with zero dependencies and zero injection surface; preview rendering can be added later | No |
| Single-page site is enough for v1 | One `docs/index.html` with section anchors, no wiki | The reference pattern's value is the design system, generated catalog, and gated deploy, not page count | No |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|---|---|---|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run `validate_spec.cjs` in authoring mode |
| Reference pattern inspected | workflow-skills Pages settings, `docs/` layout, theme/font/layout system, modal and catalog generation, and `deploy-site.yml` recorded in Notes | `gh api repos/jpolvora/workflow-skills/pages`, `docs/index.html`, `docs/assets/css/style.css`, and `bin/build-site.js` read at authoring time |
| Content sources identified | Every headline stat and feature claim traceable to README.md, FEATURES.md, or `.sdw/config.json` | Grep each figure on the page against its source document |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Generator stdout reports the generated skill count, group coverage, and stamped version; exit codes are the pass/fail signal.
- The Actions run for `deploy-site.yml` is green on `master` pushes and `v*.*.*` tags, and the Pages URL returns HTTP 200 with the current version in the footer.
- Manual checks: theme toggle persists across reload in both directions; catalog search narrows cards and the no-results state appears for a nonsense query; modal opens from a card, closes on Escape, and returns focus.
- `gh repo view --json homepageUrl` returns the Pages URL after AC14.

### Negative & Failing Test Scenarios

- Remove `description` from one `SKILL.md` frontmatter in a scratch copy: the generator exits non-zero naming the skill, and no Pages artifact is uploaded (AC11).
- Add a scratch skill folder with no group assignment: the generator exits non-zero naming the skill (AC11).
- Tamper with the footer version so it differs from `package.json`: the workflow version-check step fails before deploy (AC12).
- Block all network requests after load (or serve `docs/` locally offline): the modal still shows the full skill text from the embedded data, and text falls back to system fonts (AC9, Notes).
- Run the generator twice on unchanged inputs and diff the outputs: the diff is empty (AC15).
- View the page at 360px width in both themes: no horizontal scrolling and the header navigation collapses (AC6, AC7).
```
