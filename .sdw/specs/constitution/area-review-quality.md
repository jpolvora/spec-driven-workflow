# Area — review-quality
<!-- sdw-constitution:managed area:review-quality -->
<!-- sdw-constitution:agent-state area:review-quality -->
<!-- synthesized-through: 16 -->
## Current state

`review-quality` owns `sdw-code-review`, the standalone deep reviewer for committed branch diffs and uncommitted working-tree changes. It resolves a comparison base automatically from explicit `--base`, configured `baseBranch`, tracking remote `origin/main|master`, local `main|master`, or a merge-base fallback, then inventories committed (`base..HEAD`) plus staged, unstaged, and untracked files.

During analysis, the deterministic helper scans diffs against `sdw-rules` simplicity and hygiene standards—flagging debugger statements, unresolved TODO comments, secret leaks, Python files in `skills/`, unrequested markers, and oversized diffs. Each finding receives a stable identifier (`CR-001` style), severity classification, `file:line` location, rule citation, and actionable fix plan. Output can be rendered as a human-executable Markdown report and as structured JSON (`passed`, `errorCount`, `warningCount`, `suggestionCount`, and `findings`) for automated callers.

`sdw-code-review` integrates cleanly with neighboring delivery skills while preserving strict role separation. Under `sdw-run` Step 7, a fresh-context subagent or CLI runner invokes the reviewer and advances only when blocking findings reach zero or the iteration ceiling records residuals. Automated surgical fixes stay bounded by the iteration ceiling the caller passes: `--max-iterations` defaults to `3` for the standalone `fix` command, while `sdw-run` Step 7 passes the configured `codeReview.maxIterations` (default `5`), `--dry-run` simulates without mutating files, and remediation authority stays separate in `sdw-fixer` so neither role approves its own output.

## Architecture & stack

- **Binding observable contracts:** CLI subcommands, base-resolution precedence, finding identifier/severity/JSON schemas, Markdown report format, and exit codes must stay observable across any rebuild.
- Current stack choice: Node.js >=22.20.0 (replaceable); CommonJS with standard-library APIs only (with `@opencode/cli` listed as a package dependency); an equivalent stack may replace this runtime without changing the contracts above.

## Business rules

- Every finding cites concrete `file:line` evidence, a rule citation, severity, and a fix prescription, separating blocking defects from suggestions.
- Review context stays fenced to the resolved base, diff, and acceptance criteria without inventing unrequested scope.
- Automated fix iterations remain bounded by the caller ceiling (`--max-iterations` default `3` standalone; configured `codeReview.maxIterations` default `5` under `sdw-run` Step 7); unresolved blocking findings after the ceiling exit non-zero with the residual report.
- Reviewer and fixer stay separate roles: `sdw-code-review` reports findings, `sdw-fixer` owns broader remediation, and neither self-approves.

## Features / behavior

- Auto-detects the base branch from `--base`, `baseBranch`, tracking remote `origin/main|master`, local `main|master`, or merge-base fallback.
- Inspects both committed (`base..HEAD`) and uncommitted (staged, unstaged, untracked) changes for simplicity, anti-patterns, debugger statements, TODOs, secret leaks, Python in `skills/`, unrequested markers, and oversized diffs.
- Emits an executable Markdown fix plan and structured JSON output carrying `passed`, `errorCount`, `warningCount`, `suggestionCount`, and `findings`.
- Supports dry-run analysis (`--dry-run`) without modifying disk and bounded surgical auto-fixing (`--fix` / `fix`).
- Provides `doctor` to verify skill integrity, git availability, and configuration readability before relying on a review result.
- Serves as the sole code review authority delegated by `sdw-run` Step 7 and dispatched by `sdw-router`.

## Data & state

- Reads git diffs, target working-tree files, and repository configuration.
- Writes Markdown or JSON reports only to caller-selected `--report` paths; maintains no dedicated persistent state file.

## Configuration

- Standalone runs take the ceiling from `--max-iterations` (default `3`); under `sdw-run`, Step 7 rounds follow `codeReview.maxIterations` in `.sdw/config.json` (default `5`), overridable per run with `--review-max-iterations`. Review settings otherwise live under `codeReview`.
- Honors the model passed in the dispatch envelope, defaulting to `current`.

## Interfaces

- `node skills/sdw-code-review/scripts/sdw_code_review.cjs run [--base <ref>] [--target <path>] [--report <path>] [--fix] [--dry-run] [--json]`
- `node skills/sdw-code-review/scripts/sdw_code_review.cjs fix [--base <ref>] [--target <path>] [--report <path>] [--max-iterations <n>] [--json]`
- `node skills/sdw-code-review/scripts/sdw_code_review.cjs doctor`
- Exit code `0` means no `critical`/`warning` findings remain; exit code `1` indicates blocking findings or invalid input.

## Constraints

- Zero runtime npm dependencies; implemented with Node.js >=22.20.0 standard-library APIs only.
- Review stays read-only unless `--fix` or the `fix` subcommand is explicitly invoked.

## Vocabulary

- **Code review**: fresh-context evaluation of a diff against acceptance criteria and quality rules.
- **Finding**: actionable defect or suggestion with stable ID (`CR-001` style), severity, `file:line`, rule citation, and fix plan.
- **Review base**: reference branch or commit that defines the starting point of the reviewed diff.

<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00025 | SDW Code Review Skill — Deep Working Directory Code Review, Actionable Fix Planning, and Orchestrator Delegation |
<!-- /sdw-constitution:managed -->
