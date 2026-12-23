# Conformance judge — 00146-v01-us-220-feat-sdw-batch-status-auto-shows

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (17)
- AC1: When `sdw-batch status` runs without an id against a paused batch, the system shall auto-select the newest manifest by mtime and print an aligned table with a `paused at item N/total` header and the exact resume command.
- AC2: When `sdw-batch status` runs and no batch manifest exists, the system shall print `No batch running` guidance with `sdw-batch run <specPath...>` and exit 0.
- AC3: If an explicit batch id names no manifest, then the system shall exit non-zero with an error naming that id.
- AC4: Where `--json` is passed to `sdw-batch status`, the system shall print byte-identical raw manifest JSON unchanged from current behavior.
- AC5: When `sdw-batch status` runs while a batch or run is in flight, the system shall not write the batch manifest or run state.
- AC6: When batch manifest creation completes during `run`, the system shall print the full queue table with every item pending to stdout immediately after creation, without a manual `status` call.
- AC7: When an item transitions to completed, failed, halted, awaiting_merge, awaiting_implementation, awaiting_judgment, or skip during `run` or `resume`, the system shall re-render the full table with updated statuses, counts, and header before advancing, pausing, or exiting.
- AC8: While a batch reaches completed, completed_with_errors, halted, or paused, the system shall print the final transition render as the closing table through the unified renderer shared with `printSummary`, leaving exactly one table format.
- AC9: If a transition table render throws, then the system shall continue queue advancement with the delegation outcome unchanged.
- AC10: Where `--json` mode is active during `run` or `resume`, the system shall suppress human transition table renders.
- AC11: When a transition renders during `run` or `resume`, the system shall render from the in-memory manifest without extra manifest reads or writes beyond existing queue saves.
- AC12: Where the human queue table is rendered, the system shall derive aligned `#`, Spec, Status, Mode, PR, and Duration columns from existing manifest item fields with no new persisted state.
- AC13: Where a slug exceeds the bounded Spec column width, the system shall truncate it with an ellipsis while `--json` retains exact data.
- AC14: Where PR text or `durationMs` is missing, the system shall render `-` in the PR or Duration column respectively.
- AC15: While rendering the header state sentence, the system shall derive paused, in-progress, halted-with-error, completed, and completed-with-errors wording from manifest status and the first non-completed item.
- AC16: The system shall cover default table formatting with `formatStatus` unit tests for none, paused, in_progress, halted-failed, awaiting_merge item, completed, and completed_with_errors manifests.
- AC17: The system shall document the queue table, the no-batch exit-0 behavior, and `--json` as the machine path in `skills/sdw-batch/SKILL.md` and `references/batch_protocol.md`.

## Code diff (7 file(s), 87787 byte(s))

### Touched files
- docs/index.html
- skills/sdw-batch/SKILL.md
- skills/sdw-batch/references/batch_protocol.md
- skills/sdw-batch/scripts/batch_queue.cjs
- skills/sdw-batch/scripts/sdw_batch.cjs
- tests/sdw_batch.test.cjs
- tests/sdw_batch_awaiting_merge.test.cjs

```diff
diff --git a/docs/index.html b/docs/index.html
index 37eceb4..7735954 100644
--- a/docs/index.html
+++ b/docs/index.html
@@ -729,7 +729,7 @@
 <!-- BEGIN GENERATED: skills data -->
 <script type="application/json" id="skills-data">
 {
-  "sdw-batch": "---\nname: sdw-batch\ndescription: Queue multiple specifications and delegate each one to sdw-run as an independent single-specification run.\ninvocation_names:\n  - sdw-batch\n  - sdw-batch run\n  - sdw-batch resume\n  - sdw-batch status\n  - batch\n---\n# sdw-batch\n\n> When this skill is loaded, output \"sdw-batch loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nCoordinates a queue of specifications. Each item runs through the complete `sdw-run` pipeline exactly as if it were the only specification; the batch only loops, waits, and records outcomes.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before running. `sdw-batch` never implements, reviews, or commits code itself.\n\n## Subcommands\n\n- `run \u003cspecPath...> [--turbo]`: Creates the queue manifest and delegates specifications one by one to `sdw-run`; `--turbo` forces every item onto the turbo short path, overriding `turboBatch` config.\n- `resume [batchId]`: Continues a paused queue from its first non-completed item, reusing that item's run.\n- `status [batchId]`: Prints queue progress and per-item status.\n\n## Behavior\n\n- One delegated run at a time: `sdw-run run \u003cspec>` and wait for its exit code.\n- Specs recorded as `completed` or `archived` in `index.specs.md` are skipped (`already_implemented`) before delegation, including on resume, unless the item records a run whose state is `paused`, `in_progress`, `completed`, or `failed`: a `completed` run reconciles and the others are delegated again with that runId, so an item is never skipped past delivery or masked as implemented after a failure. `sdw-batch` never refines; a delivered spec is refined only by an explicit `sdw-run run \u003cspec> --second-pass`.\n- Exit `0` completes the item and advances; exit `4` or `5` pauses the queue with the item's `runId` recorded.\n- With `automation.autoMerge` enabled, exit `0` with an open pull request does not complete the item: it is recorded as `awaiting_merge` (with pull request number and state), the manifest pauses, and the next spec is not delegated. A pull request already observed `MERGED` advances normally.\n- `resume` continues the paused run through `sdw-run resume --run-id`; a run that already completed is reconciled without re-execution. An `awaiting_merge` item is reconciled against the observed pull-request state: `MERGED` clears it without re-execution, then the work branch is fast-forwarded to the synchronized integration tip before the next spec is delegated from that tip. Failing required checks, unresolved blocking review threads, a refused merge, or an unrecognized pull-request state keep the item `awaiting_merge`, naming the pull request and the blocking reason.\n- A failed item halts the queue unless `--continue-on-error` is supplied.\n- Harness reload between items: each delegation records a `harnessDigest` of the harness surface (`skills/`, `.agents/skills/`, and the root instructions file when present) at HEAD in the manifest item; when that surface changed since the previous completed item's delegation, `sdw-batch` prints `[sdw-batch] Harness changed by \u003cslug>: reload before next delegation: \u003cfiles>` and records `harnessReload` (`{ previousSlug, changedFiles, atHead }`) on the next item, passing it to that item's `sdw-run` so its run state and Step 2 artifact carry it; in host-driven mode the host must re-read the listed skill files before the next delegation, while in unattended command mode the notice and record suffice. An unchanged surface emits no notice and no `harnessReload` field.\n- After an item completes, the follow-up stage reads its `state.retro` report under `retro.followUp` (default `queue`): `critical`/`high` candidates become draft specs appended after the remaining items, `record` writes one follow-up report, and `none` reads no report. Follow-up items carry `followUpDepth: 1`: their own candidates are summarized but never queued. The stage never prompts, and a creation failure is recorded without halting the queue.\n- No step logic is duplicated: implementation, scoring, delivery commit, review, PR, and convergence stay in `sdw-run`.\n- Turbo selection: `turboBatch` config (`auto` | `on` | `off`; absent reads `off`) plus a batch `--turbo` switch that overrides it, snapshotted into the manifest at creation (resume ignores mid-batch config edits). `auto` delegates items fitting at most 15 ACs and 6 named target files in turbo mode and full otherwise (post-Step-2 exceedances fall back to full at Step 3); `on` and the switch force turbo for every item with guardrail counts recorded as bypassed warnings. Each item records `modeDecision` (mode, basis, AC count, target-file count) in the manifest.\n\n## LLM Model Selection\n\nHonor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## Steps\n\n1. **Validate the queue**\n   Resolve every specification path and reject the batch before creating anything when a file is missing.\n   - Run: `node skills/sdw-batch/scripts/sdw_batch.cjs run \u003cspecPath...> --dry-run`\n   - Done when: every path resolves or the command reports the missing one.\n\n2. **Initialize the manifest**\n   Create `.sdw/state/batch-{batchId}.json` with queue entries and policy.\n   - Done when: the manifest exists with one entry per specification and status `in_progress`.\n\n3. **Delegate one specification**\n   Invoke `sdw-run` for the current item and wait. A pause code (`4` dispatch, `5` judgment) stops the loop and records the run id; the host agent drives the paused single run.\n   - Done when: the item is `completed`, `failed`, or `awaiting_*` in the manifest.\n\n4. **Apply the retro follow-up**\n   Read the completed item's `state.retro` report and apply `retro.followUp` (`queue`, `record`, or `none`). Record `retroFollowUp` on the item; queue draft specs only for `critical`/`high` candidates, and only from an item whose `followUpDepth` is below `1`. A follow-up item still records its candidate summary as `depth-exceeded`; `none` reads no report.\n   - Done when: the item records its follow-up status (`queued`, `recorded`, `skipped`, `unavailable`, `failed`, `invalid`, or `depth-exceeded`) without prompting, and a creation failure stays in the summary instead of halting the queue.\n\n5. **Advance or stop**\n   Advance to the next item after completion, or halt/pause per policy and exit with the delegated code.\n   - Done when: the queue is `completed`, `paused`, or `halted`, and the summary is printed.\n\n## Reference\n\n- Delegation contract, manifest schema, follow-up policy, pause protocol, and failure policy: [`references/batch_protocol.md`](references/batch_protocol.md)\n- Retro candidate contract consumed by the follow-up stage: [`sdw-retro`](../sdw-retro/SKILL.md)\n- Deterministic queue: [`scripts/sdw_batch.cjs`](scripts/sdw_batch.cjs)\n",
+  "sdw-batch": "---\nname: sdw-batch\ndescription: Queue multiple specifications and delegate each one to sdw-run as an independent single-specification run.\ninvocation_names:\n  - sdw-batch\n  - sdw-batch run\n  - sdw-batch resume\n  - sdw-batch status\n  - batch\n---\n# sdw-batch\n\n> When this skill is loaded, output \"sdw-batch loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nCoordinates a queue of specifications. Each item runs through the complete `sdw-run` pipeline exactly as if it were the only specification; the batch only loops, waits, and records outcomes.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before running. `sdw-batch` never implements, reviews, or commits code itself.\n\n## Subcommands\n\n- `run \u003cspecPath...> [--turbo]`: Creates the queue manifest and delegates specifications one by one to `sdw-run`; `--turbo` forces every item onto the turbo short path, overriding `turboBatch` config.\n- `resume [batchId]`: Continues a paused queue from its first non-completed item, reusing that item's run.\n- `status [batchId]`: Prints queue progress and per-item status as the default aligned queue table (`# | Spec | Status | Mode | PR | Duration`) followed by a plain header sentence naming the current state and next action; the same table appears automatically when a batch starts and whenever an item changes state during `run` and `resume`. With no batch manifest and no `batchId`, it prints `No batch running` plus `Start one with: sdw-batch run \u003cspecPath...>` and exits with exit 0. `--json` is the machine path: it prints the manifest as JSON instead of the table.\n\n## Behavior\n\n- One delegated run at a time: `sdw-run run \u003cspec>` and wait for its exit code.\n- Specs recorded as `completed` or `archived` in `index.specs.md` are skipped (`already_implemented`) before delegation, including on resume, unless the item records a run whose state is `paused`, `in_progress`, `completed`, or `failed`: a `completed` run reconciles and the others are delegated again with that runId, so an item is never skipped past delivery or masked as implemented after a failure. `sdw-batch` never refines; a delivered spec is refined only by an explicit `sdw-run run \u003cspec> --second-pass`.\n- Exit `0` completes the item and advances; exit `4` or `5` pauses the queue with the item's `runId` recorded.\n- With `automation.autoMerge` enabled, exit `0` with an open pull request does not complete the item: it is recorded as `awaiting_merge` (with pull request number and state), the manifest pauses, and the next spec is not delegated. A pull request already observed `MERGED` advances normally.\n- `resume` continues the paused run through `sdw-run resume --run-id`; a run that already completed is reconciled without re-execution. An `awaiting_merge` item is reconciled against the observed pull-request state: `MERGED` clears it without re-execution, then the work branch is fast-forwarded to the synchronized integration tip before the next spec is delegated from that tip. Failing required checks, unresolved blocking review threads, a refused merge, or an unrecognized pull-request state keep the item `awaiting_merge`, naming the pull request and the blocking reason.\n- A failed item halts the queue unless `--continue-on-error` is supplied.\n- Harness reload between items: each delegation records a `harnessDigest` of the harness surface (`skills/`, `.agents/skills/`, and the root instructions file when present) at HEAD in the manifest item; when that surface changed since the previous completed item's delegation, `sdw-batch` prints `[sdw-batch] Harness changed by \u003cslug>: reload before next delegation: \u003cfiles>` and records `harnessReload` (`{ previousSlug, changedFiles, atHead }`) on the next item, passing it to that item's `sdw-run` so its run state and Step 2 artifact carry it; in host-driven mode the host must re-read the listed skill files before the next delegation, while in unattended command mode the notice and record suffice. An unchanged surface emits no notice and no `harnessReload` field.\n- After an item completes, the follow-up stage reads its `state.retro` report under `retro.followUp` (default `queue`): `critical`/`high` candidates become draft specs appended after the remaining items, `record` writes one follow-up report, and `none` reads no report. Follow-up items carry `followUpDepth: 1`: their own candidates are summarized but never queued. The stage never prompts, and a creation failure is recorded without halting the queue.\n- No step logic is duplicated: implementation, scoring, delivery commit, review, PR, and convergence stay in `sdw-run`.\n- Turbo selection: `turboBatch` config (`auto` | `on` | `off`; absent reads `off`) plus a batch `--turbo` switch that overrides it, snapshotted into the manifest at creation (resume ignores mid-batch config edits). `auto` delegates items fitting at most 15 ACs and 6 named target files in turbo mode and full otherwise (post-Step-2 exceedances fall back to full at Step 3); `on` and the switch force turbo for every item with guardrail counts recorded as bypassed warnings. Each item records `modeDecision` (mode, basis, AC count, target-file count) in the manifest.\n\n## LLM Model Selection\n\nHonor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## Steps\n\n1. **Validate the queue**\n   Resolve every specification path and reject the batch before creating anything when a file is missing.\n   - Run: `node skills/sdw-batch/scripts/sdw_batch.cjs run \u003cspecPath...> --dry-run`\n   - Done when: every path resolves or the command reports the missing one.\n\n2. **Initialize the manifest**\n   Create `.sdw/state/batch-{batchId}.json` with queue entries and policy.\n   - Done when: the manifest exists with one entry per specification and status `in_progress`.\n\n3. **Delegate one specification**\n   Invoke `sdw-run` for the current item and wait. A pause code (`4` dispatch, `5` judgment) stops the loop and records the run id; the host agent drives the paused single run.\n   - Done when: the item is `completed`, `failed`, or `awaiting_*` in the manifest.\n\n4. **Apply the retro follow-up**\n   Read the completed item's `state.retro` report and apply `retro.followUp` (`queue`, `record`, or `none`). Record `retroFollowUp` on the item; queue draft specs only for `critical`/`high` candidates, and only from an item whose `followUpDepth` is below `1`. A follow-up item still records its candidate summary as `depth-exceeded`; `none` reads no report.\n   - Done when: the item records its follow-up status (`queued`, `recorded`, `skipped`, `unavailable`, `failed`, `invalid`, or `depth-exceeded`) without prompting, and a creation failure stays in the summary instead of halting the queue.\n\n5. **Advance or stop**\n   Advance to the next item after completion, or halt/pause per policy and exit with the delegated code.\n   - Done when: the queue is `completed`, `paused`, or `halted`, and the summary is printed.\n\n## Reference\n\n- Delegation contract, manifest schema, follow-up policy, pause protocol, and failure policy: [`references/batch_protocol.md`](references/batch_protocol.md)\n- Retro candidate contract consumed by the follow-up stage: [`sdw-retro`](../sdw-retro/SKILL.md)\n- Deterministic queue: [`scripts/sdw_batch.cjs`](scripts/sdw_batch.cjs)\n",
   "sdw-changelog": "---\nname: sdw-changelog\ndescription: Record completed task delivery history by appending prompt, work, and result entries to the project changelog.\ninvocation_names:\n  - sdw-changelog\n---\n# sdw-changelog\n\n> When this skill is loaded, output \"sdw-changelog loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nAppends an append-only delivery record for a completed task to the project changelog.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before changing project files.\n\n## Behavior\n\n- Resolves `.sdw/config.json` from the project root.\n- While `changelogEnabled` is `false`, exits `0` with `skipped: disabled` and does not touch any file.\n- `changelogFile` selects the target path; when absent, the target is `{projectRoot}/CHANGELOG.md`.\n- Creates the changelog file and any missing parent directory.\n- Inserts the new entry directly below `# Changelog`; existing entries stay byte-identical.\n- Skips an identical Prompt/Done/Result block and reports `skipped: duplicate-block`.\n\n## Steps\n\n1. **Collect the delivery record**\n   Summarize the request (`--prompt`), the work performed (`--done`), and the outcome (`--result`).\n   - Done when: all three values are non-empty.\n\n2. **Append the entry**\n   ```bash\n   node skills/sdw-changelog/scripts/append_changelog.cjs --prompt \"\u003cintent>\" --done \"\u003cwork>\" --result \"\u003coutcome>\" [--agent \u003cid>] [--date \"YYYY-MM-DD HH:MM\"] [--root \u003cpath>] [--json]\n   ```\n   - Done when: the command exits `0` and prints the resolved changelog path.\n\n3. **Report the outcome**\n   Name the resolved changelog path. When the command reports `skipped: disabled`, tell the caller that delivery history is disabled.\n   - Done when: the caller knows whether an entry was written.\n\n## Reference\n\n- Entry format, configuration keys, and output: [`references/entry_contract.md`](references/entry_contract.md)\n- Deterministic writer: [`scripts/append_changelog.cjs`](scripts/append_changelog.cjs)\n",
   "sdw-code-review": "---\nname: sdw-code-review\ndescription: Deep working-tree code review, actionable fix planning, and orchestrator delegation.\ninvocation_names:\n  - sdw-code-review\n  - sdw-code-review run\n  - sdw-code-review fix\n  - sdw-code-review doctor\n  - code-review\n---\n\n# sdw-code-review\n\n> When this skill is loaded, output \"sdw-code-review loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nLean standalone code reviewer for Spec-Driven Workflow. Analyzes committed and\nuncommitted working-tree changes against an auto-detected base branch, applying\n`sdw-rules` simplicity first (YAGNI, surgical scope, syntax hygiene).\n\n## Subcommands\n\n- `run [--base \u003cref>] [--target \u003cpath>] [--report \u003cpath>] [--fix] [--dry-run] [--json]`: Review working tree and HEAD diffs, write Markdown fix plan, emit JSON.\n- `fix [--base \u003cref>] [--target \u003cpath>] [--report \u003cpath>] [--max-iterations \u003cn>] [--json]`: Run review with surgical auto-fixes up to ceiling (default 3).\n- `doctor`: Validate skill integrity, git availability, and config readability.\n\n## Steps\n\n1. **Resolve Base & Scope**\n   Resolve base via explicit `--base`, config `baseBranch`, tracking remote\n   `origin/main|master`, local `main|master`, or merge-base fallback. Collect\n   committed (`base..HEAD`) plus uncommitted (staged, unstaged, untracked) files.\n   - Run: `node skills/sdw-code-review/scripts/sdw_code_review.cjs run --target \u003cpath> [--base \u003cref>] [--json]`\n   - Done when: Base source logged and changed-file inventory is established.\n\n2. **Execute Deterministic Review**\n   Scan diffs for debugger statements, unresolved TODOs, secret leaks, Python in\n   `skills/`, unrequested markers, and oversized diffs.\n   Assign stable IDs (`CR-001`), severity, `file:line`, rule citation, and fix plan.\n   - Run: `node skills/sdw-code-review/scripts/sdw_code_review.cjs run --target \u003cpath> --report \u003creportPath> [--fix] [--dry-run] [--json]`\n   - Done when: Helper exits `0` (no `critical`/`warning`) or `1` (blocking or invalid input).\n\n3. **Triage Report & Delegate**\n   Read Markdown report as executable fix plan. Under `sdw-run` Step 7, dispatch\n   fresh-context subagent or CLI runner and inspect JSON (`passed`, `errorCount`,\n   `warningCount`, `suggestionCount`, `findings`) to advance, fix, or pause.\n   - Done when: Blocking findings are `0` or fix ceiling reached with residual recorded.\n\n## LLM Model Selection\n\nHonor the resolved model passed in the dispatch envelope, or default to `current`; this instruction is harness-agnostic and applies to every harness adapter without hardcoding model names.\n\n## References\n\n- Rule catalog, hygiene invariants, and report schema: [`references/code_review_rules.md`](references/code_review_rules.md)\n- Deterministic helper: `scripts/sdw_code_review.cjs`\n",
   "sdw-config": "---\nname: sdw-config\ndescription: Manage .sdw project configuration and directory structure. Trigger when initializing .sdw in a project, verifying .sdw structure, or parsing .sdw/config.json.\ninvocation_names:\n  - sdw-config\n  - sdw-config init\n  - sdw-config sync\n  - sdw-config check\n  - sdw-config parse\n---\n# sdw-config\n\n> When this skill is loaded, output \"sdw-config loaded.\"\n> Version: read `version` from `package.json` and render it as `v\u003cversion>`; never hardcode the version in this skill.\n\nManages `.sdw/` workspace configuration and directory structure for consumer projects.\n\n> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before changing configuration or files.\n\n## Subcommands\n\n- `init`: Scaffolds `.sdw/`, `.sdw/specs/`, `config.json`, and `directory-structure.md`.\n- `sync`: Adds every absent schema-defaulted key to `config.json` without overwriting existing values.\n- `check`: Verifies `.sdw/` existence, JSON validity, required keys, directory conformance, and canonical model names.\n- `parse`: Resolves path tokens (such as `{projectRoot}`) in `config.json` and outputs effective configuration.\n\nThe active skills directory is resolved from `--skills-root`, then `SDW_SKILLS_ROOT`, then `config.json` `skillsRoot`, then auto-detection (canonical, consumer, global `$HOME/.agents/skills`), and reported as `skillsRoot` + `skillsMode` in `check`/`parse` JSON output.\n\n## Model Catalog Validation\n\n`check` validates every configured model ID against a canonical catalog, resolved in this order:\n\n1. `--models \u003cpath>`: a text file with one model ID per line; blank lines and `#` comments are ignored.\n2. `availableModels`: an array of model ID strings in `.sdw/config.json`.\n3. `opencode models`: the host command, read once and matched exactly.\n4. No catalog: an absent automatic catalog (no `--models`, no `availableModels`, missing or empty host command) skips the check with a warning and an unchanged exit code. An explicitly passed `--models` file that is missing or unreadable fails the check.\n\n`current` is the default for every `llmConfig` role: it inherits the host agent's model and is never looked up in the catalog.\n\n## Configuration Defaults\n\n`.sdw/config.schema.json` is the only source of configuration defaults. `init` writes every schema-defaulted property recursively; `sync` adds absent defaulted keys and preserves every present value; `check` warns about absent defaulted keys and never writes the file.\n\n## Steps\n\n1. **Identify Subcommand and Target Root**\n   Determine the target consumer project root (`--root \u003cpath>`, default: current working directory) and the required operation:\n   - To scaffold a project: select `init`.\n   - To add absent schema-defaulted keys without overwriting values: select `sync`.\n   - To audit or validate configuration integrity: select `check`.\n   - To read effective resolved paths: select `parse`.\n   - Done when: Target project root and subcommand are established.\n\n2. **Execute Deterministic Tool Helper**\n   Invoke `sdw_config.cjs` using an explicit `node` launcher:\n   - For `init`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs init [--root \u003cpath>] [--force] [--json]\n     ```\n   - For `check`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs check [--root \u003cpath>] [--models \u003ccatalogFile>] [--json]\n     ```\n   - For `sync`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs sync [--root \u003cpath>] [--json]\n     ```\n   - For `parse`:\n     ```bash\n     node skills/sdw-config/scripts/sdw_config.cjs parse [--root \u003cpath>] [--key \u003ckeyName>] [--json]\n     ```\n   - Done when: Helper exits with code 0 on success, or non-zero on failure with reported diagnostics.\n\n3. **Handle Results and Remediation**\n   Evaluate output:\n   - On `init`: Confirm created paths (`.sdw/specs/`, `.sdw/config.json`, `.sdw/directory-structure.md`).\n   - On `check` failure (exit 1): Present failed checks and report remediation (e.g., execute `init` if `.sdw/` is missing, or fix syntax error in `.sdw/config.json`).\n   - On `parse`: Provide resolved paths to caller or downstream skills.\n   - Done when: Results are displayed and any required remediation step is communicated.\n\n## Reference\n\n- Schema specifications and path token definitions: [`references/config_spec.md`](references/config_spec.md)\n- `llmConfig` migration note (before → after, strong/cheap recipes): [`references/llm_config_migration.md`](references/llm_config_migration.md)\n",
diff --git a/skills/sdw-batch/SKILL.md b/skills/sdw-batch/SKILL.md
index 8c01c56..78ea454 100644
--- a/skills/sdw-batch/SKILL.md
+++ b/skills/sdw-batch/SKILL.md
@@ -21,7 +21,7 @@ Coordinates a queue of specifications. Each item runs through the complete `sdw-
 
 - `run <specPath...> [--turbo]`: Creates the queue manifest and delegates specifications one by one to `sdw-run`; `--turbo` forces every item onto the turbo short path, overriding `turboBatch` config.
 - `resume [batchId]`: Continues a paused queue from its first non-completed item, reusing that item's run.
-- `status [batchId]`: Prints queue progress and per-item status.
+- `status [batchId]`: Prints queue progress and per-item status as the default aligned queue table (`# | Spec | Status | Mode | PR | Duration`) followed by a plain header sentence naming the current state and next action; the same table appears automatically when a batch starts and whenever an item changes state during `run` and `resume`. With no batch manifest and no `batchId`, it prints `No batch running` plus `Start one with: sdw-batch run <specPath...>` and exits with exit 0. `--json` is the machine path: it prints the manifest as JSON instead of the table.
 
 ## Behavior
 
diff --git a/skills/sdw-batch/references/batch_protocol.md b/skills/sdw-batch/references/batch_protocol.md
index d547c12..a335ab7 100644
--- a/skills/sdw-batch/references/batch_protocol.md
+++ b/skills/sdw-batch/references/batch_protocol.md
@@ -137,7 +137,7 @@ A failed specification creation is recorded as `{ candidateId, error }` in `fail
 
 ## 6. Summary
 
-After completion, halt, or pause, `sdw-batch` prints one table: index, slug, status, duration, delivery commit. A follow-up section below the table lists the queued specifications and every creation failure with its candidate id. `--json` prints the manifest instead. Per-spec artifacts and state remain in the single run's directory.
+`sdw-batch status` (the default human path) prints the shared `formatStatus` queue table, header `# | Spec | Status | Mode | PR | Duration`, followed by a plain header sentence naming the current state and next action. The same table appears automatically when a batch starts and whenever an item changes state during `run` and `resume`, and it is the closing summary after completion, halt, or pause; a follow-up section below the table lists the queued specifications and every creation failure with its candidate id. With no batch manifest and no `batchId`, `status` prints `No batch running` plus `Start one with: sdw-batch run <specPath...>` and exits with exit 0. `--json` is the machine path: it prints the manifest as JSON instead of the table. Per-spec artifacts and state remain in the single run's directory.
 
 ## 7. Boundaries
 
diff --git a/skills/sdw-batch/scripts/batch_queue.cjs b/skills/sdw-batch/scripts/batch_queue.cjs
index 01bd690..22b07c0 100644
--- a/skills/sdw-batch/scripts/batch_queue.cjs
+++ b/skills/sdw-batch/scripts/batch_queue.cjs
@@ -1095,33 +1095,28 @@ function applyRunState(item, state) {
   if (state.branchingSync) item.branchingSync = state.branchingSync;
 }
 
+// Best-effort human transition render (AC9/AC10): format and emit are
+// guarded together, suppressed under --json, and rendered only from the
+// in-memory manifest, so a throwing render never changes the outcome.
+function renderQueueTable(manifest, options) {
+  if (options && options.json) return;
+  try {
+    console.log(formatStatus(manifest));
+  } catch (e) {
+    // A failed render must never halt or alter the queue.
+  }
+}
+
+function hasLaterOpenItem(manifest, index) {
+  return manifest.queue.slice(index + 1).some(item => item.status !== 'completed' && item.status !== 'already_implemented');
+}
+
 function printSummary(manifest, options = {}) {
   if (options.json) {
     process.stdout.write(`${JSON.stringify(manifest, null, 2)}\n`);
     return;
   }
-  const count = status => manifest.queue.filter(item => item.status === status).length;
-  console.log('\n============================================================');
-  console.log('SDW Batch Execution Summary');
-  console.log(`Batch ID: ${manifest.batchId}`);
-  console.log(`Status:   ${manifest.status}`);
-  console.log(`Total:    ${manifest.total} (Completed: ${count('completed')}, Skipped: ${count('already_implemented')}, Failed: ${count('failed')}, Paused: ${manifest.queue.filter(item => item.status.startsWith('awaiting_')).length})`);
-  console.log('------------------------------------------------------------');
-  console.log('# | Slug                           | Status      | Duration | Delivery Commit');
-  console.log('--|--------------------------------|-------------|----------|----------------');
-  manifest.queue.forEach(item => {
-    const index = String(item.index + 1).padEnd(2);
-    const slug = String(item.slug || item.spec).padEnd(30).slice(0, 30);
-    const status = String(item.status || 'unknown').padEnd(11);
-    const duration = item.durationMs ? `${(item.durationMs / 1000).toFixed(1)}s`.padEnd(8) : '-       ';
-    const commit = item.deliveryCommit ? String(item.deliveryCommit).slice(0, 12) : '-';
-    const prNumber = prNumberOf(item);
-    const prLabel = prNumber !== null && prNumber !== undefined
-      ? ` PR #${prNumber}${item.prState ? ` ${item.prState}` : ''}`
-      : '';
-    const turboLabel = item.modeDecision ? ` [${item.modeDecision.mode}:${item.modeDecision.basis}]` : '';
-    console.log(`${index}| ${slug} | ${status} | ${duration} | ${commit}${prLabel}${turboLabel}`);
-  });
+  renderQueueTable(manifest, options);
   // Follow-up outcomes stay visible: queued specs and creation failures are
   // the operator's only signal that the retrospective changed the queue.
   const followUps = manifest.queue.filter(item => {
@@ -1146,7 +1141,6 @@ function printSummary(manifest, options = {}) {
       (followUp.failures || []).forEach(failure => console.log(`  ! ${failure.candidateId || 'candidate'}: ${failure.error}`));
     });
   }
-  console.log('============================================================\n');
 }
 
 function finishFailure(manifest, config, item, exitCode, message, options, continueOnError) {
@@ -1162,6 +1156,7 @@ function finishFailure(manifest, config, item, exitCode, message, options, conti
     return 1;
   }
   say(options, `[sdw-batch] "${item.slug}" failed; continuing queue (--continue-on-error).`);
+  if (hasLaterOpenItem(manifest, manifest.queue.indexOf(item))) renderQueueTable(manifest, options);
   return null;
 }
 
@@ -1208,6 +1203,7 @@ function executeQueue(manifest, config, options) {
         });
         say(options, `[sdw-batch] "${item.slug}" advanced on run completion for pull request ${prLabel} (autoMerge disabled).`);
         saveManifest(config, manifest);
+        if (hasLaterOpenItem(manifest, i)) renderQueueTable(manifest, options);
         if (syncIndex) triggerSpecSync(config);
         continue;
       }
@@ -1277,6 +1273,7 @@ function executeQueue(manifest, config, options) {
       item.blockingReason = null;
       say(options, `[sdw-batch] Pull request ${prLabel} for "${item.slug}" is MERGED; cleared awaiting_merge without re-executing its run${sync.status === 'synced' ? ` and synchronized work branch "${sync.workBranch}" to ${sync.sha}` : ''}.`);
       saveManifest(config, manifest);
+      if (hasLaterOpenItem(manifest, i)) renderQueueTable(manifest, options);
       if (syncIndex) triggerSpecSync(config);
       continue;
     }
@@ -1301,6 +1298,7 @@ function executeQueue(manifest, config, options) {
     if (item.status === 'already_implemented') {
       if (!hasOpenRun) {
         say(options, `[sdw-batch] Skipping already-implemented specification [${item.index + 1}/${manifest.total}]: ${item.slug} (${item.skipReason})`);
+        if (hasLaterOpenItem(manifest, i)) renderQueueTable(manifest, options);
         continue;
       }
       item.skipReason = null;
@@ -1494,6 +1492,7 @@ function executeQueue(manifest, config, options) {
       }
       say(options, `[sdw-batch] "${item.slug}" completed in ${(item.durationMs / 1000).toFixed(1)}s.`);
       saveManifest(config, manifest);
+      if (hasLaterOpenItem(manifest, i)) renderQueueTable(manifest, options);
       if (syncIndex) triggerSpecSync(config);
     } else if (PAUSE_STATUS[exitCode]) {
       item.status = PAUSE_STATUS[exitCode];
@@ -1571,6 +1570,7 @@ function runBatch(specs, options = {}) {
   const manifest = createManifest({ specs: validation.resolved, options, config });
   say(options, `[sdw-batch] Initialized "${manifest.batchId}" with ${manifest.total} specification(s).`);
   say(options, `Policy: continueOnError=${manifest.policy.continueOnError}, syncIndex=${manifest.policy.syncIndex}, turboBatch=${manifest.policy.turboBatch}${manifest.policy.turboCli ? ' (CLI --turbo overrides)' : ''}`);
+  renderQueueTable(manifest, options);
   return executeQueue(manifest, config, options);
 }
 
@@ -1597,21 +1597,121 @@ function resumeBatch(batchId, options = {}) {
   return executeQueue(manifest, config, options);
 }
 
+const SPEC_COLUMN_WIDTH = 40;
+
+function truncateSpec(value) {
+  const text = String(value || '-');
+  if (text.length <= SPEC_COLUMN_WIDTH) return text;
+  return `${text.slice(0, SPEC_COLUMN_WIDTH - 1)}…`;
+}
+
+function formatDurationMs(durationMs) {
+  if (durationMs === null || durationMs === undefined || !Number.isFinite(Number(durationMs))) return '-';
+  return `${(Number(durationMs) / 1000).toFixed(1)}s`;
+}
+
 function formatStatus(manifest) {
-  if (!manifest) return 'No batch manifest found.';
+  if (!manifest) {
+    return ['No batch running', 'Start one with: sdw-batch run <specPath...>'].join('\n');
+  }
+  const queueItems = Array.isArray(manifest.queue) ? manifest.queue : [];
+  const total = Number.isInteger(manifest.total) && manifest.total >= 0 ? manifest.total : queueItems.length;
+  const itemNumberOf = (item, position) => (Number.isInteger(item && item.index) ? item.index + 1 : position + 1);
+  const isDone = item => item && (item.status === 'completed' || item.status === 'already_implemented');
+  const firstOpenPosition = queueItems.findIndex(item => !isDone(item));
+  const firstOpen = firstOpenPosition >= 0 ? queueItems[firstOpenPosition] : null;
+  const firstOpenNumber = firstOpen ? itemNumberOf(firstOpen, firstOpenPosition) : null;
+  const doneCount = queueItems.filter(isDone).length;
+  const slugOf = item => (item && (item.slug || item.spec)) || '-';
+
+  let header;
+  if (manifest.status === 'paused') {
+    header = firstOpen
+      ? `paused at item ${firstOpenNumber}/${total} (${slugOf(firstOpen)}: ${firstOpen.status || 'unknown'}); resume with: sdw-batch resume ${manifest.batchId}`
+      : `paused at item ${doneCount}/${total}; resume with: sdw-batch resume ${manifest.batchId}`;
+  } else if (manifest.status === 'halted') {
+    const failedPosition = queueItems.findIndex(item => item && item.status === 'failed');
+    const failed = failedPosition >= 0 ? queueItems[failedPosition] : firstOpen;
+    const failedNumber = failed ? itemNumberOf(failed, failedPosition >= 0 ? failedPosition : firstOpenPosition) : doneCount;
+    header = failed && failed.error
+      ? `halted: item ${failedNumber} failed: ${failed.error}`
+      : `halted: item ${failedNumber} failed`;
+  } else if (manifest.status === 'completed') {
+    header = `completed ${doneCount}/${total}`;
+  } else if (manifest.status === 'completed_with_errors') {
+    header = `completed with errors ${doneCount}/${total}`;
+  } else if (manifest.status === 'in_progress') {
+    header = firstOpen ? `in progress: item ${firstOpenNumber}/${total}` : `in progress: item ${doneCount}/${total}`;
+  } else {
+    header = firstOpen
+      ? `${manifest.status || 'unknown'}: item ${firstOpenNumber}/${total}`
+      : `${manifest.status || 'unknown'} ${doneCount}/${total}`;
+  }
+
+  const rows = queueItems.map((item, position) => {
+    const modeDecision = item && item.modeDecision;
+    const mode = modeDecision && (modeDecision.mode || modeDecision.basis)
+      ? [modeDecision.mode, modeDecision.basis].filter(Boolean).join(':')
+      : '-';
+    const prNumber = item ? prNumberOf(item) : null;
+    let pr = '-';
+    if (prNumber !== null && prNumber !== undefined && prNumber !== '') {
+      const prObject = pullRequestOf(item) || {};
+      const rawState = prObject.state !== undefined ? prObject.state : (item.prState || item.pullRequestState || item.observedPrState);
+      const prState = rawState ? String(rawState).trim().toUpperCase() : '';
+      pr = prState ? `#${prNumber} ${prState}` : `#${prNumber}`;
+    }
+    return {
+      index: String(itemNumberOf(item, position)),
+      spec: truncateSpec(slugOf(item)),
+      status: String((item && item.status) || 'unknown'),
+      mode,
+      pr,
+      duration: formatDurationMs(item && item.durationMs)
+    };
+  });
+  const widths = {
+    index: Math.max('#'.length, ...rows.map(row => row.index.length)),
+    spec: SPEC_COLUMN_WIDTH,
+    status: Math.max('Status'.length, ...rows.map(row => row.status.length)),
+    mode: Math.max('Mode'.length, ...rows.map(row => row.mode.length)),
+    pr: Math.max('PR'.length, ...rows.map(row => row.pr.length)),
+    duration: Math.max('Duration'.length, ...rows.map(row => row.duration.length))
+  };
+  const pad = (value, width) => String(value).padEnd(width);
   const lines = [
     `Batch ID: ${manifest.batchId}`,
     `Status:   ${manifest.status}`,
-    `Progress: ${manifest.currentIndex + 1}/${manifest.total}`,
-    'Queue:'
+    [
+      pad('#', widths.index),
+      pad('Spec', widths.spec),
+      pad('Status', widths.status),
+      pad('Mode', widths.mode),
+      pad('PR', widths.pr),
+      'Duration'
+    ].join(' | '),
+    [
+      '-'.repeat(widths.index),
+      '-'.repeat(widths.spec),
+      '-'.repeat(widths.status),
+      '-'.repeat(widths.mode),
+      '-'.repeat(widths.pr),
+      '-'.repeat(widths.duration)
+    ].join('-+-')
   ];
-  manifest.queue.forEach(item => {
-    const prNumber = prNumberOf(item);
-    const prLabel = prNumber !== null && prNumber !== undefined
-      ? ` PR #${prNumber}${item.prState ? ` ${item.prState}` : ''}`
-      : '';
-    lines.push(`  [${item.index + 1}] ${item.slug}: ${item.status}${prLabel}${item.modeDecision ? ` [${item.modeDecision.mode}:${item.modeDecision.basis}]` : ''}${item.runId ? ` (${item.runId})` : ''}`);
-  });
+  for (const row of rows) {
+    lines.push([
+      pad(row.index, widths.index),
+      pad(row.spec, widths.spec),
+      pad(row.status, widths.status),
+      pad(row.mode, widths.mode),
+      pad(row.pr, widths.pr),
+      row.duration
+    ].join(' | '));
+  }
+  // State sentence after the table: the first line naming an item status stays
+  // its queue row, which carries the PR and mode facts for that item.
+  lines.push(header);
   return lines.join('\n');
 }
 
diff --git a/skills/sdw-batch/scripts/sdw_batch.cjs b/skills/sdw-batch/scripts/sdw_batch.cjs
index 0c78f17..7d9f8ad 100644
--- a/skills/sdw-batch/scripts/sdw_batch.cjs
+++ b/skills/sdw-batch/scripts/sdw_batch.cjs
@@ -87,8 +87,13 @@ function main(argv) {
         const config = queue.loadConfig(options.root);
         const manifest = queue.loadManifest(config, options.batchId);
         if (!manifest) {
-          console.error('No batch manifest found.');
-          return 1;
+          if (options.batchId) {
+            console.error(`Error: No batch manifest found for batch "${options.batchId}".`);
+            return 1;
+          }
+          console.log('No batch running');
+          console.log('Start one with: sdw-batch run <specPath...>');
+          return 0;
         }
         console.log(options.json ? JSON.stringify(manifest, null, 2) : queue.formatStatus(manifest));
         return 0;
diff --git a/tests/sdw_batch.test.cjs b/tests/sdw_batch.test.cjs
index 87ffb1f..0f9d04e 100644
--- a/tests/sdw_batch.test.cjs
+++ b/tests/sdw_batch.test.cjs
@@ -114,7 +114,7 @@ test('run: delegates every item to one single-spec run and completes the queue',
     assert.equal(manifest.queue[1].deliveryCommit, 'commit-2');
 
     const output = logs.join('\n');
-    assert.ok(output.includes('SDW Batch Execution Summary'), 'summary is printed');
+    assert.match(output, /#\s*\|\s*Spec\s*\|\s*Status\s*\|\s*Mode\s*\|\s*PR\s*\|\s*Duration/, 'unified closing table is printed');
     assert.ok(output.includes('00001-alpha') && output.includes('00002-beta'), 'summary names both items');
   } finally {
     fs.rmSync(root, { recursive: true, force: true });
@@ -615,3 +615,875 @@ test('cli: run parses a specification list and batch options', () => {
   assert.equal(options.batchId, 'batch-x');
   assert.equal(cli.parseArgs(['resume', 'batch-x']).batchId, 'batch-x');
 });
+
+// 00146-v01 Task 1 (AC1-AC5): status auto-shows queue table, no-batch/paused
+// messaging, unknown-id error, --json stability, read-only status. TDD-red:
+// AC1-AC3 fail against the legacy plain line-list renderer by design.
+
+function captureStatus(argv) {
+  const out = [];
+  const err = [];
+  const origLog = console.log;
+  const origErr = console.error;
+  console.log = (...args) => out.push(args.join(' '));
+  console.error = (...args) => err.push(args.join(' '));
+  let code;
+  try {
+    code = cli.main(argv);
+  } finally {
+    console.log = origLog;
+    console.error = origErr;
+  }
+  return { code, out: out.join('\n'), err: err.join('\n') };
+}
+
+function makePausedManifest(root, batchId, slugs) {
+  const specs = slugs.map((slug, i) => writeSpec(root, `${slug}.md`, slug));
+  const config = queue.loadConfig(root);
+  const manifest = queue.createManifest({ specs, options: { batchId }, config });
+  manifest.status = 'paused';
+  manifest.currentIndex = 0;
+  manifest.queue[0].status = 'awaiting_implementation';
+  manifest.queue[0].runId = 'run-paused-1';
+  manifest.queue[0].modeDecision = { mode: 'full', basis: 'config-auto', acCount: 1, targetFileCount: 0 };
+  manifest.queue[0].durationMs = 1500;
+  queue.saveManifest(config, manifest);
+  return { config, manifest };
+}
+
+test('00146 AC1: status without an id auto-selects the newest paused batch and prints an aligned table with paused header and resume command', () => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-146-ac1-'));
+  try {
+    const old = makePausedManifest(root, 'batch-old', ['00001-alpha', '00002-beta']);
+    // Age the older manifest so newest-by-mtime discovery is deterministic.
+    const oldFile = queue.manifestFilePath(old.config, old.manifest.batchId);
+    const past = new Date(Date.now() - 60000);
+    fs.utimesSync(oldFile, past, past);
+    const fresh = makePausedManifest(root, 'batch-new', ['00001-alpha', '00002-beta']);
+
+    const { code, out } = captureStatus(['status', '--root', root]);
+    assert.equal(code, 0);
+    // Newest-by-mtime auto-selection: the fresh batch id must be shown.
+    assert.ok(out.includes(fresh.manifest.batchId), `expected newest batch id in output, got:\n${out}`);
+    // Aligned table column vocabulary from the spec.
+    for (const col of ['#', 'Spec', 'Status', 'Mode', 'PR', 'Duration']) {
+      assert.ok(out.includes(col), `expected column ${col} in output, got:\n${out}`);
+    }
+    // Paused header names the item position and the exact resume command.
+    assert.ok(/paused at item 1\/2/i.test(out), `expected "paused at item 1/2" header, got:\n${out}`);
+    assert.ok(out.includes(`sdw-batch resume ${fresh.manifest.batchId}`), `expected exact resume command, got:\n${out}`);
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00146 AC1 adversarial: repeated status calls and legacy manifests without optional fields render the same table', () => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-146-ac1adv-'));
+  try {
+    const { manifest } = makePausedManifest(root, 'batch-legacy', ['00001-alpha', '00002-beta']);
+    // Legacy record predating any new marker: strip optional fields entirely.
+    const config = queue.loadConfig(root);
+    const stored = queue.loadManifest(config, manifest.batchId);
+    for (const item of stored.queue) {
+      delete item.modeDecision;
+      delete item.prNumber;
+      delete item.pullRequest;
+      delete item.prState;
+      delete item.durationMs;
+      delete item.runId;
+    }
+    queue.saveManifest(config, stored);
+
+    const first = captureStatus(['status', '--root', root]);
+    const second = captureStatus(['status', '--root', root]);
+    assert.equal(first.code, 0);
+    assert.equal(second.out, first.out, 'repeated status attempts return identical output');
+    // Missing PR / durationMs pin the exact "-" fallback cell, not just absence.
+    assert.ok(first.out.includes('-'), `expected "-" placeholder for missing fields, got:\n${first.out}`);
+    assert.ok(/paused at item 1\/2/i.test(first.out), `expected paused header for legacy record, got:\n${first.out}`);
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00146 AC2: status with no batch manifest prints No batch running guidance and exits 0', () => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-146-ac2-'));
+  try {
+    const { code, out } = captureStatus(['status', '--root', root]);
+    assert.equal(code, 0, `expected exit 0 with no manifest, got ${code}: ${out}`);
+    // Exact fallback wording pinned (not a notEqual check against the old message).
+    assert.ok(out.includes('No batch running'), `expected exact "No batch running" fallback, got:\n${out}`);
+    assert.ok(out.includes('sdw-batch run <specPath...>'), `expected start guidance, got:\n${out}`);
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00146 AC3: status with an explicit unknown batch id exits non-zero naming that id', () => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-146-ac3-'));
+  try {
+    const { code, out, err } = captureStatus(['status', '--root', root, '--batch-id', 'batch-does-not-exist']);
+    const combined = `${out}\n${err}`;
+    assert.notEqual(code, 0, `expected non-zero exit for unknown id, got ${code}`);
+    // Exact fallback: the error must name the requested id verbatim.
+    assert.ok(combined.includes('batch-does-not-exist'), `expected error naming the id, got:\n${combined}`);
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00146 AC4: status --json prints byte-identical raw manifest JSON', () => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-146-ac4-'));
+  try {
+    const { config, manifest } = makePausedManifest(root, 'batch-json', ['00001-alpha', '00002-beta']);
+    const raw = fs.readFileSync(queue.manifestFilePath(config, manifest.batchId), 'utf8');
+    const { code, out } = captureStatus(['status', '--root', root, '--batch-id', manifest.batchId, '--json']);
+    assert.equal(code, 0);
+    assert.equal(`${out.trim()}\n`, raw, 'stdout must be byte-identical to the raw manifest file');
+    assert.deepEqual(JSON.parse(out), JSON.parse(raw));
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00146 AC5: status while a batch/run is in flight writes neither the manifest nor sdw-run run state (producer: sdw-run)', () => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-146-ac5-'));
+  try {
+    const { config, manifest } = makePausedManifest(root, 'batch-readonly', ['00001-alpha', '00002-beta']);
+    // In-flight run state produced by the external sdw-run consumer/producer.
+    writeState(root, 'run-paused-1', 'paused');
+    const manifestFile = queue.manifestFilePath(config, manifest.batchId);
+    const runFile = path.join(root, '.sdw', 'state', 'run-paused-1.state.json');
+    const beforeManifest = fs.readFileSync(manifestFile, 'utf8');
+    const beforeRun = fs.readFileSync(runFile, 'utf8');
+    const beforeManifestMtime = fs.statSync(manifestFile).mtimeMs;
+    const beforeRunMtime = fs.statSync(runFile).mtimeMs;
+
+    const { code } = captureStatus(['status', '--root', root, '--batch-id', manifest.batchId]);
+    assert.equal(code, 0);
+
+    assert.equal(fs.readFileSync(manifestFile, 'utf8'), beforeManifest, 'manifest content must be byte-identical');
+    assert.equal(fs.readFileSync(runFile, 'utf8'), beforeRun, 'run state content must be byte-identical');
+    assert.equal(fs.statSync(manifestFile).mtimeMs, beforeManifestMtime, 'manifest mtime must be unchanged');
+    assert.equal(fs.statSync(runFile).mtimeMs, beforeRunMtime, 'run state mtime must be unchanged');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+// 00146-v01 Task 2 (AC6-AC10): transition auto-show during run/resume,
+// unified closing table, render-failure isolation, --json suppression.
+// TDD-red: run/resume never render the queue table today (no formatStatus
+// call outside `status`), printSummary uses its own legacy format, and
+// transition renders have no best-effort guard by design.
+
+const NEW_QUEUE_HEADER_RE = /#\s*\|\s*Spec\s*\|\s*Status\s*\|\s*Mode\s*\|\s*PR\s*\|\s*Duration/;
+
+function rowFor(output, slug, fragment) {
+  const line = output.split('\n').find(entry => entry.includes(slug) && (!fragment || entry.includes(fragment)));
+  assert.ok(line, `expected a table row for ${slug}, got:\n${output}`);
+  return line;
+}
+
+function captureAll(fn) {
+  const logs = [];
+  const errs = [];
+  const chunks = [];
+  const origLog = console.log;
+  const origErr = console.error;
+  const origWrite = process.stdout.write;
+  console.log = (...args) => logs.push(args.join(' '));
+  console.error = (...args) => errs.push(args.join(' '));
+  process.stdout.write = chunk => { chunks.push(String(chunk)); return true; };
+  let result;
+  try {
+    result = fn();
+  } finally {
+    console.log = origLog;
+    console.error = origErr;
+    process.stdout.write = origWrite;
+  }
+  return { result, logs: logs.join('\n'), errs: errs.join('\n'), stdout: chunks.join('') };
+}
+
+test('00146 AC6: run prints the full all-pending queue table after creation before the first delegation', () => {
+  const { root, specs } = setup();
+  const beforeSpecs = specs.map(file => fs.readFileSync(file, 'utf8'));
+  try {
+    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
+      root,
+      noSync: true,
+      _invoke: ({ runId }) => { writeState(root, runId, 'completed', { deliveryCommit: 'ok' }); return 0; }
+    }));
+    assert.equal(result, 0);
+    const firstDelegation = logs.findIndex(line => line.includes('Delegating'));
+    assert.notEqual(firstDelegation, -1, 'expected a delegation line in run output');
+    const head = logs.slice(0, firstDelegation).join('\n');
+    assert.match(head, NEW_QUEUE_HEADER_RE, 'expected the queue table header before the first delegation');
+    assert.ok(head.includes('Batch ID:'), 'expected the table batch line before the first delegation');
+    for (const slug of ['00001-alpha', '00002-beta']) {
+      assert.match(head, new RegExp(slug + '[^\\n]*pending'), `expected ${slug} pending in the init table`);
+    }
+    // Read-only inputs: the spec files themselves are untouched by the run.
+    specs.forEach((file, index) => assert.equal(fs.readFileSync(file, 'utf8'), beforeSpecs[index], 'spec input must be unchanged'));
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00146 AC7: a multi-item run re-renders the full table after each transition with updated statuses', () => {
+  const { root, specs } = setup();
+  try {
+    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
+      root,
+      noSync: true,
+      _invoke: ({ runId }) => { writeState(root, runId, 'completed', { deliveryCommit: 'ok' }); return 0; }
+    }));
+    assert.equal(result, 0);
+    const output = logs.join('\n');
+    const tables = output.split('Batch ID:').length - 1;
+    assert.ok(tables >= 3, `expected init + per-transition renders (>=3 tables), got ${tables}:\n${output}`);
+    assert.match(output, NEW_QUEUE_HEADER_RE, 'expected the unified queue table vocabulary in transition renders');
+    assert.ok(!output.includes('SDW Batch Execution Summary'), 'exactly one table format: no legacy summary marker');
+    const lastTable = output.slice(output.lastIndexOf('Batch ID:'));
+    assert.match(lastTable, /00001-alpha[^\n]*completed/, 'expected the final table to show the first item completed');
+    assert.match(lastTable, /00002-beta[^\n]*completed/, 'expected the final table to show the second item completed');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00146 AC7 adversarial: pause-then-resume re-renders from the current in-memory manifest with distinct pause outcomes', () => {
+  const { root, specs } = setup();
+  try {
+    const first = captureLogs(() => queue.runBatch(specs, {
+      root,
+      noSync: true,
+      _invoke: ({ runId }) => { writeState(root, runId, 'paused'); return 4; }
+    }));
+    assert.equal(first.result, 4);
+    const firstOut = first.logs.join('\n');
+    assert.match(firstOut, NEW_QUEUE_HEADER_RE, 'expected the queue table in the pause render');
+    assert.match(firstOut, /paused at item 1\/2/i, 'expected the paused header naming item 1/2');
+    assert.match(firstOut, /00001-alpha[^\n]*awaiting_implementation/, 'expected the paused row in the pause render');
+
+    const resumed = captureLogs(() => queue.resumeBatch(undefined, {
+      root,
+      noSync: true,
+      _invoke: ({ runId, resume }) => {
+        if (resume) { writeState(root, runId, 'completed', { deliveryCommit: 'alpha-done' }); return 0; }
+        writeState(root, runId, 'paused');
+        return 5;
+      }
+    }));
+    assert.equal(resumed.result, 5, 'queue pauses on the second item with the distinct judgment outcome');
+    const resumedOut = resumed.logs.join('\n');
+    assert.match(resumedOut, NEW_QUEUE_HEADER_RE, 'expected the queue table in the resume renders');
+    assert.match(resumedOut, /00001-alpha[^\n]*completed/, 'expected the resumed item completed in the resume render');
+    assert.match(resumedOut, /00002-beta[^\n]*awaiting_judgment/, 'expected the distinct second pause outcome in the resume render');
+    assert.match(resumedOut, /paused at item 2\/2/i, 'expected the paused header naming item 2/2');
+
+    const manifest = queue.loadManifest(queue.loadConfig(root));
+    assert.deepEqual(manifest.queue.map(item => item.status), ['completed', 'awaiting_judgment']);
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00146 AC7 adversarial: failure after completion records the exact fallback error and a halted table', () => {
+  const { root, specs } = setup();
+  try {
+    let calls = 0;
+    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
+      root,
+      noSync: true,
+      _invoke: ({ runId, specPath }) => {
+        calls += 1;
+        // Failure-after-success: the second delegation exits 0 but records
+        // no completed run state, so the queue must record the exact
+        // exited-0-without-completing fallback (not a generic failure).
+        if (specPath.includes('alpha')) { writeState(root, runId, 'completed', { deliveryCommit: 'first-ok' }); return 0; }
+        return 0;
+      }
+    }));
+    assert.equal(result, 1, 'the halted queue reports failure');
+    assert.equal(calls, 2, 'both items are attempted in order');
+    const manifest = queue.loadManifest(queue.loadConfig(root));
+    assert.equal(manifest.status, 'halted');
+    assert.equal(manifest.queue[0].status, 'completed');
+    assert.equal(manifest.queue[0].deliveryCommit, 'first-ok', 'the earlier success keeps its delegation outcome');
+    assert.equal(manifest.queue[1].status, 'failed');
+    assert.equal(
+      manifest.queue[1].error,
+      `Run "${manifest.queue[1].runId}" exited 0 without completing`,
+      'the failure pins the exact fallback error text'
+    );
+    const output = logs.join('\n');
+    assert.match(output, NEW_QUEUE_HEADER_RE, 'expected the queue table in the halted render');
+    assert.match(output, /halted: item 2 failed: /, 'expected the halted header naming item 2 with its error');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00146 AC7: skipped (already_implemented) items appear in transition renders', () => {
+  const { root, specs } = setup();
+  try {
+    writeRegistry(root, [
+      { prefix: '00001', slug: '00001-alpha', status: 'completed' },
+      { prefix: '00002', slug: '00002-beta', status: 'pending' }
+    ]);
+    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
+      root,
+      noSync: true,
+      _invoke: ({ runId }) => { writeState(root, runId, 'completed', { deliveryCommit: 'beta-done' }); return 0; }
+    }));
+    assert.equal(result, 0);
+    const output = logs.join('\n');
+    assert.match(output, NEW_QUEUE_HEADER_RE, 'expected the queue table in transition renders');
+    assert.match(rowFor(output, '00001-alpha'), /already_implemented/, 'expected the skipped item in the rendered table');
+    const manifest = queue.loadManifest(queue.loadConfig(root));
+    assert.deepEqual(manifest.queue.map(item => item.status), ['already_implemented', 'completed']);
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00146 AC7: an open pull request pauses as awaiting_merge with a re-rendered table (producer: sdw-run run state)', () => {
+  const { root, specs } = setup();
+  try {
+    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
+      root,
+      noSync: true,
+      autoMerge: true,
+      _invoke: ({ runId }) => {
+        // External sdw-run producer record: completed run with an OPEN pull
+        // request, so the queue must pause as awaiting_merge (AC7 status).
+        fs.writeFileSync(
+          path.join(root, '.sdw', 'state', `${runId}.state.json`),
+          JSON.stringify({ runId, status: 'completed', specSlug: 'fixture', deliveryCommit: 'c1', branch: 'develop', pullRequest: { number: 7, state: 'OPEN' } }, null, 2),
+          'utf8'
+        );
+        return 0;
+      }
+    }));
+    assert.equal(result, 1, 'the queue pauses while the pull request is unmerged');
+    const manifest = queue.loadManifest(queue.loadConfig(root));
+    assert.equal(manifest.queue[0].status, 'awaiting_merge');
+    assert.equal(manifest.queue[1].status, 'pending', 'the next item is not delegated while paused');
+    const output = logs.join('\n');
+    assert.match(output, NEW_QUEUE_HEADER_RE, 'expected the queue table in the awaiting_merge render');
+    assert.match(rowFor(output, '00001-alpha', 'awaiting_merge'), /awaiting_merge/, 'expected the awaiting_merge row in the rendered table');
+    assert.match(output, /paused at item 1\/2/i, 'expected the paused header naming item 1/2');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00146 AC8: the terminal closing table is the shared formatStatus render, leaving exactly one table format', () => {
+  const { root, specs } = setup();
+  try {
+    const { result, logs } = captureLogs(() => queue.runBatch(specs, {
+      root,
+      noSync: true,
+      _invoke: ({ runId }) => { writeState(root, runId, 'completed', { deliveryCommit: 'ok' }); return 0; }
+    }));
+    assert.equal(result, 0);
+    const output = logs.join('\n');
+    // Derived from the named consumer outside this transition path: the
+    // `status` case in sdw_batch.cjs (the only formatStatus caller today).
+    // Run/resume closing output must share its renderer byte-for-byte.
+    const manifest = queue.loadManifest(queue.loadConfig(root));
+    assert.ok(output.includes(queue.formatStatus(manifest)), 'expected the closing table to match the shared status renderer verbatim');
+    assert.ok(!output.includes('SDW Batch Execution Summary'), 'exactly one table format: no legacy summary marker');
+    assert.ok(!output.includes('Delivery Commit'), 'exactly one column vocabulary: no legacy summary columns');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00146 AC8: printSummary routes terminal states through the shared renderer and keeps the Retro Follow-Ups block', () => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-146-ac8-'));
+  try {
+    for (const status of ['completed', 'completed_with_errors', 'halted', 'paused']) {
+      const manifest = {
+        batchId: 'batch-fixture',
+        status,
+        total: 2,
+        currentIndex: status === 'paused' ? 0 : 1,
+        queue: [
+          { index: 0, slug: '00001-alpha', spec: '00001-alpha.md', status: status === 'halted' ? 'failed' : 'completed', error: status === 'halted' ? 'boom' : null, runId: 'run-1', modeDecision: { mode: 'full', basis: 'config-auto' }, durationMs: 1200 },
+          { index: 1, slug: '00002-beta', spec: '00002-beta.md', status: status === 'completed' ? 'completed' : 'pending', error: null, runId: null, durationMs: null }
+        ]
+      };
+      const { logs } = captureAll(() => queue.printSummary(manifest, {}));
+      assert.ok(logs.includes(queue.formatStatus(manifest)), `expected printSummary(${status}) to embed the shared renderer output`);
+      assert.ok(!logs.includes('SDW Batch Execution Summary'), `expected no legacy summary marker for ${status}`);
+    }
+
+    const followUpManifest = {
+      batchId: 'batch-fixture',
+      status: 'completed',
+      total: 1,
+      currentIndex: 0,
+      queue: [{
+        index: 0, slug: '00001-alpha', spec: '00001-alpha.md', status: 'completed', error: null, runId: 'run-1', durationMs: 500,
+        retroFollowUp: { status: 'queued', candidates: 1, bySeverity: { high: 1 }, queued: [{ spec: 'retro-1.md' }], failures: [] }
+      }]
+    };
+    const withFollowUps = captureAll(() => queue.printSummary(followUpManifest, {}));
+    assert.ok(withFollowUps.logs.includes(queue.formatStatus(followUpManifest)), 'expected the shared table above the follow-ups');
+    assert.ok(withFollowUps.logs.includes('Retro Follow-Ups'), 'expected the Retro Follow-Ups block retained after the closing table');
+
+    const jsonOut = captureAll(() => queue.printSummary(followUpManifest, { json: true }));
+    assert.deepEqual(JSON.parse(jsonOut.stdout), followUpManifest, 'expected the --json branch to emit raw manifest JSON only');
+    assert.equal(jsonOut.logs, '', 'expected no human table on stdout under --json');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00146 AC8: resuming an already-finished batch closes with the unified table (consumer: already-finished resumeBatch)', () => {
+  const { root, specs } = setup();
+  try {
+    const code = queue.runBatch(specs, {
+      root,
+      noSync: true,
+      continueOnError: true,
+      _invoke: ({ runId, specPath }) => {
+        if (specPath.includes('alpha')) { writeState(root, runId, 'failed'); return 1; }
+        writeState(root, runId, 'completed', { deliveryCommit: 'beta-done' });
+        return 0;
+      }
+    });
+    assert.equal(code, 1);
+    const config = queue.loadConfig(root);
+    const finished = queue.loadManifest(config);
+
+    const { result, logs } = captureLogs(() => queue.resumeBatch(finished.batchId, {
+      root,
+      noSync: true,
+      _invoke: () => { throw new Error('a finished batch must not delegate'); }
+    }));
+    assert.equal(result, 1, 'resuming a finished-with-errors batch stays a failure');
+    const output = logs.join('\n');
+    const after = queue.loadManifest(config, finished.batchId);
+    assert.ok(output.includes(queue.formatStatus(after)), 'expected the already-finished close to use the shared renderer');
+    assert.ok(!output.includes('SDW Batch Execution Summary'), 'exactly one table format on the already-finished path');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00146 AC9: a throwing transition render leaves the delegation outcome unchanged and the queue advancing', () => {
+  const { root, specs } = setup();
+  const origLog = console.log;
+  const logs = [];
+  let armed = true;
+  console.log = (...args) => {
+    const text = args.join(' ');
+    // Forced render-throw seam: the transition table is the render carrying
+    // the batch line, so fail exactly that emission. The queue must catch it
+    // (best-effort) and continue with the delegation outcome unchanged.
+    if (armed && text.includes('Batch ID:')) { armed = false; throw new Error('forced transition render failure'); }
+    logs.push(text);
+  };
+  let code;
+  let threw = null;
+  try {
+    try {
+      code = queue.runBatch(specs, {
+        root,
+        noSync: true,
+        _invoke: ({ runId }) => { writeState(root, runId, 'completed', { deliveryCommit: `ok-${runId}` }); return 0; }
+      });
+    } catch (err) {
+      threw = err;
+    }
+    assert.equal(threw, null, `a throwing transition render must never escape the queue, got: ${threw && threw.message}`);
+    assert.equal(code, 0, 'the queue still reports success');
+    const manifest = queue.loadManifest(queue.loadConfig(root));
+    assert.deepEqual(manifest.queue.map(item => item.status), ['completed', 'completed'], 'the queue advances past the failed render');
+    assert.ok(manifest.queue.every(item => item.deliveryCommit && item.deliveryCommit.startsWith('ok-')), 'delegation outcomes are recorded unchanged');
+  } finally {
+    console.log = origLog;
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00146 AC10: --json run emits one manifest document with no human transition tables (consumer: --json machine reader)', () => {
+  const { root, specs } = setup();
+  try {
+    const { result, logs, errs, stdout } = captureAll(() => queue.runBatch(specs, {
+      root,
+      noSync: true,
+      json: true,
+      _invoke: ({ runId }) => { writeState(root, runId, 'completed', { deliveryCommit: 'ok' }); return 0; }
+    }));
+    assert.equal(result, 0);
+    const manifest = JSON.parse(stdout);
+    assert.equal(manifest.status, 'completed', 'expected the single stdout document to be the completed manifest');
+    assert.equal(manifest.total, 2);
+    for (const text of [stdout, logs, errs]) {
+      assert.ok(!text.includes('Batch ID:'), `expected no human transition table, got:\n${text}`);
+      assert.ok(!text.includes('-+-'), 'expected no table rule lines outside the machine document');
+      assert.ok(!/paused at item/i.test(text), 'expected no state-sentence header outside the machine document');
+    }
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00146 AC10: --json resume emits one manifest document with no human transition tables', () => {
+  const { root, specs } = setup();
+  try {
+    assert.equal(queue.runBatch(specs, {
+      root,
+      noSync: true,
+      _invoke: ({ runId }) => { writeState(root, runId, 'paused'); return 4; }
+    }), 4);
+    const { result, logs, errs, stdout } = captureAll(() => queue.resumeBatch(undefined, {
+      root,
+      noSync: true,
+      json: true,
+      _invoke: ({ runId }) => { writeState(root, runId, 'completed', { deliveryCommit: 'ok' }); return 0; }
+    }));
+    assert.equal(result, 0);
+    const manifest = JSON.parse(stdout);
+    assert.deepEqual(manifest.queue.map(item => item.status), ['completed', 'completed']);
+    for (const text of [stdout, logs, errs]) {
+      assert.ok(!text.includes('Batch ID:'), `expected no human transition table, got:\n${text}`);
+      assert.ok(!text.includes('-+-'), 'expected no table rule lines outside the machine document');
+    }
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00146 AC7/AC8 adversarial: legacy manifest items without optional fields render in transition tables without new state', () => {
+  const { root, specs } = setup();
+  try {
+    const config = queue.loadConfig(root);
+    const manifest = queue.createManifest({ specs, options: { batchId: 'batch-legacy' }, config });
+    // Legacy record predating any new marker: strip every optional field.
+    for (const item of manifest.queue) {
+      delete item.modeDecision;
+      delete item.prNumber;
+      delete item.pullRequest;
+      delete item.prState;
+      delete item.durationMs;
+      delete item.runId;
+    }
+    queue.saveManifest(config, manifest);
+
+    const { result, logs } = captureLogs(() => queue.resumeBatch('batch-legacy', {
+      root,
+      noSync: true,
+      _invoke: ({ runId }) => { writeState(root, runId, 'paused'); return 4; }
+    }));
+    assert.equal(result, 4);
+    const output = logs.join('\n');
+    assert.match(output, NEW_QUEUE_HEADER_RE, 'expected the queue table in the legacy pause render');
+    assert.match(output, /paused at item 1\/2/i, 'expected the paused header for the legacy record');
+    const pendingRow = rowFor(output, '00002-beta');
+    assert.match(pendingRow, /pending/, 'expected the untouched legacy item still pending in the render');
+    assert.match(pendingRow, /\|\s*-\s*\|/, 'expected "-" placeholder cells for the legacy item without optional fields');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+// 00146-v01 Task 3 (AC11-AC15): in-memory transition renders, aligned columns
+// from existing fields, ellipsis truncation with exact --json data,
+// "-" fallbacks, and header state sentences. The implementation (task-1/2)
+// already renders these, so these assertions verify the contract.
+
+test('00146 AC11: transition renders use the in-memory manifest with no extra manifest reads and no new persisted files', () => {
+  const { root, specs } = setup();
+  const origRead = fs.readFileSync;
+  const origWrite = fs.writeFileSync;
+  const batchReads = [];
+  const batchWrites = [];
+  const isBatchManifest = value => /^batch-.*\.json$/.test(path.basename(String(value)));
+  fs.readFileSync = (...args) => {
+    if (isBatchManifest(args[0])) {
+      batchReads.push(path.basename(String(args[0])));
+      throw new Error(`banned manifest re-read during transition render: ${args[0]}`);
+    }
+    return origRead(...args);
+  };
+  fs.writeFileSync = (...args) => {
+    if (isBatchManifest(args[0])) batchWrites.push(path.basename(String(args[0])));
+    return origWrite(...args);
+  };
+  let result;
+  let output;
+  try {
+    const captured = captureLogs(() => queue.runBatch(specs, {
+      root,
+      noSync: true,
+      _invoke: ({ runId }) => { writeState(root, runId, 'completed', { deliveryCommit: 'ok' }); return 0; }
+    }));
+    result = captured.result;
+    output = captured.logs.join('\n');
+  } finally {
+    fs.readFileSync = origRead;
+    fs.writeFileSync = origWrite;
+  }
+  try {
+    assert.equal(result, 0, 'the queue completes without re-reading the manifest');
+    assert.deepEqual(batchReads, [], 'no manifest reads beyond the in-memory render');
+    assert.ok(batchWrites.length > 0, 'the existing queue saves still persist');
+    assert.match(output, NEW_QUEUE_HEADER_RE, 'transition tables still render from the in-memory manifest');
+    // No new persisted state: exactly one batch manifest on disk.
+    const stateDir = path.join(root, '.sdw', 'state');
+    const batchFiles = fs.readdirSync(stateDir).filter(name => isBatchManifest(name));
+    assert.equal(batchFiles.length, 1, `expected exactly one batch manifest, got: ${batchFiles.join(', ')}`);
+    const manifest = queue.loadManifest(queue.loadConfig(root));
+    assert.deepEqual(manifest.queue.map(item => item.status), ['completed', 'completed']);
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00146 AC12: the human table derives aligned columns from existing item fields with no new persisted state (consumer: status case in sdw_batch.cjs)', () => {
+  const manifest = {
+    batchId: 'batch-ac12',
+    status: 'in_progress',
+    total: 2,
+    currentIndex: 0,
+    queue: [
+      { index: 0, slug: '00001-alpha', spec: '00001-alpha.md', status: 'completed', runId: 'run-1', modeDecision: { mode: 'turbo', basis: 'config-auto' }, pullRequest: { number: 12, state: 'OPEN' }, durationMs: 2500 },
+      { index: 1, slug: '00002-beta', spec: '00002-beta.md', status: 'pending', runId: null, modeDecision: null, durationMs: null }
+    ]
+  };
+  const before = JSON.parse(JSON.stringify(manifest));
+  const output = queue.formatStatus(manifest);
+  assert.deepEqual(manifest, before, 'rendering adds no new persisted fields');
+  const lines = output.split('\n');
+  const headerIdx = lines.findIndex(line => NEW_QUEUE_HEADER_RE.test(line));
+  assert.notEqual(headerIdx, -1, `expected the column header, got:\n${output}`);
+  const rowLines = lines.slice(headerIdx + 2, headerIdx + 4);
+  assert.equal(rowLines.length, 2, `expected two data rows, got:\n${output}`);
+  const pipePositions = line => line.split('').map((ch, i) => (ch === '|' ? i : -1)).filter(i => i >= 0);
+  const expected = pipePositions(lines[headerIdx]);
+  for (const row of rowLines) {
+    assert.deepEqual(pipePositions(row), expected, `columns must align:\n${lines[headerIdx]}\n${row}`);
+  }
+  const cells = row => row.split('|').map(cell => cell.trim());
+  assert.deepEqual(cells(rowLines[0]).slice(0, 6), ['1', '00001-alpha', 'completed', 'turbo:config-auto', '#12 OPEN', '2.5s']);
+  assert.deepEqual(cells(rowLines[1]).slice(0, 6), ['2', '00002-beta', 'pending', '-', '-', '-']);
+});
+
+test('00146 AC13: a slug past the bounded Spec width truncates with an ellipsis while --json keeps exact data (consumer: --json machine reader)', () => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-batch-146-ac13-'));
+  try {
+    const full = `00001-${'a'.repeat(60)}`;
+    assert.ok(full.length > 40, 'fixture slug must exceed the bounded Spec width');
+    const { manifest } = makePausedManifest(root, 'batch-long', [full, '00002-beta']);
+    const truncated = `${full.slice(0, 39)}…`;
+    const { code, out } = captureStatus(['status', '--root', root, '--batch-id', manifest.batchId]);
+    assert.equal(code, 0);
+    const row = rowFor(out, truncated.slice(0, 20));
+    assert.ok(row.includes(truncated), `expected the exact ellipsis truncation, got:\n${out}`);
+    assert.ok(!row.includes(full), 'the Spec column cell must not carry the full slug');
+    assert.match(row, /…/, 'expected the U+2026 ellipsis marker');
+    const json = captureStatus(['status', '--root', root, '--batch-id', manifest.batchId, '--json']);
+    assert.equal(json.code, 0);
+    assert.ok(json.out.includes(full), 'the --json path retains the exact slug data');
+    assert.deepEqual(JSON.parse(json.out).queue[0].slug, full);
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00146 AC14: missing PR text or durationMs renders exactly "-" in the PR and Duration cells', () => {
+  const manifest = {
+    batchId: 'batch-ac14',
+    status: 'in_progress',
+    total: 3,
+    currentIndex: 0,
+    queue: [
+      { index: 0, slug: '00001-alpha', spec: '00001-alpha.md', status: 'completed', runId: 'run-1' },
+      { index: 1, slug: '00002-beta', spec: '00002-beta.md', status: 'in_progress', runId: 'run-2', durationMs: null },
+      { index: 2, slug: '00003-gamma', spec: '00003-gamma.md', status: 'pending', runId: null, pullRequest: { number: 7 }, durationMs: 1500 }
+    ]
+  };
+  const output = queue.formatStatus(manifest);
+  const cells = slug => rowFor(output, slug).split('|').map(cell => cell.trim());
+  // Exact fallback pins: the cell is "-", not merely the absence of data.
+  assert.equal(cells('00001-alpha')[4], '-', 'missing PR text renders exactly "-"');
+  assert.equal(cells('00001-alpha')[5], '-', 'missing durationMs renders exactly "-"');
+  assert.equal(cells('00001-alpha')[3], '-', 'missing modeDecision renders exactly "-"');
+  assert.equal(cells('00002-beta')[4], '-', 'missing PR text renders exactly "-"');
+  assert.equal(cells('00002-beta')[5], '-', 'null durationMs renders exactly "-"');
+  assert.equal(cells('00003-gamma')[4], '#7', 'a PR number without state renders the bare number');
+  assert.equal(cells('00003-gamma')[5], '1.5s', 'a recorded durationMs renders humanized');
+});
+
+test('00146 AC15: the header state sentence derives paused, in-progress, halted, completed, and completed-with-errors wording from status and the first non-completed item', () => {
+  const item = (index, slug, status, error) => ({
+    index, slug, spec: `${slug}.md`, status, error: error === undefined ? null : error, runId: `run-${index + 1}`, durationMs: 1000
+  });
+  const cases = [
+    {
+      name: 'paused',
+      manifest: { batchId: 'batch-ac15', status: 'paused', total: 2, currentIndex: 0, queue: [item(0, '00001-alpha', 'awaiting_implementation'), item(1, '00002-beta', 'pending')] },
+      expected: 'paused at item 1/2 (00001-alpha: awaiting_implementation); resume with: sdw-batch resume batch-ac15'
+    },
+    {
+      name: 'in_progress',
+      manifest: { batchId: 'batch-ac15', status: 'in_progress', total: 2, currentIndex: 0, queue: [item(0, '00001-alpha', 'completed'), item(1, '00002-beta', 'in_progress')] },
+      expected: 'in progress: item 2/2'
+    },
+    {
+      name: 'halted-with-error',
+      manifest: { batchId: 'batch-ac15', status: 'halted', total: 2, currentIndex: 1, queue: [item(0, '00001-alpha', 'completed'), item(1, '00002-beta', 'failed', 'boom')] },
+      expected: 'halted: item 2 failed: boom'
+    },
+    {
+      name: 'halted-without-error',
+      manifest: { batchId: 'batch-ac15', status: 'halted', total: 2, currentIndex: 1, queue: [item(0, '00001-alpha', 'completed'), item(1, '00002-beta', 'failed')] },
+      expected: 'halted: item 2 failed'
+    },
+    {
+      name: 'completed',
+      manifest: { batchId: 'batch-ac15', status: 'completed', total: 2, currentIndex: 1, queue: [item(0, '00001-alpha', 'completed'), item(1, '00002-beta', 'completed')] },
+      expected: 'completed 2/2'
+    },
+    {
+      name: 'completed_with_errors',
+      manifest: { batchId: 'batch-ac15', status: 'completed_with_errors', total: 2, currentIndex: 1, queue: [item(0, '00001-alpha', 'completed'), item(1, '00002-beta', 'failed', 'boom')] },
+      expected: 'completed with errors 1/2'
+    }
+  ];
+  for (const { name, manifest, expected } of cases) {
+    const header = queue.formatStatus(manifest).split('\n').at(-1);
+    assert.equal(header, expected, `expected the exact ${name} header sentence`);
+  }
+});
+
+// 00146-v01 Task 4 (AC16-AC17): default table formatting unit coverage per
+// manifest state, plus docs sync assertions. AC17 is TDD-red by design: the
+// two docs targets do not yet describe the queue table, the no-batch exit-0
+// behavior, or --json as the machine path (docs edits are outside this
+// tests-only task fence).
+
+test('00146 AC16: formatStatus renders the default table for none, paused, in_progress, and halted-failed manifests', () => {
+  // none: pin the exact fallback value, not a notEqual check against another message.
+  assert.equal(
+    queue.formatStatus(null),
+    'No batch running\nStart one with: sdw-batch run <specPath...>',
+    'a none manifest renders the exact no-batch fallback'
+  );
+  assert.equal(
+    queue.formatStatus(undefined),
+    'No batch running\nStart one with: sdw-batch run <specPath...>',
+    'an undefined manifest renders the exact no-batch fallback'
+  );
+
+  const item = (index, slug, status, extra = {}) => ({
+    index, slug, spec: `${slug}.md`, status, error: null, runId: `run-${index + 1}`,
+    modeDecision: { mode: 'full', basis: 'config-auto' }, durationMs: 1500, ...extra
+  });
+  const cases = [
+    {
+      name: 'paused',
+      manifest: { batchId: 'batch-ac16', status: 'paused', total: 2, currentIndex: 0, queue: [item(0, '00001-alpha', 'awaiting_implementation'), item(1, '00002-beta', 'pending')] },
+      header: 'paused at item 1/2 (00001-alpha: awaiting_implementation); resume with: sdw-batch resume batch-ac16'
+    },
+    {
+      name: 'in_progress',
+      manifest: { batchId: 'batch-ac16', status: 'in_progress', total: 2, currentIndex: 0, queue: [item(0, '00001-alpha', 'completed'), item(1, '00002-beta', 'in_progress', { durationMs: null })] },
+      header: 'in progress: item 2/2'
+    },
+    {
+      name: 'halted-failed',
+      manifest: { batchId: 'batch-ac16', status: 'halted', total: 2, currentIndex: 1, queue: [item(0, '00001-alpha', 'completed'), { ...item(1, '00002-beta', 'failed'), error: 'boom' }] },
+      header: 'halted: item 2 failed: boom'
+    }
+  ];
+  for (const { name, manifest, header } of cases) {
+    const before = JSON.parse(JSON.stringify(manifest));
+    const output = queue.formatStatus(manifest);
+    assert.deepEqual(manifest, before, `rendering the ${name} manifest adds no new persisted fields`);
+    assert.match(output, NEW_QUEUE_HEADER_RE, `expected the aligned default table for ${name}`);
+    assert.equal(output.split('\n').at(-1), header, `expected the exact ${name} header sentence`);
+  }
+  // Aligned columns: every data-row pipe must sit under the header pipe.
+  const aligned = queue.formatStatus(cases[0].manifest).split('\n');
+  const headerIdx = aligned.findIndex(line => NEW_QUEUE_HEADER_RE.test(line));
+  const pipes = line => line.split('').map((ch, i) => (ch === '|' ? i : -1)).filter(i => i >= 0);
+  const expected = pipes(aligned[headerIdx]);
+  for (const row of aligned.slice(headerIdx + 2, -1)) {
+    assert.deepEqual(pipes(row), expected, `columns must align:\n${aligned[headerIdx]}\n${row}`);
+  }
+});
+
+test('00146 AC16: formatStatus renders the default table for an awaiting_merge item, completed, and completed_with_errors manifests', () => {
+  const item = (index, slug, status, extra = {}) => ({
+    index, slug, spec: `${slug}.md`, status, error: null, runId: `run-${index + 1}`,
+    modeDecision: { mode: 'full', basis: 'config-auto' }, durationMs: 1500, ...extra
+  });
+  const cases = [
+    {
+      name: 'awaiting_merge item',
+      manifest: {
+        batchId: 'batch-ac16', status: 'paused', total: 2, currentIndex: 0,
+        queue: [
+          { ...item(0, '00001-alpha', 'awaiting_merge'), pullRequest: { number: 7, state: 'OPEN' } },
+          item(1, '00002-beta', 'pending', { modeDecision: null, durationMs: null })
+        ]
+      },
+      header: 'paused at item 1/2 (00001-alpha: awaiting_merge); resume with: sdw-batch resume batch-ac16',
+      row: /00001-alpha[^\n]*awaiting_merge[^\n]*#7 OPEN/
+    },
+    {
+      name: 'completed',
+      manifest: { batchId: 'batch-ac16', status: 'completed', total: 2, currentIndex: 1, queue: [item(0, '00001-alpha', 'completed'), item(1, '00002-beta', 'completed')] },
+      header: 'completed 2/2',
+      row: /00002-beta[^\n]*completed/
+    },
+    {
+      name: 'completed_with_errors',
+      manifest: { batchId: 'batch-ac16', status: 'completed_with_errors', total: 2, currentIndex: 1, queue: [item(0, '00001-alpha', 'completed'), { ...item(1, '00002-beta', 'failed'), error: 'boom' }] },
+      header: 'completed with errors 1/2',
+      row: /00002-beta[^\n]*failed/
+    }
+  ];
+  for (const { name, manifest, header, row } of cases) {
+    const before = JSON.parse(JSON.stringify(manifest));
+    const output = queue.formatStatus(manifest);
+    assert.deepEqual(manifest, before, `rendering the ${name} manifest adds no new persisted fields`);
+    assert.match(output, NEW_QUEUE_HEADER_RE, `expected the aligned default table for ${name}`);
+    assert.equal(output.split('\n').at(-1), header, `expected the exact ${name} header sentence`);
+    assert.match(output, row, `expected the ${name} row in the rendered table`);
+  }
+  // Missing modeDecision/durationMs pin the exact "-" fallback cell.
+  const pendingRow = rowFor(queue.formatStatus(cases[0].manifest), '00002-beta').split('|').map(cell => cell.trim());
+  assert.equal(pendingRow[3], '-', 'missing modeDecision renders exactly "-"');
+  assert.equal(pendingRow[5], '-', 'missing durationMs renders exactly "-"');
+});
+
+test('00146 AC17: sdw-batch SKILL.md documents the queue table, the no-batch exit-0 behavior, and --json as the machine path', () => {
+  const doc = fs.readFileSync(path.join(__dirname, '..', 'skills', 'sdw-batch', 'SKILL.md'), 'utf8');
+  for (const col of ['#', 'Spec', 'Status', 'Mode', 'PR', 'Duration']) {
+    assert.ok(doc.includes(col), `expected SKILL.md to name the queue table column ${col}`);
+  }
+  assert.ok(doc.includes('No batch running'), 'expected SKILL.md to document the no-batch guidance');
+  assert.ok(doc.includes('sdw-batch run <specPath...>'), 'expected SKILL.md to document how to start a batch');
+  assert.match(doc, /exit 0/, 'expected SKILL.md to document the no-batch exit-0 behavior');
+  assert.ok(doc.includes('--json'), 'expected SKILL.md to document --json as the machine path');
+  assert.match(doc, /machine/, 'expected SKILL.md to name --json as the machine path');
+});
+
+test('00146 AC17: batch_protocol.md documents the queue table, the no-batch exit-0 behavior, and --json as the machine path', () => {
+  const doc = fs.readFileSync(path.join(__dirname, '..', 'skills', 'sdw-batch', 'references', 'batch_protocol.md'), 'utf8');
+  for (const col of ['#', 'Spec', 'Status', 'Mode', 'PR', 'Duration']) {
+    assert.ok(doc.includes(col), `expected batch_protocol.md to name the queue table column ${col}`);
+  }
+  assert.ok(doc.includes('No batch running'), 'expected batch_protocol.md to document the no-batch guidance');
+  assert.match(doc, /exit 0/, 'expected batch_protocol.md to document the no-batch exit-0 behavior');
+  assert.ok(doc.includes('--json'), 'expected batch_protocol.md to document --json as the machine path');
+  assert.match(doc, /machine/, 'expected batch_protocol.md to name --json as the machine path');
+});
diff --git a/tests/sdw_batch_awaiting_merge.test.cjs b/tests/sdw_batch_awaiting_merge.test.cjs
index 4d3e745..5d9e296 100644
--- a/tests/sdw_batch_awaiting_merge.test.cjs
+++ b/tests/sdw_batch_awaiting_merge.test.cjs
@@ -1183,7 +1183,7 @@ function pausedAwaitingProject() {
 test('AC7: the batch summary shows the awaiting_merge item with its pull request number and observed state', () => {
   const { root, manifest, output } = pausedAwaitingProject();
   try {
-    assert.match(output, /SDW Batch Execution Summary/, 'the pause prints the batch summary');
+    assert.match(output, /#\s*\|\s*Spec\s*\|\s*Status/, 'the pause prints the unified closing table');
     const line = output.split('\n').find(l => l.includes('awaiting_merge') && l.includes('00001-alpha'));
     assert.ok(line, 'the summary has a row for the awaiting_merge item');
     assert.ok(line.includes('122'), `the summary row names PR #122 (row: ${line})`);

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
