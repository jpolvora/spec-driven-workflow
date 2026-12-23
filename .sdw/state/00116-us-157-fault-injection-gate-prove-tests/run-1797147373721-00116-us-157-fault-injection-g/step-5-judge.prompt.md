# Conformance judge — 00116-us-157-fault-injection-gate-prove-tests

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (9)
- AC1: The system shall cLI anchor exists with documented exit codes: `0` = all faults detected, `1` = at least one fault undetected, `2` = invalid fault or isolation failure (fail closed, no mutations).
- AC2: The system shall `--json` report carries the per-fault schema above, including `restored: true` with a hash check for every applied fault.
- AC3: The system shall faults are applied only in isolation; a test proves the working tree is byte-identical after detected, undetected, and invalid runs, including with unrelated dirty files present.
- AC4: The system shall a fault whose anchor is absent or ambiguous changes no file and exits `2`.
- AC5: The system shall an undetected fault (seeded in a fixture where tests genuinely cannot catch it) exits `1` and names the requirement as unverified in the report/console.
- AC6: The system shall at least 4 seeded faults in this repo's dogfood catalog are each proven `detected` by the existing test suite.
- AC7: The system shall `npm test` passes and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` passes.
- AC8: The system shall any new config key is synced across `.sdw/config.json`, `.sdw/config.schema.json`, the owning skill protocol, and `.sdw/directory-structure.md` in the same change.
- AC9: The system shall the implementing PR description explicitly lists what was **not** revived from spec 00018 (verifier agent, scratch-worktree lifecycle, `audit` command, ship-blocking verdicts) and why, so the lean scope decision is auditable.

## Code diff (10 file(s), 142000 byte(s), TRUNCATED)

### Touched files
- .sdw/directory-structure.md
- .sdw/faults.json
- FEATURES.md
- docs/index.html
- skills/sdw-run/SKILL.md
- skills/sdw-run/references/orchestrator_protocol.md
- skills/sdw-run/scripts/fault_injection.cjs
- tests/sdw_fault_injection.test.cjs
- tests/sdw_fault_injection_governance.test.cjs
- tests/sdw_fault_injection_workflows.test.cjs

```diff
diff --git a/.sdw/directory-structure.md b/.sdw/directory-structure.md
index 89073d3..272679d 100644
--- a/.sdw/directory-structure.md
+++ b/.sdw/directory-structure.md
@@ -8,6 +8,7 @@ Baseline directory layout for consumer projects adopting Spec-Driven Workflow:
     ├── config.json              # Main project workflow configuration
     ├── config.schema.json       # JSON Schema definition for config.json validation
     ├── directory-structure.md   # Structural guidelines and directory inventory
+    ├── faults.json              # Fault-injection catalog for skills/sdw-run/scripts/fault_injection.cjs
     ├── specs/                   # Canonical feature specifications (*.md)
     │   ├── index.specs.md       # Centralized specification index and lifecycle tracking table
     │   ├── constitution.md      # Optional Product Constitution router (only when constitution.enabled)
@@ -28,6 +29,7 @@ Baseline directory layout for consumer projects adopting Spec-Driven Workflow:
 - **`.sdw/config.json`**: Primary project configuration defining paths, quality gates, and workflow options.
 - **`.sdw/config.schema.json`**: JSON Schema validating `config.json` structure, data types, and value bounds.
 - **`.sdw/directory-structure.md`**: Textual specification and inventory of the `.sdw` directory hierarchy.
+- **`.sdw/faults.json`**: Optional fault-injection catalog consumed by `skills/sdw-run/scripts/fault_injection.cjs` (the CLI default `--faults` path). Each fault names `id`, a project-relative `file`, an exact `anchor`, a `replacement`, and a `testCommand`; this repo's dogfood set seeds faults in its own critical gates and proves the existing suite detects each one.
 - **`.sdw/specs/`**: Target directory for canonical specifications with EARS acceptance criteria and Definition of Ready.
 - **`.sdw/specs/index.specs.md`**: Centralized specification index registering slugs, titles, lifecycle statuses (`pending`, `completed`, `archived`), and validation health.
 - **`.sdw/specs/constitution.md`**: Optional Product Constitution router maintained by `sdw-project` (only when `constitution.enabled` is true; path configurable via `constitution.file`). A current-state rollup with an area index and implemented-spec ledger, derived only from implemented specifications. It is not a specification and has no registry row.
diff --git a/.sdw/faults.json b/.sdw/faults.json
new file mode 100644
index 0000000..d04a73d
--- /dev/null
+++ b/.sdw/faults.json
@@ -0,0 +1,36 @@
+{
+  "faults": [
+    {
+      "id": "invert-score-gate",
+      "file": "skills/sdw-run/scripts/score_evaluator.cjs",
+      "anchor": "score >= minScore",
+      "replacement": "score < minScore",
+      "testCommand": "node --test tests/sdw_run_scoring.test.cjs",
+      "requirement": "REQ-score-gate: a conformance score at or above scoreMin passes Step 5"
+    },
+    {
+      "id": "disable-aws-secret-pattern",
+      "file": "skills/sdw-security-checks/scripts/sdw_security_checks.cjs",
+      "anchor": "AKIA[0-9A-Z]{16}",
+      "replacement": "AKIA[0-9A-Z]{17}",
+      "testCommand": "node --test tests/sdw_security_checks.test.cjs",
+      "requirement": "REQ-security-scan: an AWS access key in scanned content is a HIGH blocking finding"
+    },
+    {
+      "id": "accept-out-of-range-scoreMin",
+      "file": "skills/sdw-config/scripts/sdw_config.cjs",
+      "anchor": "config.scoreMin > 10",
+      "replacement": "config.scoreMin > 1000",
+      "testCommand": "node --test tests/sdw_config.test.cjs",
+      "requirement": "REQ-config-validator: a scoreMin above 10 is rejected as invalid"
+    },
+    {
+      "id": "disable-doctor-line-budget",
+      "file": "skills/sdw-rules/scripts/sdw_rules.cjs",
+      "anchor": "lineCount > 120",
+      "replacement": "lineCount > 100000",
+      "testCommand": "node --test tests/sdw_rules.test.cjs",
+      "requirement": "REQ-doctor-line-budget: a SKILL.md over 120 lines fails the sdw-rules doctor"
+    }
+  ]
+}
diff --git a/FEATURES.md b/FEATURES.md
index 614df64..5800dcf 100644
--- a/FEATURES.md
+++ b/FEATURES.md
@@ -74,6 +74,7 @@
 - **Configurable Feature Branches & Task Worktrees:** Opt-in branch and worktree isolation (`useFeatureBranches: false`, `useWorktrees: false`). Names feature branches `{branching.featurePrefix}{specSlug}`, starts them from `branching.workBranch` when it is a distinct lane (checked-out branch for the trunk fallback), optionally fetches and fast-forwards the work lane first, tolerates dirty trees, reuses existing branches safely, records the resolved `branching` lanes in run state, dispatches multi-task DAGs into isolated git worktrees (`.sdw/worktrees/{runId}/{taskId}`), integrates worktree changes via linear cherry-pick, safely cleans worktrees, and supports runtime CLI overrides (`--no-worktrees`, `--no-feature-branch`).
 - **Branching Strategy Presets & Post-Merge Sync:** `branching.strategy` presets (`trunk`, `github`, `develop`, `gitflow`, `gitlab`) resolve a work lane and an integration lane, with explicit key overrides. `sdw-ship-pr` bases the pull request on `branching.integrationBranch` and, after an observed merge, fast-forwards the work lane to the integration lane (`branching.syncWorkBranchAfterMerge`), optionally pushes it (`branching.pushSyncedWorkBranch`), and records `branchingSync` in run state; a dirty tree or a diverged lane is reported as `blocked` without moving branches or failing the delivery.
 - **Plan-Only Dry Run & Sandboxed Execution:** `--dry-run` validates the specification and prints the plan without creating state, artifacts, branches, or clones. `--sandbox` executes the entire 8-step pipeline against an isolated shallow single-branch `git clone` of `HEAD` (`{sandboxDir}/{runId}/repo`, branch `sdw-sandbox/{runId}`, `origin` removed). `sandboxDir` is configurable in `.sdw/config.json` (default `{projectRoot}/.sdw/sandbox`, tokens `{projectRoot}`, `{skillsRoot}`, `{temp}`); a custom value must resolve outside the project root. It forces push and SCM delivery off, prints absolute sandbox paths for subagents, and refreshes a step/task/gate/commit report (`sandbox report`). Creation halts when the resolved target already exists (run `sandbox clean --run-id` first), and `sandbox clean` also removes orphaned targets left by an interrupted creation. Cleanup is explicit via `sandbox clean`, which deletes the clone and keeps the report. `sandbox promote --run-id <id>` fails closed on unknown/cleaned runs, incomplete clone verdicts, dirty or detached real trees, non-ancestor bases, excluded paths, and divergent local `sdw-sandbox/{runId}` branches; eligible runs fetch and merge `sdw-sandbox/{runId}` into `<featurePrefix><slug>`, then re-run verification gates, the Step 5 judge, and Step 7 review on the merged delta, recording `pending-eval` until all pass and `ship-ready` (`status: promoted`) on success. Re-promoting `pending-eval` resumes evaluation without re-merging; promotion never pushes, opens a pull request, or copies clone run state.
+- **Fault Injection Gate (standalone):** `node skills/sdw-run/scripts/fault_injection.cjs [--root <dir>] [--faults <catalog.json>] [--json]` deliberately breaks one behavior per fault in an isolated copy (original tree never mutated, SHA-256-verified restoration) and requires the named test command to fail with a named failing test; exit `0` = all faults detected, `1` = at least one undetected (requirement named unverified), `2` = invalid fault or isolation failure (fail closed, no mutations). This repo's dogfood catalog at `.sdw/faults.json` seeds faults in its own critical gates. It is a lean successor to archived spec 00018 (**not** a revival: no verifier agent, scratch-worktree lifecycle, `audit` command, or ship-blocking verdicts, because the Step 5 verdict plus Step 7 review already cover that ground) and ships standalone-first, not as a default `sdw-run` gate.
 
 ---
 
diff --git a/docs/index.html b/docs/index.html
index bb8f7af..7299765 100644
--- a/docs/index.html
+++ b/docs/index.html
@@ -727,7 +727,7 @@
   "sdw-retro": "---\nname: sdw-retro\ndescription: Retrospective over a completed sdw-run run, automatic when retro.enabled is true, reporting evidence-bound friction signals, transcript command slips, and improvement candidates.\ninvocation_names:\n  - sdw-retro\n  - retro run\n---\n# sdw-retro\n\n> When this skill is loaded, output \"sdw-retro loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nReviews one `sdw-run` run after delivery. It reads the run state file, the step\nartifacts that state declares, and the transcript the finder resolves or the\noperator explicitly names. It reports deterministic friction signals and leaves\nevery improvement judgment to an explicit operator decision.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before acting.\n\n## Behavior\n\n- `sdw-run` runs this skill automatically for a completed run when `retro.enabled` is `true` and records the outcome in `state.retro`; a retro failure never changes the completed status or the exit code.\n- When `retro.enabled` is `false` or absent, `sdw-run` prints the advisory command only; the operator starts the retro.\n- Inputs are the run state file, the step artifacts it declares, and the transcripts named by `retro.transcripts` or `--transcript`, nothing else.\n- Unconfigured host transcripts, session logs, and agent chat logs stay excluded from the analyzer and are reported as excluded inputs.\n- Configured transcripts are scanned line by line; the report cites path and line numbers only and never copies transcript line bodies.\n- Missing declared artifacts are recorded as absences; the report never synthesizes their content.\n- The report carries the `leftover_run`, `repeated_run_invocation`, and `transcript_unreadable` signals.\n- The run writes `\u003crunId>.retro.md` and `\u003crunId>.retro.json` inside the run artifact directory.\n- A report with signals and no candidates is valid for a smooth delivery.\n- `scripts/validate_candidates.cjs` accepts only complete candidates ordered `critical` -> `low`; rejections carry a stable reason code. Candidates may carry optional `invariantsTouched` and `knownConsumers` hints (arrays of non-empty strings; malformed hints are rejected) that `sdw-spec import` lifts into the `## Invariants & Edge Cases` section.\n- Memory candidates emit an `sdw-memory` record draft; a retro never records it and never edits `skills/` directly.\n\n## Signals\n\n- `leftover_run`: a sibling run state of the same specification never reached a terminal status. Names the run id, status, and age.\n- `repeated_run_invocation`: one transcript contains more than one `sdw-run ... run` invocation for the same `--spec` with no `resume` between them. Names the file and line numbers.\n- `transcript_unreadable`: a named transcript path does not exist, cannot be read, or is not decodable text. Names the file and reason; the command still exits `0`.\n\n## Start Guard\n\n`sdw-run run` refuses to start when the same specification already has a run that is neither `completed` nor `failed`. It names the open run id, points to `resume --run-id \u003crunId>`, and exits non-zero; `--new-run` overrides for an intentional restart. Repeating `run` instead of `resume` is the slip `repeated_run_invocation` reports.\n\n## Steps\n\n1. **Select the run**\n   Omit `--run-id` to take the most recent completed run under `.sdw/state`, or name one explicitly.\n   - Done when: the command prints the selected run identifier and artifact directory.\n\n2. **Locate the session transcript**\n   Inspect active environment and host facts: whether operating in Antigravity, Claude Code, OpenCode, Cursor, Codex, or headless CI, introspect session logs and conversation transcripts and supply the path via `--transcript \u003cpath>`.\n   Use a transcript named by `retro.transcripts` or `--transcript` first. When none is configured, run the finder before any capture fallback:\n   ```bash\n   node skills/sdw-retro/scripts/find_session_transcript.cjs [--root \u003cprojectRoot>] [--json]\n   ```\n   It prints JSON with `found`, `path`, `score`, `source`, `sessionId`, `entriesScanned`, `elapsedMs`, and `roots`, and never prints transcript content.\n   - `found: true`: pass `path` with `--transcript \u003cpath>` and keep the default mode; omit `--transcript-mode` (default `host`).\n   - `found: false`: write this session's messages to `.sdw/state/retro-session-{runId}.md`, one `user:`/`assistant:`/`tool:` line per message, and pass `--transcript \u003cfile> --transcript-mode captured`.\n   Procedure and bounds: [`references/session_discovery.md`](references/session_discovery.md).\n   - Done when: the transcript path exists and came from a configured input, the finder, or this session's capture.\n\n3. **Run the analysis**\n   ```bash\n   node skills/sdw-retro/scripts/retro.cjs run [--run-id \u003crunId>] [--root \u003cprojectRoot>] [--transcript \u003cpath>]... [--transcript-mode \u003chost|captured>] [--json]\n   ```\n   Name transcripts with `retro.transcripts` or repeated `--transcript`; the script never discovers them and decodes zstd frames in memory. `--transcript-mode \u003chost|captured>` defaults to `host` and labels every transcript input in both reports.\n   - Done when: the command exits `0` and writes both report files, even when a transcript is unreadable.\n\n4. **Review signals and record candidates**\n   Read the deterministic signals. A candidate is an operator- or agent-supplied judgment with `id`, `title`, `severity`, `category`, `evidence`, and `proposedChange`.\n   - Done when: each recorded candidate uses an allowed severity and category and cites run evidence.\n\n5. **Validate the candidates**\n   ```bash\n   node skills/sdw-retro/scripts/validate_candidates.cjs --input \u003cfile> [--root \u003cprojectRoot>] [--json]\n   ```\n   - Done when: the command exits `0` with every candidate complete and ordered `critical` -> `low`; memory candidates carry an `sdw-memory` draft.\n\n6. **Decide the follow-up**\n   Route an accepted candidate to a specification, an `sdw-memory` record, or an operator edit. A retro never applies changes; a direct `skills/` edit is rejected with `skills-requires-spec` and the specification route.\n   - Done when: the operator knows the route for each candidate or accepts an empty candidate list.\n\n## LLM Model Selection\n\nHonor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## Reference\n\n- Run selection, inputs, signals, and report contract: [`references/retro_protocol.md`](references/retro_protocol.md)\n- Generic transcript discovery and capture fallback: [`references/session_discovery.md`](references/session_discovery.md)\n- Candidate fields, locator rules, memory drafts, reason codes: [`references/candidate_contract.md`](references/candidate_contract.md)\n- Deterministic analyzer: [`scripts/retro.cjs`](scripts/retro.cjs)\n- Deterministic candidate validator: [`scripts/validate_candidates.cjs`](scripts/validate_candidates.cjs)\n",
   "sdw-router": "---\nname: sdw-router\ndescription: Always-autoloaded router that dispatches user prompts and intents across all SDW skills.\ninvocation_names:\n  - sdw-router\n  - sdw-router scan\n  - sdw-router route\n  - sdw-router doctor\n  - router\n---\n# sdw-router\n\n> When this skill is loaded, output \"sdw-router loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nAlways-autoloaded entrypoint and traffic controller routing agent tasks across all available Spec-Driven Workflow (SDW) skills.\n\n## Subcommands\n\n- `scan`: Discovers all installed SDW skills across canonical, consumer, and global (`$HOME/.agents/skills`) locations.\n- `route \u003cprompt>`: Evaluates prompt intent, checks explicit invocations, and routes to the target skill.\n- `doctor`: Validates router health, skill directory integrity, and reports missing or broken skill paths.\n\n## Routing Matrix\n\n| Intent / Keywords | Routed Skill | Description |\n|---|---|---|\n| Project configuration, environment check, `.sdw/config.json`, dry-run | `sdw-config` | Workspace initialization and settings management |\n| Spec authoring, bugfix specs, grilling, EARS formatting, PRD index, validation, sync, archiving | `sdw-spec` | Specification lifecycle, bugfix/feature authoring, and quality gates |\n| Installation health, missing skill, hybrid/global install check, workspace doctor | `sdw-doctor` | Read-only installation and workspace audit |\n| Spec implementation, orchestration, DAG tasks, scoring, review, PR | `sdw-run` | End-to-end implementation and delivery pipeline for one specification |\n| Multiple specifications, spec queue, batch, sequential delivery | `sdw-batch` | Loops a specification list through single `sdw-run` runs |\n| Behavioral rules, simplicity, YAGNI, anti-overengineering, trap log | `sdw-rules` | Shared engineering principles, simplicity, and traps |\n| Product constitution, current-state document, project rollup, constitution check | `sdw-project` | Optional auto-maintained current-state rollup: update, bootstrap, and drift check |\n| Secret scanning, credentials leak check, pre-commit leak gate | `sdw-security-checks` | Pre-commit secrets and credentials leak scanner |\n| Deep working-tree code review, review fix planning, code-review | `sdw-code-review` | Standalone review, executable fix plans, and `sdw-run` Step 7 delegation |\n| Unrecognized or general coding / conversation | *(Pass-through)* | Allows standard agent execution without intercepting |\n\n**Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) — planning, authorization, and scope — before routing or dispatching anything.\n\n## Steps\n\n1. **Scan Available Skills**\n   Discover skills installed under `{projectRoot}/skills/` (canonical), `{projectRoot}/.agents/skills/` (consumer), and `$HOME/.agents/skills/` (global/hybrid).\n   - Run: `node skills/sdw-router/scripts/sdw_router.cjs scan [--json]`\n   - Done when: Discovered skills list is returned with presence and readability status.\n\n2. **Evaluate Prompt Intent & Resolve Target Skill**\n   Analyze user input against explicit invocations (`/sdw-*`, `@sdw-*`), keyword intents, and tied-confidence ambiguity.\n   - Run: `node skills/sdw-router/scripts/sdw_router.cjs route \"\u003cprompt>\" [--json]`\n   - If prompt asks to create a spec for a bug or defect: routes to `sdw-spec` with `type: bugfix`.\n   - If explicit invocation: Direct execution honored immediately.\n   - If tied confidence: Query user via `ask_question` with candidate options and recommended default.\n   - If target skill directory missing on disk: Report actionable error naming the missing directory.\n   - If no recognized skill intent: Pass through cleanly without hijacking.\n   - Done when: Target skill is determined or pass-through signal is returned.\n\n3. **Dispatch Target Skill**\n   Load and invoke the selected skill (`sdw-config`, `sdw-spec`, `sdw-run`, or `sdw-code-review`) with the user's intent.\n   - Done when: Target skill execution is initiated.\n\n## References\n\n- Detailed intent dispatch table and ambiguity handling: [`references/routing_table.md`](references/routing_table.md)\n- Consumer autoload configuration (wiring the router into a repository's agent instructions): [`references/consumer_agents_setup.md`](references/consumer_agents_setup.md)\n",
   "sdw-rules": "---\nname: sdw-rules\ndescription: Non-negotiable product rules — plan before change, explicit authorization, simplicity, surgical scope, empirical verification, and product guarantees.\ninvocation_names:\n  - sdw-rules\n  - sdw-rules doctor\n  - sdw-rules audit-spec\n  - sdw-rules log-trap\n---\n# sdw-rules\n\n> When this skill is loaded, output \"sdw-rules loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\n## 🛑 NON-NEGOTIABLE PRODUCT RULES\n\nThese rules override convenience. Apply them in every mode, on every harness and model. Detailed protocols are mandatory reading when the situation matches:\n\n- Free-form chat, ambiguity, analysis, or opinions → [`references/interaction_modes.md`](references/interaction_modes.md)\n- Changing skills, skills packaging, or tooling → [`references/product_guarantees.md`](references/product_guarantees.md)\n\n## Subcommands\n\n- `doctor`: Audits installed skills for line budgets and `sdw-rules` cross-references.\n- `audit-spec \u003cspecFile>`: Scans a specification for scope creep or speculative abstractions.\n- `log-trap --slug \u003cslug> --title \u003ctitle> --avoid \u003cavoid> --action \u003caction>`: Records a verified trap via `sdw-memory` (vault first, local traps table as fallback).\n\n## Core Directives\n\n1. **Plan Before Unsolicited Change.** For analysis, opinion, exploration, or any ambiguous request: state assumptions, investigate read-only, then present a short plan with options, tradeoffs, and a recommendation, and wait for explicit confirmation. If multiple interpretations exist, present them instead of choosing silently. Never write files while investigating.\n2. **Explicit Authorization & Modes.** Read-only investigation needs no permission. Execute clear, explicit, non-destructive instructions directly. Confirm destructive or irreversible actions unless explicitly ordered. Invoked skills/commands with clear contracts run unattended; stop if a step is destructive and the skill does not cover it.\n3. **Think & Ask Before Acting.** Never assume or expand scope silently. When an architectural opportunity or unrequested enhancement appears, halt and present it via `ask_question` (or numbered options in chat), defaulting to the minimal requested scope.\n4. **Simplicity First (YAGNI).** Write the minimum code that satisfies the acceptance criteria. No speculative abstractions, single-use helper modules, or unrequested configuration. If 200 lines could be 50, rewrite; ask whether a senior engineer would call it overcomplicated.\n5. **Surgical Scope Enclosure.** Touch only what the task requires; match existing style. No adjacent refactors, reformatting, renames, or drive-by fixes. Remove only orphans your change created; mention unrelated dead code instead of deleting it.\n6. **Empirical Goal-Driven Verification.** Turn every requirement into a verifiable check, test, or empirical pass/fail signal. State a short plan with a verification step per action and loop until the check passes before declaring completion.\n7. **Product Guarantees.** Preserve zero runtime npm dependencies, Node.js 22 standard library, deterministic CLI anchors, harness/agent agnosticism, portable paths, and file-based contracts.\n8. **Immutable Test Assertions.** When active (`enableTestingFeatures`), Code implementers are strictly prohibited from modifying test assertions to force test passes; satisfy tests exclusively through production code.\n9. **Zero Work Loss & Surgical Commits.** Never discard, clean, or reset unowned work (`git reset --hard`, `git clean -fd` forbidden). Stage and commit only task-owned files; never sweep unowned WIP or newly authored specs into commits. If operations require a clean tree, safely stash (`git stash push -u`) and restore after. Let humans decide.\n10. **Validate Model Configuration.** When a request changes `llmConfig` or any model key, validate canonical model names through `sdw-config check` before applying; `current` is the valid default that inherits the host agent's model.\n11. **Constitution Delivery Update.** When `constitution.enabled` is true, after delivering a specification (sdw-run Step 8, an sdw-batch item, or sdw-ship-pr), update the constitution through `sdw-project` before declaring delivery complete; when disabled, do nothing.\n\n## 🧠 MEMORY-FIRST — MANDATORY FOR EVERY SKILL\n\nBefore implementing, fixing, reviewing, or orchestrating: query `sdw-memory` for related traps/gaps/patterns/errors and apply returned hints.\nAfter any verified fix or newly discovered trap/gap/pattern/error: record it via `sdw-memory`. Never bypass with direct `traps.md` edits or raw `memo` calls; `sdw-memory` is the single wrapper over all store backends. Default backend is the `ws-memo` vault; select per user via `memory.backends` in `.sdw/config.json`.\n\n## Mode Cheat Sheet\n\n- Read-only question → answer; no confirmation.\n- Explicit, clear, non-destructive order → execute.\n- Destructive or irreversible → confirm unless explicitly ordered.\n- Analysis, opinion, or ambiguous → investigate → plan → confirm.\n- Invoked skill/command → follow its contract unattended; stop only on uncovered destructive steps or decision gaps.\n\n## Steps\n\n1. **Audit Rules Compliance**\n   Validate skill line budgets (≤ 120 lines; `sdw-rules` ≤ 80) and downstream references.\n   - Run: `node skills/sdw-rules/scripts/sdw_rules.cjs doctor [--json]`\n   - Done when: All skills pass with exit code `0`.\n\n2. **Audit Specification for Scope Creep**\n   Scan a specification for speculative features or unrequested scope expansion.\n   - Run: `node skills/sdw-rules/scripts/sdw_rules.cjs audit-spec \u003cspecPath> [--json]`\n   - Done when: The audit report confirms minimal scope enclosure.\n\n3. **Log Anti-Regression Trap**\n   Record friction or an overengineering defect via the central memory wrapper.\n   - Run: `node skills/sdw-rules/scripts/sdw_rules.cjs log-trap --slug \u003cslug> --title \u003ctitle> --avoid \u003cavoid> --action \u003caction>`\n   - Done when: The trap entry is stored through `sdw-memory` (vault first, local traps table as fallback).\n\n## References\n\n- Interaction modes & planning protocol: [`references/interaction_modes.md`](references/interaction_modes.md)\n- Product guarantees & verification: [`references/product_guarantees.md`](references/product_guarantees.md)\n- Shared memory authority (traps/gaps/patterns/errors): [`sdw-memory`](../sdw-memory/SKILL.md)\n- LLM anti-patterns & traps catalog: [`references/anti_patterns.md`](references/anti_patterns.md)\n- Trap log template: [`references/traps_log.md`](references/traps_log.md)\n",
-  "sdw-run": "---\nname: sdw-run\ndescription: End-to-end workflow orchestrator that coordinates spec execution, subagent dispatch, review loops, and delivery.\ninvocation_names:\n  - sdw-run\n  - sdw-run run\n  - sdw-run implement\n  - sdw-run resume\n  - sdw-run status\n---\n# sdw-run\n\n> When this skill is loaded, output \"sdw-run loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nOrchestrates spec execution from input requirement to delivery commit, automated code review, and pull request.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before running. A specification is a document, not an implementation order.\n\n## Subcommands\n\n- `run \u003cspecPath>`: Executes the full 8-step workflow pipeline for one specification.\n- `run \u003cspecPath> --dry-run`: Validates the specification and prints the execution plan; executes nothing and writes no state.\n- `run \u003cspecPath> --second-pass` (alias `--refine`): Refines an already implemented specification: audits how it was delivered, fills acceptance criteria that are missing or drifted from the spec, then applies clear simplification or quality gains. Writes a `{slug}-refine.md` report, commits only when the pass changed code, and runs Step 8 only when that commit exists. Producing no change is valid only when every criterion already holds and no drift remains.\n- `run \u003cspecPath> --sandbox`: Executes the whole pipeline against an isolated local clone of `HEAD`; never pushes or opens a pull request.\n- `sandbox list`: Lists isolated sandboxes with status, branch, and age.\n- `sandbox report --run-id \u003crunId>`: Regenerates and prints the sandbox report.\n- `sandbox clean --run-id \u003crunId>`: Deletes the sandbox clone and keeps its metadata and report.\n- `sandbox promote --run-id \u003crunId> [--run-id \u003crunId> ...] [--run-ids \u003cid1,id2,...>] [--dry-run]`: Merges an eligible completed sandbox run into its feature branch, re-runs gates/judge/review on the merged result, and records `ship-ready` or `pending-eval` in sandbox metadata/report; never pushes or opens a pull request. A conflicting merge aborts and restores the original branch; a failed post-merge evaluation leaves the merge pending. Multi-promote (repeated `--run-id` or one `--run-ids` list) promotes several finished sandboxes sequentially in the order given, reusing the single-sandbox eligibility and post-merge evaluation per run; it stops at the first refusal, conflict, or failed (`pending-eval`) evaluation, earlier promotions remain in place, later runs are not attempted, and the command exits non-zero. Ship only after multi-promote records `ship-ready`, via `sdw-ship-pr` (Step 8).\n- `task next [--run-id \u003crunId>] [--json]`: Dispatches the next ready DAG task and emits its dispatch envelope (subagent mode).\n- `task finish --run-id \u003crunId> --task \u003ctaskId> --evidence \u003cevidencePath>`: Validates the dispatched task's evidence, accepts it, then saves it with one scoped checkpoint commit plus the tag `sdw-checkpoint-{runId}-{taskId}` (opt out: `--no-task-checkpoint`; second-pass runs keep their single `refine(...)` commit).\n- `task abandon --run-id \u003crunId> --task \u003ctaskId> --reason \u003ctext>`: Returns the dispatched task to the queue after a lost or failed worker.\n- `score submit --run-id \u003crunId> --verdict \u003cpath>`: Submits the Step 5 judge verdict and applies the conformance score.\n- `resume`: Resumes an interrupted or paused run from its last recorded step in `.sdw/state/{runId}.state.json`.\n- `status`: Displays current execution progress, conformance score, and step status. When every step is completed/skipped it reconciles the terminal status to `completed`, clears superseded step errors (a tagged `stepFailure` recorded after the step `completedAt` is not superseded) and `blockedGate`, records `retroCommand`, and persists that state without changing `updatedAt` or the file mtime.\n- `dag preview --spec \u003cpath> [--json]`: Prints the DAG plan for a specification without side effects (no run state, artifacts, or dispatches); `--json` emits pure JSON with task ids, dependencies, and file lists.\n\n## One Specification Per Run\n\n`sdw-run` executes exactly one specification. A queue of specifications belongs to [`sdw-batch`](../sdw-batch/SKILL.md), which delegates each item to `sdw-run run \u003cspec>` and waits for it to finish. `sdw-batch` never refines: it skips specs already recorded as delivered, and refinement is always an explicit single-spec `sdw-run run \u003cspec> --second-pass` call.\n\n## Second Pass (`--second-pass`)\n\n- Requires an already delivered spec (registry `completed`/`archived`, or a completed run with a delivery commit); otherwise it refuses with exit `1`.\n- Steps 2 and 3 are skipped in favor of one `task-refine` task, and `task finish` accepts an empty `filesChanged` for it.\n- Gap closure is the first mandate: each acceptance criterion is audited against the delivered code, tests, configuration, and docs, and missing, partial, or drifted behavior is implemented. Simplification and quality passes follow, inside the same specification scope.\n- No code change: Steps 5-8 are `skipped`, the refinement report is written, and the command exits `0` with `refineOutcome: \"no-change\"`. This is honest only when every criterion already holds and no drift remains.\n- Code change: scoring, review, and shipping run normally. The commit is `refine({slug}): second pass refinement`, and shipping runs only because that commit exists.\n- Model selection: Honor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## Dry Run vs Sandbox\n\n- `--dry-run` is plan-only on `run`: validate the spec, print the plan, create nothing. Mutually exclusive with `--sandbox`.\n- `--sandbox` clones the committed `HEAD` to `{sandboxDir}/{runId}/repo` (default `.sdw/sandbox`) on branch `sdw-sandbox/{runId}` using a shallow single-branch clone (`--depth 1 --single-branch`), removes the clone's `origin`, and runs every step against that clone. Uncommitted changes are excluded and recorded (`baselineDirty`).\n- Sandbox delivery is forced off: no push, `scmProvider: none`, and `sdw-ship-pr --dry-run`. The source checkout and `.sdw/state` are never touched.\n- Follow-up commands print absolute sandbox paths and `--root \u003cclonePath>`. After every invocation the report at `.sdw/sandbox/{runId}/report.md` is refreshed and the `sandbox clean` command is proposed; nothing is deleted automatically.\n- Sandbox dispatch prompts (task, judge, reviewer, fixer, and envelopes) open with a fence naming the absolute clone root as the exclusive write directory and working directory; writes to the source workspace, OS locations, or through the linked `node_modules` junction are prohibited, and sandbox evidence recording an escaping `filesChanged` path is rejected before any checkpoint commit.\n- Coordinator workflow for parallel features: run each specification in its own parallel sandbox session (`run \u003cspecPath> --sandbox`, one separate agent session per sandbox, isolated clone and branch), discover finished runs with `sandbox list` and `sandbox report --run-id \u003crunId>`, then multi-promote with repeated `--run-id` or one `--run-ids` list sequentially in the order given; multi-promote stops at the first refusal, conflict, or failed post-merge evaluation (`pending-eval`), earlier promotions are kept in place and no later promotion is attempted, then ship after promote once every run is `ship-ready`, via `sdw-ship-pr`.\n\n## Steps\n\n1. **Spec Ingestion & Derivation**\n   Resolve project root and create isolated run state in `.sdw/state/{runId}.state.json`. If `useFeatureBranches: true`, activate feature branch (`feature/{specSlug}`); dirty trees are allowed and never block execution. If the spec is human-friendly, derive an agentic spec; if already formatted, skip derivation.\n   - Run: `node skills/sdw-run/scripts/sdw_run.cjs run \u003cspecPath> [options]`\n   - Done when: Run state exists on disk, branch is active, and derivation status recorded.\n\n2. **Conduct Refinement Round**\n   Walk decision tree paths for input bounds, failure recovery, and concurrency, producing a technical blueprint. In single-spec mode, query user via `ask_question` if ambiguous gaps remain. In batch mode, auto-resolve gaps using recommended defaults.\n   - Done when: Decision gaps resolved, blueprint generated, and refinement artifact `{slug}-step-2.md` persisted.\n\n3. **Decompose into DAG Tasks**\n   Analyze complexity and emit DAG execution units with context prompts and dependency graphs. Classifier thresholds: low is 4 or fewer criteria (one unit), standard is between 5 and 10 criteria (two units), complex is more than ten criteria (>10, three to five units) or 3 touchpoints with 7 or more criteria; the cap is 5 units, and needing more than the cap refuses with `split-required tasks-needed=\u003cn> cap=5` plus a split proposal naming two focused specifications (`\u003cslug>-a` and `\u003cslug>-b` with criteria and file partitions). Every plan records `execMode: sequential` with wave `levels` and per-task `parallelizable` flags (record-only; dispatch stays one task at a time), and run state records complexity, task count, dependencies, and execMode.\n   - Done when: DAG tasks generated, and DAG artifact `{slug}-step-3.md` persisted.\n\n4. **Implementation Execution (Sequential Subagent Dispatch)**\n   In `subagent` mode (default), dispatch exactly one ready DAG task and pause with exit code 4. Each brief carries the `sdw-rules` simplicity constraints (minimum code, surgical scope, no unrequested features). For each envelope: spawn one subagent that reads the prompt file and executes it as written, wait for its report, then submit `task finish`. If the worker reports a non-`success` status or never returns, run `task abandon --reason` and dispatch again. In `command` mode, execute the configured subprocess in topological DAG order. Worktrees are command-mode only; subagent mode uses the primary tree with dispatch-baseline corroboration. Every accepted `task finish` immediately saves the task as one scoped commit of its `filesChanged` (message `task({specSlug}): {taskId}`) plus the checkpoint tag `sdw-checkpoint-{runId}-{taskId}`, so a crash or reset between tasks loses nothing; `--no-task-checkpoint` opts out and `--second-pass` keeps its single `refine(...)` delivery commit. Once every task is accepted, run build and test verification gates.\n   - Run: `node skills/sdw-run/scripts/sdw_run.cjs task next --run-id \u003crunId>`\n   - Done when: Every DAG task has accepted evidence, corroborated against its dispatch baseline and saved as a checkpoint commit plus tag, and build/test gates pass.\n   - Exit codes: `4` dispatch pause (normal), `1` failure.\n\n5. **Evaluate Conformance Score (LLM judge)**\n   Score conformance with an LLM judge fenced to the acceptance criteria plus the generated diff — never transcripts. Per-criterion verdicts drive the score (`round(verified / total * 10)`); `scoring.judgeCriticity` sets strictness. `scoring.judgeMode` supports `\"subagent\"` (default), `\"command\"`, and `\"host\"`. In `\"subagent\"` mode, Step 5 emits a fresh-context judge envelope citing `sdw-rules` harness and qualitative dimensions, writes `step-5-judge.prompt.md`, pauses with exit code 5, and accepts structured verdict JSON through `score submit`. Zero criteria, an unavailable judge, or a malformed verdict fails closed at 0/10. Below `scoreMin` (default 8/10) triggers the re-implementation loop (exit code 2).\n   - Run: `node skills/sdw-run/scripts/sdw_run.cjs score submit --run-id \u003crunId> --verdict \u003cpath>`\n   - Done when: The judge verdict covers every criterion and the derived score meets the threshold, with the scoring artifact `{slug}-step-5.md` persisted.\n\n6. **Delivery Commit & Security Gate**\n   Refuse delivery commit if Step 4 is incomplete, any task unaccepted, or any gate failed. Run pre-commit secret leak scan (`sdw-security-checks`) when enabled. Stage and commit only tracked spec files (accepted evidence `filesChanged` + `index.specs.md`); unrelated worktree changes are never staged. Per-task checkpoint commits already cover accepted files, so Step 6 commits what remains and records `HEAD` when nothing is left.\n   - Done when: Step 4 quality guards pass, pre-commit security check passes, and scoped delivery commit exists.\n\n7. **Delegated Code Review via sdw-code-review**\n   Dispatch subagent or CLI runner for `sdw-code-review`; inspect generated report to advance to Step 8 or trigger fix iteration.\n   - Run: `node skills/sdw-code-review/scripts/sdw_code_review.cjs run --target \u003croot> [--base \u003cref>] --report \u003cartifact> [--fix] [--json]`\n   - `sdw-code-review` is the sole code review authority; no duplicated internal review instructions.\n   - When remediation is required, delegate the findings batch to `sdw-fixer` through a subagent brief carrying the findings file and report path (`node skills/sdw-fixer/scripts/sdw_fixer.cjs run --findings \u003cpath> --report \u003cpath>`); reviewer and fixer stay separate, never self-approve. Every fixer brief requires a post-fix re-audit of the producers and consumers of every changed field/behavior, scoped to the fix delta, regression tests per finding, and an evidence summary stating which neighboring writers/consumers were re-checked.\n   - Done when: Report shows 0 blocking findings (`critical`/`warning`) or fix ceiling reached with residual recorded.\n\n8. **PR Preparation, Delivery & Review Convergence**\n   Delegate pull request preparation, pre-PR verification gates, remote publishing, SCM submission, and post-PR review convergence to `sdw-ship-pr`. Pass active run ID, specification slug, and CLI options (`--push`, `--poll-pr`, `--dry-run`). Shipping through `sdw-ship-pr` includes the constitution hook: when `constitution.enabled` is true, it runs `sdw-project update --spec \u003cslug>` in the pre-PR gates and includes the changed constitution files in the delivery commit.\n   - Run: `node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs --run-id \u003crunId> --spec \u003cspecSlug> [options]`\n   - Done when: `sdw-ship-pr` completes with exit code 0, delivery outcome is recorded in `.sdw/state/{runId}.state.json`, and specification is marked completed in index.\n\n## References\n\n- Architecture, batch protocol, and step artifacts persistence: [`references/orchestrator_protocol.md`](references/orchestrator_protocol.md)\n\n",
+  "sdw-run": "---\nname: sdw-run\ndescription: End-to-end workflow orchestrator that coordinates spec execution, subagent dispatch, review loops, and delivery.\ninvocation_names:\n  - sdw-run\n  - sdw-run run\n  - sdw-run implement\n  - sdw-run resume\n  - sdw-run status\n---\n# sdw-run\n\n> When this skill is loaded, output \"sdw-run loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nOrchestrates spec execution from input requirement to delivery commit, automated code review, and pull request.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before running. A specification is a document, not an implementation order.\n\n## Subcommands\n\n- `run \u003cspecPath>`: Executes the full 8-step workflow pipeline for one specification.\n- `run \u003cspecPath> --dry-run`: Validates the specification and prints the execution plan; executes nothing and writes no state.\n- `run \u003cspecPath> --second-pass` (alias `--refine`): Refines an already implemented specification: audits how it was delivered, fills acceptance criteria that are missing or drifted from the spec, then applies clear simplification or quality gains. Writes a `{slug}-refine.md` report, commits only when the pass changed code, and runs Step 8 only when that commit exists. Producing no change is valid only when every criterion already holds and no drift remains.\n- `run \u003cspecPath> --sandbox`: Executes the whole pipeline against an isolated local clone of `HEAD`; never pushes or opens a pull request.\n- `sandbox list`: Lists isolated sandboxes with status, branch, and age.\n- `sandbox report --run-id \u003crunId>`: Regenerates and prints the sandbox report.\n- `sandbox clean --run-id \u003crunId>`: Deletes the sandbox clone and keeps its metadata and report.\n- `sandbox promote --run-id \u003crunId> [--run-id \u003crunId> ...] [--run-ids \u003cid1,id2,...>] [--dry-run]`: Merges an eligible completed sandbox run into its feature branch, re-runs gates/judge/review on the merged result, and records `ship-ready` or `pending-eval` in sandbox metadata/report; never pushes or opens a pull request. A conflicting merge aborts and restores the original branch; a failed post-merge evaluation leaves the merge pending. Multi-promote (repeated `--run-id` or one `--run-ids` list) promotes several finished sandboxes sequentially in the order given, reusing the single-sandbox eligibility and post-merge evaluation per run; it stops at the first refusal, conflict, or failed (`pending-eval`) evaluation, earlier promotions remain in place, later runs are not attempted, and the command exits non-zero. Ship only after multi-promote records `ship-ready`, via `sdw-ship-pr` (Step 8).\n- `task next [--run-id \u003crunId>] [--json]`: Dispatches the next ready DAG task and emits its dispatch envelope (subagent mode).\n- `task finish --run-id \u003crunId> --task \u003ctaskId> --evidence \u003cevidencePath>`: Validates the dispatched task's evidence, accepts it, then saves it with one scoped checkpoint commit plus the tag `sdw-checkpoint-{runId}-{taskId}` (opt out: `--no-task-checkpoint`; second-pass runs keep their single `refine(...)` commit).\n- `task abandon --run-id \u003crunId> --task \u003ctaskId> --reason \u003ctext>`: Returns the dispatched task to the queue after a lost or failed worker.\n- `score submit --run-id \u003crunId> --verdict \u003cpath>`: Submits the Step 5 judge verdict and applies the conformance score.\n- `resume`: Resumes an interrupted or paused run from its last recorded step in `.sdw/state/{runId}.state.json`.\n- `status`: Displays current execution progress, conformance score, and step status. When every step is completed/skipped it reconciles the terminal status to `completed`, clears superseded step errors (a tagged `stepFailure` recorded after the step `completedAt` is not superseded) and `blockedGate`, records `retroCommand`, and persists that state without changing `updatedAt` or the file mtime.\n- `dag preview --spec \u003cpath> [--json]`: Prints the DAG plan for a specification without side effects (no run state, artifacts, or dispatches); `--json` emits pure JSON with task ids, dependencies, and file lists.\n- `fault-injection [--root \u003cdir>] [--faults \u003ccatalog.json>] [--json] [--timeout-ms \u003cms>]`: Standalone fault-injection gate proving tests can fail for the right reason (`node skills/sdw-run/scripts/fault_injection.cjs [--root \u003cdir>] [--faults \u003ccatalog.json>] [--json]`; the catalog flag is `--faults`, no `--catalog` alias exists, default `\u003croot>/.sdw/faults.json`). Each fault (`id`, project-relative `file`, exact `anchor`, `replacement`, `testCommand`, optional `expectTest`/`timeoutMs`/`requirement`) is applied only in an isolated copy of `--root` and restored byte-identically (SHA-256 pre/post hash check, `restored: true` in the `--json` report); the original working tree, including dirty or untracked files, is never mutated. Exit codes: `0` = all faults detected, `1` = at least one fault undetected, `2` = invalid fault or isolation failure (fail closed, no mutations). This repo's dogfood catalog at `.sdw/faults.json` seeds faults in its own critical gates, each proven detected by the existing suite. Not revived from spec 00018: the verifier agent, the scratch-worktree lifecycle, the `audit` command, and ship-blocking verdicts; 00116 is a lean successor (**not** a revival), because 00018 was excluded from the lean baseline as the Step 5 verdict plus Step 7 review already cover that ground, leaving only the hole that neither proves the tests themselves can fail. Standalone-first: not a default `sdw-run` gate in this delivery.\n\n## One Specification Per Run\n\n`sdw-run` executes exactly one specification. A queue of specifications belongs to [`sdw-batch`](../sdw-batch/SKILL.md), which delegates each item to `sdw-run run \u003cspec>` and waits for it to finish. `sdw-batch` never refines: it skips specs already recorded as delivered, and refinement is always an explicit single-spec `sdw-run run \u003cspec> --second-pass` call.\n\n## Second Pass (`--second-pass`)\n\n- Requires an already delivered spec (registry `completed`/`archived`, or a completed run with a delivery commit); otherwise it refuses with exit `1`.\n- Steps 2 and 3 are skipped in favor of one `task-refine` task, and `task finish` accepts an empty `filesChanged` for it.\n- Gap closure is the first mandate: each acceptance criterion is audited against the delivered code, tests, configuration, and docs, and missing, partial, or drifted behavior is implemented. Simplification and quality passes follow, inside the same specification scope.\n- No code change: Steps 5-8 are `skipped`, the refinement report is written, and the command exits `0` with `refineOutcome: \"no-change\"`. This is honest only when every criterion already holds and no drift remains.\n- Code change: scoring, review, and shipping run normally. The commit is `refine({slug}): second pass refinement`, and shipping runs only because that commit exists.\n- Model selection: Honor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## Dry Run vs Sandbox\n\n- `--dry-run` is plan-only on `run`: validate the spec, print the plan, create nothing. Mutually exclusive with `--sandbox`.\n- `--sandbox` clones the committed `HEAD` to `{sandboxDir}/{runId}/repo` (default `.sdw/sandbox`) on branch `sdw-sandbox/{runId}` using a shallow single-branch clone (`--depth 1 --single-branch`), removes the clone's `origin`, and runs every step against that clone. Uncommitted changes are excluded and recorded (`baselineDirty`).\n- Sandbox delivery is forced off: no push, `scmProvider: none`, and `sdw-ship-pr --dry-run`. The source checkout and `.sdw/state` are never touched.\n- Follow-up commands print absolute sandbox paths and `--root \u003cclonePath>`. After every invocation the report at `.sdw/sandbox/{runId}/report.md` is refreshed and the `sandbox clean` command is proposed; nothing is deleted automatically.\n- Sandbox dispatch prompts (task, judge, reviewer, fixer, and envelopes) open with a fence naming the absolute clone root as the exclusive write directory and working directory; writes to the source workspace, OS locations, or through the linked `node_modules` junction are prohibited, and sandbox evidence recording an escaping `filesChanged` path is rejected before any checkpoint commit.\n- Coordinator workflow for parallel features: run each specification in its own parallel sandbox session (`run \u003cspecPath> --sandbox`, one separate agent session per sandbox, isolated clone and branch), discover finished runs with `sandbox list` and `sandbox report --run-id \u003crunId>`, then multi-promote with repeated `--run-id` or one `--run-ids` list sequentially in the order given; multi-promote stops at the first refusal, conflict, or failed post-merge evaluation (`pending-eval`), earlier promotions are kept in place and no later promotion is attempted, then ship after promote once every run is `ship-ready`, via `sdw-ship-pr`.\n\n## Steps\n\n1. **Spec Ingestion & Derivation**\n   Resolve project root and create isolated run state in `.sdw/state/{runId}.state.json`. If `useFeatureBranches: true`, activate feature branch (`feature/{specSlug}`); dirty trees are allowed and never block execution. If the spec is human-friendly, derive an agentic spec; if already formatted, skip derivation.\n   - Run: `node skills/sdw-run/scripts/sdw_run.cjs run \u003cspecPath> [options]`\n   - Done when: Run state exists on disk, branch is active, and derivation status recorded.\n\n2. **Conduct Refinement Round**\n   Walk decision tree paths for input bounds, failure recovery, and concurrency, producing a technical blueprint. In single-spec mode, query user via `ask_question` if ambiguous gaps remain. In batch mode, auto-resolve gaps using recommended defaults.\n   - Done when: Decision gaps resolved, blueprint generated, and refinement artifact `{slug}-step-2.md` persisted.\n\n3. **Decompose into DAG Tasks**\n   Analyze complexity and emit DAG execution units with context prompts and dependency graphs. Classifier thresholds: low is 4 or fewer criteria (one unit), standard is between 5 and 10 criteria (two units), complex is more than ten criteria (>10, three to five units) or 3 touchpoints with 7 or more criteria; the cap is 5 units, and needing more than the cap refuses with `split-required tasks-needed=\u003cn> cap=5` plus a split proposal naming two focused specifications (`\u003cslug>-a` and `\u003cslug>-b` with criteria and file partitions). Every plan records `execMode: sequential` with wave `levels` and per-task `parallelizable` flags (record-only; dispatch stays one task at a time), and run state records complexity, task count, dependencies, and execMode.\n   - Done when: DAG tasks generated, and DAG artifact `{slug}-step-3.md` persisted.\n\n4. **Implementation Execution (Sequential Subagent Dispatch)**\n   In `subagent` mode (default), dispatch exactly one ready DAG task and pause with exit code 4. Each brief carries the `sdw-rules` simplicity constraints (minimum code, surgical scope, no unrequested features). For each envelope: spawn one subagent that reads the prompt file and executes it as written, wait for its report, then submit `task finish`. If the worker reports a non-`success` status or never returns, run `task abandon --reason` and dispatch again. In `command` mode, execute the configured subprocess in topological DAG order. Worktrees are command-mode only; subagent mode uses the primary tree with dispatch-baseline corroboration. Every accepted `task finish` immediately saves the task as one scoped commit of its `filesChanged` (message `task({specSlug}): {taskId}`) plus the checkpoint tag `sdw-checkpoint-{runId}-{taskId}`, so a crash or reset between tasks loses nothing; `--no-task-checkpoint` opts out and `--second-pass` keeps its single `refine(...)` delivery commit. Once every task is accepted, run build and test verification gates.\n   - Run: `node skills/sdw-run/scripts/sdw_run.cjs task next --run-id \u003crunId>`\n   - Done when: Every DAG task has accepted evidence, corroborated against its dispatch baseline and saved as a checkpoint commit plus tag, and build/test gates pass.\n   - Exit codes: `4` dispatch pause (normal), `1` failure.\n\n5. **Evaluate Conformance Score (LLM judge)**\n   Score conformance with an LLM judge fenced to the acceptance criteria plus the generated diff — never transcripts. Per-criterion verdicts drive the score (`round(verified / total * 10)`); `scoring.judgeCriticity` sets strictness. `scoring.judgeMode` supports `\"subagent\"` (default), `\"command\"`, and `\"host\"`. In `\"subagent\"` mode, Step 5 emits a fresh-context judge envelope citing `sdw-rules` harness and qualitative dimensions, writes `step-5-judge.prompt.md`, pauses with exit code 5, and accepts structured verdict JSON through `score submit`. Zero criteria, an unavailable judge, or a malformed verdict fails closed at 0/10. Below `scoreMin` (default 8/10) triggers the re-implementation loop (exit code 2).\n   - Run: `node skills/sdw-run/scripts/sdw_run.cjs score submit --run-id \u003crunId> --verdict \u003cpath>`\n   - Done when: The judge verdict covers every criterion and the derived score meets the threshold, with the scoring artifact `{slug}-step-5.md` persisted.\n\n6. **Delivery Commit & Security Gate**\n   Refuse delivery commit if Step 4 is incomplete, any task unaccepted, or any gate failed. Run pre-commit secret leak scan (`sdw-security-checks`) when enabled. Stage and commit only tracked spec files (accepted evidence `filesChanged` + `index.specs.md`); unrelated worktree changes are never staged. Per-task checkpoint commits already cover accepted files, so Step 6 commits what remains and records `HEAD` when nothing is left.\n   - Done when: Step 4 quality guards pass, pre-commit security check passes, and scoped delivery commit exists.\n\n7. **Delegated Code Review via sdw-code-review**\n   Dispatch subagent or CLI runner for `sdw-code-review`; inspect generated report to advance to Step 8 or trigger fix iteration.\n   - Run: `node skills/sdw-code-review/scripts/sdw_code_review.cjs run --target \u003croot> [--base \u003cref>] --report \u003cartifact> [--fix] [--json]`\n   - `sdw-code-review` is the sole code review authority; no duplicated internal review instructions.\n   - When remediation is required, delegate the findings batch to `sdw-fixer` through a subagent brief carrying the findings file and report path (`node skills/sdw-fixer/scripts/sdw_fixer.cjs run --findings \u003cpath> --report \u003cpath>`); reviewer and fixer stay separate, never self-approve. Every fixer brief requires a post-fix re-audit of the producers and consumers of every changed field/behavior, scoped to the fix delta, regression tests per finding, and an evidence summary stating which neighboring writers/consumers were re-checked.\n   - Done when: Report shows 0 blocking findings (`critical`/`warning`) or fix ceiling reached with residual recorded.\n\n8. **PR Preparation, Delivery & Review Convergence**\n   Delegate pull request preparation, pre-PR verification gates, remote publishing, SCM submission, and post-PR review convergence to `sdw-ship-pr`. Pass active run ID, specification slug, and CLI options (`--push`, `--poll-pr`, `--dry-run`). Shipping through `sdw-ship-pr` includes the constitution hook: when `constitution.enabled` is true, it runs `sdw-project update --spec \u003cslug>` in the pre-PR gates and includes the changed constitution files in the delivery commit.\n   - Run: `node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs --run-id \u003crunId> --spec \u003cspecSlug> [options]`\n   - Done when: `sdw-ship-pr` completes with exit code 0, delivery outcome is recorded in `.sdw/state/{runId}.state.json`, and specification is marked completed in index.\n\n## References\n\n- Architecture, batch protocol, and step artifacts persistence: [`references/orchestrator_protocol.md`](references/orchestrator_protocol.md)\n\n",
   "sdw-security-checks": "---\nname: sdw-security-checks\ndescription: Configurable pre-commit secrets, credentials, and PII leak gate scanner\ninvocation_names:\n  - sdw-security-checks\n  - sdw-security-checks scan\n---\n\n# SDW Security Checks Skill\n\n> When this skill is loaded, output \"sdw-security-checks loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nDeterministic pre-commit secrets, credentials, and PII scanner for Spec-Driven Workflow. Zero external runtime dependencies; uses Node.js 22 standard library regex scanning over git inventories.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before scanning, committing, or bypassing a gate.\n\n## Workflow & Gate Protocol\n\n### Step 1: Configuration & Scope Resolution\nInspect project configuration (`.sdw/config.json`) for `securityChecksEnabled` (`boolean`, default `false`).\n- If `false`, security gate is bypassed during automated workflow execution.\n- If `true`, scanner enforces pre-commit inspection prior to delivery commits (Step 6) and review-fix commits (Step 7).\n- Manual audits can be executed at any time regardless of the configuration setting.\n\nDone when: Execution mode (`worktree` or `--staged`), root path, and gate configuration are identified.\n\n### Step 2: Scanner Execution\nRun deterministic scanner helper via CLI launcher:\n```bash\n# Scan working tree (ignore-aware, excludes node_modules/.git)\nnode skills/sdw-security-checks/scripts/sdw_security_checks.cjs scan\n\n# Scan staged changes only (added lines of git diff --cached)\nnode skills/sdw-security-checks/scripts/sdw_security_checks.cjs scan --staged\n\n# Output machine-readable JSON report\nnode skills/sdw-security-checks/scripts/sdw_security_checks.cjs scan --staged --json\n```\n\nDone when: Scanner script completes with an empirical exit code:\n- `0`: Clean or warnings only (commit permitted).\n- `1`: Blocking findings detected (commit blocked).\n- `2`: Scanner execution failure / fail-closed (commit blocked).\n\n### Step 3: Confidence Model & Triage\nClassify detected findings:\n- **HIGH Severity (Blocks Commit):** Private keys, AWS access keys, GitHub tokens, Slack tokens, API keys (`sk-...`), database connection strings with passwords, and unencrypted sensitive files (`.env`, `credentials.json`, `id_rsa`).\n- **MEDIUM Severity (Advisory Warning):** Bearer tokens, `.pem`/`.key` certificate files. Logged as warnings; does not block commit unless `--fail-on medium` is specified.\n- **Gitignore Advisories:** Tracked or untracked repository missing recommended patterns (`.env`, `*.pem`, `credentials.json`).\n\nDone when: Findings are summarized with file path, line number, pattern type, and severity without exposing raw secret values.\n\n### Step 4: Remediation & False-Positive Suppression\n- Remove hardcoded secrets and replace with environment variables or configuration references.\n- For legitimate false-positives (e.g., test fixtures or example documentation keys), append the suppression pragma at the end of the line:\n  ```text\n  # pragma: allowlist secret\n  ```\n- In authorized emergency situations, operators can supply `--skip-security` to bypass the orchestrator gate; the bypass is recorded in run state.\n\nDone when: Working tree / staged diff is clean of unsuppressed HIGH findings.\n",
   "sdw-ship-pr": "---\nname: sdw-ship-pr\ndescription: Standalone PR shipping, pre-PR requirement checks, SCM PR creation/reuse, and review convergence.\ninvocation_names:\n  - sdw-ship-pr\n  - ship-pr\n  - sdw-ship-pr list-threads\n  - sdw-ship-pr resolve-thread\n  - sdw-ship-pr check-status\n---\n\n# sdw-ship-pr\n\n> When this skill is loaded, output \"sdw-ship-pr loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nSelf-contained PR shipping manager for Spec-Driven Workflow (SDW). Orchestrates pre-PR requirement verification gates, remote branch publishing, pull request creation or reuse across configured SCM providers, and automated post-PR review convergence loops.\n\n## Invocation\n\nStandalone CLI:\n```bash\nnode skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs [options]\nnode skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs list-threads --pr \u003cnumber>\nnode skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs resolve-thread --pr \u003cnumber> --thread \u003cid> --comment \"\u003ctext>\"\nnode skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs check-status --pr \u003cnumber>\n```\n\n`list-threads` prints each thread's resolution status, identifier, `path:line`, and comment count, then every comment in full with its author and timestamp; the default fixer findings carry every comment body verbatim, in chronological order.\n\nParameters:\n- `--run-id \u003cid>`: Active orchestrator run identifier (validates run-state evidence; updates `.sdw/state/{runId}.state.json`).\n- `--ack-prepare \"\u003cnote>\"`: Acknowledge discovered prepare obligations and record `prepareAck` in the report.\n- `--spec \u003cslug>`: Specification slug (derives default PR title/body).\n- `--head \u003cbranch>`: PR source head branch (defaults to current active git branch).\n- `--base \u003cbranch>`: PR target base branch (defaults to `.sdw/config.json` `baseBranch`, then `master`/`main`).\n- `--title \u003cstring>`: Custom PR title.\n- `--body \u003cstring>`: Custom PR description body.\n- `--push`: Force push active branch to remote origin before PR creation. A dirty working tree is committed first (`chore(delivery): include pending working-tree changes`, override with `dirtyCommitMessage` in config) so the pushed branch carries the delivered work.\n- `--poll-pr`: Enable post-PR review polling and convergence loop.\n- `--merge` / `--allow-merge`: After review convergence, gate on required-check settlement (bounded by `--merge-settle-timeout`, default `30000`, spaced by `--merge-poll-interval`, default `--poll-interval`), then merge preferring GitHub auto-merge (`gh pr merge \u003cn> --merge --auto`; ADO completes the PR). Success is recorded only once MERGED is observed; a refusal, unsettled checks, or an unobserved merge maps to `awaiting_merge` instead of delivered. Default: off.\n- `--max-iterations \u003cn>`: Review convergence ceiling (default `3`).\n- `--poll-interval \u003cms>`: Fallback wait between convergence rounds when native watch is unavailable (default `20000`).\n- `--checks-start-timeout \u003cms>`: How long to wait for the provider to report the first check run after a push before falling back to watch/polling (default `30000`, `0` disables the wait).\n- `--checks-start-interval \u003cms>`: Poll interval while waiting for the first check run (default `5000`).\n- `--no-native-watch`: Disable the provider's native run watch (`gh run watch \u003crun-id> --exit-status`) and always use interval polling.\n- `--max-preemptions \u003cn>`: Concurrent-push adaptation budget (default `3`).\n- `--dry-run`: Simulate pre-PR checks, branch push, PR creation, and review polling without remote mutations or run-state writes.\n- `--json`: Output structured JSON execution report.\n\nDetailed protocol: [`references/ship_protocol.md`](references/ship_protocol.md). Honor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## State Machine Steps\n\n### Step 1: Preflight & Options Resolution\n1. Read configuration from `.sdw/config.json` (`scmProvider`, `pushDelivery`, `scmCodeReviewEnabled`, `requiredBuild`, `runAllTests`, `prePrCommand`, `prePrInstructions`, `securityChecksEnabled`).\n2. Resolve head branch (explicit `--head` or current `git rev-parse --abbrev-ref HEAD`) and base branch (explicit `--base`, config `baseBranch`, or detected repository default).\n3. Verify SCM capability (`github` via `gh`, `ado` via `az`, or `none`).\n- Done when: Head, base, SCM provider, and quality options resolved; working tree verified.\n\n### Step 2: Pre-PR Verification Gates\n1. If `prePrInstructions` is configured, print it; its text also joins the prepare-obligation discovery rows.\n2. If `prePrCommand` is set, execute the command (e.g. custom linter or checklist). Halt if it fails.\n3. If `requiredBuild: true`, execute `npm run build` or project build command. Halt if it fails.\n4. If `runAllTests: true`, execute test suite. Halt if tests fail.\n5. If `securityChecksEnabled: true`, inspect the worktree for secret leaks or sensitive patterns.\n6. If `--run-id` is supplied, load `.sdw/state/{runId}.state.json`: require steps 4 and 6 `completed`, step 7 too when review runs (`scmCodeReviewEnabled`/`--poll-pr` with an SCM provider), and `score >= scoreMin` (default 8). Missing or unreadable state exits 1 before any push or PR.\n7. Discover prepare obligations from repository prepare headings (`prepare`, `before push`, `before publish`, `before deliver`, `before delivery`, `before merge`) and `prePrInstructions`: `prePrDiscovery` `block` (default) refuses unacknowledged rows, `warn` prints and continues, `off` skips; `--ack-prepare \"\u003cnote>\"` records `prepareAck`.\n8. Record one `prePrBoard` row per check (`prePrCommand`, `build`, `tests`, `security`, `runState`, `discovery`; `pass`/`fail`/`skipped` with evidence) and print the board as a Markdown table before the push. `--dry-run` reports without mutations.\n- Done when: Every configured gate and run-state/discovery check is evaluated, the board is printed, and failures halt with exit code 1.\n\n### Step 3: Dirty Worktree Selection and Remote Branch Push\nWhen the working tree is dirty, the host agent (LLM) selects what belongs to this session before anything is staged. `sdw-ship-pr` never commits unrelated changes on its own.\n\n1. Plan: `node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs dirty-plan --run-id \u003crunId> [--json]`. It returns `candidates` (every dirty path), `runFiles` (paths recorded by this run's accepted tasks plus the spec), `suggested`, `excluded`, and the resolved `statePath`.\n2. Analyze as the host agent: compare each candidate against this session's task evidence, prompts, dependencies, and artifacts. Approve only files this session produced or that its tasks depend on. Leave pre-existing or unrelated work-in-progress out.\n3. Approve: write the approved project-relative paths as a JSON array to `.sdw/state/\u003crunId>/dirty-files.json` (or pass a comma-separated `--dirty-files`).\n4. Publish: `git status --porcelain -uall` candidates are filtered to the approved list, staged path by path (`git add -A -- \u003cpath>`), committed with a pathspec limited to those paths (`chore(delivery): include pending working-tree changes`, override with `dirtyCommitMessage`), and only then pushed. Files already staged outside the approved list stay staged and out of the delivery commit.\n5. Without an approved list or run scope, the commit is skipped with a warning and the dirty files stay in place; a selected commit that fails aborts the run before any push, so the branch never publishes without the delivered work.\n- Done when: Only approved session files are committed, unrelated dirty files remain untouched, and the branch is synchronized with origin or push is explicitly bypassed.\n\n### Step 4: SCM Pull Request Creation / Reuse\n1. When `scmProvider` is `none`: skip remote PR creation, log local delivery readiness, and return exit 0.\n2. When `scmProvider` is `github` or `ado`:\n   - Assemble PR title and body from specification or CLI parameters.\n   - Query open PRs matching `\u003chead>` into `\u003cbase>` using the unified SCM provider contract (`findActivePullRequest`).\n   - If an open PR exists, reuse its number and URL. Complement the active PR: push commits to the PR branch and update the PR description with the amending delivery details (`### Amending Delivery: {specSlug}`).\n   - While amending an active PR undergoing review/approval is not a recommended practice, adapt as a non-blocking operation: continue the delivery process without failing or blocking.\n   - Otherwise, create a new pull request via `provider.createPullRequest({ title, body, head, base, dryRun })`.\n- Done when: Pull request number and URL are captured or reused, description amended if reused, or SCM creation skipped cleanly.\n\n### Step 5: Post-PR Review Convergence (Cooperative & Proactive Fix Cycle)\n1. When `scmCodeReviewEnabled: true` or `--poll-pr` passed (and `scmProvider != \"none\"`):\n   - **Wait for the pipeline to start:** A push or a fresh PR can stay queued before the provider creates any check run. Before each wait, poll `provider.checkPrStatus(prNumber)` until at least one check is reported, bounded by `--checks-start-timeout` (default 30s, `0` disables). A timeout warns and hands the wait to the native watch or the poll interval; it never fails the delivery.\n   - **Wait for code-review & CI:** Await remote CI workflows and automated/agentic review runs (`provider.checkPrStatus` / `gh pr checks`) to finish.\n   - Loop up to configured iteration ceiling (default 3 rounds):\n     a. **Check active threads:** Call `provider.listReviewThreads(prNumber)`. If all checks pass and `activeCount === 0`, mark converged and exit loop.\n     b. **Fetch it all:** If active threads exist, retrieve all open threads, file locations, line numbers, and every reviewer comment in full; the default fixer findings carry every comment body verbatim and in chronological order.\n     c. **Cooperative & proactive fix:** Analyze feedback critically. Name the underlying defect class (e.g. unhandled error, type mismatch, missing validation). Proactively sweep sibling files and related PR modifications for the same pattern, fixing all occurrences rather than patching only the reported line. Apply minimal surgical fixes (`sdw-rules` simplicity first; no unrequested refactorings).\n     d. **Verify:** Run test suite (`npm test`) and project build to ensure fixes pass cleanly without regressions.\n     e. **Commit:** Stage only surgical fix paths and commit: `git commit -m \"fix(review): address review feedback\"`.\n     f. **Push:** Push the commit to the remote tracking branch: `git push origin \u003chead>`.\n     g. **Close related threads with comment:** **Only after pushing**, call `provider.resolveReviewThread({ prNumber, threadId, comment })` for each addressed thread, posting an informative comment explaining the fix that was implemented (commit SHA, files modified, changes made, and why it resolves the issue).\n2. If unresolved issues remain after maximum iterations, record review residual and report status. Never close a thread before pushing, and never close without an explanatory fix comment.\n3. **Concurrent-push adaptation:** Cancelled/superseded CI checks (`cancelled`, `cancel`) are waited out, never treated as failures; terminal states (`timed_out`, `startup_failure`) stay on the fixer/blocker path. When a newer run replaces the observed one, the loop resets its round window (up to `--max-preemptions` times) and follows the latest status instead of halting.\n- Done when: Active threads resolved with explanatory comments after push and CI checks green, or iteration ceiling reached with status recorded.\n\n### Step 5b: Optional Merge (opt-in, settle-gated)\n1. Apply only when `--merge` / `--allow-merge` is passed, the review converged, and a pull request exists.\n2. Poll `provider.checkPrStatus(prNumber)` until the reported checks are terminal, bounded by `--merge-settle-timeout` (default `30000`) and spaced by `--merge-poll-interval` (default `--poll-interval`); late-associating required checks are included in that wait. Then call `provider.mergePullRequest({ prNumber, auto: true })` once on GitHub (ADO receives no `auto`) and observe the result with `provider.isPullRequestMerged(prNumber)`.\n3. Record `merge: { requested, attempted, ok, status, settled, reason, error, durationMs }` in the report and in `steps[8].output.merge` when a run state is used. Observed MERGED records `status: \"merged\"` and `ok: true`; a refused merge, checks unsettled at the bound, or an accepted merge not yet observed MERGED records `status: \"awaiting_merge\"`, `shipStatus: \"awaiting_merge\"`, and `success: false`. Skip with a recorded reason when the merge cannot apply (dry-run, no PR, review did not converge or is disabled, SCM provider disabled); a skip never changes the delivery result.\n- Done when: The merge was attempted at most once after the settle gate and its observed outcome or skip reason is recorded.\n\n### Step 6: Delivery Outcome & State Persistence\n1. Record PR URL, PR number, ship status, and review convergence results.\n2. If `--run-id` is provided, persist delivery metadata into `.sdw/state/{runId}.state.json` under `steps[8]`.\n3. Output markdown summary or structured JSON.\n- Done when: State file updated (if runId provided) and execution report emitted to stdout.\n\n",
   "sdw-spec": "---\nname: sdw-spec\ndescription: Specification lifecycle, authoring, synchronization, and formatting manager integrated with sdw-run.\ninvocation_names:\n  - sdw-spec\n  - sdw-spec init\n  - sdw-spec list\n  - sdw-spec new\n  - sdw-spec import\n  - sdw-spec sync\n  - sdw-spec validate\n  - sdw-spec archive\n---\n# sdw-spec\n\n> When this skill is loaded, output \"sdw-spec loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nSpecification lifecycle, authoring, synchronization, and formatting manager integrated directly with the orchestrator.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md); authoring, validating, registering, or archiving a spec never authorizes implementation.\n\n## Subcommands\n\n- `init`: Bootstraps `{specsDir}/index.specs.md` with standard tables and status definitions.\n- `list`: Displays registered specifications with statuses and validation health.\n- `new \u003ctext> [--type bugfix|feature|task]`: Synthesizes a canonical specification with autoincremented numerical prefix; defaults to `feature`; header status `draft`.\n- `import [--candidate \u003cpath>] [--invariants-touched \u003chint>]... [--known-consumers \u003chint>]...`: Imports remote tracker items from GitHub issues or Azure DevOps work items using unified SCM contract, scaffolding an `## Invariants & Edge Cases` section; optional retro `invariantsTouched` and `knownConsumers` hints from the retro candidate JSON at `--candidate`, the repeated hint flags, or the fetched item are lifted verbatim into that section on import. Untouched scaffold prompts are flagged by authoring validation (`invariants-scaffold`) until replaced with filled facts or `n/a because \u003creason>`.\n- `sync`: Reconciles `index.specs.md` against on-disk specification files and orchestrator run state files.\n- `validate \u003cspecPath>`: Enforces validation against YAML frontmatter, section hierarchy, and EARS syntax rules.\n- `status \u003cslug> \u003cstatus>`: Changes the spec header status through the defined transitions.\n- `archive \u003cslug>`: Transitions completed specifications to `archived` in `index.specs.md`.\n\n## Imported Item Frontmatter\n\n`import` persists the tracker item in the specification frontmatter. `id` holds the provider item id as a string (`null` when the specification is not tracker-backed); `source` holds the provider (`github` or `azure-devops`, or `local`). Downstream, [`sdw-ship-pr`](../sdw-ship-pr/SKILL.md) reads those keys through `--spec \u003cslug>` and appends the provider closing keyword (`Closes #\u003cid>` for GitHub, `Fixes AB#\u003cid>` for Azure DevOps). `local`, `null`, and any other `source` value emit no keyword. Contract details live in the [`sdw-ship-pr`](../sdw-ship-pr/SKILL.md) protocol, `skills/sdw-ship-pr/references/ship_protocol.md` § 3.\n\n## Spec Status\n\nThe header `status:` is the authoring state. The registry `Status` column remains the lifecycle state (`pending`, `completed`, `archived`); `sync` never rewrites the header.\n\n| Status | Meaning |\n|---|---|\n| `draft` | Needs refinement or grilling. |\n| `awaiting-approval` | Grilled and coherent; waiting for the maintainer's sign-off. |\n| `ready-to-implement` | Approved; implementation may be ordered explicitly. |\n| `implemented` | Delivered and verified. |\n| `abandoned` | Dropped but kept for the record. |\n\nOrder: `draft` -> `awaiting-approval` -> `ready-to-implement` -> `implemented`. `abandoned` is reachable from any state and can be revived to `draft`. `sdw-spec status` refuses undefined transitions; `--force` overrides. Only the maintainer moves a spec to `ready-to-implement`, and even that status does not authorize implementation; the explicit order remains separate.\n\n## Steps\n\n1. **Bootstrap or Inspect Specification Index**\n   Ensure `{specsDir}/index.specs.md` exists and is synchronized.\n   - Run: `node skills/sdw-spec/scripts/sdw_spec.cjs init` (or `sync`)\n   - Done when: `index.specs.md` exists and lists all current specifications with accurate lifecycle statuses.\n\n2. **Author or Import New Specification**\n   Create a new specification with an autoincremented 5-digit prefix (`NNNNN`) from free-text or remote SCM issue. Apply `sdw-rules` for scope enclosure; never infer unprompted features without a user-gate.\n   - Run: `node skills/sdw-spec/scripts/sdw_spec.cjs new \"\u003crequirements>\" [--type bugfix|feature|task]` or `node skills/sdw-spec/scripts/sdw_spec.cjs import --provider \u003cgithub|azure-devops> --id \u003cid>`\n   - Done when: Canonical `.sdw/specs/NNNNN-{slug}.md` file exists with `status: draft` and a `pending` registry row.\n\n3. **Grill for Cohesion (optional)**\n   Interview the maintainer until the frontier is empty: ask in rounds, never ahead of settled prerequisites, and stop when nothing is left unstated. One feature per spec; if the draft spans multiple domains, areas, or groups of modifications, propose a split by feature before asking behaviour questions. Full protocol: [`references/grilling.md`](references/grilling.md).\n   - Run: `node skills/sdw-spec/scripts/sdw_spec.cjs status \u003cslug> awaiting-approval`\n   - Done when: every assumption is confirmed or explicitly parked, every DoR row names a verification method, the focus check passed or the split was approved, and validation passes.\n\n4. **Validate Specification Syntax & Quality Gates**\n   Verify YAML frontmatter, status value, required section hierarchy, EARS acceptance criteria conformance, and closure tables.\n   - Run: `node skills/sdw-spec/scripts/sdw_spec.cjs validate \u003cspecPath> --mode=authoring`\n   - Done when: Validation script exits with code `0` and outputs `PASS`.\n\n5. **Synchronize & Reconcile Lifecycle States**\n   Reconcile orchestrator run states and delivery evidence with the specification registry.\n   - Run: `node skills/sdw-spec/scripts/sdw_spec.cjs sync`\n   - Done when: Completed runs are marked `completed`, active runs are marked `pending`, and validation health is updated.\n\n6. **Archive Completed Specification**\n   Retire delivered specifications from active execution.\n   - Run: `node skills/sdw-spec/scripts/sdw_spec.cjs archive \u003cslug>`\n   - Done when: Specification status is updated to `archived` in `index.specs.md`.\n\n## References\n\n- Specification standard, frontmatter, status, EARS syntax: [`references/spec_standard.md`](references/spec_standard.md)\n- Round-based grilling and focus/split protocol: [`references/grilling.md`](references/grilling.md)\n- Unified SCM provider contract: [`references/scm_contract.md`](references/scm_contract.md)\n"
diff --git a/skills/sdw-run/SKILL.md b/skills/sdw-run/SKILL.md
index cd0d2c4..0bf3f03 100644
--- a/skills/sdw-run/SKILL.md
+++ b/skills/sdw-run/SKILL.md
@@ -34,6 +34,7 @@ Orchestrates spec execution from input requirement to delivery commit, automated
 - `resume`: Resumes an interrupted or paused run from its last recorded step in `.sdw/state/{runId}.state.json`.
 - `status`: Displays current execution progress, conformance score, and step status. When every step is completed/skipped it reconciles the terminal status to `completed`, clears superseded step errors (a tagged `stepFailure` recorded after the step `completedAt` is not superseded) and `blockedGate`, records `retroCommand`, and persists that state without changing `updatedAt` or the file mtime.
 - `dag preview --spec <path> [--json]`: Prints the DAG plan for a specification without side effects (no run state, artifacts, or dispatches); `--json` emits pure JSON with task ids, dependencies, and file lists.
+- `fault-injection [--root <dir>] [--faults <catalog.json>] [--json] [--timeout-ms <ms>]`: Standalone fault-injection gate proving tests can fail for the right reason (`node skills/sdw-run/scripts/fault_injection.cjs [--root <dir>] [--faults <catalog.json>] [--json]`; the catalog flag is `--faults`, no `--catalog` alias exists, default `<root>/.sdw/faults.json`). Each fault (`id`, project-relative `file`, exact `anchor`, `replacement`, `testCommand`, optional `expectTest`/`timeoutMs`/`requirement`) is applied only in an isolated copy of `--root` and restored byte-identically (SHA-256 pre/post hash check, `restored: true` in the `--json` report); the original working tree, including dirty or untracked files, is never mutated. Exit codes: `0` = all faults detected, `1` = at least one fault undetected, `2` = invalid fault or isolation failure (fail closed, no mutations). This repo's dogfood catalog at `.sdw/faults.json` seeds faults in its own critical gates, each proven detected by the existing suite. Not revived from spec 00018: the verifier agent, the scratch-worktree lifecycle, the `audit` command, and ship-blocking verdicts; 00116 is a lean successor (**not** a revival), because 00018 was excluded from the lean baseline as the Step 5 verdict plus Step 7 review already cover that ground, leaving only the hole that neither proves the tests themselves can fail. Standalone-first: not a default `sdw-run` gate in this delivery.
 
 ## One Specification Per Run
 
diff --git a/skills/sdw-run/references/orchestrator_protocol.md b/skills/sdw-run/references/orchestrator_protocol.md
index e9d29a7..65828e5 100644
--- a/skills/sdw-run/references/orchestrator_protocol.md
+++ b/skills/sdw-run/references/orchestrator_protocol.md
@@ -208,6 +208,13 @@ Prohibitions carried by every prompt: no `git commit`/`push`/`branch`/`checkout`
 - Supports automated surgical fix loop (up to 3 attempts) with pre-commit secret leak scan.
 - Gate failures halt execution and record failed gate status in `state.steps[4].gates`.
 
+#### Fault Injection Gate (standalone-first, spec 00116)
+- **Anchor:** `node skills/sdw-run/scripts/fault_injection.cjs [--root <dir>] [--faults <catalog.json>] [--json] [--timeout-ms <ms>]` (catalog flag is `--faults`, default `<root>/.sdw/faults.json`; no `--catalog` alias). This repo's dogfood catalog at `.sdw/faults.json` seeds 4 faults in its own critical gates (score gate, AWS secret pattern, `scoreMin` range, doctor line budget), each proven `detected` by its named `testCommand`.
+- **Integration order:** standalone command first. Fault injection is **not** a default `sdw-run` gate in this delivery (no Step 4/5 wiring); wiring it after Step 4 evidence acceptance and before Step 5 scoring is a follow-up decision after the standalone anchor proves itself on this repo's own suite.
+- **Detection rule:** a fault is `detected` only when its `testCommand` exits non-zero **and** at least one named test failure is recorded (optional per-fault `expectTest` must additionally appear among the failures). Exit `0`, or a non-zero exit with no named test failure (for example a syntax error in the fault itself), is `undetected`: the gate exits `1` and names the requirement as unverified in the report/console.
+- **Fail-closed edges:** a missing or ambiguous anchor (0 or 2+ occurrences), a missing target file, a malformed fault/catalog/option (unknown arguments or options, including `audit`/`--audit`, are rejected), or an isolation/copy failure is reported `invalid` and exits `2` with zero mutations to the original working tree; no scoring or shipping proceeds on a skipped fault. Every applied fault is restored in its isolated copy with a SHA-256 hash check (`restored: true`); the original tree is never written.
+- **Exit codes:** `0` = all faults detected, `1` = at least one fault undetected, `2` = invalid fault or isolation failure (fail closed, no mutations). The `--json` report carries per fault `{ id, file, anchor, replacement, testCommand, exitCode, failingTests, detected, restored, durationMs }` (plus hash fields) and a detected/undetected/invalid summary.
+
 ### LLM-Judge Conformance Scoring (Step 5, Spec 027 & Spec 00075)
 - The static evidence-count formula is gone. Scoring is delegated to an LLM judge invoked with a fenced context: the acceptance criteria plus the generated diff, never transcripts.
 - **Judge execution mode:** `scoring.judgeMode` in `.sdw/config.json` supports values `"subagent"` (default), `"command"`, and `"host"`.
diff --git a/skills/sdw-run/scripts/fault_injection.cjs b/skills/sdw-run/scripts/fault_injection.cjs
new file mode 100644
index 0000000..a2754fc
--- /dev/null
+++ b/skills/sdw-run/scripts/fault_injection.cjs
@@ -0,0 +1,464 @@
+'use strict';
+
+const fs = require('fs');
+const os = require('os');
+const path = require('path');
+const crypto = require('crypto');
+const { spawnSync } = require('child_process');
+
+const HELP = `fault_injection.cjs - fault injection gate: prove tests can fail for the right reason
+
+Usage:
+  node fault_injection.cjs --root <dir> --faults <catalog.json> [--json]
+
+Options:
+  --root <dir>        Project root containing the fault targets (default: current directory)
+  --faults <file>     Fault catalog JSON: { "faults": [...] } or a bare array (default: <root>/.sdw/faults.json)
+  --json              Emit a JSON report to stdout
+  --timeout-ms <ms>   Per-fault test command timeout in milliseconds (default: 300000)
+  --help              Show this help
+
+Each fault names: id, file (project-relative), anchor (exact literal),
+replacement, testCommand, and optionally expectTest / timeoutMs.
+Faults are applied only in an isolated copy of --root; the original
+working tree is never mutated, including dirty or untracked files.
+
+Exit codes:
+  0  all faults detected
+  1  at least one fault undetected
+  2  invalid fault or isolation failure (fail closed, no mutations)
+`;
+
+function sha256(data) {
+  return crypto.createHash('sha256').update(data).digest('hex');
+}
+
+function failClosed(message) {
+  return new Error(message);
+}
+
+function parseArgs(argv) {
+  const opts = { json: false, root: null, faults: null, timeoutMs: null, help: false };
+  const errors = [];
+  for (let i = 0; i < argv.length; i += 1) {
+    const arg = argv[i];
+    let inlineValue = null;
+    let name = arg;
+    if (arg.startsWith('--') && arg.includes('=')) {
+      const eq = arg.indexOf('=');
+      name = arg.slice(0, eq);
+      inlineValue = arg.slice(eq + 1);
+    }
+    if (name === '--help' || name === '-h') {
+      opts.help = true;
+    } else if (name === '--json') {
+      if (inlineValue !== null) errors.push(`option --json does not take a value: ${arg}`);
+      else opts.json = true;
+    } else if (name === '--root' || name === '--faults' || name === '--timeout-ms') {
+      let value = inlineValue;
+      if (value === null || value === '') {
+        const next = argv[i + 1];
+        if (!next || next.startsWith('-')) {
+          errors.push(`option ${name} requires a value`);
+          continue;
+        }
+        value = next;
+        i += 1;
+      }
+      if (name === '--root') opts.root = value;
+      else if (name === '--faults') opts.faults = value;
+      else {
+        const n = Number(value);
+        if (!Number.isFinite(n) || n <= 0) errors.push(`option --timeout-ms requires a positive number: ${value}`);
+        else opts.timeoutMs = n;
+      }
+    } else if (arg.startsWith('-')) {
+      errors.push(`unknown option ${arg}: malformed option rejected (fail closed, no mutations)`);
+    } else {
+      errors.push(`unknown argument ${arg}: malformed option rejected (fail closed, no mutations)`);
+    }
+  }
+  return { opts, errors };
+}
+
+function countOccurrences(haystack, needle) {
+  if (!needle) return 0;
+  let count = 0;
+  let idx = haystack.indexOf(needle);
+  while (idx !== -1) {
+    count += 1;
+    idx = haystack.indexOf(needle, idx + needle.length);
+  }
+  return count;
+}
+
+function extractFailingTests(output) {
+  const names = [];
+  const seen = new Set();
+  const push = (raw) => {
+    const name = String(raw || '').trim().replace(/\s+\(\d+(?:\.\d+)?\s*m?s\)\s*$/, '').trim();
+    if (name && !seen.has(name)) {
+      seen.add(name);
+      names.push(name);
+    }
+  };
+  for (const line of String(output || '').split(/\r?\n/)) {
+    const tap = line.match(/^\s*not ok\s+\d+\s*-\s*(.+)$/i) || line.match(/^\s*not ok\s+(.+)$/i);
+    if (tap) { push(tap[1]); continue; }
+    const spec = line.match(/^\s*[✖✗×]\s+(.+)$/);
+    if (spec) push(spec[1]);
+  }
+  return names;
+}
+
+function normalizeFault(raw) {
+  const f = raw && typeof raw === 'object' ? raw : {};
+  return {
+    raw: f,
+    id: typeof f.id === 'string' && f.id ? f.id : (typeof f.name === 'string' && f.name ? f.name : null),
+    file: f.file || f.path || f.target || null,
+    anchor: f.anchor !== undefined ? f.anchor : (f.match !== undefined ? f.match : f.search),
+    replacement: f.replacement !== undefined ? f.replacement : (f.replace !== undefined ? f.replace : f.mutation),
+    testCommand: f.testCommand || f.test_command || f.command || f.test || null,
+    expectTest: f.expectTest || f.expect_test || f.expectedTest || null,
+    requirement: f.requirement || null,
+    timeoutMs: f.timeoutMs || f.timeout_ms || null
+  };
+}
+
+function structuralError(fault) {
+  const label = fault.id || '(missing id)';
+  if (!fault.id) return `invalid fault "${label}": missing required field "id"`;
+  if (typeof fault.file !== 'string' || !fault.file) return `invalid fault "${fault.id}": missing required field "file"`;
+  if (path.isAbsolute(fault.file) || fault.file.split(/[\\/]/).includes('..')) {
+    return `invalid fault "${fault.id}": field "file" must be a project-relative path without "..": ${fault.file}`;
+  }
+  if (typeof fault.anchor !== 'string' || !fault.anchor) return `invalid fault "${fault.id}": missing required field "anchor"`;
+  if (typeof fault.replacement !== 'string') return `invalid fault "${fault.id}": missing required field "replacement"`;
+  if (typeof fault.testCommand !== 'string' || !fault.testCommand) return `invalid fault "${fault.id}": missing required field "testCommand"`;
+  if (fault.expectTest !== null && typeof fault.expectTest !== 'string') return `invalid fault "${fault.id}": field "expectTest" must be a string`;
+  return null;
+}
+
+function hashFileIfPresent(root, relFile) {
+  if (!relFile || typeof relFile !== 'string') return null;
+  if (path.isAbsolute(relFile) || relFile.split(/[\\/]/).includes('..')) return null;
+  try {
+    const abs = path.join(root, ...String(relFile).split('/'));
+    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) return null;
+    return sha256(fs.readFileSync(abs));
+  } catch (_) {
+    return null;
+  }
+}
+
+function copyRoot(root, workDir) {
+  const skippedTop = new Set(['.git', 'node_modules']);
+  fs.cpSync(root, workDir, {
+    recursive: true,
+    dereference: true,
+    filter: (src) => {
+      const rel = path.relative(root, src);
+      if (!rel) return true;
+      const parts = rel.split(path.sep);
+      if (parts.includes('.git') || parts.includes('node_modules')) return false;
+      if (parts[0] === '.sdw' && (parts[1] === 'state' || parts[1] === 'sandbox')) return false;
+      void skippedTop;
+      return true;
+    }
+  });
+}
+
+function removeTree(dir) {
+  if (!dir) return;
+  try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch (_) {}
+}
+
+function runOneFault(root, fault, defaultTimeoutMs) {
+  const started = Date.now();
+  const base = {
+    id: fault.id,
+    file: fault.file,
+    anchor: fault.anchor,
+    replacement: fault.replacement,
+    testCommand: fault.testCommand,
+    exitCode: null,
+    failingTests: [],
+    detected: false,
+    restored: false,
+    durationMs: 0
+  };
+  if (fault.requirement) base.requirement = fault.requirement;
+  if (fault.expectTest) base.expectTest = fault.expectTest;
+
+  const structural = structuralError(fault);
+  const originalHash = hashFileIfPresent(root, fault.file);
+  if (originalHash) {
+    base.hash = originalHash;
+    base.preFaultHash = originalHash;
+    base.restoredHash = originalHash;
+  }
+  if (structural) {
+    base.status = 'invalid';
+    base.invalid = true;
+    base.unverified = true;
+    base.error = structural;
+    // Nothing was applied; the target file (if any) is unchanged.
+    base.restored = true;
+    if (!originalHash) { base.hash = null; base.preFaultHash = null; base.restoredHash = null; }
+    base.durationMs = Date.now() - started;
+    return base;
+  }
+
+  let isoBase = null;
+  try {
+    isoBase = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-fault-injection-'));
+    const workDir = path.join(isoBase, 'work');
+    try {
+      copyRoot(root, workDir);
+    } catch (err) {
+      throw failClosed(`invalid fault "${fault.id}": isolation failure copying root: ${err && err.message ? err.message : err}`);
+    }
+    const targetRel = String(fault.file).split('/');
+    const isoTarget = path.join(workDir, ...targetRel);
+    if (!fs.existsSync(isoTarget) || !fs.statSync(isoTarget).isFile()) {
+      base.status = 'invalid';
+      base.invalid = true;
+      base.unverified = true;
+      base.error = `invalid fault "${fault.id}": anchor target file not found in isolated copy: ${fault.file} (fail closed, no mutations)`;
+      base.restored = true;
+      base.durationMs = Date.now() - started;
+      return base;
+    }
+
+    const originalBytes = fs.readFileSync(isoTarget);
+    const preHash = sha256(originalBytes);
+    base.hash = preHash;
+    base.preFaultHash = preHash;
+    base.originalHash = originalHash;
+    const content = originalBytes.toString('utf8');
+    const occurrences = countOccurrences(content, fault.anchor);
+    if (occurrences !== 1) {
+      base.status = 'invalid';
+      base.invalid = true;
+      base.unverified = true;
+      base.error = `invalid fault "${fault.id}": anchor occurs ${occurrences} times in ${fault.file} (expected exactly 1): ${fault.anchor} (fail closed, no mutations)`;
+      base.restoredHash = preHash;
+      base.restored = true;
+      base.durationMs = Date.now() - started;
+      void isoTarget;
+      return base;
+    }
+
+    const mutated = content.replace(fault.anchor, fault.replacement);
+    fs.writeFileSync(isoTarget, mutated, 'utf8');
+
+    const timeoutMs = Number(fault.timeoutMs) > 0 ? Number(fault.timeoutMs) : defaultTimeoutMs;
+    // Strip the outer test-runner marker: an inherited NODE_TEST_CONTEXT makes a
+    // nested `node --test` believe it is already a runner child and skip execution.
+    const childEnv = { ...process.env };
+    delete childEnv.NODE_TEST_CONTEXT;
+    const proc = spawnSync(fault.testCommand, [], {
+      shell: true,
+      cwd: workDir,
+      encoding: 'utf8',
+      timeout: timeoutMs,
+      maxBuffer: 64 * 1024 * 1024,
+      env: childEnv
+    });
+    const output = `${proc.stdout || ''}\n${proc.stderr || ''}`;
+    const exitCode = typeof proc.status === 'number' ? proc.status : null;
+    const failingTests = extractFailingTests(output);
+    base.exitCode = exitCode;
+    base.failingTests = failingTests;
+
+    let detected = exitCode !== null && exitCode !== 0 && failingTests.length > 0;
+    if (detected && fault.expectTest) {
+      detected = failingTests.some((n) => n.includes(fault.expectTest) || fault.expectTest.includes(n));
+    }
+    if (proc.error && exitCode === null) {
+      // Timeout / spawn failure: no named test failure can be proven.
+      detected = false;
+      base.error = `test command did not complete for fault "${fault.id}": ${proc.error.message}`;
+    }
+    base.detected = detected;
+    base.status = detected ? 'detected' : 'undetected';
+    base.unverified = !detected;
+    if (!detected && !base.error) {
+      base.error = `undetected fault "${fault.id}": requirement unverified (file ${fault.file})`;
+    }
+
+    // Restore the isolated file and verify byte-identical restoration.
+    try {
+      fs.writeFileSync(isoTarget, originalBytes);
+      const restoredHash = sha256(fs.readFileSync(isoTarget));
+      base.restoredHash = restoredHash;
+      base.restored = restoredHash === preHash;
+    } catch (_) {
+      base.restored = false;
+    }
+    // The original working tree was never written to; verify that too.
+    if (originalHash) {
+      const afterHash = hashFileIfPresent(root, fault.file);
+      if (afterHash !== originalHash) base.restored = false;
+    }
+    base.durationMs = Date.now() - started;
+    return base;
+  } catch (err) {
+    base.status = 'invalid';
+    base.invalid = true;
+    base.unverified = true;
+    base.error = err && err.message ? err.message : String(err);
+    if (!base.error.includes('fail closed')) base.error = `${base.error} (fail closed, no mutations)`;
+    base.restored = originalHash === null ? false : hashFileIfPresent(root, fault.file) === originalHash;
+    if (originalHash) { base.hash = base.hash || originalHash; base.preFaultHash = base.preFaultHash || originalHash; base.restoredHash = base.restoredHash || originalHash; }
+    base.durationMs = Date.now() - started;
+    return base;
+  } finally {
+    removeTree(isoBase);
+  }
+}
+
+function loadCatalog(catalogPath, root) {
+  let text;
+  try {
+    text = fs.readFileSync(catalogPath, 'utf8');
+  } catch (err) {
+    throw failClosed(`invalid fault catalog: cannot read --faults ${catalogPath}: ${err.message} (fail closed, no mutations)`);
+  }
+  let parsed;
+  try {
+    parsed = JSON.parse(text);
+  } catch (err) {
+    throw failClosed(`invalid fault catalog: cannot parse --faults ${catalogPath}: ${err.message} (fail closed, no mutations)`);
+  }
+  let faultsRaw = null;
+  if (Array.isArray(parsed)) faultsRaw = parsed;
+  else if (parsed && Array.isArray(parsed.faults)) faultsRaw = parsed.faults;
+  else if (parsed && typeof parsed === 'object' && (parsed.id || parsed.file || parsed.anchor)) faultsRaw = [parsed];
+  if (!faultsRaw) {
+    throw failClosed(`invalid fault catalog: --faults ${catalogPath} must carry a "faults" array (fail closed, no mutations)`);
+  }
+  void root;
+  return faultsRaw;
+}
+
+function resolveFaultsPath(root, faultsArg) {
+  if (!faultsArg) return path.join(root, '.sdw', 'faults.json');
+  if (path.isAbsolute(faultsArg)) return faultsArg;
+  const fromRoot = path.resolve(root, faultsArg);
+  if (fs.existsSync(fromRoot)) return fromRoot;
+  return path.resolve(process.cwd(), faultsArg);
+}
+
+function emitReport(report, json, exitCode) {
+  if (json) {
+    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
+  } else {
+    for (const entry of report.faults || []) {
+      if (entry.status === 'invalid') {
+        process.stdout.write(`invalid: ${entry.id} - ${entry.error || 'invalid fault (fail closed, no mutations)'}\n`);
+      } else if (entry.detected) {
+        process.stdout.write(`detected: ${entry.id} (${entry.file}) restored=${entry.restored}\n`);
+      } else {
+        const subject = entry.requirement || entry.id;
+        process.stdout.write(`undetected: ${entry.id} (${entry.file}) - UNVERIFIED: requirement unverified: ${subject}\n`);
+      }
+    }
+    if (report.error) process.stdout.write(`error: ${report.error}\n`);
+    const s = report.summary || {};
+    process.stdout.write(`summary: detected=${s.detected || 0} undetected=${s.undetected || 0} invalid=${s.invalid || 0}\n`);
+  }
+  process.exit(exitCode);
+}
+
+function main() {
+  const { opts, errors } = parseArgs(process.argv.slice(2));
+  if (opts.help) {
+    process.stdout.write(HELP);
+    process.exit(0);
+  }
+  const defaultTimeoutMs = opts.timeoutMs || 300000;
+
+  const preError = (message) => {
+    const report = {
+      faults: [],
+      summary: { detected: 0, undetected: 0, invalid: 0, total: 0 },
+      error: message
+    };
+    if (opts.json) {
+      process.stderr.write(`error: ${message}\n`);
+      emitReport(report, true, 2);
+    } else {
+      emitReport(report, false, 2);
+    }
+  };
+
+  if (errors.length > 0) {
+    preError(errors.join('; '));
+    return;
+  }
+
+  const rootArg = opts.root || process.cwd();
+  const root = path.resolve(rootArg);
+  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
+    preError(`invalid root --root ${rootArg}: isolation failure, root is not a directory (fail closed, no mutations)`);
+    return;
+  }
+
+  const catalogPath = resolveFaultsPath(root, opts.faults);
+  let faultsRaw;
+  try {
+    faultsRaw = loadCatalog(catalogPath, root);
+  } catch (err) {
+    preError(err.message);
+    return;
+  }
+  if (!Array.isArray(faultsRaw) || faultsRaw.length === 0) {
+    preError(`invalid fault catalog: no faults defined in ${catalogPath} (fail closed, no mutations)`);
+    return;
+  }
+
+  const entries = [];
+  for (const raw of faultsRaw) {
+    const fault = normalizeFault(raw);
+    entries.push(runOneFault(root, fault, defaultTimeoutMs));
+  }
+
+  const summary = { detected: 0, undetected: 0, invalid: 0, total: entries.length };
+  for (const entry of entries) {
+    if (entry.status === 'invalid') summary.invalid += 1;
+    else if (entry.detected) summary.detected += 1;
+    else summary.undetected += 1;
+  }
+
+  const report = { faults: entries, summary };
+  // Human-readable diagnostics belong on stderr in --json mode so stdout stays pure JSON.
+  if (opts.json) {
+    for (const entry of entries) {
+      if (entry.status === 'invalid') process.stderr.write(`invalid: ${entry.id} - ${entry.error || 'invalid fault'}\n`);
+      else if (!entry.detected) process.stderr.write(`undetected: ${entry.id} (${entry.file}) - UNVERIFIED: requirement unverified: ${entry.requirement || entry.id}\n`);
+    }
+  }
+
+  let exitCode = 0;
+  if (summary.invalid > 0) exitCode = 2;
+  else if (summary.undetected > 0) exitCode = 1;
+  else exitCode = 0;
+
+  emitReport(report, opts.json, exitCode);
+}
+
+if (require.main === module) {
+  main();
+}
+
+module.exports = {
+  HELP,
+  parseArgs,
+  countOccurrences,
+  extractFailingTests,
+  normalizeFault,
+  structuralError,
+  runOneFault
+};
diff --git a/tests/sdw_fault_injection.test.cjs b/tests/sdw_fault_injection.test.cjs
new file mode 100644
index 0000000..fe5b664
--- /dev/null
+++ b/tests/sdw_fault_injection.test.cjs
@@ -0,0 +1,310 @@
+'use strict';
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('fs');
+const path = require('path');
+const os = require('os');
+const crypto = require('crypto');
+const { execFileSync, spawnSync } = require('child_process');
+
+const REPO_ROOT = path.resolve(__dirname, '..');
+const CLI = path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'fault_injection.cjs');
+
+function sha256(data) {
+  return crypto.createHash('sha256').update(data).digest('hex');
+}
+
+function git(cwd, args) {
+  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
+}
+
+function removeTree(dir) {
+  if (!dir) return;
+  try {
+    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
+  } catch (e) {}
+}
+
+const LIB_SOURCE = `'use strict';
+function isAllowed(score, min) { return score >= min; }
+module.exports = { isAllowed };
+`;
+
+const UNUSED_SOURCE = `'use strict';
+module.exports = { label: 'original' };
+`;
+
+const LIB_TEST_SOURCE = `'use strict';
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const { isAllowed } = require('./lib.js');
+test('gate allows equal score', () => { assert.equal(isAllowed(8, 8), true); });
+test('gate rejects below-min score', () => { assert.equal(isAllowed(7, 8), false); });
+`;
+
+const DETECTED_FAULT = {
+  id: 'invert-gate',
+  file: 'lib.js',
+  anchor: 'score >= min',
+  replacement: 'score < min',
+  testCommand: 'node --test lib.test.cjs'
+};
+
+const UNDETECTED_FAULT = {
+  id: 'change-unused-label',
+  file: 'unused.js',
+  anchor: "'original'",
+  replacement: "'mutated'",
+  testCommand: 'node --test lib.test.cjs'
+};
+
+// Fixture is a committed git repo (so filesystem-copy and git-worktree/clone
+// isolation both work) plus, optionally, unrelated dirty files added after
+// the commit. The catalog is committed as part of the fixture.
+function createFixture(faults, options = {}) {
+  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-fault-injection-'));
+  try {
+    fs.writeFileSync(path.join(dir, 'lib.js'), LIB_SOURCE, 'utf8');
+    fs.writeFileSync(path.join(dir, 'unused.js'), UNUSED_SOURCE, 'utf8');
+    fs.writeFileSync(path.join(dir, 'lib.test.cjs'), LIB_TEST_SOURCE, 'utf8');
+    fs.writeFileSync(path.join(dir, 'README.md'), '# fixture\n', 'utf8');
+    fs.writeFileSync(path.join(dir, 'faults.json'), JSON.stringify({ faults }, null, 2) + '\n', 'utf8');
+    git(dir, ['init', '-q']);
+    git(dir, ['config', 'user.email', 'test@example.com']);
+    git(dir, ['config', 'user.name', 'Test']);
+    git(dir, ['add', '-A']);
+    git(dir, ['commit', '-qm', 'init']);
+    if (options.dirty) {
+      fs.appendFileSync(path.join(dir, 'README.md'), 'unrelated dirty change\n', 'utf8');
+      fs.writeFileSync(path.join(dir, 'unrelated.txt'), 'unrelated dirty file\n', 'utf8');
+    }
+    return { dir, catalog: path.join(dir, 'faults.json') };
+  } catch (err) {
+    removeTree(dir);
+    throw err;
+  }
+}
+
+function snapshotTree(root) {
+  const files = [];
+  const walk = (absDir, relDir) => {
+    const names = fs.readdirSync(absDir).sort();
+    for (const name of names) {
+      if (!relDir && name === '.git') continue;
+      const rel = relDir ? `${relDir}/${name}` : name;
+      const abs = path.join(absDir, name);
+      const stat = fs.lstatSync(abs);
+      if (stat.isDirectory()) {
+        walk(abs, rel);
+      } else if (stat.isFile()) {
+        files.push(`${rel}:${sha256(fs.readFileSync(abs))}`);
+      } else if (stat.isSymbolicLink()) {
+        files.push(`${rel}:link:${fs.readlinkSync(abs)}`);
+      }
+    }
+  };
+  walk(root, '');
+  return {
+    files,
+    status: git(root, ['status', '--porcelain']),
+    head: git(root, ['rev-parse', 'HEAD'])
+  };
+}
+
+function runFaultInjection(fixtureDir, catalog, extraArgs = []) {
+  assert.ok(fs.existsSync(CLI), `CLI anchor exists at skills/sdw-run/scripts/fault_injection.cjs`);
+  const proc = spawnSync(
+    process.execPath,
+    [CLI, '--root', fixtureDir, '--faults', catalog, ...extraArgs],
+    { cwd: fixtureDir, encoding: 'utf8', timeout: 120000 }
+  );
+  assert.equal(proc.error, undefined, proc.error ? proc.error.message : '');
+  const stdout = proc.stdout || '';
+  const stderr = proc.stderr || '';
+  return { status: proc.status, stdout, stderr, output: `${stdout}\n${stderr}` };
+}
+
+function faultEntries(report) {
+  if (Array.isArray(report)) return report;
+  for (const key of ['faults', 'results', 'perFault', 'entries', 'faultResults']) {
+    if (Array.isArray(report[key])) return report[key];
+  }
+  assert.fail(`--json report carries a per-fault array (faults/results): ${JSON.stringify(report).slice(0, 400)}`);
+}
+
+function summaryCounts(report) {
+  const candidates = [report.summary, report.counts, report.totals, report.batchSummary, report.summaryCounts, report];
+  for (const candidate of candidates) {
+    if (!candidate || typeof candidate !== 'object') continue;
+    const detected = candidate.detected !== undefined ? candidate.detected : candidate.detectedCount;
+    const undetected = candidate.undetected !== undefined ? candidate.undetected : candidate.undetectedCount;
+    const invalid = candidate.invalid !== undefined ? candidate.invalid : candidate.invalidCount;
+    if (typeof detected === 'number' && typeof undetected === 'number' && typeof invalid === 'number') {
+      return { detected, undetected, invalid };
+    }
+  }
+  assert.fail(`--json report carries a batch summary with detected/undetected/invalid counts: ${JSON.stringify(report).slice(0, 400)}`);
+}
+
+function entryContainsValue(entry, expected) {
+  const stack = [entry];
+  while (stack.length > 0) {
+    const value = stack.pop();
+    if (value === expected) return true;
+    if (value && typeof value === 'object') {
+      for (const child of Object.values(value)) stack.push(child);
+    }
+  }
+  return false;
+}
+
+function parseJsonStdout(result) {
+  assert.doesNotMatch(result.output, /Cannot find module/, 'failure must not be the missing CLI module');
+  return JSON.parse(result.stdout.trim());
+}
+
+test('00116 AC1: CLI anchor exists and --help documents exit codes 0/1/2', () => {
+  assert.ok(fs.existsSync(CLI), 'CLI anchor exists at skills/sdw-run/scripts/fault_injection.cjs');
+  const help = spawnSync(process.execPath, [CLI, '--help'], { cwd: REPO_ROOT, encoding: 'utf8', timeout: 30000 });
+  const output = `${help.stdout || ''}\n${help.stderr || ''}`;
+  assert.equal(help.status, 0, output);
+  assert.match(output, /0[^\n]*all faults detected/i, 'exit 0 documented as all faults detected');
+  assert.match(output, /1[^\n]*at least one fault undetected/i, 'exit 1 documented as at least one fault undetected');
+  assert.match(output, /2[^\n]*(invalid|isolation)[^\n]*fail closed/i, 'exit 2 documented as invalid/isolation, fail closed');
+  assert.match(output, /--json/, 'help documents --json');
+  assert.match(output, /--faults/, 'help documents --faults');
+  assert.match(output, /--root/, 'help documents --root');
+});
+
+test('00116 AC1: a detected fault exits 0', () => {
+  const fx = createFixture([DETECTED_FAULT]);
+  try {
+    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
+    assert.equal(result.status, 0, result.output);
+  } finally {
+    removeTree(fx.dir);
+  }
+});
+
+test('00116 AC1: an undetected fault exits 1 with detected exactly false and no failing tests', () => {
+  const fx = createFixture([UNDETECTED_FAULT]);
+  try {
+    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
+    assert.equal(result.status, 1, result.output);
+    const entries = faultEntries(parseJsonStdout(result));
+    assert.equal(entries.length, 1);
+    assert.equal(entries[0].id, 'change-unused-label');
+    assert.equal(entries[0].detected, false);
+    assert.deepEqual(entries[0].failingTests, []);
+  } finally {
+    removeTree(fx.dir);
+  }
+});
+
+test('00116 AC1: an invalid fault (missing anchor field) exits exactly 2, names the fault and field, and mutates nothing', () => {
+  const broken = {
+    id: 'invalid-no-anchor',
+    file: 'lib.js',
+    replacement: 'score < min',
+    testCommand: 'node --test lib.test.cjs'
+  };
+  const fx = createFixture([broken]);
+  try {
+    const libBefore = sha256(fs.readFileSync(path.join(fx.dir, 'lib.js')));
+    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
+    assert.equal(result.status, 2, result.output);
+    assert.ok(result.output.includes('invalid-no-anchor'), `message names the invalid fault: ${result.output}`);
+    assert.match(result.output, /anchor/i, `message names the missing anchor field: ${result.output}`);
+    assert.equal(sha256(fs.readFileSync(path.join(fx.dir, 'lib.js'))), libBefore, 'invalid fault mutated lib.js');
+  } finally {
+    removeTree(fx.dir);
+  }
+});
+
+test('00116 AC1: malformed options are rejected with exit exactly 2 and a descriptive message, mutating nothing', () => {
+  const fx = createFixture([DETECTED_FAULT]);
+  try {
+    const libBefore = sha256(fs.readFileSync(path.join(fx.dir, 'lib.js')));
+    const result = runFaultInjection(fx.dir, fx.catalog, ['--json', '--bogus-option']);
+    assert.equal(result.status, 2, result.output);
+    assert.match(result.output, /--bogus-option|unknown/i, `message names the malformed option: ${result.output}`);
+    assert.equal(sha256(fs.readFileSync(path.join(fx.dir, 'lib.js'))), libBefore, 'malformed option mutated lib.js');
+  } finally {
+    removeTree(fx.dir);
+  }
+});
+
+test('00116 AC2: --json report carries the per-fault schema, restored:true with hash check, and batch summary', () => {
+  const fx = createFixture([DETECTED_FAULT, UNDETECTED_FAULT]);
+  try {
+    const libHash = sha256(fs.readFileSync(path.join(fx.dir, 'lib.js')));
+    const unusedHash = sha256(fs.readFileSync(path.join(fx.dir, 'unused.js')));
+    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
+    assert.equal(result.status, 1, result.output);
+
+    const report = parseJsonStdout(result);
+    const entries = faultEntries(report);
+    assert.equal(entries.length, 2, JSON.stringify(entries));
+    const byId = new Map(entries.map((entry) => [entry.id, entry]));
+
+    const detected = byId.get('invert-gate');
+    assert.ok(detected, 'report carries the detected fault entry');
+    assert.equal(detected.file, 'lib.js');
+    assert.equal(detected.anchor, 'score >= min');
+    assert.equal(detected.replacement, 'score < min');
+    assert.equal(detected.testCommand, 'node --test lib.test.cjs');
+    assert.equal(detected.exitCode, 1, 'detected fault records the failing test command exit code');
+    assert.ok(Array.isArray(detected.failingTests), 'failingTests is an array');
+    assert.ok(detected.failingTests.includes('gate allows equal score'), `failingTests names the failing test: ${JSON.stringify(detected.failingTests)}`);
+    assert.equal(detected.detected, true);
+    assert.equal(detected.restored, true);
+    assert.ok(typeof detected.durationMs === 'number' && detected.durationMs >= 0, `durationMs recorded: ${detected.durationMs}`);
+    assert.ok(entryContainsValue(detected, libHash), 'detected entry carries the pre-fault/restored hash check value for lib.js');
+
+    const undetected = byId.get('change-unused-label');
+    assert.ok(undetected, 'report carries the undetected fault entry');
+    assert.equal(undetected.file, 'unused.js');
+    assert.equal(undetected.anchor, "'original'");
+    assert.equal(undetected.replacement, "'mutated'");
+    assert.equal(undetected.testCommand, 'node --test lib.test.cjs');
+    assert.equal(undetected.exitCode, 0, 'undetected fault records the passing test command exit code');
+    assert.deepEqual(undetected.failingTests, []);
+    assert.equal(undetected.detected, false);
+    assert.equal(undetected.restored, true);
+    assert.ok(typeof undetected.durationMs === 'number' && undetected.durationMs >= 0, `durationMs recorded: ${undetected.durationMs}`);
+    assert.ok(entryContainsValue(undetected, unusedHash), 'undetected entry carries the pre-fault/restored hash check value for unused.js');
+
+    assert.deepEqual(summaryCounts(report), { detected: 1, undetected: 1, invalid: 0 });
+  } finally {
+    removeTree(fx.dir);
+  }
+});
+
+function assertByteIdenticalAfterRun(faults, expectedStatus) {
+  const fx = createFixture(faults, { dirty: true });
+  try {
+    const before = snapshotTree(fx.dir);
+    assert.match(before.status, /README\.md/, 'fixture sanity: tracked dirty file present');
+    assert.match(before.status, /unrelated\.txt/, 'fixture sanity: untracked dirty file present');
+    const result = runFaultInjection(fx.dir, fx.catalog, ['--json']);
+    assert.equal(result.status, expectedStatus, result.output);
+    const after = snapshotTree(fx.dir);
+    assert.deepEqual(after, before, 'working tree changed bytes, dirty files, or HEAD across the run');
+  } finally {
+    removeTree(fx.dir);
+  }
+}
+
+test('00116 AC3: working tree is byte-identical after a detected run with unrelated dirty files present', () => {
+  assertByteIdenticalAfterRun([DETECTED_FAULT], 0);
+});
+
+test('00116 AC3: working tree is byte-identical after an undetected run with unrelated dirty files present', () => {
+  assertByteIdenticalAfterRun([UNDETECTED_FAULT], 1);
+});
+
+test('00116 AC3: working tree is byte-identical after an invalid run with unrelated dirty files present', () => {
+  const absentAnchor = { ...DETECTED_FAULT, id: 'absent-anchor', anchor: 'score > min' };
+  assertByteIdenticalAfterRun([absentAnchor], 2);
+});
diff --git a/tests/sdw_fault_injection_governance.test.cjs b/tests/sdw_fault_injection_governance.test.cjs
new file mode 100644
index 0000000..fbaa51f
--- /dev/null
+++ b/tests/sdw_fault_injection_governance.test.cjs
@@ -0,0 +1,176 @@
+'use strict';
+
+// Spec 00116 (fault-injection gate) AC7-AC9: delivery gates, config sync, and the
+// auditable non-revival of archived spec 00018. Test-authoring only; no production code.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('fs');
+const path = require('path');
+const { spawnSync } = require('child_process');
+
+const REPO_ROOT = path.resolve(__dirname, '..');
+const CLI = path.join(REPO_ROOT, 'skills', 'sdw-run', 'scripts', 'fault_injection.cjs');
+const DOCTOR_CLI = path.join(REPO_ROOT, 'skills', 'sdw-rules', 'scripts', 'sdw_rules.cjs');
+const SPEC_PATH =
+  path.join(REPO_ROOT, '.sdw', 'specs', '00116-us-157-fault-injection-gate-prove-tests.md');
+const CONFIG_PATH = path.join(REPO_ROOT, '.sdw', 'config.json');
+const SCHEMA_PATH = path.join(REPO_ROOT, '.sdw', 'config.schema.json');
+const REF_SCHEMA_PATH =
+  path.join(REPO_ROOT, 'skills', 'sdw-config', 'references', 'config.schema.json');
+const DIRECTORY_STRUCTURE_PATH = path.join(REPO_ROOT, '.sdw', 'directory-structure.md');
+const NESTED_NPM_GUARD = 'SDW_00116_AC7_NESTED_NPM_TEST';
+
+function cleanEnv(extra = {}) {
+  const env = { ...process.env, ...extra };
+  delete env.NODE_TEST_CONTEXT;
+  return env;
+}
+
+function readJson(file) {
+  return JSON.parse(fs.readFileSync(file, 'utf8'));
+}
+
+function spawnNode(args, extraEnv = {}) {
+  const proc = spawnSync(process.execPath, args, {
+    cwd: REPO_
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
