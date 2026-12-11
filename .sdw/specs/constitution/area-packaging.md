# Area — packaging
<!-- sdw-constitution:managed area:packaging -->
## Current state

<!-- sdw-constitution:agent-state area:packaging -->
<!-- synthesized-through: 17 -->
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
<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00006 | Packaging, Distribution, and Vercel Skills Compatibility |
| 00026 | Ensure Hybrid Mode Compatibility — Global and Local Skills Resolution |
<!-- /sdw-constitution:managed -->
