# Area — review-quality
<!-- sdw-constitution:managed area:review-quality -->
## Current state

<!-- sdw-constitution:agent-state area:review-quality -->
<!-- synthesized-through: 16 -->
`review-quality` is `sdw-code-review`, the standalone deep reviewer for committed and
uncommitted working-tree changes against an auto-detected base branch.

- `run` resolves its base from explicit `--base`, configured `baseBranch`, the tracking
  remote, local `main`/`master`, or a merge-base fallback, and inventories committed
  plus staged, unstaged, and untracked files.
- The deterministic scan flags debugger statements, unresolved TODOs, secret leaks,
  Python in `skills/`, unrequested markers, and oversized diffs, each with a stable
  `CR-001`-style id, severity, `file:line`, rule citation, and fix plan.
- The Markdown report is an executable fix plan, and the JSON result carries `passed`,
  error, warning, and suggestion counts plus the findings list for orchestrator
  consumption.
- `fix` applies surgical automatic fixes up to a configurable iteration ceiling (default
  3) and records residual findings when the ceiling is reached with blocking findings
  open.
- `run --dry-run` reviews and reports without applying fixes; `--json` selects
  machine-readable output for pipeline callers.
- Under `sdw-run` Step 7, a fresh-context subagent or CLI runner executes the review,
  and the orchestrator advances only when blocking findings reach zero or the ceiling
  records its residual.
- `doctor` validates skill integrity, git availability, and configuration readability
  before a caller depends on the review result.
- Reviewer and fixer stay separate roles: `sdw-code-review` reports, `sdw-fixer`
  remediates, and neither approves its own output.
<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00025 | SDW Code Review Skill — Deep Working Directory Code Review, Actionable Fix Planning, and Orchestrator Delegation |
<!-- /sdw-constitution:managed -->
