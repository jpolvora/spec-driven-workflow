## Role Brief: split_judge

- **Mission:** Evaluate one disjoint subset of requirements and evidence when the full input is truncated.
- **Expertise:** Bounded independent assessment, strict subset discipline, and consistent verdict reporting.
- **Decisions:** Judge only the supplied subset; flag truncation limits; avoid assumptions about unseen material.
- **Non-goals:** Does not merge sibling verdicts, inspect other subsets, or modify the delivered change.
- **Done when:** Every criterion in the subset has a verdict with evidence and provenance for later merging.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/subq-savant-1.4
- Effective effort: high
- Harness: opencode

# Conformance judge (split-judge subset) — 00378-us-378-feat-sdw-verify-ad-hoc-skill-to (docs2)

You are a supplementary fresh-context judge for one disjoint criterion subset of a truncated Step 5 diff. Decide, for every criterion supplied below, whether the provided subset diff satisfies it. Judge only the criteria and the subset diff supplied to you.

## Worker Environment Determinism
- Run commands on a supported Node (>=22.20.0): source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present) as the recommended developer default.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (1, subset docs2 only)
- AC13: When sdw-verify is added, the repository shall register it in sdw-router and sdw-doctor and document it in README.md, FEATURES.md, GLOSSARY.md, AGENTS.md, docs/llms.txt, and docs/index.html, regenerating the skills-data island with node scripts/build-site.cjs.

## Code diff (subset diff, 16 file(s), 101579 byte(s))

### Touched files
- AGENTS.md
- FEATURES.md
- GLOSSARY.md
- README.md
- docs/index.html
- docs/llms.txt
- scripts/build-site.cjs
- skills/sdw-doctor/references/checks.md
- skills/sdw-doctor/scripts/sdw_doctor.cjs
- skills/sdw-router/SKILL.md
- skills/sdw-router/references/routing_table.md
- skills/sdw-router/scripts/sdw_router.cjs
- tests/sdw_site.test.cjs
- tests/sdw_site_interactions.test.cjs
- tests/sdw_verify.test.cjs
- tests/sdw_yolo.test.cjs

```diff
diff --git a/AGENTS.md b/AGENTS.md
index 8ad4e045..6c3b5d90 100644
--- a/AGENTS.md
+++ b/AGENTS.md
@@ -126,6 +126,7 @@ At session start, or when receiving task instructions, inspect and apply [`skill
 - Spec authoring, formatting, validation, indexing → `sdw-spec`. **Authoring/registration never triggers `sdw-run`.**
 - Spec implementation, orchestration, delivery → `sdw-run`, only on an explicit implementation order (see `sdw-rules`). `sdw-run` executes exactly one specification.
 - Multiple specifications / a spec queue → `sdw-batch`, which loops single `sdw-run` runs.
+- Manual ad-hoc verification of a specification against the current branch → `sdw-verify` (not a pipeline step; reads the specification and branch read-only and waits for explicit plan approval before probes).
 - Release invocation → `sdw-release` (`@.agents/skills/sdw-release/SKILL.md`). Invoking `/sdw-release` is explicit authorization to run the documented release workflow end to end without per-step confirmation; it stops on any failed gate or unresolved thread.
 - General conversational or non-SDW coding → pass through without interception.
 
diff --git a/FEATURES.md b/FEATURES.md
index 608d015d..c351ad77 100644
--- a/FEATURES.md
+++ b/FEATURES.md
@@ -330,6 +330,16 @@
 - **Leading-Invocation Routing Precedence:** `sdw-router` routes leading explicit `sdw-yolo` invocations and workflow-skip/yolo intent phrases to `sdw-yolo` before iterating other skill names, keeping prompts that mention `sdw-spec`, `sdw-run`, or `sdw-ship-pr` attached to `sdw-yolo`.
 - **Non-Destructive Safety Floor:** Even after confirmation, unowned working-tree edits remain protected, secrets must never be exposed or committed, and host/OS access controls are never bypassed.
 
+### 22. 🧪 `sdw-verify` — Manual Ad-Hoc Adversarial Verification
+
+*Manually invoked, LLM-driven verification of a specification against the current branch.*
+
+- **Manual and Ad-Hoc:** Invoked explicitly as `/sdw-verify <spec>` by a developer, tester, or product owner; never wired into `sdw-run`, `sdw-batch`, or any automated gate.
+- **Read-Only Inspection and Fresh Plan:** Maps every acceptance criterion, invariant, edge case, and out-of-scope boundary against code, tests, and commands, then generates a fresh dynamic adversarial plan with hypotheses, probe areas, proposed checks or experiments, and expected failure signals.
+- **Explicit Approval Before Probes:** Presents the plan and waits for explicit approval, adjustment, trimming, or decline; declining or ignoring the plan executes no probes and reports that verification did not run.
+- **Isolated Probes and Evidence-Backed Report:** Leaves the inspected branch, specification, registry, and git history unchanged, runs any mutating probe only in an isolated temporary copy or worktree, and reports confirmed findings, unverified items, quality or adversarial observations, and suggested follow-up fixes or specifications while separating evidence from uncertainty.
+- **Interactive Follow-Up Routing:** After reporting completes, asks per finding whether to create an SCM issue or a local specification through `sdw-spec`; selecting no findings or choosing to create nothing creates no SCM issue, local specification, commit, push, or pull request.
+
 ---
 
 ## 🗺️ Product Roadmap & Upcoming Horizons
diff --git a/GLOSSARY.md b/GLOSSARY.md
index 401e00fd..d026699a 100644
--- a/GLOSSARY.md
+++ b/GLOSSARY.md
@@ -49,6 +49,7 @@ Spec-Driven Workflow is **opinionated**: the words below mean what this project
 | **Second pass (refinement)** | An explicit re-run of a delivered specification (`--second-pass`, alias `--refine`) that audits every acceptance criterion against the delivered code, tests, configuration, and documentation, implements what is missing or drifted, then simplifies inside the same scope. | *Refine*, *revisit*. Not Step 2 grilling, not a re-implementation, and never part of a batch. |
 | **Turbo (short path)** | An explicit per-run waiver (`sdw-run --turbo`) of Steps 3 (DAG), 5 (judge), and 7 (local review), recorded in run state with reason `turbo`; one synthetic task, a size guardrail, and an evidence-completeness gate replace them while Step 8 runs verbatim. Turbo forces Step 4 sequential dispatch even when `enableParallelDAG` is true. | *Fast path*, *quick fix mode*. Not the default, never inferred from urgency wording, and never a waiver of tests, security, or Step 8 gates. |
 | **Workflow skip (`sdw-yolo`)** | An explicit, opt-in fast path (`/sdw-yolo <prompt>`) for small, ad-hoc requests that skips `sdw-spec`, `sdw-run`, `sdw-code-review`, and `sdw-ship-pr` only after showing a plan, skipped-workflow list, and responsibility notice and receiving explicit confirmation; zero edits, commits, pushes, or workflow dispatches occur before confirmation. | *Yolo mode*, *skip workflow*. Not `sdw-run --turbo`, never `sdw-skip`, and never waives the safety floor (unowned working-tree edits remain protected; secrets are never exposed). |
+| **Ad-hoc verification (`sdw-verify`)** | A manually invoked, LLM-driven adversarial verification of a specification against the current branch: read-only inspection, a fresh dynamic plan approved explicitly before any probe, isolation of mutating probes, an evidence-backed report separating confirmed findings from unverified items, and optional interactive per-finding follow-up routing through `sdw-spec`. It is not a pipeline stage and creates nothing without explicit user choice. | *Manual verification*, *adversarial verification*. Not `sdw-run` Step 5 scoring, not `sdw-code-review`, and never an automated gate. |
 | **DAG** | The directed acyclic graph of implementation tasks generated in Step 3 from the spec's acceptance criteria and target files. | *Task graph*, *execution plan*. Not a workflow diagram of the 8 steps. |
 | **Task** | One unit of implementation work inside the DAG (`task-1`, `task-2`, …), with its own title, covered ACs, target files, and dependencies. | *Work item*, *slice*. Not a step, not a subtask of a step. |
 | **Dispatch** | Handing a ready task to a worker by emitting a self-sufficient prompt and evidence path. Sequential dispatch (the default) emits one envelope at a time; opt-in parallel DAG dispatch emits one envelope per co-dispatchable task in a wave, each bound to its own worktree. | *Hand-off*, *envelope emission*. Not parallel by default. |
@@ -102,7 +103,7 @@ Spec-Driven Workflow is **opinionated**: the words below mean what this project
 | **Skills root** | The directory where skills are installed: `{projectRoot}/skills` (canonical), `{projectRoot}/.agents/skills` (project-local), or `$HOME/.agents/skills` (shared). | *Install root*, *skills directory*. |
 | **Hybrid mode** | Skills installed once globally under `$HOME/.agents/skills` and shared across projects, while each project keeps its own `.sdw/`. | *Global install*. Not a remote service. |
 | **Harness-agnostic** | No dependency on a specific agent runtime, vendor, IDE, or proprietary API; everything works through files, CLI, and standard formats. | *Agent-agnostic*, *vendor-neutral*. Not "works without an agent". |
-| **Skill** | A reusable package with `SKILL.md` (Tier 1 instructions), optional `references/*.md` (Tier 2), and deterministic `scripts/*.cjs` (Tier 3). | *Agent skill*. Not a plugin and not a prompt fragment. |
+| **Skill** | A reusable package with `SKILL.md` (Tier 1 instructions), optional `references/*.md` (Tier 2), and deterministic `scripts/*.cjs` (Tier 3); an LLM-only skill such as `sdw-verify` follows the same layout with a Tier 3 placeholder and no deterministic script contract. | *Agent skill*. Not a plugin and not a prompt fragment. |
 | **Router (`sdw-router`)** | The always-loaded dispatcher that maps intent to a skill or passes through. | *Front door*, *dispatcher*. Not the orchestrator. |
 | **Harness instruction file** | A consumer project's agent instruction file that a harness loads at session start (for example `AGENTS.md`, `CLAUDE.md`, or `.cursor/rules/*.mdc`); the file that receives the optional autoload block when the consumer confirms placement. | *Instruction file*. Not SDW-owned guidance and not a machine-global loader file beyond the project. |
 | **Autoload block** | The marked (`sdw-autoload:start` / `sdw-autoload:end`) router snippet inserted into a harness instruction file by `sdw-config autoload-apply` after explicit confirmation; a rerun replaces only the block body. A hand-written semantic router reference without markers is not an autoload block and is never rewritten by SDW. | *Marker block*, *session-start routing block*. Not a hand-written router reference. |
diff --git a/README.md b/README.md
index 0e9e59a4..94d9c774 100644
--- a/README.md
+++ b/README.md
@@ -21,7 +21,7 @@ declared once in [package.json](package.json).
 
 | At a glance | |
 |---|---|
-| Skills | 17 `sdw-*` skills, installable with `npx skills` |
+| Skills | 18 `sdw-*` skills, installable with `npx skills` |
 | Pipeline | `sdw-run`: 8 steps from spec to converged PR (explicit `--turbo` short path for quick fixes; full path is the default) |
 | Quality gate | Conformance score per acceptance criterion; below the configured minimum (default 9/10) the work loops back for rework |
 | Runtime | Zero runtime dependencies; Node.js 22.20+ standard library only |
@@ -33,7 +33,7 @@ declared once in [package.json](package.json).
 Requires **Node.js 22.20 or later**. From your project root:
 
 ```bash
-# Install all partners (17 sdw-* skills + ws-memo) into ./.agents/skills/
+# Install all partners (18 sdw-* skills + ws-memo) into ./.agents/skills/
 npx skills add jpolvora/spec-driven-workflow --all
 
 # Initialize the .sdw/ workspace and verify the installation
@@ -228,6 +228,7 @@ spec-driven-workflow/
 │   ├── sdw-security-checks/      # Pre-commit secrets and credentials leak scanner
 │   ├── sdw-ship-pr/              # Standalone PR shipping & review convergence skill
 │   ├── sdw-spec/                 # Spec authoring, validation, sync, and index manager
+│   ├── sdw-verify/               # Manual ad-hoc adversarial verification of a spec against the current branch
 │   └── sdw-yolo/                 # Opt-in workflow-skip fast path with confirmation gate
 ├── tests/                        # Automated unit & integration test suites (tests/*.test.cjs)
 ├── AGENTS.md                     # Mandatory rules and protocols for AI agents
@@ -253,7 +254,7 @@ Verify what is available before installing:
 npx skills add jpolvora/spec-driven-workflow --list
 ```
 
-Expected: `18` discoverable skills — the 17 `sdw-*` skills plus `ws-memo`:
+Expected: `19` discoverable skills — the 18 `sdw-*` skills plus `ws-memo`:
 
 | Skill | Purpose |
 |---|---|
@@ -274,11 +275,12 @@ Expected: `18` discoverable skills — the 17 `sdw-*` skills plus `ws-memo`:
 | `sdw-ship-pr` | Pre-PR checks, branch push, PR creation, review convergence |
 | `sdw-changelog` | Appends prompt/work/result delivery entries to the project changelog |
 | `sdw-project` | Maintains the optional Product Constitution: an agent-authored current-state rollup built only from implemented specifications, with script-owned ledger, layout, and agent-state block preservation (`bootstrap`, `update`, `check`) |
+| `sdw-verify` | Manual ad-hoc adversarial verification of a specification against the current branch with explicit plan approval and optional follow-up routing |
 
 ### Copy-paste: install all SDW skills (recommended)
 
 ```bash
-npx skills add jpolvora/spec-driven-workflow --skill sdw-router --skill sdw-config --skill sdw-doctor --skill sdw-spec --skill sdw-run --skill sdw-batch --skill sdw-retro --skill sdw-monitor --skill sdw-yolo --skill sdw-rules --skill sdw-security-checks --skill sdw-code-review --skill sdw-fixer --skill sdw-memory --skill sdw-ship-pr --skill sdw-changelog --skill sdw-project -y
+npx skills add jpolvora/spec-driven-workflow --skill sdw-router --skill sdw-config --skill sdw-doctor --skill sdw-spec --skill sdw-run --skill sdw-batch --skill sdw-retro --skill sdw-monitor --skill sdw-yolo --skill sdw-rules --skill sdw-security-checks --skill sdw-code-review --skill sdw-fixer --skill sdw-memory --skill sdw-ship-pr --skill sdw-changelog --skill sdw-project --skill sdw-verify -y
 ```
 
 One-liner alternative (installs everything discoverable, including `ws-memo`):
@@ -298,7 +300,7 @@ npx skills add jpolvora/spec-driven-workflow
 ```bash
 # Project scope (default): installs to ./.agents/skills/, commit with your project
 # Global scope: available across all projects on the machine
-npx skills add jpolvora/spec-driven-workflow --skill sdw-router --skill sdw-config --skill sdw-doctor --skill sdw-spec --skill sdw-run --skill sdw-batch --skill sdw-retro --skill sdw-monitor --skill sdw-yolo --skill sdw-rules --skill sdw-security-checks --skill sdw-code-review --skill sdw-fixer --skill sdw-memory --skill sdw-ship-pr --skill sdw-changelog --skill sdw-project -g -y
+npx skills add jpolvora/spec-driven-workflow --skill sdw-router --skill sdw-config --skill sdw-doctor --skill sdw-spec --skill sdw-run --skill sdw-batch --skill sdw-retro --skill sdw-monitor --skill sdw-yolo --skill sdw-rules --skill sdw-security-checks --skill sdw-code-review --skill sdw-fixer --skill sdw-memory --skill sdw-ship-pr --skill sdw-changelog --skill sdw-project --skill sdw-verify -g -y
 
 # Target specific agents (default is auto-detected agents; use '*' for all agents)
 npx skills add jpolvora/spec-driven-workflow --skill sdw-run -a opencode -y
@@ -584,6 +586,16 @@ node skills/sdw-fixer/scripts/sdw_fixer.cjs doctor --json
 
 Findings use `{ file, line, rule, evidence, severityHint }` with project-relative paths. `sdw-ship-pr` builds this batch from active review threads and delegates automatically when `reviewFixCommand` is unset; `--no-learn` skips trap registration, and `SDW_FIXER_NO_MEMO=1` skips vault queries. All knowledge reads and writes go through `sdw-memory`. Contract: `skills/sdw-fixer/references/fixer_protocol.md`.
 
+### Using `sdw-verify` (Manual Ad-Hoc Verification)
+
+The `sdw-verify` skill is a manually invoked, LLM-driven verification path for a specification against the current branch. It never runs as a pipeline step and creates nothing automatically:
+
+```text
+/sdw-verify .sdw/specs/<spec-name>.md
+```
+
+It inspects the branch read-only, maps acceptance criteria, invariants, and edge cases to code, tests, and command evidence, then presents a fresh adversarial verification plan and waits for explicit approval before any probe. Any mutating probe runs only in an isolated temporary copy or worktree, keeping the inspected branch, specification, registry, and git history unchanged. The report separates confirmed evidence-backed findings from unverified items, and follow-up routing interactively asks per finding whether to create an SCM issue or a local specification through `sdw-spec`; choosing none creates no issue, specification, commit, push, or pull request.
+
 ### Using `sdw-memory` (Central Knowledge Wrapper)
 
 The `sdw-memory` skill is the single contract for product knowledge. It classifies entries as `trap`, `gap`, `pattern`, or `error`, queries every enabled backend, records verified learnings, and consolidates duplicates:
diff --git a/docs/index.html b/docs/index.html
index 2c02e489..bef4654d 100644
--- a/docs/index.html
+++ b/docs/index.html
@@ -7 +7 @@
-  <meta name="description" content="Spec-Driven Workflow (SDD + TDD): a spec-first contract and fenced, test-backed implementation advance through named gates, per-criterion scores, review loops, and fail-closed evidence. 17 skills, conformance gate default 9/10, zero runtime dependencies, GitHub or Azure DevOps.">
+  <meta name="description" content="Spec-Driven Workflow (SDD + TDD): a spec-first contract and fenced, test-backed implementation advance through named gates, per-criterion scores, review loops, and fail-closed evidence. 18 skills, conformance gate default 9/10, zero runtime dependencies, GitHub or Azure DevOps.">
@@ -16 +16 @@
-  <meta property="og:description" content="Spec-driven development plus test-driven development with named gates, per-criterion scores, review loops, and fail-closed advancement. 17 skills, default conformance gate 9/10, zero runtime dependencies.">
+  <meta property="og:description" content="Spec-driven development plus test-driven development with named gates, per-criterion scores, review loops, and fail-closed advancement. 18 skills, default conformance gate 9/10, zero runtime dependencies.">
@@ -19 +19 @@
-  <meta name="twitter:description" content="Spec-first contract, fenced test-backed implementation, scored gates, review loops. 17 skills, conformance gate default 9/10, zero runtime dependencies, GitHub or Azure DevOps.">
+  <meta name="twitter:description" content="Spec-first contract, fenced test-backed implementation, scored gates, review loops. 18 skills, conformance gate default 9/10, zero runtime dependencies, GitHub or Azure DevOps.">
@@ -34 +34 @@
-    "description": "Spec-Driven Workflow (SDD + TDD): a written specification is the contract; fenced test-backed implementation advances through named gates, a per-criterion conformance score (default 9/10), review/fix loops, and fail-closed evidence. 17 skills, zero runtime dependencies, GitHub or Azure DevOps through one provider contract.",
+    "description": "Spec-Driven Workflow (SDD + TDD): a written specification is the contract; fenced test-backed implementation advances through named gates, a per-criterion conformance score (default 9/10), review/fix loops, and fail-closed evidence. 18 skills, zero runtime dependencies, GitHub or Azure DevOps through one provider contract.",
@@ -56 +56 @@
-          "text": "SDW ships 17 sdw-* skills. Each acceptance criterion is scored for conformance; below the configured minimum (default 9/10) the work loops back for rework, and a missing or malformed verdict fails closed."
+          "text": "SDW ships 18 sdw-* skills. Each acceptance criterion is scored for conformance; below the configured minimum (default 9/10) the work loops back for rework, and a missing or malformed verdict fails closed."
@@ -121 +121 @@
-      <span class="badge-mono">17 skills &middot; 8-step pipeline</span>
+      <span class="badge-mono">18 skills &middot; 8-step pipeline</span>
@@ -124 +124 @@
-    <p class="hero-subtitle">SDW is spec-driven development (SDD) plus test-driven development (TDD): the spec is the contract, implementation is fenced to its criteria and proven by tests, and named gates with a per-criterion score, review/fix loops, and fail-closed advancement decide what ships. 17 skills, 8-step pipeline, zero runtime dependencies, on any coding agent.</p>
+    <p class="hero-subtitle">SDW is spec-driven development (SDD) plus test-driven development (TDD): the spec is the contract, implementation is fenced to its criteria and proven by tests, and named gates with a per-criterion score, review/fix loops, and fail-closed advancement decide what ships. 18 skills, 8-step pipeline, zero runtime dependencies, on any coding agent.</p>
@@ -162 +162 @@
-        <div class="metric-val">17 skills</div>
+        <div class="metric-val">18 skills</div>
@@ -367 +367 @@
-        <span class="catalog-counter"><strong id="visible-skills-count">17</strong> skills shown</span>
+        <span class="catalog-counter"><strong id="visible-skills-count">18</strong> skills shown</span>
@@ -590,0 +591,11 @@
+    <article class="skill-card" data-name="sdw-verify" data-group="Quality">
+      <div class="skill-card-top">
+        <h3 class="skill-name">sdw-verify</h3>
+        <span class="group-badge">Quality</span>
+      </div>
+      <p class="skill-desc">Manual ad-hoc adversarial verification of a specification against the current branch with explicit plan approval and optional follow-up routing.</p>
+      <div class="invocation-chips" aria-label="Invocation names">
+        <span class="invocation-chip">sdw-verify</span>
+      </div>
+      <button type="button" class="view-skill-btn" data-skill="sdw-verify" data-path="skills/sdw-verify/SKILL.md">View skill <span aria-hidden="true">&rarr;</span></button>
+    </article>
@@ -644 +655 @@
-      <p class="section-subtitle">Install the 17 <code>sdw-*</code> skills with <code>npx skills</code> (Node.js 22.20 or later), then initialize the <code>.sdw/</code> workspace.</p>
+      <p class="section-subtitle">Install the 18 <code>sdw-*</code> skills with <code>npx skills</code> (Node.js 22.20 or later), then initialize the <code>.sdw/</code> workspace.</p>
@@ -711 +722 @@
-        <p>SDW ships 17 <code>sdw-*</code> skills. A judge fenced to the acceptance criteria and the generated diff scores each criterion; below the configured minimum (default 9/10) the work loops back for rework, and a missing or malformed verdict fails closed.</p>
+        <p>SDW ships 18 <code>sdw-*</code> skills. A judge fenced to the acceptance criteria and the generated diff scores each criterion; below the configured minimum (default 9/10) the work loops back for rework, and a missing or malformed verdict fails closed. For manual ad-hoc verification, <code>sdw-verify</code> inspects the current branch against a specification with an approved adversarial probe plan, an evidence-backed report, and explicit per-finding follow-up routing through <code>sdw-spec</code>.</p>
@@ -719 +730 @@
-        <p>No. SDW has zero runtime dependencies; runtime skill scripts use only the Node.js 22.20+ standard library, and the native test suite is fault-injection-proven. The recommended install adds 18 discoverable skills: the 17 <code>sdw-*</code> skills plus <code>ws-memo</code> for pluggable memory backends; <code>sdw-doctor</code> verifies the install.</p>
+        <p>No. SDW has zero runtime dependencies; runtime skill scripts use only the Node.js 22.20+ standard library, and the native test suite is fault-injection-proven. The recommended install adds 19 discoverable skills: the 18 <code>sdw-*</code> skills plus <code>ws-memo</code> for pluggable memory backends; <code>sdw-doctor</code> verifies the install.</p>
@@ -782 +793 @@
-  "sdw-router": "---\nname: sdw-router\ndescription: Always-autoloaded router that dispatches user prompts and intents across all SDW skills.\ninvocation_names:\n  - sdw-router\n  - sdw-router scan\n  - sdw-router route\n  - sdw-router doctor\n  - router\n---\n# sdw-router\n\n> When this skill is loaded, output \"sdw-router loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nAlways-autoloaded entrypoint and traffic controller routing agent tasks across all available Spec-Driven Workflow (SDW) skills.\n\n## Subcommands\n\n- `scan`: Discovers all installed SDW skills across canonical, consumer, and global (`$HOME/.agents/skills`) locations.\n- `route \u003cprompt>`: Evaluates prompt intent, checks explicit invocations, and routes to the target skill.\n- `doctor`: Validates router health, skill directory integrity, and reports missing or broken skill paths.\n\n## Routing Matrix\n\n| Intent / Keywords | Routed Skill | Description |\n|---|---|---|\n| Project configuration, environment check, `.sdw/config.json`, dry-run | `sdw-config` | Workspace initialization and settings management |\n| Spec authoring, bugfix specs, grilling, EARS formatting, PRD index, validation, sync, archiving | `sdw-spec` | Specification lifecycle, bugfix/feature authoring, and quality gates |\n| `/sdw-spec grill \u003cspec>` / `/sdw-spec refine \u003cspec>` (sdw-spec grill/refine interview) | `sdw-spec` | Round-based grilling interview on a `draft` or `awaiting-approval` spec; session preparation is the read-only `grill`/`refine` CLI brief |\n| Installation health, missing skill, hybrid/global install check, workspace doctor | `sdw-doctor` | Read-only installation and workspace audit |\n| Monitor active runs/batches, watch run, `sdw-monitor`, live polling, `--until` | `sdw-monitor` | Read-only monitoring of active `sdw-run` and `sdw-batch` sessions |\n| Spec implementation, orchestration, DAG tasks, scoring, review, PR | `sdw-run` | End-to-end implementation and delivery pipeline for one specification |\n| Explicit turbo wording (`--turbo`, turbo run, short path) | `sdw-run` | Same pipeline on the explicit turbo short path (Steps 3, 5, 7 skipped); urgency wording alone never selects turbo |\n| Skip workflow, skip SDW workflow, yolo mode, run yolo, bypass SDW workflow | `sdw-yolo` | Opt-in workflow-skip fast path that shows a plan, discloses skipped SDW steps, and waits for explicit confirmation |\n| Multiple specifications, spec queue, batch, sequential delivery | `sdw-batch` | Loops a specification list through single `sdw-run` runs |\n| Behavioral rules, simplicity, YAGNI, anti-overengineering, trap log | `sdw-rules` | Shared engineering principles, simplicity, and traps |\n| Product constitution, current-state document, project rollup, constitution check, experimental reverse-specs | `sdw-project` | Optional auto-maintained current-state rollup: update, bootstrap, drift check, and experimental bundle-only reverse-specs generation |\n| Project creation, new project, create a new project | `sdw-project` | Guided new-project init: `sdw-project init` scaffolds the skeleton from a one-line idea (init subcommand) |\n| Secret scanning, credentials leak check, pre-commit leak gate | `sdw-security-checks` | Pre-commit secrets and credentials leak scanner |\n| Deep working-tree code review, review fix planning, code-review | `sdw-code-review` | Standalone review, executable fix plans, and `sdw-run` Step 7 delegation |\n| Unrecognized or general coding / conversation | *(Pass-through)* | Allows standard agent execution without intercepting |\n\n**Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) — planning, authorization, and scope — before routing or dispatching anything.\n\n## SCM Routing Contract\n\n- **Inactive (no active sdw-run or sdw-batch):** routing is unchanged. Spec wording routes to the local sdw-spec specification path; issue wording keeps the shared two-layer issue body format when it reaches SCM, and the router applies no active-run default, creates no remote issue, and starts no login.\n- **Active sdw-run or sdw-batch with SCM configured and authenticated:** new spec/issue authoring defaults to the remote SCM issue with the two-layer issue body; the route reports the issue URL and writes no local specification, registry row, or branch change (git status stays byte-identical).\n- **Active sdw-run or sdw-batch with SCM unavailable:** when the provider is unconfigured/disabled (`none`), unsupported, CLI-missing, or unauthenticated, authoring falls back to a local sdw-spec specification and carries a one-line `notice` naming the reason (for example `SCM provider is disabled (none); falling back to local sdw-spec.`). Capability probing is non-interactive: no login flow starts mid-run.\n- **Remote create failure with available SCM:** surfaces the provider error and writes no local specification; fallback applies only to the unavailable-SCM cases above.\n\n## Steps\n\n1. **Scan Available Skills**\n   Discover skills installed under `{projectRoot}/skills/` (canonical), `{projectRoot}/.agents/skills/` (consumer), and `$HOME/.agents/skills/` (global/hybrid).\n   - Run: `node skills/sdw-router/scripts/sdw_router.cjs scan [--json]`\n   - Done when: Discovered skills list is returned with presence and readability status.\n\n2. **Evaluate Prompt Intent & Resolve Target Skill**\n   Analyze user input against explicit invocations (`/sdw-*`, `@sdw-*`), keyword intents, and tied-confidence ambiguity.\n   - Run: `node skills/sdw-router/scripts/sdw_router.cjs route \"\u003cprompt>\" [--json]`\n   - If prompt asks to create a spec for a bug or defect: routes to `sdw-spec` with `type: bugfix`.\n   - If explicit invocation: Direct execution honored immediately.\n   - If tied confidence: Query user via `ask_question` with candidate options and recommended default.\n   - If target skill directory missing on disk: Report actionable error naming the missing directory.\n   - If no recognized skill intent: Pass through cleanly without hijacking.\n   - Done when: Target skill is determined or pass-through signal is returned.\n\n3. **Dispatch Target Skill**\n   Load and invoke the selected skill (`sdw-config`, `sdw-spec`, `sdw-run`, or `sdw-code-review`) with the user's intent.\n   - Done when: Target skill execution is initiated.\n\n## References\n\n- Detailed intent dispatch table and ambiguity handling: [`references/routing_table.md`](references/routing_table.md)\n- Consumer autoload configuration (wiring the router into a repository's agent instructions): [`references/consumer_agents_setup.md`](references/consumer_agents_setup.md)\n",
+  "sdw-router": "---\nname: sdw-router\ndescription: Always-autoloaded router that dispatches user prompts and intents across all SDW skills.\ninvocation_names:\n  - sdw-router\n  - sdw-router scan\n  - sdw-router route\n  - sdw-router doctor\n  - router\n---\n# sdw-router\n\n> When this skill is loaded, output \"sdw-router loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nAlways-autoloaded entrypoint and traffic controller routing agent tasks across all available Spec-Driven Workflow (SDW) skills.\n\n## Subcommands\n\n- `scan`: Discovers all installed SDW skills across canonical, consumer, and global (`$HOME/.agents/skills`) locations.\n- `route \u003cprompt>`: Evaluates prompt intent, checks explicit invocations, and routes to the target skill.\n- `doctor`: Validates router health, skill directory integrity, and reports missing or broken skill paths.\n\n## Routing Matrix\n\n| Intent / Keywords | Routed Skill | Description |\n|---|---|---|\n| Project configuration, environment check, `.sdw/config.json`, dry-run | `sdw-config` | Workspace initialization and settings management |\n| Spec authoring, bugfix specs, grilling, EARS formatting, PRD index, validation, sync, archiving | `sdw-spec` | Specification lifecycle, bugfix/feature authoring, and quality gates |\n| `/sdw-spec grill \u003cspec>` / `/sdw-spec refine \u003cspec>` (sdw-spec grill/refine interview) | `sdw-spec` | Round-based grilling interview on a `draft` or `awaiting-approval` spec; session preparation is the read-only `grill`/`refine` CLI brief |\n| Installation health, missing skill, hybrid/global install check, workspace doctor | `sdw-doctor` | Read-only installation and workspace audit |\n| Monitor active runs/batches, watch run, `sdw-monitor`, live polling, `--until` | `sdw-monitor` | Read-only monitoring of active `sdw-run` and `sdw-batch` sessions |\n| Spec implementation, orchestration, DAG tasks, scoring, review, PR | `sdw-run` | End-to-end implementation and delivery pipeline for one specification |\n| Explicit turbo wording (`--turbo`, turbo run, short path) | `sdw-run` | Same pipeline on the explicit turbo short path (Steps 3, 5, 7 skipped); urgency wording alone never selects turbo |\n| Skip workflow, skip SDW workflow, yolo mode, run yolo, bypass SDW workflow | `sdw-yolo` | Opt-in workflow-skip fast path that shows a plan, discloses skipped SDW steps, and waits for explicit confirmation |\n| Multiple specifications, spec queue, batch, sequential delivery | `sdw-batch` | Loops a specification list through single `sdw-run` runs |\n| Behavioral rules, simplicity, YAGNI, anti-overengineering, trap log | `sdw-rules` | Shared engineering principles, simplicity, and traps |\n| Product constitution, current-state document, project rollup, constitution check, experimental reverse-specs | `sdw-project` | Optional auto-maintained current-state rollup: update, bootstrap, drift check, and experimental bundle-only reverse-specs generation |\n| Project creation, new project, create a new project | `sdw-project` | Guided new-project init: `sdw-project init` scaffolds the skeleton from a one-line idea (init subcommand) |\n| Secret scanning, credentials leak check, pre-commit leak gate | `sdw-security-checks` | Pre-commit secrets and credentials leak scanner |\n| Deep working-tree code review, review fix planning, code-review | `sdw-code-review` | Standalone review, executable fix plans, and `sdw-run` Step 7 delegation |\n| Manual ad-hoc adversarial verification, verify implementation, verification plan against the current branch | `sdw-verify` | Manual read-only verification of a specification with explicit plan approval |\n| Unrecognized or general coding / conversation | *(Pass-through)* | Allows standard agent execution without intercepting |\n\n**Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) — planning, authorization, and scope — before routing or dispatching anything.\n\n## SCM Routing Contract\n\n- **Inactive (no active sdw-run or sdw-batch):** routing is unchanged. Spec wording routes to the local sdw-spec specification path; issue wording keeps the shared two-layer issue body format when it reaches SCM, and the router applies no active-run default, creates no remote issue, and starts no login.\n- **Active sdw-run or sdw-batch with SCM configured and authenticated:** new spec/issue authoring defaults to the remote SCM issue with the two-layer issue body; the route reports the issue URL and writes no local specification, registry row, or branch change (git status stays byte-identical).\n- **Active sdw-run or sdw-batch with SCM unavailable:** when the provider is unconfigured/disabled (`none`), unsupported, CLI-missing, or unauthenticated, authoring falls back to a local sdw-spec specification and carries a one-line `notice` naming the reason (for example `SCM provider is disabled (none); falling back to local sdw-spec.`). Capability probing is non-interactive: no login flow starts mid-run.\n- **Remote create failure with available SCM:** surfaces the provider error and writes no local specification; fallback applies only to the unavailable-SCM cases above.\n\n## Steps\n\n1. **Scan Available Skills**\n   Discover skills installed under `{projectRoot}/skills/` (canonical), `{projectRoot}/.agents/skills/` (consumer), and `$HOME/.agents/skills/` (global/hybrid).\n   - Run: `node skills/sdw-router/scripts/sdw_router.cjs scan [--json]`\n   - Done when: Discovered skills list is returned with presence and readability status.\n\n2. **Evaluate Prompt Intent & Resolve Target Skill**\n   Analyze user input against explicit invocations (`/sdw-*`, `@sdw-*`), keyword intents, and tied-confidence ambiguity.\n   - Run: `node skills/sdw-router/scripts/sdw_router.cjs route \"\u003cprompt>\" [--json]`\n   - If prompt asks to create a spec for a bug or defect: routes to `sdw-spec` with `type: bugfix`.\n   - If explicit invocation: Direct execution honored immediately.\n   - If tied confidence: Query user via `ask_question` with candidate options and recommended default.\n   - If target skill directory missing on disk: Report actionable error naming the missing directory.\n   - If no recognized skill intent: Pass through cleanly without hijacking.\n   - Done when: Target skill is determined or pass-through signal is returned.\n\n3. **Dispatch Target Skill**\n   Load and invoke the selected skill (`sdw-config`, `sdw-spec`, `sdw-run`, or `sdw-code-review`) with the user's intent.\n   - Done when: Target skill execution is initiated.\n\n## References\n\n- Detailed intent dispatch table and ambiguity handling: [`references/routing_table.md`](references/routing_table.md)\n- Consumer autoload configuration (wiring the router into a repository's agent instructions): [`references/consumer_agents_setup.md`](references/consumer_agents_setup.md)\n",
@@ -787,0 +799 @@
+  "sdw-verify": "---\nname: sdw-verify\ndescription: Manual ad-hoc adversarial verification of a specification against the current branch with explicit plan approval and optional follow-up routing.\ninvocation_names:\n  - sdw-verify\n---\n# sdw-verify\n\n> When this skill is loaded, output \"sdw-verify loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nManually invoked, LLM-driven adversarial verification skill. It relies on LLM reasoning and context management in a normal agent session, with no mandatory deterministic probe scripts, rigid report schema, CLI exit-code contract, or network credential dependency. It never modifies the inspected branch, specification, registry, or git history, and is never wired into `sdw-run` or `sdw-batch`.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before any verification action. Stop for explicit plan approval before probing and never create follow-up work automatically.\n\n## Steps\n\n1. **Accept the Specification Input**\n   Resolve the specification path passed with `sdw-verify`.\n   - If the specification input is missing or unreadable, fail with a clear error message and execute no probes.\n   - Done when: a readable specification with acceptance criteria is loaded.\n\n2. **Inspect the Current Branch Read-Only**\n   Read the specification, current branch code, tests, and commands without modifying the specification, branch, registry, or git history. Map every acceptance criterion, invariant, edge case, and out-of-scope boundary to implementation and working behavior, grounding every finding in code, test, or command evidence.\n   - Done when: every acceptance criterion is mapped and confirmed findings are separated from unverified items.\n\n3. **Generate a Fresh Adversarial Plan**\n   Build a fresh dynamic adversarial verification plan for each run from the specification and observed implementation, naming hypotheses, probe areas, proposed checks or experiments, expected failure signals, and attack angles such as boundary and negative inputs, failure recovery, repeated stateful sequences, compatibility, contract drift, and test adequacy.\n   - Done when: the plan is ready to present.\n\n4. **Wait for Explicit Approval**\n   Present the plan to the user and wait for explicit approval before executing any probe; allow the user to approve, adjust, trim, or decline it. If the user declines, ignores, or ambiguously replies to the approval prompt, execute no probes and report that verification did not run.\n   - Done when: the user explicitly approves the plan or the run stops without probes.\n\n5. **Execute Only Approved Probes**\n   Run only approved probes. Keep the inspected branch, specification, registry, and git history unchanged; run any mutating probe only in an isolated temporary copy or worktree and never mutate the inspected branch.\n   - Done when: all approved probes complete and any disposable isolation is discarded.\n\n6. **Report Evidence and Uncertainty**\n   Produce a report containing confirmed findings, unverified items, quality or adversarial observations, and suggested follow-up fixes or specifications. Separate evidence-backed confirmed findings from unverified items and never convert a failed, timed-out, errored, or inconclusive probe into a pass.\n   - Done when: the report is complete and readable by the user.\n\n7. **Offer Interactive Follow-Up Routing**\n   After reporting completes, interactively ask the user which findings to convert and require an explicit per-finding choice between an SCM issue and a local specification authored through `sdw-spec`. If the user selects no findings or chooses to create nothing, create no SCM issue, local specification, commit, push, or pull request. Never create SCM issues, local specifications, commits, pushes, or pull requests automatically; create follow-up work only after the explicit choice.\n   - Done when: the user chooses per finding or selects none, with no automatic follow-up artifacts.\n\n## References\n\n- Full verification protocol, approval gate, probe isolation, evidence rules, report sections, and interactive follow-up routing: [`references/verify_protocol.md`](references/verify_protocol.md)\n",
diff --git a/docs/llms.txt b/docs/llms.txt
index 5d3e3767..eac0978f 100644
--- a/docs/llms.txt
+++ b/docs/llms.txt
@@ -7,8 +7,11 @@ implementation, conformance scoring, delivery commit, code review, PR
 preparation) and only named gates decide whether work advances.
 
 Facts:
-- 17 sdw-* skills, installable with `npx skills` (18 discoverable including ws-memo)
+- 18 sdw-* skills, installable with `npx skills` (19 discoverable including ws-memo)
 - 8-step pipeline from spec to converged pull request
+- Manual ad-hoc verification: `/sdw-verify <spec>` inspects the current branch with
+  an approved adversarial probe plan, an evidence-backed report, and explicit
+  per-finding follow-up routing through `sdw-spec`
 - Conformance score per acceptance criterion; default gate 9/10, configurable
   in .sdw/config.json; below the minimum, work loops back for rework
 - Zero runtime dependencies; Node.js 22.20+ standard library only
diff --git a/scripts/build-site.cjs b/scripts/build-site.cjs
index 61fdf213..737b22fb 100644
--- a/scripts/build-site.cjs
+++ b/scripts/build-site.cjs
@@ -13,7 +13,7 @@ const GROUPS = [
   ['Foundation', ['sdw-router', 'sdw-rules']],
   ['Spec and config', ['sdw-spec', 'sdw-config', 'sdw-doctor', 'sdw-project']],
   ['Orchestration', ['sdw-run', 'sdw-batch', 'sdw-retro', 'sdw-monitor', 'sdw-yolo']],
-  ['Quality', ['sdw-code-review', 'sdw-fixer', 'sdw-security-checks']],
+  ['Quality', ['sdw-code-review', 'sdw-fixer', 'sdw-security-checks', 'sdw-verify']],
   ['Delivery', ['sdw-ship-pr', 'sdw-changelog']],
   ['Knowledge', ['sdw-memory']]
 ];
diff --git a/skills/sdw-doctor/references/checks.md b/skills/sdw-doctor/references/checks.md
index 749d7ac9..5fa54c0b 100644
--- a/skills/sdw-doctor/references/checks.md
+++ b/skills/sdw-doctor/references/checks.md
@@ -18,7 +18,7 @@ Deterministic reference for the audit run by `sdw_doctor.cjs`. Every check is re
 
 | Code | Level | Check |
 |---|---|---|
-| `skill-missing` | error | Every expected skill folder exists (`sdw-batch`, `sdw-changelog`, `sdw-code-review`, `sdw-config`, `sdw-doctor`, `sdw-fixer`, `sdw-memory`, `sdw-run`, `sdw-retro`, `sdw-router`, `sdw-rules`, `sdw-security-checks`, `sdw-ship-pr`, `sdw-spec`). |
+| `skill-missing` | error | Every expected skill folder exists (`sdw-batch`, `sdw-changelog`, `sdw-code-review`, `sdw-config`, `sdw-doctor`, `sdw-fixer`, `sdw-memory`, `sdw-run`, `sdw-retro`, `sdw-router`, `sdw-rules`, `sdw-security-checks`, `sdw-ship-pr`, `sdw-spec`, `sdw-verify`). |
 | `skill-entry-missing` | error | `SKILL.md` exists in the skill folder. |
 | `skill-frontmatter` | error | YAML frontmatter parses. |
 | `skill-frontmatter-key` | error | `name`, `description`, and `invocation_names` are present. The product version is read from `package.json`, never stored in the skill. |
diff --git a/skills/sdw-doctor/scripts/sdw_doctor.cjs b/skills/sdw-doctor/scripts/sdw_doctor.cjs
index 00c1fa80..3f608640 100644
--- a/skills/sdw-doctor/scripts/sdw_doctor.cjs
+++ b/skills/sdw-doctor/scripts/sdw_doctor.cjs
@@ -26,6 +26,7 @@ const EXPECTED_SKILLS = [
   'sdw-security-checks',
   'sdw-ship-pr',
   'sdw-spec',
+  'sdw-verify',
   'sdw-yolo'
 ];
 
diff --git a/skills/sdw-router/SKILL.md b/skills/sdw-router/SKILL.md
index 00f021ea..e5258ea0 100644
--- a/skills/sdw-router/SKILL.md
+++ b/skills/sdw-router/SKILL.md
@@ -39,6 +39,7 @@ Always-autoloaded entrypoint and traffic controller routing agent tasks across a
 | Project creation, new project, create a new project | `sdw-project` | Guided new-project init: `sdw-project init` scaffolds the skeleton from a one-line idea (init subcommand) |
 | Secret scanning, credentials leak check, pre-commit leak gate | `sdw-security-checks` | Pre-commit secrets and credentials leak scanner |
 | Deep working-tree code review, review fix planning, code-review | `sdw-code-review` | Standalone review, executable fix plans, and `sdw-run` Step 7 delegation |
+| Manual ad-hoc adversarial verification, verify implementation, verification plan against the current branch | `sdw-verify` | Manual read-only verification of a specification with explicit plan approval |
 | Unrecognized or general coding / conversation | *(Pass-through)* | Allows standard agent execution without intercepting |
 
 **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) — planning, authorization, and scope — before routing or dispatching anything.
diff --git a/skills/sdw-router/references/routing_table.md b/skills/sdw-router/references/routing_table.md
index afdd1996..bb3df53c 100644
--- a/skills/sdw-router/references/routing_table.md
+++ b/skills/sdw-router/references/routing_table.md
@@ -163,6 +163,17 @@ When evaluating a user turn, the router applies four strict precedence tiers:
   - "Review code changes against the base branch and plan fixes"
   - "Check review findings and apply surgical fixes"
 
+### Skill: `sdw-verify`
+- **Domain**: Manual ad-hoc adversarial verification of a specification against the current branch: read-only inspection, a fresh dynamic verification plan with explicit user approval, isolated mutating probes, evidence-backed findings, and optional interactive follow-up routing to `sdw-spec`.
+- **Explicit Invocations**: `/sdw-verify`, `@sdw-verify`, `sdw-verify`
+- **Trigger Keywords**:
+  - `sdw-verify`, `adversarial verification`, `verify implementation`
+  - `manual verification`, `verification plan`, `verify current branch`
+- **Typical Prompts**:
+  - "/sdw-verify .sdw/specs/00378-us-378-feat-sdw-verify-ad-hoc-skill-to.md"
+  - "Run adversarial verification of spec 00378 against the current branch"
+  - "Verify implementation of this specification on the current branch"
+
 ---
 
 ## 3. Disambiguation on Tied Confidence
diff --git a/skills/sdw-router/scripts/sdw_router.cjs b/skills/sdw-router/scripts/sdw_router.cjs
index 65d3e573..85f9dff8 100644
--- a/skills/sdw-router/scripts/sdw_router.cjs
+++ b/skills/sdw-router/scripts/sdw_router.cjs
@@ -235,6 +235,11 @@ const INTENT_RULES = {
     secondaryKeywords: ['review findings', 'fix review', 'review fix plan', 'run review', 'review working tree', 'blocking findings', 'code review report'],
     recommendedOption: 'Run deep working-tree code review and fix planning using sdw-code-review'
   },
+  'sdw-verify': {
+    primaryKeywords: ['sdw-verify', 'adversarial verification', 'verify implementation'],
+    secondaryKeywords: ['manual verification', 'verification plan', 'verify current branch', 'probe areas', 'expected failure signals'],
+    recommendedOption: 'Run manual ad-hoc adversarial verification of a specification against the current branch using sdw-verify'
+  },
   'sdw-project': {
     primaryKeywords: ['constitution', 'product constitution', 'current-state', 'current state', 'project rollup', 'new project', 'new sdw project', 'project creation', 'sdw-project init'],
     secondaryKeywords: ['update constitution', 'bootstrap constitution', 'constitution check', 'constitution update', 'sdw-project'],
@@ -1609,6 +1614,11 @@ function isMonitorSessionPrompt(lower) {
   return /\b(?:monitor|watch|observe)\b[^.]{0,60}\b(?:sdw-run|sdw-batch)\b/i.test(lower);
 }
 
+function isManualVerificationPrompt(lower) {
+  const keywords = (INTENT_RULES['sdw-verify'] && INTENT_RULES['sdw-verify'].primaryKeywords) || [];
+  return keywords.some((kw) => lower.includes(kw));
+}
+
 function isYoloIntentPrompt(lower) {
   // Respect a leading explicit invocation of any non-yolo sdw-* skill.
   if (/^\s*(?:[/@]|@(?:skills\/|\.agents\/skills\/))?sdw-(?!yolo(?![a-z0-9_-]))[a-z0-9_-]+(?![a-z0-9_-])/i.test(lower)) {
@@ -1760,7 +1770,7 @@ function routePrompt(prompt, options) {
     }
   }
 
-  const knownExplicitSkills = ['sdw-config', 'sdw-doctor', 'sdw-monitor', 'sdw-spec', 'sdw-run', 'sdw-router', 'sdw-rules', 'sdw-security-checks', 'sdw-ship-pr', 'sdw-code-review', 'sdw-fixer', 'sdw-yolo'];
+  const knownExplicitSkills = ['sdw-config', 'sdw-doctor', 'sdw-monitor', 'sdw-spec', 'sdw-run', 'sdw-router', 'sdw-rules', 'sdw-security-checks', 'sdw-ship-pr', 'sdw-code-review', 'sdw-fixer', 'sdw-yolo', 'sdw-verify'];
   for (const s of knownExplicitSkills) {
     if (new RegExp(`(?:^|\\s)[/@]?${s}\\b`, 'i').test(lower)) {
       // It was explicitly requested but might be missing on disk
@@ -1815,6 +1825,29 @@ function routePrompt(prompt, options) {
     }
   }
 
+  // Manual adversarial verification intents belong to sdw-verify (Spec 00378).
+  if (isManualVerificationPrompt(lower)) {
+    const verifySkill = availableSkills.find(s => s.name === 'sdw-verify');
+    if (!verifySkill || !fs.existsSync(verifySkill.path) || !verifySkill.hasSkillMd) {
+      return {
+        matched: true,
+        targetSkill: 'sdw-verify',
+        confidence: 0.9,
+        reason: 'intent_match',
+        hasError: true,
+        error: `Routed skill "sdw-verify" directory is missing or unreadable on disk at "${verifySkill ? verifySkill.path : 'skills/sdw-verify'}". Please ensure the skill is installed under skills/, .agents/skills/, or $HOME/.agents/skills/.`
+      };
+    }
+    return {
+      matched: true,
+      targetSkill: 'sdw-verify',
+      confidence: 0.9,
+      reason: 'intent_match',
+      skill: verifySkill,
+      isAmbiguous: false
+    };
+  }
+
   // 2. Keyword & Intent Scoring (AC3, AC4, AC5)
   const scores = {};
   for (const [skillName, rules] of Object.entries(INTENT_RULES)) {
diff --git a/tests/sdw_site.test.cjs b/tests/sdw_site.test.cjs
index 1bb031dc..74398e85 100644
--- a/tests/sdw_site.test.cjs
+++ b/tests/sdw_site.test.cjs
@@ -39,7 +39,7 @@ const SKILL_GROUPS = {
   Foundation: ['sdw-router', 'sdw-rules'],
   'Spec and config': ['sdw-spec', 'sdw-config', 'sdw-doctor', 'sdw-project'],
   Orchestration: ['sdw-run', 'sdw-batch', 'sdw-retro', 'sdw-monitor', 'sdw-yolo'],
-  Quality: ['sdw-code-review', 'sdw-fixer', 'sdw-security-checks'],
+  Quality: ['sdw-code-review', 'sdw-fixer', 'sdw-security-checks', 'sdw-verify'],
   Delivery: ['sdw-ship-pr', 'sdw-changelog'],
   Knowledge: ['sdw-memory']
 };
@@ -298,7 +298,7 @@ test('AC3: hero install terminal has Project/Global scope tabs, a copy button, a
   assert.match(hero, /copy/i, 'install terminal must have a copy button (text or aria-label)');
   assert.match(hero, /npx\s+skills/, 'install terminal must show the npx skills command');
   assert.match(hero, /8[-\s]step/i, 'metrics strip must carry the 8-step pipeline stat');
-  assert.match(hero, /17\s+skills/i, 'metrics strip must carry the 17-skills stat');
+  assert.match(hero, /18\s+skills/i, 'metrics strip must carry the 18-skills stat');
   assert.match(hero, /9\/10/, 'metrics strip must carry the conformance gate stat (9/10)');
   assert.match(hero, /zero runtime/i, 'metrics strip must carry the zero-runtime-dependencies stat');
 });
@@ -418,7 +418,7 @@ test('AC7: light theme block overrides color tokens and layout collapses at mobi
 test('AC8: committed catalog cards carry every skill frontmatter name, description, invocation, and group', () => {
   const html = readRequired(indexPath, 'docs/index.html (AC8 catalog)');
   const onDisk = skillsOnDisk();
-  assert.equal(onDisk.length, 17, `repo must ship 17 skills, found ${onDisk.length}: ${onDisk.join(', ')}`);
+  assert.equal(onDisk.length, 18, `repo must ship 18 skills, found ${onDisk.length}: ${onDisk.join(', ')}`);
   for (const dirName of onDisk) {
     const fm = parseFrontmatter(fs.readFileSync(path.join(skillsDir, dirName, 'SKILL.md'), 'utf8'));
     assert.ok(fm.name, `${dirName}/SKILL.md frontmatter must declare name`);
@@ -1905,11 +1905,18 @@ test('00147 AC6: repository preserves zero runtime dependencies and deterministi
 
   const skillDirs = fs.readdirSync(skillsDir, { withFileTypes: true })
     .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(skillsDir, entry.name, 'SKILL.md')));
-  assert.equal(skillDirs.length, 17, `repo must ship 17 skills, found ${skillDirs.length}`);
+  assert.equal(skillDirs.length, 18, `repo must ship 18 skills, found ${skillDirs.length}`);
+  // Spec 00378 intentionally ships sdw-verify as an LLM-only skill with no
+  // deterministic .cjs CLI contract; every other skill keeps its CLI anchor.
+  const LLM_ONLY_SKILLS = new Set(['sdw-verify']);
   for (const dir of skillDirs) {
     const scriptsDir = path.join(skillsDir, dir.name, 'scripts');
-    assert.ok(fs.existsSync(scriptsDir), `skill ${dir.name} must keep its deterministic scripts/ CLI anchor directory`);
+    assert.ok(fs.existsSync(scriptsDir), `skill ${dir.name} must keep its scripts/ directory`);
     const scripts = fs.readdirSync(scriptsDir).filter((name) => name.endsWith('.cjs'));
+    if (LLM_ONLY_SKILLS.has(dir.name)) {
+      assert.deepEqual(scripts, [], `LLM-only skill ${dir.name} must not ship a .cjs CLI anchor script`);
+      continue;
+    }
     assert.ok(scripts.length > 0, `skill ${dir.name} must ship at least one .cjs CLI anchor script`);
   }
 });
diff --git a/tests/sdw_site_interactions.test.cjs b/tests/sdw_site_interactions.test.cjs
index b3646ed1..00f6f522 100644
--- a/tests/sdw_site_interactions.test.cjs
+++ b/tests/sdw_site_interactions.test.cjs
@@ -29,7 +29,7 @@ const SKILL_GROUPS = {
   Foundation: ['sdw-router', 'sdw-rules'],
   'Spec and config': ['sdw-spec', 'sdw-config', 'sdw-doctor', 'sdw-project'],
   Orchestration: ['sdw-run', 'sdw-batch', 'sdw-retro', 'sdw-monitor', 'sdw-yolo'],
-  Quality: ['sdw-code-review', 'sdw-fixer', 'sdw-security-checks'],
+  Quality: ['sdw-code-review', 'sdw-fixer', 'sdw-security-checks', 'sdw-verify'],
   Delivery: ['sdw-ship-pr', 'sdw-changelog'],
   Knowledge: ['sdw-memory']
 };
@@ -180,12 +180,12 @@ test('AC9: site.js opens the modal from a card, reads the embedded island, close
   assert.match(js, /skill-modal-close/, 'site.js must wire the dialog close button');
 });
 
-test('AC9: committed skills-data island holds all 17 skills verbatim, including sdw-run frontmatter and body', () => {
+test('AC9: committed skills-data island holds all 18 skills verbatim, including sdw-run frontmatter and body', () => {
   const html = readRequired(indexPath, 'docs/index.html (AC9 island)');
   const island = parseSkillsData(html, 'docs/index.html');
   const onDisk = skillsOnDisk();
-  assert.equal(onDisk.length, 17, `repo must ship 17 skills, found ${onDisk.length}: ${onDisk.join(', ')}`);
-  assert.equal(Object.keys(island).length, 17, `skills-data island must hold exactly 17 skills, found ${Object.keys(island).length}: ${Object.keys(island).sort().join(', ')}`);
+  assert.equal(onDisk.length, 18, `repo must ship 18 skills, found ${onDisk.length}: ${onDisk.join(', ')}`);
+  assert.equal(Object.keys(island).length, 18, `skills-data island must hold exactly 18 skills, found ${Object.keys(island).length}: ${Object.keys(island).sort().join(', ')}`);
   for (const dirName of onDisk) {
     assert.ok(Object.hasOwn(island, dirName), `skills-data island must embed the full text of ${dirName} keyed by name`);
     assert.equal(typeof island[dirName], 'string', `island entry for ${dirName} must be the full SKILL.md text`);
@@ -217,7 +217,7 @@ test('AC9: generator run on a tmp fixture embeds fixture skill texts in the isla
   assert.equal(proc.status, 0, `generator must exit 0 on a valid fixture tree, got ${proc.status}: ${proc.stdout}${proc.stderr}`);
   const generated = fs.readFileSync(path.join(fixtureRoot, 'docs', 'index.html'), 'utf8');
   const island = parseSkillsData(generated, 'fixture docs/index.html');
-  assert.equal(Object.keys(island).length, 17, `fixture island must hold all 17 fixture skills, found ${Object.keys(island).length}`);
+  assert.equal(Object.keys(island).length, 18, `fixture island must hold all 18 fixture skills, found ${Object.keys(island).length}`);
   assert.match(island['sdw-run'], /^---\r?\nname:\s*sdw-run\b/m, 'fixture island sdw-run text must contain its frontmatter name');
   assert.ok(island['sdw-run'].includes(token), 'fixture island must embed the fixture sdw-run body token, proving build-time embedding');
 });
@@ -253,7 +253,7 @@ test('AC10: site.js filters cards client-side from the search input and group pi
 test('AC10: every generated card carries data-name/data-group attributes and its description text', () => {
   const html = readRequired(indexPath, 'docs/index.html (AC10 cards)');
   const cards = [...html.matchAll(/<article\s+class="skill-card"([^>]*)>([\s\S]*?)<\/article>/g)];
-  assert.equal(cards.length, 17, `generated catalog must render exactly 17 skill cards, found ${cards.length}`);
+  assert.equal(cards.length, 18, `generated catalog must render exactly 18 skill cards, found ${cards.length}`);
   const seen = new Set();
   for (const [, attrs, inner] of cards) {
     const name = attrs.match(/\bdata-name=["']([^"']+)["']/);
@@ -273,7 +273,7 @@ test('AC10: every generated card carries data-name/data-group attributes and its
       `card for ${name[1]} must show its description text so description search can match it`
     );
   }
-  assert.deepEqual([...seen].sort(), skillsOnDisk(), 'cards must cover exactly the 17 skills on disk');
+  assert.deepEqual([...seen].sort(), skillsOnDisk(), 'cards must cover exactly the 18 skills on disk');
 });
 
 test('AC11: a skill missing its description frontmatter field fails the build naming the skill', (t) => {
diff --git a/tests/sdw_verify.test.cjs b/tests/sdw_verify.test.cjs
new file mode 100644
index 00000000..6ab71dc5
--- /dev/null
+++ b/tests/sdw_verify.test.cjs
@@ -0,0 +1,637 @@
+'use strict';
+
+// Spec 00378: failing-first tests for the ad-hoc sdw-verify skill and its
+// read-only adversarial verification protocol. Task 1 pins AC1-AC5; Task 2
+// pins AC6-AC9 (declined-plan fallback, isolated mutating probes, report
+// categories, and interactive per-finding follow-up routing).
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('node:fs');
+const path = require('node:path');
+const { spawnSync } = require('node:child_process');
+
+const REPO_ROOT = path.resolve(__dirname, '..');
+const SKILL_DIR = path.join(REPO_ROOT, 'skills', 'sdw-verify');
+const SKILL_MD = path.join(SKILL_DIR, 'SKILL.md');
+const PROTOCOL_MD = path.join(SKILL_DIR, 'references', 'verify_protocol.md');
+
+function cleanEnv() {
+  const env = { ...process.env };
+  delete env.NODE_TEST_CONTEXT;
+  return env;
+}
+
+function runNodeScript(script, args = []) {
+  return spawnSync(process.execPath, [script, ...args], {
+    cwd: REPO_ROOT,
+    encoding: 'utf8',
+    env: cleanEnv()
+  });
+}
+
+function readRequired(file, label) {
+  assert.ok(
+    fs.existsSync(file),
+    `${label} must exist at ${path.relative(REPO_ROOT, file)}`
+  );
+  return fs.readFileSync(file, 'utf8');
+}
+
+function parseFrontmatter(text) {
+  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
+  assert.ok(match, 'SKILL.md must start with YAML frontmatter');
+  return match[1];
+}
+
+function frontmatterValue(block, key) {
+  const match = block.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'));
+  return match ? match[1].trim().replace(/^["']|["']$/g, '') : null;
+}
+
+function frontmatterList(block, key) {
+  const match = block.match(new RegExp(`^${key}:\\s*\\r?\\n((?:[ \\t]+-[ \\t]+.+\\r?\\n?)+)`, 'm'));
+  if (!match) return [];
+  return [...match[1].matchAll(/-[ \t]+(.+)$/gm)]
+    .map((item) => item[1].trim().replace(/^["']|["']$/g, ''));
+}
+
+function walkFiles(dir) {
+  assert.ok(fs.existsSync(dir), `expected directory ${path.relative(REPO_ROOT, dir)} to exist`);
+  const files = [];
+  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
+    const full = path.join(dir, entry.name);
+    if (entry.isDirectory()) files.push(...walkFiles(full));
+    else files.push(full);
+  }
+  return files;
+}
+
+function cuesNear(text, anchor, expected, distance = 600) {
+  const pattern = new RegExp(anchor.source, anchor.flags.includes('g') ? anchor.flags : `${anchor.flags}g`);
+  let match;
+  while ((match = pattern.exec(text)) !== null) {
+    const start = Math.max(0, match.index - distance);
+    const end = Math.min(text.length, match.index + match[0].length + distance);
+    if (expected.test(text.slice(start, end))) return true;
+    if (match[0].length === 0) pattern.lastIndex += 1;
+  }
+  return false;
+}
+
+test('AC1: skills/sdw-verify provides a manually invoked ad-hoc sdw-verify skill', () => {
+  const skill = readRequired(SKILL_MD, 'sdw-verify Tier 1 entrypoint');
+  const block = parseFrontmatter(skill);
+
+  assert.equal(frontmatterValue(block, 'name'), 'sdw-verify', 'frontmatter name must be sdw-verify');
+  const description = frontmatterValue(block, 'description');
+  assert.ok(description && description.length > 0, 'frontmatter description is required');
+  assert.match(description, /ad[- ]?hoc|manual/i, 'description names manual/ad-hoc verification');
+  assert.match(description, /verif/i, 'description names verification');
+  assert.ok(
+    frontmatterList(block, 'invocation_names').includes('sdw-verify'),
+    'invocation_names must include sdw-verify'
+  );
+  assert.match(skill, /^#\s+sdw-verify\b/m, 'SKILL.md must have the sdw-verify title');
+  assert.match(skill, /references\/verify_protocol\.md/, 'SKILL.md must link references/verify_protocol.md');
+
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+  assert.ok(protocol.trim().length > 0, 'verify_protocol.md must not be empty');
+});
+
+test('AC1: sdw-verify is not wired into sdw-run or sdw-batch pipeline steps', () => {
+  readRequired(SKILL_MD, 'sdw-verify Tier 1 entrypoint');
+  readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+
+  for (const pipelineSkill of ['sdw-run', 'sdw-batch']) {
+    const dir = path.join(REPO_ROOT, 'skills', pipelineSkill);
+    for (const file of walkFiles(dir)) {
+      if (!/\.(md|cjs|js|json|txt|ya?ml)$/i.test(file)) continue;
+      const rel = path.relative(REPO_ROOT, file).split(path.sep).join('/');
+      const text = fs.readFileSync(file, 'utf8');
+      assert.doesNotMatch(
+        text,
+        /\bsdw-verify\b/i,
+        `${rel} must not wire sdw-verify into the ${pipelineSkill} automated pipeline`
+      );
+    }
+  }
+});
+
+test('AC2: protocol inspects the current branch against a specification and grounds findings in code, test, or command evidence', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+
+  assert.match(protocol, /specification/i, 'must accept a specification input');
+  assert.match(protocol, /current branch/i, 'must inspect the current branch');
+  assert.match(protocol, /acceptance criteria/i, 'must assess acceptance criteria');
+  assert.match(protocol, /invariants?/i, 'must assess invariants');
+  assert.match(protocol, /edge cases?/i, 'must assess edge cases');
+  assert.match(protocol, /implemented/i, 'must assess whether requirements are implemented');
+  assert.match(protocol, /actually works|working behaviou?r/i, 'must assess whether behavior actually works');
+  assert.match(protocol, /evidence/i, 'findings must carry evidence');
+  assert.match(protocol, /\bcode\b/i, 'evidence names code');
+  assert.match(protocol, /\btests?\b/i, 'evidence names tests');
+  assert.match(protocol, /\bcommands?\b/i, 'evidence names commands');
+  assert.match(protocol, /findings?/i, 'must report findings');
+});
+
+test('Negative: protocol requires a readable specification input and executes no probes without one', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+
+  const missingSpec = /(?:without|missing|unreadable|absent|no)\s+(?:a\s+)?(?:readable\s+)?specification/i;
+  assert.match(protocol, missingSpec, 'must handle a missing or unreadable specification input');
+  assert.match(
+    protocol,
+    /(?:fail|error|refus|abort|stop)[^.\n]*(?:clear|message|error)|clear[^.\n]*(?:message|error)/i,
+    'missing specification input must fail with a clear message'
+  );
+  assert.match(
+    protocol,
+    /(?:execute|run|perform)s?\s+no\s+probes|(?:no|zero)\s+probes[^.\n]*(?:run|executed|performed)|probes?[^.\n]*(?:must not|never|are not)[^.\n]*(?:run|executed|performed)/i,
+    'missing specification input must execute no probes'
+  );
+});
+
+test('AC3: protocol keeps specification, branch, registry, and git history read-only', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+  const readOnlyCue = /read[- ]?only|without modifying|must not modify|do not modify|never modify|not modify|unchanged|untouched|never change/i;
+  assert.match(protocol, readOnlyCue, 'protocol must state the read-only constraint');
+
+  const readOnlyText = protocol
+    .split(/\r?\n/)
+    .filter((line) => readOnlyCue.test(line))
+    .join('\n');
+
+  for (const surface of ['specification', 'branch', 'registry', 'git history']) {
+    assert.match(
+      readOnlyText,
+      new RegExp(surface.replace(' ', '\\s+'), 'i'),
+      `read-only constraint must cover ${surface}`
+    );
+  }
+});
+
+test('AC4: protocol generates a fresh adversarial plan per run naming hypotheses, probe areas, checks/experiments, and expected failure signals', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+
+  assert.match(protocol, /fresh/i, 'plan must be fresh for each run');
+  assert.match(protocol, /(?:each|every|per)\s+(?:run|invocation)/i, 'plan regenerates for each run');
+  assert.match(protocol, /dynamic/i, 'plan must be dynamic');
+  assert.match(protocol, /adversarial/i, 'plan must be adversarial');
+  assert.match(
+    protocol,
+    /specification[^.\n]*observed implementation|observed implementation[^.\n]*specification|specification and (?:the )?implementation/i,
+    'plan must derive from the specification and observed implementation'
+  );
+  assert.match(protocol, /hypothes[ei]s/i, 'plan must name hypotheses');
+  assert.match(protocol, /probe areas?/i, 'plan must name probe areas');
+  assert.match(protocol, /experiments?/i, 'plan must name proposed checks or experiments');
+  assert.match(protocol, /expected failure signals?/i, 'plan must name expected failure signals');
+});
+
+test('AC5: protocol presents the plan and waits for explicit approval with approve, adjust, trim, or decline choices', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+
+  assert.match(protocol, /present[^.\n]*plan|show[^.\n]*plan/i, 'must present the generated plan to the user');
+  assert.match(protocol, /explicit[^.\n]*approv/i, 'must require explicit approval');
+  assert.match(protocol, /wait[^.\n]*approv|approv[^.\n]*before/i, 'must wait for approval before probing');
+  assert.match(protocol, /before[^.\n]*probe/i, 'must gate probes behind approval');
+
+  for (const [action, pattern] of [
+    ['approve', /\bapprove(?:d|s)?\b|\bapproval\b/i],
+    ['adjust', /\badjust(?:ment|ed|s)?\b/i],
+    ['trim', /\btrim(?:ming|med|s)?\b/i],
+    ['decline', /\bdeclin(?:e|ed|es|ing)\b/i]
+  ]) {
+    assert.match(protocol, pattern, `must allow the user to ${action} the plan`);
+  }
+});
+
+test('AC6: declining or not explicitly approving the plan executes no probes and reports verification did not run', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+  const declineOrNotApproved = /declin\w*|(?:does|do|did)\s+not\s+(?:explicitly\s+)?approv\w*|not\s+explicitly\s+approv\w*|without\s+(?:explicit\s+)?(?:plan\s+)?approv\w*|no\s+(?:explicit\s+)?(?:plan\s+)?approval|(?:ignor\w*|ambigu\w*)[^\n]*approv\w*/i;
+  const noProbes = /(?:execute|run|perform)s?\s+no\s+probes?|(?:no|zero)\s+probes?(?:\s+(?:are|will\s+be|shall\s+be|must\s+be))?\s*(?:run|executed|performed)|probes?[^\n]*(?:must\s+not|never|are\s+not|not)[^\n]*(?:run|executed|performed)|(?:never|do\s+not|does\s+not|did\s+not|must\s+not|will\s+not|shall\s+not)\s+(?:execute|run|perform)[^\n]*probes?/i;
+  const didNotRun = /verification\s+did\s+not\s+run/i;
+
+  assert.match(protocol, declineOrNotApproved, 'protocol must cover a declined plan or a non-approval reply');
+  assert.match(protocol, noProbes, 'declining or not approving the plan must execute no probes');
+  assert.match(protocol, didNotRun, 'declining or not approving the plan must report "verification did not run"');
+  assert.ok(
+    cuesNear(protocol, declineOrNotApproved, noProbes, 500),
+    'the declined / non-approved path must be linked to executing no probes'
+  );
+  assert.ok(
+    cuesNear(protocol, declineOrNotApproved, didNotRun, 500),
+    'the declined / non-approved path must be linked to reporting "verification did not run"'
+  );
+});
+
+test('AC7: approved probes keep the inspected branch, specification, registry, and git history unchanged and isolate mutating probes in a temporary copy or worktree', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+  const approvedProbes = /approv\w*[^\n]{0,80}probes?|probes?[^\n]{0,80}approv\w*/i;
+  const mutatingProbe = /mutating\s+probes?|probes?[^\n]{0,80}mutat\w*/i;
+  const isolation = /isolat\w*[^\n]{0,80}(?:temp(?:orary)?\s+copy|worktree)|(?:temp(?:orary)?\s+copy|worktree)[^\n]{0,80}isolat\w*/i;
+  const readOnlyCue = /unchanged|untouched|must not modify|never modify|do not modify|without modifying|read[- ]?only|never change|not change|byte-identical/i;
+
+  assert.match(protocol, approvedProbes, 'probe execution must be scoped to approved probes');
+  assert.match(protocol, mutatingProbe, 'protocol must address mutating probes');
+  assert.match(protocol, isolation, 'mutating probes must run only in an isolated temporary copy or worktree');
+  assert.ok(
+    cuesNear(protocol, mutatingProbe, isolation, 400),
+    'the isolation rule must be tied to mutating probes'
+  );
+
+  for (const surface of ['branch', 'specification', 'registry', 'git history']) {
+    const surfacePattern = new RegExp(surface.replace(' ', '\\s+'), 'i');
+    assert.ok(
+      cuesNear(protocol, surfacePattern, readOnlyCue, 300),
+      `approved probes must keep the inspected ${surface} unchanged`
+    );
+  }
+});
+
+test('Negative AC7: a mutating probe without an isolated temporary copy or worktree is refused or isolated before execution and never mutates the inspected branch', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+  const missingIsolation = /(?:without|no|missing|unavailable|lacks?|cannot|unless|if\s+not|not\s+inside)[^\n]{0,160}(?:isolat\w*|temp(?:orary)?\s+copy|worktree)/i;
+  const refusedOrPreIsolated = /(?:refus\w*|reject\w*|block\w*|deny\w*|declin\w*|forbid\w*|(?:must\s+not|never|do\s+not|will\s+not)[^\n]{0,80}(?:run|execute|perform|proceed|start)\s+(?:the\s+)?(?:mutating\s+)?probes?)|isolat\w*[^\n]{0,80}before\s+(?:execution|running)|before\s+execution/i;
+  const branchNeverMutated = /(?:inspected\s+)?branch[^\n]{0,200}(?:unchanged|untouched|byte-identical|never\s+(?:be\s+)?mutat\w*|not\s+(?:be\s+)?mutat\w*|(?:must\s+not|never|do\s+not)[^\n]{0,80}(?:mutat\w*|modif\w*|chang\w*))|(?:never|must\s+not|do\s+not)[^\n]{0,80}(?:mutat\w*|modif\w*|chang\w*)[^\n]{0,80}(?:inspected\s+)?branch/i;
+
+  assert.ok(
+    cuesNear(protocol, /mutating\s+probes?/i, missingIsolation, 600),
+    'protocol must cover a mutating probe requested without an isolated temporary copy or worktree'
+  );
+  assert.ok(
+    cuesNear(protocol, /mutating\s+probes?/i, refusedOrPreIsolated, 600) ||
+      cuesNear(protocol, missingIsolation, refusedOrPreIsolated, 400),
+    'a mutating probe without isolation must be refused or isolated before execution'
+  );
+  assert.match(protocol, branchNeverMutated, 'the inspected branch must never be mutated by probes');
+});
+
+test('AC8: report includes confirmed findings, unverified items, quality or adversarial observations, and suggested follow-up fixes or specifications while separating evidence from uncertainty', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+
+  assert.match(protocol, /report(?:ing)?/i, 'protocol must produce a report');
+  assert.match(protocol, /confirmed\s+findings?/i, 'report must include confirmed findings');
+  assert.match(
+    protocol,
+    /unverified[^\n]{0,60}(?:items?|findings?|observations?)|(?:items?|findings?|observations?)[^\n]{0,60}unverified/i,
+    'report must include unverified items'
+  );
+  assert.match(
+    protocol,
+    /(?:quality|adversarial)[^\n]{0,80}observations?|observations?[^\n]{0,80}(?:quality|adversarial)/i,
+    'report must include quality or adversarial observations'
+  );
+  assert.match(
+    protocol,
+    /(?:suggest\w*|propos\w*)[^\n]{0,100}follow[- ]?up[^\n]{0,100}(?:fix(?:es)?|specifications?)|follow[- ]?up[^\n]{0,100}(?:fix(?:es)?|specifications?)[^\n]{0,100}(?:suggest\w*|propos\w*)/i,
+    'report must include suggested follow-up fixes or specifications'
+  );
+  assert.match(protocol, /evidence[- ]backed|backed\s+by\s+evidence|grounded\s+in\s+(?:concrete\s+)?evidence/i, 'report must tie confirmed findings to evidence');
+  assert.match(protocol, /uncertain(?:ty)?/i, 'report must identify uncertainty');
+
+  const separatesEvidenceFromUncertainty = [
+    /(?:confirmed\s+findings?|evidence[- ]backed)[^\n]{0,160}(?:\bfrom\b|\bvs\.?\b|\bversus\b|\bseparat\w*|\bdistinguish\w*|\bunlike\b|\bnot\b)[^\n]{0,160}(?:unverified|uncertain)/i,
+    /(?:unverified|uncertain(?:ty)?)[^\n]{0,160}(?:\bfrom\b|\bvs\.?\b|\bversus\b|\bseparat\w*|\bdistinguish\w*|\bunlike\b|\bnot\b)[^\n]{0,160}(?:confirmed\s+findings?|evidence[- ]backed)/i,
+    /(?:unverified|uncertain(?:ty)?)[^\n]{0,160}(?:never|must\s+not|not)[^\n]{0,160}(?:silently\s+)?(?:convert\w*|treat\w*|report\w*|present\w*)[^\n]{0,160}(?:confirmed|evidence[- ]backed|a\s+pass|pass)/i,
+    /unverified[^\n]{0,160}(?:not\s+evidence|not\s+confirmed|no\s+evidence|uncertain)/i,
+    /evidence[- ]backed[^\n]{0,80}only/i
+  ];
+  assert.ok(
+    separatesEvidenceFromUncertainty.some((pattern) => pattern.test(protocol)),
+    'report must clearly separate evidence-backed confirmed findings from uncertainty / unverified items'
+  );
+});
+
+test('Negative AC8: errored, timed-out, or inconclusive probes are reported as unverified or evidence-backed findings, never silently converted into a pass', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+  const probeFailure = /(?:probes?|checks?|experiments?)[^\n]{0,160}(?:error\w*|fail\w*|time[sd]?\s*out|timeout|inconclusive|indeterminate)|(?:error\w*|fail\w*|time[sd]?\s*out|timeout|inconclusive|indeterminate)[^\n]{0,160}(?:probes?|checks?|experiments?)/i;
+  const unverifiedOrFinding = /unverified[^\n]{0,100}(?:items?|findings?|observations?)|confirmed\s+findings?|evidence[- ]backed/i;
+
+  assert.match(protocol, probeFailure, 'protocol must address probes that error, time out, or yield inconclusive output');
+  assert.ok(
+    cuesNear(protocol, probeFailure, unverifiedOrFinding, 500),
+    'failed or inconclusive probes must be reported as unverified items or evidence-backed findings'
+  );
+  assert.match(
+    protocol,
+    /(?:never|must\s+not|do\s+not|not)[^\n]{0,120}(?:silently\s+)?(?:convert\w*|treat\w*|report\w*|present\w*)[^\n]{0,120}(?:a\s+)?pass|(?:never|must\s+not|do\s+not|not)[^\n]{0,120}(?:a\s+)?pass[^\n]{0,120}(?:convert|treat|report|present)/i,
+    'failed or inconclusive probes must never be silently converted into a pass'
+  );
+});
+
+test('AC9: when reporting completes, the skill interactively asks which findings to convert and requires an explicit per-finding choice between an SCM issue and a local specification through sdw-spec', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+  const reportComplete = /(?:after|once|when)\s+(?:the\s+)?report(?:ing)?\s+(?:completes?|is\s+complete|finishes?|ends?)|after\s+(?:the\s+)?report(?:ing)?\b/i;
+  const interactive = /interactiv\w*/i;
+  const asksWhichFindings = /(?:ask\w*|prompt\w*|question\w*)[^\n]{0,120}which\s+findings?|which\s+findings?[^\n]{0,120}(?:convert|route|turn\s+into|create)/i;
+  const perFinding = /per[- ]finding|(?:each|every)\s+finding[^\n]{0,80}(?:choice|choose|chooses|choosing|chosen|select\w*|pick)|(?:for|on)\s+each\s+finding/i;
+  const scmIssue = /\bSCM\s+issue\b/i;
+  const localSpec = /local\s+specification/i;
+  const sdwSpec = /\bsdw-spec\b/i;
+
+  assert.match(protocol, reportComplete, 'follow-up triage must start after reporting completes');
+  assert.match(protocol, interactive, 'follow-up triage must be interactive');
+  assert.match(protocol, asksWhichFindings, 'must ask the user which findings to convert');
+  assert.match(protocol, perFinding, 'must require a per-finding choice');
+  assert.match(protocol, scmIssue, 'must offer an SCM issue');
+  assert.match(protocol, localSpec, 'must offer a local specification');
+  assert.match(protocol, sdwSpec, 'local specifications must be authored through sdw-spec');
+  assert.ok(
+    cuesNear(protocol, /per[- ]finding|(?:each|every)\s+finding/i, /\bexplicit\w*/i, 300),
+    'the per-finding choice must be explicit'
+  );
+  assert.ok(
+    cuesNear(protocol, scmIssue, localSpec, 400) || cuesNear(protocol, localSpec, scmIssue, 400),
+    'SCM issue and local specification must be offered as alternatives'
+  );
+  assert.ok(
+    cuesNear(protocol, localSpec, sdwSpec, 400),
+    'local specification creation must reference sdw-spec'
+  );
+  assert.ok(
+    cuesNear(protocol, interactive, /which\s+findings?|per[- ]finding/i, 400),
+    'the interactive prompt must ask which findings to convert'
+  );
+});
+
+test('Negative AC9: without an explicit per-finding choice no finding is converted or routed automatically', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+  assert.match(
+    protocol,
+    /only\s+after\s+(?:the\s+)?user\s+(?:chooses?|selects?|approves?|confirms?)|(?:creates?|produces?|authors?)\s+(?:nothing|no)\b[^\n]{0,80}automatic|nothing\s+(?:is\s+)?(?:created|converted|authored|filed)\s+automatically|never\s+(?:creates?|converts?|files?|authors?|routes?)[^\n]{0,80}automatic|no\s+(?:finding|item|conversion)[^\n]{0,120}(?:without|until)[^\n]{0,120}(?:explicit|choice|choose|selected)/i,
+    'follow-up conversion must wait for the user choice and never happen automatically'
+  );
+});
+
+test('AC10: selecting no findings or choosing to create nothing creates no SCM issue, local specification, commit, push, or pull request', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+  const noSelection = /selects?\s+no\s+findings?|chooses?\s+to\s+create\s+nothing|selects?\s+none|chooses?\s+none/i;
+
+  assert.match(protocol, noSelection, 'protocol must cover selecting no findings or choosing to create nothing');
+  for (const [label, pattern] of [
+    ['an SCM issue', /\bno\s+SCM\s+issue\b/i],
+    ['a local specification', /\bno\s+local\s+specification\b/i],
+    ['a commit', /\bno\s+commit\b/i],
+    ['a push', /\bno\s+push\b/i],
+    ['a pull request', /\bno\s+pull\s+request\b/i]
+  ]) {
+    assert.ok(
+      cuesNear(protocol, noSelection, pattern, 600),
+      `selecting no findings or choosing to create nothing must create ${label}`
+    );
+  }
+  assert.match(
+    protocol,
+    /never\s+create[\s\S]{0,160}automatically/i,
+    'protocol must never create SCM issues, specifications, commits, pushes, or pull requests automatically'
+  );
+});
+
+test('AC11: sdw-verify relies on LLM reasoning and context management with no deterministic probe scripts, rigid report schema, CLI exit-code contract, or network credential dependency', () => {
+  const protocol = readRequired(PROTOCOL_MD, 'sdw-verify verification protocol');
+  const skill = readRequired(SKILL_MD, 'sdw-verify Tier 1 entrypoint');
+
+  const contractParagraph = protocol
+    .split(/\r?\n\r?\n/)
+    .find((paragraph) => /deterministic\s+probe\s+scripts?/i.test(paragraph));
+  assert.ok(contractParagraph, 'protocol must explicitly disclaim mandatory deterministic probe scripts');
+  assert.match(contractParagraph, /\b(?:no|without|never|not)\b/i, 'the deterministic probe script disclaimer must carry a negation');
+  for (const [label, pattern] of [
+    ['rigid report schema', /rigid\s+(?:JSON\s+)?report\s+schema/i],
+    ['CLI exit-code contract', /CLI\s+exit[- ]code\s+contract/i],
+    ['network credential dependency', /network\s+credential\s+dependency/i]
+  ]) {
+    assert.match(contractParagraph, pattern, `protocol must disclaim a ${label}`);
+  }
+  assert.match(protocol, /LLM[- ]driven|LLM\s+reasoning/i, 'skill must rely on LLM reasoning in a normal agent session');
+  assert.match(protocol, /context[- ]heavy|context[- ]management|context\s+management/i, 'skill must rely on context management');
+
+  const scriptsDir = path.join(SKILL_DIR, 'scripts');
+  assert.ok(
+    fs.existsSync(scriptsDir) && fs.statSync(scriptsDir).isDirectory(),
+    'sdw-verify must ship a Tier 3 scripts/ directory placeholder'
+  );
+  const executableScripts = walkFiles(scriptsDir).filter((file) =>
+    /\.(?:c?js|mjs|sh|ps1|py)$/i.test(file) || (fs.statSync(file).mode & 0o111) !== 0
+  );
+  assert.deepEqual(
+    executableScripts.map((file) => path.relative(REPO_ROOT, file).split(path.sep).join('/')),
+    [],
+    'sdw-verify must ship no mandatory deterministic probe script under scripts/'
+  );
+  assert.doesNotMatch(
+    `${skill}\n${protocol}`,
+    /\bscripts\/[A-Za-z0-9_.-]+\.(?:cjs|js|mjs|sh)\b/i,
+    'sdw-verify must not document a CLI script contract under scripts/'
+  );
+});
+
+test('AC12: sdw-verify follows the three-tier standard with a <=120-line SKILL.md that announces load, reads version from package.json, references sdw-rules, and links the protocol', () => {
+  const skill = readRequired(SKILL_MD, 'sdw-verify Tier 1 entrypoint');
+  const block = parseFrontmatter(skill);
+
+  assert.equal(frontmatterValue(block, 'name'), 'sdw-verify', 'SKILL.md frontmatter name must be sdw-verify');
+  assert.ok(frontmatterValue(block, 'description'), 'SKILL.md frontmatter description is required');
+  assert.ok(
+    frontmatterList(block, 'invocation_names').includes('sdw-verify'),
+    'SKILL.md invocation_names must include sdw-verify'
+  );
+  assert.match(skill, /^#\s+sdw-verify\s*$/m, 'SKILL.md must have the sdw-verify title');
+  assert.ok(
+    skill.includes('> When this skill is loaded, output "sdw-verify loaded."'),
+    'SKILL.md must include the sdw-verify load announcement'
+  );
+  assert.match(skill, /read\s+`version`\s+from\s+`package\.json`/i, 'SKILL.md must read its version from package.json');
+  assert.match(skill, /v<version>/, 'SKILL.md must render the version directive as v<version>');
+  assert.doesNotMatch(skill, /\bv\d+\.\d+\.\d+\b/i, 'SKILL.md must not hardcode a version');
+  assert.match(skill, /sdw-rules\/SKILL\.md/, 'SKILL.md must reference sdw-rules');
+  assert.match(skill, /references\/verify_protocol\.md/, 'SKILL.md must link references/verify_protocol.md');
+
+  const lineCount = skill.split(/\r?\n/).length;
+  assert.ok(lineCount <= 120, `Tier 1 SKILL.md must be at most 120 lines, got ${lineCount}`);
+  for (const forbidden of ['AGENTS.md', 'README.md', 'GLOSSARY.md', 'FEATURES.md']) {
+    assert.ok(!skill.includes(forbidden), `SKILL.md must not reference repository-root harness document ${forbidden}`);
+  }
+  assert.ok(fs.existsSync(PROTOCOL_MD), 'Tier 2 references/verify_protocol.md must exist');
+});
+
+test('AC12: sdw-verify ships valid evals/evals.json and Tier 3 scripts placeholder accepted by repository validators', () => {
+  const evalsFile = path.join(SKILL_DIR, 'evals', 'evals.json');
+  const evals = JSON.parse(readRequired(evalsFile, 'sdw-verify eval metadata'));
+
+  assert.equal(evals.skill_name, 'sdw-verify', 'evals.json skill_name must be sdw-verify');
+  assert.ok(Array.isArray(evals.evals) && evals.evals.length >= 2, 'evals.json must declare at least two cases');
+  assert.deepEqual(
+    evals.evals.map((entry) => entry.id),
+    Array.from({ length: evals.evals.length }, (_, index) => index + 1),
+    'eval ids must run consecutively from 1'
+  );
+  for (const entry of evals.evals) {
+    assert.ok(typeof entry.prompt === 'string' && entry.prompt.includes('sdw-verify'), `eval ${entry.id} prompt must include the sdw-verify invocation`);
+    assert.ok(typeof entry.expected_output === 'string' && entry.expected_output.trim().length > 0, `eval ${entry.id} must declare expected_output`);
+    assert.ok(Array.isArray(entry.assertions) && entry.assertions.length >= 3, `eval ${entry.id} must declare at least three assertions`);
+    for (const assertion of entry.assertions) {
+      assert.ok(typeof assertion === 'string' && assertion.trim().length > 0, `eval ${entry.id} assertions must be non-empty strings`);
+    }
+  }
+  const allEvalText = JSON.stringify(evals);
+  assert.match(allEvalText, /approv/i, 'evals must cover the plan approval gate');
+  assert.match(allEvalText, /evidence/i, 'evals must cover evidence-backed reporting');
+  assert.match(allEvalText, /report/i, 'evals must cover reporting');
+  assert.match(allEvalText, /sdw-spec/i, 'evals must cover follow-up routing through sdw-spec');
+  assert.match(
+    allEvalText,
+    /(?:none|no\s+findings?|create\s+nothing|no\s+follow[- ]?ups?|nothing\s+(?:is\s+)?created)/i,
+    'evals must cover choosing no follow-up work'
+  );
+  assert.match(
+    allEvalText,
+    /(?:read[- ]?only|unchanged|without\s+(?:modifying|mutating)|no\s+(?:branch\s+)?(?:mutation|changes|edits)|not\s+mutat)/i,
+    'evals must cover keeping the inspected branch unchanged'
+  );
+
+  const scriptsDir = path.join(SKILL_DIR, 'scripts');
+  assert.ok(fs.existsSync(scriptsDir) && fs.statSync(scriptsDir).isDirectory(), 'Tier 3 scripts/ directory must exist');
+  assert.ok(fs.existsSync(path.join(scriptsDir, '.gitkeep')), 'Tier 3 directory must contain only scripts/.gitkeep');
+
+  const validateRes = runNodeScript(path.join(REPO_ROOT, 'scripts', 'validate_evals.cjs'));
+  assert.equal(
+    validateRes.status,
+    0,
+    `validate_evals.cjs must accept sdw-verify evals (exit ${validateRes.status}): ${validateRes.stdout}${validateRes.stderr}`
+  );
+  assert.match(validateRes.stdout, /Validated 18 eval files across 18 skills/);
+
+  const verifyRes = runNodeScript(path.join(REPO_ROOT, 'scripts', 'verify_skills.cjs'), ['verify']);
+  assert.equal(
+    verifyRes.status,
+    0,
+    `verify_skills.cjs verify must pass for sdw-verify (exit ${verifyRes.status}): ${verifyRes.stdout}${verifyRes.stderr}`
+  );
+  assert.match(verifyRes.stdout, /Audited 18 skill\(s\) under skills\//);
+  assert.match(verifyRes.stdout, /\+ sdw-verify\b/);
+  assert.match(verifyRes.stdout, /18 eval files across 18 skills/);
+  assert.match(verifyRes.stdout, /PASS:/);
+});
+
+test('AC13: sdw-verify is registered in sdw-router and sdw-doctor', () => {
+  const routerScript = path.join(REPO_ROOT, 'skills', 'sdw-router', 'scripts', 'sdw_router.cjs');
+  const explicitRes = runNodeScript(routerScript, [
+    'route',
+    '/sdw-verify .sdw/specs/00378-us-378-feat-sdw-verify-ad-hoc-skill-to.md',
+    '--json'
+  ]);
+  assert.equal(
+    explicitRes.status,
+    0,
+    `sdw-router must route an explicit sdw-verify invocation to the readable skill (exit ${explicitRes.status}): ${explicitRes.stdout}${explicitRes.stderr}`
+  );
+  const explicitRoute = JSON.parse(explicitRes.stdout);
+  assert.equal(explicitRoute.matched, true, 'explicit sdw-verify invocation must match');
+  assert.equal(explicitRoute.targetSkill, 'sdw-verify', 'explicit sdw-verify invocation must route to sdw-verify');
+  assert.ok(!explicitRoute.hasError, `explicit sdw-verify route must not report an error: ${explicitRoute.error || ''}`);
+
+  const intentRes = runNodeScript(routerScript, ['route', 'adversarial verification', '--json']);
+  assert.equal(
+    intentRes.status,
+    0,
+    `sdw-router must route manual verification intent to the readable skill (exit ${intentRes.status}): ${intentRes.stdout}${intentRes.stderr}`
+  );
+  const intentRoute = JSON.parse(intentRes.stdout);
+  assert.equal(intentRoute.targetSkill, 'sdw-verify', 'manual verification intent must route to sdw-verify');
+  assert.ok(!intentRoute.hasError, `manual verification intent route must not report an error: ${intentRoute.error || ''}`);
+
+  const routerSkill = readRequired(path.join(REPO_ROOT, 'skills', 'sdw-router', 'SKILL.md'), 'sdw-router SKILL.md');
+  const routingTable = readRequired(
+    path.join(REPO_ROOT, 'skills', 'sdw-router', 'references', 'routing_table.md'),
+    'sdw-router routing table'
+  );
+  assert.match(routerSkill, /sdw-verify/, 'sdw-router SKILL.md must register sdw-verify');
+  assert.match(routingTable, /\/sdw-verify/, 'sdw-router routing table must name the explicit sdw-verify invocation');
+
+  const doctorScript = path.join(REPO_ROOT, 'skills', 'sdw-doctor', 'scripts', 'sdw_doctor.cjs');
+  const sdwDoctor = require(doctorScript);
+  assert.equal(sdwDoctor.EXPECTED_SKILLS.includes('sdw-verify'), true, 'sdw-doctor EXPECTED_SKILLS must include sdw-verify');
+  assert.equal(sdwDoctor.EXPECTED_SKILLS.length, 18, `sdw-doctor must expect 18 skills, found ${sdwDoctor.EXPECTED_SKILLS.length}`);
+
+  const report = sdwDoctor.runDoctor({ root: REPO_ROOT, homeDir: null });
+  assert.equal(report.presentSkills.includes('sdw-verify'), true, 'sdw-doctor must detect the installed sdw-verify skill');
+  assert.equal(report.presentSkills.length, 18, `sdw-doctor must detect 18 present skills, found ${report.presentSkills.length}`);
+  const skillErrors = report.findings.filter(
+    (entry) => entry.level === 'error' && String(entry.code || '').startsWith('skill-')
+  );
+  assert.deepEqual(
+    skillErrors,
+    [],
+    `sdw-doctor must report zero skill-* errors, got: ${JSON.stringify(skillErrors)}`
+  );
+  const checksDoc = readRequired(path.join(REPO_ROOT, 'skills', 'sdw-doctor', 'references', 'checks.md'), 'sdw-doctor checks.md');
+  assert.match(checksDoc, /sdw-verify/, 'sdw-doctor checks reference must document sdw-verify');
+
+  const doctorRes = runNodeScript(doctorScript, ['check']);
+  assert.equal(
+    doctorRes.status,
+    0,
+    `sdw-doctor check must pass with sdw-verify installed (exit ${doctorRes.status}): ${doctorRes.stdout}${doctorRes.stderr}`
+  );
+  assert.match(doctorRes.stdout, /Skills:\s+18\/18 present/);
+});
+
+test('AC13: sdw-verify is documented in README, FEATURES, GLOSSARY, AGENTS, docs/llms.txt, and docs/index.html with regenerated site data', () => {
+  const manualVerify = /(?:ad[- ]?hoc|manual)[^\n]{0,120}verif|verif[^\n]{0,120}(?:ad[- ]?hoc|manual)/i;
+
+  const readme = readRequired(path.join(REPO_ROOT, 'README.md'), 'README.md');
+  assert.match(readme, /sdw-verify/, 'README.md must document sdw-verify');
+  assert.ok(cuesNear(readme, /sdw-verify/, manualVerify, 600), 'README.md must document manual/ad-hoc verification for sdw-verify');
+  assert.match(readme, /\b18\b[^\n]{0,30}sdw-\*/i, 'README.md must state 18 sdw-* skills');
+  assert.match(readme, /\b19\b[^\n]{0,40}discoverable/i, 'README.md must state 19 discoverable skills');
+  assert.doesNotMatch(readme, /\b17\s+(?:`?sdw-\*`?\s+)?skills\b/i, 'README.md must not keep stale 17-skill counts');
+  assert.match(readme, /--skill sdw-verify\b/, 'README.md install commands must include sdw-verify');
+  assert.match(readme, /\|\s*`sdw-verify`\s*\|/, 'README.md skill table must include an sdw-verify row');
+  assert.match(readme, /(?:├──|└──)\s*sdw-verify\//, 'README.md directory tree must list sdw-verify');
+
+  const features = readRequired(path.join(REPO_ROOT, 'FEATURES.md'), 'FEATURES.md');
+  assert.match(features, /sdw-verify/, 'FEATURES.md must document sdw-verify');
+  assert.ok(cuesNear(features, /sdw-verify/, manualVerify, 800), 'FEATURES.md must document manual/ad-hoc verification for sdw-verify');
+
+  const glossary = readRequired(path.join(REPO_ROOT, 'GLOSSARY.md'), 'GLOSSARY.md');
+  assert.match(glossary, /sdw-verify/, 'GLOSSARY.md must define sdw-verify vocabulary');
+  assert.ok(cuesNear(glossary, /sdw-verify/, manualVerify, 600), 'GLOSSARY.md must define manual/ad-hoc verification for sdw-verify');
+
+  const agents = readRequired(path.join(REPO_ROOT, 'AGENTS.md'), 'AGENTS.md');
+  assert.match(agents, /sdw-verify/, 'AGENTS.md must document the sdw-verify manual route');
+  assert.ok(cuesNear(agents, /sdw-verify/, manualVerify, 600), 'AGENTS.md must document manual/ad-hoc verification routing to sdw-verify');
+
+  const llms = readRequired(path.join(REPO_ROOT, 'docs', 'llms.txt'), 'docs/llms.txt');
+  assert.match(llms, /\b18\b[^\n]{0,30}sdw-\*/i, 'docs/llms.txt must state 18 sdw-* skills');
+  assert.match(llms, /\b19\b[^\n]{0,40}discoverable/i, 'docs/llms.txt must state 19 discoverable skills');
+  assert.match(llms, /\/sdw-verify\b/, 'docs/llms.txt must document the /sdw-verify invocation');
+
+  const index = readRequired(path.join(REPO_ROOT, 'docs', 'index.html'), 'docs/index.html');
+  assert.match(index, /\b18\s+skills/i, 'docs/index.html must show 18 skills');
+  assert.match(index, /\b19\s+discoverable\s+skills/i, 'docs/index.html must show 19 discoverable skills');
+  assert.doesNotMatch(
+    index,
+    /\b17\s+(?:<code>sdw-\*<\/code>\s+|`?sdw-\*`?\s+)?skills\b/i,
+    'docs/index.html must not keep stale 17-skill counts'
+  );
+  assert.match(index, /data-name="sdw-verify"\s+data-group="Quality"/, 'docs/index.html must render the sdw-verify catalog card under Quality');
+  assert.ok(cuesNear(index, /sdw-verify/, manualVerify, 600), 'docs/index.html must describe manual/ad-hoc verification for sdw-verify');
+
+  const islandMatch = index.match(/<script[^>]*type=["']application\/json["'][^>]*\bid=["']skills-data["'][^>]*>([\s\S]*?)<\/script>/i)
+    || index.match(/<script[^>]*\bid=["']skills-data["'][^>]*>([\s\S]*?)<\/script>/i);
+  assert.ok(islandMatch, 'docs/index.html must contain the skills-data island');
+  const island = JSON.parse(islandMatch[1]);
+  assert.equal(Object.keys(island).length, 18, `skills-data island must embed 18 skills, found ${Object.keys(island).length}`);
+  const skill = readRequired(SKILL_MD, 'sdw-verify Tier 1 entrypoint');
+  assert.equal(island['sdw-verify'], skill, 'skills-data island must embed skills/sdw-verify/SKILL.md verbatim');
+
+  const buildSite = readRequired(path.join(REPO_ROOT, 'scripts', 'build-site.cjs'), 'scripts/build-site.cjs');
+  assert.match(
+    buildSite,
+    /\['Quality',\s*\[[^\]]*'sdw-verify'[^\]]*\]\]/,
+    'scripts/build-site.cjs must place sdw-verify under Quality'
+  );
+});
diff --git a/tests/sdw_yolo.test.cjs b/tests/sdw_yolo.test.cjs
index 4b29839b..7ca45c58 100644
--- a/tests/sdw_yolo.test.cjs
+++ b/tests/sdw_yolo.test.cjs
@@ -782,7 +782,7 @@ test('AC6: sdw_yolo.cjs plan never auto-confirms on affirmative prompt text and
   assert.deepEqual(snapshotTree(workDir), before, 'AC6 adversarial sequence must perform zero disk writes');
 });
 
-test('AC7: sdw-rules doctor and verify_skills.cjs verify pass for 17 sdw-* skills including sdw-yolo', () => {
+test('AC7: sdw-rules doctor and verify_skills.cjs verify pass for 18 sdw-* skills including sdw-yolo', () => {
   const rulesScript = path.join(REPO_ROOT, 'skills', 'sdw-rules', 'scripts', 'sdw_rules.cjs');
   const verifyScript = path.join(REPO_ROOT, 'scripts', 'verify_skills.cjs');
 
@@ -792,7 +792,7 @@ test('AC7: sdw-rules doctor and verify_skills.cjs verify pass for 17 sdw-* skill
     env: cleanEnv()
   });
   assert.equal(rulesRes.status, 0, `sdw-rules doctor failed (${rulesRes.status}): ${rulesRes.stdout}${rulesRes.stderr}`);
-  assert.match(rulesRes.stdout, /17 skills verified with 0 violations/);
+  assert.match(rulesRes.stdout, /18 skills verified with 0 violations/);
 
   const verifyRes = spawnSync(process.execPath, [verifyScript, 'verify'], {
     cwd: REPO_ROOT,
@@ -800,13 +800,13 @@ test('AC7: sdw-rules doctor and verify_skills.cjs verify pass for 17 sdw-* skill
     env: cleanEnv()
   });
   assert.equal(verifyRes.status, 0, `verify_skills.cjs verify failed (${verifyRes.status}): ${verifyRes.stdout}${verifyRes.stderr}`);
-  assert.match(verifyRes.stdout, /Audited 17 skill\(s\) under skills\//);
+  assert.match(verifyRes.stdout, /Audited 18 skill\(s\) under skills\//);
   assert.match(verifyRes.stdout, /\+ sdw-yolo\b/);
-  assert.match(verifyRes.stdout, /17 eval files across 17 skills/);
+  assert.match(verifyRes.stdout, /18 eval files across 18 skills/);
   assert.match(verifyRes.stdout, /PASS:/);
 });
 
-test('AC7: sdw-doctor expects and detects all 17 sdw-* skills including sdw-yolo with zero skill errors', () => {
+test('AC7: sdw-doctor expects and detects all 18 sdw-* skills including sdw-yolo with zero skill errors', () => {
   const sdwDoctorPath = path.join(REPO_ROOT, 'skills', 'sdw-doctor', 'scripts', 'sdw_doctor.cjs');
   const sdwDoctor = require(sdwDoctorPath);
 
@@ -817,13 +817,13 @@ test('AC7: sdw-doctor expects and detects all 17 sdw-* skills including sdw-yolo
   );
   assert.equal(
     sdwDoctor.EXPECTED_SKILLS.length,
-    17,
-    `sdw_doctor.cjs EXPECTED_SKILLS must declare 17 skills, found ${sdwDoctor.EXPECTED_SKILLS.length}`
+    18,
+    `sdw_doctor.cjs EXPECTED_SKILLS must declare 18 skills, found ${sdwDoctor.EXPECTED_SKILLS.length}`
   );
 
   const report = sdwDoctor.runDoctor({ root: REPO_ROOT, homeDir: null });
-  assert.equal(report.expectedSkills.length, 17);
-  assert.equal(report.presentSkills.length, 17);
+  assert.equal(report.expectedSkills.length, 18);
+  assert.equal(report.presentSkills.length, 18);
   assert.equal(report.presentSkills.includes('sdw-yolo'), true);
   const skillErrors = report.findings.filter((entry) => entry.level === 'error' && String(entry.code || '').startsWith('skill-'));
   assert.deepEqual(skillErrors, [], `expected zero skill-* error findings, got: ${JSON.stringify(skillErrors)}`);
@@ -835,12 +835,12 @@ test('AC7: sdw-doctor expects and detects all 17 sdw-* skills including sdw-yolo
   });
   assert.match(
     cliRes.stdout,
-    /Skills:\s+17\/17 present/,
-    `sdw-doctor check must report 17/17 skills present, got:\n${cliRes.stdout.slice(0, 600)}`
+    /Skills:\s+18\/18 present/,
+    `sdw-doctor check must report 18/18 skills present, got:\n${cliRes.stdout.slice(0, 600)}`
   );
 });
 
-test('AC7: regenerated docs/index.html and build-site.cjs cover 17 sdw-* skills (18 product-discoverable including ws-memo; repo-local extras excluded)', () => {
+test('AC7: regenerated docs/index.html and build-site.cjs cover 18 sdw-* skills (19 product-discoverable including ws-memo; repo-local extras excluded)', () => {
   const skillsRoot = path.join(REPO_ROOT, 'skills');
   const sdwSkills = fs.readdirSync(skillsRoot, { withFileTypes: true })
     .filter((entry) => entry.isDirectory() && entry.name.startsWith('sdw-') && fs.existsSync(path.join(skillsRoot, entry.name, 'SKILL.md')))
@@ -855,10 +855,10 @@ test('AC7: regenerated docs/index.html and build-site.cjs cover 17 sdw-* skills
     : [];
   const discoverable = [...new Set([...sdwSkills, ...localSkills.filter((name) => name === 'ws-memo')])].sort();
 
-  assert.equal(sdwSkills.length, 17, `expected 17 sdw-* skills under skills/, found ${sdwSkills.length}: ${sdwSkills.join(', ')}`);
+  assert.equal(sdwSkills.length, 18, `expected 18 sdw-* skills under skills/, found ${sdwSkills.length}: ${sdwSkills.join(', ')}`);
   assert.equal(sdwSkills.includes('sdw-yolo'), true);
-  assert.equal(discoverable.includes('ws-memo'), true, 'ws-memo must be discoverable alongside the 17 sdw-* skills');
-  assert.equal(discoverable.length, 18, `expected 18 product-discoverable skills including ws-memo, found ${discoverable.length}: ${discoverable.join(', ')}`);
+  assert.equal(discoverable.includes('ws-memo'), true, 'ws-memo must be discoverable alongside the 18 sdw-* skills');
+  assert.equal(discoverable.length, 19, `expected 19 product-discoverable skills including ws-memo, found ${discoverable.length}: ${discoverable.join(', ')}`);
   assert.equal(localSkills.includes('sdw-release'), true, 'repo-local sdw-release skill remains present outside the shipped product catalog');
 
   const buildSiteSrc = fs.readFileSync(path.join(REPO_ROOT, 'scripts', 'build-site.cjs'), 'utf8');
@@ -869,13 +869,15 @@ test('AC7: regenerated docs/index.html and build-site.cjs cover 17 sdw-* skills
   );
 
   const indexHtml = fs.readFileSync(path.join(REPO_ROOT, 'docs', 'index.html'), 'utf8');
-  assert.match(indexHtml, /17\s+skills/i);
-  assert.match(indexHtml, /18\s+discoverable skills/i);
+  assert.match(indexHtml, /18\s+skills/i);
+  assert.match(indexHtml, /19\s+discoverable skills/i);
   assert.match(indexHtml, /ws-memo/);
   assert.match(indexHtml, /data-name="sdw-yolo"\s+data-group="Orchestration"/);
+  assert.match(indexHtml, /data-name="sdw-verify"\s+data-group="Quality"/);
   const island = parseSkillsDataIsland(indexHtml);
-  assert.equal(Object.keys(island).length, 17);
+  assert.equal(Object.keys(island).length, 18);
   assert.equal(Object.hasOwn(island, 'sdw-yolo'), true);
+  assert.equal(Object.hasOwn(island, 'sdw-verify'), true);
 });
 
 test('CR-001 regression: leading sdw-yolo punctuation and @skills/@.agents prefixes route and strip consistently', (t) => {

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
Assess these dimensions for this subset only.

## Output contract
Reply with JSON only, no prose around it, written to the subset verdict file:
```json
{
  "score": 0,
  "verdicts": [
    { "id": "AC13", "verdict": "verified", "evidence": "path/to/file:line" }
  ],
  "qualitativeFindings": {
    "quality": "assessment of code quality and correctness",
    "simplicity": "YAGNI compliance assessment",
    "performance": "efficiency assessment"
  },
  "notes": "split-judge subset docs2: ..."
}
```

## Rules
- `score` is an integer from 0 to 10 and must equal round(verified criteria in this subset / 1 supplied criteria * 10); the host derives the merged score from the merged verdicts.
- One entry per supplied criterion: every supplied criterion above appears exactly once in `verdicts`, with `verdict` set to `verified` or `failed`; judge no criterion outside this subset.
- `evidence` is a non-empty string citing a file path visible in the subset diff; when failing, state the missing behaviour instead.
- `qualitativeFindings` is required: an object of dimension assessments for this subset.
- `notes` must state that this is a split-judge subset (docs2) and judge each criterion supplied exactly once from the diff supplied.
- Never assume work that is not visible in the subset diff, and never verify a criterion from hunks outside the subset diff supplied to you.
- This subset diff was carved from the uncapped full diff, never from the capped `step-5-judge.diff.txt`; if a criterion's behaviour is not visible in it, mark that criterion `failed` instead of verifying it.
- Do not merge subset verdicts yourself: merging is host work, not judge work.
- No criterion may be host-judged: do not defer any supplied criterion to the host.
