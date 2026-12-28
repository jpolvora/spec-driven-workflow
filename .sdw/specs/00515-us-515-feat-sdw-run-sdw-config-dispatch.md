---
id: "515"
slug: 00515-us-515-feat-sdw-run-sdw-config-dispatch
title: "feat(sdw-run,sdw-config): dispatch host-owned roles through native subagents and external models through sdw_runner"
source: github
sourceIssue: 515
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/515
priority: high
type: feature
status: implemented
specDate: 2026-12-28
---
# feat(sdw-run,sdw-config): dispatch host-owned roles through native subagents and external models through sdw_runner

**Priority:** high

**Goal:** When `enableMultiAgent` is true, route each role dispatch through the host harness's native subagent feature when the role's resolved agent equals the detected host harness with a compatible model, and delegate only external agents and models to the `sdw_runner.cjs` CLI wrapper.

**Why:** With `enableMultiAgent` on, every role is currently delegated to a CLI subprocess through `sdw_runner.cjs`, even when the role targets the same opencode or antigravity harness that is running the orchestrator. That pays a redundant CLI process and context round-trip for roles the host can spawn natively as a subagent, and it prevents the host from using its own subagent model/effort controls. External agents such as `antigravity` invoked from an `opencode` host still require the CLI wrapper because the host cannot dispatch a foreign harness natively.

**User-visible change:** Envelopes, prompts, status tables, and runner records show a `dispatchChannel` (`host-subagent` or `cli-runner`). Host-owned roles emit a native subagent instruction block and no `sdw_runner.cjs` command; external roles keep the runner command. `sdw_runner.cjs` is used only when the host cannot dispatch the role's agent/model natively.

**Scope:**
- Add one dispatch-channel resolver in `llm_config.cjs` derived from the resolved role agent/model and the detected host harness.
- Unify host detection between `llm_config.cjs` and `harness_adapters.cjs`, requiring direct session evidence for host-native routing (ambient or filesystem install markers alone resolve `generic`).
- Emit host-native subagent envelopes and prompt blocks for `opencode` and `antigravity` hosts (concrete instructions), with a generic contract fallback for other matched hosts.
- Skip CLI preflight probes and omit the runner command for host-subagent roles; keep fail-closed behavior on native failure with no silent runner fallback.
- Write and close lightweight host-subagent dispatch records under `{stateDir}/runner/` without PID/watchdog semantics, and surface their channel and stale state in `sdw_runner status`/`reconcile` and `sdw-monitor`.
- Strip foreign harness environment prefixes when `sdw_runner.cjs` spawns an external CLI child.

**Out of scope:**
- Adding any new configuration key or toggle; behavior is automatic under `enableMultiAgent`.
- Redesigning the existing `sdw_runner.cjs` watchdog, retry, timeout, or recovery-action semantics for `cli-runner` roles.
- Adding new host detection markers or new harness adapters beyond the existing adapter registry.
- Changing SCM issue routing, spec authoring, or `sdw-batch` delivery behavior.

**Human-owned decisions:**
- Native subagent is selected only when resolved agent equals detected host harness and the model is compatible with that host; explicit external agents always use `sdw_runner.cjs`.
- Host detection precedence stays `harness.adapter` (when not `auto`) then session env evidence, else `generic`.
- Incompatible host/model pairs fail closed with a named error and never silently fall back to `sdw_runner.cjs`.
- Host-subagent dispatches are recorded as lightweight runner-directory records closed by the matching finish command, with stale computed by timeout or step advance, never by PID.

## Implementation Plan

### Prior Work Sweep
- `skills/sdw-config/scripts/llm_config.cjs` already resolves per-role `{ agent, model, effort }` via `resolveRoleConfig` and detects the host through `detectHostHarness` (explicit `harness.adapter`, session env markers, else `generic`), while `skills/sdw-run/scripts/harness_adapters.cjs` carries a second detector (`ADAPTER_REGISTRY`, `collectHarnessMatches`, `detectHarness`) with session markers plus filesystem/ambient markers.
- `skills/sdw-run/scripts/sdw_runner.cjs` builds CLI argv through `buildDispatchArgv`/`buildDispatchCommand`, probes every role CLI in `runPreflight`, forwards all harness prefixes in `sanitizedEnv`, and writes `{stateDir}/runner/{dispatchId}.json` watchdog records for CLI children.
- `skills/sdw-run/scripts/implementation_runner.cjs`, `review_runner.cjs`, `score_evaluator.cjs`, and `sdw_run.cjs` embed a `## Multi-Agent Dispatch` runner command in envelopes/prompts whenever `enableMultiAgent` is true; `sdw_monitor.cjs` exposes runner records with a `stale` flag.
- No dispatch channel distinction or native-subagent envelope path exists today.

### Files & Symbols
- `skills/sdw-config/scripts/llm_config.cjs`: add `resolveHostHarness`, `resolveDispatchChannel`, and host/model compatibility helper; make `detectHostHarness` share the adapter-registry rules and require session evidence for a non-generic host; return `dispatchChannel` (`host-subagent` | `cli-runner`) from role resolution.
- `skills/sdw-run/scripts/harness_adapters.cjs`: consume the shared host detector; add a host-native dispatch formatter (`formatHostNativeDispatch` or equivalent) with concrete opencode and antigravity instruction callouts plus generic contract fallback, carrying resolved model/effort references.
- `skills/sdw-run/scripts/sdw_runner.cjs`: `runPreflight` skips host-subagent roles; add native record write/close helpers and include `dispatchChannel` on runner records; update `getRunnerStatus`/`reconcileRunnerRecords` to skip PID logic for host-subagent records and mark stale by timeout or step advance; update `sanitizedEnv(env, agent)` to retain only the target agent's prefixes plus the generic allowlist.
- `skills/sdw-run/scripts/implementation_runner.cjs`, `skills/sdw-run/scripts/review_runner.cjs`, `skills/sdw-run/scripts/score_evaluator.cjs`, `skills/sdw-run/scripts/sdw_run.cjs`: emit `dispatchChannel` and the host-native instruction block (no runner command) for host-subagent roles; emit the runner command only for cli-runner roles; write native records at envelope emission and close them in `cmdTaskFinish`, `cmdScoreSubmit`, `cmdReviewSubmit`, and `cmdReviewFixFinish`.
- `skills/sdw-monitor/scripts/sdw_monitor.cjs`: surface `dispatchChannel` and stale state for host-subagent records without PID assumptions.
- `skills/sdw-run/references/orchestrator_protocol.md`, `skills/sdw-monitor/references/monitor_contract.md`, `skills/sdw-config/references/config_spec.md`, `skills/sdw-config/references/llm_config_migration.md`: document channel routing, native records, session-evidence detection, and the absence of a new config key; regenerate `docs/index.html` with `node scripts/build-site.cjs` when skill text changes.
- `tests/sdw_config.test.cjs`, `tests/sdw_harness_adapters.test.cjs`, `tests/sdw_run_dispatch.test.cjs`, `tests/sdw_profile_harness_validation.test.cjs`, `tests/sdw_monitor.test.cjs`: add deterministic coverage for the resolver, envelopes, preflight skip, fail-closed mismatch, records, sanitized env, and monitor stale state.

### Steps
1. **Unify host detection and add the dispatch-channel resolver.**
   Move the single detection rule set into `llm_config.cjs` built from the adapter registry, require direct session evidence for non-generic hosts, and add `resolveDispatchChannel(config, role, options)` that returns `host-subagent` only when the resolved agent equals the host and the model is compatible. Refusal for incompatible host/model returns a named error instead of a channel.
   - Done when: opencode and antigravity unit cases resolve expected channels and incompatible cases fail closed naming role, agent, model, and host.

2. **Add host-native dispatch formatting in harness adapters.**
   Add concrete opencode and antigravity native subagent instruction blocks (naming resolved model and effort) plus a generic contract fallback, and reuse the shared host detector in `formatDispatch`.
   - Done when: formatter tests cover opencode, antigravity, and generic hosts and emit no CLI command for host-subagent output.

3. **Wire dispatchChannel into envelopes, prompts, and native records.**
   Update task, judge, reviewer, and fixer envelope/prompt emitters to include `dispatchChannel`; emit the host-native block and omit `sdw_runner.cjs` commands for host-subagent roles; write native dispatch records at emission and close them at task finish, score submit, review submit, and review fix-finish.
   - Done when: envelope tests assert channel-specific output and native record lifecycle for both channels.

4. **Update preflight, reconciliation, monitor, and environment sanitization.**
   Skip CLI probes for host-subagent roles in `runPreflight`; make `getRunnerStatus`/`reconcileRunnerRecords` and `sdw_monitor.cjs` recognize host-subagent records without PID logic and compute stale by timeout or step advance; strip foreign harness env prefixes in `sanitizedEnv`.
   - Done when: preflight, status/reconcile, monitor, and child-env tests pass, including stale and legacy-record cases.

5. **Update documentation and run validation.**
   Document the channel contract and run the authoring validation, targeted tests, and full `npm test`, regenerating the docs site island when skill prose changes.
   - Done when: `validate_spec.cjs --mode=authoring` and `npm test` exit `0` and the docs site consistency tests pass.

### Acceptance Criteria (EARS)
- AC1: When `enableMultiAgent` is true and a role resolves to an agent equal to the detected host harness with a compatible model, the system shall mark that role `dispatchChannel: "host-subagent"` and omit the `sdw_runner.cjs` dispatch command from its envelope and prompt.
- AC2: When a role resolves to an agent other than the detected host harness, the system shall mark it `dispatchChannel: "cli-runner"` and include the `sdw_runner.cjs dispatch` command naming that agent.
- AC3: When host detection runs, the system shall prefer an explicit non-auto `harness.adapter`, then direct session evidence from the running host, and otherwise return `generic` so routing falls back to `cli-runner`.
- AC4: If a role resolves to the host agent with a model incompatible with that host, then the system shall fail closed before prompt writes naming role, agent, model, and host.
- AC5: When `sdw_runner.cjs preflight` runs with `enableMultiAgent` true, the system shall skip CLI binary probes for host-subagent roles and probe only cli-runner roles.
- AC6: When an envelope emitter dispatches a host-subagent role, the system shall write a record under `{stateDir}/runner/` with `dispatchChannel: "host-subagent"`, `status: "native_dispatched"`, and no PID, and the matching finish command shall close that record as completed or failed.
- AC7: When `sdw_runner.cjs status`, `reconcile`, or `sdw-monitor` reads a host-subagent record, the system shall skip PID orphan reconciliation and shall mark the record stale when its step is no longer awaiting it or its timeout elapses.
- AC8: When `sdw_runner.cjs` spawns an external CLI child for agent X, the system shall pass only X's harness environment prefixes plus the generic environment allowlist.
- AC9: When a host-subagent dispatch fails or leaves invalid evidence, the system shall fail closed without automatically re-running the role through `sdw_runner.cjs`.
- AC10: While `enableMultiAgent` is false, the system shall preserve existing subagent and CLI dispatch behavior with no host-subagent routing and no native dispatch records.
- AC11: When a host-subagent prompt is rendered for opencode or antigravity, the system shall include a concrete host-native subagent instruction block naming resolved model and effort, with a generic contract fallback for other matched hosts.

## Invariants & Edge Cases
- INV1: Producers and consumers — role resolution precedence (explicit `llmConfig` or profile agent over host default) and resolved model/effort values remain unchanged; `llm_config.cjs` is the sole producer of `dispatchChannel`, consumed by envelope emitters, `sdw_runner.cjs`, and `sdw-monitor`. (AC1, AC2)
- INV2: Only `sdw_runner.cjs dispatch` spawns external CLI workers; host-subagent roles never spawn a CLI process. (AC1, AC2)
- INV3: Existing runner watchdog retries, timeouts, and `classifyDispatchOutcome` semantics stay unchanged for cli-runner roles. (AC9)
- INV4: Every host-subagent record has no `pid`/`pgid` and is never reaped by PID checks. (AC6, AC7)
- INV5: Legacy data — legacy runner records without `dispatchChannel` read as `cli-runner`. (AC7)
- INV6: Ordering keys and multi-attempt/failure-after-success sequences — a native record left behind by an advanced step is marked stale without termination, a later finish call updates only its matching `dispatchId` record, and host-subagent failure closes the record failed with no automatic fallback retry through `sdw_runner.cjs`. (AC6, AC7, AC9)

### Negative scenarios
- NS1: An opencode host role with explicit `agent: "antigravity"` and model `gemini-helium-medium` resolves `cli-runner` and emits a `sdw_runner.cjs` command for `agy`. (AC2)
- NS2: An opencode host role with omitted agent and model `gemini-helium-medium` fails closed naming the incompatible model instead of dispatching either channel. (AC4)
- NS3: An environment with only ambient `OPENCODE_CONFIG` and no session marker resolves `generic` and routes `cli-runner`. (AC3)
- NS4: An antigravity CLI child spawned from an opencode host receives `ANTIGRAVITY_*`/`AGY_*` and allowlisted variables but no `OPENCODE_SESSION_ID`. (AC8)
- NS5: A host-subagent finish with invalid evidence closes the record failed and triggers no automatic `sdw_runner.cjs` retry. (AC9)
- NS6: A host-subagent record past its timeout is reported stale without any PID termination attempt. (AC7)

### Validation commands
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00515-us-515-feat-sdw-run-sdw-config-dispatch.md`
- `env -i PATH="$PATH" OPENCODE_SESSION_ID=test node --test tests/sdw_config.test.cjs tests/sdw_harness_adapters.test.cjs tests/sdw_run_dispatch.test.cjs tests/sdw_profile_harness_validation.test.cjs tests/sdw_monitor.test.cjs`
- `npm test`

## Memory Reconciliation
- Consulted: `constitution/area-sdw-run.md`, `constitution/area-sdw-config.md`, and `sdw-memory` query on dispatch/harness routing.
- Fixed by this spec: Routes host-owned roles through native subagents and external roles through `sdw_runner.cjs` with channel tracking and stripped foreign harness env prefixes.
- Not fixed: n/a because watchdog/retry semantics for `cli-runner` roles and new harness adapters are intentionally out of scope.
