# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00154-sdw-config-optional-harness-autoload-pla
- **Run ID:** run-1797349708685-00154-sdw-config-optional-harn
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-15T15:48:29.576Z

## Harness Reload

- **Previous Slug:** 00153-affected-file-test-selection-completion-
- **Changed Files:**
  - `skills/sdw-config/references/config_spec.md`
  - `skills/sdw-run/SKILL.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-run/scripts/sandbox.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/scripts/state_manager.cjs`
  - `skills/sdw-run/templates/fixer-instructions.md`
  - `skills/sdw-run/templates/test-discipline.md`
  - `skills/sdw-ship-pr/references/ship_protocol.md`
- **At Head:** d9402dcf5e7307e47e3064bc2e92ec3d9b1739a5

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Goal: Give a freshly installed consumer project a simple, optional way to start each session routed through `sdw-router`, which applies `sdw-rules` before dispatch. This split (00145-a of issue 215) covers the core plan and apply flow: `sdw-config` scans candidate harness instruction files read-only, reports whether a candidate already points at the router or rules, recommends a placement with evidence, and, only after the person confirms the exact file and position, places a small marked block whose paths fit the install shape. Local AC1-AC7 map one-to-one to parent 00145-v01 AC1-AC7.
- **Test Plan:** User skips at confirmation: expect zero writes, verified by mtime/content snapshot, with the manual fallback named in one line.
- **Target Files:**
  - `skills/sdw-config/templates/autoload-block.md`
  - `skills/sdw-router/references/consumer_agents_setup.md`
  - `tests/sdw_config.test.cjs`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `.agents/AGENTS.md`
  - `.github/muse-instructions.md`
  - `skills/sdw-config/SKILL.md`
  - `.cursor/rules/x.mdc`
  - `templates/autoload-block.md`
  - `skills/sdw-doctor/references/checks.md`
  - `docs/index.html`
  - `skills/sdw-rules/SKILL.md`
  - `skills/sdw-router/SKILL.md`
  - `sdw-router/SKILL.md`
  - `sdw-rules/SKILL.md`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/constitution/area-sdw-run.md`

## Refined Spec Snapshot

```markdown
---
id: null
slug: 00154-sdw-config-optional-harness-autoload-pla
title: "sdw-config optional harness autoload plan and apply core flow (split 00145-a of issue 215)"
source: local
type: feature
status: draft
specDate: 2026-12-15
---

# Specification — sdw-config optional harness autoload plan and apply core flow (split 00145-a of issue 215)

## Part 1 — For humans

Goal: Give a freshly installed consumer project a simple, optional way to start each session routed through `sdw-router`, which applies `sdw-rules` before dispatch. This split (00145-a of issue 215) covers the core plan and apply flow: `sdw-config` scans candidate harness instruction files read-only, reports whether a candidate already points at the router or rules, recommends a placement with evidence, and, only after the person confirms the exact file and position, places a small marked block whose paths fit the install shape. Local AC1-AC7 map one-to-one to parent 00145-v01 AC1-AC7.

Why: Half-wired installs look finished, so routing misses surface only after sessions begin unrouted, and repeated copies of setup text can drift from the router matrix while readers stay unsure which instruction file the harness loads. Spec 00003 already endorsed a manual, user-added reference and set unprompted changes to consumer instruction files aside; spec 00026 already resolved hybrid installs through `skillsRoot`. This feature keeps that opt-in spirit and changes only the mechanism, towards a prompted, confirmed, duplicate-checked flow that a person can skip or reverse. Implementation still begins only on an explicit order.

User-visible change: After installation and `init`, a consumer who wants session-start routing runs a short guided step: a read-only scan shows the resolved skills root and mode, the rendered snippet, and candidate states, one placement is recommended with reasons, the person confirms the exact file or skips, and only a confirmed clean file receives the marked block. `init` itself writes no instruction file and prints an optional hint only when no candidate already references the router. A consumer who skips keeps today's explicit `/sdw-*` invocation style and sees the manual fallback path.

Scope: The core flow for parent AC1-AC7: `init` stays free of instruction-file writes and prints the optional autoload hint only when no candidate references `sdw-router`; read-only `autoload-plan` reports the resolved skills root and mode, the topology-rendered snippet, per-candidate existence plus `alreadyConfigured` state (`marker` | `semantic` | `none`) with matching line numbers, and the duplicate-across-files warning; the `sdw-config` skill owns the placement conversation (scan, propose, confirm-or-skip, apply, verify), reports marker or semantic references as already configured, recommends one file and position with evidence, and writes nothing before explicit confirmation; decline or skip exits with zero writes and names `consumer_agents_setup.md` as the manual fallback in one line; gated `autoload-apply` places the marker block after the first H1 (or at top) preserving all other content, creates absent files minimally under `--root`, and produces byte-identical output on a second run. The canonical snippet lives in exactly one store under `skills/sdw-config/`; the companion spec owns its dedup cleanup in `consumer_agents_setup.md`.

Out of scope: The companion spec `00155-harness-autoload-refusals-doctor-warning` (00145-b) owns parent AC8-AC13: apply refusal behavior, the `sdw-config check` warning, snippet single-source dedup in `consumer_agents_setup.md`, install documentation, glossary terms, Tier 1 budgets, and website island regeneration. Also outside this split: machine-wide loader files beyond the project, silent edits to hand-written guidance, live session-harness detection, automated mirroring of one block into several instruction files, upstream `npx skills` packaging, and a fresh configuration section absent a concrete consumer need.

Human-owned decisions: Each consumer decides whether a block belongs in their project at all, which instruction file receives it, and where it sits in that file; hand-written guidance remains theirs to revise. Choices left open for the implementer, within the boundaries in Area 2, are the single storage home for the snippet under `skills/sdw-config/`, re-verification of the candidate list against harness documentation on the implementation day, and whether any consumer need justifies recording the choice in configuration.

## Part 2 — For the implementing agent

### Steps

1. Place the canonical snippet in exactly one store under `skills/sdw-config/` (a fail-closed template loaded by the script at `skills/sdw-config/templates/autoload-block.md`, or a Tier 2 reference rendered by code; pick one) and load it fail-closed so `autoload-plan` and `autoload-apply` render the same router-only block for the resolved topology. Do not keep a second copy under `skills/sdw-router/references/consumer_agents_setup.md`; linking that guide and removing its duplicate summary belong to companion 00155.
   Done when: the single template or reference renders `<!-- sdw-autoload:start -->` through `<!-- sdw-autoload:end -->` with `@<skillsRoot>/sdw-router/SKILL.md` for local, global/hybrid, and canonical roots, the script fails closed when the template is missing, and `node --test tests/sdw_config.test.cjs` passes.

2. Add read-only `autoload-plan` to `skills/sdw-config/scripts/sdw_config.cjs`, reusing `resolveSkillsRoot` for `skillsRoot`/`skillsMode` and candidate ranking inputs (existence, demonstrable harness evidence, root over nested). Report the topology-rendered snippet, per-candidate `path`, `exists`, and `alreadyConfigured` (`marker` | `semantic` | `none`) with matching line numbers, and emit the duplicate-across-files warning when the same skills are referenced from two different files. The scan does not write any candidate file; candidate list is `AGENTS.md`, `.agents/AGENTS.md`, `CLAUDE.md`, `.cursor/rules/*.mdc`, `.cursorrules`, `.windsurfrules`, `GEMINI.md`, `.github/muse-instructions.md`, verified against harness evidence at implementation time.
   Done when: plan fixtures in `tests/sdw_config.test.cjs` show all-`none`, `marker`, `semantic` (the AGENTS.md sections 5-6 shape), hybrid `~/.agents/skills/...` rendering, and the duplicate-across-files warning, with a stable shape (`skillsRoot`, `skillsMode`, snippet, per-candidate fields) and unchanged fixture contents and mtimes.

3. Add the placement conversation to `skills/sdw-config/SKILL.md` (scan, propose, confirm-or-skip, apply, verify): when the plan reports `marker` or `semantic` anywhere, report "already configured in `<path>`" and do not propose a second block; otherwise offer ranked candidates with evidence-based reasons, recommend one file and one position (for example after the first H1/intro, not appended at EOF), and ask apply-here, apply-elsewhere, or skip before any write. State that confirmation covers the exact file and position only, a changed mind re-runs placement, and skip or decline exits with zero writes while naming `consumer_agents_setup.md` as the manual fallback in one line.
   Done when: the skill text, inside the 120-line Tier 1 budget, covers existing-file, conflicting `AGENTS.md`/`CLAUDE.md`, no-candidate (suggest root `AGENTS.md` or the user-named harness file), and monorepo (`--root` governs) cases, and states the confirmation boundary and skip outcome.

4. Specify post-apply verification in the `sdw-config` skill flow: re-run `autoload-plan`, run `sdw-router doctor`, run one `route` probe, and print all three results. Incomplete results are not reported as success.
   Done when: the skill text requires the marker detected exactly once across candidates plus the doctor and route probe results to be printed, and a partial result is reported as unverified rather than success.

5. Add gated `autoload-apply --file <projectRelativePath>` to `skills/sdw-config/scripts/sdw_config.cjs`, exported for tests, using `isPathInside` against `--root`. On a confirmed target with no marker and no semantic reference: an existing clean file gains the block after the first H1 (or at top when no H1), preserving all other bytes; an absent target is created minimally under `--root` with a `# <Project>` heading plus the block (parent dirs under root only, such as `.cursor/rules/x.mdc`); a marker target replaces only the block body. Output prints file, action (`created` | `inserted` | `updated`), and snippet paths used. Refusal behavior (semantic-only, absolute or escaping paths, unknown flag, unresolved skills root) belongs to companion 00155 and is not implemented in this split; the skill flow invokes apply only after confirmation of a clean target.
   Done when: fixtures pass for clean insert preserving all other bytes, minimal creation including `.cursor/rules/x.mdc` parents under root, marker update replacing only the block body, and byte-identical second run, with output naming file, action, and snippet paths used.

6. Keep `cmdInit` free of instruction-file writes and print `Optional: run autoload-plan to route skills at session start (skippable).` only when no candidate references `sdw-router`; the command does not modify any harness instruction file. The `sdw-config check` warning and any optional `sdw-doctor` warning belong to companion 00155 and are not part of this split.
   Done when: fixtures show init in an empty directory creates only the `.sdw/` scaffold, prints the hint, and writes no instruction file, while init in a project whose candidate already references `sdw-router` omits the hint and touches no instruction file.

7. Pin the core fixture scenarios listed under Validation & Observation Notes in `tests/sdw_config.test.cjs`: init hint presence and silence, plan states, hybrid rendering, duplicates, insert, rerun, missing-target creation, and skip snapshot. Do not include refusal, check-warning, doctor, or docs assertions in this split; companion 00155 owns those.
   Done when: `node --test tests/sdw_config.test.cjs` passes, skip is verified by mtime/content snapshot with zero writes, plan runs leave fixture contents and mtimes unchanged, and an existing clean target keeps all bytes outside the block identical.

Exact files and symbols: `skills/sdw-config/scripts/sdw_config.cjs` (`resolveSkillsRoot`, `cmdInit`, `isPathInside`, plus new exported `cmdAutoloadPlan`/`cmdAutoloadApply` or equivalently named plan/apply handlers wired in `main()`), `skills/sdw-config/SKILL.md` (Subcommands and placement flow), one canonical snippet store under `skills/sdw-config/` (`templates/autoload-block.md` or a Tier 2 reference, fail-closed), and `tests/sdw_config.test.cjs`. Companion 00155 owns `skills/sdw-router/references/consumer_agents_setup.md` dedup/link, `cmdCheck`, `skills/sdw-doctor/references/checks.md`, `README.md`, `FEATURES.md`, `GLOSSARY.md`, and `docs/index.html`.

### Evidence

- `sdw_config.cjs` `cmdInit` (verified 2026-12-14, lines 1715-1798) creates `.sdw/`, `.sdw/specs/`, `.sdw/state/`, `config.schema.json`, `config.json` (schema defaults), and `directory-structure.md`; it resolves `skillsRoot`/`skillsMode` and prints created/skipped. No harness instruction file is read or written, and no autoload hint is printed.
- `consumer_agents_setup.md` (sdw-router Tier 2) holds a manual copy-paste block for root `AGENTS.md` or `.agents/AGENTS.md`: the router path per topology (local `@.agents/skills/...`, hybrid `@~/.agents/skills/...`), plus a routing-protocol summary that duplicates the router matrix (drift risk, removed by companion 00155). Its harness table lists Antigravity, Claude Code (`CLAUDE.md`), Cursor (`.cursorrules`, `.cursor/rules/`), OpenCode, Windsurf (`.windsurfrules`), and generic CLI.
- Spec 00003 requires documenting the manual snippet and puts unprompted automated mutation of consumer `AGENTS.md` out of scope (configuration manually added by the user). Spec 00026 requires hybrid `init` not to pollute the global skills directory and consumer docs to reference the router via the resolved `skillsRoot`; no writer was built.
- This repo's `AGENTS.md` sections 5-6 are the golden example: they load `skills/sdw-rules/SKILL.md` plus `interaction_modes.md`, then say to inspect and apply `skills/sdw-router/SKILL.md`. These are semantic (non-marker) references, so the duplicate detector must recognize this shape as already configured.
- `sdw-router` SKILL.md line 40 states: apply `sdw-rules` before routing or dispatching anything. Autoloading the router therefore pulls `sdw-rules` in one hop.
- Existing harness-file awareness elsewhere is partial and unshared: `spec_grilling.cjs` candidates are `AGENTS.md`, `.agents/AGENTS.md`, `CLAUDE.md`; `sdw-ship-pr` discovery scans root `AGENTS.md` (plus CONTRIBUTING/RELEASE/PUBLISH); the `sdw-batch` harness surface is `skills/`, `.agents/skills/`, `AGENTS.md`. No shared candidate registry exists.

### Acceptance Criteria

Parent mapping: local AC1-AC7 correspond one-to-one to parent spec `00145-v01-us-215-feat-sdw-config-optional-harness.md` AC1-AC7; parent AC8-AC13 belong to companion `00155-harness-autoload-refusals-doctor-warning.md`.

- AC1: When `sdw-config init` runs, the system shall not create or modify any harness instruction file and shall print the optional autoload hint only when no candidate file already references `sdw-router`.
- AC2: When `autoload-plan` runs, the system shall report the resolved skills root and mode, the topology-rendered snippet, and per-candidate existence plus `alreadyConfigured` state without writing any file.
- AC3: If any candidate contains an `sdw-autoload` marker block or a semantic `sdw-router/SKILL.md` or `sdw-rules/SKILL.md` reference, then the system shall report that file as already configured through `autoload-plan` and the skill shall not propose writing another block.
- AC4: While the `sdw-config` skill runs its autoload step, the system shall present ranked placement options with evidence-based reasons and a recommendation and shall write nothing before explicit user confirmation of file and position.
- AC5: When the user declines or skips the autoload step, the system shall exit the step without writes and shall name the manual fallback (`consumer_agents_setup.md`) in one line.
- AC6: When `autoload-apply` runs with a confirmed project-relative file that has no marker and no semantic reference, the system shall insert the marker block after the first H1 (or at top) preserving all other content or create the file minimally when absent.
- AC7: When `autoload-apply` runs twice on the same file, the system shall produce byte-identical output on the second run (marker replacement).

### Invariants & Edge Cases

- Producers: `autoload-apply` is the only SDW producer of the marker block in a consumer instruction file (invoked post-confirmation by the `sdw-config` skill flow), rendering the single canonical snippet owned under `skills/sdw-config/`; humans produce semantic (non-marker) references and hand-written rules, which are never rewritten by SDW; `sdw-config init` produces no instruction file.
- Consumers: consumer harnesses loading the instruction file at session start (via the router reference); `autoload-plan` duplicate detection (`marker` | `semantic` | `none` with line numbers); the `sdw-config` skill placement step; the post-apply verify step (plan marker-once result, `sdw-router doctor`, one `route` probe). Check and doctor consumers belong to companion 00155.
- Ordering keys: candidate ranking depends on existence (existing beats to-be-created), demonstrable current-harness evidence in repo (`.claude/` config, `.cursor/` rules dir, harness config files beat generic candidates), and root-vs-nested position (root `AGENTS.md` beats nested variants); insertion position is after the first H1 (or top when no H1) for clean files, and the existing block body span for marker updates. No timestamp or mtime ordering is used.
- Legacy data: pre-existing semantic references with no marker (including this repo's `AGENTS.md` section 5-6 shape and manual snippets placed per spec 00003 / `consumer_agents_setup.md`) are detected and reported read-only, never auto-edited; existing clean files keep all content outside the inserted block byte-for-byte; existing marker blocks keep everything outside the block untouched on update.
- Multi-attempt and failure-after-success sequences: `autoload-plan` writes nothing on any attempt; skip or decline at confirmation performs zero writes (pinned by mtime/content snapshot in tests); confirmation never transfers across files or positions, and a changed mind re-runs placement; `autoload-apply` twice is byte-identical on the second run (marker replacement), leaving the file unchanged after the first successful write. Refusal sequences for semantic-only, escaping or absolute paths, unknown flags, and unresolved-skills roots belong to companion 00155.
- Edge cases: already-configured semantic text is report-only; duplicate references across files warn and recommend one primary; no candidate present suggests root `AGENTS.md` or the user-named harness file; conflicting `AGENTS.md`/`CLAUDE.md` recommends the current-harness match and notes the other as a manual mirror; monorepo roots are governed by the `--root` value.

### Notes

- Imported from github item #215; split from parent spec `00145-v01-us-215-feat-sdw-config-optional-harness.md` on 2026-12-15 into 00154 (00145-a, parent AC1-AC7) and companion 00155 (00145-b, parent AC8-AC13). No scope beyond parent AC1-AC7 is introduced.
- Implementation anchors: `skills/sdw-config/scripts/sdw_config.cjs` (plan/apply, exported for tests), `skills/sdw-config/templates/autoload-block.md` loaded fail-closed by the script (sdw-run template precedent) or a `references/` Tier 2 snippet rendered by code; exactly one canonical copy either way, with the storage choice parked in Assumptions & Open Questions.
- `skills/sdw-config/SKILL.md` gains `autoload-plan`/`autoload-apply` in Subcommands and a compact placement flow (scan, propose, confirm-or-skip, apply, verify), reusing the `ask_question` confirmation-gate language from `sdw-rules` interaction modes; no new consent model.
- No new config key by default: whether autoload was applied is discoverable from the instruction file itself (marker/semantic scan); an `autoload.*` config section is out of scope unless the implementer shows a consumer that needs it (YAGNI; alternative D in parent deferred).
- Global loader files are out of scope: the writer touches only project-relative files under `--root`; pointing a per-project block at a global install (`~/.agents/skills/...`) covers the hybrid case, and writing to user-global files such as `~/.claude/CLAUDE.md` never happens.
- Security note: instruction files are the highest-trust text in a repo. The block contains load-and-route instructions only, no commands; semantic references are steering only and SDW never silently edits hand-written rules.
- Companion dependency: `00155-harness-autoload-refusals-doctor-warning.md` owns apply refusals (semantic-only, absolute/escaping paths, unknown flags, unresolved skills root), `sdw-config check` warning `autoload-not-configured`, snippet single-source dedup in `consumer_agents_setup.md`, install docs, glossary terms, Tier 1 budgets, and site island regeneration. This split's apply happy path runs only on confirmed no-marker/no-semantic targets.

## Out of Scope

| Feature | Reason |
|---|---|
| Apply refusal behavior for semantic-only targets, escaping/absolute paths, unknown flags, and unresolved skills root | Owned by companion 00155 (00145-b, parent AC8-AC13) |
| `sdw-config check` warning and optional `sdw-doctor` warning | Owned by companion 00155 (00145-b, parent AC9) |
| Snippet single-source dedup and link in `consumer_agents_setup.md` | Owned by companion 00155 (00145-b, parent AC10); this split creates only the single store under `skills/sdw-config/` needed for plan/apply rendering |
| Install docs, glossary terms, Tier 1 budgets, and website island regeneration | Owned by companion 00155 (00145-b, parent AC11-AC13) |
| Writing user-global loader files (`~/.claude/CLAUDE.md`, etc.) | Per-project block already covers hybrid installs; global files affect every repo on the machine |
| Auto-updating hand-written (semantic) autoload text | Humans rewrite their own rules; SDW manages only its marker block (refusal belongs to companion 00155) |
| Detecting which harness the current session runs | The script cannot know; the skill recommends from repo evidence and asks |
| Syncing the block across multiple instruction files | One primary file; mirrors are a manual user decision (duplicate warning only) |
| Changing `npx skills` install behavior | Packaging is upstream of `sdw-config`; this feature starts at workspace init |
| New `autoload.*` config section by default | Deferred under YAGNI; applied state is discoverable from the instruction file via marker/semantic scan unless a consumer need is shown |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Canonical snippet storage | Exactly one copy under `skills/sdw-config/`, as either a fail-closed loaded template or a Tier 2 reference rendered by code; implementer picks one | The parent allows either location but forbids a second copy; the choice is an implementation detail, parked not blocking. Dedup cleanup in the router guide is companion 00155 scope | n |
| Candidate list currency | Use the listed candidate set, re-verify against harness docs at implementation time, and assert nothing beyond repo evidence | The parent requires verification at implementation time and forbids asserting beyond evidence in repo | n |
| Config surface | No new config key; applied state read from the instruction file scan | Marker/semantic scan is self-describing; a config section is deferred absent a demonstrated consumer need | n |
| Current-harness detection | The script never detects the current session harness; the skill recommends from repo evidence and asks the user | Scripts cannot know the harness; placement judgment and consent stay with the LLM step and the user | n |
| Router-only canonical block | Name the router only and state the rules hop explicitly; ship no second both-skills variant | Router-only is leanest, avoids double-loading `sdw-rules` and version-split risk; the both-named form helps only deterministic `@include` harnesses | n |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter unchanged and EARS acceptance criteria valid in authoring mode | Run `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring` on this spec |
| Evidence re-verification | Harness candidate files and `sdw_config.cjs` anchors re-verified on the implementation day | Re-check the current-state surfaces listed under Evidence against the repo before coding |
| Fixture coverage | Plan/apply/init/skip fixture scenarios pass, including skip zero-write snapshot and byte-identical rerun cases | `node --test tests/sdw_config.test.cjs` |
| Split boundary | No refusal, check-warning, docs, or site-island work in this split | Diff scope matches local AC1-AC7 only; companion 00155 covers parent AC8-AC13 |

## Validation & Observation Notes

### Telemetry & Observable Signals

- `autoload-plan` output names resolved `skillsRoot`/`skillsMode`, the topology-rendered snippet, and per candidate: path, exists, `alreadyConfigured` state, and matching line numbers, plus a duplicate-across-files warning when the same skills are referenced from two different files; plan runs write no file.
- `autoload-apply` prints file, action (`created` | `inserted` | `updated`), and snippet paths used; `init` prints the exact optional autoload hint line only when no candidate already references the router.
- Post-apply verification prints all three results: re-run plan with the marker detected exactly once across candidates, `sdw-router doctor`, and one `route` probe.

Fixture scenarios to pin in `tests/sdw_config.test.cjs`:

| Scenario | Expected |
|---|---|
| init in empty dir | `.sdw/` scaffold only; no instruction file created; hint printed |
| init with candidate already referencing `sdw-router` | no hint printed; no instruction file modified |
| plan, no candidates | all `none`, snippet rendered for local mode |
| plan, root AGENTS.md with marker | `marker`; already configured at skill level, no second block proposed |
| plan, AGENTS.md with bare router link (this repo shape) | `semantic` plus line numbers |
| plan, hybrid mode (global skills fixture) | snippet path `~/.agents/skills/...` |
| plan, CLAUDE.md + AGENTS.md both present | both listed, duplicate-across-files warning, single recommendation |
| apply, clean AGENTS.md with H1 | block after H1, rest byte-identical |
| apply twice | second run byte-identical |
| apply, missing `.cursor/rules/x.mdc` target | creates file (parent dirs under root only) |
| skip snapshot | zero writes verified by mtime/content snapshot; manual fallback named in one line |

### Negative & Failing Test Scenarios

- User skips at confirmation: expect zero writes, verified by mtime/content snapshot, with the manual fallback named in one line.
- Plan on a file with semantic references only: expect that file reported as `semantic` (not proposed for a second block), with fixture contents and mtimes unchanged; refusal behavior belongs to companion 00155.
- Init in a project whose candidate already references `sdw-router`: expect the optional autoload hint omitted and no instruction file touched.
- Plan JSON shape instability across runs: expect a stable reported shape (`skillsRoot`, `skillsMode`, snippet, per-candidate fields) so the skill step can consume it deterministically.
- Apply rerun on a marker file: expect a byte-identical second run, not an accumulated second block.

## Memory Reconciliation

- Consulted: parent 00145-v01 consultation `sdw-memory query "00145 sdw-config harness autoload dual-layer rewrite" --backend auto` on 2026-12-15 returned 5 hints (`memory-traps:1`, `memory-files:consult-skipped`, `spec-memo:0`, `constitution:2`, `history:2`): the trap `ship-pr-needs-gh-json-checks`, constitution hints from `.sdw/specs/constitution/area-sdw-run.md`, and history hints from the 00089 and 00090 step-7 fix-round prompts. No returned hint records the harness-autoload gap, duplicate instruction-file placement, permission-gated consumer writes, or the dual-layer Area 1/Area 2 conflict heuristic. Carried forward for this split 00154; no new trap record was returned for the core plan/apply flow.
- Fixed by this spec: n/a because no active trap records this gap; the defect is an absent capability (half-wired install surfacing), not a recorded trap.
- Not fixed: the returned trap `ship-pr-needs-gh-json-checks` and the constitution/history hints remain active context on their own backends and are retired, if at all, by their own specs; none describes this specification's gap.
```
