# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00147-v02-us-222-feat-check-analyze-and-adapt-pro
- **Run ID:** run-1797990800592-00147-v02-us-222-feat-check-an
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Fallback Reason:** no-worktrees
- **Generated At:** 2026-12-23T01:56:52.147Z

## Complexity Analysis

- **Level:** standard
- **Acceptance Criteria Count:** 6
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00147-v02-us-222-feat-check-analyze-and-adapt-pro — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | `tests/sdw_node_version_check.test.cjs`<br>`tests/sdw_worker_environment.test.cjs`<br>`tests/sdw_review_dry_run_parity.test.cjs`<br>`tests/sdw_project_reverse_specs.test.cjs`<br>`tests/sdw_retro.test.cjs`<br>`tests/sdw_rules.test.cjs`<br>`tests/my_test.test.cjs`<br>`tests/sdw_spec.test.cjs` |
| task-1-impl | 00147-v02-us-222-feat-check-analyze-and-adapt-pro — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `skills/sdw-run/scripts/node_version_check.cjs`<br>`skills/sdw-run/templates/worker-environment.md`<br>`docs/index.html`<br>`skills/sdw-rules/SKILL.md`<br>`skills/sdw-rules/references/product_guarantees.md`<br>`skills/sdw-security-checks/SKILL.md`<br>`skills/sdw-code-review/scripts/sdw_code_review.cjs`<br>`docs/constitution.html`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`scripts/build-site.cjs`<br>`.sdw/state/run-1797329910027-00147-v01-feat-check-an.state.json`<br>`skills/sdw-memory/scripts/sdw_memory.cjs`<br>`.github/workflows/ci.yml`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-retro/scripts/retro.cjs`<br>`skills/sdw-config/scripts/sdw_config.cjs`<br>`skills/sdw-rules/scripts/sdw_rules.cjs`<br>`skills/sdw-spec/scripts/sdw_spec.cjs`<br>`.github/workflows/release.yml`<br>`.github/workflows/deploy-site.yml`<br>`.github/workflows/agentic-code-review.yml`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`$NVM_DIR/nvm.sh`<br>`22//.20//.0` |
| task-2-test | 00147-v02-us-222-feat-check-analyze-and-adapt-pro — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5, AC6 | `tests/sdw_github_actions.test.cjs`<br>`tests/my_test.test.cjs`<br>`tests/sdw_spec.test.cjs`<br>`tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-2-impl | 00147-v02-us-222-feat-check-analyze-and-adapt-pro — Workflows & Integration | task-2-test | AC4, AC5, AC6 | `skills/sdw-run/scripts/node_version_check.cjs`<br>`skills/sdw-run/templates/worker-environment.md`<br>`docs/index.html`<br>`skills/sdw-rules/SKILL.md`<br>`skills/sdw-rules/references/product_guarantees.md`<br>`skills/sdw-security-checks/SKILL.md`<br>`skills/sdw-code-review/scripts/sdw_code_review.cjs`<br>`docs/constitution.html`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`scripts/build-site.cjs`<br>`.sdw/state/run-1797329910027-00147-v01-feat-check-an.state.json`<br>`skills/sdw-memory/scripts/sdw_memory.cjs`<br>`.github/workflows/ci.yml`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-retro/scripts/retro.cjs`<br>`skills/sdw-config/scripts/sdw_config.cjs`<br>`skills/sdw-rules/scripts/sdw_rules.cjs`<br>`skills/sdw-spec/scripts/sdw_spec.cjs`<br>`.github/workflows/release.yml`<br>`.github/workflows/deploy-site.yml`<br>`.github/workflows/agentic-code-review.yml`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`$NVM_DIR/nvm.sh`<br>`22//.20//.0` |
| task-3-impl | 00147-v02-us-222-feat-check-analyze-and-adapt-pro — Ordered Step 4 | task-2-impl | all | `README.md`<br>`FEATURES.md`<br>`AGENTS.md`<br>`docs/index.html`<br>`skills/sdw-rules/SKILL.md`<br>`skills/sdw-rules/references/product_guarantees.md`<br>`skills/sdw-security-checks/SKILL.md`<br>`skills/sdw-code-review/scripts/sdw_code_review.cjs`<br>`skills/sdw-run/templates/worker-environment.md`<br>`skills/sdw-run/references/orchestrator_protocol.md` |
| task-4-impl | 00147-v02-us-222-feat-check-analyze-and-adapt-pro — Exact Files Overflow | task-3-impl | all | `package.json`<br>`package-lock.json`<br>`.sdw/specs/constitution.md`<br>`CHANGELOG.md` |

## Exact Files Coverage

| Path | Assigning Tasks | Status | Waiver Reason |
|---|---|---|---|
| `package.json` | task-4-impl | assigned | - |
| `package-lock.json` | task-4-impl | assigned | - |
| `skills/sdw-run/scripts/node_version_check.cjs` | task-1-impl, task-2-impl | assigned | - |
| `skills/sdw-run/scripts/sdw_run.cjs` | task-1-impl, task-2-impl | assigned | - |
| `skills/sdw-run/templates/worker-environment.md` | task-1-impl, task-2-impl, task-3-impl | assigned | - |
| `skills/sdw-rules/SKILL.md` | task-1-impl, task-2-impl, task-3-impl | assigned | - |
| `skills/sdw-rules/references/product_guarantees.md` | task-1-impl, task-2-impl, task-3-impl | assigned | - |
| `skills/sdw-security-checks/SKILL.md` | task-1-impl, task-2-impl, task-3-impl | assigned | - |
| `skills/sdw-code-review/scripts/sdw_code_review.cjs` | task-1-impl, task-2-impl, task-3-impl | assigned | - |
| `AGENTS.md` | task-3-impl | assigned | - |
| `README.md` | task-3-impl | assigned | - |
| `FEATURES.md` | task-3-impl | assigned | - |
| `docs/index.html` | task-1-impl, task-2-impl, task-3-impl | assigned | - |
| `docs/constitution.html` | task-1-impl, task-2-impl | assigned | - |
| `.github/workflows/ci.yml` | task-1-impl, task-2-impl | assigned | - |
| `.github/workflows/release.yml` | task-1-impl, task-2-impl | assigned | - |
| `.github/workflows/deploy-site.yml` | task-1-impl, task-2-impl | assigned | - |
| `.github/workflows/agentic-code-review.yml` | task-1-impl, task-2-impl | assigned | - |
| `tests/sdw_node_version_check.test.cjs` | task-1-test | assigned | - |
| `tests/sdw_retro.test.cjs` | task-1-test | assigned | - |
| `skills/sdw-retro/scripts/retro.cjs` | task-1-impl, task-2-impl | assigned | - |
| `tests/sdw_worker_environment.test.cjs` | task-1-test | assigned | - |
| `tests/sdw_review_dry_run_parity.test.cjs` | task-1-test | assigned | - |
| `tests/sdw_project_reverse_specs.test.cjs` | task-1-test | assigned | - |
| `tests/sdw_rules.test.cjs` | task-1-test | assigned | - |
| `tests/sdw_github_actions.test.cjs` | task-2-test | assigned | - |
| `tests/sdw_site.test.cjs` | task-2-test | assigned | - |
| `tests/sdw_site_interactions.test.cjs` | task-2-test | assigned | - |
| `.sdw/specs/constitution.md` | task-4-impl | assigned | - |
| `scripts/build-site.cjs` | task-1-impl, task-2-impl | assigned | - |
| `CHANGELOG.md` | task-4-impl | assigned | - |

## Ordered-step Coverage

| Step | Covering Task | Reason |
|---|---|---|
| 1 | task-1-impl | - |
| 2 | task-1-test | - |
| 3 | task-1-impl | - |
| 4 | task-3-impl | - |
| 5 | task-1-impl | - |
| 6 | task-1-impl | - |
| 7 | task-4-impl | - |

## Task Context Prompts

### Context Prompt: `00147-task-1-test` — 00147-v02-us-222-feat-check-analyze-and-adapt-pro — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00147-v02-us-222-feat-check-analyze-and-adapt-pro". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When the version check receives any injected Node version of 22.20.0 or later, including 22.x, 23.x, 24.x, and 26.x, the system shall accept it through `package.json` `engines.node` `>=22.20.0` and the fallback range `>=22.20.0` with no host dependence.
- AC2: If an injected Node version is below 22.20.0, then the system shall reject it with one actionable error line naming the supported range, the actual version, and the `nvm use` fix while running zero tests or gate work.
- AC3: The system shall pass the full test suite and `sdw-run` verification gate entry points under Node 22.x, 24.x, and 26.x with per-version evidence in the delivery PR and `tests/sdw_retro.test.cjs` asserting a fixed expected zstd line count and content instead of a host-derived native baseline.

Architectural Approach:
Make this project run transparently on every Node.js version from 22.20 upward (22, 24, 26 and beyond, with no upper bound) instead of the pinned `>=22.20.0 <23`: the same commands, gates, test suite, and user workflow behave identically on any supported major, with no per-version branching, no per-version configuration, and no runtime dependency changes. The declared range stays single-sourced in `package.json` `engines.node`, `.nvmrc` stays the recommended developer default (`22`), and every live claim, test, CI leg, doc, site page, agent instruction, and constitution entry agrees on the widened range. Delivery runs end to end through the normal skill lifecycle: refine/validate, feature branch, full `sdw-run`, ship PR, review convergence, merge to `develop`, and patch release.

Test Plan:
Mocked below-floor Node (v22.19.9 or v20.x) at pretest, `sdw-run` CLI, or `runVerificationGates`: expect exactly one actionable error line naming the range and `nvm use`, non-zero exit, and zero test files/gate work executed.
```

### Context Prompt: `00147-task-1-impl` — 00147-v02-us-222-feat-check-analyze-and-adapt-pro — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00147-v02-us-222-feat-check-analyze-and-adapt-pro". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When the version check receives any injected Node version of 22.20.0 or later, including 22.x, 23.x, 24.x, and 26.x, the system shall accept it through `package.json` `engines.node` `>=22.20.0` and the fallback range `>=22.20.0` with no host dependence.
- AC2: If an injected Node version is below 22.20.0, then the system shall reject it with one actionable error line naming the supported range, the actual version, and the `nvm use` fix while running zero tests or gate work.
- AC3: The system shall pass the full test suite and `sdw-run` verification gate entry points under Node 22.x, 24.x, and 26.x with per-version evidence in the delivery PR and `tests/sdw_retro.test.cjs` asserting a fixed expected zstd line count and content instead of a host-derived native baseline.

Architectural Approach:
Make this project run transparently on every Node.js version from 22.20 upward (22, 24, 26 and beyond, with no upper bound) instead of the pinned `>=22.20.0 <23`: the same commands, gates, test suite, and user workflow behave identically on any supported major, with no per-version branching, no per-version configuration, and no runtime dependency changes. The declared range stays single-sourced in `package.json` `engines.node`, `.nvmrc` stays the recommended developer default (`22`), and every live claim, test, CI leg, doc, site page, agent instruction, and constitution entry agrees on the widened range. Delivery runs end to end through the normal skill lifecycle: refine/validate, feature branch, full `sdw-run`, ship PR, review convergence, merge to `develop`, and patch release.

Test Plan:
Mocked below-floor Node (v22.19.9 or v20.x) at pretest, `sdw-run` CLI, or `runVerificationGates`: expect exactly one actionable error line naming the range and `nvm use`, non-zero exit, and zero test files/gate work executed.
```

### Context Prompt: `00147-task-2-test` — 00147-v02-us-222-feat-check-analyze-and-adapt-pro — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00147-v02-us-222-feat-check-analyze-and-adapt-pro". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: When CI runs, the system shall execute `npm test` on Node 22, 24, and 26 through a matrix strategy in `.github/workflows/ci.yml` asserted by `tests/sdw_github_actions.test.cjs` while operational workflows keep the supported recommended default Node 22.
- AC5: While `.nvmrc` remains `22` as the recommended developer default, the system shall state the widened `>=22.20.0` range consistently across AGENTS.md, README.md, FEATURES.md, docs/index.html regenerated by `node scripts/build-site.cjs`, docs/constitution.html, skills docs and prompts, product guarantees, and constitution stack claims without live `>=22.20.0 <23` or Node-22-only claims remaining, verified by `tests/sdw_site.test.cjs` and `tests/sdw_site_interactions.test.cjs`.
- AC6: The system shall preserve zero runtime dependencies, `.cjs` standard-library-only scripts, deterministic CLI anchors, and version-agnostic test assertions across Node 22, 24, and 26 without per-version branching or version-specific configuration.

Architectural Approach:
Make this project run transparently on every Node.js version from 22.20 upward (22, 24, 26 and beyond, with no upper bound) instead of the pinned `>=22.20.0 <23`: the same commands, gates, test suite, and user workflow behave identically on any supported major, with no per-version branching, no per-version configuration, and no runtime dependency changes. The declared range stays single-sourced in `package.json` `engines.node`, `.nvmrc` stays the recommended developer default (`22`), and every live claim, test, CI leg, doc, site page, agent instruction, and constitution entry agrees on the widened range. Delivery runs end to end through the normal skill lifecycle: refine/validate, feature branch, full `sdw-run`, ship PR, review convergence, merge to `develop`, and patch release.

Test Plan:
Mocked below-floor Node (v22.19.9 or v20.x) at pretest, `sdw-run` CLI, or `runVerificationGates`: expect exactly one actionable error line naming the range and `nvm use`, non-zero exit, and zero test files/gate work executed.
```

### Context Prompt: `00147-task-2-impl` — 00147-v02-us-222-feat-check-analyze-and-adapt-pro — Workflows & Integration

```markdown
You are implementing Task 2 for "00147-v02-us-222-feat-check-analyze-and-adapt-pro". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: When CI runs, the system shall execute `npm test` on Node 22, 24, and 26 through a matrix strategy in `.github/workflows/ci.yml` asserted by `tests/sdw_github_actions.test.cjs` while operational workflows keep the supported recommended default Node 22.
- AC5: While `.nvmrc` remains `22` as the recommended developer default, the system shall state the widened `>=22.20.0` range consistently across AGENTS.md, README.md, FEATURES.md, docs/index.html regenerated by `node scripts/build-site.cjs`, docs/constitution.html, skills docs and prompts, product guarantees, and constitution stack claims without live `>=22.20.0 <23` or Node-22-only claims remaining, verified by `tests/sdw_site.test.cjs` and `tests/sdw_site_interactions.test.cjs`.
- AC6: The system shall preserve zero runtime dependencies, `.cjs` standard-library-only scripts, deterministic CLI anchors, and version-agnostic test assertions across Node 22, 24, and 26 without per-version branching or version-specific configuration.

Architectural Approach:
Make this project run transparently on every Node.js version from 22.20 upward (22, 24, 26 and beyond, with no upper bound) instead of the pinned `>=22.20.0 <23`: the same commands, gates, test suite, and user workflow behave identically on any supported major, with no per-version branching, no per-version configuration, and no runtime dependency changes. The declared range stays single-sourced in `package.json` `engines.node`, `.nvmrc` stays the recommended developer default (`22`), and every live claim, test, CI leg, doc, site page, agent instruction, and constitution entry agrees on the widened range. Delivery runs end to end through the normal skill lifecycle: refine/validate, feature branch, full `sdw-run`, ship PR, review convergence, merge to `develop`, and patch release.

Test Plan:
Mocked below-floor Node (v22.19.9 or v20.x) at pretest, `sdw-run` CLI, or `runVerificationGates`: expect exactly one actionable error line naming the range and `nvm use`, non-zero exit, and zero test files/gate work executed.
```

### Context Prompt: `00147-task-3-impl` — 00147-v02-us-222-feat-check-analyze-and-adapt-pro — Ordered Step 4

```markdown
You are implementing ordered step 4 for "00147-v02-us-222-feat-check-analyze-and-adapt-pro". Satisfy the ordered-step deliverable without modifying test files:

Ordered-step deliverable (step 4): **Sync docs, website, agent instructions, and product guarantees.** Update live claims in `README.md` (Runtime row, suite section including "targets Node.js 22" / "nvm use resolves to pinned Node 22", install/requirements wording), `FEATURES.md`, `AGENTS.md` (Prerequisites and Node pin bullet; keep the Node 22 recommended default wording where `.nvmrc` is named), `docs/index.html` static copy, `skills/sdw-rules/SKILL.md` directive 7, `skills/sdw-rules/references/product_guarantees.md` Node.js rows, `skills/sdw-security-checks/SKILL.md`, `skills/sdw-code-review/scripts/sdw_code_review.cjs` helper rewrite text, `skills/sdw-run/templates/worker-environment.md`, and `skills/sdw-run/references/orchestrator_protocol.md` worker-environment paragraph. Update `tests/sdw_worker_environment.test.cjs`, `tests/sdw_review_dry_run_parity.test.cjs`, `tests/sdw_project_reverse_specs.test.cjs`, `tests/sdw_rules.test.cjs` to match. Regenerate the site with `node scripts/build-site.cjs` (never hand-edit the island/footer) and run site tests. Verify constitution stack claims through `sdw-project update` during delivery. Done when: grep evidence shows no remaining live `>=22.20.0 <23` or "Node.js 22 standard library"/"Node.js 22 CommonJS" claims where the widened range applies (only historical specs/archive mentions remain), `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` passes, and `docs/index.html` was regenerated by the build script.

Architectural Approach:
Make this project run transparently on every Node.js version from 22.20 upward (22, 24, 26 and beyond, with no upper bound) instead of the pinned `>=22.20.0 <23`: the same commands, gates, test suite, and user workflow behave identically on any supported major, with no per-version branching, no per-version configuration, and no runtime dependency changes. The declared range stays single-sourced in `package.json` `engines.node`, `.nvmrc` stays the recommended developer default (`22`), and every live claim, test, CI leg, doc, site page, agent instruction, and constitution entry agrees on the widened range. Delivery runs end to end through the normal skill lifecycle: refine/validate, feature branch, full `sdw-run`, ship PR, review convergence, merge to `develop`, and patch release.

Test Plan:
Mocked below-floor Node (v22.19.9 or v20.x) at pretest, `sdw-run` CLI, or `runVerificationGates`: expect exactly one actionable error line naming the range and `nvm use`, non-zero exit, and zero test files/gate work executed.
```

### Context Prompt: `00147-task-4-impl` — 00147-v02-us-222-feat-check-analyze-and-adapt-pro — Exact Files Overflow

```markdown
You are implementing the declared Exact files assigned to the overflow task for "00147-v02-us-222-feat-check-analyze-and-adapt-pro": package.json, package-lock.json, .sdw/specs/constitution.md, CHANGELOG.md

Architectural Approach:
Make this project run transparently on every Node.js version from 22.20 upward (22, 24, 26 and beyond, with no upper bound) instead of the pinned `>=22.20.0 <23`: the same commands, gates, test suite, and user workflow behave identically on any supported major, with no per-version branching, no per-version configuration, and no runtime dependency changes. The declared range stays single-sourced in `package.json` `engines.node`, `.nvmrc` stays the recommended developer default (`22`), and every live claim, test, CI leg, doc, site page, agent instruction, and constitution entry agrees on the widened range. Delivery runs end to end through the normal skill lifecycle: refine/validate, feature branch, full `sdw-run`, ship PR, review convergence, merge to `develop`, and patch release.

Test Plan:
Mocked below-floor Node (v22.19.9 or v20.x) at pretest, `sdw-run` CLI, or `runVerificationGates`: expect exactly one actionable error line naming the range and `nvm use`, non-zero exit, and zero test files/gate work executed.
```

