---
id: "424"
slug: 00424-us-424-docs-only-launch-polish-highligh
title: "Docs-only launch polish: highlight delivered batch features and add a top-10 home-page power list"
source: github
sourceIssue: 424
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/424
type: feature
status: implemented
specDate: 2026-12-27
---
# Docs-only launch polish: highlight delivered batch features and add a top-10 home-page power list

**Goal:** After treating the current batch specs `00418`, `00414`, `00415`, and `00420` as delivered, update `README.md`, `AGENTS.md`, `FEATURES.md`, `GLOSSARY.md`, the Product Constitution, and the static site so the new capabilities are clearly highlighted, including a new home-page `power-features` section listing at most 10 of the most powerful features with an explicit `and more!` closing line.

**Why:** The current batch delivered risk-traceable specifications, risk obligations and evidence gates, judge/review risk checks, config reference validation and retired-token sweeps, fail-closed conformance symlink discovery, deterministic harness pinning, and the `opencode-agy` multi-agent profile. The homepage already has a 7-card "Why teams switch to SDW" grid, but it has no concentrated marketing-style "most powerful features" list and the docs/constitution have not yet been rolled up for these delivered features.

**User-visible change:** Visitors see a persuasive, concise top-10 power-features list on the home page ending with `and more!`, while README, AGENTS, FEATURES, GLOSSARY, and the constitution describe the delivered batch accurately and link every claim to a shipped mechanism.

**Scope:** Documentation only: `docs/index.html` static copy and new `#power-features` section, optional CSS in `docs/assets/css/style.css`, regenerated `docs/constitution.html` and generated site regions, `README.md`, `AGENTS.md`, `FEATURES.md`, `GLOSSARY.md`, and the Product Constitution router/area files for the delivered batch.

**Out of scope:** Product code, skill scripts, config schema, runtime behavior, new specs, and unverifiable benchmark or pricing claims.

**Human-owned decisions:** None — the list may contain at most 10 feature items with the exact final text `and more!`; treat the four current-batch specs as delivered for documentation purposes.

## Implementation Plan

### Prior Work Sweep

Inspected `docs/index.html` (hero, 7-card `#features` grid, `#how-it-works`, nav and dot-nav, generated catalog/island/footer markers), `docs/assets/css/style.css` (`features-grid`, `feature-card`), `scripts/build-site.cjs` (skills catalog, skills-data island, footer version, `docs/constitution.html` generator), `tests/sdw_site.test.cjs` and `tests/sdw_site_interactions.test.cjs`, `README.md`, `AGENTS.md`, `FEATURES.md`, `GLOSSARY.md`, `skills/sdw-project/scripts/sdw_project.cjs`, and delivered specs `00414`, `00415`, `00418`, `00420`. No `#power-features` homepage section exists, and the constitution has not yet folded the current batch. Queried `sdw-memory`: relevant hints were constitution general, history `00158` docs repositioning, and trap `ci-spec-validation-loop-excludes-constitution`; no conflicting spec or task was found.

### Ordered Steps

1. **Confirm delivered claims from the batch specs.** Read specs `00414`, `00415`, `00418`, and `00420` and the delivered config reference/run gate surfaces so every new sentence names a real mechanism: AC-linked invariants/negative scenarios, risk obligations in prompts and turbo, `riskEvidence`, judge/reviewer risk verdicts, config reference JSON example validation, retired-token sweeps, symlink fail-closed conformance discovery, `pinHarness` marker-only env isolation, and the `opencode-agy` opencode + Antigravity profile.
   - Done when: each homepage/doc claim has a named source behavior and no unsupported superlative remains.

2. **Add the home-page `power-features` section.** Insert `<section id="power-features" ...>` after `#features` and before `#how-it-works` in `docs/index.html`, using `aria-labelledby` and semantic list markup; list at most 10 items and end with a visible `and more!` closing line. Cover the strongest features, including risk-traceable specs, risk evidence gates, independent judge/reviewer risk checks, fail-closed gates, conformance suite segregation and symlink hardening, deterministic harness pinning, multi-agent dispatch with the `opencode-agy` profile, config reference validation, zero-runtime-dependency delivery, and spec-to-PR traceability. Add nav/dot-nav anchor and minimal CSS in `docs/assets/css/style.css` only if needed.
   - Done when: the section renders at most 10 list items with exact text `and more!`, is keyboard/screen-reader accessible, and existing hero/features/how-it-works copy remains intact.

3. **Sync human and agent docs.** Update `README.md` Highlights/Overview and relevant workflow sections, `AGENTS.md` with concise delivered-batch pointers to authoritative rules (no duplicated normative text), `FEATURES.md` with the delivered batch capabilities, and `GLOSSARY.md` with any new terms (risk traceability/obligations/`riskEvidence`, conformance disposition/symlink fail-closed, multi-agent profile).
   - Done when: README, AGENTS, FEATURES, and GLOSSARY all mention the delivered features consistently and every marketing claim ties to a shipped mechanism.

4. **Fold the Product Constitution.** Run `node skills/sdw-project/scripts/sdw_project.cjs update --spec <slug>` for `00414-us-414-fix-pinharness-isconfiglike-misc`, `00415-us-415-remove-stale-orch-role-examples`, `00418-us-418-fix-conformance-tests-cjs-silent`, and `00420-us-420-enforce-spec-invariants-negative`; update the agent-state blocks for affected areas (`general`, `sdw-run`, `sdw-spec`, `sdw-config`) with current-state prose, then run a non-force `bootstrap` if area files need pruning.
   - Done when: `node skills/sdw-project/scripts/sdw_project.cjs check --root .` exits `0` with no drift or stale-area findings.

5. **Regenerate generated site assets and validate.** Run `node scripts/build-site.cjs` to refresh the skills catalog, skills-data island, footer version, and `docs/constitution.html`; never hand-edit generated regions; run site tests, constitution check, rules doctor, and authoring validation for this spec; verify `git diff --name-only` contains only documentation, constitution, and site assets.
   - Done when: all validation commands exit `0` and the diff is docs-only.

### Exact Files and Symbols

- `docs/index.html` (`#power-features`, nav links)
- `docs/assets/css/style.css` (optional `power-features` styling)
- `docs/constitution.html` (generated by `node scripts/build-site.cjs`)
- `README.md`, `AGENTS.md`, `FEATURES.md`, `GLOSSARY.md`
- `.sdw/specs/constitution.md`, `.sdw/specs/constitution/area-general.md`, `.sdw/specs/constitution/area-sdw-run.md`, `.sdw/specs/constitution/area-sdw-spec.md`, `.sdw/specs/constitution/area-sdw-config.md`

### Acceptance Criteria

- AC1: The system shall render a new `power-features` section on `docs/index.html` with at most 10 feature list items and an explicit `and more!` closing line.
- AC2: The system shall highlight the delivered batch capabilities in that section, including risk traceability, `riskEvidence` gates, judge and review risk checks, config reference validation, symlink fail-closed conformance discovery, deterministic `pinHarness` tests, and the `opencode-agy` multi-agent profile.
- AC3: The system shall update `README.md`, `AGENTS.md`, `FEATURES.md`, `GLOSSARY.md`, and `docs/index.html` to describe the delivered features with each marketing claim tied to a shipped mechanism.
- AC4: When `node scripts/build-site.cjs` runs, the system shall regenerate the `docs/index.html` generated regions and `docs/constitution.html` without hand-edited drift.
- AC5: The system shall update the Product Constitution router and affected area files for delivered specs `00414`, `00415`, `00418`, and `00420`, with `sdw_project.cjs check` reporting no drift or stale areas.
- AC6: When the site tests, constitution check, rules doctor, and authoring validation are run, the system shall pass all listed commands with exit code `0`.
- AC7: The system shall keep this change documentation-only, with no edits to product scripts, skills, config schemas, or runtime behavior.

## Invariants & Edge Cases

- **Producers & consumers:** `docs/index.html`, `README.md`, `AGENTS.md`, `FEATURES.md`, `GLOSSARY.md`, and the constitution are consumed by site tests, agents, maintainers, and prospective users; generated regions are produced by `scripts/build-site.cjs`.
- **Ordering keys:** the `power-features` list preserves at most 10 entries and ends with `and more!`; existing homepage section order (`hero`, `features`, `how-it-works`, `workflows`, `catalog`, `install`, `faq`) remains readable.
- **Legacy data:** existing site claims, the 18-skill catalog cards, install copy, and existing constitution areas stay intact; no existing docs anchor or test contract is removed.
- **Multi-attempt/failure-after-success sequences:** rerunning `node scripts/build-site.cjs` is idempotent; a failed build or check leaves generated docs unaccepted until fixed and rerun.

### Negative scenarios

- NS1 (AC1): A `power-features` section with more than 10 list items or without the exact `and more!` text must fail review or validation.
- NS2 (AC4): A hand-edited `skills-data` island, catalog, footer version, or `docs/constitution.html` must fail the site freshness tests after `scripts/build-site.cjs` is run.
- NS3 (AC3): A marketing claim with no shipped mechanism must be rewritten or removed instead of accepted as copy.
- NS4 (AC7): Any change outside documentation, constitution, and site assets violates the docs-only scope.

### Validation commands

- `node scripts/build-site.cjs`
- `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`
- `node skills/sdw-project/scripts/sdw_project.cjs check --root .`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: `sdw-memory.cjs query "docs website README AGENTS constitution power features marketing homepage docs-only" --backend auto` returned constitution general, history `00158` docs repositioning, and trap `ci-spec-validation-loop-excludes-constitution`; no conflicting spec or task was found.
- Fixed by this spec: n/a (new docs-only follow-up issue).
- Not fixed: n/a.
