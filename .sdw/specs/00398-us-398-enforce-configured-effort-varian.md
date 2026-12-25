---
id: "398"
slug: 00398-us-398-enforce-configured-effort-varian
title: "Enforce configured effort variants in sdw-run dispatch prompts and harness commands"
source: github
sourceIssue: 398
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/398
type: feature
status: implemented
specDate: 2026-12-25
---
# Enforce configured effort variants in sdw-run dispatch prompts and harness commands

**Goal.** Every sdw-run and sdw-ship-pr dispatch must bind the effort resolved from `.sdw/config.json` (`llmConfig` roles or the active profile) into the actual worker spawn, so a configured effort such as `max` is enforced by the host instead of merely printed in the prompt.

**Why.** Envelopes today resolve the effective effort and print it in the Dispatch Identity block, and the opencode CLI harness command carries `--variant`, but the host spawn instruction reads "Use model X; use effort Y (where the host harness supports it)". Host subagent mechanisms that take a model reference (OpenCode `provider/model#variant`, IDE subagent model fields) have no binding slot for a separate effort sentence, so hosts silently drop the configured effort and run the model default. Observed live during spec-memo run `run-1798212457322-00100` (activeProfile `opencode-max`): test and implementation workers ran the configured models but at unenforced effort.

**User-visible change.** A maintainer who sets effort per role in `.sdw/config.json` sees that effort applied to every dispatched worker — task implementers, test authors, the Step 5 judge, Step 7 reviewers/fixers, and ship-time agents. When no effort is configured, or the role resolves to `current` or the `default` sentinel, dispatch emits the plain model reference and the host default applies exactly as today.

**Scope.** The envelope model reference and spawn instruction in `sdw-run` task, judge, reviewer, and fixer dispatch; the identity block rendering; the opencode CLI harness command form; `sdw-ship-pr` resolution/dispatch prompts that name a model; and tests pinning the encoded reference. Effort resolution order itself (profile → `llmConfig` role → `default` sentinel, clamped via `harness.effortVariants`) does not change.

**Out of scope.** Changing the `llmConfig`/profile schema or model catalog validation; inventing an effort the maintainer did not set; applying a suffix where the host has no channel for one (plain reference fallback with the deviation stated, per the identity contract).

**Human-owned decisions.** The variant encoding follows the OpenCode `provider/model#variant` convention hosts already parse; the opencode CLI command keeps its equivalent `--variant <effort>` flag. No new config keys are introduced.

### Design Intent

Effort is part of the resolved dispatch identity, so it should travel inside the one value every host must consume — the model reference — instead of as advisory prose beside it. Encoding it there makes the envelope self-enforcing across harnesses: the prompt identity, the spawn instruction, and the harness command all name the same reference, and a host that cannot apply a variant falls back explicitly instead of silently.

## Implementation Plan

### Prior Work Sweep

Reported from a live consumer run rather than a tracker import: spec-memo run `run-1798212457322-00100-us-100-feature-mark-trap` with `activeProfile: opencode-max` resolved `test` → `opencode-go/deepseek-v4.1-flash` at `max` and `implement` → `opencode-go/muse-ember-1.1` at `max`; envelopes printed both values and the opencode CLI command carried `--variant max`, but the host subagent spawns bound only the plain model ID. No prior issue in this repository covers dispatch effort binding (searched at filing time).

### Steps

1. Add a canonical encoded model reference to the dispatch envelope in `skills/sdw-run/scripts/harness_adapters.cjs` (`formatDispatch` / `resolveDispatchIdentity`): `provider/model#variant` when the effective effort is a real effort value, and not a suffix when the effort is absent, `default`, or the model resolves to `current`. Done when: envelope fixtures show the suffixed reference for configured efforts and the plain reference otherwise.
2. Make the spawn instruction and Dispatch Identity block in `skills/sdw-run/scripts/prompt_templates.cjs` consume the encoded reference verbatim (including judge, reviewer, and fixer prompts), keeping the requested-versus-effective deviation statement, not dropping it, when clamping changed the effort. Done when: rendered task, judge, reviewer, and fixer prompts name the identical encoded reference in identity and spawn instruction.
3. Apply the same encoding to `sdw-ship-pr` model attribution and dispatch prompts under `skills/sdw-ship-pr/scripts/` so ship-time spawns bind the variant the same way, and not the plain reference when an effort is configured. Done when: ship prompt fixtures show the encoded reference for configured efforts and the plain reference for `current`.
4. Add regression tests under `tests/` pinning suffix presence, default-sentinel plainness, `current` plainness, and clamp reporting; run the full suite. Done when: `npm test` passes with the new dispatch encoding tests green.

### Files and symbols

- `skills/sdw-run/scripts/harness_adapters.cjs` — `formatDispatch`, `resolveDispatchIdentity`: produce the encoded model reference alongside the plain model.
- `skills/sdw-run/scripts/prompt_templates.cjs` — task, judge, reviewer, and fixer prompt builders: spawn instruction uses the encoded reference verbatim.
- `skills/sdw-run/scripts/sdw_run.cjs` — dispatch emitters for `task next`, judge dispatch, and review rounds pass the encoded reference through unchanged.
- `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` — model attribution and dispatch prompt text use the same encoding source.
- `tests/` — new dispatch-encoding regression tests beside the existing sdw-run dispatch suites.

### Acceptance Criteria

- AC1: When a dispatch envelope is emitted with a configured effort, the system shall encode the effort in the spawn model reference as provider/model#variant.
- AC2: Where no effort is configured or the resolved effort is the default sentinel, the system shall emit the plain provider/model reference so the host default applies.
- AC3: When the host spawns a worker from an envelope, the system shall instruct the exact model reference including variant and the prompt identity shall state the same effective effort.
- AC4: If the configured effort is unsupported by the resolved model, then the system shall clamp through effortVariants and report requested versus effective effort in the envelope.
- AC5: The system shall apply the encoded variant rule identically to task, judge, reviewer, fixer, and ship dispatches in sdw-run and sdw-ship-pr prompts and commands.
- AC6: While the model resolves to current or no model is configured, the system shall emit no variant suffix and shall not invent an effort the host did not configure.
- AC7: Where the host cannot apply a variant suffix, the system shall fall back to the plain model reference and state the effort deviation in the dispatch identity.

## Invariants & Edge Cases

- Producers: the `llmConfig`/profile resolver is the only producer of effort values; dispatch emitters only encode what resolution produced and never invent one.
- Consumers: host spawn mechanisms (opencode CLI `--variant`, OpenCode-style `model#variant` references, IDE subagent model fields) and command-mode subprocess launches consume the encoded reference; the plain model field remains for hosts without a variant channel.
- Ordering keys: effort resolution order (active profile → `llmConfig` role → `default` sentinel → host default) and `harness.effortVariants` clamping are unchanged; encoding happens after resolution, never before.
- Legacy data: envelopes and state files written before this change carry plain model references and remain readable; value n/a because no persisted format changes, only the emitted reference gains an optional suffix.
- Multi-attempt and failure-after-success sequences: `resume` re-emits the recorded envelope, so the encoded reference is re-derived from the snapshotted resolution and stays identical across attempts; a host that rejects a suffix falls back per AC7 instead of failing the dispatch.

### Negative scenarios

- A role configured with effort `default` emits the plain reference — no `#default` suffix ever appears.
- A `current` model with a configured effort emits no suffix, because the host owns the model and its default effort.
- An unsupported effort for a model clamps via `effortVariants` and reports the deviation instead of emitting an invalid variant.

### Validation commands

```bash
npm test
node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/<this-spec>.md
node skills/sdw-rules/scripts/sdw_rules.cjs doctor
```

## Out of Scope

| Feature | Reason |
|---------|--------|
| New config keys for effort | Resolution from existing profile/`llmConfig` effort values is sufficient |
| Changing model resolution or catalog validation | This change only binds already-resolved effort into spawns |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Variant encoding | `#variant` suffix on the model reference, `--variant` flag on the opencode CLI command | Matches the convention host spawn mechanisms already parse | No |
| Absent effort handling | Plain model reference (host default) for absent, `default`, and `current` | Never invent an effort the maintainer did not configure | No |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Encoding rule settled | Suffix for configured efforts, plain for default/current | Maintainer confirmation on this issue |
| Authoring validation passes | Canonical two-layer body with EARS criteria | `validate_spec.cjs --mode=authoring` exits 0 after import |
| Regression coverage named | Dispatch encoding pinned by tests | New tests under `tests/` in the implementation change |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Dispatch identity blocks state provider, model reference, requested and effective effort for every worker.
- Envelope output remains machine-readable JSON/text with the plain model field preserved for fallback hosts.

### Negative & Failing Test Scenarios

- `#default` suffix never emitted for the default sentinel.
- `current` model never gains a suffix.
- Unsupported effort clamps with a stated deviation instead of an invalid reference.

## Memory Reconciliation

- Consulted: n/a because this issue was authored from a live consumer run observation, not from vault memory.
- Fixed by this spec: n/a because this specification is the feature record for the dispatch change it requests.
- Not fixed: n/a because no consulted trap was returned to leave open.
