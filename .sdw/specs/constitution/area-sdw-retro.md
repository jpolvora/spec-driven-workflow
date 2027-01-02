# Area — sdw-retro
<!-- sdw-constitution:managed area:sdw-retro -->
<!-- sdw-constitution:agent-state area:sdw-retro -->
<!-- synthesized-through: 580 -->
## Current state

`sdw-retro` reviews a single completed `sdw-run` run after delivery, surfacing deterministic friction signals and evidence-bound improvement candidates from run state, declared step artifacts, explicitly named transcripts, and explicitly declared event logs. It never mutates the working tree, never modifies `skills/` directly, and never changes the completed status or exit code of the run it analyzes.

When `retro.enabled` is `true`, `sdw-run` executes the retrospective automatically after delivery (and `sdw-ship-pr` triggers it after recording a merged run state), storing exit status, report paths, and any error message in `state.retro`. When `retro.enabled` is `false` or absent, `sdw-run` prints the advisory retro command so the operator can invoke it explicitly.

Transcript resolution starts with explicitly configured paths (`retro.transcripts` or `--transcript`), falls back to the bounded, read-only `find_session_transcript.cjs` finder over environment facts and platform data roots (probing Antigravity's direct `brain/<sessionId>/.system_generated/logs/transcript_full.jsonl` fast path first when both `ANTIGRAVITY_APP_DATA_DIR` and a valid `sessionId` are present, then OpenCode data directories ahead of generic roots), and finally uses an agent-captured session transcript file written with `--transcript-mode captured` when no host transcript is found. `scratch/` directories and draft files are excluded from discovery, and structured `transcript*` / `.system_generated` files score above drafts. The analyzer decodes concatenated zstd frames in memory, cites only paths and line numbers (never line bodies), and collapses duplicate same-round review-finding retry tuples (latest occurrence wins) while reporting `duplicatesCollapsed` and preserving raw recorded round counts.

Surrounding workflows consume `sdw-retro` outputs cleanly: verified-delivered tracker issues close when the delivering pull request merges into the integration branch, review-loop exhaustion recovery documents resuming with `--review-max-iterations`, worker dispatch prompts pin Node.js >=22.20.0, clean `NODE_TEST_CONTEXT`, and `memo` PATH checks, split-judge completion handles truncated Step 5 diffs from uncapped sources, PR descriptions update through the REST pulls endpoint, and `task finish` accepts evidenced no-change completions for already-satisfied tasks.

## Architecture & stack

- Current stack choice: Node.js >=22.20.0 with CommonJS `.cjs` modules and standard-library APIs only (with `@opencode/cli` for local review/dispatch tooling); this stack is replaceable by an equivalent runtime.
- Binding observable contracts: CLI subcommands and flags, deterministic friction signal names, report file formats (`<runId>.retro.md` and `<runId>.retro.json`), candidate validation schema and reason codes, read-only transcript discovery JSON output, and exit code semantics must stay observable on a rebuild.

## Business rules

- A retrospective reads only the run state file, the step artifacts it declares, transcripts named by `retro.transcripts` or `--transcript`, and event logs named by `retro.events` or `--events`. Unconfigured host transcripts and agent chat logs stay excluded and are listed as excluded inputs.
- Missing declared artifacts are recorded as absences and never synthesized; unreadable, missing, or non-text transcripts emit `transcript_unreadable` while the command still exits `0`.
- Transcript citations record file path, transcript mode (`host` or `captured`), and line numbers only—never copied transcript line bodies.
- `repeated_run_invocation` fires only when an invocation matches the executable followed by `run` or `resume` (optionally separated by a closing quote) for the same normalized `--spec` stem with no `resume` between consecutive `run` invocations; adjacent identical normalized matches collapse to one invocation, and quoted mentions in prose do not count.
- A run start guard prevents `sdw-run run` from starting a duplicate run while another run for the same specification has not reached `completed` or `failed`, naming the existing run id and pointing to `resume --run-id` (unless overridden).
- Candidates are complete, evidence-cited judgments ordered `critical` to `low`. A report with deterministic signals and zero candidates is valid for a smooth delivery.
- Retrospectives never apply changes, never write to `sdw-memory`, and never authorize direct edits under `skills/`. Memory candidates carry an `sdw-memory` draft (`Scenario / Context`, `DO NOT`, `INSTEAD DO`), and direct `skills/` edits fail validation with `skills-requires-spec` and the specification route.
- Framework-scoped defects discovered in consumer workspaces classify as `upstream` issue drafts rather than local edits to vendored skills, while canonical upstream runs suggest local `bugfix` specifications.

## Features / behavior

- **Automatic and manual execution:** Runs automatically when `retro.enabled` is `true` and records `state.retro` without failing delivery on non-zero retro exit; runs manually when omitted or `false`, defaulting `--run-id` to the most recent completed run under `.sdw/state`.
- **Bounded agent-agnostic transcript discovery:** `find_session_transcript.cjs` inspects file-valued environment variables, session-identifier variables, and candidate roots (prioritizing OpenCode data directories ahead of generic home/data/config/profile roots) within strict entry-count, directory-depth (up to 6), and wall-clock bounds. It excludes `scratch/` directories and draft files, scores structured `transcript*` / `.system_generated` files highest, prints metadata JSON only (`found`, `path`, `score`, `source`, `sessionId`, `entriesScanned`, `elapsedMs`, `roots`), writes no files, and exits `0` whether or not a match is found.
- **In-memory zstd decoding and provenance tracking:** Concatenated zstd transcript frames decode using the Node.js standard library before line scanning; `--transcript-mode <host|captured>` defaults to `host` and labels every transcript input in both report formats.
- **Deterministic friction signals:** Emits `leftover_run` (non-terminal sibling run id, status, and age), `repeated_run_invocation` (duplicate `run` commands for the same normalized `--spec` stem), `transcript_unreadable` (missing, unreadable, or non-decodable input), and `events` (grouped explicitly declared `.ndjson` error-event records cited by file and line without auto-discovering `{stateDir}/monitor-events/`).
- **Review-findings deduplication:** Collapses repeated same-round retry tuples (latest occurrence wins) and reports `duplicatesCollapsed` while preserving raw recorded round counts.
- **Autonomous candidate evaluation and validation:** Supports `--generate-candidates` (or `retro.candidateMode`) while validating every candidate via `validate_candidates.cjs` for `id`, `title`, `severity` (`critical`, `high`, `medium`, `low`), `category` (`memory`, `harness-directive`, `reviewer-standard`, `automated-check`, `navigation-pointer`, `no-op-deletion`), optional `targetScope` (`upstream`, `consumer`), `evidence` (`artifact`, `ref`), `proposedChange` (`target`), and optional `invariantsTouched` / `knownConsumers` hints. Invalid autonomous responses emit warnings without corrupting the deterministic signals report.
- **Batch follow-up routing:** When `retro.followUp` is configured as `queue` in `sdw-batch`, consumer-scoped `critical` and `high` candidates synthesize draft `bugfix` specifications via `sdw-spec new`.
- **Pipeline friction safeguards:** Related delivery workflows close verified-delivered tracker issues on integration-branch merge, document `--review-max-iterations` exhaustion recovery, pin worker environment determinism (Node.js >=22.20.0, clean `NODE_TEST_CONTEXT`, `memo` PATH check), formalize split-judge completion from uncapped diffs, update PR descriptions via REST pulls endpoints, and accept evidenced no-change completions in `task finish`.

## Data & state

- Reads run state files under `.sdw/state/`, declared step artifacts, configured or discovered transcripts (or fallback `.sdw/state/retro-session-{runId}.md`), and explicitly declared `.ndjson` event logs.
- Writes `<runId>.retro.md` and `<runId>.retro.json` inside the run artifact directory without modifying source files, run history, or memory vaults.
- Updates `state.retro` (exit status, report paths, error message) when invoked automatically by `sdw-run` or post-merge `sdw-ship-pr`.
- Legacy captured-mode fallback files (`.sdw/state/retro-session-{runId}.md`) remain readable and compatible with no migration.

## Configuration

- `retro.enabled` (boolean, default `false`): enables automatic retrospective execution after delivery.
- `retro.transcripts`: explicit list of transcript file paths to scan.
- `retro.events`: explicit list of `.ndjson` error-event log paths to ingest.
- `retro.candidateMode`: configures autonomous candidate evaluation mode.
- `retro.followUp`: when set to `queue`, allows `sdw-batch` to synthesize draft `bugfix` specifications for consumer-scoped `critical` and `high` candidates.

## Interfaces

- `node skills/sdw-retro/scripts/find_session_transcript.cjs [--root <projectRoot>] [--json]`: exits `0` both when returning a candidate and when returning none; prints metadata JSON only.
- `node skills/sdw-retro/scripts/retro.cjs run [--run-id <id>] [--root <projectRoot>] [--transcript <path>]... [--transcript-mode <host|captured>] [--events <path>]... [--generate-candidates] [--json]`: exits `0` and writes both report files even when a named transcript is unreadable.
- `node skills/sdw-retro/scripts/validate_candidates.cjs --input <file> [--root <projectRoot>] [--json]`: exits `0` only when all candidates are complete, valid, and ordered `critical` to `low`; rejects invalid entries or direct `skills/` edits with stable reason codes.

## Constraints

- Node.js >=22.20.0 with CommonJS `.cjs` modules and standard-library APIs only; zero runtime npm dependencies.
- All file references stay portable inside the project root; transcript discovery is strictly read-only and never prints transcript content.
- Retrospectives never alter the working tree, never mutate `skills/`, never auto-discover `{stateDir}/monitor-events/`, and never change a completed run's exit status.

## Vocabulary

- **sdw-retro**: Product area that analyzes one completed `sdw-run` run for friction signals and validated improvement candidates.
- **leftover_run**: Signal naming a sibling run state of the same specification that never reached a terminal status.
- **repeated_run_invocation**: Signal firing when a transcript contains consecutive `run` invocations for the same normalized `--spec` stem with no intervening `resume`.
- **transcript_unreadable**: Signal reporting a configured or named transcript that is missing, unreadable, or not decodable text/zstd.
- **duplicatesCollapsed**: Count of repeated same-round review-finding retry tuples collapsed into the latest occurrence while retaining raw round counts.
- **candidate**: Structured, evidence-cited improvement proposal validated for severity, category, locator, and target scope before operator routing.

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
| 00206 | feat(sdw-retro,sdw-config): ingest explicit --events and retro.events monitor logs (closes #331) |
| 00219 | fix(sdw-retro): aggregate local Step 7 code-review rounds and findings |
| 00513 | fix(sdw-retro): Exclude scratch draft files from find_session_transcript.cjs discovery |
| 00512 | fix(sdw-retro): Deduplicate repeated same-round entries in Review Findings |
| 00580 | fix(sdw-retro): check Antigravity transcript_full.jsonl directly before generic root scan |
| 00608 | fix(sdw-retro): finder must find active OpenCode session within entry budget |
| 00606 | feat(sdw-retro): ingest Antigravity (agy) sqlite conversation transcripts |
| 00610 | feat(sdw-retro,sdw-monitor): surface missing monitor-event capture in batch retro |
<!-- /sdw-constitution:managed -->
