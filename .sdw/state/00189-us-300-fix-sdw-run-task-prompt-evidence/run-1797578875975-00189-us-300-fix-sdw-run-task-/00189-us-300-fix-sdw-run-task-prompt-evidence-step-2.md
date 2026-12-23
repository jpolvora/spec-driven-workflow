# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00189-us-300-fix-sdw-run-task-prompt-evidence
- **Run ID:** run-1797578875975-00189-us-300-fix-sdw-run-task-
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-18T07:28:07.026Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| error_recovery | What strategy should be used when an unrecoverable failure occurs in a task? | (Recommended) Persist failure state to run state file and halt execution immediately | Recommended default |
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 2
- **Gaps Resolved:** 2

## Technical Blueprint

- **Architectural Approach:** Generated task prompts shall document every worker-actionable evidence field that `task finish` accepts, so a worker executing its prompt exactly as written cannot be rejected for an undisclosed field.
- **Test Plan:** Exact-file path left unaddressed without waiver: rejection names the path; task stays dispatched.
- **Target Files:**
  - `tests/sdw_00166_reverse_specs.test.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `tests/sdw_run_evidence_schema.test.cjs`
  - `skills/sdw-run/scripts/implementation_runner.cjs`
  - `skills/sdw-run/templates/evidence-notes.md`
  - `tests/sdw_run_implementation.test.cjs`
  - `skills/sdw-run/scripts/evidence_validator.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`

## Refined Spec Snapshot

```markdown
---
id: "300"
slug: 00189-us-300-fix-sdw-run-task-prompt-evidence
title: "fix(sdw-run): task prompt evidence schema omits exactFileWaivers and other task-finish fields workers need"
source: github
sourceIssue: 300
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/300
type: feature
status: draft
specDate: 2026-12-18
---

# fix(sdw-run): task prompt evidence schema omits exactFileWaivers and other task-finish fields workers need

### Goal

Generated task prompts shall document every worker-actionable evidence field that `task finish` accepts, so a worker executing its prompt exactly as written cannot be rejected for an undisclosed field.

### Why

Verified during run `run-1797574158966-00188-us-299-fix-sdw-project-r` (spec 00188, 2026-12-18):

- The test-author worker for `task-1-test` followed its prompt exactly and was rejected at `task finish` (exit 1): `Task "task-1-test" left Exact-files path(s) inside its write set unaddressed: tests/sdw_00166_reverse_specs.test.cjs. Change each path in this task or record a waiver with a non-empty reason (exactFileWaivers), then resubmit; the task stays dispatched.`
- The generated prompt's `## Evidence Schema` lists only `taskId`, `status`, `acIds`, `filesChanged`, `tests`, and `summary`. It never mentions `exactFileWaivers` (grep count 0 in both the test-author and implementation prompts of this run). The worker had to read `skills/sdw-run/scripts/sdw_run.cjs` source (`collectWaivers`, line 5458) to discover the accepted shapes, then a host follow-up round-trip amended the evidence. The worker flagged this explicitly: the prompt's schema block does not list the waiver field.
- The finish gate accepts waivers from three sources: `evidenceData.exactFileWaivers` and its alias `evidenceData.waivedExactFiles` (`sdw_run.cjs:5470-5471`, array of `{path|file, reason}` or a path-to-reason map), plus host-side Step 3 coverage waivers. The rejection message itself names `(exactFileWaivers)`, proving the field is intended for workers, yet the schema generator (`skills/sdw-run/scripts/implementation_runner.cjs:307`, `evidenceExample`) emits it nowhere; the only conditional field it knows is turbo `acEvidence`.
- Adjacent gap of the same class: the explicit no-change completion fields (`noChange`, `noChangeReason`, documented in `skills/sdw-run/references/orchestrator_protocol.md` line 184) are also absent from the prompt evidence schema (grep count 0). A worker that legitimately changed nothing has no in-prompt contract for the accepted path. Refinement should audit and confirm the full inventory rather than fixing only the waiver instance.
- Impact: wasted host/worker round-trips on compliant workers, and a perverse incentive to make token edits to exact files solely to satisfy the gate instead of recording an honest waiver. Turbo `acEvidence` already proves the conditional-schema pattern works; waiver and no-change fields simply never got the same treatment. Precedent: `tests/sdw_run_evidence_schema.test.cjs` exists because the prompt once omitted the required `tests[]` entry shape the same way.

### User-visible change

- Every generated task prompt's Evidence Schema lists `exactFileWaivers` with its accepted entry shape and when-to-use guidance (an exact-file path inside the fence intentionally left unchanged gets `{path, reason}` with a non-empty reason; never a token edit).
- A worker following only its prompt can submit finish-ready evidence the first time on waiver and no-change paths; no host follow-up or source reading is required.
- Exact-files coverage protection is unchanged: an unaddressed exact path with neither change nor waiver still rejects and names the path.

### Scope

- Evidence schema generation in `skills/sdw-run/scripts/implementation_runner.cjs` (schema example and notes) and `skills/sdw-run/templates/evidence-notes.md` if the notes bullets move there.
- An audit inventory of fields `task finish` and the evidence validator read from worker evidence versus fields the prompt schema documents, covering at least `exactFileWaivers`, `waivedExactFiles`, `noChange`/`noChangeReason`, and turbo `acEvidence`.
- Contract tests in `tests/sdw_run_evidence_schema.test.cjs` (and `tests/sdw_run_implementation.test.cjs` where prompt shape is asserted) pinning schema completeness for worker-actionable fields.
- Documentation sync in `skills/sdw-run/references/orchestrator_protocol.md` only if the documented evidence contract text changes.

### Out of scope

| Feature | Reason |
|---|---|
| Changing exact-files coverage semantics or thresholds | The gate works; only its worker-facing contract is incomplete |
| Changing waiver acceptance shapes | Array `{path, reason}` and map forms already work; the prompt should teach the canonical array form |
| Host-side Step 3 coverage waivers | Orchestrator-owned state, not worker evidence; must not be documented as worker fields |
| Weakening the unaddressed-exact-file rejection | Protection retained exactly as today |

### Human-owned decisions

- Canonical documented form: preferred default is the array form `exactFileWaivers: [{path, reason}]`; the `waivedExactFiles` alias stays accepted for compatibility but need not be taught in the prompt unless refinement decides otherwise.
- `noChange`/`noChangeReason` documentation: preferred default is conditional prompt guidance mirroring the turbo `acEvidence` pattern (documented when the completion path is eligible for the task), so workers attempting an honest no-change completion see the contract in their brief.
- Whether the schema-completeness test enumerates finish-read fields from source or from a maintained list: refinement chooses; the test must fail if a future finish-read worker field is added without prompt documentation.

## Implementation Plan

### Prior Work Sweep

Reviewed the task-1-test prompt and evidence for run `run-1797574158966-00188-us-299-fix-sdw-project-r`, schema generation in `skills/sdw-run/scripts/implementation_runner.cjs` (line 307 onward), waiver collection and rejection in `skills/sdw-run/scripts/sdw_run.cjs` (lines 5444-5496), turbo evidence validation in `skills/sdw-run/scripts/evidence_validator.cjs`, `tests/sdw_run_evidence_schema.test.cjs` (prior `tests[]` shape omission), and `orchestrator_protocol.md` line 184 (noChange contract). No tracker item covers prompt-schema omissions for waiver fields (searched 2026-12-18).

### Steps

1. Audit inventory: enumerate every field `task finish` and the evidence validator read from worker-supplied evidence, classify each as worker-actionable or host-only, and diff against the generated prompt schema; do not present host-only fields as worker evidence fields.
   Done when: the inventory is recorded in the spec/test comments and matches the code (at minimum: `exactFileWaivers`, `waivedExactFiles`, `noChange`, `noChangeReason`, `acEvidence`, `filesChanged`, `acIds`, `tests`, `summary`, `status`).
2. Extend schema generation: add the audited worker-actionable fields to the evidence example and notes with accepted shapes and when-to-use guidance, following the conditional pattern already used for turbo `acEvidence`; keep rendering deterministic and byte-identical for tasks where a field does not apply (no churn in prompts that cannot use the field, unless the schema block is intentionally universal).
   Done when: generated test-author and implementation prompts contain the waiver contract (and no-change contract if confirmed in step 1) with shape-accurate examples.
3. Pin the contract with tests: schema-completeness assertions in `tests/sdw_run_evidence_schema.test.cjs`, plus an end-to-end fixture where a task leaves an exact-file path unchanged, records a waiver exactly as the prompt documents, and `task finish` accepts; the fixture must not need a host amendment.
   Done when: the new tests fail on current code for the missing schema field and pass after the fix.
4. Regression sweep: existing prompt-shape, evidence, turbo, and implementation suites stay green, and an unaddressed exact file must not pass without a waiver; rejection still names the path.
   Done when: named suites and `npm test` pass on Node 22.

Exact files and symbols:

- `skills/sdw-run/scripts/implementation_runner.cjs` (evidence schema generation around line 307)
- `skills/sdw-run/templates/evidence-notes.md`
- `skills/sdw-run/scripts/sdw_run.cjs` (`collectWaivers` line 5458, waiver reads lines 5470-5471, rejection line 5495; read-only unless audit finds a shape mismatch)
- `skills/sdw-run/scripts/evidence_validator.cjs` (turbo `acEvidence` reading around line 404; read-only audit input)
- `tests/sdw_run_evidence_schema.test.cjs`
- `tests/sdw_run_implementation.test.cjs`
- `skills/sdw-run/references/orchestrator_protocol.md` (only if contract text changes)

### Acceptance Criteria

- AC1: The system shall document `exactFileWaivers` in every generated task prompt evidence schema, including the accepted entry shape and guidance to record a waiver with a non-empty reason for an exact-file path intentionally left unchanged.
- AC2: When a worker leaves an exact-file path inside its write set unchanged and records a waiver with a non-empty reason in the documented shape, the system shall accept the evidence at `task finish` without host amendment.
- AC3: When an exact-file path inside the write set is neither changed nor waived, the system shall still reject the evidence at `task finish` and name the path (existing protection retained).
- AC4: The generated prompt evidence schema shall document every other worker-actionable finish field confirmed by the audit (including `noChange`/`noChangeReason` eligibility where applicable), while host-only Step 3 coverage waivers shall not be presented as worker evidence fields.
- AC5: The system shall continue to document `acEvidence` conditionally in turbo task prompts as today, and shall keep non-turbo prompt rendering deterministic.
- AC6: If a worker-actionable field accepted by `task finish` is missing from the generated prompt schema, then the contract tests shall fail, and `npm test` shall pass on Node 22.

## Invariants & Edge Cases

- Producers: the evidence schema block in `skills/sdw-run/scripts/implementation_runner.cjs` (`renderTaskPrompt`, the `evidenceExample` object plus the `evidence-notes` template) is the sole producer of the worker-facing schema text; workers are the sole producers of evidence JSON; `task finish` in `skills/sdw-run/scripts/sdw_run.cjs` is the sole consumer of waiver and no-change fields, while host-side Step 3 coverage waivers are orchestrator state, not worker evidence.
- Consumers: `task finish` reads `exactFileWaivers`, `waivedExactFiles`, `noChange`, and `noChangeReason`; `evidence_validator.cjs` reads turbo `acEvidence`; `tests/sdw_run_evidence_schema.test.cjs` and `tests/sdw_run_implementation.test.cjs` consume the rendered prompt as the contract fixture.
- Ordering keys: the rendered example keeps a fixed field order (`taskId`, `status`, `acIds`, `filesChanged`, turbo `acEvidence` when applicable, `tests`, `summary`); waiver collection normalizes each path and lets later sources override earlier reasons for the same path (`exactFileWaivers`, then `waivedExactFiles`, then Step 3 coverage entries and `coverage.waivers`).
- Legacy data: evidence files and prompts written before this change stay valid; the `waivedExactFiles` alias, `{file, reason}` entries, and the path-to-reason map remain accepted even when undocumented; previously generated prompt files on disk are not rewritten.
- Multi-attempt sequences: a rejected finish saves the task as dispatched with `exactFileFlags` and exits 1, and an amended resubmission re-runs the same gate; `noChange: true` with a non-empty `noChangeReason`, at least one named passing test, and explicit `status: "success"` skips the exact-file coverage gate, so it is an honest no-work completion and never a waiver substitute.
- The prompt file is the worker's sole brief (envelope: execute the prompt exactly as written); any field required for acceptance on a legitimate path must be discoverable from the prompt alone.
- Waiver shapes accepted today: array entries `{path, reason}` or `{file, reason}`, and a plain `{path: reason}` map. The prompt teaches one canonical shape; acceptance of the others may remain undocumented compatibility.
- Empty or whitespace-only waiver reasons are ignored by `collectWaivers`; prompt guidance must say the reason must be non-empty and truthful, and must explicitly forbid token edits made only to satisfy the gate.
- Schema rendering stays deterministic (spec 00127 template discipline): conditional fields appear or not by task properties, never by randomness or environment.
- If audit finds a finish-read field that is intentionally host-only, it stays out of the worker schema and the inventory test records that classification explicitly.

### Negative Scenarios

- Exact-file path left unaddressed without waiver: rejection names the path; task stays dispatched.
- Waiver with empty reason: treated as no waiver; rejection names the path.
- Worker records waiver for a path outside its write set: no effect on acceptance of in-fence paths; out-of-set modification rules unchanged.
- `noChange: true` without a non-empty `noChangeReason` (or without a named passing test): rejected by the existing `filesChanged` rule, so the prompt must not read as if `noChange` replaces an exact-file waiver.
- Turbo task missing `acEvidence` for an assigned criterion: rejected before the checkpoint commit, naming the uncovered criteria (existing behavior retained).

### Validation

```bash
node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00189-us-300-fix-sdw-run-task-prompt-evidence.md
node --test tests/sdw_run_evidence_schema.test.cjs tests/sdw_run_implementation.test.cjs
npm test
```

## Memory Reconciliation

- Consulted: vault search `memo search "task prompt evidence schema exactFileWaivers noChange"` (no matching records, 2026-12-18); run 00188 evidence `task-task-1-test.evidence.json` (amended `exactFileWaivers` entry after rejection) and `task-task-2-impl.evidence.json` (`noChange`/`noChangeReason` amendment after rejection); `skills/sdw-run/scripts/implementation_runner.cjs:307` (schema generation); `skills/sdw-run/scripts/sdw_run.cjs:5458-5496` (`collectWaivers` and rejection); `skills/sdw-run/references/orchestrator_protocol.md:184` (`noChange` contract); `tests/sdw_run_evidence_schema.test.cjs` (prior `tests[]` omission precedent).
- Fixed by this spec: the prompt/evidence contract gap where `exactFileWaivers`, `noChange`/`noChangeReason`, and any other audited worker-actionable finish field are absent from the generated Evidence Schema, so a prompt-following worker is rejected for an undisclosed field.
- Not fixed: the `waivedExactFiles` alias, `{file, reason}` entries, and map waiver forms remain accepted but undocumented compatibility; host-side Step 3 coverage waivers stay orchestrator-owned and out of the worker schema; exact-files coverage semantics and thresholds are unchanged; evidence and prompt files from earlier runs are not rewritten.

<!-- Decision Gate: [error_recovery] -> (Recommended) Persist failure state to run state file and halt execution immediately -->

<!-- Decision Gate: [state_persistence] -> (Recommended) Persist to .sdw/state/{runId}.state.json -->
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.r
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Current state sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/bat
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
