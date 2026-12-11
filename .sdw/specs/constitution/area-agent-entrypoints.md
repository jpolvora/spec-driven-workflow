# Area — agent-entrypoints
<!-- sdw-constitution:managed area:agent-entrypoints -->
## Current state

<!-- sdw-constitution:agent-state area:agent-entrypoints -->
<!-- synthesized-through: 7 -->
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
<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00003 | SDW Router Autoload Skill |
| 00008 | SDW Rules Shared Skill — Simplicity, Scope Enclosure, and Anti-Overengineering |
<!-- /sdw-constitution:managed -->
