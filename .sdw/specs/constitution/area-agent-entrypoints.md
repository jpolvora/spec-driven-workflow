# Area — agent-entrypoints
<!-- sdw-constitution:managed area:agent-entrypoints -->
<!-- sdw-constitution:agent-state area:agent-entrypoints -->
<!-- synthesized-through: 304 -->
## Current state

`agent-entrypoints` is the always-loaded front door of SDW. `sdw-router` dispatches each user prompt to the single skill that matches its intent rather than loading every skill into context, while `sdw-rules` supplies the shared engineering rules that every product skill applies. Keeping the entrypoint compact follows progressive disclosure: only the matched skill body is loaded for a given request, and unrecognized prompts pass through without interception.

At runtime, `sdw-router` discovers skills across the canonical repository `skills/` tree, project-local `.agents/skills/`, and user-wide `$HOME/.agents/skills/`, with local project copies overriding global installations. It honors explicit skill invocations directly, checks deterministic intent rules across setup, planning, execution, quality, delivery, and post-delivery skills, and asks the user with a recommended default when candidate matches tie. Routing also covers working-tree cleanup (`sdw-cleanup`), constitution management (`sdw-project`), session monitoring (`sdw-monitor`), manual verification (`sdw-verify`), workflow skipping (`sdw-yolo`), and read-only merged-PR watching (`sdw-watch-verify`, which feeds `sdw-batch --loop`).

`sdw-rules` serves as the single canonical home for planning before unsolicited change, explicit authorization and interaction modes, simplicity (YAGNI, forbidding error handling for contract-excluded impossible scenarios and reserving validation for genuine boundary cases), surgical scope enclosure, empirical verification (reproduce-first bugfixes gated on `enableTestingFeatures: true` with new failing reproduction tests allowed while keeping existing assertions immutable per Directive 8, green refactor baselines before and after, and caution over speed with trivial-task judgment), and product guarantees. Detailed anti-patterns and `step -> verify:` templates live in `skills/sdw-rules/references/anti_patterns.md`. Downstream skills reference `sdw-rules` instead of duplicating its directives, and its CLI audits skill line budgets and cross-references (`doctor`), scans specifications for scope creep (`audit-spec`), and logs verified traps through `sdw-memory` (`log-trap`).

## Architecture & stack

- **Binding observable contracts:** CLI subcommands, routing behavior, skill discovery order, frontmatter expectations, output formats, and exit codes must stay observable across any rebuild.
- Current stack choice: Node.js >=22.20.0 (replaceable) with CommonJS `.cjs` helpers and standard-library APIs only (with `@opencode/cli` listed as a package dependency); an equivalent stack may replace this runtime without changing the contracts above.

## Business rules

- Local project skills under `.agents/skills/` take priority over globally installed skills with the same name.
- Every product skill applies and references `sdw-rules` rather than restating shared behavioral rules.
- Explicit skill invocation names (`/sdw-*`, `@sdw-*`) route directly to the named skill.
- Tied-confidence matches pause to ask the user with a recommended default; missing target skill directories fail with an actionable error.
- Unrecognized or general prompts pass through without interception.
- When an `sdw-run` or `sdw-batch` session is active and SCM is configured and authenticated, new spec/issue authoring defaults to a remote SCM issue using the two-layer body; when SCM is unavailable, it falls back to a local `sdw-spec` file with a one-line notice.
- Active `sdw-batch` status requests render the batch queue table followed by the active `sdw-run` table; standalone `sdw-run` status requests render only the run table, strictly read-only.

## Features / behavior

- Discovers installed skills across canonical `skills/`, consumer `.agents/skills/`, and global `$HOME/.agents/skills/` directories.
- Matches prompt intent deterministically against the routing matrix, covering `sdw-config`, `sdw-doctor`, `sdw-cleanup`, `sdw-project`, `sdw-memory`, `sdw-spec`, `sdw-run`, `sdw-batch`, `sdw-yolo`, `sdw-monitor`, `sdw-watch-verify`, `sdw-security-checks`, `sdw-code-review`, `sdw-fixer`, `sdw-verify`, `sdw-ship-pr`, `sdw-changelog`, and `sdw-retro`.
- Routes bug or defect spec requests to `sdw-spec` with `type: bugfix`, project-creation prompts to `sdw-project init`, and implementation prompts to `sdw-run`.
- Audits skill line budgets, `sdw-rules` cross-references, and product-skill purity through `sdw-rules doctor`.
- Scans specifications for scope creep and speculative abstraction through `sdw-rules audit-spec` and records verified traps via `sdw-memory` through `sdw-rules log-trap`.
- Documents minimal `AGENTS.md` autoload wiring snippets so consumer projects can load `sdw-router` without bloating context.

## Data & state

- Reads `skills/*/SKILL.md` frontmatter, routing tables, and installed skill directories.
- Reads `.sdw/state` solely to detect active `sdw-run` or `sdw-batch` sessions and renders status read-only; writes no state of its own.
- Delegates trap persistence from `log-trap` to `sdw-memory`.

## Configuration

- Uses shared `.sdw/config.json` keys (`skillsRoot`, `scmProvider`) and active run/batch state discovery; adds no dedicated configuration keys.

## Interfaces

- `node skills/sdw-router/scripts/sdw_router.cjs scan|route "<prompt>"|doctor [--root <path>] [--json]`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor [--json]`
- `node skills/sdw-rules/scripts/sdw_rules.cjs audit-spec <specPath> [--json]`
- `node skills/sdw-rules/scripts/sdw_rules.cjs log-trap --slug <slug> --title <title> --avoid <avoid> --action <action>`
- Exit code `0` indicates passing checks or resolved routing; non-zero indicates failed audits or missing target skill directories.

## Constraints

- Zero runtime npm dependencies; helpers rely strictly on Node.js >=22.20.0 standard-library APIs.
- Routing and shared rules remain harness-agnostic, vendor-independent, and file-based.
- `sdw-router` and `sdw-rules` stay compact Tier 1 skills within their configured budgets (≤ 150 lines for non-`sdw-rules` skills, ≤ 80 lines for `sdw-rules`, ≤ 32,768 bytes, and ≤ 4,000 words), enforced across `sdw-rules doctor`/`audit-skills`, `scripts/verify_skills.cjs`, `sdw-doctor`, `sdw-fixer`, and `sdw-memory`.

## Vocabulary

- **Entrypoint**: always-loaded skill that dispatches each prompt to the single matching skill.
- **Dispatch table**: deterministic mapping from prompt intent and keywords to a skill invocation.
- **Local skill priority**: rule ensuring a project `.agents/skills/` copy overrides a globally installed copy of the same skill.
- **Pass-through**: default behavior allowing unrecognized prompts to proceed without interception.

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
| 00566 | chore(sdw-rules,skills): raise SKILL.md budget from 120 to 150 lines, byte and word caps unchanged |
| 00600 | feat(sdw-rules): adopt missing Karpathy guidelines (reproduce-first, impossible-scenario handling, refactor baseline) |
<!-- /sdw-constitution:managed -->
