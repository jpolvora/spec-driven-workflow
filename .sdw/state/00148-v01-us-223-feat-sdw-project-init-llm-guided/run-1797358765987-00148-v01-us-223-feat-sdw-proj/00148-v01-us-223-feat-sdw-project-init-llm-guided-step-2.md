# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00148-v01-us-223-feat-sdw-project-init-llm-guided
- **Run ID:** run-1797358765987-00148-v01-us-223-feat-sdw-proj
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-15T18:19:26.888Z

## Harness Reload

- **Previous Slug:** 00155-harness-autoload-refusals-doctor-warning
- **Changed Files:**
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `skills/sdw-router/references/consumer_agents_setup.md`
- **At Head:** 850023a79054ec978b067a5a774313082caaf13e

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Goal: Give a new project one guided starting point. From a one-line idea in a fresh directory, such as "I want a dashboard to manage stock of my products", an LLM-guided flow asks about the project step by step, then lands the complete SDW skeleton: configuration with the constitution switched on, the SDW skills, a consumer `AGENTS.md`, and the `.sdw/` workspace with its specs registry. The grilled answers also become an initial PROJECT.PRD draft, ready to break into the first specifications. The design keeps one established split: deterministic scripts own every file write, the host agent owns the questions and the prose, and nothing is implemented without a separate explicit order.
- **Test Plan:** Init in an existing SDW project without `--force`: expect non-zero refusal naming the doctor/check path, and the existing tree byte-identical afterwards.
- **Target Files:**
  - `.sdw/config.json`
  - `.sdw/specs/index.specs.md`
  - `skills/sdw-project/scripts/sdw_project.cjs`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `skills/sdw-router/references/consumer_agents_setup.md`
  - `skills/sdw-project/SKILL.md`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `skills/sdw-router/SKILL.md`
  - `tests/sdw_project_constitution_core.test.cjs`
  - `scripts/sdw_project.cjs`
  - `.sdw/specs/00148-v01-us-223-feat-sdw-project-init-llm-guided.md`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `skills/sdw-memory/scripts/sdw_memory.cjs`
  - `.sdw/specs/constitution/area-sdw-spec.md`

## Refined Spec Snapshot

```markdown
---
id: "223"
slug: 00148-v01-us-223-feat-sdw-project-init-llm-guided
title: "feat(sdw-project): init - LLM-guided new-project skeleton (config, skills, AGENTS.md, .sdw, constitution on, PROJECT.PRD draft, first specs)"
source: github
sourceIssue: 223
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/223
type: feature
status: draft
specDate: 2026-12-15
---
# Specification — feat(sdw-project): init - LLM-guided new-project skeleton (config, skills, AGENTS.md, .sdw, constitution on, PROJECT.PRD draft, first specs)

## Part 1 — For humans

Goal: Give a new project one guided starting point. From a one-line idea in a fresh directory, such as "I want a dashboard to manage stock of my products", an LLM-guided flow asks about the project step by step, then lands the complete SDW skeleton: configuration with the constitution switched on, the SDW skills, a consumer `AGENTS.md`, and the `.sdw/` workspace with its specs registry. The grilled answers also become an initial PROJECT.PRD draft, ready to break into the first specifications. The design keeps one established split: deterministic scripts own every file write, the host agent owns the questions and the prose, and nothing is implemented without a separate explicit order.
Why: Starting a new project with SDW today means hand-sequencing configuration scaffolding, skills installation, consumer `AGENTS.md` wiring, constitution enablement, and initial spec authoring, with no PRD step connecting the project idea to the first specs. Each new project re-derives that sequence and commonly skips the constitution. The pieces already exist (configuration scaffolding, skills packaging, consumer wiring, and spec grilling and authoring), but nothing sequences them into "new project from an idea". This revision restates the legacy specification for this work in dual-layer format, leaving the original file untouched.
User-visible change: A user who runs the guided init in an empty directory is asked one decision at a time, each with a recommended default that can be accepted or changed: the goal and primary users, what is included and what is excluded, platform and stack preferences, data and integration constraints, and success criteria. The user then reviews an initial `PROJECT.PRD.md` draft built from those answers, sees the scaffolded skeleton on disk (`.sdw/config.json` with `constitution.enabled: true`, a valid `.sdw/specs/index.specs.md`, constitution directories, populated `.agents/skills/`, and consumer `AGENTS.md`), and is shown the first draft specifications broken down from the approved PRD for approval. Init stops there: the first specs stay drafts, and implementation remains a separate explicit `sdw-run` order.
Scope: One project-creation entry point for `sdw-project` covering the deterministic skeleton (reusing the existing configuration scaffolding rather than a second config writer), vendored skills provisioning, the consumer `AGENTS.md`, the `.sdw/` layout with an empty valid specs registry, constitution directories, and JSON reporting of created or overwritten paths. It also covers the host-agent grilling protocol, the PROJECT.PRD draft, the breakdown of the approved PRD into first draft specs, and routing of project-creation requests through `sdw-router`.
Out of scope: application code, hosting or deployment setup, and package installation for the user's own stack; implementing the first specs; monorepo layouts beyond a note in the PRD template.
Human-owned decisions: The maintainer owns approval of the PRD before any breakdown into specs, and approval of the first specs before any implementation order. Workspace directory standards follow the canonical `.sdw` workspace guidelines (confirmed). The remaining defaults below are proposed, unconfirmed choices recorded for maintainer confirmation: the PRD lives at the project root as `PROJECT.PRD.md`; skills are provisioned by vendored copy of canonical `skills/` into `.agents/skills/`; init does not run `git init`; generated constitution values keep schema defaults with only `constitution.enabled` flipped to `true`; there is no dry-run flag, with refusal plus explicit `--force` reporting bounding the risk; and there is no extra interactive confirmation step in the script beyond `--force`.

## Part 2 — For the implementing agent

Implement `sdw-project init` as a deterministic script anchor plus a host-agent protocol. The script owns all file scaffolding; the host agent owns grilling questions, the PRD prose, and the first spec drafts. Area 2 is normative.

### Steps

1. Add the `init` subcommand to `skills/sdw-project/scripts/sdw_project.cjs`: extend `parseArgs` for `init "<idea>" [--root <path>] [--force] [--json]` and dispatch it beside the existing `update`/`bootstrap`/`check`/`reverse-specs` cases.
   Done when: `node skills/sdw-project/scripts/sdw_project.cjs init "<idea>" --root <fixture>` exits 0 in an empty fixture directory and `--json` output names each path it creates.
2. Reuse the `init` case in `skills/sdw-config/scripts/sdw_config.cjs` for `.sdw/` scaffolding and config defaults (today `sdw-config init` writes configuration only and the schema default for `constitution.enabled` is `false`), then set only `constitution.enabled: true` in the generated `.sdw/config.json`; create a valid empty `.sdw/specs/index.specs.md` and the constitution directories from `resolveConstitutionConfig` defaults (`file`, `areasDir`).
   Done when: the fixture tree contains `.sdw/config.json` with `constitution.enabled: true`, a valid `.sdw/specs/index.specs.md`, and the constitution directories, and `skills/sdw-config` remains the sole owner of config schema defaults.
3. Provision `.agents/skills/` by vendored copy of canonical `skills/`, write consumer `AGENTS.md` from `skills/sdw-router/references/consumer_agents_setup.md` (autoload `sdw-rules` plus router plus memory consult), and name every created or overwritten path in `--json` output.
   Done when: `.agents/skills/` is populated, consumer `AGENTS.md` exists, and `--json` names each created path and, under `--force`, each overwritten file.
4. Guard refusal and re-runs: an existing SDW project directory (including an `sdw-config init`-only scaffold) without `--force` refuses non-destructively naming the doctor/check path; with `--force` the output records the explicit overwrite semantics; a re-run without `--force` leaves user-edited `PROJECT.PRD.md` and `AGENTS.md` intact; a missing idea argument is rejected with a usage message and writes nothing.
   Done when: fixture runs show non-zero refusal with a byte-identical existing tree without `--force`, overwrite reporting with `--force`, intact user edits after a re-run, and no writes for a missing idea argument.
5. Add the guided grilling protocol to `skills/sdw-project/SKILL.md`: the host agent (not the script) asks one decision at a time, each with a recommended default, covering goal, primary users, scope in/out, stack preferences, data and integration constraints, and success criteria, following `sdw-spec` grilling discipline, and records the answers before any PRD drafting.
   Done when: the protocol text covers all six question areas with the one-decision-at-a-time default pattern, and `skills/sdw-project/scripts/sdw_project.cjs` contains no LLM or API calls and no network access.
6. Have the host agent draft root `PROJECT.PRD.md` from the recorded answers (goal, users, scope in/out, candidate capability areas, stack split into replaceable choices versus binding contracts, constraints, open questions) and present it for review; do not break down unapproved content.
   Done when: a fixture PRD at `PROJECT.PRD.md` contains all seven listed parts and the flow presents it for user review before any spec breakdown.
7. Break the approved PRD into first draft specifications through `sdw-spec` authoring and present them only as drafts traced to PRD sections; do not implement them or any application code in this feature, and leave implementation to a separate explicit `sdw-run` order.
   Done when: every presented first spec passes `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` and traces to a PRD section, and no application code or implemented spec exists in the fixture.
8. Route project-creation requests in `skills/sdw-router/SKILL.md` to `sdw-project init` (`sdw-router scan` keeps consuming the provisioned `.agents/skills/`), and document the new step, flags, refusal behavior, and PRD flow in `skills/sdw-project/SKILL.md` following the 3-Tier skill standard.
   Done when: a project-creation request reaches `sdw-router` and routes to `sdw-project init`, and the skill docs describe the flow with exact flags.
9. Verify a fresh fixture skeleton end to end: `sdw-project check` exits clean with an empty ledger and a bootstrappable constitution, `sdw-rules doctor` passes, targeted project tests pass, and this spec passes authoring validation; keep all writes inside the project root (`isInsideRoot`), atomic, standard-library-only CommonJS.
   Done when: the validation commands below pass on the fixture skeleton and on this repository, with fixture evidence for refusal, re-run idempotence, and skeleton health.

Exact files and symbols: `skills/sdw-project/scripts/sdw_project.cjs` (`parseArgs`, the new `init` dispatch, `resolveConstitutionConfig`, `isInsideRoot`, `findProjectRoot`, atomic-write helpers), `skills/sdw-project/SKILL.md` (`invocation_names`, new init step), `skills/sdw-config/scripts/sdw_config.cjs` (`init` case reused, `DEFAULT_CONFIG.constitution`), `skills/sdw-router/SKILL.md` (project-creation routing), `skills/sdw-router/references/consumer_agents_setup.md` (consumer `AGENTS.md` template), `skills/sdw-spec/scripts/validate_spec.cjs` (`validate()`), and fixture tests under `tests/sdw_project_constitution_core.test.cjs` alongside new init fixtures.

Pinned defaults the execution depends on: root `PROJECT.PRD.md` as the PRD artifact name and location (unconfirmed, maintainer-owned in Area 1); vendored copy of canonical `skills/` into `.agents/skills/`; no `git init`; schema-default constitution values with only `constitution.enabled` flipped to `true`; no `--dry-run` flag; no additional interactive confirmation prompt in the script beyond the guided conversation and `--force`.

### Prior Work Sweep

Existing surfaces reviewed: `skills/sdw-project/SKILL.md` and `scripts/sdw_project.cjs` (`update`/`bootstrap`/`check`/`reverse-specs`, constitution config resolution, atomic-write contract, no `init` subcommand), `skills/sdw-config` (`init` scaffolding, schema defaults including `constitution.enabled: false`, `--root`/`--force`/`--json` conventions), `skills/sdw-router/references/consumer_agents_setup.md` (consumer `AGENTS.md` autoload template and vendored `.agents/skills/` topology), `skills/sdw-spec` grilling/authoring and validation, and the packaging rule `skills/` → `{projectRoot}/.agents/skills/`. Related specs 00134 (reconstructable constitution) and 00135 (`reverse-specs` from constitution only) are the enriched constitution this skeleton enables from day one; neither provides a project-creation entry point.

## Acceptance Criteria

- AC1: When `sdw-project init "<idea>"` runs through the guided flow in an empty directory, the system shall create the skeleton: `.sdw/config.json`, a valid `.sdw/specs/index.specs.md`, constitution directories, populated `.agents/skills/`, consumer `AGENTS.md`, and `PROJECT.PRD.md`.
- AC2: The generated `.sdw/config.json` shall carry `constitution.enabled: true`, produced by reusing `sdw-config init` scaffolding rather than a second config writer.
- AC3: When the guided flow runs, the host agent shall ask one decision at a time, each question carrying a recommended default, covering goal, primary users, scope in/out, stack preferences, data and integration constraints, and success criteria.
- AC4: The `sdw-project init` script shall make no LLM or API calls; all questioning and prose generation stay with the host agent.
- AC5: When the grilled answers are recorded, the system shall draft `PROJECT.PRD.md` containing goal, users, scope in/out, candidate capability areas, stack choice split into replaceable choices versus binding contracts, constraints, and open questions.
- AC6: When the PRD draft exists, the system shall present it for user review and shall break down only the approved PRD content into first specifications.
- AC7: When the first specifications are proposed from the PRD, the system shall present only drafts that pass `validate_spec.cjs --mode=authoring` and trace to a PRD section.
- AC8: The system shall implement no specification and no application code during init; first specs remain drafts awaiting an explicit `sdw-run` order.
- AC9: If init runs in an existing SDW project directory without `--force`, then the system shall refuse non-destructively and shall name the doctor/check path.
- AC10: If init runs with `--force` in an existing SDW project directory, then the system shall record the explicit overwrite semantics in its output.
- AC11: When init re-runs on a scaffolded project without `--force`, the system shall leave user-edited files such as the PRD and `AGENTS.md` intact.
- AC12: The init script shall keep all writes inside the project root, with atomic writes, standard-library-only code, and no network access.
- AC13: When `sdw-project check` runs on the fresh skeleton, the system shall exit clean with an empty ledger and a bootstrappable constitution.
- AC14: When `sdw-rules doctor` runs on the fresh skeleton, the doctor shall pass.
- AC15: When a project-creation request reaches `sdw-router`, the router shall route it to `sdw-project init`.

## Invariants & Edge Cases

- Producers: the `sdw-project init` script writes the skeleton files (`.sdw/` layout via reused `sdw-config init`, `.agents/skills/` provisioning from canonical `skills/`, consumer `AGENTS.md`, constitution directories, specs registry); the host agent writes `PROJECT.PRD.md` prose and the first spec drafts through `sdw-spec` authoring; `sdw-config` remains the sole owner of config schema defaults.
- Consumers: `sdw-project check`/`bootstrap`/`update` consume the generated config, constitution directories, and specs registry; `sdw-router scan` consumes `.agents/skills/`; `sdw-spec` consumes `.sdw/specs/`; `sdw-run` consumes a first spec draft only under a separate explicit order; the user consumes the PRD and `AGENTS.md`.
- Ordering keys: grilling sequence precedes the PRD (answers recorded first), PRD approval precedes the spec breakdown, and first-spec numbering follows the `sdw-spec` autoincrement prefix scan; constitution processing order (registry order) is n/a at init because the fresh ledger holds no implemented specs.
- Legacy data: directories scaffolded by `sdw-config init` alone (no skills, no consumer `AGENTS.md`, constitution disabled) count as existing SDW projects, so init refuses there without `--force` instead of silently upgrading them; nothing is migrated.
- Multi-attempt and failure-after-success sequences: re-running init on a scaffolded project is the multi-attempt sequence and must stay idempotent, preserving user-edited PRD and `AGENTS.md` without `--force`; atomic per-file writes mean a failed run never leaves a half-written file, and a later re-run converges on the same skeleton instead of duplicating specs or registry entries. Read-only inputs (the idea argument, grilled answers) are never written back over user-edited files.

## Notes

- Imported from github as item #223; rewritten 2026-12-15 into genuine dual-layer format (plain Area 1 prose, executor brief in Area 2, EARS criteria single-sourced in Area 2), leaving the original v00 file untouched.
- The `init` script signature is `sdw-project init "<idea>" [--root <path>] [--force] [--json]`, matching the existing `sdw-config init` and `sdw-project` flag conventions; `--json` output names created paths and any refusal.
- Constitution areas seeded from the PRD's candidate capability areas stay empty/draft at init; the constitution becomes bootstrappable (`sdw-project check` clean), not pre-filled with synthesized prose.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Generating application code, hosting/deploy setup, or package installation for the user's stack | Init scaffolds SDW, not the product |
| Implementing the first specs | Implementation stays an explicit `sdw-run` order per spec afterwards |
| Multi-project/monorepo layouts beyond a note in the PRD template | One project root per init run; monorepo topology is not stated in the issue |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |


| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |
| PRD artifact name and location | Root `PROJECT.PRD.md` | The issue proposes this name and the walkthrough shows it at the project root beside `AGENTS.md`, where a new project's maintainers will find it | n |
| Skills provisioning mechanism | Copy canonical `skills/` into `.agents/skills/` (vendored) | Matches the packaging rule and the router consumer setup doc; symlinks break on clone/move and differ per OS | n |
| `git init` on a non-repository directory | Do not run `git init` | The issue lists this as an open question and scopes init to SDW scaffolding; version control setup belongs to the user | n |
| Generated constitution values | Schema defaults, with only `constitution.enabled` flipped to `true` | One opinionated deviation from the schema default is the stated feature; extra starter values are unrequested scope | n |
| Dry-run mode | No `--dry-run` flag; refusal without `--force` plus explicit `--force` overwrite reporting bounds the risk | The issue states `--force` semantics and refusal behavior but no dry-run mode, so none is invented | n |
| Permission prompts beyond `--force` | No additional interactive confirmation step in the script | The issue states refusal/`--force` as the safety contract; the guided flow already converses with the user via the host agent | n |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |
| Existing-project refusal | Init without `--force` in an existing SDW project refuses and names doctor/check | Fixture run in a scaffolded project directory |
| Fresh skeleton health | `sdw-project check` exits clean and `sdw-rules doctor` passes on the new skeleton | Fixture runs of both commands after init |
| Re-run idempotence | User-edited PRD and `AGENTS.md` survive a re-run without `--force` | Fixture run with edits, then hash comparison |

## Validation & Observation Notes

### Telemetry & Observable Signals

- `sdw-project init --json` output names each created path and, under `--force`, each overwritten file; refusals print the doctor/check pointer.
- The scaffolded tree is observable on disk: `.sdw/config.json` with `constitution.enabled: true`, valid `.sdw/specs/index.specs.md`, constitution directories, populated `.agents/skills/`, consumer `AGENTS.md`, `PROJECT.PRD.md`; `sdw-project check` and `sdw-rules doctor` exit 0 on it.

### Negative & Failing Test Scenarios

- Init in an existing SDW project without `--force`: expect non-zero refusal naming the doctor/check path, and the existing tree byte-identical afterwards.
- Re-run init without `--force` after editing the PRD and `AGENTS.md`: expect the edits intact and no duplicated registry entries.
- Init invoked without an idea argument: expect rejection with a usage message and nothing written.
- First spec draft that fails `validate_spec.cjs --mode=authoring`: expect init to surface the failure and leave the draft unimplemented rather than presenting it as ready.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00148-v01-us-223-feat-sdw-project-init-llm-guided.md`
- `node skills/sdw-project/scripts/sdw_project.cjs init "<idea>" --root <fixture-dir> --json`
- `node skills/sdw-project/scripts/sdw_project.cjs check --root <fixture-dir>`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node --test tests/sdw_project_constitution_core.test.cjs` (plus new init fixtures) and `npm test`

## Memory Reconciliation

- Consulted: 2026-12-15 (`node skills/sdw-memory/scripts/sdw_memory.cjs query "00148 sdw-project init skeleton dual-layer rewrite" --backend auto`, pinned Node v22.23.5, `NODE_TEST_CONTEXT` unset) returned 5 hints: `spec-memo:0 hints`, `memory-files:consult-skipped`, 2 constitution hints (`.sdw/specs/constitution/area-sdw-spec.md`), 2 history hints (spec 00090 sdw-project constitution work; spec 00088 run state), and 1 generic local trap (`ship-pr-needs-gh-json-checks`). The original consult for this spec returned the same hint classes. No returned hint records this gap or an init/skeleton trap.
- Fixed by this spec: n/a because no active trap records this gap; the defect is an absent capability (no project-creation entry point), not a recorded trap. The history hints confirm prior constitution work exists but say nothing about project init.
- Not fixed: the generic `ship-pr-needs-gh-json-checks` trap remains active on the local traps backend and is retired, if at all, by its own fix work; it does not describe this specification's gap.
```
