---
id: null
slug: 00092-sdw-static-site-github-pages
title: "SDW static presentation site (GitHub Pages) mirroring workflow-skills"
source: local
type: feature
status: draft
specDate: 2026-12-11
priority: medium
---
# Specification — SDW static presentation site (GitHub Pages) mirroring workflow-skills

## Description

Publish a static presentation site for Spec-Driven Workflow at `https://jpolvora.github.io/spec-driven-workflow/`, mirroring the structure and delivery mechanism of the sibling project's site ([workflow-skills](https://jpolvora.github.io/workflow-skills/)) and adapting every claim to SDW facts.

The site is a single page served from `docs/` by GitHub Pages, built and deployed by a GitHub Actions workflow on every push to `master`. Narrative sections are hand-authored HTML; the two mechanically drift-prone parts, the skills catalog and the release version, are generated or verified at build time so the site cannot silently disagree with the repository.

Page sections, mapped from the reference site to their SDW content source:

| Section | Content | Source of truth |
|---|---|---|
| Header nav | Features, How it works, Skills, Install, FAQ, GitHub link | Hand-authored in `docs/index.html` |
| Hero | Pitch ("Spec in. Verified PR out."), install call to action, headline stats (8-step pipeline, 15 skills, configurable conformance gate, zero runtime dependencies) | README.md top section |
| Features | Feature grid covering the spec contract, fail-closed gates, evidence gate, lean context budget, auditable artifacts, and batch runs | FEATURES.md pillars; no claim beyond it |
| How it works | The 8 `sdw-run` steps in order, with the single-run, `sdw-batch`, `--second-pass`, and `--sandbox` views as tabs | README.md section 2 |
| Skills catalog | One card per skill: name, description, invocation names; client-side search filter | Generated from `skills/*/SKILL.md` frontmatter |
| Installation | Project-scope and global-scope `npx skills` commands with copy buttons | README.md Quickstart and section 4 |
| FAQ / Contribute | Short answers plus pointers to README.md, FEATURES.md, GLOSSARY.md | README.md, GLOSSARY.md |
| Footer | Release version | `package.json` version, verified in workflow |

### Design Intent

The reference site proves the pattern inside the same author's ecosystem: Pages with `build_type: workflow`, source `docs/` on the default branch, a catalog-only regeneration step (`node bin/build-site.js`), a footer-version check against `package.json`, one deploy at a time (`concurrency: pages`, `cancel-in-progress: false`), and a single self-contained `docs/index.html`. SDW adopts the mechanism and replaces the content: 15 skills instead of 62, an 8-step pipeline instead of 10, and a default conformance gate of 8/10 instead of 9.

Generating only the catalog and version is deliberate. Narrative prose is reviewed like documentation, but a skill list maintained by hand is exactly the kind of inventory that drifts when a skill is added or renamed. The generator uses only the Node.js 22 standard library, keeping the zero-runtime-dependency product guarantee.

## Acceptance Criteria

- AC1: The system shall serve the SDW presentation site as static files from `docs/` at `https://jpolvora.github.io/spec-driven-workflow/` with no server-side runtime.
- AC2: When a commit lands on `master`, the system shall build and deploy the site through the GitHub Pages workflow without a manual step.
- AC3: The system shall render a hero section stating the SDW pitch, the install call to action, and the headline stats (8-step pipeline, 15 skills, configurable conformance gate, zero runtime dependencies).
- AC4: The system shall render a features section whose claims trace to FEATURES.md and README.md and shall introduce no capability that neither document states.
- AC5: The system shall render the 8 `sdw-run` steps in order with the step names and gate outcomes stated in README.md section 2.
- AC6: The system shall generate the skills catalog from `skills/*/SKILL.md` frontmatter (name, description, invocation names) so a skill change updates the catalog without a site edit.
- AC7: If any skill folder lacks `SKILL.md` or its frontmatter lacks a required field, then the site build shall exit non-zero and the workflow shall not deploy.
- AC8: The system shall display the `package.json` version in the site footer, and the deploy workflow shall fail when the displayed version differs from `package.json`.
- AC9: Where a visitor searches the catalog, the system shall filter skill cards client-side by name and description without reloading the page.
- AC10: The system shall include project-scope and global-scope `npx skills` install commands matching the Quickstart in README.md.
- AC11: When the first deploy succeeds, the system shall set the repository homepage to the Pages URL.
- AC12: The system shall load no external runtime resources beyond links to github.com, so the downloaded page renders identically offline.
- AC13: When the build script runs twice on unchanged inputs, the system shall produce byte-identical `docs/index.html` output.

## Notes

- **Layout:** `docs/index.html` (single page; CSS and JS inline or under `docs/assets/`), `docs/.nojekyll`, and the generator at `scripts/build-site.cjs`. The catalog lives between explicit marker comments in `index.html` (begin/end generated-skills markers); the generator replaces only that region and writes the footer version, then exits.
- **Generator contract:** Node.js 22 CommonJS, standard library only (`fs`, `path`), no npm dependencies. It reads `skills/*/SKILL.md` frontmatter (`name`, `description`, `invocation_names`), sorts by skill name, fails with exit `1` naming the offending skill when frontmatter is missing or incomplete, and is deterministic (AC13).
- **Workflow:** `.github/workflows/deploy-site.yml`, mirroring the reference `deploy-site.yml`: triggers on push to `master` and `workflow_dispatch`; `concurrency: group: pages` with `cancel-in-progress: false`; least-privilege permissions (`contents: read`, `pages: write`, `id-token: write`); build job runs the generator, verifies the footer version against `package.json`, then uploads `docs/` as the Pages artifact; deploy job publishes it. Action majors are pinned at implementation time to the then-current majors.
- **Pages enablement:** the repository Pages source must be set to GitHub Actions once (Settings UI or `gh api` pages endpoint with `build_type=workflow`). This is an operator step of the implementation, after which AC2 holds.
- **Branch flow:** site code follows the normal `feature/*` → `develop` → `master` promotion. Deploys trigger only on `master`, so the site goes live at promotion time; changes on `develop` never publish directly. The same promotion rule applies to README.md: the GitHub repo home renders the default branch (`master`) README.
- **Content discipline:** numbers and claims come from README.md, FEATURES.md, and `.sdw/config.json` defaults (15 skills, 8 steps, default conformance minimum 8/10, Node 22.20+, GitHub/Azure DevOps). Reference-site figures (62 skills, 10 steps, score ≥ 9) shall not be copied.
- **Repository metadata:** description and topics were set when this spec was authored (`gh repo edit`); AC11 adds the homepage after the first successful deploy so the About website link never points at a 404.
- **Sequencing:** (1) hand-authored `docs/index.html` sections with markers and footer placeholder; (2) `scripts/build-site.cjs` plus fixture tests for generation, frontmatter failure, and idempotence; (3) `deploy-site.yml` and Pages enablement; (4) verify the live URL and set the repository homepage (AC11).

## Out of Scope

| Feature | Reason |
|---|---|
| Multi-page wiki (the reference site's `wiki/` subtree) | A single-page MVP proves the mechanism first; pages can be added once the pattern is trusted |
| Custom domain (CNAME) | `jpolvora.github.io/spec-driven-workflow/` is sufficient for the project's public home |
| Portuguese (PT-BR) translation of the site | English matches the repository documentation standard and the reference site; translation can follow later |
| Jekyll, Astro, or any site framework | Static HTML plus a standard-library generator preserves the zero-dependency guarantee |
| Auto-generating narrative sections from FEATURES.md | Prose is reviewed documentation; only the catalog and version, the mechanically drift-prone parts, are generated |
| Analytics, trackers, or external assets | AC12 keeps the page self-contained and identical offline |
| Deploying previews for feature branches or pull requests | Production deploys come from `master` only, matching the branch promotion model |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|---|---|---|---|
| Site language is English | English primary, PT-BR deferred | All repository documentation and the reference site are English; the GitHub audience is primarily international | No |
| Pages build type is workflow-based from `master` | Actions workflow uploading `docs/`, triggered on `master` | Mirrors the reference site (branch `main` there, `master` here because SDW promotes to `master`) and avoids the legacy branch-folder build | No |
| Single-page site is enough for v1 | One `docs/index.html` with section anchors | The reference pattern's value is the generated catalog and gated deploy, not page count | No |
| Repository homepage is set after the first deploy | AC11 at go-live, not at authoring time | Setting it earlier would publish a website link that returns 404 until the site exists | No |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|---|---|---|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run `validate_spec.cjs` in authoring mode |
| Reference pattern inspected | workflow-skills Pages settings, `docs/` layout, and `deploy-site.yml` behavior recorded in Notes | `gh api repos/jpolvora/workflow-skills/pages` and the workflow file read at authoring time |
| Content sources identified | Every headline stat traceable to README.md, FEATURES.md, or `.sdw/config.json` | Grep each figure on the page against its source document |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Generator stdout reports the generated skill count and footer version; exit codes are the pass/fail signal.
- The Actions run for `deploy-site.yml` is green on `master` pushes, and `https://jpolvora.github.io/spec-driven-workflow/` returns HTTP 200 with the current version in the footer.
- `gh repo view --json homepageUrl` returns the Pages URL after AC11.

### Negative & Failing Test Scenarios

- Remove `description` from one `SKILL.md` frontmatter in a scratch copy: the generator exits non-zero naming the skill, and no Pages artifact is uploaded (AC7).
- Tamper with the footer version so it differs from `package.json`: the workflow version-check step fails before deploy (AC8).
- Run the generator twice on unchanged inputs and diff the outputs: the diff is empty (AC13).
