# sdw-monitor Contract

`sdw-monitor` is a strictly read-only projection over existing SDW state, sandbox entries, git metadata, and host process listings. It uses Node.js >= 22.20 standard library modules only (`fs`, `path`, `child_process`) with zero runtime dependencies.

## Read-Only Guarantee

- Never writes, creates, renames, deletes, or locks any file under `--root`, `{stateDir}`, `{sandboxDir}`, or `.git`.
- Polling cache (`mtimeMs` + `size` keyed by absolute file path) lives strictly in memory and is discarded on exit.
- Legacy state records missing optional fields (`parallelDag`, `batchId`, `mode`, `dagTasks`, `errors`) normalize safely with defaults.
- Corrupt or partially written state files record a warning entry without aborting other runs or crashing `--watch`; parsing is retried when `mtimeMs` or `size` changes.
- Missing `.sdw/` directories, non-git folders, and unavailable process listing commands degrade cleanly with empty arrays and explicit notices.

## CLI Flags

| Flag | Default | Description |
|---|---|---|
| `--once` | default | Collect and print one snapshot, then exit `0`. |
| `--watch` | off | Poll repeatedly until interrupted (`SIGINT`/`SIGTERM`). |
| `--interval <seconds>` | `10` | Polling interval in seconds (must be a finite number `> 0`). |
| `--until <event>` | none | Poll until `<event>` is observed, print it, and exit `0`. |
| `--timeout-ms <ms>` | none | Maximum wait time for `--until` before exiting non-zero. |
| `--json` | off | Emit pure JSON snapshot output (`--once` / `--watch`). |
| `--ndjson` | off | Emit newline-delimited lifecycle transition event JSON objects. |
| `--root <path>` | cwd | Target project root directory. |
| `--state-dir <path>` | `{root}/.sdw/state` | Override run/batch state directory. |
| `--sandbox-dir <path>` | `{root}/.sdw/sandbox` | Override sandbox directory. |

## Snapshot Schema (`--json`)

```json
{
  "timestamp": "2026-12-23T06:00:00.000Z",
  "root": ".",
  "stateDir": ".sdw/state",
  "sandboxDir": ".sdw/sandbox",
  "runs": [],
  "batches": [],
  "git": {
    "available": true,
    "branch": "feature/example",
    "dirtyFiles": [],
    "checkpoints": [],
    "worktrees": []
  },
  "sandboxes": [],
  "processes": {
    "heuristic": true,
    "available": true,
    "items": []
  },
  "warnings": []
}
```

- `runs`: normalized `*.state.json` entries sorted by `updatedAt` descending (`runId` tie-break).
- `batches`: normalized `batch-*.json` manifests sorted by `updatedAt` descending (`batchId` tie-break).
- `processes.heuristic`: always `true`. Process matching inspects command names/args for `node`, `opencode`, `agy`, and `cursor` as best-effort operator hints only.

## Lifecycle Events (`--ndjson` / `--until`)

Each event emits as a JSON object with `timestamp` (UTC ISO-8601), `event`, `type` (alias of `event`), and event-specific metadata (`runId` or `batchId`, previous/current values).

| Event | Trigger |
|---|---|
| `run_started` | New `runId` appears in state directory |
| `step_changed` | Run `step` value changes between polls |
| `task_completed` | A task within a run transitions to `completed` |
| `run_paused` | Run `status` transitions to `paused` |
| `run_failed` | Run `status` transitions to `failed` |
| `run_finished` | Run `status` transitions to `completed` (or `finished`) |
| `batch_advanced` | Batch `currentIndex` advances between polls |
| `batch_finished` | Batch `status` transitions to a terminal status (`completed`, `completed_with_errors`, `failed`, `halted`) |

## Exit Codes

- `0`: snapshot succeeded (`--once`), watcher stopped cleanly, or `--until` observed the requested event.
- `1`: invalid CLI arguments (e.g., non-positive/non-numeric `--interval`, unknown `--until` event, invalid `--timeout-ms`).
- `124`: `--until` timed out before observing the requested event.
