# ✨ Spec-Driven Workflow (SDW) — Feature Showcase

> **Spec in, verified PR out: spec-driven development plus test-driven development with named gates, fences, scores, and review loops.**

---

## 🌟 Executive Summary

**Spec-Driven Workflow (SDW)** combines spec-driven development (SDD) and test-driven development (TDD) with professional guardrails that make AI-assisted development safe to release as production software. A spec-first contract fixes the acceptance criteria in one versioned file; implementation is fenced to those criteria and target files and proves itself with corroborated evidence; scored gates, review/fix loops with separation of duties, and fail-closed advancement decide whether work moves on. Every virtue below names the mechanism that earns it, and the final authority is an auditable trail from spec to merged pull request, not a superlative.

---

## ⚡ Core Value Proposition

| Virtue | Traditional agent frameworks | SDW mechanism that earns it |
|---|---|---|
| **Bounded context** | Monolithic prompts consume the window every turn | Tier 1 `SKILL.md` ≤ 120 lines (`sdw-rules` ≤ 80) plus three-tier progressive disclosure, enforced by `sdw-rules doctor` and tested token budgets |
| **Deterministic advancement** | Prompt suggestions decide when work is "done" | Empirical `Done when:` gates, build/test verification, a per-criterion score, and fail-closed verdicts |
| **Portable harness support** | Vendor-specific IDE bindings | Harness-agnostic Markdown + Node.js scripts; auto-detected adapter shapes (Antigravity, Cursor, Claude Code, OpenCode, Codex, CLI, dsh via `DSH_USER_AGENT_SUFFIX`), refreshed command shapes (`dsh headless`, `opencode run --auto -m <model>#<effort>`, `claude -p`, `agent -p --trust --force`, `agy -p --effort` with `--disable-slash-commands`, role-based `--mode`, `--print-timeout`, and effort-suffix omission), and portable `{projectRoot}` path tokens |
| **Lightweight runtime** | Heavy dependency trees | Zero runtime npm dependencies; Node.js 22.20+ standard library only, checked by `sdw-rules doctor` and the native suite |
| **Scored quality** | "Looks good to me" completions | A 0–10 judge score over ACs plus diff, `scoreMin` default 9/10; below it a feedback loop re-implements, and a missing verdict fails closed |
| **Constitution-ready** | Docs drift from shipped behavior | Generated constitution bundle with an automatic delivery-time `sdw-project update` hook, area-split current-state with a reconstructive fold, memory query-back, and fenced reverse-specs |
| **Flexible configuration** | Flags scattered across files | One schema-validated `.sdw/config.json` for named LLM profiles (`activeProfile` selecting `default`, `opencode-cheaper`, `opencode-max`, or `antigravity`, plus custom profiles such as `opencode-power`), per-role models, efforts, and optional agents, judge mode and thresholds, SCM provider, branching presets and lanes, execution modes, and feature toggles |
| **Explicit fast path** | Speedups that skip checks silently | `--turbo` opt-in with a 15-AC / 6-file size guardrail, retained evidence gate, PR disclosure, and no waiver of tests, security, or Step 8 gates |
| **Config schema audit** | Undocumented keys | Grouped contract: autonomy dials (`autoShip`, `autoMerge`, `push`, fast cleanup), named `profiles` (`default`, `opencode-cheaper`, `opencode-max`, `antigravity`, plus custom profiles such as `opencode-power`) with top-level `activeProfile` selector, eight-role `llmConfig` routing (the orchestrator is the current host agent, not a configured role), and optional per-role `agent` routing under `enableMultiAgent` with `availableModels` validation, judge/review modes and timeouts, verification gates and test segregation, pre-PR discovery obligations, retro follow-up policy, 17-adapter harness auto-detection, portable tokens, convergence preemption budget |
| **Configurable subagents** | One prompt for every role | One fresh context-fenced worker per task, ≤ 10 memory hints at dispatch and authoring, judge/reviewer bundles fenced to criteria and diff, per-role model and effort routing, and on-disk state/artifacts/evidence that keep orchestrator context lean |
| **DAG decomposition** | A flat to-do list | Criteria-count classifier with unit caps and split-required proposals, test-before-implementation wave/dependency structure, fenced per-task dispatch, and one checkpoint commit per accepted task |
| **Delegated review** | Authors approve their own work | `sdw-code-review` as sole review authority, a fresh-context reviewer, a separate fixer with re-audit and same-class sweep, bounded rounds with ceiling-exhaustion recovery, CI agentic review, and the local review dry run |
| **Ship, converge, retro** | Manual PR chores | Gated idempotent shipping with observed-merge recording, thread convergence that pushes fixes before resolving and never self-approves, and evidence-bound retrospectives routing candidates to specs, memory, or operator edits |
| **Two-layer specs** | Two documents that drift | Human prose in Part 1 and an executor brief in Part 2 of one file, single-sourced criteria, dual-area scaffolding on new and import, format-aware fail-closed validation that leaves legacy specs unchanged, and Areas 1/2 as constitution fold sources |
| **Front door & disciplines** | Hidden tooling | `sdw-router` intent routing with clarification gate and pass-through, `sdw-rules doctor`, `audit-spec`, `log-trap`, three-tier disclosure as tested token efficiency, and `npx skills` project/global install with `sdw-config`/`sdw-doctor` lifecycle |
| **Crash-safe execution** | Lost progress on interruption | Resumable run state with checkpoint commits and tags, command-mode DAG execution, standalone review, and a fault-injection-proven native test suite |
| **Self-improvement** | Lessons lost between runs | Dogfooded spec runs upgrade `skills/` through the same gates; retro candidates and memory records feed authoring/dispatch under operator decisions; durable regression tests in the top-level product validation suite plus constitution refresh make each retained lesson permanent, while change-scoped spec conformance tests under `tests/conformance/{specSlug}/` are promoted into that suite or retired at delivery |

---

## 🚀 Implemented Capabilities & Subsystems

### 1. 🧭 `sdw-router` — Intelligent Autoload & Intent Traffic Controller

*The lightweight front door for every developer session, routing prompts with surgical precision.*

- **Ultra-Lean Context Footprint:** Tier 1 `SKILL.md` stays strictly under 120 lines, activating instantly upon session intake with zero prompt bloat.
- **Dual-Location Discovery:** Automatically discovers available skills in both active development environments (`skills/`) and portable consumer installations (`.agents/skills/`).
- **Intent-Driven Dispatch:** High-precision semantic keyword mapping analyzes user intent and routes execution seamlessly to `sdw-config`, `sdw-spec`, or `sdw-run`.
- **Active-Work SCM Issue Routing:** While an `sdw-run` or `sdw-batch` is active with SCM configured and authenticated, spec/issue authoring defaults to a remote SCM issue using the shared two-layer issue body in the canonical format (full title as H1, human prose, `## Implementation Plan`) and leaves the working tree byte-identical (no local spec, registry row, or branch change). When SCM is unconfigured or unauthenticated, authoring falls back to a local sdw-spec specification with a one-line notice naming the reason and starts no interactive login; with no active run or batch, routing is unchanged (issue wording to SCM in canonical format, spec wording to a local specification).
- **Direct Invocation Support:** Honors explicit invocations (`/sdw-*`, `@sdw-*`) immediately with priority over heuristic scoring.
- **Tied-Confidence Disambiguation:** When prompts contain conflicting or equally weighted terms, the router initiates a structured clarification gate with pre-computed options and a recommended default.
- **Passive Non-Interference:** Generic coding prompts (e.g. styling, refactorings, script tweaks) pass through cleanly without interception.
- **Built-In Doctor Audit:** Self-diagnostic health checks detect missing skill directories, unreadable `SKILL.md` files, or broken references with actionable resolution errors.

---

### 2. 📋 `sdw-spec` — Enterprise Specification Lifecycle Engine

*From back-of-the-napkin ideas to crystal-clear, machine-executable specifications.*

- **EARS Acceptance Criteria Standard:** Enforces Easy Approach to Requirements Syntax (EARS) patterns (*Ubiquitous, Event-driven, State-driven, Optional-feature, Unwanted-behavior*) for bulletproof criteria.
- **Free-Text Spec Synthesis (`new`):** Transforms conversational human requirements into canonical, structured specifications with sequential 5-digit local numbering (`NNNNN-{slug}.md`) that skips on-disk derived SCM prefixes; SCM imports derive deterministic numeric prefixes from `(source, provider id)`, widening past five digits when needed and failing closed on duplicate-prefix collisions.
- **Remote SCM Issue Creation (`issue create`):** Creates only a remote GitHub issue or Azure DevOps work item via the provider `createWorkItem` contract, rendering and validating the shared canonical issue body (full title as H1, human prose, `## Implementation Plan`) before any provider call and returning normalized coordinates (`id`, `title`, `url`, `state`); no local specification, registry row, or working-tree change is written.
- **Unified SCM Tracker Importer (`import`):** Directly pulls issues and work items from GitHub Issues and Azure DevOps Boards via an agnostic SCM provider contract, scaffolding an `## Invariants & Edge Cases` section in each imported spec; retro candidates' optional `invariantsTouched` and `knownConsumers` hints are lifted by `sdw-spec import` into that `Invariants & Edge Cases` section.
- **Central PRD Registry (`index.specs.md`):** Maintains a synchronized ledger of all project specifications, tracking lifecycle status (`pending`, `completed`, `archived`) and validation health.
- **Spec Header Status:** Every spec carries an authoring status (`draft`, `awaiting-approval`, `ready-to-implement`, `implemented`, `abandoned`) enforced by the validator and moved through `status` with a transition map.
- **Round-Based Grilling (`grilling.md`):** Optional interview that asks the whole frontier of questions whose prerequisites are settled, never ahead of them, and stops when no assumption is left unstated.
- **Focus & Split Rule:** One feature per spec by default; multi-domain drafts prompt a split by feature before behaviour criteria are written.
- **Automated Validation Gates (`validate`):** Authoring-mode validator enforces YAML frontmatter, strict section hierarchy, and negative failure scenario requirements. For imported (`github`/`azure-devops`) specs still being authored (`draft`/`awaiting-approval`) whose Description or acceptance criteria signal persisted state, shared files, or cross-skill contracts, it also requires a non-empty `## Invariants & Edge Cases` section covering producers, consumers, ordering keys, legacy data, and multi-attempt/failure-after-success sequences where applicable, or explicit `n/a because <reason>`; compat mode, local specs, and approved/implemented history are outside this gate. Once such a spec labels testable bullets under `### Negative scenarios` or `## Invariants & Edge Cases` with deterministic ids (`NS1`…, `INV1`… in document order), every labeled bullet must reference an `AC<n>` or carry `waived because <reason>` (or `n/a because <reason>`), otherwise validation fails closed with `negative-unmapped` / `invariant-unmapped` naming the bullet; unlabeled specs and frozen history stay valid.
- **Live State Reconciliation (`sync`):** Automatically reconciles `index.specs.md` with active on-disk specifications and orchestrator run states.
- **Lifecycle Archiving (`archive`):** Safely retires completed specifications while guarding against unauthorized execution of legacy features.

---

### 3. 🎯 `sdw-run` — Autonomous End-to-End Delivery Orchestrator

*Coordinating autonomous agent pipelines from initial spec ingestion to verified delivery git commits and pull requests.*

- **8-Stage Autonomous Pipeline:**
  1. **Spec Ingestion & Agentic Derivation:** Translates human requirements into agent-ready specifications (auto-skips if already formatted).
  2. **Grilling Round & Gap Elimination:** Exhaustively walks decision trees for input bounds, failure recovery, and state persistence, querying the user only when ambiguous decision gaps arise. Consults `sdw-memory` constitution and history hints read-only for a non-blocking already-satisfied advisory.
  3. **Complexity Analysis & DAG Task Decomposition:** Evaluates touchpoints (CLI, state, VCS, PR, UI) to generate Directed Acyclic Graph execution units and records resolved `execMode` (`sequential` or `parallel`), wave `levels`, and per-task `parallelizable` flags. `enableParallelDAG` (boolean, default `false`) opts into parallel Step 4 dispatch; `parallelDagMinAcs` (integer, default `6`) is the small-work threshold below which the planner skips parallel calculation and records `execMode: sequential` with reason `small-work`. Co-dispatchable wave tasks must have pairwise disjoint `targetFiles` and `coveredAcs`, no dependency between them, no shared generated/index file, and are never a test/implementation pair.
  4. **Subagent Dispatch & Evidence Gate:** Dispatches exactly one DAG task at a time by default. `subagent` mode (default) emits a self-sufficient brief per task — verbatim criteria, mapped risk obligations (negative scenarios and invariants linked to the covered ACs, in implementation, test-author, and turbo prompts), scope fence, prohibitions, dependency context, honest evidence template, report contract — and the host agent runs one worker per envelope; `command` mode runs a configured subprocess per task. With opt-in parallel DAG dispatch and worktrees effective, `task next` emits one envelope per independent ready wave task, each bound to its own worktree, records the active-task set, and `task finish` accepts any active wave task with serialized cherry-pick integration plus checkpoint tagging one task at a time in finish-invocation order; a conflict halts with exit 1, preserves the worktree, and writes no checkpoint. `task next` / `task finish` / `task abandon` enforce ordering and single-flight execution, evidence carries a required `status` and, for tasks with mapped risks, a resolvable project-relative `riskEvidence` pointer per mapped risk id (full and turbo alike; missing or unresolvable pointers reject before any checkpoint commit, naming the uncovered ids, and resubmission after adding the pointer succeeds), corroboration is anchored to a hash baseline captured at dispatch, and build/test gates run once every task is accepted: workers run focused checks for touched files only, during-run gates select the affected tests for the changed delta under the resolved `verification.testScope` (absent `testScope` resolves to `affected` with an announcement, and `sdw-run --full-tests` forces the full suite at Step 4 with the override locked in run state), while the Step 8 ship gate always runs the full suite. Implement and review-fix briefs inline a bounded, provenance-labeled `## Project context (sdw-memory)` section from constitution/history hints (omitted when neither source yields hints).
  5. **LLM-Judge Conformance Scoring (0–10):** Delegates scoring to an LLM judge fenced to the acceptance criteria, the specification's mapped invariants and negative scenarios, plus the generated diff (never transcripts; no enriched `sdw-memory` context). Per-criterion verdicts drive `round(verified / total * 10)`; when mapped risks exist the verdict must also carry a per-risk verdict with evidence for every risk id; `scoring.judgeCriticity` selects permissive, strict, or perfectionist review; the judge runs through `scoring.judgeCommand` or the current agent model via `score submit`. Fails closed on zero criteria, an unavailable judge, a malformed verdict, or a mapped risk without a verdict, and triggers the re-implementation loop below `scoreMin`.
  6. **Delivery Commit Quality Guard:** Refuses delivery commits if Step 4 is incomplete, any task unaccepted, or any gate failed. Stages and creates structured delivery git commits (`feat(...)`).
  7. **Automated SCM Code Review Loop:** Inspects committed diffs for forbidden scripts, credential leaks, active debugger statements, and unresolved TODOs, applying auto-fixes iteratively. Injects active `sdw-memory` traps into reviewer and fixer briefs; delegated `sdw-fixer` remediation consults constitution, history, and defect-class knowledge through `sdw-memory`. The reviewer brief lists mapped invariants and negative scenarios beside the acceptance criteria, requires reporting any mismatch with the implementation or tests as a finding, and a passed report must carry a verified `riskChecks` entry per mapped risk; when the specification removes or renames a config role, key, or CLI token, the brief also requires a repository-wide retired-token search across `skills/`, docs, and `tests/` reported in the reviewer evidence.
  8. **PR Packaging & Remote Publishing:** Compiles PR payloads, targets `branching.integrationBranch`, updates the specification index to `completed`, and pushes delivery branches to remote origins. During convergence, the delegated fixer queries and records `sdw-memory` learnings, and memory reconciliation forgets only traps listed as fixed with passing run evidence.
- **Task Dispatch Subcommands (`task next`, `task finish`, `task abandon`):** Enforces exactly one in-flight task by default and an active-task set for an opt-in parallel wave, renders a complete worker brief per dispatch, rejects out-of-order completion, releases a lost worker's task back to the queue with a recorded reason, and corroborates changes against a hash baseline captured at dispatch so inherited edits never count. When parallel DAG dispatch cannot run, it falls back sequentially with a named reason (`small-work`, `sandbox`, `turbo`, `no-worktrees`, `no-git`, or dispatch-time `worktree-creation-failed`) on the run/dry-run console, `dag preview` text and `--json`, the Step 3 artifact, `status`, and the next dispatch output; preview/dry-run/Step 3 predate worktree creation, so `worktree-creation-failed` is reported at dispatch and `status` once recorded. `resume` preserves the recorded parallel setting and re-emits every in-flight envelope, and `status` and `dag preview` report the active task set and resolved `execMode`/`fallbackReason`. `parallelDagMinAcs` defaults to 6, and `sdw-config check` rejects non-boolean `enableParallelDAG` or non-integer/negative `parallelDagMinAcs` values naming the key.
- **Externalized Prompt Templates (00127):** Static dispatch prompt texts live as section fragments under `skills/sdw-run/templates/*.md`, loaded at render time by `scripts/prompt_templates.cjs` (fail closed on a missing template, no embedded fallback, no consumer override); builders keep conditionals, loops, and section ordering in code, and rendered prompts stay byte-identical to the pre-refactor inline texts (hash-pinned regression test). The split-judge completion protocol lives in `skills/sdw-run/references/split_judge_protocol.md`, loaded on demand only when a judge diff is truncated, behind a stub in `orchestrator_protocol.md`.
- **Role Capability Briefs (00174):** A single role brief catalog at `skills/sdw-run/references/role_briefs.md` is keyed by role id for all ten dispatched roles, each brief at most ten lines. Every dispatched prompt opens with its role brief at the top, before the worker environment and scope sections; the dispatch identity block renders the resolved provider, model, effective effort, and harness, and states the deviation when effective effort differs from the requested effort. Effective effort clamps through `harness.effortVariants`, a map of canonical model IDs to the efforts the model or harness supports (`default` is never clamped; unknown models stay unchanged).
- **Invariant Sweep & Adversarial Briefs:** Implementation briefs require a mandatory pre-coding invariant sweep (producers/consumers repo-wide including other skills, sibling writers of shared state, ordering metadata; a differential/corpus check when general inference, mapping, parsing, or classification logic changes) and evidence summaries listing invariants considered and sibling writers checked. When a specification removes or renames a config role, key, or CLI token, implementation and reviewer briefs additionally require a repository-wide retired-token search across `skills/`, docs, and `tests/`, reported in the worker evidence `summary` or reviewer evidence. Test-author briefs require adversarial sequence tests for stateful specs (multi-attempt, failure-after-completion, read-only inputs, legacy records) with negative tests pinning the exact expected fallback value. Fixer briefs require a post-fix re-audit of the producers and consumers of every changed field/behavior, scoped to the fix delta, regression tests per finding, and an evidence summary stating which neighboring writers/consumers were re-checked.
- **Run State Isolation & Resumption:** Persists active run state in `.sdw/state/{runId}.state.json`, enabling seamless pauses, status inspections, and one-click resumption from interrupted steps.
- **Configurable Feature Branches & Task Worktrees:** Opt-in branch and worktree isolation (`useFeatureBranches: false`, `useWorktrees: false`). Names feature branches `{branching.featurePrefix}{specSlug}`, starts them from `branching.workBranch` when it is a distinct lane (checked-out branch for the trunk fallback), optionally fetches and fast-forwards the work lane first, tolerates dirty trees, reuses existing branches safely, records the resolved `branching` lanes in run state, dispatches multi-task DAGs into isolated git worktrees (`.sdw/worktrees/{runId}/{taskId}` on branch `task/{runId}/{taskId}`), integrates worktree changes via linear cherry-pick, safely removes the created worktree and branch (also cleaning up partially created worktrees on failure), and supports runtime CLI overrides (`--no-worktrees`, `--no-feature-branch`). Worktrees apply to `command` mode when `useWorktrees` is enabled and to opt-in parallel-DAG subagent dispatch when a `parallel-dag` worktree decision is effective; sequential subagent dispatch uses the primary tree.
- **Branching Strategy Presets & Post-Merge Sync:** `branching.strategy` presets (`trunk`, `github`, `develop`, `gitflow`, `gitlab`) resolve a work lane and an integration lane, with explicit key overrides. `sdw-ship-pr` bases the pull request on `branching.integrationBranch` and, after an observed merge, fast-forwards the work lane to the integration lane (`branching.syncWorkBranchAfterMerge`), optionally pushes it (`branching.pushSyncedWorkBranch`), and records `branchingSync` in run state; a dirty tree or a diverged lane is reported as `blocked` without moving branches or failing the delivery.
- **Plan-Only Dry Run & Sandboxed Execution:** `--dry-run` validates the specification and prints the plan without creating state, artifacts, branches, or clones. `--sandbox` executes the entire 8-step pipeline against an isolated shallow single-branch `git clone` of `HEAD` (`{sandboxDir}/{runId}/repo`, branch `sdw-sandbox/{runId}`, `origin` removed). `sandboxDir` is configurable in `.sdw/config.json` (default `{projectRoot}/.sdw/sandbox`, tokens `{projectRoot}`, `{skillsRoot}`, `{temp}`); a custom value must resolve outside the project root. It forces push and SCM delivery off, prints absolute sandbox paths for subagents, and refreshes a step/task/gate/commit report (`sandbox report`). Creation halts when the resolved target already exists (run `sandbox clean --run-id` first), and `sandbox clean` also removes orphaned targets left by an interrupted creation. Cleanup is explicit via `sandbox clean`, which deletes the clone and keeps the report. `sandbox promote --run-id <id>` fails closed on unknown/cleaned runs, incomplete clone verdicts, dirty or detached real trees, non-ancestor bases, excluded paths, and divergent local `sdw-sandbox/{runId}` branches; eligible runs fetch and merge `sdw-sandbox/{runId}` into `<featurePrefix><slug>`, then re-run verification gates, the Step 5 judge, and Step 7 review on the merged delta, recording `pending-eval` until all pass and `ship-ready` (`status: promoted`) on success. When a promote records `ship-ready` (per run in multi-promote), an interactive promote (`--interactive` or a TTY stdin, never with `--unattended`) asks `Remove the sandbox clone for run "<runId>" now? [y/N] (default: no)`; only `y`/`yes` removes the clone like `sandbox clean` (metadata/report retained), any other answer keeps it and prints the exact `sandbox clean --run-id <runId>` follow-up. Non-interactive promotes never prompt, keep the clone, and print that follow-up. A refused, conflicted, or `pending-eval` promotion never offers removal. Re-promoting `pending-eval` resumes evaluation without re-merging; promotion never pushes, opens a pull request, or copies clone run state.
- **Fault Injection Gate (opt-in Step 4 substep and standalone CLI):** `node skills/sdw-run/scripts/fault_injection.cjs [--root <dir>] [--faults <catalog.json>] [--json]` deliberately breaks one behavior per fault in an isolated copy (original tree never mutated, SHA-256-verified restoration) and requires the named test command to fail with a named failing test; exit `0` = all faults detected, `1` = at least one undetected (requirement named unverified), `2` = invalid fault or isolation failure (fail closed, no mutations). The isolated copy exposes the project's `node_modules` read-only through a symlink (junction on Windows) and unlinks it before cleanup, so the original tree stays untouched while module-resolution failures remain undetected. Projects opt in to the Step 4 substep with `verification.faultInjectionEnabled` (boolean, default `false`) and optionally `verification.faultInjectionCatalog` (default `.sdw/faults.json`): after the Step 4 test gate passes, the substep records `gates.faultInjection` plus the `{slug}-step-4-fault-injection.json` artifact and fails closed with `blockedGate: faultInjection` on undetected or invalid faults. This repo's dogfood catalog at `.sdw/faults.json` seeds faults in its own critical gates. It is a lean successor to archived spec 00018 (**not** a revival: no verifier agent, scratch-worktree lifecycle, `audit` command, or ship-blocking verdicts, because the Step 5 verdict plus Step 7 review already cover that ground).

---

### 4. ⚙️ `sdw-config` — Workspace Configuration & Governance

*Zero-config defaults paired with enterprise-grade customization.*

- **Automated Workspace Scaffolding (`init`):** Bootstraps consumer repositories with canonical `.sdw/` directory trees, baseline `config.json`, and directory documentation.
- **Optional Session-Start Routing:** The recommended order after `sdw-config init` is the optional `autoload-plan` step (read-only; `autoload-apply` runs only after explicit confirmation of the target harness instruction file), then `sdw-doctor check`; skipping the optional autoload step is supported, with the manual fallback in `consumer_agents_setup.md`.
- **Schema-Synced Defaults (`sync`):** Adds every absent schema-defaulted key to `config.json` while preserving every existing value, and refuses to overwrite a `config.json` that is not a JSON object.
- **Dynamic Token Resolution (`parse`):** Seamlessly substitutes environment tokens (such as `{projectRoot}`) across paths on Windows and POSIX systems.
- **JSON Schema Validation Gate (`check`):** Validates workspace configuration against `config.schema.json` to prevent invalid configurations from halting agent workflows.
- **Config Reference Example Validation:** A durable product test extracts every fenced JSON configuration example from `skills/sdw-config/references/config_spec.md` and `skills/sdw-config/references/llm_config_migration.md` and validates role keys against the active `LLM_ROLES` list and schema copy, so a stale role key such as `orch` in either reference doc fails the product test suite.
- **Canonical Model Validation (`check --models`):** Validates schema shape for every profile under `profiles` (`default`, `opencode-cheaper`, `opencode-max`, `antigravity`, plus custom profiles such as `opencode-power`), requires `activeProfile` (default `"default"`) to exist in `profiles`, and verifies every non-`current` model ID in the active profile plus explicit `llmConfig` overrides against a catalog resolved from `--models`, `availableModels`, or the host CLI (`agy models` / `opencode models`, preferring `agy models` under Antigravity); inactive profiles skip catalog checks and `current` inherits the host model. The `opencode-cheaper` recipe uses `opencode-go/beam-contributor`/`high` with `opencode-go/subq-savant-1.5` for judge and refine; the `opencode-max` recipe uses `opencode-go/muse-ember-1.1`, `opencode-go/deepseek-v4.1-flash`, and `opencode-go/hy4-flash` at their pinned efforts, .
- **Extensible Governance & SCM Provider Selection:** Centralizes scoring thresholds (`scoreMin`), remote code review flags (`scmCodeReviewEnabled`), branch push behaviors (`pushDelivery`), feature branches (`useFeatureBranches`), task worktrees (`useWorktrees`), parallel DAG dispatch (`enableParallelDAG`, default `false`; `parallelDagMinAcs`, default `6`), branching strategy presets and lanes (`branching`), security checks (`securityChecksEnabled`), and explicit SCM provider routing (`scmProvider`: `none` | `ado` | `github`) with fail-safe disable modes and CLI capability verification in `check`; `check` rejects a non-boolean `enableParallelDAG` and a non-integer or negative `parallelDagMinAcs`, naming the key.

---

### 5. 📏 `sdw-rules` — Shared Behavioral Rules, Simplicity & Anti-Overengineering

*Canonical engineering discipline codifying simplicity first, surgical scope enclosure, and anti-regression traps.*

- **Ultra-Lean Context Budget:** Compact Tier 1 `SKILL.md` (≤ 80 lines) codifies the core directives with an announcement banner and zero prompt bloat.
- **Think & Ask Before Acting:** Prohibits silent scope expansion. When architectural opportunities arise, halts and presents an interactive clarification gate (`ask_question`), defaulting to minimal scope.
- **Plan-Before-Change Protocol:** In free-form chat, analysis, opinions, and ambiguous requests default to read-only investigation → a short plan with options, tradeoffs, and a recommendation → explicit confirmation before any file change. Read-only questions need no permission; destructive actions require confirmation unless explicitly ordered.
- **Unattended Execution Mode:** Explicitly invoked skills and commands (orchestrator runs, shipping, reviews) execute their own contract without per-step confirmation, while uncovered destructive steps still stop for approval.
- **Explicit Authorization:** A specification is a document, not an order. Registration, approval, or existence never authorizes implementation; only an explicit user instruction does.
- **Simplicity First (YAGNI):** Enforces writing minimum code required to satisfy ACs. Explicitly rejects speculative abstractions, complex class registries, and unused helper modules.
- **Surgical Diff Hygiene:** Restricts modifications strictly to files and lines required by the current task, prohibiting adjacent reformatting or unnecessary refactoring.
- **Empirical Goal-Driven Verification:** Directs multi-step tasks to define clear, verifiable success criteria and tests before declaring completion.
- **Deterministic Compliance Doctor (`doctor`):** Audits installed skills for context line budgets (≤ 120 lines), requires every skill except `sdw-rules` to reference it, and rejects root harness document tokens (`AGENTS.md`, `README.md`, `GLOSSARY.md`, `FEATURES.md`) in `skills/*/SKILL.md` (product-skill purity).
- **Skill Audit (`audit-skills`):** Inventories every skill's `SKILL.md`, references, templates, and scripts (lines/bytes/words) with a pass/fail verdict against configured budgets, reports semantic duplication with file:line locations, canonical-owner candidates, and a required action (`deduplicate` or allowlisted `keep-intentionally` with reason), and fails any skill missing explicit intent, ordered steps, Done-when gates, exact commands, prohibitions, or negative scenarios. Canonical owners and budgets are documented in `skills/sdw-rules/references/skill_source_of_truth.md`; regression coverage lives in `tests/sdw_skills_audit.test.cjs`.
- **Specification Scope Auditor (`audit-spec`):** Scans specifications for speculative scope creep markers, composite ACs, or missing Out of Scope boundaries.
- **Anti-Regression Trap Log (`log-trap`):** Records verified friction and overengineering lessons through `sdw-memory` (vault first, local trap table as fallback) at project scope to prevent repeating mistakes.

---

### 6. 🚢 `sdw-ship-pr` — Standalone Delivery, SCM Submission & Review Convergence

*End-to-end PR shipping, pre-PR requirement checks, remote publishing, and automated review convergence.*

- **Standalone & Delegated Invocation:** Directly invokable standalone (`node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` / `/sdw-ship-pr`) with dedicated subcommands (`ship`, `list-threads`, `resolve-thread`, `check-status`), or delegated by `sdw-run` Step 8.
- **Pre-PR Quality Verification Gates:** Evaluates `prePrInstructions`, `prePrCommand`, `requiredBuild`, `runAllTests`, and `securityChecksEnabled` from `.sdw/config.json`.
- **Remote Branch Publishing:** Synchronizes the active branch to remote origin (`pushDelivery: true` or `--push`).
- **Unified SCM PR Creation & Idempotency:** Agnostically creates or reuses open PRs for GitHub and Azure DevOps, or cleanly bypasses remote submission when `scmProvider: "none"`.
- **Spec-Derived Delivery Summary:** Generated pull request bodies (when no explicit `--body` is supplied) render a `## Delivery summary` section between `## Summary` and `## Commits`, derived deterministically from the specification: the `### Goal` prose limited to the first two sentences, up to five `### User-visible change` bullets, the acceptance-criteria count with a compact list or contiguous range, the resolved tracker item id, and split-child provenance naming the parent specification and delivered parent acceptance-criteria range. The section is bounded to at most 12 lines and 800 characters; absent or unreadable specifications and missing sections are omitted without leaving an empty heading, and an explicit body is preserved verbatim apart from the closing keyword and turbo disclosure.
- **Cooperative & Proactive Review Convergence:** Enforces a strict 8-step lifecycle (wait review/CI finish → check active threads → fetch all → cooperative defect class fix across sibling files → test verification → commit → push → close related threads). The fix sweep is bounded to the same function/area and defect class: in-fence gaps get regression tests, out-of-fence suspicions are summary notes only, and shapes-considered are listed in the evidence summary.
- **Push-Before-Resolve Mandate & Resolution Comment Contract:** Guarantees threads are never closed before the fix commit is pushed to the remote tracking branch. Posts a structured resolution reply comment citing the commit SHA, defect class, and fix summary.
- **Zero-Mutation Dry-Run Simulation:** Simulates pre-PR checks, branch push, PR creation, and review polling without remote mutations when `--dry-run` is active.
- **Opt-In Settle-Gated Merge:** `--merge` / `--allow-merge` waits for the provider checks to reach terminal states (`--merge-settle-timeout`, default `30s`), prefers GitHub auto-merge (`gh pr merge --auto`), and records success only on an observed `MERGED`. A refused, unsettled, or unobserved merge records `awaiting_merge` (`success: false`) instead of an unqualified delivered verdict.
- **Integration-Lane PR Base & Post-Merge Synchronization:** Resolves the pull request base from `branching.integrationBranch` (explicit `--base` and the legacy fallbacks keep lower priority). When the PR reaches `MERGED` and `branching.syncWorkBranchAfterMerge` is true, it switches to the work lane, fast-forwards it to the integration lane (same-lane uses `origin/<integration>`, cross-lane fetches `<integration>:<integration>`), pushes it when `branching.pushSyncedWorkBranch` is true, and records `branchingSync` (`status`, `reason`, branches, timestamp) in run state. A dirty tree or a non-fast-forward blocks the sync, restores the original branch, and never fails the delivery.
- **Default Fixer Delegation:** When `reviewFixCommand` is unset, active review threads are converted into one findings batch and delegated to `sdw-fixer`; an honest no-op keeps the round at `review_pending` instead of claiming a fix.

---

### 7. 🔒 `sdw-security-checks` — Configurable Pre-Commit Secrets & Leak Gate

*Deterministic, zero-dependency secret detection and leak prevention guarding against credential leaks before git commits.*

- **Zero External Runtime Dependencies:** Pure Node.js 22.20+ standard library regex scanner over git inventories; no `ripgrep` or external binary required.
- **Configurable Workflow Gate (`securityChecksEnabled`, default `false`):** Opt-in via `.sdw/config.json`. When enabled, enforces pre-commit inspections at delivery commit (Step 6) and review-fix commit (Step 7), and `sdw-ship-pr` runs the privacy/secret gate over the branch range, commit metadata, branch name, and PR title/body before push and PR creation/update; public repositories apply stricter blocking for personal identifiers, absolute local paths, and PII without separate configuration.
- **Confidence Model & Fail-Closed Semantics:** HIGH findings (API keys, AWS credentials, Slack tokens, private keys, database passwords, `.env` files) block commits; MEDIUM findings warn; scanner failures fail closed.
- **Redacted Audit Reporting:** Findings report file path, line number, pattern type, and severity without exposing raw secret values in output or logs.
- **Suppression & Bypass Pragma:** False-positive suppression via `# pragma: allowlist secret` and auditable operator bypass via `--skip-security` recorded in run state.

---

### 8. 🛡️ Orchestrator Refinement & Pre-PR Quality Gates

*Consolidated technical planning and ironclad repository-level quality gates before PR publication.*

- **Refinement Phase (Grilling + Technical Planning):** Step 2 merges adversarial decision gap analysis with constructive technical planning, producing a structured technical blueprint (`targetFiles`, `architecturalApproach`, `testPlan`) directly ingested by Step 3 DAG generation. Target files resolve only from files the specification names or declares new, or from a known real-file bucket whose every file exists; no path is synthesized from the slug.
- **Second Pass Refinement (`--second-pass`):** A delivered specification can be re-run to audit each acceptance criterion against the delivered code, tests, configuration, and documentation, implement what is missing or drifted, then simplify inside the same scope. It always writes `{slug}-refine.md`, commits as `refine({slug}): second pass refinement` only when files changed, and reaches Step 8 only when that commit exists.
- **Turbo Short Path (`sdw-run --turbo`):** An explicit per-run waiver of DAG decomposition (Step 3), judge scoring (Step 5), and local code review (Step 7) for quick fixes, with the full eight-step path remaining the default. A configurable size guardrail (`turboGuardrailMaxAcs` default 15 acceptance criteria, `turboGuardrailMaxTargetFiles` default 6 resolved target files), Step 2-lite gap auto-resolution, and a deterministic evidence-completeness gate (every criterion mapped to an existing file pointer, and every mapped risk mapped in `riskEvidence` to a resolvable project-relative pointer) replace the skipped checks at near-zero cost; tests, security, delivery commit, and the Step 8 PR fix/converge loop run unchanged, and the PR body discloses that review is delegated to CI. `sdw-batch` selects per item with the `turboBatch` config (`auto` by size, `on`, `off`) plus a batch `--turbo` override, snapshots the resolved guardrail limits into the batch manifest at creation (resume ignores mid-batch config edits; legacy manifests resume on the 15 / 6 defaults), records the applied limits in each item's `modeDecision` and in run state beside the AC and target-file counts, and records forced exceedances as bypassed warnings instead of a refusal.
- **Configurable Pre-PR Quality Gates (`requiredBuild`, `runAllTests`):** Opt-in build verification (`verification.buildCommand`, default `npm run build`) and full test execution pass (`verification.testCommand`, default `npm test`) executed as mandatory prerequisites in Step 8 before remote push or PR creation. Step 4 records its test-gate result in `.sdw/state/{specSlug}.gate-record.json` keyed by a hash of HEAD plus the full non-ignored tree (including untracked test files); the Step 8 local test gate in `sdw-run` and `sdw-ship-pr` skips the rerun only on a passing record for the identical tree and reruns fail-closed on every mismatch, missing, corrupt, or non-passing record, while CI keeps running the suite as the independent final gate. Two suites keep that cost proportional to durable contracts: tests still valid after rewriting the implementation without changing the external contract belong in the top-level product validation suite (`tests/`), and change-scoped spec conformance tests belong under `tests/conformance/{specSlug}/`, run by the Step 4 `gates.conformance` gate and the Step 8 `conformance`/`conformance-disposition` pre-PR gates, and dispositioned (promoted or retired) before Step 8 passes; specs declare durable tests top-level and conformance-only tests under `tests/conformance/{specSlug}/`.
- **Automated Surgical Fix Loop:** Autonomous remediation loop (up to 3 iterations) resolving build or test regressions with mandatory pre-commit secret leak checks before each fix commit.
- **Project Pre-PR Lifecycle Hook:** Support for project-specific instructions (`prePrInstructions`) and automation commands (`prePrCommand`) for semantic version bumping, changelog updates, and documentation synchronization.

---

### 9. 📜 Human-Auditable Step Artifacts Persistence

*Deterministic side-effect persistence capturing intermediate reasoning, task graphs, and verification evidence.*

- **Human-Auditable Evidence:** Steps 2, 3, 5, and 7 automatically persist structured Markdown artifacts under `.sdw/state/{slug}/{runId}/`, providing transparency without altering pipeline execution semantics.
- **Step 2 (Refinement Artifact `{slug}-step-2.md`):** Records detected decision gaps, resolutions applied per gap, the decision tree walk summary, and the full refined specification snapshot.
- **Step 3 (DAG Generation Artifact `{slug}-step-3.md`):** Documents complexity analysis, task decomposition (dependencies, covered acceptance criteria, target files), and context-fenced task prompts.
- **Step 5 (Scoring Artifact `{slug}-step-5.md`):** Summarizes implementation touched files, quantitative conformance score breakdown, verified criteria table, failing criteria table, and evaluator feedback.
- **Step 7 (Delegated Review Artifact `{slug}-step-7.md`):** The `sdw-code-review` Markdown fix-plan report (header, findings table, detailed findings, executable fix plan) written via `--report`.
- **State Linkage & Best-Effort Resilience:** The run state records `artifactsDir` and per-step `artifact` paths. Failures in artifact generation log warnings and record errors without halting delivery execution.

---

### 10. 🧪 Battle-Tested Quality & Zero-Flake Test Suite

*Empirical gates backed by the `node:test` native suite and fault-injection probes.*

- **Native Node.js Test Runner:** Built with `node:test` and `node:assert/strict` — zero third-party testing frameworks required.
- **336 Comprehensive Test Scenarios:**
  - `sdw_code_review.test.cjs`: Standalone execution, base auto-detection, report generation, surgical auto-fix, dry-run simulation, orchestrator delegation, router registration, and fail-closed negatives.
  - `sdw_config.test.cjs`: Configuration parsing, schema validation, token expansion, and initialization gates.
  - `sdw_spec.test.cjs`: Index bootstrapping, EARS validation, synthesis, SCM provider contract, state synchronization, and archival quality gates.
  - `sdw_run.test.cjs`: State machine transitions, derivation, grilling decision trees, DAG decomposition, scoring gates, code review auto-fixing, remote push publishing, and unattended multi-spec batch queue execution.
  - `sdw_ship_pr.test.cjs`: Standalone PR shipping, dry-run simulation, pre-PR requirement checks, review convergence with summary comments, and orchestrator delegation.
  - `sdw_refinement_gates.test.cjs`: Step 2 Refinement state machine naming, technical blueprint ingestion into Step 3, config schema validation, build and test quality gates, automated fix retry loops, and pre-PR lifecycle hooks.
  - `sdw_step_artifacts.test.cjs`: Intermediate step artifact persistence (steps 2, 3, 5), directory isolation (`.sdw/state/{slug}/{runId}/`), run state linkage, deterministic overwrite on re-execution, and resilient failure handling.
  - `sdw_branch_worktree.test.cjs`: Feature branch lifecycle, dirty-tree tolerance, branch reuse, worktree creation/cleanup, cherry-pick integration, and runtime overrides.
  - `sdw_branch_sync.test.cjs`: Integration-lane PR/review base, same-lane and cross-lane post-merge fast-forward, optional push, dirty-tree and diverged-lane blocking, and `branchingSync` run-state recording.
  - `sdw_scm_provider.test.cjs`: SCM provider resolution, capability checks, safe disable modes, strict CLI isolation (`gh` vs `az`), and orchestrator polling integration.
  - `sdw_router.test.cjs`: Minimal context budget enforcement (SKILL.md ≤ 120 lines), explicit invocations, keyword classification, tied-confidence disambiguation, missing directory resolution, and pass-through non-interference.
  - `sdw_rules.test.cjs`: Three-tier progressive disclosure, announcement banners, engineering simplicity principles, plan-before-change and authorization layering, product guarantees, doctor compliance verification, scope creep audits, and trap logging.
  - `sdw_security_checks.test.cjs`: Secrets scanning, staged diff inspection, redaction hygiene, pragma suppression, fail-closed gate handling, and orchestrator bypass verification.
  - `sdw_fixer.test.cjs`: Findings intake validation, deterministic severity scoring, defect-class sibling sweep, trap and vault hint injection, trivial patch application, dry-run purity, report fields, and learning deduplication.
  - `sdw_memory.test.cjs`: Entry classification rubric, backend routing and offline fallback, duplicate-slug refusal, consolidation counts, and secret rejection.
  - `sdw_sandbox.test.cjs`: Plan-only dry-run purity, sandbox clone creation, origin removal, spec copying, node_modules linking, report rendering, cleanup, conflicting flags, nested rejection, absolute dispatch paths, and sandbox promote (dry-run purity, fail-closed refusals, feature-branch merge, pending-eval resume without re-merging, ship-ready recording, and the post-promote removal prompt: confirm removal, decline/default retention, non-interactive skip with the `sandbox clean` follow-up, and no prompt on refused/conflicted/`pending-eval` promotes).
- **Fast Execution:** The product suite runs in ~40 seconds; during a run the gate selects the affected product tests for the changed delta (conformance paths are excluded from product selection), and the ship gate runs the full product suite. Change-scoped conformance tests under `tests/conformance/{specSlug}/` run only in the run/ship conformance gates and never enter `npm test` or CI unless promoted into top-level `tests/` at disposition.

---

### 11. 🤖 GitHub Actions CI/CD, Agentic Code Review & Skills Distribution

*Zero-dependency CI verification, fork-resilient agentic PR reviews, and vendor-neutral skills distribution.*

- **Continuous Integration (`ci.yml`):** Automatically validates all specifications in `.sdw/specs/` in authoring mode, runs the zero-dependency product validation suite (`npm test`, top-level `tests/*.test.cjs` only, never `tests/conformance/**`), and verifies skill packaging integrity (`scripts/verify_skills.cjs` when present) on pull requests and pushes to `master` and `develop`.
- **Agentic Code Review (`agentic-code-review.yml`):** Runs the `agentic-code-reviewers` engine against the PR diff using configurable repository Variables (`SDW_CODE_REVIEW_ENGINE`, `SDW_CODE_REVIEW_MODEL`, `SDW_CODE_REVIEW_VARIANT`).
- **Fork Safety & Credential Graceful Degradation:** When required secrets (`OPENCODE_API_KEY` or `CURSOR_API_KEY`) are missing (fork PRs or fresh clones), emits a standardized informational notice and exits cleanly with code `0` without failing PR checks.
- **Unresolved Thread Merge Block:** Queries active GraphQL review threads (`pullRequest.reviewThreads`) and blocks merge until all reviewer comments have been addressed or resolved.
- **SDW Review Prompt Contract (`.github/agentic-code-reviewers-prompt.md`):** Custom stack prompt encoding EARS conformance, Tier 1 line budgets (≤ ~120 lines), zero external runtime dependencies, agent and harness agnosticism, and breaking-changes policies.
- **Local Review Dry Run (`npm run review:dry`):** Reproduces the CI PR reviewer locally against the current branch (`develop` → `master`) with the Custom stack prompt, engine `opencode-v2` and default model `opencode-go/muse-ember-1.1-free` (matching the configured `SDW_CODE_REVIEW_*` repository variables), a pinned `@opencode/cli@2.5.1` (OpenCode 2 `opencode2`) dev dependency, the OS `OPENCODE_API_KEY` through the `opencode-go` connection, and `--dry-run` so no PR threads are created.
- **Safe Review Convergence:** `sdw-ship-pr` waits between rounds (`--poll-interval`, default 20s) and refuses to resolve active review threads unless a `reviewFixCommand` or `threadFixer` applied and verified a fix; unresolved threads are reported as `review_pending`. Pipeline scheduling latency is absorbed: before each settle period it polls until the provider reports the first check run, bounded by `--checks-start-timeout` (default 30s, `0` disables), so queued Actions runs do not burn convergence rounds; the observation is recorded as `reviewConvergence.checksStart` (earliest successful detection is kept). An all-pass snapshot alone never converges: two consecutive all-pass snapshots separated by a bounded settle of at least `max(--poll-interval, 1000)` ms are required, including after a thread-resolution pass and even when a native watch (`gh run watch --exit-status`) returns immediately for already-finished runs, so a slower check not yet associated with the PR head cannot be missed. Unknown/non-terminal check states are pending, never passed, and a provider reporting no checks or no policies is not passed; consequently an Azure DevOps repository without branch policies exhausts `--max-iterations` as `review_pending` rather than delivering. Concurrent pushes during polling are adapted to, not halted on: superseded CI checks are waited out and the convergence window resets up to `--max-preemptions` (default 3).
- **Skills Distribution (`release.yml`):** Triggers on semantic version tags (`v*.*.*`) or manual dispatch (`verify_only`), repeating validation and tests before creating a GitHub release without build artifacts, keeping skills directly consumable via `npx skills`.

### 12. 🔍 `sdw-code-review` — Standalone Deep Review, Fix Planning & Orchestrator Delegation

*Lean, harness-agnostic working-tree code reviewer that doubles as the `sdw-run` Step 7 authority.*

- **Standalone & User-Invocable:** Directly runnable at any time (`node skills/sdw-code-review/scripts/sdw_code_review.cjs run|fix|doctor` / `/sdw-code-review`), or dispatched as a subagent/CLI runner under `sdw-run` Step 7.
- **Auto-Detected Base & Full-Tree Scope:** Resolves the comparison target via explicit `--base`, `branching.integrationBranch`, config `baseBranch`, tracking remotes (`origin/main|master`), local branches, merge-base, or initial commit; inspects committed (`base..HEAD`) plus uncommitted (staged, unstaged, untracked) diffs.
- **Principle-Grounded Rules:** Enforces simplicity first (YAGNI, surgical scope, no speculative generality) and syntax hygiene (active `debugger`, unresolved TODOs, committed secrets, sensitive filenames) with Fowler-baseline smells (oversized diffs).
- **Executable Report Contract:** Emits a Markdown fix plan (header, findings table, detailed hunks, ordered checklist) plus structured JSON (`passed`, `errorCount`, `warningCount`, `suggestionCount`, `findings` with stable `CR-001` IDs, severity, `file:line`, rule, and fix prescription).
- **Surgical Auto-Fix & Dry-Run:** Applies minimal fixes (debugger removal) up to the iteration ceiling (default 3); `--dry-run` reports planned fixes without touching disk; blocking residuals exit non-zero.
- **Orchestrator Delegation:** `sdw-run` Step 7 holds no duplicated review logic — it dispatches the CLI, parses JSON, gates fix commits through `sdw-security-checks`, and persists `{slug}-step-7.md`.

### 13. 🩺 `sdw-doctor` — Installation & Workspace Health Checker

*Read-only doctor that proves an installation is complete before any other skill runs.*

- **Four Installation Modes:** Detects `upstream` (canonical `skills/` plus the `.sdw/` template), `consumer-local` (`.agents/skills`), `consumer-global`, and `hybrid` (global skills with a local `.sdw/`), and reports the resolved roots.
- **Full Structural Audit:** Every expected skill folder, `SKILL.md` frontmatter, load announcement, line budget, `sdw-rules` pointer, relative links, `node --check` syntax, and zero external requires.
- **Workspace Validation:** `.sdw/config.json` against the schema, `.sdw/config.schema.json`, `.sdw/directory-structure.md`, registry rows versus spec files, and authoring-mode validation of every specification.
- **Global Quick Check:** In hybrid and global modes, verifies the global installation exposes every core skill with a readable manifest.
- **Remediate and Stop:** Installation errors print `npx skills add ...` / `npx skills update`; config errors print `sdw-config init` / `check`; spec errors print `sdw-spec sync` / `validate`; any error halts with exit `1`. Upstream mode never suggests `npx`.
- **Sandbox Smoke Test (`test`):** Generates a throwaway project with a one-AC fake specification, commits it, and runs `sdw-run run --sandbox` end to end. Passes only when all eight steps resolve and the run state completes; failures capture structured errors, print suggested fixes, and can open an upstream GitHub issue with `--open-issue`.
- **Structured Output:** `--json` emits mode, roots, present and expected skills, findings with stable codes, and the remediation array for CI.

---

### 14. 🔧 `sdw-fixer` — Shared Findings Intake & Surgical Remediation

*Single remediation authority shared by the review loop, verification fixes, and the ship convergence loop.*

- **One Findings Contract:** Accepts a JSON batch of `{ file, line, rule, evidence, severityHint }`, rejects absolute or escaping paths, and halts with exit `1` and zero mutations on invalid intake.
- **Deterministic Scoring:** Applies the severity rubric once per batch (`critical 100`, `high 75`, `medium 50`, `low 25`, missing `50`) and processes findings in descending score order.
- **Context Before Edit:** Sweeps defect-class siblings (cap 50 hits), then consults defect-class knowledge through the central `sdw-memory` wrapper (traps table, memory files, ws-memo vault), recording `sourcesConsulted` per finding.
- **Surgical Edits Only:** Deterministic trivial patches land at finding lines and verified sibling lines; everything else is reported as `skipped` with path and reason for agent reasoning. `--dry-run` mutates nothing.
- **Structured Report & Learning:** Emits `{ batchId, fixed, skipped, learned, verification, reportPath }`, registers one deduplicated knowledge entry per fixed defect class via `sdw-memory`, and keeps reviewer and fixer separate (never self-approves).
- **Wired Into Delivery:** `sdw-ship-pr` delegates active review threads to the fixer when `reviewFixCommand` is unset, and `sdw-run` Step 7 keeps using `sdw-code-review` for detection.

### 15. 🧠 `sdw-memory` — Central Knowledge Wrapper with Pluggable Backends

*Single contract for traps, gaps, patterns, and errors, shared by fixing, review, and orchestration flows.*

- **Unified Entry Model:** `trap|gap|pattern|error`, with free text classified by a deterministic keyword rubric before any write.
- **Pluggable Backends:** the `ws-memo` vault when the `memo` CLI is reachable, local `.sdw/memory/traps.md` otherwise; `--backend auto|ws-memo|traps|all` and `SDW_MEMORY_NO_MEMO=1` opt-out.
- **Query and Deduplicate:** merged hints capped at `--limit`; a record whose slug already exists is refused with an explicit reason instead of writing a second row.
- **Consolidation Without Deletion:** merges duplicate local rows and reports vault duplicates, leaving vault lifecycle to `memo gc` / `forget`.
- **Write Safety:** rejects secret-bearing payloads before any backend mutation; `doctor` validates layout, script syntax, and vault reachability.
- **Shared Surface:** `sdw-rules log-trap` records through the wrapper, and `sdw-fixer` consults it for defect-class hints.

---

### 16. 🗂️ `sdw-batch` — Multi-Specification Queue over Single Runs

*One pipeline, repeated. Each queued specification runs exactly as if it were the only specification.*

- **Loop, Not a Second State Machine:** `sdw-batch run <spec...>` delegates each item to `sdw-run run <spec>` and waits for the exit code; implementation, scoring, delivery commit, review, PR, and convergence stay in `sdw-run`.
- **Queue Manifest:** `.sdw/state/batch-{batchId}.json` records queue and per-item `startedAt`/`endedAt` timestamps plus per-item status, run id, delivery commit, `durationMs` (active-segment timing, kept as the legacy elapsed fallback), and error; `startedAt` is stamped once at first delegation and `endedAt` at terminal transitions (manifest end only for `completed`/`completed_with_errors`). `status` reports progress in the aligned 7-column table `# | Spec | Status | Step | Mode | PR | Elapsed` (the Step column shows `N/8 <step-abbreviation>` for a running item) with queue `Started:`/`Ended:`/`Elapsed:` timing lines rendered purely from the manifest plus `now` (human durations; legacy manifests fall back to `durationMs`), and `status --json` prints the raw manifest unchanged.
- **Pause/Resume Continuity:** exit `4`/`5` pauses the queue with the item's run id; `resume` continues that exact run through `sdw-run resume --run-id`, and an already-completed run is reconciled without re-execution unless its Step 8 delivery is still pending (`shipStatus: review_pending`/`awaiting_merge`, or a merge recorded `ok: false`), in which case `sdw-run resume` re-drives Step 8 (push, review convergence, merge) for the existing pull request; a delivered run whose merge was requested but never applied (`merge.ok: null`) is reconciled without re-execution. Specifications recorded as `completed` or `archived` in `index.specs.md` are skipped only when the item records no open run; a `paused`, `in_progress`, or `completed` recorded run is resumed or reconciled first, and a `failed` run is delegated again.
- **Failure Policy:** halts by default; `--continue-on-error` records the failure and advances.
- **Awaiting Merge:** with `automation.autoMerge`, exit `0` with an open pull request records `awaiting_merge` and pauses; `resume` reconciles the observed pull request state (live SCM query, recorded state as fallback), fast-forwards the work branch, then delegates the next spec.
- **Harness Reload Signal:** each delegation records a `harnessDigest` of the harness surface (`skills/`, `.agents/skills/`, `AGENTS.md`) at HEAD in the manifest item. When that surface changed since the previous completed item's delegation, the batch prints `[sdw-batch] Harness changed by <slug>: reload before next delegation: <files>` and records `harnessReload` (`{ previousSlug, changedFiles, atHead }`) on the next item, its run state, and its Step 2 artifact; in host-driven mode the host re-reads the listed skill files before the next delegation, and in unattended command mode the notice and record suffice. An unchanged surface emits no notice and no `harnessReload` field.
- **Sequential and Non-Invasive:** one delegated run at a time; the batch prints a per-item summary and never edits code itself.

### 17. 🔁 `sdw-retro` — Evidence-Bound Run Retrospectives

*Automatic post-run friction analysis that reports signals and never applies changes.*

- **Automatic or Explicit:** `sdw-run` runs the retro for a completed run when `retro.enabled` is `true`; otherwise it prints the advisory command and the operator starts it.
- **Fenced Inputs:** Reads only the run state, the step artifacts that state declares, and transcripts named by `retro.transcripts` or `--transcript`; unconfigured host logs are reported as excluded.
- **Deterministic Signals:** Reports `leftover_run`, `repeated_run_invocation`, and `transcript_unreadable` with file and line citations, never transcript bodies.
- **Operator-Decided Candidates:** Writes `<runId>.retro.md` / `.retro.json`; improvement candidates are validated, ordered `critical` → `low`, and routed to a specification, `sdw-memory`, or an operator edit. Candidates may carry optional `invariantsTouched` and `knownConsumers` hints, lifted into the `Invariants & Edge Cases` section when `sdw-spec import` creates the follow-up spec.

### 18. 📝 `sdw-changelog` — Append-Only Delivery History

*One deterministic writer for the project changelog.*

- **Append-Only Insertion:** Places each Prompt/Done/Result record directly below the `# Changelog` heading and leaves existing entries byte-identical.
- **Configuration-Driven:** Honors `changelogEnabled` and `changelogFile` from `.sdw/config.json`, creating the file and parent directory when missing.
- **Idempotent:** Skips an identical Prompt/Done/Result block and reports `skipped: duplicate-block`.

---

### 19. 📜 `sdw-project` — Optional Product Constitution

*An always-current rollup of what the product is today, built only from implemented specifications. Specifications stay immutable history; the constitution is the reading surface that supersedes them, and its area bodies are agent-authored inside agent-state blocks.*

- **Off by Default:** Resolved from `constitution.*` in `.sdw/config.json` (`enabled` default `false`, `file` default `{specsDir}/constitution.md`, `areasDir` default `{fileDir}/constitution`, `splitLines` default `300`). While disabled, every subcommand exits `0` writing nothing.
- **Bootstrap (`bootstrap [--force]`):** Processes every implemented specification in registry order (completed `index.specs.md` rows; fallback `specDate`, then prefix) and rebuilds the complete constitution layout and ledger in one pass, without deriving prose from any specification body. Non-force `bootstrap` preserves agent-state blocks verbatim and wraps each pre-change area body text verbatim inside a new agent-state block; `--force` overwrites existing managed files, resets agent-state blocks to empty, and reports `current-state-missing: <area>` until the agent authors them.
- **Incremental Update (`update --spec <slug>`):** Records one delivered specification in its area ledger after delivery and preserves every agent-state block verbatim; no prose is derived from the specification body. When the target area carries no agent-state block, it writes no invented prose and reports `current-state-missing: <area>`. Unknown or non-implemented slugs exit `1` writing nothing. `sdw-ship-pr` runs this in its pre-PR gates when the constitution is enabled, so the update lands in the delivery commit.

- **Current-State Areas:** Each specification belongs to exactly one coarse area (ledger assignment, then `- Area:` hint, then subsystem directory, then `sdw-*` token alias, then keyword families, then `general`); the agent writes the area's agent-state block from its reading of the whole implemented specification, rewriting superseded behavior out (never appended as history), while the *Delivered features* table and router ledger keep the full history. Update and non-force bootstrap preserve agent-state blocks verbatim, and `check` reports `current-state-missing: <area>` for a missing or empty block, `spec-validation: <slug> FAIL` as an advisory warning for an implemented specification that fails authoring validation, and `stale area prose: <area>` when synthesized-through lags the ledger. Above `splitLines` the router keeps only one-line summaries and relative links, with full content in `{areasDir}/area-<slug>.md` subfiles.
- **Drift Check (`check`):** Reports implemented specifications missing from the ledger, ledger entries without a specification file, and orphan area files; exits `1` on drift. Writes are atomic (temp file plus rename), standard library only, and identical output reports `skipped: unchanged`.
- **Website Rendering:** `node scripts/build-site.cjs` generates the dedicated `docs/constitution.html` page from `.sdw/specs/constitution.md` plus the sorted `area-*.md` files at site build time (main document first, area order preserved, headings/tables/lists intact, Node standard library only, no new runtime dependencies). The main page links to it and it links back with relative URLs; when constitution sources are absent the page is omitted rather than failing the site build.

### 20. 👁️ `sdw-monitor` — Read-Only Session & Event Monitor

*Strictly read-only observation of active `sdw-run` and `sdw-batch` sessions from the same project directory.*

- **Modes (`--once`, `--watch`, `--until`):** Prints a snapshot once, polls continuously (default 10s interval with an in-memory `mtimeMs`/`size` cache), or waits for a specific lifecycle event with `--timeout-ms`.
- **Structured Events (`--ndjson`):** Emits `run_started`, `step_changed`, `task_completed`, `run_paused`, `run_failed`, `run_finished`, `batch_advanced`, and `batch_finished` without writing any files.
- **Event-Only Low Overhead:** Skips `git` and process subprocess polling during `--until` and `--ndjson` modes, and preserves prior snapshot entries across transient mid-write parse errors.

### 21. ⚡ `sdw-yolo` — Opt-In Workflow-Skip Fast Path

*Explicit, confirmation-gated bypass of the full `sdw-spec -> sdw-run -> sdw-ship-pr` pipeline for small, ad-hoc requests.*

- **Deterministic Read-Only Plan CLI (`sdw_yolo.cjs plan`):** Strips any leading `/sdw-yolo`, `@sdw-yolo`, or `sdw-yolo` prefix, renders a one-line request summary, bulleted `--step` items, optional `--recommend` items, the canonical skipped-workflow list (`sdw-spec`, `sdw-run`, `sdw-code-review`, `sdw-ship-pr`), a responsibility notice, and an explicit confirmation question in Markdown or `--json` (`confirmed: false`, `writesPerformed: false`), with zero disk writes and exit `1` on empty/prefix-only prompts or invalid flags.
- **Pre-Confirmation Gate:** Forbids file edits, commits, pushes, or workflow dispatches until the developer gives an explicit affirmative; decline, silence, questions, or ambiguous replies execute nothing.
- **Leading-Invocation Routing Precedence:** `sdw-router` routes leading explicit `sdw-yolo` invocations and workflow-skip/yolo intent phrases to `sdw-yolo` before iterating other skill names, keeping prompts that mention `sdw-spec`, `sdw-run`, or `sdw-ship-pr` attached to `sdw-yolo`.
- **Non-Destructive Safety Floor:** Even after confirmation, unowned working-tree edits remain protected, secrets must never be exposed or committed, and host/OS access controls are never bypassed.

### 22. 🧪 `sdw-verify` — Manual Ad-Hoc Adversarial Verification

*Manually invoked, LLM-driven verification of a specification against the current branch.*

- **Manual and Ad-Hoc:** Invoked explicitly as `/sdw-verify <spec>` by a developer, tester, or product owner; never wired into `sdw-run`, `sdw-batch`, or any automated gate.
- **Read-Only Inspection and Fresh Plan:** Maps every acceptance criterion, invariant, edge case, and out-of-scope boundary against code, tests, and commands, then generates a fresh dynamic adversarial plan with hypotheses, probe areas, proposed checks or experiments, and expected failure signals.
- **Explicit Approval Before Probes:** Presents the plan and waits for explicit approval, adjustment, trimming, or decline; declining or ignoring the plan executes no probes and reports that verification did not run.
- **Isolated Probes and Evidence-Backed Report:** Leaves the inspected branch, specification, registry, and git history unchanged, runs any mutating probe only in an isolated temporary copy or worktree, and reports confirmed findings, unverified items, quality or adversarial observations, and suggested follow-up fixes or specifications while separating evidence from uncertainty.
- **Interactive Follow-Up Routing:** After reporting completes, asks per finding whether to create an SCM issue or a local specification through `sdw-spec`; selecting no findings or choosing to create nothing creates no SCM issue, local specification, commit, push, or pull request.

---

## 🗺️ Product Roadmap & Upcoming Horizons

The following specifications are pending in the registry (`.sdw/specs/index.specs.md`):

- **00084 — DAG Target Files Omit Spec Paths:** Prevent the planner from emitting specification paths as implementation targets.

65 specifications are `completed` and 15 are `archived`; the registry is the single source of truth for lifecycle state.


