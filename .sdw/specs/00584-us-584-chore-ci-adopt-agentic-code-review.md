---
id: "584"
slug: 00584-us-584-chore-ci-adopt-agentic-code-review
title: "chore(ci): adopt agentic-code-reviewers reusable review-remote.yml@release workflow"
source: github
sourceIssue: 584
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/584
type: task
status: implemented
specDate: 2027-01-02
---
# chore(ci): adopt agentic-code-reviewers reusable review-remote.yml@release workflow

Goal: Replace the custom 202-line `.github/workflows/agentic-code-review.yml` runner wrapper with the reusable workflow `jpolvora/agentic-code-reviewers/.github/workflows/review-remote.yml@release` (introduced in agentic-code-reviewers PR #54, v0.9.1).

Why: Our workflow currently duplicates credential checks, PR ref resolution, `run.sh` downloading, SHA-256 verification, and CLI argument plumbing. Adopting `review-remote.yml@release` provides full 3-engine parity (`cursor-sdk`, `opencode`, `opencode-v2`), fork-safe secret skipping, optional report artifact upload, structured job outputs, and newer runner flags with minimal YAML.

User-visible change: Pull request reviews execute through `review-remote.yml@release` while keeping existing `SDW_CODE_REVIEW_*` repository variables and the unresolved-thread merge gate.

Scope: Refactor `.github/workflows/agentic-code-review.yml` to call `review-remote.yml@release`, map existing `SDW_CODE_REVIEW_*` variables to `with:` inputs, wire required secrets, preserve the unresolved-thread merge gate, and align `.github/rulesets/develop.json` and workflow documentation with the emitted check name.

Out of scope: Changing local CLI wrappers, prompt wording, or delivery scripts.

Human-owned decisions: Confirm the settled defaults in `## Assumptions & Open Questions` (keep unresolved-thread gate via `needs.review.outputs.open_bot_threads` or GraphQL, and align required check name in ruleset JSON).

### Design Intent

Simplify CI pull request review maintenance by delegating runner download, engine parity, and secret handling to the upstream reusable workflow while preserving existing repository variables, custom prompt path, and merge blocking semantics.

## Implementation Plan

### Prior Work Sweep

Reviewed `.github/workflows/agentic-code-review.yml` (202 lines), upstream `jpolvora/agentic-code-reviewers/.github/workflows/review-remote.yml@release` (PR #54), and `.github/rulesets/develop.json`.

Existing GitHub Actions repository variables on `jpolvora/spec-driven-workflow`:
- `SDW_CODE_REVIEW_ENGINE` (`opencode-v2`)
- `SDW_CODE_REVIEW_MODEL` (`opencode-go/muse-ember-1.1`)
- `SDW_CODE_REVIEW_VARIANT` (`default`)
- `SDW_CODE_REVIEW_TIMEOUT_MS` (`2400000`)
- `AGENTIC_CODE_REVIEWERS_VERBOSE` (`true`)

### Steps

1. Refactor `.github/workflows/agentic-code-review.yml` to invoke `jpolvora/agentic-code-reviewers/.github/workflows/review-remote.yml@release` under the `review` job, mapping existing `SDW_CODE_REVIEW_*` variables to `with:` inputs, enabling `skip_on_missing_secrets: true`, passing `OPENCODE_API_KEY` / `CURSOR_API_KEY` / optional `AGENTIC_CODE_REVIEWERS_GITHUB_TOKEN`, and setting `custom_prompt`, `stack: Custom`, `score_min: "5"`, `include_patterns`, and `extra_exclude_patterns: ".sdw/state/**"`.
   Done when: YAML is valid and all existing repository variables map 1:1 to `review-remote.yml` inputs.
2. Preserve `workflow_dispatch` (`pr_number`) support and add a lightweight `needs: review` merge-gate job checking `needs.review.outputs.open_bot_threads` (skipping cleanly when `needs.review.outputs.skipped == 'true'`).
   Done when: Unresolved bot threads still fail the merge gate and manual dispatch passes `pr_number` through to `review-remote.yml@release`.
3. Update `.github/rulesets/develop.json` and `.github/AUTOMATION.md` (if needed) to match the emitted GitHub Actions check name (`review / Review (<engine>)` or the gate job name).
   Done when: Ruleset documentation matches the workflow output check name.
4. Validate `.github/workflows/agentic-code-review.yml` and run `node --test tests/sdw_review_dry_run_parity.test.cjs`.
   Done when: All workflow assertions and parity tests pass.

Exact files and symbols:
- `.github/workflows/agentic-code-review.yml`: `review` reusable workflow job, merge gate job
- `.github/rulesets/develop.json`: required status check name

## Acceptance Criteria

- AC1: When a pull request event triggers `.github/workflows/agentic-code-review.yml`, the workflow shall invoke `jpolvora/agentic-code-reviewers/.github/workflows/review-remote.yml@release` with the configured `SDW_CODE_REVIEW_*` repository variables and prompt/pattern settings.
- AC2: Where `OPENCODE_API_KEY` or `CURSOR_API_KEY` is absent (for example on fork PRs), the workflow shall skip cleanly via `skip_on_missing_secrets: true` without failing on missing credentials.
- AC3: When `review-remote.yml` completes with `open_bot_threads` greater than `0`, the merge gate job shall fail and block merging.
- AC4: When `workflow_dispatch` is triggered with a numeric `pr_number`, the workflow shall pass `pr_number` through to `review-remote.yml@release`.
- AC5: When branch protection rules are checked, the repository shall keep `.github/rulesets/develop.json` aligned with the emitted required status check name for the review workflow.

## Invariants & Edge Cases

- INV1 (Producers, AC1, AC4): GitHub Actions events (`pull_request`, `workflow_dispatch`) and repository variables (`SDW_CODE_REVIEW_*`) are produced by GitHub; `.github/workflows/agentic-code-review.yml` consumes them and passes them to `review-remote.yml@release`.
- INV2 (Consumers, AC3, AC5): Branch protection rulesets and `sdw-ship-pr` check convergence consume the emitted GitHub status check names.
- INV3 (Ordering keys, AC3): The merge gate job declares `needs: review` so it executes strictly after `review-remote.yml@release` publishes its structured outputs.
- INV4 (Legacy data, AC1): Existing `SDW_CODE_REVIEW_*` variables continue working without renaming or reconfiguring repository secrets.
- INV5 (Multi-attempt and failure-after-success, AC2, AC3): When `skipped == 'true'`, the merge gate job does not fail on empty `open_bot_threads`; repeated PR synchronizes cancel superseded runs via `concurrency`.

## Validation & Observation Notes

### Negative & Failing Test Scenarios

- NS1 (AC2): Missing engine secret on a fork PR -> `skip_on_missing_secrets: true` skips the review cleanly without failing the workflow on missing credentials.
- NS2 (AC3): `review-remote.yml` reports `open_bot_threads: "1"` -> merge gate job exits non-zero and blocks merging.
- NS3 (AC4): `workflow_dispatch` invoked without a valid numeric `pr_number` -> input validation rejects the invalid input.

### Validation commands

- `node -e "const fs=require('fs'); const y=fs.readFileSync('.github/workflows/agentic-code-review.yml','utf8'); if(!y.includes('review-remote.yml@release')) process.exit(1); console.log('ok')"`
- `node --test tests/sdw_review_dry_run_parity.test.cjs`
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00584-us-584-chore-ci-adopt-agentic-code-review.md`

## Out of Scope

| Feature | Reason |
|---------|--------|
| Local dry-run wrapper edits | Unrelated to CI reusable workflow migration |
| Review prompt rule edits | Existing prompt file stays unchanged |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Merge gate source | `needs.review.outputs.open_bot_threads` | Uses the structured reusable workflow output directly without duplicate GraphQL queries | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00584-us-584-chore-ci-adopt-agentic-code-review.md` |
| Target file exists | `.github/workflows/agentic-code-review.yml` present | Verified during authoring |

## Memory Reconciliation

- Consulted: n/a because this CI workflow task touches no runtime skill script or vault trap.
- Fixed by this spec: n/a because no consulted trap is modified.
- Not fixed: n/a because no consulted trap applies.
