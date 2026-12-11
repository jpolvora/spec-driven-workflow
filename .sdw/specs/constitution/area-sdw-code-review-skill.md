# Area — sdw-code-review-skill
<!-- sdw-constitution:managed area:sdw-code-review-skill -->
## Current state

In the current implementation of Spec-Driven Workflow (SDW), Step 7 of `sdw-orch` embeds automated code review routines directly within `review_runner.cjs` inside the orchestrator scripts directory. This tightly couples code review execution to the orchestrator pipeline, duplicates review logic and behavioral instructions, and prevents developers or subagents from invoking deep code review on-demand as a standalone utility.

Legacy code review implementations from `workflow-skills` (`ws-code-review`) were dense and bloated with excessive procedural concepts, including multi-stack matrix definitions, parallel general-purpose subagents, Fable fraud detection integrations, and multi-round review file writers. Modern LLM architectures possess high reasoning and planning capabilities; excessive prompt instructions and repetitive workflow sediment can be eliminated to accelerate execution speed and minimize context overhead.

This specification introduces `sdw-code-review`, a lean, standalone, and agent-agnostic skill located under `skills/sdw-code-review/`. The skill deeply analyzes code changes from the current working directory and committed changes against an auto-detected base branch (`main`, `master`, tracking remotes, or `.sdw/config.json`). It applies code rules inspired by Karpathy Guidelines (`karpathy-guidelines`) and `sdw-rules`, evaluating simplicity first (YAGNI, anti-overengineering, dead code, speculative generality), surgical changes (minimal diff footprint, style preservation), and syntax hygiene (active debugger statements, unresolved TODOs, secret leaks).

`sdw-code-review` outputs a structured review report in Markdown and JSON formats that directly doubles as an actionable execution plan for resolving identified issues. Furthermore, `sdw-orch` Step 7 delegates code review entirely to `sdw-code-review` via subagent dispatch or direct CLI execution, receiving the report to decide whether to advance to Step 8, apply surgical fixes, or pause. All duplicated code review instructions are removed from `sdw-orch`, keeping orchestrator context lean and focused.

### Design Intent

Provide a focused, fast, and harness-agnostic code review capability that operates identically whether invoked interactively by a user, executed via CLI script, or dispatched as a subagent under `sdw-orch`. Ground the review in Karpathy Guidelines and `sdw-rules` to enforce simplicity and anti-overengineering without inheriting the procedural bloat of legacy frameworks.

## Delivered by

| Prefix | Slug |
|---|---|
| 00025 | 00025-sdw-code-review-skill |
<!-- /sdw-constitution:managed -->
