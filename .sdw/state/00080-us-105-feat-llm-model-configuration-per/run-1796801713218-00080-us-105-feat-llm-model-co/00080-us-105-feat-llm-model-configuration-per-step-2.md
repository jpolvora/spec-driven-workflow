# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00080-us-105-feat-llm-model-configuration-per
- **Run ID:** run-1796801713218-00080-us-105-feat-llm-model-co
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-09T07:35:13.234Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| concurrency_and_ordering | How should task execution ordering be scheduled? | (Recommended) Execute sequentially by default, parallelizing only independent DAG tasks | Recommended default |
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 2
- **Gaps Resolved:** 2

## Technical Blueprint

- **Architectural Approach:** Establish deterministic architectural standards, test criteria, and automated verification boundaries for feat: llm model configuration per agent role (llmConfig).
- **Test Plan:** Unknown `llmConfig` key rejected: `sdw-doctor check` fails with a descriptive unknown-key error.
- **Target Files:**
  - `.sdw/config.json`
  - `skills/sdw-run/scripts/harness_adapters.cjs`
  - `skills/sdw-run/scripts/score_evaluator.cjs`
  - `skills/sdw-run/scripts/review_evaluator.cjs`
  - `.sdw/config.schema.json`

## Refined Spec Snapshot

```markdown
---
id: "105"
slug: 00080-us-105-feat-llm-model-configuration-per
title: "feat: llm model configuration per agent role (llmConfig)"
source: github
type: feature
status: ready-to-implement
specDate: 2026-12-09
---
# Specification — feat: llm model configuration per agent role (llmConfig)

## Description

## Problem

SDW dispatches many different subagents with very different cost/quality trade-offs, but model selection is fragmented:

- `scoring.judgeModel` / `judgeProvider` / `judgeEffort` only covers the Step-5 judge.
- `codeReview.model` / `effort` only covers the Step-7 reviewer.
- `harness.subagent.defaultModel` / `defaultEffort` is a single global default for implementation workers.
- The host orchestrator, fixer, ship/PR-convergence, retro, refinement, and test-authoring roles have no per-role model knob at all.

Operators want e.g. a strong model for implementation/orchestration and a cheap fast model for judge/reviewer (or vice versa), without changing the model for everything. Today that requires editing several unrelated config sections, and some roles cannot be tuned at all.

## Proposal: `llmConfig` per agent role

Add a single `llmConfig` section to `.sdw/config.json` (+ `config.schema.json`), keyed by agent role. Every role defaults to `"current"` (inherit the model the user selected in their harness; current behavior, zero breaking change). The user overrides only the roles they care about:

```json
{
  "llmConfig": {
    "orch": "current",
    "implement": "current",
    "test": "current",
    "judge": "current",
    "reviewer": "current",
    "fixer": "current",
    "ship": "current",
    "retro": "current",
    "refine": "current"
  }
}
```

Examples:

```json
{
  "llmConfig": {
    "orch": "opencode-go/muse-spark-1.3-contributor",
    "implement": "opencode-go/muse-spark-1.3-contributor",
    "judge": "opencode-go/deepseek-v41-flash",
    "reviewer": "opencode-go/deepseek-v41-flash",
    "fixer": "current",
    "test": "current"
  }
}
```

Values are harness-native model IDs; `"current"` (or `null`/absent) means "do what we do today". Optional per-role `effort` (low/medium/high) should ride along where the harness supports it.

## Roles to cover (enumerated from this repo)

Please confirm/adjust this list during design; each should resolve through one `llmConfig` key:

1. `orch` — host orchestrator agent: the main session driving `sdw-run` / `sdw-batch` pauses (`task next` → `task finish`, `score submit`, `review submit`, `review fix-finish`, `batch resume`). Today: always `current`, no knob.
2. `implement` — Step-4 task implementation subagent (DAG task worker envelope; `harness_adapters.cjs`, `role: implementation worker`). Includes `task-refine` in `--second-pass`. Today: `harness.subagent.defaultModel` / `defaultEffort` (`flash` / `low`).
3. `test` — test-authoring half of segregated pairs (`implementation.segregateTests: true`, `testPatterns`). Cheaper model is often enough here; today it shares the `implement` default with only a scope-fence difference.
4. `judge` — Step-5 conformance judge (`role: conformance_judge`, fresh-context envelope via `score_evaluator.buildJudgeEnvelope`). Today: `scoring.judgeMode` + `judgeModel` / `judgeProvider` / `judgeEffort` / `judgeApiEndpoint` / `judgeTimeoutMs` / `judgeCriticity`.
5. `reviewer` — Step-7 code reviewer (`role: code_reviewer`, fresh-context via `review_evaluator`, `sdw-code-review`). Today: `codeReview.mode` + `codeReview.model` / `effort` / `maxIterations`.
6. `fixer` — Step-7 remediation (`role: review_fixer` via `sdw-fixer`; also `sdw-ship-pr` Step-5 convergence fixes). Reviewer and fixer must stay separate (never self-approve), so they need independent keys. Today: no model knob.
7. `ship` — Step-8 PR preparation / delivery / post-PR review-convergence loop (`sdw-ship-pr`: pre-PR gates, push, PR create/reuse, thread polling, `maxPreemptions`). Today: no model knob (host agent).
8. `retro` — `sdw-retro` post-run analysis (deterministic signals + operator/agent candidate judgments, `retro.enabled`, `state.retro`). Today: no model knob.
9. `refine` — Step-2 refinement/grilling + Step-3 DAG decomposition + Step-1 spec derivation. Today: host-driven with `autoResolveGaps`; batch auto-resolves, single-spec asks the user. A model key future-proofs hosted refinement.
10. `batch` (optional, likely alias of `orch`) — `sdw-batch` queue driver (`run` / `resume` / follow-up stage). It never implements itself; if it needs no LLM calls, document it as `orch` alias rather than a separate key.

Out of scope but related: `sdw-spec new/import/grill`, `sdw-memory classify/query`, `sdw-changelog`, `sdw-doctor`, `sdw-config` — deterministic scripts + host prompts; include only if they gain subagent dispatch later.

## Suggested behavior / acceptance criteria

- [ ] `config.schema.json` gains `llmConfig` with one key per role above; unknown keys rejected, values are non-empty strings, `"current"` is the default for every key.
- [ ] Resolution precedence per role: explicit `llmConfig.<role>` > legacy per-section knob (`scoring.judgeModel`, `codeReview.model`, `harness.subagent.defaultModel`, …) > `"current"`. Document whether legacy knobs are deprecated or remain as overrides.
- [ ] Every dispatch envelope (`task next`, judge envelope, reviewer envelope, fixer brief) carries the resolved `model` (+ `effort` where supported) so `harness_adapters` (`opencode` / `cursor` / `claude-code` / `antigravity` / `generic`) can select it; envelopes today already carry `model: null` — wire the resolved value through.
- [ ] `subagent` / `command` / `host` / `cli` execution modes keep working: when a role runs in `command`/`host` mode the model key is recorded but no harness dispatch changes.
- [ ] `sdw-doctor check` validates `llmConfig` keys/values; `sdw-config check` reports the effective model per role.
- [ ] Docs: migration note showing before (3 scattered knobs) → after (1 table), plus 1–2 copy-paste recipes (e.g. "strong implement, cheap judge/reviewer").
- [ ] Zero breaking change: repos without `llmConfig` behave exactly as today.

## Context

- Consumer repo: homelab orchestrator (`jpolvora/orchestrator`), SDW skills pinned at `fb643a9`.
- Existing knobs: `scoring.*`, `codeReview.*`, `harness.adapter` (`auto|antigravity|claude-code|opencode|cursor|generic`), `harness.subagent.defaultModel=default "flash"`, `defaultEffort=default "low"`, `implementation.mode/timeoutMs`.
- Related code: `skills/sdw-run/scripts/harness_adapters.cjs` (envelope `model`/`effort`), `skills/sdw-run/scripts/score_evaluator.cjs` (`resolveJudgeConfig`), `skills/sdw-run/scripts/review_evaluator.cjs` (`code_reviewer` / `review_fixer` envelopes), `.sdw/config.schema.json` (`scoring`, `codeReview`, `harness`, `implementation`).


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for feat: llm model configuration per agent role (llmConfig).

### Prior Work Sweep

Inspected `skills/sdw-run/scripts/harness_adapters.cjs` (envelope `model` defaulting to `subagentDefaults.defaultModel`), `skills/sdw-run/scripts/score_evaluator.cjs` (`resolveJudgeConfig`, `conformance_judge` envelope with `model: null`), `skills/sdw-run/scripts/review_evaluator.cjs` (`code_reviewer` envelope with `reviewConfig.model || null`, `review_fixer` brief), `.sdw/config.schema.json` (`scoring`, `codeReview`, `harness.subagent`, `implementation`), and related specs 00078 (harness adapters), 00027 (judge scoring), 00025 (code review), 00073/00074 (segregation/testing flags). Tracker reference is issue #105.

## Acceptance Criteria

- AC1: The system shall support an `llmConfig` section with keys `orch`, `implement`, `test`, `judge`, `reviewer`, `fixer`, `ship`, `retro`, and `refine` where absent, null, or `"current"` inherits the harness model and unknown keys fail validation.
- AC2: The system shall resolve each role as the explicit `llmConfig` value first, then the legacy per-section knob, then `"current"` while documenting legacy knobs as supported overrides.
- AC3: The system shall carry the resolved model and effort in every subagent dispatch envelope for `implement`, `test`, `judge`, `reviewer`, and `fixer` across all harness adapters.
- AC4: While a role executes in `command` or `host` mode, the system shall record the resolved model key without changing harness dispatch behaviour.
- AC5: The system shall fail `sdw-doctor check` on invalid `llmConfig` keys or values and report the effective model, effort, and source per role in `sdw-config check`.
- AC6: The system shall publish a migration note mapping scattered legacy knobs to the unified table with recipes for strong implement models and cheap judge and reviewer models.
- AC7: While `llmConfig` is absent, the system shall preserve existing resolution behaviour for every role.
- AC8: While a configured model is unavailable in the active harness, the system shall fall back to `current` and log the role, the requested model, and the fallback source without failing the run.
- AC9: The system shall instruct every skill dispatch prompt for `sdw-run`, `sdw-batch`, `ship`, `review`, `fixer`, `retro`, and `refine` to honor the resolved model passed in the envelope or default to `current` in a harness-agnostic way.

## Notes

- Imported from github as item #105.
- `sdw-run`, `sdw-batch`, `ship` (`sdw-ship-pr`), `review` (`sdw-code-review` / Step-7), `fixer` (`sdw-fixer`), `retro`, and `refine` honor the resolved `llmConfig` model per role; skill dispatch prompts carry the instruction so any harness selects the passed model or defaults to `current`.
- Fallback rule: when the configured model ID is unknown or unavailable in the active harness (`opencode` / `cursor` / `claude-code` / `antigravity` / `generic`), resolve to `current`, log role plus requested model plus fallback source, and continue the run without failing.
- Harness and agent agnosticism is preserved: no harness-specific model names are hardcoded; `llmConfig` values stay opaque harness-native IDs and only the envelope plus the skill prompt instruct the subagent to honor them.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Separate `batch` llmConfig key | `batch` is documented as an alias of `orch`; it never implements itself and adds no independent dispatch surface |
| Legacy knob removal (`scoring.*`, `codeReview.*`, `harness.subagent.*`) | Legacy knobs remain as fallbacks under explicit `llmConfig.<role>`; removal would break existing repos |
| `sdw-spec` / `sdw-memory` / `sdw-changelog` subagent dispatch | Deterministic scripts + host prompts with no subagent dispatch today; include only if they gain dispatch later |
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00080-us-105-feat-llm-model-configuration-per |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |

| concurrency_and_ordering | Execute sequentially by default, parallelizing only independent DAG tasks | Grilling decision confirmed | y |


| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | Yes |
| llmConfig role set (Round 1) | 9 keys: `orch`, `implement`, `test`, `judge`, `reviewer`, `fixer`, `ship`, `retro`, `refine`; `batch` documented as `orch` alias | Single per-role model table covering issue roles; 7 ACs is below the ~15-AC split signal so no split | Yes |
| Per-role value shape (Round 1) | String model ID or `{model, effort}` object; `"current"` / `null` / absent means inherit harness model | Carries the issue's optional per-role effort where the harness supports it with strict validation | Yes |
| Resolution precedence (Round 1) | Explicit `llmConfig.<role>` > legacy per-section knob > `"current"`; legacy knobs remain as overrides and are documented, not deprecated | Zero breaking change for repos without `llmConfig` | Yes |
| Spec scope fence (Round 1) | Single spec, no split; sibling deterministic paths stay out of scope except `sdw-doctor check` and `sdw-config check` reporting | One independently deliverable feature despite many call-site touches; cross-reference siblings if they gain dispatch | Yes |
| Current semantics (Round 2) | Absent / `null` / `"current"` inherit the harness model; empty string and unknown keys fail validation | Strict inherit plus hard fail catches typos like `reviewr` and matches AC1 | Yes |
| Central resolver (Round 2) | One `resolveLlmConfig(role)` helper used by `harness_adapters`, `score_evaluator`, `review_evaluator`, doctor and config checks | Single precedence rule avoids per-caller drift | Yes |
| Envelope wiring (Round 2) | Subagent envelopes (`implement`, `test`, `judge`, `reviewer`, `fixer`) carry resolved `model` + `effort`; host/command roles (`orch`, `ship`, `retro`, `refine`) record the key with no dispatch change | Adapters (`opencode`/`cursor`/`claude-code`/`antigravity`/`generic`) select only where subagents dispatch | Yes |
| Doctor and config reporting (Round 2) | `sdw-doctor check` fails on unknown keys or bad values; `sdw-config check` prints the effective model and effort per role plus its source | Gives AC5 a directly observable proof | Yes |
| Docs deliverable (Round 2) | Migration note (before 3 scattered knobs, after 1 table) plus 2 copy-paste recipes in skill docs | Proves AC6 without scattering consumer guidance | Yes |
| Specific DoR proof set (Round 3) | 7-row DoR covering schema, resolver, envelopes, host modes, doctor and config reporting, docs, and zero-break compat | Every DoR row names a direct verification method | Yes |
| Failing scenarios (Round 3) | Unknown key, empty model, invalid effort, and unsupported-effort handling locked in Validation notes | Strict validation is provable without overfitting | Yes |
| Unsupported effort (Round 3) | Model selects normally and effort is logged but ignored where the adapter lacks support | Preserves cross-harness portability | Yes |
| Zero-break proof (Round 3) | `npm test` suite plus a no-`llmConfig` fixture asserting current and legacy resolution | Matches the issue zero-breaking-change guarantee | Yes |
| Strict EARS reword (Round 3) | AC1-AC7 tightened to Ubiquitous and State-driven EARS with no scope change, 7 ACs kept | Closes grill with grammatically strict and atomic criteria | Yes |
| Cross-skill honor (follow-up) | `sdw-run`, `sdw-batch`, `ship`, `review`, `fixer`, `retro`, and `refine` dispatch prompts honor the resolved model or default to `current` | Every skill path resolves through the same central helper and envelope | Yes |
| Unavailable-model fallback (follow-up) | Unknown or unavailable model IDs fall back to `current` with a log naming role, requested model, and fallback source and the run continues | Avoids hard failure on harness-specific model gaps while staying observable | Yes |
| Harness-agnostic instruction (follow-up) | Skill prompts instruct the subagent to honor the passed model or default, with opaque harness-native IDs and no hardcoded harness names | Preserves harness and agent agnosticism across `opencode`, `cursor`, `claude-code`, `antigravity`, and `generic` | Yes |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| llmConfig schema | `config.schema.json` accepts 9 role keys with `current` default and rejects unknown keys or empty values | JSON-schema validation plus `sdw-doctor check` on good and bad fixtures |
| Central resolver | One `resolveLlmConfig(role)` helper implements explicit value, then legacy knob, then `current` | Unit test resolver matrix covering explicit, legacy-only, and absent cases |
| Subagent envelopes | `implement`, `test`, `judge`, `reviewer`, and `fixer` envelopes carry resolved model and effort | Inspect `task next`, judge, reviewer, and fixer briefs in dry-run output |
| Host and command modes | `orch`, `ship`, `retro`, and `refine` record the resolved key with no dispatch change | Run in `command` and `host` modes and confirm logs show the key and dispatch is unchanged |
| Doctor and config reporting | `sdw-doctor check` fails on bad keys or values and `sdw-config check` shows effective model, effort, and source per role | Run both checks against passing and failing fixtures |
| Docs and recipes | Migration note maps scattered legacy knobs to one table with strong-implement and cheap judge-reviewer recipes | Read skill docs for the before-after table and both recipes |
| Zero-break compatibility | Repository without `llmConfig` resolves every role to existing behaviour and the suite passes | Run `npm test` plus a no-`llmConfig` fixture asserting current and legacy resolution |
| Cross-skill honor | `sdw-run`, `sdw-batch`, `ship`, `review`, `fixer`, `retro`, and `refine` prompts honor the envelope model or default to `current` | Inspect run, batch, ship, review, fixer, retro, and refine dispatch prompts and envelopes in dry-run output |
| Unavailable-model fallback | Unknown or unavailable model IDs resolve to `current` with a fallback log and the run continues | Run a bad-model fixture and confirm fallback log plus successful continuation |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Deterministic resolver logs naming role, resolved model, effort, and source (`llmConfig`, legacy, or `current`).
- `sdw-doctor check` exit code plus `sdw-config check` per-role table output.
- Dispatch envelopes expose resolved `model` and `effort` fields for adapter selection.

### Negative & Failing Test Scenarios

- Unknown `llmConfig` key rejected: `sdw-doctor check` fails with a descriptive unknown-key error.
- Empty model string rejected: validation fails instead of dispatching with an empty model.
- Invalid effort value rejected: any value outside `low`, `medium`, or `high` fails validation.
- Unsupported effort on an adapter without effort support: model selects normally and effort is logged but ignored.
- Unavailable model ID in the active harness: run falls back to `current`, logs role plus requested model plus fallback source, and continues without failing.
```
