---
id: "501"
slug: 00501-us-501-feat-sdw-batch-sdw-run-sdw-route
title: "feat(sdw-batch,sdw-run,sdw-router): Dual status/progress tables for sdw-batch and sdw-run sessions"
source: github
sourceIssue: 501
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/501
type: feature
status: implemented
specDate: 2026-12-27
---
# feat(sdw-batch,sdw-run,sdw-router): Dual status/progress tables for sdw-batch and sdw-run sessions

**Goal:** Standardize read-only status/progress reporting with **two complementary tables**—a **Batch Queue Table** (`sdw-batch`) and a **Run Progress & Model Table** (`sdw-run`)—and update `sdw-batch`, `sdw-run`, `sdw-router`, and related skills so the right table(s) render automatically based on execution context.

**Why:** Today, status/progress replies vary ad hoc in shape, omit effective LLM role configuration or `sdw-runner` preflight details, or fail to distinguish batch-level queue visibility from single-run step-level visibility. Having two crisp, context-aware, read-only tables gives users immediate visibility into both the ordered batch queue and the active `sdw-run` execution without guessing.

**User-visible change:**
- **When in `sdw-batch` mode** (an active or targeted `sdw-batch` session): render **both tables**—the **Batch Queue Table** first (ordered specs, current status/step, timings/elapsed, agent/role, and effective LLM being used), followed by the **Run Progress & Model Table** for the current/active delegated `sdw-run`.
- **When in `sdw-run` mode** (standalone single-spec run or no active batch): render **only** the **Run Progress & Model Table** (with a `No active batch / run` row plus the 8 effective configured roles when nothing is active).

**Scope:**
- `skills/sdw-batch/references/status_table.md` (new self-contained Tier 2 reference defining the Batch Queue Table contract and the render-both rule for batch mode).
- `skills/sdw-batch/SKILL.md` (link to its Tier 2 status table reference and note that batch mode renders both tables, staying `<= 120` lines).
- `skills/sdw-run/references/status_table.md` (new self-contained Tier 2 reference defining the Run Progress & Model Table contract derived from `sdw-run-status-table.md`).
- `skills/sdw-run/SKILL.md` (link to its Tier 2 status table reference for progress/status responses, staying `<= 120` lines).
- `skills/sdw-router/SKILL.md` and `skills/sdw-router/references/routing_table.md` (route active batch/run progress/status inquiries to render both tables in batch mode or the run table alone in run mode, while preserving `sdw-monitor` routing for `--once`, `--watch`, and `--until` CLI monitoring).
- Related skill cross-references (e.g., `sdw-monitor` documentation if helpful) without duplicating full table specs.
- Targeted unit/contract tests verifying references, line budgets, self-containment, and routing clarity.

**Out of scope:**
- Changing runtime behavior or JSON schemas of `sdw_batch.cjs`, `sdw_run.cjs`, `sdw_runner.cjs`, `sdw_config.cjs`, or `sdw_monitor.cjs`.
- Mutating run state, auto-resuming runs, or bypassing any gate during status reporting.
- Editing unrelated skills or removing the repository-root `sdw-run-status-table.md` file.

**Human-owned decisions:**
- None blocking; follow existing Tier 1/Tier 2 progressive disclosure budgets (`SKILL.md <= 120` lines) and one-way product skill self-containment (no references from `skills/` to repository-root files).

## Implementation Plan

### Prior Work Sweep

Inspected issue #501 (full dual-table contract, acceptance criteria, invariants, negative scenarios, and validation commands); `skills/sdw-batch/SKILL.md`, `skills/sdw-run/SKILL.md`, `skills/sdw-router/SKILL.md`, and `skills/sdw-router/references/routing_table.md`; `skills/sdw-batch/scripts/sdw_batch.cjs`, `skills/sdw-run/scripts/sdw_run.cjs`, `skills/sdw-run/scripts/sdw_runner.cjs`, `skills/sdw-config/scripts/sdw_config.cjs`, and `skills/sdw-monitor/scripts/sdw_monitor.cjs` for existing read-only status surfaces; `skills/sdw-rules/references/skill_source_of_truth.md` and `skills/sdw-rules/scripts/sdw_rules.cjs` (`doctor`, `audit-skills`) for the `<= 120` line budget and self-containment rules; `tests/` for contract-test conventions; and `sdw-run-status-table.md` (the root prompt contract that inspired Table 2; its exact text is preserved in the issue body). Confirmed no `references/status_table.md` exists in `sdw-batch`, `sdw-run`, or `sdw-router`, and no runtime script changes are needed. Queried SDW memory: no conflicting spec or trap was found for status-table reporting.

### Steps

1. **Create self-contained Tier 2 reference `skills/sdw-run/references/status_table.md`.**
   Port the Run Progress & Model Table contract from `sdw-run-status-table.md` into `skills/sdw-run/references/status_table.md` with no references to repository-root files.
   - Done when: `skills/sdw-run/references/status_table.md` defines the read-only evidence collection order, resolution rules, 8-column Run Progress & Model Table output contract, and constraints.

2. **Create self-contained Tier 2 reference `skills/sdw-batch/references/status_table.md`.**
   Define the Batch Queue Table contract (specs in batch execution order, current status/step, timings/elapsed, agent/role, effective LLM being used) and explicitly specify the **dual-table render rule**: in batch mode render the Batch Queue Table first, then the `sdw-run` Run Progress & Model Table for the current/active item.
   - Done when: `skills/sdw-batch/references/status_table.md` defines the Batch Queue Table columns, evidence commands, resolution rules, and references `../../sdw-run/references/status_table.md` without duplicating it.

3. **Wire both contracts into `skills/sdw-batch/SKILL.md` and `skills/sdw-run/SKILL.md`.**
   Update status/progress instructions in both Tier 1 skills to point to their respective Tier 2 references (`references/status_table.md`).
   - Done when: both `SKILL.md` files reference their Tier 2 status table contract and remain `<= 120` lines.

4. **Update `skills/sdw-router/SKILL.md` and `skills/sdw-router/references/routing_table.md` (plus related skill cross-references if needed).**
   Route natural-language progress/status inquiries according to runner context:
   - Active `sdw-batch` session -> render **both** tables (Batch Queue Table + current `sdw-run` Run Progress & Model Table).
   - Standalone `sdw-run` session (or no active batch) -> render **only** the `sdw-run` Run Progress & Model Table.
   - Explicit `sdw-monitor` CLI flags (`--once`, `--watch`, `--until`) -> keep routing to `sdw-monitor`.
   - Done when: `sdw-router` routes all three contexts cleanly without duplicating full table definitions.

5. **Add targeted tests and sync docs if needed.**
   Add or update contract tests asserting `sdw-batch`, `sdw-run`, and `sdw-router` point to the status table references, honor the batch-vs-run render rule, and remain self-contained. If user-facing skill descriptions change, update `docs/index.html` and run `node scripts/build-site.cjs`.
   - Done when: targeted tests, `sdw-rules doctor`, `sdw-rules audit-skills`, and `npm test` pass with exit code `0`.

### Table Selection Rule (When to Render Each)

| Runner context | Tables rendered | Order |
|---|---|---|
| Active or requested `sdw-batch` session | **Both** | 1. **Batch Queue Table** (`sdw-batch`), then 2. **Run Progress & Model Table** (`sdw-run`) for the current/active item |
| Standalone `sdw-run` session (no active batch) | **Run table only** | **Run Progress & Model Table** (`sdw-run`) |
| No active batch and no active run | **Run table only** | **Run Progress & Model Table** with `No active batch / run` row plus the 8 effective configured role rows |
| Explicit `sdw-monitor` CLI call (`--once`, `--watch`, `--until`) | Unchanged | Handled by `sdw-monitor` |

### Table 1: Batch Queue Table (`skills/sdw-batch/references/status_table.md`)

Shows every spec in the batch queue in execution order, its current status and step, timings/elapsed, and the agent/role + effective LLM being used for its active (or last) step.

#### Evidence (read-only)

1. `node skills/sdw-batch/scripts/sdw_batch.cjs status` and `node skills/sdw-batch/scripts/sdw_batch.cjs status --json` (batch id, policy flags including `loop` and `autoMerge`, queue order, per-item `spec`, `slug`, `status`, `runId`, `startedAt`, `endedAt`, `durationMs`, `modeDecision`, PR).
2. Active run state `.sdw/state/<runId>.state.json` (for the active item's current step and gate status).
3. `node skills/sdw-run/scripts/sdw_runner.cjs status --json` (active dispatch role/agent/model/effort if running).
4. `node skills/sdw-config/scripts/sdw_config.cjs check --root . --json` (effective `llmConfig` role mapping when no live dispatch record exists).

#### Output contract

1. Heading / summary line: `Batch <batchId> — <status> (<completed>/<total>, loop: <bool>, autoMerge: <bool>, as of <UTC timestamp>).`
2. Exact columns (one row per queued spec, in queue execution order):

   | # | Spec | Status | Step | Mode | PR | Agent / role | LLM (effort) | Started (UTC) | Elapsed |
   |---|---|---|---|---|---|---|---|---|---|

3. Resolution rules:
   - Keep queue order strictly from `manifest.queue` (`index` ascending).
   - Use recorded `manifest.queue[].status` verbatim (`pending`, `in_progress`, `awaiting_implementation`, `awaiting_judgment`, `awaiting_merge`, `completed`, `already_implemented`, `failed`); never remap an unknown recorded status.
   - Show the active `sdw-runner` dispatch's `agent / role` and `model (effort)` when running; otherwise map the item's current step to its resolved role/agent/model from `sdw-config check --json`, or `-` for queued/completed items with no active role.
   - Render UTC timestamps (`YYYY-MM-DD HH:MMZ`) and human-readable durations (`7ms`, `12.8s`, `2m07s`, `4m38s`).
   - Follow immediately with **Table 2 (Run Progress & Model Table)** for the current/active delegated `sdw-run`.

### Table 2: Run Progress & Model Table (`skills/sdw-run/references/status_table.md`, from `sdw-run-status-table.md`)

You are reporting the live state of a Spec-Driven Workflow (SDW) `sdw-run` execution (standalone or delegated from `sdw-batch`). Produce **one unified table** that combines progress, timings, and the effective LLM agent configuration. The report is **read-only**: do not start, resume, edit, commit, or bypass any run or gate.

#### Collect evidence (read-only, in this order)

Run from `{projectRoot}` and prefer structured JSON where available:

1. `node skills/sdw-batch/scripts/sdw_batch.cjs status` and `node skills/sdw-batch/scripts/sdw_batch.cjs status --json` (active batch id, queue status, started/ended timestamps, per-item step and elapsed).
2. `node skills/sdw-run/scripts/sdw_run.cjs status --run-id <runId> --root .` (current step, 8-step states, active DAG tasks, worktrees, created/updated timestamps). Discover `<runId>` from the batch manifest `.sdw/state/batch-<batchId>.json` or the newest `.sdw/state/run-*.state.json`.
3. Read the run state file `.sdw/state/<runId>.state.json` for exact `startedAt` / `completedAt` per step and any `steps[4].securityGate` or `blockedGate` record.
4. `node skills/sdw-run/scripts/sdw_runner.cjs status --json` for active multi-agent `sdw-runner` dispatch records (role, agent, model, effort, `startedAt`, `lastHeartbeatAt`, `status`, `attempt`, `failureClass`, `recoveryAction`, `timeoutMs`, `stale`).
5. `node skills/sdw-config/scripts/sdw_config.cjs check --root . --json` for `activeProfile`, `enableMultiAgent` (cross-check `.sdw/config.json`), and effective `llmConfig` roles.
6. `node skills/sdw-run/scripts/sdw_runner.cjs preflight --root . --json` for each role's agent adapter and CLI binary.

If a command fails or a file is missing, record `-` for that column and note the gap in one line. Never infer values that are not in the collected evidence.

#### Resolution rules

- **Effective model precedence:** `llmConfig` role override > `activeProfile` > legacy keys > `current`. Always report the resolved `agent`, `model`, and `effort` from `sdw-config check --json`, not raw profile defaults.
- **Role-to-step mapping:** `refine` -> Step 2, `test` and `implement` -> Step 4, `judge` -> Step 5, `reviewer` and `fixer` -> Step 7, `ship` -> Step 8, `retro` -> retro follow-up. If a configured role has no active step, add a trailing row labeled `Follow-up / unassigned (<role>)` so all eight configured roles appear exactly once across the table.
- **Agent / harness CLI column:** use `<agent> / <binary>` from preflight (for example `opencode / opencode`, `antigravity / agy`). Do not include machine-specific absolute binary paths.
- **Timings:** render all timestamps in UTC (`YYYY-MM-DDTHH:MM:SSZ` for step precision, `YYYY-MM-DD HH:MMZ` for coarse status), and durations human-readably (`7ms`, `12.8s`, `2m07s`, `4m38s`). When a step or worker is still running, show its last heartbeat or last event and mark it elapsed-as-of a stated timestamp.
- **Statuses:** use the recorded status verbatim (`skipped`, `completed`, `pending`, `in_progress`, `awaiting_implementation`, `awaiting_judgment`, `awaiting_merge`, `running`, `blocked`, `failed`); never remap an unknown recorded status. When a worker finished but `task finish` is blocked by a gate, state that explicitly in the status cell.
- **No active run:** if no batch or run is active, still emit the table with a single `No active batch / run` row, then list the effective role configuration rows so the model matrix remains available.

#### Output contract

1. First line: `As of <UTC timestamp> (activeProfile: <profile>, enableMultiAgent: <bool>, preflight: <ok>/<n> roles).`
2. **One unified table only**, with these exact columns:

   | Step / item | Status | Role | Agent / harness CLI | Model (effort) | Started (UTC) | Ended / last event (UTC) | Elapsed |
   |---|---|---|---|---|---|---|---|

   Include a top row for the batch (`Batch <batchId> (<current>/<total> <specSlug>)`) when applicable, one row per Step 1-8, a row for each active or recently completed `sdw-runner` dispatch, and trailing rows for any configured roles not bound to a step. Add detail in parentheses inside the Step / item or Status cell instead of adding extra tables.
3. Below the table, at most three short lines:
   - `Status:` one-line state (active / paused / blocked / completed) and what is in flight.
   - `Blocker cause -> fix:` only when a gate or dispatch failed; name the cause and the concrete command or decision needed. Omit otherwise.
   - `Next:` one concrete command or decision.

#### Constraints

- Read-only: no file writes, git mutations, dispatches, or gate bypasses.
- Use project-relative paths and `{projectRoot}` / `{stateDir}` / `{runId}` tokens; no absolute OS paths.
- Ground every noun in SDW contracts (`sdw-batch`, `sdw-run`, `sdw-runner`, `sdw-config`, `sdw-doctor`, `index.specs.md`, EARS ACs); no invented abstractions.
- Keep the table complete but terse; no preamble, recap, or commentary outside the output contract.

### Acceptance Criteria

- AC1: WHEN the user asks for progress or status while an `sdw-batch` session is active, THE `sdw-batch` and `sdw-router` skills SHALL render both tables in order: the Batch Queue Table (`skills/sdw-batch/references/status_table.md`) followed by the Run Progress & Model Table (`skills/sdw-run/references/status_table.md`) for the current/active delegated `sdw-run`, without mutating repository state.
- AC2: WHEN the user asks for progress or status of a standalone `sdw-run` session (no active batch), THE `sdw-run` and `sdw-router` skills SHALL render only the Run Progress & Model Table defined in `skills/sdw-run/references/status_table.md` without mutating repository state.
- AC3: WHEN rendering the Batch Queue Table, THE output SHALL list specs in queue execution order (`index` ascending) with status, step, mode, PR, elapsed/timing, agent/role, and effective LLM (effort) resolved from live `sdw-runner` state or `sdw-config check --json`.
- AC4: WHEN a prompt explicitly invokes `sdw-monitor` (`--once`, `--watch`, `--until`), THE `sdw-router` skill SHALL preserve routing to `sdw-monitor`.
- AC5: WHEN `sdw-batch`, `sdw-run`, and `sdw-router` are audited with `sdw-rules doctor` and `sdw-rules audit-skills`, THE product skills SHALL pass all line-budget (`<= 120` lines), self-containment, and cross-reference checks without referencing repository-root files such as `sdw-run-status-table.md`.
- AC6: WHEN no batch or run is active, THE Run Progress & Model Table contract SHALL require emitting a `No active batch / run` row followed by all eight effective configured role rows.
- AC7: WHEN a worker or step is still running or blocked by a gate, THE status tables SHALL preserve verbatim statuses, UTC timestamps, human-readable durations, and the optional `Blocker cause -> fix:` line.

## Invariants & Edge Cases

- One-way dependency: `skills/sdw-batch/references/status_table.md`, `skills/sdw-run/references/status_table.md`, and their `SKILL.md` files must never load or reference repository-root files (`sdw-run-status-table.md`, `AGENTS.md`, `GLOSSARY.md`). (AC5)
- Tier 1 budget: `skills/sdw-batch/SKILL.md`, `skills/sdw-run/SKILL.md`, and `skills/sdw-router/SKILL.md` must remain `<= 120` lines. (AC5)
- Single source of truth: `skills/sdw-batch/references/status_table.md` defines the Batch Queue Table and references `../../sdw-run/references/status_table.md` for the Run Progress & Model Table instead of duplicating Table 2. (AC1/AC3)
- All eight configured roles appear exactly once across Table 2 (bound to their mapped step or in a trailing `Follow-up / unassigned (<role>)` row). (AC2/AC6)
- No absolute OS paths appear in either emitted table (`Agent / harness CLI` uses `<agent> / <binary>` only). (AC3/AC7)
- Read-only guarantee: reporting status never edits files, mutates run state, runs git writes, dispatches workers, or bypasses gates. (AC1/AC2)

- **Producers & consumers:** `skills/sdw-run-status-table.md` contract (preserved in issue #501) feeds `skills/sdw-run/references/status_table.md`; `skills/sdw-batch/references/status_table.md` consumes `../../sdw-run/references/status_table.md`; `SKILL.md` Tier 1 files consume their Tier 2 references; `sdw-router` consumes the context rule to choose table rendering. (AC1/AC2/AC3/AC5)
- **Ordering keys:** Batch Queue Table rows follow `manifest.queue` `index` ascending; evidence collection follows the numbered read-only command order in the run table contract; in batch mode the Batch Queue Table renders before the Run Progress & Model Table. (AC1/AC3)
- **Legacy data:** The repository-root `sdw-run-status-table.md` is not removed or referenced by product skills; existing `sdw-monitor` CLI flags and JSON outputs stay unchanged. (AC4/AC5)
- **Multi-attempt and failure-after-success sequences:** Repeated status queries produce identical read-only output without mutating state; a status query during a gate pause preserves the blocked status and `Blocker cause -> fix:` line until the gate clears, then renders the resolved status on the next query. (AC7)

### Negative scenarios

- NS1 (AC2, AC7): If any evidence command fails or a state file is missing, the agent MUST NOT infer missing values; it MUST emit `-` in the affected cell and note the gap in one line.
- NS2 (AC7): If a worker finished but `task finish` is blocked by a gate, the agent MUST NOT report the step as simply `completed`; it MUST state the blocked gate explicitly in the status cell and emit `Blocker cause -> fix:`.
- NS3 (AC6): If no batch or run is active, the agent MUST NOT skip the table or report an empty response; it MUST emit `No active batch / run` plus the eight effective role configuration rows.
- NS4 (AC4): Requests explicitly invoking `sdw-monitor` (`--once`, `--watch`, `--until`) MUST NOT be hijacked away from `sdw-monitor`.
- NS5 (AC5): Product skills MUST NOT reference repository-root files such as `sdw-run-status-table.md`, `AGENTS.md`, or `GLOSSARY.md`, and `SKILL.md` files MUST NOT exceed 120 lines.

### Validation

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-rules/scripts/sdw_rules.cjs audit-skills`
- `node skills/sdw-router/scripts/sdw_router.cjs doctor`
- `node skills/sdw-router/scripts/sdw_router.cjs route "status progress of active sdw-batch" --json`
- `node skills/sdw-router/scripts/sdw_router.cjs route "status progress of active sdw-run" --json`
- `npm test`

## Memory Reconciliation

- Consulted: SDW memory query for status table and routing traps; no conflicting spec or trap found.
- Fixed by this spec: n/a because this is a newly imported feature issue.
- Not fixed: runtime status/progress JSON schemas and `sdw-monitor` CLI behavior remain unchanged by design.
