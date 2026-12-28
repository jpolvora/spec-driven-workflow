# Area — sdw-config
<!-- sdw-constitution:managed area:sdw-config -->
<!-- sdw-constitution:agent-state area:sdw-config -->
<!-- synthesized-through: 251 -->
## Current state

Publish `retro.candidateMode`, `retro.candidateModel`, and `retro.candidateEffort` in both shipped `config.schema.json` copies exactly as the embedded `DEFAULT_SCHEMA` already declares them, so a workspace can materialize them through `sdw-config init`/`sync` and schema-aware validators stop rejecting a key that `sdw-retro` already reads.

- `sdw-config check` warns when the retro candidate keys are absent from a workspace config until `sync` materializes them; a config that already sets them keeps its values and exits cleanly.
- Subsequent deliveries added `includeStateArtifacts` (`00223`), `strictMode` (`00225`), removed stale `orch` role examples from reference docs (`00415`), and added a durable static guard in `tests/sdw_config.test.cjs` prohibiting unit tests from invoking `sdw_config.cjs check` against the live repository config without a temp-copy `scmProvider: "none"` override (`00510`).

## Architecture & stack

- Current stack choice: Node.js >=22.20.0; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

## Business rules

`DEFAULT_SCHEMA` in `sdw_config.cjs` is the authoritative schema; both published schema copies stay byte-identical.
`sync` adds missing defaults without overwriting explicit configured values; malformed input exits 1 without partial writes.
`llmConfig` model names are validated against the harness catalog; `current` inherits the host agent model.

## Features / behavior

- Why: Half-wired installs look finished, so routing misses surface only after sessions begin unrouted, and repeated copies of setup text can drift from the router matrix while readers stay unsure which instruction file the harness loads. Spec 00003 already endorsed a manual, user-added reference and set unprompted changes to consumer instruction files aside; spec 00026 already resolved hybrid installs through `skillsRoot`. This feature keeps that opt-in spirit and changes only the mechanism, starting with a prompted, confirmed, duplicate-checked scan and recommendation that a person can decline, while the writer path lives in companion 00157. Implementation still begins only on an explicit order.

## Data & state

Reads and writes `.sdw/config.json`, `.sdw/config.schema.json`, and `skills/sdw-config/references/config.schema.json`; `init` creates the workspace config scaffold.

## Configuration

- Legacy data: workspaces created before this fix hold a schema copy and a config without the candidate keys; after the schema copy is refreshed, `sync` adds them add-only, and a config that already sets `retro.candidateMode` keeps its value. A config carrying an unknown retro key was never rejected by `sdw-config check`, only by external schema validators.
- Producers: `DEFAULT_SCHEMA.retro` in `skills/sdw-config/scripts/sdw_config.cjs` is the authoritative schema producer; `cmdInit` writes it to `.sdw/config.schema.json`, and the two published copies are hand-maintained mirrors. `DEFAULT_CONFIG.retro` supplies runtime fallbacks only. No other producer exists.

## Interfaces

`node skills/sdw-config/scripts/sdw_config.cjs init|sync|check|autoload-plan|autoload-apply ... [--root <path>] [--json]`
`node skills/sdw-config/scripts/llm_config.cjs` resolves per-role model and effort.

## Constraints

Node.js >=22.20.0 standard library only with zero runtime npm dependencies.
Writes are atomic and confined to the project root; config schema mirrors stay synchronized.

Config reference validation is a durable product test: every fenced JSON configuration example in the `sdw-config` references is extracted and its role keys validated against the live `LLM_ROLES` list and schema copy, so a retired token such as `orch` in a reference example fails the suite; removing or renaming a role, key, or CLI token additionally requires a repository-wide retired-token sweep across `skills/`, docs, and `tests/`. The `opencode-agy` profile is a custom `profiles` entry routing roles across OpenCode and Antigravity agents under `enableMultiAgent`.

## Vocabulary

- **Config schema**: embedded `DEFAULT_SCHEMA` and its published mirrors.
- **llmConfig**: per-role model and effort configuration.
- **Autoload**: consumer instruction-file reference that loads the router skill.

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
<!-- /sdw-constitution:managed -->
