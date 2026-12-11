# Area — rename-sdw-implement-to-sdw-orch
<!-- sdw-constitution:managed area:rename-sdw-implement-to-sdw-orch -->
## Current state

The `sdw-implement` orchestrator skill coordinates the end-to-end execution lifecycle of specifications. While "implement" originally reflected task execution, the skill's actual scope is full-pipeline orchestration: specification derivation, grilling decision trees, DAG generation, subagent context fencing, quality conformance scoring, automated code review loops, and pull request preparation.

Renaming the skill to `sdw-orch` (short for `sdw-orchestrator`) aligns the skill's nomenclature with its architectural role. This refactoring includes directory renaming, entrypoint script renaming (`sdw_orch.cjs`), frontmatter alias support (`sdw-orch`, `sdw-orchestrator`, `orch`), and updated test suites. Per AGENTS.md rule 6 (breaking changes encouraged), the old path is removed outright: no wrapper, shim, or dual-support branch is introduced.

### Design Intent

Architectural alignment refactoring for the Spec-Driven Workflow (SDW) initiative. The term "orchestrator" clearly distinguishes top-level workflow coordination from low-level implementation subagents dispatched to write code, avoiding conceptual confusion for agents and human operators.

## Delivered by

| Prefix | Slug |
|---|---|
| 00004 | 00004-rename-sdw-implement-to-sdw-orch |
<!-- /sdw-constitution:managed -->
