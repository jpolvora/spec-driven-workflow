# Area — sdw-fixer-skill
<!-- sdw-constitution:managed area:sdw-fixer-skill -->
## Current state

Fix remediation in SDW is currently fragmented across three call sites with incompatible contracts. Step 4 verification retries surgical edits inline, Step 7 `sdw-code-review --fix` handles only deterministic hygiene (`debugger` removal), while Step 8 `sdw-ship-pr` delegates to an unset `reviewFixCommand` that reports `review_pending` when threads remain. Each path re-implements scoring, context lookup, sibling sweeping, verification, plus reporting with different shapes, inflating token spend through repeated diff reads plus duplicated prompts.

This specification introduces `sdw-fixer`, a shared standalone skill under `skills/sdw-fixer/` following the 3-tier progressive disclosure standard. The skill accepts a findings list (file path, line, rule identifier, evidence snippet, severity hint), scores the batch once, queries repository code for defect-class siblings, consults product knowledge exclusively through the `sdw-memory` wrapper (traps/files/vault with consult-skipped accounting), applies surgical edits, records verified learnings back through `sdw-memory`, then emits a structured result report consumed by orchestrator dispatch, local fix loops, plus ship convergence.

### Design Intent

Establish a single remediation authority so review, verification, plus delivery converge through one deterministic contract. Preserve lean context budgets through batch intake (one invocation per finding set), file-scoped evidence loading, filtered memory lookup by defect class, deterministic trivial fixes before agent reasoning. Keep reviewer versus fixer separation to avoid self-approval bias.

## Delivered by

| Prefix | Slug |
|---|---|
| 00032 | 00032-sdw-fixer-skill |
<!-- /sdw-constitution:managed -->
