# Area — sdw-spec
<!-- sdw-constitution:managed area:sdw-spec -->
## Current state

<!-- sdw-constitution:agent-state area:sdw-spec -->
<!-- synthesized-through: 101 -->
`sdw-spec` owns the specification lifecycle: authoring, validation, registry
synchronization, status transitions, import, archival, and drift repair.

- `init` bootstraps `{specsDir}/index.specs.md`; `list` shows registered specifications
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
<!-- /sdw-constitution:managed -->
