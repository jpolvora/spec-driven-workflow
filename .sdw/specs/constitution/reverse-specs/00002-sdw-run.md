---
id: "00002"
slug: "00002-sdw-run"
title: "sdw-run reverse specification"
source: "local"
status: "draft"
specDate: "2026-12-18"
type: "feature"
---
# sdw-run reverse specification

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
- The same schemas now document the full worker-actionable evidence contract:
`exactFileWaivers` (path plus non-empty truthful reason, never a token edit)
and conditional `noChange`/`noChangeReason` sit beside turbo-only `acEvidence`,
while host-only Step 3 coverage waivers stay out of worker evidence; a
schema-completeness guard fails if a future finish-read field goes undocumented
(00189).
- Generated prompts now state submission ownership per dispatch mode: subagent
prompts name the parent/host as the `task finish` submitter and forbid worker
submission, while command-mode prompts name the CLI as submitter after the
subprocess exits; Report Contract and terminal section always agree (00190).
- Command-mode prompt rendering now fails closed: the exported
`applyCommandModeReportContract` helper throws naming any missing
report-contract template anchor instead of silently leaving subagent wording
in a command-mode prompt (00191).
- Dispatch envelopes now carry an `outOfFenceTestReferences` warning when
test files outside the dispatched task fence already fail against earlier
checkpoints: selection is a pure exported helper over committed changes
since `baseCommit`, probing is capped at 10 candidates, and probe failures
never block dispatch (00192).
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
- Every dispatched prompt opens with a role capability brief from one catalog
(`skills/sdw-run/references/role_briefs.md`, keyed by role id, capped at about
10 lines): mission, expected expertise, explicit non-goals, and the resolved
provider, model, effective effort, and harness for that dispatch, stating any
harness effort deviation; an unknown role degrades to a named unresolved-role
marker and dispatch continues (00174).
- Step 3 assigns ordered-step deliverables naming concrete target files to a DAG
task unit even when no acceptance criterion covers them, records ordered-step
coverage per step, and stops before dispatch with an `unmapped-ordered-step`
notice when one cannot be assigned; ordered-step units with no ACs finish
evidence validation by recording the ordered step satisfied instead of a forced
AC claim (00176, 00182).
- Turbo eligibility (batch `auto` and Step 3) counts only declared target files:
the specification's Exact files declarations through the shared
`resolveDeclaredTargetFiles` resolver, excluding validation-command arguments,
regeneration script paths, and the specification file itself; that same declared
set becomes the turbo task write set, so workers can edit every declared file
without tripping the write-set gate (00176, 00186).
- Turbo deliveries persist spec-required regression test files in the same PR as
the production change: the turbo write set covers them and `task finish` fails
closed when a declared test file is unchanged, instead of discarding tests
authored in throwaway scripts (00183).
- The Step 5 judge prompt embeds only the capped diff (`DIFF_BYTE_LIMIT`); the
uncapped diff stays on disk unembedded. When Step 4 recorded a passing test
gate on the identical tree fingerprint, the judge prompt carries that gate
summary and directs the judge to rely on it instead of rerunning the full suite;
missing, stale, or mismatched evidence marks reuse unavailable and the judge
runs tests (fail-closed) (00177).
- `gate_record.cjs` records the Step 4 test-gate outcome keyed by a content tree
hash (HEAD plus working tree, including untracked test files); Step 8 local
test gates in `sdw-run` and `sdw-ship-pr` skip the rerun only on a passed record
with a matching hash, any mismatch or missing/corrupt record reruns
fail-closed, and CI always runs the suite (00178).
- Step 7 completes after review round 1 when the report has no must-fix findings
(`critical` or `warning`); `info`/`suggestion` findings are advisory and trigger
no fixer dispatch or round 2, while any must-fix finding continues to the fixer
and round-2 review (00177).
- `llmConfig` is re-resolved from `.sdw/config.json` at every dispatch start
(long loops re-resolve per round; batch delegation re-reads between items), so
mid-session model/effort edits apply from the next dispatch of that role with no
restart or refusal, and each envelope names what was resolved; the batch
turbo-guardrail `policy` snapshot remains the deliberate exception (00184).
- `harness.adapter: auto` prefers running-session environment evidence over
persistent install markers, so subagents inherit the session harness identity
and command (for example `opencode` in an OpenCode session); explicit
`harness.adapter` configuration still wins over detection (00187).

Goal: `sdw-run` executes exactly one specification through an eight-step, state-backed

Why: The Product Constitution records the current behavior of sdw-run.

User-visible change: `sdw-run` executes exactly one specification through an eight-step, state-backed

Scope: Current-state behavior recorded in the Product Constitution for sdw-run.

Out of scope: Superseded behavior, history, and implementation details not recorded in the Product Constitution.

Human-owned decisions: The Product Constitution for sdw-run is the current-state source of truth.

## Implementation Plan

Provenance: experimentally generated from the Product Constitution.

### Design Intent

Establish a self-contained current-state specification for sdw-run that a builder can use without the original material.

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

- Step 2 is canonically renamed from `grilling` to `refinement`.
- It formally merges adversarial gap analysis (walking decision trees for bounds, errors, concurrency, state persistence) with constructive technical planning (mapping affected files, defining architectural interfaces, and outlining test strategies).
- Step 2 outputs a structured technical blueprint (`step[2].output = { gapsResolved: [...], blueprint: { targetFiles: [...], architecturalApproach: "...", testPlan: "..." } }`) that is directly ingested by Step 3 (`dag_planner.cjs`), eliminating heuristic guessing in DAG task construction.
- Step 8 introduces opt-in verification passes before allowing delivery commit push and PR creation:
- `requiredBuild` (boolean, default: `false`): when enabled, executes a project build command (default: `npm run build` or `buildCommand`).
- `runAllTests` (boolean, default: `false`): when enabled, executes the full test suite (default: `npm test` or `testCommand`).
- If both flags are `false`, these verification steps are bypassed cleanly.
- If enabled and a build or test fails, the orchestrator triggers an automated surgical fix loop (up to a bounded iteration limit, default 3).
- Any fix commit created during this loop must pass security secret leak checks before being committed.
- If failures cannot be resolved within the iteration limit, the workflow halts with a non-zero exit code and persists the failure state to `.sdw/state/{runId}.state.json`, prohibiting remote push or PR assembly.
- Supports optional project-specific pre-PR instructions and automation defined in `AGENTS.md`, workspace rules, or configured via `prePrInstructions` and `prePrCommand`.
- Enables teams to enforce bespoke pre-submission tasks (such as semantic version bumps in `package.json`, updating changelogs, or synchronizing documentation).
- The orchestrator validates that pre-PR requirements are satisfied before marking the specification ready for PR creation, committing any generated changes safely under secret leak inspection.
- **Directory layout:** each workflow run persists its own artifacts in its own directory, `{stateDir}/{slug}/{runId}/`, where `{stateDir}` is the resolved SDW state directory, `{slug}` is the specification slug, and `{runId}` is the orchestrator run identifier.
- **State linkage:** when an artifact file is written, the run state file is updated to record the run artifact directory and the artifact path for the corresponding step, so artifacts remain discoverable from state.
- **Scope:** only steps 2, 3, and 5 emit artifacts. Step 1 is excluded because its input and output already exist as the specification file; steps 4, 6, 7, and 8 remain unchanged in this iteration.
- `skills/sdw-run/scripts/sdw_run.cjs`: Step 6 creates the delivery commit from accepted evidence files plus `.sdw/ Step 8 delegates to `sdw-ship-pr` without `--merge`.
- `skills/sdw-spec/scripts/spec_index.cjs` and `skills/sdw-spec/scripts/spec_sync.cjs`: registry rendering owns the status definitions, the specification table, and the trailing newline; any other trailing section is discarded on rewrite.
- `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`: already supports `--poll-pr` and `--merge`, so autonomous delivery is a wiring problem rather than a new capability.
- Issue #81 records the observed failures above with commit evidence.

### Acceptance criteria

- Producers: the `--turbo` flag at run creation records the run mode; for batch runs the `turboBatch` config value and batch `--turbo` switch are snapshotted into the manifest at creation and each item's `modeDecision` is produced at delegation (and finalized at the Step 3 slot for `auto` items); Step 2-lite produces the blueprint under unattended semantics; the guardrail producer is the Step 2-resolved AC count and target-file list; Step 3/5/7 producers are replaced by recorded skipped states; the synthetic turbo task is produced by the orchestrator in place of the DAG planner output; the evidence-completeness gate produces acceptance or a named rejection at task finish.
- Legacy data: the pre-normalization local hash pin is superseded by the normalized pin; no persisted artifact, run state, or consumer file depends on the raw hash value.
- When a human-friendly source spec is provided, the orchestrator shall derive an agent-optimized specification.
- Where the input specification is pre-formatted for agents, the orchestrator shall skip the specification derivation step.
- When performing the grilling round, the orchestrator shall walk decision tree paths to identify specification gaps.
- If unresolvable gaps remain after consulting context and memory, then the orchestrator shall query the user with options and a recommended default.
- The orchestrator shall generate a DAG task plan based on complexity analysis of the refined specification.
- When dispatching DAG tasks, the orchestrator shall run subagents in isolated contexts.
- When task implementation completes, the orchestrator shall compute a specification conformance score against touched files.
- While the conformance score remains below the configured threshold, the orchestrator shall loop back to implementation with attached feedback.
- When the conformance score meets the threshold, the orchestrator shall create a delivery commit.
- When comparing the delivery commit to the base commit, the orchestrator shall execute an automated code review.
- While unresolved code review findings exist, the orchestrator shall apply fixes and record update commits.
- When all review findings are resolved, the orchestrator shall prepare a pull request and mark the specification completed.
- Where remote PR review monitoring is enabled, the orchestrator shall poll for open PR comments and apply surgical fixes until resolved.
- If an unrecoverable subagent execution failure occurs, then the orchestrator shall persist the error state and halt execution.
- The system shall move the split-judge subsection text of `skills/sdw-run/references/orchestrator_protocol.md` (the `diffTruncated: true` completion bullets in the Step 5 section) verbatim into `skills/sdw-run/references/split_judge_protocol.md`, replacing it in the protocol with a short stub that links the new reference and states it is loaded only when `diffTruncated` is true; `skills/sdw-run/SKILL.md` shall remain unchanged.
- When the skill is loaded by an agent, the system shall output `"sdw-orch loaded."` as its canonical announcement header.
- The system shall support invocation names `sdw-orch`, `sdw-orchestrator`, and `orch` in the skill YAML frontmatter.
- When executing the CLI entrypoint, the system shall provide the primary and only launcher at `skills/sdw-orch/scripts/sdw_orch.cjs`.
- The system shall update internal module requires across `state_manager.cjs`, `score_evaluator.cjs`, and helper scripts to reference `sdw-orch`.
- When test suites execute, the system shall verify orchestrator functionality via `tests/sdw_orch.test.cjs`.
- The system shall update repository documentation, schema references, and cross-skill specifications to reflect `sdw-orch` as the canonical orchestrator name.
- If legacy automation still invokes the removed `skills/sdw-implement/` path, then the system shall fail loudly with a standard module-not-found error instead of providing a wrapper.
- The system shall support variadic specification arguments for the `run` subcommand to execute multiple specifications in sequential queue order.
- When multiple specifications are provided, the system shall initialize a batch manifest file at `{stateDir}/batch-{batchId}.json` tracking queue progress.
- When a specification in the batch queue completes execution successfully, the system shall update the batch manifest and invoke `sdw-spec sync` to reconcile specification status.
- If a specification in the batch queue fails execution and the continue-on-error flag is omitted, then the system shall halt batch execution and record the failure state in the batch manifest.
- Where the continue-on-error flag is provided via `--continue-on-error`, the system shall log the failed specification and continue processing subsequent specifications in the queue.
- When the `resume-batch` subcommand is executed, the system shall restore queue state from the specified or latest batch manifest and resume from the first non-completed specification.
- If an input specification file in the batch queue does not exist on disk, then the system shall reject starting the batch before any specifications execute.
- Where the dry-run flag is provided via `--dry-run`, the system shall validate all queued specifications and display the execution plan without executing any tasks.
- When all specifications in the batch complete, the system shall emit a comprehensive summary report displaying per-specification execution status, elapsed duration, and commit or pull request references.
- While executing a batch item, the system shall fence subagent context to the current specification without leaking transcripts from preceding batch items.
- While executing a multi-specification batch queue, the system shall run continuously in unattended mode from first to last specification without conversational check-ins or user confirmation between specifications.
- While executing a batch queue, the system shall auto-resolve specification decision gaps using recommended defaults.
- The system shall support the optional `useFeatureBranches` boolean property in `.sdw/config.json` that defaults to `false`.
- If `useWorktrees` or `useFeatureBranches` hold non-boolean values, then the system shall fail configuration validation with a non-zero exit code.
- The system shall register both properties in `.sdw/config.schema.json` and in the configuration reference documentation.
- While `useFeatureBranches` is `false`, the system shall execute the workflow on the currently checked out branch without creating any branch.
- When a run starts while `useFeatureBranches` is `true`, the system shall create or switch to a feature branch derived from the specification slug before step 1 executes.
- If the working tree is not clean when feature branch activation runs, then the system shall halt with a non-zero exit code and record the refusal in the run state.
- When the target feature branch already exists, the system shall switch to it and record that the branch was reused.
- The system shall record `branch`, `baseBranch`, and `baseCommit` in the run state file.
- The system shall include the active branch as head and the resolved base branch as base in the step 8 pull request payload.
- While `useWorktrees` is `false`, the system shall dispatch subagents against the primary working tree without creating git worktrees.
- When `useWorktrees` is `true` and the plan contains multiple tasks, the system shall create one exclusive git worktree per dispatched task under `.sdw/worktrees/{runId}/`.
- When the plan contains a single low-complexity task, the system shall skip worktree creation and record the skip reason in the run state.
- Consumers: `cmdRun` Step 4 consumes the plan and dispatch record; `task finish`/`task abandon` consume the active set; `resume` and `status` consume the recorded snapshot and active set; `dag preview` and dry-run consume the resolved config directly because they create no run state; `implementation_runner.integrateTaskWorktree` consumes the worktree path and branch created for each parallel task. `sdw-batch` and sandbox parallel sessions are not consumers of this feature and stay unchanged.
- When a worktree task completes, the system shall commit its changes and integrate the commit into the primary working tree by cherry-pick.
- If worktree integration produces conflicts, then the system shall halt with a non-zero exit code and preserve the conflicted worktree for inspection.
- The system shall remove task worktrees with `git worktree remove` only after confirming the worktree is clean and its commit is integrated.
- The system shall add `.sdw/worktrees/` to the repository `.gitignore` and document the directory in `.sdw/directory-structure.md`.
- If a git worktree command fails, then the system shall halt and record the error instead of silently falling back to inline implementation.
- When worktree creation is pending, the system shall verify git availability, repository initialization, and destination writability before proceeding.
- Where `--no-worktrees` or `--no-feature-branch` is passed at runtime, the system shall override the corresponding configuration value for that run and record the override.
- When the `status` subcommand executes, the system shall display the active branch and registered worktrees for the run.
- The system shall document the branch and worktree behavior in `skills/sdw-orch/SKILL.md` and the orchestrator protocol reference.
- The system shall designate Step 2 of the orchestrator workflow as "Refinement", merging adversarial grilling with constructive technical planning.
- When Step 2 executes, the system shall record a structured refinement output in run state containing resolved decision gaps and a technical blueprint with target files, architectural approach, and verification strategy.
- When Step 3 generates DAG tasks, the system shall ingest the technical blueprint from Step 2 to determine target files and task decomposition.
- The system shall support `requiredBuild` (boolean, default `false`) and `runAllTests` (boolean, default `false`) properties in `.sdw/config.json`.
- Where `runAllTests` is set to `true`, the system shall execute the configured test command as a mandatory prerequisite in Step 8 before creating the PR or pushing to remote.
- While `requiredBuild` and `runAllTests` are both set to `false`, the system shall skip build and test verification in Step 8.
- If a build or test execution fails during Step 8 verification, then the system shall attempt automated surgical fixes up to a configured iteration limit.
- When an automated fix is applied during Step 8 verification, the system shall perform a secret leak check before creating the fix commit.
- When a required build or test command fails, the system shall record the failure in the run state.
- Where project-specific pre-PR instructions or commands are configured, the system shall execute and verify the pre-PR requirements before marking the run ready for PR submission.
- When pre-PR instructions modify project files, the system shall stage the changes, verify secret leak safety, and include them in the delivery commit.
- The system shall register `requiredBuild`, `runAllTests`, `buildCommand`, `testCommand`, `prePrInstructions`, and `prePrCommand` in `.sdw/config.schema.json` and validate them in `sdw-config`.
- While executing Step 8 without remote push flags, the system shall evaluate the pre-PR gates and report readiness status without pushing to remote.
- The system shall persist run artifacts in the directory `{stateDir}/{slug}/{runId}/`, where `{stateDir}` is the resolved SDW state directory, `{slug}` is the specification slug, and `{runId}` is the orchestrator run identifier.
- When Step 2 (grilling/refinement) completes, the system shall write a refinement result artifact named `{slug}-step-2.md` containing the detected decision gaps, the resolution applied per gap, the decision tree walk summary, and the refined spec content snapshot.
- When Step 3 (DAG generation) completes, the system shall write a DAG artifact named `{slug}-step-3.md` containing the complexity analysis, the task decomposition with dependencies, covered acceptance criteria, target files, and per-task context prompts.
- When Step 5 (conformance scoring) completes, the system shall write a preliminary implementation report artifact named `{slug}-step-5.md` containing the implementation summary and the conformance score explanation.
- The system shall derive each artifact filename as `{slug}-step-{N}.md` from the specification slug recorded in the run state including its 5-digit numeric prefix.
- When a step artifact file is written, the system shall update the run state file to record the run artifact directory and the artifact path of the corresponding step.
- The system shall record artifact paths in run state relative to the project root using forward slashes.
- While resuming an existing run, the system shall reuse the same artifact directory that the run state records.
- If a step within scope is re-executed within the same run, then the system shall overwrite its existing artifact file with the updated content.
- If artifact persistence fails, then the system shall record the failure in the run state error list and continue workflow execution without changing run status.
- While a step is skipped or not executed, the system shall not create or modify an artifact file for that step.
- The system shall restrict step artifact persistence to Step 2, Step 3, and Step 5 of the 8-step pipeline.
- Where a step artifact is written, the system shall include a metadata header with the run identifier, specification slug, step number and name, status, and generation timestamp.
- The system shall document the artifact directory layout, filename convention, state fields, and failure policy in the `sdw-orch` skill documentation and the orchestrator protocol reference.
- The system shall replace the `implementation.mode` enum value `handoff` with `subagent`.
- The system shall default `implementation.mode` to `subagent` when the configuration key is absent.
- When Step 4 starts in `handoff` mode, the system shall write one prompt file per DAG task to `{stateDir}/{slug}/{runId}/task-{taskId}.prompt.md`.
- When Step 4 starts in `handoff` mode, the system shall set Step 4 status to `awaiting_implementation`.
- While Step 4 status is `awaiting_implementation`, the system shall keep the run status `paused`.
- The system shall provide a `task abandon` subcommand accepting `--run-id`, `--task`, and `--reason`.
- When `task finish` executes, the system shall validate the evidence file against the task evidence schema.
- If the evidence file is missing, malformed, or references an unknown acceptance criterion, then the system shall reject the task completion with a non-zero exit code.
- If a DAG task has uncompleted dependencies, then the system shall reject the task completion with a non-zero exit code.
- When a task commit is integrated via cherry-pick in worktree mode, the system shall remove the task worktree and its task branch.
- When `task finish` accepts evidence in worktree mode, the system shall commit the task changes inside the task worktree.
- If worktree mode is active and the task working tree contains no changes when `task finish` executes, then the system shall reject the task completion.
- If worktree mode is inactive and none of the files listed in `filesChanged` contain modifications in the primary working tree, then the system shall reject the task completion.
- Where a task covers non-testable criteria, the system shall accept an empty `tests` array in the evidence file.
- When every DAG task has accepted evidence, the system shall run the configured test command if `runAllTests` is true.
- If a required build or test command fails, then the system shall keep Step 4 incomplete.
- The system shall mark Step 4 completed only when every DAG task has accepted evidence.
- The system shall mark Step 4 completed only when all required build and test gates pass.
- When Step 5 evaluates an acceptance criterion, the system shall mark it verified only when an accepted task evidence record references that criterion.
- The system shall record per-criterion evidence links in the run state and the Step 5 score report.
- If Step 4 is not completed, then the system shall refuse to create a delivery commit.
- When `implementation.mode` is `command`, the system shall execute `implementation.command` once per DAG task with `{promptFile}`, `{taskId}`, `{cwd}`, `{slug}`, and `{evidenceFile}` substitutions.
- If the implementation command exceeds `implementation.timeoutMs`, then the system shall mark the task failed.
- If the implementation command exceeds `implementation.timeoutMs`, then the system shall terminate the process.
- The system shall pass only environment variables listed in `implementation.envAllowlist` to the implementation command.
- When a batch queue specification run exits with code 4, the system shall record `awaiting_implementation` in the batch manifest.
- While a batch specification status is `awaiting_implementation`, the system shall pause the batch queue.
- The system shall extend `.sdw/config.schema.json` with the `implementation` and `verification` configuration sections.
- The system shall reject `implementation.mode` values other than `handoff` or `command` during configuration validation.
- The system shall not mark Step 4 completed based solely on prepared task prompts.
- The system shall document the execution modes, state transitions, evidence schema, and exit codes in the `sdw-orch` skill documentation and orchestrator protocol reference.
- If `implementation.mode` is `handoff`, then the system shall fail configuration validation with a remediation message naming `subagent`.
- When `task next` executes, the system shall mark exactly one ready DAG task `dispatched` and record its sequence number and dispatch timestamp.
- If sandbox-mode evidence records a changed path that resolves outside the clone fence (an absolute path outside the root, a `..` traversal, or a path through the linked `node_modules` junction into the real tree), then the system shall reject the evidence with a non-zero exit code naming the escaping path and shall not commit it as a task checkpoint.
- When every DAG task is `completed`, the system shall report dispatch exhaustion by printing the `resume` command.
- If the task named by `task finish` is not the dispatched task, then the system shall reject the completion with a non-zero exit code naming the active task.
- When `task finish` accepts the dispatched task, the system shall record it `completed` and clear the active dispatch.
- When `task abandon` executes against the dispatched task, the system shall return it to `pending` and record the abandonment reason.
- When a task is dispatched, the system shall render `task-{taskId}.prompt.md` under `{stateDir}/{slug}/{runId}/` before marking the task `dispatched`.
- When a task is dispatched, the system shall emit an envelope containing the task id, prompt path, evidence path, specification path, assigned criteria, dependencies, and finish command.
- The system shall include in every dispatch envelope a subagent brief instructing the host agent to spawn exactly one worker for that envelope.
- The system shall include in every task prompt the verbatim text of its assigned acceptance criteria and the ids of every unassigned criterion.
- The system shall include in every task prompt a scope fence naming both the permitted and the forbidden modification targets.
- The system shall include in every task prompt an explicit prohibition on spawning further subagents.
- When a dispatched task depends on accepted tasks, the system shall include those tasks' summaries and changed files in its prompt.
- The system shall omit pre-filled test results from the evidence template embedded in each task prompt.
- The system shall include in every task prompt a report contract covering status, files changed, referenced criteria, executed tests, and blockers.
- When a task is re-dispatched after abandonment, the system shall include the partial progress already present in the working tree in the new prompt.
- The system shall require a `status` field in every task evidence file with the value `success`, `partial`, `failed`, or `blocked`.
- If the evidence `status` is not `success`, then the system shall reject the completion with a non-zero exit code quoting the reported status.
- If no file in `filesChanged` differs from the dispatch baseline, then the system shall reject the completion with a non-zero exit code.
- While the workspace is not a git repository, the system shall corroborate changes by file existence only.
- When Step 4 starts in `subagent` mode, the system shall dispatch the first ready task and exit with code 4.
- When `resume` runs with an active dispatched task, the system shall re-emit that task's dispatch envelope.
- When `resume` runs with incomplete tasks and no active dispatch, the system shall refuse verification gates and print the `task next` command.
- When `task finish` accepts a task, the system shall print the `task next` command while tasks remain and the `resume` command when none remain.
- The system shall run build and test verification gates only when every DAG task is `completed`.
- While `implementation.mode` is `subagent`, the system shall record a worktree skip reason and create no task worktrees.
- The system shall not spawn subagents or call harness, vendor, or agent runtime APIs.
- The system shall report the active dispatched task and every task status in the `status` command output.
- While `implementation.mode` is `command`, the system shall retain per-task subprocess execution without dispatch state.
- The system shall document the dispatch loop, envelope schema, prompt contract, and task statuses in the skill documentation and protocol reference.
- The system shall remove `handoff` mode references from skill documentation, configuration, and tests.
- When `run` executes with `--dry-run`, the system shall validate the target specification and print the execution plan without executing any step.
- When `run` executes with `--dry-run`, the system shall create no run state file, no step artifact, no branch, no worktree, and no clone.
- If `--sandbox` and `--push` are both provided, then the system shall reject the invocation with a non-zero exit code naming both flags.
- If the resolved project root already contains a sandbox marker, then the system shall reject nested `--sandbox` execution with a non-zero exit code.
- When `run` executes with `--sandbox`, the system shall create a local clone of the committed `HEAD` at `{sandboxDir}/{runId}/repo`.
- When promotion is eligible, the system shall resolve the corresponding feature branch (`<featurePrefix><specSlug>`) from branching configuration, create it from the configured local work lane or current `HEAD` when absent, check it out, fetch `sdw-sandbox/{runId}` without overwriting a divergent branch of that name, and merge it into the feature branch.
- When the sandbox clone is created, the system shall remove its `origin` remote.
- When `--sandbox` executes on a dirty source working tree, the system shall warn that uncommitted changes are excluded and record `baselineDirty: true` in the sandbox metadata.
- While a run executes in a sandbox clone, the system shall include `--root "<clonePath>"` in every follow-up command emitted in envelopes and printed instructions, including `score submit`, `review submit`, and `review fix-finish`.
- While a sandbox run is active, the system shall force remote delivery off and shall not push any branch.
- While a sandbox run is active, the system shall resolve the SCM provider as `none` and shall not create, poll, or update a pull request.
- When Step 8 executes in a sandbox run, the system shall invoke `sdw-ship-pr` with `--dry-run` and without `--push`.
- Where the source root contains a `node_modules` directory, the system shall link it into the sandbox clone so verification commands can run.
- When a task is dispatched in a sandbox run, the system shall print absolute prompt paths, absolute evidence paths, and a working directory equal to the sandbox root.
- When a sandbox run prints a finish or resume command, the system shall include `--root <sandboxRoot>` in that command.
- When a sandbox is created, the system shall write `{sandboxDir}/{runId}/sandbox.json` in the source root containing the run id, sandbox path, branch, base commit, creation time, and baseline dirty flag.
- When a sandbox run reaches a terminal or paused state, the system shall write `{sandboxDir}/{runId}/report.md` in the source root.
- The sandbox report shall include per-step status, per-task status, verification gates, conformance score, recorded errors, commits since the base commit, and changed-file statistics.
- The system shall provide a `sandbox report --run-id` subcommand that regenerates and prints the report for a known sandbox.
- The system shall provide a `sandbox clean --run-id` subcommand that deletes the sandbox clone and preserves its metadata and report.
- If `sandbox promote` names an unknown run id, a missing clone, or a cleaned sandbox, then the system shall exit non-zero with a message naming the run id.
- The system shall not delete a sandbox automatically; after every sandbox invocation it shall print the cleanup command.
- The system shall record sandbox mode in run state as `sandbox: { enabled, sourceRoot, path, branch }`.
- If sandbox creation fails, then the system shall exit non-zero without creating run state in the source root.
- The system shall update `.gitignore` to exclude `.sdw/sandbox/`.
- The system shall document plan-only dry-run, sandbox lifecycle, report contents, and cleanup in the skill documentation and orchestrator protocol.
- The system shall cover plan-only execution, clone creation, remote removal, report generation, cleanup, conflicting flags, dirty baseline, nested rejection, and absolute dispatch paths with tests.
- Where the target specification file is absent from the sandbox clone, the system shall copy the resolved specification into the clone and record `specCopied: true` in the sandbox metadata.
- When the source `HEAD` is attached to a branch, the system shall clone only that branch with depth one and single-branch refs.
- If a shallow single-branch clone does not reproduce the source `HEAD` commit, then the system shall fall back to a full local clone checked out at that commit and record `clone.fallback: true`.
- When `sandboxDir` is configured in `.sdw/config.json`, the system shall create sandbox clones beneath the resolved directory.
- The system shall default `sandboxDir` to `{projectRoot}/.sdw/sandbox` when the key is absent.
- The system shall resolve `{projectRoot}`, `{skillsRoot}`, and `{temp}` tokens in `sandboxDir`.
- If `sandboxDir` resolves inside the project root and differs from the default location, then the system shall reject the configuration with an actionable error.
- If the resolved sandbox target directory already exists, then the system shall halt sandbox creation with an actionable message naming the target and the `sandbox clean --run-id` command.
- If a sandbox target exists without metadata, then the system shall remove the orphaned directory during `sandbox clean`.
- If the specification validator is unavailable or throws during `--dry-run`, then the system shall fail closed with a non-zero exit code and the validator error.
- When the source repository has a local `user.name` and `user.email`, the system shall configure the sandbox clone with the same identity.
- When any subcommand loads configuration from a sandbox clone, the system shall apply sandbox isolation and absolute dispatch paths.
- The system shall provide an `sdw-retro` skill whose `SKILL.md` references `sdw-rules`.
- The system shall provide `retro run [--run-id <id>] [--root <path>] [--json]` for reading a completed run state file and its step artifacts.
- The system shall exclude host transcripts and agent chat logs from retro inputs.
- When the run identifier is omitted, the system shall select the most recent completed run under `.sdw/state`.
- The system shall write `<runId>.retro.md` and `<runId>.retro.json` under the run artifact directory.
- If an expected artifact is missing, then the system shall record the absence in the report and shall not synthesize its content.
- The system shall define a candidate record with `id`, `title`, `severity`, `category`, `evidence`, and `proposedChange`.
- The system shall restrict severity to `critical`, `high`, `medium`, or `low`, and category to `memory`, `harness-directive`, `reviewer-standard`, `automated-check`, `navigation-pointer`, or `no-op-deletion`.
- The system shall require `evidence.artifact`, an exact state path or artifact line range in `evidence.ref`, and `proposedChange.target` in every candidate.
- The system shall provide `scripts/validate_candidates.cjs` exiting `0` only when every candidate is complete and ordered from `critical` to `low`.
- If a candidate lacks a required field, cites an unresolvable artifact, or names a direct `skills/` edit, then the system shall reject it with a stable reason code and the specification route.
- Where the candidate category is `memory`, the system shall propose an `sdw-memory` record draft instead of a repository modification.
- The system shall leave the working tree unchanged during every retro run.
- The system shall require explicit operator invocation for every retro run.
- When an `sdw-orch` run finishes successfully, the system shall record the exact retro command in the run state and completion summary.
- The system shall `.gitattributes` present, `git check-attr` returns pinned values, `git ls-files --eol` has zero `w/mixed`.
- The system shall `npm test` passes after normalization (no content changes beyond EOL).
- The system shall multi task DAG run shows one commit per accepted task plus final delivery state, and kill plus resume between tasks recovers file content.
- The system shall docs updated: `orchestrator_protocol.md`, no duplicate spec of behavior in `AGENTS.md`
- When a related skill delegates to the pipeline, the system shall invoke `skills/sdw-run/scripts/sdw_run.cjs`.
- When `node skills/sdw-run/scripts/sdw_run.cjs status` runs in this repository, the system shall exit 0.
- The system shall list `sdw-run` in the `sdw-doctor` expected and core skill sets.
- The system shall route pipeline intents to `sdw-run` in the routing table and the known-skill list.
- The system shall match the DAG fallback bucket on `sdw-run` slugs and name only files under `skills/sdw-run/`.
- The package entry `index.cjs` shall require the renamed module paths and export `sdwRun`.
- The `sdw-run` skill frontmatter shall declare no invocation name containing `orch`.
- When the full suite runs, the system shall pass every `tests/sdw_run*.test.cjs` file with no `tests/sdw_orch*.test.cjs` file present.
- If a live repository file still contains `sdw-orch`, `sdw_orch`, or `sdwOrch`, then the rename guard test shall fail.
- When the two doctor commands run after the rename, the system shall exit 0 for both.
- The documentation set shall name `sdw-run` in `AGENTS.md`, `README.md`, `FEATURES.md`, `GLOSSARY.md`, `.sdw/directory-structure.md`, and `.github/agentic-code-reviewers-prompt.md`.
- When Step 5 scoring meets the configured minimum score, the orchestrator shall write the specification header status `implemented` and the registry row `completed` before creating the delivery commit.
- The delivery commit shall include the specification header change and the `.sdw/ change together with the accepted implementation files.
- Where the project configuration enables autonomous delivery, the orchestrator shall invoke `sdw-ship-pr --push --poll-pr --merge` in the same invocation after Steps 6 and 7 pass.
- If any delivery gate fails, then the orchestrator shall skip ship and merge and shall record the blocking gate in the run state.
- When the registry writer rewrites `.sdw/ the system shall preserve every trailing section that it does not own.
- The system shall report a divergence between a specification header status and its registry row status without mutating either file.
- The system shall deliver requirements for remote work item #99: sdw-run: reviewer prompt does not enumerate allowed finding severities; review submit rejects nitpick
- The system shall deliver requirements for remote work item #101: sdw-run: task prompt Evidence Schema omits required tests[] entry shape (name/status), causing first-pass task finish rejections
- The system shall deliver requirements for remote work item #102: sdw-run: DAG target files omit spec-named production files and documentation files required by doc ACs
- The system shall provide a `sandbox promote --run-id <runId>` subcommand in the `sdw-run` CLI.
- When `sandbox promote` is invoked with `--dry-run`, the system shall print the promotion plan (exclusive fence root, feature branch to create or check out, fast-forward or merge mode, commits and changed files in `baseCommit..HEAD`, verification gates and judge and review evaluations that would run) and shall mutate nothing in the real workspace or the clone.
- If the sandbox run state is not `completed`, any Step 4 task is not accepted, or any Step 4 verification gate is not passed, then the system shall refuse promotion with a non-zero exit code naming the incomplete step, task, or gate.
- If the Step 5 conformance score is missing or below the run threshold, then the system shall refuse promotion with a non-zero exit code naming the score and threshold.
- If the Step 7 review is not completed or recorded more than zero blocking findings, then the system shall refuse promotion with a non-zero exit code naming the review state.
- If the commit range `baseCommit..HEAD` in the sandbox clone is empty, then the system shall refuse promotion with a non-zero exit code stating that there is nothing to promote.
- If the real workspace is dirty (tracked or untracked changes) or `HEAD` is detached, then the system shall refuse promotion with a non-zero exit code naming the dirty files or the detached state and shall mutate nothing.
- If `baseCommit` is not an ancestor of the feature branch tip (existing branch) or of the creation source tip (branch absent), then the system shall refuse promotion with a non-zero exit code naming the manual fetch rescue command from the sandbox report.
- If the sandbox commit range contains a path under `.sdw/state/`, `.sdw/sandbox/`, a `.sandbox-marker.json` file, or a `node_modules` entry, then the system shall refuse promotion with a non-zero exit code naming the excluded path.
- If the merge conflicts, then the system shall abort the merge, exit non-zero naming the conflicting files, leave the feature branch at its pre-promote tip, switch the workspace back to its original branch, and keep the sandbox clone untouched.
- When the merge succeeds, the system shall run the configured verification gates on the feature branch in the real workspace, and if a gate fails then the system shall exit non-zero naming the failed gate, record the promotion as pending evaluation, and not revert the merge automatically.
- When the merge, real verification gates, post-merge judge, and post-merge review pass, the system shall record the promotion as ship-ready in the sandbox metadata and report (feature branch, pre- and post-merge tips, promote commit, scores, verdicts, gate results), shall keep the clone, shall propose `sandbox clean`, and shall not push or open a pull request.
- When the merge lands on the feature branch, the system shall evaluate the merged feature-branch result against the specification acceptance criteria with the configured judge, and shall refuse the ship-ready marking when the post-merge score is missing or below threshold.
- The system shall run delegated code review on the merged feature-branch result, and shall refuse the ship-ready marking when post-merge review is incomplete or records any blocking finding.
- If the promotion is fully recorded as ship-ready, then the system shall report the existing promotion and exit `0` without merging again; if the promotion is pending evaluation, then the system shall resume evaluation on the feature branch without merging again.
- The system shall wrap every sandbox-mode dispatch prompt (task, judge, reviewer, fixer, envelope brief) with a fence naming the absolute clone root passed by `--root` as the exclusive write directory and working directory, prohibiting writes outside that fence including the source workspace, OS locations, and linked `node_modules`.
- When a task dispatch envelope is printed without `--json`, the system shall display the harness adapter name, the resolved model, the resolved effort, and the harness command or instruction for the dispatched task.
- When `dispatchNextTask` dispatches a task, the system shall persist the harness adapter name, resolved model, and resolved effort on the dispatched task record in the run state.
- The system shall include the resolved model in the `subagentBrief` for every task dispatch and resume redispatch, instructing the orchestrator to use that model for a concrete model value and to inherit the current host model when the resolved model is `current`.
- The system shall include the resolved effort in the `subagentBrief` and in the printed judge, reviewer, and fixer spawn instructions, so the orchestrator can apply it where the host harness supports an effort or variant parameter.
- While a run does not execute in a sandbox clone, the system shall omit `--root` from emitted follow-up commands.
- If the harness payload for a dispatch carries no resolved model or no command, then the system shall omit the corresponding printed line instead of printing an empty or fabricated value.
- The sdw-run test suites shall cover printed model/effort visibility, persisted dispatch fields, `subagentBrief` model instruction, and sandbox `--root` presence on judge, review, and fix commands with non-sandbox omission, and the full `npm test` suite shall pass.
- The system shall deliver requirements for remote work item #130: sdw-run Step 8 cannot forward --ack-prepare (prePrDiscovery=block uncompletable via sdw-run)
- The system shall deliver requirements for remote work item #171: Retro RETRO-102: sdw-run resume must re-drive ship convergence/merge for review_pending runs
- Consumers: name every known consumer of each touched field, symbol, or state file (including other skills), or state `n/a because...` when none applies.
- Ordering keys: name the ordering keys selection logic depends on (timestamps, mtimes, sequence fields) and how ties or stale values are handled, or state `n/a because...`.
- Legacy data: describe legacy on-disk data written before this change and how it is read or handled, or state `n/a because...`.
- Multi-attempt and failure-after-success sequences: abandoned-dispatch re-renders (Prior Partial Progress section) are part of the byte-identical fixture matrix (AC2), and the `task abandon`/`task finish` sequence logic is untouched because only prompt text origin moves; reviewer prompts remain read-only fenced by their (unchanged) text; multi-attempt state sequences are otherwise `n/a because` no run-state field, status, or ordering changes.
- Baseline table reproduced with a documented, rerunnable method (estimator stated, sample source named), covering at least implementation, judge (primary + supplementary), reviewer, and fixer dispatches.
- Each candidate A–F above gets a measured savings estimate (lines and/or tokens per call) or an explicit "not measurable / not worth it" verdict with evidence.
- Candidate F gated by prototype or desk check: rendered prompts byte-identical to the current builders for fixture inputs (implementation, test-author, refine, judge primary, supplementary judge, reviewer, fixer); measured net line delta including loader/substitution code; `verify_skills` and `sdw-rules doctor` pass with `templates/` present. Proceed only if net lines do not increase and the reviewability gain is judged worth the churn.
- Consumer-external template placement verdict recorded with demand evidence, or closed as rejected (expected outcome per the analysis above).
- Duplicated-scaffolding rate inside `cmdRun` measured (for candidate D) before any extraction is proposed.
- Unused-export/coverage audit run before any dead-code claim (candidate E).
- Final go/no-go recommendation per candidate, including "close as do-nothing" as an explicit option.
- If implementation is recommended, a follow-up specification is authored via `sdw-spec` (authoring does not trigger `sdw-run`); this issue does not authorize code changes by itself.
- The system shall store the static prompt blocks of the four dispatch builders (`renderTaskPrompt`, `buildJudgePrompt`, `buildSupplementaryJudgePrompt`, `buildReviewerPrompt`, `buildFixerPrompt`) as section-fragment files under `skills/sdw-run/templates/*.md`, loaded at render time through a single loader module in `skills/sdw-run/scripts/`; conditionals, loops, placeholder values, and section ordering shall remain in the `.cjs` builders.
- When the same fixture inputs are rendered before and after the refactor, the system shall produce byte-identical prompts for all 14 matrix variants (implementation roles and modes, judge primary and supplementary, reviewer, fixer), proven by an empty golden diff.
- The system shall add `tests/sdw_run_prompt_templates.test.cjs` pinning SHA-256 hashes of the pre-refactor rendered prompts for representative fixtures (implementation testing-on normalized for the checkout-absolute finish-command path `2d10e0f4d1dcd1c48dc37a05af5903118f3187732f49ee20d1b4fb1de104a198`, supplementary judge `06ec81b79fb7245f4d05b3c997626abe3937b8ea72f05c277d613a713b8e7ec1`, reviewer full `0982acd354dd59ef9fe2079d79bca23e824ab0e5cecdd17dd2899538adc1c3ff`, fixer full `23325273a422bc5dbe8c47b2df58cfc77ac35b7e81f0a7bed4c605453ea1d40b`), asserting template inventory and loader behavior with fixtures mirroring the golden harness.
- When a template file is missing, unreadable, or invalidly named, the system shall fail closed with a descriptive error naming the template path, shall not return or persist a partial prompt, and shall keep no embedded fallback copy.
- The system shall not add configuration keys, consumer template override paths, or new CLI surface, and shall not change dispatch section order, scope fences, evidence schema, judge verdict contract, or reviewer/fixer contracts; product guarantees shall be preserved (zero runtime dependencies, Node.js 22 standard library only, CommonJS, deterministic CLI anchors, portable paths, Tier-1 line budgets).
- When `templates/` and `references/split_judge_protocol.md` are present, the system shall pass `node scripts/verify_skills.cjs verify` and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`, each with exit code 0.
- The system shall pass exhaustive verification after the refactor: the full `npm test` suite green (against a recorded pre-refactor baseline run), the targeted prompt suites green, the golden before/after diff empty, and `validate_spec.cjs --mode=authoring` passing for this specification.
- The implementation report shall state the measured net line delta for `skills/sdw-run` (scripts, templates, and references counted separately) from `git diff --stat` and line counts; no net-decrease threshold applies.
- The dispatch-prompt contract documentation in `orchestrator_protocol.md` shall name the `templates/` location, the loader and its fail-closed behavior, and the split-judge stub link, so executing agents can locate every prompt text without reading builder source.
- Producers: `renderTaskPrompt` in `skills/sdw-run/scripts/implementation_runner.cjs`, `buildJudgePrompt` and `buildSupplementaryJudgePrompt` in `skills/sdw-run/scripts/score_evaluator.cjs`, and `buildReviewerPrompt` and `buildFixerPrompt` in `skills/sdw-run/scripts/review_evaluator.cjs` produce rendered prompt text; the new loader module in `skills/sdw-run/scripts/` produces template fragment text from `skills/sdw-run/templates/*.md`; `worker_environment.cjs` continues to export the shared worker-environment block consumed by all four builders.
- Known consumers (retro hint): skills/sdw-run/scripts/sdw_run.cjs dispatch envelopes (task next, score submit, review submit)
- Ordering keys: rendered prompt section order is contractual (see `orchestrator_protocol.md` dispatch prompt contract) and is preserved by construction; no timestamp, mtime, or sequence-based selection is added or altered, because template loading is by fixed fragment name only.
- Legacy data: prompt artifacts already rendered under `.sdw/state/` are plain files and remain valid; post-refactor renders are byte-identical, so no migration applies. A partially updated installed skill copy missing `templates/` fails closed at render time naming the missing file (AC4) instead of emitting an empty or partial prompt.
- Invariants touched (retro hint): Rendered dispatch prompts remain byte-identical for identical inputs across checkout roots after path normalization
- Known consumers (retro hint): tests/sdw_run_prompt_templates.test.cjs hash pins
- When prompt hash pins are computed in tests, the system shall normalize checkout-absolute paths, including the rendered finish-command script path, before hashing.
- When the same fixture renders from two different checkout roots, the system shall produce identical normalized hashes for implementation, judge, reviewer, and fixer prompts.
- The system shall audit existing prompt hash and golden pins for absolute-path embedding and shall normalize every pin found to the same convention.
- Producers: `renderTaskPrompt` in `skills/sdw-run/scripts/implementation_runner.cjs` produces the finish-command absolute script path; `tests/sdw_run_prompt_templates.test.cjs` produces the pinned hashes.
- Consumers: CI and local `npm test` on any checkout root consume the pins; the golden harness evidence for spec 00127 consumed the pre-normalization local pin.
- Ordering keys: `n/a because` hashing follows fixed fixture construction order and no selection logic reads timestamps, mtimes, or sequence fields.
- Multi-attempt and failure-after-success sequences: re-renders are deterministic after normalization; repeated test runs are idempotent, and failure-after-success is `n/a because` no completion state is recorded by hashing.
- Known consumers (retro hint): implementation_runner.cjs finish command path
- When the test suite starts under a Node version outside `>=22.20.0 <23`, the system shall fail before any test executes with one error naming the required range and the `nvm use` fix.
- When an `sdw-run` verification gate starts under a Node version outside `>=22.20.0 <23`, the gate shall apply the same shared check and fail before gate work begins.
- While running under Node 22.x, the system shall behave exactly as today for the test suite and the gates, with no new failures.
- When the version check is tested, the regression test shall reject a wrong-major version with the actionable message and shall accept a 22.x version without depending on the runner host Node.
- Producers: `package.json` engines and `.nvmrc` declare the pin; the shared check reads the declared range rather than a second hard-coded copy where feasible.
- Consumers: `npm test`, direct `node --test tests/*.test.cjs`, and every `sdw-run` verification gate entry point.
- Ordering keys: the check runs before any test file loads or gate step executes; no timestamps or sequence fields are involved.
- Legacy data: n/a because the check reads only the running `process.version` and the declared pin; no persisted state is touched.
- Multi-attempt and failure-after-success sequences: repeated runs under a wrong Node fail identically every time; a correct-Node run after a failed run is unaffected because the check is stateless.
- When a run starts without `--turbo`, the system shall execute the full eight steps including DAG decomposition, judge scoring, and local code review.
- When a run starts with `--turbo` and passes eligibility, the system shall record Steps 3, 5, and 7 as skipped with a turbo reason and shall dispatch exactly one implementation task for the whole specification.
- If a turbo specification has more than 15 acceptance criteria or more than 6 resolved target files, then the system shall refuse turbo before dispatch naming the counts and the remedy of a full run or a split specification.
- While a turbo Step 2 runs without `--interactive`, the system shall auto-resolve decision gaps with recommended defaults recorded in the blueprint artifact instead of pausing for grilling.
- When turbo task evidence is submitted, the system shall reject evidence that lacks a resolvable pointer for any acceptance criterion, naming the missing criteria before any checkpoint commit.
- When turbo worker evidence is accepted, the system shall apply the same checkpoint commit, security gate, and verification gates as the full path applies.
- The system shall never skip Step 8 or its PR fix and converge loop in turbo mode, and `--skip-pr` shall remain a separate orthogonal flag.
- While the ship-pr run-state gate evaluates a turbo run with a recorded Step 5 skip, the gate shall pass the score check as turbo-satisfied, while a full run with a missing score shall still fail that check.
- When a run is resumed, the system shall inherit the mode recorded at creation, and a mismatched `--turbo` flag on resume shall be refused with a clear error.
- If a score submit or review submit targets a turbo run, then the system shall refuse it with a clear error naming the steps turbo skips.
- When `--dry-run` is combined with `--turbo`, the printed plan shall list Steps 3, 5, and 7 as skipped, Step 8 as retained, and the preliminary size-guardrail verdict.
- While a turbo run proceeds without an explicit `--worktrees` flag, the system shall not create per-task worktrees for the single synthetic task.
- The pull request body and delivery report of a turbo run shall state that judge scoring and local code review were skipped and that review is delegated to CI.
- When `turboBatch` is `auto`, the system shall delegate an item in turbo mode only when spec AC count is at most 15 and named target files are at most 6, and an item exceeding either limit after Step 2 shall fall back to the full path at Step 3.
- When `turboBatch` is `on` or the batch `--turbo` switch is passed, the system shall run every batch item in forced turbo mode with guardrail counts recorded as bypassed warnings.
- When `turboBatch` is `off` or absent, the system shall run every batch item on the full path unless the batch `--turbo` switch overrides the config.
- When batch CLI and config disagree, the system shall apply the CLI switch over `turboBatch` and record the decision basis per item in the batch manifest.
- The README diagram, feature list, glossary, website copy, and regenerated site island shall describe both paths with the full eight-step path as the default.
- Consumers: `sdw-batch` queue loop consumes the per-item mode decision and forwards the recorded mode to each delegated run; Step 4 dispatch consumes the single turbo task through the same task next/finish and checkpoint contract; `sdw-ship-pr` run-state gate consumes the recorded Step 5 skip; resume consumes the recorded mode; reviewers and CI consume the PR-body turbo disclosure; `sandbox promote` keeps its own post-merge judge and review re-evaluation unchanged (turbo applies to the originating run only).
- Ordering keys: step numbers are never renumbered; single-run mode is decided once at creation before Step 2 ends and resume inherits it; batch precedence is CLI switch over snapshotted config over absent-key `off`, evaluated per item at delegation; the guardrail evaluates after Step 2 target resolution and before dispatch; the evidence gate evaluates at task finish before the checkpoint commit.
- Legacy data: run states written before this change carry no mode field and read as full; consumer configs without `turboBatch` read as `off` and batch manifests written before this change carry no mode decision and resume as full; their missing-score ship failures behave exactly as today.
- Multi-attempt and failure-after-success sequences: batch resume uses the manifest snapshot (config edits mid-batch do not flip started or pending items); an `auto` batch item that exceeds limits after Step 2 falls back to full at Step 3 inside the same run; rejected turbo evidence leaves the task dispatched for correction and resubmission; a guardrail-refused run stays refused on resume (mode lock) until the maintainer starts a new full run; a resumed turbo run re-drives Step 8 convergence exactly like a full run (including review_pending redrive); a turbo run whose Step 8 loop exhausts fixer rounds pauses and resumes on the same retained loop, never by retroactively running Steps 3, 5, or 7.
- When a changed test file contains `require(` only inside string literals (including escaped-quote forms such as `require(\'fs\')`), the system shall select that test file with `mode: "affected"`, `fallbackReason: null`, and the file present in `selected`.
- When a fixture contains a genuine dynamic specifier in code (`require(variable)` or dynamic `import(variable)`), the system shall widen to the full suite with `fallbackReason: "shared-delta"`.
- While the existing affected-selection fixtures (direct, transitive, shared-delta, empty-selection, selection-too-broad, selector-error) are exercised, the system shall keep their recorded `fallbackReason` values.
- When the targeted 00152/00153 test files and the full `npm test` suite run on Node 22, the system shall report no test failures.
- Producers: `hasDynamicSpecifier` in `skills/sdw-run/scripts/test_selection.cjs` is the single producer of the dynamic-specifier signal; `stripStringsAndComments` is a private helper with no other caller.
- Consumers: `selectAffectedTests` is the only in-module consumer, and `runVerificationGates` (`skills/sdw-run/scripts/sdw_run.cjs`), `sdw-ship-pr` review-fix verification, and `sandbox.cjs` promote gates consume its `{ selected, total, mode, fallbackReason }` result. The result shape and reason values do not change.
- Ordering keys: none. Selection is a pure function of the changed-path set, file contents, and config; the changed list is deduplicated and sorted, so no timestamp, mtime, or sequence ordering applies.
- Legacy data: no on-disk format changes. Run-state manifests written before the fix with `fallbackReason: "shared-delta"` remain readable and are not rewritten.
- Multi-attempt and failure-after-success sequences: the Step 4 fix-attempt loop re-runs selection after each fix; a file that gains a genuine dynamic specifier during an attempt still widens to full on that attempt. Unreadable files keep today's behavior (`hasDynamicSpecifier` returns false without throwing), which this spec does not change.
- Escaped quotes and comments: `require(\'fs\')` inside a single-quoted string, `require(\"fs\")` inside a double-quoted string, `// require(x)`, and `/* import(x) */` are all non-dynamic. Unterminated strings or comments fail closed: leave the remaining content unstripped so the selector may widen to full rather than narrowing incorrectly.
- Template literals: literal text is stripped, but `${... }` expressions remain code; if an implementation cannot separate them safely, it keeps the template content unstripped so the selector widens (fail-closed) instead of hiding a real dynamic specifier.
- When a review-fix commit is submitted, the system shall reject evidence that is not bound to the current run and round, execute the configured verification itself before committing, and refuse to commit when it fails, naming the failing tests.
- When the fix delta touches `skills/**`, templates, or island inputs, the system shall run the full test suite for review-fix verification instead of an affected selection (shared-delta widening applies).
- The `sdw-rules doctor` command shall report one violation naming the skill file and line when any `skills/*/SKILL.md` contains a root harness document token (`AGENTS.md`, `README.md`, `GLOSSARY.md`, or `FEATURES.md`).
- The fixer prompt shall state that product skills carry no root harness document tokens, that SKILL.md changes regenerate the docs island in the same commit, and that evidence includes the purity and site test results when skill or docs text changes.
- When a clean fix delta is submitted, the system shall commit through fix-finish with the existing commit message format and advance the review round only after a commit that contains the listed modified files.
- Producers: `cmdReviewFixFinish` (`sdw_run.cjs`) produces the fix commit and the round transition; `cmdDoctor` (`sdw_rules.cjs`) produces the purity violations; `buildFixerPrompt` (`review_evaluator.cjs`) produces the fixer brief text.
- Consumers: fixers consume the brief and the doctor output; reviewers consume the advanced round state; the Step 8 pre-PR full-suite gate consumes the resulting commit as its unchanged backstop.
- Ordering keys: evidence binding compares `state.runId` and `codeReviewState.round` (monotonic, incremented only after a successful commit); `commitSha` returned by `stageAndCommitOnly` identifies the recorded commit; file membership is checked against that commit, not the working tree.
- Legacy data: evidence files written before this change lack `runId` and `iteration`; the binding gate refuses them and they must be regenerated for the current round. Run states without `codeReviewState.round` read as round 1 through the existing `|| 1` fallback.
- Multi-attempt and failure-after-success: a failed verification leaves Step 7 in `awaiting_review_fix`, so the same round is retryable; a successful commit followed by a later round failure never rolls back the recorded commit; a refused commit leaves the working tree intact (no reset, no clean).
- Mismatched evidence file from another run (00152 Step 7 round 2): evidence lists `tests/sdw_site.test.cjs` from spec 00114 while the real fixer files stay dirty and the listed file is unchanged. Expected: fix-finish refuses with a binding or membership error, prints no "Recorded fix commit", and the round stays at 2 (the incident advanced it and needed manual commit `db9dfe8`).
- Fixer evidence claims green but the tree is red (stale or fabricated): the gate executes the suite itself and refuses, naming the failing test (for a SKILL.md purity regression, `Product skills do not reference repository-root harness documents`).
- Doctor purity scan in a consumer workspace where `skills/` does not resolve: doctor keeps the existing unavailable-root behavior and does not crash.
- Island regeneration produces diffs beyond the intended SKILL.md change: the site tests fail in the gate and the fixer regenerates in the same commit.
- A fix delta touching only an unrelated file: affected selection runs the subset, not the full suite (no shared-delta widening).
- While the `dag` object is absent from config, the system shall decompose exactly as today with a 5-unit cap, at most 5 acceptance criteria and 3 production files per complex unit.
- When `dag.maxUnits` is configured above 5, the system shall decompose a specification needing that many units instead of refusing, with any remaining refusal naming the configured cap.
- When `dag.maxAcsPerUnit` or `dag.maxFilesPerUnit` is configured, the system shall chunk complex execution units by the configured sizes.
- Invalid values: non-integer, zero, negative, string, and null values fail `sdw-config check` naming the key before any run starts; the planner does not throw when `dag` is missing and falls back to the defaults.
- The system shall snapshot the resolved `dag` thresholds into run state at creation, reuse that snapshot on resume, and read the defaults for legacy run states and configs without the `dag` object.
- While a run executes in turbo mode, the system shall skip Step 3 and never consult the `dag` thresholds.
- The system shall name the `dag` keys, their defaults, and the snapshot semantics in every document that describes the five-unit cap.
- Producers: `sdw_run.cjs` run creation resolves config through `sdw-config` and snapshots the thresholds; `dag_planner.cjs` consumes only the resolved options.
- Consumers: Step 3 decomposition, `--dry-run` plan output, and split-proposal generation.
- Ordering keys: the thresholds lock at run creation like `state.mode`; batch runs snapshot per item run because each delegated run resolves at its own creation.
- Legacy data: run states and consumer configs without `dag` read 5 / 5 / 3; over-cap refusal behavior at the defaults is unchanged.
- Multi-attempt and failure-after-success sequences: a resume after a mid-run config edit keeps the creation snapshot; a refused Step 3 run state persists the split proposal, and re-running after raising the cap creates a new run with the new snapshot.
- Absent-key defaults masking: a `dag` object with only `maxUnits` set still resolves `maxAcsPerUnit` to 5 and `maxFilesPerUnit` to 3; nested values merge per key, so a partial object never erases sibling defaults.
- Degenerate inputs: an AC count or production-file count of zero still yields at least 3 complex units through the existing `max(3,...)` floor, and configured thresholds never produce fewer than 3.
- `dag.maxAcsPerUnit: 2.5`: expect check failure naming `dag.maxAcsPerUnit` because only integers are accepted.
- A spec needing 6 units with the cap raised to 8 after run creation: expect the resumed run to still refuse at the snapshotted cap 5, while a new run decomposes.
- The system shall provide a single role brief catalog in `skills/sdw-run/references/role_briefs.md` keyed by role id, covering planner, test author, implementer, judge, reviewer, review fixer, ship, retro, refiner, and split judge.
- When a dispatch prompt is rendered, the system shall place that role's brief at the top of the prompt, before the environment and scope sections.
- The system shall render each brief's dispatch identity with the resolved provider, model, effective effort, and harness, and shall state the deviation when the effective effort differs from the requested effort.
- If a role, model, effort, provider, or harness cannot be resolved, then the system shall render a named `unresolved` marker and continue the dispatch instead of failing the run.
- The system shall keep the role brief catalog free of vendor names, model names, harness-specific tool or command names, and capability assumptions, except the rendered identity block.
- The system shall not restate or override acceptance criteria, scope fence, or evidence contract text inside a role brief.
- Producers: the role catalog produces brief text; the dispatch resolver produces provider/model/effort/harness; both feed the new renderer. No other skill produces these fields today.
- Consumers: every prompt builder in `sdw-run` (task, judge, review, fix, ship, retro, refine, split judge) consumes the renderer output; `sdw_rules doctor` consumes the catalog for purity scanning.
- Ordering keys: the brief precedes environment and scope sections by construction; the identity block follows the brief and precedes the task header. No timestamps or mtimes are involved.
- Legacy data: prompts already written under `.sdw/state/**` are immutable artifacts and are not rewritten; only new renders carry briefs. A role absent from the catalog renders the unresolved marker.
- Multi-attempt and failure-after-success sequences: re-review rounds and re-judge rounds re-render the brief with the current identity, so an effort change between rounds appears in the next prompt without mutating prior artifacts.
- Catalog missing a dispatched role: expect the `unresolved role brief` marker and a successful dispatch, not a crash.
- Harness without the requested variant (for example `xhigh` requested, `high` available): expect the identity block to state the effective effort and the deviation.
- Brief duplicating acceptance criteria: expect the no-duplication test to fail.
- The sdw-run task and fixer prompts shall state the write-fence rule (read any project file, write only files in the task write set) with role segregation preserved, and shall contain no language presenting the fence as a read or territory restriction.
- When Step 3 DAG generation finishes for a specification whose Exact files include a sync-owed template or config path, the system shall assign that path to at least one task write set, record it waived with a reason, or refuse Step 3 or record a blocking advisory surfaced at task dispatch.
- When an implementation task finishes, the system shall reject a filesChanged entry outside the task write set and shall flag each Exact-files path inside the write set that the evidence neither changed nor waived.
- When a fixture specification mirroring 00162 is planned, the system shall produce DAG tasks whose write sets cover `.sdw/config.json` and shall keep the complete-coverage happy path passing.
- The sdw-run system shall keep existing DAG and task-finish test expectations unchanged and pass the full npm test suite on Node 22.
- Producers: `dagPlanner.generateDagPlan` produces each task write set (`targetFiles`); `sdw_run.cjs` Step 3 produces the coverage record in run state and the Step 3 artifact; `cmdTaskFinish` produces the write-set verdict; `buildFixerPrompt` renders the fixer fence.
- Consumers: `implementation_runner.cjs` consumes write sets to build task prompts; `review_evaluator.validateFixScope` consumes the fixer envelope; `artifact_writer.writeStep3Artifact` renders the coverage table; `sdw-batch` consumes only the specification registry status; sandbox and ship gates consume task evidence and commits.
- Ordering keys: coverage compares normalized project-relative paths (forward slashes, no leading `./`, case-sensitive) deduplicated in specification order; tasks order by `level` then id; advisory and waiver rows sort in specification order so the artifact is byte-stable across re-runs.
- Legacy data: run states written before this change carry `dagTasks` without coverage metadata; resuming an already-completed Step 3 does not re-run coverage and trusts the recorded tasks, with `targetFiles` read as the write set. A specification with no `Exact files and symbols` line records `n/a: no Exact files declared` instead of failing. Legacy evidence without waivers validates as today unless a path falls outside the write set.
- Multi-attempt and failure-after-success: a rejected task finish leaves the task dispatched, so a corrected retry is a new attempt against the same write set; a waiver recorded once in the Step 3 artifact applies to every later attempt and is never widened by a worker; a coverage failure is a failed Step 3, never a dispatched task, and resume re-evaluates coverage against the recorded plan rather than passing silently.
- Sandbox: sandbox-mode prompts keep the clone-root write fence. The write-set rule nests inside it (clone root is the outer write boundary, the task write set the inner one), and sandbox evidence paths resolve relative to the clone root as today.
- Parallel waves (issue #234): wave disjointness keys on write sets only. Two tasks that read the same file but write disjoint sets stay parallelizable, and a shared read never creates a dependency edge.
- Role segregation: test-author tasks write tests only; implementation tasks write production only and test files are rejected; fixer tasks write finding files plus regression tests exactly as `validateFixScope` does today.
- Read access: reads are not technically restricted. The prompt is the only read guidance, and the Exact files are passed first as primary context.
- When a specification is recorded completed in, the sdw-run command shall refuse before blueprint generation with an error naming --second-pass and --force as remedies.
- If the run detects prior delivery for the same slug or frontmatter id and source while still records the specification pending, then the sdw-run command shall exit with a structured already-implemented outcome naming the delivering specification and run instead of starting implementation.
- Where --force or --second-pass is passed on a specification recorded completed, the sdw-run command shall proceed under that flag's existing contract (forced reason recorded in run state for --force), and shall keep archived specifications' current refusal and override behavior.
- When a batch-delegated run exits with the already-implemented outcome, the sdw-batch command shall mark the queue item already_implemented with a skip reason naming the delivering specification and continue with the next item in the same invocation without pausing or halting, while registry-completed items stay skipped and genuine failures keep their pause/halt behavior.
- While a constitution delivered-feature hint matches a pending specification at Step 2, the sdw-run command shall record an advisory naming each signal in console output, the Step 2 artifact, and run state.
- While no already-satisfied signal fires at Step 2, the sdw-run command shall emit no advisory and keep dispatch prompts byte-identical to the hint-free shape.
- Advisory false positive (constitution hint matches keywords but work is genuinely undone): expect the run to proceed normally with the advisory recorded; no pause, no exit-code change.
- The sdw-run and sdw-batch registry, outcome, continuation, and skip regression tests and the full npm test suite shall pass on Node 22.
- Producers: Step 6 delivery sync writes registry `completed` plus header `implemented` (`sdw_run.cjs` 2926-2960); batch `sync` reconciles the registry from run states. Consumers: this gate (single run), batch `implementedStatuses` and delegation mapping, and the `--second-pass` qualification.
- Ordering keys: registry status and the prior-delivery scan are read at run startup before branch/run creation; the per-item batch re-check remains the cheaper first line inside a queue, and run-level detection is the backstop for registry drift and specs completed externally mid-batch. A spec completed mid-batch by an earlier item is skipped by batch re-check or by run detection, consistently marked `already_implemented`.
- Legacy data: run states and registry rows written before this change carry no forced/advisory/outcome fields; they read as absent and resume normally. Specs completed before registry sync existed may show `pending` with a prior delivery commit; interactive runs refuse with remedies on that detection, batch runs skip-and-continue.
- Multi-attempt and failure-after-success: an interactive refusal creates no run state and no branch side effects beyond today's archived-refusal shape; a batch already-implemented outcome advances the queue exactly once (re-resume reconciles the recorded item without re-delegation); a `--force` rerun that fails midway leaves the registry `completed` entry intact (Step 6 of the rerun rewrites it only on its own delivery).
- Sandbox mode: the startup check runs against the sandbox clone config/index after clone creation, following the existing archived-check position; advisory signals read the clone's run history only.
- Registry `completed`, no flags, interactive: expect refusal naming `--second-pass` and `--force`, no blueprint artifact, no new run state.
- Registry `pending` with prior delivery, batch-delegated: expect the run's already-implemented outcome, batch item marked `already_implemented` by the delivering spec, next item delegated in the same invocation, queue neither paused nor halted.
- Registry `completed` with `--second-pass` but no prior delivery commit and registry drift: expect today's existing `--second-pass` refusal (unchanged).
- Batch item recorded `completed` with an open (paused/in-progress) run: expect existing delegation/reconciliation, never the new hard block or skip outcome.
- When `enableParallelDAG` is absent or `false`, the system shall dispatch exactly one task at a time with `execMode: sequential`, byte-identical to today.
- When `parallelDagMinAcs` holds a non-integer or negative value, the `sdw-config check` command shall fail naming the key; when the key is absent, the resolved threshold shall be 6.
- When `enableParallelDAG` is `true` and a wave holds tasks with pairwise disjoint files, the `task next` command shall emit one envelope per task in the wave, each bound to its own worktree.
- The system shall never co-dispatch tasks whose `targetFiles` overlap, whose dependencies relate them, or that form a test/impl pair.
- When `task finish` runs for a wave task, the system shall accept any active wave task, reject non-active ids, and serialize cherry-pick integration plus checkpoint tagging in deterministic order; a conflict shall halt preserving the worktree.
- When a turbo run records `enableParallelDAG: true`, the Step 4 dispatcher shall still execute the single synthetic task sequentially.
- When a run resumes, the system shall preserve the recorded parallel setting and any in-flight wave, and `dag preview --json` shall report resolved `execMode`, waves, and per-task `parallelizable` flags.
- When a run executes under `--sandbox` with `enableParallelDAG: true`, the Step 4 dispatcher shall dispatch sequentially (`execMode: sequential`, reason `sandbox`) exactly as when the key is `false`.
- When `enableParallelDAG` is `true` and no scope forbids worktrees, the run shall record worktrees effective with source `parallel-dag` and dispatch each parallel task inside its own worktree; parallel dispatch shall never occur in the primary tree.
- When `enableParallelDAG` is `true` but worktrees are not effective (explicit `--no-worktrees`, sandbox, turbo, non-git workspace) or worktree creation fails, the system shall fall back to sequential dispatch and name the fallback reason on the run/dry-run console, `dag preview` text and `--json`, the Step 3 artifact, `status`, and the next dispatch output.
- When `enableParallelDAG` is `true` and the spec has fewer ACs than resolved `parallelDagMinAcs` (default 6), the planner shall skip parallel calculation, record `execMode: sequential` with reason `small-work`, mark every task `parallelizable: false`, and announce the fallback on the AC10 surfaces; at the threshold it shall evaluate normally, and a changed `parallelDagMinAcs` shall move the boundary without code change.
- Producers: `generateDagPlan` (`dag_planner.cjs`) is the only producer of `execMode`, per-task `parallelizable`, and wave `levels`; `dispatchNextTask` (`sdw_run.cjs`) is the only producer of the active-task set, dispatch envelopes, and the sequence counter; `task finish` is the only producer of the integrated commit, the checkpoint commit, and the `sdw-checkpoint-{runId}-{taskId}` tag; `applySandboxIsolation` produces the sandbox worktree-off decision; `sdw_config.cjs` produces the defaults and validation of both keys.
- Ordering keys: wave membership orders by ascending planner `level`; tasks inside a wave integrate in the planner's deterministic task order (the order recorded in `levels`), one cherry-pick at a time; the dispatch `sequence` counter increments per dispatch event, and the checkpoint tag is keyed by `{runId}` and `{taskId}`. Ties cannot occur because task ids are unique within a run; stale entries are resolved against the current plan's task ids, and an active id no longer present in the plan is treated as abandoned with a recorded reason.
- Legacy data: run states written before this change carry a single string `dispatch.activeTaskId` and no parallel snapshot; on read they migrate to a one-element active set, and they read as `enableParallelDAG: false` (sequential) with the resolved config threshold, so resuming an old run never turns on parallel dispatch. Config files without the keys read `false` and `6`. Completed task records, evidence paths, checkpoint tags, and abandonment records keep their existing shape and meaning.
- Multi-attempt and failure-after-success sequences: an abandoned task returns to `pending` and may be re-dispatched while the rest of its wave stays active; a rejected finish (bad evidence, wrong id, or a dirty tree) leaves the task active for a retry; when an integration succeeds for one task and a later cherry-pick conflicts, the completed tasks keep their checkpoints and tags, the run halts with exit 1, and the conflicted worktree is preserved without a checkpoint; `resume` re-emits only in-flight envelopes and never re-integrates a completed task. Reading a plan, `dag preview`, and `status` is read-only.

### Architecture & stack

- Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

### Business rules

- Exactly one specification runs per invocation; multi-spec input is rejected and routed to `sdw-batch`.
- Every run persists state and artifact evidence at each transition; resume re-enters the recorded step without repeating completed work.
- Task finish validates evidence schema, changed files, checkpoint branch, and acceptance-criteria ownership before accepting work.
- Turbo mode is explicit only, skips Steps 3/5/7, and enforces configured AC/target-file guardrails.

### Features / behavior

- The cap is hardcoded in `skills/sdw-run/scripts/dag_planner.cjs`: a complex spec decomposes into `max(3, ceil(ACs/5), ceil(prodFiles/3))` execution units, and needing more than 5 refuses the run with `split-required`. Two live examples halted a batch on 2026-12-15: spec 00145 (13 ACs, 23 blueprint files) needs 8 units, and spec 00151 (9 ACs, ~16 production files) needs 6 units. Both were forced into split-spec authoring even though each is one coherent feature. With segregated test tasks, 8 units is 16 sequential tasks: expensive, but a maintainer tradeoff to choose per project rather than a reason every project must split. The sibling thresholds are equally hardcoded: low is 4 or fewer ACs (1 unit), standard is 5 to 10 ACs (2 units), and complex chunking is at most 5 ACs and 3 production files per unit.
- In scope: threshold plumbing in `dag_planner.cjs` (options from loaded config, no per-skill literals); the config surface (`DEFAULT_CONFIG`, `DEFAULT_SCHEMA`, and validation in `sdw_config.cjs`, both `config.schema.json` copies, `config_spec.md`, `.sdw/config.json` template values, the `loadProjectConfig` fallback in `sdw_run.cjs`, and a `sdw-project` scaffolding audit); run-state snapshot fields and resume behavior; validation that fails naming the key; and docs (`orchestrator_protocol.md` DAG section, `sdw-run` SKILL, `FEATURES.md`, site copy when claims change).
- One role catalog in `skills/sdw-run/references/`, a renderer that injects it, wiring into every prompt builder, the identity block with deviation and unresolved markers, an agnosticism check over the catalog, and documentation of the contract in `skills/sdw-run/references/orchestrator_protocol.md` plus `FEATURES.md` and the site island.
- Step 2 prints and records an advisory when prior-delivery or constitution delivered-feature signals match the spec, so the maintainer or host can stop or abandon before task dispatch. The advisory does not block by itself.
- With the feature enabled, `task next` emits one dispatch envelope per co-dispatchable task in a wave; the host spawns one subagent per envelope, each working in its own git worktree, and the orchestrator integrates each accepted task by serialized cherry-pick before the next wave.
- Cross-references in this repository: `skills/sdw-run/scripts/dag_planner.cjs` (complexity-gated DAG planning, spec 00097, including the recorded disjointness pairs), `skills/sdw-run/scripts/sdw_run.cjs` (subagent dispatch, spec 028; AC52 keeps subagent mode in the primary tree), `skills/sdw-run/scripts/implementation_runner.cjs` (command-mode worktree creation, cherry-pick integration, and conflict preservation, specs 00044/00063), and `skills/sdw-run/scripts/state_manager.cjs` (the Step 4 dispatch record). The sibling affected-test-selection work (spec 00152, issue #235) shares the delta and fallback plumbing but is an independent feature. No existing pull request implements parallel DAG dispatch; every mode is sequential today.

### Data & state

- Persists `.sdw/state/run-<runId>.state.json`, step artifacts under `.sdw/state/run-<runId>/`, sandbox/worktree directories, and task checkpoint commits/tags.
- Run state is file-based and resumable across processes; `.sdw/state` remains portable inside the project root.

### Configuration

- While `implementation.mode` is `command`, the system shall retain per-task subprocess execution without dispatch state.
- If the implementation command exceeds `implementation.timeoutMs`, then the system shall mark the task failed.
- The system shall pass only environment variables listed in `implementation.envAllowlist` to the implementation command.
- When the source repository has a local `user.name` and `user.email`, the system shall configure the sandbox clone with the same identity.
- The system shall require `evidence.artifact`, an exact state path or artifact line range in `evidence.ref`, and `proposedChange.target` in every candidate.
- Legacy data: n/a because the check reads only the running `process.version` and the declared pin; no persisted state is touched.
- Ordering keys: evidence binding compares `state.runId` and `codeReviewState.round` (monotonic, incremented only after a successful commit); `commitSha` returned by `stageAndCommitOnly` identifies the recorded commit; file membership is checked against that commit, not the working tree.
- Legacy data: evidence files written before this change lack `runId` and `iteration`; the binding gate refuses them and they must be regenerated for the current round. Run states without `codeReviewState.round` read as round 1 through the existing `|| 1` fallback.
- `dag.maxUnits: "eight"` in config: expect `sdw-config check` to exit non-zero naming `dag.maxUnits`, and no run to start.
- `dag.maxAcsPerUnit: 2.5`: expect check failure naming `dag.maxAcsPerUnit` because only integers are accepted.
- Ordering keys: the thresholds lock at run creation like `state.mode`; batch runs snapshot per item run because each delegated run resolves at its own creation.
- `dag.maxFilesPerUnit: 0` or `-1`: expect check failure naming `dag.maxFilesPerUnit`.
- Producers: `dagPlanner.generateDagPlan` produces each task write set (`targetFiles`); `sdw_run.cjs` Step 3 produces the coverage record in run state and the Step 3 artifact; `cmdTaskFinish` produces the write-set verdict; `buildFixerPrompt` renders the fixer fence.
- Consumers: `implementation_runner.cjs` consumes write sets to build task prompts; `review_evaluator.validateFixScope` consumes the fixer envelope; `artifact_writer.writeStep3Artifact` renders the coverage table; `sdw-batch` consumes only the specification registry status; sandbox and ship gates consume task evidence and commits.
- Consumers: `cmdRun` Step 4 consumes the plan and dispatch record; `task finish`/`task abandon` consume the active set; `resume` and `status` consume the recorded snapshot and active set; `dag preview` and dry-run consume the resolved config directly because they create no run state; `implementation_runner.integrateTaskWorktree` consumes the worktree path and branch created for each parallel task. `sdw-batch` and sandbox parallel sessions are not consumers of this feature and stay unchanged.
- Legacy data: run states written before this change carry a single string `dispatch.activeTaskId` and no parallel snapshot; on read they migrate to a one-element active set, and they read as `enableParallelDAG: false` (sequential) with the resolved config threshold, so resuming an old run never turns on parallel dispatch. Config files without the keys read `false` and `6`. Completed task records, evidence paths, checkpoint tags, and abandonment records keep their existing shape and meaning.

### Interfaces

- The system shall provide a `sandbox promote --run-id <runId>` subcommand in the `sdw-run` CLI.
- When `templates/` and `references/split_judge_protocol.md` are present, the system shall pass `node scripts/verify_skills.cjs verify` and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`, each with exit code 0.

### Constraints

- Node.js >=22.20.0 <23 with CommonJS `.cjs` modules and standard-library APIs only.
- Zero runtime npm dependencies and portable paths inside the project root.

### Vocabulary

- **sdw-run**: product area documented in the Product Constitution.

### Acceptance Criteria

- AC1: The sdw-run system shall step 2 is canonically renamed from `grilling` to `refinement`.
- AC2: The sdw-run system shall it formally merges adversarial gap analysis (walking decision trees for bounds, errors, concurrency, state persistence) with constructive technical planning (mapping affected files, defining architectural interfaces, and outlining test strategies).
- AC3: The sdw-run system shall step 2 outputs a structured technical blueprint (`step[2].output = { gapsResolved: [...], blueprint: { targetFiles: [...], architecturalApproach: "...", testPlan: "..." } }`) that is directly ingested by Step 3 (`dag_planner.cjs`), eliminating heuristic guessing in DAG task construction.
- AC4: The sdw-run system shall step 8 introduces opt-in verification passes before allowing delivery commit push and PR creation:.
- AC5: The sdw-run system shall `requiredBuild` (boolean, default: `false`): when enabled, executes a project build command (default: `npm run build` or `buildCommand`).
- AC6: The sdw-run system shall `runAllTests` (boolean, default: `false`): when enabled, executes the full test suite (default: `npm test` or `testCommand`).
- AC7: The sdw-run system shall if both flags are `false`, these verification steps are bypassed cleanly.
- AC8: The sdw-run system shall if enabled and a build or test fails, the orchestrator triggers an automated surgical fix loop (up to a bounded iteration limit, default 3).
- AC9: The sdw-run system shall any fix commit created during this loop must pass security secret leak checks before being committed.
- AC10: The sdw-run system shall if failures cannot be resolved within the iteration limit, the workflow halts with a non-zero exit code and persists the failure state to `.sdw/state/{runId}.state.json`, prohibiting remote push or PR assembly.
- AC11: The sdw-run system shall supports optional project-specific pre-PR instructions and automation defined in `AGENTS.md`, workspace rules, or configured via `prePrInstructions` and `prePrCommand`.
- AC12: The sdw-run system shall enables teams to enforce bespoke pre-submission tasks (such as semantic version bumps in `package.json`, updating changelogs, or synchronizing documentation).
- AC13: The sdw-run system shall the orchestrator validates that pre-PR requirements are satisfied before marking the specification ready for PR creation, committing any generated changes safely under secret leak inspection.
- AC14: The sdw-run system shall directory layout: each workflow run persists its own artifacts in its own directory, `{stateDir}/{slug}/{runId}/`, where `{stateDir}` is the resolved SDW state directory, `{slug}` is the specification slug, and `{runId}` is the orchestrator run identifier.
- AC15: The sdw-run system shall state linkage: when an artifact file is written, the run state file is updated to record the run artifact directory and the artifact path for the corresponding step, so artifacts remain discoverable from state.
- AC16: The sdw-run system shall scope: only steps 2, 3, and 5 emit artifacts. Step 1 is excluded because its input and output already exist as the specification file; steps 4, 6, 7, and 8 remain unchanged in this iteration.
- AC17: The sdw-run system shall `skills/sdw-run/scripts/sdw_run.cjs`: Step 6 creates the delivery commit from accepted evidence files plus `.sdw/ Step 8 delegates to `sdw-ship-pr` without `--merge`.
- AC18: The sdw-run system shall `skills/sdw-spec/scripts/spec_index.cjs` and `skills/sdw-spec/scripts/spec_sync.cjs`: registry rendering owns the status definitions, the specification table, and the trailing newline; any other trailing section is discarded on rewrite.
- AC19: The sdw-run system shall `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`: already supports `--poll-pr` and `--merge`, so autonomous delivery is a wiring problem rather than a new capability.
- AC20: The sdw-run system shall issue #81 records the observed failures above with commit evidence.
- AC21: The sdw-run system shall producers: the `--turbo` flag at run creation records the run mode; for batch runs the `turboBatch` config value and batch `--turbo` switch are snapshotted into the manifest at creation and each item's `modeDecision` is produced at delegation (and finalized at the Step 3 slot for `auto` items); Step 2-lite produces the blueprint.
- AC22: The sdw-run system shall legacy data: the pre-normalization local hash pin is superseded by the normalized pin; no persisted artifact, run state, or consumer file depends on the raw hash value.
- AC23: When a human-friendly source spec is provided, the orchestrator shall derive an agent-optimized specification.
- AC24: Where the input specification is pre-formatted for agents, the orchestrator shall skip the specification derivation step.
- AC25: When performing the grilling round, the orchestrator shall walk decision tree paths to identify specification gaps.
- AC26: If unresolvable gaps remain after consulting context and memory, then the orchestrator shall query the user with options and a recommended default.
- AC27: The orchestrator shall generate a DAG task plan based on complexity analysis of the refined specification.
- AC28: When dispatching DAG tasks, the orchestrator shall run subagents in isolated contexts.
- AC29: When task implementation completes, the orchestrator shall compute a specification conformance score against touched files.
- AC30: While the conformance score remains below the configured threshold, the orchestrator shall loop back to implementation with attached feedback.
- AC31: When the conformance score meets the threshold, the orchestrator shall create a delivery commit.
- AC32: When comparing the delivery commit to the base commit, the orchestrator shall execute an automated code review.
- AC33: While unresolved code review findings exist, the orchestrator shall apply fixes and record update commits.
- AC34: When all review findings are resolved, the orchestrator shall prepare a pull request and mark the specification completed.
- AC35: Where remote PR review monitoring is enabled, the orchestrator shall poll for open PR comments and apply surgical fixes until resolved.
- AC36: If an unrecoverable subagent execution failure occurs, then the orchestrator shall persist the error state and halt execution.
- AC37: The system shall move the split-judge subsection text of `skills/sdw-run/references/orchestrator_protocol.md` (the `diffTruncated: true` completion bullets in the Step 5 section) verbatim into `skills/sdw-run/references/split_judge_protocol.md`, replacing it in the protocol with a short stub that links the new reference and states it is loaded only when `diffTruncated` is true; `skills/sdw-run/SKILL.md` shall remain unchanged.
- AC38: When the skill is loaded by an agent, the system shall output `"sdw-orch loaded."` as its canonical announcement header.
- AC39: The system shall support invocation names `sdw-orch`, `sdw-orchestrator`, and `orch` in the skill YAML frontmatter.
- AC40: When executing the CLI entrypoint, the system shall provide the primary and only launcher at `skills/sdw-orch/scripts/sdw_orch.cjs`.
- AC41: The system shall update internal module requires across `state_manager.cjs`, `score_evaluator.cjs`, and helper scripts to reference `sdw-orch`.
- AC42: When test suites execute, the system shall verify orchestrator functionality via `tests/sdw_orch.test.cjs`.
- AC43: The system shall update repository documentation, schema references, and cross-skill specifications to reflect `sdw-orch` as the canonical orchestrator name.
- AC44: If legacy automation still invokes the removed `skills/sdw-implement/` path, then the system shall fail loudly with a standard module-not-found error instead of providing a wrapper.
- AC45: The system shall support variadic specification arguments for the `run` subcommand to execute multiple specifications in sequential queue order.
- AC46: When multiple specifications are provided, the system shall initialize a batch manifest file at `{stateDir}/batch-{batchId}.json` tracking queue progress.
- AC47: When a specification in the batch queue completes execution successfully, the system shall update the batch manifest and invoke `sdw-spec sync` to reconcile specification status.
- AC48: If a specification in the batch queue fails execution and the continue-on-error flag is omitted, then the system shall halt batch execution and record the failure state in the batch manifest.
- AC49: Where the continue-on-error flag is provided via `--continue-on-error`, the system shall log the failed specification and continue processing subsequent specifications in the queue.
- AC50: When the `resume-batch` subcommand is executed, the system shall restore queue state from the specified or latest batch manifest and resume from the first non-completed specification.
- AC51: If an input specification file in the batch queue does not exist on disk, then the system shall reject starting the batch before any specifications execute.
- AC52: Where the dry-run flag is provided via `--dry-run`, the system shall validate all queued specifications and display the execution plan without executing any tasks.
- AC53: When all specifications in the batch complete, the system shall emit a comprehensive summary report displaying per-specification execution status, elapsed duration, and commit or pull request references.
- AC54: While executing a batch item, the system shall fence subagent context to the current specification without leaking transcripts from preceding batch items.
- AC55: While executing a multi-specification batch queue, the system shall run continuously in unattended mode from first to last specification without conversational check-ins or user confirmation between specifications.
- AC56: While executing a batch queue, the system shall auto-resolve specification decision gaps using recommended defaults.
- AC57: The system shall support the optional `useFeatureBranches` boolean property in `.sdw/config.json` that defaults to `false`.
- AC58: If `useWorktrees` or `useFeatureBranches` hold non-boolean values, then the system shall fail configuration validation with a non-zero exit code.
- AC59: The system shall register both properties in `.sdw/config.schema.json` and in the configuration reference documentation.
- AC60: While `useFeatureBranches` is `false`, the system shall execute the workflow on the currently checked out branch without creating any branch.
- AC61: When a run starts while `useFeatureBranches` is `true`, the system shall create or switch to a feature branch derived from the specification slug before step 1 executes.
- AC62: If the working tree is not clean when feature branch activation runs, then the system shall halt with a non-zero exit code and record the refusal in the run state.
- AC63: When the target feature branch already exists, the system shall switch to it and record that the branch was reused.
- AC64: The system shall record `branch`, `baseBranch`, and `baseCommit` in the run state file.
- AC65: The system shall include the active branch as head and the resolved base branch as base in the step 8 pull request payload.
- AC66: While `useWorktrees` is `false`, the system shall dispatch subagents against the primary working tree without creating git worktrees.
- AC67: When `useWorktrees` is `true` and the plan contains multiple tasks, the system shall create one exclusive git worktree per dispatched task under `.sdw/worktrees/{runId}/`.
- AC68: When the plan contains a single low-complexity task, the system shall skip worktree creation and record the skip reason in the run state.
- AC69: The sdw-run system shall consumers: `cmdRun` Step 4 consumes the plan and dispatch record; `task finish`/`task abandon` consume the active set; `resume` and `status` consume the recorded snapshot and active set; `dag preview` and dry-run consume the resolved config directly because they create no run state; `implementation_runner.integrateTaskWorktree` consumes the worktree path and branch created for each.
- AC70: When a worktree task completes, the system shall commit its changes and integrate the commit into the primary working tree by cherry-pick.
- AC71: If worktree integration produces conflicts, then the system shall halt with a non-zero exit code and preserve the conflicted worktree for inspection.
- AC72: The system shall remove task worktrees with `git worktree remove` only after confirming the worktree is clean and its commit is integrated.
- AC73: The system shall add `.sdw/worktrees/` to the repository `.gitignore` and document the directory in `.sdw/directory-structure.md`.
- AC74: If a git worktree command fails, then the system shall halt and record the error instead of silently falling back to inline implementation.
- AC75: When worktree creation is pending, the system shall verify git availability, repository initialization, and destination writability before proceeding.
- AC76: Where `--no-worktrees` or `--no-feature-branch` is passed at runtime, the system shall override the corresponding configuration value for that run and record the override.
- AC77: When the `status` subcommand executes, the system shall display the active branch and registered worktrees for the run.
- AC78: The system shall document the branch and worktree behavior in `skills/sdw-orch/SKILL.md` and the orchestrator protocol reference.
- AC79: The system shall designate Step 2 of the orchestrator workflow as "Refinement", merging adversarial grilling with constructive technical planning.
- AC80: When Step 2 executes, the system shall record a structured refinement output in run state containing resolved decision gaps and a technical blueprint with target files, architectural approach, and verification strategy.
- AC81: When Step 3 generates DAG tasks, the system shall ingest the technical blueprint from Step 2 to determine target files and task decomposition.
- AC82: The system shall support `requiredBuild` (boolean, default `false`) and `runAllTests` (boolean, default `false`) properties in `.sdw/config.json`.
- AC83: Where `runAllTests` is set to `true`, the system shall execute the configured test command as a mandatory prerequisite in Step 8 before creating the PR or pushing to remote.
- AC84: While `requiredBuild` and `runAllTests` are both set to `false`, the system shall skip build and test verification in Step 8.
- AC85: If a build or test execution fails during Step 8 verification, then the system shall attempt automated surgical fixes up to a configured iteration limit.
- AC86: When an automated fix is applied during Step 8 verification, the system shall perform a secret leak check before creating the fix commit.
- AC87: When a required build or test command fails, the system shall record the failure in the run state.
- AC88: Where project-specific pre-PR instructions or commands are configured, the system shall execute and verify the pre-PR requirements before marking the run ready for PR submission.
- AC89: When pre-PR instructions modify project files, the system shall stage the changes, verify secret leak safety, and include them in the delivery commit.
- AC90: The system shall register `requiredBuild`, `runAllTests`, `buildCommand`, `testCommand`, `prePrInstructions`, and `prePrCommand` in `.sdw/config.schema.json` and validate them in `sdw-config`.
- AC91: While executing Step 8 without remote push flags, the system shall evaluate the pre-PR gates and report readiness status without pushing to remote.
- AC92: The system shall persist run artifacts in the directory `{stateDir}/{slug}/{runId}/`, where `{stateDir}` is the resolved SDW state directory, `{slug}` is the specification slug, and `{runId}` is the orchestrator run identifier.
- AC93: When Step 2 (grilling/refinement) completes, the system shall write a refinement result artifact named `{slug}-step-2.md` containing the detected decision gaps, the resolution applied per gap, the decision tree walk summary, and the refined spec content snapshot.
- AC94: When Step 3 (DAG generation) completes, the system shall write a DAG artifact named `{slug}-step-3.md` containing the complexity analysis, the task decomposition with dependencies, covered acceptance criteria, target files, and per-task context prompts.
- AC95: When Step 5 (conformance scoring) completes, the system shall write a preliminary implementation report artifact named `{slug}-step-5.md` containing the implementation summary and the conformance score explanation.
- AC96: The system shall derive each artifact filename as `{slug}-step-{N}.md` from the specification slug recorded in the run state including its 5-digit numeric prefix.
- AC97: When a step artifact file is written, the system shall update the run state file to record the run artifact directory and the artifact path of the corresponding step.
- AC98: The system shall record artifact paths in run state relative to the project root using forward slashes.
- AC99: While resuming an existing run, the system shall reuse the same artifact directory that the run state records.
- AC100: If a step within scope is re-executed within the same run, then the system shall overwrite its existing artifact file with the updated content.
- AC101: If artifact persistence fails, then the system shall record the failure in the run state error list and continue workflow execution without changing run status.
- AC102: While a step is skipped or not executed, the system shall not create or modify an artifact file for that step.
- AC103: The system shall restrict step artifact persistence to Step 2, Step 3, and Step 5 of the 8-step pipeline.
- AC104: Where a step artifact is written, the system shall include a metadata header with the run identifier, specification slug, step number and name, status, and generation timestamp.
- AC105: The system shall document the artifact directory layout, filename convention, state fields, and failure policy in the `sdw-orch` skill documentation and the orchestrator protocol reference.
- AC106: The system shall replace the `implementation.mode` enum value `handoff` with `subagent`.
- AC107: The system shall default `implementation.mode` to `subagent` when the configuration key is absent.
- AC108: When Step 4 starts in `handoff` mode, the system shall write one prompt file per DAG task to `{stateDir}/{slug}/{runId}/task-{taskId}.prompt.md`.
- AC109: When Step 4 starts in `handoff` mode, the system shall set Step 4 status to `awaiting_implementation`.
- AC110: While Step 4 status is `awaiting_implementation`, the system shall keep the run status `paused`.
- AC111: The system shall provide a `task abandon` subcommand accepting `--run-id`, `--task`, and `--reason`.
- AC112: When `task finish` executes, the system shall validate the evidence file against the task evidence schema.
- AC113: If the evidence file is missing, malformed, or references an unknown acceptance criterion, then the system shall reject the task completion with a non-zero exit code.
- AC114: If a DAG task has uncompleted dependencies, then the system shall reject the task completion with a non-zero exit code.
- AC115: When a task commit is integrated via cherry-pick in worktree mode, the system shall remove the task worktree and its task branch.
- AC116: When `task finish` accepts evidence in worktree mode, the system shall commit the task changes inside the task worktree.
- AC117: If worktree mode is active and the task working tree contains no changes when `task finish` executes, then the system shall reject the task completion.
- AC118: If worktree mode is inactive and none of the files listed in `filesChanged` contain modifications in the primary working tree, then the system shall reject the task completion.
- AC119: Where a task covers non-testable criteria, the system shall accept an empty `tests` array in the evidence file.
- AC120: When every DAG task has accepted evidence, the system shall run the configured test command if `runAllTests` is true.
- AC121: If a required build or test command fails, then the system shall keep Step 4 incomplete.
- AC122: The system shall mark Step 4 completed only when every DAG task has accepted evidence.
- AC123: The system shall mark Step 4 completed only when all required build and test gates pass.
- AC124: When Step 5 evaluates an acceptance criterion, the system shall mark it verified only when an accepted task evidence record references that criterion.
- AC125: The system shall record per-criterion evidence links in the run state and the Step 5 score report.
- AC126: If Step 4 is not completed, then the system shall refuse to create a delivery commit.
- AC127: When `implementation.mode` is `command`, the system shall execute `implementation.command` once per DAG task with `{promptFile}`, `{taskId}`, `{cwd}`, `{slug}`, and `{evidenceFile}` substitutions.
- AC128: If the implementation command exceeds `implementation.timeoutMs`, then the system shall mark the task failed.
- AC129: If the implementation command exceeds `implementation.timeoutMs`, then the system shall terminate the process.
- AC130: The system shall pass only environment variables listed in `implementation.envAllowlist` to the implementation command.
- AC131: When a batch queue specification run exits with code 4, the system shall record `awaiting_implementation` in the batch manifest.
- AC132: While a batch specification status is `awaiting_implementation`, the system shall pause the batch queue.
- AC133: The system shall extend `.sdw/config.schema.json` with the `implementation` and `verification` configuration sections.
- AC134: The system shall reject `implementation.mode` values other than `handoff` or `command` during configuration validation.
- AC135: The system shall not mark Step 4 completed based solely on prepared task prompts.
- AC136: The system shall document the execution modes, state transitions, evidence schema, and exit codes in the `sdw-orch` skill documentation and orchestrator protocol reference.
- AC137: If `implementation.mode` is `handoff`, then the system shall fail configuration validation with a remediation message naming `subagent`.
- AC138: When `task next` executes, the system shall mark exactly one ready DAG task `dispatched` and record its sequence number and dispatch timestamp.
- AC139: If sandbox-mode evidence records a changed path that resolves outside the clone fence (an absolute path outside the root, a `..` traversal, or a path through the linked `node_modules` junction into the real tree), then the system shall reject the evidence with a non-zero exit code naming the escaping path and shall not commit it as a task checkpoint.
- AC140: When every DAG task is `completed`, the system shall report dispatch exhaustion by printing the `resume` command.
- AC141: If the task named by `task finish` is not the dispatched task, then the system shall reject the completion with a non-zero exit code naming the active task.
- AC142: When `task finish` accepts the dispatched task, the system shall record it `completed` and clear the active dispatch.
- AC143: When `task abandon` executes against the dispatched task, the system shall return it to `pending` and record the abandonment reason.
- AC144: When a task is dispatched, the system shall render `task-{taskId}.prompt.md` under `{stateDir}/{slug}/{runId}/` before marking the task `dispatched`.
- AC145: When a task is dispatched, the system shall emit an envelope containing the task id, prompt path, evidence path, specification path, assigned criteria, dependencies, and finish command.
- AC146: The system shall include in every dispatch envelope a subagent brief instructing the host agent to spawn exactly one worker for that envelope.
- AC147: The system shall include in every task prompt the verbatim text of its assigned acceptance criteria and the ids of every unassigned criterion.
- AC148: The system shall include in every task prompt a scope fence naming both the permitted and the forbidden modification targets.
- AC149: The system shall include in every task prompt an explicit prohibition on spawning further subagents.
- AC150: When a dispatched task depends on accepted tasks, the system shall include those tasks' summaries and changed files in its prompt.
- AC151: The system shall omit pre-filled test results from the evidence template embedded in each task prompt.
- AC152: The system shall include in every task prompt a report contract covering status, files changed, referenced criteria, executed tests, and blockers.
- AC153: When a task is re-dispatched after abandonment, the system shall include the partial progress already present in the working tree in the new prompt.
- AC154: The system shall require a `status` field in every task evidence file with the value `success`, `partial`, `failed`, or `blocked`.
- AC155: If the evidence `status` is not `success`, then the system shall reject the completion with a non-zero exit code quoting the reported status.
- AC156: If no file in `filesChanged` differs from the dispatch baseline, then the system shall reject the completion with a non-zero exit code.
- AC157: While the workspace is not a git repository, the system shall corroborate changes by file existence only.
- AC158: When Step 4 starts in `subagent` mode, the system shall dispatch the first ready task and exit with code 4.
- AC159: When `resume` runs with an active dispatched task, the system shall re-emit that task's dispatch envelope.
- AC160: When `resume` runs with incomplete tasks and no active dispatch, the system shall refuse verification gates and print the `task next` command.
- AC161: When `task finish` accepts a task, the system shall print the `task next` command while tasks remain and the `resume` command when none remain.
- AC162: The system shall run build and test verification gates only when every DAG task is `completed`.
- AC163: While `implementation.mode` is `subagent`, the system shall record a worktree skip reason and create no task worktrees.
- AC164: The system shall not spawn subagents or call harness, vendor, or agent runtime APIs.
- AC165: The system shall report the active dispatched task and every task status in the `status` command output.
- AC166: While `implementation.mode` is `command`, the system shall retain per-task subprocess execution without dispatch state.
- AC167: The system shall document the dispatch loop, envelope schema, prompt contract, and task statuses in the skill documentation and protocol reference.
- AC168: The system shall remove `handoff` mode references from skill documentation, configuration, and tests.
- AC169: When `run` executes with `--dry-run`, the system shall validate the target specification and print the execution plan without executing any step.
- AC170: When `run` executes with `--dry-run`, the system shall create no run state file, no step artifact, no branch, no worktree, and no clone.
- AC171: If `--sandbox` and `--push` are both provided, then the system shall reject the invocation with a non-zero exit code naming both flags.
- AC172: If the resolved project root already contains a sandbox marker, then the system shall reject nested `--sandbox` execution with a non-zero exit code.
- AC173: When `run` executes with `--sandbox`, the system shall create a local clone of the committed `HEAD` at `{sandboxDir}/{runId}/repo`.
- AC174: When promotion is eligible, the system shall resolve the corresponding feature branch (`<featurePrefix><specSlug>`) from branching configuration, create it from the configured local work lane or current `HEAD` when absent, check it out, fetch `sdw-sandbox/{runId}` without overwriting a divergent branch of that name, and merge it into the feature branch.
- AC175: When the sandbox clone is created, the system shall remove its `origin` remote.
- AC176: When `--sandbox` executes on a dirty source working tree, the system shall warn that uncommitted changes are excluded and record `baselineDirty: true` in the sandbox metadata.
- AC177: While a run executes in a sandbox clone, the system shall include `--root "<clonePath>"` in every follow-up command emitted in envelopes and printed instructions, including `score submit`, `review submit`, and `review fix-finish`.
- AC178: While a sandbox run is active, the system shall force remote delivery off and shall not push any branch.
- AC179: While a sandbox run is active, the system shall resolve the SCM provider as `none` and shall not create, poll, or update a pull request.
- AC180: When Step 8 executes in a sandbox run, the system shall invoke `sdw-ship-pr` with `--dry-run` and without `--push`.
- AC181: Where the source root contains a `node_modules` directory, the system shall link it into the sandbox clone so verification commands can run.
- AC182: When a task is dispatched in a sandbox run, the system shall print absolute prompt paths, absolute evidence paths, and a working directory equal to the sandbox root.
- AC183: When a sandbox run prints a finish or resume command, the system shall include `--root <sandboxRoot>` in that command.
- AC184: When a sandbox is created, the system shall write `{sandboxDir}/{runId}/sandbox.json` in the source root containing the run id, sandbox path, branch, base commit, creation time, and baseline dirty flag.
- AC185: When a sandbox run reaches a terminal or paused state, the system shall write `{sandboxDir}/{runId}/report.md` in the source root.
- AC186: The sandbox report shall include per-step status, per-task status, verification gates, conformance score, recorded errors, commits since the base commit, and changed-file statistics.
- AC187: The system shall provide a `sandbox report --run-id` subcommand that regenerates and prints the report for a known sandbox.
- AC188: The system shall provide a `sandbox clean --run-id` subcommand that deletes the sandbox clone and preserves its metadata and report.
- AC189: If `sandbox promote` names an unknown run id, a missing clone, or a cleaned sandbox, then the system shall exit non-zero with a message naming the run id.
- AC190: The system shall not delete a sandbox automatically; after every sandbox invocation it shall print the cleanup command.
- AC191: The system shall record sandbox mode in run state as `sandbox: { enabled, sourceRoot, path, branch }`.
- AC192: If sandbox creation fails, then the system shall exit non-zero without creating run state in the source root.
- AC193: The system shall update `.gitignore` to exclude `.sdw/sandbox/`.
- AC194: The system shall document plan-only dry-run, sandbox lifecycle, report contents, and cleanup in the skill documentation and orchestrator protocol.
- AC195: The system shall cover plan-only execution, clone creation, remote removal, report generation, cleanup, conflicting flags, dirty baseline, nested rejection, and absolute dispatch paths with tests.
- AC196: Where the target specification file is absent from the sandbox clone, the system shall copy the resolved specification into the clone and record `specCopied: true` in the sandbox metadata.
- AC197: When the source `HEAD` is attached to a branch, the system shall clone only that branch with depth one and single-branch refs.
- AC198: If a shallow single-branch clone does not reproduce the source `HEAD` commit, then the system shall fall back to a full local clone checked out at that commit and record `clone.fallback: true`.
- AC199: When `sandboxDir` is configured in `.sdw/config.json`, the system shall create sandbox clones beneath the resolved directory.
- AC200: The system shall default `sandboxDir` to `{projectRoot}/.sdw/sandbox` when the key is absent.
- AC201: The system shall resolve `{projectRoot}`, `{skillsRoot}`, and `{temp}` tokens in `sandboxDir`.
- AC202: If `sandboxDir` resolves inside the project root and differs from the default location, then the system shall reject the configuration with an actionable error.
- AC203: If the resolved sandbox target directory already exists, then the system shall halt sandbox creation with an actionable message naming the target and the `sandbox clean --run-id` command.
- AC204: If a sandbox target exists without metadata, then the system shall remove the orphaned directory during `sandbox clean`.
- AC205: If the specification validator is unavailable or throws during `--dry-run`, then the system shall fail closed with a non-zero exit code and the validator error.
- AC206: When the source repository has a local `user.name` and `user.email`, the system shall configure the sandbox clone with the same identity.
- AC207: When any subcommand loads configuration from a sandbox clone, the system shall apply sandbox isolation and absolute dispatch paths.
- AC208: The system shall provide an `sdw-retro` skill whose `SKILL.md` references `sdw-rules`.
- AC209: The system shall provide `retro run [--run-id <id>] [--root <path>] [--json]` for reading a completed run state file and its step artifacts.
- AC210: The system shall exclude host transcripts and agent chat logs from retro inputs.
- AC211: When the run identifier is omitted, the system shall select the most recent completed run under `.sdw/state`.
- AC212: The system shall write `<runId>.retro.md` and `<runId>.retro.json` under the run artifact directory.
- AC213: If an expected artifact is missing, then the system shall record the absence in the report and shall not synthesize its content.
- AC214: The system shall define a candidate record with `id`, `title`, `severity`, `category`, `evidence`, and `proposedChange`.
- AC215: The system shall restrict severity to `critical`, `high`, `medium`, or `low`, and category to `memory`, `harness-directive`, `reviewer-standard`, `automated-check`, `navigation-pointer`, or `no-op-deletion`.
- AC216: The system shall require `evidence.artifact`, an exact state path or artifact line range in `evidence.ref`, and `proposedChange.target` in every candidate.
- AC217: The system shall provide `scripts/validate_candidates.cjs` exiting `0` only when every candidate is complete and ordered from `critical` to `low`.
- AC218: If a candidate lacks a required field, cites an unresolvable artifact, or names a direct `skills/` edit, then the system shall reject it with a stable reason code and the specification route.
- AC219: Where the candidate category is `memory`, the system shall propose an `sdw-memory` record draft instead of a repository modification.
- AC220: The system shall leave the working tree unchanged during every retro run.
- AC221: The system shall require explicit operator invocation for every retro run.
- AC222: When an `sdw-orch` run finishes successfully, the system shall record the exact retro command in the run state and completion summary.
- AC223: The system shall `.gitattributes` present, `git check-attr` returns pinned values, `git ls-files --eol` has zero `w/mixed`.
- AC224: The system shall `npm test` passes after normalization (no content changes beyond EOL).
- AC225: The system shall multi task DAG run shows one commit per accepted task plus final delivery state, and kill plus resume between tasks recovers file content.
- AC226: The system shall docs updated: `orchestrator_protocol.md`, no duplicate spec of behavior in `AGENTS.md`.
- AC227: When a related skill delegates to the pipeline, the system shall invoke `skills/sdw-run/scripts/sdw_run.cjs`.
- AC228: When `node skills/sdw-run/scripts/sdw_run.cjs status` runs in this repository, the system shall exit 0.
- AC229: The system shall list `sdw-run` in the `sdw-doctor` expected and core skill sets.
- AC230: The system shall route pipeline intents to `sdw-run` in the routing table and the known-skill list.
- AC231: The system shall match the DAG fallback bucket on `sdw-run` slugs and name only files under `skills/sdw-run/`.
- AC232: The package entry `index.cjs` shall require the renamed module paths and export `sdwRun`.
- AC233: The `sdw-run` skill frontmatter shall declare no invocation name containing `orch`.
- AC234: When the full suite runs, the system shall pass every `tests/sdw_run*.test.cjs` file with no `tests/sdw_orch*.test.cjs` file present.
- AC235: If a live repository file still contains `sdw-orch`, `sdw_orch`, or `sdwOrch`, then the rename guard test shall fail.
- AC236: When the two doctor commands run after the rename, the system shall exit 0 for both.
- AC237: The documentation set shall name `sdw-run` in `AGENTS.md`, `README.md`, `FEATURES.md`, `GLOSSARY.md`, `.sdw/directory-structure.md`, and `.github/agentic-code-reviewers-prompt.md`.
- AC238: When Step 5 scoring meets the configured minimum score, the orchestrator shall write the specification header status `implemented` and the registry row `completed` before creating the delivery commit.
- AC239: The delivery commit shall include the specification header change and the `.sdw/ change together with the accepted implementation files.
- AC240: Where the project configuration enables autonomous delivery, the orchestrator shall invoke `sdw-ship-pr --push --poll-pr --merge` in the same invocation after Steps 6 and 7 pass.
- AC241: If any delivery gate fails, then the orchestrator shall skip ship and merge and shall record the blocking gate in the run state.
- AC242: The sdw-run system shall when the registry writer rewrites `.sdw/ the system shall preserve every trailing section that it does not own.
- AC243: The system shall report a divergence between a specification header status and its registry row status without mutating either file.
- AC244: The system shall deliver requirements for remote work item #99: sdw-run: reviewer prompt does not enumerate allowed finding severities; review submit rejects nitpick.
- AC245: The system shall deliver requirements for remote work item #101: sdw-run: task prompt Evidence Schema omits required tests[] entry shape (name/status), causing first-pass task finish rejections.
- AC246: The system shall deliver requirements for remote work item #102: sdw-run: DAG target files omit spec-named production files and documentation files required by doc ACs.
- AC247: The system shall provide a `sandbox promote --run-id <runId>` subcommand in the `sdw-run` CLI.
- AC248: When `sandbox promote` is invoked with `--dry-run`, the system shall print the promotion plan (exclusive fence root, feature branch to create or check out, fast-forward or merge mode, commits and changed files in `baseCommit..HEAD`, verification gates and judge and review evaluations that would run) and shall mutate nothing in the real workspace or the clone.
- AC249: If the sandbox run state is not `completed`, any Step 4 task is not accepted, or any Step 4 verification gate is not passed, then the system shall refuse promotion with a non-zero exit code naming the incomplete step, task, or gate.
- AC250: If the Step 5 conformance score is missing or below the run threshold, then the system shall refuse promotion with a non-zero exit code naming the score and threshold.
- AC251: If the Step 7 review is not completed or recorded more than zero blocking findings, then the system shall refuse promotion with a non-zero exit code naming the review state.
- AC252: If the commit range `baseCommit..HEAD` in the sandbox clone is empty, then the system shall refuse promotion with a non-zero exit code stating that there is nothing to promote.
- AC253: If the real workspace is dirty (tracked or untracked changes) or `HEAD` is detached, then the system shall refuse promotion with a non-zero exit code naming the dirty files or the detached state and shall mutate nothing.
- AC254: If `baseCommit` is not an ancestor of the feature branch tip (existing branch) or of the creation source tip (branch absent), then the system shall refuse promotion with a non-zero exit code naming the manual fetch rescue command from the sandbox report.
- AC255: If the sandbox commit range contains a path under `.sdw/state/`, `.sdw/sandbox/`, a `.sandbox-marker.json` file, or a `node_modules` entry, then the system shall refuse promotion with a non-zero exit code naming the excluded path.
- AC256: If the merge conflicts, then the system shall abort the merge, exit non-zero naming the conflicting files, leave the feature branch at its pre-promote tip, switch the workspace back to its original branch, and keep the sandbox clone untouched.
- AC257: When the merge succeeds, the system shall run the configured verification gates on the feature branch in the real workspace, and if a gate fails then the system shall exit non-zero naming the failed gate, record the promotion as pending evaluation, and not revert the merge automatically.
- AC258: When the merge, real verification gates, post-merge judge, and post-merge review pass, the system shall record the promotion as ship-ready in the sandbox metadata and report (feature branch, pre- and post-merge tips, promote commit, scores, verdicts, gate results), shall keep the clone, shall propose `sandbox clean`, and shall not push or open a pull request.
- AC259: When the merge lands on the feature branch, the system shall evaluate the merged feature-branch result against the specification acceptance criteria with the configured judge, and shall refuse the ship-ready marking when the post-merge score is missing or below threshold.
- AC260: The system shall run delegated code review on the merged feature-branch result, and shall refuse the ship-ready marking when post-merge review is incomplete or records any blocking finding.
- AC261: If the promotion is fully recorded as ship-ready, then the system shall report the existing promotion and exit `0` without merging again; if the promotion is pending evaluation, then the system shall resume evaluation on the feature branch without merging again.
- AC262: The system shall wrap every sandbox-mode dispatch prompt (task, judge, reviewer, fixer, envelope brief) with a fence naming the absolute clone root passed by `--root` as the exclusive write directory and working directory, prohibiting writes outside that fence including the source workspace, OS locations, and linked `node_modules`.
- AC263: When a task dispatch envelope is printed without `--json`, the system shall display the harness adapter name, the resolved model, the resolved effort, and the harness command or instruction for the dispatched task.
- AC264: When `dispatchNextTask` dispatches a task, the system shall persist the harness adapter name, resolved model, and resolved effort on the dispatched task record in the run state.
- AC265: The system shall include the resolved model in the `subagentBrief` for every task dispatch and resume redispatch, instructing the orchestrator to use that model for a concrete model value and to inherit the current host model when the resolved model is `current`.
- AC266: The system shall include the resolved effort in the `subagentBrief` and in the printed judge, reviewer, and fixer spawn instructions, so the orchestrator can apply it where the host harness supports an effort or variant parameter.
- AC267: While a run does not execute in a sandbox clone, the system shall omit `--root` from emitted follow-up commands.
- AC268: If the harness payload for a dispatch carries no resolved model or no command, then the system shall omit the corresponding printed line instead of printing an empty or fabricated value.
- AC269: The sdw-run test suites shall cover printed model/effort visibility, persisted dispatch fields, `subagentBrief` model instruction, and sandbox `--root` presence on judge, review, and fix commands with non-sandbox omission, and the full `npm test` suite shall pass.
- AC270: The system shall deliver requirements for remote work item #130: sdw-run Step 8 cannot forward --ack-prepare (prePrDiscovery=block uncompletable via sdw-run).
- AC271: The system shall deliver requirements for remote work item #171: Retro RETRO-102: sdw-run resume must re-drive ship convergence/merge for review_pending runs.
- AC272: The sdw-run system shall consumers: name every known consumer of each touched field, symbol, or state file (including other skills), or state `n/a because...` when none applies.
- AC273: The sdw-run system shall ordering keys: name the ordering keys selection logic depends on (timestamps, mtimes, sequence fields) and how ties or stale values are handled, or state `n/a because...`.
- AC274: The sdw-run system shall legacy data: describe legacy on-disk data written before this change and how it is read or handled, or state `n/a because...`.
- AC275: The sdw-run system shall multi-attempt and failure-after-success sequences: abandoned-dispatch re-renders (Prior Partial Progress section) are part of the byte-identical fixture matrix (AC2), and the `task abandon`/`task finish` sequence logic is untouched because only prompt text origin moves; reviewer prompts remain read-only fenced by their (unchanged) text; multi-attempt state sequences are otherwise `n/a because` no run-state field,.
- AC276: The sdw-run system shall baseline table reproduced with a documented, rerunnable method (estimator stated, sample source named), covering at least implementation, judge (primary + supplementary), reviewer, and fixer dispatches.
- AC277: The sdw-run system shall each candidate A–F above gets a measured savings estimate (lines and/or tokens per call) or an explicit "not measurable / not worth it" verdict with evidence.
- AC278: The sdw-run system shall candidate F gated by prototype or desk check: rendered prompts byte-identical to the current builders for fixture inputs (implementation, test-author, refine, judge primary, supplementary judge, reviewer, fixer); measured net line delta including loader/substitution code; `verify_skills` and `sdw-rules doctor` pass with `templates/` present. Proceed only if net lines do not increase and the.
- AC279: The sdw-run system shall consumer-external template placement verdict recorded with demand evidence, or closed as rejected (expected outcome per the analysis above).
- AC280: The sdw-run system shall duplicated-scaffolding rate inside `cmdRun` measured (for candidate D) before any extraction is proposed.
- AC281: The sdw-run system shall unused-export/coverage audit run before any dead-code claim (candidate E).
- AC282: The sdw-run system shall final go/no-go recommendation per candidate, including "close as do-nothing" as an explicit option.
- AC283: The sdw-run system shall if implementation is recommended, a follow-up specification is authored via `sdw-spec` (authoring does not trigger `sdw-run`); this issue does not authorize code changes by itself.
- AC284: The system shall store the static prompt blocks of the four dispatch builders (`renderTaskPrompt`, `buildJudgePrompt`, `buildSupplementaryJudgePrompt`, `buildReviewerPrompt`, `buildFixerPrompt`) as section-fragment files under `skills/sdw-run/templates/*.md`, loaded at render time through a single loader module in `skills/sdw-run/scripts/`; conditionals, loops, placeholder values, and section ordering shall remain in the `.cjs` builders.
- AC285: When the same fixture inputs are rendered before and after the refactor, the system shall produce byte-identical prompts for all 14 matrix variants (implementation roles and modes, judge primary and supplementary, reviewer, fixer), proven by an empty golden diff.
- AC286: The system shall add `tests/sdw_run_prompt_templates.test.cjs` pinning SHA-256 hashes of the pre-refactor rendered prompts for representative fixtures (implementation testing-on normalized for the checkout-absolute finish-command path `2d10e0f4d1dcd1c48dc37a05af5903118f3187732f49ee20d1b4fb1de104a198`, supplementary judge `06ec81b79fb7245f4d05b3c997626abe3937b8ea72f05c277d613a713b8e7ec1`, reviewer full `0982acd354dd59ef9fe2079d79bca23e824ab0e5cecdd17dd2899538adc1c3ff`, fixer full `23325273a422bc5dbe8c47b2df58cfc77ac35b7e81f0a7bed4c605453ea1d40b`), asserting template inventory and loader behavior with fixtures mirroring the golden harness.
- AC287: When a template file is missing, unreadable, or invalidly named, the system shall fail closed with a descriptive error naming the template path, shall not return or persist a partial prompt, and shall keep no embedded fallback copy.
- AC288: The system shall not add configuration keys, consumer template override paths, or new CLI surface, and shall not change dispatch section order, scope fences, evidence schema, judge verdict contract, or reviewer/fixer contracts; product guarantees shall be preserved (zero runtime dependencies, Node.js 22 standard library only, CommonJS, deterministic CLI anchors, portable paths, Tier-1 line budgets).
- AC289: When `templates/` and `references/split_judge_protocol.md` are present, the system shall pass `node scripts/verify_skills.cjs verify` and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`, each with exit code 0.
- AC290: The system shall pass exhaustive verification after the refactor: the full `npm test` suite green (against a recorded pre-refactor baseline run), the targeted prompt suites green, the golden before/after diff empty, and `validate_spec.cjs --mode=authoring` passing for this specification.
- AC291: The implementation report shall state the measured net line delta for `skills/sdw-run` (scripts, templates, and references counted separately) from `git diff --stat` and line counts; no net-decrease threshold applies.
- AC292: The dispatch-prompt contract documentation in `orchestrator_protocol.md` shall name the `templates/` location, the loader and its fail-closed behavior, and the split-judge stub link, so executing agents can locate every prompt text without reading builder source.
- AC293: The sdw-run system shall producers: `renderTaskPrompt` in `skills/sdw-run/scripts/implementation_runner.cjs`, `buildJudgePrompt` and `buildSupplementaryJudgePrompt` in `skills/sdw-run/scripts/score_evaluator.cjs`, and `buildReviewerPrompt` and `buildFixerPrompt` in `skills/sdw-run/scripts/review_evaluator.cjs` produce rendered prompt text; the new loader module in `skills/sdw-run/scripts/` produces template fragment text from `skills/sdw-run/templates/*.md`; `worker_environment.cjs` continues to export the shared worker-environment block consumed by all four builders.
- AC294: The sdw-run system shall known consumers (retro hint): skills/sdw-run/scripts/sdw_run.cjs dispatch envelopes (task next, score submit, review submit).
- AC295: The sdw-run system shall ordering keys: rendered prompt section order is contractual (see `orchestrator_protocol.md` dispatch prompt contract) and is preserved by construction; no timestamp, mtime, or sequence-based selection is added or altered, because template loading is by fixed fragment name only.
- AC296: The sdw-run system shall legacy data: prompt artifacts already rendered under `.sdw/state/` are plain files and remain valid; post-refactor renders are byte-identical, so no migration applies. A partially updated installed skill copy missing `templates/` fails closed at render time naming the missing file (AC4) instead of emitting an empty or partial prompt.
- AC297: The sdw-run system shall invariants touched (retro hint): Rendered dispatch prompts remain byte-identical for identical inputs across checkout roots after path normalization.
- AC298: The sdw-run system shall known consumers (retro hint): tests/sdw_run_prompt_templates.test.cjs hash pins.
- AC299: When prompt hash pins are computed in tests, the system shall normalize checkout-absolute paths, including the rendered finish-command script path, before hashing.
- AC300: When the same fixture renders from two different checkout roots, the system shall produce identical normalized hashes for implementation, judge, reviewer, and fixer prompts.
- AC301: The system shall audit existing prompt hash and golden pins for absolute-path embedding and shall normalize every pin found to the same convention.
- AC302: The sdw-run system shall producers: `renderTaskPrompt` in `skills/sdw-run/scripts/implementation_runner.cjs` produces the finish-command absolute script path; `tests/sdw_run_prompt_templates.test.cjs` produces the pinned hashes.
- AC303: The sdw-run system shall consumers: CI and local `npm test` on any checkout root consume the pins; the golden harness evidence for spec 00127 consumed the pre-normalization local pin.
- AC304: The sdw-run system shall ordering keys: `n/a because` hashing follows fixed fixture construction order and no selection logic reads timestamps, mtimes, or sequence fields.
- AC305: The sdw-run system shall multi-attempt and failure-after-success sequences: re-renders are deterministic after normalization; repeated test runs are idempotent, and failure-after-success is `n/a because` no completion state is recorded by hashing.
- AC306: The sdw-run system shall known consumers (retro hint): implementation_runner.cjs finish command path.
- AC307: When the test suite starts under a Node version outside `>=22.20.0 <23`, the system shall fail before any test executes with one error naming the required range and the `nvm use` fix.
- AC308: When an `sdw-run` verification gate starts under a Node version outside `>=22.20.0 <23`, the gate shall apply the same shared check and fail before gate work begins.
- AC309: While running under Node 22.x, the system shall behave exactly as today for the test suite and the gates, with no new failures.
- AC310: When the version check is tested, the regression test shall reject a wrong-major version with the actionable message and shall accept a 22.x version without depending on the runner host Node.
- AC311: The sdw-run system shall producers: `package.json` engines and `.nvmrc` declare the pin; the shared check reads the declared range rather than a second hard-coded copy where feasible.
- AC312: The sdw-run system shall consumers: `npm test`, direct `node --test tests/*.test.cjs`, and every `sdw-run` verification gate entry point.
- AC313: The sdw-run system shall ordering keys: the check runs before any test file loads or gate step executes; no timestamps or sequence fields are involved.
- AC314: The sdw-run system shall legacy data: n/a because the check reads only the running `process.version` and the declared pin; no persisted state is touched.
- AC315: The sdw-run system shall multi-attempt and failure-after-success sequences: repeated runs under a wrong Node fail identically every time; a correct-Node run after a failed run is unaffected because the check is stateless.
- AC316: When a run starts without `--turbo`, the system shall execute the full eight steps including DAG decomposition, judge scoring, and local code review.
- AC317: When a run starts with `--turbo` and passes eligibility, the system shall record Steps 3, 5, and 7 as skipped with a turbo reason and shall dispatch exactly one implementation task for the whole specification.
- AC318: If a turbo specification has more than 15 acceptance criteria or more than 6 resolved target files, then the system shall refuse turbo before dispatch naming the counts and the remedy of a full run or a split specification.
- AC319: While a turbo Step 2 runs without `--interactive`, the system shall auto-resolve decision gaps with recommended defaults recorded in the blueprint artifact instead of pausing for grilling.
- AC320: When turbo task evidence is submitted, the system shall reject evidence that lacks a resolvable pointer for any acceptance criterion, naming the missing criteria before any checkpoint commit.
- AC321: When turbo worker evidence is accepted, the system shall apply the same checkpoint commit, security gate, and verification gates as the full path applies.
- AC322: The system shall never skip Step 8 or its PR fix and converge loop in turbo mode, and `--skip-pr` shall remain a separate orthogonal flag.
- AC323: While the ship-pr run-state gate evaluates a turbo run with a recorded Step 5 skip, the gate shall pass the score check as turbo-satisfied, while a full run with a missing score shall still fail that check.
- AC324: When a run is resumed, the system shall inherit the mode recorded at creation, and a mismatched `--turbo` flag on resume shall be refused with a clear error.
- AC325: If a score submit or review submit targets a turbo run, then the system shall refuse it with a clear error naming the steps turbo skips.
- AC326: When `--dry-run` is combined with `--turbo`, the printed plan shall list Steps 3, 5, and 7 as skipped, Step 8 as retained, and the preliminary size-guardrail verdict.
- AC327: While a turbo run proceeds without an explicit `--worktrees` flag, the system shall not create per-task worktrees for the single synthetic task.
- AC328: The pull request body and delivery report of a turbo run shall state that judge scoring and local code review were skipped and that review is delegated to CI.
- AC329: When `turboBatch` is `auto`, the system shall delegate an item in turbo mode only when spec AC count is at most 15 and named target files are at most 6, and an item exceeding either limit after Step 2 shall fall back to the full path at Step 3.
- AC330: When `turboBatch` is `on` or the batch `--turbo` switch is passed, the system shall run every batch item in forced turbo mode with guardrail counts recorded as bypassed warnings.
- AC331: When `turboBatch` is `off` or absent, the system shall run every batch item on the full path unless the batch `--turbo` switch overrides the config.
- AC332: When batch CLI and config disagree, the system shall apply the CLI switch over `turboBatch` and record the decision basis per item in the batch manifest.
- AC333: The README diagram, feature list, glossary, website copy, and regenerated site island shall describe both paths with the full eight-step path as the default.
- AC334: The sdw-run system shall consumers: `sdw-batch` queue loop consumes the per-item mode decision and forwards the recorded mode to each delegated run; Step 4 dispatch consumes the single turbo task through the same task next/finish and checkpoint contract; `sdw-ship-pr` run-state gate consumes the recorded Step 5 skip; resume consumes the recorded mode; reviewers and CI consume.
- AC335: The sdw-run system shall ordering keys: step numbers are never renumbered; single-run mode is decided once at creation before Step 2 ends and resume inherits it; batch precedence is CLI switch over snapshotted config over absent-key `off`, evaluated per item at delegation; the guardrail evaluates after Step 2 target resolution and before dispatch; the evidence gate.
- AC336: The sdw-run system shall legacy data: run states written before this change carry no mode field and read as full; consumer configs without `turboBatch` read as `off` and batch manifests written before this change carry no mode decision and resume as full; their missing-score ship failures behave exactly as today.
- AC337: The sdw-run system shall multi-attempt and failure-after-success sequences: batch resume uses the manifest snapshot (config edits mid-batch do not flip started or pending items); an `auto` batch item that exceeds limits after Step 2 falls back to full at Step 3 inside the same run; rejected turbo evidence leaves the task dispatched for correction and resubmission;.
- AC338: When a changed test file contains `require(` only inside string literals (including escaped-quote forms such as `require(\'fs\')`), the system shall select that test file with `mode: "affected"`, `fallbackReason: null`, and the file present in `selected`.
- AC339: When a fixture contains a genuine dynamic specifier in code (`require(variable)` or dynamic `import(variable)`), the system shall widen to the full suite with `fallbackReason: "shared-delta"`.
- AC340: While the existing affected-selection fixtures (direct, transitive, shared-delta, empty-selection, selection-too-broad, selector-error) are exercised, the system shall keep their recorded `fallbackReason` values.
- AC341: When the targeted 00152/00153 test files and the full `npm test` suite run on Node 22, the system shall report no test failures.
- AC342: The sdw-run system shall producers: `hasDynamicSpecifier` in `skills/sdw-run/scripts/test_selection.cjs` is the single producer of the dynamic-specifier signal; `stripStringsAndComments` is a private helper with no other caller.
- AC343: The sdw-run system shall consumers: `selectAffectedTests` is the only in-module consumer, and `runVerificationGates` (`skills/sdw-run/scripts/sdw_run.cjs`), `sdw-ship-pr` review-fix verification, and `sandbox.cjs` promote gates consume its `{ selected, total, mode, fallbackReason }` result. The result shape and reason values do not change.
- AC344: The sdw-run system shall ordering keys: none. Selection is a pure function of the changed-path set, file contents, and config; the changed list is deduplicated and sorted, so no timestamp, mtime, or sequence ordering applies.
- AC345: The sdw-run system shall legacy data: no on-disk format changes. Run-state manifests written before the fix with `fallbackReason: "shared-delta"` remain readable and are not rewritten.
- AC346: The sdw-run system shall multi-attempt and failure-after-success sequences: the Step 4 fix-attempt loop re-runs selection after each fix; a file that gains a genuine dynamic specifier during an attempt still widens to full on that attempt. Unreadable files keep today's behavior (`hasDynamicSpecifier` returns false without throwing), which this spec does not change.
- AC347: The sdw-run system shall escaped quotes and comments: `require(\'fs\')` inside a single-quoted string, `require(\"fs\")` inside a double-quoted string, `// require(x)`, and `/* import(x) */` are all non-dynamic. Unterminated strings or comments fail closed: leave the remaining content unstripped so the selector may widen to full rather than narrowing incorrectly.
- AC348: The sdw-run system shall template literals: literal text is stripped, but `${... }` expressions remain code; if an implementation cannot separate them safely, it keeps the template content unstripped so the selector widens (fail-closed) instead of hiding a real dynamic specifier.
- AC349: When a review-fix commit is submitted, the system shall reject evidence that is not bound to the current run and round, execute the configured verification itself before committing, and refuse to commit when it fails, naming the failing tests.
- AC350: When the fix delta touches `skills/`, templates, or island inputs, the system shall run the full test suite for review-fix verification instead of an affected selection (shared-delta widening applies).
- AC351: The `sdw-rules doctor` command shall report one violation naming the skill file and line when any `skills/*/SKILL.md` contains a root harness document token (`AGENTS.md`, `README.md`, `GLOSSARY.md`, or `FEATURES.md`).
- AC352: The fixer prompt shall state that product skills carry no root harness document tokens, that SKILL.md changes regenerate the docs island in the same commit, and that evidence includes the purity and site test results when skill or docs text changes.
- AC353: When a clean fix delta is submitted, the system shall commit through fix-finish with the existing commit message format and advance the review round only after a commit that contains the listed modified files.
- AC354: The sdw-run system shall producers: `cmdReviewFixFinish` (`sdw_run.cjs`) produces the fix commit and the round transition; `cmdDoctor` (`sdw_rules.cjs`) produces the purity violations; `buildFixerPrompt` (`review_evaluator.cjs`) produces the fixer brief text.
- AC355: The sdw-run system shall consumers: fixers consume the brief and the doctor output; reviewers consume the advanced round state; the Step 8 pre-PR full-suite gate consumes the resulting commit as its unchanged backstop.
- AC356: The sdw-run system shall ordering keys: evidence binding compares `state.runId` and `codeReviewState.round` (monotonic, incremented only after a successful commit); `commitSha` returned by `stageAndCommitOnly` identifies the recorded commit; file membership is checked against that commit, not the working tree.
- AC357: The sdw-run system shall legacy data: evidence files written before this change lack `runId` and `iteration`; the binding gate refuses them and they must be regenerated for the current round. Run states without `codeReviewState.round` read as round 1 through the existing `|| 1` fallback.
- AC358: The sdw-run system shall multi-attempt and failure-after-success: a failed verification leaves Step 7 in `awaiting_review_fix`, so the same round is retryable; a successful commit followed by a later round failure never rolls back the recorded commit; a refused commit leaves the working tree intact (no reset, no clean).
- AC359: The sdw-run system shall mismatched evidence file from another run (00152 Step 7 round 2): evidence lists `tests/sdw_site.test.cjs` from spec 00114 while the real fixer files stay dirty and the listed file is unchanged. Expected: fix-finish refuses with a binding or membership error, prints no "Recorded fix commit", and the round stays at 2 (the incident.
- AC360: The sdw-run system shall fixer evidence claims green but the tree is red (stale or fabricated): the gate executes the suite itself and refuses, naming the failing test (for a SKILL.md purity regression, `Product skills do not reference repository-root harness documents`).
- AC361: The sdw-run system shall doctor purity scan in a consumer workspace where `skills/` does not resolve: doctor keeps the existing unavailable-root behavior and does not crash.
- AC362: The sdw-run system shall island regeneration produces diffs beyond the intended SKILL.md change: the site tests fail in the gate and the fixer regenerates in the same commit.
- AC363: The sdw-run system shall a fix delta touching only an unrelated file: affected selection runs the subset, not the full suite (no shared-delta widening).
- AC364: While the `dag` object is absent from config, the system shall decompose exactly as today with a 5-unit cap, at most 5 acceptance criteria and 3 production files per complex unit.
- AC365: When `dag.maxUnits` is configured above 5, the system shall decompose a specification needing that many units instead of refusing, with any remaining refusal naming the configured cap.
- AC366: When `dag.maxAcsPerUnit` or `dag.maxFilesPerUnit` is configured, the system shall chunk complex execution units by the configured sizes.
- AC367: The sdw-run system shall invalid values: non-integer, zero, negative, string, and null values fail `sdw-config check` naming the key before any run starts; the planner does not throw when `dag` is missing and falls back to the defaults.
- AC368: The system shall snapshot the resolved `dag` thresholds into run state at creation, reuse that snapshot on resume, and read the defaults for legacy run states and configs without the `dag` object.
- AC369: While a run executes in turbo mode, the system shall skip Step 3 and never consult the `dag` thresholds.
- AC370: The system shall name the `dag` keys, their defaults, and the snapshot semantics in every document that describes the five-unit cap.
- AC371: The sdw-run system shall producers: `sdw_run.cjs` run creation resolves config through `sdw-config` and snapshots the thresholds; `dag_planner.cjs` consumes only the resolved options.
- AC372: The sdw-run system shall consumers: Step 3 decomposition, `--dry-run` plan output, and split-proposal generation.
- AC373: The sdw-run system shall ordering keys: the thresholds lock at run creation like `state.mode`; batch runs snapshot per item run because each delegated run resolves at its own creation.
- AC374: The sdw-run system shall legacy data: run states and consumer configs without `dag` read 5 / 5 / 3; over-cap refusal behavior at the defaults is unchanged.
- AC375: The sdw-run system shall multi-attempt and failure-after-success sequences: a resume after a mid-run config edit keeps the creation snapshot; a refused Step 3 run state persists the split proposal, and re-running after raising the cap creates a new run with the new snapshot.
- AC376: The sdw-run system shall absent-key defaults masking: a `dag` object with only `maxUnits` set still resolves `maxAcsPerUnit` to 5 and `maxFilesPerUnit` to 3; nested values merge per key, so a partial object never erases sibling defaults.
- AC377: The sdw-run system shall degenerate inputs: an AC count or production-file count of zero still yields at least 3 complex units through the existing `max(3,...)` floor, and configured thresholds never produce fewer than 3.
- AC378: The sdw-run system shall `dag.maxAcsPerUnit: 2.5`: expect check failure naming `dag.maxAcsPerUnit` because only integers are accepted.
- AC379: The sdw-run system shall a spec needing 6 units with the cap raised to 8 after run creation: expect the resumed run to still refuse at the snapshotted cap 5, while a new run decomposes.
- AC380: The system shall provide a single role brief catalog in `skills/sdw-run/references/role_briefs.md` keyed by role id, covering planner, test author, implementer, judge, reviewer, review fixer, ship, retro, refiner, and split judge.
- AC381: When a dispatch prompt is rendered, the system shall place that role's brief at the top of the prompt, before the environment and scope sections.
- AC382: The system shall render each brief's dispatch identity with the resolved provider, model, effective effort, and harness, and shall state the deviation when the effective effort differs from the requested effort.
- AC383: If a role, model, effort, provider, or harness cannot be resolved, then the system shall render a named `unresolved` marker and continue the dispatch instead of failing the run.
- AC384: The system shall keep the role brief catalog free of vendor names, model names, harness-specific tool or command names, and capability assumptions, except the rendered identity block.
- AC385: The system shall not restate or override acceptance criteria, scope fence, or evidence contract text inside a role brief.
- AC386: The sdw-run system shall producers: the role catalog produces brief text; the dispatch resolver produces provider/model/effort/harness; both feed the new renderer. No other skill produces these fields today.
- AC387: The sdw-run system shall consumers: every prompt builder in `sdw-run` (task, judge, review, fix, ship, retro, refine, split judge) consumes the renderer output; `sdw_rules doctor` consumes the catalog for purity scanning.
- AC388: The sdw-run system shall ordering keys: the brief precedes environment and scope sections by construction; the identity block follows the brief and precedes the task header. No timestamps or mtimes are involved.
- AC389: The sdw-run system shall legacy data: prompts already written under `.sdw/state/` are immutable artifacts and are not rewritten; only new renders carry briefs. A role absent from the catalog renders the unresolved marker.
- AC390: The sdw-run system shall multi-attempt and failure-after-success sequences: re-review rounds and re-judge rounds re-render the brief with the current identity, so an effort change between rounds appears in the next prompt without mutating prior artifacts.
- AC391: The sdw-run system shall catalog missing a dispatched role: expect the `unresolved role brief` marker and a successful dispatch, not a crash.
- AC392: The sdw-run system shall harness without the requested variant (for example `xhigh` requested, `high` available): expect the identity block to state the effective effort and the deviation.
- AC393: The sdw-run system shall brief duplicating acceptance criteria: expect the no-duplication test to fail.
- AC394: The sdw-run task and fixer prompts shall state the write-fence rule (read any project file, write only files in the task write set) with role segregation preserved, and shall contain no language presenting the fence as a read or territory restriction.
- AC395: When Step 3 DAG generation finishes for a specification whose Exact files include a sync-owed template or config path, the system shall assign that path to at least one task write set, record it waived with a reason, or refuse Step 3 or record a blocking advisory surfaced at task dispatch.
- AC396: When an implementation task finishes, the system shall reject a filesChanged entry outside the task write set and shall flag each Exact-files path inside the write set that the evidence neither changed nor waived.
- AC397: When a fixture specification mirroring 00162 is planned, the system shall produce DAG tasks whose write sets cover `.sdw/config.json` and shall keep the complete-coverage happy path passing.
- AC398: The sdw-run system shall keep existing DAG and task-finish test expectations unchanged and pass the full npm test suite on Node 22.
- AC399: The sdw-run system shall producers: `dagPlanner.generateDagPlan` produces each task write set (`targetFiles`); `sdw_run.cjs` Step 3 produces the coverage record in run state and the Step 3 artifact; `cmdTaskFinish` produces the write-set verdict; `buildFixerPrompt` renders the fixer fence.
- AC400: The sdw-run system shall consumers: `implementation_runner.cjs` consumes write sets to build task prompts; `review_evaluator.validateFixScope` consumes the fixer envelope; `artifact_writer.writeStep3Artifact` renders the coverage table; `sdw-batch` consumes only the specification registry status; sandbox and ship gates consume task evidence and commits.
- AC401: The sdw-run system shall ordering keys: coverage compares normalized project-relative paths (forward slashes, no leading `./`, case-sensitive) deduplicated in specification order; tasks order by `level` then id; advisory and waiver rows sort in specification order so the artifact is byte-stable across re-runs.
- AC402: The sdw-run system shall legacy data: run states written before this change carry `dagTasks` without coverage metadata; resuming an already-completed Step 3 does not re-run coverage and trusts the recorded tasks, with `targetFiles` read as the write set. A specification with no `Exact files and symbols` line records `n/a: no Exact files declared` instead of failing..
- AC403: The sdw-run system shall multi-attempt and failure-after-success: a rejected task finish leaves the task dispatched, so a corrected retry is a new attempt against the same write set; a waiver recorded once in the Step 3 artifact applies to every later attempt and is never widened by a worker; a coverage failure is a failed Step.
- AC404: The sdw-run system shall sandbox: sandbox-mode prompts keep the clone-root write fence. The write-set rule nests inside it (clone root is the outer write boundary, the task write set the inner one), and sandbox evidence paths resolve relative to the clone root as today.
- AC405: The sdw-run system shall parallel waves (issue #234): wave disjointness keys on write sets only. Two tasks that read the same file but write disjoint sets stay parallelizable, and a shared read never creates a dependency edge.
- AC406: The sdw-run system shall role segregation: test-author tasks write tests only; implementation tasks write production only and test files are rejected; fixer tasks write finding files plus regression tests exactly as `validateFixScope` does today.
- AC407: The sdw-run system shall read access: reads are not technically restricted. The prompt is the only read guidance, and the Exact files are passed first as primary context.
- AC408: When a specification is recorded completed in, the sdw-run command shall refuse before blueprint generation with an error naming --second-pass and --force as remedies.
- AC409: If the run detects prior delivery for the same slug or frontmatter id and source while still records the specification pending, then the sdw-run command shall exit with a structured already-implemented outcome naming the delivering specification and run instead of starting implementation.
- AC410: Where --force or --second-pass is passed on a specification recorded completed, the sdw-run command shall proceed under that flag's existing contract (forced reason recorded in run state for --force), and shall keep archived specifications' current refusal and override behavior.
- AC411: When a batch-delegated run exits with the already-implemented outcome, the sdw-batch command shall mark the queue item already_implemented with a skip reason naming the delivering specification and continue with the next item in the same invocation without pausing or halting, while registry-completed items stay skipped and genuine failures keep their pause/halt behavior.
- AC412: While a constitution delivered-feature hint matches a pending specification at Step 2, the sdw-run command shall record an advisory naming each signal in console output, the Step 2 artifact, and run state.
- AC413: While no already-satisfied signal fires at Step 2, the sdw-run command shall emit no advisory and keep dispatch prompts byte-identical to the hint-free shape.
- AC414: The sdw-run system shall advisory false positive (constitution hint matches keywords but work is genuinely undone): expect the run to proceed normally with the advisory recorded; no pause, no exit-code change.
- AC415: The sdw-run and sdw-batch registry, outcome, continuation, and skip regression tests and the full npm test suite shall pass on Node 22.
- AC416: The sdw-run system shall producers: Step 6 delivery sync writes registry `completed` plus header `implemented` (`sdw_run.cjs` 2926-2960); batch `sync` reconciles the registry from run states. Consumers: this gate (single run), batch `implementedStatuses` and delegation mapping, and the `--second-pass` qualification.
- AC417: The sdw-run system shall ordering keys: registry status and the prior-delivery scan are read at run startup before branch/run creation; the per-item batch re-check remains the cheaper first line inside a queue, and run-level detection is the backstop for registry drift and specs completed externally mid-batch. A spec completed mid-batch by an earlier item is skipped.
- AC418: The sdw-run system shall legacy data: run states and registry rows written before this change carry no forced/advisory/outcome fields; they read as absent and resume normally. Specs completed before registry sync existed may show `pending` with a prior delivery commit; interactive runs refuse with remedies on that detection, batch runs skip-and-continue.
- AC419: The sdw-run system shall multi-attempt and failure-after-success: an interactive refusal creates no run state and no branch side effects beyond today's archived-refusal shape; a batch already-implemented outcome advances the queue exactly once (re-resume reconciles the recorded item without re-delegation); a `--force` rerun that fails midway leaves the registry `completed` entry intact (Step 6 of the rerun.
- AC420: The sdw-run system shall sandbox mode: the startup check runs against the sandbox clone config/index after clone creation, following the existing archived-check position; advisory signals read the clone's run history only.
- AC421: The sdw-run system shall registry `completed`, no flags, interactive: expect refusal naming `--second-pass` and `--force`, no blueprint artifact, no new run state.
- AC422: The sdw-run system shall registry `pending` with prior delivery, batch-delegated: expect the run's already-implemented outcome, batch item marked `already_implemented` by the delivering spec, next item delegated in the same invocation, queue neither paused nor halted.
- AC423: The sdw-run system shall registry `completed` with `--second-pass` but no prior delivery commit and registry drift: expect today's existing `--second-pass` refusal (unchanged).
- AC424: The sdw-run system shall batch item recorded `completed` with an open (paused/in-progress) run: expect existing delegation/reconciliation, never the new hard block or skip outcome.
- AC425: When `enableParallelDAG` is absent or `false`, the system shall dispatch exactly one task at a time with `execMode: sequential`, byte-identical to today.
- AC426: When `parallelDagMinAcs` holds a non-integer or negative value, the `sdw-config check` command shall fail naming the key; when the key is absent, the resolved threshold shall be 6.
- AC427: When `enableParallelDAG` is `true` and a wave holds tasks with pairwise disjoint files, the `task next` command shall emit one envelope per task in the wave, each bound to its own worktree.
- AC428: The system shall never co-dispatch tasks whose `targetFiles` overlap, whose dependencies relate them, or that form a test/impl pair.
- AC429: When `task finish` runs for a wave task, the system shall accept any active wave task, reject non-active ids, and serialize cherry-pick integration plus checkpoint tagging in deterministic order; a conflict shall halt preserving the worktree.
- AC430: When a turbo run records `enableParallelDAG: true`, the Step 4 dispatcher shall still execute the single synthetic task sequentially.
- AC431: When a run resumes, the system shall preserve the recorded parallel setting and any in-flight wave, and `dag preview --json` shall report resolved `execMode`, waves, and per-task `parallelizable` flags.
- AC432: When a run executes under `--sandbox` with `enableParallelDAG: true`, the Step 4 dispatcher shall dispatch sequentially (`execMode: sequential`, reason `sandbox`) exactly as when the key is `false`.
- AC433: When `enableParallelDAG` is `true` and no scope forbids worktrees, the run shall record worktrees effective with source `parallel-dag` and dispatch each parallel task inside its own worktree; parallel dispatch shall never occur in the primary tree.
- AC434: When `enableParallelDAG` is `true` but worktrees are not effective (explicit `--no-worktrees`, sandbox, turbo, non-git workspace) or worktree creation fails, the system shall fall back to sequential dispatch and name the fallback reason on the run/dry-run console, `dag preview` text and `--json`, the Step 3 artifact, `status`, and the next dispatch output.
- AC435: When `enableParallelDAG` is `true` and the spec has fewer ACs than resolved `parallelDagMinAcs` (default 6), the planner shall skip parallel calculation, record `execMode: sequential` with reason `small-work`, mark every task `parallelizable: false`, and announce the fallback on the AC10 surfaces; at the threshold it shall evaluate normally, and a changed `parallelDagMinAcs` shall move the boundary without code change.
- AC436: The sdw-run system shall producers: `generateDagPlan` (`dag_planner.cjs`) is the only producer of `execMode`, per-task `parallelizable`, and wave `levels`; `dispatchNextTask` (`sdw_run.cjs`) is the only producer of the active-task set, dispatch envelopes, and the sequence counter; `task finish` is the only producer of the integrated commit, the checkpoint commit, and the `sdw-checkpoint-{runId}-{taskId}` tag; `applySandboxIsolation` produces the sandbox worktree-off.
- AC437: The sdw-run system shall ordering keys: wave membership orders by ascending planner `level`; tasks inside a wave integrate in the planner's deterministic task order (the order recorded in `levels`), one cherry-pick at a time; the dispatch `sequence` counter increments per dispatch event, and the checkpoint tag is keyed by `{runId}` and `{taskId}`. Ties cannot occur because.
- AC438: The sdw-run system shall legacy data: run states written before this change carry a single string `dispatch.activeTaskId` and no parallel snapshot; on read they migrate to a one-element active set, and they read as `enableParallelDAG: false` (sequential) with the resolved config threshold, so resuming an old run never turns on parallel dispatch. Config files without the.
- AC439: The sdw-run system shall multi-attempt and failure-after-success sequences: an abandoned task returns to `pending` and may be re-dispatched while the rest of its wave stays active; a rejected finish (bad evidence, wrong id, or a dirty tree) leaves the task active for a retry; when an integration succeeds for one task and a later cherry-pick conflicts,.
- AC440: The sdw-run system shall exactly one specification runs per invocation; multi-spec input is rejected and routed to `sdw-batch`.
- AC441: The sdw-run system shall every run persists state and artifact evidence at each transition; resume re-enters the recorded step without repeating completed work.
- AC442: The sdw-run system shall task finish validates evidence schema, changed files, checkpoint branch, and acceptance-criteria ownership before accepting work.
- AC443: The sdw-run system shall turbo mode is explicit only, skips Steps 3/5/7, and enforces configured AC/target-file guardrails.
- AC444: The sdw-run system shall the cap is hardcoded in `skills/sdw-run/scripts/dag_planner.cjs`: a complex spec decomposes into `max(3, ceil(ACs/5), ceil(prodFiles/3))` execution units, and needing more than 5 refuses the run with `split-required`. Two live examples halted a batch on 2026-12-15: spec 00145 (13 ACs, 23 blueprint files) needs 8 units, and spec 00151 (9 ACs, ~16 production files).
- AC445: The sdw-run system shall in scope: threshold plumbing in `dag_planner.cjs` (options from loaded config, no per-skill literals); the config surface (`DEFAULT_CONFIG`, `DEFAULT_SCHEMA`, and validation in `sdw_config.cjs`, both `config.schema.json` copies, `config_spec.md`, `.sdw/config.json` template values, the `loadProjectConfig` fallback in `sdw_run.cjs`, and a `sdw-project` scaffolding audit); run-state snapshot fields and resume behavior; validation that fails naming the key; and.
- AC446: The sdw-run system shall one role catalog in `skills/sdw-run/references/`, a renderer that injects it, wiring into every prompt builder, the identity block with deviation and unresolved markers, an agnosticism check over the catalog, and documentation of the contract in `skills/sdw-run/references/orchestrator_protocol.md` plus `FEATURES.md` and the site island.
- AC447: The sdw-run system shall step 2 prints and records an advisory when prior-delivery or constitution delivered-feature signals match the spec, so the maintainer or host can stop or abandon before task dispatch. The advisory does not block by itself.
- AC448: The sdw-run system shall with the feature enabled, `task next` emits one dispatch envelope per co-dispatchable task in a wave; the host spawns one subagent per envelope, each working in its own git worktree, and the orchestrator integrates each accepted task by serialized cherry-pick before the next wave.
- AC449: The sdw-run system shall cross-references in this repository: `skills/sdw-run/scripts/dag_planner.cjs` (complexity-gated DAG planning, spec 00097, including the recorded disjointness pairs), `skills/sdw-run/scripts/sdw_run.cjs` (subagent dispatch, spec 028; AC52 keeps subagent mode in the primary tree), `skills/sdw-run/scripts/implementation_runner.cjs` (command-mode worktree creation, cherry-pick integration, and conflict preservation, specs 00044/00063), and `skills/sdw-run/scripts/state_manager.cjs` (the Step 4 dispatch record). The sibling affected-test-selection work (spec 00152,.
- AC450: The sdw-run system shall persists `.sdw/state/run-<runId>.state.json`, step artifacts under `.sdw/state/run-<runId>/`, sandbox/worktree directories, and task checkpoint commits/tags.
- AC451: The sdw-run system shall run state is file-based and resumable across processes; `.sdw/state` remains portable inside the project root.
- AC452: The sdw-run system shall `dag.maxUnits: "eight"` in config: expect `sdw-config check` to exit non-zero naming `dag.maxUnits`, and no run to start.
- AC453: The sdw-run system shall `dag.maxFilesPerUnit: 0` or `-1`: expect check failure naming `dag.maxFilesPerUnit`.
- AC454: The sdw-run system shall node.js >=22.20.0 <23 with CommonJS `.cjs` modules and standard-library APIs only.
- AC455: The sdw-run system shall zero runtime npm dependencies and portable paths inside the project root.
- AC456: The sdw-run system shall sdw-run: product area documented in the Product Constitution.
- AC457: The sdw-run system shall current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- AC458: The sdw-run system shall binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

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
