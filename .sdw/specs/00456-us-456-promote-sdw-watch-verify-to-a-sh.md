---
id: "456"
slug: 00456-us-456-promote-sdw-watch-verify-to-a-sh
title: "Promote sdw-watch-verify to a shipped product skill with router, docs, site, and constitution coverage"
source: github
sourceIssue: 456
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/456
type: feature
status: implemented
specDate: 2026-12-27
---
# Promote sdw-watch-verify to a shipped product skill with router, docs, site, and constitution coverage

**Goal:** Promote the repository-local `sdw-watch-verify` utility under `.agents/skills/` into a canonical shipped product skill at `skills/sdw-watch-verify/`, register it in `sdw-router`, packaging, docs, website catalog, and constitution, and improve its instructions to state that it is the companion feeding `sdw-batch --loop`.

**Why:** `sdw-watch-verify` currently exists only under `.agents/skills/sdw-watch-verify/`, so `npx skills` consumers cannot discover or install it; `sdw-router` has no entry, and the docs, website catalog, packaging checks, and constitution omit it. The skill wraps `sdw-verify` and feeds confirmed defects into a parallel `sdw-batch --loop` session, so the shipped skill text also needs the explicit companion relationship and the proven read-only watcher workflow.

**User-visible change:** Consumers can install and route `/sdw-watch-verify` like any other shipped SDW skill; the router, docs, website catalog, and constitution describe it; the skill announces that it feeds `sdw-batch --loop`.

**Scope:** Move `.agents/skills/sdw-watch-verify/` into canonical `skills/sdw-watch-verify/` with `SKILL.md`, a protocol reference, and evals; remove the repo-local duplicate; add router matrix, routing-table, intent-rule, and explicit-skill entries; update `sdw-doctor`, packaging counts, docs, website catalog/data island, and constitution `agent-entrypoints` area; update tests asserting 18 shipped skills to 19.

**Out of scope:** None - topics outside this skill promotion, routing, docs, website, and constitution coverage scope.

**Human-owned decisions:** Use `skills/` as the single canonical source and retire the `.agents/skills/sdw-watch-verify/` copy; ship 19 `sdw-*` skills (20 discoverable including `ws-memo`); keep the priority-field contract in #459 and the batch loop reordering in #458 so this issue stays focused on promotion and its docs/site/constitution surfaces.

## Implementation Plan

### Prior Work Sweep

Inspected `.agents/skills/sdw-watch-verify/SKILL.md`, `skills/sdw-router/SKILL.md`, `skills/sdw-router/references/routing_table.md`, `skills/sdw-router/scripts/sdw_router.cjs` (`INTENT_RULES`, `knownExplicitSkills`), `skills/sdw-doctor/scripts/sdw_doctor.cjs` (`EXPECTED_SKILLS`), `scripts/verify_skills.cjs`, `scripts/build-site.cjs` (`GROUPS`), `README.md`, `FEATURES.md`, `GLOSSARY.md`, `docs/index.html`, `docs/llms.txt`, and constitution area `area-agent-entrypoints.md`. Confirmed the repo ships 18 `sdw-*` skills under `skills/` with count assertions in `tests/sdw_router.test.cjs`, `tests/sdw_verify.test.cjs`, `tests/sdw_yolo.test.cjs`, `tests/sdw_site.test.cjs`, and `tests/sdw_site_interactions.test.cjs`; `sdw-watch-verify` is absent from the router and docs; and `.agents/skills/sdw-watch-verify/SKILL.md` still describes itself as repository-local with no product packaging. Queried memory through SDW memory: no conflicting spec or trap.

### Ordered Steps

1. **Promote the skill tree.** Create `skills/sdw-watch-verify/SKILL.md`, `skills/sdw-watch-verify/references/watch_verify_protocol.md`, and `skills/sdw-watch-verify/evals/evals.json`; carry the existing read-only watcher/verifier workflow and improve the instructions to cover `sdw-monitor --until run_finished`, isolated `/tmp` `git archive` verification with unconditional cleanup, issue-body validation before filing, and the explicit companion relationship feeding `sdw-batch --loop`. Remove `.agents/skills/sdw-watch-verify/` so only the canonical copy remains.
   - Done when: `node scripts/verify_skills.cjs verify`, `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`, and `node skills/sdw-rules/scripts/sdw_rules.cjs audit-skills` pass, and `.agents/skills/sdw-watch-verify/SKILL.md` is gone.

2. **Register the router entry.** Add the `sdw-watch-verify` row to the routing matrix in `skills/sdw-router/SKILL.md`, the skill section in `skills/sdw-router/references/routing_table.md`, and the `INTENT_RULES` and `knownExplicitSkills` entries in `skills/sdw-router/scripts/sdw_router.cjs`.
   - Done when: explicit `/sdw-watch-verify` and watcher-intent prompts route to `sdw-watch-verify`, while monitor prompts remain on `sdw-monitor` and manual verification prompts remain on `sdw-verify`.

3. **Update packaging, docs, and website surfaces.** Add `sdw-watch-verify` to `EXPECTED_SKILLS` in `skills/sdw-doctor/scripts/sdw_doctor.cjs`, add it to the `GROUPS` catalog in `scripts/build-site.cjs`, and update `README.md` (19 `sdw-*` skills and 20 discoverable including `ws-memo`, skill table, install commands, repository tree), `FEATURES.md`, `GLOSSARY.md`, `docs/llms.txt`, and `docs/index.html` copy. Add the companion `sdw-batch --loop` cross-reference in the watch-verify skill text and in `skills/sdw-batch/SKILL.md`/`references/batch_protocol.md` where loop feeding is described. Update the hardcoded 18-skill assertions in router, doctor, verify, yolo, and site tests, and add focused `tests/sdw_watch_verify.test.cjs` coverage.
   - Done when: packaging and doctor report 19 shipped skills, docs and site copy state the correct counts, and focused/router/site tests pass.

4. **Fold the constitution and regenerate the site.** Update `.sdw/specs/constitution/area-agent-entrypoints.md` current-state prose to describe the shipped `sdw-watch-verify` skill and router entry, bump its `synthesized-through` marker to the folded ledger order, and regenerate `docs/index.html` and `docs/constitution.html` with `node scripts/build-site.cjs`.
   - Done when: `node skills/sdw-project/scripts/sdw_project.cjs check --root .` exits `0` with no drift and a second build-site run is unchanged.

5. **Run the validation commands.** Execute every validation command below and fix any failures.
   - Done when: all validation commands exit `0`.

### Exact Files and Symbols

- `.agents/skills/sdw-watch-verify/SKILL.md` (retired source)
- `skills/sdw-watch-verify/SKILL.md`, `skills/sdw-watch-verify/references/watch_verify_protocol.md`, `skills/sdw-watch-verify/evals/evals.json`
- `skills/sdw-router/SKILL.md`, `skills/sdw-router/references/routing_table.md`, `skills/sdw-router/scripts/sdw_router.cjs` (`INTENT_RULES`, `knownExplicitSkills`)
- `skills/sdw-doctor/scripts/sdw_doctor.cjs` (`EXPECTED_SKILLS`)
- `skills/sdw-batch/SKILL.md`, `skills/sdw-batch/references/batch_protocol.md` (companion cross-reference)
- `scripts/build-site.cjs` (`GROUPS`), `docs/index.html`, `docs/constitution.html`, `docs/llms.txt`
- `README.md`, `FEATURES.md`, `GLOSSARY.md`
- `.sdw/specs/constitution/area-agent-entrypoints.md`
- `tests/sdw_router.test.cjs`, `tests/sdw_verify.test.cjs`, `tests/sdw_yolo.test.cjs`, `tests/sdw_site.test.cjs`, `tests/sdw_site_interactions.test.cjs`, `tests/sdw_watch_verify.test.cjs`

### Acceptance Criteria

- AC1: The system shall ship `sdw-watch-verify` under `skills/sdw-watch-verify/` as a canonical three-tier skill with `SKILL.md` frontmatter, load announcement, `package.json` version directive, `sdw-rules` reference, ordered steps with `Done when:` gates, exact commands, prohibitions, references, and `evals/evals.json`, with no duplicate skill left under `.agents/skills/sdw-watch-verify/`.
- AC2: The system shall describe the proven read-only watcher workflow in `skills/sdw-watch-verify/SKILL.md` and `references/watch_verify_protocol.md`, including event waiting, isolated `/tmp` verification with cleanup, validated issue filing, and the explicit statement that `sdw-watch-verify` is the companion feeding `sdw-batch --loop`.
- AC3: When `sdw-router` scans or routes prompts, the system shall cover `sdw-watch-verify` in the routing matrix, routing table, keyword intent rules, and known explicit skills while preserving existing `sdw-monitor` and `sdw-verify` routes for their own intents.
- AC4: When `node scripts/verify_skills.cjs verify` and `node skills/sdw-doctor/scripts/sdw_doctor.cjs check` run, the system shall report 19 shipped `sdw-*` skills with all eval files valid and zero skill errors.
- AC5: The system shall document `sdw-watch-verify` and the updated 19-skill count in `README.md`, `FEATURES.md`, `GLOSSARY.md`, `docs/llms.txt`, router docs, and `docs/index.html`, and shall regenerate the site with `node scripts/build-site.cjs` so the skills catalog and data island include `sdw-watch-verify`.
- AC6: The system shall update `.sdw/specs/constitution/area-agent-entrypoints.md` current-state prose and `synthesized-through` marker, regenerate `docs/constitution.html`, and pass `node skills/sdw-project/scripts/sdw_project.cjs check --root .` with no drift.
- AC7: When focused watch-verify, router, packaging, documentation, and site tests run, the system shall pass with assertions covering the 19-skill catalog and the new skill.
- AC8: When `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`, `node skills/sdw-rules/scripts/sdw_rules.cjs audit-skills`, and `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` run, the system shall pass with exit code `0`.

## Invariants & Edge Cases

- **Producers & consumers:** `skills/sdw-watch-verify/` produces the canonical skill package; `sdw-router` discovers and routes it; `sdw-doctor` and `verify_skills.cjs` verify its presence and eval file; `scripts/build-site.cjs` and docs consume the skill directory and frontmatter; `sdw-project check` consumes the constitution area prose and marker. No product skill depends on `.agents/skills/`.
- **Ordering keys:** Catalog and routing order follow existing group order (`Orchestration`) and alphabetical skill discovery; the 19-skill count replaces 18 everywhere; the constitution marker is at least the folded ledger order for `agent-entrypoints`.
- **Legacy data:** Consumers installing from `skills/` continue to resolve other skills unchanged; repo-local `.agents/skills/sdw-watch-verify` removal does not alter consumer installations; existing docs count lines and tests are updated together so no stale 18-skill claim remains.
- **Multi-attempt/failure-after-success sequences:** Repeated build-site runs are idempotent; repeated doctor and verify_skills runs report the same 19-skill result; a missing eval file, unreadable SKILL.md, or duplicate `.agents/skills/sdw-watch-verify` fails packaging or doctor checks.

### Negative scenarios

- NS1 (AC1): A missing `evals/evals.json`, a missing `sdw-rules` reference, or a leftover `.agents/skills/sdw-watch-verify/` duplicate must fail packaging or doctor checks.
- NS2 (AC2): A watch-verify skill that omits the `sdw-batch --loop` companion relationship or cleanup instruction must fail the focused skill-content test.
- NS3 (AC3): A prompt like `monitor active batch` must still route to `sdw-monitor`, and `verify spec 00389` must still route to `sdw-verify`.
- NS4 (AC4/AC5): A stale 18-skill count, missing catalog card, or stale skills-data island must fail packaging or site tests.
- NS5 (AC6): A stale constitution `synthesized-through` marker or unregenerated `docs/constitution.html` must fail `sdw_project check` or site freshness.
- NS6 (AC7/AC8): Any failing focused test, doctor, audit-skills, or authoring validation must block delivery.

### Validation commands

- `node --test tests/sdw_router.test.cjs tests/sdw_verify.test.cjs tests/sdw_yolo.test.cjs tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs tests/sdw_watch_verify.test.cjs`
- `node scripts/verify_skills.cjs verify`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-rules/scripts/sdw_rules.cjs audit-skills`
- `node skills/sdw-project/scripts/sdw_project.cjs check --root .`
- `node scripts/build-site.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: SDW memory query returned no conflicting records; evidence captured from repository inspection of the local watch-verify skill, router, packaging, docs, site, tests, and constitution surfaces.
- Fixed by this spec: n/a because this is a newly filed enhancement issue.
- Not fixed: n/a.
