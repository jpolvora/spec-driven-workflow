# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00175-us-265-feat-sdw-ship-pr-include-a-spec
- **Run ID:** run-1797409623450-00175-us-265-feat-sdw-ship-pr-
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-16T08:27:04.342Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Generated pull-request bodies gain a short delivery summary derived from the specification: what the change delivers, which user-visible behaviour moves, how many acceptance criteria it satisfies, and where the work came from when it is a split child. Commit hashes stay available, but they stop being the only thing a reviewer can read.
- **Test Plan:** Specification file missing for the delivered slug: expect today's body with no empty summary heading.
- **Target Files:**
  - `skills/sdw-ship-pr/references/ship_protocol.md`
  - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
  - `scripts/build-site.cjs`
  - `tests/sdw_site.test.cjs`
  - `tests/sdw_site_interactions.test.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/00175-us-265-feat-sdw-ship-pr-include-a-spec.md`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`

## Refined Spec Snapshot

```markdown
---
id: "265"
slug: 00175-us-265-feat-sdw-ship-pr-include-a-spec
title: "feat(sdw-ship-pr): include a spec delivery summary in generated PR bodies"
source: github
sourceIssue: 265
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/265
type: feature
status: ready-to-implement
specDate: 2026-12-16
---
# Specification — Spec delivery summary in generated PR bodies

## Part 1 — For humans

### Goal

Generated pull-request bodies gain a short delivery summary derived from the specification: what the change delivers, which user-visible behaviour moves, how many acceptance criteria it satisfies, and where the work came from when it is a split child. Commit hashes stay available, but they stop being the only thing a reviewer can read.

### Why

Today `buildPrBody` renders only branch mechanics: the head→base line, the spec slug and title, commit and file counts, then the hash list. PR #262 illustrates the outcome: nineteen commits and seventeen files, with no sentence describing what shipped. The delivery summary exists in the specification and in the Step 5/Step 7 evidence, but the PR body does not read it yet, so reviewers open the spec or the diff to recover intent.

### User-visible change

- A new summary section appears before the commit list, naming the delivered goal and the user-visible behaviour in a few bullets.
- The section states how many acceptance criteria the delivery covers, with the compact AC list or a range for long specifications.
- Split children name their parent specification and the delivered parent AC range.
- Bodies that already supply explicit text keep that text, gaining only the closing keyword and turbo disclosure.

### Scope

A spec-body reader inside `sdw-ship-pr`, the rendered summary section in `buildPrBody`, provenance for split children, size bounds, degradation when the spec or a section is missing, exact-text tests, and documentation of the contract in `skills/sdw-ship-pr/references/ship_protocol.md` plus `FEATURES.md` and the site island.

### Out of scope

| Feature | Reason |
|---------|--------|
| Release notes, changelogs, or version bumps | The summary describes one delivery, not a release. |
| Rewriting commit subjects or squashing history | The section is additive to the existing body rendering. |
| LLM-authored prose in the body | Deterministic rendering from spec text only; nothing is invented or paraphrased by a model. |

### Human-owned decisions

- Source of truth for the summary: specification Part 1 prose (Goal, User-visible change) and Part 2 acceptance criteria, quoted or minimally condensed.
- Hard bound on the section: about 12 lines or 800 characters, so large specifications stay readable.
- Placement: after the existing `## Summary` block and before `## Commits`.

## Part 2 — For the implementing agent

### Prior Work Sweep

Reviewed `buildPrBody` and its call site, `getSpecTitle`, the closing-keyword and turbo-disclosure helpers, and the current PR bodies of recent deliveries (for example PR #262). No existing code reads specification prose for the PR body, and no tracker item covers this content gap.

### Dependency

None blocking. This specification extends `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` where the body is assembled, and consumes specification files under `{specsDir}` as read-only input.

### Evidence (verified in this repository, 2026-12-16)

- `buildPrBody` (`skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs:327`) renders `## Summary` with the head→base line, the spec slug/title, commit count, and file count, then `## Commits`, then feature/fix groupings by commit subject.
- `getSpecTitle` (`skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs:89`) already reads the specification file, but only the first 25 lines, and only the frontmatter `title` field.
- The explicit-body path returns early in `buildPrBody`, appending the turbo disclosure and the resolved closing keyword; that contract is pinned by existing tests.
- Specifications carry the needed prose in Part 1 (`Goal`, `User-visible change`) and the normative list in Part 2 (`Acceptance Criteria`); split children state their parent and delivered range in Part 1 (see `00173-scm-routing-fallback-tests-docs-split-00160-b.md`).
- Recent PR bodies (for example #262) confirm the gap: summary plus hash lists, with no delivery description.

### Ordered steps

1. **Add a specification summary reader.** Extend `sdw-ship-pr` with a function that reads the selected specification and returns the goal sentence(s), up to five user-visible bullets, the acceptance-criteria count and compact list (or parent range), and split provenance when present.
   Done when: the reader returns structured fields for a normal spec, a split child, and a spec missing any of those sections, without throwing.
2. **Render the summary section.** Insert the section in `buildPrBody` between `## Summary` and `## Commits`, applying the line/character bound and omitting absent parts so no empty heading renders.
   Done when: generated bodies for a normal spec, a split child, and a spec-free branch differ exactly as the tests pin, and no empty heading appears.
3. **Preserve the explicit-body contract.** Keep the early return for caller-supplied bodies unchanged apart from the existing closing keyword and turbo disclosure.
   Done when: the explicit-body tests pass with byte-identical text plus the keyword.
4. **Pin the behaviour with tests.** Add exact-text tests for the normal, split-child, missing-section, missing-spec, and bound-truncation cases; reconcile any golden-hash prompt/body expectations through intentional-diff evidence.
   Done when: the new tests fail before step 2 and pass after it, and the existing ship-pr suites stay green.
5. **Document the contract.** Update `skills/sdw-ship-pr/references/ship_protocol.md` and `FEATURES.md`, regenerate the skills-data island with `node scripts/build-site.cjs`, and run the site tests.
   Done when: `node scripts/build-site.cjs` succeeds, `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` passes, and `sdw_rules.cjs doctor` reports zero violations.

### Acceptance Criteria

- AC1: When generating a pull-request body without an explicit body, the system shall render a delivery summary derived from the specification before the commit list.
- AC2: The delivery summary shall state the specification goal in one or two sentences, up to five user-visible change bullets, the acceptance-criteria count with a compact list or range, and the linked tracker item id when present.
- AC3: Where the delivering specification is a split child, the system shall name the parent specification and the delivered parent acceptance-criteria range.
- AC4: If a specification or one of its summary sections is absent or unreadable, then the system shall omit that part without leaving an empty heading and shall keep the remaining generated body unchanged.
- AC5: The system shall bound the delivery summary to at most 12 lines or 800 characters.
- AC6: When a caller supplies an explicit pull-request body, the system shall preserve it verbatim apart from the closing keyword and turbo disclosure.

## Invariants & Edge Cases

- Producers: the specification files under `{specsDir}` produce the summary source text; `sdw-run` Step 8 passes the spec slug into `sdw-ship-pr`; the existing closing-keyword resolver and turbo flag produce the appended contracts.
- Consumers: GitHub and Azure DevOps pull-request creation/update paths in `sdw-ship-pr`, and `sdw-batch` deliveries that delegate to it, consume the rendered body.
- Ordering keys: section order is fixed (summary, delivery summary, commits, groupings); no timestamps or mtimes participate in rendering.
- Legacy data: specifications written before the dual-layer format may lack Part 1 sections; the reader omits what it cannot find instead of failing, and repositories without a readable spec keep today's body.
- Multi-attempt and failure-after-success sequences: re-shipping an open pull request re-renders the body from the same inputs, so the section is stable across amendments; an explicit body supplied on a later attempt still wins.

### Negative scenarios

- Specification file missing for the delivered slug: expect today's body with no empty summary heading.
- Specification present but Part 1 headings absent: expect the parts that exist to render and the missing parts to be omitted.
- Specification with more than five user-visible bullets or an oversized goal: expect truncation at the documented bound, with the commit list still complete.
- Explicit body supplied: expect byte-identical preservation plus the closing keyword and turbo disclosure.

### Validation

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00175-us-265-feat-sdw-ship-pr-include-a-spec.md` exits 0.
- `node --test tests/sdw_ship_pr*.test.cjs` covers normal, split-child, missing-section, missing-spec, bound, and explicit-body cases.
- `node scripts/build-site.cjs` then `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` passes after the docs update.
- `npm test` passes.
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exits 0 with 15 skills and 0 violations.

## Memory Reconciliation

- Consulted: `memo search "ship-pr body summary generation"` and the SCM trap recorded during 00172 (`cli-root-pinning-test-side-effects`) which covers router CLI test isolation, not PR body rendering.
- Fixed by this spec: n/a because no consulted trap describes a defect in PR body rendering.
- Not fixed: n/a because no consulted trap applies.

<!-- Decision Gate: [state_persistence] -> (Recommended) Persist to .sdw/state/{runId}.state.json -->
```
