---
id: "461"
slug: 00461-us-461-fix-00216-feasibility-study-auth
title: "Fix 00216 feasibility study authoring validation failure"
source: github
sourceIssue: 461
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/461
type: feature
status: implemented
specDate: 2026-12-27
---
# Fix 00216 feasibility study authoring validation failure

**Goal:** Make `docs/00216-context-compaction-feasibility.md` pass `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring` while preserving its capability matrix, checkpoint map, response contract, spike section, and go/no-go summary.

**Why:** Post-verify of spec `00216-us-342-feat-sdw-run-brainstorm-native-h` found that `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring docs/00216-context-compaction-feasibility.md` exits `1` with `Required YAML frontmatter is missing.`, `plan-missing: missing required heading "## Implementation Plan"`, and `At least one one-line acceptance criterion is required.` Spec AC1 requires both `docs/00216-context-compaction-feasibility.md` and `docs/00216-context-compaction-go-no-go-draft.md` to pass authoring validation; the go/no-go draft already passes, but the feasibility study does not.

**User-visible change:** The feasibility study artifact validates cleanly under the authoring validator and stays consistent with the dual-layer spec format used by the go/no-go draft.

**Scope:** Structure and required sections of `docs/00216-context-compaction-feasibility.md` (YAML frontmatter, `## Implementation Plan`, one-line EARS acceptance criteria, and required closure sections) without removing its evidence content.

**Out of scope:** Changing the capability matrix findings, validator code, context-compaction product behavior, or the go/no-go draft.

**Human-owned decisions:** None - add the missing structural sections and frontmatter while preserving the existing feasibility content.

## Implementation Plan

### Prior Work Sweep

Inspected `docs/00216-context-compaction-feasibility.md` at merged tree `a016ede2` and ran `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring docs/00216-context-compaction-feasibility.md`; it failed with missing YAML frontmatter, missing `## Implementation Plan`, and missing acceptance criteria. The companion `docs/00216-context-compaction-go-no-go-draft.md` passed authoring validation. Queried SDW memory: no conflicting spec or trap.

### Ordered Steps

1. Add valid YAML frontmatter and the required dual-layer sections (`## Implementation Plan`, `### Acceptance Criteria`, `## Invariants & Edge Cases`, `### Validation commands`, and `## Memory Reconciliation`) to `docs/00216-context-compaction-feasibility.md` while preserving all capability-matrix, checkpoint-map, contract, spike, and decision content.
   - Done when: `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring docs/00216-context-compaction-feasibility.md` exits `0` and prints `PASS`.
2. Confirm the existing evidence tables and spike claims remain unchanged in meaning and the document still matches `docs/00216-context-compaction-go-no-go-draft.md`.
   - Done when: the feasibility content is intact and both study artifacts validate.

### Exact Files and Symbols

- `docs/00216-context-compaction-feasibility.md` (frontmatter, plan, acceptance criteria, invariants, validation commands, memory reconciliation)

### Acceptance Criteria

- AC1: When `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring docs/00216-context-compaction-feasibility.md` runs, the system shall exit `0` with `PASS`.
- AC2: When `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring docs/00216-context-compaction-go-no-go-draft.md` runs, the system shall continue to exit `0` with `PASS`.
- AC3: When the feasibility document is read, the system shall retain the per-harness capability matrix, checkpoint map, response-contract summary, spike section, and go/no-go summary content.

## Invariants & Edge Cases

- **Producers & consumers:** The feasibility study is read by maintainers and referenced by the go/no-go draft; the authoring validator parses its frontmatter and required headings.
- **Ordering keys:** Required headings must appear in the dual-layer order expected by the validator.
- **Legacy data:** Existing evidence text and table rows remain intact; only missing structure is added.
- **Multi-attempt/failure-after-success sequences:** Re-running validation after adding headings is idempotent and must not depend on temporary files.

### Negative scenarios

- NS1 (AC1): Missing YAML frontmatter must still fail authoring validation.
- NS2 (AC1): Missing `## Implementation Plan` or acceptance criteria must still fail authoring validation.
- NS3 (AC3): Removing capability-matrix rows to satisfy validation must fail review.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring docs/00216-context-compaction-feasibility.md`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring docs/00216-context-compaction-go-no-go-draft.md`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00216-us-342-feat-sdw-run-brainstorm-native-h.md`

## Memory Reconciliation

- Consulted: SDW memory query during watch-verify returned no conflicting records; evidence captured from merged tree `a016ede2` and isolated authoring-validation probe.
- Fixed by this spec: n/a (newly filed post-verify follow-up issue).
- Not fixed: n/a.
