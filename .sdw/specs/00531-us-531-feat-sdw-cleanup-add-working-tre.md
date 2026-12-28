---
id: "531"
slug: 00531-us-531-feat-sdw-cleanup-add-working-tre
title: "feat(sdw-cleanup): Add working-tree hygiene scan with confirmed, reversible cleanup actions"
source: github
sourceIssue: 531
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/531
priority: mid
type: feature
status: ready-to-implement
specDate: 2026-12-28
---
# feat(sdw-cleanup): Add working-tree hygiene scan with confirmed, reversible cleanup actions

**Priority:** mid

**Goal:** Give agents and maintainers one centralized cleanup authority, `sdw-cleanup`, that scans the current project tree including worktrees and unused subtrees, classifies every dirty path, writes a cleanup plan first, and mutates only after a confirmation gate bound to that plan. The same core serves adhoc runs, the `sdw-batch` finish hook, and `sdw-run` sandbox and worktree teardown, so destructive logic exists once. No work is ever lost silently. An opt-in `autoCleanUp` config key lets a finishing batch invoke the shared cleanup automatically within a narrow touched-files scope; the default stays manual and adhoc.

**Why:** There is no `sdw-cleanup` skill today: the 19 installed skills cover delivery, review, memory, and configuration, but none owns working-tree hygiene. Cleanup logic is instead duplicated where it exists: `sdw-run` sandbox teardown carries its own `removeTree`, task worktree cleanup carries its own cleanliness checks in `implementation_runner.cjs`, and `sdw-ship-pr` deletes merged pull request head branches through delivery-scoped code (spec 00117), while `sdw-doctor` audits read-only and never repairs. Live evidence on this repository at authoring time: `git status --porcelain` reports 15 modified tracked files and 62 untracked entries, most of them `.sdw/state/` run artifacts (gate records, batch JSON, runner payloads) left behind by already completed specifications, plus `.sdw/worktrees/` and sandbox subtrees that no single view inventories. `sdw-rules` correctly forbids ad-hoc `git clean`, `git reset --hard`, and bulk deletion, so without one sanctioned deterministic core the clutter either stays forever or gets removed by risky hand-run commands in several places at once.

**User-visible change:** A maintainer runs one scan and sees a grouped plan written as an artifact before anything moves: files that need committing, unknowns to review by hand, stashes that can be restored, merged local branches that can be deleted, worktrees and sandbox subtrees inventoried as active, dirty, or disposable, and disposable state artifacts from completed specs that can be removed to reach a clean `git status`. Every destructive action then asks for confirmation bound to that exact plan. Stashing and restoring tracked edits becomes a named, reversible subcommand. With `autoCleanUp: true`, a finished batch clears only the artifacts that batch itself touched and reports the rest untouched.

**Scope:**
- New Tier 1 skill `skills/sdw-cleanup/` (`SKILL.md` referencing `sdw-rules`, `references/cleanup_protocol.md`, a thin CLI `scripts/sdw_cleanup.cjs`, and the shared `scripts/cleanup_core.cjs` using only the Node.js standard library).
- Shared core exports consumed by all cleanup callers: `scanProject`, `classifyEntry`, `classifyWorktree`, `writePlan`, `applyPlan`, path-confinement and protected-branch predicates. `sdw-batch` and `sdw-run` sandbox/worktree teardown call the core instead of carrying local deletion code.
- Subcommands: `scan` (read-only classification and proposed plan), `stash` (named stash of explicitly listed tracked paths), `restore` (apply a named stash, optionally drop after success), `clean` (dry-run by default; `--plan` plus `--yes` deletes only revalidated disposable entries, including disposable worktree subtrees), `branches` (list merged local branches; `--apply` deletes only explicitly named, unprotected ones), and `worktrees` (list worktree subtrees by active, dirty, or disposable state; removal only through plan-bound apply).
- Classification evidence from `git status --porcelain -z`, `git worktree list --porcelain`, the specification registry in `{specsDir}/index.specs.md`, run state files under the resolved `stateDir`, `git stash list`, and local branch merge state. Schema defaults keep existing consumer configs valid without edits.
- Plan gate: every destructive path writes a plan artifact under the resolved `stateDir` (`cleanup-plans/`) before mutating, and confirmation is bound to the plan hash after a fresh re-scan.
- New boolean config key `autoCleanUp` (schema default `false`): absent or `false` preserves manual, adhoc-only cleanup; `true` makes a finishing `sdw-batch` run invoke the shared core automatically, limited to disposable artifacts belonging to specs and runs that batch touched.
- Router and docs sync: routing-matrix row in `skills/sdw-router/SKILL.md`, `FEATURES.md` and `docs/index.html` copy with the skills-data island regenerated, and change-scoped conformance tests that respect the test corpus ceiling.

**Out of scope:**
- Changing delivery behavior beyond the batch finish hook: commit, merge, and pull request flows keep their existing gates and commands, and a bare scan remains a read-only proposal.
- Deleting unknown untracked files or remote branches; sandbox clones and worktrees are removed only through the shared core plan apply, with consumer scripts delegating to it.
- Scheduling, notifications, or a graphical interface.

**Human-owned decisions:**
- Scan first, write the plan, confirm the plan, then mutate: adhoc confirmation is `--plan` plus `--yes` after the maintainer approves the exact entries, batch confirmation is the prior `autoCleanUp: true` opt-in limited to batch-touched paths, and sandbox confirmation is the existing explicit `sandbox clean --run-id` invocation or promote `yes`.
- A state subtree or worktree is disposable only with positive evidence: its specification is `completed` or `archived` in the registry (or its task integrated and lease closed for worktrees) and no non-terminal run state references that run or spec. Dirty or actively leased worktrees stay in the plan as report-only entries.
- Restoring a stash applies it and keeps the stash entry by default; dropping the entry happens only through explicit `--drop` after a successful apply.
- `autoCleanUp: true` confirmation covers only batch-touched disposable paths; every other category enters the batch plan as report-only and stays untouched.

## Implementation Plan

### Prior Work Sweep
- No `sdw-cleanup` directory exists under `skills/` (19 skills inventoried at authoring time); no GitHub issue titled for `sdw-cleanup` or working-tree hygiene cleanup exists (`gh issue list --search` returned only unrelated worktree issues 368/387/386).
- Existing deletion sites duplicate safety logic: `skills/sdw-run/scripts/sandbox.cjs` carries `removeTree` for sandbox clones (keeping `sandbox.json` plus `report.md` on promote cleanup), `skills/sdw-run/scripts/implementation_runner.cjs` carries its own conservative worktree cleanliness and removal flow recording `state.parallelDag.worktreeCleanup`, and `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` `cleanupFeatureBranchAfterMerge` (spec 00117) deletes merged pull request head branches under `autoCleanUpFeatureBranchesAfterMergedPR`. Centralization refactors the first two onto the shared core; the ship-pr branch flow stays delivery-owned.
- `autoCleanUpFeatureBranchesAfterMergedPR` is the boolean config precedent (schema default `false`, boolean validation in `skills/sdw-config/scripts/sdw_config.cjs`); `sdw-batch` stamps manifest `endedAt` and sets terminal `manifest.status` to `completed` or `completed_with_errors` in `skills/sdw-batch/scripts/batch_queue.cjs`, the exact finish point for the automatic hook. The batch manifest already records every item spec slug and run id, which defines the touched set.
- `skills/sdw-doctor/SKILL.md` audits installation and workspace validity read-only ("report findings, never repair silently"); it classifies nothing for deletion and offers no stash or restore action.
- `skills/sdw-rules/references/interaction_modes.md` requires confirmation with the exact path before cleaning a state directory, and the zero-work-loss rule forbids `git reset --hard` and `git clean -fd`; `sdw-cleanup` is the deterministic core that makes those rules operable in one place.
- Test corpus evidence: `node skills/sdw-run/scripts/conformance_tests.cjs audit --check` exits 0 with 1,938 `keep` test decisions, exactly the spec 00434 ceiling, so new cleanup tests must be change-scoped or ceiling-balanced.
- Memory consulted before authoring: `memo search "sdw-cleanup working tree hygiene git status cleanup"` returned no records; `sdw_memory.cjs query` returned the `surgical-diff-hygiene` trap, constitution `area-general`, and spec 00117 autocleanup history.

### Files & Symbols
- `skills/sdw-cleanup/SKILL.md` (new): Tier 1 skill with `sdw-cleanup` invocation names, `sdw-rules` reference, and the scan, plan, stash, restore, clean, branches, and worktrees steps with `Done when` gates.
- `skills/sdw-cleanup/references/cleanup_protocol.md` (new): category definitions (`needs-commit`, `disposable`, `keep`, `warn`), evidence rules for files, subtrees, worktrees, and sandbox clones, plan artifact and JSON report schemas, and the safety gates (no implicit mutation, plan-bound confirmation, revalidation on apply, protected-branch refusal).
- `skills/sdw-cleanup/scripts/cleanup_core.cjs` (new, shared): `scanProject(root, config, scope)`, porcelain-v1 `-z` parser, `classifyEntry(entry, evidence)`, `classifyWorktree(worktree, evidence)`, `writePlan(plan, stateDir)`, `applyPlan(plan, confirmation)`, `isProtectedBranch(name, refs)`, path-confinement helpers, and the single `fs.rm` removal site. Consumed via relative require by the CLI, `sdw-batch`, and `sdw-run`.
- `skills/sdw-cleanup/scripts/sdw_cleanup.cjs` (new): thin CLI over the core with `cmdScan`, `cmdStash`, `cmdRestore`, `cmdClean`, `cmdBranches`, and `cmdWorktrees`.
- `.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, `skills/sdw-config/scripts/sdw_config.cjs` (embedded schema and boolean validation), `skills/sdw-config/references/config_spec.md`, `.sdw/config.json`: `autoCleanUp` boolean with schema default `false`, mirroring `autoCleanUpFeatureBranchesAfterMergedPR` validation, plus the supported-properties row and the repository baseline value.
- `skills/sdw-batch/scripts/batch_queue.cjs`, `skills/sdw-batch/SKILL.md`: after the terminal `manifest.status` transition to `completed` or `completed_with_errors`, invoke the shared core when `autoCleanUp` is true with a scope limited to the manifest touched set (`batchId`, item spec slugs, item run ids), record the outcome on the manifest (`cleanup` field), and print it in the batch summary.
- `skills/sdw-run/scripts/sandbox.cjs`, `skills/sdw-run/scripts/implementation_runner.cjs`: replace `removeTree` and the local worktree-removal flow with core `writePlan`/`applyPlan` calls, preserving recorded outcomes (`state.parallelDag.worktreeCleanup`, sandbox keep of `sandbox.json` plus `report.md`) through core policy options.
- `skills/sdw-router/SKILL.md`, `skills/sdw-router/references/routing_table.md`, `skills/sdw-router/scripts/sdw_router.cjs`: one routing-matrix row, routing-table entry, and `INTENT_RULES` entry mapping hygiene and cleanup intent to `sdw-cleanup`.
- `FEATURES.md`, `docs/index.html`: one-line capability copy; regenerate the skills-data island with `node scripts/build-site.cjs` (never hand-edit the island).
- `tests/conformance/00531-us-531-feat-sdw-cleanup-add-working-tre/sdw_cleanup.test.cjs` (new): temp-git-repository fixtures proving classification, worktree states, plan gating, refusal cases, stash/restore round-trips, the batch touched-scope hook, and sandbox/worktree consumer delegation; durable promotion into `tests/` only with an equal audit disposition.

### Steps
1. **Scaffold the skill, shared core, read-only scan, and plan writer.** Author `SKILL.md` and `cleanup_protocol.md`, then implement `cleanup_core.cjs`: resolve `{projectRoot}`, `stateDir`, `specsDir`, and `sandboxDir` through the existing config token rules, derive the worktrees root as the sibling `.sdw/worktrees` subtree, parse `git status --porcelain=v1 -z --untracked-files=all` and `git worktree list --porcelain`, read the registry and run states, classify files, subtrees, sandbox clones, and worktrees, emit sorted JSON plus a grouped human plan, and persist plans with `writePlan` under `stateDir/cleanup-plans/`.
   - Done when: scan against a temp fixture repo and against this repository writes nothing (`git status --porcelain` and `git stash list` hashes identical before and after), classifies the 15 modified tracked files as `needs-commit`, and inventories `.sdw/worktrees/` entries by active, dirty, and disposable state.

2. **Implement the mutating subcommands behind the plan gate.** `stash` creates one `sdw-cleanup` named stash from listed tracked paths only; `restore` applies a named stash and drops it only with `--drop` after a successful apply; `clean` and `worktrees --apply` delete nothing without a written plan plus `--plan` and `--yes`, then re-scan and apply only entries still classified `disposable`, confined to the project root, and hash-equal to the plan; `branches --apply` deletes only named, merged, unprotected local branches the same way.
   - Done when: every refusal case in the negative scenarios fails closed with the working tree byte-identical, an adhoc apply without a matching plan confirmation refuses, and a stash/restore round-trip in a temp repo reproduces the stashed edits.

3. **Add conformance tests and respect the corpus ceiling.** Cover classification (needs-commit, keep, warn, disposable with completed-spec evidence at file and subtree level), active-run and pending-spec keeps, dirty and leased worktree keeps, symlink and outside-root refusals, stale-plan revalidation, stash conflicts, protected-branch refusals, the batch touched-scope hook, and sandbox/worktree consumer delegation in temp git repositories.
   - Done when: `node --test tests/conformance/00531-us-531-feat-sdw-cleanup-add-working-tre/sdw_cleanup.test.cjs` exits 0 and `conformance_tests.cjs audit --check` still exits 0 (promoted durable tests balanced by equal consolidate or retire dispositions).

4. **Add the `autoCleanUp` config key and the sdw-batch finish hook.** Define the boolean in every schema copy with default `false` and boolean validation naming `autoCleanUp`; in `batch_queue.cjs`, after the terminal status transition and `endedAt` stamp, build the touched set from the manifest (`batchId`, item spec slugs, item run ids), run the core scan scoped to that set, write the plan, apply only disposable entries inside the scope, record `manifest.cleanup` (plan id, counts by category, deleted paths, hook error), and print the same lines in the finish summary. Absent or `false` performs no cleanup call.
   - Done when: `sdw-config check` passes with the key absent, `false`, and `true`, and rejects a non-boolean naming `autoCleanUp`; a temp-repo batch finish with `true` deletes only touched disposable artifacts, leaves an out-of-scope disposable artifact and a modified tracked file untouched, and records both in the plan.

5. **Centralize the sdw-run consumers.** Refactor `sandbox clean` and promote teardown plus the `implementation_runner` worktree lease cleanup to build plans through the core (`keepSubpaths` for `sandbox.json` and `report.md`, dirty-worktree refusal from `classifyWorktree`) and apply through `applyPlan`, deleting the duplicated `removeTree` and local removal flow while keeping recorded outcome fields (`state.parallelDag.worktreeCleanup`, sandbox report refresh) compatible.
   - Done when: existing sandbox and worktree tests pass unchanged in behavior, a promoted sandbox cleanup still keeps `sandbox.json` plus `report.md`, a dirty task worktree is still refused, and no `fs.rm` removal site remains in `sandbox.cjs` or `implementation_runner.cjs` outside the core.

6. **Wire routing and documentation.** Add the `sdw-router` matrix row, update `FEATURES.md` and `docs/index.html` copy, regenerate the site island, and run `sdw-rules doctor`, router `doctor`, and the site tests.
   - Done when: `sdw_router.cjs route "clean up my working tree"` resolves to `sdw-cleanup` and the site tests pass.

7. **Validate end to end on the live tree, read-only.** Run the full validation set, then a live `scan --json` dry run confirming completed-spec state artifacts classify as `disposable`, modified tracked files classify as `needs-commit`, worktree subtrees inventory without removal, and no entry is deleted.
   - Done when: all validation commands exit 0 and the live-tree `git status --porcelain` output is unchanged by the scan.

### Acceptance Criteria (EARS)
- AC1: When `sdw_cleanup.cjs scan` runs against a git project root, the system shall classify every `git status` entry and every worktree or sandbox subtree inventory row into exactly one of `needs-commit`, `disposable`, `keep`, or `warn` with path, reason, evidence, and proposed action, and shall write no file.
- AC2: While a tracked file has staged or unstaged modifications, the system shall report it as `needs-commit` and shall never classify it as `disposable`.
- AC3: When an untracked path matches no known disposable pattern, the system shall classify it as `keep` or `warn` and shall never propose deletion for it.
- AC4: When a state file or subtree under the resolved `stateDir` belongs to a specification whose registry status is `completed` or `archived` and no non-terminal run state references its run or spec, the system shall classify it as `disposable`; otherwise the system shall classify it as `keep`.
- AC5: When `clean` runs without a confirmed plan, the system shall print the disposable plan and delete nothing; when `clean` runs with a matching `--plan` and `--yes`, the system shall re-scan and delete only paths still classified `disposable` inside the project root.
- AC6: When `stash` runs, the system shall create one named stash containing only the listed tracked paths, and when `restore` runs, the system shall apply the named stash without dropping it unless `--drop` follows a successful apply.
- AC7: When `branches` runs, the system shall list only local branches fully merged into the resolved integration or work branch, and when `branches --apply` runs, the system shall delete only explicitly named local branches that remain merged and unprotected.
- AC8: When a worktree subtree is scanned, the system shall classify actively leased or dirty worktrees as `keep` or `needs-commit` and integrated, prunable, or missing worktrees as `disposable` candidates removable only through plan-bound apply.
- AC9: When scan output is rendered as JSON, the system shall emit deterministic sorted entries with stable category, reason, evidence, action, and risk fields, and plan artifacts shall carry plan id, entry hash, scope, and confirmation state.
- AC10: The system shall ship `sdw-cleanup` as a Tier 1 skill referencing `sdw-rules`, routed from `sdw-router`, with `sdw-rules doctor` and router `doctor` passing.
- AC11: While the top-level test corpus sits at the 1,938 test-call ceiling, the system shall keep new cleanup tests change-scoped or balance any promoted durable test with an equal consolidate or retire disposition so `conformance_tests.cjs audit --check` exits 0.
- AC12: Where `autoCleanUp` is absent or `false`, the system shall keep cleanup manual and adhoc only, and `sdw-config check` shall accept the absent key under the schema default `false`.
- AC13: When an `sdw-batch` run reaches a terminal queue status (`completed` or `completed_with_errors`) with `autoCleanUp: true`, the system shall invoke the shared core with scope limited to the batch touched set, apply only disposable deletions inside that scope, leave every other entry untouched, and record the plan and outcome in the batch manifest and summary.
- AC14: When a destructive cleanup operation is requested, the system shall write the plan artifact before any mutation and shall proceed only after confirmation bound to that plan, refusing apply when a fresh re-scan differs from the planned entries.
- AC15: The system shall implement classification, plan writing, path confinement, worktree cleanliness, and removal once in `cleanup_core.cjs`, consumed by `sdw-cleanup`, the `sdw-batch` finish hook, and `sdw-run` sandbox and worktree cleanup, with no duplicate removal implementation in consuming scripts.

### Negative scenarios
- NS1: `clean --plan <id> --yes --path <modified tracked file>` must be refused and the file must stay byte-identical. (AC2, AC5)
- NS2: An unknown untracked file such as `notes.txt` near the state directory must classify as `keep` or `warn` and must not enter the disposable plan. (AC3)
- NS3: A state subtree whose specification is `pending`, missing from the registry, or referenced by a non-terminal run state must classify as `keep`. (AC4)
- NS4: A symlink under `stateDir` pointing outside the project root must be refused by apply even when its target matches a disposable pattern. (AC5)
- NS5: A `restore` that conflicts must leave the stash entry intact and name the stash reference in the error. (AC6)
- NS6: `branches --apply` naming the current branch, `develop`, or an unmerged branch must refuse each named branch. (AC7)
- NS7: Running `scan` must leave `git status --porcelain` and `git stash list` output hashes unchanged. (AC1, AC9)
- NS8: Promoting cleanup tests into `tests/` without an equal audit disposition must make `conformance_tests.cjs audit --check` exit 1 until balanced. (AC11)
- NS9: A batch finish with `autoCleanUp` absent or `false` must not invoke cleanup and must not delete any disposable-marked artifact during the run. (AC12)
- NS10: A batch finish with `autoCleanUp: true` and a modified tracked file present must leave that file byte-identical while recording it as `needs-commit` in the plan. (AC12, AC13)
- NS11: A dirty or actively leased worktree subtree must classify as `keep` or `needs-commit` and must be refused by worktree apply. (AC8)
- NS12: A disposable artifact outside the batch touched set must appear in the batch plan as report-only and must survive the automatic apply. (AC13)
- NS13: Applying a plan whose entry hash no longer matches a fresh re-scan must be refused until a new plan is written and confirmed. (AC5, AC14)

### Validation commands
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00531-us-531-feat-sdw-cleanup-add-working-tre.md`
- `node skills/sdw-cleanup/scripts/sdw_cleanup.cjs scan --root . --json` (read-only; compare `git status --porcelain` before and after)
- `node skills/sdw-config/scripts/sdw_config.cjs check`
- `node --test tests/conformance/00531-us-531-feat-sdw-cleanup-add-working-tre/sdw_cleanup.test.cjs`
- `node skills/sdw-run/scripts/conformance_tests.cjs audit --check`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-router/scripts/sdw_router.cjs doctor`
- `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`
- `npm test`

## Invariants & Edge Cases
- INV1: `scan` and a bare `clean` never mutate the tree, the index, the stash list, or any branch; the only scan-adjacent write is the plan artifact under `stateDir/cleanup-plans/` during a mutating flow. (AC1, AC5, AC14)
- INV2: The single removal implementation lives in `cleanup_core.cjs` `applyPlan`; the codebase never shells out to `git clean -fd`, `git reset --hard`, or `git checkout -- .` for cleanup. (AC5, AC15)
- INV3: Path tokens resolve through the existing config rules (`stateDir`, `specsDir`, `sandboxDir`, derived worktrees root); any candidate path resolving outside the project root is refused. (AC4, AC5)
- INV4: On a non-git root, `scan` exits 1 naming the root as not a git repository instead of guessing classifications from the filesystem alone. (AC1)
- INV5: Report and plan entries are sorted by path with one classification per `git status` entry; untracked directories and worktree subtrees collapse to their reported path. (AC9)
- INV6: Applying `clean` twice is safe: an already-deleted disposable path is reported as skipped, not as an error. (AC5)
- INV7: Protected branches (current branch, work branch, integration branch, `develop`, `main`, `master`, `release/*`, `hotfix/*`) are never branch-deletion candidates. (AC7)
- INV8: `stash` refuses untracked-only path lists unless `--include-untracked` is passed explicitly with a warning printed. (AC6)
- INV9: A non-boolean `autoCleanUp` value fails `sdw-config check` naming `autoCleanUp`, mirroring `autoCleanUpFeatureBranchesAfterMergedPR` validation. (AC12)
- INV10: The automatic batch hook never resurrects a terminal queue or rewrites item outcomes; a hook failure is recorded on the manifest and printed, with item statuses and the batch exit code unchanged. (AC13)
- INV11: Producers of classification evidence are only `git status` porcelain output, `git worktree list --porcelain`, the specification registry, run state files including the batch manifest touched set, `git stash list`, and local branch merge queries; filesystem timestamps never produce a `disposable` verdict. (AC1, AC4, AC13)
- INV12: Consumers of the scan and plan output are the adhoc maintainer, the `sdw-batch` finish hook, and `sdw-run` sandbox and worktree teardown, all through the stable JSON schema in `cleanup_protocol.md`; no consumer parses the grouped human text. (AC9, AC13, AC15)
- INV13: Ordering keys are the project-relative path with forward slashes for report and plan entries, the branch name for branch lists, native `git stash list` order for stash entries, and the plan hash for confirmation binding, so output is deterministic across runs. (AC9, AC14)
- INV14: Legacy data predating this feature (configs without `autoCleanUp`, manifests without a `cleanup` field, pre-cleanup state artifacts such as gate records and batch JSON, pre-existing sandbox clones and worktrees) classifies by the same evidence rules, and unknown legacy shapes fall back to `keep` or `warn`. (AC3, AC4, AC12)
- INV15: Multi-attempt/failure-after-success sequences stay safe: a repeated `clean` after partial deletion reports missing paths as skipped, a `restore --drop` whose apply succeeds but drop fails leaves the stash entry intact with both outcomes reported, and replaying a confirmed plan after a partial apply reports per-entry results instead of re-deleting. (AC5, AC6, AC14)
- INV16: Plan artifacts under `stateDir/cleanup-plans/` are evidence records: a plan never lists its own artifact, or any sibling plan artifact, as disposable in the same apply. (AC14)

## Memory Reconciliation
- **Consulted:** `memo search "sdw-cleanup working tree hygiene git status cleanup"` (no records), `sdw-memory` query hints (`surgical-diff-hygiene` trap, constitution `area-general`, spec 00117 autocleanup history), and the live `git status` plus corpus audit evidence cited in the Prior Work Sweep.
- **Fixed by this spec:** Gives the zero-work-loss rule one deterministic scan-plan-confirm core so completed-spec state clutter, unused worktree and sandbox subtrees, and batch-touched artifacts can be removed safely without duplicated deletion logic in `sdw-batch` and `sdw-run`; `autoCleanUp` defaults to manual so unattended batches gain automatic cleanup only by explicit opt-in.
- **Not fixed:** n/a because no existing `sdw-cleanup` surface exists to patch; `sdw-ship-pr` merged-branch deletion stays delivery-owned and consumes only the protected-branch predicate if at all.
