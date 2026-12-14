# Area — sdw-retro
<!-- sdw-constitution:managed area:sdw-retro -->
## Current state

<!-- sdw-constitution:agent-state area:sdw-retro -->
<!-- synthesized-through: 99 -->
`sdw-retro` reviews one completed `sdw-run` run after delivery, reporting deterministic
friction signals and evidence-bound improvement candidates from run state, step
artifacts, and named transcripts.

- When `retro.enabled` is `true`, `sdw-run` runs the retrospective automatically and
  records the outcome in `state.retro`; a retro failure never changes the completed
  status or exit code of the run.
- When `retro.enabled` is `false` or absent, `sdw-run` prints the advisory command only
  and the operator starts the retrospective explicitly.
- Inputs are the run state file, the step artifacts it declares, and transcripts named
  by `retro.transcripts` or `--transcript`, nothing else; unconfigured host transcripts
  and agent chat logs stay excluded and are reported as excluded inputs.
- Missing declared artifacts are recorded as absences; the report never synthesizes
  their content, and it writes both `<runId>.retro.md` and `<runId>.retro.json` inside
  the run artifact directory.
- Transcript location resolves configured inputs first, then a bounded environment-facts
  finder over host session locations, then a captured fallback file written from this
  session messages; the finder prints JSON metadata only, never transcript content.
- Configured transcripts are scanned line by line and zstd frames decode in memory; the
  report cites path and line numbers only and never copies transcript line bodies.
- The `leftover_run` signal names a sibling run state of the same specification that
  never reached a terminal status, with its run id, status, and age.
- The `repeated_run_invocation` signal fires only on actual `sdw-run run` invocations
  for the same `--spec` with no `resume` between them, so quoted command mentions in
  agent messages do not count.
- The `transcript_unreadable` signal records a named transcript that does not exist,
  cannot be read, or is not decodable text, and the command still exits `0`.
- Candidates are complete, evidence-cited judgments ordered `critical` to `low` and
  accepted only by the deterministic candidate validator; a report with signals and no
  candidates is valid for a smooth delivery.
- A memory candidate carries an `sdw-memory` record draft and the retrospective never
  records it; the retrospective applies no changes and never edits `skills/` directly,
  routing accepted candidates to a specification, a memory record, or an operator edit.
- Verified-delivered tracker issues close when the delivering pull request merges
  into the integration branch.
- Review-loop exhaustion recovery is documented in the run and batch protocols: a
  run paused at the review ceiling resumes with `--review-max-iterations`.
- Worker dispatch prompts pin environment determinism: Node 22 via nvm, a clean
  `NODE_TEST_CONTEXT` for nested test runs, and memo PATH presence (recorded skip
  when absent), so worker evidence is reproducible across hosts.
- A truncated Step 5 judge diff completes through the formalized split-judge:
  subset criteria/diff/verdict artifacts carved from the uncapped diff, with the
  capped diff never reused as a subset source.
- Pull-request descriptions are updated through the REST pulls endpoint after the
  GraphQL Projects deprecation.
- `task finish` accepts an evidenced no-change completion (success status, empty
  `filesChanged`, non-empty `noChangeReason`, unchanged tree verified against the
  dispatch baseline) for tasks already satisfied before dispatch.
- The session transcript finder searches the OpenCode data directory roots, so
  the current OpenCode session transcript is found instead of missed (00129).
<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00045 | Automatic Retrospective After Delivery and Operational-Slip Detection |
| 00047 | Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives |
| 00048 | Transcript Signal Precision — Command Shape and Repeated Invocation Matching |
| 00049 | Agent-Agnostic Transcript Discovery — Environment Facts and Bounded Search |
| 00079 | SDW Retro Autonomous Candidate Generation and Pipeline Execution Learning |
| 00109 | Retro RETRO-003: close verified-delivered tracker issues on integration-branch merge |
| 00110 | Retro RETRO-004: host AGENTS.md add website/docs sync and island regeneration rule (host-only, no product skill change) |
| 00111 | Retro RETRO-005: document review-loop exhaustion recovery (--review-max-iterations resume) in run/batch protocols |
| 00119 | Retro RETRO-101: formalize split-judge completion for truncated Step 5 diffs |
| 00121 | Retro RETRO-103: update PR descriptions via REST pulls endpoint (GraphQL Projects deprecation) |
| 00122 | Retro RETRO-104: pin worker environment determinism (Node 22, clean NODE_TEST_CONTEXT, memo PATH) in dispatch prompts |
| 00123 | Retro RETRO-105: allow no-change task completion in task finish for already-satisfied tasks |
| 00129 | sdw-retro: session transcript finder misses the current OpenCode session (roots exclude the opencode data directory) |
<!-- /sdw-constitution:managed -->
