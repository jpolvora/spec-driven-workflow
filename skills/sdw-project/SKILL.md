---
name: sdw-project
description: Maintain the optional auto-generated Product Constitution, a current-state rollup derived only from implemented specifications.
invocation_names:
  - sdw-project
  - sdw-project update
  - sdw-project bootstrap
  - sdw-project check
---
# sdw-project

> When this skill is loaded, output "sdw-project loaded."
> Version: read `version` from `package.json` and render it as `v<version>`; never hardcode the version in this skill.

Maintains the Product Constitution: a mutable, always-current rollup of the product, generated from the implemented specifications alone. Specifications stay immutable history; the constitution is the reading surface that supersedes them.

> **Rules:** apply [`sdw-rules`](../sdw-rules/SKILL.md) before changing project files.

## Configuration

Resolved from `.sdw/config.json` `constitution.*` (see [`sdw-config`](../sdw-config/SKILL.md)): `enabled` (default `false`), `file` (default `{specsDir}/constitution.md`), `areasDir` (default `{fileDir}/constitution`), `splitLines` (default `300`). While `enabled` is not `true`, every subcommand exits `0` writing nothing.

## Steps

1. **Fold one specification after delivery**

   ```bash
   node skills/sdw-project/scripts/sdw_project.cjs update --spec <slug> [--root <path>] [--json]
   ```

   Appends the spec to the ledger and rewrites only its area. Unknown or non-implemented slug: exit `1`, write nothing.
   - Done when: the command exits `0` and the area section and ledger entry record the spec.

2. **Rebuild the complete constitution**

   ```bash
   node skills/sdw-project/scripts/sdw_project.cjs bootstrap [--force] [--root <path>] [--json]
   ```

   Processes every implemented specification in registry order (`index.specs.md` completed rows; fallback `specDate`, then prefix) and produces the complete constitution from those specifications alone. `--force` overwrites existing managed files even when the generated content is identical.
   - Done when: the router ledger lists every implemented spec in processing order.

3. **Report drift**

   ```bash
   node skills/sdw-project/scripts/sdw_project.cjs check [--root <path>] [--json]
   ```

   Reports implemented specs missing from the ledger, ledger entries without a specification file, and orphan area files. Exit `1` on drift or invalid config, `0` when clean or disabled.
   - Done when: the exit code reflects the drift state.

## Format and area model

- Router and area templates, managed markers, ledger and ordering rules: [`references/constitution_format.md`](references/constitution_format.md).
- Each spec belongs to exactly one area (its Notes `- Area: <slug>` hint, else subsystem directory, else slug suffix); area slugs are kebab-case and stable.
- Content derives only from implemented specification files; code-only or prose-only features stay absent.
- Above `constitution.splitLines` the router keeps only summaries and relative links; full area content lives in `{areasDir}/area-<slug>.md` subfiles.
- Writes are atomic (temp file plus rename), standard library only; identical output writes nothing and reports `skipped: unchanged`.
