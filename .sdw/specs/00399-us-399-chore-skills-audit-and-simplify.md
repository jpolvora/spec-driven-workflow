---
id: "399"
slug: 00399-us-399-chore-skills-audit-and-simplify
title: "chore(skills): audit and simplify all skills for weaker-model adherence, source-of-truth reuse, and sdw-verify fidelity"
source: github
sourceIssue: 399
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/399
type: feature
status: implemented
specDate: 2026-12-26
---
# chore(skills): audit and simplify all skills for weaker-model adherence, source-of-truth reuse, and sdw-verify fidelity

**Goal.** Audit every shipped SDW skill, skill by skill, across prose, scripts, size, instruction verbosity, and semantic duplication; simplify and shrink where possible; establish a single source of truth or shareable instruction blocks where content is duplicated; and keep each skill explicit in intent and ordered steps so more limited LLM models can execute it efficiently with high adherence to specifications, including surviving `sdw-verify` verification of implemented code in consumer products.

**Why.** Skills have accumulated long prose, overlapping rules across `SKILL.md`, `references/`, `templates/`, and scripts, and duplicated guidance with slightly different wording. That raises context cost and makes weaker models lose rules, skip gates, or read repeated text inconsistently. Shrinking should preserve explicit intent and steps instead of replacing them with vague references: explicitness is the mechanism that keeps weaker models compliant. The result needs to be smaller and clearer without weakening safety gates, commands, or verification behavior.

**User-visible change.** Maintainers get a per-skill baseline and audit report covering size, verbosity, script surface, and semantic duplication; duplicated instructions point to one authoritative source; skills become shorter and more direct while preserving explicit intent, ordered steps, Done-when gates, commands, and prohibitions. Consumers see the same or clearer behavior, higher weaker-model compliance, and unchanged or improved `sdw-verify` outcomes when verifying implemented code in their own products.

**Scope.** Baseline and audit of every skill directory under `skills/` (`SKILL.md`, `references/`, `templates/`, `scripts/`); semantic duplication scanning across skill prose, references, and templates; source-of-truth mapping and sharing/consolidation for duplicated rules; simplification and size reduction that preserves explicit intent and steps for weaker models; script surface verification and optimization without behavior drift; regression checks for size, verbosity, duplication, and explicit-step quality; verification of refactored skills through the full test suite, skill doctor, site build/tests, and `sdw-verify` against representative implemented consumer code; documentation and authoring-standard updates.

**Out of scope.** Changing delivered functionality, CLI/config contracts, dependencies, or verification behavior; adding new capability; rewriting history; editing consumer repositories.

**Human-owned decisions.** The duplication policy (single canonical owner plus references versus deliberate repeated checklists for weaker-model reinforcement); which instructions must remain explicit in every skill versus be shared; per-file and per-skill line/token/size budgets; how much prose can be removed without losing weaker-model adherence; whether the work lands as one umbrella specification or splits by skill group; and whether an automated duplication/verbosity check becomes a blocking gate or an advisory report.

### Design Intent

Measure first, then consolidate only real semantic duplication. Treat instruction files as executable contracts for weaker models: keep intent, ordered steps, gates, exact commands, prohibitions, and negative scenarios explicit, while removing repetition, filler, and duplicated policy text. Give every shared rule one canonical owner and reference it without losing the explicit checklist at the point of use where weaker-model adherence requires it. Prove every change empirically with existing tests and with `sdw-verify` against implemented consumer changes, so shrinking skill text does not reduce verification accuracy or behavior.

## Implementation Plan

### Prior Work Sweep

Inspect the existing 3-tier skill layout, line-budget checks in `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`, `node scripts/verify_skills.cjs verify`, site generation, existing tests for skills and `sdw-verify`, and current duplication across `SKILL.md`, references, templates, and shared protocols. No systematic per-skill verbosity/size baseline, semantic duplication audit, or weaker-model explicit-step quality gate exists yet.

### Steps

1. **Baseline every skill.** Enumerate each directory under `skills/` and record line, byte, token-proxy, reference, template, and script counts for `SKILL.md`, `references/`, `templates/`, and `scripts/`; flag files near or over budgets and list every shared instruction repeated across skills. Done when: an audit report covers every skill without omissions and includes a deterministic baseline table and largest/duplicated-content candidates.
2. **Build a deterministic semantic-duplication audit.** Add a script or extend the skill audit/doctor tooling to detect duplicated rule blocks, repeated commands, and near-duplicate instructions across skill markdown, references, and templates with file paths, line ranges, canonical-owner candidates, and allowlist support for intentional repetition. Done when: tests prove duplicate detection, allowlisted intentional repetition, deterministic ordering, and clean-fixture zero findings, and the command exits with a documented pass/fail code.
3. **Agree the source-of-truth map and explicit-step rubric.** Classify every detected duplicate as either move-to-canonical-owner, replace-with-reference, share mechanically, or keep-intentionally-for-weaker-models with a recorded reason; record the rubric for explicit intent, ordered steps, Done-when gates, exact commands, prohibitions, and negative scenarios. Done when: each duplicate has an owner and action, and the maintainer approves the policy and budgets during grilling.
4. **Refactor skills one by one in small surgical batches.** For each skill, tighten prose, remove semantic duplicates, shrink within budget, keep explicit intent and ordered steps that weaker models need, preserve every command/gate/prohibition, and keep references/templates/scripts aligned. Done when: each skill passes authoring validation, skill doctor, and targeted tests; before/after size and explicit-step audit results are recorded; no behavior or contract changed.
5. **Verify scripts and instruction fidelity empirically.** Exercise each refactored script and instruction surface with the existing validators, unit/integration tests, fixtures, and representative consumer-project scenarios; run `sdw-verify` against sample implemented code for consumer products, including planted defects, to confirm verification still catches failures and does not invent false findings. Done when: `npm test`, skill doctor, script checks, and `sdw-verify` scenarios pass with captured evidence.
6. **Add regression guardrails and document the standard.** Add tests/checks that prevent semantic duplication regressions and budget/verbosity creep, verify the explicit-step rubric, and update authoring guidance, `README.md`, `FEATURES.md`, `GLOSSARY.md` if terms change, `AGENTS.md` references if affected, and `docs/index.html` copy regenerated with `node scripts/build-site.cjs`. Done when: `npm test`, `node scripts/build-site.cjs`, `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`, and the site/verification tests pass.

### Files and symbols

- `skills/*/SKILL.md`, `skills/*/references/**`, `skills/*/templates/**`, `skills/*/scripts/*.cjs` - audit, simplification, explicit-step preservation, and deduplication targets.
- `skills/sdw-rules/scripts/sdw_rules.cjs` - doctor budgets/checks and duplication/verbosity enforcement extension point.
- `scripts/verify_skills.cjs` - skill integrity verification and potential audit integration.
- `skills/sdw-verify/**` - verification contract retained and exercised against implemented consumer code.
- `tests/` - new audit/duplication/explicit-step/size-budget tests beside existing skill, `verify_skills`, and `sdw-verify` tests.
- `README.md`, `FEATURES.md`, `GLOSSARY.md`, `AGENTS.md`, `docs/index.html` - authoring standard and user-facing documentation updates; site island regenerated with `scripts/build-site.cjs`.

### Acceptance Criteria

- AC1: When the skill audit runs, the system shall inventory every skill's `SKILL.md`, references, templates, and scripts with size, verbosity, and duplication metrics and a pass/fail verdict against configured budgets.
- AC2: When semantic duplication exists across skill content, the system shall report each duplicate with file locations, line ranges, canonical-owner candidates, and a required action (deduplicate, share, or intentionally keep with reason).
- AC3: Where shared behavior is duplicated, the system shall establish one documented source of truth and replace other copies with references or shared artifacts without changing behavior.
- AC4: The system shall ensure each refactored skill states explicit intent, ordered actionable steps, Done-when gates, exact commands, prohibitions, and negative scenarios so weaker models can execute it without inferring missing steps.
- AC5: The system shall ensure each refactored skill reduces size or verbosity within configured budgets while preserving every required rule, gate, command, and safety constraint.
- AC6: If simplification removes or weakens an explicit intent or step needed for weaker-model adherence, then the audit or authoring validation shall fail instead of accepting the change.
- AC7: The system shall verify refactored skills empirically with existing tests, skill doctor, and `sdw-verify` against representative implemented consumer code, preserving or improving verification outcomes and defect detection.
- AC8: The system shall provide regression tests preventing semantic-duplication, verbosity, and size-budget regressions and document the authoring standard and source-of-truth map.

## Invariants & Edge Cases

- Producers: the skill audit produces per-skill metrics, duplication findings, and explicit-step verdicts; each skill owns its `SKILL.md`, references, templates, and scripts; scripts remain deterministic Node.js 22.20+ standard-library code with no runtime dependencies.
- Consumers: installed consumer workspaces, `sdw-run`, `sdw-batch`, `sdw-verify`, routers, and maintainers reading authoring documentation consume the simplified skills and shared source of truth.
- Ordering keys: baseline before edits, source-of-truth map and rubric before deduplication, per-skill refactor before verification, full verification before committing; audits are repeatable and deterministic.
- Legacy data: consumer workspaces may carry different installed skill versions; no skill path or command contract is removed unless the repository policy explicitly allows the breaking change; historical specs and archives remain readable.
- Multi-attempt and failure-after-success sequences: a refactor that fails tests or weakens `sdw-verify` outcomes is reverted or fixed before proceeding; rerunning the audit is idempotent; source-of-truth references stay valid when files move.

### Negative scenarios

- If deliberately repeated high-stakes checklists are blindly removed, weaker models skip mandatory steps and the refactor fails the adherence gate.
- If duplication scanning flags harmless shared wording or misses semantic duplicates, the audit gives a false sense of consolidation.
- If shrinking a skill removes a safety gate, exact command, or negative scenario, tests or authoring validation must fail.
- If `sdw-verify` still passes broken implemented code after skill changes, or starts reporting false findings on valid code, verification fidelity regressed.
- If a shared reference points to a missing, renamed, or contradictory instruction, the source-of-truth check must fail.

### Validation commands

```bash
npm test
node skills/sdw-rules/scripts/sdw_rules.cjs doctor
node scripts/verify_skills.cjs verify
node scripts/build-site.cjs
node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs
node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/<this-spec>.md
```

## Out of Scope

| Feature | Reason |
|---------|--------|
| Changing skill contracts, workflow steps, CLI behavior, config schema, or runtime dependencies | This work simplifies and verifies existing instructions and scripts without changing product behavior |
| Rewriting historical specifications or consumer repositories | Out of scope for a skill audit |
| Changing `sdw-verify` semantics or verification criteria | The goal is to verify the simplified skills against existing verification behavior |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Duplication policy | One canonical owner plus references, with explicit high-stakes checklists allowed to stay repeated when weaker-model adherence requires it | Balances DRY with executability for limited models | No |
| Shared instruction location | Prefer `sdw-rules` and shared protocol references for cross-skill rules; scripts own deterministic checks | Matches existing architecture without new dependencies | No |
| Size budgets | Existing line-budget baseline plus new per-skill byte/verbosity targets chosen during grilling | Budgets must be measurable before enforcing | No |
| Work granularity | One umbrella specification unless grilling shows the audit should split by skill groups | Keeps audit policy consistent; split decision deferred to grilling | No |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Policy and budgets settled | Maintainer confirms deduplication policy, explicit-step rubric, and size budgets | Grilling interview and recorded answers |
| Audit scope named | Every skill directory and shared protocol surface is included | `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` plus audit inventory |
| Verification path named | Tests and `sdw-verify` scenarios for implemented consumer code are identified | Validation commands and verification evidence |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Per-skill baseline and post-refactor size, line, verbosity, and duplication reports with deterministic file/line citations.
- Explicit-step rubric verdicts per skill and pass/fail exits for audit scripts and validators.
- `sdw-verify` outcomes on representative consumer implementations, including planted-defect detection and false-positive checks.

### Negative & Failing Test Scenarios

- Duplicate rules survive with conflicting wording after consolidation.
- A shrunk skill loses explicit steps or gates and lets a weaker model skip required work.
- `sdw-verify` misses a planted defect in implemented consumer code after skill refactoring.
- Audit tooling produces non-deterministic ordering or reports intentional keep-with-reason entries as failures.

## Memory Reconciliation

- Consulted: existing skill authoring standard (`skills/sdw-rules/SKILL.md`, `skills/sdw-spec/references/spec_standard.md`) and repository skill layout; this is a newly authored SCM issue.
- Fixed by this spec: n/a because this body is a newly authored SCM issue.
- Not fixed: n/a because no defect is asserted by this issue body.
