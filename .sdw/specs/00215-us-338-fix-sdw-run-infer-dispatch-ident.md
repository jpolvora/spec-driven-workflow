---
id: "338"
slug: 00215-us-338-fix-sdw-run-infer-dispatch-ident
title: "fix(sdw-run): infer dispatch identity provider for slashless model IDs (e.g., Google Gemini on antigravity)"
source: github
sourceIssue: 338
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/338
type: bugfix
status: implemented
specDate: 2026-12-23
---
# fix(sdw-run): infer dispatch identity provider for slashless model IDs (e.g., Google Gemini on antigravity)

When running `sdw-run` under the `antigravity` harness (`agy` CLI) with Google Gemini models such as `gemini-helium-medium`, the `## Dispatch Identity` block renders:

```markdown
## Dispatch Identity
- Provider: unresolved
- Model: gemini-helium-medium
- Effective effort: medium
- Harness: antigravity
```

**Goal:** Infer a truthful provider label in `resolveDispatchIdentity()` when no explicit provider option or `provider/model` slash prefix is present, so Google Gemini / Antigravity dispatches (and other known slashless model/harness pairs) report their provider (for example `google`) instead of `unresolved`.

**Why:** Today `resolveDispatchIdentity()` in `skills/sdw-run/scripts/prompt_templates.cjs` checks explicit options, `scoring.judgeProvider` (judge roles only), and `model.includes('/')`. Slashless model IDs used by `antigravity` (`gemini-*`) fall straight through to `unresolved`, hiding provider provenance in task, judge, reviewer, fixer, and split-judge prompts.

**User-visible change:** Dispatch prompts under `## Dispatch Identity` display `- Provider: google` (or the matched provider) instead of `- Provider: unresolved` for slashless Google Gemini model IDs on `antigravity`, while unknown models stay `unresolved`.

**Scope:**
- Infer provider from known model-family prefixes and/or resolved harness metadata inside `resolveDispatchIdentity()` (or a small shared helper used by it).
- Keep explicit `opts.provider`, `judge.provider`, `reviewConfig.provider`, `scoring.judgeProvider`, and `provider/model` slash prefixes higher precedence than inferred values.
- Optionally distinguish plan/tier wording only when explicitly configured or reliably detected from environment/config (do not invent subscription plan names such as "Google AI Plus" when unverified on disk or in env).
- Leave unknown model/harness combinations as `unresolved`.

**Out of scope:**
- Changing model selection, effort clamping, or harness detection precedence.
- Guessing or hardcoding unverified billing/subscription plan tiers from model names alone.
- Adding runtime dependencies or modifying consumer `.sdw/config.json`.

**Human-owned decisions:** Plan detection (for example Google AI Plus/Pro/Ultra) is not exposed by `agy` CLI metadata observed in this repository; unless a documented env/config signal is verified during refinement, infer the provider as `google` rather than fabricating a billing tier.

## Implementation Plan

### Design Intent

Keep provider resolution deterministic and local to `resolveDispatchIdentity()` so every dispatch role renders one truthful `## Dispatch Identity` block. Explicit providers and slash-prefixed models keep their current precedence; only otherwise-unresolved slashless model IDs whose family is known (Gemini to `google`) gain an inferred provider. Unknown models and the `current` sentinel stay `unresolved`.

### Prior Work Sweep

- `skills/sdw-run/scripts/prompt_templates.cjs:194` `resolveDispatchIdentity()` resolves provider from `opts.provider`, `judge.provider`, `reviewConfig.provider`, judge-role `scoring.judgeProvider`, then the `provider/model` slash prefix; slashless IDs fall through to `null` and render `- Provider: unresolved`.
- All dispatch builders call it and pass model/effort/provider/harness without inferring a provider themselves: `implementation_runner.cjs:430` (implementation and test_author task briefs), `score_evaluator.cjs:626` (conformance_judge), `:750` (split-judge subset), `:1636` (split_judge), `review_evaluator.cjs:325` (code_reviewer), and `:609` (review_fixer).
- Slashless Gemini IDs are first-class repo models: the antigravity preset in `.sdw/config.json` and `skills/sdw-config/references/config.schema.json` uses `gemini-helium-medium`, `gemini-helium-low`, `gemini-helium-high`, and `gemini-4-hydrogen-low`; `skills/sdw-config/references/config_spec.md:547-554` and `llm_config_migration.md:133-134` list the canonical families. `harness_adapters.cjs` identifies the antigravity adapter but defines no model-to-provider mapping.
- Existing tests cover dispatch identity blocks and effort resolution (`tests/sdw_run_prompt_templates.test.cjs:678`, `tests/sdw_effort_variants.test.cjs:345`) but none asserts provider inference for slashless model IDs.
- Memory consult (2026-12-23): `sdw-memory query "dispatch identity provider slashless model gemini antigravity resolveDispatchIdentity"` returned the general and sdw-run constitution areas and spec 00174 dispatch-identity history; no vault trap or decision conflicts with this change.

### Ordered Steps

1. **Inspect existing provider resolution and callers**
   Review `resolveDispatchIdentity()` and `renderRoleBriefBlock()` in `skills/sdw-run/scripts/prompt_templates.cjs`, plus callers in `implementation_runner.cjs`, `score_evaluator.cjs`, and `review_evaluator.cjs`, to confirm whether any caller already computes or omits `provider`.
   - Done when: all call sites and precedence rules are mapped with no conflicting provider source.

2. **Add deterministic provider inference fallback**
   In `skills/sdw-run/scripts/prompt_templates.cjs` (after explicit options, `scoring.judgeProvider`, and `model.includes('/')`), infer `provider: 'google'` for slashless `gemini-*` model IDs. Do not infer from harness alone: unknown slashless IDs and `current` stay unresolved. Adding another model family requires a repo-cited model and its own tests. Never fabricate a subscription plan/tier without an explicit verified source.
   - Done when: `resolveDispatchIdentity('implementation', { model: 'gemini-helium-medium', effort: 'medium', harness: 'antigravity' })` returns `provider: 'google'` while preserving higher-precedence explicit and slash-prefixed providers.

3. **Add unit tests for provider inference and precedence**
   Add a focused `tests/sdw_dispatch_identity_provider.test.cjs` covering: slashless `gemini-*` on `antigravity`, explicit `provider` override, `scoring.judgeProvider` override, `provider/model` slash prefix (for example `opencode-go/deepseek-v4.1-flash`), `current` / missing model, and unknown slashless model remaining `unresolved`.
   - Done when: targeted test suite exits `0` and covers every caller path (`task`, `judge`, `reviewer`, `fixer`, `split_judge`).

### Exact files and symbols

- `skills/sdw-run/scripts/prompt_templates.cjs` (`resolveDispatchIdentity()` at :194, `renderRoleBriefBlock()`, `prependRoleBrief()`)
- `tests/sdw_dispatch_identity_provider.test.cjs` (new focused regression suite)
- Callers verified unchanged: `implementation_runner.cjs:430`, `score_evaluator.cjs:626/:750/:1636`, `review_evaluator.cjs:325/:609`

### Acceptance Criteria

- AC1: When `resolveDispatchIdentity()` receives a slashless Gemini model ID (such as `gemini-helium-medium`, `gemini-helium-high`, `gemini-helium-low`, or `gemini-4-hydrogen-low`) with no explicit provider, the system shall resolve `provider` as `google` and render `- Provider: google` in `## Dispatch Identity`.
- AC2: Where an explicit `opts.provider`, `judge.provider`, `reviewConfig.provider`, or judge `scoring.judgeProvider` is provided, the system shall preserve that explicit provider over any inferred value.
- AC3: Where `model` contains a provider slash prefix (such as `opencode-go/deepseek-v4.1-flash`) and no explicit provider is set, the system shall preserve the prefix before `/` as `provider`.
- AC4: If `model` is missing, `current`, or does not match a known provider rule (and no explicit provider or verified harness signal applies), then the system shall keep `provider` as `null` and render `- Provider: unresolved`.
- AC5: The system shall apply the same inferred provider resolution consistently across `implementation`, `test_author`, `conformance_judge`, `split_judge`, `code_reviewer`, and `review_fixer` dispatch prompts without fabricating unverified subscription plan names.
- AC6: The system shall add automated tests covering slashless Gemini models on `antigravity`, explicit override precedence, slash-prefix precedence, and unknown-model `unresolved` fallback.

## Invariants & Edge Cases

- **Producer:** `resolveDispatchIdentity()` in `skills/sdw-run/scripts/prompt_templates.cjs` is the sole producer of the `## Dispatch Identity` metadata object.
- **Consumers:** `implementation_runner.cjs`, `score_evaluator.cjs`, and `review_evaluator.cjs` consume `resolveDispatchIdentity()` via `prependRoleBrief()`; no prompt builder may duplicate provider inference logic.
- **Precedence / ordering:** explicit `opts.provider` > `judge.provider` > `reviewConfig.provider` > `scoring.judgeProvider` (judge roles only) > `model` slash prefix > inferred slashless rule > `null` (`unresolved`).
- **Legacy data / compatibility:** Existing `opencode-go/*` and explicit-provider configs stay byte-identical; no change to dispatch envelopes that do not consume provider inference unless verified during refinement.
- **Multi-attempt / failure:** Provider inference must never throw or block a dispatch; malformed/non-string values degrade to `null` (`unresolved`).

### Negative scenarios

- Unknown slashless model ID (for example `custom-local-model`) must not be mislabeled as `google` or `antigravity`.
- `model: "current"` without an explicit provider must not fabricate a provider or subscription plan name (e.g. must not guess "Google AI Plus" without a verified signal).
- Explicit `opts.provider: "vertex"` with `model: "gemini-helium-medium"` must keep `provider: "vertex"`, not overwrite it with `"google"`.

### Validation commands

- `node --test tests/sdw_dispatch_identity_provider.test.cjs tests/sdw_run_prompt_templates.test.cjs tests/sdw_effort_variants.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00215-us-338-fix-sdw-run-infer-dispatch-ident.md`
- `node skills/sdw-rules/scripts/sdw_rules.cjs audit-spec .sdw/specs/00215-us-338-fix-sdw-run-infer-dispatch-ident.md`
- `npm test`

## Memory Reconciliation

- **Consulted:** `sdw-memory query "dispatch identity provider slashless model gemini antigravity resolveDispatchIdentity"` returned the general and sdw-run constitution areas and spec 00174 dispatch-identity history; no vault trap applies.
- **Fixed by this spec:** slashless Gemini model IDs on antigravity rendering `- Provider: unresolved` in dispatch prompts (provider resolution becomes `google`).
- **Not fixed:** subscription plan/tier detection (for example Google AI Plus/Pro/Ultra) remains parked until a documented runtime signal exists; unknown slashless models stay unresolved by design.
