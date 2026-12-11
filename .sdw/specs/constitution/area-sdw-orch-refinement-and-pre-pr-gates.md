# Area — sdw-orch-refinement-and-pre-pr-gates
<!-- sdw-constitution:managed area:sdw-orch-refinement-and-pre-pr-gates -->
## Current state

The Spec-Driven Workflow (SDW) orchestrator (`sdw-orch`) coordinates end-to-end feature delivery through an 8-step pipeline. In the current implementation, Step 2 is titled "Grilling" and focuses strictly on adversarial decision-gap interrogation, while Step 3 ("DAG Generation") is forced to infer target files and task decomposition using heuristic regex patterns over the spec text. Furthermore, Step 8 ("PR Preparation & Remote Push") assumes that passing conformance scoring (Step 5) and code review (Step 7) is sufficient to create and push a Pull Request, lacking configurable build verification, comprehensive test execution, and project-specific pre-PR requirements.

This specification introduces three major enhancements to `sdw-orch` and `.sdw/config.json`:

1. **Evolution of Step 2 into "Refinement" (Grilling + Technical Planning):**
   - Step 2 is canonically renamed from `grilling` to `refinement`.
   - It formally merges adversarial gap analysis (walking decision trees for bounds, errors, concurrency, state persistence) with constructive technical planning (mapping affected files, defining architectural interfaces, and outlining test strategies).
   - Step 2 outputs a structured technical blueprint (`step[2].output = { gapsResolved: [...], blueprint: { targetFiles: [...], architecturalApproach: "...", testPlan: "..." } }`) that is directly ingested by Step 3 (`dag_planner.cjs`), eliminating heuristic guessing in DAG task construction.

2. **Configurable Pre-PR Quality Gates in Step 8 (Build Verification & Full Test Pass):**
   - Step 8 introduces opt-in verification passes before allowing delivery commit push and PR creation:
     - `requiredBuild` (boolean, default: `false`): when enabled, executes a project build command (default: `npm run build` or `buildCommand`).
     - `runAllTests` (boolean, default: `false`): when enabled, executes the full test suite (default: `npm test` or `testCommand`).
   - If both flags are `false`, these verification steps are bypassed cleanly.
   - If enabled and a build or test fails, the orchestrator triggers an automated surgical fix loop (up to a bounded iteration limit, default 3).
   - Any fix commit created during this loop must pass security secret leak checks before being committed.
   - If failures cannot be resolved within the iteration limit, the workflow halts with a non-zero exit code and persists the failure state to `.sdw/state/{runId}.state.json`, prohibiting remote push or PR assembly.

3. **Project-Specific Pre-PR Instructions & Lifecycle Hook:**
   - Supports optional project-specific pre-PR instructions and automation defined in `AGENTS.md`, workspace rules, or configured via `prePrInstructions` and `prePrCommand`.
   - Enables teams to enforce bespoke pre-submission tasks (such as semantic version bumps in `package.json`, updating changelogs, or synchronizing documentation).
   - The orchestrator validates that pre-PR requirements are satisfied before marking the specification ready for PR creation, committing any generated changes safely under secret leak inspection.

### Design Intent

Preserves high developer velocity while providing ironclad delivery guarantees. By consolidating grilling and technical planning into a unified Refinement phase, the orchestrator produces high-fidelity task inputs for subagent dispatch without adding step-count overhead. By providing configurable build, test, and pre-PR gates in Step 8, projects can enforce repository-level quality bars deterministically without hardcoding agent behavior or requiring proprietary CI services.

## Delivered by

| Prefix | Slug |
|---|---|
| 00013 | 00013-sdw-orch-refinement-and-pre-pr-gates |
<!-- /sdw-constitution:managed -->
