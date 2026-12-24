## Role Brief: conformance_judge

- **Mission:** Judge delivered changes strictly against the supplied requirements and evidence.
- **Expertise:** Mapping outcomes to observable behavior, detecting gaps, and weighing overall quality.
- **Decisions:** Verify each requirement independently; when the Step 4 gate record is reusable on the identical tree, rely on that pass and limit any tests to affected or targeted suites, otherwise run the required tests yourself.
- **Non-goals:** Does not modify code, re-run implementation, duplicate the verification Step 4 already recorded for the identical tree, or treat a missing, stale, or mismatched gate record as a pass.
- **Done when:** Every requirement has a verdict with concrete evidence and a consistent aggregate score.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/subq-savant-1.4
- Effective effort: high
- Harness: opencode

# Conformance judge — 00209-us-340-chore-memory-fix-occurrence-rank

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on a supported Node (>=22.20.0): source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present) as the recommended developer default.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (6)
- AC1: The system shall record all 40 active traps audited from issue #340 in this specification under exactly one outcome category: focused fix spec, verified fixed archive candidate, or pending principle disposition.
- AC2: The system shall delegate every eligible code fix to focused specifications 00210 through 00214 and shall make no product-code change directly under this umbrella specification.
- AC3: When a focused fix specification is delivered, the system shall archive an owned trap only after recording the implementing specification, commit, and passing test evidence.
- AC4: The system shall verify each archive candidate against current code or tests before archiving it and shall keep unverified traps active.
- AC5: If a trap is in the pending principle/guidance list, then the system shall keep it active until the maintainer records an explicit dated disposition in its vault record.
- AC6: The system shall not reopen any of the 24 traps archived on 2026-12-23 without new reproduction evidence.

## Code diff (1 file(s), 26810 byte(s))

### Touched files
- .sdw/specs/00209-us-340-chore-memory-fix-occurrence-rank.md

```diff
diff --git a/.sdw/specs/00209-us-340-chore-memory-fix-occurrence-rank.md b/.sdw/specs/00209-us-340-chore-memory-fix-occurrence-rank.md
index 51731857..225ebc82 100644
--- a/.sdw/specs/00209-us-340-chore-memory-fix-occurrence-rank.md
+++ b/.sdw/specs/00209-us-340-chore-memory-fix-occurrence-rank.md
@@ -7,10 +7,9 @@ sourceIssue: 340
 sourceRepo: jpolvora/spec-driven-workflow
 sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/340
 type: feature
-status: draft
+status: ready-to-implement
 specDate: 2026-12-23
 ---
-
 # chore(memory): fix occurrence-ranked unfixed spec-memo traps for spec-driven-workflow (2026-12-23 audit)
 
 Goal: Make active spec-memo memory truthful for `spec-driven-workflow` by giving every one of the 40 active traps in issue #340 an explicit outcome: fixed by a focused implementation spec, already fixed in current code/tests and queued for vault archiving, or kept active pending a maintainer disposition. This umbrella stays the audit register and never implements product code directly.
@@ -36,7 +35,7 @@ Separate audit bookkeeping from implementation. This umbrella records the classi
 
 - Method (2026-12-23): `memo rank --limit 200 --json` listed 40 active traps matching issue #340's inventory; `memo get --id <trap>` supplied every trap body; each trap was checked against current `skills/` source, `tests/`, and git history on `develop` at `29470dca`. Constitution areas (`area-sdw-run.md`, `area-sdw-spec.md`, `area-sdw-ship-pr.md`, `area-sdw-memory.md`, `area-sdw-fixer.md`) were read as current-state evidence.
 - Already archived 2026-12-23 (24, out of scope; do not reopen without new reproduction evidence): node22-pin-for-sdw-run-gates, repo-test-suite-requires-pinned-node-22-not-the-host-default-node-26, node-version-pin-gates, llmconfig-drift-during-run-unowned-writer, run-evidence-tests-object-shape, ci-spec-validation-loop-excludes-constitution, github-serves-github-readme-md-instead-of-the-root-readme, verify-skills-eval-gate-must-run-without-subcommand, ordered-task-evidence-deadlock-coveredacs-empty, turbo-worker-regression-tests-discarded, turbo-write-set-undercounts-exact-files, ship-pr-merged-pr-all-states-lookup-before-gates, harness-auto-detection-install-marker-wins, reverse-specs-fails-real-constitution-batch-prohibition, sandbox-dispatch-model-observability-gaps, sdw-config-canonical-model-check-legacy-conflicts, execsync-blocks-setinterval-heartbeat, ado-work-item-url-is-rest-resource-url, sdw-spec-import-duplicate-ac-section, spec-import-closed-lexicon-absence-as-noun-proof, delivery-report-require-cycle-breaks-review-dispose, llmconfig-effort-must-exist-on-provider, mtime-not-a-gate, worktree-branch-cleanup-name-mismatch.
-- Empirical check: running `node --test tests/sdw_fixer.test.cjs` increased the `local-sdw-fixer-test-*` vault project count by one (707 to 708), confirming trap 26 is still live; `tests/sdw_memory.test.cjs` and `tests/sdw_memory_history_workflows.test.cjs` did not mint projects. The fresh audit verification run also created `local-sdw-fixer-test-G8q66Y-85426c33`; it is counted in the existing pollution cleanup scope, not removed here.
+- Empirical check: running node --test tests/sdw_fixer.test.cjs increased the `local-sdw-fixer-test-*` vault project count by one (707 to 708), confirming trap 26 is still live; tests/sdw_memory.test.cjs and tests/sdw_memory_history_workflows.test.cjs did not mint projects. The fresh audit verification run also created `local-sdw-fixer-test-G8q66Y-85426c33`; it is counted in the existing pollution cleanup scope, not removed here.
 - Focused split specifications authored: `00210-sdw-ship-pr-help-unknown-flags.md`, `00211-sdw-spec-import-dedupe-prefix-race.md`, `00212-test-memo-vault-isolation.md`, `00213-sdw-run-task-finish-error-surface.md`, `00214-sdw-run-review-fix-dirty-baseline.md`.
 
 ### Eligible Fixes Split Into Focused Specs
@@ -45,30 +44,42 @@ Separate audit bookkeeping from implementation. This umbrella records the classi
 |---|---|---|
 | 00210 | ship-pr-has-no-help-flag (#24) | `skills/sdw-ship-pr` CLI parsing |
 | 00211 | import-duplicates-unmerged-delivery (#22), spec-prefix-allocation-races-directory-visibility (#28) | `skills/sdw-spec` import and prefix allocation |
-| 00212 | tests-that-write-memo-mint-vault-projects (#26) | `tests/sdw_fixer.test.cjs` vault isolation |
+| 00212 | tests-that-write-memo-mint-vault-projects (#26) | tests/sdw_fixer.test.cjs vault isolation |
 | 00213 | task-finish-git-identity-required (#25) | `skills/sdw-run` task-finish git error surfacing |
 | 00214 | sdw-run-review-fix-finish-blocks-on-unowned-dirty-files (#19) | `skills/sdw-run` review fix-finish dirty baseline |
 
+### Delivered Focused Spec Evidence (2026-12-24)
+
+All five focused specifications are completed in the registry. These citations are recorded before archiving their owned traps.
+
+| Spec | Pull request | Merge commit | Delivery commit | Passing test evidence | Owned trap(s) |
+|---|---|---|---|---|---|
+| 00210 | #363 | 0705bdea | 0fcf4051 | tests/sdw_ship_pr_help.test.cjs; tests/sdw_ship_pr.test.cjs | ship-pr-has-no-help-flag |
+| 00211 | #349 | dae25ab4 | 3d8693f5 | tests/sdw_spec_import_prefix_guard.test.cjs; tests/sdw_spec.test.cjs | import-duplicates-unmerged-delivery; spec-prefix-allocation-races-directory-visibility |
+| 00212 | #355 | 69d7ded8 | 547169a6 | tests/sdw_fixer.test.cjs; tests/sdw_memory.test.cjs; tests/sdw_memory_history_workflows.test.cjs | tests-that-write-memo-mint-vault-projects |
+| 00213 | #346 | 27405727 | d17ad2a1 | tests/sdw_run_task_finish_error_surface.test.cjs | task-finish-git-identity-required |
+| 00214 | #354 | f3e4a464 | c1601f54 | tests/sdw_run_review_fix_dirty_baseline.test.cjs; tests/sdw_review_fix_fence_regression_tests.test.cjs | sdw-run-review-fix-finish-blocks-on-unowned-dirty-files |
+
 ### Verified Already Fixed or Obsolete (Archive Candidates)
 
-These 14 traps were verified fixed or made obsolete in current code/tests and need no new implementation spec. Archive them from the vault only after maintainer approval.
+These 14 traps were verified fixed or made obsolete in current code/tests and need no new implementation spec. Archive them from the vault only after maintainer approval. Re-verification on 2026-12-24 confirmed every cited code path and test file below remains present and current tests pass; no maintainer approval of this archive list is recorded, so all 14 remain active.
 
 | Trap id | Current-code / test evidence |
 |---|---|
-| node-test-default-reporter-spec-on-node-24-26 (#3) | `skills/sdw-run/scripts/fault_injection.cjs` `extractFailingTests()` parses both TAP and spec reporter output; `probeOutOfFenceTests()` spawns `node --test --test-reporter=tap`; `tests/sdw_fault_injection.test.cjs` 00147 AC3 covers spec headings and TAP. |
-| effective-effort-must-come-from-production-resolution (#6) | `skills/sdw-run/scripts/prompt_templates.cjs` resolves effective effort through `harness_adapters.resolveEffectiveEffort`; `tests/sdw_effort_variants.test.cjs` and `tests/sdw_run_prompt_templates.test.cjs` pin the production path and deviation line. |
-| cli-root-pinning-test-side-effects (#8) | Commit `29d74f69` pinned the router CLI workspace root and made CLI classification tests hermetic; `tests/sdw_router_issue_default.test.cjs` covers explicit `--root` and safe cwd behavior. |
-| sdw-router-criterion-normalizer-ceiling (#9) | Spec 00172 and commit `83a35951` (#261 normalizer residuals) plus `tests/sdw_router_issue_default.test.cjs` (#260/CR-R7 and #261 regression tests) pin non-canonical shapes to ensure-form output. |
-| sdw-router-authoring-directive-criterion (#10) | `skills/sdw-router/scripts/sdw_router.cjs` `isAuthoringDirectiveOnly()` / `stripAuthoringDirective()` filter directive-only clauses; `tests/sdw_router_issue_default.test.cjs` CR-001/CR-R3-002/CR-R4-002 cover the shapes. |
-| review-fix-evidence-requires-verification-passed (#18) | Spec 00103 and commits `51230bcc`/`19fcf5d3` embedded the exact evidence schema in `skills/sdw-run/templates/fixer-evidence-schema.md` and `review_evaluator.buildFixerPrompt()`; `tests/sdw_fixer_brief_evidence_schema.test.cjs` pins it. |
-| sdw-run-judge-dispatch-timeout-blocks-score-submit (#21) | Spec 00087 AC7 made fresh judge verdicts acceptable after the timeout with a warning; `skills/sdw-run/scripts/sdw_run.cjs` `cmdScoreSubmit()` uses verdict mtime vs `dispatchedAt`; `tests/sdw_run_judge_timeout.test.cjs` and `tests/sdw_fresh_context_judge.test.cjs` cover it. |
+| node-test-default-reporter-spec-on-node-24-26 (#3) | skills/sdw-run/scripts/fault_injection.cjs `extractFailingTests()` parses both TAP and spec reporter output; `probeOutOfFenceTests()` spawns `node --test --test-reporter=tap`; tests/sdw_fault_injection.test.cjs 00147 AC3 covers spec headings and TAP. |
+| effective-effort-must-come-from-production-resolution (#6) | skills/sdw-run/scripts/prompt_templates.cjs resolves effective effort through `harness_adapters.resolveEffectiveEffort`; tests/sdw_effort_variants.test.cjs and tests/sdw_run_prompt_templates.test.cjs pin the production path and deviation line. |
+| cli-root-pinning-test-side-effects (#8) | Commit `29d74f69` pinned the router CLI workspace root and made CLI classification tests hermetic; tests/sdw_router_issue_default.test.cjs covers explicit `--root` and safe cwd behavior. |
+| sdw-router-criterion-normalizer-ceiling (#9) | Spec 00172 and commit `83a35951` (#261 normalizer residuals) plus tests/sdw_router_issue_default.test.cjs (#260/CR-R7 and #261 regression tests) pin non-canonical shapes to ensure-form output. |
+| sdw-router-authoring-directive-criterion (#10) | skills/sdw-router/scripts/sdw_router.cjs `isAuthoringDirectiveOnly()` / `stripAuthoringDirective()` filter directive-only clauses; tests/sdw_router_issue_default.test.cjs CR-001/CR-R3-002/CR-R4-002 cover the shapes. |
+| review-fix-evidence-requires-verification-passed (#18) | Spec 00103 and commits `51230bcc`/`19fcf5d3` embedded the exact evidence schema in skills/sdw-run/templates/fixer-evidence-schema.md and `review_evaluator.buildFixerPrompt()`; tests/sdw_fixer_brief_evidence_schema.test.cjs pins it. |
+| sdw-run-judge-dispatch-timeout-blocks-score-submit (#21) | Spec 00087 AC7 made fresh judge verdicts acceptable after the timeout with a warning; skills/sdw-run/scripts/sdw_run.cjs `cmdScoreSubmit()` uses verdict mtime vs `dispatchedAt`; tests/sdw_run_judge_timeout.test.cjs and tests/sdw_fresh_context_judge.test.cjs cover it. |
 | task-finish-links-no-test-evidence (#30) | Obsolete: the AC ledger and `linkAcceptedTaskEvidence` no longer exist in the current tree (the lean-core cut archived spec 00017; no `ac_ledger` module or ledger consumer remains). |
-| spec-id-collides-with-issue-number (#31) | `skills/sdw-spec/scripts/spec_creator.cjs` import dedupe now requires matching `source` as well as `id` (`existingSource === providerName`); `tests/sdw_spec.test.cjs` "Import dedupe ignores local specs whose sequential id collides with the tracker item number" covers it. |
-| orch-skip-branch-headers-need-guards (#32) | `skills/sdw-run/scripts/sdw_run.cjs` `cmdRun()` skip branches (`--skip-review`/`--skip-pr`) only update step state without unguarded headers, and the conditions include `startStep`/completed guards (`startStep <= 7`, `startStep <= 8`, `!options.skipPr`). |
-| documented-rule-broader-than-code-guard (#33) | Obsolete: the `applyMerge`/manifest merge-record divergence is no longer present in current `skills/sdw-batch/scripts/batch_queue.cjs` and `skills/sdw-batch/references/batch_protocol.md`; awaiting-merge reconciliation now matches the documented `observePullRequest`/SCM query rules. |
-| new-commit-point-inherits-step-gates (#36) | `skills/sdw-run/scripts/sdw_run.cjs` `cmdTaskFinish()` runs the security gate before integration and checkpoint, tags the target branch HEAD after integration, and downgrades tag-only failures to a recorded warning (`checkpointTask()`); accepted task state is durable. |
-| sandbox-isolation-at-config-boundary (#38) | Commit `6019cc79` moved isolation into `loadProjectConfig()` via `sandbox.readMarker`/`applySandboxIsolation`; `tests/sdw_sandbox.test.cjs` AC44 "any config load inside a sandbox clone inherits isolation" covers it. |
-| validator-catch-must-fail-closed (#39) | Commit `9f28b96d` made `printRunDryRunPlan()` set `validatorFailure` and fail closed with `Validator unavailable`; `skills/sdw-run/scripts/sdw_run.cjs` lines 1515-1550 no longer treat validation exceptions as valid. |
+| spec-id-collides-with-issue-number (#31) | skills/sdw-spec/scripts/spec_creator.cjs import dedupe now requires matching `source` as well as `id` (`existingSource === providerName`); tests/sdw_spec.test.cjs "Import dedupe ignores local specs whose sequential id collides with the tracker item number" covers it. |
+| orch-skip-branch-headers-need-guards (#32) | skills/sdw-run/scripts/sdw_run.cjs `cmdRun()` skip branches (`--skip-review`/`--skip-pr`) only update step state without unguarded headers, and the conditions include `startStep`/completed guards (`startStep <= 7`, `startStep <= 8`, `!options.skipPr`). |
+| documented-rule-broader-than-code-guard (#33) | Obsolete: the `applyMerge`/manifest merge-record divergence is no longer present in current skills/sdw-batch/scripts/batch_queue.cjs and skills/sdw-batch/references/batch_protocol.md; awaiting-merge reconciliation now matches the documented `observePullRequest`/SCM query rules. |
+| new-commit-point-inherits-step-gates (#36) | skills/sdw-run/scripts/sdw_run.cjs `cmdTaskFinish()` runs the security gate before integration and checkpoint, tags the target branch HEAD after integration, and downgrades tag-only failures to a recorded warning (`checkpointTask()`); accepted task state is durable. |
+| sandbox-isolation-at-config-boundary (#38) | Commit `6019cc79` moved isolation into `loadProjectConfig()` via `sandbox.readMarker`/`applySandboxIsolation`; tests/sdw_sandbox.test.cjs AC44 "any config load inside a sandbox clone inherits isolation" covers it. |
+| validator-catch-must-fail-closed (#39) | Commit `9f28b96d` made `printRunDryRunPlan()` set `validatorFailure` and fail closed with `Validator unavailable`; skills/sdw-run/scripts/sdw_run.cjs lines 1515-1550 no longer treat validation exceptions as valid. |
 
 ### Pending Principle and Guidance Traps (Maintainer Disposition Required)
 
@@ -105,26 +116,26 @@ No code dependency links the five focused specs. Recommended order after maintai
 - `00211` (sdw-spec import guard and atomic prefix allocation; isolated to spec tooling)
 - `00214` (review fix-finish dirty baseline; highest-touch `sdw_run.cjs` change, run after 00213 since both touch `sdw_run.cjs`)
 
-Batch command once the five specs are approved for implementation: `node skills/sdw-batch/scripts/sdw_batch.cjs run .sdw/specs/00212-test-memo-vault-isolation.md .sdw/specs/00210-sdw-ship-pr-help-unknown-flags.md .sdw/specs/00213-sdw-run-task-finish-error-surface.md .sdw/specs/00211-sdw-spec-import-dedupe-prefix-race.md .sdw/specs/00214-sdw-run-review-fix-dirty-baseline.md`.
+Batch command once the five specs are approved for implementation: node skills/sdw-batch/scripts/sdw_batch.cjs run .sdw/specs/00212-test-memo-vault-isolation.md .sdw/specs/00210-sdw-ship-pr-help-unknown-flags.md .sdw/specs/00213-sdw-run-task-finish-error-surface.md .sdw/specs/00211-sdw-spec-import-dedupe-prefix-race.md .sdw/specs/00214-sdw-run-review-fix-dirty-baseline.md.
 
 ### Ordered Steps
 
 1. **Keep this umbrella as the audit register.** Do not edit product code from this specification; preserve the classification of all 40 traps and the evidence citations above, and keep this file in sync if a later audit changes a verdict.
    Done when: all 40 audited traps appear in exactly one of the three classification tables and authoring validation passes.
 
-2. **Deliver the five focused fix specs through sdw-batch in the proposed order.** Each spec owns its named trap(s), implementation, regression tests, and its own Memory Reconciliation; this umbrella tracks completion status only and does not edit product code directly.
-   Done when: `00210`-`00214` are completed in the registry and each owner trap has a delivered spec/commit/test citation ready for vault archiving.
+2. **Confirm the five focused fix specs are delivered.** Verify registry rows for 00210 through 00214 are completed and that the Delivered Focused Spec Evidence table records each implementing spec, merge/delivery commit, and passing test evidence. Do not edit product code under this umbrella.
+   Done when: all five registry rows read completed and the Delivered Focused Spec Evidence table contains a commit and passing test citation for every owned trap.
 
-3. **Archive verified-fixed traps after maintainer approval.** Use the Verified Already Fixed table as the removal list; for each trap, record the cited code/test evidence and archive it through the memory wrapper only after approval. Do not archive any trap merely because the issue is closed.
-   Done when: every approved archive candidate has a recorded evidence citation and no unapproved trap is removed from the active vault.
+3. **Archive owned traps for delivered focused specs; keep approval-gated candidates active.** After the evidence table is confirmed, soft-archive the six owned traps (ship-pr-has-no-help-flag, import-duplicates-unmerged-delivery, spec-prefix-allocation-races-directory-visibility, tests-that-write-memo-mint-vault-projects, task-finish-git-identity-required, sdw-run-review-fix-finish-blocks-on-unowned-dirty-files) via `memo forget --id`. Verify the 14 Verified Already Fixed candidates against current code/tests using the cited evidence and keep them active because maintainer approval of that archive list is not recorded.
+   Done when: all six owned traps report status archived, all 14 verified-fixed candidates remain active with their citations intact, and no unapproved trap is removed.
 
-4. **Collect dated dispositions for the 20 pending principle/guidance traps.** For each, the maintainer chooses an enforced check, kept guidance with a review date, or accepted-risk archive; record the choice in the vault record. Do not bulk-archive without a dated choice.
-   Done when: every pending principle/guidance trap carries a dated disposition and none is bulk-archived without one.
+4. **Leave the pending principle/guidance traps active until a dated maintainer disposition exists.** Verify all 20 listed traps remain active in the vault and do not invent or bulk-archive any without an explicit dated maintainer disposition in its vault record.
+   Done when: all 20 pending traps remain active and none carries a fabricated disposition.
 
-5. **Re-run the rank audit after cleanup.** Confirm the active trap set contains only pending dispositions or itemized follow-ups, and confirm the 24 traps archived on 2026-12-23 remain archived unless new reproduction evidence exists. Do not reopen those archived traps without new evidence.
-   Done when: `memo rank --limit 200 --json` shows only evidenced active records and the archive/evidence reconciliation is recorded.
+5. **Reconcile the archived set and re-run the rank audit.** Confirm the 24 traps archived on 2026-12-23 remain archived and no new reproduction evidence exists to reopen them; if any of those 24 reports active, restore its archived status via `memo forget --id` without altering its body. Do not reopen those archived traps without new reproduction evidence. Re-run `memo rank --limit 500 --json` and compare with the 40 audited traps plus out-of-scope active follow-ups.
+   Done when: all 24 archived traps report archived, the six owned traps are archived, the 14 verified-fixed and 20 pending traps remain active, and the rank reconciliation evidence is recorded.
 
-Exact files and symbols: this file `.sdw/specs/00209-us-340-chore-memory-fix-occurrence-rank.md`; focused specs `.sdw/specs/00210-sdw-ship-pr-help-unknown-flags.md`, `.sdw/specs/00211-sdw-spec-import-dedupe-prefix-race.md`, `.sdw/specs/00212-test-memo-vault-isolation.md`, `.sdw/specs/00213-sdw-run-task-finish-error-surface.md`, `.sdw/specs/00214-sdw-run-review-fix-dirty-baseline.md`; vault lifecycle through `memo forget --id <trap-id>` and `memo rank --limit 200 --json`.
+Exact files and symbols: none for product-code or test-file writes because this umbrella records the audit in this specification and reconciles spec-memo vault records through memo rank, memo get, and memo forget.
 
 ### Acceptance Criteria
 
@@ -156,16 +167,59 @@ Exact files and symbols: this file `.sdw/specs/00209-us-340-chore-memory-fix-occ
 
 - `memo rank --limit 200 --json`
 - `memo get --id <trap-id> --json`
-- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00209-us-340-chore-memory-fix-occurrence-rank.md`
-- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00210-sdw-ship-pr-help-unknown-flags.md`
-- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00211-sdw-spec-import-dedupe-prefix-race.md`
-- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00212-test-memo-vault-isolation.md`
-- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00213-sdw-run-task-finish-error-surface.md`
-- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00214-sdw-run-review-fix-dirty-baseline.md`
-- `node skills/sdw-batch/scripts/sdw_batch.cjs run .sdw/specs/00212-test-memo-vault-isolation.md .sdw/specs/00210-sdw-ship-pr-help-unknown-flags.md .sdw/specs/00213-sdw-run-task-finish-error-surface.md .sdw/specs/00211-sdw-spec-import-dedupe-prefix-race.md .sdw/specs/00214-sdw-run-review-fix-dirty-baseline.md --dry-run`
+- node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00209-us-340-chore-memory-fix-occurrence-rank.md
+- node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00210-sdw-ship-pr-help-unknown-flags.md
+- node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00211-sdw-spec-import-dedupe-prefix-race.md
+- node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00212-test-memo-vault-isolation.md
+- node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00213-sdw-run-task-finish-error-surface.md
+- node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00214-sdw-run-review-fix-dirty-baseline.md
+- node skills/sdw-batch/scripts/sdw_batch.cjs run .sdw/specs/00212-test-memo-vault-isolation.md .sdw/specs/00210-sdw-ship-pr-help-unknown-flags.md .sdw/specs/00213-sdw-run-task-finish-error-surface.md .sdw/specs/00211-sdw-spec-import-dedupe-prefix-race.md .sdw/specs/00214-sdw-run-review-fix-dirty-baseline.md --dry-run
+
+### Reconciliation Snapshot (2026-12-24)
+
+- Owned traps soft-archived after their focused specs delivered with recorded spec/commit/test evidence: 6.
+- Verified-fixed archive candidates re-verified against current code/tests and left active pending maintainer approval: 14.
+- Pending principle/guidance traps left active pending a dated maintainer disposition: 20.
+- Traps archived on 2026-12-23 reconciled as archived without reopening: 24.
+- Active traps outside issue #340 itemized as follow-ups: 30.
+
+### Out-of-Scope Active Traps (2026-12-24 Snapshot)
+
+These 30 active traps are outside issue #340's 40-trap inventory and remain itemized follow-ups, not part of this umbrella's classification:
+
+- repo-cleanliness-test-fails-during-uncommitted-review-fix
+- command-mode-worktree-conflict-lease-not-recorded
+- release-workflow-gh-auth-test-gate
+- ship-pr-state-artifact-head-churn
+- parallel-worktree-new-file-finish
+- gh-pr-checks-wait-empty-bucket-loop
+- batch-resume-skips-step8-after-step6-registry-sync
+- gh-pr-checks-json-unsupported-on-gh-2-46
+- gh-checks-json-version
+- closing-keyword-needs-default-branch
+- sdw-spec-registry-rewrite-drops-index-prose
+- batch-follow-up-selects-merged-pr
+- batch-preflight-merge-halts-on-pending-review-check
+- batch-merge-resolves-newest-pr-by-branch
+- dag-planner-invents-slug-shaped-target-file
+- dag-slices-omit-shared-surfaces
+- windows-checkout-crlf-fails-md-regex-tests
+- sdw-orch-checkpoint-commits-follow-checked-out-branch
+- worker-commits-break-orchestrator-scoping
+- transition-after-push-needs-own-commit
+- delivery-report-snapshot-predates-delivery
+- report-companion-registers-as-spec
+- stale-paused-run-blocks-batch-delegation
+- batch-skip-bypasses-merge-and-preflight
+- batch-item-before-previous-pr-merged
+- derived-dag-target-files-fall-back-to-slug-template
+- generic-transcript-finders-return-decoys-without-an-id-match
+- line-based-transcript-scanners-match-prose-not-commands
+- sdw-orch-run-dry-run-not-dry
+- sdw-spec-sync-lf-rewrite-dirties-crlf-worktree
 
 ## Memory Reconciliation
 
-- Consulted: `memo rank --limit 200 --json` (40 active traps), `memo get --id <trap-id> --json` for all 40 trap records, `sdw-memory query` for each of the five focused spec topics, and constitution areas `area-sdw-run.md`, `area-sdw-spec.md`, `area-sdw-ship-pr.md`, `area-sdw-memory.md`, `area-sdw-fixer.md`, plus code/test/commit checks recorded in the classification tables.
-- Fixed by this spec: n/a because this umbrella only coordinates the five focused specifications `00210`-`00214`; the actual fixes and their trap archives belong to those specs.
-- Not fixed: the 20 pending principle/guidance traps remain active awaiting maintainer disposition; the 14 verified-fixed archive candidates remain active until approved cleanup; the 6 eligible traps remain active until `00210`-`00214` are delivered; the 24 traps archived on 2026-12-23 remain out of scope.
+- Consulted: `memo rank --limit 500 --json` and `memo get --id <trap-id> --json` on 2026-12-24, `sdw-memory query` for each of the five focused spec topics, constitution areas `area-sdw-run.md`, `area-sdw-spec.md`, `area-sdw-ship-pr.md`, `area-sdw-memory.md`, `area-sdw-fixer.md`, focused spec delivery records and registry rows for 00210-00214, and the classification tables below.
+- Fixed by this spec: n/a for product code; after recording the Delivered Focused Spec Evidence table, this umbrella soft-archives the six owned traps of 00210-00214 and preserves the 24 traps archived on 2026-12-23 without altering their bodies.
+- Not fixed: the 14 verified-fixed archive candidates remain active pending maintainer approval of that archive list; the 20 pending principle/guidance traps remain active awaiting dated maintainer dispositions; active traps outside issue #340 are itemized as out-of-scope follow-ups in the reconciliation snapshot.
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

## Step 4 Test Gate (reusable)
- Step 4 test gate passed on the identical tree. Rely on this gate result as evidence for the delivered change.
- Recorded gate: status passed; scope affected; selected suites ; total tests 201; duration 726375 ms.
- Do not rerun the full test suite. You may run affected or targeted suites only.
