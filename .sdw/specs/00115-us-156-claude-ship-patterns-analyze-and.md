---
id: "156"
slug: 00115-us-156-claude-ship-patterns-analyze-and
title: "Claude Ship patterns: analyze and apply low-effort, high-impact ship/review improvements"
source: github
sourceIssue: 156
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/156
type: feature
status: ready-to-implement
specDate: 2026-12-13
---
# Specification — Claude Ship patterns: analyze and apply low-effort, high-impact ship/review improvements

## Description

## Goal

Analyze the Claude Ship patterns identified in the brainstorm (see Context), rank every candidate SDW-side improvement by **effort vs. positive impact**, and **apply only the low-effort / high-impact subset** in this issue. Larger items are explicitly deferred with a recorded rationale, not implemented speculatively.

Runner-side improvements (verification pass, review levels inside the runner, eval corpus) belong to jpolvora/agentic-code-reviewers#35 and are out of scope here except where SDW consumes them (CI workflow, review prompt, ship convergence).

## Context

Claude Ship (https://claude.com/product/claude-ship, docs at https://code.claude.com/docs/en/claude-ship) splits post-open PR work into three separately adopted agents plus a local variant:

1. **Code Review**: parallel find agents → verification pass that drops false positives before posting → dedupe + severity ranking (Important / Nit / Pre-existing) → inline comments + check run. Read-only. Quick/Standard/Deep levels. Repo tuning via `REVIEW.md` read from the **base branch, never the PR's own changes**.
2. **PR Steward**: cloud agent that pushes fixes for failing checks (cause-in-diff only), merge conflicts (merges base in), human comments (small: fix+resolve; large/design: reply only), and Important findings only. Flaky checks rerun once. Progress comments, watching/working labels, repo instruction file, never approves/merges.
3. **Claude Approvals**: policy file on the default branch mapping paths/facts/classifiers to required approval seats; starts in observe mode (reports, blocks nothing), enforced only as a required check.
4. **Local `/ship` + `/steward`**: commit/push/open PR → local review → session "watch" that keeps tending the PR; unattended turns cannot merge, approve, or force-push (`/ship terms` prints limits).

Full analysis mapped to that runner: https://github.com/jpolvora/agentic-code-reviewers/issues/35

### Where SDW already stands (do not redo)

- `sdw-run`: local deterministic review (Step 4/7), AC judge with `scoreMin` gate (Steps 5/6), delegated review.
- CI: `.github/workflows/agentic-code-review.yml` (opened/synchronize/reopened/ready_for_review, `score-min 5`, custom prompt `.github/agentic-code-reviewers-prompt.md`, blocks merge on unresolved threads).
- `sdw-ship-pr`: pre-PR board, run-state evidence gate, prepare-obligation discovery, closing-reference gate, `dirty-plan` surgical selection, idempotent PR reuse/amend, bounded convergence loop (default 3 rounds) with settle/preemption handling, push-before-resolve comments, opt-in settle-gated `--merge`.
- `sdw-fixer`: severity ordering, sibling sweep, memory consult, structured fixed/skipped/amendments report (deterministic catalog currently `no_debugger_statements` only).

## Candidate ideas to rank (SDW-side only)

Pre-identified during the brainstorm; the analysis step must confirm or refute effort/impact for each, and may add better ones. Effort guesses are starting hypotheses, not conclusions.

| # | Idea | Why it may be high impact | Hypothesized effort |
|---|---|---|---|
| 1 | **Read the CI review prompt/policy from the base branch, never the PR head** (`.github/workflows/agentic-code-review.yml` currently checks out head, so the PR supplies its own review prompt). Ship the pattern to consumers via `.sdw/` template + protocol note. | Security/correctness: a PR cannot weaken its own review or inject prompt text. | S |
| 2 | **Origin/kind tags in review findings** (`origin: introduced\|pre-existing`, `kind: important\|nit`) in `.github/agentic-code-reviewers-prompt.md`; ship/fixer counting treats pre-existing and nit findings as non-blocking by default. | Cuts noise and wasted fix rounds on bugs the PR did not cause. | S–M |
| 3 | **Approvals observe row**: config-driven path→seats mapping (e.g. `.github/workflows/`, `skills/*/scripts/`, config schema require a non-author human) printed on the pre-PR board as warn-only "would require…", mirroring `prePrDiscovery` modes. Enforce later, not here. | First step toward risk-based approvals without touching branch protection; routine PRs keep flowing. | M |
| 4 | **Stale-PR tending in convergence**: `gh pr update-branch` equivalent behind `updateBranch: never\|on-conflict\|when-behind`, clean-tree only, recorded in the report. | Behind/conflicted PRs currently stall until a human returns. | M |
| 5 | **Flaky-check single rerun** in the convergence loop before treating a failure as a fixer target (failed before tests ran, or passed earlier on same SHA). | Avoids "fixing" infrastructure flakes with code changes. | M |
| 6 | **Reply-only fixer outcome** for large/design review comments: post analysis comment, push nothing, resolve nothing; report as `replied` alongside fixed/skipped. | Human reviewers get an answer instead of silence; loop stops spinning on design debates. | S–M |
| 7 | **`--draft` option for `sdw-ship-pr`** PR creation (provider `createPullRequest` flag). | WIP specs can open visible-but-unmergeable PRs early. | S |
| 8 | **Secret-filename guard** in `dirty-plan`/security board row (`.env*`, `*.pem`, credential filenames) before any dirty-commit staging. | Filename scan is cheaper than content scan and catches the common accident. | S |
| 9 | **Re-request human review after a fix push** resolves threads (provider method), opt-in. | Fixes currently rely on reviewers noticing the push. | S–M |
| 10 | **Post the pre-PR board / approvals verdict as a PR comment** (single updated summary comment) so PR readers see gates, not just local logs. | Visibility for reviewers who never see ship output. | S–M |

Explicitly **not** candidates for this issue (record as deferred with rationale):

- Persistent/external watch or cloud steward service (new operating model, credentials surface).
- Enforced approval policy as a required check (needs observe data first; item 3 is the on-ramp).
- Runner-internal changes (verification pass, levels, eval corpus): tracked in agentic-code-reviewers#35.
- Anything violating product guarantees: zero runtime dependencies, Node 22 stdlib only, harness/provider agnosticism (`gh` + `az`), deterministic CLI anchors with pass/fail exit codes.

## Work plan

1. **Analyze first, in this issue (comment or linked doc):** ranked table per idea with effort (S/M/L with hour estimate), expected impact and evidence source (rounds wasted, false positives, stall cases, security exposure), files touched, dominant risk, and a verdict: apply now / defer / reject. Use the smallest verification available for each impact claim (existing tests, workflow inspection, a fixture PR if needed); no speculative rewrites.
2. **Select** the top low-effort set under these rules: effort S or small M, no new external service, no breaking config change (new keys only with schema + template + doctor sync per repo rules), each independently shippable and revertible. Recommendation expects 2–4 items; idea 1 is the presumptive first pick unless analysis refutes it.
3. **Apply** the selected subset surgically: code + tests (`npm test` green) + protocol/skill docs + `.sdw/` template/config sync in the same change. Keep each item's change reviewable separately in the PR description.
4. **Record deferrals:** every non-selected idea gets a one-line rationale in the analysis table (too big, needs runner support, low impact, conflicts with guarantees) so the decision is auditable.

## Acceptance criteria

- [ ] Analysis table posted (in this issue or the implementation PR description) ranking all candidate ideas by effort/impact with verdicts and deferral rationale for rejects.
- [ ] At least the top-ranked low-effort item (#1 unless refuted) is implemented, tested, and documented in the same change.
- [ ] `npm test` passes; `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` passes.
- [ ] Any config/template change is synced across `.sdw/config.json`, `.sdw/config.schema.json`, `.sdw/directory-structure.md`, and the owning skill protocol.
- [ ] No product-guarantee regressions: no new runtime dependencies, no harness/provider coupling, no behavior hidden behind prompts without a deterministic CLI anchor.
- [ ] Deferred items are listed with the reason and, where relevant, the external issue that unblocks them (e.g. agentic-code-reviewers#35).

## Open questions

1. Selection budget: is "S or small M, 2–4 items" the right cut, or should this issue apply exactly one change (idea 1) and stop?
2. For idea 2, should pre-existing findings be non-blocking by default in `sdw-ship-pr` counting, or only tagged and still blocking until data says otherwise?
3. Should the approvals observe row (idea 3) live in `prePrBoard` (warn) or as a separate report section to avoid board noise?


### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for Claude Ship patterns: analyze and apply low-effort, high-impact ship/review improvements.

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall analysis table posted (in this issue or the implementation PR description) ranking all candidate ideas by effort/impact with verdicts and deferral rationale for rejects.
- AC2: The system shall at least the top-ranked low-effort item (#1 unless refuted) is implemented, tested, and documented in the same change.
- AC3: The system shall `npm test` passes; `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` passes.
- AC4: The system shall any config/template change is synced across `.sdw/config.json`, `.sdw/config.schema.json`, `.sdw/directory-structure.md`, and the owning skill protocol.
- AC5: The system shall no product-guarantee regressions: no new runtime dependencies, no harness/provider coupling, no behavior hidden behind prompts without a deterministic CLI anchor.
- AC6: The system shall deferred items are listed with the reason and, where relevant, the external issue that unblocks them (e.g. agentic-code-reviewers#35).

## Notes

- Imported from github as item #156.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00115-us-156-claude-ship-patterns-analyze-and |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Deterministic command execution logs and structured console progress reports.
- Non-zero exit codes returned upon validation or verification failures.

### Negative & Failing Test Scenarios

- Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
