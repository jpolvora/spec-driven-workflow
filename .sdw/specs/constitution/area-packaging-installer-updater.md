# Area — packaging-installer-updater
<!-- sdw-constitution:managed area:packaging-installer-updater -->
## Current state

The Spec-Driven Workflow (SDW) framework provides a lightweight, token-efficient methodology for specification management, project configuration, and orchestrated implementation. This specification establishes packaging verification and portable distribution for SDW skills. Distribution is optional convenience: the repository ships plain Markdown and Node.js files that any agent or harness can consume directly, while the open Vercel Labs `skills` package manager (`npx skills`) provides an additional one-command installation channel. No component may depend on a specific harness, vendor runtime, or IDE.

Distributable skills reside under `skills/<skill-name>/` with standard `SKILL.md` entrypoints and YAML frontmatter. This enables developers and AI agents to discover, install, and update individual or bundled SDW skills (`sdw-config`, `sdw-spec`, `sdw-orch`, `sdw-router`, `sdw-memory`, `sdw-rules`, `sdw-security-checks`) into portable agent customization directories (e.g., `.agents/skills/`) using `npx skills add` and `npx skills update`.

Release stability is provided by a deterministic packaging verification script plus the GitHub Actions workflows defined in spec 011 (github-actions-integration), which run test suites, validate all specifications, and verify skill structure conformance before publishing a tag.

### Design Intent

Implements the minimal packaging and distribution requirements necessary to make SDW skills installable via `npx skills`. By relying directly on the open Vercel Labs `skills` ecosystem rather than introducing custom installer machinery, the architecture avoids overengineering, eliminates unnecessary maintenance overhead, and maintains zero runtime dependencies.

## Delivered by

| Prefix | Slug |
|---|---|
| 00006 | 00006-packaging-installer-updater |
<!-- /sdw-constitution:managed -->
