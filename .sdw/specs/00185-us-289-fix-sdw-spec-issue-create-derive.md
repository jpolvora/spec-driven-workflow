---
id: "289"
slug: 00185-us-289-fix-sdw-spec-issue-create-derive
title: "fix(sdw-spec): issue create derives the remote title from the body H1"
source: github
sourceIssue: 289
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/289
type: feature
status: implemented
specDate: 2026-12-17
---
# fix(sdw-spec): issue create derives the remote title from the body H1

### Goal

`sdw-spec issue create` from a body file shall title the remote issue with the body H1 when no explicit title is supplied, so tracker titles, import slugs, and scanned issue lists carry the real subject.

### Why

Issues #279 to #282 were created from canonical body files whose H1 lines carried proper titles, yet every remote issue was titled `SCM issue`, the fallback in `createRemoteIssue` (`skills/sdw-spec/scripts/spec_creator.cjs:948`). The titles had to be repaired on GitHub before import, because import derives the specification title and slug from the tracker title. Every future `--body-file` creation repeats the defect until the derivation exists.

### User-visible change

- Body-file issue creation produces a remote issue titled by the body H1.
- `sdw-spec import` of such issues yields specification titles and slugs from the real subject with no manual repair step.

### Scope

Title derivation in the issue-create body path: explicit title first, then the body H1, then the existing `SCM issue` fallback.

### Out of scope

Renaming already-created remote issues (operator repair, already done for #279 to #282) and structured `--input` title handling, which already passes an explicit title.

### Human-owned decisions

No open human-owned decision.

## Implementation Plan

### Prior Work Sweep

Reviewed `createRemoteIssue` title resolution (`spec_creator.cjs:948`), the body-file parse path in `skills/sdw-spec/scripts/sdw_spec.cjs` (`issue create --body-file`), and import title/slug derivation in `importRemoteSpec` (tracker title feeds `cleanTitleSlug`). Issue #233 introduced spec-format SCM issue writing; no tracker item covers the title fallback defect (searched).

### Evidence (verified in this repository, 2026-12-17)

- `gh issue view 279` through `282` each returned title `SCM issue` while bodies opened with descriptive H1 titles.
- `spec_creator.cjs:948`: `const title = String(options.title || 'SCM issue')...` with no body-derived fallback.
- Import had to wait for `gh issue edit` title repairs so slugs became `00179-us-279-fix-...` instead of ending in `scm-issue`.

### Ordered steps

1. **Derive the title from the body H1.** In the body-file creation path, when no explicit title is supplied, extract the first H1 line of the body (markdown heading text, trimmed) as the remote title before the provider call.
   Done when: a fixture body file with an H1 creates a remote issue whose provider title equals the H1 text.

2. **Keep precedence and fallback.** Explicit title wins over the H1; a body without an H1 keeps the `SCM issue` fallback; malformed-body refusal before any provider call stays unchanged.
   Done when: fixtures for explicit title and for H1-less body each produce their expected titles.

### Exact files and symbols

`skills/sdw-spec/scripts/spec_creator.cjs` (`createRemoteIssue` title resolution), `skills/sdw-spec/scripts/sdw_spec.cjs` (`issue create` body-file handling), `tests/sdw_spec_issue_roundtrip.test.cjs`, `tests/sdw_spec.test.cjs`.

### Acceptance Criteria

- AC1: When `issue create` receives a body file with an H1 and no explicit title, the system shall create the remote issue with the H1 text as its title.
- AC2: When an explicit title is supplied, the system shall create the remote issue with that title.
- AC3: When the body file has no H1 and no explicit title is supplied, the system shall keep the `SCM issue` fallback title.

## Invariants & Edge Cases

- Producers: the body-file parser produces the derived title; `createRemoteIssue` consumes it.
- Consumers: the SCM provider title field, `sdw-spec import` slug and frontmatter title derivation, tracker list readers.
- Ordering keys: precedence is explicit title, then body H1, then fallback; no other input participates.
- Legacy data: remote issues already titled `SCM issue` keep their titles until an operator renames them.
- Multi-attempt and failure-after-success sequences: malformed bodies are still refused before any provider call, so a failed creation leaves no remote issue to retitle.

### Negative scenarios

- Body whose first heading is not an H1: expect the fallback title, not a deeper heading promoted.
- Body with surrounding whitespace around the H1 text: expect the trimmed heading text as title.

### Validation

- `node --test tests/sdw_spec_issue_roundtrip.test.cjs tests/sdw_spec.test.cjs` passes under Node 22.
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/<issue-slug>.md` exits 0 and prints `PASS` for the imported specification.
- `npm test` passes with 0 failures.

## Memory Reconciliation

- Consulted: `memo bootstrap` returned 0 active traps and 4 active decisions (`llmconfig-unavailable-model-fallback-current-session`, `dual-layer-spec-legacy-compat`, `branch-deletion-never-touches-long-lived-branches`, `refine-model-subq-savant-adequate`); `node skills/sdw-memory/scripts/sdw_memory.cjs query "00185 issue create title SCM issue spec_creator" --backend auto` returned the `single-use-abstractions` trap, the `area-sdw-spec` product constitution, and run history from spec 00172. None cover remote issue title derivation from the body H1.
- Fixed by this spec: n/a because no consulted trap or decision describes the `SCM issue` title fallback in `createRemoteIssue`.
- Not fixed: n/a because no consulted trap applies to this defect.
