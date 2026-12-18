---
id: "00015"
slug: "00015-sdw-retro"
title: "sdw-retro reverse specification"
source: "local"
status: "draft"
specDate: "2026-12-18"
type: "feature"
---
# sdw-retro reverse specification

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

Goal: `sdw-retro` reviews one completed `sdw-run` run after delivery, reporting deterministic

Why: The Product Constitution records the current behavior of sdw-retro.

User-visible change: `sdw-retro` reviews one completed `sdw-run` run after delivery, reporting deterministic

Scope: Current-state behavior recorded in the Product Constitution for sdw-retro.

Out of scope: Superseded behavior, history, and implementation details not recorded in the Product Constitution.

Human-owned decisions: The Product Constitution for sdw-retro is the current-state source of truth.

## Implementation Plan

Provenance: experimentally generated from the Product Constitution.

### Design Intent

Establish a self-contained current-state specification for sdw-retro that a builder can use without the original material.

### Steps

1. Preserve the current-state behavior recorded in this specification as the acceptance target for a builder.
   Done when: the delivered behavior matches the current-state description and acceptance criteria.
2. Have a builder produce the recorded behavior as a separate deliverable, keeping this specification's acceptance criteria satisfied.
   Done when: the acceptance criteria and negative scenarios pass.
3. Keep the generated specification authoring-valid through validation.
   Done when: `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` reports PASS.

Exact files and symbols:
- `skills/sdw-spec/scripts/validate_spec.cjs`

### Requirements

- Tests: `tests/sdw_retro_discovery.test.cjs`.
- `skills/sdw-retro/scripts/find_session_transcript.cjs` (new).
- `skills/sdw-retro/references/retro_protocol.md`: transcript provenance in the input section.
- `skills/sdw-config/references/config_spec.md`, `.sdw/config.json`, `.sdw/config.schema.json`: `retro.enabled` and `retro.transcripts`.
- DeepSeek Harness stores `%DSH_HOME%\sessions\--<project>--\session-<DSH_SESSION_ID>\session.v4.jsonl.zstd`, compressed.
- Claude Code stores `~/.claude/projects/<slug>/<sessionId>.jsonl`.
- Codex stores `~/.codex/sessions/<date>/rollout-*.jsonl`.
- `skills/sdw-retro/SKILL.md`: the discovery procedure, the decompression rule, the fallback, and the provenance flag.
- `skills/sdw-retro/references/session_discovery.md` (new): per-host layouts, environment facts, and the exact commands to check them.
- `skills/sdw-retro/scripts/retro.cjs`: zstd frame decoding, `--transcript-mode <host|captured>` recorded in the report, non-text transcript produces `transcript_unreadable`.
- The reported specification name kept a trailing backtick, so it matches no specification file.
- `skills/sdw-retro/scripts/retro.cjs`: the invocation matcher, the spec normalization, and adjacent-duplicate collapsing.
- `skills/sdw-retro/references/retro_protocol.md`: the matching rule, stated exactly as implemented.
- `skills/sdw-retro/references/session_discovery.md`: rewritten as the generic procedure.
- A host that ships no such variable gets the capture fallback even when its transcript is plainly on disk under a home or data directory it does export.
- file-valued environment facts: any variable whose value is an existing file with a transcript-shaped extension;
- session-identifier facts: any variable whose name carries a session or conversation identifier, used to match file names under candidate roots;
- candidate roots: directories named by home, data, config, or profile environment variables that exist on disk.
- `skills/sdw-retro/SKILL.md`, `skills/sdw-retro/references/retro_protocol.md`: vendor names removed, finder step added.

### Acceptance criteria

- When a run reaches `completed` and `retro.enabled` is `true`, the orchestrator shall execute `sdw-retro` for that run and record `state.retro` with the exit status, the report paths, and any error message.
- If the automatic retrospective exits non-zero, then the orchestrator shall record the failure in `state.retro` and shall keep the run status `completed` and the process exit code `0`.
- When `retro.enabled` is `false`, the orchestrator shall print the advisory retro command and shall not execute it.
- When `run` targets a specification that already has a run whose status is neither `completed` nor `failed`, the orchestrator shall refuse to create a new run, name the existing run id, direct the operator to `resume --run-id`, and exit non-zero without writing state.
- When the same specification has a sibling run that never reached a terminal status, the retrospective report shall include a `leftover_run` signal naming that run id, its status, and its age.
- When `retro.transcripts` or `--transcript` names a transcript file, the retrospective shall read it, list it under report inputs, and include its line count.
- When a transcript contains two `sdw-orch run` invocations for the same specification with no `resume` invocation between them, the report shall include a `repeated_run_invocation` signal citing the file and line numbers, without copying the transcript line bodies.
- When a configured transcript path does not exist, the report shall include a `transcript_unreadable` signal and shall still exit `0`.
- The system shall document `retro.enabled`, `retro.transcripts`, the automatic execution, the start guard, and the three signals in the `sdw-retro` skill, its protocol reference, and the config specification, without duplicating the rules in `AGENTS.md`.
- The `sdw-retro` skill shall instruct the agent to locate the current session transcript from host facts, naming the DeepSeek Harness, Claude Code, and Codex layouts, and to pass the resolved path with `--transcript`.
- When a named transcript begins with a zstd frame, the retrospective shall decode every concatenated frame with the Node.js standard library before scanning, and shall report the decoded line count.
- When no supported transcript is found or it cannot be decoded, the skill shall require the agent to write the current session messages to `.sdw/state/retro-session-{runId}.md`, one role-prefixed line per message, and to pass that path with `--transcript`.
- When `--transcript-mode` is supplied, the retrospective shall record that mode in the report inputs, and shall default it to `host` when omitted.
- When a transcript file is neither decodable UTF-8 text nor a zstd frame, the retrospective shall report `transcript_unreadable` and exit `0`.
- The report shall state the transcript mode next to every transcript input, so a reader can tell a host transcript from an agent-captured one.
- The system shall document the discovery procedure, the fallback, and the mode field in the `sdw-retro` skill and its protocol reference.
- The retrospective shall treat a line as an orchestrator invocation only when the orchestrator executable is followed by the command word `run` or `resume`, optionally separated by a closing quote.
- When a line mentions the orchestrator executable and the word `run` without that command shape, the retrospective shall not report a `repeated_run_invocation` signal.
- When the `--spec` value carries surrounding quotes, backticks, or trailing punctuation, the retrospective shall normalize it to the specification file stem before comparison.
- When two matching lines are adjacent with identical normalized text, the retrospective shall count them as one invocation.
- The system shall document the matching rule in the retro protocol reference as implemented, including the command shape and the normalization.
- The `sdw-retro` skill, its references, and its scripts shall name no third-party agent, IDE, or harness.
- When no transcript is configured, the skill shall instruct the agent to run `find_session_transcript.cjs` before any capture fallback.
- The finder shall derive candidates only from environment facts and filesystem conventions: file-valued variables, session-identifier-valued variables, and existing directories named by home, data, config, or profile variables.
- The finder shall bound its work with a maximum entry count, a maximum directory depth, and a wall-clock budget, and shall report the entries scanned and the elapsed time.
- The finder shall exit `0` both when it returns a candidate and when it returns none, printing a machine-readable result either way.
- When the finder returns a candidate path, the skill shall require passing it with `--transcript` and mode `host`; when it returns none, the skill shall require the captured-context fallback with mode `captured`.
- The finder shall print no transcript content and shall not create, modify, or copy any file.
- The system shall provide an autonomous candidate evaluation mode in `skills/sdw-retro/scripts/retro.cjs` triggered by `--generate-candidates` or configured via `retro.candidateMode` in `.sdw/config.json`.
- While evaluating candidates, the system shall analyze run state, step artifacts, dispatch prompts, task evidence, review threads, and session transcripts across agent harnesses to identify execution friction.
- The system shall validate that all autonomously generated candidates strictly comply with the candidate schema including `id`, `title`, `severity` (critical, high, medium, low), `category` (memory, harness-directive, reviewer-standard, automated-check, navigation-pointer, no-op-deletion), `targetScope` (upstream, consumer), `evidence`, and `proposedChange`.
- Where a generated candidate belongs to the `memory` category, the system shall include an `sdw-memory` draft record formatted with `Scenario / Context`, `DO NOT`, and `INSTEAD DO` structured fields.
- The system shall provide agent-agnostic skill instructions in `skills/sdw-retro/SKILL.md` directing the active agent harness to discover its own session transcript and logs from host facts and provide them via `--transcript <path>`.
- When `skills/sdw-retro/scripts/find_session_transcript.cjs` searches candidate roots, the system shall evaluate generic environment facts with search depth up to 6 and session identifier matching across all supported agent harnesses.
- While running in a consumer project workspace, the system shall classify framework-scoped defects as upstream issues and emit ready-to-file issue drafts for `github.com/jpolvora/spec-driven-workflow/issues` while preventing local modifications to vendored skills.
- While running in the canonical upstream repository, the system shall suggest local specifications with type `bugfix` for approved candidates.
- When `sdw-ship-pr` completes a pull request merge and updates the run state, the system shall update `state.status` to `completed` and execute the automatic retrospective when `retro.enabled` is `true`.
- Where `retro.followUp` is configured as `queue` in `sdw-batch`, the system shall synthesize draft bugfix specifications with type `bugfix` for consumer-scoped `critical` and `high` candidates via `sdw-spec new`.
- The system shall ensure `retro.enabled` defaults to `false` in `.sdw/config.schema.json` and in `sdw_config.cjs` `DEFAULT_CONFIG`.
- When `sdw-config init` initializes a consumer workspace, the system shall write all configuration keys including `retro`, `branching`, `skillsRoot`, `prePrDiscovery`, and `harness` into `.sdw/config.json` and synchronize `DEFAULT_SCHEMA` with `.sdw/config.schema.json`.
- If the autonomous candidate evaluation encounters an invalid or unparsable LLM response, then the system shall record an evaluation warning without corrupting the deterministic signals report.
- The system shall maintain 100% test pass rate across unit and integration tests asserting candidate generation, agent-agnostic transcript discovery, upstream versus consumer issue partitioning, and configuration schema initialization.
- The system shall deliver requirements for remote work item #147: Retro RETRO-003: close verified-delivered tracker issues on integration-branch merge
- The system shall deliver requirements for remote work item #148: Retro RETRO-004: host AGENTS.md add website/docs sync and island regeneration rule (host-only, no product skill change)
- The system shall deliver requirements for remote work item #149: Retro RETRO-005: document review-loop exhaustion recovery (--review-max-iterations resume) in run/batch protocols
- The system shall deliver requirements for remote work item #170: Retro RETRO-101: formalize split-judge completion for truncated Step 5 diffs
- Consumers: name every known consumer of each touched field, symbol, or state file (including other skills), or state `n/a because...` when none applies.
- Ordering keys: name the ordering keys selection logic depends on (timestamps, mtimes, sequence fields) and how ties or stale values are handled, or state `n/a because...`.
- Legacy data: describe legacy on-disk data written before this change and how it is read or handled, or state `n/a because...`.
- Multi-attempt and failure-after-success sequences: repeated finder invocations are idempotent and read-only; failure-after-success is `n/a because` the finder has no persistent state or success record to invalidate.
- The system shall deliver requirements for remote work item #172: Retro RETRO-103: update PR descriptions via REST pulls endpoint (GraphQL Projects deprecation)
- The system shall deliver requirements for remote work item #173: Retro RETRO-104: pin worker environment determinism (Node 22, clean NODE_TEST_CONTEXT, memo PATH) in dispatch prompts
- The system shall deliver requirements for remote work item #174: Retro RETRO-105: allow no-change task completion in task finish for already-satisfied tasks
- When the host is OpenCode, the system shall include the OpenCode data directory roots in transcript-finder search roots ahead of generic environment-variable roots.
- When the current OpenCode session transcript exists under the searched roots, the system shall return found:true with its path, source, sessionId, and score, and shall print no transcript content.
- When no transcript matches within the configured bounds, the system shall return found:false with roots, entriesScanned, and elapsedMs, and shall write no files.
- Producers: host-fact and root discovery in `skills/sdw-retro/scripts/find_session_transcript.cjs` produces the ordered root list; the OpenCode data directory is a producer input added by this change.
- Known consumers (retro hint): sdw-retro Step 2 transcript location
- Ordering keys: root preference order (preferred platform roots first, then the rest, sliced to MAX_ROOTS) and candidate score decide ties; no timestamp or mtime selection is introduced.
- Legacy data: existing captured-mode fallback files (`.sdw/state/retro-session-{runId}.md`) keep working unchanged; the finder stays read-only and writes nothing in either outcome.
- Invariants touched (retro hint): Transcript discovery must never print transcript content, only paths and scores
- Known consumers (retro hint): sdw-run automatic retro after delivery when retro.enabled is true

### Architecture & stack

- Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

### Business rules

- Retrospectives review completed runs after delivery and report deterministic signals plus candidate follow-ups without blocking delivery.
- Candidate validation rejects malformed or non-actionable entries and deduplicates against tracked state.

### Features / behavior

- Generates retrospective reports and candidate JSON from a completed run's transcript, state, and delivery evidence.
- Supports automatic post-delivery retrospective execution when `retro.enabled` is true.

### Data & state

- Reads `.sdw/state/` run records and transcript files; writes retrospective reports and candidates under configured output paths.

### Configuration

- If the automatic retrospective exits non-zero, then the orchestrator shall record the failure in `state.retro` and shall keep the run status `completed` and the process exit code `0`.
- The system shall ensure `retro.enabled` defaults to `false` in `.sdw/config.schema.json` and in `sdw_config.cjs` `DEFAULT_CONFIG`.
- When `retro.transcripts` or `--transcript` names a transcript file, the retrospective shall read it, list it under report inputs, and include its line count.
- The system shall provide an autonomous candidate evaluation mode in `skills/sdw-retro/scripts/retro.cjs` triggered by `--generate-candidates` or configured via `retro.candidateMode` in `.sdw/config.json`.
- When `sdw-ship-pr` completes a pull request merge and updates the run state, the system shall update `state.status` to `completed` and execute the automatic retrospective when `retro.enabled` is `true`.
- Where `retro.followUp` is configured as `queue` in `sdw-batch`, the system shall synthesize draft bugfix specifications with type `bugfix` for consumer-scoped `critical` and `high` candidates via `sdw-spec new`.

### Interfaces

- If the automatic retrospective exits non-zero, then the orchestrator shall record the failure in `state.retro` and shall keep the run status `completed` and the process exit code `0`.

### Constraints

- Node.js >=22.20.0 <23 with CommonJS `.cjs` modules and standard-library APIs only.
- Zero runtime npm dependencies and portable paths inside the project root.

### Vocabulary

- **sdw-retro**: product area documented in the Product Constitution.

### Acceptance Criteria

- AC1: The sdw-retro system shall tests: `tests/sdw_retro_discovery.test.cjs`.
- AC2: The sdw-retro system shall `skills/sdw-retro/scripts/find_session_transcript.cjs` (new).
- AC3: The sdw-retro system shall `skills/sdw-retro/references/retro_protocol.md`: transcript provenance in the input section.
- AC4: The sdw-retro system shall `skills/sdw-config/references/config_spec.md`, `.sdw/config.json`, `.sdw/config.schema.json`: `retro.enabled` and `retro.transcripts`.
- AC5: The sdw-retro system shall deepSeek Harness stores `%DSH_HOME%\sessions\--<project>--\session-<DSH_SESSION_ID>\session.v4.jsonl.zstd`, compressed.
- AC6: The sdw-retro system shall claude Code stores `~/.claude/projects/<slug>/<sessionId>.jsonl`.
- AC7: The sdw-retro system shall codex stores `~/.codex/sessions/<date>/rollout-*.jsonl`.
- AC8: The sdw-retro system shall `skills/sdw-retro/SKILL.md`: the discovery procedure, the decompression rule, the fallback, and the provenance flag.
- AC9: The sdw-retro system shall `skills/sdw-retro/references/session_discovery.md` (new): per-host layouts, environment facts, and the exact commands to check them.
- AC10: The sdw-retro system shall `skills/sdw-retro/scripts/retro.cjs`: zstd frame decoding, `--transcript-mode <host|captured>` recorded in the report, non-text transcript produces `transcript_unreadable`.
- AC11: The sdw-retro system shall the reported specification name kept a trailing backtick, so it matches no specification file.
- AC12: The sdw-retro system shall `skills/sdw-retro/scripts/retro.cjs`: the invocation matcher, the spec normalization, and adjacent-duplicate collapsing.
- AC13: The sdw-retro system shall `skills/sdw-retro/references/retro_protocol.md`: the matching rule, stated exactly as implemented.
- AC14: The sdw-retro system shall `skills/sdw-retro/references/session_discovery.md`: rewritten as the generic procedure.
- AC15: The sdw-retro system shall a host that ships no such variable gets the capture fallback even when its transcript is plainly on disk under a home or data directory it does export.
- AC16: The sdw-retro system shall file-valued environment facts: any variable whose value is an existing file with a transcript-shaped extension;.
- AC17: The sdw-retro system shall session-identifier facts: any variable whose name carries a session or conversation identifier, used to match file names under candidate roots;.
- AC18: The sdw-retro system shall candidate roots: directories named by home, data, config, or profile environment variables that exist on disk.
- AC19: The sdw-retro system shall `skills/sdw-retro/SKILL.md`, `skills/sdw-retro/references/retro_protocol.md`: vendor names removed, finder step added.
- AC20: When a run reaches `completed` and `retro.enabled` is `true`, the orchestrator shall execute `sdw-retro` for that run and record `state.retro` with the exit status, the report paths, and any error message.
- AC21: If the automatic retrospective exits non-zero, then the orchestrator shall record the failure in `state.retro` and shall keep the run status `completed` and the process exit code `0`.
- AC22: When `retro.enabled` is `false`, the orchestrator shall print the advisory retro command and shall not execute it.
- AC23: When `run` targets a specification that already has a run whose status is neither `completed` nor `failed`, the orchestrator shall refuse to create a new run, name the existing run id, direct the operator to `resume --run-id`, and exit non-zero without writing state.
- AC24: When the same specification has a sibling run that never reached a terminal status, the retrospective report shall include a `leftover_run` signal naming that run id, its status, and its age.
- AC25: When `retro.transcripts` or `--transcript` names a transcript file, the retrospective shall read it, list it under report inputs, and include its line count.
- AC26: When a transcript contains two `sdw-orch run` invocations for the same specification with no `resume` invocation between them, the report shall include a `repeated_run_invocation` signal citing the file and line numbers, without copying the transcript line bodies.
- AC27: When a configured transcript path does not exist, the report shall include a `transcript_unreadable` signal and shall still exit `0`.
- AC28: The system shall document `retro.enabled`, `retro.transcripts`, the automatic execution, the start guard, and the three signals in the `sdw-retro` skill, its protocol reference, and the config specification, without duplicating the rules in `AGENTS.md`.
- AC29: The `sdw-retro` skill shall instruct the agent to locate the current session transcript from host facts, naming the DeepSeek Harness, Claude Code, and Codex layouts, and to pass the resolved path with `--transcript`.
- AC30: When a named transcript begins with a zstd frame, the retrospective shall decode every concatenated frame with the Node.js standard library before scanning, and shall report the decoded line count.
- AC31: When no supported transcript is found or it cannot be decoded, the skill shall require the agent to write the current session messages to `.sdw/state/retro-session-{runId}.md`, one role-prefixed line per message, and to pass that path with `--transcript`.
- AC32: When `--transcript-mode` is supplied, the retrospective shall record that mode in the report inputs, and shall default it to `host` when omitted.
- AC33: When a transcript file is neither decodable UTF-8 text nor a zstd frame, the retrospective shall report `transcript_unreadable` and exit `0`.
- AC34: The report shall state the transcript mode next to every transcript input, so a reader can tell a host transcript from an agent-captured one.
- AC35: The system shall document the discovery procedure, the fallback, and the mode field in the `sdw-retro` skill and its protocol reference.
- AC36: The retrospective shall treat a line as an orchestrator invocation only when the orchestrator executable is followed by the command word `run` or `resume`, optionally separated by a closing quote.
- AC37: When a line mentions the orchestrator executable and the word `run` without that command shape, the retrospective shall not report a `repeated_run_invocation` signal.
- AC38: When the `--spec` value carries surrounding quotes, backticks, or trailing punctuation, the retrospective shall normalize it to the specification file stem before comparison.
- AC39: When two matching lines are adjacent with identical normalized text, the retrospective shall count them as one invocation.
- AC40: The system shall document the matching rule in the retro protocol reference as implemented, including the command shape and the normalization.
- AC41: The `sdw-retro` skill, its references, and its scripts shall name no third-party agent, IDE, or harness.
- AC42: When no transcript is configured, the skill shall instruct the agent to run `find_session_transcript.cjs` before any capture fallback.
- AC43: The finder shall derive candidates only from environment facts and filesystem conventions: file-valued variables, session-identifier-valued variables, and existing directories named by home, data, config, or profile variables.
- AC44: The finder shall bound its work with a maximum entry count, a maximum directory depth, and a wall-clock budget, and shall report the entries scanned and the elapsed time.
- AC45: The finder shall exit `0` both when it returns a candidate and when it returns none, printing a machine-readable result either way.
- AC46: When the finder returns a candidate path, the skill shall require passing it with `--transcript` and mode `host`; when it returns none, the skill shall require the captured-context fallback with mode `captured`.
- AC47: The finder shall print no transcript content and shall not create, modify, or copy any file.
- AC48: The system shall provide an autonomous candidate evaluation mode in `skills/sdw-retro/scripts/retro.cjs` triggered by `--generate-candidates` or configured via `retro.candidateMode` in `.sdw/config.json`.
- AC49: While evaluating candidates, the system shall analyze run state, step artifacts, dispatch prompts, task evidence, review threads, and session transcripts across agent harnesses to identify execution friction.
- AC50: The system shall validate that all autonomously generated candidates strictly comply with the candidate schema including `id`, `title`, `severity` (critical, high, medium, low), `category` (memory, harness-directive, reviewer-standard, automated-check, navigation-pointer, no-op-deletion), `targetScope` (upstream, consumer), `evidence`, and `proposedChange`.
- AC51: Where a generated candidate belongs to the `memory` category, the system shall include an `sdw-memory` draft record formatted with `Scenario / Context`, `DO NOT`, and `INSTEAD DO` structured fields.
- AC52: The system shall provide agent-agnostic skill instructions in `skills/sdw-retro/SKILL.md` directing the active agent harness to discover its own session transcript and logs from host facts and provide them via `--transcript <path>`.
- AC53: When `skills/sdw-retro/scripts/find_session_transcript.cjs` searches candidate roots, the system shall evaluate generic environment facts with search depth up to 6 and session identifier matching across all supported agent harnesses.
- AC54: While running in a consumer project workspace, the system shall classify framework-scoped defects as upstream issues and emit ready-to-file issue drafts for `github.com/jpolvora/spec-driven-workflow/issues` while preventing local modifications to vendored skills.
- AC55: While running in the canonical upstream repository, the system shall suggest local specifications with type `bugfix` for approved candidates.
- AC56: When `sdw-ship-pr` completes a pull request merge and updates the run state, the system shall update `state.status` to `completed` and execute the automatic retrospective when `retro.enabled` is `true`.
- AC57: Where `retro.followUp` is configured as `queue` in `sdw-batch`, the system shall synthesize draft bugfix specifications with type `bugfix` for consumer-scoped `critical` and `high` candidates via `sdw-spec new`.
- AC58: The system shall ensure `retro.enabled` defaults to `false` in `.sdw/config.schema.json` and in `sdw_config.cjs` `DEFAULT_CONFIG`.
- AC59: When `sdw-config init` initializes a consumer workspace, the system shall write all configuration keys including `retro`, `branching`, `skillsRoot`, `prePrDiscovery`, and `harness` into `.sdw/config.json` and synchronize `DEFAULT_SCHEMA` with `.sdw/config.schema.json`.
- AC60: If the autonomous candidate evaluation encounters an invalid or unparsable LLM response, then the system shall record an evaluation warning without corrupting the deterministic signals report.
- AC61: The system shall maintain 100% test pass rate across unit and integration tests asserting candidate generation, agent-agnostic transcript discovery, upstream versus consumer issue partitioning, and configuration schema initialization.
- AC62: The system shall deliver requirements for remote work item #147: Retro RETRO-003: close verified-delivered tracker issues on integration-branch merge.
- AC63: The system shall deliver requirements for remote work item #148: Retro RETRO-004: host AGENTS.md add website/docs sync and island regeneration rule (host-only, no product skill change).
- AC64: The system shall deliver requirements for remote work item #149: Retro RETRO-005: document review-loop exhaustion recovery (--review-max-iterations resume) in run/batch protocols.
- AC65: The system shall deliver requirements for remote work item #170: Retro RETRO-101: formalize split-judge completion for truncated Step 5 diffs.
- AC66: The sdw-retro system shall consumers: name every known consumer of each touched field, symbol, or state file (including other skills), or state `n/a because...` when none applies.
- AC67: The sdw-retro system shall ordering keys: name the ordering keys selection logic depends on (timestamps, mtimes, sequence fields) and how ties or stale values are handled, or state `n/a because...`.
- AC68: The sdw-retro system shall legacy data: describe legacy on-disk data written before this change and how it is read or handled, or state `n/a because...`.
- AC69: The sdw-retro system shall multi-attempt and failure-after-success sequences: repeated finder invocations are idempotent and read-only; failure-after-success is `n/a because` the finder has no persistent state or success record to invalidate.
- AC70: The system shall deliver requirements for remote work item #172: Retro RETRO-103: update PR descriptions via REST pulls endpoint (GraphQL Projects deprecation).
- AC71: The system shall deliver requirements for remote work item #173: Retro RETRO-104: pin worker environment determinism (Node 22, clean NODE_TEST_CONTEXT, memo PATH) in dispatch prompts.
- AC72: The system shall deliver requirements for remote work item #174: Retro RETRO-105: allow no-change task completion in task finish for already-satisfied tasks.
- AC73: When the host is OpenCode, the system shall include the OpenCode data directory roots in transcript-finder search roots ahead of generic environment-variable roots.
- AC74: When the current OpenCode session transcript exists under the searched roots, the system shall return found:true with its path, source, sessionId, and score, and shall print no transcript content.
- AC75: When no transcript matches within the configured bounds, the system shall return found:false with roots, entriesScanned, and elapsedMs, and shall write no files.
- AC76: The sdw-retro system shall producers: host-fact and root discovery in `skills/sdw-retro/scripts/find_session_transcript.cjs` produces the ordered root list; the OpenCode data directory is a producer input added by this change.
- AC77: The sdw-retro system shall known consumers (retro hint): sdw-retro Step 2 transcript location.
- AC78: The sdw-retro system shall ordering keys: root preference order (preferred platform roots first, then the rest, sliced to MAX_ROOTS) and candidate score decide ties; no timestamp or mtime selection is introduced.
- AC79: The sdw-retro system shall legacy data: existing captured-mode fallback files (`.sdw/state/retro-session-{runId}.md`) keep working unchanged; the finder stays read-only and writes nothing in either outcome.
- AC80: The sdw-retro system shall invariants touched (retro hint): Transcript discovery must never print transcript content, only paths and scores.
- AC81: The sdw-retro system shall known consumers (retro hint): sdw-run automatic retro after delivery when retro.enabled is true.
- AC82: The sdw-retro system shall retrospectives review completed runs after delivery and report deterministic signals plus candidate follow-ups without blocking delivery.
- AC83: The sdw-retro system shall candidate validation rejects malformed or non-actionable entries and deduplicates against tracked state.
- AC84: The sdw-retro system shall generates retrospective reports and candidate JSON from a completed run's transcript, state, and delivery evidence.
- AC85: The sdw-retro system shall supports automatic post-delivery retrospective execution when `retro.enabled` is true.
- AC86: The sdw-retro system shall reads `.sdw/state/` run records and transcript files; writes retrospective reports and candidates under configured output paths.
- AC87: The sdw-retro system shall node.js >=22.20.0 <23 with CommonJS `.cjs` modules and standard-library APIs only.
- AC88: The sdw-retro system shall zero runtime npm dependencies and portable paths inside the project root.
- AC89: The sdw-retro system shall sdw-retro: product area documented in the Product Constitution.
- AC90: The sdw-retro system shall current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- AC91: The sdw-retro system shall binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

### Invariants & Edge Cases

- Producers: the reverse-specs command generates this file from the Product Constitution bundle alone.
- Consumers: human experimenters reading the generated specifications.
- Ordering keys: router area order determines local numbering, with the project architecture specification first when present.
- Legacy data: summary-only constitution bundles still convert, with missing detail marked as gaps.
- Multi-attempt sequences: a repeated run without the force flag refuses untouched, and forced regeneration swaps only after successful generation.

### Negative scenarios

- A broken constitution link is reported as a gap and conversion continues from the readable remainder.
- A non-empty output directory without the force flag is refused untouched.
- A generated specification that fails authoring validation aborts before the output directory swap.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
