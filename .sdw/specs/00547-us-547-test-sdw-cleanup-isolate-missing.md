---
id: "547"
slug: 00547-us-547-test-sdw-cleanup-isolate-missing
title: "test(sdw-cleanup): isolate missing-run-state ship-pr log case and align 00540 AC2 with 00539 fallback"
source: github
sourceIssue: 547
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/547
type: feature
status: implemented
specDate: 2026-12-30
---
# test(sdw-cleanup): isolate missing-run-state ship-pr log case and align 00540 AC2 with 00539 fallback

Goal: Align durable 00540 cleanup regression coverage with the delivered 00539 registry-completed fallback and make the missing-run-state ship-pr log case non-confounded.
Why: The 00540 NS2 fixture creates a running batch for the same slug, which blocks the log by slug; the test therefore passes as warn without isolating missing canonical run state. On current develop, without that batch the same log classifies disposable via the 00539 registry-completed fallback, while 00540 AC2/NS2 still says missing run state must warn.
User-visible change: Durable cleanup tests distinguish true missing-run-state behavior from batch-blocked logs, and the 00540 contract matches the delivered 00539 protocol and implementation.
Scope: tests/sdw_auto_cleanup_feature_branches.test.cjs, .sdw/specs/00540-us-540-test-sdw-cleanup-add-durable-reg.md, and only if the human decision changes behavior, skills/sdw-cleanup/scripts/cleanup_core.cjs.
Out of scope: Classifier behavior changes and registry entries.
Human-owned decisions: Choose whether missing-run-state ship-pr logs stay disposable via the delivered 00539 registry-completed fallback (recommended: update 00540 AC2/NS2 wording and tests) or revert to warn (changes 00539 behavior and protocol).

## Description

Verification of spec 00540 on develop at 8320569c reproduced a contract drift. In cleanup_core.cjs classifyShipPrLog(), when no canonical run state exists, the 00539 registry-completed fallback returns disposable for a completed registry slug when no blocking run state exists. Probe P1 created a temp repo with completed spec 00200-done and .sdw/state/ship-pr-run-1700000000000-00200-done.log, with no run state and no batch manifest: scanProject returned category=disposable with reason 'ship-pr log names run ... via registry-completed fallback; no canonical run state found'. After adding batch-block.json with status=running and an item for slug 00200-done, the same log returned warn. The existing 00540 NS2 test includes a running batch for the same slug, so its missing-run case is blocked by slug rather than proving missing-state warn behavior.

### Design Intent

Make the durable regression contract explicit and non-confounded, preserving the delivered 00539 fallback unless a human chooses otherwise.

## Implementation Plan

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

### Steps

1. Add or adjust a nested t.test in tests/sdw_auto_cleanup_feature_branches.test.cjs that exercises a missing canonical ship-pr run state with no blocking batch and asserts the decided contract explicitly; keep blocked and pending cases separate.
   Done when: The focused suite fails if the missing-run-state classification diverges from the decided contract, and no case relies on an unrelated blocking batch to reach warn.
2. Update 00540 AC2/NS2 wording to match the decided contract and delivered 00539 protocol text, or implement the alternate behavior only after the human decision.
   Done when: Specification, cleanup_protocol.md, cleanup_core.cjs, and durable tests agree on missing-run-state classification.
3. Run the focused test, corpus audit, and full product suite.
   Done when: node --test tests/sdw_auto_cleanup_feature_branches.test.cjs, node skills/sdw-run/scripts/conformance_tests.cjs audit --check, and npm test exit 0 with 87 files and 1,938 top-level test calls.

Exact files and symbols: tests/sdw_auto_cleanup_feature_branches.test.cjs, skills/sdw-cleanup/scripts/cleanup_core.cjs, skills/sdw-cleanup/references/cleanup_protocol.md (plus .sdw/specs/00540-us-540-test-sdw-cleanup-add-durable-reg.md wording alignment in Step 2 / AC3)

### Acceptance Criteria

- AC1: When durable cleanup tests in `tests/sdw_auto_cleanup_feature_branches.test.cjs` exercise a ship-pr log whose canonical run state is missing with no blocking batch, the system shall assert the decided classification explicitly and fail if it diverges.
- AC2: When durable cleanup tests in `tests/sdw_auto_cleanup_feature_branches.test.cjs` cover blocked or pending missing-run-state logs, the system shall keep separate cases that cannot pass only because another artifact blocks the same slug.
- AC3: The `.sdw/specs/00540-us-540-test-sdw-cleanup-add-durable-reg.md` AC2/NS2 specification text shall match the delivered 00539 `skills/sdw-cleanup/references/cleanup_protocol.md` and `skills/sdw-cleanup/scripts/cleanup_core.cjs` implementation, or the implementation shall change only under the explicit human decision.
- AC4: When adding durable coverage in `tests/sdw_auto_cleanup_feature_branches.test.cjs`, the system shall keep it nested inside an existing top-level test block so `conformance_tests.cjs audit --check` stays at 87 files and 1,938 top-level test calls.

## Invariants & Edge Cases

- Producers: temp-git fixtures create run state, batch manifests, and ship-pr logs only inside os.tmpdir() repos removed in st.after(). (AC1, AC2)
- Consumers: tests consume only public cleanup_core.cjs exports and the sdw_cleanup.cjs CLI contract. (AC1, AC2)
- Ordering keys: classification depends only on registry, run-state, and batch evidence, never filesystem mtimes. (AC1)
- Legacy data: existing 00117 assertions and 00539 fallback coverage remain intact. (AC1, AC3)
- Failure-after-success: a stale or blocked plan still refuses before deleting any path. (AC4)

### Negative scenarios

- A missing-run-state ship-pr log without a blocking batch must assert its real contract rather than accidentally passing due to a same-slug running batch. (AC1, AC2)
- A batch-blocked completed ship-pr log must stay keep/warn and must never become disposable. (AC2)
- Adding a new top-level test() call or tests/*.test.cjs file must fail the 00434 corpus audit. (AC4)

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
- `node --test tests/sdw_auto_cleanup_feature_branches.test.cjs`
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`
- `npm test`

## Out of Scope

| Feature | Reason |
|---------|--------|
| Classifier behavior changes and registry entries. | Scope is bounded to this issue |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Dual-layer reuse | Reuse the existing two-layer spec format | One shared format avoids rework after import | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Deterministic command execution logs and structured console progress reports.
- Non-zero exit codes returned upon validation or verification failures.

### Negative & Failing Test Scenarios

- A missing-run-state ship-pr log without a blocking batch must assert its real contract rather than accidentally passing due to a same-slug running batch. (AC1, AC2)
- A batch-blocked completed ship-pr log must stay keep/warn and must never become disposable. (AC2)
- Adding a new top-level test() call or tests/*.test.cjs file must fail the 00434 corpus audit. (AC4)

## Memory Reconciliation

- Consulted: the existing dual-layer spec authoring standard in skills/sdw-spec/scripts/validate_spec.cjs.
- Fixed by this spec: n/a because this body is a newly authored SCM issue.
- Not fixed: n/a because no defect is asserted by this issue body.
