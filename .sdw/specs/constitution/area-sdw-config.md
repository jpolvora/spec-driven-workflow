# Area — sdw-config
<!-- sdw-constitution:managed area:sdw-config -->
## Current state

Goal: Give a freshly installed consumer project a simple, optional way to start each session routed through `sdw-router`, which applies `sdw-rules` before dispatch. This split (00154-a of issue 215) covers the read-only discovery and consent half of the core flow: `sdw-config init` stays free of instruction-file writes and prints an optional hint only when no candidate references the router; `sdw-config autoload-plan` scans candidate harness instruction files read-only and reports the resolved skills root and mode, the topology-rendered snippet, per-candidate existence and `alreadyConfigured` state, and duplicate references across files; the `sdw-config` skill reports marker or semantic references as already configured, ranks placement options with evidence-based reasons and one recommendation, and writes nothing before the person explicitly confirms the exact file and position. Local AC1-AC4 map one-to-one to parent spec 00154 AC1-AC4 (parent 00145-v01 AC1-AC4).

## Acceptance criteria

- Init in a project whose candidate already references `sdw-router`: expect the optional autoload hint omitted and no instruction file touched.
- AC2: When `autoload-plan` runs, the system shall report the resolved skills root and mode, the topology-rendered snippet, and per-candidate existence plus `alreadyConfigured` state without writing any file.
- AC3: If any candidate contains an `sdw-autoload` marker block or a semantic `sdw-router/SKILL.md` or `sdw-rules/SKILL.md` reference, then the system shall report that file as already configured through `autoload-plan` and the skill shall not propose writing another block.
- AC4: While the `sdw-config` skill runs its autoload step, the system shall present ranked placement options with evidence-based reasons and a recommendation and shall write nothing before explicit user confirmation of file and position.
- Producers: `sdw-config init` produces no instruction file write; `autoload-plan` is read-only and produces no writes; the canonical snippet store under `skills/sdw-config/` is rendered by code for the plan; humans produce semantic (non-marker) references and hand-written rules, which are never rewritten by SDW. The marker-block producer (`autoload-apply`) belongs to companion 00157.
- Consumers: consumer harnesses loading the instruction file at session start (via the router reference); `autoload-plan` duplicate detection (`marker` | `semantic` | `none` with line numbers); the `sdw-config` skill placement step; the post-apply verify step (plan marker-once result, `sdw-router doctor`, one `route` probe). Check and doctor consumers belong to companion 00155.
- Ordering keys: candidate ranking depends on existence (existing beats to-be-created), demonstrable current-harness evidence in repo (`.claude/` config, `.cursor/` rules dir, harness config files beat generic candidates), and root-vs-nested position (root `AGENTS.md` beats nested variants); recommended insertion position is after the first H1 (or top when no H1) for clean files. No timestamp or mtime ordering is used.
- Legacy data: pre-existing semantic references with no marker (including this repo's `AGENTS.md` section 5-6 shape and manual snippets placed per spec 00003 / `consumer_agents_setup.md`) are detected and reported read-only as already configured, never auto-edited; existing clean files are left untouched by plan and init.
- Multi-attempt and failure-after-success sequences: `autoload-plan` writes nothing on any attempt; `init` writes no instruction file on any attempt; confirmation never transfers across files or positions, and a changed mind re-runs placement. Skip zero-write, apply insertion, and rerun idempotence sequences belong to companion 00157; refusal sequences belong to companion 00155.
- Edge cases: already-configured semantic text is report-only; duplicate references across files warn and recommend one primary; no candidate present suggests root `AGENTS.md` or the user-named harness file; conflicting `AGENTS.md`/`CLAUDE.md` recommends the current-harness match and notes the other as a manual mirror; monorepo roots are governed by the `--root` value; a missing snippet template fails closed rather than rendering an empty block.
- Plan on a file with semantic references only: expect that file reported as `semantic` (not proposed for a second block), with fixture contents and mtimes unchanged; refusal behavior belongs to companion 00155.
- Plan JSON shape instability across runs: expect a stable reported shape (`skillsRoot`, `skillsMode`, snippet, per-candidate fields) so the skill step can consume it deterministically.
- Plan run on any candidate set: expect zero writes, verified by unchanged fixture contents and mtimes.
- Missing snippet template: expect the plan to fail closed with a non-zero error instead of rendering an empty or partial block.

## Architecture & stack

- Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

## Features / behavior

- Why: Half-wired installs look finished, so routing misses surface only after sessions begin unrouted, and repeated copies of setup text can drift from the router matrix while readers stay unsure which instruction file the harness loads. Spec 00003 already endorsed a manual, user-added reference and set unprompted changes to consumer instruction files aside; spec 00026 already resolved hybrid installs through `skillsRoot`. This feature keeps that opt-in spirit and changes only the mechanism, starting with a prompted, confirmed, duplicate-checked scan and recommendation that a person can decline, while the writer path lives in companion 00157. Implementation still begins only on an explicit order.

## Delivered features

| Prefix | Feature |
|---|---|
| 00156 | sdw-config init hint and autoload-plan ranked placement with already-configured detection (split 00154-a of issue 215) |
<!-- /sdw-constitution:managed -->
