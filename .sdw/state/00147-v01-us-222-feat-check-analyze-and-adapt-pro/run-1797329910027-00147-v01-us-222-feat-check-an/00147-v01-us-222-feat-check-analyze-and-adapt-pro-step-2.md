# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00147-v01-us-222-feat-check-analyze-and-adapt-pro
- **Run ID:** run-1797329910027-00147-v01-us-222-feat-check-an
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-15T10:18:31.131Z

## Harness Reload

- **Previous Slug:** 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory
- **Changed Files:**
  - `skills/sdw-memory/references/memory_protocol.md`
  - `skills/sdw-memory/scripts/backends/traps.cjs`
  - `skills/sdw-memory/scripts/backends/wsmemo.cjs`
  - `skills/sdw-memory/scripts/sdw_memory.cjs`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
  - `skills/sdw-spec/references/spec_standard.md`
  - `skills/sdw-spec/scripts/spec_creator.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
- **At Head:** 12290a8289dc53ff45e4714258d7dff5df32a47c

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Goal: Make this project officially run on Node 22.20 and later, including Node 24 and Node 26, with no upper bound, instead of the current pinned range `>=22.20.0 <23`. The work proves compatibility first, widens the declared range second, and brings every restated claim into agreement third. The 22.20 floor stays.
- **Test Plan:** Injected Node 20.x and below-floor 22.x versions: expect the fail-fast check to reject with the single actionable error line naming the declared range.
- **Target Files:**
  - `skills/sdw-retro/scripts/retro.cjs`
  - `docs/index.html`
  - `skills/sdw-run/scripts/node_version_check.cjs`
  - `references/product_guarantees.md`
  - `.github/workflows/ci.yml`
  - `tests/sdw_node_version_check.test.cjs`
  - `tests/sdw_retro.test.cjs`
  - `skills/sdw-rules/references/product_guarantees.md`
  - `scripts/build-site.cjs`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/00147-v01-us-222-feat-check-analyze-and-adapt-pro.md`
  - `tests/sdw_site.test.cjs`
  - `tests/sdw_site_interactions.test.cjs`
  - `skills/sdw-memory/scripts/sdw_memory.cjs`

## Refined Spec Snapshot

```markdown
---
id: "222"
slug: 00147-v01-us-222-feat-check-analyze-and-adapt-pro
title: "feat: check, analyze and adapt project for Node 22, 24 and 26 compatibility (22+)"
source: github
sourceIssue: 222
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/222
type: feature
status: draft
specDate: 2026-12-15
---
# Specification — feat: check, analyze and adapt project for Node 22, 24 and 26 compatibility (22+)

## Part 1 — For humans

Goal: Make this project officially run on Node 22.20 and later, including Node 24 and Node 26, with no upper bound, instead of the current pinned range `>=22.20.0 <23`. The work proves compatibility first, widens the declared range second, and brings every restated claim into agreement third. The 22.20 floor stays.

Why: Today a contributor or gate on Node 24 or 26 is either refused by the fail-fast version check that spec 00138 added, or running on an unsupported runtime. One known failure is already on record: the retro zstd multi-frame decoding passes under Node v22.23.5 and fails under Node v26.14.0, and it has stayed undiagnosed. Meanwhile Node-22-only claims have spread across docs, CI, dispatch prompts, and the constitution, so the `<23` ceiling is expiring silently with no per-major evidence to catch the next break.

User-visible change: Contributors on any supported major can run `npm test` and the `sdw-run`, `sdw-batch`, and `sdw-ship-pr` gates instead of being blocked at startup. Versions below 22.20 are still refused with a clear message. The README, FEATURES, the website, CI, and the product guarantee all name the same widened range, while `.nvmrc` keeps `22` as the recommended everyday default for a developer machine.

Scope: Inventory the version-sensitive surfaces, reproduce a compatibility matrix across Node 22.x, 24.x, and 26.x, classify and fix whatever actually breaks (including the retro zstd decoding in `skills/sdw-retro/scripts/retro.cjs`), then change `engines.node` in `package.json` to `>=22.20.0` and sync `.nvmrc`, `README.md`, `FEATURES.md`, `docs/index.html` and its generated island, `.github/workflows`, skill docs and dispatch prompts (including the spec 00122 worker-determinism contract), the `sdw-rules` product guarantee, and the constitution through normal delivery. The range stays single-sourced in `package.json`, enforced by `skills/sdw-run/scripts/node_version_check.cjs`.

Out of scope: lowering the floor below 22.20, swapping the test runner, squeezing speed out of each major for its own sake, and restructuring unrelated parts of the codebase.

Human-owned decisions: This work deliberately amends the Node 22 pin in `sdw-rules` product guarantee 7 and `references/product_guarantees.md` to a floor of 22.20 with no upper bound, updated in the same delivery so the two contracts agree; keeping `.nvmrc` at `22` as the recommended default rather than the supported range; sourcing the Node 24 leg from CI or a scratch install because Node 24 is not installed locally (only v22.23.5 and v26.14.0 are); and the disposition of the known zstd failure, fixed surgically if it is a product incompatibility, otherwise classified with a tracked follow-up. These remain parked, unconfirmed decisions for the maintainer; the implementation proceeds on the defaults recorded in Area 2.

## Part 2 — For the implementing agent

### Steps

Evidence snapshot (verified 2026-12-15): `package.json` declares `"engines": {"node": ">=22.20.0 <23"}` and a `pretest` script running `skills/sdw-run/scripts/node_version_check.cjs`; `.nvmrc` contains `22`; `.github/workflows/ci.yml`, `deploy-site.yml`, `release.yml`, and `agentic-code-review.yml` each set `node-version: 22`. The spec 00138 check reads the nearest `engines.node`, supports space-separated comparators, and accepts an injected version for tests in `tests/sdw_node_version_check.test.cjs`. The retro zstd multi-frame test (`tests/sdw_retro.test.cjs`, `zlib.zstdCompressSync`/`zstdDecompressSync` in `skills/sdw-retro/scripts/retro.cjs`) fails under Node v26.14.0 and passes under v22.23.5. Spec 00122 pinned worker determinism (Node 22, clean `NODE_TEST_CONTEXT`, `memo` PATH) in dispatch prompts.

1. Inventory version-sensitive surfaces in `package.json`, `.nvmrc`, `.github/workflows`, `skills/sdw-run/scripts/node_version_check.cjs`, and `skills/sdw-retro/scripts/retro.cjs`.
   Grep code and tests for behaviour that changed across Node 22, 24, and 26: `node:test` runner and context semantics, `node:zlib` zstd, `child_process` spawn/exec buffers and error shapes, `fs`/`fs.cp`, URL/URLPattern, global `fetch`, `crypto`, test-runner globbing (`node --test tests/*.test.cjs` shell-expanded), `process.version`/`process.features`, and `engines`-adjacent CI/workflow pins including `sdw-config check` runtime validation.
   Done when: an inventory naming each surface and its file or symbol is recorded in the delivery evidence.

2. Reproduce the compatibility matrix by running `npm test` and the `sdw-run`, `sdw-batch`, and `sdw-ship-pr` gate entry points under Node 22.x, 24.x, and 26.x.
   Keep 22.x as the green baseline. Use CI matrix legs or a scratch `nvm install 24` for the 24 leg. Record per-version pass or fail with the exact failing tests for every leg.
   Done when: per-version pass/fail evidence with exact failing test names exists for Node 22.x, 24.x, and 26.x.

3. Classify every Step 2 failure and fix product incompatibilities in `skills/sdw-retro/scripts/retro.cjs` and any affected tests, preferring APIs identical across Node 22 to 26 with minimal version branching.
   Classify each failure as (a) product incompatibility to fix, (b) test assuming old-runtime behaviour to update, or (c) environment artefact. Diagnose the retro zstd multi-frame decoding first; keep pre-existing concatenated-frame transcripts readable and treat undecodable payloads as unreadable signals, not crashes. Keep zero runtime dependencies and Node-stdlib-only `.cjs` scripts.
   Done when: every matrix failure carries a classification, product fixes land surgically, and the zstd decoding passes under Node 26 or carries an explicit classification with a tracked follow-up.

4. Widen the single-sourced range in `package.json` by changing `engines.node` to `>=22.20.0`, then confirm `skills/sdw-run/scripts/node_version_check.cjs` reads that value at the test pretest gate and every `sdw-run` verification gate.
   Change no gate code unless the matrix evidence in Steps 2 and 3 proves the check itself wrong; the check must accept 22.20 and later with no upper bound.
   Done when: `package.json` declares `>=22.20.0` and the pretest and `sdw-run` gates start under 22.x, 24.x, and 26.x while refusing below-floor versions.

5. Synchronize every restatement of the old pinned range across `.nvmrc`, `README.md`, `FEATURES.md`, `docs/index.html`, `.github/workflows`, skill docs and dispatch prompts, and `skills/sdw-rules/references/product_guarantees.md`.
   Retain `22` in `.nvmrc` as the recommended developer default; dispatch prompts name a supported Node with the pinned `.nvmrc` as the recommended default (the spec 00122 contract, updated deliberately). Regenerate the site island with `node scripts/build-site.cjs` (never hand-edit it). Amend the `sdw-rules` Node 22 product guarantee in the same delivery and update the constitution through normal delivery.
   Done when: grep evidence over the named files shows no remaining Node-22-only or `<23` claim where the widened range applies.

6. Regression-proof the widening by extending injected-version tests for the spec 00138 check in `tests/sdw_node_version_check.test.cjs` and adding CI legs for Node 22, 24, and 26.
   Cover accepted 22.20+, 24.x, and 26.x and rejected 20.x and below-floor 22.x using injected versions only, never host-dependent assertions.
   Done when: `tests/sdw_node_version_check.test.cjs` passes under each major and CI executes the test suite on Node 22, 24, and 26.

7. Verify the delivered state across all three majors, record per-version evidence in the delivery PR, and reconcile the memory trap records named in Memory Reconciliation.
   Run the full suite and the gate entry points on 22.x, 24.x, and 26.x after the widening; a leg that fails after partial success reports its exact failing tests for classification rather than aborting the remaining legs.
   Done when: the full suite is green on Node 22.x, 24.x, and 26.x, per-version evidence is in the delivery PR, and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` passes.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00147-v01-us-222-feat-check-analyze-and-adapt-pro.md`
- `export PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH"; unset NODE_TEST_CONTEXT; npm test` (Node 22 leg; run equally under nvm-switched 24.x and 26.x, or via CI legs)
- `node scripts/build-site.cjs` after any `docs/index.html` change, then `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`
- `grep -rn "22.20.0 <23" package.json .nvmrc README.md FEATURES.md docs skills .github/workflows` (expect no hits in live claims; spec history files are excluded)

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

- Imported from github as item #222; this v01 revision rewrites the legacy single-layer spec into dual-layer format (Area 1 human prose, Area 2 executor brief with the EARS criteria single-sourced there), leaving the original file untouched.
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
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |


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

- Consulted: dual-layer rewrite consult on 2026-12-15 (`node skills/sdw-memory/scripts/sdw_memory.cjs query "00147 node 22 24 26 compatibility dual-layer rewrite" --backend auto`, pinned Node v22.23.5, `NODE_TEST_CONTEXT` unset) returned 5 hints: 1 trap (`node22-pin-for-sdw-run-gates`, "Run sdw-run gates and tests under pinned Node 22, not host default Node 26"), 2 constitution hints (`area-sdw-spec.md`, `area-sdw-run.md`), 2 generic history hints (spec 00089/00090 run state), `memory-files:consult-skipped`, and `spec-memo:0 hints`. The trap confirms the pre-widening pin rationale; the evidence in this spec (spec 00138 check, known zstd failure on Node 26) supersedes it for the widened range. This matches the original 2026-12-15 consult outcome recorded for v00.
- Fixed by this spec: the Node 22 pin contract named by `node22-pin-for-sdw-run-gates`, as amended by AC5, AC6, AC7, and AC12; delivery reconciles the trap records the issue names (`node22-pin-for-sdw-run-gates`, `repo-test-suite-requires-pinned-node-22-not-the-host-default-node-26`, `node-version-pin-gates`) per the standing memory-reconciliation rule.
- Not fixed: the generic history hints and the constitution `area-sdw-run.md` current-state text remain accurate on their own surfaces; the constitution is updated through normal delivery (Step 5), not by this authoring pass. The consult outcome is recorded here; no trap was retired at authoring time.
```
