---
id: "459"
slug: 00459-us-459-add-optional-four-level-verifica
title: "Add optional four-level verification priority across sdw-spec, issue import, and verification skills"
source: github
sourceIssue: 459
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/459
type: feature
status: implemented
specDate: 2026-12-27
---
# Add optional four-level verification priority across sdw-spec, issue import, and verification skills

**Goal:** Update the existing optional specification `priority` field to closed levels `low`, `mid`, `high`, and `urgent` with missing values remaining valid and normalized to `mid`, bridge an issue `**Priority:**` marker through `sdw-spec issue create` and `sdw-spec import`, and have `sdw-verify` and `sdw-watch-verify` set that field only when authoring follow-up issues or specifications.

**Why:** Specification metadata already has an optional `priority` key, but its enum is `high`/`medium`/`low` with `medium` as the default, while verification findings need a four-level `low`/`mid`/`high`/`urgent` scale. Issue creation and import have no priority bridge, so a priority assigned by `sdw-verify` or `sdw-watch-verify` cannot persist into the imported specification that `sdw-batch --loop` later reads.

**User-visible change:** Spec authors can omit `priority` or choose `low`, `mid`, `high`, or `urgent`; unknown levels fail validation; `sdw-spec list --order=priority` ranks `urgent` above `high`, `mid`, and `low`; verification-authored issues carry `**Priority:** <level>` and imported specs persist `priority: <level>`; existing repo `medium` values move to `mid`.

**Scope:** Update `priority` validation, normalization, and ordering in `sdw-spec`; migrate existing repo specs and registry rows from `medium` to `mid`; extend `synthesizeCanonicalSpec`, `createRemoteIssue`, `dualLayerImportContent`, and `importRemoteSpec` for the optional priority field and `**Priority:**` marker; add optional CLI input on `sdw-spec new`/`issue create`; update `sdw-verify` and `sdw-watch-verify` skill/protocol instructions so their follow-up authoring emits the field; update spec docs, glossary, and focused tests.

**Out of scope:** None - topics outside this optional priority contract and verification authoring emission scope.

**Human-owned decisions:** Reuse the existing optional frontmatter key `priority` instead of adding a second key; use levels `low`, `mid`, `high`, `urgent`; keep an absent field valid and normalized to `mid`; migrate existing repository `medium` values and registry rows to `mid`; only `sdw-verify` and `sdw-watch-verify` set the field at authoring while other specs may omit it. Skill promotion, router, docs site, and constitution coverage stay in #456; batch loop queue reordering stays in #458.

## Implementation Plan

### Prior Work Sweep

Inspected `skills/sdw-spec/scripts/validate_spec.cjs` (`SPEC_PRIORITIES`, `DEFAULT_PRIORITY`, `normalizePriority`, `validate`), `skills/sdw-spec/scripts/sdw_spec.cjs` (`orderByPriority`, `cmdIssue`), `skills/sdw-spec/scripts/spec_creator.cjs` (`synthesizeCanonicalSpec`, `createRemoteIssue`, `dualLayerImportContent`, `importRemoteSpec`), `skills/sdw-spec/scripts/spec_index.cjs`, `skills/sdw-spec/scripts/spec_sync.cjs`, `skills/sdw-spec/references/spec_standard.md`, `skills/sdw-spec/references/scm_contract.md`, `skills/sdw-verify/SKILL.md`, `skills/sdw-verify/references/verify_protocol.md`, `.agents/skills/sdw-watch-verify/SKILL.md`, `GLOSSARY.md`, and `tests/sdw_spec_priority.test.cjs`/`tests/sdw_spec_issue_roundtrip.test.cjs`. Confirmed `SPEC_PRIORITIES` is `['high', 'medium', 'low']`, absent priority normalizes to `medium`, `orderByPriority` ranks high/medium/low, issue create/import has no priority field handling, and existing repo specs `00092` and `00093` plus registry rows use `medium`. Queried memory through SDW memory: no conflicting spec or trap.

### Ordered Steps

1. **Update the optional priority contract and migrate repo data.** Change `SPEC_PRIORITIES` in `skills/sdw-spec/scripts/validate_spec.cjs` to `low`, `mid`, `high`, and `urgent`, change `DEFAULT_PRIORITY` to `mid`, keep absent priority valid and normalized to `mid`, reject unknown values naming all four levels, and update `orderByPriority` in `skills/sdw-spec/scripts/sdw_spec.cjs` to rank `urgent` > `high` > `mid` > `low`. Migrate existing repository spec files with `priority: medium` and registry Priority rows to `mid`, and update `skills/sdw-spec/references/spec_standard.md`, `skills/sdw-spec/references/scm_contract.md`, and `GLOSSARY.md`.
   - Done when: a spec without `priority` validates and normalizes to `mid`; all four levels validate and order correctly; unknown levels fail closed naming the allowed values; no repo spec or registry row retains `medium`.

2. **Bridge the priority field through issue create, local spec creation, and import.** Extend `synthesizeCanonicalSpec` in `skills/sdw-spec/scripts/spec_creator.cjs` to accept optional `priority` and render `**Priority:** <level>` in Area 1 when supplied; extend `createRemoteIssue` to accept structured `priority` or validate a provided body's marker and refuse unknown values before any provider call; extend `dualLayerImportContent` and `importRemoteSpec` to parse a valid marker into imported spec frontmatter `priority` and fail closed without writing a spec or registry row on invalid values; add optional `priority` parsing to `sdw_spec.cjs` `new` and `issue create`.
   - Done when: an issue with `**Priority:** urgent` imports as `priority: urgent`, an issue without a marker imports with no invented `priority`, and an invalid marker or structured priority fails closed before writes or provider calls.

3. **Wire verification authoring to emit the field.** Update `skills/sdw-verify/SKILL.md` and `skills/sdw-verify/references/verify_protocol.md` step 7 so the orchestrator assigns a `low`, `mid`, `high`, or `urgent` priority when creating a follow-up SCM issue or local specification; update the promoted `skills/sdw-watch-verify/SKILL.md` and its protocol reference (tracked by #456) to include the same `**Priority:**` marker in filed issues.
   - Done when: both skills document the scale, optional missing behavior, and emission rule; tests assert issue creation from verification follow-up carries the marker and local specs carry the frontmatter field.

4. **Add regression coverage and run validation.** Update `tests/sdw_spec_priority.test.cjs` and `tests/sdw_spec_issue_roundtrip.test.cjs`, and add focused verification-priority tests covering absent, valid, invalid, list ordering, issue create, import round trip, and skill emission rules, then run all validation commands.
   - Done when: every validation command exits `0`.

### Exact Files and Symbols

- `skills/sdw-spec/scripts/validate_spec.cjs` (`SPEC_PRIORITIES`, `DEFAULT_PRIORITY`, `normalizePriority`, `validate`)
- `skills/sdw-spec/scripts/sdw_spec.cjs` (`orderByPriority`, `cmdIssue`, `cmdNew`, CLI options)
- `skills/sdw-spec/scripts/spec_creator.cjs` (`synthesizeCanonicalSpec`, `createRemoteIssue`, `dualLayerImportContent`, `importRemoteSpec`)
- `skills/sdw-spec/scripts/spec_index.cjs`, `skills/sdw-spec/scripts/spec_sync.cjs` (registry priority projection)
- `skills/sdw-spec/references/spec_standard.md`, `skills/sdw-spec/references/scm_contract.md`, `GLOSSARY.md`
- `skills/sdw-verify/SKILL.md`, `skills/sdw-verify/references/verify_protocol.md`
- `skills/sdw-watch-verify/SKILL.md`, `skills/sdw-watch-verify/references/watch_verify_protocol.md` (after #456)
- Existing specs with `priority: medium` and `.sdw/specs/index.specs.md`
- `tests/sdw_spec_priority.test.cjs`, `tests/sdw_spec_issue_roundtrip.test.cjs`, `tests/sdw_verify.test.cjs`, `tests/sdw_watch_verify.test.cjs`, plus focused priority emission cases

### Acceptance Criteria

- AC1: The system shall validate optional specification frontmatter `priority` with the closed levels `low`, `mid`, `high`, and `urgent`, treat an absent field as valid and normalized to `mid`, reject unknown levels naming all four values, and order `sdw-spec list --order=priority` as `urgent` > `high` > `mid` > `low`.
- AC2: The system shall migrate existing repository specification `priority: medium` values and registry rows to `mid` and document the four-level optional priority contract in `skills/sdw-spec/references/spec_standard.md`, `skills/sdw-spec/references/scm_contract.md`, and `GLOSSARY.md`.
- AC3: When `sdw-spec issue create` receives a structured `priority` value or a body carrying a `**Priority:** <level>` marker, the system shall validate the level against `low`, `mid`, `high`, and `urgent` before any provider call and render or preserve the marker when supplied while leaving it absent when omitted.
- AC4: When `sdw-spec import` imports a dual-layer issue body carrying a `**Priority:** <level>` marker, the system shall persist `priority: <level>` in the imported specification frontmatter, and an invalid marker shall fail closed naming the allowed levels without writing a specification or registry row.
- AC5: When `sdw-verify` or `sdw-watch-verify` authors a follow-up issue or local specification, the system shall let the orchestrator set the optional `priority` field to `low`, `mid`, `high`, or `urgent`, emit the `**Priority:**` marker on issue bodies, and persist the field on local specs while leaving omitted priority valid.
- AC6: The system shall add focused regression coverage for absent, valid, invalid, ordering, issue-create, issue-import, and verification-emission priority behavior, and all focused validation commands shall pass with exit code `0`.

## Invariants & Edge Cases

- **Producers & consumers:** `validate_spec.cjs` produces the optional `priority` enum/default; `synthesizeCanonicalSpec`, `createRemoteIssue`, `sdw-verify`, and `sdw-watch-verify` produce the issue marker and local spec frontmatter; `dualLayerImportContent` and `importRemoteSpec` consume the marker and persist `priority`; `sdw-spec list`, `spec_index.cjs`, and `spec_sync.cjs` consume the same normalized levels; `sdw-batch --loop` later consumes the imported priority in #458.
- **Ordering keys:** Priority ranking is `urgent` > `high` > `mid` > `low`; absent priority normalizes to `mid`; list ordering leaves archived rows last; issue-import prefix and slug derivation stay unchanged; marker parsing accepts one valid marker in Area 1 and absent marker leaves priority omitted.
- **Legacy data:** Existing specifications without `priority` stay valid and normalize to `mid`; existing repo specs and registry rows with `medium` migrate to `mid`; legacy high/low values remain valid; no historical specification body is rewritten beyond the priority metadata migration.
- **Multi-attempt/failure-after-success sequences:** Repeated import of the same issue deterministically yields the same priority; an invalid marker fails closed with no partial spec or registry write, and a corrected retry succeeds; repeated validation and list ordering are deterministic.

### Negative scenarios

- NS1 (AC1): `priority: critical` or `priority: medium` must fail validation naming `low`, `mid`, `high`, `urgent`, while absent priority must pass and normalize to `mid`.
- NS2 (AC2): A repository spec or registry row retaining `medium` after migration must fail the contract check, and docs naming `medium` as a valid level must fail documentation tests.
- NS3 (AC3): A structured `priority: critical` create call or body marker `**Priority:** critical` must fail before any provider call.
- NS4 (AC4): Importing a body with `**Priority:** critical` must fail closed without writing a spec file or registry row.
- NS5 (AC5): A verification-authored issue without an explicit priority must remain valid without an invented marker, while one with `urgent` must carry the marker and imported frontmatter value.
- NS6 (AC6): Any failing focused priority test, doctor, audit-skills, or authoring validation must block delivery.

### Validation commands

- `node --test tests/sdw_spec_priority.test.cjs tests/sdw_spec_issue_roundtrip.test.cjs tests/sdw_verify.test.cjs tests/sdw_watch_verify.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-rules/scripts/sdw_rules.cjs audit-skills`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: SDW memory query returned no conflicting records; evidence captured from repository inspection of spec priority validation, issue create/import, verification skill docs, existing `medium` priority usage, and focused tests.
- Fixed by this spec: n/a because this is a newly filed enhancement issue.
- Not fixed: n/a.
