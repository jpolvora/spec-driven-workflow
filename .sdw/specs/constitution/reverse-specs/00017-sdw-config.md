---
id: "00017"
slug: "00017-sdw-config"
title: "sdw-config reverse specification"
source: "local"
status: "draft"
specDate: "2026-12-18"
type: "feature"
---
# sdw-config reverse specification

Publish `retro.candidateMode`, `retro.candidateModel`, and `retro.candidateEffort` in both shipped `config.schema.json` copies exactly as the embedded `DEFAULT_SCHEMA` already declares them, so a workspace can materialize them through `sdw-config init`/`sync` and schema-aware validators stop rejecting a key that `sdw-retro` already reads.

- `sdw-config check` warns when the retro candidate keys are absent from a workspace config until `sync` materializes them; a config that already sets them keeps its values and exits cleanly.

Goal: Publish `retro.candidateMode`, `retro.candidateModel`, and `retro.candidateEffort` in both shipped `config.schema.json` copies exactly as the embedded `DEFAULT_SCHEMA` already declares them, so a workspace can materialize them through `sdw-config init`/`sync` and schema-aware validators stop rejecting a key that `sdw-retro` already reads.

Why: The Product Constitution records the current behavior of sdw-config.

User-visible change: Publish `retro.candidateMode`, `retro.candidateModel`, and `retro.candidateEffort` in both shipped `config.schema.json` copies exactly as the embedded `DEFAULT_SCHEMA` already declares them, so a workspace can materialize them through `sdw-config init`/`sync` and schema-aware validators stop rejecting a key that `sdw-retro` already reads.

Scope: Current-state behavior recorded in the Product Constitution for sdw-config.

Out of scope: Superseded behavior, history, and implementation details not recorded in the Product Constitution.

Human-owned decisions: The Product Constitution for sdw-config is the current-state source of truth.

## Implementation Plan

Provenance: experimentally generated from the Product Constitution.

### Design Intent

Establish a self-contained current-state specification for sdw-config that a builder can use without the original material.

### Steps

1. Preserve the current-state behavior recorded in this specification as the acceptance target for a builder.
   Done when: the delivered behavior matches the current-state description and acceptance criteria.
2. Have a builder produce the recorded behavior as a separate deliverable, keeping this specification's acceptance criteria satisfied.
   Done when: the acceptance criteria and negative scenarios pass.
3. Keep the generated specification authoring-valid through validation.
   Done when: `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` reports PASS.

Exact files and symbols:
- `skills/sdw-spec/scripts/validate_spec.cjs`

### Architecture & stack

- Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

### Business rules

- `DEFAULT_SCHEMA` in `sdw_config.cjs` is the authoritative schema; both published schema copies stay byte-identical. `sync` adds missing defaults without overwriting explicit configured values; malformed input exits 1 without partial writes. `llmConfig` model names are validated against the harness catalog; `current` inherits the host agent model.

### Features / behavior

- Why: Half-wired installs look finished, so routing misses surface only after sessions begin unrouted, and repeated copies of setup text can drift from the router matrix while readers stay unsure which instruction file the harness loads. Spec 00003 already endorsed a manual, user-added reference and set unprompted changes to consumer instruction files aside; spec 00026 already resolved hybrid installs through `skillsRoot`. This feature keeps that opt-in spirit and changes only the mechanism, starting with a prompted, confirmed, duplicate-checked scan and recommendation that a person can decline, while the writer path lives in companion 00157. Implementation still begins only on an explicit order.

### Data & state

- Reads and writes `.sdw/config.json`, `.sdw/config.schema.json`, and `skills/sdw-config/references/config.schema.json`; `init` creates the workspace config scaffold.

### Configuration

- Legacy data: workspaces created before this fix hold a schema copy and a config without the candidate keys; after the schema copy is refreshed, `sync` adds them add-only, and a config that already sets `retro.candidateMode` keeps its value. A config carrying an unknown retro key was never rejected by `sdw-config check`, only by external schema validators.
- Producers: `DEFAULT_SCHEMA.retro` in `skills/sdw-config/scripts/sdw_config.cjs` is the authoritative schema producer; `cmdInit` writes it to `.sdw/config.schema.json`, and the two published copies are hand-maintained mirrors. `DEFAULT_CONFIG.retro` supplies runtime fallbacks only. No other producer exists.

### Interfaces

- `node skills/sdw-config/scripts/sdw_config.cjs init|sync|check|autoload-plan|autoload-apply... [--root <path>] [--json]` `node skills/sdw-config/scripts/llm_config.cjs` resolves per-role model and effort.

### Constraints

- Node.js >=22.20.0 <23 standard library only with zero runtime npm dependencies. Writes are atomic and confined to the project root; config schema mirrors stay synchronized.

### Vocabulary

- **Config schema**: embedded `DEFAULT_SCHEMA` and its published mirrors.
- **llmConfig**: per-role model and effort configuration.
- **Autoload**: consumer instruction-file reference that loads the router skill.

### Acceptance Criteria

- AC1: The sdw-config system shall `DEFAULT_SCHEMA` in `sdw_config.cjs` is the authoritative schema; both published schema copies stay byte-identical. `sync` adds missing defaults without overwriting explicit configured values; malformed input exits 1 without partial writes. `llmConfig` model names are validated against the harness catalog; `current` inherits the host agent model.
- AC2: The sdw-config system shall why: Half-wired installs look finished, so routing misses surface only after sessions begin unrouted, and repeated copies of setup text can drift from the router matrix while readers stay unsure which instruction file the harness loads. Spec 00003 already endorsed a manual, user-added reference and set unprompted changes to consumer instruction files.
- AC3: The sdw-config system shall reads and writes `.sdw/config.json`, `.sdw/config.schema.json`, and `skills/sdw-config/references/config.schema.json`; `init` creates the workspace config scaffold.
- AC4: The sdw-config system shall legacy data: workspaces created before this fix hold a schema copy and a config without the candidate keys; after the schema copy is refreshed, `sync` adds them add-only, and a config that already sets `retro.candidateMode` keeps its value. A config carrying an unknown retro key was never rejected by `sdw-config check`, only.
- AC5: The sdw-config system shall producers: `DEFAULT_SCHEMA.retro` in `skills/sdw-config/scripts/sdw_config.cjs` is the authoritative schema producer; `cmdInit` writes it to `.sdw/config.schema.json`, and the two published copies are hand-maintained mirrors. `DEFAULT_CONFIG.retro` supplies runtime fallbacks only. No other producer exists.
- AC6: The sdw-config system shall `node skills/sdw-config/scripts/sdw_config.cjs init|sync|check|autoload-plan|autoload-apply... [--root <path>] [--json]` `node skills/sdw-config/scripts/llm_config.cjs` resolves per-role model and effort.
- AC7: The sdw-config system shall node.js >=22.20.0 <23 standard library only with zero runtime npm dependencies. Writes are atomic and confined to the project root; config schema mirrors stay synchronized.
- AC8: The sdw-config system shall config schema: embedded `DEFAULT_SCHEMA` and its published mirrors.
- AC9: The sdw-config system shall llmConfig: per-role model and effort configuration.
- AC10: The sdw-config system shall autoload: consumer instruction-file reference that loads the router skill.
- AC11: The sdw-config system shall current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- AC12: The sdw-config system shall binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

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
