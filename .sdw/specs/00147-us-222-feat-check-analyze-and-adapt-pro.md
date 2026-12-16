---
id: "222"
slug: 00147-us-222-feat-check-analyze-and-adapt-pro
title: "feat: check, analyze and adapt project for Node 22, 24 and 26 compatibility (22+)"
source: github
sourceIssue: 222
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/222
type: feature
status: ready-to-implement
specDate: 2026-12-15
---
# Specification — feat: check, analyze and adapt project for Node 22, 24 and 26 compatibility (22+)

## Description

Check, analyze, and adapt this project to be compatible with Node.js 22, 24, and 26 (that is, `>=22.20.0` with no upper bound) instead of the current pinned range `>=22.20.0 <23`. Analysis comes first: prove the test suite and the `sdw-run` gates are green on 24 and 26, fix what actually breaks, then widen the declared range in the one place it is declared and sync every claim that restates the old range.

Spec 00138 (delivered, PR #213) added a shared fail-fast version check that reads the declared `engines.node` range from `package.json` and refuses to start the test suite or `sdw-run` gates outside it. That check deliberately single-sources the range, so widening support should flow through the test pretest gate and every `sdw-run` verification gate without code changes there. The analysis shall verify that claim rather than assume it.

Tension kept explicit: `sdw-rules` product guarantee 7 and `references/product_guarantees.md` pin Node.js 22 as the documented runtime (`Node.js 22 CommonJS`, Node 22 standard library only). This issue deliberately amends that pin to a floor of 22.20 with no upper bound, so delivery updates the guarantee text and every restatement in the same change instead of leaving two contradictory contracts.

## Evidence

- `package.json` declares `"engines": {"node": ">=22.20.0 <23"}`; `.nvmrc` pins `22`. Verified 2026-12-15: `engines.node` is `>=22.20.0 <23`, `.nvmrc` content is `22`, and `.github/workflows/ci.yml`, `deploy-site.yml`, `release.yml`, and `agentic-code-review.yml` each set `node-version: 22`.
- `skills/sdw-run/scripts/node_version_check.cjs` (spec 00138) reads the declared range from the nearest `engines.node`, with comparator support for space-separated ranges such as `>=22.20.0 <23`, and accepts an injected version for tests.
- Known version-sensitive failure already on record (spec 00138 evidence): the retro zstd multi-frame test (`tests/sdw_retro.test.cjs`, `zlib.zstdCompressSync`/`zstdDecompressSync` frame-by-frame decoding in `skills/sdw-retro/scripts/retro.cjs`) fails under host Node v26.14.0 and passes under pinned v22.23.5. One concrete incompatibility to diagnose (zlib/zstd API or behaviour change across majors).
- Locally installed runtimes at issue analysis time: v22.23.5 and v26.14.0 (nvm). Node 24 is not installed locally; CI or `nvm install 24` in a scratch step may be needed for that leg.
- Spec 00122 pinned worker-environment determinism (Node 22, clean `NODE_TEST_CONTEXT`, `memo` PATH) in dispatch prompts. Widening the supported range must update that contract deliberately, not silently.
- Docs, README, the static site, and constitution currently claim Node 22 only.

## Impact

Until the range is widened and proven, every contributor and gate on Node 24 or 26 is either blocked by the fail-fast check or running unsupported, and the one known zstd failure under Node 26 stays undiagnosed. The pinned `<23` upper bound also silently expires as 22-only claims spread across docs, CI, prompts, and constitution, with no matrix to catch the next major breaking the suite.

## Proposed fix

1. Inventory version-sensitive surfaces. Grep the codebase and tests for APIs whose behaviour changed across Node 22, 24, and 26: `node:test` runner/context semantics, `node:zlib` (zstd), `child_process` spawn/exec buffers and error shapes, `fs`/`fs.cp`, URL/URLPattern, global `fetch`, `crypto`, test-runner globbing (`node --test tests/*.test.cjs` shell-expanded), `process.version`/`process.features`, and any `engines`-adjacent CI/workflow pins (`.github/workflows/*`, `.nvmrc`, `package.json`, `sdw-config check` model/runtime validation).
2. Reproduce a compatibility matrix. Run the full suite (`npm test`, currently about 1540 tests) plus the `sdw-run`, `sdw-batch`, and `sdw-ship-pr` gate entry points under Node 22.x (baseline, must stay green), 24.x, and 26.x. Record per-version pass/fail with the exact failing tests. Classify each failure as (a) product incompatibility to fix, (b) test assuming old-runtime behaviour to update, or (c) environment artefact.
3. Fix incompatibilities surgically. Minimum code per failure class; no version-branching sprawl (prefer APIs that behave identically across 22 to 26). Keep zero runtime dependencies and Node-stdlib-only scripts.
4. Widen the declared range. Update `engines.node` to `>=22.20.0` (keeping 22.20 as the floor), and sync every claim that restates the old range: `.nvmrc` (keep `22` as the recommended developer default unless analysis says otherwise), `README.md`, `FEATURES.md`, `docs/index.html` plus the regenerated island (`node scripts/build-site.cjs`, never hand-edited), skill docs and prompts that name the pinned range (including the spec 00122 worker-determinism dispatch-prompt contract: prompts say "use a supported Node", with the pinned `.nvmrc` remaining the recommended developer default), `.github/workflows` test matrix (add 24 and 26 legs or a matrix strategy), `sdw-rules` product-guarantee text that pins Node 22, and the constitution via normal delivery.
5. Regression-proof the widening. The spec 00138 check tests must cover accepted 22.x, 24.x, and 26.x and rejected 20.x and below-floor 22.x, using injected versions (never host-dependent). CI runs at least the test suite on more than one major so a future major cannot silently re-break support.

### Design Intent

Single-source the supported range in `package.json` `engines.node` (owned by the spec 00138 check), prove compatibility empirically per major before widening, and keep `.nvmrc` as the recommended developer default even though the supported range has no upper bound. Fixes prefer cross-version-identical APIs over version branching. The `sdw-rules` Node 22 product guarantee is amended deliberately by this change, not left contradicting the widened range.

### Prior Work Sweep

Existing surfaces reviewed: `package.json` (`engines.node`, `test` script `node --test tests/*.test.cjs`), `.nvmrc`, `.github/workflows/*` Node pins, `skills/sdw-run/scripts/node_version_check.cjs` (spec 00138, PR #213, the single-sourced check this issue widens), spec 00122 (worker-environment determinism and dispatch-prompt Node pinning to revisit), `skills/sdw-retro/scripts/retro.cjs` plus `tests/sdw_retro.test.cjs` (the known zstd multi-frame failure under Node 26), `skills/sdw-rules/references/product_guarantees.md` (the Node 22 pin this spec amends), and constitution `area-sdw-run.md` (returned by the memory consult).

## Acceptance Criteria

- AC1: When compatibility analysis begins, the system shall inventory version-sensitive surfaces across `node:test`, `node:zlib` zstd, `child_process`, `fs`, URL and URLPattern, global `fetch`, `crypto`, test-runner globbing, `process.version`, and CI or config Node pins.
- AC2: When the compatibility matrix is reproduced, the system shall record per-version pass or fail with the exact failing tests for `npm test` and the `sdw-run`, `sdw-batch`, and `sdw-ship-pr` gate entry points under Node 22.x, 24.x, and 26.x.
- AC3: When a version-specific failure appears, the system shall classify each failure as a product incompatibility, a test assuming old-runtime behaviour, or an environment artefact.
- AC4: The system shall pass the full test suite under Node 22.x, 24.x, and 26.x, with per-version evidence recorded in the delivery PR.
- AC5: The system shall declare `engines.node` as `>=22.20.0` in `package.json`, keeping 22.20 as the floor with no upper bound.
- AC6: When the spec 00138 version check is exercised with injected versions, the system shall accept Node 22.20 and later, Node 24.x, and Node 26.x.
- AC7: If an injected version is below 22.20, then the system shall reject it, covering 20.x and below-floor 22.x without host dependence.
- AC8: If the retro zstd multi-frame decoding fails under Node 26, then the system shall fix it or record an explicit classification with a tracked follow-up, and shall not silently skip it.
- AC9: When the widened range is delivered, the system shall leave no doc, CI, or config claim stating Node 22 only or `<23` where the widened range applies.
- AC10: While `.nvmrc` remains the recommended developer default, the system shall retain `22` there unless analysis evidence names another default, and dispatch prompts shall name a supported Node with the pinned `.nvmrc` as the recommended default.
- AC11: When CI runs, the system shall execute the test suite on Node 22, 24, and 26 through a matrix or equivalent legs.
- AC12: When the test pretest gate or an `sdw-run` verification gate starts, the system shall read the declared range from `package.json` `engines.node` as the single source.
- AC13: The system shall preserve zero runtime dependencies, `.cjs` scripts using the Node standard library only, and deterministic CLI anchors.

## Invariants & Edge Cases

- Producers: `package.json` `engines.node` is the sole producer of the declared range; `skills/sdw-run/scripts/node_version_check.cjs` (spec 00138) is the sole reader that enforces it at the test pretest gate and `sdw-run` verification gates; `.nvmrc`, CI workflows, README, FEATURES, `docs/index.html` and its generated island, skill docs and dispatch-prompt templates, and `sdw-rules` guarantee text are restatements that must agree with that single source.
- Consumers: `npm test` (pretest gate), `sdw-run`, `sdw-batch`, and `sdw-ship-pr` gate entry points, local contributors on any supported major, and CI matrix legs on 22, 24, and 26 consume the range; injected-version tests consume the check without host dependence.
- Ordering keys: acceptance is a floor comparison only (`>=22.20.0`, no upper bound), so ordering by version tuple decides accept or reject; no timestamps, mtimes, or sequence fields apply, so ties and stale values are n/a because the range check is a pure function of the injected or running version against `engines.node`.
- Legacy data: on-disk run state, transcripts, and specs written under the Node 22 pin are read the same way after widening, because widening changes only which runtimes may start gates, not any persisted format; the retro zstd transcript decoding must keep reading pre-existing concatenated-frame files and treat undecodable payloads as unreadable signals, not crashes.
- Multi-attempt and failure-after-success sequences: a gate that starts green on 22 and fails on 26 after partial success reports the exact failing tests for classification rather than aborting the matrix; re-running the matrix on the same checkout is idempotent (evidence recorded per attempt, no state carried between version legs except the shared checkout); read-only inputs are all source files, which the analysis reads without mutation until the fix step.

## Notes

- Imported from github as item #222; rewritten 2026-12-15 to the current spec standard (EARS criteria in sketch and work-plan order, filled invariants, final Memory Reconciliation section).
- Spec 00138 (`00138-us-208-fix-fail-fast-when-test-and-sdw`, delivered PR #213) owns the single-sourced version check this issue widens; spec 00122 owns the worker-determinism dispatch-prompt pinning that AC10 revisits.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.
- Zero new runtime dependencies; portable `/` paths; deterministic CLI anchors unchanged.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Dropping the 22.20 floor or supporting Node <22 | The issue widens upward only; the floor stays at 22.20 |
| Rewriting tests wholesale for a new runner | Adapt only what version variance breaks across 22 to 26 |
| Performance tuning per version | Compatibility only; no per-major optimisation |
| Unrelated architecture refactoring | Scope is strictly bounded to Node 22/24/26 compatibility for this widening |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |
| Node 22 product-guarantee tension | This spec deliberately amends the `sdw-rules` Node 22 pin to a `>=22.20.0` floor with no upper bound, updating guarantee text in the same delivery | The issue explicitly asks for 22+ support; leaving the guarantee pinned to 22 would keep two contradictory contracts | n |
| `.nvmrc` recommendation | Keep `22` as the recommended developer default after widening | Matches the issue work plan; supported range and recommended default are different contracts | n |
| Node 24 local availability | Use CI matrix legs or a scratch `nvm install 24` for the 24 leg | Node 24 is not installed locally at analysis time (only v22.23.5 and v26.14.0) | n |
| Zstd failure disposition | Fix surgically if the cause is a product incompatibility; otherwise classify with a tracked follow-up | AC8 forbids silently skipping the known Node 26 failure either way | n |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |
| Baseline matrix | Node 22.x baseline is green before any widening | `npm test` under pinned Node 22 recorded per version |
| Version legs available | Node 24.x and 26.x runtimes reachable locally or in CI | `nvm install 24` scratch step or CI matrix leg evidence |

## Validation & Observation Notes

### Telemetry & Observable Signals

- The compatibility matrix records per-version pass or fail with exact failing test names for Node 22.x, 24.x, and 26.x, and that evidence lands in the delivery PR.
- `node skills/sdw-run/scripts/node_version_check.cjs` behaviour is observable through injected-version tests: accepted 22.20+, 24.x, 26.x and rejected below-floor versions, with no host dependence.
- Grep evidence shows no remaining Node-22-only or `<23` claim where the widened range applies; CI runs show 22, 24, and 26 legs.

### Negative & Failing Test Scenarios

- Injected Node 20.x and below-floor 22.x versions: expect the fail-fast check to reject with the single actionable error line naming the declared range.
- Retro zstd multi-frame transcript under Node 26: expect frame-by-frame decoding to pass, or an explicit classified failure with a tracked follow-up, never a silent skip.
- Full suite on Node 24.x or 26.x before fixes: expect failing tests named per version so each is classified as product incompatibility, test assumption, or environment artefact.
- A gate started under an unsupported version: expect refusal before any test or verification step runs, exit non-zero.

## Memory Reconciliation

- Consulted: required consult on 2026-12-15 (`node skills/sdw-memory/scripts/sdw_memory.cjs query "00147 node 22 24 26 compatibility engines nvmrc" --backend auto`, pinned Node v22.23.5, `NODE_TEST_CONTEXT` unset) returned 5 hints: 1 trap (`node22-pin-for-sdw-run-gates`, "Run sdw-run gates and tests under pinned Node 22, not host default Node 26"), 2 constitution hints (`area-sdw-run.md`), 2 generic history hints (spec 00084 fix-round prompts), `memory-files:consult-skipped`, and `spec-memo:0 hints`. The trap confirms the pre-widening pin rationale; the evidence in this spec (spec 00138 check, known zstd failure on Node 26) supersedes it for the widened range.
- Fixed by this spec: the Node 22 pin contract named by `node22-pin-for-sdw-run-gates`, as amended by AC5, AC6, AC7, and AC12; delivery reconciles the trap records the issue names (`node22-pin-for-sdw-run-gates`, `repo-test-suite-requires-pinned-node-22-not-the-host-default-node-26`, `node-version-pin-gates`) per the standing memory-reconciliation rule.
- Not fixed: the generic spec 00084 history hints and the constitution `area-sdw-run.md` current-state text remain accurate on their own surfaces; the constitution is updated through normal delivery (Proposed fix step 4), not by this authoring pass. The consult outcome is recorded here; no trap was retired at authoring time.
