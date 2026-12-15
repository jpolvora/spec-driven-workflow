# Area — sdw-config
<!-- sdw-constitution:managed area:sdw-config -->
## Current state

Publish `retro.candidateMode`, `retro.candidateModel`, and `retro.candidateEffort` in both shipped `config.schema.json` copies exactly as the embedded `DEFAULT_SCHEMA` already declares them, so a workspace can materialize them through `sdw-config init`/`sync` and schema-aware validators stop rejecting a key that `sdw-retro` already reads.

## Acceptance criteria

- Init in a project whose candidate already references `sdw-router`: expect the optional autoload hint omitted and no instruction file touched.
- AC2: When `autoload-plan` runs, the system shall report the resolved skills root and mode, the topology-rendered snippet, and per-candidate existence plus `alreadyConfigured` state without writing any file.
- AC3: If any candidate contains an `sdw-autoload` marker block or a semantic `sdw-router/SKILL.md` or `sdw-rules/SKILL.md` reference, then the system shall report that file as already configured through `autoload-plan` and the skill shall not propose writing another block.
- AC4: While the `sdw-config` skill runs its autoload step, the system shall present ranked placement options with evidence-based reasons and a recommendation and shall write nothing before explicit user confirmation of file and position.
- Producers: `sdw-config init` produces no instruction file write; `autoload-plan` is read-only and produces no writes; the canonical snippet store under `skills/sdw-config/` is rendered by code for the plan; humans produce semantic (non-marker) references and hand-written rules, which are never rewritten by SDW. The marker-block producer (`autoload-apply`) belongs to companion 00157.
- Consumers: consumer harnesses loading the instruction file at session start (via the router reference); `autoload-plan` duplicate detection (`marker` | `semantic` | `none` with line numbers); the `sdw-config` skill placement step; the post-apply verify step (plan marker-once result, `sdw-router doctor`, one `route` probe). Check and doctor consumers belong to companion 00155.
- Ordering keys: candidate ranking depends on existence (existing beats to-be-created), demonstrable current-harness evidence in repo (`.claude/` config, `.cursor/` rules dir, harness config files beat generic candidates), and root-vs-nested position (root `AGENTS.md` beats nested variants); recommended insertion position is after the first H1 (or top when no H1) for clean files. No timestamp or mtime ordering is used.
- Legacy data: pre-existing semantic references with no marker (including this repo's `AGENTS.md` section 5-6 shape and manual snippets placed per spec 00003 / `consumer_agents_setup.md`) are detected and reported read-only as already configured, never auto-edited; existing clean files are left untouched by plan and init.
- Multi-attempt and failure-after-success sequences: `autoload-plan` writes nothing on any attempt; `init` writes no instruction file on any attempt; confirmation never transfers across files or positions, and a changed mind re-runs placement. Skip zero-write, apply insertion, and rerun idempotence sequences belong to companion 00157; refusal sequences belong to companion 00155.
- Edge cases: already-configured semantic text is report-only; duplicate references across files warn and recommend one primary; no candidate present suggests root `AGENTS.md` or the user-named harness file; conflicting `AGENTS.md`/`CLAUDE.md` recommends the current-harness match and notes the other as a manual mirror; monorepo roots are governed by the `--root` value; a missing snippet template fails closed rather than rendering an empty block.
- Plan on a file with semantic references only: expect that file reported as `semantic` (not proposed for a second block), with fixture contents and mtimes unchanged; refusal behavior belongs to companion 00155.
- Plan JSON shape instability across runs: expect a stable reported shape (`skillsRoot`, `skillsMode`, snippet, per-candidate fields) so the skill step can consume it deterministically.
- Plan run on any candidate set: expect zero writes, verified by unchanged fixture contents and mtimes.
- Missing snippet template: expect the plan to fail closed with a non-zero error instead of rendering an empty or partial block.
- AC1: The sdw-config system shall define `retro.candidateMode` (string enum `subagent|command|none`, default `none`), `retro.candidateModel` (string or null, default null), and `retro.candidateEffort` (string or null, enum `low|medium|high|null`, default null) in both `.sdw/config.schema.json` and `skills/sdw-config/references/config.schema.json`, keeping the two copies byte-identical.
- AC2: When `retro.candidateMode` is set in `.sdw/config.json`, the `sdw-config check` command shall pass with no schema-validation error naming that key.
- AC3: When `sdw-config sync` runs against a workspace config that lacks the three candidate keys, the system shall add them with their schema defaults while preserving every existing configured value.
- AC4: When the test suite runs on Node 22, the system shall pass `tests/sdw_config_defaults.test.cjs`, `tests/sdw_retro_autonomous_candidates.test.cjs`, and the full `npm test` suite.
- Producers: `DEFAULT_SCHEMA.retro` in `skills/sdw-config/scripts/sdw_config.cjs` is the authoritative schema producer; `cmdInit` writes it to `.sdw/config.schema.json`, and the two published copies are hand-maintained mirrors. `DEFAULT_CONFIG.retro` supplies runtime fallbacks only. No other producer exists.
- Consumers: `runRetro` in `skills/sdw-retro/scripts/retro.cjs` consumes `retro.candidateMode`; `config_defaults.cjs` (`collectDefaults`, `fillDefaults`) consumes the schema for init, sync, and the check warning; JSON Schema consumers (editors, external validators) consume both copies; the parity tests consume both copies.
- Ordering keys: n/a because schema properties are addressed by name and defaults are collected by object traversal; no timestamp, mtime, or sequence field selects anything.
- Legacy data: workspaces created before this fix hold a schema copy and a config without the candidate keys; after the schema copy is refreshed, `sync` adds them add-only, and a config that already sets `retro.candidateMode` keeps its value. A config carrying an unknown retro key was never rejected by `sdw-config check`, only by external schema validators.
- Multi-attempt and failure-after-success: `sync` is idempotent (a second run adds nothing and rewrites nothing); it parses config and schema before writing, so a malformed input exits 1 with no partial write. A one-copy edit is a failure state caught by the byte-identity tests, never a silent partial publish.
- Filled or n/a: every topic above is filled; none is n/a except ordering keys.
- Only one schema copy is updated: expect the byte-identity tests (`tests/sdw_effort_xhigh_max_default.test.cjs` AC3, `tests/sdw_fault_injection_governance.test.cjs` 00116 AC8) to fail rather than shipping mismatched copies.
- A key is mirrored with the wrong enum or default: expect the new `tests/sdw_config.test.cjs` assertion to fail naming the key.
- `retro.candidateMode: "command"` already in config: expect `sync` to preserve `"command"`, not overwrite it with `"none"`.
- `retro.candidateMode: "bogus"`: expect JSON Schema consumers to reject the enum value, while `sdw-config check` still passes because `validateConfigSchema` has no retro branch (out of scope, stated above).
- Malformed `.sdw/config.schema.json`: expect `sync` to exit 1 with an invalid-JSON error and leave `.sdw/config.json` unchanged.

## Architecture & stack

- Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

## Features / behavior

- Why: Half-wired installs look finished, so routing misses surface only after sessions begin unrouted, and repeated copies of setup text can drift from the router matrix while readers stay unsure which instruction file the harness loads. Spec 00003 already endorsed a manual, user-added reference and set unprompted changes to consumer instruction files aside; spec 00026 already resolved hybrid installs through `skillsRoot`. This feature keeps that opt-in spirit and changes only the mechanism, starting with a prompted, confirmed, duplicate-checked scan and recommendation that a person can decline, while the writer path lives in companion 00157. Implementation still begins only on an explicit order.

## Configuration

- Legacy data: workspaces created before this fix hold a schema copy and a config without the candidate keys; after the schema copy is refreshed, `sync` adds them add-only, and a config that already sets `retro.candidateMode` keeps its value. A config carrying an unknown retro key was never rejected by `sdw-config check`, only by external schema validators.
- Producers: `DEFAULT_SCHEMA.retro` in `skills/sdw-config/scripts/sdw_config.cjs` is the authoritative schema producer; `cmdInit` writes it to `.sdw/config.schema.json`, and the two published copies are hand-maintained mirrors. `DEFAULT_CONFIG.retro` supplies runtime fallbacks only. No other producer exists.

## Delivered features

| Prefix | Feature |
|---|---|
| 00156 | sdw-config init hint and autoload-plan ranked placement with already-configured detection (split 00154-a of issue 215) |
| 00165 | fix(sdw-config): publish retro.candidateMode/Model/Effort in both config.schema.json copies to match DEFAULT_SCHEMA and sdw-retro consumer |
<!-- /sdw-constitution:managed -->
