---
id: "00003"
slug: "00003-sdw-spec"
title: "sdw-spec reverse specification"
source: "local"
status: "draft"
specDate: "2026-12-18"
type: "feature"
---
# sdw-spec reverse specification

`sdw-spec` owns the specification lifecycle: authoring, validation, registry
synchronization, status transitions, import, archival, and drift repair.

- `init` bootstraps `{specsDir}/`; `list` shows registered specifications
with statuses and validation health; `sync` reconciles the registry against on-disk
specification files and orchestrator run state.
- `new <text>` synthesizes a canonical specification with an autoincremented prefix and
a `draft` header; the type defaults to `feature` and accepts `bugfix` or `task` within
the same lifecycle and registry.
- `validate` enforces YAML frontmatter, section hierarchy, and EARS acceptance-criteria
syntax; `status` moves a specification through the defined transitions and `archive`
transitions completed specifications to `archived`.
- `import` brings remote tracker items from GitHub issues or Azure DevOps work items
into local specifications through the unified SCM provider contract.
- The `update` drift-repair path compares working-tree, index, and untracked changes
against a base commit, restricts attention to files already named by the target
specification, and shows a proposed Notes insertion and revision line.
- Drift repair is read-only by default and writes the proposed insertion only with
explicit `--apply`; related but unreferenced files stay visible as unmatched instead
of being assigned to the wrong specification.
- Registry rows round-trip titles containing `|` intact: the writer escapes pipes and
the reader honors escaped pipes, so the nine-column row survives repeated `sync` and
`status` rewrites.
- Completed runs are marked `completed` and active runs `pending` in the registry,
keeping the index, specification headers, and run state in one consistent status
picture.
- Tracker import is preparation-only (fetch, template, verbatim checklist in the
Acceptance sketch, index); the configured `refine` model authors acceptance
criteria under skill instructions, never deterministic script synthesis (00131).
- Import and scaffolding emit exactly one `## Invariants & Edge Cases` section, so
generated specifications pass authoring validation without a duplicate-heading
cleanup (00181).
- `issue create --body-file` derives the remote issue title from the body H1 when no
explicit title is given (explicit title, then body H1, then the `SCM issue`
fallback), so tracker titles and later import slugs carry the real subject with no
manual repair (00185).

Goal: `sdw-spec` owns the specification lifecycle: authoring, validation, registry

Why: The Product Constitution records the current behavior of sdw-spec.

User-visible change: `sdw-spec` owns the specification lifecycle: authoring, validation, registry

Scope: Current-state behavior recorded in the Product Constitution for sdw-spec.

Out of scope: Superseded behavior, history, and implementation details not recorded in the Product Constitution.

Human-owned decisions: The Product Constitution for sdw-spec is the current-state source of truth.

## Implementation Plan

Provenance: experimentally generated from the Product Constitution.

### Design Intent

Establish a self-contained current-state specification for sdw-spec that a builder can use without the original material.

### Steps

1. Preserve the current-state behavior recorded in this specification as the acceptance target for a builder.
   Done when: the delivered behavior matches the current-state description and acceptance criteria.
2. Have a builder produce the recorded behavior as a separate deliverable, keeping this specification's acceptance criteria satisfied.
   Done when: the acceptance criteria and negative scenarios pass.
3. Keep the generated specification authoring-valid through validation.
   Done when: `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` reports PASS.

Exact files and symbols:
- `skills/sdw-spec/scripts/validate_spec.cjs`

### Requirements

- `init`: Bootstraps `{specsDir}/` with standard tables and status definitions (`pending`, `completed`, `archived`).
- `list`: Displays registered specifications with statuses and validation health.
- `new`: Ingests free-text requirements and synthesizes well-formatted canonical specifications with autoincremented numerical prefixes (`001`, `002`,..., `00N`).
- `import`: Imports remote tracker items from GitHub issues or Azure DevOps work items using a unified SCM provider contract and reformulates them into local canonical specifications.
- `sync`: Reconciles `` against on-disk specification files and orchestrator run state files in `.sdw/state/`, updating statuses and discovering untracked specifications.
- `validate`: Enforces authoring-mode validation against YAML frontmatter, section hierarchy, and EARS syntax rules.
- `archive`: Transitions completed specifications to `archived` in ``.

### Acceptance criteria

- The system shall maintain a centralized specification index at `{specsDir}/` tracking specification metadata and statuses.
- The system shall automatically assign an incremental 3-digit numerical prefix (`NNN`) to every newly created or imported specification based on the highest existing prefix in `{specsDir}`.
- When the `init` subcommand is executed, the system shall bootstrap `{specsDir}/` with standard headers, status definitions, and detected existing specifications.
- If `{specsDir}/` already exists on disk, then the system shall preserve existing records unless the `--force` flag is provided.
- When the `list` subcommand is executed, the system shall display all specifications with their slug, title, status (`pending`, `completed`, `archived`), and validation health.
- Where a status filter is passed to the `list` subcommand via `--status`, the system shall restrict the output to specifications matching the requested status.
- When the `archive` subcommand is executed for a completed specification, the system shall update its status to `archived` in `` with an archival timestamp.
- If the `archive` subcommand targets a specification not currently marked `completed`, then the system shall reject the operation unless the `--force` flag is provided.
- When the `validate` subcommand is executed, the system shall verify YAML frontmatter, required section hierarchy, EARS pattern conformance for all acceptance criteria, and authoring closure tables.
- If any acceptance criterion in a validated specification violates EARS syntax, then the system shall report the offending criterion identifier and exit with a non-zero code.
- When the `new` subcommand is executed with free-text input, the system shall reformulate the input into a canonical specification conforming to all required sections and EARS patterns.
- Where untracked specification files exist in `{specsDir}`, the `sync` subcommand shall register them in `` with status `pending`.
- The system shall define a unified SCM provider contract enforcing identical fetch and query operations across GitHub and Azure DevOps integrations.
- When the `import` subcommand is executed with a valid provider and item identifier, the system shall retrieve the remote work item using the SCM client contract.
- When a remote work item is retrieved via the `import` subcommand, the system shall transform it into a canonical specification with the appropriate source attribute, autoincremented prefix, and EARS acceptance criteria.
- If the requested remote work item cannot be retrieved by the SCM provider, then the system shall report an actionable error and halt without creating a partial specification.
- If an imported work item already has an existing specification in `{specsDir}`, then the system shall reject overwriting the existing specification unless the `--force` flag is provided.
- When the `sync` subcommand is executed, the system shall reconcile `{specsDir}/` against specification files on disk and orchestrator run state files.
- When a specification has completed orchestrator execution state or delivery commit evidence, the `sync` subcommand shall update the specification status to `completed` in ``.
- Where a dry-run flag is provided to the `sync` subcommand via `--dry-run`, the system shall preview all proposed status transitions without modifying ``.
- If a specification listed in `` is not found on disk, then the `sync` subcommand shall flag the entry as missing without deleting historical audit rows.
- When `sdw-orch` initiates execution for a specification, the system shall update or verify the specification status as `pending` in ``.
- When `sdw-orch` completes pull request preparation and delivery, the system shall mark the specification status as `completed` in ``.
- While a specification is marked `archived` in ``, the system shall prevent `sdw-orch` execution unless an override flag is explicitly provided.
- The system shall provide the `sdw-spec update --slug <slug> [--from <commit>] [--apply] [--root <path>] [--json]` subcommand.
- The system shall compare tracked working-tree and index changes against `--from` when supplied, otherwise against `HEAD`.
- The system shall include untracked non-ignored files in the changed set.
- The system shall exclude `.git/`, `.sdw/state/`, `.sdw/sandbox/`, and `.sdw/worktrees/` from drift detection.
- The system shall treat a changed file as in scope only when its project-relative path appears in the target specification.
- When `--apply` is omitted, the system shall print matched files, unmatched files, proposed insertion text, and one revision-history line without modifying files.
- When `--apply` is supplied, the system shall insert only the reported text under `## Notes` and preserve all other specification bytes.
- If `--from` does not resolve to a commit, then the system shall exit `1` naming the unresolved reference.
- If the slug has no specification file, then the system shall exit `1` naming the slug.
- If no changed file appears in the target specification, then the system shall exit `0` with `No specification drift found` and create no file.
- The system shall leave the specification header, lifecycle status, and registry row unchanged during drift repair.
- The system shall support an optional --type argument in sdw-spec new with allowed values bugfix, feature, and task, defaulting to feature when omitted.
- The system shall record the resolved type in the YAML frontmatter of synthesized specifications.
- The system shall allow frontmatter type to be omitted in legacy and default specifications without emitting validation errors.
- If an unrecognized type value is provided, then the system shall reject the specification with an actionable error.
- When sdw-router route evaluates a prompt asking to create a specification to fix a bug, the system shall classify the target as sdw-spec with type bugfix.
- If a prompt requests specification authoring without mentioning a bug fix, then the system shall route to sdw-spec with default feature type.
- When sdw-spec list is executed, the system shall display the specification type for registered specifications.
- The system shall update specification and router documentation to document the bugfix type option and router intent mapping.
- The system shall provide automated unit tests verifying type argument parsing, frontmatter output, router bugfix classification, and validation compatibility.
- The system shall deliver requirements for remote work item #100: sdw-spec: round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes)
- When sdw-spec import or new prepares a specification, the system shall preserve each source checklist item verbatim in the Acceptance sketch section.
- When a host agent executes the sdw-spec import or new skill step, the system shall dispatch acceptance-criteria authoring to the configured refine model.
- When refine authoring completes for a prepared specification, the system shall pass authoring validation before the registry records a PASS validation status.
- When refine authoring is unavailable, the system shall preserve the source checklist verbatim and leave fabricated acceptance criteria absent from the prepared specification.
- Producers: deterministic preparation in `skills/sdw-spec/scripts/spec_creator.cjs` (fetch, template, frontmatter, index plumbing) and content authoring by the `llmConfig.refine` model dispatched under `sdw-spec` skill instructions. This spec changes the preparation output and the skill instructions; it adds no synthesis heuristics.
- Known consumers (retro hint): validate_spec.cjs EARS patterns
- Ordering keys: acceptance criteria keep checklist order; no timestamp, mtime, or sequence-field selection changes.
- Legacy data: previously imported specs (00127, ) are unaffected; the preparation change is forward-only for new imports and new specifications.
- Multi-attempt and failure-after-success sequences: rewriting a legacy spec on request creates a new revision and leaves the original untouched unless in-place overwrite was explicitly asked, so a failed or repeated rewrite never destroys the prior format; partial or malformed area markers fail closed rather than falling back silently; folding a dual-layer spec over a legacy one (or the reverse) supersedes by newest implemented spec, with superseded wording rewritten out and history kept only in the ledger.
- Invariants touched (retro hint): Imported acceptance criteria are LLM-authored to the EARS standard and pass authoring validation before the registry records PASS; unvalidated drafts preserve the source checklist verbatim with no fabricated ACs.
- Known consumers (retro hint): sdw_spec.cjs import and new synthesis paths
- When import prepares a specification from an issue whose body contains an acceptance criteria section, the prepared file shall contain that list in exactly one canonical location.
- When a checklist item begins with an `-eed` base verb such as proceed or succeed, the system shall preserve the item verbatim in the Acceptance sketch and shall emit no ensure-wrapped criterion from it.
- If a checklist response head is unlisted or unknown, then the system shall treat it as unknown scaffold content and shall not present absence from a verb lexicon as noun-phrase proof.
- If a checklist item is a bare negation such as `Not applicable`, then the system shall never splice the item into a `shall` sentence.
- When refine authoring completes for an imported specification, the file shall pass authoring validation without a human removing a duplicate acceptance block.
- When the import regression tests run, the tests shall cover the duplicate body section, `-eed` base verbs, an unlisted response head, and bare negation.
- Producers: `spec_creator.cjs` preparation (tracker fetch, template, sketch) and the refine authoring model (canonical EARS criteria) are the only writers of imported files.
- Consumers: `validate_spec.cjs` authoring mode, `sdw-spec sync` registry PASS recording, and reviewers reading the draft.
- Ordering keys: sketch items keep tracker-body source order (00131 contract); section recognition decides canonical placement before sketch extraction.
- Legacy data: previously imported specs (for example 00131 and 00134) are unaffected; the de-duplication is forward-only for new preparations.
- When `sdw-spec new` or `sdw-spec import` scaffolds a specification, the final section shall be `## Memory Reconciliation` with Consulted, Fixed by this spec, and Not fixed parts.
- Draft without the Memory Reconciliation section: expect authoring validation failure.
- When `sdw-memory forget` runs with a slug, the wrapper shall remove or archive the record on each enabled backend, shall soft-archive vault records without purge, and shall report forgotten versus skipped.
- If every memory backend is disabled or noop, then the system shall record skipped for `sdw-memory forget` and shall exit 0 without blocking the caller.
- When a delivered run fixes a listed trap with run evidence, the system shall record the trap as forgotten in Step 8 `memoryReconciliation` and later queries shall not return the trap.
- Memory backend error during Step 8: expect delivery success with the failure recorded, outcome unchanged.
- The system shall forget no trap on topic similarity alone, because forgetting requires passing criterion or test evidence from the delivering run.
- Producers: spec authors declare trap intent in the Memory Reconciliation section; `sdw-run` Step 8 produces forget decisions; `sdw-memory` backends (`traps`, `files`, `ws-memo`) execute removal or soft-archive per backend semantics.
- Consumers: `validate_spec.cjs` authoring gates, `sdw-memory query` readers (retired traps stop appearing), delivery reports, and `sdw-batch` summaries by delegation inheritance.
- Ordering keys: reconciliation runs at Step 8 after delivery evidence exists; candidate derivation for pre-rule specs uses the same query surface, ordered by the section's declared order.
- Legacy data: pre-rule specifications are frozen authoring history and stay valid; their traps reconcile at delivery by query-derived candidates, not by retroactive rewrite.
- Multi-attempt and failure-after-success sequences: a failed backend forget is recorded and retried only on a later run or manual invocation; a trap forgotten without evidence is a defect, guarded by AC7 tests.
- Frozen implemented spec without the section: expect validation to still pass.
- Trap listed but lacking run evidence: expect the trap to stay active.
- When a specification is newly drafted, imported, written, or updated in dual-layer format, the system shall place Area 1 at the top and Area 2 below it under pinned area headings in one file.
- The system shall keep Area 1 as plain human prose covering goal, why, user-visible change, scope, out of scope, and human-owned decisions without a duplicated normative EARS list.
- The system shall include in Area 2 ordered steps with `Done when:` gates, exact files and symbols, EARS acceptance criteria, invariants and edge cases, negative scenarios, and exact validation commands.
- The system shall keep normative acceptance criteria single-sourced in Area 2, shall treat Area 2 as normative on conflict, and shall surface an Area 1 and Area 2 conflict as a specification defect.
- If a dual-layer specification is missing an area, has its areas out of order, or has an area empty of required content, then the validator shall fail closed in authoring mode.
- While a legacy single-layer specification carries no area markers, the system shall validate it exactly as today in every mode, and partial or malformed area markers shall fail closed instead of being silently misread.
- When a dual-layer specification is updated or improved, the system shall rewrite the drifted area and leave the other area consistent, and on explicit user request shall rewrite a legacy specification into dual-layer format as a new revision leaving the original untouched.
- When `sdw-run` consumes a specification, the system shall treat Area 2 as the primary execution brief with Area 1 as goal and context for dual-layer specs and shall read legacy sections as today for single-layer specs, with judge and reviewer fencing unchanged and no new pipeline step.
- When `sdw-project` folds an implemented dual-layer specification, the system shall detail Current state and business-rule and feature detail from Area 1 and the reconstructive sections from Area 2 once, with no duplicated folded entries and no references to original spec files.
- When `sdw-project check` runs over a dual-layer or mixed-format registry, the system shall report no spurious missing-section warnings for dual-layer detail, shall supersede by newest implemented specification across formats, and shall keep one Delivered features row per specification.
- When `reverse-specs` generates specifications from a constitution folded from dual-layer specs, the system shall carry the richer folded detail into its output under the existing experiment fence.
- The system shall keep every existing single-layer specification valid without forced migration, batch rewrite, or retroactive invalidation.
- When `sdw-spec new` or `import` scaffolds a specification, the system shall create both areas under the pinned headings ready for refine authoring.
- Producers: `sdw-spec` flows (`spec_creator.cjs` scaffolds, refine-role authoring subagent, update/improve on explicit request) produce dual-layer specs; `sdw-run` produces dispatch prompts consuming them; `sdw-project` produces the constitution bundle and `reverse-specs` output. Legacy single-layer specs on disk were produced before this change and remain valid inputs.
- Consumers: the human reviewer reads Area 1; the executor implementer reads Area 2 as primary brief; `validate_spec.cjs` detects format by pinned headings; `sdw-run` derivation, dispatch, judging, and review consume both formats; `sdw-project` fold, `check`, and `reverse-specs` consume Area 1 and Area 2 for their respective layers.
- Ordering keys: area order in the file (Area 1 before Area 2) is the format-detection key; constitution supersession follows registry and ledger order with the newest implemented specification winning current state across formats; revisions follow the `vNN` convention with the latest revision in the registry.
- Legacy data: pre-change single-layer specifications and constitutions folded from them (structured bullets plus summary-lead fallback) stay readable and validate exactly as today; a mixed legacy and dual-layer registry folds, bootstraps, updates, and checks cleanly with history kept in the ledger and Delivered features rows.

### Architecture & stack

- Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

### Business rules

- `validate_spec.cjs` is the single format authority: title-led H1, human prose, and exact `## Implementation Plan`; no legacy fallback. `` records lifecycle status and validation health; `sync` never rewrites spec headers or bodies. `new`/`import` prepare drafts at validation `FAIL`; only authoring validation earns `PASS`. Revision updates keep prior files on disk and point the registry at the latest revision.

### Features / behavior

- Provides specification lifecycle commands for init, list, new, import, issue create, sync, validate, status, archive, and update. Renders and validates the canonical title-led specification format and SCM issue bodies. Tracks lifecycle status transitions and registry health without mutating archival history.

### Data & state

- Reads and writes `.sdw/specs/NNNNN-*.md` and ``; revision files keep originals on disk; validation is read-only and sync updates only the registry.

### Configuration

- Producers: deterministic preparation in `skills/sdw-spec/scripts/spec_creator.cjs` (fetch, template, frontmatter, index plumbing) and content authoring by the `llmConfig.refine` model dispatched under `sdw-spec` skill instructions. This spec changes the preparation output and the skill instructions; it adds no synthesis heuristics.

### Interfaces

- `node skills/sdw-spec/scripts/sdw_spec.cjs <init|list|new|import|issue create|sync|validate|status|archive|update>...` `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

### Constraints

- Node.js >=22.20.0 <23 standard library only with zero runtime npm dependencies. Frontmatter keys and EARS acceptance criteria remain stable across lifecycle operations.

### Vocabulary

- **Canonical specification**: title-led H1, human prose, and one `## Implementation Plan` area.
- **Registry**: `` tracking specification lifecycle and validation health.
- **Acceptance sketch**: verbatim source checklist prepared before refine authoring.

### Acceptance Criteria

- AC1: The sdw-spec system shall `init`: Bootstraps `{specsDir}/` with standard tables and status definitions (`pending`, `completed`, `archived`).
- AC2: The sdw-spec system shall `list`: Displays registered specifications with statuses and validation health.
- AC3: The sdw-spec system shall `new`: Ingests free-text requirements and synthesizes well-formatted canonical specifications with autoincremented numerical prefixes (`001`, `002`,..., `00N`).
- AC4: The sdw-spec system shall `import`: Imports remote tracker items from GitHub issues or Azure DevOps work items using a unified SCM provider contract and reformulates them into local canonical specifications.
- AC5: The sdw-spec system shall `sync`: Reconciles `` against on-disk specification files and orchestrator run state files in `.sdw/state/`, updating statuses and discovering untracked specifications.
- AC6: The sdw-spec system shall `validate`: Enforces authoring-mode validation against YAML frontmatter, section hierarchy, and EARS syntax rules.
- AC7: The sdw-spec system shall `archive`: Transitions completed specifications to `archived` in ``.
- AC8: The system shall maintain a centralized specification index at `{specsDir}/` tracking specification metadata and statuses.
- AC9: The system shall automatically assign an incremental 3-digit numerical prefix (`NNN`) to every newly created or imported specification based on the highest existing prefix in `{specsDir}`.
- AC10: When the `init` subcommand is executed, the system shall bootstrap `{specsDir}/` with standard headers, status definitions, and detected existing specifications.
- AC11: If `{specsDir}/` already exists on disk, then the system shall preserve existing records unless the `--force` flag is provided.
- AC12: When the `list` subcommand is executed, the system shall display all specifications with their slug, title, status (`pending`, `completed`, `archived`), and validation health.
- AC13: Where a status filter is passed to the `list` subcommand via `--status`, the system shall restrict the output to specifications matching the requested status.
- AC14: When the `archive` subcommand is executed for a completed specification, the system shall update its status to `archived` in `` with an archival timestamp.
- AC15: If the `archive` subcommand targets a specification not currently marked `completed`, then the system shall reject the operation unless the `--force` flag is provided.
- AC16: When the `validate` subcommand is executed, the system shall verify YAML frontmatter, required section hierarchy, EARS pattern conformance for all acceptance criteria, and authoring closure tables.
- AC17: If any acceptance criterion in a validated specification violates EARS syntax, then the system shall report the offending criterion identifier and exit with a non-zero code.
- AC18: When the `new` subcommand is executed with free-text input, the system shall reformulate the input into a canonical specification conforming to all required sections and EARS patterns.
- AC19: Where untracked specification files exist in `{specsDir}`, the `sync` subcommand shall register them in `` with status `pending`.
- AC20: The system shall define a unified SCM provider contract enforcing identical fetch and query operations across GitHub and Azure DevOps integrations.
- AC21: When the `import` subcommand is executed with a valid provider and item identifier, the system shall retrieve the remote work item using the SCM client contract.
- AC22: When a remote work item is retrieved via the `import` subcommand, the system shall transform it into a canonical specification with the appropriate source attribute, autoincremented prefix, and EARS acceptance criteria.
- AC23: If the requested remote work item cannot be retrieved by the SCM provider, then the system shall report an actionable error and halt without creating a partial specification.
- AC24: If an imported work item already has an existing specification in `{specsDir}`, then the system shall reject overwriting the existing specification unless the `--force` flag is provided.
- AC25: When the `sync` subcommand is executed, the system shall reconcile `{specsDir}/` against specification files on disk and orchestrator run state files.
- AC26: When a specification has completed orchestrator execution state or delivery commit evidence, the `sync` subcommand shall update the specification status to `completed` in ``.
- AC27: Where a dry-run flag is provided to the `sync` subcommand via `--dry-run`, the system shall preview all proposed status transitions without modifying ``.
- AC28: If a specification listed in `` is not found on disk, then the `sync` subcommand shall flag the entry as missing without deleting historical audit rows.
- AC29: When `sdw-orch` initiates execution for a specification, the system shall update or verify the specification status as `pending` in ``.
- AC30: When `sdw-orch` completes pull request preparation and delivery, the system shall mark the specification status as `completed` in ``.
- AC31: While a specification is marked `archived` in ``, the system shall prevent `sdw-orch` execution unless an override flag is explicitly provided.
- AC32: The system shall provide the `sdw-spec update --slug <slug> [--from <commit>] [--apply] [--root <path>] [--json]` subcommand.
- AC33: The system shall compare tracked working-tree and index changes against `--from` when supplied, otherwise against `HEAD`.
- AC34: The system shall include untracked non-ignored files in the changed set.
- AC35: The system shall exclude `.git/`, `.sdw/state/`, `.sdw/sandbox/`, and `.sdw/worktrees/` from drift detection.
- AC36: The system shall treat a changed file as in scope only when its project-relative path appears in the target specification.
- AC37: When `--apply` is omitted, the system shall print matched files, unmatched files, proposed insertion text, and one revision-history line without modifying files.
- AC38: When `--apply` is supplied, the system shall insert only the reported text under `## Notes` and preserve all other specification bytes.
- AC39: If `--from` does not resolve to a commit, then the system shall exit `1` naming the unresolved reference.
- AC40: If the slug has no specification file, then the system shall exit `1` naming the slug.
- AC41: If no changed file appears in the target specification, then the system shall exit `0` with `No specification drift found` and create no file.
- AC42: The system shall leave the specification header, lifecycle status, and registry row unchanged during drift repair.
- AC43: The system shall support an optional --type argument in sdw-spec new with allowed values bugfix, feature, and task, defaulting to feature when omitted.
- AC44: The system shall record the resolved type in the YAML frontmatter of synthesized specifications.
- AC45: The system shall allow frontmatter type to be omitted in legacy and default specifications without emitting validation errors.
- AC46: If an unrecognized type value is provided, then the system shall reject the specification with an actionable error.
- AC47: When sdw-router route evaluates a prompt asking to create a specification to fix a bug, the system shall classify the target as sdw-spec with type bugfix.
- AC48: If a prompt requests specification authoring without mentioning a bug fix, then the system shall route to sdw-spec with default feature type.
- AC49: When sdw-spec list is executed, the system shall display the specification type for registered specifications.
- AC50: The system shall update specification and router documentation to document the bugfix type option and router intent mapping.
- AC51: The system shall provide automated unit tests verifying type argument parsing, frontmatter output, router bugfix classification, and validation compatibility.
- AC52: The system shall deliver requirements for remote work item #100: sdw-spec: round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes).
- AC53: When sdw-spec import or new prepares a specification, the system shall preserve each source checklist item verbatim in the Acceptance sketch section.
- AC54: When a host agent executes the sdw-spec import or new skill step, the system shall dispatch acceptance-criteria authoring to the configured refine model.
- AC55: When refine authoring completes for a prepared specification, the system shall pass authoring validation before the registry records a PASS validation status.
- AC56: When refine authoring is unavailable, the system shall preserve the source checklist verbatim and leave fabricated acceptance criteria absent from the prepared specification.
- AC57: The sdw-spec system shall producers: deterministic preparation in `skills/sdw-spec/scripts/spec_creator.cjs` (fetch, template, frontmatter, index plumbing) and content authoring by the `llmConfig.refine` model dispatched under `sdw-spec` skill instructions. This spec changes the preparation output and the skill instructions; it adds no synthesis heuristics.
- AC58: The sdw-spec system shall known consumers (retro hint): validate_spec.cjs EARS patterns.
- AC59: The sdw-spec system shall ordering keys: acceptance criteria keep checklist order; no timestamp, mtime, or sequence-field selection changes.
- AC60: The sdw-spec system shall legacy data: previously imported specs (00127, ) are unaffected; the preparation change is forward-only for new imports and new specifications.
- AC61: The sdw-spec system shall multi-attempt and failure-after-success sequences: rewriting a legacy spec on request creates a new revision and leaves the original untouched unless in-place overwrite was explicitly asked, so a failed or repeated rewrite never destroys the prior format; partial or malformed area markers fail closed rather than falling back silently; folding a dual-layer spec.
- AC62: The sdw-spec system shall invariants touched (retro hint): Imported acceptance criteria are LLM-authored to the EARS standard and pass authoring validation before the registry records PASS; unvalidated drafts preserve the source checklist verbatim with no fabricated ACs.
- AC63: The sdw-spec system shall known consumers (retro hint): sdw_spec.cjs import and new synthesis paths.
- AC64: When import prepares a specification from an issue whose body contains an acceptance criteria section, the prepared file shall contain that list in exactly one canonical location.
- AC65: When a checklist item begins with an `-eed` base verb such as proceed or succeed, the system shall preserve the item verbatim in the Acceptance sketch and shall emit no ensure-wrapped criterion from it.
- AC66: If a checklist response head is unlisted or unknown, then the system shall treat it as unknown scaffold content and shall not present absence from a verb lexicon as noun-phrase proof.
- AC67: If a checklist item is a bare negation such as `Not applicable`, then the system shall never splice the item into a `shall` sentence.
- AC68: When refine authoring completes for an imported specification, the file shall pass authoring validation without a human removing a duplicate acceptance block.
- AC69: When the import regression tests run, the tests shall cover the duplicate body section, `-eed` base verbs, an unlisted response head, and bare negation.
- AC70: The sdw-spec system shall producers: `spec_creator.cjs` preparation (tracker fetch, template, sketch) and the refine authoring model (canonical EARS criteria) are the only writers of imported files.
- AC71: The sdw-spec system shall consumers: `validate_spec.cjs` authoring mode, `sdw-spec sync` registry PASS recording, and reviewers reading the draft.
- AC72: The sdw-spec system shall ordering keys: sketch items keep tracker-body source order (00131 contract); section recognition decides canonical placement before sketch extraction.
- AC73: The sdw-spec system shall legacy data: previously imported specs (for example 00131 and 00134) are unaffected; the de-duplication is forward-only for new preparations.
- AC74: When `sdw-spec new` or `sdw-spec import` scaffolds a specification, the final section shall be `## Memory Reconciliation` with Consulted, Fixed by this spec, and Not fixed parts.
- AC75: The sdw-spec system shall draft without the Memory Reconciliation section: expect authoring validation failure.
- AC76: When `sdw-memory forget` runs with a slug, the wrapper shall remove or archive the record on each enabled backend, shall soft-archive vault records without purge, and shall report forgotten versus skipped.
- AC77: If every memory backend is disabled or noop, then the system shall record skipped for `sdw-memory forget` and shall exit 0 without blocking the caller.
- AC78: When a delivered run fixes a listed trap with run evidence, the system shall record the trap as forgotten in Step 8 `memoryReconciliation` and later queries shall not return the trap.
- AC79: The sdw-spec system shall memory backend error during Step 8: expect delivery success with the failure recorded, outcome unchanged.
- AC80: The system shall forget no trap on topic similarity alone, because forgetting requires passing criterion or test evidence from the delivering run.
- AC81: The sdw-spec system shall producers: spec authors declare trap intent in the Memory Reconciliation section; `sdw-run` Step 8 produces forget decisions; `sdw-memory` backends (`traps`, `files`, `ws-memo`) execute removal or soft-archive per backend semantics.
- AC82: The sdw-spec system shall consumers: `validate_spec.cjs` authoring gates, `sdw-memory query` readers (retired traps stop appearing), delivery reports, and `sdw-batch` summaries by delegation inheritance.
- AC83: The sdw-spec system shall ordering keys: reconciliation runs at Step 8 after delivery evidence exists; candidate derivation for pre-rule specs uses the same query surface, ordered by the section's declared order.
- AC84: The sdw-spec system shall legacy data: pre-rule specifications are frozen authoring history and stay valid; their traps reconcile at delivery by query-derived candidates, not by retroactive rewrite.
- AC85: The sdw-spec system shall multi-attempt and failure-after-success sequences: a failed backend forget is recorded and retried only on a later run or manual invocation; a trap forgotten without evidence is a defect, guarded by AC7 tests.
- AC86: The sdw-spec system shall frozen implemented spec without the section: expect validation to still pass.
- AC87: The sdw-spec system shall trap listed but lacking run evidence: expect the trap to stay active.
- AC88: When a specification is newly drafted, imported, written, or updated in dual-layer format, the system shall place Area 1 at the top and Area 2 below it under pinned area headings in one file.
- AC89: The system shall keep Area 1 as plain human prose covering goal, why, user-visible change, scope, out of scope, and human-owned decisions without a duplicated normative EARS list.
- AC90: The system shall include in Area 2 ordered steps with `Done when:` gates, exact files and symbols, EARS acceptance criteria, invariants and edge cases, negative scenarios, and exact validation commands.
- AC91: The system shall keep normative acceptance criteria single-sourced in Area 2, shall treat Area 2 as normative on conflict, and shall surface an Area 1 and Area 2 conflict as a specification defect.
- AC92: If a dual-layer specification is missing an area, has its areas out of order, or has an area empty of required content, then the validator shall fail closed in authoring mode.
- AC93: While a legacy single-layer specification carries no area markers, the system shall validate it exactly as today in every mode, and partial or malformed area markers shall fail closed instead of being silently misread.
- AC94: When a dual-layer specification is updated or improved, the system shall rewrite the drifted area and leave the other area consistent, and on explicit user request shall rewrite a legacy specification into dual-layer format as a new revision leaving the original untouched.
- AC95: When `sdw-run` consumes a specification, the system shall treat Area 2 as the primary execution brief with Area 1 as goal and context for dual-layer specs and shall read legacy sections as today for single-layer specs, with judge and reviewer fencing unchanged and no new pipeline step.
- AC96: When `sdw-project` folds an implemented dual-layer specification, the system shall detail Current state and business-rule and feature detail from Area 1 and the reconstructive sections from Area 2 once, with no duplicated folded entries and no references to original spec files.
- AC97: When `sdw-project check` runs over a dual-layer or mixed-format registry, the system shall report no spurious missing-section warnings for dual-layer detail, shall supersede by newest implemented specification across formats, and shall keep one Delivered features row per specification.
- AC98: When `reverse-specs` generates specifications from a constitution folded from dual-layer specs, the system shall carry the richer folded detail into its output under the existing experiment fence.
- AC99: The system shall keep every existing single-layer specification valid without forced migration, batch rewrite, or retroactive invalidation.
- AC100: When `sdw-spec new` or `import` scaffolds a specification, the system shall create both areas under the pinned headings ready for refine authoring.
- AC101: The sdw-spec system shall producers: `sdw-spec` flows (`spec_creator.cjs` scaffolds, refine-role authoring subagent, update/improve on explicit request) produce dual-layer specs; `sdw-run` produces dispatch prompts consuming them; `sdw-project` produces the constitution bundle and `reverse-specs` output. Legacy single-layer specs on disk were produced before this change and remain valid inputs.
- AC102: The sdw-spec system shall consumers: the human reviewer reads Area 1; the executor implementer reads Area 2 as primary brief; `validate_spec.cjs` detects format by pinned headings; `sdw-run` derivation, dispatch, judging, and review consume both formats; `sdw-project` fold, `check`, and `reverse-specs` consume Area 1 and Area 2 for their respective layers.
- AC103: The sdw-spec system shall ordering keys: area order in the file (Area 1 before Area 2) is the format-detection key; constitution supersession follows registry and ledger order with the newest implemented specification winning current state across formats; revisions follow the `vNN` convention with the latest revision in the registry.
- AC104: The sdw-spec system shall legacy data: pre-change single-layer specifications and constitutions folded from them (structured bullets plus summary-lead fallback) stay readable and validate exactly as today; a mixed legacy and dual-layer registry folds, bootstraps, updates, and checks cleanly with history kept in the ledger and Delivered features rows.
- AC105: The sdw-spec system shall `validate_spec.cjs` is the single format authority: title-led H1, human prose, and exact `## Implementation Plan`; no legacy fallback. `` records lifecycle status and validation health; `sync` never rewrites spec headers or bodies. `new`/`import` prepare drafts at validation `FAIL`; only authoring validation earns `PASS`. Revision updates keep prior files on disk and point.
- AC106: The sdw-spec system shall provides specification lifecycle commands for init, list, new, import, issue create, sync, validate, status, archive, and update. Renders and validates the canonical title-led specification format and SCM issue bodies. Tracks lifecycle status transitions and registry health without mutating archival history.
- AC107: The sdw-spec system shall reads and writes `.sdw/specs/NNNNN-*.md` and ``; revision files keep originals on disk; validation is read-only and sync updates only the registry.
- AC108: The sdw-spec system shall `node skills/sdw-spec/scripts/sdw_spec.cjs <init|list|new|import|issue create|sync|validate|status|archive|update>...` `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`.
- AC109: The sdw-spec system shall node.js >=22.20.0 <23 standard library only with zero runtime npm dependencies. Frontmatter keys and EARS acceptance criteria remain stable across lifecycle operations.
- AC110: The sdw-spec system shall canonical specification: title-led H1, human prose, and one `## Implementation Plan` area.
- AC111: The sdw-spec system shall registry: `` tracking specification lifecycle and validation health.
- AC112: The sdw-spec system shall acceptance sketch: verbatim source checklist prepared before refine authoring.
- AC113: The sdw-spec system shall current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- AC114: The sdw-spec system shall binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

### Invariants & Edge Cases

- Producers: the reverse-specs command generates this file from the Product Constitution bundle alone.
- Consumers: human experimenters reading the generated specifications.
- Ordering keys: router area order determines local numbering, with the project architecture specification first when present.
- Legacy data: summary-only constitution bundles still convert, with missing detail marked as gaps.
- Multi-attempt sequences: a repeated run without the force flag refuses untouched, and forced regeneration swaps only after successful generation.

### Negative scenarios

- A broken constitution link is reported as a gap and conversion continues from the readable remainder.
- A non-empty output directory without the force flag is refused untouched.
- A generated specification that fails authoring validation aborts before the output directory swap.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
