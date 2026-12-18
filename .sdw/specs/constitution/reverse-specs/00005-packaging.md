---
id: "00005"
slug: "00005-packaging"
title: "packaging reverse specification"
source: "local"
status: "draft"
specDate: "2026-12-18"
type: "feature"
---
# packaging reverse specification

`packaging` keeps SDW distributable as plain Markdown and Node.js files, installable
through several topologies without dependence on any single harness, vendor runtime, or
IDE.

- The repository ships skills as portable files that any agent or harness can consume
directly; distribution is an optional convenience channel, never a runtime dependency.
- The Vercel Labs `skills` package manager provides an additional one-command
installation channel for consumers who prefer managed installation.
- Skill resolution covers three topologies: the canonical development repository at
`{projectRoot}/skills/`, consumer project-local vendoring at
`{projectRoot}/.agents/skills/`, and user-wide shared installation under
`$HOME/.agents/skills/`.
- In hybrid mode, skills are installed once globally and resolved across repositories on
the workstation, with project-local copies taking priority where both exist.
- Packaging verification checks that distributed skill trees stay complete and
consistent, including per-skill evaluation files validated by the packaging gate.
- No component depends on a specific harness or vendor runtime: installers and resolvers
treat harness-specific locations as deployment facts, not product requirements.

Goal: `packaging` keeps SDW distributable as plain Markdown and Node.js files, installable

Why: The Product Constitution records the current behavior of packaging.

User-visible change: `packaging` keeps SDW distributable as plain Markdown and Node.js files, installable

Scope: Current-state behavior recorded in the Product Constitution for packaging.

Out of scope: Superseded behavior, history, and implementation details not recorded in the Product Constitution.

Human-owned decisions: The Product Constitution for packaging is the current-state source of truth.

## Implementation Plan

Provenance: experimentally generated from the Product Constitution.

### Design Intent

Establish a self-contained current-state specification for packaging that a builder can use without the original material.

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

- The system shall organize all distributable skills under `skills/` with standard YAML frontmatter compatible with the `npx skills` package manager.
- When `npx skills add` is executed against the repository, the system shall expose discoverable skills for installation into agent customization directories.
- Where an explicit skill name is specified via the skill flag during `npx skills add`, the system shall install only the targeted skill folder.
- The system shall provide a deterministic packaging verification script using Node.js standard library modules without external runtime dependencies.
- When the packaging script executes with the verify flag, the system shall validate that all skills adhere to the three-tier architecture guidelines.
- If a required skill file or script is missing during packaging verification, then the system shall abort verification with an exit code of one.
- Where release or review workflows execute, the system shall defer all workflow definitions to spec 011 (github-actions-integration).
- The system shall support a {skillsRoot} token in.sdw/config.json and runtime path resolution that resolves to the active skills installation directory.
- When resolving the skills root directory, the system shall inspect explicit CLI or environment overrides, project-local canonical and consumer skills directories, the enclosing directory of the executing script, and the global user directory in strict order.
- While executing within a project lacking local skills, the system shall resolve cross-skill references to the global user skills root in $HOME/.agents/skills.
- When sdw-config init executes in a project under hybrid mode, the system shall generate local.sdw configuration defaults without polluting the global skills directory.
- When sdw-config check executes, the system shall validate and report the resolved skills root path and active deployment mode.
- When sdw-router scans available skills, the system shall discover skills across project canonical, project-local consumer, and global user skills directories.
- When generating consumer project configuration and documentation, the system shall reference sdw-router autoloading using the resolved skillsRoot token.
- If neither local nor global skills directories exist on disk, then the system shall abort execution with an error indicating missing skills.
- When sdw-orch invokes helper scripts or delegated skills, the system shall locate target scripts via the resolved skills root rather than hardcoded workspace paths.

### Architecture & stack

- Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

### Business rules

- Skill folders under `skills/` are the canonical source; consumer installations copy them into `.agents/skills/`. Every skill keeps valid YAML frontmatter (`name`, `description`, `invocation_names`) and passes packaging validation. No-force installs preserve user-edited consumer files; only explicit `--force` overwrites them.

### Features / behavior

- Publishes distributable skills under `skills/` and consumer installation layout under `.agents/skills/`. Generates the documentation catalog and skills-data island into `docs/index.html` from skill frontmatter. Supports local, global, and hybrid skill resolution.

### Data & state

- Reads `skills/`, `package.json`, and generator inputs; writes consumer `.agents/skills/` installs and generated documentation artifacts.

### Configuration

- Uses shared `.sdw/config.json` `skillsRoot` resolution; the area declares no dedicated configuration keys.

### Interfaces

- `npx skills add jpolvora/spec-driven-workflow -y` installs skills into consumer directories. `node scripts/build-site.cjs` regenerates `docs/index.html` and the site catalog.

### Constraints

- Node.js >=22.20.0 <23 and standard-library-only packaging scripts; no runtime npm dependencies. Skill files remain plain Markdown and CommonJS files with portable relative paths.

### Vocabulary

- **Consumer install**: skills copied into a consumer project `.agents/skills/`.
- **Upstream root**: the canonical repository `skills/` tree.
- **Hybrid mode**: canonical repo skills combined with global installed skills.

### Acceptance Criteria

- AC1: The system shall organize all distributable skills under `skills/` with standard YAML frontmatter compatible with the `npx skills` package manager.
- AC2: When `npx skills add` is executed against the repository, the system shall expose discoverable skills for installation into agent customization directories.
- AC3: Where an explicit skill name is specified via the skill flag during `npx skills add`, the system shall install only the targeted skill folder.
- AC4: The system shall provide a deterministic packaging verification script using Node.js standard library modules without external runtime dependencies.
- AC5: When the packaging script executes with the verify flag, the system shall validate that all skills adhere to the three-tier architecture guidelines.
- AC6: If a required skill file or script is missing during packaging verification, then the system shall abort verification with an exit code of one.
- AC7: Where release or review workflows execute, the system shall defer all workflow definitions to spec 011 (github-actions-integration).
- AC8: The system shall support a {skillsRoot} token in.sdw/config.json and runtime path resolution that resolves to the active skills installation directory.
- AC9: When resolving the skills root directory, the system shall inspect explicit CLI or environment overrides, project-local canonical and consumer skills directories, the enclosing directory of the executing script, and the global user directory in strict order.
- AC10: While executing within a project lacking local skills, the system shall resolve cross-skill references to the global user skills root in $HOME/.agents/skills.
- AC11: When sdw-config init executes in a project under hybrid mode, the system shall generate local.sdw configuration defaults without polluting the global skills directory.
- AC12: When sdw-config check executes, the system shall validate and report the resolved skills root path and active deployment mode.
- AC13: When sdw-router scans available skills, the system shall discover skills across project canonical, project-local consumer, and global user skills directories.
- AC14: When generating consumer project configuration and documentation, the system shall reference sdw-router autoloading using the resolved skillsRoot token.
- AC15: If neither local nor global skills directories exist on disk, then the system shall abort execution with an error indicating missing skills.
- AC16: When sdw-orch invokes helper scripts or delegated skills, the system shall locate target scripts via the resolved skills root rather than hardcoded workspace paths.
- AC17: The packaging system shall skill folders under `skills/` are the canonical source; consumer installations copy them into `.agents/skills/`. Every skill keeps valid YAML frontmatter (`name`, `description`, `invocation_names`) and passes packaging validation. No-force installs preserve user-edited consumer files; only explicit `--force` overwrites them.
- AC18: The packaging system shall publishes distributable skills under `skills/` and consumer installation layout under `.agents/skills/`. Generates the documentation catalog and skills-data island into `docs/index.html` from skill frontmatter. Supports local, global, and hybrid skill resolution.
- AC19: The packaging system shall reads `skills/`, `package.json`, and generator inputs; writes consumer `.agents/skills/` installs and generated documentation artifacts.
- AC20: The packaging system shall uses shared `.sdw/config.json` `skillsRoot` resolution; the area declares no dedicated configuration keys.
- AC21: The packaging system shall `npx skills add jpolvora/spec-driven-workflow -y` installs skills into consumer directories. `node scripts/build-site.cjs` regenerates `docs/index.html` and the site catalog.
- AC22: The packaging system shall node.js >=22.20.0 <23 and standard-library-only packaging scripts; no runtime npm dependencies. Skill files remain plain Markdown and CommonJS files with portable relative paths.
- AC23: The packaging system shall consumer install: skills copied into a consumer project `.agents/skills/`.
- AC24: The packaging system shall upstream root: the canonical repository `skills/` tree.
- AC25: The packaging system shall hybrid mode: canonical repo skills combined with global installed skills.
- AC26: The packaging system shall current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- AC27: The packaging system shall binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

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
