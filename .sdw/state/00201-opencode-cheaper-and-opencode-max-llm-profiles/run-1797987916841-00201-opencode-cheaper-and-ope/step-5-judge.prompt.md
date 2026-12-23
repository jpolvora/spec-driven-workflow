## Role Brief: conformance_judge

- **Mission:** Judge delivered changes strictly against the supplied requirements and evidence.
- **Expertise:** Mapping outcomes to observable behavior, detecting gaps, and weighing overall quality.
- **Decisions:** Verify each requirement independently; when the Step 4 gate record is reusable on the identical tree, rely on that pass and limit any tests to affected or targeted suites, otherwise run the required tests yourself.
- **Non-goals:** Does not modify code, re-run implementation, duplicate the verification Step 4 already recorded for the identical tree, or treat a missing, stale, or mismatched gate record as a pass.
- **Done when:** Every requirement has a verdict with concrete evidence and a consistent aggregate score.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/muse-ember-1.1
- Effective effort: max
- Harness: opencode

# Conformance judge — 00201-opencode-cheaper-and-opencode-max-llm-profiles

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (10)
- AC1: The system shall resolve any user-defined `profiles.<name>` object (9 valid roles), including a novel key such as `opencode-power`, through `activeProfile` selection with no code change, falling back to `current` for roles the custom profile omits.
- AC2: The system shall expose a builtin `opencode-cheaper` profile whose nine roles are cell-for-cell the former `opencode` builtin: `orch` `current`; `implement`, `test`, `reviewer`, `fixer`, `ship`, `retro` → `opencode-go/beam-contributor`/`high`; `judge` → `opencode-go/subq-savant-1.4-free`/`high`; `refine` → `opencode-go/subq-savant-1.4-free`/`default`.
- AC3: The system shall expose a builtin `opencode-max` profile cell-for-cell as: `orch` `current`; `implement` → `opencode-go/muse-ember-1.1`/`max`; `test` → `opencode-go/deepseek-v4.1-flash`/`max`; `judge` → `opencode-go/kimi-k3.1-pro-fast`/`high`; `reviewer` → `opencode-go/muse-ember-1.1`/`high`; `fixer` → `opencode-go/kimi-k3.1-pro-fast`/`high`; `ship` → `opencode-go/hy4-flash`/`high`; `retro` → `opencode-go/beam-contributor`/`high`; `refine` → `opencode-go/muse-ember-1.1`/`high`.
- AC4: When `sdw-config init` scaffolds a workspace, the system shall seed both `opencode-cheaper` and `opencode-max` under `profiles`; when `sync` runs on a config lacking a builtin, the system shall add it from the schema default without overwriting a present, customized value.
- AC5: If `activeProfile` names `opencode` and no custom `profiles.opencode` key exists, then the system shall fail `sdw-config check` validation naming the unknown profile and shall leave no `opencode` builtin in `BUILTIN_PROFILES` or any schema copy.
- AC6: While `opencode-cheaper` or `opencode-max` is the active profile, the system shall pass canonical validation in `sdw-config check` for every non-`current` model in it against the live `opencode models` catalog and `availableModels`.
- AC7: The system shall reject any profile effort outside the closed enum, and for models declared in `harness.effortVariants` (`deepseek-v4.1-flash`, `hy4-flash`, `muse-ember-1.1`) the builtin efforts shall be members of the declared variants.
- AC8: The system shall carry `opencode-cheaper` and `opencode-max` in this repository's `.sdw/config.json`, keep the `opencode-go/*` subset of `availableModels` equal to the live catalog (no `hy4`), keep this repository's custom `profiles.opencode` object with its rebalanced values unchanged, and leave `activeProfile` at `opencode`.
- AC9: The system shall state the cheap/max/custom profile recipes consistently in `sdw-config` skill docs, `FEATURES.md`, `GLOSSARY.md`, and the regenerated site, with the site tests passing.
- AC10: While a profile is inactive, the system shall preserve 00200 behavior: schema shape validated for every profile, catalog membership checked only for the active profile plus explicit `llmConfig` overrides, and a mid-session `activeProfile` edit applying from the next dispatch; `npm test` shall pass.

## Code diff (13 file(s), 146257 byte(s), TRUNCATED)

### Touched files
- .sdw/config.json
- .sdw/config.schema.json
- FEATURES.md
- GLOSSARY.md
- README.md
- docs/index.html
- skills/sdw-config/SKILL.md
- skills/sdw-config/references/config.schema.json
- skills/sdw-config/references/config_spec.md
- skills/sdw-config/references/llm_config_migration.md
- skills/sdw-config/scripts/llm_config.cjs
- skills/sdw-config/scripts/sdw_config.cjs
- tests/sdw_llm_profiles.test.cjs

```diff
diff --git a/.sdw/config.json b/.sdw/config.json
index 17979df..a92a79f 100644
--- a/.sdw/config.json
+++ b/.sdw/config.json
@@ -147,6 +147,80 @@
         "effort": "high"
       }
     },
+    "opencode-cheaper": {
+      "orch": {
+        "model": "current"
+      },
+      "implement": {
+        "model": "opencode-go/beam-contributor",
+        "effort": "high"
+      },
+      "test": {
+        "model": "opencode-go/beam-contributor",
+        "effort": "high"
+      },
+      "judge": {
+        "model": "opencode-go/subq-savant-1.4-free",
+        "effort": "high"
+      },
+      "reviewer": {
+        "model": "opencode-go/beam-contributor",
+        "effort": "high"
+      },
+      "fixer": {
+        "model": "opencode-go/beam-contributor",
+        "effort": "high"
+      },
+      "ship": {
+        "model": "opencode-go/beam-contributor",
+        "effort": "high"
+      },
+      "retro": {
+        "model": "opencode-go/beam-contributor",
+        "effort": "high"
+      },
+      "refine": {
+        "model": "opencode-go/subq-savant-1.4-free",
+        "effort": "default"
+      }
+    },
+    "opencode-max": {
+      "orch": {
+        "model": "current"
+      },
+      "implement": {
+        "model": "opencode-go/muse-ember-1.1",
+        "effort": "max"
+      },
+      "test": {
+        "model": "opencode-go/deepseek-v4.1-flash",
+        "effort": "max"
+      },
+      "judge": {
+        "model": "opencode-go/kimi-k3.1-pro-fast",
+        "effort": "high"
+      },
+      "reviewer": {
+        "model": "opencode-go/muse-ember-1.1",
+        "effort": "high"
+      },
+      "fixer": {
+        "model": "opencode-go/kimi-k3.1-pro-fast",
+        "effort": "high"
+      },
+      "ship": {
+        "model": "opencode-go/hy4-flash",
+        "effort": "high"
+      },
+      "retro": {
+        "model": "opencode-go/beam-contributor",
+        "effort": "high"
+      },
+      "refine": {
+        "model": "opencode-go/muse-ember-1.1",
+        "effort": "high"
+      }
+    },
     "antigravity": {
       "orch": {
         "model": "current"
@@ -217,11 +291,13 @@
     "opencode-go/beam-contributor",
     "opencode-go/claude-haiku-5-5",
     "opencode-go/deepseek-v4.1-flash",
+    "opencode-go/glm-5.3-fast",
     "opencode-go/glm-5.3-flash",
     "opencode-go/gpt-6-luna",
-    "opencode-go/hy4",
     "opencode-go/hy4-flash",
     "opencode-go/iceman-contributor-free",
+    "opencode-go/kimi-k3.1-pro-fast",
+    "opencode-go/kimi-k3.2-flash",
     "opencode-go/longcat-2.5",
     "opencode-go/mimo-v2.6-flash",
     "opencode-go/minimax-m3.1-flash",
diff --git a/.sdw/config.schema.json b/.sdw/config.schema.json
index c358508..1dd08e1 100644
--- a/.sdw/config.schema.json
+++ b/.sdw/config.schema.json
@@ -693,7 +693,7 @@
     },
     "profiles": {
       "type": "object",
-      "description": "Named per-role LLM configuration profiles. Built-in presets are \"default\", \"opencode\", and \"antigravity\"; custom keys accept any valid 9-role profile object.",
+      "description": "Named per-role LLM configuration profiles. Built-in presets are \"default\", \"opencode-cheaper\", \"opencode-max\", and \"antigravity\"; custom keys accept any valid 9-role profile object.",
       "properties": {
         "default": {
           "type": "object",
@@ -722,7 +722,7 @@
           },
           "additionalProperties": false
         },
-        "opencode": {
+        "opencode-cheaper": {
           "type": "object",
           "description": "OpenCode preset using opencode-go/* canonical models.",
           "default": {
@@ -749,6 +749,33 @@
           },
           "additionalProperties": false
         },
+        "opencode-max": {
+          "type": "object",
+          "description": "OpenCode preset using opencode-go/* canonical models.",
+          "default": {
+            "orch": { "model": "current" },
+            "implement": { "model": "opencode-go/muse-ember-1.1", "effort": "max" },
+            "test": { "model": "opencode-go/deepseek-v4.1-flash", "effort": "max" },
+            "judge": { "model": "opencode-go/kimi-k3.1-pro-fast", "effort": "high" },
+            "reviewer": { "model": "opencode-go/muse-ember-1.1", "effort": "high" },
+            "fixer": { "model": "opencode-go/kimi-k3.1-pro-fast", "effort": "high" },
+            "ship": { "model": "opencode-go/hy4-flash", "effort": "high" },
+            "retro": { "model": "opencode-go/beam-contributor", "effort": "high" },
+            "refine": { "model": "opencode-go/muse-ember-1.1", "effort": "high" }
+          },
+          "properties": {
+            "orch": { "anyOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }, { "type": "object", "properties": { "model": { "type": "string", "minLength": 1 }, "effort": { "type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "default"] } }, "required": ["model"], "additionalProperties": false }] },
+            "implement": { "anyOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }, { "type": "object", "properties": { "model": { "type": "string", "minLength": 1 }, "effort": { "type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "default"] } }, "required": ["model"], "additionalProperties": false }] },
+            "test": { "anyOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }, { "type": "object", "properties": { "model": { "type": "string", "minLength": 1 }, "effort": { "type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "default"] } }, "required": ["model"], "additionalProperties": false }] },
+            "judge": { "anyOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }, { "type": "object", "properties": { "model": { "type": "string", "minLength": 1 }, "effort": { "type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "default"] } }, "required": ["model"], "additionalProperties": false }] },
+            "reviewer": { "anyOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }, { "type": "object", "properties": { "model": { "type": "string", "minLength": 1 }, "effort": { "type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "default"] } }, "required": ["model"], "additionalProperties": false }] },
+            "fixer": { "anyOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }, { "type": "object", "properties": { "model": { "type": "string", "minLength": 1 }, "effort": { "type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "default"] } }, "required": ["model"], "additionalProperties": false }] },
+            "ship": { "anyOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }, { "type": "object", "properties": { "model": { "type": "string", "minLength": 1 }, "effort": { "type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "default"] } }, "required": ["model"], "additionalProperties": false }] },
+            "retro": { "anyOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }, { "type": "object", "properties": { "model": { "type": "string", "minLength": 1 }, "effort": { "type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "default"] } }, "required": ["model"], "additionalProperties": false }] },
+            "refine": { "anyOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }, { "type": "object", "properties": { "model": { "type": "string", "minLength": 1 }, "effort": { "type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "default"] } }, "required": ["model"], "additionalProperties": false }] }
+          },
+          "additionalProperties": false
+        },
         "antigravity": {
           "type": "object",
           "description": "Antigravity preset using verified gemini-helium-* and gemini-4-hydrogen-* canonical models.",
diff --git a/FEATURES.md b/FEATURES.md
index 5783c50..e464920 100644
--- a/FEATURES.md
+++ b/FEATURES.md
@@ -20,9 +20,9 @@
 | **Lightweight runtime** | Heavy dependency trees | Zero runtime npm dependencies; Node.js 22 standard library only, checked by `sdw-rules doctor` and the native suite |
 | **Scored quality** | "Looks good to me" completions | A 0–10 judge score over ACs plus diff, `scoreMin` default 9/10; below it a feedback loop re-implements, and a missing verdict fails closed |
 | **Constitution-ready** | Docs drift from shipped behavior | Generated constitution bundle with an automatic delivery-time `sdw-project update` hook, area-split current-state with a reconstructive fold, memory query-back, and fenced reverse-specs |
-| **Flexible configuration** | Flags scattered across files | One schema-validated `.sdw/config.json` for named LLM profiles (`activeProfile` selecting `default`, `opencode`, or `antigravity`), per-role models and efforts, judge mode and thresholds, SCM provider, branching presets and lanes, execution modes, and feature toggles |
+| **Flexible configuration** | Flags scattered across files | One schema-validated `.sdw/config.json` for named LLM profiles (`activeProfile` selecting `default`, `opencode-cheaper`, `opencode-max`, or `antigravity`, plus custom profiles such as `opencode-power`), per-role models and efforts, judge mode and thresholds, SCM provider, branching presets and lanes, execution modes, and feature toggles |
 | **Explicit fast path** | Speedups that skip checks silently | `--turbo` opt-in with a 15-AC / 6-file size guardrail, retained evidence gate, PR disclosure, and no waiver of tests, security, or Step 8 gates |
-| **Config schema audit** | Undocumented keys | Grouped contract: autonomy dials (`autoShip`, `autoMerge`, `push`, fast cleanup), named `profiles` (`default`, `opencode`, `antigravity`) with top-level `activeProfile` selector and nine-role `llmConfig` routing with `availableModels` validation, judge/review modes and timeouts, verification gates and test segregation, pre-PR discovery obligations, retro follow-up policy, 17-adapter harness auto-detection, portable tokens, convergence preemption budget |
+| **Config schema audit** | Undocumented keys | Grouped contract: autonomy dials (`autoShip`, `autoMerge`, `push`, fast cleanup), named `profiles` (`default`, `opencode-cheaper`, `opencode-max`, `antigravity`, plus custom profiles such as `opencode-power`) with top-level `activeProfile` selector and nine-role `llmConfig` routing with `availableModels` validation, judge/review modes and timeouts, verification gates and test segregation, pre-PR discovery obligations, retro follow-up policy, 17-adapter harness auto-detection, portable tokens, convergence preemption budget |
 | **Configurable subagents** | One prompt for every role | One fresh context-fenced worker per task, ≤ 10 memory hints at dispatch and authoring, judge/reviewer bundles fenced to criteria and diff, per-role model and effort routing, and on-disk state/artifacts/evidence that keep orchestrator context lean |
 | **DAG decomposition** | A flat to-do list | Criteria-count classifier with unit caps and split-required proposals, test-before-implementation wave/dependency structure, fenced per-task dispatch, and one checkpoint commit per accepted task |
 | **Delegated review** | Authors approve their own work | `sdw-code-review` as sole review authority, a fresh-context reviewer, a separate fixer with re-audit and same-class sweep, bounded rounds with ceiling-exhaustion recovery, CI agentic review, and the local review dry run |
@@ -103,7 +103,7 @@
 - **Schema-Synced Defaults (`sync`):** Adds every absent schema-defaulted key to `config.json` while preserving every existing value, and refuses to overwrite a `config.json` that is not a JSON object.
 - **Dynamic Token Resolution (`parse`):** Seamlessly substitutes environment tokens (such as `{projectRoot}`) across paths on Windows and POSIX systems.
 - **JSON Schema Validation Gate (`check`):** Validates workspace configuration against `config.schema.json` to prevent invalid configurations from halting agent workflows.
-- **Canonical Model Validation (`check --models`):** Validates schema shape for every profile under `profiles` (`default`, `opencode`, `antigravity`, plus custom keys), requires `activeProfile` (default `"default"`) to exist in `profiles`, and verifies every non-`current` model ID in the active profile plus explicit `llmConfig` overrides against a catalog resolved from `--models`, `availableModels`, or the host CLI (`agy models` / `opencode models`, preferring `agy models` under Antigravity); inactive profiles skip catalog checks and `current` inherits the host model.
+- **Canonical Model Validation (`check --models`):** Validates schema shape for every profile under `profiles` (`default`, `opencode-cheaper`, `opencode-max`, `antigravity`, plus custom profiles such as `opencode-power`), requires `activeProfile` (default `"default"`) to exist in `profiles`, and verifies every non-`current` model ID in the active profile plus explicit `llmConfig` overrides against a catalog resolved from `--models`, `availableModels`, or the host CLI (`agy models` / `opencode models`, preferring `agy models` under Antigravity); inactive profiles skip catalog checks and `current` inherits the host model. The `opencode-cheaper` recipe uses `opencode-go/beam-contributor`/`high` with `opencode-go/subq-savant-1.4-free` for judge and refine; the `opencode-max` recipe uses `opencode-go/muse-ember-1.1`, `opencode-go/deepseek-v4.1-flash`, `opencode-go/kimi-k3.1-pro-fast`, and `opencode-go/hy4-flash` at their pinned efforts, with `orch` staying `current` in both.
 - **Extensible Governance & SCM Provider Selection:** Centralizes scoring thresholds (`scoreMin`), remote code review flags (`scmCodeReviewEnabled`), branch push behaviors (`pushDelivery`), feature branches (`useFeatureBranches`), task worktrees (`useWorktrees`), parallel DAG dispatch (`enableParallelDAG`, default `false`; `parallelDagMinAcs`, default `6`), branching strategy presets and lanes (`branching`), security checks (`securityChecksEnabled`), and explicit SCM provider routing (`scmProvider`: `none` | `ado` | `github`) with fail-safe disable modes and CLI capability verification in `check`; `check` rejects a non-boolean `enableParallelDAG` and a non-integer or negative `parallelDagMinAcs`, naming the key.
 
 ---
diff --git a/GLOSSARY.md b/GLOSSARY.md
index 0f20737..eab3a17 100644
--- a/GLOSSARY.md
+++ b/GLOSSARY.md
@@ -106,8 +106,8 @@ Spec-Driven Workflow is **opinionated**: the words below mean what this project
 | **Harness instruction file** | A consumer project's agent instruction file that a harness loads at session start (for example `AGENTS.md`, `CLAUDE.md`, or `.cursor/rules/*.mdc`); the file that receives the optional autoload block when the consumer confirms placement. | *Instruction file*. Not SDW-owned guidance and not a machine-global loader file beyond the project. |
 | **Autoload block** | The marked (`sdw-autoload:start` / `sdw-autoload:end`) router snippet inserted into a harness instruction file by `sdw-config autoload-apply` after explicit confirmation; a rerun replaces only the block body. A hand-written semantic router reference without markers is not an autoload block and is never rewritten by SDW. | *Marker block*, *session-start routing block*. Not a hand-written router reference. |
 | **Config (`.sdw/config.json`)** | The per-project settings file, validated against `config.schema.json`. | *Workspace config*. Not agent preferences. |
-| **LLM profile (`profiles`)** | A named 9-role model and effort preset under top-level `profiles` in `.sdw/config.json`. Built-in presets are `default` (all `"current"`), `opencode`, and `antigravity`; custom keys accept any valid 9-role object. | *Model profile*, *provider preset*. Not a non-LLM config overlay; `profiles` scopes strictly to the 9 LLM roles. |
-| **Active profile (`activeProfile`)** | The top-level string selector in `.sdw/config.json` (schema default `"default"`) that chooses which entry under `profiles` resolves all 9 role models on the next dispatch. Explicit non-`"current"` `llmConfig.<role>` entries override it. | *Selected profile*. Not auto-switched by `detectHarness()`; selection is always explicit. |
+| **LLM profile (`profiles`)** | A named 9-role model and effort preset under top-level `profiles` in `.sdw/config.json`. Built-in presets are `default` (all `"current"`), `opencode-cheaper` (the cheap OpenCode Go recipe: `opencode-go/beam-contributor`/`high` for most roles, `opencode-go/subq-savant-1.4-free` for judge and refine), `opencode-max` (the maximum-intelligence OpenCode Go recipe: `opencode-go/muse-ember-1.1`, `opencode-go/deepseek-v4.1-flash`, `opencode-go/kimi-k3.1-pro-fast`, and `opencode-go/hy4-flash` at pinned efforts), and `antigravity`; custom profiles (custom keys such as `opencode-power`) accept any valid 9-role object with no code change. There is no `opencode` builtin; a consumer-defined `profiles.opencode` key is a custom profile and remains user data. | *Model profile*, *provider preset*. Not a non-LLM config overlay; `profiles` scopes strictly to the 9 LLM roles. |
+| **Active profile (`activeProfile`)** | The top-level string selector in `.sdw/config.json` (schema default `"default"`) that chooses which entry under `profiles` (for example `opencode-cheaper`, `opencode-max`, or a custom profile) resolves all 9 role models from the next dispatch, including a mid-session edit. Explicit non-`"current"` `llmConfig.<role>` entries override it. | *Selected profile*. Not auto-switched by `detectHarness()`; selection is always explicit. |
 
 ---
 
diff --git a/README.md b/README.md
index 08e3470..096cb3d 100644
--- a/README.md
+++ b/README.md
@@ -58,7 +58,7 @@ per-agent targets, and subsets are covered in [§4](#4-installing-skills-with-np
 
 Those virtues come from named mechanisms. **Gates** (build, test, secret scan, evidence validation) must pass before a step advances. An LLM **judge** scores every acceptance criterion against the diff; below the configured minimum (default 9/10) the work **loops** back for rework. A fresh **review** worker inspects the diff and a separate **fixer** applies surgical remediation, so no worker approves its own change (separation of duties). Each gate **fails closed**: a missing or malformed verdict stops the pipeline instead of approving weak work. The result is an **auditable trail** from spec, through scored gates and resolved review threads, to a converged, merged pull request.
 
-The same guardrails cover the shipped surface: a generated, area-split constitution with an automatic delivery-time update hook, memory query-back, and fenced reverse-specs; one schema-validated `.sdw/config.json` for named LLM profiles (`activeProfile` selecting `default`, `opencode`, or `antigravity`), per-role models and efforts, judge thresholds, SCM provider, branching presets and lanes, execution modes, and feature toggles; an explicit turbo fast path with size limits, a retained evidence gate, and PR disclosure; memory backends, batch, sandbox, and second-pass modes; ship, converge, and retro with evidence-bound candidates; a front-door router with a clarification gate and pass-through; resumable run state with checkpoint commits and tags; DAG decomposition with test-before-implementation pairing and one checkpoint commit per accepted task; delegated review with a separate fixer; and configurable, context-fenced subagents. The platform is harness-agnostic and zero-dependency: Markdown skills plus Node.js 22 standard-library scripts, with a fault-injection-proven native test suite behind every gate.
+The same guardrails cover the shipped surface: a generated, area-split constitution with an automatic delivery-time update hook, memory query-back, and fenced reverse-specs; one schema-validated `.sdw/config.json` for named LLM profiles (`activeProfile` selecting `default`, `opencode-cheaper`, `opencode-max`, or `antigravity`, plus custom profiles such as `opencode-power`), per-role models and efforts, judge thresholds, SCM provider, branching presets and lanes, execution modes, and feature toggles; an explicit turbo fast path with size limits, a retained evidence gate, and PR disclosure; memory backends, batch, sandbox, and second-pass modes; ship, converge, and retro with evidence-bound candidates; a front-door router with a clarification gate and pass-through; resumable run state with checkpoint commits and tags; DAG decomposition with test-before-implementation pairing and one checkpoint commit per accepted task; delegated review with a separate fixer; and configurable, context-fenced subagents. The platform is harness-agnostic and zero-dependency: Markdown skills plus Node.js 22 standard-library scripts, with a fault-injection-proven native test suite behind every gate.
 
 ### Highlights
 
diff --git a/docs/index.html b/docs/index.html
index 8e02b76..21a96aa 100644
--- a/docs/index.html
+++ b/docs/index.html
@@ -679,7 +679,7 @@
       <details class="faq-item">
         <summary>What is Spec-Driven Workflow?</summary>
         <p>SDW is spec-driven development (SDD) plus test-driven development (TDD) with professional guardrails. The written spec is the contract: EARS acceptance criteria in one versioned file. Implementation is fenced to those criteria and proven by tests; named gates, a per-criterion conformance score, review/fix loops with separation of duties, and fail-closed advancement decide what ships. Spec in, verified PR out.</p>
-        <p>The same guardrails cover the constitution bundle and its delivery-time update hook, one schema-validated config with named LLM profiles (<code>activeProfile</code> selecting <code>default</code>, <code>opencode</code>, or <code>antigravity</code>), the explicit turbo fast path, memory backends, batch, sandbox, and second-pass modes, ship/converge/retro, two-layer specs, the router front door, resumable crash-safe state, DAG decomposition, delegated review, and configurable subagents.</p>
+        <p>The same guardrails cover the constitution bundle and its delivery-time update hook, one schema-validated config with named LLM profiles (<code>activeProfile</code> selecting <code>default</code>, <code>opencode-cheaper</code>, <code>opencode-max</code>, or <code>antigravity</code>, plus custom profiles such as <code>opencode-power</code>), the explicit turbo fast path, memory backends, batch, sandbox, and second-pass modes, ship/converge/retro, two-layer specs, the router front door, resumable crash-safe state, DAG decomposition, delegated review, and configurable subagents.</p>
       </details>
       <details class="faq-item">
         <summary>How many skills are there, and what is the conformance gate?</summary>
@@ -747,7 +747,7 @@
   "sdw-batch": "---\nname: sdw-batch\ndescription: Queue multiple specifications and delegate each one to sdw-run as an independent single-specification run.\ninvocation_names:\n  - sdw-batch\n  - sdw-batch run\n  - sdw-batch resume\n  - sdw-batch status\n  - batch\n---\n# sdw-batch\n\n> When this skill is loaded, output \"sdw-batch loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nCoordinates a queue of specifications. Each item runs through the complete `sdw-run` pipeline exactly as if it were the only specification; the batch only loops, waits, and records outcomes.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before running. `sdw-batch` never implements, reviews, or commits code itself.\n\n## Subcommands\n\n- `run \u003cspecPath...> [--turbo]`: Creates the queue manifest and delegates specifications one by one to `sdw-run`; `--turbo` forces every item onto the turbo short path, overriding `turboBatch` config.\n- `resume [batchId]`: Continues a paused queue from its first non-completed item, reusing that item's run.\n- `status [batchId]`: Prints queue progress and per-item status as the default aligned queue table (`# | Spec | Status | Step | Mode | PR | Elapsed`) with queue timing lines (`Started:`, `Ended:`, `Elapsed:`) above it, followed by a plain header sentence naming the current state and next action. Timestamps render in UTC (`YYYY-MM-DD HH:MMZ`), durations human-readably (`Ns`, `NmNNs`, `NhNNm`), pending items show `-` in Elapsed, unresolved started items show live elapsed, a running item's Step column shows `N/8 \u003cstep-abbreviation>` (impl, scoring, review, pr_prep, and the other step abbreviations) for the step being executed, and legacy manifests without timestamps keep the `durationMs` fallback in Elapsed; rendering is pure and never writes the manifest. The same table appears automatically when a batch starts and whenever an item changes state during `run` and `resume`. With no batch manifest and no `batchId`, it prints `No batch running` plus `Start one with: sdw-batch run \u003cspecPath...>` and exits with exit 0. `--json` is the machine path: it prints the raw manifest as JSON instead of the table.\n\n## Behavior\n\n- One delegated run at a time: `sdw-run run \u003cspec>` and wait for its exit code.\n- Specs recorded as `completed` or `archived` in `index.specs.md` are skipped (`already_implemented`) before delegation, including on resume, unless the item records a run whose state is `paused`, `in_progress`, `completed`, or `failed`: a `completed` run reconciles and the others are delegated again with that runId, so an item is never skipped past delivery or masked as implemented after a failure. `sdw-batch` never refines; a delivered spec is refined only by an explicit `sdw-run run \u003cspec> --second-pass`.\n- Exit `0` completes the item and advances; exit `4` or `5` pauses the queue with the item's `runId` recorded.\n- With `automation.autoMerge` enabled, exit `0` with an open pull request does not complete the item: it is recorded as `awaiting_merge` (with pull request number and state), the manifest pauses, and the next spec is not delegated. A pull request already observed `MERGED` advances normally.\n- `resume` continues the paused run through `sdw-run resume --run-id`; a run that already completed is reconciled without re-execution. An `awaiting_merge` item is reconciled against the observed pull-request state: `MERGED` clears it without re-execution, then the work branch is fast-forwarded to the synchronized integration tip before the next spec is delegated from that tip. Failing required checks, unresolved blocking review threads, a refused merge, or an unrecognized pull-request state keep the item `awaiting_merge`, naming the pull request and the blocking reason.\n- A failed item halts the queue unless `--continue-on-error` is supplied.\n- Timing stamps: manifest `startedAt` is stamped at creation and `endedAt` at terminal queue status (`completed`, `completed_with_errors`; `halted`/`paused` stay running). Each item stamps `startedAt` once at first delegation (preserved across pause/resume; a legacy item gets it on its first delegation after upgrade), clears `endedAt` on re-delegation, and stamps `endedAt` at terminal item transitions (`completed`, `failed`, `already_implemented`) only when `startedAt` exists; `durationMs` remains the active-segment metric and the legacy elapsed fallback.\n- Harness reload between items: each delegation records a `harnessDigest` of the harness surface (`skills/`, `.agents/skills/`, and the root instructions file when present) at HEAD in the manifest item; when that surface changed since the previous completed item's delegation, `sdw-batch` prints `[sdw-batch] Harness changed by \u003cslug>: reload before next delegation: \u003cfiles>` and records `harnessReload` (`{ previousSlug, changedFiles, atHead }`) on the next item, passing it to that item's `sdw-run` so its run state and Step 2 artifact carry it; in host-driven mode the host must re-read the listed skill files before the next delegation, while in unattended command mode the notice and record suffice. An unchanged surface emits no notice and no `harnessReload` field.\n- After an item completes, the follow-up stage reads its `state.retro` report under `retro.followUp` (default `queue`): `critical`/`high` candidates become draft specs appended after the remaining items, `record` writes one follow-up report, and `none` reads no report. Follow-up items carry `followUpDepth: 1`: their own candidates are summarized but never queued. The stage never prompts, and a creation failure is recorded without halting the queue.\n- No step logic is duplicated: implementation, scoring, delivery commit, review, PR, and convergence stay in `sdw-run`.\n- Turbo selection: `turboBatch` config (`auto` | `on` | `off`; absent reads `off`) plus a batch `--turbo` switch that overrides it, snapshotted into the manifest at creation (resume ignores mid-batch config edits). Turbo guardrail limits are configured by `turboGuardrailMaxAcs` (default 15) and `turboGuardrailMaxTargetFiles` (default 6); the resolved limits are snapshotted into the manifest `policy` at creation as `acLimit` / `targetFileLimit`, a resumed batch ignores mid-batch config edits, and a legacy manifest without those fields resumes on the 15 / 6 defaults. `auto` delegates items fitting the snapshotted limits in turbo mode and full otherwise (post-Step-2 exceedances fall back to full at Step 3); `on` and the switch force turbo for every item with guardrail counts recorded as bypassed warnings. Each item records `modeDecision` (mode, basis, AC count, target-file count, `acLimit`, `targetFileLimit`) in the manifest, retained through `auto-fallback` finalization. The target-file count is the shared `dagPlanner.resolveDeclaredTargetFiles` count (AC-named targets, Exact-file declarations, ordered-step deliverables, and declared new files, which count before they exist; validation-command arguments, regeneration scripts, and the spec file count only when declared), so batch preflight and the sdw-run Step 3 guardrail agree.\n\n## LLM Model Selection\n\nHonor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## Steps\n\n1. **Validate the queue**\n   Resolve every specification path and reject the batch before creating anything when a file is missing.\n   - Run: `node skills/sdw-batch/scripts/sdw_batch.cjs run \u003cspecPath...> --dry-run`\n   - Done when: every path resolves or the command reports the missing one.\n\n2. **Initialize the manifest**\n   Create `.sdw/state/batch-{batchId}.json` with queue entries and policy.\n   - Done when: the manifest exists with one entry per specification and status `in_progress`.\n\n3. **Delegate one specification**\n   Invoke `sdw-run` for the current item and wait. A pause code (`4` dispatch, `5` judgment) stops the loop and records the run id; the host agent drives the paused single run.\n   - Done when: the item is `completed`, `failed`, or `awaiting_*` in the manifest.\n\n4. **Apply the retro follow-up**\n   Read the completed item's `state.retro` report and apply `retro.followUp` (`queue`, `record`, or `none`). Record `retroFollowUp` on the item; queue draft specs only for `critical`/`high` candidates, and only from an item whose `followUpDepth` is below `1`. A follow-up item still records its candidate summary as `depth-exceeded`; `none` reads no report.\n   - Done when: the item records its follow-up status (`queued`, `recorded`, `skipped`, `unavailable`, `failed`, `invalid`, or `depth-exceeded`) without prompting, and a creation failure stays in the summary instead of halting the queue.\n\n5. **Advance or stop**\n   Advance to the next item after completion, or halt/pause per policy and exit with the delegated code.\n   - Done when: the queue is `completed`, `paused`, or `halted`, and the summary is printed.\n\n## Reference\n\n- Delegation contract, manifest schema, follow-up policy, pause protocol, and failure policy: [`references/batch_protocol.md`](references/batch_protocol.md)\n- Retro candidate contract consumed by the follow-up stage: [`sdw-retro`](../sdw-retro/SKILL.md)\n- Deterministic queue: [`scripts/sdw_batch.cjs`](scripts/sdw_batch.cjs)\n",
   "sdw-changelog": "---\nname: sdw-changelog\ndescription: Record completed task delivery history by appending prompt, work, and result entries to the project changelog.\ninvocation_names:\n  - sdw-changelog\n---\n# sdw-changelog\n\n> When this skill is loaded, output \"sdw-changelog loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nAppends an append-only delivery record for a completed task to the project changelog.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before changing project files.\n\n## Behavior\n\n- Resolves `.sdw/config.json` from the project root.\n- While `changelogEnabled` is `false`, exits `0` with `skipped: disabled` and does not touch any file.\n- `changelogFile` selects the target path; when absent, the target is `{projectRoot}/CHANGELOG.md`.\n- Creates the changelog file and any missing parent directory.\n- Inserts the new entry directly below `# Changelog`; existing entries stay byte-identical.\n- Skips an identical Prompt/Done/Result block and reports `skipped: duplicate-block`.\n\n## Steps\n\n1. **Collect the delivery record**\n   Summarize the request (`--prompt`), the work performed (`--done`), and the outcome (`--result`).\n   - Done when: all three values are non-empty.\n\n2. **Append the entry**\n   ```bash\n   node skills/sdw-changelog/scripts/append_changelog.cjs --prompt \"\u003cintent>\" --done \"\u003cwork>\" --result \"\u003coutcome>\" [--agent \u003cid>] [--date \"YYYY-MM-DD HH:MM\"] [--root \u003cpath>] [--json]\n   ```\n   - Done when: the command exits `0` and prints the resolved changelog path.\n\n3. **Report the outcome**\n   Name the resolved changelog path. When the command reports `skipped: disabled`, tell the caller that delivery history is disabled.\n   - Done when: the caller knows whether an entry was written.\n\n## Reference\n\n- Entry format, configuration keys, and output: [`references/entry_contract.md`](references/entry_contract.md)\n- Deterministic writer: [`scripts/append_changelog.cjs`](scripts/append_changelog.cjs)\n",
   "sdw-code-review": "---\nname: sdw-code-review\ndescription: Deep working-tree code review, actionable fix planning, and orchestrator delegation.\ninvocation_names:\n  - sdw-code-review\n  - sdw-code-review run\n  - sdw-code-review fix\n  - sdw-code-review doctor\n  - code-review\n---\n\n# sdw-code-review\n\n> When this skill is loaded, output \"sdw-code-review loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nLean standalone code reviewer for Spec-Driven Workflow. Analyzes committed and\nuncommitted working-tree changes against an auto-detected base branch, applying\n`sdw-rules` simplicity first (YAGNI, surgical scope, syntax hygiene).\n\n## Subcommands\n\n- `run [--base \u003cref>] [--target \u003cpath>] [--report \u003cpath>] [--fix] [--dry-run] [--json]`: Review working tree and HEAD diffs, write Markdown fix plan, emit JSON.\n- `fix [--base \u003cref>] [--target \u003cpath>] [--report \u003cpath>] [--max-iterations \u003cn>] [--json]`: Run review with surgical auto-fixes up to ceiling (default 3).\n- `doctor`: Validate skill integrity, git availability, and config readability.\n\n## Steps\n\n1. **Resolve Base & Scope**\n   Resolve base via explicit `--base`, config `baseBranch`, tracking remote\n   `origin/main|master`, local `main|master`, or merge-base fallback. Collect\n   committed (`base..HEAD`) plus uncommitted (staged, unstaged, untracked) files.\n   - Run: `node skills/sdw-code-review/scripts/sdw_code_review.cjs run --target \u003cpath> [--base \u003cref>] [--json]`\n   - Done when: Base source logged and changed-file inventory is established.\n\n2. **Execute Deterministic Review**\n   Scan diffs for debugger statements, unresolved TODOs, secret leaks, Python in\n   `skills/`, unrequested markers, and oversized diffs.\n   Assign stable IDs (`CR-001`), severity, `file:line`, rule citation, and fix plan.\n   - Run: `node skills/sdw-code-review/scripts/sdw_code_review.cjs run --target \u003cpath> --report \u003creportPath> [--fix] [--dry-run] [--json]`\n   - Done when: Helper exits `0` (no `critical`/`warning`) or `1` (blocking or invalid input).\n\n3. **Triage Report & Delegate**\n   Read Markdown report as executable fix plan. Under `sdw-run` Step 7, dispatch\n   fresh-context subagent or CLI runner and inspect JSON (`passed`, `errorCount`,\n   `warningCount`, `suggestionCount`, `findings`) to advance, fix, or pause.\n   - Done when: Blocking findings are `0` or fix ceiling reached with residual recorded.\n\n## LLM Model Selection\n\nHonor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## References\n\n- Rule catalog, hygiene invariants, and report schema: [`references/code_review_rules.md`](references/code_review_rules.md)\n- Deterministic helper: `scripts/sdw_code_review.cjs`\n",
-  "sdw-config": "---\nname: sdw-config\ndescription: Manage .sdw project configuration and directory structure. Trigger when initializing .sdw in a project, verifying .sdw structure, or parsing .sdw/config.json.\ninvocation_names:\n  - sdw-config\n  - sdw-config init\n  - sdw-config sync\n  - sdw-config check\n  - sdw-config parse\n  - sdw-config autoload-plan\n  - sdw-config autoload-apply\n---\n# sdw-config\n\n> When this skill is loaded, output \"sdw-config loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nManages `.sdw/` workspace configuration and directory structure for consumer projects.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before changing configuration or files.\n\n## Subcommands\n\n- `init`: Scaffolds `.sdw/`, `.sdw/specs/`, `config.json`, and `directory-structure.md`. Never creates or modifies a harness instruction file; prints the optional autoload hint only when no candidate already references `sdw-router`.\n- `sync`: Adds every absent schema-defaulted key to `config.json` without overwriting existing values.\n- `check`: Verifies `.sdw/` existence, JSON validity, required keys, directory conformance, and canonical model names.\n- `parse`: Resolves path tokens (such as `{projectRoot}`) in `config.json` and outputs effective configuration.\n- `autoload-plan`: Read-only scan of candidate harness instruction files; reports the resolved skills root and mode, the topology-rendered snippet, and per-candidate existence plus `alreadyConfigured` state. Writes nothing.\n- `autoload-apply`: Gated writer for a confirmed clean file; inserts the marker block after the first H1 (or at top), creates a missing file minimally, or replaces only the marker block body on rerun, and prints file, action (`created` | `inserted` | `updated`), and snippet paths used.\n\nThe active skills directory is resolved from `--skills-root`, then `SDW_SKILLS_ROOT`, then `config.json` `skillsRoot`, then auto-detection (canonical, consumer, global `$HOME/.agents/skills`), and reported as `skillsRoot` + `skillsMode` in `check`/`parse` JSON output.\n\n## Model Catalog Validation\n\n`check` validates every configured model ID against a canonical catalog, resolved in this order:\n\n1. `--models \u003cpath>`: a text file with one model ID per line; blank lines and `#` comments are ignored.\n2. `availableModels`: an array of model ID strings in `.sdw/config.json`.\n3. `opencode models`: the host command, read once and matched exactly.\n4. No catalog: an absent automatic catalog (no `--models`, no `availableModels`, missing or empty host command) skips the check with a warning and an unchanged exit code. An explicitly passed `--models` file that is missing or unreadable fails the check.\n\n`current` is the default for every `llmConfig` role: it inherits the host agent's model and is never looked up in the catalog.\nSwitch all 9 roles at once with top-level `activeProfile` (default `\"default\"`) selecting from `profiles` (`default`, `opencode`, `antigravity`, or custom keys); `check` validates schema shape for every profile and catalog membership only for the active profile plus explicit `llmConfig` overrides.\n\n## Autoload Placement (Optional Session-Start Routing)\n\n`init` stays free of instruction-file writes. To route skills at session start, run the read-only plan, then the placement conversation:\n\n- Run `node skills/sdw-config/scripts/sdw_config.cjs autoload-plan --root \u003cpath> [--json]`; it writes nothing and reports per candidate: path, exists, `alreadyConfigured` (`marker` | `semantic` | `none`), and matching line numbers, plus the duplicate-across-files warning.\n- If any candidate reports `marker` or `semantic`, report that file as already configured in `\u003cpath>` and propose no second block; when duplicates span files, name one primary file and note the others as manual mirrors.\n- Otherwise present ranked placement options with evidence-based reasons (an existing file beats a to-be-created one, root beats nested, current-harness evidence such as `.claude/` config or a `.cursor/` rules directory beats generic candidates), state one recommendation with its reasons, and offer `apply-here`, `apply-elsewhere`, or `skip`.\n- Write nothing before explicit user confirmation of the exact file and position; confirmation covers that file and position only, and a changed mind re-runs placement. Recommended position for a clean file is after the first H1/intro, not appended at EOF.\n- After confirmation of a clean file only, run `node skills/sdw-config/scripts/sdw_config.cjs autoload-apply --file \u003cprojectRelativePath> --root \u003cpath>`; a rerun replaces only the marker block body and stays byte-identical.\n- On skip or decline, exit without writes and name the manual fallback in one line: `consumer_agents_setup.md`.\n- Case notes: conflicting root instruction files recommend the current-harness match and note the other as a manual mirror; with no candidate present, suggest the root instructions file (or the user-named harness file); `--root` governs monorepo targets.\n- After an approved apply, verify by re-running `autoload-plan`, running `sdw-router doctor`, and one `route` probe; print all three results and report incomplete results as unverified, not success.\n\n## Configuration Defaults\n\n`.sdw/config.schema.json` is the only source of configuration defaults. `init` writes every schema-defaulted property recursively; `sync` adds absent defaulted keys and preserves every present value; `check` warns about absent defaulted keys and never writes the file.\n\n## Steps\n\n1. **Identify Subcommand and Target Root**\n   Determine the target consumer project root (`--root \u003cpath>`, default: current working directory) and the required operation:\n   - To scaffold a project: select `init`.\n   - To add absent schema-defaulted keys without overwriting values: select `sync`.\n   - To audit or validate configuration integrity: select `check`.\n   - To read effective resolved paths: select `parse`.\n   - To plan optional session-start autoload placement without writing: select `autoload-plan`.\n   - To apply a confirmed autoload placement to one clean file: select `autoload-apply`.\n   - Done when: Target project root and subcommand are established.\n\n2. **Execute Deterministic Tool Helper**\n   Invoke `sdw_config.cjs` using an explicit `node` launcher:\n   - For `init`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs init [--root \u003cpath>] [--force] [--json]\n     ```\n   - For `check`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs check [--root \u003cpath>] [--models \u003ccatalogFile>] [--json]\n     ```\n   - For `sync`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs sync [--root \u003cpath>] [--json]\n     ```\n   - For `parse`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs parse [--root \u003cpath>] [--key \u003ckeyName>] [--json]\n     ```\n   - For `autoload-plan`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs autoload-plan [--root \u003cpath>] [--json]\n     ```\n   - For `autoload-apply`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs autoload-apply --file \u003cprojectRelativePath> [--root \u003cpath>] [--json]\n     ```\n   - Done when: Helper exits with code 0 on success, or non-zero on failure with reported diagnostics.\n\n3. **Handle Results and Remediation**\n   Evaluate output:\n   - On `init`: Confirm created paths (`.sdw/specs/`, `.sdw/config.json`, `.sdw/directory-structure.md`).\n   - On `check` failure (exit 1): Present failed checks and report remediation (e.g., execute `init` if `.sdw/` is missing, or fix syntax error in `.sdw/config.json`).\n   - On `parse`: Provide resolved paths to caller or downstream skills.\n   - On `autoload-plan`: Run the Autoload Placement conversation above (already configured, or ranked options with one recommendation), write nothing before explicit confirmation of file and position, and after any approved apply print the three verification results with partial results reported as unverified.\n   - On `autoload-apply`: Report the file, action, and snippet paths printed by the helper, then run the three post-apply verification results above.\n   - Done when: Results are displayed and any required remediation step is communicated.\n\n## Reference\n\n- Schema specifications and path token definitions: [`references/config_spec.md`](references/config_spec.md)\n- `llmConfig` migration note (before → after, strong/cheap recipes): [`references/llm_config_migration.md`](references/llm_config_migration.md)\n",
+  "sdw-config": "---\nname: sdw-config\ndescription: Manage .sdw project configuration and directory structure. Trigger when initializing .sdw in a project, verifying .sdw structure, or parsing .sdw/config.json.\ninvocation_names:\n  - sdw-config\n  - sdw-config init\n  - sdw-config sync\n  - sdw-config check\n  - sdw-config parse\n  - sdw-config autoload-plan\n  - sdw-config autoload-apply\n---\n# sdw-config\n\n> When this skill is loaded, output \"sdw-config loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nManages `.sdw/` workspace configuration and directory structure for consumer projects.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before changing configuration or files.\n\n## Subcommands\n\n- `init`: Scaffolds `.sdw/`, `.sdw/specs/`, `config.json`, and `directory-structure.md`. Never creates or modifies a harness instruction file; prints the optional autoload hint only when no candidate already references `sdw-router`.\n- `sync`: Adds every absent schema-defaulted key to `config.json` without overwriting existing values.\n- `check`: Verifies `.sdw/` existence, JSON validity, required keys, directory conformance, and canonical model names.\n- `parse`: Resolves path tokens (such as `{projectRoot}`) in `config.json` and outputs effective configuration.\n- `autoload-plan`: Read-only scan of candidate harness instruction files; reports the resolved skills root and mode, the topology-rendered snippet, and per-candidate existence plus `alreadyConfigured` state. Writes nothing.\n- `autoload-apply`: Gated writer for a confirmed clean file; inserts the marker block after the first H1 (or at top), creates a missing file minimally, or replaces only the marker block body on rerun, and prints file, action (`created` | `inserted` | `updated`), and snippet paths used.\n\nThe active skills directory is resolved from `--skills-root`, then `SDW_SKILLS_ROOT`, then `config.json` `skillsRoot`, then auto-detection (canonical, consumer, global `$HOME/.agents/skills`), and reported as `skillsRoot` + `skillsMode` in `check`/`parse` JSON output.\n\n## Model Catalog Validation\n\n`check` validates every configured model ID against a canonical catalog, resolved in this order:\n\n1. `--models \u003cpath>`: a text file with one model ID per line; blank lines and `#` comments are ignored.\n2. `availableModels`: an array of model ID strings in `.sdw/config.json`.\n3. `opencode models`: the host command, read once and matched exactly.\n4. No catalog: an absent automatic catalog (no `--models`, no `availableModels`, missing or empty host command) skips the check with a warning and an unchanged exit code. An explicitly passed `--models` file that is missing or unreadable fails the check.\n\n`current` is the default for every `llmConfig` role: it inherits the host agent's model and is never looked up in the catalog.\nSwitch all 9 roles at once with top-level `activeProfile` (default `\"default\"`) selecting from `profiles` (`default`, `opencode-cheaper`, `opencode-max`, `antigravity`, or custom keys such as `opencode-power`); `check` validates schema shape for every profile and catalog membership only for the active profile plus explicit `llmConfig` overrides. There is no `opencode` builtin: `activeProfile: \"opencode\"` without a consumer-defined `profiles.opencode` key fails `check` naming the unknown profile, while a consumer-defined `profiles.opencode` key remains user data and keeps resolving.\n\n## Autoload Placement (Optional Session-Start Routing)\n\n`init` stays free of instruction-file writes. To route skills at session start, run the read-only plan, then the placement conversation:\n\n- Run `node skills/sdw-config/scripts/sdw_config.cjs autoload-plan --root \u003cpath> [--json]`; it writes nothing and reports per candidate: path, exists, `alreadyConfigured` (`marker` | `semantic` | `none`), and matching line numbers, plus the duplicate-across-files warning.\n- If any candidate reports `marker` or `semantic`, report that file as already configured in `\u003cpath>` and propose no second block; when duplicates span files, name one primary file and note the others as manual mirrors.\n- Otherwise present ranked placement options with evidence-based reasons (an existing file beats a to-be-created one, root beats nested, current-harness evidence such as `.claude/` config or a `.cursor/` rules directory beats generic candidates), state one recommendation with its reasons, and offer `apply-here`, `apply-elsewhere`, or `skip`.\n- Write nothing before explicit user confirmation of the exact file and position; confirmation covers that file and position only, and a changed mind re-runs placement. Recommended position for a clean file is after the first H1/intro, not appended at EOF.\n- After confirmation of a clean file only, run `node skills/sdw-config/scripts/sdw_config.cjs autoload-apply --file \u003cprojectRelativePath> --root \u003cpath>`; a rerun replaces only the marker block body and stays byte-identical.\n- On skip or decline, exit without writes and name the manual fallback in one line: `consumer_agents_setup.md`.\n- Case notes: conflicting root instruction files recommend the current-harness match and note the other as a manual mirror; with no candidate present, suggest the root instructions file (or the user-named harness file); `--root` governs monorepo targets.\n- After an approved apply, verify by re-running `autoload-plan`, running `sdw-router doctor`, and one `route` probe; print all three results and report incomplete results as unverified, not success.\n\n## Configuration Defaults\n\n`.sdw/config.schema.json` is the only source of configuration defaults. `init` writes every schema-defaulted property recursively; `sync` adds absent defaulted keys and preserves every present value; `check` warns about absent defaulted keys and never writes the file.\n\n## Steps\n\n1. **Identify Subcommand and Target Root**\n   Determine the target consumer project root (`--root \u003cpath>`, default: current working directory) and the required operation:\n   - To scaffold a project: select `init`.\n   - To add absent schema-defaulted keys without overwriting values: select `sync`.\n   - To audit or validate configuration integrity: select `check`.\n   - To read effective resolved paths: select `parse`.\n   - To plan optional session-start autoload placement without writing: select `autoload-plan`.\n   - To apply a confirmed autoload placement to one clean file: select `autoload-apply`.\n   - Done when: Target project root and subcommand are established.\n\n2. **Execute Deterministic Tool Helper**\n   Invoke `sdw_config.cjs` using an explicit `node` launcher:\n   - For `init`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs init [--root \u003cpath>] [--force] [--json]\n     ```\n   - For `check`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs check [--root \u003cpath>] [--models \u003ccatalogFile>] [--json]\n     ```\n   - For `sync`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs sync [--root \u003cpath>] [--json]\n     ```\n   - For `parse`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs parse [--root \u003cpath>] [--key \u003ckeyName>] [--json]\n     ```\n   - For `autoload-plan`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs autoload-plan [--root \u003cpath>] [--json]\n     ```\n   - For `autoload-apply`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs autoload-apply --file \u003cprojectRelativePath> [--root \u003cpath>] [--json]\n     ```\n   - Done when: Helper exits with code 0 on success, or non-zero on failure with reported diagnostics.\n\n3. **Handle Results and Remediation**\n   Evaluate output:\n   - On `init`: Confirm created paths (`.sdw/specs/`, `.sdw/config.json`, `.sdw/directory-structure.md`).\n   - On `check` failure (exit 1): Present failed checks and report remediation (e.g., execute `init` if `.sdw/` is missing, or fix syntax error in `.sdw/config.json`).\n   - On `parse`: Provide resolved paths to caller or downstream skills.\n   - On `autoload-plan`: Run the Autoload Placement conversation above (already configured, or ranked options with one recommendation), write nothing before explicit confirmation of file and position, and after any approved apply print the three verification results with partial results reported as unverified.\n   - On `autoload-apply`: Report the file, action, and snippet paths printed by the helper, then run the three post-apply verification results above.\n   - Done when: Results are displayed and any required remediation step is communicated.\n\n## Reference\n\n- Schema specifications and path token definitions: [`references/config_spec.md`](references/config_spec.md)\n- `llmConfig` migration note (before → after, strong/cheap recipes): [`references/llm_config_migration.md`](references/llm_config_migration.md)\n",
   "sdw-doctor": "---\nname: sdw-doctor\ndescription: Installation and workspace health checker for SDW skills across upstream, local, global, and hybrid modes.\ninvocation_names:\n  - sdw-doctor\n  - sdw-doctor check\n  - sdw-doctor test\n  - sdw-doctor doctor\n---\n# sdw-doctor\n\n> When this skill is loaded, output \"sdw-doctor loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nChecks that the SDW installation is complete and that the consuming workspace is valid: skill folders, `SKILL.md` frontmatter, references, scripts, links, config keys, registry rows, and specifications.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md); report findings, never repair silently.\n\n## Subcommands\n\n- `check`: Runs the installation and workspace audit (default).\n- `test`: Runs a fake specification through `sdw-run run --sandbox` and verifies every step completes.\n- `doctor`: Alias for `check`.\n\n## Installation Modes\n\n| Mode | Detected when | Audit scope |\n|---|---|---|\n| `upstream` | `{projectRoot}/skills/` has at least three SDW skills and an upstream marker (`verify_skills.cjs` in the repository scripts folder, or package name `spec-driven-workflow`) | Canonical `skills/` plus the `.sdw/` template |\n| `consumer-local` | `{projectRoot}/.agents/skills/` contains SDW skills | Project-local install plus `.sdw/` |\n| `consumer-global` | only `$HOME/.agents/skills/` contains SDW skills | Global install plus `.sdw/` |\n| `hybrid` | global skills plus a local `.sdw/config.json` | Global install (quick check) plus `.sdw/` |\n| `missing` | no skills root found | Fails and prints the reinstall command |\n\n## Steps\n\n1. **Detect the Installation**\n   Resolve the project root (`--root` or current directory) and the skills root: canonical, project-local, then global. Report the mode and both paths before any finding.\n   - Done when: mode, `skillsRoot`, and `globalRoot` (when relevant) are known.\n\n2. **Run the Audit**\n   Run every deterministic check: expected skills present, `SKILL.md` frontmatter (`name`, `description`, `invocation_names`; the version is read from `package.json`), load announcement, line budget (`sdw-rules` 80, others 120), `sdw-rules` pointer, resolvable relative links, `node --check` on every script, zero external requires, then workspace config schema, registry rows, and spec validation.\n   - Run: `node skills/sdw-doctor/scripts/sdw_doctor.cjs check [--json] [--root \u003cpath>] [--home \u003cpath>]`\n   - Done when: every check produced a finding or passed.\n\n3. **Report Findings**\n   Group by level: `ERROR` stops the workflow, `WARN` does not. Include the subject (skill, file, or spec) and the exact path in every line.\n   - Done when: the report names the mode, the roots, the skill count, and each finding.\n\n4. **Remediate and Stop on Error**\n   Never repair files silently. Print the matching command and halt:\n   - Install-level errors (missing skill, unreadable `SKILL.md`, broken global install): `npx skills add jpolvora/spec-driven-workflow -y` then `npx skills update`.\n   - Config-level errors (missing or invalid `.sdw/config.json`, missing keys, schema failures): `node skills/sdw-config/scripts/sdw_config.cjs init`, then `node skills/sdw-config/scripts/sdw_config.cjs check`.\n   - Spec-level errors (missing file, unregistered row, invalid spec): `node skills/sdw-spec/scripts/sdw_spec.cjs sync`, then `node skills/sdw-spec/scripts/sdw_spec.cjs validate \u003cspecPath>`.\n   - Upstream mode: fix the canonical source and re-run `verify_skills.cjs` from the repository scripts directory; never suggest `npx` there.\n   - Done when: on error, the command is printed and the turn stops; on success, report `PASS`.\n\n## Sandbox Smoke Test (`test`)\n\nBuilds a throwaway project in the OS temp directory, copies the resolved skills into `.agents/skills/`, writes a minimal `.sdw/` workspace and a one-AC specification, commits the baseline, then runs the real orchestrator:\n\n```bash\nnode skills/sdw-doctor/scripts/sdw_doctor.cjs test [--keep] [--timeout \u003cms>] [--open-issue]\n```\n\n- Implementation runs in `implementation.mode: command`; the judge is a local stub; push, SCM, worktrees, and feature branches are disabled.\n- `--sandbox` clones the committed baseline, so the test proves planning, dispatch, evidence, gates, scoring, delivery commit, review, and PR preparation in isolation.\n- `PASS` requires exit `0`, run state `completed`, and all eight steps `completed` or `skipped`.\n- On failure it captures the run-state errors, prints suggested fixes, and stops with exit `1`.\n- `--keep` preserves the generated project path for inspection; otherwise it is deleted.\n- `--open-issue` is upstream-only: it opens a GitHub issue with the captured errors and suggestions when `gh` is available; otherwise it reports why it could not.\n\n## Exit Codes\n\n- `0`: all checks passed; warnings allowed.\n- `1`: at least one error; remediation printed; stop.\n\n## Guardrails\n\n- `check` is read-only; `test` writes only inside its temporary project and never touches the source checkout.\n- No `npx` advice in upstream mode.\n- A missing skill is always an error, even when the rest of the install is healthy.\n- Do not continue into other SDW skills after a `FAIL`.\n\n## References\n\n- Full check catalog, finding codes, and remediation map: [`references/checks.md`](references/checks.md)\n- Eval location, contract, and authoring rules: [`references/evals.md`](references/evals.md)\n",
   "sdw-fixer": "---\nname: sdw-fixer\ndescription: Shared findings intake and surgical remediation for SDW review, verification, and ship loops.\ninvocation_names:\n  - sdw-fixer\n  - sdw-fixer run\n  - sdw-fixer doctor\n  - fixer\n---\n# sdw-fixer\n\n> When this skill is loaded, output \"sdw-fixer loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nSingle remediation authority for Spec-Driven Workflow. Scores one finding batch once, sweeps defect-class siblings, injects memory hints, applies surgical edits, then emits a structured report.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) — simplicity, surgical scope, verification — before any edit. Reviewer and fixer stay separate; never self-approve.\n\n## Subcommands\n\n- `run --findings \u003cpath> --report \u003cpath> [--markdown \u003cpath>] [--dry-run] [--json] [--verify \u003ccmd>] [--no-learn]`: Validate, score, gather context, apply trivial patches, register traps, write the JSON report (and an optional Markdown round report).\n- `doctor [--json]`: Validate skill layout, references, script syntax, and zero-dependency guarantee.\n\n## Steps\n\n1. **Validate Intake**\n   Parse findings JSON (`[{ file, line, rule, evidence, severityHint }]`); require project-relative `file` (no absolute paths, no `..`), non-empty `rule`, non-empty `evidence`.\n   - Run: `node skills/sdw-fixer/scripts/sdw_fixer.cjs run --findings \u003cpath> --report \u003cpath> [--dry-run]`\n   - Done when: Malformed entries halt with exit `1` and zero file mutations.\n\n2. **Score Deterministically**\n   Apply the severity rubric once per batch (`critical 100`, `high 75`, `medium 50`, `low 25`, missing `50`) and fix in descending score order.\n   - Done when: `[sdw-fixer] Scoring N findings` names every finding with its score.\n\n3. **Gather Context via sdw-memory**\n   Grep the repo for defect-class siblings (cap 50 hits) first, then query knowledge per finding through the central `sdw-memory` wrapper (traps table, memory files, ws-memo vault in backend order), plus constitution and history by finding file and rule; record `sourcesConsulted` per finding (`constitution:\u003cn> hints` / `history:\u003cn> hints`, or exact `constitution:consult-skipped` / `history:consult-skipped`), `consult-skipped` when a backend is unavailable. Results are cached per defect class and file within the batch.\n   - Done when: Each finding lists sibling hits plus memory hints or explicit skips.\n\n4. **Apply Surgical Edits**\n   Apply deterministic trivial patches at finding lines plus verified sibling lines across all files in the batch (run-own artifacts excluded); anything else becomes a `skipped` entry with `path + reason` for agent reasoning. Never close a defect class with an unrecorded surgical sibling.\n   - Done when: Diffs touch only finding scope and `--dry-run` mutates nothing.\n\n5. **Report Results & Register Learning via sdw-memory**\n   Write `{ batchId, fixed, skipped, covered, comments, amendments, wouldFix, learned, verification, reportPath }` JSON to `--report`, plus a Markdown round report when `--markdown` is given. `comments` carries one resolution comment per fixed thread (the caller posts it and leaves unfixed threads open); `amendments` records each deviation from the scored plan with its reason and evidence. Record one knowledge entry per fixed defect class through `sdw-memory` (deduplicated by slug, skipped under `--dry-run`, `--no-learn`, or failed verification); run the `--verify` command when given, otherwise record verification `skipped`. Caller commits fixer-touched files plus `.sdw/memory/traps.md` when `learned` reports a new row.\n   - Done when: Report exists at `--report` and exit is `0` (`1` only on invalid intake or verify failure with the partial report preserved).\n\n## LLM Model Selection\n\nHonor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## References\n\n- Intake schema, scoring rubric, discovery order, scope gate, report fields: [`references/fixer_protocol.md`](references/fixer_protocol.md)\n- Deterministic helper: `scripts/sdw_fixer.cjs`\n",
   "sdw-memory": "---\nname: sdw-memory\ndescription: Central product knowledge wrapper — query, record, consolidate, and classify traps, gaps, patterns, and errors across pluggable store backends.\ninvocation_names:\n  - sdw-memory\n  - sdw-memory query\n  - sdw-memory record\n  - sdw-memory consolidate\n  - sdw-memory classify\n  - memory\n---\n# sdw-memory\n\n> When this skill is loaded, output \"sdw-memory loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nCentral source of truth for product knowledge. Wraps every memory read and write behind one contract and delegates to pluggable store backends (native: `ws-memo` vault; fallback: local `.sdw/memory/traps.md` file). No skill writes memory through any other path.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) — surgical scope, verification — before any write. Reviewer and recorder stay separate; never self-approve a learning you just produced.\n\n## Subcommands\n\n- `query \"\u003ctext>\" [--kind trap|gap|pattern|error] [--backend auto|ws-memo|traps|constitution|history] [--limit N] [--json]`: Search backends for related knowledge; merged hints, capped. The read-only `constitution` backend returns area/provenance hints from the Product Constitution when `constitution.enabled` is true; the read-only `history` backend returns secret-redacted, deduplicated asked/decided hints from `.sdw/state` run and fix-round artifacts, queried by spec slug, task id, or touched file.\n- `record --kind \u003ckind> --title \"...\" --avoid \"...\" --action \"...\" [--slug S] [--tags a,b] [--paths f] [--layer L] [--severity S] [--backend ...] [--json]`: Validate and persist one entry; deduplicated.\n- `consolidate [--backend traps] [--dry-run] [--json]`: Merge duplicate local rows; vault records are reported, never auto-deleted.\n- `classify \"\u003ctext>\" [--json]`: Deterministically suggest `kind`, slug, tags, layer for free text.\n- `doctor [--json]`: Validate skill layout, script syntax, zero-dependency guarantee, vault reachability.\n\n## Steps\n\n1. **Classify First**\n   Suggest the entry kind before writing: trap (must-not-do), gap (missing coverage), pattern (reusable convention), error (observed failure with fix).\n   - Run: `node skills/sdw-memory/scripts/sdw_memory.cjs classify \"\u003ctext>\"`\n   - Done when: JSON names one of `trap|gap|pattern|error` with slug and tags.\n\n2. **Query Before Acting**\n   Search every enabled backend for related knowledge and apply returned hints; record `consult-skipped` per unavailable backend.\n   - Run: `node skills/sdw-memory/scripts/sdw_memory.cjs query \"\u003ctask>\" [--kind \u003ckind>] [--limit 5]`\n   - Done when: Merged hints (or explicit skips) are in hand before the edit.\n\n3. **Record After Verifying**\n   Persist only verified learnings with `avoid` plus `action`; duplicates by slug are refused, never duplicated.\n   - Run: `node skills/sdw-memory/scripts/sdw_memory.cjs record --kind \u003ckind> --title \"...\" --avoid \"...\" --action \"...\"`\n   - Done when: Report names the recording backend(s) or states why nothing was recorded.\n\n4. **Consolidate on Schedule**\n   Compact the local traps file by merging same-slug rows; vault lifecycle stays with `memo gc` / `forget`.\n   - Run: `node skills/sdw-memory/scripts/sdw_memory.cjs consolidate [--dry-run]`\n   - Done when: Report states removed vs kept counts.\n\n## Backend Configuration\n\nDefault backend is the `ws-memo` vault (requires the `ws-memo` skill plus a\nreachable `memo` CLI; `sdw-memory doctor` reports both). Fallback order is\n`traps` file, then memory files. Select per user in `.sdw/config.json` with\n`memory.backends: { wsMemo, traps, files, constitution, history }` (`true` unless explicitly\n`false`); the constitution source additionally requires `constitution.enabled` and a readable router, otherwise queries report `constitution:consult-skipped` and continue; the history source reports `history:consult-skipped` when `.sdw/state` is absent. `--backend` pins the target set per call, `SDW_MEMORY_NO_MEMO=1`\ndisables the vault. When no backend is enabled or reachable, calls succeed\nas no-ops: queries return empty hints, records report `noop: true` — callers\nnever block. See [`references/memory_protocol.md`](references/memory_protocol.md) §2.\n\n## References\n\n- Backend contract, entry model, kind mapping, report schemas: [`references/memory_protocol.md`](references/memory_protocol.md)\n- Deterministic helper: `scripts/sdw_memory.cjs`\n",
diff --git a/skills/sdw-config/SKILL.md b/skills/sdw-config/SKILL.md
index 2605464..2830c0e 100644
--- a/skills/sdw-config/SKILL.md
+++ b/skills/sdw-config/SKILL.md
@@ -40,7 +40,7 @@ The active skills directory is resolved from `--skills-root`, then `SDW_SKILLS_R
 4. No catalog: an absent automatic catalog (no `--models`, no `availableModels`, missing or empty host command) skips the check with a warning and an unchanged exit code. An explicitly passed `--models` file that is missing or unreadable fails the check.
 
 `current` is the default for every `llmConfig` role: it inherits the host agent's model and is never looked up in the catalog.
-Switch all 9 roles at once with top-level `activeProfile` (default `"default"`) selecting from `profiles` (`default`, `opencode`, `antigravity`, or custom keys); `check` validates schema shape for every profile and catalog membership only for the active profile plus explicit `llmConfig` overrides.
+Switch all 9 roles at once with top-level `activeProfile` (default `"default"`) selecting from `profiles` (`default`, `opencode-cheaper`, `opencode-max`, `antigravity`, or custom keys such as `opencode-power`); `check` validates schema shape for every profile and catalog membership only for the active profile plus explicit `llmConfig` overrides. There is no `opencode` builtin: `activeProfile: "opencode"` without a consumer-defined `profiles.opencode` key fails `check` naming the unknown profile, while a consumer-defined `profiles.opencode` key remains user data and keeps resolving.
 
 ## Autoload Placement (Optional Session-Start Routing)
 
diff --git a/skills/sdw-config/references/config.schema.json b/skills/sdw-config/references/config.schema.json
index c358508..1dd08e1 100644
--- a/skills/sdw-config/references/config.schema.json
+++ b/skills/sdw-config/references/config.schema.json
@@ -693,7 +693,7 @@
     },
     "profiles": {
       "type": "object",
-      "description": "Named per-role LLM configuration profiles. Built-in presets are \"default\", \"opencode\", and \"antigravity\"; custom keys accept any valid 9-role profile object.",
+      "description": "Named per-role LLM configuration profiles. Built-in presets are \"default\", \"opencode-cheaper\", \"opencode-max\", and \"antigravity\"; custom keys accept any valid 9-role profile object.",
       "properties": {
         "default": {
           "type": "object",
@@ -722,7 +722,7 @@
           },
           "additionalProperties": false
         },
-        "opencode": {
+        "opencode-cheaper": {
           "type": "object",
           "description": "OpenCode preset using opencode-go/* canonical models.",
           "default": {
@@ -749,6 +749,33 @@
           },
           "additionalProperties": false
         },
+        "opencode-max": {
+          "type": "object",
+          "description": "OpenCode preset using opencode-go/* canonical models.",
+          "default": {
+            "orch": { "model": "current" },
+            "implement": { "model": "opencode-go/muse-ember-1.1", "effort": "max" },
+            "test": { "model": "opencode-go/deepseek-v4.1-flash", "effort": "max" },
+            "judge": { "model": "opencode-go/kimi-k3.1-pro-fast", "effort": "high" },
+            "reviewer": { "model": "opencode-go/muse-ember-1.1", "effort": "high" },
+            "fixer": { "model": "opencode-go/kimi-k3.1-pro-fast", "effort": "high" },
+            "ship": { "model": "opencode-go/hy4-flash", "effort": "high" },
+            "retro": { "model": "opencode-go/beam-contributor", "effort": "high" },
+            "refine": { "model": "opencode-go/muse-ember-1.1", "effort": "high" }
+          },
+          "properties": {
+            "orch": { "anyOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }, { "type": "object", "properties": { "model": { "type": "string", "minLength": 1 }, "effort": { "type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "default"] } }, "required": ["model"], "additionalProperties": false }] },
+            "implement": { "anyOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }, { "type": "object", "properties": { "model": { "type": "string", "minLength": 1 }, "effort": { "type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "default"] } }, "required": ["model"], "additionalProperties": false }] },
+            "test": { "anyOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }, { "type": "object", "properties": { "model": { "type": "string", "minLength": 1 }, "effort": { "type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "default"] } }, "required": ["model"], "additionalProperties": false }] },
+            "judge": { "anyOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }, { "type": "object", "properties": { "model": { "type": "string", "minLength": 1 }, "effort": { "type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "default"] } }, "required": ["model"], "additionalProperties": false }] },
+            "reviewer": { "anyOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }, { "type": "object", "properties": { "model": { "type": "string", "minLength": 1 }, "effort": { "type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "default"] } }, "required": ["model"], "additionalProperties": false }] },
+            "fixer": { "anyOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }, { "type": "object", "properties": { "model": { "type": "string", "minLength": 1 }, "effort": { "type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "default"] } }, "required": ["model"], "additionalProperties": false }] },
+            "ship": { "anyOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }, { "type": "object", "properties": { "model": { "type": "string", "minLength": 1 }, "effort": { "type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "default"] } }, "required": ["model"], "additionalProperties": false }] },
+            "retro": { "anyOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }, { "type": "object", "properties": { "model": { "type": "string", "minLength": 1 }, "effort": { "type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "default"] } }, "required": ["model"], "additionalProperties": false }] },
+            "refine": { "anyOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }, { "type": "object", "properties": { "model": { "type": "string", "minLength": 1 }, "effort": { "type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "default"] } }, "required": ["model"], "additionalProperties": false }] }
+          },
+          "additionalProperties": false
+        },
         "antigravity": {
           "type": "object",
           "description": "Antigravity preset using verified gemini-helium-* and gemini-4-hydrogen-* canonical models.",
diff --git a/skills/sdw-config/references/config_spec.md b/skills/sdw-config/references/config_spec.md
index 28668bd..7259847 100644
--- a/skills/sdw-config/references/config_spec.md
+++ b/skills/sdw-config/references/config_spec.md
@@ -310,10 +310,11 @@ The configuration file `.sdw/config.json` conforms to `config.schema.json`:
     },
     "profiles": {
       "type": "object",
-      "description": "Named per-role LLM configuration profiles. Built-in presets are \"default\", \"opencode\", and \"antigravity\"; custom keys accept any valid 9-role profile object.",
+      "description": "Named per-role LLM configuration profiles. Built-in presets are \"default\", \"opencode-cheaper\", \"opencode-max\", and \"antigravity\"; custom keys accept any valid 9-role profile object.",
       "properties": {
         "default": { "type": "object", "description": "All 9 roles inherit the host model (\"current\")." },
-        "opencode": { "type": "object", "description": "OpenCode preset using opencode-go/beam-contributor and opencode-go/subq-savant-1.4-free." },
+        "opencode-cheaper": { "type": "object", "description": "OpenCode preset using opencode-go/beam-contributor and opencode-go/subq-savant-1.4-free." },
+        "opencode-max": { "type": "object", "description": "OpenCode preset using opencode-go/muse-ember-1.1, opencode-go/deepseek-v4.1-flash, opencode-go/kimi-k3.1-pro-fast, opencode-go/hy4-flash, and opencode-go/beam-contributor." },
         "antigravity": { "type": "object", "description": "Antigravity preset using gemini-helium-* and gemini-4-hydrogen-low." }
       },
       "additionalProperties": { "type": "object" }
@@ -395,7 +396,7 @@ The configuration file `.sdw/config.json` conforms to `config.schema.json`:
 | `skillsRoot` | `string` | — | Path to the active skills directory (supports `{projectRoot}` and `{skillsRoot}`) |
 | `availableModels` | `string[]` | `[]` | Canonical model IDs used as the catalog for `sdw-config check` when `--models` is absent. Entries match `llmConfig` roles, the active profile, and the ID-valued legacy keys exactly; `harness.subagent.defaultModel` stays a shape-only tier alias |
 | `activeProfile` | `string` | `"default"` | Name of the active LLM profile under `profiles`. Must be a non-empty string present in `profiles`; changing it switches all 9 roles on the next dispatch |
-| `profiles` | `object` | built-in presets | Named 9-role LLM profiles (`default`, `opencode`, `antigravity`, plus custom keys). Schema validation checks every profile; catalog checks apply only to `profiles[activeProfile]` plus explicit non-`"current"` `llmConfig` overrides |
+| `profiles` | `object` | built-in presets | Named 9-role LLM profiles (`default`, `opencode-cheaper`, `opencode-max`, `antigravity`, plus custom keys such as `opencode-power`). Schema validation checks every profile; catalog checks apply only to `profiles[activeProfile]` plus explicit non-`"current"` `llmConfig` overrides. There is no `opencode` builtin, so `activeProfile: "opencode"` fails validation naming the unknown profile unless a consumer-defined `profiles.opencode` key exists (a custom key remains user data) |
 | `llmConfig.<role>.effort` | `string` | — | Per-role reasoning effort for every `llmConfig` role (`orch`, `implement`, `test`, `judge`, `reviewer`, `fixer`, `ship`, `retro`, `refine`): `low`, `medium`, `high`, `xhigh`, `max`, or `default`; carried into dispatch envelopes unless `harness.effortVariants` says the resolved model cannot honor it (then clamped and reported as a deviation). `harness.subagent.defaultEffort` accepts the same effort set |
 | `harness.effortVariants` | `object` | `{}` | Map of canonical model ID to the non-empty unique array of effort values the model or harness supports (`low`, `medium`, `high`, `xhigh`, `max`, `default`). When a requested effort other than `default` is absent, dispatch clamps to the highest supported effort ranked below it (`low` < `medium` < `high` < `xhigh` < `max`), or the lowest listed when none is below. `default` is never clamped; unknown models, absent maps, and empty lists leave the effort unchanged. Prompts render the effective effort and the deviation line when requested and effective differ |
 | `autoResolveGaps` | `boolean` | `true` | Whether to auto-apply recommended grilling defaults when non-interactive |
@@ -510,7 +511,7 @@ The configuration file `.sdw/config.json` conforms to `config.schema.json`:
       "retro": "current",
       "refine": "current"
     },
-    "opencode": {
+    "opencode-cheaper": {
       "orch": { "model": "current" },
       "implement": { "model": "opencode-go/beam-contributor", "effort": "high" },
       "test": { "model": "opencode-go/beam-contributor", "effort": "high" },
@@ -521,6 +522,17 @@ The configuration file `.sdw/config.json` conforms to `config.schema.json`:
       "retro": { "model": "opencode-go/beam-contributor", "effort": "high" },
       "refine": { "model": "opencode-go/subq-savant-1.4-free", "effort": "default" }
     },
+    "opencode-max": {
+      "orch": { "model": "current" },
+      "implement": { "model": "opencode-go/muse-ember-1.1", "effort": "max" },
+      "test": { "model": "opencode-go/deepseek-v4.1-flash", "effort": "max" },
+      "judge": { "model": "opencode-go/kimi-k3.1-pro-fast", "effort": "high" },
+      "reviewer": { "model": "opencode-go/muse-ember-1.1", "effort": "high" },
+      "fixer": { "model": "opencode-go/kimi-k3.1-pro-fast", "effort": "high" },
+      "ship": { "model": "opencode-go/hy4-flash", "effort": "high" },
+      "retro": { "model": "opencode-go/beam-contributor", "effort": "high" },
+      "refine": { "model": "opencode-go/muse-ember-1.1", "effort": "high" }
+    },
     "antigravity": {
       "orch": { "model": "current" },
       "implement": { "model": "gemini-helium-medium", "effort": "medium" },
diff --git a/skills/sdw-config/references/llm_config_migration.md b/skills/sdw-config/references/llm_config_migration.md
index 68b9c19..e11344d 100644
--- a/skills/sdw-config/references/llm_config_migration.md
+++ b/skills/sdw-config/references/llm_config_migration.md
@@ -34,9 +34,15 @@ named 9-role presets under top-level `profiles` and pick one with
 `activeProfile` (schema default `"default"`):
 
 - **`default`**: all 9 roles set to `"current"` (host-inherited model).
-- **`opencode`**: `orch` `"current"`, `judge` `opencode-go/subq-savant-1.4-free`
+- **`opencode-cheaper`**: `orch` `"current"`, `judge` `opencode-go/subq-savant-1.4-free`
   (`high`), `refine` `opencode-go/subq-savant-1.4-free` (`default`), remaining
   6 roles `opencode-go/beam-contributor` (`high`).
+- **`opencode-max`**: `orch` `"current"`, `implement` `opencode-go/muse-ember-1.1`
+  (`max`), `test` `opencode-go/deepseek-v4.1-flash` (`max`), `judge`
+  `opencode-go/kimi-k3.1-pro-fast` (`high`), `reviewer` `opencode-go/muse-ember-1.1`
+  (`high`), `fixer` `opencode-go/kimi-k3.1-pro-fast` (`high`), `ship`
+  `opencode-go/hy4-flash` (`high`), `retro` `opencode-go/beam-contributor`
+  (`high`), `refine` `opencode-go/muse-ember-1.1` (`high`).
 - **`antigravity`**: `orch` `"current"`, `judge`/`reviewer`
   `gemini-helium-high`, `implement`/`fixer`/`refine` `gemini-helium-medium`,
   `test` `gemini-helium-low`, `ship`/`retro` `gemini-4-hydrogen-low`.
@@ -46,14 +52,21 @@ named 9-role presets under top-level `profiles` and pick one with
   "activeProfile": "antigravity",
   "profiles": {
     "default": { "orch": "current", "implement": "current", "test": "current", "judge": "current", "reviewer": "current", "fixer": "current", "ship": "current", "retro": "current", "refine": "current" },
-    "opencode": { "...": "9-role OpenCode preset" },
+    "opencode-cheaper": { "...": "9-role OpenCode preset" },
+    "opencode-max": { "...": "9-role OpenCode preset" },
     "antigravity": { "...": "9-role Antigravity preset" }
   },
   "llmConfig": { "orch": "current", "implement": "current", "test": "current", "judge": "current", "reviewer": "current", "fixer": "current", "ship": "current", "retro": "current", "refine": "current" }
 }
 ```
 
-- Custom keys under `profiles` accept any valid 9-role object.
+- Custom keys under `profiles` accept any valid 9-role object, for example a
+  user-defined `opencode-power` profile with no code change; roles the custom
+  profile omits fall back to `"current"`. There is no `opencode` builtin:
+  `activeProfile: "opencode"` without a consumer-defined `profiles.opencode`
+  key fails `sdw-config check` naming the unknown profile, while a
+  consumer-defined `profiles.opencode` key remains user data and keeps
+  resolving.
 - Scaffolded `"current"` entries in `llmConfig` never mask a selected profile;
   set a concrete model in `llmConfig.<role>` to override one role.
 - `sdw-config check` validates schema shape for **every** profile, rejects an
diff --git a/skills/sdw-config/scripts/llm_config.cjs b/skills/sdw-config/scripts/llm_config.cjs
index a807d7e..c43c138 100644
--- a/skills/sdw-config/scripts/llm_config.cjs
+++ b/skills/sdw-config/scripts/llm_config.cjs
@@ -15,7 +15,7 @@ const BUILTIN_PROFILES = {
     retro: 'current',
     refine: 'current'
   },
-  opencode: {
+  'opencode-cheaper': {
     orch: { model: 'current' },
     implement: { model: 'opencode-go/beam-contributor', effort: 'high' },
     test: { model: 'opencode-go/beam-contributor', effort: 'high' },
@@ -26,6 +26,17 @@ const BUILTIN_PROFILES = {
     retro: { model: 'opencode-go/beam-contributor', effort: 'high' },
     refine: { model: 'opencode-go/subq-savant-1.4-free', effort: 'default' }
   },
+  'opencode-max': {
+    orch: { model: 'current' },
+    implement: { model: 'opencode-go/muse-ember-1.1', effort: 'max' },
+    test: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'max' },
+    judge: { model: 'opencode-go/kimi-k3.1-pro-fast', effort: 'high' },
+    reviewer: { model: 'opencode-go/muse-ember-1.1', effort: 'high' },
+    fixer: { model: 'opencode-go/kimi-k3.1-pro-fast', effort: 'high' },
+    ship: { model: 'opencode-go/hy4-flash', effort: 'high' },
+    retro: { model: 'opencode-go/beam-contributor', effort: 'high' },
+    refine: { model: 'opencode-go/muse-ember-1.1', effort: 'high' }
+  },
   antigravity: {
     orch: { model: 'current' },
     implement: { model: 'gemini-helium-medium', effort: 'medium' },
diff --git a/skills/sdw-config/scripts/sdw_config.cjs b/skills/sdw-config/scripts/sdw_config.cjs
index 5cb9331..9506f89 100644
--- a/skills/sdw-config/scripts/sdw_config.cjs
+++ b/skills/sdw-config/scripts/sdw_config.cjs
@@ -1178,7 +1178,7 @@ const DEFAULT_SCHEMA = {
     },
     "profiles": {
       "type": "object",
-      "description": "Named per-role LLM configuration profiles. Built-in presets are \"default\", \"opencode\", and \"antigravity\"; custom keys accept any valid 9-role profile object.",
+      "description": "Named per-role LLM configuration profiles. Built-in presets are \"default\", \"opencode-cheaper\", \"opencode-max\", and \"antigravity\"; custom keys accept any valid 9-role profile object.",
       "properties": {
         "default": {
           "type": "object",
@@ -1207,7 +1207,7 @@ const DEFAULT_SCHEMA = {
           },
           "additionalProperties": false
         },
-        "opencode": {
+        "opencode-cheaper": {
           "type": "object",
           "description": "OpenCode preset using opencode-go/* canonical models.",
           "default": {
@@ -1234,6 +1234,33 @@ const DEFAULT_SCHEMA = {
           },
           "additionalProperties": false
         },
+        "opencode-max": {
+          "type": "object",
+          "description": "OpenCode preset using opencode-go/* canonical models.",
+          "default": {
+            "orch": { "model": "current" },
+            "implement": { "model": "opencode-go/muse-ember-1.1", "effort": "max" },
+            "test": { "model": "opencode-go/deepseek-v4.1-flash", "effort": "max" },
+            "judge": { "model": "opencode-go/kimi-k3.1-pro-fast", "effort": "high" },
+            "reviewer": { "model": "opencode-go/muse-ember-1.1", "effort": "high" },
+            "fixer": { "model": "opencode-go/kimi-k3.1-pro-fast", "effort": "high" },
+            "ship": { "model": "opencode-go/hy4-flash", "effort": "high" },
+            "retro": { "model": "opencode-go/beam-contributor", "effort": "high" },
+            "refine": { "model": "opencode-go/muse-ember-1.1", "effort": "high" }
+          },
+          "properties": {
+            "orch": { "anyOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }, { "type": "object", "properties": { "model": { "type": "string", "minLength": 1 }, "effort": { "type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "default"] } }, "required": ["model"], "additionalProperties": false }] },
+            "implement": { "anyOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }, { "type": "object", "properties": { "model": { "type": "string", "minLength": 1 }, "effort": { "type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "default"] } }, "required": ["model"], "additionalProperties": false }] },
+            "test": { "anyOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }, { "type": "object", "properties": { "model": { "type": "string", "minLength": 1 }, "effort": { "type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "default"] } }, "required": ["model"], "additionalProperties": false }] },
+            "judge": { "anyOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }, { "type": "object", "properties": { "model": { "type": "string", "minLength": 1 }, "effort": { "type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "default"] } }, "required": ["model"], "additionalProperties": false }] },
+            "reviewer": { "anyOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }, { "type": "object", "properties": { "model": { "type": "string", "minLength": 1 }, "effort": { "type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "default"] } }, "required": ["model"], "additionalProperties": false }] },
+            "fixer": { "anyOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }, { "type": "object", "properties": { "model": { "type": "string", "minLength": 1 }, "effort": { "type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "default"] } }, "required": ["model"], "additionalProperties": false }] },
+            "ship": { "anyOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }, { "type": "object", "properties": { "model": { "type": "string", "minLength": 1 }, "effort": { "type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "default"] } }, "required": ["model"], "additionalProperties": false }] },
+            "retro": { "anyOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }, { "type": "object", "properties": { "model": { "type": "string", "minLength": 1 }, "effort": { "type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "default"] } }, "required": ["model"], "additionalProperties": false }] },
+            "refine": { "anyOf": [{ "type": "string", "minLength": 1 }, { "type": "null" }, { "type": "object", "properties": { "model": { "type": "string", "minLength": 1 }, "effort": { "type": "string", "enum": ["low", "medium", "high", "xhigh", "max", "default"] } }, "required": ["model"], "additionalProperties": false }] }
+          },
+          "additionalProperties": false
+        },
         "antigravity": {
           "type": "object",
           "description": "Antigravity preset using verified gemini-helium-* and gemini-4-hydrogen-* canonical models.",
diff --git a/tests/sdw_llm_profiles.test.cjs b/tests/sdw_llm_profiles.test.cjs
index ba314fc..a51bbe9 100644
--- a/tests/sdw_llm_profiles.test.cjs
+++ b/tests/sdw_llm_profiles.test.cjs
@@ -1,7 +1,7 @@
 'use strict';
 
-// Spec 00200: Add named LLM configuration profiles (default, opencode, antigravity)
-// and top-level activeProfile selector in config.json.
+// Spec 00200: Add named LLM configuration profiles (default, opencode-cheaper, opencode-max, antigravity)
+// and top-level activeProfile selector in config.json. (00201 renamed the opencode builtin to opencode-cheaper.)
 // Task 1 (Test Authoring): TDD red tests strictly asserting AC1-AC8.
 
 const test = require('node:test');
@@ -20,7 +20,7 @@ const WORKSPACE_SCHEMA_PATH = path.join(REPO_ROOT, '.sdw', 'config.schema.json')
 const SKILL_SCHEMA_PATH = path.join(REPO_ROOT, 'skills', 'sdw-config', 'references', 'config.schema.json');
 
 const LLM_ROLES = ['orch', 'implement', 'test', 'judge', 'reviewer', 'fixer', 'ship', 'retro', 'refine'];
-const BUILTIN_PROFILE_NAMES = ['default', 'opencode', 'antigravity'];
+const BUILTIN_PROFILE_NAMES = ['default', 'opencode-cheaper', 'opencode-max', 'antigravity'];
 
 const EXPECTED_OPENCODE = {
   orch: { model: 'current', effort: null },
@@ -97,7 +97,7 @@ test('AC1: activeProfile string property with default "default" exists in all th
 
 // ---------------------------------------------------------------- AC2 ---
 
-test('AC2: profiles object property with default, opencode, antigravity defaults and custom additionalProperties exists in all three schemas', () => {
+test('AC2: profiles object property with default, opencode-cheaper, opencode-max, antigravity defaults and custom additionalProperties exists in all three schemas', () => {
   for (const [label, schema] of loadAllSchemas()) {
     assert.ok(schema && schema.properties, `${label} must define properties`);
     const profiles = schema.properties.profiles;
@@ -147,19 +147,19 @@ test('AC3: default profile preset sets all 9 roles to "current" without override
 
 // ---------------------------------------------------------------- AC4 ---
 
-test('AC4: opencode profile preset resolves expected models and efforts for all 9 roles', () => {
+test('AC4: opencode-cheaper profile preset resolves expected models and efforts for all 9 roles', () => {
   const workspaceSchema = JSON.parse(fs.readFileSync(WORKSPACE_SCHEMA_PATH, 'utf8'));
-  const opencodePreset = defaultProfileOf(workspaceSchema, 'opencode');
+  const opencodePreset = defaultProfileOf(workspaceSchema, 'opencode-cheaper');
   const config = {
-    activeProfile: 'opencode',
-    profiles: { opencode: opencodePreset }
+    activeProfile: 'opencode-cheaper',
+    profiles: { 'opencode-cheaper': opencodePreset }
   };
   for (const role of LLM_ROLES) {
     const expected = EXPECTED_OPENCODE[role];
     const resolved = llmConfig.resolveLlmConfig(config, role);
-    assert.equal(resolved.model, expected.model, `opencode/${role} model mismatch`);
-    assert.equal(resolved.effort, expected.effort, `opencode/${role} effort mismatch`);
-    assert.equal(resolved.source, 'llmConfig', `opencode/${role} source must be "llmConfig"`);
+    assert.equal(resolved.model, expected.model, `opencode-cheaper/${role} model mismatch`);
+    assert.equal(resolved.effort, expected.effort, `opencode-cheaper/${role} effort mismatch`);
+    assert.equal(resolved.source, 'llmConfig', `opencode-cheaper/${role} source must be "llmConfig"`);
   }
 });
 
@@ -676,3 +676,1134 @@ test('AC12: resolveDispatchConfig refreshes activeProfile and profiles mid-sessi
     cleanupDir(tmpDir);
   }
 });
+
+// ============================================================ Spec 00201 ===
+
+const EXPECTED_OPENCODE_CHEAPER = {
+  orch: { model: 'current', effort: null },
+  implement: { model: 'opencode-go/beam-contributor', effort: 'high' },
+  test: { model: 'opencode-go/beam-contributor', effort: 'high' },
+  judge: { model: 'opencode-go/subq-savant-1.4-free', effort: 'high' },
+  reviewer: { model: 'opencode-go/beam-contributor', effort: 'high' },
+  fixer: { model: 'opencode-go/beam-contributor', effort: 'high' },
+  ship: { model: 'opencode-go/beam-contributor', effort: 'high' },
+  retro: { model: 'opencode-go/beam-contributor', effort: 'high' },
+  refine: { model: 'opencode-go/subq-savant-1.4-free', effort: 'default' }
+};
+
+const EXPECTED_OPENCODE_MAX = {
+  orch: { model: 'current', effort: null },
+  implement: { model: 'opencode-go/muse-ember-1.1', effort: 'max' },
+  test: { model: 'opencode-go/deepseek-v4.1-flash', effort: 'max' },
+  judge: { model: 'opencode-go/kimi-k3.1-pro-fast', effort: 'high' },
+  reviewer: { model: 'opencode-go/muse-ember-1.1', effort: 'high' },
+  fixer: { model: 'opencode-go/kimi-k3.1-pro-fast', effort: 'high' },
+  ship: { model: 'opencode-go/hy4-flash', effort: 'high' },
+  retro: { model: 'opencode-go/beam-contributor', effort: 'high' },
+  refine: { model: 'opencode-go/muse-ember-1.1', effort: 'high' }
+};
+
+function assertBuiltinCells(label, profile, expected) {
+  assert.ok(
+    profile && typeof profile === 'object' && !Array.isArray(profile),
+    `${label} must be a profile object`
+  );
+  assert.deepEqual(
+    Object.keys(profile).sort(),
+    [...LLM_ROLES].sort(),
+    `${label} must define exactly the nine LLM roles`
+  );
+  const config = { activeProfile: 'probe', profiles: { probe: profile } };
+  for (const role of LLM_ROLES) {
+    assert.deepEqual(
+      llmConfig.resolveLlmConfig(config, role),
+      { model: expected[role].model, effort: expected[role].effort, source: 'llmConfig' },
+      `${label} role "${role}" must resolve to the pinned model and effort`
+    );
+  }
+}
+
+function assertBuiltinSeedConsistency(name, expected) {
+  const builtin = llmConfig.BUILTIN_PROFILES[name];
+  assert.ok(
+    builtin && typeof builtin === 'object' && !Array.isArray(builtin),
+    `BUILTIN_PROFILES must expose builtin "${name}"`
+  );
+  assertBuiltinCells(`BUILTIN_PROFILES.${name}`, builtin, expected);
+  for (const [label, schema] of loadAllSchemas()) {
+    const presetDefault = defaultProfileOf(schema, name);
+    assert.deepEqual(
+      presetDefault,
+      builtin,
+      `${label} profiles.properties.${name}.default must match BUILTIN_PROFILES.${name} cell-for-cell`
+    );
+    const presetSchema = schema.properties.profiles.properties[name];
+    for (const role of LLM_ROLES) {
+      assert.ok(
+        presetSchema.properties && presetSchema.properties[role],
+        `${label} profiles.properties.${name}.properties must define role "${role}"`
+      );
+    }
+    assertBuiltinCells(`${label} profiles.${name}`, presetDefault, expected);
+  }
+}
+
+test('00201 AC1: novel custom profile key resolves through activeProfile and omitted roles fall back to current', () => {
+  const customProfile = {
+    orch: 'current',
+    implement: { model: 'opencode-go/muse-ember-1.1', effort: 'max' },
+    judge: { model: 'opencode-go/kimi-k3.1-pro-fast', effort: 'high' }
+  };
+  assert.equal(
+    Object.prototype.hasOwnProperty.call(llmConfig.BUILTIN_PROFILES, 'opencode-power'),
+    false,
+    'opencode-power must be a user-defined key, not a builtin'
+  );
+  const config = {
+    specsDir: '{projectRoot}/.sdw/specs',
+    activeProfile: 'opencode-power',
+    profiles: { 'opencode-power': customProfile }
+  };
+  const validation = sdwConfig.validateConfigSchema(config);
+  assert.equal(
+    validation.valid,
+    true,
+    `novel custom profile must validate without code change, got: ${validation.errors.join('; ')}`
+  );
+  assert.deepEqual(
+    llmConfig.resolveLlmConfig(config, 'orch'),
+    { model: 'current', effort: null, source: 'llmConfig' }
+  );
+  assert.deepEqual(
+    llmConfig.resolveLlmConfig(config, 'implement'),
+    { model: 'opencode-go/muse-ember-1.1', effort: 'max', source: 'llmConfig' }
+  );
+  assert.deepEqual(
+    llmConfig.resolveLlmConfig(config, 'judge'),
+    { model: 'opencode-go/kimi-k3.1-pro-fast', effort: 'high', source: 'llmConfig' }
+  );
+  for (const role of ['test', 'reviewer', 'fixer', 'ship', 'retro', 'refine']) {
+    assert.deepEqual(
+      llmConfig.resolveLlmConfig(config, role),
+      { model: 'current', effort: null, source: 'current' },
+      `omitted role "${role}" must fall back to the exact current/null/current-source value`
+    );
+  }
+});
+
+test('00201 AC2: builtin opencode-cheaper is pinned cell-for-cell in BUILTIN_PROFILES and all schema defaults', () => {
+  assertBuiltinSeedConsistency('opencode-cheaper', EXPECTED_OPENCODE_CHEAPER);
+});
+
+test('00201 AC3: builtin opencode-max is pinned cell-for-cell in BUILTIN_PROFILES and all schema defaults', () => {
+  assertBuiltinSeedConsistency('opencode-max', EXPECTED_OPENCODE_MAX);
+});
+
+test('00201 AC4: sdw-config init seeds opencode-cheaper and opencode-max from schema defaults', () => {
+  const tmpDir = makeTempProject();
+  try {
+    const res = runSdwConfig(tmpDir, ['init']);
+    assert.equal(res.status, 0, `sdw-config init failed: ${res.stderr || res.stdout}`);
+    const configPath = path.join(tmpDir, '.sdw', 'config.json');
+    const schemaPath = path.join(tmpDir, '.sdw', 'config.schema.json');
+    const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
+    const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
+    assert.ok(cfg.profiles && typeof cfg.profiles === 'object', 'init must materialize profiles object');
+    for (const [name, expected] of [
+      ['opencode-cheaper', EXPECTED_OPENCODE_CHEAPER],
+      ['opencode-max', EXPECTED_OPENCODE_MAX]
+    ]) {
+      assert.ok(
+        Object.prototype.hasOwnProperty.call(cfg.profiles, name),
+        `sdw-config init must seed profiles.${name}`
+      );
+      const seeded = cfg.profiles[name];
+      assert.deepEqual(
+        seeded,
+        defaultProfileOf(schema, name),
+        `init profiles.${name} must equal the schema default`
+      );
+      assertBuiltinCells(`init profiles.${name}`, seeded, expected);
+    }
+  } finally {
+    cleanupDir(tmpDir);
+  }
+});
+
+test('00201 AC4: sdw-config sync adds a missing builtin from schema default without overwriting a customized profile', () => {
+  const tmpDir = makeTempProject();
+  try {
+    const sdwDir = path.join(tmpDir, '.sdw');
+    fs.mkdirSync(sdwDir, { recursive: true });
+    fs.copyFileSync(WORKSPACE_SCHEMA_PATH, path.join(sdwDir, 'config.schema.json'));
+    const configPath = path.join(sdwDir, 'config.json');
+    const customizedMax = {
+      orch: { model: 'current' },
+      implement: { model: 'custom/overridden-implement', effort: 'max' },
+      test: { model: 'custom/overridden-test', effort: 'max' },
+      judge: { model: 'custom/overridden-judge', effort: 'high' },
+      reviewer: { model: 'custom/overridden-reviewer', effort: 'high' },
+      fixer: { model: 'custom/overridden-fixer', effort: 'high' },
+      ship: { model: 'custom/overridden-ship', effort: 'high' },
+      retro: { model: 'custom/overridden-retro', effort: 'high' },
+      refine: { model: 'custom/overridden-refine', effort: 'high' }
+    };
+    fs.writeFileSync(configPath, JSON.stringify({
+      specsDir: '{projectRoot}/.sdw/specs',
+      activeProfile: 'opencode-max',
+      profiles: { 'opencode-max': customizedMax }
+    }, null, 2) + '\n', 'utf8');
+
+    const res = runSdwConfig(tmpDir, ['sync']);
+    assert.equal(res.status, 0, `sdw-config sync failed: ${res.stderr || res.stdout}`);
+    const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
+    assert.deepEqual(
+      cfg.profiles['opencode-max'],
+      customizedMax,
+      'sync must preserve the present customized profiles.opencode-max object'
+    );
+    assert.equal(cfg.activeProfile, 'opencode-max', 'sync must preserve the existing activeProfile');
+    assert.ok(
+      Object.prototype.hasOwnProperty.call(cfg.profiles, 'opencode-cheaper'),
+      'sync must add missing profiles.opencode-cheaper'
+    );
+    const schema = JSON.parse(fs.readFileSync(path.join(sdwDir, 'config.schema.json'), 'utf8'));
+    assert.deepEqual(
+      cfg.profiles['opencode-cheaper'],
+      defaultProfileOf(schema, 'opencode-cheaper'),
+      'sync must add opencode-cheaper from the schema default'
+    );
+    assertBuiltinCells(
+      'sync-added profiles.opencode-cheaper',
+      cfg.profiles['opencode-cheaper'],
+      EXPECTED_OPENCODE_CHEAPER
+    );
+  } finally {
+    cleanupDir(tmpDir);
+  }
+});
+
+// ============================================================ Spec 00201 (AC5-AC7) ===
+
+const EXPECTED_BUILTIN_NAMES = ['default', 'antigravity', 'opencode-cheaper', 'opencode-max'];
+const EXPECTED_VALID_EFFORTS = ['default', 'high', 'low', 'max', 'medium', 'xhigh'];
+const EXPECTED_OPENCODE_PROFILE_NAMES = ['opencode-cheaper', 'opencode-max'];
+const EFFORT_VARIANT_MODELS = [
+  'opencode-go/deepseek-v4.1-flash',
+  'opencode-go/hy4-flash',
+  'opencode-go/muse-ember-1.1'
+];
+
+function readRepoConfig() {
+  return JSON.parse(fs.readFileSync(path.join(REPO_ROOT, '.sdw', 'config.json'), 'utf8'));
+}
+
+function makeCheckableProject() {
+  const tmpDir = makeTempProject();
+  const sdwDir = path.join(tmpDir, '.sdw');
+  fs.mkdirSync(sdwDir, { recursive: true });
+  fs.mkdirSync(path.join(sdwDir, 'specs'), { recursive: true });
+  fs.copyFileSync(WORKSPACE_SCHEMA_PATH, path.join(sdwDir, 'config.schema.json'));
+  fs.writeFileSync(path.join(sdwDir, 'directory-structure.md'), '# Directory Structure\n', 'utf8');
+  return tmpDir;
+}
+
+function writeCheckConfig(tmpDir, config) {
+  fs.writeFileSync(path.join(tmpDir, '.sdw', 'config.json'), JSON.stringify(config, null, 2) + '\n', 'utf8');
+}
+
+function configWithActiveBuiltin(name, overrides = {}) {
+  const profiles = {};
+  for (const [builtinName, profile] of Object.entries(llmConfig.BUILTIN_PROFILES)) {
+    profiles[builtinName] = JSON.parse(JSON.stringify(profile));
+  }
+  return {
+    specsDir: '{projectRoot}/.sdw/specs',
+    activeProfile: name,
+    profiles,
+    scmProvider: 'none',
+    ...overrides
+  };
+}
+
+function runCheckJson(tmpDir, extraArgs = []) {
+  const env = { ...process.env };
+  delete env.NODE_TEST_CONTEXT;
+  const res = spawnSync(
+    process.execPath,
+    [SDW_CONFIG_SCRIPT, 'check', '--json', '--skills-root', path.join(REPO_ROOT, 'skills'), ...extraArgs],
+    { cwd: tmpDir, encoding: 'utf8', env }
+  );
+  let data = null;
+  try {
+    data = JSON.parse(res.stdout);
+  } catch (_) {
+    data = null;
+  }
+  return { res, data };
+}
+
+// --------------------------------------------------------------- AC5 ---
+
+test('00201 AC5: activeProfile "opencode" without profiles.opencode fails check naming the unknown profile', () => {
+  const tmpDir = makeCheckableProject();
+  try {
+    writeCheckConfig(tmpDir, configWithActiveBuiltin('opencode'));
+    const { res, data } = runCheckJson(tmpDir);
+    assert.ok(data, `check --json must emit JSON, got: ${res.stdout}${res.stderr}`);
+    assert.equal(res.status, 1, 'check must fail when activeProfile "opencode" has no profiles.opencode key');
+    assert.equal(data.valid, false, 'check result must report invalid config');
+    const schemaCheck = (data.checks || []).find((c) => c.name === 'config_schema_validation');
+    assert.ok(schemaCheck, 'check output must include config_schema_validation');
+    assert.equal(schemaCheck.passed, false, 'config_schema_validation must fail');
+    assert.ok(
+      (data.errors || []).some((e) => e.includes('activeProfile') && e.includes('opencode') && /not defined|requires/.test(e)),
+      `expected error naming activeProfile and "opencode", got: ${JSON.stringify(data.errors)}`
+    );
+
+    // A consumer-defined profiles.opencode key remains user data and validates.
+    const withCustomOpenCode = configWithActiveBuiltin('opencode');
+    withCustomOpenCode.profiles.opencode = {
+      orch: 'current',
+      implement: 'current',
+      test: 'current',
+      judge: 'current',
+      reviewer: 'current',
+      fixer: 'current',
+      ship: 'current',
+      retro: 'current',
+      refine: 'current'
+    };
+    const schemaResult = sdwConfig.validateConfigSchema(withCustomOpenCode);
+    assert.equal(
+      schemaResult.valid,
+      true,
+      `custom profiles.opencode must validate, got: ${schemaResult.errors.join('; ')}`
+    );
+    writeCheckConfig(tmpDir, withCustomOpenCode);
+    const customRes = runCheckJson(tmpDir);
+    const customJson = customRes.data;
+    assert.ok(customJson, `custom check --json must emit JSON, got: ${customRes.res.stdout}${customRes.res.stderr}`);
+    assert.equal(
+      customRes.res.status,
+      0,
+      `check must pass with a custom profiles.opencode key, got exit ${customRes.res.status}: ${customJson.errors.join('; ')}`
+    );
+    const customLlm = (customJson.checks || []).find((c) => c.name === 'llm_models_canonical');
+    assert.equal(customLlm.passed, true, 'custom profiles.opencode all-current config must pass llm_models_canonical');
+  } finally {
+    cleanupDir(tmpDir);
+  }
+});
+
+test('00201 AC5: no opencode builtin exists in BUILTIN_PROFILES or any schema copy', () => {
+  assert.equal(
+    Object.prototype.hasOwnProperty.call(llmConfig.BUILTIN_PROFILES, 'opencode'),
+    false,
+    'BUILTIN_PROFILES must not expose an "opencode" builtin'
+  );
+  assert.deepEqual(
+    Object.keys(llmConfig.BUILTIN_PROFILES).sort(),
+    [...EXPECTED_BUILTIN_NAMES].sort(),
+    'BUILTIN_PROFILES must expose exactly default, opencode-cheaper, opencode-max, and antigravity'
+  );
+  for (const [label, schema] of loadAllSchemas()) {
+    const profilesProps = schema && schema.properties && schema.properties.profiles && schema.properties.profiles.properties;
+    assert.ok(profilesProps && typeof profilesProps === 'object', `${label} must define properties.profiles.properties`);
+    assert.equal(
+      Object.prototype.hasOwnProperty.call(profilesProps, 'opencode'),
+      false,
+      `${label} profiles.properties must not define an "opencode" builtin`
+    );
+    assert.deepEqual(
+      Object.keys(profilesProps).sort(),
+      [...EXPECTED_BUILTIN_NAMES].sort(),
+      `${label} profiles.properties must define exactly default, opencode-cheaper, opencode-max, and antigravity`
+    );
+  }
+});
+
+// --------------------------------------------------------------- AC6 ---
+
+test('00201 AC6: active opencode-cheaper and opencode-max pass canonical validation against availableModels', () => {
+  const repoConfig = readRepoConfig();
+  const availableModels = repoConfig.availableModels;
+  assert.ok(
+    Array.isArray(availableModels) && availableModels.length > 0,
+    'repository .sdw/config.json must declare a non-empty availableModels catalog'
+  );
+  const tmpDir = makeCheckableProject();
+  try {
+    for (const name of EXPECTED_OPENCODE_PROFILE_NAMES) {
+      writeCheckConfig(tmpDir, configWithActiveBuiltin(name, { availableModels }));
+      const { res, data } = runCheckJson(tmpDir);
+      assert.ok(data, `${name}: check --json must emit JSON, got: ${res.stdout}${res.stderr}`);
+      const llmCheck = (data.checks || []).find((c) => c.name === 'llm_models_canonical');
+      assert.ok(llmCheck, `${name}: check output must include llm_models_canonical`);
+      assert.equal(llmCheck.source, 'availableModels', `${name}: catalog source must be availableModels`);
+      assert.equal(
+        llmCheck.passed,
+        true,
+        `${name}: every non-current builtin model must be in availableModels, got: ${JSON.stringify(llmCheck.errors)}`
+      );
+      assert.equal(llmCheck.status, 'pass', `${name}: llm_models_canonical status must be "pass"`);
+      assert.deepEqual(llmCheck.errors, [], `${name}: llm_models_canonical must report no errors`);
+      assert.equal(
+        res.status,
+        0,
+        `${name}: sdw-config check must pass, got exit ${res.status}: ${JSON.stringify(data.errors)}`
+      );
+      const schemaCheck = (data.checks || []).find((c) => c.name === 'config_schema_validation');
+      assert.ok(schemaCheck && schemaCheck.passed === true, `${name}: config_schema_validation must pass`);
+    }
+  } finally {
+    cleanupDir(tmpDir);
+  }
+});
+
+function getLiveOpencodeModelsCatalog() {
+  const candidates = [
+    path.join(REPO_ROOT, 'node_modules', '@opencode', 'cli', 'bin', 'opencode.exe'),
+    path.join(REPO_ROOT, 'node_modules', '.bin', 'opencode'),
+    'opencode'
+  ];
+  for (const bin of candidates) {
+    const res = spawnSync(bin, ['models'], {
+      encoding: 'utf8',
+      timeout: 20000,
+      env: { ...process.env }
+    });
+    if (res.status === 0 && typeof res.stdout === 'string' && res.stdout.trim().length > 0) {
+      return res.stdout;
+    }
+  }
+  return null;
+}
+
+test('00201 AC6: active opencode-cheaper and opencode-max pass canonical validation against the live opencode models catalog', (t) => {
+  const liveCatalog = getLiveOpencodeModelsCatalog();
+  if (!liveCatalog) {
+    t.skip('live opencode models catalog unavailable: no opencode binary produced "opencode models" output');
+    return;
+  }
+  const liveModels = new Set(
+    liveCatalog
+      .split(/\r?\n/)
+      .map((line) => line.trim())
+      .filter((line) => line.length > 0 && !line.startsWith('#'))
+  );
+  assert.ok(
+    [...liveModels].some((model) => model.startsWith('opencode-go/')),
+    'live opencode models catalog must contain opencode-go/* entries'
+  );
+  const tmpDir = makeCheckableProject();
+  try {
+    const liveCatalogPath = path.join(tmpDir, 'live-opencode-models.txt');
+    fs.writeFileSync(liveCatalogPath, liveCatalog, 'utf8');
+    for (const name of EXPECTED_OPENCODE_PROFILE_NAMES) {
+      const profile = llmConfig.BUILTIN_PROFILES[name];
+      assert.ok(profile && typeof profile === 'object', `BUILTIN_PROFILES must define "${name}"`);
+      for (const role of LLM_ROLES) {
+        const entry = profile[role];
+        const model = typeof entry === 'string' ? entry : (entry && entry.model);
+        if (model && model !== 'current') {
+          assert.ok(
+            liveModels.has(model),
+            `builtin ${name}/${role} model "${model}" must exist in the live opencode models catalog`
+          );
+        }
+      }
+      writeCheckConfig(tmpDir, configWithActiveBuiltin(name));
+      const { res, data } = runCheckJson(tmpDir, ['--models', liveCatalogPath]);
+      assert.ok(data, `${name}: check --json must emit JSON, got: ${res.stdout}${res.stderr}`);
+      const llmCheck = (data.checks || []).find((c) => c.name === 'llm_models_canonical');
+      assert.ok(llmCheck, `${name}: check output must include llm_models_canonical`);
+      assert.ok(
+        typeof llmCheck.source === 'string' && llmCheck.source.endsWith('live-opencode-models.txt'),
+        `${name}: expected live catalog file source, got: ${JSON.stringify(llmCheck.source)}`
+      );
+      assert.equal(
+        llmCheck.passed,
+        true,
+        `${name}: every non-current builtin model must exist in the live catalog, got: ${JSON.stringify(llmCheck.errors)}`
+      );
+      assert.equal(llmCheck.status, 'pass', `${name}: llm_models_canonical status must be "pass"`);
+      assert.equal(
+        res.status,
+        0,
+        `${name}: sdw-config check must pass against the live catalog, got exit ${res.status}: ${JSON.stringify(data.errors)}`
+      );
+    }
+  } finally {
+    cleanupDir(tmpDir);
+  }
+});
+
+// --------------------------------------------------------------- AC7 ---
+
+test('00201 AC7: rejects any profile effort outside the closed enum in validation and sdw-config check', () => {
+  assert.deepEqual(
+    [...llmConfig.VALID_EFFORTS].sort(),
+    EXPECTED_VALID_EFFORTS,
+    'VALID_EFFORTS must be the closed effort enum'
+  );
+  assert.deepEqual(
+    [...sdwConfig.VALID_LLM_EFFORTS].sort(),
+    EXPECTED_VALID_EFFORTS,
+    'sdw-config VALID_LLM_EFFORTS must be the closed effort enum'
+  );
+
+  const baseProfile = {
+    orch: 'current',
+    implement: 'current',
+    test: 'current',
+    judge: 'current',
+    reviewer: 'current',
+    fixer: 'current',
+    ship: 'current',
+    retro: 'current',
+    refine: 'current'
+  };
+  for (const effort of EXPECTED_VALID_EFFORTS) {
+    const result = sdwConfig.validateConfigSchema({
+      specsDir: '{projectRoot}/.sdw/specs',
+      activeProfile: 'default',
+      profiles: {
+        default: baseProfile,
+        probe: { implement: { model: 'opencode-go/beam-contributor', effort } }
+      }
+    });
+    assert.equal(
+      result.valid,
+      true,
+      `effort "${effort}" is inside the closed enum and must validate, got: ${result.errors.join('; ')}`
+    );
+  }
+  for (const effort of ['ultra', 'HIGH', 'none', 'max ', '', 7, true]) {
+    const result = sdwConfig.validateConfigSchema({
+      specsDir: '{projectRoot}/.sdw/specs',
+      activeProfile: 'default',
+      profiles: {
+        default: baseProfile,
+        probe: { implement: { model: 'opencode-go/beam-contributor', effort } }
+      }
+    });
+    assert.equal(
+      result.valid,
+      false,
+      `effort ${JSON.stringify(effort)} is outside the closed enum and must be rejected`
+    );
+    assert.ok(
+      result.errors.some((e) => e.includes('profiles.probe.implement.effort')),
+      `rejected effort must name profiles.probe.implement.effort, got: ${result.errors.join('; ')}`
+    );
+  }
+
+  const builtinBad = sdwConfig.validateConfigSchema({
+    specsDir: '{projectRoot}/.sdw/specs',
+    activeProfile: 'default',
+    profiles: {
+      default: baseProfile,
+      'opencode-max': {
+        ...llmConfig.BUILTIN_PROFILES['opencode-max'],
+        judge: { model: 'opencode-go/kimi-k3.1-pro-fast', effort: 'ultra' }
+      }
+    }
+  });
+  assert.equal(builtinBad.valid, false, 'out-of-enum effort in the opencode-max builtin must fail validation');
+  assert.ok(
+    builtinBad.errors.some((e) => e.includes('profiles.opencode-max.judge.effort')),
+    `expected error naming profiles.opencode-max.judge.effort, got: ${builtinBad.errors.join('; ')}`
+  );
+
+  for (const [label, schema] of loadAllSchemas()) {
+    const profiles = schema && schema.properties && schema.properties.profiles;
+    assert.ok(profiles && profiles.properties, `${label} must define properties.profiles.properties`);
+    const roleSchemas = [];
+    for (const [presetName, preset] of Object.entries(profiles.properties)) {
+      for (const role of LLM_ROLES) {
+        roleSchemas.push([
+          `profiles.properties.${presetName}.properties.${role}`,
+          preset && preset.properties && preset.properties[role]
+        ]);
+      }
+    }
+    for (const role of LLM_ROLES) {
+      roleSchemas.push([
+        `profiles.additionalProperties.properties.${role}`,
+        profiles.additionalProperties && profiles.additionalProperties.properties && profiles.additionalProperties.properties[role]
+      ]);
+    }
+    for (const [schemaPath, roleSchema] of roleSchemas) {
+      const branches = roleSchema && Array.isArray(roleSchema.anyOf) ? roleSchema.anyOf : [];
+      const objectBranch = branches.find((branch) => branch && branch.type === 'object');
+      const effortSchema = objectBranch && objectBranch.properties && objectBranch.properties.effort;
+      assert.ok(effortSchema && Array.isArray(effortSchema.enum), `${label} ${schemaPath} must declare an effort enum`);
+      assert.deepEqual(
+        [...effortSchema.enum].sort(),
+        EXPECTED_VALID_EFFORTS,
+        `${label} ${schemaPath} effort enum must be the closed enum`
+      );
+    }
+  }
+
+  const tmpDir = makeCheckableProject();
+  try {
+    const cfg = configWithActiveBuiltin('opencode-cheaper', {
+      availableModels: ['opencode-go/beam-contributor', 'opencode-go/subq-savant-1.4-free']
+    });
+    cfg.pr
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

## Step 4 Test Gate (reusable)
- Step 4 test gate passed on the identical tree. Rely on this gate result as evidence for the delivered change.
- Recorded gate: status passed; scope affected; selected suites ; total tests 181; duration 161859 ms.
- Do not rerun the full test suite. You may run affected or targeted suites only.
