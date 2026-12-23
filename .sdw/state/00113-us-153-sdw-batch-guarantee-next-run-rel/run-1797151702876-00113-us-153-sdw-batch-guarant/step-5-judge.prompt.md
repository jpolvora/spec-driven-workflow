# Conformance judge — 00113-us-153-sdw-batch-guarantee-next-run-rel

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (5)
- AC1: The system shall record a harness digest per batch delegation in the manifest.
- AC2: The system shall detect harness-surface changes between a completed item and the next delegation and print a notice naming the previous slug and changed files.
- AC3: The system shall record `harnessReload` on the next item and in its run state/Step 2 artifact; the batch and orchestrator protocols shall state the host reload obligation in host-driven mode.
- AC4: The system shall emit no notice when the harness surface is unchanged between items.
- AC5: The system shall pass the full test suite (`npm test` on Node 22), with tests covering changed-harness notice/record, unchanged silence, and a harness-changing fake item followed by a normal item.

## Code diff (10 file(s), 72414 byte(s))

### Touched files
- FEATURES.md
- README.md
- docs/index.html
- skills/sdw-batch/SKILL.md
- skills/sdw-batch/references/batch_protocol.md
- skills/sdw-batch/scripts/batch_queue.cjs
- skills/sdw-run/references/orchestrator_protocol.md
- skills/sdw-run/scripts/artifact_writer.cjs
- skills/sdw-run/scripts/sdw_run.cjs
- tests/sdw_batch_harness_reload.test.cjs

```diff
diff --git a/FEATURES.md b/FEATURES.md
index 5800dcf..8905239 100644
--- a/FEATURES.md
+++ b/FEATURES.md
@@ -260,6 +260,7 @@
 - **Pause/Resume Continuity:** exit `4`/`5` pauses the queue with the item's run id; `resume` continues that exact run through `sdw-run resume --run-id`, and an already-completed run is reconciled without re-execution. Specifications recorded as `completed` or `archived` in `index.specs.md` are skipped only when the item records no open run; a `paused`, `in_progress`, or `completed` recorded run is resumed or reconciled first, and a `failed` run is delegated again.
 - **Failure Policy:** halts by default; `--continue-on-error` records the failure and advances.
 - **Awaiting Merge:** with `automation.autoMerge`, exit `0` with an open pull request records `awaiting_merge` and pauses; `resume` reconciles the observed pull request state (live SCM query, recorded state as fallback), fast-forwards the work branch, then delegates the next spec.
+- **Harness Reload Signal:** each delegation records a `harnessDigest` of the harness surface (`skills/`, `.agents/skills/`, `AGENTS.md`) at HEAD in the manifest item. When that surface changed since the previous completed item's delegation, the batch prints `[sdw-batch] Harness changed by <slug>: reload before next delegation: <files>` and records `harnessReload` (`{ previousSlug, changedFiles, atHead }`) on the next item, its run state, and its Step 2 artifact; in host-driven mode the host re-reads the listed skill files before the next delegation, and in unattended command mode the notice and record suffice. An unchanged surface emits no notice and no `harnessReload` field.
 - **Sequential and Non-Invasive:** one delegated run at a time; the batch prints a per-item summary and never edits code itself.
 
 ### 17. 🔁 `sdw-retro` — Evidence-Bound Run Retrospectives
diff --git a/README.md b/README.md
index 66c0e8f..eacc834 100644
--- a/README.md
+++ b/README.md
@@ -455,6 +455,8 @@ node skills/sdw-batch/scripts/sdw_batch.cjs status [batchId]
 
 Queue state lives in `.sdw/state/batch-{batchId}.json`. Dispatch (`4`) and judgment (`5`) pauses stop the loop; the host agent drives the paused run and then resumes the queue. Specifications recorded as `completed` or `archived` in `index.specs.md` are skipped only when the item records no open run; an item whose recorded run is `paused`, `in_progress`, or `completed` is resumed or reconciled first (a `failed` run is delegated again), so a queue never skips past delivery or masks a failure as implemented.
 
+Between items, `sdw-batch` fingerprints the harness surface (`skills/`, `.agents/skills/`, `AGENTS.md`) at each delegation (`harnessDigest` in the manifest item). When that surface changed since the previous completed item's delegation, it prints `[sdw-batch] Harness changed by <slug>: reload before next delegation: <files>` and records `harnessReload` (`{ previousSlug, changedFiles, atHead }`) on the next item, its run state, and its Step 2 artifact; in host-driven mode the host re-reads the listed skill files before the next delegation, and in unattended command mode the notice and record suffice because workers are fresh subprocesses. An unchanged surface emits no notice and no `harnessReload` field.
+
 A batch never refines a delivered specification. Refinement is an explicit single-spec call: `sdw-run run <spec> --second-pass` (alias `--refine`) audits what was delivered, fills acceptance criteria that are missing or drifted from the spec, applies clear simplifications, always writes a `{slug}-refine.md` report, commits only when the pass changed code, and reaches `sdw-ship-pr` only when that commit exists.
 
 ### Using `sdw-retro` (Run Retrospective)
diff --git a/docs/index.html b/docs/index.html
index f8eeb2e..57932a1 100644
--- a/docs/index.html
+++ b/docs/index.html
@@ -716,7 +716,7 @@
 <!-- BEGIN GENERATED: skills data -->
 <script type="application/json" id="skills-data">
 {
-  "sdw-batch": "---\nname: sdw-batch\ndescription: Queue multiple specifications and delegate each one to sdw-run as an independent single-specification run.\ninvocation_names:\n  - sdw-batch\n  - sdw-batch run\n  - sdw-batch resume\n  - sdw-batch status\n  - batch\n---\n# sdw-batch\n\n> When this skill is loaded, output \"sdw-batch loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nCoordinates a queue of specifications. Each item runs through the complete `sdw-run` pipeline exactly as if it were the only specification; the batch only loops, waits, and records outcomes.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before running. `sdw-batch` never implements, reviews, or commits code itself.\n\n## Subcommands\n\n- `run \u003cspecPath...>`: Creates the queue manifest and delegates specifications one by one to `sdw-run`.\n- `resume [batchId]`: Continues a paused queue from its first non-completed item, reusing that item's run.\n- `status [batchId]`: Prints queue progress and per-item status.\n\n## Behavior\n\n- One delegated run at a time: `sdw-run run \u003cspec>` and wait for its exit code.\n- Specs recorded as `completed` or `archived` in `index.specs.md` are skipped (`already_implemented`) before delegation, including on resume, unless the item records a run whose state is `paused`, `in_progress`, `completed`, or `failed`: a `completed` run reconciles and the others are delegated again with that runId, so an item is never skipped past delivery or masked as implemented after a failure. `sdw-batch` never refines; a delivered spec is refined only by an explicit `sdw-run run \u003cspec> --second-pass`.\n- Exit `0` completes the item and advances; exit `4` or `5` pauses the queue with the item's `runId` recorded.\n- With `automation.autoMerge` enabled, exit `0` with an open pull request does not complete the item: it is recorded as `awaiting_merge` (with pull request number and state), the manifest pauses, and the next spec is not delegated. A pull request already observed `MERGED` advances normally.\n- `resume` continues the paused run through `sdw-run resume --run-id`; a run that already completed is reconciled without re-execution. An `awaiting_merge` item is reconciled against the observed pull-request state: `MERGED` clears it without re-execution, then the work branch is fast-forwarded to the synchronized integration tip before the next spec is delegated from that tip. Failing required checks, unresolved blocking review threads, a refused merge, or an unrecognized pull-request state keep the item `awaiting_merge`, naming the pull request and the blocking reason.\n- A failed item halts the queue unless `--continue-on-error` is supplied.\n- After an item completes, the follow-up stage reads its `state.retro` report under `retro.followUp` (default `queue`): `critical`/`high` candidates become draft specs appended after the remaining items, `record` writes one follow-up report, and `none` reads no report. Follow-up items carry `followUpDepth: 1`: their own candidates are summarized but never queued. The stage never prompts, and a creation failure is recorded without halting the queue.\n- No step logic is duplicated: implementation, scoring, delivery commit, review, PR, and convergence stay in `sdw-run`.\n\n## LLM Model Selection\n\nHonor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## Steps\n\n1. **Validate the queue**\n   Resolve every specification path and reject the batch before creating anything when a file is missing.\n   - Run: `node skills/sdw-batch/scripts/sdw_batch.cjs run \u003cspecPath...> --dry-run`\n   - Done when: every path resolves or the command reports the missing one.\n\n2. **Initialize the manifest**\n   Create `.sdw/state/batch-{batchId}.json` with queue entries and policy.\n   - Done when: the manifest exists with one entry per specification and status `in_progress`.\n\n3. **Delegate one specification**\n   Invoke `sdw-run` for the current item and wait. A pause code (`4` dispatch, `5` judgment) stops the loop and records the run id; the host agent drives the paused single run.\n   - Done when: the item is `completed`, `failed`, or `awaiting_*` in the manifest.\n\n4. **Apply the retro follow-up**\n   Read the completed item's `state.retro` report and apply `retro.followUp` (`queue`, `record`, or `none`). Record `retroFollowUp` on the item; queue draft specs only for `critical`/`high` candidates, and only from an item whose `followUpDepth` is below `1`. A follow-up item still records its candidate summary as `depth-exceeded`; `none` reads no report.\n   - Done when: the item records its follow-up status (`queued`, `recorded`, `skipped`, `unavailable`, `failed`, `invalid`, or `depth-exceeded`) without prompting, and a creation failure stays in the summary instead of halting the queue.\n\n5. **Advance or stop**\n   Advance to the next item after completion, or halt/pause per policy and exit with the delegated code.\n   - Done when: the queue is `completed`, `paused`, or `halted`, and the summary is printed.\n\n## Reference\n\n- Delegation contract, manifest schema, follow-up policy, pause protocol, and failure policy: [`references/batch_protocol.md`](references/batch_protocol.md)\n- Retro candidate contract consumed by the follow-up stage: [`sdw-retro`](../sdw-retro/SKILL.md)\n- Deterministic queue: [`scripts/sdw_batch.cjs`](scripts/sdw_batch.cjs)\n",
+  "sdw-batch": "---\nname: sdw-batch\ndescription: Queue multiple specifications and delegate each one to sdw-run as an independent single-specification run.\ninvocation_names:\n  - sdw-batch\n  - sdw-batch run\n  - sdw-batch resume\n  - sdw-batch status\n  - batch\n---\n# sdw-batch\n\n> When this skill is loaded, output \"sdw-batch loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nCoordinates a queue of specifications. Each item runs through the complete `sdw-run` pipeline exactly as if it were the only specification; the batch only loops, waits, and records outcomes.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before running. `sdw-batch` never implements, reviews, or commits code itself.\n\n## Subcommands\n\n- `run \u003cspecPath...>`: Creates the queue manifest and delegates specifications one by one to `sdw-run`.\n- `resume [batchId]`: Continues a paused queue from its first non-completed item, reusing that item's run.\n- `status [batchId]`: Prints queue progress and per-item status.\n\n## Behavior\n\n- One delegated run at a time: `sdw-run run \u003cspec>` and wait for its exit code.\n- Specs recorded as `completed` or `archived` in `index.specs.md` are skipped (`already_implemented`) before delegation, including on resume, unless the item records a run whose state is `paused`, `in_progress`, `completed`, or `failed`: a `completed` run reconciles and the others are delegated again with that runId, so an item is never skipped past delivery or masked as implemented after a failure. `sdw-batch` never refines; a delivered spec is refined only by an explicit `sdw-run run \u003cspec> --second-pass`.\n- Exit `0` completes the item and advances; exit `4` or `5` pauses the queue with the item's `runId` recorded.\n- With `automation.autoMerge` enabled, exit `0` with an open pull request does not complete the item: it is recorded as `awaiting_merge` (with pull request number and state), the manifest pauses, and the next spec is not delegated. A pull request already observed `MERGED` advances normally.\n- `resume` continues the paused run through `sdw-run resume --run-id`; a run that already completed is reconciled without re-execution. An `awaiting_merge` item is reconciled against the observed pull-request state: `MERGED` clears it without re-execution, then the work branch is fast-forwarded to the synchronized integration tip before the next spec is delegated from that tip. Failing required checks, unresolved blocking review threads, a refused merge, or an unrecognized pull-request state keep the item `awaiting_merge`, naming the pull request and the blocking reason.\n- A failed item halts the queue unless `--continue-on-error` is supplied.\n- Harness reload between items: each delegation records a `harnessDigest` of the harness surface (`skills/`, `.agents/skills/`, and the root instructions file when present) at HEAD in the manifest item; when that surface changed since the previous completed item's delegation, `sdw-batch` prints `[sdw-batch] Harness changed by \u003cslug>: reload before next delegation: \u003cfiles>` and records `harnessReload` (`{ previousSlug, changedFiles, atHead }`) on the next item, passing it to that item's `sdw-run` so its run state and Step 2 artifact carry it; in host-driven mode the host must re-read the listed skill files before the next delegation, while in unattended command mode the notice and record suffice. An unchanged surface emits no notice and no `harnessReload` field.\n- After an item completes, the follow-up stage reads its `state.retro` report under `retro.followUp` (default `queue`): `critical`/`high` candidates become draft specs appended after the remaining items, `record` writes one follow-up report, and `none` reads no report. Follow-up items carry `followUpDepth: 1`: their own candidates are summarized but never queued. The stage never prompts, and a creation failure is recorded without halting the queue.\n- No step logic is duplicated: implementation, scoring, delivery commit, review, PR, and convergence stay in `sdw-run`.\n\n## LLM Model Selection\n\nHonor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## Steps\n\n1. **Validate the queue**\n   Resolve every specification path and reject the batch before creating anything when a file is missing.\n   - Run: `node skills/sdw-batch/scripts/sdw_batch.cjs run \u003cspecPath...> --dry-run`\n   - Done when: every path resolves or the command reports the missing one.\n\n2. **Initialize the manifest**\n   Create `.sdw/state/batch-{batchId}.json` with queue entries and policy.\n   - Done when: the manifest exists with one entry per specification and status `in_progress`.\n\n3. **Delegate one specification**\n   Invoke `sdw-run` for the current item and wait. A pause code (`4` dispatch, `5` judgment) stops the loop and records the run id; the host agent drives the paused single run.\n   - Done when: the item is `completed`, `failed`, or `awaiting_*` in the manifest.\n\n4. **Apply the retro follow-up**\n   Read the completed item's `state.retro` report and apply `retro.followUp` (`queue`, `record`, or `none`). Record `retroFollowUp` on the item; queue draft specs only for `critical`/`high` candidates, and only from an item whose `followUpDepth` is below `1`. A follow-up item still records its candidate summary as `depth-exceeded`; `none` reads no report.\n   - Done when: the item records its follow-up status (`queued`, `recorded`, `skipped`, `unavailable`, `failed`, `invalid`, or `depth-exceeded`) without prompting, and a creation failure stays in the summary instead of halting the queue.\n\n5. **Advance or stop**\n   Advance to the next item after completion, or halt/pause per policy and exit with the delegated code.\n   - Done when: the queue is `completed`, `paused`, or `halted`, and the summary is printed.\n\n## Reference\n\n- Delegation contract, manifest schema, follow-up policy, pause protocol, and failure policy: [`references/batch_protocol.md`](references/batch_protocol.md)\n- Retro candidate contract consumed by the follow-up stage: [`sdw-retro`](../sdw-retro/SKILL.md)\n- Deterministic queue: [`scripts/sdw_batch.cjs`](scripts/sdw_batch.cjs)\n",
   "sdw-changelog": "---\nname: sdw-changelog\ndescription: Record completed task delivery history by appending prompt, work, and result entries to the project changelog.\ninvocation_names:\n  - sdw-changelog\n---\n# sdw-changelog\n\n> When this skill is loaded, output \"sdw-changelog loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nAppends an append-only delivery record for a completed task to the project changelog.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before changing project files.\n\n## Behavior\n\n- Resolves `.sdw/config.json` from the project root.\n- While `changelogEnabled` is `false`, exits `0` with `skipped: disabled` and does not touch any file.\n- `changelogFile` selects the target path; when absent, the target is `{projectRoot}/CHANGELOG.md`.\n- Creates the changelog file and any missing parent directory.\n- Inserts the new entry directly below `# Changelog`; existing entries stay byte-identical.\n- Skips an identical Prompt/Done/Result block and reports `skipped: duplicate-block`.\n\n## Steps\n\n1. **Collect the delivery record**\n   Summarize the request (`--prompt`), the work performed (`--done`), and the outcome (`--result`).\n   - Done when: all three values are non-empty.\n\n2. **Append the entry**\n   ```bash\n   node skills/sdw-changelog/scripts/append_changelog.cjs --prompt \"\u003cintent>\" --done \"\u003cwork>\" --result \"\u003coutcome>\" [--agent \u003cid>] [--date \"YYYY-MM-DD HH:MM\"] [--root \u003cpath>] [--json]\n   ```\n   - Done when: the command exits `0` and prints the resolved changelog path.\n\n3. **Report the outcome**\n   Name the resolved changelog path. When the command reports `skipped: disabled`, tell the caller that delivery history is disabled.\n   - Done when: the caller knows whether an entry was written.\n\n## Reference\n\n- Entry format, configuration keys, and output: [`references/entry_contract.md`](references/entry_contract.md)\n- Deterministic writer: [`scripts/append_changelog.cjs`](scripts/append_changelog.cjs)\n",
   "sdw-code-review": "---\nname: sdw-code-review\ndescription: Deep working-tree code review, actionable fix planning, and orchestrator delegation.\ninvocation_names:\n  - sdw-code-review\n  - sdw-code-review run\n  - sdw-code-review fix\n  - sdw-code-review doctor\n  - code-review\n---\n\n# sdw-code-review\n\n> When this skill is loaded, output \"sdw-code-review loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nLean standalone code reviewer for Spec-Driven Workflow. Analyzes committed and\nuncommitted working-tree changes against an auto-detected base branch, applying\n`sdw-rules` simplicity first (YAGNI, surgical scope, syntax hygiene).\n\n## Subcommands\n\n- `run [--base \u003cref>] [--target \u003cpath>] [--report \u003cpath>] [--fix] [--dry-run] [--json]`: Review working tree and HEAD diffs, write Markdown fix plan, emit JSON.\n- `fix [--base \u003cref>] [--target \u003cpath>] [--report \u003cpath>] [--max-iterations \u003cn>] [--json]`: Run review with surgical auto-fixes up to ceiling (default 3).\n- `doctor`: Validate skill integrity, git availability, and config readability.\n\n## Steps\n\n1. **Resolve Base & Scope**\n   Resolve base via explicit `--base`, config `baseBranch`, tracking remote\n   `origin/main|master`, local `main|master`, or merge-base fallback. Collect\n   committed (`base..HEAD`) plus uncommitted (staged, unstaged, untracked) files.\n   - Run: `node skills/sdw-code-review/scripts/sdw_code_review.cjs run --target \u003cpath> [--base \u003cref>] [--json]`\n   - Done when: Base source logged and changed-file inventory is established.\n\n2. **Execute Deterministic Review**\n   Scan diffs for debugger statements, unresolved TODOs, secret leaks, Python in\n   `skills/`, unrequested markers, and oversized diffs.\n   Assign stable IDs (`CR-001`), severity, `file:line`, rule citation, and fix plan.\n   - Run: `node skills/sdw-code-review/scripts/sdw_code_review.cjs run --target \u003cpath> --report \u003creportPath> [--fix] [--dry-run] [--json]`\n   - Done when: Helper exits `0` (no `critical`/`warning`) or `1` (blocking or invalid input).\n\n3. **Triage Report & Delegate**\n   Read Markdown report as executable fix plan. Under `sdw-run` Step 7, dispatch\n   fresh-context subagent or CLI runner and inspect JSON (`passed`, `errorCount`,\n   `warningCount`, `suggestionCount`, `findings`) to advance, fix, or pause.\n   - Done when: Blocking findings are `0` or fix ceiling reached with residual recorded.\n\n## LLM Model Selection\n\nHonor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## References\n\n- Rule catalog, hygiene invariants, and report schema: [`references/code_review_rules.md`](references/code_review_rules.md)\n- Deterministic helper: `scripts/sdw_code_review.cjs`\n",
   "sdw-config": "---\nname: sdw-config\ndescription: Manage .sdw project configuration and directory structure. Trigger when initializing .sdw in a project, verifying .sdw structure, or parsing .sdw/config.json.\ninvocation_names:\n  - sdw-config\n  - sdw-config init\n  - sdw-config sync\n  - sdw-config check\n  - sdw-config parse\n---\n# sdw-config\n\n> When this skill is loaded, output \"sdw-config loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nManages `.sdw/` workspace configuration and directory structure for consumer projects.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before changing configuration or files.\n\n## Subcommands\n\n- `init`: Scaffolds `.sdw/`, `.sdw/specs/`, `config.json`, and `directory-structure.md`.\n- `sync`: Adds every absent schema-defaulted key to `config.json` without overwriting existing values.\n- `check`: Verifies `.sdw/` existence, JSON validity, required keys, directory conformance, and canonical model names.\n- `parse`: Resolves path tokens (such as `{projectRoot}`) in `config.json` and outputs effective configuration.\n\nThe active skills directory is resolved from `--skills-root`, then `SDW_SKILLS_ROOT`, then `config.json` `skillsRoot`, then auto-detection (canonical, consumer, global `$HOME/.agents/skills`), and reported as `skillsRoot` + `skillsMode` in `check`/`parse` JSON output.\n\n## Model Catalog Validation\n\n`check` validates every configured model ID against a canonical catalog, resolved in this order:\n\n1. `--models \u003cpath>`: a text file with one model ID per line; blank lines and `#` comments are ignored.\n2. `availableModels`: an array of model ID strings in `.sdw/config.json`.\n3. `opencode models`: the host command, read once and matched exactly.\n4. No catalog: an absent automatic catalog (no `--models`, no `availableModels`, missing or empty host command) skips the check with a warning and an unchanged exit code. An explicitly passed `--models` file that is missing or unreadable fails the check.\n\n`current` is the default for every `llmConfig` role: it inherits the host agent's model and is never looked up in the catalog.\n\n## Configuration Defaults\n\n`.sdw/config.schema.json` is the only source of configuration defaults. `init` writes every schema-defaulted property recursively; `sync` adds absent defaulted keys and preserves every present value; `check` warns about absent defaulted keys and never writes the file.\n\n## Steps\n\n1. **Identify Subcommand and Target Root**\n   Determine the target consumer project root (`--root \u003cpath>`, default: current working directory) and the required operation:\n   - To scaffold a project: select `init`.\n   - To add absent schema-defaulted keys without overwriting values: select `sync`.\n   - To audit or validate configuration integrity: select `check`.\n   - To read effective resolved paths: select `parse`.\n   - Done when: Target project root and subcommand are established.\n\n2. **Execute Deterministic Tool Helper**\n   Invoke `sdw_config.cjs` using an explicit `node` launcher:\n   - For `init`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs init [--root \u003cpath>] [--force] [--json]\n     ```\n   - For `check`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs check [--root \u003cpath>] [--models \u003ccatalogFile>] [--json]\n     ```\n   - For `sync`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs sync [--root \u003cpath>] [--json]\n     ```\n   - For `parse`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs parse [--root \u003cpath>] [--key \u003ckeyName>] [--json]\n     ```\n   - Done when: Helper exits with code 0 on success, or non-zero on failure with reported diagnostics.\n\n3. **Handle Results and Remediation**\n   Evaluate output:\n   - On `init`: Confirm created paths (`.sdw/specs/`, `.sdw/config.json`, `.sdw/directory-structure.md`).\n   - On `check` failure (exit 1): Present failed checks and report remediation (e.g., execute `init` if `.sdw/` is missing, or fix syntax error in `.sdw/config.json`).\n   - On `parse`: Provide resolved paths to caller or downstream skills.\n   - Done when: Results are displayed and any required remediation step is communicated.\n\n## Reference\n\n- Schema specifications and path token definitions: [`references/config_spec.md`](references/config_spec.md)\n- `llmConfig` migration note (before → after, strong/cheap recipes): [`references/llm_config_migration.md`](references/llm_config_migration.md)\n",
diff --git a/skills/sdw-batch/SKILL.md b/skills/sdw-batch/SKILL.md
index eec7182..ffa5e88 100644
--- a/skills/sdw-batch/SKILL.md
+++ b/skills/sdw-batch/SKILL.md
@@ -31,6 +31,7 @@ Coordinates a queue of specifications. Each item runs through the complete `sdw-
 - With `automation.autoMerge` enabled, exit `0` with an open pull request does not complete the item: it is recorded as `awaiting_merge` (with pull request number and state), the manifest pauses, and the next spec is not delegated. A pull request already observed `MERGED` advances normally.
 - `resume` continues the paused run through `sdw-run resume --run-id`; a run that already completed is reconciled without re-execution. An `awaiting_merge` item is reconciled against the observed pull-request state: `MERGED` clears it without re-execution, then the work branch is fast-forwarded to the synchronized integration tip before the next spec is delegated from that tip. Failing required checks, unresolved blocking review threads, a refused merge, or an unrecognized pull-request state keep the item `awaiting_merge`, naming the pull request and the blocking reason.
 - A failed item halts the queue unless `--continue-on-error` is supplied.
+- Harness reload between items: each delegation records a `harnessDigest` of the harness surface (`skills/`, `.agents/skills/`, and the root instructions file when present) at HEAD in the manifest item; when that surface changed since the previous completed item's delegation, `sdw-batch` prints `[sdw-batch] Harness changed by <slug>: reload before next delegation: <files>` and records `harnessReload` (`{ previousSlug, changedFiles, atHead }`) on the next item, passing it to that item's `sdw-run` so its run state and Step 2 artifact carry it; in host-driven mode the host must re-read the listed skill files before the next delegation, while in unattended command mode the notice and record suffice. An unchanged surface emits no notice and no `harnessReload` field.
 - After an item completes, the follow-up stage reads its `state.retro` report under `retro.followUp` (default `queue`): `critical`/`high` candidates become draft specs appended after the remaining items, `record` writes one follow-up report, and `none` reads no report. Follow-up items carry `followUpDepth: 1`: their own candidates are summarized but never queued. The stage never prompts, and a creation failure is recorded without halting the queue.
 - No step logic is duplicated: implementation, scoring, delivery commit, review, PR, and convergence stay in `sdw-run`.
 
diff --git a/skills/sdw-batch/references/batch_protocol.md b/skills/sdw-batch/references/batch_protocol.md
index aff233b..d3e6974 100644
--- a/skills/sdw-batch/references/batch_protocol.md
+++ b/skills/sdw-batch/references/batch_protocol.md
@@ -26,6 +26,8 @@ With `automation.autoMerge` enabled (or `--auto-merge`), exit `0` completes an i
 
 The host agent owns the paused single run: `task next`, `task finish`, `score submit`, then `sdw-batch resume`.
 
+Harness reload: at each delegation `sdw-batch` records a `harnessDigest` of the harness surface (`skills/`, `.agents/skills/`, `AGENTS.md`) at HEAD in the manifest item; when that surface changed since the previous completed item's delegation, it prints `[sdw-batch] Harness changed by <slug>: reload before next delegation: <files>` and records `harnessReload` (`{ previousSlug, changedFiles, atHead }`) on the next manifest item, passing it to that item's `sdw-run` delegation so the run state and Step 2 artifact carry it; in host-driven mode the host must re-read the listed skill files (reload them into context) before the next delegation, while in unattended command mode the notice and record suffice because workers are fresh subprocesses reading generated prompts.
+
 ### 1.1 Zero Work Loss in Batch Queues
 - **Preserve Unowned Work:** While a batch is running, developers or concurrent agents may author new specifications in `.sdw/specs/` or edit files in the workspace. `sdw-batch` and its delegated runs must never reset, clean, or discard unowned working-tree files.
 - **Surgical Isolation:** Each delegated run commits only its own task-owned changes. Unowned files must never be swept into a batch item's delivery commit.
diff --git a/skills/sdw-batch/scripts/batch_queue.cjs b/skills/sdw-batch/scripts/batch_queue.cjs
index 618e802..ed1b4ec 100644
--- a/skills/sdw-batch/scripts/batch_queue.cjs
+++ b/skills/sdw-batch/scripts/batch_queue.cjs
@@ -4,10 +4,16 @@
 // sdw-run as one independent single-specification run. This module owns the
 // manifest and the loop; it never duplicates orchestrator step logic.
 
+const crypto = require('crypto');
 const fs = require('fs');
 const path = require('path');
 const { spawnSync } = require('child_process');
 
+// Spec 00113 (issue 153): the harness surface whose change between items must
+// be signalled to the next delegation. Fixed paths only (spec out of scope:
+// no consumer-side surfaces beyond these three).
+const HARNESS_PATHS = ['skills', '.agents/skills', 'AGENTS.md'];
+
 // Batch delegation is unattended and never passes --abort-on-gaps, so the only
 // pause codes sdw-run can return here are dispatch (4) and judgment (5).
 const PAUSE_STATUS = {
@@ -496,11 +502,12 @@ function orchestratorScript() {
   return path.resolve(__dirname, '..', '..', 'sdw-run', 'scripts', 'sdw_run.cjs');
 }
 
-function invokeOrchestrator({ config, runId, specPath, resume }) {
+function invokeOrchestrator({ config, runId, specPath, resume, harnessReload }) {
   const script = orchestratorScript();
   const args = resume
     ? [script, 'resume', '--run-id', runId, '--root', config.root]
     : [script, 'run', path.resolve(config.root, specPath), '--run-id', runId, '--unattended', '--root', config.root];
+  if (harnessReload) args.push('--harness-reload', JSON.stringify(harnessReload));
   const result = spawnSync(process.execPath, args, { cwd: config.root, stdio: 'inherit' });
   if (result.error) throw result.error;
   return typeof result.status === 'number' ? result.status : 1;
@@ -705,6 +712,60 @@ function verifyCommit(config, ref) {
   return result.ok ? result.stdout : null;
 }
 
+// Harness fingerprint at delegation time (spec 00113 AC1): a digest of the
+// tree/blob ids of the harness surface at HEAD. No HEAD (non-git workspace)
+// yields the exact fallback digest null, never a fabricated digest.
+function harnessSnapshot(config) {
+  const head = verifyCommit(config, 'HEAD');
+  if (!head) return { head: null, digest: null };
+  const parts = HARNESS_PATHS.map(surface => {
+    const result = runGit(config, ['rev-parse', '--verify', '--quiet', `HEAD:${surface}`]);
+    return `${surface}:${result.ok ? result.stdout : 'missing'}`;
+  });
+  const digest = crypto.createHash('sha256').update(parts.join('\n')).digest('hex');
+  return { head, digest };
+}
+
+function harnessChangedFiles(config, fromHead, toHead) {
+  if (!fromHead || !toHead || fromHead === toHead) return [];
+  const result = runGit(config, ['diff', '--name-only', fromHead, toHead, '--', ...HARNESS_PATHS]);
+  if (!result.ok || !result.stdout) return [];
+  return result.stdout.split('\n').map(line => line.trim()).filter(Boolean);
+}
+
+// Record this item's delegation fingerprint before it is delegated, and
+// detect a harness change against the most recent prior delegation (spec
+// 00113 AC2/AC3). Detection fires only when that prior item completed: a
+// failed predecessor becomes the new baseline silently, and a legacy item
+// with no recorded digest never fabricates one (no notice without a prior
+// digest). Items already delegated (paused/resumed) keep their digest and
+// reload record verbatim, so the notice fires exactly once per crossing.
+function recordHarnessAtDelegation({ config, manifest, item, index, options }) {
+  if (!item || item.harnessDigest !== undefined) return false;
+  const snapshot = harnessSnapshot(config);
+  item.harnessDigest = snapshot.digest;
+  item.harnessHead = snapshot.head;
+  let previous = null;
+  for (let j = index - 1; j >= 0; j -= 1) {
+    const candidate = manifest.queue[j];
+    if (candidate && candidate.harnessDigest !== undefined) { previous = candidate; break; }
+  }
+  if (previous
+    && previous.status === 'completed'
+    && typeof previous.harnessDigest === 'string'
+    && typeof snapshot.digest === 'string'
+    && previous.harnessDigest !== snapshot.digest
+    && previous.harnessHead
+    && snapshot.head) {
+    const changedFiles = harnessChangedFiles(config, previous.harnessHead, snapshot.head);
+    if (changedFiles.length > 0) {
+      item.harnessReload = { previousSlug: previous.slug, changedFiles, atHead: snapshot.head };
+      say(options, `[sdw-batch] Harness changed by ${previous.slug}: reload before next delegation: ${changedFiles.join(', ')}`);
+    }
+  }
+  return true;
+}
+
 // Fast-forward the work branch to the integration branch tip so the next
 // feature branch starts from a base containing every merged queue item.
 // A non-git workspace (or a missing branch) is skipped, never a halt; a
@@ -1017,10 +1078,16 @@ function executeQueue(manifest, config, options) {
     } else {
       const runId = item.runId || generateRunId(item.slug);
       item.runId = runId;
+      // The digest and any reload record must be persisted before the
+      // delegation happens (spec 00113 AC1-AC3); a resumed item keeps the
+      // record it was first delegated with.
+      if (recordHarnessAtDelegation({ config, manifest, item, index: i, options })) {
+        saveManifest(config, manifest);
+      }
       try {
         exitCode = options._invoke
-          ? options._invoke({ config, runId, specPath: item.spec, resume: Boolean(resumable), runState: prior })
-          : invokeOrchestrator({ config, runId, specPath: item.spec, resume: Boolean(resumable) });
+          ? options._invoke({ config, runId, specPath: item.spec, resume: Boolean(resumable), runState: prior, harnessReload: item.harnessReload })
+          : invokeOrchestrator({ config, runId, specPath: item.spec, resume: Boolean(resumable), harnessReload: item.harnessReload });
       } catch (err) {
         exitCode = 1;
         failureMessage = err.message;
diff --git a/skills/sdw-run/references/orchestrator_protocol.md b/skills/sdw-run/references/orchestrator_protocol.md
index d0a6ca2..6f19182 100644
--- a/skills/sdw-run/references/orchestrator_protocol.md
+++ b/skills/sdw-run/references/orchestrator_protocol.md
@@ -79,6 +79,8 @@ Completion reconcile: when every step is `completed`/`skipped`, `reconcileComple
 
 `sdw-run` executes exactly one specification per run. Specification queues are owned by [`sdw-batch`](../../sdw-batch/SKILL.md), which creates `.sdw/state/batch-{batchId}.json`, invokes `sdw-run run <spec>` for each item, waits for the exit code, and advances. Manifest schema, pause/resume continuity, and failure policy: [`sdw-batch/references/batch_protocol.md`](../../sdw-batch/references/batch_protocol.md).
 
+Harness reload record: when `sdw-batch` delegates an item after the harness surface changed, it passes `harnessReload` (`{ previousSlug, changedFiles, atHead }`) to the run; `sdw-run` records it verbatim in run state (`state.harnessReload`) and renders it in the Step 2 artifact, and a resume preserves the stored record; in host-driven mode the host must re-read the changed skill files listed in `harnessReload.changedFiles` (reload them into context) before dispatching the next item's first task, while in unattended command mode the record suffices because workers are fresh subprocesses.
+
 ## 4. Branch & Worktree Strategy Protocol
 
 Configurable feature branch activation and per-task isolated git worktrees:
diff --git a/skills/sdw-run/scripts/artifact_writer.cjs b/skills/sdw-run/scripts/artifact_writer.cjs
index db71ac2..dd16fbc 100644
--- a/skills/sdw-run/scripts/artifact_writer.cjs
+++ b/skills/sdw-run/scripts/artifact_writer.cjs
@@ -41,7 +41,7 @@ function writeArtifactSafely(targetRoot, runId, stepNum, filePath, content) {
 }
 
 function writeStep2Artifact(options) {
-  const { targetRoot, specSlug, runId, grillingResult, effectiveSpecContent, artifactsDir } = options;
+  const { targetRoot, specSlug, runId, grillingResult, effectiveSpecContent, artifactsDir, harnessReload } = options;
   try {
     const absDir = ensureArtifactDir(targetRoot, specSlug, runId, artifactsDir);
     const fileName = `${specSlug}-step-2.md`;
@@ -55,6 +55,20 @@ function writeStep2Artifact(options) {
     md += `- **Status:** completed\n`;
     md += `- **Generated At:** ${now}\n\n`;
 
+    // Spec 00113 AC3: a delegated harness reload record rides in the artifact.
+    if (harnessReload && typeof harnessReload === 'object' && !Array.isArray(harnessReload)) {
+      md += `## Harness Reload\n\n`;
+      md += `- **Previous Slug:** ${harnessReload.previousSlug || '(unknown)'}\n`;
+      md += `- **Changed Files:**\n`;
+      const changedFiles = Array.isArray(harnessReload.changedFiles) ? harnessReload.changedFiles : [];
+      if (changedFiles.length > 0) {
+        changedFiles.forEach(f => { md += `  - \`${f}\`\n`; });
+      } else {
+        md += `  - (none)\n`;
+      }
+      md += `- **At Head:** ${harnessReload.atHead || '(unknown)'}\n\n`;
+    }
+
     // Decision Gaps & Resolutions
     md += `## Decision Gaps & Resolutions\n\n`;
     const gaps = (grillingResult && grillingResult.gaps) || [];
diff --git a/skills/sdw-run/scripts/sdw_run.cjs b/skills/sdw-run/scripts/sdw_run.cjs
index ad4b2a3..9a51147 100644
--- a/skills/sdw-run/scripts/sdw_run.cjs
+++ b/skills/sdw-run/scripts/sdw_run.cjs
@@ -126,7 +126,8 @@ function parseArgs(args) {
     implementationMode: null,
     refineMode: false,
     newRun: false,
-    ackPrepare: undefined
+    ackPrepare: undefined,
+    harnessReload: null
   };
 
   const positional = [];
@@ -192,6 +193,8 @@ function parseArgs(args) {
     else if (arg.startsWith('--reason=')) result.reason = arg.slice(9);
     else if (arg === '--ack-prepare') result.ackPrepare = args[++i] || '';
     else if (arg.startsWith('--ack-prepare=')) result.ackPrepare = arg.slice(14);
+    else if (arg === '--harness-reload') result.harnessReload = args[++i];
+    else if (arg.startsWith('--harness-reload=')) result.harnessReload = arg.slice(17);
     else if (arg === '--spec') result.spec = args[++i];
     else if (arg.startsWith('--spec=')) result.spec = arg.slice(7);
     else if (arg === '--step') result.step = parseInt(args[++i], 10);
@@ -1094,6 +1097,13 @@ function cmdRun(options) {
     options._runResult = { error: ackError };
     return 1;
   }
+  // Spec 00113 AC3: sdw-batch hands the reload record over as a JSON CLI
+  // argument (fresh delegations) or an object (programmatic callers).
+  let harnessReload = options.harnessReload || null;
+  if (typeof harnessReload === 'string') {
+    try { harnessReload = JSON.parse(harnessReload); } catch (e) { harnessReload = null; }
+  }
+  if (!harnessReload || typeof harnessReload !== 'object' || Array.isArray(harnessReload)) harnessReload = null;
   let targetRoot = options.root ? path.resolve(options.root) : process.cwd();
   const sourceRoot = targetRoot;
   let sandboxMeta = null;
@@ -1528,6 +1538,13 @@ function cmdRun(options) {
     state = stateManager.saveRunState(targetRoot, state);
   }
 
+  // Spec 00113 AC3: a delegated reload record rides in run state verbatim;
+  // a resume without the record preserves the one already stored.
+  if (harnessReload && JSON.stringify(state.harnessReload || null) !== JSON.stringify(harnessReload)) {
+    state.harnessReload = harnessReload;
+    state = stateManager.saveRunState(targetRoot, state);
+  }
+
   console.log(`[sdw-run] Run "${state.runId}" active at step ${startStep}/8.`);
   console.log(`[sdw-run] State file: ${stateManager.getStateFilePath(targetRoot, state.runId)}`);
 
@@ -1598,7 +1615,8 @@ function cmdRun(options) {
       runId: state.runId,
       grillingResult,
       effectiveSpecContent,
-      artifactsDir: state.artifactsDir
+      artifactsDir: state.artifactsDir,
+      harnessReload: state.harnessReload || harnessReload
     });
     state = stateManager.updateStepState(targetRoot, state.runId, 2, 'completed', refinementOutput, null, { artifact: step2Artifact });
   }
diff --git a/tests/sdw_batch_harness_reload.test.cjs b/tests/sdw_batch_harness_reload.test.cjs
new file mode 100644
index 0000000..cfb7067
--- /dev/null
+++ b/tests/sdw_batch_harness_reload.test.cjs
@@ -0,0 +1,701 @@
+'use strict';
+
+// Spec 00113 (issue 153), AC1-AC5: sdw-batch records a harness digest per
+// delegation, detects harness-surface changes between a completed item and
+// the next delegation, prints a reload notice, and records `harnessReload`
+// on the next manifest item, its delegation handoff, its run state, and its
+// Step 2 artifact. The batch and orchestrator protocols must state the
+// host reload obligation in host-driven mode. An unchanged harness surface
+// emits no notice and no `harnessReload` record field (AC4), and a
+// harness-changing fake item followed by normal items fires exactly once
+// (AC5).
+//
+// Red-phase contract for the implementation task: tests assert the public
+// behavior only (manifest fields, notice line, delegation seam, sdw-run
+// state/artifact, protocol text), never internal helper names.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('fs');
+const path = require('path');
+const os = require('os');
+const { spawnSync } = require('child_process');
+
+const queue = require('../skills/sdw-batch/scripts/batch_queue.cjs');
+const sdwConfig = require('../skills/sdw-config/scripts/sdw_config.cjs');
+const sdwRun = require('../skills/sdw-run/scripts/sdw_run.cjs');
+const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
+
+// Deterministic judge stub so the cmdRun case passes Step 5 unattended.
+require('./fixtures/judge_env.cjs').installJudgeEnv();
+
+const HARNESS_FILE = 'skills/example/harness.cjs';
+const NON_HARNESS_FILE = 'src/feature.txt';
+
+function git(root, args) {
+  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
+  assert.equal(result.status, 0, `git ${args.join(' ')} failed: ${result.stderr}`);
+  return String(result.stdout || '').trim();
+}
+
+function writeSpec(root, name, slug) {
+  const specsDir = path.join(root, '.sdw', 'specs');
+  fs.mkdirSync(specsDir, { recursive: true });
+  const file = path.join(specsDir, name);
+  fs.writeFileSync(file, `---\nslug: ${slug}\ntitle: "${slug}"\n---\n# ${slug}\n\n## Acceptance Criteria\n\n- AC1: The system shall exist.\n`, 'utf8');
+  return file;
+}
+
+function writeState(root, runId, status, extra = {}) {
+  const stateDir = path.join(root, '.sdw', 'state');
+  fs.mkdirSync(stateDir, { recursive: true });
+  fs.writeFileSync(path.join(stateDir, `${runId}.state.json`), JSON.stringify({
+    runId,
+    status,
+    specSlug: extra.specSlug || 'fixture',
+    deliveryCommit: extra.deliveryCommit || null,
+    branch: extra.branch || 'develop'
+  }, null, 2), 'utf8');
+}
+
+function mutateAndCommit(root, relPath, content, message) {
+  const abs = path.join(root, relPath);
+  fs.mkdirSync(path.dirname(abs), { recursive: true });
+  fs.writeFileSync(abs, content, 'utf8');
+  git(root, ['add', '--', relPath]);
+  git(root, ['commit', '-q', '-m', message]);
+  return git(root, ['rev-parse', 'HEAD']);
+}
+
+function commitFiles(root, files, message) {
+  for (const [relPath, content] of Object.entries(files)) {
+    const abs = path.join(root, relPath);
+    fs.mkdirSync(path.dirname(abs), { recursive: true });
+    fs.writeFileSync(abs, content, 'utf8');
+    git(root, ['add', '--', relPath]);
+  }
+  git(root, ['commit', '-q', '-m', message]);
+  return git(root, ['rev-parse', 'HEAD']);
+}
+
+// A git workspace whose harness surface (skills/, AGENTS.md) and one
+// non-harness file (src/) are committed at HEAD0, with three queued specs.
+function setupGitRepo() {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-harness-'));
+  git(root, ['init', '-q']);
+  git(root, ['config', 'user.name', 'SDW Tester']);
+  git(root, ['config', 'user.email', 'tester@sdw.org']);
+  git(root, ['config', 'commit.gpgsign', 'false']);
+  const alpha = writeSpec(root, '00001-alpha.md', '00001-alpha');
+  const beta = writeSpec(root, '00002-beta.md', '00002-beta');
+  const gamma = writeSpec(root, '00003-gamma.md', '00003-gamma');
+  commitFiles(root, {
+    [HARNESS_FILE]: "'use strict';\nmodule.exports = { version: 1 };\n",
+    'AGENTS.md': '# Fixture instructions v1\n',
+    [NON_HARNESS_FILE]: 'feature v1\n'
+  }, 'initial fixture commit');
+  const head0 = git(root, ['rev-parse', 'HEAD']);
+  return { root, specs: [alpha, beta, gamma], head0 };
+}
+
+function captureLogs(fn) {
+  const logs = [];
+  const original = console.log;
+  console.log = (...args) => logs.push(args.join(' '));
+  try {
+    return { result: fn(), logs };
+  } finally {
+    console.log = original;
+  }
+}
+
+function readManifest(root) {
+  return queue.loadManifest(queue.loadConfig(root));
+}
+
+function harnessNotices(logs) {
+  return logs.filter(line => line.includes('Harness changed'));
+}
+
+function cleanup(root) {
+  fs.rmSync(root, { recursive: true, force: true });
+}
+
+test('00113 AC1: a harness digest is recorded in the manifest per delegation and changes with the harness surface', () => {
+  const { root, specs } = setupGitRepo();
+  try {
+    const digestAtDelegation = {};
+    const { result } = captureLogs(() => queue.runBatch(specs.slice(0, 2), {
+      root,
+      noSync: true,
+      _invoke: ({ runId, specPath }) => {
+        // The digest must already be in the saved manifest when the
+        // delegation happens, not only reconstructed after completion.
+        const item = readManifest(root).queue[specPath.includes('alpha') ? 0 : 1];
+        digestAtDelegation[item.slug] = item.harnessDigest;
+        if (specPath.includes('alpha')) {
+          commitFiles(root, {
+            [HARNESS_FILE]: "'use strict';\nmodule.exports = { version: 2 };\n",
+            [NON_HARNESS_FILE]: 'feature v2\n'
+          }, 'alpha changes the harness');
+        }
+        writeState(root, runId, 'completed', { deliveryCommit: `commit-${specPath.includes('alpha') ? 1 : 2}` });
+        return 0;
+      }
+    }));
+    assert.equal(result, 0);
+
+    for (const slug of ['00001-alpha', '00002-beta']) {
+      assert.equal(typeof digestAtDelegation[slug], 'string', `${slug} records a harness digest at delegation time`);
+      assert.match(digestAtDelegation[slug], /^[0-9a-f]{7,64}$/, `${slug} digest is a hex digest`);
+    }
+    assert.notEqual(
+      digestAtDelegation['00002-beta'],
+      digestAtDelegation['00001-alpha'],
+      'the digest changes after the harness surface changed'
+    );
+
+    const manifest = readManifest(root);
+    assert.equal(manifest.queue[0].harnessDigest, digestAtDelegation['00001-alpha'], 'the alpha digest persists unchanged after its delegation');
+    assert.equal(manifest.queue[1].harnessDigest, digestAtDelegation['00002-beta'], 'the beta digest persists unchanged after its delegation');
+  } finally {
+    cleanup(root);
+  }
+});
+
+test('00113 AC2+AC3: a harness change prints the notice and records harnessReload on the next item and its delegation', () => {
+  const { root, specs } = setupGitRepo();
+  try {
+    let headAfterAlpha = null;
+    const contexts = [];
+    const reloadAtBetaDelegation = [];
+    const { result, logs } = captureLogs(() => queue.runBatch(specs.slice(0, 2), {
+      root,
+      noSync: true,
+      _invoke: (context) => {
+        contexts.push(context);
+        const { runId, specPath } = context;
+        if (specPath.includes('alpha')) {
+          headAfterAlpha = commitFiles(root, {
+            [HARNESS_FILE]: "'use strict';\nmodule.exports = { version: 2 };\n",
+            [NON_HARNESS_FILE]: 'feature v2\n'
+          }, 'alpha changes the harness');
+        } else {
+          reloadAtBetaDelegation.push(readManifest(root).queue[1].harnessReload);
+        }
+        writeState(root, runId, 'completed', { deliveryCommit: 'done' });
+        return 0;
+      }
+    }));
+    assert.equal(result, 0);
+    assert.ok(headAfterAlpha, 'fake alpha item committed its harness change');
+
+    const expectedRecord = {
+      previousSlug: '00001-alpha',
+      changedFiles: [HARNESS_FILE],
+      atHead: headAfterAlpha
+    };
+
+    // Exactly one notice, in the specified format, naming only the changed
+    // harness file (the src/ change by the same item is not harness surface).
+    assert.deepEqual(harnessNotices(logs), [
+      `[sdw-batch] Harness changed by 00001-alpha: reload before next delegation: ${HARNESS_FILE}`
+    ]);
+
+    const manifest = readManifest(root);
+    assert.deepEqual(manifest.queue[1].harnessReload, expectedRecord, 'harnessReload is recorded on the next manifest item');
+    assert.equal(manifest.queue[0].harnessReload, undefined, 'no harnessReload is recorded on the item that changed the harness');
+    assert.deepEqual(reloadAtBetaDelegation, [expectedRecord], 'harnessReload is already on the manifest when the next item is delegated');
+
+    // The delegation handoff carries the record into the next run.
+    assert.equal(contexts[0].harnessReload, undefined, 'the first delegation carries no harnessReload');
+    assert.deepEqual(contexts[1].harnessReload, expectedRecord, 'the next delegation receives harnessReload');
+  } finally {
+    cleanup(root);
+  }
+});
+
+test('00113 AC3: the reload record applies only to the immediate next item in a three-item sequence', () => {
+  const { root, specs } = setupGitRepo();
+  try {
+    let headAfterAlpha = null;
+    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
+      root,
+      noSync: true,
+      _invoke: ({ runId, specPath }) => {
+        if (specPath.includes('alpha')) {
+          headAfterAlpha = mutateAndCommit(root, HARNESS_FILE, "'use strict';\nmodule.exports = { version: 2 };\n", 'alpha changes the harness');
+        }
+        writeState(root, runId, 'completed', { deliveryCommit: 'done' });
+        return 0;
+      }
+    }));
+    assert.equal(result, 0);
+
+    assert.deepEqual(harnessNotices(logs), [
+      `[sdw-batch] Harness changed by 00001-alpha: reload before next delegation: ${HARNESS_FILE}`
+    ], 'exactly one notice is printed for the whole sequence');
+
+    const manifest = readManifest(root);
+    assert.deepEqual(manifest.queue[1].harnessReload, {
+      previousSlug: '00001-alpha',
+      changedFiles: [HARNESS_FILE],
+      atHead: headAfterAlpha
+    });
+    assert.equal(manifest.queue[2].harnessReload, undefined, 'gamma gets no reload record: beta changed no harness file since its delegation');
+    assert.equal(typeof manifest.queue[2].harnessDigest, 'string');
+    assert.equal(manifest.queue[2].harnessDigest, manifest.queue[1].harnessDigest, 'an unchanged harness surface keeps the same digest');
+  } finally {
+    cleanup(root);
+  }
+});
+
+test('00113 AC2+AC3: pause and resume neither duplicate nor rewrite the reload record', () => {
+  const { root, specs } = setupGitRepo();
+  try {
+    let headAfterAlpha = null;
+    let betaRunId = null;
+    const first = captureLogs(() => queue.runBatch(specs, {
+      root,
+      noSync: true,
+      _invoke: ({ runId, specPath }) => {
+        if (specPath.includes('alpha')) {
+          headAfterAlpha = mutateAndCommit(root, HARNESS_FILE, "'use strict';\nmodule.exports = { version: 2 };\n", 'alpha changes the harness');
+          writeState(root, runId, 'completed', { deliveryCommit: 'alpha-done' });
+          return 0;
+        }
+        betaRunId = runId;
+        writeState(root, runId, 'paused');
+        return 4;
+      }
+    }));
+    assert.equal(first.result, 4, 'the queue pauses on beta');
+
+    const pausedManifest = readManifest(root);
+    const expectedBetaRecord = {
+      previousSlug: '00001-alpha',
+      changedFiles: [HARNESS_FILE],
+      atHead: headAfterAlpha
+    };
+    assert.deepEqual(pausedManifest.queue[1].harnessReload, expectedBetaRecord, 'the reload record survives the pause in the manifest');
+    assert.deepEqual(harnessNotices(first.logs).length, 1);
+
+    // The harness changes again while beta is paused.
+    const headDuringPause = mutateAndCommit(root, 'AGENTS.md', '# Fixture instructions v2\n', 'external harness change during pause');
+
+    const resumedContexts = [];
+    const second = captureLogs(() => queue.resumeBatch(pausedManifest.batchId, {
+      root,
+      noSync: true,
+      _invoke: (context) => {
+        resumedContexts.push(context);
+        writeState(root, context.runId, 'completed', { deliveryCommit: 'done' });
+        return 0;
+      }
+    }));
+    assert.equal(second.result, 0);
+
+    assert.equal(resumedContexts[0].runId, betaRunId, 'beta resumes its paused run instead of starting a new delegation');
+    assert.equal(resumedContexts[0].resume, true);
+
+    const manifest = readManifest(root);
+    assert.deepEqual(manifest.queue[1].harnessReload, expectedBetaRecord, 'resuming beta keeps the original reload record verbatim');
+    assert.equal(
+      harnessNotices([...first.logs, ...second.logs]).filter(line => line.includes('00001-alpha')).length,
+      1,
+      'the alpha notice fires exactly once across pause and resume'
+    );
+    // The change made during beta's pause is detected against beta's own
+    // delegation (not alpha's) when gamma is delegated.
+    assert.deepEqual(manifest.queue[2].harnessReload, {
+      previousSlug: '00002-beta',
+      changedFiles: ['AGENTS.md'],
+      atHead: headDuringPause
+    });
+    assert.deepEqual(harnessNotices(second.logs), [
+      '[sdw-batch] Harness changed by 00002-beta: reload before next delegation: AGENTS.md'
+    ]);
+  } finally {
+    cleanup(root);
+  }
+});
+
+test('00113 AC2: a failed item does not trigger a harness-change notice for the next item', () => {
+  const { root, specs } = setupGitRepo();
+  try {
+    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
+      root,
+      noSync: true,
+      continueOnError: true,
+      _invoke: ({ runId, specPath }) => {
+        if (specPath.includes('alpha')) {
+          mutateAndCommit(root, HARNESS_FILE, "'use strict';\nmodule.exports = { version: 2 };\n", 'failed alpha still changed the harness');
+          writeState(root, runId, 'failed');
+          return 1;
+        }
+        writeState(root, runId, 'completed', { deliveryCommit: 'done' });
+        return 0;
+      }
+    }));
+    assert.equal(result, 1, 'the queue finishes with errors');
+
+    assert.deepEqual(harnessNotices(logs), [], 'detection is gated on a completed item: no notice names the failed alpha');
+    const manifest = readManifest(root);
+    assert.equal(manifest.queue[0].status, 'failed');
+    assert.equal(manifest.queue[1].harnessReload, undefined, 'beta carries no reload record after a failed predecessor');
+    assert.equal(manifest.queue[2].harnessReload, undefined, 'gamma carries no reload record either');
+    assert.equal(typeof manifest.queue[1].harnessDigest, 'string', 'beta still records its delegation digest as the new baseline');
+  } finally {
+    cleanup(root);
+  }
+});
+
+test('00113 AC3: a failure after the reload fired does not erase or re-fire the record', () => {
+  const { root, specs } = setupGitRepo();
+  try {
+    let headAfterAlpha = null;
+    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
+      root,
+      noSync: true,
+      continueOnError: true,
+      _invoke: ({ runId, specPath }) => {
+        if (specPath.includes('alpha')) {
+          headAfterAlpha = mutateAndCommit(root, HARNESS_FILE, "'use strict';\nmodule.exports = { version: 2 };\n", 'alpha changes the harness');
+          writeState(root, runId, 'completed', { deliveryCommit: 'alpha-done' });
+          return 0;
+        }
+        if (specPath.includes('beta')) {
+          writeState(root, runId, 'failed');
+          return 1;
+        }
+        writeState(root, runId, 'completed', { deliveryCommit: 'gamma-done' });
+        return 0;
+      }
+    }));
+    assert.equal(result, 1, 'the queue finishes with errors');
+
+    assert.deepEqual(harnessNotices(logs), [
+      `[sdw-batch] Harness changed by 00001-alpha: reload before next delegation: ${HARNESS_FILE}`
+    ], 'the notice fires once, at beta delegation, and never again');
+
+    const manifest = readManifest(root);
+    assert.deepEqual(manifest.queue[1].harnessReload, {
+      previousSlug: '00001-alpha',
+      changedFiles: [HARNESS_FILE],
+      atHead: headAfterAlpha
+    }, 'the failed beta keeps the reload record it was delegated with');
+    assert.equal(manifest.queue[2].harnessReload, undefined, 'gamma gets no record: the surface did not change since beta delegation');
+    assert.equal(manifest.queue[2].harnessDigest, manifest.queue[1].harnessDigest);
+  } finally {
+    cleanup(root);
+  }
+});
+
+test('00113 AC1+AC2: a legacy manifest without harness fields resumes without fabricating a digest or a notice', () => {
+  const { root, specs } = setupGitRepo();
+  try {
+    const config = queue.loadConfig(root);
+    const manifest = queue.createManifest({ specs: specs.slice(0, 2), options: { batchId: 'batch-legacy' }, config });
+    // Predates this feature: no harnessDigest/harnessReload anywhere, alpha
+    // already ran to completion, beta is pending.
+    manifest.queue[0].status = 'awaiting_implementation';
+    manifest.queue[0].runId = 'run-legacy-alpha';
+    manifest.status = 'paused';
+    manifest.currentIndex = 0;
+    queue.saveManifest(config, manifest);
+    writeState(root, 'run-legacy-alpha', 'completed', { deliveryCommit: 'legacy-done' });
+
+    const calls = [];
+    const { result, logs } = captureLogs(() => queue.resumeBatch('batch-legacy', {
+      root,
+      noSync: true,
+      _invoke: ({ runId, specPath }) => {
+        calls.push(specPath);
+        writeState(root, runId, 'completed', { deliveryCommit: 'beta-done' });
+        return 0;
+      }
+    }));
+    assert.equal(result, 0);
+    assert.equal(calls.length, 1, 'only beta is delegated; the completed legacy alpha reconciles');
+    assert.ok(calls[0].includes('beta'));
+
+    assert.deepEqual(harnessNotices(logs), [], 'no-baseline legacy records produce no notice');
+    const updated = queue.loadManifest(config, 'batch-legacy');
+    assert.equal(updated.queue[0].status, 'completed');
+    assert.equal(updated.queue[0].deliveryCommit, 'legacy-done');
+    assert.equal(updated.queue[0].harnessDigest, undefined, 'the legacy alpha digest is not fabricated after the fact');
+    assert.equal(updated.queue[1].harnessReload, undefined, 'beta gets the exact fallback: no reload record without a previous digest');
+    assert.equal(typeof updated.queue[1].harnessDigest, 'string', 'beta records its own delegation digest as the baseline');
+    assert.match(updated.queue[1].harnessDigest, /^[0-9a-f]{7,64}$/);
+  } finally {
+    cleanup(root);
+  }
+});
+
+test('00113 AC1: a non-git workspace records the exact null digest fallback and never notices', () => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-harness-nogit-'));
+  try {
+    const specs = [
+      writeSpec(root, '00001-alpha.md', '00001-alpha'),
+      writeSpec(root, '00002-beta.md', '00002-beta')
+    ];
+    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
+      root,
+      noSync: true,
+      _invoke: ({ runId }) => {
+        writeState(root, runId, 'completed', { deliveryCommit: 'done' });
+        return 0;
+      }
+    }));
+    assert.equal(result, 0, 'a non-git workspace still completes the queue');
+    assert.deepEqual(harnessNotices(logs), []);
+
+    const manifest = readManifest(root);
+    assert.equal(manifest.queue[0].harnessDigest, null, 'exact fallback when no HEAD exists: null, not a fabricated digest');
+    assert.equal(manifest.queue[1].harnessDigest, null);
+    assert.equal(manifest.queue[1].harnessReload, undefined);
+  } finally {
+    cleanup(root);
+  }
+});
+
+test('00113 AC3: sdw-run records harnessReload in run state and renders it in the Step 2 artifact', () => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-run-harness-'));
+  try {
+    git(root, ['init', '-q']);
+    git(root, ['config', 'user.name', 'SDW Tester']);
+    git(root, ['config', 'user.email', 'tester@sdw.org']);
+    git(root, ['config', 'commit.gpgsign', 'false']);
+    sdwConfig.cmdInit({ root, force: true });
+    fs.writeFileSync(path.join(root, '.gitignore'), '.sdw/state/*\n!.sdw/state/.gitkeep\n.sdw/worktrees/\n', 'utf8');
+    fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 'test-harness-reload', version: '1.0.0' }, null, 2), 'utf8');
+
+    const slug = '00113-harness-reload-fixture';
+    const specsDir = path.join(root, '.sdw', 'specs');
+    const specPath = path.join(specsDir, `${slug}.md`);
+    fs.writeFileSync(specPath, `---
+id: null
+slug: ${slug}
+title: "Harness Reload Fixture ${slug}"
+source: local
+
+status: draft
+specDate: 2026-12-13
+---
+
+# Specification — Harness Reload Fixture
+
+## Description
+Fixture specification for the harness-reload run-state contract.
+Affects file: skills/${slug}/scripts/worker.cjs
+
+### Design Intent
+Verify that a delegated harnessReload record reaches run state and Step 2.
+
+## Acceptance Criteria
+- AC1: The system shall persist the harness reload record in run state.
+- AC2: The system shall render the harness reload record in the Step 2 artifact.
+
+## Notes
+Implementation notes.
+
+## Out of Scope
+| Feature | Reason |
+|---|---|
+| None | None |
+
+## Assumptions & Open Questions
+| Assumption | Chosen default | Rationale | Confirmed |
+|---|---|---|---|
+| None | None | None | y |
+
+## Definition of Ready (DoR)
+| Readiness Item | Requirement | Verification Method |
+|---|---|---|
+| Ready | Valid | Check |
+
+## Validation & Observation Notes
+### Telemetry & Observable Signals
+Artifacts written to disk.
+
+### Negative & Failing Test Scenarios
+- Scenario 1: Fails on invalid input.
+`, 'utf8');
+
+    git(root, ['add', '-A']);
+    git(root, ['commit', '-q', '-m', 'initial fixture commit']);
+
+    const harnessReload = {
+      previousSlug: '00001-alpha',
+      changedFiles: [HARNESS_FILE],
+      atHead: '0123456789abcdef0123456789abcdef01234567'
+    };
+    const runId = `run-harness-reload-${Date.now()}`;
+    const res = sdwRun.cmdRun({
+      specPath,
+      root,
+      runId,
+      skipSecurity: true,
+      skipReview: true,
+      unattended: true,
+      harnessReload,
+      implementation: {
+        mode: 'command',
+        segregateTests: false,
+        command: 'node -e "const fs = require(\'fs\'); const acs = process.env.SDW_AC_IDS ? process.env.SDW_AC_IDS.split(\',\').filter(Boolean) : [\'AC1\', \'AC2\']; fs.writeFileSync(\'artifact-task.txt\', \'done\'); fs.writeFileSync(process.env.SDW_EVIDENCE_FILE, JSON.stringify({ taskId: process.env.SDW_TASK_ID, acIds: acs.length > 0 ? acs : [\'AC1\'], filesChanged: [\'artifact-task.txt\'], summary: \'done\' }));"'
+      }
+    });
+    assert.equal(res, 0);
+
+    const state = stateManager.loadRunState(root, runId);
+    assert.deepEqual(state.harnessReload, harnessReload, 'run state carries the harnessReload record verbatim');
+
+    const step2Abs = path.join(root, state.steps[2].artifact);
+    assert.ok(fs.existsSync(step2Abs), 'the Step 2 artifact exists');
+    const step2 = fs.readFileSync(step2Abs, 'utf8');
+    assert.ok(step2.includes('00001-alpha'), 'the Step 2 artifact names the previous slug');
+    assert.ok(step2.includes(HARNESS_FILE), 'the Step 2 artifact lists the changed harness file');
+    assert.ok(step2.includes(harnessReload.atHead), 'the Step 2 artifact records the head the reload applies at');
+  } finally {
+    cleanup(root);
+  }
+});
+
+test('00113 AC3: both protocols state the host reload obligation in host-driven mode', () => {
+  const protocols = [
+    path.join(__dirname, '..', 'skills', 'sdw-batch', 'references', 'batch_protocol.md'),
+    path.join(__dirname, '..', 'skills', 'sdw-run', 'references', 'orchestrator_protocol.md')
+  ];
+  for (const file of protocols) {
+    const content = fs.readFileSync(file, 'utf8');
+    const obligationLines = content.split('\n').filter(line => line.includes('harnessReload'));
+    assert.ok(obligationLines.length > 0, `${path.basename(file)} mentions harnessReload`);
+    assert.ok(
+      obligationLines.some(line => line.includes('host-driven') && /re-read|reload/i.test(line)),
+      `${path.basename(file)} states that in host-driven mode the host must re-read/reload before the next delegation`
+    );
+  }
+});
+
+test('00113 AC4: an unchanged harness surface across three items emits no notice and no harnessReload record', () => {
+  const { root, specs } = setupGitRepo();
+  try {
+    const contexts = [];
+    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
+      root,
+      noSync: true,
+      _invoke: (context) => {
+        contexts.push(context);
+        writeState(root, context.runId, 'completed', { deliveryCommit: 'done' });
+        return 0;
+      }
+    }));
+    assert.equal(result, 0);
+
+    // Exact silence: no harness-change notice anywhere in the whole run,
+    // across every delegation boundary in the three-item sequence.
+    assert.deepEqual(harnessNotices(logs), []);
+    assert.deepEqual(logs.filter(line => line.includes('reload before next delegation')), []);
+    assert.deepEqual(contexts.map(context => context.harnessReload), [undefined, undefined, undefined]);
+
+    const manifest = readManifest(root);
+    assert.equal(manifest.queue.length, 3);
+    for (const item of manifest.queue) {
+      assert.equal(item.harnessReload, undefined, `${item.slug} carries the exact fallback: no harnessReload field`);
+      assert.equal(
+        Object.prototype.hasOwnProperty.call(item, 'harnessReload'),
+        false,
+        `${item.slug} has no harnessReload property at all when the surface is unchanged`
+      );
+      assert.equal(typeof item.harnessDigest, 'string', `${item.slug} still records its delegation digest`);
+    }
+    assert.equal(manifest.queue[1].harnessDigest, manifest.queue[0].harnessDigest, 'beta reuses the unchanged digest');
+    assert.equal(manifest.queue[2].harnessDigest, manifest.queue[0].harnessDigest, 'gamma reuses the unchanged digest');
+  } finally {
+    cleanup(root);
+  }
+});
+
+test('00113 AC4: a non-harness-only change between items still emits no notice and no harnessReload record', () => {
+  const { root, specs, head0 } = setupGitRepo();
+  try {
+    const contexts = [];
+    let headAfterAlpha = null;
+    const { result, logs } = captureLogs(() => queue.runBatch(specs.slice(0, 2), {
+      root,
+      noSync: true,
+      _invoke: (context) => {
+        contexts.push(context);
+        if (context.specPath.includes('alpha')) {
+          headAfterAlpha = mutateAndCommit(root, NON_HARNESS_FILE, 'feature v2\n', 'alpha changes only non-harness surface');
+        }
+        writeState(root, context.runId, 'completed', { deliveryCommit: 'done' });
+        return 0;
+      }
+    }));
+    assert.equal(result, 0);
+    assert.notEqual(headAfterAlpha, head0, 'premise: HEAD moved between alpha delegation and beta delegation');
+
+    assert.deepEqual(harnessNotices(logs), [], 'a HEAD move outside the harness surface is silent');
+    assert.deepEqual(contexts.map(context => context.harnessReload), [undefined, undefined]);
+
+    const manifest = readManifest(root);
+    assert.equal(manifest.queue[1].harnessReload, undefined, 'beta carries the exact fallback: no harnessReload field');
+    assert.equal(Object.prototype.hasOwnProperty.call(manifest.queue[1], 'harnessReload'), false);
+    assert.equal(
+      manifest.queue[1].harnessDigest,
+      manifest.queue[0].harnessDigest,
+      'the harness digest is unchanged by a non-harness-only commit'
+    );
+  } finally {
+    cleanup(root);
+  }
+});
+
+test('00113 AC5: a harness-changing fake item followed by normal items fires the notice/record exactly once, then stays silent', () => {
+  const { root, specs } = setupGitRepo();
+  try {
+    const contexts = [];
+    let headAfterAlpha = null;
+    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
+      root,
+      noSync: true,
+      _invoke: (context) => {
+        contexts.push(context);
+        if (context.specPath.includes('alpha')) {
+          headAfterAlpha = commitFiles(root, {
+            [HARNESS_FILE]: "'use strict';\nmodule.exports = { version: 2 };\n",
+            [NON_HARNESS_FILE]: 'feature v2\n'
+          }, 'alpha changes the harness');
+        }
+        writeState(root, context.runId, 'completed', { deliveryCommit: 'done' });
+        return 0;
+      }
+    }));
+    assert.equal(result, 0);
+
+    const expectedRecord = {
+      previousSlug: '00001-alpha',
+      changedFiles: [HARNESS_FILE],
+      atHead: headAfterAlpha
+    };
+    assert.deepEqual(harnessNotices(logs), [
+      `[sdw-batch] Harness changed by 00001-alpha: reload before next delegation: ${HARNESS_FILE}`
+    ], 'exactly one notice for the crossing, naming only the changed harness file');
+
+    assert.equal(contexts[0].harnessReload, undefined, 'the harness-changing item itself carries no record');
+    assert.deepEqual(contexts[1].harnessReload, expectedRecord, 'the normal item after it receives the record');
+    assert.equal(contexts[2].harnessReload, undefined, 'the following normal item carries no record');
+
+    const manifest = readManifest(root);
+    assert.equal(manifest.queue[0].harnessReload, undefined);
+    assert.equal(Object.prototype.hasOwnProperty.call(manifest.queue[0], 'harnessReload'), false);
+    assert.deepEqual(manifest.queue[1].harnessReload, expectedRecord, 'the record lands on the immediate next item');
+    assert.equal(manifest.queue[2].harnessReload, undefined, 'gamma carries the exact fallback: no harnessReload field');
+    assert.equal(Object.prototype.hasOwnProperty.call(manifest.queue[2], 'harnessReload'), false);
+    assert.notEqual(manifest.queue[1].harnessDigest, manifest.queue[0].harnessDigest, 'the digest moved with the harness change');
+    assert.equal(manifest.queue[2].harnessDigest, manifest.queue[1].harnessDigest, 'the digest is stable again after the crossing');
+  } finally {
+    cleanup(root);
+  }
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
