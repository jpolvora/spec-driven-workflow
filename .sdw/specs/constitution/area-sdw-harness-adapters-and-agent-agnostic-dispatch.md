# Area — sdw-harness-adapters-and-agent-agnostic-dispatch
<!-- sdw-constitution:managed area:sdw-harness-adapters-and-agent-agnostic-dispatch -->
## Current state

A core guarantee of the Spec-Driven Workflow (SDW) is harness and agent agnosticism: nothing in the product depends on a specific vendor, IDE, agent runtime, or proprietary API. In practice, however, developers and teams run SDW across multiple distinct agent environments, including Google Antigravity (AGY), Claude Code, OpenCode, Cursor, and standard terminal CLIs. 

While the core lifecycle (specifications in `.sdw/specs/`, run states in `.sdw/state/`, DAG planning, and deterministic `.cjs` scripts) is completely universal, each harness has unique execution mechanics for three key operations:
1. **Subagent and Task Dispatch**: Antigravity uses `invoke_subagent` and `swarm`; OpenCode uses `opencode run -m <model>`; Claude Code uses subagent markdown files (`agents/<name>.md`) or CLI flags; generic terminal workflows use isolated child processes.
2. **Model and Reasoning Effort Selection**: Different harnesses expose distinct flags or parameters for setting model tiers and reasoning effort (e.g. `--effort low` in `agy`, `--model` in `opencode`, `Model: "flash"` in `invoke_subagent`).
3. **User Confirmation Modality**: Antigravity exposes interactive multiple-choice tools (`ask_question`), terminal CLIs use interactive `readline` prompts, and headless CI pipelines require automated default-option selection.

This specification introduces a pluggable **Harness Adapter Layer** into SDW (`sdw-run` and `sdw-config`):
- **Adapter Contract**: A standard, zero-dependency interface defining `detectHarness()`, `formatSubagentDispatch()`, and `formatConfirmation()`.
- **Environment Detection (`adapter: "auto"`)**: Automatically detects the runtime harness by inspecting environment variables and process markers (e.g. `ANTIGRAVITY_APP`, `CLAUDE_CODE`, `OPENCODE_API_KEY`).
- **Flexible Model and Effort Mapping**: Normalizes model tiers (`inherit`, `flash_lite`, `flash`, `pro`) and effort levels (`low`, `medium`, `high`) across harnesses, allowing specifications and project configuration to dispatch subagents with the lowest necessary effort and token overhead.
- **Configurable Override**: Allows projects to configure `harness.adapter` explicitly in `.sdw/config.json` or override per run via CLI flags (`--harness <name>`).

### Design Intent

Preserve SDW's core agnosticism and file-based contracts while providing seamless, native integration with each major AI harness. By isolating vendor-specific dispatch envelopes and prompt conventions behind lightweight standard-library adapters, SDW allows the same specification and orchestration logic to execute effortlessly in Antigravity, Claude Code, OpenCode, or headless CI.

## Delivered by

| Prefix | Slug |
|---|---|
| 00078 | 00078-sdw-harness-adapters-and-agent-agnostic-dispatch |
<!-- /sdw-constitution:managed -->
