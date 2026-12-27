---
id: "474"
slug: 00474-us-474-propagate-evidence-artifact-path
title: "Propagate evidence artifact paths through sdw_run multi-agent dispatch callers"
source: github
sourceIssue: 474
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/474
type: feature
status: implemented
specDate: 2026-12-27
---
# Propagate evidence artifact paths through sdw_run multi-agent dispatch callers

**Goal:** Make every production multi-agent dispatch command emitted by `skills/sdw-run/scripts/sdw_run.cjs` carry its role artifact path (`--evidence`) so the spec 00468 watchdog harvest (`completed_unterminated`) can fire for task, reviewer, and fixer dispatches, not only for the judge envelope.

**Why:** Post-merge watch verification of PR #472 (spec 00468, merge `320a14df6b2f992e07de30dc2e8270d3325977f5`) found that `multiAgentDispatchForRole` accepts `evidenceFile`/`evidence`/`artifactFile`/`artifact` and forwards it to `buildDispatchCommand`, but its four production call sites in `sdw_run.cjs` pass only `agent`, `model`, `effort`, `promptFile`, `cwd`, and `timeoutMs`. A probe calling `multiAgentDispatchForRole` exactly as the reviewer, fixer, and task call sites do produced runner commands with `--state-dir` and the watchdog timing flags but no `--evidence` flag, while the same call with `evidenceFile` supplied included `--evidence`. Without the artifact path the watchdog can never harvest a completed-but-hung task/reviewer/fixer child; it can only wait for idle or wall timeout and discard finished work, which is the failure spec 00468 AC3/AC8 was written to eliminate. The artifact paths already exist at each call site: task dispatch renders `rendered.evidenceFileAbs`/`displayEvidence`, the reviewer envelope carries `reviewPaths.reportFileAbs`, and the fixer envelope carries `paths.fixEvidenceFileAbs` (see `resolveReviewPaths` in `skills/sdw-run/scripts/review_evaluator.cjs`).

**User-visible change:** Task, resume, reviewer, and fixer `runnerCommand` envelopes include `--evidence "<artifact path>"` alongside the existing watchdog flags, so a hung child that already wrote valid evidence is harvested and reaped instead of timing out.

**Scope:** Pass the existing per-role artifact path from the four `multiAgentDispatchForRole` call sites in `skills/sdw-run/scripts/sdw_run.cjs` (task next, resume re-emit, reviewer dispatch, fixer dispatch), and extend the AC8 propagation regression test in `tests/sdw_run_dispatch.test.cjs` to assert `--evidence` on commands produced through those production call paths rather than only through direct helper calls with hand-supplied paths. The judge envelope in `skills/sdw-run/scripts/score_evaluator.cjs` and the task prompt command in `skills/sdw-run/scripts/implementation_runner.cjs` already forward their artifact paths and need no change.

**Out of scope:** Automatic git commit or push, and remote or cross-machine syncing.

**Human-owned decisions:** None.

## Implementation Plan

### Prior Work Sweep

Inspected merged `skills/sdw-run/scripts/sdw_run.cjs` (`multiAgentDispatchForRole` and its call sites near task dispatch, resume, reviewer dispatch, and fixer dispatch), `skills/sdw-run/scripts/score_evaluator.cjs` (`buildJudgeEnvelope`, which already passes `paths.verdictFileAbs`), `skills/sdw-run/scripts/implementation_runner.cjs` (already passes `evidenceFileAbs`), and `skills/sdw-run/scripts/review_evaluator.cjs` (`resolveReviewPaths` report/fix-evidence paths). Probed `multiAgentDispatchForRole` with production-style arguments: reviewer/fixer/implement commands contained no `--evidence`; adding `evidenceFile` produced the expected flag.

### Ordered Steps

1. Pass `evidenceFile` at each `multiAgentDispatchForRole` call site in `skills/sdw-run/scripts/sdw_run.cjs`: task dispatch and resume use the rendered task evidence path (`rendered.evidenceFileAbs`, respecting the anchored-paths display rule), reviewer dispatch uses `reviewPaths.reportFileAbs`, and fixer dispatch uses `paths.fixEvidenceFileAbs`.
   - Done when: each produced `runnerCommand` contains `--evidence` naming the same artifact file its envelope/submit command already names.

2. Extend the watchdog AC8 test in `tests/sdw_run_dispatch.test.cjs` to drive the production call paths (task-next envelope, reviewer envelope, fixer envelope) and assert `--evidence` plus the watchdog timing flags on their `runnerCommand` values, keeping the `enableMultiAgent: false` inert assertions.
   - Done when: focused tests pass and fail if any production multi-agent command omits `--evidence`.

### Exact Files and Symbols

- `skills/sdw-run/scripts/sdw_run.cjs` (`multiAgentDispatchForRole` call sites: task next, resume, reviewer dispatch, fixer dispatch)
- `tests/sdw_run_dispatch.test.cjs` (watchdog AC8/NS6 propagation test)

### Acceptance Criteria

- AC1: When `enableMultiAgent: true` and `sdw-run` dispatches a task, reviewer, or fixer role, the emitted `runnerCommand` shall include `--evidence` with that role's artifact path (task evidence file, reviewer report file, or fixer evidence file).
- AC2: When a completed-but-hung task/reviewer/fixer child is dispatched through such a command, the watchdog shall harvest it as `completed_recovered` under the same conditions as AC3 of spec 00468.
- AC3: When `enableMultiAgent: false`, the system shall emit no runner command and create no `{stateDir}/runner/` record, unchanged.
- AC4: When `node --test tests/sdw_run_dispatch.test.cjs` runs, the system shall pass with exit code `0`, including production-path `--evidence` assertions.

## Invariants & Edge Cases

- **Producers & consumers:** `sdw_run.cjs` producers emit the command; `sdw_runner.cjs` consumes `--evidence`; envelope `submitCommand`/`finishCommand` paths and the runner `--evidence` path must name the same file.
- **Ordering keys:** None; the artifact path is fixed per dispatch.
- **Legacy data:** Host-native envelopes with `enableMultiAgent: false` stay byte-identical in behavior (no runner command at all).
- **Multi-attempt/failure-after-success sequences:** Review rounds and resumed dispatches reuse the same per-round/per-attempt artifact paths their envelopes already carry, so attempt-2 suffixed paths stay correct.

### Negative scenarios

- NS1 (AC1): A reviewer or fixer `runnerCommand` without `--evidence` must fail the propagation regression test.
- NS2 (AC3): `enableMultiAgent: false` must never emit `--evidence` or any runner command.
- NS3 (AC4): The focused dispatch test file failing must block delivery.

### Validation commands

- `node --test tests/sdw_run_dispatch.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
- `npm test`

## Memory Reconciliation

- Consulted: merged spec 00468 AC3/AC8 and the production call sites in `skills/sdw-run/scripts/sdw_run.cjs` at merge `320a14df6b2f992e07de30dc2e8270d3325977f5`; evidence from isolated `/tmp` probes during post-merge watch verification of PR #472.
- Fixed by this spec: task/reviewer/fixer runner commands omitting the evidence artifact path.
- Not fixed: n/a.
