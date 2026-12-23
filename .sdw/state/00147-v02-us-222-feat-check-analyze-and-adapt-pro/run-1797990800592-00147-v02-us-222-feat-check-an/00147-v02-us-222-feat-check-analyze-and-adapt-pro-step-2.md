# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00147-v02-us-222-feat-check-analyze-and-adapt-pro
- **Run ID:** run-1797990800592-00147-v02-us-222-feat-check-an
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-23T01:53:31.145Z

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Make this project run transparently on every Node.js version from 22.20 upward (22, 24, 26 and beyond, with no upper bound) instead of the pinned `>=22.20.0 <23`: the same commands, gates, test suite, and user workflow behave identically on any supported major, with no per-version branching, no per-version configuration, and no runtime dependency changes. The declared range stays single-sourced in `package.json` `engines.node`, `.nvmrc` stays the recommended developer default (`22`), and every live claim, test, CI leg, doc, site page, agent instruction, and constitution entry agrees on the widened range. Delivery runs end to end through the normal skill lifecycle: refine/validate, feature branch, full `sdw-run`, ship PR, review convergence, merge to `develop`, and patch release.
- **Test Plan:** Mocked below-floor Node (v22.19.9 or v20.x) at pretest, `sdw-run` CLI, or `runVerificationGates`: expect exactly one actionable error line naming the range and `nvm use`, non-zero exit, and zero test files/gate work executed.
- **Target Files:**
  - `skills/sdw-run/scripts/node_version_check.cjs`
  - `tests/sdw_node_version_check.test.cjs`
  - `tests/sdw_worker_environment.test.cjs`
  - `skills/sdw-run/templates/worker-environment.md`
  - `tests/sdw_review_dry_run_parity.test.cjs`
  - `tests/sdw_project_reverse_specs.test.cjs`
  - `tests/sdw_github_actions.test.cjs`
  - `docs/index.html`
  - `skills/sdw-rules/SKILL.md`
  - `skills/sdw-rules/references/product_guarantees.md`
  - `skills/sdw-security-checks/SKILL.md`
  - `skills/sdw-code-review/scripts/sdw_code_review.cjs`
  - `tests/sdw_retro.test.cjs`
  - `docs/constitution.html`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `tests/sdw_rules.test.cjs`
  - `scripts/build-site.cjs`
  - `.sdw/state/run-1797329910027-00147-v01-feat-check-an.state.json`
  - `skills/sdw-memory/scripts/sdw_memory.cjs`
  - `.github/workflows/ci.yml`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `tests/my_test.test.cjs`
  - `tests/sdw_spec.test.cjs`
  - `skills/sdw-retro/scripts/retro.cjs`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `tests/sdw_site.test.cjs`
  - `tests/sdw_site_interactions.test.cjs`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `skills/sdw-spec/scripts/sdw_spec.cjs`
  - `.github/workflows/release.yml`
  - `.github/workflows/deploy-site.yml`
  - `.github/workflows/agentic-code-review.yml`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `$NVM_DIR/nvm.sh`
  - `22//.20//.0`

## Refined Spec Snapshot

```markdown
---
id: "222"
slug: 00147-v02-us-222-feat-check-analyze-and-adapt-pro
title: "feat: check, analyze and adapt project for Node 22, 24 and 26 compatibility (22+)"
source: github
sourceIssue: 222
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/222
type: feature
status: ready-to-implement
specDate: 2026-12-22
---
# feat: check, analyze and adapt project for Node 22, 24 and 26 compatibility (22+)

### Goal

Make this project run transparently on every Node.js version from 22.20 upward (22, 24, 26 and beyond, with no upper bound) instead of the pinned `>=22.20.0 <23`: the same commands, gates, test suite, and user workflow behave identically on any supported major, with no per-version branching, no per-version configuration, and no runtime dependency changes. The declared range stays single-sourced in `package.json` `engines.node`, `.nvmrc` stays the recommended developer default (`22`), and every live claim, test, CI leg, doc, site page, agent instruction, and constitution entry agrees on the widened range. Delivery runs end to end through the normal skill lifecycle: refine/validate, feature branch, full `sdw-run`, ship PR, review convergence, merge to `develop`, and patch release.

### Why

Issue #222 (closed `not_planned` on 2026-12-17, reopened 2026-12-22) asked for Node 22, 24, and 26 compatibility; the local spec 00147-v01 was imported but left in the retired dual-layer format (`## Part 1 — For humans` / `## Part 2 — For the implementing agent`), so it fails authoring validation and stayed unimplemented. The repo has also moved since 2026-12-15: the fail-fast check `skills/sdw-run/scripts/node_version_check.cjs` (spec 00138, PR #213) reads the declared range from `package.json` but also hardcodes `FALLBACK_RANGE = '>=22.20.0 <23'`; `tests/sdw_node_version_check.test.cjs` pins the old literal and treats Node 26 as a wrong major; `tests/sdw_worker_environment.test.cjs` and `skills/sdw-run/templates/worker-environment.md` pin dispatch prompts to "Node 22"; spec 00203's `tests/sdw_review_dry_run_parity.test.cjs` now hard-asserts `pkg.engines.node === '>=22.20.0 <23'` and host `^22.`; spec 00188's `tests/sdw_project_reverse_specs.test.cjs` asserts host `^v22.`; `tests/sdw_github_actions.test.cjs` requires `node-version: 22` in `ci.yml`; and `README.md`, `FEATURES.md`, `AGENTS.md`, `docs/index.html`, `skills/sdw-rules/SKILL.md`, `skills/sdw-rules/references/product_guarantees.md`, `skills/sdw-security-checks/SKILL.md`, `skills/sdw-code-review/scripts/sdw_code_review.cjs`, and the constitution areas still say "Node.js 22" or `>=22.20.0 <23`.

Empirical check on 2026-12-22: Node v22.23.5 and v26.14.0 are installed locally (v26 is the nvm default; v24 is not installed). Under host Node v26.14.0, `tests/sdw_retro.test.cjs` "00047 AC2: a zstd transcript is decoded frame by frame, not only its first frame" fails, and the cause is a test assumption rather than a product defect: Node 26's `zlib.zstdDecompressSync` decodes all concatenated frames in one call (`"a\nb\nc\nd\n"`), whereas Node 22 decodes only the first frame (`"a\nb\n"`), so the test's runtime-derived `firstFrameOnly` baseline equals the full count and the `reported > firstFrameOnly` assertion fails while the product's `decodeZstdFrames` output (5 lines, both frames scanned) is correct. The repo's own `sdw-run` gate refuses Node 26 at CLI entry and verification gates because of the `<23` ceiling, so a developer on the host default runtime is blocked before any compatibility evidence exists.

### User-visible change

A developer or consumer on Node 22.20+, 24.x, or 26.x runs `npm test`, `sdw-run`, and the shipped scripts without switching Node or editing configuration: the pretest gate and `sdw-run` verification gates accept any version `>=22.20.0`, and versions below 22.20 are still refused with one actionable line naming the supported range and the `nvm use` fix. `nvm use` with `.nvmrc` stays the recommended default (Node 22), not a hard ceiling. README, FEATURES, AGENTS.md, the website (`docs/index.html` and generated `docs/constitution.html`), product guarantees, dispatch prompts, the constitution, and CI all state the same widened range, and CI runs `npm test` on Node 22, 24, and 26 so a future major cannot silently break support. The delivery ships through one PR, converges reviews and required checks, merges to `develop`, and publishes the next patch release (tag `vX.Y.Z`) with refreshed changelog and site footer.

### Scope

- Inventory version-sensitive surfaces and record a per-major compatibility matrix (22.x baseline, 26.x locally; 24.x via local `nvm install 24` or CI leg), classifying and fixing actual breakages, including the Node 26 retro zstd test assumption.
- Widen `package.json` `engines.node` to `>=22.20.0`, update `node_version_check.cjs` (`FALLBACK_RANGE`, comments, error wording) and its tests, keep `.nvmrc` at `22` as recommended default, and keep the single-source check wired to `pretest` and `sdw-run` gates.
- Sync every live restatement: `AGENTS.md`, `README.md`, `FEATURES.md`, `docs/index.html` + regenerated site island/constitution page, `skills/sdw-rules/SKILL.md` + `product_guarantees.md`, `skills/sdw-security-checks/SKILL.md`, `skills/sdw-code-review/scripts/sdw_code_review.cjs`, `skills/sdw-run/templates/worker-environment.md`, `skills/sdw-run/references/orchestrator_protocol.md`, and constitution files via `sdw-project update --spec`.
- Update CI/CD: `ci.yml` test job matrix on Node 22, 24, 26; review/align the other workflow Node pins; update `tests/sdw_github_actions.test.cjs`.
- Update every test that pins Node 22 or the old range (`tests/sdw_node_version_check.test.cjs`, `tests/sdw_retro.test.cjs`, `tests/sdw_worker_environment.test.cjs`, `tests/sdw_review_dry_run_parity.test.cjs`, `tests/sdw_project_reverse_specs.test.cjs`, `tests/sdw_rules.test.cjs`, plus any newly failing matrix test).
- Ship full: `sdw-run` Step 8 PR creation/push, review convergence, merge to `develop`, then release preparation (version bump, CHANGELOG entry, regenerated site footer, tag push, release workflow verification) and issue closure.

### Out of scope

Supporting Node below 22.20, adding runtime npm dependencies, swapping the test runner, per-major behavior forks or feature detection, performance tuning per major, and refactoring unrelated subsystems.

### Human-owned decisions

- The Node 22 pin in product guarantee 7 (`sdw-rules` `SKILL.md` and `product_guarantees.md`) is amended to Node.js 22.20+ / `>=22.20.0` with no upper bound in the same delivery so the two contracts agree; historical specs and archived constitution history keep their recorded text.
- `.nvmrc` stays `22` as the recommended developer default even though the supported range has no upper bound; dispatch prompts name a supported Node with `.nvmrc` and `nvm use` as the recommended default.
- Node 24 is not installed locally at authoring time (local nvm has v22.23.5 and v26.14.0); the 24 leg is proven through a local `nvm install 24` scratch step or the CI matrix leg, and the delivery PR records which legs ran locally versus in CI.
- The Node 26 retro zstd failure is classified as a test assuming old-runtime behavior (product output correct on both 22 and 26); the fix changes the test baseline, not `decodeZstdFrames`, unless fresh matrix evidence shows a product defect.
- Other operational workflows (`release.yml`, `deploy-site.yml`, `agentic-code-review.yml`) stay on Node 22 (a supported version and the recommended default) unless analysis shows a compatibility reason to change them; `ci.yml` carries the 22/24/26 compatibility matrix.
- Release step: after merge, bump the next patch version from 0.16.9 (0.16.10 at authoring time), add the CHANGELOG entry, regenerate `docs/index.html` footer via `node scripts/build-site.cjs`, commit, tag, push, and verify the release workflow succeeds.

## Implementation Plan

### Prior Work Sweep

Tracker source: github #222 (reopened 2026-12-22). Prior specification: `00147-v01-us-222-feat-check-analyze-and-adapt-pro.md` (imported 2026-12-15, legacy dual-layer format, invalid under the canonical validator; kept untouched as history). Governing prior specs: 00138 (`00138-us-208-fix-fail-fast-when-test-and-sdw`, delivered PR #213) owns `skills/sdw-run/scripts/node_version_check.cjs` and `tests/sdw_node_version_check.test.cjs`; 00122 (`RETRO-104` worker environment determinism, template in `skills/sdw-run/templates/worker-environment.md`, contract paragraph in `orchestrator_protocol.md:219`, tests in `tests/sdw_worker_environment.test.cjs`); 00203 (`review dry-run/CI parity`, added `tests/sdw_review_dry_run_parity.test.cjs` AC8 pinning `>=22.20.0 <23` and host `^22.`, and updated `AGENTS.md` §9/§10 and `package.json` `@opencode/cli: latest`); 00147's earlier paused run state `.sdw/state/run-1797329910027-00147-v01-feat-check-an.state.json` belongs to the v01 slug and is left untouched (the v02 slug does not collide with the start guard). Memory consulted: `node skills/sdw-memory/scripts/sdw_memory.cjs query "00147 node 22 24 26 compatibility node version pin" --backend auto` (returned constitution `area-general.md`, the v01 run history, and trap `sdw-spec-import-duplicate-ac-section`, unrelated to this change; prior v01 consult recorded the Node-22-pin traps `node22-pin-for-sdw-run-gates`/`node-version-pin-gates` whose rationale this spec deliberately supersedes). Local runtime facts: nvm has v22.23.5 and v26.14.0 (default 26); Node 24 absent locally; `memo` CLI absent under Node 22 PATH.

### Architectural Design & Compatibility Invariants

- Single source of the supported range: `package.json` `engines.node` becomes `>=22.20.0`; `skills/sdw-run/scripts/node_version_check.cjs` reads it through `findDeclaredRange`, compares with `satisfiesRange`, and enforces via `assertNodeVersion` at the `package.json` `pretest` gate, the `sdw_run.cjs` CLI entry (around line 1061), and `runVerificationGates` (around line 7344). Change no gate flow beyond `FALLBACK_RANGE` (currently `'>=22.20.0 <23'`) becoming `'>=22.20.0'`, its comments, and the error wording from "pinned range" to supported range while keeping one single error line naming the range, the actual version, and `nvm use` (per `.nvmrc`). `sdw-batch`/`sdw-ship-pr` standalone entry points do not call `assertNodeVersion`; they delegate gates to `sdw-run` and stay out of this wiring change.
- Transparent compatibility: no version-branching code, no feature detection by major, no per-major configuration. Same `node --test tests/*.test.cjs`, same scripts, same behavior on every supported major; compatibility failures are fixed at the source (or test assumption corrected), not shimmed.
- `.nvmrc` remains `22` (recommended developer default) while the supported range is `>=22.20.0`. The worker-environment determinism block (`skills/sdw-run/templates/worker-environment.md`, referenced by `orchestrator_protocol.md:219` and rendered by `worker_environment.cjs`) changes from "repo-pinned Node 22 ... never use the newest installed Node" to wording that names a supported Node with `.nvmrc`/`nvm use` as the recommended default, keeping the `NODE_TEST_CONTEXT` strip and recorded `memo` skip clauses intact.
- Compatibility matrix policy: Node 22.23.5 baseline must stay green; Node 26.14.0 must pass after fixing the `tests/sdw_retro.test.cjs` runtime-derived baseline (Node 26 native `zstdDecompressSync` decodes concatenated frames; assert the fixed expected line count / frame content instead of deriving `firstFrameOnly` from the runtime); Node 24 proven via local `nvm install 24` or CI matrix leg; every other failure classified (product incompatibility, test assumption, environment artefact) and fixed identically across majors.
- CI/CD: `.github/workflows/ci.yml` `test` job gains `strategy.matrix.node-version: [22, 24, 26]` and `actions/setup-node` uses `${{ matrix.node-version }}`; keep triggers, spec validation, packaging verification. Operational workflows keep `node-version: 22` (supported recommended default) and must not claim exclusivity. `tests/sdw_github_actions.test.cjs` AC5 asserts the matrix legs 22, 24, 26 instead of a single `node-version: 22`.
- Documentation and site: every live claim of "Node.js 22 standard library only", "Node.js 22 CommonJS", or `>=22.20.0 <23` becomes the widened wording (`Node.js 22.20+` / `>=22.20.0` / "Node.js 22.20 or later") across `README.md`, `FEATURES.md`, `AGENTS.md`, `docs/index.html` static copy, `skills/sdw-rules/SKILL.md`, `skills/sdw-rules/references/product_guarantees.md`, `skills/sdw-security-checks/SKILL.md`, `skills/sdw-code-review/scripts/sdw_code_review.cjs`, `skills/sdw-run/templates/worker-environment.md`, `skills/sdw-run/references/orchestrator_protocol.md`, and constitution files; regenerate `docs/index.html` island and `docs/constitution.html` with `node scripts/build-site.cjs` (never hand-edit generated content); historical specs and archived history are out of grep scope.
- Constitution: with `constitution.enabled: true`, `sdw-ship-pr` runs `sdw-project update --spec <slug>`; verify the generated `.sdw/specs/constitution.md` and `area-*.md` "Current stack choice" lines move from `Node.js >=22.20.0 <23` to `Node.js >=22.20.0` (or the constitution hook updates them); regenerate the site constitution page after.
- Test assumption updates: `tests/sdw_node_version_check.test.cjs` `REQUIRED_RANGE` and regexes become `>=22.20.0`; accepted injected versions include `v22.20.0`, `v22.23.5`, `v22.99.0`, `v23.x`, `v24.x`, `v26.14.0`; rejected below-floor versions use `v20.x`/`v22.19.9` (existing v26/v23 wrong-major mocks and child preloads switch to a below-floor version); `tests/sdw_worker_environment.test.cjs` `assertEnvironmentBlock` regex accepts the new supported-Node wording while still requiring `.nvmrc`/`nvm use`, `NODE_TEST_CONTEXT`, and `memo`; `tests/sdw_review_dry_run_parity.test.cjs` AC8 host assertion accepts supported majors (or checks `>=22.20` injected) and expects `pkg.engines.node === '>=22.20.0'`; `tests/sdw_project_reverse_specs.test.cjs` 00188 AC6 drops the host `^v22\.` assertion; `tests/sdw_rules.test.cjs` guarantee regex matches the widened wording.
- Delivery and release: the spec is implemented on feature branch `feature/00147-v02-...`, shipped with `sdw-ship-pr --push --poll-pr --merge`, converged (0 blocking threads, required checks green) and merged to `develop`; then release bumps the patch version from 0.16.9, updates `CHANGELOG.md`, regenerates the footer, tags `v0.16.10`, pushes, and confirms the `Release and Distribution` workflow succeeds and #222 is closed.

### Ordered steps

1. **Inventory and reproduce the compatibility matrix.**
   Record every version-sensitive surface in the evidence: `package.json` (`engines.node`, `pretest`, `test`), `.nvmrc`, `skills/sdw-run/scripts/node_version_check.cjs` (`FALLBACK_RANGE`, `satisfiesRange`, `assertNodeVersion`), `skills/sdw-run/scripts/sdw_run.cjs` call sites, `skills/sdw-run/templates/worker-environment.md`, `skills/sdw-run/references/orchestrator_protocol.md:219`, `.github/workflows/{ci,release,deploy-site,agentic-code-review}.yml` node pins, docs/site/README/FEATURES/AGENTS claims, `skills/sdw-rules`, `skills/sdw-security-checks/SKILL.md`, `skills/sdw-code-review/scripts/sdw_code_review.cjs`, constitution stack lines, and every test pinning Node 22 or the old range. Run `npm test` under Node 22.23.5 (baseline green), run `node --test tests/*.test.cjs` under Node 26.14.0 with `NODE_TEST_CONTEXT` unset (record exact failing tests; observed 2026-12-22 pre-widening: broad failures such as `tests/my_test.test.cjs`, `tests/sdw_spec.test.cjs`, `tests/sdw_retro.test.cjs` are dominated by child processes inheriting Node 26 and the `<23` gate refusing them, plus the concrete `tests/sdw_retro.test.cjs` zstd test assertion; re-run after widening to isolate residual failures), and run the 24 leg via `nvm install 24` locally or record that CI will carry it. Do not modify files in this step beyond the evidence artifact.
   Done when: an inventory naming each surface and symbol, plus per-version pass/fail with exact failing test names, is recorded in the delivery evidence/PR description for 22.x, 24.x (or CI-carried note), and 26.x.

2. **Fix compatibility failures at the source (starting with Node 26 zstd test).**
   In `tests/sdw_retro.test.cjs` replace the runtime-derived `firstFrameOnly` assertion with a fixed expected count/content (5 lines, both frame run invocations found) that holds on Node 22 and 26 without depending on native concatenated-frame decoding; leave `decodeZstdFrames` in `skills/sdw-retro/scripts/retro.cjs` unchanged unless a product defect is proven. Classify every other matrix failure from step 1 and fix product incompatibilities surgically or correct test assumptions, keeping zero runtime dependencies, `.cjs` standard-library-only scripts, and no version branching.
   Done when: every matrix failure has a classification and fix, and `node --test tests/sdw_retro.test.cjs` plus the full suite pass on 22.23.5 and 26.14.0 (24 via installed leg or CI).

3. **Widen the single-sourced range and fallback.**
   Change `package.json` `engines.node` to `>=22.20.0`. In `skills/sdw-run/scripts/node_version_check.cjs` set `FALLBACK_RANGE = '>=22.20.0'`, update comments/error wording while keeping one actionable line naming the supported range, actual version, and `nvm use`. Keep `.nvmrc` as `22`. Update `tests/sdw_node_version_check.test.cjs` (`REQUIRED_RANGE`, regexes, accepted 22.20+/23/24/26 injected versions, rejected 20.x/22.19.x, child preload mocks switched to below-floor versions, existing one-line/no-test-run assertions kept) and run the node-version suite.
   Done when: `node --test tests/sdw_node_version_check.test.cjs` passes with injected cases accepting 22.20.0, 24.x, 26.x and rejecting 20.x and 22.19.9; `node skills/sdw-config/scripts/sdw_config.cjs check`-style repo validation is unaffected; `node skills/sdw-run/scripts/node_version_check.cjs` accepts supported versions and refuses below-floor.

4. **Sync docs, website, agent instructions, and product guarantees.**
   Update live claims in `README.md` (Runtime row, suite section including "targets Node.js 22" / "nvm use resolves to pinned Node 22", install/requirements wording), `FEATURES.md`, `AGENTS.md` (Prerequisites and Node pin bullet; keep the Node 22 recommended default wording where `.nvmrc` is named), `docs/index.html` static copy, `skills/sdw-rules/SKILL.md` directive 7, `skills/sdw-rules/references/product_guarantees.md` Node.js rows, `skills/sdw-security-checks/SKILL.md`, `skills/sdw-code-review/scripts/sdw_code_review.cjs` helper rewrite text, `skills/sdw-run/templates/worker-environment.md`, and `skills/sdw-run/references/orchestrator_protocol.md` worker-environment paragraph. Update `tests/sdw_worker_environment.test.cjs`, `tests/sdw_review_dry_run_parity.test.cjs`, `tests/sdw_project_reverse_specs.test.cjs`, `tests/sdw_rules.test.cjs` to match. Regenerate the site with `node scripts/build-site.cjs` (never hand-edit the island/footer) and run site tests. Verify constitution stack claims through `sdw-project update` during delivery.
   Done when: grep evidence shows no remaining live `>=22.20.0 <23` or "Node.js 22 standard library"/"Node.js 22 CommonJS" claims where the widened range applies (only historical specs/archive mentions remain), `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` passes, and `docs/index.html` was regenerated by the build script.

5. **Update CI/CD for the 22/24/26 matrix.**
   In `.github/workflows/ci.yml` give the `test` job `strategy.matrix.node-version: [22, 24, 26]` and use `${{ matrix.node-version }}` for `actions/setup-node` and the step name; keep existing triggers, authoring spec validation, `npm test`, and packaging steps intact. Inspect `release.yml`, `deploy-site.yml`, and `agentic-code-review.yml`: they may keep `node-version: 22` (supported recommended default) and must not falsely claim exclusivity; update wording/labels only where misleading. Update `tests/sdw_github_actions.test.cjs` AC5 to assert the matrix values 22, 24, 26 while keeping its other assertions.
   Done when: `ci.yml` declares the 22/24/26 matrix and `node --test tests/sdw_github_actions.test.cjs` passes.

6. **Verify the full suite and gates end to end.**
   Run authoring validation for this spec, `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`, `node skills/sdw-spec/scripts/sdw_spec.cjs sync`, `npm test` under Node 22.23.5, the full suite under Node 26.14.0, the Node 24 leg (local `nvm install 24` or CI), the `sdw-run` verification gate entry points, `node scripts/build-site.cjs` plus site tests, and grep validation for stale claims. Record per-version results in the PR/evidence without aborting remaining legs on a first failure (classify each).
   Done when: full suite green on 22.x, 24.x, and 26.x (or CI leg recorded with exact status), `sdw-rules doctor` passes, grep evidence is clean, and per-version matrix evidence is attached to the delivery PR.

7. **Ship, converge, merge, and release.**
   Run `sdw-run` Step 8 via `sdw-ship-pr --push --poll-pr --merge` (active run id and spec slug) to create the PR, converge PR review threads with explanatory comments after pushes, wait for required checks, and merge to `develop`. After merge, release: bump `package.json`/`package-lock.json` patch from 0.16.9 to next patch (0.16.10 at authoring), add the delivery entry to `CHANGELOG.md`, run `node scripts/build-site.cjs` to refresh the footer version, commit `chore(release): bump version to <version>`, create and push tag `v<version>`, and verify the `Release and Distribution` workflow succeeds; ensure issue #222 closes through the PR linkage or close it with the release comment.
   Done when: PR is MERGED with all required checks green and 0 unresolved review threads, release commit/tag pushed, release workflow succeeded, and issue #222 is closed.

### Exact files and symbols

- `package.json`: `engines.node` `>=22.20.0`, `scripts.pretest` (`skills/sdw-run/scripts/node_version_check.cjs`), `scripts.test` unchanged; `package-lock.json` for the release version bump.
- `.nvmrc`: unchanged `22` recommended default.
- `skills/sdw-run/scripts/node_version_check.cjs`: `FALLBACK_RANGE`, `parseVersion`, `satisfiesRange`, `findDeclaredRange`, `formatNodeVersionError`, `checkNodeVersion`, `assertNodeVersion`; call sites in `skills/sdw-run/scripts/sdw_run.cjs` (CLI entry ~1061, `runVerificationGates` ~7344) unchanged.
- `skills/sdw-run/templates/worker-environment.md`, `skills/sdw-run/references/orchestrator_protocol.md:219`: determinism block wording (supported Node + `.nvmrc` recommended default, NODE_TEST_CONTEXT strip, memo skip).
- `skills/sdw-rules/SKILL.md` directive 7 and `skills/sdw-rules/references/product_guarantees.md` Node.js guarantee rows; `skills/sdw-security-checks/SKILL.md`; `skills/sdw-code-review/scripts/sdw_code_review.cjs` helper-rewrite text.
- `AGENTS.md` (Prerequisites, Node pin bullet, any Node 22 claim), `README.md` (Runtime row, suite section, requirements, product claims), `FEATURES.md`, `docs/index.html` (static copy; regenerated island/footer via `node scripts/build-site.cjs`), `docs/constitution.html` regenerated.
- `.github/workflows/ci.yml` (`test` job `strategy.matrix.node-version: [22, 24, 26]`, setup-node `${{ matrix.node-version }}`); `.github/workflows/release.yml`, `.github/workflows/deploy-site.yml`, `.github/workflows/agentic-code-review.yml` reviewed for node pins/labels.
- `tests/sdw_node_version_check.test.cjs`: `REQUIRED_RANGE`, rejected/accepted injected versions, child `--require` mocks, one-line-error and no-test-run assertions.
- `tests/sdw_retro.test.cjs`: `00047 AC2` zstd frame-by-frame assertion replaced with fixed expected count/content; `skills/sdw-retro/scripts/retro.cjs` `zstdFrameOffsets`/`decodeZstdFrames` unchanged unless failure proves product defect.
- `tests/sdw_worker_environment.test.cjs` (`assertEnvironmentBlock`, prompt block assertions), `tests/sdw_review_dry_run_parity.test.cjs` AC8 host-range/engines assertions, `tests/sdw_project_reverse_specs.test.cjs` 00188 AC6 host assertion, `tests/sdw_rules.test.cjs` product-guarantee assertion, `tests/sdw_github_actions.test.cjs` AC5 matrix assertion; `tests/sdw_site.test.cjs` and `tests/sdw_site_interactions.test.cjs` kept green.
- `.sdw/specs/constitution.md` and `.sdw/specs/constitution/area-*.md` updated by `sdw-project update --spec <slug>` (stack choice `Node.js >=22.20.0`); `scripts/build-site.cjs` comment only if touched.
- Release: `CHANGELOG.md`, `package.json`, `package-lock.json`, regenerated `docs/index.html` footer, tag `v<next-patch>`.

### Acceptance Criteria

- AC1: When compatibility analysis begins, the system shall inventory version-sensitive surfaces across `node:test`, `node:zlib` zstd, `child_process`, `fs`, URL and URLPattern, global `fetch`, `crypto`, test-runner globbing, `process.version`, and CI or config Node pins.
- AC2: The system shall record per-version pass or fail with exact failing tests for `npm test` and the `sdw-run` verification gate entry points under Node 22.x, 24.x, and 26.x.
- AC3: The system shall classify every compatibility-matrix failure as a product incompatibility, a test assuming old-runtime behaviour, or an environment artefact.
- AC4: The system shall pass the full test suite under Node 22.x, 24.x, and 26.x with per-version evidence recorded in the delivery PR.
- AC5: The system shall declare `engines.node` as `>=22.20.0` in `package.json` with no upper bound and preserve the single fail-fast check read of that declared range.
- AC6: When the version check receives an injected version of 22.20 or later, including 23.x, 24.x, and 26.x, the system shall accept it.
- AC7: If an injected version is below 22.20, then the system shall reject it with the single actionable error line naming the supported range, the actual version, and the `nvm use` fix.
- AC8: When `node_version_check.cjs` falls back without an ancestor `package.json`, the system shall apply the fallback range `>=22.20.0`.
- AC9: When the delivered tree is searched for live claims of Node 22 only or `>=22.20.0 <23`, the system shall find none in package.json, README.md, FEATURES.md, AGENTS.md, docs/index.html, skills, or active CI workflows outside historical specs.
- AC10: While `.nvmrc` remains the recommended developer default, the system shall retain `22` there and dispatch prompts shall name a supported Node with `.nvmrc` and `nvm use` as the recommended default.
- AC11: When CI runs, the system shall execute `npm test` on Node 22, 24, and 26 through a matrix strategy in `.github/workflows/ci.yml`.
- AC12: The system shall update the retro zstd frame test to assert a fixed expected line count/content instead of deriving its baseline from native `zstdDecompressSync` behaviour on the host runtime.
- AC13: When the constitution is updated through delivery, the system shall record the supported stack range as `Node.js >=22.20.0` with no upper bound.
- AC14: The system shall preserve zero runtime dependencies, `.cjs` scripts using the Node standard library only, and deterministic CLI anchors.
- AC15: When the site is regenerated with `node scripts/build-site.cjs`, the system shall pass `tests/sdw_site.test.cjs` and `tests/sdw_site_interactions.test.cjs` with the regenerated island and constitution page.
- AC16: When the pretest gate or an `sdw-run` verification gate starts on a supported major, the system shall run the same tests and gates as on Node 22 without version branching or version-specific configuration.

## Invariants & Edge Cases

- Producers: `package.json` `engines.node` is the sole producer of the declared supported range; `skills/sdw-run/scripts/node_version_check.cjs` (`findDeclaredRange`, `satisfiesRange`, `assertNodeVersion`) is the sole reader/enforcer wired into `npm test` pretest and `sdw-run` CLI/verification gates; `.github/workflows/ci.yml` matrix is the CI producer of per-major test legs; `scripts/build-site.cjs` generates `docs/index.html` island/footer and `docs/constitution.html`.
- Consumers: `npm test`, `sdw-run` CLI and verification gates, contributors on Node 22.20+/24/26, CI matrix legs, `sdw-project update` constitution files, docs/README/AGENTS/FEATURES/site readers, and the release workflow consuming pushed tags; injected-version tests consume the check without host dependence.
- Ordering keys: acceptance is a floor comparison only (`>=22.20.0`, no upper bound), so ordering by version tuple decides accept/reject; no timestamps, mtime, or sequence fields apply, and ties/stale values are n/a because the check is a pure function of the injected/running version against the declared range. CI matrix legs are unordered independent evidence; release runs after merge.
- Legacy data: on-disk run state, transcripts, specs, and historical 00147-v01 files written under the Node 22 pin remain readable unchanged; widening changes only which runtimes may start gates, not persisted formats. The older paused v01 run state and historical specs stay untouched. Pre-existing concatenated zstd transcripts stay readable on every supported major; undecodable payloads remain unreadable signals, not crashes.
- Multi-attempt and failure-after-success sequences: re-running the compatibility matrix on the same checkout is idempotent (evidence recorded per attempt; no state carried between version legs except the shared checkout); a leg failing after partial success reports exact failing tests for classification rather than aborting the matrix; re-running `sdw-run resume` after a partial ship or release re-drives remaining Step 8 work without duplicating commits or tags.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00147-v02-us-222-feat-check-analyze-and-adapt-pro.md`
- `export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 22; hash -r; unset NODE_TEST_CONTEXT; npm test`
- `PATH="$HOME/.nvm/versions/node/v26.14.0/bin:$PATH" node --test tests/*.test.cjs` (Node 26 leg; Node 24 leg via `nvm install 24` or CI)
- `node --test tests/sdw_node_version_check.test.cjs tests/sdw_retro.test.cjs tests/sdw_worker_environment.test.cjs tests/sdw_review_dry_run_parity.test.cjs tests/sdw_github_actions.test.cjs tests/sdw_rules.test.cjs`
- `node scripts/build-site.cjs && node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`
- `grep -rnE "22\\.20\\.0 <23|Node\\.js 22 (standard|CommonJS)|Node 22 standard" package.json .nvmrc README.md FEATURES.md AGENTS.md docs/index.html skills .github/workflows .sdw/specs/constitution` (expect no live hits outside historical specs/archive)
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`

## Notes

- Imported from github #222; this v02 revision replaces the invalid legacy dual-layer format with the canonical title-led format, updates every fact for the 2026-12-22 repo state (FALLBACK_RANGE, 00203 parity test pins, 00122 worker-environment template, 00188 host-pin test, CI matrix), and adds the end-to-end ship/converge/merge/release sequence.
- v01 (`00147-v01-us-222-feat-check-analyze-and-adapt-pro.md`) stays on disk as history; the registry pointer moves to v02.
- Existing runtime facts: Node v22.23.5 and v26.14.0 local; Node 24 needs `nvm install 24` or CI; `memo` is absent under Node 22 in this environment (record skip, never silent).
- All helper scripts and tooling anchors stay Node.js CommonJS (`.cjs`) with standard library only; zero new runtime dependencies; portable `/` paths; deterministic CLI anchors unchanged.
- Delivery flow is end-to-end: feature branch `feature/00147-v02-...`, full `sdw-run` (no turbo), Step 8 `sdw-ship-pr --push --poll-pr --merge`, converge/merge to `develop`, then patch release bump/CHANGELOG/site footer/tag/push and release workflow verification.

## Out of Scope

| Feature | Reason |
|---|---|
| Supporting Node below 22.20 or changing the 22.20 floor | The issue widens upward only; below-floor versions stay refused |
| Runtime dependency changes or new toolchains | Product guarantee keeps zero runtime npm dependencies and Node stdlib `.cjs` |
| Per-major branching or feature detection | Transparent compatibility requires identical behavior across 22–26 |
| Rewriting tests wholesale or swapping the test runner | Adapt only what runtime variance actually breaks |
| Per-version performance tuning or unrelated refactors | Compatibility only; scope stays bounded to the widening |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Node 22 product-guarantee tension | Amend the `sdw-rules` Node 22 pin to `>=22.20.0` in the same delivery; historical specs keep their text | The issue asks for 22+ support; leaving the guarantee pinned to 22 would keep contradictory contracts | y |
| `.nvmrc` recommendation | Keep `22` as the recommended developer default after widening | Supported range and recommended default are distinct contracts; issue work plan asks this | y |
| Node 24 local availability | Prove via local `nvm install 24` scratch step or CI matrix leg; record which legs ran locally vs CI | Only v22.23.5 and v26.14.0 are installed locally at authoring time | y |
| Zstd Node 26 failure disposition | Test-assumption fix in `tests/sdw_retro.test.cjs`; leave `decodeZstdFrames` unchanged unless product defect proven | Empirical probe: Node 26 native `zstdDecompressSync` decodes concatenated frames; product output is correct on both majors | y |
| Operational workflow pins | `ci.yml` carries 22/24/26 matrix; release/deploy-site/agentic review stay Node 22 recommended default | 22 is still supported and the documented default; only the test matrix needs per-major legs | y |
| Release version | Post-merge next patch bump from 0.16.9 (`0.16.10` at authoring), CHANGELOG entry, regenerated site footer, tag push, release workflow verify | Matches prior release routine; release.yml publishes on `v*.*.*` tags | y |

## Definition of Ready (DoR)

| Row | Verification method |
|-----|---------------------|
| Canonical spec format valid | `validate_spec.cjs --mode=authoring` PASS with EARS ACs and required sections |
| Repo state verified against latest timeline | Line-cited facts in Why/Prior Work Sweep (FALLBACK_RANGE, test pins, workflow pins, docs claims, Node 26 zstd probe) |
| Baseline available | Node 22.23.5 and Node 26.14.0 installed; Node 24 leg reachable via `nvm install 24` or CI matrix |
| Scope complete for end-to-end delivery | Ordered steps cover code, tests, docs, website regeneration, AGENTS/README, CI/CD, ship/converge/merge, release |
| Memory reconciliation recorded | Memory Reconciliation section names consulted hints and superseded Node-22-pin traps |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Per-version compatibility matrix: pass/fail counts and exact failing test names for Node 22.x, 24.x, and 26.x recorded in the delivery PR/evidence.
- Injected-version tests prove acceptance of 22.20+, 23.x, 24.x, 26.x and rejection of 20.x/22.19.x with one actionable line and no test execution on rejected versions.
- `grep` evidence shows no live Node-22-only or `<23` claims; `ci.yml` shows matrix 22, 24, 26; site build stamps version and regenerates island/constitution page; release workflow run for the tag reports success.

### Negative & Failing Test Scenarios

- Mocked below-floor Node (v22.19.9 or v20.x) at pretest, `sdw-run` CLI, or `runVerificationGates`: expect exactly one actionable error line naming the range and `nvm use`, non-zero exit, and zero test files/gate work executed.
- Node 26 retro zstd test without the test-assumption fix: expect the runtime-derived `firstFrameOnly` baseline assertion to fail; after fix expect fixed 5-line count and both frame invocations found on 22 and 26.
- Full suite on Node 24.x or 26.x before fixes: expect exact failing test names per version so each is classified as product incompatibility, test assumption, or environment artefact.
- `grep` over live docs/config after widening: expect zero hits of `>=22.20.0 <23` or Node-22-only standard-library/CommonJS claims outside historical specs; a hit is a failing delivery.
- CI matrix leg failing on 24 or 26 after partial success: expect the leg's exact failing tests reported for classification, not a silent matrix skip.

## Memory Reconciliation

- Consulted: `node skills/sdw-memory/scripts/sdw_memory.cjs query "00147 node 22 24 26 compatibility node version pin" --backend auto` (pinned Node v22.23.5) returned 5 hints: constitution `area-general.md`, 00147-v01 run history (`run-1797329910027...task-1-test.prompt.md`), trap `sdw-spec-import-duplicate-ac-section` (unrelated; import-time only), and generic history. Prior v01 consult (2026-12-15) recorded the Node-22-pin traps (`node22-pin-for-sdw-run-gates`, `repo-test-suite-requires-pinned-node-22-not-the-host-default-node-26`, `node-version-pin-gates`) whose rationale this widening deliberately supersedes. Also read `.sdw/specs/00147-v01-us-222-feat-check-analyze-and-adapt-pro.md`, `node_version_check.cjs`, `worker-environment.md`, `orchestrator_protocol.md:219`, and the affected tests.
- Fixed by this spec: the Node 22 pin contract across `package.json`, `node_version_check.cjs` (`FALLBACK_RANGE`), `tests/sdw_node_version_check.test.cjs`, worker-environment prompts, docs/site/guarantees, CI matrix, and constitution stack claims; delivery reconciles/supersedes the Node-22-pin traps named above through `sdw-memory` (recording a trap/decision when the vault is reachable; under Node 22 with `memo` absent record the skip honestly).
- Not fixed: the unrelated trap `sdw-spec-import-duplicate-ac-section` (import-time behavior, out of this spec), the historical v01 spec file and paused v01 run state (untouched legacy data), and unrelated constitution `area-general.md` history text (current-state wording updates through normal delivery via `sdw-project update`).
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.r
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
