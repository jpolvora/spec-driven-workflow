# Area — sdw-fixer
<!-- sdw-constitution:managed area:sdw-fixer -->
<!-- sdw-constitution:agent-state area:sdw-fixer -->
<!-- synthesized-through: 176 -->
## Current state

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

## Acceptance criteria

- AC1: The system shall provide a standalone skill `sdw-fixer` under `skills/sdw-fixer/` following the 3-tier progressive disclosure standard.
- AC2: The system shall implement `sdw-fixer` with zero external runtime dependencies using Node.js 22.20+ standard library only.
- AC3: When fixer receives a findings list, the system shall validate each entry for file path, rule identifier, plus evidence reference.
- AC4: When validation succeeds, the system shall score findings through deterministic severity rubric.
- AC5: When context gathering starts, the system shall search repository code for defect-class siblings through grep lookup.
- AC6: When context gathering starts, the system shall consult memory backends through `sdw-memory` plus record consult-skipped status for unavailable backends.
- AC7: The system shall apply surgical edits limited to finding scope including verified sibling hits.
- AC8: When remediation completes, the system shall execute verification suite through configured test command.
- AC9: When verification passes, the system shall emit JSON result report with per-finding status plus learned entries.
- AC10: Where dry-run flag is set, the system shall simulate fixes without mutating tracked files.
- AC11: If verification fails, then the system shall halt with non-zero exit preserving partial report.
- AC12: When `sdw-orch` reaches review remediation, the system shall delegate remediation task to `sdw-fixer` through subagent brief.
- AC13: When `sdw-ship-pr` detects active threads, the system shall delegate remediation to `sdw-fixer` through CLI invocation.
- AC14: The system shall register `sdw-fixer` intents in `sdw-router` routing table.
- AC15: The system shall route all memory reads plus writes through `sdw-memory` instead of direct store access.

## Architecture & stack

- Current stack choice: Node.js >=22.20.0; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

## Business rules

The fixer is the single remediation authority for findings from review, verification gates, and ship preparation.
Every fixed finding carries a regression test where behavior changes and a re-audit of producers and consumers.
Findings that are not fixed are reported back with reasons; no unexplained scope expansion.

## Features / behavior

Consumes structured finding envelopes and produces fix summaries and evidence.
Supports review, verification, and ship remediation rounds with bounded attempts.

## Data & state

Reads finding envelopes, diffs, and evidence files; writes fix summaries through caller-provided paths with no dedicated persistent state.

## Configuration

Fixer role model and effort resolve through `llmConfig.fixer` in `.sdw/config.json`.

## Interfaces

`node skills/sdw-fixer/scripts/sdw_fixer.cjs` CLI and the finding intake/report contract in `skills/sdw-fixer/references/fixer_protocol.md`.

## Constraints

Node.js >=22.20.0 standard library only with zero runtime npm dependencies.
Fixes remain scoped to declared findings and preserve unrelated work.

## Vocabulary

- **Fixer**: single remediation authority for review, verification, and ship findings.
- **Fix round**: bounded attempt to resolve findings with evidence.

<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00032 | SDW Fixer Skill — Shared Findings Intake, Context-Aware Remediation, and Result Reporting |
| 00212 | fix(tests): keep sdw-fixer memo tests from minting vault projects |
<!-- /sdw-constitution:managed -->
