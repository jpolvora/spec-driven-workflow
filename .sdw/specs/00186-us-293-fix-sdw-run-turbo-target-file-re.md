---
id: "293"
slug: 00186-us-293-fix-sdw-run-turbo-target-file-re
title: "fix(sdw-run): turbo target-file resolution counts Exact-files declarations so the task write set covers the specification files"
source: github
sourceIssue: 293
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/293
type: feature
status: implemented
specDate: 2026-12-17
---
# fix(sdw-run): turbo target-file resolution counts Exact-files declarations so the task write set covers the specification files

### Goal

A turbo task shall treat every file its specification declares under Exact files and symbols as a declared target, so the task write set and the turbo guardrail count match the files the specification actually names.

### Why

During batch `batch-1797519924345` item 3 (spec 00184, PR #292), Step 3 resolved exactly 1 target file (`.sdw/config.json`, named in AC1 prose) even though the specification Exact files list named 5 production/docs files and 3 test files. The dispatched prompt therefore allowed writes only to `.sdw/config.json`, the worker implemented exactly the declared Exact files (full suite green), and `task finish` rejected the evidence naming all 5 production files as outside the task write set. The host had to correct the derived run-state `targetFiles` to the Exact files by hand (disclosed in the evidence) before the checkpoint could be accepted. An empty resolved set silently disables the write-set gate (spec 00183 counted 0 targets), while a 1-file miscount also understates the turbo guardrail target-file count (limit 6) for a delivery that changed 8 files.

### User-visible change

- Turbo dispatch prompts list the specification Exact files as target files, and workers can edit them without tripping the write-set gate.
- The turbo guardrail target-file count reflects declared Exact files, so oversized specifications are caught by the same limit the batch preflight advertises.

### Scope

Shared declared-target resolution in `dagPlanner.resolveDeclaredTargetFiles`: parse the canonical Exact files and symbols declarations the same way full-mode Step 3 coverage does, keep the existing command-span exclusion, and keep batch preflight and Step 3 on the one shared resolver.

### Out of scope

Changing full-mode DAG task assignment, the write-set gate itself, or the spec authoring format. Specifications with no Exact files declaration keep today's resolution exactly.

### Human-owned decisions

No open human-owned decision. The orchestrator protocol already requires every Exact path to be assigned to a task write set, waived with a reason, or refused at planning (Step 3 coverage); turbo composition should honor the same declarations instead of skipping them silently.

## Implementation Plan

### Prior Work Sweep

Reviewed `resolveDeclaredTargetFiles` and `extractExactFiles` in `skills/sdw-run/scripts/dag_planner.cjs`, the turbo synthetic task creation in `skills/sdw-run/scripts/sdw_run.cjs` (Step 3 slot), the write-set gate in `cmdTaskFinish` (spec 00169 AC3), full-mode Exact-files coverage in `skills/sdw-run/references/orchestrator_protocol.md`, and the batch-automation guardrail counting tests (spec 00176). The one-file miscount also shows the resolver counts AC-prose backtick paths (`.sdw/config.json`) while missing the prose Exact-files paragraph format used by imported canonical specifications.

### Evidence (verified in this repository, 2026-12-17)

- Batch `batch-1797519924345` item 3 dispatch log: "one synthetic task covers 4 acceptance criterion(a) across 1 target file(s)"; the task prompt Target Files section listed only `.sdw/config.json`.
- First `task finish` for that run: rejected naming `sdw_run.cjs`, `score_evaluator.cjs`, `review_evaluator.cjs`, `batch_queue.cjs`, and `orchestrator_protocol.md` as outside the write set; the evidence summary records the host run-state correction that followed, after which the checkpoint was accepted and PR #292 merged.
- Spec 00183 in the same batch resolved 0 target files despite an Exact files list naming 4 files, which made its write set unrestricted rather than correct.
- The delivered 00184 change touched 8 files while the guardrail counted 1 of 6 allowed target files.

### Ordered steps

1. **Count Exact-files declarations in the shared resolver.** When the specification Exact files and symbols list names project-relative files, `resolveDeclaredTargetFiles` shall include them (deduplicated, command-like spans still excluded), so turbo `targetFiles`, the prompt Target Files section, the batch preflight count, and the Step 3 guardrail count all see the same declared set.
   Done when: a fixture specification with a canonical Exact files list resolves exactly those files as declared targets, and a turbo dispatch for it finishes evidence listing them without correction.

2. **Keep the no-declaration path byte-identical.** Specifications naming no Exact files and fixtures whose only test/control paths appear in validation commands resolve exactly as they do today, preserving the spec 00176 command-span exclusions and the shared-resolver agreement between batch preflight and Step 3.
   Done when: the existing spec 00176 counting fixtures pass unchanged and a no-declaration fixture resolves the same target list before and after the change.

### Exact files and symbols

`skills/sdw-run/scripts/dag_planner.cjs` (`resolveDeclaredTargetFiles`, `extractExactFiles`), `skills/sdw-run/scripts/sdw_run.cjs` (turbo synthetic task creation, Step 3 slot), `tests/sdw_run_turbo.test.cjs`, `tests/sdw_run_runtime.test.cjs`.

### Acceptance Criteria

- AC1: When a turbo specification declares files in its Exact files and symbols list, the system shall include every declared file in the synthetic task `targetFiles` write set.
- AC2: When turbo evidence changes only files inside the corrected write set, the system shall accept the task finish without any host correction of run state.
- AC3: When a turbo specification declares no Exact files, the system shall resolve target files exactly as it does today.
- AC4: When batch preflight counts declared targets for a specification, the system shall report the same count Step 3 records for the turbo guardrail.

## Invariants & Edge Cases

- Producers: `dagPlanner.resolveDeclaredTargetFiles` produces the declared set; turbo task composition in `sdw_run.cjs` consumes it for `targetFiles` and the guardrail verdict.
- Consumers: the task prompt Target Files and Scope Fence sections, the `cmdTaskFinish` write-set gate, the batch `modeDecision` target-file count, and CI on the delivered pull request.
- Ordering keys: the specification Exact files declarations are the ordering key; AC-prose paths that are configuration files rather than deliverables must not be the sole counted target when Exact files exist.
- Legacy data: completed runs keep their recorded targetFiles and write-set outcomes; this change applies to runs created after it lands.
- Multi-attempt and failure-after-success sequences: a rejected write-set finish leaves the task dispatched; with the corrected resolver the same evidence resubmits cleanly on a new run.

### Negative scenarios

- Specification declares Exact files but the worker edits an undeclared production file: expect the existing write-set rejection naming that file.
- Specification names paths only inside validation commands: expect no counted targets, matching today's command-span exclusion.

### Validation

- `node --test tests/sdw_run_turbo.test.cjs tests/sdw_run_runtime.test.cjs` passes under Node 22.
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/<issue-slug>.md` exits 0 and prints `PASS` for the imported specification.
- `npm test` passes with 0 failures.

## Memory Reconciliation

- Consulted: `memo bootstrap` returned active decisions including `llmconfig-mid-session-changes-honored-next-dispatch`; the stored trap `turbo-write-set-undercounts-exact-files` was retrieved directly and describes the batch `batch-1797519924345` item 3 episode behind this defect (Step 3 counted 1 target, task finish rejected the Exact-files work, host corrected the derived write set with disclosure).
- Fixed by this spec: trap `turbo-write-set-undercounts-exact-files`, by counting Exact-files declarations in the shared resolver so turbo prompts, guardrail counts, and the write-set gate agree with the specification.
- Not fixed: n/a because no other consulted record covers turbo target-file resolution.
