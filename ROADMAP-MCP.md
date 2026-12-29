# ROADMAP: `spec-driven-workflow` CLI + MCP Orchestrator Service

> Status: Exploratory roadmap / brainstorm only (not an approved specification or implementation order).

## Goal

Turn `spec-driven-workflow` into a project-scoped CLI + MCP orchestrator service (`sdw`) running against a repository root so any host agent (`dsh`, `opencode`, `antigravity`, `codex`, `claude`, etc.) can coordinate long-running execution workflows across multiple agents, guided by a dedicated `skills/sdw-mcp/` skill.

## 1. Scope Boundary: Host-Local vs. MCP

Start narrow. Only stateful, long-running, or parallel workflows belong behind the MCP daemon:

| Surface | Skills / Workflows | Rationale |
|---|---|---|
| **MCP Server (4 tools)** | `sdw-run`, `sdw-batch`, `sdw-verify`, `sdw-watch-verify` | Stateful, long-running, require single-writer locks, background supervision, and cross-agent event coordination. |
| **Host-Local (ad-hoc skills)** | `sdw-spec`, `sdw-config`, `sdw-doctor`, `sdw-cleanup`, `sdw-project`, `sdw-yolo`, `sdw-retro` | Short-lived, conversational, and interactive; better executed directly by the user's active host agent. |

Note on internal reuse: `sdw-batch --loop` still invokes `sdw_spec.cjs import` internally and `sdw-watch-verify --auto` still invokes `sdw_spec.cjs issue create`, without exposing ad-hoc spec authoring as an MCP tool.

## 2. Core Premise and Two-Channel Constraint

`spec-driven-workflow` already owns deterministic Node.js 22.20+ CommonJS engines and file-based state under `.sdw/state/`. The MCP server is a **thin transport and job-supervision facade** over those scripts, not a second orchestrator.

Two existing execution channels operate behind MCP:

1. **`sdw_runner.cjs` channel (daemon-autonomous):** The daemon spawns per-role CLIs (`agy`, `opencode`, `dsh`, `claude`, `agent`, `muse`) directly using the sanitized environment and command shapes in `skills/sdw-run/scripts/sdw_runner.cjs`. Any MCP client can start a run or batch and detach.
2. **Host-native channel (pull-based handoff):** MCP servers cannot reliably push subagent calls back into arbitrary host CLIs (MCP Sampling lacks universal tool-execution support). Instead, the daemon pauses on exit `4`/`5` and returns `{ status: "awaiting_dispatch", envelope }`; the connected host agent spawns its native subagent, then calls `sdw_run(action: "task_finish")`.
3. **Hybrid per-role routing:** One run can mix channels (for example, host agent drives `implement`, while the daemon dispatches `judge` and `reviewer` via `sdw_runner.cjs`).

## 3. Server Topology (Recommended: Project-Scoped Daemon + Bridge)

1. **Option A: Pure stdio MCP per client.** Simplest to build, but background jobs die when a chat closes and concurrent agents share no writer lock.
2. **Option B: Project-scoped daemon + thin stdio/HTTP bridge (Recommended).** One daemon per repo (`sdw start` or auto-spawned on first `sdw mcp` call), advertising its port/socket and bearer token in gitignored `.sdw/state/server.json`. Hosts connect via `sdw mcp` (stdio proxy) or Streamable HTTP/SSE on `127.0.0.1`. Survives client disconnects, serializes mutating runs, and fans out lifecycle events to observers.
3. **Option C: Single machine-wide daemon across all repos.** Higher operational complexity, cross-repo blast radius, and harder per-repo version pinning.

## 4. MVP MCP Surface (4 Domain Tools + Read-Only Resources)

Keep the tool surface compact to avoid host context bloat:

1. **`sdw_run`**: `plan` (`--dry-run`), `start`, `resume`, `status`, `task_next`, `task_finish`, `cancel`, `sandbox_promote` (wraps `skills/sdw-run/scripts/sdw_run.cjs`).
2. **`sdw_batch`**: `plan`, `start` (`--turbo`, `--loop`), `resume`, `status`, `pause`, `cancel` (wraps `skills/sdw-batch/scripts/sdw_batch.cjs`).
3. **`sdw_verify`**: `plan`, `probe_run`, `report` (wraps `skills/sdw-verify` isolated verification probes).
4. **`sdw_watch_verify`**: `start`, `stop`, `status`, `findings`, `approve_issue` (coordinates `skills/sdw-watch-verify` isolated `/tmp` probes and feeds `sdw-batch --loop`).

Read-only **MCP Resources** (powered by `skills/sdw-monitor/scripts/sdw_monitor.cjs` and daemon state) for low-overhead inspection without adding extra tools:

- `sdw://status` (project snapshot: active runs, batches, sandboxes, writer lease)
- `sdw://runs/{runId}` (run state and current step/envelope)
- `sdw://batches/{batchId}` (batch queue manifest and item states)
- `sdw://events` (lifecycle transition stream: `run_started`, `step_changed`, `task_completed`, `run_paused`, `run_failed`, `run_finished`, `batch_advanced`, `batch_finished`)

## 5. Companion Guide Skill (`skills/sdw-mcp/`)

MCP JSON schemas validate parameters, not workflow policy. Ship a 3-tier companion skill following `AGENTS.md` §3:

1. **Tier 1 (`skills/sdw-mcp/SKILL.md`, ≤ 120 lines):**
   - References `sdw-rules` (plan before change, explicit authorization, zero work loss).
   - Defines the host-local vs. MCP boundary so agents never try to route ad-hoc `sdw-spec` authoring through MCP.
   - Provides the 4-tool call matrix, pre-flight checklist (`plan` before `start`, explicit confirmation), and the host-native `awaiting_dispatch` -> subagent -> `task_finish` loop.
2. **Tier 2 (`skills/sdw-mcp/references/mcp_protocol.md`):**
   - Full parameter schemas, error codes, daemon lifecycle (`sdw start|status|stop|mcp`), and MCP config snippets per host (`dsh`, `opencode`, `antigravity`, `codex`, `claude`).
3. **Tier 3 (`skills/sdw-mcp/scripts/` + `bin/sdw.cjs`):**
   - Zero-dependency Node.js 22.20+ JSON-RPC 2.0 MCP server (stdio proxy + `node:http` project daemon) and `sdw setup --host <name>` wiring helper.
4. **Router precedence (`skills/sdw-router/SKILL.md`):**
   - When the project MCP server is reachable, `sdw-run`, `sdw-batch`, `sdw-verify`, and `sdw-watch-verify` route through `sdw-mcp`; when unavailable, fall back seamlessly to local CLI skills.

## 6. Multi-Agent Coordination and Safety Guarantees

1. **Single-writer lease, multi-reader observers:** One mutating `sdw_run` or `sdw_batch` writer per primary worktree; `sandbox` runs and read-only watchers (`sdw_verify`, `sdw_watch_verify`, `sdw://status`) run concurrently.
2. **In-daemon event bus:** Emit the 8 `sdw-monitor` lifecycle events directly on state transitions, removing polling lag for `sdw-watch-verify` while keeping `.sdw/state/*.json` as the file-based source of truth.
3. **Zero runtime dependencies:** Build on Node.js 22.20+ standard library only (`node:http`, `node:net`, `child_process`, `fs`), preserving `skills/sdw-rules/references/product_guarantees.md`.
4. **Authorization gates:** Mutating tools require `plan` + explicit user authorization (`confirm: true`); spec import/authoring never triggers execution.
5. **Localhost security & dirty-tree protection:** Bind strictly to `127.0.0.1` (or Unix domain socket `0600`) with a per-launch random token in gitignored `.sdw/state/server.json`; background daemon runs default to `--sandbox` or enforce a clean-tree preflight.

## 7. Phased Milestones

1. **Phase 1: Core CLI + MCP Daemon (`sdw_run`, `sdw_batch`, `sdw://status`)**
   - Add `bin: { "sdw": "bin/sdw.cjs" }` to `package.json`.
   - Implement zero-dep project daemon + `sdw mcp` stdio bridge + `.sdw/state/server.json` lock/token.
   - Wire `sdw_run` and `sdw_batch` (both `sdw_runner.cjs` autonomous mode and host-native `awaiting_dispatch` envelope handoff).
   - Ship `skills/sdw-mcp/` (Tier 1–3) and `sdw setup --host <name>`.
2. **Phase 2: Parallel Verification & Event Bus (`sdw_verify`, `sdw_watch_verify`, `sdw://events`)**
   - Add in-daemon lifecycle event bus backing `sdw://events`.
   - Expose `sdw_verify` and `sdw_watch_verify` with isolated `/tmp` probes and manual-approval vs. `--auto` issue filing feeding `sdw-batch --loop`.
   - Add `sdw-router` MCP-aware routing with local CLI fallback.
3. **Phase 3: Hardening & Multi-Host Ergonomics**
   - Multi-host envelope claiming (lease renewal/timeout when a host disconnects mid-task).
   - Optional local read-only dashboard endpoint reusing `sdw-monitor` snapshots.
   - Re-evaluate whether any additional read-only tools are needed based on real usage.
