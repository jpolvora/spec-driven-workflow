# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00209-us-340-chore-memory-fix-occurrence-rank
- **Run ID:** run-1798146133477-00209-us-340-chore-memory-fix-
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-24T21:02:47.285Z

## Harness Reload

- **Previous Slug:** 00226-us-368-feat-sdw-run-honor-useworktrees
- **Changed Files:**
  - `skills/sdw-config/references/config_spec.md`
  - `skills/sdw-run/SKILL.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-run/scripts/implementation_runner.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/scripts/state_manager.cjs`
- **At Head:** 6072e0b4f7ea0a166dc7ee89ed0b618beb343fb2

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Goal: Make active spec-memo memory truthful for `spec-driven-workflow` by giving every one of the 40 active traps in issue #340 an explicit outcome: fixed by a focused implementation spec, already fixed in current code/tests and queued for vault archiving, or kept active pending a maintainer disposition. This umbrella stays the audit register and never implements product code directly.
- **Test Plan:** If any of the 40 traps lacks one of the three classification outcomes in this spec, then AC1 verification fails.
- **Target Files:**

## Refined Spec Snapshot

```markdown
---
id: "340"
slug: 00209-us-340-chore-memory-fix-occurrence-rank
title: "chore(memory): fix occurrence-ranked unfixed spec-memo traps for spec-driven-workflow (2026-12-23 audit)"
source: github
sourceIssue: 340
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/340
type: feature
status: ready-to-implement
specDate: 2026-12-23
---
# chore(memory): fix occurrence-ranked unfixed spec-memo traps for spec-driven-workflow (2026-12-23 audit)

Goal: Make active spec-memo memory truthful for `spec-driven-workflow` by giving every one of the 40 active traps in issue #340 an explicit outcome: fixed by a focused implementation spec, already fixed in current code/tests and queued for vault archiving, or kept active pending a maintainer disposition. This umbrella stays the audit register and never implements product code directly.

Why: `memo rank --limit 200 --json` returned 40 active traps for project `spec-driven-workflow`, matching the issue inventory. The issue asked whether each is still eligible for a code fix. Re-validating all 40 against current source, tests, and commit history on 2026-12-23 found 6 code-fixable defects, 14 traps already fixed or made obsolete by later code, and 20 principle/guidance traps that are not code defects and need a recorded maintainer disposition. Archiving on assertion alone is forbidden.

User-visible change: six eligible defects are split into five small, independently deliverable specifications (`00210`-`00214`); fourteen verified-fixed traps are listed with concrete code/test evidence so they can be removed from the vault without guessing; twenty principle traps stay visible with an explicit note that they require a maintainer decision before any archive.

Scope: this audit record, the split specifications `00210`-`00214`, and the vault records named in the tables below. Out of scope: product code edits under this umbrella, cleaning the 707+ existing `local-sdw-fixer-test-*` vault projects, rewriting historical specification files, and reopening the 24 traps archived on 2026-12-23.

Human-owned decisions:
- Split implementation into five focused specs by subsystem instead of one 40-item delivery; keep this issue as the umbrella tracker.
- Remove verified-fixed traps from spec-memo only after the maintainer approves the archive list; keep every supporting code/test citation here.
- Principle/guidance traps (group P) require an explicit disposition (convert to check, keep with review date, or accept-risk archive) and must not be bulk-archived.

## Implementation Plan

### Design Intent

Separate audit bookkeeping from implementation. This umbrella records the classification and evidence; `00210`-`00214` own the code changes and their regression tests; a later vault cleanup archives only traps backed by delivered fixes, verified current-code fixes, or dated maintainer dispositions. The classification tables are the source for the later `memo forget` cleanup so no active trap is removed on assertion alone.

### Prior Work Sweep

- Method (2026-12-23): `memo rank --limit 200 --json` listed 40 active traps matching issue #340's inventory; `memo get --id <trap>` supplied every trap body; each trap was checked against current `skills/` source, `tests/`, and git history on `develop` at `29470dca`. Constitution areas (`area-sdw-run.md`, `area-sdw-spec.md`, `area-sdw-ship-pr.md`, `area-sdw-memory.md`, `area-sdw-fixer.md`) were read as current-state evidence.
- Already archived 2026-12-23 (24, out of scope; do not reopen without new reproduction evidence): node22-pin-for-sdw-run-gates, repo-test-suite-requires-pinned-node-22-not-the-host-default-node-26, node-version-pin-gates, llmconfig-drift-during-run-unowned-writer, run-evidence-tests-object-shape, ci-spec-validation-loop-excludes-constitution, github-serves-github-readme-md-instead-of-the-root-readme, verify-skills-eval-gate-must-run-without-subcommand, ordered-task-evidence-deadlock-coveredacs-empty, turbo-worker-regression-tests-discarded, turbo-write-set-undercounts-exact-files, ship-pr-merged-pr-all-states-lookup-before-gates, harness-auto-detection-install-marker-wins, reverse-specs-fails-real-constitution-batch-prohibition, sandbox-dispatch-model-observability-gaps, sdw-config-canonical-model-check-legacy-conflicts, execsync-blocks-setinterval-heartbeat, ado-work-item-url-is-rest-resource-url, sdw-spec-import-duplicate-ac-section, spec-import-closed-lexicon-absence-as-noun-proof, delivery-report-require-cycle-breaks-review-dispose, llmconfig-effort-must-exist-on-provider, mtime-not-a-gate, worktree-branch-cleanup-name-mismatch.
- Empirical check: running node --test tests/sdw_fixer.test.cjs increased the `local-sdw-fixer-test-*` vault project count by one (707 to 708), confirming trap 26 is still live; tests/sdw_memory.test.cjs and tests/sdw_memory_history_workflows.test.cjs did not mint projects. The fresh audit verification run also created `local-sdw-fixer-test-G8q66Y-85426c33`; it is counted in the existing pollution cleanup scope, not removed here.
- Focused split specifications authored: `00210-sdw-ship-pr-help-unknown-flags.md`, `00211-sdw-spec-import-dedupe-prefix-race.md`, `00212-test-memo-vault-isolation.md`, `00213-sdw-run-task-finish-error-surface.md`, `00214-sdw-run-review-fix-dirty-baseline.md`.

### Eligible Fixes Split Into Focused Specs

| Spec | Trap(s) | Subsystem |
|---|---|---|
| 00210 | ship-pr-has-no-help-flag (#24) | `skills/sdw-ship-pr` CLI parsing |
| 00211 | import-duplicates-unmerged-delivery (#22), spec-prefix-allocation-races-directory-visibility (#28) | `skills/sdw-spec` import and prefix allocation |
| 00212 | tests-that-write-memo-mint-vault-projects (#26) | tests/sdw_fixer.test.cjs vault isolation |
| 00213 | task-finish-git-identity-required (#25) | `skills/sdw-run` task-finish git error surfacing |
| 00214 | sdw-run-review-fix-finish-blocks-on-unowned-dirty-files (#19) | `skills/sdw-run` review fix-finish dirty baseline |

### Delivered Focused Spec Evidence (2026-12-24)

All five focused specifications are completed in the registry. These citations are recorded before archiving their owned traps.

| Spec | Pull request | Merge commit | Delivery commit | Passing test evidence | Owned trap(s) |
|---|---|---|---|---|---|
| 00210 | #363 | 0705bdea | 0fcf4051 | tests/sdw_ship_pr_help.test.cjs; tests/sdw_ship_pr.test.cjs | ship-pr-has-no-help-flag |
| 00211 | #349 | dae25ab4 | 3d8693f5 | tests/sdw_spec_import_prefix_guard.test.cjs; tests/sdw_spec.test.cjs | import-duplicates-unmerged-delivery; spec-prefix-allocation-races-directory-visibility |
| 00212 | #355 | 69d7ded8 | 547169a6 | tests/sdw_fixer.test.cjs; tests/sdw_memory.test.cjs; tests/sdw_memory_history_workflows.test.cjs | tests-that-write-memo-mint-vault-projects |
| 00213 | #346 | 27405727 | d17ad2a1 | tests/sdw_run_task_finish_error_surface.test.cjs | task-finish-git-identity-required |
| 00214 | #354 | f3e4a464 | c1601f54 | tests/sdw_run_review_fix_dirty_baseline.test.cjs; tests/sdw_review_fix_fence_regression_tests.test.cjs | sdw-run-review-fix-finish-blocks-on-unowned-dirty-files |

### Verified Already Fixed or Obsolete (Archive Candidates)

These 14 traps were verified fixed or made obsolete in current code/tests and need no new implementation spec. Archive them from the vault only after maintainer approval. Re-verification on 2026-12-24 confirmed every cited code path and test file below remains present and current tests pass; no maintainer approval of this archive list is recorded, so all 14 remain active.

| Trap id | Current-code / test evidence |
|---|---|
| node-test-default-reporter-spec-on-node-24-26 (#3) | skills/sdw-run/scripts/fault_injection.cjs `extractFailingTests()` parses both TAP and spec reporter output; `probeOutOfFenceTests()` spawns `node --test --test-reporter=tap`; tests/sdw_fault_injection.test.cjs 00147 AC3 covers spec headings and TAP. |
| effective-effort-must-come-from-production-resolution (#6) | skills/sdw-run/scripts/prompt_templates.cjs resolves effective effort through `harness_adapters.resolveEffectiveEffort`; tests/sdw_effort_variants.test.cjs and tests/sdw_run_prompt_templates.test.cjs pin the production path and deviation line. |
| cli-root-pinning-test-side-effects (#8) | Commit `29d74f69` pinned the router CLI workspace root and made CLI classification tests hermetic; tests/sdw_router_issue_default.test.cjs covers explicit `--root` and safe cwd behavior. |
| sdw-router-criterion-normalizer-ceiling (#9) | Spec 00172 and commit `83a35951` (#261 normalizer residuals) plus tests/sdw_router_issue_default.test.cjs (#260/CR-R7 and #261 regression tests) pin non-canonical shapes to ensure-form output. |
| sdw-router-authoring-directive-criterion (#10) | skills/sdw-router/scripts/sdw_router.cjs `isAuthoringDirectiveOnly()` / `stripAuthoringDirective()` filter directive-only clauses; tests/sdw_router_issue_default.test.cjs CR-001/CR-R3-002/CR-R4-002 cover the shapes. |
| review-fix-evidence-requires-verification-passed (#18) | Spec 00103 and commits `51230bcc`/`19fcf5d3` embedded the exact evidence schema in skills/sdw-run/templates/fixer-evidence-schema.md and `review_evaluator.buildFixerPrompt()`; tests/sdw_fixer_brief_evidence_schema.test.cjs pins it. |
| sdw-run-judge-dispatch-timeout-blocks-score-submit (#21) | Spec 00087 AC7 made fresh judge verdicts acceptable after the timeout with a warning; skills/sdw-run/scripts/sdw_run.cjs `cmdScoreSubmit()` uses verdict mtime vs `dispatchedAt`; tests/sdw_run_judge_timeout.test.cjs and tests/sdw_fresh_context_judge.test.cjs cover it. |
| task-finish-links-no-test-evidence (#30) | Obsolete: the AC ledger and `linkAcceptedTaskEvidence` no longer exist in the current tree (the lean-core cut archived spec 00017; no `ac_ledger` module or ledger consumer remains). |
| spec-id-collides-with-issue-number (#31) | skills/sdw-spec/scripts/spec_creator.cjs import dedupe now requires matching `source` as well as `id` (`existingSource === providerName`); tests/sdw_spec.test.cjs "Import dedupe ignores local specs whose sequential id collides with the tracker item number" covers it. |
| orch-skip-branch-headers-need-guards (#32) | skills/sdw-run/scripts/sdw_run.cjs `cmdRun()` skip branches (`--skip-review`/`--skip-pr`) only update step state without unguarded headers, and the conditions include `startStep`/completed guards (`startStep <= 7`, `startStep <= 8`, `!options.skipPr`). |
| documented-rule-broader-than-code-guard (#33) | Obsolete: the `applyMerge`/manifest merge-record divergence is no longer present in current skills/sdw-batch/scripts/batch_queue.cjs and skills/sdw-batch/references/batch_protocol.md; awaiting-merge reconciliation now matches the documented `observePullRequest`/SCM query rules. |
| new-commit-point-inherits-step-gates (#36) | skills/sdw-run/scripts/sdw_run.cjs `cmdTaskFinish()` runs the security gate before integration and checkpoint, tags the target branch HEAD after integration, and downgrades tag-only failures to a recorded warning (`checkpointTask()`); accepted task state is durable. |
| sandbox-isolation-at-config-boundary (#38) | Commit `6019cc79` moved isolation into `loadProjectConfig()` via `sandbox.readMarker`/`applySandboxIsolation`; tests/sdw_sandbox.test.cjs AC44 "any config load inside a sandbox clone inherits isolation" covers it. |
| validator-catch-must-fail-closed (#39) | Commit `9f28b96d` made `printRunDryRunPlan()` set `validatorFailure` and fail closed with `Validator unavailable`; skills/sdw-run/scripts/sdw_run.cjs lines 1515-1550 no longer treat validation exceptions as valid. |

### Pending Principle and Guidance Traps (Maintainer Disposition Required)

These 20 traps are principles, workflow guidance, or external-environment rules rather than concrete current code defects; none is eligible for a code-fix spec until a maintainer chooses an enforcement check, a kept-guidance review date, or an accepted-risk archive. They remain active meanwhile.

- review-safe-text (#1)
- state-tracking-chore-is-history-commit-not-sdw-run (#2)
- role-brief-edit-breaks-supplementary-judge-golden-pin (#4)
- full-run-tests-need-canonical-spec-fixture (#5)
- provider-argv-pin-expectation-sweep (#7)
- specs-rewritten-without-per-spec-memory-constitution-consult (#11)
- superseded-harness-detection-assertions-deadlock-impl (#12)
- span-anchor-overdelete-golden-diff (#13)
- opencode-default-context7-console-not-manual-duplicate (#14)
- widened-fake-selector-masks-out-of-scope-read-rewrite (#15)
- github-repo-home-renders-the-default-branch-master-readme-only (#16)
- never-run-sdw-config-init-force-against-repo-root (#17)
- eval-gate-assertion-substitution (#20)
- cross-skill-context-helper-export-and-safe-catch (#23)
- skill-rename-keep-historical-spec-filenames (#27)
- narrowing-ac-to-keep-fixtures-green-blocks-review (#29)
- spec-only-change-skips-full-suite (#34)
- in-repo-secret-fixtures-assembled-at-runtime (#35)
- never-implement-from-spec-request (#37)
- powershell-select-first-kills-native-command (#40)

### Proposed sdw-batch Run Order

No code dependency links the five focused specs. Recommended order after maintainer approval:

- `00212` (tests-only vault isolation; removes ongoing vault pollution immediately and touches no product code)
- `00210` (isolated `sdw-ship-pr` CLI argument safety; hardens the delivery CLI before the remaining work ships)
- `00213` (task-finish commit stderr surfacing; improves diagnostics for every later run)
- `00211` (sdw-spec import guard and atomic prefix allocation; isolated to spec tooling)
- `00214` (review fix-finish dirty baseline; highest-touch `sdw_run.cjs` change, run after 00213 since both touch `sdw_run.cjs`)

Batch command once the five specs are approved for implementation: node skills/sdw-batch/scripts/sdw_batch.cjs run .sdw/specs/00212-test-memo-vault-isolation.md .sdw/specs/00210-sdw-ship-pr-help-unknown-flags.md .sdw/specs/00213-sdw-run-task-finish-error-surface.md .sdw/specs/00211-sdw-spec-import-dedupe-prefix-race.md .sdw/specs/00214-sdw-run-review-fix-dirty-baseline.md.

### Ordered Steps

1. **Keep this umbrella as the audit register.** Do not edit product code from this specification; preserve the classification of all 40 traps and the evidence citations above, and keep this file in sync if a later audit changes a verdict.
   Done when: all 40 audited traps appear in exactly one of the three classification tables and authoring validation passes.

2. **Confirm the five focused fix specs are delivered.** Verify registry rows for 00210 through 00214 are completed and that the Delivered Focused Spec Evidence table records each implementing spec, merge/delivery commit, and passing test evidence. Do not edit product code under this umbrella.
   Done when: all five registry rows read completed and the Delivered Focused Spec Evidence table contains a commit and passing test citation for every owned trap.

3. **Archive owned traps for delivered focused specs; keep approval-gated candidates active.** After the evidence table is confirmed, soft-archive the six owned traps (ship-pr-has-no-help-flag, import-duplicates-unmerged-delivery, spec-prefix-allocation-races-directory-visibility, tests-that-write-memo-mint-vault-projects, task-finish-git-identity-required, sdw-run-review-fix-finish-blocks-on-unowned-dirty-files) via `memo forget --id`. Verify the 14 Verified Already Fixed candidates against current code/tests using the cited evidence and keep them active because maintainer approval of that archive list is not recorded.
   Done when: all six owned traps report status archived, all 14 verified-fixed candidates remain active with their citations intact, and no unapproved trap is removed.

4. **Leave the pending principle/guidance traps active until a dated maintainer disposition exists.** Verify all 20 listed traps remain active in the vault and do not invent or bulk-archive any without an explicit dated maintainer disposition in its vault record.
   Done when: all 20 pending traps remain active and none carries a fabricated disposition.

5. **Reconcile the archived set and re-run the rank audit.** Confirm the 24 traps archived on 2026-12-23 remain archived and no new reproduction evidence exists to reopen them; if any of those 24 reports active, restore its archived status via `memo forget --id` without altering its body. Do not reopen those archived traps without new reproduction evidence. Re-run `memo rank --limit 500 --json` and compare with the 40 audited traps plus out-of-scope active follow-ups.
   Done when: all 24 archived traps report archived, the six owned traps are archived, the 14 verified-fixed and 20 pending traps remain active, and the rank reconciliation evidence is recorded.

Exact files and symbols: none for product-code or test-file writes because this umbrella records the audit in this specification and reconciles spec-memo vault records through memo rank, memo get, and memo forget.

### Acceptance Criteria

- AC1: The system shall record all 40 active traps audited from issue #340 in this specification under exactly one outcome category: focused fix spec, verified fixed archive candidate, or pending principle disposition.
- AC2: The system shall delegate every eligible code fix to focused specifications 00210 through 00214 and shall make no product-code change directly under this umbrella specification.
- AC3: When a focused fix specification is delivered, the system shall archive an owned trap only after recording the implementing specification, commit, and passing test evidence.
- AC4: The system shall verify each archive candidate against current code or tests before archiving it and shall keep unverified traps active.
- AC5: If a trap is in the pending principle/guidance list, then the system shall keep it active until the maintainer records an explicit dated disposition in its vault record.
- AC6: The system shall not reopen any of the 24 traps archived on 2026-12-23 without new reproduction evidence.

### Invariants & Edge Cases

- Producers: spec-memo vault trap records (read via `memo rank`/`memo get`, archived later via the memory workflow), this audit specification, and the five focused fix specifications.
- Consumers: maintainers deciding dispositions, `sdw-batch` executing the proposed order, and future agents whose bootstrap/rank context reads only active vault records.
- Ordering keys: issue #340 occurrence rank is preserved in the source inventory (review-safe-text has 3 occurrences; the rest 1); the proposed batch order is 00212, 00210, 00213, 00211, 00214; archiving follows evidence, and principle dispositions follow maintainer decisions rather than implementation order.
- Legacy data: the 24 traps archived on 2026-12-23 are out of scope and stay archived; historical specification files are never rewritten by this audit; the 707+ existing `local-sdw-fixer-test-*` vault projects are an existing cleanup decision outside this spec, while the one project minted during validation (`local-sdw-fixer-test-G8q66Y-85426c33`) is included in that cleanup scope.
- Multi-attempt and failure-after-success sequences: re-running this audit or `memo rank` is idempotent; a focused spec failing delivery leaves its trap active; a trap that recurs after archiving is re-filed from new reproduction evidence rather than silently unarchived; a rejected archive approval leaves all records unchanged.

### Negative scenarios

- If any of the 40 traps lacks one of the three classification outcomes in this spec, then AC1 verification fails.
- If this umbrella directly edits product code instead of delegating to focused specs, then AC2 verification fails.
- If a trap is archived with only an assertion and no spec/commit/test or maintainer-disposition citation, then AC3/AC5 verification fails.
- If a verified-fixed trap is archived before current-code evidence is confirmed, then AC4 verification fails.
- If a pending principle trap is bulk-archived without a dated disposition, then AC5 verification fails.
- If any of the 24 traps archived on 2026-12-23 is reopened without new reproduction evidence, then AC6 verification fails.

### Validation commands

- `memo rank --limit 200 --json`
- `memo get --id <trap-id> --json`
- node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00209-us-340-chore-memory-fix-occurrence-rank.md
- node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00210-sdw-ship-pr-help-unknown-flags.md
- node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00211-sdw-spec-import-dedupe-prefix-race.md
- node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00212-test-memo-vault-isolation.md
- node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00213-sdw-run-task-finish-error-surface.md
- node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00214-sdw-run-review-fix-dirty-baseline.md
- node skills/sdw-batch/scripts/sdw_batch.cjs run .sdw/specs/00212-test-memo-vault-isolation.md .sdw/specs/00210-sdw-ship-pr-help-unknown-flags.md .sdw/specs/00213-sdw-run-task-finish-error-surface.md .sdw/specs/00211-sdw-spec-import-dedupe-prefix-race.md .sdw/specs/00214-sdw-run-review-fix-dirty-baseline.md --dry-run

### Reconciliation Snapshot (2026-12-24)

- Owned traps soft-archived after their focused specs delivered with recorded spec/commit/test evidence: 6.
- Verified-fixed archive candidates re-verified against current code/tests and left active pending maintainer approval: 14.
- Pending principle/guidance traps left active pending a dated maintainer disposition: 20.
- Traps archived on 2026-12-23 reconciled as archived without reopening: 24.
- Active traps outside issue #340 itemized as follow-ups: 30.

### Out-of-Scope Active Traps (2026-12-24 Snapshot)

These 30 active traps are outside issue #340's 40-trap inventory and remain itemized follow-ups, not part of this umbrella's classification:

- repo-cleanliness-test-fails-during-uncommitted-review-fix
- command-mode-worktree-conflict-lease-not-recorded
- release-workflow-gh-auth-test-gate
- ship-pr-state-artifact-head-churn
- parallel-worktree-new-file-finish
- gh-pr-checks-wait-empty-bucket-loop
- batch-resume-skips-step8-after-step6-registry-sync
- gh-pr-checks-json-unsupported-on-gh-2-46
- gh-checks-json-version
- closing-keyword-needs-default-branch
- sdw-spec-registry-rewrite-drops-index-prose
- batch-follow-up-selects-merged-pr
- batch-preflight-merge-halts-on-pending-review-check
- batch-merge-resolves-newest-pr-by-branch
- dag-planner-invents-slug-shaped-target-file
- dag-slices-omit-shared-surfaces
- windows-checkout-crlf-fails-md-regex-tests
- sdw-orch-checkpoint-commits-follow-checked-out-branch
- worker-commits-break-orchestrator-scoping
- transition-after-push-needs-own-commit
- delivery-report-snapshot-predates-delivery
- report-companion-registers-as-spec
- stale-paused-run-blocks-batch-delegation
- batch-skip-bypasses-merge-and-preflight
- batch-item-before-previous-pr-merged
- derived-dag-target-files-fall-back-to-slug-template
- generic-transcript-finders-return-decoys-without-an-id-match
- line-based-transcript-scanners-match-prose-not-commands
- sdw-orch-run-dry-run-not-dry
- sdw-spec-sync-lf-rewrite-dirties-crlf-worktree

## Memory Reconciliation

- Consulted: `memo rank --limit 500 --json` and `memo get --id <trap-id> --json` on 2026-12-24, `sdw-memory query` for each of the five focused spec topics, constitution areas `area-sdw-run.md`, `area-sdw-spec.md`, `area-sdw-ship-pr.md`, `area-sdw-memory.md`, `area-sdw-fixer.md`, focused spec delivery records and registry rows for 00210-00214, and the classification tables below.
- Fixed by this spec: n/a for product code; after recording the Delivered Focused Spec Evidence table, this umbrella soft-archives the six owned traps of 00210-00214 and preserves the 24 traps archived on 2026-12-23 without altering their bodies.
- Not fixed: the 14 verified-fixed archive candidates remain active pending maintainer approval of that archive list; the 20 pending principle/guidance traps remain active awaiting dated maintainer dispositions; active traps outside issue #340 are itemized as out-of-scope follow-ups in the reconciliation snapshot.

<!-- Decision Gate: [state_persistence] -> (Recommended) Persist to .sdw/state/{runId}.state.json -->
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Current state sdw-batch coordinates a queue of specifications by delegating each item to sdw-run as an independent single-specification run; the batch only queues, waits, and records outcomes. run <specPath...> validates every specification path before creating anything, then writes the queue manifest at .sdw/state/bat
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-batch.md] area:sdw-batch: Prefix Feature --- --- 00039 SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs 00046 Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates 00095 fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec 00107 Retro RETRO-001: sdw-batch
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.r
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
