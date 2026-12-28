---
id: "518"
slug: 00518-us-518-feat-sdw-verify-use-merged-pr-th
title: "feat(sdw-verify): Use merged PR threads and comments as context to adjudicate verification findings"
source: github
sourceIssue: 518
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/518
priority: mid
type: feature
status: implemented
specDate: 2026-12-28
---
# feat(sdw-verify): Use merged PR threads and comments as context to adjudicate verification findings

**Goal:** When SCM is configured and authenticated, `sdw-verify` shall locate the merged pull request that delivered the specification under verification, read its threads and comments as read-only evidence, and cross-check candidate findings against that discussion before proposing any new issue or local specification.

**Why:** `sdw-verify` currently inspects only the specification and current branch. A finding that looks new may already have been fixed in the merged PR, explicitly accepted as an intentional maintainer decision (for example PR #514's config guardrail change), or linked to an existing issue. Without reading PR threads and comments, verification re-reports settled points, as happened when watch-verify filed #517 for a change PR #514's thread already marked intentional.

**User-visible change:** Verification reports include the matched PR and a per-finding disposition (`still-open`, `resolved-in-pr`, `intentional-decision`, `duplicate`, `inconclusive`); only `still-open` findings are offered as new follow-up issues or specifications.

**Scope:**
- Resolve the merged PR for the specification when `scmProvider` is enabled and authenticated, using spec frontmatter (`sourceIssue`/`sourceRepo`) first and spec slug or path as fallback.
- Fetch PR description, review threads, review comments, reviews, changed files, and commits read-only.
- Cross-check candidate findings against that context and classify each before follow-up routing.
- Persist PR context summary and per-finding dispositions in the report and verification history, degrading gracefully when SCM is unavailable.

**Out of scope:**
- Changing probe methodology, approval gate, or read-only constraints of `sdw-verify`.
- Automatic issue or specification creation (explicit per-finding choice remains).
- Modifying `sdw-watch-verify` or `sdw-batch` behavior.
- Adding GitHub or Azure DevOps credentials or starting interactive login.

**Human-owned decisions:**
- Maintainer decisions recorded in PR threads suppress duplicate findings unless the finding proves a new acceptance-criterion violation not covered by that decision.
- SCM disabled, unavailable, or unauthenticated never blocks verification; it records a skip reason and continues.

## Implementation Plan

### Prior Work Sweep
- `skills/sdw-verify/SKILL.md` steps 1-9 cover specification input, history duplicate check, read-only inspection, adversarial plan, approval, probes, report, follow-up routing, and history append; no SCM or PR lookup exists.
- `skills/sdw-verify/references/verify_protocol.md` defines the read-only inspection, duplicate-verification stop, report sections, and explicit follow-up rules; `scripts/verify_history.cjs` is the only deterministic helper and writes only under `verifyDir`.
- `skills/sdw-spec/references/scm_contract.md` defines provider resolution (`github`, `azure-devops`, `none`) and refusal behavior; `.sdw/config.json` carries `scmProvider`.
- Existing `sdw-verify` coverage lives in `tests/sdw_config.test.cjs` (history helper) and `tests/sdw_spec_priority.test.cjs` (skill protocol sections).

### Files & Symbols
- `skills/sdw-verify/SKILL.md`: insert the merged-PR context step between the history check and adversarial plan, and add the finding cross-check before follow-up routing.
- `skills/sdw-verify/references/verify_protocol.md`: add sections for merged PR resolution, thread/comment gathering, finding disposition classes, degradation paths, and report/history fields.
- `skills/sdw-verify/scripts/verify_history.cjs`: accept and validate optional `prContext` and `findingDispositions` fields while keeping legacy entries valid.
- `tests/sdw_config.test.cjs` and `tests/sdw_spec_priority.test.cjs`: durable coverage for history schema compatibility and skill/protocol text contracts.
- `skills/sdw-verify/evals/evals.json`: update eval expectations for SCM context behavior.
- `docs/index.html`: regenerate with `node scripts/build-site.cjs` after skill text changes.

### Steps
1. **Add merged-PR resolution contract.**
   Use the configured `scmProvider`; when enabled and authenticated, match by spec frontmatter `sourceIssue`/`sourceRepo` closing reference, then fall back to searching merged PRs by spec slug or filename. Record matched PR metadata or an explicit not-found/unavailable reason before probes.
   - Done when: protocol and tests cover GitHub match, fallback match, no match, and SCM-disabled/unavailable paths.

2. **Gather PR discussion context read-only.**
   Fetch PR body, review threads, review comments, reviews, changed files, and commits through the SCM CLI (`gh` or `az`), keep the data in memory/report/history only, and record fetch errors as unverified context.
   - Done when: the report renders PR URL, merge SHA, reviewed thread/comment counts, and any fetch errors.

3. **Cross-check candidate findings.**
   Before follow-up routing, classify each confirmed candidate as `still-open`, `resolved-in-pr`, `intentional-decision`, `duplicate`, or `inconclusive` with thread/comment/commit/issue evidence, and suppress non-still-open candidates from new follow-up suggestions.
   - Done when: the report lists every candidate with disposition and evidence reference, and follow-up routing offers only still-open findings.

4. **Persist context and validate non-regression.**
   Extend `verify_history.cjs` entry validation with optional PR context and findings dispositions (legacy entries remain valid), update evals and the docs site island, and run the validation commands.
   - Done when: history append/lookup tests pass, legacy entry validation passes, `sdw_rules.cjs doctor` exits `0`, and `npm test` exits `0`.

### Acceptance Criteria (EARS)
- AC1: When `sdw-verify` runs for a specification and the configured SCM provider is enabled and authenticated, the system shall locate the merged pull request that delivered the specification by `sourceIssue`/`sourceRepo` first and by spec slug or path as fallback, recording the PR number/URL or an explicit not-found reason before probes.
- AC2: Where a matching merged PR is found, the system shall read its description, review threads, review comments, reviews, changed files, and commits as read-only context.
- AC3: When a verification candidate finding is produced, the system shall cross-check it against the merged PR context and classify it as `still-open`, `resolved-in-pr`, `intentional-decision`, `duplicate`, or `inconclusive` with a thread, comment, commit, or issue reference.
- AC4: When a candidate finding is classified `resolved-in-pr`, `intentional-decision`, or `duplicate`, the system shall omit it from new follow-up issue or specification suggestions and state the suppressing evidence in the report.
- AC5: When `scmProvider` is `none`, unsupported, missing its CLI, or unauthenticated, the system shall skip PR context lookup with a recorded reason and continue verification without starting a login flow.
- AC6: If PR lookup or thread retrieval fails or times out, then the system shall record the failure as an unverified context item and continue verification without blocking.
- AC7: The system shall record the merged PR context and each finding disposition in the verification report and appended history entry while leaving the repository working tree, specification, and git history unchanged.
- AC8: When a PR thread claims a finding was fixed but a fresh probe still reproduces it on the verified branch, the system shall keep it `still-open` and cite both the thread claim and the reproducing probe evidence.
- AC9: The system shall not create any issue or specification automatically; the existing explicit per-finding user choice remains the only trigger.

## Invariants & Edge Cases
- INV1: The only write remains the append under `verifyDir`; PR lookups and comment reads are read-only. (AC2, AC7)
- INV2: Legacy verification history entries without PR context remain valid and readable. (AC7)
- INV3: SCM provider resolution uses the configured provider contract and never hardcodes GitHub for Azure DevOps consumers. (AC1, AC5)
- INV4: Intentional maintainer decisions must be evidence-cited; an uncited or ambiguous decision does not suppress a finding. (AC3, AC4)
- INV5: Existing approval gate and probe isolation remain unchanged. (AC9)
- INV6: Missing or errored PR context never converts into a pass or failure of acceptance criteria. (AC6)
- INV7: **Producers & ordering keys:** the SCM provider contract is the sole producer of PR metadata, threads, and comments; PR lookup checks `sourceIssue`/`sourceRepo` closing references before slug/path fallback and records threads/comments in chronological order. (AC1, AC2)
- INV8: **Multi-attempt / failure-after-success sequences:** repeated or retried PR context fetches never overwrite an earlier recorded probe outcome or convert a previously verified `still-open` finding with reproducing probe evidence into `resolved-in-pr` after a transient fetch failure. (AC6, AC8)

### Negative scenarios
- NS1: SCM enabled, merged PR found, and a thread contains a maintainer reply marking the candidate change intentional, so the finding is classified `intentional-decision`, omitted from follow-up suggestions, and the report cites the thread comment URL. (AC3, AC4)
- NS2: A local-only specification or unmerged branch has no merged PR, so verification continues and the report records `no merged PR found`. (AC1)
- NS3: `scmProvider: none` or an unauthenticated `gh` CLI, so verification proceeds with a recorded skip reason and no login prompt. (AC5)
- NS4: A PR API call fails or times out, so the context is recorded as an unverified item and verification proceeds to probes. (AC6)
- NS5: A PR thread says fixed in commit X, but a probe reproduces the failure on the verified HEAD, so the finding remains `still-open` with both evidence references. (AC8)
- NS6: A PR body references existing issue #N for the same defect, so the finding is classified `duplicate` and no new issue is offered. (AC4)
- NS7: PR lookup returns a PR without a closing reference, so fallback slug/path matching still finds it or records an explicit no-match. (AC1)

### Validation commands
- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node skills/sdw-rules/scripts/sdw_rules.cjs audit-skills`
- `node scripts/build-site.cjs`
- `node --test tests/sdw_config.test.cjs tests/sdw_spec_priority.test.cjs tests/sdw_evals.test.cjs tests/sdw_site.test.cjs`
- `npm test`

## Memory Reconciliation
- **Consulted:** PR #514 (`00510`) review threads and `sdw-verify` protocol (`skills/sdw-verify/references/verify_protocol.md`).
- **Fixed by this spec:** Adds read-only merged PR thread/comment context and per-finding dispositions to `sdw-verify`.
- **Not fixed:** Automatic issue/spec creation remains disabled; `sdw-watch-verify` and `sdw-batch` stay unchanged.
