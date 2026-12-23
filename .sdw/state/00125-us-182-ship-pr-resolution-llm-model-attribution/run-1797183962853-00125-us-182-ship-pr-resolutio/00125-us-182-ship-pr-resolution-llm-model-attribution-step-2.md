# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00125-us-182-ship-pr-resolution-llm-model-attribution
- **Run ID:** run-1797183962853-00125-us-182-ship-pr-resolutio
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-13T17:46:03.673Z

## Decision Gaps & Resolutions

| Dimension | Question | Resolution | Source |
|---|---|---|---|
| state_persistence | Where should session state be persisted across runs? | (Recommended) Persist to .sdw/state/{runId}.state.json | Recommended default |

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 3
- **Gaps Resolved:** 1

## Technical Blueprint

- **Architectural Approach:** Resolution comments must truthfully attribute the acting agent's model through the framework's existing role/envelope resolution, with an explicit unknown-marker fallback instead of fabricated attribution.
- **Test Plan:** Input rejection test case: resolution with unresolvable identity must post the `unknown - maybe <id> (detected in config.json)` footer, never `sdw-ship-pr` and never no footer.
- **Target Files:**
  - `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`
  - `skills/sdw-ship-pr/SKILL.md`
  - `skills/sdw-ship-pr/references/ship_protocol.md`
  - `tests/sdw_ship_pr.test.cjs`
  - `tests/sdw_scm_provider.test.cjs`

## Refined Spec Snapshot

```markdown
---
id: "182"
slug: 00125-us-182-ship-pr-resolution-llm-model-attribution
title: "sdw-ship-pr resolution comments show 'LLM model: sdw-ship-pr' instead of acting agent canonical model"
source: github
sourceIssue: 182
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/182
type: bugfix
status: ready-to-implement
specDate: 2026-12-13
---
# Specification — sdw-ship-pr resolution comments show 'LLM model: sdw-ship-pr' instead of acting agent canonical model

## Description

Imported from GitHub issue #182. Review-thread resolution comments posted by `sdw-ship-pr` end with `LLM model: sdw-ship-pr` — a skill name, not a model. The footer should show the canonical model name of the agent that actually performed the fix/resolution, detected automatically and harness-agnostically: this is an agent-agnostic framework/skill package, so the fix must not depend on any specific provider's model-id shape (no hardcoded `opencode-go/<id>` assumptions, no probing a specific vendor CLI). Detection reuses the role-agent resolution the framework already performs (`llmConfig` role resolution via shared `resolveLlmConfig`, and dispatch envelopes passed to role agents). When detection fails, the footer is still rendered as `LLM model: unknown - maybe <id> (detected in config.json)` with `<id>` the config-detected role value — never omitted, never a sentinel.

Root cause verified in code. Owner: `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` — convergence auto-resolution hardcodes `model: 'sdw-ship-pr'` (~line 1960) and resolves via `provider.resolveReviewThread`; the `resolve-thread` subcommand handler uses `model: options.model || 'sdw-ship-pr'` (~line 2460) and the CLI parser (~line 456) has no `--model` option, so the sentinel always wins. Providers are pass-through renderers (`skills/sdw-spec/scripts/providers/github.cjs:544`, `skills/sdw-spec/scripts/providers/ado.cjs:405`) and are not modified. Also in scope if the template is documented there: `skills/sdw-ship-pr/SKILL.md`, `skills/sdw-ship-pr/references/ship_protocol.md`; tests in `tests/sdw_ship_pr.test.cjs` and `tests/sdw_scm_provider.test.cjs`.

**Expected resolution order (provider-neutral):** (1) explicit `--model <canonical-id>` on `resolve-thread`; (2) shared `resolveLlmConfig(config, role)` role resolution (`ship` for ship-pr convergence, `fixer` where a fixer resolution is posted on its behalf) used verbatim for any provider shape; (3) envelope-supplied acting-agent model when a dispatch envelope carries it; (4) fallback footer `LLM model: unknown - maybe <id> (detected in config.json)` from the config-detected role value. The footer is never omitted and never shows the skill sentinel.

### Design Intent

Resolution comments must truthfully attribute the acting agent's model through the framework's existing role/envelope resolution, with an explicit unknown-marker fallback instead of fabricated attribution.

### Prior Work Sweep

Verified by grep this session: sentinel sites at `sdw_ship_pr.cjs:1960` and `:2460`; no `--model` CLI parsing in the ship-pr argument parser; provider rendering at `github.cjs:544`/`ado.cjs:405`; existing test `tests/sdw_ship_pr.test.cjs:285` asserts caller-supplied model rendering (`deepseek-chat`). `resolveLlmConfig` reuse pattern exists in `score_evaluator.cjs` (judge), `review_evaluator.cjs` (reviewer/fixer), `harness_adapters.cjs` (role mapping).

## Acceptance Criteria

- AC1: The system shall post `LLM model: <canonical-id>` verbatim when `resolve-thread --model <canonical-id>` is supplied, for any provider shape, and the string `sdw-ship-pr` shall never appear as a model value.
- AC2: The system shall resolve the footer model for convergence and `cmdResolveThread` through the shared role resolution (`resolveLlmConfig`, ship/fixer roles) or the acting agent's dispatch envelope, introducing no hardcoded provider prefix or vendor-CLI probing in `sdw-ship-pr`.
- AC3: When no detection source yields a concrete canonical id, the system shall render exactly `LLM model: unknown - maybe <id> (detected in config.json)` with `<id>` the config-detected role value, and shall never omit the footer.
- AC4: The system shall pin the fix with regression tests: no `'sdw-ship-pr'` model sentinel remains in `sdw_ship_pr.cjs`, no hardcoded provider prefix appears in its resolution path, and existing provider rendering behavior (`LLM model: deepseek-chat` for caller-supplied models) still passes.

## Invariants & Edge Cases

- Producers: `sdw-ship-pr` convergence loop and `resolve-thread` CLI handler (both call `provider.resolveReviewThread` with a `model` option); host agents invoking `resolve-thread` in the cooperative fixing protocol.
- Consumers: SCM providers `github.cjs`/`ado.cjs` rendering `LLM model: ${model}`; GitHub/Azure review-thread reply bodies (persisted, immutable once posted).
- Ordering keys: n/a because attribution is resolved at posting time from current config/envelope state.
- Legacy data: already-posted comments showing `LLM model: sdw-ship-pr` are historical and unchanged; only new resolutions are affected.
- Multi-attempt and failure-after-success sequences: dry-run resolutions post nothing and resolve nothing; a failed provider call surfaces the existing error path unchanged. Repeated resolution of the same thread re-resolves attribution per attempt.

## Notes

- Imported from github as item #182.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Editing already-posted resolution comments | Posted comment bodies are immutable history |
| Changing provider footer rendering format | Providers pass through the resolved value correctly today |

## Assumptions & Open Questions
| state_persistence | Persist to .sdw/state/{runId}.state.json | Grilling decision confirmed | y |


| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Fallback `<id>` segment when no config role value exists | Spec author pins the exact segment (footer still always rendered) | User requirement: footer never omitted | y |
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Posted resolution comment bodies on PR threads (footer line).
- `sdw-config check` effective role model report feeding resolution.

### Negative & Failing Test Scenarios

- Input rejection test case: resolution with unresolvable identity must post the `unknown - maybe <id> (detected in config.json)` footer, never `sdw-ship-pr` and never no footer.
- Grep pin test: source contains no model sentinel and no hardcoded provider prefix in the resolution path.
```
