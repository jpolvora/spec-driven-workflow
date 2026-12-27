---
id: "471"
slug: 00471-us-471-persist-sdw-verify-plan-executio
title: "Persist sdw-verify plan, execution history, and report under a configurable verifyDir"
source: github
sourceIssue: 471
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/471
type: feature
status: draft
specDate: 2026-12-27
---

# Persist sdw-verify plan, execution history, and report under a configurable verifyDir

**Goal:** Make every completed `sdw-verify` run save its plan, approved probe execution results, and final report in a history directory that defaults to `.sdw/verify` and is configurable through `.sdw/config.json`, with each saved report recording the run duration, harness/LLM model, findings, and any user-authorized follow-up issue reference/link or local specification id, so a later `sdw-verify` run can detect that a specification was already verified at the same specification content and branch HEAD and avoid running the same verification twice unless the user explicitly requests a fresh verification.

**Why:** `sdw-verify` is currently completely ephemeral: its approved adversarial plan, probe results, and final evidence report exist only in the conversation and are lost when the session ends. Re-invoking `sdw-verify` against the same specification on the same commit forces the user and agent to repeat inspection and probes even when a completed report already exists. Preserving an append-only history makes verification auditable over time, records who/what produced the verification and how long it took, preserves findings and authorized follow-up references, and lets future runs tell when a spec was already verified, while still allowing fresh verification when the specification or commit changes. A later user prompt can also read the saved report and findings to create an issue or specification manually without rerunning verification.

**User-visible change:** After a completed `sdw-verify` run, users can inspect the saved plan, execution results, findings, run duration, harness/LLM model, authorized follow-up issue links or local spec ids, and report under `.sdw/verify` (or their configured directory). Running `sdw-verify` again for the same spec content and branch HEAD shows the prior verification result and skips probes unless the user explicitly asks to verify again. A user can later prompt to create follow-ups from the saved findings.

**Scope:** Persist `sdw-verify` verification history under configurable `verifyDir` (default `.sdw/verify`), add the config key to `.sdw/config.json`, both schema copies, and `skills/sdw-config/references/config_spec.md`, add deterministic history read/append logic and duplicate-verification detection to `sdw-verify`, capture run duration, harness/LLM model, findings, and user-authorized follow-up issue/spec references in the saved report, update its instructions/protocol, and add regression tests. The existing read-only guarantee remains for inspected specification, registry, branch code, and git history; saving verification history under `verifyDir` is the single allowed write. Later creation of an issue/spec from the saved report is a manual user prompt and does not require changing `sdw-spec` in this issue.

**Out of scope:** Changing `sdw-spec` creation commands, running git commit or push automatically, and remote or cross-machine syncing.

**Human-owned decisions:** None - use top-level `verifyDir` with default `.sdw/verify`, local append-only history, require an explicit fresh-verification request to rerun a matching completed verification, and keep later follow-up creation from the saved report as a manual prompt.

## Implementation Plan

### Prior Work Sweep

Inspected `skills/sdw-verify/SKILL.md`, `skills/sdw-verify/references/verify_protocol.md`, `skills/sdw-verify/scripts/` (empty except `.gitkeep`), and `.sdw/config.json` plus both schema copies and `skills/sdw-config/references/config_spec.md`. Confirmed `sdw-verify` currently persists nothing and has no scripts or config key, and confirmed existing directory settings (`stateDir`, `specsDir`, `sandboxDir`) are top-level string config keys. Queried SDW memory: no conflicting spec or trap.

### Ordered Steps

1. Add `verifyDir` as a top-level string config key defaulting to `.sdw/verify` in `.sdw/config.json`, `.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, and document it in `skills/sdw-config/references/config_spec.md`; validate that configured values are non-empty paths.
   - Done when: `sdw_config check --root .` passes with the default and rejects non-string or empty values, and both schema copies stay identical.

2. Add deterministic verify-history load/check/append logic (for example `skills/sdw-verify/scripts/verify_history.cjs` or equivalent script) that stores per-spec run entries under `verifyDir` with specification path and slug, specification content hash, branch name, HEAD commit SHA, timestamp, run duration, harness/LLM model identity, verdict/status, the approved plan, probe execution results, findings, any follow-up references recorded after manual approval (or explicit none), and the final report, appending new runs without overwriting prior entries.
   - Done when: completing a verification writes an entry containing the plan, execution results, report, duration, harness/LLM model, findings, and any authorized follow-up references, and reading the history returns prior entries deterministically.

3. Update `skills/sdw-verify/SKILL.md` and `skills/sdw-verify/references/verify_protocol.md` so the run checks history after resolving the specification and before generating/executing probes: a completed entry matching the current specification content hash and current branch HEAD reports the prior verification date, verdict, and report location and stops without probes unless the user explicitly requests fresh verification; changed spec content or HEAD allows a fresh run and appends a new entry; declined or unapproved runs record no completed verified entry. After interactive routing, copy any user-authorized issue link/number or local spec id into the saved report and record none when the user authorizes no follow-ups.
   - Done when: rerunning against unchanged spec and HEAD skips probes by default with the prior report surfaced, changed spec/HEAD or an explicit fresh-verification request proceeds normally with history remaining append-only, and saved reports contain the required run metadata, findings, and authorized follow-up references.

4. Add regression tests covering default and custom `verifyDir`, history append and lookup, matching spec-content/HEAD duplicate detection, stale-entry behavior after spec or HEAD change, declined-plan non-recording, unreadable/corrupt history handling, preservation of the read-only boundary outside the history directory, and saved-report fields for duration, harness/LLM model, findings, and authorized/none follow-up references.
   - Done when: focused tests pass and fail if duplicate detection blocks changed content/HEAD, if declined runs appear verified, if history overwrites prior entries, or if required report fields are missing.

### Exact Files and Symbols

- `.sdw/config.json`, `.sdw/config.schema.json`, `skills/sdw-config/references/config.schema.json`, `skills/sdw-config/references/config_spec.md` (`verifyDir`, default `.sdw/verify`)
- `skills/sdw-verify/scripts/verify_history.cjs` (or equivalent verification-history helper: lookup, append, spec-content hashing, HEAD matching, report metadata persistence)
- `skills/sdw-verify/SKILL.md`, `skills/sdw-verify/references/verify_protocol.md` (history check, duplicate-verification stop, save-after-report step, duration/harness/model/findings/follow-up reference capture)
- `tests/sdw_verify.test.cjs`, `tests/sdw_config.test.cjs` (history, report fields, and config regression tests)

### Acceptance Criteria

- AC1: When `sdw-verify` completes a run with an approved plan, executed probes, and a final report, the system shall append a history entry under the configured `verifyDir` containing specification path/slug, specification content hash, branch, HEAD SHA, timestamp, run duration, harness/LLM model identity, verdict/status, plan, probe execution results, findings, and final report.
- AC2: When `sdw-verify` resolves a specification and finds a completed history entry whose specification content hash and branch HEAD SHA match the current workspace, the system shall report that the specification was already verified with the prior timestamp, verdict, and report location and shall execute no probes unless the user explicitly requests fresh verification.
- AC3: When the specification content hash or current branch HEAD SHA differs from prior entries, or when the user explicitly requests fresh verification, the system shall allow the verification to proceed and append a new history entry without overwriting or deleting prior entries.
- AC4: When the user declines plan approval or no probes execute, the system shall not write a completed verified entry that could block or skip a future run.
- AC5: When `verifyDir` is set in `.sdw/config.json`, the system shall save and read verification history under that configured path; when `verifyDir` is absent, the system shall default to `.sdw/verify`; non-string or empty configured values shall fail `sdw_config check --root .`.
- AC6: When verification history is saved, the system shall leave the inspected specification, registry, branch code, and git index/history unchanged, and when history writing fails it shall report the save error without presenting the run as persisted/verified.
- AC7: When the user authorizes follow-up issue or local specification creation for findings, the system shall record each resulting reference or id in the saved report, or record explicit none when none are authorized.
- AC8: When `node --test tests/sdw_verify.test.cjs tests/sdw_config.test.cjs`, `node skills/sdw-config/scripts/sdw_config.cjs check --root .`, `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`, and `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` run, the system shall pass with exit code `0`.

## Invariants & Edge Cases

- **Producers & consumers:** `sdw-verify` writes and reads verification history under `verifyDir`; future `sdw-verify` runs, the user, and later manual follow-up prompts consume prior entries, findings, and saved reports; `sdw-config` validates and documents the directory setting.
- **Ordering keys:** History entries append in chronological run order and include timestamp, duration, harness/LLM model identity, spec hash, branch, and HEAD SHA; duplicate detection uses the latest completed entry matching the current spec content hash and HEAD SHA.
- **Legacy data:** Existing configs without `verifyDir` resolve to `.sdw/verify`; existing workspaces with no `.sdw/verify` directory start empty; malformed or unreadable history entries are reported and ignored as non-matching rather than falsely marking a spec verified.
- **Multi-attempt/failure-after-success sequences:** Rerunning after a failed or inconclusive verification appends a new entry; rerunning after changed spec content or HEAD produces a new entry while old entries remain intact; declining a plan writes no completed entry; authorizing follow-ups after reporting attaches the resulting issue link or spec id to the saved report without rewriting prior history entries.

### Negative scenarios

- NS1 (AC2): Matching spec content and HEAD with an existing completed entry must skip probes unless the user explicitly requests fresh verification.
- NS2 (AC3): A changed HEAD or specification content must not be skipped because of an older matching-slug entry.
- NS3 (AC4): A declined or unapproved run must not leave a verified record.
- NS4 (AC5): An absent `verifyDir` must save under `.sdw/verify`, and an empty or non-string configured value must fail config validation.
- NS5 (AC6): A history write failure must be reported and must not silently claim the report was saved, and saving history must not stage or commit files or modify the spec/registry.
- NS6 (AC7): A saved report missing duration, harness/LLM model, findings, or user-authorized issue/spec references must fail verification, and user-authorized follow-up creation must not be performed automatically by `sdw-verify`.
- NS7 (AC8): Focused tests, config check, doctor, or authoring validation failing must block delivery.

### Validation commands

- `node --test tests/sdw_verify.test.cjs tests/sdw_config.test.cjs`
- `node skills/sdw-config/scripts/sdw_config.cjs check --root .`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
- `npm test`

## Memory Reconciliation

- Consulted: SDW memory query during issue authoring returned no conflicting records; evidence taken from current `skills/sdw-verify/SKILL.md`, `skills/sdw-verify/references/verify_protocol.md`, and config schema/docs inspection.
- Fixed by this spec: n/a (newly filed feature request issue).
- Not fixed: n/a.
