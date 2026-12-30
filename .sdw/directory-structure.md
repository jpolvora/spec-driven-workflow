# SDW Directory Structure & Guidelines

Baseline directory layout for consumer projects adopting Spec-Driven Workflow:

```text
{projectRoot}/
└── .sdw/
    ├── config.json              # Main project workflow configuration
    ├── config.schema.json       # JSON Schema definition for config.json validation
    ├── directory-structure.md   # Structural guidelines and directory inventory
    ├── faults.json              # Fault-injection catalog for skills/sdw-run/scripts/fault_injection.cjs
    ├── specs/                   # Canonical feature specifications (*.md)
    │   ├── index.specs.md       # Centralized specification index and lifecycle tracking table
    │   ├── constitution.md      # Optional Product Constitution router (only when constitution.enabled)
    │   └── constitution/        # Optional Product Constitution area subfiles (area-<slug>.md, when split)
    ├── state/                   # Ephemeral execution run state files (*.state.json)
    │   └── {slug}/{runId}/      # Human-auditable step artifacts ({slug}-step-{N}.md), dispatch prompts
    │                            # (task-{taskId}.prompt.md), task evidence (task-{taskId}.evidence.json),
    │                            # and Step 5 judge files (step-5-judge.prompt.md, .verdict.json)
    ├── verify/                  # Append-only sdw-verify history (<specSlug>.ndjson, via verifyDir)
    ├── memory/                   # Product knowledge entries (versioned)
    │   └── traps.md              # Central anti-regression trap log
    ├── worktrees/               # Ephemeral per-task git worktrees (.sdw/worktrees/{runId}/{taskId}, branch task/{runId}/{taskId})
    └── sandbox/                 # Ephemeral isolated clones for --sandbox runs (configurable via sandboxDir)
        └── {runId}/             # repo/ (clone), sandbox.json (metadata), report.md (execution report)
```

## Inventory

- **`.sdw/config.json`**: Primary project configuration defining paths, quality gates, and workflow options.
- **`.sdw/config.schema.json`**: JSON Schema validating `config.json` structure, data types, and value bounds.
- **`.sdw/directory-structure.md`**: Textual specification and inventory of the `.sdw` directory hierarchy.
- **`.sdw/faults.json`**: Optional fault-injection catalog consumed by `skills/sdw-run/scripts/fault_injection.cjs` (the CLI default `--faults` path). Each fault names `id`, a project-relative `file`, an exact `anchor`, a `replacement`, and a `testCommand`; this repo's dogfood set seeds faults in its own critical gates and proves the existing suite detects each one.
- **`.sdw/specs/`**: Target directory for canonical specifications with EARS acceptance criteria and Definition of Ready.
- **`.sdw/specs/index.specs.md`**: Centralized specification index registering slugs, titles, lifecycle statuses (`pending`, `completed`, `archived`), and validation health.
- **`.sdw/specs/constitution.md`**: Optional Product Constitution router maintained by `sdw-project` (only when `constitution.enabled` is true; path configurable via `constitution.file`). A current-state rollup with an area index and implemented-spec ledger, derived only from implemented specifications. It is not a specification and has no registry row.
- **`.sdw/specs/constitution/`**: Optional Product Constitution area subfiles (`area-<slug>.md`, path configurable via `constitution.areasDir`) holding full per-area current-state content when the router exceeds `constitution.splitLines` (default 300); absent below the threshold.
- **`.sdw/state/`**: Dedicated directory for isolated execution run state files (`run-*.state.json`) and per-run step artifacts (`.sdw/state/{slug}/{runId}/{slug}-step-{N}.md`). Step 4 keeps one dispatch prompt and one evidence file per DAG task; Step 5 keeps the fenced judge prompt and its verdict. `task finish` serializes integration per run with a transient `{runId}.integration.lock` under the resolved `stateDir`. The directory is configurable via `stateDir` (default `.sdw/state`); paths under the resolved `stateDir` stay out of implementation commits and SDW-owned review diffs in both modes, and only enter a delivery when `includeStateArtifacts: true` (default `false`, read by `sdw-ship-pr` from config itself) saves the active delivery's artifacts in the dedicated complement commit after pull request creation/reuse and before review convergence (local-only on the feature branch when there is no pull request; gitignored files force-added without editing `.gitignore`; a snapshot at complement time whose failure is recorded non-blocking). Sandbox (`.sdw/sandbox/`) and worktree (`.sdw/worktrees/`) paths are always excluded. The same directory also holds top-level batch manifests (`batch-{batchId}.json`), runner dispatch records (`runner/`), `sdw-cleanup` plan artifacts (`cleanup-plans/`), and SCM-created receipts (`scm-created/`), each written by its owning skill as evidence for later classification.
- **`.sdw/verify/`**: Append-only `sdw-verify` history entries, one `<specSlug>.ndjson` per verified specification, written only after an approved verification run completes; the directory resolves through `verifyDir` (default `.sdw/verify`).
- **`.sdw/memory/traps.md`**: Central anti-regression trap log capturing session friction, scope enclosure rules, and architectural traps.
- **`.sdw/worktrees/`**: Ephemeral per-task worktrees (`.sdw/worktrees/{runId}/{taskId}` on branch `task/{runId}/{taskId}`) created for every dispatched task when worktrees are effective (`useWorktrees: true` or `--worktrees`) across sequential subagent, parallel-DAG subagent, command, turbo, and second-pass modes. Disabled/absent config, `--no-worktrees`, `--sandbox`, and `--dry-run` create none and record the disabled source or skip reason; git-unavailable, non-git, unwritable-root, or path/branch-collision preflight failures fail closed before dispatch. Each task worktree is an exclusive write fence while prompts, evidence, and run state stay under `.sdw/state/`; accepted work is committed there, cherry-picked serially onto the current primary HEAD under the per-run integration lock, and tagged `sdw-checkpoint-{runId}-{taskId}`. Only clean integrated worktrees and branches are removed; conflicts and dirty or unremovable worktrees are preserved for inspection. Ignored by git.
- **`.sdw/sandbox/`**: Ephemeral isolated local clones created by `sdw-run run --sandbox` under the configured `sandboxDir` (default `{projectRoot}/.sdw/sandbox`; tokens `{projectRoot}`, `{skillsRoot}`, `{temp}`). A custom value must resolve outside the project root. Each `{runId}/` holds `repo/` (the clone), `sandbox.json` (branch, base commit, baseline-dirty flag, status, and promote facts), `report.md` (step, task, gate, commit, diff, and promotion facts), and `promote-eval/` (post-merge judge prompt/diff/criteria/verdict artifacts). Removed explicitly with `sdw-run sandbox clean --run-id <runId>`; `sandbox promote --run-id <runId>` merges the clone branch into its feature branch and records `pending-eval` or `ship-ready`. The default location is gitignored.

## Skills Installation Topologies

SDW supports three installation topologies with automatic `{skillsRoot}` token resolution in `.sdw/config.json`:

1. **Canonical Development Repository:** `{projectRoot}/skills/`
2. **Consumer Project-Local Vendoring:** `{projectRoot}/.agents/skills/`
3. **User-Wide Shared Installation (Hybrid Mode):** `$HOME/.agents/skills/`

In **Hybrid Mode**, skills are installed once globally under `$HOME/.agents/skills/` and shared across all projects on the workstation, while each consumer project strictly maintains its own isolated `.sdw/` directory. All configuration (`.sdw/config.json`), specs (`.sdw/specs/`), and run states (`.sdw/state/`) remain local to the consumer repository and never leak into global storage.