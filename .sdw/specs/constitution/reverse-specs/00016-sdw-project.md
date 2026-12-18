---
id: "00016"
slug: "00016-sdw-project"
title: "sdw-project reverse specification"
source: "local"
status: "draft"
specDate: "2026-12-18"
type: "feature"
---
# sdw-project reverse specification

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
- Experimental `reverse-specs` converts the bundle alone into one specification per
area (project architecture first) under `{areasDir}/reverse-specs`, validated in
staging before any swap; generated plan steps are builder-scoped and carry no
area-name tokens, so prohibition-bearing Area 1 prose (for example a
coordination-only area) survives as an acceptance target instead of colliding
with the authoring validator's Area 1/Area 2 conflict detector, which stays
unchanged for hand-authored specifications.

Goal: `sdw-project` maintains the optional Product Constitution: a mutable, always-current

Why: The Product Constitution records the current behavior of sdw-project.

User-visible change: `sdw-project` maintains the optional Product Constitution: a mutable, always-current

Scope: Current-state behavior recorded in the Product Constitution for sdw-project.

Out of scope: Superseded behavior, history, and implementation details not recorded in the Product Constitution.

Human-owned decisions: The Product Constitution for sdw-project is the current-state source of truth.

## Implementation Plan

Provenance: experimentally generated from the Product Constitution.

### Design Intent

Establish a self-contained current-state specification for sdw-project that a builder can use without the original material.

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

- The system shall resolve the constitution configuration from `.sdw/config.json` `constitution.enabled` (default `false`), `constitution.file` (default `{specsDir}/constitution.md`), `constitution.areasDir` (default `{fileDir}/constitution`) and `constitution.splitLines` (default `300`) when those keys are absent.
- While `constitution.enabled` is `false`, the system shall make `sdw-project update`, `sdw-project bootstrap` and the delivery hook exit `0` writing no constitution file.
- If `constitution.enabled` is not a boolean or `constitution.file` or `constitution.areasDir` resolves outside the project root, then the system shall fail validation in `sdw-config check` naming the invalid key.
- The system shall maintain the constitution router file with a managed header, a project summary, an area index linking each area subfile, and an implemented-spec ledger recording prefix, slug and processing order for every folded specification.
- Where the router file exceeds `constitution.splitLines` lines, the system shall move full area content into `{areasDir}/area-<area-slug>.md` subfiles and shall keep only summaries and links in the router file.
- When `sdw-project update --spec <slug>` runs for an implemented specification, the system shall fold that specification's delivered behavior into its area section and ledger entry without altering unrelated areas.
- When bootstrap runs in this repository after this fix, the system shall produce at most 16 area subfiles for the 58 currently implemented specifications, prune the superseded one-file-per-spec area files, and pass `check` with exit `0`.
- The system shall derive constitution content only from implemented specification files and shall not describe any feature that no implemented specification delivered.
- If an update or bootstrap produces content identical to the files on disk, then the system shall write nothing and report `skipped: unchanged`.
- When `sdw-ship-pr` prepares a delivery for a specification while the constitution is enabled, the system shall run `sdw-project update --spec <slug>` in the pre-PR gates and shall include the changed constitution files in the delivery commit before push.
- When `sdw-batch` delivers a specification through its delegated `sdw-run`, the system shall update the constitution through the same delivery hook with no batch-specific constitution logic.
- When `sdw-project check` runs while the constitution is enabled, the system shall report implemented specifications missing from the ledger, ledger entries without a specification file and stale areas, and shall exit `1` when any drift is found.
- The system shall provide the autoloaded `sdw-project` skill routed by `sdw-router` for constitution intents and shall record in `sdw-rules` the rule to update the constitution after delivering a specification when the constitution is enabled.
- If the constitution update fails during delivery, then the system shall record the failure in the delivery report and shall continue the delivery so a later `sdw-project check` reports the drift.
- While `constitution.enabled` is false, the system shall make `update`, `bootstrap`, and `check` exit `0` writing nothing, and writes while enabled shall remain atomic using only the Node.js standard library.
- The system shall assign each implemented specification to exactly one coarse area by precedence: existing ledger assignment, then `- Area:` hint, then subsystem directory, then `sdw-*` token alias resolution over slug and title, then ordered keyword families, then `general`; the slug suffix shall never be used as an area.
- When multiple implemented specifications share a detected subsystem, the system shall fold them into a single area section or subfile, so the number of area files is strictly smaller than the number of implemented specifications for token-sharing fixture sets.
- When an area file or inline router section contains an agent-state block, the system shall preserve that prose verbatim across `update` and non-force `bootstrap` regeneration, and shall regenerate unmarked draft prose from the newest specification in the area.
- When `bootstrap --force` runs, the system shall discard agent-state prose and ledger assignments and regenerate the purely mechanical draft constitution.
- When a ledger `Area` cell is edited to a different coarse area, the system shall honor that assignment on the next `update` or `bootstrap` without modifying the specification file.
- The system shall serialize each area as a *Current state* section followed by a *Delivered features* table of prefix and specification title, and the router area table shall show the specification count per area while the ledger retains prefix, slug, title, processing order, and area for every folded specification.
- When no agent-state block exists for an area, the system shall derive the fallback current state from the newest specification's Summary lead text only, without emitting its full Description section verbatim.
- When `check` runs and an area's `synthesized-through` marker is lower than the highest ledger order folded into that area, the system shall report `stale area prose: <area>` and exit `1`; a missing marker or unmarked draft prose shall not be flagged.
- When `update --spec <slug>` runs unattended during delivery, the system shall fold the specification into its assigned or detected coarse area, alter no other area's prose, and delete no area file.
- The `sdw-project` skill shall instruct the host agent to fold specifications one by one in registry order, merge or reassign areas through the ledger, synthesize each area's current state inside agent-state markers with a `synthesized-through` line, and verify with `check`; the format reference shall document the v2 templates and precedence rules.
- The `sdw_project` test suites shall cover coarse grouping, agent prose preservation, `--force` reset, ledger reassignment, and stale-prose drift, and the full `npm test` suite shall pass.
- When `sdw-project init "<idea>"` runs through the guided flow in an empty directory, the system shall create the skeleton: `.sdw/config.json`, a valid `.sdw/ constitution directories, populated `.agents/skills/`, consumer `AGENTS.md`, and `PROJECT.PRD.md`.
- The generated `.sdw/config.json` shall carry `constitution.enabled: true`, produced by reusing `sdw-config init` scaffolding rather than a second config writer.
- When the guided flow runs, the host agent shall ask one decision at a time, each question carrying a recommended default, covering goal, primary users, scope in/out, stack preferences, data and integration constraints, and success criteria.
- The `sdw-project init` script shall make no LLM or API calls; all questioning and prose generation stay with the host agent.
- When the grilled answers are recorded, the system shall draft `PROJECT.PRD.md` containing goal, users, scope in/out, candidate capability areas, stack choice split into replaceable choices versus binding contracts, constraints, and open questions.
- When the PRD draft exists, the system shall present it for user review and shall break down only the approved PRD content into first specifications.
- When the first specifications are proposed from the PRD, the system shall present only drafts that pass `validate_spec.cjs --mode=authoring` and trace to a PRD section.
- The system shall implement no specification and no application code during init; first specs remain drafts awaiting an explicit `sdw-run` order.
- Init in an existing SDW project without `--force`: expect non-zero refusal naming the doctor/check path, and the existing tree byte-identical afterwards.
- If init runs with `--force` in an existing SDW project directory, then the system shall record the explicit overwrite semantics in its output.
- Multi-attempt and failure-after-success sequences: re-running init on a scaffolded project is the multi-attempt sequence and must stay idempotent, preserving user-edited PRD and `AGENTS.md` without `--force`; atomic per-file writes mean a failed run never leaves a half-written file, and a later re-run converges on the same skeleton instead of duplicating specs or registry entries. Read-only inputs (the idea argument, grilled answers) are never written back over user-edited files.
- The init script shall keep all writes inside the project root, with atomic writes, standard-library-only code, and no network access.
- When `sdw-project check` runs on the fresh skeleton, the system shall exit clean with an empty ledger and a bootstrappable constitution.
- When `sdw-rules doctor` runs on the fresh skeleton, the doctor shall pass.
- When a project-creation request reaches `sdw-router`, the router shall route it to `sdw-project init`.
- Producers: the `sdw-project init` script writes the skeleton files (`.sdw/` layout via reused `sdw-config init`, `.agents/skills/` provisioning from canonical `skills/`, consumer `AGENTS.md`, constitution directories, specs registry); the host agent writes `PROJECT.PRD.md` prose and the first spec drafts through `sdw-spec` authoring; `sdw-config` remains the sole owner of config schema defaults.
- Consumers: `sdw-project check`/`bootstrap`/`update` consume the generated config, constitution directories, and specs registry; `sdw-router scan` consumes `.agents/skills/`; `sdw-spec` consumes `.sdw/ `sdw-run` consumes a first spec draft only under a separate explicit order; the user consumes the PRD and `AGENTS.md`.
- Ordering keys: grilling sequence precedes the PRD (answers recorded first), PRD approval precedes the spec breakdown, and first-spec numbering follows the `sdw-spec` autoincrement prefix scan; constitution processing order (registry order) is n/a at init because the fresh ledger holds no implemented specs.
- Legacy data: directories scaffolded by `sdw-config init` alone (no skills, no consumer `AGENTS.md`, constitution disabled) count as existing SDW projects, so init refuses there without `--force` instead of silently upgrading them; nothing is migrated.
- Re-run init without `--force` after editing the PRD and `AGENTS.md`: expect the edits intact and no duplicated registry entries.
- Init invoked without an idea argument: expect rejection with a usage message and nothing written.
- First spec draft that fails `validate_spec.cjs --mode=authoring`: expect init to surface the failure and leave the draft unimplemented rather than presenting it as ready.

### Architecture & stack

- Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

### Business rules

- The script owns bookkeeping, layout, markers, ledger, drift checks, and reverse-specs; area prose is agent-authored. The script never parses a specification body for constitution prose or code-evidence surfaces. Non-force `bootstrap` preserves agent-state blocks and ledger `Area` assignments; `--force` resets them. `check` reports drift and advisory warnings without mutating files.

### Features / behavior

- Maintains the Product Constitution router and area files from registry metadata and agent-authored area blocks. Initializes new project skeletons and generates experimental reverse-specifications from the constitution bundle.

### Data & state

- Reads and writes `.sdw/specs/constitution.md` and `.sdw/specs/constitution/area-*.md`; writes reverse-specs under `constitution/reverse-specs/`; reads spec frontmatter and registry ledger.

### Configuration

- While `constitution.enabled` is false, the system shall make `update`, `bootstrap`, and `check` exit `0` writing nothing, and writes while enabled shall remain atomic using only the Node.js standard library.
- Where the router file exceeds `constitution.splitLines` lines, the system shall move full area content into `{areasDir}/area-<area-slug>.md` subfiles and shall keep only summaries and links in the router file.

### Interfaces

- `node skills/sdw-project/scripts/sdw_project.cjs <update|bootstrap|check|reverse-specs|init> [--root <path>] [--spec <slug>] [--force] [--strict] [--json]`

### Constraints

- Node.js >=22.20.0 <23 standard library only with zero runtime npm dependencies. Writes are atomic (temp file plus rename) and confined to the project root.

### Vocabulary

- **Constitution**: current-state rollup in `constitution.md` and area files.
- **Agent-state block**: agent-owned prose between `sdw-constitution:agent-state` markers.
- **Ledger**: implemented-specifications table carrying order, prefix, slug, title, and area.

### Acceptance Criteria

- AC1: The system shall resolve the constitution configuration from `.sdw/config.json` `constitution.enabled` (default `false`), `constitution.file` (default `{specsDir}/constitution.md`), `constitution.areasDir` (default `{fileDir}/constitution`) and `constitution.splitLines` (default `300`) when those keys are absent.
- AC2: While `constitution.enabled` is `false`, the system shall make `sdw-project update`, `sdw-project bootstrap` and the delivery hook exit `0` writing no constitution file.
- AC3: If `constitution.enabled` is not a boolean or `constitution.file` or `constitution.areasDir` resolves outside the project root, then the system shall fail validation in `sdw-config check` naming the invalid key.
- AC4: The system shall maintain the constitution router file with a managed header, a project summary, an area index linking each area subfile, and an implemented-spec ledger recording prefix, slug and processing order for every folded specification.
- AC5: Where the router file exceeds `constitution.splitLines` lines, the system shall move full area content into `{areasDir}/area-<area-slug>.md` subfiles and shall keep only summaries and links in the router file.
- AC6: When `sdw-project update --spec <slug>` runs for an implemented specification, the system shall fold that specification's delivered behavior into its area section and ledger entry without altering unrelated areas.
- AC7: When bootstrap runs in this repository after this fix, the system shall produce at most 16 area subfiles for the 58 currently implemented specifications, prune the superseded one-file-per-spec area files, and pass `check` with exit `0`.
- AC8: The system shall derive constitution content only from implemented specification files and shall not describe any feature that no implemented specification delivered.
- AC9: If an update or bootstrap produces content identical to the files on disk, then the system shall write nothing and report `skipped: unchanged`.
- AC10: When `sdw-ship-pr` prepares a delivery for a specification while the constitution is enabled, the system shall run `sdw-project update --spec <slug>` in the pre-PR gates and shall include the changed constitution files in the delivery commit before push.
- AC11: When `sdw-batch` delivers a specification through its delegated `sdw-run`, the system shall update the constitution through the same delivery hook with no batch-specific constitution logic.
- AC12: When `sdw-project check` runs while the constitution is enabled, the system shall report implemented specifications missing from the ledger, ledger entries without a specification file and stale areas, and shall exit `1` when any drift is found.
- AC13: The system shall provide the autoloaded `sdw-project` skill routed by `sdw-router` for constitution intents and shall record in `sdw-rules` the rule to update the constitution after delivering a specification when the constitution is enabled.
- AC14: If the constitution update fails during delivery, then the system shall record the failure in the delivery report and shall continue the delivery so a later `sdw-project check` reports the drift.
- AC15: While `constitution.enabled` is false, the system shall make `update`, `bootstrap`, and `check` exit `0` writing nothing, and writes while enabled shall remain atomic using only the Node.js standard library.
- AC16: The system shall assign each implemented specification to exactly one coarse area by precedence: existing ledger assignment, then `- Area:` hint, then subsystem directory, then `sdw-*` token alias resolution over slug and title, then ordered keyword families, then `general`; the slug suffix shall never be used as an area.
- AC17: When multiple implemented specifications share a detected subsystem, the system shall fold them into a single area section or subfile, so the number of area files is strictly smaller than the number of implemented specifications for token-sharing fixture sets.
- AC18: When an area file or inline router section contains an agent-state block, the system shall preserve that prose verbatim across `update` and non-force `bootstrap` regeneration, and shall regenerate unmarked draft prose from the newest specification in the area.
- AC19: When `bootstrap --force` runs, the system shall discard agent-state prose and ledger assignments and regenerate the purely mechanical draft constitution.
- AC20: When a ledger `Area` cell is edited to a different coarse area, the system shall honor that assignment on the next `update` or `bootstrap` without modifying the specification file.
- AC21: The system shall serialize each area as a *Current state* section followed by a *Delivered features* table of prefix and specification title, and the router area table shall show the specification count per area while the ledger retains prefix, slug, title, processing order, and area for every folded specification.
- AC22: When no agent-state block exists for an area, the system shall derive the fallback current state from the newest specification's Summary lead text only, without emitting its full Description section verbatim.
- AC23: When `check` runs and an area's `synthesized-through` marker is lower than the highest ledger order folded into that area, the system shall report `stale area prose: <area>` and exit `1`; a missing marker or unmarked draft prose shall not be flagged.
- AC24: When `update --spec <slug>` runs unattended during delivery, the system shall fold the specification into its assigned or detected coarse area, alter no other area's prose, and delete no area file.
- AC25: The `sdw-project` skill shall instruct the host agent to fold specifications one by one in registry order, merge or reassign areas through the ledger, synthesize each area's current state inside agent-state markers with a `synthesized-through` line, and verify with `check`; the format reference shall document the v2 templates and precedence rules.
- AC26: The `sdw_project` test suites shall cover coarse grouping, agent prose preservation, `--force` reset, ledger reassignment, and stale-prose drift, and the full `npm test` suite shall pass.
- AC27: When `sdw-project init "<idea>"` runs through the guided flow in an empty directory, the system shall create the skeleton: `.sdw/config.json`, a valid `.sdw/ constitution directories, populated `.agents/skills/`, consumer `AGENTS.md`, and `PROJECT.PRD.md`.
- AC28: The generated `.sdw/config.json` shall carry `constitution.enabled: true`, produced by reusing `sdw-config init` scaffolding rather than a second config writer.
- AC29: When the guided flow runs, the host agent shall ask one decision at a time, each question carrying a recommended default, covering goal, primary users, scope in/out, stack preferences, data and integration constraints, and success criteria.
- AC30: The `sdw-project init` script shall make no LLM or API calls; all questioning and prose generation stay with the host agent.
- AC31: When the grilled answers are recorded, the system shall draft `PROJECT.PRD.md` containing goal, users, scope in/out, candidate capability areas, stack choice split into replaceable choices versus binding contracts, constraints, and open questions.
- AC32: When the PRD draft exists, the system shall present it for user review and shall break down only the approved PRD content into first specifications.
- AC33: When the first specifications are proposed from the PRD, the system shall present only drafts that pass `validate_spec.cjs --mode=authoring` and trace to a PRD section.
- AC34: The system shall implement no specification and no application code during init; first specs remain drafts awaiting an explicit `sdw-run` order.
- AC35: The sdw-project system shall init in an existing SDW project without `--force`: expect non-zero refusal naming the doctor/check path, and the existing tree byte-identical afterwards.
- AC36: If init runs with `--force` in an existing SDW project directory, then the system shall record the explicit overwrite semantics in its output.
- AC37: The sdw-project system shall multi-attempt and failure-after-success sequences: re-running init on a scaffolded project is the multi-attempt sequence and must stay idempotent, preserving user-edited PRD and `AGENTS.md` without `--force`; atomic per-file writes mean a failed run never leaves a half-written file, and a later re-run converges on the same skeleton instead of duplicating specs or registry.
- AC38: The init script shall keep all writes inside the project root, with atomic writes, standard-library-only code, and no network access.
- AC39: When `sdw-project check` runs on the fresh skeleton, the system shall exit clean with an empty ledger and a bootstrappable constitution.
- AC40: When `sdw-rules doctor` runs on the fresh skeleton, the doctor shall pass.
- AC41: When a project-creation request reaches `sdw-router`, the router shall route it to `sdw-project init`.
- AC42: The sdw-project system shall producers: the `sdw-project init` script writes the skeleton files (`.sdw/` layout via reused `sdw-config init`, `.agents/skills/` provisioning from canonical `skills/`, consumer `AGENTS.md`, constitution directories, specs registry); the host agent writes `PROJECT.PRD.md` prose and the first spec drafts through `sdw-spec` authoring; `sdw-config` remains the sole owner of config schema defaults.
- AC43: The sdw-project system shall consumers: `sdw-project check`/`bootstrap`/`update` consume the generated config, constitution directories, and specs registry; `sdw-router scan` consumes `.agents/skills/`; `sdw-spec` consumes `.sdw/ `sdw-run` consumes a first spec draft only under a separate explicit order; the user consumes the PRD and `AGENTS.md`.
- AC44: The sdw-project system shall ordering keys: grilling sequence precedes the PRD (answers recorded first), PRD approval precedes the spec breakdown, and first-spec numbering follows the `sdw-spec` autoincrement prefix scan; constitution processing order (registry order) is n/a at init because the fresh ledger holds no implemented specs.
- AC45: The sdw-project system shall legacy data: directories scaffolded by `sdw-config init` alone (no skills, no consumer `AGENTS.md`, constitution disabled) count as existing SDW projects, so init refuses there without `--force` instead of silently upgrading them; nothing is migrated.
- AC46: The sdw-project system shall re-run init without `--force` after editing the PRD and `AGENTS.md`: expect the edits intact and no duplicated registry entries.
- AC47: The sdw-project system shall init invoked without an idea argument: expect rejection with a usage message and nothing written.
- AC48: The sdw-project system shall first spec draft that fails `validate_spec.cjs --mode=authoring`: expect init to surface the failure and leave the draft unimplemented rather than presenting it as ready.
- AC49: The sdw-project system shall the script owns bookkeeping, layout, markers, ledger, drift checks, and reverse-specs; area prose is agent-authored. The script never parses a specification body for constitution prose or code-evidence surfaces. Non-force `bootstrap` preserves agent-state blocks and ledger `Area` assignments; `--force` resets them. `check` reports drift and advisory warnings without mutating files.
- AC50: The sdw-project system shall maintains the Product Constitution router and area files from registry metadata and agent-authored area blocks. Initializes new project skeletons and generates experimental reverse-specifications from the constitution bundle.
- AC51: The sdw-project system shall reads and writes `.sdw/specs/constitution.md` and `.sdw/specs/constitution/area-*.md`; writes reverse-specs under `constitution/reverse-specs/`; reads spec frontmatter and registry ledger.
- AC52: The sdw-project system shall `node skills/sdw-project/scripts/sdw_project.cjs <update|bootstrap|check|reverse-specs|init> [--root <path>] [--spec <slug>] [--force] [--strict] [--json]`.
- AC53: The sdw-project system shall node.js >=22.20.0 <23 standard library only with zero runtime npm dependencies. Writes are atomic (temp file plus rename) and confined to the project root.
- AC54: The sdw-project system shall constitution: current-state rollup in `constitution.md` and area files.
- AC55: The sdw-project system shall agent-state block: agent-owned prose between `sdw-constitution:agent-state` markers.
- AC56: The sdw-project system shall ledger: implemented-specifications table carrying order, prefix, slug, title, and area.
- AC57: The sdw-project system shall current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- AC58: The sdw-project system shall binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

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
