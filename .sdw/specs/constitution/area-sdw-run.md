# Area — sdw-run
<!-- sdw-constitution:managed area:sdw-run -->
## Current state

<!-- sdw-constitution:agent-state area:sdw-run -->
<!-- synthesized-through: 100 -->
`sdw-run` executes exactly one specification through an eight-step, state-backed
pipeline, from ingestion and refinement through implementation, scoring, delivery,
review, and pull-request shipping.

- Step 1 resolves the project root, creates isolated run state under
  `.sdw/state/{runId}.state.json`, activates the configured feature branch, and derives
  an agentic specification only when the input needs derivation.
- Step 2 resolves decision gaps in a refinement round and persists the technical
  blueprint artifact; single-spec runs ask the user about remaining ambiguity, while
  batch runs auto-resolve gaps with recommended defaults.
- Step 3 decomposes the specification into DAG tasks with context prompts, dependencies,
  and target files, and persists the DAG artifact for inspection and resume.
- Step 4 dispatches one ready task at a time to a context-fenced subagent in the default
  mode, or to the configured command in topological order; each worker executes its
  prompt file and returns an evidence report for `task finish`.
- Accepted tasks are corroborated against the dispatch baseline and saved immediately as
  a scoped checkpoint commit of their `filesChanged`, plus a checkpoint tag, so accepted
  work survives a crash or reset between tasks.
- Command-mode execution can use per-task git worktrees when configured, while subagent
  mode runs in the primary tree with dispatch-baseline corroboration; `--dry-run`
  validates and prints the plan while executing nothing, and `--sandbox` runs the
  pipeline in an isolated local clone that never pushes or opens a pull request.
- Dispatch envelopes print and persist the resolved harness adapter, model, and effort,
  the subagent brief instructs the orchestrator which model to spawn with (inheriting the
  host model for `current`), and sandbox follow-up commands carry `--root "<clonePath>"`.
- `sandbox promote --run-id <runId>` lands a completed sandboxed run on the spec's feature
  branch by fetch-and-merge, then re-evaluates the merged result with verification gates,
  judge, and delegated review before marking it ship-ready; sandbox-mode prompts are fenced
  to the clone root as the exclusive write directory.
- Step 5 scores conformance with an LLM judge fenced to the acceptance criteria and the
  generated diff, Step 6 runs the delivery commit and security gate, and Step 7
  delegates review to `sdw-code-review` with findings remediated through `sdw-fixer`.
- The Step 7 reviewer prompt enumerates the accepted severities `critical`, `warning`,
  and `info`; blocking findings are `critical` and `warning`, with the fix ceiling and
  residual findings recorded when the ceiling is reached.
- Step 8 delegates pre-PR gates, branch publishing, pull-request creation or reuse,
  review convergence, and spec-state sync in the delivery commit to `sdw-ship-pr`, then
  records the delivery outcome in run state.
- Task prompt evidence schemas spell out the required `tests[]` entry shape
  (`name`/`status`), so worker evidence is accepted at first `task finish`.
- DAG target files include spec-named production and documentation files required by
  documentation acceptance criteria, alongside inferred and test paths.
- Step 8 forwards `--ack-prepare`, so `prePrDiscovery: block` obligations are
  completable through `sdw-run` instead of only standalone shipping.
- Plain `resume` of a `review_pending` run re-drives ship convergence and merge once
  checks settle, instead of stranding the delivery in pending review.
- Dispatch prompt texts live as section fragments under `templates/*.md`, loaded
  at render time fail-closed with byte-identical rendering (00127); the
  split-judge completion protocol is an on-demand reference linked from the
  orchestrator protocol, loaded only for truncated judge diffs.
- Prompt hash pins use portable, checkout-independent identity (never absolute
  checkout paths), so byte-identical rendering verifies across machines (00130).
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
| 00142 | feat(sdw-run): --turbo short path skips DAG, judge, and local code review; PR fix/converge loop retained; sdw-batch turboBatch auto/on/off |
| 00138 | fix: fail fast when test and sdw-run gates run under non-pinned Node (22.x required) |
<!-- /sdw-constitution:managed -->
