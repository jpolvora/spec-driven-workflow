---
id: "223"
slug: 00148-us-223-feat-sdw-project-init-llm-guided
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

## Description

Add an `sdw-project init` feature: from a one-line project idea in a new directory, an LLM-guided flow asks step-by-step questions about the project, then generates the complete SDW skeleton (configuration, skills, consumer `AGENTS.md`, `.sdw/` workspace with specs registry, constitution enabled), plus an initial PROJECT.PRD drafted from the grilled answers, ready to break into the first specifications. Init implements nothing: the first specs stay drafts for approval, and implementation remains an explicit `sdw-run` order per `sdw-rules`.

Example walkthrough:

```bash
mkdir my-stock-app && cd my-stock-app
sdw-project init "I want to create a web application that has a dashboard to manage stock of my products"
# LLM: asks about users, stack, scope in/out, constraints... (one decision at a time, with defaults)
# LLM: writes PROJECT.PRD (goal, areas, stack choice, constraints, open questions)
# deterministic scaffolding lands: .sdw/config.json (constitution.enabled: true),
# .sdw/specs/ + registry, .agents/skills/, AGENTS.md, constitution dirs
# LLM: proposes the first draft specs broken down from the PRD for approval
# (nothing is implemented; the user runs sdw-run on the first spec when ready)
```

## Evidence

- `sdw-config init` already scaffolds `.sdw/`, `.sdw/specs/`, `config.json` (every schema-defaulted key), and `directory-structure.md` deterministically (`skills/sdw-config/scripts/sdw_config.cjs`, `references/config_spec.md`), but it only writes configuration: no skills provisioning, no consumer `AGENTS.md`, no project idea/PRD, and `constitution.enabled` defaults to `false` in the schema.
- `sdw-project` today has only `update | bootstrap | check | reverse-specs` (constitution maintenance over implemented specs, `skills/sdw-project/SKILL.md`). There is no project-creation entry point.
- Consumer wiring exists in pieces: skills packaging installs `skills/` → `{projectRoot}/.agents/skills/`; `sdw-router` documents consumer `AGENTS.md` autoload setup (`skills/sdw-router/references/consumer_agents_setup.md`); `sdw-spec` owns grilling/authoring and spec scaffolding/validation. Nothing sequences them into "new project from an idea".
- The constitution synthesis contract already proves the split this feature needs: deterministic script writes plus host-LLM prose synthesis guided by the skill, with no LLM/API calls from scripts (`sdw-project` atomic writes, standard library only).

## Impact

Starting a new project with SDW today means hand-sequencing `sdw-config init`, skills installation, consumer `AGENTS.md` wiring, constitution enablement, and initial spec authoring, with no PRD step connecting the project idea to the first specs. Each new project re-derives that sequence and commonly skips the constitution.

## Proposed fix

1. **Deterministic anchor (script):** `sdw-project init "<idea>" [--root <path>] [--force] [--json]` in `skills/sdw-project/scripts/sdw_project.cjs`, routed by `sdw-router`. The script owns all file scaffolding and refuses unsafe states (existing SDW project without `--force` → pointer to `sdw-doctor`/`check`; writes stay inside the project root, atomic, stdlib-only). Reuse `sdw-config init` for `.sdw/` plus config instead of a second config writer; set `constitution.enabled: true` in the generated config.
2. **LLM-guided grilling (skill protocol):** before/while scaffolding, the host agent asks step-by-step questions (goal and primary users, scope in/out, platform/stack preferences, data and integration constraints, success criteria), one decision at a time, each with a recommended default the user can accept or override (existing `sdw-spec` grilling discipline). No script-side LLM calls; recorded answers feed the PRD.
3. **PROJECT.PRD draft:** generated at the project root (proposed name `PROJECT.PRD.md`; settle during authoring) from the grilled answers: goal, users, scope in/out, candidate capability areas (future constitution areas), stack choice marked replaceable vs binding contracts, constraints, and open questions. The user reviews/edits the draft; init implements nothing from it.
4. **Skeleton provisioning:** `.agents/skills/` populated from the canonical `skills/` source, consumer `AGENTS.md` written from the router consumer template (autoload `sdw-rules` plus router plus memory consult), `.sdw/` layout (`specs/` with an empty valid `index.specs.md`, constitution `file`/`areasDir` per config), `.gitignore`-friendly state dirs. Idempotent re-runs: existing user edits (PRD, `AGENTS.md`) are never silently overwritten without `--force`.
5. **First specs from the PRD:** break the approved PRD into an initial set of draft specifications via `sdw-spec` authoring (EARS criteria, invariants, validation PASS), presented for maintainer approval. Init stops there; implementation stays an explicit `sdw-run` order per `sdw-rules`.

### Design Intent

One project-creation entry point that sequences the existing deterministic scaffolding (`sdw-config init`, skills packaging, `sdw-spec` authoring) behind an LLM-guided grilling step, keeping the established split: the script owns every file write, the host agent owns questions and prose (PRD, first spec drafts), and nothing is implemented without a separate explicit order.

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

- Imported from github as item #223; rewritten to the current spec standard (EARS criteria, filled invariants, final Memory Reconciliation section).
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

## Memory Reconciliation

- Consulted: 2026-12-15 (`sdw-memory query "00148 sdw-project init skeleton bootstrap constitution PROJECT.PRD" --backend auto`, exit 0, 5 hints): `spec-memo:0 hints`, `memory-files:consult-skipped`, 2 constitution hints (`.sdw/specs/constitution/area-general.md`, Product Constitution - general), 2 history hints (run state/evidence of spec 00090, sdw-project constitution work), and 1 generic local trap (`ship-pr-needs-gh-json-checks`). No returned hint records this gap or an init/skeleton trap.
- Fixed by this spec: n/a because no active trap records this gap; the defect is an absent capability (no project-creation entry point), not a recorded trap. The 00090 history hints confirm prior constitution work exists but say nothing about project init.
- Not fixed: the generic `ship-pr-needs-gh-json-checks` trap remains active on the local traps backend and is retired, if at all, by its own fix work; it does not describe this specification's gap.
