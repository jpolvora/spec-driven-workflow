# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00155-harness-autoload-refusals-doctor-warning
- **Run ID:** run-1797356177251-00155-harness-autoload-refusal
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-15T17:36:18.196Z

## Harness Reload

- **Previous Slug:** 00157-autoload-apply-insertion-idempotence-and
- **Changed Files:**
  - `skills/sdw-config/SKILL.md`
  - `skills/sdw-config/scripts/sdw_config.cjs`
- **At Head:** ade194c2eef78d1e17d38f7e16fa9c5855eea8cc

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Goal: Complete the consumer-facing safety, visibility, and documentation half of the optional harness autoload flow from parent spec 00145 (source issue 215), split 00145-b: make `autoload-apply` refusal paths explicit, surface the missing autoload hint in `sdw-config check`, keep the canonical snippet in one place, document the optional step in the install surfaces, and define the new vocabulary.
- **Test Plan:** Semantic-only target on `autoload-apply`: expect non-zero exit naming the reason and the target file unchanged (content and mtime snapshot).
- **Target Files:**
  - `scripts/build-site.cjs`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `tests/sdw_config.test.cjs`
  - `skills/sdw-router/references/consumer_agents_setup.md`
  - `docs/index.html`
  - `skills/sdw-config/SKILL.md`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `tests/sdw_site.test.cjs`
  - `tests/sdw_site_interactions.test.cjs`
  - `templates/autoload-block.md`
  - `skills/sdw-doctor/references/checks.md`
  - `sdw-router/references/consumer_agents_setup.md`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/00155-harness-autoload-refusals-doctor-warning.md`
  - `skills/sdw-config/templates/autoload-block.md`
  - `.sdw/directory-structure.md`
  - `.cursor/rules/x.mdc`

## Refined Spec Snapshot

```markdown
---
id: null
slug: 00155-harness-autoload-refusals-doctor-warning
title: "harness autoload refusals doctor warning snippet single-source and install docs (split 00145-b of issue 215)"
source: local
type: feature
status: draft
specDate: 2026-12-15
---

# Specification — harness autoload refusals doctor warning snippet single-source and install docs (split 00145-b of issue 215)

## Part 1 — For humans

Goal: Complete the consumer-facing safety, visibility, and documentation half of the optional harness autoload flow from parent spec 00145 (source issue 215), split 00145-b: make `autoload-apply` refusal paths explicit, surface the missing autoload hint in `sdw-config check`, keep the canonical snippet in one place, document the optional step in the install surfaces, and define the new vocabulary.

Why: The companion spec 00154 (split 00145-a) builds the plan/apply core flow and snippet rendering, but a half-wired install can still be silent, hand-written router guidance can be overwritten or duplicated, and install docs can drift from the single canonical snippet. This split pins the refusals, the non-blocking check warning, the single-snippet source, the documentation order, and the glossary and Tier 1 constraints so consumers see one consistent, skippable path.

User-visible change: A consumer whose file already carries a hand-written router reference or whose apply target escapes the project root gets a clear non-zero refusal and no writes; `sdw-config check` warns `autoload-not-configured` with an optional remediation without changing exit behavior; README, website, and `FEATURES.md` show the optional autoload step between `init` and `sdw-doctor check` and state that skipping is supported; `GLOSSARY.md` defines "harness instruction file" and "autoload block".

Scope: Parent acceptance criteria AC8 through AC13, renumbered locally as AC1 through AC6: (AC1 / parent AC8) `autoload-apply` refusals for semantic-reference-no-marker and root-escaping paths (plus absolute, unknown-flag, and unresolved-skills refusal cases already required by the apply contract) with a non-zero exit naming the reason and no writes; (AC2 / parent AC9) `sdw-config check` warning `autoload-not-configured` in consumer projects with no router reference and optional remediation, with exit code and other findings unchanged; (AC3 / parent AC10) canonical snippet single-source under `skills/sdw-config/`, `consumer_agents_setup.md` linking instead of carrying a second copy, and the duplicated routing-protocol summary reduced to a router link; (AC4 / parent AC11) install docs order `init` -> optional autoload -> `sdw-doctor check`, stating skip is supported, in README Quickstart and section 5 `sdw-config` usage, the website install section, and the `FEATURES.md` `sdw-config` entry; (AC5 / parent AC12) `GLOSSARY.md` terms "harness instruction file" and "autoload block", `sdw-config` Tier 1 within its 120-line budget, and zero runtime dependencies on Node 22 standard library only; (AC6 / parent AC13) website skills-data island regeneration with `node scripts/build-site.cjs` (script-generated, not hand-edited) and site tests when skill descriptions change.

Dependency: Companion spec 00154 (`00154-sdw-config-optional-harness-autoload-pla.md`, split 00145-a) lands first with the `autoload-plan` / `autoload-apply` core flow, candidate scanning, marker insertion/replacement, and topology snippet rendering; this spec builds on that flow and does not re-implement it.

Out of scope: Machine-wide loader files beyond the project, silent edits to hand-written guidance, live session-harness detection, automated mirroring of one block into several instruction files, upstream `npx skills` packaging, and a fresh configuration section absent a concrete consumer need. Also excluded: re-implementing the core plan/apply flow owned by companion spec 00154, the optional `sdw-doctor` warning unless it does not fight doctor's stop-on-error contract (parked assumption), and non-documentation prose changes not required by parent AC8-AC13.

Human-owned decisions: Each consumer decides whether a block belongs in their project at all, which instruction file receives it, and where it sits in that file; hand-written guidance remains theirs to revise. Choices left open for the implementer, within the boundaries in Area 2, are the single storage home for the snippet under `skills/sdw-config/`, whether the optional `sdw-doctor` warning is adopted, re-verification of the candidate list against harness documentation on the implementation day, and whether any consumer need justifies recording the choice in configuration.

## Part 2 — For the implementing agent

### Steps

1. Confirm companion spec 00154 (split 00145-a) is implemented first: the `autoload-plan` / `autoload-apply` core flow, candidate scanning, marker insertion/replacement, and topology snippet rendering exist in `skills/sdw-config/scripts/sdw_config.cjs`. If the companion core flow is not present, stop and report the dependency instead of re-implementing it here.
   Done when: the plan/apply handlers and snippet rendering from 00154 are present and `node --test tests/sdw_config.test.cjs` passes before changes in this spec begin.
2. Enforce the refusal subset in `skills/sdw-config/scripts/sdw_config.cjs` `cmdAutoloadApply` (or equivalent handler): refuse a target that has a semantic reference but no marker, refuse a target path escaping `--root` or absolute, refuse unknown flags, and refuse when the skills root cannot be resolved; each refusal exits non-zero, names the reason, and does not write any file.
   Done when: fixtures for semantic-only target, `../outside.md`, absolute path, unknown flag, and unresolved skills root exit non-zero with a reason naming the cause and leave target files unchanged (content and mtime snapshot).
3. Add warning `autoload-not-configured` with remediation `sdw-config autoload-plan (optional)` to `cmdCheck` in `skills/sdw-config/scripts/sdw_config.cjs` for consumer projects with no router reference in any candidate file; keep exit code and all other findings unchanged; keep upstream/canonical mode silent because this repo's semantic references are detected; keep `cmdInit` free of instruction-file writes. Adopt the optional `sdw-doctor` warning only if it does not fight doctor's stop-on-error contract; otherwise leave it out.
   Done when: consumer `check` without a router reference prints warning `autoload-not-configured` with the optional remediation and unchanged exit code and other findings, this repo as upstream stays silent, and `init` still creates only `.sdw/` scaffold with no instruction-file writes.
4. Keep the canonical snippet text in exactly one store under `skills/sdw-config/` (fail-closed loaded template or Tier 2 reference rendered by code, per the parked assumption), not a copy in the setup guide, and replace the copy in `skills/sdw-router/references/consumer_agents_setup.md` with a link to that store; reduce the duplicated routing-protocol summary there to a link to the router.
   Done when: `skills/sdw-router/references/consumer_agents_setup.md` does not carry a second snippet copy, links to the single canonical snippet, its routing-protocol summary is removed or reduced to a router link, and `node --test tests/sdw_config.test.cjs` passes.
5. Update installer-facing documentation and vocabulary, and do not add runtime dependencies: in `README.md` Quickstart and section 5 `sdw-config` usage, the `docs/index.html` install section, and the `FEATURES.md` `sdw-config` entry, show the optional autoload step after `sdw-config init` and before `sdw-doctor check`, each stating that skipping is supported; add "harness instruction file" and "autoload block" to `GLOSSARY.md`; keep `skills/sdw-config/SKILL.md` inside its 120-line Tier 1 budget on Node 22 standard library only.
   Done when: each named surface shows the optional step between `init` and `sdw-doctor check` and states skip support, `GLOSSARY.md` defines both terms, `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` passes, and, if skill descriptions changed, `node scripts/build-site.cjs` regenerated the island (never hand-edited) and `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` passes.
6. Pin the fixture scenarios for this split in `tests/sdw_config.test.cjs` (and the doctor suite only if the optional doctor warning is adopted), do not touch out-of-scope surfaces: refusal cases, consumer check warning, upstream check silence, skip zero-write snapshot, single snippet source, and documentation-surface checks; verify no new runtime dependency appears in `package.json`.
   Done when: `node --test tests/sdw_config.test.cjs` passes, refusal targets remain unchanged, warning/exit-code expectations hold, and `package.json` dependencies remain unchanged.

Exact files and symbols: `skills/sdw-config/scripts/sdw_config.cjs` (`resolveSkillsRoot`, `cmdInit`, `cmdCheck`, `isPathInside`, `cmdAutoloadApply` / `cmdAutoloadPlan`), one canonical snippet store under `skills/sdw-config/` (`templates/autoload-block.md` or `references/`), `skills/sdw-router/references/consumer_agents_setup.md` (link, de-duplicated), `skills/sdw-config/SKILL.md` (Tier 1 budget), `tests/sdw_config.test.cjs`, `README.md`, `FEATURES.md`, `GLOSSARY.md`, `docs/index.html`, `scripts/build-site.cjs`, and conditionally `skills/sdw-doctor/references/checks.md` and the doctor suite.

### Design Intent

Placement judgment and consent stay in the companion split (00154), while this split pins the deterministic safety guard, the non-blocking check visibility, one canonical snippet source to prevent drift, and consistent install documentation. Scripts prove refusals and findings; the single snippet store keeps router guidance from being copied or diverging; docs expose the optional step in a fixed order while preserving skip as a first-class outcome; vocabulary and budget constraints keep the shipped skill lean and understandable.

### Acceptance Criteria

- AC1: If `autoload-apply` targets a file with a semantic reference but no marker or a path escaping the project root, then the system shall refuse with a non-zero exit naming the reason and shall write nothing.
- AC2: When `sdw-config check` runs in a consumer project with no router reference in any candidate file, the system shall warn `autoload-not-configured` with the optional remediation and shall keep its exit code and all other findings unchanged.
- AC3: The canonical snippet text shall exist in exactly one place under `skills/sdw-config/`, `consumer_agents_setup.md` shall link to it instead of carrying a second copy, and the routing-protocol summary duplicated there shall be removed or reduced to a link to the router.
- AC4: The implementation shall update install documentation so the optional autoload step appears after `sdw-config init` and before `sdw-doctor check` in README Quickstart and section 5 `sdw-config` usage, the website install section, and the `FEATURES.md` `sdw-config` entry, and each mention shall state that skipping is supported.
- AC5: The system shall add the terms "harness instruction file" and "autoload block" to `GLOSSARY.md` and shall keep `sdw-config` Tier 1 within its 120-line budget and zero runtime dependencies (Node 22 standard library only).
- AC6: If skill descriptions change, then the system shall regenerate the website skills-data island with `node scripts/build-site.cjs` (never hand-edit it) and shall run `tests/sdw_site.test.cjs` and `tests/sdw_site_interactions.test.cjs` before delivery.

Parent mapping (split 00145-b of parent spec 00145): local AC1 = parent AC8; local AC2 = parent AC9; local AC3 = parent AC10; local AC4 = parent AC11; local AC5 = parent AC12; local AC6 = parent AC13.

### Invariants & Edge Cases

- Producers: `autoload-apply` from companion 00154 remains the only SDW producer of the marker block in a consumer instruction file; this split constrains its refusals and check visibility, and `sdw-config init` produces no instruction file. The single canonical snippet under `skills/sdw-config/` is the only source rendered by code and linked from docs.
- Consumers: consumer harnesses loading the instruction file, `sdw-config check` (warning only, exit unchanged), `sdw-config` skill placement flow, and install-doc readers. `sdw-router/references/consumer_agents_setup.md` consumes the snippet via a link rather than a copy.
- Ordering keys: refusal checks are deterministic (path containment against `--root`, semantic-vs-marker detection); check warning ordering stays deterministic with existing findings unchanged; documentation surfaces list the optional autoload step strictly after `sdw-config init` and before `sdw-doctor check`. No timestamp or mtime ordering is used.
- Legacy data: pre-existing semantic references with no marker (including this repo's `AGENTS.md` section 5-6 shape and manual snippets per spec 00003) are refused on apply and detected read-only; upstream mode stays silent in check; existing docs and glossary entries outside the named additions stay unchanged.
- Multi-attempt and failure-after-success sequences: every refusal exits non-zero, names the reason, and writes nothing, leaving targets unchanged after any earlier successful step; repeated refusal attempts remain side-effect-free; check warnings never alter exit code or other findings across runs; a changed mind re-runs placement in the companion flow and never transfers confirmation to another file.

### Negative scenarios

- Semantic-only target on `autoload-apply`: expect non-zero exit naming the reason and the target file unchanged (content and mtime snapshot).
- Path escaping `--root` (`../outside.md`), absolute path, unknown flag, and unresolved skills root: expect refusal, non-zero exit naming the cause, and nothing written.
- User skip at confirmation: expect zero writes verified by mtime/content snapshot, with manual fallback named in one line.
- Consumer `check` without a router reference: expect warning `autoload-not-configured` with remediation `sdw-config autoload-plan (optional)`, exit code and other findings unchanged.
- Upstream/canonical `check` (this repo): expect no `autoload-not-configured` warning because semantic references are detected.
- Skill description change without island regeneration: expect site tests to fail until `node scripts/build-site.cjs` is run; island must not be hand-edited.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00155-harness-autoload-refusals-doctor-warning.md`
- `node --test tests/sdw_config.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-config/scripts/sdw_config.cjs autoload-plan --root <fixtureRoot>`
- `node scripts/build-site.cjs` and `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` (only if skill descriptions change)

## Notes

- Split 00145-b of parent spec 00145 (`00145-v01-us-215-feat-sdw-config-optional-harness.md`); companion spec 00154 (`00154-sdw-config-optional-harness-autoload-pla.md`) owns the core plan/apply flow and snippet rendering.
- Keep the scaffold frontmatter fields unchanged and status `draft` until human sign-off.
- Implementation anchors: `skills/sdw-config/scripts/sdw_config.cjs` (refusal subset in apply, check warning, exported for tests), one canonical snippet store under `skills/sdw-config/` (possibly `skills/sdw-config/templates/autoload-block.md` loaded fail-closed by the script or a Tier 2 reference rendered by code), `skills/sdw-router/references/consumer_agents_setup.md` (link, de-duplicated), `README.md`, `FEATURES.md`, `GLOSSARY.md`, `docs/index.html`, and conditionally `skills/sdw-doctor/references/checks.md` and the doctor suite.
- No new config key by default: whether autoload was applied is discoverable from the instruction file scan; an `autoload.*` config section is out of scope unless the implementer shows a consumer that needs it (YAGNI).
- Security note: instruction files are the highest-trust text in a repo. The block contains load-and-route instructions only, no commands; the refusal paths exist partly so SDW never becomes a silent editor of hand-written rules.
- Docs sync checklist for implementation: `skills/sdw-config/SKILL.md` (Tier 1 budget), `skills/sdw-router/references/consumer_agents_setup.md` (link, de-duplicate), `README.md` Quickstart, "After install" section, and `sdw-config` usage section, `FEATURES.md` `sdw-config` section, `GLOSSARY.md` new terms, `docs/index.html` install section (plus island regeneration and site tests when skill descriptions change), `.sdw/directory-structure.md` consumer template note if layout prose changes, and `skills/sdw-doctor/references/checks.md` only if the optional doctor warning is kept.

## Out of Scope

| Feature | Reason |
|---|---|
| Writing user-global loader files (`~/.claude/CLAUDE.md`, etc.) | Per-project block already covers hybrid installs; global files affect every repo on the machine |
| Auto-updating hand-written (semantic) autoload text | Refusal path; humans rewrite their own rules, SDW only manages its marker block |
| Detecting which harness the current session runs | The script cannot know; the skill recommends from repo evidence and asks |
| Syncing the block across multiple instruction files | One primary file; mirrors are a manual user decision (duplicate warning only) |
| Changing `npx skills` install behavior | Packaging is upstream of `sdw-config`; this feature starts at workspace init |
| New `autoload.*` config section by default | Deferred under YAGNI; applied state is discoverable from the instruction file via marker/semantic scan unless a consumer need is shown |
| Re-implementing the plan/apply core flow owned by companion spec 00154 | Split ownership; this spec only pins refusals, check warning, snippet single-source, docs, and vocabulary |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |


| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Companion dependency | Spec 00154 (split 00145-a) lands first with plan/apply core flow and snippet rendering | This split extends that flow without re-implementing it; dependency is stated in Part 1 and Area 2 step 1 | n |
| Doctor warning scope | `sdw-config check` warning suffices; add the `sdw-doctor` warning only if it does not fight doctor's stop-on-error contract | The source marks the doctor part optional within this spec and allows dropping it if it conflicts | n |
| Canonical snippet storage | Exactly one copy under `skills/sdw-config/`, as either a fail-closed loaded template or a Tier 2 reference rendered by code; implementer picks one | The source allows either location but forbids a second copy; the choice is an implementation detail, parked not blocking | n |
| Candidate list currency | Use the listed candidate set from the parent flow, re-verify against harness docs at implementation time, and assert nothing beyond repo evidence | The source requires verification at implementation time and forbids asserting beyond evidence in repo | n |
| Config surface | No new config key; applied state read from the instruction file scan | Marker/semantic scan is self-describing; a config section is deferred absent a demonstrated consumer need | n |
| Current-harness detection | The script never detects the current session harness; the skill recommends from repo evidence and asks the user | Scripts cannot know the harness; placement judgment and consent stay with the LLM step and the user | n |
| Router-only canonical block | Name the router only and state the rules hop explicitly; ship no second both-skills variant | Router-only is leanest, avoids double-loading `sdw-rules` and version-split risk; the both-named form helps only deterministic `@include` harnesses | n |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter unchanged and EARS acceptance criteria valid in authoring mode | Run `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring` on this spec |
| Dependency ready | Companion spec 00154 core plan/apply flow and snippet rendering implemented | Check `sdw_config.cjs` handlers and `node --test tests/sdw_config.test.cjs` |
| Fixture coverage | Refusal, check warning/silence, skip snapshot, and single-snippet fixture scenarios pass | `node --test tests/sdw_config.test.cjs` and doctor suite if optional warning adopted |
| Tier-1 budget | `sdw-config` SKILL.md stays within its 120-line budget with zero runtime dependencies | `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` plus line count |
| Docs and island | Install docs updated in all named surfaces; island regenerated (never hand-edited) and site tests run if skill descriptions change | `node scripts/build-site.cjs`, then `tests/sdw_site.test.cjs` and `tests/sdw_site_interactions.test.cjs` |

## Validation & Observation Notes

### Telemetry & Observable Signals

- `autoload-apply` refusals print the target file, action `refused`, and the named reason; non-zero exit; no writes occur. Apply successes print file, action (`created` | `inserted` | `updated`), and snippet paths used.
- `sdw-config check` in a consumer project without autoload prints warning `autoload-not-configured` with remediation `sdw-config autoload-plan (optional)` and keeps exit code and other findings unchanged; upstream/canonical runs stay silent.
- Install documentation surfaces show the optional autoload step after `sdw-config init` and before `sdw-doctor check` and state skip support; `GLOSSARY.md` defines "harness instruction file" and "autoload block".
- `skills/sdw-router/references/consumer_agents_setup.md` links to the single canonical snippet store under `skills/sdw-config/` and contains no second copy.

Fixture scenarios to pin (in `sdw_config.test.cjs` / doctor suite):

| Scenario | Expected |
|---|---|
| apply, semantic-only file | exit non-zero naming reason, file unchanged (content and mtime snapshot) |
| apply, `../outside.md` and absolute path | exit non-zero naming reason, nothing written |
| apply, unknown flag / unresolved skills root | exit non-zero naming reason, nothing written |
| check, consumer without autoload | warning `autoload-not-configured` with optional remediation, exit code and other findings unchanged |
| check, upstream this repo | no `autoload-not-configured` warning (semantic references detected) |
| apply, missing `.cursor/rules/x.mdc` target | creates file with parents under root only (companion flow behavior pinned here as refusal boundary check) |
| skip at confirmation | zero writes verified by mtime/content snapshot, manual fallback named in one line |
| snippet single-source | one canonical snippet under `skills/sdw-config/`, `consumer_agents_setup.md` links and holds no duplicate routing summary |
| docs and glossary | all named surfaces show ordered optional step with skip support; both glossary terms defined; Tier 1 budget and zero runtime deps held |
| skill descriptions changed | island regenerated via `build-site.cjs` (never hand-edited) and both site test files pass |

### Negative & Failing Test Scenarios

- User skips at confirmation: expect zero writes, verified by mtime/content snapshot, with the manual fallback named in one line.
- Apply with an unknown flag: expect refusal, non-zero exit, nothing written.
- Apply in a root with no resolved skills: expect fail-closed refusal naming the cause, nothing written.
- Apply targeting a semantic-only file, an absolute path, or a path escaping `--root`: expect non-zero exit naming the reason and the target file unchanged.
- Consumer `check` without a router reference: expect only the added warning with exit code and other findings unchanged, never an error-level failure.
- Plan JSON shape instability across runs: expect a stable reported shape (`skillsRoot`, `skillsMode`, snippet, per-candidate fields) so the skill step can consume it deterministically.

## Memory Reconciliation

- Consulted: `memo bootstrap` and `memo search "00155 harness autoload refusals doctor warning snippet"` run on 2026-12-15 returned zero matching traps and only active decisions (`affected-tests-enchances-runalltests`, `parallel-dag-*`, `issue-206-runs-after-225-dual-layer-adaptation`), none recording the harness-autoload refusal, check-warning, snippet-single-source, or install-doc gap. Parent 00145's 2026-12-15 consult returned only `ship-pr-needs-gh-json-checks` and constitution/history hints, also unrelated.
- Fixed by this spec: n/a because no active trap records the harness-autoload refusal, check-warning, snippet-single-source, or doc-order gap; the defect is absent capability, not a recorded trap.
- Not fixed: the returned trap `ship-pr-needs-gh-json-checks`, the `parallel-dag-*` / `affected-tests-enchances-runalltests` / `issue-206-runs-after-225-dual-layer-adaptation` decisions, and the constitution/history hints remain active context on their own backends and are retired, if at all, by their own specs; none describes this specification's gap.
```
