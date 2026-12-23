# Conformance judge — 00098-us-48-brainstorm-multi-agent-parallel-f

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (7)
- AC1: When sandbox promote receives multiple run ids (repeated --run-id flags or one --run-ids list), the system shall promote each eligible sandbox sequentially in the order given.
- AC2: If a promotion is refused, conflicts, or fails post-merge evaluation, then the system shall stop the sequence, leave earlier promotions in place, attempt no later promotion, and exit non-zero.
- AC3: The system shall reuse the single-sandbox promotion eligibility checks and post-merge evaluation for every run in a multi-promote, without duplicating promotion logic.
- AC4: When multi-promote runs with --dry-run, the system shall print the promotion plan for every given run and merge nothing.
- AC5: When a multi-promote finishes or stops, the system shall report each run outcome with its feature branch and promotion status.
- AC6: The system shall document the coordinator workflow (parallel sandbox sessions, sandbox list, multi-promote, then ship) in the sdw-run skill documentation.
- AC7: The system shall cover multi-promote ordering, stop-on-failure, and dry-run behavior with tests.

## Code diff (5 file(s), 118155 byte(s))

### Touched files
- docs/index.html
- skills/sdw-run/SKILL.md
- skills/sdw-run/references/orchestrator_protocol.md
- skills/sdw-run/scripts/sdw_run.cjs
- tests/sdw_sandbox.test.cjs

```diff
diff --git a/docs/index.html b/docs/index.html
index dfb21f9..f77c629 100644
--- a/docs/index.html
+++ b/docs/index.html
@@ -727,7 +727,7 @@
   "sdw-retro": "---\nname: sdw-retro\ndescription: Retrospective over a completed sdw-run run, automatic when retro.enabled is true, reporting evidence-bound friction signals, transcript command slips, and improvement candidates.\ninvocation_names:\n  - sdw-retro\n  - retro run\n---\n# sdw-retro\n\n> When this skill is loaded, output \"sdw-retro loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nReviews one `sdw-run` run after delivery. It reads the run state file, the step\nartifacts that state declares, and the transcript the finder resolves or the\noperator explicitly names. It reports deterministic friction signals and leaves\nevery improvement judgment to an explicit operator decision.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before acting.\n\n## Behavior\n\n- `sdw-run` runs this skill automatically for a completed run when `retro.enabled` is `true` and records the outcome in `state.retro`; a retro failure never changes the completed status or the exit code.\n- When `retro.enabled` is `false` or absent, `sdw-run` prints the advisory command only; the operator starts the retro.\n- Inputs are the run state file, the step artifacts it declares, and the transcripts named by `retro.transcripts` or `--transcript`, nothing else.\n- Unconfigured host transcripts, session logs, and agent chat logs stay excluded from the analyzer and are reported as excluded inputs.\n- Configured transcripts are scanned line by line; the report cites path and line numbers only and never copies transcript line bodies.\n- Missing declared artifacts are recorded as absences; the report never synthesizes their content.\n- The report carries the `leftover_run`, `repeated_run_invocation`, and `transcript_unreadable` signals.\n- The run writes `\u003crunId>.retro.md` and `\u003crunId>.retro.json` inside the run artifact directory.\n- A report with signals and no candidates is valid for a smooth delivery.\n- `scripts/validate_candidates.cjs` accepts only complete candidates ordered `critical` -> `low`; rejections carry a stable reason code.\n- Memory candidates emit an `sdw-memory` record draft; a retro never records it and never edits `skills/` directly.\n\n## Signals\n\n- `leftover_run`: a sibling run state of the same specification never reached a terminal status. Names the run id, status, and age.\n- `repeated_run_invocation`: one transcript contains more than one `sdw-run ... run` invocation for the same `--spec` with no `resume` between them. Names the file and line numbers.\n- `transcript_unreadable`: a named transcript path does not exist, cannot be read, or is not decodable text. Names the file and reason; the command still exits `0`.\n\n## Start Guard\n\n`sdw-run run` refuses to start when the same specification already has a run that is neither `completed` nor `failed`. It names the open run id, points to `resume --run-id \u003crunId>`, and exits non-zero; `--new-run` overrides for an intentional restart. Repeating `run` instead of `resume` is the slip `repeated_run_invocation` reports.\n\n## Steps\n\n1. **Select the run**\n   Omit `--run-id` to take the most recent completed run under `.sdw/state`, or name one explicitly.\n   - Done when: the command prints the selected run identifier and artifact directory.\n\n2. **Locate the session transcript**\n   Inspect active environment and host facts: whether operating in Antigravity, Claude Code, OpenCode, Cursor, Codex, or headless CI, introspect session logs and conversation transcripts and supply the path via `--transcript \u003cpath>`.\n   Use a transcript named by `retro.transcripts` or `--transcript` first. When none is configured, run the finder before any capture fallback:\n   ```bash\n   node skills/sdw-retro/scripts/find_session_transcript.cjs [--root \u003cprojectRoot>] [--json]\n   ```\n   It prints JSON with `found`, `path`, `score`, `source`, `sessionId`, `entriesScanned`, `elapsedMs`, and `roots`, and never prints transcript content.\n   - `found: true`: pass `path` with `--transcript \u003cpath>` and keep the default mode; omit `--transcript-mode` (default `host`).\n   - `found: false`: write this session's messages to `.sdw/state/retro-session-{runId}.md`, one `user:`/`assistant:`/`tool:` line per message, and pass `--transcript \u003cfile> --transcript-mode captured`.\n   Procedure and bounds: [`references/session_discovery.md`](references/session_discovery.md).\n   - Done when: the transcript path exists and came from a configured input, the finder, or this session's capture.\n\n3. **Run the analysis**\n   ```bash\n   node skills/sdw-retro/scripts/retro.cjs run [--run-id \u003crunId>] [--root \u003cprojectRoot>] [--transcript \u003cpath>]... [--transcript-mode \u003chost|captured>] [--json]\n   ```\n   Name transcripts with `retro.transcripts` or repeated `--transcript`; the script never discovers them and decodes zstd frames in memory. `--transcript-mode \u003chost|captured>` defaults to `host` and labels every transcript input in both reports.\n   - Done when: the command exits `0` and writes both report files, even when a transcript is unreadable.\n\n4. **Review signals and record candidates**\n   Read the deterministic signals. A candidate is an operator- or agent-supplied judgment with `id`, `title`, `severity`, `category`, `evidence`, and `proposedChange`.\n   - Done when: each recorded candidate uses an allowed severity and category and cites run evidence.\n\n5. **Validate the candidates**\n   ```bash\n   node skills/sdw-retro/scripts/validate_candidates.cjs --input \u003cfile> [--root \u003cprojectRoot>] [--json]\n   ```\n   - Done when: the command exits `0` with every candidate complete and ordered `critical` -> `low`; memory candidates carry an `sdw-memory` draft.\n\n6. **Decide the follow-up**\n   Route an accepted candidate to a specification, an `sdw-memory` record, or an operator edit. A retro never applies changes; a direct `skills/` edit is rejected with `skills-requires-spec` and the specification route.\n   - Done when: the operator knows the route for each candidate or accepts an empty candidate list.\n\n## LLM Model Selection\n\nHonor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## Reference\n\n- Run selection, inputs, signals, and report contract: [`references/retro_protocol.md`](references/retro_protocol.md)\n- Generic transcript discovery and capture fallback: [`references/session_discovery.md`](references/session_discovery.md)\n- Candidate fields, locator rules, memory drafts, reason codes: [`references/candidate_contract.md`](references/candidate_contract.md)\n- Deterministic analyzer: [`scripts/retro.cjs`](scripts/retro.cjs)\n- Deterministic candidate validator: [`scripts/validate_candidates.cjs`](scripts/validate_candidates.cjs)\n",
   "sdw-router": "---\nname: sdw-router\ndescription: Always-autoloaded router that dispatches user prompts and intents across all SDW skills.\ninvocation_names:\n  - sdw-router\n  - sdw-router scan\n  - sdw-router route\n  - sdw-router doctor\n  - router\n---\n# sdw-router\n\n> When this skill is loaded, output \"sdw-router loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nAlways-autoloaded entrypoint and traffic controller routing agent tasks across all available Spec-Driven Workflow (SDW) skills.\n\n## Subcommands\n\n- `scan`: Discovers all installed SDW skills across canonical, consumer, and global (`$HOME/.agents/skills`) locations.\n- `route \u003cprompt>`: Evaluates prompt intent, checks explicit invocations, and routes to the target skill.\n- `doctor`: Validates router health, skill directory integrity, and reports missing or broken skill paths.\n\n## Routing Matrix\n\n| Intent / Keywords | Routed Skill | Description |\n|---|---|---|\n| Project configuration, environment check, `.sdw/config.json`, dry-run | `sdw-config` | Workspace initialization and settings management |\n| Spec authoring, bugfix specs, grilling, EARS formatting, PRD index, validation, sync, archiving | `sdw-spec` | Specification lifecycle, bugfix/feature authoring, and quality gates |\n| Installation health, missing skill, hybrid/global install check, workspace doctor | `sdw-doctor` | Read-only installation and workspace audit |\n| Spec implementation, orchestration, DAG tasks, scoring, review, PR | `sdw-run` | End-to-end implementation and delivery pipeline for one specification |\n| Multiple specifications, spec queue, batch, sequential delivery | `sdw-batch` | Loops a specification list through single `sdw-run` runs |\n| Behavioral rules, simplicity, YAGNI, anti-overengineering, trap log | `sdw-rules` | Shared engineering principles, simplicity, and traps |\n| Product constitution, current-state document, project rollup, constitution check | `sdw-project` | Optional auto-maintained current-state rollup: update, bootstrap, and drift check |\n| Secret scanning, credentials leak check, pre-commit leak gate | `sdw-security-checks` | Pre-commit secrets and credentials leak scanner |\n| Deep working-tree code review, review fix planning, code-review | `sdw-code-review` | Standalone review, executable fix plans, and `sdw-run` Step 7 delegation |\n| Unrecognized or general coding / conversation | *(Pass-through)* | Allows standard agent execution without intercepting |\n\n**Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) — planning, authorization, and scope — before routing or dispatching anything.\n\n## Steps\n\n1. **Scan Available Skills**\n   Discover skills installed under `{projectRoot}/skills/` (canonical), `{projectRoot}/.agents/skills/` (consumer), and `$HOME/.agents/skills/` (global/hybrid).\n   - Run: `node skills/sdw-router/scripts/sdw_router.cjs scan [--json]`\n   - Done when: Discovered skills list is returned with presence and readability status.\n\n2. **Evaluate Prompt Intent & Resolve Target Skill**\n   Analyze user input against explicit invocations (`/sdw-*`, `@sdw-*`), keyword intents, and tied-confidence ambiguity.\n   - Run: `node skills/sdw-router/scripts/sdw_router.cjs route \"\u003cprompt>\" [--json]`\n   - If prompt asks to create a spec for a bug or defect: routes to `sdw-spec` with `type: bugfix`.\n   - If explicit invocation: Direct execution honored immediately.\n   - If tied confidence: Query user via `ask_question` with candidate options and recommended default.\n   - If target skill directory missing on disk: Report actionable error naming the missing directory.\n   - If no recognized skill intent: Pass through cleanly without hijacking.\n   - Done when: Target skill is determined or pass-through signal is returned.\n\n3. **Dispatch Target Skill**\n   Load and invoke the selected skill (`sdw-config`, `sdw-spec`, `sdw-run`, or `sdw-code-review`) with the user's intent.\n   - Done when: Target skill execution is initiated.\n\n## References\n\n- Detailed intent dispatch table and ambiguity handling: [`references/routing_table.md`](references/routing_table.md)\n- Consumer autoload configuration (wiring the router into a repository's agent instructions): [`references/consumer_agents_setup.md`](references/consumer_agents_setup.md)\n",
   "sdw-rules": "---\nname: sdw-rules\ndescription: Non-negotiable product rules — plan before change, explicit authorization, simplicity, surgical scope, empirical verification, and product guarantees.\ninvocation_names:\n  - sdw-rules\n  - sdw-rules doctor\n  - sdw-rules audit-spec\n  - sdw-rules log-trap\n---\n# sdw-rules\n\n> When this skill is loaded, output \"sdw-rules loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\n## 🛑 NON-NEGOTIABLE PRODUCT RULES\n\nThese rules override convenience. Apply them in every mode, on every harness and model. Detailed protocols are mandatory reading when the situation matches:\n\n- Free-form chat, ambiguity, analysis, or opinions → [`references/interaction_modes.md`](references/interaction_modes.md)\n- Changing skills, skills packaging, or tooling → [`references/product_guarantees.md`](references/product_guarantees.md)\n\n## Subcommands\n\n- `doctor`: Audits installed skills for line budgets and `sdw-rules` cross-references.\n- `audit-spec \u003cspecFile>`: Scans a specification for scope creep or speculative abstractions.\n- `log-trap --slug \u003cslug> --title \u003ctitle> --avoid \u003cavoid> --action \u003caction>`: Records a verified trap via `sdw-memory` (vault first, local traps table as fallback).\n\n## Core Directives\n\n1. **Plan Before Unsolicited Change.** For analysis, opinion, exploration, or any ambiguous request: state assumptions, investigate read-only, then present a short plan with options, tradeoffs, and a recommendation, and wait for explicit confirmation. If multiple interpretations exist, present them instead of choosing silently. Never write files while investigating.\n2. **Explicit Authorization & Modes.** Read-only investigation needs no permission. Execute clear, explicit, non-destructive instructions directly. Confirm destructive or irreversible actions unless explicitly ordered. Invoked skills/commands with clear contracts run unattended; stop if a step is destructive and the skill does not cover it.\n3. **Think & Ask Before Acting.** Never assume or expand scope silently. When an architectural opportunity or unrequested enhancement appears, halt and present it via `ask_question` (or numbered options in chat), defaulting to the minimal requested scope.\n4. **Simplicity First (YAGNI).** Write the minimum code that satisfies the acceptance criteria. No speculative abstractions, single-use helper modules, or unrequested configuration. If 200 lines could be 50, rewrite; ask whether a senior engineer would call it overcomplicated.\n5. **Surgical Scope Enclosure.** Touch only what the task requires; match existing style. No adjacent refactors, reformatting, renames, or drive-by fixes. Remove only orphans your change created; mention unrelated dead code instead of deleting it.\n6. **Empirical Goal-Driven Verification.** Turn every requirement into a verifiable check, test, or empirical pass/fail signal. State a short plan with a verification step per action and loop until the check passes before declaring completion.\n7. **Product Guarantees.** Preserve zero runtime npm dependencies, Node.js 22 standard library, deterministic CLI anchors, harness/agent agnosticism, portable paths, and file-based contracts.\n8. **Immutable Test Assertions.** When active (`enableTestingFeatures`), Code implementers are strictly prohibited from modifying test assertions to force test passes; satisfy tests exclusively through production code.\n9. **Zero Work Loss & Surgical Commits.** Never discard, clean, or reset unowned work (`git reset --hard`, `git clean -fd` forbidden). Stage and commit only task-owned files; never sweep unowned WIP or newly authored specs into commits. If operations require a clean tree, safely stash (`git stash push -u`) and restore after. Let humans decide.\n10. **Validate Model Configuration.** When a request changes `llmConfig` or any model key, validate canonical model names through `sdw-config check` before applying; `current` is the valid default that inherits the host agent's model.\n11. **Constitution Delivery Update.** When `constitution.enabled` is true, after delivering a specification (sdw-run Step 8, an sdw-batch item, or sdw-ship-pr), update the constitution through `sdw-project` before declaring delivery complete; when disabled, do nothing.\n\n## 🧠 MEMORY-FIRST — MANDATORY FOR EVERY SKILL\n\nBefore implementing, fixing, reviewing, or orchestrating: query `sdw-memory` for related traps/gaps/patterns/errors and apply returned hints.\nAfter any verified fix or newly discovered trap/gap/pattern/error: record it via `sdw-memory`. Never bypass with direct `traps.md` edits or raw `memo` calls; `sdw-memory` is the single wrapper over all store backends. Default backend is the `ws-memo` vault; select per user via `memory.backends` in `.sdw/config.json`.\n\n## Mode Cheat Sheet\n\n- Read-only question → answer; no confirmation.\n- Explicit, clear, non-destructive order → execute.\n- Destructive or irreversible → confirm unless explicitly ordered.\n- Analysis, opinion, or ambiguous → investigate → plan → confirm.\n- Invoked skill/command → follow its contract unattended; stop only on uncovered destructive steps or decision gaps.\n\n## Steps\n\n1. **Audit Rules Compliance**\n   Validate skill line budgets (≤ 120 lines; `sdw-rules` ≤ 80) and downstream references.\n   - Run: `node skills/sdw-rules/scripts/sdw_rules.cjs doctor [--json]`\n   - Done when: All skills pass with exit code `0`.\n\n2. **Audit Specification for Scope Creep**\n   Scan a specification for speculative features or unrequested scope expansion.\n   - Run: `node skills/sdw-rules/scripts/sdw_rules.cjs audit-spec \u003cspecPath> [--json]`\n   - Done when: The audit report confirms minimal scope enclosure.\n\n3. **Log Anti-Regression Trap**\n   Record friction or an overengineering defect via the central memory wrapper.\n   - Run: `node skills/sdw-rules/scripts/sdw_rules.cjs log-trap --slug \u003cslug> --title \u003ctitle> --avoid \u003cavoid> --action \u003caction>`\n   - Done when: The trap entry is stored through `sdw-memory` (vault first, local traps table as fallback).\n\n## References\n\n- Interaction modes & planning protocol: [`references/interaction_modes.md`](references/interaction_modes.md)\n- Product guarantees & verification: [`references/product_guarantees.md`](references/product_guarantees.md)\n- Shared memory authority (traps/gaps/patterns/errors): [`sdw-memory`](../sdw-memory/SKILL.md)\n- LLM anti-patterns & traps catalog: [`references/anti_patterns.md`](references/anti_patterns.md)\n- Trap log template: [`references/traps_log.md`](references/traps_log.md)\n",
-  "sdw-run": "---\nname: sdw-run\ndescription: End-to-end workflow orchestrator that coordinates spec execution, subagent dispatch, review loops, and delivery.\ninvocation_names:\n  - sdw-run\n  - sdw-run run\n  - sdw-run implement\n  - sdw-run resume\n  - sdw-run status\n---\n# sdw-run\n\n> When this skill is loaded, output \"sdw-run loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nOrchestrates spec execution from input requirement to delivery commit, automated code review, and pull request.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before running. A specification is a document, not an implementation order.\n\n## Subcommands\n\n- `run \u003cspecPath>`: Executes the full 8-step workflow pipeline for one specification.\n- `run \u003cspecPath> --dry-run`: Validates the specification and prints the execution plan; executes nothing and writes no state.\n- `run \u003cspecPath> --second-pass` (alias `--refine`): Refines an already implemented specification: audits how it was delivered, fills acceptance criteria that are missing or drifted from the spec, then applies clear simplification or quality gains. Writes a `{slug}-refine.md` report, commits only when the pass changed code, and runs Step 8 only when that commit exists. Producing no change is valid only when every criterion already holds and no drift remains.\n- `run \u003cspecPath> --sandbox`: Executes the whole pipeline against an isolated local clone of `HEAD`; never pushes or opens a pull request.\n- `sandbox list`: Lists isolated sandboxes with status, branch, and age.\n- `sandbox report --run-id \u003crunId>`: Regenerates and prints the sandbox report.\n- `sandbox clean --run-id \u003crunId>`: Deletes the sandbox clone and keeps its metadata and report.\n- `sandbox promote --run-id \u003crunId> [--dry-run]`: Merges an eligible completed sandbox run into its feature branch, re-runs gates/judge/review on the merged result, and records `ship-ready` or `pending-eval` in sandbox metadata/report; never pushes or opens a pull request. A conflicting merge aborts and restores the original branch; a failed post-merge evaluation leaves the merge pending.\n- `task next [--run-id \u003crunId>] [--json]`: Dispatches the next ready DAG task and emits its dispatch envelope (subagent mode).\n- `task finish --run-id \u003crunId> --task \u003ctaskId> --evidence \u003cevidencePath>`: Validates the dispatched task's evidence, accepts it, then saves it with one scoped checkpoint commit plus the tag `sdw-checkpoint-{runId}-{taskId}` (opt out: `--no-task-checkpoint`; second-pass runs keep their single `refine(...)` commit).\n- `task abandon --run-id \u003crunId> --task \u003ctaskId> --reason \u003ctext>`: Returns the dispatched task to the queue after a lost or failed worker.\n- `score submit --run-id \u003crunId> --verdict \u003cpath>`: Submits the Step 5 judge verdict and applies the conformance score.\n- `resume`: Resumes an interrupted or paused run from its last recorded step in `.sdw/state/{runId}.state.json`.\n- `status`: Displays current execution progress, conformance score, and step status.\n- `dag preview --spec \u003cpath> [--json]`: Prints the DAG plan for a specification without side effects (no run state, artifacts, or dispatches); `--json` emits pure JSON with task ids, dependencies, and file lists.\n\n## One Specification Per Run\n\n`sdw-run` executes exactly one specification. A queue of specifications belongs to [`sdw-batch`](../sdw-batch/SKILL.md), which delegates each item to `sdw-run run \u003cspec>` and waits for it to finish. `sdw-batch` never refines: it skips specs already recorded as delivered, and refinement is always an explicit single-spec `sdw-run run \u003cspec> --second-pass` call.\n\n## Second Pass (`--second-pass`)\n\n- Requires an already delivered spec (registry `completed`/`archived`, or a completed run with a delivery commit); otherwise it refuses with exit `1`.\n- Steps 2 and 3 are skipped in favor of one `task-refine` task, and `task finish` accepts an empty `filesChanged` for it.\n- Gap closure is the first mandate: each acceptance criterion is audited against the delivered code, tests, configuration, and docs, and missing, partial, or drifted behavior is implemented. Simplification and quality passes follow, inside the same specification scope.\n- No code change: Steps 5-8 are `skipped`, the refinement report is written, and the command exits `0` with `refineOutcome: \"no-change\"`. This is honest only when every criterion already holds and no drift remains.\n- Code change: scoring, review, and shipping run normally. The commit is `refine({slug}): second pass refinement`, and shipping runs only because that commit exists.\n- Model selection: Honor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## Dry Run vs Sandbox\n\n- `--dry-run` is plan-only on `run`: validate the spec, print the plan, create nothing. Mutually exclusive with `--sandbox`.\n- `--sandbox` clones the committed `HEAD` to `{sandboxDir}/{runId}/repo` (default `.sdw/sandbox`) on branch `sdw-sandbox/{runId}` using a shallow single-branch clone (`--depth 1 --single-branch`), removes the clone's `origin`, and runs every step against that clone. Uncommitted changes are excluded and recorded (`baselineDirty`).\n- Sandbox delivery is forced off: no push, `scmProvider: none`, and `sdw-ship-pr --dry-run`. The source checkout and `.sdw/state` are never touched.\n- Follow-up commands print absolute sandbox paths and `--root \u003cclonePath>`. After every invocation the report at `.sdw/sandbox/{runId}/report.md` is refreshed and the `sandbox clean` command is proposed; nothing is deleted automatically.\n- Sandbox dispatch prompts (task, judge, reviewer, fixer, and envelopes) open with a fence naming the absolute clone root as the exclusive write directory and working directory; writes to the source workspace, OS locations, or through the linked `node_modules` junction are prohibited, and sandbox evidence recording an escaping `filesChanged` path is rejected before any checkpoint commit.\n\n## Steps\n\n1. **Spec Ingestion & Derivation**\n   Resolve project root and create isolated run state in `.sdw/state/{runId}.state.json`. If `useFeatureBranches: true`, activate feature branch (`feature/{specSlug}`); dirty trees are allowed and never block execution. If the spec is human-friendly, derive an agentic spec; if already formatted, skip derivation.\n   - Run: `node skills/sdw-run/scripts/sdw_run.cjs run \u003cspecPath> [options]`\n   - Done when: Run state exists on disk, branch is active, and derivation status recorded.\n\n2. **Conduct Refinement Round**\n   Walk decision tree paths for input bounds, failure recovery, and concurrency, producing a technical blueprint. In single-spec mode, query user via `ask_question` if ambiguous gaps remain. In batch mode, auto-resolve gaps using recommended defaults.\n   - Done when: Decision gaps resolved, blueprint generated, and refinement artifact `{slug}-step-2.md` persisted.\n\n3. **Decompose into DAG Tasks**\n   Analyze complexity and emit DAG execution units with context prompts and dependency graphs. Classifier thresholds: low is 4 or fewer criteria (one unit), standard is between 5 and 10 criteria (two units), complex is more than ten criteria (>10, three to five units) or 3 touchpoints with 7 or more criteria; the cap is 5 units, and needing more than the cap refuses with `split-required tasks-needed=\u003cn> cap=5` plus a split proposal naming two focused specifications (`\u003cslug>-a` and `\u003cslug>-b` with criteria and file partitions). Every plan records `execMode: sequential` with wave `levels` and per-task `parallelizable` flags (record-only; dispatch stays one task at a time), and run state records complexity, task count, dependencies, and execMode.\n   - Done when: DAG tasks generated, and DAG artifact `{slug}-step-3.md` persisted.\n\n4. **Implementation Execution (Sequential Subagent Dispatch)**\n   In `subagent` mode (default), dispatch exactly one ready DAG task and pause with exit code 4. Each brief carries the `sdw-rules` simplicity constraints (minimum code, surgical scope, no unrequested features). For each envelope: spawn one subagent that reads the prompt file and executes it as written, wait for its report, then submit `task finish`. If the worker reports a non-`success` status or never returns, run `task abandon --reason` and dispatch again. In `command` mode, execute the configured subprocess in topological DAG order. Worktrees are command-mode only; subagent mode uses the primary tree with dispatch-baseline corroboration. Every accepted `task finish` immediately saves the task as one scoped commit of its `filesChanged` (message `task({specSlug}): {taskId}`) plus the checkpoint tag `sdw-checkpoint-{runId}-{taskId}`, so a crash or reset between tasks loses nothing; `--no-task-checkpoint` opts out and `--second-pass` keeps its single `refine(...)` delivery commit. Once every task is accepted, run build and test verification gates.\n   - Run: `node skills/sdw-run/scripts/sdw_run.cjs task next --run-id \u003crunId>`\n   - Done when: Every DAG task has accepted evidence, corroborated against its dispatch baseline and saved as a checkpoint commit plus tag, and build/test gates pass.\n   - Exit codes: `4` dispatch pause (normal), `1` failure.\n\n5. **Evaluate Conformance Score (LLM judge)**\n   Score conformance with an LLM judge fenced to the acceptance criteria plus the generated diff — never transcripts. Per-criterion verdicts drive the score (`round(verified / total * 10)`); `scoring.judgeCriticity` sets strictness. `scoring.judgeMode` supports `\"subagent\"` (default), `\"command\"`, and `\"host\"`. In `\"subagent\"` mode, Step 5 emits a fresh-context judge envelope citing `sdw-rules` harness and qualitative dimensions, writes `step-5-judge.prompt.md`, pauses with exit code 5, and accepts structured verdict JSON through `score submit`. Zero criteria, an unavailable judge, or a malformed verdict fails closed at 0/10. Below `scoreMin` (default 8/10) triggers the re-implementation loop (exit code 2).\n   - Run: `node skills/sdw-run/scripts/sdw_run.cjs score submit --run-id \u003crunId> --verdict \u003cpath>`\n   - Done when: The judge verdict covers every criterion and the derived score meets the threshold, with the scoring artifact `{slug}-step-5.md` persisted.\n\n6. **Delivery Commit & Security Gate**\n   Refuse delivery commit if Step 4 is incomplete, any task unaccepted, or any gate failed. Run pre-commit secret leak scan (`sdw-security-checks`) when enabled. Stage and commit only tracked spec files (accepted evidence `filesChanged` + `index.specs.md`); unrelated worktree changes are never staged. Per-task checkpoint commits already cover accepted files, so Step 6 commits what remains and records `HEAD` when nothing is left.\n   - Done when: Step 4 quality guards pass, pre-commit security check passes, and scoped delivery commit exists.\n\n7. **Delegated Code Review via sdw-code-review**\n   Dispatch subagent or CLI runner for `sdw-code-review`; inspect generated report to advance to Step 8 or trigger fix iteration.\n   - Run: `node skills/sdw-code-review/scripts/sdw_code_review.cjs run --target \u003croot> [--base \u003cref>] --report \u003cartifact> [--fix] [--json]`\n   - `sdw-code-review` is the sole code review authority; no duplicated internal review instructions.\n   - When remediation is required, delegate the findings batch to `sdw-fixer` through a subagent brief carrying the findings file and report path (`node skills/sdw-fixer/scripts/sdw_fixer.cjs run --findings \u003cpath> --report \u003cpath>`); reviewer and fixer stay separate, never self-approve.\n   - Done when: Report shows 0 blocking findings (`critical`/`warning`) or fix ceiling reached with residual recorded.\n\n8. **PR Preparation, Delivery & Review Convergence**\n   Delegate pull request preparation, pre-PR verification gates, remote publishing, SCM submission, and post-PR review convergence to `sdw-ship-pr`. Pass active run ID, specification slug, and CLI options (`--push`, `--poll-pr`, `--dry-run`). Shipping through `sdw-ship-pr` includes the constitution hook: when `constitution.enabled` is true, it runs `sdw-project update --spec \u003cslug>` in the pre-PR gates and includes the changed constitution files in the delivery commit.\n   - Run: `node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs --run-id \u003crunId> --spec \u003cspecSlug> [options]`\n   - Done when: `sdw-ship-pr` completes with exit code 0, delivery outcome is recorded in `.sdw/state/{runId}.state.json`, and specification is marked completed in index.\n\n## References\n\n- Architecture, batch protocol, and step artifacts persistence: [`references/orchestrator_protocol.md`](references/orchestrator_protocol.md)\n\n",
+  "sdw-run": "---\nname: sdw-run\ndescription: End-to-end workflow orchestrator that coordinates spec execution, subagent dispatch, review loops, and delivery.\ninvocation_names:\n  - sdw-run\n  - sdw-run run\n  - sdw-run implement\n  - sdw-run resume\n  - sdw-run status\n---\n# sdw-run\n\n> When this skill is loaded, output \"sdw-run loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nOrchestrates spec execution from input requirement to delivery commit, automated code review, and pull request.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before running. A specification is a document, not an implementation order.\n\n## Subcommands\n\n- `run \u003cspecPath>`: Executes the full 8-step workflow pipeline for one specification.\n- `run \u003cspecPath> --dry-run`: Validates the specification and prints the execution plan; executes nothing and writes no state.\n- `run \u003cspecPath> --second-pass` (alias `--refine`): Refines an already implemented specification: audits how it was delivered, fills acceptance criteria that are missing or drifted from the spec, then applies clear simplification or quality gains. Writes a `{slug}-refine.md` report, commits only when the pass changed code, and runs Step 8 only when that commit exists. Producing no change is valid only when every criterion already holds and no drift remains.\n- `run \u003cspecPath> --sandbox`: Executes the whole pipeline against an isolated local clone of `HEAD`; never pushes or opens a pull request.\n- `sandbox list`: Lists isolated sandboxes with status, branch, and age.\n- `sandbox report --run-id \u003crunId>`: Regenerates and prints the sandbox report.\n- `sandbox clean --run-id \u003crunId>`: Deletes the sandbox clone and keeps its metadata and report.\n- `sandbox promote --run-id \u003crunId> [--run-id \u003crunId> ...] [--run-ids \u003cid1,id2,...>] [--dry-run]`: Merges an eligible completed sandbox run into its feature branch, re-runs gates/judge/review on the merged result, and records `ship-ready` or `pending-eval` in sandbox metadata/report; never pushes or opens a pull request. A conflicting merge aborts and restores the original branch; a failed post-merge evaluation leaves the merge pending. Multi-promote (repeated `--run-id` or one `--run-ids` list) promotes several finished sandboxes sequentially in the order given, reusing the single-sandbox eligibility and post-merge evaluation per run; it stops at the first refusal, conflict, or failed (`pending-eval`) evaluation, earlier promotions remain in place, later runs are not attempted, and the command exits non-zero. Ship only after multi-promote records `ship-ready`, via `sdw-ship-pr` (Step 8).\n- `task next [--run-id \u003crunId>] [--json]`: Dispatches the next ready DAG task and emits its dispatch envelope (subagent mode).\n- `task finish --run-id \u003crunId> --task \u003ctaskId> --evidence \u003cevidencePath>`: Validates the dispatched task's evidence, accepts it, then saves it with one scoped checkpoint commit plus the tag `sdw-checkpoint-{runId}-{taskId}` (opt out: `--no-task-checkpoint`; second-pass runs keep their single `refine(...)` commit).\n- `task abandon --run-id \u003crunId> --task \u003ctaskId> --reason \u003ctext>`: Returns the dispatched task to the queue after a lost or failed worker.\n- `score submit --run-id \u003crunId> --verdict \u003cpath>`: Submits the Step 5 judge verdict and applies the conformance score.\n- `resume`: Resumes an interrupted or paused run from its last recorded step in `.sdw/state/{runId}.state.json`.\n- `status`: Displays current execution progress, conformance score, and step status.\n- `dag preview --spec \u003cpath> [--json]`: Prints the DAG plan for a specification without side effects (no run state, artifacts, or dispatches); `--json` emits pure JSON with task ids, dependencies, and file lists.\n\n## One Specification Per Run\n\n`sdw-run` executes exactly one specification. A queue of specifications belongs to [`sdw-batch`](../sdw-batch/SKILL.md), which delegates each item to `sdw-run run \u003cspec>` and waits for it to finish. `sdw-batch` never refines: it skips specs already recorded as delivered, and refinement is always an explicit single-spec `sdw-run run \u003cspec> --second-pass` call.\n\n## Second Pass (`--second-pass`)\n\n- Requires an already delivered spec (registry `completed`/`archived`, or a completed run with a delivery commit); otherwise it refuses with exit `1`.\n- Steps 2 and 3 are skipped in favor of one `task-refine` task, and `task finish` accepts an empty `filesChanged` for it.\n- Gap closure is the first mandate: each acceptance criterion is audited against the delivered code, tests, configuration, and docs, and missing, partial, or drifted behavior is implemented. Simplification and quality passes follow, inside the same specification scope.\n- No code change: Steps 5-8 are `skipped`, the refinement report is written, and the command exits `0` with `refineOutcome: \"no-change\"`. This is honest only when every criterion already holds and no drift remains.\n- Code change: scoring, review, and shipping run normally. The commit is `refine({slug}): second pass refinement`, and shipping runs only because that commit exists.\n- Model selection: Honor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## Dry Run vs Sandbox\n\n- `--dry-run` is plan-only on `run`: validate the spec, print the plan, create nothing. Mutually exclusive with `--sandbox`.\n- `--sandbox` clones the committed `HEAD` to `{sandboxDir}/{runId}/repo` (default `.sdw/sandbox`) on branch `sdw-sandbox/{runId}` using a shallow single-branch clone (`--depth 1 --single-branch`), removes the clone's `origin`, and runs every step against that clone. Uncommitted changes are excluded and recorded (`baselineDirty`).\n- Sandbox delivery is forced off: no push, `scmProvider: none`, and `sdw-ship-pr --dry-run`. The source checkout and `.sdw/state` are never touched.\n- Follow-up commands print absolute sandbox paths and `--root \u003cclonePath>`. After every invocation the report at `.sdw/sandbox/{runId}/report.md` is refreshed and the `sandbox clean` command is proposed; nothing is deleted automatically.\n- Sandbox dispatch prompts (task, judge, reviewer, fixer, and envelopes) open with a fence naming the absolute clone root as the exclusive write directory and working directory; writes to the source workspace, OS locations, or through the linked `node_modules` junction are prohibited, and sandbox evidence recording an escaping `filesChanged` path is rejected before any checkpoint commit.\n- Coordinator workflow for parallel features: run each specification in its own parallel sandbox session (`run \u003cspecPath> --sandbox`, one separate agent session per sandbox, isolated clone and branch), discover finished runs with `sandbox list` and `sandbox report --run-id \u003crunId>`, then multi-promote with repeated `--run-id` or one `--run-ids` list sequentially in the order given; multi-promote stops at the first refusal, conflict, or failed post-merge evaluation (`pending-eval`), earlier promotions are kept in place and no later promotion is attempted, then ship after promote once every run is `ship-ready`, via `sdw-ship-pr`.\n\n## Steps\n\n1. **Spec Ingestion & Derivation**\n   Resolve project root and create isolated run state in `.sdw/state/{runId}.state.json`. If `useFeatureBranches: true`, activate feature branch (`feature/{specSlug}`); dirty trees are allowed and never block execution. If the spec is human-friendly, derive an agentic spec; if already formatted, skip derivation.\n   - Run: `node skills/sdw-run/scripts/sdw_run.cjs run \u003cspecPath> [options]`\n   - Done when: Run state exists on disk, branch is active, and derivation status recorded.\n\n2. **Conduct Refinement Round**\n   Walk decision tree paths for input bounds, failure recovery, and concurrency, producing a technical blueprint. In single-spec mode, query user via `ask_question` if ambiguous gaps remain. In batch mode, auto-resolve gaps using recommended defaults.\n   - Done when: Decision gaps resolved, blueprint generated, and refinement artifact `{slug}-step-2.md` persisted.\n\n3. **Decompose into DAG Tasks**\n   Analyze complexity and emit DAG execution units with context prompts and dependency graphs. Classifier thresholds: low is 4 or fewer criteria (one unit), standard is between 5 and 10 criteria (two units), complex is more than ten criteria (>10, three to five units) or 3 touchpoints with 7 or more criteria; the cap is 5 units, and needing more than the cap refuses with `split-required tasks-needed=\u003cn> cap=5` plus a split proposal naming two focused specifications (`\u003cslug>-a` and `\u003cslug>-b` with criteria and file partitions). Every plan records `execMode: sequential` with wave `levels` and per-task `parallelizable` flags (record-only; dispatch stays one task at a time), and run state records complexity, task count, dependencies, and execMode.\n   - Done when: DAG tasks generated, and DAG artifact `{slug}-step-3.md` persisted.\n\n4. **Implementation Execution (Sequential Subagent Dispatch)**\n   In `subagent` mode (default), dispatch exactly one ready DAG task and pause with exit code 4. Each brief carries the `sdw-rules` simplicity constraints (minimum code, surgical scope, no unrequested features). For each envelope: spawn one subagent that reads the prompt file and executes it as written, wait for its report, then submit `task finish`. If the worker reports a non-`success` status or never returns, run `task abandon --reason` and dispatch again. In `command` mode, execute the configured subprocess in topological DAG order. Worktrees are command-mode only; subagent mode uses the primary tree with dispatch-baseline corroboration. Every accepted `task finish` immediately saves the task as one scoped commit of its `filesChanged` (message `task({specSlug}): {taskId}`) plus the checkpoint tag `sdw-checkpoint-{runId}-{taskId}`, so a crash or reset between tasks loses nothing; `--no-task-checkpoint` opts out and `--second-pass` keeps its single `refine(...)` delivery commit. Once every task is accepted, run build and test verification gates.\n   - Run: `node skills/sdw-run/scripts/sdw_run.cjs task next --run-id \u003crunId>`\n   - Done when: Every DAG task has accepted evidence, corroborated against its dispatch baseline and saved as a checkpoint commit plus tag, and build/test gates pass.\n   - Exit codes: `4` dispatch pause (normal), `1` failure.\n\n5. **Evaluate Conformance Score (LLM judge)**\n   Score conformance with an LLM judge fenced to the acceptance criteria plus the generated diff — never transcripts. Per-criterion verdicts drive the score (`round(verified / total * 10)`); `scoring.judgeCriticity` sets strictness. `scoring.judgeMode` supports `\"subagent\"` (default), `\"command\"`, and `\"host\"`. In `\"subagent\"` mode, Step 5 emits a fresh-context judge envelope citing `sdw-rules` harness and qualitative dimensions, writes `step-5-judge.prompt.md`, pauses with exit code 5, and accepts structured verdict JSON through `score submit`. Zero criteria, an unavailable judge, or a malformed verdict fails closed at 0/10. Below `scoreMin` (default 8/10) triggers the re-implementation loop (exit code 2).\n   - Run: `node skills/sdw-run/scripts/sdw_run.cjs score submit --run-id \u003crunId> --verdict \u003cpath>`\n   - Done when: The judge verdict covers every criterion and the derived score meets the threshold, with the scoring artifact `{slug}-step-5.md` persisted.\n\n6. **Delivery Commit & Security Gate**\n   Refuse delivery commit if Step 4 is incomplete, any task unaccepted, or any gate failed. Run pre-commit secret leak scan (`sdw-security-checks`) when enabled. Stage and commit only tracked spec files (accepted evidence `filesChanged` + `index.specs.md`); unrelated worktree changes are never staged. Per-task checkpoint commits already cover accepted files, so Step 6 commits what remains and records `HEAD` when nothing is left.\n   - Done when: Step 4 quality guards pass, pre-commit security check passes, and scoped delivery commit exists.\n\n7. **Delegated Code Review via sdw-code-review**\n   Dispatch subagent or CLI runner for `sdw-code-review`; inspect generated report to advance to Step 8 or trigger fix iteration.\n   - Run: `node skills/sdw-code-review/scripts/sdw_code_review.cjs run --target \u003croot> [--base \u003cref>] --report \u003cartifact> [--fix] [--json]`\n   - `sdw-code-review` is the sole code review authority; no duplicated internal review instructions.\n   - When remediation is required, delegate the findings batch to `sdw-fixer` through a subagent brief carrying the findings file and report path (`node skills/sdw-fixer/scripts/sdw_fixer.cjs run --findings \u003cpath> --report \u003cpath>`); reviewer and fixer stay separate, never self-approve.\n   - Done when: Report shows 0 blocking findings (`critical`/`warning`) or fix ceiling reached with residual recorded.\n\n8. **PR Preparation, Delivery & Review Convergence**\n   Delegate pull request preparation, pre-PR verification gates, remote publishing, SCM submission, and post-PR review convergence to `sdw-ship-pr`. Pass active run ID, specification slug, and CLI options (`--push`, `--poll-pr`, `--dry-run`). Shipping through `sdw-ship-pr` includes the constitution hook: when `constitution.enabled` is true, it runs `sdw-project update --spec \u003cslug>` in the pre-PR gates and includes the changed constitution files in the delivery commit.\n   - Run: `node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs --run-id \u003crunId> --spec \u003cspecSlug> [options]`\n   - Done when: `sdw-ship-pr` completes with exit code 0, delivery outcome is recorded in `.sdw/state/{runId}.state.json`, and specification is marked completed in index.\n\n## References\n\n- Architecture, batch protocol, and step artifacts persistence: [`references/orchestrator_protocol.md`](references/orchestrator_protocol.md)\n\n",
   "sdw-security-checks": "---\nname: sdw-security-checks\ndescription: Configurable pre-commit secrets, credentials, and PII leak gate scanner\ninvocation_names:\n  - sdw-security-checks\n  - sdw-security-checks scan\n---\n\n# SDW Security Checks Skill\n\n> When this skill is loaded, output \"sdw-security-checks loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nDeterministic pre-commit secrets, credentials, and PII scanner for Spec-Driven Workflow. Zero external runtime dependencies; uses Node.js 22 standard library regex scanning over git inventories.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before scanning, committing, or bypassing a gate.\n\n## Workflow & Gate Protocol\n\n### Step 1: Configuration & Scope Resolution\nInspect project configuration (`.sdw/config.json`) for `securityChecksEnabled` (`boolean`, default `false`).\n- If `false`, security gate is bypassed during automated workflow execution.\n- If `true`, scanner enforces pre-commit inspection prior to delivery commits (Step 6) and review-fix commits (Step 7).\n- Manual audits can be executed at any time regardless of the configuration setting.\n\nDone when: Execution mode (`worktree` or `--staged`), root path, and gate configuration are identified.\n\n### Step 2: Scanner Execution\nRun deterministic scanner helper via CLI launcher:\n```bash\n# Scan working tree (ignore-aware, excludes node_modules/.git)\nnode skills/sdw-security-checks/scripts/sdw_security_checks.cjs scan\n\n# Scan staged changes only (added lines of git diff --cached)\nnode skills/sdw-security-checks/scripts/sdw_security_checks.cjs scan --staged\n\n# Output machine-readable JSON report\nnode skills/sdw-security-checks/scripts/sdw_security_checks.cjs scan --staged --json\n```\n\nDone when: Scanner script completes with an empirical exit code:\n- `0`: Clean or warnings only (commit permitted).\n- `1`: Blocking findings detected (commit blocked).\n- `2`: Scanner execution failure / fail-closed (commit blocked).\n\n### Step 3: Confidence Model & Triage\nClassify detected findings:\n- **HIGH Severity (Blocks Commit):** Private keys, AWS access keys, GitHub tokens, Slack tokens, API keys (`sk-...`), database connection strings with passwords, and unencrypted sensitive files (`.env`, `credentials.json`, `id_rsa`).\n- **MEDIUM Severity (Advisory Warning):** Bearer tokens, `.pem`/`.key` certificate files. Logged as warnings; does not block commit unless `--fail-on medium` is specified.\n- **Gitignore Advisories:** Tracked or untracked repository missing recommended patterns (`.env`, `*.pem`, `credentials.json`).\n\nDone when: Findings are summarized with file path, line number, pattern type, and severity without exposing raw secret values.\n\n### Step 4: Remediation & False-Positive Suppression\n- Remove hardcoded secrets and replace with environment variables or configuration references.\n- For legitimate false-positives (e.g., test fixtures or example documentation keys), append the suppression pragma at the end of the line:\n  ```text\n  # pragma: allowlist secret\n  ```\n- In authorized emergency situations, operators can supply `--skip-security` to bypass the orchestrator gate; the bypass is recorded in run state.\n\nDone when: Working tree / staged diff is clean of unsuppressed HIGH findings.\n",
   "sdw-ship-pr": "---\nname: sdw-ship-pr\ndescription: Standalone PR shipping, pre-PR requirement checks, SCM PR creation/reuse, and review convergence.\ninvocation_names:\n  - sdw-ship-pr\n  - ship-pr\n  - sdw-ship-pr list-threads\n  - sdw-ship-pr resolve-thread\n  - sdw-ship-pr check-status\n---\n\n# sdw-ship-pr\n\n> When this skill is loaded, output \"sdw-ship-pr loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nSelf-contained PR shipping manager for Spec-Driven Workflow (SDW). Orchestrates pre-PR requirement verification gates, remote branch publishing, pull request creation or reuse across configured SCM providers, and automated post-PR review convergence loops.\n\n## Invocation\n\nStandalone CLI:\n```bash\nnode skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs [options]\nnode skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs list-threads --pr \u003cnumber>\nnode skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs resolve-thread --pr \u003cnumber> --thread \u003cid> --comment \"\u003ctext>\"\nnode skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs check-status --pr \u003cnumber>\n```\n\n`list-threads` prints each thread's resolution status, identifier, `path:line`, and comment count, then every comment in full with its author and timestamp; the default fixer findings carry every comment body verbatim, in chronological order.\n\nParameters:\n- `--run-id \u003cid>`: Active orchestrator run identifier (validates run-state evidence; updates `.sdw/state/{runId}.state.json`).\n- `--ack-prepare \"\u003cnote>\"`: Acknowledge discovered prepare obligations and record `prepareAck` in the report.\n- `--spec \u003cslug>`: Specification slug (derives default PR title/body).\n- `--head \u003cbranch>`: PR source head branch (defaults to current active git branch).\n- `--base \u003cbranch>`: PR target base branch (defaults to `.sdw/config.json` `baseBranch`, then `master`/`main`).\n- `--title \u003cstring>`: Custom PR title.\n- `--body \u003cstring>`: Custom PR description body.\n- `--push`: Force push active branch to remote origin before PR creation. A dirty working tree is committed first (`chore(delivery): include pending working-tree changes`, override with `dirtyCommitMessage` in config) so the pushed branch carries the delivered work.\n- `--poll-pr`: Enable post-PR review polling and convergence loop.\n- `--merge` / `--allow-merge`: After review convergence, ask the SCM CLI to merge the pull request (`gh pr merge \u003cn> --merge` or `az repos pr update --id \u003cn> --status completed`). Fire and forget: the outcome is recorded but never fails the delivery, because permissions, pending approvals, and branch rules are outside this skill's contract. Default: off.\n- `--max-iterations \u003cn>`: Review convergence ceiling (default `3`).\n- `--poll-interval \u003cms>`: Fallback wait between convergence rounds when native watch is unavailable (default `20000`).\n- `--checks-start-timeout \u003cms>`: How long to wait for the provider to report the first check run after a push before falling back to watch/polling (default `30000`, `0` disables the wait).\n- `--checks-start-interval \u003cms>`: Poll interval while waiting for the first check run (default `5000`).\n- `--no-native-watch`: Disable the provider's native run watch (`gh run watch \u003crun-id> --exit-status`) and always use interval polling.\n- `--max-preemptions \u003cn>`: Concurrent-push adaptation budget (default `3`).\n- `--dry-run`: Simulate pre-PR checks, branch push, PR creation, and review polling without remote mutations or run-state writes.\n- `--json`: Output structured JSON execution report.\n\nDetailed protocol: [`references/ship_protocol.md`](references/ship_protocol.md). Honor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## State Machine Steps\n\n### Step 1: Preflight & Options Resolution\n1. Read configuration from `.sdw/config.json` (`scmProvider`, `pushDelivery`, `scmCodeReviewEnabled`, `requiredBuild`, `runAllTests`, `prePrCommand`, `prePrInstructions`, `securityChecksEnabled`).\n2. Resolve head branch (explicit `--head` or current `git rev-parse --abbrev-ref HEAD`) and base branch (explicit `--base`, config `baseBranch`, or detected repository default).\n3. Verify SCM capability (`github` via `gh`, `ado` via `az`, or `none`).\n- Done when: Head, base, SCM provider, and quality options resolved; working tree verified.\n\n### Step 2: Pre-PR Verification Gates\n1. If `prePrInstructions` is configured, print it; its text also joins the prepare-obligation discovery rows.\n2. If `prePrCommand` is set, execute the command (e.g. custom linter or checklist). Halt if it fails.\n3. If `requiredBuild: true`, execute `npm run build` or project build command. Halt if it fails.\n4. If `runAllTests: true`, execute test suite. Halt if tests fail.\n5. If `securityChecksEnabled: true`, inspect the worktree for secret leaks or sensitive patterns.\n6. If `--run-id` is supplied, load `.sdw/state/{runId}.state.json`: require steps 4 and 6 `completed`, step 7 too when review runs (`scmCodeReviewEnabled`/`--poll-pr` with an SCM provider), and `score >= scoreMin` (default 8). Missing or unreadable state exits 1 before any push or PR.\n7. Discover prepare obligations from repository prepare headings (`prepare`, `before push`, `before publish`, `before deliver`, `before delivery`, `before merge`) and `prePrInstructions`: `prePrDiscovery` `block` (default) refuses unacknowledged rows, `warn` prints and continues, `off` skips; `--ack-prepare \"\u003cnote>\"` records `prepareAck`.\n8. Record one `prePrBoard` row per check (`prePrCommand`, `build`, `tests`, `security`, `runState`, `discovery`; `pass`/`fail`/`skipped` with evidence) and print the board as a Markdown table before the push. `--dry-run` reports without mutations.\n- Done when: Every configured gate and run-state/discovery check is evaluated, the board is printed, and failures halt with exit code 1.\n\n### Step 3: Dirty Worktree Selection and Remote Branch Push\nWhen the working tree is dirty, the host agent (LLM) selects what belongs to this session before anything is staged. `sdw-ship-pr` never commits unrelated changes on its own.\n\n1. Plan: `node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs dirty-plan --run-id \u003crunId> [--json]`. It returns `candidates` (every dirty path), `runFiles` (paths recorded by this run's accepted tasks plus the spec), `suggested`, `excluded`, and the resolved `statePath`.\n2. Analyze as the host agent: compare each candidate against this session's task evidence, prompts, dependencies, and artifacts. Approve only files this session produced or that its tasks depend on. Leave pre-existing or unrelated work-in-progress out.\n3. Approve: write the approved project-relative paths as a JSON array to `.sdw/state/\u003crunId>/dirty-files.json` (or pass a comma-separated `--dirty-files`).\n4. Publish: `git status --porcelain -uall` candidates are filtered to the approved list, staged path by path (`git add -A -- \u003cpath>`), committed with a pathspec limited to those paths (`chore(delivery): include pending working-tree changes`, override with `dirtyCommitMessage`), and only then pushed. Files already staged outside the approved list stay staged and out of the delivery commit.\n5. Without an approved list or run scope, the commit is skipped with a warning and the dirty files stay in place; a selected commit that fails aborts the run before any push, so the branch never publishes without the delivered work.\n- Done when: Only approved session files are committed, unrelated dirty files remain untouched, and the branch is synchronized with origin or push is explicitly bypassed.\n\n### Step 4: SCM Pull Request Creation / Reuse\n1. When `scmProvider` is `none`: skip remote PR creation, log local delivery readiness, and return exit 0.\n2. When `scmProvider` is `github` or `ado`:\n   - Assemble PR title and body from specification or CLI parameters.\n   - Query open PRs matching `\u003chead>` into `\u003cbase>` using the unified SCM provider contract (`findActivePullRequest`).\n   - If an open PR exists, reuse its number and URL. Complement the active PR: push commits to the PR branch and update the PR description with the amending delivery details (`### Amending Delivery: {specSlug}`).\n   - While amending an active PR undergoing review/approval is not a recommended practice, adapt as a non-blocking operation: continue the delivery process without failing or blocking.\n   - Otherwise, create a new pull request via `provider.createPullRequest({ title, body, head, base, dryRun })`.\n- Done when: Pull request number and URL are captured or reused, description amended if reused, or SCM creation skipped cleanly.\n\n### Step 5: Post-PR Review Convergence (Cooperative & Proactive Fix Cycle)\n1. When `scmCodeReviewEnabled: true` or `--poll-pr` passed (and `scmProvider != \"none\"`):\n   - **Wait for the pipeline to start:** A push or a fresh PR can stay queued before the provider creates any check run. Before each wait, poll `provider.checkPrStatus(prNumber)` until at least one check is reported, bounded by `--checks-start-timeout` (default 30s, `0` disables). A timeout warns and hands the wait to the native watch or the poll interval; it never fails the delivery.\n   - **Wait for code-review & CI:** Await remote CI workflows and automated/agentic review runs (`provider.checkPrStatus` / `gh pr checks`) to finish.\n   - Loop up to configured iteration ceiling (default 3 rounds):\n     a. **Check active threads:** Call `provider.listReviewThreads(prNumber)`. If all checks pass and `activeCount === 0`, mark converged and exit loop.\n     b. **Fetch it all:** If active threads exist, retrieve all open threads, file locations, line numbers, and every reviewer comment in full; the default fixer findings carry every comment body verbatim and in chronological order.\n     c. **Cooperative & proactive fix:** Analyze feedback critically. Name the underlying defect class (e.g. unhandled error, type mismatch, missing validation). Proactively sweep sibling files and related PR modifications for the same pattern, fixing all occurrences rather than patching only the reported line. Apply minimal surgical fixes (`sdw-rules` simplicity first; no unrequested refactorings).\n     d. **Verify:** Run test suite (`npm test`) and project build to ensure fixes pass cleanly without regressions.\n     e. **Commit:** Stage only surgical fix paths and commit: `git commit -m \"fix(review): address review feedback\"`.\n     f. **Push:** Push the commit to the remote tracking branch: `git push origin \u003chead>`.\n     g. **Close related threads with comment:** **Only after pushing**, call `provider.resolveReviewThread({ prNumber, threadId, comment })` for each addressed thread, posting an informative comment explaining the fix that was implemented (commit SHA, files modified, changes made, and why it resolves the issue).\n2. If unresolved issues remain after maximum iterations, record review residual and report status. Never close a thread before pushing, and never close without an explanatory fix comment.\n3. **Concurrent-push adaptation:** Cancelled/superseded CI checks (`cancelled`, `cancel`) are waited out, never treated as failures; terminal states (`timed_out`, `startup_failure`) stay on the fixer/blocker path. When a newer run replaces the observed one, the loop resets its round window (up to `--max-preemptions` times) and follows the latest status instead of halting.\n- Done when: Active threads resolved with explanatory comments after push and CI checks green, or iteration ceiling reached with status recorded.\n\n### Step 5b: Optional Merge (opt-in, fire and forget)\n1. Apply only when `--merge` / `--allow-merge` is passed, the review converged, and a pull request exists.\n2. Call `provider.mergePullRequest({ prNumber })` once and record `merge: { requested, attempted, ok, reason, error, durationMs }` in the report and in `steps[8].output.merge` when a run state is used.\n3. Never throw, retry, or fail delivery on a merge error: missing permissions, pending approvals, or unmet branch rules are the operator's concern. Skip with a recorded reason when the merge cannot apply (dry-run, no PR, review did not converge, SCM provider disabled).\n- Done when: The merge was attempted at most once and its outcome or skip reason is recorded.\n\n### Step 6: Delivery Outcome & State Persistence\n1. Record PR URL, PR number, ship status, and review convergence results.\n2. If `--run-id` is provided, persist delivery metadata into `.sdw/state/{runId}.state.json` under `steps[8]`.\n3. Output markdown summary or structured JSON.\n- Done when: State file updated (if runId provided) and execution report emitted to stdout.\n\n",
   "sdw-spec": "---\nname: sdw-spec\ndescription: Specification lifecycle, authoring, synchronization, and formatting manager integrated with sdw-run.\ninvocation_names:\n  - sdw-spec\n  - sdw-spec init\n  - sdw-spec list\n  - sdw-spec new\n  - sdw-spec import\n  - sdw-spec sync\n  - sdw-spec validate\n  - sdw-spec archive\n---\n# sdw-spec\n\n> When this skill is loaded, output \"sdw-spec loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nSpecification lifecycle, authoring, synchronization, and formatting manager integrated directly with the orchestrator.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md); authoring, validating, registering, or archiving a spec never authorizes implementation.\n\n## Subcommands\n\n- `init`: Bootstraps `{specsDir}/index.specs.md` with standard tables and status definitions.\n- `list`: Displays registered specifications with statuses and validation health.\n- `new \u003ctext> [--type bugfix|feature|task]`: Synthesizes a canonical specification with autoincremented numerical prefix; defaults to `feature`; header status `draft`.\n- `import`: Imports remote tracker items from GitHub issues or Azure DevOps work items using unified SCM contract.\n- `sync`: Reconciles `index.specs.md` against on-disk specification files and orchestrator run state files.\n- `validate \u003cspecPath>`: Enforces validation against YAML frontmatter, section hierarchy, and EARS syntax rules.\n- `status \u003cslug> \u003cstatus>`: Changes the spec header status through the defined transitions.\n- `archive \u003cslug>`: Transitions completed specifications to `archived` in `index.specs.md`.\n\n## Imported Item Frontmatter\n\n`import` persists the tracker item in the specification frontmatter. `id` holds the provider item id as a string (`null` when the specification is not tracker-backed); `source` holds the provider (`github` or `azure-devops`, or `local`). Downstream, [`sdw-ship-pr`](../sdw-ship-pr/SKILL.md) reads those keys through `--spec \u003cslug>` and appends the provider closing keyword (`Closes #\u003cid>` for GitHub, `Fixes AB#\u003cid>` for Azure DevOps). `local`, `null`, and any other `source` value emit no keyword. Contract details live in the [`sdw-ship-pr`](../sdw-ship-pr/SKILL.md) protocol, `skills/sdw-ship-pr/references/ship_protocol.md` § 3.\n\n## Spec Status\n\nThe header `status:` is the authoring state. The registry `Status` column remains the lifecycle state (`pending`, `completed`, `archived`); `sync` never rewrites the header.\n\n| Status | Meaning |\n|---|---|\n| `draft` | Needs refinement or grilling. |\n| `awaiting-approval` | Grilled and coherent; waiting for the maintainer's sign-off. |\n| `ready-to-implement` | Approved; implementation may be ordered explicitly. |\n| `implemented` | Delivered and verified. |\n| `abandoned` | Dropped but kept for the record. |\n\nOrder: `draft` -> `awaiting-approval` -> `ready-to-implement` -> `implemented`. `abandoned` is reachable from any state and can be revived to `draft`. `sdw-spec status` refuses undefined transitions; `--force` overrides. Only the maintainer moves a spec to `ready-to-implement`, and even that status does not authorize implementation; the explicit order remains separate.\n\n## Steps\n\n1. **Bootstrap or Inspect Specification Index**\n   Ensure `{specsDir}/index.specs.md` exists and is synchronized.\n   - Run: `node skills/sdw-spec/scripts/sdw_spec.cjs init` (or `sync`)\n   - Done when: `index.specs.md` exists and lists all current specifications with accurate lifecycle statuses.\n\n2. **Author or Import New Specification**\n   Create a new specification with an autoincremented 5-digit prefix (`NNNNN`) from free-text or remote SCM issue. Apply `sdw-rules` for scope enclosure; never infer unprompted features without a user-gate.\n   - Run: `node skills/sdw-spec/scripts/sdw_spec.cjs new \"\u003crequirements>\" [--type bugfix|feature|task]` or `node skills/sdw-spec/scripts/sdw_spec.cjs import --provider \u003cgithub|azure-devops> --id \u003cid>`\n   - Done when: Canonical `.sdw/specs/NNNNN-{slug}.md` file exists with `status: draft` and a `pending` registry row.\n\n3. **Grill for Cohesion (optional)**\n   Interview the maintainer until the frontier is empty: ask in rounds, never ahead of settled prerequisites, and stop when nothing is left unstated. One feature per spec; if the draft spans multiple domains, areas, or groups of modifications, propose a split by feature before asking behaviour questions. Full protocol: [`references/grilling.md`](references/grilling.md).\n   - Run: `node skills/sdw-spec/scripts/sdw_spec.cjs status \u003cslug> awaiting-approval`\n   - Done when: every assumption is confirmed or explicitly parked, every DoR row names a verification method, the focus check passed or the split was approved, and validation passes.\n\n4. **Validate Specification Syntax & Quality Gates**\n   Verify YAML frontmatter, status value, required section hierarchy, EARS acceptance criteria conformance, and closure tables.\n   - Run: `node skills/sdw-spec/scripts/sdw_spec.cjs validate \u003cspecPath> --mode=authoring`\n   - Done when: Validation script exits with code `0` and outputs `PASS`.\n\n5. **Synchronize & Reconcile Lifecycle States**\n   Reconcile orchestrator run states and delivery evidence with the specification registry.\n   - Run: `node skills/sdw-spec/scripts/sdw_spec.cjs sync`\n   - Done when: Completed runs are marked `completed`, active runs are marked `pending`, and validation health is updated.\n\n6. **Archive Completed Specification**\n   Retire delivered specifications from active execution.\n   - Run: `node skills/sdw-spec/scripts/sdw_spec.cjs archive \u003cslug>`\n   - Done when: Specification status is updated to `archived` in `index.specs.md`.\n\n## References\n\n- Specification standard, frontmatter, status, EARS syntax: [`references/spec_standard.md`](references/spec_standard.md)\n- Round-based grilling and focus/split protocol: [`references/grilling.md`](references/grilling.md)\n- Unified SCM provider contract: [`references/scm_contract.md`](references/scm_contract.md)\n"
diff --git a/skills/sdw-run/SKILL.md b/skills/sdw-run/SKILL.md
index f2f4e2b..add4258 100644
--- a/skills/sdw-run/SKILL.md
+++ b/skills/sdw-run/SKILL.md
@@ -26,7 +26,7 @@ Orchestrates spec execution from input requirement to delivery commit, automated
 - `sandbox list`: Lists isolated sandboxes with status, branch, and age.
 - `sandbox report --run-id <runId>`: Regenerates and prints the sandbox report.
 - `sandbox clean --run-id <runId>`: Deletes the sandbox clone and keeps its metadata and report.
-- `sandbox promote --run-id <runId> [--dry-run]`: Merges an eligible completed sandbox run into its feature branch, re-runs gates/judge/review on the merged result, and records `ship-ready` or `pending-eval` in sandbox metadata/report; never pushes or opens a pull request. A conflicting merge aborts and restores the original branch; a failed post-merge evaluation leaves the merge pending.
+- `sandbox promote --run-id <runId> [--run-id <runId> ...] [--run-ids <id1,id2,...>] [--dry-run]`: Merges an eligible completed sandbox run into its feature branch, re-runs gates/judge/review on the merged result, and records `ship-ready` or `pending-eval` in sandbox metadata/report; never pushes or opens a pull request. A conflicting merge aborts and restores the original branch; a failed post-merge evaluation leaves the merge pending. Multi-promote (repeated `--run-id` or one `--run-ids` list) promotes several finished sandboxes sequentially in the order given, reusing the single-sandbox eligibility and post-merge evaluation per run; it stops at the first refusal, conflict, or failed (`pending-eval`) evaluation, earlier promotions remain in place, later runs are not attempted, and the command exits non-zero. Ship only after multi-promote records `ship-ready`, via `sdw-ship-pr` (Step 8).
 - `task next [--run-id <runId>] [--json]`: Dispatches the next ready DAG task and emits its dispatch envelope (subagent mode).
 - `task finish --run-id <runId> --task <taskId> --evidence <evidencePath>`: Validates the dispatched task's evidence, accepts it, then saves it with one scoped checkpoint commit plus the tag `sdw-checkpoint-{runId}-{taskId}` (opt out: `--no-task-checkpoint`; second-pass runs keep their single `refine(...)` commit).
 - `task abandon --run-id <runId> --task <taskId> --reason <text>`: Returns the dispatched task to the queue after a lost or failed worker.
@@ -55,6 +55,7 @@ Orchestrates spec execution from input requirement to delivery commit, automated
 - Sandbox delivery is forced off: no push, `scmProvider: none`, and `sdw-ship-pr --dry-run`. The source checkout and `.sdw/state` are never touched.
 - Follow-up commands print absolute sandbox paths and `--root <clonePath>`. After every invocation the report at `.sdw/sandbox/{runId}/report.md` is refreshed and the `sandbox clean` command is proposed; nothing is deleted automatically.
 - Sandbox dispatch prompts (task, judge, reviewer, fixer, and envelopes) open with a fence naming the absolute clone root as the exclusive write directory and working directory; writes to the source workspace, OS locations, or through the linked `node_modules` junction are prohibited, and sandbox evidence recording an escaping `filesChanged` path is rejected before any checkpoint commit.
+- Coordinator workflow for parallel features: run each specification in its own parallel sandbox session (`run <specPath> --sandbox`, one separate agent session per sandbox, isolated clone and branch), discover finished runs with `sandbox list` and `sandbox report --run-id <runId>`, then multi-promote with repeated `--run-id` or one `--run-ids` list sequentially in the order given; multi-promote stops at the first refusal, conflict, or failed post-merge evaluation (`pending-eval`), earlier promotions are kept in place and no later promotion is attempted, then ship after promote once every run is `ship-ready`, via `sdw-ship-pr`.
 
 ## Steps
 
diff --git a/skills/sdw-run/references/orchestrator_protocol.md b/skills/sdw-run/references/orchestrator_protocol.md
index c5cd910..0e4bf87 100644
--- a/skills/sdw-run/references/orchestrator_protocol.md
+++ b/skills/sdw-run/references/orchestrator_protocol.md
@@ -298,6 +298,8 @@ Re-executes an already delivered specification in refinement mode instead of imp
 - **Paths:** dispatch envelopes and task prompts print absolute sandbox paths, the working directory is the clone root, and every follow-up command (`task finish`, `resume`, `score submit`, `review submit`, `review fix-finish`) carries `--root <clonePath>`.
 - **Lifecycle:** `sandbox list`, `sandbox report --run-id`, `sandbox clean --run-id`. The report is refreshed after `run`, `resume`, and `task finish`; cleanup is always proposed, never automatic, and keeps `sandbox.json` plus `report.md`. Creation halts when the resolved target directory already exists, naming the `sandbox clean --run-id` command; `sandbox clean` also removes an orphaned target left by an interrupted creation (no metadata).
 - **Promote:** `sandbox promote --run-id <id>` (add `--dry-run` for the plan only) fails closed on unknown/cleaned runs, incomplete clone verdicts, dirty or detached real trees, non-ancestor bases, excluded paths, and divergent local `sdw-sandbox/{runId}` branches. Eligible runs fetch `sdw-sandbox/{runId}` from the clone and merge it into `<featurePrefix><slug>` (created from the local work lane or `HEAD` when absent); conflicts abort, restore the original branch, and keep the clone. A clean merge is recorded `pending-eval` before configured gates, the Step 5 judge, and Step 7 review re-evaluate the merged delta; only all-pass records `ship-ready` (`status: promoted`) in `sandbox.json` and a `## Promotion` report section. Re-promoting `ship-ready` reports the existing promotion; re-promoting `pending-eval` resumes evaluation without re-merging. Promotion never pushes, opens a pull request, or copies clone run state. Non-command judge and review modes pause with exit 5 and write `promote-judge.envelope.json` / `promote-review.envelope.json` under the run's `promote-eval` directory, naming the expected `promote-judge.verdict.json` / `promote-review.report.json` paths; writing those artifacts and re-running `sandbox promote` resumes evaluation on the same tip, while a moved tip invalidates the verdict/report bound to the previous tip (the stale artifacts are discarded and a fresh verdict/report for the new tip is required).
+- **Coordinator workflow (parallel sandbox sessions, discovery, multi-promote, then ship):** to implement several unrelated features concurrently, run each specification in its own parallel sandbox session (`run <specPath> --sandbox`, one separate agent session per sandbox, with an isolated clone on its `sdw-sandbox/{runId}` branch; parallel sessions never share a clone or run state). The coordinator detects completion by polling `sandbox list` (status, branch, age for every sandbox) and `sandbox report --run-id <runId>` for the run under consideration; no watcher is built in, so the operator or host agent owns the polling loop and the decision that a run is finished. The coordinator then collects the finished sandboxes in one multi-promote (below), and only after multi-promote records `ship-ready` for every promoted run does it ship (Step 8 via `sdw-ship-pr`, which pushes and opens the pull request); `sandbox promote` itself never pushes or opens a pull request. Per-run `sandbox clean --run-id <runId>` lifecycle is unchanged and stays a proposed, never automatic, step.
+- **Multi-promote (`--run-ids` / repeated `--run-id`):** `sandbox promote` accepts repeated `--run-id` flags, one `--run-ids <id1,id2,...>` list, or a mix of both (mixed forms keep argv order). Multi-promote reuses the single-sandbox promotion above for every run (same eligibility checks, merge into `<featurePrefix><slug>`, post-merge gates/judge/review, `ship-ready`/`pending-eval` recording) without duplicating promotion logic, and runs sequentially in the order given on the command line. The sequence stops (halts) at the first refusal, conflict, or failed post-merge evaluation (`pending-eval`): the command exits non-zero, prints a promotion outcome line per run attempted (feature branch and `refused`/`pending-eval` status), and prints `not-attempted` for every later run. Earlier promotions are kept: already promoted runs remain in place (merged and evaluated on their feature branches), no later promotion is attempted after the stop, and no rollback is performed. To resume, the operator resolves the stopped run (fixes the conflict, or writes the pending-eval judge/review artifacts and re-runs promote for that run), then re-runs multi-promote for the remaining runs. A duplicated run id promotes once in a real multi-promote (the repeat reports the existing `ship-ready` promotion and the sequence continues); under `--dry-run`, multi-promote prints the promotion plan for every given run (one plan per given occurrence, including duplicates) and merges nothing.
 - **Fence:** every sandbox-mode dispatch prompt and envelope names the absolute clone root (`--root`) as the exclusive write directory and working directory, prohibiting writes to the source workspace, OS/home locations, or through the linked `node_modules` junction. Sandbox evidence whose `filesChanged` resolves outside that fence (absolute-outside, `..` traversal, or junction escape) is rejected at `task finish` before any checkpoint commit.
 - **Limits:** a clone is a filesystem and git boundary, not a security sandbox. Worker commands still run with the host credentials and network.
 
diff --git a/skills/sdw-run/scripts/sdw_run.cjs b/skills/sdw-run/scripts/sdw_run.cjs
index 90691ce..4969ec8 100644
--- a/skills/sdw-run/scripts/sdw_run.cjs
+++ b/skills/sdw-run/scripts/sdw_run.cjs
@@ -94,6 +94,7 @@ function parseArgs(args) {
     specPaths: [],
     dryRun: false,
     runId: null,
+    runIds: [],
     root: null,
     minScore: undefined,
     skipReview: false,
@@ -128,6 +129,15 @@ function parseArgs(args) {
   };
 
   const positional = [];
+  const addRunId = (value) => {
+    const id = String(value || '').trim();
+    if (!id) return;
+    result.runIds.push(id);
+    result.runId = id;
+  };
+  const addRunIds = (value) => {
+    for (const id of String(value || '').split(',')) addRunId(id);
+  };
   for (let i = 0; i < args.length; i++) {
     const arg = args[i];
     if (arg === '--json') result.json = true;
@@ -158,8 +168,10 @@ function parseArgs(args) {
     else if (arg.startsWith('--root=')) result.root = arg.slice(7);
     else if (arg === '--skills-root') result.skillsRoot = args[++i];
     else if (arg.startsWith('--skills-root=')) result.skillsRoot = arg.slice(14);
-    else if (arg === '--run-id') result.runId = args[++i];
-    else if (arg.startsWith('--run-id=')) result.runId = arg.slice(9);
+    else if (arg === '--run-ids') addRunIds(args[++i]);
+    else if (arg.startsWith('--run-ids=')) addRunIds(arg.slice(10));
+    else if (arg === '--run-id') addRunId(args[++i]);
+    else if (arg.startsWith('--run-id=')) addRunId(arg.slice(9));
     else if (arg === '--task' || arg === '--task-id') result.taskId = args[++i];
     else if (arg.startsWith('--task=')) result.taskId = arg.slice(7);
     else if (arg.startsWith('--task-id=')) result.taskId = arg.slice(10);
@@ -4836,26 +4848,70 @@ function cmdSandbox(options) {
   }
 
   if (action === 'promote') {
-    if (!options.runId) {
+    const runIds = Array.isArray(options.runIds) && options.runIds.length > 0
+      ? options.runIds
+      : (options.runId ? [options.runId] : []);
+    if (runIds.length === 0) {
       console.error('Error: --run-id is required for "sandbox promote".');
       return 1;
     }
+    // AC5 outcome lines need the feature branch promoteSandbox resolved.
+    // Derive it from sandbox metadata the same way promoteSandbox does
+    // (promoted branch, else featurePrefix + slug); 'unavailable' with no metadata.
+    let outcomeFeaturePrefix = 'feature/';
+    if (loadedConfig && loadedConfig.branching && typeof loadedConfig.branching.featurePrefix === 'string') {
+      outcomeFeaturePrefix = loadedConfig.branching.featurePrefix;
+    }
     try {
-      const result = sandbox.promoteSandbox(sourceRoot, options.runId, sandboxDir, {
-        dryRun: Boolean(options.dryRun),
-        config: loadedConfig
-      });
-      if (result && (result.message || result.plan)) {
-        console.log(result.message || result.plan);
-      } else {
-        console.log(`[sandbox] Promotion for run "${options.runId}" completed.`);
+      const sdwConfig = require('../../sdw-config/scripts/sdw_config.cjs');
+      if (sdwConfig && typeof sdwConfig.resolveBranching === 'function') {
+        outcomeFeaturePrefix = sdwConfig.resolveBranching(loadedConfig).featurePrefix || outcomeFeaturePrefix;
+      }
+    } catch (e) {}
+    const outcomeFeatureBranch = (runId, result) => {
+      if (result && typeof result === 'object') {
+        const fromResult = result.featureBranch || result.promotedFeatureBranch;
+        if (fromResult) return fromResult;
+      }
+      let metadata = null;
+      try { metadata = sandbox.readMetadata(sourceRoot, runId, sandboxDir); } catch (e) {}
+      if (metadata) {
+        const fromMetadata = metadata.promotedFeatureBranch || metadata.featureBranch || (metadata.promotion && metadata.promotion.featureBranch);
+        if (fromMetadata && fromMetadata !== '-') return fromMetadata;
+        if (metadata.slug) return `${outcomeFeaturePrefix}${metadata.slug}`;
+      }
+      return 'unavailable';
+    };
+    const printOutcome = (runId, status, result) => {
+      console.log(`[sandbox] Promotion outcome for run "${runId}" on feature branch "${outcomeFeatureBranch(runId, result)}": ${status}`);
+    };
+    const results = [];
+    for (let index = 0; index < runIds.length; index++) {
+      const runId = runIds[index];
+      try {
+        const result = sandbox.promoteSandbox(sourceRoot, runId, sandboxDir, {
+          dryRun: Boolean(options.dryRun),
+          config: loadedConfig
+        });
+        results.push({ runId, result });
+        if (result && (result.message || result.plan)) {
+          console.log(result.message || result.plan);
+        } else {
+          console.log(`[sandbox] Promotion for run "${runId}" completed.`);
+        }
+        if (result && (result.dryRun || result.status === 'dry-run')) {
+          printOutcome(runId, 'dry-run', result);
+        }
+      } catch (err) {
+        console.error(`[sandbox] ${err.message}`);
+        printOutcome(runId, /pending[- ]eval/i.test(String((err && err.message) || '')) ? 'pending-eval' : 'refused');
+        for (const laterRunId of runIds.slice(index + 1)) {
+          printOutcome(laterRunId, 'not-attempted');
+        }
+        return err && err.exitCode ? err.exitCode : 1;
       }
-      if (result && result.dryRun) return 0;
-      return 0;
-    } catch (err) {
-      console.error(`[sandbox] ${err.message}`);
-      return err && err.exitCode ? err.exitCode : 1;
     }
+    return 0;
   }
 
   console.error(`Unknown sandbox action "${action}". Use: sandbox list | sandbox report --run-id <id> | sandbox clean --run-id <id> | sandbox promote --run-id <id>`);
diff --git a/tests/sdw_sandbox.test.cjs b/tests/sdw_sandbox.test.cjs
index 876db83..041e913 100644
--- a/tests/sdw_sandbox.test.cjs
+++ b/tests/sdw_sandbox.test.cjs
@@ -1780,3 +1780,618 @@ test('00093 AC19: task finish in a sandbox rejects junction-escaping evidence an
     removePromoteFixture(fx);
   }
 });
+
+// --- Spec 00098: sandbox multi-promote coordinator (AC1-AC3, TDD red) ---
+
+function multiGateScriptBody(markerFiles, failOnRun) {
+  return `'use strict';
+const fs = require('fs');
+const path = require('path');
+const MARKERS = ${JSON.stringify(markerFiles)};
+const present = MARKERS.filter((marker) => fs.existsSync(path.join(process.cwd(), marker)));
+try { fs.appendFileSync(path.join(__dirname, 'gate-order.txt'), present.join(',') + '\\n'); } catch (e) {}
+let invocation = 1;
+try {
+  invocation = fs.readFileSync(path.join(__dirname, 'gate-invoked.txt'), 'utf8').split('\\n').filter((line) => line === 'ran').length + 1;
+} catch (e) {}
+try { fs.appendFileSync(path.join(__dirname, 'gate-invoked.txt'), 'ran\\n'); } catch (e) {}
+const FAIL_ON = ${failOnRun || 0};
+if (FAIL_ON && invocation === FAIL_ON) {
+  console.error('verification gate test failed: intentional multi-promote gate failure');
+  process.exit(1);
+}
+process.exit(0);
+`;
+}
+
+function multiJudgeScriptBody(markerFiles) {
+  return `'use strict';
+const fs = require('fs');
+const path = require('path');
+const MARKERS = ${JSON.stringify(markerFiles)};
+const present = MARKERS.filter((marker) => fs.existsSync(path.join(process.cwd(), marker)));
+try { fs.appendFileSync(path.join(__dirname, 'judge-order.txt'), present.join(',') + '\\n'); } catch (e) {}
+function pick(candidates) {
+  for (const candidate of candidates) {
+    if (candidate && typeof candidate === 'string' && candidate.charAt(0) !== '{' && fs.existsSync(candidate)) return candidate;
+  }
+  return null;
+}
+const verdictFile = pick([process.argv[2], process.env.SDW_JUDGE_VERDICT]);
+const criteriaFile = pick([process.argv[3], process.env.SDW_JUDGE_CRITERIA]);
+const promptFile = pick([process.argv[4], process.env.SDW_JUDGE_PROMPT]);
+let ids = [];
+for (const source of [criteriaFile, promptFile]) {
+  if (!source) continue;
+  const text = fs.readFileSync(source, 'utf8');
+  for (const match of text.matchAll(/^- (AC\\d+):/gm)) {
+    if (!ids.includes(match[1])) ids.push(match[1]);
+  }
+  if (ids.length > 0) break;
+}
+if (ids.length === 0) ids = ['AC1'];
+const verdict = {
+  score: 10,
+  verdicts: ids.map((id) => ({ id, verdict: 'verified', evidence: 'merged work' })),
+  qualitativeFindings: { quality: 'sound', simplicity: 'simple', performance: 'fine' },
+  notes: 'merged result satisfies every criterion'
+};
+if (verdictFile) fs.writeFileSync(verdictFile, JSON.stringify(verdict, null, 2) + '\\n', 'utf8');
+`;
+}
+
+function multiReviewScriptBody(markerFiles) {
+  return `'use strict';
+const fs = require('fs');
+const path = require('path');
+const MARKERS = ${JSON.stringify(markerFiles)};
+const present = MARKERS.filter((marker) => fs.existsSync(path.join(process.cwd(), marker)));
+try { fs.appendFileSync(path.join(__dirname, 'review-order.txt'), present.join(',') + '\\n'); } catch (e) {}
+process.exit(0);
+`;
+}
+
+function mRun(suffix, slug, extra = {}) {
+  return { runId: `run-00098-${suffix}`, slug, file: `work-${suffix}.txt`, ...extra };
+}
+
+function createMultiPromoteFixture(options = {}) {
+  const dir = createRepo();
+  const unique = `sdw-multi-promote-${process.pid}-${++promotableCounter}-${Date.now()}`;
+  const sandboxRoot = path.join(os.tmpdir(), unique);
+  const scriptsDir = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-multi-scripts-${process.pid}-${promotableCounter}-`));
+  try {
+    const runsSpec = options.runs || [];
+    const markerFiles = runsSpec.filter((run) => run.file).map((run) => run.file);
+    const gateScript = writeScript(scriptsDir, 'gate.cjs', multiGateScriptBody(markerFiles, options.gateFailOnRun || 0));
+    const judgeScript = writeScript(scriptsDir, 'judge.cjs', multiJudgeScriptBody(markerFiles));
+    const reviewScript = writeScript(scriptsDir, 'review.cjs', multiReviewScriptBody(markerFiles));
+    const config = {
+      specsDir: '{projectRoot}/.sdw/specs',
+      sandboxDir: `{temp}/${unique}`,
+      scoreMin: 8,
+      branching: { strategy: 'trunk', featurePrefix: 'feature/', workBranch: null },
+      verification: { buildCommand: null, testCommand: `node "${gateScript}"` },
+      scoring: {
+        judgeMode: 'command',
+        judgeCommand: `node "${judgeScript}" {verdictFile} {criteriaFile} {promptFile}`
+      },
+      codeReview: { mode: 'command', command: `node "${reviewScript}"`, maxIterations: 1 }
+    };
+    for (const slug of new Set(runsSpec.map((run) => run.slug))) {
+      fs.writeFileSync(path.join(dir, '.sdw', 'specs', `${slug}.md`), PROMOTE_SPEC_CONTENT);
+    }
+    fs.writeFileSync(path.join(dir, '.sdw', 'config.json'), JSON.stringify(config, null, 2));
+    execSync('git add -A && git commit -qm "multi-promote fixture config"', { cwd: dir });
+    const runs = runsSpec.map((runSpec) => {
+      const meta = sandbox.createSandbox({ sourceRoot: dir, runId: runSpec.runId, slug: runSpec.slug, sandboxDir: sandboxRoot });
+      if (typeof runSpec.sandboxSetup === 'function') {
+        runSpec.sandboxSetup(meta.absoluteRoot);
+      } else if (runSpec.commitSandbox !== false) {
+        fs.writeFileSync(path.join(meta.absoluteRoot, runSpec.file), `${runSpec.runId} work\n`);
+        execSync(`git add ${runSpec.file} && git commit -qm "sandbox work ${runSpec.runId}"`, { cwd: meta.absoluteRoot });
+      }
+      const state = eligiblePromoteState(runSpec.runId);
+      if (typeof runSpec.mutateState === 'function') runSpec.mutateState(state);
+      const stateDir = path.join(meta.absoluteRoot, '.sdw', 'state');
+      fs.mkdirSync(stateDir, { recursive: true });
+      fs.writeFileSync(path.join(stateDir, `${runSpec.runId}.state.json`), JSON.stringify(state, null, 2));
+      return {
+        ...runSpec,
+        featureBranch: `feature/${runSpec.slug}`,
+        meta,
+        sandboxTip: gitOut(meta.absoluteRoot, ['rev-parse', 'HEAD'])
+      };
+    });
+    return { dir, sandboxRoot, scriptsDir, runs };
+  } catch (err) {
+    removeRepo(dir);
+    removeRepo(sandboxRoot);
+    removeRepo(scriptsDir);
+    throw err;
+  }
+}
+
+function removeMultiPromoteFixture(fx) {
+  if (!fx) return;
+  removeRepo(fx.dir);
+  removeRepo(fx.sandboxRoot);
+  removeRepo(fx.scriptsDir);
+}
+
+function runMultiPromote(dir, promoteArgs) {
+  const proc = spawnSync(process.execPath, [SDW_RUN_CLI, 'sandbox', 'promote', ...promoteArgs, '--root', dir], {
+    cwd: dir,
+    encoding: 'utf8'
+  });
+  const stdout = proc.stdout || '';
+  const stderr = proc.stderr || '';
+  return { status: proc.status, stdout, stderr, output: `${stdout}\n${stderr}` };
+}
+
+function readOrderLines(scriptsDir, name) {
+  const file = path.join(scriptsDir, name);
+  if (!fs.existsSync(file)) return [];
+  return fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((line) => line.trim());
+}
+
+// Markers newly present at each invocation, in invocation order. Correct
+// whether later feature branches stack on earlier ones or are recreated
+// from the original branch between promotions.
+function introducedMarkers(scriptsDir, name) {
+  const seen = new Set();
+  const introduced = [];
+  for (const line of readOrderLines(scriptsDir, name)) {
+    for (const marker of line.split(',').map((part) => part.trim()).filter(Boolean)) {
+      if (!seen.has(marker)) {
+        seen.add(marker);
+        introduced.push(marker);
+      }
+    }
+  }
+  return introduced;
+}
+
+function assertMultiShipReady(fx, run) {
+  const meta = sandbox.readMetadata(fx.dir, run.runId, fx.sandboxRoot);
+  assert.ok(meta, `metadata exists for ${run.runId}`);
+  assert.equal(meta.status, 'promoted', `run ${run.runId} must be promoted: ${JSON.stringify(meta)}`);
+  assert.equal(meta.promoteStatus, 'ship-ready', `run ${run.runId} must be ship-ready`);
+  assert.ok(meta.promotedAt, `run ${run.runId} records promotedAt`);
+  assert.equal(meta.promotedFeatureBranch, run.featureBranch);
+  assert.equal(meta.promotedCommit || meta.postMergeTip, gitOut(fx.dir, ['rev-parse', run.featureBranch]), `run ${run.runId} recorded tip equals its feature branch tip`);
+  assert.ok(isAncestor(fx.dir, run.sandboxTip, run.featureBranch), `run ${run.runId} sandbox tip landed on ${run.featureBranch}`);
+  assert.match(JSON.stringify(meta), /10/, `run ${run.runId} records the post-merge score`);
+  assert.match(JSON.stringify(meta), /passed/, `run ${run.runId} records the post-merge gate results`);
+  return meta;
+}
+
+function assertMultiNotPromoted(fx, run) {
+  const meta = sandbox.readMetadata(fx.dir, run.runId, fx.sandboxRoot);
+  assert.ok(meta, `metadata exists for ${run.runId}`);
+  assert.ok(meta.status !== 'promoted' && meta.promoteStatus !== 'ship-ready', `run ${run.runId} must not be promoted: ${JSON.stringify(meta)}`);
+  assert.equal(branchExists(fx.dir, run.featureBranch), false, `feature branch for ${run.runId} must not exist`);
+}
+
+test('00098 AC1: repeated --run-id promotes each sandbox sequentially in the order given', () => {
+  const a = mRun('a', '00001-demo');
+  const b = mRun('b', '00002-second');
+  const fx = createMultiPromoteFixture({ runs: [a, b] });
+  try {
+    const [runA, runB] = fx.runs;
+    const result = runMultiPromote(fx.dir, ['--run-id', runB.runId, '--run-id', runA.runId]);
+    assert.equal(result.status, 0, result.output);
+    assert.deepEqual(introducedMarkers(fx.scriptsDir, 'gate-order.txt'), ['work-b.txt', 'work-a.txt'], 'post-merge gates ran in the order the run ids were given');
+    assert.ok(result.output.includes(runB.runId), 'output reports the first given run');
+    assert.ok(result.output.includes(runA.runId), 'output reports the second given run');
+    assertMultiShipReady(fx, runA);
+    assertMultiShipReady(fx, runB);
+    assert.match(gitOut(fx.dir, ['show', `${runA.featureBranch}:${runA.file}`]), /run-00098-a work/);
+    assert.match(gitOut(fx.dir, ['show', `${runB.featureBranch}:${runB.file}`]), /run-00098-b work/);
+  } finally {
+    removeMultiPromoteFixture(fx);
+  }
+});
+
+test('00098 AC1: one --run-ids list promotes each sandbox sequentially in the order given', () => {
+  const a = mRun('a', '00001-demo');
+  const b = mRun('b', '00002-second');
+  const c = mRun('c', '00003-third');
+  const fx = createMultiPromoteFixture({ runs: [a, b, c] });
+  try {
+    const [runA, runB, runC] = fx.runs;
+    const result = runMultiPromote(fx.dir, ['--run-ids', `${runC.runId},${runA.runId},${runB.runId}`]);
+    assert.equal(result.status, 0, result.output);
+    assert.deepEqual(introducedMarkers(fx.scriptsDir, 'gate-order.txt'), ['work-c.txt', 'work-a.txt', 'work-b.txt'], 'post-merge gates ran in the order the run ids were given');
+    assertMultiShipReady(fx, runA);
+    assertMultiShipReady(fx, runB);
+    assertMultiShipReady(fx, runC);
+  } finally {
+    removeMultiPromoteFixture(fx);
+  }
+});
+
+test('00098 AC2: a refused promotion stops the sequence, keeps earlier promotions, attempts no later promotion, and exits non-zero', () => {
+  const a = mRun('a', '00001-demo');
+  const b = mRun('b', '00002-second', { mutateState: (state) => { state.status = 'paused'; } });
+  const c = mRun('c', '00003-third');
+  const fx = createMultiPromoteFixture({ runs: [a, b, c] });
+  try {
+    const [runA, runB, runC] = fx.runs;
+    const result = runMultiPromote(fx.dir, ['--run-id', runA.runId, '--run-id', runB.runId, '--run-id', runC.runId]);
+    assert.notEqual(result.status, 0, result.output);
+    assert.ok(result.output.includes(runB.runId), 'output names the refused run');
+    assert.match(result.output, /paused|not completed|incomplete/i, 'output names the refusal reason');
+    assert.deepEqual(introducedMarkers(fx.scriptsDir, 'gate-order.txt'), ['work-a.txt'], 'only the first promotion reached post-merge evaluation');
+    assertMultiShipReady(fx, runA);
+    assertMultiNotPromoted(fx, runB);
+    assertMultiNotPromoted(fx, runC);
+    assert.equal(gitOut(runC.meta.absoluteRoot, ['rev-parse', 'HEAD']), runC.sandboxTip, 'later sandbox clone untouched');
+  } finally {
+    removeMultiPromoteFixture(fx);
+  }
+});
+
+test('00098 AC2: a failed post-merge evaluation stops the sequence, keeps the earlier promotion, attempts no later promotion, and exits non-zero', () => {
+  const a = mRun('a', '00001-demo');
+  const b = mRun('b', '00002-second');
+  const c = mRun('c', '00003-third');
+  const fx = createMultiPromoteFixture({ runs: [a, b, c], gateFailOnRun: 2 });
+  try {
+    const [runA, runB, runC] = fx.runs;
+    const result = runMultiPromote(fx.dir, ['--run-id', runA.runId, '--run-id', runB.runId, '--run-id', runC.runId]);
+    assert.notEqual(result.status, 0, result.output);
+    assert.match(result.output, /gate/i, 'output names the failed post-merge gate');
+    assert.deepEqual(introducedMarkers(fx.scriptsDir, 'gate-order.txt'), ['work-a.txt', 'work-b.txt'], 'gates ran for the first two promotions only');
+    assert.deepEqual(introducedMarkers(fx.scriptsDir, 'judge-order.txt'), ['work-a.txt'], 'judge did not run for the gate-failed promotion or any later run');
+    assertMultiShipReady(fx, runA);
+    const metaB = sandbox.readMetadata(fx.dir, runB.runId, fx.sandboxRoot);
+    assert.equal(metaB.promoteStatus, 'pending-eval', `failed post-merge evaluation stays pending-eval: ${JSON.stringify(metaB)}`);
+    assert.ok(metaB.status !== 'promoted', 'pending promotion is not marked promoted');
+    assert.ok(branchExists(fx.dir, runB.featureBranch), 'the failed run merge stays on its feature branch');
+    assert.ok(isAncestor(fx.dir, runB.sandboxTip, runB.featureBranch), 'the failed run merge was not reverted automatically');
+    assertMultiNotPromoted(fx, runC);
+    assert.equal(gitOut(runC.meta.absoluteRoot, ['rev-parse', 'HEAD']), runC.sandboxTip, 'later sandbox clone untouched');
+  } finally {
+    removeMultiPromoteFixture(fx);
+  }
+});
+
+test('00098 AC2: a conflicting promotion stops the sequence, keeps the earlier promotion, attempts no later promotion, and exits non-zero', () => {
+  const a = mRun('a', '00001-demo');
+  const b = mRun('b', '00002-second', {
+    sandboxSetup(cloneRoot) {
+      fs.writeFileSync(path.join(cloneRoot, 'shared.txt'), 'sandbox line\n');
+      execSync('git add shared.txt && git commit -qm "sandbox shared"', { cwd: cloneRoot });
+    }
+  });
+  const c = mRun('c', '00003-third');
+  const fx = createMultiPromoteFixture({ runs: [a, b, c] });
+  try {
+    const [runA, runB, runC] = fx.runs;
+    const originalBranch = gitOut(fx.dir, ['rev-parse', '--abbrev-ref', 'HEAD']);
+    execSync(`git switch -qc ${runB.featureBranch}`, { cwd: fx.dir });
+    fs.writeFileSync(path.join(fx.dir, 'shared.txt'), 'feature line\n');
+    execSync('git add shared.txt && git commit -qm "feature shared"', { cwd: fx.dir });
+    const featureTipBefore = gitOut(fx.dir, ['rev-parse', 'HEAD']);
+    execSync(`git switch -q ${originalBranch}`, { cwd: fx.dir });
+
+    const result = runMultiPromote(fx.dir, ['--run-id', runA.runId, '--run-id', runB.runId, '--run-id', runC.runId]);
+    assert.notEqual(result.status, 0, result.output);
+    assert.ok(result.output.includes('shared.txt'), `output names the conflicting file: ${result.output}`);
+    assert.deepEqual(introducedMarkers(fx.scriptsDir, 'gate-order.txt'), ['work-a.txt'], 'only the first promotion reached post-merge evaluation');
+    assertMultiShipReady(fx, runA);
+    assert.equal(gitOut(fx.dir, ['rev-parse', runB.featureBranch]), featureTipBefore, 'conflicting feature branch tip unchanged');
+    assert.equal(fs.existsSync(path.join(fx.dir, '.git', 'MERGE_HEAD')), false, 'no merge left in progress');
+    const metaB = sandbox.readMetadata(fx.dir, runB.runId, fx.sandboxRoot);
+    assert.ok(metaB.status !== 'promoted' && metaB.promoteStatus !== 'ship-ready', 'conflicting run is not promoted');
+    assertMultiNotPromoted(fx, runC);
+    assert.equal(gitOut(runC.meta.absoluteRoot, ['rev-parse', 'HEAD']), runC.sandboxTip, 'later sandbox clone untouched');
+  } finally {
+    removeMultiPromoteFixture(fx);
+  }
+});
+
+test('00098 AC3: single-sandbox eligibility checks and post-merge evaluation are reused for every run in a multi-promote', () => {
+  const a = mRun('a', '00001-demo');
+  const b = mRun('b', '00002-second');
+  const c = mRun('c', '00003-third', { mutateState: (state) => { state.score = 5; state.scoreThreshold = 8; } });
+  const fx = createMultiPromoteFixture({ runs: [a, b, c] });
+  try {
+    const [runA, runB, runC] = fx.runs;
+    const result = runMultiPromote(fx.dir, ['--run-id', runA.runId, '--run-id', runB.runId, '--run-id', runC.runId]);
+    assert.notEqual(result.status, 0, result.output);
+    assert.deepEqual(introducedMarkers(fx.scriptsDir, 'gate-order.txt'), ['work-a.txt', 'work-b.txt'], 'post-merge gates re-ran for every promoted run');
+    assert.deepEqual(introducedMarkers(fx.scriptsDir, 'judge-order.txt'), ['work-a.txt', 'work-b.txt'], 'post-merge judge re-ran for every promoted run');
+    assert.deepEqual(introducedMarkers(fx.scriptsDir, 'review-order.txt'), ['work-a.txt', 'work-b.txt'], 'post-merge review re-ran for every promoted run');
+    assertMultiShipReady(fx, runA);
+    assertMultiShipReady(fx, runB);
+    assert.ok(result.output.includes(runC.runId), 'output names the ineligible run');
+    assert.match(result.output, /score/i, 'output names the score eligibility refusal');
+    assert.match(result.output, /5/, 'output names the score');
+    assert.match(result.output, /8/, 'output names the threshold');
+    assertMultiNotPromoted(fx, runC);
+    assert.equal(gitOut(runC.meta.absoluteRoot, ['rev-parse', 'HEAD']), runC.sandboxTip, 'ineligible sandbox clone untouched');
+  } finally {
+    removeMultiPromoteFixture(fx);
+  }
+});
+
+// --- Spec 00098: sandbox multi-promote dry-run and outcome reporting (AC4-AC5) ---
+
+function countOccurrences(text, needle) {
+  return text.split(needle).length - 1;
+}
+
+function cloneJson(value) {
+  return JSON.parse(JSON.stringify(value));
+}
+
+function multiMetadataSnapshot(fx) {
+  const snapshot = {};
+  for (const run of fx.runs) {
+    snapshot[run.runId] = cloneJson(sandbox.readMetadata(fx.dir, run.runId, fx.sandboxRoot));
+  }
+  return snapshot;
+}
+
+function assertOutcomeLine(result, run, statusPattern, label) {
+  const line = (result.output || '').split(/\r?\n/).find((candidate) => (
+    candidate.includes(run.runId)
+    && candidate.includes(run.featureBranch)
+    && statusPattern.test(candidate)
+  ));
+  assert.ok(line, `${label}: expected one outcome line naming run "${run.runId}", feature branch "${run.featureBranch}", and status ${statusPattern}; output:\n${result.output}`);
+  return line;
+}
+
+function assertMultiDryRunMutatedNothing(fx, before, cloneHeadsBefore, clonePorcelainBefore) {
+  assert.deepEqual(promoteSnapshot(fx.dir), before, 'dry run mutated the real workspace');
+  for (const run of fx.runs) {
+    assert.equal(branchExists(fx.dir, run.featureBranch), false, `dry run created feature branch ${run.featureBranch}`);
+    assert.equal(branchExists(fx.dir, `sdw-sandbox/${run.runId}`), false, `dry run fetched sandbox branch for ${run.runId}`);
+    assert.equal(gitOut(run.meta.absoluteRoot, ['rev-parse', 'HEAD']), cloneHeadsBefore[run.runId], `dry run mutated clone HEAD for ${run.runId}`);
+    assert.equal(gitOut(run.meta.absoluteRoot, ['status', '--porcelain']), clonePorcelainBefore[run.runId], `dry run mutated clone for ${run.runId}`);
+  }
+}
+
+test('00098 AC4: repeated --run-id --dry-run prints a promotion plan for every run and merges nothing', () => {
+  const a = mRun('a', '00001-demo');
+  const b = mRun('b', '00002-second');
+  const fx = createMultiPromoteFixture({ runs: [a, b] });
+  try {
+    const [runA, runB] = fx.runs;
+    const before = promoteSnapshot(fx.dir);
+    const metadataBefore = multiMetadataSnapshot(fx);
+    const cloneHeadsBefore = Object.fromEntries(fx.runs.map((run) => [run.runId, gitOut(run.meta.absoluteRoot, ['rev-parse', 'HEAD'])]));
+    const clonePorcelainBefore = Object.fromEntries(fx.runs.map((run) => [run.runId, gitOut(run.meta.absoluteRoot, ['status', '--porcelain'])]));
+
+    const result = runMultiPromote(fx.dir, ['--run-id', runA.runId, '--run-id', runB.runId, '--dry-run']);
+    assert.equal(result.status, 0, result.output);
+    assert.equal(countOccurrences(result.output, 'Dry-run promotion plan for run'), 2, `expected one dry-run plan per run:\n${result.output}`);
+    for (const run of fx.runs) {
+      assert.ok(result.output.includes(`Dry-run promotion plan for run "${run.runId}"`), `plan header for ${run.runId}:\n${result.output}`);
+      assert.ok(result.output.includes(sandbox.normalizePath(run.meta.absoluteRoot)), `plan for ${run.runId} names its clone root`);
+      assert.ok(result.output.includes(run.featureBranch), `plan for ${run.runId} names its feature branch`);
+      assert.ok(result.output.includes(run.file), `plan for ${run.runId} lists its changed file`);
+      assert.ok(result.output.includes(`sandbox work ${run.runId}`), `plan for ${run.runId} lists its sandbox commit`);
+      assert.match(result.output, /merge mode/i, `plan for ${run.runId} names the merge mode`);
+    }
+    assertMultiDryRunMutatedNothing(fx, before, cloneHeadsBefore, clonePorcelainBefore);
+    assert.deepEqual(multiMetadataSnapshot(fx), metadataBefore, 'dry run mutated sandbox metadata');
+    assert.deepEqual(readOrderLines(fx.scriptsDir, 'gate-order.txt'), [], 'dry run ran a post-merge gate');
+    assert.deepEqual(readOrderLines(fx.scriptsDir, 'judge-order.txt'), [], 'dry run ran the post-merge judge');
+    assert.deepEqual(readOrderLines(fx.scriptsDir, 'review-order.txt'), [], 'dry run ran the post-merge review');
+  } finally {
+    removeMultiPromoteFixture(fx);
+  }
+});
+
+test('00098 AC4: one --run-ids --dry-run prints a promotion plan for every given run in order and merges nothing', () => {
+  const a = mRun('a', '00001-demo');
+  const b = mRun('b', '00002-second');
+  const c = mRun('c', '00003-third');
+  const fx = createMultiPromoteFixture({ runs: [a, b, c] });
+  try {
+    const [runA, runB, runC] = fx.runs;
+    const before = promoteSnapshot(fx.dir);
+    const cloneHeadsBefore = Object.fromEntries(fx.runs.map((run) => [run.runId, gitOut(run.meta.absoluteRoot, ['rev-parse', 'HEAD'])]));
+    const clonePorcelainBefore = Object.fromEntries(fx.runs.map((run) => [run.runId, gitOut(run.meta.absoluteRoot, ['status', '--porcelain'])]));
+    const givenOrder = [runC, runA, runB];
+
+    const result = runMultiPromote(fx.dir, ['--run-ids', givenOrder.map((run) => run.runId).join(','), '--dry-run']);
+    assert.equal(result.status, 0, result.output);
+    assert.equal(countOccurrences(result.output, 'Dry-run promotion plan for run'), 3, `expected one dry-run plan per given run:\n${result.output}`);
+    const planIndexes = givenOrder.map((run) => result.output.indexOf(`Dry-run promotion plan for run "${run.runId}"`));
+    for (const run of givenOrder) {
+      assert.ok(result.output.includes(`Dry-run promotion plan for run "${run.runId}"`), `plan header for ${run.runId}:\n${result.output}`);
+      assert.ok(result.output.includes(run.featureBranch), `plan for ${run.runId} names its feature branch`);
+      assert.ok(result.output.includes(run.file), `plan for ${run.runId} lists its changed file`);
+    }
+    assert.ok(planIndexes.every((index) => index >= 0), 'every given run has a plan');
+    assert.ok(planIndexes[0] < planIndexes[1] && planIndexes[1] < planIndexes[2], `plans are printed in the order given: ${planIndexes.join(', ')}`);
+    assertMultiDryRunMutatedNothing(fx, before, cloneHeadsBefore, clonePorcelainBefore);
+  } finally {
+    removeMultiPromoteFixture(fx);
+  }
+});
+
+test('00098 AC5: a finished multi-promote reports each run outcome with its feature branch and ship-ready status', () => {
+  const a = mRun('a', '00001-demo');
+  const b = mRun('b', '00002-second');
+  const fx = createMultiPromoteFixture({ runs: [a, b] });
+  try {
+    const [runA, runB] = fx.runs;
+    const result = runMultiPromote(fx.dir, ['--run-id', runB.runId, '--run-id', runA.runId]);
+    assert.equal(result.status, 0, result.output);
+    assertOutcomeLine(result, runB, /ship-ready/, 'first promoted run');
+    assertOutcomeLine(result, runA, /ship-ready/, 'second promoted run');
+    assertMultiShipReady(fx, runA);
+    assertMultiShipReady(fx, runB);
+  } finally {
+    removeMultiPromoteFixture(fx);
+  }
+});
+
+test('00098 AC5: a finished multi-promote --dry-run reports each run outcome with its feature branch and dry-run status', () => {
+  const a = mRun('a', '00001-demo');
+  const b = mRun('b', '00002-second');
+  const fx = createMultiPromoteFixture({ runs: [a, b] });
+  try {
+    const [runA, runB] = fx.runs;
+    const result = runMultiPromote(fx.dir, ['--run-id', runA.runId, '--run-id', runB.runId, '--dry-run']);
+    assert.equal(result.status, 0, result.output);
+    assertOutcomeLine(result, runA, /dry-run/i, 'first dry-run');
+    assertOutcomeLine(result, runB, /dry-run/i, 'second dry-run');
+    assert.equal(branchExists(fx.dir, runA.featureBranch), false, 'dry-run outcome created a feature branch');
+    assert.equal(branchExists(fx.dir, runB.featureBranch), false, 'dry-run outcome created a feature branch');
+  } finally {
+    removeMultiPromoteFixture(fx);
+  }
+});
+
+test('00098 AC5: a multi-promote stopped by a refusal reports the promoted, refused, and not-attempted run outcomes with feature branches', () => {
+  const a = mRun('a', '00001-demo');
+  const b = mRun('b', '00002-second', { mutateState: (state) => { state.status = 'paused'; } });
+  const c = mRun('c', '00003-third');
+  const fx = createMultiPromoteFixture({ runs: [a, b, c] });
+  try {
+    const [runA, runB, runC] = fx.runs;
+    const result = runMultiPromote(fx.dir, ['--run-id', runA.runId, '--run-id', runB.runId, '--run-id', runC.runId]);
+    assert.notEqual(result.status, 0, result.output);
+    assertOutcomeLine(result, runA, /ship-ready/, 'promoted run before the stop');
+    assertOutcomeLine(result, runB, /refused|failed|not promoted|pending-eval/i, 'refused run that stopped the sequence');
+    assertOutcomeLine(result, runC, /not[- ]attempted|skipped|not promoted|stopped/i, 'later run left unattempted by the stop');
+    assertMultiShipReady(fx, runA);
+    assertMultiNotPromoted(fx, runB);
+    assertMultiNotPromoted(fx, runC);
+  } finally {
+    removeMultiPromoteFixture(fx);
+  }
+});
+
+test('00098 AC5: a multi-promote stopped by a failed post-merge evaluation reports pending-eval and not-attempted outcomes with feature branches', () => {
+  const a = mRun('a', '00001-demo');
+  const b = mRun('b', '00002-second');
+  const c = mRun('c', '00003-third');
+  const fx = createMultiPromoteFixture({ runs: [a, b, c], gateFailOnRun: 2 });
+  try {
+    const [runA, runB, runC] = fx.runs;
+    const result = runMultiPromote(fx.dir, ['--run-id', runA.runId, '--run-id', runB.runId, '--run-id', runC.runId]);
+    assert.notEqual(result.status, 0, result.output);
+    assertOutcomeLine(result, runA, /ship-ready/, 'promoted run before the stop');
+    assertOutcomeLine(result, runB, /pending-eval|pending evaluation/i, 'run stopped in pending evaluation');
+    assertOutcomeLine(result, runC, /not[- ]attempted|skipped|not promoted|stopped/i, 'later run left unattempted by the stop');
+    assertMultiShipReady(fx, runA);
+    const metaB = sandbox.readMetadata(fx.dir, runB.runId, fx.sandboxRoot);
+    assert.equal(metaB.promoteStatus, 'pending-eval', `failed evaluation stays pending-eval: ${JSON.stringify(metaB)}`);
+    assertMultiNotPromoted(fx, runC);
+  } finally {
+    removeMultiPromoteFixture(fx);
+  }
+});
+
+// --- Spec 00098: AC6 coordinator docs + AC7 coverage gaps (mixed/duplicate ids) ---
+
+test('00098 AC7: mixed repeated --run-id plus --run-ids promotes in the order given on the command line', () => {
+  const a = mRun('a', '00001-demo');
+  const b = mRun('b', '00002-second');
+  const c = mRun('c', '00003-third');
+  const fx = createMultiPromoteFixture({ runs: [a, b, c] });
+  try {
+    const [runA, runB, runC] = fx.runs;
+    const result = runMultiPromote(fx.dir, ['--run-id', runB.runId, '--run-ids', `${runA.runId},${runC.runId}`]);
+    assert.equal(result.status, 0, result.output);
+    assert.deepEqual(introducedMarkers(fx.scriptsDir, 'gate-order.txt'), ['work-b.txt', 'work-a.txt', 'work-c.txt'], 'mixed flags promote in argv order, not grouped by flag kind');
+    assertMultiShipReady(fx, runA);
+    assertMultiShipReady(fx, runB);
+    assertMultiShipReady(fx, runC);
+  } finally {
+    removeMultiPromoteFixture(fx);
+  }
+});
+
+test('00098 AC7: mixed repeated --run-id plus --run-ids --dry-run prints plans in argv order and merges nothing', () => {
+  const a = mRun('a', '00001-demo');
+  const b = mRun('b', '00002-second');
+  const c = mRun('c', '00003-third');
+  const fx = createMultiPromoteFixture({ runs: [a, b, c] });
+  try {
+    const [runA, runB, runC] = fx.runs;
+    const before = promoteSnapshot(fx.dir);
+    const cloneHeadsBefore = Object.fromEntries(fx.runs.map((run) => [run.runId, gitOut(run.meta.absoluteRoot, ['rev-parse', 'HEAD'])]));
+    const clonePorcelainBefore = Object.fromEntries(fx.runs.map((run) => [run.runId, gitOut(run.meta.absoluteRoot, ['status', '--porcelain'])]));
+    const givenOrder = [runB, runA, runC];
+
+    const result = runMultiPromote(fx.dir, ['--run-id', runB.runId, '--run-ids', `${runA.runId},${runC.runId}`, '--dry-run']);
+    assert.equal(result.status, 0, result.output);
+    assert.equal(countOccurrences(result.output, 'Dry-run promotion plan for run'), 3, `expected one dry-run plan per given run:\n${result.output}`);
+    const planIndexes = givenOrder.map((run) => result.output.indexOf(`Dry-run promotion plan for run "${run.runId}"`));
+    assert.ok(planIndexes.every((index) => index >= 0), 'every given run has a plan');
+    assert.ok(planIndexes[0] < planIndexes[1] && planIndexes[1] < planIndexes[2], `mixed-flag plans are printed in argv order: ${planIndexes.join(', ')}`);
+    assertMultiDryRunMutatedNothing(fx, before, cloneHeadsBefore, clonePorcelainBefore);
+    assert.deepEqual(readOrderLines(fx.scriptsDir, 'gate-order.txt'), [], 'dry run ran a post-merge gate');
+  } finally {
+    removeMultiPromoteFixture(fx);
+  }
+});
+
+// Characterization of current code (sandbox.cjs ship-ready early return,
+// orchestrator_protocol.md: re-promoting ship-ready reports the existing
+// promotion): a duplicated run id is promoted once, the repeat reports
+// already ship-ready without a second merge or evaluation, and the
+// sequence continues with the next given run.
+test('00098 AC7: a duplicated run id promotes once, reports already ship-ready on the repeat, and continues the sequence', () => {
+  const a = mRun('a', '00001-demo');
+  const b = mRun('b', '00002-second');
+  const fx = createMultiPromoteFixture({ runs: [a, b] });
+  try {
+    const [runA, runB] = fx.runs;
+    const result = runMultiPromote(fx.dir, ['--run-id', runA.runId, '--run-id', runA.runId, '--run-id', runB.runId]);
+    assert.equal(result.status, 0, result.output);
+    assert.match(result.output, /already ship-ready/i, 'the repeated run is reported as already ship-ready, not re-merged');
+    assert.deepEqual(introducedMarkers(fx.scriptsDir, 'gate-order.txt'), ['work-a.txt', 'work-b.txt'], 'post-merge gates ran once per distinct run');
+    assertOutcomeLine(result, runA, /ship-ready/, 'duplicated run outcome');
+    assertOutcomeLine(result, runB, /ship-ready/, 'run after the duplicate');
+    assertMultiShipReady(fx, runA);
+    assertMultiShipReady(fx, runB);
+  } finally {
+    removeMultiPromoteFixture(fx);
+  }
+});
+
+test('00098 AC7: a duplicated run id under --dry-run prints a plan per given occurrence and merges nothing', () => {
+  const a = mRun('a', '00001-demo');
+  const fx = createMultiPromoteFixture({ runs: [a] });
+  try {
+    const [runA] = fx.runs;
+    const before = promoteSnapshot(fx.dir);
+    const cloneHeadsBefore = Object.fromEntries(fx.runs.map((run) => [run.runId, gitOut(run.meta.absoluteRoot, ['rev-parse', 'HEAD'])]));
+    const clonePorcelainBefore = Object.fromEntries(fx.runs.map((run) => [run.runId, gitOut(run.meta.absoluteRoot, ['status', '--porcelain'])]));
+
+    const result = runMultiPromote(fx.dir, ['--run-ids', `${runA.runId},${runA.runId}`, '--dry-run']);
+    assert.equal(result.status, 0, result.output);
+    assert.equal(countOccurrences(result.output, `Dry-run promotion plan for run "${runA.runId}"`), 2, `expected one dry-run plan per given occurrence:\n${result.output}`);
+    assertMultiDryRunMutatedNothing(fx, before, cloneHeadsBefore, clonePorcelainBefore);
+  } finally {
+    removeMultiPromoteFixture(fx);
+  }
+});
+
+test('00098 AC6: sdw-run skill documentation describes the coordinator workflow (parallel sandbox sessions, sandbox list, multi-promote in order with stop-on-failure, then ship)', () => {
+  const docPaths = [
+    path.join(__dirname, '..', 'skills', 'sdw-run', 'SKILL.md'),
+    path.join(__dirname, '..', 'skills', 'sdw-run', 'references', 'orchestrator_protocol.md')
+  ];
+  const corpus = docPaths.map((p) => fs.readFileSync(p, 'utf8')).join('\n\n');
+  const paragraphs = corpus.split(/\n\s*\n/);
+  const paraHas = (...patterns) => paragraphs.some((para) => patterns.every((pattern) => pattern.test(para)));
+
+  assert.ok(paraHas(/parallel|concurrent|separate (agent )?session/i, /sandbox/i), 'docs describe parallel/separate sandbox sessions');
+  assert.ok(paraHas(/sandbox list/i, /sandbox report/i), 'docs name sandbox list (and report) as the coordinator completion discovery step');
+  assert.match(corpus, /multi-promote|--run-ids/i, 'docs name the multi-promote operation for several finished sandboxes');
+  assert.ok(paraHas(/multi-promote|--run-ids/i, /sequential/i, /order/i), 'docs state multi-promote runs sequentially in the order given');
+  assert.ok(paraHas(/multi-promote|--run-ids/i, /stop|halt/i, /fail|refus|conflict|pending-eval/i), 'docs state multi-promote stops at the first refusal, conflict, or failed evaluation');
+  assert.ok(paraHas(/earlier|previous|already promoted/i, /kept|remain|in place|not attempted|no later/i), 'docs state earlier promotions stay in place and no later promotion is attempted after a stop');
+  assert.ok(paraHas(/multi-promote|--run-ids/i, /ship/i), 'docs place ship (ship-ready via sdw-ship-pr) after the multi-promote step');
+});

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
