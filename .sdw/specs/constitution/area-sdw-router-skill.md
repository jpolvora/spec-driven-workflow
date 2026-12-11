# Area — sdw-router-skill
<!-- sdw-constitution:managed area:sdw-router-skill -->
## Current state

The `sdw-router` skill is an always-applied, lightweight skill router designed for consumer projects and developer workspaces. It acts as the central entrypoint and traffic controller across all Spec-Driven Workflow (SDW) skills located in `skills/` (or installed under `.agents/skills/`).

Instead of loading instructions from every skill into the agent context on every interaction, `sdw-router` enforces progressive disclosure. By maintaining a minimal context footprint (Tier 1 `SKILL.md` under 120 lines), it analyzes the user's prompt or intent, matches it against a deterministic dispatch table, and routes the agent to load and execute the appropriate specialized skill (e.g., `sdw-config`, `sdw-spec`, or `sdw-orch`).

Consumer projects enable this routing mechanism by adding a reference to `sdw-router` in their project-level `AGENTS.md`.

### Design Intent

Greenfield implementation for the Spec-Driven Workflow (SDW) initiative. It replaces legacy, monolithic skill autoloading configurations from `workflow-skills` with an ultra-compact, token-efficient dispatch router that preserves context window headroom while providing deterministic discovery and routing for all workspace skills.

## Delivered by

| Prefix | Slug |
|---|---|
| 00003 | 00003-sdw-router-skill |
<!-- /sdw-constitution:managed -->
