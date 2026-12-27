---
id: null
slug: 00216-go-no-go-native-context-compaction
title: "feat(sdw-run): native harness context checks between workflow steps (go/no-go draft)"
source: local
type: feature
status: draft
specDate: 2026-12-24
---
# feat(sdw-run): native harness context checks between workflow steps (go/no-go draft)

Goal: decide whether SDW should adopt an agent-agnostic host context self-report at step-advance checkpoints. The shipped spike is contract-only: `skills/sdw-run/scripts/context_compaction.cjs` validates explicit host answers and contains no harness detection or OpenCode probe path. A deterministic documented-API probe for opencode is proposed future work only, not implemented in the spike.
Why: long sdw-run and sdw-batch executions run in one host session across many CLI invocations, and without a checkpoint the host context fills without a compaction opportunity.
User-visible change if adopted: before advancing, the host answer is recorded, and when usage exceeds the configured threshold with native compaction available the workflow requests the host's own compaction and resumes from on-disk run state.
Scope: response contract, checkpoint hooks, config gate, guardrails, and evidence from the feasibility study in `docs/00216-context-compaction-feasibility.md`.
Out of scope: default enablement, runtime vendor-command integration, and judge/template/delivery-gate changes.
Human-owned decisions: maintainer approval of go/no-go, default threshold, and whether any documented-API probe is promoted beyond the feasibility spike.

## Implementation Plan

### Prior Work Sweep

The feasibility study `docs/00216-context-compaction-feasibility.md` records the per-harness capability matrix, checkpoint map, response contract validation, and the opencode one-harness spike evidence. The production gate exists only behind the disabled-by-default `contextCompaction` config section. The shipped spike is contract-only: `skills/sdw-run/scripts/context_compaction.cjs` contains no harness detection, no OpenCode reference, and no documented-API probe path; it only validates explicit host answers. Every OpenCode documented-API probe reference below is proposed future work, not shipped in the spike.

### Design Intent

Keep the deterministic CLI and on-disk run state authoritative. Ask the host only for a bounded JSON self-report, fail open on unknown or malformed answers, and keep all vendor-specific command text out of product skills code.

### Ordered Steps

1. **Adopt the go decision and config surface.** Keep `contextCompaction` in `.sdw/config.schema.json` and `skills/sdw-config/references/config.schema.json` with `enabled` default `false`, `thresholdPercent` default `50`, and `mode` default `contract`.
   Done when: `node skills/sdw-config/scripts/sdw_config.cjs check` passes and both schema copies are byte-identical.
2. **Keep the response contract and validator authoritative.** Maintain `skills/sdw-run/templates/context-response-contract.md` and `skills/sdw-run/scripts/context_compaction.cjs` as the single contract and validation path.
   Done when: malformed, missing, and contradictory answers map to proceed-and-record in targeted tests.
3. **Defer the documented-API probe for opencode (proposed future work, not shipped).** The shipped spike does not implement the documented session context-usage and session compaction API endpoints from `docs/00216-context-compaction-feasibility.md`; `skills/sdw-run/scripts/context_compaction.cjs` is contract-only and opencode uses the response contract like every other harness. A future implementation may use those documented endpoints for opencode only where they are published and testable, with the response contract as fallback, and must never propose a probe for a harness path marked explicit unknown.
   Done when: this draft does not claim the shipped validator contains a probe path it lacks, and no product skills code hardcodes a vendor-specific compaction command string.
4. **Keep unsupported headless and subagent paths fail-open.** Mark harness cells with explicit unknown access as unsupported for automated compaction and keep the workflow unblocked.
   Done when: targeted tests cover above-threshold, below-threshold, unknown, malformed, and disabled cases.
5. **Validate the draft and guardrail suite.** Run the authoring validator and targeted tests before approval.
   Done when: `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring docs/00216-context-compaction-go-no-go-draft.md` exits `0`.

Exact files and symbols: `skills/sdw-run/scripts/context_compaction.cjs` (`validateContextResponse`, `evaluateContextCheck`), `skills/sdw-run/scripts/sdw_run.cjs` (`runContextCompactionCheckpoint`), `skills/sdw-batch/scripts/batch_queue.cjs` (`executeQueue` item boundary), `skills/sdw-run/templates/context-response-contract.md`, `.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, `tests/sdw_batch.test.cjs` (00464 durable context-compaction subtests).

### Acceptance Criteria

- AC1: The system shall define an agent-agnostic context response contract with `contextPercent`, `compactionAvailable`, `nativeCompactionCommand`, and `recommendation`.
- AC2: When the host supplies a malformed, missing, or contradictory answer, the system shall proceed and record the check without changing exit codes, scores, or delivery gates.
- AC3: When `contextCompaction.enabled` is true and `contextPercent` exceeds `contextCompaction.thresholdPercent`, the system shall request native compaction only through the host-supplied `nativeCompactionCommand`.
- AC4: Where the developer harness is opencode, the documented session context-usage and session compaction API probe path shall be described as proposed future work only; the shipped spike and `skills/sdw-run/scripts/context_compaction.cjs` are contract-only and shall not be described as containing that probe path.
- AC5: Where the harness is antigravity, claude, cursor, or codex, the system shall use the response contract only for documented interactive capability and mark undocumented headless or subagent paths unsupported.
- AC6: While `contextCompaction.enabled` is false or absent, the system shall preserve existing sdw-run and sdw-batch behavior, exit codes, scores, and delivery gates unchanged.
- AC7: The system shall record every check in `state.contextChecks` for sdw-run runs and `manifest.contextChecks` for sdw-batch batches.
- AC8: The system shall keep vendor-specific compaction command strings out of product skills code.

## Invariants & Edge Cases

- Producers: the host agent answers with the response contract; sdw-run checkpoints record in run state; the sdw-batch item loop records in the manifest.
- Consumers: the next step or batch item, resume re-entry, and maintainers auditing the recorded checks.
- Ordering keys: checks record strictly before advance; at most one compaction request per threshold crossing and step; a usage drop to/below threshold or a step change re-arms a later request.
- Legacy data: run states and manifests without `contextChecks` stay valid; disabled or absent config leaves no checks and no output changes.
- Multi-attempt and failure-after-success sequences: refused or failed compaction is recorded and the workflow proceeds; a resumed compacted session continues from on-disk task, score, and delivery progress without re-dispatching completed work.

### Negative scenarios

- If the host answer is malformed, missing, or self-contradictory, then validation shall map it to proceed-and-record.
- If context usage is above threshold but native compaction is unavailable, then the workflow shall proceed unblocked and record unknown capability.
- If a second above-threshold answer arrives in the same crossing, then the at-most-once guard shall suppress a duplicate request.
- If a vendor-specific compaction command is hardcoded under `skills/`, then the harness-agnostic guard shall fail.
- If a harness headless or subagent cell is explicitly unknown, then the draft shall not claim automated compaction for that path.
- If this draft claims an implemented opencode probe while `skills/sdw-run/scripts/context_compaction.cjs` has no probe path, then consistency review shall fail.
- If this draft proposes an automated probe for an explicit-unknown harness path, then review shall fail.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring docs/00216-context-compaction-go-no-go-draft.md`
- `node --test --test-name-pattern="00176 AC8|00464" tests/sdw_batch.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-config/scripts/sdw_config.cjs check`

## Out of Scope

| Item | Reason |
|---|---|
| Enabling `contextCompaction` by default | Maintainer go decision is still required for production enablement |
| Hardcoding a vendor-specific compaction command in product skills code | The contract carries only the host-supplied `nativeCompactionCommand` |
| Implementing the opencode documented-API probe in the shipped spike | Deferred proposed future work; the shipped validator is contract-only |
| Changing judge diff caps, prompt templates, scores, or delivery gates | Context checks are additive, fail-open metadata only |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|---|---|---|---|
| Default threshold trigger | `thresholdPercent: 50` | Proposed feasibility default; configurable per project | n |
| Default check mode | `contract` | Agent-agnostic self-report works across harnesses without vendor API dependencies | n |
| Failure mode | Fail open (proceed-and-record) | A chatty metadata question must never stall delivery | n |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|---|---|---|
| Specification schema | Frontmatter and EARS criteria valid | Run `validate_spec.cjs --mode=authoring` |
| Evidence artifacts | Feasibility matrix, checkpoint map, spike evidence, and guardrail tests exist | Inspect `docs/00216-context-compaction-feasibility.md` and run targeted tests |
| Scope discipline | Config gate disabled by default | Inspect schema defaults and targeted disabled-case test |

## Validation & Observation Notes

The feasibility spike records one opencode cycle driven through the response contract via `--context-answer` (not an OpenCode API probe), with a threshold crossing, host-supplied compaction request, and resume from on-disk state preserving task, score, and delivery progress.

### Negative & Failing Test Scenarios

- Malformed host answer proceeds and records.
- Unknown capability above threshold proceeds and records.
- Duplicate above-threshold request within one crossing does not request twice.
- Disabled or absent gate leaves `contextChecks` absent.

## Memory Reconciliation

- Consulted: the feasibility matrix, checkpoint map, and spike evidence in `docs/00216-context-compaction-feasibility.md`.
- Fixed by this spec: n/a because this is a draft go/no-go specification awaiting maintainer approval.
- Not fixed: production default enablement remains out of scope until approval.
