---
id: null
slug: 00216-feasibility-native-context-compaction
title: "Feasibility Study: Native Harness Context Compaction Between SDW Steps (Spec 00216)"
source: local
type: feature
status: draft
specDate: 2026-12-24
---
# Feasibility Study: Native Harness Context Compaction Between SDW Steps (Spec 00216)

- **Specification:** `.sdw/specs/00216-us-342-feat-sdw-run-brainstorm-native-h.md`
- **Date:** 2026-12-24
- **Scope:** Feasibility evidence only. The production gate is disabled by default (`contextCompaction.enabled: false`); no workflow behavior, exit code, score, or delivery gate changes unless explicitly enabled for the spike.

**Goal:** Make this feasibility study pass authoring validation while preserving its capability matrix, checkpoint map, response-contract summary, spike section, and go/no-go summary.
**Why:** The companion go/no-go draft passes authoring validation, and maintainers need the feasibility evidence in the same dual-layer format for consistent review.
**User-visible change:** The feasibility study validates cleanly and remains readable as evidence for the go/no-go decision.
**Scope:** Frontmatter, `## Implementation Plan`, acceptance criteria, invariants, validation commands, and memory reconciliation added around the evidence sections below.
**Out of scope:** Changing capability findings, validator code, or context-compaction product behavior.
**Human-owned decisions:** None; add only the missing structure while preserving the feasibility content below.

## 1. Per-Harness Capability Matrix

Sources were captured on 2026-12-24 from official documentation paths and `--help` output on the development host. `opencode`, `opencode2`, and `agy` binaries are installed locally; `claude`, `cursor`, and `codex` binaries are not installed on this host, so those cells cite official documentation paths or mark gaps as explicit unknown. Each cell names its source (`docs:` official documentation path, `help:` captured `--help` output, or `explicit unknown`).

| Harness | Context query | Programmatic compaction | Session effect | Headless / subagent access |
|---|---|---|---|---|
| `opencode` | `docs: https://opencode.ai/docs/server` (`GET /api/experimental/session/{sessionID}/context/usage`, operation `experimental.session.contextUsage`; experimental); `help: opencode api --help` | `docs: https://opencode.ai/docs/compaction#manual` (`POST /api/session/{sessionID}/compact` via `opencode api`); `help: opencode api --help` | `docs: https://opencode.ai/docs/compaction#how-it-works`, `#summaries`, `#limits` (replaces older conversation with structured summary while keeping recent tokens; earlier messages remain stored) | `help: opencode run --help` (`--session`, `--format`); `docs: https://opencode.ai/docs/cli#background-service`; subagent session access: `explicit unknown` (no official subagent query API documented) |
| `antigravity` / `agy` | `docs: https://antigravity.google/docs/cli/commands/context` (interactive `/context` Context Usage panel); headless/programmatic usage query: `explicit unknown` (not documented in `docs/cli/reference`) | `docs: https://antigravity.google/docs/commands/compact` (user-invoked slash command, also documented in headless mode); programmatic API: `explicit unknown` (no documented query/command API) | `docs: https://antigravity.google/docs/commands/compact#what-compaction-preserves` (structured checkpoint summary + deterministic session snapshots; no workspace file changes; earlier messages stay in history) | `docs: https://antigravity.google/docs/commands/compact#surface-behavior` (headless `-p` slash invocation); `help: agy --help` (`--print`, `--conversation`); subagent access: `explicit unknown` |
| `claude` (Claude Code) | `docs: https://code.claude.com/docs/en/commands` (interactive `/context`); `docs: https://code.claude.com/docs/en/context-window#check-your-own-session`; programmatic query API: `explicit unknown` (no CLI query endpoint documented) | `docs: https://code.claude.com/docs/en/commands` (interactive `/compact`, `/autocompact`); `docs: https://code.claude.com/docs/en/skills` (built-in commands such as `/compact` are not exposed through the Skill tool); programmatic API: `explicit unknown` | `docs: https://code.claude.com/docs/en/context-window#what-survives-compaction` (summary replaces conversation history; CLAUDE.md/rules reload from disk; recent file paths kept; background work continues) | `docs: https://code.claude.com/docs/en/commands` (prompt commands); CLI headless/subagent access: `explicit unknown` (no headless flag documented in retrieved command reference) |
| `cursor` (Cursor CLI) | `docs: https://cursor.com/docs/cli/reference/slash-commands` (Core TUI commands: `/context` views context usage); programmatic/headless query: `explicit unknown` (`docs/cli/headless` lists flags and output formats only) | `docs: https://cursor.com/docs/cli/reference/slash-commands` (`/compact [context]` compacts conversation history); programmatic API: `explicit unknown` | `docs: https://cursor.com/docs/cli/reference/slash-commands` (compacts conversation history to reduce context); preservation details: `explicit unknown` (not documented on retrieved reference page) | `docs: https://cursor.com/docs/cli/headless` (headless `-p`, `json`/`streaming-json`, saved sessions, ACP stdio); slash-command/compaction access in headless: `explicit unknown`; subagent access: `explicit unknown` |
| `codex` (OpenAI Codex CLI/chat) | `docs: https://developers.openai.com/codex/reference/slash-commands` (`/status` shows chat ID, context usage, and rate limits); `docs: https://developers.openai.com/codex/non-interactive-mode` (`codex exec --json` reports `turn.completed` usage tokens); live percent query API: `explicit unknown` | `docs: https://developers.openai.com/codex/reference/slash-commands` (`/compact` compacts the current chat's context); programmatic `codex exec` compaction: `explicit unknown` (`non-interactive-mode` documents no slash-command or compaction API) | `docs: https://developers.openai.com/codex/reference/slash-commands` (compacts current chat's context); `docs: https://developers.openai.com/codex/hooks` (`SessionStart` hooks with source `compact` run after root-session compaction); preservation details: `explicit unknown` | `docs: https://developers.openai.com/codex/non-interactive-mode` (`codex exec`, `--json`, `--output-schema`, resume); slash-command/compaction access in `exec`: `explicit unknown`; subagent access: `explicit unknown` |

### Captured `--help` anchors (development host)

- `opencode --help`: lists `api`, `run`, `session`, `serve`, and background service commands.
- `opencode api --help`: "Make a request to the running server" with operation ID or HTTP method/path.
- `opencode run --help`: documents `--session`, `--format`, `--title`, `--file`, `--continue`.
- `opencode session --help`: lists `list`, `delete`, `export`, `import` (no direct compaction subcommand; compaction is documented through the API).
- `agy --help`: documents `--print`, `--prompt-interactive`, `--conversation`, `--output-format`, `--input-format`, and `conversations` subcommand (`list`, `clean`, `compact`).
- `agy conversations --help`: `compact` shrinks idle saved conversations on disk, distinct from live-session context compaction documented at `docs/commands/compact`.

## 2. Step-Advance Checkpoint Map

Every sdw-run step advance and sdw-batch item boundary, mapped to its file/function anchor, owner, and whether a pre-advance host query is possible there. The CLI subprocess cannot observe the host agent's live session context; a host self-report is therefore supplied at the host boundary (via `--context-answer` for sdw-run or `contextAnswer` for sdw-batch) and recorded before advance.

| Checkpoint | File / function anchor | Owner | Pre-advance host query possible? |
|---|---|---|---|
| Run start / entry | `skills/sdw-run/scripts/sdw_run.cjs` `cmdRun` (`run-entry` hook) | Host agent initiates; CLI records at entry | Yes at host boundary before invoking `run`; CLI consumes the supplied answer and records it before Step 1. |
| Resume re-entry | `skills/sdw-run/scripts/sdw_run.cjs` `cmdResume` (`resume-entry` hook before `cmdRun` delegation) | Host agent initiates; CLI resumes from on-disk state | Yes at host boundary before invoking `resume`; CLI records the answer before restoring the step machine. |
| Task dispatch boundary | `skills/sdw-run/scripts/sdw_run.cjs` `cmdTaskNext` (`task-dispatch` hook) | Host agent between CLI invocations; CLI dispatch | Yes at host boundary; supplied answer is recorded before the dispatch envelope is produced. |
| Task finish to next dispatch / step | `skills/sdw-run/scripts/sdw_run.cjs` `cmdTaskFinish` (`task-finish` hook) | Host agent submits evidence; CLI accepts and checkpoints | Yes at host boundary; supplied answer is recorded before the task completion record is saved. |
| Step 5 judge dispatch | `skills/sdw-run/scripts/sdw_run.cjs` `cmdRun` Step 5 block and `cmdScoreSubmit` (`step-5-judge-dispatch`, `score-submit` hooks) | Host agent between judge dispatch and verdict submission; CLI disposition | Yes at host boundary before judge dispatch/verdict submission; CLI records the answer at entry and verdict submission. |
| Step 7 review rounds | `skills/sdw-run/scripts/sdw_run.cjs` `cmdRun` Step 7 block, `cmdReviewSubmit`, `cmdReviewFixFinish` (`step-7-review-round`, `review-round` hooks) | Host agent between reviewer/fixer rounds; CLI round state | Yes at host boundary before each round; CLI records the answer on round entry and submission. |
| Step 8 entry / delivery | `skills/sdw-run/scripts/sdw_run.cjs` `cmdRun` Step 8 block (`step-8-entry` hook before `sdw-ship-pr` delegation) | CLI transition inside invocation; host agent for compaction | Only at the host boundary before invocation (supplied answer); the CLI cannot pause mid-command to query the host. |
| sdw-batch item boundary | `skills/sdw-batch/scripts/batch_queue.cjs` `executeQueue` loop with `runBatch` / `resumeBatch` (`batch-item-boundary` hook) | CLI batch process; host agent between batch invocations | Only if the host supplies an answer at the boundary (programmatic `contextAnswer` or batch-invocation answer); the batch loop cannot query the host mid-process. |

## 3. Agent-Agnostic Response Contract

- **Template home:** `skills/sdw-run/templates/context-response-contract.md`.
- **Fields:** `contextPercent` (number 0-100 or `null`), `compactionAvailable` (boolean), `nativeCompactionCommand` (non-empty string or `null`), `recommendation` (`proceed`, `compact_then_proceed`, or `unknown`).
- **Validator:** `skills/sdw-run/scripts/context_compaction.cjs` `validateContextResponse`, `evaluateContextCheck`, `runRunContextCheck`, `runBatchContextCheck`.
- **Strictness:** exactly the four fields, correct types and ranges, recommendation enum; contradictory combinations (for example `compact_then_proceed` without capability/command, available capability without command, command with unavailable capability, or `compact_then_proceed` with `contextPercent: null`) are rejected as contradictory.
- **Fail-open mapping:** missing answers, malformed JSON/types/ranges, unknown fields, and contradictory combinations all map to `action: "proceed"` with `validation` (`missing`, `malformed`, or `contradictory`), exact `issues`, and a named `reason`; they never block, pause, alter exit codes, scores, or delivery gates.
- **Host command ownership:** the response contract carries the host-native invocation only in `nativeCompactionCommand`; no vendor-specific command is hardcoded in product skills code.
- **At-most-once guard:** once a request is recorded, a subsequent above-threshold answer in the same step/crossing records `already-compacted-this-crossing` without a new request until usage drops to/below the threshold or the step changes.

## 4. One-Harness Spike (opencode on Development Host)

Mechanism context: OpenCode documents both a session context-usage API and a session compaction API (see matrix). Those documented endpoints are capability evidence only. Because the SDW CLI is a separate process from the host agent session, the spike keeps the production gate disabled by default and drives the documented response contract with an OpenCode host self-report presented through `--context-answer`. No OpenCode documented-API probe path is implemented in the shipped spike: `skills/sdw-run/scripts/context_compaction.cjs` is contract-only (no harness detection, no OpenCode reference, no probe path), and implementing such a probe is deferred proposed future work, not shipped behavior.

- **Harness:** `opencode` (development host harness).
- **Threshold:** `contextCompaction.thresholdPercent = 50`; host reported `contextPercent: 72`.
- **Host contract answer request:** `compactionAvailable: true`, `recommendation: compact_then_proceed`, and `nativeCompactionCommand` supplied by the host answer (the documented OpenCode session compaction request, not present in product skills code).
- **Observed deterministic cycle:** on-disk paused run state with completed task `task-1`, `score: 9`, and `deliveryCommit: "spike-delivery-sha"` was resumed via `sdw-run resume --context-answer <host answer>`.
  1. `resume-entry` recorded `validation: "valid"`, `action: "compact_requested"`, `compactionRequested: true`, `contextPercent: 72`, `thresholdPercent: 50`, and `nativeCompactionCommand` from the host answer; the CLI printed the host compaction request and the resume-from-disk instruction.
  2. The workflow continued from the on-disk state; at `run-entry` on the same step, the re-check recorded `action: "proceed"`, `reason: "already-compacted-this-crossing"`, `compactionRequested: false` (at-most-once guard).
  3. The resumed run completed with exit code `0`; completed task evidence, score `9`, and delivery progress remained intact.
- **Preserved spike evidence:** `docs/00216-spike-context-checks-evidence.json` is the committed, reproducible capture of this cycle. It records the `resume-entry` `compact_requested` entry (`contextPercent: 72`, `thresholdPercent: 50`, host-supplied `nativeCompactionCommand`, `compactionRequested: true`), the same-step `run-entry` recheck (`already-compacted-this-crossing`, `compactionRequested: false`), and the preserved completed task `task-1`, score `9`, and delivery progress (`spike-delivery-sha`) with no rewinding or re-dispatch. It was reproduced in an isolated temp workspace using the real `skills/sdw-run/scripts/context_compaction.cjs` module (`loadHostAnswer`, `runRunContextCheck`); the temp workspace is not referenced as evidence, and no production run state under `.sdw/state/` was mutated.
- **Guardrail verification:** the 00464 context-compaction subtests in `tests/sdw_batch.test.cjs` exercise unknown, malformed, contradictory, above-threshold, below-threshold, duplicate-crossing, and disabled/absent cases for sdw-run and sdw-batch.

## 5. Go/No-Go Decision Package

The draft go/no-go feature specification is at `docs/00216-context-compaction-go-no-go-draft.md`. It records the per-harness mechanism as shipped versus proposed: the shipped spike is contract-only for every harness (including opencode, via `--context-answer`); a documented-API probe for opencode is deferred proposed future work only and is not claimed as shipped; explicit-unknown paths stay unsupported with no automated probe proposed. It also records the proposed config surface (`contextCompaction.enabled`, `thresholdPercent` default `50`, `mode`), and the fail-open rule. No production enablement is proposed until maintainer approval.

## Implementation Plan

### Prior Work Sweep

Ran `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring docs/00216-context-compaction-feasibility.md` before this structure was added; it failed with missing YAML frontmatter, missing `## Implementation Plan`, and missing acceptance criteria. The companion `docs/00216-context-compaction-go-no-go-draft.md` passed authoring validation in the same dual-layer format this study now follows.

### Design Intent

Keep the five evidence sections above intact as the feasibility record. Add only the structural wrapper the authoring validator requires (frontmatter, human prose, plan area, invariants, validation commands, memory reconciliation) so the study and the go/no-go draft share one format.

### Ordered Steps

1. **Fill the structural wrapper.** Add frontmatter, `## Implementation Plan`, acceptance criteria, invariants, validation commands, and memory reconciliation around the preserved evidence sections in `docs/00216-context-compaction-feasibility.md`.
   Done when: `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring docs/00216-context-compaction-feasibility.md` exits `0` with `PASS`, and the capability matrix, checkpoint map, response contract, spike section, and go/no-go summary remain present.
2. **Confirm both artifacts pass authoring checks.** Run the feasibility and companion-draft commands from Validation commands and confirm each exits `0`.
   Done when: `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring docs/00216-context-compaction-go-no-go-draft.md` continues to exit `0` with `PASS` and no capability-matrix rows were removed.

Exact files and symbols: `docs/00216-context-compaction-feasibility.md` (frontmatter, plan, acceptance criteria, invariants, validation commands, memory reconciliation); companion `docs/00216-context-compaction-go-no-go-draft.md` (unchanged, validation only).

### Acceptance Criteria

- AC1: When `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring docs/00216-context-compaction-feasibility.md` runs, the system shall exit `0` with `PASS`.
- AC2: When `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring docs/00216-context-compaction-go-no-go-draft.md` runs, the system shall continue to exit `0` with `PASS`.
- AC3: When the feasibility document is read, the system shall retain the per-harness capability matrix, checkpoint map, response-contract summary, spike section, and go/no-go summary content.

## Invariants & Edge Cases

- **Producers & consumers:** Maintainers produce and read this study; the go/no-go draft references it, and the authoring validator parses its frontmatter and required headings.
- **Ordering keys:** Required headings follow the dual-layer order: frontmatter, H1 title, human prose, `## Implementation Plan`, acceptance criteria, invariants, validation commands, and finally `## Memory Reconciliation`.
- **Legacy data:** Existing evidence text and table rows remain intact; only missing structure is added around them.
- **Multi-attempt/failure-after-success sequences:** Re-running validation after adding headings is idempotent and depends on no temporary files.

### Negative scenarios

- Missing YAML frontmatter must still fail authoring validation (AC1).
- Missing `## Implementation Plan` or acceptance criteria must still fail authoring validation (AC1).
- Removing capability-matrix rows to satisfy validation must fail review (AC3).

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring docs/00216-context-compaction-feasibility.md`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring docs/00216-context-compaction-go-no-go-draft.md`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00216-us-342-feat-sdw-run-brainstorm-native-h.md`

## Memory Reconciliation

- Consulted: the feasibility matrix, checkpoint map, response contract, and spike evidence above, plus the companion go/no-go draft in the same dual-layer format.
- Fixed by this spec: the missing frontmatter, `## Implementation Plan`, acceptance criteria, invariants, validation commands, and memory reconciliation in this feasibility study.
- Not fixed: capability findings, validator code, and context-compaction product behavior remain unchanged; production enablement still awaits the maintainer go/no-go decision.
