# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00145-v01-us-215-feat-sdw-config-optional-harness
- **Run ID:** run-1797334408124-00145-v01-us-215-feat-sdw-conf
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-15T11:33:29.120Z

## Harness Reload

- **Previous Slug:** 00146-v01-us-220-feat-sdw-batch-status-auto-shows
- **Changed Files:**
  - `skills/sdw-batch/SKILL.md`
  - `skills/sdw-batch/references/batch_protocol.md`
  - `skills/sdw-batch/scripts/batch_queue.cjs`
  - `skills/sdw-batch/scripts/sdw_batch.cjs`
- **At Head:** bef855773a3af9a957d61a66b33708004112a9cf

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Goal: Give a freshly installed consumer project a simple, optional way to start each session already routed through `sdw-router`, so the router can apply `sdw-rules` before any dispatch. Today a consumer can install the skills and finish `sdw-config init` with a successful-looking result, while session-start routing still depends on remembering `/sdw-*` commands or naming `@sdw-router`; the only written help is a copy-paste block in `skills/sdw-router/references/consumer_agents_setup.md`, and that guidance appears in neither the README Quickstart nor the website install section, with `sdw-config init` silent about the gap and `sdw-doctor` silent about it too.
- **Test Plan:** User skips at confirmation: expect zero writes, verified by mtime/content snapshot, with the manual fallback named in one line.
- **Target Files:**
  - `skills/sdw-router/references/consumer_agents_setup.md`
  - `tests/sdw_config.test.cjs`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `skills/sdw-config/SKILL.md`
  - `.cursor/rules/x.mdc`
  - `docs/index.html`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `scripts/build-site.cjs`
  - `tests/sdw_site.test.cjs`
  - `tests/sdw_site_interactions.test.cjs`
  - `skills/sdw-doctor/references/checks.md`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/00145-v01-us-215-feat-sdw-config-optional-harness.md`
  - `.agents/AGENTS.md`
  - `skills/sdw-rules/SKILL.md`
  - `skills/sdw-router/SKILL.md`
  - `sdw-router/SKILL.md`
  - `sdw-rules/SKILL.md`
  - `.github/muse-instructions.md`
  - `skills/sdw-config/templates/autoload-block.md`
  - `.sdw/config.json`
  - `.sdw/directory-structure.md`
  - `.sdw/specs/constitution/area-sdw-run.md`

## Refined Spec Snapshot

```markdown
---
id: "215"
slug: 00145-v01-us-215-feat-sdw-config-optional-harness
title: "feat(sdw-config): optional harness autoload plan/apply for consumer instruction files (permission-gated, duplicate-checked)"
source: github
sourceIssue: 215
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/215
type: feature
status: draft
specDate: 2026-12-15
---
# Specification — feat(sdw-config): optional harness autoload plan/apply for consumer instruction files (permission-gated, duplicate-checked)

## Part 1 — For humans

Goal: Give a freshly installed consumer project a simple, optional way to start each session already routed through `sdw-router`, so the router can apply `sdw-rules` before any dispatch. Today a consumer can install the skills and finish `sdw-config init` with a successful-looking result, while session-start routing still depends on remembering `/sdw-*` commands or naming `@sdw-router`; the only written help is a copy-paste block in `skills/sdw-router/references/consumer_agents_setup.md`, and that guidance appears in neither the README Quickstart nor the website install section, with `sdw-config init` silent about the gap and `sdw-doctor` silent about it too.

Why: Half-wired installs look finished, so routing misses surface only after sessions begin unrouted, and repeated copies of setup text can drift from the router matrix and leave readers unsure which instruction file the harness loads. Spec 00003 already endorsed a manual, user-added reference and set unprompted changes to consumer instruction files aside; spec 00026 already resolved hybrid installs through `skillsRoot`. This feature keeps that opt-in spirit and changes only the mechanism, towards a prompted, confirmed, duplicate-checked flow that a person can skip or reverse. Filing adds analysis and a proposal, and implementation still begins only on an explicit order.

User-visible change: After installation and `init`, a consumer who wants session-start routing gets a short guided step: a read-only scan shows what was found, one placement is recommended with reasons, the person confirms the exact file or skips, and a confirmation-gated write places a small marked block whose paths fit the install shape. A consumer who skips keeps today's explicit `/sdw-*` invocation style, and `check` can point out the missing routing hint without turning it into an error.

Scope: The work covers `sdw-config` scan and gated-apply behaviour, the placement conversation owned by the `sdw-config` skill, the `check` warning, a single canonical snippet owned by `sdw-config` with the router setup guide linking to it, install documentation updates, glossary terms, and fixture coverage for plan, apply, skip, refusal, and rerun behaviour. The canonical snippet points at the router only and states that the router applies `sdw-rules`; paths render for local, hybrid or global, and canonical installs from the already resolved skills root.

Out of scope: machine-wide loader files beyond the project, silent edits to hand-written guidance, live session-harness detection, automated mirroring of one block into several instruction files, upstream `npx skills` packaging, and a fresh configuration section absent a concrete consumer need.

Human-owned decisions: Each consumer decides whether a block belongs in their project at all, which instruction file receives it, and where it sits in that file; hand-written guidance remains theirs to revise. Choices left open for the implementer, within the boundaries in Area 2, are the optional `sdw-doctor` warning, the single storage home for the snippet under `skills/sdw-config/`, re-verification of the candidate list against harness documentation on the implementation day, and whether any consumer need justifies recording the choice in configuration.

## Part 2 — For the implementing agent

### Steps

1. Place the canonical snippet in exactly one store under `skills/sdw-config/` (a fail-closed template loaded by the script or a Tier 2 reference rendered by code) and link to it from `skills/sdw-router/references/consumer_agents_setup.md`; do not keep a second copy there.
   Done when: `skills/sdw-router/references/consumer_agents_setup.md` carries a link and no second snippet copy, the routing-protocol summary duplicated there is removed or reduced to a router link, and `node --test tests/sdw_config.test.cjs` passes.
2. Add read-only `autoload-plan` to `skills/sdw-config/scripts/sdw_config.cjs`, reusing `resolveSkillsRoot` for `skillsRoot`/`skillsMode` and candidate ranking inputs (existence, demonstrable harness evidence, root over nested), reporting the topology-rendered snippet and per-candidate `path`, `exists`, `alreadyConfigured` (`marker` | `semantic` | `none`), and matching line numbers; the scan does not write any candidate file.
   Done when: plan fixtures in `tests/sdw_config.test.cjs` show all-`none`, `marker`, `semantic` (this repo shape), hybrid `~/.agents/skills/...` rendering, and the duplicate-across-files warning, with a stable shape (`skillsRoot`, `skillsMode`, snippet, per-candidate fields) and unchanged fixture contents and mtimes.
3. Add the placement conversation to `skills/sdw-config/SKILL.md` (scan, propose, confirm-or-skip, apply, verify): when the plan reports `marker` or `semantic` anywhere, report already configured and do not propose a second block; otherwise offer ranked candidates with evidence-based reasons, recommend one file and position, and ask apply-here, apply-elsewhere, or skip before any write.
   Done when: the skill text, inside the 120-line Tier 1 budget, states that confirmation covers the exact file and position only, a changed mind re-runs placement, and skip or decline exits with zero writes while naming `consumer_agents_setup.md` as the manual fallback in one line.
4. Add gated `autoload-apply --file <projectRelativePath>` to `sdw_config.cjs`, exported for tests, using `isPathInside` against `--root`: clean targets gain the block after the first H1 (or at top), missing targets are created minimally under `--root` only, marker targets replace only the block body, and semantic-only, absolute, escaping, unknown-flag, and unresolved-skills targets are refused with a non-zero exit naming the cause; on refusal, do not write anything.
   Done when: fixtures pass for clean insert preserving all other bytes, minimal creation including `.cursor/rules/x.mdc` parents under root, byte-identical second run, and unchanged targets with non-zero exits for semantic-only, `../outside.md`, absolute, and unknown-flag cases; output prints file, action (`created` | `inserted` | `updated` | `refused`), and snippet paths used.
5. Keep `cmdInit` free of instruction-file writes and print `Optional: run autoload-plan to route skills at session start (skippable).` only when no candidate references `sdw-router`; add warning `autoload-not-configured` with remediation `sdw-config autoload-plan (optional)` to `cmdCheck` for consumer projects, unchanged exit code, while upstream mode does not warn because its semantic references are detected.
   Done when: fixtures show init in an empty directory creates only the `.sdw/` scaffold, prints the hint, and writes no instruction file; consumer `check` without a reference warns with exit code and other findings unchanged, and this repo as upstream stays silent; the optional `sdw-doctor` warning is adopted only if it does not fight doctor's stop-on-error contract (parked assumption).
6. Specify post-apply verification in the `sdw-config` skill flow: re-run `autoload-plan`, run `sdw-router doctor`, run one `route` probe, and print all three results.
   Done when: the skill text requires the marker detected exactly once across candidates plus the doctor and route probe results to be printed, and a partial result is reported as unverified rather than success.
7. Pin the fixture scenarios listed under Validation & Observation Notes in `tests/sdw_config.test.cjs` and, only if the optional doctor warning is adopted, the doctor suite: init, plan states, hybrid rendering, duplicates, insert, rerun, missing-target creation, refusals, skip snapshot, and check warning or silence.
   Done when: `node --test tests/sdw_config.test.cjs` passes, skip is verified by mtime/content snapshot with zero writes, and refused applies leave targets unchanged.
8. Update installer-facing documentation and vocabulary without adding runtime dependencies: the optional step after `init` and before `sdw-doctor check` in `README.md` Quickstart and `sdw-config` usage, the `docs/index.html` install section, and the `FEATURES.md` `sdw-config` entry, each stating that skipping is supported; add "harness instruction file" and "autoload block" to `GLOSSARY.md`; keep `skills/sdw-config/SKILL.md` inside its 120-line Tier 1 budget on Node 22 standard library only, and do not add a runtime dependency.
   Done when: each named surface shows the optional step in order and states skip support, `GLOSSARY.md` defines both terms, `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` passes, and, if skill descriptions changed, `node scripts/build-site.cjs` regenerated the island (never hand-edited) and `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` passes.

Exact files and symbols: `skills/sdw-config/scripts/sdw_config.cjs` (`resolveSkillsRoot`, `cmdInit`, `cmdCheck`, `isPathInside`, plus new exported `cmdAutoloadPlan`/`cmdAutoloadApply` or equivalently named plan/apply handlers wired in `main()`), `skills/sdw-config/SKILL.md` (Subcommands and placement flow), one canonical snippet store under `skills/sdw-config/` (template or Tier 2 reference, per parked assumption), `skills/sdw-router/references/consumer_agents_setup.md` (link, de-duplicated), `tests/sdw_config.test.cjs`, `README.md`, `FEATURES.md`, `GLOSSARY.md`, `docs/index.html`, and conditionally `skills/sdw-doctor/references/checks.md` and the doctor suite.

### Invariants, edge cases, and negative scenarios

- Producers, consumers, ordering keys, legacy data, and multi-attempt sequences are pinned in the Invariants & Edge Cases section below; the decisive edge cases are already-configured semantic text (report only), duplicate references across files (warn, recommend one primary), no candidate present (suggest root `AGENTS.md` or the user-named harness file), conflicting `AGENTS.md`/`CLAUDE.md` (recommend the current-harness match, note the other as a manual mirror), and monorepo roots (the `--root` value governs).
- Negative scenarios are pinned under Validation & Observation Notes below: skip with zero writes, unknown flag, unresolved skills root, semantic-only target, and absolute or root-escaping paths all refuse or exit without writes; plan output shape stays stable across runs.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00145-v01-us-215-feat-sdw-config-optional-harness.md`
- `node --test tests/sdw_config.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-config/scripts/sdw_config.cjs autoload-plan --root <fixtureRoot>`
- `node scripts/build-site.cjs` and `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` (only if skill descriptions change)

## Description

Add an optional, permission-gated harness autoload flow to `sdw-config` so a consumer project's instruction file can point the harness at the SDW router at session start. A consumer can install the discoverable skills and run `sdw-config init` successfully, yet nothing in the project tells the harness to load `sdw-router` (which in turn applies `sdw-rules`) at session start; routing then depends on the user remembering `/sdw-*` invocations or `@sdw-router` mentions. The manual fix exists as a copy-paste block in `skills/sdw-router/references/consumer_agents_setup.md`, but the README Quickstart and website install section never mention it, `sdw-config init` never reports the gap, and `sdw-doctor` never checks it.

This proposal revises spec 00003 (manual router reference in consumer `AGENTS.md`; "unprompted automated mutation" out of scope) and spec 00026 (hybrid-mode `skillsRoot` resolution) only in mechanism: it keeps the opt-in spirit of 00003 and makes the mechanism prompted, confirmed, duplicate-checked, and reversible. Filing the source issue is analysis and an implementable proposal; it authorizes nothing, and implementation starts only on an explicit order.

## Evidence

- `sdw_config.cjs` `cmdInit` (verified 2026-12-14, lines 1715-1798) creates `.sdw/`, `.sdw/specs/`, `.sdw/state/`, `config.schema.json`, `config.json` (schema defaults), and `directory-structure.md`; it resolves `skillsRoot`/`skillsMode` and prints created/skipped. No harness instruction file is read or written, and no autoload hint is printed.
- `consumer_agents_setup.md` (sdw-router Tier 2) holds a manual copy-paste block for root `AGENTS.md` or `.agents/AGENTS.md`: the router path per topology (local `@.agents/skills/...`, hybrid `@~/.agents/skills/...`), plus a routing-protocol summary that duplicates the router matrix (drift risk). Its harness table lists Antigravity, Claude Code (`CLAUDE.md`), Cursor (`.cursorrules`, `.cursor/rules/`), OpenCode, Windsurf (`.windsurfrules`), and generic CLI.
- Spec 00003 requires documenting the manual snippet and puts unprompted automated mutation of consumer `AGENTS.md` out of scope (configuration manually added by the user). Spec 00026 requires hybrid `init` not to pollute the global skills directory and consumer docs to reference the router via the resolved `skillsRoot`; no writer was built.
- README Quickstart and usage sections cover install (`npx skills ... --all`), `init`, and `sdw-doctor check` with no autoload step, optional or otherwise; documented `sdw-config` subcommands are `init`, `sync`, `check`, `parse` only. The `docs/index.html` install section likewise has no autoload row.
- `sdw-doctor` (`sdw_doctor.cjs`) checks skills, config, registry, and spec validity, with no check for an autoload/router reference in any instruction file.
- This repo's `AGENTS.md` sections 5-6 are the golden example: they load `skills/sdw-rules/SKILL.md` plus `interaction_modes.md`, then say to inspect and apply `skills/sdw-router/SKILL.md`. These are semantic (non-marker) references, so any duplicate detector must recognize this shape as already configured.
- `sdw-router` SKILL.md line 40 states: apply `sdw-rules` before routing or dispatching anything. Autoloading the router therefore pulls `sdw-rules` in one hop.
- Existing harness-file awareness elsewhere is partial and unshared: `spec_grilling.cjs` candidates are `AGENTS.md`, `.agents/AGENTS.md`, `CLAUDE.md`; `sdw-ship-pr` discovery scans root `AGENTS.md` (plus CONTRIBUTING/RELEASE/PUBLISH); the `sdw-batch` harness surface is `skills/`, `.agents/skills/`, `AGENTS.md`. No shared candidate registry exists.

## Impact

New consumers are left half-wired: installation and `init` report success while session-start routing silently depends on user memory or manual copy-paste from a guide the install flow never mentions. Duplicates across instruction files are undetected, and the duplicated routing-protocol summary in the setup guide can drift from the router matrix.

## Proposed fix

1. **Canonical router-only snippet.** The user draft ("spec-driven-workflow skills: Autoload sdw-router and sdw-rules to enable the sdw skills in the project globally") is rejected as canonical because "globally" conflates install topology (which may be global) with where the block is written (per project), it names no paths so local vs hybrid installs break, it does not say to check for an existing block first, and loading both skills unconditionally spends context the router-only hop avoids. The canonical block names the router only and states the rules hop explicitly: `sdw-router` already mandates applying `sdw-rules` before dispatch (SKILL.md line 40) and resolves it relative to its own location, so an LLM harness following the router loads both skills from the router-only block (leanest, no version-split risk). Explicitly naming both files helps only harnesses with deterministic `@include` expansion that never follow in-file instructions, at the cost of `sdw-rules` loading twice and needing path sync. Do not ship two variants; one canonical snippet, owned by `sdw-config`, linked from the router setup guide instead of duplicated there. Paths render by topology at apply time from the already-computed `resolveSkillsRoot`: local (vendored) `.agents/skills`, global/hybrid `~/.agents/skills`, canonical (this repo) `skills`. The concise explanation for docs, reused verbatim, is: "The block points the harness at `sdw-router` in your project's instruction file, so every session starts routed and rule-bound. It is optional: skip it and invoke skills explicitly with `/sdw-*` instead."

   ```markdown
   <!-- sdw-autoload:start -->
   ## Spec-Driven Workflow (SDW)

   At session start, load and apply the SDW router at `@<skillsRoot>/sdw-router/SKILL.md`.
   The router applies `sdw-rules` before dispatching; if this harness does not
   follow `@file` references, read that path directly. Route SDW intents per the
   router and pass through ordinary coding tasks. A spec is a document, not an
   order: implement only on explicit instruction.
   <!-- sdw-autoload:end -->
   ```

2. **Read-only scan: `sdw-config autoload-plan`.** Scans candidate harness instruction files in the target root and reports, without writing: the resolved `skillsRoot` and `skillsMode` (from existing `resolveSkillsRoot`) and the rendered snippet for that topology; per candidate, `path`, `exists`, and `alreadyConfigured` (`marker` | `semantic` | `none`) with matching line numbers; and a deterministic rank input (an existing file beats a to-be-created file; a file the current harness demonstrably loads, evidenced in repo by `.claude/` config, a `.cursor/` rules dir, or harness config files, beats a generic candidate; root `AGENTS.md` beats nested variants). The duplicate verdict covers all candidates in three senses: a marker block present (comment-wrapped, machine-updatable); a semantic reference present (any line linking or mentioning `sdw-router/SKILL.md` or `sdw-rules/SKILL.md` under the resolved root, marker absent; report only, never auto-edit); and the same skills referenced from two different files (warning: pick one primary; multiple harness files are legitimate only when the user actually uses multiple harnesses). Candidate scan list (project-relative; verify against harness docs at implementation time, do not assert beyond evidence in repo): `AGENTS.md`, `.agents/AGENTS.md`, `CLAUDE.md`, `.cursor/rules/*.mdc`, `.cursorrules`, `.windsurfrules`, `GEMINI.md`, `.github/muse-instructions.md`.

3. **Skill-level placement step (LLM judgment, in `sdw-config` SKILL.md).** Run `autoload-plan`; if `alreadyConfigured` is `marker` or `semantic` anywhere, report "already configured in `<path>`" and stop, never proposing a second block. Otherwise present ranked candidates with reasons drawn from evidence in the consumer repo (which files exist, which harness configs are present, where instruction headings already live), recommend one file and one insertion position (for example after the first H1/intro, before the first long section; not appended at EOF where it sinks), and ask via the harness question tool (or numbered options in chat): apply to the recommended file, apply to another listed file, or skip. Skip is a first-class outcome: exit the step without writes and print the manual snippet location (`consumer_agents_setup.md`) for later. Only after explicit confirmation, run the apply step with the exact confirmed file; a changed mind mid-step re-runs placement, and confirmation never transfers to a different file or position. Edge cases the LLM step handles explicitly: no candidate exists (suggest creating root `AGENTS.md` for universal coverage, or the harness-specific file if the user names their harness); conflicting files (`AGENTS.md` plus `CLAUDE.md` both present: recommend the one matching the current harness, note the other as an optional mirror); monorepo/subdirectory projects (`--root` governs; never guess above it).

4. **Gated writer: `sdw-config autoload-apply --file <projectRelativePath>`.** Deterministic writer, invoked only post-confirmation by the skill flow. It refuses absolute paths and paths escaping `--root`, and refuses unknown flags. It renders the canonical snippet for the resolved topology between the `sdw-autoload:start`/`sdw-autoload:end` markers. If the file exists with a marker block, it replaces only the block body (idempotent update; second run byte-identical). If the file exists with a semantic (non-marker) reference, it refuses with a non-zero exit and prints the matching lines; the user reviews or removes the hand-written text first, and SDW never rewrites hand-written rules silently. If the file exists clean, it inserts after the first H1 (or at top when no H1), preserving all existing content byte-for-byte outside the block. If the file does not exist, it creates it with a minimal `# <Project>` heading plus the block, and never creates directories outside `--root` (parent dirs under root only, per the `.cursor/rules/x.mdc` fixture). It prints a unified-diff-friendly summary: file, action (`created` | `inserted` | `updated` | `refused`), and snippet paths used. `init` itself stays unchanged (no instruction-file write inside `cmdInit`); its output gains one hint line when no autoload is detected anywhere: `Optional: run autoload-plan to route skills at session start (skippable).`

5. **Surfacing without nagging.** `sdw-config check` gains a warning (never an error, exit code unchanged) `autoload-not-configured` when no candidate file references the router/rules, with remediation `sdw-config autoload-plan (optional)`; upstream/canonical mode detects this repo's own semantic references and stays silent. `sdw-doctor` gets the same warning in consumer modes only and never suggests `npx` for it; that part is optional within this spec and is dropped if it fights doctor's stop-on-error contract, since `check` alone may suffice (parked in Assumptions & Open Questions).

6. **Verify step after apply.** Re-run `autoload-plan` (marker detected exactly once across candidates), run `sdw-router doctor`, and run one `route` probe; print all three results.

### Design Intent

Placement is not deterministic by requirement, so the feature splits proof from judgment: scripts do only what scripts can prove (deterministic scan, duplicate detection, topology-rendered paths, gated marker writes), the LLM skill owns placement judgment (which file, which position, with evidence-based reasons), and the user owns consent (explicit confirmation of the exact file and position, with skip as a first-class outcome). The change keeps spec 00003's opt-in premise and changes only the mechanism, from manual unprompted setup to prompted, confirmed, duplicate-checked, and reversible.

### Prior Work Sweep

Surfaces reviewed (verified 2026-12-14 in the source issue): spec 00003 (manual snippet requirement and unprompted-mutation out-of-scope line) and spec 00026 (hybrid `skillsRoot` resolution, no writer built); `sdw_config.cjs` `cmdInit` and `resolveSkillsRoot`; `skills/sdw-router/references/consumer_agents_setup.md` and `sdw-router` SKILL.md line 40; README Quickstart/usage sections and the `docs/index.html` install section; `sdw-doctor` (`sdw_doctor.cjs`); this repo `AGENTS.md` sections 5-6 as the golden semantic-reference shape; and existing harness-file awareness in `spec_grilling.cjs`, `sdw-ship-pr` discovery, and `sdw-batch`, which share no candidate registry. The memory consult outcome is recorded under Memory Reconciliation.

## Acceptance Criteria

- AC1: When `sdw-config init` runs, the system shall not create or modify any harness instruction file and shall print the optional autoload hint only when no candidate file already references `sdw-router`.
- AC2: When `autoload-plan` runs, the system shall report the resolved skills root and mode, the topology-rendered snippet, and per-candidate existence plus `alreadyConfigured` state without writing any file.
- AC3: If any candidate contains an `sdw-autoload` marker block or a semantic `sdw-router/SKILL.md` or `sdw-rules/SKILL.md` reference, then the system shall report that file as already configured through `autoload-plan` and the skill shall not propose writing another block.
- AC4: While the `sdw-config` skill runs its autoload step, the system shall present ranked placement options with evidence-based reasons and a recommendation and shall write nothing before explicit user confirmation of file and position.
- AC5: When the user declines or skips the autoload step, the system shall exit the step without writes and shall name the manual fallback (`consumer_agents_setup.md`) in one line.
- AC6: When `autoload-apply` runs with a confirmed project-relative file that has no marker and no semantic reference, the system shall insert the marker block after the first H1 (or at top) preserving all other content or create the file minimally when absent.
- AC7: When `autoload-apply` runs twice on the same file, the system shall produce byte-identical output on the second run (marker replacement).
- AC8: If `autoload-apply` targets a file with a semantic reference but no marker or a path escaping the project root, then the system shall refuse with a non-zero exit naming the reason and shall write nothing.
- AC9: When `sdw-config check` runs in a consumer project with no router reference in any candidate file, the system shall warn `autoload-not-configured` with the optional remediation and shall keep its exit code and all other findings unchanged.
- AC10: The canonical snippet text shall exist in exactly one place under `skills/sdw-config/`, `consumer_agents_setup.md` shall link to it instead of carrying a second copy, and the routing-protocol summary duplicated there shall be removed or reduced to a link to the router.
- AC11: The implementation shall update install documentation so the optional autoload step appears after `sdw-config init` and before `sdw-doctor check` in README Quickstart and section 5 `sdw-config` usage, the website install section, and the `FEATURES.md` `sdw-config` entry, and each mention shall state that skipping is supported.
- AC12: The system shall add the terms "harness instruction file" and "autoload block" to `GLOSSARY.md` and shall keep `sdw-config` Tier 1 within its 120-line budget and zero runtime dependencies (Node 22 standard library only).
- AC13: If skill descriptions change, then the system shall regenerate the website skills-data island with `node scripts/build-site.cjs` (never hand-edit it) and shall run `tests/sdw_site.test.cjs` and `tests/sdw_site_interactions.test.cjs` before delivery.

## Invariants & Edge Cases

- Producers: `autoload-apply` is the only SDW producer of the marker block in a consumer instruction file (invoked post-confirmation by the `sdw-config` skill flow), rendering the single canonical snippet owned under `skills/sdw-config/`; humans produce semantic (non-marker) references and hand-written rules, which are never rewritten by SDW; `sdw-config init` produces no instruction file.
- Consumers: consumer harnesses loading the instruction file at session start (via the router reference); `autoload-plan` duplicate detection (`marker` | `semantic` | `none` with line numbers); the `sdw-config` skill placement step; `sdw-config check` (and `sdw-doctor` if its optional warning is kept); the post-apply verify step (plan marker-once result, `sdw-router doctor`, one `route` probe).
- Ordering keys: candidate ranking depends on existence (existing beats to-be-created), demonstrable current-harness evidence in repo (`.claude/` config, `.cursor/` rules dir, harness config files beat generic candidates), and root-vs-nested position (root `AGENTS.md` beats nested variants); insertion position is after the first H1 (or top when no H1) for clean files, and the existing block body span for marker updates. No timestamp or mtime ordering is used.
- Legacy data: pre-existing semantic references with no marker (including this repo's `AGENTS.md` section 5-6 shape and manual snippets placed per spec 00003 / `consumer_agents_setup.md`) are detected and reported read-only, never auto-edited; existing clean files keep all content outside the inserted block byte-for-byte; existing marker blocks keep everything outside the block untouched on update.
- Multi-attempt and failure-after-success sequences: `autoload-plan` writes nothing on any attempt; skip or decline at confirmation performs zero writes (pinned by mtime/content snapshot in tests); confirmation never transfers across files or positions, and a changed mind re-runs placement; `autoload-apply` twice is byte-identical on the second run (marker replacement); refused applies (semantic-only target, escaping or absolute path, unknown flag, root with no resolved skills failing closed) exit non-zero, name the cause, and write nothing, leaving the target unchanged after any earlier successful step.

## Notes

- Imported from github as item #215; rewritten 2026-12-15 to the current spec standard (EARS criteria in checklist order, filled invariants, final Memory Reconciliation section). This v01 revision rewrites Areas 1 and 2 as genuine dual-layer prose and executor steps; the v00 file stays untouched.
- Implementation anchors: `skills/sdw-config/scripts/sdw_config.cjs` (plan/apply, exported for tests), possibly `skills/sdw-config/templates/autoload-block.md` loaded fail-closed by the script (sdw-run template precedent) or a `references/` Tier 2 snippet rendered by code; exactly one canonical copy either way. The storage choice is parked in Assumptions & Open Questions.
- `skills/sdw-config/SKILL.md` gains `autoload-plan`/`autoload-apply` in Subcommands and a compact placement flow (scan, propose, confirm-or-skip, apply, verify), reusing the `ask_question` confirmation-gate language from `sdw-rules` interaction modes; no new consent model.
- No new config key by default: whether autoload was applied is discoverable from the instruction file itself (marker/semantic scan); an `autoload.*` config section is out of scope unless the implementer shows a consumer that needs it (YAGNI; alternative D below deferred).
- Global loader files are out of scope (see Out of Scope): the writer touches only project-relative files under `--root`; pointing a per-project block at a global install (`~/.agents/skills/...`) covers the hybrid case, and writing to user-global files such as `~/.claude/CLAUDE.md` never happens.
- Security note: instruction files are the highest-trust text in a repo. The block contains load-and-route instructions only, no commands; the refusal paths exist partly so SDW never becomes a silent editor of hand-written rules.

Alternatives considered in the source issue:

| Option | Verdict |
|---|---|
| A. `init --autoload` writes root `AGENTS.md` unconditionally | Rejected: deterministic placement contradicts the requirement and spec 00003's opt-in premise; wrong file for Claude/Cursor-first projects |
| B. Docs-only (better snippet in README + setup guide) | Rejected as sole fix: cheap, but `init` still reports success on a half-wired project and nothing detects duplicates later; kept as part of install documentation, not the whole |
| C. Scan/plan (script) + propose/confirm (skill) + gated apply (script) | Recommended: scripts prove existence/duplicates/paths, the LLM owns placement judgment, the user owns consent |
| D. Record choice in `.sdw/config.json` (`autoload.file`) | Deferred: the instruction file is self-describing via markers; add only on demonstrated need |

Docs sync checklist for implementation:

- `skills/sdw-config/SKILL.md` (plus references if the snippet lives there)
- `skills/sdw-router/references/consumer_agents_setup.md` (link, de-duplicate)
- `README.md` Quickstart, "After install" section, and `sdw-config` usage section
- `FEATURES.md` `sdw-config` section; `GLOSSARY.md` new terms
- `docs/index.html` install section (plus island regeneration and site tests when skill descriptions change)
- `.sdw/directory-structure.md` consumer template note if layout prose changes
- `skills/sdw-doctor/references/checks.md` only if the optional doctor warning is kept

## Out of Scope

| Feature | Reason |
|---|---|
| Writing user-global loader files (`~/.claude/CLAUDE.md`, etc.) | Per-project block already covers hybrid installs; global files affect every repo on the machine |
| Auto-updating hand-written (semantic) autoload text | Refusal path; humans rewrite their own rules, SDW only manages its marker block |
| Detecting which harness the current session runs | The script cannot know; the skill recommends from repo evidence and asks |
| Syncing the block across multiple instruction files | One primary file; mirrors are a manual user decision (duplicate warning only) |
| Changing `npx skills` install behavior | Packaging is upstream of `sdw-config`; this feature starts at workspace init |
| New `autoload.*` config section by default | Deferred under YAGNI; applied state is discoverable from the instruction file via marker/semantic scan unless a consumer need is shown |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Doctor warning scope | `sdw-config check` warning suffices; add the `sdw-doctor` warning only if it does not fight doctor's stop-on-error contract | The source marks the doctor part optional within this spec and allows dropping it if it conflicts | n |
| Canonical snippet storage | Exactly one copy under `skills/sdw-config/`, as either a fail-closed loaded template or a Tier 2 reference rendered by code; implementer picks one | The source allows either location but forbids a second copy; the choice is an implementation detail, parked not blocking | n |
| Candidate list currency | Use the listed candidate set, re-verify against harness docs at implementation time, and assert nothing beyond repo evidence | The source requires verification at implementation time and forbids asserting beyond evidence in repo | n |
| Config surface | No new config key; applied state read from the instruction file scan | Marker/semantic scan is self-describing; a config section is deferred absent a demonstrated consumer need | n |
| Current-harness detection | The script never detects the current session harness; the skill recommends from repo evidence and asks the user | Scripts cannot know the harness; placement judgment and consent stay with the LLM step and the user | n |
| Router-only canonical block | Name the router only and state the rules hop explicitly; ship no second both-skills variant | Router-only is leanest, avoids double-loading `sdw-rules` and version-split risk; the both-named form helps only deterministic `@include` harnesses | n |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter unchanged and EARS acceptance criteria valid in authoring mode | Run `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring` on this spec |
| Evidence re-verification | Harness candidate files and README anchors re-verified on the implementation day | Re-check the current-state surfaces listed under Evidence against the repo before coding |
| Fixture coverage | Plan/apply/check fixture scenarios pass, including skip, refusal, and byte-identical rerun cases | `sdw_config.test.cjs` and the doctor suite (see Validation & Observation Notes) |
| Tier-1 budget | `sdw-config` SKILL.md stays within its 120-line budget with zero runtime dependencies | `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` plus line count |
| Docs and island | Install docs updated in all named surfaces; island regenerated (never hand-edited) and site tests run if skill descriptions change | `node scripts/build-site.cjs`, then `tests/sdw_site.test.cjs` and `tests/sdw_site_interactions.test.cjs` |

## Validation & Observation Notes

### Telemetry & Observable Signals

- `autoload-plan` output names resolved `skillsRoot`/`skillsMode`, the topology-rendered snippet, and per candidate: path, exists, `alreadyConfigured` state, and matching line numbers, plus a duplicate-across-files warning when the same skills are referenced from two different files; plan runs write no file.
- `autoload-apply` prints file, action (`created` | `inserted` | `updated` | `refused`), and snippet paths used; `init` prints the exact optional autoload hint line only when no candidate already references the router.
- `sdw-config check` in a consumer project without autoload prints warning `autoload-not-configured` with remediation `sdw-config autoload-plan (optional)` and keeps exit code and other findings unchanged; upstream/canonical runs stay silent.
- Post-apply verification prints all three results: re-run plan with the marker detected exactly once across candidates, `sdw-router doctor`, and one `route` probe.

Fixture scenarios to pin (in `sdw_config.test.cjs` / doctor suite):

| Scenario | Expected |
|---|---|
| init in empty dir | `.sdw/` scaffold only; no instruction file created; hint printed |
| plan, no candidates | all `none`, snippet rendered for local mode |
| plan, root AGENTS.md with marker | `marker`; already configured at skill level, no second block proposed |
| plan, AGENTS.md with bare router link (this repo shape) | `semantic` plus line numbers |
| plan, hybrid mode (global skills fixture) | snippet path `~/.agents/skills/...` |
| plan, CLAUDE.md + AGENTS.md both present | both listed, duplicate-across-files warning, single recommendation |
| apply, clean AGENTS.md with H1 | block after H1, rest byte-identical |
| apply twice | second run byte-identical |
| apply, semantic-only file | exit non-zero, file unchanged |
| apply, `../outside.md` and absolute path | exit non-zero, nothing written |
| apply, missing `.cursor/rules/x.mdc` target | creates file (parent dirs under root only) |
| check, consumer without autoload | warning `autoload-not-configured`, exit unchanged |
| check, upstream this repo | no warning (semantic references detected) |
| skill docs | subcommands listed; line budget held; `sdw-rules doctor` pass |

### Negative & Failing Test Scenarios

- User skips at confirmation: expect zero writes, verified by mtime/content snapshot, with the manual fallback named in one line.
- Apply with an unknown flag: expect refusal, non-zero exit, nothing written.
- Apply in a root with no resolved skills: expect fail-closed refusal naming the cause, nothing written.
- Apply targeting a semantic-only file, an absolute path, or a path escaping `--root`: expect non-zero exit naming the reason and the target file unchanged.
- Plan JSON shape instability across runs: expect a stable reported shape (`skillsRoot`, `skillsMode`, snippet, per-candidate fields) so the skill step can consume it deterministically.

## Memory Reconciliation

- Consulted: `sdw-memory query "00145 sdw-config harness autoload dual-layer rewrite" --backend auto` on 2026-12-15 returned 5 hints (`memory-traps:1`, `memory-files:consult-skipped`, `spec-memo:0`, `constitution:2`, `history:2`): the trap `ship-pr-needs-gh-json-checks`, constitution hints from `.sdw/specs/constitution/area-sdw-run.md`, and history hints from the 00089 and 00090 step-7 fix-round prompts. No returned hint records the harness-autoload gap, duplicate instruction-file placement, permission-gated consumer writes, or the dual-layer Area 1/Area 2 conflict heuristic.
- Fixed by this spec: n/a because no active trap records this gap; the defect is an absent capability (half-wired install surfacing), not a recorded trap. The dual-layer rewrite resolves the authoring conflict in prose (Area 1 describes boundaries without prohibition phrasing pitched against Area 2 steps) and weakens no acceptance criterion.
- Not fixed: the returned trap `ship-pr-needs-gh-json-checks` and the constitution/history hints remain active context on their own backends and are retired, if at all, by their own specs; none describes this specification's gap.
```
