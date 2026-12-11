# Area — sdw-orch-step-artifacts-persistence
<!-- sdw-constitution:managed area:sdw-orch-step-artifacts-persistence -->
## Current state

The Spec-Driven Workflow orchestrator (`sdw-orch`) executes an 8-step pipeline: derivation, grilling/refinement, DAG generation, implementation dispatch, conformance scoring, delivery commit, code review, and PR preparation. Today, the meaningful intermediate outputs of steps 2, 3, and 5 are effectively transient: the refinement result (the effective spec content after decision-gap resolution) exists only in memory during the run, while the DAG plan and the conformance score report are persisted only as JSON fragments inside `.sdw/state/{runId}.state.json`, which is machine-oriented and hard to inspect. After a run, operators cannot determine or check what the grilling/refinement derived from the spec, which tasks the DAG produced, or how a conformance score was justified.

This specification introduces per-step artifact persistence for the three human-auditable steps:

1. **Step 2 (grilling/refinement) — refinement result artifact:** a Markdown file documenting the decision gaps detected, the resolution applied per gap, the decision tree walk summary, and the refined spec content snapshot derived from the input spec.
2. **Step 3 (DAG generation) — DAG artifact:** a Markdown file documenting the complexity analysis, the full task decomposition (dependencies, covered acceptance criteria, target files), and the per-task context prompts generated for implementation dispatch.
3. **Step 5 (conformance scoring) — preliminary implementation report artifact:** a Markdown file summarizing what was done (prepared tasks, touched files) and explaining the score (verified and failing acceptance criteria, coverage, threshold, feedback).

Artifact persistence rules:

- **Directory layout:** each workflow run persists its own artifacts in its own directory, `{stateDir}/{slug}/{runId}/`, where `{stateDir}` is the resolved SDW state directory, `{slug}` is the specification slug, and `{runId}` is the orchestrator run identifier.
- **Filename convention:** `{slug}-step-{N}.md`, derived from the specification slug including its 5-digit numeric prefix (e.g. `00014-sdw-orch-step-artifacts-persistence-step-2.md`).
- **State linkage:** when an artifact file is written, the run state file is updated to record the run artifact directory and the artifact path for the corresponding step, so artifacts remain discoverable from state.
- **Scope:** only steps 2, 3, and 5 emit artifacts. Step 1 is excluded because its input and output already exist as the specification file; steps 4, 6, 7, and 8 remain unchanged in this iteration.

### Design Intent

Make execution auditable without altering pipeline control flow or step semantics. Artifacts are evidence written as a deterministic side effect of steps 2, 3, and 5, rendered from the exact data those steps already compute (no inference, no re-computation, no additional model calls). The run state remains the machine source of truth for orchestration, while artifacts are the human view; each artifact is referenced from state so the two views cannot silently drift. Per-run directories preserve evidence across repeated executions of the same specification, and the `.sdw/state/` location keeps artifacts local and ephemeral, consistent with the existing convention that run state is never committed to product git.

## Delivered by

| Prefix | Slug |
|---|---|
| 00014 | 00014-sdw-orch-step-artifacts-persistence |
<!-- /sdw-constitution:managed -->
