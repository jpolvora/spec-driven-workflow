# Area — sdw-changelog
<!-- sdw-constitution:managed area:sdw-changelog -->
<!-- sdw-constitution:agent-state area:sdw-changelog -->
<!-- synthesized-through: 23 -->
## Current state

`sdw-changelog` appends delivery records to the project changelog: one prompt, work, and
result entry per completed task, kept as inspectable project history.

- It resolves `.sdw/config.json` from the project root; while `changelogEnabled` is
  `false`, it exits `0` with `skipped: disabled` and touches no file.
- `changelogFile` selects the target path and defaults to `{projectRoot}/CHANGELOG.md`;
  the file and any missing parent directory are created on append.
- Each entry inserts directly below the `# Changelog` heading, and existing entries stay
  byte-identical across appends.
- Prompt, done, and result values must all be non-empty, and an identical
  prompt/done/result block is skipped with `skipped: duplicate-block` instead of being
  appended twice.
- Entries are project delivery history, not agent memory: the writer never calls host
  memory systems and never writes to an external vault.
- Unrelated changelog history is preserved exactly; only the new entry block is
  inserted.

## Acceptance criteria

- AC1: The system shall provide an `sdw-changelog` skill whose `SKILL.md` references `sdw-rules`.
- AC2: The system shall provide `scripts/append_changelog.cjs` accepting `--prompt`, `--done`, `--result`, and optional `--agent`, `--date`, `--root`, and `--json`.
- AC3: While `changelogEnabled` is false, the system shall exit `0` with `skipped: disabled` without creating or changing files.
- AC4: The system shall resolve the changelog path from `changelogFile` in `.sdw/config.json`.
- AC5: Where `changelogFile` is absent, the system shall default to `{projectRoot}/CHANGELOG.md`.
- AC6: When the resolved file or parent directory is missing, the system shall create it.
- AC7: If the file already contains an identical Prompt/Done/Result block, then the system shall skip the append and exit `0`.
- AC8: The system shall preserve every existing entry byte-identical when appending a new one.
- AC9: If a required argument is missing, then the system shall exit `1` with a usage message naming the missing flag.
- AC10: The system shall reject empty or whitespace-only required values.
- AC11: If the resolved path is absolute or escapes the project root, then the system shall exit `1` without writing.
- AC12: The system shall document `changelogEnabled` and `changelogFile` in `.sdw/config.schema.json`, `.sdw/config.json`, and `skills/sdw-config/references/config_spec.md`.

## Architecture & stack

- Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

## Business rules

Changelog entries preserve the supplied prompt, work, result, agent, and date verbatim.
While `changelogEnabled` is false, the command exits 0 with `skipped: disabled` and writes no files.
Entries append in delivery order without rewriting prior records.

## Features / behavior

Appends one delivery record per prompt/work/result entry to the project changelog.
Supports optional agent/date/root/json arguments for deterministic automation.

## Data & state

Appends to the project changelog file under the project root; keeps no separate changelog state.

## Configuration

`changelogEnabled` boolean in `.sdw/config.json` controls whether entries are written.

## Interfaces

`node skills/sdw-changelog/scripts/append_changelog.cjs --prompt <text> --done <text> --result <text> [--agent <name>] [--date <date>] [--root <path>] [--json]`

## Constraints

Node.js >=22.20.0 <23 standard library only with zero runtime npm dependencies.
Writes stay inside the project root and append atomically.

## Vocabulary

- **Delivery record**: one appended changelog entry describing prompt, work, and result.

<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00036 | SDW Changelog Delivery Records |
<!-- /sdw-constitution:managed -->
