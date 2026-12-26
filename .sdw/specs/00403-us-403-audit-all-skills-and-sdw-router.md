---
id: "403"
slug: 00403-us-403-audit-all-skills-and-sdw-router
title: "Audit all skills and sdw-router routes to cover missing prompt intents"
source: github
sourceIssue: 403
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/403
type: feature
status: implemented
specDate: 2026-12-26
---
# Audit all skills and sdw-router routes to cover missing prompt intents

**Goal:** Audit every shippable skill under `skills/` against `sdw-router` so natural user prompts route accurately to their intended existing skills using progressive disclosure (`SKILL.md` routing matrix pointing to `references/routing_table.md` and each target skill's `SKILL.md`).

**Why:** Natural prompts currently miss their intended skills. For example, `"verify spec 00389"` resolved to `sdw-spec` (confidence `0.5`) instead of `sdw-verify`, and `sdw-changelog` and `sdw-retro` were absent from `INTENT_RULES` in `skills/sdw-router/scripts/sdw_router.cjs`, while `knownExplicitSkills` omitted 5 skills (`sdw-batch`, `sdw-changelog`, `sdw-memory`, `sdw-project`, `sdw-retro`) and `references/routing_table.md` omitted 6 skills (`sdw-changelog`, `sdw-fixer`, `sdw-retro`, `sdw-router`, `sdw-rules`, `sdw-security-checks`).

**User-visible change:** All 18 skills under `skills/` are mapped in `sdw-router` with progressive-disclosure links to each target skill's `SKILL.md` and complete subcommand/intent listings in `references/routing_table.md`. Natural prompts such as `"verify spec 00389"`, changelog recording prompts, and retrospective prompts route accurately while preserving explicit invocation and competing-intent precedence.

**Scope:** Review all 18 skills under `skills/` (excluding `.gitkeep`) against `skills/sdw-router/SKILL.md`, `skills/sdw-router/references/routing_table.md`, `skills/sdw-router/scripts/sdw_router.cjs`, `skills/sdw-router/evals/evals.json`, and router tests; add missing routes, progressive-disclosure references, trigger phrases, and regression coverage.

**Out of scope:** Creating new skills, modifying individual skill runtime behavior outside routing metadata, or changing the SCM active-run routing contract.

**Human-owned decisions:** Confirm whether `sdw-router` itself should remain explicit-invocation-only (recommended so plain `"router"` in web/API coding prompts continues passing through).

## Complete Skill Inventory & Gap Matrix (18 skills)

| Skill | Group | Subcommands / Invocations | Gap Found |
|---|---|---|---|
| `sdw-config` | Setup & Health | `init`, `sync`, `check`, `parse`, `autoload-plan`, `autoload-apply` | Missing `autoload-plan`, `autoload-apply` keywords & `SKILL.md` ref |
| `sdw-doctor` | Setup & Health | `check`, `test`, `doctor` | Missing `SKILL.md` ref & subcommand list in `routing_table.md` |
| `sdw-router` *(self)* | Setup & Health | `scan`, `route`, `doctor`, `router` | Missing section in `routing_table.md` & `SKILL.md` matrix row |
| `sdw-rules` | Setup & Health | `doctor`, `audit-spec`, `log-trap` | Missing section in `routing_table.md` |
| `sdw-project` | Setup & Health | `init`, `update`, `bootstrap`, `check`, `reverse-specs` | Missing from `knownExplicitSkills`; missing `reverse-specs` keyword |
| `sdw-memory` | Knowledge | `query`, `record`, `consolidate`, `classify`, `memory` | Missing from `knownExplicitSkills`; missing `SKILL.md` ref |
| `sdw-spec` | Planning | `init`, `list`, `new`, `import`, `sync`, `validate`, `status`, `grill`/`refine`, `archive` | Missing `SKILL.md` ref & full subcommand list in `routing_table.md` |
| `sdw-run` | Execution | `run`, `implement`, `resume`, `status`, explicit `--turbo` | Missing `SKILL.md` ref & subcommand list in `routing_table.md` |
| `sdw-batch` | Execution | `run`, `resume`, `status`, `batch` | Missing from `knownExplicitSkills`; missing `SKILL.md` ref |
| `sdw-yolo` | Execution | `sdw-yolo` | Missing `SKILL.md` ref in `routing_table.md` |
| `sdw-monitor` | Execution | `--once`, `--watch`, `--until` | Missing `SKILL.md` ref & flags in `routing_table.md` |
| `sdw-security-checks` | Quality & Delivery | `scan` | Missing section in `routing_table.md` |
| `sdw-code-review` | Quality & Delivery | `run`, `fix`, `doctor`, `code-review` | Missing `SKILL.md` ref & subcommand list in `routing_table.md` |
| `sdw-fixer` | Quality & Delivery | `run`, `doctor`, `fixer` | Missing section in `routing_table.md` |
| `sdw-verify` | Quality & Delivery | `sdw-verify` | `verify spec <id>` / `verify specification <id>` missing from `MANUAL_VERIFICATION_PATTERNS` & `INTENT_RULES` (misrouted to `sdw-spec` at `0.5`) |
| `sdw-ship-pr` | Quality & Delivery | `ship-pr`, `list-threads`, `resolve-thread`, `check-status` | Missing `SKILL.md` ref & subcommand list in `routing_table.md` |
| `sdw-changelog` | Post-Delivery | `sdw-changelog` | Missing from `INTENT_RULES`, `knownExplicitSkills`, `SKILL.md`, and `routing_table.md` |
| `sdw-retro` | Post-Delivery | `sdw-retro`, `retro run` | Missing from `INTENT_RULES`, `knownExplicitSkills`, `SKILL.md`, and `routing_table.md` |

## Implementation Plan

### Ordered Steps

1. Inventory every skill directory under `skills/` (excluding `.gitkeep`) and compare each skill's `name`, `description`, `invocation_names`, and subcommands against `skills/sdw-router/SKILL.md`, `skills/sdw-router/references/routing_table.md`, and `skills/sdw-router/scripts/sdw_router.cjs` (`INTENT_RULES`, `knownExplicitSkills`, and specialized matchers).
   - Done when: the 18-skill gap matrix above is complete.

2. Update `skills/sdw-router/scripts/sdw_router.cjs` to add `sdw-changelog` and `sdw-retro` to `INTENT_RULES`, add all 18 skills to `knownExplicitSkills`, add `autoload-plan`/`autoload-apply` to `sdw-config`, add `reverse-specs` to `sdw-project`, and add `/\bverify\s+(?:the\s+|this\s+)?spec(?:ification)?\b/` to `MANUAL_VERIFICATION_PATTERNS`, preserving competing-intent precedence and negation guards.
   - Done when: `node skills/sdw-router/scripts/sdw_router.cjs route "<prompt>" --json` routes every documented gap prompt—including `"verify spec 00389"`—to the intended skill.

3. Synchronize `skills/sdw-router/SKILL.md` (grouped progressive-disclosure routing matrix of all 18 skills with relative links, keeping `SKILL.md` ≤ 120 lines) and `skills/sdw-router/references/routing_table.md` (all 18 skills with `Skill Reference`, subcommands, trigger keywords, and typical prompts).
   - Done when: docs, routing table, and `sdw_router.cjs` agree with zero orphaned or undocumented routes.

4. Add regression tests in `tests/sdw_router.test.cjs` covering `"verify spec 00389"`, `sdw-changelog`, `sdw-retro`, competing/negative prompts, and completeness of all 18 skills across `SKILL.md` and `references/routing_table.md`.
   - Done when: all router tests, `sdw-router doctor`, `sdw-rules doctor`, and `npm test` pass with exit code `0`.

### Exact Files and Symbols

- `skills/sdw-router/scripts/sdw_router.cjs` (`INTENT_RULES`, `MANUAL_VERIFICATION_PATTERNS`, `hasCompetingRoutingIntent`, `isManualVerificationPrompt`, `knownExplicitSkills`)
- `skills/sdw-router/SKILL.md` (Routing Matrix — progressive disclosure)
- `skills/sdw-router/references/routing_table.md` (18 skill entries + `Skill Reference` links)
- `tests/sdw_router.test.cjs`

### Prior Work Sweep

- Checked `skills/sdw-router/scripts/sdw_router.cjs` (`INTENT_RULES` has 15 of 18 skills; `knownExplicitSkills` has 13 of 18; `MANUAL_VERIFICATION_PATTERNS` omits `verify spec`).
- Checked `skills/sdw-router/references/routing_table.md` (omits 6 skills: `sdw-changelog`, `sdw-fixer`, `sdw-retro`, `sdw-router`, `sdw-rules`, `sdw-security-checks`).
- Checked `skills/sdw-verify` (spec 00378) and `skills/sdw-yolo` (spec 00218) routing integrations; no overlapping pending spec duplicates this full audit.

### Acceptance Criteria

- AC1: When the user invokes `sdw-router route "verify spec 00389"`, the system shall route to `sdw-verify` instead of `sdw-spec`.
- AC2: The system shall include progressive-disclosure routing coverage in `sdw-router` (`SKILL.md`, `references/routing_table.md`, and `scripts/sdw_router.cjs`) for every shippable skill directory under `skills/` (all 18 skills, keeping `sdw-router` explicit-only so plain `router` passes through).
- AC3: When a user prompt contains an explicit competing implementation, code-review, or spec-authoring directive alongside verification keywords, the system shall keep routing to the competing primary skill rather than `sdw-verify`.
- AC4: Where a skill is newly covered or gains new trigger phrases, the system shall include corresponding positive and negative test cases in `tests/sdw_router.test.cjs`.
- AC5: When `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` is run, the system shall pass with `skills/sdw-router/SKILL.md` staying within the 120-line budget.

## Invariants & Edge Cases

- **Producers & consumers:** `skills/*/SKILL.md` defines each skill's authoritative `invocation_names` and purpose; `skills/sdw-router/scripts/sdw_router.cjs` is consumed by agents and tests; `skills/sdw-router/SKILL.md` and `references/routing_table.md` stay synchronized with it via progressive disclosure links.
- **Ordering & precedence:** Explicit `/sdw-*` / `@sdw-*` invocations always beat keyword scoring. `isYoloIntentPrompt` negation rules and `hasCompetingRoutingIntent` precedence remain intact when adding `verify spec` patterns.
- **Legacy data:** n/a because `sdw-router` is stateless and reads `skills/*/SKILL.md` live at scan/route time.
- **Multi-attempt/failure-after-success sequences:** n/a because `routePrompt` and `scanSkills` are pure read-only lookups with no persisted retry state.
- **Ambiguity & pass-through:** Generic non-SDW prompts (e.g., `"verify my TypeScript types"`, `"check the Express router"`) continue passing through without false-positive hijacking.

### Negative scenarios

- Prompt `"implement spec 00389 and verify it afterwards"` must still route to `sdw-run`, not `sdw-verify`.
- Prompt `"create a spec for verifying login tokens"` must still route to `sdw-spec`, not `sdw-verify`.
- Prompt `"verify my TypeScript types"` (non-SDW general prompt) must pass through rather than hijack to `sdw-verify`.
- Prompt `"do not use yolo mode"` must not route to `sdw-yolo`.

### Validation commands

- `node skills/sdw-router/scripts/sdw_router.cjs route "verify spec 00389" --json`
- `node skills/sdw-router/scripts/sdw_router.cjs doctor`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node --test tests/sdw_router.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`

## Memory Reconciliation

- Consulted: n/a because this issue is updated from a live read-only inspection of all 18 skills under `skills/` and `skills/sdw-router/`.
- Fixed by this spec: n/a (issue record; awaiting implementation; no repository changes applied).
- Not fixed: n/a.
