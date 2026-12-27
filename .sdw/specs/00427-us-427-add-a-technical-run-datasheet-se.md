---
id: "427"
slug: 00427-us-427-add-a-technical-run-datasheet-se
title: "Add a technical run datasheet section to generated pull-request bodies"
source: github
sourceIssue: 427
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/427
type: feature
status: implemented
specDate: 2026-12-27
---
# Add a technical run datasheet section to generated pull-request bodies

**Goal:** Add a read-only `## Run datasheet` section to generated `sdw-ship-pr` pull-request bodies that summarizes the originating workflow run for reviewers: specification file name, timings, executed steps, mode and origin, behavior-driving config keys, and resolved agent/role/harness models.

**Why:** Reviewers currently see Summary, Delivery summary, Turbo disclosure, Commits, Features, Files changed, and Verification, but no single technical view of how the run executed. When a PR comes from `sdw-batch`, `sdw-run`, `--second-pass`, `--sandbox`, or a turbo run with a different profile, the reviewer has to hunt through `.sdw/state` and config to understand the mode, step evidence, timing, and role setup. A bounded informative datasheet makes PR review self-contained without weakening gates or exposing sensitive config values.

**User-visible change:** Generated PR bodies include a compact `## Run datasheet` section showing the spec, total and per-step timings, step statuses and skips, run mode/origin, safe config drivers, and per-role agent/model/effort plus harness adapter. Secrets, credentials, API endpoints, custom command text, and absolute home paths never appear in the section.

**Scope:** `sdw-ship-pr` PR-body generation and PR-body reuse/update behavior, run-state/batch-manifest lookup for the datasheet, privacy allowlist and redaction, regression tests, and `ship_protocol.md` documentation.

**Out of scope:** Gate logic, verdicts, merges, runtime execution, schema edits, and unrelated PR sections.

**Human-owned decisions:** None — recommended defaults are a `## Run datasheet` heading placed between `## Delivery summary` and `## Commits`, an explicit safe-config allowlist instead of dumping raw config, and fail-open datasheet rendering when optional fields are missing.

## Implementation Plan

### Prior Work Sweep

Inspected `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (`buildPrBody`, `redactSensitiveText`, `locateStateFile`, `evaluateRunStateGate`, PR-body update/reuse paths around the Summary/Commits rewrite), `skills/sdw-ship-pr/references/ship_protocol.md` (PR body contract §3), `tests/sdw_ship_pr.test.cjs` (`00385 AC6` redaction test), `tests/sdw_ship_pr_delivery_summary.test.cjs`, `tests/sdw_ship_pr_delivery_summary_integration.test.cjs`, `.sdw/state/run-*.state.json` fields (`mode`, `turboForced`, `turboAuto`, `turboFallback`, `verification`, `steps`, `createdAt`, `updatedAt`, `reviewIteration`, `score`, `branch`, `baseBranch`), `.sdw/state/batch-*.json` queue metadata (`batchId`, item index/slug/runId), and the config key catalog in `skills/sdw-config/references/config_spec.md`. No run-datasheet section exists yet. Queried `sdw-memory`: no conflicting spec or trap was found; the safe path is to build an explicit allowlist and reuse `redactSensitiveText` after assembly.

### Ordered Steps

1. **Extend PR-body input resolution and build a datasheet helper.** In `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`, thread run context (`runId`, state file, batch manifest lookup through the configured `stateDir`) into `buildPrBody`; add a deterministic helper that renders `## Run datasheet` from run state and safe config. Derive spec file name/slug, run id, total duration, per-step status/start/completion/duration/skip reason for steps 1-8, mode (`full`/`turbo` with forced/auto/fallback/guardrail info), origin (`batch-<id> item <n>/<total>` when a matching manifest queue item has the runId; `second-pass` for `refineMode`; `sandbox` when recorded; `standalone sdw-run` otherwise), execution shape (sequential/parallel, worktrees), and role table.
   - Done when: `buildPrBody` emits `## Run datasheet` between `## Delivery summary` and `## Commits`, preserves all existing sections, and renders `n/a` or omits optional fields without throwing.

2. **Apply an explicit privacy-safe config and role allowlist.** Show only behavior-driving config keys and resolved role data: `activeProfile`, `enableTestingFeatures`, `enableMultiAgent`, `scoreMin`, `automation.autoShip`/`autoMerge`, `pushDelivery`, `securityChecksEnabled`, `useWorktrees`, `enableParallelDAG`/`parallelDagMinAcs`, `turboBatch` and guardrail limits, `strictMode`, `autoResolveGaps`, `prePrDiscovery`, `runAllTests`, `requiredBuild`, `implementation.mode`, `verification.testScope`, DAG caps, `scmProvider`, `scmCodeReviewEnabled`, `constitution.enabled`, `changelogEnabled`, `harness.adapter`, and resolved per-role `agent`/`model`/`effort` for the 8 roles. Never render secrets, tokens, credentials, emails, API endpoints, custom command text (`judgeCommand`, `codeReview.command`, `implementation.command`, `prePrCommand`, `prePrInstructions`, `reviewFixCommand`), or absolute/home paths; run `redactSensitiveText` over the complete body as defense in depth.
   - Done when: fixture config containing sentinel secrets, endpoints, commands, emails, and `/home/...` paths produces a body containing none of those values while still naming the safe drivers and role matrix.

3. **Make rendering idempotent and informational only.** Ensure explicit `--body` keeps its existing verbatim/closing/turbo behavior, PR reuse/update convergence does not duplicate the datasheet, missing state/batch manifests degrade gracefully, and datasheet rendering never changes gate results, verdicts, merge decisions, or existing tests' body contracts.
   - Done when: repeated body generation/update produces one `## Run datasheet` section and all existing PR-body tests pass unchanged or with expected new-section assertions.

4. **Add tests and protocol documentation.** Add regression coverage in `tests/sdw_ship_pr.test.cjs` and/or a focused `tests/sdw_ship_pr_run_datasheet.test.cjs` for full/turbo modes, batch origin, second-pass/standalone fallback, timings/step skips, privacy allowlist/redaction, missing-state handling, and idempotent reuse; document the section, field list, privacy allowlist, and fail-open behavior in `skills/sdw-ship-pr/references/ship_protocol.md` §3.
   - Done when: focused PR tests, security checks, and existing delivery-summary/ship tests pass.

### Exact Files and Symbols

- `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (`buildPrBody`, new `buildRunDatasheetLines` or equivalent, `redactSensitiveText`, `locateStateFile`, PR-body update/reuse path)
- `skills/sdw-ship-pr/references/ship_protocol.md` (PR body contract §3)
- `tests/sdw_ship_pr.test.cjs`, `tests/sdw_ship_pr_delivery_summary.test.cjs`, `tests/sdw_ship_pr_delivery_summary_integration.test.cjs`, optional new `tests/sdw_ship_pr_run_datasheet.test.cjs`

### Acceptance Criteria

- AC1: When `sdw-ship-pr` generates a PR body for a run without an explicit `--body`, the system shall include a `## Run datasheet` section between `## Delivery summary` and `## Commits`.
- AC2: The `## Run datasheet` section shall report the specification file name or slug, run id, total duration, and each step's status, timing, and skip reason where available.
- AC3: The `## Run datasheet` section shall report run mode and origin, including full versus turbo, sequential versus parallel/worktree execution, batch id and item position when a matching manifest exists, second-pass, sandbox, and standalone sdw-run.
- AC4: The `## Run datasheet` section shall report each configured role's resolved agent, model, effort, active profile, and harness adapter.
- AC5: The system shall render only allowlisted behavior-driving config keys and omit secrets, credentials, API endpoints, custom command text, emails, and absolute home paths from the datasheet.
- AC6: The system shall keep the datasheet informative only so generating or omitting it never changes PR gates, verdicts, merge decisions, or existing generated PR body sections.
- AC7: When `sdw-ship-pr` reuses or updates an existing pull request body, the system shall render the datasheet idempotently without duplicating the section or losing existing content.
- AC8: When the focused `sdw_ship_pr` tests and `sdw_ship_pr_delivery_summary` tests are run, the system shall pass with exit code `0`.
- AC9: The system shall document the datasheet fields, allowlist, and fail-open behavior in `skills/sdw-ship-pr/references/ship_protocol.md`.

## Invariants & Edge Cases

- **Producers & consumers:** `buildPrBody` in `sdw-ship-pr` produces the datasheet from run state, batch manifests, and allowlisted config; PR authors and reviewers consume the PR body; existing ship gates and security/redaction checks remain unchanged consumers.
- **Ordering keys:** steps render in numeric 1-8 order; roles render in canonical `LLM_ROLES` order (`implement`, `test`, `judge`, `reviewer`, `fixer`, `ship`, `retro`, `refine`); section placement stays between Delivery summary and Commits.
- **Legacy data:** explicit `--body` content stays verbatim apart from existing closing/turbo behavior; old run states without new fields show `n/a` or omit optional rows; standalone ship without run state omits the section or renders a minimal explicit unavailable note without inventing values.
- **Multi-attempt/failure-after-success sequences:** repeated `buildPrBody` and existing-PR body update calls are idempotent; adding the datasheet does not fail PR creation when optional state is unreadable, and redaction runs after every assembly path.

### Negative scenarios

- A config fixture containing token, password, API endpoint, custom command, email, or `/home/user` values must never leak any of those values into the PR body.
- A missing or malformed run-state or batch manifest must render `n/a`/omit optional data and must not block shipping or invent a batch id.
- Reusing an existing PR body across shipping retries must not duplicate `## Run datasheet` or drop Summary/Delivery summary/Commits/Features/Files changed/Verification sections.
- A missing step timestamp must not fabricate a duration; skipped steps retain their skip reason such as `turbo`.

### Validation commands

- `node --test tests/sdw_ship_pr.test.cjs tests/sdw_ship_pr_delivery_summary.test.cjs tests/sdw_ship_pr_delivery_summary_integration.test.cjs`
- `node --test tests/sdw_ship_pr_run_datasheet.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-security-checks/scripts/sdw_security_checks.cjs scan --staged`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: `sdw-memory.cjs query "PR body run datasheet technical details timings config keys agents roles harness" --backend auto` returned constitution general, history for spec 00225, and the `sdw-spec-import-duplicate-ac-section` trap; no conflicting spec or existing datasheet feature was found.
- Fixed by this spec: n/a (new feature issue for later).
- Not fixed: n/a.
