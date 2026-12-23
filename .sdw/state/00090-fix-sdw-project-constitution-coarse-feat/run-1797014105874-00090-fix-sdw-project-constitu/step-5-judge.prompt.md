# Conformance judge — 00090-fix-sdw-project-constitution-coarse-feat

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (13)
- AC1: The system shall assign each implemented specification to exactly one coarse area by precedence: existing ledger assignment, then `- Area:` hint, then subsystem directory, then `sdw-*` token alias resolution over slug and title, then ordered keyword families, then `general`; the slug suffix shall never be used as an area.
- AC2: When multiple implemented specifications share a detected subsystem, the system shall fold them into a single area section or subfile, so the number of area files is strictly smaller than the number of implemented specifications for token-sharing fixture sets.
- AC3: When an area file or inline router section contains an agent-state block, the system shall preserve that prose verbatim across `update` and non-force `bootstrap` regeneration, and shall regenerate unmarked draft prose from the newest specification in the area.
- AC4: When `bootstrap --force` runs, the system shall discard agent-state prose and ledger assignments and regenerate the purely mechanical draft constitution.
- AC5: When a ledger `Area` cell is edited to a different coarse area, the system shall honor that assignment on the next `update` or `bootstrap` without modifying the specification file.
- AC6: The system shall serialize each area as a *Current state* section followed by a *Delivered features* table of prefix and specification title, and the router area table shall show the specification count per area while the ledger retains prefix, slug, title, processing order, and area for every folded specification.
- AC7: When no agent-state block exists for an area, the system shall derive the fallback current state from the newest specification's Summary lead text only, without emitting its full Description section verbatim.
- AC8: When `check` runs and an area's `synthesized-through` marker is lower than the highest ledger order folded into that area, the system shall report `stale area prose: <area>` and exit `1`; a missing marker or unmarked draft prose shall not be flagged.
- AC9: When `update --spec <slug>` runs unattended during delivery, the system shall fold the specification into its assigned or detected coarse area, alter no other area's prose, and delete no area file.
- AC10: While `constitution.enabled` is false, the system shall make `update`, `bootstrap`, and `check` exit `0` writing nothing, and writes while enabled shall remain atomic using only the Node.js standard library.
- AC11: The `sdw-project` skill shall instruct the host agent to fold specifications one by one in registry order, merge or reassign areas through the ledger, synthesize each area's current state inside agent-state markers with a `synthesized-through` line, and verify with `check`; the format reference shall document the v2 templates and precedence rules.
- AC12: When bootstrap runs in this repository after this fix, the system shall produce at most 16 area subfiles for the 58 currently implemented specifications, prune the superseded one-file-per-spec area files, and pass `check` with exit `0`.
- AC13: The `sdw_project` test suites shall cover coarse grouping, agent prose preservation, `--force` reset, ledger reassignment, and stale-prose drift, and the full `npm test` suite shall pass.

## Code diff (78 file(s), 322283 byte(s), TRUNCATED)

### Touched files
- .sdw/specs/constitution.md
- .sdw/specs/constitution/area-agent-entrypoints.md
- .sdw/specs/constitution/area-dag-planning-must-not-invent-target-files.md
- .sdw/specs/constitution/area-enable-testing-features-config-flag.md
- .sdw/specs/constitution/area-ensure-hybrid-mode-compatiblity.md
- .sdw/specs/constitution/area-fresh-context-subagent-code-review-fix-loop.md
- .sdw/specs/constitution/area-fresh-context-subagent-judge.md
- .sdw/specs/constitution/area-general.md
- .sdw/specs/constitution/area-github-actions-integration.md
- .sdw/specs/constitution/area-issue-linkage-imported-scm-issues-close.md
- .sdw/specs/constitution/area-llm-judge-conformance-scoring.md
- .sdw/specs/constitution/area-llm-model-canonical-validation.md
- .sdw/specs/constitution/area-orchestrator-checkpoint-commits-must-ver.md
- .sdw/specs/constitution/area-packaging-installer-updater.md
- .sdw/specs/constitution/area-packaging.md
- .sdw/specs/constitution/area-rename-sdw-implement-to-sdw-orch.md
- .sdw/specs/constitution/area-rename-sdw-orch-to-sdw-run.md
- .sdw/specs/constitution/area-repair-skill-eval-gate.md
- .sdw/specs/constitution/area-review-quality.md
- .sdw/specs/constitution/area-scm-provider-selection.md
- .sdw/specs/constitution/area-scm.md
- .sdw/specs/constitution/area-sdw-batch-retro-followup.md
- .sdw/specs/constitution/area-sdw-batch-skill.md
- .sdw/specs/constitution/area-sdw-batch.md
- .sdw/specs/constitution/area-sdw-branching-strategy.md
- .sdw/specs/constitution/area-sdw-changelog-delivery-records.md
- .sdw/specs/constitution/area-sdw-changelog.md
- .sdw/specs/constitution/area-sdw-code-review-skill.md
- .sdw/specs/constitution/area-sdw-fixer-skill.md
- .sdw/specs/constitution/area-sdw-fixer.md
- .sdw/specs/constitution/area-sdw-harness-adapters-and-agent-agnostic-dispatch.md
- .sdw/specs/constitution/area-sdw-implement-initial-version.md
- .sdw/specs/constitution/area-sdw-memory-skill.md
- .sdw/specs/constitution/area-sdw-memory.md
- .sdw/specs/constitution/area-sdw-orch-branch-worktree-strategy.md
- .sdw/specs/constitution/area-sdw-orch-implementation-execution.md
- .sdw/specs/constitution/area-sdw-orch-multi-spec-batch.md
- .sdw/specs/constitution/area-sdw-orch-refinement-and-pre-pr-gates.md
- .sdw/specs/constitution/area-sdw-orch-sandboxed-execution.md
- .sdw/specs/constitution/area-sdw-orch-sequential-subagent-implementation.md
- .sdw/specs/constitution/area-sdw-orch-step-artifacts-persistence.md
- .sdw/specs/constitution/area-sdw-project.md
- .sdw/specs/constitution/area-sdw-retro-agnostic-discovery.md
- .sdw/specs/constitution/area-sdw-retro-auto-run.md
- .sdw/specs/constitution/area-sdw-retro-autonomous-candidate-generation-and-pipeline-learning.md
- .sdw/specs/constitution/area-sdw-retro-session-discovery.md
- .sdw/specs/constitution/area-sdw-retro-signal-precision.md
- .sdw/specs/constitution/area-sdw-retro.md
- .sdw/specs/constitution/area-sdw-router-skill.md
- .sdw/specs/constitution/area-sdw-rules-skill.md
- .sdw/specs/constitution/area-sdw-run-retrospective-candidates.md
- .sdw/specs/constitution/area-sdw-run.md
- .sdw/specs/constitution/area-sdw-security-checks.md
- .sdw/specs/constitution/area-sdw-ship-pr-native-pre-pr-enforcement-ga.md
- .sdw/specs/constitution/area-sdw-ship-pr-review-thread-fidelity.md
- .sdw/specs/constitution/area-sdw-ship-pr.md
- .sdw/specs/constitution/area-sdw-spec-bugfix-type-and-router-intent.md
- .sdw/specs/constitution/area-sdw-spec-drift-repair.md
- .sdw/specs/constitution/area-sdw-spec-management.md
- .sdw/specs/constitution/area-sdw-spec.md
- .sdw/specs/constitution/area-skill-evals.md
- .sdw/specs/constitution/area-specification-priority-ordering-validate.md
- .sdw/specs/constitution/area-test-implementation-agent-segregation.md
- .sdw/specs/constitution/area-us-100-sdw-spec-index-specs-md-round-tr.md
- .sdw/specs/constitution/area-us-105-feat-llm-model-configuration-per.md
- .sdw/specs/constitution/area-us-114-feat-product-constitution-option.md
- .sdw/specs/constitution/area-us-16-add-gitattributes-and-per-task-sa.md
- .sdw/specs/constitution/area-us-18-reduce-repeated-full-test-suite-r.md
- .sdw/specs/constitution/area-us-20-versioned-spec-files-for-creation.md
- .sdw/specs/constitution/area-us-81-sdw-run-sync-spec-state-in-the-de.md
- .sdw/specs/constitution/area-us-97-always-carry-the-scm-closing-refe.md
- .sdw/specs/constitution/area-us-99-sdw-run-reviewer-prompt-does-not.md
- .sdw/specs/index.specs.md
- skills/sdw-project/SKILL.md
- skills/sdw-project/references/constitution_format.md
- skills/sdw-project/scripts/sdw_project.cjs
- tests/sdw_project_constitution_core.test.cjs
- tests/sdw_project_constitution_workflows.test.cjs

```diff
diff --git a/.sdw/specs/constitution.md b/.sdw/specs/constitution.md
index 4d9232c..cffbfda 100644
--- a/.sdw/specs/constitution.md
+++ b/.sdw/specs/constitution.md
@@ -1,134 +1,91 @@
 # Product Constitution — spec-driven-workflow
 <!-- sdw-constitution:managed -->
-- Updated: 2026-12-11 · Specs folded: 58 · Areas: 58
+- Updated: 2026-12-11 · Specs folded: 58 · Areas: 15
 
 ## Project summary
 
-The product is currently delivered by 58 implemented specification(s) across 58 area(s): sdw-implement-initial-version, sdw-spec-management, sdw-router-skill, rename-sdw-implement-to-sdw-orch, sdw-orch-multi-spec-batch, packaging-installer-updater, sdw-rules-skill, sdw-security-checks, sdw-orch-branch-worktree-strategy, github-actions-integration, scm-provider-selection, sdw-orch-refinement-and-pre-pr-gates, sdw-orch-step-artifacts-persistence, sdw-orch-implementation-execution, sdw-ship-pr, sdw-code-review-skill, ensure-hybrid-mode-compatiblity, llm-judge-conformance-scoring, sdw-orch-sequential-subagent-implementation, sdw-orch-sandboxed-execution, sdw-fixer-skill, sdw-memory-skill, sdw-changelog-delivery-records, sdw-run-retrospective-candidates, sdw-spec-drift-repair, sdw-batch-skill, sdw-branching-strategy, us-20-versioned-spec-files-for-creation, us-18-reduce-repeated-full-test-suite-r, us-16-add-gitattributes-and-per-task-sa, sdw-retro-auto-run, sdw-batch-retro-followup, sdw-retro-session-discovery, sdw-retro-signal-precision, sdw-retro-agnostic-discovery, sdw-ship-pr-native-pre-pr-enforcement-ga, issue-linkage-imported-scm-issues-close, sdw-ship-pr-review-thread-fidelity, orchestrator-checkpoint-commits-must-ver, dag-planning-must-not-invent-target-files, rename-sdw-orch-to-sdw-run, us-81-sdw-run-sync-spec-state-in-the-de, specification-priority-ordering-validate, test-implementation-agent-segregation, enable-testing-features-config-flag, fresh-context-subagent-judge, fresh-context-subagent-code-review-fix-loop, sdw-spec-bugfix-type-and-router-intent, sdw-harness-adapters-and-agent-agnostic-dispatch, sdw-retro-autonomous-candidate-generation-and-pipeline-learning, us-97-always-carry-the-scm-closing-refe, us-99-sdw-run-reviewer-prompt-does-not, us-100-sdw-spec-index-specs-md-round-tr, us-105-feat-llm-model-configuration-per, skill-evals, repair-skill-eval-gate, llm-model-canonical-validation, us-114-feat-product-constitution-option.
+The product is currently delivered by 58 implemented specification(s) across 15 area(s): sdw-run, sdw-spec, agent-entrypoints, packaging, sdw-security-checks, scm, sdw-ship-pr, review-quality, general, sdw-fixer, sdw-memory, sdw-changelog, sdw-batch, sdw-retro, sdw-project.
 
 ## Areas
 
 | Area | Summary | Specs | Details |
 |---|---|---|---|
-| sdw-implement-initial-version | The `sdw-implement` skill is an end-to-end workflow orchestrator that coordinates spec execution step-by-step. It manages session state persistence, dispatch... | 00001 | [area-sdw-implement-initial-version.md](constitution/area-sdw-implement-initial-version.md) |
-| sdw-spec-management | The `sdw-spec` skill is a specification lifecycle, authoring, synchronization, and formatting manager integrated directly with the `sdw-orch` orchestrator. I... | 00002 | [area-sdw-spec-management.md](constitution/area-sdw-spec-management.md) |
-| sdw-router-skill | The `sdw-router` skill is an always-applied, lightweight skill router designed for consumer projects and developer workspaces. It acts as the central entrypo... | 00003 | [area-sdw-router-skill.md](constitution/area-sdw-router-skill.md) |
-| rename-sdw-implement-to-sdw-orch | The `sdw-implement` orchestrator skill coordinates the end-to-end execution lifecycle of specifications. While "implement" originally reflected task executio... | 00004 | [area-rename-sdw-implement-to-sdw-orch.md](constitution/area-rename-sdw-implement-to-sdw-orch.md) |
-| sdw-orch-multi-spec-batch | The `sdw-orch` orchestrator coordinates the implementation of specifications from derivation through pull request preparation. This specification introduces ... | 00005 | [area-sdw-orch-multi-spec-batch.md](constitution/area-sdw-orch-multi-spec-batch.md) |
-| packaging-installer-updater | The Spec-Driven Workflow (SDW) framework provides a lightweight, token-efficient methodology for specification management, project configuration, and orchest... | 00006 | [area-packaging-installer-updater.md](constitution/area-packaging-installer-updater.md) |
-| sdw-rules-skill | The Spec-Driven Workflow (SDW) emphasizes token efficiency, deterministic execution, and eliminating prompt sediment. However, LLM agents have a tendency tow... | 00008 | [area-sdw-rules-skill.md](constitution/area-sdw-rules-skill.md) |
-| sdw-security-checks | The SDW orchestrator creates git commits at two points in its state machine: the delivery commit (step 6) and the review-fix commit (step 7) inside the orche... | 00009 | [area-sdw-security-checks.md](constitution/area-sdw-security-checks.md) |
-| sdw-orch-branch-worktree-strategy | Today the orchestrator (`sdw-implement`, renamed to `sdw-orch` by spec 004) always operates directly on whatever branch the user has checked out, inside the ... | 00010 | [area-sdw-orch-branch-worktree-strategy.md](constitution/area-sdw-orch-branch-worktree-strategy.md) |
-| github-actions-integration | The repository currently ships no `.github/` automation: pull requests receive no automated specification validation, no test gate, no review enforcement, an... | 00011 | [area-github-actions-integration.md](constitution/area-github-actions-integration.md) |
-| scm-provider-selection | SCM integration in SDW is currently implicit and permissive. `.sdw/config.json` carries a single `scmCodeReviewEnabled` boolean, `skills/sdw-spec/scripts/scm... | 00012 | [area-scm-provider-selection.md](constitution/area-scm-provider-selection.md) |
-| sdw-orch-refinement-and-pre-pr-gates | The Spec-Driven Workflow (SDW) orchestrator (`sdw-orch`) coordinates end-to-end feature delivery through an 8-step pipeline. In the current implementation, S... | 00013 | [area-sdw-orch-refinement-and-pre-pr-gates.md](constitution/area-sdw-orch-refinement-and-pre-pr-gates.md) |
-| sdw-orch-step-artifacts-persistence | The Spec-Driven Workflow orchestrator (`sdw-orch`) executes an 8-step pipeline: derivation, grilling/refinement, DAG generation, implementation dispatch, con... | 00014 | [area-sdw-orch-step-artifacts-persistence.md](constitution/area-sdw-orch-step-artifacts-persistence.md) |
-| sdw-orch-implementation-execution | The `sdw-orch` 8-step pipeline currently has no implementation execution engine. Step 4 is named "Subagent Context Fencing & Dispatch", but its code only log... | 00015 | [area-sdw-orch-implementation-execution.md](constitution/area-sdw-orch-implementation-execution.md) |
-| sdw-ship-pr | The delivery and pull request lifecycle in SDW currently resides directly inside `sdw-orch` Step 8. This couples pre-PR verification gates (`prePrCommand`, `... | 00024 | [area-sdw-ship-pr.md](constitution/area-sdw-ship-pr.md) |
-| sdw-code-review-skill | In the current implementation of Spec-Driven Workflow (SDW), Step 7 of `sdw-orch` embeds automated code review routines directly within `review_runner.cjs` i... | 00025 | [area-sdw-code-review-skill.md](constitution/area-sdw-code-review-skill.md) |
-| ensure-hybrid-mode-compatiblity | The Spec-Driven Workflow (SDW) framework is strictly agent-agnostic and harness-agnostic. SDW skills (`sdw-router`, `sdw-config`, `sdw-spec`, `sdw-orch`, `sd... | 00026 | [area-ensure-hybrid-mode-compatiblity.md](constitution/area-ensure-hybrid-mode-compatiblity.md) |
-| llm-judge-conformance-scoring | Replace the static evidence-count conformance score formula in sdw-orch Step 5 (score_evaluator.cjs: round(verifiedAcs/totalAcs*10)) with an LLM-judge assess... | 00027 | [area-llm-judge-conformance-scoring.md](constitution/area-llm-judge-conformance-scoring.md) |
-| sdw-orch-sequential-subagent-implementation | Step 4 of the `sdw-orch` pipeline is the step that turns a Step 3 DAG plan into working product code. Its original design intent was to hand each DAG task to... | 00028 | [area-sdw-orch-sequential-subagent-implementation.md](constitution/area-sdw-orch-sequential-subagent-implementation.md) |
-| sdw-orch-sandboxed-execution | `sdw-orch` advertises `--dry-run` as "validate specs and display the execution plan without executing", but the flag has no pipeline-level effect. It is pars... | 00029 | [area-sdw-orch-sandboxed-execution.md](constitution/area-sdw-orch-sandboxed-execution.md) |
-| sdw-fixer-skill | Fix remediation in SDW is currently fragmented across three call sites with incompatible contracts. Step 4 verification retries surgical edits inline, Step 7... | 00032 | [area-sdw-fixer-skill.md](constitution/area-sdw-fixer-skill.md) |
-| sdw-memory-skill | Product knowledge (traps, gaps, patterns, errors) was read and written through scattered paths: `sdw-fixer` grepped `.sdw/traps.md` directly plus shelled out... | 00034 | [area-sdw-memory-skill.md](constitution/area-sdw-memory-skill.md) |
-| sdw-changelog-delivery-records | Product delivery history for consumer repositories. This specification adds `sdw-changelog`, an append-only record of a completed task’s prompt, work, and re... | 00036 | [area-sdw-changelog-delivery-records.md](constitution/area-sdw-changelog-delivery-records.md) |
-| sdw-run-retrospective-candidates | Human-invoked review after a completed `sdw-orch` delivery. This specification adds `sdw-retro`, which scans the completed run state and its step artifacts, ... | 00037 | [area-sdw-run-retrospective-candidates.md](constitution/area-sdw-run-retrospective-candidates.md) |
-| sdw-spec-drift-repair | Deterministic repair for specifications overtaken by direct implementation. This specification adds `sdw-spec update`, which compares working-tree, index, an... | 00038 | [area-sdw-spec-drift-repair.md](constitution/area-sdw-spec-drift-repair.md) |
-| sdw-batch-skill | Move multi-specification coordination out of `sdw-orch`. `sdw-orch` keeps one job: execute one specification through the eight-step pipeline (implementation,... | 00039 | [area-sdw-batch-skill.md](constitution/area-sdw-batch-skill.md) |
-| sdw-branching-strategy | SDW assumes a single branch model today. `sdw-orch` creates `feature/{slug}` from the checked-out branch, `sdw-ship-pr` resolves the pull request base from `... | 00040 | [area-sdw-branching-strategy.md](constitution/area-sdw-branching-strategy.md) |
-| us-20-versioned-spec-files-for-creation | Versioned spec files for creation, editing, and drift repair | 00041 | [area-us-20-versioned-spec-files-for-creation.md](constitution/area-us-20-versioned-spec-files-for-creation.md) |
-| us-18-reduce-repeated-full-test-suite-r | Reduce repeated full test suite runs during task implementation | 00042 | [area-us-18-reduce-repeated-full-test-suite-r.md](constitution/area-us-18-reduce-repeated-full-test-suite-r.md) |
-| us-16-add-gitattributes-and-per-task-sa | Add .gitattributes and per-task save in sdw-orch DAG | 00044 | [area-us-16-add-gitattributes-and-per-task-sa.md](constitution/area-us-16-add-gitattributes-and-per-task-sa.md) |
-| sdw-retro-auto-run | `sdw-retro` works but `sdw-orch` never runs it: the orchestrator prints an advisory command after a run completes, so a bad delivery or a bad command sequenc... | 00045 | [area-sdw-retro-auto-run.md](constitution/area-sdw-retro-auto-run.md) |
-| sdw-batch-retro-followup | `sdw-batch` runs a queue unattended, but everything a run learns stays inside that run's artifacts. With spec 00045 the retrospective runs automatically and ... | 00046 | [area-sdw-batch-retro-followup.md](constitution/area-sdw-batch-retro-followup.md) |
-| sdw-retro-session-discovery | Spec 00045 gives the retrospective a `--transcript` input, but nothing tells the agent where the current session transcript lives. That path is host-dependen... | 00047 | [area-sdw-retro-session-discovery.md](constitution/area-sdw-retro-session-discovery.md) |
-| sdw-retro-signal-precision | Spec 00047 made the retrospective read host session transcripts. Measured against the real DeepSeek Harness session for this repository, the scanner produced... | 00048 | [area-sdw-retro-signal-precision.md](constitution/area-sdw-retro-signal-precision.md) |
-| sdw-retro-agnostic-discovery | Spec 00047 taught the retrospective to find the current session transcript by naming three hosts: DeepSeek Harness, Claude Code, and Codex. That violates the... | 00049 | [area-sdw-retro-agnostic-discovery.md](constitution/area-sdw-retro-agnostic-discovery.md) |
-| sdw-ship-pr-native-pre-pr-enforcement-ga | Add two deterministic pre-PR gates to `sdw-ship-pr`, plus one auditable report surface. Today the pre-PR step only executes configuration commands (`prePrCom... | 00050 | [area-sdw-ship-pr-native-pre-pr-enforcement-ga.md](constitution/area-sdw-ship-pr-native-pre-pr-enforcement-ga.md) |
-| issue-linkage-imported-scm-issues-close | `sdw-spec import` already persists the tracker item id (`id`) and provider (`source`) in the specification frontmatter and rejects a second import of the sam... | 00051 | [area-issue-linkage-imported-scm-issues-close.md](constitution/area-issue-linkage-imported-scm-issues-close.md) |
-| sdw-ship-pr-review-thread-fidelity | The scm provider already fetches a review thread in full. `GitHubProvider.listReviewThreads` runs one GraphQL query that requests `reviewThreads(first: 50)` ... | 00059 | [area-sdw-ship-pr-review-thread-fidelity.md](constitution/area-sdw-ship-pr-review-thread-fidelity.md) |
-| orchestrator-checkpoint-commits-must-ver | Orchestrator checkpoint commits must verify the run branch before committing. | 00063 | [area-orchestrator-checkpoint-commits-must-ver.md](constitution/area-orchestrator-checkpoint-commits-must-ver.md) |
-| dag-planning-must-not-invent-target-files | DAG planning must never invent a target file that does not exist in the repository, and must refuse a synthesized slice before dispatching work. | 00069 | [area-dag-planning-must-not-invent-target-files.md](constitution/area-dag-planning-must-not-invent-target-files.md) |
-| rename-sdw-orch-to-sdw-run | The skill that drives one specification through the 8-step pipeline is named `sdw-orch`, a contraction of "orchestrator". Everything around it already speaks... | 00070 | [area-rename-sdw-orch-to-sdw-run.md](constitution/area-rename-sdw-orch-to-sdw-run.md) |
-| us-81-sdw-run-sync-spec-state-in-the-de | A successful delivery currently leaves the run state split across two lifecycles and two manual steps. | 00071 | [area-us-81-sdw-run-sync-spec-state-in-the-de.md](constitution/area-us-81-sdw-run-sync-spec-state-in-the-de.md) |
-| specification-priority-ordering-validate | Priority is currently informal metadata. Four specifications (`00059`, `00063`, `00069`, `00070`) carry `priority: high` in their frontmatter, but nothing re... | 00072 | [area-specification-priority-ordering-validate.md](constitution/area-specification-priority-ordering-validate.md) |
-| test-implementation-agent-segregation | The current SDW orchestrator (`sdw-run`) dispatches a single worker per DAG task that writes both implementation code and verification tests in the same conv... | 00073 | [area-test-implementation-agent-segregation.md](constitution/area-test-implementation-agent-segregation.md) |
-| enable-testing-features-config-flag | In many software development contexts, projects are lightweight, prototyping-focused, or script-based where dedicated test suites, automated unit test genera... | 00074 | [area-enable-testing-features-config-flag.md](constitution/area-enable-testing-features-config-flag.md) |
-| fresh-context-subagent-judge | In Step 5 of the Spec-Driven Workflow orchestrator (`sdw-run`), conformance scoring evaluates whether the implemented codebase satisfies specification accept... | 00075 | [area-fresh-context-subagent-judge.md](constitution/area-fresh-context-subagent-judge.md) |
-| fresh-context-subagent-code-review-fix-loop | In the Spec-Driven Workflow orchestrator (`sdw-run`), Step 7 (Code Review) evaluates code changes following task implementation (Step 4), conformance scoring... | 00076 | [area-fresh-context-subagent-code-review-fix-loop.md](constitution/area-fresh-context-subagent-code-review-fix-loop.md) |
-| sdw-spec-bugfix-type-and-router-intent | The Spec-Driven Workflow (SDW) specification lifecycle currently treats all specifications as standard feature deliverables. When a bug is discovered after t... | 00077 | [area-sdw-spec-bugfix-type-and-router-intent.md](constitution/area-sdw-spec-bugfix-type-and-router-intent.md) |
-| sdw-harness-adapters-and-agent-agnostic-dispatch | A core guarantee of the Spec-Driven Workflow (SDW) is harness and agent agnosticism: nothing in the product depends on a specific vendor, IDE, agent runtime,... | 00078 | [area-sdw-harness-adapters-and-agent-agnostic-dispatch.md](constitution/area-sdw-harness-adapters-and-agent-agnostic-dispatch.md) |
-| sdw-retro-autonomous-candidate-generation-and-pipeline-learning | The Spec-Driven Workflow (SDW) learning loop is anchored by the retrospective skill (`sdw-retro`), which reviews completed orchestrator runs. However, the cu... | 00079 | [area-sdw-retro-autonomous-candidate-generation-and-pipeline-learning.md](constitution/area-sdw-retro-autonomous-candidate-generation-and-pipeline-learning.md) |
-| us-97-always-carry-the-scm-closing-refe | Specs imported through `sdw-spec import --provider github\|azure-devops` must always produce a pull request that closes the originating tracker item. Spec [0... | 00080 | [area-us-97-always-carry-the-scm-closing-refe.md](constitution/area-us-97-always-carry-the-scm-closing-refe.md) |
-| us-99-sdw-run-reviewer-prompt-does-not | The Step 7 reviewer prompt requires a `severity` per finding but never enumerates the allowed values. `review_evaluator.cjs` accepts only `critical\|warning\... | 00081 | [area-us-99-sdw-run-reviewer-prompt-does-not.md](constitution/area-us-99-sdw-run-reviewer-prompt-does-not.md) |
-| us-100-sdw-spec-index-specs-md-round-tr | `spec_index.cjs` escapes pipes when writing index rows but splits on raw `\|` when reading them, so any spec title containing `\|` corrupts the 9-column row ... | 00082 | [area-us-100-sdw-spec-index-specs-md-round-tr.md](constitution/area-us-100-sdw-spec-index-specs-md-round-tr.md) |
-| us-105-feat-llm-model-configuration-per | feat: llm model configuration per agent role (llmConfig) | 00085 | [area-us-105-feat-llm-model-configuration-per.md](constitution/area-us-105-feat-llm-model-configuration-per.md) |
-| skill-evals | SDW ships 14 product skills, each a prompt contract with steps, gates, and prohibitions, but the repository has no executable evaluation cases that describe ... | 00086 | [area-skill-evals.md](constitution/area-skill-evals.md) |
-| repair-skill-eval-gate | Spec 00086 delivered per-skill eval files, a deterministic validator, and a packaging gate, but its review and retro recorded defects that leave the gate wea... | 00087 | [area-repair-skill-eval-gate.md](constitution/area-repair-skill-eval-gate.md) |
-| llm-model-canonical-validation | `llmConfig` accepts any non-empty string as a role model. A request such as "use deepseek 41 at default effort for test and judge" is written into `.sdw/conf... | 00088 | [area-llm-model-canonical-validation.md](constitution/area-llm-model-canonical-validation.md) |
-| us-114-feat-product-constitution-option | Add an **optional Product Constitution** to SDW: an auto-maintained, current-state rollup document of the product, generated from the implemented specificati... | 00089 | [area-us-114-feat-product-constitution-option.md](constitution/area-us-114-feat-product-constitution-option.md) |
+| sdw-run | `sdw-run` executes exactly one specification through an eight-step, state-backed | 14 | [area-sdw-run.md](constitution/area-sdw-run.md) |
+| sdw-spec | `sdw-spec` owns the specification lifecycle: authoring, validation, registry | 4 | [area-sdw-spec.md](constitution/area-sdw-spec.md) |
+| agent-entrypoints | `agent-entrypoints` is the always-loaded front door of SDW: `sdw-router` routes each | 2 | [area-agent-entrypoints.md](constitution/area-agent-entrypoints.md) |
+| packaging | `packaging` keeps SDW distributable as plain Markdown and Node.js files, installable | 2 | [area-packaging.md](constitution/area-packaging.md) |
+| sdw-security-checks | `sdw-security-checks` is a deterministic, standard-library-only pre-commit scanner for | 1 | [area-sdw-security-checks.md](constitution/area-sdw-security-checks.md) |
+| scm | `scm` is the explicit source-control surface: one configured provider drives GitHub or | 4 | [area-scm.md](constitution/area-scm.md) |
+| sdw-ship-pr | `sdw-ship-pr` owns the delivery tail: pre-PR verification gates, branch publishing, | 3 | [area-sdw-ship-pr.md](constitution/area-sdw-ship-pr.md) |
+| review-quality | `review-quality` is `sdw-code-review`, the standalone deep reviewer for committed and | 1 | [area-review-quality.md](constitution/area-review-quality.md) |
+| general | `general` collects cross-cutting execution controls that no single `sdw-*` skill token | 16 | [area-general.md](constitution/area-general.md) |
+| sdw-fixer | `sdw-fixer` is the single remediation authority for review, verification, and ship | 1 | [area-sdw-fixer.md](constitution/area-sdw-fixer.md) |
+| sdw-memory | `sdw-memory` is the central product-knowledge wrapper: `query`, `record`, `consolidate`, | 1 | [area-sdw-memory.md](constitution/area-sdw-memory.md) |
+| sdw-changelog | `sdw-changelog` appends delivery records to the project changelog: one prompt, work, and | 1 | [area-sdw-changelog.md](constitution/area-sdw-changelog.md) |
+| sdw-batch | `sdw-batch` coordinates a queue of specifications by delegating each item to `sdw-run` | 2 | [area-sdw-batch.md](constitution/area-sdw-batch.md) |
+| sdw-retro | `sdw-retro` reviews one completed `sdw-run` run after delivery, reporting deterministic | 5 | [area-sdw-retro.md](constitution/area-sdw-retro.md) |
+| sdw-project | `sdw-project` maintains the optional Product Constitution: a mutable, always-current | 1 | [area-sdw-project.md](constitution/area-sdw-project.md) |
 
 ## Implemented specs
 
 | Order | Prefix | Slug | Title | Area |
 |---|---|---|---|---|
-| 1 | 00001 | 00001-sdw-implement-initial-version | SDW Implement Orchestrator Skill | sdw-implement-initial-version |
-| 2 | 00002 | 00002-sdw-spec-management | SDW Spec Management Skill | sdw-spec-management |
-| 3 | 00003 | 00003-sdw-router-skill | SDW Router Autoload Skill | sdw-router-skill |
-| 4 | 00004 | 00004-rename-sdw-implement-to-sdw-orch | Rename sdw-implement to sdw-orch (sdw-orchestrator) | rename-sdw-implement-to-sdw-orch |
-| 5 | 00005 | 00005-sdw-orch-multi-spec-batch | SDW Orchestrator Multi-Spec Batch Execution | sdw-orch-multi-spec-batch |
-| 6 | 00006 | 00006-packaging-installer-updater | Packaging, Distribution, and Vercel Skills Compatibility | packaging-installer-updater |
-| 7 | 00008 | 00008-sdw-rules-skill | SDW Rules Shared Skill — Simplicity, Scope Enclosure, and Anti-Overengineering | sdw-rules-skill |
+| 1 | 00001 | 00001-sdw-implement-initial-version | SDW Implement Orchestrator Skill | sdw-run |
+| 2 | 00002 | 00002-sdw-spec-management | SDW Spec Management Skill | sdw-spec |
+| 3 | 00003 | 00003-sdw-router-skill | SDW Router Autoload Skill | agent-entrypoints |
+| 4 | 00004 | 00004-rename-sdw-implement-to-sdw-orch | Rename sdw-implement to sdw-orch (sdw-orchestrator) | sdw-run |
+| 5 | 00005 | 00005-sdw-orch-multi-spec-batch | SDW Orchestrator Multi-Spec Batch Execution | sdw-run |
+| 6 | 00006 | 00006-packaging-installer-updater | Packaging, Distribution, and Vercel Skills Compatibility | packaging |
+| 7 | 00008 | 00008-sdw-rules-skill | SDW Rules Shared Skill — Simplicity, Scope Enclosure, and Anti-Overengineering | agent-entrypoints |
 | 8 | 00009 | 00009-sdw-security-checks | SDW Security Checks Skill — Configurable Pre-Commit Secrets & Leak Gate | sdw-security-checks |
-| 9 | 00010 | 00010-sdw-orch-branch-worktree-strategy | SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees | sdw-orch-branch-worktree-strategy |
-| 10 | 00011 | 00011-github-actions-integration | GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution | github-actions-integration |
-| 11 | 00012 | 00012-scm-provider-selection | SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable | scm-provider-selection |
-| 12 | 00013 | 00013-sdw-orch-refinement-and-pre-pr-gates | SDW Orchestrator Refinement Step & Pre-PR Verification Gates | sdw-orch-refinement-and-pre-pr-gates |
-| 13 | 00014 | 00014-sdw-orch-step-artifacts-persistence | SDW Orchestrator Step Artifacts Persistence | sdw-orch-step-artifacts-persistence |
-| 14 | 00015 | 00015-sdw-orch-implementation-execution | SDW Orchestrator Implementation Execution Contract & Evidence Gate | sdw-orch-implementation-execution |
+| 9 | 00010 | 00010-sdw-orch-branch-worktree-strategy | SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees | sdw-run |
+| 10 | 00011 | 00011-github-actions-integration | GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution | scm |
+| 11 | 00012 | 00012-scm-provider-selection | SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable | scm |
+| 12 | 00013 | 00013-sdw-orch-refinement-and-pre-pr-gates | SDW Orchestrator Refinement Step & Pre-PR Verification Gates | sdw-run |
+| 13 | 00014 | 00014-sdw-orch-step-artifacts-persistence | SDW Orchestrator Step Artifacts Persistence | sdw-run |
+| 14 | 00015 | 00015-sdw-orch-implementation-execution | SDW Orchestrator Implementation Execution Contract & Evidence Gate | sdw-run |
 | 15 | 00024 | 00024-sdw-ship-pr | SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence | sdw-ship-pr |
-| 16 | 00025 | 00025-sdw-code-review-skill | SDW Code Review Skill — Deep Working Directory Code Review, Actionable Fix Planning, and Orchestrator Delegation | sdw-code-review-skill |
-| 17 | 00026 | 00026-ensure-hybrid-mode-compatiblity | Ensure Hybrid Mode Compatibility — Global and Local Skills Resolution | ensure-hybrid-mode-compatiblity |
-| 18 | 00027 | 00027-llm-judge-conformance-scoring | LLM-Judge Conformance Scoring | llm-judge-conformance-scoring |
-| 19 | 00028 | 00028-sdw-orch-sequential-subagent-implementation | SDW Orchestrator Sequential Subagent Implementation Dispatch | sdw-orch-sequential-subagent-implementation |
-| 20 | 00029 | 00029-sdw-orch-sandboxed-execution | SDW Orchestrator Sandboxed Execution and Plan-Only Dry Run | sdw-orch-sandboxed-execution |
-| 21 | 00032 | 00032-sdw-fixer-skill | SDW Fixer Skill — Shared Findings Intake, Context-Aware Remediation, and Result Reporting | sdw-fixer-skill |
-| 22 | 00034 | 00034-sdw-memory-skill | SDW Memory Skill — Central Knowledge Wrapper with Pluggable Store Backends | sdw-memory-skill |
-| 23 | 00036 | 00036-sdw-changelog-delivery-records | SDW Changelog Delivery Records | sdw-changelog-delivery-records |
-| 24 | 00037 | 00037-sdw-run-retrospective-candidates | SDW Run Retrospective Candidates | sdw-run-retrospective-candidates |
-| 25 | 00038 | 00038-sdw-spec-drift-repair | SDW Spec Drift Repair | sdw-spec-drift-repair |
-| 26 | 00039 | 00039-sdw-batch-skill | SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs | sdw-batch-skill |
-| 27 | 00040 | 00040-sdw-branching-strategy | SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync | sdw-branching-strategy |
-| 28 | 00041 | 00041-us-20-versioned-spec-files-for-creation | Versioned spec files for creation, editing, and drift repair | us-20-versioned-spec-files-for-creation |
-| 29 | 00042 | 00042-us-18-reduce-repeated-full-test-suite-r | Reduce repeated full test suite runs during task implementation | us-18-reduce-repeated-full-test-suite-r |
-| 30 | 00044 | 00044-us-16-add-gitattributes-and-per-task-sa | Add .gitattributes and per-task save in sdw-orch DAG | us-16-add-gitattributes-and-per-task-sa |
-| 31 | 00045 | 00045-sdw-retro-auto-run | Automatic Retrospective After Delivery and Operational-Slip Detection | sdw-retro-auto-run |
-| 32 | 00046 | 00046-sdw-batch-retro-followup | Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates | sdw-batch-retro-followup |
-| 33 | 00047 | 00047-sdw-retro-session-discovery | Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives | sdw-retro-session-discovery |
-| 34 | 00048 | 00048-sdw-retro-signal-precision | Transcript Signal Precision — Command Shape and Repeated Invocation Matching | sdw-retro-signal-precision |
-| 35 | 00049 | 00049-sdw-retro-agnostic-discovery | Agent-Agnostic Transcript Discovery — Environment Facts and Bounded Search | sdw-retro-agnostic-discovery |
-| 36 | 00050 | 00050-sdw-ship-pr-native-pre-pr-enforcement-ga | sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations | sdw-ship-pr-native-pre-pr-enforcement-ga |
-| 37 | 00051 | 00051-issue-linkage-imported-scm-issues-close- | issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id | issue-linkage-imported-scm-issues-close |
-| 38 | 00059 | 00059-sdw-ship-pr-review-thread-fidelity | SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer Input | sdw-ship-pr-review-thread-fidelity |
-| 39 | 00063 | 00063-orchestrator-checkpoint-commits-must-ver | Orchestrator checkpoint commits must verify the run branch | orchestrator-checkpoint-commits-must-ver |
-| 40 | 00069 | 00069-dag-planning-must-not-invent-target-files | DAG planning must not invent target files | dag-planning-must-not-invent-target-files |
-| 41 | 00070 | 00070-rename-sdw-orch-to-sdw-run | Rename the sdw-orch skill to sdw-run | rename-sdw-orch-to-sdw-run |
-| 42 | 00071 | 00071-us-81-sdw-run-sync-spec-state-in-the-de | sdw-run: sync spec state in the delivery commit, then ship/converge/merge autonomously on success | us-81-sdw-run-sync-spec-state-in-the-de |
-| 43 | 00072 | 00072-specification-priority-ordering-validate | Specification priority ordering: validated priority frontmatter, registry column, and deterministic list ordering | specification-priority-ordering-validate |
-| 44 | 00073 | 00073-test-implementation-agent-segregation | Test and Implementation Agent Segregation in Orchestrator Dispatch | test-implementation-agent-segregation |
-| 45 | 00074 | 00074-enable-testing-features-config-flag | Configurable Testing Features Toggle to Enable or Disable Test Generation, Execution, and Subagent Segregation | enable-testing-features-config-flag |
-| 46 | 00075 | 00075-fresh-context-subagent-judge | Fresh-Context Subagent Judge for Qualitative Conformance and Code Quality Evaluation | fresh-context-subagent-judge |
-| 47 | 00076 | 00076-fresh-context-subagent-code-review-fix-loop | Fresh-Context Subagent Code Review and Local Autonomous Fix Loop | fresh-context-subagent-code-review-fix-loop |
-| 48 | 00077 | 00077-sdw-spec-bugfix-type-and-router-intent | Bugfix Specification Type and Router Intent Support | sdw-spec-bugfix-type-and-router-intent |
-| 49 | 00078 | 00078-sdw-harness-adapters-and-agent-agnostic-dispatch | SDW Harness Adapters and Agent-Agnostic Subagent Dispatch | sdw-harness-adapters-and-agent-agnostic-dispatch |
-| 50 | 00079 | 00079-sdw-retro-autonomous-candidate-generation-and-pipeline-learning | SDW Retro Autonomous Candidate Generation and Pipeline Execution Learning | sdw-retro-autonomous-candidate-generation-and-pipeline-learning |
-| 51 | 00080 | 00080-us-97-always-carry-the-scm-closing-refe | Always carry the SCM closing reference for specs imported from a provider (incl. cross-repo items) | us-97-always-carry-the-scm-closing-refe |
-| 52 | 00081 | 00081-us-99-sdw-run-reviewer-prompt-does-not | sdw-run: reviewer prompt does not enumerate allowed finding severities; review submit rejects nitpick | us-99-sdw-run-reviewer-prompt-does-not |
-| 53 | 00082 | 00082-us-100-sdw-spec-index-specs-md-round-tr | sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) | us-100-sdw-spec-index-specs-md-round-tr |
-| 54 | 00085 | 00085-us-105-feat-llm-model-configuration-per | feat: llm model configuration per agent role (llmConfig) | us-105-feat-llm-model-configuration-per |
-| 55 | 00086 | 00086-skill-evals | Skill Evals — Per-Skill Evaluation Cases and Validation Gate | skill-evals |
-| 56 | 00087 | 00087-repair-skill-eval-gate | Repair Skill-Eval Gate and Eval Content Defects | repair-skill-eval-gate |
-| 57 | 00088 | 00088-llm-model-canonical-validation | LLM Model Canonical-Name Validation | llm-model-canonical-validation |
-| 58 | 00089 | 00089-us-114-feat-product-constitution-option | feat: product constitution — optional auto-maintained current-state document (sdw-project skill) | us-114-feat-product-constitution-option |
+| 16 | 00025 | 00025-sdw-code-review-skill | SDW Code Review Skill — Deep Working Directory Code Review, Actionable Fix Planning, and Orchestrator Delegation | review-quality |
+| 17 | 00026 | 00026-ensure-hybrid-mode-compatiblity | Ensure Hybrid Mode Compatibility — Global and Local Skills Resolution | packaging |
+| 18 | 00027 | 00027-llm-judge-conformance-scoring | LLM-Judge Conformance Scoring | general |
+| 19 | 00028 | 00028-sdw-orch-sequential-subagent-implementation | SDW Orchestrator Sequential Subagent Implementation Dispatch | sdw-run |
+| 20 | 00029 | 00029-sdw-orch-sandboxed-execution | SDW Orchestrator Sandboxed Execution and Plan-Only Dry Run | sdw-run |
+| 21 | 00032 | 00032-sdw-fixer-skill | SDW Fixer Skill — Shared Findings Intake, Context-Aware Remediation, and Result Reporting | sdw-fixer |
+| 22 | 00034 | 00034-sdw-memory-skill | SDW Memory Skill — Central Knowledge Wrapper with Pluggable Store Backends | sdw-memory |
+| 23 | 00036 | 00036-sdw-changelog-delivery-records | SDW Changelog Delivery Records | sdw-changelog |
+| 24 | 00037 | 00037-sdw-run-retrospective-candidates | SDW Run Retrospective Candidates | sdw-run |
+| 25 | 00038 | 00038-sdw-spec-drift-repair | SDW Spec Drift Repair | sdw-spec |
+| 26 | 00039 | 00039-sdw-batch-skill | SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs | sdw-batch |
+| 27 | 00040 | 00040-sdw-branching-strategy | SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync | general |
+| 28 | 00041 | 00041-us-20-versioned-spec-files-for-creation | Versioned spec files for creation, editing, and drift repair | general |
+| 29 | 00042 | 00042-us-18-reduce-repeated-full-test-suite-r | Reduce repeated full test suite runs during task implementation | general |
+| 30 | 00044 | 00044-us-16-add-gitattributes-and-per-task-sa | Add .gitattributes and per-task save in sdw-orch DAG | sdw-run |
+| 31 | 00045 | 00045-sdw-retro-auto-run | Automatic Retrospective After Delivery and Operational-Slip Detection | sdw-retro |
+| 32 | 00046 | 00046-sdw-batch-retro-followup | Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates | sdw-batch |
+| 33 | 00047 | 00047-sdw-retro-session-discovery | Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives | sdw-retro |
+| 34 | 00048 | 00048-sdw-retro-signal-precision | Transcript Signal Precision — Command Shape and Repeated Invocation Matching | sdw-retro |
+| 35 | 00049 | 00049-sdw-retro-agnostic-discovery | Agent-Agnostic Transcript Discovery — Environment Facts and Bounded Search | sdw-retro |
+| 36 | 00050 | 00050-sdw-ship-pr-native-pre-pr-enforcement-ga | sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations | sdw-ship-pr |
+| 37 | 00051 | 00051-issue-linkage-imported-scm-issues-close- | issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id | scm |
+| 38 | 00059 | 00059-sdw-ship-pr-review-thread-fidelity | SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer Input | sdw-ship-pr |
+| 39 | 00063 | 00063-orchestrator-checkpoint-commits-must-ver | Orchestrator checkpoint commits must verify the run branch | general |
+| 40 | 00069 | 00069-dag-planning-must-not-invent-target-files | DAG planning must not invent target files | general |
+| 41 | 00070 | 00070-rename-sdw-orch-to-sdw-run | Rename the sdw-orch skill to sdw-run | sdw-run |
+| 42 | 00071 | 00071-us-81-sdw-run-sync-spec-state-in-the-de | sdw-run: sync spec state in the delivery commit, then ship/converge/merge autonomously on success | sdw-run |
+| 43 | 00072 | 00072-specification-priority-ordering-validate | Specification priority ordering: validated priority frontmatter, registry column, and deterministic list ordering | general |
+| 44 | 00073 | 00073-test-implementation-agent-segregation | Test and Implementation Agent Segregation in Orchestrator Dispatch | general |
+| 45 | 00074 | 00074-enable-testing-features-config-flag | Configurable Testing Features Toggle to Enable or Disable Test Generation, Execution, and Subagent Segregation | general |
+| 46 | 00075 | 00075-fresh-context-subagent-judge | Fresh-Context Subagent Judge for Qualitative Conformance and Code Quality Evaluation | general |
+| 47 | 00076 | 00076-fresh-context-subagent-code-review-fix-loop | Fresh-Context Subagent Code Review and Local Autonomous Fix Loop | general |
+| 48 | 00077 | 00077-sdw-spec-bugfix-type-and-router-intent | Bugfix Specification Type and Router Intent Support | sdw-spec |
+| 49 | 00078 | 00078-sdw-harness-adapters-and-agent-agnostic-dispatch | SDW Harness Adapters and Agent-Agnostic Subagent Dispatch | general |
+| 50 | 00079 | 00079-sdw-retro-autonomous-candidate-generation-and-pipeline-learning | SDW Retro Autonomous Candidate Generation and Pipeline Execution Learning | sdw-retro |
+| 51 | 00080 | 00080-us-97-always-carry-the-scm-closing-refe | Always carry the SCM closing reference for specs imported from a provider (incl. cross-repo items) | scm |
+| 52 | 00081 | 00081-us-99-sdw-run-reviewer-prompt-does-not | sdw-run: reviewer prompt does not enumerate allowed finding severities; review submit rejects nitpick | sdw-run |
+| 53 | 00082 | 00082-us-100-sdw-spec-index-specs-md-round-tr | sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) | sdw-spec |
+| 54 | 00085 | 00085-us-105-feat-llm-model-configuration-per | feat: llm model configuration per agent role (llmConfig) | general |
+| 55 | 00086 | 00086-skill-evals | Skill Evals — Per-Skill Evaluation Cases and Validation Gate | general |
+| 56 | 00087 | 00087-repair-skill-eval-gate | Repair Skill-Eval Gate and Eval Content Defects | general |
+| 57 | 00088 | 00088-llm-model-canonical-validation | LLM Model Canonical-Name Validation | general |
+| 58 | 00089 | 00089-us-114-feat-product-constitution-option | feat: product constitution — optional auto-maintained current-state document (sdw-project skill) | sdw-project |
 <!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-agent-entrypoints.md b/.sdw/specs/constitution/area-agent-entrypoints.md
new file mode 100644
index 0000000..0e42c22
--- /dev/null
+++ b/.sdw/specs/constitution/area-agent-entrypoints.md
@@ -0,0 +1,36 @@
+# Area — agent-entrypoints
+<!-- sdw-constitution:managed area:agent-entrypoints -->
+## Current state
+
+<!-- sdw-constitution:agent-state area:agent-entrypoints -->
+<!-- synthesized-through: 7 -->
+`agent-entrypoints` is the always-loaded front door of SDW: `sdw-router` routes each
+prompt to the one skill it needs, and `sdw-rules` supplies the product rules every skill
+applies.
+
+- `sdw-router` scans the canonical `skills/` tree and installed `.agents/skills/`
+  skills, then matches prompt intent against its deterministic dispatch table instead of
+  loading every skill into context.
+- Routing follows progressive disclosure: the router itself stays a compact Tier 1
+  skill, and only the matched skill body is loaded and executed for the request.
+- Local project skills take priority over globally installed copies when a skill exists
+  in both places, so a consumer workspace overrides shared installations.
+- `sdw-rules` is the canonical source for planning before unsolicited change, explicit
+  authorization and interaction modes, simplicity, surgical scope enclosure, empirical
+  verification, and product guarantees.
+- Every product skill references `sdw-rules` rather than restating the rules, and the
+  `doctor` subcommand audits skill line budgets and those cross-references.
+- `sdw-rules audit-spec` scans a specification for scope creep and speculative
+  abstraction, and `log-trap` records a verified trap through `sdw-memory`.
+- The router routing matrix and routing table carry the constitution intent for
+  `sdw-project` alongside the other skill dispatch rows, so project-rollup requests
+  reach the owning skill directly.
+<!-- /sdw-constitution:agent-state -->
+
+## Delivered features
+
+| Prefix | Feature |
+|---|---|
+| 00003 | SDW Router Autoload Skill |
+| 00008 | SDW Rules Shared Skill — Simplicity, Scope Enclosure, and Anti-Overengineering |
+<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-dag-planning-must-not-invent-target-files.md b/.sdw/specs/constitution/area-dag-planning-must-not-invent-target-files.md
deleted file mode 100644
index bd2ed9a..0000000
--- a/.sdw/specs/constitution/area-dag-planning-must-not-invent-target-files.md
+++ /dev/null
@@ -1,18 +0,0 @@
-# Area — dag-planning-must-not-invent-target-files
-<!-- sdw-constitution:managed area:dag-planning-must-not-invent-target-files -->
-## Current state
-
-DAG planning must never invent a target file that does not exist in the repository, and must refuse a synthesized slice before dispatching work.
-
-`generateRefinementBlueprint` falls back to `skills/${slug}/scripts/${slug}.cjs` when a specification names no path and its slug is not one of the known buckets. That path is a fabrication: it does not exist, no task can satisfy it, and the worker either creates a nonsense file or stops for a fence change. In batch `batch-1792765277156` the planner produced that path for 00033 (task-1), 00065 (task-1), and 00066 (task-1), and 00064 in an earlier attempt, so every one of those runs needed a manual fence correction from the host. The defect is already recorded twice in memory (`dag-planner-invents-slug-shaped-target-file`, `derived-dag-target-files-fall-back-to-slug-template`) and keeps recurring.
-
-### Design Intent
-
-A plan is a promise that the named files can carry the work. A synthesized path cannot be verified, cannot be reviewed, and cannot be trusted, so the planner must draw from the repository's real files, from paths the specification names explicitly, or refuse with an actionable message. Refusal is cheaper than a wasted dispatch round.
-
-## Delivered by
-
-| Prefix | Slug |
-|---|---|
-| 00069 | 00069-dag-planning-must-not-invent-target-files |
-<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-enable-testing-features-config-flag.md b/.sdw/specs/constitution/area-enable-testing-features-config-flag.md
deleted file mode 100644
index a9ce28d..0000000
--- a/.sdw/specs/constitution/area-enable-testing-features-config-flag.md
+++ /dev/null
@@ -1,25 +0,0 @@
-# Area — enable-testing-features-config-flag
-<!-- sdw-constitution:managed area:enable-testing-features-config-flag -->
-## Current state
-
-In many software development contexts, projects are lightweight, prototyping-focused, or script-based where dedicated test suites, automated unit test generation, and segregated test-author subagents introduce unnecessary token overhead, execution latency, and workflow complexity. Previously, Spec 00073 introduced mandatory test authoring segregation (`segregateTests: true` by default), and pre-PR gates enforced test suite runs whenever test commands or `runAllTests` were present.
-
-This specification introduces a global master configuration flag `enableTestingFeatures` in `.sdw/config.json`, defaulting to `false`. When disabled (`enableTestingFeatures: false`), the workflow skips all testing-related activities across all stages:
-1. In Step 2 (Refinement), test plan authoring and test target file requirements are omitted.
-2. In Step 3 (DAG Planning), test author tasks (`role: 'test_author'`) and test segregation pairs are not generated. Direct single implementation tasks are produced instead. Implementation prompts instruct workers to deliver acceptance criteria directly without referring to immutable test suites.
-3. In Step 4 (Implementation & Integrated Tree Verification), test suite execution is skipped and recorded as skipped in the run state.
-4. In Step 7 (Code Review) and `sdw-code-review`, review findings do not prescribe re-running test suites.
-5. In Step 8 (Delivery & Pre-PR Verification) and `sdw-ship-pr`, pre-PR test suite gates and post-PR review-fix test execution loops are skipped, recording `skipped` on the pre-PR verification board.
-
-When explicitly enabled (`enableTestingFeatures: true`), the system restores full test generation, test-author agent segregation, and test execution verification gates.
-
-### Design Intent
-
-Provide ultimate workflow adaptability and simplicity for simple, lean, or prototype projects. A developer building a utility script, document generator, or small internal tool should not be burdened with subagent test segregation or mandatory test suites. The default `enableTestingFeatures: false` ensures that the default workflow remains fast, lightweight, and focused purely on implementation, while projects requiring rigorous test guarantees can opt in via `enableTestingFeatures: true`.
-
-## Delivered by
-
-| Prefix | Slug |
-|---|---|
-| 00074 | 00074-enable-testing-features-config-flag |
-<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-ensure-hybrid-mode-compatiblity.md b/.sdw/specs/constitution/area-ensure-hybrid-mode-compatiblity.md
deleted file mode 100644
index a991432..0000000
--- a/.sdw/specs/constitution/area-ensure-hybrid-mode-compatiblity.md
+++ /dev/null
@@ -1,23 +0,0 @@
-# Area — ensure-hybrid-mode-compatiblity
-<!-- sdw-constitution:managed area:ensure-hybrid-mode-compatiblity -->
-## Current state
-
-The Spec-Driven Workflow (SDW) framework is strictly agent-agnostic and harness-agnostic. SDW skills (`sdw-router`, `sdw-config`, `sdw-spec`, `sdw-orch`, `sdw-ship-pr`, `sdw-code-review`, etc.) can be deployed across three distinct installation topologies:
-1. **Canonical Development Repository:** `{projectRoot}/skills/`
-2. **Consumer Project-Local Vendoring:** `{projectRoot}/.agents/skills/`
-3. **User-Wide Shared Installation (Hybrid Mode):** `$HOME/.agents/skills/` (shared centrally across all repositories on a developer workstation)
-
-In **Hybrid Mode**, skills are installed once globally under `$HOME/.agents/skills/` to eliminate per-repository duplication and ease updates, while each consumer project strictly maintains its own isolated `.sdw/` configuration directory (`.sdw/config.json`, `.sdw/config.schema.json`, `.sdw/directory-structure.md`, `.sdw/specs/`, and `.sdw/state/`).
-
-This specification establishes dynamic, deterministic path resolution for SDW skills across local and global environments. It introduces the `{skillsRoot}` path token in configuration and runtime environments, defines the deterministic discovery precedence for cross-skill references, updates `sdw-router` discovery, enhances `sdw-config check` and `sdw-config init` for hybrid workflows, and standardizes consumer `AGENTS.md` instructions for autoloading `sdw-router` without hardcoded OS paths.
-
-### Design Intent
-
-Eliminates the rigid assumption that SDW skills must reside in the immediate workspace working directory (`skills/` or `.agents/skills/`). By providing a lightweight, zero-dependency resolution helper that dynamically locates the active skills root, skills can execute from a shared global directory (`$HOME/.agents/skills/`) or local workspace while preserving complete configuration isolation inside each project's `.sdw/` directory.
-
-## Delivered by
-
-| Prefix | Slug |
-|---|---|
-| 00026 | 00026-ensure-hybrid-mode-compatiblity |
-<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-fresh-context-subagent-code-review-fix-loop.md b/.sdw/specs/constitution/area-fresh-context-subagent-code-review-fix-loop.md
deleted file mode 100644
index 2be2cd9..0000000
--- a/.sdw/specs/constitution/area-fresh-context-subagent-code-review-fix-loop.md
+++ /dev/null
@@ -1,24 +0,0 @@
-# Area — fresh-context-subagent-code-review-fix-loop
-<!-- sdw-constitution:managed area:fresh-context-subagent-code-review-fix-loop -->
-## Current state
-
-In the Spec-Driven Workflow orchestrator (`sdw-run`), Step 7 (Code Review) evaluates code changes following task implementation (Step 4), conformance scoring judge evaluation (Step 5), and the delivery commit (Step 6). Currently, Step 7 executes shallow static regex checks via `sdw_code_review.cjs` synchronously inside the orchestrator process, coupled with an automated fix loop limited to basic regex replacements. This approach introduces two critical deficiencies: first, the host orchestrator session accumulates extensive conversation turns, implementation reasoning, and confirmation bias from earlier steps; second, regex-based linters cannot evaluate semantic correctness, architectural regressions, edge-case vulnerabilities, or holistic adherence to repository standards.
-
-This specification introduces a dedicated, fresh-context subagent code reviewer and an autonomous local review-and-fix loop for Step 7. When `codeReview.mode` is set to `"subagent"` (the default), the orchestrator pauses execution and emits a structured dispatch envelope for a newly spawned reviewer subagent. The reviewer executes in an isolated conversation context without inheriting the implementer's or judge's conversation transcript. The reviewer is granted strictly read-only access to the codebase and is prohibited from making file or git mutations.
-
-Both the reviewer and the fixer subagents are strictly injected with the project's authoritative context: repository instruction files (such as `AGENTS.md` or configured project instructions), relevant anti-pattern traps and decisions retrieved via `sdw-memory`, and `sdw-rules` simplicity directives. Every dispatched worker must respect and comply with these enforced business rules, guardrails, and architectural invariants.
-
-Following the review policy of `.github/agentic-code-reviewers-prompt.md`, the reviewer subagent aggregates all occurrences of the same underlying defect class into a single finding thread rather than producing duplicate issues across multiple files. Each finding provides the primary `file:line` anchor, concrete failing evidence, a minimal proposed fix diff, and an aggregated list of all secondary `otherLocations`.
-
-If the reviewer subagent discovers blocking findings, the orchestrator initiates an autonomous local fix loop (analogous to the post-PR review convergence loop in `sdw-ship-pr`, but operating locally on the working tree before PR preparation in Step 8). Remediation is dispatched to a completely separate, context-fresh fixer subagent. To enforce surgical scope enclosure, the fixer subagent is granted write access exclusively to the target files identified in the review findings and verified sibling locations; modifications outside this designated scope fence are strictly prohibited. Once the fixer applies surgical patches and confirms verification commands pass, the orchestrator records a scoped conventional commit, and dispatches a fresh reviewer subagent with clean context to re-evaluate the updated diff. The loop repeats until all blocking findings are resolved or until a configurable iteration ceiling (defaulting to 5 runs) is reached.
-
-### Design Intent
-
-Establish an impartial, rigorous code review and remediation gate between implementation scoring and PR creation. By isolating each review and fix run into a fresh subagent with clean context, the system eliminates transcript pollution and reviewer self-approval bias. Enforcing read-only access for the reviewer and scoped write-only access for the fixer ensures safe, deterministic execution. Requiring defect-class aggregation mirrors production PR review standards, eliminating duplicate chatter and focusing remediation on root causes. Injecting project memory, traps, and repository instructions (`AGENTS.md`, `sdw-rules`, `sdw-memory`) guarantees that all fixes strictly honor repository guardrails, architectural simplicity, and business invariants before PR preparation.
-
-## Delivered by
-
-| Prefix | Slug |
-|---|---|
-| 00076 | 00076-fresh-context-subagent-code-review-fix-loop |
-<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-fresh-context-subagent-judge.md b/.sdw/specs/constitution/area-fresh-context-subagent-judge.md
deleted file mode 100644
index 7dcd4ec..0000000
--- a/.sdw/specs/constitution/area-fresh-context-subagent-judge.md
+++ /dev/null
@@ -1,29 +0,0 @@
-# Area — fresh-context-subagent-judge
-<!-- sdw-constitution:managed area:fresh-context-subagent-judge -->
-## Current state
-
-In Step 5 of the Spec-Driven Workflow orchestrator (`sdw-run`), conformance scoring evaluates whether the implemented codebase satisfies specification acceptance criteria. When an external CLI command (`scoring.judgeCommand`) is not configured, the orchestrator currently transitions to an `awaiting_judgment` pause state, leaving the evaluation to the host agent (the orchestrator itself). This creates self-grading bias and context pollution, as the host agent has already accumulated turn history, implementation decisions, and potential confirmation bias from prior steps. Furthermore, simple heuristic regex or line-matching checks fail to evaluate holistic code quality, architectural elegance, and idiomatic adherence.
-
-This specification introduces a dedicated fresh-context subagent judge for Step 5. When `scoring.judgeCommand` is absent and `scoring.judgeMode` is set to `"subagent"` (the default), the orchestrator generates a fenced evaluation bundle and emits a structured subagent dispatch envelope for a newly spawned judge agent. The judge subagent executes in a completely clean conversation turn without inheriting the implementer's turn transcript. To ensure that the fresh-context worker has full access to repository standards, the prompt and envelope explicitly cite the self-owned skills harness, including `sdw-rules` (`skills/sdw-rules/SKILL.md` or `.agents/skills/sdw-rules/SKILL.md`) and its simplicity and anti-pattern references.
-
-The judge subagent conducts an in-depth qualitative evaluation, analyzing:
-1. Strict Acceptance Criteria verification against actual diff and touched files.
-2. Code quality, correctness, and implementation soundness.
-3. Best practices, idioms, and design consistency.
-4. Performance and unnecessary computational overhead.
-5. Redundancy, duplicated logic, and repeated function calls.
-6. Simplicity and anti-overengineering (enforcing YAGNI; flagging excessive abstractions or single-use patterns per `sdw-rules`).
-7. File organization and modular structure.
-
-The judge writes a structured verdict JSON with per-criterion verification verdicts, an overall conformance score (0-10), and qualitative assessment findings. The orchestrator ingests the verdict via `sdw-run score submit` and advances the workflow.
-
-### Design Intent
-
-Eliminate moral hazard and self-grading bias while introducing comprehensive qualitative code analysis. An agent that just wrote or orchestrated code cannot objectively judge its own work. Delegating evaluation to a fresh-context subagent ensures true impartial assessment. By explicitly referencing the `sdw-rules` harness in subtask envelopes and prompts, the system guarantees that all dispatched workers have immediate access to project standards, ensuring that code delivered through SDW is not only functional according to acceptance criteria, but also clean, efficient, maintainable, and aligned with `sdw-rules` simplicity principles.
-
-## Delivered by
-
-| Prefix | Slug |
-|---|---|
-| 00075 | 00075-fresh-context-subagent-judge |
-<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-general.md b/.sdw/specs/constitution/area-general.md
new file mode 100644
index 0000000..845a30b
--- /dev/null
+++ b/.sdw/specs/constitution/area-general.md
@@ -0,0 +1,68 @@
+# Area — general
+<!-- sdw-constitution:managed area:general -->
+## Current state
+
+<!-- sdw-constitution:agent-state area:general -->
+<!-- synthesized-through: 57 -->
+`general` collects cross-cutting execution controls that no single `sdw-*` skill token
+owns: branching, specification metadata, test discipline, quality evaluation, harness
+dispatch, and model configuration.
+
+- Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and
+  environment-lane repositories, with post-merge synchronization keeping the work branch
+  current after a pull request merges.
+- Specification revisions are versioned files: the numeric prefix and slug stay stable
+  while a `v-NN` token versions each revision, and the registry points at the latest
+  version.
+- Specification priority is validated frontmatter projected into a registry column, so
+  `list` ordering answers which specification comes next deterministically.
+- During implementation, focused checks for the touched files replace repeated
+  full-suite runs; the full suite runs at the gates that require it, keeping evidence
+  honest without burning tokens.
+- Checkpoint commits verify the checked-out branch equals the run feature branch
+  recorded in run state before committing, so accepted task work cannot land on the
+  wrong branch when a shared checkout switches.
+- DAG planning refuses to invent target files: a synthesized slice naming a path that
+  does not exist in the repository is rejected before dispatch instead of sending a
+  worker to create a nonsense file.
+- Test and implementation work are segregated into separate context-fenced subagents
+  with non-overlapping scope fences when testing features are enabled, and
+  `enableTestingFeatures` turns test generation, execution gates, and segregation off
+  together for lightweight projects.
+- Step 5 conformance scoring uses an LLM judge fenced to acceptance criteria plus diff,
+  with fresh-context subagent judging as the default mode and an external judge command
+  or host judging selectable; Step 7 review likewise runs as a fresh-context subagent
+  with a local autonomous fix loop.
+- Harness adapters make subagent dispatch agent-agnostic: environment facts drive spawn,
+  prompt delivery, and report collection across OpenCode, Claude Code, Cursor,
+  Antigravity, and plain terminal CLIs while core state stays in portable files.
+- `llmConfig` selects model, provider, and effort per agent role (orchestration,
+  implementation, judging, review, fixing, shipping, retro, refinement, and test
+  authoring), with canonical model validation through `sdw-config check` against the
+  harness catalog and `current` valid for every role as the inheriting default.
+- Skill evals give every product skill executable invocation cases: a deterministic
+  validator checks eval files and case content, and the packaging gate calls that
+  validator so a missing or malformed eval cannot pass verification.
+<!-- /sdw-constitution:agent-state -->
+
+## Delivered features
+
+| Prefix | Feature |
+|---|---|
+| 00027 | LLM-Judge Conformance Scoring |
+| 00040 | SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync |
+| 00041 | Versioned spec files for creation, editing, and drift repair |
+| 00042 | Reduce repeated full test suite runs during task implementation |
+| 00063 | Orchestrator checkpoint commits must verify the run branch |
+| 00069 | DAG planning must not invent target files |
+| 00072 | Specification priority ordering: validated priority frontmatter, registry column, and deterministic list ordering |
+| 00073 | Test and Implementation Agent Segregation in Orchestrator Dispatch |
+| 00074 | Configurable Testing Features Toggle to Enable or Disable Test Generation, Execution, and Subagent Segregation |
+| 00075 | Fresh-Context Subagent Judge for Qualitative Conformance and Code Quality Evaluation |
+| 00076 | Fresh-Context Subagent Code Review and Local Autonomous Fix Loop |
+| 00078 | SDW Harness Adapters and Agent-Agnostic Subagent Dispatch |
+| 00085 | feat: llm model configuration per agent role (llmConfig) |
+| 00086 | Skill Evals — Per-Skill Evaluation Cases and Validation Gate |
+| 00087 | Repair Skill-Eval Gate and Eval Content Defects |
+| 00088 | LLM Model Canonical-Name Validation |
+<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-github-actions-integration.md b/.sdw/specs/constitution/area-github-actions-integration.md
deleted file mode 100644
index fe95f3e..0000000
--- a/.sdw/specs/constitution/area-github-actions-integration.md
+++ /dev/null
@@ -1,24 +0,0 @@
-# Area — github-actions-integration
-<!-- sdw-constitution:managed area:github-actions-integration -->
-## Current state
-
-The repository currently ships no `.github/` automation: pull requests receive no automated specification validation, no test gate, no review enforcement, and version tags publish nothing. This specification establishes the repository's GitHub Actions integration as three workflow files plus one review prompt asset, adapted from the proven `workflow-skills` project examples (`.github/workflows/ci.yml`, `agentic-code-review.yml`, `deploy-site.yml`).
-
-1. **Continuous Integration (`.github/workflows/ci.yml`)**: triggers on pull requests and on pushes to the default branch. Runs Node.js 22, validates every specification in `.sdw/specs/` in authoring mode, executes `npm test`, and runs the skill packaging verification script once it exists (spec 006).
-2. **Agentic Code Review (`.github/workflows/agentic-code-review.yml`)**: triggers on pull request lifecycle events and manual dispatch. Runs the external `agentic-code-reviewers` runner against the pull request diff with an engine, model, and variant selected through repository Variables (defaults documented in the workflow), posts findings as review comments, and blocks merge while unresolved review threads exist. When no engine credential secret is configured (fork pull requests, fresh clones), the workflow skips with a notice instead of failing.
-3. **Release and Distribution (`.github/workflows/release.yml`)**: triggers on semantic version tags (`v*.*.*`) and manual dispatch. Repeats validation, tests, and packaging verification, then publishes the repository tag for discovery through the open `npx skills` ecosystem (`vercel-labs/skills` / skills.sh). No build output is produced: distributed skills are the plain Markdown and Node.js files in the repository, keeping distribution vendor-neutral.
-
-Additionally, `.github/agentic-code-reviewers-prompt.md` encodes the SDW-specific review contract (EARS conformance, three-tier skill budgets, agent agnosticism, breaking-changes policy, and the no-unrequested-commit rule) as the custom prompt for the reviewer's Custom stack.
-
-Ownership boundary: this specification owns all `.github/workflows/` YAML files and the review prompt asset; spec 006 retains ownership of the packaging format and the `scripts/verify_skills.cjs` verification helper that the workflows invoke.
-
-### Design Intent
-
-Reuse the battle-tested workflow shapes from `workflow-skills` (validated on a public repository) while stripping project-specific machinery that SDW does not need, such as the GitHub Pages catalog deployment. Workflow logic delegates to deterministic Node.js scripts already owned by the repository instead of embedding logic in YAML, keeping the automation agent- and harness-agnostic per AGENTS.md rule 5. The review engine stays configurable through repository Variables so no workflow hard-codes a vendor model, and credential-less environments degrade gracefully rather than blocking contributors.
-
-## Delivered by
-
-| Prefix | Slug |
-|---|---|
-| 00011 | 00011-github-actions-integration |
-<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-issue-linkage-imported-scm-issues-close.md b/.sdw/specs/constitution/area-issue-linkage-imported-scm-issues-close.md
deleted file mode 100644
index fa07e72..0000000
--- a/.sdw/specs/constitution/area-issue-linkage-imported-scm-issues-close.md
+++ /dev/null
@@ -1,16 +0,0 @@
-# Area — issue-linkage-imported-scm-issues-close
-<!-- sdw-constitution:managed area:issue-linkage-imported-scm-issues-close -->
-## Current state
-
-`sdw-spec import` already persists the tracker item id (`id`) and provider (`source`) in the specification frontmatter and rejects a second import of the same item. The linkage stops there: `sdw-ship-pr` assembles the pull request body from git context (`buildPrBody` in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`), and that body never names the source item, so merging the pull request leaves the issue open. This specification closes the loop: the imported id is visible in the specification, and every pull request that delivers that specification carries the provider-specific closing keyword.
-
-### Design Intent
-
-A tracker id that is recorded but never referenced downstream is dead metadata. The provider already knows how to close an item when a merged pull request names it, so the product only has to emit the reference in the body it already builds. The change stays provider-agnostic at the call site and confines syntax to one mapping table.
-
-## Delivered by
-
-| Prefix | Slug |
-|---|---|
-| 00051 | 00051-issue-linkage-imported-scm-issues-close- |
-<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-llm-judge-conformance-scoring.md b/.sdw/specs/constitution/area-llm-judge-conformance-scoring.md
deleted file mode 100644
index 43be0e4..0000000
--- a/.sdw/specs/constitution/area-llm-judge-conformance-scoring.md
+++ /dev/null
@@ -1,16 +0,0 @@
-# Area — llm-judge-conformance-scoring
-<!-- sdw-constitution:managed area:llm-judge-conformance-scoring -->
-## Current state
-
-Replace the static evidence-count conformance score formula in sdw-orch Step 5 (score_evaluator.cjs: round(verifiedAcs/totalAcs*10)) with an LLM-judge assessment. The judge runs in its own fenced context containing only the spec acceptance criteria and the generated code diff, never cumulative transcripts. Judge model selection is fully configurable and optional: model name, provider, effort, and API endpoint, all defaulting to the current agent model instance. Include a configurable criticity level from permissive to strict to perfectionist. The judge emits a deterministic 0-10 score plus per-AC verdicts with evidence references. Keep fail-closed behavior (0 ACs scores 0) and the existing scoreMin threshold gate.
-
-### Design Intent
-
-Static evidence counting measures traceability, not correctness: it cannot tell whether the generated code actually satisfies an acceptance criterion. An LLM judge comparing the spec against the generated diff assesses semantic conformance directly. Judge bias is contained by fencing its context to criteria plus diff (never cumulative transcripts), by requiring per-AC verdicts with evidence references that humans and downstream steps can audit, and by making criticity configurable so consumers choose their strictness.
-
-## Delivered by
-
-| Prefix | Slug |
-|---|---|
-| 00027 | 00027-llm-judge-conformance-scoring |
-<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-llm-model-canonical-validation.md b/.sdw/specs/constitution/area-llm-model-canonical-validation.md
deleted file mode 100644
index 7713242..0000000
--- a/.sdw/specs/constitution/area-llm-model-canonical-validation.md
+++ /dev/null
@@ -1,24 +0,0 @@
-# Area — llm-model-canonical-validation
-<!-- sdw-constitution:managed area:llm-model-canonical-validation -->
-## Current state
-
-`llmConfig` accepts any non-empty string as a role model. A request such as "use deepseek 41 at default effort for test and judge" is written into `.sdw/config.json` without checking that `deepseek 41` is a real model ID, so the mistake surfaces later as a silent runtime fallback to `current` or as a dispatch that cannot resolve a model.
-
-The canonical IDs come from the active harness catalog, `opencode models` on this host, which prints one `provider/model` ID per line. `current` is a deliberate default that keeps the host agent's selected model; it must stay valid for every role and must not be looked up in the catalog.
-
-This specification adds a canonical-name check to `sdw-config check`, keeps catalog resolution deterministic and injectable, and states the rule in `sdw-rules` so a model change request validates before it is applied.
-
-It also makes `.sdw/config.schema.json` the single source of configuration defaults: `sdw-config init` and a new `sdw-config sync` populate every key that declares a `default`, while `check` reports absent defaulted keys as warnings and never writes.
-
-### Design Intent
-
-Fail at configuration time, not at dispatch time. Keep the check deterministic for tests and CI by accepting an explicit catalog, shelling out only when that input is absent, and downgrading an unavailable catalog to a warning instead of a hard failure. Never invent model aliases: report the offending value and the catalog source so the operator can pick a real ID.
-
-Keep defaults in one place. A hand-maintained `DEFAULT_CONFIG` table drifts from the schema, so `init` and `sync` derive defaults by walking the schema and only `init --force` or `sync` write them; `check` stays read-only.
-
-## Delivered by
-
-| Prefix | Slug |
-|---|---|
-| 00088 | 00088-llm-model-canonical-validation |
-<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-orchestrator-checkpoint-commits-must-ver.md b/.sdw/specs/constitution/area-orchestrator-checkpoint-commits-must-ver.md
deleted file mode 100644
index d5ace8c..0000000
--- a/.sdw/specs/constitution/area-orchestrator-checkpoint-commits-must-ver.md
+++ /dev/null
@@ -1,23 +0,0 @@
-# Area — orchestrator-checkpoint-commits-must-ver
-<!-- sdw-constitution:managed area:orchestrator-checkpoint-commits-must-ver -->
-## Current state
-
-Orchestrator checkpoint commits must verify the run branch before committing.
-
-Today task finish creates the per-task checkpoint commit on whatever branch is checked out. When a second session switches the shared checkout, accepted task work lands on the integration branch instead of the run feature branch, the feature branch stays empty, and Step 5 judges a zero-byte diff.
-
-- When task finish accepts a task, the system shall assert that the checked-out branch equals the run feature branch recorded in run state before creating the checkpoint commit.
-- If the checked-out branch differs from the run branch, then the system shall refuse the commit, leave the task dispatched, and exit non-zero naming both branches and the resume remedy.
-- The system shall record the observed branch, the expected branch, and the refusal reason in steps[4].tasks[taskId].
-- The system shall cover the guard with tests for a matching branch, a mismatched branch, and a detached HEAD.
-
-### Design Intent
-
-Establish deterministic architectural standards, test criteria, and automated verification boundaries for Orchestrator checkpoint commits must verify the run branch.
-
-## Delivered by
-
-| Prefix | Slug |
-|---|---|
-| 00063 | 00063-orchestrator-checkpoint-commits-must-ver |
-<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-packaging-installer-updater.md b/.sdw/specs/constitution/area-packaging-installer-updater.md
deleted file mode 100644
index 43cdb97..0000000
--- a/.sdw/specs/constitution/area-packaging-installer-updater.md
+++ /dev/null
@@ -1,20 +0,0 @@
-# Area — packaging-installer-updater
-<!-- sdw-constitution:managed area:packaging-installer-updater -->
-## Current state
-
-The Spec-Driven Workflow (SDW) framework provides a lightweight, token-efficient methodology for specification management, project configuration, and orchestrated implementation. This specification establishes packaging verification and portable distribution for SDW skills. Distribution is optional convenience: the repository ships plain Markdown and Node.js files that any agent or harness can consume directly, while the open Vercel Labs `skills` package manager (`npx skills`) provides an additional one-command installation channel. No component may depend on a specific harness, vendor runtime, or IDE.
-
-Distributable skills reside under `skills/<skill-name>/` with standard `SKILL.md` entrypoints and YAML frontmatter. This enables developers and AI agents to discover, install, and update individual or bundled SDW skills (`sdw-config`, `sdw-spec`, `sdw-orch`, `sdw-router`, `sdw-memory`, `sdw-rules`, `sdw-security-checks`) into portable agent customization directories (e.g., `.agents/skills/`) using `npx skills add` and `npx skills update`.
-
-Release stability is provided by a deterministic packaging verification script plus the GitHub Actions workflows defined in spec 011 (github-actions-integration), which run test suites, validate all specifications, and verify skill structure conformance before publishing a tag.
-
-### Design Intent
-
-Implements the minimal packaging and distribution requirements necessary to make SDW skills installable via `npx skills`. By relying directly on the open Vercel Labs `skills` ecosystem rather than introducing custom installer machinery, the architecture avoids overengineering, eliminates unnecessary maintenance overhead, and maintains zero runtime dependencies.
-
-## Delivered by
-
-| Prefix | Slug |
-|---|---|
-| 00006 | 00006-packaging-installer-updater |
-<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-packaging.md b/.sdw/specs/constitution/area-packaging.md
new file mode 100644
index 0000000..1dad080
--- /dev/null
+++ b/.sdw/specs/constitution/area-packaging.md
@@ -0,0 +1,33 @@
+# Area — packaging
+<!-- sdw-constitution:managed area:packaging -->
+## Current state
+
+<!-- sdw-constitution:agent-state area:packaging -->
+<!-- synthesized-through: 17 -->
+`packaging` keeps SDW distributable as plain Markdown and Node.js files, installable
+through several topologies without dependence on any single harness, vendor runtime, or
+IDE.
+
+- The repository ships skills as portable files that any agent or harness can consume
+  directly; distribution is an optional convenience channel, never a runtime dependency.
+- The Vercel Labs `skills` package manager provides an additional one-command
+  installation channel for consumers who prefer managed installation.
+- Skill resolution covers three topologies: the canonical development repository at
+  `{projectRoot}/skills/`, consumer project-local vendoring at
+  `{projectRoot}/.agents/skills/`, and user-wide shared installation under
+  `$HOME/.agents/skills/`.
+- In hybrid mode, skills are installed once globally and resolved across repositories on
+  the workstation, with project-local copies taking priority where both exist.
+- Packaging verification checks that distributed skill trees stay complete and
+  consistent, including per-skill evaluation files validated by the packaging gate.
+- No component depends on a specific harness or vendor runtime: installers and resolvers
+  treat harness-specific locations as deployment facts, not product requirements.
+<!-- /sdw-constitution:agent-state -->
+
+## Delivered features
+
+| Prefix | Feature |
+|---|---|
+| 00006 | Packaging, Distribution, and Vercel Skills Compatibility |
+| 00026 | Ensure Hybrid Mode Compatibility — Global and Local Skills Resolution |
+<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-rename-sdw-implement-to-sdw-orch.md b/.sdw/specs/constitution/area-rename-sdw-implement-to-sdw-orch.md
deleted file mode 100644
index 62df6ff..0000000
--- a/.sdw/specs/constitution/area-rename-sdw-implement-to-sdw-orch.md
+++ /dev/null
@@ -1,18 +0,0 @@
-# Area — rename-sdw-implement-to-sdw-orch
-<!-- sdw-constitution:managed area:rename-sdw-implement-to-sdw-orch -->
-## Current state
-
-The `sdw-implement` orchestrator skill coordinates the end-to-end execution lifecycle of specifications. While "implement" originally reflected task execution, the skill's actual scope is full-pipeline orchestration: specification derivation, grilling decision trees, DAG generation, subagent context fencing, quality conformance scoring, automated code review loops, and pull request preparation.
-
-Renaming the skill to `sdw-orch` (short for `sdw-orchestrator`) aligns the skill's nomenclature with its architectural role. This refactoring includes directory renaming, entrypoint script renaming (`sdw_orch.cjs`), frontmatter alias support (`sdw-orch`, `sdw-orchestrator`, `orch`), and updated test suites. Per AGENTS.md rule 6 (breaking changes encouraged), the old path is removed outright: no wrapper, shim, or dual-support branch is introduced.
-
-### Design Intent
-
-Architectural alignment refactoring for the Spec-Driven Workflow (SDW) initiative. The term "orchestrator" clearly distinguishes top-level workflow coordination from low-level implementation subagents dispatched to write code, avoiding conceptual confusion for agents and human operators.
-
-## Delivered by
-
-| Prefix | Slug |
-|---|---|
-| 00004 | 00004-rename-sdw-implement-to-sdw-orch |
-<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-rename-sdw-orch-to-sdw-run.md b/.sdw/specs/constitution/area-rename-sdw-orch-to-sdw-run.md
deleted file mode 100644
index 10ea19f..0000000
--- a/.sdw/specs/constitution/area-rename-sdw-orch-to-sdw-run.md
+++ /dev/null
@@ -1,18 +0,0 @@
-# Area — rename-sdw-orch-to-sdw-run
-<!-- sdw-constitution:managed area:rename-sdw-orch-to-sdw-run -->
-## Current state
-
-The skill that drives one specification through the 8-step pipeline is named `sdw-orch`, a contraction of "orchestrator". Everything around it already speaks in runs: `run` is the entry subcommand, `--run-id` and `runId` identify an execution, the state file is `.sdw/state/{runId}.state.json`, `resume` continues a run, and `.sdw/sandbox/{runId}/` holds its clone. The skill folder and its entry script are the only surfaces that say "orch".
-
-The rename is mechanical but wide: 64 live files and 511 matching lines (613 mentions) of `sdw-orch`, `sdw_orch`, or `sdwOrch`, of which 242 lines are in tests. It touches the skill directory, the entry script, module require paths, invocation names, log prefixes, error messages, the router routing table, the doctor expected-skill lists, batch delegation, the DAG fallback bucket, config schema descriptions, the package entry, root documentation, and seven test file names. Historical specifications (43 files, 318 occurrences) and the changelog (2) keep the old name because they record what was true when they were written.
-
-### Design Intent
-
-A tool name should describe what a user does with it. `sdw-run` reads as the action, sorts beside `sdw-rules`, `sdw-router`, and `sdw-spec`, and needs no glossary entry to decode. The product already pays for the current name twice: every delegation line carries a three-word path, and the `orch` shorthand collides with shell verbs and is mistyped in ad-hoc requests. This phase allows breaking renames, so the old name is removed outright rather than aliased.
-
-## Delivered by
-
-| Prefix | Slug |
-|---|---|
-| 00070 | 00070-rename-sdw-orch-to-sdw-run |
-<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-repair-skill-eval-gate.md b/.sdw/specs/constitution/area-repair-skill-eval-gate.md
deleted file mode 100644
index 39ac5df..0000000
--- a/.sdw/specs/constitution/area-repair-skill-eval-gate.md
+++ /dev/null
@@ -1,20 +0,0 @@
-# Area — repair-skill-eval-gate
-<!-- sdw-constitution:managed area:repair-skill-eval-gate -->
-## Current state
-
-Spec 00086 delivered per-skill eval files, a deterministic validator, and a packaging gate, but its review and retro recorded defects that leave the gate weaker than the contract it claims to enforce.
-
-The exported `verifySkills()` function never calls the eval validator, so programmatic callers that gate packaging, including the repository's own packaging tests, still return `ok: true` for a tree with a missing or malformed eval file. The validator does not require an eval case prompt to name its skill, so 14 of 28 authored cases cannot be traced to a real invocation. Several second cases carry assertions that their prompt cannot trigger, so those cases cannot be scored against their own scenario. The id gate is stricter than the wording of AC6 and the stricter rule is documented only in a reference file. Separately, `score submit` measures judge freshness by wall-clock time since dispatch, so a valid verdict is zeroed when the judge waits on a provider quota before writing it.
-
-This specification repairs the gate placement, tightens eval authoring rules in the validator, corrects the drifted cases, states the id rule once, and makes judge freshness depend on the verdict file rather than elapsed time.
-
-### Design Intent
-
-Keep one deterministic gate per rule. A rule that matters for packaging belongs in the exported verification API, not only in a CLI branch. A rule that matters for eval content belongs in the validator, so hand-authored content cannot drift again without a failing test. Judge freshness is a property of the verdict artifact, not of how long a provider throttled the subagent.
-
-## Delivered by
-
-| Prefix | Slug |
-|---|---|
-| 00087 | 00087-repair-skill-eval-gate |
-<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-review-quality.md b/.sdw/specs/constitution/area-review-quality.md
new file mode 100644
index 0000000..bf326b0
--- /dev/null
+++ b/.sdw/specs/constitution/area-review-quality.md
@@ -0,0 +1,38 @@
+# Area — review-quality
+<!-- sdw-constitution:managed area:review-quality -->
+## Current state
+
+<!-- sdw-constitution:agent-state area:review-quality -->
+<!-- synthesized-through: 16 -->
+`review-quality` is `sdw-code-review`, the standalone deep reviewer for committed and
+uncommitted working-tree changes against an auto-detected base branch.
+
+- `run` resolves its base from explicit `--base`, configured `baseBranch`, the tracking
+  remote, local `main`/`master`, or a merge-base fallback, and inventories committed
+  plus staged, unstaged, and untracked files.
+- The deterministic scan flags debugger statements, unresolved TODOs, secret leaks,
+  Python in `skills/`, unrequested markers, and oversized diffs, each with a stable
+  `CR-001`-style id, severity, `file:line`, rule citation, and fix plan.
+- The Markdown report is an executable fix plan, and the JSON result carries `passed`,
+  error, warning, and suggestion counts plus the findings list for orchestrator
+  consumption.
+- `fix` applies surgical automatic fixes up to a configurable iteration ceiling (default
+  3) and records residual findings when the ceiling is reached with blocking findings
+  open.
+- `run --dry-run` reviews and reports without applying fixes; `--json` selects
+  machine-readable output for pipeline callers.
+- Under `sdw-run` Step 7, a fresh-context subagent or CLI runner executes the review,
+  and the orchestrator advances only when blocking findings reach zero or the ceiling
+  records its residual.
+- `doctor` validates skill integrity, git availability, and configuration readability
+  before a caller depends on the review result.
+- Reviewer and fixer stay separate roles: `sdw-code-review` reports, `sdw-fixer`
+  remediates, and neither approves its own output.
+<!-- /sdw-constitution:agent-state -->
+
+## Delivered features
+
+| Prefix | Feature |
+|---|---|
+| 00025 | SDW Code Review Skill — Deep Working Directory Code Review, Actionable Fix Planning, and Orchestrator Delegation |
+<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-scm-provider-selection.md b/.sdw/specs/constitution/area-scm-provider-selection.md
deleted file mode 100644
index 417d298..0000000
--- a/.sdw/specs/constitution/area-scm-provider-selection.md
+++ /dev/null
@@ -1,31 +0,0 @@
-# Area — scm-provider-selection
-<!-- sdw-constitution:managed area:scm-provider-selection -->
-## Current state
-
-SCM integration in SDW is currently implicit and permissive. `.sdw/config.json` carries a single `scmCodeReviewEnabled` boolean, `skills/sdw-spec/scripts/scm_provider_contract.cjs` exposes a `createScmProvider(providerName)` factory that accepts several aliases (`gh`, `az`, `azure-devops`, `azure_devops`), and `sdw-orch` step 8 enables PR polling from the boolean alone. Nothing prevents an agent from reaching for whichever CLI happens to exist on the machine, and nothing declares which SCM the operator actually wants to use.
-
-This specification introduces the explicit provider selector `scmProvider` in `.sdw/config.json`:
-
-```json
-{
-  "scmProvider": "none",
-  "scmCodeReviewEnabled": false
-}
-```
-
-- `none` (default): SCM integration is disabled. Every SCM-dependent operation is skipped or ignored where applicable, and the skip is reported to the user. The workflow proceeds with local-only behavior; no CLI is probed for execution beyond the capability report.
-- `ado`: only the Azure DevOps implementation of the unified SCM contract is used, exclusively through the `az` CLI — importing and fetching issues/user stories (`az boards`) and polling pull request review comments (`az repos`). The `gh` CLI is never invoked.
-- `github`: only the GitHub implementation is used, exclusively through the `gh` CLI — importing and loading specifications from issues and querying pull request results. The `az` CLI is never invoked.
-
-The orchestrator (`sdw-orch`) resolves the provider at run start, honors it in step 8 PR/review polling, and records the resolution in run state. Preconditions are checked before any SCM call: the CLI must be installed and authenticated. When the configured provider is unavailable, the system reports an actionable error to the user and never installs, authenticates, reconfigures, auto-replaces, or auto-fixes anything, and never falls back to the other provider.
-
-### Design Intent
-
-Make SCM usage explicit, deterministic, and boring: one key selects exactly one provider, one CLI per provider, and absence of a working provider degrades into a reported skip instead of improvisation. The safe default `none` means existing consumers and public clones never trigger credentialed CLI calls, while the strict one-provider rule removes ambiguity about which story tracker or PR system is authoritative. Capability checks are report-only by design — resolving environment problems is the operator's decision, not the agent's.
-
-## Delivered by
-
-| Prefix | Slug |
-|---|---|
-| 00012 | 00012-scm-provider-selection |
-<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-scm.md b/.sdw/specs/constitution/area-scm.md
new file mode 100644
index 0000000..78c467d
--- /dev/null
+++ b/.sdw/specs/constitution/area-scm.md
@@ -0,0 +1,39 @@
+# Area — scm
+<!-- sdw-constitution:managed area:scm -->
+## Current state
+
+<!-- sdw-constitution:agent-state area:scm -->
+<!-- synthesized-through: 51 -->
+`scm` is the explicit source-control surface: one configured provider drives GitHub or
+Azure DevOps operations, repository automation runs through GitHub Actions, and imported
+tracker items close through the delivering pull request.
+
+- `scmProvider` in `.sdw/config.json` selects the active provider (`github` or
+  `azure-devops`); `none` disables remote operations safely, and skills authenticate
+  with the selected provider CLI instead of guessing whichever CLI exists.
+- The provider contract exposes the same operations across providers: tracker import,
+  pull-request creation and reuse, checks, review threads, and merge, with
+  provider-specific commands kept behind the contract.
+- GitHub Actions automation covers continuous integration on pull requests and pushes,
+  the agentic code-review workflow, and skills-site deployment publication.
+- Imported specifications persist their tracker coordinates in frontmatter: provider,
+  item id, and the source repository for cross-repository items.
+- The delivering pull request carries the provider closing reference exactly once, as
+  `Closes #<id>` for same-repository items and `Closes <owner>/<repo>#<id>` for
+  cross-repository items, so merging closes the originating tracker item.
+- A declared tracker source that resolves no closing reference fails the shipping gate
+  unless `--allow-missing-closing-reference` downgrades it to a recorded warning.
+- Pull-request checks and review threads are read through the selected provider, so
+  delivery convergence works identically in shape across GitHub and Azure DevOps
+  workspaces.
+<!-- /sdw-constitution:agent-state -->
+
+## Delivered features
+
+| Prefix | Feature |
+|---|---|
+| 00011 | GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution |
+| 00012 | SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable |
+| 00051 | issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id |
+| 00080 | Always carry the SCM closing reference for specs imported from a provider (incl. cross-repo items) |
+<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-sdw-batch-retro-followup.md b/.sdw/specs/constitution/area-sdw-batch-retro-followup.md
deleted file mode 100644
index 195272a..0000000
--- a/.sdw/specs/constitution/area-sdw-batch-retro-followup.md
+++ /dev/null
@@ -1,35 +0,0 @@
-# Area — sdw-batch-retro-followup
-<!-- sdw-constitution:managed area:sdw-batch-retro-followup -->
-## Current state
-
-### Problem
-
-`sdw-batch` runs a queue unattended, but everything a run learns stays inside that run's artifacts. With spec 00045 the retrospective runs automatically and writes candidates; inside a batch nobody reads them. A candidate that names a real defect (a duplicated run state, a missing guard, a prompt that lies) is written to a report and then forgotten, which is the same outcome as not running the retrospective at all.
-
-The batch also has no policy for what to do with that knowledge, and a naive policy loops: every queued follow-up item produces its own run, whose retrospective can queue more items forever.
-
-### Proposal
-
-`sdw-batch` gains an explicit follow-up policy, driven by one config key:
-
-1. After an item completes, read the `state.retro` record the orchestrator already wrote and summarize its candidates in the manifest.
-2. Under the default `retro.followUp: "queue"`, turn every `critical` and `high` candidate into a draft specification through the `sdw-spec` CLI and append it to the same queue, after the operator's own items.
-3. `"record"` writes a single follow-up report and creates nothing; `"none"` skips the work entirely.
-4. Follow-up items carry `followUpDepth: 1` and are never used to generate further follow-ups, which bounds the queue.
-
-No prompts, no halts, no direct edits: the batch routes knowledge into specs and keeps delivering.
-
-### Scope
-
-- `skills/sdw-batch/scripts/sdw_batch.cjs`: follow-up stage after an item completes, manifest fields, queued-item creation, summary output.
-- `skills/sdw-batch/SKILL.md` and `skills/sdw-batch/references/batch_protocol.md`: policy, manifest fields, depth bound.
-- `skills/sdw-retro/references/retro_protocol.md`: cross-reference the consumer of the candidate list.
-- `skills/sdw-config/references/config_spec.md`, `.sdw/config.json`, `.sdw/config.schema.json`: `retro.followUp`.
-- Tests: `tests/sdw_batch_retro.test.cjs`.
-
-## Delivered by
-
-| Prefix | Slug |
-|---|---|
-| 00046 | 00046-sdw-batch-retro-followup |
-<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-sdw-batch-skill.md b/.sdw/specs/constitution/area-sdw-batch-skill.md
deleted file mode 100644
index 9930e99..0000000
--- a/.sdw/specs/constitution/area-sdw-batch-skill.md
+++ /dev/null
@@ -1,16 +0,0 @@
-# Area — sdw-batch-skill
-<!-- sdw-constitution:managed area:sdw-batch-skill -->
-## Current state
-
-Move multi-specification coordination out of `sdw-orch`. `sdw-orch` keeps one job: execute one specification through the eight-step pipeline (implementation, scoring, delivery commit, code review, PR, convergence). A new `sdw-batch` skill owns the queue: it iterates the specification list, delegates each one to `sdw-orch` as an independent single run, waits for that run to finish, records the outcome, and only then dispatches the next specification.
-
-### Design Intent
-
-One orchestrator, one responsibility. Batch execution is a loop over single-spec runs, not a second state machine. Pauses stay pauses: when `sdw-orch` exits at a dispatch or judgment gate, `sdw-batch` records the paused run and returns the same code; `resume` continues that exact run. No step logic is duplicated, so fixing the single-spec pipeline automatically fixes batch execution.
-
-## Delivered by
-
-| Prefix | Slug |
-|---|---|
-| 00039 | 00039-sdw-batch-skill |
-<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-sdw-batch.md b/.sdw/specs/constitution/area-sdw-batch.md
new file mode 100644
index 0000000..5e4694f
--- /dev/null
+++ b/.sdw/specs/constitution/area-sdw-batch.md
@@ -0,0 +1,43 @@
+# Area — sdw-batch
+<!-- sdw-constitution:managed area:sdw-batch -->
+## Current state
+
+<!-- sdw-constitution:agent-state area:sdw-batch -->
+<!-- synthesized-through: 32 -->
+`sdw-batch` coordinates a queue of specifications by delegating each item to `sdw-run`
+as an independent single-specification run; the batch only queues, waits, and records
+outcomes.
+
+- `run <specPath...>` validates every specification path before creating anything, then
+  writes the queue manifest at `.sdw/state/batch-{batchId}.json` with one entry per
+  specification.
+- Exactly one delegated `sdw-run` executes at a time; the batch waits for its exit code
+  before dispatching the next item, and no step logic is duplicated in the batch skill.
+- Specifications already `completed` or `archived` in the registry are skipped as
+  `already_implemented` before delegation, including on resume; the batch never refines,
+  since refinement is an explicit `sdw-run` second pass.
+- Exit `0` completes the item and advances the queue; exit `4` (dispatch) or `5`
+  (judgment) pauses the queue with the item `runId` recorded for the host agent to
+  drive.
+- `resume` continues a paused queue from its first non-completed item through `sdw-run
+  resume`, and a run that already completed is reconciled without re-execution.
+- A failed item halts the queue unless `--continue-on-error` is supplied; `status`
+  prints queue progress and per-item status from the manifest.
+- After an item completes, the retro follow-up stage reads its `state.retro` report
+  under `retro.followUp` (default `queue`): `critical` and `high` candidates become
+  draft specifications appended after the remaining items, `record` writes one follow-up
+  report, and `none` reads no report.
+- Follow-up items carry `followUpDepth: 1`, so their own candidates are summarized but
+  never queued again; the stage never prompts, and a creation failure is recorded on the
+  item without halting the queue.
+- `sdw-batch` never implements, reviews, or commits code itself; implementation,
+  scoring, delivery, review, and shipping stay entirely in `sdw-run` and its delegates.
+<!-- /sdw-constitution:agent-state -->
+
+## Delivered features
+
+| Prefix | Feature |
+|---|---|
+| 00039 | SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs |
+| 00046 | Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates |
+<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-sdw-branching-strategy.md b/.sdw/specs/constitution/area-sdw-branching-strategy.md
deleted file mode 100644
index 97e3c5e..0000000
--- a/.sdw/specs/constitution/area-sdw-branching-strategy.md
+++ /dev/null
@@ -1,23 +0,0 @@
-# Area — sdw-branching-strategy
-<!-- sdw-constitution:managed area:sdw-branching-strategy -->
-## Current state
-
-SDW assumes a single branch model today. `sdw-orch` creates `feature/{slug}` from the checked-out branch, `sdw-ship-pr` resolves the pull request base from `origin/HEAD` or an undocumented `config.baseBranch`, and nothing synchronizes the repository after a pull request merges. Repositories differ: some deliver straight to `main` (trunk-based, GitHub flow), some use `develop` as a staging lane and `master` as production, some merge feature branches into `develop` (Git Flow) and cut releases later, and some promote `main` through environment lanes (GitLab flow).
-
-This specification makes the branch model a first-class configuration: a `branching.strategy` preset resolves the start lane, the pull request target, the pre-start update, and the post-merge synchronization, and any explicit key overrides the preset for repositories that need a different topology.
-
-### Design Intent
-
-Model every supported model as a relationship between two lanes plus a synchronization rule, not as hardcoded branch names:
-
-- **work lane**: where feature branches start and where the repository returns after delivery.
-- **integration lane**: where the pull request merges.
-
-Presets name common relationships (`trunk`, `github`, `develop`, `gitflow`, `gitlab`); explicit keys name actual branches. That makes the sequence identical for every model: update the work lane, create the feature branch from it, deliver to the integration lane, then fast-forward the work lane to the merged integration lane. Git Flow releases, GitLab promotions, and maintenance branches use the same primitives with lane overrides, so no model needs a separate execution path.
-
-## Delivered by
-
-| Prefix | Slug |
-|---|---|
-| 00040 | 00040-sdw-branching-strategy |
-<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-sdw-changelog-delivery-records.md b/.sdw/specs/constitution/area-sdw-changelog-delivery-records.md
deleted file mode 100644
index a75ed33..0000000
--- a/.sdw/specs/constitution/area-sdw-changelog-delivery-records.md
+++ /dev/null
@@ -1,16 +0,0 @@
-# Area — sdw-changelog-delivery-records
-<!-- sdw-constitution:managed area:sdw-changelog-delivery-records -->
-## Current state
-
-Product delivery history for consumer repositories. This specification adds `sdw-changelog`, an append-only record of a completed task’s prompt, work, and result. It adapts the `ws-changelog` entry contract to SDW configuration and product guarantees. The changelog is project history, not agent memory, and it does not write to an external vault.
-
-### Design Intent
-
-Keep delivery history inspectable without changing delivery semantics. Changelog entries remain project data. The implementation resolves configuration and paths locally, preserves unrelated history exactly, and never calls host memory systems.
-
-## Delivered by
-
-| Prefix | Slug |
-|---|---|
-| 00036 | 00036-sdw-changelog-delivery-records |
-<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-sdw-changelog.md b/.sdw/specs/constitution/area-sdw-changelog.md
new file mode 100644
index 0000000..657f0de
--- /dev/null
+++ b/.sdw/specs/constitution/area-sdw-changelog.md
@@ -0,0 +1,30 @@
+# Area — sdw-changelog
+<!-- sdw-constitution:managed area:sdw-changelog -->
+## Current state
+
+<!-- sdw-constitution:agent-state area:sdw-changelog -->
+<!-- synthesized-through: 23 -->
+`sdw-changelog` appends delivery records to the project changelog: one prompt, work, and
+result entry per completed task, kept as inspectable project history.
+
+- It resolves `.sdw/config.json` from the project root; while `changelogEnabled` is
+  `false`, it exits `0` with `skipped: disabled` and touches no file.
+- `changelogFile` selects the target path and defaults to `{projectRoot}/CHANGELOG.md`;
+  the file and any missing parent directory are created on append.
+- Each entry inserts directly below the `# Changelog` heading, and existing entries stay
+  byte-identical across appends.
+- Prompt, done, and result values must all be non-empty, and an identical
+  prompt/done/result block is skipped with `skipped: duplicate-block` instead of being
+  appended twice.
+- Entries are project delivery history, not agent memory: the writer never calls host
+  memory systems and never writes to an external vault.
+- Unrelated changelog history is preserved exactly; only the new entry block is
+  inserted.
+<!-- /sdw-constitution:agent-state -->
+
+## Delivered features
+
+| Prefix | Feature |
+|---|---|
+| 00036 | SDW Changelog Delivery Records |
+<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-sdw-code-review-skill.md b/.sdw/specs/constitution/area-sdw-code-review-skill.md
deleted file mode 100644
index 032556c..0000000
--- a/.sdw/specs/constitution/area-sdw-code-review-skill.md
+++ /dev/null
@@ -1,22 +0,0 @@
-# Area — sdw-code-review-skill
-<!-- sdw-constitution:managed area:sdw-code-review-skill -->
-## Current state
-
-In the current implementation of Spec-Driven Workflow (SDW), Step 7 of `sdw-orch` embeds automated code review routines directly within `review_runner.cjs` inside the orchestrator scripts directory. This tightly couples code review execution to the orchestrator pipeline, duplicates review logic and behavioral instructions, and prevents developers or subagents from invoking deep code review on-demand as a standalone utility.
-
-Legacy code review implementations from `workflow-skills` (`ws-code-review`) were dense and bloated with excessive procedural concepts, including multi-stack matrix definitions, parallel general-purpose subagents, Fable fraud detection integrations, and multi-round review file writers. Modern LLM architectures possess high reasoning and planning capabilities; excessive prompt instructions and repetitive workflow sediment can be eliminated to accelerate execution speed and minimize context overhead.
-
-This specification introduces `sdw-code-review`, a lean, standalone, and agent-agnostic skill located under `skills/sdw-code-review/`. The skill deeply analyzes code changes from the current working directory and committed changes against an auto-detected base branch (`main`, `master`, tracking remotes, or `.sdw/config.json`). It applies code rules inspired by Karpathy Guidelines (`karpathy-guidelines`) and `sdw-rules`, evaluating simplicity first (YAGNI, anti-overengineering, dead code, speculative generality), surgical changes (minimal diff footprint, style preservation), and syntax hygiene (active debugger statements, unresolved TODOs, secret leaks).
-
-`sdw-code-review` outputs a structured review report in Markdown and JSON formats that directly doubles as an actionable execution plan for resolving identified issues. Furthermore, `sdw-orch` Step 7 delegates code review entirely to `sdw-code-review` via subagent dispatch or direct CLI execution, receiving the report to decide whether to advance to Step 8, apply surgical fixes, or pause. All duplicated code review instructions are removed from `sdw-orch`, keeping orchestrator context lean and focused.
-
-### Design Intent
-
-Provide a focused, fast, and harness-agnostic code review capability that operates identically whether invoked interactively by a user, executed via CLI script, or dispatched as a subagent under `sdw-orch`. Ground the review in Karpathy Guidelines and `sdw-rules` to enforce simplicity and anti-overengineering without inheriting the procedural bloat of legacy frameworks.
-
-## Delivered by
-
-| Prefix | Slug |
-|---|---|
-| 00025 | 00025-sdw-code-review-skill |
-<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-sdw-fixer-skill.md b/.sdw/specs/constitution/area-sdw-fixer-skill.md
deleted file mode 100644
index 6c07f5a..0000000
--- a/.sdw/specs/constitution/area-sdw-fixer-skill.md
+++ /dev/null
@@ -1,18 +0,0 @@
-# Area — sdw-fixer-skill
-<!-- sdw-constitution:managed area:sdw-fixer-skill -->
-## Current state
-
-Fix remediation in SDW is currently fragmented across three call sites with incompatible contracts. Step 4 verification retries surgical edits inline, Step 7 `sdw-code-review --fix` handles only deterministic hygiene (`debugger` removal), while Step 8 `sdw-ship-pr` delegates to an unset `reviewFixCommand` that reports `review_pending` when threads remain. Each path re-implements scoring, context lookup, sibling sweeping, verification, plus reporting with different shapes, inflating token spend through repeated diff reads plus duplicated prompts.
-
-This specification introduces `sdw-fixer`, a shared standalone skill under `skills/sdw-fixer/` following the 3-tier progressive disclosure standard. The skill accepts a findings list (file path, line, rule identifier, evidence snippet, severity hint), scores the batch once, queries repository code for defect-class siblings, consults product knowledge exclusively through the `sdw-memory` wrapper (traps/files/vault with consult-skipped accounting), applies surgical edits, records verified learnings back through `sdw-memory`, then emits a structured result report consumed by orchestrator dispatch, local fix loops, plus ship convergence.
-
-### Design Intent
-
-Establish a single remediation authority so review, verification, plus delivery converge through one deterministic contract. Preserve lean context budgets through batch intake (one invocation per finding set), file-scoped evidence loading, filtered memory lookup by defect class, deterministic trivial fixes before agent reasoning. Keep reviewer versus fixer separation to avoid self-approval bias.
-
-## Delivered by
-
-| Prefix | Slug |
-|---|---|
-| 00032 | 00032-sdw-fixer-skill |
-<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-sdw-fixer.md b/.sdw/specs/constitution/area-sdw-fixer.md
new file mode 100644
index 0000000..a08e6e8
--- /dev/null
+++ b/.sdw/specs/constitution/area-sdw-fixer.md
@@ -0,0 +1,45 @@
+# Area — sdw-fixer
+<!-- sdw-constitution:managed area:sdw-fixer -->
+## Current state
+
+<!-- sdw-constitution:agent-state area:sdw-fixer -->
+<!-- synthesized-through: 21 -->
+`sdw-fixer` is the single remediation authority for review, verification, and ship
+loops: it scores one findings batch once, sweeps defect-class siblings, applies surgical
+edits, and reports structured results.
+
+- Intake validation requires project-relative `file` paths (no absolute paths, no `..`),
+  a non-empty rule, and non-empty evidence per finding; malformed entries halt with exit
+  `1` and zero file mutations.
+- Scoring is deterministic per batch (`critical` 100, `high` 75, `medium` 50, `low` 25,
+  missing 50), and fixes apply in descending score order with every finding named in the
+  log.
+- Context gathering greps the repository for defect-class siblings (capped at 50 hits)
+  and queries `sdw-memory` per finding through the central wrapper, caching hints per
+  defect class within the batch and recording `sourcesConsulted` or `consult-skipped`
+  per finding.
+- Deterministic trivial patches apply at finding lines and verified sibling lines across
+  all files in the batch, with run-own artifacts excluded; anything else becomes a
+  `skipped` entry carrying path and reason.
+- `--dry-run` mutates nothing while still producing the scored plan, and a defect class
+  is never closed with an unrecorded surgical sibling in scope.
+- The JSON report carries `batchId`, `fixed`, `skipped`, `covered`, `comments`,
+  `amendments`, `wouldFix`, `learned`, `verification`, and `reportPath`; an optional
+  Markdown round report carries the same round for humans.
+- Resolution comments are emitted per fixed thread for the caller to post, unfixed
+  threads stay open, and every deviation from the scored plan is recorded as an
+  amendment with reason and evidence.
+- One deduplicated knowledge entry per fixed defect class is recorded through
+  `sdw-memory` after verification, skipped under `--dry-run`, `--no-learn`, or failed
+  verification; the `--verify` command runs when given and otherwise records
+  verification as `skipped`.
+- Reviewer and fixer stay separate and never self-approve; the caller commits
+  fixer-touched files plus the traps file when a new row is learned.
+<!-- /sdw-constitution:agent-state -->
+
+## Delivered features
+
+| Prefix | Feature |
+|---|---|
+| 00032 | SDW Fixer Skill — Shared Findings Intake, Context-Aware Remediation, and Result Reporting |
+<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-sdw-harness-adapters-and-agent-agnostic-dispatch.md b/.sdw/specs/constitution/area-sdw-harness-adapters-and-agent-agnostic-dispatch.md
deleted file mode 100644
index 9120a33..0000000
--- a/.sdw/specs/constitution/area-sdw-harness-adapters-and-agent-agnostic-dispatch.md
+++ /dev/null
@@ -1,27 +0,0 @@
-# Area — sdw-harness-adapters-and-agent-agnostic-dispatch
-<!-- sdw-constitution:managed area:sdw-harness-adapters-and-agent-agnostic-dispatch -->
-## Current state
-
-A core guarantee of the Spec-Driven Workflow (SDW) is harness and agent agnosticism: nothing in the product depends on a specific vendor, IDE, agent runtime, or proprietary API. In practice, however, developers and teams run SDW across multiple distinct agent environments, including Google Antigravity (AGY), Claude Code, OpenCode, Cursor, and standard terminal CLIs. 
-
-While the core lifecycle (specifications in `.sdw/specs/`, run states in `.sdw/state/`, DAG planning, and deterministic `.cjs` scripts) is completely universal, each harness has unique execution mechanics for three key operations:
-1. **Subagent and Task Dispatch**: Antigravity uses `invoke_subagent` and `swarm`; OpenCode uses `opencode run -m <model>`; Claude Code uses subagent markdown files (`agents/<name>.md`) or CLI flags; generic terminal workflows use isolated child processes.
-2. **Model and Reasoning Effort Selection**: Different harnesses expose distinct flags or parameters for setting model tiers and reasoning effort (e.g. `--effort low` in `agy`, `--model` in `opencode`, `Model: "flash"` in `invoke_subagent`).
-3. **User Confirmation Modality**: Antigravity exposes interactive multiple-choice tools (`ask_question`), terminal CLIs use interactive `readline` prompts, and headless CI pipelines require automated default-option selection.
-
-This specification introduces a pluggable **Harness Adapter Layer** into SDW (`sdw-run` and `sdw-config`):
-- **Adapter Contract**: A standard, zero-dependency interface defining `detectHarness()`, `formatSubagentDispatch()`, and `formatConfirmation()`.
-- **Environment Detection (`adapter: "auto"`)**: Automatically detects the runtime harness by inspecting environment variables and process markers (e.g. `ANTIGRAVITY_APP`, `CLAUDE_CODE`, `OPENCODE_API_KEY`).
-- **Flexible Model and Effort Mapping**: Normalizes model tiers (`inherit`, `flash_lite`, `flash`, `pro`) and effort levels (`low`, `medium`, `high`) across harnesses, allowing specifications and project configuration to dispatch subagents with the lowest necessary effort and token overhead.
-- **Configurable Override**: Allows projects to configure `harness.adapter` explicitly in `.sdw/config.json` or override per run via CLI flags (`--harness <name>`).
-
-### Design Intent
-
-Preserve SDW's core agnosticism and file-based contracts while providing seamless, native integration with each major AI harness. By isolating vendor-specific dispatch envelopes and prompt conventions behind lightweight standard-library adapters, SDW allows the same specification and orchestration logic to execute effortlessly in Antigravity, Claude Code, OpenCode, or headless CI.
-
-## Delivered by
-
-| Prefix | Slug |
-|---|---|
-| 00078 | 00078-sdw-harness-adapters-and-agent-agnostic-dispatch |
-<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-sdw-implement-initial-version.md b/.sdw/specs/constitution/area-sdw-implement-initial-version.md
deleted file mode 100644
index e75ee5d..0000000
--- a/.sdw/specs/constitution/area-sdw-implement-initial-version.md
+++ /dev/null
@@ -1,18 +0,0 @@
-# Area — sdw-implement-initial-version
-<!-- sdw-constitution:managed area:sdw-implement-initial-version -->
-## Current state
-
-The `sdw-implement` skill is an end-to-end workflow orchestrator that coordinates spec execution step-by-step. It manages session state persistence, dispatches and monitors subagents, resolves ambiguity through structured grilling, decomposes tasks into DAGs, validates code quality via conformance scoring, executes automated code reviews, and prepares pull requests with optional comment-resolution loops.
-
-The architecture emphasizes simplicity, minimal token footprint, and deterministic progress tracking by using an isolated JSON state file for each run (`.sdw/state/{runId}.state.json`).
-
-### Design Intent
-
-Greenfield implementation for the Spec-Driven Workflow (SDW) initiative. It reworks prior complex orchestration approaches to leverage modern LLM capabilities with reduced prompt sediment, explicit state-machine transitions, and strict subagent context isolation.
-
-## Delivered by
-
-| Prefix | Slug |
-|---|---|
-| 00001 | 00001-sdw-implement-initial-version |
-<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-sdw-memory-skill.md b/.sdw/specs/constitution/area-sdw-memory-skill.md
deleted file mode 100644
index 3f55589..0000000
--- a/.sdw/specs/constitution/area-sdw-memory-skill.md
+++ /dev/null
@@ -1,18 +0,0 @@
-# Area — sdw-memory-skill
-<!-- sdw-constitution:managed area:sdw-memory-skill -->
-## Current state
-
-Product knowledge (traps, gaps, patterns, errors) was read and written through scattered paths: `sdw-fixer` grepped `.sdw/traps.md` directly plus shelled out to the `memo` vault, `sdw-rules log-trap` appended rows with an optional sync hook, while no single contract defined entry shape, backend routing, or deduplication.
-
-This specification introduces `sdw-memory`, the single central wrapper for all product knowledge operations. The skill exposes `query`, `record`, `consolidate`, `classify`, plus `doctor` subcommands over a unified entry model (`trap|gap|pattern|error`) and delegates to pluggable store backends implemented as separated files under `skills/sdw-memory/scripts/backends/` (contract `base.cjs`): native `ws-memo` vault support plus local `.sdw/memory/traps.md` file fallback plus read-only memory files. `sdw-rules` gains a dependency on `sdw-memory` plus a MEMORY-FIRST rule mandatory for every skill. This spec supersedes plus replaces `00007-sdw-memory-skill`.
-
-### Design Intent
-
-Establish one auditable knowledge authority so implementing, fixing, reviewing, plus orchestrating flows share identical query semantics and write paths. Keep backends pluggable behind a stable CLI plus programmatic contract, default to the `ws-memo` vault where reachable, degrade to the local traps file offline, never auto-delete vault records, never store secrets.
-
-## Delivered by
-
-| Prefix | Slug |
-|---|---|
-| 00034 | 00034-sdw-memory-skill |
-<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-sdw-memory.md b/.sdw/specs/constitution/area-sdw-memory.md
new file mode 100644
index 0000000..321c9f6
--- /dev/null
+++ b/.sdw/specs/constitution/area-sdw-memory.md
@@ -0,0 +1,35 @@
+# Area — sdw-memory
+<!-- sdw-constitution:managed area:sdw-memory -->
+## Current state
+
+<!-- sdw-constitution:agent-state area:sdw-memory -->
+<!-- synthesized-through: 22 -->
+`sdw-memory` is the central product-knowledge wrapper: `query`, `record`, `consolidate`,
+and `classify` over one entry model (`trap`, `gap`, `pattern`, `error`), delegated to
+pluggable store backends.
+
+- Every memory read and write routes through this wrapper; no other skill writes memory
+  through a separate path.
+- The `ws-memo` vault is the default backend, with the local traps file and then memory
+  files as fallbacks; `memory.backends` selects per project, `--backend` pins one
+  backend, and `SDW_MEMORY_NO_MEMO=1` disables the vault.
+- `classify` deterministically suggests kind, slug, tags, and layer for free text before
+  anything is written.
+- `query` merges capped hints from every enabled backend for the task at hand, so acting
+  agents consult recorded traps and patterns before editing.
+- `record` validates and persists only entries carrying an avoid and an action,
+  deduplicated by slug, and reports the recording backend.
+- `consolidate` merges duplicate local-trap rows by slug; vault records are reported,
+  never auto-deleted.
+- When no backend is enabled or reachable, queries return empty hints and records report
+  `noop: true`, so callers never block on memory availability.
+- `doctor` reports skill layout and syntax validity, the zero-dependency guarantee, and
+  vault reachability.
+<!-- /sdw-constitution:agent-state -->
+
+## Delivered features
+
+| Prefix | Feature |
+|---|---|
+| 00034 | SDW Memory Skill — Central Knowledge Wrapper with Pluggable Store Backends |
+<!-- /sdw-constitution:managed -->
diff --git a/.sdw/specs/constitution/area-sdw-orch-branch-worktree-strategy.md b/.sdw/specs/constitution/area-sdw-orch-branch-worktree-strategy.md
deleted file mode 100644
index 5955d72..0000000
--- a/.sdw/specs/constitution/area-sdw-orch-branch-worktree-strategy.md
+++ /dev/null
@@ -1,27 +0,0 @@
-# Area — sdw-orch-branch-worktree-strategy
-<!-- sdw-constitution:managed area:sdw-orch-branch-worktree-strategy -->
-## Current state
-
-Today the orchestrator (`sdw-implement`, renamed to `sdw-orch` by spec 004) always operates directly on whatever branch the user has checked out, inside the primary working tree. Run state captures `baseCommit` only (`state_manager.cjs`), DAG tasks are dispatched as context-fenced prompts against the primary tree, conformance scoring and code review read diffs from the primary tree, and step 8 assembles a PR payload without any head/base branch information.
-
-This specification adds two optional, runtime-resolved configuration properties to `.sdw/config.json`:
-
-1. `useFeatureBranches` (boolean, default `false`): when enabled, the orchestrator reads the value at run start and, before step 1 executes, creates (or idempotently switches to) a feature branch derived from the specification slug, so all workflow commits land on an isolated branch instead of the user's current branch.
-2. `useWorktrees` (boolean, default `false`): when enabled, the orchestrator reads the value at run start and decides at runtime, per dispatched task, whether the subagent receives an exclusive git worktree under `.sdw/worktrees/{runId}/`, instead of mutating the primary working tree.
-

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
