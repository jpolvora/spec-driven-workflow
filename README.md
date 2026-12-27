# Spec-Driven Workflow (SDW)

[![Agentic Code Review](https://github.com/jpolvora/spec-driven-workflow/actions/workflows/agentic-code-review.yml/badge.svg)](https://github.com/jpolvora/spec-driven-workflow/actions/workflows/agentic-code-review.yml)
[![Version](https://img.shields.io/github/v/release/jpolvora/spec-driven-workflow)](CHANGELOG.md)
[![Node](https://img.shields.io/badge/Node-22.20%2B-339933)](package.json)

> **Spec in. Verified PR out.** SDW is a deterministic framework for spec-driven
> development with AI coding agents: a written specification goes through an
> 8-step pipeline (plan, implement with evidence, scored verification, code
> review, PR shipping) and only named gates decide whether work advances.
> For quick fixes, `sdw-run --turbo` records an explicit short path that skips
> DAG planning, judge scoring, and local code review while keeping tests,
> security, and the PR convergence loop; the full eight steps remain the default.

By default, an SDW agent **investigates and proposes a plan before changing
anything**; unattended execution happens only through an explicitly invoked
skill or command. The full interaction protocol lives in [GLOSSARY.md](GLOSSARY.md)
and [`skills/sdw-rules/references/interaction_modes.md`](skills/sdw-rules/references/interaction_modes.md).
Delivery history lives in [CHANGELOG.md](CHANGELOG.md); the packaging version is
declared once in [package.json](package.json).

| At a glance | |
|---|---|
| Skills | 19 `sdw-*` skills, installable with `npx skills` |
| Pipeline | `sdw-run`: 8 steps from spec to converged PR (explicit `--turbo` short path for quick fixes; full path is the default) |
| Quality gate | Conformance score per acceptance criterion; below the configured minimum (default 9/10) the work loops back for rework |
| Runtime | Zero runtime dependencies; Node.js 22.20+ standard library only |
| SCM | GitHub or Azure DevOps through one provider contract (or `none`, local only) |
| Agents | OpenCode, Claude Code, Cursor, Codex, Antigravity, dsh |

## Quickstart

Requires **Node.js 22.20 or later**. From your project root:

```bash
# Install all partners (19 sdw-* skills + ws-memo) into ./.agents/skills/
npx skills add jpolvora/spec-driven-workflow --all

# Initialize the .sdw/ workspace and verify the installation
node .agents/skills/sdw-config/scripts/sdw_config.cjs init

# Optional: route skills at session start (read-only plan; apply only after
# confirmation; skipping is supported)
node .agents/skills/sdw-config/scripts/sdw_config.cjs autoload-plan

node .agents/skills/sdw-doctor/scripts/sdw_doctor.cjs check
```

Then write a specification in `.sdw/specs/` (see `sdw-spec`, §5 below) and
invoke `/sdw-run` to execute it end to end. Project vs. global scope,
per-agent targets, and subsets are covered in [§4](#4-installing-skills-with-npx-skills-consumers).

---

## 1. Overview & Motivation

**Spec-Driven Workflow (SDW)** is spec-driven development (SDD) plus test-driven development (TDD) with professional guardrails that make AI-assisted development safe to release as production software. The written specification is the contract: requirements become EARS acceptance criteria in one versioned file, and implementation, scoring, and review all trace back to it. Implementation is fenced to the criteria and target files the spec names, and a worker proves the work with corroborated evidence rather than claims.

Those virtues come from named mechanisms. **Gates** (build, test, secret scan, evidence validation) must pass before a step advances. An LLM **judge** scores every acceptance criterion against the diff; below the configured minimum (default 9/10) the work **loops** back for rework. A fresh **review** worker inspects the diff and a separate **fixer** applies surgical remediation, so no worker approves its own change (separation of duties). Each gate **fails closed**: a missing or malformed verdict stops the pipeline instead of approving weak work. The result is an **auditable trail** from spec, through scored gates and resolved review threads, to a converged, merged pull request.

The same guardrails cover the shipped surface: a generated, area-split constitution with an automatic delivery-time update hook, memory query-back, and fenced reverse-specs; one schema-validated `.sdw/config.json` for named LLM profiles (`activeProfile` selecting `default`, `opencode-cheaper`, `opencode-max`, or `antigravity`, plus custom profiles such as `opencode-power` and the multi-agent `opencode-agy` profile, which routes roles across OpenCode and Antigravity agents), per-role models, efforts, and optional per-role agents under top-level `enableMultiAgent` (default `false`; the orchestrator always runs as the current host agent and is not a configured role), judge thresholds, SCM provider, branching presets and lanes, execution modes, and feature toggles; an explicit turbo fast path with size limits, a retained evidence gate, and PR disclosure; memory backends, batch, sandbox, and second-pass modes; ship, converge, and retro with evidence-bound candidates; a front-door router with a clarification gate and pass-through; resumable run state with checkpoint commits and tags; DAG decomposition with test-before-implementation pairing and one checkpoint commit per accepted task; delegated review with a separate fixer; fail-closed conformance discovery that rejects broken or escaping symlinks instead of silently skipping tests; deterministic `pinHarness` test isolation for marker-only environment objects; and configurable, context-fenced subagents. The platform is harness-agnostic and zero-dependency: Markdown skills plus Node.js 22.20+ standard-library scripts, with a fault-injection-proven native test suite behind every gate. That suite is the durable product validation suite in top-level `tests/`; change-scoped spec conformance tests live separately under `tests/conformance/{specSlug}/` during a run and are promoted into the product suite or retired at delivery, so not every test authored for a delivered spec enters the permanent product suite.

### Highlights

- **The spec is the contract.** Requirements become EARS acceptance criteria in a versioned spec file; implementation, scoring, and review all trace back to it. The central registry in `.sdw/specs/index.specs.md` tracks every spec's lifecycle.
- **Gates fail closed.** Build/test verification, a per-criterion conformance score, a secrets leak scan, and review-thread convergence must pass before delivery; a missing or malformed verdict stops the pipeline instead of approving weak work.
- **Evidence, not claims.** Each task finishes with schema-validated evidence corroborated against a hash baseline captured at dispatch, so inherited or unrelated edits never count as done. Mapped negative scenarios and invariants (`NS<n>`/`INV<n>`) add their own obligation: `task finish` (full and turbo) requires a resolvable project-relative pointer per mapped risk in `riskEvidence`, naming uncovered ids otherwise.
- **Risk-traceable specs, checked twice.** Labeled `NS<n>`/`INV<n>` bullets must map to an acceptance criterion or be waived (authoring validation fails closed on unmapped bullets), and the mapped risks then gate delivery three times: the `riskEvidence` pointer at `task finish`, a per-risk verdict from the Step 5 judge, and a verified per-risk `riskChecks` entry in a passed Step 7 review report. A durable test also validates every fenced JSON example in the `sdw-config` references against the live role list and schema, so a retired role key in docs (such as `orch`) fails the suite instead of drifting.
- **Lean context budget.** Tier 1 skill entrypoints stay at or under ~120 lines (`sdw-rules` at or under 80), using progressive disclosure instead of monolithic prompts. `node skills/sdw-rules/scripts/sdw_rules.cjs audit-skills` inventories every skill (SKILL.md, references, templates, scripts) with size/verbosity metrics, semantic-duplication findings (file:line, canonical-owner candidate, required action), and the explicit-step rubric (intent, ordered steps, Done-when gates, exact commands, prohibitions, negative scenarios); the source-of-truth map and allowlist rationale live in [`skills/sdw-rules/references/skill_source_of_truth.md`](skills/sdw-rules/references/skill_source_of_truth.md).
- **Auditable runs.** Steps persist human-readable artifacts (refinement, DAG plan, scoring, review) under `.sdw/state/`, and an interrupted run can be inspected and resumed.
- **Point it at a queue.** `sdw-batch` runs several specifications back to back, each as its own single-spec `sdw-run`; `sdw-retro` reports friction signals after a run without changing code.

### How it works, in 8 steps

| # | Step | What happens |
|---|---|---|
| 1 | Ingestion | A human spec or tracker issue becomes an agent-ready specification (skipped when already formatted) |
| 2 | Refinement | Decision gaps are grilled and resolved against project context and read-only `sdw-memory` constitution/history hints; a technical blueprint is persisted |
| 3 | Planning | Scope and risk analysis decomposes the work into a DAG of atomic tasks |
| 4 | Implementation | Tasks dispatch one at a time by default (subagent or CLI) with bounded `sdw-memory` context hints, evidence gates, build/test verification, and an opt-in fault-injection substep; opt-in `enableParallelDAG` co-dispatches independent wave tasks in per-task worktrees |
| 5 | Scoring | An LLM judge scores each acceptance criterion against the diff (memory-free); below the minimum, work loops back |
| 6 | Delivery commit | A structured commit is created only when every gate passes, after a secrets scan |
| 7 | Code review | `sdw-code-review` reviews the diff and applies surgical fixes in a loop with active `sdw-memory` traps and fixer knowledge lookup |
| 8 | Ship PR | `sdw-ship-pr` runs pre-PR gates, opens the PR on the integration lane, converges review threads, and reconciles fixed `sdw-memory` traps |

**Turbo short path (`sdw-run --turbo`):** an explicit per-run waiver of Steps 3 (DAG), 5 (judge), and 7 (local review) only, guarded by a size limit (at most 15 criteria and 6 target files), Step 2-lite gap auto-resolution, and a deterministic evidence-completeness gate; Step 8 and every retained gate run unchanged and review is delegated to CI. Urgency wording never selects turbo.

The full contract for each stage is [§2](#2-the-core-workflow-orchestrator-sdw-run) below.

> 📖 **Feature Showcase:** For an in-depth, presentation-style breakdown of all implemented capabilities, subsystems, and the product roadmap, see [FEATURES.md](FEATURES.md).
> 🔀 **Parallel DAG opt-in:** `enableParallelDAG` (default `false`) lets Step 4 co-dispatch a wave of independent tasks in per-task worktrees; the 8-step table above shows the default sequential behavior.
> 📚 **Vocabulary:** SDW is opinionated about words. Terms such as **spec**, **backlog**, **task**, **gate**, and **sandbox** are defined in [GLOSSARY.md](GLOSSARY.md) and take precedence over industry synonyms.
> 🌐 **Presentation site:** the static GitHub Pages site lives in [`docs/`](docs/) and deploys from `master` via [`.github/workflows/deploy-site.yml`](.github/workflows/deploy-site.yml) ([spec 00092](.sdw/specs/00092-sdw-static-site-github-pages.md)); use the repository website link once the first deploy completes. Its main page links to a dedicated constitution page (`docs/constitution.html`, generated by `node scripts/build-site.cjs` from the constitution sources at build time; [spec 00114](.sdw/specs/00114-us-154-website-dedicated-page-rendering.md)).

---

## 2. The Core Workflow Orchestrator: `sdw-run`

At the center of SDW is the **`sdw-run`** orchestrator skill. It coordinates the feature delivery lifecycle end-to-end, managing a dedicated run state file (`.sdw/state/{runId}.state.json`) that enables pause, inspection, resume, and seamless data handoffs across subagents.

```mermaid
flowchart TD
    A[Human Source Spec / Issue] --> B[1. Spec Ingestion & Derivation]
    B --> C[2. Grilling Round & Gap Resolution]
    M2["sdw-memory: constitution + history hints read-only (already-satisfied advisory)"]
    C -.->|consults| M2
    C -->|Interactive Q&A if needed| C
    C --> D[3. Complexity Analysis & DAG Generation]
    C -.->|explicit --turbo| T[Turbo short path: Steps 3, 5, 7 skipped; one synthetic task]
    T --> E
    D --> E[4. Isolated Subagent Implementation]
    M4["sdw-memory: constitution + history hints inlined in dispatch context"]
    E -.->|queries at dispatch| M4
    E --> F[5. Conformance Score Analysis]
    F -->|< Min Threshold| E
    F -->|Passes Score| G[6. Delivery Commit]
    G --> H[7. Automated Code Review Loop]
    M7["sdw-memory: active traps for reviewer + defect-class knowledge for fixer"]
    H -.->|queries| M7
    H -->|Findings Detected| H
    H -->|Clean Diff| I[8. PR Preparation & Comment Resolution Loop]
    M8["sdw-memory: fixer queries + reconciliation forgets fixed traps with run evidence"]
    I -.->|queries and reconciles| M8
```

### End-to-End Workflow Stages

1. **Spec Ingestion & Agentic Derivation**
   - Ingests human-friendly requirements from local files or remote issue trackers (GitHub Issues, Azure DevOps Work Items).
   - Translates human goals into clear, technical, agentic specifications.
   - *Optimization:* This step is automatically skipped if the input specification is already formatted for agentic execution.

2. **Refinement Round (Grilling + Technical Planning)**
   - Executes an exhaustive decision tree walk over the spec to detect underspecified logic, unhandled edge cases, and missing constraints.
   - Proactively queries project context, codebase structure, `sdw-memory` (constitution and history hints, read-only), and architectural rules to resolve gaps autonomously.
   - Generates a structured technical blueprint (`targetFiles`, `architecturalApproach`, `testPlan`) and persists the human-auditable refinement artifact `{slug}-step-2.md`.
   - Records a non-blocking already-satisfied advisory in `{slug}-step-2.md` and run state when prior delivery or `sdw-memory` constitution hints match the spec slug or acceptance criteria.
   - For decisions requiring human authority in interactive mode, prompts the user (`ask_question`) with recommended defaults.

3. **Complexity Analysis & DAG Task Decomposition**
   - Assesses technical scope, dependencies, and risk factors, directly ingesting the Step 2 technical blueprint.
   - Generates a Directed Acyclic Graph (DAG) dividing the work into discrete, atomic execution units with context prompts.
   - Resolves target files only from what the specification names or declares new, or from a known real-file bucket that exists; it never invents a path from the slug.
   - Persists the DAG plan artifact `{slug}-step-3.md`. Supports isolated git worktrees (`useWorktrees: true`) for multi-task plans. Every plan records resolved `execMode` (`sequential` or `parallel`), wave `levels`, and per-task `parallelizable` flags. `enableParallelDAG` (boolean, default `false`) opts into parallel Step 4 dispatch; absent or `false` preserves one-at-a-time sequential behavior byte-identically. `parallelDagMinAcs` (integer, default `6`) is the small-work threshold: below it the planner skips parallel calculation and records `execMode: sequential` with reason `small-work`. `sdw-config check` rejects a non-boolean `enableParallelDAG` and a non-integer or negative `parallelDagMinAcs`, naming the key. Co-dispatchable wave tasks must have pairwise disjoint `targetFiles` and `coveredAcs`, no dependency between them, no shared generated/index file (for example `.sdw/specs/index.specs.md`), and are never a test/implementation pair.

4. **Subagent Dispatch & Evidence Gate**
   - Dispatches exactly one DAG task at a time by default: `task next` emits a self-sufficient brief (verbatim criteria, mapped risk obligations from `### Negative scenarios` and testable `## Invariants & Edge Cases` bullets linked to the covered ACs, scope fence, prohibitions, dependency context, honest evidence template, report contract) and the host agent runs one worker per envelope. With `enableParallelDAG: true` and worktrees effective, `task next` emits one envelope per co-dispatchable task in the ready wave, each working in its own worktree under `.sdw/worktrees/{runId}/{taskId}` on branch `task/{runId}/{taskId}`; the run state records the active-task set. `command` mode instead runs a configured subprocess per task with token substitution and environment sanitization.
   - Enforces single-flight ordering: a second dispatch while a task or wave is in flight is rejected naming the active task(s), and only an active task may finish. `task abandon --reason` releases only the named task from the active set. Parallel wave integration is serialized as one cherry-pick per task in finish-invocation order (wave membership guarantees order independence); a conflict halts with exit 1, preserves the worktree, and writes no checkpoint. `resume` preserves the recorded parallel setting and re-emits every in-flight envelope, while `dag preview` (text and `--json`) and `status` report the resolved `execMode`, waves, and active task set.
   - Parallel dispatch falls back to sequential with a named reason (`small-work`, `sandbox`, `turbo`, `no-worktrees`, `no-git`, or dispatch-time `worktree-creation-failed`) surfaced on the run/dry-run console, `dag preview`, the Step 3 artifact, `status`, and the next dispatch output; partial worktree-creation failure cleans up worktrees and branches created earlier in the wave, and because preview/dry-run/Step 3 precede worktree creation, `worktree-creation-failed` is known at dispatch/status only. Sandbox and turbo runs always dispatch sequentially even with `enableParallelDAG: true`.
   - Corroborates each task against a baseline captured at dispatch (dirty paths plus content hashes), so edits inherited from an earlier task never satisfy the evidence gate. `command` mode isolates multi-task plans in sequential git worktrees branching from primary `HEAD`; parallel-DAG subagent mode isolates each wave task in its own worktree and never dispatches parallel tasks in the primary tree, while sequential subagent dispatch uses the primary tree.
   - Requires task completion via `sdw-run task finish` with schema-validated evidence, including a required `status` where only `success` is accepted; tasks with mapped risks also need a resolvable `riskEvidence` pointer per mapped risk id, and rejection leaves the task active with no checkpoint commit so adding the pointer and resubmitting succeeds deterministically.
   - Executes build and test verification gates (`verification.buildCommand`, `verification.testCommand`) once all tasks are accepted. Workers run focused checks for the files they touched only; during-run test gates select the affected tests for the changed delta under the resolved `verification.testScope` (absent `testScope` resolves to `affected` with an announcement), `sdw-run --full-tests` forces the full suite at Step 4 and locks into run state, and the Step 8 ship gate always runs the full suite. After the test gate passes, the opt-in fault-injection substep (`verification.faultInjectionEnabled`, default `false`; optional `verification.faultInjectionCatalog`, default `.sdw/faults.json`) runs the isolated gate against the integrated tree, exposes the project's `node_modules` read-only through a symlink/junction, records `gates.faultInjection` plus the `{slug}-step-4-fault-injection.json` artifact, and fails closed with `blockedGate: faultInjection` when any fault is undetected or the catalog/isolation is invalid.
   - Inlines a bounded, provenance-labeled `## Project context (sdw-memory)` section (up to 4000 chars) into implement and review-fix briefs, consulted from constitution and history through `sdw-memory`; the section is omitted when neither source yields hints.

5. **LLM-Judge Conformance Scoring**
   - Delegates scoring to an LLM judge fenced to the acceptance criteria, the specification's mapped invariants and negative scenarios, plus the generated diff, excluding transcripts, evidence claims, and enriched `sdw-memory` context.
   - Accepts a configured judge (`scoring.judgeCommand`, model/provider/effort/endpoint hints) or defaults to the current agent model, which submits its verdict through `score submit` after Step 5 pauses with exit code 5.
   - Derives the score from per-criterion verdicts (`round(verified / total * 10)`), applies the configurable criticity rubric, and fails closed on zero criteria, an unavailable judge, a malformed verdict, or a mapped risk without a per-risk verdict with evidence.
   - Persists the scoring artifact `{slug}-step-5.md` with per-criterion verdicts and evidence references.
   - If the score falls below the required threshold (default `< 9/10`), triggers a feedback re-implementation loop (code 2).

6. **Delivery Commit & Quality Guard**
   - Refuses delivery commits if Step 4 is incomplete, any task unaccepted, or any verification gate failed.
   - Runs pre-commit secret leak scan (`sdw-security-checks`) when enabled.
   - Creates an atomic, structured delivery git commit (`feat(...)`).

7. **Automated Code Review Loop (Delegated to `sdw-code-review`)**
   - Dispatches `sdw-code-review` to inspect working-tree and branch diffs against the configured integration lane (`branching.integrationBranch`) or an auto-detected base branch.
   - The reviewer brief lists the specification's mapped invariants and negative scenarios beside the acceptance criteria and requires inspecting each against the implementation and tests, reporting any mismatch as a finding; a passed report needs a verified `riskChecks` entry per mapped risk, so an unhandled risk cannot be recorded as a clean review.
   - Injects active memory traps from `sdw-memory` into reviewer and fixer briefs; delegated `sdw-fixer` remediation consults constitution, history, and defect-class knowledge through `sdw-memory`.
   - Evaluates `sdw-rules` simplicity, surgical diff hygiene, and syntax invariants.
   - Generates an actionable Markdown fix plan (`{slug}-step-7.md`) and applies surgical fixes in an iterative loop.

8. **PR Preparation, Delivery & Review Convergence (Delegated to `sdw-ship-pr`)**
   - Delegates pre-PR verification gates (`requiredBuild`, `runAllTests`, `prePrCommand`, `prePrInstructions`) and delivery publishing to `sdw-ship-pr`.
   - Targets the pull request base at `branching.integrationBranch`, so Git Flow, GitHub flow, and trunk repositories merge into their own integration lane.
   - Executes cooperative and proactive review convergence with push-before-resolve guarantees, posting structured resolution comments before closing threads.
   - Delegates active review findings to `sdw-fixer` when `reviewFixCommand` is unset, and reports `review_pending` when the fixer returns no applied fix.
   - During review convergence, the delegated fixer queries `sdw-memory` and records verified learnings; the memory reconciliation hook forgets only traps listed as fixed with passing run evidence, recording `forgotten`/`skipped`/`failed` per backend.
   - Optionally merges the converged pull request with `--merge` / `--allow-merge`: required checks are settled first (`--merge-settle-timeout`, default `30s`), GitHub auto-merge (`--auto`) is preferred, and success is recorded only after `MERGED` is observed. A refused, unsettled, or unobserved merge records `shipStatus: "awaiting_merge"` with `success: false` instead of an unqualified delivered verdict. After an observed merge, `branching.syncWorkBranchAfterMerge` fast-forwards the work lane to the integration lane and `branching.pushSyncedWorkBranch` pushes it; a dirty tree or a non-fast-forward leaves every local branch untouched and records `branchingSync.status: "blocked"`.
   - Updates the specification index to `completed` and records PR metadata, the resolved `branching` lanes, and the `branchingSync` outcome in the run state.

**Turbo short path (`sdw-run --turbo`):** Steps 3, 5, and 7 are recorded skipped with reason `turbo` after a size guardrail (at most 15 acceptance criteria and 6 resolved target files) passes; one synthetic task implements the whole specification, Step 2 gaps auto-resolve unless `--interactive`, and task-finish evidence must map every criterion to an existing file pointer and every mapped risk in `riskEvidence` to a resolvable pointer. Steps 4 gates, 6 security/delivery, and 8 (gates, PR, fix/converge loop) run verbatim; `sdw-ship-pr` accepts the recorded Step 5 skip as turbo-satisfied and the PR body discloses that review is delegated to CI. Mode locks at creation, and `sdw-batch` selects per item with `turboBatch: auto | on | off` plus a batch `--turbo` override.

---

## 3. Repository Architecture

```text
spec-driven-workflow/
├── bin/                          # Repository tooling (local review dry run)
│   └── review-dry-run.cjs        # Pinned OpenCode 1.19.1 + agentic-code-reviewers
├── .github/                      # GitHub Actions automation & CI/CD
│   ├── workflows/                # Continuous integration, code review, release, and promotion pipelines
│   │   ├── ci.yml
│   │   ├── agentic-code-review.yml
│   │   ├── release.yml
│   │   ├── production-promotion.yml
│   │   └── sync-rulesets.yml
│   ├── rulesets/                 # Branch protection declared as JSON rulesets
│   ├── agentic-code-reviewers-prompt.md # SDW review contract for agentic reviewers
│   └── AUTOMATION.md             # GitHub integration documentation
├── .sdw/                         # Canonical template for consumer projects
│   ├── config.json               # Default configuration schema
│   ├── directory-structure.md    # Layout rules & documentation
│   ├── specs/                    # Storage directory for feature specifications
│   │   ├── index.specs.md        # Central specification index
│   │   ├── constitution.md       # Optional Product Constitution router (when enabled)
│   │   ├── constitution/         # Optional constitution area subfiles (when split)
│   │   └── *.md                  # Canonical feature specifications
│   ├── state/                    # Ephemeral execution run state and step artifacts
│   │   └── {slug}/{runId}/       # Human-auditable step artifacts ({slug}-step-{N}.md)
│   ├── memory/                   # Product knowledge entries (versioned)
│   │   └── traps.md              # Central anti-regression trap log
│   └── worktrees/                # Ephemeral per-task git worktrees for isolated subagents
├── skills/                       # Canonical source of truth for all skills
│   ├── sdw-batch/                # Multi-spec queue delegating to single sdw-run runs
│   ├── sdw-changelog/            # Delivery history appended to CHANGELOG.md
│   ├── sdw-code-review/          # Standalone deep working-tree review & fix planning
│   ├── sdw-config/               # Project configuration & verification skill
│   ├── sdw-doctor/               # Installation & workspace health checker
│   ├── sdw-fixer/                # Shared findings intake, scoring & surgical remediation
│   ├── sdw-memory/               # Central knowledge wrapper (query, record, consolidate, classify)
│   ├── sdw-project/              # Optional Product Constitution rollup (bootstrap, update, check)
│   ├── sdw-retro/                # Post-run retrospective signals and improvement candidates
│   ├── sdw-monitor/              # Read-only monitoring for active sdw-run and sdw-batch sessions
│   ├── sdw-run/                  # End-to-end workflow orchestrator skill
│   ├── sdw-router/               # Always-autoloaded entrypoint and skill router
│   ├── sdw-rules/                # Shared behavioral rules, simplicity & anti-overengineering
│   ├── sdw-security-checks/      # Pre-commit secrets and credentials leak scanner
│   ├── sdw-ship-pr/              # Standalone PR shipping & review convergence skill
│   ├── sdw-spec/                 # Spec authoring, validation, sync, and index manager
│   ├── sdw-verify/               # Manual ad-hoc adversarial verification of a spec against the current branch
│   ├── sdw-watch-verify/         # Read-only parallel watcher/verifier feeding sdw-batch --loop
│   └── sdw-yolo/                 # Opt-in workflow-skip fast path with confirmation gate
├── tests/                        # Product validation suite (tests/*.test.cjs); change-scoped suites under tests/conformance/{specSlug}/
├── AGENTS.md                     # Mandatory rules and protocols for AI agents
├── FEATURES.md                   # Feature showcase and architecture presentation
└── README.md                     # Project documentation and architecture guide
```

### Key Principles

- **`skills/` as Source of Truth:** Skills in development live in `skills/`. When packaged or installed into consumer repositories, they target `{projectRoot}/.agents/skills/`.
- **Zero Heavy Dependencies:** All runtime skill scripts are lightweight **Node.js 22.20+ CommonJS (`.cjs`)** using only Node standard library (`fs`, `path`, `process`, `child_process`). No npm installation overhead or external runtime dependencies.
- **Portability:** Path resolution automatically supports Windows and POSIX environments with forward-slash normalization.

---

## 4. Installing Skills with `npx skills` (Consumers)

Install the SDW skills into any consumer project using the open agent skills tool (`npx skills`, see [vercel-labs/skills](https://github.com/vercel-labs/skills) / [skills.sh](https://skills.sh)). Run from your project root. Requires **Node.js 22.20 or later**.

Verify what is available before installing:

```bash
npx skills add jpolvora/spec-driven-workflow --list
```

Expected: `20` discoverable skills — the 19 `sdw-*` skills plus `ws-memo`:

| Skill | Purpose |
|---|---|
| `sdw-router` | Always-autoloaded router, dispatches prompts to the right SDW skill |
| `sdw-config` | Initializes, syncs, and verifies the `.sdw/` workspace (`init`, `sync`, `check`, `parse`) |
| `sdw-doctor` | Installation and workspace health checker (upstream, local, global, hybrid) |
| `sdw-spec` | Spec authoring, grilling, EARS validation, index sync |
| `sdw-run` | End-to-end 8-step delivery workflow for one specification (spec → DAG → implement → review → PR) |
| `sdw-batch` | Queues multiple specifications and delegates each one to `sdw-run` as a single run |
| `sdw-retro` | Retrospective over a completed run: friction signals and improvement candidates |
| `sdw-monitor` | Read-only snapshot, watch, NDJSON, and `--until` monitor for active runs and batches |
| `sdw-yolo` | Opt-in workflow-skip fast path: shows plan and skipped steps, waits for explicit confirmation |
| `sdw-rules` | Shared simplicity / anti-overengineering rules |
| `sdw-security-checks` | Pre-commit secrets and credentials leak gate |
| `sdw-code-review` | Standalone working-tree review and fix planning (also Step 7 delegation) |
| `sdw-fixer` | Shared findings intake, deterministic scoring, surgical remediation (review and ship loops) |
| `sdw-memory` | Central knowledge wrapper: query, record, consolidate, classify traps, gaps, patterns, errors |
| `sdw-ship-pr` | Pre-PR checks, branch push, PR creation, review convergence |
| `sdw-changelog` | Appends prompt/work/result delivery entries to the project changelog |
| `sdw-project` | Maintains the optional Product Constitution: an agent-authored current-state rollup built only from implemented specifications, with script-owned ledger, layout, and agent-state block preservation (`bootstrap`, `update`, `check`) |
| `sdw-verify` | Manual ad-hoc adversarial verification of a specification against the current branch with explicit plan approval and optional follow-up routing |
| `sdw-watch-verify` | Read-only parallel watcher for an active batch: probes each merged PR in isolated `/tmp` and files validated issues feeding `sdw-batch --loop` (manual approval by default, or `--auto`) |

### Copy-paste: install all SDW skills (recommended)

```bash
npx skills add jpolvora/spec-driven-workflow --skill sdw-router --skill sdw-config --skill sdw-doctor --skill sdw-spec --skill sdw-run --skill sdw-batch --skill sdw-retro --skill sdw-monitor --skill sdw-yolo --skill sdw-rules --skill sdw-security-checks --skill sdw-code-review --skill sdw-fixer --skill sdw-memory --skill sdw-ship-pr --skill sdw-changelog --skill sdw-project --skill sdw-verify --skill sdw-watch-verify -y
```

One-liner alternative (installs everything discoverable, including `ws-memo`):

```bash
npx skills add jpolvora/spec-driven-workflow --all
```

Interactive install (pick skills and agents from a menu):

```bash
npx skills add jpolvora/spec-driven-workflow
```

### Scope, agents, and lifecycle

```bash
# Project scope (default): installs to ./.agents/skills/, commit with your project
# Global scope: available across all projects on the machine
npx skills add jpolvora/spec-driven-workflow --skill sdw-router --skill sdw-config --skill sdw-doctor --skill sdw-spec --skill sdw-run --skill sdw-batch --skill sdw-retro --skill sdw-monitor --skill sdw-yolo --skill sdw-rules --skill sdw-security-checks --skill sdw-code-review --skill sdw-fixer --skill sdw-memory --skill sdw-ship-pr --skill sdw-changelog --skill sdw-project --skill sdw-verify --skill sdw-watch-verify -g -y

# Target specific agents (default is auto-detected agents; use '*' for all agents)
npx skills add jpolvora/spec-driven-workflow --skill sdw-run -a opencode -y
npx skills add jpolvora/spec-driven-workflow --skill sdw-run --skill sdw-spec -a claude-code -a cursor -y

# Verify, update, remove
npx skills list
npx skills check
npx skills update
npx skills remove sdw-run
```

### Global install (`$HOME/.agents/skills`)

Global-only install — user-level (`$HOME/.agents/skills`) instead of project (`./.agents/skills`), cwd-independent:

```bash
npx skills add jpolvora/spec-driven-workflow -g --all
```

- `-g`: installs globally (user-level) instead of project-level.
- `--all`: shorthand for `-s '*' -a '*' -y` (all skills, all agents, no prompts), same as the project test but global.
- Subset (global, non-interactive):

```bash
npx skills add jpolvora/spec-driven-workflow -g -s sdw-spec,sdw-run -y
```

- Verify:

```bash
npx skills list -g
```

Installed layout (project scope under `<projectRoot>/.agents/skills/`, global scope under `$HOME/.agents/skills/`; OpenCode / Cursor / Codex share `.agents/skills/`; Claude Code also links under `.claude/skills/`):

```text
<projectRoot>/.agents/skills/sdw-run/SKILL.md
<projectRoot>/.agents/skills/sdw-spec/SKILL.md
...
<projectRoot>/skills-lock.json
# global equivalent: $HOME/.agents/skills/sdw-run/SKILL.md, ...
```

### After install: initialize the workspace

```bash
# Initialize .sdw/ structure in the consumer project
node .agents/skills/sdw-config/scripts/sdw_config.cjs init

# Optional session-start autoload: read-only plan (skipping is supported)
node .agents/skills/sdw-config/scripts/sdw_config.cjs autoload-plan
# Verify installation and workspace health
node .agents/skills/sdw-config/scripts/sdw_config.cjs check
node .agents/skills/sdw-router/scripts/sdw_router.cjs scan
node .agents/skills/sdw-doctor/scripts/sdw_doctor.cjs check
```

> Note: contributor docs in this repo use canonical paths (`node skills/<name>/scripts/*.cjs`). Consumers installed via `npx skills` use the same script names under `node .agents/skills/<name>/scripts/*.cjs`.

---

## 5. Getting Started

### Using `sdw-router` (Autoload & Routing)

The `sdw-router` skill is an always-applied router that inspects prompts and dispatches to specialized skills:

```bash
# Analyze prompt intent or explicit invocations (/sdw-*)
node skills/sdw-router/scripts/sdw_router.cjs route "<prompt>" [--json]

# Scan available skills across canonical (skills/) and consumer (.agents/skills/) paths
node skills/sdw-router/scripts/sdw_router.cjs scan [--json]

# Audit skills integrity and directory health
node skills/sdw-router/scripts/sdw_router.cjs doctor [--json]
```

### Using `sdw-config` (Workspace Configuration)

The `sdw-config` skill manages the `.sdw/` workspace infrastructure:

```bash
# Initialize .sdw/ structure in current or target repository
node skills/sdw-config/scripts/sdw_config.cjs init [--root <path>] [--force]

# Optional session-start autoload: read-only plan (apply only after confirmation; skipping is supported)
node skills/sdw-config/scripts/sdw_config.cjs autoload-plan [--root <path>] [--json]
# Next step: verify the installation with sdw-doctor check (following section)

# Add absent schema-defaulted keys without overwriting existing values
node skills/sdw-config/scripts/sdw_config.cjs sync [--root <path>] [--json]

# Verify integrity, syntax, directory conformance, active profile, and canonical model names
node skills/sdw-config/scripts/sdw_config.cjs check [--root <path>] [--models <catalogFile>] [--json]

# Parse configuration and resolve path tokens (e.g. {projectRoot}), activeProfile, and merged llmConfig
node skills/sdw-config/scripts/sdw_config.cjs parse [--root <path>] [--json]
```

### Using `sdw-doctor` (Installation Health)

The `sdw-doctor` skill audits installed skills and the consuming workspace across four modes: `upstream` (this repository), `consumer-local`, `consumer-global`, and `hybrid` (global skills plus a local `.sdw/`):

```bash
# Audit skills, references, scripts, config keys, registry rows, and specs
node skills/sdw-doctor/scripts/sdw_doctor.cjs check

# Structured output for CI
node skills/sdw-doctor/scripts/sdw_doctor.cjs check --json

# End-to-end sandbox smoke test of the installed pipeline
node skills/sdw-doctor/scripts/sdw_doctor.cjs test
```

On any error it prints the matching remediation and stops: `npx skills add ...` / `npx skills update` for a broken or missing installation, `sdw-config init` / `sdw-config check` for configuration gaps, and `sdw-spec sync` / `validate` for specification drift. Upstream mode never suggests `npx`; it points at `node scripts/verify_skills.cjs verify` instead.

### Using `sdw-spec` (Specification Management)

The `sdw-spec` skill manages specification authoring, formatting, grilling, validation, status, and lifecycle:

```bash
# Synthesize a new specification from free-text requirements (header status: draft)
node skills/sdw-spec/scripts/sdw_spec.cjs new "<requirements>"

# Validate specification formatting and EARS syntax readiness
node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/<spec-name>.md

# Move the header status through the defined transitions
node skills/sdw-spec/scripts/sdw_spec.cjs status <slug> awaiting-approval

# Reconcile index.specs.md with active on-disk specifications and run states
node skills/sdw-spec/scripts/sdw_spec.cjs sync

# List all specifications and their validation health
node skills/sdw-spec/scripts/sdw_spec.cjs list
```

Grilling is the optional round-based interview that closes spec gaps before implementation; when a draft spans several domains, `sdw-spec` recommends splitting it by feature first. Protocol: `skills/sdw-spec/references/grilling.md`. In authoring mode, once a tracker spec still being authored (`draft`/`awaiting-approval`) labels testable negative-scenario or invariant bullets (`NS<n>`/`INV<n>`), each such bullet must reference an `AC<n>` or carry `waived because <reason>`, otherwise validation fails closed with `negative-unmapped` / `invariant-unmapped` naming the bullet; specs that never label risks and frozen implemented history stay outside this gate.

### Using `sdw-run` (Workflow Orchestrator)

The `sdw-run` skill executes the end-to-end 8-step delivery workflow:

```bash
# Execute the full delivery pipeline for a specification
node skills/sdw-run/scripts/sdw_run.cjs run .sdw/specs/<spec-name>.md [--push]

# Queue several specifications; each one runs as its own single-spec pipeline
node skills/sdw-batch/scripts/sdw_batch.cjs run <spec1.md> <spec2.md> ... [--continue-on-error]

# Validate a spec and print the execution plan without executing anything
node skills/sdw-run/scripts/sdw_run.cjs run .sdw/specs/<spec-name>.md --dry-run

# Refine an already delivered spec: fill gaps/drift, simplify, report, commit only on change
node skills/sdw-run/scripts/sdw_run.cjs run .sdw/specs/<spec-name>.md --second-pass

# Execute the whole pipeline in an isolated local clone (no push, no PR)
node skills/sdw-run/scripts/sdw_run.cjs run .sdw/specs/<spec-name>.md --sandbox
node skills/sdw-run/scripts/sdw_run.cjs sandbox list
node skills/sdw-run/scripts/sdw_run.cjs sandbox report --run-id <runId>
node skills/sdw-run/scripts/sdw_run.cjs sandbox promote --run-id <runId> [--dry-run]
node skills/sdw-run/scripts/sdw_run.cjs sandbox clean --run-id <runId>

# Resume an interrupted single-spec run
node skills/sdw-run/scripts/sdw_run.cjs resume [--run-id <runId>]

# Inspect status of active execution
node skills/sdw-run/scripts/sdw_run.cjs status
```

`run` is the canonical CLI subcommand. The `sdw-run` skill is invoked explicitly as `/sdw-run`, `@sdw-run`, or bare `sdw-run` through `sdw-router`. Dispatch prompt texts are stored as section fragments under `skills/sdw-run/templates/*.md` and loaded at render time by `scripts/prompt_templates.cjs` (fail closed when a template is missing); the builders keep conditionals, loops, and section ordering in code.

### Using `sdw-batch` (Specification Queue)

`sdw-batch` is a loop around the single-spec pipeline. Each queued specification runs through the complete `sdw-run` lifecycle (implementation, scoring, delivery commit, review, PR, convergence) before the next one starts:

```bash
# Queue specifications; each runs as an independent single-spec pipeline
node skills/sdw-batch/scripts/sdw_batch.cjs run <spec1.md> <spec2.md> ... [--continue-on-error]

# Resume a paused queue from its first non-completed item (same run, never restarted)
node skills/sdw-batch/scripts/sdw_batch.cjs resume [batchId]

# Inspect queue progress
node skills/sdw-batch/scripts/sdw_batch.cjs status [batchId]
```

Queue state lives in `.sdw/state/batch-{batchId}.json`. Dispatch (`4`) and judgment (`5`) pauses stop the loop; the host agent drives the paused run and then resumes the queue. Specifications recorded as `completed` or `archived` in `index.specs.md` are skipped only when the item records no open run; an item whose recorded run is `paused`, `in_progress`, or `completed` is resumed or reconciled first (a `failed` run is delegated again), so a queue never skips past delivery or masks a failure as implemented.

Between items, `sdw-batch` fingerprints the harness surface (`skills/`, `.agents/skills/`, `AGENTS.md`) at each delegation (`harnessDigest` in the manifest item). When that surface changed since the previous completed item's delegation, it prints `[sdw-batch] Harness changed by <slug>: reload before next delegation: <files>` and records `harnessReload` (`{ previousSlug, changedFiles, atHead }`) on the next item, its run state, and its Step 2 artifact; in host-driven mode the host re-reads the listed skill files before the next delegation, and in unattended command mode the notice and record suffice because workers are fresh subprocesses. An unchanged surface emits no notice and no `harnessReload` field.

A batch never refines a delivered specification. Refinement is an explicit single-spec call: `sdw-run run <spec> --second-pass` (alias `--refine`) audits what was delivered, fills acceptance criteria that are missing or drifted from the spec, applies clear simplifications, always writes a `{slug}-refine.md` report, commits only when the pass changed code, and reaches `sdw-ship-pr` only when that commit exists.

### Using `sdw-retro` (Run Retrospective)

`sdw-retro` reviews one completed `sdw-run` run. It reads the run state, the step artifacts that state declares, and a configured transcript, then reports deterministic friction signals (`leftover_run`, `repeated_run_invocation`, `transcript_unreadable`) and leaves improvement judgment to the operator. `sdw-run` runs it automatically when `retro.enabled` is `true`:

```bash
# Locate this session's host transcript (prints metadata, never content)
node skills/sdw-retro/scripts/find_session_transcript.cjs --json

# Analyze the most recent completed run and write <runId>.retro.md/.json
node skills/sdw-retro/scripts/retro.cjs run --transcript <path> --json

# Validate operator-supplied improvement candidates
node skills/sdw-retro/scripts/validate_candidates.cjs --input candidates.json --json
```

### Using `sdw-changelog` (Delivery History)

`sdw-changelog` appends the delivery record for a completed task to `CHANGELOG.md`, directly below the `# Changelog` heading, without touching existing entries:

```bash
node skills/sdw-changelog/scripts/append_changelog.cjs --prompt "<intent>" --done "<work>" --result "<outcome>" --agent <id> --json
```

The target path follows `changelogFile` in `.sdw/config.json`; `changelogEnabled: false` makes the command exit `0` without writing.

### Using `sdw-security-checks` (Secrets & Credentials Gate)

The `sdw-security-checks` skill guards against committing sensitive tokens and credentials:

```bash
# Scan working tree (ignore-aware) for secrets and leaks
node skills/sdw-security-checks/scripts/sdw_security_checks.cjs scan

# Scan staged changes only (git diff --cached)
node skills/sdw-security-checks/scripts/sdw_security_checks.cjs scan --staged

# Emit structured JSON report
node skills/sdw-security-checks/scripts/sdw_security_checks.cjs scan --staged --json

# Scan a branch range plus commit metadata, branch name, and PR title/body
node skills/sdw-security-checks/scripts/sdw_security_checks.cjs scan --range develop..HEAD --metadata --pr-title "title" --pr-body "body"
```

Beyond credentials, the scanner detects developer-machine details (absolute home paths, hostnames, usernames, local git identities, private IPs, MAC addresses) and PII (email, phone, CPF/CNPJ, Luhn-validated credit cards), reports only file/line/type/severity, and redacts raw values everywhere. `sdw-ship-pr` runs the same gate over the branch range, metadata, and PR title/body before push and PR creation/update; public repositories get stricter blocking for personal identifiers and local paths without extra configuration.

### Using `sdw-ship-pr` (PR Shipping & Review Convergence)

The `sdw-ship-pr` skill executes pre-PR verification, publishes branches, creates/reuses PRs, and runs automated review convergence. The pull request base resolves from `branching.integrationBranch` (explicit `--base` still wins), and a merged pull request can fast-forward and optionally push the work lane:

```bash
# Execute standalone PR shipping with pre-PR verification
node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs --head <branch> --base <baseBranch>

# Resolve the PR base from branching.integrationBranch
node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs --head <branch> --merge

# Dry-run simulation without git push or remote mutations
node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs --head develop --dry-run --json

# Ship and run review convergence loop with resolution summary comments
node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs --head develop --push --poll-pr
```

### Using `sdw-code-review` (Deep Review & Fix Planning)

The `sdw-code-review` skill deeply analyzes committed and uncommitted working-tree changes against an auto-detected base branch, and doubles as the `sdw-run` Step 7 delegation target:

```bash
# Review working tree and HEAD diffs (auto-detected base), write Markdown fix plan
node skills/sdw-code-review/scripts/sdw_code_review.cjs run

# Review with surgical auto-fixes (up to 3 iterations) and JSON output
node skills/sdw-code-review/scripts/sdw_code_review.cjs fix --json

# Simulate fixes without modifying files
node skills/sdw-code-review/scripts/sdw_code_review.cjs run --fix --dry-run --json
```

### Using `sdw-fixer` (Shared Findings Remediation)

The `sdw-fixer` skill is the single remediation authority for review, verification, and ship loops. It validates one findings batch, scores it deterministically, consults defect-class knowledge through the central `sdw-memory` wrapper, applies surgical edits, and reports what it fixed, skipped, and learned:

```bash
# Validate, score, and apply a findings batch; write the structured report
node skills/sdw-fixer/scripts/sdw_fixer.cjs run --findings findings.json --report result.json

# Plan the same batch without touching files
node skills/sdw-fixer/scripts/sdw_fixer.cjs run --findings findings.json --report result.json --dry-run --json

# Validate skill layout, references, and the zero-dependency guarantee
node skills/sdw-fixer/scripts/sdw_fixer.cjs doctor --json
```

Findings use `{ file, line, rule, evidence, severityHint }` with project-relative paths. `sdw-ship-pr` builds this batch from active review threads and delegates automatically when `reviewFixCommand` is unset; `--no-learn` skips trap registration, and `SDW_FIXER_NO_MEMO=1` skips vault queries. All knowledge reads and writes go through `sdw-memory`. Contract: `skills/sdw-fixer/references/fixer_protocol.md`.

### Using `sdw-verify` (Manual Ad-Hoc Verification)

The `sdw-verify` skill is a manually invoked, LLM-driven verification path for a specification against the current branch. It never runs as a pipeline step and creates nothing automatically:

```text
/sdw-verify .sdw/specs/<spec-name>.md
```

It inspects the branch read-only, maps acceptance criteria, invariants, and edge cases to code, tests, and command evidence, then presents a fresh adversarial verification plan and waits for explicit approval before any probe. Any mutating probe runs only in an isolated temporary copy or worktree, keeping the inspected branch, specification, registry, and git history unchanged. The report separates confirmed evidence-backed findings from unverified items, and follow-up routing interactively asks per finding whether to create an SCM issue or a local specification through `sdw-spec`; choosing none creates no issue, specification, commit, push, or pull request.

### Using `sdw-watch-verify` (Parallel Watcher and Verifier)

The `sdw-watch-verify` skill runs in a second agent session alongside an active `sdw-batch` or `sdw-run` session. It is the companion feeding `sdw-batch --loop`: confirmed defects it files as issues are picked up by a parallel `sdw-batch --loop` session at its next iteration boundary.

```text
/sdw-watch-verify [batchId]          # manual mode (default): per-finding approval before filing
/sdw-watch-verify [batchId] --auto   # auto mode: validated issues filed automatically
```

It watches read-only through `sdw-monitor` lifecycle events (`--until run_finished`, `--until batch_advanced`, `--until batch_finished`), never touching the active checkout or `.git/worktrees`. For each merged PR it extracts the exact merge commit with `git archive` into an isolated `/tmp` directory, runs adversarial `sdw-verify` probes there, and always removes the directory on exit. In manual mode it presents numbered findings and files nothing without explicit per-finding approval; in `--auto` mode it files one validated issue per confirmed defect. Unverified and advisory-only observations are never filed.

### Using `sdw-memory` (Central Knowledge Wrapper)

The `sdw-memory` skill is the single contract for product knowledge. It classifies entries as `trap`, `gap`, `pattern`, or `error`, queries every enabled backend, records verified learnings, and consolidates duplicates:

```bash
# Classify free text before writing (suggests kind, slug, tags, layer)
node skills/sdw-memory/scripts/sdw_memory.cjs classify "commit failed because state gates were stale"

# Query the vault first, then the local traps file, capped hints
node skills/sdw-memory/scripts/sdw_memory.cjs query "gate repair" --kind trap --limit 5 --json

# Record one verified learning (duplicate slugs are refused)
node skills/sdw-memory/scripts/sdw_memory.cjs record --kind trap --title "..." --avoid "..." --action "..."

# Merge duplicate local rows; vault records are reported, never deleted
node skills/sdw-memory/scripts/sdw_memory.cjs consolidate --dry-run --json
```

Backends are pluggable: `--backend auto` uses the `ws-memo` vault when the `memo` CLI is reachable (`SDW_MEMORY_NO_MEMO=1` opts out) and falls back to `.sdw/memory/traps.md` offline; `all` writes both on record. Select backends per user in `.sdw/config.json` via `memory.backends: { wsMemo, traps, files }`. Contract: `skills/sdw-memory/references/memory_protocol.md`.

### Running the Test Suite

The suite runs on Node.js 22.20 or later, enforced by `engines` in `package.json`; `.nvmrc` keeps Node 22 as the recommended default:

```bash
nvm use          # selects the recommended Node 22 default from .nvmrc
npm test         # node --test tests/*.test.cjs
node skills/sdw-run/scripts/conformance_tests.cjs audit          # deterministic corpus classification report
node skills/sdw-run/scripts/conformance_tests.cjs audit --check  # exit 1 on unexplained candidates or ceiling breach
```

`npm test` runs only the product validation suite. SDW keeps two suites: durable regression tests that would still be valid after rewriting the implementation without changing the external contract live in top-level `tests/` forever, while change-scoped spec conformance tests live under `tests/conformance/{specSlug}/` during a spec run (executed by the Step 4 `gates.conformance` gate and the `sdw-ship-pr` pre-PR gates, never by `npm test` or CI). Before Step 8 passes, delivery dispositions every conformance file: promoted into top-level `tests/` or retired, with the promoted and retired files named in the delivery evidence. Not every test authored for a delivered spec enters the permanent product suite.

The top-level corpus currently measures 86 files and 1,934 identified `test()` declarations under the audit count (the Node runner executes 2,146 tests including consolidated subtests), with 53 legacy candidates (explicit spec references predating the two-suite feature) dispositioned as 53 keep and 0 retire; the 58 retire-classified legacy files were removed under spec 00446, and under spec 00448 a further 30 duplicate-family files were deleted and 34 files consolidated into surviving area suites, with the sandbox, harness-adapter, and site-interaction suites grouping related cases as subtests. Each disposition carries its rationale and owning contract in the audit report, and per-file overrides may be recorded in `tests/test-corpus-classification.json`. The spec 00434 ceiling is at most 100 files and 1,938 `test()` calls (50% of the 206-file / 3,876-call baseline), and `audit --check` exits 0 while the ceiling is met; it fails while the ceiling is exceeded or any candidate lacks an explicit durable-contract keep rationale. The latest measured full `npm test` wall time is 112504 ms (about 112 seconds, Node 22; 2,145 passed, 1 skipped), 52% below the 234212 ms pre-classification ship-gate baseline.

### Local Agentic Code Review Dry Run

Runs the same `agentic-code-reviewers` recipe as the PR code review in CI ([`.github/workflows/agentic-code-review.yml`](.github/workflows/agentic-code-review.yml): engine `opencode-v2`, model `opencode-go/muse-ember-1.1-free`, variant `high`) against the current branch (`develop` → `master`) without publishing PR threads:

```bash
npm install          # installs the pinned @opencode/cli@2.5.1 dev dependency (OpenCode 2 binary: opencode2)
npm run review:dry   # alias: npm run review
```

The helper uses the `OPENCODE_API_KEY` from the OS environment through the `opencode-go` connection, forces the pinned OpenCode 2 `opencode2` binary from `node_modules` (the runner resolves it via `AGENTIC_CODE_REVIEWERS_OPENCODE_V2_BIN`), and passes `--dry-run` with the Custom stack prompt. Overrides: `AGENTIC_CODE_REVIEWERS_ENGINE` (`opencode-v2` by default; `opencode` selects the legacy v1 engine resolved by the runner, `cursor-sdk` selects Cursor), `AGENTIC_CODE_REVIEWERS_MODEL`, `AGENTIC_CODE_REVIEWERS_VARIANT`, and `AGENTIC_CODE_REVIEWERS_OPENCODE_V2_BIN`. Findings are printed as `::error` / `::warning` annotations and the command exits `0` even when issues are found. See [AGENTS.md](AGENTS.md#10-local-code-review-dry-run-agentic-code-reviewers) for the full override table.

## 6. Versioning & Releases

- The packaging version is **0.24.0**, declared once in [`package.json`](package.json) and mirrored in [`package-lock.json`](package-lock.json).
- Delivery history is append-only in [CHANGELOG.md](CHANGELOG.md), written through `sdw-changelog`.
- Release tags follow `vMAJOR.MINOR.PATCH`. Pushing a `v*.*.*` tag runs [`.github/workflows/release.yml`](.github/workflows/release.yml), which re-validates every specification, runs `npm test`, verifies packaging, and then publishes the GitHub Release with generated notes. No build artifacts are produced; skills are consumed from the repository sources.
- Branches flow `feature/*` → `develop` → `master`. `master` accepts promotions from `develop` plus the explicit `release/*` and `hotfix/*` exceptions; branch protection is declared in [`.github/rulesets/`](.github/rulesets/).

```bash
npm test                                   # verification before tagging
git tag v0.24.0                            # tag the promoted master commit
git push origin v0.24.0                    # triggers release.yml and publishes the release
```

## 7. License & Contribution

Maintained under the Spec-Driven Workflow initiative. Contributions must adhere to the authoring guidelines documented in [AGENTS.md](AGENTS.md).
