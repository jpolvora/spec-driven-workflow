# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00157-autoload-apply-insertion-idempotence-and
- **Run ID:** run-1797352175874-00157-autoload-apply-insertion
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-15T16:29:36.765Z

## Harness Reload

- **Previous Slug:** 00156-sdw-config-init-optional-autoload-hint-p
- **Changed Files:**
  - `skills/sdw-config/SKILL.md`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `skills/sdw-config/templates/autoload-block.md`
- **At Head:** 99242d34c389b73a458c68b775435f35ff80f1a6

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Goal: Complete the confirmed-write and skip half of the optional harness autoload flow from parent spec 00154 (split 00154-b of issue 215): when a consumer confirms a clean instruction file, `autoload-apply` inserts the marked router block after the first H1 (or at top) or creates an absent file minimally, and a repeated apply stays byte-identical; when the consumer declines or skips, the step exits with zero writes and names the manual fallback in one line.
- **Test Plan:** User skips or declines at confirmation: expect zero writes verified by mtime/content snapshot, with `consumer_agents_setup.md` named as the manual fallback in one line.
- **Target Files:**
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `skills/sdw-config/SKILL.md`
  - `tests/sdw_config.test.cjs`
  - `.cursor/rules/x.mdc`
  - `templates/autoload-block.md`
  - `skills/sdw-router/references/consumer_agents_setup.md`
  - `skills/sdw-doctor/references/checks.md`
  - `docs/index.html`
  - `.agents/AGENTS.md`
  - `skills/sdw-rules/SKILL.md`
  - `skills/sdw-router/SKILL.md`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/00157-autoload-apply-insertion-idempotence-and.md`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `.sdw/specs/constitution/area-sdw-run.md`

## Refined Spec Snapshot

```markdown
---
id: null
slug: 00157-autoload-apply-insertion-idempotence-and
title: "autoload apply insertion idempotence and already-configured guard (split 00154-b of issue 215)"
source: local
type: feature
status: draft
specDate: 2026-12-15
---

# Specification — autoload apply insertion idempotence and already-configured guard (split 00154-b of issue 215)

## Part 1 — For humans

Goal: Complete the confirmed-write and skip half of the optional harness autoload flow from parent spec 00154 (split 00154-b of issue 215): when a consumer confirms a clean instruction file, `autoload-apply` inserts the marked router block after the first H1 (or at top) or creates an absent file minimally, and a repeated apply stays byte-identical; when the consumer declines or skips, the step exits with zero writes and names the manual fallback in one line.

Why: The companion spec 00156 (split 00154-a) provides the optional `init` hint, read-only `autoload-plan` detection and reporting, and the ranked confirmation conversation, but a confirmed clean target still needs a deterministic writer, and the skip path still needs one clear way out. Without insertion, idempotence, and skip rules, the guided step can drift into duplicate blocks, rewritten hand-written guidance, or silent edits. Parent 00154 kept spec 00003's opt-in spirit for user-added router references and spec 00026's resolved `skillsRoot` path handling; this split keeps those guarantees for the write and skip outcomes only.

User-visible change: After confirming a clean instruction file in the guided placement step, a consumer sees the marker block inserted in place (or a minimal new file created), with output naming the file, action (`created` | `inserted` | `updated`), and snippet paths used; running apply again leaves the file byte-identical. A consumer who declines or skips stays with today's explicit `/sdw-*` invocation style, sees zero writes, and gets the manual fallback path (`consumer_agents_setup.md`) in one line.

Scope: Parent spec 00154 acceptance criteria AC5 through AC7, renumbered locally as AC1 through AC3: (AC1 / parent AC5) decline or skip exits the autoload step without writes and names the manual fallback (`consumer_agents_setup.md`) in one line; (AC2 / parent AC6) `autoload-apply` on a confirmed project-relative file with no marker and no semantic reference inserts the marked block after the first H1 (or at top when no H1), preserving all other content, or creates the file minimally when absent; (AC3 / parent AC7) a second identical `autoload-apply` run produces byte-identical output through marker replacement.

Dependency: Companion spec 00156 (`00156-sdw-config-init-optional-autoload-hint-p.md`, split 00154-a, parent 00154 AC1-AC4) lands first with the `init` optional hint, the `autoload-plan` reporting/detection surfaces, the canonical snippet store and topology rendering, and the ranked confirmation flow; this split verifies those surfaces exist and does not re-implement them. Companion spec 00155 (`00155-harness-autoload-refusals-doctor-warning.md`, split 00145-b) owns `autoload-apply` refusals for semantic-reference and path-escape targets (parent 00145 AC8), so the apply happy path here runs only on confirmed clean project-relative files.

Out of scope: Apply refusal behavior for semantic-only targets, absolute or root-escaping paths, unknown flags, and unresolved skills roots belongs to companion spec 00155 (split 00145-b, parent 00145 AC8). Also outside this split: the `init` autoload hint and `autoload-plan` reporting/detection and ranked confirmation flow owned by companion spec 00156; `sdw-config check` and optional `sdw-doctor` warnings; snippet single-source dedup in `consumer_agents_setup.md`; install docs, glossary terms, Tier 1 budgets, and website island regeneration (all companion spec 00155). Machine-wide loader files beyond the project, silent edits to hand-written guidance, live session-harness detection, automated mirroring of one block into several instruction files, upstream `npx skills` packaging, and a fresh configuration section absent a concrete consumer need remain excluded.

Human-owned decisions: Each consumer decides whether a block belongs in their project at all, which instruction file receives it, and where it sits in that file; hand-written guidance remains theirs to revise. Confirmation covers the exact file and position only, a changed mind re-runs placement, and skip or decline is a first-class outcome. Choices left open for the implementer, within the boundaries in Area 2, are the single storage home for the snippet under `skills/sdw-config/` (as established by companion spec 00156), re-verification of the candidate list against harness documentation on the implementation day, and whether any consumer need justifies recording the choice in configuration.

## Part 2 — For the implementing agent

### Steps

1. Verify companion spec 00156 (split 00154-a) is implemented first: the optional `init` hint, read-only `autoload-plan` reporting/detection, canonical snippet store and topology rendering, and ranked confirmation flow exist in `skills/sdw-config/scripts/sdw_config.cjs`, `skills/sdw-config/SKILL.md`, and the one snippet store under `skills/sdw-config/`. If these surfaces are absent, stop and report the dependency. Do not re-implement these surfaces here.
   Done when: the plan handler, snippet rendering, and ranked confirmation flow from spec 00156 are present and `node --test tests/sdw_config.test.cjs` passes before changes in this split begin.

2. Complete the skip and decline outcome in `skills/sdw-config/SKILL.md` placement flow (scan, propose, confirm-or-skip, apply, verify): when the user declines or skips, exit the step without writes and name `consumer_agents_setup.md` as the manual fallback in one line. Do not write any file on skip or decline. Confirmation covers the exact file and position only, and a changed mind re-runs placement; post-apply verification (re-run plan with marker once, `sdw-router doctor`, one `route` probe, all three results printed) stays part of the companion placement flow and consumes the apply output.
   Done when: the skill text, inside the 120-line Tier 1 budget, states the confirmation boundary and the one-line manual fallback (`consumer_agents_setup.md`) for skip or decline, and does not write any file on that path.

3. Implement the gated apply handler `autoload-apply --file <projectRelativePath>` in `skills/sdw-config/scripts/sdw_config.cjs`, exported for tests, using `isPathInside` against `--root` and rendering the single canonical snippet from the store owned by companion spec 00156. On a confirmed clean existing file (no marker and no semantic reference): insert the marker block after the first H1, or at top when no H1 exists, preserving all other bytes. On an absent target: create the file minimally under `--root` with a `# <Project>` heading plus the block, creating parent directories under root only (such as `.cursor/rules/x.mdc`). On a file that already carries a marker: replace only the block body, leaving everything outside the block untouched. Print file, action (`created` | `inserted` | `updated`), and snippet paths used. Refusal branches for semantic-only targets, absolute or root-escaping paths, unknown flags, and unresolved skills root belong to companion spec 00155 and are not implemented in this split; the skill flow invokes apply only after confirmation of a clean target.
   Done when: fixtures pass for a clean insert preserving all other bytes, a clean file without H1 inserting at top, minimal creation including `.cursor/rules/x.mdc` parents under root, marker update replacing only the block body, and a byte-identical second run, with output naming file, action, and snippet paths used.

4. Pin the fixture subset for this split in `tests/sdw_config.test.cjs`: clean insert with H1, insert when no H1, marker update, second-run idempotence, missing-target minimal creation with nested parents under root, and skip/decline zero-write snapshot naming the manual fallback in one line. Do not include refusal, check-warning, doctor, or docs assertions in this split; companion spec 00155 owns those.
   Done when: `node --test tests/sdw_config.test.cjs` passes, skip/decline is verified by mtime/content snapshot with zero writes, an existing clean target keeps all bytes outside the inserted block identical, repeated apply is byte-identical, and output names file, action, and snippet paths used.

Exact files and symbols: `skills/sdw-config/scripts/sdw_config.cjs` (`resolveSkillsRoot`, `isPathInside`, plus new exported `cmdAutoloadApply` or equivalently named apply handler wired in `main()`; consumes the canonical snippet store), `skills/sdw-config/SKILL.md` (place/confirmation skip outcome and fallback line, within Tier 1 budget), the one canonical snippet store under `skills/sdw-config/` owned by companion spec 00156 (`templates/autoload-block.md` or a Tier 2 reference rendered by code, fail-closed), and `tests/sdw_config.test.cjs`. Companion spec 00156 owns `cmdInit` hint, `cmdAutoloadPlan`, snippet storage, and ranked confirmation flow; companion spec 00155 owns apply refusal branches in `cmdAutoloadApply`, `cmdCheck`, `skills/sdw-router/references/consumer_agents_setup.md` dedup/link, `skills/sdw-doctor/references/checks.md`, `README.md`, `FEATURES.md`, `GLOSSARY.md`, and `docs/index.html`.

### Evidence

- `consumer_agents_setup.md` (sdw-router Tier 2) holds a manual copy-paste block for root `AGENTS.md` or `.agents/AGENTS.md`: the router path per topology (local `@.agents/skills/...`, hybrid `@~/.agents/skills/...`), plus a routing-protocol summary; its harness table lists Antigravity, Claude Code (`CLAUDE.md`), Cursor (`.cursorrules`, `.cursor/rules/`), OpenCode, Windsurf (`.windsurfrules`), and generic CLI. It is the manual fallback path named on skip.
- Spec 00003 requires documenting the manual snippet and puts unprompted automated mutation of consumer `AGENTS.md` out of scope (configuration manually added by the user). Spec 00026 requires hybrid `init` not to pollute the global skills directory and consumer docs to reference the router via the resolved `skillsRoot`; no writer was built before parent spec 00154.
- This repo's `AGENTS.md` sections 5-6 are the golden example: they load `skills/sdw-rules/SKILL.md` plus `interaction_modes.md`, then say to inspect and apply `skills/sdw-router/SKILL.md`. These are semantic (non-marker) references, so they are report-only and never rewritten by apply; companion spec 00156 flags them as already configured and companion spec 00155 owns refusal for semantic-only targets.
- `sdw-router` SKILL.md line 40 states: apply `sdw-rules` before routing or dispatching anything. Autoloading the router therefore pulls `sdw-rules` in one hop, so the canonical block names the router only and states the rules hop.
- Existing harness-file awareness elsewhere is partial and unshared: `spec_grilling.cjs` candidates are `AGENTS.md`, `.agents/AGENTS.md`, `CLAUDE.md`; `sdw-ship-pr` discovery scans root `AGENTS.md` (plus CONTRIBUTING/RELEASE/PUBLISH); the `sdw-batch` harness surface is `skills/`, `.agents/skills/`, `AGENTS.md`. No shared candidate registry exists; companion spec 00156 owns plan candidate scanning.
- Parent spec 00154 marked `sdw-config init` as free of instruction-file writes and placed apply insertion, minimal creation, marker update, and byte-identical rerun in its step 5; refusal behavior was excluded there and assigned to companion spec 00155.

### Design Intent

Placement judgment and consent stay in companion spec 00156, and deterministic safety refusals stay in companion spec 00155. This split pins only the confirmed clean-file writer and its idempotence, plus the zero-write skip/decline outcome with one-line manual fallback. A minimal, byte-preserving insertion after the first H1 (or at top) respects hand-written guidance; marker replacement makes repeated apply deterministic without accumulating blocks; skip remains a first-class outcome that never touches consumer files.

### Acceptance Criteria

Parent mapping: local AC1-AC3 map one-to-one to parent spec 00154 AC5-AC7; parent spec 00154 AC1-AC4 belong to companion spec 00156 (split 00154-a), and apply refusals for semantic-reference and path-escape targets (parent 00145 AC8) belong to companion spec 00155 (split 00145-b).

- AC1: When the user declines or skips the autoload step, the system shall exit the step without writes and shall name the manual fallback (`consumer_agents_setup.md`) in one line.
- AC2: When `autoload-apply` runs with a confirmed project-relative file that has no marker and no semantic reference, the system shall insert the marker block after the first H1 (or at top) preserving all other content, or create the file minimally when absent.
- AC3: When `autoload-apply` runs twice on the same file, the system shall produce byte-identical output on the second run through marker replacement.

### Invariants & Edge Cases

- Producers: `autoload-apply` is the only SDW producer of the marker block in a consumer instruction file (invoked post-confirmation by the `sdw-config` skill flow), rendering the single canonical snippet owned under `skills/sdw-config/` (established by companion spec 00156); humans produce semantic (non-marker) references and hand-written rules, which are never rewritten by SDW; `sdw-config init` produces no instruction file.
- Consumers: consumer harnesses loading the instruction file at session start (via the router reference); the post-apply verify step from companion spec 00156 (plan marker-once result, `sdw-router doctor`, one `route` probe), which consumes apply output naming file, action, and snippet paths used; `autoload-plan` duplicate detection (`marker` | `semantic` | `none` with line numbers). Check and doctor warning consumers belong to companion spec 00155.
- Ordering keys: insertion position is after the first H1 (or top when no H1) for clean files, and the existing block body span for marker updates; candidate ranking and confirmation ordering belong to companion spec 00156. No timestamp or mtime ordering is used.
- Legacy data: pre-existing semantic references with no marker (including this repo's `AGENTS.md` section 5-6 shape and manual snippets placed per spec 00003 / `consumer_agents_setup.md`) are detected and reported read-only, never auto-edited; existing clean files keep all content outside the inserted block byte-for-byte; existing marker blocks keep everything outside the block untouched on update.
- Multi-attempt and failure-after-success sequences: skip or decline at confirmation performs zero writes (pinned by mtime/content snapshot in tests); confirmation never transfers across files or positions, and a changed mind re-runs placement; `autoload-apply` twice is byte-identical on the second run (marker replacement), leaving the file unchanged after the first successful write. Refusal sequences for semantic-only, escaping or absolute paths, unknown flags, and unresolved skills roots belong to companion spec 00155.
- Edge cases: already-configured semantic text is report-only; duplicate references across files warn and recommend one primary file (companion spec 00156); no candidate present suggests root `AGENTS.md` or the user-named harness file; conflicting `AGENTS.md`/`CLAUDE.md` recommends the current-harness match and notes the other as a manual mirror; monorepo roots are governed by the `--root` value and newly created parent directories stay under root.

### Negative scenarios

- User skips or declines at confirmation: expect zero writes verified by mtime/content snapshot, with `consumer_agents_setup.md` named as the manual fallback in one line.
- Apply rerun on a marker file: expect a byte-identical second run, not an accumulated second block.
- Apply insert into an existing clean file with content before and after the H1 position: expect all bytes outside the inserted block to remain identical; any drift is a failing case.
- Target file with semantic references only: plan reports it as `semantic` and does not propose a second block (companion spec 00156); apply refusal for that target belongs to companion spec 00155 and is not asserted in this split.
- Missing nested target (such as `.cursor/rules/x.mdc`): expect the file created minimally with parent directories under root only, never outside `--root`.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00157-autoload-apply-insertion-idempotence-and.md`
- `node --test tests/sdw_config.test.cjs`
- `node skills/sdw-config/scripts/sdw_config.cjs autoload-apply --file <projectRelativePath> --root <fixtureRoot>`
- `node skills/sdw-config/scripts/sdw_config.cjs autoload-plan --root <fixtureRoot>`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`

## Notes

- Split 00154-b of parent spec 00154 (`00154-sdw-config-optional-harness-autoload-pla.md`), itself split 00145-a of issue 215 on 2026-12-15; no scope beyond parent spec 00154 AC5-AC7 is introduced.
- Companion dependency: spec 00156 (`00156-sdw-config-init-optional-autoload-hint-p.md`, split 00154-a, parent 00154 AC1-AC4) lands first with `init` hint, `autoload-plan` reporting/detection, snippet store/rendering, and ranked confirmation flow; do not re-implement those surfaces here.
- Safe-apply boundary: companion spec 00155 (`00155-harness-autoload-refusals-doctor-warning.md`, split 00145-b) owns apply refusals for semantic-reference and path-escape targets (parent 00145 AC8), unknown flags, unresolved skills root, `sdw-config check` warning `autoload-not-configured`, snippet single-source dedup in `consumer_agents_setup.md`, install docs, glossary terms, Tier 1 budgets, and site island regeneration. This split's apply happy path runs only on confirmed clean project-relative files.
- Implementation anchors: `skills/sdw-config/scripts/sdw_config.cjs` (apply handler exported for tests, using `isPathInside` against `--root`), `skills/sdw-config/SKILL.md` (skip outcome and one-line fallback), the single canonical snippet store under `skills/sdw-config/` from companion spec 00156, and `tests/sdw_config.test.cjs`.
- No new config key by default: whether autoload was applied is discoverable from the instruction file itself (marker/semantic scan); an `autoload.*` config section is out of scope unless the implementer shows a consumer that needs it (YAGNI; alternative D in parent deferred).
- Global loader files are out of scope: the writer touches only project-relative files under `--root`; pointing a per-project block at a global install (`~/.agents/skills/...`) covers the hybrid case, and writing to user-global files such as `~/.claude/CLAUDE.md` never happens.
- Security note: instruction files are the highest-trust text in a repo. The block contains load-and-route instructions only, no commands; semantic references are steering only and SDW never silently edits hand-written rules.

## Out of Scope

| Feature | Reason |
|---|---|
| Apply refusal behavior for semantic-only targets, escaping/absolute paths, unknown flags, and unresolved skills root | Owned by companion spec 00155 (split 00145-b, parent 00145 AC8) |
| `init` optional hint and `autoload-plan` reporting/detection | Owned by companion spec 00156 (split 00154-a, parent 00154 AC1-AC3) |
| Ranked placement confirmation flow | Owned by companion spec 00156 (split 00154-a, parent 00154 AC4) |
| `sdw-config check` warning and optional `sdw-doctor` warning | Owned by companion spec 00155 (split 00145-b, parent 00145 AC9) |
| Snippet single-source dedup and link in `consumer_agents_setup.md` | Owned by companion spec 00155 (split 00145-b, parent 00145 AC10); this split consumes the single store established by companion spec 00156 |
| Install docs, glossary terms, Tier 1 budgets, and website island regeneration | Owned by companion spec 00155 (split 00145-b, parent 00145 AC11-AC13) |
| Writing user-global loader files (`~/.claude/CLAUDE.md`, etc.) | Per-project block already covers hybrid installs; global files affect every repo on the machine |
| Auto-updating hand-written (semantic) autoload text | Humans rewrite their own rules; SDW manages only its marker block (refusal belongs to companion spec 00155) |
| Detecting which harness the current session runs | The script cannot know; the skill recommends from repo evidence and asks |
| Syncing the block across multiple instruction files | One primary file; mirrors are a manual user decision (duplicate warning only) |
| Changing `npx skills` install behavior | Packaging is upstream of `sdw-config`; this feature starts at workspace init |
| New `autoload.*` config section by default | Deferred under YAGNI; applied state is discoverable from the instruction file via marker/semantic scan unless a consumer need is shown |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |


| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Companion dependency | Spec 00156 (split 00154-a) lands first with `init` hint, `autoload-plan` reporting/detection, canonical snippet store/rendering, and ranked confirmation flow | This split extends that flow with apply insertion/idempotence and skip fallback only; dependency is stated in Part 1 and Area 2 step 1 | n |
| Refusal boundary | Semantic-only, escaping/absolute path, unknown-flag, and unresolved-skills-root apply refusals belong to companion spec 00155 (split 00145-b, parent 00145 AC8); apply happy path runs only on confirmed clean project-relative files | Split ownership avoids duplicate guard implementation; parent spec 00154 assigned refusals to companion 00155 | n |
| Canonical snippet storage | Exactly one copy under `skills/sdw-config/`, as either a fail-closed loaded template or a Tier 2 reference rendered by code; companion spec 00156 picks and owns it and this split consumes it | The parent allows either location but forbids a second copy; the choice is an implementation detail parked, not blocking | n |
| Minimal creation shape | Absent target is created with a `# <Project>` heading plus the marker block, and parent directories only under `--root` | Matches parent spec 00154 step 5 and keeps nested targets such as `.cursor/rules/x.mdc` inside the project root | n |
| Skip fallback wording | Declining or skipping writes nothing and names `consumer_agents_setup.md` as the manual fallback in one line | Parent spec 00154 AC5 pins the one-line manual fallback; companion spec 00156 owns the surrounding confirmation conversation | n |
| Config surface | No new config key; applied state read from the instruction file scan | Marker/semantic scan is self-describing; a config section is deferred absent a demonstrated consumer need | n |
| Current-harness detection | The script never detects the current session harness; the skill recommends from repo evidence and asks the user | Scripts cannot know the harness; placement judgment and consent stay with the LLM step and the user | n |
| Router-only canonical block | Name the router only and state the rules hop explicitly; ship no second both-skills variant | Router-only is leanest, avoids double-loading `sdw-rules` and version-split risk; the both-named form helps only deterministic `@include` harnesses | n |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter unchanged and EARS acceptance criteria valid in authoring mode | Run `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring` on this spec |
| Dependency ready | Companion spec 00156 `init` hint, `autoload-plan` reporting/detection, snippet store/rendering, and ranked confirmation flow implemented | Check `sdw_config.cjs` handlers, skill text, snippet store, and `node --test tests/sdw_config.test.cjs` |
| Fixture coverage | Insert with H1, insert at top without H1, marker update, byte-identical rerun, missing-target creation, and skip zero-write snapshot scenarios pass | `node --test tests/sdw_config.test.cjs` |
| Split boundary | No refusal, check-warning, docs, or site-island work in this split | Diff scope matches local AC1-AC3 only; companion spec 00155 covers parent 00145 AC8-AC13 and companion spec 00156 covers parent 00154 AC1-AC4 |

## Validation & Observation Notes

### Telemetry & Observable Signals

- `autoload-apply` prints file, action (`created` | `inserted` | `updated`), and snippet paths used; a repeated run reports `updated` with byte-identical file content after the first successful write.
- Skip or decline at confirmation writes nothing (verified by mtime/content snapshot) and names `consumer_agents_setup.md` as the manual fallback in one line.
- Post-apply verification from companion spec 00156 prints all three results: re-run plan with the marker detected exactly once across candidates, `sdw-router doctor`, and one `route` probe; incomplete results are reported as unverified, not success.

Fixture scenarios to pin in `tests/sdw_config.test.cjs` for this split:

| Scenario | Expected |
|---|---|
| apply, clean `AGENTS.md` with H1 | marker block after H1, all other bytes identical |
| apply, clean file with no H1 | marker block at top, all other bytes identical |
| apply, marker file update | only block body replaced, everything outside block identical |
| apply twice | second run byte-identical, single block |
| apply, missing `.cursor/rules/x.mdc` target | file created minimally with `# <Project>` heading plus block; parent dirs under root only |
| skip/decline snapshot | zero writes verified by mtime/content snapshot; `consumer_agents_setup.md` named as manual fallback in one line |

### Negative & Failing Test Scenarios

- User skips or declines at confirmation: expect zero writes, verified by mtime/content snapshot, with `consumer_agents_setup.md` named in one line.
- Apply rerun on a marker file: expect a byte-identical second run, not an accumulated second block.
- Existing clean file with content before and after the insertion position: bytes outside the inserted block must remain identical; any drift fails the fixture.
- Plan on a file with semantic references only: expect that file reported as `semantic` (not proposed for a second block), with fixture contents and mtimes unchanged (companion spec 00156 behavior); refusal behavior belongs to companion spec 00155.
- Missing nested target whose parent directories would fall outside `--root`: escaping-path refusal belongs to companion spec 00155 and is not asserted in this split.

## Memory Reconciliation

- Consulted: `memo bootstrap` and `memo search "00154 autoload apply insertion idempotence skip fallback"` run on 2026-12-15 returned zero matching traps and only active decisions (`affected-tests-enchances-runalltests`, `parallel-dag-*`, `issue-206-runs-after-225-dual-layer-adaptation`), none recording the autoload apply insertion, idempotence, or skip-fallback gap. Parent spec 00154's 2026-12-15 consultation returned the trap `ship-pr-needs-gh-json-checks` plus constitution hints from `.sdw/specs/constitution/area-sdw-run.md` and history hints from the 00089 and 00090 step-7 fix-round prompts, also unrelated.
- Fixed by this spec: n/a because no active trap records the autoload apply insertion, idempotence, or skip-fallback gap; the defect is an absent capability (half-wired install surfacing), not a recorded trap.
- Not fixed: the returned trap `ship-pr-needs-gh-json-checks`, the active decisions (`affected-tests-enchances-runalltests`, `parallel-dag-*`, `issue-206-runs-after-225-dual-layer-adaptation`), and the constitution/history hints remain active context on their own backends and are retired, if at all, by their own specs; none describes this specification's gap.
```
