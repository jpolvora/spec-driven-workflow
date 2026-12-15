# Area — sdw-project
<!-- sdw-constitution:managed area:sdw-project -->
## Current state

<!-- sdw-constitution:agent-state area:sdw-project -->
<!-- synthesized-through: 61 -->
`sdw-project` maintains the optional Product Constitution: a mutable, always-current
rollup of the product, generated from the implemented specifications alone and kept
synchronized with every delivery.

- The constitution is off by default; while `constitution.enabled` is not `true`,
  `update`, `bootstrap`, and `check` exit `0` writing nothing.
- Configuration resolves `file`, `areasDir`, and `splitLines` from `.sdw/config.json`
  `constitution.*`, defaulting to `{specsDir}/constitution.md`,
  `{fileDir}/constitution`, and `300` lines respectively.
- Each implemented specification belongs to exactly one coarse area, assigned by
  precedence: existing ledger assignment, then a `- Area:` Notes hint, then a
  `- Subsystem directory:` Notes list line, then `sdw-*` token alias resolution over
  slug and title, then ordered keyword families, then `general`; the slug suffix is
  never used as an area, and prose examples of the hint formats outside Notes list
  lines never assign an area.
- `bootstrap` folds every implemented specification in registry order into the router
  ledger and area sections, `update --spec <slug>` folds one delivered specification
  into its area, and `update` without `--spec` folds every implemented specification
  missing from the ledger. The ledger `Area` column is the persistent, agent-editable
  assignment register: editing it reassigns a specification on the next `update` or
  non-force `bootstrap` without modifying the specification file.
- Each area's *Current state* carries only today's truth inside an agent-state block;
  a later specification touching an area rewrites superseded behavior out, while the
  *Delivered features* table and router ledger keep the full history. `update` and
  non-force `bootstrap` preserve agent-state prose verbatim (including its
  `synthesized-through` marker), collecting router inline blocks before area subfiles
  so the current location wins over orphaned subfiles after a split-mode switch;
  unmarked prose is script-owned draft regenerated from the newest specification's
  Summary lead only, never its full Description. `bootstrap --force` discards agent
  prose and ledger assignments, overwrites managed files even when identical, and
  resets to the purely mechanical draft; a non-force `bootstrap` also prunes
  superseded managed area files, while `update` never renames or deletes an area.
- `update` refuses to rewrite when a ledger entry has no implemented specification
  file, preserving the row as drift evidence; `bootstrap` is the full-rebuild path
  that drops such rows.
- During delivery, the `sdw-ship-pr` hook runs `sdw-project update --spec <slug>` in the
  pre-PR gates when enabled, and the changed constitution files enter the delivery
  commit before push; the unattended fold alters only the delivered specification's
  area and the ledger, leaving other areas' prose byte-identical.
- `check` reports implemented specifications missing from the ledger, ledger entries
  without a specification file, and orphan area files, and flags
  `stale area prose: <area>` when an area's `synthesized-through` marker lags the
  highest ledger order folded into that area (a missing marker or unmarked draft
  prose never flags); it exits `1` on drift and `0` when clean or disabled.
- Content derives only from implemented specification files; code-only or prose-only
  features stay absent from the rollup.
- Above `splitLines` the router keeps area summaries, specification counts, and relative
  links while full area content lives in `area-<slug>.md` subfiles; below the threshold
  the area sections stay inline in the router.
- Writes are atomic (temp file plus rename) using only the Node.js standard library, and
  identical output writes nothing and reports `skipped: unchanged`.
<!-- /sdw-constitution:agent-state -->

## Acceptance criteria

- AC1: The system shall resolve the constitution configuration from `.sdw/config.json` `constitution.enabled` (default `false`), `constitution.file` (default `{specsDir}/constitution.md`), `constitution.areasDir` (default `{fileDir}/constitution`) and `constitution.splitLines` (default `300`) when those keys are absent.
- AC2: While `constitution.enabled` is `false`, the system shall make `sdw-project update`, `sdw-project bootstrap` and the delivery hook exit `0` writing no constitution file.
- AC3: If `constitution.enabled` is not a boolean or `constitution.file` or `constitution.areasDir` resolves outside the project root, then the system shall fail validation in `sdw-config check` naming the invalid key.
- AC4: The system shall maintain the constitution router file with a managed header, a project summary, an area index linking each area subfile, and an implemented-spec ledger recording prefix, slug and processing order for every folded specification.
- AC5: Where the router file exceeds `constitution.splitLines` lines, the system shall move full area content into `{areasDir}/area-<area-slug>.md` subfiles and shall keep only summaries and links in the router file.
- AC6: When `sdw-project update --spec <slug>` runs for an implemented specification, the system shall fold that specification's delivered behavior into its area section and ledger entry without altering unrelated areas.
- AC12: When bootstrap runs in this repository after this fix, the system shall produce at most 16 area subfiles for the 58 currently implemented specifications, prune the superseded one-file-per-spec area files, and pass `check` with exit `0`.
- AC8: The system shall derive constitution content only from implemented specification files and shall not describe any feature that no implemented specification delivered.
- AC9: If an update or bootstrap produces content identical to the files on disk, then the system shall write nothing and report `skipped: unchanged`.
- AC10: When `sdw-ship-pr` prepares a delivery for a specification while the constitution is enabled, the system shall run `sdw-project update --spec <slug>` in the pre-PR gates and shall include the changed constitution files in the delivery commit before push.
- AC11: When `sdw-batch` delivers a specification through its delegated `sdw-run`, the system shall update the constitution through the same delivery hook with no batch-specific constitution logic.
- AC12: When `sdw-project check` runs while the constitution is enabled, the system shall report implemented specifications missing from the ledger, ledger entries without a specification file and stale areas, and shall exit `1` when any drift is found.
- AC13: The system shall provide the autoloaded `sdw-project` skill routed by `sdw-router` for constitution intents and shall record in `sdw-rules` the rule to update the constitution after delivering a specification when the constitution is enabled.
- AC14: If the constitution update fails during delivery, then the system shall record the failure in the delivery report and shall continue the delivery so a later `sdw-project check` reports the drift.
- AC10: While `constitution.enabled` is false, the system shall make `update`, `bootstrap`, and `check` exit `0` writing nothing, and writes while enabled shall remain atomic using only the Node.js standard library.
- AC1: The system shall assign each implemented specification to exactly one coarse area by precedence: existing ledger assignment, then `- Area:` hint, then subsystem directory, then `sdw-*` token alias resolution over slug and title, then ordered keyword families, then `general`; the slug suffix shall never be used as an area.
- AC2: When multiple implemented specifications share a detected subsystem, the system shall fold them into a single area section or subfile, so the number of area files is strictly smaller than the number of implemented specifications for token-sharing fixture sets.
- AC3: When an area file or inline router section contains an agent-state block, the system shall preserve that prose verbatim across `update` and non-force `bootstrap` regeneration, and shall regenerate unmarked draft prose from the newest specification in the area.
- AC4: When `bootstrap --force` runs, the system shall discard agent-state prose and ledger assignments and regenerate the purely mechanical draft constitution.
- AC5: When a ledger `Area` cell is edited to a different coarse area, the system shall honor that assignment on the next `update` or `bootstrap` without modifying the specification file.
- AC6: The system shall serialize each area as a *Current state* section followed by a *Delivered features* table of prefix and specification title, and the router area table shall show the specification count per area while the ledger retains prefix, slug, title, processing order, and area for every folded specification.
- AC7: When no agent-state block exists for an area, the system shall derive the fallback current state from the newest specification's Summary lead text only, without emitting its full Description section verbatim.
- AC8: When `check` runs and an area's `synthesized-through` marker is lower than the highest ledger order folded into that area, the system shall report `stale area prose: <area>` and exit `1`; a missing marker or unmarked draft prose shall not be flagged.
- AC9: When `update --spec <slug>` runs unattended during delivery, the system shall fold the specification into its assigned or detected coarse area, alter no other area's prose, and delete no area file.
- AC11: The `sdw-project` skill shall instruct the host agent to fold specifications one by one in registry order, merge or reassign areas through the ledger, synthesize each area's current state inside agent-state markers with a `synthesized-through` line, and verify with `check`; the format reference shall document the v2 templates and precedence rules.
- AC13: The `sdw_project` test suites shall cover coarse grouping, agent prose preservation, `--force` reset, ledger reassignment, and stale-prose drift, and the full `npm test` suite shall pass.

## Architecture & stack

- Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

## Configuration

- AC10: While `constitution.enabled` is false, the system shall make `update`, `bootstrap`, and `check` exit `0` writing nothing, and writes while enabled shall remain atomic using only the Node.js standard library.
- AC5: Where the router file exceeds `constitution.splitLines` lines, the system shall move full area content into `{areasDir}/area-<area-slug>.md` subfiles and shall keep only summaries and links in the router file.

## Delivered features

| Prefix | Feature |
|---|---|
| 00089 | feat: product constitution — optional auto-maintained current-state document (sdw-project skill) |
| 00090 | fix: sdw-project constitution coarse feature areas and agent-synthesized current state |
<!-- /sdw-constitution:managed -->
