# Area — fresh-context-subagent-judge
<!-- sdw-constitution:managed area:fresh-context-subagent-judge -->
## Current state

In Step 5 of the Spec-Driven Workflow orchestrator (`sdw-run`), conformance scoring evaluates whether the implemented codebase satisfies specification acceptance criteria. When an external CLI command (`scoring.judgeCommand`) is not configured, the orchestrator currently transitions to an `awaiting_judgment` pause state, leaving the evaluation to the host agent (the orchestrator itself). This creates self-grading bias and context pollution, as the host agent has already accumulated turn history, implementation decisions, and potential confirmation bias from prior steps. Furthermore, simple heuristic regex or line-matching checks fail to evaluate holistic code quality, architectural elegance, and idiomatic adherence.

This specification introduces a dedicated fresh-context subagent judge for Step 5. When `scoring.judgeCommand` is absent and `scoring.judgeMode` is set to `"subagent"` (the default), the orchestrator generates a fenced evaluation bundle and emits a structured subagent dispatch envelope for a newly spawned judge agent. The judge subagent executes in a completely clean conversation turn without inheriting the implementer's turn transcript. To ensure that the fresh-context worker has full access to repository standards, the prompt and envelope explicitly cite the self-owned skills harness, including `sdw-rules` (`skills/sdw-rules/SKILL.md` or `.agents/skills/sdw-rules/SKILL.md`) and its simplicity and anti-pattern references.

The judge subagent conducts an in-depth qualitative evaluation, analyzing:
1. Strict Acceptance Criteria verification against actual diff and touched files.
2. Code quality, correctness, and implementation soundness.
3. Best practices, idioms, and design consistency.
4. Performance and unnecessary computational overhead.
5. Redundancy, duplicated logic, and repeated function calls.
6. Simplicity and anti-overengineering (enforcing YAGNI; flagging excessive abstractions or single-use patterns per `sdw-rules`).
7. File organization and modular structure.

The judge writes a structured verdict JSON with per-criterion verification verdicts, an overall conformance score (0-10), and qualitative assessment findings. The orchestrator ingests the verdict via `sdw-run score submit` and advances the workflow.

### Design Intent

Eliminate moral hazard and self-grading bias while introducing comprehensive qualitative code analysis. An agent that just wrote or orchestrated code cannot objectively judge its own work. Delegating evaluation to a fresh-context subagent ensures true impartial assessment. By explicitly referencing the `sdw-rules` harness in subtask envelopes and prompts, the system guarantees that all dispatched workers have immediate access to project standards, ensuring that code delivered through SDW is not only functional according to acceptance criteria, but also clean, efficient, maintainable, and aligned with `sdw-rules` simplicity principles.

## Delivered by

| Prefix | Slug |
|---|---|
| 00075 | 00075-fresh-context-subagent-judge |
<!-- /sdw-constitution:managed -->
