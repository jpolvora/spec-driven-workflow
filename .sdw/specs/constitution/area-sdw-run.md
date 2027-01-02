# Area — sdw-run
<!-- sdw-constitution:managed area:sdw-run -->
<!-- sdw-constitution:agent-state area:sdw-run -->
<!-- synthesized-through: 572 -->
## Current state

`sdw-run` executes exactly one specification through an eight-step, state-backed pipeline from ingestion and refinement through DAG decomposition, isolated implementation, LLM-judge conformance scoring, delivery commit, delegated code review, and pull-request shipping. Every transition persists isolated state under `.sdw/state/` and step artifacts under `{stateDir}/{slug}/{runId}/`, so interrupted or paused runs resume without repeating accepted work.

In the default path, Step 1 validates readiness, activates the configured feature branch (when enabled), and optionally derives an agentic specification; Step 2 conducts a refinement round producing a structured technical blueprint; and Step 3 decomposes the specification into complexity-gated DAG execution units with target write sets and ordered-step coverage. Step 4 dispatches ready tasks one at a time in `subagent` mode (or in parallel disjoint waves when `enableParallelDAG` and worktrees are effective), corroborating accepted evidence against the dispatch baseline and saving each accepted task as a scoped checkpoint commit and tag.

Steps 5 through 8 verify and deliver the change. Step 5 scores conformance with a fresh-context LLM judge fenced to acceptance criteria and a capped diff (reusing passing Step 4 gate records on matching tree hashes). Step 6 runs secret-leak scanning and commits remaining accepted files plus registry sync state. Step 7 delegates review to `sdw-code-review` and remediation to `sdw-fixer`, enforcing adversarial runtime probes (`probes[]`) for executable-code diffs and stamping `startedAt` and `completedAt` via a single timestamp helper. Step 8 delegates pre-PR verification gates, branch publishing, pull-request creation or reuse, review convergence, and constitution drift blocking to `sdw-ship-pr`, recording the delivery outcome in run state.

`sdw-run` supports explicit alternative execution modes without breaking isolation: `--turbo` waives Steps 3, 5, and 7 while enforcing size guardrails and an AC-evidence completeness gate; `--second-pass` refines an already-delivered specification; `--dry-run` validates and prints the plan without side effects; and `--sandbox` runs the full pipeline in a local clone that never pushes or opens a pull request, later landed and re-evaluated on the feature branch through `sandbox promote`. Host-owned roles route through native `host-subagent` envelopes with PID-less `native_dispatched` records under `{stateDir}/runner/`, while cross-harness external models route through `sdw_runner.cjs` `cli-runner` dispatches with stripped foreign harness env prefixes; incompatible host/model pairs fail closed. Multi-agent pre-flight probes each unique resolved `binaryPath` once per call with a `15000ms` default timeout, retries once on transient `ETIMEDOUT` only, and includes the underlying error code in persistent failure messages. A binary whose `--version` probe exits non-zero fails closed at once with an `EXIT_<status>` code and no retry, so a broken CLI never masquerades as a runnable one.

## Architecture & stack

- Current stack choice: Node.js >=22.20.0 with CommonJS `.cjs` modules and standard-library APIs only (with `@opencode/cli` for local review/dispatch tooling); this stack is replaceable by an equivalent runtime.
- Binding observable contracts: the 8-step state machine, CLI subcommands and flags, run-state and artifact schemas, task evidence and dispatch envelope contracts, prompt template rendering guarantees, checkpoint tags, and exit codes (`0`, `1`, `2`, `4`, `5`) must stay observable on a rebuild.
- Template-driven prompt assembly: static dispatch prompt blocks live in `skills/sdw-run/templates/*.md` and are loaded fail-closed at render time with no embedded fallback copies, while conditionals, placeholders, and section ordering remain in `.cjs` builders. Normalized prompt hash pins exclude checkout-absolute paths so rendering verifies identically across machines.
- Shared role-brief catalog: every dispatched prompt opens with a role brief from `skills/sdw-run/references/role_briefs.md` showing provider, model, effective effort, and harness (stating any effort deviation, or an `unresolved` marker when a value cannot be resolved).
- Shared gate-record deduplication: `gate_record.cjs` keys passing Step 4 test-gate outcomes by content tree hash (including untracked test files), letting Step 8 skip local reruns only on an exact hash match while always failing closed on missing, corrupt, or mismatched records.

## Business rules

- Exactly one specification runs per invocation; queues belong to `sdw-batch`, and duplicate open runs for the same specification are refused by the start guard.
- Pre-flight staleness gating refuses normal runs on registry-completed specifications (naming `--second-pass` and `--force` as remedies) and returns a structured already-implemented outcome for pending specifications with prior delivery commits so `sdw-batch` can skip and continue. Step 2 records non-blocking advisories when constitution hints match a pending spec.
- Mode (`state.mode`), verification scope (`state.verification`), and DAG thresholds (`state.dag`) lock at run creation; resume inherits them and refuses mismatched `--turbo` or `--full-tests` flags before mutating state.
- Every task prompt enforces the write-set rule (read any project file, write only files in the task write set) and forbids spawning nested subagents. Subagent prompts name the parent/host as `task finish` submitter and forbid worker submission; command-mode prompts name the CLI submitter and fail closed via `applyCommandModeReportContract` if any template anchor is missing.
- Accepted tasks must corroborate changes against the dispatch baseline, map changed files inside the task write set, satisfy declared `exactFileWaivers` truthfully (or record valid `noChange`/`noChangeReason` completions), carry required `tests[]` (`name`/`status`) entries, and satisfy mapped `riskEvidence` pointers before checkpoint committing.
- Step 4 refuses completion until every DAG task is accepted and configured build, test, and opt-in fault-injection gates pass. Step 6 refuses delivery commits while Step 4 is incomplete or security checks fail.
- Step 7 accepts severities `critical`, `warning`, and `info`; blocking findings are `critical` and `warning`. Round 1 passes without fixer dispatch when no blocking finding exists. Executable-code diffs require read-only or disposable `/tmp` adversarial runtime probes recorded as `probes[]`, failing closed if `baseCommit` is missing or unverifiable. Review-fix commits bind evidence to the active `runId` and `round`, run verification itself before committing, and widen to the full suite when touching `skills/**`, templates, or site inputs.
- Turbo mode is explicit only, skips Steps 3, 5, and 7, forces sequential Step 4 dispatch, enforces `turboGuardrailMaxAcs` (default `15`) and `turboGuardrailMaxTargetFiles` (default `6`) against declared target files, and requires `acEvidence` mapping every acceptance criterion before checkpointing.
- Sandbox runs force `scmProvider` to `none`, exclude `.sdw/sandbox/`, fence every dispatch prompt to the absolute clone root as the exclusive write directory, reject escaping `filesChanged` paths (including traversals and linked `node_modules` junctions), and never push or open pull requests. `sandbox promote` refuses dirty source trees, detached `HEAD`, incomplete or below-threshold runs, non-empty excluded paths, or non-ancestor bases.
- Reloadable configuration (`activeProfile`, `profiles`, `llmConfig`, `enableMultiAgent`, `runner`) re-reads and validates `.sdw/config.json` from the primary project root at every `sdw-run` step/dispatch boundary and `sdw-batch` item boundary, emitting a single-line change notice only when the persisted `lastConfigDigest` changes and failing closed (exit `1`) on malformed JSON, schema violations, or incompatible bindings while preserving locked creation-time snapshots (`state.mode`, `state.verification`, `state.dag`, and batch `manifest.policy.*`) and in-flight workers.
- Node.js version pinning checks `process.version` against `>=22.20.0` before test suites and verification gates execute, failing fast with an actionable `nvm use` message when outside range.

## Features / behavior

- **Eight-step pipeline and resume:** Step 1 creates run state, applies the `strictMode` readiness guard (`ready-to-implement` required when `strictMode: true`; draft/awaiting-approval auto-advanced when `false`/absent), and activates `feature/{specSlug}` when `useFeatureBranches` is enabled. Step 2 merges grilling and constructive planning into a blueprint with resolved gaps, target files, architectural approach, and test plan. Step 3 writes DAG tasks, `orderedStepCoverage` (emitting dedicated units or failing on `unmapped-ordered-step`), and wave levels; `dag preview` inspects plans without side effects.
- **Sequential and parallel DAG dispatch:** Default `subagent` mode pauses with exit code `4` after dispatching one ready task. Opt-in `enableParallelDAG` (above `parallelDagMinAcs`, default `6`) emits envelopes for pairwise disjoint tasks in a wave, each inside its own worktree under `.sdw/worktrees/{runId}/{taskId}`, integrating accepted tasks sequentially via cherry-pick and preserving conflicted worktrees on exit `1`. Fallback reasons are `small-work`, `sandbox`, `turbo`, `no-worktrees`, and `no-git`.
- **Worktrees and checkpoints:** When effective (`useWorktrees: true` or `--worktrees`), tasks receive exclusive worktrees with preflight checks for git availability, repository status, writability, and collisions. Accepted tasks commit as `task({specSlug}): {taskId}` with tag `sdw-checkpoint-{runId}-{taskId}` (opt out `--no-task-checkpoint`). Explicit `noChange` completions record `HEAD` with no commit, tag, or worktree integration.
- **Task evidence and dispatch visibility:** Envelopes display and persist harness adapter, model, and effort, emit `outOfFenceTestReferences` warnings (capped at 10 candidates, non-blocking) for pre-existing failing tests outside the task fence, and include `--root "<clonePath>"` strictly during sandbox runs. Prompt evidence schemas document `tests[]`, `exactFileWaivers`, `noChange`/`noChangeReason`, and turbo-only `acEvidence`.
- **Conformance scoring and split-judge:** Step 5 embeds only the capped diff (`DIFF_BYTE_LIMIT`) in the judge prompt while keeping the uncapped diff on disk for split-judge completion (`references/split_judge_protocol.md`). Passing Step 4 gate summaries on matching tree hashes instruct the judge to rely on them rather than rerunning the full suite. Verdict submissions accept fresh verdict files newer than dispatch even past wall-clock timeout and fail closed if missing or stale.
- **Code review and remediation:** Step 7 dispatches fresh-context reviewer and fixer subagents, aggregates duplicate defects by class, stamps `startedAt` once and `completedAt` on terminal completion (with legacy backfill), supports exhaustion recovery via `resume --run-id <id> --review-max-iterations <higher>`, and records `riskChecks` entries per mapped risk.
- **Native vs. CLI runner dispatch:** Host-owned roles emit native `host-subagent` envelopes (omitting the CLI runner command) with PID-less `native_dispatched` records under `{stateDir}/runner/` and timeout-based staleness. Cross-harness external models invoke `sdw_runner.cjs` `cli-runner` dispatches with stripped foreign harness env prefixes, failing closed on incompatible host/model pairs. `claude-code` detection recognizes `CLAUDECODE`, `CLAUDE_CODE_ENTRYPOINT`, and `CLAUDE_CODE_SESSION_ID` independently (returning `generic` when only ambient keys are present), `normalizeAgentName`/`resolveRoleConfig` normalize `claude` to canonical `claude-code`, host-subagent dispatch maps canonical IDs (`claude-opus-*`, `claude-sonnet-*`, `claude-haiku-*`, `claude-fable-*`) to Agent aliases (failing closed on unmapped IDs and omitting effort unless explicitly non-default), headless `claude -p` emits `--permission-mode` per role (`plan` for `judge`/`reviewer`/`retro`, `acceptEdits` for writer roles), `--permission-prompts none`, and conditional `--effort`, child processes retain an exact 10-key `ANTHROPIC_*` allowlist alongside `CLAUDE_*`, and `sdw-config check` validates Claude profiles against the built-in `claude-aliases` source without invoking `claude models`. `dsh` CLI dispatches accept `opencode-go/*` models, generate an ephemeral `--patch` YAML declaring provider/model/effort (plus `llm-pi-ai` and `credentials` for pi-ai providers) cleaned up on settlement, pass `--approval-policy never` and role-scoped `--permission-mode`, and forward `DSH_*` plus provider API keys while stripping foreign harness markers.
- **Dry run, sandbox lifecycle, and promote:** `--dry-run` creates no state, branch, worktree, or clone. `--sandbox` clones committed `HEAD` shallowly (falling back to full clone when needed), removes `origin`, copies absent specs (`specCopied: true`), links `node_modules`, and refreshes `.sdw/sandbox/{runId}/report.md`. `sandbox promote` supports single and sequential multi-promote (repeated `--run-id` or `--run-ids`), stops on first refusal/conflict/`pending-eval`, re-runs verification gates, judge, and delegated review on the merged feature branch, marks `ship-ready` or `pending-eval`, and prompts interactively (default `no`) before removing a `ship-ready` clone.
- **Autonomous Step 8 delivery and resume:** Step 8 forwards `--ack-prepare` to `sdw-ship-pr`, blocks push/PR creation on post-fold constitution drift, syncs specification status (`implemented`) and registry row (`completed`) in the delivery commit when passing gates, and lets plain `resume` re-drive pending `review_pending`/`awaiting_merge` deliveries.
- **Second pass refinement:** `--second-pass` (alias `--refine`) skips Steps 2–3 in favor of a single `task-refine` task, closes gaps first before simplification, writes `{slug}-refine.md`, exits `0` with `refineOutcome: "no-change"` when no edits occur, or commits `refine({slug}): second pass refinement` and runs Steps 5–8 when code changes.
- **Turbo short path:** `--turbo` runs Step 2-lite (auto-resolving gaps unless `--interactive`), validates declared target files via `resolveDeclaredTargetFiles`, executes one synthetic `task-turbo` task, records Steps 5 and 7 skipped as `turbo`, passes `sdw-ship-pr` score checks as turbo-satisfied, and discloses CI-delegated review in the PR body.

## Data & state

- Run state: `.sdw/state/{runId}.state.json` records step statuses, `mode`, `verification`, `dag`, `turboFallback`, `branch`/`baseBranch`/`baseCommit`, `dispatch` active task set, `taskStates`, `codeReviewState` (with `startedAt`, `completedAt`, `round`), `sandbox`, `retroCommand`, `blockedGate`, and `shipStatus`.
- Step artifacts: `{stateDir}/{slug}/{runId}/` stores `{slug}-step-2.md`, `{slug}-step-3.md`, `{slug}-step-5.md`, `task-{taskId}.prompt.md`, `step-5-judge.prompt.md`, `{slug}-step-4-fault-injection.json`, and `{slug}-refine.md` with metadata headers and project-root-relative forward-slash paths.
- Runner and gate records: `{stateDir}/runner/` stores PID-less `native_dispatched` records for native host-subagent dispatches; `gate_record.cjs` persists content tree hashes for test-gate deduplication.
- Sandbox metadata and worktrees: `{sandboxDir}/{runId}/sandbox.json`, `{sandboxDir}/{runId}/repo`, and `{sandboxDir}/{runId}/report.md` (default `.sdw/sandbox/`); task worktrees live under `.sdw/worktrees/{runId}/{taskId}` (both gitignored).
- Legacy states: run states without `mode`, `verification`, `dag`, or parallel dispatch fields read as `full`, `affected` (no override), `5/5/3`, and sequential single-task dispatch; legacy `codeReviewState` without `round` reads as round `1` and backfills timestamps on terminal completion.

## Configuration

- Execution and branching: `implementation.mode` (`subagent` default, `command`; legacy `handoff` rejected), `implementation.command`, `implementation.timeoutMs`, `implementation.envAllowlist`, `implementation.segregateTests`, `useFeatureBranches` (default `false`), `useWorktrees`, `sandboxDir` (default `{projectRoot}/.sdw/sandbox`), `strictMode`.
- Verification and gates: `requiredBuild` (default `false`), `runAllTests` (default `false`), `buildCommand`, `testCommand`, `prePrInstructions`, `prePrCommand`, `verification.testScope`, `verification.affectedTestCommand`, `verification.faultInjectionEnabled` (default `false`), `verification.faultInjectionCatalog` (default `.sdw/faults.json`).
- Decomposition and parallel execution: `dag.maxUnits` (default `5`), `dag.maxAcsPerUnit` (default `5`), `dag.maxFilesPerUnit` (default `3`), `enableParallelDAG` (default `false`), `parallelDagMinAcs` (default `6`).
- Guardrails and evaluation: `turboGuardrailMaxAcs` (default `15`), `turboGuardrailMaxTargetFiles` (default `6`), `scoreMin` (default `9`), `scoring.judgeMode`, `codeReview.mode`, `codeReview.maxIterations` (default `5`), `harness.adapter`, `harness.effortVariants`, `llmConfig`, and `enableMultiAgent`.

## Interfaces

- Pipeline execution: `node skills/sdw-run/scripts/sdw_run.cjs run <specPath> [--dry-run] [--turbo] [--turbo-forced] [--full-tests] [--second-pass|--refine] [--sandbox] [--interactive] [--no-worktrees] [--no-feature-branch] [--worktrees] [--skip-pr] [--review-max-iterations <n>] [--new-run]`
- Task and evaluation commands: `task next [--run-id <runId>] [--json]`, `task finish --run-id <runId> --task <taskId> --evidence <evidencePath> [--no-task-checkpoint]`, `task abandon --run-id <runId> --task <taskId> --reason <text>`, `score submit --run-id <runId> --verdict <path>`, `review submit`, `review fix-finish`.
- Inspection and recovery: `resume [--run-id <id>] [--full-tests] [--review-max-iterations <n>]`, `status`, `dag preview --spec <path> [--json]`.
- Sandbox lifecycle: `sandbox list`, `sandbox report --run-id <runId>`, `sandbox clean --run-id <runId>`, `sandbox promote --run-id <runId> [--run-id <runId> ...] [--run-ids <id1,id2,...>] [--dry-run] [--interactive]`.
- Exit codes: `0` success, `1` failure/refusal/conflict, `2` below-threshold score re-implementation loop, `4` normal subagent dispatch pause, `5` Step 5 judge pause.

## Constraints

- Node.js >=22.20.0 with CommonJS `.cjs` modules and standard-library APIs only; zero runtime npm dependencies.
- All persisted state, artifact, and sandbox paths stay portable inside the project root (with `sandboxDir` supporting `{projectRoot}`, `{skillsRoot}`, and `{temp}` tokens and rejecting custom paths resolving inside the project root other than the default).
- Conformance discovery fails closed on broken or escaping symlinks (exit `2`), and `sdw-run` never mutates files outside the active write set or sandbox clone fence.
- Dispatch prompts remain self-contained without embedding cumulative transcripts; missing template fragments fail closed naming the missing path.

## Vocabulary

- **sdw-run**: Product area implementing the single-specification eight-step execution pipeline.
- **refinement**: Step 2 phase combining adversarial gap analysis with a constructive technical blueprint.
- **write set**: Project-relative file list assigned to a task; workers may read any project file but write only inside their write set.
- **checkpoint commit**: Scoped commit (`task({specSlug}): {taskId}`) and tag (`sdw-checkpoint-{runId}-{taskId}`) created immediately when `task finish` accepts a task.
- **native_dispatched**: PID-less dispatch record stored under `{stateDir}/runner/` for host-owned native subagent roles.
- **orderedStepCoverage**: Step 3 mapping guaranteeing every ordered-step deliverable naming concrete target files belongs to a DAG task unit.
- **ship-ready**: Sandbox promotion outcome recorded only after merge, verification gates, post-merge judge, and post-merge review all succeed.
- **pending-eval**: Sandbox promotion outcome when a merge landed cleanly but post-merge evaluation failed or remains incomplete.

<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00001 | SDW Implement Orchestrator Skill |
| 00004 | Rename sdw-implement to sdw-orch (sdw-orchestrator) |
| 00005 | SDW Orchestrator Multi-Spec Batch Execution |
| 00010 | SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees |
| 00013 | SDW Orchestrator Refinement Step & Pre-PR Verification Gates |
| 00014 | SDW Orchestrator Step Artifacts Persistence |
| 00015 | SDW Orchestrator Implementation Execution Contract & Evidence Gate |
| 00028 | SDW Orchestrator Sequential Subagent Implementation Dispatch |
| 00029 | SDW Orchestrator Sandboxed Execution and Plan-Only Dry Run |
| 00037 | SDW Run Retrospective Candidates |
| 00044 | Add .gitattributes and per-task save in sdw-orch DAG |
| 00070 | Rename the sdw-orch skill to sdw-run |
| 00071 | sdw-run: sync spec state in the delivery commit, then ship/converge/merge autonomously on success |
| 00081 | sdw-run: reviewer prompt does not enumerate allowed finding severities; review submit rejects nitpick |
| 00083 | sdw-run: task prompt Evidence Schema omits required tests[] entry shape (name/status), causing first-pass task finish rejections |
| 00084 | sdw-run: DAG target files omit spec-named production files and documentation files required by doc ACs |
| 00093 | SDW Run Sandbox Promote: Apply a Successful Sandboxed Run to the Real Workspace |
| 00094 | fix: sdw-run dispatch envelopes hide resolved llmConfig model/effort and sandbox follow-up commands omit --root |
| 00100 | sdw-run Step 8 cannot forward --ack-prepare (prePrDiscovery=block uncompletable via sdw-run) |
| 00120 | Retro RETRO-102: sdw-run resume must re-drive ship convergence/merge for review_pending runs |
| 00127 | Analysis: sdw-run token load per dispatch and safe line-count reduction (v0.11.0 baseline) |
| 00130 | sdw-run prompt hash pins embed checkout-absolute paths and fail on other machines |
| 00138 | fix: fail fast when test and sdw-run gates run under non-pinned Node (22.x required) |
| 00142 | feat(sdw-run): --turbo short path skips DAG, judge, and local code review; PR fix/converge loop retained; sdw-batch turboBatch auto/on/off |
| 00161 | feat(sdw-run): parallel DAG dispatch of independent tasks behind enableParallelDAG (default false) |
| 00162 | feat(config,sdw-run): configurable DAG decomposition thresholds (dag.maxUnits, dag.maxAcsPerUnit, dag.maxFilesPerUnit) |
| 00164 | fix(sdw-run): test_selection dynamic-specifier check false-positives on string-embedded require(), forcing full suite for test-only changes |
| 00167 | fix(sdw-run,sdw-rules): gate review-fix commits on verification; doctor must scan product-skill purity |
| 00168 | feat(sdw-run): pre-flight staleness gate (block normal runs on registry-completed; Step 2 already-satisfied advisory) |
| 00169 | fix(sdw-run): DAG task fences can exclude spec-required files, caught only at Step 4 gate (config template sync) |
| 00174 | feat(sdw-run): give every dispatched agent role a capability brief in its prompt |
| 00176 | perf(sdw-run,sdw-batch): map ordered-step deliverables into DAG tasks and stop non-target paths from inflating the turbo file count |
| 00177 | perf(sdw-run): slim Step 5 judge (capped diff, no judge-internal full-suite rerun) and early-stop Step 7 review after clean round 1 |
| 00178 | perf(sdw-run,sdw-ship-pr): dedupe Step 4 and Step 8 test gates via tree-hash gate record |
| 00182 | fix(sdw-run): ordered-step tasks with no ACs can finish evidence validation |
| 00183 | fix(sdw-run): turbo runs persist required regression tests instead of discarding them |
| 00184 | fix(sdw-run,sdw-config): resolve llmConfig at each dispatch so mid-session model changes apply to the next dispatch |
| 00186 | fix(sdw-run): turbo target-file resolution counts Exact-files declarations so the task write set covers the specification files |
| 00187 | fix(sdw-run): harness detection prefers the running session over installed-harness markers so subagents inherit the session harness |
| 00189 | fix(sdw-run): task prompt evidence schema omits exactFileWaivers and other task-finish fields workers need |
| 00190 | fix(sdw-run): generated task prompts contradict subagent finish ownership (Finish Command tells worker to run task finish, host owns submission) |
| 00191 | fix(sdw-run): command-mode prompt template rewrite can silently no-op when template wording changes |
| 00192 | fix(sdw-run): stale prompt-contract assertions outside task fence surface only after worker runs full suite |
| 00194 | sdw-run dag_planner: task write-sets omit files the implementation actually needs |
| 00196 | fix(sdw-run): enforce spec-declared test obligations and exact-files list parsing |
| 00202 | fix(sdw-run): dag_planner extracts prose/code fragments and drops declared Exact files from task write sets |
| 00213 | fix(sdw-run): surface git commit stderr in task finish checkpoint failures |
| 00214 | fix(sdw-run): ignore pre-existing unowned dirt in review fix-finish fence |
| 00215 | fix(sdw-run): infer dispatch identity provider for slashless model IDs (e.g., Google Gemini on antigravity) |
| 00216 | feat(sdw-run): brainstorm native harness auto-compaction between workflow steps (agent-agnostic context check) |
| 00220 | fix(sdw-run): prevent duplicate Step 7 review round records and overwritten reports |
| 00221 | fix(sdw-run,sdw-config): validate activeProfile models against executing harness and record model fallback |
| 00226 | feat(sdw-run): honor useWorktrees in every run mode with safe per-task worktree isolation |
| 00377 | sdw-run: wire fault-injection verification as an opt-in Step 4 gate substep |
| 00386 | fix(sdw-run): fail closed on missing or invalid task worktree in task finish |
| 00387 | fix(sdw-run): preflight every command-mode worktree before executing any task |
| 00388 | fix(sdw-run): accept clean no-change worktrees after parallel integration advances primary HEAD |
| 00389 | fix(sdw-run): make subagent worktree prompts anchor evidence paths to primary state |
| 00390 | fix(sdw-run): reject nested non-git workspaces during worktree preflight |
| 00391 | fix(sdw-run): preserve the shared wave base commit for parallel rejoin dispatch |
| 00398 | Enforce configured effort variants in sdw-run dispatch prompts and harness commands |
| 00411 | Add sdw_runner.cjs per-role CLI dispatcher for sdw-run, sdw-batch, and sdw-yolo |
| 00504 | feat(sdw-run,sdw-ship-pr,sdw-config): Enforce Step 7 adversarial probes, upgrade reviewer model to muse-ember-1.1 max, and block Step 8 on constitution drift |
| 00515 | feat(sdw-run,sdw-config): dispatch host-owned roles through native subagents and external models through sdw_runner |
| 00511 | fix(sdw-run): Stamp startedAt and completedAt on Step 7 code_review state |
| 00151 | perf(sdw-run,sdw-ship-pr): affected-file test selection during the run; full suite only at ship |
| 00536 | feat(sdw-run,sdw-config): adapt dsh CLI dispatch for per-role model, effort, and opencode-go provider selection |
| 00549 | fix(sdw-run): deduplicate multi-agent preflight binary probes, raise timeout, and retry transient ETIMEDOUT |
| 00553 | docs(sdw-run): correct the 00549 validation command naming the deleted tests/sdw_runner.test.cjs |
| 00571 | feat(sdw-run,sdw-config): fully adapt the claude-code harness for llmConfig agent "claude" |
| 00572 | feat(sdw-run,sdw-batch): reload .sdw/config.json at each workflow step boundary |
| 00573 | refactor(sdw-run,sdw-config): abstract agent runners behind pluggable base-class interface, one implementation per agent CLI |
| 00576 | fix(sdw-run): include Exact-files new paths in writeSetDeclarations and respect dependency order in dag_planner |
| 00581 | fix(sdw-run): handle missing --evidence file when opencode judge/reviewer prints valid JSON to stdout |
| 00583 | fix(sdw-run): include required riskEvidence.<INV> keys in generated task prompt evidence template |
| 00598 | fix(sdw-run): exclude untracked pending rows from index.specs.md in Step 6 delivery commit |
<!-- /sdw-constitution:managed -->
