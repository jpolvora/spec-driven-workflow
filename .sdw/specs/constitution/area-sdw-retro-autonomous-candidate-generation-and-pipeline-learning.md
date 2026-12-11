# Area — sdw-retro-autonomous-candidate-generation-and-pipeline-learning
<!-- sdw-constitution:managed area:sdw-retro-autonomous-candidate-generation-and-pipeline-learning -->
## Current state

The Spec-Driven Workflow (SDW) learning loop is anchored by the retrospective skill (`sdw-retro`), which reviews completed orchestrator runs. However, the current retrospective implementation operates strictly as a deterministic signal calculator (tracking timestamps, duration, retries, missing artifacts, and command slips), leaving candidate identification and improvement formulation entirely to manual operator or agent intervention. Furthermore, post-merge delivery via `sdw-ship-pr` bypasses the orchestrator retrospective trigger when review convergence occurs asynchronously.

Crucially, SDW is strictly agent-agnostic: it executes across diverse harnesses including Antigravity, Claude Code, OpenCode, Cursor, Codex, DeepSeek harness, and headless CI. Each harness maintains distinct conventions for logging session transcripts, subagent traces, and CLI outputs. Hardcoding vendor-specific filesystem layouts or deep paths directly into scripts or configurations violates SDW agnosticism and creates fragility. Instead, transcript discovery and log acquisition must be enforced at the skill level: the retrospective skill instructs the executing agent to identify and supply its own host session transcript and logs via `--transcript <path>`, while deterministic discovery helpers (`find_session_transcript.cjs`) evaluate generic environment facts, session identifiers, and deeper search bounds (up to depth 6) without vendor-specific path assumptions.

Additionally, configuration schemas and templates in `sdw-config` (`sdw_config.cjs`) exhibit drift: `retro`, `prePrDiscovery`, `branching`, and `skillsRoot` are absent from `DEFAULT_CONFIG` or `DEFAULT_SCHEMA`, meaning new workspace initializations omit required baseline keys. In standard configurations, `retro.enabled` defaults to `false`. When enabled and running in the canonical upstream repository (`spec-driven-workflow`), improvement candidates should translate directly into local bugfix specifications. In contrast, when running in consumer repositories, issues must be partitioned: application-level issues generate local specifications in consumer `.sdw/specs/`, whereas SDW framework-level issues generate issue submission drafts targeting the upstream repository (`github.com/jpolvora/spec-driven-workflow/issues`), preventing unauthorized local edits to vendored skills.

This specification elevates `sdw-retro` into an autonomous learning agent with agent-agnostic transcript resolution and repository topology awareness, repairs configuration initialization drift, and connects retrospective insights directly to automated specification synthesis or upstream issue reporting.

### Design Intent

Preserve SDW's core philosophy of empirical verification, continuous self-improvement, agent agnosticism, and strict scope enclosure. By automating root-cause retrospection, enforcing skill-level transcript resolution across all supported harnesses, partitioning consumer from framework defects, and enforcing complete configuration schema synchronization, SDW systematically transforms execution friction into actionable improvements without vendor lock-in, lost learnings, or architecture violations.

## Delivered by

| Prefix | Slug |
|---|---|
| 00079 | 00079-sdw-retro-autonomous-candidate-generation-and-pipeline-learning |
<!-- /sdw-constitution:managed -->
