# Conformance judge — 00167-us-247-fix-sdw-run-sdw-rules-gate-revie

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (5)
- AC1: When a review-fix commit is submitted, the system shall reject evidence that is not bound to the current run and round, execute the configured verification itself before committing, and refuse to commit when it fails, naming the failing tests.
- AC2: When the fix delta touches `skills/**`, templates, or island inputs, the system shall run the full test suite for review-fix verification instead of an affected selection (shared-delta widening applies).
- AC3: The `sdw-rules doctor` command shall report one violation naming the skill file and line when any `skills/*/SKILL.md` contains a root harness document token (`AGENTS.md`, `README.md`, `GLOSSARY.md`, or `FEATURES.md`).
- AC4: The fixer prompt shall state that product skills carry no root harness document tokens, that SKILL.md changes regenerate the docs island in the same commit, and that evidence includes the purity and site test results when skill or docs text changes.
- AC5: When a clean fix delta is submitted, the system shall commit through fix-finish with the existing commit message format and advance the review round only after a commit that contains the listed modified files.

## Code diff (12 file(s), 137840 byte(s), TRUNCATED)

### Touched files
- .sdw/config.json
- docs/index.html
- skills/sdw-rules/SKILL.md
- skills/sdw-rules/scripts/sdw_rules.cjs
- skills/sdw-run/references/orchestrator_protocol.md
- skills/sdw-run/scripts/sdw_run.cjs
- skills/sdw-run/templates/fixer-evidence-schema.md
- skills/sdw-run/templates/fixer-instructions.md
- tests/sdw_fixer_brief_evidence_schema.test.cjs
- tests/sdw_review_fix_fence_regression_tests.test.cjs
- tests/sdw_rules.test.cjs
- tests/sdw_run_prompt_templates.test.cjs

```diff
diff --git a/.sdw/config.json b/.sdw/config.json
index e3b7fcb..6746ab6 100644
--- a/.sdw/config.json
+++ b/.sdw/config.json
@@ -92,37 +92,37 @@
       "model": "current",
       "effort": "high"
     },
-    "refine": {
-      "model": "opencode-go/subq-savant-1.4-free",
-      "effort": "medium"
-    },
     "implement": {
-      "model": "opencode-go/muse-ember-1.1-free",
-      "effort": "max"
+      "model": "current",
+      "effort": "high"
     },
     "test": {
       "model": "opencode-go/hy4-flash",
-      "effort": "default"
+      "effort": "low"
     },
-    "fixer": {
+    "judge": {
       "model": "opencode-go/deepseek-v4.1-flash",
-      "effort": "medium"
+      "effort": "high"
     },
     "reviewer": {
-      "model": "opencode-go/muse-spark-1.3-contributor",
-      "effort": "default"
+      "model": "opencode-go/claude-haiku-5-5",
+      "effort": "low"
     },
-    "judge": {
+    "fixer": {
       "model": "opencode-go/deepseek-v4.1-flash",
-      "effort": "default"
+      "effort": "medium"
     },
     "ship": {
       "model": "opencode-go/beam-contributor",
-      "effort": "high"
+      "effort": "low"
     },
     "retro": {
       "model": "opencode-go/muse-spark-1.3-contributor",
-      "effort": "xhigh"
+      "effort": "high"
+    },
+    "refine": {
+      "model": "opencode-go/subq-savant-1.4-free",
+      "effort": "medium"
     }
   },
   "availableModels": [
@@ -163,4 +163,4 @@
       "defaultEffort": "low"
     }
   }
-}
+}
\ No newline at end of file
diff --git a/docs/index.html b/docs/index.html
index 90a3483..0777e17 100644
--- a/docs/index.html
+++ b/docs/index.html
@@ -747,7 +747,7 @@
   "sdw-project": "---\nname: sdw-project\ndescription: Maintain the optional auto-generated Product Constitution, a current-state rollup derived only from implemented specifications.\ninvocation_names:\n  - sdw-project\n  - sdw-project init\n  - sdw-project update\n  - sdw-project bootstrap\n  - sdw-project check\n  - sdw-project reverse-specs\n---\n# sdw-project\n\n> When this skill is loaded, output \"sdw-project loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nMaintains the Product Constitution: a mutable, always-current rollup of the product, generated from the implemented specifications alone. Specifications stay immutable history; the constitution is the reading surface that supersedes them.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before changing project files.\n\n## Configuration\n\nResolved from `.sdw/config.json` `constitution.*` (see [`sdw-config`](../sdw-config/SKILL.md)): `enabled` (default `false`), `file` (default `{specsDir}/constitution.md`), `areasDir` (default `{fileDir}/constitution`), `splitLines` (default `300`). While `enabled` is not `true`, every subcommand except `init` exits `0` writing nothing; `init` scaffolds a new project and flips only `constitution.enabled` to `true`.\n\n## Steps\n\n1. **Fold one specification after delivery**\n\n   ```bash\n   node skills/sdw-project/scripts/sdw_project.cjs update --spec \u003cslug> [--root \u003cpath>] [--json]\n   ```\n\n   Appends the spec to the ledger and rewrites only its coarse area; agent-state prose in every area is preserved verbatim, and the spec folds mechanically when no agent prose exists. The fold captures the spec's structured detail (requirements, acceptance criteria including invariants and failure cases, architecture/stack, business rules, features/behavior, data/state, config keys, interfaces, constraints, vocabulary, named target files). Unknown or non-implemented slug, or a `--spec` with no slug value: exit `1`, write nothing.\n   - Done when: the command exits `0` and the area section and ledger entry record the spec.\n\n2. **Rebuild the complete constitution**\n\n   ```bash\n   node skills/sdw-project/scripts/sdw_project.cjs bootstrap [--force] [--root \u003cpath>] [--json]\n   ```\n\n   Processes every implemented specification in registry order (`index.specs.md` completed rows; fallback `specDate`, then prefix) and produces the complete constitution from those specifications alone. Non-force `bootstrap` preserves agent-state prose and ledger `Area` assignments and prunes superseded area files; `--force` overwrites existing managed files even when identical, discards agent-state prose and ledger assignments, and regenerates the purely mechanical draft.\n   - Done when: the router ledger lists every implemented spec in processing order.\n\n3. **Report drift**\n\n   ```bash\n   node skills/sdw-project/scripts/sdw_project.cjs check [--root \u003cpath>] [--strict] [--json]\n   ```\n\n   Reports implemented specs missing from the ledger, ledger entries without a specification file, orphan area files, `stale area prose: \u003carea>` when a `synthesized-through` marker is lower than the highest ledger order folded into that area (a missing marker or unmarked draft prose never flags), and `spec-vs-code discrepancy:` lines for declared surfaces (interfaces, config keys, target files, exit codes) that the delivered code named by the spec does not confirm. It also emits `warning:` lines when an area (or the project-level architecture) is missing a reconstructive section (architecture/stack, business rules, features/behavior, data/state, interfaces, configuration, constraints, vocabulary) or carries it placeholder-only; warnings do not fail a default check, while `--strict` fails on them. Exit `1` on drift, invalid config, or (`--strict` with) warnings, `0` when clean or disabled.\n   - Done when: the exit code reflects the drift state.\n\n4. **Generate experimental reverse-specs from the constitution only**\n\n   ```bash\n   node skills/sdw-project/scripts/sdw_project.cjs reverse-specs [--force] [--root \u003cpath>] [--json]\n   ```\n\n   Experimental, explicit manual invocation only: no delivery hook ever runs it. Reads only the constitution bundle (the router file plus files its links resolve to inside `constitution.areasDir`, in split or inline mode); it never reads original specification files, `index.specs.md`, or product code. Writes locally numbered (`00001-\u003cslug>.md`, …) current-state specifications only under `{areasDir}/reverse-specs`, one per constitution area in router order plus a project architecture specification first when project-level architecture content exists. A non-empty output directory is refused untouched without `--force`; with `--force` the whole directory is replaced generate-then-swap, so a failed generation leaves the previous directory intact. Broken links and missing detail are reported and marked as gaps in the output while conversion continues from the readable remainder; a missing or unreadable router file fails non-zero writing nothing. Generated files carry only neutral constitution provenance. While `constitution.enabled` is not `true`, the subcommand exits `0` writing nothing like every other constitution subcommand.\n   - Done when: the command exits `0`, every generated file passes `sdw-spec` authoring validation, and original specifications plus `index.specs.md` are hash-identical.\n\n5. **Start a new project from an idea (guided init)**\n\n   ```bash\n   node skills/sdw-project/scripts/sdw_project.cjs init \"\u003cidea>\" [--root \u003cpath>] [--force] [--json]\n   ```\n\n   The host agent (not the script) runs the guided flow following `sdw-spec` grilling discipline: ask one decision at a time, each question carrying a recommended default the user can accept or change, covering goal, primary users, scope in/out, stack preferences, data and integration constraints, and success criteria. Record the answers before drafting `PROJECT.PRD.md`. The script makes no questions and writes no prose: it scaffolds `.sdw/config.json` by reusing `sdw-config init` with only `constitution.enabled` flipped to `true`, a valid `.sdw/specs/index.specs.md`, the constitution directories, vendored `.agents/skills/`, the consumer agent-instructions file, and a `PROJECT.PRD.md` draft stub, naming every created or overwritten path in `--json` with each path in exactly one reporting bucket. Then present the `PROJECT.PRD.md` draft for user review, and break down only the approved PRD content into the first specifications through `sdw-spec`: present only drafts that pass `validate_spec.cjs --mode=authoring` and trace to a PRD section, each draft naming the PRD section it traces to. Init implements no specification and no application code; the first specs remain drafts awaiting a separate explicit sdw-run order, and implementation follows only on that order. In any existing SDW project directory without `--force` (including an `sdw-config init`-only scaffold or a legacy `.sdw/config.json`), init refuses non-destructively and names the `sdw-project check` and `sdw-rules doctor` path. Only a project carrying the own-scaffold marker written by a completed `sdw-project init` (`.sdw/.sdw-project-init`) may re-run without `--force`; that re-run is idempotent and leaves user-edited files such as `PROJECT.PRD.md`, the consumer agent-instructions file, `.sdw/config.json`, and vendored `.agents/skills/` intact.\n   - Done when: a fresh directory gains the full skeleton, `--json` names each created path, the guided answers are recorded for the PRD draft, the draft has been presented for review with breakdown limited to approved content, every presented first-spec draft passes `validate_spec.cjs --mode=authoring` and traces to a PRD section, and no specification or application code has been implemented.\n\n## Agent synthesis (Current state)\n\n- Fold specifications one by one in registry order, merge or reassign areas through the ledger `Area` column, synthesize each area's current state inside agent-state markers with a `synthesized-through` line, and verify with `check` until clean; a final non-force `bootstrap` prunes superseded area files.\n- Area prose lives in `\u003c!-- sdw-constitution:agent-state area:\u003cslug> -->` ... `\u003c!-- /sdw-constitution:agent-state -->` (optionally starting with `\u003c!-- synthesized-through: \u003corder> -->`) inside the area subfile or inline router section. The script preserves that block verbatim across `update` and non-force `bootstrap`; unmarked Current state prose is script-owned draft regenerated from the newest spec's Summary lead only, followed by separately folded reconstructive detail sections (Requirements, Acceptance criteria, Architecture & stack, Business rules, Features / behavior, Data & state, Configuration, Interfaces, Constraints, Vocabulary, Target files) built from structured bullets, never narrative paragraphs; architecture/stack content distinguishes binding observable contracts from the current replaceable stack choice.\n- Synthesis is incremental supersession: write only today's truth. Worked example: spec A delivers a save button in popup XYZ labeled \"Gravar\" that submits on click; spec B renames the label to \"Armazenar\" with click behavior unchanged. After both fold into the same coarse area, Current state states only \"save button labeled Armazenar; clicking it submits\"; the superseded \"Gravar\" wording is rewritten out, never appended as history. History survives only in the *Delivered features* table and ledger rows, and preserved agent prose must be emitted verbatim so the script never resurrects superseded wording from earlier spec summaries.\n- When an agent folds a spec into an area carrying agent prose, refresh that prose and its `synthesized-through` marker in the same delivery; `check` flags the area as stale until then.\n- Code evidence confirms and concretes, never originates: only files a spec names as targets are read, and a declared config key, interface, or exit code folds only when that named delivered code confirms it; unconfirmed surfaces are reported by `check` as spec-vs-code discrepancies instead of being silently folded, and code-only behavior with no implemented spec stays absent.\n- Descriptive content stands alone: folded detail carries no copied narrative passages and no references to original specification files, so the bundle remains readable with the originals absent; history survives only in the ledger and Delivered features rows.\n\n## Format and area model\n\n- Router and area templates, managed markers, ledger and ordering rules: [`references/constitution_format.md`](references/constitution_format.md).\n- Each spec belongs to exactly one coarse area by precedence: existing ledger assignment, then Notes `- Area: \u003cslug>` hint, then subsystem directory, then `sdw-*` token alias resolution over slug and title, then ordered keyword families over the exact tokens of the leading slug/title phrase (incidental trailing-clause or in-token substrings do not count), then `general`; the slug suffix is never used as an area. Area slugs are kebab-case and stable.\n- Each area serializes as a *Current state* section, any reconstructive detail sections that apply, then a *Delivered features* table of prefix and spec title; the router area table shows the spec count per area and the ledger retains prefix, slug, title, processing order, and area for every folded spec.\n- Content derives only from implemented specification files; code named by a specification only confirms its declared surfaces, and code-only or prose-only features stay absent.\n- Above `constitution.splitLines` the router keeps only summaries, counts, and relative links; full area content lives in `{areasDir}/area-\u003cslug>.md` subfiles.\n- Writes are atomic (temp file plus rename), standard library only; identical output writes nothing and reports `skipped: unchanged`.\n",
   "sdw-retro": "---\nname: sdw-retro\ndescription: Retrospective over a completed sdw-run run, automatic when retro.enabled is true, reporting evidence-bound friction signals, transcript command slips, and improvement candidates.\ninvocation_names:\n  - sdw-retro\n  - retro run\n---\n# sdw-retro\n\n> When this skill is loaded, output \"sdw-retro loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nReviews one `sdw-run` run after delivery. It reads the run state file, the step\nartifacts that state declares, and the transcript the finder resolves or the\noperator explicitly names. It reports deterministic friction signals and leaves\nevery improvement judgment to an explicit operator decision.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before acting.\n\n## Behavior\n\n- `sdw-run` runs this skill automatically for a completed run when `retro.enabled` is `true` and records the outcome in `state.retro`; a retro failure never changes the completed status or the exit code.\n- When `retro.enabled` is `false` or absent, `sdw-run` prints the advisory command only; the operator starts the retro.\n- Inputs are the run state file, the step artifacts it declares, and the transcripts named by `retro.transcripts` or `--transcript`, nothing else.\n- Unconfigured host transcripts, session logs, and agent chat logs stay excluded from the analyzer and are reported as excluded inputs.\n- Configured transcripts are scanned line by line; the report cites path and line numbers only and never copies transcript line bodies.\n- Missing declared artifacts are recorded as absences; the report never synthesizes their content.\n- The report carries the `leftover_run`, `repeated_run_invocation`, and `transcript_unreadable` signals.\n- The run writes `\u003crunId>.retro.md` and `\u003crunId>.retro.json` inside the run artifact directory.\n- A report with signals and no candidates is valid for a smooth delivery.\n- `scripts/validate_candidates.cjs` accepts only complete candidates ordered `critical` -> `low`; rejections carry a stable reason code. Candidates may carry optional `invariantsTouched` and `knownConsumers` hints (arrays of non-empty strings; malformed hints are rejected) that `sdw-spec import` lifts into the `## Invariants & Edge Cases` section.\n- Memory candidates emit an `sdw-memory` record draft; a retro never records it and never edits `skills/` directly.\n\n## Signals\n\n- `leftover_run`: a sibling run state of the same specification never reached a terminal status. Names the run id, status, and age.\n- `repeated_run_invocation`: one transcript contains more than one `sdw-run ... run` invocation for the same `--spec` with no `resume` between them. Names the file and line numbers.\n- `transcript_unreadable`: a named transcript path does not exist, cannot be read, or is not decodable text. Names the file and reason; the command still exits `0`.\n\n## Start Guard\n\n`sdw-run run` refuses to start when the same specification already has a run that is neither `completed` nor `failed`. It names the open run id, points to `resume --run-id \u003crunId>`, and exits non-zero; `--new-run` overrides for an intentional restart. Repeating `run` instead of `resume` is the slip `repeated_run_invocation` reports.\n\n## Steps\n\n1. **Select the run**\n   Omit `--run-id` to take the most recent completed run under `.sdw/state`, or name one explicitly.\n   - Done when: the command prints the selected run identifier and artifact directory.\n\n2. **Locate the session transcript**\n   Inspect active environment and host facts: whether operating in Antigravity, Claude Code, OpenCode, Cursor, Codex, or headless CI, introspect session logs and conversation transcripts and supply the path via `--transcript \u003cpath>`.\n   Use a transcript named by `retro.transcripts` or `--transcript` first. When none is configured, run the finder before any capture fallback:\n   ```bash\n   node skills/sdw-retro/scripts/find_session_transcript.cjs [--root \u003cprojectRoot>] [--json]\n   ```\n   It prints JSON with `found`, `path`, `score`, `source`, `sessionId`, `entriesScanned`, `elapsedMs`, and `roots`, and never prints transcript content.\n   - `found: true`: pass `path` with `--transcript \u003cpath>` and keep the default mode; omit `--transcript-mode` (default `host`).\n   - `found: false`: write this session's messages to `.sdw/state/retro-session-{runId}.md`, one `user:`/`assistant:`/`tool:` line per message, and pass `--transcript \u003cfile> --transcript-mode captured`.\n   Procedure and bounds: [`references/session_discovery.md`](references/session_discovery.md).\n   - Done when: the transcript path exists and came from a configured input, the finder, or this session's capture.\n\n3. **Run the analysis**\n   ```bash\n   node skills/sdw-retro/scripts/retro.cjs run [--run-id \u003crunId>] [--root \u003cprojectRoot>] [--transcript \u003cpath>]... [--transcript-mode \u003chost|captured>] [--json]\n   ```\n   Name transcripts with `retro.transcripts` or repeated `--transcript`; the script never discovers them and decodes zstd frames in memory. `--transcript-mode \u003chost|captured>` defaults to `host` and labels every transcript input in both reports.\n   - Done when: the command exits `0` and writes both report files, even when a transcript is unreadable.\n\n4. **Review signals and record candidates**\n   Read the deterministic signals. A candidate is an operator- or agent-supplied judgment with `id`, `title`, `severity`, `category`, `evidence`, and `proposedChange`.\n   - Done when: each recorded candidate uses an allowed severity and category and cites run evidence.\n\n5. **Validate the candidates**\n   ```bash\n   node skills/sdw-retro/scripts/validate_candidates.cjs --input \u003cfile> [--root \u003cprojectRoot>] [--json]\n   ```\n   - Done when: the command exits `0` with every candidate complete and ordered `critical` -> `low`; memory candidates carry an `sdw-memory` draft.\n\n6. **Decide the follow-up**\n   Route an accepted candidate to a specification, an `sdw-memory` record, or an operator edit. A retro never applies changes; a direct `skills/` edit is rejected with `skills-requires-spec` and the specification route.\n   - Done when: the operator knows the route for each candidate or accepts an empty candidate list.\n\n## LLM Model Selection\n\nHonor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## Reference\n\n- Run selection, inputs, signals, and report contract: [`references/retro_protocol.md`](references/retro_protocol.md)\n- Generic transcript discovery and capture fallback: [`references/session_discovery.md`](references/session_discovery.md)\n- Candidate fields, locator rules, memory drafts, reason codes: [`references/candidate_contract.md`](references/candidate_contract.md)\n- Deterministic analyzer: [`scripts/retro.cjs`](scripts/retro.cjs)\n- Deterministic candidate validator: [`scripts/validate_candidates.cjs`](scripts/validate_candidates.cjs)\n",
   "sdw-router": "---\nname: sdw-router\ndescription: Always-autoloaded router that dispatches user prompts and intents across all SDW skills.\ninvocation_names:\n  - sdw-router\n  - sdw-router scan\n  - sdw-router route\n  - sdw-router doctor\n  - router\n---\n# sdw-router\n\n> When this skill is loaded, output \"sdw-router loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nAlways-autoloaded entrypoint and traffic controller routing agent tasks across all available Spec-Driven Workflow (SDW) skills.\n\n## Subcommands\n\n- `scan`: Discovers all installed SDW skills across canonical, consumer, and global (`$HOME/.agents/skills`) locations.\n- `route \u003cprompt>`: Evaluates prompt intent, checks explicit invocations, and routes to the target skill.\n- `doctor`: Validates router health, skill directory integrity, and reports missing or broken skill paths.\n\n## Routing Matrix\n\n| Intent / Keywords | Routed Skill | Description |\n|---|---|---|\n| Project configuration, environment check, `.sdw/config.json`, dry-run | `sdw-config` | Workspace initialization and settings management |\n| Spec authoring, bugfix specs, grilling, EARS formatting, PRD index, validation, sync, archiving | `sdw-spec` | Specification lifecycle, bugfix/feature authoring, and quality gates |\n| Installation health, missing skill, hybrid/global install check, workspace doctor | `sdw-doctor` | Read-only installation and workspace audit |\n| Spec implementation, orchestration, DAG tasks, scoring, review, PR | `sdw-run` | End-to-end implementation and delivery pipeline for one specification |\n| Explicit turbo wording (`--turbo`, turbo run, short path) | `sdw-run` | Same pipeline on the explicit turbo short path (Steps 3, 5, 7 skipped); urgency wording alone never selects turbo |\n| Multiple specifications, spec queue, batch, sequential delivery | `sdw-batch` | Loops a specification list through single `sdw-run` runs |\n| Behavioral rules, simplicity, YAGNI, anti-overengineering, trap log | `sdw-rules` | Shared engineering principles, simplicity, and traps |\n| Product constitution, current-state document, project rollup, constitution check, experimental reverse-specs | `sdw-project` | Optional auto-maintained current-state rollup: update, bootstrap, drift check, and experimental bundle-only reverse-specs generation |\n| Project creation, new project, create a new project | `sdw-project` | Guided new-project init: `sdw-project init` scaffolds the skeleton from a one-line idea (init subcommand) |\n| Secret scanning, credentials leak check, pre-commit leak gate | `sdw-security-checks` | Pre-commit secrets and credentials leak scanner |\n| Deep working-tree code review, review fix planning, code-review | `sdw-code-review` | Standalone review, executable fix plans, and `sdw-run` Step 7 delegation |\n| Unrecognized or general coding / conversation | *(Pass-through)* | Allows standard agent execution without intercepting |\n\n**Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) — planning, authorization, and scope — before routing or dispatching anything.\n\n## Steps\n\n1. **Scan Available Skills**\n   Discover skills installed under `{projectRoot}/skills/` (canonical), `{projectRoot}/.agents/skills/` (consumer), and `$HOME/.agents/skills/` (global/hybrid).\n   - Run: `node skills/sdw-router/scripts/sdw_router.cjs scan [--json]`\n   - Done when: Discovered skills list is returned with presence and readability status.\n\n2. **Evaluate Prompt Intent & Resolve Target Skill**\n   Analyze user input against explicit invocations (`/sdw-*`, `@sdw-*`), keyword intents, and tied-confidence ambiguity.\n   - Run: `node skills/sdw-router/scripts/sdw_router.cjs route \"\u003cprompt>\" [--json]`\n   - If prompt asks to create a spec for a bug or defect: routes to `sdw-spec` with `type: bugfix`.\n   - If explicit invocation: Direct execution honored immediately.\n   - If tied confidence: Query user via `ask_question` with candidate options and recommended default.\n   - If target skill directory missing on disk: Report actionable error naming the missing directory.\n   - If no recognized skill intent: Pass through cleanly without hijacking.\n   - Done when: Target skill is determined or pass-through signal is returned.\n\n3. **Dispatch Target Skill**\n   Load and invoke the selected skill (`sdw-config`, `sdw-spec`, `sdw-run`, or `sdw-code-review`) with the user's intent.\n   - Done when: Target skill execution is initiated.\n\n## References\n\n- Detailed intent dispatch table and ambiguity handling: [`references/routing_table.md`](references/routing_table.md)\n- Consumer autoload configuration (wiring the router into a repository's agent instructions): [`references/consumer_agents_setup.md`](references/consumer_agents_setup.md)\n",
-  "sdw-rules": "---\nname: sdw-rules\ndescription: Non-negotiable product rules — plan before change, explicit authorization, simplicity, surgical scope, empirical verification, and product guarantees.\ninvocation_names:\n  - sdw-rules\n  - sdw-rules doctor\n  - sdw-rules audit-spec\n  - sdw-rules log-trap\n---\n# sdw-rules\n\n> When this skill is loaded, output \"sdw-rules loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\n## 🛑 NON-NEGOTIABLE PRODUCT RULES\n\nThese rules override convenience. Apply them in every mode, on every harness and model. Detailed protocols are mandatory reading when the situation matches:\n\n- Free-form chat, ambiguity, analysis, or opinions → [`references/interaction_modes.md`](references/interaction_modes.md)\n- Changing skills, skills packaging, or tooling → [`references/product_guarantees.md`](references/product_guarantees.md)\n\n## Subcommands\n\n- `doctor`: Audits installed skills for line budgets and `sdw-rules` cross-references.\n- `audit-spec \u003cspecFile>`: Scans a specification for scope creep or speculative abstractions.\n- `log-trap --slug \u003cslug> --title \u003ctitle> --avoid \u003cavoid> --action \u003caction>`: Records a verified trap via `sdw-memory` (vault first, local traps table as fallback).\n\n## Core Directives\n\n1. **Plan Before Unsolicited Change.** For analysis, opinion, exploration, or any ambiguous request: state assumptions, investigate read-only, then present a short plan with options, tradeoffs, and a recommendation, and wait for explicit confirmation. If multiple interpretations exist, present them instead of choosing silently. Never write files while investigating.\n2. **Explicit Authorization & Modes.** Read-only investigation needs no permission. Execute clear, explicit, non-destructive instructions directly. Confirm destructive or irreversible actions unless explicitly ordered. Invoked skills/commands with clear contracts run unattended; stop if a step is destructive and the skill does not cover it.\n3. **Think & Ask Before Acting.** Never assume or expand scope silently. When an architectural opportunity or unrequested enhancement appears, halt and present it via `ask_question` (or numbered options in chat), defaulting to the minimal requested scope.\n4. **Simplicity First (YAGNI).** Write the minimum code that satisfies the acceptance criteria. No speculative abstractions, single-use helper modules, or unrequested configuration. If 200 lines could be 50, rewrite; ask whether a senior engineer would call it overcomplicated.\n5. **Surgical Scope Enclosure.** Touch only what the task requires; match existing style. No adjacent refactors, reformatting, renames, or drive-by fixes. Remove only orphans your change created; mention unrelated dead code instead of deleting it.\n6. **Empirical Goal-Driven Verification.** Turn every requirement into a verifiable check, test, or empirical pass/fail signal. State a short plan with a verification step per action and loop until the check passes before declaring completion.\n7. **Product Guarantees.** Preserve zero runtime npm dependencies, Node.js 22 standard library, deterministic CLI anchors, harness/agent agnosticism, portable paths, and file-based contracts.\n8. **Immutable Test Assertions.** When active (`enableTestingFeatures`), Code implementers are strictly prohibited from modifying test assertions to force test passes; satisfy tests exclusively through production code.\n9. **Zero Work Loss & Surgical Commits.** Never discard, clean, or reset unowned work (`git reset --hard`, `git clean -fd` forbidden). Stage and commit only task-owned files; never sweep unowned WIP or newly authored specs into commits. If operations require a clean tree, safely stash (`git stash push -u`) and restore after. Let humans decide.\n10. **Validate Model Configuration.** When a request changes `llmConfig` or any model key, validate canonical model names through `sdw-config check` before applying; `current` is the valid default that inherits the host agent's model.\n11. **Constitution Delivery Update.** When `constitution.enabled` is true, after delivering a specification (sdw-run Step 8, an sdw-batch item, or sdw-ship-pr), update the constitution through `sdw-project` before declaring delivery complete; when disabled, do nothing.\n12. **Turbo Is Explicit Only.** `sdw-run --turbo` waives only Steps 3, 5, and 7; it is never the default or auto-selected by urgency wording, and it never waives tests, security checks, or Step 8 gates.\n\n## 🧠 MEMORY-FIRST — MANDATORY FOR EVERY SKILL\n\nBefore implementing, fixing, reviewing, or orchestrating, and at spec/issue authoring and task/fix dispatch: query `sdw-memory` for related traps/gaps/patterns/errors plus constitution current-state and execution history, and apply returned hints.\nAfter any verified fix or newly discovered trap/gap/pattern/error: record it via `sdw-memory`. Never bypass with direct `traps.md` edits or raw `memo` calls; `sdw-memory` is the single wrapper over all store backends. Default backend is the `ws-memo` vault; select per user via `memory.backends` in `.sdw/config.json`.\n\n## Mode Cheat Sheet\n\n- Read-only question → answer; no confirmation.\n- Explicit, clear, non-destructive order → execute.\n- Destructive or irreversible → confirm unless explicitly ordered.\n- Analysis, opinion, or ambiguous → investigate → plan → confirm.\n- Invoked skill/command → follow its contract unattended; stop only on uncovered destructive steps or decision gaps.\n\n## Steps\n\n1. **Audit Rules Compliance**\n   Validate skill line budgets (≤ 120 lines; `sdw-rules` ≤ 80) and downstream references.\n   - Run: `node skills/sdw-rules/scripts/sdw_rules.cjs doctor [--json]`\n   - Done when: All skills pass with exit code `0`.\n\n2. **Audit Specification for Scope Creep**\n   Scan a specification for speculative features or unrequested scope expansion.\n   - Run: `node skills/sdw-rules/scripts/sdw_rules.cjs audit-spec \u003cspecPath> [--json]`\n   - Done when: The audit report confirms minimal scope enclosure.\n\n3. **Log Anti-Regression Trap**\n   Record friction or an overengineering defect via the central memory wrapper.\n   - Run: `node skills/sdw-rules/scripts/sdw_rules.cjs log-trap --slug \u003cslug> --title \u003ctitle> --avoid \u003cavoid> --action \u003caction>`\n   - Done when: The trap entry is stored through `sdw-memory` (vault first, local traps table as fallback).\n\n## References\n\n- Interaction modes & planning protocol: [`references/interaction_modes.md`](references/interaction_modes.md)\n- Product guarantees & verification: [`references/product_guarantees.md`](references/product_guarantees.md)\n- Shared memory authority (traps/gaps/patterns/errors): [`sdw-memory`](../sdw-memory/SKILL.md)\n- LLM anti-patterns & traps catalog: [`references/anti_patterns.md`](references/anti_patterns.md)\n- Trap log template: [`references/traps_log.md`](references/traps_log.md)\n",
+  "sdw-rules": "---\nname: sdw-rules\ndescription: Non-negotiable product rules — plan before change, explicit authorization, simplicity, surgical scope, empirical verification, and product guarantees.\ninvocation_names:\n  - sdw-rules\n  - sdw-rules doctor\n  - sdw-rules audit-spec\n  - sdw-rules log-trap\n---\n# sdw-rules\n\n> When this skill is loaded, output \"sdw-rules loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\n## 🛑 NON-NEGOTIABLE PRODUCT RULES\n\nThese rules override convenience. Apply them in every mode, on every harness and model. Detailed protocols are mandatory reading when the situation matches:\n\n- Free-form chat, ambiguity, analysis, or opinions → [`references/interaction_modes.md`](references/interaction_modes.md)\n- Changing skills, skills packaging, or tooling → [`references/product_guarantees.md`](references/product_guarantees.md)\n\n## Subcommands\n\n- `doctor`: Audits installed skills for line budgets, `sdw-rules` cross-references, and product-skill purity (no root harness document tokens in `skills/*/SKILL.md`).\n- `audit-spec \u003cspecFile>`: Scans a specification for scope creep or speculative abstractions.\n- `log-trap --slug \u003cslug> --title \u003ctitle> --avoid \u003cavoid> --action \u003caction>`: Records a verified trap via `sdw-memory` (vault first, local traps table as fallback).\n\n## Core Directives\n\n1. **Plan Before Unsolicited Change.** For analysis, opinion, exploration, or any ambiguous request: state assumptions, investigate read-only, then present a short plan with options, tradeoffs, and a recommendation, and wait for explicit confirmation. If multiple interpretations exist, present them instead of choosing silently. Never write files while investigating.\n2. **Explicit Authorization & Modes.** Read-only investigation needs no permission. Execute clear, explicit, non-destructive instructions directly. Confirm destructive or irreversible actions unless explicitly ordered. Invoked skills/commands with clear contracts run unattended; stop if a step is destructive and the skill does not cover it.\n3. **Think & Ask Before Acting.** Never assume or expand scope silently. When an architectural opportunity or unrequested enhancement appears, halt and present it via `ask_question` (or numbered options in chat), defaulting to the minimal requested scope.\n4. **Simplicity First (YAGNI).** Write the minimum code that satisfies the acceptance criteria. No speculative abstractions, single-use helper modules, or unrequested configuration. If 200 lines could be 50, rewrite; ask whether a senior engineer would call it overcomplicated.\n5. **Surgical Scope Enclosure.** Touch only what the task requires; match existing style. No adjacent refactors, reformatting, renames, or drive-by fixes. Remove only orphans your change created; mention unrelated dead code instead of deleting it.\n6. **Empirical Goal-Driven Verification.** Turn every requirement into a verifiable check, test, or empirical pass/fail signal. State a short plan with a verification step per action and loop until the check passes before declaring completion.\n7. **Product Guarantees.** Preserve zero runtime npm dependencies, Node.js 22 standard library, deterministic CLI anchors, harness/agent agnosticism, portable paths, and file-based contracts.\n8. **Immutable Test Assertions.** When active (`enableTestingFeatures`), Code implementers are strictly prohibited from modifying test assertions to force test passes; satisfy tests exclusively through production code.\n9. **Zero Work Loss & Surgical Commits.** Never discard, clean, or reset unowned work (`git reset --hard`, `git clean -fd` forbidden). Stage and commit only task-owned files; never sweep unowned WIP or newly authored specs into commits. If operations require a clean tree, safely stash (`git stash push -u`) and restore after. Let humans decide.\n10. **Validate Model Configuration.** When a request changes `llmConfig` or any model key, validate canonical model names through `sdw-config check` before applying; `current` is the valid default that inherits the host agent's model.\n11. **Constitution Delivery Update.** When `constitution.enabled` is true, after delivering a specification (sdw-run Step 8, an sdw-batch item, or sdw-ship-pr), update the constitution through `sdw-project` before declaring delivery complete; when disabled, do nothing.\n12. **Turbo Is Explicit Only.** `sdw-run --turbo` waives only Steps 3, 5, and 7; it is never the default or auto-selected by urgency wording, and it never waives tests, security checks, or Step 8 gates.\n\n## 🧠 MEMORY-FIRST — MANDATORY FOR EVERY SKILL\n\nBefore implementing, fixing, reviewing, or orchestrating, and at spec/issue authoring and task/fix dispatch: query `sdw-memory` for related traps/gaps/patterns/errors plus constitution current-state and execution history, and apply returned hints.\nAfter any verified fix or newly discovered trap/gap/pattern/error: record it via `sdw-memory`. Never bypass with direct `traps.md` edits or raw `memo` calls; `sdw-memory` is the single wrapper over all store backends. Default backend is the `ws-memo` vault; select per user via `memory.backends` in `.sdw/config.json`.\n\n## Mode Cheat Sheet\n\n- Read-only question → answer; no confirmation.\n- Explicit, clear, non-destructive order → execute.\n- Destructive or irreversible → confirm unless explicitly ordered.\n- Analysis, opinion, or ambiguous → investigate → plan → confirm.\n- Invoked skill/command → follow its contract unattended; stop only on uncovered destructive steps or decision gaps.\n\n## Steps\n\n1. **Audit Rules Compliance**\n   Validate skill line budgets (≤ 120 lines; `sdw-rules` ≤ 80) and downstream references.\n   - Run: `node skills/sdw-rules/scripts/sdw_rules.cjs doctor [--json]`\n   - Done when: All skills pass with exit code `0`.\n\n2. **Audit Specification for Scope Creep**\n   Scan a specification for speculative features or unrequested scope expansion.\n   - Run: `node skills/sdw-rules/scripts/sdw_rules.cjs audit-spec \u003cspecPath> [--json]`\n   - Done when: The audit report confirms minimal scope enclosure.\n\n3. **Log Anti-Regression Trap**\n   Record friction or an overengineering defect via the central memory wrapper.\n   - Run: `node skills/sdw-rules/scripts/sdw_rules.cjs log-trap --slug \u003cslug> --title \u003ctitle> --avoid \u003cavoid> --action \u003caction>`\n   - Done when: The trap entry is stored through `sdw-memory` (vault first, local traps table as fallback).\n\n## References\n\n- Interaction modes & planning protocol: [`references/interaction_modes.md`](references/interaction_modes.md)\n- Product guarantees & verification: [`references/product_guarantees.md`](references/product_guarantees.md)\n- Shared memory authority (traps/gaps/patterns/errors): [`sdw-memory`](../sdw-memory/SKILL.md)\n- LLM anti-patterns & traps catalog: [`references/anti_patterns.md`](references/anti_patterns.md)\n- Trap log template: [`references/traps_log.md`](references/traps_log.md)\n",
   "sdw-run": "---\nname: sdw-run\ndescription: End-to-end workflow orchestrator that coordinates spec execution, subagent dispatch, review loops, and delivery.\ninvocation_names:\n  - sdw-run\n  - sdw-run run\n  - sdw-run implement\n  - sdw-run resume\n  - sdw-run status\n---\n# sdw-run\n\n> When this skill is loaded, output \"sdw-run loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nOrchestrates spec execution from input requirement to delivery commit, automated code review, and pull request.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before running. A specification is a document, not an implementation order.\n\n## Subcommands\n\n- `run \u003cspecPath>`: Executes the full 8-step workflow pipeline for one specification.\n- `run \u003cspecPath> --dry-run`: Validates the specification and prints the execution plan (including the resolved verification `testScope`, the `--full-tests` override state, and any fallback reason); executes nothing and writes no state.\n- `run \u003cspecPath> --turbo`: Explicit short path for one specification: skips Steps 3, 5, and 7 (see Turbo Short Path below); Step 8 runs verbatim. `run`/`resume --full-tests` instead forces the full suite at the Step 4 gate for that run, snapshots `state.verification` at creation, and refuses a mismatched flag on resume.\n- `run \u003cspecPath> --second-pass` (alias `--refine`): Refines an already implemented specification: audits how it was delivered, fills acceptance criteria that are missing or drifted from the spec, then applies clear simplification or quality gains. Writes a `{slug}-refine.md` report, commits only when the pass changed code, and runs Step 8 only when that commit exists. Producing no change is valid only when every criterion already holds and no drift remains.\n- `run \u003cspecPath> --sandbox`: Executes the whole pipeline against an isolated local clone of `HEAD`; never pushes or opens a pull request.\n- `sandbox list`: Lists isolated sandboxes with status, branch, and age.\n- `sandbox report --run-id \u003crunId>`: Regenerates and prints the sandbox report.\n- `sandbox clean --run-id \u003crunId>`: Deletes the sandbox clone and keeps its metadata and report.\n- `sandbox promote --run-id \u003crunId> [--run-id \u003crunId> ...] [--run-ids \u003cid1,id2,...>] [--dry-run] [--interactive]`: Merges an eligible completed sandbox run into its feature branch, re-runs gates/judge/review on the merged result, and records `ship-ready` or `pending-eval` in sandbox metadata/report; never pushes or opens a pull request. A conflicting merge aborts and restores the original branch; a failed post-merge evaluation leaves the merge pending. When a run records `ship-ready` (per run in multi-promote), an interactive promote (`--interactive` or a TTY stdin, never with `--unattended`) asks `Remove the sandbox clone for run \"\u003crunId>\" now? [y/N] (default: no)`; only `y`/`yes` removes the clone like `sandbox clean` (metadata/report retained), any other answer keeps it and prints the exact `sandbox clean --run-id \u003crunId>` follow-up. Non-interactive promotes never prompt, keep the clone, and print that follow-up. A refused, conflicted, or `pending-eval` promotion never offers removal. Multi-promote (repeated `--run-id` or one `--run-ids` list) promotes several finished sandboxes sequentially in the order given, reusing the single-sandbox eligibility and post-merge evaluation per run; it stops at the first refusal, conflict, or failed (`pending-eval`) evaluation, earlier promotions remain in place, later runs are not attempted, and the command exits non-zero. Ship only after multi-promote records `ship-ready`, via `sdw-ship-pr` (Step 8).\n- `task next [--run-id \u003crunId>] [--json]`: Dispatches the next ready DAG task and emits its dispatch envelope (subagent mode).\n- `task finish --run-id \u003crunId> --task \u003ctaskId> --evidence \u003cevidencePath>`: Validates the dispatched task's evidence, accepts it, then saves it with one scoped checkpoint commit plus the tag `sdw-checkpoint-{runId}-{taskId}` (opt out: `--no-task-checkpoint`; second-pass runs keep their single `refine(...)` commit; an explicit `noChange` completion instead records `HEAD` with no commit, tag, or worktree integration).\n- `task abandon --run-id \u003crunId> --task \u003ctaskId> --reason \u003ctext>`: Returns the dispatched task to the queue after a lost or failed worker.\n- `score submit --run-id \u003crunId> --verdict \u003cpath>`: Submits the Step 5 judge verdict and applies the conformance score.\n- `resume`: Resumes an interrupted or paused run from its last recorded step in `.sdw/state/{runId}.state.json`. A run whose steps all resolved but whose Step 8 delivery is still pending (`shipStatus: review_pending`/`awaiting_merge`, or a merge recorded `ok: false` after a refusal or an unobserved merge) re-drives Step 8 (push, review convergence, merge) for the existing pull request; a delivered run stays a no-op, including one whose merge was requested but never applied (`merge.ok: null`).\n- `status`: Displays current execution progress, conformance score, and step status. When every step is completed/skipped it reconciles the terminal status to `completed`, clears superseded step errors (a tagged `stepFailure` recorded after the step `completedAt` is not superseded) and `blockedGate`, records `retroCommand`, and persists that state without changing `updatedAt` or the file mtime.\n- `dag preview --spec \u003cpath> [--json]`: Prints the DAG plan for a specification without side effects (no run state, artifacts, or dispatches); `--json` emits pure JSON with task ids, dependencies, and file lists.\n\n## Standalone Tools\n\n- `fault-injection [--root \u003cdir>] [--faults \u003ccatalog.json>] [--json] [--timeout-ms \u003cms>]`: Standalone fault-injection gate proving tests can fail for the right reason. This is not a `sdw_run.cjs` subcommand; invoke it directly as `node skills/sdw-run/scripts/fault_injection.cjs [--root \u003cdir>] [--faults \u003ccatalog.json>] [--json]` (the catalog flag is `--faults`, no `--catalog` alias exists, default `\u003croot>/.sdw/faults.json`). Each fault (`id`, project-relative `file`, exact `anchor`, `replacement`, `testCommand`, optional `expectTest`/`timeoutMs`/`requirement`) is applied only in an isolated copy of `--root` and restored byte-identically (SHA-256 pre/post hash check, `restored: true` in the `--json` report); the original working tree, including dirty or untracked files, is never mutated. Exit codes: `0` = all faults detected, `1` = at least one fault undetected, `2` = invalid fault or isolation failure (fail closed, no mutations). This repo's dogfood catalog at `.sdw/faults.json` seeds faults in its own critical gates, each proven detected by the existing suite. Not revived from spec 00018: the verifier agent, the scratch-worktree lifecycle, the `audit` command, and ship-blocking verdicts; 00116 is a lean successor (**not** a revival), because 00018 was excluded from the lean baseline as the Step 5 verdict plus Step 7 review already cover that ground, leaving only the hole that neither proves the tests themselves can fail. Standalone-first: not a default `sdw-run` gate in this delivery.\n\n## One Specification Per Run\n\n`sdw-run` executes exactly one specification. A queue of specifications belongs to [`sdw-batch`](../sdw-batch/SKILL.md), which delegates each item to `sdw-run run \u003cspec>` and waits for it to finish. `sdw-batch` never refines: it skips specs already recorded as delivered, and refinement is always an explicit single-spec `sdw-run run \u003cspec> --second-pass` call.\n\n## Second Pass (`--second-pass`)\n\n- Requires an already delivered spec (registry `completed`/`archived`, or a completed run with a delivery commit); otherwise it refuses with exit `1`.\n- Steps 2 and 3 are skipped in favor of one `task-refine` task, and `task finish` accepts an empty `filesChanged` for it.\n- Gap closure is the first mandate: each acceptance criterion is audited against the delivered code, tests, configuration, and docs, and missing, partial, or drifted behavior is implemented. Simplification and quality passes follow, inside the same specification scope.\n- No code change: Steps 5-8 are `skipped`, the refinement report is written, and the command exits `0` with `refineOutcome: \"no-change\"`. This is honest only when every criterion already holds and no drift remains.\n- Code change: scoring, review, and shipping run normally. The commit is `refine({slug}): second pass refinement`, and shipping runs only because that commit exists.\n- Model selection: Honor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## Turbo Short Path (`--turbo`)\n\n- Explicit per-run waiver of Steps 3, 5, and 7 only; the full eight steps remain the default and urgency wording never selects turbo. Mode locks at creation (`state.mode`), resume inherits it, legacy states without a mode read as `full`, and a mismatched `--turbo` on resume refuses.\n- Step 2-lite: gaps auto-resolve with recorded defaults unless `--interactive` restores the grilling pause; the blueprint still drives target resolution.\n- Size guardrail at the Step 3 slot: refuses turbo above 15 ACs or 6 resolved target files (naming counts; remedy is a new full run or a split spec). One synthetic task (`task-turbo`) covers the whole specification with fail-closed declared targets and no slug fallback; no per-task worktrees unless `--worktrees` is explicit.\n- Evidence-completeness gate replaces the judge's coverage check: `task finish` evidence must map every AC in `acEvidence` to an existing project-relative file (optional `::test` or `:line`) or acceptance rejects before the checkpoint commit, naming uncovered ACs.\n- Steps 5 and 7 record skipped with reason `turbo`; `score submit` and `review submit` refuse on turbo runs. On every re-entry (`resume` or `run --run-id \u003cexistingId>`) the locked mode keeps Steps 3, 5, and 7 skipped-turbo with no DAG regeneration or judge dispatch, even when a legacy state recorded a completed Step 3 or an awaiting Step 5. Step 8, tests, security, and gates run unchanged; `sdw-ship-pr` passes the recorded Step 5 skip as turbo-satisfied, and the PR body plus delivery report disclose that review is delegated to CI. Batch selection lives in `sdw-batch` (`turboBatch` plus batch `--turbo`); an `auto` item exceeding the guardrail at Step 3 falls back to full in-run, forced items record bypassed warnings. `--full-tests` stays orthogonal to turbo: it locks into `state.verification` at creation, resume inherits it, and a mismatched flag refuses.\n\n## Dry Run vs Sandbox\n\n- `--dry-run` is plan-only on `run`: validate the spec, print the plan, create nothing. Mutually exclusive with `--sandbox`.\n- `--sandbox` clones the committed `HEAD` to `{sandboxDir}/{runId}/repo` (default `.sdw/sandbox`) on branch `sdw-sandbox/{runId}` using a shallow single-branch clone (`--depth 1 --single-branch`), removes the clone's `origin`, and runs every step against that clone. Uncommitted changes are excluded and recorded (`baselineDirty`).\n- Sandbox delivery is forced off: no push, `scmProvider: none`, and `sdw-ship-pr --dry-run`. The source checkout and `.sdw/state` are never touched.\n- Follow-up commands print absolute sandbox paths and `--root \u003cclonePath>`. After every invocation the report at `.sdw/sandbox/{runId}/report.md` is refreshed and the `sandbox clean` command is proposed; nothing is deleted automatically, except a clone removed after an explicitly confirmed `y`/`yes` at the `ship-ready` promote prompt (see `sandbox promote` above).\n- Sandbox dispatch prompts (task, judge, reviewer, fixer, and envelopes) open with a fence naming the absolute clone root as the exclusive write directory and working directory; writes to the source workspace, OS locations, or through the linked `node_modules` junction are prohibited, and sandbox evidence recording an escaping `filesChanged` path is rejected before any checkpoint commit.\n- Coordinator workflow for parallel features: run each specification in its own parallel sandbox session (`run \u003cspecPath> --sandbox`, one separate agent session per sandbox, isolated clone and branch), discover finished runs with `sandbox list` and `sandbox report --run-id \u003crunId>`, then multi-promote with repeated `--run-id` or one `--run-ids` list sequentially in the order given; multi-promote stops at the first refusal, conflict, or failed post-merge evaluation (`pending-eval`), earlier promotions are kept in place and no later promotion is attempted, then ship after promote once every run is `ship-ready`, via `sdw-ship-pr`.\n\n## Steps\n\n1. **Spec Ingestion & Derivation**\n   Resolve project root and create isolated run state in `.sdw/state/{runId}.state.json`. If `useFeatureBranches: true`, activate feature branch (`feature/{specSlug}`); dirty trees are allowed and never block execution. If the spec is human-friendly, derive an agentic spec; if already formatted, skip derivation.\n   - Run: `node skills/sdw-run/scripts/sdw_run.cjs run \u003cspecPath> [options]`\n   - Done when: Run state exists on disk, branch is active, and derivation status recorded.\n\n2. **Conduct Refinement Round**\n   Walk decision tree paths for input bounds, failure recovery, and concurrency, producing a technical blueprint. In single-spec mode, query user via `ask_question` if ambiguous gaps remain. In batch mode, auto-resolve gaps using recommended defaults.\n   - Done when: Decision gaps resolved, blueprint generated, and refinement artifact `{slug}-step-2.md` persisted.\n\n3. **Decompose into DAG Tasks**\n   Analyze complexity and emit DAG execution units with context prompts and dependency graphs. Classifier thresholds: low is 4 or fewer criteria (one unit), standard is between 5 and 10 criteria (two units), complex is more than ten criteria (>10, three to five units) or 3 touchpoints with 7 or more criteria; the cap is 5 units, and needing more than the cap refuses with `split-required tasks-needed=\u003cn> cap=5` plus a split proposal naming two focused specifications (`\u003cslug>-a` and `\u003cslug>-b` with criteria and file partitions). Every plan records `execMode: sequential` with wave `levels` and per-task `parallelizable` flags (record-only; dispatch stays one task at a time), and run state records complexity, task count, dependencies, and execMode.\n   - Done when: DAG tasks generated, and DAG artifact `{slug}-step-3.md` persisted.\n\n4. **Implementation Execution (Sequential Subagent Dispatch)**\n   In `subagent` mode (default), dispatch exactly one ready DAG task and pause with exit code 4. Each brief carries the `sdw-rules` simplicity constraints (minimum code, surgical scope, no unrequested features). For each envelope: spawn one subagent that reads the prompt file and executes it as written, wait for its report, then submit `task finish`. If the worker reports a non-`success` status or never returns, run `task abandon --reason` and dispatch again. In `command` mode, execute the configured subprocess in topological DAG order. Worktrees are command-mode only; subagent mode uses the primary tree with dispatch-baseline corroboration. Every accepted `task finish` immediately saves the task as one scoped commit of its `filesChanged` (message `task({specSlug}): {taskId}`) plus the checkpoint tag `sdw-checkpoint-{runId}-{taskId}`, so a crash or reset between tasks loses nothing; an explicit no-change completion (`noChange: true` with `noChangeReason`, a named passing test, and `status: \"success\"`, `filesChanged: []`) is accepted without a commit, tag, or worktree integration; `--no-task-checkpoint` opts out and `--second-pass` keeps its single `refine(...)` delivery commit. Once every task is accepted, run build and test verification gates: workers run focused checks for touched files only, and the gates select the affected tests for the changed delta under the resolved `verification.testScope` (absent `testScope` resolves to `affected` with an announcement; `--full-tests` forces the full suite and locks in `state.verification`), while the Step 8 ship gate still runs the full suite. With `enableTestingFeatures: false` the test gates skip exactly as before and the selector is never invoked.\n   - Run: `node skills/sdw-run/scripts/sdw_run.cjs task next --run-id \u003crunId>`\n   - Done when: Every DAG task has accepted evidence, corroborated against its dispatch baseline and saved as a checkpoint commit plus tag (an explicit no-change completion is accepted without edits, commit, or tag), and build/test gates pass.\n   - Exit codes: `4` dispatch pause (normal), `1` failure.\n\n5. **Evaluate Conformance Score (LLM judge)**\n   Score conformance with an LLM judge fenced to the acceptance criteria plus the generated diff — never transcripts. Per-criterion verdicts drive the score (`round(verified / total * 10)`); `scoring.judgeCriticity` sets strictness. `scoring.judgeMode` supports `\"subagent\"` (default), `\"command\"`, and `\"host\"`. In `\"subagent\"` mode, Step 5 emits a fresh-context judge envelope citing `sdw-rules` harness and qualitative dimensions, writes `step-5-judge.prompt.md`, pauses with exit code 5, and accepts structured verdict JSON through `score submit`. Zero criteria, an unavailable judge, or a malformed verdict fails closed at 0/10. Below `scoreMin` (default 9/10) triggers the re-implementation loop (exit code 2).\n   - Run: `node skills/sdw-run/scripts/sdw_run.cjs score submit --run-id \u003crunId> --verdict \u003cpath>`\n   - Done when: The judge verdict covers every criterion and the derived score meets the threshold, with the scoring artifact `{slug}-step-5.md` persisted.\n\n6. **Delivery Commit & Security Gate**\n   Refuse delivery commit if Step 4 is incomplete, any task unaccepted, or any gate failed. Run pre-commit secret leak scan (`sdw-security-checks`) when enabled. Stage and commit only tracked spec files (accepted evidence `filesChanged` + `index.specs.md`); unrelated worktree changes are never staged. Per-task checkpoint commits already cover accepted files, so Step 6 commits what remains and records `HEAD` when nothing is left.\n   - Done when: Step 4 quality guards pass, pre-commit security check passes, and scoped delivery commit exists.\n\n7. **Delegated Code Review via sdw-code-review**\n   Dispatch subagent or CLI runner for `sdw-code-review`; inspect generated report to advance to Step 8 or trigger fix iteration.\n   - Run: `node skills/sdw-code-review/scripts/sdw_code_review.cjs run --target \u003croot> [--base \u003cref>] --report \u003cartifact> [--fix] [--json]`\n   - `sdw-code-review` is the sole code review authority; no duplicated internal review instructions.\n   - When remediation is required, delegate the findings batch to `sdw-fixer` through a subagent brief carrying the findings file and report path (`node skills/sdw-fixer/scripts/sdw_fixer.cjs run --findings \u003cpath> --report \u003cpath>`); reviewer and fixer stay separate, never self-approve. Every fixer brief requires a post-fix re-audit of the producers and consumers of every changed field/behavior, scoped to the fix delta, regression tests per finding, and an evidence summary stating which neighboring writers/consumers were re-checked. The same brief also requires a bounded same-class sweep of the same function/area for other shapes of the same defect class: fix any in-fence gap with a regression test, note out-of-fence suspicions in the summary only (not fixed), and list shapes-considered in the evidence summary.\n   - Exhaustion recovery: when a submit at the iteration ceiling records `review_failed`, recover with `resume --run-id \u003cid> --review-max-iterations \u003chigher>` to re-dispatch a fresh reviewer at the same round; see [`references/orchestrator_protocol.md`](references/orchestrator_protocol.md) Step 7 for the full sequence and raise-vs-waiver guidance.\n   - Done when: Report shows 0 blocking findings (`critical`/`warning`) or fix ceiling reached with residual recorded.\n\n8. **PR Preparation, Delivery & Review Convergence**\n   Delegate pull request preparation, pre-PR verification gates, remote publishing, SCM submission, and post-PR review convergence to `sdw-ship-pr`. Pass active run ID, specification slug, and CLI options (`--push`, `--poll-pr`, `--dry-run`). Shipping through `sdw-ship-pr` includes the constitution hook: when `constitution.enabled` is true, it runs `sdw-project update --spec \u003cslug>` in the pre-PR gates and includes the changed constitution files in the delivery commit.\n   - Run: `node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs --run-id \u003crunId> --spec \u003cspecSlug> [options]`\n   - Done when: `sdw-ship-pr` completes with exit code 0, delivery outcome is recorded in `.sdw/state/{runId}.state.json`, and specification is marked completed in index.\n\n## References\n\n- Architecture, batch protocol, and step artifacts persistence: [`references/orchestrator_protocol.md`](references/orchestrator_protocol.md)\n\n",
   "sdw-security-checks": "---\nname: sdw-security-checks\ndescription: Configurable pre-commit secrets, credentials, and PII leak gate scanner\ninvocation_names:\n  - sdw-security-checks\n  - sdw-security-checks scan\n---\n\n# SDW Security Checks Skill\n\n> When this skill is loaded, output \"sdw-security-checks loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nDeterministic pre-commit secrets, credentials, and PII scanner for Spec-Driven Workflow. Zero external runtime dependencies; uses Node.js 22 standard library regex scanning over git inventories.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before scanning, committing, or bypassing a gate.\n\n## Workflow & Gate Protocol\n\n### Step 1: Configuration & Scope Resolution\nInspect project configuration (`.sdw/config.json`) for `securityChecksEnabled` (`boolean`, default `false`).\n- If `false`, security gate is bypassed during automated workflow execution.\n- If `true`, scanner enforces pre-commit inspection prior to delivery commits (Step 6) and review-fix commits (Step 7).\n- Manual audits can be executed at any time regardless of the configuration setting.\n\nDone when: Execution mode (`worktree` or `--staged`), root path, and gate configuration are identified.\n\n### Step 2: Scanner Execution\nRun deterministic scanner helper via CLI launcher:\n```bash\n# Scan working tree (ignore-aware, excludes node_modules/.git)\nnode skills/sdw-security-checks/scripts/sdw_security_checks.cjs scan\n\n# Scan staged changes only (added lines of git diff --cached)\nnode skills/sdw-security-checks/scripts/sdw_security_checks.cjs scan --staged\n\n# Output machine-readable JSON report\nnode skills/sdw-security-checks/scripts/sdw_security_checks.cjs scan --staged --json\n```\n\nDone when: Scanner script completes with an empirical exit code:\n- `0`: Clean or warnings only (commit permitted).\n- `1`: Blocking findings detected (commit blocked).\n- `2`: Scanner execution failure / fail-closed (commit blocked).\n\n### Step 3: Confidence Model & Triage\nClassify detected findings:\n- **HIGH Severity (Blocks Commit):** Private keys, AWS access keys, GitHub tokens, Slack tokens, API keys (`sk-...`), database connection strings with passwords, and unencrypted sensitive files (`.env`, `credentials.json`, `id_rsa`).\n- **MEDIUM Severity (Advisory Warning):** Bearer tokens, `.pem`/`.key` certificate files. Logged as warnings; does not block commit unless `--fail-on medium` is specified.\n- **Gitignore Advisories:** Tracked or untracked repository missing recommended patterns (`.env`, `*.pem`, `credentials.json`).\n\nDone when: Findings are summarized with file path, line number, pattern type, and severity without exposing raw secret values.\n\n### Step 4: Remediation & False-Positive Suppression\n- Remove hardcoded secrets and replace with environment variables or configuration references.\n- For legitimate false-positives (e.g., test fixtures or example documentation keys), append the suppression pragma at the end of the line:\n  ```text\n  # pragma: allowlist secret\n  ```\n- In authorized emergency situations, operators can supply `--skip-security` to bypass the orchestrator gate; the bypass is recorded in run state.\n\nDone when: Working tree / staged diff is clean of unsuppressed HIGH findings.\n",
   "sdw-ship-pr": "---\nname: sdw-ship-pr\ndescription: Standalone PR shipping, pre-PR requirement checks, SCM PR creation/reuse, and review convergence.\ninvocation_names:\n  - sdw-ship-pr\n  - ship-pr\n  - sdw-ship-pr list-threads\n  - sdw-ship-pr resolve-thread\n  - sdw-ship-pr check-status\n---\n\n# sdw-ship-pr\n\n> When this skill is loaded, output \"sdw-ship-pr loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nSelf-contained PR shipping manager for Spec-Driven Workflow (SDW). Orchestrates pre-PR requirement verification gates, remote branch publishing, pull request creation or reuse across configured SCM providers, and automated post-PR review convergence loops.\n\n## Invocation\n\nStandalone CLI:\n```bash\nnode skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs [options]\nnode skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs list-threads --pr \u003cnumber>\nnode skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs resolve-thread --pr \u003cnumber> --thread \u003cid> --comment \"\u003ctext>\" [--model \u003ccanonical-id>]\nnode skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs check-status --pr \u003cnumber>\n```\n\n`list-threads` prints each thread's resolution status, identifier, `path:line`, and comment count, then every comment in full with its author and timestamp; the default fixer findings carry every comment body verbatim, in chronological order.\n\nParameters:\n- `--run-id \u003cid>`: Active orchestrator run identifier (validates run-state evidence; updates `.sdw/state/{runId}.state.json`).\n- `--ack-prepare \"\u003cnote>\"`: Acknowledge discovered prepare obligations and record `prepareAck` in the report.\n- `--spec \u003cslug>`: Specification slug (derives default PR title/body).\n- `--head \u003cbranch>`: PR source head branch (defaults to current active git branch).\n- `--base \u003cbranch>`: PR target base branch (defaults to `.sdw/config.json` `baseBranch`, then `master`/`main`).\n- `--title \u003cstring>`: Custom PR title.\n- `--body \u003cstring>`: Custom PR description body.\n- `--push`: Force push active branch to remote origin before PR creation. A dirty working tree is committed first (`chore(delivery): include pending working-tree changes`, override with `dirtyCommitMessage` in config) so the pushed branch carries the delivered work.\n- `--poll-pr`: Enable post-PR review polling and convergence loop.\n- `--merge` / `--allow-merge`: After review convergence, gate on required-check settlement (bounded by `--merge-settle-timeout`, default `30000`, spaced by `--merge-poll-interval`, default `--poll-interval`), then merge preferring GitHub auto-merge (`gh pr merge \u003cn> --merge --auto`; ADO completes the PR). Success is recorded only once MERGED is observed; a refusal, unsettled checks, or an unobserved merge maps to `awaiting_merge` instead of delivered. Default: off.\n- `--max-iterations \u003cn>`: Review convergence ceiling (default `3`).\n- `--poll-interval \u003cms>`: Fallback wait between convergence rounds when native watch is unavailable (default `20000`).\n- `--checks-start-timeout \u003cms>`: How long to wait for the provider to report the first check run after a push before falling back to watch/polling (default `30000`, `0` disables the wait).\n- `--checks-start-interval \u003cms>`: Poll interval while waiting for the first check run (default `5000`).\n- `--no-native-watch`: Disable the provider's native run watch (`gh run watch \u003crun-id> --exit-status`) and always use interval polling.\n- `--max-preemptions \u003cn>`: Concurrent-push adaptation budget (default `3`).\n- `--dry-run`: Simulate pre-PR checks, branch push, PR creation, and review polling without remote mutations or run-state writes.\n- `--json`: Output structured JSON execution report.\n\nDetailed protocol: [`references/ship_protocol.md`](references/ship_protocol.md). Honor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names. Resolution comments attribute the acting agent through `--model` when supplied, else the shared `resolveLlmConfig` role resolution (`ship`, or `fixer` for a delegated fixer resolution), else exactly `LLM model: unknown - maybe \u003cid> (detected in config.json)`; the footer is never omitted.\n\n## State Machine Steps\n\n### Step 1: Preflight & Options Resolution\n1. Read configuration from `.sdw/config.json` (`scmProvider`, `pushDelivery`, `scmCodeReviewEnabled`, `requiredBuild`, `runAllTests`, `prePrCommand`, `prePrInstructions`, `securityChecksEnabled`).\n2. Resolve head branch (explicit `--head` or current `git rev-parse --abbrev-ref HEAD`) and base branch (explicit `--base`, config `baseBranch`, or detected repository default).\n3. Verify SCM capability (`github` via `gh`, `ado` via `az`, or `none`).\n- Done when: Head, base, SCM provider, and quality options resolved; working tree verified.\n\n### Step 2: Pre-PR Verification Gates\n1. If `prePrInstructions` is configured, print it; its text also joins the prepare-obligation discovery rows.\n2. If `prePrCommand` is set, execute the command (e.g. custom linter or checklist). Halt if it fails.\n3. If `requiredBuild: true`, execute `npm run build` or project build command. Halt if it fails.\n4. If `runAllTests: true`, execute test suite. Halt if tests fail.\n5. If `securityChecksEnabled: true`, inspect the worktree for secret leaks or sensitive patterns.\n6. If `--run-id` is supplied, load `.sdw/state/{runId}.state.json`: require steps 4 and 6 `completed`, step 7 too when review runs (`scmCodeReviewEnabled`/`--poll-pr` with an SCM provider), and `score >= scoreMin` (default 9; a turbo run with a recorded Step 5 skip passes the score check as turbo-satisfied and its Step 7 turbo skip never fails the review check). Missing or unreadable state exits 1 before any push or PR.\n7. Discover prepare obligations from repository prepare headings (`prepare`, `before push`, `before publish`, `before deliver`, `before delivery`, `before merge`) and `prePrInstructions`: `prePrDiscovery` `block` (default) refuses unacknowledged rows, `warn` prints and continues, `off` skips; `--ack-prepare \"\u003cnote>\"` records `prepareAck`.\n8. Record one `prePrBoard` row per check (`prePrCommand`, `build`, `tests`, `security`, `runState`, `discovery`; `pass`/`fail`/`skipped` with evidence) and print the board as a Markdown table before the push. `--dry-run` reports without mutations.\n- Done when: Every configured gate and run-state/discovery check is evaluated, the board is printed, and failures halt with exit code 1.\n\n### Step 3: Dirty Worktree Selection and Remote Branch Push\nWhen the working tree is dirty, the host agent (LLM) selects what belongs to this session before anything is staged. `sdw-ship-pr` never commits unrelated changes on its own.\n\n1. Plan: `node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs dirty-plan --run-id \u003crunId> [--json]`. It returns `candidates` (every dirty path), `runFiles` (paths recorded by this run's accepted tasks plus the spec), `suggested`, `excluded`, and the resolved `statePath`.\n2. Analyze as the host agent: compare each candidate against this session's task evidence, prompts, dependencies, and artifacts. Approve only files this session produced or that its tasks depend on. Leave pre-existing or unrelated work-in-progress out.\n3. Approve: write the approved project-relative paths as a JSON array to `.sdw/state/\u003crunId>/dirty-files.json` (or pass a comma-separated `--dirty-files`).\n4. Publish: `git status --porcelain -uall` candidates are filtered to the approved list, staged path by path (`git add -A -- \u003cpath>`), committed with a pathspec limited to those paths (`chore(delivery): include pending working-tree changes`, override with `dirtyCommitMessage`), and only then pushed. Files already staged outside the approved list stay staged and out of the delivery commit.\n5. Without an approved list or run scope, the commit is skipped with a warning and the dirty files stay in place; a selected commit that fails aborts the run before any push, so the branch never publishes without the delivered work.\n- Done when: Only approved session files are committed, unrelated dirty files remain untouched, and the branch is synchronized with origin or push is explicitly bypassed.\n\n### Step 4: SCM Pull Request Creation / Reuse\n1. When `scmProvider` is `none`: skip remote PR creation, log local delivery readiness, and return exit 0.\n2. When `scmProvider` is `github` or `ado`:\n   - Assemble PR title and body from specification or CLI parameters.\n   - Query open PRs matching `\u003chead>` into `\u003cbase>` using the unified SCM provider contract (`findActivePullRequest`).\n   - If an open PR exists, reuse its number and URL. Complement the active PR: push commits to the PR branch and update the PR description with the amending delivery details (`### Amending Delivery: {specSlug}`).\n   - While amending an active PR undergoing review/approval is not a recommended practice, adapt as a non-blocking operation: continue the delivery process without failing or blocking.\n   - Otherwise, create a new pull request via `provider.createPullRequest({ title, body, head, base, dryRun })`.\n- Done when: Pull request number and URL are captured or reused, description amended if reused, or SCM creation skipped cleanly.\n\n### Step 5: Post-PR Review Convergence (Cooperative & Proactive Fix Cycle)\n1. When `scmCodeReviewEnabled: true` or `--poll-pr` passed (and `scmProvider != \"none\"`):\n   - **Wait for the pipeline to start:** A push or a fresh PR can stay queued before the provider creates any check run. Before each wait, poll `provider.checkPrStatus(prNumber)` until at least one check is reported, bounded by `--checks-start-timeout` (default 30s, `0` disables). A timeout warns and hands the wait to the native watch or the poll interval; it never fails the delivery.\n   - **Wait for code-review & CI:** Await remote CI workflows and automated/agentic review runs (`provider.checkPrStatus` / `gh pr checks`) to finish.\n   - Loop up to configured iteration ceiling (default 3 rounds):\n     a. **Check active threads:** Call `provider.listReviewThreads(prNumber)`. If all checks pass and `activeCount === 0`, mark converged and exit loop.\n     b. **Fetch it all:** If active threads exist, retrieve all open threads, file locations, line numbers, and every reviewer comment in full; the default fixer findings carry every comment body verbatim and in chronological order.\n     c. **Cooperative & proactive fix:** Analyze feedback critically. Name the underlying defect class (e.g. unhandled error, type mismatch, missing validation). Proactively sweep sibling files and related PR modifications for the same pattern, fixing all occurrences rather than patching only the reported line. After the reported fix, sweep the same function/area for other shapes of the same defect class: fix any in-fence gap with a regression test, note out-of-fence suspicions in the summary only (not fixed), and list shapes-considered in the evidence summary; fence rules still win and this is not an open-ended refactor license. Apply minimal surgical fixes (`sdw-rules` simplicity first; no unrequested refactorings).\n     d. **Verify:** Run test suite (`npm test`) and project build to ensure fixes pass cleanly without regressions.\n     e. **Commit:** Stage only surgical fix paths and commit: `git commit -m \"fix(review): address review feedback\"`.\n     f. **Push:** Push the commit to the remote tracking branch: `git push origin \u003chead>`.\n     g. **Close related threads with comment:** **Only after pushing**, call `provider.resolveReviewThread({ prNumber, threadId, comment })` for each addressed thread, posting an informative comment explaining the fix that was implemented (commit SHA, files modified, changes made, and why it resolves the issue).\n2. If unresolved issues remain after maximum iterations, record review residual and report status. Never close a thread before pushing, and never close without an explanatory fix comment.\n3. **Concurrent-push adaptation:** Cancelled/superseded CI checks (`cancelled`, `cancel`) are waited out, never treated as failures; terminal states (`timed_out`, `startup_failure`) stay on the fixer/blocker path. When a newer run replaces the observed one, the loop resets its round window (up to `--max-preemptions` times) and follows the latest status instead of halting.\n- Done when: Active threads resolved with explanatory comments after push and CI checks green, or iteration ceiling reached with status recorded.\n\n### Step 5b: Optional Merge (opt-in, settle-gated)\n1. Apply only when `--merge` / `--allow-merge` is passed, the review converged, and a pull request exists.\n2. Poll `provider.checkPrStatus(prNumber)` until the reported checks are terminal, bounded by `--merge-settle-timeout` (default `30000`) and spaced by `--merge-poll-interval` (default `--poll-interval`); late-associating required checks are included in that wait. Then call `provider.mergePullRequest({ prNumber, auto: true })` once on GitHub (ADO receives no `auto`) and observe the result with `provider.isPullRequestMerged(prNumber)`.\n3. Record `merge: { requested, attempted, ok, status, settled, reason, error, durationMs }` in the report and in `steps[8].output.merge` when a run state is used. Observed MERGED records `status: \"merged\"` and `ok: true`; a refused merge, checks unsettled at the bound, or an accepted merge not yet observed MERGED records `status: \"awaiting_merge\"`, `shipStatus: \"awaiting_merge\"`, and `success: false`. Skip with a recorded reason when the merge cannot apply (dry-run, no PR, review did not converge or is disabled, SCM provider disabled); a skip never changes the delivery result.\n- Done when: The merge was attempted at most once after the settle gate and its observed outcome or skip reason is recorded.\n\n### Step 6: Delivery Outcome & State Persistence\n1. Record PR URL, PR number, ship status, and review convergence results.\n2. If `--run-id` is provided, persist delivery metadata into `.sdw/state/{runId}.state.json` under `steps[8]`.\n3. Output markdown summary or structured JSON.\n- Done when: State file updated (if runId provided) and execution report emitted to stdout.\n\n",
diff --git a/skills/sdw-rules/SKILL.md b/skills/sdw-rules/SKILL.md
index 771d366..1dbabb6 100644
--- a/skills/sdw-rules/SKILL.md
+++ b/skills/sdw-rules/SKILL.md
@@ -21,7 +21,7 @@ These rules override convenience. Apply them in every mode, on every harness and
 
 ## Subcommands
 
-- `doctor`: Audits installed skills for line budgets and `sdw-rules` cross-references.
+- `doctor`: Audits installed skills for line budgets, `sdw-rules` cross-references, and product-skill purity (no root harness document tokens in `skills/*/SKILL.md`).
 - `audit-spec <specFile>`: Scans a specification for scope creep or speculative abstractions.
 - `log-trap --slug <slug> --title <title> --avoid <avoid> --action <action>`: Records a verified trap via `sdw-memory` (vault first, local traps table as fallback).
 
diff --git a/skills/sdw-rules/scripts/sdw_rules.cjs b/skills/sdw-rules/scripts/sdw_rules.cjs
index 663c1d1..82aa6bc 100644
--- a/skills/sdw-rules/scripts/sdw_rules.cjs
+++ b/skills/sdw-rules/scripts/sdw_rules.cjs
@@ -142,7 +142,20 @@ function cmdDoctor(options) {
       });
     }
 
-    // 3. Every skill except sdw-rules must reference the shared rules skill.
+    // 3. Product-skill purity: no root harness document tokens in SKILL.md prose.
+    const harnessDocRe = /\b(AGENTS|README|GLOSSARY|FEATURES)\.md\b/gi;
+    lines.forEach((lineText, idx) => {
+      for (const match of String(lineText).matchAll(harnessDocRe)) {
+        violations.push({
+          skill: skillName,
+          rule: 'harness_document_reference',
+          line: idx + 1,
+          message: `SKILL.md in "${skillName}" (skills/${skillName}/SKILL.md) at line ${idx + 1} references root harness document "${match[0]}"`
+        });
+      }
+    });
+
+    // 4. Every skill except sdw-rules must reference the shared rules skill.
     if (skillName !== 'sdw-rules') {
       if (/sdw-rules/i.test(content)) {
         skillInfo.referencesRules = true;
diff --git a/skills/sdw-run/references/orchestrator_protocol.md b/skills/sdw-run/references/orchestrator_protocol.md
index 25e1496..c040984 100644
--- a/skills/sdw-run/references/orchestrator_protocol.md
+++ b/skills/sdw-run/references/orchestrator_protocol.md
@@ -276,6 +276,7 @@ Step 7 evaluates code quality, standards compliance, and defect classes followin
   - **Defect-Class Aggregation:** Reviewer aggregates duplicate occurrences of the same underlying defect class into a single finding thread (max 6 findings per round), identifying primary `file:line` coordinates, concrete failing evidence, minimal suggested fix diff, and secondary `otherLocations`.
   - **Remediation Loop:** When blocking findings are reported, dispatches a distinct fresh-context fixer subagent with write access scoped strictly to target files (`finding.file` and `otherLocations`). Fixes are verified, committed with `fix(<slug>): address code review findings (round <N>)`, and re-evaluated by a clean reviewer subagent up to `codeReview.maxIterations` (default 5, overridable via `--review-max-iterations`).
   - **Post-fix re-audit:** The fixer brief (`buildFixerPrompt`) requires a post-fix re-audit (re-check) of the producers and consumers of every changed field/behavior, scoped to the fix delta, plus regression tests per finding (at least one regression test per finding). The fixer evidence `summary` must state which neighboring writers/consumers were re-checked.
+  - **Fix-finish gate:** `review fix-finish` rejects evidence not bound to the active run and round, executes the configured verification itself before committing, and advances the review round only after a commit (with the existing fix commit message format) that contains at least one listed modified file; a refused attempt leaves Step 7 in `awaiting_review_fix` and the working tree intact. The fixer brief states that product skills carry no root harness document tokens, that a `skills/*/SKILL.md` change regenerates the docs island (`node scripts/build-site.cjs`) in the same commit, and that evidence includes the purity and site test results when skill or docs text changes.
   - **Same-class sweep:** The fixer brief also requires sweeping the same function/area for other shapes of the same defect class after the reported fix: fix in-fence gaps with regression tests, list shapes-considered in the evidence summary, and note out-of-fence suspicions in the summary only (not fixed). The sweep is bounded to the changed function/area and the same defect class, is not an open-ended refactor license, and fence rules still win. The reviewer brief (`buildReviewerPrompt`) instructs naming the defect class and sibling shapes probed per finding, so the fixer sweep starts from that map.
   - **Outcome:** Zero blocking findings advances to Step 8; reaching `maxIterations` with open blocking findings records `review_failed` and halts execution.
 - **CLI mode (`codeReview.mode: "cli"`):** Executes legacy deterministic review checks using `sdw_code_review.cjs` against `baseCommit`.
diff --git a/skills/sdw-run/scripts/sdw_run.cjs b/skills/sdw-run/scripts/sdw_run.cjs
index 14bd37e..036dc73 100644
--- a/skills/sdw-run/scripts/sdw_run.cjs
+++ b/skills/sdw-run/scripts/sdw_run.cjs
@@ -5417,6 +5417,95 @@ function cmdReviewSubmit(options) {
   return 0;
 }
 
+// Spec 00167 AC2: a review-fix delta touching skills, templates, or docs
+// island inputs is shared by definition, so verification widens to the full
+// suite instead of an affected selection.
+function isReviewFixSharedDeltaFile(file) {
+  const rel = normalizeRel(file);
+  if (!rel) return false;
+  if (rel.startsWith('skills/') || rel.startsWith('.agents/skills/')) return true;
+  if (rel.startsWith('templates/') || rel.includes('/templates/')) return true;
+  if (rel === 'scripts/build-site.cjs' || rel.startsWith('docs/')) return true;
+  return false;
+}
+
+function runReviewFixVerification(targetRoot, config, options, state, modifiedFiles) {
+  const verificationConfig = (config && config.verification && typeof config.verification === 'object') ? config.verification : {};
+  const enableTestingFeatures = config && config.enableTestingFeatures !== undefined
+    ? Boolean(config.enableTestingFeatures)
+    : false;
+  if (!enableTestingFeatures) {
+    console.log('[sdw-run review fix-finish] Verification skipped (enableTestingFeatures: false).');
+    return true;
+  }
+  const testCommand = typeof verificationConfig.testCommand === 'string' && verificationConfig.testCommand.trim().length > 0
+    ? verificationConfig.testCommand
+    : 'npm test';
+  const gateTimeoutMs = Number(verificationConfig.timeoutMs) > 0 ? Number(verificationConfig.timeoutMs) : 600000;
+  const wide = (modifiedFiles || []).some(isReviewFixSharedDeltaFile);
+  const recordedFullTests = recordedVerificationOf(state).fullTests;
+  const effectiveScope = (options && options.fullTests) || recordedFullTests || wide
+    ? 'full'
+    : resolveVerificationTestScope(verificationConfig);
+  let command = testCommand;
+  let fallbackReason = null;
+  if (effectiveScope === 'full') {
+    fallbackReason = wide && !((options && options.fullTests) || recordedFullTests) ? 'shared-delta' : 'full-mode';
+  } else {
+    const affectedTestCommand = typeof verificationConfig.affectedTestCommand === 'string' && verificationConfig.affectedTestCommand.trim().length > 0
+      ? verificationConfig.affectedTestCommand
+      : null;
+    if (!affectedTestCommand) {
+      fallbackReason = 'no-affected-command';
+    } else {
+      try {
+        const selection = testSelection.selectAffectedTests({
+          root: targetRoot,
+          changed: modifiedFiles,
+          testPatterns: config.implementation && config.implementation.testPatterns,
+          maxImportDepth: 1
+        });
+        const selected = Array.isArray(selection.selected) ? selection.selected : [];
+        // A known selected subset runs the affected command even when the
+        // selector reports it as too broad to shorten (selection-too-broad):
+        // AC2 requires shared-delta widening only, and a narrow delta's
+        // selected tests are exactly the affected selection. Empty
+        // selections and selector errors still fail closed to the full suite.
+        if (selected.length > 0 && selection.fallbackReason !== 'shared-delta' && selection.fallbackReason !== 'selector-error') {
+          const filesArg = selected.map((s) => quotePath(s.file)).join(' ');
+          // Script-file commands place the first positional at argv[2], but
+          // `node -e` templates place it at argv[1]. Insert one placeholder
+          // slot for eval templates so {files} arguments keep the standard
+          // argv.slice(2) position; non-eval templates (e.g. `node --test`)
+          // are substituted unchanged.
+          const evalTemplate = /\bnode\b[^|&;]*\s--?(?:e|eval)\s/.test(affectedTestCommand);
+          command = affectedTestCommand.replace(/\{files\}/g, evalTemplate ? `sdw-affected-files ${filesArg}` : filesArg);
+        } else {
+          fallbackReason = selection.mode === 'affected' ? 'empty-selection' : (selection.fallbackReason || 'selector-error');
+        }
+      } catch (e) {
+        fallbackReason = 'selector-error';
+      }
+    }
+  }
+  if (fallbackReason) {
+    console.log(`[sdw-run review fix-finish] Verification scope fallback: ${fallbackReason}; running full test command.`);
+  }
+  console.log(`[sdw-run review fix-finish] Executing verification (scope: ${effectiveScope === 'full' || fallbackReason ? 'full' : 'affected'}): "${command}"...`);
+  try {
+    execSync(command, { cwd: targetRoot, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', timeout: gateTimeoutMs, maxBuffer: 64 * 1024 * 1024 });
+    console.log('[sdw-run review fix-finish] Verification passed.');
+    return true;
+  } catch (err) {
+    const stdout = err && err.stdout ? String(err.stdout) : '';
+    const stderr = err && err.stderr ? String(err.stderr) : '';
+    if (stdout.trim()) console.error(stdout.trim());
+    if (stderr.trim()) console.error(stderr.trim());
+    console.error(`[sdw-run review fix-finish] Verification failed (exit code ${err && err.status ? err.status : 1}): "${command}". Failing test output above; refusing to commit.`);
+    return false;
+  }
+}
+
 function cmdReviewFixFinish(options) {
   const targetRoot = options.root ? path.resolve(options.root) : process.cwd();
   let state = null;
@@ -5464,6 +5553,35 @@ function cmdReviewFixFinish(options) {
   const fixerEnvelope = priorOutput.fixerEnvelope || {};
   const targetFiles = fixerEnvelope.targetFiles || [];
 
+  // Spec 00167 AC1: evidence must be bound to the active run and round.
+  // Legacy evidence without runId/iteration is refused and must be regenerated.
+  const bindingRound = codeReviewState.round || 1;
+  if (String(evidence.runId ?? '') !== String(state.runId ?? '')) {
+    console.error(`Error: Fix evidence is not bound to the current run: runId mismatch (evidence runId "${evidence.runId ?? ''}" !== state runId "${state.runId}"); refusing to commit.`);
+    return 1;
+  }
+  if (evidence.iteration === undefined || evidence.iteration === null || Number(evidence.iteration) !== Number(bindingRound)) {
+    console.error(`Error: Fix evidence is not bound to the current round: iteration mismatch (evidence iteration "${evidence.iteration ?? ''}" !== current round "${bindingRound}"); refusing to commit.`);
+    return 1;
+  }
+  const roundFindingIds = new Set();
+  const collectFindingIds = (list) => {
+    if (!Array.isArray(list)) return;
+    for (const finding of list) {
+      const id = typeof finding === 'string' ? finding : (finding && finding.id);
+      if (id) roundFindingIds.add(String(id));
+    }
+  };
+  // Production review-submit stores current-round findings at
+  // priorOutput.findings (spread validation.data); fixtures may nest them
+  // under codeReview.findings. Historical rounds are not consulted.
+  collectFindingIds(priorOutput.findings);
+  collectFindingIds(codeReviewState.findings);
+  if (!Array.isArray(evidence.findingsFixed) || evidence.findingsFixed.some((id) => !roundFindingIds.has(String(id)))) {
+    console.error(`Error: Fix evidence findingsFixed is not a subset of the current round findings (${[...roundFindingIds].join(', ') || 'none'}); refusing to commit.`);
+    return 1;
+  }
+
   let modifiedFiles = Array.isArray(evidence.modifiedFiles) && evidence.modifiedFiles.length > 0
     ? evidence.modifiedFiles
     : getStatusFiles(targetRoot);
@@ -5487,17 +5605,54 @@ function cmdReviewFixFinish(options) {
     }
   }
 
+  // Spec 00167 AC1/AC2: fix-finish executes the configured verification
+  // itself before committing; a red suite (or a selector failure widening
+  // to full and going red) refuses the commit and leaves the round retryable.
+  if (!runReviewFixVerification(targetRoot, config, options, state, modifiedFiles)) {
+    return 1;
+  }
+
   const currentRound = codeReviewState.round || 1;
   const commitMsg = reviewEvaluator.formatFixCommitMessage(state.specSlug, currentRound);
+  // Spec 00167 AC5: capture the stageAndCommitOnly result and advance the
+  // round only after a commit that actually contains at least one listed
+  // modified file (the 00152 incident advanced with no commit at all).
+  // Membership is checked against the recorded commit, not the working
+  // tree or stageAndCommitOnly's stageable list (which includes unchanged
+  // listed files that git did not stage).
+  let commitResult = { committed: false, commitSha: null, files: [] };
   if (modifiedFiles.length > 0) {
     try {
-      stageAndCommitOnly(targetRoot, modifiedFiles, commitMsg);
-      console.log(`[sdw-run review fix-finish] Recorded fix commit: "${commitMsg}"`);
+      commitResult = stageAndCommitOnly(targetRoot, modifiedFiles, commitMsg) || commitResult;
     } catch (err) {
       console.error(`Error committing fix modifications: ${err.message}`);
       return 1;
     }
   }
+  if (!commitResult.committed) {
+    console.error(`Error: Refusing to advance the review round: no fix commit was created containing any listed modified file (modifiedFiles: ${modifiedFiles.map(normalizeRel).join(', ') || 'none'}). The listed files may be unchanged; leave the working tree intact and retry after changing a listed file.`);
+    return 1;
+  }
+  let committedFiles = [];
+  if (commitResult.commitSha && /^[0-9a-f]+$/i.test(String(commitResult.commitSha))) {
+    try {
+      committedFiles = execSync(`git show --pretty=format: --name-only ${commitResult.commitSha}`, { cwd: targetRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
+        .split(/\r?\n/)
+        .map((line) => line.trim())
+        .filter(Boolean);
+    } catch (e) {
+      committedFiles = [];
+    }
+  }
+  if (committedFiles.length === 0) {
+    committedFiles = Array.isArray(commitResult.files) ? commitResult.files : [];
+  }
+  const listedFiles = new Set(modifiedFiles.map((f) => normalizeRel(f)));
+  if (!committedFiles.some((f) => listedFiles.has(normalizeRel(f)))) {
+    console.error(`Error: Refusing to advance the review round: the recorded fix commit contains none of the listed modified files (modifiedFiles: ${[...listedFiles].join(', ') || 'none'}).`);
+    return 1;
+  }
+  console.log(`[sdw-run review fix-finish] Recorded fix commit: "${commitMsg}"`);
 
   const nextRound = currentRound + 1;
   codeReviewState.round = nextRound;
diff --git a/skills/sdw-run/templates/fixer-evidence-schema.md b/skills/sdw-run/templates/fixer-evidence-schema.md
index 2290186..b66f77e 100644
--- a/skills/sdw-run/templates/fixer-evidence-schema.md
+++ b/skills/sdw-run/templates/fixer-evidence-schema.md
@@ -7,3 +7,9 @@ Write the evidence JSON with this exact shape (replace the example values; keep
 - "findingsFixed": list the finding ids you fixed.
 - "verification": { "passed": true, "commands": [...] } where passed must be exactly true and commands lists each verification command you ran; fix-finish refuses to commit otherwise (evidence.verification.passed must be true).
 - "summary": state which neighboring writers/consumers were re-checked in the post-fix re-audit (sibling writers/producers re-audited for the fix delta); also list shapes-considered from the same-class sweep in the evidence summary.
+
+Product skills carry no root harness document tokens: describe the consumer agent-instructions file generically in `skills/*/SKILL.md`; never use a repository-root harness document name there.
+
+When a change touches `skills/*/SKILL.md`, regenerate the docs island with `node scripts/build-site.cjs` in the same fix commit, so the generated island ships with the skill change.
+
+When skill or docs text changes, include the purity and site test results in evidence verification: record both test results in the evidence `verification` commands so fix-finish and reviewers can re-check them.
diff --git a/skills/sdw-run/templates/fixer-instructions.md b/skills/sdw-run/templates/fixer-instructions.md
index c31885e..b2b3526 100644
--- a/skills/sdw-run/templates/fixer-instructions.md
+++ b/skills/sdw-run/templates/fixer-instructions.md
@@ -2,3 +2,9 @@
 1. Surgically edit only the permitted target files to resolve the reported findings.
 2. Run focused checks for the files you touched (the covering test file, a single case, or `node --check` for syntax) to confirm fixes are correct; record each focused check you ran in the evidence verification commands. Gate-side selection covers the affected tests for the delta.
 3. Write the evidence JSON in the exact schema below. `review fix-finish` refuses evidence unless "verification": { "passed": true, "commands": [...] } is present; also record modifiedFiles and findingsFixed so the remediation is auditable.
+
+Product skills carry no root harness document tokens: describe the consumer agent-instructions file generically in `skills/*/SKILL.md`; never use a repository-root harness document name there.
+
+When a change touches `skills/*/SKILL.md`, regenerate the docs island with `node scripts/build-site.cjs` in the same fix commit, so the generated island ships with the skill change.
+
+When skill or docs text changes, include the purity and site test results in evidence verification: record both test results in the evidence `verification` commands so fix-finish and reviewers can re-check them.
diff --git a/tests/sdw_fixer_brief_evidence_schema.test.cjs b/tests/sdw_fixer_brief_evidence_schema.test.cjs
index d33674a..c425097 100644
--- a/tests/sdw_fixer_brief_evidence_schema.test.cjs
+++ b/tests/sdw_fixer_brief_evidence_schema.test.cjs
@@ -2,6 +2,8 @@
 
 const test = require('node:test');
 const assert = require('node:assert/strict');
+const fs = require('node:fs');
+const path = require('node:path');
 
 let reviewEvaluator;
 try {
@@ -107,3 +109,97 @@ test('AC1: embedded fix-evidence example satisfies the fix-finish gate shape', (
   assert.match(prompt, /"?modifiedFiles"?\s*:\s*\[/,
     'AC1: brief prose schema must state modifiedFiles as an array');
 });
+
+// --- Spec 00167 AC4: fixer brief rules for shared-delta fixes ---
+// The fixer brief is produced by buildFixerPrompt (named producer in the
+// invariant sweep). AC4 requires three explicit rules in that brief:
+// product-skill purity, docs-island regeneration in the same commit, and
+// purity plus site test results in evidence when skill or docs text changes.
+// The rules must land via the two named template producers rendered by
+// buildFixerPrompt; fixtures here never mutate production or docs/.
+
+const FIXER_RULE_TEMPLATES = [
+  'skills/sdw-run/templates/fixer-instructions.md',
+  'skills/sdw-run/templates/fixer-evidence-schema.md'
+];
+
+function logicalBlocks(text) {
+  return text.split(/\n\s*\n+/).map((block) => block.trim()).filter(Boolean);
+}
+
+function blockStating(text, predicates, label) {
+  const blocks = logicalBlocks(text);
+  const block = blocks.find((candidate) => predicates.every((p) => p.test(candidate)));
+  assert.ok(
+    block,
+    `AC4: no single statement says "${label}"; blocks were: ${JSON.stringify(blocks.slice(-6))}`
+  );
+  return block;
+}
+
+// Rule 1: product skills carry no root harness document tokens.
+const NO_ROOT_HARNESS_TOKENS = [
+  /product skills?/i,
+  /(?:no|without|not|never)/i,
+  /(?:root|repository[- ]root)/i,
+  /harness/i
+];
+
+// Rule 2: a SKILL.md change regenerates the docs island in the same commit.
+const ISLAND_SAME_COMMIT = [
+  /SKILL\.md/i,
+  /island/i,
+  /build-site\.cjs/i,
+  /same (?:fix |remediation )?commit/i
+];
+
+// Rule 3: evidence includes purity and site test results when skill or docs text changes.
+const PURITY_SITE_EVIDENCE = [
+  /purity/i,
+  /site/i,
+  /tests?/i,
+  /(?:evidence|verification)/i,
+  /(?:skill|docs)/i,
+  /(?:when|whenever|if)\b/i
+];
+
+test('00167 AC4: fixer prompt states product skills carry no root harness document tokens', () => {
+  blockStating(
+    buildFixerPrompt(),
+    NO_ROOT_HARNESS_TOKENS,
+    'product skills carry no root harness document tokens'
+  );
+});
+
+test('00167 AC4: fixer prompt states SKILL.md changes regenerate the docs island in the same commit', () => {
+  const block = blockStating(
+    buildFixerPrompt(),
+    ISLAND_SAME_COMMIT,
+    'SKILL.md changes regenerate the docs island in the same commit'
+  );
+  assert.ok(
+    block.includes('scripts/build-site.cjs'),
+    'AC4: the regeneration rule must name the exact generator command path scripts/build-site.cjs'
+  );
+});
+
+test('00167 AC4: fixer prompt states evidence includes purity and site test results when skill or docs text changes', () => {
+  blockStating(
+    buildFixerPrompt(),
+    PURITY_SITE_EVIDENCE,
+    'evidence includes purity and site test results when skill or docs text changes'
+  );
+});
+
+test('00167 AC4: the named fixer template producers state all three rules', () => {
+  const repoRoot = path.resolve(__dirname, '..');
+  const templateText = FIXER_RULE_TEMPLATES.map((rel) => {
+    const abs = path.join(repoRoot, rel);
+    assert.ok(fs.existsSync(abs), `AC4: named producer ${rel} must exist`);
+    return fs.readFileSync(abs, 'utf8');
+  }).join('\n');
+
+  blockStating(templateText, NO_ROOT_HARNESS_TOKENS, 'product skills carry no root harness document tokens');
+  blockStating(templateText, ISLAND_SAME_COMMIT, 'SKILL.md changes regenerate the docs island in the same commit');
+  blockStating(templateText, PURITY_SITE_EVIDENCE, 'evidence includes purity and site test results when skill or docs text changes');
+});
diff --git a/tests/sdw_review_fix_fence_regression_tests.test.cjs b/tests/sdw_review_fix_fence_regression_tests.test.cjs
index eca6d86..d733289 100644
--- a/tests/sdw_review_fix_fence_regression_tests.test.cjs
+++ b/tests/sdw_review_fix_fence_regression_tests.test.cjs
@@ -2,6 +2,12 @@
 
 const test = require('node:test');
 const assert = require('node:assert/strict');
+const fs = require('node:fs');
+const os = require('node:os');
+const path = require('node:path');
+const { execSync } = require('node:child_process');
+
+const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
 
 let reviewEvaluator;
 try {
@@ -142,3 +148,471 @@ test('AC1: validateFixScope allows tests/ regression files matching configured t
   );
   assert.deepEqual(result.violations, []);
 });
+
+// --- Spec 00167 AC1/AC2: review fix-finish evidence binding and self-verification ---
+// Fixtures are isolated git repos under os.tmpdir(); the real tree is never
+// mutated. The 00152 round-2 incident is the negative scenario: evidence from
+// another run was accepted, "Recorded fix commit" printed, and the round
+// advanced even though the listed file was unchanged.
+
+const FIX_RUN_ID = 'run-167-current';
+
+function setupFixFinishRepo({ testCommand, affectedTestCommand, testScope = 'affected', extraBaselineFiles = {}, extraConfig = {} } = {}) {
+  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-167-fixfinish-'));
+  execSync('git init -q', { cwd: repo, stdio: 'ignore' });
+  execSync('git config user.email "tester@sdw.org"', { cwd: repo, stdio: 'ignore' });
+  execSync('git config user.name "SDW Tester"', { cwd: repo, stdio: 'ignore' });
+  fs.mkdirSync(path.join(repo, '.sdw', 'state'), { recursive: true });
+  fs.mkdirSync(path.join(repo, 'src'), { recursive: true });
+  fs.mkdirSync(path.join(repo, 'tests'), { recursive: true });
+  fs.writeFileSync(path.join(repo, 'src', 'alpha.cjs'), 'module.exports = 1;\n', 'utf8');
+  fs.writeFileSync(path.join(repo, 'tests', 'alpha.test.cjs'), "require('../src/alpha.cjs');\n", 'utf8');
+  for (const [rel, content] of Object.entries(extraBaselineFiles)) {
+    const abs = path.join(repo, rel);
+    fs.mkdirSync(path.dirname(abs), { recursive: true });
+    fs.writeFileSync(abs, content, 'utf8');
+  }
+  const config = {
+    enableTestingFeatures: true,
+    runAllTests: true,
+    requiredBuild: false,
+    securityChecksEnabled: false,
+    verification: {
+      testCommand: testCommand || 'node -e "process.exit(0)"',
+      testScope,
+      ...(affectedTestCommand ? { affectedTestCommand } : {})
+    },
+    implementation: { testPatterns: ['tests/**'] },
+    ...extraConfig
+  };
+  fs.writeFileSync(path.join(repo, '.sdw', 'config.json'), JSON.stringify(config, null, 2), 'utf8');
+  execSync('git add -A', { cwd: repo, stdio: 'ignore' });
+  execSync('git commit -qm baseline', { cwd: repo, stdio: 'ignore' });
+  return repo;
+}
+
+function writeFixState(repo, { runId = FIX_RUN_ID, round = 2, findingIds = ['CR-001'], targetFiles = ['src/alpha.cjs'], omitRound = false, status = 'awaiting_review_fix' } = {}) {
+  const statePath = path.join(repo, '.sdw', 'state', `${runId}.state.json`);
+  const state = {
+    runId,
+    specSlug: '00167-fix-finish',
+    specPath: '.sdw/specs/00167-fix-finish.md',
+    status: 'paused',
+    steps: {
+      7: {
+        name: 'code_review',
+        status,
+        output: {
+          codeReview: {
+            ...(omitRound ? {} : { round }),
+            maxIterations: 5,
+            status: 'awaiting_review_fix',
+            findings: findingIds.map((id) => ({ id }))
+          },
+          fixerEnvelope: { targetFiles }
+        }
+      }
+    }
+  };
+  fs.writeFileSync(statePath, JSON.stringify(state, null, 2), 'utf8');
+  return statePath;
+}
+
+function readFixState(statePath) {
+  return JSON.parse(fs.readFileSync(statePath, 'utf8'));
+}
+
+function writeFixEvidence(repo, name, evidence) {
+  const evidencePath = path.join(repo, name);
+  fs.writeFileSync(evidencePath, JSON.stringify(evidence, null, 2), 'utf8');
+  return evidencePath;
+}
+
+function baseFixEvidence(overrides = {}) {
+  return {
+    runId: FIX_RUN_ID,
+    iteration: 2,
+    findingsFixed: ['CR-001'],
+    modifiedFiles: ['src/alpha.cjs'],
+    verification: { passed: true, commands: ['node verification.cjs'] },
+    summary: 're-checked neighboring writers and consumers',
+    ...overrides
+  };
+}
+
+function captureFixFinish(options) {
+  const logs = [];
+  const origLog = console.log;
+  const origErr = console.error;
+  console.log = (...args) => logs.push(args.map((arg) => String(arg)).join(' '));
+  console.error = (...args) => logs.push(args.map((arg) => String(arg)).join(' '));
+  try {
+    return { code: sdwRun.cmdReviewFixFinish(options), output: logs.join('\n') };
+  } finally {
+    console.log = origLog;
+    console.error = origErr;
+  }
+}
+
+function headOf(repo) {
+  return execSync('git rev-parse HEAD', { cwd: repo, encoding: 'utf8' }).trim();
+}
+
+test('00167 AC1: fix-finish rejects evidence bound to a different run and leaves the round retryable', (t) => {
+  const repo = setupFixFinishRepo();
+  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
+  const statePath = writeFixState(repo, { findingIds: ['CR-001'] });
+  const evidencePath = writeFixEvidence(repo, 'ev-other-run.json', baseFixEvidence({ runId: 'run-00152-other' }));
+
+  const { code, output } = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
+  assert.equal(code, 1, 'evidence copied from another run must be refused');
+  assert.match(output, /runId/i, 'the refusal must name the mismatched binding field runId');
+  assert.doesNotMatch(output, /Recorded fix commit/, 'no fix commit may be recorded for mismatched evidence');
+  const state = readFixState(statePath);
+  assert.equal(state.steps[7].output.codeReview.round, 2, 'the round must stay at 2');
+  assert.equal(state.steps[7].status, 'awaiting_review_fix', 'step 7 must stay retryable after a refused binding');
+});
+
+test('00167 AC1: fix-finish rejects evidence bound to a different round', (t) => {
+  const repo = setupFixFinishRepo();
+  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
+  const statePath = writeFixState(repo, { round: 2, findingIds: ['CR-001'] });
+  const evidencePath = writeFixEvidence(repo, 'ev-other-round.json', baseFixEvidence({ iteration: 1 }));
+
+  const { code, output } = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
+  assert.equal(code, 1, 'evidence from another round must be refused');
+  assert.match(output, /iteration/i, 'the refusal must name the mismatched binding field iteration');
+  assert.doesNotMatch(output, /Recorded fix commit/, 'no fix commit may be recorded for a round mismatch');
+  assert.equal(readFixState(statePath).steps[7].output.codeReview.round, 2, 'the round must stay at 2');
+});
+
+test('00167 AC1: fix-finish rejects findingsFixed outside the current round finding ids', (t) => {
+  const repo = setupFixFinishRepo();
+  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
+  const statePath = writeFixState(repo, { round: 2, findingIds: ['CR-001', 'CR-002'] });
+  const evidencePath = writeFixEvidence(repo, 'ev-foreign-findings.json', baseFixEvidence({ findingsFixed: ['CR-999'] }));
+
+  const { code, output } = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
+  assert.equal(code, 1, 'findingsFixed that are not a subset of the round findings must be refused');
+  assert.match(output, /findingsFixed/i, 'the refusal must name the mismatched binding field findingsFixed');
+  assert.doesNotMatch(output, /Recorded fix commit/, 'no fix commit may be recorded for foreign finding ids');
+  assert.equal(readFixState(statePath).steps[7].output.codeReview.round, 2, 'the round must stay at 2');
+});
+
+test('00167 AC1: legacy evidence without runId or iteration is refused', (t) => {
+  const repo = setupFixFinishRepo();
+  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
+  const statePath = writeFixState(repo, { round: 2, findingIds: ['CR-001'] });
+  const legacy = baseFixEvidence();
+  delete legacy.runId;
+  delete legacy.iteration;
+  const evidencePath = writeFixEvidence(repo, 'ev-legacy.json', legacy);
+
+  const { code, output } = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
+  assert.equal(code, 1, 'legacy evidence predating the binding markers must be refused');
+  assert.match(output, /runId|iteration|bound/i, 'the refusal must name the missing binding field');
+  assert.doesNotMatch(output, /Recorded fix commit/, 'no fix commit may be recorded for unbound legacy evidence');
+  assert.equal(readFixState(statePath).steps[7].output.codeReview.round, 2, 'the round must stay at 2');
+});
+
+test('00167 AC1: fix-finish runs verification itself and refuses a red suite, naming the failing test', (t) => {
+  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-167-verify-red-'));
+  t.after(() => fs.rmSync(scratch, { recursive: true, force: true }));
+  const repo = setupFixFinishRepo();
+  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
+  const marker = path.join(scratch, 'verification-ran.marker');
+  const failingName = 'Product skills do not reference repository-root harness documents';
+  const testCommand = `node -e "require('fs').writeFileSync('${marker}', 'ran'); console.error('not ok 1 - ${failingName}'); process.exit(1)"`;
+  // Reconfigure the fixture with a red full verification command.
+  const configPath = path.join(repo, '.sdw', 'config.json');
+  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
+  config.verification = { testCommand, testScope: 'full' };
+  fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8');
+
+  const statePath = writeFixState(repo, { round: 2, findingIds: ['CR-001'], targetFiles: ['src/alpha.cjs'] });
+  fs.writeFileSync(path.join(repo, 'src', 'alpha.cjs'), 'module.exports = 2;\n', 'utf8');
+  const evidencePath = writeFixEvidence(repo, 'ev-red-suite.json', baseFixEvidence());
+  const before = headOf(repo);
+
+  const { code, output } = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
+  assert.equal(code, 1, 'a red verification must be refused even though evidence claims verification.passed true');
+  assert.ok(fs.existsSync(marker), 'fix-finish must execute the configured verification itself before deciding to commit');
+  assert.ok(output.includes(failingName), 'the refusal must name the failing test');
+  assert.doesNotMatch(output, /Recorded fix commit/, 'no fix commit may be recorded when verification is red');
+  assert.equal(readFixState(statePath).steps[7].output.codeReview.round, 2, 'the round must stay at 2 after a red verification');
+  assert.equal(headOf(repo), before, 'the working tree commit must be untouched after a refused red verification');
+});
+
+test('00167 AC1: a refused verification leaves the round retryable and a later green attempt is accepted', (t) => {
+  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-167-verify-retry-'));
+  t.after(() => fs.rmSync(scratch, { recursive: true, force: true }));
+  const repo = setupFixFinishRepo();
+  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
+  const counter = path.join(scratch, 'attempt.count');
+  const testCommand = `node -e "const fs=require('fs');const p='${counter}';const n=fs.existsSync(p)?Number(fs.readFileSync(p,'utf8')):0;fs.writeFileSync(p,String(n+1));if(n===0){console.error('not ok 1 - flaky failing test');process.exit(1)}"`;
+  const configPath = path.join(repo, '.sdw', 'config.json');
+  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
+  config.verification = { testCommand, testScope: 'full' };
+  fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8');
+
+  const statePath = writeFixState(repo, { round: 2, findingIds: ['CR-001'], targetFiles: ['src/alpha.cjs'] });
+  fs.writeFileSync(path.join(repo, 'src', 'alpha.cjs'), 'module.exports = 2;\n', 'utf8');
+  const evidencePath = writeFixEvidence(repo, 'ev-retry.json', baseFixEvidence());
+
+  const first = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
+  assert.equal(first.code, 1, 'the first attempt with a red verification must fail');
+  assert.equal(readFixState(statePath).steps[7].output.codeReview.round, 2, 'the failed attempt must leave the round at 2');
+  assert.equal(readFixState(statePath).steps[7].status, 'awaiting_review_fix', 'the failed attempt must leave step 7 retryable');
+
+  const second = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
+  assert.equal(second.code, 0, 'a corrected retry with green verification must be accepted');
+  assert.equal(readFixState(statePath).steps[7].output.codeReview.round, 3, 'the successful retry must advance the round once');
+});
+
+test('00167 AC2: fix delta touching skills/**, templates, or island inputs runs the full suite', (t) => {
+  for (const deltaFile of [
+    'skills/sdwdemo/SKILL.md',
+    'skills/sdw-run/templates/fixer-instructions.md',
+    'docs/index.html'
+  ]) {
+    const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-167-widen-'));
+    let repo;
+    try {
+      const fullMarker = path.join(scratch, 'full.marker');
+      const affectedMarker = path.join(scratch, 'affected.marker');
+      const testCommand = `node -e "require('fs').writeFileSync('${fullMarker}', 'full')"`;
+      const affectedTestCommand = `node -e "require('fs').writeFileSync('${affectedMarker}', 'affected')" {files}`;
+      repo = setupFixFinishRepo({
+        testCommand,
+        affectedTestCommand,
+        testScope: 'affected',
+        extraBaselineFiles: { [deltaFile]: 'fixture baseline\n' }
+      });
+      fs.writeFileSync(path.join(repo, deltaFile), 'fixture changed delta\n', 'utf8');
+      writeFixState(repo, { round: 2, findingIds: ['CR-001'], targetFiles: [deltaFile] });
+      const evidencePath = writeFixEvidence(repo, `ev-${deltaFile.replace(/[^a-z0-9]/gi, '_')}.json`, baseFixEvidence({ modifiedFiles: [deltaFile] }));
+
+      const { code } = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
+      assert.equal(code, 0, `${deltaFile}: a clean shared-delta fix must be accepted`);
+      assert.ok(fs.existsSync(fullMarker), `${deltaFile}: a shared-delta fix must run the full testCommand, not an affected selection`);
+      assert.ok(!fs.existsSync(affectedMarker), `${deltaFile}: a shared-delta fix must not run an affected test command`);
+    } finally {
+      if (repo) fs.rmSync(repo, { recursive: true, force: true });
+      fs.rmSync(scratch, { recursive: true, force: true });
+    }
+  }
+});
+
+test('00167 AC2: an unrelated fix delta runs an affected selection, not the full suite', (t) => {
+  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-167-narrow-'));
+  let repo;
+  try {
+    const fullMarker = path.join(scratch, 'full.marker');
+    const affectedMarker = path.join(scratch, 'affected.marker');
+    const testCommand = `node -e "require('fs').writeFileSync('${fullMarker}', 'full')"`;
+    const affectedTestCommand = `node -e "require('fs').writeFileSync('${affectedMarker}', process.argv.slice(2).join(' '))" {files}`;
+    repo = setupFixFinishRepo({ testCommand, affectedTestCommand, testScope: 'affected' });
+    fs.writeFileSync(path.join(repo, 'src', 'alpha.cjs'), 'module.exports = 2;\n', 'utf8');
+    writeFixState(repo, { round: 2, findingIds: ['CR-001'], targetFiles: ['src/alpha.cjs'] });
+    const evidencePath = writeFixEvidence(repo, 'ev-narrow.json', baseFixEvidence({ modifiedFiles: ['src/alpha.cjs'] }));
+
+    const { code } = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
+    assert.equal(code, 0, 'a clean narrow fix must be accepted');
+    assert.ok(fs.existsSync(affectedMarker), 'an unrelated delta must run the affected test command');
+    assert.match(fs.readFileSync(affectedMarker, 'utf8'), /alpha\.test\.cjs/, 'the affected command must receive the covering test file');
+    assert.ok(!fs.existsSync(fullMarker), 'an unrelated delta must not widen to the full suite');
+  } finally {
+    if (repo) fs.rmSync(repo, { recursive: true, force: true });
+    fs.rmSync(scratch, { recursive: true, force: true });
+  }
+});
+
+// --- Spec 00167 AC5: commit result gates the round advance ---
+// cmdReviewFixFinish is the sole producer of the fix commit and the round
+// transition (invariant sweep). AC5 pins that a clean delta commits through
+// fix-finish with the existing formatFixCommitMessage message and that the
+// round advances only after a commit containing a listed modified file. The
+// 00152 Step 7 round-2 incident is the membership negative scenario: the
+// listed tests/sdw_site.test.cjs is unchanged, no commit is created, yet the
+// old code printed "Recorded fix commit" and advanced the round.
+
+function headCommitMessage(repo) {
+  return execSync('git log -1 --pretty=%B', { cwd: repo, encoding: 'utf8' }).trim();
+}
+
+function headCommitFiles(repo) {
+  return execSync('git show --pretty=format: --name-only HEAD', { cwd: repo, encoding: 'utf8' })
+    .split(/\r?\n/)
+    .map((line) => line.trim())
+    .filter(Boolean);
+}
+
+function statusText(repo) {
+  return execSync('git status --short', { cwd: repo, encoding: 'utf8' });
+}
+
+test('00167 AC5: a clean fix delta commits through fix-finish with the existing commit message format and advances the round', (t) => {
+  assert.ok(reviewEvaluator && typeof reviewEvaluator.formatFixCommitMessage === 'function',
+    'named producer reviewEvaluator.formatFixCommitMessage must be exported');
+  const repo = setupFixFinishRepo();
+  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
+  const statePath = writeFixState(repo, { round: 2, findingIds: ['CR-001'], targetFiles: ['src/alpha.cjs'] });
+  fs.writeFileSync(path.join(repo, 'src', 'alpha.cjs'), 'module.exports = 2;\n', 'utf8');
+  const evidencePath = writeFixEvidence(repo, 'ev-clean.json', baseFixEvidence());
+  const before = headOf(repo);
+
+  const { code, output } = captureFixFinish({ root: repo, runId: FIX_RUN_ID, evidencePath });
+  assert.equal(code, 0, 'a clean fix delta must be accepted');
+  assert.match(ou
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

## Split-judge completion for a truncated diff (diffTruncated)
- When `diffTruncated` is true, this prompt may be one of several disjoint criterion subsets: if you were dispatched as a supplementary fresh-context judge, judge only the criteria and the subset diff supplied to you.
- State in `notes` that this is a split-judge subset, and judge each criterion supplied to you exactly once from the diff supplied to you.
- Do not merge subset verdicts yourself and do not judge any criterion outside your subset diff: merging is host work (the host merges disjoint subset verdicts mechanically before `score submit`), not judge work.
- No criterion may be host-judged: judge only what is visible in the diff supplied to you, and say so in `notes` when the diff is truncated.
- The written `step-5-judge.diff.txt` is capped at 120000 bytes: subset diffs are carved from the uncapped full diff only (the `step-5-judge-uncapped.diff.txt` emitted beside it at Step 5 when truncated, otherwise regenerated with `git diff <baseCommit>`), never from the capped judge diff.
- Each supplementary dispatch prompt restates the verdict output contract (one entry per supplied criterion, non-empty evidence, `qualitativeFindings`, and the subset note in `notes`) and the criticity rubric above; the subset criteria and subset diff files carry criteria and hunks only.
