---
id: "548"
slug: 00548-us-548-fix-sdw-cleanup-resolve-runner-e
title: "fix(sdw-cleanup): resolve runner evidenceFile through symlinks before disposable classification"
source: github
sourceIssue: 548
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/548
type: feature
status: implemented
specDate: 2026-12-30
---
# fix(sdw-cleanup): resolve runner evidenceFile through symlinks before disposable classification

Goal: Prevent sdw-cleanup from classifying a runner dispatch record as disposable when its evidenceFile path escapes the project root or stateDir through a symlink.
Why: classifyRunnerRecord validates evidenceFile with a lexical isInside(stateDir, evidenceAbs) check. On current develop at 8320569c, a completed run state plus a runner record whose evidenceFile traverses a symlinked directory resolving outside the project root classifies disposable, even though the protocol says evidenceFile must resolve inside stateDir and symlink confinement governs path resolution.
User-visible change: Runner dispatch records whose evidenceFile resolves outside the project root through a symlink stay keep and are no longer proposed for deletion; valid inside-stateDir records remain disposable.
Scope: skills/sdw-cleanup/scripts/cleanup_core.cjs classifyRunnerRecord, its protocol wording in skills/sdw-cleanup/references/cleanup_protocol.md, and durable regression subtests in tests/sdw_auto_cleanup_feature_branches.test.cjs.
Out of scope: Deleting or reading evidence targets, altering other classifiers, or changing the plan/apply hash mechanics.
Human-owned decisions: Keep the existing fail-safe classification keep for escaping evidenceFile paths (matches the outside-stateDir rule); warn is not proposed because no deletion candidate may be offered.

## Description

Verification of spec 00540 on develop at 8320569c found a confinement gap in cleanup_core.cjs classifyRunnerRecord(). The function computes evidenceAbs via path.resolve(ctx.root, rec.evidenceFile) and checks isInside(ctx.stateDir, evidenceAbs) lexically, without resolving symlinks. Probe P2 created a temp repo with completed spec 00300-runner, canonical completed run state under .sdw/state/00300-runner/run-1700000000000-00300-runner/, an external directory containing task-1.evidence.json, a symlink from that run directory to the external directory, and a runner record .sdw/state/runner/dispatch-link-escape.json with evidenceFile '.sdw/state/00300-runner/run-1700000000000-00300-runner/linkdir/task-1.evidence.json'. scanProject classified the runner record disposable with reason 'runner dispatch record has terminal status=completed with endedAt and evidenceFile under terminal run ...'. The symlink directory itself classified warn, but the runner record's evidenceFile resolution ignored the symlink escape. The protocol states runner evidenceFile must resolve inside stateDir; NS3 requires outside-stateDir evidenceFile to stay keep.

### Design Intent

Reuse the existing symlink-aware confinement helpers so runner record classification treats evidenceFile escape paths as non-disposable and fails closed.

## Implementation Plan

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

### Steps

1. Update classifyRunnerRecord in skills/sdw-cleanup/scripts/cleanup_core.cjs to resolve the evidenceFile path and its symlink segments before the inside-stateDir check, returning keep with cited evidence when the resolved path escapes the project root or stateDir.
   Done when: A runner record whose evidenceFile traverses an escaping symlink classifies keep, while a normal evidenceFile under a terminal unblocked run directory remains disposable.
2. Add a nested t.test in tests/sdw_auto_cleanup_feature_branches.test.cjs covering escaping symlink directory, dangling symlink, and valid inside-stateDir evidenceFile cases without increasing top-level test counts.
   Done when: Focused test fails if symlink resolution is removed and passes with the fix; conformance audit stays at 87 files and 1,938 top-level test calls.
3. Update skills/sdw-cleanup/references/cleanup_protocol.md runner dispatch wording to state that symlink-resolved evidenceFile escape paths fail safe to keep.
   Done when: Protocol text matches implementation and focused/audit/full validation commands pass.

Exact files and symbols: skills/sdw-cleanup/scripts/cleanup_core.cjs, tests/sdw_auto_cleanup_feature_branches.test.cjs, skills/sdw-cleanup/references/cleanup_protocol.md

### Acceptance Criteria

- AC1: When a runner dispatch record's evidenceFile traverses a symlink resolving outside the project root or stateDir, the system shall classify the record as keep and never disposable in `skills/sdw-cleanup/scripts/cleanup_core.cjs` `classifyRunnerRecord`.
- AC2: When a runner dispatch record has a terminal status, endedAt, and a symlink-resolved evidenceFile inside stateDir under a terminal unblocked run directory, the system shall keep the existing disposable classification in `skills/sdw-cleanup/scripts/cleanup_core.cjs` `classifyRunnerRecord`.
- AC3: When symlink resolution fails because the evidenceFile or a path segment is dangling or unreadable, the system shall fail closed to keep in `skills/sdw-cleanup/scripts/cleanup_core.cjs` `classifyRunnerRecord` and document in `skills/sdw-cleanup/references/cleanup_protocol.md` that symlink-resolved evidenceFile escape paths fail safe to keep.
- AC4: When adding durable regression coverage in `tests/sdw_auto_cleanup_feature_branches.test.cjs`, the system shall keep it nested inside an existing top-level test block so `conformance_tests.cjs audit --check` stays at 87 files and 1,938 top-level test calls.

## Invariants & Edge Cases

- Producers: temp-git fixtures create symlinks and runner records only inside os.tmpdir() repos removed in st.after(). (AC1, AC2)
- Consumers: tests consume only public cleanup_core.cjs exports and the sdw_cleanup.cjs CLI contract. (AC1, AC2)
- Ordering keys: classification depends only on registry, run-state, and path-resolution evidence, never filesystem mtimes. (AC1, AC2)
- Legacy data: existing runner record classification for valid terminal inside-stateDir records stays unchanged. (AC2)
- Multi-attempt/failure-after-success: classification resolves every symlink segment and dangling segments fail closed to keep before any plan/apply deletion. (AC1, AC3)

### Negative scenarios

- A runner record whose evidenceFile path goes through a symlink directory to an external file must classify keep, not disposable. (AC1)
- A dangling symlink segment in evidenceFile must fail closed to keep. (AC3)
- Removing symlink resolution from classifyRunnerRecord must fail the new durable subtest. (AC4)

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
- `node --test tests/sdw_auto_cleanup_feature_branches.test.cjs`
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`
- `npm test`

## Out of Scope

| Feature | Reason |
|---------|--------|
| Deleting or reading evidence targets, altering other classifiers, or changing the plan/apply hash mechanics. | Scope is bounded to this issue |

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

- A runner record whose evidenceFile path goes through a symlink directory to an external file must classify keep, not disposable. (AC1)
- A dangling symlink segment in evidenceFile must fail closed to keep. (AC3)
- Removing symlink resolution from classifyRunnerRecord must fail the new durable subtest. (AC4)

## Memory Reconciliation

- Consulted: the existing dual-layer spec authoring standard in skills/sdw-spec/scripts/validate_spec.cjs.
- Fixed by this spec: n/a because this body is a newly authored SCM issue.
- Not fixed: n/a because no defect is asserted by this issue body.
