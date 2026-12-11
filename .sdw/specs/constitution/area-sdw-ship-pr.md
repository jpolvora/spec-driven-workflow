# Area — sdw-ship-pr
<!-- sdw-constitution:managed area:sdw-ship-pr -->
## Current state

The delivery and pull request lifecycle in SDW currently resides directly inside `sdw-orch` Step 8. This couples pre-PR verification gates (`prePrCommand`, `prePrInstructions`, `requiredBuild`, `runAllTests`), remote branch publishing (`pushDelivery`), SCM pull request creation/reuse (`createPullRequest`), and post-PR review convergence loops (`scmCodeReviewEnabled`) to the orchestrator state machine. This coupling inflates `sdw-orch` line count and context overhead, complicates environments where no SCM is configured (`scmProvider: "none"`), and prevents consumers from invoking delivery operations standalone outside of a full 8-step orchestrator run.

This specification refactors the PR preparation, delivery submission, and review convergence features into a dedicated, self-contained skill named `sdw-ship-pr`. The new skill operates both as an independent CLI tool (`node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` / `/sdw-ship-pr`) callable at any time with dedicated subcommands (`ship`, `list-threads`, `resolve-thread`, `check-status`), and as a delegated execution target consumed by `sdw-orch` Step 8. `sdw-orch` delegates the entire convergence lifecycle cleanly without embedding duplicated convergence, review, or fix instructions.

Furthermore, `sdw-ship-pr` implements a cooperative and proactive review convergence protocol inspired by `ws-fix-pr` and `COOPERATIVE_FIX.md`. Rather than treating reviewer feedback as isolated line edits, the skill identifies the underlying defect class and sweeps across sibling files in the pull request. It enforces a strict order of operations: wait for code reviews and CI checks to complete, fetch all active threads, apply cooperative fixes, verify tests, commit, push to remote, and only then resolve threads with an informative resolution comment citing the fixing commit SHA and defect class. A strict push-before-resolve invariant guarantees that no thread is closed before its fix is pushed to the remote branch.

### Design Intent

Preserve lean context budgets and modular separation of concerns. By extracting PR delivery and convergence into a standalone skill, `sdw-orch` remains focused on task decomposition, implementation dispatch, and conformance scoring. Consumers gain the flexibility to ship PRs for ad-hoc branches or existing commits without running the full orchestrator, while environments without remote SCM backends or automated review loops can bypass delivery machinery without carrying unnecessary instructions.

## Delivered by

| Prefix | Slug |
|---|---|
| 00024 | 00024-sdw-ship-pr |
<!-- /sdw-constitution:managed -->
