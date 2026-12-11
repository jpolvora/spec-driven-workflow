# Area — sdw-spec-bugfix-type-and-router-intent
<!-- sdw-constitution:managed area:sdw-spec-bugfix-type-and-router-intent -->
## Current state

The Spec-Driven Workflow (SDW) specification lifecycle currently treats all specifications as standard feature deliverables. When a bug is discovered after the development phase (e.g. in QA, staging, or production), users and agents need a straightforward way to create a specification to fix the bug, keeping the work registered in `{specsDir}/index.specs.md` without unnecessary complexity or overengineering.

Instead of introducing complex folder hierarchies or separate workflow engines, this specification introduces a simple classification:
1. **`sdw-spec new --type=bugfix`**: Supports an optional `--type` argument in `sdw-spec new` (accepting `bugfix`, `feature`, and `task`), defaulting to `feature` when omitted.
2. **Frontmatter `type`**: Emits `type: bugfix` in the YAML frontmatter of the synthesized specification file. If omitted, existing specifications default to `feature`, ensuring 100% backward compatibility.
3. **`sdw-router` Bugfix Intent Detection**: When the user asks to create a spec to fix a bug (e.g. "create a spec to fix a bug in auth" or "draft a bugfix spec for timeout"), `sdw-router` recognizes the bugfix intent and routes to `sdw-spec new --type=bugfix`. If not specified, standard prompts route to default feature specification creation.
4. **Preserved Work & Traceability**: Keeps all bugfix specifications alongside feature specifications in `{specsDir}`, fully tracked in `{specsDir}/index.specs.md` and visible in `sdw-spec list`.

### Design Intent

Keep the workflow simple and aligned with YAGNI principles. Rather than overengineering nested folders or parallel engines, add a minimal `--type=bugfix` flag to `sdw-spec` and teach `sdw-router` to recognize bugfix specification requests automatically, defaulting to standard feature specifications when unspecified.

## Delivered by

| Prefix | Slug |
|---|---|
| 00077 | 00077-sdw-spec-bugfix-type-and-router-intent |
<!-- /sdw-constitution:managed -->
