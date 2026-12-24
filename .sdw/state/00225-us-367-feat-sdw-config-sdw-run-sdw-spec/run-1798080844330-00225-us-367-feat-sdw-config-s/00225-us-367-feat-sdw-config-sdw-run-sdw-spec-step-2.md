# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00225-us-367-feat-sdw-config-sdw-run-sdw-spec
- **Run ID:** run-1798080844330-00225-us-367-feat-sdw-config-s
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-24T02:54:17.955Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Goal: Add a top-level boolean configuration key `strictMode` (default `false`) that guards `sdw-run` starts against unrefined specifications, and add a `sdw-spec grill <spec>` command (alias `refine`, with `-grill`/`-refine` accepted) that runs a structured, grill-me-style interview to settle open decisions and architecture before a specification is approved for implementation.
- **Test Plan:** If `strictMode: true` starts a `draft` or `awaiting-approval` spec and the run proceeds, then the strict readiness guard fails verification.
- **Target Files:**
  - `skills/sdw-spec/references/grilling.md`
  - `.sdw/config.json`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-spec/scripts/sdw_spec.cjs`
  - `skills/sdw-spec/SKILL.md`
  - `skills/sdw-router/SKILL.md`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `.sdw/config.schema.json`
  - `skills/sdw-config/references/config.schema.json`
  - `skills/sdw-config/references/config_spec.md`
  - `tests/sdw_config_defaults.test.cjs`
  - `tests/sdw_config.test.cjs`
  - `tests/sdw_run.test.cjs`
  - `tests/sdw_run_runtime.test.cjs`
  - `tests/sdw_run_spec_sync.test.cjs`
  - `tests/sdw_spec.test.cjs`
  - `tests/sdw_router.test.cjs`
  - `tests/sdw_site.test.cjs`
  - `tests/sdw_site_interactions.test.cjs`
  - `skills/sdw-run/SKILL.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `tests/sdw_strict_mode.test.cjs`
  - `tests/sdw_spec_grill.test.cjs`
  - `scripts/build-site.cjs`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `scripts/verify_skills.cjs`
  - `docs/index.html`
  - `skills/sdw-spec/scripts/validate_spec.cjs`

## Refined Spec Snapshot

```markdown
---
id: "367"
slug: 00225-us-367-feat-sdw-config-sdw-run-sdw-spec
title: "feat(sdw-config,sdw-run,sdw-spec): add strictMode spec-readiness guardrail and sdw-spec grill/refine interview mode"
source: github
sourceIssue: 367
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/367
type: feature
status: draft
specDate: 2026-12-24
---

# feat(sdw-config,sdw-run,sdw-spec): add strictMode spec-readiness guardrail and sdw-spec grill/refine interview mode

Goal: Add a top-level boolean configuration key `strictMode` (default `false`) that guards `sdw-run` starts against unrefined specifications, and add a `sdw-spec grill <spec>` command (alias `refine`, with `-grill`/`-refine` accepted) that runs a structured, grill-me-style interview to settle open decisions and architecture before a specification is approved for implementation.

Why: `sdw-run` currently starts from any specification file without checking its authoring status, so a `draft` or `awaiting-approval` specification can enter implementation without refinement or approval. Conversely, non-strict workflows still need a guarded path that makes a draft runnable. Separately, the repository has a manual grilling protocol in `skills/sdw-spec/references/grilling.md`, but no command-driven interview session that walks the decision tree, asks the maintainer for each unresolved branch with a recommended default, and records the settled answers back into the canonical specification.

User-visible change: With `strictMode: true`, `sdw-run <spec>` refuses to start a new run when the specification header status is not `ready-to-implement`; it aborts before writing anything and warns that the specification file is not ready/refined to be implemented, pointing the maintainer to `/sdw-spec grill <spec>`. With `strictMode: false` (the default), `sdw-run` advances a `draft` or `awaiting-approval` specification to `ready-to-implement` using the existing defined status transitions and then runs normally. Separately, `/sdw-spec grill <spec>` (alias `refine`) starts a round-based interview that walks every feature and architecture decision branch, asks each question with the best-recommended option first and auto-selected by default through the harness question mechanism or numbered chat fallback, writes settled answers into the specification, validates it, and moves a draft to `awaiting-approval` only after the frontier is empty and authoring validation passes.

Scope: The `strictMode` config key in `sdw-config` defaults, schema copies, validation, and documentation; the `sdw-run` new-run readiness guard and non-strict auto-ready transition; the `sdw-spec grill`/`refine` CLI surface and read-only session brief; the harness-agnostic grilling interview protocol in `sdw-spec` skill and reference documentation; `sdw-router` routing for `/sdw-spec grill` and `/sdw-spec refine`; protocol documentation and focused regression tests.

Out of scope: Adding a `strictMode` CLI flag; changing the defined spec status transition graph or allowing invalid transitions; adding harness-specific scripts or adapters for questioning; automatically grilling specifications during `sdw-run` or `sdw-batch`; implementing product code during grilling; changing `autoResolveGaps` behavior; changing the existing `--force` or `--allow-archived` semantics beyond preventing them from bypassing the strict readiness guard.

Human-owned decisions:
- Config surface: `strictMode` is a top-level boolean config key with default `false` in `sdw-config` defaults, both `config.schema.json` copies, and `.sdw/config.json`; no new CLI flag is added, and a non-boolean value is rejected naming `strictMode`.
- Ready-state definition: only header status `ready-to-implement` satisfies the strict guard; `draft` and `awaiting-approval` are not ready. Non-strict auto-ready uses the existing valid transition chain (`draft` -> `awaiting-approval` -> `ready-to-implement`, or `awaiting-approval` -> `ready-to-implement`) through `sdw_spec.cjs status`, never hand-edited YAML and never `--force`.
- Guard timing: the guard runs for new run starts after spec resolution and before dry-run, branch, sandbox, run-state, or spec writes. `--dry-run` reports the verdict read-only; resuming an existing run state skips the guard; `--new-run` is guarded; `--force` and `--allow-archived` do not bypass strictMode.
- Grill invocation: `sdw-spec grill <spec>` is the canonical subcommand, with `refine` as an alias and `-grill`/`-refine` accepted as equivalent option spellings; preparing a grilling session is read-only and the CLI performs no interactive I/O.
- Interview UX: questions are asked in frontier rounds, the recommended option is listed first and auto-selected by default, free-form answers are allowed, and the host uses its harness question mechanism (`askQuestion`/`ask_question`) when available with numbered chat options as the agnostic fallback; an "I don't know" answer stays an explicit open question instead of inventing scope.
- Approval boundary: grilling may move a draft to `awaiting-approval` only when the frontier is empty and `validate_spec.cjs --mode=authoring` passes; grilling never moves a spec to `ready-to-implement` and never implements code.

## Implementation Plan

### Design Intent

Keep deterministic lifecycle rules in `sdw_run.cjs`, `sdw_config.cjs`, and `sdw_spec.cjs`, and keep interactive questioning in the host agent under the `sdw-spec` skill. `strictMode` is one configured boolean read at `sdw-run` start: strict mode fails closed on unready specs, non-strict mode reuses the existing status transition command to make the spec ready before execution. Grilling adds a deterministic CLI entrypoint that resolves and inspects the target spec and emits a grilling brief, while the host agent runs the existing `grilling.md` frontier protocol with a harness-agnostic question contract and writes settled answers into the canonical specification sections.

### Prior Work Sweep

- `skills/sdw-run/scripts/sdw_run.cjs`: `cmdRun` resolves the spec with `resolveSpecPath` and reads raw content, then `parseSpecFrontmatter` extracts frontmatter (`line 295`); `--dry-run` returns through `printRunDryRunPlan` before mutations; `options.dryRun` currently has no readiness verdict. `syncSpecHeaderImplemented` (`line 916`) already delegates header status writes to `sdw_spec.cjs status` via `spawnSync` and falls back to `--force` only for the implemented transition. Existing preflight gates include profile mismatch, open-run blocking, sandbox creation, registry archived/completed checks, and prior-delivery staleness; no `strictMode` key or readiness guard exists.
- `skills/sdw-spec/scripts/sdw_spec.cjs`: `SPEC_STATUS_TRANSITIONS` (`line 20`) defines `draft -> awaiting-approval -> ready-to-implement -> implemented`; `cmdStatus` (`line 544`) enforces transitions and supports `--force`; `parseArgs` (`line 26`) filters unknown dash-prefixed args and only recognizes a fixed set of flags; `showHelp` (`line 95`) and the `switch (options.subcommand)` list every subcommand; `findSpecFile` (`line 533`) resolves slug/prefix targets. No `grill` or `refine` subcommand exists.
- `skills/sdw-spec/references/grilling.md` already defines the frontier rule, gap taxonomy, focus/splitting rules, answer recording, and done-when gate; it lacks a CLI invocation, architecture/interface branches, an explicit recommended-first auto-selected question contract, and harness-agnostic fallback wording. `skills/sdw-spec/SKILL.md` lists subcommands without `grill`/`refine`; `skills/sdw-router/SKILL.md` routing table has no grill/refine intent.
- `skills/sdw-config/scripts/sdw_config.cjs`: `DEFAULT_CONFIG` (`line 495`), `DEFAULT_SCHEMA` (`line 605`), and `validateConfigSchema` (`line 1615`) define and validate booleans such as `includeStateArtifacts` and `useWorktrees`; `.sdw/config.schema.json` and `skills/sdw-config/references/config.schema.json` are byte-identical mirrors, and `skills/sdw-config/references/config_spec.md` documents each supported key. No `strictMode` key exists in config, schema, or docs.
- Existing tests: `tests/sdw_config_defaults.test.cjs`, `tests/sdw_config.test.cjs`, `tests/sdw_run.test.cjs`, `tests/sdw_run_runtime.test.cjs`, `tests/sdw_run_spec_sync.test.cjs`, `tests/sdw_spec.test.cjs`, `tests/sdw_router.test.cjs`; site checks use `tests/sdw_site.test.cjs` and `tests/sdw_site_interactions.test.cjs`. A repository search on 2026-12-24 found no existing `strictMode` config key and no duplicate issue for this combined feature.

### Ordered Steps

1. **Add `strictMode` config plumbing.** Do not add a CLI flag or change unrelated config keys. Add top-level `strictMode: false` to `DEFAULT_CONFIG` and a top-level boolean `strictMode` property with default `false` to `DEFAULT_SCHEMA` in `skills/sdw-config/scripts/sdw_config.cjs`; mirror the default in `.sdw/config.schema.json` and `skills/sdw-config/references/config.schema.json`, include `"strictMode": false` in `.sdw/config.json`, extend `validateConfigSchema` to reject non-boolean values naming `strictMode`, and document the key in `skills/sdw-config/references/config_spec.md`.
   Done when: `node skills/sdw-config/scripts/sdw_config.cjs check --root . --json` passes, `init` and `sync` materialize `strictMode` as `false`, validation rejects `"strictMode": "yes"` naming the key, and both schema copies stay byte-identical.

2. **Implement the `sdw-run` readiness guard and non-strict auto-ready behavior.** Do not write the spec header, create a branch, clone a sandbox, or create run state when strict mode blocks, and do not hand-edit YAML or bypass the defined transition graph. In `skills/sdw-run/scripts/sdw_run.cjs`, add an exported readiness helper using `parseSpecFrontmatter` to read the header `status` and evaluate `config.strictMode === true`; evaluate it after spec resolution and before `printRunDryRunPlan`, profile checks, branch creation, sandbox creation, index updates, and run-state creation, reusing the existing explicit-run detection so an existing run state resume skips the guard. For a real new run (not an explicit resume of existing run state, including `--new-run`): with `strictMode` true and status not `ready-to-implement` (including `draft`, `awaiting-approval`, `abandoned`, or a missing status), abort with non-zero exit and a warning containing `the spec <specfile> is not ready/refined to be implemented` (with the resolved spec path and current status), pointing to `/sdw-spec grill <spec>`; with `strictMode` false or absent and status `draft` or `awaiting-approval`, advance status to `ready-to-implement` by invoking the existing `sdw_spec.cjs status` command through the existing sibling-CLI helper pattern without `--force` (perform valid sequential transitions), abort with a clear error if any transition fails, and leave `abandoned`/`implemented` statuses to the existing lifecycle gates instead of auto-readying them. `--dry-run` reports the readiness verdict and effective `strictMode` through `printRunDryRunPlan` in both JSON and text output without mutating anything; resuming an existing run skips the guard; `--force` and `--allow-archived` never bypass strict blocking.
   Done when: temp-workspace tests cover strict-mode abort on `draft`, `awaiting-approval`, `abandoned`, and missing status with zero spec/branch/state/sandbox writes and the required warning, strict-mode pass on `ready-to-implement`, non-strict auto-ready from `draft` and `awaiting-approval` followed by normal execution, non-strict status-update failure abort, dry-run read-only reporting in JSON and text, resume skip, `--new-run` guard, `--force`/`--allow-archived` non-bypass, unchanged non-strict handling of `abandoned`/`implemented`, and non-boolean config rejection.

3. **Add the `sdw-spec grill` and `refine` CLI surface.** Do not perform interactive input or write the spec from the Node CLI. Extend `parseArgs`, `showHelp`, and the subcommand switch in `skills/sdw-spec/scripts/sdw_spec.cjs` so `grill <spec>` and `refine <spec>` are aliases and `-grill <spec>` and `-refine <spec>` normalize to the same command. Add `cmdGrill` that resolves `<spec>` via `findSpecFile` or an explicit path, reads the current header status and `validate_spec.cjs --mode=authoring` result, refuses specs outside `draft` or `awaiting-approval` with a clear error and no writes, and emits a read-only grilling session brief (human-readable text, or JSON with `--json`) containing the spec path, current status, validation status, and the grilling frontier checklist.
   Done when: `node skills/sdw-spec/scripts/sdw_spec.cjs grill <draft-spec>` and `refine <draft-spec>` (including `-grill`/`-refine` spellings) exit `0`, emit the brief without touching the spec, refuse `implemented`, `abandoned`, and `ready-to-implement` targets with non-zero exit and no writes, and `--help` lists both aliases.

4. **Define the harness-agnostic grilling interview protocol.** Do not add harness-specific scripts or let questions run ahead of unsettled prerequisites. Update `skills/sdw-spec/SKILL.md`, `skills/sdw-spec/references/grilling.md`, and `skills/sdw-router/SKILL.md` to document `/sdw-spec grill <spec>` and `/sdw-spec refine <spec>` as interactive modes that: walk every applicable decision-tree branch to a settled leaf or explicit parked open question for scope/out-of-scope, behavior and failure paths, inputs/defaults, persistence/state, dependencies/interfaces, architecture/module boundaries, concurrency/multi-attempt behavior, compatibility/legacy data, security, observability, and evidence, recording the branch path when a branch yields no question; ask in frontier rounds with each question listing options in ranked order with the best recommended option first (marked recommended), auto-selected by default, and free-form answers accepted; use the harness question tool (`askQuestion` or `ask_question`) when available and numbered chat options otherwise; record settled answers in the canonical specification sections without duplicating normative ACs in the human area, inventing scope, or changing canonical headings; leave "I don't know" as an explicit open question; and re-run `validate_spec.cjs --mode=authoring` after each settled round. When the frontier is empty and validation passes on a `draft` spec, transition the header to `awaiting-approval` through `sdw-spec status`; otherwise leave it `draft` with settled answers saved. Never move a spec to `ready-to-implement` or implement code during grilling.
   Done when: the skill, grilling reference, and router documentation describe both aliases, the recommended-first auto-selected question contract with harness-agnostic fallback, the full decision-tree/architecture branch walk with no-question branch recording, answer recording in canonical sections, and the approval boundary; existing grilling rules remain intact.

5. **Document protocols and add regression coverage.** Do not modify unrelated skills, workflows, or release automation, and do not expand `skills/sdw-run/SKILL.md` beyond its ~120-line budget. Update `skills/sdw-run/references/orchestrator_protocol.md` with the `strictMode` guard behavior and grill handoff, update `skills/sdw-config/references/config_spec.md` with the `strictMode` default/behavior, and add focused tests in `tests/sdw_config_defaults.test.cjs`, `tests/sdw_config.test.cjs`, a new `tests/sdw_strict_mode.test.cjs`, and a new `tests/sdw_spec_grill.test.cjs` (or existing matching suites) covering config defaults/validation, readiness helper branches, status auto-transition, CLI aliases/refusals/read-only brief, and grilling documentation/contract exits. Because skill and config documentation change, regenerate the site island with `node scripts/build-site.cjs` and run the site tests every time.
   Done when: all named targeted tests pass, `npm test` passes, `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` passes, `node scripts/verify_skills.cjs verify` passes, `git diff --check` is clean, and the site island is regenerated with site tests passing.

Exact files and symbols: `skills/sdw-config/scripts/sdw_config.cjs` (`DEFAULT_CONFIG`, `DEFAULT_SCHEMA`, `validateConfigSchema`), `.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, `.sdw/config.json`, `skills/sdw-config/references/config_spec.md`; `skills/sdw-run/scripts/sdw_run.cjs` (`cmdRun`, `parseArgs`, `parseSpecFrontmatter`, `resolveSpecPath`, `printRunDryRunPlan` readiness fields, `syncSpecHeaderImplemented`, new exported readiness helper), `skills/sdw-run/references/orchestrator_protocol.md`; `skills/sdw-spec/scripts/sdw_spec.cjs` (`parseArgs`, `showHelp`, `findSpecFile`, `cmdStatus`, `SPEC_STATUS_TRANSITIONS`, new `cmdGrill` and switch cases), `skills/sdw-spec/SKILL.md`, `skills/sdw-spec/references/grilling.md`, `skills/sdw-router/SKILL.md`; tests `tests/sdw_config_defaults.test.cjs`, `tests/sdw_config.test.cjs`, `tests/sdw_strict_mode.test.cjs`, `tests/sdw_spec_grill.test.cjs`, existing `tests/sdw_run.test.cjs`, `tests/sdw_run_runtime.test.cjs`, `tests/sdw_run_spec_sync.test.cjs`, `tests/sdw_spec.test.cjs`, `tests/sdw_router.test.cjs`; site/docs sync files `docs/index.html`, `scripts/build-site.cjs`, `tests/sdw_site.test.cjs`, `tests/sdw_site_interactions.test.cjs`.

### Acceptance Criteria

- AC1: The `sdw-config` defaults and both `config.schema.json` copies shall define the top-level boolean `strictMode` with default `false`.
- AC2: If `strictMode` has a non-boolean value, then the system shall reject configuration validation with an error naming `strictMode`.
- AC3: When `strictMode` is `true` and a new `sdw-run` starts on a spec whose header status is not `ready-to-implement` (including `draft`, `awaiting-approval`, `abandoned`, or missing), the system shall abort with a non-zero exit, perform no spec/branch/sandbox/run-state writes, and warn with the resolved spec path, current status, and `the spec <specfile> is not ready/refined to be implemented`.
- AC4: When `strictMode` is `true` and a new `sdw-run` starts on a spec whose header status is `ready-to-implement`, the system shall proceed without rewriting the spec header.
- AC5: While `strictMode` is `false` or absent, when `sdw-run` starts on a `draft` or `awaiting-approval` spec, the system shall advance the spec header status to `ready-to-implement` through the existing defined status transitions and shall run the workflow normally.
- AC6: When `sdw-run` runs with `--dry-run`, the system shall report the strictMode readiness verdict without modifying the spec header, run state, branch, or sandbox.
- AC7: When `sdw-run` resumes an existing run state or receives `--force` or `--allow-archived` on a new start, the system shall keep resume behavior and shall not let those flags bypass strictMode blocking.
- AC8: The `sdw-spec` CLI shall accept `grill <spec>` and `refine <spec>` and `-grill`/`-refine` as aliases and shall emit a read-only grilling session brief without writing the spec.
- AC9: When `/sdw-spec grill <spec>` runs on a draft or awaiting-approval spec, the skill shall execute a round-based grilling interview that walks all applicable decision-tree branches for scope, behavior, inputs, persistence, dependencies, architecture, concurrency, compatibility, security, observability, and evidence.
- AC10: The grilling interview shall present each question with the recommended option first and auto-selected by default, using the harness question mechanism when available and numbered chat options otherwise, without harness-specific scripts.
- AC11: When a grilling round's answers are settled, the system shall record the confirmed decisions in the canonical specification sections and shall validate the specification in authoring mode before the next round.
- AC12: When the grilling frontier is empty and authoring validation passes on a draft spec, the system shall transition the spec to `awaiting-approval`; when an open question remains or validation fails, the system shall leave the spec in `draft` with settled answers saved.
- AC13: When grilling targets a spec whose header status is outside `draft` or `awaiting-approval`, the system shall refuse with a clear error and shall write nothing.

## Invariants & Edge Cases

- Producers: `sdw-config` produces the schema default and validation for `strictMode`; `sdw-run` evaluates readiness and advances non-strict status transitions; `sdw-spec` resolves the target spec and produces the read-only grilling brief; the host agent drives the interview and writes settled answers into the canonical spec.
- Consumers: `sdw-run` new-run starts (human, batch-delegated, and `--new-run`), maintainers invoking `/sdw-spec grill <spec>` or `/sdw-spec refine <spec>`, `sdw-router` intent dispatch, `validate_spec.cjs --mode=authoring`, and downstream `sdw-run` readiness checks reading the resulting status.
- Ordering keys: spec resolution precedes the readiness guard; strict-mode abort precedes every mutation; non-strict status advancement precedes workflow progress; each grilling round's answers are recorded and validated before the next round; the `draft` to `awaiting-approval` transition occurs only after the frontier is empty and validation passes; `ready-to-implement` is never set by grilling.
- Legacy data: configs without `strictMode` read as `false` and preserve existing behavior while auto-advancing only draft/awaiting-approval specs to ready-to-implement; existing specs with `ready-to-implement` stay unchanged; existing specs with `draft` status remain valid authoring documents; `abandoned` and `implemented` specs are not auto-advanced in non-strict mode and remain governed by existing lifecycle gates; existing grilling reference rules, status transition graph, `autoResolveGaps`, and `--force`/`--allow-archived` lifecycle semantics for non-strict runs remain intact.
- Multi-attempt and failure-after-success sequences: a strict-mode abort leaves the working tree and spec byte-identical, so the maintainer can refine and rerun; a failed non-strict status update aborts before workflow writes and can be retried; an interrupted grilling session keeps settled answers and leaves the spec in `draft` for a later `/sdw-spec grill` continuation without duplicating questions; a rerun of an already-approved spec is refused by the grill status guard.
- Edge cases: specs missing frontmatter or status are treated as not ready in strict mode and fail non-strict status update without mutation; `--dry-run` never mutates status even in non-strict mode; resuming an existing run state skips the guard and does not rewrite status; `--sandbox` runs evaluate the guard before creating a clone; `--force` and `--allow-archived` do not bypass strict mode; the grilling brief is read-only and does not itself change status or validation files; grilling must keep the single-source rule by leaving normative ACs only in the Implementation Plan.

### Negative scenarios

- If `strictMode: true` starts a `draft` or `awaiting-approval` spec and the run proceeds, then the strict readiness guard fails verification.
- If a strict-mode abort writes spec status, creates a branch, clones a sandbox, or creates run state, then the zero-mutation invariant fails verification.
- If `strictMode: false` fails to advance a draft/awaiting-approval spec to `ready-to-implement` through valid transitions, or hand-edits YAML or uses `--force` to skip transitions, then the non-strict auto-ready requirement fails verification.
- If dry-run mutates the spec or run state, or an existing-run resume or `--force`/`--allow-archived` bypasses a strict-mode block, then the guard semantics fail verification.
- If `grill`/`refine` aliases are rejected, the CLI writes the spec during session preparation, or a target outside `draft`/`awaiting-approval` is accepted, then the CLI contract fails verification.
- If the interview omits the recommended-first auto-selected option or relies on a harness-specific script, then the question contract fails verification.
- If grilling transitions a spec to `awaiting-approval` with open questions or validation failure, moves a spec to `ready-to-implement`, duplicates normative ACs in the human area, or invents scope beyond user answers, then the grilling protocol fails verification.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00225-us-367-feat-sdw-config-sdw-run-sdw-spec.md`
- `node skills/sdw-config/scripts/sdw_config.cjs check --root . --json`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node scripts/verify_skills.cjs verify`
- `node --test tests/sdw_config_defaults.test.cjs tests/sdw_config.test.cjs tests/sdw_strict_mode.test.cjs tests/sdw_spec_grill.test.cjs tests/sdw_run.test.cjs tests/sdw_run_runtime.test.cjs tests/sdw_run_spec_sync.test.cjs tests/sdw_spec.test.cjs tests/sdw_router.test.cjs`
- `npm test`
- `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`
- `git diff --check`

## Memory Reconciliation

- Consulted: `sdw-memory.cjs query` for strictMode/readiness/grill/refine returned constitution and history hints and no matching trap or decision; repository `AGENTS.md` §§2-10, `skills/sdw-spec/references/grilling.md`, `skills/sdw-spec/SKILL.md`, `skills/sdw-spec/scripts/sdw_spec.cjs`, `skills/sdw-run/scripts/sdw_run.cjs`, `skills/sdw-config/scripts/sdw_config.cjs`, schema copies, and existing test inventory; open-issue search on 2026-12-24 found no duplicate.
- Fixed by this spec: n/a because this is a new feature request, not a fix to an existing recorded trap or defect.
- Not fixed: n/a because no existing trap or defect is reclassified; the readiness guard and interactive grilling mode are new opt-in behavior added without changing the status transition graph or `autoResolveGaps`.

<!-- Decision Gate: [state_persistence] -> (Recommended) Persist to .sdw/state/{runId}.state.json -->
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Current state scm is the explicit source-control surface: one configured provider drives GitHub or Azure DevOps operations, repository automation runs through GitHub Actions, and imported tracker items close through the delivering pull request. scmProvider in .sdw/config.json selects the active provider ( github or azu
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-scm.md] area:scm: Prefix Feature --- --- 00011 GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution 00012 SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable 00051 issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id 0
