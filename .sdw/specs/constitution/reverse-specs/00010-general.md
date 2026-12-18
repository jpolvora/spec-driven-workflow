---
id: "00010"
slug: "00010-general"
title: "general reverse specification"
source: "local"
status: "draft"
specDate: "2026-12-18"
type: "feature"
---
# general reverse specification

`general` collects cross-cutting execution controls that no single `sdw-*` skill token
owns: branching, specification metadata, test discipline, quality evaluation, harness
dispatch, and model configuration.

- Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and
environment-lane repositories, with post-merge synchronization keeping the work branch
current after a pull request merges.
- Specification revisions are versioned files: the numeric prefix and slug stay stable
while a `v-NN` token versions each revision, and the registry points at the latest
version.
- Specification priority is validated frontmatter projected into a registry column, so
`list` ordering answers which specification comes next deterministically.
- During implementation, focused checks for the touched files replace repeated
full-suite runs; the full suite runs at the gates that require it, keeping evidence
honest without burning tokens.
- Checkpoint commits verify the checked-out branch equals the run feature branch
recorded in run state before committing, so accepted task work cannot land on the
wrong branch when a shared checkout switches.
- DAG planning refuses to invent target files: a synthesized slice naming a path that
does not exist in the repository is rejected before dispatch instead of sending a
worker to create a nonsense file.
- Test and implementation work are segregated into separate context-fenced subagents
with non-overlapping scope fences when testing features are enabled, and
`enableTestingFeatures` turns test generation, execution gates, and segregation off
together for lightweight projects.
- Step 5 conformance scoring uses an LLM judge fenced to acceptance criteria plus diff,
with fresh-context subagent judging as the default mode and an external judge command
or host judging selectable; Step 7 review likewise runs as a fresh-context subagent
with a local autonomous fix loop.
- Harness adapters make subagent dispatch agent-agnostic: environment facts drive spawn,
prompt delivery, and report collection across OpenCode, Claude Code, Cursor,
Antigravity, DeepSeek Harness (`dsh`, auto-detected via its `DSH_USER_AGENT_SUFFIX`
`dsh-profile/` marker and dispatched as `dsh headless`), and plain terminal CLIs while
core state stays in portable files. CLI dispatch uses each vendor's verified headless
shape: `opencode run` with `-m` and `--variant` for effort, `claude -p`, Cursor
`agent -p --trust --force`, and Antigravity `agy -p` with `--model` and `--effort`,
every command carrying the shared prompt instruction text with shell-escaped quotes.
- `llmConfig` selects model, provider, and effort per agent role (orchestration,
implementation, judging, review, fixing, shipping, retro, refinement, and test
authoring), with canonical model validation through `sdw-config check` against the
harness catalog and `current` valid for every role as the inheriting default.
- Skill evals give every product skill executable invocation cases: a deterministic
validator checks eval files and case content, and the packaging gate calls that
validator so a missing or malformed eval cannot pass verification.
- DAG planning is complexity-gated: oversized slices carry a split advisory and a
parallelizable flag instead of silently growing into one mega-task.
- Multi-agent parallel features run as sandboxed runs merged back by a coordinator
merge into the integration lane.
- The fixer brief carries the `verification.passed` evidence schema `fix-finish`
requires, and the review-fix fence accepts regression test files even when the
fixer envelope omitted them.
- Constitution area inference keys on area signals, never incidental title keywords.
- Run state reflects a successful direct ship and merge instead of remaining failed.
- Spec and brief quality is the first review lever: invariant-rich specs, an
implementer same-class sweep, adversarial tests, and fixer re-audit target a
review pass in one or two rounds.
- A fault-injection gate proves authored tests can fail for the right reason before
implementation relies on them.
- After a sandboxed run is promoted, the operator is asked whether to remove the
promoted sandbox files.
- The default conformance gate is `scoreMin: 9`.
- The review loop sweeps proactively: fixer prompts carry a same-class sweep brief
and reviewer prompts carry a defect-class hint.
- `autoCleanUpFeatureBranchesAfterMergedPR` deletes merged feature branches after
the post-merge sync, never protected branches.
- `llmConfig` efforts accept `low`, `medium`, `high`, `xhigh`, `max`, and `default`
across schemas, the validator, and dispatch envelopes.
- Ship convergence tolerates older `gh` versions without `pr checks --json` support
through fallback polling.
- Task dispatch prompts carry spec-prefixed task ids (00126), so a rendered
prompt file stays self-describing outside its run context.
- Harness auto-detection resolves canonical ids (`antigravity`, `claude-code`,
`opencode`, `cursor`, `dsh`, `generic`, plus `muse` and `cursor-sdk`) through
aliases, with running-session environment evidence outranking persistent install
markers and registry precedence, and explicit `harness.adapter` configuration
winning over detection (00133, 00187).
- Turbo size guardrails are configurable: `turboGuardrailMaxAcs` (default 15) and
`turboGuardrailMaxTargetFiles` (default 6) in `.sdw/config.json`, resolved through
one shared path by batch `auto` selection and single-run `--turbo`, and validated
by `sdw-config check`, which rejects negative, non-integer, or wrong-typed values
naming the key; absent keys keep the 15/6 behaviour exactly (00170).
- A batch snapshots the resolved guardrail limits into its manifest `policy` at
creation, so mid-batch config edits cannot change an in-flight batch and legacy
manifests resume on 15/6; each item's `modeDecision` and the Step 3 run state
record the applied limits for pass, auto-fallback, refusal, and forced-bypass
outcomes (00171).

Goal: `general` collects cross-cutting execution controls that no single `sdw-*` skill token

Why: The Product Constitution records the current behavior of general.

User-visible change: `general` collects cross-cutting execution controls that no single `sdw-*` skill token

Scope: Current-state behavior recorded in the Product Constitution for general.

Out of scope: Superseded behavior, history, and implementation details not recorded in the Product Constitution.

Human-owned decisions: The Product Constitution for general is the current-state source of truth.

## Implementation Plan

Provenance: experimentally generated from the Product Constitution.

### Design Intent

Establish a self-contained current-state specification for general that a builder can use without the original material.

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

- **work lane**: where feature branches start and where the repository returns after delivery.
- **integration lane**: where the pull request merges.
- When task finish accepts a task, the system shall assert that the checked-out branch equals the run feature branch recorded in run state before creating the checkpoint commit.
- If the checked-out branch differs from the run branch, then the system shall refuse the commit, leave the task dispatched, and exit non-zero naming both branches and the resume remedy.
- The system shall record the observed branch, the expected branch, and the refusal reason in steps[4].tasks[taskId].
- The system shall cover the guard with tests for a matching branch, a mismatched branch, and a detached HEAD.
- **Adapter Contract**: A standard, zero-dependency interface defining `detectHarness()`, `formatSubagentDispatch()`, and `formatConfirmation()`.
- **Environment Detection (`adapter: "auto"`)**: Automatically detects the runtime harness by inspecting environment variables and process markers (e.g. `ANTIGRAVITY_APP`, `CLAUDE_CODE`, `OPENCODE_API_KEY`).
- **Flexible Model and Effort Mapping**: Normalizes model tiers (`inherit`, `flash_lite`, `flash`, `pro`) and effort levels (`low`, `medium`, `high`) across harnesses, allowing specifications and project configuration to dispatch subagents with the lowest necessary effort and token overhead.
- **Configurable Override**: Allows projects to configure `harness.adapter` explicitly in `.sdw/config.json` or override per run via CLI flags (`--harness <name>`).
- Spec 00007 (worker project provisioning) folded into area `sdw-security-checks` — its long title contains "credentials kept worker-local", matching the `security|secret|credential` family.
- Spec 00008 (MVP first functional version) folded into a `packaging` area.

### Acceptance criteria

- The system shall remove the static evidence-count formula `round(verifiedAcs/totalAcs*10)` from Step 5 conformance scoring.
- The system shall assess conformance by delegating scoring to an LLM judge invoked with a fenced context.
- Where the judge is invoked, the system shall include only the specification acceptance criteria and the generated code diff in the judge context and exclude cumulative transcripts.
- The system shall accept optional judge configuration for model name, provider, effort, and API endpoint.
- When any judge configuration value is absent, the system shall default to the current agent model instance.
- The system shall provide a configurable criticity level with permissive, strict, and perfectionist settings.
- The system shall require the judge to emit an integer score from 0 to 10 plus per-AC verdicts with evidence references.
- If the specification contains zero acceptance criteria, then the system shall score 0/10 and fail closed without invoking the judge.
- While the scoreMin threshold gate is configured, the system shall enforce it against the judge score and trigger the re-implementation loop when the score is below threshold.
- If the judge is unavailable or returns a malformed verdict, then the system shall fail closed with score 0/10 and actionable error details.
- The system shall define a `branching` configuration object in `.sdw/config.json` with keys `strategy`, `featurePrefix`, `workBranch`, `integrationBranch`, `updateWorkBranch`, `syncWorkBranchAfterMerge`, and `pushSyncedWorkBranch`.
- The system shall resolve defaults from the `branching.strategy` presets `trunk`, `github`, `develop`, `gitflow`, and `gitlab`, defaulting to `trunk`.
- Where an explicit `branching` key is present, the system shall resolve that key over the preset default.
- The system shall document every `branching` key and preset in `.sdw/config.schema.json` and `skills/sdw-config/references/config_spec.md`.
- The system shall validate every `branching` key in `sdw_config.cjs` and report an error naming the invalid key, its expected type, or the unknown strategy value.
- Where the resolved `workBranch` is a non-empty string, the system shall create the feature branch from that work branch instead of the checked-out branch. When local edits prevent checking out the work branch, the system shall create the branch from the checked-out branch with a warning, because a dirty working tree never blocks activation.
- While `updateWorkBranch` is `true`, the system shall fetch the work branch from `origin` and fast-forward it before creating the feature branch.
- If updating the work branch fails for a reason other than a dirty working tree, then the system shall exit `1` before creating the feature branch and leave the working tree unchanged. A dirty working tree skips the update, warns, and continues from the work branch as it stands, because a dirty tree never blocks activation.
- The system shall name the feature branch `{branching.featurePrefix}{specSlug}`.
- Where `workBranch` is absent, the system shall create the feature branch from the checked-out branch, preserving the trunk behavior.
- The system shall resolve the `sdw-ship-pr` pull request base branch and the `sdw-code-review` review base from `branching.integrationBranch`.
- When the pull request reaches `MERGED` and `branching.syncWorkBranchAfterMerge` is `true`, the system shall switch to the work branch, fast-forward it to the integration branch, and push it when `branching.pushSyncedWorkBranch` is `true`.
- If the post-merge fast-forward is not possible or the working tree is dirty, then the system shall leave every local branch untouched and record `branchingSync.status` as `blocked` with the reason in run state without failing the completed delivery.
- The system shall record the resolved strategy, its source, the effective branch values, and the synchronization outcome in run state.
- When `--dry-run` is passed, the system shall print the resolved branch plan (strategy, start branch, update step, feature branch, pull request target, post-merge actions) without mutating repository state.
- The system shall new version writes `000NN-v01-slug.md`, original untouched.
- The system shall index points to latest, history files remain valid.
- The system shall add a non-negotiable directive to `sdw-rules` prohibiting code implementers from modifying test assertions to force test passes.
- Legacy data: existing config values (`antigravity`, `claude-code`, `opencode`, `cursor`, `dsh`, `generic`, `auto`) remain canonical and keep their current resolved ids and command shapes; no config migration. The one deliberate behavior change is dsh gaining filesystem/`DSH_HOME` markers (spec 00091 tests asserting env-only detection are superseded by this spec), and `cursor` now outranking `opencode` on collisions.
- While a task worker iterates on a change confined to one file, the system shall direct it to run only the focused test for that file instead of the full suite.
- When a task is ready to report, the system shall direct the worker to run the full suite once and record that run in evidence `tests`.
- The system shall keep the instruction `Do not record a test you did not execute` in the dispatch prompt.
- The system shall document the focused-first, full-last rule in the `orchestrator_protocol.md` Step 4 verification section and shall not duplicate it in `AGENTS.md`.
- When task finish accepts a task, the system shall assert that the checked-out branch equals the run feature branch recorded in run state before creating the checkpoint commit.
- If the checked-out branch differs from the run branch, then the system shall refuse the commit, leave the task dispatched, and exit non-zero naming both branches and the resume remedy.
- The system shall record the observed branch, the expected branch, and the refusal reason in steps[4].tasks[taskId].
- The system shall cover the guard with tests for a matching branch, a mismatched branch, and a detached HEAD.
- When the blueprint resolves no target file, the system shall not synthesize a path from the specification slug.
- If a fallback target file does not exist in the repository, then the system shall refuse the plan naming the missing path and the fallback rule that produced it.
- The system shall accept an explicitly declared new file in the specification (a backticked path under a `New files` note) and carry it into the plan as a target file without requiring it to exist yet.
- If a specification names no path and declares no new file, then the system shall refuse the plan naming the specification and the declaration the author must add.
- The system shall report the resolved target files, any declared new file, and the refusal reason in `dag preview --json` output without writing run state.
- The system shall cover a specification with real backticked paths, one with an explicit new-file declaration, and one with neither, with tests.
- The sdw-spec validator shall accept an optional `priority` frontmatter key whose value is `high`, `medium`, or `low`.
- Where `priority` is absent from a specification frontmatter, the system shall treat that specification as priority `medium`.
- If `priority` carries an unknown value, then the system shall reject validation with a message that names `high`, `medium`, and `low`.
- When `sync` reconciles the registry, the system shall write a Priority value for every specification row.
- The system shall project the frontmatter priority through `registerSpec` into the new registry Priority column.
- Where priority ordering is requested, the system shall order non-archived rows `high` first, then `medium`, then `low`.
- When two non-archived specifications share a priority, the system shall order them by numeric prefix ascending.
- Where priority ordering is requested, the system shall print a rank that states each row's implement position.
- Where priority ordering is not requested, the system shall keep the existing `list` columns and order unchanged.
- When priority ordering is applied, the system shall place archived specifications after every non-archived row regardless of priority.
- The system shall replace the GLOSSARY statement that SDW has no priority model with the definition of the validated priority field.
- The system shall keep the GLOSSARY Backlog and Registry status rows truthful about priority.
- The system shall validate specifications 00059, 00063, 00069, and 00070 with their existing `priority: high` frontmatter unchanged.
- When `sync` runs, the system shall record priority `high` for specifications 00059, 00063, 00069, and 00070 without manual file edits.
- The system shall document that an explicit maintainer implementation order overrides the computed priority order.
- The system shall provide a configurable setting `codeReview.mode` in `.sdw/config.json` supporting values `"subagent"`, `"cli"`, and `"command"`, defaulting to `"subagent"`.
- When `implementation.segregateTests` is enabled, the DAG planner (Step 3) shall decompose each testable requirement unit into a sequential pair: a test authoring task and an implementation task.
- The system shall assign test authoring tasks a scope fence containing only test files matching configured test file patterns.
- The system shall assign implementation tasks a scope fence containing only production code files and explicitly excluding all test files.
- When generating dispatch prompts for test authoring tasks, the system shall include instructions to write failing tests strictly asserting assigned acceptance criteria without modifying production code.
- When generating dispatch prompts for implementation tasks, the system shall include instructions to satisfy the existing test suite and declare test file modifications strictly prohibited.
- When a test authoring task submits evidence via `task finish`, the orchestrator shall verify that `filesChanged` contains only test files and no production files.
- If a test authoring task attempts to submit evidence containing modified production files, then the system shall reject the submission with an actionable error and exit code 1.
- The system shall record the task role (`test_author` or `implementation`) in run state under `steps["4"].tasks[taskId]`.
- The system shall create an atomic checkpoint commit and tag for completed test authoring tasks before dispatching the corresponding implementation task.
- Where `implementation.segregateTests` is disabled, the system shall preserve single-worker task dispatch with combined scope fences.
- The system shall add automated tests validating paired DAG generation, test task scope fencing, implementation task scope fencing, and rejection of prohibited test modifications at `task finish`.
- While `enableTestingFeatures` is `false`, the DAG planner (Step 3) shall omit test authoring tasks (`role: 'test_author'`) and generate only direct implementation tasks.
- While `enableTestingFeatures` is `false`, the system shall bypass test agent segregation regardless of the `implementation.segregateTests` setting.
- While `enableTestingFeatures` is `false`, the system shall generate implementation task prompts that instruct workers to satisfy assigned acceptance criteria directly and reference `sdw-rules` without referencing existing test suites or test modification prohibitions.
- While `enableTestingFeatures` is `false`, the system shall skip test suite execution during Step 8 and `sdw-ship-pr` pre-PR verification gates.
- While `enableTestingFeatures` is `false`, the system shall record the test verification gate status as skipped in the run state.
- While `enableTestingFeatures` is `false`, the system shall record tests as skipped on the pre-PR verification board (`boardRow('tests', 'skipped', 'enableTestingFeatures is false')`).
- While `enableTestingFeatures` is `false`, the `sdw-ship-pr` skill shall skip test command execution during post-PR review fix convergence loops.
- While `enableTestingFeatures` is `false`, the `sdw-code-review` skill shall omit instructions to re-run test suites from review finding fix prescriptions.
- While `enableTestingFeatures` is `false`, the refinement runner (Step 2) shall omit test plan requirements and test target files from the generated blueprint.
- While `enableTestingFeatures` is `false`, the system shall allow configuration validation to pass without `verification.testCommand` even if `runAllTests` is present.
- Where `enableTestingFeatures` is set to `true`, the system shall execute test author task generation, paired test segregation, and test suite execution gates.
- The system shall register `enableTestingFeatures` as a boolean property in `.sdw/config.schema.json` and validate its type in `sdw-config`.
- The system shall update skill instructions, reference documents, and protocols across `sdw-run`, `sdw-ship-pr`, `sdw-code-review`, `sdw-config`, and `sdw-rules` to document the `enableTestingFeatures` toggle.
- The system shall add automated unit tests verifying DAG generation, gate suppression, pre-PR board skipping, and configuration validation when `enableTestingFeatures` is `false`.
- While `scoring.judgeMode` is `"subagent"` and no external `scoring.judgeCommand` is specified, the system shall emit a structured subagent dispatch envelope for a fresh-context judge agent in Step 5 (Conformance Scoring).
- The system shall configure the judge subagent to execute in an isolated conversation context without inheriting the implementer conversation transcript or prior tool execution turns.
- Where `scoring.judgeModel` or `scoring.judgeEffort` are configured, the system shall apply those values to the judge dispatch envelope; otherwise, the judge subagent shall inherit the orchestrator agent model and effort configuration.
- The system shall generate a comprehensive judge prompt bundle that includes the specification requirements, full diff against base commit, touched file paths, and explicit qualitative evaluation instructions referencing the `sdw-rules` harness.
- The system shall instruct the judge subagent to load and apply `sdw-rules` and its anti-patterns reference to evaluate code quality, implementation soundness, best practices adherence, performance efficiency, redundancy or duplicity, and structural simplicity (YAGNI).
- The system shall provide the resolved active skills directory path for `sdw-rules` in the judge dispatch envelope and prompt to ensure harness availability to the worker.
- The system shall instruct the judge subagent to verify each acceptance criterion independently with concrete file and diff citations.
- The system shall require the judge subagent to return a structured verdict JSON containing per-criterion verification verdicts, overall conformance score, and qualitative findings.
- When the judge subagent writes the verdict JSON and submits it via `score submit`, the system shall validate verdict syntax and schema completeness.
- When the submitted verdict contains all required acceptance criteria verdicts and achieves the minimum conformance score, the system shall advance Step 5 to `completed`.
- While `scoring.judgeMode` is `"command"`, the system shall execute the configured `scoring.judgeCommand` subprocess in place of subagent dispatch.
- While `scoring.judgeMode` is `"host"`, the system shall preserve the legacy behavior of pausing Step 5 for the host orchestrator agent to submit the verdict.
- If the judge subagent fails to produce a valid verdict JSON within the configured timeout, then the system shall record the failure and fail closed with a score of 0.
- The system shall register `scoring.judgeMode` in `.sdw/config.schema.json` and validate its enum values in `sdw-config`.
- The system shall update `skills/sdw-run/references/orchestrator_protocol.md` and `skills/sdw-code-review/SKILL.md` to document the fresh-subagent review and local fix loop protocol.
- The system shall add automated unit tests verifying judge envelope generation, harness skill referencing, subagent prompt synthesis, verdict schema validation, and mode selection fallback.
- The system shall provide a configurable setting `codeReview.maxIterations` in `.sdw/config.json` defining the maximum number of review-and-fix iterations, defaulting to 5.
- While `codeReview.mode` is `"subagent"`, the orchestrator in Step 7 shall dispatch a context-fresh reviewer subagent session without inheriting prior implementation, grilling, or judge conversation transcripts.
- When generating the reviewer subagent brief, the orchestrator shall restrict worker permissions to read-only access with zero file mutations permitted.
- When generating subagent briefs for review and remediation rounds, the orchestrator shall inject repository instructions, active memory traps from sdw-memory, and sdw-rules guardrails.
- The system shall require the reviewer subagent to aggregate duplicate occurrences of the same defect class into a single finding referencing primary file line coordinates and secondary locations.
- The system shall instruct the reviewer subagent to format findings with concrete failing evidence, minimal fix diffs, and severity ratings in a structured review report JSON.
- When the reviewer subagent submits a review report with zero blocking findings, the orchestrator shall mark Step 7 as completed and advance to Step 8.
- When the reviewer subagent submits a review report containing blocking findings and the current iteration is below `codeReview.maxIterations`, the orchestrator shall initiate a local remediation round.
- While initiating a remediation round, the orchestrator shall dispatch a context-fresh fixer subagent session distinct from the reviewer subagent.
- When generating the fixer subagent brief, the orchestrator shall scope write access exclusively to target files identified in the review findings.
- The system shall prohibit the fixer subagent from modifying files outside the target finding scope fence.
- When the fixer subagent completes surgical modifications and verification passes, the orchestrator shall stage and commit the fix changes with a conventional commit subject.
- When a remediation round commit is recorded, the orchestrator shall increment the iteration counter and dispatch a fresh reviewer subagent session to re-evaluate the updated diff.
- If the review-and-fix loop reaches `codeReview.maxIterations` and blocking findings remain unresolved, then the orchestrator shall record `review_failed` in Step 7 state and halt execution.
- Where `codeReview.maxIterations` is specified via CLI flag `--review-max-iterations`, the orchestrator shall override the configuration value for the active run.
- While `codeReview.mode` is `"cli"`, the orchestrator shall execute legacy deterministic review checks using `sdw_code_review.cjs`.
- While `codeReview.mode` is `"command"`, the orchestrator shall execute the custom command defined in `codeReview.command`.
- The system shall register harness configuration properties in.sdw/config.schema.json with sdw-config validation rules.
- The system shall provide automated unit tests verifying Step 7 envelope synthesis, read-only reviewer fencing, defect-class aggregation parsing, fixer write scoping, and iteration limit exhaustion.
- The system shall provide a configurable setting harness.adapter in.sdw/config.json supporting values auto, antigravity, claude-code, opencode, cursor, and generic, defaulting to auto.
- While harness.adapter is set to auto, the system shall detect the active agent harness by evaluating environment variables and process markers.
- When executing in an Antigravity environment, the system shall emit task dispatch envelopes containing invoke_subagent tool parameters including Model and Role.
- When executing in an OpenCode environment, the system shall emit task dispatch commands targeting the opencode CLI with designated model flags.
- When executing in a Claude Code environment, the system shall emit task dispatch instructions formatted for Claude Code subagent execution.
- The system shall support configurable subagent model and effort defaults under harness.subagent in.sdw/config.json.
- Where a specification defines model or effort in frontmatter, the system shall override harness configuration defaults for task dispatches within that specification.
- If an unrecognized harness adapter name is configured, then the system shall fall back to generic CLI dispatch and log an actionable warning.
- When user confirmation is required, the system shall select the confirmation modality corresponding to the active harness adapter.
- The system shall update sdw-run and sdw-rules reference documentation to define the harness adapter interface and multi-harness dispatch protocol.
- The system shall provide automated unit tests verifying harness auto-detection, adapter envelope synthesis, frontmatter override precedence, and fallback handling.
- `config.schema.json` gains `llmConfig` with one key per role above; unknown keys rejected, values are non-empty strings, `"current"` is the default for every key.
- Resolution precedence per role: explicit `llmConfig.<role>` > legacy per-section knob (`scoring.judgeModel`, `codeReview.model`, `harness.subagent.defaultModel`, …) > `"current"`. Document whether legacy knobs are deprecated or remain as overrides.
- The system shall carry the resolved model and effort in every subagent dispatch envelope for `implement`, `test`, `judge`, `reviewer`, and `fixer` across all harness adapters.
- `subagent` / `command` / `host` / `cli` execution modes keep working: when a role runs in `command`/`host` mode the model key is recorded but no harness dispatch changes.
- The system shall fail `sdw-doctor check` on invalid `llmConfig` keys or values and report the effective model, effort, and source per role in `sdw-config check`.
- The system shall publish a migration note mapping scattered legacy knobs to the unified table with recipes for strong implement models and cheap judge and reviewer models.
- Zero breaking change: repos without `llmConfig` behave exactly as today.
- The system shall support an `llmConfig` section with keys `orch`, `implement`, `test`, `judge`, `reviewer`, `fixer`, `ship`, `retro`, and `refine` where absent, null, or `"current"` inherits the harness model and unknown keys fail validation.
- The system shall resolve each role as the explicit `llmConfig` value first, then the legacy per-section knob, then `"current"` while documenting legacy knobs as supported overrides.
- While a role executes in `command` or `host` mode, the system shall record the resolved model key without changing harness dispatch behaviour.
- While `llmConfig` is absent, the system shall preserve existing resolution behaviour for every role.
- While a configured model is unavailable in the active harness, the system shall fall back to `current` and log the role, the requested model, and the fallback source without failing the run.
- The system shall instruct every skill dispatch prompt for `sdw-run`, `sdw-batch`, `ship`, `review`, `fixer`, `retro`, and `refine` to honor the resolved model passed in the envelope or default to `current` in a harness-agnostic way.
- The system shall provide an eval file named evals.json inside every product skill directory under skills/.
- The system shall require each eval file to declare a `skill_name` equal to the skill folder name and a non-empty `evals` array.
- The system shall require each eval case to declare `id`, `prompt`, `expected_output`, and `assertions` with no additional keys.
- The system shall require at least two eval cases per skill.
- The system shall require at least three non-empty assertions per eval case.
- The system shall require unique integer `id` values starting at 1 within each eval file.
- When `node scripts/validate_evals.cjs` executes, the system shall validate every eval file and print the validated file count.
- If an eval file is missing, unreadable, or violates the contract, then the system shall exit non-zero and name the file and the failing field.
- When `node scripts/verify_skills.cjs verify` executes, the system shall run eval validation and fail packaging on any eval violation.
- When `node scripts/validate_evals.cjs --json` executes, the system shall emit structured JSON with `ok`, `files`, `skills`, and `errors`.
- The system shall keep eval prompts and assertions harness-neutral, without hardcoded product versions, model names, or absolute consumer paths.
- The system shall document the eval location, contract, and authoring rules in `skills/sdw-doctor/references/evals.md` and link that document from `skills/sdw-doctor/SKILL.md`.
- The system shall not provide a bulk eval generator that rewrites hand-authored eval cases.
- When the `verifySkills()` function is called, the system shall validate the skill eval files and append every eval violation to the returned errors before returning.
- When `verifySkills()` returns, the system shall report the validated eval file count and skill count in its result.
- When `scripts/validate_evals.cjs` validates an eval case, the system shall require the case prompt to contain at least one entry from that skill's `invocation_names`.
- Where a skill dispatches subagents, the system shall require at least one eval assertion in that skill's eval file to name the resolved dispatch-envelope model or `current`.
- The system shall require every second eval case to carry assertions that its own prompt and expected output can trigger.
- The system shall require eval case ids to be unique integers that start at 1 and run consecutively.
- When `score submit` receives a judge verdict file newer than the current judge dispatch, the system shall accept the verdict even when elapsed wall-clock time exceeds the judge timeout.
- If the judge verdict file is missing or older than the current judge dispatch, then the system shall fail closed and record the timeout reason.
- The system shall document the invocation-name rule, the consecutive-id rule, and the assertable-case rule in `skills/sdw-doctor/references/evals.md`.
- When `sdw-config check` validates an `llmConfig` role whose model is neither `current` nor present in the resolved model catalog, the system shall exit non-zero and name the role, the offending model, and the catalog source.
- The system shall accept `current` as a valid model for every `llmConfig` role without a catalog lookup.
- When `sdw-config check` validates a legacy model-ID key (`scoring.judgeModel` or `codeReview.model`), the system shall apply the same canonical-name check that it applies to `llmConfig` roles.
- Where `--models <path>` is passed to `sdw-config check`, the system shall read the catalog from that file instead of invoking the host command.
- Where `.sdw/config.json` declares `availableModels`, the system shall use that array as the model catalog when `--models` is absent.
- When no catalog is available, the system shall report a skipped catalog check as a warning and shall not change the command's exit code because of that skip.
- The system shall document the catalog sources, the `--models` option, and the `current` default in `skills/sdw-config/SKILL.md`.
- The system shall state in `skills/sdw-rules/SKILL.md` that an llmConfig or model change request validates canonical model names through `sdw-config` before applying, and that `current` is the valid default.
- When `sdw-config init` writes `.sdw/config.json`, the system shall populate every property that declares a `default` in `.sdw/config.schema.json`, recursively.
- When `sdw-config sync` executes, the system shall add every absent defaulted property and shall preserve every existing value.
- When `sdw-config check` finds an absent property that declares a schema default, the system shall report it as a warning and shall not write the file.
- The system shall derive configuration defaults from `.sdw/config.schema.json` at runtime instead of a hand-maintained default table in code.
- The system shall accept `dsh` as a `harness.adapter` value in config schema validation (`sdw-config check` passes with `adapter: "dsh"`), and both schema copies (`.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`) shall list it in the enum.
- When `harness.adapter` is `auto` and the environment carries `DSH_USER_AGENT_SUFFIX` starting with `dsh-profile/`, the system shall detect the active harness as `dsh`.
- When `DSH_USER_AGENT_SUFFIX` is absent or lacks the `dsh-profile/` prefix, the system shall not detect `dsh`, regardless of any `~/.dsh` directory present on disk (no filesystem fallback).
- When dispatch formats a task for the `dsh` adapter, the system shall emit a `cli` envelope whose command starts with `dsh headless ` and carries the shared prompt instruction text (prompt-file instruction when a prompt file exists, otherwise the provided prompt content).
- The `dsh` dispatch envelope shall record the resolved model and effort, and shall not pass the resolved model as a CLI flag token in the command.
- The system shall keep every existing adapter's detection behavior unchanged, including marker precedence for antigravity, claude-code, opencode and cursor, the `generic` fallthrough, and the warn-and-fall-back behavior for unrecognized adapter values.
- The harness confirmation/prompt modality for `dsh` shall resolve to the same default as `generic`.
- When `harness` is absent from `.sdw/config.json`, the system shall keep defaulting `adapter` to `auto` and `sdw-config check` shall pass the scaffolded default configuration.
- The system shall enumerate `dsh`, with its `DSH_USER_AGENT_SUFFIX` detection marker and headless dispatch, in user-facing adapter listings (the `FEATURES.md` harness-adapters description and any config reference table that lists adapter values).
- When dispatch formats an `opencode` or `antigravity` task, the system shall emit `opencode run` with `-m` omitted for `current`/absent model and `--variant` carrying a resolved valid effort, or `agy -p` with `--model` omitted for `current`/absent model and `--effort` carrying a resolved valid effort.
- When dispatch formats a `claude-code` or `cursor` task, the system shall emit a `cli` envelope with `claude -p` or `agent -p --trust --force` respectively, omitting `--model` when the resolved model is `current` or absent.
- When any `cli`-mode adapter dispatch carries a prompt file, the system shall embed the shared prompt instruction text (the `Read <promptFile>...` instruction) in the command instead of the bare prompt-file path, and shall shell-escape embedded double quotes in the prompt argument.
- The system shall deliver requirements for remote work item #106: fix: ship convergence fails on older gh without `pr checks --json` support
- The system shall classify every refined specification as low, standard, or complex complexity.
- When the classifier runs, the system shall consume declared acceptance criteria plus Step 2 blueprint target files.
- If the acceptance count is four or fewer, then the system shall assign low complexity.
- If touchpoints reach three while acceptance count reaches seven, then the system shall assign complex complexity.
- When complexity is standard, the system shall emit exactly two execution units using the foundation-plus-integration split (each unit is one task, or one test-author plus one implementation task when test segregation is enabled).
- When complexity is complex, the system shall emit between three and five execution units.
- When complexity is complex, the system shall slice production target files by blueprint order with at most three per execution unit, assigning any remainder to the last unit.
- The system shall assign every acceptance criterion to exactly one execution unit.
- If decomposition needs more than five execution units, then the system shall refuse the plan with a non-zero exit.
- When the cap refuses a plan, the system shall emit a split proposal naming two focused specifications.
- When decomposition completes, the system shall compute file disjointness across task pairs.
- The system shall record execMode with wave levels with parallelizable flags in the DAG plan.
- While parallelizable tasks exist, the system shall keep one-task-at-a-time dispatch.
- The system shall record complexity with task count with dependencies with execMode in run state.
- The system shall provide a dag preview subcommand printing the plan without side effects.
- When dag preview executes with json flag, the system shall emit task identifiers with dependencies with file lists.
- When a task is dispatched, the system shall limit its prompt to assigned acceptance criteria.
- When task finish receives out-of-scope acceptance evidence, the system shall reject the submission.
- While tasks remain incomplete, the system shall report remaining queue depth in status.
- The system shall document classifier thresholds with cap behavior in skill docs.
- The system shall cover classifier with grouping with cap using tests.
- When sandbox promote receives multiple run ids (repeated --run-id flags or one --run-ids list), the system shall promote each eligible sandbox sequentially in the order given.
- If a promotion is refused, conflicts, or fails post-merge evaluation, then the system shall stop the sequence, leave earlier promotions in place, attempt no later promotion, and exit non-zero.
- The system shall reuse the single-sandbox promotion eligibility checks and post-merge evaluation for every run in a multi-promote, without duplicating promotion logic.
- When multi-promote runs with --dry-run, the system shall print the promotion plan for every given run and merge nothing.
- When a multi-promote finishes or stops, the system shall report each run outcome with its feature branch and promotion status.
- The system shall document the coordinator workflow (parallel sandbox sessions, sandbox list, multi-promote, then ship) in the sdw-run skill documentation.
- The system shall cover multi-promote ordering, stop-on-failure, and dry-run behavior with tests.
- The system shall deliver requirements for remote work item #131: Run state status stays failed after successful direct ship and merge
- The system shall deliver requirements for remote work item #132: Review-fix fence rejects regression test files omitted from fixer envelope
- The system shall deliver requirements for remote work item #133: Fixer brief omits verification.passed evidence schema required by fix-finish
- The system shall deliver requirements for remote work item #134: Constitution area inference misassigns specs by incidental title keywords
- The system shall require an `Invariants & Edge Cases` section (or explicit `n/a` with reason) in imported specs, validated in authoring mode, covering producers, consumers, ordering keys, legacy data, and multi-attempt/failure-after-success sequences where applicable.
- The system shall embed a mandatory invariant-sweep requirement in implementation dispatch briefs, and evidence summaries shall list invariants considered and sibling writers checked.
- The system shall embed adversarial sequence requirements in test-author briefs for stateful specs (multi-attempt, failure-after-completion, read-only input, legacy records), with pinned exact fallback assertions.
- The system shall embed a post-fix producer/consumer re-audit requirement in fixer briefs, with regression tests per finding.
- The retro candidate contract shall carry optional invariant/consumer hints that `sdw-spec import` lifts into the enriched section.
- The system shall describe the new section and brief requirements consistently in `spec_standard.md`, `orchestrator_protocol.md`, and affected `SKILL.md` files, updating `FEATURES.md` when behavior changes.
- The system shall default `scoreMin` to `9` in new and generated configurations, including sdw-config init/seed/sync defaults, schema defaults, and doctor defaults.
- The system shall resolve absent `scoreMin` fallbacks to `9` in sdw-run settings and scoring, the sandbox threshold, and the sdw-ship-pr run-state gate.
- The system shall preserve and enforce an explicitly configured `scoreMin` value (including `8`, `4`, or `7`) as-is, keep validation as integer 0-10, and never overwrite an explicit non-default value on sync; existing consumer configs that set `8` explicitly are not force-migrated.
- The system shall keep `skills/sdw-config/references/config.schema.json` byte-identical to `.sdw/config.schema.json`, and both shall enumerate the full effort set in sync with `sdw_config.cjs` validation and `config_spec.md`.
- The system shall state the `9`/`9/10` default consistently in README, GLOSSARY, FEATURES, WS-SKILLS, skill docs and protocols, docs/llms.txt, and docs/index.html including the regenerated skills-data island, leaving no current-default 8 claims outside historical spec records.
- The system shall pass the full test suite (`npm test` on Node 22), with updated tests asserting the new `scoreMin` default.
- The system shall prompt, on successful promote to `ship-ready`, whether to remove the promoted run's sandbox clone, with default `no`.
- The system shall delete the clone directory and retain sandbox metadata/report on confirmation, equivalent to `sandbox clean --run-id <runId>`.
- The system shall not block on a prompt in non-interactive/unattended contexts, shall keep the files, and shall print the `sandbox clean` follow-up command.
- The system shall never offer removal after a refused, conflicted, or `pending-eval` promotion.
- The system shall pass the full test suite (`npm test` on Node 22), with tests covering prompt-confirm removal, prompt-decline retention, non-interactive skip, and no prompt on failed promote.
- The system shall generate a dedicated constitution page from `.sdw/ and `.sdw/ sources during `node scripts/build-site.cjs`, with no hand-maintained copy of constitution content in `docs/`.
- The main page shall link to the constitution page, and the constitution page shall link back to the main page, using relative URLs.
- Site tests shall assert the page exists, the main-page link resolves, and rendered content matches the constitution sources (freshness check in the same spirit as the skills-data island test), failing when sources change without regeneration.
- The rendered page shall preserve constitution structure (headings, area sections in order, tables, lists) for the Markdown subset present in the generated constitution files.
- The system shall add no new runtime npm dependencies and shall pass the full test suite (`npm test` on Node 22).
- The system shall fail site tests when the constitution page is missing, the main-page link does not resolve, or rendered content differs from the constitution sources without regeneration.
- The system shall cLI anchor exists with documented exit codes: `0` = all faults detected, `1` = at least one fault undetected, `2` = invalid fault or isolation failure (fail closed, no mutations).
- The system shall `--json` report carries the per-fault schema above, including `restored: true` with a hash check for every applied fault.
- The system shall faults are applied only in isolation; a test proves the working tree is byte-identical after detected, undetected, and invalid runs, including with unrelated dirty files present.
- The system shall a fault whose anchor is absent or ambiguous changes no file and exits `2`.
- The system shall an undetected fault (seeded in a fixture where tests genuinely cannot catch it) exits `1` and names the requirement as unverified in the report/console.
- The system shall at least 4 seeded faults in this repo's dogfood catalog are each proven `detected` by the existing test suite.
- The system shall pass `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` and `npm test`.
- The system shall any new config key is synced across `.sdw/config.json`, `.sdw/config.schema.json`, the owning skill protocol, and `.sdw/directory-structure.md` in the same change.
- The system shall the implementing PR description explicitly lists what was **not** revived from spec 00018 (verifier agent, scratch-worktree lifecycle, `audit` command, ship-blocking verdicts) and why, so the lean scope decision is auditable.
- The system shall seed and schema-validate `autoCleanUpFeatureBranchesAfterMergedPR` defaulting to `false` in `sdw-config` defaults, `.sdw/config.json`, and `.sdw/config.schema.json`, with doctor/config sync checks passing.
- The system shall keep post-merge behavior byte-identical to today with no branch deletion attempted when the option is `false` or absent.
- The system shall delete the remote and local PR head feature branches and record the outcome when the option is `true`, after observed `MERGED` plus successful branch sync.
- The system shall never delete protected refs (`develop`, `main`, `master`, `staging`, configured work/integration branches, default branch, `release/*`, `hotfix/*`) under any configuration, proven by tests per protected name.
- The system shall not run cleanup when the PR is open, closed-unmerged, still `awaiting_merge`, or branch sync failed/blocked, and shall warn without failing delivery when cleanup after merge fails.
- The system shall delete nothing in dry-run and report intended deletions, and shall pass the full test suite (`npm test` on Node 22).
- Consumers: name every known consumer of each touched field, symbol, or state file (including other skills), or state `n/a because...` when none applies.
- Ordering keys: name the ordering keys selection logic depends on (timestamps, mtimes, sequence fields) and how ties or stale values are handled, or state `n/a because...`.
- Legacy data: describe legacy on-disk data written before this change and how it is read or handled, or state `n/a because...`.
- Multi-attempt and failure-after-success sequences: `n/a because` detection and dispatch formatting are pure, read-only evaluations with no persisted state; an unrecognized adapter name still warns and falls back to `generic` exactly as today.
- The system shall embed the same-class sweep instruction in Step 7 fixer prompts, requiring a shapes-considered list in fix evidence summaries.
- The system shall embed the sweep instruction in `sdw-ship-pr` PR-thread fixer guidance (`ship_protocol.md`), with the same bounded scope.
- The system shall embed the defect-class/sibling-shapes instruction in reviewer prompt generation for Step 7 and the CI review prompt guidance shipped in `.github/agentic-code-reviewers-prompt.md` (or record why the CI prompt is runner-owned and out of scope here).
- The system shall keep sweep fixes fence-bound, with regression tests for in-fence gaps, summary notes only for out-of-fence suspicions, and no new config keys, CLI surface, or scoring changes.
- The system shall pass the full test suite (`npm test` on Node 22), with tests asserting the sweep wording exists in generated fixer/reviewer prompts and protocol docs.
- The system shall accept `effort` values `low`, `medium`, `high`, `xhigh`, `max`, and `default` for every `llmConfig` role and for `harness.subagent.defaultEffort` in `sdw-config check`, and shall reject any other value.
- The system shall carry the configured effort verbatim into dispatch envelopes for judge, reviewer, fixer, implement, and test roles, with no clamping to `high` or silent translation, so `xhigh`/`max`/`default` reach the harness adapter unchanged.
- The system shall leave legacy free-form effort keys (`scoring.judgeEffort`, `codeReview.effort`) behaving exactly as today.
- Producers: `.sdw/config.json` `llmConfig` roles and `harness.subagent.defaultEffort` (consumer-authored); defaults seeded by `sdw_config.cjs` scaffolding.
- Consumers: `resolveLlmConfig` role resolution, dispatch envelope builders in `sdw_run.cjs`/`score_evaluator.cjs`/`review_evaluator.cjs`, harness adapters (`harness_adapters.cjs`) mapping effort to harness variant flags.
- Ordering keys: n/a because schema validation is order-independent.
- Legacy data: existing configs with `low|medium|high` remain valid unchanged; no migration.
- Multi-attempt and failure-after-success sequences: an invalid effort value fails `sdw-config check` fail-closed without writing config; a harness lacking a level surfaces its own spawn error (not silently downgraded by SDW).
- When a test-author or implementation task prompt is rendered under a numerically-prefixed spec slug, the system shall render the Task Context line as `- **Task ID:** <specNumber>-<taskId>`, for example ``.
- If the spec slug has no leading numeric segment, then the system shall render the bare canonical task id in the heading and the Task ID field, with no malformed prefix and no error.
- While any canonical identity surface is rendered or consumed, the system shall keep the bare task id unchanged in run state keys, `--task` CLI values, evidence `taskId` fields, `SDW_TASK_ID`, and prompt/evidence filenames.
- When the Step 3 artifact renders a Context Prompt heading for a numerically-prefixed spec slug, the system shall use the same `<specNumber>-<taskId>` identifier as the dispatched prompt.
- The system shall pin the rendering with regression tests covering a numeric-prefixed slug, a slug without a numeric prefix, and unchanged canonical identity surfaces.
- Producers: `renderTaskPrompt` (`skills/sdw-run/scripts/implementation_runner.cjs`) for test-author, implementation, and refine/second-pass task prompts; `writeStep3Artifact` (`skills/sdw-run/scripts/artifact_writer.cjs`) for Step 3 artifact Context Prompt headings.
- Consumers: workers and hosts reading prompt files (display only); run state `taskStates` keyed by canonical task id; `task finish --task <id>` CLI; evidence validator `taskId`; prompt/evidence filename builders; `SDW_TASK_ID` environment. All consumers keep the bare canonical id.
- Ordering keys: n/a because the displayed identifier is a pure derivation from `specSlug` plus `task.id` at render time; no timestamps, mtimes, or sequence fields participate.
- Legacy data: prompt files and artifacts already rendered on disk keep their current bare-id rendering; only newly rendered prompts and artifacts change. In-flight runs are unaffected because canonical ids do not change.
- Multi-attempt and failure-after-success sequences: re-dispatch and refine second-pass renders derive the identical prefixed identifier deterministically from the same slug and task id; a failed render writes nothing, matching current behavior.
- When an adapter name is given as a canonical id or a registered alias (`agy`, `antigravity`, `dsh`, `deepseek-harness`, `muse`, `meta-muse`, `grok`, `cursor`, `cursor-cli`, `cursor-sdk`, `cursor-sdk-engine`, `opencode`, `opencode2`, `claude`, `claude-code`, `unknown`, `generic`), the system shall resolve it to the documented canonical adapter.
- When only the markers of one adapter are present, the system shall detect that adapter, with a per-adapter test setting only those markers.
- When markers of more than one adapter match, the system shall resolve the winner by the documented precedence order and diagnostics shall name every matching adapter and marker.
- When no adapter markers match, the system shall resolve to `generic` and diagnostics shall list the inspected markers.
- When harness diagnostics are requested for a task context, the system shall name the resolved adapter, the matched marker (or none), and the emitted dispatch command.
- The system shall drive `VALID_ADAPTERS` and the `harness.adapter` config schema enum from the one registry, so no adapter id or alias exists in one place but not another.
- Producers: the adapter registry in `skills/sdw-run/scripts/harness_adapters.cjs` is the single producer of canonical ids, aliases, markers, and precedence; the `harness.adapter` enum in `skills/sdw-config/references/config.schema.json`, its mirror `.sdw/config.schema.json`, and `DEFAULT_SCHEMA` in `skills/sdw-config/scripts/sdw_config.cjs` derive from it. The protocol doc section 11 (`skills/sdw-run/references/orchestrator_protocol.md`) describes the same table.
- Consumers: `detectHarness`, `formatDispatch`, and `formatConfirmation` in `harness_adapters.cjs`; `sdw-run` dispatch envelope emission; `sdw-config` validation of `harness.adapter`; `tests/sdw_harness_adapters.test.cjs`.
- Ordering keys: the documented precedence list is a total order over canonical adapters, so collisions never tie; detection is a pure function of the passed env object and homedir, never of process state beyond defaults.
- Invariants touched (retro hint): One registry drives `VALID_ADAPTERS`, detection, emission, schema enum, and diagnostics; canonical ids antigravity/claude-code/opencode/cursor/dsh/generic and their command shapes are preserved.
- When `sdw-project bootstrap` or `update` folds an implemented specification, the system shall capture its requirements, acceptance criteria (including invariants and failure cases), config keys, interfaces, and named target files, and shall rewrite them as clean current-state detail with supersession applied.
- When folding, the system shall cross-check delivered code evidence for concrete surfaces (exposed interfaces, config keys actually read, existing files/modules, exit codes), shall report spec-vs-code discrepancies through `check` instead of silently folding contradictory detail, and shall not fold code-only behavior with no implemented specification as a feature.
- The generated constitution descriptive content shall stand alone with original specification files absent: it shall contain no copied spec passages and no references to original spec files needed for reconstruction (ledger and Delivered-features history rows excepted).
- The system shall include the reconstructive sections that apply (architecture/stack, business rules, features/behavior, data/state, interfaces, configuration, constraints, vocabulary) in each constitution area and in the project-level architecture content, and `check` shall warn when a required section is missing or placeholder-only.
- The system shall express binding behavior and observable contracts as requirements in generated reverse-specs, and the system shall express the current stack as the replaceable choice recorded by the architecture content.
- When `sdw-project check` runs without `--strict`, the system shall report missing reconstructive sections as warnings that do not fail the command; when `check` runs with `--strict`, the system shall fail the command on missing reconstructive sections.
- The system shall keep all writes atomic, Node.js standard-library-only, and inside the project root, and `sdw-spec` scanners shall never mistake `reverse- output for real specifications.
- Producers: `sdw-project bootstrap`/`update` folding in `skills/sdw-project/scripts/sdw_project.cjs` (spec files via registry order, delivered code as concrete-surface evidence) writes `constitution.md` router plus area subfiles under `constitution.areasDir`; the `sdw-ship-pr` constitution hook invokes `update` at delivery when `constitution.enabled` is true.
- Consumers: human readers rebuilding from the bundle alone; sibling spec 00135 (`reverse-specs`, bundle-only reader); `sdw-project check` completeness/drift reporting. `sdw-spec` scanning of `{specsDir}` must keep treating `constitution/` content as non-specification material.
- Ordering keys: specs fold in registry order; supersession is incremental via the ledger `Area` column and per-area `synthesized-through` marker — newest folded truth wins and stale detail is rewritten, never accumulated historically.
- Legacy data: pre-00134 constitutions (Summary-lead prose, capped fallback paragraphs) remain readable; missing reconstructive sections surface as `check` warnings (not failures) until the next `update` enriches the area. Split (`splitLines`) and inline modes both carry the new sections.
- Multi-attempt and failure-after-success sequences: `bootstrap`/`update` reruns are idempotent for identical inputs (existing guarantees); a failed fold must not partially rewrite an area (atomic writes per AC7); `check` is read-only.
- Invariants touched (retro hint): Constitution descriptive content stands alone (no copied passages, no reconstruction-needed references to original specs); code evidence concretes surfaces but never originates features (00089 AC8 narrowed, not dropped).
- When `sdw-project reverse-specs` runs, the system shall read only the constitution bundle (router file plus its linked files inside the constitution directory, in split or inline mode) and shall not read original specification files, the spec registry, or product code.
- The system shall write only under `{areasDir}/reverse-specs` with locally numbered files, shall never overwrite original specifications or ``, shall refuse a non-empty output directory without `--force` leaving existing files untouched, and with `--force` shall replace the whole directory.
- The system shall generate one reverse-spec per constitution area in router order, plus one project-level architecture spec first when project-level architecture content exists.
- The system shall generate each reverse-spec as a self-contained current-state specification valid in `sdw-spec` authoring mode, with no references to original spec files and only neutral constitution provenance metadata.
- When constitution detail needed for a spec is missing or a constitution link is broken, the system shall report it and mark the gap in the output, continuing from the readable remainder; when the router file is missing or unreadable, the system shall fail non-zero and write nothing.
- While `constitution.enabled` is not `true`, the system shall make `reverse-specs` exit `0` writing nothing, and the system shall never invoke `reverse-specs` automatically as part of a delivery hook.
- When a fixture removes original specs and code after enriched bootstrap (00134), the system shall generate reverse-specs from the constitution bundle alone such that every generated spec passes `validate_spec.cjs --mode=authoring` with superseded behavior absent.
- Producers: `sdw-project reverse-specs` in `skills/sdw-project/scripts/sdw_project.cjs` is the only producer, writing `{areasDir}/reverse- its input producer is 00134's enriched constitution bundle (`constitution.file` router + linked area/related files).
- Consumers: human experimenters only. `sdw-spec` validate/sync/list scanning of `{specsDir}` must ignore the `constitution/reverse- subtree; `sdw-run` spec ingestion must never select a reverse-spec as a real specification.
- Ordering keys: router area order determines numbering (`00001` = project architecture spec when present, then areas in router order); numbering is a pure function of bundle content, so identical bundles produce identical numbering.
- Legacy data: pre-00134 constitutions (summary-only prose) still convert; missing detail surfaces as marked gaps per AC6 rather than failure. Inline (unsplit) bundles convert from the router file alone.
- Multi-attempt and failure-after-success sequences: a repeated run without `--force` refuses untouched; `--force` generation builds off to the side and swaps only on success, so a failed forced regeneration leaves the previous directory intact; failure-after-success in the bundle read (broken link) degrades to marked gaps, never to silent omission.
- Invariants touched (retro hint): Reverse-specs reading is bundle-only (never specs, registry, or code); writes are fenced to `reverse- and never touch originals or ``.
- The system shall map the `gh pr checks --json` bucket values `pass`, `fail`, `pending`, `skipping`, and `cancel` explicitly in terminal-state detection.
- If a check rollup projection is empty or malformed, then the wait shall fail with a clear error after a bounded number of retries instead of waiting indefinitely.
- When a wait fails on an unparseable or empty rollup, the system shall attach the raw output without suppressing stderr.
- While waiting in native-watch or bounded-poll mode, the system shall bound attempts and timeout and shall emit segmented progress logging.
- When the regression test runs against an empty or bucket-missing rollup, the wait shall terminate with a clear error instead of looping.
- Producers: `gh` (via `skills/sdw-spec/scripts/providers/github.cjs` check queries) produces name/state/bucket/link rows; documented manual wait recipes in skill docs produce the same projections by hand.
- Consumers: `sdw-ship-pr` convergence and merge-settle waits, and any operator following the documented manual wait recipe.
- Ordering keys: retry budget and poll interval bound the wait; check rows have no ordering significance, only terminal-state membership per bucket value.
- Legacy data: `gh` versions lacking `pr checks --json` keep the existing fallback paths (spec 00128); their parsed output must still feed the same bounded terminal detection.
- Multi-attempt and failure-after-success sequences: retries are bounded and progress-logged (00132 contract); a failure after an earlier successful poll is reported as an error state, never silently resumed as pending.
- When each of the eight remaining trap slugs is verified, the system shall record a falsified or confirmed verdict with current code or test evidence.
- If a trap describes a defect already fixed in code, then the system shall forget the trap by soft-archive only after its verification verdict passes.
- If a trap describes a defect still live in code, then the system shall link a covering fix specification or issue and shall not forget the trap before that fix delivers.
- While spec 00137 has not landed, the system shall keep `gh-pr-checks-wait-empty-bucket-loop` active and shall exclude it from removal.
- When cleanup completes, the system shall show in an active-trap rank listing none of the verified slugs active, except the gated `gh-pr-checks-wait-empty-bucket-loop` row.
- Producers: current code on `develop` and its tests are the evidence producers; `memo forget` soft-archive is the only removal producer, routed through `sdw-memory` once spec 00141 lands.
- Consumers: `memo bootstrap` and `sdw-memory query` consumers stop receiving retired traps; future specs under 00141 reconcile their own lists.
- Ordering keys: per-trap order is mandatory: verify first, fix if live, only then forget; the gated gh row additionally orders after spec 00137 delivery.
- Legacy data: the 17 traps archived at filing time stay archived and are out of scope here; archived records are soft-archived and reversible, never purged.
- Multi-attempt and failure-after-success sequences: a verification that fails or a fix that regresses leaves the trap active for the next attempt; no partial bulk removal is performed.
- A trap whose defect reproduces on current code: expect the trap to stay active with a linked fix, not removal.
- The gated gh trap before spec 00137 lands: expect it to remain active.
- A rank listing still showing a forgotten slug: expect cleanup to be reported incomplete.
- While `verification.testScope` resolves to `affected` and `runAllTests` is true, the system shall execute only the selected tests at every during-run gate wired by this foundation (Step 4, review-fix verification, sandbox promote) and shall record the selection manifest with per-test reasons, selected/total counts, and selector and execution durations.
- When the verification delta touches shared infrastructure, when the selection is empty while production files changed, when selection covers most of the suite, or when selection fails, the system shall run the full suite and record the named fallback reason.
- `runAllTests: true` with `testScope: "affected"` and no `affectedTestCommand`: expect config check to fail naming `verification.affectedTestCommand` before any run starts.
- The Step 8 ship gate shall run the full suite exactly once under `runAllTests`, in both the internal and delegated configurations, regardless of `verification.testScope`.
- When `verification.testScope` is invalid, `affectedTestCommand` holds a non-string non-null value, or `runAllTests` is true with `testScope` resolving to `affected` and no `affectedTestCommand`, the `sdw-config check` command shall fail naming the offending key.
- Producers: `runVerificationGates` in `skills/sdw-run/scripts/sdw_run.cjs` is the single Step 4 gate producer, called from command mode, `task finish`, and `resume`; `state_manager.cjs` `createRunState` produces the `state.verification` snapshot; `implementation_runner.cjs` renders `skills/sdw-run/templates/test-discipline.md` into every task and fixer prompt. Foundation producers (ship-pr review-fix verification and sandbox promote) consume the 00152 selector and fallback plumbing.
- Consumers: all three producers consume the same `skills/sdw-run/scripts/test_selection.cjs` module and the same resolved config keys, resolved through `sdw-config` (`loadConfig`/`loadProjectConfig`), never through per-skill literals.
- Ordering keys: the recorded values are the resolved `verification.testScope`, the `affectedTestCommand` presence, and the `full-tests` override, snapshotted in run state at creation as `state.verification` following the `state.mode` turbo-lock precedent. Legacy run states without these fields read as `affected` with no override and resume normally. `runAllTests` stays read fresh from config at each gate exactly as today.
- Multi-attempt and failure-after-success: the Step 4 fix-attempt loop re-runs selection on each attempt as the delta grows; a passed affected gate followed by a ship-time full failure halts delivery with the existing `recordBlockedGate` path; a widened-to-full fallback is a successful gate outcome with a recorded reason, never a silent pass.
- Shared infrastructure (v1 definition, spec-authored constant in the selector): package manifests and lockfiles, `.sdw/config.json`, test runners and harness configuration, shared test helpers, and entrypoints. Changing any of them widens to full.
- Broad selection: when the selected set exceeds a spec-authored fraction of the discovered suite, selection saves nothing and the gate runs full with `selection-too-broad`.
- Import graph: regex-level static parsing of `require()` and `import` specifiers over project files, reverse closure with spec-authored depth and fan-in caps; unparseable or dynamic specifiers widen the affected file's consumers conservatively (treat the file as shared when in doubt).
- Turbo: during-run gates use affected selection, Step 8 keeps its full run, and turbo still never waives tests; the `--full-tests` override (companion 00153) is orthogonal to turbo mode.
- Parallel DAG (issue #234): both features widen to full on the same fallbacks; whichever lands first owns the module, the other consumes it. No ordering dependency between the two deliveries beyond that shared module.
- `testScope: "turbo"` in config: expect `sdw-config check` to exit non-zero naming `verification.testScope` and the allowed values, and no gate to run.
- Delta touching `package.json`: expect the Step 4 gate to run the full suite with `fallbackReason: "shared-delta"` recorded in gate output.
- Selector error (faulty git state): expect the gate to run the full suite with `fallbackReason: "selector-error"` and never to pass on an empty selection while production files changed.
- Absent `verification.testScope` in `.sdw/config.json`: expect an explicit announcement resolving it to `affected` rather than a silent default; explicit `testScope: "full"` expect today's full-suite behavior at every gate.
- The system shall never hand a test file to a worker prompt as a full-suite obligation; task and fixer prompts shall instruct focused checks for touched files only.
- Failure after success: a passed affected gate followed by a ship-time full-suite failure halts delivery through the existing `recordBlockedGate` path; a widened-to-full fallback is a successful gate outcome with a recorded reason, never a silent pass. A mismatched `--full-tests` on `resume` refuses before any state mutation, leaving the prior state intact across multi-attempt/resume sequences.
- While `enableTestingFeatures` is `false`, the system shall skip test gates exactly as today and shall not invoke the selector.
- Consumers: `implementation_runner.cjs` renders the rewritten worker prompt; `sdw_run.cjs` `resume`, dry-run, and banner read the `state.verification` snapshot; docs and the generated site read the updated skill/reference/README/FEATURES claims; foundation gate wiring consumes the config keys and `test_selection.cjs` without re-implementation here.
- `--full-tests` override persists across fix attempts and resume, forcing full at Step 4 each time; it is orthogonal to turbo mode, and turbo runs keep full-at-ship semantics unchanged.
- `enableTestingFeatures: false` with affected config and `--full-tests`: expect zero selector invocations and gates to keep the existing skipped reason with no selection announcement.
- Shared infrastructure, broad-selection, and import-graph caps stay spec-authored constants in the 00152 selector; this specification only reports the recorded fallback vocabulary (`full-mode`, `no-affected-command`, and selector-side reasons) in banner and dry-run output.
- Resume a run recorded without `--full-tests` while passing `--full-tests`: expect a non-zero exit, a refusal message naming the recorded value, and an unchanged run-state file.
- Rendered task or fixer prompt scan: fails if any prompt contains a full-suite-before-reporting instruction.
- Docs/site claim check: any document still stating that workers or during-run gates run the full suite fails the doc/site assertion.
- Absent `verification.testScope`: expect the resolution announcement naming `affected`; a silent unannounced default fails the test.
- Config with `enableTestingFeatures: false`: a selector invocation spy must observe zero calls and gates must retain the existing skipped reason.
- `testScope: "full"` or a recorded `--full-tests` override: expect the full suite at Step 4 (fallback reason `full-mode` for the flag) instead of an affected subset.
- If `autoload-apply` targets a file with a semantic reference but no marker or a path escaping the project root, then the system shall refuse with a non-zero exit naming the reason and shall write nothing.
- Consumer `check` without a router reference: expect only the added warning with exit code and other findings unchanged, never an error-level failure.
- The canonical snippet text shall exist in exactly one place under `skills/sdw-config/`, `consumer_agents_setup.md` shall link to it instead of carrying a second copy, and the routing-protocol summary duplicated there shall be removed or reduced to a link to the router.
- The implementation shall update install documentation so the optional autoload step appears after `sdw-config init` and before `sdw-doctor check` in README Quickstart and section 5 `sdw-config` usage, the website install section, and the `FEATURES.md` `sdw-config` entry, and each mention shall state that skipping is supported.
- The system shall add the terms "harness instruction file" and "autoload block" to `GLOSSARY.md` and shall keep `sdw-config` Tier 1 within its 120-line budget and zero runtime dependencies (Node 22 standard library only).
- If skill descriptions change, then the system shall regenerate the website skills-data island with `node scripts/build-site.cjs` (never hand-edit it) and shall run `tests/sdw_site.test.cjs` and `tests/sdw_site_interactions.test.cjs` before delivery.
- Producers: `autoload-apply` from companion 00154 remains the only SDW producer of the marker block in a consumer instruction file; this split constrains its refusals and check visibility, and `sdw-config init` produces no instruction file. The single canonical snippet under `skills/sdw-config/` is the only source rendered by code and linked from docs.
- Consumers: consumer harnesses loading the instruction file, `sdw-config check` (warning only, exit unchanged), `sdw-config` skill placement flow, and install-doc readers. `sdw-router/references/consumer_agents_setup.md` consumes the snippet via a link rather than a copy.
- Ordering keys: refusal checks are deterministic (path containment against `--root`, semantic-vs-marker detection); check warning ordering stays deterministic with existing findings unchanged; documentation surfaces list the optional autoload step strictly after `sdw-config init` and before `sdw-doctor check`. No timestamp or mtime ordering is used.
- Legacy data: pre-existing semantic references with no marker (including this repo's `AGENTS.md` section 5-6 shape and manual snippets per spec 00003) are refused on apply and detected read-only; upstream mode stays silent in check; existing docs and glossary entries outside the named additions stay unchanged.
- Multi-attempt and failure-after-success sequences: every refusal exits non-zero, names the reason, and writes nothing, leaving targets unchanged after any earlier successful step; repeated refusal attempts remain side-effect-free; check warnings never alter exit code or other findings across runs; a changed mind re-runs placement in the companion flow and never transfers confirmation to another file.
- Apply targeting a semantic-only file, an absolute path, or a path escaping `--root`: expect non-zero exit naming the reason and the target file unchanged.
- Apply with an unknown flag: expect refusal, non-zero exit, nothing written.
- User skips at confirmation: expect zero writes, verified by mtime/content snapshot, with the manual fallback named in one line.
- Upstream/canonical `check` (this repo): expect no `autoload-not-configured` warning because semantic references are detected.
- Skill description change without island regeneration: expect site tests to fail until `node scripts/build-site.cjs` is run; island must not be hand-edited.
- Apply in a root with no resolved skills: expect fail-closed refusal naming the cause, nothing written.
- Plan JSON shape instability across runs: expect a stable reported shape (`skillsRoot`, `skillsMode`, snippet, per-candidate fields) so the skill step can consume it deterministically.
- User skips or declines at confirmation: expect zero writes, verified by mtime/content snapshot, with `consumer_agents_setup.md` named in one line.
- When `autoload-apply` runs with a confirmed project-relative file that has no marker and no semantic reference, the system shall insert the marker block after the first H1 (or at top) preserving all other content, or create the file minimally when absent.
- Multi-attempt and failure-after-success sequences: skip or decline at confirmation performs zero writes (pinned by mtime/content snapshot in tests); confirmation never transfers across files or positions, and a changed mind re-runs placement; `autoload-apply` twice is byte-identical on the second run (marker replacement), leaving the file unchanged after the first successful write. Refusal sequences for semantic-only, escaping or absolute paths, unknown flags, and unresolved skills roots belong to companion spec 00155.
- Producers: `autoload-apply` is the only SDW producer of the marker block in a consumer instruction file (invoked post-confirmation by the `sdw-config` skill flow), rendering the single canonical snippet owned under `skills/sdw-config/` (established by companion spec 00156); humans produce semantic (non-marker) references and hand-written rules, which are never rewritten by SDW; `sdw-config init` produces no instruction file.
- Consumers: consumer harnesses loading the instruction file at session start (via the router reference); the post-apply verify step from companion spec 00156 (plan marker-once result, `sdw-router doctor`, one `route` probe), which consumes apply output naming file, action, and snippet paths used; `autoload-plan` duplicate detection (`marker` | `semantic` | `none` with line numbers). Check and doctor warning consumers belong to companion spec 00155.
- Ordering keys: insertion position is after the first H1 (or top when no H1) for clean files, and the existing block body span for marker updates; candidate ranking and confirmation ordering belong to companion spec 00156. No timestamp or mtime ordering is used.
- Legacy data: pre-existing semantic references with no marker (including this repo's `AGENTS.md` section 5-6 shape and manual snippets placed per spec 00003 / `consumer_agents_setup.md`) are detected and reported read-only, never auto-edited; existing clean files keep all content outside the inserted block byte-for-byte; existing marker blocks keep everything outside the block untouched on update.
- Edge cases: already-configured semantic text is report-only; duplicate references across files warn and recommend one primary file (companion spec 00156); no candidate present suggests root `AGENTS.md` or the user-named harness file; conflicting `AGENTS.md`/`CLAUDE.md` recommends the current-harness match and notes the other as a manual mirror; monorepo roots are governed by the `--root` value and newly created parent directories stay under root.
- Apply rerun on a marker file: expect a byte-identical second run, not an accumulated second block.
- Existing clean file with content before and after the insertion position: bytes outside the inserted block must remain identical; any drift fails the fixture.
- Plan on a file with semantic references only: expect that file reported as `semantic` (not proposed for a second block), with fixture contents and mtimes unchanged (companion spec 00156 behavior); refusal behavior belongs to companion spec 00155.
- Missing nested target (such as `.cursor/rules/x.mdc`): expect the file created minimally with parent directories under root only, never outside `--root`.
- Missing nested target whose parent directories would fall outside `--root`: escaping-path refusal belongs to companion spec 00155 and is not asserted in this split.
- The system shall resolve absent `turboGuardrailMaxAcs` and `turboGuardrailMaxTargetFiles` to 15 and 6, so batch `auto` and single-run `--turbo` keep today's behavior.
- When `turboGuardrailMaxAcs` and `turboGuardrailMaxTargetFiles` are configured, the system shall delegate batch `auto` items within the configured limits to turbo, fall back to full beyond them, and refuse unforced single-run `--turbo` beyond them with a remedy message naming the configured values.
- While a forced turbo path is active (`turboBatch: on`, batch `--turbo`, or `--turbo-forced`), the system shall bypass the guardrail and record the counts and configured limits as a bypassed warning.
- If a guardrail limit is not a non-negative integer, then the system shall fail `sdw-config check` and batch start with an error naming the offending key and delegate nothing.
- Producers: `.sdw/config.json` (human-edited source), `DEFAULT_CONFIG` / `DEFAULT_SCHEMA` in `skills/sdw-config/scripts/sdw_config.cjs` (single default authority), `resolveTurboGuardrailLimits` (single resolution path), the local reader in `batch_queue.cjs` (batch start validation), and `loadProjectConfig` in `sdw_run.cjs` (merged config plus the degraded-branch mirror). Companion later adds the manifest `policy` snapshot as a batch-lifetime producer.
- Consumers: `resolveBatchTurboDecision` in `batch_queue.cjs` (batch `auto` fits check and `on` / CLI forcing), `turboGuardrailVerdict` and its Step 3 callers in `sdw_run.cjs` (auto-fallback, unforced refusal, forced bypassed warning), the dry-run preliminary verdict, and `sdw-config check` validation.
- Ordering keys: the CLI `--turbo` switch outranks `turboBatch` exactly as today; in this split the limits come only from config, and companion makes the manifest `policy` snapshot authoritative for the life of a batch, with the snapshot outranking live config. No timestamp or mtime participates.
- Legacy data: a manifest `policy` without the limit fields resumes on 15 / 6; a run state without recorded limit fields stays readable because no schema requires them; legacy values are never rewritten into old manifests or states.
- Multi-attempt and failure-after-success: an invalid config aborts batch start before any delegation; a failed `sdw-config check` mutates nothing; a turbo item that exceeds the guardrail at Step 3 finalizes to full (`auto-fallback`) and continues; a forced item records the bypassed warning and continues; a config edit mid-batch applies to the next batch only (companion owns the resume evidence).
- `turboGuardrailMaxAcs: -1` (or `turboGuardrailMaxTargetFiles: -1`): expect `sdw-config check` to exit non-zero naming the key, and batch start to fail closed naming the key with nothing delegated.
- `turboGuardrailMaxAcs: "15"` (string): expect the same rejection, naming the key as the wrong type.
- `turboGuardrailMaxAcs: 0`: expect the documented zero policy to apply (allowed means no positive-AC `auto` item fits and unforced `--turbo` refuses; clamped means the resolved value is 1), with a test pinning the chosen behavior.
- Invalid limit plus batch `--turbo`: expect batch start to still fail closed naming the key, because the forced switch does not bypass config validation.
- Absent keys with a 16-AC item: expect full under batch `auto` and refusal for unforced single-run `--turbo`, both on the 15 / 6 defaults.
- While a batch runs from a manifest, the system shall apply the limits snapshotted at creation, ignore mid-batch config edits, and resume legacy manifests without the fields on the default limits.
- The system shall record the resolved limits in each item's `modeDecision` and in run state beside the recorded acceptance-criterion and target-file counts.
- When the guardrail limits become configurable, the system shall document them in `skills/sdw-batch/SKILL.md`, `skills/sdw-batch/references/batch_protocol.md`, the `skills/sdw-run` turbo docs, `FEATURES.md`, and `docs/index.html` with the skills-data island regenerated by `node scripts/build-site.cjs`.
- The system shall cover defaults, configured limits, invalid values, snapshot/resume, and legacy-manifest resume in `tests/sdw_batch_turbo.test.cjs`, `tests/sdw_run_turbo.test.cjs`, and the site tests.
- Producers: the batch local reader in `batch_queue.cjs` (manifest `policy` snapshot and per-item `modeDecision`) and the Step 3 turbo block in `sdw_run.cjs` (step output and `state.turboFallback`). Companion produces the resolved limit values; this split never produces a second default.
- Consumers: `resolveBatchTurboDecision` (batch `auto` selection and forced modes), the batch status renderer, the dry-run plan, the Step 3 guardrail branches (auto-fallback, unforced refusal, forced bypass), and the documentation listed in AC3.
- Ordering keys: the manifest `policy` snapshot taken at batch creation is authoritative for the life of the batch; the CLI `--turbo` switch outranks the snapshot, and the snapshot outranks live config. Each item's `modeDecision` is written before delegation and reused verbatim on resume, then finalized with post-run counts. No timestamp or mtime participates; the creation-time snapshot is the only ordering boundary. Run-state limit values are historical records of the Step 3 decision, not inputs to a resumed run, because `state.mode` is locked.
- Multi-attempt and failure-after-success: a turbo item that exceeds the guardrail at Step 3 finalizes `modeDecision` to `auto-fallback` and continues full; a resumed item keeps the recorded decision and never recomputes from edited config; a config edit mid-batch applies to the next batch only; a failed run followed by resume reuses the manifest snapshot and the recorded decision; the dry-run policy is a projection only and writes no manifest.
- Legacy manifest without limit fields plus an edited config: expect resume to keep the 15 / 6 defaults, not the edited values.
- Manifest created with 20 / 4, then config edited to 5 / 1 mid-batch: expect the remaining items to keep 20 / 4.
- A resumed item that already has `modeDecision`: expect the recorded limits to be reused verbatim, never recomputed from live config.
- An `auto` item that exceeds the guardrail after Step 2: expect `modeDecision` finalized to `auto-fallback` with the applied limits retained, and the queue to continue full rather than halt.
- A run state written before this change (no `acLimit` / `targetFileLimit`): expect it to stay readable and resume without recomputation or rewrite.
- A document that still says "15 ACs and 6 files" without the config keys, or a hand-edited island: expect the docs/site assertion or the build-site consistency check to fail.
- Invalid configured limits: expect batch start to fail closed naming the key through companion validation; this split asserts the failure surfaces but adds no validation of its own.

### Architecture & stack

- Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

### Business rules

- Configuration defaults resolve deterministically when keys are absent; explicit configured values are preserved.
- Run state is file-based under `.sdw/state/` and remains portable across harnesses.
- Branching presets and integration lanes are configuration-driven; protected branches are never deleted.
- Conformance scoring uses an LLM judge fenced to acceptance criteria plus diff; `scoreMin` defaults to 9.

### Features / behavior

- New/generated configs (sdw-config init/seed/sync defaults, schema defaults, doctor defaults) shall default `scoreMin` to `9`.
- Code fallbacks used when `scoreMin` is absent (sdw-run settings/scoring, sandbox threshold, sdw-ship-pr run-state gate) shall resolve to `9`.
- An explicitly configured `scoreMin` (including `8`, `4`, or `7`) shall be preserved and enforced as-is; validation remains integer 0–10; `sync` shall not overwrite an explicit non-default value. Existing consumer configs that explicitly set `8` are *not* force-migrated; they stay `8` until edited (document this in the spec Notes).
- This repository's `.sdw/config.json` shall set `"scoreMin": 9`.
- All default mentions in README, GLOSSARY, FEATURES, WS-SKILLS, skill docs/protocols, docs/llms.txt, and docs/index.html (including regenerated skills-data island) shall state `9`/`9/10` consistently, with no remaining "default 8" claims outside historical spec records.
- Updated tests shall assert the new default; full suite (`npm test` on Node 22) passes.
- Parallel DAG work (issue #234) and this optimization are independent features, but they share the delta/fallback plumbing: whichever lands first defines the module the other reuses. This foundation owns `test_selection.cjs` for split.
- Complete the affected-file test selection feature for issue #235 by finishing the worker-prompt, run-state/`--full-tests`, and documentation surfaces left after the foundation split (companion spec 00152).
- The foundation split (00152) adds the config keys, the selection module, and the during-run gate wiring. The feature is still incomplete while worker prompts tell every task and fixer to run the full suite before reporting, while absent verification config behaves without an announcement, while a run has no per-run way to force the full suite at Step 4, and while docs and the site still describe during-run full-suite gates. This specification closes those gaps without re-opening the foundation work.
- With `enableTestingFeatures: false`, test gates are skipped exactly as today and the selector is not invoked.
- Run banner, `--dry-run`, skill docs, README/FEATURES claims, and the generated site reflect the affected-during-run, full-at-ship behavior.
- In scope, split from parent spec 00151 as its AC6-AC9 (renumbered AC1-AC4 in Part 2 with an explicit parent mapping): the worker prompt rewrite in `skills/sdw-run/templates/test-discipline.md` and the matching paragraph in `skills/sdw-run/references/orchestrator_protocol.md`; the run-state snapshot of resolved `verification.testScope`, `affectedTestCommand` presence, and the `--full-tests` override; `--full-tests` parsing, Step 4 forcing, `resume` mismatch refusal, and `--dry-run`/banner reporting; absent-`testScope` resolution announcement and the `enableTestingFeatures: false` selector short-circuit; and the docs/site sync from parent step 7.
- User-visible change: A consumer whose file already carries a hand-written router reference or whose apply target escapes the project root gets a clear non-zero refusal and no writes; `sdw-config check` warns `autoload-not-configured` with an optional remediation without changing exit behavior; README, website, and `FEATURES.md` show the optional autoload step between `init` and `sdw-doctor check` and state that skipping is supported; `GLOSSARY.md` defines "harness instruction file" and "autoload block".
- Scope: Parent acceptance criteria AC8 through AC13, renumbered locally as AC1 through AC6: (AC1 / parent AC8) `autoload-apply` refusals for semantic-reference-no-marker and root-escaping paths (plus absolute, unknown-flag, and unresolved-skills refusal cases already required by the apply contract) with a non-zero exit naming the reason and no writes; (AC2 / parent AC9) `sdw-config check` warning `autoload-not-configured` in consumer projects with no router reference and optional remediation, with exit code and other findings unchanged; (AC3 / parent AC10) canonical snippet single-source under `skills/sdw-config/`, `consumer_agents_setup.md` linking instead of carrying a second copy, and the duplicated routing-protocol summary reduced to a router link; (AC4 / parent AC11) install docs order `init` -> optional autoload -> `sdw-doctor check`, stating skip is supported, in README Quickstart and section 5 `sdw-config` usage, the website install section, and the `FEATURES.md` `sdw-config` entry; (AC5 / parent AC12) `GLOSSARY.md` terms "harness instruction file" and "autoload block", `sdw-config` Tier 1 within its 120-line budget, and zero runtime dependencies on Node 22 standard library only; (AC6 / parent AC13) website skills-data island regeneration with `node scripts/build-site.cjs` (script-generated, not hand-edited) and site tests when skill descriptions change.
- The parent specification (00159, issue #232) makes `turboGuardrailMaxAcs` and `turboGuardrailMaxTargetFiles` configurable. Configurability alone is not enough: a batch manifest is long-lived, so a config edit while it runs would silently change the guardrail for later items unless the resolved limits are snapshotted at creation; a run state that records only AC and target-file counts cannot explain which limit produced a refusal or a bypassed warning; and no consumer can trust the feature while the docs still say the limits are fixed and the tests only exercise constants. This split closes those gaps without re-opening the config or resolution work.
- `skills/sdw-batch/SKILL.md`, `skills/sdw-batch/references/batch_protocol.md`, the `skills/sdw-run` turbo documentation, `FEATURES.md`, and the generated site describe the configurable limits, their defaults, and the snapshot rule.

### Data & state

- Persists `.sdw/config.json`, `.sdw/config.schema.json`, `.sdw/state/` run and batch state, and step artifacts; defaults resolve when keys are absent.

### Configuration

- The system shall resolve defaults from the `branching.strategy` presets `trunk`, `github`, `develop`, `gitflow`, and `gitlab`, defaulting to `trunk`.
- The system shall resolve the `sdw-ship-pr` pull request base branch and the `sdw-code-review` review base from `branching.integrationBranch`.
- When the pull request reaches `MERGED` and `branching.syncWorkBranchAfterMerge` is `true`, the system shall switch to the work branch, fast-forward it to the integration branch, and push it when `branching.pushSyncedWorkBranch` is `true`.
- If the post-merge fast-forward is not possible or the working tree is dirty, then the system shall leave every local branch untouched and record `branchingSync.status` as `blocked` with the reason in run state without failing the completed delivery.
- While `enableTestingFeatures` is `false`, the system shall bypass test agent segregation regardless of the `implementation.segregateTests` setting.
- While `enableTestingFeatures` is `false`, the system shall allow configuration validation to pass without `verification.testCommand` even if `runAllTests` is present.
- The system shall register `scoring.judgeMode` in `.sdw/config.schema.json` and validate its enum values in `sdw-config`.
- When `sdw-config check` validates a legacy model-ID key (`scoring.judgeModel` or `codeReview.model`), the system shall apply the same canonical-name check that it applies to `llmConfig` roles.
- While `codeReview.mode` is `"command"`, the orchestrator shall execute the custom command defined in `codeReview.command`.
- Where `codeReview.maxIterations` is specified via CLI flag `--review-max-iterations`, the orchestrator shall override the configuration value for the active run.
- Consumers: `detectHarness`, `formatDispatch`, and `formatConfirmation` in `harness_adapters.cjs`; `sdw-run` dispatch envelope emission; `sdw-config` validation of `harness.adapter`; `tests/sdw_harness_adapters.test.cjs`.
- Producers: `.sdw/config.json` `llmConfig` roles and `harness.subagent.defaultEffort` (consumer-authored); defaults seeded by `sdw_config.cjs` scaffolding.
- The system shall leave legacy free-form effort keys (`scoring.judgeEffort`, `codeReview.effort`) behaving exactly as today.
- Ordering keys: n/a because the displayed identifier is a pure derivation from `specSlug` plus `task.id` at render time; no timestamps, mtimes, or sequence fields participate.
- While `constitution.enabled` is not `true`, the system shall make `reverse-specs` exit `0` writing nothing, and the system shall never invoke `reverse-specs` automatically as part of a delivery hook.
- Producers: `sdw-project bootstrap`/`update` folding in `skills/sdw-project/scripts/sdw_project.cjs` (spec files via registry order, delivered code as concrete-surface evidence) writes `constitution.md` router plus area subfiles under `constitution.areasDir`; the `sdw-ship-pr` constitution hook invokes `update` at delivery when `constitution.enabled` is true.
- Absent `verification.testScope`: expect the resolution announcement naming `affected`; a silent unannounced default fails the test.
- `runAllTests: true` with `testScope: "affected"` and no `affectedTestCommand`: expect config check to fail naming `verification.affectedTestCommand` before any run starts.
- Consumers: `implementation_runner.cjs` renders the rewritten worker prompt; `sdw_run.cjs` `resume`, dry-run, and banner read the `state.verification` snapshot; docs and the generated site read the updated skill/reference/README/FEATURES claims; foundation gate wiring consumes the config keys and `test_selection.cjs` without re-implementation here.
- Producers: the batch local reader in `batch_queue.cjs` (manifest `policy` snapshot and per-item `modeDecision`) and the Step 3 turbo block in `sdw_run.cjs` (step output and `state.turboFallback`). Companion produces the resolved limit values; this split never produces a second default.
- Ordering keys: the manifest `policy` snapshot taken at batch creation is authoritative for the life of the batch; the CLI `--turbo` switch outranks the snapshot, and the snapshot outranks live config. Each item's `modeDecision` is written before delegation and reused verbatim on resume, then finalized with post-run counts. No timestamp or mtime participates; the creation-time snapshot is the only ordering boundary. Run-state limit values are historical records of the Step 3 decision, not inputs to a resumed run, because `state.mode` is locked.

### Interfaces

- If a test authoring task attempts to submit evidence containing modified production files, then the system shall reject the submission with an actionable error and exit code 1.
- Where `codeReview.maxIterations` is specified via CLI flag `--review-max-iterations`, the orchestrator shall override the configuration value for the active run.
- **Configurable Override**: Allows projects to configure `harness.adapter` explicitly in `.sdw/config.json` or override per run via CLI flags (`--harness <name>`).
- When dispatch formats a `claude-code` or `cursor` task, the system shall emit a `cli` envelope with `claude -p` or `agent -p --trust --force` respectively, omitting `--model` when the resolved model is `current` or absent.
- The system shall cLI anchor exists with documented exit codes: `0` = all faults detected, `1` = at least one fault undetected, `2` = invalid fault or isolation failure (fail closed, no mutations).
- While any canonical identity surface is rendered or consumed, the system shall keep the bare task id unchanged in run state keys, `--task` CLI values, evidence `taskId` fields, `SDW_TASK_ID`, and prompt/evidence filenames.
- Consumers: workers and hosts reading prompt files (display only); run state `taskStates` keyed by canonical task id; `task finish --task <id>` CLI; evidence validator `taskId`; prompt/evidence filename builders; `SDW_TASK_ID` environment. All consumers keep the bare canonical id.
- Ordering keys: the manifest `policy` snapshot taken at batch creation is authoritative for the life of the batch; the CLI `--turbo` switch outranks the snapshot, and the snapshot outranks live config. Each item's `modeDecision` is written before delegation and reused verbatim on resume, then finalized with post-run counts. No timestamp or mtime participates; the creation-time snapshot is the only ordering boundary. Run-state limit values are historical records of the Step 3 decision, not inputs to a resumed run, because `state.mode` is locked.

### Constraints

- Node.js >=22.20.0 <23 with CommonJS `.cjs` modules and standard-library APIs only.
- Zero runtime npm dependencies and portable paths inside the project root.

### Vocabulary

- **general**: product area documented in the Product Constitution.

### Acceptance Criteria

- AC1: The general system shall work lane: where feature branches start and where the repository returns after delivery.
- AC2: The general system shall integration lane: where the pull request merges.
- AC3: When task finish accepts a task, the system shall assert that the checked-out branch equals the run feature branch recorded in run state before creating the checkpoint commit.
- AC4: If the checked-out branch differs from the run branch, then the system shall refuse the commit, leave the task dispatched, and exit non-zero naming both branches and the resume remedy.
- AC5: The system shall record the observed branch, the expected branch, and the refusal reason in steps[4].tasks[taskId].
- AC6: The system shall cover the guard with tests for a matching branch, a mismatched branch, and a detached HEAD.
- AC7: The general system shall adapter Contract: A standard, zero-dependency interface defining `detectHarness()`, `formatSubagentDispatch()`, and `formatConfirmation()`.
- AC8: The general system shall environment Detection (`adapter: "auto"`): Automatically detects the runtime harness by inspecting environment variables and process markers (e.g. `ANTIGRAVITY_APP`, `CLAUDE_CODE`, `OPENCODE_API_KEY`).
- AC9: The general system shall flexible Model and Effort Mapping: Normalizes model tiers (`inherit`, `flash_lite`, `flash`, `pro`) and effort levels (`low`, `medium`, `high`) across harnesses, allowing specifications and project configuration to dispatch subagents with the lowest necessary effort and token overhead.
- AC10: The general system shall configurable Override: Allows projects to configure `harness.adapter` explicitly in `.sdw/config.json` or override per run via CLI flags (`--harness <name>`).
- AC11: The general system shall spec 00007 (worker project provisioning) folded into area `sdw-security-checks` — its long title contains "credentials kept worker-local", matching the `security|secret|credential` family.
- AC12: The general system shall spec 00008 (MVP first functional version) folded into a `packaging` area.
- AC13: The system shall remove the static evidence-count formula `round(verifiedAcs/totalAcs*10)` from Step 5 conformance scoring.
- AC14: The system shall assess conformance by delegating scoring to an LLM judge invoked with a fenced context.
- AC15: Where the judge is invoked, the system shall include only the specification acceptance criteria and the generated code diff in the judge context and exclude cumulative transcripts.
- AC16: The system shall accept optional judge configuration for model name, provider, effort, and API endpoint.
- AC17: When any judge configuration value is absent, the system shall default to the current agent model instance.
- AC18: The system shall provide a configurable criticity level with permissive, strict, and perfectionist settings.
- AC19: The system shall require the judge to emit an integer score from 0 to 10 plus per-AC verdicts with evidence references.
- AC20: If the specification contains zero acceptance criteria, then the system shall score 0/10 and fail closed without invoking the judge.
- AC21: While the scoreMin threshold gate is configured, the system shall enforce it against the judge score and trigger the re-implementation loop when the score is below threshold.
- AC22: If the judge is unavailable or returns a malformed verdict, then the system shall fail closed with score 0/10 and actionable error details.
- AC23: The system shall define a `branching` configuration object in `.sdw/config.json` with keys `strategy`, `featurePrefix`, `workBranch`, `integrationBranch`, `updateWorkBranch`, `syncWorkBranchAfterMerge`, and `pushSyncedWorkBranch`.
- AC24: The system shall resolve defaults from the `branching.strategy` presets `trunk`, `github`, `develop`, `gitflow`, and `gitlab`, defaulting to `trunk`.
- AC25: Where an explicit `branching` key is present, the system shall resolve that key over the preset default.
- AC26: The system shall document every `branching` key and preset in `.sdw/config.schema.json` and `skills/sdw-config/references/config_spec.md`.
- AC27: The system shall validate every `branching` key in `sdw_config.cjs` and report an error naming the invalid key, its expected type, or the unknown strategy value.
- AC28: Where the resolved `workBranch` is a non-empty string, the system shall create the feature branch from that work branch instead of the checked-out branch. When local edits prevent checking out the work branch, the system shall create the branch from the checked-out branch with a warning, because a dirty working tree never blocks activation.
- AC29: While `updateWorkBranch` is `true`, the system shall fetch the work branch from `origin` and fast-forward it before creating the feature branch.
- AC30: If updating the work branch fails for a reason other than a dirty working tree, then the system shall exit `1` before creating the feature branch and leave the working tree unchanged. A dirty working tree skips the update, warns, and continues from the work branch as it stands, because a dirty tree never blocks activation.
- AC31: The system shall name the feature branch `{branching.featurePrefix}{specSlug}`.
- AC32: Where `workBranch` is absent, the system shall create the feature branch from the checked-out branch, preserving the trunk behavior.
- AC33: The system shall resolve the `sdw-ship-pr` pull request base branch and the `sdw-code-review` review base from `branching.integrationBranch`.
- AC34: When the pull request reaches `MERGED` and `branching.syncWorkBranchAfterMerge` is `true`, the system shall switch to the work branch, fast-forward it to the integration branch, and push it when `branching.pushSyncedWorkBranch` is `true`.
- AC35: If the post-merge fast-forward is not possible or the working tree is dirty, then the system shall leave every local branch untouched and record `branchingSync.status` as `blocked` with the reason in run state without failing the completed delivery.
- AC36: The system shall record the resolved strategy, its source, the effective branch values, and the synchronization outcome in run state.
- AC37: When `--dry-run` is passed, the system shall print the resolved branch plan (strategy, start branch, update step, feature branch, pull request target, post-merge actions) without mutating repository state.
- AC38: The system shall new version writes `000NN-v01-slug.md`, original untouched.
- AC39: The system shall index points to latest, history files remain valid.
- AC40: The system shall add a non-negotiable directive to `sdw-rules` prohibiting code implementers from modifying test assertions to force test passes.
- AC41: The general system shall legacy data: existing config values (`antigravity`, `claude-code`, `opencode`, `cursor`, `dsh`, `generic`, `auto`) remain canonical and keep their current resolved ids and command shapes; no config migration. The one deliberate behavior change is dsh gaining filesystem/`DSH_HOME` markers (spec 00091 tests asserting env-only detection are superseded by this spec), and `cursor` now outranking `opencode` on collisions.
- AC42: While a task worker iterates on a change confined to one file, the system shall direct it to run only the focused test for that file instead of the full suite.
- AC43: When a task is ready to report, the system shall direct the worker to run the full suite once and record that run in evidence `tests`.
- AC44: The system shall keep the instruction `Do not record a test you did not execute` in the dispatch prompt.
- AC45: The system shall document the focused-first, full-last rule in the `orchestrator_protocol.md` Step 4 verification section and shall not duplicate it in `AGENTS.md`.
- AC46: When the blueprint resolves no target file, the system shall not synthesize a path from the specification slug.
- AC47: If a fallback target file does not exist in the repository, then the system shall refuse the plan naming the missing path and the fallback rule that produced it.
- AC48: The system shall accept an explicitly declared new file in the specification (a backticked path under a `New files` note) and carry it into the plan as a target file without requiring it to exist yet.
- AC49: If a specification names no path and declares no new file, then the system shall refuse the plan naming the specification and the declaration the author must add.
- AC50: The system shall report the resolved target files, any declared new file, and the refusal reason in `dag preview --json` output without writing run state.
- AC51: The system shall cover a specification with real backticked paths, one with an explicit new-file declaration, and one with neither, with tests.
- AC52: The sdw-spec validator shall accept an optional `priority` frontmatter key whose value is `high`, `medium`, or `low`.
- AC53: Where `priority` is absent from a specification frontmatter, the system shall treat that specification as priority `medium`.
- AC54: If `priority` carries an unknown value, then the system shall reject validation with a message that names `high`, `medium`, and `low`.
- AC55: When `sync` reconciles the registry, the system shall write a Priority value for every specification row.
- AC56: The system shall project the frontmatter priority through `registerSpec` into the new registry Priority column.
- AC57: Where priority ordering is requested, the system shall order non-archived rows `high` first, then `medium`, then `low`.
- AC58: When two non-archived specifications share a priority, the system shall order them by numeric prefix ascending.
- AC59: Where priority ordering is requested, the system shall print a rank that states each row's implement position.
- AC60: Where priority ordering is not requested, the system shall keep the existing `list` columns and order unchanged.
- AC61: When priority ordering is applied, the system shall place archived specifications after every non-archived row regardless of priority.
- AC62: The system shall replace the GLOSSARY statement that SDW has no priority model with the definition of the validated priority field.
- AC63: The system shall keep the GLOSSARY Backlog and Registry status rows truthful about priority.
- AC64: The system shall validate specifications 00059, 00063, 00069, and 00070 with their existing `priority: high` frontmatter unchanged.
- AC65: When `sync` runs, the system shall record priority `high` for specifications 00059, 00063, 00069, and 00070 without manual file edits.
- AC66: The system shall document that an explicit maintainer implementation order overrides the computed priority order.
- AC67: The system shall provide a configurable setting `codeReview.mode` in `.sdw/config.json` supporting values `"subagent"`, `"cli"`, and `"command"`, defaulting to `"subagent"`.
- AC68: When `implementation.segregateTests` is enabled, the DAG planner (Step 3) shall decompose each testable requirement unit into a sequential pair: a test authoring task and an implementation task.
- AC69: The system shall assign test authoring tasks a scope fence containing only test files matching configured test file patterns.
- AC70: The system shall assign implementation tasks a scope fence containing only production code files and explicitly excluding all test files.
- AC71: When generating dispatch prompts for test authoring tasks, the system shall include instructions to write failing tests strictly asserting assigned acceptance criteria without modifying production code.
- AC72: When generating dispatch prompts for implementation tasks, the system shall include instructions to satisfy the existing test suite and declare test file modifications strictly prohibited.
- AC73: When a test authoring task submits evidence via `task finish`, the orchestrator shall verify that `filesChanged` contains only test files and no production files.
- AC74: If a test authoring task attempts to submit evidence containing modified production files, then the system shall reject the submission with an actionable error and exit code 1.
- AC75: The system shall record the task role (`test_author` or `implementation`) in run state under `steps["4"].tasks[taskId]`.
- AC76: The system shall create an atomic checkpoint commit and tag for completed test authoring tasks before dispatching the corresponding implementation task.
- AC77: Where `implementation.segregateTests` is disabled, the system shall preserve single-worker task dispatch with combined scope fences.
- AC78: The system shall add automated tests validating paired DAG generation, test task scope fencing, implementation task scope fencing, and rejection of prohibited test modifications at `task finish`.
- AC79: While `enableTestingFeatures` is `false`, the DAG planner (Step 3) shall omit test authoring tasks (`role: 'test_author'`) and generate only direct implementation tasks.
- AC80: While `enableTestingFeatures` is `false`, the system shall bypass test agent segregation regardless of the `implementation.segregateTests` setting.
- AC81: While `enableTestingFeatures` is `false`, the system shall generate implementation task prompts that instruct workers to satisfy assigned acceptance criteria directly and reference `sdw-rules` without referencing existing test suites or test modification prohibitions.
- AC82: While `enableTestingFeatures` is `false`, the system shall skip test suite execution during Step 8 and `sdw-ship-pr` pre-PR verification gates.
- AC83: While `enableTestingFeatures` is `false`, the system shall record the test verification gate status as skipped in the run state.
- AC84: While `enableTestingFeatures` is `false`, the system shall record tests as skipped on the pre-PR verification board (`boardRow('tests', 'skipped', 'enableTestingFeatures is false')`).
- AC85: While `enableTestingFeatures` is `false`, the `sdw-ship-pr` skill shall skip test command execution during post-PR review fix convergence loops.
- AC86: While `enableTestingFeatures` is `false`, the `sdw-code-review` skill shall omit instructions to re-run test suites from review finding fix prescriptions.
- AC87: While `enableTestingFeatures` is `false`, the refinement runner (Step 2) shall omit test plan requirements and test target files from the generated blueprint.
- AC88: While `enableTestingFeatures` is `false`, the system shall allow configuration validation to pass without `verification.testCommand` even if `runAllTests` is present.
- AC89: Where `enableTestingFeatures` is set to `true`, the system shall execute test author task generation, paired test segregation, and test suite execution gates.
- AC90: The system shall register `enableTestingFeatures` as a boolean property in `.sdw/config.schema.json` and validate its type in `sdw-config`.
- AC91: The system shall update skill instructions, reference documents, and protocols across `sdw-run`, `sdw-ship-pr`, `sdw-code-review`, `sdw-config`, and `sdw-rules` to document the `enableTestingFeatures` toggle.
- AC92: The system shall add automated unit tests verifying DAG generation, gate suppression, pre-PR board skipping, and configuration validation when `enableTestingFeatures` is `false`.
- AC93: While `scoring.judgeMode` is `"subagent"` and no external `scoring.judgeCommand` is specified, the system shall emit a structured subagent dispatch envelope for a fresh-context judge agent in Step 5 (Conformance Scoring).
- AC94: The system shall configure the judge subagent to execute in an isolated conversation context without inheriting the implementer conversation transcript or prior tool execution turns.
- AC95: Where `scoring.judgeModel` or `scoring.judgeEffort` are configured, the system shall apply those values to the judge dispatch envelope; otherwise, the judge subagent shall inherit the orchestrator agent model and effort configuration.
- AC96: The system shall generate a comprehensive judge prompt bundle that includes the specification requirements, full diff against base commit, touched file paths, and explicit qualitative evaluation instructions referencing the `sdw-rules` harness.
- AC97: The system shall instruct the judge subagent to load and apply `sdw-rules` and its anti-patterns reference to evaluate code quality, implementation soundness, best practices adherence, performance efficiency, redundancy or duplicity, and structural simplicity (YAGNI).
- AC98: The system shall provide the resolved active skills directory path for `sdw-rules` in the judge dispatch envelope and prompt to ensure harness availability to the worker.
- AC99: The system shall instruct the judge subagent to verify each acceptance criterion independently with concrete file and diff citations.
- AC100: The system shall require the judge subagent to return a structured verdict JSON containing per-criterion verification verdicts, overall conformance score, and qualitative findings.
- AC101: When the judge subagent writes the verdict JSON and submits it via `score submit`, the system shall validate verdict syntax and schema completeness.
- AC102: When the submitted verdict contains all required acceptance criteria verdicts and achieves the minimum conformance score, the system shall advance Step 5 to `completed`.
- AC103: While `scoring.judgeMode` is `"command"`, the system shall execute the configured `scoring.judgeCommand` subprocess in place of subagent dispatch.
- AC104: While `scoring.judgeMode` is `"host"`, the system shall preserve the legacy behavior of pausing Step 5 for the host orchestrator agent to submit the verdict.
- AC105: If the judge subagent fails to produce a valid verdict JSON within the configured timeout, then the system shall record the failure and fail closed with a score of 0.
- AC106: The system shall register `scoring.judgeMode` in `.sdw/config.schema.json` and validate its enum values in `sdw-config`.
- AC107: The system shall update `skills/sdw-run/references/orchestrator_protocol.md` and `skills/sdw-code-review/SKILL.md` to document the fresh-subagent review and local fix loop protocol.
- AC108: The system shall add automated unit tests verifying judge envelope generation, harness skill referencing, subagent prompt synthesis, verdict schema validation, and mode selection fallback.
- AC109: The system shall provide a configurable setting `codeReview.maxIterations` in `.sdw/config.json` defining the maximum number of review-and-fix iterations, defaulting to 5.
- AC110: While `codeReview.mode` is `"subagent"`, the orchestrator in Step 7 shall dispatch a context-fresh reviewer subagent session without inheriting prior implementation, grilling, or judge conversation transcripts.
- AC111: When generating the reviewer subagent brief, the orchestrator shall restrict worker permissions to read-only access with zero file mutations permitted.
- AC112: When generating subagent briefs for review and remediation rounds, the orchestrator shall inject repository instructions, active memory traps from sdw-memory, and sdw-rules guardrails.
- AC113: The system shall require the reviewer subagent to aggregate duplicate occurrences of the same defect class into a single finding referencing primary file line coordinates and secondary locations.
- AC114: The system shall instruct the reviewer subagent to format findings with concrete failing evidence, minimal fix diffs, and severity ratings in a structured review report JSON.
- AC115: When the reviewer subagent submits a review report with zero blocking findings, the orchestrator shall mark Step 7 as completed and advance to Step 8.
- AC116: When the reviewer subagent submits a review report containing blocking findings and the current iteration is below `codeReview.maxIterations`, the orchestrator shall initiate a local remediation round.
- AC117: While initiating a remediation round, the orchestrator shall dispatch a context-fresh fixer subagent session distinct from the reviewer subagent.
- AC118: When generating the fixer subagent brief, the orchestrator shall scope write access exclusively to target files identified in the review findings.
- AC119: The system shall prohibit the fixer subagent from modifying files outside the target finding scope fence.
- AC120: When the fixer subagent completes surgical modifications and verification passes, the orchestrator shall stage and commit the fix changes with a conventional commit subject.
- AC121: When a remediation round commit is recorded, the orchestrator shall increment the iteration counter and dispatch a fresh reviewer subagent session to re-evaluate the updated diff.
- AC122: If the review-and-fix loop reaches `codeReview.maxIterations` and blocking findings remain unresolved, then the orchestrator shall record `review_failed` in Step 7 state and halt execution.
- AC123: Where `codeReview.maxIterations` is specified via CLI flag `--review-max-iterations`, the orchestrator shall override the configuration value for the active run.
- AC124: While `codeReview.mode` is `"cli"`, the orchestrator shall execute legacy deterministic review checks using `sdw_code_review.cjs`.
- AC125: While `codeReview.mode` is `"command"`, the orchestrator shall execute the custom command defined in `codeReview.command`.
- AC126: The system shall register harness configuration properties in.sdw/config.schema.json with sdw-config validation rules.
- AC127: The system shall provide automated unit tests verifying Step 7 envelope synthesis, read-only reviewer fencing, defect-class aggregation parsing, fixer write scoping, and iteration limit exhaustion.
- AC128: The system shall provide a configurable setting harness.adapter in.sdw/config.json supporting values auto, antigravity, claude-code, opencode, cursor, and generic, defaulting to auto.
- AC129: While harness.adapter is set to auto, the system shall detect the active agent harness by evaluating environment variables and process markers.
- AC130: When executing in an Antigravity environment, the system shall emit task dispatch envelopes containing invoke_subagent tool parameters including Model and Role.
- AC131: When executing in an OpenCode environment, the system shall emit task dispatch commands targeting the opencode CLI with designated model flags.
- AC132: When executing in a Claude Code environment, the system shall emit task dispatch instructions formatted for Claude Code subagent execution.
- AC133: The system shall support configurable subagent model and effort defaults under harness.subagent in.sdw/config.json.
- AC134: Where a specification defines model or effort in frontmatter, the system shall override harness configuration defaults for task dispatches within that specification.
- AC135: If an unrecognized harness adapter name is configured, then the system shall fall back to generic CLI dispatch and log an actionable warning.
- AC136: When user confirmation is required, the system shall select the confirmation modality corresponding to the active harness adapter.
- AC137: The system shall update sdw-run and sdw-rules reference documentation to define the harness adapter interface and multi-harness dispatch protocol.
- AC138: The system shall provide automated unit tests verifying harness auto-detection, adapter envelope synthesis, frontmatter override precedence, and fallback handling.
- AC139: The general system shall `config.schema.json` gains `llmConfig` with one key per role above; unknown keys rejected, values are non-empty strings, `"current"` is the default for every key.
- AC140: The general system shall resolution precedence per role: explicit `llmConfig.<role>` > legacy per-section knob (`scoring.judgeModel`, `codeReview.model`, `harness.subagent.defaultModel`, …) > `"current"`. Document whether legacy knobs are deprecated or remain as overrides.
- AC141: The system shall carry the resolved model and effort in every subagent dispatch envelope for `implement`, `test`, `judge`, `reviewer`, and `fixer` across all harness adapters.
- AC142: The general system shall `subagent` / `command` / `host` / `cli` execution modes keep working: when a role runs in `command`/`host` mode the model key is recorded but no harness dispatch changes.
- AC143: The system shall fail `sdw-doctor check` on invalid `llmConfig` keys or values and report the effective model, effort, and source per role in `sdw-config check`.
- AC144: The system shall publish a migration note mapping scattered legacy knobs to the unified table with recipes for strong implement models and cheap judge and reviewer models.
- AC145: The general system shall zero breaking change: repos without `llmConfig` behave exactly as today.
- AC146: The system shall support an `llmConfig` section with keys `orch`, `implement`, `test`, `judge`, `reviewer`, `fixer`, `ship`, `retro`, and `refine` where absent, null, or `"current"` inherits the harness model and unknown keys fail validation.
- AC147: The system shall resolve each role as the explicit `llmConfig` value first, then the legacy per-section knob, then `"current"` while documenting legacy knobs as supported overrides.
- AC148: While a role executes in `command` or `host` mode, the system shall record the resolved model key without changing harness dispatch behaviour.
- AC149: While `llmConfig` is absent, the system shall preserve existing resolution behaviour for every role.
- AC150: While a configured model is unavailable in the active harness, the system shall fall back to `current` and log the role, the requested model, and the fallback source without failing the run.
- AC151: The system shall instruct every skill dispatch prompt for `sdw-run`, `sdw-batch`, `ship`, `review`, `fixer`, `retro`, and `refine` to honor the resolved model passed in the envelope or default to `current` in a harness-agnostic way.
- AC152: The system shall provide an eval file named evals.json inside every product skill directory under skills/.
- AC153: The system shall require each eval file to declare a `skill_name` equal to the skill folder name and a non-empty `evals` array.
- AC154: The system shall require each eval case to declare `id`, `prompt`, `expected_output`, and `assertions` with no additional keys.
- AC155: The system shall require at least two eval cases per skill.
- AC156: The system shall require at least three non-empty assertions per eval case.
- AC157: The system shall require unique integer `id` values starting at 1 within each eval file.
- AC158: When `node scripts/validate_evals.cjs` executes, the system shall validate every eval file and print the validated file count.
- AC159: If an eval file is missing, unreadable, or violates the contract, then the system shall exit non-zero and name the file and the failing field.
- AC160: When `node scripts/verify_skills.cjs verify` executes, the system shall run eval validation and fail packaging on any eval violation.
- AC161: When `node scripts/validate_evals.cjs --json` executes, the system shall emit structured JSON with `ok`, `files`, `skills`, and `errors`.
- AC162: The system shall keep eval prompts and assertions harness-neutral, without hardcoded product versions, model names, or absolute consumer paths.
- AC163: The system shall document the eval location, contract, and authoring rules in `skills/sdw-doctor/references/evals.md` and link that document from `skills/sdw-doctor/SKILL.md`.
- AC164: The system shall not provide a bulk eval generator that rewrites hand-authored eval cases.
- AC165: When the `verifySkills()` function is called, the system shall validate the skill eval files and append every eval violation to the returned errors before returning.
- AC166: When `verifySkills()` returns, the system shall report the validated eval file count and skill count in its result.
- AC167: When `scripts/validate_evals.cjs` validates an eval case, the system shall require the case prompt to contain at least one entry from that skill's `invocation_names`.
- AC168: Where a skill dispatches subagents, the system shall require at least one eval assertion in that skill's eval file to name the resolved dispatch-envelope model or `current`.
- AC169: The system shall require every second eval case to carry assertions that its own prompt and expected output can trigger.
- AC170: The system shall require eval case ids to be unique integers that start at 1 and run consecutively.
- AC171: When `score submit` receives a judge verdict file newer than the current judge dispatch, the system shall accept the verdict even when elapsed wall-clock time exceeds the judge timeout.
- AC172: If the judge verdict file is missing or older than the current judge dispatch, then the system shall fail closed and record the timeout reason.
- AC173: The system shall document the invocation-name rule, the consecutive-id rule, and the assertable-case rule in `skills/sdw-doctor/references/evals.md`.
- AC174: When `sdw-config check` validates an `llmConfig` role whose model is neither `current` nor present in the resolved model catalog, the system shall exit non-zero and name the role, the offending model, and the catalog source.
- AC175: The system shall accept `current` as a valid model for every `llmConfig` role without a catalog lookup.
- AC176: When `sdw-config check` validates a legacy model-ID key (`scoring.judgeModel` or `codeReview.model`), the system shall apply the same canonical-name check that it applies to `llmConfig` roles.
- AC177: Where `--models <path>` is passed to `sdw-config check`, the system shall read the catalog from that file instead of invoking the host command.
- AC178: Where `.sdw/config.json` declares `availableModels`, the system shall use that array as the model catalog when `--models` is absent.
- AC179: When no catalog is available, the system shall report a skipped catalog check as a warning and shall not change the command's exit code because of that skip.
- AC180: The system shall document the catalog sources, the `--models` option, and the `current` default in `skills/sdw-config/SKILL.md`.
- AC181: The system shall state in `skills/sdw-rules/SKILL.md` that an llmConfig or model change request validates canonical model names through `sdw-config` before applying, and that `current` is the valid default.
- AC182: When `sdw-config init` writes `.sdw/config.json`, the system shall populate every property that declares a `default` in `.sdw/config.schema.json`, recursively.
- AC183: When `sdw-config sync` executes, the system shall add every absent defaulted property and shall preserve every existing value.
- AC184: When `sdw-config check` finds an absent property that declares a schema default, the system shall report it as a warning and shall not write the file.
- AC185: The system shall derive configuration defaults from `.sdw/config.schema.json` at runtime instead of a hand-maintained default table in code.
- AC186: The system shall accept `dsh` as a `harness.adapter` value in config schema validation (`sdw-config check` passes with `adapter: "dsh"`), and both schema copies (`.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`) shall list it in the enum.
- AC187: When `harness.adapter` is `auto` and the environment carries `DSH_USER_AGENT_SUFFIX` starting with `dsh-profile/`, the system shall detect the active harness as `dsh`.
- AC188: When `DSH_USER_AGENT_SUFFIX` is absent or lacks the `dsh-profile/` prefix, the system shall not detect `dsh`, regardless of any `~/.dsh` directory present on disk (no filesystem fallback).
- AC189: When dispatch formats a task for the `dsh` adapter, the system shall emit a `cli` envelope whose command starts with `dsh headless ` and carries the shared prompt instruction text (prompt-file instruction when a prompt file exists, otherwise the provided prompt content).
- AC190: The `dsh` dispatch envelope shall record the resolved model and effort, and shall not pass the resolved model as a CLI flag token in the command.
- AC191: The system shall keep every existing adapter's detection behavior unchanged, including marker precedence for antigravity, claude-code, opencode and cursor, the `generic` fallthrough, and the warn-and-fall-back behavior for unrecognized adapter values.
- AC192: The harness confirmation/prompt modality for `dsh` shall resolve to the same default as `generic`.
- AC193: When `harness` is absent from `.sdw/config.json`, the system shall keep defaulting `adapter` to `auto` and `sdw-config check` shall pass the scaffolded default configuration.
- AC194: The system shall enumerate `dsh`, with its `DSH_USER_AGENT_SUFFIX` detection marker and headless dispatch, in user-facing adapter listings (the `FEATURES.md` harness-adapters description and any config reference table that lists adapter values).
- AC195: When dispatch formats an `opencode` or `antigravity` task, the system shall emit `opencode run` with `-m` omitted for `current`/absent model and `--variant` carrying a resolved valid effort, or `agy -p` with `--model` omitted for `current`/absent model and `--effort` carrying a resolved valid effort.
- AC196: When dispatch formats a `claude-code` or `cursor` task, the system shall emit a `cli` envelope with `claude -p` or `agent -p --trust --force` respectively, omitting `--model` when the resolved model is `current` or absent.
- AC197: When any `cli`-mode adapter dispatch carries a prompt file, the system shall embed the shared prompt instruction text (the `Read <promptFile>...` instruction) in the command instead of the bare prompt-file path, and shall shell-escape embedded double quotes in the prompt argument.
- AC198: The system shall deliver requirements for remote work item #106: fix: ship convergence fails on older gh without `pr checks --json` support.
- AC199: The system shall classify every refined specification as low, standard, or complex complexity.
- AC200: When the classifier runs, the system shall consume declared acceptance criteria plus Step 2 blueprint target files.
- AC201: If the acceptance count is four or fewer, then the system shall assign low complexity.
- AC202: If touchpoints reach three while acceptance count reaches seven, then the system shall assign complex complexity.
- AC203: When complexity is standard, the system shall emit exactly two execution units using the foundation-plus-integration split (each unit is one task, or one test-author plus one implementation task when test segregation is enabled).
- AC204: When complexity is complex, the system shall emit between three and five execution units.
- AC205: When complexity is complex, the system shall slice production target files by blueprint order with at most three per execution unit, assigning any remainder to the last unit.
- AC206: The system shall assign every acceptance criterion to exactly one execution unit.
- AC207: If decomposition needs more than five execution units, then the system shall refuse the plan with a non-zero exit.
- AC208: When the cap refuses a plan, the system shall emit a split proposal naming two focused specifications.
- AC209: When decomposition completes, the system shall compute file disjointness across task pairs.
- AC210: The system shall record execMode with wave levels with parallelizable flags in the DAG plan.
- AC211: While parallelizable tasks exist, the system shall keep one-task-at-a-time dispatch.
- AC212: The system shall record complexity with task count with dependencies with execMode in run state.
- AC213: The system shall provide a dag preview subcommand printing the plan without side effects.
- AC214: When dag preview executes with json flag, the system shall emit task identifiers with dependencies with file lists.
- AC215: When a task is dispatched, the system shall limit its prompt to assigned acceptance criteria.
- AC216: When task finish receives out-of-scope acceptance evidence, the system shall reject the submission.
- AC217: While tasks remain incomplete, the system shall report remaining queue depth in status.
- AC218: The system shall document classifier thresholds with cap behavior in skill docs.
- AC219: The system shall cover classifier with grouping with cap using tests.
- AC220: When sandbox promote receives multiple run ids (repeated --run-id flags or one --run-ids list), the system shall promote each eligible sandbox sequentially in the order given.
- AC221: If a promotion is refused, conflicts, or fails post-merge evaluation, then the system shall stop the sequence, leave earlier promotions in place, attempt no later promotion, and exit non-zero.
- AC222: The system shall reuse the single-sandbox promotion eligibility checks and post-merge evaluation for every run in a multi-promote, without duplicating promotion logic.
- AC223: When multi-promote runs with --dry-run, the system shall print the promotion plan for every given run and merge nothing.
- AC224: When a multi-promote finishes or stops, the system shall report each run outcome with its feature branch and promotion status.
- AC225: The system shall document the coordinator workflow (parallel sandbox sessions, sandbox list, multi-promote, then ship) in the sdw-run skill documentation.
- AC226: The system shall cover multi-promote ordering, stop-on-failure, and dry-run behavior with tests.
- AC227: The system shall deliver requirements for remote work item #131: Run state status stays failed after successful direct ship and merge.
- AC228: The system shall deliver requirements for remote work item #132: Review-fix fence rejects regression test files omitted from fixer envelope.
- AC229: The system shall deliver requirements for remote work item #133: Fixer brief omits verification.passed evidence schema required by fix-finish.
- AC230: The system shall deliver requirements for remote work item #134: Constitution area inference misassigns specs by incidental title keywords.
- AC231: The system shall require an `Invariants & Edge Cases` section (or explicit `n/a` with reason) in imported specs, validated in authoring mode, covering producers, consumers, ordering keys, legacy data, and multi-attempt/failure-after-success sequences where applicable.
- AC232: The system shall embed a mandatory invariant-sweep requirement in implementation dispatch briefs, and evidence summaries shall list invariants considered and sibling writers checked.
- AC233: The system shall embed adversarial sequence requirements in test-author briefs for stateful specs (multi-attempt, failure-after-completion, read-only input, legacy records), with pinned exact fallback assertions.
- AC234: The system shall embed a post-fix producer/consumer re-audit requirement in fixer briefs, with regression tests per finding.
- AC235: The retro candidate contract shall carry optional invariant/consumer hints that `sdw-spec import` lifts into the enriched section.
- AC236: The system shall describe the new section and brief requirements consistently in `spec_standard.md`, `orchestrator_protocol.md`, and affected `SKILL.md` files, updating `FEATURES.md` when behavior changes.
- AC237: The system shall default `scoreMin` to `9` in new and generated configurations, including sdw-config init/seed/sync defaults, schema defaults, and doctor defaults.
- AC238: The system shall resolve absent `scoreMin` fallbacks to `9` in sdw-run settings and scoring, the sandbox threshold, and the sdw-ship-pr run-state gate.
- AC239: The system shall preserve and enforce an explicitly configured `scoreMin` value (including `8`, `4`, or `7`) as-is, keep validation as integer 0-10, and never overwrite an explicit non-default value on sync; existing consumer configs that set `8` explicitly are not force-migrated.
- AC240: The system shall keep `skills/sdw-config/references/config.schema.json` byte-identical to `.sdw/config.schema.json`, and both shall enumerate the full effort set in sync with `sdw_config.cjs` validation and `config_spec.md`.
- AC241: The system shall state the `9`/`9/10` default consistently in README, GLOSSARY, FEATURES, WS-SKILLS, skill docs and protocols, docs/llms.txt, and docs/index.html including the regenerated skills-data island, leaving no current-default 8 claims outside historical spec records.
- AC242: The system shall pass the full test suite (`npm test` on Node 22), with updated tests asserting the new `scoreMin` default.
- AC243: The system shall prompt, on successful promote to `ship-ready`, whether to remove the promoted run's sandbox clone, with default `no`.
- AC244: The system shall delete the clone directory and retain sandbox metadata/report on confirmation, equivalent to `sandbox clean --run-id <runId>`.
- AC245: The system shall not block on a prompt in non-interactive/unattended contexts, shall keep the files, and shall print the `sandbox clean` follow-up command.
- AC246: The system shall never offer removal after a refused, conflicted, or `pending-eval` promotion.
- AC247: The system shall pass the full test suite (`npm test` on Node 22), with tests covering prompt-confirm removal, prompt-decline retention, non-interactive skip, and no prompt on failed promote.
- AC248: The system shall generate a dedicated constitution page from `.sdw/ and `.sdw/ sources during `node scripts/build-site.cjs`, with no hand-maintained copy of constitution content in `docs/`.
- AC249: The main page shall link to the constitution page, and the constitution page shall link back to the main page, using relative URLs.
- AC250: The general system shall site tests shall assert the page exists, the main-page link resolves, and rendered content matches the constitution sources (freshness check in the same spirit as the skills-data island test), failing when sources change without regeneration.
- AC251: The rendered page shall preserve constitution structure (headings, area sections in order, tables, lists) for the Markdown subset present in the generated constitution files.
- AC252: The system shall add no new runtime npm dependencies and shall pass the full test suite (`npm test` on Node 22).
- AC253: The system shall fail site tests when the constitution page is missing, the main-page link does not resolve, or rendered content differs from the constitution sources without regeneration.
- AC254: The system shall cLI anchor exists with documented exit codes: `0` = all faults detected, `1` = at least one fault undetected, `2` = invalid fault or isolation failure (fail closed, no mutations).
- AC255: The system shall `--json` report carries the per-fault schema above, including `restored: true` with a hash check for every applied fault.
- AC256: The system shall faults are applied only in isolation; a test proves the working tree is byte-identical after detected, undetected, and invalid runs, including with unrelated dirty files present.
- AC257: The system shall a fault whose anchor is absent or ambiguous changes no file and exits `2`.
- AC258: The system shall an undetected fault (seeded in a fixture where tests genuinely cannot catch it) exits `1` and names the requirement as unverified in the report/console.
- AC259: The system shall at least 4 seeded faults in this repo's dogfood catalog are each proven `detected` by the existing test suite.
- AC260: The system shall pass `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` and `npm test`.
- AC261: The system shall any new config key is synced across `.sdw/config.json`, `.sdw/config.schema.json`, the owning skill protocol, and `.sdw/directory-structure.md` in the same change.
- AC262: The system shall the implementing PR description explicitly lists what was not revived from spec 00018 (verifier agent, scratch-worktree lifecycle, `audit` command, ship-blocking verdicts) and why, so the lean scope decision is auditable.
- AC263: The system shall seed and schema-validate `autoCleanUpFeatureBranchesAfterMergedPR` defaulting to `false` in `sdw-config` defaults, `.sdw/config.json`, and `.sdw/config.schema.json`, with doctor/config sync checks passing.
- AC264: The system shall keep post-merge behavior byte-identical to today with no branch deletion attempted when the option is `false` or absent.
- AC265: The system shall delete the remote and local PR head feature branches and record the outcome when the option is `true`, after observed `MERGED` plus successful branch sync.
- AC266: The system shall never delete protected refs (`develop`, `main`, `master`, `staging`, configured work/integration branches, default branch, `release/*`, `hotfix/*`) under any configuration, proven by tests per protected name.
- AC267: The system shall not run cleanup when the PR is open, closed-unmerged, still `awaiting_merge`, or branch sync failed/blocked, and shall warn without failing delivery when cleanup after merge fails.
- AC268: The system shall delete nothing in dry-run and report intended deletions, and shall pass the full test suite (`npm test` on Node 22).
- AC269: The general system shall consumers: name every known consumer of each touched field, symbol, or state file (including other skills), or state `n/a because...` when none applies.
- AC270: The general system shall ordering keys: name the ordering keys selection logic depends on (timestamps, mtimes, sequence fields) and how ties or stale values are handled, or state `n/a because...`.
- AC271: The general system shall legacy data: describe legacy on-disk data written before this change and how it is read or handled, or state `n/a because...`.
- AC272: The general system shall multi-attempt and failure-after-success sequences: `n/a because` detection and dispatch formatting are pure, read-only evaluations with no persisted state; an unrecognized adapter name still warns and falls back to `generic` exactly as today.
- AC273: The system shall embed the same-class sweep instruction in Step 7 fixer prompts, requiring a shapes-considered list in fix evidence summaries.
- AC274: The system shall embed the sweep instruction in `sdw-ship-pr` PR-thread fixer guidance (`ship_protocol.md`), with the same bounded scope.
- AC275: The system shall embed the defect-class/sibling-shapes instruction in reviewer prompt generation for Step 7 and the CI review prompt guidance shipped in `.github/agentic-code-reviewers-prompt.md` (or record why the CI prompt is runner-owned and out of scope here).
- AC276: The system shall keep sweep fixes fence-bound, with regression tests for in-fence gaps, summary notes only for out-of-fence suspicions, and no new config keys, CLI surface, or scoring changes.
- AC277: The system shall pass the full test suite (`npm test` on Node 22), with tests asserting the sweep wording exists in generated fixer/reviewer prompts and protocol docs.
- AC278: The system shall accept `effort` values `low`, `medium`, `high`, `xhigh`, `max`, and `default` for every `llmConfig` role and for `harness.subagent.defaultEffort` in `sdw-config check`, and shall reject any other value.
- AC279: The system shall carry the configured effort verbatim into dispatch envelopes for judge, reviewer, fixer, implement, and test roles, with no clamping to `high` or silent translation, so `xhigh`/`max`/`default` reach the harness adapter unchanged.
- AC280: The system shall leave legacy free-form effort keys (`scoring.judgeEffort`, `codeReview.effort`) behaving exactly as today.
- AC281: The general system shall producers: `.sdw/config.json` `llmConfig` roles and `harness.subagent.defaultEffort` (consumer-authored); defaults seeded by `sdw_config.cjs` scaffolding.
- AC282: The general system shall consumers: `resolveLlmConfig` role resolution, dispatch envelope builders in `sdw_run.cjs`/`score_evaluator.cjs`/`review_evaluator.cjs`, harness adapters (`harness_adapters.cjs`) mapping effort to harness variant flags.
- AC283: The general system shall ordering keys: n/a because schema validation is order-independent.
- AC284: The general system shall legacy data: existing configs with `low|medium|high` remain valid unchanged; no migration.
- AC285: The general system shall multi-attempt and failure-after-success sequences: an invalid effort value fails `sdw-config check` fail-closed without writing config; a harness lacking a level surfaces its own spawn error (not silently downgraded by SDW).
- AC286: When a test-author or implementation task prompt is rendered under a numerically-prefixed spec slug, the system shall render the Task Context line as `- Task ID: <specNumber>-<taskId>`, for example ``.
- AC287: If the spec slug has no leading numeric segment, then the system shall render the bare canonical task id in the heading and the Task ID field, with no malformed prefix and no error.
- AC288: While any canonical identity surface is rendered or consumed, the system shall keep the bare task id unchanged in run state keys, `--task` CLI values, evidence `taskId` fields, `SDW_TASK_ID`, and prompt/evidence filenames.
- AC289: When the Step 3 artifact renders a Context Prompt heading for a numerically-prefixed spec slug, the system shall use the same `<specNumber>-<taskId>` identifier as the dispatched prompt.
- AC290: The system shall pin the rendering with regression tests covering a numeric-prefixed slug, a slug without a numeric prefix, and unchanged canonical identity surfaces.
- AC291: The general system shall producers: `renderTaskPrompt` (`skills/sdw-run/scripts/implementation_runner.cjs`) for test-author, implementation, and refine/second-pass task prompts; `writeStep3Artifact` (`skills/sdw-run/scripts/artifact_writer.cjs`) for Step 3 artifact Context Prompt headings.
- AC292: The general system shall consumers: workers and hosts reading prompt files (display only); run state `taskStates` keyed by canonical task id; `task finish --task <id>` CLI; evidence validator `taskId`; prompt/evidence filename builders; `SDW_TASK_ID` environment. All consumers keep the bare canonical id.
- AC293: The general system shall ordering keys: n/a because the displayed identifier is a pure derivation from `specSlug` plus `task.id` at render time; no timestamps, mtimes, or sequence fields participate.
- AC294: The general system shall legacy data: prompt files and artifacts already rendered on disk keep their current bare-id rendering; only newly rendered prompts and artifacts change. In-flight runs are unaffected because canonical ids do not change.
- AC295: The general system shall multi-attempt and failure-after-success sequences: re-dispatch and refine second-pass renders derive the identical prefixed identifier deterministically from the same slug and task id; a failed render writes nothing, matching current behavior.
- AC296: When an adapter name is given as a canonical id or a registered alias (`agy`, `antigravity`, `dsh`, `deepseek-harness`, `muse`, `meta-muse`, `grok`, `cursor`, `cursor-cli`, `cursor-sdk`, `cursor-sdk-engine`, `opencode`, `opencode2`, `claude`, `claude-code`, `unknown`, `generic`), the system shall resolve it to the documented canonical adapter.
- AC297: When only the markers of one adapter are present, the system shall detect that adapter, with a per-adapter test setting only those markers.
- AC298: When markers of more than one adapter match, the system shall resolve the winner by the documented precedence order and diagnostics shall name every matching adapter and marker.
- AC299: When no adapter markers match, the system shall resolve to `generic` and diagnostics shall list the inspected markers.
- AC300: When harness diagnostics are requested for a task context, the system shall name the resolved adapter, the matched marker (or none), and the emitted dispatch command.
- AC301: The system shall drive `VALID_ADAPTERS` and the `harness.adapter` config schema enum from the one registry, so no adapter id or alias exists in one place but not another.
- AC302: The general system shall producers: the adapter registry in `skills/sdw-run/scripts/harness_adapters.cjs` is the single producer of canonical ids, aliases, markers, and precedence; the `harness.adapter` enum in `skills/sdw-config/references/config.schema.json`, its mirror `.sdw/config.schema.json`, and `DEFAULT_SCHEMA` in `skills/sdw-config/scripts/sdw_config.cjs` derive from it. The protocol doc section 11 (`skills/sdw-run/references/orchestrator_protocol.md`) describes the same table.
- AC303: The general system shall consumers: `detectHarness`, `formatDispatch`, and `formatConfirmation` in `harness_adapters.cjs`; `sdw-run` dispatch envelope emission; `sdw-config` validation of `harness.adapter`; `tests/sdw_harness_adapters.test.cjs`.
- AC304: The general system shall ordering keys: the documented precedence list is a total order over canonical adapters, so collisions never tie; detection is a pure function of the passed env object and homedir, never of process state beyond defaults.
- AC305: The general system shall invariants touched (retro hint): One registry drives `VALID_ADAPTERS`, detection, emission, schema enum, and diagnostics; canonical ids antigravity/claude-code/opencode/cursor/dsh/generic and their command shapes are preserved.
- AC306: When `sdw-project bootstrap` or `update` folds an implemented specification, the system shall capture its requirements, acceptance criteria (including invariants and failure cases), config keys, interfaces, and named target files, and shall rewrite them as clean current-state detail with supersession applied.
- AC307: When folding, the system shall cross-check delivered code evidence for concrete surfaces (exposed interfaces, config keys actually read, existing files/modules, exit codes), shall report spec-vs-code discrepancies through `check` instead of silently folding contradictory detail, and shall not fold code-only behavior with no implemented specification as a feature.
- AC308: The generated constitution descriptive content shall stand alone with original specification files absent: it shall contain no copied spec passages and no references to original spec files needed for reconstruction (ledger and Delivered-features history rows excepted).
- AC309: The system shall include the reconstructive sections that apply (architecture/stack, business rules, features/behavior, data/state, interfaces, configuration, constraints, vocabulary) in each constitution area and in the project-level architecture content, and `check` shall warn when a required section is missing or placeholder-only.
- AC310: The system shall express binding behavior and observable contracts as requirements in generated reverse-specs, and the system shall express the current stack as the replaceable choice recorded by the architecture content.
- AC311: When `sdw-project check` runs without `--strict`, the system shall report missing reconstructive sections as warnings that do not fail the command; when `check` runs with `--strict`, the system shall fail the command on missing reconstructive sections.
- AC312: The system shall keep all writes atomic, Node.js standard-library-only, and inside the project root, and `sdw-spec` scanners shall never mistake `reverse- output for real specifications.
- AC313: The general system shall producers: `sdw-project bootstrap`/`update` folding in `skills/sdw-project/scripts/sdw_project.cjs` (spec files via registry order, delivered code as concrete-surface evidence) writes `constitution.md` router plus area subfiles under `constitution.areasDir`; the `sdw-ship-pr` constitution hook invokes `update` at delivery when `constitution.enabled` is true.
- AC314: The general system shall consumers: human readers rebuilding from the bundle alone; sibling spec 00135 (`reverse-specs`, bundle-only reader); `sdw-project check` completeness/drift reporting. `sdw-spec` scanning of `{specsDir}` must keep treating `constitution/` content as non-specification material.
- AC315: The general system shall ordering keys: specs fold in registry order; supersession is incremental via the ledger `Area` column and per-area `synthesized-through` marker — newest folded truth wins and stale detail is rewritten, never accumulated historically.
- AC316: The general system shall legacy data: pre-00134 constitutions (Summary-lead prose, capped fallback paragraphs) remain readable; missing reconstructive sections surface as `check` warnings (not failures) until the next `update` enriches the area. Split (`splitLines`) and inline modes both carry the new sections.
- AC317: The general system shall multi-attempt and failure-after-success sequences: `bootstrap`/`update` reruns are idempotent for identical inputs (existing guarantees); a failed fold must not partially rewrite an area (atomic writes per AC7); `check` is read-only.
- AC318: The general system shall invariants touched (retro hint): Constitution descriptive content stands alone (no copied passages, no reconstruction-needed references to original specs); code evidence concretes surfaces but never originates features (00089 AC8 narrowed, not dropped).
- AC319: When `sdw-project reverse-specs` runs, the system shall read only the constitution bundle (router file plus its linked files inside the constitution directory, in split or inline mode) and shall not read original specification files, the spec registry, or product code.
- AC320: The system shall write only under `{areasDir}/reverse-specs` with locally numbered files, shall never overwrite original specifications or ``, shall refuse a non-empty output directory without `--force` leaving existing files untouched, and with `--force` shall replace the whole directory.
- AC321: The system shall generate one reverse-spec per constitution area in router order, plus one project-level architecture spec first when project-level architecture content exists.
- AC322: The system shall generate each reverse-spec as a self-contained current-state specification valid in `sdw-spec` authoring mode, with no references to original spec files and only neutral constitution provenance metadata.
- AC323: When constitution detail needed for a spec is missing or a constitution link is broken, the system shall report it and mark the gap in the output, continuing from the readable remainder; when the router file is missing or unreadable, the system shall fail non-zero and write nothing.
- AC324: While `constitution.enabled` is not `true`, the system shall make `reverse-specs` exit `0` writing nothing, and the system shall never invoke `reverse-specs` automatically as part of a delivery hook.
- AC325: When a fixture removes original specs and code after enriched bootstrap (00134), the system shall generate reverse-specs from the constitution bundle alone such that every generated spec passes `validate_spec.cjs --mode=authoring` with superseded behavior absent.
- AC326: The general system shall producers: `sdw-project reverse-specs` in `skills/sdw-project/scripts/sdw_project.cjs` is the only producer, writing `{areasDir}/reverse- its input producer is 00134's enriched constitution bundle (`constitution.file` router + linked area/related files).
- AC327: The general system shall consumers: human experimenters only. `sdw-spec` validate/sync/list scanning of `{specsDir}` must ignore the `constitution/reverse- subtree; `sdw-run` spec ingestion must never select a reverse-spec as a real specification.
- AC328: The general system shall ordering keys: router area order determines numbering (`00001` = project architecture spec when present, then areas in router order); numbering is a pure function of bundle content, so identical bundles produce identical numbering.
- AC329: The general system shall legacy data: pre-00134 constitutions (summary-only prose) still convert; missing detail surfaces as marked gaps per AC6 rather than failure. Inline (unsplit) bundles convert from the router file alone.
- AC330: The general system shall multi-attempt and failure-after-success sequences: a repeated run without `--force` refuses untouched; `--force` generation builds off to the side and swaps only on success, so a failed forced regeneration leaves the previous directory intact; failure-after-success in the bundle read (broken link) degrades to marked gaps, never to silent omission.
- AC331: The general system shall invariants touched (retro hint): Reverse-specs reading is bundle-only (never specs, registry, or code); writes are fenced to `reverse- and never touch originals or ``.
- AC332: The system shall map the `gh pr checks --json` bucket values `pass`, `fail`, `pending`, `skipping`, and `cancel` explicitly in terminal-state detection.
- AC333: If a check rollup projection is empty or malformed, then the wait shall fail with a clear error after a bounded number of retries instead of waiting indefinitely.
- AC334: When a wait fails on an unparseable or empty rollup, the system shall attach the raw output without suppressing stderr.
- AC335: While waiting in native-watch or bounded-poll mode, the system shall bound attempts and timeout and shall emit segmented progress logging.
- AC336: When the regression test runs against an empty or bucket-missing rollup, the wait shall terminate with a clear error instead of looping.
- AC337: The general system shall producers: `gh` (via `skills/sdw-spec/scripts/providers/github.cjs` check queries) produces name/state/bucket/link rows; documented manual wait recipes in skill docs produce the same projections by hand.
- AC338: The general system shall consumers: `sdw-ship-pr` convergence and merge-settle waits, and any operator following the documented manual wait recipe.
- AC339: The general system shall ordering keys: retry budget and poll interval bound the wait; check rows have no ordering significance, only terminal-state membership per bucket value.
- AC340: The general system shall legacy data: `gh` versions lacking `pr checks --json` keep the existing fallback paths (spec 00128); their parsed output must still feed the same bounded terminal detection.
- AC341: The general system shall multi-attempt and failure-after-success sequences: retries are bounded and progress-logged (00132 contract); a failure after an earlier successful poll is reported as an error state, never silently resumed as pending.
- AC342: When each of the eight remaining trap slugs is verified, the system shall record a falsified or confirmed verdict with current code or test evidence.
- AC343: If a trap describes a defect already fixed in code, then the system shall forget the trap by soft-archive only after its verification verdict passes.
- AC344: If a trap describes a defect still live in code, then the system shall link a covering fix specification or issue and shall not forget the trap before that fix delivers.
- AC345: While spec 00137 has not landed, the system shall keep `gh-pr-checks-wait-empty-bucket-loop` active and shall exclude it from removal.
- AC346: When cleanup completes, the system shall show in an active-trap rank listing none of the verified slugs active, except the gated `gh-pr-checks-wait-empty-bucket-loop` row.
- AC347: The general system shall producers: current code on `develop` and its tests are the evidence producers; `memo forget` soft-archive is the only removal producer, routed through `sdw-memory` once spec 00141 lands.
- AC348: The general system shall consumers: `memo bootstrap` and `sdw-memory query` consumers stop receiving retired traps; future specs under 00141 reconcile their own lists.
- AC349: The general system shall ordering keys: per-trap order is mandatory: verify first, fix if live, only then forget; the gated gh row additionally orders after spec 00137 delivery.
- AC350: The general system shall legacy data: the 17 traps archived at filing time stay archived and are out of scope here; archived records are soft-archived and reversible, never purged.
- AC351: The general system shall multi-attempt and failure-after-success sequences: a verification that fails or a fix that regresses leaves the trap active for the next attempt; no partial bulk removal is performed.
- AC352: The general system shall a trap whose defect reproduces on current code: expect the trap to stay active with a linked fix, not removal.
- AC353: The general system shall the gated gh trap before spec 00137 lands: expect it to remain active.
- AC354: The general system shall a rank listing still showing a forgotten slug: expect cleanup to be reported incomplete.
- AC355: While `verification.testScope` resolves to `affected` and `runAllTests` is true, the system shall execute only the selected tests at every during-run gate wired by this foundation (Step 4, review-fix verification, sandbox promote) and shall record the selection manifest with per-test reasons, selected/total counts, and selector and execution durations.
- AC356: When the verification delta touches shared infrastructure, when the selection is empty while production files changed, when selection covers most of the suite, or when selection fails, the system shall run the full suite and record the named fallback reason.
- AC357: The general system shall `runAllTests: true` with `testScope: "affected"` and no `affectedTestCommand`: expect config check to fail naming `verification.affectedTestCommand` before any run starts.
- AC358: The Step 8 ship gate shall run the full suite exactly once under `runAllTests`, in both the internal and delegated configurations, regardless of `verification.testScope`.
- AC359: When `verification.testScope` is invalid, `affectedTestCommand` holds a non-string non-null value, or `runAllTests` is true with `testScope` resolving to `affected` and no `affectedTestCommand`, the `sdw-config check` command shall fail naming the offending key.
- AC360: The general system shall producers: `runVerificationGates` in `skills/sdw-run/scripts/sdw_run.cjs` is the single Step 4 gate producer, called from command mode, `task finish`, and `resume`; `state_manager.cjs` `createRunState` produces the `state.verification` snapshot; `implementation_runner.cjs` renders `skills/sdw-run/templates/test-discipline.md` into every task and fixer prompt. Foundation producers (ship-pr review-fix verification and sandbox promote) consume the 00152 selector and fallback plumbing.
- AC361: The general system shall consumers: all three producers consume the same `skills/sdw-run/scripts/test_selection.cjs` module and the same resolved config keys, resolved through `sdw-config` (`loadConfig`/`loadProjectConfig`), never through per-skill literals.
- AC362: The general system shall ordering keys: the recorded values are the resolved `verification.testScope`, the `affectedTestCommand` presence, and the `full-tests` override, snapshotted in run state at creation as `state.verification` following the `state.mode` turbo-lock precedent. Legacy run states without these fields read as `affected` with no override and resume normally. `runAllTests` stays read fresh from config at each.
- AC363: The general system shall multi-attempt and failure-after-success: the Step 4 fix-attempt loop re-runs selection on each attempt as the delta grows; a passed affected gate followed by a ship-time full failure halts delivery with the existing `recordBlockedGate` path; a widened-to-full fallback is a successful gate outcome with a recorded reason, never a silent pass.
- AC364: The general system shall shared infrastructure (v1 definition, spec-authored constant in the selector): package manifests and lockfiles, `.sdw/config.json`, test runners and harness configuration, shared test helpers, and entrypoints. Changing any of them widens to full.
- AC365: The general system shall broad selection: when the selected set exceeds a spec-authored fraction of the discovered suite, selection saves nothing and the gate runs full with `selection-too-broad`.
- AC366: The general system shall import graph: regex-level static parsing of `require()` and `import` specifiers over project files, reverse closure with spec-authored depth and fan-in caps; unparseable or dynamic specifiers widen the affected file's consumers conservatively (treat the file as shared when in doubt).
- AC367: The general system shall turbo: during-run gates use affected selection, Step 8 keeps its full run, and turbo still never waives tests; the `--full-tests` override (companion 00153) is orthogonal to turbo mode.
- AC368: The general system shall parallel DAG (issue #234): both features widen to full on the same fallbacks; whichever lands first owns the module, the other consumes it. No ordering dependency between the two deliveries beyond that shared module.
- AC369: The general system shall `testScope: "turbo"` in config: expect `sdw-config check` to exit non-zero naming `verification.testScope` and the allowed values, and no gate to run.
- AC370: The general system shall delta touching `package.json`: expect the Step 4 gate to run the full suite with `fallbackReason: "shared-delta"` recorded in gate output.
- AC371: The general system shall selector error (faulty git state): expect the gate to run the full suite with `fallbackReason: "selector-error"` and never to pass on an empty selection while production files changed.
- AC372: The general system shall absent `verification.testScope` in `.sdw/config.json`: expect an explicit announcement resolving it to `affected` rather than a silent default; explicit `testScope: "full"` expect today's full-suite behavior at every gate.
- AC373: The system shall never hand a test file to a worker prompt as a full-suite obligation; task and fixer prompts shall instruct focused checks for touched files only.
- AC374: The general system shall failure after success: a passed affected gate followed by a ship-time full-suite failure halts delivery through the existing `recordBlockedGate` path; a widened-to-full fallback is a successful gate outcome with a recorded reason, never a silent pass. A mismatched `--full-tests` on `resume` refuses before any state mutation, leaving the prior state intact across multi-attempt/resume sequences.
- AC375: While `enableTestingFeatures` is `false`, the system shall skip test gates exactly as today and shall not invoke the selector.
- AC376: The general system shall consumers: `implementation_runner.cjs` renders the rewritten worker prompt; `sdw_run.cjs` `resume`, dry-run, and banner read the `state.verification` snapshot; docs and the generated site read the updated skill/reference/README/FEATURES claims; foundation gate wiring consumes the config keys and `test_selection.cjs` without re-implementation here.
- AC377: The general system shall `--full-tests` override persists across fix attempts and resume, forcing full at Step 4 each time; it is orthogonal to turbo mode, and turbo runs keep full-at-ship semantics unchanged.
- AC378: The general system shall `enableTestingFeatures: false` with affected config and `--full-tests`: expect zero selector invocations and gates to keep the existing skipped reason with no selection announcement.
- AC379: The general system shall shared infrastructure, broad-selection, and import-graph caps stay spec-authored constants in the 00152 selector; this specification only reports the recorded fallback vocabulary (`full-mode`, `no-affected-command`, and selector-side reasons) in banner and dry-run output.
- AC380: The general system shall resume a run recorded without `--full-tests` while passing `--full-tests`: expect a non-zero exit, a refusal message naming the recorded value, and an unchanged run-state file.
- AC381: The general system shall rendered task or fixer prompt scan: fails if any prompt contains a full-suite-before-reporting instruction.
- AC382: The general system shall docs/site claim check: any document still stating that workers or during-run gates run the full suite fails the doc/site assertion.
- AC383: The general system shall absent `verification.testScope`: expect the resolution announcement naming `affected`; a silent unannounced default fails the test.
- AC384: The general system shall config with `enableTestingFeatures: false`: a selector invocation spy must observe zero calls and gates must retain the existing skipped reason.
- AC385: The general system shall `testScope: "full"` or a recorded `--full-tests` override: expect the full suite at Step 4 (fallback reason `full-mode` for the flag) instead of an affected subset.
- AC386: If `autoload-apply` targets a file with a semantic reference but no marker or a path escaping the project root, then the system shall refuse with a non-zero exit naming the reason and shall write nothing.
- AC387: The general system shall consumer `check` without a router reference: expect only the added warning with exit code and other findings unchanged, never an error-level failure.
- AC388: The canonical snippet text shall exist in exactly one place under `skills/sdw-config/`, `consumer_agents_setup.md` shall link to it instead of carrying a second copy, and the routing-protocol summary duplicated there shall be removed or reduced to a link to the router.
- AC389: The implementation shall update install documentation so the optional autoload step appears after `sdw-config init` and before `sdw-doctor check` in README Quickstart and section 5 `sdw-config` usage, the website install section, and the `FEATURES.md` `sdw-config` entry, and each mention shall state that skipping is supported.
- AC390: The system shall add the terms "harness instruction file" and "autoload block" to `GLOSSARY.md` and shall keep `sdw-config` Tier 1 within its 120-line budget and zero runtime dependencies (Node 22 standard library only).
- AC391: If skill descriptions change, then the system shall regenerate the website skills-data island with `node scripts/build-site.cjs` (never hand-edit it) and shall run `tests/sdw_site.test.cjs` and `tests/sdw_site_interactions.test.cjs` before delivery.
- AC392: The general system shall producers: `autoload-apply` from companion 00154 remains the only SDW producer of the marker block in a consumer instruction file; this split constrains its refusals and check visibility, and `sdw-config init` produces no instruction file. The single canonical snippet under `skills/sdw-config/` is the only source rendered by code and linked from docs.
- AC393: The general system shall consumers: consumer harnesses loading the instruction file, `sdw-config check` (warning only, exit unchanged), `sdw-config` skill placement flow, and install-doc readers. `sdw-router/references/consumer_agents_setup.md` consumes the snippet via a link rather than a copy.
- AC394: The general system shall ordering keys: refusal checks are deterministic (path containment against `--root`, semantic-vs-marker detection); check warning ordering stays deterministic with existing findings unchanged; documentation surfaces list the optional autoload step strictly after `sdw-config init` and before `sdw-doctor check`. No timestamp or mtime ordering is used.
- AC395: The general system shall legacy data: pre-existing semantic references with no marker (including this repo's `AGENTS.md` section 5-6 shape and manual snippets per spec 00003) are refused on apply and detected read-only; upstream mode stays silent in check; existing docs and glossary entries outside the named additions stay unchanged.
- AC396: The general system shall multi-attempt and failure-after-success sequences: every refusal exits non-zero, names the reason, and writes nothing, leaving targets unchanged after any earlier successful step; repeated refusal attempts remain side-effect-free; check warnings never alter exit code or other findings across runs; a changed mind re-runs placement in the companion flow and never transfers confirmation to another file.
- AC397: The general system shall apply targeting a semantic-only file, an absolute path, or a path escaping `--root`: expect non-zero exit naming the reason and the target file unchanged.
- AC398: The general system shall apply with an unknown flag: expect refusal, non-zero exit, nothing written.
- AC399: The general system shall user skips at confirmation: expect zero writes, verified by mtime/content snapshot, with the manual fallback named in one line.
- AC400: The general system shall upstream/canonical `check` (this repo): expect no `autoload-not-configured` warning because semantic references are detected.
- AC401: The general system shall skill description change without island regeneration: expect site tests to fail until `node scripts/build-site.cjs` is run; island must not be hand-edited.
- AC402: The general system shall apply in a root with no resolved skills: expect fail-closed refusal naming the cause, nothing written.
- AC403: The general system shall plan JSON shape instability across runs: expect a stable reported shape (`skillsRoot`, `skillsMode`, snippet, per-candidate fields) so the skill step can consume it deterministically.
- AC404: The general system shall user skips or declines at confirmation: expect zero writes, verified by mtime/content snapshot, with `consumer_agents_setup.md` named in one line.
- AC405: When `autoload-apply` runs with a confirmed project-relative file that has no marker and no semantic reference, the system shall insert the marker block after the first H1 (or at top) preserving all other content, or create the file minimally when absent.
- AC406: The general system shall multi-attempt and failure-after-success sequences: skip or decline at confirmation performs zero writes (pinned by mtime/content snapshot in tests); confirmation never transfers across files or positions, and a changed mind re-runs placement; `autoload-apply` twice is byte-identical on the second run (marker replacement), leaving the file unchanged after the first successful write. Refusal sequences.
- AC407: The general system shall producers: `autoload-apply` is the only SDW producer of the marker block in a consumer instruction file (invoked post-confirmation by the `sdw-config` skill flow), rendering the single canonical snippet owned under `skills/sdw-config/` (established by companion spec 00156); humans produce semantic (non-marker) references and hand-written rules, which are never rewritten by SDW; `sdw-config init`.
- AC408: The general system shall consumers: consumer harnesses loading the instruction file at session start (via the router reference); the post-apply verify step from companion spec 00156 (plan marker-once result, `sdw-router doctor`, one `route` probe), which consumes apply output naming file, action, and snippet paths used; `autoload-plan` duplicate detection (`marker` | `semantic` | `none` with line numbers)..
- AC409: The general system shall ordering keys: insertion position is after the first H1 (or top when no H1) for clean files, and the existing block body span for marker updates; candidate ranking and confirmation ordering belong to companion spec 00156. No timestamp or mtime ordering is used.
- AC410: The general system shall legacy data: pre-existing semantic references with no marker (including this repo's `AGENTS.md` section 5-6 shape and manual snippets placed per spec 00003 / `consumer_agents_setup.md`) are detected and reported read-only, never auto-edited; existing clean files keep all content outside the inserted block byte-for-byte; existing marker blocks keep everything outside the block untouched on update.
- AC411: The general system shall edge cases: already-configured semantic text is report-only; duplicate references across files warn and recommend one primary file (companion spec 00156); no candidate present suggests root `AGENTS.md` or the user-named harness file; conflicting `AGENTS.md`/`CLAUDE.md` recommends the current-harness match and notes the other as a manual mirror; monorepo roots are governed by the `--root`.
- AC412: The general system shall apply rerun on a marker file: expect a byte-identical second run, not an accumulated second block.
- AC413: The general system shall existing clean file with content before and after the insertion position: bytes outside the inserted block must remain identical; any drift fails the fixture.
- AC414: The general system shall plan on a file with semantic references only: expect that file reported as `semantic` (not proposed for a second block), with fixture contents and mtimes unchanged (companion spec 00156 behavior); refusal behavior belongs to companion spec 00155.
- AC415: The general system shall missing nested target (such as `.cursor/rules/x.mdc`): expect the file created minimally with parent directories under root only, never outside `--root`.
- AC416: The general system shall missing nested target whose parent directories would fall outside `--root`: escaping-path refusal belongs to companion spec 00155 and is not asserted in this split.
- AC417: The system shall resolve absent `turboGuardrailMaxAcs` and `turboGuardrailMaxTargetFiles` to 15 and 6, so batch `auto` and single-run `--turbo` keep today's behavior.
- AC418: When `turboGuardrailMaxAcs` and `turboGuardrailMaxTargetFiles` are configured, the system shall delegate batch `auto` items within the configured limits to turbo, fall back to full beyond them, and refuse unforced single-run `--turbo` beyond them with a remedy message naming the configured values.
- AC419: While a forced turbo path is active (`turboBatch: on`, batch `--turbo`, or `--turbo-forced`), the system shall bypass the guardrail and record the counts and configured limits as a bypassed warning.
- AC420: If a guardrail limit is not a non-negative integer, then the system shall fail `sdw-config check` and batch start with an error naming the offending key and delegate nothing.
- AC421: The general system shall producers: `.sdw/config.json` (human-edited source), `DEFAULT_CONFIG` / `DEFAULT_SCHEMA` in `skills/sdw-config/scripts/sdw_config.cjs` (single default authority), `resolveTurboGuardrailLimits` (single resolution path), the local reader in `batch_queue.cjs` (batch start validation), and `loadProjectConfig` in `sdw_run.cjs` (merged config plus the degraded-branch mirror). Companion later adds the manifest `policy` snapshot as a batch-lifetime producer.
- AC422: The general system shall consumers: `resolveBatchTurboDecision` in `batch_queue.cjs` (batch `auto` fits check and `on` / CLI forcing), `turboGuardrailVerdict` and its Step 3 callers in `sdw_run.cjs` (auto-fallback, unforced refusal, forced bypassed warning), the dry-run preliminary verdict, and `sdw-config check` validation.
- AC423: The general system shall ordering keys: the CLI `--turbo` switch outranks `turboBatch` exactly as today; in this split the limits come only from config, and companion makes the manifest `policy` snapshot authoritative for the life of a batch, with the snapshot outranking live config. No timestamp or mtime participates.
- AC424: The general system shall legacy data: a manifest `policy` without the limit fields resumes on 15 / 6; a run state without recorded limit fields stays readable because no schema requires them; legacy values are never rewritten into old manifests or states.
- AC425: The general system shall multi-attempt and failure-after-success: an invalid config aborts batch start before any delegation; a failed `sdw-config check` mutates nothing; a turbo item that exceeds the guardrail at Step 3 finalizes to full (`auto-fallback`) and continues; a forced item records the bypassed warning and continues; a config edit mid-batch applies to the next batch.
- AC426: The general system shall `turboGuardrailMaxAcs: -1` (or `turboGuardrailMaxTargetFiles: -1`): expect `sdw-config check` to exit non-zero naming the key, and batch start to fail closed naming the key with nothing delegated.
- AC427: The general system shall `turboGuardrailMaxAcs: "15"` (string): expect the same rejection, naming the key as the wrong type.
- AC428: The general system shall `turboGuardrailMaxAcs: 0`: expect the documented zero policy to apply (allowed means no positive-AC `auto` item fits and unforced `--turbo` refuses; clamped means the resolved value is 1), with a test pinning the chosen behavior.
- AC429: The general system shall invalid limit plus batch `--turbo`: expect batch start to still fail closed naming the key, because the forced switch does not bypass config validation.
- AC430: The general system shall absent keys with a 16-AC item: expect full under batch `auto` and refusal for unforced single-run `--turbo`, both on the 15 / 6 defaults.
- AC431: While a batch runs from a manifest, the system shall apply the limits snapshotted at creation, ignore mid-batch config edits, and resume legacy manifests without the fields on the default limits.
- AC432: The system shall record the resolved limits in each item's `modeDecision` and in run state beside the recorded acceptance-criterion and target-file counts.
- AC433: When the guardrail limits become configurable, the system shall document them in `skills/sdw-batch/SKILL.md`, `skills/sdw-batch/references/batch_protocol.md`, the `skills/sdw-run` turbo docs, `FEATURES.md`, and `docs/index.html` with the skills-data island regenerated by `node scripts/build-site.cjs`.
- AC434: The system shall cover defaults, configured limits, invalid values, snapshot/resume, and legacy-manifest resume in `tests/sdw_batch_turbo.test.cjs`, `tests/sdw_run_turbo.test.cjs`, and the site tests.
- AC435: The general system shall producers: the batch local reader in `batch_queue.cjs` (manifest `policy` snapshot and per-item `modeDecision`) and the Step 3 turbo block in `sdw_run.cjs` (step output and `state.turboFallback`). Companion produces the resolved limit values; this split never produces a second default.
- AC436: The general system shall consumers: `resolveBatchTurboDecision` (batch `auto` selection and forced modes), the batch status renderer, the dry-run plan, the Step 3 guardrail branches (auto-fallback, unforced refusal, forced bypass), and the documentation listed in AC3.
- AC437: The general system shall ordering keys: the manifest `policy` snapshot taken at batch creation is authoritative for the life of the batch; the CLI `--turbo` switch outranks the snapshot, and the snapshot outranks live config. Each item's `modeDecision` is written before delegation and reused verbatim on resume, then finalized with post-run counts. No timestamp or mtime.
- AC438: The general system shall multi-attempt and failure-after-success: a turbo item that exceeds the guardrail at Step 3 finalizes `modeDecision` to `auto-fallback` and continues full; a resumed item keeps the recorded decision and never recomputes from edited config; a config edit mid-batch applies to the next batch only; a failed run followed by resume reuses the manifest.
- AC439: The general system shall legacy manifest without limit fields plus an edited config: expect resume to keep the 15 / 6 defaults, not the edited values.
- AC440: The general system shall manifest created with 20 / 4, then config edited to 5 / 1 mid-batch: expect the remaining items to keep 20 / 4.
- AC441: The general system shall a resumed item that already has `modeDecision`: expect the recorded limits to be reused verbatim, never recomputed from live config.
- AC442: The general system shall an `auto` item that exceeds the guardrail after Step 2: expect `modeDecision` finalized to `auto-fallback` with the applied limits retained, and the queue to continue full rather than halt.
- AC443: The general system shall a run state written before this change (no `acLimit` / `targetFileLimit`): expect it to stay readable and resume without recomputation or rewrite.
- AC444: The general system shall a document that still says "15 ACs and 6 files" without the config keys, or a hand-edited island: expect the docs/site assertion or the build-site consistency check to fail.
- AC445: The general system shall invalid configured limits: expect batch start to fail closed naming the key through companion validation; this split asserts the failure surfaces but adds no validation of its own.
- AC446: The general system shall configuration defaults resolve deterministically when keys are absent; explicit configured values are preserved.
- AC447: The general system shall run state is file-based under `.sdw/state/` and remains portable across harnesses.
- AC448: The general system shall branching presets and integration lanes are configuration-driven; protected branches are never deleted.
- AC449: The general system shall conformance scoring uses an LLM judge fenced to acceptance criteria plus diff; `scoreMin` defaults to 9.
- AC450: The general system shall new/generated configs (sdw-config init/seed/sync defaults, schema defaults, doctor defaults) shall default `scoreMin` to `9`.
- AC451: The general system shall code fallbacks used when `scoreMin` is absent (sdw-run settings/scoring, sandbox threshold, sdw-ship-pr run-state gate) shall resolve to `9`.
- AC452: The general system shall an explicitly configured `scoreMin` (including `8`, `4`, or `7`) shall be preserved and enforced as-is; validation remains integer 0–10; `sync` shall not overwrite an explicit non-default value. Existing consumer configs that explicitly set `8` are *not* force-migrated; they stay `8` until edited (document this in the spec Notes).
- AC453: The general system shall this repository's `.sdw/config.json` shall set `"scoreMin": 9`.
- AC454: The general system shall all default mentions in README, GLOSSARY, FEATURES, WS-SKILLS, skill docs/protocols, docs/llms.txt, and docs/index.html (including regenerated skills-data island) shall state `9`/`9/10` consistently, with no remaining "default 8" claims outside historical spec records.
- AC455: The general system shall updated tests shall assert the new default; full suite (`npm test` on Node 22) passes.
- AC456: The general system shall parallel DAG work (issue #234) and this optimization are independent features, but they share the delta/fallback plumbing: whichever lands first defines the module the other reuses. This foundation owns `test_selection.cjs` for split.
- AC457: The general system shall complete the affected-file test selection feature for issue #235 by finishing the worker-prompt, run-state/`--full-tests`, and documentation surfaces left after the foundation split (companion spec 00152).
- AC458: The general system shall the foundation split (00152) adds the config keys, the selection module, and the during-run gate wiring. The feature is still incomplete while worker prompts tell every task and fixer to run the full suite before reporting, while absent verification config behaves without an announcement, while a run has no per-run way to.
- AC459: The general system shall with `enableTestingFeatures: false`, test gates are skipped exactly as today and the selector is not invoked.
- AC460: The general system shall run banner, `--dry-run`, skill docs, README/FEATURES claims, and the generated site reflect the affected-during-run, full-at-ship behavior.
- AC461: The general system shall in scope, split from parent spec 00151 as its AC6-AC9 (renumbered AC1-AC4 in Part 2 with an explicit parent mapping): the worker prompt rewrite in `skills/sdw-run/templates/test-discipline.md` and the matching paragraph in `skills/sdw-run/references/orchestrator_protocol.md`; the run-state snapshot of resolved `verification.testScope`, `affectedTestCommand` presence, and the `--full-tests` override; `--full-tests` parsing, Step 4 forcing, `resume` mismatch refusal,.
- AC462: The general system shall user-visible change: A consumer whose file already carries a hand-written router reference or whose apply target escapes the project root gets a clear non-zero refusal and no writes; `sdw-config check` warns `autoload-not-configured` with an optional remediation without changing exit behavior; README, website, and `FEATURES.md` show the optional autoload step between `init` and.
- AC463: The general system shall scope: Parent acceptance criteria AC8 through AC13, renumbered locally as AC1 through AC6: (AC1 / parent AC8) `autoload-apply` refusals for semantic-reference-no-marker and root-escaping paths (plus absolute, unknown-flag, and unresolved-skills refusal cases already required by the apply contract) with a non-zero exit naming the reason and no writes; (AC2 / parent AC9) `sdw-config.
- AC464: The general system shall the parent specification (00159, issue #232) makes `turboGuardrailMaxAcs` and `turboGuardrailMaxTargetFiles` configurable. Configurability alone is not enough: a batch manifest is long-lived, so a config edit while it runs would silently change the guardrail for later items unless the resolved limits are snapshotted at creation; a run state that records only AC and.
- AC465: The general system shall `skills/sdw-batch/SKILL.md`, `skills/sdw-batch/references/batch_protocol.md`, the `skills/sdw-run` turbo documentation, `FEATURES.md`, and the generated site describe the configurable limits, their defaults, and the snapshot rule.
- AC466: The general system shall persists `.sdw/config.json`, `.sdw/config.schema.json`, `.sdw/state/` run and batch state, and step artifacts; defaults resolve when keys are absent.
- AC467: The general system shall node.js >=22.20.0 <23 with CommonJS `.cjs` modules and standard-library APIs only.
- AC468: The general system shall zero runtime npm dependencies and portable paths inside the project root.
- AC469: The general system shall general: product area documented in the Product Constitution.
- AC470: The general system shall current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- AC471: The general system shall binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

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
