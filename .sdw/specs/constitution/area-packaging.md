# Area — packaging
<!-- sdw-constitution:managed area:packaging -->
<!-- sdw-constitution:agent-state area:packaging -->
<!-- synthesized-through: 278 -->
## Current state

`packaging` keeps SDW distributable as plain Markdown and Node.js files that install cleanly across local, consumer, and global topologies without coupling to any single harness, vendor runtime, or IDE. The canonical `skills/` tree serves as the single source of truth, and optional managed installation through the Vercel Labs `skills` CLI copies skills into consumer directories without making any package manager a runtime dependency.

Skill resolution operates deterministically across three layouts: the canonical development repository at `{projectRoot}/skills/`, project-local vendoring at `{projectRoot}/.agents/skills/`, and user-wide shared installation under `$HOME/.agents/skills/`. Explicit CLI or environment overrides (`--skills-root`, `SDW_SKILLS_ROOT`) and configured `skillsRoot` take precedence before auto-detection falls back from local directories to the executing script's enclosing directory and finally to the global directory.

In hybrid mode, skills live once globally while individual projects keep lightweight local `.sdw/` configuration and override specific skills locally when present. Neighboring skills such as `sdw-config`, `sdw-router`, and `sdw-run` consume this resolved `skillsRoot` token so cross-skill references and delegated scripts stay portable, while packaging verification checks that distributed skill trees remain complete and structurally valid.

Default public discovery exposes exactly the 20 canonical `sdw-*` skills; internal workspace skill `.agents/skills/ws-memo/SKILL.md` carries `metadata: { internal: true }` so default `npx skills` listing and installation exclude it while local harness loading and `INSTALL_INTERNAL_SKILLS=1` continue to work. The repository ships a root `LICENSE` file matching `package.json` (`ISC`), a clean single-line `package.json` `description` without `\r` characters, and populated `keywords`, and `README.md` plus `docs/index.html` document that `npx skills add jpolvora/spec-driven-workflow --all` proceeds without `--bypass-audit` while surfacing by-design Snyk/Socket audit notes for review.

## Architecture & stack

- **Binding observable contracts:** canonical `skills/` directory layout, YAML frontmatter schema, `skillsRoot` resolution precedence, consumer `.agents/skills/` layout, and packaging verification exit codes must stay observable across any rebuild.
- Current stack choice: Node.js >=22.20.0 (replaceable) with CommonJS `.cjs` scripts and standard-library APIs only (with `@opencode/cli` listed as a package dependency); an equivalent stack may replace this runtime without changing the contracts above.

## Business rules

- Skill folders under `skills/` are the canonical source of truth; consumer installs copy them into `.agents/skills/`.
- Every distributable skill carries valid YAML frontmatter (`name`, `description`, `invocation_names`) and adheres to the three-tier progressive disclosure layout.
- Resolution precedence inspects explicit CLI/environment overrides, configured `skillsRoot`, project-local canonical and consumer directories, the executing script's enclosing directory, and `$HOME/.agents/skills/` in strict order.
- When running in hybrid mode, `sdw-config init` creates local `.sdw/` defaults without mutating the global skills directory; no-force installs preserve user-edited consumer files unless `--force` is given.
- Delegated skills and helper scripts resolve through `skillsRoot` rather than hardcoded workspace paths; missing local and global directories fail with a clear error.

## Features / behavior

- Exposes the 20 canonical `sdw-*` skills under `skills/` for single-skill or full installation via `npx skills add` (without requiring `--bypass-audit`); internal `.agents/skills/ws-memo/SKILL.md` is marked `metadata: { internal: true }` and excluded from default discovery.
- Validates that distributed skill trees stay complete and consistent, failing verification with exit code `1` when required files or scripts are missing.
- Supports canonical, consumer-local, global, and hybrid skill resolution reported as `skillsRoot` and `skillsMode` by `sdw-config`.
- Generates the documentation catalog and skills-data island inside `docs/index.html` from skill frontmatter via `scripts/build-site.cjs`.
- References `sdw-router` autoloading in consumer setup docs using the resolved `skillsRoot` token.

## Data & state

- Reads `skills/`, `LICENSE`, `package.json`, `README.md`, and documentation generator inputs.
- Writes consumer `.agents/skills/` installs and generated documentation artifacts in `docs/index.html`.

## Configuration

- Uses the shared `.sdw/config.json` `skillsRoot` token and `SDW_SKILLS_ROOT` environment override; introduces no dedicated configuration keys.

## Interfaces

- `npx skills add jpolvora/spec-driven-workflow --all` installs the 20 discoverable `sdw-*` skills into consumer directories without `--bypass-audit`.
- `npx skills add jpolvora/spec-driven-workflow --list` lists the 20 canonical `sdw-*` skills and excludes internal `ws-memo`.
- `node scripts/build-site.cjs` regenerates `docs/index.html` and the embedded skills-data catalog.

## Constraints

- Zero runtime npm dependencies; packaging and verification helpers use Node.js >=22.20.0 standard-library APIs only.
- Skill artifacts remain plain Markdown and CommonJS files using portable relative or tokenized paths.
- Harness-specific directories are treated strictly as deployment targets, never as runtime requirements.

## Vocabulary

- **Consumer install**: skills copied into a consumer project's `.agents/skills/` directory.
- **Upstream root**: the canonical repository `skills/` tree.
- **Hybrid mode**: deployment pairing a shared global skills install under `$HOME/.agents/skills/` with per-project `.sdw/` configuration and optional local overrides.
- **`{skillsRoot}`**: resolved path token pointing to the active skills directory for the current invocation.

<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00006 | Packaging, Distribution, and Vercel Skills Compatibility |
| 00026 | Ensure Hybrid Mode Compatibility — Global and Local Skills Resolution |
| 00546 | Prepare skills package for clean skills.sh visibility and audit pass |
<!-- /sdw-constitution:managed -->
