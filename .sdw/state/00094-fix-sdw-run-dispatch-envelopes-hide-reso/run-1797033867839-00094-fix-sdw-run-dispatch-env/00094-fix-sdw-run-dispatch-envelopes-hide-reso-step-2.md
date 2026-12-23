# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00094-fix-sdw-run-dispatch-envelopes-hide-reso
- **Run ID:** run-1797033867839-00094-fix-sdw-run-dispatch-env
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-12T00:04:28.628Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| concurrency_and_ordering | How should task execution ordering be scheduled? | (Recommended) Execute sequentially by default, parallelizing only independent DAG tasks | Recommended default |
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 2
- **Gaps Resolved:** 2

## Technical Blueprint

- **Architectural Approach:** Make every dispatch self-describing: the printed brief, the persisted run state, and every emitted follow-up command show the resolved harness, model, and effort and target the correct root, so `llmConfig` honoring is auditable from the run artifacts alone in any harness and in sandbox or normal mode.
- **Test Plan:** Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- **Target Files:**
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/scripts/score_evaluator.cjs`
  - `skills/sdw-run/scripts/review_evaluator.cjs`
  - `skills/sdw-run/scripts/harness_adapters.cjs`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `.sdw/sandbox/run-00083-llm-sandbox1/report.md`

## Refined Spec Snapshot

```markdown
---
id: null
slug: 00094-fix-sdw-run-dispatch-envelopes-hide-reso
title: "fix: sdw-run dispatch envelopes hide resolved llmConfig model/effort and sandbox follow-up commands omit --root"
source: local
type: bugfix
status: draft
specDate: 2026-12-11
---
# Specification — fix: sdw-run dispatch envelopes hide resolved llmConfig model/effort and sandbox follow-up commands omit --root

## Description

## Summary

A sandbox verification run of spec 00083 (`run-00083-llm-sandbox1`, 2026-12-11) checked whether `llmConfig` model resolution is honored for every spawned subagent. Resolution itself is correct, but the dispatch surface hides the resolved values and emits follow-up commands that target the wrong tree in sandbox mode:

- The non-JSON task dispatch print (`printDispatchEnvelope`, `skills/sdw-run/scripts/sdw_run.cjs:3346-3348`) shows only `Harness: <name> (mode: <mode>)`. The resolved model, effort, and harness command exist only in the `--json` envelope, so an orchestrator following the printed brief cannot tell which model a worker should run.
- The dispatched task record persisted in run state (`dispatchNextTask`, `sdw_run.cjs:3273-3286`) stores role, prompt, and evidence paths but not the harness adapter name or the resolved model/effort, leaving no audit trail after the dispatch print scrolls away.
- The `subagentBrief` (`sdw_run.cjs:3329`, and the resume redispatch brief at `sdw_run.cjs:3910`) tells the orchestrator to spawn one subagent but never states the resolved model or effort, so a concrete `llmConfig` model (or the `current` inherit marker) is dropped unless the orchestrator independently re-derives it. The printed judge, reviewer, and fixer spawn instructions (`sdw_run.cjs:2162`, `sdw_run.cjs:2635`, `sdw_run.cjs:4384`) have the same omission in text form, even though their envelope JSON carries `model`/`effort`.
- Judge, review, and fixer follow-up commands omit `--root` in sandbox mode: `score_evaluator.cjs:232` (`score submit`), `review_evaluator.cjs:177` (`review submit`), and `review_evaluator.cjs:447` (`review fix-finish`) build relative-path commands with no root flag. Copied verbatim from the source checkout, they target the wrong run state. Task dispatch already handles this correctly (`rootFlag` at `sdw_run.cjs:3264`, `followUpRootFlag` at `sdw_run.cjs:312`); the gap is that the evaluator envelopes and their printed instructions do not reuse it.

Evidence: sandbox run `run-00083-llm-sandbox1` completed spec 00083 end to end; the orchestrator had to re-probe `formatDispatch`/`resolveLlmConfig` against the clone config and add `--root <clone>` by hand to `score submit`, both `review submit` rounds, and `review fix-finish`. Memory trap: `sandbox-dispatch-model-observability-gaps`.

### Design Intent

Make every dispatch self-describing: the printed brief, the persisted run state, and every emitted follow-up command show the resolved harness, model, and effort and target the correct root, so `llmConfig` honoring is auditable from the run artifacts alone in any harness and in sandbox or normal mode.

### Prior Work Sweep

- Spec 00080 (llmConfig per-role resolution) and spec 00085 (model configuration) define `resolveLlmConfig` precedence (`llmConfig` > legacy knob > `current`) and the `current` inherit sentinel; this spec changes only presentation and persistence of the already-resolved values.
- The sandbox task-finish path already emits `--root` correctly; this spec extends that behavior to the judge, review, and fixer envelopes.

## Acceptance Criteria

- AC1: When a task dispatch envelope is printed without `--json`, the system shall display the harness adapter name, the resolved model, the resolved effort, and the harness command or instruction for the dispatched task.
- AC2: When `dispatchNextTask` dispatches a task, the system shall persist the harness adapter name, resolved model, and resolved effort on the dispatched task record in the run state.
- AC3: The system shall include the resolved model in the `subagentBrief` for every task dispatch and resume redispatch, instructing the orchestrator to use that model for a concrete model value and to inherit the current host model when the resolved model is `current`.
- AC4: The system shall include the resolved effort in the `subagentBrief` and in the printed judge, reviewer, and fixer spawn instructions, so the orchestrator can apply it where the host harness supports an effort or variant parameter.
- AC5: While a run executes in a sandbox clone, the system shall include `--root "<clonePath>"` in every follow-up command emitted in envelopes and printed instructions, including `score submit`, `review submit`, and `review fix-finish`.
- AC6: While a run does not execute in a sandbox clone, the system shall omit `--root` from emitted follow-up commands.
- AC7: If the harness payload for a dispatch carries no resolved model or no command, then the system shall omit the corresponding printed line instead of printing an empty or fabricated value.
- AC8: The sdw-run test suites shall cover printed model/effort visibility, persisted dispatch fields, `subagentBrief` model instruction, and sandbox `--root` presence on judge, review, and fix commands with non-sandbox omission, and the full `npm test` suite shall pass.

## Notes

- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.
- Files in scope: `skills/sdw-run/scripts/sdw_run.cjs`, `skills/sdw-run/scripts/score_evaluator.cjs`, `skills/sdw-run/scripts/review_evaluator.cjs`, `skills/sdw-run/scripts/harness_adapters.cjs` (only if a shared brief-formatting helper is needed), existing `tests/sdw_run_*.test.cjs` suites, `skills/sdw-run/references/orchestrator_protocol.md` where it describes dispatch envelopes, and `FEATURES.md` / `GLOSSARY.md` sync where they describe the retired output.
- Reuse the existing `followUpRootFlag` / sandbox-marker detection instead of adding a second root-resolution path.
- `llmConfig` resolution rules, precedence, the `current` sentinel, and `applyModelFallback` behavior are unchanged; this spec only surfaces and persists their results.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Changing host subagent tool APIs to accept an effort parameter | Host harnesses vary and are outside the product contract; the brief instruction is the portable surface |
| Changing `llmConfig` values, roles, or resolution precedence | Resolution verified correct in the sandbox run; spec 00080/00085 own that contract |
| New configuration keys for dispatch output verbosity | The resolved values are always safe and useful to show; no opt-out is requested |
| Sandbox promotion of print output or envelopes | Promotion belongs to spec 00093; this spec covers only the sandbox run itself |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |

| concurrency_and_ordering | Execute sequentially by default, parallelizing only independent DAG tasks | Grilling decision confirmed | y |


| Assumption | Chosen default | Rationale | Confirmed |
|------------|---------------|---------------------|-----------|
| Fix surface | sdw-run envelope printing, persisted task record, and evaluator follow-up commands only | Matches the observed gaps from run `run-00083-llm-sandbox1` | y |
| Effort honoring | Brief and printed instructions state the resolved effort; hosts without an effort parameter inherit their default | The product is harness-agnostic and cannot force host tool parameters | y |
| Non-sandbox output | Unchanged apart from added model/effort lines | Normal runs share the same dispatch print path | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |
| Defect evidence | Gaps reproduced with code locations in run `run-00083-llm-sandbox1` | Sandbox report at `.sdw/sandbox/run-00083-llm-sandbox1/report.md` |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Deterministic command execution logs and structured console progress reports.
- Non-zero exit codes returned upon validation or verification failures.
- Dispatch prints naming adapter, model, and effort; run state task records carrying the same fields after dispatch.

### Negative & Failing Test Scenarios

- Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- A sandbox judge envelope whose `submitCommand` lacks `--root` must fail the new test (red before the fix).
- A non-JSON dispatch print that omits the resolved model must fail the new test (red before the fix).
```
