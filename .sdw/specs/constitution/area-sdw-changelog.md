# Area — sdw-changelog
<!-- sdw-constitution:managed area:sdw-changelog -->
<!-- sdw-constitution:agent-state area:sdw-changelog -->
<!-- synthesized-through: 23 -->
## Current state

`sdw-changelog` maintains an append-only delivery log for completed tasks, recording what was requested (`--prompt`), what work was performed (`--done`), and what outcome was achieved (`--result`). It resolves `.sdw/config.json` from the project root and honors `changelogEnabled`: when disabled, the writer exits `0` with `skipped: disabled` without creating or modifying any file.

When enabled, `changelogFile` selects the target Markdown path and defaults to `{projectRoot}/CHANGELOG.md`, creating missing parent directories and the file as needed. Each new entry is inserted directly below the `# Changelog` heading while leaving all existing entries byte-identical, and duplicate Prompt/Done/Result blocks are skipped cleanly with `skipped: duplicate-block`. Delivery records are human-inspectable project history and stay strictly separate from agent memory: the skill never invokes host memory tools or external vaults.

## Architecture & stack

- **Binding observable contracts:** CLI flags, config key semantics, entry Markdown layout, duplicate-detection rule, path-confinement validation, and exit codes must stay observable across any rebuild.
- Current stack choice: Node.js >=22.20.0 (replaceable) with CommonJS `.cjs` scripts and standard-library APIs only (with `@opencode/cli` listed as a package dependency); an equivalent stack may replace this runtime without changing the contracts above.

## Business rules

- Prompt, done, and result values must all be present and non-whitespace; missing or blank required inputs exit `1` with a diagnostic naming the missing flag.
- When `changelogEnabled` is `false`, the command exits `0` with `skipped: disabled` and touches no file.
- An identical Prompt/Done/Result block already present in the file is skipped with `skipped: duplicate-block` and exit `0`.
- Existing changelog entries remain byte-identical across every append; new entries insert directly below `# Changelog`.
- Absolute paths or paths that escape the project root are rejected with exit `1` and no writes.
- Changelog records are project delivery history, never agent memory, and never write to an external vault.

## Features / behavior

- Appends one formatted delivery record per completed task with supplied prompt, work, result, and optional agent identifier and date.
- Creates missing parent directories and initializes the target changelog file automatically when enabled.
- Supports `--root` for monorepo or consumer targeting and `--json` for deterministic machine-readable output.

## Data & state

- Reads `.sdw/config.json` and the resolved changelog file under the project root.
- Appends atomically to the configured changelog file; maintains no separate state artifact.

## Configuration

- `changelogEnabled`: boolean in `.sdw/config.json` controlling whether delivery records are written.
- `changelogFile`: relative path in `.sdw/config.json` selecting the target file; defaults to `{projectRoot}/CHANGELOG.md` when absent.

## Interfaces

- `node skills/sdw-changelog/scripts/append_changelog.cjs --prompt <text> --done <text> --result <text> [--agent <id>] [--date "YYYY-MM-DD HH:MM"] [--root <path>] [--json]`
- Exit code `0` indicates appended or cleanly skipped (`skipped: disabled` / `skipped: duplicate-block`); exit code `1` indicates missing/blank arguments or an out-of-root path.

## Constraints

- Zero runtime npm dependencies; implemented with Node.js >=22.20.0 standard-library APIs only.
- All file writes remain confined inside the project root and preserve prior content atomically.

## Vocabulary

- **Delivery record**: one append-only changelog entry capturing prompt, work performed, and result for a completed task.

<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00036 | SDW Changelog Delivery Records |
<!-- /sdw-constitution:managed -->
