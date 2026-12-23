# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00135-us-200-reverse-specs-from-constitution-only
- **Run ID:** run-1797307925130-00135-us-200-reverse-specs-fro
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-15T04:12:06.035Z

## Harness Reload

- **Previous Slug:** 00134-us-200-feat-reconstructable-constitutio
- **Changed Files:**
  - `AGENTS.md`
  - `skills/sdw-project/SKILL.md`
  - `skills/sdw-project/references/constitution_format.md`
  - `skills/sdw-project/scripts/sdw_project.cjs`
- **At Head:** b8e935e44f1df8429d8809335f6fc3a96227e84d

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Establish deterministic architectural standards, test criteria, and automated verification boundaries for experimental reverse-specs generated only from the constitution bundle, fenced away from the real specification set.
- **Test Plan:** Non-empty output without `--force`: refusal leaves all files hash-identical.
- **Target Files:**
  - `skills/sdw-project/scripts/sdw_project.cjs`

## Refined Spec Snapshot

```markdown
---
id: "200"
slug: 00135-us-200-reverse-specs-from-constitution-only
title: "feat: experimental reverse-specs generated only from constitution"
source: github
sourceIssue: 200
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/200
type: feature
status: awaiting-approval
specDate: 2026-12-14
---
# Specification — feat: experimental reverse-specs generated only from constitution

## Description

Add an experimental, explicit-only `sdw-project reverse-specs` subcommand that converts the Product Constitution bundle into specifications, reading **only** the constitution bundle (router file plus files it links inside the constitution directory) and writing locally-numbered specs under `{areasDir}/reverse-specs`. It never reads original specifications, the spec registry, or product code; gaps and broken links are reported and marked in the output instead of being filled from elsewhere. Split from 00134 by grill decision (2026-12-14); blocked on 00134 delivering the enriched reconstructive constitution format.

## Problem

Spec 00134 makes the constitution detailed enough to reconstruct from, but nothing converts that bundle back into specifications. Without the reverse conversion, "reconstructable" stays an untested claim: nobody can show that the bundle alone (original specs and code removed) yields detailed-enough specs, nor on a substituted stack. The conversion must be fenced so the experiment cannot contaminate the real specification set: output stays in `reverse-specs/`, originals and `index.specs.md` are never written, and no delivery hook ever runs it.

## Goal

Prove the round trip experimentally: enriched constitution in (00134), specs out, with the originals hidden. Input is only the constitution bundle; output is self-contained current-state specs valid in `sdw-spec` authoring mode, encoding binding contracts versus the replaceable stack choice.

## Proposal

### 1. Bundle-only reading

- Start at `constitution.file`; follow relative links to area subfiles under `constitution.areasDir` and any related files linked from router or areas **inside** the constitution directory. Both split (area subfiles) and inline unsplit modes convert.
- Never read original specification files, `index.specs.md`, or product code. Links escaping the constitution directory are not followed and are reported.
- Missing detail needed for a spec is marked in the output as a gap/assumption note. A broken constitution link is reported and marked as a gap; conversion continues from the readable remainder. If the router file itself is missing or unreadable, the command fails non-zero and writes nothing.

### 2. Output fence

- Write only under `{areasDir}/reverse-specs/` (default `{specsDir}/constitution/reverse-specs`), files locally numbered `00001-<slug>.md`, `00002-<slug>.md`, … in that directory only.
- Never write to the specs directory root and never edit `index.specs.md`.
- Refuse to run when the output directory is non-empty without `--force`, leaving every existing file untouched. With `--force`, replace the whole directory (generate-then-swap; a failed generation leaves the previous directory untouched).
- No new config key (grill decision 2026-12-14): the output directory derives from `areasDir`; no toggle beyond `constitution.enabled` plus explicit manual invocation.

### 3. Granularity and content

- One reverse-spec per constitution area, in router order, plus one project-level architecture spec first when project-level architecture content exists. No index file inside `reverse-specs/`; numbering is the deterministic order.
- Each generated spec is a clean current-state rewrite: self-contained, valid in `sdw-spec` authoring mode, no copied original spec text, no references/links to original spec files. Provenance is limited to neutral metadata ("experimentally generated from the Product Constitution").
- Stack-agnostic encoding: behavior and observable contracts are binding; the current stack recorded by the architecture content is expressed as the current, replaceable choice.
- Superseded behavior is not replayed (00134 current-state rule); one spec per historical ledger row is explicitly not the granularity.

### 4. Experimental framing

- Explicit manual invocation only. `sdw-ship-pr` and every delivery hook must never run it; labeled experimental in `sdw-project` docs/help and routed by `sdw-router` like existing subcommands.
- While `constitution.enabled` is not `true`, the subcommand is a no-op exiting `0` and writing nothing, like every other constitution subcommand.
- Script-side work stays deterministic, Node.js standard library only, atomic writes; prose synthesis remains host-agent work guided by the skill (no LLM/API calls from the script), mirroring the constitution synthesis contract.

### 5. Round-trip proof

Fixture: bootstrap the enriched constitution (00134) from implemented specs including at least one supersession, remove/hide original specs and code, run `reverse-specs` from the bundle alone, and show generated specs pass `validate_spec.cjs --mode=authoring` with superseded wording absent, original-spec references absent, and architecture stack marked replaceable.

## Out of scope

- Promoting, merging, or auto-installing reverse-specs as real specifications (output stays in `reverse-specs/` until a human decides otherwise).
- Byte-identical or history-replaying reconstruction.
- Script-side LLM/API synthesis calls or any new runtime dependency.
- Deriving output from git history or from product code.
- Generator enrichment itself (spec 00134 owns it; this spec consumes its format).

### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for experimental reverse-specs generated only from the constitution bundle, fenced away from the real specification set.

### Prior Work Sweep

Reviewed specs 00089 (constitution source rule AC8), 00134 (enrichment split source), and current `sdw-project` subcommands (`update|bootstrap|check`) prior to formulation.

## Acceptance Criteria

- AC1: When `sdw-project reverse-specs` runs, the system shall read only the constitution bundle (router file plus its linked files inside the constitution directory, in split or inline mode) and shall not read original specification files, the spec registry, or product code.
- AC2: The system shall write only under `{areasDir}/reverse-specs` with locally numbered files, shall never overwrite original specifications or `index.specs.md`, shall refuse a non-empty output directory without `--force` leaving existing files untouched, and with `--force` shall replace the whole directory.
- AC3: The system shall generate one reverse-spec per constitution area in router order, plus one project-level architecture spec first when project-level architecture content exists.
- AC4: The system shall generate each reverse-spec as a self-contained current-state specification valid in `sdw-spec` authoring mode, with no references to original spec files and only neutral constitution provenance metadata.
- AC5: The system shall express binding behavior and observable contracts as requirements in generated reverse-specs, and the system shall express the current stack as the replaceable choice recorded by the architecture content.
- AC6: When constitution detail needed for a spec is missing or a constitution link is broken, the system shall report it and mark the gap in the output, continuing from the readable remainder; when the router file is missing or unreadable, the system shall fail non-zero and write nothing.
- AC7: While `constitution.enabled` is not `true`, the system shall make `reverse-specs` exit `0` writing nothing, and the system shall never invoke `reverse-specs` automatically as part of a delivery hook.
- AC8: When a fixture removes original specs and code after enriched bootstrap (00134), the system shall generate reverse-specs from the constitution bundle alone such that every generated spec passes `validate_spec.cjs --mode=authoring` with superseded behavior absent.
- AC9: The system shall keep all writes atomic, Node.js standard-library-only, and inside the project root, and `sdw-spec` scanners shall never mistake `reverse-specs/` output for real specifications.

## Invariants & Edge Cases

- Producers: `sdw-project reverse-specs` in `skills/sdw-project/scripts/sdw_project.cjs` is the only producer, writing `{areasDir}/reverse-specs/NNNNN-<slug>.md`; its input producer is 00134's enriched constitution bundle (`constitution.file` router + linked area/related files).
- Consumers: human experimenters only. `sdw-spec` validate/sync/list scanning of `{specsDir}` must ignore the `constitution/reverse-specs/` subtree; `sdw-run` spec ingestion must never select a reverse-spec as a real specification.
- Ordering keys: router area order determines numbering (`00001` = project architecture spec when present, then areas in router order); numbering is a pure function of bundle content, so identical bundles produce identical numbering.
- Legacy data: pre-00134 constitutions (summary-only prose) still convert; missing detail surfaces as marked gaps per AC6 rather than failure. Inline (unsplit) bundles convert from the router file alone.
- Multi-attempt and failure-after-success sequences: a repeated run without `--force` refuses untouched; `--force` generation builds off to the side and swaps only on success, so a failed forced regeneration leaves the previous directory intact; failure-after-success in the bundle read (broken link) degrades to marked gaps, never to silent omission.
- Invariants touched (retro hint): Reverse-specs reading is bundle-only (never specs, registry, or code); writes are fenced to `reverse-specs/` and never touch originals or `index.specs.md`.

## Notes

- Split from issue #200 / spec 00134 by grill decision (2026-12-14); blocked on 00134 delivery. Implementation order is a maintainer decision after both specs reach `awaiting-approval`.
- Rewrite 2026-12-14 (all-open-issues import batch, specs 00136-00141): added the final Memory Reconciliation section per the standing end-of-spec rule; status unchanged.
- Grill defaults settled without further rounds per maintainer instruction (2026-12-14): whole-directory `--force` replace; per-area granularity in router order with architecture spec first, no index file; no new config key (derived from `areasDir`); broken link = report + gap + continue, missing router = fail non-zero writing nothing.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---|---|
| Promoting reverse-specs into real specifications | Experiment fence; human decision only |
| Generator enrichment | Owned by sibling spec 00134 |
| New config key or toggle for output location | Grill decision: derived from `areasDir`, `constitution.enabled` gates |
| Per-file `--force` merge | Grill decision: whole-directory replace is deterministic |
| Unrelated architecture refactoring | Scope strictly bounded to 00135-us-200-reverse-specs-from-constitution-only |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |


| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |
| Split from 00134 | 00135 blocked on 00134 enriched format | One feature per spec; enrichment independently deliverable | y |
| `--force` semantics | Whole-directory replace, generate-then-swap | Machine-generated experiment output; deterministic | y |
| Granularity | One per area in router order + architecture spec first; no index file | Current-state content, not historical rows | y |
| Config surface | Derived `{areasDir}/reverse-specs`; no new key/toggle | Simplicity; `enabled` + manual invocation suffice | y |
| Broken link / missing detail | Report + mark gap + continue; missing router fails writing nothing | Honest degradation without fetching elsewhere | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Dependency | 00134 enriched constitution format delivered | 00134 registry status `completed` before implementation starts |
| Directory layout | Constitution dirs exist or command creates only under constitution directory | Fixture run in temp workspace |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Deterministic command execution logs and structured console progress reports.
- Non-zero exit codes returned upon validation or verification failures (missing router, refusal without `--force` writes nothing and reports why).

### Negative & Failing Test Scenarios

- Non-empty output without `--force`: refusal leaves all files hash-identical.
- Original specs/index hash-identical after any run, forced or not.
- Disabled constitution: exit `0`, zero writes.
- Broken area link: reported, gap marked, readable areas still convert.
- `sdw-spec` scanners ignore `reverse-specs/` (no registry entries created).

## Memory Reconciliation

- Consulted: per-spec enrichment consult on 2026-12-14 (`sdw-memory query "00135 reverse-specs constitution"`) returned trap `ci-spec-validation-loop-excludes-constitution` (active, the only hint); constitution bundle layout confirmed in constitution router and `area-sdw-project.md`. Earlier vault search for conversion traps returned none.
- Fixed by this spec: n/a because no consulted trap records a defect this specification retires.
- Not fixed: `ci-spec-validation-loop-excludes-constitution` remains active on purpose as an implementation guard for generated reverse-specs content; delivery stays blocked on sibling spec 00134.
```
