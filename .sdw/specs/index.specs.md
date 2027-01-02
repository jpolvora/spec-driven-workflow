# Specification Index

Central repository index tracking specification lifecycle states, metadata, and validation health.

## Status Definitions

- `pending`: Specification is authored and awaiting execution or currently in progress.
- `completed`: Implementation, verification, and pull request preparation are complete.
- `archived`: Specification lifecycle is finished and retired from active development.

## Specifications

| Prefix | Slug | Title | Status | Priority | Source | Spec Date | Validation | Archival Date |
|---|---|---|---|---|---|---|---|---|
| 00001 | 00001-sdw-implement-initial-version | SDW Implement Orchestrator Skill | completed | mid | local | 2026-10-18 | FAIL | - |
| 00002 | 00002-sdw-spec-management | SDW Spec Management Skill | completed | mid | local | 2026-10-19 | FAIL | - |
| 00003 | 00003-sdw-router-skill | SDW Router Autoload Skill | completed | mid | local | 2026-10-19 | FAIL | - |
| 00004 | 00004-rename-sdw-implement-to-sdw-orch | Rename sdw-implement to sdw-orch (sdw-orchestrator) | completed | mid | local | 2026-10-19 | FAIL | - |
| 00005 | 00005-sdw-orch-multi-spec-batch | SDW Orchestrator Multi-Spec Batch Execution | completed | mid | local | 2026-10-19 | FAIL | - |
| 00006 | 00006-packaging-installer-updater | Packaging, Distribution, and Vercel Skills Compatibility | completed | mid | local | 2026-10-19 | FAIL | - |
| 00008 | 00008-sdw-rules-skill | SDW Rules Shared Skill — Simplicity, Scope Enclosure, and Anti-Overengineering | completed | mid | local | 2026-10-19 | FAIL | - |
| 00009 | 00009-sdw-security-checks | SDW Security Checks Skill — Configurable Pre-Commit Secrets & Leak Gate | completed | mid | local | 2026-10-19 | FAIL | - |
| 00010 | 00010-sdw-orch-branch-worktree-strategy | SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees | completed | mid | local | 2026-10-19 | FAIL | - |
| 00011 | 00011-github-actions-integration | GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution | completed | mid | local | 2026-10-19 | FAIL | - |
| 00012 | 00012-scm-provider-selection | SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable | completed | mid | local | 2026-10-19 | FAIL | - |
| 00013 | 00013-sdw-orch-refinement-and-pre-pr-gates | SDW Orchestrator Refinement Step & Pre-PR Verification Gates | completed | mid | local | 2026-10-19 | FAIL | - |
| 00014 | 00014-sdw-orch-step-artifacts-persistence | SDW Orchestrator Step Artifacts Persistence | completed | mid | local | 2026-10-19 | FAIL | - |
| 00015 | 00015-sdw-orch-implementation-execution | SDW Orchestrator Implementation Execution Contract & Evidence Gate | completed | mid | local | 2026-10-19 | FAIL | - |
| 00016 | 00016-sdw-scm-delivery-intents | SDW SCM Delivery Intents — GitHub and Azure DevOps Pull Request Lifecycle | archived | mid | local | 2026-10-19 | FAIL | 2026-10-22 |
| 00017 | 00017-sdw-ac-ledger-traceability | SDW Acceptance Criteria Ledger and Traceability | archived | mid | local | 2026-10-19 | FAIL | 2026-10-25 |
| 00018 | 00018-sdw-fresh-verify-adversarial-audit | SDW Fresh-Context Verification and Adversarial Audit | archived | mid | local | 2026-10-19 | FAIL | 2026-10-25 |
| 00019 | 00019-sdw-orch-checkpoint-resume | SDW Orchestrator Checkpoint, Turn Pause, and Crash-Safe Resume | archived | mid | local | 2026-10-19 | FAIL | 2026-10-25 |
| 00020 | 00020-sdw-orch-branch-strategy | SDW Orchestrator Configurable Branch and Ship-Ref Strategy | archived | mid | local | 2026-10-19 | FAIL | 2026-10-22 |
| 00021 | 00021-sdw-monitor-telemetry | SDW Live Run Monitor and Append-Only Telemetry | archived | mid | local | 2026-10-19 | FAIL | 2026-10-25 |
| 00022 | 00022-sdw-harness-diagnostics | SDW Harness Diagnostics, Workflow Simulation, and Context Budget Audit | archived | mid | local | 2026-10-19 | FAIL | 2026-10-25 |
| 00023 | 00023-sdw-reporting-suite | SDW Delivery Reporting — Activity, Standup, and Spec Explanation | archived | mid | local | 2026-10-19 | FAIL | 2026-10-25 |
| 00024 | 00024-sdw-ship-pr | SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence | completed | mid | local | 2026-10-19 | FAIL | - |
| 00025 | 00025-sdw-code-review-skill | SDW Code Review Skill — Deep Working Directory Code Review, Actionable Fix Planning, and Orchestrator Delegation | completed | mid | local | 2026-10-19 | FAIL | - |
| 00026 | 00026-ensure-hybrid-mode-compatiblity | Ensure Hybrid Mode Compatibility — Global and Local Skills Resolution | completed | mid | local | 2026-10-19 | FAIL | - |
| 00027 | 00027-llm-judge-conformance-scoring | LLM-Judge Conformance Scoring | completed | mid | local | 2026-10-19 | FAIL | - |
| 00028 | 00028-sdw-orch-sequential-subagent-implementation | SDW Orchestrator Sequential Subagent Implementation Dispatch | completed | mid | local | 2026-10-19 | FAIL | - |
| 00029 | 00029-sdw-orch-sandboxed-execution | SDW Orchestrator Sandboxed Execution and Plan-Only Dry Run | completed | mid | local | 2026-10-19 | FAIL | - |
| 00030 | 00030-sdw-micro-task-dag-planning | SDW Micro-Task DAG Planning and Sequential Dispatch Preview | archived | mid | local | 2026-10-20 | FAIL | 2026-10-25 |
| 00031 | 00031-sdw-delivery-records-retro-learning-lifecycle | SDW Delivery Records, Retrospective, Learning Loop, and Prompt-Task Lifecycle | archived | mid | local | 2026-10-21 | FAIL | 2026-10-22 |
| 00032 | 00032-sdw-fixer-skill | SDW Fixer Skill — Shared Findings Intake, Context-Aware Remediation, and Result Reporting | completed | mid | local | 2026-10-21 | FAIL | - |
| 00033 | 00033-sdw-orch-diagnostic-mode | SDW Orchestrator Diagnostic Run Mode — Upstream Issue Detection and Follow-up Spec Suggestion | archived | mid | local | 2026-10-21 | FAIL | 2026-10-25 |
| 00034 | 00034-sdw-memory-skill | SDW Memory Skill — Central Knowledge Wrapper with Pluggable Store Backends | completed | mid | local | 2026-10-21 | FAIL | - |
| 00035 | 00035-sdw-delivery-changelog-retro-spec-update | SDW Delivery Changelog, Retrospective, and Spec-Drift Update | archived | mid | local | 2026-10-21 | FAIL | 2026-10-22 |
| 00036 | 00036-sdw-changelog-delivery-records | SDW Changelog Delivery Records | completed | mid | local | 2026-10-21 | FAIL | - |
| 00037 | 00037-sdw-run-retrospective-candidates | SDW Run Retrospective Candidates | completed | mid | local | 2026-10-21 | FAIL | - |
| 00038 | 00038-sdw-spec-drift-repair | SDW Spec Drift Repair | completed | mid | local | 2026-10-21 | FAIL | - |
| 00039 | 00039-sdw-batch-skill | SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs | completed | mid | local | 2026-10-21 | FAIL | - |
| 00040 | 00040-sdw-branching-strategy | SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync | completed | mid | local | 2026-10-21 | FAIL | - |
| 00041 | 00041-us-20-versioned-spec-files-for-creation | Versioned spec files for creation, editing, and drift repair | completed | mid | github | 2026-10-21 | FAIL | - |
| 00042 | 00042-us-18-reduce-repeated-full-test-suite-r | Reduce repeated full test suite runs during task implementation | completed | mid | github | 2026-10-21 | FAIL | - |
| 00043 | 00043-us-17-emphasize-step-number-progress-in | Emphasize step number progress in sdw-orch agent output | archived | mid | github | 2026-10-21 | FAIL | 2026-10-25 |
| 00044 | 00044-us-16-add-gitattributes-and-per-task-sa | Add .gitattributes and per-task save in sdw-orch DAG | completed | mid | github | 2026-10-21 | FAIL | - |
| 00045 | 00045-sdw-retro-auto-run | Automatic Retrospective After Delivery and Delivery-Integrity Signals | completed | mid | local | 2026-10-21 | FAIL | - |
| 00046 | 00046-sdw-batch-retro-followup | Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates | completed | mid | local | 2026-10-21 | FAIL | - |
| 00047 | 00047-sdw-retro-session-discovery | Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives | completed | mid | local | 2026-10-21 | FAIL | - |
| 00048 | 00048-sdw-retro-signal-precision | Transcript Signal Precision — Command Shape and Repeated Invocation Matching | completed | mid | local | 2026-10-21 | FAIL | - |
| 00049 | 00049-sdw-retro-agnostic-discovery | Agent-Agnostic Transcript Discovery — Environment Facts and Bounded Search | completed | mid | local | 2026-10-21 | FAIL | - |
| 00050 | 00050-sdw-ship-pr-native-pre-pr-enforcement-ga | sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations | completed | mid | local | 2026-10-22 | FAIL | - |
| 00051 | 00051-issue-linkage-imported-scm-issues-close- | issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id | completed | mid | local | 2026-10-22 | FAIL | - |
| 00052 | 00052-sdw-fresh-subagent-code-review | SDW Fresh-Subagent Code Review Isolation | archived | mid | local | 2026-10-22 | FAIL | 2026-10-25 |
| 00053 | 00053-batch-auto-merge-sdw-batch-merges-each-d | batch auto-merge: sdw-batch merges each delivered pull request before advancing to the next specification | archived | mid | local | 2026-10-22 | FAIL | 2026-10-25 |
| 00059 | 00059-sdw-ship-pr-review-thread-fidelity | SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer Input | completed | high | local | 2026-10-23 | FAIL | - |
| 00063 | 00063-orchestrator-checkpoint-commits-must-ver | Orchestrator checkpoint commits must verify the run branch | completed | high | local | 2026-10-23 | FAIL | - |
| 00069 | 00069-dag-planning-must-not-invent-target-files | DAG planning must not invent target files | completed | high | local | 2026-10-24 | FAIL | - |
| 00070 | 00070-rename-sdw-orch-to-sdw-run | Rename the sdw-orch skill to sdw-run | completed | high | local | 2026-10-27 | FAIL | - |
| 00071 | 00071-us-81-sdw-run-sync-spec-state-in-the-de | sdw-run: sync spec state in the delivery commit, then ship/converge/merge autonomously on success | completed | mid | github | 2026-10-29 | FAIL | - |
| 00072 | 00072-specification-priority-ordering-validate | Specification priority ordering: validated priority frontmatter, registry column, and deterministic list ordering | completed | high | local | 2026-10-29 | FAIL | - |
| 00073 | 00073-test-implementation-agent-segregation | Test and Implementation Agent Segregation in Orchestrator Dispatch | completed | high | local | 2026-11-19 | FAIL | - |
| 00074 | 00074-enable-testing-features-config-flag | Configurable Testing Features Toggle to Enable or Disable Test Generation, Execution, and Subagent Segregation | completed | high | local | 2026-11-21 | FAIL | - |
| 00075 | 00075-fresh-context-subagent-judge | Fresh-Context Subagent Judge for Qualitative Conformance and Code Quality Evaluation | completed | high | local | 2026-11-21 | FAIL | - |
| 00076 | 00076-fresh-context-subagent-code-review-fix-loop | Fresh-Context Subagent Code Review and Local Autonomous Fix Loop | completed | high | local | 2026-11-21 | FAIL | - |
| 00077 | 00077-sdw-spec-bugfix-type-and-router-intent | Bugfix Specification Type and Router Intent Support | completed | high | local | 2026-11-21 | FAIL | - |
| 00078 | 00078-sdw-harness-adapters-and-agent-agnostic-dispatch | SDW Harness Adapters and Agent-Agnostic Subagent Dispatch | completed | high | local | 2026-11-22 | FAIL | - |
| 00079 | 00079-sdw-retro-autonomous-candidate-generation-and-pipeline-learning | SDW Retro Autonomous Candidate Generation and Pipeline Execution Learning | completed | high | local | 2026-11-22 | FAIL | - |
| 00080 | 00080-us-97-always-carry-the-scm-closing-refe | Always carry the SCM closing reference for specs imported from a provider (incl. cross-repo items) | completed | mid | github | 2026-11-26 | FAIL | - |
| 00081 | 00081-us-99-sdw-run-reviewer-prompt-does-not | sdw-run: reviewer prompt does not enumerate allowed finding severities; review submit rejects nitpick | completed | mid | github | 2026-11-30 | FAIL | - |
| 00082 | 00082-us-100-sdw-spec-index-specs-md-round-tr | sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) | completed | mid | github | 2026-11-30 | FAIL | - |
| 00083 | 00083-us-101-sdw-run-task-prompt-evidence-sch | sdw-run: task prompt Evidence Schema omits required tests[] entry shape (name/status), causing first-pass task finish rejections | completed | mid | github | 2026-11-30 | FAIL | - |
| 00084 | 00084-us-102-sdw-run-dag-target-files-omit-sp | sdw-run: DAG target files omit spec-named production files and documentation files required by doc ACs | completed | mid | github | 2026-11-30 | FAIL | - |
| 00085 | 00085-us-105-feat-llm-model-configuration-per | feat: llm model configuration per agent role (llmConfig) | completed | mid | github | 2026-12-09 | FAIL | - |
| 00086 | 00086-skill-evals | Skill Evals — Per-Skill Evaluation Cases and Validation Gate | completed | mid | local | 2026-12-09 | FAIL | - |
| 00087 | 00087-repair-skill-eval-gate | Repair Skill-Eval Gate and Eval Content Defects | completed | mid | local | 2026-12-09 | FAIL | - |
| 00088 | 00088-llm-model-canonical-validation | LLM Model Canonical-Name Validation | completed | mid | local | 2026-12-09 | FAIL | - |
| 00089 | 00089-us-114-feat-product-constitution-option | feat: product constitution — optional auto-maintained current-state document (sdw-project skill) | completed | mid | github | 2026-12-11 | FAIL | - |
| 00090 | 00090-fix-sdw-project-constitution-coarse-feat | fix: sdw-project constitution coarse feature areas and agent-synthesized current state | completed | mid | local | 2026-12-11 | FAIL | - |
| 00091 | 00091-feat-add-dsh-deepseek-harness-as-an-auto | feat: add dsh (DeepSeek Harness) as an auto-detectable and configurable harness adapter | completed | mid | local | 2026-12-11 | FAIL | - |
| 00092 | 00092-sdw-static-site-github-pages | SDW static presentation site (GitHub Pages) mirroring workflow-skills | completed | mid | local | 2026-12-11 | FAIL | - |
| 00093 | 00093-sdw-run-sandbox-promote | SDW Run Sandbox Promote: Apply a Successful Sandboxed Run to the Real Workspace | completed | mid | local | 2026-12-11 | FAIL | - |
| 00094 | 00094-fix-sdw-run-dispatch-envelopes-hide-reso | fix: sdw-run dispatch envelopes hide resolved llmConfig model/effort and sandbox follow-up commands omit --root | completed | mid | local | 2026-12-11 | FAIL | - |
| 00095 | 00095-fix-sdw-batch-to-await-pull-request-conv | fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec | completed | mid | local | 2026-12-12 | FAIL | - |
| 00096 | 00096-us-106-fix-ship-convergence-fails-on-ol | fix: ship convergence fails on older gh without `pr checks --json` support | completed | mid | github | 2026-12-12 | FAIL | - |
| 00097 | 00097-us-47-00030-sdw-complexity-gated-dag-pl | [00030] SDW Complexity-Gated DAG Planning with Split Advisory and Parallelizable Flag | completed | mid | github | 2026-12-12 | FAIL | - |
| 00098 | 00098-us-48-brainstorm-multi-agent-parallel-f | Brainstorm: multi-agent parallel features via sandboxes plus a coordinator merge to develop | completed | mid | github | 2026-12-12 | FAIL | - |
| 00099 | 00099-us-129-sdw-ship-pr-convergence-declares | sdw-ship-pr convergence declares success before CI checks finish | completed | mid | github | 2026-12-13 | FAIL | - |
| 00100 | 00100-us-130-sdw-run-step-8-cannot-forward-ac | sdw-run Step 8 cannot forward --ack-prepare (prePrDiscovery=block uncompletable via sdw-run) | completed | mid | github | 2026-12-13 | FAIL | - |
| 00101 | 00101-us-131-run-state-status-stays-failed-af | Run state status stays failed after successful direct ship and merge | completed | mid | github | 2026-12-13 | FAIL | - |
| 00102 | 00102-us-132-review-fix-fence-rejects-regress | Review-fix fence rejects regression test files omitted from fixer envelope | completed | mid | github | 2026-12-13 | FAIL | - |
| 00103 | 00103-us-133-fixer-brief-omits-verification-p | Fixer brief omits verification.passed evidence schema required by fix-finish | completed | mid | github | 2026-12-13 | FAIL | - |
| 00104 | 00104-us-134-constitution-area-inference-misa | Constitution area inference misassigns specs by incidental title keywords | completed | mid | github | 2026-12-13 | FAIL | - |
| 00105 | 00105-us-141-improve-spec-brief-quality-so-im | Improve spec/brief quality so implementation passes review in 1-2 rounds: invariant-rich specs, implementer sweep, adversarial tests, fixer re-audit | completed | mid | github | 2026-12-13 | FAIL | - |
| 00106 | 00106-us-142-raise-default-conformance-gate-s | Raise default conformance gate scoreMin from 8 to 9 (config schema/defaults, code fallbacks, README, website, docs) | completed | mid | github | 2026-12-13 | FAIL | - |
| 00107 | 00107-us-145-retro-retro-001-sdw-batch-resume | Retro RETRO-001: sdw-batch resume must reconcile paused run before already-implemented registry skip | completed | mid | github | 2026-12-13 | FAIL | - |
| 00108 | 00108-us-146-retro-retro-002-sdw-ship-pr-merg | Retro RETRO-002: sdw-ship-pr merge must wait for required checks to settle (auto-merge semantics) | completed | mid | github | 2026-12-13 | FAIL | - |
| 00109 | 00109-us-147-retro-retro-003-close-verified-d | Retro RETRO-003: close verified-delivered tracker issues on integration-branch merge | completed | mid | github | 2026-12-13 | FAIL | - |
| 00110 | 00110-us-148-retro-retro-004-host-agents-md-a | Retro RETRO-004: host AGENTS.md add website/docs sync and island regeneration rule (host-only, no product skill change) | completed | mid | github | 2026-12-13 | FAIL | - |
| 00111 | 00111-us-149-retro-retro-005-document-review | Retro RETRO-005: document review-loop exhaustion recovery (--review-max-iterations resume) in run/batch protocols | completed | mid | github | 2026-12-13 | FAIL | - |
| 00112 | 00112-us-151-after-promoting-a-sandboxed-run | After promoting a sandboxed run, ask developer whether to remove the promoted sandbox files | completed | mid | github | 2026-12-13 | FAIL | - |
| 00113 | 00113-us-153-sdw-batch-guarantee-next-run-rel | sdw-batch: guarantee next run reloads harness changed by previous spec (harness-change notice + reload record) | completed | mid | github | 2026-12-13 | FAIL | - |
| 00114 | 00114-us-154-website-dedicated-page-rendering | Website: dedicated page rendering the current constitution, linked from the main page | completed | mid | github | 2026-12-13 | FAIL | - |
| 00115 | 00115-v01-us-156-claude-ship-patterns-analyze-and | Claude Ship patterns: analyze and apply low-effort, high-impact ship/review improvements | pending | mid | github | 2026-12-13 | FAIL | - |
| 00116 | 00116-us-157-fault-injection-gate-prove-tests | Fault injection gate: prove tests can fail for the right reason (lean successor to archived spec 00018) | completed | mid | github | 2026-12-13 | FAIL | - |
| 00117 | 00117-us-160-config-option-autocleanupfeature | Config option autoCleanUpFeatureBranchesAfterMergedPR: delete feature branches after merged PR + sync, never protected branches | completed | mid | github | 2026-12-13 | FAIL | - |
| 00118 | 00118-us-162-review-loop-proactive-same-class | Review loop: proactive same-class sweep in fixer prompts + defect-class hint in reviewer prompts (prompt/protocol only) | completed | mid | github | 2026-12-13 | FAIL | - |
| 00119 | 00119-us-170-retro-retro-101-formalize-split | Retro RETRO-101: formalize split-judge completion for truncated Step 5 diffs | completed | mid | github | 2026-12-13 | FAIL | - |
| 00120 | 00120-us-171-retro-retro-102-sdw-run-resume-m | Retro RETRO-102: sdw-run resume must re-drive ship convergence/merge for review_pending runs | completed | mid | github | 2026-12-13 | FAIL | - |
| 00121 | 00121-us-172-retro-retro-103-update-pr-descri | Retro RETRO-103: update PR descriptions via REST pulls endpoint (GraphQL Projects deprecation) | completed | mid | github | 2026-12-13 | FAIL | - |
| 00122 | 00122-us-173-retro-retro-104-pin-worker-envir | Retro RETRO-104: pin worker environment determinism (Node 22, clean NODE_TEST_CONTEXT, memo PATH) in dispatch prompts | completed | mid | github | 2026-12-13 | FAIL | - |
| 00123 | 00123-us-174-retro-retro-105-allow-no-change | Retro RETRO-105: allow no-change task completion in task finish for already-satisfied tasks | completed | mid | github | 2026-12-13 | FAIL | - |
| 00124 | 00124-us-179-llmconfig-xhigh-max-default-effort | Add xhigh, max, and default effort options to llmConfig | completed | mid | github | 2026-12-13 | FAIL | - |
| 00125 | 00125-us-182-ship-pr-resolution-llm-model-attribution | sdw-ship-pr resolution comments show 'LLM model: sdw-ship-pr' instead of acting agent canonical model | completed | mid | github | 2026-12-13 | FAIL | - |
| 00126 | 00126-us-185-task-prompt-spec-prefix-id | Prefix generated task prompt ids with the spec number (e.g. 00124-task-1-impl) | completed | mid | github | 2026-12-13 | FAIL | - |
| 00127 | 00127-us-188-analysis-sdw-run-token-load-per | Analysis: sdw-run token load per dispatch and safe line-count reduction (v0.11.0 baseline) | completed | mid | github | 2026-12-13 | FAIL | - |
| 00128 | 00128-sdw-ship-pr-native-check-watch-never-ass | sdw-ship-pr native check watch never associates Actions runs on gh without pr checks --json and can block unbounded on a queued run | completed | mid | local | 2026-12-13 | FAIL | - |
| 00129 | 00129-us-193-sdw-retro-session-transcript-fin | sdw-retro: session transcript finder misses the current OpenCode session (roots exclude the opencode data directory) | completed | mid | github | 2026-12-13 | FAIL | - |
| 00130 | 00130-us-195-sdw-run-prompt-hash-pins-embed-c | sdw-run prompt hash pins embed checkout-absolute paths and fail on other machines | completed | mid | github | 2026-12-13 | FAIL | - |
| 00131 | 00131-us-194-sdw-spec-import-synthesized-acce | sdw-spec import: synthesized acceptance criteria are malformed EARS from checklist text | completed | mid | github | 2026-12-13 | FAIL | - |
| 00132 | 00132-us-197-sdw-ship-pr-convergence-waits-lo | sdw-ship-pr: convergence waits log no progress, so healthy native-watch and poll waits look like hangs | completed | mid | github | 2026-12-13 | FAIL | - |
| 00133 | 00133-us-201-harness-auto-detection-add-agy-d | Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix | completed | mid | github | 2026-12-14 | FAIL | - |
| 00134 | 00134-us-200-feat-reconstructable-constitutio | feat: reconstructable constitution — detailed current-state bundle + experimental reverse-specs generated only from constitution | completed | mid | github | 2026-12-14 | FAIL | - |
| 00135 | 00135-us-200-reverse-specs-from-constitution-only | feat: experimental reverse-specs generated only from constitution | completed | mid | github | 2026-12-14 | FAIL | - |
| 00136 | 00136-us-206-feat-sdw-memory-sdw-rules-query | feat(sdw-memory, sdw-rules): query constitution and execution history to enrich spec authoring and task/fix loops | completed | mid | github | 2026-12-14 | FAIL | - |
| 00137 | 00137-us-207-fix-pr-check-wait-job-must-termi | fix: PR-check wait job must terminate on empty/malformed check rollup, not loop unbounded | completed | mid | github | 2026-12-14 | FAIL | - |
| 00138 | 00138-us-208-fix-fail-fast-when-test-and-sdw | fix: fail fast when test and sdw-run gates run under non-pinned Node (22.x required) | completed | mid | github | 2026-12-14 | FAIL | - |
| 00139 | 00139-us-209-fix-sdw-spec-import-stop-duplica | fix(sdw-spec import): stop duplicating body AC section and fix closed-lexicon noun classification | completed | mid | github | 2026-12-14 | FAIL | - |
| 00140 | 00140-v01-us-210-chore-verify-and-remove-stale-me | chore: verify and remove stale memo traps already fixed (batch, DAG, spec-index, gh, delivery) | completed | mid | github | 2026-12-14 | FAIL | - |
| 00141 | 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory | feat(sdw-spec, sdw-run, sdw-memory): every spec ends with memory reconciliation; forget traps fixed by the spec | completed | mid | github | 2026-12-14 | FAIL | - |
| 00142 | 00142-feat-sdw-run-turbo-short-path-skips-dag- | feat(sdw-run): --turbo short path skips DAG, judge, and local code review; PR fix/converge loop retained | completed | mid | local | 2026-12-14 | FAIL | - |
| 00143 | 00143-us-217-fix-sdw-batch-sdw-run-re-delegat | fix(sdw-batch, sdw-run): re-delegating a failed turbo run re-enters full DAG/judge path while mode stays locked turbo | completed | mid | github | 2026-12-15 | FAIL | - |
| 00144 | 00144-v01-us-214-docs-website-youtube-tutorial-sc | docs(website): SDW text tutorial guide covering all features and workflows (video-ready) | completed | mid | github | 2026-12-15 | PASS | - |
| 00145 | 00145-v01-us-215-feat-sdw-config-optional-harness | feat(sdw-config): optional harness autoload plan/apply for consumer instruction files (permission-gated, duplicate-checked) | completed | mid | github | 2026-12-15 | FAIL | - |
| 00146 | 00146-v01-us-220-feat-sdw-batch-status-auto-shows | feat(sdw-batch): status auto-shows a queue table with batch state (or clear no-batch/paused messaging) | completed | mid | github | 2026-12-15 | FAIL | - |
| 00147 | 00147-v02-us-222-feat-check-analyze-and-adapt-pro | feat: check, analyze and adapt project for Node 22, 24 and 26 compatibility (22+) | completed | mid | github | 2026-12-15 | PASS | - |
| 00148 | 00148-v01-us-223-feat-sdw-project-init-llm-guided | feat(sdw-project): init - LLM-guided new-project skeleton (config, skills, AGENTS.md, .sdw, constitution on, PROJECT.PRD draft, first specs) | completed | mid | github | 2026-12-15 | FAIL | - |
| 00149 | 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec | feat(sdw-spec, sdw-run, sdw-project): two-area spec, human prose on top and executor-grade agent instructions below, with enhanced constitution detailing | completed | mid | github | 2026-12-15 | FAIL | - |
| 00150 | 00150-v02-us-226-chore-scripts-spike-checkjs-typi | chore(scripts): spike checkJs typing over sdw-config and core sdw-run modules | pending | mid | github | 2026-12-29 | PASS | - |
| 00151 | 00151-us-235-perf-sdw-run-sdw-ship-pr-affecte | perf(sdw-run,sdw-ship-pr): affected-file test selection during the run; full suite only at ship | completed | mid | github | 2026-12-15 | FAIL | - |
| 00152 | 00152-affected-file-test-selection-foundation- | affected-file test selection foundation config selector module and during-run gates (split 00151-a of issue 235) | completed | mid | local | 2026-12-15 | FAIL | - |
| 00153 | 00153-affected-file-test-selection-completion- | affected-file test selection completion worker prompts full-tests flag and docs (split 00151-b of issue 235) | completed | mid | local | 2026-12-15 | FAIL | - |
| 00154 | 00154-sdw-config-optional-harness-autoload-pla | sdw-config optional harness autoload plan and apply core flow (split 00145-a of issue 215) | completed | mid | local | 2026-12-15 | FAIL | - |
| 00155 | 00155-harness-autoload-refusals-doctor-warning | harness autoload refusals doctor warning snippet single-source and install docs (split 00145-b of issue 215) | completed | mid | local | 2026-12-15 | FAIL | - |
| 00156 | 00156-sdw-config-init-optional-autoload-hint-p | sdw-config init optional autoload hint plan ranked confirmation and skip fallback (split 00154-a of issue 215) | completed | mid | local | 2026-12-15 | FAIL | - |
| 00157 | 00157-autoload-apply-insertion-idempotence-and | autoload apply insertion idempotence and already-configured guard (split 00154-b of issue 215) | completed | mid | local | 2026-12-15 | FAIL | - |
| 00158 | 00158-us-228-docs-reposition-readme-website-a | docs: reposition README/website around SDD + TDD with professional guardrails; drop workflow-skills remake framing | completed | mid | github | 2026-12-15 | PASS | - |
| 00159 | 00159-us-232-feat-config-make-turbo-size-guar | feat(config): make turbo size guardrail limits configurable (turboGuardrailMaxAcs, turboGuardrailMaxTargetFiles) | completed | mid | github | 2026-12-15 | FAIL | - |
| 00160 | 00160-us-233-feat-sdw-spec-sdw-router-write-s | feat(sdw-spec,sdw-router): write SCM issues in spec format; default to issue during active runs | completed | mid | github | 2026-12-15 | FAIL | - |
| 00161 | 00161-us-234-feat-sdw-run-parallel-dag-dispat | feat(sdw-run): parallel DAG dispatch of independent tasks behind enableParallelDAG (default false) | completed | mid | github | 2026-12-15 | FAIL | - |
| 00162 | 00162-us-237-feat-config-sdw-run-configurable | feat(config,sdw-run): configurable DAG decomposition thresholds (dag.maxUnits, dag.maxAcsPerUnit, dag.maxFilesPerUnit) | completed | mid | github | 2026-12-15 | FAIL | - |
| 00163 | 00163-us-241-feat-sdw-batch-queue-table-shows | feat(sdw-batch): queue table shows start/end/elapsed timing per item and whole queue | completed | mid | github | 2026-12-15 | FAIL | - |
| 00164 | 00164-us-242-fix-sdw-run-test-selection-dynam | fix(sdw-run): test_selection dynamic-specifier check false-positives on string-embedded require(), forcing full suite for test-only changes | completed | mid | github | 2026-12-15 | FAIL | - |
| 00165 | 00165-us-243-fix-sdw-config-publish-retro-can | fix(sdw-config): publish retro.candidateMode/Model/Effort in both config.schema.json copies to match DEFAULT_SCHEMA and sdw-retro consumer | completed | mid | github | 2026-12-15 | FAIL | - |
| 00166 | 00166-us-246-spec-template-full-title-on-top | Spec template: full title on top, human prose, and one Implementation Plan area; remove legacy format compatibility and make the constitution format-independent | completed | mid | github | 2026-12-15 | PASS | - |
| 00167 | 00167-us-247-fix-sdw-run-sdw-rules-gate-revie | fix(sdw-run,sdw-rules): gate review-fix commits on verification; doctor must scan product-skill purity | completed | mid | github | 2026-12-15 | FAIL | - |
| 00168 | 00168-us-251-feat-sdw-run-pre-flight-stalenes | feat(sdw-run): pre-flight staleness gate (block normal runs on registry-completed; Step 2 already-satisfied advisory) | completed | mid | github | 2026-12-15 | FAIL | - |
| 00169 | 00169-us-254-fix-sdw-run-dag-task-fences-can | fix(sdw-run): DAG task fences can exclude spec-required files, caught only at Step 4 gate (config template sync) | completed | mid | github | 2026-12-16 | FAIL | - |
| 00170 | 00170-turbo-guardrail-resolution-split-00159-a | configurable turbo guardrail limits: resolution, validation, and enforcement (split 00159-a of issue 232) | completed | mid | local | 2026-12-15 | FAIL | - |
| 00171 | 00171-turbo-guardrail-snapshot-docs-split-00159-b | configurable turbo guardrail limits: manifest snapshot, run-state recording, docs and tests (split 00159-b of issue 232) | completed | mid | local | 2026-12-15 | FAIL | - |
| 00172 | 00172-scm-issue-create-two-layer-active-routing-split-00160-a | SCM issue create, two-layer issue bodies, and active-run routing (split 00160-a of issue 233) | completed | mid | local | 2026-12-16 | FAIL | - |
| 00173 | 00173-scm-routing-fallback-tests-docs-split-00160-b | SCM routing fallback tests and documentation sync (split 00160-b of issue 233) | completed | mid | local | 2026-12-16 | FAIL | - |
| 00174 | 00174-us-263-feat-sdw-run-give-every-dispatch | feat(sdw-run): give every dispatched agent role a capability brief in its prompt | completed | mid | github | 2026-12-16 | FAIL | - |
| 00175 | 00175-us-265-feat-sdw-ship-pr-include-a-spec | feat(sdw-ship-pr): include a spec delivery summary in generated PR bodies | completed | mid | github | 2026-12-16 | FAIL | - |
| 00176 | 00176-us-266-perf-sdw-run-sdw-batch-map-order | perf(sdw-run,sdw-batch): map ordered-step deliverables into DAG tasks and stop non-target paths from inflating the turbo file count | completed | mid | github | 2026-12-16 | PASS | - |
| 00177 | 00177-us-272-perf-sdw-run-slim-judge-review-loop | perf(sdw-run): slim Step 5 judge (capped diff, no judge-internal full-suite rerun) and early-stop Step 7 review after clean round 1 | completed | mid | github | 2026-12-16 | PASS | - |
| 00178 | 00178-us-273-perf-sdw-run-ship-pr-dedupe-test-gates | perf(sdw-run,sdw-ship-pr): dedupe Step 4 and Step 8 test gates via tree-hash gate record | completed | mid | github | 2026-12-16 | PASS | - |
| 00179 | 00179-us-279-fix-sdw-ship-pr-stop-truncating | fix(sdw-ship-pr): stop truncating the PR delivery summary and regenerate the PR body on reuse/push | completed | mid | github | 2026-12-17 | PASS | - |
| 00180 | 00180-us-280-fix-sdw-ship-pr-observe-existing | fix(sdw-ship-pr): observe existing PR state before pre-PR gates so resume after merge exits cleanly | completed | mid | github | 2026-12-17 | PASS | - |
| 00181 | 00181-us-281-fix-sdw-spec-emit-the-invariants | fix(sdw-spec): emit the Invariants & Edge Cases scaffold exactly once on import | completed | mid | github | 2026-12-17 | PASS | - |
| 00182 | 00182-us-282-fix-sdw-run-ordered-step-tasks-w | fix(sdw-run): ordered-step tasks with no ACs can finish evidence validation | completed | mid | github | 2026-12-17 | PASS | - |
| 00183 | 00183-us-287-fix-sdw-run-turbo-runs-persist-r | fix(sdw-run): turbo runs persist required regression tests instead of discarding them | completed | mid | github | 2026-12-17 | PASS | - |
| 00184 | 00184-us-288-fix-sdw-run-sdw-config-detect-ll | fix(sdw-run,sdw-config): resolve llmConfig at each dispatch so mid-session model changes apply to the next dispatch | completed | mid | github | 2026-12-17 | PASS | - |
| 00185 | 00185-us-289-fix-sdw-spec-issue-create-derive | fix(sdw-spec): issue create derives the remote title from the body H1 | completed | mid | github | 2026-12-17 | PASS | - |
| 00186 | 00186-us-293-fix-sdw-run-turbo-target-file-re | fix(sdw-run): turbo target-file resolution counts Exact-files declarations so the task write set covers the specification files | completed | mid | github | 2026-12-17 | PASS | - |
| 00187 | 00187-us-294-fix-sdw-run-harness-detection-pr | fix(sdw-run): harness detection prefers the running session over installed-harness markers so subagents inherit the session harness | completed | mid | github | 2026-12-18 | PASS | - |
| 00188 | 00188-us-299-fix-sdw-project-reverse-specs-ge | fix(sdw-project): reverse-specs generation fails authoring validation on prohibition-bearing areas | completed | mid | github | 2026-12-18 | PASS | - |
| 00189 | 00189-us-300-fix-sdw-run-task-prompt-evidence | fix(sdw-run): task prompt evidence schema omits exactFileWaivers and other task-finish fields workers need | completed | mid | github | 2026-12-18 | PASS | - |
| 00190 | 00190-us-301-fix-sdw-run-generated-task-promp | fix(sdw-run): generated task prompts contradict subagent finish ownership (Finish Command tells worker to run task finish, host owns submission) | completed | mid | github | 2026-12-18 | PASS | - |
| 00191 | 00191-us-307-fix-sdw-run-command-mode-prompt | fix(sdw-run): command-mode prompt template rewrite can silently no-op when template wording changes | completed | mid | github | 2026-12-18 | PASS | - |
| 00192 | 00192-us-308-fix-sdw-run-stale-prompt-contrac | fix(sdw-run): stale prompt-contract assertions outside task fence surface only after worker runs full suite | completed | mid | github | 2026-12-18 | PASS | - |
| 00193 | 00193-us-312-fix-sdw-ship-pr-already-merged-o | fix(sdw-ship-pr): already-merged observation shadows an open PR on reused head branches | completed | mid | github | 2026-12-18 | PASS | - |
| 00194 | 00194-us-315-sdw-run-dag-planner-task-write-s | sdw-run dag_planner: task write-sets omit files the implementation actually needs | completed | mid | github | 2026-12-21 | PASS | - |
| 00195 | 00195-fix-sdw-spec-generator-generated-specs-m | fix(sdw-spec generator): generated specs must be right at generation, not fail validation later | completed | mid | local | 2026-12-21 | PASS | - |
| 00196 | 00196-fix-sdw-run-enforce-spec-declared-test-o | fix(sdw-run): enforce spec-declared test obligations and exact-files list parsing | completed | mid | local | 2026-12-21 | PASS | - |
| 00197 | 00197-us-317-feat-sdw-ship-pr-surface-live-pr | feat(sdw-ship-pr): surface live progress while the code-review subagent runs (verbosity + pollable output) | completed | mid | github | 2026-12-21 | PASS | - |
| 00198 | 00198-website-add-a-left-menu-with-topics-to-t | Website: add a left menu with topics to the constitution page | completed | mid | local | 2026-12-22 | PASS | - |
| 00199 | 00199-evaluate-gemini-helium-and-hydrogen-mode | Evaluate Gemini Helium and Hydrogen models for SDW compatibility, improve agy CLI harness and auto-detection, and suggest low-cost high-benefit llmConfig profiles | completed | mid | local | 2026-12-22 | PASS | - |
| 00200 | 00200-add-named-llm-configuration-profiles-def | Add named LLM configuration profiles (default, opencode, antigravity) and top-level activeProfile selector in config.json | completed | mid | local | 2026-12-22 | PASS | - |
| 00201 | 00201-opencode-cheaper-and-opencode-max-llm-profiles | Add opencode-cheaper and opencode-max builtin LLM profiles (custom profiles resolve since 00200) | completed | mid | local | 2026-12-22 | PASS | - |
| 00202 | 00202-us-327-fix-sdw-run-dag-planner-extracts | fix(sdw-run): dag_planner extracts prose/code fragments and drops declared Exact files from task write sets | completed | mid | github | 2026-12-22 | PASS | - |
| 00203 | 00203-us-322-bin-review-dry-run-cjs-sync-loca | bin/review-dry-run.cjs: sync local dry-run with agentic-code-reviewers PR review workflow | completed | mid | github | 2026-12-22 | PASS | - |
| 00204 | 00204-sdw-monitor-readonly-core-and-router | feat(sdw-monitor): add read-only monitoring skill core and sdw-router integration | completed | mid | local | 2026-12-23 | PASS | - |
| 00205 | 00205-sdw-monitor-error-event-capture-hooks | feat(sdw-monitor): add opt-in --capture-errors mode, fail-open emitter, and skill error hooks | completed | mid | local | 2026-12-23 | PASS | - |
| 00206 | 00206-us-331-feat-sdw-monitor-add-read-only-r | feat(sdw-retro,sdw-config): ingest explicit --events and retro.events monitor logs (closes #331) | completed | mid | github | 2026-12-23 | PASS | - |
| 00207 | 00207-us-333-enhance-docs-sticky-constitution | enhance(docs): sticky constitution left menu and floating go-to-top button | completed | mid | github | 2026-12-23 | PASS | - |
| 00208 | 00208-us-334-chore-repo-track-sdw-state-run-a | chore(repo): track .sdw/state run artifacts in git and stop ignoring them | completed | mid | github | 2026-12-23 | PASS | 2026-12-23 |
| 00209 | 00209-us-340-chore-memory-fix-occurrence-rank | chore(memory): fix occurrence-ranked unfixed spec-memo traps for spec-driven-workflow (2026-12-23 audit) | completed | mid | github | 2026-12-23 | PASS | - |
| 00210 | 00210-sdw-ship-pr-help-unknown-flags | fix(sdw-ship-pr): add --help and reject unknown flags before shipping | completed | mid | local | 2026-12-23 | PASS | - |
| 00211 | 00211-sdw-spec-import-dedupe-prefix-race | fix(sdw-spec): refuse duplicate imports from unmerged deliveries and allocate prefixes atomically | completed | mid | local | 2026-12-23 | PASS | - |
| 00212 | 00212-test-memo-vault-isolation | fix(tests): keep sdw-fixer memo tests from minting vault projects | completed | mid | local | 2026-12-23 | PASS | - |
| 00213 | 00213-sdw-run-task-finish-error-surface | fix(sdw-run): surface git commit stderr in task finish checkpoint failures | completed | mid | local | 2026-12-23 | PASS | - |
| 00214 | 00214-sdw-run-review-fix-dirty-baseline | fix(sdw-run): ignore pre-existing unowned dirt in review fix-finish fence | completed | mid | local | 2026-12-23 | PASS | - |
| 00215 | 00215-us-338-fix-sdw-run-infer-dispatch-ident | fix(sdw-run): infer dispatch identity provider for slashless model IDs (e.g., Google Gemini on antigravity) | completed | mid | github | 2026-12-23 | PASS | - |
| 00216 | 00216-us-342-feat-sdw-run-brainstorm-native-h | feat(sdw-run): brainstorm native harness auto-compaction between workflow steps (agent-agnostic context check) | completed | mid | github | 2026-12-23 | PASS | - |
| 00217 | 00217-us-341-enhance-sdw-spec-collision-free | enhance(sdw-spec): collision-free spec prefixes for concurrent SCM imports across developers | completed | mid | github | 2026-12-23 | PASS | - |
| 00218 | 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip | feat(sdw-yolo): add sdw-yolo workflow-skip skill and sdw-router integration | completed | mid | local | 2026-12-23 | PASS | - |
| 00219 | 00219-us-350-fix-sdw-retro-aggregate-local-st | fix(sdw-retro): aggregate local Step 7 code-review rounds and findings | completed | mid | github | 2026-12-23 | PASS | - |
| 00220 | 00220-us-351-fix-sdw-run-prevent-duplicate-st | fix(sdw-run): prevent duplicate Step 7 review round records and overwritten reports | completed | mid | github | 2026-12-23 | PASS | - |
| 00221 | 00221-us-352-fix-sdw-run-sdw-config-validate | fix(sdw-run,sdw-config): validate activeProfile models against executing harness and record model fallback | completed | mid | github | 2026-12-23 | PASS | - |
| 00222 | 00222-us-353-chore-specs-retire-or-migrate-le | chore(specs): retire or migrate legacy spec-invalid and spec-unregistered doctor findings | completed | mid | github | 2026-12-23 | PASS | - |
| 00223 | 00223-us-359-feat-sdw-config-sdw-ship-pr-sdw | feat(sdw-config,sdw-ship-pr,sdw-run): add includeStateArtifacts config key for delivery commits and PRs | completed | mid | github | 2026-12-23 | PASS | - |
| 00224 | 00224-us-366-feat-repo-add-repository-local-s | feat(repo): add repository-local sdw-release skill for automated version releases | completed | mid | github | 2026-12-24 | PASS | - |
| 00225 | 00225-us-367-feat-sdw-config-sdw-run-sdw-spec | feat(sdw-config,sdw-run,sdw-spec): add strictMode spec-readiness guardrail and sdw-spec grill/refine interview mode | completed | mid | github | 2026-12-24 | PASS | - |
| 00226 | 00226-us-368-feat-sdw-run-honor-useworktrees | feat(sdw-run): honor useWorktrees in every run mode with safe per-task worktree isolation | completed | mid | github | 2026-12-24 | PASS | - |
| 00376 | 00376-us-376-feat-sdw-run-sdw-spec-defer-docu | feat(sdw-run,sdw-spec): defer documentation, constitution, and other non-essential updates to separate specs runnable in multiple batches | pending | mid | github | 2026-12-24 | PASS | - |
| 00377 | 00377-us-377-sdw-run-wire-fault-injection-ver | sdw-run: wire fault-injection verification as an opt-in Step 4 gate substep | completed | mid | github | 2026-12-24 | PASS | - |
| 00378 | 00378-us-378-feat-sdw-verify-ad-hoc-skill-to | feat(sdw-verify): ad-hoc skill to adversarially verify a spec against the current branch and propose follow-up work | completed | mid | github | 2026-12-24 | PASS | - |
| 00385 | 00385-us-385-feat-sdw-security-checks-sdw-shi | feat(sdw-security-checks,sdw-ship-pr,sdw-run): add privacy redaction and commit/push/PR leak gates | completed | mid | github | 2026-12-25 | PASS | - |
| 00386 | 00386-us-386-fix-sdw-run-fail-closed-on-missi | fix(sdw-run): fail closed on missing or invalid task worktree in task finish | completed | mid | github | 2026-12-25 | PASS | - |
| 00387 | 00387-us-387-fix-sdw-run-preflight-every-comm | fix(sdw-run): preflight every command-mode worktree before executing any task | completed | mid | github | 2026-12-25 | PASS | - |
| 00388 | 00388-us-388-fix-sdw-run-accept-clean-no-chan | fix(sdw-run): accept clean no-change worktrees after parallel integration advances primary HEAD | completed | mid | github | 2026-12-25 | PASS | - |
| 00389 | 00389-us-389-fix-sdw-run-make-subagent-worktr | fix(sdw-run): make subagent worktree prompts anchor evidence paths to primary state | completed | mid | github | 2026-12-25 | PASS | - |
| 00390 | 00390-us-390-fix-sdw-run-reject-nested-non-gi | fix(sdw-run): reject nested non-git workspaces during worktree preflight | completed | mid | github | 2026-12-25 | PASS | - |
| 00391 | 00391-us-391-fix-sdw-run-preserve-the-shared | fix(sdw-run): preserve the shared wave base commit for parallel rejoin dispatch | completed | mid | github | 2026-12-25 | PASS | - |
| 00398 | 00398-us-398-enforce-configured-effort-varian | Enforce configured effort variants in sdw-run dispatch prompts and harness commands | completed | mid | github | 2026-12-25 | PASS | - |
| 00399 | 00399-us-399-chore-skills-audit-and-simplify | chore(skills): audit and simplify all skills for weaker-model adherence, source-of-truth reuse, and sdw-verify fidelity | completed | mid | github | 2026-12-26 | PASS | - |
| 00403 | 00403-us-403-audit-all-skills-and-sdw-router | Audit all skills and sdw-router routes to cover missing prompt intents | completed | mid | github | 2026-12-26 | PASS | - |
| 00404 | 00404-us-404-strengthen-sdw-rules-interaction | Strengthen sdw-rules interaction_modes.md to prevent unconsented file edits | completed | mid | github | 2026-12-26 | PASS | - |
| 00406 | 00406-us-406-add-2-tier-harness-testing-split | Add 2-tier harness testing split with a central pinHarness helper | completed | mid | github | 2026-12-26 | PASS | - |
| 00407 | 00407-us-407-segregate-change-scoped-spec-con | Segregate change-scoped spec conformance tests from the product validation suite | completed | mid | github | 2026-12-26 | PASS | - |
| 00410 | 00410-us-410-remove-orch-role-and-add-enablem | Remove orch role and add enableMultiAgent and per-role agent config | completed | mid | github | 2026-12-26 | PASS | - |
| 00411 | 00411-us-411-add-sdw-runner-cjs-per-role-cli | Add sdw_runner.cjs per-role CLI dispatcher for sdw-run, sdw-batch, and sdw-yolo | completed | mid | github | 2026-12-26 | PASS | - |
| 00414 | 00414-us-414-fix-pinharness-isconfiglike-misc | Fix pinHarness isConfigLike misclassifying marker-only env objects as config | completed | mid | github | 2026-12-27 | PASS | - |
| 00415 | 00415-us-415-remove-stale-orch-role-examples | Remove stale orch role examples from sdw-config reference docs | completed | mid | github | 2026-12-27 | PASS | - |
| 00418 | 00418-us-418-fix-conformance-tests-cjs-silent | Fix conformance_tests.cjs silently skipping symlinks instead of failing closed with exit 2 | completed | mid | github | 2026-12-27 | PASS | - |
| 00420 | 00420-us-420-enforce-spec-invariants-negative | Enforce spec invariants, negative scenarios, and reference sweeps in authoring and run gates | completed | mid | github | 2026-12-27 | PASS | - |
| 00421 | 00421-us-421-fix-opencode-run-command-format | Fix opencode run command format in sdw_runner.cjs and harness_adapters.cjs (use -m model#variant instead of --variant) | completed | mid | github | 2026-12-27 | PASS | - |
| 00423 | 00423-us-423-reject-symlinked-conformance-roo | Reject symlinked conformance root and spec directories that escape the project | completed | mid | github | 2026-12-27 | PASS | - |
| 00424 | 00424-us-424-docs-only-launch-polish-highligh | Docs-only launch polish: highlight delivered batch features and add a top-10 home-page power list | completed | mid | github | 2026-12-27 | PASS | - |
| 00427 | 00427-us-427-add-a-technical-run-datasheet-se | Add a technical run datasheet section to generated pull-request bodies | completed | mid | github | 2026-12-27 | PASS | - |
| 00430 | 00430-us-430-enforce-risk-traceability-valida | Enforce risk traceability validation on unlabelled tracker draft specs | completed | mid | github | 2026-12-27 | PASS | - |
| 00431 | 00431-us-431-reject-risk-bullets-that-cite-no | Reject risk bullets that cite nonexistent acceptance-criteria ids | completed | mid | github | 2026-12-27 | PASS | - |
| 00432 | 00432-us-432-add-loop-flag-to-sdw-batch-for-c | Add --loop flag to sdw-batch for continuous SCM issue import and enqueue | completed | mid | github | 2026-12-27 | PASS | - |
| 00433 | 00433-us-433-remove-stale-opencode-variant-do | Remove stale opencode `--variant` docs and refresh constitution after the `model#effort` fix | completed | mid | github | 2026-12-27 | PASS | - |
| 00434 | 00434-us-434-reduce-overall-test-suite-size-t | Reduce overall test suite size to durable product-quality coverage and segregate legacy pre-00407 tests | completed | mid | github | 2026-12-27 | PASS | - |
| 00436 | 00436-us-436-keep-run-datasheet-step-8-status | Keep Run datasheet Step 8 status and total duration accurate across retries and PR reuse | completed | mid | github | 2026-12-27 | PASS | - |
| 00437 | 00437-us-437-normalize-run-datasheet-duration | Normalize Run datasheet duration rounding to avoid 1m 60s | completed | mid | github | 2026-12-27 | PASS | - |
| 00439 | 00439-us-439-prevent-loop-validation-or-commi | Prevent --loop validation or commit failures from leaving orphan specs that are silently skipped on resume | completed | mid | github | 2026-12-27 | PASS | - |
| 00440 | 00440-us-440-scope-sdw-batch-loop-import-comm | Scope sdw-batch --loop import commits to the imported spec and index only | completed | mid | github | 2026-12-27 | PASS | - |
| 00445 | 00445-us-445-fix-run-datasheet-dispatch-and-s | Fix Run datasheet dispatch and step durations from persisted state timestamps | completed | mid | github | 2026-12-27 | PASS | - |
| 00446 | 00446-us-446-retire-58-legacy-test-files-flag | Retire 58 legacy test files flagged by conformance_tests audit (follow-up to #434) | completed | mid | github | 2026-12-27 | PASS | - |
| 00448 | 00448-us-448-complete-spec-00434-test-suite-r | Complete spec 00434 test-suite reduction and segregation so audit --check passes | completed | mid | github | 2026-12-27 | PASS | - |
| 00449 | 00449-us-449-fix-corpus-audit-test-case-extra | Fix corpus audit test-case extraction counting regex .test() calls and string literals | completed | mid | github | 2026-12-27 | PASS | - |
| 00451 | 00451-us-451-fix-stale-sdw-batch-constitution | Fix stale sdw-batch constitution marker so sdw_project check passes | completed | mid | github | 2026-12-27 | PASS | - |
| 00453 | 00453-us-453-preserve-step-8-startedat-and-fi | Preserve Step 8 startedAt and final datasheet timing across persistShipState | completed | mid | github | 2026-12-27 | PASS | - |
| 00456 | 00456-us-456-promote-sdw-watch-verify-to-a-sh | Promote sdw-watch-verify to a shipped product skill with router, docs, site, and constitution coverage | completed | mid | github | 2026-12-27 | PASS | - |
| 00458 | 00458-us-458-reorder-pending-sdw-batch-loop-q | Reorder pending sdw-batch --loop queue items by verification priority | completed | mid | github | 2026-12-27 | PASS | - |
| 00459 | 00459-us-459-add-optional-four-level-verifica | Add optional four-level verification priority across sdw-spec, issue import, and verification skills | completed | mid | github | 2026-12-27 | PASS | - |
| 00461 | 00461-us-461-fix-00216-feasibility-study-auth | Fix 00216 feasibility study authoring validation failure | completed | mid | github | 2026-12-27 | PASS | - |
| 00462 | 00462-us-462-reconcile-go-no-go-draft-opencod | Reconcile go/no-go draft OpenCode probe path with contract-only validator | completed | mid | github | 2026-12-27 | PASS | - |
| 00463 | 00463-us-463-preserve-reproducible-00216-spik | Preserve reproducible 00216 spike contextChecks evidence | completed | mid | github | 2026-12-27 | PASS | - |
| 00464 | 00464-us-464-restore-durable-context-compacti | Restore durable context-compaction guardrail tests and remove stale references | completed | mid | github | 2026-12-27 | PASS | - |
| 00465 | 00465-us-465-sync-area-general-constitution-m | Sync area-general constitution marker and prose so sdw_project check clears general drift | completed | mid | github | 2026-12-27 | PASS | - |
| 00466 | 00466-us-466-fix-extracttestcases-regex-liter | Fix extractTestCases regex-literal and comment-trivia edge cases | completed | mid | github | 2026-12-27 | PASS | - |
| 00467 | 00467-us-467-use-test-index-fallback-for-dyna | Use test#<index> fallback for dynamic template-literal test names | completed | mid | github | 2026-12-27 | PASS | - |
| 00468 | 00468-us-468-add-multi-agent-dispatch-watchdo | Add multi-agent dispatch watchdog, stale-process detection, and recovery policy to sdw-runner | completed | mid | github | 2026-12-27 | PASS | - |
| 00470 | 00470-us-470-bring-full-npm-test-under-00448 | Bring full npm test under 00448 runtime ceiling and sync documented timing | completed | mid | github | 2026-12-27 | PASS | - |
| 00471 | 00471-us-471-persist-sdw-verify-plan-executio | Persist sdw-verify plan, execution history, and report under a configurable verifyDir | completed | mid | github | 2026-12-27 | PASS | - |
| 00473 | 00473-us-473-reject-scalar-json-artifacts-in | Reject scalar JSON artifacts in sdw_runner completed_unterminated harvest | completed | mid | github | 2026-12-27 | PASS | - |
| 00474 | 00474-us-474-propagate-evidence-artifact-path | Propagate evidence artifact paths through sdw_run multi-agent dispatch callers | completed | mid | github | 2026-12-27 | PASS | - |
| 00475 | 00475-us-475-expose-watchdog-state-dir-eviden | Expose watchdog state-dir, evidence, and runner flags in the sdw-yolo plan CLI | completed | mid | github | 2026-12-27 | PASS | - |
| 00483 | 00483-us-483-sync-area-general-constitution-m | Sync area-general constitution marker after 00453 fold reintroduces drift | completed | mid | github | 2026-12-27 | PASS | - |
| 00488 | 00488-us-488-sync-area-sdw-batch-constitution | Sync area-sdw-batch constitution marker after 00440 fold reintroduces drift | completed | mid | github | 2026-12-27 | PASS | - |
| 00490 | 00490-us-490-sync-area-sdw-spec-constitution | Sync area-sdw-spec constitution marker after 00459 fold reintroduces drift | completed | mid | github | 2026-12-27 | PASS | - |
| 00500 | 00500-us-500-bug-consumer-install-quickstart | bug(consumer-install): Quickstart install fails verification — skillsRoot default, missing specs index, sdw-release broken link, skills.sh audit block | completed | mid | github | 2026-12-27 | PASS | - |
| 00501 | 00501-us-501-feat-sdw-batch-sdw-run-sdw-route | feat(sdw-batch,sdw-run,sdw-router): Dual status/progress tables for sdw-batch and sdw-run sessions | completed | mid | github | 2026-12-27 | PASS | - |
| 00504 | 00504-us-504-feat-sdw-run-sdw-ship-pr-sdw-con | feat(sdw-run,sdw-ship-pr,sdw-config): Enforce Step 7 adversarial probes, upgrade reviewer model to muse-ember-1.1 max, and block Step 8 on constitution drift | completed | mid | github | 2026-12-28 | PASS | - |
| 00505 | 00505-us-505-fix-tests-replace-brittle-exact | fix(tests): Replace brittle exact synthesized-through equality checks in sdw_site_interactions.test.cjs with monotonic lower-bound checks | completed | high | github | 2026-12-28 | PASS | - |
| 00510 | 00510-us-510-fix-tests-guard-unit-tests-from | fix(tests): Guard unit tests from calling sdw-config check against live scmProvider github/ado | completed | high | github | 2026-12-28 | PASS | - |
| 00511 | 00511-us-511-fix-sdw-run-stamp-startedat-and | fix(sdw-run): Stamp startedAt and completedAt on Step 7 code_review state | completed | mid | github | 2026-12-28 | PASS | - |
| 00512 | 00512-us-512-fix-sdw-retro-deduplicate-repeat | fix(sdw-retro): Deduplicate repeated same-round entries in Review Findings | completed | low | github | 2026-12-28 | PASS | - |
| 00513 | 00513-us-513-fix-sdw-retro-exclude-scratch-dr | fix(sdw-retro): Exclude scratch draft files from find_session_transcript.cjs discovery | completed | mid | github | 2026-12-28 | PASS | - |
| 00515 | 00515-us-515-feat-sdw-run-sdw-config-dispatch | feat(sdw-run,sdw-config): dispatch host-owned roles through native subagents and external models through sdw_runner | completed | high | github | 2026-12-28 | PASS | - |
| 00516 | 00516-us-516-fix-tests-make-pr-ci-catch-live | fix(tests): Make PR CI catch live-root sdw_config check invocations before merge | completed | high | github | 2026-12-28 | PASS | - |
| 00518 | 00518-us-518-feat-sdw-verify-use-merged-pr-th | feat(sdw-verify): Use merged PR threads and comments as context to adjudicate verification findings | completed | mid | github | 2026-12-28 | PASS | - |
| 00521 | 00521-us-521-fix-tests-close-derived-root-and | fix(tests): Close derived-root and fail-closed gaps in the 00516 live-root guard | completed | mid | github | 2026-12-28 | PASS | - |
| 00531 | 00531-us-531-feat-sdw-cleanup-add-working-tre | feat(sdw-cleanup): Add working-tree hygiene scan with confirmed, reversible cleanup actions | completed | mid | github | 2026-12-28 | PASS | - |
| 00535 | 00535-us-535-fix-sdw-cleanup-classify-complet | fix(sdw-cleanup): classify completed batch manifests, ship logs, runner payloads, and scm-created receipts | completed | mid | github | 2026-12-29 | PASS | - |
| 00536 | 00536-us-536-feat-sdw-run-sdw-config-adapt-ds | feat(sdw-run,sdw-config): adapt dsh CLI dispatch for per-role model, effort, and opencode-go provider selection | completed | mid | github | 2026-12-29 | PASS | - |
| 00538 | 00538-us-538-fix-sdw-cleanup-fall-back-to-pro | fix(sdw-cleanup): fall back to provider/id when scm-created receipt direct specSlug is missing | completed | mid | github | 2026-12-29 | PASS | - |
| 00539 | 00539-us-539-fix-sdw-cleanup-resolve-pre-exis | fix(sdw-cleanup): resolve pre-existing terminal runner/ship leftovers when run state files are absent | completed | mid | github | 2026-12-29 | PASS | - |
| 00540 | 00540-us-540-test-sdw-cleanup-add-durable-reg | test(sdw-cleanup): add durable regression coverage for 00535 state-artifact classifiers | completed | mid | github | 2026-12-29 | PASS | - |
| 00546 | 00546-us-546-prepare-skills-package-for-clean | Prepare skills package for clean skills.sh visibility and audit pass | completed | mid | github | 2026-12-30 | PASS | - |
| 00547 | 00547-us-547-test-sdw-cleanup-isolate-missing | test(sdw-cleanup): isolate missing-run-state ship-pr log case and align 00540 AC2 with 00539 fallback | completed | mid | github | 2026-12-30 | PASS | - |
| 00548 | 00548-us-548-fix-sdw-cleanup-resolve-runner-e | fix(sdw-cleanup): resolve runner evidenceFile through symlinks before disposable classification | completed | mid | github | 2026-12-30 | PASS | - |
| 00549 | 00549-us-549-fix-sdw-run-deduplicate-multi-ag | fix(sdw-run): deduplicate multi-agent preflight binary probes, raise timeout, and retry transient ETIMEDOUT | completed | mid | github | 2026-12-30 | PASS | - |
| 00550 | 00550-us-550-test-remove-hardcoded-sdw-config | test: remove hardcoded .sdw/config.json profile values from tests or add an opencode-agy-testing profile | completed | mid | github | 2026-12-30 | PASS | - |
| 00553 | 00553-us-553-docs-sdw-run-correct-the-00549-v | docs(sdw-run): correct the 00549 validation command naming the deleted tests/sdw_runner.test.cjs | completed | mid | github | 2026-12-30 | PASS | - |
| 00561 | 00561-us-561-fix-sdw-config-sdw-project-sync | fix(sdw-config,sdw-project): sync directory-structure template and preserve code spans in constitution router generation | completed | mid | github | 2026-12-30 | PASS | - |
| 00564 | 00564-us-564-chore-sdw-release-relocate-sdw-r | chore(sdw-release): relocate sdw-release to .agents/skills/sdw-release/ with metadata.internal: true | completed | mid | github | 2026-12-30 | PASS | - |
| 00565 | 00565-us-565-chore-skills-package-audit-and-f | chore(skills,package): audit and fix skills frontmatter, metadata, and package.json conformance | completed | mid | github | 2026-12-30 | PASS | - |
| 00566 | 00566-us-566-chore-sdw-rules-skills-raise-ski | chore(sdw-rules,skills): raise SKILL.md budget from 120 to 150 lines, byte and word caps unchanged | completed | high | github | 2026-12-30 | PASS | - |
| 00571 | 00571-us-571-feat-sdw-run-sdw-config-fully-ad | feat(sdw-run,sdw-config): fully adapt the claude-code harness for llmConfig agent "claude" | completed | mid | github | 2026-12-31 | PASS | - |
| 00572 | 00572-us-572-feat-sdw-run-sdw-batch-reload-sd | feat(sdw-run,sdw-batch): reload .sdw/config.json at each workflow step boundary | completed | mid | github | 2026-12-31 | PASS | - |
| 00573 | 00573-us-573-refactor-sdw-run-sdw-config-abst | refactor(sdw-run,sdw-config): abstract agent runners behind pluggable base-class interface, one implementation per agent CLI | completed | mid | github | 2026-12-31 | PASS | - |
| 00576 | 00576-us-576-fix-sdw-run-include-exact-files | fix(sdw-run): include Exact-files new paths in writeSetDeclarations and respect dependency order in dag_planner | completed | mid | github | 2026-12-31 | PASS | - |
| 00580 | 00580-us-580-fix-sdw-retro-check-antigravity | fix(sdw-retro): check Antigravity transcript_full.jsonl directly before generic root scan | completed | mid | github | 2027-01-02 | PASS | - |
| 00581 | 00581-us-581-fix-sdw-run-handle-missing-evide | fix(sdw-run): handle missing --evidence file when opencode judge/reviewer prints valid JSON to stdout | completed | mid | github | 2027-01-02 | PASS | - |
| 00582 | 00582-us-582-fix-sdw-ship-pr-skip-git-branch | fix(sdw-ship-pr): skip git branch -D when local branch was already deleted by merge | completed | mid | github | 2027-01-02 | PASS | - |
| 00583 | 00583-us-583-fix-sdw-run-include-required-ris | fix(sdw-run): include required riskEvidence.<INV> keys in generated task prompt evidence template | completed | mid | github | 2027-01-02 | PASS | - |
| 00584 | 00584-us-584-chore-ci-adopt-agentic-code-review | chore(ci): adopt agentic-code-reviewers reusable review-remote.yml@release workflow | completed | mid | github | 2027-01-02 | PASS | - |
| 00586 | 00586-us-586-fix-sdw-spec-remove-stale-confor | fix(sdw-spec): remove stale conformance validation command from spec 00580 | completed | low | github | 2027-01-02 | PASS | - |
| 00588 | 00588-us-588-fix-sdw-spec-remove-stale-confor | fix(sdw-spec): remove stale conformance validation command from spec 00581 | completed | low | github | 2027-01-02 | PASS | - |
| 00595 | 00595-us-595-fix-sdw-ship-pr-sdw-project-auto | fix(sdw-ship-pr,sdw-project): automate or surface stale constitution area prose before Step 8 push | completed | mid | github | 2027-01-02 | PASS | - |
| 00596 | 00596-us-596-fix-sdw-batch-skip-already-autho | fix(sdw-batch): skip already-authored untracked specs in --loop issue discovery | completed | mid | github | 2027-01-02 | PASS | - |
| 00597 | 00597-us-597-fix-sdw-spec-reduce-false-positi | fix(sdw-spec): reduce false positives in validate_spec.cjs area-conflict heuristic | completed | mid | github | 2027-01-02 | PASS | - |
| 00598 | 00598-us-598-fix-sdw-run-exclude-untracked-pe | fix(sdw-run): exclude untracked pending rows from index.specs.md in Step 6 delivery commit | completed | mid | github | 2027-01-02 | PASS | - |
| 00600 | 00600-us-600-feat-sdw-rules-adopt-missing-kar | feat(sdw-rules): adopt missing Karpathy guidelines (reproduce-first, impossible-scenario handling, refactor baseline) | completed | high | github | 2027-01-02 | PASS | - |
| 00605 | 00605-us-605-fix-sdw-batch-sdw-run-reconcile | fix(sdw-batch,sdw-run): reconcile run-state terminal status with batch item status (00598 divergence) | completed | mid | github | 2027-01-02 | PASS | - |
| 00606 | 00606-us-606-feat-sdw-retro-ingest-antigravit | feat(sdw-retro): ingest Antigravity (agy) sqlite conversation transcripts | completed | mid | github | 2027-01-02 | PASS | - |
| 00607 | 00607-us-607-feat-sdw-watch-verify-cover-halt | feat(sdw-watch-verify): cover halted-batch open PRs, not only merged PRs | completed | mid | github | 2027-01-02 | PASS | - |
| 00608 | 00608-us-608-fix-sdw-retro-finder-must-find-a | fix(sdw-retro): finder must find active OpenCode session within entry budget | completed | mid | github | 2027-01-02 | PASS | - |
| 00609 | 00609-us-609-feat-sdw-batch-concurrent-sessio | feat(sdw-batch): concurrent-session guard at batch/working-tree level | completed | mid | github | 2027-01-02 | PASS | - |
| 00610 | 00610-us-610-feat-sdw-retro-sdw-monitor-surfa | feat(sdw-retro,sdw-monitor): surface missing monitor-event capture in batch retro | completed | mid | github | 2027-01-02 | PASS | - |
| 00618 | 00618-us-618-fix-sdw-watch-verify-auto-produc | fix(sdw-watch-verify): --auto produced no probes or issues (collapse into sdw-batch); add deterministic runner anchor | completed | high | github | 2027-01-02 | PASS | - |
## Lean-Core Cut (2026-10-25)

The `develop` line was reset to `c7b56fa` (2026-10-22, PR #38). The specifications below are archived because their implementation is not part of the lean baseline; each document stays in the tree as a design record.

| Spec | Reason |
|---|---|
| `00016` | Superseded by 00024, 00050, and 00051. |
| `00017` | Hashed acceptance-criteria ledger: 2,543 lines of self-graded evidence with no consumer; the Step 5 verdict plus the Step 7 review gate cover the same ground. |
| `00018` | Fresh-context verification and adversarial audit: 4,677 lines, and it was disabled in `.sdw/config.json` (`freshVerifyEnabled: false`). |
| `00019` | Run lock and revision guard: 2,030 lines; resume, per-task checkpoints, and the branch guard (00063) remain. |
| `00021` | Live monitor and telemetry stream: the event log was never read back. |
| `00022` | Harness diagnostics and workflow simulation: no consumer. |
| `00023` | Activity, standup, and explain reports: 2,926 lines, zero software delivered. |
| `00030` | Micro-task DAG classifier: the lean planner keeps one or two tasks; the target-file guard (00069) remains. |
| `00033` | Diagnostic run mode: the retrospective candidate list covers the same signal. |
| `00043` | Step-number progress headers: cosmetic. |
| `00052` | Fresh-subagent review isolation: already satisfied by the Step 7 delegation in `sdw-orch`. |
| `00053` | Batch auto-merge: reverted with the batch merge wave; the queue loops single runs and leaves merges to the operator. |

Not carried into this baseline: 00054, 00055, 00056, 00057, 00058, 00060, 00062, 00064, 00065, 00066, 00067, 00068, 00070, 00071 (delivered on `develop` after the cut point), and 00061, 00072, 00073, 00074, 00075 (drafts). The pre-cut state is preserved at tag `pre-cut-2026-10-25`.
