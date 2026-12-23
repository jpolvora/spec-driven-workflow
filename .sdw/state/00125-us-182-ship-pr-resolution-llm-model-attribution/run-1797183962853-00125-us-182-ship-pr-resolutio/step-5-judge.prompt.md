# Conformance judge — 00125-us-182-ship-pr-resolution-llm-model-attribution

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (4)
- AC1: The system shall post `LLM model: <canonical-id>` verbatim when `resolve-thread --model <canonical-id>` is supplied, for any provider shape, and the string `sdw-ship-pr` shall never appear as a model value.
- AC2: The system shall resolve the footer model for convergence and `cmdResolveThread` through the shared role resolution (`resolveLlmConfig`, ship/fixer roles) or the acting agent's dispatch envelope, introducing no hardcoded provider prefix or vendor-CLI probing in `sdw-ship-pr`.
- AC3: When no detection source yields a concrete canonical id, the system shall render exactly `LLM model: unknown - maybe <id> (detected in config.json)` with `<id>` the config-detected role value, and shall never omit the footer.
- AC4: The system shall pin the fix with regression tests: no `'sdw-ship-pr'` model sentinel remains in `sdw_ship_pr.cjs`, no hardcoded provider prefix appears in its resolution path, and existing provider rendering behavior (`LLM model: deepseek-chat` for caller-supplied models) still passes.

## Code diff (7 file(s), 88344 byte(s))

### Touched files
- .github/workflows/agentic-code-review.yml
- docs/index.html
- skills/sdw-ship-pr/SKILL.md
- skills/sdw-ship-pr/references/ship_protocol.md
- skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
- tests/sdw_scm_provider.test.cjs
- tests/sdw_ship_pr.test.cjs

```diff
diff --git a/.github/workflows/agentic-code-review.yml b/.github/workflows/agentic-code-review.yml
index 5876378..fc362a7 100644
--- a/.github/workflows/agentic-code-review.yml
+++ b/.github/workflows/agentic-code-review.yml
@@ -136,6 +136,7 @@ jobs:
           BASE_REF: ${{ steps.pr.outputs.base_ref }}
           AGENTIC_CODE_REVIEWERS_REF: ${{ vars.SDW_CODE_REVIEWERS_REF || 'release' }}
           AGENTIC_CODE_REVIEWERS_SHA256: ${{ vars.SDW_CODE_REVIEWERS_SHA256 || '' }}
+          AGENTIC_CODE_REVIEWERS_VERBOSE: ${{ vars.AGENTIC_CODE_REVIEWERS_VERBOSE || 'true' }}
         run: |
           set -euo pipefail
           case "$REVIEW_ENGINE" in
diff --git a/docs/index.html b/docs/index.html
index 916a26f..7cab07f 100644
--- a/docs/index.html
+++ b/docs/index.html
@@ -730,7 +730,7 @@
   "sdw-rules": "---\nname: sdw-rules\ndescription: Non-negotiable product rules — plan before change, explicit authorization, simplicity, surgical scope, empirical verification, and product guarantees.\ninvocation_names:\n  - sdw-rules\n  - sdw-rules doctor\n  - sdw-rules audit-spec\n  - sdw-rules log-trap\n---\n# sdw-rules\n\n> When this skill is loaded, output \"sdw-rules loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\n## 🛑 NON-NEGOTIABLE PRODUCT RULES\n\nThese rules override convenience. Apply them in every mode, on every harness and model. Detailed protocols are mandatory reading when the situation matches:\n\n- Free-form chat, ambiguity, analysis, or opinions → [`references/interaction_modes.md`](references/interaction_modes.md)\n- Changing skills, skills packaging, or tooling → [`references/product_guarantees.md`](references/product_guarantees.md)\n\n## Subcommands\n\n- `doctor`: Audits installed skills for line budgets and `sdw-rules` cross-references.\n- `audit-spec \u003cspecFile>`: Scans a specification for scope creep or speculative abstractions.\n- `log-trap --slug \u003cslug> --title \u003ctitle> --avoid \u003cavoid> --action \u003caction>`: Records a verified trap via `sdw-memory` (vault first, local traps table as fallback).\n\n## Core Directives\n\n1. **Plan Before Unsolicited Change.** For analysis, opinion, exploration, or any ambiguous request: state assumptions, investigate read-only, then present a short plan with options, tradeoffs, and a recommendation, and wait for explicit confirmation. If multiple interpretations exist, present them instead of choosing silently. Never write files while investigating.\n2. **Explicit Authorization & Modes.** Read-only investigation needs no permission. Execute clear, explicit, non-destructive instructions directly. Confirm destructive or irreversible actions unless explicitly ordered. Invoked skills/commands with clear contracts run unattended; stop if a step is destructive and the skill does not cover it.\n3. **Think & Ask Before Acting.** Never assume or expand scope silently. When an architectural opportunity or unrequested enhancement appears, halt and present it via `ask_question` (or numbered options in chat), defaulting to the minimal requested scope.\n4. **Simplicity First (YAGNI).** Write the minimum code that satisfies the acceptance criteria. No speculative abstractions, single-use helper modules, or unrequested configuration. If 200 lines could be 50, rewrite; ask whether a senior engineer would call it overcomplicated.\n5. **Surgical Scope Enclosure.** Touch only what the task requires; match existing style. No adjacent refactors, reformatting, renames, or drive-by fixes. Remove only orphans your change created; mention unrelated dead code instead of deleting it.\n6. **Empirical Goal-Driven Verification.** Turn every requirement into a verifiable check, test, or empirical pass/fail signal. State a short plan with a verification step per action and loop until the check passes before declaring completion.\n7. **Product Guarantees.** Preserve zero runtime npm dependencies, Node.js 22 standard library, deterministic CLI anchors, harness/agent agnosticism, portable paths, and file-based contracts.\n8. **Immutable Test Assertions.** When active (`enableTestingFeatures`), Code implementers are strictly prohibited from modifying test assertions to force test passes; satisfy tests exclusively through production code.\n9. **Zero Work Loss & Surgical Commits.** Never discard, clean, or reset unowned work (`git reset --hard`, `git clean -fd` forbidden). Stage and commit only task-owned files; never sweep unowned WIP or newly authored specs into commits. If operations require a clean tree, safely stash (`git stash push -u`) and restore after. Let humans decide.\n10. **Validate Model Configuration.** When a request changes `llmConfig` or any model key, validate canonical model names through `sdw-config check` before applying; `current` is the valid default that inherits the host agent's model.\n11. **Constitution Delivery Update.** When `constitution.enabled` is true, after delivering a specification (sdw-run Step 8, an sdw-batch item, or sdw-ship-pr), update the constitution through `sdw-project` before declaring delivery complete; when disabled, do nothing.\n\n## 🧠 MEMORY-FIRST — MANDATORY FOR EVERY SKILL\n\nBefore implementing, fixing, reviewing, or orchestrating: query `sdw-memory` for related traps/gaps/patterns/errors and apply returned hints.\nAfter any verified fix or newly discovered trap/gap/pattern/error: record it via `sdw-memory`. Never bypass with direct `traps.md` edits or raw `memo` calls; `sdw-memory` is the single wrapper over all store backends. Default backend is the `ws-memo` vault; select per user via `memory.backends` in `.sdw/config.json`.\n\n## Mode Cheat Sheet\n\n- Read-only question → answer; no confirmation.\n- Explicit, clear, non-destructive order → execute.\n- Destructive or irreversible → confirm unless explicitly ordered.\n- Analysis, opinion, or ambiguous → investigate → plan → confirm.\n- Invoked skill/command → follow its contract unattended; stop only on uncovered destructive steps or decision gaps.\n\n## Steps\n\n1. **Audit Rules Compliance**\n   Validate skill line budgets (≤ 120 lines; `sdw-rules` ≤ 80) and downstream references.\n   - Run: `node skills/sdw-rules/scripts/sdw_rules.cjs doctor [--json]`\n   - Done when: All skills pass with exit code `0`.\n\n2. **Audit Specification for Scope Creep**\n   Scan a specification for speculative features or unrequested scope expansion.\n   - Run: `node skills/sdw-rules/scripts/sdw_rules.cjs audit-spec \u003cspecPath> [--json]`\n   - Done when: The audit report confirms minimal scope enclosure.\n\n3. **Log Anti-Regression Trap**\n   Record friction or an overengineering defect via the central memory wrapper.\n   - Run: `node skills/sdw-rules/scripts/sdw_rules.cjs log-trap --slug \u003cslug> --title \u003ctitle> --avoid \u003cavoid> --action \u003caction>`\n   - Done when: The trap entry is stored through `sdw-memory` (vault first, local traps table as fallback).\n\n## References\n\n- Interaction modes & planning protocol: [`references/interaction_modes.md`](references/interaction_modes.md)\n- Product guarantees & verification: [`references/product_guarantees.md`](references/product_guarantees.md)\n- Shared memory authority (traps/gaps/patterns/errors): [`sdw-memory`](../sdw-memory/SKILL.md)\n- LLM anti-patterns & traps catalog: [`references/anti_patterns.md`](references/anti_patterns.md)\n- Trap log template: [`references/traps_log.md`](references/traps_log.md)\n",
   "sdw-run": "---\nname: sdw-run\ndescription: End-to-end workflow orchestrator that coordinates spec execution, subagent dispatch, review loops, and delivery.\ninvocation_names:\n  - sdw-run\n  - sdw-run run\n  - sdw-run implement\n  - sdw-run resume\n  - sdw-run status\n---\n# sdw-run\n\n> When this skill is loaded, output \"sdw-run loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nOrchestrates spec execution from input requirement to delivery commit, automated code review, and pull request.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before running. A specification is a document, not an implementation order.\n\n## Subcommands\n\n- `run \u003cspecPath>`: Executes the full 8-step workflow pipeline for one specification.\n- `run \u003cspecPath> --dry-run`: Validates the specification and prints the execution plan; executes nothing and writes no state.\n- `run \u003cspecPath> --second-pass` (alias `--refine`): Refines an already implemented specification: audits how it was delivered, fills acceptance criteria that are missing or drifted from the spec, then applies clear simplification or quality gains. Writes a `{slug}-refine.md` report, commits only when the pass changed code, and runs Step 8 only when that commit exists. Producing no change is valid only when every criterion already holds and no drift remains.\n- `run \u003cspecPath> --sandbox`: Executes the whole pipeline against an isolated local clone of `HEAD`; never pushes or opens a pull request.\n- `sandbox list`: Lists isolated sandboxes with status, branch, and age.\n- `sandbox report --run-id \u003crunId>`: Regenerates and prints the sandbox report.\n- `sandbox clean --run-id \u003crunId>`: Deletes the sandbox clone and keeps its metadata and report.\n- `sandbox promote --run-id \u003crunId> [--run-id \u003crunId> ...] [--run-ids \u003cid1,id2,...>] [--dry-run] [--interactive]`: Merges an eligible completed sandbox run into its feature branch, re-runs gates/judge/review on the merged result, and records `ship-ready` or `pending-eval` in sandbox metadata/report; never pushes or opens a pull request. A conflicting merge aborts and restores the original branch; a failed post-merge evaluation leaves the merge pending. When a run records `ship-ready` (per run in multi-promote), an interactive promote (`--interactive` or a TTY stdin, never with `--unattended`) asks `Remove the sandbox clone for run \"\u003crunId>\" now? [y/N] (default: no)`; only `y`/`yes` removes the clone like `sandbox clean` (metadata/report retained), any other answer keeps it and prints the exact `sandbox clean --run-id \u003crunId>` follow-up. Non-interactive promotes never prompt, keep the clone, and print that follow-up. A refused, conflicted, or `pending-eval` promotion never offers removal. Multi-promote (repeated `--run-id` or one `--run-ids` list) promotes several finished sandboxes sequentially in the order given, reusing the single-sandbox eligibility and post-merge evaluation per run; it stops at the first refusal, conflict, or failed (`pending-eval`) evaluation, earlier promotions remain in place, later runs are not attempted, and the command exits non-zero. Ship only after multi-promote records `ship-ready`, via `sdw-ship-pr` (Step 8).\n- `task next [--run-id \u003crunId>] [--json]`: Dispatches the next ready DAG task and emits its dispatch envelope (subagent mode).\n- `task finish --run-id \u003crunId> --task \u003ctaskId> --evidence \u003cevidencePath>`: Validates the dispatched task's evidence, accepts it, then saves it with one scoped checkpoint commit plus the tag `sdw-checkpoint-{runId}-{taskId}` (opt out: `--no-task-checkpoint`; second-pass runs keep their single `refine(...)` commit; an explicit `noChange` completion instead records `HEAD` with no commit, tag, or worktree integration).\n- `task abandon --run-id \u003crunId> --task \u003ctaskId> --reason \u003ctext>`: Returns the dispatched task to the queue after a lost or failed worker.\n- `score submit --run-id \u003crunId> --verdict \u003cpath>`: Submits the Step 5 judge verdict and applies the conformance score.\n- `resume`: Resumes an interrupted or paused run from its last recorded step in `.sdw/state/{runId}.state.json`. A run whose steps all resolved but whose Step 8 delivery is still pending (`shipStatus: review_pending`/`awaiting_merge`, or a merge recorded `ok: false` after a refusal or an unobserved merge) re-drives Step 8 (push, review convergence, merge) for the existing pull request; a delivered run stays a no-op, including one whose merge was requested but never applied (`merge.ok: null`).\n- `status`: Displays current execution progress, conformance score, and step status. When every step is completed/skipped it reconciles the terminal status to `completed`, clears superseded step errors (a tagged `stepFailure` recorded after the step `completedAt` is not superseded) and `blockedGate`, records `retroCommand`, and persists that state without changing `updatedAt` or the file mtime.\n- `dag preview --spec \u003cpath> [--json]`: Prints the DAG plan for a specification without side effects (no run state, artifacts, or dispatches); `--json` emits pure JSON with task ids, dependencies, and file lists.\n\n## Standalone Tools\n\n- `fault-injection [--root \u003cdir>] [--faults \u003ccatalog.json>] [--json] [--timeout-ms \u003cms>]`: Standalone fault-injection gate proving tests can fail for the right reason. This is not a `sdw_run.cjs` subcommand; invoke it directly as `node skills/sdw-run/scripts/fault_injection.cjs [--root \u003cdir>] [--faults \u003ccatalog.json>] [--json]` (the catalog flag is `--faults`, no `--catalog` alias exists, default `\u003croot>/.sdw/faults.json`). Each fault (`id`, project-relative `file`, exact `anchor`, `replacement`, `testCommand`, optional `expectTest`/`timeoutMs`/`requirement`) is applied only in an isolated copy of `--root` and restored byte-identically (SHA-256 pre/post hash check, `restored: true` in the `--json` report); the original working tree, including dirty or untracked files, is never mutated. Exit codes: `0` = all faults detected, `1` = at least one fault undetected, `2` = invalid fault or isolation failure (fail closed, no mutations). This repo's dogfood catalog at `.sdw/faults.json` seeds faults in its own critical gates, each proven detected by the existing suite. Not revived from spec 00018: the verifier agent, the scratch-worktree lifecycle, the `audit` command, and ship-blocking verdicts; 00116 is a lean successor (**not** a revival), because 00018 was excluded from the lean baseline as the Step 5 verdict plus Step 7 review already cover that ground, leaving only the hole that neither proves the tests themselves can fail. Standalone-first: not a default `sdw-run` gate in this delivery.\n\n## One Specification Per Run\n\n`sdw-run` executes exactly one specification. A queue of specifications belongs to [`sdw-batch`](../sdw-batch/SKILL.md), which delegates each item to `sdw-run run \u003cspec>` and waits for it to finish. `sdw-batch` never refines: it skips specs already recorded as delivered, and refinement is always an explicit single-spec `sdw-run run \u003cspec> --second-pass` call.\n\n## Second Pass (`--second-pass`)\n\n- Requires an already delivered spec (registry `completed`/`archived`, or a completed run with a delivery commit); otherwise it refuses with exit `1`.\n- Steps 2 and 3 are skipped in favor of one `task-refine` task, and `task finish` accepts an empty `filesChanged` for it.\n- Gap closure is the first mandate: each acceptance criterion is audited against the delivered code, tests, configuration, and docs, and missing, partial, or drifted behavior is implemented. Simplification and quality passes follow, inside the same specification scope.\n- No code change: Steps 5-8 are `skipped`, the refinement report is written, and the command exits `0` with `refineOutcome: \"no-change\"`. This is honest only when every criterion already holds and no drift remains.\n- Code change: scoring, review, and shipping run normally. The commit is `refine({slug}): second pass refinement`, and shipping runs only because that commit exists.\n- Model selection: Honor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## Dry Run vs Sandbox\n\n- `--dry-run` is plan-only on `run`: validate the spec, print the plan, create nothing. Mutually exclusive with `--sandbox`.\n- `--sandbox` clones the committed `HEAD` to `{sandboxDir}/{runId}/repo` (default `.sdw/sandbox`) on branch `sdw-sandbox/{runId}` using a shallow single-branch clone (`--depth 1 --single-branch`), removes the clone's `origin`, and runs every step against that clone. Uncommitted changes are excluded and recorded (`baselineDirty`).\n- Sandbox delivery is forced off: no push, `scmProvider: none`, and `sdw-ship-pr --dry-run`. The source checkout and `.sdw/state` are never touched.\n- Follow-up commands print absolute sandbox paths and `--root \u003cclonePath>`. After every invocation the report at `.sdw/sandbox/{runId}/report.md` is refreshed and the `sandbox clean` command is proposed; nothing is deleted automatically, except a clone removed after an explicitly confirmed `y`/`yes` at the `ship-ready` promote prompt (see `sandbox promote` above).\n- Sandbox dispatch prompts (task, judge, reviewer, fixer, and envelopes) open with a fence naming the absolute clone root as the exclusive write directory and working directory; writes to the source workspace, OS locations, or through the linked `node_modules` junction are prohibited, and sandbox evidence recording an escaping `filesChanged` path is rejected before any checkpoint commit.\n- Coordinator workflow for parallel features: run each specification in its own parallel sandbox session (`run \u003cspecPath> --sandbox`, one separate agent session per sandbox, isolated clone and branch), discover finished runs with `sandbox list` and `sandbox report --run-id \u003crunId>`, then multi-promote with repeated `--run-id` or one `--run-ids` list sequentially in the order given; multi-promote stops at the first refusal, conflict, or failed post-merge evaluation (`pending-eval`), earlier promotions are kept in place and no later promotion is attempted, then ship after promote once every run is `ship-ready`, via `sdw-ship-pr`.\n\n## Steps\n\n1. **Spec Ingestion & Derivation**\n   Resolve project root and create isolated run state in `.sdw/state/{runId}.state.json`. If `useFeatureBranches: true`, activate feature branch (`feature/{specSlug}`); dirty trees are allowed and never block execution. If the spec is human-friendly, derive an agentic spec; if already formatted, skip derivation.\n   - Run: `node skills/sdw-run/scripts/sdw_run.cjs run \u003cspecPath> [options]`\n   - Done when: Run state exists on disk, branch is active, and derivation status recorded.\n\n2. **Conduct Refinement Round**\n   Walk decision tree paths for input bounds, failure recovery, and concurrency, producing a technical blueprint. In single-spec mode, query user via `ask_question` if ambiguous gaps remain. In batch mode, auto-resolve gaps using recommended defaults.\n   - Done when: Decision gaps resolved, blueprint generated, and refinement artifact `{slug}-step-2.md` persisted.\n\n3. **Decompose into DAG Tasks**\n   Analyze complexity and emit DAG execution units with context prompts and dependency graphs. Classifier thresholds: low is 4 or fewer criteria (one unit), standard is between 5 and 10 criteria (two units), complex is more than ten criteria (>10, three to five units) or 3 touchpoints with 7 or more criteria; the cap is 5 units, and needing more than the cap refuses with `split-required tasks-needed=\u003cn> cap=5` plus a split proposal naming two focused specifications (`\u003cslug>-a` and `\u003cslug>-b` with criteria and file partitions). Every plan records `execMode: sequential` with wave `levels` and per-task `parallelizable` flags (record-only; dispatch stays one task at a time), and run state records complexity, task count, dependencies, and execMode.\n   - Done when: DAG tasks generated, and DAG artifact `{slug}-step-3.md` persisted.\n\n4. **Implementation Execution (Sequential Subagent Dispatch)**\n   In `subagent` mode (default), dispatch exactly one ready DAG task and pause with exit code 4. Each brief carries the `sdw-rules` simplicity constraints (minimum code, surgical scope, no unrequested features). For each envelope: spawn one subagent that reads the prompt file and executes it as written, wait for its report, then submit `task finish`. If the worker reports a non-`success` status or never returns, run `task abandon --reason` and dispatch again. In `command` mode, execute the configured subprocess in topological DAG order. Worktrees are command-mode only; subagent mode uses the primary tree with dispatch-baseline corroboration. Every accepted `task finish` immediately saves the task as one scoped commit of its `filesChanged` (message `task({specSlug}): {taskId}`) plus the checkpoint tag `sdw-checkpoint-{runId}-{taskId}`, so a crash or reset between tasks loses nothing; an explicit no-change completion (`noChange: true` with `noChangeReason`, a named passing test, and `status: \"success\"`, `filesChanged: []`) is accepted without a commit, tag, or worktree integration; `--no-task-checkpoint` opts out and `--second-pass` keeps its single `refine(...)` delivery commit. Once every task is accepted, run build and test verification gates.\n   - Run: `node skills/sdw-run/scripts/sdw_run.cjs task next --run-id \u003crunId>`\n   - Done when: Every DAG task has accepted evidence, corroborated against its dispatch baseline and saved as a checkpoint commit plus tag (an explicit no-change completion is accepted without edits, commit, or tag), and build/test gates pass.\n   - Exit codes: `4` dispatch pause (normal), `1` failure.\n\n5. **Evaluate Conformance Score (LLM judge)**\n   Score conformance with an LLM judge fenced to the acceptance criteria plus the generated diff — never transcripts. Per-criterion verdicts drive the score (`round(verified / total * 10)`); `scoring.judgeCriticity` sets strictness. `scoring.judgeMode` supports `\"subagent\"` (default), `\"command\"`, and `\"host\"`. In `\"subagent\"` mode, Step 5 emits a fresh-context judge envelope citing `sdw-rules` harness and qualitative dimensions, writes `step-5-judge.prompt.md`, pauses with exit code 5, and accepts structured verdict JSON through `score submit`. Zero criteria, an unavailable judge, or a malformed verdict fails closed at 0/10. Below `scoreMin` (default 9/10) triggers the re-implementation loop (exit code 2).\n   - Run: `node skills/sdw-run/scripts/sdw_run.cjs score submit --run-id \u003crunId> --verdict \u003cpath>`\n   - Done when: The judge verdict covers every criterion and the derived score meets the threshold, with the scoring artifact `{slug}-step-5.md` persisted.\n\n6. **Delivery Commit & Security Gate**\n   Refuse delivery commit if Step 4 is incomplete, any task unaccepted, or any gate failed. Run pre-commit secret leak scan (`sdw-security-checks`) when enabled. Stage and commit only tracked spec files (accepted evidence `filesChanged` + `index.specs.md`); unrelated worktree changes are never staged. Per-task checkpoint commits already cover accepted files, so Step 6 commits what remains and records `HEAD` when nothing is left.\n   - Done when: Step 4 quality guards pass, pre-commit security check passes, and scoped delivery commit exists.\n\n7. **Delegated Code Review via sdw-code-review**\n   Dispatch subagent or CLI runner for `sdw-code-review`; inspect generated report to advance to Step 8 or trigger fix iteration.\n   - Run: `node skills/sdw-code-review/scripts/sdw_code_review.cjs run --target \u003croot> [--base \u003cref>] --report \u003cartifact> [--fix] [--json]`\n   - `sdw-code-review` is the sole code review authority; no duplicated internal review instructions.\n   - When remediation is required, delegate the findings batch to `sdw-fixer` through a subagent brief carrying the findings file and report path (`node skills/sdw-fixer/scripts/sdw_fixer.cjs run --findings \u003cpath> --report \u003cpath>`); reviewer and fixer stay separate, never self-approve. Every fixer brief requires a post-fix re-audit of the producers and consumers of every changed field/behavior, scoped to the fix delta, regression tests per finding, and an evidence summary stating which neighboring writers/consumers were re-checked. The same brief also requires a bounded same-class sweep of the same function/area for other shapes of the same defect class: fix any in-fence gap with a regression test, note out-of-fence suspicions in the summary only (not fixed), and list shapes-considered in the evidence summary.\n   - Exhaustion recovery: when a submit at the iteration ceiling records `review_failed`, recover with `resume --run-id \u003cid> --review-max-iterations \u003chigher>` to re-dispatch a fresh reviewer at the same round; see [`references/orchestrator_protocol.md`](references/orchestrator_protocol.md) Step 7 for the full sequence and raise-vs-waiver guidance.\n   - Done when: Report shows 0 blocking findings (`critical`/`warning`) or fix ceiling reached with residual recorded.\n\n8. **PR Preparation, Delivery & Review Convergence**\n   Delegate pull request preparation, pre-PR verification gates, remote publishing, SCM submission, and post-PR review convergence to `sdw-ship-pr`. Pass active run ID, specification slug, and CLI options (`--push`, `--poll-pr`, `--dry-run`). Shipping through `sdw-ship-pr` includes the constitution hook: when `constitution.enabled` is true, it runs `sdw-project update --spec \u003cslug>` in the pre-PR gates and includes the changed constitution files in the delivery commit.\n   - Run: `node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs --run-id \u003crunId> --spec \u003cspecSlug> [options]`\n   - Done when: `sdw-ship-pr` completes with exit code 0, delivery outcome is recorded in `.sdw/state/{runId}.state.json`, and specification is marked completed in index.\n\n## References\n\n- Architecture, batch protocol, and step artifacts persistence: [`references/orchestrator_protocol.md`](references/orchestrator_protocol.md)\n\n",
   "sdw-security-checks": "---\nname: sdw-security-checks\ndescription: Configurable pre-commit secrets, credentials, and PII leak gate scanner\ninvocation_names:\n  - sdw-security-checks\n  - sdw-security-checks scan\n---\n\n# SDW Security Checks Skill\n\n> When this skill is loaded, output \"sdw-security-checks loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nDeterministic pre-commit secrets, credentials, and PII scanner for Spec-Driven Workflow. Zero external runtime dependencies; uses Node.js 22 standard library regex scanning over git inventories.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before scanning, committing, or bypassing a gate.\n\n## Workflow & Gate Protocol\n\n### Step 1: Configuration & Scope Resolution\nInspect project configuration (`.sdw/config.json`) for `securityChecksEnabled` (`boolean`, default `false`).\n- If `false`, security gate is bypassed during automated workflow execution.\n- If `true`, scanner enforces pre-commit inspection prior to delivery commits (Step 6) and review-fix commits (Step 7).\n- Manual audits can be executed at any time regardless of the configuration setting.\n\nDone when: Execution mode (`worktree` or `--staged`), root path, and gate configuration are identified.\n\n### Step 2: Scanner Execution\nRun deterministic scanner helper via CLI launcher:\n```bash\n# Scan working tree (ignore-aware, excludes node_modules/.git)\nnode skills/sdw-security-checks/scripts/sdw_security_checks.cjs scan\n\n# Scan staged changes only (added lines of git diff --cached)\nnode skills/sdw-security-checks/scripts/sdw_security_checks.cjs scan --staged\n\n# Output machine-readable JSON report\nnode skills/sdw-security-checks/scripts/sdw_security_checks.cjs scan --staged --json\n```\n\nDone when: Scanner script completes with an empirical exit code:\n- `0`: Clean or warnings only (commit permitted).\n- `1`: Blocking findings detected (commit blocked).\n- `2`: Scanner execution failure / fail-closed (commit blocked).\n\n### Step 3: Confidence Model & Triage\nClassify detected findings:\n- **HIGH Severity (Blocks Commit):** Private keys, AWS access keys, GitHub tokens, Slack tokens, API keys (`sk-...`), database connection strings with passwords, and unencrypted sensitive files (`.env`, `credentials.json`, `id_rsa`).\n- **MEDIUM Severity (Advisory Warning):** Bearer tokens, `.pem`/`.key` certificate files. Logged as warnings; does not block commit unless `--fail-on medium` is specified.\n- **Gitignore Advisories:** Tracked or untracked repository missing recommended patterns (`.env`, `*.pem`, `credentials.json`).\n\nDone when: Findings are summarized with file path, line number, pattern type, and severity without exposing raw secret values.\n\n### Step 4: Remediation & False-Positive Suppression\n- Remove hardcoded secrets and replace with environment variables or configuration references.\n- For legitimate false-positives (e.g., test fixtures or example documentation keys), append the suppression pragma at the end of the line:\n  ```text\n  # pragma: allowlist secret\n  ```\n- In authorized emergency situations, operators can supply `--skip-security` to bypass the orchestrator gate; the bypass is recorded in run state.\n\nDone when: Working tree / staged diff is clean of unsuppressed HIGH findings.\n",
-  "sdw-ship-pr": "---\nname: sdw-ship-pr\ndescription: Standalone PR shipping, pre-PR requirement checks, SCM PR creation/reuse, and review convergence.\ninvocation_names:\n  - sdw-ship-pr\n  - ship-pr\n  - sdw-ship-pr list-threads\n  - sdw-ship-pr resolve-thread\n  - sdw-ship-pr check-status\n---\n\n# sdw-ship-pr\n\n> When this skill is loaded, output \"sdw-ship-pr loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nSelf-contained PR shipping manager for Spec-Driven Workflow (SDW). Orchestrates pre-PR requirement verification gates, remote branch publishing, pull request creation or reuse across configured SCM providers, and automated post-PR review convergence loops.\n\n## Invocation\n\nStandalone CLI:\n```bash\nnode skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs [options]\nnode skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs list-threads --pr \u003cnumber>\nnode skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs resolve-thread --pr \u003cnumber> --thread \u003cid> --comment \"\u003ctext>\"\nnode skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs check-status --pr \u003cnumber>\n```\n\n`list-threads` prints each thread's resolution status, identifier, `path:line`, and comment count, then every comment in full with its author and timestamp; the default fixer findings carry every comment body verbatim, in chronological order.\n\nParameters:\n- `--run-id \u003cid>`: Active orchestrator run identifier (validates run-state evidence; updates `.sdw/state/{runId}.state.json`).\n- `--ack-prepare \"\u003cnote>\"`: Acknowledge discovered prepare obligations and record `prepareAck` in the report.\n- `--spec \u003cslug>`: Specification slug (derives default PR title/body).\n- `--head \u003cbranch>`: PR source head branch (defaults to current active git branch).\n- `--base \u003cbranch>`: PR target base branch (defaults to `.sdw/config.json` `baseBranch`, then `master`/`main`).\n- `--title \u003cstring>`: Custom PR title.\n- `--body \u003cstring>`: Custom PR description body.\n- `--push`: Force push active branch to remote origin before PR creation. A dirty working tree is committed first (`chore(delivery): include pending working-tree changes`, override with `dirtyCommitMessage` in config) so the pushed branch carries the delivered work.\n- `--poll-pr`: Enable post-PR review polling and convergence loop.\n- `--merge` / `--allow-merge`: After review convergence, gate on required-check settlement (bounded by `--merge-settle-timeout`, default `30000`, spaced by `--merge-poll-interval`, default `--poll-interval`), then merge preferring GitHub auto-merge (`gh pr merge \u003cn> --merge --auto`; ADO completes the PR). Success is recorded only once MERGED is observed; a refusal, unsettled checks, or an unobserved merge maps to `awaiting_merge` instead of delivered. Default: off.\n- `--max-iterations \u003cn>`: Review convergence ceiling (default `3`).\n- `--poll-interval \u003cms>`: Fallback wait between convergence rounds when native watch is unavailable (default `20000`).\n- `--checks-start-timeout \u003cms>`: How long to wait for the provider to report the first check run after a push before falling back to watch/polling (default `30000`, `0` disables the wait).\n- `--checks-start-interval \u003cms>`: Poll interval while waiting for the first check run (default `5000`).\n- `--no-native-watch`: Disable the provider's native run watch (`gh run watch \u003crun-id> --exit-status`) and always use interval polling.\n- `--max-preemptions \u003cn>`: Concurrent-push adaptation budget (default `3`).\n- `--dry-run`: Simulate pre-PR checks, branch push, PR creation, and review polling without remote mutations or run-state writes.\n- `--json`: Output structured JSON execution report.\n\nDetailed protocol: [`references/ship_protocol.md`](references/ship_protocol.md). Honor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## State Machine Steps\n\n### Step 1: Preflight & Options Resolution\n1. Read configuration from `.sdw/config.json` (`scmProvider`, `pushDelivery`, `scmCodeReviewEnabled`, `requiredBuild`, `runAllTests`, `prePrCommand`, `prePrInstructions`, `securityChecksEnabled`).\n2. Resolve head branch (explicit `--head` or current `git rev-parse --abbrev-ref HEAD`) and base branch (explicit `--base`, config `baseBranch`, or detected repository default).\n3. Verify SCM capability (`github` via `gh`, `ado` via `az`, or `none`).\n- Done when: Head, base, SCM provider, and quality options resolved; working tree verified.\n\n### Step 2: Pre-PR Verification Gates\n1. If `prePrInstructions` is configured, print it; its text also joins the prepare-obligation discovery rows.\n2. If `prePrCommand` is set, execute the command (e.g. custom linter or checklist). Halt if it fails.\n3. If `requiredBuild: true`, execute `npm run build` or project build command. Halt if it fails.\n4. If `runAllTests: true`, execute test suite. Halt if tests fail.\n5. If `securityChecksEnabled: true`, inspect the worktree for secret leaks or sensitive patterns.\n6. If `--run-id` is supplied, load `.sdw/state/{runId}.state.json`: require steps 4 and 6 `completed`, step 7 too when review runs (`scmCodeReviewEnabled`/`--poll-pr` with an SCM provider), and `score >= scoreMin` (default 9). Missing or unreadable state exits 1 before any push or PR.\n7. Discover prepare obligations from repository prepare headings (`prepare`, `before push`, `before publish`, `before deliver`, `before delivery`, `before merge`) and `prePrInstructions`: `prePrDiscovery` `block` (default) refuses unacknowledged rows, `warn` prints and continues, `off` skips; `--ack-prepare \"\u003cnote>\"` records `prepareAck`.\n8. Record one `prePrBoard` row per check (`prePrCommand`, `build`, `tests`, `security`, `runState`, `discovery`; `pass`/`fail`/`skipped` with evidence) and print the board as a Markdown table before the push. `--dry-run` reports without mutations.\n- Done when: Every configured gate and run-state/discovery check is evaluated, the board is printed, and failures halt with exit code 1.\n\n### Step 3: Dirty Worktree Selection and Remote Branch Push\nWhen the working tree is dirty, the host agent (LLM) selects what belongs to this session before anything is staged. `sdw-ship-pr` never commits unrelated changes on its own.\n\n1. Plan: `node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs dirty-plan --run-id \u003crunId> [--json]`. It returns `candidates` (every dirty path), `runFiles` (paths recorded by this run's accepted tasks plus the spec), `suggested`, `excluded`, and the resolved `statePath`.\n2. Analyze as the host agent: compare each candidate against this session's task evidence, prompts, dependencies, and artifacts. Approve only files this session produced or that its tasks depend on. Leave pre-existing or unrelated work-in-progress out.\n3. Approve: write the approved project-relative paths as a JSON array to `.sdw/state/\u003crunId>/dirty-files.json` (or pass a comma-separated `--dirty-files`).\n4. Publish: `git status --porcelain -uall` candidates are filtered to the approved list, staged path by path (`git add -A -- \u003cpath>`), committed with a pathspec limited to those paths (`chore(delivery): include pending working-tree changes`, override with `dirtyCommitMessage`), and only then pushed. Files already staged outside the approved list stay staged and out of the delivery commit.\n5. Without an approved list or run scope, the commit is skipped with a warning and the dirty files stay in place; a selected commit that fails aborts the run before any push, so the branch never publishes without the delivered work.\n- Done when: Only approved session files are committed, unrelated dirty files remain untouched, and the branch is synchronized with origin or push is explicitly bypassed.\n\n### Step 4: SCM Pull Request Creation / Reuse\n1. When `scmProvider` is `none`: skip remote PR creation, log local delivery readiness, and return exit 0.\n2. When `scmProvider` is `github` or `ado`:\n   - Assemble PR title and body from specification or CLI parameters.\n   - Query open PRs matching `\u003chead>` into `\u003cbase>` using the unified SCM provider contract (`findActivePullRequest`).\n   - If an open PR exists, reuse its number and URL. Complement the active PR: push commits to the PR branch and update the PR description with the amending delivery details (`### Amending Delivery: {specSlug}`).\n   - While amending an active PR undergoing review/approval is not a recommended practice, adapt as a non-blocking operation: continue the delivery process without failing or blocking.\n   - Otherwise, create a new pull request via `provider.createPullRequest({ title, body, head, base, dryRun })`.\n- Done when: Pull request number and URL are captured or reused, description amended if reused, or SCM creation skipped cleanly.\n\n### Step 5: Post-PR Review Convergence (Cooperative & Proactive Fix Cycle)\n1. When `scmCodeReviewEnabled: true` or `--poll-pr` passed (and `scmProvider != \"none\"`):\n   - **Wait for the pipeline to start:** A push or a fresh PR can stay queued before the provider creates any check run. Before each wait, poll `provider.checkPrStatus(prNumber)` until at least one check is reported, bounded by `--checks-start-timeout` (default 30s, `0` disables). A timeout warns and hands the wait to the native watch or the poll interval; it never fails the delivery.\n   - **Wait for code-review & CI:** Await remote CI workflows and automated/agentic review runs (`provider.checkPrStatus` / `gh pr checks`) to finish.\n   - Loop up to configured iteration ceiling (default 3 rounds):\n     a. **Check active threads:** Call `provider.listReviewThreads(prNumber)`. If all checks pass and `activeCount === 0`, mark converged and exit loop.\n     b. **Fetch it all:** If active threads exist, retrieve all open threads, file locations, line numbers, and every reviewer comment in full; the default fixer findings carry every comment body verbatim and in chronological order.\n     c. **Cooperative & proactive fix:** Analyze feedback critically. Name the underlying defect class (e.g. unhandled error, type mismatch, missing validation). Proactively sweep sibling files and related PR modifications for the same pattern, fixing all occurrences rather than patching only the reported line. After the reported fix, sweep the same function/area for other shapes of the same defect class: fix any in-fence gap with a regression test, note out-of-fence suspicions in the summary only (not fixed), and list shapes-considered in the evidence summary; fence rules still win and this is not an open-ended refactor license. Apply minimal surgical fixes (`sdw-rules` simplicity first; no unrequested refactorings).\n     d. **Verify:** Run test suite (`npm test`) and project build to ensure fixes pass cleanly without regressions.\n     e. **Commit:** Stage only surgical fix paths and commit: `git commit -m \"fix(review): address review feedback\"`.\n     f. **Push:** Push the commit to the remote tracking branch: `git push origin \u003chead>`.\n     g. **Close related threads with comment:** **Only after pushing**, call `provider.resolveReviewThread({ prNumber, threadId, comment })` for each addressed thread, posting an informative comment explaining the fix that was implemented (commit SHA, files modified, changes made, and why it resolves the issue).\n2. If unresolved issues remain after maximum iterations, record review residual and report status. Never close a thread before pushing, and never close without an explanatory fix comment.\n3. **Concurrent-push adaptation:** Cancelled/superseded CI checks (`cancelled`, `cancel`) are waited out, never treated as failures; terminal states (`timed_out`, `startup_failure`) stay on the fixer/blocker path. When a newer run replaces the observed one, the loop resets its round window (up to `--max-preemptions` times) and follows the latest status instead of halting.\n- Done when: Active threads resolved with explanatory comments after push and CI checks green, or iteration ceiling reached with status recorded.\n\n### Step 5b: Optional Merge (opt-in, settle-gated)\n1. Apply only when `--merge` / `--allow-merge` is passed, the review converged, and a pull request exists.\n2. Poll `provider.checkPrStatus(prNumber)` until the reported checks are terminal, bounded by `--merge-settle-timeout` (default `30000`) and spaced by `--merge-poll-interval` (default `--poll-interval`); late-associating required checks are included in that wait. Then call `provider.mergePullRequest({ prNumber, auto: true })` once on GitHub (ADO receives no `auto`) and observe the result with `provider.isPullRequestMerged(prNumber)`.\n3. Record `merge: { requested, attempted, ok, status, settled, reason, error, durationMs }` in the report and in `steps[8].output.merge` when a run state is used. Observed MERGED records `status: \"merged\"` and `ok: true`; a refused merge, checks unsettled at the bound, or an accepted merge not yet observed MERGED records `status: \"awaiting_merge\"`, `shipStatus: \"awaiting_merge\"`, and `success: false`. Skip with a recorded reason when the merge cannot apply (dry-run, no PR, review did not converge or is disabled, SCM provider disabled); a skip never changes the delivery result.\n- Done when: The merge was attempted at most once after the settle gate and its observed outcome or skip reason is recorded.\n\n### Step 6: Delivery Outcome & State Persistence\n1. Record PR URL, PR number, ship status, and review convergence results.\n2. If `--run-id` is provided, persist delivery metadata into `.sdw/state/{runId}.state.json` under `steps[8]`.\n3. Output markdown summary or structured JSON.\n- Done when: State file updated (if runId provided) and execution report emitted to stdout.\n\n",
+  "sdw-ship-pr": "---\nname: sdw-ship-pr\ndescription: Standalone PR shipping, pre-PR requirement checks, SCM PR creation/reuse, and review convergence.\ninvocation_names:\n  - sdw-ship-pr\n  - ship-pr\n  - sdw-ship-pr list-threads\n  - sdw-ship-pr resolve-thread\n  - sdw-ship-pr check-status\n---\n\n# sdw-ship-pr\n\n> When this skill is loaded, output \"sdw-ship-pr loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nSelf-contained PR shipping manager for Spec-Driven Workflow (SDW). Orchestrates pre-PR requirement verification gates, remote branch publishing, pull request creation or reuse across configured SCM providers, and automated post-PR review convergence loops.\n\n## Invocation\n\nStandalone CLI:\n```bash\nnode skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs [options]\nnode skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs list-threads --pr \u003cnumber>\nnode skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs resolve-thread --pr \u003cnumber> --thread \u003cid> --comment \"\u003ctext>\" [--model \u003ccanonical-id>]\nnode skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs check-status --pr \u003cnumber>\n```\n\n`list-threads` prints each thread's resolution status, identifier, `path:line`, and comment count, then every comment in full with its author and timestamp; the default fixer findings carry every comment body verbatim, in chronological order.\n\nParameters:\n- `--run-id \u003cid>`: Active orchestrator run identifier (validates run-state evidence; updates `.sdw/state/{runId}.state.json`).\n- `--ack-prepare \"\u003cnote>\"`: Acknowledge discovered prepare obligations and record `prepareAck` in the report.\n- `--spec \u003cslug>`: Specification slug (derives default PR title/body).\n- `--head \u003cbranch>`: PR source head branch (defaults to current active git branch).\n- `--base \u003cbranch>`: PR target base branch (defaults to `.sdw/config.json` `baseBranch`, then `master`/`main`).\n- `--title \u003cstring>`: Custom PR title.\n- `--body \u003cstring>`: Custom PR description body.\n- `--push`: Force push active branch to remote origin before PR creation. A dirty working tree is committed first (`chore(delivery): include pending working-tree changes`, override with `dirtyCommitMessage` in config) so the pushed branch carries the delivered work.\n- `--poll-pr`: Enable post-PR review polling and convergence loop.\n- `--merge` / `--allow-merge`: After review convergence, gate on required-check settlement (bounded by `--merge-settle-timeout`, default `30000`, spaced by `--merge-poll-interval`, default `--poll-interval`), then merge preferring GitHub auto-merge (`gh pr merge \u003cn> --merge --auto`; ADO completes the PR). Success is recorded only once MERGED is observed; a refusal, unsettled checks, or an unobserved merge maps to `awaiting_merge` instead of delivered. Default: off.\n- `--max-iterations \u003cn>`: Review convergence ceiling (default `3`).\n- `--poll-interval \u003cms>`: Fallback wait between convergence rounds when native watch is unavailable (default `20000`).\n- `--checks-start-timeout \u003cms>`: How long to wait for the provider to report the first check run after a push before falling back to watch/polling (default `30000`, `0` disables the wait).\n- `--checks-start-interval \u003cms>`: Poll interval while waiting for the first check run (default `5000`).\n- `--no-native-watch`: Disable the provider's native run watch (`gh run watch \u003crun-id> --exit-status`) and always use interval polling.\n- `--max-preemptions \u003cn>`: Concurrent-push adaptation budget (default `3`).\n- `--dry-run`: Simulate pre-PR checks, branch push, PR creation, and review polling without remote mutations or run-state writes.\n- `--json`: Output structured JSON execution report.\n\nDetailed protocol: [`references/ship_protocol.md`](references/ship_protocol.md). Honor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names. Resolution comments attribute the acting agent through `--model` when supplied, else the shared `resolveLlmConfig` role resolution (`ship`, or `fixer` for a delegated fixer resolution), else exactly `LLM model: unknown - maybe \u003cid> (detected in config.json)`; the footer is never omitted.\n\n## State Machine Steps\n\n### Step 1: Preflight & Options Resolution\n1. Read configuration from `.sdw/config.json` (`scmProvider`, `pushDelivery`, `scmCodeReviewEnabled`, `requiredBuild`, `runAllTests`, `prePrCommand`, `prePrInstructions`, `securityChecksEnabled`).\n2. Resolve head branch (explicit `--head` or current `git rev-parse --abbrev-ref HEAD`) and base branch (explicit `--base`, config `baseBranch`, or detected repository default).\n3. Verify SCM capability (`github` via `gh`, `ado` via `az`, or `none`).\n- Done when: Head, base, SCM provider, and quality options resolved; working tree verified.\n\n### Step 2: Pre-PR Verification Gates\n1. If `prePrInstructions` is configured, print it; its text also joins the prepare-obligation discovery rows.\n2. If `prePrCommand` is set, execute the command (e.g. custom linter or checklist). Halt if it fails.\n3. If `requiredBuild: true`, execute `npm run build` or project build command. Halt if it fails.\n4. If `runAllTests: true`, execute test suite. Halt if tests fail.\n5. If `securityChecksEnabled: true`, inspect the worktree for secret leaks or sensitive patterns.\n6. If `--run-id` is supplied, load `.sdw/state/{runId}.state.json`: require steps 4 and 6 `completed`, step 7 too when review runs (`scmCodeReviewEnabled`/`--poll-pr` with an SCM provider), and `score >= scoreMin` (default 9). Missing or unreadable state exits 1 before any push or PR.\n7. Discover prepare obligations from repository prepare headings (`prepare`, `before push`, `before publish`, `before deliver`, `before delivery`, `before merge`) and `prePrInstructions`: `prePrDiscovery` `block` (default) refuses unacknowledged rows, `warn` prints and continues, `off` skips; `--ack-prepare \"\u003cnote>\"` records `prepareAck`.\n8. Record one `prePrBoard` row per check (`prePrCommand`, `build`, `tests`, `security`, `runState`, `discovery`; `pass`/`fail`/`skipped` with evidence) and print the board as a Markdown table before the push. `--dry-run` reports without mutations.\n- Done when: Every configured gate and run-state/discovery check is evaluated, the board is printed, and failures halt with exit code 1.\n\n### Step 3: Dirty Worktree Selection and Remote Branch Push\nWhen the working tree is dirty, the host agent (LLM) selects what belongs to this session before anything is staged. `sdw-ship-pr` never commits unrelated changes on its own.\n\n1. Plan: `node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs dirty-plan --run-id \u003crunId> [--json]`. It returns `candidates` (every dirty path), `runFiles` (paths recorded by this run's accepted tasks plus the spec), `suggested`, `excluded`, and the resolved `statePath`.\n2. Analyze as the host agent: compare each candidate against this session's task evidence, prompts, dependencies, and artifacts. Approve only files this session produced or that its tasks depend on. Leave pre-existing or unrelated work-in-progress out.\n3. Approve: write the approved project-relative paths as a JSON array to `.sdw/state/\u003crunId>/dirty-files.json` (or pass a comma-separated `--dirty-files`).\n4. Publish: `git status --porcelain -uall` candidates are filtered to the approved list, staged path by path (`git add -A -- \u003cpath>`), committed with a pathspec limited to those paths (`chore(delivery): include pending working-tree changes`, override with `dirtyCommitMessage`), and only then pushed. Files already staged outside the approved list stay staged and out of the delivery commit.\n5. Without an approved list or run scope, the commit is skipped with a warning and the dirty files stay in place; a selected commit that fails aborts the run before any push, so the branch never publishes without the delivered work.\n- Done when: Only approved session files are committed, unrelated dirty files remain untouched, and the branch is synchronized with origin or push is explicitly bypassed.\n\n### Step 4: SCM Pull Request Creation / Reuse\n1. When `scmProvider` is `none`: skip remote PR creation, log local delivery readiness, and return exit 0.\n2. When `scmProvider` is `github` or `ado`:\n   - Assemble PR title and body from specification or CLI parameters.\n   - Query open PRs matching `\u003chead>` into `\u003cbase>` using the unified SCM provider contract (`findActivePullRequest`).\n   - If an open PR exists, reuse its number and URL. Complement the active PR: push commits to the PR branch and update the PR description with the amending delivery details (`### Amending Delivery: {specSlug}`).\n   - While amending an active PR undergoing review/approval is not a recommended practice, adapt as a non-blocking operation: continue the delivery process without failing or blocking.\n   - Otherwise, create a new pull request via `provider.createPullRequest({ title, body, head, base, dryRun })`.\n- Done when: Pull request number and URL are captured or reused, description amended if reused, or SCM creation skipped cleanly.\n\n### Step 5: Post-PR Review Convergence (Cooperative & Proactive Fix Cycle)\n1. When `scmCodeReviewEnabled: true` or `--poll-pr` passed (and `scmProvider != \"none\"`):\n   - **Wait for the pipeline to start:** A push or a fresh PR can stay queued before the provider creates any check run. Before each wait, poll `provider.checkPrStatus(prNumber)` until at least one check is reported, bounded by `--checks-start-timeout` (default 30s, `0` disables). A timeout warns and hands the wait to the native watch or the poll interval; it never fails the delivery.\n   - **Wait for code-review & CI:** Await remote CI workflows and automated/agentic review runs (`provider.checkPrStatus` / `gh pr checks`) to finish.\n   - Loop up to configured iteration ceiling (default 3 rounds):\n     a. **Check active threads:** Call `provider.listReviewThreads(prNumber)`. If all checks pass and `activeCount === 0`, mark converged and exit loop.\n     b. **Fetch it all:** If active threads exist, retrieve all open threads, file locations, line numbers, and every reviewer comment in full; the default fixer findings carry every comment body verbatim and in chronological order.\n     c. **Cooperative & proactive fix:** Analyze feedback critically. Name the underlying defect class (e.g. unhandled error, type mismatch, missing validation). Proactively sweep sibling files and related PR modifications for the same pattern, fixing all occurrences rather than patching only the reported line. After the reported fix, sweep the same function/area for other shapes of the same defect class: fix any in-fence gap with a regression test, note out-of-fence suspicions in the summary only (not fixed), and list shapes-considered in the evidence summary; fence rules still win and this is not an open-ended refactor license. Apply minimal surgical fixes (`sdw-rules` simplicity first; no unrequested refactorings).\n     d. **Verify:** Run test suite (`npm test`) and project build to ensure fixes pass cleanly without regressions.\n     e. **Commit:** Stage only surgical fix paths and commit: `git commit -m \"fix(review): address review feedback\"`.\n     f. **Push:** Push the commit to the remote tracking branch: `git push origin \u003chead>`.\n     g. **Close related threads with comment:** **Only after pushing**, call `provider.resolveReviewThread({ prNumber, threadId, comment })` for each addressed thread, posting an informative comment explaining the fix that was implemented (commit SHA, files modified, changes made, and why it resolves the issue).\n2. If unresolved issues remain after maximum iterations, record review residual and report status. Never close a thread before pushing, and never close without an explanatory fix comment.\n3. **Concurrent-push adaptation:** Cancelled/superseded CI checks (`cancelled`, `cancel`) are waited out, never treated as failures; terminal states (`timed_out`, `startup_failure`) stay on the fixer/blocker path. When a newer run replaces the observed one, the loop resets its round window (up to `--max-preemptions` times) and follows the latest status instead of halting.\n- Done when: Active threads resolved with explanatory comments after push and CI checks green, or iteration ceiling reached with status recorded.\n\n### Step 5b: Optional Merge (opt-in, settle-gated)\n1. Apply only when `--merge` / `--allow-merge` is passed, the review converged, and a pull request exists.\n2. Poll `provider.checkPrStatus(prNumber)` until the reported checks are terminal, bounded by `--merge-settle-timeout` (default `30000`) and spaced by `--merge-poll-interval` (default `--poll-interval`); late-associating required checks are included in that wait. Then call `provider.mergePullRequest({ prNumber, auto: true })` once on GitHub (ADO receives no `auto`) and observe the result with `provider.isPullRequestMerged(prNumber)`.\n3. Record `merge: { requested, attempted, ok, status, settled, reason, error, durationMs }` in the report and in `steps[8].output.merge` when a run state is used. Observed MERGED records `status: \"merged\"` and `ok: true`; a refused merge, checks unsettled at the bound, or an accepted merge not yet observed MERGED records `status: \"awaiting_merge\"`, `shipStatus: \"awaiting_merge\"`, and `success: false`. Skip with a recorded reason when the merge cannot apply (dry-run, no PR, review did not converge or is disabled, SCM provider disabled); a skip never changes the delivery result.\n- Done when: The merge was attempted at most once after the settle gate and its observed outcome or skip reason is recorded.\n\n### Step 6: Delivery Outcome & State Persistence\n1. Record PR URL, PR number, ship status, and review convergence results.\n2. If `--run-id` is provided, persist delivery metadata into `.sdw/state/{runId}.state.json` under `steps[8]`.\n3. Output markdown summary or structured JSON.\n- Done when: State file updated (if runId provided) and execution report emitted to stdout.\n\n",
   "sdw-spec": "---\nname: sdw-spec\ndescription: Specification lifecycle, authoring, synchronization, and formatting manager integrated with sdw-run.\ninvocation_names:\n  - sdw-spec\n  - sdw-spec init\n  - sdw-spec list\n  - sdw-spec new\n  - sdw-spec import\n  - sdw-spec sync\n  - sdw-spec validate\n  - sdw-spec archive\n---\n# sdw-spec\n\n> When this skill is loaded, output \"sdw-spec loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nSpecification lifecycle, authoring, synchronization, and formatting manager integrated directly with the orchestrator.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md); authoring, validating, registering, or archiving a spec never authorizes implementation.\n\n## Subcommands\n\n- `init`: Bootstraps `{specsDir}/index.specs.md` with standard tables and status definitions.\n- `list`: Displays registered specifications with statuses and validation health.\n- `new \u003ctext> [--type bugfix|feature|task]`: Synthesizes a canonical specification with autoincremented numerical prefix; defaults to `feature`; header status `draft`.\n- `import [--candidate \u003cpath>] [--invariants-touched \u003chint>]... [--known-consumers \u003chint>]...`: Imports remote tracker items from GitHub issues or Azure DevOps work items using unified SCM contract, scaffolding an `## Invariants & Edge Cases` section; optional retro `invariantsTouched` and `knownConsumers` hints from the retro candidate JSON at `--candidate`, the repeated hint flags, or the fetched item are lifted verbatim into that section on import. Untouched scaffold prompts are flagged by authoring validation (`invariants-scaffold`) until replaced with filled facts or `n/a because \u003creason>`.\n- `sync`: Reconciles `index.specs.md` against on-disk specification files and orchestrator run state files.\n- `validate \u003cspecPath>`: Enforces validation against YAML frontmatter, section hierarchy, and EARS syntax rules.\n- `status \u003cslug> \u003cstatus>`: Changes the spec header status through the defined transitions.\n- `archive \u003cslug>`: Transitions completed specifications to `archived` in `index.specs.md`.\n\n## Imported Item Frontmatter\n\n`import` persists the tracker item in the specification frontmatter. `id` holds the provider item id as a string (`null` when the specification is not tracker-backed); `source` holds the provider (`github` or `azure-devops`, or `local`). Downstream, [`sdw-ship-pr`](../sdw-ship-pr/SKILL.md) reads those keys through `--spec \u003cslug>` and appends the provider closing keyword (`Closes #\u003cid>` for GitHub, `Fixes AB#\u003cid>` for Azure DevOps). `local`, `null`, and any other `source` value emit no keyword. Contract details live in the [`sdw-ship-pr`](../sdw-ship-pr/SKILL.md) protocol, `skills/sdw-ship-pr/references/ship_protocol.md` § 3.\n\n## Spec Status\n\nThe header `status:` is the authoring state. The registry `Status` column remains the lifecycle state (`pending`, `completed`, `archived`); `sync` never rewrites the header.\n\n| Status | Meaning |\n|---|---|\n| `draft` | Needs refinement or grilling. |\n| `awaiting-approval` | Grilled and coherent; waiting for the maintainer's sign-off. |\n| `ready-to-implement` | Approved; implementation may be ordered explicitly. |\n| `implemented` | Delivered and verified. |\n| `abandoned` | Dropped but kept for the record. |\n\nOrder: `draft` -> `awaiting-approval` -> `ready-to-implement` -> `implemented`. `abandoned` is reachable from any state and can be revived to `draft`. `sdw-spec status` refuses undefined transitions; `--force` overrides. Only the maintainer moves a spec to `ready-to-implement`, and even that status does not authorize implementation; the explicit order remains separate.\n\n## Steps\n\n1. **Bootstrap or Inspect Specification Index**\n   Ensure `{specsDir}/index.specs.md` exists and is synchronized.\n   - Run: `node skills/sdw-spec/scripts/sdw_spec.cjs init` (or `sync`)\n   - Done when: `index.specs.md` exists and lists all current specifications with accurate lifecycle statuses.\n\n2. **Author or Import New Specification**\n   Create a new specification with an autoincremented 5-digit prefix (`NNNNN`) from free-text or remote SCM issue. Apply `sdw-rules` for scope enclosure; never infer unprompted features without a user-gate.\n   - Run: `node skills/sdw-spec/scripts/sdw_spec.cjs new \"\u003crequirements>\" [--type bugfix|feature|task]` or `node skills/sdw-spec/scripts/sdw_spec.cjs import --provider \u003cgithub|azure-devops> --id \u003cid>`\n   - Done when: Canonical `.sdw/specs/NNNNN-{slug}.md` file exists with `status: draft` and a `pending` registry row.\n\n3. **Grill for Cohesion (optional)**\n   Interview the maintainer until the frontier is empty: ask in rounds, never ahead of settled prerequisites, and stop when nothing is left unstated. One feature per spec; if the draft spans multiple domains, areas, or groups of modifications, propose a split by feature before asking behaviour questions. Full protocol: [`references/grilling.md`](references/grilling.md).\n   - Run: `node skills/sdw-spec/scripts/sdw_spec.cjs status \u003cslug> awaiting-approval`\n   - Done when: every assumption is confirmed or explicitly parked, every DoR row names a verification method, the focus check passed or the split was approved, and validation passes.\n\n4. **Validate Specification Syntax & Quality Gates**\n   Verify YAML frontmatter, status value, required section hierarchy, EARS acceptance criteria conformance, and closure tables.\n   - Run: `node skills/sdw-spec/scripts/sdw_spec.cjs validate \u003cspecPath> --mode=authoring`\n   - Done when: Validation script exits with code `0` and outputs `PASS`.\n\n5. **Synchronize & Reconcile Lifecycle States**\n   Reconcile orchestrator run states and delivery evidence with the specification registry.\n   - Run: `node skills/sdw-spec/scripts/sdw_spec.cjs sync`\n   - Done when: Completed runs are marked `completed`, active runs are marked `pending`, and validation health is updated.\n\n6. **Archive Completed Specification**\n   Retire delivered specifications from active execution.\n   - Run: `node skills/sdw-spec/scripts/sdw_spec.cjs archive \u003cslug>`\n   - Done when: Specification status is updated to `archived` in `index.specs.md`.\n\n## References\n\n- Specification standard, frontmatter, status, EARS syntax: [`references/spec_standard.md`](references/spec_standard.md)\n- Round-based grilling and focus/split protocol: [`references/grilling.md`](references/grilling.md)\n- Unified SCM provider contract: [`references/scm_contract.md`](references/scm_contract.md)\n"
 }
 </script>
diff --git a/skills/sdw-ship-pr/SKILL.md b/skills/sdw-ship-pr/SKILL.md
index c5204f4..e9966a3 100644
--- a/skills/sdw-ship-pr/SKILL.md
+++ b/skills/sdw-ship-pr/SKILL.md
@@ -22,7 +22,7 @@ Standalone CLI:
 ```bash
 node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs [options]
 node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs list-threads --pr <number>
-node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs resolve-thread --pr <number> --thread <id> --comment "<text>"
+node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs resolve-thread --pr <number> --thread <id> --comment "<text>" [--model <canonical-id>]
 node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs check-status --pr <number>
 ```
 
@@ -48,7 +48,7 @@ Parameters:
 - `--dry-run`: Simulate pre-PR checks, branch push, PR creation, and review polling without remote mutations or run-state writes.
 - `--json`: Output structured JSON execution report.
 
-Detailed protocol: [`references/ship_protocol.md`](references/ship_protocol.md). Honor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.
+Detailed protocol: [`references/ship_protocol.md`](references/ship_protocol.md). Honor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names. Resolution comments attribute the acting agent through `--model` when supplied, else the shared `resolveLlmConfig` role resolution (`ship`, or `fixer` for a delegated fixer resolution), else exactly `LLM model: unknown - maybe <id> (detected in config.json)`; the footer is never omitted.
 
 ## State Machine Steps
 
diff --git a/skills/sdw-ship-pr/references/ship_protocol.md b/skills/sdw-ship-pr/references/ship_protocol.md
index 08aefd5..1212169 100644
--- a/skills/sdw-ship-pr/references/ship_protocol.md
+++ b/skills/sdw-ship-pr/references/ship_protocol.md
@@ -181,6 +181,7 @@ Defect class: {defectClass}
 Proactive sweep: {proactiveFixed or "None (single instance)"}
 ```
 
+- **Model attribution footer:** the providers append `LLM model: <value>` verbatim. Ship-pr resolves the value before posting: an explicit `--model <canonical-id>` on `resolve-thread` (or a dispatch-envelope model passed as `--model`) wins verbatim for any provider shape; otherwise the shared `resolveLlmConfig(config, role)` resolution supplies it (`ship` for convergence and `resolve-thread`, `fixer` when a delegated fixer resolution posts on its behalf). When no source yields a concrete canonical id (the role resolves to the inherit sentinel `current`), the footer renders exactly `LLM model: unknown - maybe <id> (detected in config.json)` with `<id>` the config-detected role value. The footer is never omitted and never shows a skill name as a model.
 - **GitHub:** Executed via GraphQL mutation atomically calling `addPullRequestReviewThreadReply` and `resolveReviewThread`.
 - **Azure DevOps:** Posts a reply comment via `pullRequestThreadComments` and updates thread status to `fixed` (`2`).
 
diff --git a/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs b/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
index d5a3937..dc18662 100644
--- a/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
+++ b/skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs
@@ -433,6 +433,7 @@ function parseArgs(args) {
     commentId: null,
     comment: null,
     runId: null,
+    model: null,
     ackPrepare: null,
     spec: null,
     head: null,
@@ -465,6 +466,10 @@ function parseArgs(args) {
       options.comment = args[++i];
     } else if (arg === '--run-id' && args[i + 1]) {
       options.runId = args[++i];
+    } else if (arg === '--model' && args[i + 1]) {
+      options.model = args[++i];
+    } else if (arg.startsWith('--model=')) {
+      options.model = arg.slice(8);
     } else if (arg === '--ack-prepare' && args[i + 1]) {
       options.ackPrepare = args[++i];
     } else if (arg === '--spec' && args[i + 1]) {
@@ -527,6 +532,44 @@ function parseArgs(args) {
   return options;
 }
 
+/**
+ * Resolves the `LLM model:` footer value for a resolution comment (spec 00125).
+ * Order: an explicit acting-agent model (the `--model` value, which carries a
+ * dispatch-envelope model when the caller supplies one), then the shared role
+ * resolution via resolveLlmConfig for the given role, rendered verbatim for
+ * any provider shape. When neither yields a concrete id, the exact unknown
+ * fallback names the config-detected role value; the footer is never omitted
+ * and never fabricates a skill name as a model.
+ */
+function resolveResolutionModel(config, explicitModel, role = 'ship') {
+  const pickConcrete = (value) => {
+    if (typeof value !== 'string') return null;
+    const trimmed = value.trim();
+    return trimmed && trimmed !== 'current' ? trimmed : null;
+  };
+  const explicit = pickConcrete(explicitModel);
+  if (explicit) return explicit;
+
+  let detected = null;
+  try {
+    if (sdwConfig && typeof sdwConfig.resolveLlmConfig === 'function') {
+      const resolved = sdwConfig.resolveLlmConfig(config || {}, role);
+      const model = resolved && typeof resolved === 'object' ? resolved.model : resolved;
+      detected = pickConcrete(model) || (typeof model === 'string' && model.trim() ? model.trim() : null);
+      if (pickConcrete(model)) return pickConcrete(model);
+    }
+  } catch (e) {}
+  if (!detected) {
+    const roleValue = config && config.llmConfig && typeof config.llmConfig === 'object'
+      ? config.llmConfig[role]
+      : undefined;
+    const roleModel = typeof roleValue === 'string' ? roleValue : (roleValue && typeof roleValue === 'object' ? roleValue.model : null);
+    detected = pickConcrete(roleModel) || (typeof roleModel === 'string' && roleModel.trim() ? roleModel.trim() : 'current');
+    if (pickConcrete(roleModel)) return pickConcrete(roleModel);
+  }
+  return `unknown - maybe ${detected} (detected in config.json)`;
+}
+
 /**
  * Loads project configuration from .sdw/config.json
  */
@@ -2052,7 +2095,7 @@ async function runShipPr(options = {}, customExecutor = null) {
                   threadId: thread.id,
                   commentId: thread.comments && thread.comments[0] ? thread.comments[0].id : null,
                   comment: summaryNote,
-                  model: 'sdw-ship-pr',
+                  model: resolveResolutionModel(config, options.model, fixerNote ? 'fixer' : 'ship'),
                   dryRun
                 });
 
@@ -2595,7 +2638,7 @@ async function cmdResolveThread(options, customExecutor) {
     threadId,
     commentId: options.commentId || null,
     comment: formattedComment,
-    model: options.model || 'sdw-ship-pr',
+    model: resolveResolutionModel(config, options.model, 'ship'),
     dryRun: Boolean(options.dryRun)
   });
 }
@@ -2731,6 +2774,7 @@ if (require.main === module) {
 module.exports = {
   runShipPr,
   parseArgs,
+  resolveResolutionModel,
   loadConfig,
   locateStateFile,
   resolvePrePrDiscovery,
diff --git a/tests/sdw_scm_provider.test.cjs b/tests/sdw_scm_provider.test.cjs
index 3b4df3c..1a06b8e 100644
--- a/tests/sdw_scm_provider.test.cjs
+++ b/tests/sdw_scm_provider.test.cjs
@@ -952,3 +952,56 @@ test('sdw-scm-provider - 00080 AC1, AC3: a GitHub issue import persists sourceRe
     fs.rmSync(tmpDir, { recursive: true, force: true });
   }
 });
+
+// Spec 00125 (US 182): the SCM providers are the named consumers of the
+// resolved model footer and must render every provider shape verbatim,
+// including the exact unknown fallback from the producer side.
+
+test('sdw-scm-provider - 00125 AC1/AC3: GitHub and AzureDevOps render the resolved footer verbatim for any provider shape', async () => {
+  const githubExecutor = (cmd) => {
+    if (cmd.includes('gh api graphql')) {
+      return JSON.stringify({ data: { resolveReviewThread: { thread: { isResolved: true } } } });
+    }
+    return '';
+  };
+  const adoExecutor = (cmd) => {
+    if (cmd.includes('pullRequestThreads') && cmd.includes('GET')) {
+      return JSON.stringify({ value: [] });
+    }
+    return JSON.stringify({ id: 101, status: 'fixed' });
+  };
+
+  const shapes = [
+    'anthropic/claude-sonnet-4',
+    'deepseek-chat',
+    'unknown - maybe current (detected in config.json)'
+  ];
+
+  for (const model of shapes) {
+    const gh = await createScmProvider('github', { executor: githubExecutor }).resolveReviewThread({
+      prNumber: 3,
+      threadId: 'PRRT_kwTEST123',
+      comment: 'Fixed the reported issue.',
+      model
+    });
+    assert.strictEqual(gh.resolved, true, `github resolves for ${model}`);
+    assert.ok(
+      gh.comment.includes(`LLM model: ${model}`),
+      `github must render the footer verbatim for "${model}", got: ${gh.comment}`
+    );
+    assert.ok(!gh.comment.includes('LLM model: sdw-ship-pr'), 'the skill name must never be posted as a model value');
+
+    const ado = await createScmProvider('ado', { executor: adoExecutor }).resolveReviewThread({
+      prNumber: '500',
+      threadId: '101',
+      comment: 'Fixed the reported issue.',
+      model
+    });
+    assert.strictEqual(ado.resolved, true, `ado resolves for ${model}`);
+    assert.ok(
+      ado.comment.includes(`LLM model: ${model}`),
+      `ado must render the footer verbatim for "${model}", got: ${ado.comment}`
+    );
+    assert.ok(!ado.comment.includes('LLM model: sdw-ship-pr'), 'the skill name must never be posted as a model value');
+  }
+});
diff --git a/tests/sdw_ship_pr.test.cjs b/tests/sdw_ship_pr.test.cjs
index 046942f..fcc145f 100644
--- a/tests/sdw_ship_pr.test.cjs
+++ b/tests/sdw_ship_pr.test.cjs
@@ -2840,3 +2840,317 @@ test('sdw-ship-pr - 00080 AC12: the SCM contract and ship protocol document the
   assert.match(protocol, /(refus|fail)/i, 'the ship protocol documents that the gate fails closed');
 });
 
+// ---------------------------------------------------------------------------
+// Spec 00125 (US 182): resolution-comment model attribution.
+// Red pins for AC1-AC3 plus the AC4 regression pins; production code untouched.
+// ---------------------------------------------------------------------------
+
+function githubResolveExecutor() {
+  return (cmd) => {
+    if (cmd.includes('gh api graphql')) {
+      return JSON.stringify({ data: { resolveReviewThread: { thread: { isResolved: true } } } });
+    }
+    return '';
+  };
+}
+
+function createAttributionConvergenceExecutor(capturedBodies) {
+  let threadResolved = false;
+  return (cmd) => {
+    if (cmd.includes('--input')) {
+      const match = cmd.match(/--input\s+"([^"]+)"/);
+      if (match && fs.existsSync(match[1])) {
+        const fileContent = fs.readFileSync(match[1], 'utf8');
+        if (fileContent.includes('resolveReviewThread')) {
+          threadResolved = true;
+          try {
+            const payload = JSON.parse(fileContent);
+            if (payload && payload.variables && typeof payload.variables.body === 'string') {
+              capturedBodies.push(payload.variables.body);
+            }
+          } catch (e) {}
+          return JSON.stringify({ data: { resolveReviewThread: { thread: { isResolved: true } } } });
+        }
+        if (fileContent.includes('reviewThreads')) {
+          return JSON.stringify({
+            data: {
+              repository: {
+                pullRequest: {
+                  reviewThreads: {
+                    nodes: [
+                      {
+                        id: 'PRRT_kwTEST123',
+                        isResolved: threadResolved,
+                        path: 'src/index.js',
+                        line: 10,
+                        comments: {
+                          nodes: [
+                            { id: 'PRRC_1', body: 'Missing null check on config object', author: { login: 'reviewer' } }
+                          ]
+                        }
+                      }
+                    ]
+                  }
+                }
+              }
+            }
+          });
+        }
+      }
+    }
+    if (cmd.includes('pr checks')) {
+      return JSON.stringify([{ name: 'ci/build', state: 'pass', bucket: 'pass' }]);
+    }
+    if (cmd.includes('gh repo view')) {
+      return JSON.stringify({ owner: { login: 'fake-owner' }, name: 'fake-repo' });
+    }
+    if (cmd.includes('gh api graphql') && cmd.includes('reviewThreads')) {
+      return JSON.stringify({
+        data: {
+          repository: {
+            pullRequest: {
+              reviewThreads: {
+                nodes: [
+                  {
+                    id: 'PRRT_kwTEST123',
+                    isResolved: threadResolved,
+                    path: 'src/index.js',
+                    line: 10,
+                    comments: {
+                      nodes: [
+                        { id: 'PRRC_1', body: 'Missing null check on config object', author: { login: 'reviewer' } }
+                      ]
+                    }
+                  }
+                ]
+              }
+            }
+          }
+        }
+      });
+    }
+    if (cmd.includes('resolveReviewThread')) {
+      return JSON.stringify({ data: { resolveReviewThread: { thread: { isResolved: true } } } });
+    }
+    if (cmd.includes('gh pr list')) {
+      return JSON.stringify([{ number: 42, url: 'https://github.com/fake-owner/fake-repo/pull/42', headRefName: 'develop', baseRefName: 'master' }]);
+    }
+    if (cmd.includes('where gh') || cmd.includes('command -v gh')) {
+      return '/usr/bin/gh';
+    }
+    if (cmd.includes('gh auth status')) {
+      return 'Logged in';
+    }
+    return '';
+  };
+}
+
+test('sdw-ship-pr - 00125 AC1: resolve-thread --model posts the canonical id verbatim through the GitHub provider', async () => {
+  const { tmpDir } = setupTestWorkspace();
+  try {
+    const options = sdwShipPr.parseArgs([
+      'resolve-thread',
+      '--pr', '3',
+      '--thread', 'PRRT_kwTEST123',
+      '--comment', 'Fixed the null check on the config object.',
+      '--model', 'anthropic/claude-sonnet-4'
+    ]);
+    assert.strictEqual(options.model, 'anthropic/claude-sonnet-4', 'the CLI parser must accept --model for resolve-thread');
+
+    const result = await sdwShipPr.cmdResolveThread({ ...options, provider: 'github', projectRoot: tmpDir }, githubResolveExecutor());
+
+    assert.strictEqual(result.resolved, true);
+    assert.ok(result.comment.includes('LLM model: anthropic/claude-sonnet-4'), `footer must carry the canonical id verbatim, got: ${result.comment}`);
+    assert.ok(!result.comment.includes('LLM model: sdw-ship-pr'), 'the skill name must never appear as a model value');
+    assert.ok(result.comment.includes('<!-- resolution-reply -->'), 'the footer line must never be omitted');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('sdw-ship-pr - 00125 AC1: resolve-thread --model re-resolves attribution per attempt through the Azure DevOps provider', async () => {
+  const { tmpDir } = setupTestWorkspace();
+  let postAttempts = 0;
+  const executor = (cmd) => {
+    if (cmd.includes('pullRequestThreadComments') && cmd.includes('POST')) {
+      postAttempts += 1;
+      if (postAttempts === 1) throw new Error('E1-transient-comment-rejected');
+      if (postAttempts === 3) throw new Error('E2-failure-after-success');
+      return JSON.stringify({ id: 500, status: 'active' });
+    }
+    return JSON.stringify({ id: 101, status: 'fixed' });
+  };
+  try {
+    const first = sdwShipPr.parseArgs([
+      'resolve-thread',
+      '--pr', '500',
+      '--thread', '101',
+      '--comment', 'Added undefined check to avoid TypeError.',
+      '--model', 'anthropic/claude-sonnet-4'
+    ]);
+    first.provider = 'ado';
+    first.projectRoot = tmpDir;
+    assert.strictEqual(first.model, 'anthropic/claude-sonnet-4', 'the CLI parser must accept --model for resolve-thread');
+
+    await assert.rejects(
+      () => sdwShipPr.cmdResolveThread(first, executor),
+      /E1-transient-comment-rejected/,
+      'a failed provider call surfaces the existing error path unchanged'
+    );
+
+    const second = sdwShipPr.parseArgs([
+      'resolve-thread',
+      '--pr', '500',
+      '--thread', '101',
+      '--comment', 'Added undefined check to avoid TypeError.',
+      '--model', 'google/gemini-2.5-pro'
+    ]);
+    second.provider = 'ado';
+    second.projectRoot = tmpDir;
+
+    const result = await sdwShipPr.cmdResolveThread(second, executor);
+    assert.strictEqual(result.resolved, true);
+    assert.ok(result.comment.includes('LLM model: google/gemini-2.5-pro'), `attempt 2 re-resolves attribution per attempt, got: ${result.comment}`);
+    assert.ok(!result.comment.includes('LLM model: anthropic/claude-sonnet-4'), 'attempts carry distinct attribution, never a stale value');
+    assert.ok(!result.comment.includes('LLM model: sdw-ship-pr'), 'the skill name must never appear as a model value');
+    assert.ok(result.comment.includes('<!-- resolution-reply -->'), 'the footer line must never be omitted');
+
+    await assert.rejects(
+      () => sdwShipPr.cmdResolveThread(second, executor),
+      /E2-failure-after-success/,
+      'a failure after a successful resolution surfaces unchanged'
+    );
+    assert.strictEqual(postAttempts, 3, 'three resolution attempts reached the provider');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('sdw-ship-pr - 00125 AC2: convergence attributes the footer through the ship role in config.json, never the skill sentinel', async () => {
+  const { tmpDir, config } = setupTestWorkspace();
+  config.scmProvider = 'github';
+  config.scmCodeReviewEnabled = true;
+  config.llmConfig = { ship: 'ops-model-a' };
+  const postedBodies = [];
+  try {
+    const report = await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: 'develop',
+      base: 'master',
+      maxIterations: 1,
+      threadFixer: async () => ({ fixed: true, summary: 'Added the missing null check and verified tests' })
+    }, createAttributionConvergenceExecutor(postedBodies));
+
+    assert.strictEqual(report.success, true);
+    assert.strictEqual(report.reviewConvergence.enabled, true);
+    assert.strictEqual(report.reviewConvergence.resolvedThreads, 1);
+    assert.strictEqual(postedBodies.length, 1, 'exactly one resolution comment is posted');
+    const body = postedBodies[0];
+    assert.ok(body.includes('LLM model: ops-model-a'), `footer must carry the config-detected ship role value verbatim, got: ${body}`);
+    assert.ok(!body.includes('LLM model: sdw-ship-pr'), 'the skill name must never appear as a model value');
+    assert.ok(body.includes('<!-- resolution-reply -->'), 'the footer must never be omitted');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('sdw-ship-pr - 00125 AC3: convergence with unresolvable identity posts the exact unknown footer, never the sentinel', async () => {
+  const { tmpDir, config } = setupTestWorkspace();
+  config.scmProvider = 'github';
+  config.scmCodeReviewEnabled = true;
+  const postedBodies = [];
+  try {
+    const report = await sdwShipPr.runShipPr({
+      projectRoot: tmpDir,
+      config,
+      head: 'develop',
+      base: 'master',
+      maxIterations: 1,
+      threadFixer: async () => ({ fixed: true, summary: 'Added the missing null check and verified tests' })
+    }, createAttributionConvergenceExecutor(postedBodies));
+
+    assert.strictEqual(report.success, true);
+    assert.strictEqual(report.reviewConvergence.resolvedThreads, 1);
+    assert.strictEqual(postedBodies.length, 1, 'exactly one resolution comment is posted');
+    const body = postedBodies[0];
+    // No llmConfig in config.json: the config-detected ship role value is the
+    // framework default "current" (an inherit sentinel, never a concrete id).
+    assert.ok(
+      body.includes('LLM model: unknown - maybe current (detected in config.json)'),
+      `the exact unknown footer must be posted, got: ${body}`
+    );
+    assert.ok(!body.includes('LLM model: sdw-ship-pr'), 'the skill name must never appear as a model value');
+    assert.ok(body.includes('<!-- resolution-reply -->'), 'the footer must never be omitted');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('sdw-ship-pr - 00125 AC3: resolve-thread with unresolvable identity posts the exact unknown footer, never the sentinel', async () => {
+  const { tmpDir } = setupTestWorkspace();
+  try {
+    const options = sdwShipPr.parseArgs([
+      'resolve-thread',
+      '--pr', '3',
+      '--thread', 'PRRT_kwTEST123',
+      '--comment', 'Fixed the null check on the config object.'
+    ]);
+    const result = await sdwShipPr.cmdResolveThread({ ...options, provider: 'github', projectRoot: tmpDir }, githubResolveExecutor());
+
+    assert.strictEqual(result.resolved, true);
+    // No --model and no llmConfig role value: the config-detected role value
+    // is the framework default "current", so the fallback pins that exact id.
+    assert.ok(
+      result.comment.includes('LLM model: unknown - maybe current (detected in config.json)'),
+      `the exact unknown footer must be posted, got: ${result.comment}`
+    );
+    assert.ok(!result.comment.includes('LLM model: sdw-ship-pr'), 'the skill name must never appear as a model value');
+    assert.ok(result.comment.includes('<!-- resolution-reply -->'), 'the footer must never be omitted');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('sdw-ship-pr - 00125 AC2/AC4: sdw_ship_pr.cjs uses shared role resolution and keeps no model sentinel', () => {
+  const src = fs.readFileSync(path.resolve(__dirname, '../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs'), 'utf8');
+  assert.ok(src.includes('resolveLlmConfig'), 'the footer model must resolve through the shared role resolution (resolveLlmConfig)');
+  assert.ok(!/model:\s*['"]sdw-ship-pr['"]/.test(src), "no 'sdw-ship-pr' model sentinel may remain in sdw_ship_pr.cjs");
+  assert.ok(!/options\.model\s*\|\|\s*['"]sdw-ship-pr['"]/.test(src), 'resolve-thread must not fall back to the skill sentinel');
+});
+
+test('sdw-ship-pr - 00125 AC4: the resolution path carries no hardcoded provider prefix or vendor-CLI model probe', () => {
+  const src = fs.readFileSync(path.resolve(__dirname, '../skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs'), 'utf8');
+  const codeOnly = src
+    .replace(/\/\*[\s\S]*?\*\//g, '')
+    .split('\n')
+    .filter((line) => !line.trim().startsWith('//'))
+    .join('\n');
+  const providerPrefixes = [
+    'opencode-go/', 'openai/', 'anthropic/', 'deepseek/', 'google/', 'gemini/',
+    'mistral/', 'groq/', 'openrouter/', 'ollama/', 'cohere/', 'bedrock/',
+    'azure/', 'together/', 'perplexity/', 'xai/', 'huggingface/',
+    'gpt-', 'claude-', 'gemini-', 'deepseek-'
+  ];
+  for (const prefix of providerPrefixes) {
+    assert.ok(!codeOnly.includes(prefix), `hardcoded provider prefix must not appear in the resolution path: ${prefix}`);
+  }
+  const modelCliProbes = ['opencode', 'ollama', 'cursor-agent', 'lmstudio'];
+  for (const probe of modelCliProbes) {
+    assert.ok(!codeOnly.includes(probe), `vendor-CLI model probing must not appear: ${probe}`);
+  }
+});
+
+test('sdw-ship-pr - 00125 AC4: caller-supplied models still render verbatim through the GitHub provider', async () => {
+  const provider = createScmProvider('github', { executor: githubResolveExecutor() });
+  const result = await provider.resolveReviewThread({
+    prNumber: 3,
+    threadId: 'PRRT_kwTEST123',
+    comment: '<!-- resolution-reply -->\nFixed in the current tree.',
+    model: 'deepseek-chat'
+  });
+  assert.strictEqual(result.resolved, true);
+  assert.ok(result.comment.includes('LLM model: deepseek-chat'));
+  assert.ok(!result.comment.includes('LLM model: sdw-ship-pr'));
+});
+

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
