# Area — ensure-hybrid-mode-compatiblity
<!-- sdw-constitution:managed area:ensure-hybrid-mode-compatiblity -->
## Current state

The Spec-Driven Workflow (SDW) framework is strictly agent-agnostic and harness-agnostic. SDW skills (`sdw-router`, `sdw-config`, `sdw-spec`, `sdw-orch`, `sdw-ship-pr`, `sdw-code-review`, etc.) can be deployed across three distinct installation topologies:
1. **Canonical Development Repository:** `{projectRoot}/skills/`
2. **Consumer Project-Local Vendoring:** `{projectRoot}/.agents/skills/`
3. **User-Wide Shared Installation (Hybrid Mode):** `$HOME/.agents/skills/` (shared centrally across all repositories on a developer workstation)

In **Hybrid Mode**, skills are installed once globally under `$HOME/.agents/skills/` to eliminate per-repository duplication and ease updates, while each consumer project strictly maintains its own isolated `.sdw/` configuration directory (`.sdw/config.json`, `.sdw/config.schema.json`, `.sdw/directory-structure.md`, `.sdw/specs/`, and `.sdw/state/`).

This specification establishes dynamic, deterministic path resolution for SDW skills across local and global environments. It introduces the `{skillsRoot}` path token in configuration and runtime environments, defines the deterministic discovery precedence for cross-skill references, updates `sdw-router` discovery, enhances `sdw-config check` and `sdw-config init` for hybrid workflows, and standardizes consumer `AGENTS.md` instructions for autoloading `sdw-router` without hardcoded OS paths.

### Design Intent

Eliminates the rigid assumption that SDW skills must reside in the immediate workspace working directory (`skills/` or `.agents/skills/`). By providing a lightweight, zero-dependency resolution helper that dynamically locates the active skills root, skills can execute from a shared global directory (`$HOME/.agents/skills/`) or local workspace while preserving complete configuration isolation inside each project's `.sdw/` directory.

## Delivered by

| Prefix | Slug |
|---|---|
| 00026 | 00026-ensure-hybrid-mode-compatiblity |
<!-- /sdw-constitution:managed -->
