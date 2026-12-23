# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00199-evaluate-gemini-helium-and-hydrogen-mode
- **Run ID:** run-1797958293345-00199-evaluate-gemini-helium-a
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-22T16:51:45.976Z

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** Evaluate Google Gemini Helium and Gemini Hydrogen models for Spec-Driven Workflow (SDW) compatibility on the Google Antigravity (`agy`) harness, fix concrete `agy` CLI dispatch and session auto-detection defects verified against `agy` v1.5.27, support `agy models` as a model-catalog fallback in `sdw-config check`, and document low-cost, high-benefit `llmConfig` and `harness.effortVariants` profiles for Gemini models under `agy`.
- **Test Plan:** `ANTIGRAVITY_CONVERSATION_ID` unset and only `~/.gemini/antigravity` present alongside `OPENCODE_SESSION_ID`: expect `opencode` to win (install marker never beats foreign session evidence).
- **Target Files:**
  - `skills/sdw-run/scripts/harness_adapters.cjs`
  - `.sdw/config.json`
  - `skills/sdw-config/scripts/sdw_config.cjs`
  - `skills/sdw-config/references/llm_config_migration.md`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `tests/sdw_harness_adapters.test.cjs`
  - `tests/sdw_config_models.test.cjs`
  - `skills/sdw-retro/scripts/find_session_transcript.cjs`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `console.log(JSON.stringify(require('./skills/sdw-run/scripts/harness_adapters.cjs').diagnoseHarness(process.env`

## Refined Spec Snapshot

```markdown
---
id: null
slug: 00199-evaluate-gemini-helium-and-hydrogen-mode
title: "Evaluate Gemini Helium and Hydrogen models for SDW compatibility, improve agy CLI harness and auto-detection, and suggest low-cost high-benefit llmConfig profiles"
source: local
type: feature
status: draft
specDate: 2026-12-22
---

# Evaluate Gemini Helium and Hydrogen models for SDW compatibility, improve agy CLI harness and auto-detection, and suggest low-cost high-benefit llmConfig profiles

### Goal

Evaluate Google Gemini Helium and Gemini Hydrogen models for Spec-Driven Workflow (SDW) compatibility on the Google Antigravity (`agy`) harness, fix concrete `agy` CLI dispatch and session auto-detection defects verified against `agy` v1.5.27, support `agy models` as a model-catalog fallback in `sdw-config check`, and document low-cost, high-benefit `llmConfig` and `harness.effortVariants` profiles for Gemini models under `agy`.

### Why

When SDW runs inside Antigravity with Gemini Helium or Hydrogen models, four verified gaps degrade reliability and token cost:

1. **Invalid effort flag and suffix conflict:** `skills/sdw-run/scripts/harness_adapters.cjs` emits `--effort default` for `antigravity` whenever a role configures `effort: "default"` (such as `llmConfig.refine` in `.sdw/config.json`). Live `agy` v1.5.27 `--help` accepts only `none|low|medium|high|xhigh|max`, not `default`. Moreover, live `agy models` returns effort-suffixed Google IDs (`gemini-helium-low`, `gemini-helium-medium`, `gemini-helium-high`, `gemini-helium-xhigh`, etc.) with no bare `gemini-helium` or `gemini-4-hydrogen` IDs, so emitting `--effort` alongside a suffixed `--model` risks conflicting flags.
2. **Session auto-detection collision:** `isSessionEvidence()` in `harness_adapters.cjs` matches only `/^[A-Z][A-Z0-9_]*SESSION_ID$/`. Live Antigravity sessions export `ANTIGRAVITY_CONVERSATION_ID`, `ANTIGRAVITY_ROOT_CONVERSATION_ID`, `ANTIGRAVITY_TRAJECTORY_ID`, and `ANTIGRAVITY_AGENT`, none of which match. When another session env var such as `OPENCODE_SESSION_ID` is also inherited, `detectHarness()` returns `opencode` instead of `antigravity`.
3. **Missing `agy` cost/benefit and safety flags:** `formatDispatch()` emits only `agy -p "<prompt>" [--model <model>] [--effort <effort>]`. It omits `--disable-slash-commands` (preventing `/` paths or skill tokens from triggering unintended expansion), `--mode` (`plan` for read-only judge/reviewer roles, `accept-edits` for writer roles), and `--print-timeout` (avoiding unbounded `0s` waits on stalled turns).
4. **Catalog blindness:** `resolveModelCatalog()` in `skills/sdw-config/scripts/sdw_config.cjs` queries only `--models`, `config.availableModels`, and `opencode models`. Consumers running purely on Antigravity have no automatic catalog validation against `agy models`.

Additionally, teams adopting Antigravity need a clear cost/benefit comparison between Gemini Helium and Gemini Hydrogen (plus Neon/Carbon/Orchestrator context) and ready-to-validate `llmConfig` recipes rather than guessing role models and effort levels.

### User-visible change

- `sdw-run` dispatches Antigravity CLI subagents with valid `--effort` flags (omitting `default` and omitting `--effort` whenever `--model` already carries an effort suffix), `--disable-slash-commands`, role-appropriate `--mode`, and `--print-timeout`, reducing wasted tokens, unintended slash expansions, and unbounded hangs.
- `detectHarness()` recognizes active Antigravity session env variables as session-class evidence so inherited foreign session markers (for example `OPENCODE_SESSION_ID`) cannot hijack an active Antigravity session.
- `sdw-config check` falls back to `agy models` when `--models` and `config.availableModels` are absent (and `opencode models` is unavailable or Antigravity is the active harness), failing open with the existing skip warning when `agy` cannot write its CLI state directory or is missing.
- `skills/sdw-config/references/llm_config_migration.md` and `skills/sdw-run/references/orchestrator_protocol.md` publish validated Gemini Helium and Hydrogen compatibility analysis plus low-cost, high-benefit `llmConfig` and `harness.effortVariants` recipes for `agy`.

### Scope

- Model compatibility and cost/benefit evaluation table (Helium vs. Hydrogen vs. Neon/Carbon/Orchestrator, including verified `sdw-run`, `sdw-config`, and `sdw-retro` gaps).
- `antigravity` adapter command-emission and `isSessionEvidence()` fixes in `skills/sdw-run/scripts/harness_adapters.cjs`.
- `agy models` catalog fallback in `skills/sdw-config/scripts/sdw_config.cjs`.
- Documented `llmConfig` and `harness.effortVariants` recipes in `skills/sdw-config/references/llm_config_migration.md` and updated `antigravity` adapter protocol notes in `skills/sdw-run/references/orchestrator_protocol.md` (and `FEATURES.md` if command-shape wording changes).
- Unit tests in `tests/sdw_harness_adapters.test.cjs` and `tests/sdw_config_models.test.cjs`.

### Out of scope

- Modifying `llmConfig` in this repository's live `.sdw/config.json` (which remains on `opencode-go/*`; the 17 verified Google/Gemini canonical IDs from `agy models` have already been added to `availableModels`).
- Changing any non-Antigravity harness adapter (`dsh`, `claude-code`, `cursor-sdk`, `cursor`, `opencode`, `muse`, `generic`) or its command shape.
- Automatically emitting `--dangerously-skip-permissions` in headless commands (stays strictly opt-in for operator-managed automation).
- Implementing Antigravity transcript discovery in `skills/sdw-retro/scripts/find_session_transcript.cjs` (noted in the compatibility table below as a follow-up gap, not built here).
- Adding runtime npm dependencies or vendor SDKs.

### Human-owned decisions

- Confirm whether `--mode plan` for read-only roles (`judge`, `reviewer`) and `--mode accept-edits` for writer roles (`implement`, `test`, `fixer`) should be emitted unconditionally on `antigravity` CLI commands or gated behind a config option. Recommended default in this spec: emit unconditionally in `formatDispatch` for known roles, omit `--mode` for unknown roles.
- Decide whether to file a separate follow-up spec for `sdw-retro` Antigravity transcript discovery (`~/.gemini/antigravity/brain/<id>/.system_generated/logs/transcript.jsonl`).

## Implementation Plan

### Model Evaluation & Compatibility Analysis (Verified 2026-12-22)

Evidence sources: live local `agy --help` (v1.5.27), live `agy models` (verified outside sandbox on 2026-12-22), live `diagnoseHarness(process.env)` inside an Antigravity Gemini Helium (High) session, `skills/sdw-run/scripts/harness_adapters.cjs`, `skills/sdw-config/scripts/sdw_config.cjs`, `skills/sdw-retro/scripts/find_session_transcript.cjs`, and public `antigravity.google` / Google documentation fetched 2026-12-22.

#### Verified Live `agy models` Google/Gemini Catalog (17 IDs, added to `.sdw/config.json` `availableModels`)

- **Helium:** `gemini-helium-low`, `gemini-helium-medium`, `gemini-helium-high`, `gemini-helium-xhigh`
- **Hydrogen:** `gemini-4-hydrogen-low`, `gemini-4-hydrogen-medium`, `gemini-4-hydrogen-high`, `gemini-4-hydrogen-xhigh`
- **Neon:** `gemini-4-neon-low`, `gemini-4-neon-medium`, `gemini-4-neon-high`, `gemini-4-neon-xhigh`
- **Carbon (no `xhigh`):** `gemini-4-carbon-low`, `gemini-4-carbon-medium`, `gemini-4-carbon-high`
- **Orchestrator (no effort suffix):** `gemini-pro-orchestrator`, `gemini-pro-orchestrator-neon`

No bare `gemini-helium` or `gemini-4-hydrogen` IDs exist in `agy models`. Non-Google partner IDs also returned by `agy models` (`claude-opus-5-5-{low,medium,high}`, `claude-sonnet-5-5-{low,medium,high}`) are intentionally excluded from the Google/Gemini list in `availableModels`.

#### Gemini Helium vs. Hydrogen vs. Frontier Models on Antigravity

| Dimension | Gemini Helium (`gemini-helium-<tier>`) | Gemini Hydrogen (`gemini-4-hydrogen-<tier>`) | Neon / Carbon (`Orchestrator` planners) |
|---|---|---|---|
| Base API token price (1M in / 1M out) | \$1.50 / \$7.50 | \$1.50 / \$7.50 | Higher tier (paid plans / PAYG) |
| Context window | 1M unified | 1M unified | 1M |
| Verified `agy models` effort suffixes | `low`, `medium`, `high`, `xhigh` | `low`, `medium`, `high`, `xhigh` | Neon: `low`, `medium`, `high`, `xhigh`; Carbon: `low`, `medium`, `high` |
| Token efficiency vs. Hydrogen | ~40%+ fewer output tokens; ~20-30% lower live task cost; up to ~2x faster at higher effort | Baseline | Higher quota burn per turn |
| Antigravity plan availability | All tiers (Free, Plus, Pro, Ultra, Workspace/Team) | All tiers (baseline default on legacy setups) | Paid Pro, Ultra, Team, PAYG, Enterprise |
| Best SDW fit | Default workhorse for `implement`, `test`, `fixer`, `refine`, `ship`, `retro`, and first-pass `judge`/`reviewer` | Compatibility fallback when Helium is unavailable | Escalation planner (`gemini-pro-orchestrator-neon` / `gemini-pro-orchestrator`) or tie-break `judge`/`reviewer` |

#### SDW Skills Compatibility Matrix (Antigravity / `agy` v1.5.27)

| SDW Component | Status | Finding / Gap | Handled in This Spec |
|---|---|---|---|
| `harness_adapters.cjs` detection | Partial | Matches `ANTIGRAVITY_*`/`AGY_*` and `~/.gemini/antigravity`, but `isSessionEvidence()` misses `ANTIGRAVITY_CONVERSATION_ID`, `ANTIGRAVITY_ROOT_CONVERSATION_ID`, `ANTIGRAVITY_TRAJECTORY_ID`, `ANTIGRAVITY_AGENT` | Yes (Step 1) |
| `harness_adapters.cjs` `--effort` | Defect | Emits `--effort default` (rejected by `agy` v1.5.27: `none\|low\|medium\|high\|xhigh\|max`) and does not omit `--effort` when `--model` already ends with an effort suffix | Yes (Step 2) |
| `harness_adapters.cjs` headless flags | Gap | Omits `--disable-slash-commands`, role-scoped `--mode`, and `--print-timeout` | Yes (Step 2) |
| `harness_adapters.cjs` confirmation | OK | Maps to `ask_question` modality | Unchanged |
| `sdw_config.cjs` catalog check | Gap | `resolveModelCatalog()` checks `--models`, `availableModels`, `opencode models`; never tries `agy models` | Yes (Step 3) |
| `sdw-run` / `llm_config.cjs` effort set | OK | Supports `low`, `medium`, `high`, `xhigh`, `max`, `default` and clamps via `harness.effortVariants` | Recipes documented (Step 4) |
| `sdw-run` 1M context vs. DAG/diff caps | Compatible | Large context fits full specs and multi-file diffs well, reducing split-judge retries when Helium is used | No code change needed |
| `sdw-retro` transcript discovery | Gap | `find_session_transcript.cjs` only adds OpenCode data/state roots; no `~/.gemini/antigravity/brain/<id>` discovery | Out of scope (follow-up spec) |

#### Recommended Low-Cost / High-Benefit `llmConfig` Profiles (`agy` + Gemini)

Every non-`current` model ID below matches the verified live `agy models` catalog in `.sdw/config.json` `availableModels`. Validate any edits with `node skills/sdw-config/scripts/sdw_config.cjs check`.

**Profile A: Helium-first frugal (best cost/benefit, all plans)**

```json
{
  "harness": {
    "adapter": "auto",
    "subagent": {
      "defaultModel": "gemini-helium-low",
      "defaultEffort": "low"
    }
  },
  "llmConfig": {
    "orch": { "model": "current" },
    "implement": { "model": "gemini-helium-medium" },
    "test": { "model": "gemini-helium-low" },
    "judge": { "model": "gemini-helium-high" },
    "reviewer": { "model": "gemini-helium-high" },
    "fixer": { "model": "gemini-helium-medium" },
    "ship": { "model": "gemini-helium-low" },
    "retro": { "model": "gemini-helium-low" },
    "refine": { "model": "gemini-helium-medium" }
  }
}
```

Why this wins on cost/benefit: keeps `orch` on `"current"` (inherits the active session model, including Orchestrator pairing when selected), encodes exact effort directly in each canonical Helium model ID (`-low` for mechanical/template roles `test`, `ship`, `retro`; `-medium` for scoped writes `implement`, `fixer`, `refine`; `-high` only for adversarial gates `judge`, `reviewer`), and avoids redundant `--effort` flags. Helium's ~40% lower output token usage saves quota on both the 5-hour rolling window and weekly cap compared with Hydrogen.

**Profile B: Escalated gate / Orchestrator (Pro / Ultra / Team / PAYG)**

Same as Profile A, setting `orch` to `{ "model": "gemini-pro-orchestrator-neon" }` (or `"gemini-pro-orchestrator"` for Carbon planning) and raising `judge` and `reviewer` to `{ "model": "gemini-helium-xhigh" }`, `{ "model": "gemini-4-neon-high" }`, or `{ "model": "gemini-4-carbon-high" }` when a spec touches multiple subsystems or after a Step 5/7 rejection. Avoid running `xhigh` on `ship`, `retro`, or routine `test` authoring. Remember `gemini-4-carbon` has no `-xhigh` ID.

**Profile C: Hydrogen fallback**

Replace `gemini-helium-<tier>` with `gemini-4-hydrogen-<tier>` only on accounts/builds where Helium is unavailable in `agy models`. Expect higher output token consumption at equal per-token pricing.

**`harness.effortVariants` note:** Because live `agy models` encodes effort in the model ID itself, omit redundant `effort` fields on suffixed `llmConfig` entries; if a consumer still wants clamping metadata for explicit overrides, map each suffixed ID to its single matching level (for example `"gemini-4-carbon-high": ["high"]`).

#### Optional `agy` Structured Output Hooks

- `--output-format json` + `--json-schema <path>`: document in `orchestrator_protocol.md` as an optional hook when structured verdict/report commands replace free-text parsing, cutting retry turns. Not forced onto general prose/file-editing tasks.
- `--dangerously-skip-permissions`: never emitted by default; document only as an explicit operator responsibility for isolated CI/sandbox runs.

### Ordered steps

1. **Recognize Antigravity session env markers in `isSessionEvidence()`.**
   In `skills/sdw-run/scripts/harness_adapters.cjs`, extend `isSessionEvidence(marker)` to recognize `ANTIGRAVITY_CONVERSATION_ID`, `ANTIGRAVITY_ROOT_CONVERSATION_ID`, `ANTIGRAVITY_TRAJECTORY_ID`, and `ANTIGRAVITY_AGENT` alongside the existing `/^[A-Z][A-Z0-9_]*SESSION_ID$/` pattern. Keep `collectHarnessMatches()`, `diagnoseHarness()`, and `detectHarness()` pure functions of injected `env` and `options.homedir`.
   Done when: a fixture env with `ANTIGRAVITY_CONVERSATION_ID` + `OPENCODE_SESSION_ID` detects `antigravity`, and a fixture with only `~/.gemini/antigravity` stays in the install-marker class below live session markers (for example `OPENCODE_SESSION_ID` + `~/.gemini/antigravity` detects `opencode`).

2. **Harden `antigravity` command emission in `formatDispatch()`.**
   In `skills/sdw-run/scripts/harness_adapters.cjs`:
   - Define `AGY_VALID_EFFORTS = ['none', 'low', 'medium', 'high', 'xhigh', 'max']` and `AGY_EFFORT_SUFFIX_RE = /-(?:none|low|medium|high|xhigh|max)$/`; emit `--effort <val>` only when the effective effort is in `AGY_VALID_EFFORTS` AND `modelFlagValue` does not already match `AGY_EFFORT_SUFFIX_RE` (so `default` is omitted and suffixed IDs such as `gemini-helium-medium` never emit a conflicting `--effort` flag).
   - Append `--disable-slash-commands` to `antigravity` print-mode commands so prompt file paths and skill tokens do not trigger slash/skill expansion.
   - Map known `llmRole` values to least-privilege `--mode`: `plan` for read-only roles (`judge`, `reviewer`), `accept-edits` for writer roles (`implement`, `test`, `fixer`); omit `--mode` for unknown or non-mapped roles.
   - Emit `--print-timeout <seconds>s` when a positive numeric `options.timeoutMs` (or role config `timeoutMs`) is supplied; omit when unset or zero so existing callers without timeouts keep deterministic output.
   - Never emit `--dangerously-skip-permissions`.
   - Preserve exact command shapes for all other adapters.
   Done when: unit tests in `tests/sdw_harness_adapters.test.cjs` verify `default` effort omission, effort-suffix deduplication (for example `--model gemini-helium-medium` omits `--effort`), valid effort emission when unsuffixed (`current`, `gemini-pro-orchestrator-neon`), `--disable-slash-commands`, role-based `--mode`, optional `--print-timeout`, and unchanged non-Antigravity adapters.

3. **Add `agy models` fallback to `resolveModelCatalog()`.**
   In `skills/sdw-config/scripts/sdw_config.cjs`, update `resolveModelCatalog(options, config)` to keep precedence `--models <file>` -> `config.availableModels` -> host CLI catalog. For the host CLI step: when the detected/configured harness is `antigravity`, try `agy models` first and fall back to `opencode models`; otherwise try `opencode models` first and fall back to `agy models`. Reuse `parseModelCatalog()` and enforce a `15000` ms timeout with `windowsHide: true`. Catch execution/read-only-fs failures silently and return `null` so `cmdCheck` keeps its existing skip warning behavior. Keep the helper injectable (for example via `options.execSync`) so tests do not invoke live network/CLI binaries.
   Done when: unit tests in `tests/sdw_config_models.test.cjs` verify `agy models` selection under Antigravity, fallback when one CLI fails, non-zero/read-only error downgrade to `skipped`, and zero change when `--models` or `availableModels` is supplied.

4. **Document Gemini Helium/Hydrogen compatibility, profiles, and `agy` flags.**
   Update `skills/sdw-config/references/llm_config_migration.md` with Profiles A/B/C and the `harness.effortVariants` snippet plus the `agy models` validation caveat. Update `skills/sdw-run/references/orchestrator_protocol.md` section 11 with the Antigravity session markers, updated `agy -p` command shape, and optional `--output-format json` / `--json-schema` note (and never-default `--dangerously-skip-permissions`). Keep `FEATURES.md` aligned with the `agy -p --effort` contract assertions in `tests/sdw_harness_adapters.test.cjs`. Do not edit `.sdw/config.json`.
   Done when: both reference files and `FEATURES.md` match the implemented behavior and contain no absolute OS paths or unverified hard-coded version pins.

5. **Run verification suite and rules audit.**
   Execute the validation commands below and confirm all checks exit `0`.
   Done when: `tests/sdw_harness_adapters.test.cjs`, `tests/sdw_config_models.test.cjs`, `sdw_rules.cjs doctor`, and `npm test` all pass.

### Exact files and symbols

- `skills/sdw-run/scripts/harness_adapters.cjs`: `isSessionEvidence()`, `collectHarnessMatches()`, `diagnoseHarness()`, `detectHarness()`, `formatDispatch()`, `AGY_VALID_EFFORTS`, `AGY_EFFORT_SUFFIX_RE`
- `skills/sdw-config/scripts/sdw_config.cjs`: `resolveModelCatalog()`, `parseModelCatalog()`, `cmdCheck()`
- `skills/sdw-config/references/llm_config_migration.md`: Antigravity Gemini Helium/Hydrogen `llmConfig` recipes and `harness.effortVariants` guidance
- `skills/sdw-run/references/orchestrator_protocol.md`: section 11 Antigravity session markers and `agy -p` dispatch contract
- `FEATURES.md`: existing `agy -p --effort` line alignment (only if wording requires refresh)
- `tests/sdw_harness_adapters.test.cjs`: session-marker collision and `agy` dispatch flag assertions
- `tests/sdw_config_models.test.cjs`: `agy models` catalog fallback and fail-open skip assertions

### Acceptance Criteria

- AC1: When the environment carries `ANTIGRAVITY_CONVERSATION_ID`, `ANTIGRAVITY_ROOT_CONVERSATION_ID`, `ANTIGRAVITY_TRAJECTORY_ID`, or `ANTIGRAVITY_AGENT`, the system shall classify the `antigravity` match as session evidence in `isSessionEvidence()`.
- AC2: When both `ANTIGRAVITY_CONVERSATION_ID` and `OPENCODE_SESSION_ID` are present in the environment, the system shall detect `antigravity` ahead of `opencode` in `detectHarness()`.
- AC3: When only the `~/.gemini/antigravity` filesystem marker is present alongside `OPENCODE_SESSION_ID`, the system shall detect `opencode` ahead of `antigravity`.
- AC4: When `formatDispatch()` targets `antigravity` and the resolved effort is `default` or not in `none|low|medium|high|xhigh|max`, the system shall omit `--effort` from the emitted CLI command.
- AC5: When `formatDispatch()` targets `antigravity` with an unsuffixed or omitted model and an effective effort in `none|low|medium|high|xhigh|max`, the system shall emit `--effort <value>` in the CLI command.
- AC6: When `formatDispatch()` targets `antigravity` with a model ID ending in `-(none|low|medium|high|xhigh|max)`, the system shall omit `--effort` from the emitted CLI command.
- AC7: When `formatDispatch()` targets `antigravity`, the system shall include `--disable-slash-commands` in the emitted CLI command.
- AC8: When `formatDispatch()` targets `antigravity`, the system shall map read-only roles (`judge`, `reviewer`) to `--mode plan`.
- AC9: When `formatDispatch()` targets `antigravity`, the system shall map writer roles (`implement`, `test`, `fixer`) to `--mode accept-edits`.
- AC10: Where a positive numeric `timeoutMs` option is passed to `formatDispatch()` for `antigravity`, the system shall emit `--print-timeout <ceil(timeoutMs/1000)>s`.
- AC11: When `--models` and `config.availableModels` are absent under an active `antigravity` harness, the system shall query `agy models` before `opencode models` in `resolveModelCatalog()`.
- AC12: While `--models` or a non-empty `config.availableModels` array is supplied, the system shall preserve catalog precedence without invoking `agy models`.
- AC13: The system shall preserve existing dispatch command shapes and confirmation modalities for all non-Antigravity adapters (`dsh`, `claude-code`, `cursor-sdk`, `cursor`, `opencode`, `muse`, `generic`).
- AC14: The system shall document Profiles A, B, and C using verified `agy models` IDs in `skills/sdw-config/references/llm_config_migration.md`.
- AC15: The system shall document the updated Antigravity session markers and `agy -p` dispatch contract in `skills/sdw-run/references/orchestrator_protocol.md`.

## Invariants & Edge Cases

- **Producers:** `ADAPTER_REGISTRY` and `isSessionEvidence()` in `skills/sdw-run/scripts/harness_adapters.cjs` produce ordered harness matches; `formatDispatch()` produces Antigravity CLI commands; `resolveModelCatalog()` in `skills/sdw-config/scripts/sdw_config.cjs` produces catalog lookup results.
- **Consumers:** `sdw-run` dispatch envelopes, `prompt_templates.cjs` identity blocks, `sdw-config check` canonical model validation, and `tests/sdw_harness_adapters.test.cjs` / `tests/sdw_config_models.test.cjs`.
- **Ordering keys:** evidence class (session env before install/ambient markers), then `ADAPTER_REGISTRY` precedence order (`antigravity` > `dsh` > `claude-code` > `cursor-sdk` > `cursor` > `opencode` > `muse` > `generic`); catalog precedence (`--models` > `config.availableModels` > active-harness CLI > fallback CLI > `null`).
- **Legacy data:** existing `.sdw/config.json` files using `opencode-go/*`, `current`, or `effort: "default"` remain valid without migration; `effort: "default"` simply omits `--effort` when emitted for `agy`. Existing `run-*.state.json` files keep their recorded dispatch envelopes.
- **Multi-attempt and failure-after-success sequences:** re-dispatching a task or running `sdw-config check` repeatedly produces identical commands and catalog precedence with no persisted side effects; a transient `agy models` read-only-fs error never breaks `sdw-config check` when `availableModels` or `--models` is configured, and skips with a warning when neither is set.
- **Node.js / zero-dep guarantee:** all scripts remain Node.js 22 CommonJS (`.cjs`) using standard library modules only, with no runtime npm dependencies and no absolute OS paths.

### Validation commands

- `node --test tests/sdw_harness_adapters.test.cjs`
- `node --test tests/sdw_config_models.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `npm test`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00199-evaluate-gemini-helium-and-hydrogen-mode.md`

## Notes

- All helper scripts and tooling anchors must use Node.js CommonJS (`.cjs`) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.
- Product skills under `skills/` must stay self-contained (never load `AGENTS.md`, `README.md`, or `.agents/skills/`).
- External pricing/token-efficiency figures (~40% fewer output tokens, ~20-30% lower live task cost, \$1.50/\$7.50 per 1M tokens) reflect public documentation checked on 2026-12-22; re-verify live docs and `agy models` before committing consumer cost baselines.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Mutating repo `.sdw/config.json` `llmConfig` to Gemini models | The 17 Google/Gemini canonical IDs are registered in `availableModels`, while `llmConfig` stays on `opencode-go/*` until maintainer switches |
| `sdw-retro` Antigravity transcript discovery | Separate subsystem (`skills/sdw-retro/scripts/find_session_transcript.cjs`); tracked as a follow-up candidate |
| Automatic `--dangerously-skip-permissions` | Unsafe default; remains operator-controlled only |
| Changes to non-Antigravity adapters | Outside scope; existing command shapes must remain identical |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Live `agy` model IDs | Use the 17 verified effort-suffixed/orchestrator IDs from `agy models` (added to `.sdw/config.json` `availableModels`) | Verified live outside sandbox via `agy models` (`agy` v1.5.27) on 2026-12-22; no bare `gemini-helium` or `gemini-4-hydrogen` ID exists | y |
| `--mode` mapping | `plan` for `judge`/`reviewer`, `accept-edits` for `implement`/`test`/`fixer`, omitted otherwise | Minimizes accidental writes and wasted revert turns on read-only gates | n |
| `effort: "default"` on `agy` | Omit `--effort` flag | Live `agy` v1.5.27 `--help` accepts only `none\|low\|medium\|high\|xhigh\|max` | y |
| Effort-suffixed `--model` IDs | Omit `--effort` when `--model` ends with `-(none\|low\|medium\|high\|xhigh\|max)` | Avoids conflicting model/effort arguments on live `agy` canonical IDs | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter, H1 match, dual-layer structure, and EARS ACs valid | `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00199-evaluate-gemini-helium-and-hydrogen-mode.md` |
| Scope enclosure | No unrequested abstractions or non-Antigravity adapter changes | `node skills/sdw-rules/scripts/sdw_rules.cjs audit-spec .sdw/specs/00199-evaluate-gemini-helium-and-hydrogen-mode.md` |
| Empirical CLI facts | `agy` v1.5.27 flags and session env vars verified directly | Recorded from `agy --help` and `diagnoseHarness(process.env)` on 2026-12-22 |
| Live model IDs confirmed | Exact 17 Google/Gemini `agy models` ID strings verified and registered in `.sdw/config.json` `availableModels` | Verified live on 2026-12-22; `sdw-config check` `llm_models_canonical` PASS |

## Validation & Observation Notes

### Telemetry & Observable Signals

- `node -e "console.log(JSON.stringify(require('./skills/sdw-run/scripts/harness_adapters.cjs').diagnoseHarness(process.env), null, 2))"` reports `adapter: "antigravity"` and lists session markers ahead of ambient/install markers.
- `sdw-config check --json` reports `source: "agy models"` when `agy models` provides the catalog, or `status: "skipped"` with the existing warning when no catalog is available.
- Non-zero exit codes returned when explicit `--models` file is unreadable or configured model IDs fail validation against the resolved catalog.

### Negative & Failing Test Scenarios

- `ANTIGRAVITY_CONVERSATION_ID` unset and only `~/.gemini/antigravity` present alongside `OPENCODE_SESSION_ID`: expect `opencode` to win (install marker never beats foreign session evidence).
- `formatDispatch('antigravity', { model: 'gemini-helium-medium', effort: 'high' })`: expect `--effort` to be omitted because the canonical model ID already encodes `-medium`.
- `formatDispatch('antigravity', { effort: 'default' })`: expect `--effort` to be omitted from the emitted command.
- `formatDispatch('antigravity', { effort: 'bogus' })`: expect `--effort` to be omitted from the emitted command.
- `formatDispatch('antigravity', { timeoutMs: 0 })` or `{ timeoutMs: -5 }`: expect `--print-timeout` to be omitted from the emitted command.
- `formatDispatch('antigravity', { ... })`: expect `--dangerously-skip-permissions` to never appear in emitted commands.
- `resolveModelCatalog()` when `agy models` throws `EACCES`/`EROFS` or exits non-zero and `opencode models` is unavailable: expect `null` (downgraded to `skipped` warning, never an unhandled crash).
- Unrecognized `--harness` name: expect existing warning and fallback to `generic`.

## Memory Reconciliation

- Consulted: `memo` CLI is not installed on `PATH` in this session (vault consult skipped per harness rule; no local fallback file written). `sdw-memory query "agy antigravity helium hydrogen gemini llmConfig harness"` returned 5 hints (`constitution`: 3 hints on `area-general.md` and `constitution.md` for spec `00133-us-201-harness-auto-detection-add-agy-d`; `history`: 2 hints from spec `00133` run state/step-2 artifact; `memory-traps`: 0 hints).
- Fixed by this spec: n/a because no vault trap records were returned and this spec is in `draft` authoring state (no implementation delivered yet).
- Not fixed: n/a because no existing trap record matched this scope; a follow-up `sdw-retro` Antigravity transcript-discovery spec is noted in Out of Scope.
```

## Already-Satisfied Advisory

Non-blocking signals that this pending specification may already be satisfied by earlier work:

- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Current state general collects cross-cutting execution controls that no single sdw- skill token owns: branching, specification metadata, test discipline, quality evaluation, harness dispatch, and model configuration. Branching is configuration-driven: presets and lanes model trunk-based, Git Flow, and environment-lane
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-general.md] area:general: Prefix Feature --- --- 00027 LLM-Judge Conformance Scoring 00040 SDW Branching Strategy — Configurable Presets, Branch Lanes, and Post-Merge Sync 00041 Versioned spec files for creation, editing, and drift repair 00042 Reduce repeated full test suite runs during task implementation 00063 Orchestrator checkpoint commits
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Current state sdw-run executes exactly one specification through an eight-step, state-backed pipeline, from ingestion and refinement through implementation, scoring, delivery, review, and pull-request shipping. Step 1 resolves the project root, creates isolated run state under .sdw/state/{runId}.state.json , activates
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-run.md] area:sdw-run: Prefix Feature --- --- 00001 SDW Implement Orchestrator Skill 00004 Rename sdw-implement to sdw-orch (sdw-orchestrator) 00005 SDW Orchestrator Multi-Spec Batch Execution 00010 SDW Orchestrator Branch & Worktree Strategy — Configurable Feature Branches and Per-Task Worktrees 00013 SDW Orchestrator Refinement Step & Pre-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Current state sdw-ship-pr owns the delivery tail: pre-PR verification gates, branch publishing, pull-request creation or reuse, check polling, review-thread convergence, and merge handoff. It runs standalone or as the sdw-run Step 8 delegate, carrying the active run id and specification slug into its gates and evidence
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-ship-pr.md] area:sdw-ship-pr: Prefix Feature --- --- 00024 SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence 00050 sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations 00059 SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer I
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Current state sdw-spec owns the specification lifecycle: authoring, validation, registry synchronization, status transitions, import, archival, and drift repair. init bootstraps {specsDir}/index.specs.md ; list shows registered specifications with statuses and validation health; sync reconciles the registry against on-
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-spec.md] area:sdw-spec: Prefix Feature --- --- 00002 SDW Spec Management Skill 00038 SDW Spec Drift Repair 00077 Bugfix Specification Type and Router Intent Support 00082 sdw-spec: index.specs.md round-trip corrupts rows when a spec title contains a pipe (parse ignores escaped pipes) 00131 sdw-spec import: synthesized acceptance criteria are
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Current state sdw-retro reviews one completed sdw-run run after delivery, reporting deterministic friction signals and evidence-bound improvement candidates from run state, step artifacts, and named transcripts. When retro.enabled is true , sdw-run runs the retrospective automatically and records the outcome in state.r
- **Signal (constitution-delivered-feature):** constitution-delivered-feature [.sdw/specs/constitution/area-sdw-retro.md] area:sdw-retro: Prefix Feature --- --- 00045 Automatic Retrospective After Delivery and Operational-Slip Detection 00047 Host-Aware Session Transcript Discovery and Context Fallback for Retrospectives 00048 Transcript Signal Precision — Command Shape and Repeated Invocation Matching 00049 Agent-Agnostic Transcript Discovery — Environm
