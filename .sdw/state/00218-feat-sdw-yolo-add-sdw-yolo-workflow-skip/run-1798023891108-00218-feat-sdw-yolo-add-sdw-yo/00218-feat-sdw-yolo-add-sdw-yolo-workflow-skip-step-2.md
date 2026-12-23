# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip
- **Run ID:** run-1798023891108-00218-feat-sdw-yolo-add-sdw-yo
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-23T11:05:12.892Z

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** **Goal:** Add the `sdw-yolo` skill and integrate it with `sdw-router` so developers can intentionally skip the full SDW `spec -> run -> ship` pipeline for small, ad-hoc requests after reviewing a proposed plan and explicitly confirming.
- **Test Plan:** Empty, whitespace-only, or prefix-only prompt (`"/sdw-yolo   "`): exits `1` with actionable stderr error and emits no confirmation prompt.
- **Target Files:**
  - `references/yolo_protocol.md`
  - `scripts/sdw_yolo.cjs`
  - `evals/evals.json`
  - `tests/sdw_yolo.test.cjs`
  - `scripts/build-site.cjs`
  - `docs/index.html`
  - `docs/llms.txt`
  - `tests/sdw_site.test.cjs`
  - `tests/sdw_site_interactions.test.cjs`
  - `skills/sdw-router/scripts/sdw_router.cjs`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `scripts/validate_evals.cjs`
  - `skills/sdw-yolo/evals/evals.json`
  - `skills/sdw-yolo/SKILL.md`
  - `skills/sdw-yolo/references/yolo_protocol.md`
  - `skills/sdw-yolo/scripts/sdw_yolo.cjs`
  - `scripts/verify_skills.cjs`
  - `skills/sdw-router/SKILL.md`
  - `skills/sdw-router/references/routing_table.md`
  - `skills/sdw-doctor/scripts/sdw_doctor.cjs`
  - `tests/sdw_doctor.test.cjs`
  - `tests/sdw_router.test.cjs`
  - `.sdw/config.json`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `.sdw/specs/constitution/area-general.md`

## Refined Spec Snapshot

```markdown
---
id: null
slug: 00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip
title: "feat(sdw-yolo): add sdw-yolo workflow-skip skill and sdw-router integration"
source: local
type: feature
status: ready-to-implement
specDate: 2026-12-23
---
# feat(sdw-yolo): add sdw-yolo workflow-skip skill and sdw-router integration

**Goal:** Add the `sdw-yolo` skill and integrate it with `sdw-router` so developers can intentionally skip the full SDW `spec -> run -> ship` pipeline for small, ad-hoc requests after reviewing a proposed plan and explicitly confirming.

**Why:** Developers occasionally need to execute a small, well-understood change directly without authoring a specification, running DAG decomposition, invoking the conformance judge, or driving automated review and PR shipping. Today, SDW provides only the 8-step `sdw-run` pipeline and `sdw-run --turbo` (which still requires a spec and keeps Step 8 gates). `sdw-yolo` gives developers an explicit, opt-in fast path that makes zero changes before confirmation, discloses every skipped workflow step and responsibility shift clearly, and then executes exactly the confirmed request.

**User-visible change:** Developers can invoke `/sdw-yolo <prompt>` (or `@sdw-yolo <prompt>`, or ask to skip the SDW workflow / run yolo). Before editing any files, the agent presents a concise summary of the request, a bulleted execution plan, optional un-enforced recommendations, the list of skipped SDW workflow steps, and a responsibility notice, then waits for explicit confirmation. Confirming runs only the approved plan directly with no SDW workflow gates enforced; declining or leaving the reply ambiguous executes nothing.

**Scope:** 3-tier skill package under `skills/sdw-yolo/` (`SKILL.md`, `references/yolo_protocol.md`, `scripts/sdw_yolo.cjs`, `evals/evals.json`), deterministic read-only `plan` CLI helper (`--step`, `--recommend`, `--json`) rendering the enhanced confirmation prompt, `sdw-router` integration (leading-invocation priority so prompts mentioning other SDW skills stay routed to `sdw-yolo`, `INTENT_RULES`, `knownExplicitSkills`, `SKILL.md`, `routing_table.md`), unit tests in `tests/sdw_yolo.test.cjs`, and repository sync for the new 17th `sdw-*` skill (`sdw_doctor.cjs`, `scripts/build-site.cjs`, `docs/index.html`, `docs/llms.txt`, `README.md`, `FEATURES.md`, `GLOSSARY.md`, `tests/sdw_site.test.cjs`, `tests/sdw_site_interactions.test.cjs`).

**Out of scope:**
- Bypassing host/OS access controls, discarding unowned working-tree edits, or printing/committing secrets.
- Mutating `.sdw/state/`, `.sdw/specs/`, git history, branches, or remote PRs from `sdw_yolo.cjs`.
- Shipping a separate `sdw-skip` skill name or compatibility alias (`sdw-yolo` is the confirmed canonical name).
- Adding runtime npm dependencies or altering existing `sdw-run`, `sdw-run --turbo`, `sdw-spec`, or `sdw-ship-pr` behavior.

**Human-owned decisions:** Canonical skill name is `sdw-yolo` (confirmed by the maintainer over `sdw-skip`); `sdw-yolo` skips `sdw-spec`, `sdw-run` Steps 1-8, DAG/subagent orchestration, conformance scoring, `sdw-code-review`, and `sdw-ship-pr` once explicitly confirmed; the skill proposes a plan with bulleted steps and optional recommendations and makes zero edits before confirmation; the developer assumes responsibility for testing, review, commits, security checks, and shipping.

## Implementation Plan

### Design Intent

Provide a minimal, deterministic, harness-agnostic `sdw-yolo` skill matching the 3-tier skill standard and zero-dependency Node.js >= 22.20 CommonJS guarantee. `sdw_yolo.cjs` is a pure prompt-formatting CLI anchor (zero disk writes) that strips the invocation prefix, summarizes the prompt, lists the skipped SDW workflow steps, and renders the confirmation prompt in Markdown or JSON. `sdw-router` prioritizes a leading explicit `sdw-yolo` invocation before iterating alphabetically through `availableSkills` so requests such as `/sdw-yolo fix sdw-spec formatting` are never hijacked by mentioned skill names.

### Prior Work Sweep

- `skills/sdw-monitor/` (spec `00204`): established the exact repository checklist for introducing a new `sdw-*` skill (`SKILL.md`, `references/*.md`, `scripts/*.cjs`, `evals/evals.json`, `sdw-router`, `sdw_doctor.cjs`, `scripts/build-site.cjs`, `docs/index.html`, `README.md`, `FEATURES.md`, `tests/sdw_site*.test.cjs`).
- `skills/sdw-router/scripts/sdw_router.cjs`: line 1590 (`isMonitorSessionPrompt`), lines 1627-1666 (alphabetical explicit invocation loop that would otherwise steal `/sdw-yolo` prompts mentioning earlier skill names), line 1681 (`knownExplicitSkills`), and `INTENT_RULES`.
- `skills/sdw-rules/scripts/sdw_rules.cjs`: `doctor` enforces `<= 120` lines, announcement banner, `sdw-rules` reference, and absence of root harness doc names (`AGENTS.md`, `README.md`, `GLOSSARY.md`, `FEATURES.md`) in `SKILL.md`.
- `scripts/validate_evals.cjs`: requires `skills/sdw-yolo/evals/evals.json` with `>= 2` cases and `>= 3` assertions each.

### Ordered Steps

1. **Author `skills/sdw-yolo/` 3-tier skill and evals**
   Create `skills/sdw-yolo/SKILL.md` (`<= 120` lines, frontmatter with `name: sdw-yolo`, single-line `description`, `invocation_names: [sdw-yolo]`, load banner `> When this skill is loaded, output "sdw-yolo loaded."`, version directive reading the product manifest version, reference to `sdw-rules`, zero root harness doc references), `skills/sdw-yolo/references/yolo_protocol.md` (confirmation template, skipped-workflow list, responsibility notice, explicit-confirmation rules), `skills/sdw-yolo/evals/evals.json` (2 cases, >= 3 assertions each referencing `sdw-yolo`), and `skills/sdw-yolo/scripts/sdw_yolo.cjs` (`plan "<prompt>" [--step "<text>"]... [--recommend "<text>"]... [--json]`, zero runtime dependencies, zero disk writes, exit `1` on empty prompt or invalid flags/missing flag values).
   - Done when: `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` and `node scripts/verify_skills.cjs verify` exit `0`.

2. **Integrate `sdw-yolo` into `sdw-router`**
   Update `skills/sdw-router/SKILL.md`, `skills/sdw-router/references/routing_table.md`, and `skills/sdw-router/scripts/sdw_router.cjs`: add `sdw-yolo` to `INTENT_RULES` (phrases: `skip workflow`, `skip sdw workflow`, `yolo mode`, `run yolo`, `bypass sdw workflow`), add `'sdw-yolo'` to `knownExplicitSkills`, and check leading explicit `/sdw-yolo` / `@sdw-yolo` / `sdw-yolo` invocations before the generic `availableSkills` loop so free-form prompts mentioning other skills still route to `sdw-yolo` with `confidence: 1.0`.
   - Done when: `node skills/sdw-router/scripts/sdw_router.cjs route "/sdw-yolo fix sdw-spec formatting" --json` returns `targetSkill: "sdw-yolo"` and `confidence: 1`.

3. **Add unit tests in `tests/sdw_yolo.test.cjs`**
   Cover `sdw_yolo.cjs plan` Markdown output, `--json` schema, leading prefix stripping (`/sdw-yolo`, `@sdw-yolo`, `sdw-yolo`), prompt summarization/truncation, repeatable `--step` and `--recommend` flags, skipped workflow disclosure, responsibility notice, zero disk writes, exit `1` on missing/empty prompt and unknown/incomplete flags, plus `sdw-router` tests for leading explicit `/sdw-yolo` (including prompts mentioning `sdw-spec`, `sdw-run`, and `sdw-ship-pr`), natural-language yolo/skip-workflow phrases, and missing-skill error handling.
   - Done when: `node --test tests/sdw_yolo.test.cjs` exits `0`.

4. **Sync doctor, site generator, docs, glossary, and skill-count tests**
   Add `'sdw-yolo'` to `EXPECTED_SKILLS` in `skills/sdw-doctor/scripts/sdw_doctor.cjs` and to `GROUPS` (`Orchestration`) in `scripts/build-site.cjs`; update skill counts (`16` -> `17` `sdw-*`, `17` -> `18` discoverable) and descriptions in `README.md`, `FEATURES.md`, `GLOSSARY.md`, `docs/llms.txt`, and `docs/index.html`; regenerate `docs/index.html` with `node scripts/build-site.cjs`; update `Orchestration` and skill-count assertions in `tests/sdw_site.test.cjs` and `tests/sdw_site_interactions.test.cjs`.
   - Done when: `node scripts/build-site.cjs`, `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs tests/sdw_doctor.test.cjs tests/sdw_router.test.cjs tests/sdw_yolo.test.cjs`, and `node skills/sdw-doctor/scripts/sdw_doctor.cjs check` exit `0`.

### Exact Files

- `skills/sdw-yolo/SKILL.md`
- `skills/sdw-yolo/references/yolo_protocol.md`
- `skills/sdw-yolo/scripts/sdw_yolo.cjs`
- `skills/sdw-yolo/evals/evals.json`
- `skills/sdw-router/SKILL.md`
- `skills/sdw-router/references/routing_table.md`
- `skills/sdw-router/scripts/sdw_router.cjs`
- `skills/sdw-doctor/scripts/sdw_doctor.cjs`
- `scripts/build-site.cjs`
- `docs/index.html`
- `docs/llms.txt`
- `README.md`
- `FEATURES.md`
- `GLOSSARY.md`
- `tests/sdw_yolo.test.cjs`
- `tests/sdw_site.test.cjs`
- `tests/sdw_site_interactions.test.cjs`

### Acceptance Criteria

- AC1: When a developer invokes `sdw-yolo` via `/sdw-yolo <prompt>`, `@sdw-yolo <prompt>`, or `sdw-yolo <prompt>`, the system shall route the request to `sdw-yolo` with `confidence: 1` via `sdw-router`, even when the prompt mentions another SDW skill name.
- AC2: When `sdw-yolo` receives a natural-language intent such as `skip workflow`, `skip sdw workflow`, `yolo mode`, `run yolo`, or `bypass sdw workflow`, the system shall route the request to `sdw-yolo` via `sdw-router`.
- AC3: When `node skills/sdw-yolo/scripts/sdw_yolo.cjs plan "<prompt>"` executes, the system shall strip the leading `sdw-yolo` invocation prefix, render a one-line request summary, bulleted plan steps (`--step`), optional recommendations (`--recommend`), the skipped SDW workflow list, a responsibility notice, and an explicit confirmation question without writing any files on disk.
- AC4: Where `--json` is passed to `sdw_yolo.cjs plan`, the system shall emit valid JSON containing `skill`, `requestSummary`, `steps`, `recommendations`, `skippedSteps`, `confirmationPrompt`, `confirmed: false`, and `writesPerformed: false`.
- AC5: If `sdw_yolo.cjs plan` receives a missing or empty prompt (including whitespace or prefix-only input), an unknown flag, or a `--step`/`--recommend` flag missing its value, then the system shall exit with code `1` and print an actionable error message to stderr.
- AC6: While the developer has not explicitly confirmed the proposed `sdw-yolo` plan, the `sdw-yolo` skill contract shall instruct agents to perform zero file edits, commits, pushes, or workflow dispatches and to wait for explicit confirmation.
- AC7: When `sdw-yolo` is added to the repository, the system shall pass `sdw-rules doctor`, `verify_skills.cjs verify`, `sdw-doctor check`, and the regenerated `docs/index.html` site tests with `17` `sdw-*` skills (`18` discoverable including `ws-memo`).

## Invariants & Edge Cases

- Zero writes invariant: `sdw_yolo.cjs` is strictly pure/read-only and never creates, modifies, locks, or deletes files, run state, specs, or git entries.
- Explicit confirmation invariant: `confirmed` in `sdw_yolo.cjs plan --json` is always `false`; the CLI never auto-approves or executes the prompt itself.
- Routing precedence invariant: leading explicit `/sdw-yolo`, `@sdw-yolo`, or `sdw-yolo` runs before the alphabetical `availableSkills` loop so prompts mentioning `sdw-spec`, `sdw-run`, `sdw-code-review`, or `sdw-ship-pr` are not hijacked; missing `sdw-yolo` directory still returns the standard missing-skill `hasError: true` response.
- Product-skill purity and zero deps: `skills/sdw-yolo/SKILL.md` references `sdw-rules` and never names `AGENTS.md`, `README.md`, `GLOSSARY.md`, or `FEATURES.md`; `sdw_yolo.cjs` uses Node.js >= 22.20 standard library only.
- Producers/consumers: consumed by `sdw-router` (discovery and routing), `sdw-doctor` (`EXPECTED_SKILLS`), `scripts/build-site.cjs` (`GROUPS`), `scripts/verify_skills.cjs` (`evals.json`), and human/host agents executing `/sdw-yolo`.
- Ordering keys: repeatable `--step` and `--recommend` arguments preserve exact CLI argument order; `skippedSteps` emits in canonical pipeline order (`sdw-spec`, `sdw-run`, `sdw-code-review`, `sdw-ship-pr`).
- Legacy data: `sdw-yolo` introduces no persisted state format and does not modify existing `.sdw/state` or `.sdw/config.json` schemas.
- Multi-attempt / revision sequences: repeating `plan` with revised `--step` or `--recommend` flags is deterministic and side-effect-free.

## Notes

- All helper scripts and tooling anchors use Node.js >= 22.20 CommonJS (`.cjs`) with standard library modules only.
- No compatibility alias for `sdw-skip` is added; the maintainer confirmed `sdw-yolo`.

## Out of Scope

| Feature | Reason |
|---------|--------|
| `sdw-skip` alias or second skill | Maintainer confirmed `sdw-yolo` as the canonical skill name |
| Executing user prompts inside `sdw_yolo.cjs` | Execution belongs to the host agent after explicit user confirmation |
| Auto-confirmation or `--yes` flag | Confirmation gate is mandatory before skipping SDW workflow steps |
| Changes to `sdw-run --turbo` or `sdw-ship-pr` | Unrelated existing workflow contracts stay untouched |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Canonical skill name | `sdw-yolo` | Explicitly confirmed by maintainer (`confirm use sdw-yolo`) | y |
| Site catalog group | `Orchestration` | Fits alongside `sdw-run`, `sdw-batch`, `sdw-retro`, and `sdw-monitor` | y |
| Non-destructive floor | Zero unowned work loss and no secret leaks/prints | Core safety floor remains active even when SDW workflow gates are skipped | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | Canonical dual-layer format and EARS ACs valid | `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip.md` |
| Scope audit | Minimal scope with no unrequested features | `node skills/sdw-rules/scripts/sdw_rules.cjs audit-spec .sdw/specs/00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip.md` |
| DAG preview | Plan fits within configured `dag.maxUnits: 5` and `dag.maxFilesPerUnit: 5` | `node skills/sdw-run/scripts/sdw_run.cjs dag preview --spec .sdw/specs/00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip.md` |

## Validation & Observation Notes

### Telemetry & Observable Signals

- `sdw_yolo.cjs plan` writes Markdown confirmation prompt (or structured JSON with `--json`) to stdout and exits `0`.
- `sdw-router route` emits JSON with `targetSkill: "sdw-yolo"` and `confidence: 1` for explicit invocations.

### Negative & Failing Test Scenarios

- Empty, whitespace-only, or prefix-only prompt (`"/sdw-yolo   "`): exits `1` with actionable stderr error and emits no confirmation prompt.
- Unknown flag (`--force`, `--yes`) or flag missing its value (`--step` with no following argument): exits `1` with actionable stderr error.
- Leading `/sdw-yolo` prompt mentioning `sdw-spec` or `sdw-run` when `sdw-yolo` is absent from disk: returns `hasError: true` naming missing `sdw-yolo` instead of routing to `sdw-spec`/`sdw-run`.

### Validation Commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip.md`
- `node skills/sdw-rules/scripts/sdw_rules.cjs audit-spec .sdw/specs/00218-feat-sdw-yolo-add-sdw-yolo-workflow-skip.md`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node scripts/verify_skills.cjs verify`
- `node skills/sdw-doctor/scripts/sdw_doctor.cjs check`
- `node --test tests/sdw_yolo.test.cjs tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs tests/sdw_doctor.test.cjs tests/sdw_router.test.cjs`

## Memory Reconciliation

- Consulted: `spec-memo.bootstrap` (`node-supported-range-ge-22-20-no-upper-bound`, `llmconfig-mid-session-changes-honored-next-dispatch`, `llmconfig-unavailable-model-fallback-current-session`); `sdw-memory query` returned `.sdw/specs/constitution/area-general.md`, `ship-pr-needs-gh-json-checks`, and history evidence.
- Fixed by this spec: n/a because this spec introduces a new skill rather than fixing an existing defect trap.
- Not fixed: n/a because no consulted trap falls within `sdw-yolo` scope.
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
