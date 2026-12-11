# Area — sdw-fixer
<!-- sdw-constitution:managed area:sdw-fixer -->
## Current state

<!-- sdw-constitution:agent-state area:sdw-fixer -->
<!-- synthesized-through: 21 -->
`sdw-fixer` is the single remediation authority for review, verification, and ship
loops: it scores one findings batch once, sweeps defect-class siblings, applies surgical
edits, and reports structured results.

- Intake validation requires project-relative `file` paths (no absolute paths, no `..`),
  a non-empty rule, and non-empty evidence per finding; malformed entries halt with exit
  `1` and zero file mutations.
- Scoring is deterministic per batch (`critical` 100, `high` 75, `medium` 50, `low` 25,
  missing 50), and fixes apply in descending score order with every finding named in the
  log.
- Context gathering greps the repository for defect-class siblings (capped at 50 hits)
  and queries `sdw-memory` per finding through the central wrapper, caching hints per
  defect class within the batch and recording `sourcesConsulted` or `consult-skipped`
  per finding.
- Deterministic trivial patches apply at finding lines and verified sibling lines across
  all files in the batch, with run-own artifacts excluded; anything else becomes a
  `skipped` entry carrying path and reason.
- `--dry-run` mutates nothing while still producing the scored plan, and a defect class
  is never closed with an unrecorded surgical sibling in scope.
- The JSON report carries `batchId`, `fixed`, `skipped`, `covered`, `comments`,
  `amendments`, `wouldFix`, `learned`, `verification`, and `reportPath`; an optional
  Markdown round report carries the same round for humans.
- Resolution comments are emitted per fixed thread for the caller to post, unfixed
  threads stay open, and every deviation from the scored plan is recorded as an
  amendment with reason and evidence.
- One deduplicated knowledge entry per fixed defect class is recorded through
  `sdw-memory` after verification, skipped under `--dry-run`, `--no-learn`, or failed
  verification; the `--verify` command runs when given and otherwise records
  verification as `skipped`.
- Reviewer and fixer stay separate and never self-approve; the caller commits
  fixer-touched files plus the traps file when a new row is learned.
<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00032 | SDW Fixer Skill — Shared Findings Intake, Context-Aware Remediation, and Result Reporting |
<!-- /sdw-constitution:managed -->
