# Product Constitution — spec-driven-workflow
<!-- sdw-constitution:managed -->
- Updated: 2027-01-02 · Specs folded: 305 · Areas: 16

## Project summary

The product is currently delivered by 305 implemented specification(s) across 16 area(s): sdw-run, sdw-spec, agent-entrypoints, packaging, sdw-security-checks, scm, sdw-ship-pr, review-quality, general, sdw-fixer, sdw-memory, sdw-changelog, sdw-batch, sdw-retro, sdw-project, sdw-config.

## Project architecture

- Current stack choice: Node.js >=22.20.0 with CommonJS `.cjs` modules and standard-library APIs only (with `@opencode/cli` for local review/dispatch tooling); this stack is replaceable by an equivalent runtime.
- Binding observable contracts: the 8-step state machine, CLI subcommands and flags, run-state and artifact schemas, task evidence and dispatch envelope contracts, prompt template rendering guarantees, checkpoint tags, and exit codes (`0`, `1`, `2`, `4`, `5`) must stay observable on a rebuild.
- Template-driven prompt assembly: static dispatch prompt blocks live in `skills/sdw-run/templates/*.md` and are loaded fail-closed at render time with no embedded fallback copies, while conditionals, placeholders, and section ordering remain in `.cjs` builders. Normalized prompt hash pins exclude checkout-absolute paths so rendering verifies identically across machines.
- Shared role-brief catalog: every dispatched prompt opens with a role brief from `skills/sdw-run/references/role_briefs.md` showing provider, model, effective effort, and harness (stating any effort deviation, or an `unresolved` marker when a value cannot be resolved).
- Shared gate-record deduplication: `gate_record.cjs` keys passing Step 4 test-gate outcomes by content tree hash (including untracked test files), letting Step 8 skip local reruns only on an exact hash match while always failing closed on missing, corrupt, or mismatched records.
- **Binding observable contracts:** the `sdw-spec` and `validate_spec.cjs` CLI surfaces and flags, YAML frontmatter keys, authoring status transitions, canonical title-led format, `index.specs.md` nine-column escaped-pipe schema, EARS and risk-traceability validation rules, and exit codes must remain observable across rebuilds.
- Current stack choice: Node.js >=22.20.0 (replaceable); implemented using CommonJS `.cjs` modules and standard-library APIs.
- **Binding observable contracts:** CLI subcommands, routing behavior, skill discovery order, frontmatter expectations, output formats, and exit codes must stay observable across any rebuild.
- Current stack choice: Node.js >=22.20.0 (replaceable) with CommonJS `.cjs` helpers and standard-library APIs only (with `@opencode/cli` listed as a package dependency); an equivalent stack may replace this runtime without changing the contracts above.
- **Binding observable contracts:** canonical `skills/` directory layout, YAML frontmatter schema, `skillsRoot` resolution precedence, consumer `.agents/skills/` layout, and packaging verification exit codes must stay observable across any rebuild.
- Current stack choice: Node.js >=22.20.0 (replaceable) with CommonJS `.cjs` scripts and standard-library APIs only (with `@opencode/cli` listed as a package dependency); an equivalent stack may replace this runtime without changing the contracts above.
- **Binding observable contracts:** the `sdw_security_checks.cjs scan` CLI surface and flags, `securityChecksEnabled` config key, exit codes (`0`, `1`, `2`), secret-redacted finding schema, `# pragma: allowlist secret` suppression syntax, and fail-closed scanner error behavior must remain observable across rebuilds.
- Current stack choice: Node.js >=22.20.0 (replaceable); implemented using CommonJS `.cjs` modules and standard-library regex scanning over git inventories with no external binaries such as `ripgrep`.
- **Binding observable contracts:** the unified `ScmProvider` interface (`fetchWorkItem`, `queryWorkItems`, `createWorkItem`, `supportsNativeWatch`, `watchPrChecks`, `isPullRequestMerged`), the `scmProvider` config key, specification frontmatter coordinate keys, pull-request closing-reference syntax, GitHub Actions workflow triggers and permissions, static site build outputs, and non-zero failure exit codes must remain observable across rebuilds.
- Current stack choice: Node.js >=22.20.0 (replaceable); implemented using CommonJS `.cjs` modules and standard-library APIs, delegating remote calls to `gh` or `az` CLIs and publishing static HTML/CSS/JS assets from `docs/`.
- Binding observable contracts: CLI subcommands and flags, SCM provider contract (`github`, `ado`, `none`), `prePrBoard` and JSON report shapes, full-thread output format, resolution comment footer format, PR body delivery summary bounds, settle-gated merge semantics, and exit codes must stay observable on a rebuild.
- Provider abstraction: `GitHubProvider` and `AzureDevOpsProvider` share the unified SCM contract for pull-request lookup, creation, check status, native watch capability (`supportsNativeWatch()`), review-thread listing, thread resolution, and merge. Unsupported providers (including `gitea`) are rejected at the factory and config boundary.
- **Binding observable contracts:** CLI subcommands, base-resolution precedence, finding identifier/severity/JSON schemas, Markdown report format, and exit codes must stay observable across any rebuild.
- Current stack choice: Node.js >=22.20.0 (replaceable); CommonJS with standard-library APIs only (with `@opencode/cli` listed as a package dependency); an equivalent stack may replace this runtime without changing the contracts above.
- Current stack choice: Node.js >=22.20.0 with CommonJS `.cjs` modules and standard-library APIs only (with `@opencode/cli` for local review/dispatch tooling); this stack is replaceable by an equivalent runtime and module format.
- Binding observable contracts: CLI surfaces, configuration schema defaults and validation rules, file-based state and artifact formats, dispatch envelope contracts, exit codes, and harness-agnostic adapter behavior must remain observable on any rebuild.
- Shared helper boundaries: `pinHarness` isolates marker-only test environments deterministically, `conformance_tests.cjs` enforces fail-closed symlink discovery, and a single adapter registry drives canonical harness IDs, aliases, detection precedence, dispatch formatting, and the `harness.adapter` schema enum.
- Single-source configuration defaults: runtime configuration defaults derive directly from `.sdw/config.schema.json` rather than a duplicated hardcoded table, and both schema copies stay byte-identical.
- **Binding observable contracts:** findings intake schema, severity scoring rubric, sibling-search and memory-consultation order, JSON/Markdown report fields, and exit codes must stay observable across any rebuild.
- **Binding observable contracts:** the `sdw-memory` CLI subcommands and flags, unified entry model (`trap`, `gap`, `pattern`, `error`), backend contract under `skills/sdw-memory/scripts/backends/`, secret-rejection and no-op degradation guarantees, and `consult-skipped` reporting must remain observable across rebuilds.
- **Binding observable contracts:** CLI flags, config key semantics, entry Markdown layout, duplicate-detection rule, path-confinement validation, and exit codes must stay observable across any rebuild.
- **Binding observable contracts:** the `sdw-batch` CLI subcommands and flags, `.sdw/state/batch-{batchId}.json` manifest schema, item status values, pause exit codes (`4` and `5`), wall-clock timing display and `--json` raw output contract, and single-run delegation boundary with `sdw-run` must remain observable across rebuilds.
- Binding observable contracts: CLI subcommands and flags, deterministic friction signal names, report file formats (`<runId>.retro.md` and `<runId>.retro.json`), candidate validation schema and reason codes, read-only transcript discovery JSON output, and exit code semantics must stay observable on a rebuild.
- **Binding observable contracts:** the `sdw-project` subcommands and flags, `constitution.*` config keys, router/subfile managed markers, `agent-state` preservation semantics, ledger schema, drift and warning output formats, `reverse-specs` output fence, and exit codes must remain observable across rebuilds.
- Current stack choice: Node.js >=22.20.0 (replaceable); implemented using CommonJS `.cjs` modules and standard-library APIs with atomic temp-file-plus-rename writes.
- **Binding observable contracts:** CLI subcommands, schema-default propagation, `skillsRoot` resolution order, model-catalog validation order, `autoload-plan`/`autoload-apply` marker semantics, and exit codes must stay observable across any rebuild.

## Areas

| Area | Summary | Specs | Details |
|---|---|---|---|
| sdw-run | `sdw-run` executes exactly one specification through an eight-step, state-backed pipeline from ingestion and refinement through DAG decomposition, isolated i... | 76 | [area-sdw-run.md](constitution/area-sdw-run.md) |
| sdw-spec | `sdw-spec` owns the specification lifecycle end to end: bootstrapping and synchronizing the registry (`index.specs.md`), creating local drafts and remote SCM... | 19 | [area-sdw-spec.md](constitution/area-sdw-spec.md) |
| agent-entrypoints | `agent-entrypoints` is the always-loaded front door of SDW. `sdw-router` dispatches each user prompt to the single skill that matches its intent rather than ... | 8 | [area-agent-entrypoints.md](constitution/area-agent-entrypoints.md) |
| packaging | `packaging` keeps SDW distributable as plain Markdown and Node.js files that install cleanly across local, consumer, and global topologies without coupling t... | 4 | [area-packaging.md](constitution/area-packaging.md) |
| sdw-security-checks | `sdw-security-checks` is a deterministic, standard-library-only scanner for secrets, credentials, and PII leaks. It runs automatically before delivery commit... | 2 | [area-sdw-security-checks.md](constitution/area-sdw-security-checks.md) |
| scm | `scm` is the repository's explicit source-control and automation surface. A single configured provider routes GitHub (`gh`) or Azure DevOps (`az`) operations... | 8 | [area-scm.md](constitution/area-scm.md) |
| sdw-ship-pr | `sdw-ship-pr` owns the delivery tail for SDW: pre-PR verification gates, dirty worktree selection, remote branch publishing, pull-request creation or reuse, ... | 16 | [area-sdw-ship-pr.md](constitution/area-sdw-ship-pr.md) |
| review-quality | `review-quality` owns `sdw-code-review`, the standalone deep reviewer for committed branch diffs and uncommitted working-tree changes. It resolves a comparis... | 1 | [area-review-quality.md](constitution/area-review-quality.md) |
| general | `general` collects cross-cutting execution controls that no single `sdw-*` skill owns: branching policy, specification metadata, test discipline, conformance... | 109 | [area-general.md](constitution/area-general.md) |
| sdw-fixer | `sdw-fixer` is the single remediation authority for review, verification, and ship loops across SDW. It accepts a JSON findings batch (`file`, `line`, `rule`... | 2 | [area-sdw-fixer.md](constitution/area-sdw-fixer.md) |
| sdw-memory | `sdw-memory` is the central product-knowledge wrapper for traps, gaps, patterns, and errors. It exposes one uniform entry model and delegates every read and ... | 3 | [area-sdw-memory.md](constitution/area-sdw-memory.md) |
| sdw-changelog | `sdw-changelog` maintains an append-only delivery log for completed tasks, recording what was requested (`--prompt`), what work was performed (`--done`), and... | 1 | [area-sdw-changelog.md](constitution/area-sdw-changelog.md) |
| sdw-batch | `sdw-batch` coordinates a queue of specifications by delegating each item to `sdw-run` as an independent single-specification run. The batch validates all qu... | 21 | [area-sdw-batch.md](constitution/area-sdw-batch.md) |
| sdw-retro | `sdw-retro` reviews a single completed `sdw-run` run after delivery, surfacing deterministic friction signals and evidence-bound improvement candidates from ... | 21 | [area-sdw-retro.md](constitution/area-sdw-retro.md) |
| sdw-project | `sdw-project` maintains the optional Product Constitution—a mutable, current-state rollup of the product—and scaffolds new projects through guided `init`. Re... | 4 | [area-sdw-project.md](constitution/area-sdw-project.md) |
| sdw-config | `sdw-config` manages the `.sdw/` workspace configuration and directory layout for consumer projects. It scaffolds new workspaces (`init`), materializes absen... | 10 | [area-sdw-config.md](constitution/area-sdw-config.md) |

## Implemented specs

| Order | Prefix | Slug | Title | Area |
|---|---|---|---|---|
| 1 | 00001 | 00001-sdw-implement-initial-version | SDW Implement Orchestrator Skill | sdw-run |
| 2 | 00002 | 00002-sdw-spec-management | SDW Spec Management Skill | sdw-spec |
| 3 | 00003 | 00003-sdw-router-skill | SDW Router Autoload Skill | agent-entrypoints |
| 4 | 00004 | 00004-rename-sdw-implement-to-sdw-orch | Rename sdw-implement to sdw-orch (sdw-orchestrator) | sdw-run |
| 5 | 00005 | 00005-sdw-orch-multi-spec-batch | SDW Orchestrator Multi-Spec Batch Execution | sdw-run |
| 6 | 00006 | 00006-packaging-installer-updater | Packaging, Distribution, and Vercel Skills Compatibility | packaging |
| 7 | 00008 | 00008-sdw-rules-skill | SDW Rules Shared Skill — Simplicity, Scope Enclosure, and Anti-Overengineering | agent-entrypoints |
| 8 | 00009 | 00009-sdw-security-checks | SDW Security Checks Skill — Configurable Pre-Commit Secrets & Leak Gate | sdw-security-checks |
| 9 | 00010 | 00010-sdw-orch-branch-worktree-strategy | SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees | sdw-run |
| 10 | 00011 | 00011-github-actions-integration | GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution | scm |
| 11 | 00012 | 00012-scm-provider-selection | SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable | scm |
| 12 | 00013 | 00013-sdw-orch-refinement-and-pre-pr-gates | SDW Orchestrator Refinement Step & Pre-PR Verification Gates | sdw-run |
| 13 | 00014 | 00014-sdw-orch-step-artifacts-persistence | SDW Orchestrator Step Artifacts Persistence | sdw-run |
| 14 | 00015 | 00015-sdw-orch-implementation-execution | SDW Orchestrator Implementation Execution Contract & Evidence Gate | sdw-run |
| 15 | 00024 | 00024-sdw-ship-pr | SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence | sdw-ship-pr |
| 16 | 00025 | 00025-sdw-code-review-skill | SDW Code Review Skill — Deep Working Directory Code Review, Actionable Fix Planning, and Orchestrator Delegation | review-quality |
| 17 | 00026 | 00026-ensure-hybrid-mode-compatiblity | Ensure Hybrid Mode Compatibility — Global and Local Skills Resolution | packaging |
| 18 | 00027 | 00027-llm-judge-conformance-scoring | LLM-Judge Conformance Scoring | general |
| 19 | 00028 | 00028-sdw-orch-sequential-subagent-implementation | SDW Orchestrator Sequential Subagent Implementation Dispatch | sdw-run |
| 20 | 00029 | 00029-sdw-orch-sandboxed-execution | SDW Orchestrator Sandboxed Execution and Plan-Only Dry Run | sdw-run |
| 21 | 00032 | 00032-sdw-fixer-skill | SDW Fixer Skill — Shared Findings Intake, Context-Aware Remediation, and Result Reporting | sdw-fixer |
| 22 | 00034 | 00034-sdw-memory-skill | SDW Memory Skill — Central Knowledge Wrapper with Pluggable Store Backends | sdw-memory |
| 23 | 00036 | 00036-sdw-changelog-delivery-records | SDW Changelog Delivery Records | sdw-changelog |
| 24 | 00037 | 00037-sdw-run-retrospective-candidates | SDW Run Retrospective Candidates | sdw-run |
| 25 | 00038 | 00038-sdw-spec-drift-repair | SDW Spec Drift Repair | sdw-spec |
| 26 | 00039 | 00039-sdw-batch-skill | SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs | sdw-batch |
| 27 | 00040 | 00040-sdw-branching-strategy | SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync | general |
| 28 | 00041 | 00041-us-20-versioned-spec-files-for-creation | Versioned spec files for creation, editing, and drift repair | general |
| 29 | 00042 | 00042-us-18-reduce-repeated-full-test-suite-r | Reduce repeated full test suite runs during task implementation | general |
| 30 | 00044 | 00044-us-16-add-gitattributes-and-per-task-sa | Add .gitattributes and per-task save in sdw-orch DAG | sdw-run |
| 31 | 00045 | 00045-sdw-retro-auto-run | Automatic Retrospective After Delivery and Operational-Slip Detection | sdw-retro |
| 32 | 00046 | 00046-sdw-batch-retro-followup | Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates | sdw-batch |
| 33 | 00047 | 00047-sdw-retro-session-discovery | Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives | sdw-retro |
| 34 | 00048 | 00048-sdw-retro-signal-precision | Transcript Signal Precision — Command Shape and Repeated Invocation Matching | sdw-retro |
| 35 | 00049 | 00049-sdw-retro-agnostic-discovery | Agent-Agnostic Transcript Discovery — Environment Facts and Bounded Search | sdw-retro |
| 36 | 00050 | 00050-sdw-ship-pr-native-pre-pr-enforcement-ga | sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations | sdw-ship-pr |
| 37 | 00051 | 00051-issue-linkage-imported-scm-issues-close- | issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id | scm |
| 38 | 00059 | 00059-sdw-ship-pr-review-thread-fidelity | SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer Input | sdw-ship-pr |
| 39 | 00063 | 00063-orchestrator-checkpoint-commits-must-ver | Orchestrator checkpoint commits must verify the run branch | general |
| 40 | 00069 | 00069-dag-planning-must-not-invent-target-files | DAG planning must not invent target files | general |
| 41 | 00070 | 00070-rename-sdw-orch-to-sdw-run | Rename the sdw-orch skill to sdw-run | sdw-run |
| 42 | 00071 | 00071-us-81-sdw-run-sync-spec-state-in-the-de | sdw-run: sync spec state in the delivery commit, then ship/converge/merge autonomously on success | sdw-run |
| 43 | 00072 | 00072-specification-priority-ordering-validate | Specification priority ordering: validated priority frontmatter, registry column, and deterministic list ordering | general |
| 44 | 00073 | 00073-test-implementation-agent-segregation | Test and Implementation Agent Segregation in Orchestrator Dispatch | general |
| 45 | 00074 | 00074-enable-testing-features-config-flag | Configurable Testing Features Toggle to Enable or Disable Test Generation, Execution, and Subagent Segregation | general |
| 46 | 00075 | 00075-fresh-context-subagent-judge | Fresh-Context Subagent Judge for Qualitative Conformance and Code Quality Evaluation | general |
| 47 | 00076 | 00076-fresh-context-subagent-code-review-fix-loop | Fresh-Context Subagent Code Review and Local Autonomous Fix Loop | general |
| 48 | 00077 | 00077-sdw-spec-bugfix-type-and-router-intent | Bugfix Specification Type and Router Intent Support | sdw-spec |
| 49 | 00078 | 00078-sdw-harness-adapters-and-agent-agnostic-dispatch | SDW Harness Adapters and Agent-Agnostic Subagent Dispatch | general |
| 50 | 00079 | 00079-sdw-retro-autonomous-candidate-generation-and-pipeline-learning | SDW Retro Autonomous Candidate Generation and Pipeline Execution Learning | sdw-retro |
| 51 | 00080 | 00080-us-97-always-carry-the-scm-closing-refe | Always carry the SCM closing reference for specs imported from a provider (incl. cross-repo items) | scm |
| 52 | 00081 | 00081-us-99-sdw-run-reviewer-prompt-does-not | sdw-run: reviewer prompt does not enumerate allowed finding severities; review submit rejects nitpick | sdw-run |
| 53 | 00082 | 00082-us-100-sdw-spec-index-specs-md-round-tr | sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) | sdw-spec |
| 54 | 00083 | 00083-us-101-sdw-run-task-prompt-evidence-sch | sdw-run: task prompt Evidence Schema omits required tests[] entry shape (name/status), causing first-pass task finish rejections | sdw-run |
| 55 | 00084 | 00084-us-102-sdw-run-dag-target-files-omit-sp | sdw-run: DAG target files omit spec-named production files and documentation files required by doc ACs | sdw-run |
| 56 | 00085 | 00085-us-105-feat-llm-model-configuration-per | feat: llm model configuration per agent role (llmConfig) | general |
| 57 | 00086 | 00086-skill-evals | Skill Evals — Per-Skill Evaluation Cases and Validation Gate | general |
| 58 | 00087 | 00087-repair-skill-eval-gate | Repair Skill-Eval Gate and Eval Content Defects | general |
| 59 | 00088 | 00088-llm-model-canonical-validation | LLM Model Canonical-Name Validation | general |
| 60 | 00089 | 00089-us-114-feat-product-constitution-option | feat: product constitution — optional auto-maintained current-state document (sdw-project skill) | sdw-project |
| 61 | 00090 | 00090-fix-sdw-project-constitution-coarse-feat | fix: sdw-project constitution coarse feature areas and agent-synthesized current state | sdw-project |
| 62 | 00091 | 00091-feat-add-dsh-deepseek-harness-as-an-auto | feat: add dsh harness adapter and refresh official CLI dispatch parameters | general |
| 63 | 00092 | 00092-sdw-static-site-github-pages | SDW static presentation site (GitHub Pages) mirroring workflow-skills | scm |
| 64 | 00093 | 00093-sdw-run-sandbox-promote | SDW Run Sandbox Promote: Apply a Successful Sandboxed Run to the Real Workspace | sdw-run |
| 65 | 00094 | 00094-fix-sdw-run-dispatch-envelopes-hide-reso | fix: sdw-run dispatch envelopes hide resolved llmConfig model/effort and sandbox follow-up commands omit --root | sdw-run |
| 66 | 00095 | 00095-fix-sdw-batch-to-await-pull-request-conv | fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec | sdw-batch |
| 67 | 00096 | 00096-us-106-fix-ship-convergence-fails-on-ol | fix: ship convergence fails on older gh without `pr checks --json` support | general |
| 68 | 00097 | 00097-us-47-00030-sdw-complexity-gated-dag-pl | [00030] SDW Complexity-Gated DAG Planning with Split Advisory and Parallelizable Flag | general |
| 69 | 00098 | 00098-us-48-brainstorm-multi-agent-parallel-f | Brainstorm: multi-agent parallel features via sandboxes plus a coordinator merge to develop | general |
| 70 | 00099 | 00099-us-129-sdw-ship-pr-convergence-declares | sdw-ship-pr convergence declares success before CI checks finish | sdw-ship-pr |
| 71 | 00100 | 00100-us-130-sdw-run-step-8-cannot-forward-ac | sdw-run Step 8 cannot forward --ack-prepare (prePrDiscovery=block uncompletable via sdw-run) | sdw-run |
| 72 | 00101 | 00101-us-131-run-state-status-stays-failed-af | Run state status stays failed after successful direct ship and merge | general |
| 73 | 00102 | 00102-us-132-review-fix-fence-rejects-regress | Review-fix fence rejects regression test files omitted from fixer envelope | general |
| 74 | 00103 | 00103-us-133-fixer-brief-omits-verification-p | Fixer brief omits verification.passed evidence schema required by fix-finish | general |
| 75 | 00104 | 00104-us-134-constitution-area-inference-misa | Constitution area inference misassigns specs by incidental title keywords | general |
| 76 | 00105 | 00105-us-141-improve-spec-brief-quality-so-im | Improve spec/brief quality so implementation passes review in 1-2 rounds: invariant-rich specs, implementer sweep, adversarial tests, fixer re-audit | general |
| 77 | 00106 | 00106-us-142-raise-default-conformance-gate-s | Raise default conformance gate scoreMin from 8 to 9 (config schema/defaults, code fallbacks, README, website, docs) | general |
| 78 | 00107 | 00107-us-145-retro-retro-001-sdw-batch-resume | Retro RETRO-001: sdw-batch resume must reconcile paused run before already-implemented registry skip | sdw-batch |
| 79 | 00108 | 00108-us-146-retro-retro-002-sdw-ship-pr-merg | Retro RETRO-002: sdw-ship-pr merge must wait for required checks to settle (auto-merge semantics) | sdw-ship-pr |
| 80 | 00109 | 00109-us-147-retro-retro-003-close-verified-d | Retro RETRO-003: close verified-delivered tracker issues on integration-branch merge | sdw-retro |
| 81 | 00110 | 00110-us-148-retro-retro-004-host-agents-md-a | Retro RETRO-004: host AGENTS.md add website/docs sync and island regeneration rule (host-only, no product skill change) | sdw-retro |
| 82 | 00111 | 00111-us-149-retro-retro-005-document-review | Retro RETRO-005: document review-loop exhaustion recovery (--review-max-iterations resume) in run/batch protocols | sdw-retro |
| 83 | 00112 | 00112-us-151-after-promoting-a-sandboxed-run | After promoting a sandboxed run, ask developer whether to remove the promoted sandbox files | general |
| 84 | 00113 | 00113-us-153-sdw-batch-guarantee-next-run-rel | sdw-batch: guarantee next run reloads harness changed by previous spec (harness-change notice + reload record) | sdw-batch |
| 85 | 00114 | 00114-us-154-website-dedicated-page-rendering | Website: dedicated page rendering the current constitution, linked from the main page | general |
| 86 | 00116 | 00116-us-157-fault-injection-gate-prove-tests | Fault injection gate: prove tests can fail for the right reason (lean successor to archived spec 00018) | general |
| 87 | 00117 | 00117-us-160-config-option-autocleanupfeature | Config option autoCleanUpFeatureBranchesAfterMergedPR: delete feature branches after merged PR + sync, never protected branches | general |
| 88 | 00118 | 00118-us-162-review-loop-proactive-same-class | Review loop: proactive same-class sweep in fixer prompts + defect-class hint in reviewer prompts (prompt/protocol only) | general |
| 89 | 00119 | 00119-us-170-retro-retro-101-formalize-split | Retro RETRO-101: formalize split-judge completion for truncated Step 5 diffs | sdw-retro |
| 90 | 00120 | 00120-us-171-retro-retro-102-sdw-run-resume-m | Retro RETRO-102: sdw-run resume must re-drive ship convergence/merge for review_pending runs | sdw-run |
| 91 | 00121 | 00121-us-172-retro-retro-103-update-pr-descri | Retro RETRO-103: update PR descriptions via REST pulls endpoint (GraphQL Projects deprecation) | sdw-retro |
| 92 | 00122 | 00122-us-173-retro-retro-104-pin-worker-envir | Retro RETRO-104: pin worker environment determinism (Node 22, clean NODE_TEST_CONTEXT, memo PATH) in dispatch prompts | sdw-retro |
| 93 | 00123 | 00123-us-174-retro-retro-105-allow-no-change | Retro RETRO-105: allow no-change task completion in task finish for already-satisfied tasks | sdw-retro |
| 94 | 00124 | 00124-us-179-llmconfig-xhigh-max-default-effort | Add xhigh, max, and default effort options to llmConfig | general |
| 95 | 00125 | 00125-us-182-ship-pr-resolution-llm-model-attribution | sdw-ship-pr resolution comments show 'LLM model: sdw-ship-pr' instead of acting agent canonical model | sdw-ship-pr |
| 96 | 00126 | 00126-us-185-task-prompt-spec-prefix-id | Prefix generated task prompt ids with the spec number (e.g. 00124-task-1-impl) | general |
| 97 | 00127 | 00127-us-188-analysis-sdw-run-token-load-per | Analysis: sdw-run token load per dispatch and safe line-count reduction (v0.11.0 baseline) | sdw-run |
| 98 | 00128 | 00128-sdw-ship-pr-native-check-watch-never-ass | sdw-ship-pr native check watch never associates Actions runs on gh without pr checks --json and can block unbounded on a queued run | sdw-ship-pr |
| 99 | 00129 | 00129-us-193-sdw-retro-session-transcript-fin | sdw-retro: session transcript finder misses the current OpenCode session (roots exclude the opencode data directory) | sdw-retro |
| 100 | 00130 | 00130-us-195-sdw-run-prompt-hash-pins-embed-c | sdw-run prompt hash pins embed checkout-absolute paths and fail on other machines | sdw-run |
| 101 | 00131 | 00131-us-194-sdw-spec-import-synthesized-acce | sdw-spec import: synthesized acceptance criteria are malformed EARS from checklist text | sdw-spec |
| 102 | 00132 | 00132-us-197-sdw-ship-pr-convergence-waits-lo | sdw-ship-pr: convergence waits log no progress, so healthy native-watch and poll waits look like hangs | sdw-ship-pr |
| 103 | 00133 | 00133-us-201-harness-auto-detection-add-agy-d | Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix | general |
| 104 | 00134 | 00134-us-200-feat-reconstructable-constitutio | feat: reconstructable constitution — detailed current-state bundle + experimental reverse-specs generated only from constitution | general |
| 105 | 00135 | 00135-us-200-reverse-specs-from-constitution-only | feat: experimental reverse-specs generated only from constitution | general |
| 106 | 00136 | 00136-us-206-feat-sdw-memory-sdw-rules-query | feat(sdw-memory, sdw-rules): query constitution and execution history to enrich spec authoring and task/fix loops | sdw-memory |
| 107 | 00137 | 00137-us-207-fix-pr-check-wait-job-must-termi | fix: PR-check wait job must terminate on empty/malformed check rollup, not loop unbounded | general |
| 108 | 00138 | 00138-us-208-fix-fail-fast-when-test-and-sdw | fix: fail fast when test and sdw-run gates run under non-pinned Node (22.x required) | sdw-run |
| 109 | 00139 | 00139-us-209-fix-sdw-spec-import-stop-duplica | fix(sdw-spec import): stop duplicating body AC section and fix closed-lexicon noun classification | sdw-spec |
| 110 | 00140 | 00140-v01-us-210-chore-verify-and-remove-stale-me | chore: verify and remove stale memo traps already fixed (batch, DAG, spec-index, gh, delivery) | general |
| 111 | 00141 | 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory | feat(sdw-spec, sdw-run, sdw-memory): every spec ends with memory reconciliation; forget traps fixed by the spec | sdw-spec |
| 112 | 00142 | 00142-feat-sdw-run-turbo-short-path-skips-dag- | feat(sdw-run): --turbo short path skips DAG, judge, and local code review; PR fix/converge loop retained; sdw-batch turboBatch auto/on/off | sdw-run |
| 113 | 00143 | 00143-us-217-fix-sdw-batch-sdw-run-re-delegat | fix(sdw-batch, sdw-run): re-delegating a failed turbo run re-enters full DAG/judge path while mode stays locked turbo | sdw-batch |
| 114 | 00144 | 00144-v01-us-214-docs-website-youtube-tutorial-sc | docs(website): SDW text tutorial guide covering all features and workflows (video-ready) | general |
| 115 | 00146 | 00146-v01-us-220-feat-sdw-batch-status-auto-shows | feat(sdw-batch): status auto-shows a queue table with batch state (or clear no-batch/paused messaging) | sdw-batch |
| 116 | 00147 | 00147-v02-us-222-feat-check-analyze-and-adapt-pro | feat: check, analyze and adapt project for Node 22, 24 and 26 compatibility (22+) | general |
| 117 | 00148 | 00148-v01-us-223-feat-sdw-project-init-llm-guided | feat(sdw-project): init - LLM-guided new-project skeleton (config, skills, AGENTS.md, .sdw, constitution on, PROJECT.PRD draft, first specs) | sdw-project |
| 118 | 00149 | 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec | feat(sdw-spec, sdw-run, sdw-project): two-area spec, human prose on top and executor-grade agent instructions below, with enhanced constitution detailing | sdw-spec |
| 119 | 00152 | 00152-affected-file-test-selection-foundation- | affected-file test selection foundation: config, selector module, and during-run gates (split 00151-a of issue 235) | general |
| 120 | 00153 | 00153-affected-file-test-selection-completion- | affected-file test selection completion worker prompts full-tests flag and docs (split 00151-b of issue 235) | general |
| 121 | 00155 | 00155-harness-autoload-refusals-doctor-warning | harness autoload refusals doctor warning snippet single-source and install docs (split 00145-b of issue 215) | general |
| 122 | 00156 | 00156-sdw-config-init-optional-autoload-hint-p | sdw-config init hint and autoload-plan ranked placement with already-configured detection (split 00154-a of issue 215) | sdw-config |
| 123 | 00157 | 00157-autoload-apply-insertion-idempotence-and | autoload apply insertion idempotence and already-configured guard (split 00154-b of issue 215) | general |
| 124 | 00158 | 00158-us-228-docs-reposition-readme-website-a | docs: reposition README/website around SDD + TDD with professional guardrails; drop workflow-skills remake framing | general |
| 125 | 00161 | 00161-us-234-feat-sdw-run-parallel-dag-dispat | feat(sdw-run): parallel DAG dispatch of independent tasks behind enableParallelDAG (default false) | sdw-run |
| 126 | 00162 | 00162-us-237-feat-config-sdw-run-configurable | feat(config,sdw-run): configurable DAG decomposition thresholds (dag.maxUnits, dag.maxAcsPerUnit, dag.maxFilesPerUnit) | sdw-run |
| 127 | 00163 | 00163-us-241-feat-sdw-batch-queue-table-shows | feat(sdw-batch): queue table shows start/end/elapsed timing per item and whole queue | sdw-batch |
| 128 | 00164 | 00164-us-242-fix-sdw-run-test-selection-dynam | fix(sdw-run): test_selection dynamic-specifier check false-positives on string-embedded require(), forcing full suite for test-only changes | sdw-run |
| 129 | 00165 | 00165-us-243-fix-sdw-config-publish-retro-can | fix(sdw-config): publish retro.candidateMode/Model/Effort in both config.schema.json copies to match DEFAULT_SCHEMA and sdw-retro consumer | sdw-config |
| 130 | 00166 | 00166-us-246-spec-template-full-title-on-top | Spec template: full title on top, human prose, and one Implementation Plan area; remove legacy format compatibility and make the constitution format-independent | general |
| 131 | 00167 | 00167-us-247-fix-sdw-run-sdw-rules-gate-revie | fix(sdw-run,sdw-rules): gate review-fix commits on verification; doctor must scan product-skill purity | sdw-run |
| 132 | 00168 | 00168-us-251-feat-sdw-run-pre-flight-stalenes | feat(sdw-run): pre-flight staleness gate (block normal runs on registry-completed; Step 2 already-satisfied advisory) | sdw-run |
| 133 | 00169 | 00169-us-254-fix-sdw-run-dag-task-fences-can | fix(sdw-run): DAG task fences can exclude spec-required files, caught only at Step 4 gate (config template sync) | sdw-run |
| 134 | 00170 | 00170-turbo-guardrail-resolution-split-00159-a | configurable turbo guardrail limits: resolution, validation, and enforcement (split 00159-a of issue 232) | general |
| 135 | 00171 | 00171-turbo-guardrail-snapshot-docs-split-00159-b | configurable turbo guardrail limits: manifest snapshot, run-state recording, docs and tests (split 00159-b of issue 232) | general |
| 136 | 00172 | 00172-scm-issue-create-two-layer-active-routing-split-00160-a | SCM issue create, two-layer issue bodies, and active-run routing (split 00160-a of issue 233) | scm |
| 137 | 00173 | 00173-scm-routing-fallback-tests-docs-split-00160-b | SCM routing fallback tests and documentation sync (split 00160-b of issue 233) | scm |
| 138 | 00174 | 00174-us-263-feat-sdw-run-give-every-dispatch | feat(sdw-run): give every dispatched agent role a capability brief in its prompt | sdw-run |
| 139 | 00175 | 00175-us-265-feat-sdw-ship-pr-include-a-spec | feat(sdw-ship-pr): include a spec delivery summary in generated PR bodies | sdw-ship-pr |
| 140 | 00176 | 00176-us-266-perf-sdw-run-sdw-batch-map-order | perf(sdw-run,sdw-batch): map ordered-step deliverables into DAG tasks and stop non-target paths from inflating the turbo file count | sdw-run |
| 141 | 00177 | 00177-us-272-perf-sdw-run-slim-judge-review-loop | perf(sdw-run): slim Step 5 judge (capped diff, no judge-internal full-suite rerun) and early-stop Step 7 review after clean round 1 | sdw-run |
| 142 | 00178 | 00178-us-273-perf-sdw-run-ship-pr-dedupe-test-gates | perf(sdw-run,sdw-ship-pr): dedupe Step 4 and Step 8 test gates via tree-hash gate record | sdw-run |
| 143 | 00179 | 00179-us-279-fix-sdw-ship-pr-stop-truncating | fix(sdw-ship-pr): stop truncating the PR delivery summary and regenerate the PR body on reuse/push | sdw-ship-pr |
| 144 | 00180 | 00180-us-280-fix-sdw-ship-pr-observe-existing | fix(sdw-ship-pr): observe existing PR state before pre-PR gates so resume after merge exits cleanly | sdw-ship-pr |
| 145 | 00181 | 00181-us-281-fix-sdw-spec-emit-the-invariants | fix(sdw-spec): emit the Invariants & Edge Cases scaffold exactly once on import | sdw-spec |
| 146 | 00182 | 00182-us-282-fix-sdw-run-ordered-step-tasks-w | fix(sdw-run): ordered-step tasks with no ACs can finish evidence validation | sdw-run |
| 147 | 00183 | 00183-us-287-fix-sdw-run-turbo-runs-persist-r | fix(sdw-run): turbo runs persist required regression tests instead of discarding them | sdw-run |
| 148 | 00184 | 00184-us-288-fix-sdw-run-sdw-config-detect-ll | fix(sdw-run,sdw-config): resolve llmConfig at each dispatch so mid-session model changes apply to the next dispatch | sdw-run |
| 149 | 00185 | 00185-us-289-fix-sdw-spec-issue-create-derive | fix(sdw-spec): issue create derives the remote title from the body H1 | sdw-spec |
| 150 | 00186 | 00186-us-293-fix-sdw-run-turbo-target-file-re | fix(sdw-run): turbo target-file resolution counts Exact-files declarations so the task write set covers the specification files | sdw-run |
| 151 | 00187 | 00187-us-294-fix-sdw-run-harness-detection-pr | fix(sdw-run): harness detection prefers the running session over installed-harness markers so subagents inherit the session harness | sdw-run |
| 152 | 00188 | 00188-us-299-fix-sdw-project-reverse-specs-ge | fix(sdw-project): reverse-specs generation fails authoring validation on prohibition-bearing areas | sdw-project |
| 153 | 00189 | 00189-us-300-fix-sdw-run-task-prompt-evidence | fix(sdw-run): task prompt evidence schema omits exactFileWaivers and other task-finish fields workers need | sdw-run |
| 154 | 00190 | 00190-us-301-fix-sdw-run-generated-task-promp | fix(sdw-run): generated task prompts contradict subagent finish ownership (Finish Command tells worker to run task finish, host owns submission) | sdw-run |
| 155 | 00191 | 00191-us-307-fix-sdw-run-command-mode-prompt | fix(sdw-run): command-mode prompt template rewrite can silently no-op when template wording changes | sdw-run |
| 156 | 00192 | 00192-us-308-fix-sdw-run-stale-prompt-contrac | fix(sdw-run): stale prompt-contract assertions outside task fence surface only after worker runs full suite | sdw-run |
| 157 | 00193 | 00193-us-312-fix-sdw-ship-pr-already-merged-o | fix(sdw-ship-pr): already-merged observation shadows an open PR on reused head branches | sdw-ship-pr |
| 158 | 00194 | 00194-us-315-sdw-run-dag-planner-task-write-s | sdw-run dag_planner: task write-sets omit files the implementation actually needs | sdw-run |
| 159 | 00195 | 00195-fix-sdw-spec-generator-generated-specs-m | fix(sdw-spec generator): generated specs must be right at generation, not fail validation later | sdw-spec |
| 160 | 00196 | 00196-fix-sdw-run-enforce-spec-declared-test-o | fix(sdw-run): enforce spec-declared test obligations and exact-files list parsing | sdw-run |
| 161 | 00197 | 00197-us-317-feat-sdw-ship-pr-surface-live-pr | feat(sdw-ship-pr): surface live progress while the code-review subagent runs (verbosity + pollable output) | sdw-ship-pr |
| 162 | 00198 | 00198-website-add-a-left-menu-with-topics-to-t | Website: add a left menu with topics to the constitution page | general |
| 163 | 00199 | 00199-evaluate-gemini-helium-and-hydrogen-mode | Evaluate Gemini Helium and Hydrogen models for SDW compatibility, improve agy CLI harness and auto-detection, and suggest low-cost high-benefit llmConfig profiles | general |
| 164 | 00200 | 00200-add-named-llm-configuration-profiles-def | Add named LLM configuration profiles (default, opencode, antigravity) and top-level activeProfile selector in config.json | general |
| 165 | 00201 | 00201-opencode-cheaper-and-opencode-max-llm-profiles | Add opencode-cheaper and opencode-max builtin LLM profiles (custom profiles resolve since 00200) | general |
| 166 | 00202 | 00202-us-327-fix-sdw-run-dag-planner-extracts | fix(sdw-run): dag_planner extracts prose/code fragments and drops declared Exact files from task write sets | sdw-run |
| 167 | 00203 | 00203-us-322-bin-review-dry-run-cjs-sync-loca | bin/review-dry-run.cjs: sync local dry-run with agentic-code-reviewers PR review workflow | general |
| 168 | 00204 | 00204-sdw-monitor-readonly-core-and-router | feat(sdw-monitor): add read-only monitoring skill core and sdw-router integration | agent-entrypoints |
| 169 | 00205 | 00205-sdw-monitor-error-event-capture-hooks | feat(sdw-monitor): add opt-in --capture-errors mode, fail-open emitter, and skill error hooks | general |
| 170 | 00206 | 00206-us-331-feat-sdw-monitor-add-read-only-r | feat(sdw-retro,sdw-config): ingest explicit --events and retro.events monitor logs (closes #331) | sdw-retro |
| 171 | 00207 | 00207-us-333-enhance-docs-sticky-constitution | enhance(docs): sticky constitution left menu and floating go-to-top button | general |
| 172 | 00208 | 00208-us-334-chore-repo-track-sdw-state-run-a | chore(repo): track .sdw/state run artifacts in git and stop ignoring them | general |
| 173 | 00209 | 00209-us-340-chore-memory-fix-occurrence-rank | chore(memory): fix occurrence-ranked unfixed spec-memo traps for spec-driven-workflow (2026-12-23 audit) | sdw-memory |
| 174 | 00210 | 00210-sdw-ship-pr-help-unknown-flags | fix(sdw-ship-pr): add --help and reject unknown flags before shipping | sdw-ship-pr |
| 175 | 00211 | 00211-sdw-spec-import-dedupe-prefix-race | fix(sdw-spec): refuse duplicate imports from unmerged deliveries and allocate prefixes atomically | sdw-spec |
| 176 | 00212 | 00212-test-memo-vault-isolation | fix(tests): keep sdw-fixer memo tests from minting vault projects | sdw-fixer |
| 177 | 00213 | 00213-sdw-run-task-finish-error-surface | fix(sdw-run): surface git commit stderr in task finish checkpoint failures | sdw-run |
| 178 | 00214 | 00214-sdw-run-review-fix-dirty-baseline | fix(sdw-run): ignore pre-existing unowned dirt in review fix-finish fence | sdw-run |
| 179 | 00215 | 00215-us-338-fix-sdw-run-infer-dispatch-ident | fix(sdw-run): infer dispatch identity provider for slashless model IDs (e.g., Google Gemini on antigravity) | sdw-run |
| 180 | 00216 | 00216-us-342-feat-sdw-run-brainstorm-native-h | feat(sdw-run): brainstorm native harness auto-compaction between workflow steps (agent-agnostic context check) | sdw-run |
| 181 | 00217 | 00217-us-341-enhance-sdw-spec-collision-free | enhance(sdw-spec): collision-free spec prefixes for concurrent SCM imports across developers | sdw-spec |
| 182 | 00218 | 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip | feat(sdw-yolo): add sdw-yolo workflow-skip skill and sdw-router integration | agent-entrypoints |
| 183 | 00219 | 00219-us-350-fix-sdw-retro-aggregate-local-st | fix(sdw-retro): aggregate local Step 7 code-review rounds and findings | sdw-retro |
| 184 | 00220 | 00220-us-351-fix-sdw-run-prevent-duplicate-st | fix(sdw-run): prevent duplicate Step 7 review round records and overwritten reports | sdw-run |
| 185 | 00221 | 00221-us-352-fix-sdw-run-sdw-config-validate | fix(sdw-run,sdw-config): validate activeProfile models against executing harness and record model fallback | sdw-run |
| 186 | 00222 | 00222-us-353-chore-specs-retire-or-migrate-le | chore(specs): retire or migrate legacy spec-invalid and spec-unregistered doctor findings | general |
| 187 | 00223 | 00223-us-359-feat-sdw-config-sdw-ship-pr-sdw | feat(sdw-config,sdw-ship-pr,sdw-run): add includeStateArtifacts config key for delivery commits and PRs | sdw-config |
| 188 | 00224 | 00224-us-366-feat-repo-add-repository-local-s | feat(repo): add repository-local sdw-release skill for automated version releases | general |
| 189 | 00225 | 00225-us-367-feat-sdw-config-sdw-run-sdw-spec | feat(sdw-config,sdw-run,sdw-spec): add strictMode spec-readiness guardrail and sdw-spec grill/refine interview mode | sdw-config |
| 190 | 00226 | 00226-us-368-feat-sdw-run-honor-useworktrees | feat(sdw-run): honor useWorktrees in every run mode with safe per-task worktree isolation | sdw-run |
| 191 | 00377 | 00377-us-377-sdw-run-wire-fault-injection-ver | sdw-run: wire fault-injection verification as an opt-in Step 4 gate substep | sdw-run |
| 192 | 00378 | 00378-us-378-feat-sdw-verify-ad-hoc-skill-to | feat(sdw-verify): ad-hoc skill to adversarially verify a spec against the current branch and propose follow-up work | general |
| 193 | 00385 | 00385-us-385-feat-sdw-security-checks-sdw-shi | feat(sdw-security-checks,sdw-ship-pr,sdw-run): add privacy redaction and commit/push/PR leak gates | sdw-security-checks |
| 194 | 00386 | 00386-us-386-fix-sdw-run-fail-closed-on-missi | fix(sdw-run): fail closed on missing or invalid task worktree in task finish | sdw-run |
| 195 | 00387 | 00387-us-387-fix-sdw-run-preflight-every-comm | fix(sdw-run): preflight every command-mode worktree before executing any task | sdw-run |
| 196 | 00388 | 00388-us-388-fix-sdw-run-accept-clean-no-chan | fix(sdw-run): accept clean no-change worktrees after parallel integration advances primary HEAD | sdw-run |
| 197 | 00389 | 00389-us-389-fix-sdw-run-make-subagent-worktr | fix(sdw-run): make subagent worktree prompts anchor evidence paths to primary state | sdw-run |
| 198 | 00390 | 00390-us-390-fix-sdw-run-reject-nested-non-gi | fix(sdw-run): reject nested non-git workspaces during worktree preflight | sdw-run |
| 199 | 00391 | 00391-us-391-fix-sdw-run-preserve-the-shared | fix(sdw-run): preserve the shared wave base commit for parallel rejoin dispatch | sdw-run |
| 200 | 00398 | 00398-us-398-enforce-configured-effort-varian | Enforce configured effort variants in sdw-run dispatch prompts and harness commands | sdw-run |
| 201 | 00399 | 00399-us-399-chore-skills-audit-and-simplify | chore(skills): audit and simplify all skills for weaker-model adherence, source-of-truth reuse, and sdw-verify fidelity | general |
| 202 | 00403 | 00403-us-403-audit-all-skills-and-sdw-router | Audit all skills and sdw-router routes to cover missing prompt intents | agent-entrypoints |
| 203 | 00404 | 00404-us-404-strengthen-sdw-rules-interaction | Strengthen sdw-rules interaction_modes.md to prevent unconsented file edits | agent-entrypoints |
| 204 | 00406 | 00406-us-406-add-2-tier-harness-testing-split | Add 2-tier harness testing split with a central pinHarness helper | general |
| 205 | 00407 | 00407-us-407-segregate-change-scoped-spec-con | Segregate change-scoped spec conformance tests from the product validation suite | general |
| 206 | 00410 | 00410-us-410-remove-orch-role-and-add-enablem | Remove orch role and add enableMultiAgent and per-role agent config | general |
| 207 | 00411 | 00411-us-411-add-sdw-runner-cjs-per-role-cli | Add sdw_runner.cjs per-role CLI dispatcher for sdw-run, sdw-batch, and sdw-yolo | sdw-run |
| 208 | 00414 | 00414-us-414-fix-pinharness-isconfiglike-misc | Fix pinHarness isConfigLike misclassifying marker-only env objects as config | general |
| 209 | 00415 | 00415-us-415-remove-stale-orch-role-examples | Remove stale orch role examples from sdw-config reference docs | sdw-config |
| 210 | 00418 | 00418-us-418-fix-conformance-tests-cjs-silent | Fix conformance_tests.cjs silently skipping symlinks instead of failing closed with exit 2 | general |
| 211 | 00420 | 00420-us-420-enforce-spec-invariants-negative | Enforce spec invariants, negative scenarios, and reference sweeps in authoring and run gates | general |
| 212 | 00421 | 00421-us-421-fix-opencode-run-command-format | Fix opencode run command format in sdw_runner.cjs and harness_adapters.cjs (use -m model#variant instead of --variant) | general |
| 213 | 00423 | 00423-us-423-reject-symlinked-conformance-roo | Reject symlinked conformance root and spec directories that escape the project | general |
| 214 | 00427 | 00427-us-427-add-a-technical-run-datasheet-se | Add a technical run datasheet section to generated pull-request bodies | general |
| 215 | 00430 | 00430-us-430-enforce-risk-traceability-valida | Enforce risk traceability validation on unlabelled tracker draft specs | scm |
| 216 | 00431 | 00431-us-431-reject-risk-bullets-that-cite-no | Reject risk bullets that cite nonexistent acceptance-criteria ids | general |
| 217 | 00432 | 00432-us-432-add-loop-flag-to-sdw-batch-for-c | Add --loop flag to sdw-batch for continuous SCM issue import and enqueue | sdw-batch |
| 218 | 00433 | 00433-us-433-remove-stale-opencode-variant-do | Remove stale opencode `--variant` docs and refresh constitution after the `model#effort` fix | general |
| 219 | 00434 | 00434-us-434-reduce-overall-test-suite-size-t | Reduce overall test suite size to durable product-quality coverage and segregate legacy pre-00407 tests | general |
| 220 | 00424 | 00424-us-424-docs-only-launch-polish-highligh | Docs-only launch polish: highlight delivered batch features and add a top-10 home-page power list | sdw-batch |
| 221 | 00436 | 00436-us-436-keep-run-datasheet-step-8-status | Keep Run datasheet Step 8 status and total duration accurate across retries and PR reuse | general |
| 222 | 00437 | 00437-us-437-normalize-run-datasheet-duration | Normalize Run datasheet duration rounding to avoid 1m 60s | general |
| 223 | 00445 | 00445-us-445-fix-run-datasheet-dispatch-and-s | Fix Run datasheet dispatch and step durations from persisted state timestamps | general |
| 224 | 00446 | 00446-us-446-retire-58-legacy-test-files-flag | Retire 58 legacy test files flagged by conformance_tests audit (follow-up to #434) | general |
| 225 | 00449 | 00449-us-449-fix-corpus-audit-test-case-extra | Fix corpus audit test-case extraction counting regex .test() calls and string literals | general |
| 226 | 00448 | 00448-us-448-complete-spec-00434-test-suite-r | Complete spec 00434 test-suite reduction and segregation so audit --check passes | general |
| 227 | 00468 | 00468-us-468-add-multi-agent-dispatch-watchdo | Add multi-agent dispatch watchdog, stale-process detection, and recovery policy to sdw-runner | general |
| 228 | 00470 | 00470-us-470-bring-full-npm-test-under-00448 | Bring full npm test under 00448 runtime ceiling and sync documented timing | general |
| 229 | 00473 | 00473-us-473-reject-scalar-json-artifacts-in | Reject scalar JSON artifacts in sdw_runner completed_unterminated harvest | general |
| 230 | 00474 | 00474-us-474-propagate-evidence-artifact-path | Propagate evidence artifact paths through sdw_run multi-agent dispatch callers | general |
| 231 | 00475 | 00475-us-475-expose-watchdog-state-dir-eviden | Expose watchdog state-dir, evidence, and runner flags in the sdw-yolo plan CLI | general |
| 232 | 00451 | 00451-us-451-fix-stale-sdw-batch-constitution | Fix stale sdw-batch constitution marker so sdw_project check passes | sdw-batch |
| 233 | 00465 | 00465-us-465-sync-area-general-constitution-m | Sync area-general constitution marker and prose so sdw_project check clears general drift | general |
| 234 | 00453 | 00453-us-453-preserve-step-8-startedat-and-fi | Preserve Step 8 startedAt and final datasheet timing across persistShipState | general |
| 235 | 00466 | 00466-us-466-fix-extracttestcases-regex-liter | Fix extractTestCases regex-literal and comment-trivia edge cases | general |
| 236 | 00467 | 00467-us-467-use-test-index-fallback-for-dyna | Use test#<index> fallback for dynamic template-literal test names | general |
| 237 | 00439 | 00439-us-439-prevent-loop-validation-or-commi | Prevent --loop validation or commit failures from leaving orphan specs that are silently skipped on resume | general |
| 238 | 00440 | 00440-us-440-scope-sdw-batch-loop-import-comm | Scope sdw-batch --loop import commits to the imported spec and index only | sdw-batch |
| 239 | 00459 | 00459-us-459-add-optional-four-level-verifica | Add optional four-level verification priority across sdw-spec, issue import, and verification skills | sdw-spec |
| 240 | 00458 | 00458-us-458-reorder-pending-sdw-batch-loop-q | Reorder pending sdw-batch --loop queue items by verification priority | sdw-batch |
| 241 | 00471 | 00471-us-471-persist-sdw-verify-plan-executio | Persist sdw-verify plan, execution history, and report under a configurable verifyDir | general |
| 242 | 00464 | 00464-us-464-restore-durable-context-compacti | Restore durable context-compaction guardrail tests and remove stale references | general |
| 243 | 00461 | 00461-us-461-fix-00216-feasibility-study-auth | Fix 00216 feasibility study authoring validation failure | general |
| 244 | 00462 | 00462-us-462-reconcile-go-no-go-draft-opencod | Reconcile go/no-go draft OpenCode probe path with contract-only validator | general |
| 245 | 00463 | 00463-us-463-preserve-reproducible-00216-spik | Preserve reproducible 00216 spike contextChecks evidence | general |
| 246 | 00456 | 00456-us-456-promote-sdw-watch-verify-to-a-sh | Promote sdw-watch-verify to a shipped product skill with router, docs, site, and constitution coverage | general |
| 247 | 00500 | 00500-us-500-bug-consumer-install-quickstart | bug(consumer-install): Quickstart install fails verification — skillsRoot default, missing specs index, sdw-release broken link, skills.sh audit block | general |
| 248 | 00501 | 00501-us-501-feat-sdw-batch-sdw-run-sdw-route | feat(sdw-batch,sdw-run,sdw-router): Dual status/progress tables for sdw-batch and sdw-run sessions | sdw-batch |
| 249 | 00504 | 00504-us-504-feat-sdw-run-sdw-ship-pr-sdw-con | feat(sdw-run,sdw-ship-pr,sdw-config): Enforce Step 7 adversarial probes, upgrade reviewer model to muse-ember-1.1 max, and block Step 8 on constitution drift | sdw-run |
| 250 | 00505 | 00505-us-505-fix-tests-replace-brittle-exact | fix(tests): Replace brittle exact synthesized-through equality checks in sdw_site_interactions.test.cjs with monotonic lower-bound checks | general |
| 251 | 00510 | 00510-us-510-fix-tests-guard-unit-tests-from | fix(tests): Guard unit tests from calling sdw-config check against live scmProvider github/ado | sdw-config |
| 252 | 00515 | 00515-us-515-feat-sdw-run-sdw-config-dispatch | feat(sdw-run,sdw-config): dispatch host-owned roles through native subagents and external models through sdw_runner | sdw-run |
| 253 | 00516 | 00516-us-516-fix-tests-make-pr-ci-catch-live | fix(tests): Make PR CI catch live-root sdw_config check invocations before merge | general |
| 254 | 00518 | 00518-us-518-feat-sdw-verify-use-merged-pr-th | feat(sdw-verify): Use merged PR threads and comments as context to adjudicate verification findings | general |
| 255 | 00521 | 00521-us-521-fix-tests-close-derived-root-and | fix(tests): Close derived-root and fail-closed gaps in the 00516 live-root guard | general |
| 256 | 00511 | 00511-us-511-fix-sdw-run-stamp-startedat-and | fix(sdw-run): Stamp startedAt and completedAt on Step 7 code_review state | sdw-run |
| 257 | 00513 | 00513-us-513-fix-sdw-retro-exclude-scratch-dr | fix(sdw-retro): Exclude scratch draft files from find_session_transcript.cjs discovery | sdw-retro |
| 258 | 00512 | 00512-us-512-fix-sdw-retro-deduplicate-repeat | fix(sdw-retro): Deduplicate repeated same-round entries in Review Findings | sdw-retro |
| 259 | 00531 | 00531-us-531-feat-sdw-cleanup-add-working-tre | feat(sdw-cleanup): Add working-tree hygiene scan with confirmed, reversible cleanup actions | general |
| 260 | 00145 | 00145-v01-us-215-feat-sdw-config-optional-harness | feat(sdw-config): optional harness autoload plan/apply for consumer instruction files (permission-gated, duplicate-checked) | sdw-config |
| 261 | 00151 | 00151-us-235-perf-sdw-run-sdw-ship-pr-affecte | perf(sdw-run,sdw-ship-pr): affected-file test selection during the run; full suite only at ship | sdw-run |
| 262 | 00154 | 00154-sdw-config-optional-harness-autoload-pla | sdw-config optional harness autoload plan and apply core flow (split 00145-a of issue 215) | sdw-config |
| 263 | 00159 | 00159-us-232-feat-config-make-turbo-size-guar | feat(config): make turbo size guardrail limits configurable (turboGuardrailMaxAcs, turboGuardrailMaxTargetFiles) | general |
| 264 | 00160 | 00160-us-233-feat-sdw-spec-sdw-router-write-s | feat(sdw-spec,sdw-router): write SCM issues in spec format; default to issue during active runs | sdw-spec |
| 265 | 00483 | 00483-us-483-sync-area-general-constitution-m | Sync area-general constitution marker after 00453 fold reintroduces drift | general |
| 266 | 00488 | 00488-us-488-sync-area-sdw-batch-constitution | Sync area-sdw-batch constitution marker after 00440 fold reintroduces drift | sdw-batch |
| 267 | 00490 | 00490-us-490-sync-area-sdw-spec-constitution | Sync area-sdw-spec constitution marker after 00459 fold reintroduces drift | sdw-spec |
| 268 | 00535 | 00535-us-535-fix-sdw-cleanup-classify-complet | fix(sdw-cleanup): classify completed batch manifests, ship logs, runner payloads, and scm-created receipts | sdw-batch |
| 269 | 00536 | 00536-us-536-feat-sdw-run-sdw-config-adapt-ds | feat(sdw-run,sdw-config): adapt dsh CLI dispatch for per-role model, effort, and opencode-go provider selection | sdw-run |
| 270 | 00538 | 00538-us-538-fix-sdw-cleanup-fall-back-to-pro | fix(sdw-cleanup): fall back to provider/id when scm-created receipt direct specSlug is missing | general |
| 271 | 00539 | 00539-us-539-fix-sdw-cleanup-resolve-pre-exis | fix(sdw-cleanup): resolve pre-existing terminal runner/ship leftovers when run state files are absent | general |
| 272 | 00540 | 00540-us-540-test-sdw-cleanup-add-durable-reg | test(sdw-cleanup): add durable regression coverage for 00535 state-artifact classifiers | general |
| 273 | 00548 | 00548-us-548-fix-sdw-cleanup-resolve-runner-e | fix(sdw-cleanup): resolve runner evidenceFile through symlinks before disposable classification | general |
| 274 | 00549 | 00549-us-549-fix-sdw-run-deduplicate-multi-ag | fix(sdw-run): deduplicate multi-agent preflight binary probes, raise timeout, and retry transient ETIMEDOUT | sdw-run |
| 275 | 00547 | 00547-us-547-test-sdw-cleanup-isolate-missing | test(sdw-cleanup): isolate missing-run-state ship-pr log case and align 00540 AC2 with 00539 fallback | general |
| 276 | 00553 | 00553-us-553-docs-sdw-run-correct-the-00549-v | docs(sdw-run): correct the 00549 validation command naming the deleted tests/sdw_runner.test.cjs | sdw-run |
| 277 | 00550 | 00550-us-550-test-remove-hardcoded-sdw-config | test: remove hardcoded .sdw/config.json profile values from tests or add an opencode-agy-testing profile | sdw-config |
| 278 | 00546 | 00546-us-546-prepare-skills-package-for-clean | Prepare skills package for clean skills.sh visibility and audit pass | packaging |
| 279 | 00561 | 00561-us-561-fix-sdw-config-sdw-project-sync | fix(sdw-config,sdw-project): sync directory-structure template and preserve code spans in constitution router generation | sdw-config |
| 280 | 00564 | 00564-us-564-chore-sdw-release-relocate-sdw-r | chore(sdw-release): relocate sdw-release to .agents/skills/sdw-release/ with metadata.internal: true | general |
| 281 | 00566 | 00566-us-566-chore-sdw-rules-skills-raise-ski | chore(sdw-rules,skills): raise SKILL.md budget from 120 to 150 lines, byte and word caps unchanged | agent-entrypoints |
| 282 | 00565 | 00565-us-565-chore-skills-package-audit-and-f | chore(skills,package): audit and fix skills frontmatter, metadata, and package.json conformance | packaging |
| 283 | 00571 | 00571-us-571-feat-sdw-run-sdw-config-fully-ad | feat(sdw-run,sdw-config): fully adapt the claude-code harness for llmConfig agent "claude" | sdw-run |
| 284 | 00572 | 00572-us-572-feat-sdw-run-sdw-batch-reload-sd | feat(sdw-run,sdw-batch): reload .sdw/config.json at each workflow step boundary | sdw-run |
| 285 | 00573 | 00573-us-573-refactor-sdw-run-sdw-config-abst | refactor(sdw-run,sdw-config): abstract agent runners behind pluggable base-class interface, one implementation per agent CLI | sdw-run |
| 286 | 00576 | 00576-us-576-fix-sdw-run-include-exact-files | fix(sdw-run): include Exact-files new paths in writeSetDeclarations and respect dependency order in dag_planner | sdw-run |
| 287 | 00580 | 00580-us-580-fix-sdw-retro-check-antigravity | fix(sdw-retro): check Antigravity transcript_full.jsonl directly before generic root scan | sdw-retro |
| 288 | 00581 | 00581-us-581-fix-sdw-run-handle-missing-evide | fix(sdw-run): handle missing --evidence file when opencode judge/reviewer prints valid JSON to stdout | sdw-run |
| 289 | 00582 | 00582-us-582-fix-sdw-ship-pr-skip-git-branch | fix(sdw-ship-pr): skip git branch -D when local branch was already deleted by merge | sdw-ship-pr |
| 290 | 00583 | 00583-us-583-fix-sdw-run-include-required-ris | fix(sdw-run): include required riskEvidence.<INV> keys in generated task prompt evidence template | sdw-run |
| 291 | 00584 | 00584-us-584-chore-ci-adopt-agentic-code-review | chore(ci): adopt agentic-code-reviewers reusable review-remote.yml@release workflow | general |
| 292 | 00586 | 00586-us-586-fix-sdw-spec-remove-stale-confor | fix(sdw-spec): remove stale conformance validation command from spec 00580 | sdw-spec |
| 293 | 00588 | 00588-us-588-fix-sdw-spec-remove-stale-confor | fix(sdw-spec): remove stale conformance validation command from spec 00581 | sdw-spec |
| 294 | 00598 | 00598-us-598-fix-sdw-run-exclude-untracked-pe | fix(sdw-run): exclude untracked pending rows from index.specs.md in Step 6 delivery commit | sdw-run |
| 295 | 00596 | 00596-us-596-fix-sdw-batch-skip-already-autho | fix(sdw-batch): skip already-authored untracked specs in --loop issue discovery | sdw-batch |
| 296 | 00595 | 00595-us-595-fix-sdw-ship-pr-sdw-project-auto | fix(sdw-ship-pr,sdw-project): automate or surface stale constitution area prose before Step 8 push | sdw-ship-pr |
| 297 | 00597 | 00597-us-597-fix-sdw-spec-reduce-false-positi | fix(sdw-spec): reduce false positives in validate_spec.cjs area-conflict heuristic | sdw-spec |
| 298 | 00605 | 00605-us-605-fix-sdw-batch-sdw-run-reconcile | fix(sdw-batch,sdw-run): reconcile run-state terminal status with batch item status (00598 divergence) | sdw-batch |
| 299 | 00608 | 00608-us-608-fix-sdw-retro-finder-must-find-a | fix(sdw-retro): finder must find active OpenCode session within entry budget | sdw-retro |
| 300 | 00606 | 00606-us-606-feat-sdw-retro-ingest-antigravit | feat(sdw-retro): ingest Antigravity (agy) sqlite conversation transcripts | sdw-retro |
| 301 | 00610 | 00610-us-610-feat-sdw-retro-sdw-monitor-surfa | feat(sdw-retro,sdw-monitor): surface missing monitor-event capture in batch retro | sdw-retro |
| 302 | 00609 | 00609-us-609-feat-sdw-batch-concurrent-sessio | feat(sdw-batch): concurrent-session guard at batch/working-tree level | sdw-batch |
| 303 | 00607 | 00607-us-607-feat-sdw-watch-verify-cover-halt | feat(sdw-watch-verify): cover halted-batch open PRs, not only merged PRs | sdw-batch |
| 304 | 00600 | 00600-us-600-feat-sdw-rules-adopt-missing-kar | feat(sdw-rules): adopt missing Karpathy guidelines (reproduce-first, impossible-scenario handling, refactor baseline) | agent-entrypoints |
| 305 | 00618 | 00618-us-618-fix-sdw-watch-verify-auto-produc | fix(sdw-watch-verify): --auto produced no probes or issues (collapse into sdw-batch); add deterministic runner anchor | sdw-batch |

## Delivered features

| Slug | Prefix | Feature |
|---|---|---|
| 00001-sdw-implement-initial-version | 00001 | SDW Implement Orchestrator Skill |
| 00002-sdw-spec-management | 00002 | SDW Spec Management Skill |
| 00003-sdw-router-skill | 00003 | SDW Router Autoload Skill |
| 00004-rename-sdw-implement-to-sdw-orch | 00004 | Rename sdw-implement to sdw-orch (sdw-orchestrator) |
| 00005-sdw-orch-multi-spec-batch | 00005 | SDW Orchestrator Multi-Spec Batch Execution |
| 00006-packaging-installer-updater | 00006 | Packaging, Distribution, and Vercel Skills Compatibility |
| 00008-sdw-rules-skill | 00008 | SDW Rules Shared Skill — Simplicity, Scope Enclosure, and Anti-Overengineering |
| 00009-sdw-security-checks | 00009 | SDW Security Checks Skill — Configurable Pre-Commit Secrets & Leak Gate |
| 00010-sdw-orch-branch-worktree-strategy | 00010 | SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees |
| 00011-github-actions-integration | 00011 | GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution |
| 00012-scm-provider-selection | 00012 | SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable |
| 00013-sdw-orch-refinement-and-pre-pr-gates | 00013 | SDW Orchestrator Refinement Step & Pre-PR Verification Gates |
| 00014-sdw-orch-step-artifacts-persistence | 00014 | SDW Orchestrator Step Artifacts Persistence |
| 00015-sdw-orch-implementation-execution | 00015 | SDW Orchestrator Implementation Execution Contract & Evidence Gate |
| 00024-sdw-ship-pr | 00024 | SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence |
| 00025-sdw-code-review-skill | 00025 | SDW Code Review Skill — Deep Working Directory Code Review, Actionable Fix Planning, and Orchestrator Delegation |
| 00026-ensure-hybrid-mode-compatiblity | 00026 | Ensure Hybrid Mode Compatibility — Global and Local Skills Resolution |
| 00027-llm-judge-conformance-scoring | 00027 | LLM-Judge Conformance Scoring |
| 00028-sdw-orch-sequential-subagent-implementation | 00028 | SDW Orchestrator Sequential Subagent Implementation Dispatch |
| 00029-sdw-orch-sandboxed-execution | 00029 | SDW Orchestrator Sandboxed Execution and Plan-Only Dry Run |
| 00032-sdw-fixer-skill | 00032 | SDW Fixer Skill — Shared Findings Intake, Context-Aware Remediation, and Result Reporting |
| 00034-sdw-memory-skill | 00034 | SDW Memory Skill — Central Knowledge Wrapper with Pluggable Store Backends |
| 00036-sdw-changelog-delivery-records | 00036 | SDW Changelog Delivery Records |
| 00037-sdw-run-retrospective-candidates | 00037 | SDW Run Retrospective Candidates |
| 00038-sdw-spec-drift-repair | 00038 | SDW Spec Drift Repair |
| 00039-sdw-batch-skill | 00039 | SDW Batch Skill — Multi-Spec Queue Delegating to Single sdw-orch Runs |
| 00040-sdw-branching-strategy | 00040 | SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync |
| 00041-us-20-versioned-spec-files-for-creation | 00041 | Versioned spec files for creation, editing, and drift repair |
| 00042-us-18-reduce-repeated-full-test-suite-r | 00042 | Reduce repeated full test suite runs during task implementation |
| 00044-us-16-add-gitattributes-and-per-task-sa | 00044 | Add .gitattributes and per-task save in sdw-orch DAG |
| 00045-sdw-retro-auto-run | 00045 | Automatic Retrospective After Delivery and Operational-Slip Detection |
| 00046-sdw-batch-retro-followup | 00046 | Unattended Batch Retro Follow-Up — Queued Specs From Retrospective Candidates |
| 00047-sdw-retro-session-discovery | 00047 | Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives |
| 00048-sdw-retro-signal-precision | 00048 | Transcript Signal Precision — Command Shape and Repeated Invocation Matching |
| 00049-sdw-retro-agnostic-discovery | 00049 | Agent-Agnostic Transcript Discovery — Environment Facts and Bounded Search |
| 00050-sdw-ship-pr-native-pre-pr-enforcement-ga | 00050 | sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations |
| 00051-issue-linkage-imported-scm-issues-close- | 00051 | issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id |
| 00059-sdw-ship-pr-review-thread-fidelity | 00059 | SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer Input |
| 00063-orchestrator-checkpoint-commits-must-ver | 00063 | Orchestrator checkpoint commits must verify the run branch |
| 00069-dag-planning-must-not-invent-target-files | 00069 | DAG planning must not invent target files |
| 00070-rename-sdw-orch-to-sdw-run | 00070 | Rename the sdw-orch skill to sdw-run |
| 00071-us-81-sdw-run-sync-spec-state-in-the-de | 00071 | sdw-run: sync spec state in the delivery commit, then ship/converge/merge autonomously on success |
| 00072-specification-priority-ordering-validate | 00072 | Specification priority ordering: validated priority frontmatter, registry column, and deterministic list ordering |
| 00073-test-implementation-agent-segregation | 00073 | Test and Implementation Agent Segregation in Orchestrator Dispatch |
| 00074-enable-testing-features-config-flag | 00074 | Configurable Testing Features Toggle to Enable or Disable Test Generation, Execution, and Subagent Segregation |
| 00075-fresh-context-subagent-judge | 00075 | Fresh-Context Subagent Judge for Qualitative Conformance and Code Quality Evaluation |
| 00076-fresh-context-subagent-code-review-fix-loop | 00076 | Fresh-Context Subagent Code Review and Local Autonomous Fix Loop |
| 00077-sdw-spec-bugfix-type-and-router-intent | 00077 | Bugfix Specification Type and Router Intent Support |
| 00078-sdw-harness-adapters-and-agent-agnostic-dispatch | 00078 | SDW Harness Adapters and Agent-Agnostic Subagent Dispatch |
| 00079-sdw-retro-autonomous-candidate-generation-and-pipeline-learning | 00079 | SDW Retro Autonomous Candidate Generation and Pipeline Execution Learning |
| 00080-us-97-always-carry-the-scm-closing-refe | 00080 | Always carry the SCM closing reference for specs imported from a provider (incl. cross-repo items) |
| 00081-us-99-sdw-run-reviewer-prompt-does-not | 00081 | sdw-run: reviewer prompt does not enumerate allowed finding severities; review submit rejects nitpick |
| 00082-us-100-sdw-spec-index-specs-md-round-tr | 00082 | sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) |
| 00083-us-101-sdw-run-task-prompt-evidence-sch | 00083 | sdw-run: task prompt Evidence Schema omits required tests[] entry shape (name/status), causing first-pass task finish rejections |
| 00084-us-102-sdw-run-dag-target-files-omit-sp | 00084 | sdw-run: DAG target files omit spec-named production files and documentation files required by doc ACs |
| 00085-us-105-feat-llm-model-configuration-per | 00085 | feat: llm model configuration per agent role (llmConfig) |
| 00086-skill-evals | 00086 | Skill Evals — Per-Skill Evaluation Cases and Validation Gate |
| 00087-repair-skill-eval-gate | 00087 | Repair Skill-Eval Gate and Eval Content Defects |
| 00088-llm-model-canonical-validation | 00088 | LLM Model Canonical-Name Validation |
| 00089-us-114-feat-product-constitution-option | 00089 | feat: product constitution — optional auto-maintained current-state document (sdw-project skill) |
| 00090-fix-sdw-project-constitution-coarse-feat | 00090 | fix: sdw-project constitution coarse feature areas and agent-synthesized current state |
| 00091-feat-add-dsh-deepseek-harness-as-an-auto | 00091 | feat: add dsh harness adapter and refresh official CLI dispatch parameters |
| 00092-sdw-static-site-github-pages | 00092 | SDW static presentation site (GitHub Pages) mirroring workflow-skills |
| 00093-sdw-run-sandbox-promote | 00093 | SDW Run Sandbox Promote: Apply a Successful Sandboxed Run to the Real Workspace |
| 00094-fix-sdw-run-dispatch-envelopes-hide-reso | 00094 | fix: sdw-run dispatch envelopes hide resolved llmConfig model/effort and sandbox follow-up commands omit --root |
| 00095-fix-sdw-batch-to-await-pull-request-conv | 00095 | fix: sdw-batch shall await pull-request convergence and merge before starting the next queued spec |
| 00096-us-106-fix-ship-convergence-fails-on-ol | 00096 | fix: ship convergence fails on older gh without `pr checks --json` support |
| 00097-us-47-00030-sdw-complexity-gated-dag-pl | 00097 | [00030] SDW Complexity-Gated DAG Planning with Split Advisory and Parallelizable Flag |
| 00098-us-48-brainstorm-multi-agent-parallel-f | 00098 | Brainstorm: multi-agent parallel features via sandboxes plus a coordinator merge to develop |
| 00099-us-129-sdw-ship-pr-convergence-declares | 00099 | sdw-ship-pr convergence declares success before CI checks finish |
| 00100-us-130-sdw-run-step-8-cannot-forward-ac | 00100 | sdw-run Step 8 cannot forward --ack-prepare (prePrDiscovery=block uncompletable via sdw-run) |
| 00101-us-131-run-state-status-stays-failed-af | 00101 | Run state status stays failed after successful direct ship and merge |
| 00102-us-132-review-fix-fence-rejects-regress | 00102 | Review-fix fence rejects regression test files omitted from fixer envelope |
| 00103-us-133-fixer-brief-omits-verification-p | 00103 | Fixer brief omits verification.passed evidence schema required by fix-finish |
| 00104-us-134-constitution-area-inference-misa | 00104 | Constitution area inference misassigns specs by incidental title keywords |
| 00105-us-141-improve-spec-brief-quality-so-im | 00105 | Improve spec/brief quality so implementation passes review in 1-2 rounds: invariant-rich specs, implementer sweep, adversarial tests, fixer re-audit |
| 00106-us-142-raise-default-conformance-gate-s | 00106 | Raise default conformance gate scoreMin from 8 to 9 (config schema/defaults, code fallbacks, README, website, docs) |
| 00107-us-145-retro-retro-001-sdw-batch-resume | 00107 | Retro RETRO-001: sdw-batch resume must reconcile paused run before already-implemented registry skip |
| 00108-us-146-retro-retro-002-sdw-ship-pr-merg | 00108 | Retro RETRO-002: sdw-ship-pr merge must wait for required checks to settle (auto-merge semantics) |
| 00109-us-147-retro-retro-003-close-verified-d | 00109 | Retro RETRO-003: close verified-delivered tracker issues on integration-branch merge |
| 00110-us-148-retro-retro-004-host-agents-md-a | 00110 | Retro RETRO-004: host AGENTS.md add website/docs sync and island regeneration rule (host-only, no product skill change) |
| 00111-us-149-retro-retro-005-document-review | 00111 | Retro RETRO-005: document review-loop exhaustion recovery (--review-max-iterations resume) in run/batch protocols |
| 00112-us-151-after-promoting-a-sandboxed-run | 00112 | After promoting a sandboxed run, ask developer whether to remove the promoted sandbox files |
| 00113-us-153-sdw-batch-guarantee-next-run-rel | 00113 | sdw-batch: guarantee next run reloads harness changed by previous spec (harness-change notice + reload record) |
| 00114-us-154-website-dedicated-page-rendering | 00114 | Website: dedicated page rendering the current constitution, linked from the main page |
| 00116-us-157-fault-injection-gate-prove-tests | 00116 | Fault injection gate: prove tests can fail for the right reason (lean successor to archived spec 00018) |
| 00117-us-160-config-option-autocleanupfeature | 00117 | Config option autoCleanUpFeatureBranchesAfterMergedPR: delete feature branches after merged PR + sync, never protected branches |
| 00118-us-162-review-loop-proactive-same-class | 00118 | Review loop: proactive same-class sweep in fixer prompts + defect-class hint in reviewer prompts (prompt/protocol only) |
| 00119-us-170-retro-retro-101-formalize-split | 00119 | Retro RETRO-101: formalize split-judge completion for truncated Step 5 diffs |
| 00120-us-171-retro-retro-102-sdw-run-resume-m | 00120 | Retro RETRO-102: sdw-run resume must re-drive ship convergence/merge for review_pending runs |
| 00121-us-172-retro-retro-103-update-pr-descri | 00121 | Retro RETRO-103: update PR descriptions via REST pulls endpoint (GraphQL Projects deprecation) |
| 00122-us-173-retro-retro-104-pin-worker-envir | 00122 | Retro RETRO-104: pin worker environment determinism (Node 22, clean NODE_TEST_CONTEXT, memo PATH) in dispatch prompts |
| 00123-us-174-retro-retro-105-allow-no-change | 00123 | Retro RETRO-105: allow no-change task completion in task finish for already-satisfied tasks |
| 00124-us-179-llmconfig-xhigh-max-default-effort | 00124 | Add xhigh, max, and default effort options to llmConfig |
| 00125-us-182-ship-pr-resolution-llm-model-attribution | 00125 | sdw-ship-pr resolution comments show 'LLM model: sdw-ship-pr' instead of acting agent canonical model |
| 00126-us-185-task-prompt-spec-prefix-id | 00126 | Prefix generated task prompt ids with the spec number (e.g. 00124-task-1-impl) |
| 00127-us-188-analysis-sdw-run-token-load-per | 00127 | Analysis: sdw-run token load per dispatch and safe line-count reduction (v0.11.0 baseline) |
| 00128-sdw-ship-pr-native-check-watch-never-ass | 00128 | sdw-ship-pr native check watch never associates Actions runs on gh without pr checks --json and can block unbounded on a queued run |
| 00129-us-193-sdw-retro-session-transcript-fin | 00129 | sdw-retro: session transcript finder misses the current OpenCode session (roots exclude the opencode data directory) |
| 00130-us-195-sdw-run-prompt-hash-pins-embed-c | 00130 | sdw-run prompt hash pins embed checkout-absolute paths and fail on other machines |
| 00131-us-194-sdw-spec-import-synthesized-acce | 00131 | sdw-spec import: synthesized acceptance criteria are malformed EARS from checklist text |
| 00132-us-197-sdw-ship-pr-convergence-waits-lo | 00132 | sdw-ship-pr: convergence waits log no progress, so healthy native-watch and poll waits look like hangs |
| 00133-us-201-harness-auto-detection-add-agy-d | 00133 | Harness auto-detection: add agy, dsh, muse, grok/Cursor SDK and refresh the adapter matrix |
| 00134-us-200-feat-reconstructable-constitutio | 00134 | feat: reconstructable constitution — detailed current-state bundle + experimental reverse-specs generated only from constitution |
| 00135-us-200-reverse-specs-from-constitution-only | 00135 | feat: experimental reverse-specs generated only from constitution |
| 00136-us-206-feat-sdw-memory-sdw-rules-query | 00136 | feat(sdw-memory, sdw-rules): query constitution and execution history to enrich spec authoring and task/fix loops |
| 00137-us-207-fix-pr-check-wait-job-must-termi | 00137 | fix: PR-check wait job must terminate on empty/malformed check rollup, not loop unbounded |
| 00138-us-208-fix-fail-fast-when-test-and-sdw | 00138 | fix: fail fast when test and sdw-run gates run under non-pinned Node (22.x required) |
| 00139-us-209-fix-sdw-spec-import-stop-duplica | 00139 | fix(sdw-spec import): stop duplicating body AC section and fix closed-lexicon noun classification |
| 00140-v01-us-210-chore-verify-and-remove-stale-me | 00140 | chore: verify and remove stale memo traps already fixed (batch, DAG, spec-index, gh, delivery) |
| 00141-v01-us-211-feat-sdw-spec-sdw-run-sdw-memory | 00141 | feat(sdw-spec, sdw-run, sdw-memory): every spec ends with memory reconciliation; forget traps fixed by the spec |
| 00142-feat-sdw-run-turbo-short-path-skips-dag- | 00142 | feat(sdw-run): --turbo short path skips DAG, judge, and local code review; PR fix/converge loop retained; sdw-batch turboBatch auto/on/off |
| 00143-us-217-fix-sdw-batch-sdw-run-re-delegat | 00143 | fix(sdw-batch, sdw-run): re-delegating a failed turbo run re-enters full DAG/judge path while mode stays locked turbo |
| 00144-v01-us-214-docs-website-youtube-tutorial-sc | 00144 | docs(website): SDW text tutorial guide covering all features and workflows (video-ready) |
| 00146-v01-us-220-feat-sdw-batch-status-auto-shows | 00146 | feat(sdw-batch): status auto-shows a queue table with batch state (or clear no-batch/paused messaging) |
| 00147-v02-us-222-feat-check-analyze-and-adapt-pro | 00147 | feat: check, analyze and adapt project for Node 22, 24 and 26 compatibility (22+) |
| 00148-v01-us-223-feat-sdw-project-init-llm-guided | 00148 | feat(sdw-project): init - LLM-guided new-project skeleton (config, skills, AGENTS.md, .sdw, constitution on, PROJECT.PRD draft, first specs) |
| 00149-us-225-feat-sdw-spec-sdw-run-sdw-projec | 00149 | feat(sdw-spec, sdw-run, sdw-project): two-area spec, human prose on top and executor-grade agent instructions below, with enhanced constitution detailing |
| 00152-affected-file-test-selection-foundation- | 00152 | affected-file test selection foundation: config, selector module, and during-run gates (split 00151-a of issue 235) |
| 00153-affected-file-test-selection-completion- | 00153 | affected-file test selection completion worker prompts full-tests flag and docs (split 00151-b of issue 235) |
| 00155-harness-autoload-refusals-doctor-warning | 00155 | harness autoload refusals doctor warning snippet single-source and install docs (split 00145-b of issue 215) |
| 00156-sdw-config-init-optional-autoload-hint-p | 00156 | sdw-config init hint and autoload-plan ranked placement with already-configured detection (split 00154-a of issue 215) |
| 00157-autoload-apply-insertion-idempotence-and | 00157 | autoload apply insertion idempotence and already-configured guard (split 00154-b of issue 215) |
| 00158-us-228-docs-reposition-readme-website-a | 00158 | docs: reposition README/website around SDD + TDD with professional guardrails; drop workflow-skills remake framing |
| 00161-us-234-feat-sdw-run-parallel-dag-dispat | 00161 | feat(sdw-run): parallel DAG dispatch of independent tasks behind enableParallelDAG (default false) |
| 00162-us-237-feat-config-sdw-run-configurable | 00162 | feat(config,sdw-run): configurable DAG decomposition thresholds (dag.maxUnits, dag.maxAcsPerUnit, dag.maxFilesPerUnit) |
| 00163-us-241-feat-sdw-batch-queue-table-shows | 00163 | feat(sdw-batch): queue table shows start/end/elapsed timing per item and whole queue |
| 00164-us-242-fix-sdw-run-test-selection-dynam | 00164 | fix(sdw-run): test_selection dynamic-specifier check false-positives on string-embedded require(), forcing full suite for test-only changes |
| 00165-us-243-fix-sdw-config-publish-retro-can | 00165 | fix(sdw-config): publish retro.candidateMode/Model/Effort in both config.schema.json copies to match DEFAULT_SCHEMA and sdw-retro consumer |
| 00166-us-246-spec-template-full-title-on-top | 00166 | Spec template: full title on top, human prose, and one Implementation Plan area; remove legacy format compatibility and make the constitution format-independent |
| 00167-us-247-fix-sdw-run-sdw-rules-gate-revie | 00167 | fix(sdw-run,sdw-rules): gate review-fix commits on verification; doctor must scan product-skill purity |
| 00168-us-251-feat-sdw-run-pre-flight-stalenes | 00168 | feat(sdw-run): pre-flight staleness gate (block normal runs on registry-completed; Step 2 already-satisfied advisory) |
| 00169-us-254-fix-sdw-run-dag-task-fences-can | 00169 | fix(sdw-run): DAG task fences can exclude spec-required files, caught only at Step 4 gate (config template sync) |
| 00170-turbo-guardrail-resolution-split-00159-a | 00170 | configurable turbo guardrail limits: resolution, validation, and enforcement (split 00159-a of issue 232) |
| 00171-turbo-guardrail-snapshot-docs-split-00159-b | 00171 | configurable turbo guardrail limits: manifest snapshot, run-state recording, docs and tests (split 00159-b of issue 232) |
| 00172-scm-issue-create-two-layer-active-routing-split-00160-a | 00172 | SCM issue create, two-layer issue bodies, and active-run routing (split 00160-a of issue 233) |
| 00173-scm-routing-fallback-tests-docs-split-00160-b | 00173 | SCM routing fallback tests and documentation sync (split 00160-b of issue 233) |
| 00174-us-263-feat-sdw-run-give-every-dispatch | 00174 | feat(sdw-run): give every dispatched agent role a capability brief in its prompt |
| 00175-us-265-feat-sdw-ship-pr-include-a-spec | 00175 | feat(sdw-ship-pr): include a spec delivery summary in generated PR bodies |
| 00176-us-266-perf-sdw-run-sdw-batch-map-order | 00176 | perf(sdw-run,sdw-batch): map ordered-step deliverables into DAG tasks and stop non-target paths from inflating the turbo file count |
| 00177-us-272-perf-sdw-run-slim-judge-review-loop | 00177 | perf(sdw-run): slim Step 5 judge (capped diff, no judge-internal full-suite rerun) and early-stop Step 7 review after clean round 1 |
| 00178-us-273-perf-sdw-run-ship-pr-dedupe-test-gates | 00178 | perf(sdw-run,sdw-ship-pr): dedupe Step 4 and Step 8 test gates via tree-hash gate record |
| 00179-us-279-fix-sdw-ship-pr-stop-truncating | 00179 | fix(sdw-ship-pr): stop truncating the PR delivery summary and regenerate the PR body on reuse/push |
| 00180-us-280-fix-sdw-ship-pr-observe-existing | 00180 | fix(sdw-ship-pr): observe existing PR state before pre-PR gates so resume after merge exits cleanly |
| 00181-us-281-fix-sdw-spec-emit-the-invariants | 00181 | fix(sdw-spec): emit the Invariants & Edge Cases scaffold exactly once on import |
| 00182-us-282-fix-sdw-run-ordered-step-tasks-w | 00182 | fix(sdw-run): ordered-step tasks with no ACs can finish evidence validation |
| 00183-us-287-fix-sdw-run-turbo-runs-persist-r | 00183 | fix(sdw-run): turbo runs persist required regression tests instead of discarding them |
| 00184-us-288-fix-sdw-run-sdw-config-detect-ll | 00184 | fix(sdw-run,sdw-config): resolve llmConfig at each dispatch so mid-session model changes apply to the next dispatch |
| 00185-us-289-fix-sdw-spec-issue-create-derive | 00185 | fix(sdw-spec): issue create derives the remote title from the body H1 |
| 00186-us-293-fix-sdw-run-turbo-target-file-re | 00186 | fix(sdw-run): turbo target-file resolution counts Exact-files declarations so the task write set covers the specification files |
| 00187-us-294-fix-sdw-run-harness-detection-pr | 00187 | fix(sdw-run): harness detection prefers the running session over installed-harness markers so subagents inherit the session harness |
| 00188-us-299-fix-sdw-project-reverse-specs-ge | 00188 | fix(sdw-project): reverse-specs generation fails authoring validation on prohibition-bearing areas |
| 00189-us-300-fix-sdw-run-task-prompt-evidence | 00189 | fix(sdw-run): task prompt evidence schema omits exactFileWaivers and other task-finish fields workers need |
| 00190-us-301-fix-sdw-run-generated-task-promp | 00190 | fix(sdw-run): generated task prompts contradict subagent finish ownership (Finish Command tells worker to run task finish, host owns submission) |
| 00191-us-307-fix-sdw-run-command-mode-prompt | 00191 | fix(sdw-run): command-mode prompt template rewrite can silently no-op when template wording changes |
| 00192-us-308-fix-sdw-run-stale-prompt-contrac | 00192 | fix(sdw-run): stale prompt-contract assertions outside task fence surface only after worker runs full suite |
| 00193-us-312-fix-sdw-ship-pr-already-merged-o | 00193 | fix(sdw-ship-pr): already-merged observation shadows an open PR on reused head branches |
| 00194-us-315-sdw-run-dag-planner-task-write-s | 00194 | sdw-run dag_planner: task write-sets omit files the implementation actually needs |
| 00195-fix-sdw-spec-generator-generated-specs-m | 00195 | fix(sdw-spec generator): generated specs must be right at generation, not fail validation later |
| 00196-fix-sdw-run-enforce-spec-declared-test-o | 00196 | fix(sdw-run): enforce spec-declared test obligations and exact-files list parsing |
| 00197-us-317-feat-sdw-ship-pr-surface-live-pr | 00197 | feat(sdw-ship-pr): surface live progress while the code-review subagent runs (verbosity + pollable output) |
| 00198-website-add-a-left-menu-with-topics-to-t | 00198 | Website: add a left menu with topics to the constitution page |
| 00199-evaluate-gemini-helium-and-hydrogen-mode | 00199 | Evaluate Gemini Helium and Hydrogen models for SDW compatibility, improve agy CLI harness and auto-detection, and suggest low-cost high-benefit llmConfig profiles |
| 00200-add-named-llm-configuration-profiles-def | 00200 | Add named LLM configuration profiles (default, opencode, antigravity) and top-level activeProfile selector in config.json |
| 00201-opencode-cheaper-and-opencode-max-llm-profiles | 00201 | Add opencode-cheaper and opencode-max builtin LLM profiles (custom profiles resolve since 00200) |
| 00202-us-327-fix-sdw-run-dag-planner-extracts | 00202 | fix(sdw-run): dag_planner extracts prose/code fragments and drops declared Exact files from task write sets |
| 00203-us-322-bin-review-dry-run-cjs-sync-loca | 00203 | bin/review-dry-run.cjs: sync local dry-run with agentic-code-reviewers PR review workflow |
| 00204-sdw-monitor-readonly-core-and-router | 00204 | feat(sdw-monitor): add read-only monitoring skill core and sdw-router integration |
| 00205-sdw-monitor-error-event-capture-hooks | 00205 | feat(sdw-monitor): add opt-in --capture-errors mode, fail-open emitter, and skill error hooks |
| 00206-us-331-feat-sdw-monitor-add-read-only-r | 00206 | feat(sdw-retro,sdw-config): ingest explicit --events and retro.events monitor logs (closes #331) |
| 00207-us-333-enhance-docs-sticky-constitution | 00207 | enhance(docs): sticky constitution left menu and floating go-to-top button |
| 00208-us-334-chore-repo-track-sdw-state-run-a | 00208 | chore(repo): track .sdw/state run artifacts in git and stop ignoring them |
| 00209-us-340-chore-memory-fix-occurrence-rank | 00209 | chore(memory): fix occurrence-ranked unfixed spec-memo traps for spec-driven-workflow (2026-12-23 audit) |
| 00210-sdw-ship-pr-help-unknown-flags | 00210 | fix(sdw-ship-pr): add --help and reject unknown flags before shipping |
| 00211-sdw-spec-import-dedupe-prefix-race | 00211 | fix(sdw-spec): refuse duplicate imports from unmerged deliveries and allocate prefixes atomically |
| 00212-test-memo-vault-isolation | 00212 | fix(tests): keep sdw-fixer memo tests from minting vault projects |
| 00213-sdw-run-task-finish-error-surface | 00213 | fix(sdw-run): surface git commit stderr in task finish checkpoint failures |
| 00214-sdw-run-review-fix-dirty-baseline | 00214 | fix(sdw-run): ignore pre-existing unowned dirt in review fix-finish fence |
| 00215-us-338-fix-sdw-run-infer-dispatch-ident | 00215 | fix(sdw-run): infer dispatch identity provider for slashless model IDs (e.g., Google Gemini on antigravity) |
| 00216-us-342-feat-sdw-run-brainstorm-native-h | 00216 | feat(sdw-run): brainstorm native harness auto-compaction between workflow steps (agent-agnostic context check) |
| 00217-us-341-enhance-sdw-spec-collision-free | 00217 | enhance(sdw-spec): collision-free spec prefixes for concurrent SCM imports across developers |
| 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip | 00218 | feat(sdw-yolo): add sdw-yolo workflow-skip skill and sdw-router integration |
| 00219-us-350-fix-sdw-retro-aggregate-local-st | 00219 | fix(sdw-retro): aggregate local Step 7 code-review rounds and findings |
| 00220-us-351-fix-sdw-run-prevent-duplicate-st | 00220 | fix(sdw-run): prevent duplicate Step 7 review round records and overwritten reports |
| 00221-us-352-fix-sdw-run-sdw-config-validate | 00221 | fix(sdw-run,sdw-config): validate activeProfile models against executing harness and record model fallback |
| 00222-us-353-chore-specs-retire-or-migrate-le | 00222 | chore(specs): retire or migrate legacy spec-invalid and spec-unregistered doctor findings |
| 00223-us-359-feat-sdw-config-sdw-ship-pr-sdw | 00223 | feat(sdw-config,sdw-ship-pr,sdw-run): add includeStateArtifacts config key for delivery commits and PRs |
| 00224-us-366-feat-repo-add-repository-local-s | 00224 | feat(repo): add repository-local sdw-release skill for automated version releases |
| 00225-us-367-feat-sdw-config-sdw-run-sdw-spec | 00225 | feat(sdw-config,sdw-run,sdw-spec): add strictMode spec-readiness guardrail and sdw-spec grill/refine interview mode |
| 00226-us-368-feat-sdw-run-honor-useworktrees | 00226 | feat(sdw-run): honor useWorktrees in every run mode with safe per-task worktree isolation |
| 00377-us-377-sdw-run-wire-fault-injection-ver | 00377 | sdw-run: wire fault-injection verification as an opt-in Step 4 gate substep |
| 00378-us-378-feat-sdw-verify-ad-hoc-skill-to | 00378 | feat(sdw-verify): ad-hoc skill to adversarially verify a spec against the current branch and propose follow-up work |
| 00385-us-385-feat-sdw-security-checks-sdw-shi | 00385 | feat(sdw-security-checks,sdw-ship-pr,sdw-run): add privacy redaction and commit/push/PR leak gates |
| 00386-us-386-fix-sdw-run-fail-closed-on-missi | 00386 | fix(sdw-run): fail closed on missing or invalid task worktree in task finish |
| 00387-us-387-fix-sdw-run-preflight-every-comm | 00387 | fix(sdw-run): preflight every command-mode worktree before executing any task |
| 00388-us-388-fix-sdw-run-accept-clean-no-chan | 00388 | fix(sdw-run): accept clean no-change worktrees after parallel integration advances primary HEAD |
| 00389-us-389-fix-sdw-run-make-subagent-worktr | 00389 | fix(sdw-run): make subagent worktree prompts anchor evidence paths to primary state |
| 00390-us-390-fix-sdw-run-reject-nested-non-gi | 00390 | fix(sdw-run): reject nested non-git workspaces during worktree preflight |
| 00391-us-391-fix-sdw-run-preserve-the-shared | 00391 | fix(sdw-run): preserve the shared wave base commit for parallel rejoin dispatch |
| 00398-us-398-enforce-configured-effort-varian | 00398 | Enforce configured effort variants in sdw-run dispatch prompts and harness commands |
| 00399-us-399-chore-skills-audit-and-simplify | 00399 | chore(skills): audit and simplify all skills for weaker-model adherence, source-of-truth reuse, and sdw-verify fidelity |
| 00403-us-403-audit-all-skills-and-sdw-router | 00403 | Audit all skills and sdw-router routes to cover missing prompt intents |
| 00404-us-404-strengthen-sdw-rules-interaction | 00404 | Strengthen sdw-rules interaction_modes.md to prevent unconsented file edits |
| 00406-us-406-add-2-tier-harness-testing-split | 00406 | Add 2-tier harness testing split with a central pinHarness helper |
| 00407-us-407-segregate-change-scoped-spec-con | 00407 | Segregate change-scoped spec conformance tests from the product validation suite |
| 00410-us-410-remove-orch-role-and-add-enablem | 00410 | Remove orch role and add enableMultiAgent and per-role agent config |
| 00411-us-411-add-sdw-runner-cjs-per-role-cli | 00411 | Add sdw_runner.cjs per-role CLI dispatcher for sdw-run, sdw-batch, and sdw-yolo |
| 00414-us-414-fix-pinharness-isconfiglike-misc | 00414 | Fix pinHarness isConfigLike misclassifying marker-only env objects as config |
| 00415-us-415-remove-stale-orch-role-examples | 00415 | Remove stale orch role examples from sdw-config reference docs |
| 00418-us-418-fix-conformance-tests-cjs-silent | 00418 | Fix conformance_tests.cjs silently skipping symlinks instead of failing closed with exit 2 |
| 00420-us-420-enforce-spec-invariants-negative | 00420 | Enforce spec invariants, negative scenarios, and reference sweeps in authoring and run gates |
| 00421-us-421-fix-opencode-run-command-format | 00421 | Fix opencode run command format in sdw_runner.cjs and harness_adapters.cjs (use -m model#variant instead of --variant) |
| 00423-us-423-reject-symlinked-conformance-roo | 00423 | Reject symlinked conformance root and spec directories that escape the project |
| 00427-us-427-add-a-technical-run-datasheet-se | 00427 | Add a technical run datasheet section to generated pull-request bodies |
| 00430-us-430-enforce-risk-traceability-valida | 00430 | Enforce risk traceability validation on unlabelled tracker draft specs |
| 00431-us-431-reject-risk-bullets-that-cite-no | 00431 | Reject risk bullets that cite nonexistent acceptance-criteria ids |
| 00432-us-432-add-loop-flag-to-sdw-batch-for-c | 00432 | Add --loop flag to sdw-batch for continuous SCM issue import and enqueue |
| 00433-us-433-remove-stale-opencode-variant-do | 00433 | Remove stale opencode `--variant` docs and refresh constitution after the `model#effort` fix |
| 00434-us-434-reduce-overall-test-suite-size-t | 00434 | Reduce overall test suite size to durable product-quality coverage and segregate legacy pre-00407 tests |
| 00424-us-424-docs-only-launch-polish-highligh | 00424 | Docs-only launch polish: highlight delivered batch features and add a top-10 home-page power list |
| 00436-us-436-keep-run-datasheet-step-8-status | 00436 | Keep Run datasheet Step 8 status and total duration accurate across retries and PR reuse |
| 00437-us-437-normalize-run-datasheet-duration | 00437 | Normalize Run datasheet duration rounding to avoid 1m 60s |
| 00445-us-445-fix-run-datasheet-dispatch-and-s | 00445 | Fix Run datasheet dispatch and step durations from persisted state timestamps |
| 00446-us-446-retire-58-legacy-test-files-flag | 00446 | Retire 58 legacy test files flagged by conformance_tests audit (follow-up to #434) |
| 00449-us-449-fix-corpus-audit-test-case-extra | 00449 | Fix corpus audit test-case extraction counting regex .test() calls and string literals |
| 00448-us-448-complete-spec-00434-test-suite-r | 00448 | Complete spec 00434 test-suite reduction and segregation so audit --check passes |
| 00468-us-468-add-multi-agent-dispatch-watchdo | 00468 | Add multi-agent dispatch watchdog, stale-process detection, and recovery policy to sdw-runner |
| 00470-us-470-bring-full-npm-test-under-00448 | 00470 | Bring full npm test under 00448 runtime ceiling and sync documented timing |
| 00473-us-473-reject-scalar-json-artifacts-in | 00473 | Reject scalar JSON artifacts in sdw_runner completed_unterminated harvest |
| 00474-us-474-propagate-evidence-artifact-path | 00474 | Propagate evidence artifact paths through sdw_run multi-agent dispatch callers |
| 00475-us-475-expose-watchdog-state-dir-eviden | 00475 | Expose watchdog state-dir, evidence, and runner flags in the sdw-yolo plan CLI |
| 00451-us-451-fix-stale-sdw-batch-constitution | 00451 | Fix stale sdw-batch constitution marker so sdw_project check passes |
| 00465-us-465-sync-area-general-constitution-m | 00465 | Sync area-general constitution marker and prose so sdw_project check clears general drift |
| 00453-us-453-preserve-step-8-startedat-and-fi | 00453 | Preserve Step 8 startedAt and final datasheet timing across persistShipState |
| 00466-us-466-fix-extracttestcases-regex-liter | 00466 | Fix extractTestCases regex-literal and comment-trivia edge cases |
| 00467-us-467-use-test-index-fallback-for-dyna | 00467 | Use test#<index> fallback for dynamic template-literal test names |
| 00439-us-439-prevent-loop-validation-or-commi | 00439 | Prevent --loop validation or commit failures from leaving orphan specs that are silently skipped on resume |
| 00440-us-440-scope-sdw-batch-loop-import-comm | 00440 | Scope sdw-batch --loop import commits to the imported spec and index only |
| 00459-us-459-add-optional-four-level-verifica | 00459 | Add optional four-level verification priority across sdw-spec, issue import, and verification skills |
| 00458-us-458-reorder-pending-sdw-batch-loop-q | 00458 | Reorder pending sdw-batch --loop queue items by verification priority |
| 00471-us-471-persist-sdw-verify-plan-executio | 00471 | Persist sdw-verify plan, execution history, and report under a configurable verifyDir |
| 00464-us-464-restore-durable-context-compacti | 00464 | Restore durable context-compaction guardrail tests and remove stale references |
| 00461-us-461-fix-00216-feasibility-study-auth | 00461 | Fix 00216 feasibility study authoring validation failure |
| 00462-us-462-reconcile-go-no-go-draft-opencod | 00462 | Reconcile go/no-go draft OpenCode probe path with contract-only validator |
| 00463-us-463-preserve-reproducible-00216-spik | 00463 | Preserve reproducible 00216 spike contextChecks evidence |
| 00456-us-456-promote-sdw-watch-verify-to-a-sh | 00456 | Promote sdw-watch-verify to a shipped product skill with router, docs, site, and constitution coverage |
| 00500-us-500-bug-consumer-install-quickstart | 00500 | bug(consumer-install): Quickstart install fails verification — skillsRoot default, missing specs index, sdw-release broken link, skills.sh audit block |
| 00501-us-501-feat-sdw-batch-sdw-run-sdw-route | 00501 | feat(sdw-batch,sdw-run,sdw-router): Dual status/progress tables for sdw-batch and sdw-run sessions |
| 00504-us-504-feat-sdw-run-sdw-ship-pr-sdw-con | 00504 | feat(sdw-run,sdw-ship-pr,sdw-config): Enforce Step 7 adversarial probes, upgrade reviewer model to muse-ember-1.1 max, and block Step 8 on constitution drift |
| 00505-us-505-fix-tests-replace-brittle-exact | 00505 | fix(tests): Replace brittle exact synthesized-through equality checks in sdw_site_interactions.test.cjs with monotonic lower-bound checks |
| 00510-us-510-fix-tests-guard-unit-tests-from | 00510 | fix(tests): Guard unit tests from calling sdw-config check against live scmProvider github/ado |
| 00515-us-515-feat-sdw-run-sdw-config-dispatch | 00515 | feat(sdw-run,sdw-config): dispatch host-owned roles through native subagents and external models through sdw_runner |
| 00516-us-516-fix-tests-make-pr-ci-catch-live | 00516 | fix(tests): Make PR CI catch live-root sdw_config check invocations before merge |
| 00518-us-518-feat-sdw-verify-use-merged-pr-th | 00518 | feat(sdw-verify): Use merged PR threads and comments as context to adjudicate verification findings |
| 00521-us-521-fix-tests-close-derived-root-and | 00521 | fix(tests): Close derived-root and fail-closed gaps in the 00516 live-root guard |
| 00511-us-511-fix-sdw-run-stamp-startedat-and | 00511 | fix(sdw-run): Stamp startedAt and completedAt on Step 7 code_review state |
| 00513-us-513-fix-sdw-retro-exclude-scratch-dr | 00513 | fix(sdw-retro): Exclude scratch draft files from find_session_transcript.cjs discovery |
| 00512-us-512-fix-sdw-retro-deduplicate-repeat | 00512 | fix(sdw-retro): Deduplicate repeated same-round entries in Review Findings |
| 00531-us-531-feat-sdw-cleanup-add-working-tre | 00531 | feat(sdw-cleanup): Add working-tree hygiene scan with confirmed, reversible cleanup actions |
| 00145-v01-us-215-feat-sdw-config-optional-harness | 00145 | feat(sdw-config): optional harness autoload plan/apply for consumer instruction files (permission-gated, duplicate-checked) |
| 00151-us-235-perf-sdw-run-sdw-ship-pr-affecte | 00151 | perf(sdw-run,sdw-ship-pr): affected-file test selection during the run; full suite only at ship |
| 00154-sdw-config-optional-harness-autoload-pla | 00154 | sdw-config optional harness autoload plan and apply core flow (split 00145-a of issue 215) |
| 00159-us-232-feat-config-make-turbo-size-guar | 00159 | feat(config): make turbo size guardrail limits configurable (turboGuardrailMaxAcs, turboGuardrailMaxTargetFiles) |
| 00160-us-233-feat-sdw-spec-sdw-router-write-s | 00160 | feat(sdw-spec,sdw-router): write SCM issues in spec format; default to issue during active runs |
| 00483-us-483-sync-area-general-constitution-m | 00483 | Sync area-general constitution marker after 00453 fold reintroduces drift |
| 00488-us-488-sync-area-sdw-batch-constitution | 00488 | Sync area-sdw-batch constitution marker after 00440 fold reintroduces drift |
| 00490-us-490-sync-area-sdw-spec-constitution | 00490 | Sync area-sdw-spec constitution marker after 00459 fold reintroduces drift |
| 00535-us-535-fix-sdw-cleanup-classify-complet | 00535 | fix(sdw-cleanup): classify completed batch manifests, ship logs, runner payloads, and scm-created receipts |
| 00536-us-536-feat-sdw-run-sdw-config-adapt-ds | 00536 | feat(sdw-run,sdw-config): adapt dsh CLI dispatch for per-role model, effort, and opencode-go provider selection |
| 00538-us-538-fix-sdw-cleanup-fall-back-to-pro | 00538 | fix(sdw-cleanup): fall back to provider/id when scm-created receipt direct specSlug is missing |
| 00539-us-539-fix-sdw-cleanup-resolve-pre-exis | 00539 | fix(sdw-cleanup): resolve pre-existing terminal runner/ship leftovers when run state files are absent |
| 00540-us-540-test-sdw-cleanup-add-durable-reg | 00540 | test(sdw-cleanup): add durable regression coverage for 00535 state-artifact classifiers |
| 00548-us-548-fix-sdw-cleanup-resolve-runner-e | 00548 | fix(sdw-cleanup): resolve runner evidenceFile through symlinks before disposable classification |
| 00549-us-549-fix-sdw-run-deduplicate-multi-ag | 00549 | fix(sdw-run): deduplicate multi-agent preflight binary probes, raise timeout, and retry transient ETIMEDOUT |
| 00547-us-547-test-sdw-cleanup-isolate-missing | 00547 | test(sdw-cleanup): isolate missing-run-state ship-pr log case and align 00540 AC2 with 00539 fallback |
| 00553-us-553-docs-sdw-run-correct-the-00549-v | 00553 | docs(sdw-run): correct the 00549 validation command naming the deleted tests/sdw_runner.test.cjs |
| 00550-us-550-test-remove-hardcoded-sdw-config | 00550 | test: remove hardcoded .sdw/config.json profile values from tests or add an opencode-agy-testing profile |
| 00546-us-546-prepare-skills-package-for-clean | 00546 | Prepare skills package for clean skills.sh visibility and audit pass |
| 00561-us-561-fix-sdw-config-sdw-project-sync | 00561 | fix(sdw-config,sdw-project): sync directory-structure template and preserve code spans in constitution router generation |
| 00564-us-564-chore-sdw-release-relocate-sdw-r | 00564 | chore(sdw-release): relocate sdw-release to .agents/skills/sdw-release/ with metadata.internal: true |
| 00566-us-566-chore-sdw-rules-skills-raise-ski | 00566 | chore(sdw-rules,skills): raise SKILL.md budget from 120 to 150 lines, byte and word caps unchanged |
| 00565-us-565-chore-skills-package-audit-and-f | 00565 | chore(skills,package): audit and fix skills frontmatter, metadata, and package.json conformance |
| 00571-us-571-feat-sdw-run-sdw-config-fully-ad | 00571 | feat(sdw-run,sdw-config): fully adapt the claude-code harness for llmConfig agent "claude" |
| 00572-us-572-feat-sdw-run-sdw-batch-reload-sd | 00572 | feat(sdw-run,sdw-batch): reload .sdw/config.json at each workflow step boundary |
| 00573-us-573-refactor-sdw-run-sdw-config-abst | 00573 | refactor(sdw-run,sdw-config): abstract agent runners behind pluggable base-class interface, one implementation per agent CLI |
| 00576-us-576-fix-sdw-run-include-exact-files | 00576 | fix(sdw-run): include Exact-files new paths in writeSetDeclarations and respect dependency order in dag_planner |
| 00580-us-580-fix-sdw-retro-check-antigravity | 00580 | fix(sdw-retro): check Antigravity transcript_full.jsonl directly before generic root scan |
| 00581-us-581-fix-sdw-run-handle-missing-evide | 00581 | fix(sdw-run): handle missing --evidence file when opencode judge/reviewer prints valid JSON to stdout |
| 00582-us-582-fix-sdw-ship-pr-skip-git-branch | 00582 | fix(sdw-ship-pr): skip git branch -D when local branch was already deleted by merge |
| 00583-us-583-fix-sdw-run-include-required-ris | 00583 | fix(sdw-run): include required riskEvidence.<INV> keys in generated task prompt evidence template |
| 00584-us-584-chore-ci-adopt-agentic-code-review | 00584 | chore(ci): adopt agentic-code-reviewers reusable review-remote.yml@release workflow |
| 00586-us-586-fix-sdw-spec-remove-stale-confor | 00586 | fix(sdw-spec): remove stale conformance validation command from spec 00580 |
| 00588-us-588-fix-sdw-spec-remove-stale-confor | 00588 | fix(sdw-spec): remove stale conformance validation command from spec 00581 |
| 00598-us-598-fix-sdw-run-exclude-untracked-pe | 00598 | fix(sdw-run): exclude untracked pending rows from index.specs.md in Step 6 delivery commit |
| 00596-us-596-fix-sdw-batch-skip-already-autho | 00596 | fix(sdw-batch): skip already-authored untracked specs in --loop issue discovery |
| 00595-us-595-fix-sdw-ship-pr-sdw-project-auto | 00595 | fix(sdw-ship-pr,sdw-project): automate or surface stale constitution area prose before Step 8 push |
| 00597-us-597-fix-sdw-spec-reduce-false-positi | 00597 | fix(sdw-spec): reduce false positives in validate_spec.cjs area-conflict heuristic |
| 00605-us-605-fix-sdw-batch-sdw-run-reconcile | 00605 | fix(sdw-batch,sdw-run): reconcile run-state terminal status with batch item status (00598 divergence) |
| 00608-us-608-fix-sdw-retro-finder-must-find-a | 00608 | fix(sdw-retro): finder must find active OpenCode session within entry budget |
| 00606-us-606-feat-sdw-retro-ingest-antigravit | 00606 | feat(sdw-retro): ingest Antigravity (agy) sqlite conversation transcripts |
| 00610-us-610-feat-sdw-retro-sdw-monitor-surfa | 00610 | feat(sdw-retro,sdw-monitor): surface missing monitor-event capture in batch retro |
| 00609-us-609-feat-sdw-batch-concurrent-sessio | 00609 | feat(sdw-batch): concurrent-session guard at batch/working-tree level |
| 00607-us-607-feat-sdw-watch-verify-cover-halt | 00607 | feat(sdw-watch-verify): cover halted-batch open PRs, not only merged PRs |
| 00600-us-600-feat-sdw-rules-adopt-missing-kar | 00600 | feat(sdw-rules): adopt missing Karpathy guidelines (reproduce-first, impossible-scenario handling, refactor baseline) |
| 00618-us-618-fix-sdw-watch-verify-auto-produc | 00618 | fix(sdw-watch-verify): --auto produced no probes or issues (collapse into sdw-batch); add deterministic runner anchor |
<!-- /sdw-constitution:managed -->
