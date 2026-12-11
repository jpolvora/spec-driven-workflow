# Area — fresh-context-subagent-code-review-fix-loop
<!-- sdw-constitution:managed area:fresh-context-subagent-code-review-fix-loop -->
## Current state

In the Spec-Driven Workflow orchestrator (`sdw-run`), Step 7 (Code Review) evaluates code changes following task implementation (Step 4), conformance scoring judge evaluation (Step 5), and the delivery commit (Step 6). Currently, Step 7 executes shallow static regex checks via `sdw_code_review.cjs` synchronously inside the orchestrator process, coupled with an automated fix loop limited to basic regex replacements. This approach introduces two critical deficiencies: first, the host orchestrator session accumulates extensive conversation turns, implementation reasoning, and confirmation bias from earlier steps; second, regex-based linters cannot evaluate semantic correctness, architectural regressions, edge-case vulnerabilities, or holistic adherence to repository standards.

This specification introduces a dedicated, fresh-context subagent code reviewer and an autonomous local review-and-fix loop for Step 7. When `codeReview.mode` is set to `"subagent"` (the default), the orchestrator pauses execution and emits a structured dispatch envelope for a newly spawned reviewer subagent. The reviewer executes in an isolated conversation context without inheriting the implementer's or judge's conversation transcript. The reviewer is granted strictly read-only access to the codebase and is prohibited from making file or git mutations.

Both the reviewer and the fixer subagents are strictly injected with the project's authoritative context: repository instruction files (such as `AGENTS.md` or configured project instructions), relevant anti-pattern traps and decisions retrieved via `sdw-memory`, and `sdw-rules` simplicity directives. Every dispatched worker must respect and comply with these enforced business rules, guardrails, and architectural invariants.

Following the review policy of `.github/agentic-code-reviewers-prompt.md`, the reviewer subagent aggregates all occurrences of the same underlying defect class into a single finding thread rather than producing duplicate issues across multiple files. Each finding provides the primary `file:line` anchor, concrete failing evidence, a minimal proposed fix diff, and an aggregated list of all secondary `otherLocations`.

If the reviewer subagent discovers blocking findings, the orchestrator initiates an autonomous local fix loop (analogous to the post-PR review convergence loop in `sdw-ship-pr`, but operating locally on the working tree before PR preparation in Step 8). Remediation is dispatched to a completely separate, context-fresh fixer subagent. To enforce surgical scope enclosure, the fixer subagent is granted write access exclusively to the target files identified in the review findings and verified sibling locations; modifications outside this designated scope fence are strictly prohibited. Once the fixer applies surgical patches and confirms verification commands pass, the orchestrator records a scoped conventional commit, and dispatches a fresh reviewer subagent with clean context to re-evaluate the updated diff. The loop repeats until all blocking findings are resolved or until a configurable iteration ceiling (defaulting to 5 runs) is reached.

### Design Intent

Establish an impartial, rigorous code review and remediation gate between implementation scoring and PR creation. By isolating each review and fix run into a fresh subagent with clean context, the system eliminates transcript pollution and reviewer self-approval bias. Enforcing read-only access for the reviewer and scoped write-only access for the fixer ensures safe, deterministic execution. Requiring defect-class aggregation mirrors production PR review standards, eliminating duplicate chatter and focusing remediation on root causes. Injecting project memory, traps, and repository instructions (`AGENTS.md`, `sdw-rules`, `sdw-memory`) guarantees that all fixes strictly honor repository guardrails, architectural simplicity, and business invariants before PR preparation.

## Delivered by

| Prefix | Slug |
|---|---|
| 00076 | 00076-fresh-context-subagent-code-review-fix-loop |
<!-- /sdw-constitution:managed -->
