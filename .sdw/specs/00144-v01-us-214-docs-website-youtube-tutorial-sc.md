---
id: "214"
slug: 00144-v01-us-214-docs-website-youtube-tutorial-sc
title: "docs(website): SDW text tutorial guide covering all features and workflows (video-ready)"
source: github
sourceIssue: 214
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/214
type: feature
status: implemented
specDate: 2026-12-15
---

# docs(website): SDW text tutorial guide covering all features and workflows (video-ready)

Goal: Give SDW one text-first tutorial guide that covers every feature and suggests good workflows, so a developer can learn SDW from the site and a presenter can later reuse the same guide as the script for a YouTube tutorial video. No video is recorded or embedded by this specification; the guide is the single source of truth for both readers and future presenters.

Why: Developers using an AI coding agent often improvise one-off prompts with no shared contract and no named gates, so delivery rests on chance and a single chat thread. A text guide that walks every feature and workflow, with commands verified against README, gives an honest, reusable path. Keeping video out of scope removes the recording preflight, demo app, and publish-gated embed from this stage; the guide stays complete and shippable on its own.

User-visible change: The website gains a "How-to / Tutorial" destination linked from the main navigation, containing a text guide that covers the problem, what SDW is, install, workspace tour, writing a spec, router and rules, the 8-step pipeline, quality gates, modes, the 15-skill catalog, use cases, config knobs, and myths. It includes a modes-at-a-glance decision aid and a workflow suggestion section a presenter can reuse for a future YouTube tutorial. No video embed is added; a future video URL can be inserted later without rewriting the guide.

Scope: A single text tutorial page built from the preserved issue body sections that cover framing, skill catalog, modes, use cases, command cheat sheet, website brief, and say-this-not-that corrections. Recording preflight, the demo spec, the screenplay, and follow-up video seeds are not part of this guide.

Out of scope: Filming or editing any video; live auto-running demos on the website; embedding analytics or a video platform SDK; duplicating FEATURES.md wholesale; inventing video URLs, non-README flags, or hardcoded versions.

Human-owned decisions: The website implementer owns the page shape following the constitution-page precedent. Command freshness stays a same-day check against README before website work starts. Vocabulary and version references follow GLOSSARY.md and package.json.

## Implementation Plan

### Prior Work Sweep

Reviewed the existing constitution page precedent in docs/index.html, the README quickstart and command surface, FEATURES.md showcase, GLOSSARY.md terms, package.json version source, the 15 sdw-* skills plus ws-memo catalogued in the prior screenplay, scripts/build-site.cjs skills-data island generation, tests/sdw_site.test.cjs and tests/sdw_site_interactions.test.cjs, and the sdw-run mode contracts (--turbo, --dry-run, --sandbox, batch, --second-pass). Spec 00114 (website dedicated page) corroborates the dedicated-page precedent. The prior spec 00144-v00 carried a recording/screenplay scope; this revision drops the recording and video-embed requirements and keeps only the text guide.

### Evidence (verified in this repository)

- docs/index.html has a hero "Spec in. Verified PR out.", a features section, an install section, and a dedicated constitution page linked from main navigation; the tutorial page should follow the same precedent.
- README quickstart and the command cheat sheet are the canonical command source; §7 of the preserved issue body is verified against README.
- GLOSSARY.md defines backlog as the spec index file, spec as a document not an order, sandbox as a local clone not a security boundary, and score as per-criterion conformance.
- package.json provides the version; site build generates version references.
- scripts/build-site.cjs regenerates the skills-data island; hand-editing is prohibited.

### Ordered steps

1. Build the text tutorial destination linked from main page navigation.
   - Create a dedicated generated page following the constitution-page precedent, linked from docs/index.html navigation.
   - Contain the chapter list from §1 of the preserved issue (problem hook through recap) as section headings, and the install command block copied from the existing install section (project and global variants, init, doctor).
   - No video embed is added in this stage; leave a clearly marked placeholder comment for a future published URL.
   Done when: the page is reachable from main navigation and shows the section list plus install block.

2. Write tutorial copy in the in-order list.
   - Cover, in order: problem hook, what SDW is, install, workspace tour, writing a spec (EARS, Definition of Ready, Out of Scope), router and interaction modes, the 8-step pipeline, quality gates, the modes table, the grouped 15-skill catalog, use cases, config knobs, and myths.
   - State the turbo guardrail (at most 15 acceptance criteria, at most 6 resolved target files), that turbo skips only Steps 3, 5, and 7, that tests, security, and Step 8 are retained, and that dry-run creates nothing while sandbox executes in an isolated clone.
   Done when: a read-through finds all listed topics in order.

3. Add a modes-at-a-glance decision aid.
   - Preview (dry-run), rehearse (sandbox), quick fix (turbo), queue (batch), drift repair (second-pass), default (full), each one line, linking to its matching section.
   Done when: six modes link to their sections.

4. Add a "presenting later" workflow suggestions section.
   - Suggest a 28 to 34 minute chapter order matching the §1 timestamps, a demo shape (one small feature shown twice: full run and turbo), and a command cheat sheet a presenter can read on camera.
   - Note that filming is a presenter task outside this specification.
   Done when: the section lists chapter order, demo shape, and command source.

5. Keep website integrity.
   - Every command matches the preserved §7 cheat sheet verbatim, with consumer paths (.agents/skills/...) by default and a one-line canonical-repo path note.
   - No flag appears that is absent from README.
   - Vocabulary follows GLOSSARY.md: backlog means the spec index file; a spec is a document not an order; sandbox is a local clone not a security boundary; score is per-criterion conformance not test coverage.
   - Link to README quickstart and sdw-run contract, FEATURES.md, GLOSSARY.md, and the constitution page instead of duplicating canonical detail.
   - Version references generated from package.json by the site build, never hardcoded.
   Done when: page review finds zero invented flags, zero invented URLs, zero hardcoded versions.

6. Run the site build and tests.
   - If skill catalog data changes, regenerate the skills-data island with node scripts/build-site.cjs (never hand-edit).
   - Run tests/sdw_site.test.cjs and tests/sdw_site_interactions.test.cjs.
   - Keep docs/index.html and new page copy in sync with README and FEATURES in the same change.
   Done when: build completes and both site tests pass.

### Exact files and symbols

docs/index.html (main navigation, install section, constitution-page precedent), a new dedicated tutorial page under docs/, scripts/build-site.cjs, tests/sdw_site.test.cjs, tests/sdw_site_interactions.test.cjs, README.md quickstart, FEATURES.md, GLOSSARY.md, package.json version, .sdw/specs/00144-v01-us-214-docs-website-youtube-tutorial-sc.md.

### Acceptance Criteria

- AC1: The site shall present a How-to / Tutorial destination linked from the main page navigation.
- AC2: The tutorial page shall contain the chapter list, the install command block copied from the existing install section, and a modes-at-a-glance decision aid with six modes.
- AC3: The tutorial copy shall cover, in order, the problem hook, what SDW is, install, workspace tour, writing a spec with EARS, Definition of Ready, and Out of Scope, router and interaction modes, the 8-step pipeline, quality gates, the modes table, the grouped 15-skill catalog, use cases, config knobs, and myths.
- AC4: The modes table shall state the turbo guardrail of at most 15 acceptance criteria and at most 6 resolved target files, that turbo skips only Steps 3, 5, and 7, that tests, security, and Step 8 are retained, and that dry-run creates nothing while sandbox executes in an isolated clone.
- AC5: When the tutorial page is rendered, the system shall show every command matching the cheat sheet verbatim with consumer paths by default and a one-line canonical-repo path note.
- AC6: If a flag does not appear in README, then the tutorial page shall not show that flag.
- AC7: The tutorial vocabulary shall follow GLOSSARY.md: backlog means the spec index file, a spec is a document not an order, sandbox is a local clone not a security boundary, and score is per-criterion conformance not test coverage.
- AC8: The tutorial page shall link to the README quickstart and sdw-run contract, FEATURES.md, GLOSSARY.md, and the constitution page instead of duplicating canonical detail.
- AC9: Where a version reference appears, the tutorial build shall generate it from package.json and never hardcode versions in new copy.
- AC10: If skill catalog data changes, then the implementer shall regenerate the skills-data island with node scripts/build-site.cjs and never hand-edit the island.
- AC11: When the tutorial is implemented, the implementer shall run tests/sdw_site.test.cjs and tests/sdw_site_interactions.test.cjs.
- AC12: When the tutorial is implemented, the implementer shall keep docs/index.html and new page copy in sync with README and FEATURES in the same change.
- AC13: The tutorial page shall include a "presenting later" section suggesting a chapter order, demo shape, and command source for a future YouTube tutorial, stating that filming is a presenter task outside this specification.
- AC14: The specification shall not require a video embed, a published video URL, or a recording preflight.

## Invariants & Edge Cases

- Producers: the website implementer and site build produce the tutorial page and regenerated skills-data island; package.json produces version references; README, FEATURES.md, and GLOSSARY.md are canonical inputs. This specification produces no video and no recording artifacts.
- Consumers: website visitors and search/accessibility readers consume the text guide; a future presenter consumes the "presenting later" section as a starting script.
- Ordering keys: the §1 in-order copy list and modes-at-a-glance chapter links define ordering; conflicts resolve in favour of the in-order list.
- Legacy data: existing docs/index.html hero/features/install sections, the constitution page, the skills-data island, README, FEATURES.md, and GLOSSARY.md remain canonical inputs and are read, not migrated; the island is regenerated by node scripts/build-site.cjs, never hand-edited.
- Multi-attempt and failure-after-success sequences: a re-implementation re-verifies commands against README that day; a failed site test requires regenerating the island and re-running both tests; no video URL is invented at any point.

### Negative scenarios

- Tutorial copy invents a video URL, shows a flag absent from README, or hardcodes a version: expect page review to fail until the published URL (if any), the verbatim command, and the package.json-generated version replace it.
- Skill catalog data changes without regenerating the island: expect the site tests to fail; regenerate with node scripts/build-site.cjs (never hand-edit) and re-run both site tests.
- A presenter treats this guide as a recording mandate: expect the "presenting later" section to state that filming is a presenter task outside this specification.

### Validation

- `node scripts/build-site.cjs` completes without error.
- `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` passes with 0 failures.
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00144-v01-us-214-docs-website-youtube-tutorial-sc.md` exits 0 and prints `PASS`.

## Memory Reconciliation

- Consulted: 2026-12-15, sdw-memory query "00144 youtube tutorial website how-to dual-layer rewrite" returned orientation context; no trap describes this gap.
- Fixed by this spec: n/a because no active trap records this gap.
- Not fixed: constitution and history hints remain on their own backends; consumed as prior-work context only.
