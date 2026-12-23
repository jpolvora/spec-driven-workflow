# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00089-us-114-feat-product-constitution-option
- **Run ID:** run-1797008352107-00089-us-114-feat-product-cons
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-11T16:59:12.125Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Establish deterministic architectural standards, test criteria, and automated verification boundaries for feat: product constitution — optional auto-maintained current-state document (sdw-project skill).
- **Test Plan:** Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
- **Target Files:**
  - `.sdw/config.json`
  - `skills/sdw-config/references/config.schema.json`
  - `.sdw/specs/constitution.md`
  - `.sdw/specs/constitution/area-chatbots.md`
  - `references/constitution_format.md`
  - `scripts/sdw_project.cjs`

## Refined Spec Snapshot

```markdown
---
id: "114"
slug: 00089-us-114-feat-product-constitution-option
title: "feat: product constitution — optional auto-maintained current-state document (sdw-project skill)"
source: github
sourceIssue: 114
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/114
type: feature
status: draft
specDate: 2026-12-11
---

# Specification — feat: product constitution — optional auto-maintained current-state document (sdw-project skill)

## Description

## Summary

Add an **optional Product Constitution** to SDW: an auto-maintained, current-state rollup document of the product, generated from the implemented specifications and kept synchronized with every delivery. A new autoloaded skill, **`sdw-project`**, owns it. It is **off by default** and changes no behavior while disabled.

This issue is intended to be imported into this repository as a specification with `sdw-spec import --provider github --id <this-issue>`; the acceptance criteria below are written in EARS form so the imported spec validates in authoring mode.

## Motivation

Every implemented specification describes the product as of its own delivery moment. After a project accumulates ten, fifty, or a hundred specifications, no single document states what the product *currently is*: the reader must replay every specification in order, mentally superseding the behaviors later specifications changed, and then verify the result against the code.

The Product Constitution is the opposite artifact to a specification: specifications are historical, immutable and per-feature; the constitution is mutable, holistic and always current. Keeping it derived mechanically from the specifications (delivery hook, ledger, deterministic writer) avoids the classic failure mode of hand-maintained architecture documents drifting out of sync — the constitution is only ever as stale as the last delivery, and `sdw-project check` can prove it.

## User flows

- **Greenfield.** The user initializes the project from scratch, enables the constitution, and delivers specifications one by one (`00001`, `00002`, …). Each finished implementation run (`sdw-run` or `sdw-batch`) folds the delivered specification into the constitution inside the same delivery, so the document always reflects the latest delivered state.
- **Existing project.** Specifications were already implemented before the feature was enabled. `sdw-project bootstrap` loops every implemented specification in implementation order, reads each one, and writes/updates the complete constitution in one pass.

## Configuration (`.sdw/config.json`, off by default)

Nested under a `constitution` object — the `retro.*` precedent, chosen over flat keys because the feature carries sub-options (paths, split threshold) from day one:

| Key | Type | Default | Meaning |
|---|---|---|---|
| `constitution.enabled` | boolean | `false` | Master toggle. `false` or absent makes every entry point a no-op exit `0` (mirrors `changelogEnabled: false`) |
| `constitution.file` | string | `{specsDir}/constitution.md` | Router file. Supports `{projectRoot}` / `{specsDir}` tokens; must resolve inside the project root |
| `constitution.areasDir` | string | `{fileDir}/constitution` | Directory of `area-<slug>.md` subfiles, derived from the router file's directory when absent |
| `constitution.splitLines` | integer | `300` | Router line count above which area content moves to subfiles |

The originally proposed flat spellings map onto this shape with no aliases: `constitutionMode: "on"` is `constitution.enabled: true`, and `constitutionFilePath: "{specsDir}/constitution.md"` is `constitution.file`. `sdw-config init` writes the section explicitly with `enabled: false` so the feature is discoverable without being active. No environment-variable fallback — the file is the only source, following the `retro.*` precedent.

Config changes land in `skills/sdw-config/references/config.schema.json`, the `config_spec.md` §2.1 property table and §2.3 defaults baseline, plus `sdw-config check` validation.

## Constitution format (progressive disclosure)

The router file (`constitution.file`, `.sdw/specs/constitution.md` by default) is wholly managed between markers; manual edits inside managed sections may be overwritten by the next update:

```markdown
# Product Constitution — <project name from the project root folder>
<!-- sdw-constitution:managed -->
- Updated: YYYY-MM-DD · Specs folded: N · Areas: M
## Project summary
<2–5 lines: what the product is today, synthesized from the areas>
## Areas
| Area | Summary | Specs | Details |
|---|---|---|---|
| <area> | <one-line current summary> | <prefix list> | [area-<slug>.md](constitution/area-<slug>.md) |
## Implemented specs
| Order | Prefix | Slug | Title | Area |
|---|---|---|---|---|
| 1 | 00001 | 00001-... | ... | <area> |
<!-- /sdw-constitution:managed -->
```

Area subfiles (`{areasDir}/area-<slug>.md`, e.g. `.sdw/specs/constitution/area-chatbots.md`, `area-jobs-pipeline.md`):

```markdown
# Area — <name>
<!-- sdw-constitution:managed area:<slug> -->
## Current state
<synthesized description of how this area works today; behavior superseded
by later specifications is rewritten out, never appended as history>
## Delivered by
| Prefix | Slug |
<!-- /sdw-constitution:managed -->
```

Area model:

- Each implemented specification belongs to exactly one area, assigned by the synthesizing agent from the specification's domain (modules, directories and subsystems its Notes name). Area slugs are kebab-case and stable once created.
- A later specification touching an area rewrites its *Current state*; the *Delivered by* list and the router ledger retain the full history.
- `update` never renames or deletes an area; `check` reports orphan areas.
- Below `splitLines` no subfiles are created; crossing the threshold moves full area content to subfiles and keeps summaries + links in the router, links relative and resolvable.

## `sdw-project` skill

New canonical skill `skills/sdw-project/`:

- Frontmatter: `name: sdw-project`, description, `version: 0.1.0`, `invocation_names: [sdw-project, sdw-project update, sdw-project bootstrap, sdw-project check]`; SKILL.md within the ≤120-line doctor budget.
- `references/constitution_format.md` — router/area templates, ledger and ordering rules.
- `scripts/sdw_project.cjs` — deterministic Node.js-standard-library-only writer/checker: config resolution, ledger bookkeeping, marker/link validation, split moves, atomic temp-file-plus-rename writes, unchanged detection. Synthesizing area prose from specification text is host-agent work guided by the skill; the script validates structure and completeness before writing, so a malformed synthesis cannot be persisted silently. Zero runtime dependencies, per SDW product guarantees.

Subcommands:

- `update [--spec <slug>] [--root <path>] [--json]` — fold one implemented specification into its area + ledger. Without `--spec`, fold every implemented specification missing from the ledger, in registry order (incremental bootstrap). Unknown or non-implemented slug: exit `1`, write nothing.
- `bootstrap [--force] [--root <path>] [--json]` — rebuild the complete constitution by looping all implemented specifications in implementation order: `index.specs.md` row order restricted to `completed` rows, falling back to `specDate` then prefix when the registry is absent; the order is recorded in the ledger. `--force` overwrites existing managed files.
- `check [--root <path>] [--json]` — drift report: implemented specs missing from the ledger, ledger entries without a specification file, orphan/stale areas. Exit `0` when clean or disabled, `1` on drift or invalid config.

## Delivery hooks (same-PR freshness)

- **`sdw-ship-pr`** is the single hook point. Step 2 gains a `constitution` row in the `prePrBoard`: `skipped` when disabled, `pass` when updated or unchanged, recorded failure otherwise — non-blocking, mirroring the retro follow-up precedent. Step 3's dirty-worktree selection automatically includes the changed `constitution.file` and `constitution.areasDir` paths for the delivered spec, so the update lands in the delivery commit before push. Standalone `sdw-ship-pr --spec <slug>` without `--run-id` runs the same hook.
- **`sdw-run`** needs no new step: Step 8 already delegates to `sdw-ship-pr` with `--spec`; one documentation line records that shipping includes the constitution hook.
- **`sdw-batch`** needs no change at all: every item is a delegated `sdw-run`, so the hook fires per item.
- **Manual deliveries** outside the pipeline are covered by the `sdw-rules` entry below.

## Router and rules wiring

- `sdw-router` routing matrix gains a row: constitution / current-state document / project rollup intents → `sdw-project` (autoloaded like every other SDW skill; discovery by `sdw-router scan` and `sdw-doctor` is automatic once the directory exists — verify with a discovery test).
- `sdw-rules` core directives gain the entry: *when `constitution.enabled` is true, after delivering a specification (sdw-run Step 8, an sdw-batch item, or sdw-ship-pr) update the constitution through `sdw-project` before declaring delivery complete; when disabled, do nothing.*

## Out of scope

| Feature | Reason |
|---|---|
| Deriving the constitution from code diffs or git history | Specifications are the declared source of truth (AC8); code-only changes without a specification intentionally stay absent |
| Separate constitution-only commits or PRs after merge | The same-PR delivery hook (AC10) was chosen so the constitution never lags a delivery |
| Publishing the constitution to a documentation site or external service | The constitution is a repository document; rendering beyond relative Markdown links is out of scope |
| Script-side LLM/API synthesis calls | Synthesis is host-agent work per the skill contract; the deterministic script owns structure only, so no API keys or new dependencies enter the workflow |
| Rewriting, merging or retiring the historical specifications | Specifications stay immutable history; the constitution supersedes them only as a reading surface |
| Enabling the constitution by default | Opt-in (`enabled: false`) is a product requirement of this feature |

## Decisions already taken

- **Config shape:** nested `constitution.*` (not flat `constitutionMode`/`constitutionFilePath`); mirrors `retro.*`.
- **Update timing:** inside the delivery, same PR, via the `sdw-ship-pr` pre-PR gate — never a post-merge follow-up commit.
- **Skill name/shape:** new autoloaded `sdw-project` skill with `update`/`bootstrap`/`check`, routed by `sdw-router`, rule added to `sdw-rules`.
- **Source of truth:** implemented specifications only, in `index.specs.md` registry order; drift is detected ledger-vs-registry, not prose-vs-code.
- **Split threshold:** router splits at 300 lines by default, configurable.
- **Failure policy:** record and continue shipping; `check` surfaces drift afterwards.
- **Safety:** `sdw-spec` scans root files matching `/^(\d{5})-.*\.md$/`, so `constitution.md` and the `constitution/` subdir are never mistaken for specifications (include a regression test); draft/abandoned/pending specs never fold; paths stay inside the project root; writes are atomic.

## Implementation sequencing

1. Config schema + `sdw-config` docs/`check`, `sdw-project` skill skeleton and deterministic script, with fixture tests (disabled no-op, bootstrap order, split threshold, idempotent `skipped: unchanged`, drift exits).
2. `sdw-ship-pr` pre-PR board row and Step 3 dirty-selection inclusion; `sdw-run` Step 8 documentation line.
3. `sdw-router` matrix row, `sdw-rules` directive, doctor/scan discovery verification.

Prior-art sweep: no existing constitution feature in this repository (`grep -ri constitution skills/ .sdw/` is empty); closest precedents are `retro.*` (nested optional section, non-blocking recorded failures), `changelogEnabled`/`changelogFile` (disabled no-op exit `0`, path-inside-root rule, duplicate-block skip) and the atomic temp-file-plus-rename write used by config saves.


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for feat: product constitution — optional auto-maintained current-state document (sdw-project skill).

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall resolve the constitution configuration from `.sdw/config.json` `constitution.enabled` (default `false`), `constitution.file` (default `{specsDir}/constitution.md`), `constitution.areasDir` (default `{fileDir}/constitution`) and `constitution.splitLines` (default `300`) when those keys are absent.
- AC2: While `constitution.enabled` is `false`, the system shall make `sdw-project update`, `sdw-project bootstrap` and the delivery hook exit `0` writing no constitution file.
- AC3: If `constitution.enabled` is not a boolean or `constitution.file` or `constitution.areasDir` resolves outside the project root, then the system shall fail validation in `sdw-config check` naming the invalid key.
- AC4: The system shall maintain the constitution router file with a managed header, a project summary, an area index linking each area subfile, and an implemented-spec ledger recording prefix, slug and processing order for every folded specification.
- AC5: Where the router file exceeds `constitution.splitLines` lines, the system shall move full area content into `{areasDir}/area-<area-slug>.md` subfiles and shall keep only summaries and links in the router file.
- AC6: When `sdw-project update --spec <slug>` runs for an implemented specification, the system shall fold that specification's delivered behavior into its area section and ledger entry without altering unrelated areas.
- AC7: When `sdw-project bootstrap` runs, the system shall process every implemented specification in registry order and shall produce the complete constitution from those specifications alone.
- AC8: The system shall derive constitution content only from implemented specification files and shall not describe any feature that no implemented specification delivered.
- AC9: If an update or bootstrap produces content identical to the files on disk, then the system shall write nothing and report `skipped: unchanged`.
- AC10: When `sdw-ship-pr` prepares a delivery for a specification while the constitution is enabled, the system shall run `sdw-project update --spec <slug>` in the pre-PR gates and shall include the changed constitution files in the delivery commit before push.
- AC11: When `sdw-batch` delivers a specification through its delegated `sdw-run`, the system shall update the constitution through the same delivery hook with no batch-specific constitution logic.
- AC12: When `sdw-project check` runs while the constitution is enabled, the system shall report implemented specifications missing from the ledger, ledger entries without a specification file and stale areas, and shall exit `1` when any drift is found.
- AC13: The system shall provide the autoloaded `sdw-project` skill routed by `sdw-router` for constitution intents and shall record in `sdw-rules` the rule to update the constitution after delivering a specification when the constitution is enabled.
- AC14: If the constitution update fails during delivery, then the system shall record the failure in the delivery report and shall continue the delivery so a later `sdw-project check` reports the drift.
- AC15: The system shall write constitution files atomically using only the Node.js standard library.

## Notes

- Imported from github as item #114.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00089-us-114-feat-product-constitution-option |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |


| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Deterministic command execution logs and structured console progress reports.
- Non-zero exit codes returned upon validation or verification failures.

### Negative & Failing Test Scenarios

- Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
```
