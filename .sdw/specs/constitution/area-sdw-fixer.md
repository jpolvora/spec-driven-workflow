# Area — sdw-fixer
<!-- sdw-constitution:managed area:sdw-fixer -->
<!-- sdw-constitution:agent-state area:sdw-fixer -->
<!-- synthesized-through: 176 -->
## Current state

`sdw-fixer` is the single remediation authority for review, verification, and ship loops across SDW. It accepts a JSON findings batch (`file`, `line`, `rule`, `evidence`, `severityHint`), validates every path as project-relative with no `..` traversal, scores the batch deterministically once, and works in descending score order so high-severity issues are addressed first. Malformed intake halts immediately with exit code `1` and zero file mutations.

Before editing, the fixer searches the repository for defect-class siblings (capped at 50 hits) and queries `sdw-memory`—plus constitution and execution history—per finding through the central wrapper, caching hints per defect class and file within the batch and recording explicit `consult-skipped` entries when a backend is unavailable. Deterministic trivial patches apply at finding lines and verified sibling lines (excluding run-own artifacts), while non-trivial items become `skipped` entries carrying path and reason for agent reasoning. `--dry-run` produces the full scored plan without mutating disk.

After edits, the fixer runs `--verify` when supplied (or marks verification `skipped`), writes a structured JSON report (and optional Markdown round report) containing `comments` for fixed threads and `amendments` for any deviation from the scored plan, and records one deduplicated knowledge entry per fixed defect class through `sdw-memory` unless `--dry-run`, `--no-learn`, or failed verification suppresses learning. Reviewer and fixer roles remain strictly separate: `sdw-run` and `sdw-ship-pr` delegate remediation to `sdw-fixer`, never self-approving.

## Architecture & stack

- **Binding observable contracts:** findings intake schema, severity scoring rubric, sibling-search and memory-consultation order, JSON/Markdown report fields, and exit codes must stay observable across any rebuild.
- Current stack choice: Node.js >=22.20.0 (replaceable) with CommonJS `.cjs` scripts and standard-library APIs only (with `@opencode/cli` listed as a package dependency); an equivalent stack may replace this runtime without changing the contracts above.

## Business rules

- Intake validation requires a project-relative `file` (no absolute paths or `..`), non-empty `rule`, and non-empty `evidence` per finding; invalid input exits `1` with zero mutations.
- Severity scoring is deterministic per batch (`critical` 100, `high` 75, `medium` 50, `low` 25, missing 50), and fixes execute in descending score order.
- All memory reads and learning writes route exclusively through `sdw-memory`; unavailable backends are recorded as `consult-skipped` (including `constitution:consult-skipped` / `history:consult-skipped`).
- A defect class is never closed with an unrecorded surgical sibling in scope; every deviation from the scored plan is logged in `amendments` with reason and evidence.
- One deduplicated knowledge entry per fixed defect class is recorded after passing verification, skipped under `--dry-run`, `--no-learn`, or failed verification.
- Reviewer and fixer stay separate roles and never self-approve; the caller commits fixer-touched files plus `.sdw/memory/traps.md` when a new row is learned.

## Features / behavior

- Validates findings envelopes and logs each finding's deterministic score before applying edits.
- Greps repository code for defect-class siblings (capped at 50 hits) and enriches findings with cached `sdw-memory`, constitution, and history hints.
- Applies deterministic trivial patches at finding and verified sibling lines while excluding run-own artifacts and recording non-trivial findings as `skipped`.
- Supports `--dry-run` simulation without mutating files and optional `--verify <cmd>` execution after remediation.
- Emits structured JSON reports (`batchId`, `fixed`, `skipped`, `covered`, `comments`, `amendments`, `wouldFix`, `learned`, `verification`, `reportPath`) and optional Markdown round reports.
- Serves as the shared remediation target delegated by `sdw-run`, `sdw-ship-pr`, and `sdw-router`, with `doctor` validating skill layout, references, and script syntax.

## Data & state

- Reads the input findings JSON, repository source files, and hints from `sdw-memory`, constitution, and history.
- Writes the JSON report to `--report` and optional Markdown report to `--markdown`; keeps no dedicated persistent state file.
- Persists learned defect-class entries through `sdw-memory` (without minting vault projects during tests).

## Configuration

- Fixer role model and effort resolve through `llmConfig.fixer` in `.sdw/config.json`, defaulting to `current` when unspecified.

## Interfaces

- `node skills/sdw-fixer/scripts/sdw_fixer.cjs run --findings <path> --report <path> [--markdown <path>] [--dry-run] [--json] [--verify <cmd>] [--no-learn]`
- `node skills/sdw-fixer/scripts/sdw_fixer.cjs doctor [--json]`
- Exit code `0` indicates completed run or dry-run; exit code `1` indicates invalid intake or failed `--verify` (preserving the partial report).

## Constraints

- Zero runtime npm dependencies; implemented with Node.js >=22.20.0 standard-library APIs only.
- Edits stay strictly scoped to declared findings and verified siblings, preserving unrelated work.

## Vocabulary

- **Fixer**: single remediation authority for review, verification, and ship findings.
- **Fix round**: bounded remediation pass over one scored findings batch producing structured evidence.
- **Defect-class sibling**: another location in the repository exhibiting the same rule violation found during pre-edit search.
- **Amendment**: recorded deviation from the scored plan with reason and evidence.

<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00032 | SDW Fixer Skill — Shared Findings Intake, Context-Aware Remediation, and Result Reporting |
| 00212 | fix(tests): keep sdw-fixer memo tests from minting vault projects |
<!-- /sdw-constitution:managed -->
