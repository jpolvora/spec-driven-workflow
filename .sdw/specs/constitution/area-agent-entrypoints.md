# Area — agent-entrypoints
<!-- sdw-constitution:managed area:agent-entrypoints -->
<!-- sdw-constitution:agent-state area:agent-entrypoints -->
<!-- synthesized-through: 245 -->
## Current state

`agent-entrypoints` is the always-loaded front door of SDW: `sdw-router` routes each
prompt to the one skill it needs, and `sdw-rules` supplies the product rules every skill
applies.

- `sdw-router` scans the canonical `skills/` tree and installed `.agents/skills/`
  skills, then matches prompt intent against its deterministic dispatch table instead of
  loading every skill into context.
- Routing follows progressive disclosure: the router itself stays a compact Tier 1
  skill, and only the matched skill body is loaded and executed for the request.
- Local project skills take priority over globally installed copies when a skill exists
  in both places, so a consumer workspace overrides shared installations.
- `sdw-rules` is the canonical source for planning before unsolicited change, explicit
  authorization and interaction modes, simplicity, surgical scope enclosure, empirical
  verification, and product guarantees.
- Every product skill references `sdw-rules` rather than restating the rules, and the
  `doctor` subcommand audits skill line budgets and those cross-references.
- `sdw-rules audit-spec` scans a specification for scope creep and speculative
  abstraction, and `log-trap` records a verified trap through `sdw-memory`.
- The router routing matrix and routing table carry the constitution intent for
  `sdw-project` alongside the other skill dispatch rows, so project-rollup requests
  reach the owning skill directly.
- The shipped `sdw-watch-verify` skill is covered by the routing matrix, routing
  table, keyword intent rules, and explicit invocations, while `sdw-monitor` keeps
  session-monitoring prompts and `sdw-verify` keeps manual verification prompts.
  It watches an active batch read-only in parallel, probes each merged PR in an
  isolated `/tmp` extraction, and files validated issues as the companion feed
  for `sdw-batch --loop`.

## Acceptance criteria

- AC1: The system shall serve as an always-autoloaded entrypoint routing agent tasks across all available skills.
- AC2: When a consumer project references the router from its `AGENTS.md` instructions, the system shall activate with a minimal context budget.
- AC3: When a prompt matches project configuration or environment verification intents, the system shall route execution to `sdw-config`.
- AC4: When a prompt matches specification authoring, formatting, listing, or archiving intents, the system shall route execution to `sdw-spec`.
- AC5: When a prompt matches specification implementation, orchestration, or resumption intents, the system shall route execution to `sdw-orch`.
- AC6: Where the user prompt explicitly specifies a skill invocation by name, the system shall honor the explicit invocation directly.
- AC7: While evaluating multiple candidate skill matches with equal confidence, the system shall query the user for clarification with a recommended default.
- AC8: If a routed skill directory is missing or unreadable on disk, then the system shall report an actionable resolution error.
- AC9: The system shall provide a deterministic command-line helper script to scan available skills and test prompt intent routing.
- AC10: When scanning installed skills, the system shall discover skills in both the canonical repository directory and portable consumer installation directories.
- AC11: The system shall document instructions and markdown reference snippets for consumer projects to configure the router in `AGENTS.md`.
- AC12: If no recognized skill matches the user prompt, then the system shall allow standard agent execution without intercepting.
- AC13: The system shall operate without dependencies on a specific harness runtime, vendor, or IDE integration.
- AC1: The system shall provide a canonical shared rules skill under `skills/sdw-rules/` adhering to the three-tier progressive disclosure standard.
- AC2: When the `sdw-rules` skill is loaded by an agent, the system shall output `"sdw-rules loaded."` as its announcement banner.
- AC3: The system shall codify core directives for simplicity first, surgical diff hygiene, and goal-driven verification inspired by the Karpathy guidelines.
- AC4: When an architectural opportunity or unrequested enhancement is detected, the system shall require asking the user for confirmation with the minimal scope as the recommended default.
- AC5: While implementing tasks or synthesizing specifications, the system shall enforce minimal viable code and reject speculative abstractions.
- AC6: The system shall provide reference documentation detailing anti-patterns and concrete overengineering traps.
- AC7: Where downstream skills `sdw-spec` and `sdw-orch` execute, the system shall integrate references to `sdw-rules` without duplicating core prompt text.
- AC8: The system shall provide a deterministic command-line helper script to verify skill compliance and audit repository adherence to shared rules.
- AC9: If unrequested features or unnecessary code expansions are introduced, then the system shall flag them during review verification.
- AC10: When friction or an overengineering defect occurs during workflow execution, the system shall record the resolved trap in a lightweight anti-regression log.

## Architecture & stack

- Current stack choice: Node.js >=22.20.0; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

## Business rules

Local project skills under `.agents/skills/` take priority over globally installed skills with the same name.
Every product skill applies `sdw-rules`; routing honors an explicit skill invocation name directly.
Ambiguous matches ask the user with a recommended default, and unmatched prompts pass through without interception.

## Features / behavior

Scans canonical `skills/` and installed `.agents/skills/` trees and matches prompt intent against the routing matrix.
Routes project-creation prompts to `sdw-project init`, specification authoring to `sdw-spec`, and implementation to `sdw-run`.
Audits skill line budgets, cross-references, and scope discipline through `sdw-rules` subcommands.

## Data & state

Reads `skills/*/SKILL.md` frontmatter and routing tables; reads `.sdw/state` only to detect active runs or batches and writes no state.

## Configuration

Uses the shared `.sdw/config.json` (`skillsRoot`, `scmProvider`, active run/batch state discovery); the area adds no dedicated keys.

## Interfaces

`node skills/sdw-router/scripts/sdw_router.cjs scan|route "<prompt>" [--root <path>] [--json]`
`node skills/sdw-rules/scripts/sdw_rules.cjs doctor|audit-spec <spec>|log-trap ...`

## Constraints

Node.js >=22.20.0 with CommonJS `.cjs` modules and standard-library APIs only.
Zero runtime npm dependencies; routing and rules remain harness-agnostic and file-based.

## Vocabulary

- **Entrypoint**: always-loaded skill routing each prompt to the matching skill.
- **Dispatch table**: deterministic mapping from prompt intent to skill invocation.
- **Local skill priority**: project `.agents/skills/` copy overrides the global install.

<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00003 | SDW Router Autoload Skill |
| 00008 | SDW Rules Shared Skill — Simplicity, Scope Enclosure, and Anti-Overengineering |
| 00204 | feat(sdw-monitor): add read-only monitoring skill core and sdw-router integration |
| 00218 | feat(sdw-yolo): add sdw-yolo workflow-skip skill and sdw-router integration |
| 00403 | Audit all skills and sdw-router routes to cover missing prompt intents |
| 00404 | Strengthen sdw-rules interaction_modes.md to prevent unconsented file edits |
<!-- /sdw-constitution:managed -->
