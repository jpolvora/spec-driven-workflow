# Area — sdw-spec-management
<!-- sdw-constitution:managed area:sdw-spec-management -->
## Current state

The `sdw-spec` skill is a specification lifecycle, authoring, synchronization, and formatting manager integrated directly with the `sdw-orch` orchestrator. It establishes canonical formatting standards, validates frontmatter and acceptance criteria against strict EARS syntax, and maintains a centralized specification index (`{specsDir}/index.specs.md`).

The skill provides subcommands for comprehensive specification workflows:
- `init`: Bootstraps `{specsDir}/index.specs.md` with standard tables and status definitions (`pending`, `completed`, `archived`).
- `list`: Displays registered specifications with statuses and validation health.
- `new`: Ingests free-text requirements and synthesizes well-formatted canonical specifications with autoincremented numerical prefixes (`001`, `002`, ..., `00N`).
- `import`: Imports remote tracker items from GitHub issues or Azure DevOps work items using a unified SCM provider contract and reformulates them into local canonical specifications.
- `sync`: Reconciles `index.specs.md` against on-disk specification files and orchestrator run state files in `.sdw/state/`, updating statuses and discovering untracked specifications.
- `validate`: Enforces authoring-mode validation against YAML frontmatter, section hierarchy, and EARS syntax rules.
- `archive`: Transitions completed specifications to `archived` in `index.specs.md`.

### Design Intent

Greenfield implementation for the Spec-Driven Workflow (SDW) initiative. It unifies specification formatting rules, SCM tracker importation, state file status synchronization, and lifecycle tracking from prior workflow frameworks into a streamlined, token-efficient skill that enforces deterministic formatting standards without superfluous prompt overhead.

## Delivered by

| Prefix | Slug |
|---|---|
| 00002 | 00002-sdw-spec-management |
<!-- /sdw-constitution:managed -->
