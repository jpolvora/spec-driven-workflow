# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00190-us-301-fix-sdw-run-generated-task-promp
- **Run ID:** run-1797581501853-00190-us-301-fix-sdw-run-gener
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-18T08:11:52.437Z

## Harness Reload

- **Previous Slug:** 00189-us-300-fix-sdw-run-task-prompt-evidence
- **Changed Files:**
  - `skills/sdw-run/scripts/implementation_runner.cjs`
  - `skills/sdw-run/templates/evidence-notes.md`
- **At Head:** 80acb07c2884842861b37aa2a0220e34519363d8

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Generated task prompts shall agree with the dispatch mode they were rendered for: in subagent mode the prompt shall not instruct the worker to run `task finish`; the host owns submission. The prompt must be internally consistent and executable exactly as written without a parent override.
- **Test Plan:** Worker follows a subagent prompt that still contains a runnable finish command: mitigated by AC1; the regression test asserts the command's absence from worker-addressed sections.
- **Target Files:**
  - `skills/sdw-run/SKILL.md`
  - `tests/sdw_run_evidence_schema.test.cjs`
  - `skills/sdw-run/scripts/implementation_runner.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `tests/sdw_run_implementation.test.cjs`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-spec/scripts/validate_spec.cjs`

## Refined Spec Snapshot

```markdown
---
id: "301"
slug: 00190-us-301-fix-sdw-run-generated-task-promp
title: "fix(sdw-run): generated task prompts contradict subagent finish ownership (Finish Command tells worker to run task finish, host owns submission)"
source: github
sourceIssue: 301
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/301
type: feature
status: draft
specDate: 2026-12-18
---

# fix(sdw-run): generated task prompts contradict subagent finish ownership (Finish Command tells worker to run task finish, host owns submission)

### Goal

Generated task prompts shall agree with the dispatch mode they were rendered for: in subagent mode the prompt shall not instruct the worker to run `task finish`; the host owns submission. The prompt must be internally consistent and executable exactly as written without a parent override.

### Why

Verified during run `run-1797574158966-00188-us-299-fix-sdw-project-r` (spec 00188, 2026-12-18), where the dispatched implementation worker stopped to reconcile a contradiction before writing any code:

- The worker's dispatch instruction (from the host) said: execute the prompt file exactly as written, write the evidence JSON, and "Do NOT run `task finish`, do NOT commit". The worker noted the conflict verbatim: the prompt file's Finish Command says to run task finish, the parent instruction says not to, and it resolved by parent priority. Correct outcome, but only because this host added an override the prompt contract does not guarantee.
- The generated prompt contradicts itself, independent of the host: its Report Contract says "Reply to the parent agent with a compact report" and "the parent will abandon and re-dispatch", yet its final `## Finish Command` section (prompt line 148) instructs whoever reads it: "Run this once the evidence file exists" followed by the `task finish` command for that task.
- The protocol assigns submission to the host in subagent mode: "The host agent spawns one worker per envelope, waits for its report, and submits `task finish`" (`skills/sdw-run/references/orchestrator_protocol.md:148`; same rule in `skills/sdw-run/SKILL.md` Step 4). The `task next` envelope output also tells the host when the worker reports back, submit its evidence. Three artifacts, two owners.
- Root cause: the Finish Command section is emitted unconditionally for every rendered task prompt (`skills/sdw-run/scripts/implementation_runner.cjs:340`). Both call sites render through the same path with no execution-mode signal: command-mode dispatch (`skills/sdw-run/scripts/sdw_run.cjs:2750`, immediately followed by `executeTaskCommand`) and subagent-mode dispatch (`sdw_run.cjs:4896`, `task next`). Neither passes a finish-ownership or mode option, so the subagent prompt inherits command-mode-shaped instructions.
- Impact if a worker obeys the prompt over the host: double submission (host `task finish` then fails on an already-accepted task), a checkpoint created before host corroboration of the worker report, stale evidence if the worker edits after finishing, and loss of host-controlled finish ordering in parallel waves (integration is serialized cherry-pick in finish-invocation order). Impact when the worker obeys the host: every dispatched worker burns reasoning on an avoidable contradiction, and less careful workers may still follow the prompt.
- Same defect family as the closed `tests[]` schema omission (#101, pinned by `tests/sdw_run_evidence_schema.test.cjs`) and the open evidence-schema field omission (#300): the generated prompt is the worker's sole brief, so every contract statement in it must be mode-accurate.

### User-visible change

- Subagent-mode task prompts end with a submission section stating the parent/host submits `task finish` from the evidence path after the worker report, and explicitly instructing the worker not to run it.
- Command-mode task prompts match the audited command-mode contract (see Human-owned decisions): either a retained Finish Command with a documented reason the subprocess must submit, or the same host/CLI-submits wording if corroboration reads evidence directly.
- Host flow is unchanged: spawn per envelope, wait for report, submit `task finish` once, checkpoint exactly once.

### Scope

- Mode-aware Finish section rendering in `skills/sdw-run/scripts/implementation_runner.cjs` (`renderTaskPrompt`, Finish Command emitted around line 340) plus an explicit mode/ownership option at both call sites in `skills/sdw-run/scripts/sdw_run.cjs` (command dispatch around line 2750, subagent dispatch around line 4896).
- Contract tests pinning per-mode prompt text in `tests/sdw_run_implementation.test.cjs` (which currently asserts `## Finish Command` presence around line 146) and `tests/sdw_run_evidence_schema.test.cjs`.
- Documentation clarification in `skills/sdw-run/references/orchestrator_protocol.md` section 6 only if the command-mode audit changes the stated contract.

### Out of scope

| Feature | Reason |
|---|---|
| Changing who submits in subagent mode | Host submission is the protocol contract; the prompt must catch up to it |
| Changing checkpoint, corroboration, or wave-integration semantics | Verified working; only prompt wording/ownership signaling changes |
| The evidence-schema field audit | Tracked separately in #300; this issue covers submitter instruction consistency |
| Host dispatch messages | Envelopes already state host submission correctly; no envelope change needed |

### Human-owned decisions

- Command-mode ownership: refinement must first audit the command execution path (`executeTaskCommand` corroboration in `sdw_run.cjs` after line 2750). Preferred default: if the CLI corroborates from the evidence file on subprocess exit without needing the subprocess to have run `task finish`, command prompts get the same do-not-run wording with the CLI named as submitter; retain the explicit Finish Command only if audit proves the subprocess submission is load-bearing, and document why in the protocol.
- Section naming: preferred default is to keep a terminal submission section in both modes (name may stay `## Finish Command` only where a command is actually addressed to the reader; subagent prompts should not present a runnable command under that heading).

## Implementation Plan

### Prior Work Sweep

Reviewed the task-1-impl prompt for run `run-1797574158966-00188-us-299-fix-sdw-project-r` (Report Contract lines 140-146, Finish Command line 148), schema/prompt generation in `skills/sdw-run/scripts/implementation_runner.cjs` (renderTaskPrompt line 102, Finish Command line 340), both render call sites in `skills/sdw-run/scripts/sdw_run.cjs` (lines 2750 and 4896), `orchestrator_protocol.md:148` and `SKILL.md` Step 4 host-submission rules, `tests/sdw_run_implementation.test.cjs:146` (`## Finish Command` assertion), and closed #101 / open #300 for the schema-contract family. No open duplicate for finish ownership (searched 2026-12-18).

### Steps

1. Audit command-mode ownership: trace `executeTaskCommand` and post-exit corroboration to determine whether a command-mode subprocess must run `task finish` itself or the CLI accepts from the evidence file; do not assume subprocess submission is load-bearing.
   Done when: the owning submitter per mode is stated from code evidence and recorded in this spec, with file/line references.
2. Thread mode/ownership through rendering: add an explicit option from both `sdw_run.cjs` call sites into `renderTaskPrompt`; render the terminal submission section per audited ownership (subagent mode: parent submits, worker must not run `task finish`; command mode: per step 1 outcome).
   Done when: generated subagent prompts contain no instruction for the worker to run `task finish`, and command prompts match the audited contract.
3. Pin per-mode contracts with tests: update the current `## Finish Command` expectation to be mode-aware, add assertions that subagent prompts name the parent/host as submitter and never let the worker submit, and keep prompt-hash/determinism suites green (update pins only where wording intentionally changed).
   Done when: new/updated tests fail on current code for the subagent contradiction and pass after the fix.
4. Regression sweep: do not change host-submission flow (evidence plus host `task finish` checkpoint); turbo/refine/sandbox dispatch prompt paths stay unaffected except for the corrected ownership text.
   Done when: named suites and `npm test` pass on Node 22.

Exact files and symbols:

- `skills/sdw-run/scripts/implementation_runner.cjs` (`renderTaskPrompt` line 102, Finish Command emission around line 340)
- `skills/sdw-run/scripts/sdw_run.cjs` (render call sites around lines 2750 and 4896, command corroboration after 2750)
- `tests/sdw_run_implementation.test.cjs` (prompt shape assertions around lines 144-146)
- `tests/sdw_run_evidence_schema.test.cjs`
- `skills/sdw-run/references/orchestrator_protocol.md` (section 6 modes, only if the audit changes the stated contract)

### Acceptance Criteria

- AC1: The system shall not instruct a subagent-mode worker to run `task finish` in its generated prompt; the prompt shall state that the parent/host submits `task finish` from the evidence path after the worker report.
- AC2: The system shall render command-mode prompt submission instructions matching the audited command-mode contract, with the owning submitter named explicitly.
- AC3: The system shall keep generated prompts internally consistent: the Report Contract and the terminal submission section shall name the same submitter and the same next action.
- AC4: When a subagent worker writes evidence and reports, the host-submitted `task finish` shall accept and checkpoint exactly once, as today.
- AC5: The system shall keep prompt rendering deterministic per mode, and prompt-hash pin tests shall pass with pins updated only where the ownership wording intentionally changed.
- AC6: The system shall pass the full `npm test` suite on Node 22.

## Invariants & Edge Cases

- Producers: `renderTaskPrompt` in `skills/sdw-run/scripts/implementation_runner.cjs` is the only producer of the terminal submission section; no caller or test may hand-assemble that text.
- Consumers: both `skills/sdw-run/scripts/sdw_run.cjs` call sites (command dispatch near line 2750 and the `task next` subagent dispatch near line 4896) consume the same renderer, so the ownership signal must arrive as an explicit option rather than a mode guess inside the renderer.
- Ordering keys: finish-invocation order serializes parallel-wave cherry-pick integration; in subagent mode the host stays the single submitter so dispatch order remains the integration order.
- Legacy data: prompt files already written under `.sdw/state/**` by earlier runs keep their old unconditional section; they are historical artifacts and are never re-rendered or retro-edited, and no run resumes from them for submission.
- Multi-attempt sequences: an abandoned task re-dispatched later renders a fresh prompt; a failure-after-success sequence (worker wrote evidence, host already submitted) must stay a single accepted checkpoint, so the worker-addressed path must not be able to submit at all.
- The envelope instruction is "execute the prompt exactly as written"; therefore the prompt alone must never require a parent override to be safe to follow literally.
- Sandbox dispatch renders prompts with absolute paths through the same builder; ownership wording must compose with sandboxed evidence paths and `--root` flags without reintroducing a worker-addressed command in subagent mode.
- Refine-mode and turbo tasks render through the same path; their submission sections follow the same per-mode ownership rule.
- A checkpoint is created exactly once per accepted task; no mode may rely on double submission being harmless.

### Negative Scenarios

- Worker follows a subagent prompt that still contains a runnable finish command: mitigated by AC1; the regression test asserts the command's absence from worker-addressed sections.
- Command-mode audit finds subprocess submission is load-bearing: AC2 keeps the command there, and the protocol documents why command mode differs, instead of a blanket removal.
- Host submits finish twice (worker already submitted): today this errors on the second submit; after the fix the worker-addressed path cannot trigger it.

### Validation commands

```bash
node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00190-us-301-fix-sdw-run-generated-task-promp.md
node --test tests/sdw_run_implementation.test.cjs tests/sdw_run_evidence_schema.test.cjs
npm test
```

## Memory Reconciliation

- Consulted: the spec 00188 run state and its `task-1-impl` prompt (the contradiction evidence), `skills/sdw-run/references/orchestrator_protocol.md` section 6 host-submission contract, `skills/sdw-run/SKILL.md` Step 4, `tests/sdw_run_implementation.test.cjs` finish-command assertion, and the #101 / #300 schema-contract family. No prior vault trap or decision on finish ownership was provided to this authoring session.
- Fixed by this spec: the mode-owned submitter contract for generated task prompts (subagent mode: host submits and the worker is told not to; command mode: the audited contract), pinned by per-mode prompt tests.
- Not fixed: the evidence-schema field omission (#300) and any change to checkpoint, corroboration, or wave-integration semantics.
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.r
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
