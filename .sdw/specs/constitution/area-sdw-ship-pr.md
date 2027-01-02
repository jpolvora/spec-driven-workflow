# Area — sdw-ship-pr
<!-- sdw-constitution:managed area:sdw-ship-pr -->
<!-- sdw-constitution:agent-state area:sdw-ship-pr -->
<!-- synthesized-through: 582 -->
## Current state

`sdw-ship-pr` owns the delivery tail for SDW: pre-PR verification gates, dirty worktree selection, remote branch publishing, pull-request creation or reuse, check watching and review-thread convergence, optional settle-gated merging, and delivery state persistence. It runs standalone or as the `sdw-run` Step 8 delegate, forwarding `--run-id` and `--spec` into its verification board, pull-request body, and run-state updates.

Before publishing, `sdw-ship-pr` evaluates configured commands, build/test gates, security scans, run-state readiness, discovered consumer prepare obligations, and—when `constitution.enabled` is `true`—updates the product constitution and blocks shipping on post-fold drift. When `dirty-plan` identifies a dirty working tree, the host agent selects session-owned files into an approved list so unrelated edits stay untouched and paths under `stateDir` are reserved strictly for the optional complement commit.

When publishing to `github` or `ado`, `sdw-ship-pr` first inspects existing pull-request state across all states so an already-merged pull request matching current `HEAD` exits cleanly without redundant gates or duplicate creation, while an open pull request for the same head and base always takes precedence over a historical merged row. Generated pull-request bodies include a bounded, spec-derived delivery summary (never truncated mid-sentence and regenerated on PR reuse/push), closing-keyword verification, and optional turbo or state-artifacts disclosures.

During convergence, `sdw-ship-pr` waits for CI checks to start and finish using bounded native watching on GitHub (falling back to bounded polling when no Actions run associates or on timeout) and bounded polling on Azure DevOps. It retrieves full review threads with complete multi-line comments for both operators and `sdw-fixer`, resolves addressed threads only after pushing fixes using canonical model attribution, handles superseded pushes within a preemption budget, and—only when `--merge` / `--allow-merge` is requested—waits for required checks to settle before issuing a single merge attempt. Post-merge local branch cleanup verifies the local ref with `git show-ref --verify --quiet refs/heads/<head>` before running `git branch -D <head>`, treating an already-absent branch as a clean no-op.

## Architecture & stack

- Current stack choice: Node.js >=22.20.0 with CommonJS `.cjs` modules and standard-library APIs only (with `@opencode/cli` for local review/dispatch tooling); this stack is replaceable by an equivalent runtime.
- Binding observable contracts: CLI subcommands and flags, SCM provider contract (`github`, `ado`, `none`), `prePrBoard` and JSON report shapes, full-thread output format, resolution comment footer format, PR body delivery summary bounds, settle-gated merge semantics, and exit codes must stay observable on a rebuild.
- Provider abstraction: `GitHubProvider` and `AzureDevOpsProvider` share the unified SCM contract for pull-request lookup, creation, check status, native watch capability (`supportsNativeWatch()`), review-thread listing, thread resolution, and merge. Unsupported providers (including `gitea`) are rejected at the factory and config boundary.

## Business rules

- Shipping refuses to push or create a pull request when any required pre-PR gate fails, when `--run-id` names a missing/unreadable run state, when Steps 4 or 6 are not `completed`, when Step 7 is incomplete while review runs, or when the conformance score is below `scoreMin` (default `9`; turbo runs with recorded Step 5/7 turbo skips satisfy the gate).
- When `prePrDiscovery` is `block` (default), unacknowledged prepare obligations discovered in repository documentation (`AGENTS.md`, `CONTRIBUTING.md`, `RELEASE.md`, `PUBLISH.md`) or `prePrInstructions` refuse both push and PR creation with exit code `1` unless `--ack-prepare "<note>"` is supplied.
- Dirty worktree commits include only host-approved session files; paths under `stateDir` are always excluded from the dirty commit and delivered only through the dedicated complement commit when `includeStateArtifacts` is `true`.
- An open pull request for the same head and base takes precedence over historical merged rows; already-merged early exit requires the merged `headRefOid` to equal current `HEAD`, with GitHub selecting the latest `mergedAt` row.
- Review convergence never declares success or merges before CI checks reach a terminal state. Cancelled/superseded runs are waited out up to `--max-preemptions`, never misclassified as failures.
- Empty or malformed `gh pr checks --json` rollups fail loudly after bounded retries with raw output and stderr attached rather than looping as pending.
- A review thread may only be marked resolved after the fixing commit is pushed to the remote branch, and never with an empty, whitespace-only, or hash-only comment.
- Thread resolution comments always carry the acting agent's canonical model footer (`LLM model: <canonical-id>`), falling back to `LLM model: unknown - maybe <id> (detected in config.json)` when no concrete model is detected; the skill name `sdw-ship-pr` never appears as a model value.
- Merging is strictly opt-in (`--merge` / `--allow-merge`), executes at most once after checks settle, and records `awaiting_merge` (`success: false`) whenever refused, unsettled at the bound, or not yet observed `MERGED`.
- Closing-reference checks confirm that an imported tracker closing keyword appears in the pull-request body before merge-closing its source item.
- Unknown flags, missing option values, and unsupported SCM providers fail closed before any git mutation, gate execution, or provider call.

## Features / behavior

- **Preflight and usage validation:** `--help` / `-h` prints usage and exits `0` without mutations; unknown flags or missing values exit non-zero before dispatch. Resolves head/base branches and SCM provider (`github` via `gh`, `ado` via `az`, or `none`, which reports local readiness and exits `0`).
- **Pre-PR verification gates and board:** Evaluates `prePrInstructions`, `prePrCommand`, `requiredBuild`, `runAllTests`, `securityChecksEnabled`, `--run-id` state evidence, `constitution.enabled` update/drift blocking, and `prePrDiscovery` headings (`prepare`, `before push`, `before publish`, `before deliver`, `before delivery`, `before merge`). Prints `prePrBoard` rows (`prePrCommand`, `build`, `tests`, `security`, `runState`, `discovery`; `pass`/`fail`/`skipped`) as a Markdown table or JSON.
- **Dirty worktree selection:** `dirty-plan --run-id <runId>` reports `candidates`, `runFiles`, `suggested`, `excluded`, and `statePath`. Host-approved paths in `.sdw/state/<runId>/dirty-files.json` (or `--dirty-files`) are staged path by path and committed with `chore(delivery): include pending working-tree changes` (overridable via `dirtyCommitMessage`) before pushing.
- **PR creation, reuse, and delivery summary:** Creates or reuses open PRs, amending reused PR descriptions with `### Amending Delivery: {specSlug}`. Generated bodies place a deterministic spec delivery summary (goal, up to five user-visible change bullets, acceptance-criteria count/range, linked tracker id, and split-child parent/range provenance) before the commit list, bounded to 12 lines or 800 characters without mid-sentence truncation, and omit absent sections cleanly. Explicit `--body` text is preserved verbatim apart from closing keywords and turbo disclosure.
- **State-artifacts complement commit:** When `includeStateArtifacts` is `true`, commits only the active delivery's state artifacts under `stateDir` (force-adding gitignored files without editing `.gitignore`) and adds a `## State artifacts` note to the generated PR body. Skips with a recorded reason for dry-run, sandbox, already-merged, or missing artifacts.
- **Full review-thread fidelity:** `list-threads` prints resolution status, id, `path:line`, comment count, and every comment body in full with author and timestamp (separated cleanly; placeholder line for zero-comment threads). Default fixer findings carry every comment body verbatim in chronological order.
- **Bounded native watch and progress logging:** Waits for checks to start (`--checks-start-timeout`, default `30000`), runs `gh run watch --exit-status` derived from check-rollup links on GitHub bounded by `options.timeoutMs` (default `600000`), falls back to `--poll-interval` polling when unavailable or on Azure DevOps, maps `gh pr checks --json` buckets (`pass`, `fail`, `pending`, `skipping`, `cancel`) explicitly, and logs segmented progress during long waits and gate starts.
- **Cooperative review convergence and attribution:** Sweeps sibling PR files for the same defect class, verifies tests, commits `fix(review): address review feedback`, pushes, and then posts explanatory resolution comments referencing the commit SHA and defect class. Model attribution resolves from `--model`, else `resolveLlmConfig` (`ship` or `fixer`), else the `unknown - maybe <id> (detected in config.json)` fallback.
- **Settle-gated optional merge:** When `--merge` / `--allow-merge` is set after convergence, polls until checks settle within `--merge-settle-timeout` (default `30000`) spaced by `--merge-poll-interval`, merges once (preferring `gh pr merge <n> --merge --auto` on GitHub), and observes `MERGED` status.
- **Dry-run simulation:** `--dry-run` evaluates and prints the pre-PR board and simulates push, PR creation, polling, and merge without commits, remote mutations, or run-state writes.

## Data & state

- Reads `.sdw/config.json`, `.sdw/state/{runId}.state.json`, gate reports, specification files under `{specsDir}`, and repository-root prepare documentation (`AGENTS.md`, `CONTRIBUTING.md`, `RELEASE.md`, `PUBLISH.md`).
- Writes `.sdw/state/{runId}.state.json` (`steps[8]` delivery metadata, PR number/URL, `shipStatus`, `merge`, `artifactCommit`) and invokes `sdw-spec sync` and the `sdw-project` constitution hook when enabled.
- Reads host-approved dirty-file lists from `.sdw/state/<runId>/dirty-files.json`.
- Legacy specifications lacking dual-layer Part 1 headings degrade cleanly by omitting absent summary parts; historical resolution comments already posted remain unchanged.

## Configuration

- `scmProvider` (`github`, `ado`, `none`), `pushDelivery`, `baseBranch`, `dirtyCommitMessage`, `includeStateArtifacts` (default `false`), `scmCodeReviewEnabled`.
- `prePrInstructions`, `prePrCommand`, `prePrDiscovery` (`block` default, `warn`, `off`), `requiredBuild`, `runAllTests`, `securityChecksEnabled`, `scoreMin` (default `9`), and `constitution.enabled`.

## Interfaces

- CLI commands: `node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs [options]`, `dirty-plan --run-id <runId> [--json]`, `list-threads --pr <number> [--json]`, `resolve-thread --pr <number> --thread <id> --comment "<text>" [--model <canonical-id>]`, `check-status --pr <number>`.
- Flags: `--help`/`-h`, `--run-id <id>`, `--spec <slug>`, `--head <branch>`, `--base <branch>`, `--title <string>`, `--body <string>`, `--ack-prepare "<note>"`, `--dirty-files <paths>`, `--push`, `--poll-pr`, `--merge`/`--allow-merge`, `--merge-settle-timeout <ms>`, `--merge-poll-interval <ms>`, `--max-iterations <n>`, `--poll-interval <ms>`, `--checks-start-timeout <ms>`, `--checks-start-interval <ms>`, `--no-native-watch`, `--max-preemptions <n>`, `--dry-run`, `--json`.
- Exit codes: `0` success, help, already-merged clean exit, or `scmProvider: none` readiness; `1` / non-zero on failing gates, missing/unreadable run state, unacknowledged blocking `prePrDiscovery`, invalid flags, or unsupported SCM provider.

## Constraints

- Node.js >=22.20.0 with CommonJS `.cjs` modules and standard-library APIs only; zero runtime npm dependencies.
- All local references stay portable inside the project root; unsupported providers (including `gitea`) fail closed.
- Settle bounds (maximum rounds, confirmation settle, merge settle timeout) remain enforced, and `--dry-run` performs zero remote mutations or run-state writes.

## Vocabulary

- **sdw-ship-pr**: Product area owning pre-PR gates, branch publishing, PR lifecycle, review convergence, and optional settle-gated merging.
- **prePrBoard**: Markdown/JSON verification board recording `pass`, `fail`, or `skipped` plus evidence for each evaluated pre-PR check.
- **prePrDiscovery**: Scan collecting consumer prepare obligations from repository documentation headings and `prePrInstructions`.
- **prepareAck**: Recorded acknowledgement note and UTC timestamp supplied via `--ack-prepare` when unblocking `prePrDiscovery`.
- **dirty-plan**: Read-only inventory partitioning dirty working-tree paths into run-scoped suggestions and excluded unowned edits.
- **artifactCommit**: Dedicated complement commit carrying active delivery state artifacts when `includeStateArtifacts` is `true`.
- **preemption**: Adaptation to a newer CI push superseding cancelled checks by resetting the convergence round window within `--max-preemptions`.

<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00024 | SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence |
| 00050 | sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations |
| 00059 | SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer Input |
| 00099 | sdw-ship-pr convergence declares success before CI checks finish |
| 00108 | Retro RETRO-002: sdw-ship-pr merge must wait for required checks to settle (auto-merge semantics) |
| 00125 | sdw-ship-pr resolution comments show 'LLM model: sdw-ship-pr' instead of acting agent canonical model |
| 00128 | sdw-ship-pr native check watch never associates Actions runs on gh without pr checks --json and can block unbounded on a queued run |
| 00132 | sdw-ship-pr: convergence waits log no progress, so healthy native-watch and poll waits look like hangs |
| 00175 | feat(sdw-ship-pr): include a spec delivery summary in generated PR bodies |
| 00179 | fix(sdw-ship-pr): stop truncating the PR delivery summary and regenerate the PR body on reuse/push |
| 00180 | fix(sdw-ship-pr): observe existing PR state before pre-PR gates so resume after merge exits cleanly |
| 00193 | fix(sdw-ship-pr): already-merged observation shadows an open PR on reused head branches |
| 00197 | feat(sdw-ship-pr): surface live progress while the code-review subagent runs (verbosity + pollable output) |
| 00210 | fix(sdw-ship-pr): add --help and reject unknown flags before shipping |
| 00582 | fix(sdw-ship-pr): skip git branch -D when local branch was already deleted by merge |
| 00595 | fix(sdw-ship-pr,sdw-project): automate or surface stale constitution area prose before Step 8 push |
<!-- /sdw-constitution:managed -->
