# Area — sdw-changelog
<!-- sdw-constitution:managed area:sdw-changelog -->
## Current state

<!-- sdw-constitution:agent-state area:sdw-changelog -->
<!-- synthesized-through: 23 -->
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
<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00036 | SDW Changelog Delivery Records |
<!-- /sdw-constitution:managed -->
