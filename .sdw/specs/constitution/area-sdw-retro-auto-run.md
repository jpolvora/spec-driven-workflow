# Area — sdw-retro-auto-run
<!-- sdw-constitution:managed area:sdw-retro-auto-run -->
## Current state

### Problem

`sdw-retro` works but `sdw-orch` never runs it: the orchestrator prints an advisory command after a run completes, so a bad delivery or a bad command sequence is only reviewed if the operator remembers.

The spec 00042 run shows what that costs. While the run was paused at Step 4, the operator invoked `sdw-orch run` again instead of `resume`. The orchestrator silently created a second run state (`run-1792612060368`), re-dispatched `task-1` against a specification that already had an accepted task, and left the duplicate state behind. Nothing in the run output, the state, or the retrospective flagged it. Only the duplicated artifact directory revealed the slip.

Three gaps follow:

1. `run` has no guard against starting a second run while another run for the same specification is still open.
2. The retrospective inspects one selected run, so a leftover sibling run can never surface as a signal.
3. The retrospective refuses host transcripts outright, so the command that caused the duplicate is invisible: it lives in the session transcript, not in run state.

### Proposal

1. Auto-run: when a run reaches `completed` and `retro.enabled` is `true`, the orchestrator executes `sdw-retro` for that run, records the outcome in `state.retro`, and prints the report location. Failure is recorded and never turns a completed delivery into a failed one.
2. Start guard: `run` refuses to create a new run when the same specification already has a run that is not `completed` or `failed`. The refusal names the existing run id and points to `resume --run-id <runId>`; `--new-run` overrides for an intentional restart.
3. Leftover-run signal: the retrospective compares the selected run against the other run states for the same specification and reports every sibling that never reached a terminal status.
4. Transcript input: the retrospective accepts transcript files, configured through `retro.transcripts` or passed with `--transcript`, and scans them line by line for orchestrator command signatures. The report cites file and line only; transcript bodies are never copied into the report.

### Scope

- `skills/sdw-orch/scripts/sdw_orch.cjs`: completion hook that runs the retrospective and records `state.retro`; the start guard in the `run` path.
- `skills/sdw-retro/scripts/retro.cjs`: optional transcript inputs, sibling run comparison, and the `leftover_run`, `repeated_run_invocation`, and `transcript_unreadable` signals.
- `skills/sdw-retro/SKILL.md`, `skills/sdw-retro/references/retro_protocol.md`, `skills/sdw-retro/references/candidate_contract.md` when the input contract changes.
- `skills/sdw-config/references/config_spec.md`, `.sdw/config.json`, `.sdw/config.schema.json`: `retro.enabled` and `retro.transcripts`.
- Tests: `tests/sdw_orch_retro.test.cjs` for the hook and the guard, `tests/sdw_retro.test.cjs` for the signals.

## Delivered by

| Prefix | Slug |
|---|---|
| 00045 | 00045-sdw-retro-auto-run |
<!-- /sdw-constitution:managed -->
