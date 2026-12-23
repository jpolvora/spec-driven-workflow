# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00093-sdw-run-sandbox-promote
- **Run ID:** run-1797037340880-00093-sdw-run-sandbox-promote
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-12T01:02:21.680Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| concurrency_and_ordering | How should task execution ordering be scheduled? | (Recommended) Execute sequentially by default, parallelizing only independent DAG tasks | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Reuse the git object model instead of inventing a copy mechanism. The sandbox branch already contains the accepted task commits, checkpoint tags referenced by SHA, and the Step 6 delivery commit, all descending from `baseCommit`, which the real repository already has. Fetching and merging that branch therefore preserves provenance, keeps one history, and needs no new file-sync code that could leak the sandbox marker, linked `node_modules`, or clone `.sdw/state` into the real tree. The sandbox Step 5 and Step 7 verdicts gate entry (unapproved work never lands), but the landed verdict comes from re-evaluating the merged feature branch in the real workspace: the feature branch may pre-exist with its own commits, may have been created from a lane tip ahead of `baseCommit`, and always sits in the real environment whose gates can differ from the clone's. Only a machine-clean merge is evaluated this way; the moment a human edits the result to resolve a conflict, the landed diff is no longer the evaluated diff, so promotion must stop instead of blessing it. Fail-closed preflight (dirty tree, detached `HEAD`, rewritten history, excluded paths in the range, unknown run id) follows the zero-work-loss rule: promote never discards, cleans, resets, or checks out over operator work in the real workspace. The same zero-work-loss rule applies during the sandbox run itself: the clone root passed as `--root` and working directory is an exclusive fence, every sandbox-mode prompt is wrapped to say so before any task content, and evidence that records a change outside the fence is rejected instead of committed, so a fence escape can never become part of the promotable history.
- **Test Plan:** Unknown or cleaned run id: `sandbox promote --run-id missing` exits non-zero naming `missing`; a cleaned sandbox (clone deleted, metadata kept) is refused the same way.
- **Target Files:**
  - `skills/sdw-run/scripts/sandbox.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-run/SKILL.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `.sdw/directory-structure.md`
  - `tests/sdw_sandbox.test.cjs`
  - `skills/sdw-spec/scripts/sdw_spec.cjs`
  - `.sdw/specs/00093-sdw-run-sandbox-promote.md`
  - `.sdw/specs/index.specs.md`
  - `.sdw/specs/00029-sdw-orch-sandboxed-execution.md`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `skills/sdw-run/scripts/score_evaluator.cjs`
  - `skills/sdw-run/scripts/review_evaluator.cjs`
  - `.sdw/state/x.json`

## Refined Spec Snapshot

```markdown
---
id: null
slug: 00093-sdw-run-sandbox-promote
title: "SDW Run Sandbox Promote: Apply a Successful Sandboxed Run to the Real Workspace"
source: local
type: feature
status: draft
specDate: 2026-12-11
priority: medium
---

# Specification — SDW Run Sandbox Promote: Apply a Successful Sandboxed Run to the Real Workspace

## Description

Spec 00029 gave `sdw-run` an isolated execution mode: `run <spec> --sandbox` clones committed `HEAD` into `{sandboxDir}/{runId}/repo` on branch `sdw-sandbox/{runId}`, removes `origin`, forces delivery off (`scmProvider: none`, `sdw-ship-pr --dry-run`), and records step, task, gate, score, commit, and diff facts in `{sandboxDir}/{runId}/report.md`. The sandbox runs the whole pipeline for real inside the clone: Step 4 task checkpoints and verification gates, Step 5 LLM-judge conformance score, Step 6 delivery commit in the clone, and Step 7 code review. But a successful sandboxed run is a dead end for delivery: there is no `sandbox promote` subcommand, no code in `skills/sdw-run/scripts/sandbox.cjs` copies, merges, or applies the sandbox commits back, and the only handoff the report offers is a plain-git hint (`git fetch <clone> sdw-sandbox/{runId}:refs/heads/sdw-sandbox/{runId}`) that the operator must execute and integrate by hand, with no eligibility check, no conflict guard, and no record that the judged and reviewed diff is what landed.

This specification adds that handoff as a first-class, fail-closed subcommand:

1. **`sandbox promote --run-id <runId>`** reads the sandbox metadata, the clone run state, and the git facts (`baseCommit..HEAD` in the clone) before mutating anything in the real workspace.
2. **Eligibility is inherited from the sandbox verdicts.** Promotion is allowed only for a run that already passed inside the clone: run state `completed`, every Step 4 task accepted, Step 4 verification gates passed, Step 5 score present and at or above its threshold, Step 7 review completed with zero blocking findings, and a non-empty commit range since `baseCommit`. Missing evidence fails closed, exactly like the judge and review gates themselves.
3. **Application is a git merge onto the spec's feature branch, not a file copy.** The promote resolves the corresponding feature branch from branching configuration (`<featurePrefix><specSlug>`, the same name a real run would activate), creates it when absent, checks it out, fetches `sdw-sandbox/{runId}` from the clone, and merges it there, preserving checkpoint commits, the delivery commit, and any index or header change the sandbox Step 6 committed in the clone. The sandbox verdicts are the entry gate (only approved work is applied); they are not the landing verdict, because an existing feature branch may already carry its own commits and the merged result can differ from the sandbox diff. A conflicting merge is aborted, the feature branch stays at its pre-promote tip, the workspace is switched back to the branch it started on, and nothing is promoted; hand-resolving that merge is possible through the report's manual fetch hint, but it is outside this subcommand and earns no ship-ready marking.
4. **The merged feature branch is evaluated in the real workspace before it is ship-ready.** After a clean merge, promotion runs, in pipeline order: the configured verification gates, a Step 5 judge evaluation of the merged result against the specification acceptance criteria, and a Step 7 delegated code review of the merged result. Until all three pass, the promotion is recorded as pending evaluation, not ship-ready. A gate, judge, or review failure is recorded with its evidence, the feature branch tip is left in place, and nothing is auto-reverted (no reset, no clean); the operator fixes forward on the feature branch or reverts the merge commit deliberately.
5. **Ship-ready promotion is recorded and non-destructive.** When merge, gates, judge, and review pass, `sandbox.json` gains promotion facts including a ship-ready marking, the report gains a promotion section, the clone is kept for inspection, and cleanup stays an explicit `sandbox clean`. Promotion never pushes and never opens a pull request; shipping the feature branch stays with `sdw-ship-pr` under an explicit order. Promotion never copies clone run state into the real `.sdw/state`.

**Fence rule for the sandboxed run being promoted.** A promotion is trustworthy only if the sandbox run stayed inside the directory it was parametrized with: the absolute clone root `{sandboxDir}/{runId}/repo`, passed to follow-up commands as `--root` and used as every dispatch working directory. Every prompt dispatched in sandbox mode (implementation task, Step 5 judge, Step 7 reviewer, Step 7 fixer) shall be wrapped with a deterministic fence block naming that absolute root as the exclusive write directory. The fence forbids creating, modifying, moving, or deleting anything outside it: no writes to the real source workspace (even though its path is known from the sandbox marker), no writes to the sandbox parent directory, OS locations, home directory, or other repositories, and no writes through the linked clone `node_modules` junction into the real `node_modules`. Every output path a worker is told to use (evidence file, artifacts, reports, scratch or `TMPDIR` locations, build outputs) must resolve inside the fence, and sandbox-mode evidence acceptance must reject any recorded changed path that escapes it. Reads outside the fence stay limited to explicitly named read-only inputs (tools, skill files); the linked `node_modules` target is read-only.

Promotion is not delivery: when promotion finishes, the feature branch is ship-ready, and publishing still belongs to `sdw-ship-pr` on that feature branch, under the operator's explicit order.

### Design Intent

Reuse the git object model instead of inventing a copy mechanism. The sandbox branch already contains the accepted task commits, checkpoint tags referenced by SHA, and the Step 6 delivery commit, all descending from `baseCommit`, which the real repository already has. Fetching and merging that branch therefore preserves provenance, keeps one history, and needs no new file-sync code that could leak the sandbox marker, linked `node_modules`, or clone `.sdw/state` into the real tree. The sandbox Step 5 and Step 7 verdicts gate entry (unapproved work never lands), but the landed verdict comes from re-evaluating the merged feature branch in the real workspace: the feature branch may pre-exist with its own commits, may have been created from a lane tip ahead of `baseCommit`, and always sits in the real environment whose gates can differ from the clone's. Only a machine-clean merge is evaluated this way; the moment a human edits the result to resolve a conflict, the landed diff is no longer the evaluated diff, so promotion must stop instead of blessing it. Fail-closed preflight (dirty tree, detached `HEAD`, rewritten history, excluded paths in the range, unknown run id) follows the zero-work-loss rule: promote never discards, cleans, resets, or checks out over operator work in the real workspace. The same zero-work-loss rule applies during the sandbox run itself: the clone root passed as `--root` and working directory is an exclusive fence, every sandbox-mode prompt is wrapped to say so before any task content, and evidence that records a change outside the fence is rejected instead of committed, so a fence escape can never become part of the promotable history.

## Acceptance Criteria

- AC1: The system shall provide a `sandbox promote --run-id <runId>` subcommand in the `sdw-run` CLI.
- AC2: When `sandbox promote` is invoked with `--dry-run`, the system shall print the promotion plan (exclusive fence root, feature branch to create or check out, fast-forward or merge mode, commits and changed files in `baseCommit..HEAD`, verification gates and judge and review evaluations that would run) and shall mutate nothing in the real workspace or the clone.
- AC3: If `sandbox promote` names an unknown run id, a missing clone, or a cleaned sandbox, then the system shall exit non-zero with a message naming the run id.
- AC4: If the sandbox run state is not `completed`, any Step 4 task is not accepted, or any Step 4 verification gate is not passed, then the system shall refuse promotion with a non-zero exit code naming the incomplete step, task, or gate.
- AC5: If the Step 5 conformance score is missing or below the run threshold, then the system shall refuse promotion with a non-zero exit code naming the score and threshold.
- AC6: If the Step 7 review is not completed or recorded more than zero blocking findings, then the system shall refuse promotion with a non-zero exit code naming the review state.
- AC7: If the commit range `baseCommit..HEAD` in the sandbox clone is empty, then the system shall refuse promotion with a non-zero exit code stating that there is nothing to promote.
- AC8: If the real workspace is dirty (tracked or untracked changes) or `HEAD` is detached, then the system shall refuse promotion with a non-zero exit code naming the dirty files or the detached state and shall mutate nothing.
- AC9: If `baseCommit` is not an ancestor of the feature branch tip (existing branch) or of the creation source tip (branch absent), then the system shall refuse promotion with a non-zero exit code naming the manual fetch rescue command from the sandbox report.
- AC10: If the sandbox commit range contains a path under `.sdw/state/`, `.sdw/sandbox/`, a `.sandbox-marker.json` file, or a `node_modules` entry, then the system shall refuse promotion with a non-zero exit code naming the excluded path.
- AC11: When promotion is eligible, the system shall resolve the corresponding feature branch (`<featurePrefix><specSlug>`) from branching configuration, create it from the configured local work lane or current `HEAD` when absent, check it out, fetch `sdw-sandbox/{runId}` without overwriting a divergent branch of that name, and merge it into the feature branch.
- AC12: If the merge conflicts, then the system shall abort the merge, exit non-zero naming the conflicting files, leave the feature branch at its pre-promote tip, switch the workspace back to its original branch, and keep the sandbox clone untouched.
- AC13: When the merge succeeds, the system shall run the configured verification gates on the feature branch in the real workspace, and if a gate fails then the system shall exit non-zero naming the failed gate, record the promotion as pending evaluation, and not revert the merge automatically.
- AC14: When the merge, real verification gates, post-merge judge, and post-merge review pass, the system shall record the promotion as ship-ready in the sandbox metadata and report (feature branch, pre- and post-merge tips, promote commit, scores, verdicts, gate results), shall keep the clone, shall propose `sandbox clean`, and shall not push or open a pull request.
- AC15: When the merge lands on the feature branch, the system shall evaluate the merged feature-branch result against the specification acceptance criteria with the configured judge, and shall refuse the ship-ready marking when the post-merge score is missing or below threshold.
- AC16: The system shall run delegated code review on the merged feature-branch result, and shall refuse the ship-ready marking when post-merge review is incomplete or records any blocking finding.
- AC17: If the promotion is fully recorded as ship-ready, then the system shall report the existing promotion and exit `0` without merging again; if the promotion is pending evaluation, then the system shall resume evaluation on the feature branch without merging again.
- AC18: The system shall wrap every sandbox-mode dispatch prompt (task, judge, reviewer, fixer, envelope brief) with a fence naming the absolute clone root passed by `--root` as the exclusive write directory and working directory, prohibiting writes outside that fence including the source workspace, OS locations, and linked `node_modules`.
- AC19: If sandbox-mode evidence records a changed path that resolves outside the clone fence (an absolute path outside the root, a `..` traversal, or a path through the linked `node_modules` junction into the real tree), then the system shall reject the evidence with a non-zero exit code naming the escaping path and shall not commit it as a task checkpoint.

## Notes

- Authoring standard: Node.js 22 CommonJS helpers, standard library only, zero runtime npm dependencies; 3-Tier skill layout respected; no compatibility shims.
- Implementation surfaces:
  - `skills/sdw-run/scripts/sandbox.cjs`: new `promoteSandbox(sourceRoot, runId, sandboxDir, options)` operation beside `createSandbox` / `listSandboxes` / `cleanSandbox`, owning eligibility, feature-branch resolution/creation, fetch/merge, and the two-phase promotion recording; eligibility reads reuse `readMetadata`, `readRunState`, and `gitFacts`; exclusions reuse the scoped-exclusion path list already applied to sandbox commits (`.sdw/state/`, `.sdw/sandbox/`, marker, `node_modules`).
  - `skills/sdw-run/scripts/sdw_run.cjs`: `cmdSandbox` gains a `promote` action (unknown-action message and help text updated to `sandbox list | sandbox report --run-id <id> | sandbox clean --run-id <id> | sandbox promote --run-id <id>`); `--dry-run` is accepted on `promote` only, never combined with a mutating promote; post-merge gates, judge, and review reuse the existing Step 4/5/7 machinery (`score_evaluator.cjs` judge modes, delegated `sdw-code-review` plus fixer loop) against the promotion evaluation record instead of new evaluation code.
  - `skills/sdw-run/SKILL.md` and `skills/sdw-run/references/orchestrator_protocol.md` §10: document the subcommand, eligibility evidence, fail-closed guards, and the manual-rescue boundary.
  - `README.md`, `FEATURES.md`, `.sdw/directory-structure.md`: mention `sandbox promote` next to the existing sandbox lifecycle entries.
  - `tests/sdw_sandbox.test.cjs`: new promote coverage listed under Validation below.
  - Sandbox fence surfaces (apply to every sandboxed run, not only promoted ones): `skills/sdw-run/scripts/sandbox.cjs` gains one deterministic fence-block renderer built from the sandbox marker/metadata (absolute clone root, source root named only as never-write, linked `node_modules` named read-only); `implementation_runner.cjs` `renderTaskPrompt` prepends it when `absolutePaths` is set; `score_evaluator.cjs` `buildJudgePrompt` and `review_evaluator.cjs` `buildReviewerPrompt` / `buildFixerPrompt` prepend it in sandbox mode; `sdw_run.cjs` dispatch envelopes repeat the fence (exclusive root plus `cwd`) in the subagent brief; `evidence_validator.cjs` sandbox-mode validation rejects escaping `filesChanged` paths before any checkpoint commit.
- Sandbox fence contract: the parametrized directory is the absolute clone root from the sandbox metadata and marker, passed to follow-up commands as `--root "<clonePath>"` and used as the dispatch working directory. The wrapped fence block is generated by the orchestrator (never copied from task content), appears before task instructions in every sandbox-mode prompt, and states: write only under the clone root; never write to the real source workspace, the sandbox parent, OS or home locations, other repositories, or through the `node_modules` junction; parametrize every output, scratch, and `TMPDIR` path inside the fence; reads outside the fence are limited to explicitly named read-only inputs. AC19 enforcement is path-based: evidence paths are resolved against the fence root (including symlink resolution for the junction) at `task finish`, before the checkpoint commit. As a backstop, promote's dirty-real-tree refusal (AC8) also catches a sandbox worker that wrote into the real tree, though it cannot attribute the write and therefore refuses rather than cleans up.
- Eligibility evidence is read from clone artifacts, never recomputed: metadata (`baseCommit`, `branch`, `baselineDirty`, `specCopied`, `status`) in `sandbox.json`; run state in the clone at `.sdw/state/{runId}.state.json` (`status: completed`, `steps[4].tasks` all accepted, `steps[4].gates` passed, `score` at or above `scoreThreshold`, `steps[7].status: completed` with zero blocking findings, `deliveryCommit` when present). Any missing field fails closed. A second-pass no-change sandbox run has an empty commit range and is refused by AC7.
- Git sequence, promote (mutating): verify the real root is the metadata `sourceRoot` and remember the original branch; preflight dirty/detached/ancestor/exclusion checks; resolve the feature branch with the same `sdwConfig.resolveBranching` result a real run uses (`<featurePrefix><specSlug>`); when absent create it from the configured local work-lane tip (`branching.workBranch`) or, with no work lane, from current `HEAD`, recording `prePromoteTip` (the feature tip before the merge; the creation source tip when just created), then `git switch <featureBranch>`; `git fetch <clonePath> sdw-sandbox/{runId}:refs/heads/sdw-sandbox/{runId}` (halt first if that local branch exists with a different tip; an identical tip already contained in the feature branch is the resume/no-op path of AC17); `git merge --no-edit -m "promote({slug}): sandbox run {runId}" refs/heads/sdw-sandbox/{runId}` on the feature branch (fast-forward when the feature tip is `baseCommit` or an ancestor of the sandbox tip). On conflict: `git merge --abort`, print conflicting paths from `git diff --name-only --diff-filter=U`, `git switch <originalBranch>`, exit `1`, feature tip unchanged. Mode detail: promote never fetches from `origin` and never updates the work lane from a remote (local tips only), unlike real-run branch activation, because a promote must be reproducible offline from recorded refs. Never `--force`, never reset, never clean.
- Shallow clones: the sandbox clone is `--depth 1 --single-branch`, so its only root is `baseCommit`. The ancestor check (AC9) guarantees the real repository holds `baseCommit` with full history, so fetching descendant commits from the shallow clone transfers exactly the post-base commits. Tests must prove this with the same shallow fixture shape as spec 00029 before relying on it.
- `specCopied: true` overlap: when the target specification was copied into the clone because it was uncommitted in the real tree, the real tree is already dirty at that path, so AC8 refuses promotion until the operator commits or removes the real copy; promote never overwrites an untracked or modified real file.
- Post-merge evaluation on the feature branch, in pipeline order, all against the delta `prePromoteTip..HEAD` (what promotion added to the feature branch, judged against the specification acceptance criteria; when the branch was just created this delta is the merged sandbox work, when it pre-existed it is exactly the landing change): (1) verification gates reuse Step 4 gate resolution (`config.verification.buildCommand` / `testCommand`, honouring `requiredBuild` / `runAllTests`); no configured gate records `gates: none configured` and invents no commands. (2) Judge reuses Step 5 machinery (`score_evaluator.cjs`, configured `judgeMode` and threshold): `command` mode runs synchronously inside promote; `subagent` mode emits the fresh-context envelope for the real-root delta, pauses with exit `5` in the pending-evaluation state, and the verdict is bound to the promotion evaluation record, after which a repeated `sandbox promote --run-id` resumes at review without re-merging (AC17); `host` mode follows the existing host contract. A missing or below-threshold verdict refuses ship-ready (AC15). (3) Review delegates to `sdw-code-review` exactly as Step 7 does (same report and fixer loops, fixer commits land on the feature branch); zero blocking findings are required (AC16). If the review fix loop commits code after the judge verdict, the judge evaluation repeats on the new tip before ship-ready, because the judged diff changed. Hand-resolved merges never enter this sequence: they fall back to the manual fetch hint with no ship-ready marking.
- Promotion recording, two phases: on clean merge the metadata records pending evaluation (`promoteStatus: pending-eval`, `promotedFeatureBranch`, `prePromoteTip`, `promotedCommit`, `mergedAt`) before gates and evaluations run, so an interrupted or paused promote resumes by AC17 instead of re-merging. Only when gates (AC13), post-merge judge (AC15), and post-merge review (AC16) pass does `updateMetadata` patch `status: promoted`, `promoteStatus: ship-ready`, `promotedAt`, and the final evaluation facts (feature branch, pre/post-merge tips, promote commit, post-merge score and verdicts, gate results). `renderReport` gains a `## Promotion` section whenever promotion fields exist (pending or ship-ready) and `writeReport` must not overwrite either promotion status with the clone run state status on later refreshes. The clone is kept; the CLI prints the `sandbox clean --run-id <runId>` proposal exactly like other sandbox invocations.
- Registry and state honesty: promote writes nothing to the real `.sdw/state` and does not copy clone state. Any `index.specs.md` or spec-header change (for example `completed` / `implemented`) reaches the real tree only if the sandbox Step 6 delivery commit already contains it and the merge brings it in; otherwise the registry is reconciled later by the normal real delivery path (`sdw-spec sync`, `sdw-ship-pr`), not by promote.
- Checkpoint tags (`sdw-checkpoint-{runId}-{taskId}`) live in the clone and are not fetched by the branch fetch; their SHAs remain reachable from the reported commits until `sandbox clean`. No tag transfer is introduced.
- Exit codes: `0` ship-ready promoted, already promoted (AC17), or eligible `--dry-run` plan; `1` every refusal (AC3-AC10, AC12), every post-merge evaluation failure (AC13, AC15, AC16), and every fence-escape evidence rejection (AC19); `5` promotion paused pending a subagent judge verdict, mirroring the Step 5 pause. Any failed post-merge evaluation leaves the merge (and any fixer commits) on the feature branch, records the failure in the report, and does not set `promotedAt` or the ship-ready marking.
- Tests use `node:test`, `node:assert/strict`, and temporary git fixtures with a shallow sandbox clone, mirroring `tests/sdw_sandbox.test.cjs`.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Pushing the promoted branch or opening a pull request | Delivery stays with a real `sdw-run` Step 8 / `sdw-ship-pr` under an explicit order; promote only lands commits locally |
| Copying clone `.sdw/state` or rewriting the real spec registry directly | Promotion provenance lives in `sandbox.json` and `report.md`; registry changes must arrive through merged commits or normal sync |
| Promoting failed, paused, or no-change (empty range) sandbox runs | Eligibility requires completed state, passed gates, score, and review; a no-change run has nothing to land |
| Resolving merge conflicts inside promote and blessing the result | A hand-resolved diff is not the evaluated diff; conflicts abort to the manual fetch rescue with no ship-ready marking |
| Promoting into an arbitrary `--target-branch` | The target is always the spec's corresponding feature branch from branching configuration; other targets are a separate feature |
| Re-running the full pipeline (Steps 1-4) in the real root | Promotion lands the already-approved sandbox commits and re-evaluates the merged result (gates, judge, review); it never re-implements the specification |
| Applying the sandbox diff as uncommitted working-tree changes | Loses checkpoint and delivery commit provenance; fetch-and-merge preserves one history |
| Automatic `sandbox clean` after a successful promotion | Cleanup stays an explicit operator decision, proposed but never automatic |
| Carrying uncommitted real-tree changes into the sandbox baseline | Unchanged from spec 00029: the clone is cut from committed `HEAD` and records `baselineDirty` |
| OS-level confinement of a malicious or compromised worker process (containers, VMs, syscall filtering) | The fence is a mandatory wrapped instruction plus path-based evidence rejection and git backstops, not a security sandbox; spec 00029 already records that worker commands run with host credentials, and hard confinement is a separate feature |

## Assumptions & Open Questions
| concurrency_and_ordering | Execute sequentially by default, parallelizing only independent DAG tasks | Grilling decision confirmed | y |


| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Application mechanism | Fetch the sandbox branch and merge it into the spec's corresponding feature branch (created when absent), leaving the workspace on that branch | Preserves checkpoint and delivery commits as one provenance chain on the branch delivery already expects; no file-copy path can leak marker, state, or linked `node_modules` | n |
| Feature-branch creation source | Local configured work-lane tip, else current `HEAD`; promotion never fetches from `origin` or updates the lane | Offline-reproducible from recorded refs; AC9 refuses when the source tip lacks `baseCommit` ancestry instead of silently rebasing | n |
| Eligibility evidence | Clone run state and metadata only: `completed`, Step 4 tasks and gates passed, Step 5 score at or above threshold, Step 7 completed with zero blocking | Reuses the verdicts the pipeline already recorded; missing evidence fails closed instead of being recomputed | n |
| Dirty or detached real tree | Refuse and mutate nothing | Zero work loss: promote never stashes, cleans, checks out, or overwrites operator work | n |
| Diverged real history | Merge only when `baseCommit` is an ancestor of the feature tip or creation source tip; otherwise refuse with the manual fetch rescue | A three-way merge from the recorded base is well-defined; rewritten history has no trustworthy base | n |
| Merge conflicts | Abort the merge, restore the original branch checkout, keep the clone, mark nothing promoted | Only a clean machine merge result may enter post-merge evaluation; a hand-resolved diff earns no ship-ready marking | n |
| Post-merge evaluation | Gates, then judge, then delegated review on the feature-branch delta (`prePromoteTip..HEAD`), reusing Step 4/5/7 machinery and pause semantics; any failure stays pending-evaluation and never auto-reverts | The sandbox verdicts approve the work, the post-merge evaluation approves where it landed; reverting automatically would destroy operator-visible history | n |
| Promotion side effects | Record in `sandbox.json` and `report.md` only; no push, no pull request, clone kept until explicit `sandbox clean` | Mirrors the existing sandbox lifecycle; delivery remains a separate explicit act | n |
| Empty commit range | Refuse as nothing to promote | A no-change second-pass sandbox run needs no landing; a no-op success would masquerade as a promotion | n |
| Sandbox fence parameter | The absolute clone root (`--root`, dispatch working directory) is the exclusive write directory for the whole sandboxed run, honoured by wrapped prompts and AC19 evidence rejection | The parameter already exists and is already printed to workers; promotion is only trustworthy if nothing outside that directory was touched to produce the landed diff | n |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|---------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run `node skills/sdw-spec/scripts/sdw_spec.cjs validate .sdw/specs/00093-sdw-run-sandbox-promote.md --mode=authoring` |
| Specification index | Feature registered in `.sdw/specs/index.specs.md` as `pending` | Run `node skills/sdw-spec/scripts/sdw_spec.cjs list` |
| Sandbox baseline | Spec 00029 lifecycle, metadata, and report contract inspected | Read `.sdw/specs/00029-sdw-orch-sandboxed-execution.md` and `skills/sdw-run/scripts/sandbox.cjs` |
| Run-state evidence baseline | Step 4 task/gate, Step 5 score/threshold, Step 7 review, and delivery fields located in the orchestrator | Read `skills/sdw-run/scripts/sdw_run.cjs` run-state writes for steps 4, 5, 6, and 7 |
| Git baseline | Fetch from a shallow clone into a full repository, fast-forward merge, divergent merge, and `merge --abort` available | Execute all four in a scratch fixture with `git clone --depth 1 --single-branch` |
| Branching baseline | Feature branch name `<featurePrefix><specSlug>` and local work-lane tip resolve from configuration | Run `node skills/sdw-config/scripts/sdw_config.cjs check` and read `resolveBranching` in `skills/sdw-config/scripts/sdw_config.cjs` |
| Evaluation reuse baseline | Step 5 judge modes (pause exit `5`, verdict submission) and Step 7 delegated review/fixer loops reusable against a promotion record | Read `skills/sdw-run/scripts/score_evaluator.cjs` and `skills/sdw-run/scripts/review_evaluator.cjs` |
| Test baseline | Existing sandbox suite passes before changes | Run `node --test tests/sdw_sandbox.test.cjs` |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Dry-run plan output naming the exclusive fence root, the feature branch to create or check out, mode (`fast-forward` or `merge`), commit list (`git log --oneline baseCommit..HEAD`), changed-file stat, and the verification gates plus judge and review evaluations that would run.
- Sandbox dispatch prompts (task, judge, reviewer, fixer) opening with the fence block: exclusive absolute clone root, never-write list (real source workspace, OS locations, linked `node_modules`), and the working-directory statement.
- Refusal output naming the failing guard (unknown run id, incomplete step/task/gate, score versus threshold, review state, empty range, dirty file list, detached `HEAD`, non-ancestor base with the manual fetch command, excluded path, conflicting file).
- Promotion output naming the feature branch created or checked out, the fetched branch, the merge result, the pending-evaluation or ship-ready outcome, and the proposed `sandbox clean --run-id <runId>` command.
- Metadata at `{sandboxDir}/{runId}/sandbox.json` recording pending evaluation on clean merge (`promoteStatus: pending-eval`, `promotedFeatureBranch`, `prePromoteTip`, `promotedCommit`), and `status: promoted` with `promoteStatus: ship-ready` and `promotedAt` only after gates, judge, and review pass.
- A `## Promotion` section in `{sandboxDir}/{runId}/report.md` with feature branch, pre/post-merge tips, promote commit, post-merge score and review verdicts, sandbox verdicts, and real gate results.
- Exit code `0` for ship-ready promoted, already-promoted, and eligible dry-run invocations; exit code `1` for every refusal, conflict abort, and post-merge evaluation failure; exit code `5` when paused pending a subagent judge verdict on the feature branch.

### Negative & Failing Test Scenarios

- Unknown or cleaned run id: `sandbox promote --run-id missing` exits non-zero naming `missing`; a cleaned sandbox (clone deleted, metadata kept) is refused the same way.
- Ineligible runs: a paused run, a run with an unaccepted task, a failed Step 4 gate, a score below threshold, a missing verdict, and a Step 7 review with blocking findings are each refused before any fetch or merge touches the real tree.
- Empty range: a completed sandbox run with no commits since `baseCommit` is refused as nothing to promote.
- Dirty real tree: an untracked file (including the `specCopied` overlap case) or a modified tracked file blocks promotion and the real `git status --porcelain` is byte-identical afterwards.
- Detached real `HEAD` and rewritten real history (`baseCommit` not an ancestor) are refused with the manual rescue command printed.
- Excluded paths: a hand-made sandbox commit touching `.sdw/state/x.json` or a `node_modules` symlink entry is refused before fetch.
- Fetch integrity: promotion from the shallow clone lands exactly the post-base commits into the full real repository; an existing real branch `sdw-sandbox/{runId}` with a different tip halts promotion without overwrite.
- Feature-branch creation: with no local `feature/<slug>` branch, promotion creates it from the local work-lane tip (or current `HEAD` with no work lane) and merges there; with an existing feature branch carrying its own commits, promotion checks it out and merges without touching its tip on refusal.
- Conflict abort: divergent edits to the same lines on the feature branch and in the sandbox abort the merge, leave the feature tip unchanged, switch the workspace back to its original branch, keep the clone, and record no promotion.
- Post-merge gate failure: a failing configured test command on the feature branch exits non-zero, leaves the merge commit in place as pending evaluation, and does not set `promotedAt` or ship-ready.
- Post-merge judge failure: a below-threshold or missing verdict on the merged feature-branch delta refuses ship-ready; in subagent mode the pause/resume path (exit `5`, then re-invoked promote) completes evaluation without a second merge.
- Post-merge review failure: blocking findings after the fixer ceiling refuse ship-ready; fixer commits on the feature branch trigger a fresh judge evaluation on the new tip before ship-ready can be marked.
- Idempotency and resume: promoting a ship-ready run twice merges once and the second invocation exits `0` reporting the promotion; promoting a pending-evaluation run resumes evaluation on the feature branch and never merges a second time.
- Source purity on refusal: every refusal above leaves the real working tree, real branches, and real `.sdw/state` untouched.
- Fence wrapping: a sandbox task prompt, judge prompt, reviewer prompt, and fixer prompt each contain the fence block naming the absolute clone root, and no sandbox-mode prompt instructs a write to the source workspace, an OS temp/home path, or through the `node_modules` junction; non-sandbox prompts contain no fence block.
- Fence escape rejection: sandbox-mode evidence with `filesChanged` entry `../outside.txt`, an absolute path in the real workspace, or a path under the clone `node_modules` junction is rejected at `task finish` naming the escaping path, and no checkpoint commit is created for it.
```
