---
id: "00004"
slug: "00004-agent-entrypoints"
title: "agent-entrypoints reverse specification"
source: "local"
status: "draft"
specDate: "2026-12-18"
type: "feature"
---
# agent-entrypoints reverse specification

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

Goal: `agent-entrypoints` is the always-loaded front door of SDW: `sdw-router` routes each

Why: The Product Constitution records the current behavior of agent-entrypoints.

User-visible change: `agent-entrypoints` is the always-loaded front door of SDW: `sdw-router` routes each

Scope: Current-state behavior recorded in the Product Constitution for agent-entrypoints.

Out of scope: Superseded behavior, history, and implementation details not recorded in the Product Constitution.

Human-owned decisions: The Product Constitution for agent-entrypoints is the current-state source of truth.

## Implementation Plan

Provenance: experimentally generated from the Product Constitution.

### Design Intent

Establish a self-contained current-state specification for agent-entrypoints that a builder can use without the original material.

### Steps

1. Preserve the current-state behavior recorded in this specification as the acceptance target for a builder.
   Done when: the delivered behavior matches the current-state description and acceptance criteria.
2. Have a builder produce the recorded behavior as a separate deliverable, keeping this specification's acceptance criteria satisfied.
   Done when: the acceptance criteria and negative scenarios pass.
3. Keep the generated specification authoring-valid through validation.
   Done when: `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` reports PASS.

Exact files and symbols:
- `skills/sdw-spec/scripts/validate_spec.cjs`

### Acceptance criteria

- The system shall serve as an always-autoloaded entrypoint routing agent tasks across all available skills.
- When a consumer project references the router from its `AGENTS.md` instructions, the system shall activate with a minimal context budget.
- When a prompt matches project configuration or environment verification intents, the system shall route execution to `sdw-config`.
- When a prompt matches specification authoring, formatting, listing, or archiving intents, the system shall route execution to `sdw-spec`.
- When a prompt matches specification implementation, orchestration, or resumption intents, the system shall route execution to `sdw-orch`.
- Where the user prompt explicitly specifies a skill invocation by name, the system shall honor the explicit invocation directly.
- While evaluating multiple candidate skill matches with equal confidence, the system shall query the user for clarification with a recommended default.
- If a routed skill directory is missing or unreadable on disk, then the system shall report an actionable resolution error.
- The system shall provide a deterministic command-line helper script to scan available skills and test prompt intent routing.
- When scanning installed skills, the system shall discover skills in both the canonical repository directory and portable consumer installation directories.
- The system shall document instructions and markdown reference snippets for consumer projects to configure the router in `AGENTS.md`.
- If no recognized skill matches the user prompt, then the system shall allow standard agent execution without intercepting.
- The system shall operate without dependencies on a specific harness runtime, vendor, or IDE integration.
- The system shall provide a canonical shared rules skill under `skills/sdw-rules/` adhering to the three-tier progressive disclosure standard.
- When the `sdw-rules` skill is loaded by an agent, the system shall output `"sdw-rules loaded."` as its announcement banner.
- The system shall codify core directives for simplicity first, surgical diff hygiene, and goal-driven verification inspired by the Karpathy guidelines.
- When an architectural opportunity or unrequested enhancement is detected, the system shall require asking the user for confirmation with the minimal scope as the recommended default.
- While implementing tasks or synthesizing specifications, the system shall enforce minimal viable code and reject speculative abstractions.
- The system shall provide reference documentation detailing anti-patterns and concrete overengineering traps.
- Where downstream skills `sdw-spec` and `sdw-orch` execute, the system shall integrate references to `sdw-rules` without duplicating core prompt text.
- The system shall provide a deterministic command-line helper script to verify skill compliance and audit repository adherence to shared rules.
- If unrequested features or unnecessary code expansions are introduced, then the system shall flag them during review verification.
- When friction or an overengineering defect occurs during workflow execution, the system shall record the resolved trap in a lightweight anti-regression log.

### Architecture & stack

- Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

### Business rules

- Local project skills under `.agents/skills/` take priority over globally installed skills with the same name. Every product skill applies `sdw-rules`; routing honors an explicit skill invocation name directly. Ambiguous matches ask the user with a recommended default, and unmatched prompts pass through without interception.

### Features / behavior

- Scans canonical `skills/` and installed `.agents/skills/` trees and matches prompt intent against the routing matrix. Routes project-creation prompts to `sdw-project init`, specification authoring to `sdw-spec`, and implementation to `sdw-run`. Audits skill line budgets, cross-references, and scope discipline through `sdw-rules` subcommands.

### Data & state

- Reads `skills/*/SKILL.md` frontmatter and routing tables; reads `.sdw/state` only to detect active runs or batches and writes no state.

### Configuration

- Uses the shared `.sdw/config.json` (`skillsRoot`, `scmProvider`, active run/batch state discovery); the area adds no dedicated keys.

### Interfaces

- `node skills/sdw-router/scripts/sdw_router.cjs scan|route "<prompt>" [--root <path>] [--json]` `node skills/sdw-rules/scripts/sdw_rules.cjs doctor|audit-spec <spec>|log-trap...`

### Constraints

- Node.js >=22.20.0 <23 with CommonJS `.cjs` modules and standard-library APIs only. Zero runtime npm dependencies; routing and rules remain harness-agnostic and file-based.

### Vocabulary

- **Entrypoint**: always-loaded skill routing each prompt to the matching skill.
- **Dispatch table**: deterministic mapping from prompt intent to skill invocation.
- **Local skill priority**: project `.agents/skills/` copy overrides the global install.

### Acceptance Criteria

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
- AC14: The system shall provide a canonical shared rules skill under `skills/sdw-rules/` adhering to the three-tier progressive disclosure standard.
- AC15: When the `sdw-rules` skill is loaded by an agent, the system shall output `"sdw-rules loaded."` as its announcement banner.
- AC16: The system shall codify core directives for simplicity first, surgical diff hygiene, and goal-driven verification inspired by the Karpathy guidelines.
- AC17: When an architectural opportunity or unrequested enhancement is detected, the system shall require asking the user for confirmation with the minimal scope as the recommended default.
- AC18: While implementing tasks or synthesizing specifications, the system shall enforce minimal viable code and reject speculative abstractions.
- AC19: The system shall provide reference documentation detailing anti-patterns and concrete overengineering traps.
- AC20: Where downstream skills `sdw-spec` and `sdw-orch` execute, the system shall integrate references to `sdw-rules` without duplicating core prompt text.
- AC21: The system shall provide a deterministic command-line helper script to verify skill compliance and audit repository adherence to shared rules.
- AC22: If unrequested features or unnecessary code expansions are introduced, then the system shall flag them during review verification.
- AC23: When friction or an overengineering defect occurs during workflow execution, the system shall record the resolved trap in a lightweight anti-regression log.
- AC24: The agent-entrypoints system shall local project skills under `.agents/skills/` take priority over globally installed skills with the same name. Every product skill applies `sdw-rules`; routing honors an explicit skill invocation name directly. Ambiguous matches ask the user with a recommended default, and unmatched prompts pass through without interception.
- AC25: The agent-entrypoints system shall scans canonical `skills/` and installed `.agents/skills/` trees and matches prompt intent against the routing matrix. Routes project-creation prompts to `sdw-project init`, specification authoring to `sdw-spec`, and implementation to `sdw-run`. Audits skill line budgets, cross-references, and scope discipline through `sdw-rules` subcommands.
- AC26: The agent-entrypoints system shall reads `skills/*/SKILL.md` frontmatter and routing tables; reads `.sdw/state` only to detect active runs or batches and writes no state.
- AC27: The agent-entrypoints system shall uses the shared `.sdw/config.json` (`skillsRoot`, `scmProvider`, active run/batch state discovery); the area adds no dedicated keys.
- AC28: The agent-entrypoints system shall `node skills/sdw-router/scripts/sdw_router.cjs scan|route "<prompt>" [--root <path>] [--json]` `node skills/sdw-rules/scripts/sdw_rules.cjs doctor|audit-spec <spec>|log-trap...`.
- AC29: The agent-entrypoints system shall node.js >=22.20.0 <23 with CommonJS `.cjs` modules and standard-library APIs only. Zero runtime npm dependencies; routing and rules remain harness-agnostic and file-based.
- AC30: The agent-entrypoints system shall entrypoint: always-loaded skill routing each prompt to the matching skill.
- AC31: The agent-entrypoints system shall dispatch table: deterministic mapping from prompt intent to skill invocation.
- AC32: The agent-entrypoints system shall local skill priority: project `.agents/skills/` copy overrides the global install.
- AC33: The agent-entrypoints system shall current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- AC34: The agent-entrypoints system shall binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

### Invariants & Edge Cases

- Producers: the reverse-specs command generates this file from the Product Constitution bundle alone.
- Consumers: human experimenters reading the generated specifications.
- Ordering keys: router area order determines local numbering, with the project architecture specification first when present.
- Legacy data: summary-only constitution bundles still convert, with missing detail marked as gaps.
- Multi-attempt sequences: a repeated run without the force flag refuses untouched, and forced regeneration swaps only after successful generation.

### Negative scenarios

- A broken constitution link is reported as a gap and conversion continues from the readable remainder.
- A non-empty output directory without the force flag is refused untouched.
- A generated specification that fails authoring validation aborts before the output directory swap.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
