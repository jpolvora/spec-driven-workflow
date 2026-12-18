---
id: "00008"
slug: "00008-sdw-ship-pr"
title: "sdw-ship-pr reverse specification"
source: "local"
status: "draft"
specDate: "2026-12-18"
type: "feature"
---
# sdw-ship-pr reverse specification

`sdw-ship-pr` owns the delivery tail: pre-PR verification gates, branch publishing,
pull-request creation or reuse, check polling, review-thread convergence, and merge
handoff.

- It runs standalone or as the `sdw-run` Step 8 delegate, carrying the active run id and
specification slug into its gates and evidence.
- Pre-PR gates execute configured commands plus build and test requirements, scan the
worktree for leaked out-of-scope files, and fail shipping on a failing gate.
- A run-state gate refuses to ship a run whose conformance score never passed or whose
review never ran, reading the run evidence shipping is asked to trust.
- Prepare obligations discovered in consumer project documentation are surfaced as gates
with their evidence, so documented local prerequisites are satisfied before publishing
instead of after.
- When `constitution.enabled` is true, the gate runs `sdw-project update --spec <slug>`
and the changed constitution files enter the delivery commit before push; when
disabled, the gate writes nothing.
- Branch publishing and pull-request submission honor `pushDelivery` and `scmProvider`,
including the `none` provider, which skips remote creation while still reporting the
local gate board.
- `list-threads` prints full review-thread content (every comment body, author, and
timestamp), and the fixer input carries that same full thread content to remediation.
- Review convergence polls checks and threads, delegates fixes to `sdw-fixer`, posts
resolution comments for fixed threads, and converges when tests and review pass with
no thread open.
- The closing-reference gate verifies that the pull-request body carries the imported
tracker closing keyword exactly once before the pull request can merge-close its
source item.
- Convergence never declares success or merges before CI checks reach a terminal
state; a passing snapshot while checks are still running is not success.
- Resolution comments attribute the acting agent's canonical model, resolved through
the shared role/envelope resolution; when no identity is detected the footer renders
`LLM model: unknown - maybe <id> (detected in config.json)`, never a skill sentinel
and never omitted.
- The GitHub native check watch derives Actions runs from the check rollup and
bounds every watch with a timeout, falling back to bounded polling when no
run watches successfully (00128); Azure DevOps always uses the bounded poll
fallback, and Gitea is not a supported provider.
- Convergence waits emit segmented progress logging in both native-watch and
poll modes, so healthy long waits never look like hangs (00132).
- PR-check waits map the `gh pr checks --json` buckets (`pass`, `fail`,
`pending`, `skipping`, `cancel`) explicitly, and an empty or malformed
(bucket-missing) rollup fails loudly after bounded retries with the raw
output and stderr attached, in native-watch, bounded-poll, and merge-settle
modes, instead of looping as pending (00137).
- Generated PR bodies carry a spec delivery summary before the commit list: the
delivered goal and user-visible behaviour from the specification, the covered
acceptance-criteria count (compact list or range), and parent/range provenance for
split children, rendered deterministically from spec text (00175).
- The delivery summary is never truncated mid-sentence, and re-running ship on an
existing PR regenerates or amends the body to reflect the final pushed head instead
of freezing creation-time commits (00179).
- Re-running `sdw-ship-pr` first observes existing PR state in all states; when the PR
is already merged it reports the merged PR and exits cleanly without redundant
gates or a `createPullRequest` attempt, so resume after merge needs no
reconciliation workaround (00180).

Goal: `sdw-ship-pr` owns the delivery tail: pre-PR verification gates, branch publishing,

Why: The Product Constitution records the current behavior of sdw-ship-pr.

User-visible change: `sdw-ship-pr` owns the delivery tail: pre-PR verification gates, branch publishing,

Scope: Current-state behavior recorded in the Product Constitution for sdw-ship-pr.

Out of scope: Superseded behavior, history, and implementation details not recorded in the Product Constitution.

Human-owned decisions: The Product Constitution for sdw-ship-pr is the current-state source of truth.

## Implementation Plan

Provenance: experimentally generated from the Product Constitution.

### Design Intent

Establish a self-contained current-state specification for sdw-ship-pr that a builder can use without the original material.

### Steps

1. Preserve the current-state behavior recorded in this specification as the acceptance target for a builder.
   Done when: the delivered behavior matches the current-state description and acceptance criteria.
2. Have a builder produce the recorded behavior as a separate deliverable, keeping this specification's acceptance criteria satisfied.
   Done when: the acceptance criteria and negative scenarios pass.
3. Keep the generated specification authoring-valid through validation.
   Done when: `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` reports PASS.

Exact files and symbols:
- `skills/sdw-spec/scripts/validate_spec.cjs`

### Requirements

- `sdw-ship-pr list-threads` prints one line per thread built from `comments[0].body.split('\n')[0].slice(0, 80)`, so the operator sees the first line of the first comment, cut at 80 characters. The GitHub page for the same thread shows the whole message, including the suggested correction and the analysis block.
- The convergence loop builds the default fixer findings from `comments[0].body.slice(0, 500)`, so `sdw-fixer` receives one truncated paragraph of a thread whose later text names the defective line, the scenario, the missing protection, and the suggested fix.

### Acceptance criteria

- The system shall provide a standalone skill `sdw-ship-pr` under `skills/sdw-ship-pr/` conforming to the 3-Tier progressive disclosure standard.
- The system shall implement `sdw-ship-pr` with zero external runtime npm dependencies using Node.js 22 standard library only.
- The system shall expose CLI subcommands for `sdw-ship-pr` (`ship`, `list-threads`, `resolve-thread`, `check-status`) accepting `--run-id`, `--spec`, `--head`, `--base`, `--title`, `--body`, `--push`, `--poll-pr`, `--dry-run`, and `--json`.
- While executing pre-PR verification, the system shall evaluate `prePrInstructions`, `prePrCommand`, `requiredBuild`, `runAllTests`, and `securityChecksEnabled` from `.sdw/config.json`.
- If pre-PR verification gates fail after maximum automated fix attempts, then the system shall halt and return a non-zero exit code with actionable error details.
- While `pushDelivery` is true or `--push` is passed, the system shall push the active branch to the remote origin before creating a pull request.
- When `scmProvider` is set to `github` or `ado`, the system shall create or reuse an open pull request using the unified SCM provider contract.
- While `scmProvider` is set to `none`, the system shall skip remote pull request creation and report local delivery readiness without error.
- While `scmCodeReviewEnabled` is true or `--poll-pr` is passed, the system shall execute the post-PR review convergence loop, waiting for remote code reviews and CI checks to complete before evaluating active threads.
- When active review threads or failing checks are detected during convergence, the system shall fetch all active threads, execute cooperative and proactive fixes across sibling files, verify tests, commit review fixes, and push updates before resolving any threads.
- While `--dry-run` is passed, the system shall simulate pre-PR checks, branch pushing, PR creation, and review polling without executing remote mutations or git commits.
- While `sdw-orch` Step 8 executes, the orchestrator shall delegate PR delivery and review convergence to `sdw-ship-pr` without carrying internal convergence or review instructions.
- When `sdw-ship-pr` completes under `sdw-orch`, the orchestrator shall record PR metadata, delivery URL, and ship status into `.sdw/state/{runId}.state.json`.
- The system shall update `sdw-router` to discover and route ship, delivery, and PR convergence intents to `sdw-ship-pr`.
- The system shall provide automated test coverage validating standalone execution, orchestrator delegation, dry-run simulation, and config-driven skip conditions.
- When resolving a review comment or thread during convergence, the system shall post a resolution reply comment referencing the commit SHA and defect class, and mark the thread resolved on the remote SCM provider only after pushing the fix commit.
- The system shall implement `listReviewThreads` and `resolveReviewThread` in the SCM provider contract for both GitHub and Azure DevOps.
- When analyzing review feedback, the system shall execute a cooperative and proactive defect class sweep across all files changed in the pull request to resolve identical patterns.
- If an active review thread is addressed, then the system shall forbid resolving the thread without first pushing the fixing commit to the remote tracking branch.
- If a thread resolution comment is posted, then the system shall reject empty, whitespace-only, or hash-only resolution comments.
- Where a thread is resolved via `resolve-thread`, the system shall format the resolution comment with the standard prefix and commit reference.
- When CI checks are superseded by a newer push during convergence, the system shall wait out the superseded checks, reset the convergence window up to the preemption budget, and continue polling instead of halting.
- The system shall provide opt-in `merge` and `allow merge` invocation parameters that default to disabled.
- When merge is enabled and the pull request converged, the system shall issue exactly one merge command through the configured SCM provider CLI.
- If the merge command fails, then the system shall record the failure and keep the delivery outcome unchanged.
- When merge is enabled but convergence, a pull request, or an SCM provider is unavailable, the system shall skip the merge and record the skip reason.
- The system shall add `prePrDiscovery` to `.sdw/config.json` accepting the values `block`|`warn`|`off`, resolving to `block` when the key is absent.
- When the discovery scan runs, the system shall collect every section whose heading matches `prepare`, `before push`, `before publish`, `before deliver`, `before delivery`, or `before merge` (case-insensitive) from the repo-root files `AGENTS.md`, `CONTRIBUTING.md`, `RELEASE.md`, and `PUBLISH.md` when present, treating the configured `prePrInstructions` text as one additional row.
- When `prePrDiscovery` is `block` and at least one discovery row exists and no acknowledgement is supplied, the system shall print every discovered obligation and refuse both the branch push and the pull request creation with exit code `1`.
- When `--ack-prepare "<note>"` is supplied, the system shall allow shipping despite discovery rows, recording the note with its UTC timestamp as `prepareAck` in the report.
- When `prePrDiscovery` is `warn`, the system shall print the discovery rows, record them, and continue the ship.
- When `prePrDiscovery` is `off`, the system shall skip the discovery scan and record `prepareDiscovery: "off"` in the report.
- When `--run-id` is supplied and `scmCodeReviewEnabled` is `true`, the system shall refuse the push and pull request creation unless Step 7 is `completed`.
- When `--run-id` is supplied and `scoreMin` is set, the system shall refuse the push and pull request creation when the run score is null or lower than `scoreMin`.
- If the run state named by `--run-id` is missing or unreadable, then the system shall fail closed with exit code `1` before any push or pull request creation.
- The system shall record a `prePrBoard` array in the JSON report with one row per evaluated check, each row carrying `check`, `status` (`pass`, `fail`, or `skipped`), and `evidence`.
- When `--json` is not supplied, the system shall print the `prePrBoard` as a Markdown table before executing the push.
- When `--dry-run` is supplied, the system shall evaluate and report every pre-PR check without pushing a branch, creating a pull request, or writing run state.
- The system shall document `prePrDiscovery`, `--ack-prepare`, and the run-state gate in `references/ship_protocol.md` and `SKILL.md`.
- The system shall cover the discovery modes, the acknowledgement, the run-state gate, and the board rows with tests.
- When `list-threads` prints a thread, the system shall print every comment of that thread with its complete body, preserving the body's line breaks.
- When `--json` is supplied, the system shall emit every comment with its complete body, author, and timestamp for each thread.
- The system shall not truncate a comment body and shall not reduce a thread to its first comment in either output mode.
- When a thread carries no comments, the system shall print a placeholder line for that thread and shall still exit `0`.
- The system shall separate consecutive comments and consecutive threads, so a thread with several long comments stays readable.
- When the convergence loop builds the default fixer findings, the system shall carry the complete text of every comment in the thread as the finding's evidence, in chronological order, instead of the first comment cut to a fixed length.
- The system shall print, for each thread, its resolution status, identifier, path, line, and comment count.
- The system shall keep the `resolve-thread` command and the resolution reply it posts unchanged, so thread fidelity never alters the resolution contract.
- The `sdw-ship-pr` skill definition and the ship protocol reference shall document the full-thread output and the fixer evidence rule within the Tier-1 line budget.
- The test suite shall cover a thread with several comments printed in full, a body longer than 80 characters and several lines deep, a thread with no comments, the `--json` payload, and the fixer finding carrying every comment.
- The system shall deliver requirements for remote work item #129: sdw-ship-pr convergence declares success before CI checks finish
- The system shall deliver requirements for remote work item #146: Retro RETRO-002: sdw-ship-pr merge must wait for required checks to settle (auto-merge semantics)
- The system shall post `LLM model: <canonical-id>` verbatim when `resolve-thread --model <canonical-id>` is supplied, for any provider shape, and the string `sdw-ship-pr` shall never appear as a model value.
- The system shall resolve the footer model for convergence and `cmdResolveThread` through the shared role resolution (`resolveLlmConfig`, ship/fixer roles) or the acting agent's dispatch envelope, introducing no hardcoded provider prefix or vendor-CLI probing in `sdw-ship-pr`.
- When no detection source yields a concrete canonical id, the system shall render exactly `LLM model: unknown - maybe <id> (detected in config.json)` with `<id>` the config-detected role value, and shall never omit the footer.
- The system shall pin the fix with regression tests: no `'sdw-ship-pr'` model sentinel remains in `sdw_ship_pr.cjs`, no hardcoded provider prefix appears in its resolution path, and existing provider rendering behavior (`LLM model: deepseek-chat` for caller-supplied models) still passes.
- Producers: `sdw-ship-pr` convergence loop and `resolve-thread` CLI handler (both call `provider.resolveReviewThread` with a `model` option); host agents invoking `resolve-thread` in the cooperative fixing protocol.
- Consumers: SCM providers `github.cjs`/`ado.cjs` rendering `LLM model: ${model}`; GitHub/Azure review-thread reply bodies (persisted, immutable once posted).
- Ordering keys: n/a because attribution is resolved at posting time from current config/envelope state.
- Legacy data: already-posted comments showing `LLM model: sdw-ship-pr` are historical and unchanged; only new resolutions are affected.
- Multi-attempt and failure-after-success sequences: dry-run resolutions post nothing and resolve nothing; a failed provider call surfaces the existing error path unchanged. Repeated resolution of the same thread re-resolves attribution per attempt.
- When the installed `gh` lacks `pr checks --json`, the system shall derive native-watch run ids from `checkPrStatus` rollup links and invoke `gh run watch --exit-status` for each associated Actions run.
- When a native watch exceeds its timeout (`options.timeoutMs`, default 600000), the system shall stop that watch, record `ok: false` with a timed-out reason, and return the watched list instead of blocking indefinitely.
- When no Actions run is associated with the PR checks yet, the system shall reject the watch with the descriptive no-associated-run error so the caller falls back to bounded polling.
- The system shall keep Azure DevOps on the bounded poll fallback by reporting `supportsNativeWatch() === false` in the ado provider, with no provider-side blocking watch.
- The system shall refuse unsupported SCM providers including `gitea` at the factory and config boundary, and shall document that refusal in `scm_contract.md` section 3.
- The system shall document the `timeoutMs` option in `scm_contract.md` and the bounded GitHub watch, the Azure DevOps poll fallback, and the Gitea refusal in `ship_protocol.md`.
- When the agentic code-review variant is resolved by CI, the workflow fallback, or the local dry-run helper, the system shall default it to `high` (repository variable `SDW_CODE_REVIEW_VARIANT=high` in CI).
- The system shall pass regression coverage for rollup-link association, timeout bounding, poll fallback, and the high variant default, with the full `npm test` suite green on Node 22.
- Producers: `GitHubProvider.watchPrChecks` in `skills/sdw-spec/scripts/providers/github.cjs` produces the watched-run list; `GitHubProvider.checkPrStatus` in the same file produces the check rollup (name/state/bucket/link) it consumes; `AzureDevOpsProvider` in `skills/sdw-spec/scripts/providers/ado.cjs` inherits `supportsNativeWatch() === false` and the throwing base `watchPrChecks` from `providers/base.cjs`.
- Consumers: `sdw-ship-pr` convergence (`waitForNextRound`, confirmation settle, merge settle in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`) consumes `watchPrChecks` results and falls back to `--poll-interval` polling on rejection; `tests/sdw_ship_pr.test.cjs` native-watch suites consume both paths with fake executors.
- Ordering keys: no timestamp, mtime, or sequence selection changes; run-id derivation follows check-rollup order, deduplicated, exactly as the pre-fix link extraction did.
- Legacy data: older `gh` releases that do support `pr checks --json` keep working because `checkPrStatus` tries that path first and only falls back to statusCheckRollup on the unknown-flag error; no persisted state format changes.
- Multi-attempt and failure-after-success sequences: concurrent-push supersession handling (spec 00099 preemption windows) is untouched; a timed-out watch returns `ok: false` for that run and the caller re-reads PR state next round, so a late-finishing review run still converges on a later round; failure-after-success in run state is `n/a because` no run-state field or status transition changes.
- When sdw-ship-pr waits in a native check watch or poll sleep beyond one poll interval, the system shall log periodic progress lines with elapsed time and the current check summary.
- When the pre-PR test gate starts, the system shall log that the gate is running before execution, so long gate waits are distinguishable from hangs.
- The system shall preserve all existing settle bounds (maximum rounds, confirmation settle, merge settle timeout) while adding progress logging.
- Producers: gate-start logging and `waitForNextRound` progress lines in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` produce the operator-visible wait evidence.
- Consumers: the operator terminal and maintainer triage consume log lines only; the structured JSON ship report shape is unchanged for programmatic consumers.
- Ordering keys: progress lines emit on the existing poll cadence inside each bounded wait; no round, settle, or timeout ordering changes.
- Legacy data: log consumers and tests that assert existing substrings (waiting, converged, merge observed) keep matching because prior lines are preserved verbatim.
- Multi-attempt and failure-after-success sequences: repeated convergence rounds each log their own waits; failure-after-success handling (supersession, preemption windows) is untouched because logging is append-only observation.
- Invariants touched (retro hint): Ship convergence settle bounds unchanged: max rounds, confirmation settle, and merge settle timeouts
- Known consumers (retro hint): sdw_ship_pr.cjs convergence loop waitForNextRound logging
- When generating a pull-request body without an explicit body, the system shall render a delivery summary derived from the specification before the commit list.
- The delivery summary shall state the specification goal in one or two sentences, up to five user-visible change bullets, the acceptance-criteria count with a compact list or range, and the linked tracker item id when present.
- Where the delivering specification is a split child, the system shall name the parent specification and the delivered parent acceptance-criteria range.
- If a specification or one of its summary sections is absent or unreadable, then the system shall omit that part without leaving an empty heading and shall keep the remaining generated body unchanged.
- The system shall bound the delivery summary to at most 12 lines or 800 characters.
- When a caller supplies an explicit pull-request body, the system shall preserve it verbatim apart from the closing keyword and turbo disclosure.
- Producers: the specification files under `{specsDir}` produce the summary source text; `sdw-run` Step 8 passes the spec slug into `sdw-ship-pr`; the existing closing-keyword resolver and turbo flag produce the appended contracts.
- Consumers: GitHub and Azure DevOps pull-request creation/update paths in `sdw-ship-pr`, and `sdw-batch` deliveries that delegate to it, consume the rendered body.
- Ordering keys: section order is fixed (summary, delivery summary, commits, groupings); no timestamps or mtimes participate in rendering.
- Legacy data: specifications written before the dual-layer format may lack Part 1 sections; the reader omits what it cannot find instead of failing, and repositories without a readable spec keep today's body.
- Multi-attempt and failure-after-success sequences: re-shipping an open pull request re-renders the body from the same inputs, so the section is stable across amendments; an explicit body supplied on a later attempt still wins.
- Specification file missing for the delivered slug: expect today's body with no empty summary heading.
- Specification present but Part 1 headings absent: expect the parts that exist to render and the missing parts to be omitted.
- Specification with more than five user-visible bullets or an oversized goal: expect truncation at the documented bound, with the commit list still complete.
- Explicit body supplied: expect byte-identical preservation plus the closing keyword and turbo disclosure.

### Architecture & stack

- Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

### Business rules

- Pre-PR gates run before publishing; a failing gate blocks delivery and names the remedy.
- Pull requests are created or reused per head/base; review threads converge before merge.
- Merging happens only when explicitly requested; post-merge sync fast-forwards the integration lane.

### Features / behavior

- A spec-body reader inside `sdw-ship-pr`, the rendered summary section in `buildPrBody`, provenance for split children, size bounds, degradation when the spec or a section is missing, exact-text tests, and documentation of the contract in `skills/sdw-ship-pr/references/ship_protocol.md` plus `FEATURES.md` and the site island.

### Data & state

- Reads run state under `.sdw/state/`, gate reports, and specification coordinates; writes delivery/PR summary and invokes `sdw-spec sync`; the constitution hook updates `.sdw/specs/constitution*`.

### Configuration

- Producers: `sdw-ship-pr` convergence loop and `resolve-thread` CLI handler (both call `provider.resolveReviewThread` with a `model` option); host agents invoking `resolve-thread` in the cooperative fixing protocol.
- When a native watch exceeds its timeout (`options.timeoutMs`, default 600000), the system shall stop that watch, record `ok: false` with a timed-out reason, and return the watched list instead of blocking indefinitely.
- Producers: `GitHubProvider.watchPrChecks` in `skills/sdw-spec/scripts/providers/github.cjs` produces the watched-run list; `GitHubProvider.checkPrStatus` in the same file produces the check rollup (name/state/bucket/link) it consumes; `AzureDevOpsProvider` in `skills/sdw-spec/scripts/providers/ado.cjs` inherits `supportsNativeWatch() === false` and the throwing base `watchPrChecks` from `providers/base.cjs`.

### Interfaces

- The system shall expose CLI subcommands for `sdw-ship-pr` (`ship`, `list-threads`, `resolve-thread`, `check-status`) accepting `--run-id`, `--spec`, `--head`, `--base`, `--title`, `--body`, `--push`, `--poll-pr`, `--dry-run`, and `--json`.
- If the run state named by `--run-id` is missing or unreadable, then the system shall fail closed with exit code `1` before any push or pull request creation.

### Constraints

- Node.js >=22.20.0 <23 with CommonJS `.cjs` modules and standard-library APIs only.
- Zero runtime npm dependencies and portable paths inside the project root.

### Vocabulary

- **sdw-ship-pr**: product area documented in the Product Constitution.

### Acceptance Criteria

- AC1: The sdw-ship-pr system shall `sdw-ship-pr list-threads` prints one line per thread built from `comments[0].body.split('\n')[0].slice(0, 80)`, so the operator sees the first line of the first comment, cut at 80 characters. The GitHub page for the same thread shows the whole message, including the suggested correction and the analysis block.
- AC2: The sdw-ship-pr system shall the convergence loop builds the default fixer findings from `comments[0].body.slice(0, 500)`, so `sdw-fixer` receives one truncated paragraph of a thread whose later text names the defective line, the scenario, the missing protection, and the suggested fix.
- AC3: The system shall provide a standalone skill `sdw-ship-pr` under `skills/sdw-ship-pr/` conforming to the 3-Tier progressive disclosure standard.
- AC4: The system shall implement `sdw-ship-pr` with zero external runtime npm dependencies using Node.js 22 standard library only.
- AC5: The system shall expose CLI subcommands for `sdw-ship-pr` (`ship`, `list-threads`, `resolve-thread`, `check-status`) accepting `--run-id`, `--spec`, `--head`, `--base`, `--title`, `--body`, `--push`, `--poll-pr`, `--dry-run`, and `--json`.
- AC6: While executing pre-PR verification, the system shall evaluate `prePrInstructions`, `prePrCommand`, `requiredBuild`, `runAllTests`, and `securityChecksEnabled` from `.sdw/config.json`.
- AC7: If pre-PR verification gates fail after maximum automated fix attempts, then the system shall halt and return a non-zero exit code with actionable error details.
- AC8: While `pushDelivery` is true or `--push` is passed, the system shall push the active branch to the remote origin before creating a pull request.
- AC9: When `scmProvider` is set to `github` or `ado`, the system shall create or reuse an open pull request using the unified SCM provider contract.
- AC10: While `scmProvider` is set to `none`, the system shall skip remote pull request creation and report local delivery readiness without error.
- AC11: While `scmCodeReviewEnabled` is true or `--poll-pr` is passed, the system shall execute the post-PR review convergence loop, waiting for remote code reviews and CI checks to complete before evaluating active threads.
- AC12: When active review threads or failing checks are detected during convergence, the system shall fetch all active threads, execute cooperative and proactive fixes across sibling files, verify tests, commit review fixes, and push updates before resolving any threads.
- AC13: While `--dry-run` is passed, the system shall simulate pre-PR checks, branch pushing, PR creation, and review polling without executing remote mutations or git commits.
- AC14: While `sdw-orch` Step 8 executes, the orchestrator shall delegate PR delivery and review convergence to `sdw-ship-pr` without carrying internal convergence or review instructions.
- AC15: When `sdw-ship-pr` completes under `sdw-orch`, the orchestrator shall record PR metadata, delivery URL, and ship status into `.sdw/state/{runId}.state.json`.
- AC16: The system shall update `sdw-router` to discover and route ship, delivery, and PR convergence intents to `sdw-ship-pr`.
- AC17: The system shall provide automated test coverage validating standalone execution, orchestrator delegation, dry-run simulation, and config-driven skip conditions.
- AC18: When resolving a review comment or thread during convergence, the system shall post a resolution reply comment referencing the commit SHA and defect class, and mark the thread resolved on the remote SCM provider only after pushing the fix commit.
- AC19: The system shall implement `listReviewThreads` and `resolveReviewThread` in the SCM provider contract for both GitHub and Azure DevOps.
- AC20: When analyzing review feedback, the system shall execute a cooperative and proactive defect class sweep across all files changed in the pull request to resolve identical patterns.
- AC21: If an active review thread is addressed, then the system shall forbid resolving the thread without first pushing the fixing commit to the remote tracking branch.
- AC22: If a thread resolution comment is posted, then the system shall reject empty, whitespace-only, or hash-only resolution comments.
- AC23: Where a thread is resolved via `resolve-thread`, the system shall format the resolution comment with the standard prefix and commit reference.
- AC24: When CI checks are superseded by a newer push during convergence, the system shall wait out the superseded checks, reset the convergence window up to the preemption budget, and continue polling instead of halting.
- AC25: The system shall provide opt-in `merge` and `allow merge` invocation parameters that default to disabled.
- AC26: When merge is enabled and the pull request converged, the system shall issue exactly one merge command through the configured SCM provider CLI.
- AC27: If the merge command fails, then the system shall record the failure and keep the delivery outcome unchanged.
- AC28: When merge is enabled but convergence, a pull request, or an SCM provider is unavailable, the system shall skip the merge and record the skip reason.
- AC29: The system shall add `prePrDiscovery` to `.sdw/config.json` accepting the values `block`|`warn`|`off`, resolving to `block` when the key is absent.
- AC30: When the discovery scan runs, the system shall collect every section whose heading matches `prepare`, `before push`, `before publish`, `before deliver`, `before delivery`, or `before merge` (case-insensitive) from the repo-root files `AGENTS.md`, `CONTRIBUTING.md`, `RELEASE.md`, and `PUBLISH.md` when present, treating the configured `prePrInstructions` text as one additional row.
- AC31: When `prePrDiscovery` is `block` and at least one discovery row exists and no acknowledgement is supplied, the system shall print every discovered obligation and refuse both the branch push and the pull request creation with exit code `1`.
- AC32: When `--ack-prepare "<note>"` is supplied, the system shall allow shipping despite discovery rows, recording the note with its UTC timestamp as `prepareAck` in the report.
- AC33: When `prePrDiscovery` is `warn`, the system shall print the discovery rows, record them, and continue the ship.
- AC34: When `prePrDiscovery` is `off`, the system shall skip the discovery scan and record `prepareDiscovery: "off"` in the report.
- AC35: When `--run-id` is supplied and `scmCodeReviewEnabled` is `true`, the system shall refuse the push and pull request creation unless Step 7 is `completed`.
- AC36: When `--run-id` is supplied and `scoreMin` is set, the system shall refuse the push and pull request creation when the run score is null or lower than `scoreMin`.
- AC37: If the run state named by `--run-id` is missing or unreadable, then the system shall fail closed with exit code `1` before any push or pull request creation.
- AC38: The system shall record a `prePrBoard` array in the JSON report with one row per evaluated check, each row carrying `check`, `status` (`pass`, `fail`, or `skipped`), and `evidence`.
- AC39: When `--json` is not supplied, the system shall print the `prePrBoard` as a Markdown table before executing the push.
- AC40: When `--dry-run` is supplied, the system shall evaluate and report every pre-PR check without pushing a branch, creating a pull request, or writing run state.
- AC41: The system shall document `prePrDiscovery`, `--ack-prepare`, and the run-state gate in `references/ship_protocol.md` and `SKILL.md`.
- AC42: The system shall cover the discovery modes, the acknowledgement, the run-state gate, and the board rows with tests.
- AC43: When `list-threads` prints a thread, the system shall print every comment of that thread with its complete body, preserving the body's line breaks.
- AC44: When `--json` is supplied, the system shall emit every comment with its complete body, author, and timestamp for each thread.
- AC45: The system shall not truncate a comment body and shall not reduce a thread to its first comment in either output mode.
- AC46: When a thread carries no comments, the system shall print a placeholder line for that thread and shall still exit `0`.
- AC47: The system shall separate consecutive comments and consecutive threads, so a thread with several long comments stays readable.
- AC48: When the convergence loop builds the default fixer findings, the system shall carry the complete text of every comment in the thread as the finding's evidence, in chronological order, instead of the first comment cut to a fixed length.
- AC49: The system shall print, for each thread, its resolution status, identifier, path, line, and comment count.
- AC50: The system shall keep the `resolve-thread` command and the resolution reply it posts unchanged, so thread fidelity never alters the resolution contract.
- AC51: The `sdw-ship-pr` skill definition and the ship protocol reference shall document the full-thread output and the fixer evidence rule within the Tier-1 line budget.
- AC52: The test suite shall cover a thread with several comments printed in full, a body longer than 80 characters and several lines deep, a thread with no comments, the `--json` payload, and the fixer finding carrying every comment.
- AC53: The system shall deliver requirements for remote work item #129: sdw-ship-pr convergence declares success before CI checks finish.
- AC54: The system shall deliver requirements for remote work item #146: Retro RETRO-002: sdw-ship-pr merge must wait for required checks to settle (auto-merge semantics).
- AC55: The system shall post `LLM model: <canonical-id>` verbatim when `resolve-thread --model <canonical-id>` is supplied, for any provider shape, and the string `sdw-ship-pr` shall never appear as a model value.
- AC56: The system shall resolve the footer model for convergence and `cmdResolveThread` through the shared role resolution (`resolveLlmConfig`, ship/fixer roles) or the acting agent's dispatch envelope, introducing no hardcoded provider prefix or vendor-CLI probing in `sdw-ship-pr`.
- AC57: When no detection source yields a concrete canonical id, the system shall render exactly `LLM model: unknown - maybe <id> (detected in config.json)` with `<id>` the config-detected role value, and shall never omit the footer.
- AC58: The system shall pin the fix with regression tests: no `'sdw-ship-pr'` model sentinel remains in `sdw_ship_pr.cjs`, no hardcoded provider prefix appears in its resolution path, and existing provider rendering behavior (`LLM model: deepseek-chat` for caller-supplied models) still passes.
- AC59: The sdw-ship-pr system shall producers: `sdw-ship-pr` convergence loop and `resolve-thread` CLI handler (both call `provider.resolveReviewThread` with a `model` option); host agents invoking `resolve-thread` in the cooperative fixing protocol.
- AC60: The sdw-ship-pr system shall consumers: SCM providers `github.cjs`/`ado.cjs` rendering `LLM model: ${model}`; GitHub/Azure review-thread reply bodies (persisted, immutable once posted).
- AC61: The sdw-ship-pr system shall ordering keys: n/a because attribution is resolved at posting time from current config/envelope state.
- AC62: The sdw-ship-pr system shall legacy data: already-posted comments showing `LLM model: sdw-ship-pr` are historical and unchanged; only new resolutions are affected.
- AC63: The sdw-ship-pr system shall multi-attempt and failure-after-success sequences: dry-run resolutions post nothing and resolve nothing; a failed provider call surfaces the existing error path unchanged. Repeated resolution of the same thread re-resolves attribution per attempt.
- AC64: When the installed `gh` lacks `pr checks --json`, the system shall derive native-watch run ids from `checkPrStatus` rollup links and invoke `gh run watch --exit-status` for each associated Actions run.
- AC65: When a native watch exceeds its timeout (`options.timeoutMs`, default 600000), the system shall stop that watch, record `ok: false` with a timed-out reason, and return the watched list instead of blocking indefinitely.
- AC66: When no Actions run is associated with the PR checks yet, the system shall reject the watch with the descriptive no-associated-run error so the caller falls back to bounded polling.
- AC67: The system shall keep Azure DevOps on the bounded poll fallback by reporting `supportsNativeWatch() === false` in the ado provider, with no provider-side blocking watch.
- AC68: The system shall refuse unsupported SCM providers including `gitea` at the factory and config boundary, and shall document that refusal in `scm_contract.md` section 3.
- AC69: The system shall document the `timeoutMs` option in `scm_contract.md` and the bounded GitHub watch, the Azure DevOps poll fallback, and the Gitea refusal in `ship_protocol.md`.
- AC70: When the agentic code-review variant is resolved by CI, the workflow fallback, or the local dry-run helper, the system shall default it to `high` (repository variable `SDW_CODE_REVIEW_VARIANT=high` in CI).
- AC71: The system shall pass regression coverage for rollup-link association, timeout bounding, poll fallback, and the high variant default, with the full `npm test` suite green on Node 22.
- AC72: The sdw-ship-pr system shall producers: `GitHubProvider.watchPrChecks` in `skills/sdw-spec/scripts/providers/github.cjs` produces the watched-run list; `GitHubProvider.checkPrStatus` in the same file produces the check rollup (name/state/bucket/link) it consumes; `AzureDevOpsProvider` in `skills/sdw-spec/scripts/providers/ado.cjs` inherits `supportsNativeWatch() === false` and the throwing base `watchPrChecks` from `providers/base.cjs`.
- AC73: The sdw-ship-pr system shall consumers: `sdw-ship-pr` convergence (`waitForNextRound`, confirmation settle, merge settle in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`) consumes `watchPrChecks` results and falls back to `--poll-interval` polling on rejection; `tests/sdw_ship_pr.test.cjs` native-watch suites consume both paths with fake executors.
- AC74: The sdw-ship-pr system shall ordering keys: no timestamp, mtime, or sequence selection changes; run-id derivation follows check-rollup order, deduplicated, exactly as the pre-fix link extraction did.
- AC75: The sdw-ship-pr system shall legacy data: older `gh` releases that do support `pr checks --json` keep working because `checkPrStatus` tries that path first and only falls back to statusCheckRollup on the unknown-flag error; no persisted state format changes.
- AC76: The sdw-ship-pr system shall multi-attempt and failure-after-success sequences: concurrent-push supersession handling (spec 00099 preemption windows) is untouched; a timed-out watch returns `ok: false` for that run and the caller re-reads PR state next round, so a late-finishing review run still converges on a later round; failure-after-success in run state is `n/a because` no run-state field or status transition changes.
- AC77: When sdw-ship-pr waits in a native check watch or poll sleep beyond one poll interval, the system shall log periodic progress lines with elapsed time and the current check summary.
- AC78: When the pre-PR test gate starts, the system shall log that the gate is running before execution, so long gate waits are distinguishable from hangs.
- AC79: The system shall preserve all existing settle bounds (maximum rounds, confirmation settle, merge settle timeout) while adding progress logging.
- AC80: The sdw-ship-pr system shall producers: gate-start logging and `waitForNextRound` progress lines in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` produce the operator-visible wait evidence.
- AC81: The sdw-ship-pr system shall consumers: the operator terminal and maintainer triage consume log lines only; the structured JSON ship report shape is unchanged for programmatic consumers.
- AC82: The sdw-ship-pr system shall ordering keys: progress lines emit on the existing poll cadence inside each bounded wait; no round, settle, or timeout ordering changes.
- AC83: The sdw-ship-pr system shall legacy data: log consumers and tests that assert existing substrings (waiting, converged, merge observed) keep matching because prior lines are preserved verbatim.
- AC84: The sdw-ship-pr system shall multi-attempt and failure-after-success sequences: repeated convergence rounds each log their own waits; failure-after-success handling (supersession, preemption windows) is untouched because logging is append-only observation.
- AC85: The sdw-ship-pr system shall invariants touched (retro hint): Ship convergence settle bounds unchanged: max rounds, confirmation settle, and merge settle timeouts.
- AC86: The sdw-ship-pr system shall known consumers (retro hint): sdw_ship_pr.cjs convergence loop waitForNextRound logging.
- AC87: When generating a pull-request body without an explicit body, the system shall render a delivery summary derived from the specification before the commit list.
- AC88: The delivery summary shall state the specification goal in one or two sentences, up to five user-visible change bullets, the acceptance-criteria count with a compact list or range, and the linked tracker item id when present.
- AC89: Where the delivering specification is a split child, the system shall name the parent specification and the delivered parent acceptance-criteria range.
- AC90: If a specification or one of its summary sections is absent or unreadable, then the system shall omit that part without leaving an empty heading and shall keep the remaining generated body unchanged.
- AC91: The system shall bound the delivery summary to at most 12 lines or 800 characters.
- AC92: When a caller supplies an explicit pull-request body, the system shall preserve it verbatim apart from the closing keyword and turbo disclosure.
- AC93: The sdw-ship-pr system shall producers: the specification files under `{specsDir}` produce the summary source text; `sdw-run` Step 8 passes the spec slug into `sdw-ship-pr`; the existing closing-keyword resolver and turbo flag produce the appended contracts.
- AC94: The sdw-ship-pr system shall consumers: GitHub and Azure DevOps pull-request creation/update paths in `sdw-ship-pr`, and `sdw-batch` deliveries that delegate to it, consume the rendered body.
- AC95: The sdw-ship-pr system shall ordering keys: section order is fixed (summary, delivery summary, commits, groupings); no timestamps or mtimes participate in rendering.
- AC96: The sdw-ship-pr system shall legacy data: specifications written before the dual-layer format may lack Part 1 sections; the reader omits what it cannot find instead of failing, and repositories without a readable spec keep today's body.
- AC97: The sdw-ship-pr system shall multi-attempt and failure-after-success sequences: re-shipping an open pull request re-renders the body from the same inputs, so the section is stable across amendments; an explicit body supplied on a later attempt still wins.
- AC98: The sdw-ship-pr system shall specification file missing for the delivered slug: expect today's body with no empty summary heading.
- AC99: The sdw-ship-pr system shall specification present but Part 1 headings absent: expect the parts that exist to render and the missing parts to be omitted.
- AC100: The sdw-ship-pr system shall specification with more than five user-visible bullets or an oversized goal: expect truncation at the documented bound, with the commit list still complete.
- AC101: The sdw-ship-pr system shall explicit body supplied: expect byte-identical preservation plus the closing keyword and turbo disclosure.
- AC102: The sdw-ship-pr system shall pre-PR gates run before publishing; a failing gate blocks delivery and names the remedy.
- AC103: The sdw-ship-pr system shall pull requests are created or reused per head/base; review threads converge before merge.
- AC104: The sdw-ship-pr system shall merging happens only when explicitly requested; post-merge sync fast-forwards the integration lane.
- AC105: The sdw-ship-pr system shall a spec-body reader inside `sdw-ship-pr`, the rendered summary section in `buildPrBody`, provenance for split children, size bounds, degradation when the spec or a section is missing, exact-text tests, and documentation of the contract in `skills/sdw-ship-pr/references/ship_protocol.md` plus `FEATURES.md` and the site island.
- AC106: The sdw-ship-pr system shall reads run state under `.sdw/state/`, gate reports, and specification coordinates; writes delivery/PR summary and invokes `sdw-spec sync`; the constitution hook updates `.sdw/specs/constitution*`.
- AC107: The sdw-ship-pr system shall node.js >=22.20.0 <23 with CommonJS `.cjs` modules and standard-library APIs only.
- AC108: The sdw-ship-pr system shall zero runtime npm dependencies and portable paths inside the project root.
- AC109: The sdw-ship-pr system shall sdw-ship-pr: product area documented in the Product Constitution.
- AC110: The sdw-ship-pr system shall current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- AC111: The sdw-ship-pr system shall binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

### Invariants & Edge Cases

- Producers: the reverse-specs command generates this file from the Product Constitution bundle alone.
- Consumers: human experimenters reading the generated specifications.
- Ordering keys: router area order determines local numbering, with the project architecture specification first when present.
- Legacy data: summary-only constitution bundles still convert, with missing detail marked as gaps.
- Multi-attempt sequences: a repeated run without the force flag refuses untouched, and forced regeneration swaps only after successful generation.

### Negative scenarios

- A broken constitution link is reported as a gap and conversion continues from the readable remainder.
- A non-empty output directory without the force flag is refused untouched.
- A generated specification that fails authoring validation aborts before the output directory swap.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
