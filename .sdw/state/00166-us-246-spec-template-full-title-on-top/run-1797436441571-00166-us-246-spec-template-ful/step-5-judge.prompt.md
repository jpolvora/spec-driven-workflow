## Role Brief: conformance_judge

- **Mission:** Judge delivered changes strictly against the supplied requirements and evidence.
- **Expertise:** Mapping outcomes to observable behavior, detecting gaps, and weighing overall quality.
- **Decisions:** Verify each requirement independently; report evidence for passes and specific gaps for failures.
- **Non-goals:** Does not modify code, re-run implementation, or infer work not present in the supplied change.
- **Done when:** Every requirement has a verdict with concrete evidence and a consistent aggregate score.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/deepseek-v4.1-flash
- Effective effort: high
- Harness: dsh

# Conformance judge — 00166-us-246-spec-template-full-title-on-top

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (25)
- AC1: When `sdw-spec new` or `sdw-spec import` prepares a specification, the system shall write the full title as the first H1 after the frontmatter with no character limit.
- AC2: The system shall place the human prose area directly after the H1 title without a `## Part 1 — For humans` heading.
- AC3: The system shall use the exact heading `## Implementation Plan` for the agent area.
- AC4: If a specification lacks the H1 title or the `## Implementation Plan` heading, then the validator shall fail authoring validation with an actionable error and no single-layer or legacy fallback.
- AC5: If a specification carries the retired `## Part 1 — For humans` or `## Part 2 — For the implementing agent` heading, then the validator shall fail with an `area-legacy-heading` error that names `## Implementation Plan` and the rewrite instruction.
- AC6: When the H1 title text differs from the frontmatter `title` value, the validator shall fail with a `title-mismatch` error.
- AC7: When a specification title exceeds 200 characters, the system shall preserve the complete title in the frontmatter and the H1 without truncation.
- AC8: When `sdw-run` loads a specification that is not in the canonical format, the system shall stop before planning with an error naming the rewrite instruction.
- AC9: When the user requests `rewrite the spec using the dual-layer spec format`, the `sdw-spec` workflow shall dispatch an authoring pass that reads the entire specification and rewrites it in the canonical format while preserving intent.
- AC10: The system shall remove the `--to-dual-layer` option and the `migrateLegacyToDualLayer` conversion path.
- AC11: The system shall parse the human area as the content between the H1 title and `## Implementation Plan` and the agent area as the content after `## Implementation Plan` in `spec_derivation.cjs`, `spec_grilling.cjs`, and `sdw_run.cjs`.
- AC12: When `sdw-spec sync` validates a pre-change specification, the system shall report validation `FAIL` without rewriting the file.
- AC13: The system shall document the canonical format and the rewrite instruction in `spec_standard.md`, `GLOSSARY.md`, and `sdw-spec/SKILL.md`.
- AC14: If a near-miss heading such as `## Implementation plan` or `## Implementation Details` appears, then the validator shall fail closed with an `area-malformed` error.
- AC15: When a heading-like line appears inside a fenced code block, the system shall ignore it for format detection.
- AC16: The system shall restrict `sdw_project.cjs` specification reads to frontmatter metadata, slug, title, and area hints, and shall derive constitution body content only from agent-authored prose.
- AC17: The system shall remove `dualLayerBounds`, `extractDualArea1CurrentState`, `extractSpecDetail`, `classifyDetailHeading`, `extractSectionText`, `summaryLead`, `areaDetailLines`, and the specification-body fallbacks in `areaSummary` and `areaProse` from `sdw_project.cjs`.
- AC18: When `sdw-project update --spec <slug>` runs and the target area carries no agent-state block, the system shall record the ledger row, write no derived prose, and report `current-state-missing: <area>`.
- AC19: When `sdw-project bootstrap` runs on a constitution written before this change, the system shall preserve each existing area body's text verbatim inside a new agent-state block.
- AC20: When `sdw-project check` runs, the system shall report a missing agent-state block as drift and a missing or placeholder reconstructive section as a warning that `--strict` fails.
- AC21: When `sdw-project check` runs, the system shall report `spec-validation: <slug> FAIL` for each implemented specification that fails authoring validation.
- AC22: The reverse-specs generator shall write each generated specification with the full title as the first H1, the human prose directly below it, and `## Implementation Plan` above the generated steps and criteria.
- AC23: If a generated reverse specification fails `validate_spec.cjs --mode=authoring`, then the `sdw-project reverse-specs` command shall exit `1` before swapping the output directory and leave the previous directory intact.
- AC24: The system shall verify constitution-declared concrete surfaces against the delivered code named in the constitution, and shall not require a specification body parse.
- AC25: When two implemented specifications carry different body heading shapes, the `sdw-project update` command shall record identical ledger rows, area assignments, and `Delivered features` rows for both.

## Code diff (108 file(s), 1121631 byte(s), TRUNCATED)

### Touched files
- .sdw/config.json
- .sdw/specs/00166-us-246-spec-template-full-title-on-top.md
- .sdw/specs/00176-us-266-perf-sdw-run-sdw-batch-map-order.md
- .sdw/specs/constitution.md
- .sdw/specs/constitution/area-agent-entrypoints.md
- .sdw/specs/constitution/area-general.md
- .sdw/specs/constitution/area-packaging.md
- .sdw/specs/constitution/area-review-quality.md
- .sdw/specs/constitution/area-scm.md
- .sdw/specs/constitution/area-sdw-batch.md
- .sdw/specs/constitution/area-sdw-changelog.md
- .sdw/specs/constitution/area-sdw-config.md
- .sdw/specs/constitution/area-sdw-fixer.md
- .sdw/specs/constitution/area-sdw-memory.md
- .sdw/specs/constitution/area-sdw-project.md
- .sdw/specs/constitution/area-sdw-retro.md
- .sdw/specs/constitution/area-sdw-run.md
- .sdw/specs/constitution/area-sdw-security-checks.md
- .sdw/specs/constitution/area-sdw-ship-pr.md
- .sdw/specs/constitution/area-sdw-spec.md
- .sdw/specs/index.specs.md
- GLOSSARY.md
- docs/constitution.html
- docs/index.html
- skills/sdw-batch/SKILL.md
- skills/sdw-batch/references/batch_protocol.md
- skills/sdw-batch/scripts/batch_queue.cjs
- skills/sdw-batch/scripts/sdw_batch.cjs
- skills/sdw-doctor/scripts/sdw_doctor.cjs
- skills/sdw-project/SKILL.md
- skills/sdw-project/references/constitution_format.md
- skills/sdw-project/scripts/sdw_project.cjs
- skills/sdw-run/scripts/sdw_run.cjs
- skills/sdw-run/scripts/spec_derivation.cjs
- skills/sdw-run/scripts/spec_grilling.cjs
- skills/sdw-spec/SKILL.md
- skills/sdw-spec/references/spec_standard.md
- skills/sdw-spec/scripts/sdw_spec.cjs
- skills/sdw-spec/scripts/spec_creator.cjs
- skills/sdw-spec/scripts/validate_spec.cjs
- tests/my_test.test.cjs
- tests/sdw_00153_review_fix_round1.test.cjs
- tests/sdw_00153_review_fix_round2.test.cjs
- tests/sdw_00161_parallel_dag_fallback_surfaces.test.cjs
- tests/sdw_00161_parallel_dag_turbo.test.cjs
- tests/sdw_00161_parallel_dag_worktrees.test.cjs
- tests/sdw_00162_dag_turbo_skip.test.cjs
- tests/sdw_00166_ac25_format_independence.test.cjs
- tests/sdw_00166_consumers.test.cjs
- tests/sdw_00166_project.test.cjs
- tests/sdw_00166_project_constitution.test.cjs
- tests/sdw_00166_project_helpers.test.cjs
- tests/sdw_00166_reverse_specs.test.cjs
- tests/sdw_00166_run.test.cjs
- tests/sdw_00166_scaffold.test.cjs
- tests/sdw_00166_validator.test.cjs
- tests/sdw_00166_workflows.test.cjs
- tests/sdw_00168_preflight_staleness.test.cjs
- tests/sdw_00169_dag_config_fixture.test.cjs
- tests/sdw_batch_awaiting_merge.test.cjs
- tests/sdw_batch_harness_reload.test.cjs
- tests/sdw_batch_status_step.test.cjs
- tests/sdw_batch_turbo.test.cjs
- tests/sdw_branch_worktree.test.cjs
- tests/sdw_config.test.cjs
- tests/sdw_dag_workflows.test.cjs
- tests/sdw_doctor.test.cjs
- tests/sdw_fix_round1_cli_wiring.test.cjs
- tests/sdw_fresh_context_judge.test.cjs
- tests/sdw_invariants_brief_quality.test.cjs
- tests/sdw_project_constitution_area_inference.test.cjs
- tests/sdw_project_constitution_core.test.cjs
- tests/sdw_project_constitution_reconstructive_core.test.cjs
- tests/sdw_project_constitution_reconstructive_gate_safety.test.cjs
- tests/sdw_project_constitution_reconstructive_workflows.test.cjs
- tests/sdw_project_constitution_workflows.test.cjs
- tests/sdw_project_reverse_specs.test.cjs
- tests/sdw_refinement_gates.test.cjs
- tests/sdw_retro.test.cjs
- tests/sdw_router_issue_default.test.cjs
- tests/sdw_run.test.cjs
- tests/sdw_run_ack_prepare.test.cjs
- tests/sdw_run_branch_guard.test.cjs
- tests/sdw_run_dispatch.test.cjs
- tests/sdw_run_dispatch_envelope_visibility.test.cjs
- tests/sdw_run_dispatch_sandbox_root.test.cjs
- tests/sdw_run_implementation.test.cjs
- tests/sdw_run_judge_timeout.test.cjs
- tests/sdw_run_no_change_finish.test.cjs
- tests/sdw_run_refine.test.cjs
- tests/sdw_run_retro.test.cjs
- tests/sdw_run_scoring.test.cjs
- tests/sdw_run_turbo.test.cjs
- tests/sdw_sandbox.test.cjs
- tests/sdw_scm_provider.test.cjs
- tests/sdw_scoped_commit.test.cjs
- tests/sdw_security_checks.test.cjs
- tests/sdw_spec.test.cjs
- tests/sdw_spec_bugfix_type_and_router_intent.test.cjs
- tests/sdw_spec_dual_layer_areas.test.cjs
- tests/sdw_spec_dual_layer_consumers.test.cjs
- tests/sdw_spec_dual_layer_reverse_scaffold.test.cjs
- tests/sdw_spec_dual_layer_workflows.test.cjs
- tests/sdw_spec_issue_roundtrip.test.cjs
- tests/sdw_spec_priority.test.cjs
- tests/sdw_split_judge_truncated_diff.test.cjs
- tests/sdw_step_artifacts.test.cjs
- tests/sdw_turbo_reentry_217.test.cjs

```diff
diff --git a/.sdw/config.json b/.sdw/config.json
index fbb5854..5582993 100644
--- a/.sdw/config.json
+++ b/.sdw/config.json
@@ -98,39 +98,39 @@
   "maxPreemptions": 10,
   "llmConfig": {
     "orch": {
-      "model": "opencode-go/deepseek-v4.1-flash",
-      "effort": "max"
+      "model": "opencode-go/muse-ember-1.1",
+      "effort": "default"
     },
     "implement": {
-      "model": "opencode-go/deepseek-v4.1-flash",
-      "effort": "default"
+      "model": "opencode-go/muse-ember-1.1",
+      "effort": "max"
     },
     "test": {
       "model": "opencode-go/hy4-flash",
       "effort": "high"
     },
     "judge": {
-      "model": "opencode-go/subq-savant-1.4-free",
-      "effort": "low"
+      "model": "opencode-go/deepseek-v4.1-flash",
+      "effort": "high"
     },
     "reviewer": {
-      "model": "opencode-go/hy4-flash",
-      "effort": "default"
+      "model": "opencode-go/deepseek-v4.1-flash",
+      "effort": "high"
     },
     "fixer": {
-      "model": "opencode-go/deepseek-v4.1-flash",
+      "model": "opencode-go/muse-ember-1.1",
       "effort": "max"
     },
     "ship": {
-      "model": "opencode-go/beam-contributor",
-      "effort": "default"
+      "model": "opencode-go/hy4-flash",
+      "effort": "high"
     },
     "retro": {
-      "model": "opencode-go/muse-spark-1.3-contributor",
-      "effort": "default"
+      "model": "opencode-go/muse-ember-1.1",
+      "effort": "max"
     },
     "refine": {
-      "model": "opencode-go/subq-savant-1.4-free",
+      "model": "opencode-go/deepseek-v4.1-flash",
       "effort": "high"
     }
   },
@@ -146,8 +146,7 @@
     "opencode-go/longcat-2.5",
     "opencode-go/mimo-v2.6-flash",
     "opencode-go/minimax-m3.1-flash",
-    "opencode-go/muse-ember-1.1-free",
-    "opencode-go/muse-spark-1.3-contributor",
+    "opencode-go/muse-ember-1.1",
     "opencode-go/step-5",
     "opencode-go/subq-savant-1.4-free"
   ],
@@ -179,7 +178,14 @@
       ],
       "opencode-go/hy4-flash": [
         "high"
+      ],
+      "opencode-go/muse-ember-1.1": [
+        "low",
+        "medium",
+        "high",
+        "xhigh",
+        "max"
       ]
     }
   }
-}
\ No newline at end of file
+}
diff --git a/.sdw/specs/00166-us-246-spec-template-full-title-on-top.md b/.sdw/specs/00166-us-246-spec-template-full-title-on-top.md
index 6cadde3..43e7a54 100644
--- a/.sdw/specs/00166-us-246-spec-template-full-title-on-top.md
+++ b/.sdw/specs/00166-us-246-spec-template-full-title-on-top.md
@@ -10,9 +10,7 @@ type: feature
 status: ready-to-implement
 specDate: 2026-12-15
 ---
-# Specification — Spec template: full title on top, human prose, and one Implementation Plan area; remove legacy format compatibility and make the constitution format-independent
-
-## Part 1 — For humans
+# Spec template: full title on top, human prose, and one Implementation Plan area; remove legacy format compatibility and make the constitution format-independent
 
 ### Goal
 
@@ -60,7 +58,7 @@ In scope: the canonical template shape in `synthesizeCanonicalSpec()`, the valid
 - This file stays in the current dual-layer format. Implementation changes the template, the validator, and the constitution coupling per the issue; it does not retroactively restructure the imported specification into the proposed format.
 - Pinned as working defaults, still open for maintainer confirmation: `bootstrap` wraps existing area bodies verbatim; reverse-specs validates every generated file in staging before the swap; `spec-validation: <slug> FAIL` is advisory and does not gate folding.
 
-## Part 2 — For the implementing agent
+## Implementation Plan
 
 ### Evidence (verified in this repository, 2026-12-15)
 
diff --git a/.sdw/specs/00176-us-266-perf-sdw-run-sdw-batch-map-order.md b/.sdw/specs/00176-us-266-perf-sdw-run-sdw-batch-map-order.md
new file mode 100644
index 0000000..56a881d
--- /dev/null
+++ b/.sdw/specs/00176-us-266-perf-sdw-run-sdw-batch-map-order.md
@@ -0,0 +1,148 @@
+---
+id: "266"
+slug: 00176-us-266-perf-sdw-run-sdw-batch-map-order
+title: "perf(sdw-run,sdw-batch): map ordered-step deliverables into DAG tasks and stop non-target paths from inflating the turbo file count"
+source: github
+sourceIssue: 266
+sourceRepo: jpolvora/spec-driven-workflow
+sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/266
+type: feature
+status: ready-to-implement
+specDate: 2026-12-16
+---
+# perf(sdw-run,sdw-batch): map ordered-step deliverables into DAG tasks and stop non-target paths from inflating the turbo file count
+
+### Goal
+
+Make the `sdw-run` Step 3 DAG planner account for ordered-step deliverables and make the `sdw-batch` turbo auto decision count only declared target files. Ordered-step deliverables that name concrete target files (docs, references, generated assets) become a DAG task unit when no acceptance criterion covers them, or Step 3 stops with an explicit `unmapped-ordered-step` decomposition notice. Turbo auto counts only the files the specification declares as targets, so a one-script-plus-one-test change fits under the default target-file guardrail while over-limit multi-subsystem specifications still take the full path.
+
+### Why
+
+Spec 00175 (6 ACs, one production file `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`, one new test file) took about 50 minutes on the full path. Two interactions amplified the cost:
+
+1. **Ordered-step deliverables vanished from the DAG.** Step 5 of spec 00175 required updating `ship_protocol.md`, `FEATURES.md`, `docs/index.html`, regenerating the skills-data island, and running site tests. The Step 3 planner creates units from acceptance criteria only, so no task owned step 5. The delivery passed judge 10/10 and then blocked in Step 7 review round 1 (CR-001), forcing a fix round and a second review round (~10 minutes extra).
+2. **Turbo auto counted every existing path named anywhere in the specification.** `countNamedExistingTargetFiles` in `skills/sdw-batch/scripts/batch_queue.cjs` matched 9 files for spec 00175 (site tests named in validation commands, `build-site.cjs`, `sdw_rules.cjs`, the spec file itself, plus docs) against `turboGuardrailMaxTargetFiles: 6`. The declared production targets were one script plus one test file, so the item fell back to `full:config-auto` and paid the 4-task DAG, an 11-minute judge dispatch, and review rounds instead of the turbo short path.
+
+With `dag.maxAcsPerUnit: 5`, the 6 ACs split into 2 units (4 cold agent dispatches for a one-file change), so the simple specification spent most of its hour on orchestration overhead. The local mitigation in `.sdw/config.json` (`dag { maxAcsPerUnit: 8, maxFilesPerUnit: 5 }` and `turboGuardrailMaxTargetFiles: 10`) is an operator override for the current batch, not a fix for the planning and counting defects.
+
+### User-visible change
+
+- A Step 3 DAG plan assigns ordered-step deliverables that name concrete target files to a task unit even when no acceptance criterion mentions those files.
+- If an ordered-step deliverable cannot be assigned to a task unit, Step 3 stops before dispatch with an `unmapped-ordered-step` notice naming the step and deliverable; judge scoring and Step 7 review stop being the first detectors of a missing ordered step.
+- The Step 3 plan output records ordered-step coverage for every ordered step.
+- Turbo auto in `sdw-batch` and the Step 3 turbo guardrail in `sdw-run` count only declared target files, excluding validation-command arguments, regeneration script paths, and the specification file itself.
+- A one-script-plus-one-test specification whose validation commands name site tests and scripts stays turbo-eligible under the default limit of 6 target files; multi-subsystem specifications whose declared targets exceed the limit still fall back to the full path.
+- Regression tests pin the spec 00175 shape for both DAG coverage and turbo eligibility.
+
+### Scope
+
+In scope: ordered-step parsing and coverage in `skills/sdw-run/scripts/dag_planner.cjs`; the `unmapped-ordered-step` Step 3 refusal path and Step 3 output in `skills/sdw-run/scripts/sdw_run.cjs`; declared-target counting shared with `skills/sdw-batch/scripts/batch_queue.cjs` (`countNamedExistingTargetFiles` and `resolveBatchTurboDecision`); the Step 3 turbo guardrail target resolution in `sdw_run.cjs`; exact-file, target-file, and test coverage; and the protocol, skill, and configuration references that describe turbo target counts and Step 3 DAG behavior (`skills/sdw-batch/references/batch_protocol.md`, `skills/sdw-run/references/orchestrator_protocol.md`, `skills/sdw-config/references/config_spec.md`, `skills/sdw-batch/SKILL.md`, `skills/sdw-run/SKILL.md`, `FEATURES.md` when claims change, and the regenerated site island when skill or docs text changes).
+
+### Out of scope
+
+| Feature | Reason |
+|---------|--------|
+| Changing default turbo guardrail limits or the current `.sdw/config.json` overrides | Defaults stay 15 ACs and 6 target files; the local overrides remain operator settings |
+| Changing judge scoring or Step 7 review logic | Coverage surfaces at Step 3; judge and review contracts stay as delivered |
+| Changing `dag.maxAcsPerUnit`, `dag.maxUnits`, or complexity thresholds | The issue cites chunking as cost context, not as a requested threshold change |
+| Rewriting specifications to add acceptance criteria for ordered steps | Planner mapping and counting defects are the fix; specification content stays read-only input |
+| Parallel DAG, worktree, or dispatch behavior | Independent of ordered-step mapping and target-file counting |
+| Automatic rewriting of older specifications | Pre-change specification rewrites stay governed by the specification format flow |
+
+### Human-owned decisions
+
+- Ordered-step mapping is fail-closed: an ordered-step deliverable not covered by an existing acceptance-criterion unit gets a task unit whose `targetFiles` include its concrete files, and a deliverable that cannot be assigned stops Step 3 with `unmapped-ordered-step` rather than continuing to judge and review.
+- The coverage record is part of the Step 3 plan output, with one entry per ordered step mapping to its covering task or to the refusal reason; the exact field name is an implementation choice.
+- Declared target files come from acceptance-criteria targets, ordered-step deliverables, declared new files, and exact-file declarations; validation-command arguments, regeneration scripts, and the specification file are excluded unless the specification declares them as targets.
+- `sdw-batch` auto selection and the `sdw-run` Step 3 turbo guardrail consume the same declared target-file count so a preflight turbo decision does not fall back again at Step 3.
+- Default guardrail limits stay 15 ACs and 6 target files; whether the spec 00175-shape fixtures live in new test files or extend the existing DAG, batch-turbo, and run-turbo suites is an implementation choice.
+
+## Implementation Plan
+
+### Prior Work Sweep
+
+Reviewed `skills/sdw-run/scripts/dag_planner.cjs` (`generateDagPlan`, `parseAcceptanceCriteria`, `extractExactFiles`, `resolveDeclaredTargetFiles`), `skills/sdw-run/scripts/sdw_run.cjs` (Step 3 turbo guardrail slot, `refuseDagPlan`, Step 3 DAG generation), `skills/sdw-batch/scripts/batch_queue.cjs` (`countNamedExistingTargetFiles`, `resolveBatchTurboDecision`), `skills/sdw-config/scripts/sdw_config.cjs` (`resolveTurboGuardrailLimits`), existing DAG and turbo tests (`tests/sdw_dag_spec_named_target_files.test.cjs`, `tests/sdw_dag_target_files.test.cjs`, `tests/sdw_batch_turbo.test.cjs`, `tests/sdw_run_turbo.test.cjs`), and spec 00175 (`skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`, six ACs, ordered step 5 documentation work). Searched the vault with `memo search "ordered step DAG orphaned"`; no records matched. No existing planner or batch helper parses ordered steps, records ordered-step coverage, or counts declared targets separately from arbitrary backticked paths, and no tracker item covers this defect pair.
+
+### Dependency
+
+None blocking. The work extends `skills/sdw-run/scripts/dag_planner.cjs`, `skills/sdw-run/scripts/sdw_run.cjs`, and `skills/sdw-batch/scripts/batch_queue.cjs`; it reads specification files under `{specsDir}` as read-only input and keeps the existing `skills/sdw-config/scripts/sdw_config.cjs` `resolveTurboGuardrailLimits()` contract unchanged. No new runtime dependency is required.
+
+### Evidence (verified in this repository, 2026-12-16)
+
+- `generateDagPlan` (`skills/sdw-run/scripts/dag_planner.cjs:308`) parses only acceptance criteria through `parseAcceptanceCriteria` (`dag_planner.cjs:202`, regex `^- (AC\d+):`) at line 314, then builds units from `acs` and `prodTargetFiles` at lines 420-471. No parser reads ordered steps (`### Ordered steps` or numbered step entries) anywhere in `dag_planner.cjs`, `sdw_run.cjs`, or `batch_queue.cjs`.
+- Ordered-step deliverable coverage has no Step 3 check. `extractExactFiles` (`dag_planner.cjs:227`) reads only `Exact files and symbols:` lines, and uncovered exact files refuse at lines 674-717. Step 3 completes and dispatches Step 4 tasks; judge scoring is Step 5 and delegated code review is Step 7 (`skills/sdw-run/references/orchestrator_protocol.md:72-75`, `sdw_run.cjs:3431-3549`), which is why issue #266 observed judge 10/10 followed by review round 1 CR-001 for spec 00175 step 5.
+- `countNamedExistingTargetFiles` (`skills/sdw-batch/scripts/batch_queue.cjs:145`) scans every backticked span in the whole specification (lines 163-166) and counts each candidate that exists on disk (`fs.statSync(...).isFile()` at line 160). It therefore counts validation-command arguments, regeneration script paths, and the specification file, and it omits declared new files that do not exist yet.
+- `resolveBatchTurboDecision` (`batch_queue.cjs:173`) computes `targetFileCount = countNamedExistingTargetFiles(content, root)` at line 187 and compares `acCount <= limits.acLimit && targetFileCount <= limits.targetFileLimit` at line 193. Defaults are 15 ACs and 6 target files (`skills/sdw-config/scripts/sdw_config.cjs:539-540`), resolved by `resolveTurboGuardrailLimits` (`sdw_config.cjs:1354`, keys at lines 1367-1368).
+- The `sdw-run` Step 3 turbo guardrail uses `turboGuardrailLimitsOf` (`sdw_run.cjs:804`), `turboRunGuardrailLimitsOf` (`sdw_run.cjs:820`), and `turboGuardrailVerdict` (`sdw_run.cjs:831`) at lines 2250-2268. It resolves `turboTargetFiles = dagPlanner.resolveDeclaredTargetFiles(effectiveSpecContent, ...)` at line 2252, falls a batch-auto item back to full at lines 2255-2260, and fails an unforced explicit turbo run at lines 2261-2268.
+- `resolveDeclaredTargetFiles` (`dag_planner.cjs:177`) falls back to `specGrilling.extractTargetFiles(specContent)` at line 186, which scans every backticked span and fenced block (`skills/sdw-run/scripts/spec_grilling.cjs:66-88`), then unions acceptance-criterion named files (`extractSpecNamedTargetFiles`, `dag_planner.cjs:97-114`). Fixing only the batch count would leave Step 3 able to re-count non-target paths and fall an auto item back to full.
+- `refuseDagPlan` (`sdw_run.cjs:1499-1541`) formats `missing-target-file`, `exact-files-uncovered`, and `cap-exceeded` refusals, writes the Step 3 artifact, records Step 3 `failed`, and returns 1; `unmapped-ordered-step` needs its own refusal detail so the notice reaches console, state, and artifact.
+- Spec 00175 (`.sdw/specs/00175-us-265-feat-sdw-ship-pr-include-a-spec.md`) carries 6 ACs, one production script, one new test file, and ordered step 5 for protocol, `FEATURES.md`, and site documentation. Existing `tests/sdw_batch_turbo.test.cjs:98-99` pins whole-spec backtick counting using a free-text `Targets:` line, so that fixture must be expressed through declared targets under the new semantics.
+
+### Ordered steps
+
+1. **Add ordered-step parsing and declared-target extraction in `skills/sdw-run/scripts/dag_planner.cjs`.** Parse numbered entries under `### Ordered steps`, extract each step's concrete project-relative target files (deliverables such as docs, references, generated assets, and declared new files) while excluding command arguments, regeneration script paths, and the specification file itself. Add a shared resolver that returns declared target files from acceptance criteria, ordered-step deliverables, declared new files, and exact-file declarations, deduplicated in declaration order.
+   Done when: unit fixtures show an ordered step naming documentation files yields those files, a step whose validation command names site tests, `scripts/build-site.cjs`, `sdw_rules.cjs`, and the spec path adds none of them as targets, and a declared new file counts even before it exists.
+
+2. **Map uncovered ordered-step deliverables in `generateDagPlan`.** Extend `generateDagPlan` to create a task unit for ordered-step target files not covered by any acceptance-criterion unit, carrying the step text in the task brief and target files in the task write set; steps whose files are already covered do not duplicate tasks. When an ordered-step deliverable cannot be assigned to a task unit, return a refusal with reason `unmapped-ordered-step`, the step number, and the deliverable.
+   Done when: a six-AC specification with ordered documentation steps yields tasks whose target files cover those steps, a covered step adds no duplicate unit, and an unassignable deliverable returns `refused: true` with `reason: 'unmapped-ordered-step'`.
+
+3. **Record ordered-step coverage in the Step 3 plan and refusal surface.** Add the ordered-step coverage record to the plan returned by `generateDagPlan`, carry it through the Step 3 state output and artifact, and extend `refuseDagPlan` in `skills/sdw-run/scripts/sdw_run.cjs` to print and record the `unmapped-ordered-step` notice with the step number and deliverable before returning failure.
+   Done when: Step 3 output and artifact list one coverage entry per ordered step with its covering task or refusal reason, and an `unmapped-ordered-step` run fails at Step 3 with no Step 4 dispatch, judge, or review.
+
+4. **Replace the batch turbo target-file count with the shared declared-target count.** Update `skills/sdw-batch/scripts/batch_queue.cjs` (`countNamedExistingTargetFiles` or its replacement export and `resolveBatchTurboDecision`) to count declared target files from the shared resolver, including declared new files and documentation/asset deliverables, without counting validation-command arguments, regeneration script paths, or the specification file. Keep the snapshotted limits and the `modeDecision` count fields intact.
+   Done when: a one-production-script-plus-one-test specification whose validation commands name site tests and scripts reports a declared target count within the default 6 and selects turbo under `turboBatch: auto`; a multi-subsystem specification whose declared targets exceed the limit selects full.
+
+5. **Align the Step 3 turbo guardrail with the same declared-target count.** Update the Step 3 turbo slot in `skills/sdw-run/scripts/sdw_run.cjs` to compute `turboTargetFiles` from the shared declared-target resolver so batch auto and Step 3 agree for the same specification. Preserve batch-auto fallback to full, explicit turbo refusal, forced-turbo bypassed warnings, and snapshot limit precedence from `turboRunGuardrailLimitsOf`.
+   Done when: `sdw_run_turbo` fixtures show validation-command and script paths do not inflate the Step 3 count, a declared count over the limit still falls back or refuses per mode, and batch preflight and Step 3 report the same count.
+
+6. **Pin the behaviour with regression tests.** Extend or add tests covering: `tests/sdw_dag_ordered_steps.test.cjs` for ordered-step mapping, coverage records, and `unmapped-ordered-step` refusal; `tests/sdw_batch_turbo.test.cjs` for the spec 00175 shape, validation-command exclusion, declared-new-file counting, and over-limit multi-subsystem full fallback; `tests/sdw_run_turbo.test.cjs` for the shared Step 3 count and unchanged refusal/fallback modes. Update the existing `Targets:` fixture to declare targets through acceptance criteria or exact files.
+   Done when: the new and updated tests fail before the implementation steps, pass after them, and existing DAG and turbo suites stay green.
+
+7. **Document the contracts and run the delivery checks.** Update `skills/sdw-batch/references/batch_protocol.md`, `skills/sdw-run/references/orchestrator_protocol.md`, `skills/sdw-config/references/config_spec.md`, `skills/sdw-batch/SKILL.md`, and `skills/sdw-run/SKILL.md` to describe ordered-step coverage, `unmapped-ordered-step`, and declared target-file counting; update `FEATURES.md` when a claim changes. If skill or docs text changes, update `docs/index.html` copy through `node scripts/build-site.cjs` and run the site tests.
+   Done when: the protocol and config docs describe declared target counting and ordered-step coverage, `node scripts/build-site.cjs` succeeds when the island changes, and all validation commands below pass.
+
+### Exact files and symbols
+
+`skills/sdw-run/scripts/dag_planner.cjs` (`generateDagPlan`, `parseAcceptanceCriteria`, `extractExactFiles`, `extractSpecNamedTargetFiles`, `resolveDeclaredTargetFiles`, ordered-step parser and declared-target resolver), `skills/sdw-run/scripts/spec_grilling.cjs` (`extractTargetFiles`, `extractDeclaredNewFiles`), `skills/sdw-run/scripts/sdw_run.cjs` (`turboGuardrailLimitsOf`, `turboRunGuardrailLimitsOf`, `turboGuardrailVerdict`, `refuseDagPlan`, Step 3 turbo slot and DAG generation), `skills/sdw-batch/scripts/batch_queue.cjs` (`countNamedExistingTargetFiles`, `resolveBatchTurboDecision`), `skills/sdw-config/scripts/sdw_config.cjs` (`resolveTurboGuardrailLimits`, unchanged contract), `tests/sdw_dag_ordered_steps.test.cjs`, `tests/sdw_batch_turbo.test.cjs`, `tests/sdw_run_turbo.test.cjs`, `tests/sdw_dag_spec_named_target_files.test.cjs`, `tests/sdw_dag_target_files.test.cjs`, `skills/sdw-batch/references/batch_protocol.md`, `skills/sdw-run/references/orchestrator_protocol.md`, `skills/sdw-config/references/config_spec.md`, `skills/sdw-batch/SKILL.md`, `skills/sdw-run/SKILL.md`, `FEATURES.md`, `docs/index.html`.
+
+### Acceptance Criteria
+
+- AC1: When the Step 3 DAG planner reads a specification whose ordered steps name concrete target files not covered by any acceptance criterion, the system shall create a task unit assigning those files and the ordered-step deliverable before Step 4 dispatch.
+- AC2: If an ordered-step deliverable cannot be assigned to a DAG task unit, then the system shall fail Step 3 with an explicit `unmapped-ordered-step` decomposition notice naming the step number and deliverable.
+- AC3: The Step 3 plan output shall record ordered-step coverage mapping each ordered step to its covering task or its `unmapped-ordered-step` notice so judge scoring and Step 7 review are not the first detectors of an uncovered ordered step.
+- AC4: When computing the turbo auto target-file count, the system shall count only declared target files required by acceptance criteria, ordered-step deliverables, declared new files, and exact-file declarations.
+- AC5: The turbo auto target-file count shall exclude validation-command arguments, regeneration script paths, and the specification file itself unless they are declared target files.
+- AC6: When the batch auto decision and the Step 3 turbo guardrail resolve target files for the same specification, the system shall use the same declared target-file count so a turbo-eligible item does not fall back to full at Step 3.
+- AC7: If a multi-subsystem specification's declared target-file count exceeds `turboGuardrailMaxTargetFiles`, then the turbo auto decision shall keep the item on the full path.
+- AC8: The test suite shall pin the spec 00175 shape with a six-criterion specification whose ordered documentation steps yield covering DAG tasks and a one-script-plus-one-test specification whose validation commands name site tests and scripts remains turbo-eligible under the default guardrail.
+
+## Invariants & Edge Cases
+
+- Producers: specification files under `{specsDir}` produce ordered steps and declared target-file declarations; `dag_planner.cjs` produces the DAG plan, the ordered-step coverage record, and the `unmapped-ordered-step` refusal; `sdw_run.cjs` Step 3 writes the plan or refusal into run state, the Step 3 artifact, and console output; `batch_queue.cjs` produces the snapshotted policy and per-item `modeDecision` counts from the shared declared-target resolver.
+- Consumers: `sdw_run.cjs` Step 4 dispatch, Step 5 judge, Step 7 review, Step 3 artifacts, and `dag preview` consume the DAG plan and coverage; `sdw-batch` manifest, status, and resume consume `modeDecision`; `refuseDagPlan` consumes a refusal plan; existing DAG and turbo tests consume the exported planner and queue functions.
+- Ordering keys: ordered step numbers and acceptance-criterion order define coverage and task ordering; ordered-step task units follow acceptance-criterion units in step order, inherit sequential dependencies, and are deduplicated by normalized project-relative path in declaration order; task ids and `coveredAcs` ids keep their existing ordering. No timestamps or mtimes decide coverage, and batch guardrail limits stay snapshotted in the manifest at creation so resume uses the snapshot.
+- Legacy data: specifications without `### Ordered steps` produce empty ordered-step coverage and keep the existing DAG plan; existing run states without an ordered-step coverage field remain readable; legacy manifests without limit fields resume on the 15 ACs and 6 target files defaults; resumed manifests keep their recorded limits and post-run fallback counts without recomputing preflight decisions from live config.
+- Multi-attempt and failure-after-success sequences: re-running Step 3 after a specification correction recomputes ordered-step coverage from the read-only specification; once Step 3 completes, resume reuses the recorded plan and coverage without re-planning; an `unmapped-ordered-step` refusal leaves the run failed at Step 3 with no dispatch, and a later new run or corrected-step resume can plan the deliverable; a run whose Step 3 turbo slot falls back to full keeps `auto-fallback` mode finalization and recorded limits; specification files remain read-only inputs throughout.
+
+### Negative scenarios
+
+- Ordered step names documentation files but no acceptance criterion mentions them: expect a task unit covering those files and a coverage entry, never a silent drop.
+- Ordered-step deliverable has no assignable target file or cannot enter any task write set: expect Step 3 failed with `unmapped-ordered-step` naming the step and deliverable, exit code 1, and no Step 4 dispatch, judge, or review.
+- Spec 00175 shape: validation commands name `scripts/build-site.cjs`, `skills/sdw-rules/scripts/sdw_rules.cjs`, site test files, and the spec path while only one production script plus one test are declared: expect the declared count to exclude those command and script paths and the item to remain turbo-eligible under the default guardrail.
+- Multi-subsystem specification with declared targets over `turboGuardrailMaxTargetFiles`: expect `turboBatch: auto` to select full and the Step 3 guardrail to agree on the count.
+- Existing `tests/sdw_batch_turbo.test.cjs` fixture carrying targets only in free-text `Targets:`: expect the fixture to be updated to declared targets or its count to become zero under the new rule; no validation-command backticks count toward targets.
+
+### Validation
+
+- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00176-us-266-perf-sdw-run-sdw-batch-map-order.md` exits 0 and prints `PASS`.
+- `node --test tests/sdw_dag_ordered_steps.test.cjs tests/sdw_dag_spec_named_target_files.test.cjs tests/sdw_dag_target_files.test.cjs` passes after step 6.
+- `node --test tests/sdw_batch_turbo.test.cjs tests/sdw_run_turbo.test.cjs` passes after step 6.
+- `node scripts/build-site.cjs` then `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` passes when skill or docs text changes.
+- `npm test` passes.
+- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exits 0 with all skills valid and 0 violations.
+
+## Memory Reconciliation
+
+- Consulted: `memo search "ordered step DAG orphaned"` returned no matching records; `memo bootstrap` active decisions (`branch-deletion-never-touches-long-lived-branches`, `refine-model-subq-savant-adequate`, `affected-tests-enchances-runalltests`, `parallel-dag-small-work-threshold`) do not cover ordered-step DAG mapping or turbo target-file counting.
+- Fixed by this spec: n/a because no consulted trap describes a defect in ordered-step DAG mapping or turbo target-file counting.
+- Not fixed: n/a because no consulted trap applies.
diff --git a/.sdw/specs/constitution.md b/.sdw/specs/constitution.md
index 11034c0..b939088 100644
--- a/.sdw/specs/constitution.md
+++ b/.sdw/specs/constitution.md
@@ -30,7 +30,7 @@ The product is currently delivered by 135 implemented specification(s) across 16
 | sdw-batch | `sdw-batch` coordinates a queue of specifications by delegating each item to `sdw-run` | 8 | [area-sdw-batch.md](constitution/area-sdw-batch.md) |
 | sdw-retro | `sdw-retro` reviews one completed `sdw-run` run after delivery, reporting deterministic | 13 | [area-sdw-retro.md](constitution/area-sdw-retro.md) |
 | sdw-project | `sdw-project` maintains the optional Product Constitution: a mutable, always-current | 3 | [area-sdw-project.md](constitution/area-sdw-project.md) |
-| sdw-config | fix(sdw-config): publish retro.candidateMode/Model/Effort in both config.schema.json copies to match DEFAULT_SCHEMA and sdw-retro consumer | 2 | [area-sdw-config.md](constitution/area-sdw-config.md) |
+| sdw-config | Publish `retro.candidateMode`, `retro.candidateModel`, and `retro.candidateEffort` in both shipped `config.schema.json` copies exactly as the embedded `DEFAU... | 2 | [area-sdw-config.md](constitution/area-sdw-config.md) |
 
 ## Implemented specs
 
@@ -157,20 +157,20 @@ The product is currently delivered by 135 implemented specification(s) across 16
 | 119 | 00155 | 00155-harness-autoload-refusals-doctor-warning | harness autoload refusals doctor warning snippet single-source and install docs (split 00145-b of issue 215) | general |
 | 120 | 00156 | 00156-sdw-config-init-optional-autoload-hint-p | sdw-config init hint and autoload-plan ranked placement with already-configured detection (split 00154-a of issue 215) | sdw-config |
 | 121 | 00157 | 00157-autoload-apply-insertion-idempotence-and | autoload apply insertion idempotence and already-configured guard (split 00154-b of issue 215) | general |
-| 122 | 00164 | 00164-us-242-fix-sdw-run-test-selection-dynam | fix(sdw-run): test_selection dynamic-specifier check false-positives on string-embedded require(), forcing full suite for test-only changes | sdw-run |
-| 123 | 00165 | 00165-us-243-fix-sdw-config-publish-retro-can | fix(sdw-config): publish retro.candidateMode/Model/Effort in both config.schema.json copies to match DEFAULT_SCHEMA and sdw-retro consumer | sdw-config |
-| 124 | 00167 | 00167-us-247-fix-sdw-run-sdw-rules-gate-revie | fix(sdw-run,sdw-rules): gate review-fix commits on verification; doctor must scan product-skill purity | sdw-run |
-| 125 | 00162 | 00162-us-237-feat-config-sdw-run-configurable | feat(config,sdw-run): configurable DAG decomposition thresholds (dag.maxUnits, dag.maxAcsPerUnit, dag.maxFilesPerUnit) | sdw-run |
-| 126 | 00170 | 00170-turbo-guardrail-resolution-split-00159-a | configurable turbo guardrail limits: resolution, validation, and enforcement (split 00159-a of issue 232) | general |
-| 127 | 00171 | 00171-turbo-guardrail-snapshot-docs-split-00159-b | configurable turbo guardrail limits: manifest snapshot, run-state recording, docs and tests (split 00159-b of issue 232) | general |
-| 128 | 00163 | 00163-us-241-feat-sdw-batch-queue-table-shows | feat(sdw-batch): queue table shows start/end/elapsed timing per item and whole queue | sdw-batch |
-| 129 | 00172 | 00172-scm-issue-create-two-layer-active-routing-split-00160-a | SCM issue create, two-layer issue bodies, and active-run routing (split 00160-a of issue 233) | scm |
-| 130 | 00173 | 00173-scm-routing-fallback-tests-docs-split-00160-b | SCM routing fallback tests and documentation sync (split 00160-b of issue 233) | scm |
-| 131 | 00175 | 00175-us-265-feat-sdw-ship-pr-include-a-spec | feat(sdw-ship-pr): include a spec delivery summary in generated PR bodies | sdw-ship-pr |
-| 132 | 00174 | 00174-us-263-feat-sdw-run-give-every-dispatch | feat(sdw-run): give every dispatched agent role a capability brief in its prompt | sdw-run |
-| 133 | 00169 | 00169-us-254-fix-sdw-run-dag-task-fences-can | fix(sdw-run): DAG task fences can exclude spec-required files, caught only at Step 4 gate (config template sync) | sdw-run |
-| 134 | 00168 | 00168-us-251-feat-sdw-run-pre-flight-stalenes | feat(sdw-run): pre-flight staleness gate (block normal runs on registry-completed; Step 2 already-satisfied advisory) | sdw-run |
-| 135 | 00161 | 00161-us-234-feat-sdw-run-parallel-dag-dispat | feat(sdw-run): parallel DAG dispatch of independent tasks behind enableParallelDAG (default false) | sdw-run |
+| 122 | 00161 | 00161-us-234-feat-sdw-run-parallel-dag-dispat | feat(sdw-run): parallel DAG dispatch of independent tasks behind enableParallelDAG (default false) | sdw-run |
+| 123 | 00162 | 00162-us-237-feat-config-sdw-run-configurable | feat(config,sdw-run): configurable DAG decomposition thresholds (dag.maxUnits, dag.maxAcsPerUnit, dag.maxFilesPerUnit) | sdw-run |
+| 124 | 00163 | 00163-us-241-feat-sdw-batch-queue-table-shows | feat(sdw-batch): queue table shows start/end/elapsed timing per item and whole queue | sdw-batch |
+| 125 | 00164 | 00164-us-242-fix-sdw-run-test-selection-dynam | fix(sdw-run): test_selection dynamic-specifier check false-positives on string-embedded require(), forcing full suite for test-only changes | sdw-run |
+| 126 | 00165 | 00165-us-243-fix-sdw-config-publish-retro-can | fix(sdw-config): publish retro.candidateMode/Model/Effort in both config.schema.json copies to match DEFAULT_SCHEMA and sdw-retro consumer | sdw-config |
+| 127 | 00167 | 00167-us-247-fix-sdw-run-sdw-rules-gate-revie | fix(sdw-run,sdw-rules): gate review-fix commits on verification; doctor must scan product-skill purity | sdw-run |
+| 128 | 00168 | 00168-us-251-feat-sdw-run-pre-flight-stalenes | feat(sdw-run): pre-flight staleness gate (block normal runs on registry-completed; Step 2 already-satisfied advisory) | sdw-run |
+| 129 | 00169 | 00169-us-254-fix-sdw-run-dag-task-fences-can | fix(sdw-run): DAG task fences can exclude spec-required files, caught only at Step 4 gate (config template sync) | sdw-run |
+| 130 | 00170 | 00170-turbo-guardrail-resolution-split-00159-a | configurable turbo guardrail limits: resolution, validation, and enforcement (split 00159-a of issue 232) | general |
+| 131 | 00171 | 00171-turbo-guardrail-snapshot-docs-split-00159-b | configurable turbo guardrail limits: manifest snapshot, run-state recording, docs and tests (split 00159-b of issue 232) | general |
+| 132 | 00172 | 00172-scm-issue-create-two-layer-active-routing-split-00160-a | SCM issue create, two-layer issue bodies, and active-run routing (split 00160-a of issue 233) | scm |
+| 133 | 00173 | 00173-scm-routing-fallback-tests-docs-split-00160-b | SCM routing fallback tests and documentation sync (split 00160-b of issue 233) | scm |
+| 134 | 00174 | 00174-us-263-feat-sdw-run-give-every-dispatch | feat(sdw-run): give every dispatched agent role a capability brief in its prompt | sdw-run |
+| 135 | 00175 | 00175-us-265-feat-sdw-ship-pr-include-a-spec | feat(sdw-ship-pr): include a spec delivery summary in generated PR bodies | sdw-ship-pr |
 
 ## Delivered features
 
@@ -297,18 +297,18 @@ The product is currently delivered by 135 implemented specification(s) across 16
 | 00155-harness-autoload-refusals-doctor-warning | 00155 | harness autoload refusals doctor warning snippet single-source and install docs (split 00145-b of issue 215) |
 | 00156-sdw-config-init-optional-autoload-hint-p | 00156 | sdw-config init hint and autoload-plan ranked placement with already-configured detection (split 00154-a of issue 215) |
 | 00157-autoload-apply-insertion-idempotence-and | 00157 | autoload apply insertion idempotence and already-configured guard (split 00154-b of issue 215) |
+| 00161-us-234-feat-sdw-run-parallel-dag-dispat | 00161 | feat(sdw-run): parallel DAG dispatch of independent tasks behind enableParallelDAG (default false) |
+| 00162-us-237-feat-config-sdw-run-configurable | 00162 | feat(config,sdw-run): configurable DAG decomposition thresholds (dag.maxUnits, dag.maxAcsPerUnit, dag.maxFilesPerUnit) |
+| 00163-us-241-feat-sdw-batch-queue-table-shows | 00163 | feat(sdw-batch): queue table shows start/end/elapsed timing per item and whole queue |
 | 00164-us-242-fix-sdw-run-test-selection-dynam | 00164 | fix(sdw-run): test_selection dynamic-specifier check false-positives on string-embedded require(), forcing full suite for test-only changes |
 | 00165-us-243-fix-sdw-config-publish-retro-can | 00165 | fix(sdw-config): publish retro.candidateMode/Model/Effort in both config.schema.json copies to match DEFAULT_SCHEMA and sdw-retro consumer |
 | 00167-us-247-fix-sdw-run-sdw-rules-gate-revie | 00167 | fix(sdw-run,sdw-rules): gate review-fix commits on verification; doctor must scan product-skill purity |
-| 00162-us-237-feat-config-sdw-run-configurable | 00162 | feat(config,sdw-run): configurable DAG decomposition thresholds (dag.maxUnits, dag.maxAcsPerUnit, dag.maxFilesPerUnit) |
+| 00168-us-251-feat-sdw-run-pre-flight-stalenes | 00168 | feat(sdw-run): pre-flight staleness gate (block normal runs on registry-completed; Step 2 already-satisfied advisory) |
+| 00169-us-254-fix-sdw-run-dag-task-fences-can | 00169 | fix(sdw-run): DAG task fences can exclude spec-required files, caught only at Step 4 gate (config template sync) |
 | 00170-turbo-guardrail-resolution-split-00159-a | 00170 | configurable turbo guardrail limits: resolution, validation, and enforcement (split 00159-a of issue 232) |
 | 00171-turbo-guardrail-snapshot-docs-split-00159-b | 00171 | configurable turbo guardrail limits: manifest snapshot, run-state recording, docs and tests (split 00159-b of issue 232) |
-| 00163-us-241-feat-sdw-batch-queue-table-shows | 00163 | feat(sdw-batch): queue table shows start/end/elapsed timing per item and whole queue |
 | 00172-scm-issue-create-two-layer-active-routing-split-00160-a | 00172 | SCM issue create, two-layer issue bodies, and active-run routing (split 00160-a of issue 233) |
 | 00173-scm-routing-fallback-tests-docs-split-00160-b | 00173 | SCM routing fallback tests and documentation sync (split 00160-b of issue 233) |
-| 00175-us-265-feat-sdw-ship-pr-include-a-spec | 00175 | feat(sdw-ship-pr): include a spec delivery summary in generated PR bodies |
 | 00174-us-263-feat-sdw-run-give-every-dispatch | 00174 | feat(sdw-run): give every dispatched agent role a capability brief in its prompt |
-| 00169-us-254-fix-sdw-run-dag-task-fences-can | 00169 | fix(sdw-run): DAG task fences can exclude spec-required files, caught only at Step 4 gate (config template sync) |
-| 00168-us-251-feat-sdw-run-pre-flight-stalenes | 00168 | feat(sdw-run): pre-flight staleness gate (block normal runs on registry-completed; Step 2 already-satisfied advisory) |
-| 00161-us-234-feat-sdw-run-parallel-dag-dispat | 00161 | feat(sdw-run): parallel DAG dispatch of independent tasks behind enableParallelDAG (default false) |
+| 00175-us-265-feat-sdw-ship-pr-include-a-spec | 00175 | feat(sdw-ship-pr): include a spec delivery summary in generated PR bodies |
 <!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-agent-entrypoints.md b/.sdw/specs/constitution/area-agent-entrypoints.md
index c574f2a..effa1b3 100644
--- a/.sdw/specs/constitution/area-agent-entrypoints.md
+++ b/.sdw/specs/constitution/area-agent-entrypoints.md
@@ -1,9 +1,9 @@
 # Area — agent-entrypoints
 <!-- sdw-constitution:managed area:agent-entrypoints -->
-## Current state
-
 <!-- sdw-constitution:agent-state area:agent-entrypoints -->
 <!-- synthesized-through: 7 -->
+## Current state
+
 `agent-entrypoints` is the always-loaded front door of SDW: `sdw-router` routes each
 prompt to the one skill it needs, and `sdw-rules` supplies the product rules every skill
 applies.
@@ -25,7 +25,6 @@ applies.
 - The router routing matrix and routing table carry the constitution intent for
   `sdw-project` alongside the other skill dispatch rows, so project-rollup requests
   reach the owning skill directly.
-<!-- /sdw-constitution:agent-state -->
 
 ## Acceptance criteria
 
@@ -58,6 +57,44 @@ applies.
 - Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
 - Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.
 
+## Business rules
+
+Local project skills under `.agents/skills/` take priority over globally installed skills with the same name.
+Every product skill applies `sdw-rules`; routing honors an explicit skill invocation name directly.
+Ambiguous matches ask the user with a recommended default, and unmatched prompts pass through without interception.
+
+## Features / behavior
+
+Scans canonical `skills/` and installed `.agents/skills/` trees and matches prompt intent against the routing matrix.
+Routes project-creation prompts to `sdw-project init`, specification authoring to `sdw-spec`, and implementation to `sdw-run`.
+Audits skill line budgets, cross-references, and scope discipline through `sdw-rules` subcommands.
+
+## Data & state
+
+Reads `skills/*/SKILL.md` frontmatter and routing tables; reads `.sdw/state` only to detect active runs or batches and writes no state.
+
+## Configuration
+
+Uses the shared `.sdw/config.json` (`skillsRoot`, `scmProvider`, active run/batch state discovery); the area adds no dedicated keys.
+
+## Interfaces
+
+`node skills/sdw-router/scripts/sdw_router.cjs scan|route "<prompt>" [--root <path>] [--json]`
+`node skills/sdw-rules/scripts/sdw_rules.cjs doctor|audit-spec <spec>|log-trap ...`
+
+## Constraints
+
+Node.js >=22.20.0 <23 with CommonJS `.cjs` modules and standard-library APIs only.
+Zero runtime npm dependencies; routing and rules remain harness-agnostic and file-based.
+
+## Vocabulary
+
+- **Entrypoint**: always-loaded skill routing each prompt to the matching skill.
+- **Dispatch table**: deterministic mapping from prompt intent to skill invocation.
+- **Local skill priority**: project `.agents/skills/` copy overrides the global install.
+
+<!-- /sdw-constitution:agent-state -->
+
 ## Delivered features
 
 | Prefix | Feature |
diff --git a/.sdw/specs/constitution/area-general.md b/.sdw/specs/constitution/area-general.md
index bb5447b..1e693fa 100644
--- a/.sdw/specs/constitution/area-general.md
+++ b/.sdw/specs/constitution/area-general.md
@@ -1,9 +1,9 @@
 # Area — general
 <!-- sdw-constitution:managed area:general -->
+<!-- sdw-constitution:agent-state area:general -->
+<!-- synthesized-through: 131 -->
 ## Current state
 
-<!-- sdw-constitution:agent-state area:general -->
-<!-- synthesized-through: 103 -->
 `general` collects cross-cutting execution controls that no single `sdw-*` skill token
 owns: branching, specification metadata, test discipline, quality evaluation, harness
 dispatch, and model configuration.
@@ -79,7 +79,6 @@ dispatch, and model configuration.
   `opencode`, `cursor`, `dsh`, `generic`, plus `muse` and `cursor-sdk`) through
   aliases, by precedence antigravity > dsh > claude-code > cursor-sdk > cursor >
   opencode > muse > generic (00133).
-<!-- /sdw-constitution:agent-state -->
 
 ## Requirements
 
@@ -595,6 +594,28 @@ dispatch, and model configuration.
 - Consumers: workers and hosts reading prompt files (display only); run state `taskStates` keyed by canonical task id; `task finish --task <id>` CLI; evidence validator `taskId`; prompt/evidence filename builders; `SDW_TASK_ID` environment. All consumers keep the bare canonical id.
 - Ordering keys: the manifest `policy` snapshot taken at batch creation is authoritative for the life of the batch; the CLI `--turbo` switch outranks the snapshot, and the snapshot outranks live config. Each item's `modeDecision` is written before delegation and reused verbatim on resume, then finalized with post-run counts. No timestamp or mtime participates; the creation-time snapshot is the only ordering boundary. Run-state limit values are historical records of the Step 3 decision, not inputs to a resumed run, because `state.mode` is locked.
 
+## Business rules
+
+- Configuration defaults resolve deterministically when keys are absent; explicit configured values are preserved.
+- Run state is file-based under `.sdw/state/` and remains portable across harnesses.
+- Branching presets and integration lanes are configuration-driven; protected branches are never deleted.
+- Conformance scoring uses an LLM judge fenced to acceptance criteria plus diff; `scoreMin` defaults to 9.
+
+## Data & state
+
+- Persists `.sdw/config.json`, `.sdw/config.schema.json`, `.sdw/state/` run and batch state, and step artifacts; defaults resolve when keys are absent.
+
+## Constraints
+
+- Node.js >=22.20.0 <23 with CommonJS `.cjs` modules and standard-library APIs only.
+- Zero runtime npm dependencies and portable paths inside the project root.
+
+## Vocabulary
+
+- **general**: product area documented in the Product Constitution.
+
+<!-- /sdw-constitution:agent-state -->
+
 ## Delivered features
 
 | Prefix | Feature |
diff --git a/.sdw/specs/constitution/area-packaging.md b/.sdw/specs/constitution/area-packaging.md
index 4b64b54..a672e97 100644
--- a/.sdw/specs/constitution/area-packaging.md
+++ b/.sdw/specs/constitution/area-packaging.md
@@ -1,9 +1,9 @@
 # Area — packaging
 <!-- sdw-constitution:managed area:packaging -->
-## Current state
-
 <!-- sdw-constitution:agent-state area:packaging -->
 <!-- synthesized-through: 17 -->
+## Current state
+
 `packaging` keeps SDW distributable as plain Markdown and Node.js files, installable
 through several topologies without dependence on any single harness, vendor runtime, or
 IDE.
@@ -22,7 +22,6 @@ IDE.
   consistent, including per-skill evaluation files validated by the packaging gate.
 - No component depends on a specific harness or vendor runtime: installers and resolvers
   treat harness-specific locations as deployment facts, not product requirements.
-<!-- /sdw-constitution:agent-state -->
 
 ## Acceptance criteria
 
@@ -48,6 +47,44 @@ IDE.
 - Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
 - Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.
 
+## Business rules
+
+Skill folders under `skills/` are the canonical source; consumer installations copy them into `.agents/skills/`.
+Every skill keeps valid YAML frontmatter (`name`, `description`, `invocation_names`) and passes packaging validation.
+No-force installs preserve user-edited consumer files; only explicit `--force` overwrites them.
+
+## Features / behavior
+
+Publishes distributable skills under `skills/` and consumer installation layout under `.agents/skills/`.
+Generates the documentation catalog and skills-data island into `docs/index.html` from skill frontmatter.
+Supports local, global, and hybrid skill resolution.
+
+## Data & state
+
+Reads `skills/`, `package.json`, and generator inputs; writes consumer `.agents/skills/` installs and generated documentation artifacts.
+
+## Configuration
+
+Uses shared `.sdw/config.json` `skillsRoot` resolution; the area declares no dedicated configuration keys.
+
+## Interfaces
+
+`npx skills add jpolvora/spec-driven-workflow -y` installs skills into consumer directories.
+`node scripts/build-site.cjs` regenerates `docs/index.html` and the site catalog.
+
+## Constraints
+
+Node.js >=22.20.0 <23 and standard-library-only packaging scripts; no runtime npm dependencies.
+Skill files remain plain Markdown and CommonJS files with portable relative paths.
+
+## Vocabulary
+
+- **Consumer install**: skills copied into a consumer project `.agents/skills/`.
+- **Upstream root**: the canonical repository `skills/` tree.
+- **Hybrid mode**: canonical repo skills combined with global installed skills.
+
+<!-- /sdw-constitution:agent-state -->
+
 ## Delivered features
 
 | Prefix | Feature |
diff --git a/.sdw/specs/constitution/area-review-quality.md b/.sdw/specs/constitution/area-review-quality.md
index 35aaf33..5d5a4c1 100644
--- a/.sdw/specs/constitution/area-review-quality.md
+++ b/.sdw/specs/constitution/area-review-quality.md
@@ -1,9 +1,9 @@
 # Area — review-quality
 <!-- sdw-constitution:managed area:review-quality -->
-## Current state
-
 <!-- sdw-constitution:agent-state area:review-quality -->
 <!-- synthesized-through: 16 -->
+## Current state
+
 `review-quality` is `sdw-code-review`, the standalone deep reviewer for committed and
 uncommitted working-tree changes against an auto-detected base branch.
 
@@ -28,7 +28,6 @@ uncommitted working-tree changes against an auto-detected base branch.
   before a caller depends on the review result.
 - Reviewer and fixer stay separate roles: `sdw-code-review` reports, `sdw-fixer`
   remediates, and neither approves its own output.
-<!-- /sdw-constitution:agent-state -->
 
 ## Acceptance criteria
 
@@ -55,6 +54,43 @@ uncommitted working-tree changes against an auto-detected base branch.
 - Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
 - Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.
 
+## Business rules
+
+Review findings cite concrete file and line evidence and separate blocking defects from suggestions.
+Review context is fenced to the target base, diff, and acceptance criteria; review never invents scope.
+Automated fixes remain bounded by configured review iterations.
+
+## Features / behavior
+
+Provides standalone `sdw-code-review` review of committed or working-tree changes against a base reference.
+Emits structured findings and optional JSON reports for orchestrator or human consumption.
+Supports optional automated fix handoff within the review loop.
+
+## Data & state
+
+Reads git diffs, target tree files, and optional reports; persists reports only to caller-selected paths with no dedicated state file.
+
+## Configuration
+
+Review behavior and iteration limits are configured under `codeReview` in `.sdw/config.json`; `--review-max-iterations` overrides for a run.
+
+## Interfaces
+
+`node skills/sdw-code-review/scripts/sdw_code_review.cjs` with base, target-root, report destination, auto-fix, and JSON options.
+
+## Constraints
+
+Node.js >=22.20.0 <23 CommonJS with standard-library APIs only and zero runtime npm dependencies.
+Review stays read-only unless an explicit fix loop is requested.
+
+## Vocabulary
+
+- **Code review**: fresh-context review of a diff against acceptance criteria and quality rules.
+- **Finding**: actionable defect or suggestion with severity and evidence.
+- **Review base**: reference branch or commit the review diff starts from.
+
+<!-- /sdw-constitution:agent-state -->
+
 ## Delivered features
 
 | Prefix | Feature |
diff --git a/.sdw/specs/constitution/area-scm.md b/.sdw/specs/constitution/area-scm.md
index 623f5c0..6748118 100644
--- a/.sdw/specs/constitution/area-scm.md
+++ b/.sdw/specs/constitution/area-scm.md
@@ -1,9 +1,9 @@
 # Area — scm
 <!-- sdw-constitution:managed area:scm -->
+<!-- sdw-constitution:agent-state area:scm -->
+<!-- synthesized-through: 133 -->
 ## Current state
 
-<!-- sdw-constitution:agent-state area:scm -->
-<!-- synthesized-through: 63 -->
 `scm` is the explicit source-control surface: one configured provider drives GitHub or
 Azure DevOps operations, repository automation runs through GitHub Actions, and imported
 tracker items close through the delivering pull request.
@@ -30,7 +30,6 @@ tracker items close through the delivering pull request.
   Pages: `scripts/build-site.cjs` stamps the packaging version from `package.json`
   into the footer, regenerates the skills-data island (never hand-edited), and renders
   the dedicated constitution page from the `.sdw/specs/constitution` sources.
-<!-- /sdw-constitution:agent-state -->
 
 ## Requirements
 
@@ -164,6 +163,32 @@ tracker items close through the delivering pull request.
 - `skills/sdw-spec/scripts/providers/github.cjs` already returns `url`; `providers/ado.cjs` returns `data.url` or `_links.html.href`, from which organization and project are derivable.
 - Producers: `ScmProvider.createWorkItem` (base, GitHub, Azure DevOps) produces the remote item; `synthesizeCanonicalSpec()` produces the dual-layer body; `isRunOrBatchActive(config)` produces the router signal; `checkScmCapability()` produces the authentication signal.
 
+## Business rules
+
+- `scmProvider: none` disables every SCM-dependent operation, reports the skip, and leaves local workflows running.
+- GitHub uses the `gh` CLI and Azure DevOps uses the `az` CLI exclusively; unsupported providers fail closed with a named reason.
+- Provider base branch comes from `branching.integrationBranch`; closing references derive only from stored specification coordinates.
+
+## Data & state
+
+- Reads `.sdw/config.json` SCM settings and spec frontmatter coordinates (`id`, `source`, `sourceIssue`, `sourceRepo`, `sourceOrg`, `sourceProject`, `sourceUrl`); remote issue dedupe records live under `.sdw/state/scm-created/`.
+
+## Interfaces
+
+- `node skills/sdw-spec/scripts/scm_provider_contract.cjs` provider contract; GitHub/Azure DevOps adapters under `skills/sdw-spec/scripts/providers/`.
+- Provider CLI calls: `gh issue ...` and `az boards work-item ...`; `sdw-spec import` and `sdw-spec issue create` consume the contract.
+
+## Constraints
+
+- Node.js >=22.20.0 <23 with CommonJS `.cjs` modules and standard-library APIs only.
+- Zero runtime npm dependencies and portable paths inside the project root.
+
+## Vocabulary
+
+- **scm**: product area documented in the Product Constitution.
+
+<!-- /sdw-constitution:agent-state -->
+
 ## Delivered features
 
 | Prefix | Feature |
diff --git a/.sdw/specs/constitution/area-sdw-batch.md b/.sdw/specs/constitution/area-sdw-batch.md
index 7b98264..6edaf52 100644
--- a/.sdw/specs/constitution/area-sdw-batch.md
+++ b/.sdw/specs/constitution/area-sdw-batch.md
@@ -1,9 +1,9 @@
 # Area — sdw-batch
 <!-- sdw-constitution:managed area:sdw-batch -->
+<!-- sdw-constitution:agent-state area:sdw-batch -->
+<!-- synthesized-through: 124 -->
 ## Current state
 
-<!-- sdw-constitution:agent-state area:sdw-batch -->
-<!-- synthesized-through: 84 -->
 `sdw-batch` coordinates a queue of specifications by delegating each item to `sdw-run`
 as an independent single-specification run; the batch only queues, waits, and records
 outcomes.
@@ -39,7 +39,6 @@ outcomes.
 - When a completed item changes harness files, the batch records a harness-change
   notice and reload record before delegating the next item, so the next run starts
   from the reloaded harness.
-<!-- /sdw-constitution:agent-state -->
 
 ## Requirements
 
@@ -163,6 +162,27 @@ outcomes.
 
 - Consumers: `formatStatus` (the `sdw-batch status` CLI, `renderQueueTable`, `printSummary`), the `--json` raw output path, `tests/sdw_batch.test.cjs`, and the retro follow-up and issue-closure reconciliation, which read the manifest but ignore timing fields. No consumer uses timing fields to select, order, or gate work.
 
+## Business rules
+
+- A batch manifest is written before the first delegated spec and records each item's status, runId, timing, and merge outcome.
+- Batch delegates each item to one `sdw-run` execution and preserves resume semantics on rerun.
+- Batch stops advancing when an item pauses awaiting merge or fails, and resumes from the manifest.
+
+## Data & state
+
+- Persists `.sdw/state/batch-<batchId>.json` manifest tracking queue items, start/end timestamps, runIds, statuses, merge outcomes, and retro follow-ups; resume reads the same manifest.
+
+## Constraints
+
+- Node.js >=22.20.0 <23 with CommonJS `.cjs` modules and standard-library APIs only.
+- Zero runtime npm dependencies and portable paths inside the project root.
+
+## Vocabulary
+
+- **sdw-batch**: product area documented in the Product Constitution.
+
+<!-- /sdw-constitution:agent-state -->
+
 ## Delivered features
 
 | Prefix | Feature |
diff --git a/.sdw/specs/constitution/area-sdw-changelog.md b/.sdw/specs/constitution/area-sdw-changelog.md
index d7bb86c..f976882 100644
--- a/.sdw/specs/constitution/area-sdw-changelog.md
+++ b/.sdw/specs/constitution/area-sdw-changelog.md
@@ -1,9 +1,9 @@
 # Area — sdw-changelog
 <!-- sdw-constitution:managed area:sdw-changelog -->
-## Current state
-
 <!-- sdw-constitution:agent-state area:sdw-changelog -->
 <!-- synthesized-through: 23 -->
+## Current state
+
 `sdw-changelog` appends delivery records to the project changelog: one prompt, work, and
 result entry per completed task, kept as inspectable project history.
 
@@ -20,7 +20,6 @@ result entry per completed task, kept as inspectable project history.
   memory systems and never writes to an external vault.
 - Unrelated changelog history is preserved exactly; only the new entry block is
   inserted.
-<!-- /sdw-constitution:agent-state -->
 
 ## Acceptance criteria
 
@@ -42,6 +41,40 @@ result entry per completed task, kept as inspectable project history.
 - Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
 - Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.
 
+## Business rules
+
+Changelog entries preserve the supplied prompt, work, result, agent, and date verbatim.
+While `changelogEnabled` is false, the command exits 0 with `skipped: disabled` and writes no files.
+Entries append in delivery order without rewriting prior records.
+
+## Features / behavior
+
+Appends one delivery record per prompt/work/result entry to the project changelog.
+Supports optional agent/date/root/json arguments for deterministic automation.
+
+## Data & state
+
+Appends to the project changelog file under the project root; keeps no separate changelog state.
+
+## Configuration
+
+`changelogEnabled` boolean in `.sdw/config.json` controls whether entries are written.
+
+## Interfaces
+
+`node skills/sdw-changelog/scripts/append_changelog.cjs --prompt <text> --done <text> --result <text> [--agent <name>] [--date <date>] [--root <path>] [--json]`
+
+## Constraints
+
+Node.js >=22.20.0 <23 standard library only with zero runtime npm dependencies.
+Writes stay inside the project root and append atomically.
+
+## Vocabulary
+
+- **Delivery record**: one appended changelog entry describing prompt, work, and result.
+
+<!-- /sdw-constitution:agent-state -->
+
 ## Delivered features
 
 | Prefix | Feature |
diff --git a/.sdw/specs/constitution/area-sdw-config.md b/.sdw/specs/constitution/area-sdw-config.md
index 2cb0154..a346505 100644
--- a/.sdw/specs/constitution/area-sdw-config.md
+++ b/.sdw/specs/constitution/area-sdw-config.md
@@ -1,55 +1,53 @@
 # Area — sdw-config
 <!-- sdw-constitution:managed area:sdw-config -->
+<!-- sdw-constitution:agent-state area:sdw-config -->
+<!-- synthesized-through: 126 -->
 ## Current state
 
 Publish `retro.candidateMode`, `retro.candidateModel`, and `retro.candidateEffort` in both shipped `config.schema.json` copies exactly as the embedded `DEFAULT_SCHEMA` already declares them, so a workspace can materialize them through `sdw-config init`/`sync` and schema-aware validators stop rejecting a key that `sdw-retro` already reads.
 
-## Acceptance criteria
-
-- Init in a project whose candidate already references `sdw-router`: expect the optional autoload hint omitted and no instruction file touched.
-- AC2: When `autoload-plan` runs, the system shall report the resolved skills root and mode, the topology-rendered snippet, and per-candidate existence plus `alreadyConfigured` state without writing any file.
-- AC3: If any candidate contains an `sdw-autoload` marker block or a semantic `sdw-router/SKILL.md` or `sdw-rules/SKILL.md` reference, then the system shall report that file as already configured through `autoload-plan` and the skill shall not propose writing another block.
-- AC4: While the `sdw-config` skill runs its autoload step, the system shall present ranked placement options with evidence-based reasons and a recommendation and shall write nothing before explicit user confirmation of file and position.
-- Producers: `sdw-config init` produces no instruction file write; `autoload-plan` is read-only and produces no writes; the canonical snippet store under `skills/sdw-config/` is rendered by code for the plan; humans produce semantic (non-marker) references and hand-written rules, which are never rewritten by SDW. The marker-block producer (`autoload-apply`) belongs to companion 00157.
-- Consumers: consumer harnesses loading the instruction file at session start (via the router reference); `autoload-plan` duplicate detection (`marker` | `semantic` | `none` with line numbers); the `sdw-config` skill placement step; the post-apply verify step (plan marker-once result, `sdw-router doctor`, one `route` probe). Check and doctor consumers belong to companion 00155.
-- Ordering keys: candidate ranking depends on existence (existing beats to-be-created), demonstrable current-harness evidence in repo (`.claude/` config, `.cursor/` rules dir, harness config files beat generic candidates), and root-vs-nested position (root `AGENTS.md` beats nested variants); recommended insertion position is after the first H1 (or top when no H1) for clean files. No timestamp or mtime ordering is used.
-- Legacy data: pre-existing semantic references with no marker (including this repo's `AGENTS.md` section 5-6 shape and manual snippets placed per spec 00003 / `consumer_agents_setup.md`) are detected and reported read-only as already configured, never auto-edited; existing clean files are left untouched by plan and init.
-- Multi-attempt and failure-after-success sequences: `autoload-plan` writes nothing on any attempt; `init` writes no instruction file on any attempt; confirmation never transfers across files or positions, and a changed mind re-runs placement. Skip zero-write, apply insertion, and rerun idempotence sequences belong to companion 00157; refusal sequences belong to companion 00155.
-- Edge cases: already-configured semantic text is report-only; duplicate references across files warn and recommend one primary; no candidate present suggests root `AGENTS.md` or the user-named harness file; conflicting `AGENTS.md`/`CLAUDE.md` recommends the current-harness match and notes the other as a manual mirror; monorepo roots are governed by the `--root` value; a missing snippet template fails closed rather than rendering an empty block.
-- Plan on a file with semantic references only: expect that file reported as `semantic` (not proposed for a second block), with fixture contents and mtimes unchanged; refusal behavior belongs to companion 00155.
-- Plan JSON shape instability across runs: expect a stable reported shape (`skillsRoot`, `skillsMode`, snippet, per-candidate fields) so the skill step can consume it deterministically.
-- Plan run on any candidate set: expect zero writes, verified by unchanged fixture contents and mtimes.
-- Missing snippet template: expect the plan to fail closed with a non-zero error instead of rendering an empty or partial block.
-- AC1: The sdw-config system shall define `retro.candidateMode` (string enum `subagent|command|none`, default `none`), `retro.candidateModel` (string or null, default null), and `retro.candidateEffort` (string or null, enum `low|medium|high|null`, default null) in both `.sdw/config.schema.json` and `skills/sdw-config/references/config.schema.json`, keeping the two copies byte-identical.
-- AC2: When `retro.candidateMode` is set in `.sdw/config.json`, the `sdw-config check` command shall pass with no schema-validation error naming that key.
-- AC3: When `sdw-config sync` runs against a workspace config that lacks the three candidate keys, the system shall add them with their schema defaults while preserving every existing configured value.
-- AC4: When the test suite runs on Node 22, the system shall pass `tests/sdw_config_defaults.test.cjs`, `tests/sdw_retro_autonomous_candidates.test.cjs`, and the full `npm test` suite.
-- Producers: `DEFAULT_SCHEMA.retro` in `skills/sdw-config/scripts/sdw_config.cjs` is the authoritative schema producer; `cmdInit` writes it to `.sdw/config.schema.json`, and the two published copies are hand-maintained mirrors. `DEFAULT_CONFIG.retro` supplies runtime fallbacks only. No other producer exists.
-- Consumers: `runRetro` in `skills/sdw-retro/scripts/retro.cjs` consumes `retro.candidateMode`; `config_defaults.cjs` (`collectDefaults`, `fillDefaults`) consumes the schema for init, sync, and the check warning; JSON Schema consumers (editors, external validators) consume both copies; the parity tests consume both copies.
-- Ordering keys: n/a because schema properties are addressed by name and defaults are collected by object traversal; no timestamp, mtime, or sequence field selects anything.
-- Legacy data: workspaces created before this fix hold a schema copy and a config without the candidate keys; after the schema copy is refreshed, `sync` adds them add-only, and a config that already sets `retro.candidateMode` keeps its value. A config carrying an unknown retro key was never rejected by `sdw-config check`, only by external schema validators.
-- Multi-attempt and failure-after-success: `sync` is idempotent (a second run adds nothing and rewrites nothing); it parses config and schema before writing, so a malformed input exits 1 with no partial write. A one-copy edit is a failure state caught by the byte-identity tests, never a silent partial publish.
-- Filled or n/a: every topic above is filled; none is n/a except ordering keys.
-- Only one schema copy is updated: expect the byte-identity tests (`tests/sdw_effort_xhigh_max_default.test.cjs` AC3, `tests/sdw_fault_injection_governance.test.cjs` 00116 AC8) to fail rather than shipping mismatched copies.
-- A key is mirrored with the wrong enum or default: expect the new `tests/sdw_config.test.cjs` assertion to fail naming the key.
-- `retro.candidateMode: "command"` already in config: expect `sync` to preserve `"command"`, not overwrite it with `"none"`.
-- `retro.candidateMode: "bogus"`: expect JSON Schema consumers to reject the enum value, while `sdw-config check` still passes because `validateConfigSchema` has no retro branch (out of scope, stated above).
-- Malformed `.sdw/config.schema.json`: expect `sync` to exit 1 with an invalid-JSON error and leave `.sdw/config.json` unchanged.
-
 ## Architecture & stack
 
 - Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
 - Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.
 
+## Business rules
+
+`DEFAULT_SCHEMA` in `sdw_config.cjs` is the authoritative schema; both published schema copies stay byte-identical.
+`sync` adds missing defaults without overwriting explicit configured values; malformed input exits 1 without partial writes.
+`llmConfig` model names are validated against the harness catalog; `current` inherits the host agent model.
+
 ## Features / behavior
 
 - Why: Half-wired installs look finished, so routing misses surface only after sessions begin unrouted, and repeated copies of setup text can drift from the router matrix while readers stay unsure which instruction file the harness loads. Spec 00003 already endorsed a manual, user-added reference and set unprompted changes to consumer instruction files aside; spec 00026 already resolved hybrid installs through `skillsRoot`. This feature keeps that opt-in spirit and changes only the mechanism, starting with a prompted, confirmed, duplicate-checked scan and recommendation that a person can decline, while the writer path lives in companion 00157. Implementation still begins only on an explicit order.
 
+## Data & state
+
+Reads and writes `.sdw/config.json`, `.sdw/config.schema.json`, and `skills/sdw-config/references/config.schema.json`; `init` creates the workspace config scaffold.
+
 ## Configuration
 
 - Legacy data: workspaces created before this fix hold a schema copy and a config without the candidate keys; after the schema copy is refreshed, `sync` adds them add-only, and a config that already sets `retro.candidateMode` keeps its value. A config carrying an unknown retro key was never rejected by `sdw-config check`, only by external schema validators.
 - Producers: `DEFAULT_SCHEMA.retro` in `skills/sdw-config/scripts/sdw_config.cjs` is the authoritative schema producer; `cmdInit` writes it to `.sdw/config.schema.json`, and the two published copies are hand-maintained mirrors. `DEFAULT_CONFIG.retro` supplies runtime fallbacks only. No other producer exists.
 
+## Interfaces
+
+`node skills/sdw-config/scripts/sdw_config.cjs init|sync|check|autoload-plan|autoload-apply ... [--root <path>] [--json]`
+`node skills/sdw-config/scripts/llm_config.cjs` resolves per-role model and effort.
+
+## Constraints
+
+Node.js >=22.20.0 <23 standard library only with zero runtime npm dependencies.
+Writes are atomic and confined to the project root; config schema mirrors stay synchronized.
+
+## Vocabulary
+
+- **Config schema**: embedded `DEFAULT_SCHEMA` and its published mirrors.
+- **llmConfig**: per-role model and effort configuration.
+- **Autoload**: consumer instruction-file reference that loads the router skill.
+
+<!-- /sdw-constitution:agent-state -->
+
 ## Delivered features
 
 | Prefix | Feature |
diff --git a/.sdw/specs/constitution/area-sdw-fixer.md b/.sdw/specs/constitution/area-sdw-fixer.md
index 404706d..0bbdf57 100644
--- a/.sdw/specs/constitution/area-sdw-fixer.md
+++ b/.sdw/specs/constitution/area-sdw-fixer.md
@@ -1,9 +1,9 @@
 # Area — sdw-fixer
 <!-- sdw-constitution:managed area:sdw-fixer -->
-## Current state
-
 <!-- sdw-constitution:agent-state area:sdw-fixer -->
 <!-- synthesized-through: 21 -->
+## Current state
+
 `sdw-fixer` is the single remediation authority for review, verification, and ship
 loops: it scores one findings batch once, sweeps defect-class siblings, applies surgical
 edits, and reports structured results.
@@ -35,7 +35,6 @@ edits, and reports structured results.
   verification as `skipped`.
 - Reviewer and fixer stay separate and never self-approve; the caller commits
   fixer-touched files plus the traps file when a new row is learned.
-<!-- /sdw-constitution:agent-state -->
 
 ## Acceptance criteria
 
@@ -60,6 +59,41 @@ edits, and reports structured results.
 - Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
 - Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.
 
+## Business rules
+
+The fixer is the single remediation authority for findings from review, verification gates, and ship preparation.
+Every fixed finding carries a regression test where behavior changes and a re-audit of producers and consumers.
+Findings that are not fixed are reported back with reasons; no unexplained scope expansion.
+
+## Features / behavior
+
+Consumes structured finding envelopes and produces fix summaries and evidence.
+Supports review, verification, and ship remediation rounds with bounded attempts.
+
+## Data & state
+
+Reads finding envelopes, diffs, and evidence files; writes fix summaries through caller-provided paths with no dedicated persistent state.
+
+## Configuration
+
+Fixer role model and effort resolve through `llmConfig.fixer` in `.sdw/config.json`.
+
+## Interfaces
+
+`node skills/sdw-fixer/scripts/sdw_fixer.cjs` CLI and the finding intake/report contract in `skills/sdw-fixer/references/fixer_protocol.md`.
+
+## Constraints
+
+Node.js >=22.20.0 <23 standard library only with zero runtime npm dependencies.
+Fixes remain scoped to declared findings and preserve unrelated work.
+
+## Vocabulary
+
+- **Fixer**: single remediation authority for review, verification, and ship findings.
+- **Fix round**: bounded attempt to resolve findings with evidence.
+
+<!-- /sdw-constitution:agent-state -->
+
 ## Delivered features
 
 | Prefix | Feature |
diff --git a/.sdw/specs/constitution/area-sdw-memory.md b/.sdw/specs/constitution/area-sdw-memory.md
index 008c0c2..79a6acf 100644
--- a/.sdw/specs/constitution/area-sdw-memory.md
+++ b/.sdw/specs/constitution/area-sdw-memory.md
@@ -1,9 +1,9 @@
 # Area — sdw-memory
 <!-- sdw-constitution:managed area:sdw-memory -->
+<!-- sdw-constitution:agent-state area:sdw-memory -->
+<!-- synthesized-through: 106 -->
 ## Current state
 
-<!-- sdw-constitution:agent-state area:sdw-memory -->
-<!-- synthesized-through: 22 -->
 `sdw-memory` is the central product-knowledge wrapper: `query`, `record`, `consolidate`,
 and `classify` over one entry model (`trap`, `gap`, `pattern`, `error`), delegated to
 pluggable store backends.
@@ -25,7 +25,6 @@ pluggable store backends.
   `noop: true`, so callers never block on memory availability.
 - `doctor` reports skill layout and syntax validity, the zero-dependency guarantee, and
   vault reachability.
-<!-- /sdw-constitution:agent-state -->
 
 ## Acceptance criteria
 
@@ -64,10 +63,41 @@ pluggable store backends.
 - Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
 - Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.
 
+## Business rules
+
+`sdw-memory` is the single wrapper over every memory store; direct backend edits are outside the contract.
+Disabled or missing constitution backends report `constitution:consult-skipped` with exit 0 and no hints, never blocking callers.
+Memory writes preserve existing records; consolidation and deletion follow explicit protocol rules.
+
+## Features / behavior
+
+Queries, records, consolidates, and deletes memory entries across configured backends.
+Surfaces constitution current-state and related run history as query hints.
+
+## Data & state
+
+Stores memory entries in configured backends (ws-memo vault by default, with local `.sdw/memory/traps.md` fallback) and reads the constitution bundle and run history.
+
 ## Configuration
 
 - AC1: When `constitution.enabled` is true, the system shall return constitution hints with area and provenance for a `sdw-memory query` against the constitution backend or auto discovery.
 
+## Interfaces
+
+`node skills/sdw-memory/scripts/sdw_memory.cjs query|record|consolidate ... [--backend auto] [--json]`
+
+## Constraints
+
+Node.js >=22.20.0 <23 standard library only with zero runtime npm dependencies.
+Memory operations never leak secrets and never block a workflow when a backend is unavailable.
+
+## Vocabulary
+
+- **Memory hint**: trap, gap, pattern, or error record returned by a query.
+- **Backend**: vault, traps, JSON, constitution, or history memory store.
+
+<!-- /sdw-constitution:agent-state -->
+
 ## Delivered features
 
 | Prefix | Feature |
diff --git a/.sdw/specs/constitution/area-sdw-project.md b/.sdw/specs/constitution/area-sdw-project.md
index 814c75b..3f6a10c 100644
--- a/.sdw/specs/constitution/area-sdw-project.md
+++ b/.sdw/specs/constitution/area-sdw-project.md
@@ -1,9 +1,9 @@
 # Area — sdw-project
 <!-- sdw-constitution:managed area:sdw-project -->
+<!-- sdw-constitution:agent-state area:sdw-project -->
+<!-- synthesized-through: 115 -->
 ## Current state
 
-<!-- sdw-constitution:agent-state area:sdw-project -->
-<!-- synthesized-through: 61 -->
 `sdw-project` maintains the optional Product Constitution: a mutable, always-current
 rollup of the product, generated from the implemented specifications alone and kept
 synchronized with every delivery.
@@ -55,7 +55,6 @@ synchronized with every delivery.
   the area sections stay inline in the router.
 - Writes are atomic (temp file plus rename) using only the Node.js standard library, and
   identical output writes nothing and reports `skipped: unchanged`.
-<!-- /sdw-constitution:agent-state -->
 
 ## Acceptance criteria
 
@@ -113,11 +112,44 @@ synchronized with every delivery.
 - Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
 - Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.
 
+## Business rules
+
+The script owns bookkeeping, layout, markers, ledger, drift checks, and reverse-specs; area prose is agent-authored.
+The script never parses a specification body for constitution prose or code-evidence surfaces.
+Non-force `bootstrap` preserves agent-state blocks and ledger `Area` assignments; `--force` resets them.
+`check` reports drift and advisory warnings without mutating files.
+
+## Features / behavior
+
+Maintains the Product Constitution router and area files from registry metadata and agent-authored area blocks.
+Initializes new project skeletons and generates experimental reverse-specifications from the constitution bundle.
+
+## Data & state
+
+Reads and writes `.sdw/specs/constitution.md` and `.sdw/specs/constitution/area-*.md`; writes reverse-specs under `constitution/reverse-specs/`; reads spec frontmatter and registry ledger.
+
 ## Configuration
 
 - AC10: While `constitution.enabled` is false, the system shall make `update`, `bootstrap`, and `check` exit `0` writing nothing, and writes while enabled shall remain atomic using only the Node.js standard library.
 - AC5: Where the router file exceeds `constitution.splitLines` lines, the system shall move full area content into `{areasDir}/area-<area-slug>.md` subfiles and shall keep only summaries and links in the router file.
 
+## Interfaces
+
+`node skills/sdw-project/scripts/sdw_project.cjs <update|bootstrap|check|reverse-specs|init> [--root <path>] [--spec <slug>] [--force] [--strict] [--json]`
+
+## Constraints
+
+Node.js >=22.20.0 <23 standard library only with zero runtime npm dependencies.
+Writes are atomic (temp file plus rename) and confined to the project root.
+
+## Vocabulary
+
+- **Constitution**: current-state rollup in `constitution.md` and area files.
+- **Agent-state block**: agent-owned prose between `sdw-constitution:agent-state` markers.
+- **Ledger**: implemented-specifications table carrying order, prefix, slug, title, and area.
+
+<!-- /sdw-constitution:agent-state -->
+
 ## Delivered features
 
 | Prefix | Feature |
diff --git a/.sdw/specs/constitution/area-sdw-retro.md b/.sdw/specs/constitution/area-sdw-retro.md
index 90c7772..652a70b 100644
--- a/.sdw/specs/constitution/area-sdw-retro.md
+++ b/.sdw/specs/constitution/area-sdw-retro.md
@@ -1,9 +1,9 @@
 # Area — sdw-retro
 <!-- sdw-constitution:managed area:sdw-retro -->
-## Current state
-
 <!-- sdw-constitution:agent-state area:sdw-retro -->
 <!-- synthesized-through: 99 -->
+## Current state
+
 `sdw-retro` reviews one completed `sdw-run` run after delivery, reporting deterministic
 friction signals and evidence-bound improvement candidates from run state, step
 artifacts, and named transcripts.
@@ -54,7 +54,6 @@ artifacts, and named transcripts.
   dispatch baseline) for tasks already satisfied before dispatch.
 - The session transcript finder searches the OpenCode data directory roots, so
   the current OpenCode session transcript is found instead of missed (00129).
-<!-- /sdw-constitution:agent-state -->
 
 ## Requirements
 
@@ -161,6 +160,31 @@ artifacts, and named transcripts.
 
 - AC2: If the automatic retrospective exits non-zero, then the orchestrator shall record the failure in `state.retro` and shall keep the run status `completed` and the process exit code `0`.
 
+## Business rules
+
+- Retrospectives review completed runs after delivery and report deterministic signals plus candidate follow-ups without blocking delivery.
+- Candidate validation rejects malformed or non-actionable entries and deduplicates against tracked state.
+
+## Features / behavior
+
+- Generates retrospective reports and candidate JSON from a completed run's transcript, state, and delivery evidence.
+- Supports automatic post-delivery retrospective execution when `retro.enabled` is true.
+
+## Data & state
+
+- Reads `.sdw/state/` run records and transcript files; writes retrospective reports and candidates under configured output paths.
+
+## Constraints
+
+- Node.js >=22.20.0 <23 with CommonJS `.cjs` modules and standard-library APIs only.
+- Zero runtime npm dependencies and portable paths inside the project root.
+
+## Vocabulary
+
+- **sdw-retro**: product area documented in the Product Constitution.
+
+<!-- /sdw-constitution:agent-state -->
+
 ## Delivered features
 
 | Prefix | Feature |
diff --git a/.sdw/specs/constitution/area-sdw-run.md b/.sdw/specs/constitution/area-sdw-run.md
index f12016a..aef2447 100644
--- a/.sdw/specs/constitution/area-sdw-run.md
+++ b/.sdw/specs/constitution/area-sdw-run.md
@@ -1,9 +1,9 @@
 # Area — sdw-run
 <!-- sdw-constitution:managed area:sdw-run -->
+<!-- sdw-constitution:agent-state area:sdw-run -->
+<!-- synthesized-through: 134 -->
 ## Current state
 
-<!-- sdw-constitution:agent-state area:sdw-run -->
-<!-- synthesized-through: 100 -->
 `sdw-run` executes exactly one specification through an eight-step, state-backed
 pipeline, from ingestion and refinement through implementation, scoring, delivery,
 review, and pull-request shipping.
@@ -56,7 +56,6 @@ review, and pull-request shipping.
   orchestrator protocol, loaded only for truncated judge diffs.
 - Prompt hash pins use portable, checkout-independent identity (never absolute
   checkout paths), so byte-identical rendering verifies across machines (00130).
-<!-- /sdw-constitution:agent-state -->
 
 ## Requirements
 
@@ -541,6 +540,29 @@ review, and pull-request shipping.
 - AC1: The system shall provide a `sandbox promote --run-id <runId>` subcommand in the `sdw-run` CLI.
 - AC7: When `templates/` and `references/split_judge_protocol.md` are present, the system shall pass `node scripts/verify_skills.cjs verify` and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`, each with exit code 0.
 
+## Business rules
+
+- Exactly one specification runs per invocation; multi-spec input is rejected and routed to `sdw-batch`.
+- Every run persists state and artifact evidence at each transition; resume re-enters the recorded step without repeating completed work.
+- Task finish validates evidence schema, changed files, checkpoint branch, and acceptance-criteria ownership before accepting work.
+- Turbo mode is explicit only, skips Steps 3/5/7, and enforces configured AC/target-file guardrails.
+
+## Data & state
+
+- Persists `.sdw/state/run-<runId>.state.json`, step artifacts under `.sdw/state/run-<runId>/`, sandbox/worktree directories, and task checkpoint commits/tags.
+- Run state is file-based and resumable across processes; `.sdw/state` remains portable inside the project root.
+
+## Constraints
+
+- Node.js >=22.20.0 <23 with CommonJS `.cjs` modules and standard-library APIs only.
+- Zero runtime npm dependencies and portable paths inside the project root.
+
+## Vocabulary
+
+- **sdw-run**: product area documented in the Product Constitution.
+
+<!-- /sdw-constitution:agent-state -->
+
 ## Delivered features
 
 | Prefix | Feature |
@@ -569,11 +591,11 @@ review, and pull-request shipping.
 | 00130 | sdw-run prompt hash pins embed checkout-absolute paths and fail on other machines |
 | 00138 | fix: fail fast when test and sdw-run gates run under non-pinned Node (22.x required) |
 | 00142 | feat(sdw-run): --turbo short path skips DAG, judge, and local code review; PR fix/converge loop retained; sdw-batch turboBatch auto/on/off |
+| 00161 | feat(sdw-run): parallel DAG dispatch of independent tasks behind enableParallelDAG (default false) |
+| 00162 | feat(config,sdw-run): configurable DAG decomposition thresholds (dag.maxUnits, dag.maxAcsPerUnit, dag.maxFilesPerUnit) |
 | 00164 | fix(sdw-run): test_selection dynamic-specifier check false-positives on string-embedded require(), forcing full suite for test-only changes |
 | 00167 | fix(sdw-run,sdw-rules): gate review-fix commits on verification; doctor must scan product-skill purity |
-| 00162 | feat(config,sdw-run): configurable DAG decomposition thresholds (dag.maxUnits, dag.maxAcsPerUnit, dag.maxFilesPerUnit) |
-| 00174 | feat(sdw-run): give every dispatched agent role a capability brief in its prompt |
-| 00169 | fix(sdw-run): DAG task fences can exclude spec-required files, caught only at Step 4 gate (config template sync) |
 | 00168 | feat(sdw-run): pre-flight staleness gate (block normal runs on registry-completed; Step 2 already-satisfied advisory) |
-| 00161 | feat(sdw-run): parallel DAG dispatch of independent tasks behind enableParallelDAG (default false) |
+| 00169 | fix(sdw-run): DAG task fences can exclude spec-required files, caught only at Step 4 gate (config template sync) |
+| 00174 | feat(sdw-run): give every dispatched agent role a capability brief in its prompt |
 <!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-sdw-security-checks.md b/.sdw/specs/constitution/area-sdw-security-checks.md
index 456341d..62a74e4 100644
--- a/.sdw/specs/constitution/area-sdw-security-checks.md
+++ b/.sdw/specs/constitution/area-sdw-security-checks.md
@@ -1,9 +1,9 @@
 # Area — sdw-security-checks
 <!-- sdw-constitution:managed area:sdw-security-checks -->
-## Current state
-
 <!-- sdw-constitution:agent-state area:sdw-security-checks -->
 <!-- synthesized-through: 8 -->
+## Current state
+
 `sdw-security-checks` is a deterministic, standard-library-only pre-commit scanner for
 secrets, credentials, and PII, run before delivery and review-fix commits when enabled.
 
@@ -29,7 +29,6 @@ secrets, credentials, and PII, run before delivery and review-fix commits when e
   secret` suppression on the line; hardcoded secrets are replaced with environment
   variables or configuration references, and an operator bypass via `--skip-security` is
   recorded in run state.
-<!-- /sdw-constitution:agent-state -->
 
 ## Acceptance criteria
 
@@ -55,6 +54,41 @@ secrets, credentials, and PII, run before delivery and review-fix commits when e
 - Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
 - Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.
 
+## Business rules
+
+Security scans fail closed on detected secrets or leaks and name the offending file without printing secret values.
+Disabled security checks skip scanning and report the skip without changing unrelated workflow behavior.
+Scans respect git-tracked and explicitly configured paths inside the project root.
+
+## Features / behavior
+
+Provides a deterministic standard-library-only pre-commit scanner for secrets and sensitive leaks.
+Runs as a configurable gate before task acceptance or delivery.
+
+## Data & state
+
+Scans staged diffs and repository paths in memory; persists no security findings state, and honors `securityChecksEnabled` in `.sdw/config.json`.
+
+## Configuration
+
+`securityChecksEnabled` boolean in `.sdw/config.json`; `--skip-security` bypasses the gate for an explicit run.
+
+## Interfaces
+
+`node skills/sdw-security-checks/scripts/sdw_security_checks.cjs` CLI used by the sdw-run security gate.
+
+## Constraints
+
+Node.js >=22.20.0 <23 standard library only with zero runtime npm dependencies.
+Scanning never transmits repository contents off the machine.
+
+## Vocabulary
+
+- **Security check**: deterministic pre-commit scan for secrets and leaks.
+- **Security gate**: refusal path that blocks acceptance or delivery when checks fail.
+
+<!-- /sdw-constitution:agent-state -->
+
 ## Delivered features
 
 | Prefix | Feature |
diff --git a/.sdw/specs/constitution/area-sdw-ship-pr.md b/.sdw/specs/constitution/area-sdw-ship-pr.md
index 44bed57..efb380c 100644
--- a/.sdw/specs/constitution/area-sdw-ship-pr.md
+++ b/.sdw/specs/constitution/area-sdw-ship-pr.md
@@ -1,9 +1,9 @@
 # Area — sdw-ship-pr
 <!-- sdw-constitution:managed area:sdw-ship-pr -->
+<!-- sdw-constitution:agent-state area:sdw-ship-pr -->
+<!-- synthesized-through: 135 -->
 ## Current state
 
-<!-- sdw-constitution:agent-state area:sdw-ship-pr -->
-<!-- synthesized-through: 102 -->
 `sdw-ship-pr` owns the delivery tail: pre-PR verification gates, branch publishing,
 pull-request creation or reuse, check polling, review-thread convergence, and merge
 handoff.
@@ -48,7 +48,6 @@ handoff.
   (bucket-missing) rollup fails loudly after bounded retries with the raw
   output and stderr attached, in native-watch, bounded-poll, and merge-settle
   modes, instead of looping as pending (00137).
-<!-- /sdw-constitution:agent-state -->
 
 ## Requirements
 
@@ -177,6 +176,27 @@ handoff.
 - AC3: The system shall expose CLI subcommands for `sdw-ship-pr` (`ship`, `list-threads`, `resolve-thread`, `check-status`) accepting `--run-id`, `--spec`, `--head`, `--base`, `--title`, `--body`, `--push`, `--poll-pr`, `--dry-run`, and `--json`.
 - AC10: If the run state named by `--run-id` is missing or unreadable, then the system shall fail closed with exit code `1` before any push or pull request creation.
 
+## Business rules
+
+- Pre-PR gates run before publishing; a failing gate blocks delivery and names the remedy.
+- Pull requests are created or reused per head/base; review threads converge before merge.
+- Merging happens only when explicitly requested; post-merge sync fast-forwards the integration lane.
+
+## Data & state
+
+- Reads run state under `.sdw/state/`, gate reports, and specification coordinates; writes delivery/PR summary and invokes `sdw-spec sync`; the constitution hook updates `.sdw/specs/constitution*`.
+
+## Constraints
+
+- Node.js >=22.20.0 <23 with CommonJS `.cjs` modules and standard-library APIs only.
+- Zero runtime npm dependencies and portable paths inside the project root.
+
+## Vocabulary
+
+- **sdw-ship-pr**: product area documented in the Product Constitution.
+
+<!-- /sdw-constitution:agent-state -->
+
 ## Delivered features
 
 | Prefix | Feature |
diff --git a/.sdw/specs/constitution/area-sdw-spec.md b/.sdw/specs/constitution/area-sdw-spec.md
index 70b6643..d7962ad 100644
--- a/.sdw/specs/constitution/area-sdw-spec.md
+++ b/.sdw/specs/constitution/area-sdw-spec.md
@@ -1,9 +1,9 @@
 # Area — sdw-spec
 <!-- sdw-constitution:managed area:sdw-spec -->
+<!-- sdw-constitution:agent-state area:sdw-spec -->
+<!-- synthesized-through: 116 -->
 ## Current state
 
-<!-- sdw-constitution:agent-state area:sdw-spec -->
-<!-- synthesized-through: 101 -->
 `sdw-spec` owns the specification lifecycle: authoring, validation, registry
 synchronization, status transitions, import, archival, and drift repair.
 
@@ -33,7 +33,6 @@ synchronization, status transitions, import, archival, and drift repair.
 - Tracker import is preparation-only (fetch, template, verbatim checklist in the
   Acceptance sketch, index); the configured `refine` model authors acceptance
   criteria under skill instructions, never deterministic script synthesis (00131).
-<!-- /sdw-constitution:agent-state -->
 
 ## Requirements
 
@@ -150,10 +149,45 @@ synchronization, status transitions, import, archival, and drift repair.
 - Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
 - Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.
 
+## Business rules
+
+`validate_spec.cjs` is the single format authority: title-led H1, human prose, and exact `## Implementation Plan`; no legacy fallback.
+`index.specs.md` records lifecycle status and validation health; `sync` never rewrites spec headers or bodies.
+`new`/`import` prepare drafts at validation `FAIL`; only authoring validation earns `PASS`.
+Revision updates keep prior files on disk and point the registry at the latest revision.
+
+## Features / behavior
+
+Provides specification lifecycle commands for init, list, new, import, issue create, sync, validate, status, archive, and update.
+Renders and validates the canonical title-led specification format and SCM issue bodies.
+Tracks lifecycle status transitions and registry health without mutating archival history.
+
+## Data & state
+
+Reads and writes `.sdw/specs/NNNNN-*.md` and `index.specs.md`; revision files keep originals on disk; validation is read-only and sync updates only the registry.
+
 ## Configuration
 
 - Producers: deterministic preparation in `skills/sdw-spec/scripts/spec_creator.cjs` (fetch, template, frontmatter, index plumbing) and content authoring by the `llmConfig.refine` model dispatched under `sdw-spec` skill instructions. This spec changes the preparation output and the skill instructions; it adds no synthesis heuristics.
 
+## Interfaces
+
+`node skills/sdw-spec/scripts/sdw_spec.cjs <init|list|new|import|issue create|sync|validate|status|archive|update> ...`
+`node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
+
+## Constraints
+
+Node.js >=22.20.0 <23 standard library only with zero runtime npm dependencies.
+Frontmatter keys and EARS acceptance criteria remain stable across lifecycle operations.
+
+## Vocabulary
+
+- **Canonical specification**: title-led H1, human prose, and one `## Implementation Plan` area.
+- **Registry**: `index.specs.md` tracking specification lifecycle and validation health.
+- **Acceptance sketch**: verbatim source checklist prepared before refine authoring.
+
+<!-- /sdw-constitution:agent-state -->
+
 ## Delivered features
 
 | Prefix | Feature |
diff --git a/.sdw/specs/index.specs.md b/.sdw/specs/index.specs.md
index 90ca2a1..90d1be8 100644
--- a/.sdw/specs/index.specs.md
+++ b/.sdw/specs/index.specs.md
@@ -173,6 +173,7 @@ Central repository index tracking specification lifecycle states, metadata, and
 | 00173 | 00173-scm-routing-fallback-tests-docs-split-00160-b | SCM routing fallback tests and documentation sync (split 00160-b of issue 233) | completed | medium | local | 2026-12-16 | PASS | - |
 | 00174 | 00174-us-263-feat-sdw-run-give-every-dispatch | feat(sdw-run): give every dispatched agent role a capability brief in its prompt | completed | medium | github | 2026-12-16 | PASS | - |
 | 00175 | 00175-us-265-feat-sdw-ship-pr-include-a-spec | feat(sdw-ship-pr): include a spec delivery summary in generated PR bodies | completed | medium | github | 2026-12-16 | PASS | - |
+| 00176 | 00176-us-266-perf-sdw-run-sdw-batch-map-order | perf(sdw-run,sdw-batch): map ordered-step deliverables into DAG tasks and stop non-target paths from inflating the turbo file count | pending | medium | github | 2026-12-16 | PASS | - |
 
 ## Lean-Core Cut (2026-10-25)
 
diff --git a/GLOSSARY.md b/GLOSSARY.md
index 28ed017..6ab974f 100644
--- a/GLOSSARY.md
+++ b/GLOSSARY.md
@@ -29,9 +29,9 @@ Spec-Driven Workflow is **opinionated**: the words below mean what this project
 | **Validation & Observation Notes** | The spec section holding telemetry/observable signals and at least one negative or failing test scenario. | *Observation notes*, *negative scenarios*. Not a test plan for the whole repo. |
 | **Spec validator** | The deterministic checker (`validate_spec.cjs`) that enforces frontmatter, section order, EARS form, and required tables. `--mode=authoring` is the standard gate. | *Validator*, *lint*. Not an LLM review. |
 | **Spec authoring** | Writing, importing, validating, indexing, or archiving specifications. Pure documentation work. | *Spec work*, *registration*. **Never** implementation authorization. |
-| **Dual-layer specification** | One specification file split into two pinned areas, Area 1 on top and Area 2 below it. A legacy single-layer specification (no area markers) stays valid exactly as before, with no forced migration. | *Two-area spec*. Not two files, and not a rewritten legacy spec: rewrite to dual-layer happens only on explicit request. |
-| **Area 1 (`## Part 1 — For humans`)** | The top area of a dual-layer specification: plain human prose covering goal, why, user-visible change, scope, out of scope, and human-owned decisions. It introduces no normative statement of its own. | *For humans*. Not a second acceptance-criteria list; the normative criteria live once, in Area 2. |
-| **Area 2 (`## Part 2 — For the implementing agent`)** | The lower area of a dual-layer specification: the executor brief with ordered steps and `Done when:` gates, exact files and symbols, EARS acceptance criteria, invariants and edge cases, negative scenarios, and exact validation commands. It is normative on conflict with Area 1. | *For the implementing agent*, *executor brief*. Not a separate document; it lives in the same file, below Area 1. |
+| **Dual-layer specification** | One canonical specification file led by its full title as the H1, with plain human prose directly below it and the agent area under `## Implementation Plan`. Pre-change specifications fail validation until rewritten on explicit user order. | *Canonical spec*, *two-area spec*. Not two files; no legacy fallback or automatic migration exists. |
+| **Human area** | The content between the H1 title and `## Implementation Plan`: plain human prose covering goal, why, user-visible change, scope, out of scope, and human-owned decisions. It introduces no normative statement of its own. | *Area 1*, *for humans*. Not a second acceptance-criteria list; the normative criteria live once, in the agent area. |
+| **Agent area (`## Implementation Plan`)** | The content after the exact `## Implementation Plan` heading: the executor brief with ordered steps and `Done when:` gates, exact files and symbols, EARS acceptance criteria, invariants and edge cases, negative scenarios, and exact validation commands. It is normative on conflict with the human area. | *Area 2*, *executor brief*, *implementation plan*. Not a separate document; it lives in the same file, after the human area. |
 | **Product Constitution** | The mutable, always-current rollup of the product maintained by `sdw-project` from implemented specifications alone: a router file (`constitution.file`, default `{specsDir}/constitution.md`) with an area index and implemented-spec ledger, plus optional `{areasDir}/area-<slug>.md` subfiles when the router exceeds `constitution.splitLines`. Enabled only via `constitution.enabled: true`; while disabled it does not exist. | *Constitution*, *current-state document*, *project rollup*. **Not** a specification: it carries no `NNNNN-` prefix, has no registry row, and `sdw-spec` scanners never mistake it (or the `constitution/` directory) for a spec. Specifications stay immutable history; the constitution is the reading surface that supersedes them. |
 
 ---
diff --git a/docs/constitution.html b/docs/constitution.html
index 2053f0a..66403ba 100644
--- a/docs/constitution.html
+++ b/docs/constitution.html
@@ -29,17 +29,17 @@
 <h2>Areas</h2>
 <table>
 <thead><tr><th>Area</th><th>Summary</th><th>Specs</th><th>Details</th></tr></thead>
-<tbody><tr><td>sdw-run</td><td>sdw-run executes exactly one specification through an eight-step, state-backed</td><td>31</td><td>area-sdw-run.md</td></tr><tr><td>sdw-spec</td><td>sdw-spec owns the specification lifecycle: authoring, validation, registry</td><td>8</td><td>area-sdw-spec.md</td></tr><tr><td>agent-entrypoints</td><td>agent-entrypoints is the always-loaded front door of SDW: sdw-router routes each</td><td>2</td><td>area-agent-entrypoints.md</td></tr><tr><td>packaging</td><td>packaging keeps SDW distributable as plain Markdown and Node.js files, installable</td><td>2</td><td>area-packaging.md</td></tr><tr><td>sdw-security-checks</td><td>sdw-security-checks is a deterministic, standard-library-only pre-commit scanner for</td><td>1</td><td>area-sdw-security-checks.md</td></tr><tr><td>scm</td><td>scm is the explicit source-control surface: one configured provider drives GitHub or</td><td>7</td><td>area-scm.md</td></tr><tr><td>sdw-ship-pr</td><td>sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing,</td><td>9</td><td>area-sdw-ship-pr.md</td></tr><tr><td>review-quality</td><td>review-quality is sdw-code-review, the standalone deep reviewer for committed and</td><td>1</td><td>area-review-quality.md</td></tr><tr><td>general</td><td>general collects cross-cutting execution controls that no single sdw-* skill token</td><td>44</td><td>area-general.md</td></tr><tr><td>sdw-fixer</td><td>sdw-fixer is the single remediation authority for review, verification, and ship</td><td>1</td><td>area-sdw-fixer.md</td></tr><tr><td>sdw-memory</td><td>sdw-memory is the central product-knowledge wrapper: query, record, consolidate,</td><td>2</td><td>area-sdw-memory.md</td></tr><tr><td>sdw-changelog</td><td>sdw-changelog appends delivery records to the project changelog: one prompt, work, and</td><td>1</td><td>area-sdw-changelog.md</td></tr><tr><td>sdw-batch</td><td>sdw-batch coordinates a queue of specifications by delegating each item to sdw-run</td><td>8</td><td>area-sdw-batch.md</td></tr><tr><td>sdw-retro</td><td>sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic</td><td>13</td><td>area-sdw-retro.md</td></tr><tr><td>sdw-project</td><td>sdw-project maintains the optional Product Constitution: a mutable, always-current</td><td>3</td><td>area-sdw-project.md</td></tr><tr><td>sdw-config</td><td>fix(sdw-config): publish retro.candidateMode/Model/Effort in both config.schema.json copies to match DEFAULT_SCHEMA and sdw-retro consumer</td><td>2</td><td>area-sdw-config.md</td></tr></tbody>
+<tbody><tr><td>sdw-run</td><td>sdw-run executes exactly one specification through an eight-step, state-backed</td><td>31</td><td>area-sdw-run.md</td></tr><tr><td>sdw-spec</td><td>sdw-spec owns the specification lifecycle: authoring, validation, registry</td><td>8</td><td>area-sdw-spec.md</td></tr><tr><td>agent-entrypoints</td><td>agent-entrypoints is the always-loaded front door of SDW: sdw-router routes each</td><td>2</td><td>area-agent-entrypoints.md</td></tr><tr><td>packaging</td><td>packaging keeps SDW distributable as plain Markdown and Node.js files, installable</td><td>2</td><td>area-packaging.md</td></tr><tr><td>sdw-security-checks</td><td>sdw-security-checks is a deterministic, standard-library-only pre-commit scanner for</td><td>1</td><td>area-sdw-security-checks.md</td></tr><tr><td>scm</td><td>scm is the explicit source-control surface: one configured provider drives GitHub or</td><td>7</td><td>area-scm.md</td></tr><tr><td>sdw-ship-pr</td><td>sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing,</td><td>9</td><td>area-sdw-ship-pr.md</td></tr><tr><td>review-quality</td><td>review-quality is sdw-code-review, the standalone deep reviewer for committed and</td><td>1</td><td>area-review-quality.md</td></tr><tr><td>general</td><td>general collects cross-cutting execution controls that no single sdw-* skill token</td><td>44</td><td>area-general.md</td></tr><tr><td>sdw-fixer</td><td>sdw-fixer is the single remediation authority for review, verification, and ship</td><td>1</td><td>area-sdw-fixer.md</td></tr><tr><td>sdw-memory</td><td>sdw-memory is the central product-knowledge wrapper: query, record, consolidate,</td><td>2</td><td>area-sdw-memory.md</td></tr><tr><td>sdw-changelog</td><td>sdw-changelog appends delivery records to the project changelog: one prompt, work, and</td><td>1</td><td>area-sdw-changelog.md</td></tr><tr><td>sdw-batch</td><td>sdw-batch coordinates a queue of specifications by delegating each item to sdw-run</td><td>8</td><td>area-sdw-batch.md</td></tr><tr><td>sdw-retro</td><td>sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic</td><td>13</td><td>area-sdw-retro.md</td></tr><tr><td>sdw-project</td><td>sdw-project maintains the optional Product Constitution: a mutable, always-current</td><td>3</td><td>area-sdw-project.md</td></tr><tr><td>sdw-config</td><td>Publish retro.candidateMode, retro.candidateModel, and retro.candidateEffort in both shipped config.schema.json copies exactly as the embedded `DEFAU... | 2 | area-sdw-config.md |</td></tr></tbody>
 </table>
 <h2>Implemented specs</h2>
 <table>
 <thead><tr><th>Order</th><th>Prefix</th><th>Slug</th><th>Title</th><th>Area</th></tr></thead>
-<tbody><tr><td>1</td><td>00001</td><td>00001-sdw-implement-initial-version</td><td>SDW Implement Orchestrator Skill</td><td>sdw-run</td></tr><tr><td>2</td><td>00002</td><td>00002-sdw-spec-management</td><td>SDW Spec Management Skill</td><td>sdw-spec</td></tr><tr><td>3</td><td>00003</td><td>00003-sdw-router-skill</td><td>SDW Router Autoload Skill</td><td>agent-entrypoints</td></tr><tr><td>4</td><td>00004</td><td>00004-rename-sdw-implement-to-sdw-orch</td><td>Rename sdw-implement to sdw-orch (sdw-orchestrator)</td><td>sdw-run</td></tr><tr><td>5</td><td>00005</td><td>00005-sdw-orch-multi-spec-batch</td><td>SDW Orchestrator Multi-Spec Batch Execution</td><td>sdw-run</td></tr><tr><td>6</td><td>00006</td><td>00006-packaging-installer-updater</td><td>Packaging, Distribution, and Vercel Skills Compatibility</td><td>packaging</td></tr><tr><td>7</td><td>00008</td><td>00008-sdw-rules-skill</td><td>SDW Rules Shared Skill — Simplicity, Scope Enclosure, and Anti-Overengineering</td><td>agent-entrypoints</td></tr><tr><td>8</td><td>00009</td><td>00009-sdw-security-checks</td><td>SDW Security Checks Skill — Configurable Pre-Commit Secrets &amp; Leak Gate</td><td>sdw-security-checks</td></tr><tr><td>9</td><td>00010</td><td>00010-sdw-orch-branch-worktree-strategy</td><td>SDW Orchestrator Branch &amp; Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees</td><td>sdw-run</td></tr><tr><td>10</td><td>00011</td><td>00011-github-actions-integration</td><td>GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution</td><td>scm</td></tr><tr><td>11</td><td>00012</td><td>00012-scm-provider-selection</td><td>SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable</td><td>scm</td></tr><tr><td>12</td><td>00013</td><td>00013-sdw-orch-refinement-and-pre-pr-gates</td><td>SDW Orchestrator Refinement Step &amp; Pre-PR Verification Gates</td><td>sdw-run</td></tr><tr><td>13</td><td>00014</td><td>00014-sdw-orch-step-artifacts-persistence</td><td>SDW Orchestrator Step Artifacts Persistence</td><td>sdw-run</td></tr><tr><td>14</td><td>00015</td><td>00015-sdw-orch-implementation-execution</td><td>SDW Orchestrator Implementation Execution Contract &amp; Evidence Gate</td><td>sdw-run</td></tr><tr><td>15</td><td>00024</td><td>00024-sdw-ship-pr</td><td>SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence</td><td>sdw-ship-pr</td></tr><tr><td>16</td><td>00025</td><td>00025-sdw-code-review-skill</td><td>SDW Code Review Skill — Deep Working Directory Code Review, Actionable Fix Planning, and Orchestrator Delegation</td><td>review-quality</td></tr><tr><td>17</td><td>00026</td><td>00026-ensure-hybrid-mode-compatiblity</td><td>Ensure Hybrid Mode Compatibility — Global and Local Skills Resolution</td><td>packaging</td></tr><tr><td>18</td><td>00027</td><td>00027-llm-judge-conformance-scoring</td><td>LLM-Judge Conformance Scoring</td><td>general</td></tr><tr><td>19</td><td>00028</td><td>00028-sdw-orch-sequential-subagent-implementation</td><td>SDW Orchestrator Sequential Subagent Implementation Dispatch</td><td>sdw-run</td></tr><tr><td>20</td><td>00029</td><td>00029-sdw-orch-sandboxed-execution</td><td>SDW Orchestrator Sandboxed Execution and Plan-Only Dry Run</td><td>sdw-run</td></tr><tr><td>21</td><td>00032</td><td>00032-sdw-fixer-skill</td><td>SDW Fixer Skill — Shared Findings Intake, Context-Aware Remediation, and Result Reporting</td><td>sdw-fixer</td></tr><tr><td>22</td><td>00034</td><td>00034-sdw-memory-skill</td><td>SDW Memory Skill — Central Knowledge Wrapper with Pluggable Store Backends</td><td>sdw-memory</td></tr><tr><td>23</td><td>00036</td><td>00036-sdw-changelog-delivery-records</td><td>SDW Changelog Delivery Records</td><td>sdw-changelog</td></tr><tr><td>24</td><td>00037</td><td>00037-sdw-run-retrospective-candidates</td><td>SDW Run Retrospective Candidates</td><td>sdw-run</td></tr><tr><td>25</td><td>00038</td><td>00038-sdw-spec-drift-repair</td><td>SDW Spec Drift Repair</td><td>sdw-spec</td></tr><tr><td>26</td><td>00039</td><td>00039-sdw-batch-skill</td><td>SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs</td><td>sdw-batch</td></tr><tr><td>27</td><td>00040</td><td>00040-sdw-branching-strategy</td><td>SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync</td><td>general</td></tr><tr><td>28</td><td>00041</td><td>00041-us-20-versioned-spec-files-for-creation</td><td>Versioned spec files for creation, editing, and drift repair</td><td>general</td></tr><tr><td>29</td><td>00042</td><td>00042-us-18-reduce-repeated-full-test-suite-r</td><td>Reduce repeated full test suite runs during task implementation</td><td>general</td></tr><tr><td>30</td><td>00044</td><td>00044-us-16-add-gitattributes-and-per-task-sa</td><td>Add .gitattributes and per-task save in sdw-orch DAG</td><td>sdw-run</td></tr><tr><td>31</td><td>00045</td><td>00045-sdw-retro-auto-run</td><td>Automatic Retrospective After Delivery and Operational-Slip Detection</td><td>sdw-retro</td></tr><tr><td>32</td><td>00046</td><td>00046-sdw-batch-retro-followup</td><td>Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates</td><td>sdw-batch</td></tr><tr><td>33</td><td>00047</td><td>00047-sdw-retro-session-discovery</td><td>Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives</td><td>sdw-retro</td></tr><tr><td>34</td><td>00048</td><td>00048-sdw-retro-signal-precision</td><td>Transcript Signal Precision — Command Shape and Repeated Invocation Matching</td><td>sdw-retro</td></tr><tr><td>35</td><td>00049</td><td>00049-sdw-retro-agnostic-discovery</td><td>Agent-Agnostic Transcript Discovery — Environment Facts and Bounded Search</td><td>sdw-retro</td></tr><tr><td>36</td><td>00050</td><td>00050-sdw-ship-pr-native-pre-pr-enforcement-ga</td><td>sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations</td><td>sdw-ship-pr</td></tr><tr><td>37</td><td>00051</td><td>00051-issue-linkage-imported-scm-issues-close-</td><td>issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id</td><td>scm</td></tr><tr><td>38</td><td>00059</td><td>00059-sdw-ship-pr-review-thread-fidelity</td><td>SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer Input</td><td>sdw-ship-pr</td></tr><tr><td>39</td><td>00063</td><td>00063-orchestrator-checkpoint-commits-must-ver</td><td>Orchestrator checkpoint commits must verify the run branch</td><td>general</td></tr><tr><td>40</td><td>00069</td><td>00069-dag-planning-must-not-invent-target-files</td><td>DAG planning must not invent target files</td><td>general</td></tr><tr><td>41</td><td>00070</td><td>00070-rename-sdw-orch-to-sdw-run</td><td>Rename the sdw-orch skill to sdw-run</td><td>sdw-run</td></tr><tr><td>42</td><td>00071</td><td>00071-us-81-sdw-run-sync-spec-state-in-the-de</td><td>sdw-run: sync spec state in the delivery commit, then ship/converge/merge autonomously on success</td><td>sdw-run</td></tr><tr><td>43</td><td>00072</td><td>00072-specification-priority-ordering-validate</td><td>Specification priority ordering: validated priority frontmatter, registry column, and deterministic list ordering</td><td>general</td></tr><tr><td>44</td><td>00073</td><td>00073-test-implementation-agent-segregation</td><td>Test and Implementation Agent Segregation in Orchestrator Dispatch</td><td>general</td></tr><tr><td>45</td><td>00074</td><td>00074-enable-testing-features-config-flag</td><td>Configurable Testing Features Toggle to Enable or Disable Test Generation, Execution, and Subagent Segregation</td><td>general</td></tr><tr><td>46</td><td>00075</td><td>00075-fresh-context-subagent-judge</td><td>Fresh-Context Subagent Judge for Qualitative Conformance and Code Quality Evaluation</td><td>general</td></tr><tr><td>47</td><td>00076</td><td>00076-fresh-context-subagent-code-review-fix-loop</td><td>Fresh-Context Subagent Code Review and Local Autonomous Fix Loop</td><td>general</td></tr><tr><td>48</td><td>00077</td><td>00077-sdw-spec-bugfix-type-and-router-intent</td><td>Bugfix Specification Type and Router Intent Support</td><td>sdw-spec</td></tr><tr><td>49</td><td>00078</td><td>00078-sdw-harness-adapters-and-agent-agnostic-dispatch</td><td>SDW Harness Adapters and Agent-Agnostic Subagent Dispatch</td><td>general</td></tr><tr><td>50</td><td>00079</td><td>00079-sdw-retro-autonomous-candidate-generation-and-pipeline-learning</td><td>SDW Retro Autonomous Candidate Generation and Pipeline Execution Learning</td><td>sdw-retro</td></tr><tr><td>51</td><td>00080</td><td>00080-us-97-always-carry-the-scm-closing-refe</td><td>Always carry the SCM closing reference for specs imported from a provider (incl. cross-repo items)</td><td>scm</td></tr><tr><td>52</td><td>00081</td><td>00081-us-99-sdw-run-reviewer-prompt-does-not</td><td>sdw-run: reviewer prompt does not enumerate allowed finding severities; review submit rejects nitpick</td><td>sdw-run</td></tr><tr><td>53</td><td>00082</td><td>00082-us-100-sdw-spec-index-specs-md-round-tr</td><td>sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes)</td><td>sdw-spec</td></tr><tr><td>54</td><td>00083</td><td>00083-us-101-sdw-run-task-prompt-evidence-sch</td><td>sdw-run: task prompt Evidence Schema omits required tests[] entry shape (name/status), causing first-pass task finish rejections</td><td>sdw-run</td></tr><tr><td>55</td><td>00084</td><td>00084-us-102-sdw-run-dag-target-files-omit-sp</td><td>sdw-run: DAG target files omit spec-named production files and documentation files required by doc ACs</td><td>sdw-run</td></tr><tr><td>56</td><td>00085</td><td>00085-us-105-feat-llm-model-configuration-per</td><td>feat: llm model configuration per agent role (llmConfig)</td><td>general</td></tr><tr><td>57</td><td>00086</td><td>00086-skill-evals</td><td>Skill Evals — Per-Skill Evaluation Cases and Validation Gate</td><td>general</td></tr><tr><td>58</td><td>00087</td><td>00087-repair-skill-eval-gate</td><td>Repair Skill-Eval Gate and Eval Content Defects</td><td>general</td></tr><tr><td>59</td><td>00088</td><td>00088-llm-model-canonical-validation</td><td>LLM Model Canonical-Name Validation</td><td>general</td></tr><tr><td>60</td><td>00089</td><td>00089-us-114-feat-product-constitution-option</td><td>feat: product constitution — optional auto-maintained current-state document (sdw-project skill)</td><td>sdw-project</td></tr><tr><td>61</td><td>00090</td><td>00090-fix-sdw-project-constitution-coarse-feat</td><td>fix: sdw-project constitution coarse feature areas and agent-synthesized current state</td><td>sdw-project</td></tr><tr><td>62</td><td>00091</td><td>00091-feat-add-dsh-deepseek-harness-as-an-auto</td><td>feat: add dsh harness adapter and refresh official CLI dispatch parameters</td><td>general</td></tr><tr><td>63</td><td>00092</td><td>00092-sdw-static-site-github-pages</td><td>SDW static presentation site (GitHub Pages) mirroring workflow-skills</td><td>scm</td></tr><tr><td>64</td><td>00093</td><td>00093-sdw-run-sandbox-promote</td><td>SDW Run Sandbox Promote: Apply a Successful Sandboxed Run to the Real Workspace</td><td>sdw-run</td></tr><tr><td>65</td><td>00094</td><td>00094-fix-sdw-run-dispatch-envelopes-hide-reso</td><td>fix: sdw-run dispatch envelopes hide resolved llmConfig model/effort and sandbox follow-up commands omit --root</td><td>sdw-run</td></tr><tr><td>66</td><td>00095</td><td>00095-fix-sdw-batch-to-await-pull-request-conv</td><td>fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec</td><td>sdw-batch</td></tr><tr><td>67</td><td>00096</td><td>00096-us-106-fix-ship-convergence-fails-on-ol</td><td>fix: ship convergence fails on older gh without pr checks --json support</td><td>general</td></tr><tr><td>68</td><td>00097</td><td>00097-us-47-00030-sdw-complexity-gated-dag-pl</td><td>[00030] SDW Complexity-Gated DAG Planning with Split Advisory and Parallelizable Flag</td><td>general</td></tr><tr><td>69</td><td>00098</td><td>00098-us-48-brainstorm-multi-agent-parallel-f</td><td>Brainstorm: multi-agent parallel features via sandboxes plus a coordinator merge to develop</td><td>general</td></tr><tr><td>70</td><td>00099</td><td>00099-us-129-sdw-ship-pr-convergence-declares</td><td>sdw-ship-pr convergence declares success before CI checks finish</td><td>sdw-ship-pr</td></tr><tr><td>71</td><td>00100</td><td>00100-us-130-sdw-run-step-8-cannot-forward-ac</td><td>sdw-run Step 8 cannot forward --ack-prepare (prePrDiscovery=block uncompletable via sdw-run)</td><td>sdw-run</td></tr><tr><td>72</td><td>00101</td><td>00101-us-131-run-state-status-stays-failed-af</td><td>Run state status stays failed after successful direct ship and merge</td><td>general</td></tr><tr><td>73</td><td>00102</td><td>00102-us-132-review-fix-fence-rejects-regress</td><td>Review-fix fence rejects regression test files omitted from fixer envelope</td><td>general</td></tr><tr><td>74</td><td>00103</td><td>00103-us-133-fixer-brief-omits-verification-p</td><td>Fixer brief omits verification.passed evidence schema required by fix-finish</td><td>general</td></tr><tr><td>75</td><td>00104</td><td>00104-us-134-constitution-area-inference-misa</td><td>Constitution area inference misassigns specs by incidental title keywords</td><td>general</td></tr><tr><td>76</td><td>00105</td><td>00105-us-141-improve-spec-brief-quality-so-im</td><td>Improve spec/brief quality so implementation passes review in 1-2 rounds: invariant-rich specs, implementer sweep, adversarial tests, fixer re-audit</td><td>general</td></tr><tr><td>77</td><td>00106</td><td>00106-us-142-raise-default-conformance-gate-s</td><td>Raise default conformance gate scoreMin from 8 to 9 (config schema/defaults, code fallbacks, README, website, docs)</td><td>general</td></tr><tr><td>78</td><td>00107</td><td>00107-us-145-retro-retro-001-sdw-batch-resume</td><td>Retro RETRO-001: sdw-batch resume must reconcile paused run before already-implemented registry skip</td><td>sdw-batch</td></tr><tr><td>79</td><td>00108</td><td>00108-us-146-retro-retro-002-sdw-ship-pr-
... [diff truncated at 120000 bytes]

```

## Qualitative evaluation instructions (sdw-rules harness)
Load and apply the `sdw-rules` skill (located at `skills/sdw-rules/SKILL.md` or `.agents/skills/sdw-rules/SKILL.md`) and its anti-patterns reference (`skills/sdw-rules/references/anti_patterns.md`).
Conduct an in-depth qualitative evaluation across the following dimensions:
1. Strict Acceptance Criteria verification against actual diff and touched files (verify each criterion independently with concrete file and diff citations).
2. Code quality, correctness, and implementation soundness.
3. Best practices, idioms, and design consistency.
4. Performance efficiency and unnecessary computational overhead.
5. Redundancy, duplicated logic, and repeated function calls.
6. Simplicity and anti-overengineering (enforce YAGNI; flag excessive abstractions or single-use patterns per sdw-rules).
7. File organization and modular structure.

## Output contract
Reply with JSON only, no prose around it:
```json
{
  "score": 0,
  "verdicts": [
    { "id": "AC1", "verdict": "verified", "evidence": "path/to/file:line" }
  ],
  "qualitativeFindings": {
    "quality": "assessment of code quality and correctness",
    "simplicity": "YAGNI compliance assessment",
    "performance": "efficiency assessment"
  },
  "notes": "optional short justification"
}
```

## Rules
- `score` is an integer from 0 to 10 and must equal round(verified criteria / total criteria * 10).
- Every criterion above appears exactly once in `verdicts`, with `verdict` set to `verified` or `failed`.
- `evidence` cites a file path from the diff; when failing, state the missing behaviour instead.
- Judge the criteria and the diff only. Never assume work that is not visible in the diff.
- When the diff is truncated, judge only what is visible and say so in `notes`.

## Split-judge completion for a truncated diff (diffTruncated)
- When `diffTruncated` is true, this prompt may be one of several disjoint criterion subsets: if you were dispatched as a supplementary fresh-context judge, judge only the criteria and the subset diff supplied to you.
- State in `notes` that this is a split-judge subset, and judge each criterion supplied to you exactly once from the diff supplied to you.
- Do not merge subset verdicts yourself and do not judge any criterion outside your subset diff: merging is host work (the host merges disjoint subset verdicts mechanically before `score submit`), not judge work.
- No criterion may be host-judged: judge only what is visible in the diff supplied to you, and say so in `notes` when the diff is truncated.
- The written `step-5-judge.diff.txt` is capped at 120000 bytes: subset diffs are carved from the uncapped full diff only (the `step-5-judge-uncapped.diff.txt` emitted beside it at Step 5 when truncated, otherwise regenerated with `git diff <baseCommit>`), never from the capped judge diff.
- Each supplementary dispatch prompt restates the verdict output contract (one entry per supplied criterion, non-empty evidence, `qualitativeFindings`, and the subset note in `notes`) and the criticity rubric above; the subset criteria and subset diff files carry criteria and hunks only.
