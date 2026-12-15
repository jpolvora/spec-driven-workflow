---
id: null
slug: 00142-feat-sdw-run-turbo-short-path-skips-dag-
title: "feat(sdw-run): --turbo short path skips DAG, judge, and local code review; PR fix/converge loop retained; sdw-batch turboBatch auto/on/off"
source: local
type: feature
status: implemented
specDate: 2026-12-14
---
# Specification — feat(sdw-run): --turbo short path skips DAG, judge, and local code review; PR fix/converge loop retained; sdw-batch turboBatch auto/on/off

## Description

Add an explicit `--turbo` switch to `sdw-run`: a short path for quick fixes that skips DAG decomposition (Step 3), LLM judge scoring (Step 5), and local delegated code review (Step 7), while the default full eight-step path remains unchanged. Turbo is never the default and never auto-selected; the maintainer opts in per run because the skipped gates are exactly what keep implementations honest, and turbo delegates that review burden to CI/CD plus the retained PR fix/converge loop. Three cheap compensating controls keep the short path satisfactory: a size guardrail refuses turbo for specifications too large for one worker, Step 2 runs lite (gaps auto-resolved, blueprint retained), and a deterministic evidence-completeness gate replaces the judge's coverage check.

Invocation surfaces: `sdw-run --turbo @<spec>` at the host-agent skill surface and `node skills/sdw-run/scripts/sdw_run.cjs run <specPath> --turbo` at the CLI surface route to the same recorded run mode.

Batch surface: `sdw-batch run <specPath...>` gains a `turboBatch` config key in `.sdw/config.json` (`auto` | `on` | `off`, default `off` when absent) plus a batch-level `--turbo` switch that overrides the config for that batch. `auto` selects turbo per item by size (AC count at most 15 and target files at most 6) and the full path otherwise; `on` forces turbo for every item; `off` keeps every item full. The precedence is CLI switch over config over the absent-key default.

## Evidence

- Constitution `area-sdw-run.md` (synthesized-through 100): eight-step pipeline; Step 3 decomposes into DAG tasks with target files, Step 5 LLM judge fenced to criteria plus diff, Step 7 delegates review to `sdw-code-review`, Step 8 delegates gates, publishing, PR creation, and review convergence to `sdw-ship-pr`.
- Skip precedents already exist as single-step mechanisms: `--skip-review` records Step 7 skipped (`sdw_run.cjs` line 2971), `--skip-pr` records Step 8 skipped (line 3320), and `--second-pass` skips Steps 2-3 behind one `task-refine` task. No combined short path exists.
- Load-bearing interaction: the ship-pr run-state gate fails a run whose score is missing (`sdw_ship_pr.cjs` lines 735-745). A turbo run has no judge score by design, so the gate must accept a recorded turbo Step 5 skip explicitly instead of treating it as missing.
- The PR fix/converge loop lives inside Step 8 (`sdw-ship-pr` convergence with `sdw-fixer`), downstream of local review, so skipping Step 7 does not remove it. It only fixes review threads and checks that actually exist; with tests-only CI and no reviewer, the loop converges vacuously, which the turbo disclosure must state rather than dress up as a passed review.
- Batch delegation today: constitution `area-sdw-batch.md` (synthesized-through 84) queues items and delegates each to one `sdw-run` at a time, recording per-item state in `.sdw/state/batch-{batchId}.json`; config keys are flat top-level entries in `.sdw/config.json` validated by `.sdw/config.schema.json`, and batch eval fixtures live in `skills/sdw-batch/evals/evals.json`.
- Docs surfaces that state the single-path story today: `README.md` 8-step table and mermaid diagram (lines 67-107), `FEATURES.md` second-pass entry (line 147, the precedent shape), `GLOSSARY.md` second-pass term (line 44), `docs/index.html` pipeline tabs including a Second-pass tab (line 225).

## Impact

Quick fixes currently pay for decomposition, judging, and a local review round sized for full specifications. Without an explicit short path, users either pay that cost or improvise untracked shortcuts outside the state machine; with one, the trade-off is recorded per run and the retained Step 8 convergence loop plus CI checks remain the safety net. A pure skip with no compensating controls would still ship silently unimplemented criteria and oversized single-worker contexts; the guardrail, Step 2-lite, and evidence-completeness gate close those two holes at near-zero wall-clock cost.

## Proposed fix

1. **Flag and recorded mode (`sdw-run` CLI and state):** `--turbo` accepted on `run` and `resume`; the mode (`full` default, `turbo`) is recorded in run state at creation and inherited on resume. A mismatched flag on resume is refused. Legacy runs without a mode field read as `full`.
2. **Size guardrail (evaluated at the Step 3 slot, after Step 2 target resolution):** turbo eligibility requires at most 15 acceptance criteria and at most 6 resolved target files (the 15-AC split signal from `spec_standard.md` section 6, and a one-worker scope fence). Ineligible specifications refuse before dispatch: Step 3 records the turbo-ineligible failure naming both counts, and the remedy is a new full run (`--new-run` without `--turbo`) or splitting the specification. The mode lock means a refused turbo run never converts in place.
3. **Step 2-lite:** Step 2 still runs and still produces the blueprint (decision resolutions, target files) that the synthetic task and the guardrail depend on, but decision gaps auto-resolve with recommended defaults under the existing unattended semantics unless `--interactive` is passed, which restores the grilling pause. Resolutions are recorded in the Step 2 artifact exactly as unattended runs record them today.
4. **Turbo execution path:** Step 3 records skipped with reason `turbo` after the guardrail passes; exactly one synthetic implementation task covers the whole specification, with target files resolved by the existing fail-closed resolution (Step 2 blueprint, spec-named paths) and no slug-template fallback. Step 4 dispatch and checkpoint commits are unchanged, per-task worktrees are not created unless `--worktrees` is explicit, and verification gates run unchanged. Step 5 records skipped with reason `turbo` (no score), Step 7 records skipped through the existing skip-review mechanism with reason `turbo`. Step 6 unchanged. Step numbering is retained; skipped steps keep their numbers.
5. **Evidence-completeness gate (the judge's deterministic replacement):** turbo task-finish evidence must map every acceptance criterion to a non-empty pointer naming an existing project-relative file, optionally suffixed with `::test` or `:line`. An unresolvable or missing pointer rejects acceptance before the checkpoint commit, naming the uncovered criteria and leaving the task dispatched for correction, mirroring the security-gate rejection contract. This checks coverage honesty, not code quality; tests, retained gates, CI, and the Step 8 loop cover quality.
6. **Step 8 retained verbatim:** gates, publishing, PR creation/reuse, and the PR fix/converge loop (delegated `sdw-fixer` rounds on PR threads and checks) run exactly as in full mode, and CI/CD is the delegated local-review replacement. The ship-pr run-state gate accepts a recorded turbo Step 5 skip as a distinct turbo-satisfied score result; a full run with a missing score still fails. `--skip-pr` remains orthogonal and explicit.
7. **Visibility and disclosure:** turbo start banner, delivery report, and PR body state that DAG decomposition, judge scoring, and local code review were skipped by explicit user choice and that review is delegated to CI. `score submit` and `review submit` against a turbo run are refused. `--dry-run --turbo` prints the short-path plan with the preliminary guardrail verdict from the AC count. `dag preview` is unaffected.
8. **Routing and rules:** `sdw-router` gains a matrix row so explicit turbo wording routes to the turbo invocation, while urgency wording alone never selects it; `sdw-run` skill text documents two-path coordination (full default, turbo explicit short path); `sdw-rules` gains one in-place clause (within the 80-line budget) stating turbo is explicit-only, never default or auto-selected, and waives only Steps 3, 5, and 7, never tests, security, or Step 8 gates.
9. **Batch mode selection (`turboBatch` config + batch `--turbo` switch):** `.sdw/config.json` gains top-level `turboBatch` with enum `auto` | `on` | `off` in `.sdw/config.schema.json` (invalid values fail config validation naming the key); a missing key reads as `off`, and the consumer template default is `off`. The value and any CLI `--turbo` are snapshotted into the batch manifest at creation; resume uses the snapshot, so config edits mid-batch apply to the next batch only. Per item, the decision basis is recorded in the manifest entry (`modeDecision`: mode, basis, AC count, target-file count): `auto` delegates turbo only when spec-text counts fit (AC lines at most 15, named existing target paths at most 6) and finalizes at the Step 3 slot with blueprint-resolved counts, falling back to the full DAG path rather than refusing when the resolved count exceeds a limit; `on` and batch `--turbo` force turbo for every item with guardrail counts recorded as bypassed warnings; `off` or absent runs every item full. Batch `--turbo` overrides config for that batch. Single-run `--turbo` refusal semantics (AC3) are unchanged: refusal only applies to an explicitly flagged single run, never to a batch item.
10. **Docs sync:** `README.md` (hero line, 8-step table note, mermaid diagram branch, stage list), `FEATURES.md` entry beside second-pass, `GLOSSARY.md` term, and `docs/index.html` copy plus a Turbo tab mirroring the Second-pass tab; regenerate the site island with `node scripts/build-site.cjs` and run the site tests.

### Design Intent

Two coordinated paths in one state machine: the orchestrator defaults to the full eight steps, and `--turbo` records an explicit, per-run waiver of exactly three steps while every retained gate (Step 4 verification, Step 6 security and delivery commit, Step 8 gates and PR convergence) keeps its current strength. The waived judgment work is partly replaced deterministically (guardrail, Step 2-lite resolutions, evidence completeness) because those checks cost no LLM round and no pause. Skipped is a recorded terminal state with a reason, never an absent step, so reports, resume, and the ship-pr gate can all tell a waived gate from a missing one.

### Prior Work Sweep

Constitution current state read as enrichment input: `.sdw/specs/constitution/area-sdw-run.md` (synthesized-through 100, eight-step shape and step contracts) and `.sdw/specs/constitution/area-sdw-ship-pr.md` (synthesized-through 102, Step 8 convergence and run-state gate). Existing skip precedents in `skills/sdw-run/scripts/sdw_run.cjs` (`--skip-review`, `--skip-pr`, `--second-pass` skipped-step recording, unattended gap auto-resolution) and the ship-pr score gate at `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` lines 735-745. Amended 2026-12-14 with the compensating controls above per maintainer selection after the full-vs-turbo analysis. This specification changes no Step 8 behavior for full runs.

## Acceptance Criteria

- AC1: When a run starts without `--turbo`, the system shall execute the full eight steps including DAG decomposition, judge scoring, and local code review.
- AC2: When a run starts with `--turbo` and passes eligibility, the system shall record Steps 3, 5, and 7 as skipped with a turbo reason and shall dispatch exactly one implementation task for the whole specification.
- AC3: If a turbo specification has more than 15 acceptance criteria or more than 6 resolved target files, then the system shall refuse turbo before dispatch naming the counts and the remedy of a full run or a split specification.
- AC4: While a turbo Step 2 runs without `--interactive`, the system shall auto-resolve decision gaps with recommended defaults recorded in the blueprint artifact instead of pausing for grilling.
- AC5: When turbo task evidence is submitted, the system shall reject evidence that lacks a resolvable pointer for any acceptance criterion, naming the missing criteria before any checkpoint commit.
- AC6: When turbo worker evidence is accepted, the system shall apply the same checkpoint commit, security gate, and verification gates as the full path applies.
- AC7: The system shall never skip Step 8 or its PR fix and converge loop in turbo mode, and `--skip-pr` shall remain a separate orthogonal flag.
- AC8: While the ship-pr run-state gate evaluates a turbo run with a recorded Step 5 skip, the gate shall pass the score check as turbo-satisfied, while a full run with a missing score shall still fail that check.
- AC9: When a run is resumed, the system shall inherit the mode recorded at creation, and a mismatched `--turbo` flag on resume shall be refused with a clear error.
- AC10: If a score submit or review submit targets a turbo run, then the system shall refuse it with a clear error naming the steps turbo skips.
- AC11: When `--dry-run` is combined with `--turbo`, the printed plan shall list Steps 3, 5, and 7 as skipped, Step 8 as retained, and the preliminary size-guardrail verdict.
- AC12: While a turbo run proceeds without an explicit `--worktrees` flag, the system shall not create per-task worktrees for the single synthetic task.
- AC13: The pull request body and delivery report of a turbo run shall state that judge scoring and local code review were skipped and that review is delegated to CI.
- AC14: When `turboBatch` is `auto`, the system shall delegate an item in turbo mode only when spec AC count is at most 15 and named target files are at most 6, and an item exceeding either limit after Step 2 shall fall back to the full path at Step 3.
- AC15: When `turboBatch` is `on` or the batch `--turbo` switch is passed, the system shall run every batch item in forced turbo mode with guardrail counts recorded as bypassed warnings.
- AC16: When `turboBatch` is `off` or absent, the system shall run every batch item on the full path unless the batch `--turbo` switch overrides the config.
- AC17: When batch CLI and config disagree, the system shall apply the CLI switch over `turboBatch` and record the decision basis per item in the batch manifest.
- AC18: The README diagram, feature list, glossary, website copy, and regenerated site island shall describe both paths with the full eight-step path as the default.

## Invariants & Edge Cases

- Producers: the `--turbo` flag at run creation records the run mode; for batch runs the `turboBatch` config value and batch `--turbo` switch are snapshotted into the manifest at creation and each item's `modeDecision` is produced at delegation (and finalized at the Step 3 slot for `auto` items); Step 2-lite produces the blueprint under unattended semantics; the guardrail producer is the Step 2-resolved AC count and target-file list; Step 3/5/7 producers are replaced by recorded skipped states; the synthetic turbo task is produced by the orchestrator in place of the DAG planner output; the evidence-completeness gate produces acceptance or a named rejection at task finish.
- Consumers: `sdw-batch` queue loop consumes the per-item mode decision and forwards the recorded mode to each delegated run; Step 4 dispatch consumes the single turbo task through the same task next/finish and checkpoint contract; `sdw-ship-pr` run-state gate consumes the recorded Step 5 skip; resume consumes the recorded mode; reviewers and CI consume the PR-body turbo disclosure; `sandbox promote` keeps its own post-merge judge and review re-evaluation unchanged (turbo applies to the originating run only).
- Ordering keys: step numbers are never renumbered; single-run mode is decided once at creation before Step 2 ends and resume inherits it; batch precedence is CLI switch over snapshotted config over absent-key `off`, evaluated per item at delegation; the guardrail evaluates after Step 2 target resolution and before dispatch; the evidence gate evaluates at task finish before the checkpoint commit.
- Legacy data: run states written before this change carry no mode field and read as full; consumer configs without `turboBatch` read as `off` and batch manifests written before this change carry no mode decision and resume as full; their missing-score ship failures behave exactly as today.
- Multi-attempt and failure-after-success sequences: batch resume uses the manifest snapshot (config edits mid-batch do not flip started or pending items); an `auto` batch item that exceeds limits after Step 2 falls back to full at Step 3 inside the same run; rejected turbo evidence leaves the task dispatched for correction and resubmission; a guardrail-refused run stays refused on resume (mode lock) until the maintainer starts a new full run; a resumed turbo run re-drives Step 8 convergence exactly like a full run (including review_pending redrive); a turbo run whose Step 8 loop exhausts fixer rounds pauses and resumes on the same retained loop, never by retroactively running Steps 3, 5, or 7.

## Notes

- Imported locally as spec 00142 (direct maintainer order, 2026-12-14); rewritten at authoring to the current spec standard, not tracker-imported. Amended the same day with guardrail, Step 2-lite, evidence-completeness gate, worktree default, and PR disclosure per maintainer selection; amended again the same day with the `sdw-batch` `turboBatch` auto/on/off config, batch `--turbo` switch override, and batch evals per maintainer order.
- `--skip-review` keeps its standalone contract; turbo subsumes its effect for Step 7 but does not remove or repurpose the flag.
- Turbo relies on CI/CD checks and branch protection the consuming project already configured; the product records the delegation but cannot guarantee a CI review exists. The start banner and PR body say so; a Step 8 loop converging with zero review threads is not a passed review and the report must not present it as one.

- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.
- Zero new runtime dependencies (Node 22 standard library only); portable `/` paths.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Per-item batch CLI selection (flagging individual list entries) | The batch switch is all-items by design; mixed batches arise from `auto` size selection, not from flags |
| A `turboMode` config key or auto-selection heuristics | Flag-only explicit opt-in; urgency wording must never select turbo by inference |
| Skipping tests, the security gate, ship-pr gates, or the PR converge loop | Turbo waives only Steps 3, 5, and 7; retained gates keep full strength |
| Adding a CI review provider or a micro-judge | Delegation targets the project's existing CI/CD, and the deterministic evidence gate replaces the judge's coverage check without an LLM round |
| Turbo conversion of a refused or full run | Mode locks at creation; remedy is a new run, never an in-place path switch |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|---------------|-----------|-----------|
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |
| Interface | Flag-only `--turbo` on run/resume; no config key | A config default could silently widen the waiver beyond per-run intent | n |
| Mode locking | Mode recorded at creation; mismatched resume flag refused | Prevents mid-run path switching that orphan tasks or scores | y |
| Size guardrail thresholds | Refuse above 15 ACs or 6 resolved target files | 15 ACs is the existing split signal; one worker scope fence degrades beyond a handful of files | y |
| Step 2-lite gaps | Auto-resolve with recommended defaults unless `--interactive` | Grilling pauses dominate quick-fix wall clock; resolutions stay recorded and reviewable | y |
| Evidence pointer contract | Every AC maps to an existing project-relative file, optional `::test` or `:line` suffix | Deterministic resolvability without a test-runner dependency | n |
| Worktrees | Turbo implies no per-task worktrees unless `--worktrees` explicit | Single task has nothing to integrate in parallel; setup is pure overhead | y |
| Batch behavior | `turboBatch` auto/on/off per item; missing key reads as `off`; batch `--turbo` overrides config | Maintainer-directed batch selection; absent default `off` preserves today's all-full batches | y |
| Auto eligibility metric | Pre-delegation spec-text counts, finalized at Step 3 with blueprint counts and full-path fallback | Batch must decide before delegation, but only the in-run slot sees blueprint-resolved files; fallback keeps batch continuity where single-run refusal would halt a queue | n |
| Forced turbo scope | `on` and batch `--turbo` bypass the size guardrail as recorded warnings, never refusals | Explicit maintainer forcing is the recorded risk acceptance; the queue must not halt on size | n |
| Config snapshot | `turboBatch` and CLI switch snapshotted in the manifest at batch creation | Resume stays deterministic when config changes mid-batch | n |
| Synthetic task targets | Existing fail-closed target resolution, no slug fallback | A turbo task with invented target files would checkpoint the wrong paths | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |
| Turbo fixture | Short-path state walk exercises Steps 1, 2, 4, 6, 8 with 3, 5, 7 skipped | Run-state fixture test beside existing sdw-run suites |
| Guardrail fixture | 16-AC and 7-target-file specs refuse turbo; boundary sizes pass | Fixture runs at the Step 3 slot |
| Evidence gate fixture | Missing AC pointer and nonexistent-file pointer reject before checkpoint | Task-finish fixture with named missing criteria |
| Step 2-lite fixture | Turbo gaps auto-resolve recorded; `--interactive` still pauses | Blueprint artifact inspection |
| Ship gate fixture | Turbo-satisfied score passes while full-run missing score fails | `sdw_ship_pr` run-state gate tests |
| Config schema | `turboBatch` enum auto/on/off valid; invalid value rejected naming the key; missing key reads `off` | `sdw-config check` fixture plus template grep |
| Batch evals | Auto, forced, off, override, invalid, and resume-snapshot scenarios pass | New cases in `skills/sdw-batch/evals/evals.json` plus batch suites |
| Docs sync | README diagram, site copy, and regenerated island describe both paths | `node scripts/build-site.cjs` plus site tests |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Run start banner names the recorded mode; skipped steps carry the turbo reason in run state and delivery report.
- Guardrail verdict line names AC count, target-file count, and pass or refuse outcome in dry-run and at the Step 3 slot.
- Evidence rejection output names each uncovered acceptance criterion; acceptance records the pointers used.
- Ship-pr gate board distinguishes a passed score from a turbo-satisfied score.
- PR body contains the turbo disclosure line for turbo runs and never for full runs.
- Batch status and summary show per-item mode with its decision basis (cli-forced, config-on, config-auto, auto-fallback, config-off, config-absent) and counts.

### Negative & Failing Test Scenarios

- Turbo on a 16-AC spec or a 7-target-file spec: expect refusal before dispatch naming counts and remedy, no synthetic task.
- `--turbo` on resume of a full-mode run: expect refusal naming the recorded mode, no state mutation.
- Turbo evidence missing a pointer for one AC, or pointing at a nonexistent file: expect rejection naming that AC and no checkpoint commit.
- Turbo with `--interactive`: expect the Step 2 grilling pause to remain available.
- `score submit` or `review submit` against a turbo run: expect refusal naming Steps 5 and 7 as turbo-skipped.
- Turbo run reaching Step 8 without a recorded Step 5 skip: expect the ship-pr gate to fail it like any missing score.
- Full run with a missing score at Step 8: expect failure unchanged from today.
- Urgency wording without the flag at the router surface: expect the full path, never inferred turbo.
- Batch `auto` item exceeding size limits after Step 2: expect full-path fallback at Step 3, not a refused or halted batch.
- Invalid `turboBatch` value in config: expect batch start to fail naming the key and allowed values, no items delegated.

### Batch Turbo Evals

Eval fixtures to add in `skills/sdw-batch/evals/evals.json` during implementation (expected mode per item, recorded in manifest `modeDecision`):

| Eval | Setup | Expected |
|------|-------|----------|
| auto-mixed | `turboBatch: auto`, list holds one small spec and one spec over the AC limit | Small item turbo, large item full, queue completes both |
| auto-fallback | `turboBatch: auto`, spec fits by named paths but blueprint resolves over 6 target files | Item falls back to full at Step 3, basis recorded, batch continues |
| on-forced | `turboBatch: on`, list holds an oversized spec | Item runs forced turbo, guardrail counts recorded as bypassed warning, no refusal |
| cli-forces-all | `turboBatch: off` plus batch `--turbo` switch | Every item forced turbo (CLI overrides config) |
| cli-beats-auto | `turboBatch: auto` plus batch `--turbo` switch | Every item forced turbo, including oversized |
| config-absent | No `turboBatch` key, no switch | Every item full path (default off) |
| config-off | `turboBatch: off`, no switch | Every item full path |
| invalid-value | `turboBatch: turbo` (not in enum) | Batch start fails naming key and allowed values, nothing delegated |
| resume-snapshot | Batch paused, config changed to `on`, then resumed | Pending items keep snapshot decisions from creation; new batch picks up `on` |

## Memory Reconciliation

- Consulted: per-spec enrichment consult on 2026-12-14 (`sdw-memory query "sdw-run turbo fast path skip steps dag judge review"` returned only generic local-trap hints with `spec-memo:0 hints`; `memo search` for turbo, DAG decomposition, judge/review skip, and quick-fix topics returned no vault traps); constitution areas `area-sdw-run.md` and `area-sdw-ship-pr.md` read as current-state input.
- Fixed by this spec: n/a because no active trap records this gap; the short path is an absent capability, not a recorded defect.
- Not fixed: `ship-pr-needs-gh-json-checks` remains active (turbo leans harder on PR checks, and spec 00137 owns empty-rollup termination), and `node22-pin-for-sdw-run-gates` remains active until spec 00138 delivers; neither is retired by this specification.
