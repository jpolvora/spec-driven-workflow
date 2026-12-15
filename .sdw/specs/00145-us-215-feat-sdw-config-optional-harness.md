---
id: "215"
slug: 00145-us-215-feat-sdw-config-optional-harness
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

- Imported from github as item #215; rewritten 2026-12-15 to the current spec standard (EARS criteria in checklist order, filled invariants, final Memory Reconciliation section).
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

- `autoload-plan` output names resolved `skillsRoot`/`skillsMode`, the topology-rendered snippet, and per candidate: path, exists, `alreadyConfigured` state, and matching line numbers, plus a duplicate-across-files warning when the same skills are referenced from two files; plan runs write no file.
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

- Consulted: `sdw-memory query "00145 sdw-config harness autoload consumer instructions" --backend auto` on 2026-12-15 returned 5 hints (`memory-traps:1`, `memory-files:consult-skipped`, `spec-memo:0`, `constitution:2`, `history:2`): the trap `ship-pr-needs-gh-json-checks`, constitution hints from `.sdw/specs/constitution/area-agent-entrypoints.md`, and history hints from the 00080 and 00084 step-7 fix-round prompts. No returned hint records the harness-autoload gap, duplicate instruction-file placement, or permission-gated consumer writes.
- Fixed by this spec: n/a because no active trap records this gap; the defect is an absent capability (half-wired install surfacing), not a recorded trap.
- Not fixed: the returned trap `ship-pr-needs-gh-json-checks` and the constitution/history hints remain active context on their own backends and are retired, if at all, by their own specs; none describes this specification's gap.
