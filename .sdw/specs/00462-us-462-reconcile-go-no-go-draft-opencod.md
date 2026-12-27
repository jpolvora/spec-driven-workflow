---
id: "462"
slug: 00462-us-462-reconcile-go-no-go-draft-opencod
title: "Reconcile go/no-go draft OpenCode probe path with contract-only validator"
source: github
sourceIssue: 462
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/462
type: feature
status: implemented
specDate: 2026-12-27
---
# Reconcile go/no-go draft OpenCode probe path with contract-only validator

**Goal:** Reconcile `docs/00216-context-compaction-go-no-go-draft.md` with the shipped context-compaction spike so spec AC6's requirement that the contract, template, validator, config docs, and disabled repository key match the draft is satisfied, either by implementing/demonstrating the documented OpenCode probe path or by revising the draft to describe the probe as deferred future work.

**Why:** Post-verify of spec `00216-us-342-feat-sdw-run-brainstorm-native-h` found that the go/no-go draft names a documented-API probe mechanism for OpenCode: it says `Where the developer harness is opencode, the system shall use the documented session context-usage and session compaction API probe path` (AC4), describes using documented session context-usage and compaction API endpoints in step 3, and cites OpenCode documented endpoints in the capability matrix. In the shipped spike, `skills/sdw-run/scripts/context_compaction.cjs` contains no harness detection, no OpenCode reference, and no documented-API probe path; it only validates explicit host answers. `docs/00216-context-compaction-feasibility.md` section 4 also states the spike is driven through the response contract via `--context-answer`, not an OpenCode API probe. Spec AC6 says the draft, template, validator, config documentation, and disabled repository key shall match, so the draft currently claims a mechanism absent from the shipped validator.

**User-visible change:** The go/no-go draft accurately distinguishes what the spike implements (contract-only) from what is proposed for future implementation, or the documented-API probe path exists and is testable for OpenCode, with no vendor command hardcoded in product skills code.

**Scope:** `docs/00216-context-compaction-go-no-go-draft.md` mechanism/AC wording (and matching feasibility doc references), or `skills/sdw-run/scripts/context_compaction.cjs` plus tests if the documented-API probe is implemented for OpenCode.

**Out of scope:** Enabling context compaction by default, adding vendor-specific command strings to product skills code, or implementing probes for harnesses marked explicit unknown.

**Human-owned decisions:** Decide whether the OpenCode documented-API probe stays proposed-only in the draft or is implemented in the spike; either outcome must keep AC6 consistency.

## Implementation Plan

### Prior Work Sweep

Inspected merged tree `a016ede2`: `grep` of `skills/sdw-run/scripts/context_compaction.cjs` found no harness detection, probe, or OpenCode references; the validator only validates the four-field host response contract. Read the go/no-go draft (AC4, step 3, exact files, validation commands) and feasibility section 4, which describes the spike as contract-driven via `--context-answer`. Queried SDW memory: no conflicting spec or trap.

### Ordered Steps

1. Decide with the maintainer whether the OpenCode documented-API probe is deferred or implemented; if deferred, revise the draft to present the probe as a future mechanism and keep the shipped spike as the contract-only reference.
   - Done when: the draft no longer implies the shipped validator contains a probe path it lacks.
2. If the probe is implemented instead, add documented-API detection/query/compact handling plus tests without hardcoding any vendor compaction command in product skills code; otherwise make the matching feasibility reference explicit.
   - Done when: validator, draft, template, config docs, and `.sdw/config.json` agree and all validation commands pass.

### Exact Files and Symbols

- `docs/00216-context-compaction-go-no-go-draft.md` (mechanism steps, exact files/symbols, ACs, validation commands)
- `docs/00216-context-compaction-feasibility.md` (OpenCode probe references)
- `skills/sdw-run/scripts/context_compaction.cjs` (only if the probe is implemented)

### Acceptance Criteria

- AC1: When `docs/00216-context-compaction-go-no-go-draft.md` is read, the system shall state whether the OpenCode documented-API probe is proposed future work or implemented in the spike, consistent with the code.
- AC2: When `skills/sdw-run/scripts/context_compaction.cjs` is searched, the system shall either contain the documented OpenCode probe path named by the draft or the draft shall not claim it is shipped.
- AC3: When `skills/` is searched for hardcoded vendor compaction command strings, the system shall find none.
- AC4: When `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring docs/00216-context-compaction-go-no-go-draft.md` and `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00216-us-342-feat-sdw-run-brainstorm-native-h.md` run, the system shall pass with exit code `0`.

## Invariants & Edge Cases

- **Producers & consumers:** The go/no-go draft is the feature-spec proposal consumed by maintainers and the future implementation; the validator and config docs are the shipped spike surfaces that must match it.
- **Ordering keys:** Probe-first versus contract-fallback decisions are recorded in the draft before implementation; no draft AC naming a harness marked explicit unknown may be implemented.
- **Legacy data:** The disabled-by-default `.sdw/config.json` key and template contract remain unchanged unless the probe path requires documented config additions.
- **Multi-attempt/failure-after-success sequences:** A failed documented probe must still fail open to the response contract so workflow advancement is never blocked.

### Negative scenarios

- NS1 (AC1): A draft claiming an implemented OpenCode probe while the validator has no probe path must fail consistency review.
- NS2 (AC2): A hardcoded vendor compaction command added to product skills code must fail review.
- NS3 (AC4): A draft that proposes automated probes for an explicit-unknown harness path must fail review.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring docs/00216-context-compaction-go-no-go-draft.md`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00216-us-342-feat-sdw-run-brainstorm-native-h.md`
- `grep -rn "compact" skills/sdw-run/scripts skills/sdw-batch/scripts skills/sdw-config/scripts`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`

## Memory Reconciliation

- Consulted: SDW memory query during watch-verify returned no conflicting records; evidence captured from merged tree `a016ede2` and code/document inspection.
- Fixed by this spec: n/a (newly filed post-verify follow-up issue).
- Not fixed: n/a.
