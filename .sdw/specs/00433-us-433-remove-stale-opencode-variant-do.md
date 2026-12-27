---
id: "433"
slug: 00433-us-433-remove-stale-opencode-variant-do
title: "Remove stale opencode `--variant` docs and refresh constitution after the `model#effort` fix"
source: github
sourceIssue: 433
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/433
type: feature
status: implemented
specDate: 2026-12-27
---
# Remove stale opencode `--variant` docs and refresh constitution after the `model#effort` fix

**Goal:** Update active user-facing documentation, the Product Constitution current-state prose, and related doc assertions so they describe the delivered `opencode run -m <model>#<effort>` (and `--auto` for non-interactive runner dispatch) shape instead of the removed `--variant` flag from spec `00421`.

**Why:** Post-merge `sdw-watch-verify` probing of PR #429 (spec `00421`, merge `07ba9c85`) confirmed the code and unit tests pass, but active docs and generated constitution timestamps still claim `opencode run --variant`:
- `FEATURES.md` line 19 still names `opencode run --variant`.
- `skills/sdw-run/references/orchestrator_protocol.md` line 414 still documents `opencode run [-m <model>] [--variant <effort>]`.
- `.sdw/specs/constitution/area-general.md` current-state prose (line 41) and delisted AC echo (line 297), plus rendered `docs/constitution.html` and generated `.sdw/specs/constitution/reverse-specs/00010-general.md`, still claim `--variant` for effort.
- `tests/sdw_harness_adapters.test.cjs` 00091 AC9 now only asserts `features.includes('opencode run')`, allowing the stale `--variant` text to remain.

**User-visible change:** Readers of FEATURES, the orchestrator protocol, the website constitution, and reverse-specs see the valid `-m model#effort` dispatch shape, while historical `.sdw/specs/00091-*.md` remains immutable history.

**Scope:** Active docs (`FEATURES.md`, `skills/sdw-run/references/orchestrator_protocol.md`), constitution agent-state prose and regenerated constitution/reverse-specs outputs, and the related test assertion.

**Out of scope:** Runtime code changes, historical specification files, non-OpenCode adapter docs, and config schema edits.

**Human-owned decisions:** None — keep historical specs unchanged and update only active docs, constitution current-state/generated outputs, and the doc-pinning test.

## Implementation Plan

### Prior Work Sweep

Inspected PR #429 at merge `07ba9c85`, spec `00421`, `FEATURES.md`, `skills/sdw-run/references/orchestrator_protocol.md`, `.sdw/specs/constitution/area-general.md`, `.sdw/specs/constitution/reverse-specs/00010-general.md`, `docs/constitution.html`, `scripts/build-site.cjs`, and `tests/sdw_harness_adapters.test.cjs`. Confirmed `git grep -- '--variant'` at the merge finds active stale claims outside historical `.sdw/specs/00091-*.md`, while runtime `sdw_runner.cjs` and `harness_adapters.cjs` emit `-m model#effort`; the 00091 AC9 test was loosened to `opencode run` so FEATURES drift is not caught. Queried `sdw-memory`: no conflicting trap/spec; prior issue #415 fixed a similar stale-docs class.

### Ordered Steps

1. Update active docs to the valid shape: `FEATURES.md` portable-harness row and `skills/sdw-run/references/orchestrator_protocol.md` opencode adapter line should show `opencode run -m <model>#<effort>` (noting `--auto` for non-interactive `sdw_runner.cjs` dispatch, and no `--variant` flag).
   - Done when: no active doc claims `opencode run --variant`; historical `.sdw/specs/00091-*.md` remains untouched.

2. Refresh the Product Constitution: update `.sdw/specs/constitution/area-general.md` agent-state prose and stale generated echo text for the OpenCode dispatch shape, run `node skills/sdw-project/scripts/sdw_project.cjs check --root .` cleanly, regenerate `docs/constitution.html` with `node scripts/build-site.cjs`, and regenerate `.sdw/specs/constitution/reverse-specs/00010-general.md` if that directory is retained/current.
   - Done when: active constitution bundle and rendered page contain zero stale `--variant` claims for opencode and `sdw_project check` passes.

3. Strengthen the docs assertion in `tests/sdw_harness_adapters.test.cjs` 00091 AC9 to require the `opencode run -m` / `model#effort` shape and reject `--variant` claims in FEATURES.md.
   - Done when: the targeted test fails if stale `opencode run --variant` text is reintroduced and passes on the updated docs.

4. Run the focused docs/site/constitution checks and confirm only docs, constitution, and doc-test files changed.
   - Done when: all validation commands exit `0`.

### Exact Files and Symbols

- `FEATURES.md`
- `skills/sdw-run/references/orchestrator_protocol.md`
- `.sdw/specs/constitution/area-general.md`
- `.sdw/specs/constitution.md` (if summary counts/markers need refresh)
- `.sdw/specs/constitution/reverse-specs/00010-general.md`
- `docs/constitution.html`
- `tests/sdw_harness_adapters.test.cjs` (00091 AC9 assertion + new stale-flag regression)

### Acceptance Criteria

- AC1: The system shall contain zero stale `opencode run --variant` claims in active user-facing docs (`FEATURES.md`, `skills/sdw-run/references/orchestrator_protocol.md`) and constitution current-state/generated pages while leaving historical `.sdw/specs/*.md` untouched.
- AC2: The system shall describe OpenCode dispatch in active docs as `opencode run -m <model>#<effort>` and shall mention `--auto` for non-interactive runner dispatch where applicable.
- AC3: When `node skills/sdw-project/scripts/sdw_project.cjs check --root .` and `node scripts/build-site.cjs` run, the system shall keep the constitution readable and regenerated without stale OpenCode flag claims.
- AC4: When `node --test tests/sdw_harness_adapters.test.cjs` is run, the system shall pass with assertions that reject stale `opencode run --variant` documentation and require the updated `model#effort` shape.
- AC5: When `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` and the site tests are run, the system shall pass with exit code `0`.

## Invariants & Edge Cases

- **Producers & consumers:** `FEATURES.md`, `orchestrator_protocol.md`, constitution area prose, generated reverse-specs, and `docs/constitution.html` are consumed by users and tests; `scripts/build-site.cjs` owns generated exports.
- **Ordering keys:** n/a (documentation update).
- **Legacy data:** historical `.sdw/specs/00091-*.md` and other immutable specifications keep their original wording; only active current-state docs and doc tests change.
- **Multi-attempt/failure-after-success sequences:** running `scripts/build-site.cjs` repeatedly is idempotent; reintroducing `opencode run --variant` into FEATURES or active docs makes the doc test fail.

### Negative scenarios

- NS1 (AC1): `FEATURES.md` still containing `opencode run --variant` must fail the doc assertion.
- NS2 (AC2): `orchestrator_protocol.md` still listing `--variant` for the opencode adapter must fail review/doc test.
- NS3 (AC3): `docs/constitution.html` differing from a fresh `node scripts/build-site.cjs` run must fail site freshness tests.
- NS4 (AC4): weakening the test to plain `opencode run` must no longer allow stale `--variant` text to pass.
- NS5 (AC5): editing historical `.sdw/specs/00091-*.md` instead of active docs violates immutable-history scope.

### Validation commands

- `node --test tests/sdw_harness_adapters.test.cjs`
- `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`
- `node skills/sdw-project/scripts/sdw_project.cjs check --root .`
- `node scripts/build-site.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: `sdw-memory.cjs query` during watch-verify returned no conflicting trap/spec; evidence captured from `git grep` at merge `07ba9c85` and focused test runs.
- Fixed by this spec: n/a (newly filed watch-verify follow-up issue).
- Not fixed: n/a.
