# Area — sdw-spec
<!-- sdw-constitution:managed area:sdw-spec -->
<!-- sdw-constitution:agent-state area:sdw-spec -->
<!-- synthesized-through: 586 -->
## Current state

`sdw-spec` owns the specification lifecycle end to end: bootstrapping and synchronizing the registry (`index.specs.md`), creating local drafts and remote SCM issues, importing tracker items, running authoring validation, guiding optional grilling interviews, managing status transitions, repairing drift, and archiving completed work.

Authoring uses one canonical format: a full title as the first H1, plain human prose directly below it covering goal and scope, and a single `## Implementation Plan` agent area holding ordered steps with `Done when:` gates, exact files and symbols, EARS acceptance criteria, invariants and edge cases, negative scenarios, and validation commands. Deterministic scripts handle only prefix allocation, scaffolding, tracker fetch, validation, and registry plumbing; the configured `refine` model authors acceptance criteria from the verbatim Acceptance sketch, and only a passing authoring validation earns `PASS` in the registry.

Across neighboring areas, `sdw-spec` sits upstream of execution: `sdw-router` dispatches authoring, bugfix-type selection, and grilling intents here; `sdw-memory` supplies constitution and history hints before drafts are finalized and forgets traps backed by passing delivery evidence during `sdw-run` Step 8; `sdw-run` consumes `## Implementation Plan` as the primary execution brief; `sdw-ship-pr` reads persisted frontmatter coordinates for closing references; and `sdw-project` reads frontmatter metadata and the registry ledger to maintain the Product Constitution. Completed specs keep their validation commands aligned with the delivered nested test suites so stale conformance paths do not remain.

## Architecture & stack

- **Binding observable contracts:** the `sdw-spec` and `validate_spec.cjs` CLI surfaces and flags, YAML frontmatter keys, authoring status transitions, canonical title-led format, `index.specs.md` nine-column escaped-pipe schema, EARS and risk-traceability validation rules, and exit codes must remain observable across rebuilds.
- Current stack choice: Node.js >=22.20.0 (replaceable); implemented using CommonJS `.cjs` modules and standard-library APIs.

## Business rules

- `validate_spec.cjs` is the single format authority; `new` and `import` prepare drafts at `status: draft` and validation `FAIL`, and only passing authoring validation earns `PASS` in `index.specs.md`.
- Authoring, validating, registering, grilling, or archiving a specification never authorizes implementation; only a separate explicit `sdw-run` order does.
- `new` and `import` allocate the next 5-digit sequential prefix via exclusive file creation, retrying on collision and removing partial reservations on write failure so concurrent calls never overwrite an existing file.
- `import` refuses with a non-zero exit (writing no file, row, or prefix) when `.sdw/state/*.state.json` records a completed or unmerged delivery for the same tracker item; failed or abandoned states without delivery evidence do not block.
- Tracker import is preparation-only: source checklist items stay verbatim in the Acceptance sketch (including `-eed` base verbs, unlisted heads, and bare negations), with exactly one `## Invariants & Edge Cases` section; no fabricated acceptance criteria are synthesized by scripts.
- Header `status:` tracks authoring state (`draft` -> `awaiting-approval` -> `ready-to-implement` -> `implemented`, with `abandoned` reachable from any state and revivable to `draft`), while the registry `Status` column tracks lifecycle state (`pending`, `completed`, `archived`); `sync` never rewrites specification headers or bodies.
- `archive` refuses specifications not marked `completed` unless `--force` is supplied; `sdw-run` refuses `archived` specifications unless explicitly overridden.
- `issue create` refuses malformed bodies, invalid priorities (closed levels: `low`, `mid`, `high`, `urgent`), or disabled/unsupported providers before any remote call and writes nothing local.
- Risk traceability fails closed at authoring time: labeled negative-scenario and invariant bullets on tracker specifications must cite an existing acceptance-criterion id or carry a waiver (`negative-unmapped` / `invariant-unmapped`).
- Every new specification ends with `## Memory Reconciliation` (Consulted, Fixed by this spec, Not fixed); traps are forgotten at Step 8 only with passing run evidence, never on topic similarity alone.
- Revision updates keep prior files on disk and point the registry at the latest revision.

## Features / behavior

- **Registry management:** `init` bootstraps `index.specs.md` (preserving existing rows unless `--force`), `list` shows slug, type, lifecycle status, and validation health (filterable with `--status`), and `sync` reconciles on-disk files with run state (supporting `--dry-run`, flagging missing files without deleting audit rows, and round-tripping titles containing `|` via escaped pipes).
- **Local and remote authoring:** `new <text>` creates a canonical draft defaulting to `--type feature` (also accepting `bugfix` or `task`), while `issue create` derives the remote title from an explicit title, then the body H1, then `SCM issue`, creating only the remote issue.
- **Tracker import:** `import` fetches GitHub issues or Azure DevOps work items through the shared SCM contract, persists provider coordinates and optional valid priority, and lifts optional retro `invariantsTouched`/`knownConsumers` hints verbatim from `--candidate`, repeated flags, or the fetched item into `## Invariants & Edge Cases` (untouched scaffold prompts trigger `invariants-scaffold` until filled or marked `n/a because <reason>`).
- **Grilling brief:** `grill <spec>` (alias `refine`) emits a read-only session brief for `draft` or `awaiting-approval` specs to drive round-based interviewing; settling the frontier with passing validation moves `draft` to `awaiting-approval`, never to `ready-to-implement`.
- **Drift repair (`update`):** read-only by default, compares tracked working-tree, index, and untracked non-ignored changes against `--from` (default `HEAD`), excludes `.git/`, `.sdw/state/`, `.sdw/sandbox/`, and `.sdw/worktrees/`, matches only paths already named in the target specification, and inserts proposed text under `## Notes` only with `--apply`.
- **Validation:** checks YAML frontmatter, status values, optional `sourceIssue`/`sourceRepo` shapes, single canonical sections, EARS syntax, risk traceability, and `## Memory Reconciliation`.

## Data & state

- Reads and writes `{specsDir}/NNNNN-{slug}.md` and `{specsDir}/index.specs.md`; `validate` and default `update` are read-only.
- Persists frontmatter fields including `id`, `source`, `type` (`feature`, `bugfix`, `task`), `status`, `priority` (`urgent`, `high`, `mid`, `low`), `sourceIssue`, `sourceRepo`, `sourceOrg`, `sourceProject`, and `sourceUrl`.
- Reads `.sdw/state/*.state.json` during `sync` and duplicate-import checks.

## Configuration

- Uses `{specsDir}` resolved from `.sdw/config.json` and `scmProvider` for `import` and `issue create`.
- Uses `llmConfig.refine` to dispatch acceptance-criteria authoring after `new` or `import` preparation.

## Interfaces

- `node skills/sdw-spec/scripts/sdw_spec.cjs init [--force]`
- `node skills/sdw-spec/scripts/sdw_spec.cjs list [--status <status>]`
- `node skills/sdw-spec/scripts/sdw_spec.cjs new "<text>" [--type bugfix|feature|task]`
- `node skills/sdw-spec/scripts/sdw_spec.cjs issue create [--input <structured.json>] [--body-file <body.md>] [--provider <github|ado>] [--root <dir>] [--json]`
- `node skills/sdw-spec/scripts/sdw_spec.cjs import [--provider <github|azure-devops>] [--id <id>] [--candidate <path>] [--invariants-touched <hint>]... [--known-consumers <hint>]...`
- `node skills/sdw-spec/scripts/sdw_spec.cjs sync [--dry-run]`
- `node skills/sdw-spec/scripts/sdw_spec.cjs validate <specPath> --mode=authoring`
- `node skills/sdw-spec/scripts/sdw_spec.cjs status <slug> <status> [--force]`
- `node skills/sdw-spec/scripts/sdw_spec.cjs grill <spec>`
- `node skills/sdw-spec/scripts/sdw_spec.cjs archive <slug> [--force]`
- `node skills/sdw-spec/scripts/sdw_spec.cjs update --slug <slug> [--from <commit>] [--apply] [--root <path>] [--json]`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Constraints

- Node.js >=22.20.0 with CommonJS `.cjs` modules and standard-library APIs only.
- Zero runtime npm dependencies and portable paths inside the project root.
- Authoring validation stays deterministic and never mutates specification files; existing frozen specifications remain readable without forced batch rewrites.

## Vocabulary

- **Canonical specification**: a single file opening with its full title H1, human prose directly below, and one `## Implementation Plan` agent area.
- **Registry**: `index.specs.md`, the escaped-pipe table tracking lifecycle status and validation health.
- **Acceptance sketch**: verbatim source checklist preserved during preparation before `refine` authoring.
- **Memory Reconciliation**: closing specification section tracking consulted traps, traps fixed by the spec, and traps left active.

<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00002 | SDW Spec Management Skill |
| 00038 | SDW Spec Drift Repair |
| 00077 | Bugfix Specification Type and Router Intent Support |
| 00082 | sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) |
| 00131 | sdw-spec import: synthesized acceptance criteria are malformed EARS from checklist text |
| 00139 | fix(sdw-spec import): stop duplicating body AC section and fix closed-lexicon noun classification |
| 00141 | feat(sdw-spec, sdw-run, sdw-memory): every spec ends with memory reconciliation; forget traps fixed by the spec |
| 00149 | feat(sdw-spec, sdw-run, sdw-project): two-area spec, human prose on top and executor-grade agent instructions below, with enhanced constitution detailing |
| 00181 | fix(sdw-spec): emit the Invariants & Edge Cases scaffold exactly once on import |
| 00185 | fix(sdw-spec): issue create derives the remote title from the body H1 |
| 00195 | fix(sdw-spec generator): generated specs must be right at generation, not fail validation later |
| 00211 | fix(sdw-spec): refuse duplicate imports from unmerged deliveries and allocate prefixes atomically |
| 00217 | enhance(sdw-spec): collision-free spec prefixes for concurrent SCM imports across developers |
| 00459 | Add optional four-level verification priority across sdw-spec, issue import, and verification skills |
| 00160 | feat(sdw-spec,sdw-router): write SCM issues in spec format; default to issue during active runs |
| 00490 | Sync area-sdw-spec constitution marker after 00459 fold reintroduces drift |
| 00586 | fix(sdw-spec): remove stale conformance validation command from spec 00580 |
| 00588 | fix(sdw-spec): remove stale conformance validation command from spec 00581 |
| 00597 | fix(sdw-spec): reduce false positives in validate_spec.cjs area-conflict heuristic |
<!-- /sdw-constitution:managed -->
