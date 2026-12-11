# Area — sdw-orch-multi-spec-batch
<!-- sdw-constitution:managed area:sdw-orch-multi-spec-batch -->
## Current state

The `sdw-orch` orchestrator coordinates the implementation of specifications from derivation through pull request preparation. This specification introduces multi-specification batch execution, enabling users and agents to enqueue and execute multiple specifications sequentially via a single unified command (e.g. `sdw-orch run spec1.md spec2.md spec3.md`).

To preserve subagent context isolation and prevent conversational or syntactic pollution across tasks, each specification in the queue executes in an isolated child run context with its own independent state file (`.sdw/state/{runId}.state.json`). 

A dedicated Tier 3 batch runner module manages queue orchestration through a lightweight manifest (`.sdw/state/batch-{batchId}.json`). The batch engine coordinates pre-flight validation, sequential execution, failure recovery policies (`--continue-on-error` vs. default halt-on-error), automatic index synchronization via `sdw-spec sync`, and batch resumption.

Furthermore, multi-specification batch execution operates in mandatory unattended mode: the orchestrator runs continuously through every specification from first to last without halting between specifications for conversational check-ins or user confirmation, auto-resolving grilling and refinement decision gaps with recommended defaults.

### Design Intent

Extends the single-specification `sdw-orch` orchestrator with multi-specification queueing capabilities without bloating the Tier 1 agent context window. By maintaining strict subagent context fencing per specification and encapsulating queue state logic in a dedicated Tier 3 batch runner module, the architecture achieves optimal token efficiency, ergonomic CLI invocations, and deterministic batch recovery.

## Delivered by

| Prefix | Slug |
|---|---|
| 00005 | 00005-sdw-orch-multi-spec-batch |
<!-- /sdw-constitution:managed -->
