---
id: "188"
slug: 00127-us-188-analysis-sdw-run-token-load-per
title: "Analysis: sdw-run token load per dispatch and safe line-count reduction (v0.11.0 baseline)"
source: github
sourceIssue: 188
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/188
type: feature
status: implemented
specDate: 2026-12-13
---
# Specification — Analysis: sdw-run token load per dispatch and safe line-count reduction (v0.11.0 baseline)

## Description

Externalize the `sdw-run` dispatch prompt texts from the builder scripts into in-skill template files under `skills/sdw-run/templates/`, loaded by the scripts at render time (candidate F), and move the split-judge subsection of `orchestrator_protocol.md` into an on-demand reference linked by a short stub (candidate A). Rendered prompts must remain byte-identical for identical inputs, so candidate F is a pure text-location refactor: no behavior, contract, or configuration change. The token and line-count analysis that motivates and bounds this refactor is recorded in the Context section (imported from issue #188). Executing agents implement F and A only; B–E remain recorded analysis outcomes.

## Context

After v0.11.0, `skills/` + `scripts/` grew by +4,105 net lines (34,715 → 38,820). This issue is an **analysis backlog item**: measure where tokens are actually loaded per `sdw-run` dispatch, decide whether reducing line count is worthwhile, and identify safe reductions that preserve functionality. **No implementation is authorized by this issue.** If the analysis recommends a change, it goes through `sdw-spec` as its own specification (authoring/registration does not trigger `sdw-run`).

### Implementation decision (maintainer order, 2026-12-13)

The maintainer ordered implementation of candidate F (in-skill prompt template files, loaded on demand at render time) following the template-location analysis in this document, with exhaustive tests after the refactor. Grilling rounds on 2026-12-13 settled the scope as **F plus A**: candidate F (in-skill template files, section fragments, byte-identical rendering, fail-closed loader, committed hash regression test) and candidate A (split-judge protocol subsection moved to `references/split_judge_protocol.md` behind a stub in `orchestrator_protocol.md`). Candidates B–E remain analysis outcomes recorded here, not deliverables of this specification. The net-line-count gate from the issue is dropped by maintainer decision: byte-identical rendering and green exhaustive tests are the gates, and the measured net line delta is reported. Execution is direct implementation by the host agent in the working tree, left uncommitted for maintainer review: no commit, push, pull request, ship, or merge is part of this specification.

### Key distinction (premise)

Script lines are not tokens per call. The Node scripts in `skills/sdw-run/scripts/` execute locally and deterministically; they never enter an LLM context except:

1. the prompt text they render (`renderTaskPrompt`, `buildJudgePrompt`, `buildReviewerPrompt`, `buildFixerPrompt`),
2. the skill documents a worker/judge/reviewer is instructed to load, and
3. the target files a worker chooses to read while implementing (for dogfood specs against `sdw_run.cjs` itself, that can be large, but workers normally grep instead of reading 5,451 lines).

So a generic "cut N lines" target would mostly cut maintenance/review cost, not per-call token cost. Token savings must be measured at the rendered-prompt and loaded-document level.

## Baseline measurements (v0.11.0, HEAD)

Estimator: `bytes / 4` (cross-checked with `words × 1.33`; treat all token figures as ±20%).

### Per implementation call (Step 4 worker, `renderTaskPrompt`)

Sampled from 130 real rendered prompts under `.sdw/state/**/task-*.prompt.md` plus the files the prompt instructs the worker to load:

| Load layer | Est. tokens |
|---|---|
| Rendered task prompt: min / median / p90 / max | 1,438 / 1,993 / 2,457 / 3,098 |
| `skills/sdw-rules/SKILL.md` (prompt: "Load and follow the shared `sdw-rules` skill") | ~1,641 |
| `references/interaction_modes.md` (mandatory when situation matches) | ~2,138 |
| `references/product_guarantees.md` (when changing skills/tooling, i.e. most dogfood tasks) | ~1,158 |
| **SDW-mandated total per implementation call** | **~3,600 (prompt + SKILL) to ~6,900 (with both references)** |

Excluded (variable, not in the brief): target files read/grepped during work, the full spec file (assigned criteria are inlined verbatim), and harness overhead such as repo `AGENTS.md` (~5,614 tok here), which SDW does not control.

Median prompt section breakdown (est. tokens): Evidence Schema 335, Scope Fence 164, Invariant Sweep 160, Task Context 143, Dependency Context 143, Prohibited Actions 138, Implementation Rules 136, Test Discipline 125, Worker Environment Determinism 121, Report Contract 114. In the largest sampled prompt, variable content dominates: Architectural Guidance (`contextPrompt` from the DAG planner) 778 and Assigned Acceptance Criteria 692.

For comparison, other dispatch types are far heavier per call, but diff/context-dominated rather than boilerplate-dominated:

| Dispatch | Median est. tokens | Notes |
|---|---|---|
| Step 4 implementation/test worker | ~2,000 (prompt only) | Fenced brief, no transcript, no diff |
| Step 5 judge (primary) | ~15,326 | Median diff artifact ~14,176 tok of it; boilerplate ≈1,000 tok |
| Step 5 supplementary judge | ~927 tok fixed boilerplate measured with a tiny criteria set (3,709 bytes) | Restates verdict contract + criticity rubric + qualitative instructions by design (fresh context) |
| Step 7 reviewer | ~24,162 | Inlines repo instructions, traps, criteria, touched files, and diff |

### Script sizes at v0.11.0 (`skills/sdw-run/scripts/`)

| File | Lines |
|---|---|
| `sdw_run.cjs` | 5,451 (of which `cmdRun` spans ~2,267 lines, 69 top-level functions in file) |
| `score_evaluator.cjs` | 1,810 (grew +1,151 net in v0.11.0 for split-judge, spec 00119) |
| `sandbox.cjs` | 1,497 (`promoteSandbox` alone spans ~481 lines) |
| `implementation_runner.cjs` | 747 at tag (working tree had unowned edits during this analysis; not counted) |
| `review_evaluator.cjs` | 669 |
| `fault_injection.cjs` | 527 (new in v0.11.0, standalone-first by spec 00116 decision) |
| Remaining 9 files | 18–507 each |

### Document token density hidden by line budgets

| File | Lines | Est. tokens | Mega-lines (>400 chars) |
|---|---|---|---|
| `skills/sdw-run/SKILL.md` | 110 (within ~120 budget) | ~4,513 | 12 (longest 1,509 chars) |
| `skills/sdw-run/references/orchestrator_protocol.md` | 373 | ~16,144 | 39 (longest 2,357 chars) |
| Split-judge subsection of the protocol (lines 233–245) | 13 | ~2,956 | most of them |

## Hypotheses tested in this analysis

1. **"Cutting script lines reduces per-call tokens" — rejected for Step 4.** The implementation brief is already lean (median ~2,000 tok). Removing 1,000 lines from `sdw_run.cjs` saves zero tokens per implementation call; it only reduces review/maintenance surface.
2. **"Prompt boilerplate can be trimmed" — bounded truth.** Worker-environment text is already deduplicated (`worker_environment.cjs`, spec 00122). Remaining fixed sections (Evidence Schema prose, Scope Fence, Invariant Sweep, rules summary, Report Contract) are mostly contract-bearing: test suites pin prompt content (`tests/sdw_run_dispatch.test.cjs`, `sdw_run_evidence_schema.test.cjs`, `sdw_invariants_brief_quality.test.cjs`, `sdw_worker_environment.test.cjs`, `sdw_fresh_context_judge.test.cjs`, `sdw_split_judge_truncated_diff.test.cjs`, and others), and evidence quality depends on it. Savings are real but small per call, and each trim needs a deliberate prompt-diff review.
3. **"Judge/reviewer prompts are the token problem" — true, but diff-dominated.** Median judge prompt is ~94% diff. The only large token lever there is the 120,000-byte diff cap and subset carving (already implemented, spec 00119), not boilerplate. Supplementary-judge restatement of contract/rubric (~927 tok fixed) is intentional fresh-context self-containment.
4. **"Extracting `cmdRun` reduces lines" — likely false.** Splitting the ~2,267-line `cmdRun` into per-step modules (mirroring existing `score_evaluator`/`review_evaluator`/`implementation_runner` modules) improves navigability and test isolation, but module boundaries usually add lines. It only yields net reduction if the per-step scaffolding audit (e.g. 64 `updateStepState` call sites and ~148 `sandbox` mentions in `sdw_run.cjs`) proves substantial duplicated scaffolding. That duplication rate is currently unmeasured.
5. **"Dead/legacy code is a large savings pool" — unknown.** Word markers (`legacy`/`fallback`/`deprecated`) are modest (18 hits in `sdw_run.cjs`, many are live fallback logic, not dead compat). `fault_injection.cjs` is standalone-first by recorded decision, not dead code. Savings require an unused-export/coverage audit before any number is claimed. Note the phase policy allows breaking changes, but persisted run state in consumer repos still constrains removal of state-field handling.
6. **"Cross-skill requires repeated inline are waste" — negligible.** `sdw_run.cjs` requires sibling skills inline ~9 times (`sdw_config.cjs`, `llm_config.cjs`, etc.), apparently to avoid load cycles. Hoisting saves single-digit lines at cycle risk. Not worth it alone.

## Candidate reductions (ranked by expected value/risk)

| # | Candidate | Est. lines saved | Est. tokens/call saved | Risk |
|---|---|---|---|---|
| A | Split the split-judge protocol subsection (protocol lines 233–245, ~2,956 tok) into an on-demand reference linked from `orchestrator_protocol.md`/SKILL, loaded only when `diffTruncated: true` | ~0 (moves lines) | ~3,000 host tokens in non-truncated runs, only when the host reads the full protocol | Low; docs-only, link must stay discoverable |
| B | Generalize the `worker_environment.cjs` precedent into a shared prompt-blocks module for the rules summary, evidence/report contract prose shared by implementation/judge/reviewer/fixer builders | ~100–250 (to validate) | ~0–300 per implementation call; ~500–1,000 per supplementary judge call if text is also shortened | Low–medium; prompt snapshot tests must be updated deliberately |
| C | Internal dedup in `score_evaluator.cjs` hunk parsing/carving shared by `carveSubsetDiff`, `mergeSplitVerdicts` provenance guard, and `collectDiff` | ~150–350 (to validate) | 0 (execution-time code) | High; spec 00119 behavior pinned by `sdw_split_judge_truncated_diff` tests |
| D | Extract `cmdRun` per-step handlers into modules, only paired with a measured scaffolding dedup | Unknown; possibly negative (net lines up) | 0 | Medium; resume/status/dispatch state interactions are regression-prone |
| E | Dead-code removal from an unused-export/coverage audit | Unknown until audited | 0 | Medium; consumer run-state compatibility check required |
| F | Move prompt texts to in-skill `templates/*.md` files loaded by the scripts at render time (per role); rendered output must stay byte-identical | ~0 to −80 net, to validate by prototype (text lines move from `.cjs` to `.md`; loader/substitution code is added) | 0 if rendered output is identical | Low–medium; gated on byte-identical equivalence proof (see subsection below) |

### Prompt template location: outside `sdw-run`, loaded on demand? (added 2026-12-13)

Three placements considered:

1. **Consumer-external templates** (e.g. `.sdw/templates/`, script reads an override with bundled fallback): **rejected**. Token gain is zero (the rendered prompt is unchanged), customization demand is unproven, and the cost is real: new config surface plus override precedence, fail-closed placeholder validation, and version-skew handling (a consumer template written for an older skill version against newer placeholder contracts), plus a support matrix for broken consumer-edited prompts. Prompt wording is tuned to the evidence and judge contracts and pinned by tests; silent consumer edits would surface only as evidence/judge failures at run time.
2. **In-skill template files** (`skills/sdw-run/templates/*.md`, scripts read them at render time, per role/section): **can do this; candidate F above**. Feasibility today: `sdw_rules.cjs doctor` checks only `SKILL.md` budget/banner/`sdw-rules` reference, and `scripts/verify_skills.cjs` requires `references/` + `scripts/` to exist while tolerating extra directories. Precedents: `evals/evals.json` in every skill, and `skills/sdw-config/references/config.schema.json` as a machine-read data file inside a skill. Whole-skill-directory install topologies (project-local vendoring, global hybrid) carry such files. Gain is **reviewability only**: prompt text diffed and edited as Markdown, separated from logic. It is **not** a token gain: script-side on-demand loading does not change what enters the worker's context if the rendered output is identical, and the current builders already emit only role-relevant sections. Prompt-building code is roughly 700 lines across the builders (`implementation_runner.cjs` prompt assembly, `buildJudgePrompt` ~112-line span, `buildSupplementaryJudgePrompt` ~113-line span, reviewer/fixer prompts in `review_evaluator.cjs`); moving text to `.md` keeps the text lines, removes concat/escape scaffolding, and adds loader/placeholder code, hence the ~0 to −80 net estimate that a prototype must validate.
3. **LLM-side deferred loading** (the brief points at template files/sections and the worker fetches them as needed): the only placement with a token saving, deferring e.g. Evidence Schema + Report Contract (~450 tok of the ~2,000 tok median implementation prompt, ~23%) until the worker finishes. **Rejected for judge prompts** (fresh-context self-containment is an explicit protocol requirement, `orchestrator_protocol.md` split-judge section) and **not recommended for implementation prompts without an experiment**: it adds a tool round-trip and a skip risk on scope fence/prohibitions, against the recorded design that Step 4 dispatch is a complete brief instead of a transcript. Revisit only if the measurement infrastructure above produces abandonment/evidence-failure data that justifies an A/B test.

Placement detail for shared blocks (candidate B): a shared prompt-blocks home could be `sdw-run/scripts/` (generalizing `worker_environment.cjs`, cleaner for formatting blocks) or `sdw-rules/scripts/` (only for the canonical rules-summary block; cross-skill `require` precedent exists toward `sdw-config`, `sdw-spec`, `sdw-memory`, `sdw-code-review`, and `sdw-security-checks`).

## Recommendation

1. Do **not** set a blanket line-reduction target for `sdw-run` scripts. The binding constraints are per-call rendered prompt size and loaded-document tokens, already partly instrumented (`promptBytes` in dispatch envelopes).
2. The worthwhile first step is **measurement infrastructure**: a small deterministic report (script or documented procedure) that, from `.sdw/state` artifacts, prints per-dispatch-type prompt bytes/tokens (implementation, judge primary/supplementary, reviewer, fixer), so future changes can be A/B compared instead of guessed.
3. Candidates A and B are the only ones with a favorable token/risk profile today; F is token-neutral and proceeds only behind the byte-identical equivalence gate. C–E should not start without the audit numbers above.
4. If the analysis concludes "do nothing", that is a valid outcome: record the baseline and close with the rationale.

## Acceptance criteria for the analysis (this issue)

- [ ] Baseline table reproduced with a documented, rerunnable method (estimator stated, sample source named), covering at least implementation, judge (primary + supplementary), reviewer, and fixer dispatches.
- [ ] Each candidate A–F above gets a measured savings estimate (lines and/or tokens per call) or an explicit "not measurable / not worth it" verdict with evidence.
- [ ] Candidate F gated by prototype or desk check: rendered prompts byte-identical to the current builders for fixture inputs (implementation, test-author, refine, judge primary, supplementary judge, reviewer, fixer); measured net line delta including loader/substitution code; `verify_skills` and `sdw-rules doctor` pass with `templates/` present. Proceed only if net lines do not increase and the reviewability gain is judged worth the churn.
- [ ] Consumer-external template placement verdict recorded with demand evidence, or closed as rejected (expected outcome per the analysis above).
- [ ] Duplicated-scaffolding rate inside `cmdRun` measured (for candidate D) before any extraction is proposed.
- [ ] Unused-export/coverage audit run before any dead-code claim (candidate E).
- [ ] Final go/no-go recommendation per candidate, including "close as do-nothing" as an explicit option.
- [ ] If implementation is recommended, a follow-up specification is authored via `sdw-spec` (authoring does not trigger `sdw-run`); this issue does not authorize code changes by itself.

## Non-goals

- No behavior change, no prompt-contract weakening, no new configuration knobs.
- No compatibility shims (current phase policy); removal candidates must still respect persisted consumer run state or call that out explicitly.
- Preserve product guarantees: zero runtime dependencies, Node.js 22 standard library only, deterministic CLI anchors with exit codes, harness/agent agnosticism, portable paths, Tier-1 `SKILL.md` line budgets.

## Verification when/if implemented later

- `npm test` green, with prompt-text tests updated deliberately and reviewed as prompt diffs, not regenerated blindly.
- Before/after per-dispatch token table from the measurement procedure in this issue.
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` passes (line budgets, `sdw-rules` cross-references).

## References

- `skills/sdw-run/scripts/implementation_runner.cjs` (`renderTaskPrompt`)
- `skills/sdw-run/scripts/score_evaluator.cjs` (`buildJudgePrompt`, `buildSupplementaryJudgePrompt`, split-judge merge/carve, spec 00119)
- `skills/sdw-run/scripts/review_evaluator.cjs` (`buildReviewerPrompt`, `buildFixerPrompt`)
- `skills/sdw-run/scripts/worker_environment.cjs` (existing shared prompt-block precedent, spec 00122)
- `skills/sdw-run/references/orchestrator_protocol.md` §6 (dispatch prompt contract, split-judge), §8 (reviewer/fixer fencing)
- Release baseline: v0.10.0 → v0.11.0, `skills/` + `scripts/` +4,105 net lines (scripts +3,981 net incl. top-level `scripts/build-site.cjs` +216)



### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for Analysis: sdw-run token load per dispatch and safe line-count reduction (v0.11.0 baseline).

### Prior Work Sweep

Reviewed existing workspace implementations and tracker references prior to specification formulation.

## Acceptance Criteria

- AC1: The system shall store the static prompt blocks of the four dispatch builders (`renderTaskPrompt`, `buildJudgePrompt`, `buildSupplementaryJudgePrompt`, `buildReviewerPrompt`, `buildFixerPrompt`) as section-fragment files under `skills/sdw-run/templates/*.md`, loaded at render time through a single loader module in `skills/sdw-run/scripts/`; conditionals, loops, placeholder values, and section ordering shall remain in the `.cjs` builders.
- AC2: When the same fixture inputs are rendered before and after the refactor, the system shall produce byte-identical prompts for all 14 matrix variants (implementation roles and modes, judge primary and supplementary, reviewer, fixer), proven by an empty golden diff.
- AC3: The system shall add `tests/sdw_run_prompt_templates.test.cjs` pinning SHA-256 hashes of the pre-refactor rendered prompts for representative fixtures (implementation testing-on normalized for the checkout-absolute finish-command path `2d10e0f4d1dcd1c48dc37a05af5903118f3187732f49ee20d1b4fb1de104a198`, supplementary judge `06ec81b79fb7245f4d05b3c997626abe3937b8ea72f05c277d613a713b8e7ec1`, reviewer full `0982acd354dd59ef9fe2079d79bca23e824ab0e5cecdd17dd2899538adc1c3ff`, fixer full `23325273a422bc5dbe8c47b2df58cfc77ac35b7e81f0a7bed4c605453ea1d40b`), asserting template inventory and loader behavior with fixtures mirroring the golden harness.
- AC4: When a template file is missing, unreadable, or invalidly named, the system shall fail closed with a descriptive error naming the template path, shall not return or persist a partial prompt, and shall keep no embedded fallback copy.
- AC5: The system shall move the split-judge subsection text of `skills/sdw-run/references/orchestrator_protocol.md` (the `diffTruncated: true` completion bullets in the Step 5 section) verbatim into `skills/sdw-run/references/split_judge_protocol.md`, replacing it in the protocol with a short stub that links the new reference and states it is loaded only when `diffTruncated` is true; `skills/sdw-run/SKILL.md` shall remain unchanged.
- AC6: The system shall not add configuration keys, consumer template override paths, or new CLI surface, and shall not change dispatch section order, scope fences, evidence schema, judge verdict contract, or reviewer/fixer contracts; product guarantees shall be preserved (zero runtime dependencies, Node.js 22 standard library only, CommonJS, deterministic CLI anchors, portable paths, Tier-1 line budgets).
- AC7: When `templates/` and `references/split_judge_protocol.md` are present, the system shall pass `node scripts/verify_skills.cjs verify` and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`, each with exit code 0.
- AC8: The system shall pass exhaustive verification after the refactor: the full `npm test` suite green (against a recorded pre-refactor baseline run), the targeted prompt suites green, the golden before/after diff empty, and `validate_spec.cjs --mode=authoring` passing for this specification.
- AC9: The implementation report shall state the measured net line delta for `skills/sdw-run` (scripts, templates, and references counted separately) from `git diff --stat` and line counts; no net-decrease threshold applies.
- AC10: The dispatch-prompt contract documentation in `orchestrator_protocol.md` shall name the `templates/` location, the loader and its fail-closed behavior, and the split-judge stub link, so executing agents can locate every prompt text without reading builder source.

## Invariants & Edge Cases

- Producers: `renderTaskPrompt` in `skills/sdw-run/scripts/implementation_runner.cjs`, `buildJudgePrompt` and `buildSupplementaryJudgePrompt` in `skills/sdw-run/scripts/score_evaluator.cjs`, and `buildReviewerPrompt` and `buildFixerPrompt` in `skills/sdw-run/scripts/review_evaluator.cjs` produce rendered prompt text; the new loader module in `skills/sdw-run/scripts/` produces template fragment text from `skills/sdw-run/templates/*.md`; `worker_environment.cjs` continues to export the shared worker-environment block consumed by all four builders.
- Consumers: `skills/sdw-run/scripts/sdw_run.cjs` dispatch envelopes (`task next`, judge, reviewer, fixer, score/review submit paths) persist and hand off the rendered prompts; dispatched worker, judge, reviewer, and fixer subagents read them; prompt-pinning test suites and `tests/sdw_run_prompt_templates.test.cjs` consume rendered output.
- Ordering keys: rendered prompt section order is contractual (see `orchestrator_protocol.md` dispatch prompt contract) and is preserved by construction; no timestamp, mtime, or sequence-based selection is added or altered, because template loading is by fixed fragment name only.
- Legacy data: prompt artifacts already rendered under `.sdw/state/` are plain files and remain valid; post-refactor renders are byte-identical, so no migration applies. A partially updated installed skill copy missing `templates/` fails closed at render time naming the missing file (AC4) instead of emitting an empty or partial prompt.
- Multi-attempt and failure-after-success sequences: abandoned-dispatch re-renders (Prior Partial Progress section) are part of the byte-identical fixture matrix (AC2), and the `task abandon`/`task finish` sequence logic is untouched because only prompt text origin moves; reviewer prompts remain read-only fenced by their (unchanged) text; multi-attempt state sequences are otherwise `n/a because` no run-state field, status, or ordering changes.
- Invariants touched (retro hint): Rendered dispatch prompts (implementation, test-author, refine, judge primary, supplementary judge, reviewer, fixer) remain byte-identical for identical inputs after prompt template externalization
- Known consumers (retro hint): skills/sdw-run/scripts/sdw_run.cjs dispatch envelopes (task next, score submit, review submit)
- Known consumers (retro hint): Prompt-pinning tests: tests/sdw_run_dispatch*.test.cjs, sdw_run_evidence_schema.test.cjs, sdw_fresh_context_judge.test.cjs, sdw_split_judge_truncated_diff.test.cjs, sdw_worker_environment.test.cjs, sdw_fresh_context_code_review.test.cjs

## Notes

- Imported from github as item #188.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.
- Second pass (2026-12-13, maintainer-ordered review with Argon High effort): merged `supplementary-judge-output-contract.md` into the parameterized `judge-output-contract.md` (`INTRO_TAIL`/`EXAMPLE_ID`/`NOTES_TEXT`) and deleted the duplicate file; removed unused loader exports (`templatePath`, `TEMPLATE_NAME_PATTERN`, `clearTemplateCache`); extracted `pushRepositoryInstructions`/`pushTraps` helpers shared by the reviewer and fixer builders in `review_evaluator.cjs`. No rendered text changed: the 14-variant golden matrix re-verified byte-identical and the AC3 hash pins still pass unchanged. Measured delta after the second pass: `sdw-run` scripts −78 net (including the new loader), templates 173 lines across 25 files, references +7 net, for **sdw-run +102 net lines** (first pass was +115). PR #190 CI correction: the AC3 implementation hash pin now normalizes the checkout-absolute `sdw_run.cjs` finish-command path before hashing (CI checkout path differs from the local golden path); rendered prompt bytes are unchanged.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Candidates B–E from issue #188 (shared prompt-blocks dedup, `score_evaluator` internal dedup, `cmdRun` extraction, dead-code removal) | Recorded analysis outcomes; maintainer scoped this specification to F plus A |
| Consumer-external prompt templates and any configuration override | Rejected in grilling: no token gain, unproven demand, version-skew and validation cost |
| LLM-side deferred prompt-section loading | Rejected for judge prompts by the fresh-context self-containment protocol; not attempted for implementation prompts without an experiment |
| Prompt wording improvements | Any text change breaks the byte-identical gate (AC2) and hash pins (AC3); wording work needs its own specification |
| Commit, push, pull request, ship, or merge | Maintainer chose direct implementation left uncommitted for review |
| Unrelated architecture refactoring | Scope is strictly bounded to the requirements of 00127-us-188-analysis-sdw-run-token-load-per |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Scope is candidate F plus candidate A only | Templates externalization (F) and split-judge protocol reference split (A); B–E out of scope | Maintainer grilling round 1, 2026-12-13 | Yes |
| Execution is direct, left uncommitted | Host agent implements and exhaustively tests in the working tree; no commit, push, PR, ship, or merge | Maintainer grilling round 1, 2026-12-13 | Yes |
| Template granularity is section fragments | Static blocks in `templates/*.md`; conditionals, loops, and ordering stay in `.cjs` builders | Maintainer grilling round 1, 2026-12-13 | Yes |
| Byte-identical rendering is the hard gate; net-line gate dropped | Golden before/after diff must be empty; measured net delta reported without a threshold | Maintainer grilling round 1, 2026-12-13 | Yes |
| Candidate A placement is protocol stub plus new reference | `references/split_judge_protocol.md` holds the moved text; `orchestrator_protocol.md` keeps a linked stub; `SKILL.md` unchanged | Maintainer grilling round 2, 2026-12-13 | Yes |
| Byte-identical evidence includes a committed hash test | `tests/sdw_run_prompt_templates.test.cjs` pins pre-refactor SHA-256 hashes plus loader tests; full 14-variant golden diff run as exhaustive one-off evidence | Maintainer grilling round 2, 2026-12-13 | Yes |
| Missing template fails closed | Loader throws naming `templates/<name>.md`; no embedded fallback copy | Maintainer grilling round 2, 2026-12-13 | Yes |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00127-us-188-analysis-sdw-run-token-load-per.md` exits 0 |
| Directory layout | `skills/sdw-run/templates/` and `skills/sdw-run/references/` exist and are writable | File system check before implementation |
| AC1 template inventory | Static prompt blocks live in `templates/*.md` and load through one loader | New test file asserts inventory; builder source grep shows no moved block remains inline |
| AC2 byte-identical matrix | 14-variant golden captures identical before/after | Golden harness run before and after; empty JSON diff |
| AC3 hash regression test | Committed test pins pre-refactor hashes | `node --test tests/sdw_run_prompt_templates.test.cjs` passes |
| AC4 fail-closed loader | Missing/invalid template name throws naming the template path | Loader tests in the new test file |
| AC5 protocol split | Moved bullets verbatim in new reference; protocol stub links it | Diff review of moved text plus grep for the stub link; full suite green |
| AC6 no behavior/config change | No new config keys, overrides, fallbacks, or contract changes | `git diff` review scoped to builders, loader, templates, protocol, tests |
| AC7 packaging gates | `verify_skills` and `sdw-rules doctor` pass with new directories present | Both commands run and exit 0 |
| AC8 exhaustive suite | Full suite green against pre-refactor baseline | `npm test` before and after; targeted prompt suites named in AC8 run |
| AC9 measured delta | Report states net line delta by area | `git diff --stat` plus `wc -l` on templates/scripts/references |
| AC10 documentation | Protocol names templates location, loader fail-closed behavior, stub link | Read-back of the edited protocol section |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Deterministic command execution logs and structured console progress reports.
- Non-zero exit codes returned upon validation or verification failures.

### Negative & Failing Test Scenarios

- Input rejection test case: the system must reject invalid inputs or malformed options with descriptive error messages.
