# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00093-sdw-run-sandbox-promote
- **Run ID:** run-1797037340880-00093-sdw-run-sandbox-promote
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-12T01:02:21.693Z

## Complexity Analysis

- **Level:** complex
- **Acceptance Criteria Count:** 19
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00093-sdw-run-sandbox-promote — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3, AC4, AC5, AC6, AC7, AC8, AC9, AC10 | `tests/sdw_sandbox.test.cjs` |
| task-1-impl | 00093-sdw-run-sandbox-promote — Core Logic & Foundation | task-1-test | AC1, AC2, AC3, AC4, AC5, AC6, AC7, AC8, AC9, AC10 | `skills/sdw-run/scripts/sandbox.cjs`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-run/SKILL.md`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`.sdw/directory-structure.md`<br>`skills/sdw-spec/scripts/sdw_spec.cjs`<br>`.sdw/specs/00093-sdw-run-sandbox-promote.md`<br>`.sdw/specs/index.specs.md`<br>`.sdw/specs/00029-sdw-orch-sandboxed-execution.md`<br>`skills/sdw-config/scripts/sdw_config.cjs`<br>`skills/sdw-run/scripts/score_evaluator.cjs`<br>`skills/sdw-run/scripts/review_evaluator.cjs`<br>`.sdw/state/x.json` |
| task-2-test | 00093-sdw-run-sandbox-promote — Test Authoring (Workflows & Integration) | task-1-impl | AC11, AC12, AC13, AC14, AC15, AC16, AC17, AC18, AC19 | `tests/sdw_sandbox.test.cjs` |
| task-2-impl | 00093-sdw-run-sandbox-promote — Workflows, Verification & PR Integration | task-2-test | AC11, AC12, AC13, AC14, AC15, AC16, AC17, AC18, AC19 | `skills/sdw-run/scripts/sandbox.cjs`<br>`skills/sdw-run/scripts/sdw_run.cjs`<br>`skills/sdw-run/SKILL.md`<br>`skills/sdw-run/references/orchestrator_protocol.md`<br>`.sdw/directory-structure.md`<br>`skills/sdw-spec/scripts/sdw_spec.cjs`<br>`.sdw/specs/00093-sdw-run-sandbox-promote.md`<br>`.sdw/specs/index.specs.md`<br>`.sdw/specs/00029-sdw-orch-sandboxed-execution.md`<br>`skills/sdw-config/scripts/sdw_config.cjs`<br>`skills/sdw-run/scripts/score_evaluator.cjs`<br>`skills/sdw-run/scripts/review_evaluator.cjs`<br>`.sdw/state/x.json` |

## Task Context Prompts

### Context Prompt: `task-1-test` — 00093-sdw-run-sandbox-promote — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 (Core Logic) of "00093-sdw-run-sandbox-promote". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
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

Architectural Approach:
Reuse the git object model instead of inventing a copy mechanism. The sandbox branch already contains the accepted task commits, checkpoint tags referenced by SHA, and the Step 6 delivery commit, all descending from `baseCommit`, which the real repository already has. Fetching and merging that branch therefore preserves provenance, keeps one history, and needs no new file-sync code that could leak the sandbox marker, linked `node_modules`, or clone `.sdw/state` into the real tree. The sandbox Step 5 and Step 7 verdicts gate entry (unapproved work never lands), but the landed verdict comes from re-evaluating the merged feature branch in the real workspace: the feature branch may pre-exist with its own commits, may have been created from a lane tip ahead of `baseCommit`, and always sits in the real environment whose gates can differ from the clone's. Only a machine-clean merge is evaluated this way; the moment a human edits the result to resolve a conflict, the landed diff is no longer the evaluated diff, so promotion must stop instead of blessing it. Fail-closed preflight (dirty tree, detached `HEAD`, rewritten history, excluded paths in the range, unknown run id) follows the zero-work-loss rule: promote never discards, cleans, resets, or checks out over operator work in the real workspace. The same zero-work-loss rule applies during the sandbox run itself: the clone root passed as `--root` and working directory is an exclusive fence, every sandbox-mode prompt is wrapped to say so before any task content, and evidence that records a change outside the fence is rejected instead of committed, so a fence escape can never become part of the promotable history.

Test Plan:
Unknown or cleaned run id: `sandbox promote --run-id missing` exits non-zero naming `missing`; a cleaned sandbox (clone deleted, metadata kept) is refused the same way.
```

### Context Prompt: `task-1-impl` — 00093-sdw-run-sandbox-promote — Core Logic & Foundation

```markdown
You are implementing Task 1 (Core Logic) for "00093-sdw-run-sandbox-promote". Satisfy the existing test suite without modifying test files. Focus strictly on:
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

Architectural Approach:
Reuse the git object model instead of inventing a copy mechanism. The sandbox branch already contains the accepted task commits, checkpoint tags referenced by SHA, and the Step 6 delivery commit, all descending from `baseCommit`, which the real repository already has. Fetching and merging that branch therefore preserves provenance, keeps one history, and needs no new file-sync code that could leak the sandbox marker, linked `node_modules`, or clone `.sdw/state` into the real tree. The sandbox Step 5 and Step 7 verdicts gate entry (unapproved work never lands), but the landed verdict comes from re-evaluating the merged feature branch in the real workspace: the feature branch may pre-exist with its own commits, may have been created from a lane tip ahead of `baseCommit`, and always sits in the real environment whose gates can differ from the clone's. Only a machine-clean merge is evaluated this way; the moment a human edits the result to resolve a conflict, the landed diff is no longer the evaluated diff, so promotion must stop instead of blessing it. Fail-closed preflight (dirty tree, detached `HEAD`, rewritten history, excluded paths in the range, unknown run id) follows the zero-work-loss rule: promote never discards, cleans, resets, or checks out over operator work in the real workspace. The same zero-work-loss rule applies during the sandbox run itself: the clone root passed as `--root` and working directory is an exclusive fence, every sandbox-mode prompt is wrapped to say so before any task content, and evidence that records a change outside the fence is rejected instead of committed, so a fence escape can never become part of the promotable history.
```

### Context Prompt: `task-2-test` — 00093-sdw-run-sandbox-promote — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 (Workflows & Integration) of "00093-sdw-run-sandbox-promote". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC11: When promotion is eligible, the system shall resolve the corresponding feature branch (`<featurePrefix><specSlug>`) from branching configuration, create it from the configured local work lane or current `HEAD` when absent, check it out, fetch `sdw-sandbox/{runId}` without overwriting a divergent branch of that name, and merge it into the feature branch.
- AC12: If the merge conflicts, then the system shall abort the merge, exit non-zero naming the conflicting files, leave the feature branch at its pre-promote tip, switch the workspace back to its original branch, and keep the sandbox clone untouched.
- AC13: When the merge succeeds, the system shall run the configured verification gates on the feature branch in the real workspace, and if a gate fails then the system shall exit non-zero naming the failed gate, record the promotion as pending evaluation, and not revert the merge automatically.
- AC14: When the merge, real verification gates, post-merge judge, and post-merge review pass, the system shall record the promotion as ship-ready in the sandbox metadata and report (feature branch, pre- and post-merge tips, promote commit, scores, verdicts, gate results), shall keep the clone, shall propose `sandbox clean`, and shall not push or open a pull request.
- AC15: When the merge lands on the feature branch, the system shall evaluate the merged feature-branch result against the specification acceptance criteria with the configured judge, and shall refuse the ship-ready marking when the post-merge score is missing or below threshold.
- AC16: The system shall run delegated code review on the merged feature-branch result, and shall refuse the ship-ready marking when post-merge review is incomplete or records any blocking finding.
- AC17: If the promotion is fully recorded as ship-ready, then the system shall report the existing promotion and exit `0` without merging again; if the promotion is pending evaluation, then the system shall resume evaluation on the feature branch without merging again.
- AC18: The system shall wrap every sandbox-mode dispatch prompt (task, judge, reviewer, fixer, envelope brief) with a fence naming the absolute clone root passed by `--root` as the exclusive write directory and working directory, prohibiting writes outside that fence including the source workspace, OS locations, and linked `node_modules`.
- AC19: If sandbox-mode evidence records a changed path that resolves outside the clone fence (an absolute path outside the root, a `..` traversal, or a path through the linked `node_modules` junction into the real tree), then the system shall reject the evidence with a non-zero exit code naming the escaping path and shall not commit it as a task checkpoint.

Test Plan:
Unknown or cleaned run id: `sandbox promote --run-id missing` exits non-zero naming `missing`; a cleaned sandbox (clone deleted, metadata kept) is refused the same way.
```

### Context Prompt: `task-2-impl` — 00093-sdw-run-sandbox-promote — Workflows, Verification & PR Integration

```markdown
You are implementing Task 2 (Workflows & Integration) for "00093-sdw-run-sandbox-promote". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC11: When promotion is eligible, the system shall resolve the corresponding feature branch (`<featurePrefix><specSlug>`) from branching configuration, create it from the configured local work lane or current `HEAD` when absent, check it out, fetch `sdw-sandbox/{runId}` without overwriting a divergent branch of that name, and merge it into the feature branch.
- AC12: If the merge conflicts, then the system shall abort the merge, exit non-zero naming the conflicting files, leave the feature branch at its pre-promote tip, switch the workspace back to its original branch, and keep the sandbox clone untouched.
- AC13: When the merge succeeds, the system shall run the configured verification gates on the feature branch in the real workspace, and if a gate fails then the system shall exit non-zero naming the failed gate, record the promotion as pending evaluation, and not revert the merge automatically.
- AC14: When the merge, real verification gates, post-merge judge, and post-merge review pass, the system shall record the promotion as ship-ready in the sandbox metadata and report (feature branch, pre- and post-merge tips, promote commit, scores, verdicts, gate results), shall keep the clone, shall propose `sandbox clean`, and shall not push or open a pull request.
- AC15: When the merge lands on the feature branch, the system shall evaluate the merged feature-branch result against the specification acceptance criteria with the configured judge, and shall refuse the ship-ready marking when the post-merge score is missing or below threshold.
- AC16: The system shall run delegated code review on the merged feature-branch result, and shall refuse the ship-ready marking when post-merge review is incomplete or records any blocking finding.
- AC17: If the promotion is fully recorded as ship-ready, then the system shall report the existing promotion and exit `0` without merging again; if the promotion is pending evaluation, then the system shall resume evaluation on the feature branch without merging again.
- AC18: The system shall wrap every sandbox-mode dispatch prompt (task, judge, reviewer, fixer, envelope brief) with a fence naming the absolute clone root passed by `--root` as the exclusive write directory and working directory, prohibiting writes outside that fence including the source workspace, OS locations, and linked `node_modules`.
- AC19: If sandbox-mode evidence records a changed path that resolves outside the clone fence (an absolute path outside the root, a `..` traversal, or a path through the linked `node_modules` junction into the real tree), then the system shall reject the evidence with a non-zero exit code naming the escaping path and shall not commit it as a task checkpoint.

Test Plan:
Unknown or cleaned run id: `sandbox promote --run-id missing` exits non-zero naming `missing`; a cleaned sandbox (clone deleted, metadata kept) is refused the same way.
```

