# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00378-us-378-feat-sdw-verify-ad-hoc-skill-to
- **Run ID:** run-1798162140492-00378-us-378-feat-sdw-verify-a
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-25T01:29:12.381Z

## Harness Reload

- **Previous Slug:** 00377-us-377-sdw-run-wire-fault-injection-ver
- **Changed Files:**
  - `skills/sdw-config/references/config.schema.json`
  - `skills/sdw-config/references/config_spec.md`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `skills/sdw-run/SKILL.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-run/scripts/fault_injection.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-ship-pr/references/ship_protocol.md`
- **At Head:** 4882c78e77200d6c2b42919cd6fa349329253e9e

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Goal: deliver an ad-hoc `sdw-verify` skill that a developer, tester, or product owner can run manually against the current branch with a specification input to adversarially verify whether the specification was implemented and whether the behavior actually works, then propose evidence-backed follow-up work through `sdw-spec`.
- **Test Plan:** Invoking `sdw-verify` without a readable specification input fails with a clear message and executes no probes.
- **Target Files:**
  - `skills/sdw-code-review/SKILL.md`
  - `skills/sdw-spec/SKILL.md`
  - `skills/sdw-run/SKILL.md`
  - `skills/sdw-batch/SKILL.md`
  - `skills/sdw-router/SKILL.md`
  - `skills/sdw-router/scripts/sdw_router.cjs`
  - `skills/sdw-router/references/routing_table.md`
  - `skills/sdw-doctor/scripts/sdw_doctor.cjs`
  - `skills/sdw-doctor/references/checks.md`
  - `scripts/verify_skills.cjs`
  - `scripts/validate_evals.cjs`
  - `scripts/build-site.cjs`
  - `docs/llms.txt`
  - `docs/index.html`
  - `tests/sdw_site.test.cjs`
  - `tests/sdw_site_interactions.test.cjs`
  - `tests/sdw_yolo.test.cjs`
  - `skills/sdw-verify/SKILL.md`
  - `references/verify_protocol.md`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `skills/sdw-verify/references/verify_protocol.md`
  - `skills/sdw-verify/evals/evals.json`
  - `tests/sdw_verify.test.cjs`
  - `.sdw/config.json`
  - `skills/sdw-spec/scripts/validate_spec.cjs`

## Refined Spec Snapshot

```markdown
---
id: "378"
slug: 00378-us-378-feat-sdw-verify-ad-hoc-skill-to
title: "feat(sdw-verify): ad-hoc skill to adversarially verify a spec against the current branch and propose follow-up work"
source: github
sourceIssue: 378
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/378
type: feature
status: ready-to-implement
specDate: 2026-12-24
---
# feat(sdw-verify): ad-hoc skill to adversarially verify a spec against the current branch and propose follow-up work

Goal: deliver an ad-hoc `sdw-verify` skill that a developer, tester, or product owner can run manually against the current branch with a specification input to adversarially verify whether the specification was implemented and whether the behavior actually works, then propose evidence-backed follow-up work through `sdw-spec`.

Why: the existing lifecycle skills cover implementation (`sdw-run`), diff review (`sdw-code-review`), pre-PR gates (`sdw-ship-pr`), and authoring (`sdw-spec`), but there is no lightweight manual path to point an agent at a specification and the current branch for evidence-backed behavioral verification and optional follow-up authoring.

User-visible change: a new manually invoked `sdw-verify` skill renders a fresh adversarial verification plan, waits for explicit user approval before running any probe, executes approved probes without changing the inspected branch, reports confirmed findings and unverified items, and interactively asks which findings to convert into an SCM issue or local specification through `sdw-spec`.

Scope: the skill lives under `skills/sdw-verify/` as Markdown-first LLM-driven instructions and references, with minimal packaging assets; manual router registration, doctor registration, evaluation metadata, documentation, generated site catalog updates, and tests stay within this feature. `sdw-verify` reads a specification and the current branch and creates no workflow run state, commits, pushes, or pull requests.

Out of scope: wiring `sdw-verify` into the 8-step `sdw-run` workflow or any automated gate; automatically fixing code, tests, or specifications; automatically creating SCM issues, local specifications, commits, pushes, or pull requests; mandatory deterministic probe scripts, rigid report schemas, or CLI exit-code contracts; replacing `sdw-code-review`, the `sdw-run` judge, or `sdw-ship-pr` gates.

Human-owned decisions: the maintainer chooses the skill's exact invocation wording, routing keywords, and documentation prose from the options proposed by this specification; no behavior outside the issue's proposed manual verification and explicit follow-up routing is delegated to the implementer.

## Implementation Plan

### Design Intent

`sdw-verify` is an intentionally LLM-driven, context-management-heavy ad-hoc verification skill. It is not a pipeline stage or a deterministic CLI; its contract is a Markdown protocol that keeps a human in control of the adversarial plan and every follow-up artifact.

### Prior Work Sweep

Reviewed the existing skill layout and conventions before authoring: `skills/sdw-code-review/SKILL.md` and `skills/sdw-spec/SKILL.md` for Tier 1 style, `skills/sdw-run/SKILL.md` and `skills/sdw-batch/SKILL.md` to confirm `sdw-verify` must not be wired into their steps, `skills/sdw-router/SKILL.md`, `skills/sdw-router/scripts/sdw_router.cjs`, and `skills/sdw-router/references/routing_table.md` for manual routing, `skills/sdw-doctor/scripts/sdw_doctor.cjs` and `skills/sdw-doctor/references/checks.md` for installation checks, `scripts/verify_skills.cjs`, `scripts/validate_evals.cjs`, and `scripts/build-site.cjs` for packaging and site generation, `README.md`, `FEATURES.md`, `GLOSSARY.md`, `AGENTS.md`, `docs/llms.txt`, `docs/index.html`, and `tests/sdw_site.test.cjs`, `tests/sdw_site_interactions.test.cjs`, and `tests/sdw_yolo.test.cjs` for documentation counts and validation expectations.

### Ordered Steps

1. **Create the Tier 1 skill entrypoint.** Author `skills/sdw-verify/SKILL.md` with frontmatter `name: sdw-verify`, a one-line `description` describing manual ad-hoc adversarial verification, and `invocation_names` containing `sdw-verify`; add the H1, the load announcement `> When this skill is loaded, output "sdw-verify loaded."`, the version directive reading `version` from `package.json` as `v<version>`, a `sdw-rules` reference (`../sdw-rules/SKILL.md`), and a link to `references/verify_protocol.md`. Keep the file at or below 120 lines and free of repository-root harness document tokens.
   Done when: `node scripts/verify_skills.cjs verify` recognizes `sdw-verify` with a valid Tier 1 entrypoint and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` reports zero violations.
2. **Write the LLM verification protocol.** Add `skills/sdw-verify/references/verify_protocol.md` defining a manual flow that accepts a specification input, inspects the current branch read-only, maps every acceptance criterion, invariant, edge case, and out-of-scope boundary to implementation and working behavior, grounds findings in code/test/command evidence, distinguishes unverified items from confirmed findings, generates a fresh adversarial plan per run (hypotheses, probe areas, proposed checks/experiments, expected failure signals, and relevant attack angles such as boundary/negative, failure/recovery, stateful/repeated sequences, compatibility, contract drift, and test adequacy), shows the plan and waits for explicit approval, adjustment, trimming, or decline before running probes, executes any mutating probe only in an isolated temporary copy or worktree while leaving the inspected branch, specification, registry, and git history unchanged, produces the report categories, and interactively asks which findings to route to `sdw-spec` as either an SCM issue or a local specification only after the user chooses; it creates nothing automatically and never runs probes before approval. Add only `skills/sdw-verify/scripts/.gitkeep` for the Tier 3 directory; introduce no executable script, CLI contract, JSON report schema, exit-code contract, or network dependency.
   Done when: `node scripts/verify_skills.cjs verify` reports no missing Tier 2 or Tier 3 asset, and the protocol explicitly covers the approval gate, isolated mutating probes, evidence rules, report sections, and interactive `sdw-spec` routing.
3. **Add required evaluation metadata.** Create `skills/sdw-verify/evals/evals.json` with `skill_name` equal to `sdw-verify` and at least two sequential cases (ids starting at 1) whose prompts include the `sdw-verify` invocation, expected outputs, and at least three grounded assertions each.
   Coverage: cases exercise manual invocation with a specification input, the plan approval gate, no mutation of the inspected branch, evidence-backed reporting, and interactive follow-up routing to `sdw-spec` or none.
   Done when: `node scripts/validate_evals.cjs` exits 0 and reports the new eval file valid, and `node scripts/verify_skills.cjs verify` includes `sdw-verify` with no errors.
4. **Register manual routing without pipeline wiring.** In `skills/sdw-router/scripts/sdw_router.cjs`, add a `sdw-verify` entry to `INTENT_RULES` using distinct manual verification phrases (for example `sdw-verify`, `adversarial verification`, and `verify implementation`; avoid stealing `sdw-code-review` or `sdw-spec` routes, adding a dedicated intent check next to the existing specialized checks if scoring would tie) and add `'sdw-verify'` to `knownExplicitSkills`; update `skills/sdw-router/SKILL.md` and `skills/sdw-router/references/routing_table.md` with the `sdw-verify` domain, explicit invocations (`/sdw-verify`, `@sdw-verify`, `sdw-verify`), trigger keywords, and typical prompts. Do not add `sdw-verify` to any step, template, or state path of `skills/sdw-run/` or `skills/sdw-batch/`.
   Done when: `node skills/sdw-router/scripts/sdw_router.cjs route "/sdw-verify .sdw/specs/00378-us-378-feat-sdw-verify-ad-hoc-skill-to.md" --json` reports `targetSkill` `sdw-verify`, and `node --test tests/sdw_verify.test.cjs` passes its routing assertions.
5. **Add the doctor expectation.** Extend the doctor's expected-skill list and missing-skill reference documentation to include `sdw-verify`; do not add it to any automated pipeline gate.
   Files: `skills/sdw-doctor/scripts/sdw_doctor.cjs` (`EXPECTED_SKILLS`) and `skills/sdw-doctor/references/checks.md` (`skill-missing` row).
   Done when: `node skills/sdw-doctor/scripts/sdw_doctor.cjs check --json` lists `sdw-verify` in expected and present skills with zero skill errors in the canonical checkout.
6. **Synchronize documentation, copy, and the generated site.** Update repository-facing counts, tables, prose, and generated catalog content for the new ad-hoc verification capability.
   Files and coverage: `scripts/build-site.cjs` (`GROUPS`); `README.md` skill counts (18 `sdw-*` skills, 19 discoverable including `ws-memo`), directory tree, skill table, install commands, and manual usage section; `FEATURES.md` capability section and claim sync; `GLOSSARY.md` ad-hoc verification vocabulary and LLM-only skill clarity; `AGENTS.md` §6 manual route; `docs/llms.txt` counts (18/19) and copy; `docs/index.html` static skill counts (18 skills, 19 discoverable) and copy plus regenerated catalog cards, skills-data island, visible count, and footer via `node scripts/build-site.cjs` without hand-editing generated markers (preserve unrelated counts such as the 17 harness adapter shapes).
   Done when: `node scripts/build-site.cjs` reports the updated skill catalog and `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs` passes with the new skill covered.
7. **Add focused regression coverage for the new skill and update repository test counts.** Extend existing suites and add a dedicated skill suite; document the LLM-only exception in the repository invariant assertion.
   Coverage: update hardcoded skill counts and group maps in `tests/sdw_site.test.cjs` (including hero copy, on-disk count, and the `00147 AC6` count), `tests/sdw_site_interactions.test.cjs`, and `tests/sdw_yolo.test.cjs`; in `tests/sdw_site.test.cjs` `00147 AC6` exempt `sdw-verify` from the per-skill `.cjs` CLI anchor requirement while preserving it for all other skills, because this issue intentionally ships an LLM-only skill with no deterministic script contract; add `tests/sdw_verify.test.cjs` using `node:test` and `node:assert/strict` to assert the skill files and frontmatter, load banner, version directive, `sdw-rules` link, 120-line limit, protocol content (approval gate, no pre-approval probes, isolated mutating probes, evidence, report categories, interactive `sdw-spec` routing, no automatic creation), no `.cjs` CLI contract under `skills/sdw-verify/scripts`, router/doctor registration, build-site grouping/card/island inclusion, documentation mention, and absence from `sdw-run`/`sdw-batch` step wiring.
   Done when: `node --test tests/sdw_verify.test.cjs` passes and the updated site and packaging tests pass.
8. **Run the full verification commands.** Execute every command in `### Validation commands` below and fix only failures owned by this feature.
   Done when: all listed commands exit 0, including the full `npm test` suite.

### Exact Files and Symbols

- New files: `skills/sdw-verify/SKILL.md`, `skills/sdw-verify/references/verify_protocol.md`, `skills/sdw-verify/scripts/.gitkeep`, `skills/sdw-verify/evals/evals.json`, and `tests/sdw_verify.test.cjs`.
- Router: `skills/sdw-router/scripts/sdw_router.cjs` (`INTENT_RULES`, `knownExplicitSkills`, `routePrompt`), `skills/sdw-router/SKILL.md`, and `skills/sdw-router/references/routing_table.md`.
- Doctor and site: `skills/sdw-doctor/scripts/sdw_doctor.cjs` (`EXPECTED_SKILLS`), `skills/sdw-doctor/references/checks.md`, and `scripts/build-site.cjs` (`GROUPS`).
- Documentation: `README.md`, `FEATURES.md`, `GLOSSARY.md`, `AGENTS.md`, `docs/llms.txt`, and `docs/index.html` (generated regions regenerated by `scripts/build-site.cjs`).
- Tests: new `tests/sdw_verify.test.cjs`; updated `tests/sdw_site.test.cjs`, `tests/sdw_site_interactions.test.cjs`, and `tests/sdw_yolo.test.cjs`.
- Leave `skills/sdw-run/`, `skills/sdw-batch/`, `skills/sdw-spec/scripts/`, `.sdw/config.json`, and `package.json` dependencies unchanged.

### Acceptance Criteria

- AC1: The system shall provide an ad-hoc sdw-verify skill under skills/sdw-verify that a developer, tester, or product owner can invoke manually against the current branch without wiring it into sdw-run, sdw-batch, or any automated pipeline step.
- AC2: When invoked with a specification input, the sdw-verify skill shall inspect the current branch and assess whether each acceptance criterion, invariant, and edge case is implemented and actually works, grounding every finding in concrete code, test, or command evidence.
- AC3: While inspecting or executing verification, the sdw-verify skill shall read the specification, code, tests, and commands without modifying the specification, branch, registry, or git history.
- AC4: The sdw-verify skill shall generate a fresh dynamic adversarial verification plan for each run from the specification and observed implementation, naming hypotheses, probe areas, proposed checks or experiments, and expected failure signals.
- AC5: When the generated plan is ready, the sdw-verify skill shall present it to the user and wait for explicit approval before executing any adversarial probe, allowing the user to approve, adjust, trim, or decline the plan.
- AC6: If the user declines the plan or does not explicitly approve it, then the sdw-verify skill shall execute no probes and report that verification did not run.
- AC7: While executing approved probes, the sdw-verify skill shall keep the inspected branch, specification, registry, and git history unchanged, running any mutating probe only in an isolated temporary copy or worktree.
- AC8: The sdw-verify skill shall produce a report containing confirmed findings, unverified items, quality or adversarial observations, and suggested follow-up fixes or specifications, clearly separating evidence-backed findings from uncertainty.
- AC9: When reporting completes, the sdw-verify skill shall interactively ask the user which findings to convert and require an explicit per-finding choice between an SCM issue and a local specification authored through sdw-spec.
- AC10: If the user selects no findings or chooses to create nothing, then the sdw-verify skill shall create no SCM issue, local specification, commit, push, or pull request.
- AC11: The sdw-verify skill shall rely on LLM reasoning and context management in a normal agent session, with no mandatory deterministic probe scripts, rigid report schema, CLI exit-code contract, or network credential dependency.
- AC12: The sdw-verify skill shall follow the repository three-tier skill standard, with a Tier 1 SKILL.md of at most 120 lines that announces its load, reads its version from package.json, references sdw-rules, links references/verify_protocol.md, and ships valid evals/evals.json.
- AC13: When sdw-verify is added, the repository shall register it in sdw-router and sdw-doctor and document it in README.md, FEATURES.md, GLOSSARY.md, AGENTS.md, docs/llms.txt, and docs/index.html, regenerating the skills-data island with node scripts/build-site.cjs.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Wiring sdw-verify into sdw-run or sdw-batch steps | Manual ad-hoc invocation only; not a pipeline stage or automated gate |
| Automatic fixes, commits, pushes, pull requests, or issue/spec creation | The user chooses each follow-up finding and sdw-spec authors it explicitly |
| Deterministic probe/report CLI, rigid JSON schema, or exit-code contract | The skill is intentionally LLM-driven and context-heavy |
| Replacing sdw-code-review, the sdw-run judge, or sdw-ship-pr gates | Existing quality authorities remain unchanged |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Manual skill location | `skills/sdw-verify/` with Markdown protocol and `scripts/.gitkeep` | Follows the canonical skills source of truth without introducing a deterministic CLI contract | yes |
| Follow-up routing | Interactive per-finding choice between SCM issue and local specification through `sdw-spec` | Keeps the user in control and creates no artifact automatically | yes |
| Pipeline integration | Not wired into `sdw-run`, `sdw-batch`, or automated gates | The issue defines an ad-hoc manual verification skill only | yes |

## Invariants & Edge Cases

- Producers: `skills/sdw-verify/SKILL.md` and `skills/sdw-verify/references/verify_protocol.md` produce the manual verification behavior, plan, probes, report, and triage; `skills/sdw-verify/evals/evals.json` produces the required packaging eval cases; `scripts/build-site.cjs` (`GROUPS`) produces the generated catalog cards and skills-data island in `docs/index.html`.
- Consumers: `sdw-router` consumes the skill directory and `INTENT_RULES`/`knownExplicitSkills` to route manual invocations; `sdw-doctor` consumes `EXPECTED_SKILLS` to audit installations; `scripts/verify_skills.cjs`, `scripts/validate_evals.cjs`, `tests/sdw_verify.test.cjs`, and site tests consume the skill tree, eval file, registry, docs, and generated island; `sdw-spec` receives only findings the user explicitly selects for SCM-issue or local-specification authoring.
- Ordering keys: no persisted ordering key is introduced by `sdw-verify`; the interactive sequence is fixed (inspect, plan, explicit approval, approved probes, report, triage), and report items should preserve specification acceptance-criterion order for traceability while each run generates its plan dynamically.
- Legacy data: no pre-existing on-disk data is written by `sdw-verify`; existing specifications, registry rows, state files, worktrees, and git history are read-only inputs, and existing `sdw-run`/`sdw-batch` state and artifacts remain untouched.
- Multi-attempt and failure-after-success sequences: repeated invocations generate a fresh plan each time; declining, trimming, or ignoring a plan executes no probes; a failed or inconclusive probe becomes a confirmed finding or an unverified item without altering repo state; a user choice of none ends triage with no side effects; a failed `sdw-spec` handoff reports the failure and never retries or creates partial follow-up work automatically.

### Negative scenarios

- Invoking `sdw-verify` without a readable specification input fails with a clear message and executes no probes.
- Declining, ignoring, or ambiguously replying to the plan approval prompt executes no probes and leaves the inspected branch, specification, registry, and git history byte-identical.
- A probe that errors, times out, or yields inconclusive output is reported as unverified or as a confirmed evidence-backed finding, never silently converted into a pass.
- Requesting a mutating probe without an isolated temporary copy or worktree is refused or isolated before execution; the inspected branch is never mutated.
- Selecting no findings or choosing to create nothing creates no SCM issue, local specification, commit, push, or pull request.
- Missing or malformed `skills/sdw-verify/evals/evals.json`, missing `SKILL.md` metadata, or a script contract accidentally added under `skills/sdw-verify/scripts/` fails the focused tests during validation.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00378-us-378-feat-sdw-verify-ad-hoc-skill-to.md`
- `node scripts/verify_skills.cjs verify`
- `node scripts/validate_evals.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-router/scripts/sdw_router.cjs route "/sdw-verify .sdw/specs/00378-us-378-feat-sdw-verify-ad-hoc-skill-to.md" --json`
- `node skills/sdw-doctor/scripts/sdw_doctor.cjs check --json`
- `node scripts/build-site.cjs`
- `node --test tests/sdw_verify.test.cjs tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`
- `npm test`

## Memory Reconciliation

- Consulted: n/a because this authoring pass used repository files and tests only, with no `sdw-memory` vault records fetched.
- Fixed by this spec: n/a because no trap record is fixed by this specification.
- Not fixed: n/a because no trap record was consulted.
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
