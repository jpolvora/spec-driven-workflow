---
id: null
slug: 00128-sdw-ship-pr-native-check-watch-never-ass
title: "sdw-ship-pr native check watch never associates Actions runs on gh without pr checks --json and can block unbounded on a queued run"
source: local
type: bugfix
status: implemented
specDate: 2026-12-13
---
# Specification — sdw-ship-pr native check watch never associates Actions runs on gh without pr checks --json and can block unbounded on a queued run

## Description

`GitHubProvider.watchPrChecks` (`skills/sdw-spec/scripts/providers/github.cjs`) derives Actions run ids from `gh pr checks <pr> --json name,state,link`. Current `gh` releases used with this repository reject that call (`unknown flag: --json` for `gh pr checks`), so association always yields zero run ids and the native watch always throws "no Actions run is associated with the pull request checks yet". `sdw-ship-pr` then falls back to blind 20-second polling and burns its convergence rounds before CI finishes (observed on PR #190: rounds exhausted with residual state while `test`/`review` still ran, and a later re-run sat in the confirmation settle after both checks had passed). Separately, when association does succeed, each `gh run watch <id> --exit-status` runs through `execSync` with no timeout, so a queued or never-started run (for example the remote agentic code-review run) can block the ship loop indefinitely. `checkPrStatus` already solves the flag problem (statusCheckRollup fallback, spec 00096/00099 class); this bugfix ties the native watch to that same derivation and bounds every watch execution.

### Design Intent

Native watch must wait on the same check truth the convergence loop already trusts, and every provider-side blocking call must be time-bounded so `sdw-ship-pr` always returns control to its bounded round/settle logic.

## Acceptance Criteria

- AC1: When the installed `gh` lacks `pr checks --json`, the system shall derive native-watch run ids from `checkPrStatus` rollup links and invoke `gh run watch --exit-status` for each associated Actions run.
- AC2: When a native watch exceeds its timeout (`options.timeoutMs`, default 600000), the system shall stop that watch, record `ok: false` with a timed-out reason, and return the watched list instead of blocking indefinitely.
- AC3: When no Actions run is associated with the PR checks yet, the system shall reject the watch with the descriptive no-associated-run error so the caller falls back to bounded polling.
- AC4: The system shall keep Azure DevOps on the bounded poll fallback by reporting `supportsNativeWatch() === false` in the ado provider, with no provider-side blocking watch.
- AC5: The system shall refuse unsupported SCM providers including `gitea` at the factory and config boundary, and shall document that refusal in `scm_contract.md` section 3.
- AC6: The system shall document the `timeoutMs` option in `scm_contract.md` and the bounded GitHub watch, the Azure DevOps poll fallback, and the Gitea refusal in `ship_protocol.md`.
- AC7: When the agentic code-review variant is resolved by CI, the workflow fallback, or the local dry-run helper, the system shall default it to `high` (repository variable `SDW_CODE_REVIEW_VARIANT=high` in CI).
- AC8: The system shall pass regression coverage for rollup-link association, timeout bounding, poll fallback, and the high variant default, with the full `npm test` suite green on Node 22.

## Invariants & Edge Cases

- Producers: `GitHubProvider.watchPrChecks` in `skills/sdw-spec/scripts/providers/github.cjs` produces the watched-run list; `GitHubProvider.checkPrStatus` in the same file produces the check rollup (name/state/bucket/link) it consumes; `AzureDevOpsProvider` in `skills/sdw-spec/scripts/providers/ado.cjs` inherits `supportsNativeWatch() === false` and the throwing base `watchPrChecks` from `providers/base.cjs`.
- Consumers: `sdw-ship-pr` convergence (`waitForNextRound`, confirmation settle, merge settle in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`) consumes `watchPrChecks` results and falls back to `--poll-interval` polling on rejection; `tests/sdw_ship_pr.test.cjs` native-watch suites consume both paths with fake executors.
- Ordering keys: no timestamp, mtime, or sequence selection changes; run-id derivation follows check-rollup order, deduplicated, exactly as the pre-fix link extraction did.
- Legacy data: older `gh` releases that do support `pr checks --json` keep working because `checkPrStatus` tries that path first and only falls back to statusCheckRollup on the unknown-flag error; no persisted state format changes.
- Multi-attempt and failure-after-success sequences: concurrent-push supersession handling (spec 00099 preemption windows) is untouched; a timed-out watch returns `ok: false` for that run and the caller re-reads PR state next round, so a late-finishing review run still converges on a later round; failure-after-success in run state is `n/a because` no run-state field or status transition changes.

## Notes

- Evidence: PR #190 ship runs (2026-12-13) logged `Native check watch ended (no Actions run is associated with the pull request checks yet)` while `gh pr checks` reported two checks; direct diagnosis showed `gh pr checks --json` is an unknown flag on the installed `gh`, while `gh run watch <completed-id> --exit-status` returns immediately.
- PR #190 high-effort review (2026-12-13) found the sibling instant-failure shape: per-run watch failures resolved as `ok: false` while the caller ignored the watched list, burning convergence rounds without waiting between them. Closed by falling through to the poll interval when no run was watched successfully, and by requiring `--interval` in the native-watch capability probe; a regression test covers the instantly-failing watch path. The follow-up high-effort review round found the mixed-results sibling shape (one instantly-ok run masking another run's instant watch failure); the caller now skips the poll interval only when every watched run succeeded.
- Precedent class: spec 00096 fixed the same unsupported-flag class in `checkPrStatus` (statusCheckRollup fallback); spec 00099 added the confirmation settle and terminal-pass classification this fix must not disturb.
- The hang observed by the maintainer predates the effort change from `low` to `high`: effort (AC7) is a separate requested configuration raise, not the watch fix.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Implementing a Gitea SCM provider | No Gitea provider, config value, or factory registration exists; it needs its own specification (provider, CLI mapping, contract tests, docs) |
| Implementing an Azure DevOps native watch | ADO poll fallback is bounded by rounds and settle timeouts; a provider-side blocking watch is new feature work, not this bugfix |
| Changing convergence round counts, settle windows, or preemption policy | Spec 00099 behavior is correct once the watch associates and returns; only association and bounding change |
| `llmConfig.reviewer` effort (sdw-run Step 7) | Separate role configuration, already `xhigh` in this workspace; AC7 covers only the agentic code-review workflow variant |
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00128-sdw-ship-pr-native-check-watch-never-ass |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Provider scope is GitHub plus Azure DevOps only | Fix GitHub native watch; verify ADO bounded poll fallback; document Gitea as unsupported | Factory accepts only `github`/`ado`/`none`; repo-wide search finds no Gitea implementation | Yes |
| Default watch timeout is 600000 ms per run | `options.timeoutMs` override, 600000 default, executor timeout | Test run ~2 min and review run ~1 min observed; 10 min bounds a queued run without truncating legitimate CI | Yes |
| Effort raise to `high` belongs in this bugfix delivery | Workflow fallback, dry-run helper default, docs tables, and `SDW_CODE_REVIEW_VARIANT=high` repository variable | Maintainer request 2026-12-13, delivered alongside the hang fix on PR #190 branch | Yes |
| Fix lands directly on the open PR #190 branch | Commits pushed to `feature/00127-...`, then ship convergence and merge | Maintainer ordered the full delivery sequence including merge and release | Yes |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00128-sdw-ship-pr-native-check-watch-never-ass.md` exits 0 |
| AC1 rollup association | Watch derives run ids from checkPrStatus links without `pr checks --json` | `tests/sdw_ship_pr.test.cjs` native-watch suites pass; live `watchPrChecks` against PR checks associates both runs |
| AC2 timeout bound | Executor receives `{timeout: 600000}` by default and timed-out watches return `ok: false` | New timeout-bounded native-watch test passes |
| AC3 no-run rejection | Empty association still rejects with the descriptive error and poll fallback converges | Existing watch-failure fallback test passes |
| AC4 ADO fallback | `supportsNativeWatch() === false` for ado | Existing native-watch capability test passes |
| AC5 Gitea refusal | Factory refuses `gitea`; contract section 3 documents it | `createScmProvider('gitea')` throws (existing factory contract); read-back of `scm_contract.md` |
| AC6 documentation | `timeoutMs` in contract signature; bounded watch and ADO/Gitea behavior in ship protocol | Read-back of both documents |
| AC7 high effort default | Workflow fallback, dry-run default, AGENTS/README tables say `high`; repo variable is `high` | `tests/sdw_github_actions.test.cjs` passes; `gh variable list` shows `SDW_CODE_REVIEW_VARIANT=high` |
| AC8 exhaustive suite | Full suite green on Node 22 | `npm test` before push and CI `test` check green on the pushed commits |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Deterministic command execution logs and structured console progress reports.
- Non-zero exit codes returned upon validation or verification failures.
- Ship logs must show the native watch consuming associated runs (or the explicit no-associated-run fallback) and returning within the timeout bound; convergence must end `converged` once checks pass with zero active threads.

### Negative & Failing Test Scenarios

- Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- Negative scenario: a fake executor whose `gh run watch` throws `ETIMEDOUT` must yield `ok: false` with the timed-out reason and the configured executor timeout, never an indefinite block.
