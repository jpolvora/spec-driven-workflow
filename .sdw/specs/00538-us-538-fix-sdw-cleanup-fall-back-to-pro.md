---
id: "538"
slug: 00538-us-538-fix-sdw-cleanup-fall-back-to-pro
title: "fix(sdw-cleanup): fall back to provider/id when scm-created receipt direct specSlug is missing"
source: github
sourceIssue: 538
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/538
type: bugfix
status: awaiting-approval
specDate: 2026-12-29
---

# fix(sdw-cleanup): fall back to provider/id when scm-created receipt direct specSlug is missing

**Goal:** Update `sdw-cleanup` receipt classification so an `scm-created` receipt carrying a stale `specSlug`/`slug` absent from `index.specs.md` falls through to `(provider, id)` and unique `title`/`itemTitle` resolution instead of short-circuiting to `keep`.
**Why:** In `skills/sdw-cleanup/scripts/cleanup_core.cjs`, `classifyScmCreatedReceipt()` returns `keep` as soon as a supplied `specSlug`/`slug` is missing from `index.specs.md`, bypassing the `(provider, id)` and unique `title`/`itemTitle` fallback paths delivered by spec `00535`. A receipt with a stale or renamed slug plus a valid `(provider, id)` that uniquely maps to a `completed` or `archived` specification remains stuck as `keep` clutter indefinitely.
**User-visible change:** Running `sdw-cleanup scan` classifies an `scm-created` receipt with a missing direct slug and a uniquely resolvable completed or archived `(provider, id)` or `title`/`itemTitle` as `disposable` (citing the fallback resolution and registry status), while receipts whose direct slug exists in `index.specs.md`, or whose fallback fails, is ambiguous, is pending, or is blocked by a non-terminal run, stay safely classified as `keep`.
**Scope:** Fix `classifyScmCreatedReceipt()` in `skills/sdw-cleanup/scripts/cleanup_core.cjs`, update the SCM-created receipt precedence rule in `skills/sdw-cleanup/references/cleanup_protocol.md`, and add durable regression subtests (`t.test(...)` inside an existing top-level `test()` block) covering direct-slug precedence, missing-slug fallthrough, and fail-safe `keep`/`warn` cases.
**Out of scope:** Producer writers in `spec_creator.cjs`, CLI flags or plan/apply mechanics, non-receipt classifiers, and expanding the `00434` corpus budget.
**Human-owned decisions:** Precedence rule decided explicitly: a direct `specSlug`/`slug` that resolves in `index.specs.md` is authoritative even when its registry status is `pending` (stopping before `(provider, id)` or `title`/`itemTitle`); a direct `specSlug`/`slug` absent from `index.specs.md` falls through to `(provider, id)` and then unique `title`/`itemTitle`; if those fallbacks also fail, match multiple rows (ambiguous), or resolve to a pending/blocked specification, classify `keep` and leave the file intact.

## Description

Verified during `00535` (PR #537) verification on branch `develop` (spec hash `18178a817e6b1ce92c808a3a06361efdc0bdd7fac74a8a9b89ac956bc37cc82b`):

- In `skills/sdw-cleanup/scripts/cleanup_core.cjs` (`classifyScmCreatedReceipt()`, lines 582-594), when `directSlug` (`rec.specSlug` or `rec.slug`) is non-empty and `!ctx.registry.has(directSlug)`, the function immediately returns `keep` with reason `scm-created receipt references missing specification <directSlug>`, skipping provider/id resolution (line 596) and unique title resolution (line 616).
- In an isolated temp-git fixture with registry row `| 00800 | 00800-done | ... | completed | ... | github |` and receipt `{"specSlug":"00999-missing","provider":"github","id":"800"}`, `scanProject()` classified the receipt as `keep` instead of `disposable`.
- Conversely, a receipt with an existing pending direct slug (`00802-pend`) plus a `(provider, id)` resolving to completed `00800-done` currently returns `keep`; under the decided precedence rule, an existing direct slug in `index.specs.md` remains authoritative so that conflicting case continues to classify `keep`.

## Implementation Plan

### Prior Work Sweep

- Spec `00531` introduced the centralized cleanup core in `skills/sdw-cleanup/scripts/cleanup_core.cjs` (`scanProject`, `classifyEntry`, `writePlan`, `applyPlan`).
- Spec `00535` (PR #537) added `parseRegistryMeta()` and `classifyScmCreatedReceipt()` in `skills/sdw-cleanup/scripts/cleanup_core.cjs` plus the SCM-created receipt rules in `skills/sdw-cleanup/references/cleanup_protocol.md`.
- `skills/sdw-spec/scripts/spec_creator.cjs` (`remoteIssueRecordPath`, `writeRecordedRemoteIssue`, `finalizeRecordedRemoteIssue`) is the runtime producer of `{stateDir}/scm-created/<sha256>.json` receipts (writing `provider`, `id`, `title`, `itemTitle`, `status`, `createdAt`; not modified here).
- Spec `00434` enforces a top-level test corpus ceiling of `100` files and `1,938` top-level `test()` calls (`node skills/sdw-run/scripts/conformance_tests.cjs audit --check`). Current live counts are `87` files and `1,938` top-level `test()` calls (0 headroom for new top-level `test()` calls), so all durable regression coverage for this fix must use `await t.test(...)` subtests inside an existing `async (t)` top-level `test()` block in `tests/sdw_batch.test.cjs`.

### Files & Symbols

- `skills/sdw-cleanup/scripts/cleanup_core.cjs`: `classifyScmCreatedReceipt()` (lines 565-659; modify missing-`directSlug` handling to fall through to `(provider, id)` and unique `title`/`itemTitle`, preserving authoritative existing `directSlug` precedence and returning `keep` when a missing `directSlug` fallback fails or is ambiguous), `classifyStatePath()`, `parseRegistryMeta()`, `scanProject()`.
- `skills/sdw-cleanup/references/cleanup_protocol.md`: `## Evidence Rules` bullet for **SCM-created receipts (`scm-created/*.json`)** documenting authoritative existing-slug precedence, missing-slug fallthrough to `(provider, id)` then unique `title`/`itemTitle`, `keep` on missing-slug fallback failure/ambiguity/pending/blocked, and `warn` for no-slug unresolvable/ambiguous receipts.
- `tests/sdw_batch.test.cjs`: durable product regression subtests added via `await t.test(...)` inside the existing `async (t)` top-level `test()` block (line 6926), keeping top-level `test()` count at `1,938` (≤ `1,938` ceiling) and file count at `87` (≤ `100` ceiling). No spec-scoped conformance test file is needed because receipt classification precedence is a durable external contract.

### Steps

1. Update `classifyScmCreatedReceipt()` in `skills/sdw-cleanup/scripts/cleanup_core.cjs`:
   - When `directSlug` is present and `ctx.registry.has(directSlug)` is true, set `resolvedSlug = directSlug` and `resolvedVia = \`receipt slug ${directSlug}\`` and do not run `(provider, id)` or `title`/`itemTitle` lookups.
   - When `directSlug` is present and `ctx.registry.has(directSlug)` is false, do not short-circuit immediately; allow `(provider, id)` lookup (against `(r.source, r.prefix)`) and, if `(provider, id)` yields zero matches, unique case-insensitive `title`/`itemTitle` lookup to run.
   - On ambiguous `(provider, id)` (`matches.length > 1`) or ambiguous `title`/`itemTitle` (`matches.length > 1`), stop immediately without falling through further and classify `keep` when `directSlug` was supplied (preserving `warn` when no `directSlug` was supplied).
   - When `!resolvedSlug` after all lookups, classify `keep` (citing the missing `directSlug` and failed fallback) when `directSlug` was supplied, and preserve `warn` when no `directSlug` was supplied.
   - When `resolvedSlug` resolves via fallback (or direct slug), keep existing `completed`/`archived` + `!ctx.blockingSlugs.has(resolvedSlug)` -> `disposable` (citing `resolvedVia` and registry `status` in `reason` and `evidence`), and `keep` for non-terminal or blocked rows.
   Done when: `classifyScmCreatedReceipt()` satisfies all direct-slug precedence, missing-slug fallthrough, and fail-safe `keep`/`warn` cases in temp-git fixtures.
2. Update the **SCM-created receipts (`scm-created/*.json`)** entry under `## Evidence Rules` in `skills/sdw-cleanup/references/cleanup_protocol.md` to match the exact precedence and fallthrough behavior.
   Done when: `cleanup_protocol.md` documents existing-slug authority, missing-slug fallthrough, `keep` on failed/ambiguous/pending/blocked fallback, and `warn` on no-slug unresolvable/ambiguous receipts, and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exits `0`.
3. Add durable temp-git regression subtests via `await t.test(...)` inside an existing `async (t)` top-level `test()` block in `tests/sdw_batch.test.cjs` covering `AC1`..`AC6` and `NS1`..`NS6`.
   Done when: `node --test tests/sdw_batch.test.cjs`, `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`, and `npm test` all exit `0` with top-level `test()` count ≤ `1,938` and file count ≤ `100`.

## Acceptance Criteria

- AC1: When an scm-created receipt specifies a direct `specSlug` or `slug` present in `index.specs.md`, the system shall treat that registry row as authoritative without falling through to `(provider, id)` or `title`/`itemTitle` matching.
- AC2: When an scm-created receipt specifies a direct `specSlug` or `slug` absent from `index.specs.md` and carries a `provider` and numeric `id` matching one `(source, prefix)` row in `index.specs.md`, the system shall resolve the receipt to that row.
- AC3: When an scm-created receipt specifies a direct `specSlug` or `slug` absent from `index.specs.md` and `(provider, id)` lookup is absent or yields zero matches, the system shall fall back to case-insensitive unique `title` or `itemTitle` matching against `index.specs.md`.
- AC4: When a resolved scm-created receipt matches a `completed` or `archived` registry row with no non-terminal run state referencing it, the system shall classify it as `disposable` with cited resolution and registry evidence.
- AC5: If an scm-created receipt resolves to a non-terminal or run-blocked registry row, or has a missing direct slug whose fallback yields zero or multiple matches, then the system shall classify it as `keep` without proposing deletion.
- AC6: While an scm-created receipt omits `specSlug` and `slug`, is unreadable JSON, or escapes the project root through a symlink, the system shall preserve existing `00535` classifications (`warn` for unresolvable or ambiguous no-slug receipts and escaping symlinks, `keep` for unreadable JSON) with byte-identical `scan --json` output.
- AC7: The system shall document the direct-slug precedence and missing-slug fallthrough rules in `skills/sdw-cleanup/references/cleanup_protocol.md`.

### Negative scenarios

- NS1: A receipt carrying an existing `pending` direct `specSlug` (`00802-pend`) plus a `(provider, id)` matching a `completed` specification (`00800-done`) must honor the existing direct slug and classify `keep`, never `disposable`. (AC1, AC5)
- NS2: A receipt carrying a missing direct `specSlug` (`00999-missing`) plus a `(provider, id)` resolving to a `pending` specification must classify `keep` and propose no deletion. (AC2, AC5)
- NS3: A receipt carrying a missing direct `specSlug` whose `(provider, id)` or unique `title`/`itemTitle` resolves to a `completed` specification referenced by a non-terminal run state in `ctx.blockingSlugs` must classify `keep`. (AC2, AC3, AC5)
- NS4: A receipt carrying a missing direct `specSlug` whose `(provider, id)` matches multiple registry rows must stop immediately without falling through to `title`/`itemTitle` and classify `keep`. (AC3, AC5)
- NS5: A receipt carrying a missing direct `specSlug` whose `(provider, id)` yields zero matches and whose `title`/`itemTitle` is absent, unmatched, or matches multiple registry rows must classify `keep` with no deletion proposed. (AC3, AC5)
- NS6: A receipt with no `specSlug`/`slug` that is unresolvable or ambiguous must stay `warn`, an unreadable/invalid JSON receipt must stay `keep`, and an escaping symlink under `scm-created/` must stay `warn`. (AC6)

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00538-us-538-fix-sdw-cleanup-fall-back-to-pro.md`
- `node --test tests/sdw_batch.test.cjs`
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `npm test`

## Invariants & Edge Cases

- INV1 (Producers): `skills/sdw-spec/scripts/spec_creator.cjs` (`remoteIssueRecordPath`, `writeRecordedRemoteIssue`, `finalizeRecordedRemoteIssue`) writes `{stateDir}/scm-created/<sha256>.json` containing `provider`, `id`, `title`, `itemTitle`, `body`, `status`, `url`, `state`, and `createdAt`; manual, fixture, or legacy receipts may also include `specSlug` or `slug`. `classifyScmCreatedReceipt()` reads receipts strictly read-only and never creates or mutates them. (AC1, AC2, AC3, AC6)
- INV2 (Consumers): `skills/sdw-cleanup/scripts/sdw_cleanup.cjs` (`scan`, `clean`), `skills/sdw-batch/scripts/batch_queue.cjs` (batch finish hook), `skills/sdw-run/scripts/sandbox.cjs`, and `skills/sdw-run/scripts/implementation_runner.cjs` consume `cleanup_core.cjs` exports (`scanProject`, `classifyEntry`, `writePlan`, `applyPlan`); no JSON report schema, CLI flag, or deletion gate changes, and every `disposable` entry cites its resolution path and registry status in `reason` and `evidence`. (AC4, AC5, AC6, AC7)
- INV3 (Ordering keys): Receipt resolution precedence is strictly ordered as (1) exact `specSlug`/`slug` present in `index.specs.md`, (2) `(provider, id)` matched numerically against `(source, prefix)` only when `directSlug` is absent or missing from `index.specs.md`, and (3) case-insensitive unique `title`/`itemTitle` only when `(provider, id)` yields zero matches; report entries remain sorted by project-relative POSIX path with byte-identical JSON across repeated runs, and filesystem timestamps are never consulted. (AC1, AC2, AC3, AC5, AC6)
- INV4 (Legacy data): Pre-existing receipts under `{stateDir}/scm-created/*.json` written without `specSlug`/`slug` (current `spec_creator.cjs` v2 format) or with stale/renamed `specSlug`/`slug` values classify deterministically without migrating or rewriting files on disk; malformed JSON continues failing safe to `keep`. (AC2, AC3, AC5, AC6)
- INV5 (Multi-attempt/failure-after-success sequences): A pending retry receipt lacking an `id`, a receipt resolving via fallback to a completed specification with an active non-terminal re-run in `ctx.blockingSlugs`, or a receipt whose registry row changes between `writePlan` and `applyPlan` revalidation stays `keep` (or refuses stale apply) until unblocked terminal evidence holds. (AC1, AC2, AC3, AC4, AC5)

## Out of Scope

| Feature | Reason |
|---------|--------|
| Modifying `spec_creator.cjs` receipt writers | Producer schema is stable; only `cleanup_core.cjs` read-side fallback is defective |
| Changing `sdw-cleanup` CLI flags or plan/apply gating | Plan confirmation and revalidation semantics are unaffected by receipt classification |
| Adding new top-level `test()` calls or test files | Corpus ceiling (`00434`: 1,938 top-level `test()` calls) requires `t.test()` subtests inside an existing `test()` block |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Precedence between existing direct `specSlug`/`slug` and `(provider, id)` | Existing direct slug in `index.specs.md` is authoritative even when `pending` | Explicit direct link to a live registry row must never be overridden by secondary metadata to trigger deletion | y |
| Category when a missing direct `specSlug`/`slug` fails or hits ambiguous fallback | Classify `keep` (never `disposable`) | Preserves fail-safe `keep` classification for missing-slug receipts while leaving no-slug unresolvable/ambiguous receipts as `warn` | y |
| Durable test placement under `00434` corpus ceiling | Add `await t.test(...)` subtests inside an existing `async (t)` top-level `test()` block in `tests/sdw_batch.test.cjs` | Keeps top-level count at 1,938 (≤ 1,938) and file count at 87 (≤ 100) while covering the durable product contract | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter (`type: bugfix`, `status: awaiting-approval`), two-area format, EARS ACs, mapped risks | `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00538-us-538-fix-sdw-cleanup-fall-back-to-pro.md` |
| Precedence contract decided | Direct-slug authority vs missing-slug fallthrough explicitly recorded | Human-owned decisions and Assumptions table reviewed |
| Test corpus budget verified | Live audit at 87 files / 1,938 top-level `test()` calls; subtest strategy confirmed | `node skills/sdw-run/scripts/conformance_tests.cjs audit --check` |

## Validation & Observation Notes

### Telemetry & Observable Signals

- `scanProject()` / `sdw_cleanup.cjs scan --json` entry `category`, `reason`, and `evidence` fields for each `scm-created/*.json` fixture, confirming `disposable` entries cite `resolvedVia` (`receipt (<provider>, <id>)` or `receipt title`) and registry status.
- Byte-for-byte identity of consecutive `scan --json` outputs on an unchanged temp-git repository.
- Exit code `0` from `node skills/sdw-run/scripts/conformance_tests.cjs audit --check` confirming `testCallCount <= 1938` and `fileCount <= 100`.

### Negative & Failing Test Scenarios

- NS1: Existing `pending` direct `specSlug` (`00802-pend`) with `(provider, id)` pointing to `completed` `00800-done` must classify `keep` and remain absent from `disposablePaths`.
- NS2: Missing direct `specSlug` (`00999-missing`) with `(provider, id)` pointing to `pending` spec must classify `keep` with no deletion proposed.
- NS3: Missing direct `specSlug` resolving via `(provider, id)` or unique `title`/`itemTitle` to a `completed` spec with an active non-terminal run state (`ctx.blockingSlugs`) must classify `keep`.
- NS4: Missing direct `specSlug` with ambiguous `(provider, id)` (>1 matching registry rows) and a unique matching `title` must stop at `(provider, id)` ambiguity and classify `keep`.
- NS5: Missing direct `specSlug` with unmatched `(provider, id)` and unmatched or ambiguous `title`/`itemTitle` must classify `keep`.
- NS6: No-slug unresolvable or ambiguous receipt must stay `warn`, invalid JSON receipt must stay `keep`, and escaping symlink under `scm-created/` must stay `warn`.

## Memory Reconciliation

- Consulted: `node skills/sdw-memory/scripts/sdw_memory.cjs query "sdw-cleanup classifyScmCreatedReceipt scm-created" --backend auto` returned 5 hints (`area-sdw-batch.md` constitution, `ship-pr-needs-gh-json-checks` trap, and prior run history `00172`/`00173`; `spec-memo` and `memory-files` backends were skipped in this environment); none conflict with `classifyScmCreatedReceipt()` fallback precedence.
- Fixed by this spec: n/a because no consulted memory trap governs `classifyScmCreatedReceipt()` missing-slug fallback.
- Not fixed: n/a because the only consulted trap (`ship-pr-needs-gh-json-checks`) belongs to `sdw-ship-pr`, outside `sdw-cleanup`.
