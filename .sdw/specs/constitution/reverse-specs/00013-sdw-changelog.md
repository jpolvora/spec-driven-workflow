---
id: "00013"
slug: "00013-sdw-changelog"
title: "sdw-changelog reverse specification"
source: "local"
status: "draft"
specDate: "2026-12-18"
type: "feature"
---
# sdw-changelog reverse specification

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

Goal: `sdw-changelog` appends delivery records to the project changelog: one prompt, work, and

Why: The Product Constitution records the current behavior of sdw-changelog.

User-visible change: `sdw-changelog` appends delivery records to the project changelog: one prompt, work, and

Scope: Current-state behavior recorded in the Product Constitution for sdw-changelog.

Out of scope: Superseded behavior, history, and implementation details not recorded in the Product Constitution.

Human-owned decisions: The Product Constitution for sdw-changelog is the current-state source of truth.

## Implementation Plan

Provenance: experimentally generated from the Product Constitution.

### Design Intent

Establish a self-contained current-state specification for sdw-changelog that a builder can use without the original material.

### Steps

1. Preserve the current-state behavior recorded in this specification as the acceptance target for a builder.
   Done when: the delivered behavior matches the current-state description and acceptance criteria.
2. Have a builder produce the recorded behavior as a separate deliverable, keeping this specification's acceptance criteria satisfied.
   Done when: the acceptance criteria and negative scenarios pass.
3. Keep the generated specification authoring-valid through validation.
   Done when: `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` reports PASS.

Exact files and symbols:
- `skills/sdw-spec/scripts/validate_spec.cjs`

### Acceptance criteria

- The system shall provide an `sdw-changelog` skill whose `SKILL.md` references `sdw-rules`.
- The system shall provide `scripts/append_changelog.cjs` accepting `--prompt`, `--done`, `--result`, and optional `--agent`, `--date`, `--root`, and `--json`.
- While `changelogEnabled` is false, the system shall exit `0` with `skipped: disabled` without creating or changing files.
- The system shall resolve the changelog path from `changelogFile` in `.sdw/config.json`.
- Where `changelogFile` is absent, the system shall default to `{projectRoot}/CHANGELOG.md`.
- When the resolved file or parent directory is missing, the system shall create it.
- If the file already contains an identical Prompt/Done/Result block, then the system shall skip the append and exit `0`.
- The system shall preserve every existing entry byte-identical when appending a new one.
- If a required argument is missing, then the system shall exit `1` with a usage message naming the missing flag.
- The system shall reject empty or whitespace-only required values.
- If the resolved path is absolute or escapes the project root, then the system shall exit `1` without writing.
- The system shall document `changelogEnabled` and `changelogFile` in `.sdw/config.schema.json`, `.sdw/config.json`, and `skills/sdw-config/references/config_spec.md`.

### Architecture & stack

- Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

### Business rules

- Changelog entries preserve the supplied prompt, work, result, agent, and date verbatim. While `changelogEnabled` is false, the command exits 0 with `skipped: disabled` and writes no files. Entries append in delivery order without rewriting prior records.

### Features / behavior

- Appends one delivery record per prompt/work/result entry to the project changelog. Supports optional agent/date/root/json arguments for deterministic automation.

### Data & state

- Appends to the project changelog file under the project root; keeps no separate changelog state.

### Configuration

- `changelogEnabled` boolean in `.sdw/config.json` controls whether entries are written.

### Interfaces

- `node skills/sdw-changelog/scripts/append_changelog.cjs --prompt <text> --done <text> --result <text> [--agent <name>] [--date <date>] [--root <path>] [--json]`

### Constraints

- Node.js >=22.20.0 <23 standard library only with zero runtime npm dependencies. Writes stay inside the project root and append atomically.

### Vocabulary

- **Delivery record**: one appended changelog entry describing prompt, work, and result.

### Acceptance Criteria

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
- AC13: The sdw-changelog system shall changelog entries preserve the supplied prompt, work, result, agent, and date verbatim. While `changelogEnabled` is false, the command exits 0 with `skipped: disabled` and writes no files. Entries append in delivery order without rewriting prior records.
- AC14: The sdw-changelog system shall appends one delivery record per prompt/work/result entry to the project changelog. Supports optional agent/date/root/json arguments for deterministic automation.
- AC15: The sdw-changelog system shall appends to the project changelog file under the project root; keeps no separate changelog state.
- AC16: The sdw-changelog system shall `changelogEnabled` boolean in `.sdw/config.json` controls whether entries are written.
- AC17: The sdw-changelog system shall `node skills/sdw-changelog/scripts/append_changelog.cjs --prompt <text> --done <text> --result <text> [--agent <name>] [--date <date>] [--root <path>] [--json]`.
- AC18: The sdw-changelog system shall node.js >=22.20.0 <23 standard library only with zero runtime npm dependencies. Writes stay inside the project root and append atomically.
- AC19: The sdw-changelog system shall delivery record: one appended changelog entry describing prompt, work, and result.
- AC20: The sdw-changelog system shall current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- AC21: The sdw-changelog system shall binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

### Invariants & Edge Cases

- Producers: the reverse-specs command generates this file from the Product Constitution bundle alone.
- Consumers: human experimenters reading the generated specifications.
- Ordering keys: router area order determines local numbering, with the project architecture specification first when present.
- Legacy data: summary-only constitution bundles still convert, with missing detail marked as gaps.
- Multi-attempt sequences: a repeated run without the force flag refuses untouched, and forced regeneration swaps only after successful generation.

### Negative scenarios

- A broken constitution link is reported as a gap and conversion continues from the readable remainder.
- A non-empty output directory without the force flag is refused untouched.
- A generated specification that fails authoring validation aborts before the output directory swap.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
