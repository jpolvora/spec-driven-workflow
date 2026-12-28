# Batch Queue Table

Shows every spec in the batch queue in execution order, its current status and step, timings/elapsed, and the agent/role + effective LLM being used for its active (or last) step. The report is **read-only**: do not write, edit, or mutate repository state, start or resume a batch, or bypass any gate.

In batch mode render both tables: the Batch Queue Table first, followed by the Run Progress & Model Table for the current/active delegated `sdw-run`. The Run Progress & Model Table contract lives in [../../sdw-run/references/status_table.md](../../sdw-run/references/status_table.md) and is not duplicated here.

## Evidence (read-only)

1. `node skills/sdw-batch/scripts/sdw_batch.cjs status` and `node skills/sdw-batch/scripts/sdw_batch.cjs status --json` (batch id, policy flags including `loop` and `autoMerge`, queue order, per-item `spec`, `slug`, `status`, `runId`, `startedAt`, `endedAt`, `durationMs`, `modeDecision`, PR).
2. Active run state `.sdw/state/<runId>.state.json` (for the active item's current step and gate status).
3. `node skills/sdw-run/scripts/sdw_runner.cjs status --json` (active dispatch role/agent/model/effort if running).
4. `node skills/sdw-config/scripts/sdw_config.cjs check --root . --json` (effective `llmConfig` role mapping when no live dispatch record exists).

If a command fails or a state file is missing, emit `-` in the affected cell and note the gap in one line. Never infer values that are not in the collected evidence.

## Output contract

1. Heading / summary line: `Batch <batchId> - <status> (<completed>/<total>, loop: <bool>, autoMerge: <bool>, as of <UTC timestamp>).`
2. Exact columns (one row per queued spec, in queue execution order):

   | # | Spec | Status | Step | Mode | PR | Agent / role | LLM (effort) | Started (UTC) | Elapsed |
   |---|---|---|---|---|---|---|---|---|---|

3. Resolution rules:
   - Keep queue order strictly from `manifest.queue` (`index` ascending).
   - Use recorded item statuses verbatim (`pending`, `awaiting_implementation`, `awaiting_judgment`, `awaiting_merge`, `running`, `blocked`, `completed`, `skipped`, `failed`).
   - Show the active `sdw-runner` dispatch's `agent / role` and `model (effort)` when running; otherwise map the item's current step to its resolved role/agent/model from `sdw-config check --json`, or `-` for queued/completed items with no active role.
   - Render UTC timestamps (`YYYY-MM-DD HH:MMZ`) and human-readable durations (`7ms`, `12.8s`, `2m07s`, `4m38s`). When an item is still running, show its last event and mark it elapsed-as-of a stated timestamp.
   - When a worker finished but `task finish` is blocked by a gate, state that blocked gate explicitly in the Status cell; do not report the item as simply `completed`, and emit a `Blocker cause -> fix:` line naming the cause and the concrete fix.
   - Use project-relative paths only; no absolute OS paths appear in the table.
   - Follow immediately with **Table 2 (Run Progress & Model Table)** for the current/active delegated `sdw-run`, as defined in [../../sdw-run/references/status_table.md](../../sdw-run/references/status_table.md).
