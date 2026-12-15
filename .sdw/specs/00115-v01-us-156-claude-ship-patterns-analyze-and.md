---
id: "156"
slug: 00115-v01-us-156-claude-ship-patterns-analyze-and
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

## Part 1 — For humans

Goal: Borrow the useful ideas behind Claude Ship for SDW's own ship and review flow. First rank every candidate improvement by effort against expected benefit, then apply only the small, high-benefit subset in this issue and record why the rest wait.

Why: Claude Ship shows patterns SDW partly has already (a review agent, ship-time tending of a pull request, approval policy) and partly lacks. Some missing pieces are cheap and clearly worth having, such as making sure a pull request cannot supply the very prompt that reviews it. Others are large operating-model changes. Ranking first keeps this issue honest: each adopted change earns its place on evidence, and each deferred change carries a written reason instead of disappearing.

User-visible change: Readers of a future pull request see review findings that say whether a problem was introduced by that pull request or already existed, and whether it matters or is a nit. Ship output gains any small selected safeguards (for example secret-filename warnings or a visible board summary on the pull request), while routine pull requests keep flowing through the same `sdw-ship-pr` convergence loop as today.

Scope: The analysis of the ten candidate ideas listed in Area 2, the selection of a low-effort subset (small effort, expected two to four items, with idea 1, reading the review prompt from the base branch, as the presumptive first pick unless the analysis refutes it), and the surgical application of that subset with tests and documentation in the same change. SDW-side consumption points are in scope: the CI review workflow and prompt, `sdw-ship-pr`, and `sdw-fixer`.

Out of scope: Work belonging to the external review runner (tracked in agentic-code-reviewers#35), a hosted always-on tending service, and mandatory sign-off gates stay outside this specification.

Human-owned decisions: The maintainer owns the three open questions carried into Area 2: the selection budget (small-effort set of two to four items, or exactly one change), whether pre-existing findings should be non-blocking by default or only tagged, and whether an approvals observe row belongs on the pre-PR board or in a separate report section. Until answered, the chosen defaults pinned in Area 2 apply and are open to correction.

## Part 2 — For the implementing agent

### Steps

1. Analyze every candidate before changing code.
   - Produce the ranked analysis table described under Description (effort S/M/L with an hour estimate, expected impact and its evidence source, files touched, dominant risk, verdict apply now / defer / reject) for each of the ten candidate ideas, in this issue or the implementation pull request description.
   - Verify each impact claim with the smallest available check (existing tests, workflow inspection, or a fixture pull request); do not rewrite speculatively.
   Done when: a ranked table covering all ten ideas exists, each with a verdict and, for rejects and deferrals, a one-line rationale.

2. Select the low-effort subset under the pinned rules.
   - Admit only items of effort S or small M, with no new external service and no breaking configuration change (new keys only with schema, template, and doctor sync, per the Assumptions table).
   - Keep every selected item independently shippable and revertible in the pull request description; expect two to four items, with idea 1 (base-branch review prompt) as the presumptive first pick unless the analysis refutes it.
   - Do not select runner-internal changes, a persistent steward service, or enforced required-check approvals.
   Done when: the selected subset is named in the analysis table and each non-selected idea carries its deferral reason and, where relevant, the external issue that unblocks it.

3. Apply the selected subset surgically, item by item.
   - Exact surfaces by idea: idea 1 touches `.github/workflows/agentic-code-review.yml`, `.github/agentic-code-reviewers-prompt.md`, the `.sdw/` consumer template, and the owning protocol note in `skills/sdw-ship-pr/references/ship_protocol.md`; idea 2 touches `.github/agentic-code-reviewers-prompt.md` plus finding counting in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` and `skills/sdw-fixer/references/fixer_protocol.md`; idea 3 touches the `prePrBoard` / `prePrDiscovery` paths in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (`boardRow()`, warn-only); idea 4 touches the bounded convergence loop in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`; idea 5 touches the same convergence loop's check handling; idea 6 touches `skills/sdw-fixer/scripts/sdw_fixer.cjs` outcomes (`replied` beside fixed/skipped); idea 7 touches `provider.createPullRequest()` in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`; idea 8 touches the `dirty-plan` / security board row in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`; idea 9 touches the provider method used after a fix push in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`; idea 10 touches the single updated summary comment posted by `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`.
   - Ship code, tests, protocol or skill documentation, and `.sdw/` template or configuration synchronization in the same change per item; keep each item reviewable separately in the pull request description.
   Done when: at least the top-ranked low-effort item (idea 1 unless refuted) is implemented, tested, and documented, and every other selected item is likewise complete or recorded as deferred.

4. Synchronize configuration and templates for any selected item that adds keys.
   - Update `.sdw/config.json`, `.sdw/config.schema.json`, `.sdw/directory-structure.md`, and the owning skill protocol together; a configuration change without that sync is incomplete.
   Done when: `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` passes and no selected item leaves a schema, template, or protocol counterpart stale.

5. Record deferrals and close the audit trail.
   - List every deferred or rejected idea with its reason (too big, needs runner support, low impact, or conflicts with a product guarantee) and, where relevant, the external issue that unblocks it, for example agentic-code-reviewers#35.
   - Keep the analysis table in the issue or implementation pull request description so the selection remains auditable after delivery.
   Done when: the delivered change or its pull request description lists all deferred items with reasons and unblocking issues.

Exact files and symbols: `.github/workflows/agentic-code-review.yml` (checkout ref, `--score-min 5`, `--custom-prompt .github/agentic-code-reviewers-prompt.md`), `.github/agentic-code-reviewers-prompt.md`, `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (`prePrBoard`, `prePrDiscovery`, `boardRow()`, `provider.createPullRequest()`), `skills/sdw-ship-pr/references/ship_protocol.md`, `skills/sdw-fixer/scripts/sdw_fixer.cjs`, `skills/sdw-fixer/references/fixer_protocol.md`, `.sdw/config.json`, `.sdw/config.schema.json`, `.sdw/directory-structure.md`.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00115-v01-us-156-claude-ship-patterns-analyze-and.md`
- `npm test`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`

## Description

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

### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for Claude Ship patterns: analyze and apply low-effort, high-impact ship/review improvements. Rank before selecting, select before applying, and defer with a recorded rationale rather than implementing speculatively.

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation: the Claude Ship product description and the runner-side analysis at jpolvora/agentic-code-reviewers#35; SDW's existing surfaces named under "Where SDW already stands" (`sdw-run` review and AC judge, `.github/workflows/agentic-code-review.yml` with `.github/agentic-code-reviewers-prompt.md`, `sdw-ship-pr` board and convergence loop, `sdw-fixer` outcomes); and the memory consult outcome recorded under Memory Reconciliation.

## Acceptance Criteria

- AC1: When the analysis step completes, the system shall post a ranked table covering every candidate idea with effort, impact and evidence source, files touched, dominant risk, verdict, and deferral rationale for rejects.
- AC2: When the low-effort subset is selected, the system shall implement, test, and document at least the top-ranked item (idea 1 unless refuted) in the same change.
- AC3: The system shall pass `npm test` and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` for the delivered change.
- AC4: When any configuration or template key changes, the system shall sync `.sdw/config.json`, `.sdw/config.schema.json`, `.sdw/directory-structure.md`, and the owning skill protocol in the same change.
- AC5: The system shall introduce no new runtime dependency, no harness or provider coupling, and no prompt-only behavior without a deterministic CLI anchor.
- AC6: When an idea is not selected, the system shall record it as deferred with its reason and, where relevant, the external issue that unblocks it (for example agentic-code-reviewers#35).

## Invariants & Edge Cases

- Producers: the analysis table (in this issue or the implementation pull request description) produces effort, impact, and verdict per idea; selected items produce code, tests, and protocol or template updates in `skills/sdw-ship-pr/`, `skills/sdw-fixer/`, `.github/workflows/agentic-code-review.yml`, `.github/agentic-code-reviewers-prompt.md`, and `.sdw/`; deferral rows produce the auditable record of non-selected ideas.
- Consumers: reviewers reading the CI review prompt and findings tags, `sdw-ship-pr` convergence and board counting, `sdw-fixer` outcome reporting, maintainers deciding the open questions, and consumers receiving the shipped `.sdw/` template pattern consume these outputs.
- Ordering keys: analysis precedes selection, selection precedes application, and deferral recording follows selection; within the analysis each idea is ranked by effort against impact before any verdict is assigned, so no item is applied before its evidence exists.
- Legacy data: existing pull requests, workflows, and `.sdw/` consumer templates written before the selected subset keep working; a base-branch prompt change must not break review of pull requests opened before it lands, and any new configuration key defaults to today's behavior when absent.
- Multi-attempt and failure-after-success sequences: re-running the analysis or convergence on the same SHA is idempotent in its verdicts (a flaky check rerun, idea 5 evaluation, reports the rerun instead of a fixer target); an item applied and later reverted leaves its deferral row and rationale intact so the decision stays auditable.

## Notes

- Imported from github as item #156; rewritten into dual-layer format (Area 1 plain prose, Area 2 executor brief) with every legacy requirement and all six acceptance criteria preserved and single-sourced in Area 2. The original single-layer file stays untouched.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Runner-internal changes (verification pass, review levels, eval corpus) | Tracked in jpolvora/agentic-code-reviewers#35; this spec covers SDW-side consumption only |
| Persistent or external watch / cloud steward service | New operating model and credentials surface, not a low-effort change |
| Enforced approval policy as a required check | Needs observe-mode data first; the approvals observe row (idea 3) is the on-ramp |
| Anything violating product guarantees | Zero runtime dependencies, Node 22 stdlib only, harness/provider agnosticism, deterministic CLI anchors are non-negotiable |
| Unrelated architecture refactoring | Scope is strictly bounded to ranking the candidates and applying the selected low-effort subset |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |
| Selection budget (open question 1) | Apply the S or small-M subset, expected two to four items, with idea 1 as presumptive first pick unless analysis refutes it | Matches the work plan's independently shippable and revertible rule; the maintainer may narrow this to exactly one change | n |
| Pre-existing findings counting (open question 2) | Tag origin and kind in findings and treat pre-existing and nit findings as non-blocking by default in ship/fixer counting | Idea 2's stated benefit is cutting wasted fix rounds; revisit once delivery data exists | n |
| Approvals observe row placement (open question 3) | Print the warn-only approvals verdict as a `prePrBoard` row, mirroring `prePrDiscovery` warn mode | Keeps the verdict beside the other pre-PR gates reviewers already read, without blocking routine pull requests | n |
| Configuration changes | New keys only with `.sdw/config.json`, `.sdw/config.schema.json`, `.sdw/directory-structure.md`, and owning protocol synchronized in the same change | Repository rule for config keys; prevents a key existing in one surface only | n |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Directory layout | Target workspace directories exist and are writable | File system check |
| Ranked analysis | Every candidate idea carries effort, impact evidence, files, risk, and a verdict before selection | Analysis table present in the issue or implementation pull request description |
| Baseline gates | Test suite and doctor green before the selected subset lands | `npm test` and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` |

## Validation & Observation Notes

### Telemetry & Observable Signals

- The ranked analysis table is observable in this issue or the implementation pull request description, with a verdict and deferral rationale per idea.
- The selected subset is observable as separate, revertible items in the pull request description, each with tests green under `npm test`.
- CI review runs on `.github/workflows/agentic-code-review.yml` show whether the review prompt was read from the base branch, and findings carry origin and kind tags when idea 2 is selected.

### Negative & Failing Test Scenarios

- Negative scenario: a pull request modifies `.github/agentic-code-reviewers-prompt.md` on its head branch. Expect the review run to use the base-branch prompt, so the pull request cannot weaken its own review or inject prompt text.
- Negative scenario: a candidate idea has no impact evidence (no wasted rounds, false positives, stall cases, or security exposure). Expect a defer or reject verdict with rationale, not speculative implementation.
- Negative scenario: a selected item adds a configuration key without updating `.sdw/config.json`, `.sdw/config.schema.json`, `.sdw/directory-structure.md`, and the owning protocol together. Expect `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` or authoring validation to fail.
- Negative scenario: a selected item adds a runtime dependency, couples behavior to one harness or provider, or hides behavior in a prompt with no deterministic CLI anchor. Expect rejection under AC5 regardless of its ranking.
- Negative scenario: a dirty tree contains a secret filename (for example `.env` or a `.pem` file) and idea 8 is selected. Expect the guard to stop staging before any dirty-commit selection includes it.

## Memory Reconciliation

- Consulted: 2026-12-15 (`node skills/sdw-memory/scripts/sdw_memory.cjs query "00115 claude ship patterns dual-layer rewrite" --backend auto`, pinned Node v22.23.5, `NODE_TEST_CONTEXT` unset) returned 5 hints: 1 trap (`ship-pr-needs-gh-json-checks`, sdw-ship-pr review polling needs gh >= 2.60), 2 constitution hints (`area-general.md`), 2 generic history hints (00108 and 00089 fix-round prompts), plus `memory-files:consult-skipped` and `spec-memo:0 hints`. None names a Claude Ship pattern trap for this specification.
- Fixed by this spec: n/a because this revision only rewrites the specification into dual-layer format; it retires no consulted trap. The `ship-pr-needs-gh-json-checks` trap stays relevant to whichever selected ship item next touches review polling.
- Not fixed: the consulted trap and history hints remain accurate on their own surfaces and are not retired here; the constitution `area-general.md` current-state text is updated through normal delivery, not by this authoring pass.
