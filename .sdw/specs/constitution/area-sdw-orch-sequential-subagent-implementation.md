# Area — sdw-orch-sequential-subagent-implementation
<!-- sdw-constitution:managed area:sdw-orch-sequential-subagent-implementation -->
## Current state

Step 4 of the `sdw-orch` pipeline is the step that turns a Step 3 DAG plan into working product code. Its original design intent was to hand each DAG task to its own well-instructed worker agent, one task at a time, and to accept the task only when that worker returned verifiable evidence. The current implementation (spec 015, `implementation.mode: handoff`) does not deliver that. It renders one prompt file per DAG task in a single pass, sets `awaiting_implementation`, exits with code 4, and leaves everything else to prose in the run log. Nothing in the CLI enforces that work happens through isolated workers, one at a time, or in dependency order. A run can therefore be completed by a single agent editing files inline, by two workers racing in the same tree, or by submitting evidence for unrelated edits, and Step 5 will still score the result as conformant.

Concrete defects of the current Step 4:

1. **Sequentiality is unenforced.** Every task prompt is written upfront and `task finish` accepts any task whose DAG dependencies are `completed`, so ordering and one-at-a-time execution exist only in documentation. Two workers can be told to implement `task-1` and `task-2` simultaneously.
2. **Prompts are not self-sufficient instructions.** There is no file scope fence, no prohibition on `git push` / `git branch` / worktree operations, no prohibition on recursive subagent spawning, no visibility of the remaining (unassigned) criteria, no context from already-accepted tasks, and `contextPrompt` restates criteria already listed above it.
3. **The evidence template invites fabrication.** The template embedded in every prompt pre-fills a `"status": "passed"` test entry and a `filesChanged` list derived from `targetFiles`, so a worker that wrote no code and ran no test is presented with a passing, complete-looking evidence file to copy.
4. **Evidence cannot express failure.** A worker that implemented half of its criteria, or hit a decision it cannot make, has no way to say so in band; the only outcomes are a fabricated success or silence.
5. **There is no staleness check.** Because the primary-agent mode runs in the shared working tree, a task can be accepted on uncommitted edits produced by an earlier task that touched the same file.
6. **There is no release path.** Nothing records which task a worker currently owns, and nothing can return a task to the queue, so a worker that dies leaves the run unable to progress without hand-editing run state.
7. **Resume is order-blind.** `resume` prints one generic `task finish` command for all tasks, never re-emits a lost task brief, and cannot tell the operator which task is in flight.
8. **Naming and documentation drift.** `handoff` describes a mechanism the step does not implement, while the orchestrator protocol and skill description claim a "subagent context fencing and dispatch" capability that has no code behind it.

This specification replaces the primary-agent execution path with an explicit sequential dispatch protocol:

1. **`implementation.mode: subagent` (default).** `handoff` is removed, not aliased. The CLI becomes the sequencer: `task next` yields exactly one dispatch envelope and marks that task `dispatched`; `task finish` accepts only the dispatched task; `task abandon` releases it back to the queue. Two concurrent or out-of-order workers are rejected deterministically.
2. **Well-instructed envelope.** Each dispatch renders a fresh prompt containing the verbatim assigned criteria, the ids of the remaining criteria, target files, a scope fence, dependency context from accepted tasks, explicit prohibitions, an honest evidence schema, a report contract, and the finish command. A `subagentBrief` tells the host agent to spawn exactly one worker for that envelope.
3. **Honest evidence and corroboration.** Evidence carries a required `status` field; `task finish` accepts only `success`, and only when at least one `filesChanged` path differs from the baseline captured at dispatch, so a task cannot ride on a previous task's uncommitted edits.
4. **Explicit recovery.** `task abandon --reason` returns an owned task to `pending` and records why, and a re-dispatch prompt carries the partial progress already in the tree, so a lost worker costs one command instead of state surgery.
5. **Harness-agnostic dispatch.** The CLI never spawns subagents. It emits the envelope and the brief; the host agent performs the spawning using whatever the harness offers. Harnesses without subagent support execute the same envelope in a fresh context and keep the one-at-a-time contract.

`implementation.mode: command`, the verification gates, and exit codes are unchanged by this specification. The evidence schema gains one required field (`status`).

### Design Lineage

The `workflow-skills` framework (`ws-spec-to-pr`: `STEP-DISPATCH.md`, `WORKER-TURN-RULES.md`, `scripts/build_dispatch_context.cjs`, `scripts/worker_liveness_check.cjs`) was reviewed for inspiration only. Three ideas were cheap enough to adopt: an explicit evidence `status` so a failing worker fails in band instead of silently withholding completion; a re-dispatch prompt that carries prior partial progress; and corroborating evidence against the dispatch moment rather than against the tree as a whole. That framework's heavier machinery — byte-budgeted prompt manifests, SHA-256 prompt audit chains with revisions, append-only telemetry streams, liveness markers with configurable windows, model provenance, and pre-dispatch artifact gates — was deliberately not adopted: SDW DAG plans are small, run state is already the single source of truth, and each of those mechanisms would add a second store, extra commands, and new configuration for a problem this step does not have.

### Design Intent

The value of Step 4 is not that prompts exist; it is that implementation work is dispatched, isolated, ordered, and corroborated. Making the CLI the sequencer moves the invariant from prose into deterministic state transitions that a test can assert: one active dispatch, monotonic dependency order, and evidence that cannot be satisfied by someone else's edits. Keeping the worker a host-agent responsibility preserves harness and vendor agnosticism — the envelope is plain markdown plus JSON, so the same contract works with a subagent tool, a fresh chat, or a terminal hand-off. The change is deliberately breaking under the repository policy: `handoff` is rejected with remediation rather than shimmed, because a silently retained alias would preserve exactly the ambiguity this step is supposed to remove.

## Delivered by

| Prefix | Slug |
|---|---|
| 00028 | 00028-sdw-orch-sequential-subagent-implementation |
<!-- /sdw-constitution:managed -->
