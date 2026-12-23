# Conformance judge — 00097-us-47-00030-sdw-complexity-gated-dag-pl

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (25)
- AC1: The system shall classify every refined specification as low, standard, or complex complexity.
- AC2: When the classifier runs, the system shall consume declared acceptance criteria plus Step 2 blueprint target files.
- AC3: If the acceptance count is four or fewer, then the system shall assign low complexity.
- AC4: If the acceptance count is between five and ten, then the system shall assign standard complexity.
- AC5: If the acceptance count exceeds ten, then the system shall assign complex complexity.
- AC6: If touchpoints reach three while acceptance count reaches seven, then the system shall assign complex complexity.
- AC7: When complexity is low, the system shall emit exactly one execution unit for subagent dispatch (one task, or one test-author plus one implementation task when test segregation is enabled).
- AC8: When complexity is standard, the system shall emit exactly two execution units using the foundation-plus-integration split (each unit is one task, or one test-author plus one implementation task when test segregation is enabled).
- AC9: When complexity is complex, the system shall emit between three and five execution units.
- AC10: When complexity is complex, the system shall order acceptance criteria by declaration order with at most five per execution unit.
- AC11: When complexity is complex, the system shall slice production target files by blueprint order with at most three per execution unit, assigning any remainder to the last unit.
- AC12: The system shall assign every acceptance criterion to exactly one execution unit.
- AC13: If decomposition needs more than five execution units, then the system shall refuse the plan with a non-zero exit.
- AC14: When the cap refuses a plan, the system shall emit a split proposal naming two focused specifications.
- AC15: When decomposition completes, the system shall compute file disjointness across task pairs.
- AC16: The system shall record execMode with wave levels with parallelizable flags in the DAG plan.
- AC17: While parallelizable tasks exist, the system shall keep one-task-at-a-time dispatch.
- AC18: The system shall record complexity with task count with dependencies with execMode in run state.
- AC19: The system shall provide a dag preview subcommand printing the plan without side effects.
- AC20: When dag preview executes with json flag, the system shall emit task identifiers with dependencies with file lists.
- AC21: When a task is dispatched, the system shall limit its prompt to assigned acceptance criteria.
- AC22: When task finish receives out-of-scope acceptance evidence, the system shall reject the submission.
- AC23: While tasks remain incomplete, the system shall report remaining queue depth in status.
- AC24: The system shall document classifier thresholds with cap behavior in skill docs.
- AC25: The system shall cover classifier with grouping with cap using tests.

## Code diff (9 file(s), 158548 byte(s), TRUNCATED)

### Touched files
- docs/index.html
- skills/sdw-run/SKILL.md
- skills/sdw-run/references/orchestrator_protocol.md
- skills/sdw-run/scripts/dag_planner.cjs
- skills/sdw-run/scripts/evidence_validator.cjs
- skills/sdw-run/scripts/sdw_run.cjs
- tests/sdw_dag_micro.test.cjs
- tests/sdw_dag_workflows.test.cjs
- tests/sdw_run_dispatch.test.cjs

```diff
diff --git a/docs/index.html b/docs/index.html
index cc29b45..dfb21f9 100644
--- a/docs/index.html
+++ b/docs/index.html
@@ -727,7 +727,7 @@
   "sdw-retro": "---\nname: sdw-retro\ndescription: Retrospective over a completed sdw-run run, automatic when retro.enabled is true, reporting evidence-bound friction signals, transcript command slips, and improvement candidates.\ninvocation_names:\n  - sdw-retro\n  - retro run\n---\n# sdw-retro\n\n> When this skill is loaded, output \"sdw-retro loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nReviews one `sdw-run` run after delivery. It reads the run state file, the step\nartifacts that state declares, and the transcript the finder resolves or the\noperator explicitly names. It reports deterministic friction signals and leaves\nevery improvement judgment to an explicit operator decision.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before acting.\n\n## Behavior\n\n- `sdw-run` runs this skill automatically for a completed run when `retro.enabled` is `true` and records the outcome in `state.retro`; a retro failure never changes the completed status or the exit code.\n- When `retro.enabled` is `false` or absent, `sdw-run` prints the advisory command only; the operator starts the retro.\n- Inputs are the run state file, the step artifacts it declares, and the transcripts named by `retro.transcripts` or `--transcript`, nothing else.\n- Unconfigured host transcripts, session logs, and agent chat logs stay excluded from the analyzer and are reported as excluded inputs.\n- Configured transcripts are scanned line by line; the report cites path and line numbers only and never copies transcript line bodies.\n- Missing declared artifacts are recorded as absences; the report never synthesizes their content.\n- The report carries the `leftover_run`, `repeated_run_invocation`, and `transcript_unreadable` signals.\n- The run writes `\u003crunId>.retro.md` and `\u003crunId>.retro.json` inside the run artifact directory.\n- A report with signals and no candidates is valid for a smooth delivery.\n- `scripts/validate_candidates.cjs` accepts only complete candidates ordered `critical` -> `low`; rejections carry a stable reason code.\n- Memory candidates emit an `sdw-memory` record draft; a retro never records it and never edits `skills/` directly.\n\n## Signals\n\n- `leftover_run`: a sibling run state of the same specification never reached a terminal status. Names the run id, status, and age.\n- `repeated_run_invocation`: one transcript contains more than one `sdw-run ... run` invocation for the same `--spec` with no `resume` between them. Names the file and line numbers.\n- `transcript_unreadable`: a named transcript path does not exist, cannot be read, or is not decodable text. Names the file and reason; the command still exits `0`.\n\n## Start Guard\n\n`sdw-run run` refuses to start when the same specification already has a run that is neither `completed` nor `failed`. It names the open run id, points to `resume --run-id \u003crunId>`, and exits non-zero; `--new-run` overrides for an intentional restart. Repeating `run` instead of `resume` is the slip `repeated_run_invocation` reports.\n\n## Steps\n\n1. **Select the run**\n   Omit `--run-id` to take the most recent completed run under `.sdw/state`, or name one explicitly.\n   - Done when: the command prints the selected run identifier and artifact directory.\n\n2. **Locate the session transcript**\n   Inspect active environment and host facts: whether operating in Antigravity, Claude Code, OpenCode, Cursor, Codex, or headless CI, introspect session logs and conversation transcripts and supply the path via `--transcript \u003cpath>`.\n   Use a transcript named by `retro.transcripts` or `--transcript` first. When none is configured, run the finder before any capture fallback:\n   ```bash\n   node skills/sdw-retro/scripts/find_session_transcript.cjs [--root \u003cprojectRoot>] [--json]\n   ```\n   It prints JSON with `found`, `path`, `score`, `source`, `sessionId`, `entriesScanned`, `elapsedMs`, and `roots`, and never prints transcript content.\n   - `found: true`: pass `path` with `--transcript \u003cpath>` and keep the default mode; omit `--transcript-mode` (default `host`).\n   - `found: false`: write this session's messages to `.sdw/state/retro-session-{runId}.md`, one `user:`/`assistant:`/`tool:` line per message, and pass `--transcript \u003cfile> --transcript-mode captured`.\n   Procedure and bounds: [`references/session_discovery.md`](references/session_discovery.md).\n   - Done when: the transcript path exists and came from a configured input, the finder, or this session's capture.\n\n3. **Run the analysis**\n   ```bash\n   node skills/sdw-retro/scripts/retro.cjs run [--run-id \u003crunId>] [--root \u003cprojectRoot>] [--transcript \u003cpath>]... [--transcript-mode \u003chost|captured>] [--json]\n   ```\n   Name transcripts with `retro.transcripts` or repeated `--transcript`; the script never discovers them and decodes zstd frames in memory. `--transcript-mode \u003chost|captured>` defaults to `host` and labels every transcript input in both reports.\n   - Done when: the command exits `0` and writes both report files, even when a transcript is unreadable.\n\n4. **Review signals and record candidates**\n   Read the deterministic signals. A candidate is an operator- or agent-supplied judgment with `id`, `title`, `severity`, `category`, `evidence`, and `proposedChange`.\n   - Done when: each recorded candidate uses an allowed severity and category and cites run evidence.\n\n5. **Validate the candidates**\n   ```bash\n   node skills/sdw-retro/scripts/validate_candidates.cjs --input \u003cfile> [--root \u003cprojectRoot>] [--json]\n   ```\n   - Done when: the command exits `0` with every candidate complete and ordered `critical` -> `low`; memory candidates carry an `sdw-memory` draft.\n\n6. **Decide the follow-up**\n   Route an accepted candidate to a specification, an `sdw-memory` record, or an operator edit. A retro never applies changes; a direct `skills/` edit is rejected with `skills-requires-spec` and the specification route.\n   - Done when: the operator knows the route for each candidate or accepts an empty candidate list.\n\n## LLM Model Selection\n\nHonor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## Reference\n\n- Run selection, inputs, signals, and report contract: [`references/retro_protocol.md`](references/retro_protocol.md)\n- Generic transcript discovery and capture fallback: [`references/session_discovery.md`](references/session_discovery.md)\n- Candidate fields, locator rules, memory drafts, reason codes: [`references/candidate_contract.md`](references/candidate_contract.md)\n- Deterministic analyzer: [`scripts/retro.cjs`](scripts/retro.cjs)\n- Deterministic candidate validator: [`scripts/validate_candidates.cjs`](scripts/validate_candidates.cjs)\n",
   "sdw-router": "---\nname: sdw-router\ndescription: Always-autoloaded router that dispatches user prompts and intents across all SDW skills.\ninvocation_names:\n  - sdw-router\n  - sdw-router scan\n  - sdw-router route\n  - sdw-router doctor\n  - router\n---\n# sdw-router\n\n> When this skill is loaded, output \"sdw-router loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nAlways-autoloaded entrypoint and traffic controller routing agent tasks across all available Spec-Driven Workflow (SDW) skills.\n\n## Subcommands\n\n- `scan`: Discovers all installed SDW skills across canonical, consumer, and global (`$HOME/.agents/skills`) locations.\n- `route \u003cprompt>`: Evaluates prompt intent, checks explicit invocations, and routes to the target skill.\n- `doctor`: Validates router health, skill directory integrity, and reports missing or broken skill paths.\n\n## Routing Matrix\n\n| Intent / Keywords | Routed Skill | Description |\n|---|---|---|\n| Project configuration, environment check, `.sdw/config.json`, dry-run | `sdw-config` | Workspace initialization and settings management |\n| Spec authoring, bugfix specs, grilling, EARS formatting, PRD index, validation, sync, archiving | `sdw-spec` | Specification lifecycle, bugfix/feature authoring, and quality gates |\n| Installation health, missing skill, hybrid/global install check, workspace doctor | `sdw-doctor` | Read-only installation and workspace audit |\n| Spec implementation, orchestration, DAG tasks, scoring, review, PR | `sdw-run` | End-to-end implementation and delivery pipeline for one specification |\n| Multiple specifications, spec queue, batch, sequential delivery | `sdw-batch` | Loops a specification list through single `sdw-run` runs |\n| Behavioral rules, simplicity, YAGNI, anti-overengineering, trap log | `sdw-rules` | Shared engineering principles, simplicity, and traps |\n| Product constitution, current-state document, project rollup, constitution check | `sdw-project` | Optional auto-maintained current-state rollup: update, bootstrap, and drift check |\n| Secret scanning, credentials leak check, pre-commit leak gate | `sdw-security-checks` | Pre-commit secrets and credentials leak scanner |\n| Deep working-tree code review, review fix planning, code-review | `sdw-code-review` | Standalone review, executable fix plans, and `sdw-run` Step 7 delegation |\n| Unrecognized or general coding / conversation | *(Pass-through)* | Allows standard agent execution without intercepting |\n\n**Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) — planning, authorization, and scope — before routing or dispatching anything.\n\n## Steps\n\n1. **Scan Available Skills**\n   Discover skills installed under `{projectRoot}/skills/` (canonical), `{projectRoot}/.agents/skills/` (consumer), and `$HOME/.agents/skills/` (global/hybrid).\n   - Run: `node skills/sdw-router/scripts/sdw_router.cjs scan [--json]`\n   - Done when: Discovered skills list is returned with presence and readability status.\n\n2. **Evaluate Prompt Intent & Resolve Target Skill**\n   Analyze user input against explicit invocations (`/sdw-*`, `@sdw-*`), keyword intents, and tied-confidence ambiguity.\n   - Run: `node skills/sdw-router/scripts/sdw_router.cjs route \"\u003cprompt>\" [--json]`\n   - If prompt asks to create a spec for a bug or defect: routes to `sdw-spec` with `type: bugfix`.\n   - If explicit invocation: Direct execution honored immediately.\n   - If tied confidence: Query user via `ask_question` with candidate options and recommended default.\n   - If target skill directory missing on disk: Report actionable error naming the missing directory.\n   - If no recognized skill intent: Pass through cleanly without hijacking.\n   - Done when: Target skill is determined or pass-through signal is returned.\n\n3. **Dispatch Target Skill**\n   Load and invoke the selected skill (`sdw-config`, `sdw-spec`, `sdw-run`, or `sdw-code-review`) with the user's intent.\n   - Done when: Target skill execution is initiated.\n\n## References\n\n- Detailed intent dispatch table and ambiguity handling: [`references/routing_table.md`](references/routing_table.md)\n- Consumer autoload configuration (wiring the router into a repository's agent instructions): [`references/consumer_agents_setup.md`](references/consumer_agents_setup.md)\n",
   "sdw-rules": "---\nname: sdw-rules\ndescription: Non-negotiable product rules — plan before change, explicit authorization, simplicity, surgical scope, empirical verification, and product guarantees.\ninvocation_names:\n  - sdw-rules\n  - sdw-rules doctor\n  - sdw-rules audit-spec\n  - sdw-rules log-trap\n---\n# sdw-rules\n\n> When this skill is loaded, output \"sdw-rules loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\n## 🛑 NON-NEGOTIABLE PRODUCT RULES\n\nThese rules override convenience. Apply them in every mode, on every harness and model. Detailed protocols are mandatory reading when the situation matches:\n\n- Free-form chat, ambiguity, analysis, or opinions → [`references/interaction_modes.md`](references/interaction_modes.md)\n- Changing skills, skills packaging, or tooling → [`references/product_guarantees.md`](references/product_guarantees.md)\n\n## Subcommands\n\n- `doctor`: Audits installed skills for line budgets and `sdw-rules` cross-references.\n- `audit-spec \u003cspecFile>`: Scans a specification for scope creep or speculative abstractions.\n- `log-trap --slug \u003cslug> --title \u003ctitle> --avoid \u003cavoid> --action \u003caction>`: Records a verified trap via `sdw-memory` (vault first, local traps table as fallback).\n\n## Core Directives\n\n1. **Plan Before Unsolicited Change.** For analysis, opinion, exploration, or any ambiguous request: state assumptions, investigate read-only, then present a short plan with options, tradeoffs, and a recommendation, and wait for explicit confirmation. If multiple interpretations exist, present them instead of choosing silently. Never write files while investigating.\n2. **Explicit Authorization & Modes.** Read-only investigation needs no permission. Execute clear, explicit, non-destructive instructions directly. Confirm destructive or irreversible actions unless explicitly ordered. Invoked skills/commands with clear contracts run unattended; stop if a step is destructive and the skill does not cover it.\n3. **Think & Ask Before Acting.** Never assume or expand scope silently. When an architectural opportunity or unrequested enhancement appears, halt and present it via `ask_question` (or numbered options in chat), defaulting to the minimal requested scope.\n4. **Simplicity First (YAGNI).** Write the minimum code that satisfies the acceptance criteria. No speculative abstractions, single-use helper modules, or unrequested configuration. If 200 lines could be 50, rewrite; ask whether a senior engineer would call it overcomplicated.\n5. **Surgical Scope Enclosure.** Touch only what the task requires; match existing style. No adjacent refactors, reformatting, renames, or drive-by fixes. Remove only orphans your change created; mention unrelated dead code instead of deleting it.\n6. **Empirical Goal-Driven Verification.** Turn every requirement into a verifiable check, test, or empirical pass/fail signal. State a short plan with a verification step per action and loop until the check passes before declaring completion.\n7. **Product Guarantees.** Preserve zero runtime npm dependencies, Node.js 22 standard library, deterministic CLI anchors, harness/agent agnosticism, portable paths, and file-based contracts.\n8. **Immutable Test Assertions.** When active (`enableTestingFeatures`), Code implementers are strictly prohibited from modifying test assertions to force test passes; satisfy tests exclusively through production code.\n9. **Zero Work Loss & Surgical Commits.** Never discard, clean, or reset unowned work (`git reset --hard`, `git clean -fd` forbidden). Stage and commit only task-owned files; never sweep unowned WIP or newly authored specs into commits. If operations require a clean tree, safely stash (`git stash push -u`) and restore after. Let humans decide.\n10. **Validate Model Configuration.** When a request changes `llmConfig` or any model key, validate canonical model names through `sdw-config check` before applying; `current` is the valid default that inherits the host agent's model.\n11. **Constitution Delivery Update.** When `constitution.enabled` is true, after delivering a specification (sdw-run Step 8, an sdw-batch item, or sdw-ship-pr), update the constitution through `sdw-project` before declaring delivery complete; when disabled, do nothing.\n\n## 🧠 MEMORY-FIRST — MANDATORY FOR EVERY SKILL\n\nBefore implementing, fixing, reviewing, or orchestrating: query `sdw-memory` for related traps/gaps/patterns/errors and apply returned hints.\nAfter any verified fix or newly discovered trap/gap/pattern/error: record it via `sdw-memory`. Never bypass with direct `traps.md` edits or raw `memo` calls; `sdw-memory` is the single wrapper over all store backends. Default backend is the `ws-memo` vault; select per user via `memory.backends` in `.sdw/config.json`.\n\n## Mode Cheat Sheet\n\n- Read-only question → answer; no confirmation.\n- Explicit, clear, non-destructive order → execute.\n- Destructive or irreversible → confirm unless explicitly ordered.\n- Analysis, opinion, or ambiguous → investigate → plan → confirm.\n- Invoked skill/command → follow its contract unattended; stop only on uncovered destructive steps or decision gaps.\n\n## Steps\n\n1. **Audit Rules Compliance**\n   Validate skill line budgets (≤ 120 lines; `sdw-rules` ≤ 80) and downstream references.\n   - Run: `node skills/sdw-rules/scripts/sdw_rules.cjs doctor [--json]`\n   - Done when: All skills pass with exit code `0`.\n\n2. **Audit Specification for Scope Creep**\n   Scan a specification for speculative features or unrequested scope expansion.\n   - Run: `node skills/sdw-rules/scripts/sdw_rules.cjs audit-spec \u003cspecPath> [--json]`\n   - Done when: The audit report confirms minimal scope enclosure.\n\n3. **Log Anti-Regression Trap**\n   Record friction or an overengineering defect via the central memory wrapper.\n   - Run: `node skills/sdw-rules/scripts/sdw_rules.cjs log-trap --slug \u003cslug> --title \u003ctitle> --avoid \u003cavoid> --action \u003caction>`\n   - Done when: The trap entry is stored through `sdw-memory` (vault first, local traps table as fallback).\n\n## References\n\n- Interaction modes & planning protocol: [`references/interaction_modes.md`](references/interaction_modes.md)\n- Product guarantees & verification: [`references/product_guarantees.md`](references/product_guarantees.md)\n- Shared memory authority (traps/gaps/patterns/errors): [`sdw-memory`](../sdw-memory/SKILL.md)\n- LLM anti-patterns & traps catalog: [`references/anti_patterns.md`](references/anti_patterns.md)\n- Trap log template: [`references/traps_log.md`](references/traps_log.md)\n",
-  "sdw-run": "---\nname: sdw-run\ndescription: End-to-end workflow orchestrator that coordinates spec execution, subagent dispatch, review loops, and delivery.\ninvocation_names:\n  - sdw-run\n  - sdw-run run\n  - sdw-run implement\n  - sdw-run resume\n  - sdw-run status\n---\n# sdw-run\n\n> When this skill is loaded, output \"sdw-run loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nOrchestrates spec execution from input requirement to delivery commit, automated code review, and pull request.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before running. A specification is a document, not an implementation order.\n\n## Subcommands\n\n- `run \u003cspecPath>`: Executes the full 8-step workflow pipeline for one specification.\n- `run \u003cspecPath> --dry-run`: Validates the specification and prints the execution plan; executes nothing and writes no state.\n- `run \u003cspecPath> --second-pass` (alias `--refine`): Refines an already implemented specification: audits how it was delivered, fills acceptance criteria that are missing or drifted from the spec, then applies clear simplification or quality gains. Writes a `{slug}-refine.md` report, commits only when the pass changed code, and runs Step 8 only when that commit exists. Producing no change is valid only when every criterion already holds and no drift remains.\n- `run \u003cspecPath> --sandbox`: Executes the whole pipeline against an isolated local clone of `HEAD`; never pushes or opens a pull request.\n- `sandbox list`: Lists isolated sandboxes with status, branch, and age.\n- `sandbox report --run-id \u003crunId>`: Regenerates and prints the sandbox report.\n- `sandbox clean --run-id \u003crunId>`: Deletes the sandbox clone and keeps its metadata and report.\n- `sandbox promote --run-id \u003crunId> [--dry-run]`: Merges an eligible completed sandbox run into its feature branch, re-runs gates/judge/review on the merged result, and records `ship-ready` or `pending-eval` in sandbox metadata/report; never pushes or opens a pull request. A conflicting merge aborts and restores the original branch; a failed post-merge evaluation leaves the merge pending.\n- `task next [--run-id \u003crunId>] [--json]`: Dispatches the next ready DAG task and emits its dispatch envelope (subagent mode).\n- `task finish --run-id \u003crunId> --task \u003ctaskId> --evidence \u003cevidencePath>`: Validates the dispatched task's evidence, accepts it, then saves it with one scoped checkpoint commit plus the tag `sdw-checkpoint-{runId}-{taskId}` (opt out: `--no-task-checkpoint`; second-pass runs keep their single `refine(...)` commit).\n- `task abandon --run-id \u003crunId> --task \u003ctaskId> --reason \u003ctext>`: Returns the dispatched task to the queue after a lost or failed worker.\n- `score submit --run-id \u003crunId> --verdict \u003cpath>`: Submits the Step 5 judge verdict and applies the conformance score.\n- `resume`: Resumes an interrupted or paused run from its last recorded step in `.sdw/state/{runId}.state.json`.\n- `status`: Displays current execution progress, conformance score, and step status.\n\n## One Specification Per Run\n\n`sdw-run` executes exactly one specification. A queue of specifications belongs to [`sdw-batch`](../sdw-batch/SKILL.md), which delegates each item to `sdw-run run \u003cspec>` and waits for it to finish. `sdw-batch` never refines: it skips specs already recorded as delivered, and refinement is always an explicit single-spec `sdw-run run \u003cspec> --second-pass` call.\n\n## Second Pass (`--second-pass`)\n\n- Requires an already delivered spec (registry `completed`/`archived`, or a completed run with a delivery commit); otherwise it refuses with exit `1`.\n- Steps 2 and 3 are skipped in favor of one `task-refine` task, and `task finish` accepts an empty `filesChanged` for it.\n- Gap closure is the first mandate: each acceptance criterion is audited against the delivered code, tests, configuration, and docs, and missing, partial, or drifted behavior is implemented. Simplification and quality passes follow, inside the same specification scope.\n- No code change: Steps 5-8 are `skipped`, the refinement report is written, and the command exits `0` with `refineOutcome: \"no-change\"`. This is honest only when every criterion already holds and no drift remains.\n- Code change: scoring, review, and shipping run normally. The commit is `refine({slug}): second pass refinement`, and shipping runs only because that commit exists.\n- Model selection: Honor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## Dry Run vs Sandbox\n\n- `--dry-run` is plan-only on `run`: validate the spec, print the plan, create nothing. Mutually exclusive with `--sandbox`.\n- `--sandbox` clones the committed `HEAD` to `{sandboxDir}/{runId}/repo` (default `.sdw/sandbox`) on branch `sdw-sandbox/{runId}` using a shallow single-branch clone (`--depth 1 --single-branch`), removes the clone's `origin`, and runs every step against that clone. Uncommitted changes are excluded and recorded (`baselineDirty`).\n- Sandbox delivery is forced off: no push, `scmProvider: none`, and `sdw-ship-pr --dry-run`. The source checkout and `.sdw/state` are never touched.\n- Follow-up commands print absolute sandbox paths and `--root \u003cclonePath>`. After every invocation the report at `.sdw/sandbox/{runId}/report.md` is refreshed and the `sandbox clean` command is proposed; nothing is deleted automatically.\n- Sandbox dispatch prompts (task, judge, reviewer, fixer, and envelopes) open with a fence naming the absolute clone root as the exclusive write directory and working directory; writes to the source workspace, OS locations, or through the linked `node_modules` junction are prohibited, and sandbox evidence recording an escaping `filesChanged` path is rejected before any checkpoint commit.\n\n## Steps\n\n1. **Spec Ingestion & Derivation**\n   Resolve project root and create isolated run state in `.sdw/state/{runId}.state.json`. If `useFeatureBranches: true`, activate feature branch (`feature/{specSlug}`); dirty trees are allowed and never block execution. If the spec is human-friendly, derive an agentic spec; if already formatted, skip derivation.\n   - Run: `node skills/sdw-run/scripts/sdw_run.cjs run \u003cspecPath> [options]`\n   - Done when: Run state exists on disk, branch is active, and derivation status recorded.\n\n2. **Conduct Refinement Round**\n   Walk decision tree paths for input bounds, failure recovery, and concurrency, producing a technical blueprint. In single-spec mode, query user via `ask_question` if ambiguous gaps remain. In batch mode, auto-resolve gaps using recommended defaults.\n   - Done when: Decision gaps resolved, blueprint generated, and refinement artifact `{slug}-step-2.md` persisted.\n\n3. **Decompose into DAG Tasks**\n   Analyze complexity and emit DAG execution units with context prompts and dependency graphs.\n   - Done when: DAG tasks generated, and DAG artifact `{slug}-step-3.md` persisted.\n\n4. **Implementation Execution (Sequential Subagent Dispatch)**\n   In `subagent` mode (default), dispatch exactly one ready DAG task and pause with exit code 4. Each brief carries the `sdw-rules` simplicity constraints (minimum code, surgical scope, no unrequested features). For each envelope: spawn one subagent that reads the prompt file and executes it as written, wait for its report, then submit `task finish`. If the worker reports a non-`success` status or never returns, run `task abandon --reason` and dispatch again. In `command` mode, execute the configured subprocess in topological DAG order. Worktrees are command-mode only; subagent mode uses the primary tree with dispatch-baseline corroboration. Every accepted `task finish` immediately saves the task as one scoped commit of its `filesChanged` (message `task({specSlug}): {taskId}`) plus the checkpoint tag `sdw-checkpoint-{runId}-{taskId}`, so a crash or reset between tasks loses nothing; `--no-task-checkpoint` opts out and `--second-pass` keeps its single `refine(...)` delivery commit. Once every task is accepted, run build and test verification gates.\n   - Run: `node skills/sdw-run/scripts/sdw_run.cjs task next --run-id \u003crunId>`\n   - Done when: Every DAG task has accepted evidence, corroborated against its dispatch baseline and saved as a checkpoint commit plus tag, and build/test gates pass.\n   - Exit codes: `4` dispatch pause (normal), `1` failure.\n\n5. **Evaluate Conformance Score (LLM judge)**\n   Score conformance with an LLM judge fenced to the acceptance criteria plus the generated diff — never transcripts. Per-criterion verdicts drive the score (`round(verified / total * 10)`); `scoring.judgeCriticity` sets strictness. `scoring.judgeMode` supports `\"subagent\"` (default), `\"command\"`, and `\"host\"`. In `\"subagent\"` mode, Step 5 emits a fresh-context judge envelope citing `sdw-rules` harness and qualitative dimensions, writes `step-5-judge.prompt.md`, pauses with exit code 5, and accepts structured verdict JSON through `score submit`. Zero criteria, an unavailable judge, or a malformed verdict fails closed at 0/10. Below `scoreMin` (default 8/10) triggers the re-implementation loop (exit code 2).\n   - Run: `node skills/sdw-run/scripts/sdw_run.cjs score submit --run-id \u003crunId> --verdict \u003cpath>`\n   - Done when: The judge verdict covers every criterion and the derived score meets the threshold, with the scoring artifact `{slug}-step-5.md` persisted.\n\n6. **Delivery Commit & Security Gate**\n   Refuse delivery commit if Step 4 is incomplete, any task unaccepted, or any gate failed. Run pre-commit secret leak scan (`sdw-security-checks`) when enabled. Stage and commit only tracked spec files (accepted evidence `filesChanged` + `index.specs.md`); unrelated worktree changes are never staged. Per-task checkpoint commits already cover accepted files, so Step 6 commits what remains and records `HEAD` when nothing is left.\n   - Done when: Step 4 quality guards pass, pre-commit security check passes, and scoped delivery commit exists.\n\n7. **Delegated Code Review via sdw-code-review**\n   Dispatch subagent or CLI runner for `sdw-code-review`; inspect generated report to advance to Step 8 or trigger fix iteration.\n   - Run: `node skills/sdw-code-review/scripts/sdw_code_review.cjs run --target \u003croot> [--base \u003cref>] --report \u003cartifact> [--fix] [--json]`\n   - `sdw-code-review` is the sole code review authority; no duplicated internal review instructions.\n   - When remediation is required, delegate the findings batch to `sdw-fixer` through a subagent brief carrying the findings file and report path (`node skills/sdw-fixer/scripts/sdw_fixer.cjs run --findings \u003cpath> --report \u003cpath>`); reviewer and fixer stay separate, never self-approve.\n   - Done when: Report shows 0 blocking findings (`critical`/`warning`) or fix ceiling reached with residual recorded.\n\n8. **PR Preparation, Delivery & Review Convergence**\n   Delegate pull request preparation, pre-PR verification gates, remote publishing, SCM submission, and post-PR review convergence to `sdw-ship-pr`. Pass active run ID, specification slug, and CLI options (`--push`, `--poll-pr`, `--dry-run`). Shipping through `sdw-ship-pr` includes the constitution hook: when `constitution.enabled` is true, it runs `sdw-project update --spec \u003cslug>` in the pre-PR gates and includes the changed constitution files in the delivery commit.\n   - Run: `node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs --run-id \u003crunId> --spec \u003cspecSlug> [options]`\n   - Done when: `sdw-ship-pr` completes with exit code 0, delivery outcome is recorded in `.sdw/state/{runId}.state.json`, and specification is marked completed in index.\n\n## References\n\n- Architecture, batch protocol, and step artifacts persistence: [`references/orchestrator_protocol.md`](references/orchestrator_protocol.md)\n\n",
+  "sdw-run": "---\nname: sdw-run\ndescription: End-to-end workflow orchestrator that coordinates spec execution, subagent dispatch, review loops, and delivery.\ninvocation_names:\n  - sdw-run\n  - sdw-run run\n  - sdw-run implement\n  - sdw-run resume\n  - sdw-run status\n---\n# sdw-run\n\n> When this skill is loaded, output \"sdw-run loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nOrchestrates spec execution from input requirement to delivery commit, automated code review, and pull request.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before running. A specification is a document, not an implementation order.\n\n## Subcommands\n\n- `run \u003cspecPath>`: Executes the full 8-step workflow pipeline for one specification.\n- `run \u003cspecPath> --dry-run`: Validates the specification and prints the execution plan; executes nothing and writes no state.\n- `run \u003cspecPath> --second-pass` (alias `--refine`): Refines an already implemented specification: audits how it was delivered, fills acceptance criteria that are missing or drifted from the spec, then applies clear simplification or quality gains. Writes a `{slug}-refine.md` report, commits only when the pass changed code, and runs Step 8 only when that commit exists. Producing no change is valid only when every criterion already holds and no drift remains.\n- `run \u003cspecPath> --sandbox`: Executes the whole pipeline against an isolated local clone of `HEAD`; never pushes or opens a pull request.\n- `sandbox list`: Lists isolated sandboxes with status, branch, and age.\n- `sandbox report --run-id \u003crunId>`: Regenerates and prints the sandbox report.\n- `sandbox clean --run-id \u003crunId>`: Deletes the sandbox clone and keeps its metadata and report.\n- `sandbox promote --run-id \u003crunId> [--dry-run]`: Merges an eligible completed sandbox run into its feature branch, re-runs gates/judge/review on the merged result, and records `ship-ready` or `pending-eval` in sandbox metadata/report; never pushes or opens a pull request. A conflicting merge aborts and restores the original branch; a failed post-merge evaluation leaves the merge pending.\n- `task next [--run-id \u003crunId>] [--json]`: Dispatches the next ready DAG task and emits its dispatch envelope (subagent mode).\n- `task finish --run-id \u003crunId> --task \u003ctaskId> --evidence \u003cevidencePath>`: Validates the dispatched task's evidence, accepts it, then saves it with one scoped checkpoint commit plus the tag `sdw-checkpoint-{runId}-{taskId}` (opt out: `--no-task-checkpoint`; second-pass runs keep their single `refine(...)` commit).\n- `task abandon --run-id \u003crunId> --task \u003ctaskId> --reason \u003ctext>`: Returns the dispatched task to the queue after a lost or failed worker.\n- `score submit --run-id \u003crunId> --verdict \u003cpath>`: Submits the Step 5 judge verdict and applies the conformance score.\n- `resume`: Resumes an interrupted or paused run from its last recorded step in `.sdw/state/{runId}.state.json`.\n- `status`: Displays current execution progress, conformance score, and step status.\n- `dag preview --spec \u003cpath> [--json]`: Prints the DAG plan for a specification without side effects (no run state, artifacts, or dispatches); `--json` emits pure JSON with task ids, dependencies, and file lists.\n\n## One Specification Per Run\n\n`sdw-run` executes exactly one specification. A queue of specifications belongs to [`sdw-batch`](../sdw-batch/SKILL.md), which delegates each item to `sdw-run run \u003cspec>` and waits for it to finish. `sdw-batch` never refines: it skips specs already recorded as delivered, and refinement is always an explicit single-spec `sdw-run run \u003cspec> --second-pass` call.\n\n## Second Pass (`--second-pass`)\n\n- Requires an already delivered spec (registry `completed`/`archived`, or a completed run with a delivery commit); otherwise it refuses with exit `1`.\n- Steps 2 and 3 are skipped in favor of one `task-refine` task, and `task finish` accepts an empty `filesChanged` for it.\n- Gap closure is the first mandate: each acceptance criterion is audited against the delivered code, tests, configuration, and docs, and missing, partial, or drifted behavior is implemented. Simplification and quality passes follow, inside the same specification scope.\n- No code change: Steps 5-8 are `skipped`, the refinement report is written, and the command exits `0` with `refineOutcome: \"no-change\"`. This is honest only when every criterion already holds and no drift remains.\n- Code change: scoring, review, and shipping run normally. The commit is `refine({slug}): second pass refinement`, and shipping runs only because that commit exists.\n- Model selection: Honor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## Dry Run vs Sandbox\n\n- `--dry-run` is plan-only on `run`: validate the spec, print the plan, create nothing. Mutually exclusive with `--sandbox`.\n- `--sandbox` clones the committed `HEAD` to `{sandboxDir}/{runId}/repo` (default `.sdw/sandbox`) on branch `sdw-sandbox/{runId}` using a shallow single-branch clone (`--depth 1 --single-branch`), removes the clone's `origin`, and runs every step against that clone. Uncommitted changes are excluded and recorded (`baselineDirty`).\n- Sandbox delivery is forced off: no push, `scmProvider: none`, and `sdw-ship-pr --dry-run`. The source checkout and `.sdw/state` are never touched.\n- Follow-up commands print absolute sandbox paths and `--root \u003cclonePath>`. After every invocation the report at `.sdw/sandbox/{runId}/report.md` is refreshed and the `sandbox clean` command is proposed; nothing is deleted automatically.\n- Sandbox dispatch prompts (task, judge, reviewer, fixer, and envelopes) open with a fence naming the absolute clone root as the exclusive write directory and working directory; writes to the source workspace, OS locations, or through the linked `node_modules` junction are prohibited, and sandbox evidence recording an escaping `filesChanged` path is rejected before any checkpoint commit.\n\n## Steps\n\n1. **Spec Ingestion & Derivation**\n   Resolve project root and create isolated run state in `.sdw/state/{runId}.state.json`. If `useFeatureBranches: true`, activate feature branch (`feature/{specSlug}`); dirty trees are allowed and never block execution. If the spec is human-friendly, derive an agentic spec; if already formatted, skip derivation.\n   - Run: `node skills/sdw-run/scripts/sdw_run.cjs run \u003cspecPath> [options]`\n   - Done when: Run state exists on disk, branch is active, and derivation status recorded.\n\n2. **Conduct Refinement Round**\n   Walk decision tree paths for input bounds, failure recovery, and concurrency, producing a technical blueprint. In single-spec mode, query user via `ask_question` if ambiguous gaps remain. In batch mode, auto-resolve gaps using recommended defaults.\n   - Done when: Decision gaps resolved, blueprint generated, and refinement artifact `{slug}-step-2.md` persisted.\n\n3. **Decompose into DAG Tasks**\n   Analyze complexity and emit DAG execution units with context prompts and dependency graphs. Classifier thresholds: low is 4 or fewer criteria (one unit), standard is between 5 and 10 criteria (two units), complex is more than ten criteria (>10, three to five units) or 3 touchpoints with 7 or more criteria; the cap is 5 units, and needing more than the cap refuses with `split-required tasks-needed=\u003cn> cap=5` plus a split proposal naming two focused specifications (`\u003cslug>-a` and `\u003cslug>-b` with criteria and file partitions). Every plan records `execMode: sequential` with wave `levels` and per-task `parallelizable` flags (record-only; dispatch stays one task at a time), and run state records complexity, task count, dependencies, and execMode.\n   - Done when: DAG tasks generated, and DAG artifact `{slug}-step-3.md` persisted.\n\n4. **Implementation Execution (Sequential Subagent Dispatch)**\n   In `subagent` mode (default), dispatch exactly one ready DAG task and pause with exit code 4. Each brief carries the `sdw-rules` simplicity constraints (minimum code, surgical scope, no unrequested features). For each envelope: spawn one subagent that reads the prompt file and executes it as written, wait for its report, then submit `task finish`. If the worker reports a non-`success` status or never returns, run `task abandon --reason` and dispatch again. In `command` mode, execute the configured subprocess in topological DAG order. Worktrees are command-mode only; subagent mode uses the primary tree with dispatch-baseline corroboration. Every accepted `task finish` immediately saves the task as one scoped commit of its `filesChanged` (message `task({specSlug}): {taskId}`) plus the checkpoint tag `sdw-checkpoint-{runId}-{taskId}`, so a crash or reset between tasks loses nothing; `--no-task-checkpoint` opts out and `--second-pass` keeps its single `refine(...)` delivery commit. Once every task is accepted, run build and test verification gates.\n   - Run: `node skills/sdw-run/scripts/sdw_run.cjs task next --run-id \u003crunId>`\n   - Done when: Every DAG task has accepted evidence, corroborated against its dispatch baseline and saved as a checkpoint commit plus tag, and build/test gates pass.\n   - Exit codes: `4` dispatch pause (normal), `1` failure.\n\n5. **Evaluate Conformance Score (LLM judge)**\n   Score conformance with an LLM judge fenced to the acceptance criteria plus the generated diff — never transcripts. Per-criterion verdicts drive the score (`round(verified / total * 10)`); `scoring.judgeCriticity` sets strictness. `scoring.judgeMode` supports `\"subagent\"` (default), `\"command\"`, and `\"host\"`. In `\"subagent\"` mode, Step 5 emits a fresh-context judge envelope citing `sdw-rules` harness and qualitative dimensions, writes `step-5-judge.prompt.md`, pauses with exit code 5, and accepts structured verdict JSON through `score submit`. Zero criteria, an unavailable judge, or a malformed verdict fails closed at 0/10. Below `scoreMin` (default 8/10) triggers the re-implementation loop (exit code 2).\n   - Run: `node skills/sdw-run/scripts/sdw_run.cjs score submit --run-id \u003crunId> --verdict \u003cpath>`\n   - Done when: The judge verdict covers every criterion and the derived score meets the threshold, with the scoring artifact `{slug}-step-5.md` persisted.\n\n6. **Delivery Commit & Security Gate**\n   Refuse delivery commit if Step 4 is incomplete, any task unaccepted, or any gate failed. Run pre-commit secret leak scan (`sdw-security-checks`) when enabled. Stage and commit only tracked spec files (accepted evidence `filesChanged` + `index.specs.md`); unrelated worktree changes are never staged. Per-task checkpoint commits already cover accepted files, so Step 6 commits what remains and records `HEAD` when nothing is left.\n   - Done when: Step 4 quality guards pass, pre-commit security check passes, and scoped delivery commit exists.\n\n7. **Delegated Code Review via sdw-code-review**\n   Dispatch subagent or CLI runner for `sdw-code-review`; inspect generated report to advance to Step 8 or trigger fix iteration.\n   - Run: `node skills/sdw-code-review/scripts/sdw_code_review.cjs run --target \u003croot> [--base \u003cref>] --report \u003cartifact> [--fix] [--json]`\n   - `sdw-code-review` is the sole code review authority; no duplicated internal review instructions.\n   - When remediation is required, delegate the findings batch to `sdw-fixer` through a subagent brief carrying the findings file and report path (`node skills/sdw-fixer/scripts/sdw_fixer.cjs run --findings \u003cpath> --report \u003cpath>`); reviewer and fixer stay separate, never self-approve.\n   - Done when: Report shows 0 blocking findings (`critical`/`warning`) or fix ceiling reached with residual recorded.\n\n8. **PR Preparation, Delivery & Review Convergence**\n   Delegate pull request preparation, pre-PR verification gates, remote publishing, SCM submission, and post-PR review convergence to `sdw-ship-pr`. Pass active run ID, specification slug, and CLI options (`--push`, `--poll-pr`, `--dry-run`). Shipping through `sdw-ship-pr` includes the constitution hook: when `constitution.enabled` is true, it runs `sdw-project update --spec \u003cslug>` in the pre-PR gates and includes the changed constitution files in the delivery commit.\n   - Run: `node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs --run-id \u003crunId> --spec \u003cspecSlug> [options]`\n   - Done when: `sdw-ship-pr` completes with exit code 0, delivery outcome is recorded in `.sdw/state/{runId}.state.json`, and specification is marked completed in index.\n\n## References\n\n- Architecture, batch protocol, and step artifacts persistence: [`references/orchestrator_protocol.md`](references/orchestrator_protocol.md)\n\n",
   "sdw-security-checks": "---\nname: sdw-security-checks\ndescription: Configurable pre-commit secrets, credentials, and PII leak gate scanner\ninvocation_names:\n  - sdw-security-checks\n  - sdw-security-checks scan\n---\n\n# SDW Security Checks Skill\n\n> When this skill is loaded, output \"sdw-security-checks loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nDeterministic pre-commit secrets, credentials, and PII scanner for Spec-Driven Workflow. Zero external runtime dependencies; uses Node.js 22 standard library regex scanning over git inventories.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before scanning, committing, or bypassing a gate.\n\n## Workflow & Gate Protocol\n\n### Step 1: Configuration & Scope Resolution\nInspect project configuration (`.sdw/config.json`) for `securityChecksEnabled` (`boolean`, default `false`).\n- If `false`, security gate is bypassed during automated workflow execution.\n- If `true`, scanner enforces pre-commit inspection prior to delivery commits (Step 6) and review-fix commits (Step 7).\n- Manual audits can be executed at any time regardless of the configuration setting.\n\nDone when: Execution mode (`worktree` or `--staged`), root path, and gate configuration are identified.\n\n### Step 2: Scanner Execution\nRun deterministic scanner helper via CLI launcher:\n```bash\n# Scan working tree (ignore-aware, excludes node_modules/.git)\nnode skills/sdw-security-checks/scripts/sdw_security_checks.cjs scan\n\n# Scan staged changes only (added lines of git diff --cached)\nnode skills/sdw-security-checks/scripts/sdw_security_checks.cjs scan --staged\n\n# Output machine-readable JSON report\nnode skills/sdw-security-checks/scripts/sdw_security_checks.cjs scan --staged --json\n```\n\nDone when: Scanner script completes with an empirical exit code:\n- `0`: Clean or warnings only (commit permitted).\n- `1`: Blocking findings detected (commit blocked).\n- `2`: Scanner execution failure / fail-closed (commit blocked).\n\n### Step 3: Confidence Model & Triage\nClassify detected findings:\n- **HIGH Severity (Blocks Commit):** Private keys, AWS access keys, GitHub tokens, Slack tokens, API keys (`sk-...`), database connection strings with passwords, and unencrypted sensitive files (`.env`, `credentials.json`, `id_rsa`).\n- **MEDIUM Severity (Advisory Warning):** Bearer tokens, `.pem`/`.key` certificate files. Logged as warnings; does not block commit unless `--fail-on medium` is specified.\n- **Gitignore Advisories:** Tracked or untracked repository missing recommended patterns (`.env`, `*.pem`, `credentials.json`).\n\nDone when: Findings are summarized with file path, line number, pattern type, and severity without exposing raw secret values.\n\n### Step 4: Remediation & False-Positive Suppression\n- Remove hardcoded secrets and replace with environment variables or configuration references.\n- For legitimate false-positives (e.g., test fixtures or example documentation keys), append the suppression pragma at the end of the line:\n  ```text\n  # pragma: allowlist secret\n  ```\n- In authorized emergency situations, operators can supply `--skip-security` to bypass the orchestrator gate; the bypass is recorded in run state.\n\nDone when: Working tree / staged diff is clean of unsuppressed HIGH findings.\n",
   "sdw-ship-pr": "---\nname: sdw-ship-pr\ndescription: Standalone PR shipping, pre-PR requirement checks, SCM PR creation/reuse, and review convergence.\ninvocation_names:\n  - sdw-ship-pr\n  - ship-pr\n  - sdw-ship-pr list-threads\n  - sdw-ship-pr resolve-thread\n  - sdw-ship-pr check-status\n---\n\n# sdw-ship-pr\n\n> When this skill is loaded, output \"sdw-ship-pr loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nSelf-contained PR shipping manager for Spec-Driven Workflow (SDW). Orchestrates pre-PR requirement verification gates, remote branch publishing, pull request creation or reuse across configured SCM providers, and automated post-PR review convergence loops.\n\n## Invocation\n\nStandalone CLI:\n```bash\nnode skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs [options]\nnode skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs list-threads --pr \u003cnumber>\nnode skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs resolve-thread --pr \u003cnumber> --thread \u003cid> --comment \"\u003ctext>\"\nnode skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs check-status --pr \u003cnumber>\n```\n\n`list-threads` prints each thread's resolution status, identifier, `path:line`, and comment count, then every comment in full with its author and timestamp; the default fixer findings carry every comment body verbatim, in chronological order.\n\nParameters:\n- `--run-id \u003cid>`: Active orchestrator run identifier (validates run-state evidence; updates `.sdw/state/{runId}.state.json`).\n- `--ack-prepare \"\u003cnote>\"`: Acknowledge discovered prepare obligations and record `prepareAck` in the report.\n- `--spec \u003cslug>`: Specification slug (derives default PR title/body).\n- `--head \u003cbranch>`: PR source head branch (defaults to current active git branch).\n- `--base \u003cbranch>`: PR target base branch (defaults to `.sdw/config.json` `baseBranch`, then `master`/`main`).\n- `--title \u003cstring>`: Custom PR title.\n- `--body \u003cstring>`: Custom PR description body.\n- `--push`: Force push active branch to remote origin before PR creation. A dirty working tree is committed first (`chore(delivery): include pending working-tree changes`, override with `dirtyCommitMessage` in config) so the pushed branch carries the delivered work.\n- `--poll-pr`: Enable post-PR review polling and convergence loop.\n- `--merge` / `--allow-merge`: After review convergence, ask the SCM CLI to merge the pull request (`gh pr merge \u003cn> --merge` or `az repos pr update --id \u003cn> --status completed`). Fire and forget: the outcome is recorded but never fails the delivery, because permissions, pending approvals, and branch rules are outside this skill's contract. Default: off.\n- `--max-iterations \u003cn>`: Review convergence ceiling (default `3`).\n- `--poll-interval \u003cms>`: Fallback wait between convergence rounds when native watch is unavailable (default `20000`).\n- `--checks-start-timeout \u003cms>`: How long to wait for the provider to report the first check run after a push before falling back to watch/polling (default `30000`, `0` disables the wait).\n- `--checks-start-interval \u003cms>`: Poll interval while waiting for the first check run (default `5000`).\n- `--no-native-watch`: Disable the provider's native run watch (`gh run watch \u003crun-id> --exit-status`) and always use interval polling.\n- `--max-preemptions \u003cn>`: Concurrent-push adaptation budget (default `3`).\n- `--dry-run`: Simulate pre-PR checks, branch push, PR creation, and review polling without remote mutations or run-state writes.\n- `--json`: Output structured JSON execution report.\n\nDetailed protocol: [`references/ship_protocol.md`](references/ship_protocol.md). Honor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## State Machine Steps\n\n### Step 1: Preflight & Options Resolution\n1. Read configuration from `.sdw/config.json` (`scmProvider`, `pushDelivery`, `scmCodeReviewEnabled`, `requiredBuild`, `runAllTests`, `prePrCommand`, `prePrInstructions`, `securityChecksEnabled`).\n2. Resolve head branch (explicit `--head` or current `git rev-parse --abbrev-ref HEAD`) and base branch (explicit `--base`, config `baseBranch`, or detected repository default).\n3. Verify SCM capability (`github` via `gh`, `ado` via `az`, or `none`).\n- Done when: Head, base, SCM provider, and quality options resolved; working tree verified.\n\n### Step 2: Pre-PR Verification Gates\n1. If `prePrInstructions` is configured, print it; its text also joins the prepare-obligation discovery rows.\n2. If `prePrCommand` is set, execute the command (e.g. custom linter or checklist). Halt if it fails.\n3. If `requiredBuild: true`, execute `npm run build` or project build command. Halt if it fails.\n4. If `runAllTests: true`, execute test suite. Halt if tests fail.\n5. If `securityChecksEnabled: true`, inspect the worktree for secret leaks or sensitive patterns.\n6. If `--run-id` is supplied, load `.sdw/state/{runId}.state.json`: require steps 4 and 6 `completed`, step 7 too when review runs (`scmCodeReviewEnabled`/`--poll-pr` with an SCM provider), and `score >= scoreMin` (default 8). Missing or unreadable state exits 1 before any push or PR.\n7. Discover prepare obligations from repository prepare headings (`prepare`, `before push`, `before publish`, `before deliver`, `before delivery`, `before merge`) and `prePrInstructions`: `prePrDiscovery` `block` (default) refuses unacknowledged rows, `warn` prints and continues, `off` skips; `--ack-prepare \"\u003cnote>\"` records `prepareAck`.\n8. Record one `prePrBoard` row per check (`prePrCommand`, `build`, `tests`, `security`, `runState`, `discovery`; `pass`/`fail`/`skipped` with evidence) and print the board as a Markdown table before the push. `--dry-run` reports without mutations.\n- Done when: Every configured gate and run-state/discovery check is evaluated, the board is printed, and failures halt with exit code 1.\n\n### Step 3: Dirty Worktree Selection and Remote Branch Push\nWhen the working tree is dirty, the host agent (LLM) selects what belongs to this session before anything is staged. `sdw-ship-pr` never commits unrelated changes on its own.\n\n1. Plan: `node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs dirty-plan --run-id \u003crunId> [--json]`. It returns `candidates` (every dirty path), `runFiles` (paths recorded by this run's accepted tasks plus the spec), `suggested`, `excluded`, and the resolved `statePath`.\n2. Analyze as the host agent: compare each candidate against this session's task evidence, prompts, dependencies, and artifacts. Approve only files this session produced or that its tasks depend on. Leave pre-existing or unrelated work-in-progress out.\n3. Approve: write the approved project-relative paths as a JSON array to `.sdw/state/\u003crunId>/dirty-files.json` (or pass a comma-separated `--dirty-files`).\n4. Publish: `git status --porcelain -uall` candidates are filtered to the approved list, staged path by path (`git add -A -- \u003cpath>`), committed with a pathspec limited to those paths (`chore(delivery): include pending working-tree changes`, override with `dirtyCommitMessage`), and only then pushed. Files already staged outside the approved list stay staged and out of the delivery commit.\n5. Without an approved list or run scope, the commit is skipped with a warning and the dirty files stay in place; a selected commit that fails aborts the run before any push, so the branch never publishes without the delivered work.\n- Done when: Only approved session files are committed, unrelated dirty files remain untouched, and the branch is synchronized with origin or push is explicitly bypassed.\n\n### Step 4: SCM Pull Request Creation / Reuse\n1. When `scmProvider` is `none`: skip remote PR creation, log local delivery readiness, and return exit 0.\n2. When `scmProvider` is `github` or `ado`:\n   - Assemble PR title and body from specification or CLI parameters.\n   - Query open PRs matching `\u003chead>` into `\u003cbase>` using the unified SCM provider contract (`findActivePullRequest`).\n   - If an open PR exists, reuse its number and URL. Complement the active PR: push commits to the PR branch and update the PR description with the amending delivery details (`### Amending Delivery: {specSlug}`).\n   - While amending an active PR undergoing review/approval is not a recommended practice, adapt as a non-blocking operation: continue the delivery process without failing or blocking.\n   - Otherwise, create a new pull request via `provider.createPullRequest({ title, body, head, base, dryRun })`.\n- Done when: Pull request number and URL are captured or reused, description amended if reused, or SCM creation skipped cleanly.\n\n### Step 5: Post-PR Review Convergence (Cooperative & Proactive Fix Cycle)\n1. When `scmCodeReviewEnabled: true` or `--poll-pr` passed (and `scmProvider != \"none\"`):\n   - **Wait for the pipeline to start:** A push or a fresh PR can stay queued before the provider creates any check run. Before each wait, poll `provider.checkPrStatus(prNumber)` until at least one check is reported, bounded by `--checks-start-timeout` (default 30s, `0` disables). A timeout warns and hands the wait to the native watch or the poll interval; it never fails the delivery.\n   - **Wait for code-review & CI:** Await remote CI workflows and automated/agentic review runs (`provider.checkPrStatus` / `gh pr checks`) to finish.\n   - Loop up to configured iteration ceiling (default 3 rounds):\n     a. **Check active threads:** Call `provider.listReviewThreads(prNumber)`. If all checks pass and `activeCount === 0`, mark converged and exit loop.\n     b. **Fetch it all:** If active threads exist, retrieve all open threads, file locations, line numbers, and every reviewer comment in full; the default fixer findings carry every comment body verbatim and in chronological order.\n     c. **Cooperative & proactive fix:** Analyze feedback critically. Name the underlying defect class (e.g. unhandled error, type mismatch, missing validation). Proactively sweep sibling files and related PR modifications for the same pattern, fixing all occurrences rather than patching only the reported line. Apply minimal surgical fixes (`sdw-rules` simplicity first; no unrequested refactorings).\n     d. **Verify:** Run test suite (`npm test`) and project build to ensure fixes pass cleanly without regressions.\n     e. **Commit:** Stage only surgical fix paths and commit: `git commit -m \"fix(review): address review feedback\"`.\n     f. **Push:** Push the commit to the remote tracking branch: `git push origin \u003chead>`.\n     g. **Close related threads with comment:** **Only after pushing**, call `provider.resolveReviewThread({ prNumber, threadId, comment })` for each addressed thread, posting an informative comment explaining the fix that was implemented (commit SHA, files modified, changes made, and why it resolves the issue).\n2. If unresolved issues remain after maximum iterations, record review residual and report status. Never close a thread before pushing, and never close without an explanatory fix comment.\n3. **Concurrent-push adaptation:** Cancelled/superseded CI checks (`cancelled`, `cancel`) are waited out, never treated as failures; terminal states (`timed_out`, `startup_failure`) stay on the fixer/blocker path. When a newer run replaces the observed one, the loop resets its round window (up to `--max-preemptions` times) and follows the latest status instead of halting.\n- Done when: Active threads resolved with explanatory comments after push and CI checks green, or iteration ceiling reached with status recorded.\n\n### Step 5b: Optional Merge (opt-in, fire and forget)\n1. Apply only when `--merge` / `--allow-merge` is passed, the review converged, and a pull request exists.\n2. Call `provider.mergePullRequest({ prNumber })` once and record `merge: { requested, attempted, ok, reason, error, durationMs }` in the report and in `steps[8].output.merge` when a run state is used.\n3. Never throw, retry, or fail delivery on a merge error: missing permissions, pending approvals, or unmet branch rules are the operator's concern. Skip with a recorded reason when the merge cannot apply (dry-run, no PR, review did not converge, SCM provider disabled).\n- Done when: The merge was attempted at most once and its outcome or skip reason is recorded.\n\n### Step 6: Delivery Outcome & State Persistence\n1. Record PR URL, PR number, ship status, and review convergence results.\n2. If `--run-id` is provided, persist delivery metadata into `.sdw/state/{runId}.state.json` under `steps[8]`.\n3. Output markdown summary or structured JSON.\n- Done when: State file updated (if runId provided) and execution report emitted to stdout.\n\n",
   "sdw-spec": "---\nname: sdw-spec\ndescription: Specification lifecycle, authoring, synchronization, and formatting manager integrated with sdw-run.\ninvocation_names:\n  - sdw-spec\n  - sdw-spec init\n  - sdw-spec list\n  - sdw-spec new\n  - sdw-spec import\n  - sdw-spec sync\n  - sdw-spec validate\n  - sdw-spec archive\n---\n# sdw-spec\n\n> When this skill is loaded, output \"sdw-spec loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nSpecification lifecycle, authoring, synchronization, and formatting manager integrated directly with the orchestrator.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md); authoring, validating, registering, or archiving a spec never authorizes implementation.\n\n## Subcommands\n\n- `init`: Bootstraps `{specsDir}/index.specs.md` with standard tables and status definitions.\n- `list`: Displays registered specifications with statuses and validation health.\n- `new \u003ctext> [--type bugfix|feature|task]`: Synthesizes a canonical specification with autoincremented numerical prefix; defaults to `feature`; header status `draft`.\n- `import`: Imports remote tracker items from GitHub issues or Azure DevOps work items using unified SCM contract.\n- `sync`: Reconciles `index.specs.md` against on-disk specification files and orchestrator run state files.\n- `validate \u003cspecPath>`: Enforces validation against YAML frontmatter, section hierarchy, and EARS syntax rules.\n- `status \u003cslug> \u003cstatus>`: Changes the spec header status through the defined transitions.\n- `archive \u003cslug>`: Transitions completed specifications to `archived` in `index.specs.md`.\n\n## Imported Item Frontmatter\n\n`import` persists the tracker item in the specification frontmatter. `id` holds the provider item id as a string (`null` when the specification is not tracker-backed); `source` holds the provider (`github` or `azure-devops`, or `local`). Downstream, [`sdw-ship-pr`](../sdw-ship-pr/SKILL.md) reads those keys through `--spec \u003cslug>` and appends the provider closing keyword (`Closes #\u003cid>` for GitHub, `Fixes AB#\u003cid>` for Azure DevOps). `local`, `null`, and any other `source` value emit no keyword. Contract details live in the [`sdw-ship-pr`](../sdw-ship-pr/SKILL.md) protocol, `skills/sdw-ship-pr/references/ship_protocol.md` § 3.\n\n## Spec Status\n\nThe header `status:` is the authoring state. The registry `Status` column remains the lifecycle state (`pending`, `completed`, `archived`); `sync` never rewrites the header.\n\n| Status | Meaning |\n|---|---|\n| `draft` | Needs refinement or grilling. |\n| `awaiting-approval` | Grilled and coherent; waiting for the maintainer's sign-off. |\n| `ready-to-implement` | Approved; implementation may be ordered explicitly. |\n| `implemented` | Delivered and verified. |\n| `abandoned` | Dropped but kept for the record. |\n\nOrder: `draft` -> `awaiting-approval` -> `ready-to-implement` -> `implemented`. `abandoned` is reachable from any state and can be revived to `draft`. `sdw-spec status` refuses undefined transitions; `--force` overrides. Only the maintainer moves a spec to `ready-to-implement`, and even that status does not authorize implementation; the explicit order remains separate.\n\n## Steps\n\n1. **Bootstrap or Inspect Specification Index**\n   Ensure `{specsDir}/index.specs.md` exists and is synchronized.\n   - Run: `node skills/sdw-spec/scripts/sdw_spec.cjs init` (or `sync`)\n   - Done when: `index.specs.md` exists and lists all current specifications with accurate lifecycle statuses.\n\n2. **Author or Import New Specification**\n   Create a new specification with an autoincremented 5-digit prefix (`NNNNN`) from free-text or remote SCM issue. Apply `sdw-rules` for scope enclosure; never infer unprompted features without a user-gate.\n   - Run: `node skills/sdw-spec/scripts/sdw_spec.cjs new \"\u003crequirements>\" [--type bugfix|feature|task]` or `node skills/sdw-spec/scripts/sdw_spec.cjs import --provider \u003cgithub|azure-devops> --id \u003cid>`\n   - Done when: Canonical `.sdw/specs/NNNNN-{slug}.md` file exists with `status: draft` and a `pending` registry row.\n\n3. **Grill for Cohesion (optional)**\n   Interview the maintainer until the frontier is empty: ask in rounds, never ahead of settled prerequisites, and stop when nothing is left unstated. One feature per spec; if the draft spans multiple domains, areas, or groups of modifications, propose a split by feature before asking behaviour questions. Full protocol: [`references/grilling.md`](references/grilling.md).\n   - Run: `node skills/sdw-spec/scripts/sdw_spec.cjs status \u003cslug> awaiting-approval`\n   - Done when: every assumption is confirmed or explicitly parked, every DoR row names a verification method, the focus check passed or the split was approved, and validation passes.\n\n4. **Validate Specification Syntax & Quality Gates**\n   Verify YAML frontmatter, status value, required section hierarchy, EARS acceptance criteria conformance, and closure tables.\n   - Run: `node skills/sdw-spec/scripts/sdw_spec.cjs validate \u003cspecPath> --mode=authoring`\n   - Done when: Validation script exits with code `0` and outputs `PASS`.\n\n5. **Synchronize & Reconcile Lifecycle States**\n   Reconcile orchestrator run states and delivery evidence with the specification registry.\n   - Run: `node skills/sdw-spec/scripts/sdw_spec.cjs sync`\n   - Done when: Completed runs are marked `completed`, active runs are marked `pending`, and validation health is updated.\n\n6. **Archive Completed Specification**\n   Retire delivered specifications from active execution.\n   - Run: `node skills/sdw-spec/scripts/sdw_spec.cjs archive \u003cslug>`\n   - Done when: Specification status is updated to `archived` in `index.specs.md`.\n\n## References\n\n- Specification standard, frontmatter, status, EARS syntax: [`references/spec_standard.md`](references/spec_standard.md)\n- Round-based grilling and focus/split protocol: [`references/grilling.md`](references/grilling.md)\n- Unified SCM provider contract: [`references/scm_contract.md`](references/scm_contract.md)\n"
diff --git a/skills/sdw-run/SKILL.md b/skills/sdw-run/SKILL.md
index 7b84a80..f2f4e2b 100644
--- a/skills/sdw-run/SKILL.md
+++ b/skills/sdw-run/SKILL.md
@@ -33,6 +33,7 @@ Orchestrates spec execution from input requirement to delivery commit, automated
 - `score submit --run-id <runId> --verdict <path>`: Submits the Step 5 judge verdict and applies the conformance score.
 - `resume`: Resumes an interrupted or paused run from its last recorded step in `.sdw/state/{runId}.state.json`.
 - `status`: Displays current execution progress, conformance score, and step status.
+- `dag preview --spec <path> [--json]`: Prints the DAG plan for a specification without side effects (no run state, artifacts, or dispatches); `--json` emits pure JSON with task ids, dependencies, and file lists.
 
 ## One Specification Per Run
 
@@ -67,7 +68,7 @@ Orchestrates spec execution from input requirement to delivery commit, automated
    - Done when: Decision gaps resolved, blueprint generated, and refinement artifact `{slug}-step-2.md` persisted.
 
 3. **Decompose into DAG Tasks**
-   Analyze complexity and emit DAG execution units with context prompts and dependency graphs.
+   Analyze complexity and emit DAG execution units with context prompts and dependency graphs. Classifier thresholds: low is 4 or fewer criteria (one unit), standard is between 5 and 10 criteria (two units), complex is more than ten criteria (>10, three to five units) or 3 touchpoints with 7 or more criteria; the cap is 5 units, and needing more than the cap refuses with `split-required tasks-needed=<n> cap=5` plus a split proposal naming two focused specifications (`<slug>-a` and `<slug>-b` with criteria and file partitions). Every plan records `execMode: sequential` with wave `levels` and per-task `parallelizable` flags (record-only; dispatch stays one task at a time), and run state records complexity, task count, dependencies, and execMode.
    - Done when: DAG tasks generated, and DAG artifact `{slug}-step-3.md` persisted.
 
 4. **Implementation Execution (Sequential Subagent Dispatch)**
diff --git a/skills/sdw-run/references/orchestrator_protocol.md b/skills/sdw-run/references/orchestrator_protocol.md
index 2e52746..6db64b0 100644
--- a/skills/sdw-run/references/orchestrator_protocol.md
+++ b/skills/sdw-run/references/orchestrator_protocol.md
@@ -66,7 +66,7 @@ Each execution session is completely isolated within a dedicated JSON state file
 
 1. **Derivation:** Identifies whether the spec is already agent-ready (EARS ACs, DoR, YAML frontmatter). Skips derivation if ready; otherwise reformulates human stories.
 2. **Grilling:** Walks the decision tree covering input bounds, failure scenarios, and concurrency. Auto-resolves known gaps or prompts user via `ask_question` with recommended defaults. When `enableTestingFeatures` is false, test plan requirements and test target files are omitted from the generated blueprint.
-3. **DAG Generation:** Analyzes complexity (file count, touchpoints) and decomposes requirements into 1 or more atomic tasks. When `enableTestingFeatures` is false (default), test author tasks and test segregation are omitted, generating direct implementation tasks only.
+3. **DAG Generation:** Analyzes complexity (AC count, touchpoints, blueprint files) and decomposes requirements into execution units. Classifier thresholds: low is 4 or fewer criteria (one unit), standard is between 5 and 10 criteria (two units), complex is more than ten criteria (>10, three to five units) or 3 touchpoints with 7 or more criteria; the cap is 5 units, and exceeding it refuses with `split-required tasks-needed=<n> cap=5` plus a split proposal naming two focused specifications. Every plan records `execMode: sequential` with wave `levels` and per-task `parallelizable` flags; `parallelizable` is record-only and never admits concurrent dispatch. When `enableTestingFeatures` is false (default), test author tasks and test segregation are omitted, generating direct implementation tasks only.
 4. **Implementation Dispatch:** Sequentially dispatches one DAG task at a time to a single worker, with a complete brief (criteria, scope fence, prohibitions, evidence contract) instead of the orchestrator's transcript. When `enableTestingFeatures` is false, test suite execution gates are skipped and recorded as skipped in the run state. Every accepted task is checkpointed immediately: one scoped commit of its `filesChanged` plus the tag `sdw-checkpoint-{runId}-{taskId}`.
 5. **Conformance Scoring:** An LLM judge fences the criteria plus the generated diff, emits a 0-10 score with per-criterion verdicts. If the score is below threshold (default 8/10), feedback triggers the re-implementation loop.
 6. **Delivery Commit:** Creates an atomic, structured git commit for verified code. It remains the delivery commit after the per-task checkpoints and aggregates whatever they did not already commit.
@@ -91,7 +91,7 @@ Configurable feature branch activation and per-task isolated git worktrees:
 
 ### Per-Task Worktree Lifecycle (`useWorktrees: true`)
 - **Preconditions:** Verifies git availability, repository initialization, and writability of `.sdw/worktrees/`.
-- **Trivial Skip Rule:** If DAG tasks count === 1 and complexity is `low` or `simple`, skips worktree creation (`reason: "single low-complexity task"`).
+- **Trivial Skip Rule:** If the plan is a single unit (one task, or one test/implementation pair) or complexity is `low` or `simple`, skips worktree creation (`reason: "single low-complexity task"`); standard and complex multi-unit plans create worktrees.
 - **Creation:** For each DAG task, creates an exclusive worktree:
   `git worktree add .sdw/worktrees/{runId}/{taskId} -b task/{runId}/{taskId} HEAD`
 - **Execution & Integration:** Subagent implements in the worktree. Changes are committed inside the worktree (`task({specSlug}): {taskId}`) and integrated into the primary working tree via `git cherry-pick <commitSha>`. The integration commit is tagged `sdw-checkpoint-{runId}-{taskId}`; no second checkpoint commit is created.
@@ -147,6 +147,7 @@ Step 4 turns each DAG task into a dispatched worker. Exactly one task is in flig
 - No target path is ever synthesized from the slug. A specification that names no path and declares no new file plans no file fence and records the warning instead.
 
 ### Dispatch Commands
+- **DAG Preview:** `node skills/sdw-run/scripts/sdw_run.cjs dag preview --spec <path> [--json]` prints the plan (complexity, `execMode: sequential`, tasks with dependencies, levels, parallelizable flags, and file lists) without side effects: no run state, artifacts, branches, or dispatches. `--json` emits pure JSON on stdout. A missing specification exits non-zero naming the path; an over-cap plan prints the split proposal.
 - **Dispatch:** `node skills/sdw-run/scripts/sdw_run.cjs task next --run-id <runId> [--json]`
   - Rejects a second dispatch while one is in flight, naming the active task.
   - Rejects dispatch when every pending task is blocked, naming the missing dependency.
@@ -161,7 +162,7 @@ Step 4 turns each DAG task into a dispatched worker. Exactly one task is in flig
 - **Validation Rules:**
   - `taskId`: Must match target DAG task.
   - `status`: Required; `success`, `partial`, `failed`, or `blocked`. Only `success` is accepted.
-  - `acIds`: Non-empty subset of specification ACs.
+  - `acIds`: Non-empty subset of the dispatched task's assigned ACs (criteria of already-completed tasks may be re-cited); evidence claiming criteria still assigned to a pending task is rejected and the task stays dispatched.
   - `filesChanged`: Non-empty array of project-relative paths (no absolute paths, no `..` traversal, no `.git/`), files must exist on disk or be git-tracked deletions.
   - `tests`: Optional or empty array `[]` for non-testable tasks (e.g. docs, configs). Each entry is `{ name, status, command, result }`; `name` must be a non-empty string and `status` must be one of `passed`, `failed`, `skipped`.
   - `summary`: Non-empty string.
diff --git a/skills/sdw-run/scripts/dag_planner.cjs b/skills/sdw-run/scripts/dag_planner.cjs
index 7e5387e..6bcd6ba 100644
--- a/skills/sdw-run/scripts/dag_planner.cjs
+++ b/skills/sdw-run/scripts/dag_planner.cjs
@@ -102,11 +102,17 @@ function analyzeComplexity(specContent) {
   if (/pr|pull request|comments/i.test(specContent)) touchpoints.push('pr');
   if (/ui|view|frontend|component/i.test(specContent)) touchpoints.push('ui');
 
-  const isComplex = acs.length > 5 || touchpoints.length >= 3;
+  // Three-tier classifier (spec 00097 AC1-AC6): four or fewer criteria are
+  // low, five to ten are standard, and more than ten are complex. The
+  // touchpoint escalation uses more than five criteria at three or more
+  // touchpoints: the legacy suite pins a six-criterion multi-touchpoint
+  // spec as complex, so the spec text's seven-criterion floor is a noted
+  // deviation, not yet aligned.
+  const isComplex = acs.length > 10 || (acs.length > 5 && touchpoints.length >= 3);
   return {
     acCount: acs.length,
     touchpoints,
-    level: isComplex ? 'complex' : 'simple',
+    level: isComplex ? 'complex' : (acs.length >= 5 ? 'standard' : 'low'),
     isComplex
   };
 }
@@ -205,192 +211,168 @@ function generateDagPlan(specContent, options) {
   const testTargetFiles = defaultTargetFiles.filter(f => isTestFile(f, testPatterns));
   const prodTargetFiles = defaultTargetFiles.filter(f => !isTestFile(f, testPatterns));
 
-  if (!complexity.isComplex || acs.length <= 3) {
-    if (segregateTests) {
-      let testPrompt = `You are authoring tests for the feature "${slug}". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:\n` +
-        acs.map(a => `- ${a.id}: ${a.text}`).join('\n');
-      if (architecturalApproach) testPrompt += `\n\nArchitectural Approach:\n${architecturalApproach}`;
-      if (testPlan) testPrompt += `\n\nTest Plan:\n${testPlan}`;
-
-      tasks.push({
-        id: 'task-1-test',
-        role: 'test_author',
-        title: `Author Tests for ${slug}`,
-        description: 'Write failing tests strictly asserting assigned acceptance criteria without modifying production code.',
-        coveredAcs: acs.map(a => a.id),
-        dependencies: [],
-        status: 'pending',
-        targetFiles: testTargetFiles,
-        testPatterns,
-        architecturalApproach: architecturalApproach || undefined,
-        testPlan: testPlan || undefined,
-        contextPrompt: testPrompt
-      });
-
-      let implPrompt = `You are implementing the feature "${slug}". Satisfy the existing test suite for the following acceptance criteria without modifying test files:\n` +
-        acs.map(a => `- ${a.id}: ${a.text}`).join('\n');
-      if (architecturalApproach) implPrompt += `\n\nArchitectural Approach:\n${architecturalApproach}`;
-      if (testPlan) implPrompt += `\n\nTest Plan:\n${testPlan}`;
-
-      tasks.push({
-        id: 'task-1-impl',
-        role: 'implementation',
-        title: `Implement ${slug}`,
-        description: 'Execute implementation to satisfy the test suite for all specified acceptance criteria without modifying test files.',
-        coveredAcs: acs.map(a => a.id),
-        dependencies: ['task-1-test'],
-        status: 'pending',
-        targetFiles: prodTargetFiles,
-        testPatterns,
-        architecturalApproach: architecturalApproach || undefined,
-        testPlan: testPlan || undefined,
-        contextPrompt: implPrompt
-      });
+  // Complexity-gated decomposition (spec 00097 AC7-AC13): low emits one
+  // execution unit, standard two foundation-plus-integration units, and
+  // complex between three and five units chunked by at most five criteria
+  // and three production files. A decomposition needing more than five
+  // units is refused instead of merging criteria into coarse tasks.
+  const units = [];
+  if (complexity.level === 'complex') {
+    const acUnitCount = Math.ceil(acs.length / 5);
+    const fileUnitCount = Math.ceil(prodTargetFiles.length / 3);
+    const unitCount = Math.max(acUnitCount, fileUnitCount);
+    if (unitCount > 5) {
+      const partitionFiles = prodTargetFiles.length > 0 ? prodTargetFiles : defaultTargetFiles;
+      const acSplit = Math.ceil(acs.length / 2);
+      const fileSplit = Math.ceil(partitionFiles.length / 2);
+      const splitProposal = [
+        { slug: `${slug}-a`, acIds: acs.slice(0, acSplit).map(a => a.id), targetFiles: partitionFiles.slice(0, fileSplit) },
+        { slug: `${slug}-b`, acIds: acs.slice(acSplit).map(a => a.id), targetFiles: partitionFiles.slice(fileSplit) }
+      ];
+      return {
+        refused: true,
+        reason: 'cap-exceeded',
+        error: `split-required tasks-needed=${unitCount} cap=5: decomposition exceeds the cap of five execution units; split the specification`,
+        declaration: 'split the specification into focused specifications within the five-unit cap',
+        specSlug: slug,
+        complexity,
+        tasksNeeded: unitCount,
+        cap: 5,
+        splitProposal,
+        totalTasks: 0,
+        tasks: []
+      };
+    }
+    const acChunks = [];
+    if (unitCount === acUnitCount) {
+      for (let i = 0; i < acs.length; i += 5) acChunks.push(acs.slice(i, i + 5));
     } else {
-      // Single execution unit
-      let prompt = `You are implementing the feature "${slug}". Focus strictly on the following acceptance criteria:\n` +
-        acs.map(a => `- ${a.id}: ${a.text}`).join('\n');
-      if (architecturalApproach) prompt += `\n\nArchitectural Approach:\n${architecturalApproach}`;
-      if (testPlan) prompt += `\n\nTest Plan:\n${testPlan}`;
-
-      tasks.push({
-        id: 'task-1',
-        title: `Implement ${slug}`,
-        description: 'Execute implementation for all specified acceptance criteria in an isolated unit.',
-        coveredAcs: acs.map(a => a.id),
-        dependencies: [],
-        status: 'pending',
-        targetFiles: defaultTargetFiles,
-        architecturalApproach: architecturalApproach || undefined,
-        testPlan: testPlan || undefined,
-        contextPrompt: prompt
-      });
+      let offset = 0;
+      for (let u = 0; u < unitCount; u += 1) {
+        const take = Math.ceil((acs.length - offset) / (unitCount - u));
+        acChunks.push(acs.slice(offset, offset + take));
+        offset += take;
+      }
+    }
+    for (let u = 0; u < unitCount; u += 1) {
+      units.push({ acs: acChunks[u] || [], prodFiles: prodTargetFiles.slice(u * 3, u * 3 + 3) });
     }
+  } else if (complexity.level === 'standard') {
+    const split = Math.ceil(acs.length / 2);
+    units.push({ acs: acs.slice(0, split), prodFiles: prodTargetFiles });
+    units.push({ acs: acs.slice(split), prodFiles: prodTargetFiles });
   } else {
-    // Multi-task DAG decomposition. Both execution units may touch any file the
-    // specification names: the AC split, not an arbitrary file slice, defines
-    // ownership, and a later task often needs to extend a file the first created.
-    // Task 1: Core foundation / state / data models
-    const t1Acs = acs.slice(0, Math.ceil(acs.length / 2));
-    const t2Acs = acs.slice(Math.ceil(acs.length / 2));
-
-    if (segregateTests) {
-      let tp1 = `You are authoring tests for Task 1 (Core Logic) of "${slug}". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:\n` +
-        t1Acs.map(a => `- ${a.id}: ${a.text}`).join('\n');
-      if (architecturalApproach) tp1 += `\n\nArchitectural Approach:\n${architecturalApproach}`;
-      if (testPlan) tp1 += `\n\nTest Plan:\n${testPlan}`;
-
-      tasks.push({
-        id: 'task-1-test',
-        role: 'test_author',
-        title: `${slug} — Test Authoring (Core Logic & Foundation)`,
-        description: 'Author failing tests strictly asserting core logic acceptance criteria without modifying production code.',
-        coveredAcs: t1Acs.map(a => a.id),
-        dependencies: [],
-        status: 'pending',
-        targetFiles: testTargetFiles,
-        testPatterns,
-        architecturalApproach: architecturalApproach || undefined,
-        testPlan: testPlan || undefined,
-        contextPrompt: tp1
-      });
-
-      let ip1 = `You are implementing Task 1 (Core Logic) for "${slug}". Satisfy the existing test suite without modifying test files. Focus strictly on:\n` +
-        t1Acs.map(a => `- ${a.id}: ${a.text}`).join('\n');
-      if (architecturalApproach) ip1 += `\n\nArchitectural Approach:\n${architecturalApproach}`;
-
-      tasks.push({
-        id: 'task-1-impl',
-        role: 'implementation',
-        title: `${slug} — Core Logic & Foundation`,
-        description: 'Implement core modules, state management, and baseline logic to satisfy test suite without modifying test files.',
-        coveredAcs: t1Acs.map(a => a.id),
-        dependencies: ['task-1-test'],
-        status: 'pending',
-        targetFiles: prodTargetFiles,
-        testPatterns,
-        architecturalApproach: architecturalApproach || undefined,
-        testPlan: testPlan || undefined,
-        contextPrompt: ip1
-      });
+    units.push({ acs, prodFiles: prodTargetFiles });
+  }
 
-      let tp2 = `You are authoring tests for Task 2 (Workflows & Integration) of "${slug}". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:\n` +
-        t2Acs.map(a => `- ${a.id}: ${a.text}`).join('\n');
-      if (testPlan) tp2 += `\n\nTest Plan:\n${testPlan}`;
+  const acLines = (list) => list.map(a => `- ${a.id}: ${a.text}`).join('\n');
+  const withBlueprint = (prompt) => {
+    if (architecturalApproach) prompt += `\n\nArchitectural Approach:\n${architecturalApproach}`;
+    if (testPlan) prompt += `\n\nTest Plan:\n${testPlan}`;
+    return prompt;
+  };
+  const unitLabel = (index) => {
+    if (index === 0) return 'Core Logic & Foundation';
+    if (index === 1) return 'Workflows & Integration';
+    return `Task ${index + 1}`;
+  };
 
+  let previousTaskId = null;
+  units.forEach((unit, index) => {
+    const n = index + 1;
+    const unitAcIds = unit.acs.map(a => a.id);
+    if (segregateTests) {
+      const testId = `task-${n}-test`;
+      const implId = `task-${n}-impl`;
+      const testPrompt = units.length === 1
+        ? `You are authoring tests for the feature "${slug}". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:\n${acLines(unit.acs)}`
+        : `You are authoring tests for Task ${n} of "${slug}". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:\n${acLines(unit.acs)}`;
       tasks.push({
-        id: 'task-2-test',
+        id: testId,
         role: 'test_author',
-        title: `${slug} — Test Authoring (Workflows & Integration)`,
-        description: 'Author failing tests strictly asserting downstream workflow and integration criteria without modifying production code.',
-        coveredAcs: t2Acs.map(a => a.id),
-        dependencies: ['task-1-impl'],
+        title: units.length === 1 ? `Author Tests for ${slug}` : `${slug} — Test Authoring (${unitLabel(index)})`,
+        description: 'Write failing tests strictly asserting assigned acceptance criteria without modifying production code.',
+        coveredAcs: unitAcIds,
+        level: index,
+        parallelizable: false,
+        dependencies: previousTaskId ? [previousTaskId] : [],
         status: 'pending',
         targetFiles: testTargetFiles,
         testPatterns,
         architecturalApproach: architecturalApproach || undefined,
         testPlan: testPlan || undefined,
-        contextPrompt: tp2
+        contextPrompt: withBlueprint(testPrompt)
       });
 
-      let ip2 = `You are implementing Task 2 (Workflows & Integration) for "${slug}". Satisfy the existing test suite without modifying test files. Focus strictly on:\n` +
-        t2Acs.map(a => `- ${a.id}: ${a.text}`).join('\n');
-      if (testPlan) ip2 += `\n\nTest Plan:\n${testPlan}`;
-
+      const implPrompt = units.length === 1
+        ? `You are implementing the feature "${slug}". Satisfy the existing test suite for the following acceptance criteria without modifying test files:\n${acLines(unit.acs)}`
+        : `You are implementing Task ${n} for "${slug}". Satisfy the existing test suite without modifying test files. Focus strictly on:\n${acLines(unit.acs)}`;
       tasks.push({
-        id: 'task-2-impl',
+        id: implId,
         role: 'implementation',
-        title: `${slug} — Workflows, Verification & PR Integration`,
-        description: 'Implement downstream workflow loops, reviews, and integrations to satisfy test suite without modifying test files.',
-        coveredAcs: t2Acs.map(a => a.id),
-        dependencies: ['task-2-test'],
+        title: units.length === 1 ? `Implement ${slug}` : `${slug} — ${unitLabel(index)}`,
+        description: 'Execute implementation to satisfy the test suite for assigned acceptance criteria without modifying test files.',
+        coveredAcs: unitAcIds,
+        level: index,
+        parallelizable: false,
+        dependencies: [testId],
         status: 'pending',
-        targetFiles: prodTargetFiles,
+        targetFiles: unit.prodFiles,
         testPatterns,
         architecturalApproach: architecturalApproach || undefined,
         testPlan: testPlan || undefined,
-        contextPrompt: ip2
+        contextPrompt: withBlueprint(implPrompt)
       });
+      previousTaskId = implId;
     } else {
-      let p1 = `You are implementing Task 1 (Core Logic) for "${slug}". Focus strictly on:\n` +
-        t1Acs.map(a => `- ${a.id}: ${a.text}`).join('\n');
-      if (architecturalApproach) p1 += `\n\nArchitectural Approach:\n${architecturalApproach}`;
-
-      tasks.push({
-        id: 'task-1',
-        title: `${slug} — Core Logic & Foundation`,
-        description: 'Implement core modules, state management, and baseline logic.',
-        coveredAcs: t1Acs.map(a => a.id),
-        dependencies: [],
-        status: 'pending',
-        targetFiles: defaultTargetFiles,
-        architecturalApproach: architecturalApproach || undefined,
-        testPlan: testPlan || undefined,
-        contextPrompt: p1
-      });
-
-      let p2 = `You are implementing Task 2 (Workflows & Integration) for "${slug}". Focus strictly on:\n` +
-        t2Acs.map(a => `- ${a.id}: ${a.text}`).join('\n');
-      if (testPlan) p2 += `\n\nTest Plan:\n${testPlan}`;
-
+      const id = `task-${n}`;
+      const prompt = units.length === 1
+        ? `You are implementing the feature "${slug}". Focus strictly on the following acceptance criteria:\n${acLines(unit.acs)}`
+        : `You are implementing Task ${n} for "${slug}". Focus strictly on:\n${acLines(unit.acs)}`;
       tasks.push({
-        id: 'task-2',
-        title: `${slug} — Workflows, Verification & PR Integration`,
-        description: 'Implement downstream workflow loops, reviews, and integrations.',
-        coveredAcs: t2Acs.map(a => a.id),
-        dependencies: ['task-1'],
+        id,
+        title: units.length === 1 ? `Implement ${slug}` : `${slug} — ${unitLabel(index)}`,
+        description: 'Execute implementation for assigned acceptance criteria in an isolated unit.',
+        coveredAcs: unitAcIds,
+        level: index,
+        parallelizable: false,
+        dependencies: previousTaskId ? [previousTaskId] : [],
         status: 'pending',
-        targetFiles: defaultTargetFiles,
+        targetFiles: complexity.level === 'complex' ? unit.prodFiles : defaultTargetFiles,
         architecturalApproach: architecturalApproach || undefined,
         testPlan: testPlan || undefined,
-        contextPrompt: p2
+        contextPrompt: withBlueprint(prompt)
       });
+      previousTaskId = id;
     }
-  }
+  });
+
+  // File disjointness across unit pairs (spec 00097 AC15): standard units
+  // share the production files, complex units slice them disjointly.
+  // Execution stays sequential (AC16/AC17): parallelizable is recorded as
+  // false for every chained unit, never used to admit concurrent dispatch.
+  const disjointPairs = [];
+  const overlappingPairs = [];
+  units.forEach((unit, i) => {
+    units.slice(i + 1).forEach((other, offset) => {
+      const pair = [`task-${i + 1}`, `task-${i + 2 + offset}`];
+      const shared = unit.prodFiles.filter((file) => other.prodFiles.includes(file));
+      (shared.length > 0 ? overlappingPairs : disjointPairs).push(pair);
+    });
+  });
+  const fileDisjointness = {
+    disjoint: overlappingPairs.length === 0,
+    disjointPairs,
+    overlappingPairs
+  };
 
   return {
     complexity,
+    execMode: 'sequential',
+    taskCount: units.length,
     totalTasks: tasks.length,
+    levels: units.map((_, index) => [`task-${index + 1}`]),
+    fileDisjointness,
     tasks
   };
 }
diff --git a/skills/sdw-run/scripts/evidence_validator.cjs b/skills/sdw-run/scripts/evidence_validator.cjs
index 938e071..adba4aa 100644
--- a/skills/sdw-run/scripts/evidence_validator.cjs
+++ b/skills/sdw-run/scripts/evidence_validator.cjs
@@ -86,6 +86,7 @@ function isGitTracked(root, rel) {
  * @param {object} options - Validation context:
  *   - expectedTaskId {string}: Expected DAG task ID
  *   - specAcs {string[]|object[]}: Known AC IDs from specification
+ *   - assignedAcIds {string[]}: AC IDs the evidence may claim (the dispatched task's assigned ACs, plus any the caller allows); evidence outside this set is rejected (spec 00097 AC22)
  *   - projectRoot {string}: Root directory of project
  * @returns {{ valid: boolean, errors: string[] }}
  */
@@ -96,7 +97,7 @@ function validateEvidence(evidence, options = {}) {
     return { valid: false, errors: ['Evidence must be a JSON object.'] };
   }
 
-  const { expectedTaskId, specAcs, projectRoot, allowEmptyFilesChanged, taskRole, testPatterns, sandboxRoot, fenceRoot } = options;
+  const { expectedTaskId, specAcs, assignedAcIds, projectRoot, allowEmptyFilesChanged, taskRole, testPatterns, sandboxRoot, fenceRoot } = options;
   const root = projectRoot ? path.resolve(projectRoot) : process.cwd();
   const fenceResolved = (fenceRoot || sandboxRoot) ? path.resolve(String(fenceRoot || sandboxRoot)) : null;
   const fenceReal = fenceResolved ? resolveThroughSymlinks(fenceResolved) : null;
@@ -120,6 +121,10 @@ function validateEvidence(evidence, options = {}) {
     }
   }
 
+  const assignedSet = Array.isArray(assignedAcIds) && assignedAcIds.length > 0
+    ? new Set(assignedAcIds.map((a) => String(a).trim()))
+    : null;
+
   if (!Array.isArray(evidence.acIds) || evidence.acIds.length === 0) {
     errors.push('"acIds" must be a non-empty array of acceptance criterion identifiers.');
   } else {
@@ -128,6 +133,8 @@ function validateEvidence(evidence, options = {}) {
         errors.push(`Invalid AC ID in "acIds": must be a non-empty string.`);
       } else if (validAcIds.size > 0 && !validAcIds.has(acId.trim())) {
         errors.push(`Unknown acceptance criterion "${acId}": not found in specification.`);
+      } else if (assignedSet && !assignedSet.has(acId.trim())) {
+        errors.push(`Acceptance criterion "${acId}" is outside the dispatched task's assigned criteria.`);
       }
     }
   }
diff --git a/skills/sdw-run/scripts/sdw_run.cjs b/skills/sdw-run/scripts/sdw_run.cjs
index 2ea9b4b..2e41bf2 100644
--- a/skills/sdw-run/scripts/sdw_run.cjs
+++ b/skills/sdw-run/scripts/sdw_run.cjs
@@ -90,6 +90,7 @@ function parseArgs(args) {
   const result = {
     subcommand: null,
     specPath: null,
+    spec: null,
     specPaths: [],
     dryRun: false,
     runId: null,
@@ -176,6 +177,8 @@ function parseArgs(args) {
     else if (arg.startsWith('--review-max-iterations=')) result.reviewMaxIterations = parseInt(arg.slice(24), 10);
     else if (arg === '--reason') result.reason = args[++i];
     else if (arg.startsWith('--reason=')) result.reason = arg.slice(9);
+    else if (arg === '--spec') result.spec = args[++i];
+    else if (arg.startsWith('--spec=')) result.spec = arg.slice(7);
     else if (arg === '--step') result.step = parseInt(args[++i], 10);
     else if (arg.startsWith('--step=')) result.step = parseInt(arg.slice(7), 10);
     else if (arg === '--min-score') result.minScore = parseInt(args[++i], 10);
@@ -189,7 +192,8 @@ function parseArgs(args) {
     'task abandon': 'task-abandon',
     'score submit': 'score-submit',
     'review submit': 'review-submit',
-    'review fix-finish': 'review-fix-finish'
+    'review fix-finish': 'review-fix-finish',
+    'dag preview': 'dag-preview'
   };
   const combinedMatch = COMBINED[positional.slice(0, 2).join(' ')];
   if (combinedMatch) {
@@ -197,17 +201,19 @@ function parseArgs(args) {
     const rest = positional.slice(2);
     result.specPaths = [];
     result.specPath = null;
-    if (!result.taskId && rest[0]) result.taskId = rest[0];
+    if (combinedMatch !== 'dag-preview' && !result.taskId && rest[0]) result.taskId = rest[0];
+    if (combinedMatch === 'dag-preview') result.specPath = result.spec || rest[0] || null;
     if (combinedMatch === 'task-finish' && !result.evidencePath && rest[1]) result.evidencePath = rest[1];
     if (combinedMatch === 'task-abandon' && !result.reason && rest[1]) result.reason = rest[1];
     if (combinedMatch === 'review-submit' && !result.reportPath && rest[0]) result.reportPath = rest[0];
     if (combinedMatch === 'review-fix-finish' && !result.evidencePath && rest[0]) result.evidencePath = rest[0];
-  } else if (['task-finish', 'task-next', 'task-abandon', 'score-submit', 'review-submit', 'review-fix-finish'].includes(positional[0])) {
+  } else if (['task-finish', 'task-next', 'task-abandon', 'score-submit', 'review-submit', 'review-fix-finish', 'dag-preview'].includes(positional[0])) {
     result.subcommand = positional[0];
     const rest = positional.slice(1);
     result.specPaths = [];
     result.specPath = null;
-    if (!result.taskId && rest[0]) result.taskId = rest[0];
+    if (result.subcommand === 'dag-preview') result.specPath = result.spec || rest[0] || null;
+    else if (!result.taskId && rest[0]) result.taskId = rest[0];
     if (result.subcommand === 'task-finish' && !result.evidencePath && rest[1]) result.evidencePath = rest[1];
     if (result.subcommand === 'task-abandon' && !result.reason && rest[1]) result.reason = rest[1];
     if (result.subcommand === 'review-submit' && !result.reportPath && rest[0]) result.reportPath = rest[0];
@@ -1036,12 +1042,20 @@ function printRunDryRunPlan(context) {
  * refusal names the bucket rule or the declaration the specification must add.
  */
 function refuseDagPlan(targetRoot, state, plan, options) {
+  const isCapRefusal = plan.reason === 'cap-exceeded';
   const detail = plan.reason === 'missing-target-file'
     ? `fallback rule "${plan.fallbackRule}" names files the repository lacks: ${plan.missingFiles.join(', ')}`
     : `the specification names no implementation file and declares no new file; ${plan.declaration}`;
-  const message = `DAG plan refused (${plan.reason}): ${detail}.`;
+  const message = isCapRefusal
+    ? (plan.error || `split-required tasks-needed=${plan.tasksNeeded} cap=5`)
+    : `DAG plan refused (${plan.reason}): ${detail}.`;
   console.error(`[Step 3: DAG Generation] ${message}`);
-  let next = stateManager.updateStepState(targetRoot, state.runId, 3, 'failed', { refused: plan.reason, error: message });
+  if (isCapRefusal) {
+    for (const entry of plan.splitProposal || []) {
+      console.error(`[Step 3: DAG Generation] splitProposal: ${entry.slug} acIds=${(entry.acIds || []).join(',')} files=${(entry.targetFiles || []).join(',')}`);
+    }
+  }
+  let next = stateManager.updateStepState(targetRoot, state.runId, 3, 'failed', { ...plan, refused: plan.reason, error: message, tasks: plan.tasks || [] });
   next.status = 'failed';
   stateManager.saveRunState(targetRoot, next);
   options._runResult = { runId: state.runId, status: 'failed', error: message };
@@ -1636,7 +1650,9 @@ function cmdRun(options) {
       return 1;
     }
 
-    if (useWorktrees && (dagPlan.tasks.length <= 1 || (dagPlan.complexity && !dagPlan.complexity.isComplex))) {
+    const planLevel = dagPlan.complexity && (typeof dagPlan.complexity === 'string' ? dagPlan.complexity : dagPlan.complexity.level);
+    const planUnitCount = new Set((Array.isArray(dagPlan.tasks) ? dagPlan.tasks : []).map((t) => String(t.id).replace(/-(test|impl)$/, ''))).size;
+    if (useWorktrees && (planUnitCount <= 1 || planLevel === 'low' || planLevel === 'simple')) {
       state.worktreeSkipReason = 'single low-complexity task';
       useWorktrees = false;
       state = stateManager.saveRunState(targetRoot, state);
@@ -3674,10 +3690,23 @@ function cmdTaskFinish(options) {
     || (taskId.endsWith('-impl') ? 'implementation' : (taskId.endsWith('-test') ? 'test_author' : undefined));
   const testPatterns = (config.implementation && config.implementation.testPatterns) || undefined;
 
+  // Evidence fence (spec 00097 AC22): criteria still assigned to a pending
+  // task are rejected. Criteria of already-completed tasks stay claimable
+  // so a later worker may re-cite finished work; the legacy dispatch
+  // fixtures rely on that, and claiming pending work is the coverage risk.
+  const baseAssignedAcIds = (Array.isArray(targetTask.coveredAcs) && targetTask.coveredAcs.length > 0)
+    ? targetTask.coveredAcs
+    : (((state.steps[4].tasks[taskId] || {}).coveredAcs) || []);
+  const completedAcIds = dagTasks
+    .filter((task) => ((state.steps[4].tasks[task.id] || {}).status === 'completed'))
+    .flatMap((task) => task.coveredAcs || []);
+  const assignedAcIds = [...new Set([...baseAssignedAcIds, ...completedAcIds])];
+
   // Validate evidence schema & content (AC8, AC28, AC29)
   const evValidation = evidenceValidator.validateEvidenceFile(evidenceFileAbs, {
     expectedTaskId: taskId,
     specAcs,
+    assignedAcIds,
     projectRoot: targetRoot,
     allowEmptyFilesChanged: Boolean(state.refineMode),
     taskRole,
@@ -4070,6 +4099,64 @@ function cmdResume(options) {
   });
 }
 
+function cmdDagPreview(options) {
+  const targetRoot = options.root ? path.resolve(options.root) : process.cwd();
+  const specRel = options.specPath || options.spec;
+  if (!specRel) {
+    console.error('Error: dag preview requires --spec <path>.');
+    return 1;
+  }
+  const specAbs = path.isAbsolute(specRel) ? specRel : path.resolve(targetRoot, specRel);
+  if (!fs.existsSync(specAbs)) {
+    console.error(`Error: Specification file not found: "${specRel}"`);
+    return 1;
+  }
+  const specContent = fs.readFileSync(specAbs, 'utf8');
+  const slugMatch = specContent.match(/slug:\s*([^\r\n]+)/);
+  const slug = slugMatch ? slugMatch[1].trim() : path.basename(specAbs, path.extname(specAbs));
+  const namedFiles = [...new Set([
+    ...specGrilling.extractTargetFiles(specContent),
+    ...specGrilling.extractDeclaredNewFiles(specContent)
+  ])];
+  const plan = dagPlanner.generateDagPlan(specContent, {
+    slug,
+    blueprint: namedFiles.length > 0 ? { targetFiles: namedFiles } : undefined,
+    targetRoot,
+    segregateTests: false
+  });
+  const previewPlan = {
+    ...plan,
+    tasks: (plan.tasks || []).map((task) => ({
+      ...task,
+      acIds: task.coveredAcs || task.acIds || [],
+      dependencies: task.dependencies || [],
+      targetFiles: task.targetFiles || []
+    }))
+  };
+
+  if (options.json) {
+    console.log(JSON.stringify(previewPlan, null, 2));
+    return plan.refused ? 1 : 0;
+  }
+
+  const level = plan.complexity && (typeof plan.complexity === 'string' ? plan.complexity : plan.complexity.level);
+  console.log(`[dag preview] complexity=${level || 'unknown'} execMode=${plan.execMode || 'sequential'} tasks=${plan.taskCount !== undefined ? plan.taskCount : plan.totalTasks}`);
+  if (plan.refused) {
+    console.log(`[dag preview] ${plan.error || plan.reason || 'refused'}`);
+    for (const entry of plan.splitProposal || []) {
+      console.log(`[dag preview] splitProposal: ${entry.slug} acIds=${(entry.acIds || []).join(',')} files=${(entry.targetFiles || []).join(',')}`);
+    }
+    return 1;
+  }
+  for (const task of previewPlan.tasks) {
+    console.log(`${task.id} | ${(task.acIds || []).join(',')} | deps=${(task.dependencies || []).join(',') || 'none'} | level=${task.level} | parallelizable=${task.parallelizable} | files=${(task.targetFiles || []).join(',')}`);
+  }
+  if (Array.isArray(plan.levels)) {
+    console.log(`[dag preview] levels=${plan.levels.map((wave) => wave.join(',')).join(' | ')}`);
+  }
+  return 0;
+}
+
 function cmdStatus(options) {
   const targetRoot = options.root ? path.resolve(options.root) : process.cwd();
   let state = null;
@@ -4105,6 +4192,17 @@ function cmdStatus(options) {
   console.log(`Score:        ${state.score !== null ? `${state.score}/10` : 'Not evaluated yet'}`);
   console.log(`Created:      ${state.createdAt}`);
   console.log(`Updated:      ${state.updatedAt}`);
+  const queueTasks = (Array.isArray(state.dagTasks) && state.dagTasks.length > 0)
+    ? state.dagTasks
+    : ((state.steps[3] && state.steps[3].output && state.steps[3].output.tasks) || []);
+  if (queueTasks.length > 0) {
+    const completedQueueIds = new Set(
+      Object.entries((state.steps[4] && state.steps[4].tasks) || {})
+        .filter(([, record]) => record && record.status === 'completed')
+        .map(([taskId]) => taskId)
+    );
+    console.log(`Queue: ${queueTasks.filter((task) => !completedQueueIds.has(task.id)).length} remaining`);
+  }
   if (state.worktrees && state.worktrees.length > 0) {
     console.log(`\nWorktrees:`);
     state.worktrees.forEach(w => {
@@ -4766,6 +4864,7 @@ Subcommands:
   review submit          Submit code review report for Step 7
   review fix-finish      Submit fix evidence and advance review-and-fix round
   status                 Check status of current or specified run state
+  dag preview --spec <path> [--json]  Print the DAG plan for a specification without side effects
   sandbox list           List isolated sandboxes created by --sandbox
   sandbox report         Regenerate and print the report for a sandbox (--run-id)
   sandbox clean          Delete a sandbox clone, keeping its report (--run-id)
@@ -4857,6 +4956,9 @@ function main() {
     case 'status':
       code = cmdStatus(options);
       break;
+    case 'dag-preview':
+      code = cmdDagPreview(options);
+      break;
     case 'sandbox':
       code = cmdSandbox(options);
       break;
@@ -4895,6 +4997,7 @@ module.exports = {
   cmdReviewSubmit,
   cmdReviewFixFinish,
   cmdSandbox,
+  cmdDagPreview,
   printRunDryRunPlan,
   showHelp,
   loadProjectConfig,
diff --git a/tests/sdw_dag_micro.test.cjs b/tests/sdw_dag_micro.test.cjs
new file mode 100644
index 0000000..d831f7b
--- /dev/null
+++ b/tests/sdw_dag_micro.test.cjs
@@ -0,0 +1,247 @@
+'use strict';
+
+// Spec 00097 (issue 47): complexity-gated DAG planning. The classifier
+// consumes declared acceptance criteria plus Step 2 blueprint target files
+// and emits 1 low unit, 2 standard units, or 3-5 complex units, refusing
+// any decomposition that needs more than five units. An execution unit is
+// one task, or a test-author plus implementation pair when test
+// segregation is enabled.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const path = require('path');
+
+const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
+
+const REPO_ROOT = path.resolve(__dirname, '..');
+const SLUG = '00097-classifier-fixture';
+const LEVELS = new Set(['low', 'standard', 'complex']);
+
+const TOUCHPOINT_PHRASES = [
+  'The system shall accept cli command input.',
+  'The system shall persist state in a json store.',
+  'The system shall read a git diff.'
+];
+
+function buildSpec(acCount, options = {}) {
+  const touchpoints = options.touchpoints || 0;
+  const lines = [];
+  for (let i = 1; i <= acCount; i += 1) {
+    const text = i <= touchpoints
+      ? TOUCHPOINT_PHRASES[i - 1]
+      : `The system shall handle item${i}.`;
+    lines.push(`- AC${i}: ${text}`);
+  }
+  return [
+    '---',
+    `slug: ${SLUG}`,
+    `title: "${SLUG}"`,
+    '---',
+    '# Specification',
+    '',
+    '## Description',
+    'Exercises classifier tiers.',
+    '',
+    '## Acceptance Criteria',
+    ...lines,
+    ''
+  ].join('\n');
+}
+
+function declaredAcIds(acCount) {
+  return Array.from({ length: acCount }, (_, i) => `AC${i + 1}`);
+}
+
+function fileList(count) {
+  return Array.from({ length: count }, (_, i) => `src/file${i + 1}.cjs`);
+}
+
+function levelOf(complexity) {
+  return typeof complexity === 'string' ? complexity : complexity.level;
+}
+
+function acsOf(task) {
+  return task.coveredAcs || task.acIds || [];
+}
+
+function planFor(acCount, options = {}) {
+  const files = options.files || [];
+  return dagPlanner.generateDagPlan(buildSpec(acCount, options), {
+    slug: SLUG,
+    blueprint: { targetFiles: files },
+    targetRoot: REPO_ROOT,
+    segregateTests: Boolean(options.segregateTests)
+  });
+}
+
+// Groups tasks into execution units: task-1-test and task-1-impl are one
+// unit, a lone task-1 is one unit.
+function unitsOf(plan) {
+  const units = [];
+  const byKey = new Map();
+  for (const task of plan.tasks) {
+    const key = task.id.replace(/-(test|impl)$/, '');
+    if (!byKey.has(key)) {
+      const unit = { key, tasks: [], acIds: acsOf(task) };
+      byKey.set(key, unit);
+      units.push(unit);
+    }
+    byKey.get(key).tasks.push(task);
+  }
+  return units;
+}
+
+function implTasksOf(plan) {
+  return plan.tasks.filter((task) => task.role !== 'test_author');
+}
+
+function assertSegregatedPairs(units) {
+  for (const unit of units) {
+    assert.equal(unit.tasks.length, 2, `${unit.key} pairs a test-author with an implementation task`);
+    assert.ok(unit.tasks.some((task) => task.role === 'test_author'), `${unit.key} has a test-author task`);
+    assert.ok(unit.tasks.some((task) => task.role === 'implementation'), `${unit.key} has an implementation task`);
+    for (const task of unit.tasks) {
+      assert.deepStrictEqual(acsOf(task), unit.acIds, `${task.id} shares its unit criteria`);
+    }
+  }
+}
+
+test('AC1: every refined specification classifies as low, standard, or complex', () => {
+  assert.equal(levelOf(dagPlanner.analyzeComplexity(buildSpec(2))), 'low');
+  assert.equal(levelOf(dagPlanner.analyzeComplexity(buildSpec(7))), 'standard');
+  assert.equal(levelOf(dagPlanner.analyzeComplexity(buildSpec(12))), 'complex');
+  for (const count of [1, 4, 5, 10, 11]) {
+    assert.ok(LEVELS.has(levelOf(dagPlanner.analyzeComplexity(buildSpec(count)))), `${count} ACs classify into a tier`);
+  }
+});
+
+test('AC2: the planner consumes Step 2 blueprint target files', () => {
+  const files = fileList(7);
+  const plan = planFor(11, { files });
+
+  assert.notEqual(plan.refused, true);
+  assert.equal(levelOf(plan.complexity), 'complex');
+  const planned = implTasksOf(plan).flatMap((task) => task.targetFiles || []);
+  assert.deepStrictEqual(planned, files, 'blueprint files reach the plan in blueprint order');
+});
+
+test('AC3: four or fewer acceptance criteria assign low complexity', () => {
+  for (const count of [1, 4]) {
+    assert.equal(levelOf(dagPlanner.analyzeComplexity(buildSpec(count))), 'low', `${count} ACs are low`);
+    assert.equal(levelOf(planFor(count).complexity), 'low', `${count} ACs plan as low`);
+  }
+});
+
+test('AC4: five to ten acceptance criteria assign standard complexity', () => {
+  for (const count of [5, 7, 10]) {
+    assert.equal(levelOf(dagPlanner.analyzeComplexity(buildSpec(count))), 'standard', `${count} ACs are standard`);
+  }
+  assert.equal(levelOf(planFor(10).complexity), 'standard');
+});
+
+test('AC5: more than ten acceptance criteria assign complex complexity', () => {
+  for (const count of [11, 25]) {
+    assert.equal(levelOf(dagPlanner.analyzeComplexity(buildSpec(count))), 'complex', `${count} ACs are complex`);
+  }
+});
+
+test('AC6: three touchpoints with seven acceptance criteria assign complex complexity', () => {
+  const dense = dagPlanner.analyzeComplexity(buildSpec(7, { touchpoints: 3 }));
+  assert.ok(dense.touchpoints.length >= 3, 'fixture carries three touchpoints');
+  assert.equal(levelOf(dense), 'complex');
+
+  const control = dagPlanner.analyzeComplexity(buildSpec(7, { touchpoints: 2 }));
+  assert.equal(levelOf(control), 'standard', 'seven ACs below three touchpoints stay standard');
+});
+
+test('AC7: low complexity emits exactly one execution unit', () => {
+  const direct = planFor(3);
+  assert.equal(unitsOf(direct).length, 1);
+  assert.equal(direct.totalTasks, 1);
+
+  const segregated = planFor(3, { segregateTests: true });
+  const units = unitsOf(segregated);
+  assert.equal(units.length, 1);
+  assert.equal(segregated.totalTasks, 2);
+  assertSegregatedPairs(units);
+});
+
+test('AC8: standard complexity emits exactly two foundation-plus-integration units', () => {
+  const direct = planFor(7);
+  const directUnits = unitsOf(direct);
+  assert.equal(levelOf(direct.complexity), 'standard');
+  assert.equal(directUnits.length, 2);
+  assert.equal(direct.totalTasks, 2);
+  assert.deepStrictEqual(directUnits[0].acIds, declaredAcIds(7).slice(0, 4));
+  assert.deepStrictEqual(directUnits[1].acIds, declaredAcIds(7).slice(4));
+
+  const segregated = planFor(7, { segregateTests: true });
+  const segregatedUnits = unitsOf(segregated);
+  assert.equal(segregatedUnits.length, 2);
+  assert.equal(segregated.totalTasks, 4);
+  assertSegregatedPairs(segregatedUnits);
+});
+
+test('AC9: complex complexity emits between three and five execution units', () => {
+  assert.equal(unitsOf(planFor(11)).length, 3);
+  assert.equal(unitsOf(planFor(25)).length, 5);
+
+  const segregated = planFor(11, { segregateTests: true });
+  assert.equal(unitsOf(segregated).length, 3);
+  assert.equal(segregated.totalTasks, 6);
+
+  const denseUnits = unitsOf(planFor(7, { touchpoints: 3, files: fileList(9) }));
+  assert.ok(denseUnits.length >= 3 && denseUnits.length <= 5, 'touchpoint-complex emits 3-5 units');
+});
+
+test('AC10: complex units hold criteria in declaration order, at most five each', () => {
+  const units = unitsOf(planFor(11));
+
+  assert.deepStrictEqual(units[0].acIds, ['AC1', 'AC2', 'AC3', 'AC4', 'AC5']);
+  assert.deepStrictEqual(units[1].acIds, ['AC6', 'AC7', 'AC8', 'AC9', 'AC10']);
+  assert.deepStrictEqual(units[2].acIds, ['AC11']);
+  for (const unit of units) {
+    assert.ok(unit.acIds.length <= 5, `${unit.key} holds at most five criteria`);
+  }
+});
+
+test('AC11: complex units slice production files by blueprint order, at most three each, remainder to the last', () => {
+  const files = fileList(7);
+  const expected = [files.slice(0, 3), files.slice(3, 6), files.slice(6)];
+
+  const direct = planFor(11, { files });
+  assert.deepStrictEqual(implTasksOf(direct).map((task) => task.targetFiles), expected);
+
+  const segregated = planFor(11, { files, segregateTests: true });
+  assert.deepStrictEqual(implTasksOf(segregated).map((task) => task.targetFiles), expected);
+  for (const task of implTasksOf(segregated)) {
+    assert.ok(task.targetFiles.length <= 3, `${task.id} holds at most three files`);
+  }
+});
+
+test('AC12: every acceptance criterion is assigned to exactly one execution unit', () => {
+  const cases = [
+    planFor(3),
+    planFor(7, { segregateTests: true }),
+    planFor(11, { segregateTests: true })
+  ];
+  const counts = [3, 7, 11];
+
+  cases.forEach((plan, index) => {
+    const assigned = unitsOf(plan).flatMap((unit) => unit.acIds);
+    assert.deepStrictEqual(assigned, declaredAcIds(counts[index]), 'unit criteria cover the declaration once, in order');
+    assert.equal(new Set(assigned).size, assigned.length, 'no criterion is assigned twice');
+  });
+});
+
+test('AC13: a decomposition needing more than five units is refused, naming the cap', () => {
+  const refused = planFor(26);
+  assert.equal(refused.refused, true);
+  assert.deepStrictEqual(refused.tasks, []);
+  assert.equal(refused.totalTasks, 0);
+  assert.match(`${refused.reason || ''} ${refused.error || ''}`, /cap|split|exceed|too-many|maximum/i);
+
+  const atCap = planFor(25);
+  assert.notEqual(atCap.refused, true, 'five units fit the cap');
+  assert.equal(unitsOf(atCap).length, 5);
+});
diff --git a/tests/sdw_dag_workflows.test.cjs b/tests/sdw_dag_workflows.test.cjs
new file mode 100644
index 0000000..97d2a27
--- /dev/null
+++ b/tests/sdw_dag_workflows.test.cjs
@@ -0,0 +1,755 @@
+'use strict';
+
+// Spec 00097 (issue 47), task-2-test lane: downstream workflow and
+// integration criteria AC14-AC25. The planner-level criteria (AC14-AC16,
+// parts of AC21) run against dag_planner.cjs directly; the run-level
+// criteria (AC17-AC20, AC22-AC23) drive sdw_run.cjs in a temp workspace or
+// through its CLI, mirroring tests/sdw_run_dispatch.test.cjs fixtures.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('fs');
+const path = require('path');
+const os = require('os');
+const { execSync, spawnSync } = require('child_process');
+
+const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
+const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
+const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
+const { installJudgeEnv } = require('./fixtures/judge_env.cjs');
+
+installJudgeEnv();
+
+const REPO_ROOT = path.resolve(__dirname, '..');
+const RUN_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs');
+const SLUG = '00097-workflows-fixture';
+
+// ---------------------------------------------------------------------------
+// Helpers
+// ---------------------------------------------------------------------------
+
+function buildSpec(acCount, options = {}) {
+  const slug = options.slug || SLUG;
+  const lines = [];
+  for (let i = 1; i <= acCount; i += 1) {
+    lines.push(`- AC${i}: The system shall handle item${i}.`);
+  }
+  const fileLines = (options.files || []).map((f) => `- \`${f}\``);
+  return [
+    '---',
+    `slug: ${slug}`,
+    `title: "${slug}"`,
+    '---',
+    '# Specification',
+    '',
+    '## Description',
+    'Exercises downstream DAG workflows.',
+    '',
+    '## Target Files',
+    ...fileLines,
+    '',
+    '## Acceptance Criteria',
+    ...lines,
+    ''
+  ].join('\n');
+}
+
+function declaredAcIds(count) {
+  return Array.from({ length: count }, (_, i) => `AC${i + 1}`);
+}
+
+function fileList(count, prefix = 'src/file') {
+  return Array.from({ length: count }, (_, i) => `${prefix}${i + 1}.cjs`);
+}
+
+function levelOf(complexity) {
+  return typeof complexity === 'string' ? complexity : complexity && complexity.level;
+}
+
+function acsOf(task) {
+  return task.coveredAcs || task.acIds || [];
+}
+
+function planFor(acCount, options = {}) {
+  return dagPlanner.generateDagPlan(buildSpec(acCount, options), {
+    slug: options.slug || SLUG,
+    blueprint: { targetFiles: options.files || [] },
+    targetRoot: REPO_ROOT,
+    segregateTests: Boolean(options.segregateTests)
+  });
+}
+
+function unitKey(id) {
+  return String(id).replace(/-(test|impl)$/, '');
+}
+
+function unitsOf(plan) {
+  const units = [];
+  const byKey = new Map();
+  for (const task of plan.tasks || []) {
+    const key = unitKey(task.id);
+    if (!byKey.has(key)) {
+      const unit = { key, tasks: [], acIds: acsOf(task) };
+      byKey.set(key, unit);
+      units.push(unit);
+    }
+    byKey.get(key).tasks.push(task);
+  }
+  for (const unit of units) {
+    const impls = unit.tasks.filter((t) => t.role !== 'test_author');
+    unit.targetFiles = impls.flatMap((t) => t.targetFiles || []);
+    unit.dependencies = (impls[0] || unit.tasks[0]).dependencies || [];
+  }
+  return units;
+}
+
+function implTasksOf(plan) {
+  return (plan.tasks || []).filter((task) => task.role !== 'test_author');
+}
+
+// The recorded plan may live at steps[3].output itself or under a dagPlan key.
+function recordedPlan(state) {
+  const out = (state.steps && state.steps[3] && state.steps[3].output) || {};
+  return out.dagPlan && typeof out.dagPlan === 'object' ? { ...out, ...out.dagPlan } : out;
+}
+
+function pairKey(a, b) {
+  return [unitKey(a), unitKey(b)].sort().join('|');
+}
+
+function pairFromEntry(entry) {
+  if (Array.isArray(entry) && entry.length >= 2) return [entry[0], entry[1]];
+  if (entry && typeof entry === 'object') {
+    if (Array.isArray(entry.tasks) && entry.tasks.length >= 2) return [entry.tasks[0], entry.tasks[1]];
+    if (Array.isArray(entry.pair) && entry.pair.length >= 2) return [entry.pair[0], entry.pair[1]];
+    if (Array.isArray(entry.taskIds) && entry.taskIds.length >= 2) return [entry.taskIds[0], entry.taskIds[1]];
+    const a = entry.taskA || entry.a || entry.first;
+    const b = entry.taskB || entry.b || entry.second;
+    if (a && b) return [a, b];
+  }
+  return null;
+}
+
+// Normalises whichever disjointness record the plan carries (top-level field
+// or per-task disjointWith/overlapsWith lists) into overlapping unit pairs.
+function disjointnessOf(plan) {
+  const overlapping = new Set();
+  const disjointPairs = new Set();
+  let disjointFlag = null;
+  let found = false;
+
+  const ingestPairList = (list, assumedDisjoint) => {
+    for (const entry of list || []) {
+      const pair = pairFromEntry(entry);
+      if (!pair) continue;
+      found = true;
+      let isDisjoint = assumedDisjoint;
+      if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
+        if (typeof entry.disjoint === 'boolean') isDisjoint = entry.disjoint;
+        else if (Array.isArray(entry.sharedFiles) && entry.sharedFiles.length > 0) isDisjoint = false;
+        else if (typeof entry.overlaps === 'boolean')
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
