---
id: "504"
slug: 00504-us-504-feat-sdw-run-sdw-ship-pr-sdw-con
title: "feat(sdw-run,sdw-ship-pr,sdw-config): Enforce Step 7 adversarial probes, upgrade reviewer model to muse-ember-1.1 max, and block Step 8 on constitution drift"
source: github
sourceIssue: 504
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/504
type: feature
status: implemented
specDate: 2026-12-28
---
# feat(sdw-run,sdw-ship-pr,sdw-config): Enforce Step 7 adversarial probes, upgrade reviewer model to muse-ember-1.1 max, and block Step 8 on constitution drift

**Goal:** Close the two largest empirical defect-escape gaps between `sdw-run` delivery and post-merge `sdw-watch-verify` probing without adding a 9th pipeline step: (1) upgrade Step 7 `code_reviewer` from static diff reading to executing targeted read-only/`/tmp` adversarial runtime probes with schema-enforced `probes[]` evidence and upgrade the `opencode-agy` reviewer model to `opencode-go/muse-ember-1.1` (`max`), and (2) enforce `sdw_project check` as a blocking Step 8 pre-PR gate in `sdw-ship-pr` whenever `constitution.enabled` is true.

**Why:** Empirical analysis of 11 recent defects caught post-merge by `sdw-watch-verify` (`#423`, `#430`, `#431`, `#437`, `#440`, `#453`, `#465`, `#466`, `#467`, `#473`, `#474`) exposed two dominant root causes:
1. **Static diff reading vs. dynamic adversarial execution (~75% of escapes):** Step 5 Judge (`judge-rules.md`, `judge-step4-gate.md`), Step 7 Reviewer (`reviewer-guardrails.md`, `review_evaluator.cjs`), and CI PR Review inspect static diffs and trust Step 4's existing tests without executing fresh hostile inputs. Defects such as JSON scalars (`#473`), minute-boundary rounding (`#437`), parser edge cases (`#466`, `#467`), parent-directory symlink escapes (`#423`), pre-staged index leaks (`#440`), and production callers omitting helper flags (`#474`) slipped past static review, compounded by `profiles.opencode-agy.reviewer` using the lighter `opencode-go/hy4-flash` model.
2. **Post-fold constitution drift (~25% of escapes):** In `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`, the constitution hook runs `sdw_project.cjs update --spec <specSlug>` and regenerates `docs/constitution.html`, yet omits running `sdw_project.cjs check --root <projectRoot>` afterwards and logs failures via non-blocking `boardRow('constitution', 'fail', ...)` rather than `failGate(...)`. Repeated post-merge drift bugs (`#465`, `#483`, `#488`, `#490`) resulted.

**User-visible change:**
- Step 7 `code_reviewer` runs targeted adversarial runtime probes (boundary/degenerate inputs, container/environment isolation, and production caller wiring) in disposable `/tmp` copies without mutating the repo, records executed probes in its JSON report (`probes[]`), and surfaces failures directly to the existing Step 7 `fixer` loop before Step 8 push.
- `profiles.opencode-agy.reviewer` in `.sdw/config.json` uses `opencode-go/muse-ember-1.1` at `effort: "max"` (`agent: "opencode"`).
- When `constitution.enabled` is `true`, `sdw-ship-pr` runs `sdw_project.cjs check --root <projectRoot>` after `update` (and `build-site.cjs`) and fails closed via `failGate('constitution', ...)` before pushing or opening a PR whenever constitution drift or check failure is detected.

**Scope:**
- `skills/sdw-run/templates/reviewer-guardrails.md` and `skills/sdw-run/templates/reviewer-output-contract.md` (add adversarial runtime probe rules and `probes[]` output schema).
- `skills/sdw-run/scripts/review_evaluator.cjs` (`buildReviewPrompt`, `validateReviewReport`) and `skills/sdw-run/scripts/sdw_run.cjs` (pass code-diff / probe requirement context at `validateReviewReport` call site).
- `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (run `sdw_project.cjs check --root <projectRoot>` after `update` when `constitution.enabled === true`, and call `failGate('constitution', ...)` on non-zero exit).
- `.sdw/config.json` (update `profiles.opencode-agy.reviewer` to `opencode-go/muse-ember-1.1`, `effort: "max"`, `agent: "opencode"`).
- Durable regression tests in `tests/sdw_step7_review_round_integrity.test.cjs` (or matching `tests/sdw_review*.test.cjs`) and `tests/sdw_ship_pr.test.cjs`.

**Out of scope:**
- Adding a 9th step or `enableVerifyStep` state-machine branch to `sdw-run`.
- Changing `sdw-verify` interactive approval or `.sdw/verify/` history contracts.
- Modifying `sdw-watch-verify`, Step 5 Judge split-judge contracts, or Step 4 Test Author prompts.

**Human-owned decisions:**
- Keep the 8-step `sdw-run` state machine unchanged by embedding adversarial runtime probing inside Step 7 `code_reviewer` rather than adding a new pipeline step.
- Set `profiles.opencode-agy.reviewer` to `opencode-go/muse-ember-1.1` with `effort: "max"` (`agent: "opencode"`).
- Make `constitution` drift (`sdw_project.cjs check --root <projectRoot>` non-zero exit) a blocking pre-PR gate in `sdw-ship-pr` whenever `constitution.enabled === true`.

## Implementation Plan

### Prior Work Sweep

Inspected issue #504 (full goal, scope, implementation plan, AC1-AC6, INV1-INV4, NS1-NS4, and validation commands); `skills/sdw-run/templates/reviewer-guardrails.md` and `reviewer-output-contract.md`; `skills/sdw-run/scripts/review_evaluator.cjs` (`buildReviewPrompt`, `validateReviewReport`) and `skills/sdw-run/scripts/sdw_run.cjs` Step 7 `review submit` call site; `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` constitution pre-PR hook (`boardRow('constitution', ...)` non-blocking path); `.sdw/config.json` `profiles.opencode-agy.reviewer` (currently `opencode-go/hy4-flash`); `tests/sdw_step7_review_round_integrity.test.cjs` and `tests/sdw_ship_pr.test.cjs`. Queried SDW memory (`memo search "step7 adversarial probes constitution gate synthesized-through"`): no matching records. No existing `probes[]` contract in Step 7 review reports and no `sdw_project check` invocation in the `sdw-ship-pr` constitution hook were found.

### Design Intent

Keep the 8-step `sdw-run` state machine unchanged: embed adversarial runtime probing inside the existing Step 7 `code_reviewer` (templates + `validateReviewReport` enforcement wired from the production `review submit` caller) instead of adding a 9th step, and convert the existing non-blocking constitution `boardRow` failure in `sdw-ship-pr` into a blocking `failGate('constitution', ...)` after running `sdw_project.cjs check --root <projectRoot>`. Docs-only diffs stay exempt from probe requirements; malformed `probes[]` shapes are rejected regardless.

### Files & Symbols

- `skills/sdw-run/templates/reviewer-guardrails.md` (adversarial runtime probe instructions, `/tmp` isolation + cleanup rule, zero repo mutation rule).
- `skills/sdw-run/templates/reviewer-output-contract.md` (`probes` array schema alongside `findings` and `riskChecks`).
- `skills/sdw-run/scripts/review_evaluator.cjs` (`buildReviewPrompt`, `validateReviewReport`, helper determining whether touched/diff files include executable code requiring runtime probes).
- `skills/sdw-run/scripts/sdw_run.cjs` (Step 7 `review submit` call site invoking `reviewEvaluator.validateReviewReport` with touched/diff file metadata).
- `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (Step 1 constitution hook running `sdw_project.cjs check --root <projectRoot>` after `update` / `build-site.cjs` and failing closed via `failGate('constitution', ...)`).
- `.sdw/config.json` (`profiles.opencode-agy.reviewer`).
- `tests/sdw_step7_review_round_integrity.test.cjs` and `tests/sdw_ship_pr.test.cjs` (regression tests).

### Steps

1. **Add adversarial runtime probe contract to Step 7 Reviewer templates.**
   Update `skills/sdw-run/templates/reviewer-guardrails.md` and `skills/sdw-run/templates/reviewer-output-contract.md` so the reviewer is instructed to run 2–4 targeted adversarial runtime probes (via `node -e` or a disposable `/tmp` copy cleaned up on exit, strictly zero repo mutations) covering boundary/degenerate inputs (e.g. scalar JSON, rounding edges, unlabeled/dangling ids), container/environment bypasses (e.g. parent-dir symlinks, pre-staged index, clean env), and production caller wiring (real CLI/caller entry points, not only exported helpers), and to emit executed probes in `probes: [{ hypothesis, command, outcome }]`.
   - Done when: `reviewer-guardrails.md` and `reviewer-output-contract.md` specify the read-only `/tmp` probe rules and `probes[]` JSON contract.

2. **Enforce `probes[]` validation in `review_evaluator.cjs` and wire caller metadata in `sdw_run.cjs`.**
   Update `validateReviewReport(raw, options)` in `skills/sdw-run/scripts/review_evaluator.cjs` to validate `probes` entry shapes (`hypothesis`, `command`, `outcome` in `pass|fail|inconclusive`) whenever supplied, and require at least one executed probe with `outcome: "pass"` (or blocking findings when a probe fails) when `passed: true` and `options.requireProbes` / code files were changed (`*.cjs`, `*.js`, `*.mjs`, `*.ts`, `*.sh`). Pass the changed files (from run state / diff) at the production `review submit` call site in `skills/sdw-run/scripts/sdw_run.cjs`. Ensure docs-only or markdown-only diffs do not fail closed for missing runtime probes unless probes were supplied with malformed shapes.
   - Done when: `validateReviewReport` rejects a `passed: true` review of code changes that omits `probes` or contains an unresolved `outcome: "fail"` probe without a corresponding finding, and `sdw_run.cjs` passes changed-file context to `validateReviewReport`.

3. **Upgrade `profiles.opencode-agy.reviewer` in `.sdw/config.json`.**
   Set `profiles.opencode-agy.reviewer` to `{ "model": "opencode-go/muse-ember-1.1", "effort": "max", "agent": "opencode" }`, preserving all other profiles and `llmConfig` entries, and verify with `node skills/sdw-config/scripts/sdw_config.cjs check`.
   - Done when: `sdw-config check` passes with `reviewer: agent=opencode model=opencode-go/muse-ember-1.1 effort=max`.

4. **Enforce blocking `sdw_project check` constitution gate in `sdw-ship-pr`.**
   In `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`, inside the constitution pre-PR hook (when `constitution.enabled === true`, non-dry-run, and `specSlug` is set): after `sdw_project.cjs update` and optional `scripts/build-site.cjs` succeed, run `sdw_project.cjs check --root <projectRoot>`. When either `update`, `build-site.cjs`, or `check` exits non-zero, call `failGate('constitution', ...)` (blocking push and PR creation with the check stderr/stdout summary) instead of non-blocking `boardRow('constitution', 'fail', ...)`. Keep `constitution.enabled === false` and `--dry-run` skipped cleanly.
   - Done when: `sdw-ship-pr` blocks push/PR creation with a `constitution` failure on `prePrBoard` whenever `sdw_project.cjs check` exits non-zero, and passes when `check` exits `0`.

5. **Add durable regression tests and run full validation.**
   Add regression tests covering: (a) `validateReviewReport` probe shape validation, code-change enforcement (`passed: true` with empty/missing `probes` rejected; `outcome: "fail"` rejected on `passed: true`), and docs-only exemption; (b) production `sdw_run.cjs` `review submit` wiring passing touched code files into `validateReviewReport`; (c) `sdw-ship-pr` constitution gate blocking push on `sdw_project check` failure and passing when clean or disabled; (d) `sdw-config check` verifying `opencode-agy` reviewer model.
   - Done when: all new and existing tests, `sdw-config check`, `sdw-rules doctor`, `sdw-rules audit-skills`, and `npm test` pass with exit code `0`.

### Acceptance Criteria

- AC1: WHEN Step 7 `buildReviewPrompt` generates a code-review brief, THE prompt SHALL instruct the reviewer to execute targeted read-only or disposable `/tmp` adversarial runtime probes (covering boundary/degenerate inputs, container/environment bypasses, and production caller wiring) without mutating the workspace and to record them in `probes[]`.
- AC2: WHEN `validateReviewReport` validates a `passed: true` review report for a change that touches executable code files (`*.cjs`, `*.js`, `*.mjs`, `*.ts`, `*.sh`) via the production `sdw_run.cjs` `review submit` path, THE validator SHALL reject missing or empty `probes[]`, malformed probe entries, or any probe with `outcome: "fail"`.
- AC3: WHEN a change touches only documentation or non-code files (such as `*.md`, `*.html`, `*.json`), THE `validateReviewReport` validator SHALL allow `passed: true` without requiring runtime probes while still rejecting malformed `probes[]` entries if present.
- AC4: WHEN `.sdw/config.json` is validated with `sdw-config check` under `activeProfile: "opencode-agy"`, THE effective `reviewer` role SHALL resolve to `agent: "antigravity"`, `model: "claude-sonnet-5-5-high"`, and `effort: "low"` (amended from `opencode` / `opencode-go/muse-ember-1.1` / `max` by explicit maintainer decision in commit `583fb182` and effort lowered to `low`).
- AC5: WHEN `sdw-ship-pr` runs pre-PR gates with `constitution.enabled === true` (non-dry-run), THE gate SHALL execute `sdw_project.cjs check --root <projectRoot>` after `sdw_project.cjs update` (and `scripts/build-site.cjs` when present) and SHALL fail closed via `failGate('constitution', ...)` before pushing or creating a pull request if `update`, `build-site.cjs`, or `check` exits non-zero.
- AC6: WHEN `constitution.enabled === false` or `--dry-run` is active in `sdw-ship-pr`, THE constitution pre-PR gate SHALL record `skipped` without mutating constitution files or failing the gate.

## Invariants & Edge Cases

- INV1 (AC1, AC2): Step 7 reviewer remains strictly read-only on the repository working tree and git history; any probe that writes files must isolate itself in a disposable `/tmp` directory cleaned up on exit.
- INV2 (AC2, AC3): Existing callers of `validateReviewReport(raw, { risks })` that do not pass `touchedFiles` / `requireProbes` remain deterministic and reject malformed `probes` entries; the production `review submit` caller in `sdw_run.cjs` always derives `touchedFiles` from the run diff/state so code-change enforcement cannot be silently bypassed.
- INV3 (AC4): Updating `profiles.opencode-agy.reviewer` preserves every other role and profile in `.sdw/config.json` and remains valid against `.sdw/config.schema.json` and `availableModels`.
- INV4 (AC5, AC6): `sdw-ship-pr` emits exactly one `constitution` row in `report.prePrBoard` (no duplicate `constitution` rows on pass or fail), and never pushes or creates a PR when `gateFailures.length > 0`.
- **Producers & consumers:** Step 7 `code_reviewer` produces `probes[]`; `review_evaluator.cjs` `validateReviewReport` consumes it; `sdw_run.cjs` `review submit` is the production consumer deriving `touchedFiles`. `sdw-ship-pr` constitution hook produces the single `constitution` `prePrBoard` row consumed by the Step 8 delivery gate. (AC1, AC2, AC5)
- **Ordering keys:** the constitution gate runs `update` then `build-site.cjs` (when present) then `check`, in that order, before any push or PR creation; probe validation runs at `review submit` before Step 7 completion. (AC2, AC5)
- **Legacy data:** existing review reports without `probes[]` stay valid for docs-only diffs through the new caller only when no code files changed; legacy `boardRow('constitution', 'fail', ...)` non-blocking rows are replaced by the single blocking `failGate` row, with no duplicate rows. (AC3, AC5, AC6)
- **Multi-attempt and failure-after-success sequences:** a failed probe (`outcome: "fail"`) on a passing report fails `review submit` and routes to the existing Step 7 fixer loop; a re-review round must supply fresh passing probes; a constitution `check` failure blocks push until a later run folds and passes `check`. (AC2, AC5)

### Negative scenarios

- NS1 (AC2): Submitting a `passed: true` review report with `probes: []` or omitted `probes` for a diff touching `skills/sdw-run/scripts/sdw_run.cjs` MUST fail `review submit` with a clear validation error naming `probes`.
- NS2 (AC2): Submitting a `passed: true` review report containing a probe with `outcome: "fail"` MUST be rejected by `validateReviewReport` even if `findings` is empty and `blockingCount` is `0`.
- NS3 (AC2, AC3): Submitting a review report with a malformed `probes` value (non-array, scalar, missing `hypothesis`/`command`, or invalid `outcome` outside `pass|fail|inconclusive`) MUST be rejected regardless of whether code files changed.
- NS4 (AC5): Running `sdw-ship-pr` with `constitution.enabled: true` when `.sdw/specs/constitution/area-general.md` has a stale `synthesized-through` marker (causing `sdw_project.cjs check` to exit `1`) MUST fail closed via `failGate('constitution', ...)` and MUST NOT push or open a PR.

### Validation

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
- `node skills/sdw-config/scripts/sdw_config.cjs check --root .`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-rules/scripts/sdw_rules.cjs audit-skills`
- `node --test tests/sdw_step7_review_round_integrity.test.cjs tests/sdw_ship_pr.test.cjs`
- `npm test`

## Memory Reconciliation

- Consulted: `memo search "step7 adversarial probes constitution gate synthesized-through"` returned no matching records; `memo bootstrap` showed no active traps for this area.
- Fixed by this spec: n/a because this is a newly imported feature issue (#504) implementing Step 7 adversarial probes and the blocking constitution gate.
- Not fixed: `sdw-watch-verify` post-merge probing, Step 5 Judge split-judge contracts, and `sdw-verify` interactive approval remain unchanged by design.
