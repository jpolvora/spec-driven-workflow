# Area — sdw-config
<!-- sdw-constitution:managed area:sdw-config -->
<!-- sdw-constitution:agent-state area:sdw-config -->
<!-- synthesized-through: 279 -->
## Current state

`sdw-config` manages the `.sdw/` workspace configuration and directory layout for consumer projects. It scaffolds new workspaces (`init`), materializes absent schema-defaulted keys without overwriting existing values (`sync`), audits configuration integrity and canonical model names (`check`), resolves path tokens into effective values (`parse`), and handles optional session-start router autoload placement through a read-only planner (`autoload-plan`) and a confirmation-gated writer (`autoload-apply`).

`DEFAULT_SCHEMA` embedded in `skills/sdw-config/scripts/sdw_config.cjs` is the authoritative schema producer, mirrored into both `.sdw/config.schema.json` and `skills/sdw-config/references/config.schema.json`. That schema carries workspace and delivery controls including `retro.candidateMode`, `retro.candidateModel`, `retro.candidateEffort`, `includeStateArtifacts`, and `strictMode`, while `DEFAULT_CONFIG` supplies runtime fallbacks. `check` warns when defaulted keys are absent until `sync` adds them additively, and validates every configured `llmConfig` and `activeProfile` model ID against the resolved catalog (`--models`, `availableModels`, or `opencode models`), treating `current` as the valid host-inheritance default.

Config integrity is reinforced by durable automated checks: JSON configuration examples in `sdw-config` reference documentation are validated against the live role list and schema so retired role tokens fail tests, and unit tests are guarded against invoking `sdw_config.cjs check` against a live repository config without a temporary `scmProvider: "none"` override. Tests exercise profile resolution via isolated temp fixtures rather than pinning operator-selected `.sdw/config.json` values, and `validateConfigSchema` reserves `opencode-agy-testing` against being set as `activeProfile`. Neighboring skills across SDW consume the resolved `skillsRoot`, `skillsMode`, `activeProfile`, and feature flags exposed by this area.

## Architecture & stack

- **Binding observable contracts:** CLI subcommands, schema-default propagation, `skillsRoot` resolution order, model-catalog validation order, `autoload-plan`/`autoload-apply` marker semantics, and exit codes must stay observable across any rebuild.
- Current stack choice: Node.js >=22.20.0 (replaceable) with CommonJS `.cjs` scripts and standard-library APIs only (with `@opencode/cli` listed as a package dependency); an equivalent stack may replace this runtime without changing the contracts above.

## Business rules

- `DEFAULT_SCHEMA` in `sdw_config.cjs` is the authoritative schema producer; both published `config.schema.json` copies remain synchronized mirrors.
- `init` never creates or modifies harness instruction files; it only prints an optional autoload hint when no candidate file already references `sdw-router`.
- `sync` adds missing schema-defaulted keys recursively without overwriting existing explicit values; `check` never writes the file, and malformed input exits `1` without partial writes.
- `autoload-apply` runs only after explicit user confirmation of the target file and insertion position, inserting after the first H1 on clean files or updating only the marker block on rerun.
- `llmConfig` model IDs are validated against the active catalog; `current` always inherits the host agent model and is never looked up in the catalog.
- `activeProfile` selects a profile from `profiles` (`default`, `opencode-cheaper`, `opencode-max`, `antigravity`, or custom keys such as `opencode-agy`); referencing an undefined profile fails `check`.

## Features / behavior

- Scaffolds `.sdw/`, `.sdw/specs/`, `config.json`, `config.schema.json`, and `directory-structure.md` via `init`. The exported `DEFAULT_DIRECTORY_STRUCTURE` template mirrors the consumer-relevant `.sdw/directory-structure.md` layout (including `faults.json`, `specs/index.specs.md`, constitution files, `verify/`, `sandbox/`, effective-mode `worktrees/` wording, and `state/` inventory entries, excluding repo-only `.sdw/harness/`), while `sdw-project` router architecture projection preserves inline code spans and filenames verbatim without weakening `reverse-specs` redaction.
- Resolves `skillsRoot` from `--skills-root`, `SDW_SKILLS_ROOT`, configured `skillsRoot`, and auto-detection across canonical, consumer, and global `$HOME/.agents/skills`, reporting `skillsRoot` and `skillsMode` in `check`/`parse` JSON.
- Performs read-only autoload discovery via `autoload-plan` (reporting `alreadyConfigured` as `marker`, `semantic`, or `none`, matching lines, duplicate warnings, and ranked placement options) and gated writes via `autoload-apply` (printing `created`, `inserted`, or `updated`).
- Exposes `retro.candidateMode`, `retro.candidateModel`, `retro.candidateEffort`, `includeStateArtifacts`, and `strictMode` in the authoritative schema and mirrors.
- Validates fenced JSON configuration examples in `sdw-config` references against the live role list and schema, rejecting retired role tokens such as `orch`.
- Guards unit tests against invoking `sdw_config.cjs check` against a live config with `scmProvider` set to `github` or `ado` without a temporary `scmProvider: "none"` override.

## Data & state

- Reads and writes `.sdw/config.json`, `.sdw/config.schema.json`, `.sdw/directory-structure.md`, and the reference mirror `skills/sdw-config/references/config.schema.json`.
- `autoload-apply` mutates only the explicitly confirmed project-relative harness instruction file.

## Configuration

- `skillsRoot`: active skills root path override.
- `activeProfile` / `profiles`: selects and defines role-model bundles (including custom entries such as `opencode-agy` under `enableMultiAgent`).
- `llmConfig` / `availableModels`: per-role model and effort overrides plus optional in-config model catalog.
- `retro.candidateMode`, `retro.candidateModel`, `retro.candidateEffort`: retrospective candidate configuration keys materialized additively by `sync`.
- `includeStateArtifacts`: controls inclusion of state artifacts in delivery commits and PRs.
- `strictMode`: enables the spec-readiness guardrail.

## Interfaces

- `node skills/sdw-config/scripts/sdw_config.cjs init [--root <path>] [--force] [--json]`
- `node skills/sdw-config/scripts/sdw_config.cjs sync [--root <path>] [--json]`
- `node skills/sdw-config/scripts/sdw_config.cjs check [--root <path>] [--models <catalogFile>] [--json]`
- `node skills/sdw-config/scripts/sdw_config.cjs parse [--root <path>] [--key <keyName>] [--json]`
- `node skills/sdw-config/scripts/sdw_config.cjs autoload-plan [--root <path>] [--json]`
- `node skills/sdw-config/scripts/sdw_config.cjs autoload-apply --file <projectRelativePath> [--root <path>] [--json]`
- `node skills/sdw-config/scripts/llm_config.cjs` resolves per-role model and effort.
- Exit code `0` indicates valid configuration or completed operation; exit code `1` indicates failed checks, missing explicit `--models` file, unknown profile, or invalid input.

## Constraints

- Zero runtime npm dependencies; implemented with Node.js >=22.20.0 standard-library APIs only.
- File writes are atomic and confined to the project root; both schema mirrors stay synchronized with `DEFAULT_SCHEMA`.
- Removing or renaming a role, config key, or CLI token requires a repository-wide retired-token sweep across `skills/`, docs, and `tests/`.

## Vocabulary

- **Config schema**: authoritative `DEFAULT_SCHEMA` in `sdw_config.cjs` and its two published `config.schema.json` mirrors.
- **`llmConfig`**: per-role model and effort configuration.
- **Autoload**: optional marker-wrapped reference in a consumer instruction file that loads `sdw-router` at session start.
- **Active profile**: named entry under `profiles` selected by `activeProfile` to supply role defaults across all 8 roles.

<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00156 | sdw-config init hint and autoload-plan ranked placement with already-configured detection (split 00154-a of issue 215) |
| 00165 | fix(sdw-config): publish retro.candidateMode/Model/Effort in both config.schema.json copies to match DEFAULT_SCHEMA and sdw-retro consumer |
| 00223 | feat(sdw-config,sdw-ship-pr,sdw-run): add includeStateArtifacts config key for delivery commits and PRs |
| 00225 | feat(sdw-config,sdw-run,sdw-spec): add strictMode spec-readiness guardrail and sdw-spec grill/refine interview mode |
| 00415 | Remove stale orch role examples from sdw-config reference docs |
| 00510 | fix(tests): Guard unit tests from calling sdw-config check against live scmProvider github/ado |
| 00145 | feat(sdw-config): optional harness autoload plan/apply for consumer instruction files (permission-gated, duplicate-checked) |
| 00154 | sdw-config optional harness autoload plan and apply core flow (split 00145-a of issue 215) |
| 00550 | test: remove hardcoded .sdw/config.json profile values from tests or add an opencode-agy-testing profile |
| 00561 | fix(sdw-config,sdw-project): sync directory-structure template and preserve code spans in constitution router generation |
<!-- /sdw-constitution:managed -->
