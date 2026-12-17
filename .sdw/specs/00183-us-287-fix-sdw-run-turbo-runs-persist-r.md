---
id: "287"
slug: 00183-us-287-fix-sdw-run-turbo-runs-persist-r
title: "fix(sdw-run): turbo runs persist required regression tests instead of discarding them"
source: github
sourceIssue: 287
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/287
type: feature
status: implemented
specDate: 2026-12-17
---
# fix(sdw-run): turbo runs persist required regression tests instead of discarding them

### Goal

When a specification requires new regression tests, a turbo delivery shall persist those tests in the repository, so the delivered change keeps the protection the specification ordered.

### Why

Batch `batch-1797489296767` items 00182 and 00181 carried ordered steps requiring new regression tests. Every turbo worker delivered production files only: the implementation role brief states the implementer does not edit tests (`skills/sdw-run/references/role_briefs.md:26`), and the turbo synthetic task has no test-author unit, so verifications lived in ad-hoc scripts outside the repository (00182 and 00179 `/tmp` verify scripts, 00181 ad-hoc scaffold check, 00180 a `/tmp` test file). Merged PRs #283 to #286 contain no new test files even though two specifications ordered them.

### User-visible change

- Turbo deliveries include the regression test files their specification names, in the same pull request as the production change.
- A turbo task whose specification names a required regression test file finishes only when that file changed.

### Scope

Turbo dispatch composition and the evidence gate: the write set for a turbo task must cover spec-declared regression test files, and evidence validation must fail closed when a declared test file is unchanged.

### Out of scope

Full-mode test-author segregation and immutable test assertion rules stay unchanged. Specifications that name no new test file keep today's dispatch and evidence behavior.

### Human-owned decisions

No open human-owned decision. Refinement may choose the dispatch shape (a test-author subtask inside turbo, or a scoped regression-test exception in the implementation brief).

## Implementation Plan

### Prior Work Sweep

Reviewed `skills/sdw-run/references/role_briefs.md` (implementation non-goal at line 26), turbo synthetic task creation in `skills/sdw-run/scripts/sdw_run.cjs` (Step 3 skip, one `task-turbo` unit), evidence validation in `skills/sdw-run/scripts/evidence_validator.cjs`, and merged PRs #283-#286 file lists. This repository sets `enableTestingFeatures: true`, so full mode segregates test authors while turbo routes around that unit entirely. No tracker item covers turbo regression-test persistence (searched).

### Evidence (verified in this repository, 2026-12-17)

- Spec 00182 ordered step 2 requires a new finish-path regression test; delivered PR #283 changed only `evidence_validator.cjs` and `sdw_run.cjs`.
- Spec 00181 ordered step 2 requires a regression test pinning single scaffold emission; delivered PR #284 changed only `spec_creator.cjs`, and the worker reported the brief non-goal as the reason.
- PRs #285 and #286 likewise contain no test files; their verifications ran from `/tmp` scripts.
- `role_briefs.md:26`: implementation non-goals include not editing tests.

### Ordered steps

1. **Put spec-declared regression test files into the turbo write set.** When the specification's ordered steps or Exact files name a new test file, turbo task composition includes that file for a test-capable unit (test-author subtask or scoped brief exception naming the declared files).
   Done when: a turbo fixture specification naming a regression test file dispatches with that file in the write set, and a fixture naming none dispatches byte-identically to today.

2. **Gate turbo evidence on declared test files.** Evidence validation for turbo tasks fails closed when a spec-declared regression test file is unchanged, naming the file.
   Done when: a fixture turbo evidence submission without the declared test change is rejected, and the same submission with it is accepted.

### Exact files and symbols

`skills/sdw-run/scripts/sdw_run.cjs` (turbo synthetic task creation, Step 4 dispatch), `skills/sdw-run/references/role_briefs.md` (implementation brief), `skills/sdw-run/scripts/evidence_validator.cjs` (`validateEvidence`), `tests/sdw_run_turbo.test.cjs`.

### Acceptance Criteria

- AC1: When a turbo specification names a new regression test file in its ordered steps or Exact files, the system shall include that file in the task write set and in the delivered change.
- AC2: When turbo evidence is submitted without changing a spec-declared regression test file, the system shall reject the evidence and name the unchanged file.
- AC3: When a turbo specification names no new test file, the system shall dispatch and finish the task exactly as it does today.

## Invariants & Edge Cases

- Producers: turbo task composition in `sdw_run.cjs` produces the write set; the implementation brief renderer produces worker instructions.
- Consumers: `evidence_validator.cjs` at `task finish`, CI on the delivered pull request.
- Ordering keys: the specification's declared test files (ordered steps and Exact files) are the ordering key for the evidence gate; no timestamp decides acceptance.
- Legacy data: runs already delivered code-only (PRs #283-#286) keep their records; this change applies to runs created after it lands.
- Multi-attempt and failure-after-success sequences: a rejected turbo finish leaves the task dispatchable again so the worker can add the declared test file and resubmit.

### Negative scenarios

- Turbo spec declares a test file but the worker only edits production code: expect evidence rejection naming the file.
- Full-mode run with test segregation enabled: expect the existing test-author flow unchanged.

### Validation

- `node --test tests/sdw_run_turbo.test.cjs` passes under Node 22.
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/<issue-slug>.md` exits 0 and prints `PASS` for the imported specification.
- `npm test` passes with 0 failures.

## Memory Reconciliation

- Consulted: `memo bootstrap` returned no active traps (the 8192-byte brief truncated 59 traps and 8 decisions); `memo get --kind trap --slug turbo-worker-regression-tests-discarded --json` returned an active trap whose path patterns are `skills/sdw-run/references/role_briefs.md`, `skills/sdw-run/scripts/sdw_run.cjs`, and `skills/sdw-run/scripts/evidence_validator.cjs`.
- Fixed by this spec: `turbo-worker-regression-tests-discarded` (Turbo workers discard required regression tests because the brief forbids test edits); this spec puts spec-declared regression test files into the turbo write set and rejects turbo evidence when a declared test file is unchanged.
- Not fixed: n/a because no other consulted record applies to turbo dispatch composition or evidence gating.
