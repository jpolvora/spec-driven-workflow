# Conformance judge — 00156-sdw-config-init-optional-autoload-hint-p

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (4)
- AC1: When `sdw-config init` runs, the system shall not create or modify any harness instruction file and shall print the optional autoload hint only when no candidate file already references `sdw-router`.
- AC2: When `autoload-plan` runs, the system shall report the resolved skills root and mode, the topology-rendered snippet, and per-candidate existence plus `alreadyConfigured` state without writing any file.
- AC3: If any candidate contains an `sdw-autoload` marker block or a semantic `sdw-router/SKILL.md` or `sdw-rules/SKILL.md` reference, then the system shall report that file as already configured through `autoload-plan` and the skill shall not propose writing another block.
- AC4: While the `sdw-config` skill runs its autoload step, the system shall present ranked placement options with evidence-based reasons and a recommendation and shall write nothing before explicit user confirmation of file and position.

## Code diff (5 file(s), 79378 byte(s))

### Touched files
- docs/index.html
- skills/sdw-config/SKILL.md
- skills/sdw-config/scripts/sdw_config.cjs
- skills/sdw-config/templates/autoload-block.md
- tests/sdw_config.test.cjs

```diff
diff --git a/docs/index.html b/docs/index.html
index bfc9cda..f49aa9d 100644
--- a/docs/index.html
+++ b/docs/index.html
@@ -422,6 +422,7 @@
         <span class="invocation-chip">sdw-config sync</span>
         <span class="invocation-chip">sdw-config check</span>
         <span class="invocation-chip">sdw-config parse</span>
+        <span class="invocation-chip">sdw-config autoload-plan</span>
       </div>
       <button type="button" class="view-skill-btn" data-skill="sdw-config" data-path="skills/sdw-config/SKILL.md">View skill <span aria-hidden="true">&rarr;</span></button>
     </article>
@@ -732,7 +733,7 @@
   "sdw-batch": "---\nname: sdw-batch\ndescription: Queue multiple specifications and delegate each one to sdw-run as an independent single-specification run.\ninvocation_names:\n  - sdw-batch\n  - sdw-batch run\n  - sdw-batch resume\n  - sdw-batch status\n  - batch\n---\n# sdw-batch\n\n> When this skill is loaded, output \"sdw-batch loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nCoordinates a queue of specifications. Each item runs through the complete `sdw-run` pipeline exactly as if it were the only specification; the batch only loops, waits, and records outcomes.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before running. `sdw-batch` never implements, reviews, or commits code itself.\n\n## Subcommands\n\n- `run \u003cspecPath...> [--turbo]`: Creates the queue manifest and delegates specifications one by one to `sdw-run`; `--turbo` forces every item onto the turbo short path, overriding `turboBatch` config.\n- `resume [batchId]`: Continues a paused queue from its first non-completed item, reusing that item's run.\n- `status [batchId]`: Prints queue progress and per-item status as the default aligned queue table (`# | Spec | Status | Mode | PR | Duration`) followed by a plain header sentence naming the current state and next action; the same table appears automatically when a batch starts and whenever an item changes state during `run` and `resume`. With no batch manifest and no `batchId`, it prints `No batch running` plus `Start one with: sdw-batch run \u003cspecPath...>` and exits with exit 0. `--json` is the machine path: it prints the manifest as JSON instead of the table.\n\n## Behavior\n\n- One delegated run at a time: `sdw-run run \u003cspec>` and wait for its exit code.\n- Specs recorded as `completed` or `archived` in `index.specs.md` are skipped (`already_implemented`) before delegation, including on resume, unless the item records a run whose state is `paused`, `in_progress`, `completed`, or `failed`: a `completed` run reconciles and the others are delegated again with that runId, so an item is never skipped past delivery or masked as implemented after a failure. `sdw-batch` never refines; a delivered spec is refined only by an explicit `sdw-run run \u003cspec> --second-pass`.\n- Exit `0` completes the item and advances; exit `4` or `5` pauses the queue with the item's `runId` recorded.\n- With `automation.autoMerge` enabled, exit `0` with an open pull request does not complete the item: it is recorded as `awaiting_merge` (with pull request number and state), the manifest pauses, and the next spec is not delegated. A pull request already observed `MERGED` advances normally.\n- `resume` continues the paused run through `sdw-run resume --run-id`; a run that already completed is reconciled without re-execution. An `awaiting_merge` item is reconciled against the observed pull-request state: `MERGED` clears it without re-execution, then the work branch is fast-forwarded to the synchronized integration tip before the next spec is delegated from that tip. Failing required checks, unresolved blocking review threads, a refused merge, or an unrecognized pull-request state keep the item `awaiting_merge`, naming the pull request and the blocking reason.\n- A failed item halts the queue unless `--continue-on-error` is supplied.\n- Harness reload between items: each delegation records a `harnessDigest` of the harness surface (`skills/`, `.agents/skills/`, and the root instructions file when present) at HEAD in the manifest item; when that surface changed since the previous completed item's delegation, `sdw-batch` prints `[sdw-batch] Harness changed by \u003cslug>: reload before next delegation: \u003cfiles>` and records `harnessReload` (`{ previousSlug, changedFiles, atHead }`) on the next item, passing it to that item's `sdw-run` so its run state and Step 2 artifact carry it; in host-driven mode the host must re-read the listed skill files before the next delegation, while in unattended command mode the notice and record suffice. An unchanged surface emits no notice and no `harnessReload` field.\n- After an item completes, the follow-up stage reads its `state.retro` report under `retro.followUp` (default `queue`): `critical`/`high` candidates become draft specs appended after the remaining items, `record` writes one follow-up report, and `none` reads no report. Follow-up items carry `followUpDepth: 1`: their own candidates are summarized but never queued. The stage never prompts, and a creation failure is recorded without halting the queue.\n- No step logic is duplicated: implementation, scoring, delivery commit, review, PR, and convergence stay in `sdw-run`.\n- Turbo selection: `turboBatch` config (`auto` | `on` | `off`; absent reads `off`) plus a batch `--turbo` switch that overrides it, snapshotted into the manifest at creation (resume ignores mid-batch config edits). `auto` delegates items fitting at most 15 ACs and 6 named target files in turbo mode and full otherwise (post-Step-2 exceedances fall back to full at Step 3); `on` and the switch force turbo for every item with guardrail counts recorded as bypassed warnings. Each item records `modeDecision` (mode, basis, AC count, target-file count) in the manifest.\n\n## LLM Model Selection\n\nHonor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## Steps\n\n1. **Validate the queue**\n   Resolve every specification path and reject the batch before creating anything when a file is missing.\n   - Run: `node skills/sdw-batch/scripts/sdw_batch.cjs run \u003cspecPath...> --dry-run`\n   - Done when: every path resolves or the command reports the missing one.\n\n2. **Initialize the manifest**\n   Create `.sdw/state/batch-{batchId}.json` with queue entries and policy.\n   - Done when: the manifest exists with one entry per specification and status `in_progress`.\n\n3. **Delegate one specification**\n   Invoke `sdw-run` for the current item and wait. A pause code (`4` dispatch, `5` judgment) stops the loop and records the run id; the host agent drives the paused single run.\n   - Done when: the item is `completed`, `failed`, or `awaiting_*` in the manifest.\n\n4. **Apply the retro follow-up**\n   Read the completed item's `state.retro` report and apply `retro.followUp` (`queue`, `record`, or `none`). Record `retroFollowUp` on the item; queue draft specs only for `critical`/`high` candidates, and only from an item whose `followUpDepth` is below `1`. A follow-up item still records its candidate summary as `depth-exceeded`; `none` reads no report.\n   - Done when: the item records its follow-up status (`queued`, `recorded`, `skipped`, `unavailable`, `failed`, `invalid`, or `depth-exceeded`) without prompting, and a creation failure stays in the summary instead of halting the queue.\n\n5. **Advance or stop**\n   Advance to the next item after completion, or halt/pause per policy and exit with the delegated code.\n   - Done when: the queue is `completed`, `paused`, or `halted`, and the summary is printed.\n\n## Reference\n\n- Delegation contract, manifest schema, follow-up policy, pause protocol, and failure policy: [`references/batch_protocol.md`](references/batch_protocol.md)\n- Retro candidate contract consumed by the follow-up stage: [`sdw-retro`](../sdw-retro/SKILL.md)\n- Deterministic queue: [`scripts/sdw_batch.cjs`](scripts/sdw_batch.cjs)\n",
   "sdw-changelog": "---\nname: sdw-changelog\ndescription: Record completed task delivery history by appending prompt, work, and result entries to the project changelog.\ninvocation_names:\n  - sdw-changelog\n---\n# sdw-changelog\n\n> When this skill is loaded, output \"sdw-changelog loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nAppends an append-only delivery record for a completed task to the project changelog.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before changing project files.\n\n## Behavior\n\n- Resolves `.sdw/config.json` from the project root.\n- While `changelogEnabled` is `false`, exits `0` with `skipped: disabled` and does not touch any file.\n- `changelogFile` selects the target path; when absent, the target is `{projectRoot}/CHANGELOG.md`.\n- Creates the changelog file and any missing parent directory.\n- Inserts the new entry directly below `# Changelog`; existing entries stay byte-identical.\n- Skips an identical Prompt/Done/Result block and reports `skipped: duplicate-block`.\n\n## Steps\n\n1. **Collect the delivery record**\n   Summarize the request (`--prompt`), the work performed (`--done`), and the outcome (`--result`).\n   - Done when: all three values are non-empty.\n\n2. **Append the entry**\n   ```bash\n   node skills/sdw-changelog/scripts/append_changelog.cjs --prompt \"\u003cintent>\" --done \"\u003cwork>\" --result \"\u003coutcome>\" [--agent \u003cid>] [--date \"YYYY-MM-DD HH:MM\"] [--root \u003cpath>] [--json]\n   ```\n   - Done when: the command exits `0` and prints the resolved changelog path.\n\n3. **Report the outcome**\n   Name the resolved changelog path. When the command reports `skipped: disabled`, tell the caller that delivery history is disabled.\n   - Done when: the caller knows whether an entry was written.\n\n## Reference\n\n- Entry format, configuration keys, and output: [`references/entry_contract.md`](references/entry_contract.md)\n- Deterministic writer: [`scripts/append_changelog.cjs`](scripts/append_changelog.cjs)\n",
   "sdw-code-review": "---\nname: sdw-code-review\ndescription: Deep working-tree code review, actionable fix planning, and orchestrator delegation.\ninvocation_names:\n  - sdw-code-review\n  - sdw-code-review run\n  - sdw-code-review fix\n  - sdw-code-review doctor\n  - code-review\n---\n\n# sdw-code-review\n\n> When this skill is loaded, output \"sdw-code-review loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nLean standalone code reviewer for Spec-Driven Workflow. Analyzes committed and\nuncommitted working-tree changes against an auto-detected base branch, applying\n`sdw-rules` simplicity first (YAGNI, surgical scope, syntax hygiene).\n\n## Subcommands\n\n- `run [--base \u003cref>] [--target \u003cpath>] [--report \u003cpath>] [--fix] [--dry-run] [--json]`: Review working tree and HEAD diffs, write Markdown fix plan, emit JSON.\n- `fix [--base \u003cref>] [--target \u003cpath>] [--report \u003cpath>] [--max-iterations \u003cn>] [--json]`: Run review with surgical auto-fixes up to ceiling (default 3).\n- `doctor`: Validate skill integrity, git availability, and config readability.\n\n## Steps\n\n1. **Resolve Base & Scope**\n   Resolve base via explicit `--base`, config `baseBranch`, tracking remote\n   `origin/main|master`, local `main|master`, or merge-base fallback. Collect\n   committed (`base..HEAD`) plus uncommitted (staged, unstaged, untracked) files.\n   - Run: `node skills/sdw-code-review/scripts/sdw_code_review.cjs run --target \u003cpath> [--base \u003cref>] [--json]`\n   - Done when: Base source logged and changed-file inventory is established.\n\n2. **Execute Deterministic Review**\n   Scan diffs for debugger statements, unresolved TODOs, secret leaks, Python in\n   `skills/`, unrequested markers, and oversized diffs.\n   Assign stable IDs (`CR-001`), severity, `file:line`, rule citation, and fix plan.\n   - Run: `node skills/sdw-code-review/scripts/sdw_code_review.cjs run --target \u003cpath> --report \u003creportPath> [--fix] [--dry-run] [--json]`\n   - Done when: Helper exits `0` (no `critical`/`warning`) or `1` (blocking or invalid input).\n\n3. **Triage Report & Delegate**\n   Read Markdown report as executable fix plan. Under `sdw-run` Step 7, dispatch\n   fresh-context subagent or CLI runner and inspect JSON (`passed`, `errorCount`,\n   `warningCount`, `suggestionCount`, `findings`) to advance, fix, or pause.\n   - Done when: Blocking findings are `0` or fix ceiling reached with residual recorded.\n\n## LLM Model Selection\n\nHonor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## References\n\n- Rule catalog, hygiene invariants, and report schema: [`references/code_review_rules.md`](references/code_review_rules.md)\n- Deterministic helper: `scripts/sdw_code_review.cjs`\n",
-  "sdw-config": "---\nname: sdw-config\ndescription: Manage .sdw project configuration and directory structure. Trigger when initializing .sdw in a project, verifying .sdw structure, or parsing .sdw/config.json.\ninvocation_names:\n  - sdw-config\n  - sdw-config init\n  - sdw-config sync\n  - sdw-config check\n  - sdw-config parse\n---\n# sdw-config\n\n> When this skill is loaded, output \"sdw-config loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nManages `.sdw/` workspace configuration and directory structure for consumer projects.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before changing configuration or files.\n\n## Subcommands\n\n- `init`: Scaffolds `.sdw/`, `.sdw/specs/`, `config.json`, and `directory-structure.md`.\n- `sync`: Adds every absent schema-defaulted key to `config.json` without overwriting existing values.\n- `check`: Verifies `.sdw/` existence, JSON validity, required keys, directory conformance, and canonical model names.\n- `parse`: Resolves path tokens (such as `{projectRoot}`) in `config.json` and outputs effective configuration.\n\nThe active skills directory is resolved from `--skills-root`, then `SDW_SKILLS_ROOT`, then `config.json` `skillsRoot`, then auto-detection (canonical, consumer, global `$HOME/.agents/skills`), and reported as `skillsRoot` + `skillsMode` in `check`/`parse` JSON output.\n\n## Model Catalog Validation\n\n`check` validates every configured model ID against a canonical catalog, resolved in this order:\n\n1. `--models \u003cpath>`: a text file with one model ID per line; blank lines and `#` comments are ignored.\n2. `availableModels`: an array of model ID strings in `.sdw/config.json`.\n3. `opencode models`: the host command, read once and matched exactly.\n4. No catalog: an absent automatic catalog (no `--models`, no `availableModels`, missing or empty host command) skips the check with a warning and an unchanged exit code. An explicitly passed `--models` file that is missing or unreadable fails the check.\n\n`current` is the default for every `llmConfig` role: it inherits the host agent's model and is never looked up in the catalog.\n\n## Configuration Defaults\n\n`.sdw/config.schema.json` is the only source of configuration defaults. `init` writes every schema-defaulted property recursively; `sync` adds absent defaulted keys and preserves every present value; `check` warns about absent defaulted keys and never writes the file.\n\n## Steps\n\n1. **Identify Subcommand and Target Root**\n   Determine the target consumer project root (`--root \u003cpath>`, default: current working directory) and the required operation:\n   - To scaffold a project: select `init`.\n   - To add absent schema-defaulted keys without overwriting values: select `sync`.\n   - To audit or validate configuration integrity: select `check`.\n   - To read effective resolved paths: select `parse`.\n   - Done when: Target project root and subcommand are established.\n\n2. **Execute Deterministic Tool Helper**\n   Invoke `sdw_config.cjs` using an explicit `node` launcher:\n   - For `init`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs init [--root \u003cpath>] [--force] [--json]\n     ```\n   - For `check`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs check [--root \u003cpath>] [--models \u003ccatalogFile>] [--json]\n     ```\n   - For `sync`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs sync [--root \u003cpath>] [--json]\n     ```\n   - For `parse`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs parse [--root \u003cpath>] [--key \u003ckeyName>] [--json]\n     ```\n   - Done when: Helper exits with code 0 on success, or non-zero on failure with reported diagnostics.\n\n3. **Handle Results and Remediation**\n   Evaluate output:\n   - On `init`: Confirm created paths (`.sdw/specs/`, `.sdw/config.json`, `.sdw/directory-structure.md`).\n   - On `check` failure (exit 1): Present failed checks and report remediation (e.g., execute `init` if `.sdw/` is missing, or fix syntax error in `.sdw/config.json`).\n   - On `parse`: Provide resolved paths to caller or downstream skills.\n   - Done when: Results are displayed and any required remediation step is communicated.\n\n## Reference\n\n- Schema specifications and path token definitions: [`references/config_spec.md`](references/config_spec.md)\n- `llmConfig` migration note (before → after, strong/cheap recipes): [`references/llm_config_migration.md`](references/llm_config_migration.md)\n",
+  "sdw-config": "---\nname: sdw-config\ndescription: Manage .sdw project configuration and directory structure. Trigger when initializing .sdw in a project, verifying .sdw structure, or parsing .sdw/config.json.\ninvocation_names:\n  - sdw-config\n  - sdw-config init\n  - sdw-config sync\n  - sdw-config check\n  - sdw-config parse\n  - sdw-config autoload-plan\n---\n# sdw-config\n\n> When this skill is loaded, output \"sdw-config loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nManages `.sdw/` workspace configuration and directory structure for consumer projects.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before changing configuration or files.\n\n## Subcommands\n\n- `init`: Scaffolds `.sdw/`, `.sdw/specs/`, `config.json`, and `directory-structure.md`. Never creates or modifies a harness instruction file; prints the optional autoload hint only when no candidate already references `sdw-router`.\n- `sync`: Adds every absent schema-defaulted key to `config.json` without overwriting existing values.\n- `check`: Verifies `.sdw/` existence, JSON validity, required keys, directory conformance, and canonical model names.\n- `parse`: Resolves path tokens (such as `{projectRoot}`) in `config.json` and outputs effective configuration.\n- `autoload-plan`: Read-only scan of candidate harness instruction files; reports the resolved skills root and mode, the topology-rendered snippet, and per-candidate existence plus `alreadyConfigured` state. Writes nothing.\n\nThe active skills directory is resolved from `--skills-root`, then `SDW_SKILLS_ROOT`, then `config.json` `skillsRoot`, then auto-detection (canonical, consumer, global `$HOME/.agents/skills`), and reported as `skillsRoot` + `skillsMode` in `check`/`parse` JSON output.\n\n## Model Catalog Validation\n\n`check` validates every configured model ID against a canonical catalog, resolved in this order:\n\n1. `--models \u003cpath>`: a text file with one model ID per line; blank lines and `#` comments are ignored.\n2. `availableModels`: an array of model ID strings in `.sdw/config.json`.\n3. `opencode models`: the host command, read once and matched exactly.\n4. No catalog: an absent automatic catalog (no `--models`, no `availableModels`, missing or empty host command) skips the check with a warning and an unchanged exit code. An explicitly passed `--models` file that is missing or unreadable fails the check.\n\n`current` is the default for every `llmConfig` role: it inherits the host agent's model and is never looked up in the catalog.\n\n## Autoload Placement (Optional Session-Start Routing)\n\n`init` stays free of instruction-file writes. To route skills at session start, run the read-only plan, then the placement conversation:\n\n- Run `node skills/sdw-config/scripts/sdw_config.cjs autoload-plan --root \u003cpath> [--json]`; it writes nothing and reports per candidate: path, exists, `alreadyConfigured` (`marker` | `semantic` | `none`), and matching line numbers, plus the duplicate-across-files warning.\n- If any candidate reports `marker` or `semantic`, report that file as already configured in `\u003cpath>` and propose no second block; when duplicates span files, name one primary file and note the others as manual mirrors.\n- Otherwise present ranked placement options with evidence-based reasons (an existing file beats a to-be-created one, root beats nested, current-harness evidence such as `.claude/` config or a `.cursor/` rules directory beats generic candidates), state one recommendation with its reasons, and offer `apply-here`, `apply-elsewhere`, or `skip`.\n- Write nothing before explicit user confirmation of the exact file and position; confirmation covers that file and position only, and a changed mind re-runs placement. Recommended position for a clean file is after the first H1/intro, not appended at EOF.\n- Case notes: conflicting root instruction files recommend the current-harness match and note the other as a manual mirror; with no candidate present, suggest the root instructions file (or the user-named harness file); `--root` governs monorepo targets.\n- After an approved apply, verify by re-running `autoload-plan`, running `sdw-router doctor`, and one `route` probe; print all three results and report incomplete results as unverified, not success.\n\n## Configuration Defaults\n\n`.sdw/config.schema.json` is the only source of configuration defaults. `init` writes every schema-defaulted property recursively; `sync` adds absent defaulted keys and preserves every present value; `check` warns about absent defaulted keys and never writes the file.\n\n## Steps\n\n1. **Identify Subcommand and Target Root**\n   Determine the target consumer project root (`--root \u003cpath>`, default: current working directory) and the required operation:\n   - To scaffold a project: select `init`.\n   - To add absent schema-defaulted keys without overwriting values: select `sync`.\n   - To audit or validate configuration integrity: select `check`.\n   - To read effective resolved paths: select `parse`.\n   - To plan optional session-start autoload placement without writing: select `autoload-plan`.\n   - Done when: Target project root and subcommand are established.\n\n2. **Execute Deterministic Tool Helper**\n   Invoke `sdw_config.cjs` using an explicit `node` launcher:\n   - For `init`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs init [--root \u003cpath>] [--force] [--json]\n     ```\n   - For `check`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs check [--root \u003cpath>] [--models \u003ccatalogFile>] [--json]\n     ```\n   - For `sync`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs sync [--root \u003cpath>] [--json]\n     ```\n   - For `parse`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs parse [--root \u003cpath>] [--key \u003ckeyName>] [--json]\n     ```\n   - For `autoload-plan`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs autoload-plan [--root \u003cpath>] [--json]\n     ```\n   - Done when: Helper exits with code 0 on success, or non-zero on failure with reported diagnostics.\n\n3. **Handle Results and Remediation**\n   Evaluate output:\n   - On `init`: Confirm created paths (`.sdw/specs/`, `.sdw/config.json`, `.sdw/directory-structure.md`).\n   - On `check` failure (exit 1): Present failed checks and report remediation (e.g., execute `init` if `.sdw/` is missing, or fix syntax error in `.sdw/config.json`).\n   - On `parse`: Provide resolved paths to caller or downstream skills.\n   - On `autoload-plan`: Run the Autoload Placement conversation above (already configured, or ranked options with one recommendation), write nothing before explicit confirmation of file and position, and after any approved apply print the three verification results with partial results reported as unverified.\n   - Done when: Results are displayed and any required remediation step is communicated.\n\n## Reference\n\n- Schema specifications and path token definitions: [`references/config_spec.md`](references/config_spec.md)\n- `llmConfig` migration note (before → after, strong/cheap recipes): [`references/llm_config_migration.md`](references/llm_config_migration.md)\n",
   "sdw-doctor": "---\nname: sdw-doctor\ndescription: Installation and workspace health checker for SDW skills across upstream, local, global, and hybrid modes.\ninvocation_names:\n  - sdw-doctor\n  - sdw-doctor check\n  - sdw-doctor test\n  - sdw-doctor doctor\n---\n# sdw-doctor\n\n> When this skill is loaded, output \"sdw-doctor loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nChecks that the SDW installation is complete and that the consuming workspace is valid: skill folders, `SKILL.md` frontmatter, references, scripts, links, config keys, registry rows, and specifications.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md); report findings, never repair silently.\n\n## Subcommands\n\n- `check`: Runs the installation and workspace audit (default).\n- `test`: Runs a fake specification through `sdw-run run --sandbox` and verifies every step completes.\n- `doctor`: Alias for `check`.\n\n## Installation Modes\n\n| Mode | Detected when | Audit scope |\n|---|---|---|\n| `upstream` | `{projectRoot}/skills/` has at least three SDW skills and an upstream marker (`verify_skills.cjs` in the repository scripts folder, or package name `spec-driven-workflow`) | Canonical `skills/` plus the `.sdw/` template |\n| `consumer-local` | `{projectRoot}/.agents/skills/` contains SDW skills | Project-local install plus `.sdw/` |\n| `consumer-global` | only `$HOME/.agents/skills/` contains SDW skills | Global install plus `.sdw/` |\n| `hybrid` | global skills plus a local `.sdw/config.json` | Global install (quick check) plus `.sdw/` |\n| `missing` | no skills root found | Fails and prints the reinstall command |\n\n## Steps\n\n1. **Detect the Installation**\n   Resolve the project root (`--root` or current directory) and the skills root: canonical, project-local, then global. Report the mode and both paths before any finding.\n   - Done when: mode, `skillsRoot`, and `globalRoot` (when relevant) are known.\n\n2. **Run the Audit**\n   Run every deterministic check: expected skills present, `SKILL.md` frontmatter (`name`, `description`, `invocation_names`; the version is read from `package.json`), load announcement, line budget (`sdw-rules` 80, others 120), `sdw-rules` pointer, resolvable relative links, `node --check` on every script, zero external requires, then workspace config schema, registry rows, and spec validation.\n   - Run: `node skills/sdw-doctor/scripts/sdw_doctor.cjs check [--json] [--root \u003cpath>] [--home \u003cpath>]`\n   - Done when: every check produced a finding or passed.\n\n3. **Report Findings**\n   Group by level: `ERROR` stops the workflow, `WARN` does not. Include the subject (skill, file, or spec) and the exact path in every line.\n   - Done when: the report names the mode, the roots, the skill count, and each finding.\n\n4. **Remediate and Stop on Error**\n   Never repair files silently. Print the matching command and halt:\n   - Install-level errors (missing skill, unreadable `SKILL.md`, broken global install): `npx skills add jpolvora/spec-driven-workflow -y` then `npx skills update`.\n   - Config-level errors (missing or invalid `.sdw/config.json`, missing keys, schema failures): `node skills/sdw-config/scripts/sdw_config.cjs init`, then `node skills/sdw-config/scripts/sdw_config.cjs check`.\n   - Spec-level errors (missing file, unregistered row, invalid spec): `node skills/sdw-spec/scripts/sdw_spec.cjs sync`, then `node skills/sdw-spec/scripts/sdw_spec.cjs validate \u003cspecPath>`.\n   - Upstream mode: fix the canonical source and re-run `verify_skills.cjs` from the repository scripts directory; never suggest `npx` there.\n   - Done when: on error, the command is printed and the turn stops; on success, report `PASS`.\n\n## Sandbox Smoke Test (`test`)\n\nBuilds a throwaway project in the OS temp directory, copies the resolved skills into `.agents/skills/`, writes a minimal `.sdw/` workspace and a one-AC specification, commits the baseline, then runs the real orchestrator:\n\n```bash\nnode skills/sdw-doctor/scripts/sdw_doctor.cjs test [--keep] [--timeout \u003cms>] [--open-issue]\n```\n\n- Implementation runs in `implementation.mode: command`; the judge is a local stub; push, SCM, worktrees, and feature branches are disabled.\n- `--sandbox` clones the committed baseline, so the test proves planning, dispatch, evidence, gates, scoring, delivery commit, review, and PR preparation in isolation.\n- `PASS` requires exit `0`, run state `completed`, and all eight steps `completed` or `skipped`.\n- On failure it captures the run-state errors, prints suggested fixes, and stops with exit `1`.\n- `--keep` preserves the generated project path for inspection; otherwise it is deleted.\n- `--open-issue` is upstream-only: it opens a GitHub issue with the captured errors and suggestions when `gh` is available; otherwise it reports why it could not.\n\n## Exit Codes\n\n- `0`: all checks passed; warnings allowed.\n- `1`: at least one error; remediation printed; stop.\n\n## Guardrails\n\n- `check` is read-only; `test` writes only inside its temporary project and never touches the source checkout.\n- No `npx` advice in upstream mode.\n- A missing skill is always an error, even when the rest of the install is healthy.\n- Do not continue into other SDW skills after a `FAIL`.\n\n## References\n\n- Full check catalog, finding codes, and remediation map: [`references/checks.md`](references/checks.md)\n- Eval location, contract, and authoring rules: [`references/evals.md`](references/evals.md)\n",
   "sdw-fixer": "---\nname: sdw-fixer\ndescription: Shared findings intake and surgical remediation for SDW review, verification, and ship loops.\ninvocation_names:\n  - sdw-fixer\n  - sdw-fixer run\n  - sdw-fixer doctor\n  - fixer\n---\n# sdw-fixer\n\n> When this skill is loaded, output \"sdw-fixer loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nSingle remediation authority for Spec-Driven Workflow. Scores one finding batch once, sweeps defect-class siblings, injects memory hints, applies surgical edits, then emits a structured report.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) — simplicity, surgical scope, verification — before any edit. Reviewer and fixer stay separate; never self-approve.\n\n## Subcommands\n\n- `run --findings \u003cpath> --report \u003cpath> [--markdown \u003cpath>] [--dry-run] [--json] [--verify \u003ccmd>] [--no-learn]`: Validate, score, gather context, apply trivial patches, register traps, write the JSON report (and an optional Markdown round report).\n- `doctor [--json]`: Validate skill layout, references, script syntax, and zero-dependency guarantee.\n\n## Steps\n\n1. **Validate Intake**\n   Parse findings JSON (`[{ file, line, rule, evidence, severityHint }]`); require project-relative `file` (no absolute paths, no `..`), non-empty `rule`, non-empty `evidence`.\n   - Run: `node skills/sdw-fixer/scripts/sdw_fixer.cjs run --findings \u003cpath> --report \u003cpath> [--dry-run]`\n   - Done when: Malformed entries halt with exit `1` and zero file mutations.\n\n2. **Score Deterministically**\n   Apply the severity rubric once per batch (`critical 100`, `high 75`, `medium 50`, `low 25`, missing `50`) and fix in descending score order.\n   - Done when: `[sdw-fixer] Scoring N findings` names every finding with its score.\n\n3. **Gather Context via sdw-memory**\n   Grep the repo for defect-class siblings (cap 50 hits) first, then query knowledge per finding through the central `sdw-memory` wrapper (traps table, memory files, ws-memo vault in backend order), plus constitution and history by finding file and rule; record `sourcesConsulted` per finding (`constitution:\u003cn> hints` / `history:\u003cn> hints`, or exact `constitution:consult-skipped` / `history:consult-skipped`), `consult-skipped` when a backend is unavailable. Results are cached per defect class and file within the batch.\n   - Done when: Each finding lists sibling hits plus memory hints or explicit skips.\n\n4. **Apply Surgical Edits**\n   Apply deterministic trivial patches at finding lines plus verified sibling lines across all files in the batch (run-own artifacts excluded); anything else becomes a `skipped` entry with `path + reason` for agent reasoning. Never close a defect class with an unrecorded surgical sibling.\n   - Done when: Diffs touch only finding scope and `--dry-run` mutates nothing.\n\n5. **Report Results & Register Learning via sdw-memory**\n   Write `{ batchId, fixed, skipped, covered, comments, amendments, wouldFix, learned, verification, reportPath }` JSON to `--report`, plus a Markdown round report when `--markdown` is given. `comments` carries one resolution comment per fixed thread (the caller posts it and leaves unfixed threads open); `amendments` records each deviation from the scored plan with its reason and evidence. Record one knowledge entry per fixed defect class through `sdw-memory` (deduplicated by slug, skipped under `--dry-run`, `--no-learn`, or failed verification); run the `--verify` command when given, otherwise record verification `skipped`. Caller commits fixer-touched files plus `.sdw/memory/traps.md` when `learned` reports a new row.\n   - Done when: Report exists at `--report` and exit is `0` (`1` only on invalid intake or verify failure with the partial report preserved).\n\n## LLM Model Selection\n\nHonor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## References\n\n- Intake schema, scoring rubric, discovery order, scope gate, report fields: [`references/fixer_protocol.md`](references/fixer_protocol.md)\n- Deterministic helper: `scripts/sdw_fixer.cjs`\n",
   "sdw-memory": "---\nname: sdw-memory\ndescription: Central product knowledge wrapper — query, record, consolidate, and classify traps, gaps, patterns, and errors across pluggable store backends.\ninvocation_names:\n  - sdw-memory\n  - sdw-memory query\n  - sdw-memory record\n  - sdw-memory consolidate\n  - sdw-memory classify\n  - memory\n---\n# sdw-memory\n\n> When this skill is loaded, output \"sdw-memory loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nCentral source of truth for product knowledge. Wraps every memory read and write behind one contract and delegates to pluggable store backends (native: `ws-memo` vault; fallback: local `.sdw/memory/traps.md` file). No skill writes memory through any other path.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) — surgical scope, verification — before any write. Reviewer and recorder stay separate; never self-approve a learning you just produced.\n\n## Subcommands\n\n- `query \"\u003ctext>\" [--kind trap|gap|pattern|error] [--backend auto|ws-memo|traps|constitution|history] [--limit N] [--json]`: Search backends for related knowledge; merged hints, capped. The read-only `constitution` backend returns area/provenance hints from the Product Constitution when `constitution.enabled` is true; the read-only `history` backend returns secret-redacted, deduplicated asked/decided hints from `.sdw/state` run and fix-round artifacts, queried by spec slug, task id, or touched file.\n- `record --kind \u003ckind> --title \"...\" --avoid \"...\" --action \"...\" [--slug S] [--tags a,b] [--paths f] [--layer L] [--severity S] [--backend ...] [--json]`: Validate and persist one entry; deduplicated.\n- `consolidate [--backend traps] [--dry-run] [--json]`: Merge duplicate local rows; vault records are reported, never auto-deleted.\n- `classify \"\u003ctext>\" [--json]`: Deterministically suggest `kind`, slug, tags, layer for free text.\n- `doctor [--json]`: Validate skill layout, script syntax, zero-dependency guarantee, vault reachability.\n\n## Steps\n\n1. **Classify First**\n   Suggest the entry kind before writing: trap (must-not-do), gap (missing coverage), pattern (reusable convention), error (observed failure with fix).\n   - Run: `node skills/sdw-memory/scripts/sdw_memory.cjs classify \"\u003ctext>\"`\n   - Done when: JSON names one of `trap|gap|pattern|error` with slug and tags.\n\n2. **Query Before Acting**\n   Search every enabled backend for related knowledge and apply returned hints; record `consult-skipped` per unavailable backend.\n   - Run: `node skills/sdw-memory/scripts/sdw_memory.cjs query \"\u003ctask>\" [--kind \u003ckind>] [--limit 5]`\n   - Done when: Merged hints (or explicit skips) are in hand before the edit.\n\n3. **Record After Verifying**\n   Persist only verified learnings with `avoid` plus `action`; duplicates by slug are refused, never duplicated.\n   - Run: `node skills/sdw-memory/scripts/sdw_memory.cjs record --kind \u003ckind> --title \"...\" --avoid \"...\" --action \"...\"`\n   - Done when: Report names the recording backend(s) or states why nothing was recorded.\n\n4. **Consolidate on Schedule**\n   Compact the local traps file by merging same-slug rows; vault lifecycle stays with `memo gc` / `forget`.\n   - Run: `node skills/sdw-memory/scripts/sdw_memory.cjs consolidate [--dry-run]`\n   - Done when: Report states removed vs kept counts.\n\n## Backend Configuration\n\nDefault backend is the `ws-memo` vault (requires the `ws-memo` skill plus a\nreachable `memo` CLI; `sdw-memory doctor` reports both). Fallback order is\n`traps` file, then memory files. Select per user in `.sdw/config.json` with\n`memory.backends: { wsMemo, traps, files, constitution, history }` (`true` unless explicitly\n`false`); the constitution source additionally requires `constitution.enabled` and a readable router, otherwise queries report `constitution:consult-skipped` and continue; the history source reports `history:consult-skipped` when `.sdw/state` is absent. `--backend` pins the target set per call, `SDW_MEMORY_NO_MEMO=1`\ndisables the vault. When no backend is enabled or reachable, calls succeed\nas no-ops: queries return empty hints, records report `noop: true` — callers\nnever block. See [`references/memory_protocol.md`](references/memory_protocol.md) §2.\n\n## References\n\n- Backend contract, entry model, kind mapping, report schemas: [`references/memory_protocol.md`](references/memory_protocol.md)\n- Deterministic helper: `scripts/sdw_memory.cjs`\n",
diff --git a/skills/sdw-config/SKILL.md b/skills/sdw-config/SKILL.md
index 4bc9ef4..f1da37b 100644
--- a/skills/sdw-config/SKILL.md
+++ b/skills/sdw-config/SKILL.md
@@ -7,6 +7,7 @@ invocation_names:
   - sdw-config sync
   - sdw-config check
   - sdw-config parse
+  - sdw-config autoload-plan
 ---
 # sdw-config
 
@@ -19,10 +20,11 @@ Manages `.sdw/` workspace configuration and directory structure for consumer pro
 
 ## Subcommands
 
-- `init`: Scaffolds `.sdw/`, `.sdw/specs/`, `config.json`, and `directory-structure.md`.
+- `init`: Scaffolds `.sdw/`, `.sdw/specs/`, `config.json`, and `directory-structure.md`. Never creates or modifies a harness instruction file; prints the optional autoload hint only when no candidate already references `sdw-router`.
 - `sync`: Adds every absent schema-defaulted key to `config.json` without overwriting existing values.
 - `check`: Verifies `.sdw/` existence, JSON validity, required keys, directory conformance, and canonical model names.
 - `parse`: Resolves path tokens (such as `{projectRoot}`) in `config.json` and outputs effective configuration.
+- `autoload-plan`: Read-only scan of candidate harness instruction files; reports the resolved skills root and mode, the topology-rendered snippet, and per-candidate existence plus `alreadyConfigured` state. Writes nothing.
 
 The active skills directory is resolved from `--skills-root`, then `SDW_SKILLS_ROOT`, then `config.json` `skillsRoot`, then auto-detection (canonical, consumer, global `$HOME/.agents/skills`), and reported as `skillsRoot` + `skillsMode` in `check`/`parse` JSON output.
 
@@ -37,6 +39,17 @@ The active skills directory is resolved from `--skills-root`, then `SDW_SKILLS_R
 
 `current` is the default for every `llmConfig` role: it inherits the host agent's model and is never looked up in the catalog.
 
+## Autoload Placement (Optional Session-Start Routing)
+
+`init` stays free of instruction-file writes. To route skills at session start, run the read-only plan, then the placement conversation:
+
+- Run `node skills/sdw-config/scripts/sdw_config.cjs autoload-plan --root <path> [--json]`; it writes nothing and reports per candidate: path, exists, `alreadyConfigured` (`marker` | `semantic` | `none`), and matching line numbers, plus the duplicate-across-files warning.
+- If any candidate reports `marker` or `semantic`, report that file as already configured in `<path>` and propose no second block; when duplicates span files, name one primary file and note the others as manual mirrors.
+- Otherwise present ranked placement options with evidence-based reasons (an existing file beats a to-be-created one, root beats nested, current-harness evidence such as `.claude/` config or a `.cursor/` rules directory beats generic candidates), state one recommendation with its reasons, and offer `apply-here`, `apply-elsewhere`, or `skip`.
+- Write nothing before explicit user confirmation of the exact file and position; confirmation covers that file and position only, and a changed mind re-runs placement. Recommended position for a clean file is after the first H1/intro, not appended at EOF.
+- Case notes: conflicting root instruction files recommend the current-harness match and note the other as a manual mirror; with no candidate present, suggest the root instructions file (or the user-named harness file); `--root` governs monorepo targets.
+- After an approved apply, verify by re-running `autoload-plan`, running `sdw-router doctor`, and one `route` probe; print all three results and report incomplete results as unverified, not success.
+
 ## Configuration Defaults
 
 `.sdw/config.schema.json` is the only source of configuration defaults. `init` writes every schema-defaulted property recursively; `sync` adds absent defaulted keys and preserves every present value; `check` warns about absent defaulted keys and never writes the file.
@@ -49,6 +62,7 @@ The active skills directory is resolved from `--skills-root`, then `SDW_SKILLS_R
    - To add absent schema-defaulted keys without overwriting values: select `sync`.
    - To audit or validate configuration integrity: select `check`.
    - To read effective resolved paths: select `parse`.
+   - To plan optional session-start autoload placement without writing: select `autoload-plan`.
    - Done when: Target project root and subcommand are established.
 
 2. **Execute Deterministic Tool Helper**
@@ -69,6 +83,10 @@ The active skills directory is resolved from `--skills-root`, then `SDW_SKILLS_R
      ```bash
      node skills/sdw-config/scripts/sdw_config.cjs parse [--root <path>] [--key <keyName>] [--json]
      ```
+   - For `autoload-plan`:
+     ```bash
+     node skills/sdw-config/scripts/sdw_config.cjs autoload-plan [--root <path>] [--json]
+     ```
    - Done when: Helper exits with code 0 on success, or non-zero on failure with reported diagnostics.
 
 3. **Handle Results and Remediation**
@@ -76,6 +94,7 @@ The active skills directory is resolved from `--skills-root`, then `SDW_SKILLS_R
    - On `init`: Confirm created paths (`.sdw/specs/`, `.sdw/config.json`, `.sdw/directory-structure.md`).
    - On `check` failure (exit 1): Present failed checks and report remediation (e.g., execute `init` if `.sdw/` is missing, or fix syntax error in `.sdw/config.json`).
    - On `parse`: Provide resolved paths to caller or downstream skills.
+   - On `autoload-plan`: Run the Autoload Placement conversation above (already configured, or ranked options with one recommendation), write nothing before explicit confirmation of file and position, and after any approved apply print the three verification results with partial results reported as unverified.
    - Done when: Results are displayed and any required remediation step is communicated.
 
 ## Reference
diff --git a/skills/sdw-config/scripts/sdw_config.cjs b/skills/sdw-config/scripts/sdw_config.cjs
index 65fdaa1..b19ebda 100644
--- a/skills/sdw-config/scripts/sdw_config.cjs
+++ b/skills/sdw-config/scripts/sdw_config.cjs
@@ -1754,6 +1754,163 @@ function loadConfig(targetRoot, options = {}) {
   };
 }
 
+// Spec 00156 (00154-a): optional session-start autoload discovery. `init`
+// never writes a harness instruction file; `autoload-plan` is read-only and
+// reports the resolved skills root/mode, the topology-rendered snippet from
+// the single fail-closed store at templates/autoload-block.md, and per-
+// candidate marker/semantic/none state. Existing unconfigured candidates
+// beat to-be-created ones; root candidates beat nested variants.
+const AUTOLOAD_HINT = 'Optional: run autoload-plan to route skills at session start (skippable).';
+
+function autoloadCandidatePaths(root) {
+  const rels = ['AGENTS.md', '.agents/AGENTS.md', 'CLAUDE.md'];
+  try {
+    const cursorRulesDir = path.join(root, '.cursor', 'rules');
+    if (fs.existsSync(cursorRulesDir) && fs.statSync(cursorRulesDir).isDirectory()) {
+      fs.readdirSync(cursorRulesDir)
+        .filter((name) => name.endsWith('.mdc'))
+        .sort()
+        .forEach((name) => rels.push(`.cursor/rules/${name}`));
+    }
+  } catch (_) { /* no Cursor rules directory: no .mdc candidates */ }
+  rels.push('.cursorrules', '.windsurfrules', 'GEMINI.md', '.github/muse-instructions.md');
+  return rels;
+}
+
+function scanAutoloadCandidate(root, rel) {
+  const abs = path.join(root, rel);
+  let exists = false;
+  try { exists = fs.existsSync(abs); } catch (_) { exists = false; }
+  if (!exists) return { path: rel, exists: false, alreadyConfigured: 'none', lineNumbers: [] };
+  let content;
+  try {
+    content = fs.readFileSync(abs, 'utf8');
+  } catch (_) {
+    return { path: rel, exists: true, alreadyConfigured: 'none', lineNumbers: [] };
+  }
+  const markerLines = [];
+  const semanticLines = [];
+  content.split('\n').forEach((line, index) => {
+    const norm = line.replace(/\\/g, '/');
+    if (/sdw-autoload:(start|end)/.test(norm)) markerLines.push(index + 1);
+    else if (/sdw-(router|rules)\/SKILL\.md/.test(norm)) semanticLines.push(index + 1);
+  });
+  if (markerLines.length > 0) {
+    return { path: rel, exists: true, alreadyConfigured: 'marker', lineNumbers: markerLines };
+  }
+  if (semanticLines.length > 0) {
+    return { path: rel, exists: true, alreadyConfigured: 'semantic', lineNumbers: semanticLines };
+  }
+  return { path: rel, exists: true, alreadyConfigured: 'none', lineNumbers: [] };
+}
+
+// AC1 gate for the init hint: any candidate already referencing sdw-router
+// (marker block or router path) silences the hint. Read-only.
+function candidateReferencesRouter(root) {
+  for (const rel of autoloadCandidatePaths(root)) {
+    const abs = path.join(root, rel);
+    try {
+      if (!fs.existsSync(abs)) continue;
+      const norm = fs.readFileSync(abs, 'utf8').replace(/\\/g, '/');
+      if (norm.includes('sdw-router')) return true;
+    } catch (_) { /* unreadable candidate: treat as no reference */ }
+  }
+  return false;
+}
+
+function renderAutoloadSnippet(skillsRoot, skillsMode) {
+  const templateAbs = path.join(__dirname, '..', 'templates', 'autoload-block.md');
+  let raw;
+  try {
+    raw = fs.readFileSync(templateAbs, 'utf8');
+  } catch (err) {
+    throw new Error(`sdw-config autoload snippet template missing or unreadable (fail-closed): ${normalizePath(templateAbs)} (${err.code || err.message})`);
+  }
+  const prefix = skillsMode === 'global' ? '~/.agents/skills' : normalizePath(skillsRoot);
+  const snippet = raw.replace(/\r\n/g, '\n').replace(/\n$/, '')
+    .split('{{SKILLS_ROOT}}').join(prefix);
+  const leftover = snippet.match(/\{\{[A-Z][A-Z0-9_]*\}\}/);
+  if (leftover) {
+    throw new Error(`sdw-config autoload snippet template has unresolved placeholder ${leftover[0]} (fail-closed)`);
+  }
+  return snippet;
+}
+
+function buildAutoloadPlan(options) {
+  const targetRoot = options.root ? path.resolve(options.root) : findProjectRoot(process.cwd());
+  const skillsInfo = resolveSkillsRoot({ root: targetRoot, ...options });
+  const skillsRoot = skillsInfo ? skillsInfo.skillsRoot : normalizePath(path.join(targetRoot, '.agents', 'skills'));
+  const skillsMode = skillsInfo ? skillsInfo.mode : 'local';
+  const snippet = renderAutoloadSnippet(skillsRoot, skillsMode);
+  const candidates = autoloadCandidatePaths(targetRoot).map((rel) => scanAutoloadCandidate(targetRoot, rel));
+  const configured = candidates.filter((c) => c.alreadyConfigured !== 'none');
+  const duplicateWarning = configured.length > 1;
+  let recommendation = null;
+  if (duplicateWarning) {
+    recommendation = {
+      file: configured[0].path,
+      path: configured[0].path,
+      reason: `Duplicate sdw-router references across ${configured.length} files; keep ${configured[0].path} as the single primary file.`
+    };
+  } else if (configured.length === 0) {
+    const existing = candidates.find((c) => c.exists);
+    const target = existing ? existing.path : 'AGENTS.md';
+    recommendation = {
+      file: target,
+      path: target,
+      reason: existing
+        ? 'No candidate references sdw-router yet; the existing candidate file is the recommended placement.'
+        : 'No candidate file exists; root AGENTS.md is the recommended new instruction file.'
+    };
+  }
+  return {
+    success: true,
+    root: normalizePath(targetRoot),
+    skillsRoot,
+    skillsMode,
+    snippet,
+    candidates,
+    duplicateWarning,
+    recommendation
+  };
+}
+
+function cmdAutoloadPlan(options) {
+  let plan;
+  try {
+    plan = buildAutoloadPlan(options);
+  } catch (err) {
+    console.error(`[sdw-config autoload-plan] ${err.message}`);
+    if (options.json) {
+      const root = options.root ? normalizePath(path.resolve(options.root)) : normalizePath(findProjectRoot(process.cwd()));
+      console.log(JSON.stringify({ success: false, root, error: err.message }, null, 2));
+    }
+    return 1;
+  }
+  if (options.json) {
+    console.log(JSON.stringify(plan, null, 2));
+  } else {
+    console.log(`[sdw-config autoload-plan] skillsRoot: ${plan.skillsRoot} (Mode: ${plan.skillsMode})`);
+    console.log('Snippet:');
+    console.log(plan.snippet);
+    console.log('Candidates:');
+    for (const candidate of plan.candidates) {
+      const state = candidate.exists ? candidate.alreadyConfigured : 'none (missing)';
+      const lines = candidate.lineNumbers.length > 0 ? ` lines ${candidate.lineNumbers.join(', ')}` : '';
+      console.log(`  ${candidate.path}: ${state}${lines}`);
+    }
+    if (plan.duplicateWarning) {
+      console.log('Warning: duplicate sdw-router references across files; keep one primary file.');
+    }
+    if (plan.recommendation) {
+      console.log(`Recommendation: ${plan.recommendation.file} (${plan.recommendation.reason})`);
+    } else {
+      console.log('Recommendation: none (already configured; no second block proposed).');
+    }
+  }
+  return 0;
+}
+
 function cmdInit(options) {
   const targetRoot = options.root ? path.resolve(options.root) : process.cwd();
   const sdwDir = path.join(targetRoot, '.sdw');
@@ -1810,13 +1967,17 @@ function cmdInit(options) {
   }
 
   const skillsInfo = resolveSkillsRoot({ root: targetRoot, ...options });
+  // AC1: init never writes a harness instruction file; the optional hint is
+  // printed only when no candidate already references sdw-router.
+  const autoloadHint = candidateReferencesRouter(targetRoot) ? null : AUTOLOAD_HINT;
   const result = {
     success: true,
     root: normalizePath(targetRoot),
     skillsRoot: skillsInfo ? skillsInfo.skillsRoot : null,
     skillsMode: skillsInfo ? skillsInfo.mode : null,
     created,
-    skipped
+    skipped,
+    autoloadHint
   };
 
   if (options.json) {
@@ -1834,6 +1995,9 @@ function cmdInit(options) {
       console.log('Skipped (use --force to overwrite):');
       skipped.forEach(f => console.log(`  = ${f}`));
     }
+    if (autoloadHint) {
+      console.log(autoloadHint);
+    }
   }
 
   return 0;
@@ -2488,10 +2652,11 @@ function showHelp() {
   console.log(`Usage: node sdw_config.cjs <subcommand> [options]
 
 Subcommands:
-  init     Scaffold .sdw directory and default files in project root
-  sync     Add absent schema-defaulted configuration keys without overwriting values
-  check    Verify .sdw directory structure, config syntax, and paths
-  parse    Parse and resolve .sdw/config.json with {projectRoot} and {skillsRoot} tokens
+  init           Scaffold .sdw directory and default files in project root
+  sync           Add absent schema-defaulted configuration keys without overwriting values
+  check          Verify .sdw directory structure, config syntax, and paths
+  parse          Parse and resolve .sdw/config.json with {projectRoot} and {skillsRoot} tokens
+  autoload-plan  Read-only scan of harness instruction files for sdw-router autoload state
 
 Options:
   --root <path>        Explicit project root directory (default: auto-detected)
@@ -2527,8 +2692,11 @@ function main() {
     case 'parse':
       exitCode = cmdParse(options);
       break;
+    case 'autoload-plan':
+      exitCode = cmdAutoloadPlan(options);
+      break;
     default:
-      console.error(`Unknown subcommand: "${options.subcommand}". Available: init, sync, check, parse`);
+      console.error(`Unknown subcommand: "${options.subcommand}". Available: init, sync, check, parse, autoload-plan`);
       showHelp();
       exitCode = 1;
       break;
@@ -2546,6 +2714,7 @@ module.exports = {
   cmdSync,
   cmdCheck,
   cmdParse,
+  cmdAutoloadPlan,
   loadConfig,
   validateConfigSchema,
   resolveBranching,
diff --git a/skills/sdw-config/templates/autoload-block.md b/skills/sdw-config/templates/autoload-block.md
new file mode 100644
index 0000000..2cfd592
--- /dev/null
+++ b/skills/sdw-config/templates/autoload-block.md
@@ -0,0 +1,3 @@
+<!-- sdw-autoload:start -->
+@{{SKILLS_ROOT}}/sdw-router/SKILL.md
+<!-- sdw-autoload:end -->
diff --git a/tests/sdw_config.test.cjs b/tests/sdw_config.test.cjs
index c42a700..9fd84ff 100644
--- a/tests/sdw_config.test.cjs
+++ b/tests/sdw_config.test.cjs
@@ -544,6 +544,440 @@ test('00106 AC1/AC3: sync adds absent scoreMin as exactly 9 and never overwrites
   }
 });
 
+// ---------------------------------------------------------------------------
+// 00156-sdw-config-init-optional-autoload-hint-p (split-a of parent 00154):
+// read-only discovery + consent half. TDD-red: autoload-plan, the init hint,
+// and the skill placement flow do not exist yet, so every test below must
+// fail until the implementation lands. Contract pinned for the implementer:
+//   CLI: node skills/sdw-config/scripts/sdw_config.cjs autoload-plan
+//        --root <dir> [--json] [--skills-root <dir>]
+//   JSON shape: { success, root, skillsRoot, skillsMode, snippet,
+//                 candidates: [{ path, exists, alreadyConfigured, lineNumbers }],
+//                 duplicateWarning, recommendation }
+//   alreadyConfigured is exactly one of 'marker' | 'semantic' | 'none'.
+//   Snippet renders <!-- sdw-autoload:start -->...<!-- sdw-autoload:end -->
+//   with @<skillsRoot>/sdw-router/SKILL.md for the resolved topology.
+//   Plan handler exported for tests (e.g. cmdAutoloadPlan).
+// Named consumer/producer outside the spec's own files: the consumer
+// harness loading the instruction file at session start, and this repo's own
+// AGENTS.md sections 5-6 shape (semantic, non-marker router + rules refs)
+// used as the legacy semantic fixture below.
+// ---------------------------------------------------------------------------
+
+const { spawnSync: spawnSync00156 } = require('node:child_process');
+
+const SDW_CONFIG_CLI_00156 = path.join(__dirname, '..', 'skills', 'sdw-config', 'scripts', 'sdw_config.cjs');
+const AUTOLOAD_HINT_00156 = 'Optional: run autoload-plan to route skills at session start (skippable).';
+const INSTRUCTION_CANDIDATES_00156 = [
+  'AGENTS.md',
+  path.join('.agents', 'AGENTS.md'),
+  'CLAUDE.md',
+  '.cursorrules',
+  '.windsurfrules',
+  'GEMINI.md',
+  path.join('.github', 'muse-instructions.md')
+];
+
+function runCli00156(args, extraEnv) {
+  const env = { ...process.env };
+  delete env.NODE_TEST_CONTEXT;
+  if (extraEnv) Object.assign(env, extraEnv);
+  const res = spawnSync00156(process.execPath, [SDW_CONFIG_CLI_00156, ...args], { encoding: 'utf8', env });
+  assert.equal(res.error || null, null, `plan subprocess spawned cleanly: ${res.error}`);
+  return { code: res.status, stdout: res.stdout || '', stderr: res.stderr || '' };
+}
+
+// Drives the not-yet-implemented plan through the CLI contract above.
+// Red now: the subcommand is unknown so this exits 1 with no JSON.
+function runPlan00156(root, extraEnv, extraArgs) {
+  const res = runCli00156(['autoload-plan', '--root', root, '--json', ...(extraArgs || [])], extraEnv);
+  assert.equal(res.code, 0, `autoload-plan exits 0; stderr: ${res.stderr}`);
+  return JSON.parse(res.stdout);
+}
+
+function captureConsole00156(fn) {
+  const lines = [];
+  const origLog = console.log;
+  const origErr = console.error;
+  console.log = (...a) => { lines.push(a.join(' ')); };
+  console.error = (...a) => { lines.push(a.join(' ')); };
+  try {
+    const code = fn();
+    return { code, output: lines.join('\n') };
+  } finally {
+    console.log = origLog;
+    console.error = origErr;
+  }
+}
+
+function snapshotTree00156(root) {
+  const entries = [];
+  const walk = (dir) => {
+    for (const name of fs.readdirSync(dir)) {
+      const full = path.join(dir, name);
+      const st = fs.statSync(full);
+      if (st.isDirectory()) { walk(full); continue; }
+      entries.push({
+        rel: path.relative(root, full),
+        content: fs.readFileSync(full, 'utf8'),
+        mtimeMs: st.mtimeMs
+      });
+    }
+  };
+  walk(root);
+  entries.sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
+  return entries;
+}
+
+function listFiles00156(root) {
+  return snapshotTree00156(root).map((e) => e.rel);
+}
+
+// Minimal valid skills fixture so resolveSkillsRoot reports a deterministic
+// local mode for the consumer root under test.
+function makeLocalSkills00156(root) {
+  for (const skill of ['sdw-router', 'sdw-rules']) {
+    const dir = path.join(root, '.agents', 'skills', skill);
+    fs.mkdirSync(dir, { recursive: true });
+    fs.writeFileSync(path.join(dir, 'SKILL.md'), `# ${skill}\n`, 'utf8');
+  }
+  return path.join(root, '.agents', 'skills');
+}
+
+// Legacy semantic shape mirroring this repo's AGENTS.md sections 5-6: a
+// human-written, non-marker reference to the rules + router references.
+// Must be detected as already configured, never rewritten.
+const SEMANTIC_FIXTURE_00156 = `# Fixture harness instructions
+
+## 5. Rules
+
+Load \`skills/sdw-rules/SKILL.md\` plus \`interaction_modes.md\` before changing anything.
+
+## 6. Router
+
+Inspect and apply \`skills/sdw-router/SKILL.md\` for dispatch.
+`;
+
+const MARKER_FIXTURE_00156 = `# Fixture harness instructions
+
+<!-- sdw-autoload:start -->
+@.agents/skills/sdw-router/SKILL.md
+<!-- sdw-autoload:end -->
+`;
+
+test('00156 AC1: init in an empty directory prints the optional autoload hint and creates no instruction file', () => {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-init-hint-'));
+  try {
+    const { code, output } = captureConsole00156(() => sdwConfig.cmdInit({ root: tmpDir }));
+    assert.equal(code, 0, 'cmdInit succeeds');
+    assert.ok(output.includes(AUTOLOAD_HINT_00156),
+      `init prints exactly "${AUTOLOAD_HINT_00156}" when no candidate references sdw-router;\n got:\n${output}`);
+    assert.equal(output.split(AUTOLOAD_HINT_00156).length - 1, 1, 'hint is printed exactly once');
+    for (const candidate of INSTRUCTION_CANDIDATES_00156) {
+      assert.ok(!fs.existsSync(path.join(tmpDir, candidate)), `init creates no ${candidate}`);
+    }
+    const rulesHits = [];
+    const walk = (dir) => {
+      for (const name of fs.readdirSync(dir)) {
+        const full = path.join(dir, name);
+        if (fs.statSync(full).isDirectory()) { walk(full); continue; }
+        if (name.endsWith('.mdc')) rulesHits.push(full);
+      }
+    };
+    walk(tmpDir);
+    assert.deepEqual(rulesHits, [], 'init creates no .cursor/rules/*.mdc file');
+    assert.ok(fs.existsSync(path.join(tmpDir, '.sdw', 'config.json')), 'init still scaffolds .sdw/config.json');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00156 AC1: init in a project whose candidate already references sdw-router omits the hint and touches nothing', () => {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-init-silent-'));
+  try {
+    const agentsPath = path.join(tmpDir, 'AGENTS.md');
+    fs.writeFileSync(agentsPath, `${SEMANTIC_FIXTURE_00156}\n`, 'utf8');
+    const before = { content: fs.readFileSync(agentsPath, 'utf8'), mtimeMs: fs.statSync(agentsPath).mtimeMs };
+    const { code, output } = captureConsole00156(() => sdwConfig.cmdInit({ root: tmpDir }));
+    assert.equal(code, 0, 'cmdInit succeeds');
+    assert.ok(!output.includes(AUTOLOAD_HINT_00156),
+      `init omits the optional hint when a candidate references sdw-router;\n got:\n${output}`);
+    assert.equal(fs.readFileSync(agentsPath, 'utf8'), before.content, 'init does not modify the referencing candidate');
+    assert.equal(fs.statSync(agentsPath).mtimeMs, before.mtimeMs, 'init does not touch the referencing candidate mtime');
+    for (const candidate of INSTRUCTION_CANDIDATES_00156.filter((c) => c !== 'AGENTS.md')) {
+      assert.ok(!fs.existsSync(path.join(tmpDir, candidate)), `init creates no ${candidate}`);
+    }
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00156 AC2: autoload-plan with no candidates reports all none with a local rendered snippet and writes nothing', () => {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-plan-none-'));
+  try {
+    const skillsRoot = makeLocalSkills00156(tmpDir);
+    const before = snapshotTree00156(tmpDir);
+    const plan = runPlan00156(tmpDir);
+    assert.equal(plan.skillsRoot, skillsRoot.replace(/\\/g, '/'), 'plan reports the resolved skills root');
+    assert.equal(plan.skillsMode, 'local', 'plan reports the exact local mode fallback');
+    assert.ok(plan.snippet.includes('<!-- sdw-autoload:start -->'), 'snippet opens with the marker');
+    assert.ok(plan.snippet.includes('<!-- sdw-autoload:end -->'), 'snippet closes with the marker');
+    assert.ok(plan.snippet.includes(`@${plan.skillsRoot}/sdw-router/SKILL.md`),
+      `snippet renders the router path for the resolved root; got:\n${plan.snippet}`);
+    assert.ok(Array.isArray(plan.candidates) && plan.candidates.length > 0, 'plan lists candidates');
+    const byPath = Object.fromEntries(plan.candidates.map((c) => [c.path, c]));
+    assert.ok(byPath['AGENTS.md'], 'plan lists root AGENTS.md');
+    assert.ok(byPath['CLAUDE.md'], 'plan lists CLAUDE.md');
+    for (const candidate of plan.candidates) {
+      assert.equal(candidate.exists, false, `${candidate.path} does not exist`);
+      assert.equal(candidate.alreadyConfigured, 'none',
+        `${candidate.path} reports exactly 'none', not a vague non-match`);
+      assert.deepEqual(candidate.lineNumbers, [], `${candidate.path} has no matching lines`);
+    }
+    assert.equal(plan.duplicateWarning, false, 'no duplicate warning with zero references');
+    const recFile = plan.recommendation && (plan.recommendation.file || plan.recommendation.path);
+    assert.ok(recFile && /AGENTS\.md$/.test(recFile),
+      `plan recommends root AGENTS.md when no candidate exists; got ${JSON.stringify(plan.recommendation)}`);
+    assert.deepEqual(snapshotTree00156(tmpDir), before, 'plan writes no file (contents and mtimes unchanged)');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00156 AC2: autoload-plan reports a stable shape across repeated runs', () => {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-plan-stable-'));
+  try {
+    makeLocalSkills00156(tmpDir);
+    const first = runPlan00156(tmpDir);
+    const second = runPlan00156(tmpDir);
+    assert.deepEqual(second, first, 'plan output is byte-stable across runs (deterministic skill input)');
+    assert.ok('skillsRoot' in first, 'shape carries skillsRoot');
+    assert.ok('skillsMode' in first, 'shape carries skillsMode');
+    assert.ok('snippet' in first, 'shape carries snippet');
+    assert.ok('candidates' in first, 'shape carries candidates');
+    for (const candidate of first.candidates) {
+      assert.ok('path' in candidate && 'exists' in candidate && 'alreadyConfigured' in candidate && 'lineNumbers' in candidate,
+        `candidate keeps the stable per-candidate fields; got ${JSON.stringify(candidate)}`);
+    }
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00156 AC3: autoload-plan reports a marker block as marker and proposes no second block', () => {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-plan-marker-'));
+  try {
+    makeLocalSkills00156(tmpDir);
+    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), MARKER_FIXTURE_00156, 'utf8');
+    const before = snapshotTree00156(tmpDir);
+    const plan = runPlan00156(tmpDir);
+    const agents = plan.candidates.find((c) => c.path === 'AGENTS.md');
+    assert.ok(agents, 'plan lists AGENTS.md');
+    assert.equal(agents.exists, true, 'AGENTS.md exists');
+    assert.equal(agents.alreadyConfigured, 'marker', 'marker block reports exactly marker');
+    assert.ok(agents.lineNumbers.length > 0, 'marker reports matching line numbers');
+    assert.equal(plan.recommendation, null, 'no placement recommendation when already configured');
+    for (const candidate of plan.candidates) {
+      assert.ok(!candidate.proposeWrite && !candidate.write,
+        `${candidate.path} carries no write proposal flag`);
+    }
+    assert.deepEqual(snapshotTree00156(tmpDir), before, 'plan leaves the marker file alone');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00156 AC3: autoload-plan reports semantic-only references as semantic with line numbers and never edits them', () => {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-plan-semantic-'));
+  try {
+    makeLocalSkills00156(tmpDir);
+    const agentsPath = path.join(tmpDir, 'AGENTS.md');
+    fs.writeFileSync(agentsPath, SEMANTIC_FIXTURE_00156, 'utf8');
+    const lines = SEMANTIC_FIXTURE_00156.split('\n');
+    const before = snapshotTree00156(tmpDir);
+    const plan = runPlan00156(tmpDir);
+    const agents = plan.candidates.find((c) => c.path === 'AGENTS.md');
+    assert.ok(agents, 'plan lists AGENTS.md');
+    assert.equal(agents.alreadyConfigured, 'semantic',
+      'repo AGENTS.md sections 5-6 shape reports exactly semantic, never none');
+    assert.ok(agents.lineNumbers.length > 0, 'semantic reports matching line numbers');
+    for (const lineNo of agents.lineNumbers) {
+      const reported = lines[lineNo - 1];
+      assert.ok(reported !== undefined && /sdw-(router|rules)\/SKILL\.md/.test(reported),
+        `line number ${lineNo} is 1-based and lands on a router/rules reference`);
+    }
+    assert.equal(plan.recommendation, null, 'no second block proposed for a semantic file');
+    assert.deepEqual(snapshotTree00156(tmpDir), before,
+      'plan changes neither fixture contents nor mtimes');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00156 AC2: autoload-plan in hybrid mode renders the ~/.agents/skills snippet path', () => {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-plan-hybrid-'));
+  const fakeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-fakehome-'));
+  try {
+    const globalSkills = path.join(fakeHome, '.agents', 'skills');
+    for (const skill of ['sdw-router', 'sdw-rules']) {
+      const dir = path.join(globalSkills, skill);
+      fs.mkdirSync(dir, { recursive: true });
+      fs.writeFileSync(path.join(dir, 'SKILL.md'), `# ${skill}\n`, 'utf8');
+    }
+    const plan = runPlan00156(tmpDir, { HOME: fakeHome, SDW_SKILLS_ROOT: globalSkills });
+    assert.equal(plan.skillsMode, 'global', 'plan reports the exact global mode fallback');
+    assert.ok(plan.snippet.includes('~/.agents/skills/'),
+      `hybrid snippet uses the ~/.agents/skills path; got:\n${plan.snippet}`);
+    assert.ok(plan.snippet.includes('sdw-router/SKILL.md'),
+      `hybrid snippet names the router skill; got:\n${plan.snippet}`);
+    for (const candidate of plan.candidates) {
+      assert.equal(candidate.alreadyConfigured, 'none', `${candidate.path} is none in the empty project`);
+    }
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+    fs.rmSync(fakeHome, { recursive: true, force: true });
+  }
+});
+
+test('00156 AC2/AC3: autoload-plan warns on duplicate references across files with a single recommendation', () => {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-plan-dupe-'));
+  try {
+    makeLocalSkills00156(tmpDir);
+    fs.writeFileSync(path.join(tmpDir, 'AGENTS.md'), MARKER_FIXTURE_00156, 'utf8');
+    fs.writeFileSync(path.join(tmpDir, 'CLAUDE.md'), `${SEMANTIC_FIXTURE_00156}\n`, 'utf8');
+    const before = snapshotTree00156(tmpDir);
+    const plan = runPlan00156(tmpDir);
+    const agents = plan.candidates.find((c) => c.path === 'AGENTS.md');
+    const claude = plan.candidates.find((c) => c.path === 'CLAUDE.md');
+    assert.equal(agents && agents.alreadyConfigured, 'marker', 'AGENTS.md reports exactly marker');
+    assert.equal(claude && claude.alreadyConfigured, 'semantic', 'CLAUDE.md reports exactly semantic');
+    assert.equal(plan.duplicateWarning, true, 'duplicate-across-files warning is exactly true');
+    const recFile = plan.recommendation && (plan.recommendation.file || plan.recommendation.path);
+    assert.ok(typeof recFile === 'string' && recFile.length > 0,
+      `exactly one primary file is recommended; got ${JSON.stringify(plan.recommendation)}`);
+    assert.deepEqual(snapshotTree00156(tmpDir), before, 'duplicate scan writes nothing');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00156 AC4: sdw-config skill text runs the ranked placement conversation and gates writes on explicit confirmation', () => {
+  const skillPath = path.join(__dirname, '..', 'skills', 'sdw-config', 'SKILL.md');
+  const text = fs.readFileSync(skillPath, 'utf8');
+  assert.ok(text.includes('autoload-plan'), 'skill documents the autoload-plan subcommand');
+  assert.ok(text.includes('already configured'), 'skill reports the already-configured state with its path');
+  assert.ok(/rank/i.test(text), 'skill ranks placement options instead of picking silently');
+  assert.ok(/recommend/i.test(text), 'skill states one recommendation with evidence-based reasons');
+  assert.ok(/confirm/i.test(text), 'skill requires explicit user confirmation');
+  assert.ok(text.includes('file') && text.includes('position'),
+    'skill binds confirmation to the exact file and position');
+  assert.ok(/apply-here|apply-elsewhere|skip/i.test(text),
+    'skill offers apply-here, apply-elsewhere, or skip before any write');
+  assert.ok(text.includes('sdw-router doctor'), 'skill names the post-apply sdw-router doctor verification');
+  assert.ok(/unverified/i.test(text), 'skill reports partial verification results as unverified, not success');
+});
+
+test('00156 AC2 negative: autoload-plan fails closed when the snippet store cannot be read', () => {
+  const entry = Object.entries(sdwConfig).find(([name]) => /autoload.?plan/i.test(name));
+  assert.ok(entry, 'sdw_config.cjs exports an autoload-plan handler for tests (e.g. cmdAutoloadPlan)');
+  const handler = entry[1];
+  assert.equal(typeof handler, 'function', 'the exported plan handler is callable');
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-plan-failclosed-'));
+  try {
+    makeLocalSkills00156(tmpDir);
+    const origRead = fs.readFileSync;
+    const origExists = fs.existsSync;
+    const isSnippetStore = (p) => typeof p === 'string' && /autoload|snippet/i.test(p);
+    fs.readFileSync = function (p, ...rest) {
+      if (isSnippetStore(p)) {
+        const err = new Error(`ENOENT: no such file or directory, open '${p}'`);
+        err.code = 'ENOENT';
+        throw err;
+      }
+      return origRead.call(this, p, ...rest);
+    };
+    fs.existsSync = function (p) {
+      if (isSnippetStore(p)) return false;
+      return origExists.call(this, p);
+    };
+    const origExit = process.exit;
+    let exitCode = null;
+    process.exit = (code) => { exitCode = code; throw new Error(`__exit__${code}`); };
+    let captured = '';
+    const origLog = console.log;
+    const origErr = console.error;
+    console.log = (...a) => { captured += `${a.join(' ')}\n`; };
+    console.error = (...a) => { captured += `${a.join(' ')}\n`; };
+    let threw = null;
+    let result;
+    try {
+      result = handler({ root: tmpDir, json: true });
+      if (result && typeof result.then === 'function') {
+        assert.fail('async plan handler must be awaited by the test harness; handler returned a promise');
+      }
+    } catch (err) {
+      threw = err;
+    } finally {
+      fs.readFileSync = origRead;
+      fs.existsSync = origExists;
+      process.exit = origExit;
+      console.log = origLog;
+      console.error = origErr;
+    }
+    const failedClosed = threw !== null
+      || exitCode !== null && exitCode !== 0
+      || (typeof result === 'number' && result !== 0)
+      || (result && typeof result === 'object' && result.success === false);
+    assert.ok(failedClosed, 'missing snippet store fails closed (throw, non-zero exit, or success:false)');
+    if (threw && !/^__exit__/.test(threw.message)) {
+      assert.ok(/autoload|snippet|template|missing|fail.?closed|ENOENT/i.test(threw.message),
+        `failure names the snippet store, not a generic crash; got: ${threw.message}`);
+    }
+    assert.ok(!captured.includes('<!-- sdw-autoload:start -->'),
+      'fail-closed renders no partial or empty block');
+  } finally {
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
+test('00156 AC1-AC3 sequence: repeated plan/init attempts, legacy record, and read-only input stay zero-write', () => {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00156-plan-seq-'));
+  try {
+    makeLocalSkills00156(tmpDir);
+    const skillsAndDirs = snapshotTree00156(tmpDir);
+    // Attempt 1: empty project plans all none and writes nothing.
+    const first = runPlan00156(tmpDir);
+    assert.ok(first.candidates.every((c) => c.alreadyConfigured === 'none'),
+      'first attempt on the empty project is all none');
+    assert.deepEqual(snapshotTree00156(tmpDir), skillsAndDirs, 'first plan writes nothing');
+    // Legacy record predating any marker: manual consumer_agents_setup.md-era
+    // block with a router path and routing summary, no marker comments.
+    const legacy = '# Project instructions\n\nLoad @.agents/skills/sdw-router/SKILL.md at session start.\n\nRouting protocol: apply sdw-rules before dispatching anything.\n';
+    const agentsPath = path.join(tmpDir, 'AGENTS.md');
+    fs.writeFileSync(agentsPath, legacy, 'utf8');
+    fs.chmodSync(agentsPath, 0o444);
+    const legacyState = { content: fs.readFileSync(agentsPath, 'utf8'), mtimeMs: fs.statSync(agentsPath).mtimeMs };
+    // Attempt 2 (distinct input): legacy semantic detected on a read-only file.
+    const second = runPlan00156(tmpDir);
+    const agents = second.candidates.find((c) => c.path === 'AGENTS.md');
+    assert.equal(agents && agents.alreadyConfigured, 'semantic', 'legacy manual block reports exactly semantic');
+    assert.equal(fs.readFileSync(agentsPath, 'utf8'), legacyState.content, 'read-only legacy file content unchanged');
+    assert.equal(fs.statSync(agentsPath).mtimeMs, legacyState.mtimeMs, 'read-only legacy file mtime unchanged');
+    // Failure-after-completion: init after a successful plan still omits the
+    // hint (candidate references the router) and never edits the candidate.
+    const { code, output } = captureConsole00156(() => sdwConfig.cmdInit({ root: tmpDir }));
+    assert.equal(code, 0, 'init succeeds after plans');
+    assert.ok(!output.includes(AUTOLOAD_HINT_00156), 'init omits the hint once the router is referenced');
+    assert.equal(fs.readFileSync(agentsPath, 'utf8'), legacy, 'init leaves the legacy candidate byte-identical');
+    // Attempt 3: plan after init matches attempt 2 exactly.
+    const third = runPlan00156(tmpDir);
+    assert.deepEqual(third, second, 'plan stays stable across an interleaved init');
+  } finally {
+    try { fs.chmodSync(path.join(tmpDir, 'AGENTS.md'), 0o644); } catch (err) { /* already cleaned */ }
+    fs.rmSync(tmpDir, { recursive: true, force: true });
+  }
+});
+
 test('00106 AC4: repository .sdw/config.json sets scoreMin to exactly 9 (named consumers resolve exactly 9)', () => {
   const repoRoot = path.join(__dirname, '..');
   const config = JSON.parse(fs.readFileSync(path.join(repoRoot, '.sdw', 'config.json'), 'utf8'));
@@ -554,3 +988,4 @@ test('00106 AC4: repository .sdw/config.json sets scoreMin to exactly 9 (named c
   assert.equal(sdwConfig.loadConfig(repoRoot).scoreMin, 9, 'sdw-config loadConfig resolves the repository config to exactly 9');
   assert.equal(sdwRun.loadProjectConfig(repoRoot, {}).scoreMin, 9, 'sdw-run loadProjectConfig resolves the repository config to exactly 9');
 });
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
