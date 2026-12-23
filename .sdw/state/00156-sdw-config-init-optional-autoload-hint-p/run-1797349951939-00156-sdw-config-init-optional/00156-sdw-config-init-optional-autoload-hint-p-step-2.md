# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00156-sdw-config-init-optional-autoload-hint-p
- **Run ID:** run-1797349951939-00156-sdw-config-init-optional
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-15T15:52:32.891Z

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
- **At Head:** 18e361da21d24bbf2af4fdae379bf771cd0be5e1

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Goal: Give a freshly installed consumer project a simple, optional way to start each session routed through `sdw-router`, which applies `sdw-rules` before dispatch. This split (00154-a of issue 215) covers the read-only discovery and consent half of the core flow: `sdw-config init` stays free of instruction-file writes and prints an optional hint only when no candidate references the router; `sdw-config autoload-plan` scans candidate harness instruction files read-only and reports the resolved skills root and mode, the topology-rendered snippet, per-candidate existence and `alreadyConfigured` state, and duplicate references across files; the `sdw-config` skill reports marker or semantic references as already configured, ranks placement options with evidence-based reasons and one recommendation, and writes nothing before the person explicitly confirms the exact file and position. Local AC1-AC4 map one-to-one to parent spec 00154 AC1-AC4 (parent 00145-v01 AC1-AC4).
- **Test Plan:** Plan on a file with semantic references only: expect that file reported as `semantic` (not proposed for a second block), with fixture contents and mtimes unchanged; refusal behavior belongs to companion 00155.
- **Target Files:**
  - `sdw-router/SKILL.md`
  - `sdw-rules/SKILL.md`
  - `skills/sdw-config/templates/autoload-block.md`
  - `skills/sdw-router/references/consumer_agents_setup.md`
  - `tests/sdw_config.test.cjs`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `.agents/AGENTS.md`
  - `.github/muse-instructions.md`
  - `skills/sdw-config/SKILL.md`
  - `templates/autoload-block.md`
  - `skills/sdw-doctor/references/checks.md`
  - `docs/index.html`
  - `skills/sdw-rules/SKILL.md`
  - `skills/sdw-router/SKILL.md`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/constitution/area-sdw-run.md`

## Refined Spec Snapshot

```markdown
---
id: null
slug: 00156-sdw-config-init-optional-autoload-hint-p
title: "sdw-config init hint and autoload-plan ranked placement with already-configured detection (split 00154-a of issue 215)"
source: local
type: feature
status: draft
specDate: 2026-12-15
---

# Specification — sdw-config init hint and autoload-plan ranked placement with already-configured detection (split 00154-a of issue 215)

## Part 1 — For humans

Goal: Give a freshly installed consumer project a simple, optional way to start each session routed through `sdw-router`, which applies `sdw-rules` before dispatch. This split (00154-a of issue 215) covers the read-only discovery and consent half of the core flow: `sdw-config init` stays free of instruction-file writes and prints an optional hint only when no candidate references the router; `sdw-config autoload-plan` scans candidate harness instruction files read-only and reports the resolved skills root and mode, the topology-rendered snippet, per-candidate existence and `alreadyConfigured` state, and duplicate references across files; the `sdw-config` skill reports marker or semantic references as already configured, ranks placement options with evidence-based reasons and one recommendation, and writes nothing before the person explicitly confirms the exact file and position. Local AC1-AC4 map one-to-one to parent spec 00154 AC1-AC4 (parent 00145-v01 AC1-AC4).

Why: Half-wired installs look finished, so routing misses surface only after sessions begin unrouted, and repeated copies of setup text can drift from the router matrix while readers stay unsure which instruction file the harness loads. Spec 00003 already endorsed a manual, user-added reference and set unprompted changes to consumer instruction files aside; spec 00026 already resolved hybrid installs through `skillsRoot`. This feature keeps that opt-in spirit and changes only the mechanism, starting with a prompted, confirmed, duplicate-checked scan and recommendation that a person can decline, while the writer path lives in companion 00157. Implementation still begins only on an explicit order.

User-visible change: After installation and `init`, a consumer sees the exact optional autoload hint line only when no candidate instruction file already references the router. A consumer who wants session-start routing runs a read-only `autoload-plan` step: it shows the resolved skills root and mode, the rendered snippet, each candidate's existence and `alreadyConfigured` state (`marker` | `semantic` | `none`) with matching line numbers, and any duplicate-across-files warning. The skill then either reports the existing configuration and proposes no second block, or presents ranked placement options with reasons and one recommendation, and writes nothing until the person confirms the exact file and position.

Scope: Parent 00154 AC1-AC4: (AC1) `sdw-config init` creates or modifies no harness instruction file and prints the optional autoload hint only when no candidate already references `sdw-router`; (AC2) `autoload-plan` is read-only and reports the resolved skills root and mode, the topology-rendered snippet, and per-candidate existence plus `alreadyConfigured` state with line numbers and duplicate warning, writing nothing; (AC3) an `sdw-autoload` marker block or a semantic `sdw-router/SKILL.md` or `sdw-rules/SKILL.md` reference counts as already configured and the skill proposes no other block; (AC4) the `sdw-config` skill presents ranked placement options with evidence reasons and a recommendation and writes nothing before explicit confirmation of file and position. The canonical snippet store under `skills/sdw-config/` needed to render the plan belongs here; dedup cleanup in `consumer_agents_setup.md` belongs to companion 00155.

Out of scope: Companion spec `00157-autoload-apply-insertion-idempotence-and` (00154-b) owns parent 00154 AC5-AC7: the decline or skip zero-write outcome with the one-line `consumer_agents_setup.md` fallback line, gated `autoload-apply` insertion/creation, and byte-identical second-run idempotence. Companion spec `00155-harness-autoload-refusals-doctor-warning` (00145-b) owns parent AC8-AC13: apply refusal behavior, the `sdw-config check` warning, snippet single-source dedup and link in `consumer_agents_setup.md`, install documentation, glossary terms, Tier 1 budgets, and website island regeneration. Also outside this split: machine-wide loader files beyond the project, silent edits to hand-written guidance, live session-harness detection, automated mirroring of one block into several instruction files, upstream `npx skills` packaging, and a fresh configuration section absent a concrete consumer need.

Human-owned decisions: Each consumer decides whether a block belongs in their project at all, which instruction file receives it, and where it sits in that file; hand-written guidance remains theirs to revise. Choices left open for the implementer, within the boundaries in Area 2, are the single storage home for the snippet under `skills/sdw-config/`, re-verification of the candidate list against harness documentation on the implementation day, and whether any consumer need justifies recording the choice in configuration.

## Part 2 — For the implementing agent

### Steps

1. Place the canonical snippet in exactly one store under `skills/sdw-config/` (a fail-closed template loaded by the script at `skills/sdw-config/templates/autoload-block.md`, or a Tier 2 reference rendered by code; pick one) and load it fail-closed so `autoload-plan` renders a router-only block for the resolved topology. Do not keep a second copy under `skills/sdw-router/references/consumer_agents_setup.md`; linking that guide and removing its duplicate summary belong to companion 00155.
   Done when: the single template or reference renders `<!-- sdw-autoload:start -->` through `<!-- sdw-autoload:end -->` with `@<skillsRoot>/sdw-router/SKILL.md` for local, global/hybrid, and canonical roots, the script fails closed when the template is missing, and `node --test tests/sdw_config.test.cjs` passes.

2. Add read-only `autoload-plan` to `skills/sdw-config/scripts/sdw_config.cjs`, reusing `resolveSkillsRoot` for `skillsRoot`/`skillsMode` and candidate ranking inputs (existence, demonstrable harness evidence, root over nested). Report the topology-rendered snippet, per-candidate `path`, `exists`, and `alreadyConfigured` (`marker` | `semantic` | `none`) with matching line numbers, and emit the duplicate-across-files warning when the same skills are referenced from two different files. The scan does not write any candidate file; candidate list is `AGENTS.md`, `.agents/AGENTS.md`, `CLAUDE.md`, `.cursor/rules/*.mdc`, `.cursorrules`, `.windsurfrules`, `GEMINI.md`, `.github/muse-instructions.md`, verified against harness evidence at implementation time.
   Done when: plan fixtures in `tests/sdw_config.test.cjs` show all-`none`, `marker`, `semantic` (the AGENTS.md sections 5-6 shape), hybrid `~/.agents/skills/...` rendering, and the duplicate-across-files warning, with a stable shape (`skillsRoot`, `skillsMode`, snippet, per-candidate fields) and unchanged fixture contents and mtimes.

3. Add the placement conversation to `skills/sdw-config/SKILL.md` (scan, propose, confirm-or-skip, apply, verify): when the plan reports `marker` or `semantic` anywhere, report "already configured in `<path>`" and do not propose a second block; otherwise offer ranked candidates with evidence-based reasons, recommend one file and one position (for example after the first H1/intro, not appended at EOF), and ask apply-here, apply-elsewhere, or skip before any write. State that confirmation covers the exact file and position only and a changed mind re-runs placement. Also name the post-apply verification step in the skill text: re-run `autoload-plan`, run `sdw-router doctor`, run one `route` probe, and print all three results, reporting incomplete results as unverified rather than success. Decline/skip zero-write behavior and the manual fallback line belong to companion 00157.
   Done when: the skill text, inside the 120-line Tier 1 budget, covers existing-file, conflicting `AGENTS.md`/`CLAUDE.md`, no-candidate (suggest root `AGENTS.md` or the user-named harness file), and monorepo (`--root` governs) cases, states the confirmation boundary, and requires the three verification results to be printed with partial results reported as unverified.

4. Keep `cmdInit` free of instruction-file writes and print `Optional: run autoload-plan to route skills at session start (skippable).` only when no candidate references `sdw-router`; the command does not modify any harness instruction file. The `sdw-config check` warning and any optional `sdw-doctor` warning belong to companion 00155 and are not part of this split.
   Done when: fixtures show init in an empty directory creates only the `.sdw/` scaffold, prints the hint, and writes no instruction file, while init in a project whose candidate already references `sdw-router` omits the hint and touches no instruction file.

5. Pin the core fixture scenarios for AC1-AC4 listed under Validation & Observation Notes in `tests/sdw_config.test.cjs`: init hint presence and silence, plan states, hybrid rendering, duplicates, and unchanged plan snapshots. Do not include apply, rerun, missing-target creation, skip, refusal, check-warning, doctor, or docs assertions in this split; companion 00157 owns apply/skip and companion 00155 owns refusals/check/docs.
   Done when: `node --test tests/sdw_config.test.cjs` passes and plan runs leave fixture contents and mtimes unchanged.

Exact files and symbols: `skills/sdw-config/scripts/sdw_config.cjs` (`resolveSkillsRoot`, `cmdInit`, `isPathInside`, plus new exported `cmdAutoloadPlan` or equivalently named plan handler wired in `main()`), `skills/sdw-config/SKILL.md` (Subcommands and placement flow), one canonical snippet store under `skills/sdw-config/` (`templates/autoload-block.md` or a Tier 2 reference, fail-closed), and `tests/sdw_config.test.cjs`. Companion 00157 owns `cmdAutoloadApply`; companion 00155 owns `skills/sdw-router/references/consumer_agents_setup.md` dedup/link, `cmdCheck`, `skills/sdw-doctor/references/checks.md`, `README.md`, `FEATURES.md`, `GLOSSARY.md`, and `docs/index.html`.

### Evidence

- `sdw_config.cjs` `cmdInit` (verified 2026-12-14, lines 1715-1798) creates `.sdw/`, `.sdw/specs/`, `.sdw/state/`, `config.schema.json`, `config.json` (schema defaults), and `directory-structure.md`; it resolves `skillsRoot`/`skillsMode` and prints created/skipped. No harness instruction file is read or written, and no autoload hint is printed.
- `consumer_agents_setup.md` (sdw-router Tier 2) holds a manual copy-paste block for root `AGENTS.md` or `.agents/AGENTS.md`: the router path per topology (local `@.agents/skills/...`, hybrid `@~/.agents/skills/...`), plus a routing-protocol summary that duplicates the router matrix (drift risk, removed by companion 00155). Its harness table lists Antigravity, Claude Code (`CLAUDE.md`), Cursor (`.cursorrules`, `.cursor/rules/`), OpenCode, Windsurf (`.windsurfrules`), and generic CLI.
- Spec 00003 requires documenting the manual snippet and puts unprompted automated mutation of consumer `AGENTS.md` out of scope (configuration manually added by the user). Spec 00026 requires hybrid `init` not to pollute the global skills directory and consumer docs to reference the router via the resolved `skillsRoot`; no writer was built.
- This repo's `AGENTS.md` sections 5-6 are the golden example: they load `skills/sdw-rules/SKILL.md` plus `interaction_modes.md`, then say to inspect and apply `skills/sdw-router/SKILL.md`. These are semantic (non-marker) references, so the duplicate detector must recognize this shape as already configured.
- `sdw-router` SKILL.md line 40 states: apply `sdw-rules` before routing or dispatching anything. Autoloading the router therefore pulls `sdw-rules` in one hop.
- Existing harness-file awareness elsewhere is partial and unshared: `spec_grilling.cjs` candidates are `AGENTS.md`, `.agents/AGENTS.md`, `CLAUDE.md`; `sdw-ship-pr` discovery scans root `AGENTS.md` (plus CONTRIBUTING/RELEASE/PUBLISH); the `sdw-batch` harness surface is `skills/`, `.agents/skills/`, `AGENTS.md`. No shared candidate registry exists.

### Acceptance Criteria

Parent mapping: local AC1-AC4 correspond one-to-one to parent spec `00154-sdw-config-optional-harness-autoload-pla.md` AC1-AC4 (grandparent `00145-v01-us-215-feat-sdw-config-optional-harness.md` AC1-AC4); parent AC5-AC7 belong to companion `00157-autoload-apply-insertion-idempotence-and.md` (00154-b), and parent AC8-AC13 belong to companion `00155-harness-autoload-refusals-doctor-warning.md` (00145-b).

- AC1: When `sdw-config init` runs, the system shall not create or modify any harness instruction file and shall print the optional autoload hint only when no candidate file already references `sdw-router`.
- AC2: When `autoload-plan` runs, the system shall report the resolved skills root and mode, the topology-rendered snippet, and per-candidate existence plus `alreadyConfigured` state without writing any file.
- AC3: If any candidate contains an `sdw-autoload` marker block or a semantic `sdw-router/SKILL.md` or `sdw-rules/SKILL.md` reference, then the system shall report that file as already configured through `autoload-plan` and the skill shall not propose writing another block.
- AC4: While the `sdw-config` skill runs its autoload step, the system shall present ranked placement options with evidence-based reasons and a recommendation and shall write nothing before explicit user confirmation of file and position.

### Invariants & Edge Cases

- Producers: `sdw-config init` produces no instruction file write; `autoload-plan` is read-only and produces no writes; the canonical snippet store under `skills/sdw-config/` is rendered by code for the plan; humans produce semantic (non-marker) references and hand-written rules, which are never rewritten by SDW. The marker-block producer (`autoload-apply`) belongs to companion 00157.
- Consumers: consumer harnesses loading the instruction file at session start (via the router reference); `autoload-plan` duplicate detection (`marker` | `semantic` | `none` with line numbers); the `sdw-config` skill placement step; the post-apply verify step (plan marker-once result, `sdw-router doctor`, one `route` probe). Check and doctor consumers belong to companion 00155.
- Ordering keys: candidate ranking depends on existence (existing beats to-be-created), demonstrable current-harness evidence in repo (`.claude/` config, `.cursor/` rules dir, harness config files beat generic candidates), and root-vs-nested position (root `AGENTS.md` beats nested variants); recommended insertion position is after the first H1 (or top when no H1) for clean files. No timestamp or mtime ordering is used.
- Legacy data: pre-existing semantic references with no marker (including this repo's `AGENTS.md` section 5-6 shape and manual snippets placed per spec 00003 / `consumer_agents_setup.md`) are detected and reported read-only as already configured, never auto-edited; existing clean files are left untouched by plan and init.
- Multi-attempt and failure-after-success sequences: `autoload-plan` writes nothing on any attempt; `init` writes no instruction file on any attempt; confirmation never transfers across files or positions, and a changed mind re-runs placement. Skip zero-write, apply insertion, and rerun idempotence sequences belong to companion 00157; refusal sequences belong to companion 00155.
- Edge cases: already-configured semantic text is report-only; duplicate references across files warn and recommend one primary; no candidate present suggests root `AGENTS.md` or the user-named harness file; conflicting `AGENTS.md`/`CLAUDE.md` recommends the current-harness match and notes the other as a manual mirror; monorepo roots are governed by the `--root` value; a missing snippet template fails closed rather than rendering an empty block.

### Notes

- Split from parent spec `00154-sdw-config-optional-harness-autoload-pla.md` (00145-a, issue 215) on 2026-12-15 into 00156 (00154-a, parent 00154 AC1-AC4) and companion 00157 (00154-b, parent 00154 AC5-AC7); companion 00155 owns parent AC8-AC13. No scope beyond parent 00154 AC1-AC4 is introduced.
- Implementation anchors: `skills/sdw-config/scripts/sdw_config.cjs` (plan exported for tests), `skills/sdw-config/templates/autoload-block.md` loaded fail-closed by the script (sdw-run template precedent) or a `references/` Tier 2 snippet rendered by code; exactly one canonical copy either way, with the storage choice parked in Assumptions & Open Questions.
- `skills/sdw-config/SKILL.md` gains `autoload-plan` in Subcommands and a compact placement flow (scan, propose, confirm-or-skip, apply, verify), reusing the `ask_question` confirmation-gate language from `sdw-rules` interaction modes; no new consent model.
- No new config key by default: whether autoload was applied is discoverable from the instruction file itself (marker/semantic scan); an `autoload.*` config section is out of scope unless the implementer shows a consumer that needs it (YAGNI; alternative D in parent deferred).
- Global loader files are out of scope: the plan reports only project-relative candidates under `--root`; pointing a per-project block at a global install (`~/.agents/skills/...`) covers the hybrid case, and writing to user-global files such as `~/.claude/CLAUDE.md` never happens.
- Security note: instruction files are the highest-trust text in a repo. The block contains load-and-route instructions only, no commands; semantic references are steering only and SDW never silently edits hand-written rules.
- Companion dependency: `00157-autoload-apply-insertion-idempotence-and.md` owns decline/skip zero-write fallback line, gated apply insertion/creation, and second-run idempotence; `00155-harness-autoload-refusals-doctor-warning.md` owns apply refusals, `sdw-config check` warning `autoload-not-configured`, snippet single-source dedup in `consumer_agents_setup.md`, install docs, glossary terms, Tier 1 budgets, and site island regeneration.

## Out of Scope

| Feature | Reason |
|---|---|
| Decline/skip zero-write outcome and one-line `consumer_agents_setup.md` fallback line | Owned by companion 00157 (00154-b, parent 00154 AC5) |
| `autoload-apply` insertion/creation and byte-identical second-run idempotence | Owned by companion 00157 (00154-b, parent 00154 AC6-AC7) |
| Apply refusal behavior for semantic-only targets, escaping/absolute paths, unknown flags, and unresolved skills root | Owned by companion 00155 (00145-b, parent AC8) |
| `sdw-config check` warning and optional `sdw-doctor` warning | Owned by companion 00155 (00145-b, parent AC9) |
| Snippet single-source dedup and link in `consumer_agents_setup.md` | Owned by companion 00155 (00145-b, parent AC10); this split creates only the single store under `skills/sdw-config/` needed for plan rendering |
| Install docs, glossary terms, Tier 1 budgets, and website island regeneration | Owned by companion 00155 (00145-b, parent AC11-AC13) |
| Writing user-global loader files (`~/.claude/CLAUDE.md`, etc.) | Per-project block already covers hybrid installs; global files affect every repo on the machine |
| Auto-updating hand-written (semantic) autoload text | Humans rewrite their own rules; SDW manages only its marker block (writing and refusal belong to companions) |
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
| Fixture coverage | Init hint, plan states, hybrid rendering, duplicate warning, and plan zero-write snapshot scenarios pass | `node --test tests/sdw_config.test.cjs` |
| Split boundary | No skip, apply, refusal, check-warning, docs, or site-island work in this split | Diff scope matches local AC1-AC4 only; companions 00157 and 00155 cover parent AC5-AC13 |

## Validation & Observation Notes

### Telemetry & Observable Signals

- `autoload-plan` output names resolved `skillsRoot`/`skillsMode`, the topology-rendered snippet, and per candidate: path, exists, `alreadyConfigured` state, and matching line numbers, plus a duplicate-across-files warning when the same skills are referenced from two different files; plan runs write no file.
- `init` prints the exact optional autoload hint line `Optional: run autoload-plan to route skills at session start (skippable).` only when no candidate already references the router.
- Post-apply verification in the skill text prints all three results: re-run plan with the marker detected exactly once across candidates, `sdw-router doctor`, and one `route` probe.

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

### Negative & Failing Test Scenarios

- Plan on a file with semantic references only: expect that file reported as `semantic` (not proposed for a second block), with fixture contents and mtimes unchanged; refusal behavior belongs to companion 00155.
- Init in a project whose candidate already references `sdw-router`: expect the optional autoload hint omitted and no instruction file touched.
- Plan JSON shape instability across runs: expect a stable reported shape (`skillsRoot`, `skillsMode`, snippet, per-candidate fields) so the skill step can consume it deterministically.
- Plan run on any candidate set: expect zero writes, verified by unchanged fixture contents and mtimes.
- Missing snippet template: expect the plan to fail closed with a non-zero error instead of rendering an empty or partial block.

## Memory Reconciliation

- Consulted: parent 00145-v01 consultation `sdw-memory query "00145 sdw-config harness autoload dual-layer rewrite" --backend auto` on 2026-12-15 returned 5 hints (`memory-traps:1`, `memory-files:consult-skipped`, `spec-memo:0`, `constitution:2`, `history:2`): the trap `ship-pr-needs-gh-json-checks`, constitution hints from `.sdw/specs/constitution/area-sdw-run.md`, and history hints from the 00089 and 00090 step-7 fix-round prompts. No returned hint records the harness-autoload gap, duplicate instruction-file placement, permission-gated consumer writes, or the dual-layer Area 1/Area 2 conflict heuristic. Carried forward for this split 00156; a session-bootstrap and `memo search "00154 sdw-config autoload init hint"` query on 2026-12-15 returned no matching records and no active trap matching this gap.
- Fixed by this spec: n/a because no active trap records this gap; the defect is an absent capability (half-wired install surfacing), not a recorded trap.
- Not fixed: the returned trap `ship-pr-needs-gh-json-checks` and the constitution/history hints remain active context on their own backends and are retired, if at all, by their own specs; none describes this specification's gap.
```
