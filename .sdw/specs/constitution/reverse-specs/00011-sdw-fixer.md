---
id: "00011"
slug: "00011-sdw-fixer"
title: "sdw-fixer reverse specification"
source: "local"
status: "draft"
specDate: "2026-12-18"
type: "feature"
---
# sdw-fixer reverse specification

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

Goal: `sdw-fixer` is the single remediation authority for review, verification, and ship

Why: The Product Constitution records the current behavior of sdw-fixer.

User-visible change: `sdw-fixer` is the single remediation authority for review, verification, and ship

Scope: Current-state behavior recorded in the Product Constitution for sdw-fixer.

Out of scope: Superseded behavior, history, and implementation details not recorded in the Product Constitution.

Human-owned decisions: The Product Constitution for sdw-fixer is the current-state source of truth.

## Implementation Plan

Provenance: experimentally generated from the Product Constitution.

### Design Intent

Establish a self-contained current-state specification for sdw-fixer that a builder can use without the original material.

### Steps

1. Preserve the current-state behavior recorded in this specification as the acceptance target for a builder.
   Done when: the delivered behavior matches the current-state description and acceptance criteria.
2. Have a builder produce the recorded behavior as a separate deliverable, keeping this specification's acceptance criteria satisfied.
   Done when: the acceptance criteria and negative scenarios pass.
3. Keep the generated specification authoring-valid through validation.
   Done when: `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` reports PASS.

Exact files and symbols:
- `skills/sdw-spec/scripts/validate_spec.cjs`

### Acceptance criteria

- The system shall provide a standalone skill `sdw-fixer` under `skills/sdw-fixer/` following the 3-tier progressive disclosure standard.
- The system shall implement `sdw-fixer` with zero external runtime dependencies using Node.js 22 standard library only.
- When fixer receives a findings list, the system shall validate each entry for file path, rule identifier, plus evidence reference.
- When validation succeeds, the system shall score findings through deterministic severity rubric.
- When context gathering starts, the system shall search repository code for defect-class siblings through grep lookup.
- When context gathering starts, the system shall consult memory backends through `sdw-memory` plus record consult-skipped status for unavailable backends.
- The system shall apply surgical edits limited to finding scope including verified sibling hits.
- When remediation completes, the system shall execute verification suite through configured test command.
- When verification passes, the system shall emit JSON result report with per-finding status plus learned entries.
- Where dry-run flag is set, the system shall simulate fixes without mutating tracked files.
- If verification fails, then the system shall halt with non-zero exit preserving partial report.
- When `sdw-orch` reaches review remediation, the system shall delegate remediation task to `sdw-fixer` through subagent brief.
- When `sdw-ship-pr` detects active threads, the system shall delegate remediation to `sdw-fixer` through CLI invocation.
- The system shall register `sdw-fixer` intents in `sdw-router` routing table.
- The system shall route all memory reads plus writes through `sdw-memory` instead of direct store access.

### Architecture & stack

- Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

### Business rules

- The fixer is the single remediation authority for findings from review, verification gates, and ship preparation. Every fixed finding carries a regression test where behavior changes and a re-audit of producers and consumers. Findings that are not fixed are reported back with reasons; no unexplained scope expansion.

### Features / behavior

- Consumes structured finding envelopes and produces fix summaries and evidence. Supports review, verification, and ship remediation rounds with bounded attempts.

### Data & state

- Reads finding envelopes, diffs, and evidence files; writes fix summaries through caller-provided paths with no dedicated persistent state.

### Configuration

- Fixer role model and effort resolve through `llmConfig.fixer` in `.sdw/config.json`.

### Interfaces

- `node skills/sdw-fixer/scripts/sdw_fixer.cjs` CLI and the finding intake/report contract in `skills/sdw-fixer/references/fixer_protocol.md`.

### Constraints

- Node.js >=22.20.0 <23 standard library only with zero runtime npm dependencies. Fixes remain scoped to declared findings and preserve unrelated work.

### Vocabulary

- **Fixer**: single remediation authority for review, verification, and ship findings.
- **Fix round**: bounded attempt to resolve findings with evidence.

### Acceptance Criteria

- AC1: The system shall provide a standalone skill `sdw-fixer` under `skills/sdw-fixer/` following the 3-tier progressive disclosure standard.
- AC2: The system shall implement `sdw-fixer` with zero external runtime dependencies using Node.js 22 standard library only.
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
- AC16: The sdw-fixer system shall the fixer is the single remediation authority for findings from review, verification gates, and ship preparation. Every fixed finding carries a regression test where behavior changes and a re-audit of producers and consumers. Findings that are not fixed are reported back with reasons; no unexplained scope expansion.
- AC17: The sdw-fixer system shall consumes structured finding envelopes and produces fix summaries and evidence. Supports review, verification, and ship remediation rounds with bounded attempts.
- AC18: The sdw-fixer system shall reads finding envelopes, diffs, and evidence files; writes fix summaries through caller-provided paths with no dedicated persistent state.
- AC19: The sdw-fixer system shall fixer role model and effort resolve through `llmConfig.fixer` in `.sdw/config.json`.
- AC20: The sdw-fixer system shall `node skills/sdw-fixer/scripts/sdw_fixer.cjs` CLI and the finding intake/report contract in `skills/sdw-fixer/references/fixer_protocol.md`.
- AC21: The sdw-fixer system shall node.js >=22.20.0 <23 standard library only with zero runtime npm dependencies. Fixes remain scoped to declared findings and preserve unrelated work.
- AC22: The sdw-fixer system shall fixer: single remediation authority for review, verification, and ship findings.
- AC23: The sdw-fixer system shall fix round: bounded attempt to resolve findings with evidence.
- AC24: The sdw-fixer system shall current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- AC25: The sdw-fixer system shall binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

### Invariants & Edge Cases

- Producers: the reverse-specs command generates this file from the Product Constitution bundle alone.
- Consumers: human experimenters reading the generated specifications.
- Ordering keys: router area order determines local numbering, with the project architecture specification first when present.
- Legacy data: summary-only constitution bundles still convert, with missing detail marked as gaps.
- Multi-attempt sequences: a repeated run without the force flag refuses untouched, and forced regeneration swaps only after successful generation.

### Negative scenarios

- A broken constitution link is reported as a gap and conversion continues from the readable remainder.
- A non-empty output directory without the force flag is refused untouched.
- A generated specification that fails authoring validation aborts before the output directory swap.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
