---
id: "420"
slug: 00420-us-420-enforce-spec-invariants-negative
title: "Enforce spec invariants, negative scenarios, and reference sweeps in authoring and run gates"
source: github
sourceIssue: 420
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/420
type: feature
status: implemented
specDate: 2026-12-27
---
# Enforce spec invariants, negative scenarios, and reference sweeps in authoring and run gates

**Goal:** Turn every specification's `## Invariants & Edge Cases` and `### Negative scenarios` into executable verification obligations across spec authoring validation, task dispatch, evidence validation, Step 5 judge scoring, Step 7 review, and config reference-document tests so post-merge `sdw-watch-verify` findings like #414, #415, and #418 are caught before delivery.

**Why:** Post-merge `sdw-watch-verify --auto` probing of the 2026-12-26 batch found three drift classes that the 8-step pipeline did not catch:

- Issue #414 came from PR #412 (spec 00406): `pinHarness({ ANTIGRAVITY_AGENT: '1' }, 'opencode')` classified a marker-only env object as config and injected `harness.adapter` instead of stripping the hostile marker. Spec 00406 required host-env isolation and its tests used env objects containing `PATH`/`HOME`; no AC or negative scenario pinned minimal marker-only env objects. The run was turbo (Steps 3, 5, 7 skipped), and Step 8 CI review did not probe the helper's input-shape boundary.
- Issue #415 came from PR #413 (spec 00410): `orch` was removed from runtime, schemas, and `.sdw/config.json`, but 8 stale `"orch"` entries remained in `skills/sdw-config/references/config_spec.md` and `skills/sdw-config/references/llm_config_migration.md`. Spec 00410's scope and Exact files omitted both reference docs, its Prior Work Sweep inspected scripts/schemas only, and existing doc tests checked profile names rather than role-key validity against the active schema. The run was turbo, and no gate ran a retired-token sweep over docs.
- Issue #418 came from PR #417 (spec 00407): the spec explicitly listed the negative scenario "A conformance file symlink or path traversing outside the project root: expect the conformance command to fail closed with exit code `2` and no file execution", but no AC or test encoded it. `discoverConformanceTests` checked `isSymbolicLink()` and `realpathSync` yet silently skipped escaping and broken symlinks, returning `status: "skipped"` with exit 0. This was a full-mode run, yet the Step 5 judge prompt contained only the 9 acceptance criteria (not the invariants or negative scenarios), scored 10/10, and called discovery "traversal/symlink-safe"; the Step 7 reviewer prompt also contained only acceptance criteria and reported zero findings. Step 4 passed because the worker-authored tests covered ACs only.

**Root cause:** `validate_spec.cjs` checks only that the words "negative" and "invariants" appear in the Implementation Plan; `dag_planner.cjs` and `implementation_runner.cjs` carry only assigned ACs and ordered-step deliverables into task prompts; `evidence_validator.cjs` maps only `acEvidence`; `score_evaluator.cjs` (`buildJudgePrompt`) and `review_evaluator.cjs` (`buildReviewerPrompt`) receive only `acs`; and the config reference JSON snippets are not parsed against the active schema. `sdw-watch-verify` found the gaps because it independently reads the full spec, maps every AC, invariant, edge case, and out-of-scope boundary, and runs adversarial `/tmp` probes against the merged commit.

**User-visible change:** Spec authors tag each negative scenario and testable invariant with its covering AC or explicit waiver; task prompts, evidence validation, judge verdicts, and review briefs carry those risks; missing risk verification fails closed before delivery in full and turbo runs; stale role keys in config reference examples fail the product suite; workers and reviewers sweep reference docs and tests for removed or renamed tokens.

**Scope:** Authoring validation and standard updates; DAG/task prompt risk obligations; evidence schema and turbo completeness gate; Step 5 judge prompt and verdict validation; Step 7 reviewer prompt; invariant-sweep template; config reference-doc example validation tests; regression tests for all new fail-closed paths.

**Out of scope:** Standalone `sdw-verify` remains outside this workflow (per spec 00378); issues #414, #415, and #418; turbo skips Steps 3, 5, and 7; runtime npm dependencies.

**Human-owned decisions:** None — recommended defaults are AC-linked risk bullets (`AC<n>` or `waived because <reason>`), a `riskEvidence` evidence map, per-risk judge verdicts, prompt-level review obligations, and a product test validating fenced JSON config examples.

## Implementation Plan

### Prior Work Sweep

- Inspected `skills/sdw-spec/scripts/validate_spec.cjs`: `canonicalFindingsFromSplit` checks only `/negative/i` and `/invariants/i` in the Implementation Plan area; `invariantsFindings` checks topic keywords; `negativeScenarioFindings` covers only `## Validation & Observation Notes` / `### Negative & Failing Test Scenarios`; no risk-to-AC or risk-to-test mapping exists.
- Inspected `skills/sdw-run/scripts/dag_planner.cjs` (`parseAcceptanceCriteria`, `parseOrderedSteps`, `generateDagPlan`) and `skills/sdw-run/scripts/implementation_runner.cjs` (`renderTaskPrompt`): tasks cover ACs, ordered steps, and Exact files; prompts render assigned ACs, target files, and `invariant-sweep.md` only, never the spec's invariants or negative scenarios.
- Inspected `skills/sdw-run/scripts/evidence_validator.cjs` and `skills/sdw-run/scripts/sdw_run.cjs` (`validateTurboEvidenceCompleteness`, `cmdTaskFinish`): coverage evidence maps ACs via `acEvidence` only.
- Inspected `skills/sdw-run/scripts/score_evaluator.cjs` (`buildJudgePrompt`) and `skills/sdw-run/scripts/review_evaluator.cjs` (`buildReviewerPrompt`): both accept `acs` only; 00407 artifacts (`step-5-judge.prompt.md`, `step-5-judge.verdict.json`, `step-7-review-round-1.prompt.md`, `step-7-review-round-1.report.json`) confirm risk sections were absent while AC2 evidence claimed symlink safety and review reported zero findings.
- Inspected `.agents/skills/sdw-watch-verify/SKILL.md`, `skills/sdw-verify/SKILL.md`, specs 00406/00410/00407, issues #414/#415/#418, and `tests/sdw_llm_profiles.test.cjs` AC9 (doc assertions check profile names, not JSON example keys against `LLM_ROLES`). Queried `sdw-memory` via `sdw-memory.cjs query`: no existing spec covers risk traceability or reference-doc example validation.

### Ordered Steps

1. **Add risk traceability to spec authoring.** Update `skills/sdw-spec/references/spec_standard.md` and `skills/sdw-spec/scripts/validate_spec.cjs` so draft/awaiting tracker specs in authoring mode parse `### Negative scenarios` and testable `## Invariants & Edge Cases` bullets into deterministic ids (`NS1...`, `INV1...`) and fail closed with `negative-unmapped` or `invariant-unmapped` when a bullet lacks an `AC<n>` reference or `waived because <reason>` marker; existing `n/a because <reason>` and frozen implemented specs stay valid.
   - Done when: validation tests reject an unmapped negative scenario and an unmapped invariant, accept AC-mapped/waived bullets, and keep existing implemented specs valid.

2. **Carry risks into task prompts and turbo.** Extend `skills/sdw-run/scripts/dag_planner.cjs` to attach mapped risk obligations to the tasks covering their cited ACs, and update `skills/sdw-run/scripts/implementation_runner.cjs` plus `skills/sdw-run/templates/test-author-instructions.md` and `test-discipline.md` so implementation, test-author, and turbo synthetic task prompts include a `## Risk Obligations` section and require at least one test per negative scenario or explicit waiver.
   - Done when: fixture prompts for a spec with the 00407 symlink scenario show the risk obligation in implementation, test-author, and turbo task prompts.

3. **Enforce risk evidence at task finish and in turbo.** Extend `skills/sdw-run/scripts/evidence_validator.cjs` (evidence schema, `validateEvidenceFile`, `validateTurboEvidenceCompleteness`) and `skills/sdw-run/scripts/sdw_run.cjs` (`cmdTaskFinish`) so `riskEvidence` maps every risk id to an existing project-relative file or test pointer and missing or unresolvable risk evidence rejects before any checkpoint commit in both full and turbo runs, naming uncovered ids.
   - Done when: a fixture task with complete `acEvidence` but missing symlink `riskEvidence` is rejected with no commit; supplying a valid test pointer accepts it.

4. **Include risks in judge and review gates.** Update `skills/sdw-run/scripts/score_evaluator.cjs` (`buildJudgePrompt`, verdict validation/apply) and `skills/sdw-run/scripts/review_evaluator.cjs` (`buildReviewerPrompt`, `validateReviewReport`) plus call sites in `skills/sdw-run/scripts/sdw_run.cjs` so prompts render the spec's invariants and negative scenarios and judge verdicts require per-risk `verified`/`failed` evidence, failing closed when any mapped risk is omitted; reviewer briefs require inspecting each risk for implementation or test mismatch.
   - Done when: prompt tests pin the risk sections, a verdict omitting a mapped risk fails closed, and a fixture with an unhandled risk cannot record a passing judge/review.

5. **Add reference-doc and retired-token sweeps.** Add a durable product test that extracts every fenced JSON config example from `skills/sdw-config/references/config_spec.md` and `skills/sdw-config/references/llm_config_migration.md` and validates role keys against `LLM_ROLES` and the schema copy; update `skills/sdw-run/templates/invariant-sweep.md`, `skills/sdw-run/references/orchestrator_protocol.md`, and reviewer instructions to require repository-wide searches for every removed or renamed config role/key/token including `skills/`, docs, and tests.
   - Done when: injecting `"orch"` into either reference doc fails the product test, and rendered prompts/reviewer brief require the retired-token sweep.

6. **Update docs and regression coverage.** Sync `README.md`, `FEATURES.md`, `GLOSSARY.md` if behavior descriptions change, regenerate `docs/index.html` with `node scripts/build-site.cjs`, and add regression tests across authoring validation, DAG/task prompts, evidence validation, judge/review evaluators, and config reference docs.
   - Done when: `npm test`, `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`, `node scripts/build-site.cjs`, and site tests all pass with zero new runtime dependencies.

### Exact Files and Symbols

- `skills/sdw-spec/references/spec_standard.md`
- `skills/sdw-spec/scripts/validate_spec.cjs` (`canonicalFindingsFromSplit`, risk traceability parsing/findings)
- `skills/sdw-run/scripts/dag_planner.cjs` (`parseAcceptanceCriteria`, `parseOrderedSteps`, `generateDagPlan`)
- `skills/sdw-run/scripts/implementation_runner.cjs` (`renderTaskPrompt`)
- `skills/sdw-run/scripts/evidence_validator.cjs` (`validateEvidenceFile`, `validateTurboEvidenceCompleteness`)
- `skills/sdw-run/scripts/sdw_run.cjs` (`cmdTaskFinish`, Step 5 judge call sites, Step 7 review call sites)
- `skills/sdw-run/scripts/score_evaluator.cjs` (`buildJudgePrompt`, verdict validation/apply)
- `skills/sdw-run/scripts/review_evaluator.cjs` (`buildReviewerPrompt`, `validateReviewReport`)
- `skills/sdw-run/templates/test-author-instructions.md`, `skills/sdw-run/templates/test-discipline.md`, `skills/sdw-run/templates/invariant-sweep.md`, `skills/sdw-run/references/orchestrator_protocol.md`
- `skills/sdw-config/references/config_spec.md`, `skills/sdw-config/references/llm_config_migration.md`
- `tests/sdw_spec_dual_layer_areas.test.cjs`, `tests/sdw_dag_ordered_steps.test.cjs`, `tests/sdw_run_evidence_schema.test.cjs`, `tests/sdw_fresh_context_judge.test.cjs`, `tests/sdw_llm_profiles.test.cjs`

### Acceptance Criteria

- AC1: When a canonical specification contains bullets under `### Negative scenarios`, the authoring validator shall require each non-waived bullet to reference at least one `AC<n>` id or a `waived because <reason>` marker, failing closed with a `negative-unmapped` error naming the bullet otherwise.
- AC2: When a canonical specification contains testable bullets under `## Invariants & Edge Cases`, the authoring validator shall require each non-waived bullet to reference at least one `AC<n>` id or a `waived because <reason>` marker, failing closed with an `invariant-unmapped` error naming the bullet otherwise.
- AC3: When `sdw-run` generates implementation, test-author, or turbo task prompts, the system shall include every mapped negative scenario and invariant as explicit risk obligations linked to its cited acceptance criteria.
- AC4: When `task finish` validates evidence for a full or turbo run, the system shall reject evidence missing a resolvable project-relative test or file pointer in `riskEvidence` for any mapped negative scenario or invariant, naming the uncovered ids.
- AC5: When the Step 5 judge prompt is built for a specification with mapped risks, the system shall include the invariants and negative scenarios beside the acceptance criteria and require a per-risk verdict with evidence, failing closed when a mapped risk lacks one.
- AC6: When the Step 7 reviewer prompt is built for a specification with mapped risks, the system shall include the invariants and negative scenarios and require the reviewer to report any mismatch with the implementation or tests.
- AC7: When a fixture specification contains an unhandled negative scenario such as an escaping conformance symlink, the system shall block delivery at evidence validation, judge validation, or review instead of recording a passing score and zero findings.
- AC8: The system shall validate every fenced JSON configuration example in `skills/sdw-config/references/config_spec.md` and `skills/sdw-config/references/llm_config_migration.md` against the active role list and schema so stale role keys such as `orch` fail the product test suite.
- AC9: When rendering implementation and reviewer instructions for a specification that removes or renames a config role, key, or CLI token, the system shall require a repository-wide retired-token search across skills, docs, and tests and report it in worker or reviewer evidence.

## Invariants & Edge Cases

- **Producers & consumers:** `validate_spec.cjs` produces risk traceability findings; `dag_planner.cjs` and `implementation_runner.cjs` produce risk-obligation task prompts; `evidence_validator.cjs`/`sdw_run.cjs` require `riskEvidence`; `score_evaluator.cjs`/`review_evaluator.cjs` consume risk sections; spec authors, workers, judges, reviewers, and the product test suite consume these outputs.
- **Ordering keys:** Risk ids are deterministic per spec document order (`NS1`, `NS2`, ... for negative scenarios; `INV1`, `INV2`, ... for testable invariants); AC order and existing DAG task ordering stay unchanged.
- **Legacy data:** Implemented, ready-to-implement, and abandoned specs stay outside the new hard authoring gate; specs explicitly marked `n/a because <reason>` or `waived because <reason>` remain valid; run states and evidence without risk fields stay readable where legacy compatibility is required.
- **Multi-attempt/failure-after-success sequences:** A rejected `task finish` or judge submit leaves the task/run active with no checkpoint commit or passing score; repeating after adding the required risk pointer/test succeeds deterministically; reviewer re-rounds recheck risk sections on the updated tree.

### Negative scenarios

- NS1 (AC1): An unmapped bullet under `### Negative scenarios` must fail authoring validation with `negative-unmapped` naming the bullet.
- NS2 (AC2): A testable invariant bullet without an AC reference or waiver must fail with `invariant-unmapped`.
- NS3 (AC4): A full or turbo task evidence object with all ACs covered but no `riskEvidence` for a mapped risk must be rejected before commit.
- NS4 (AC5): A judge verdict marking all ACs verified while omitting a mapped risk verdict must fail closed instead of scoring 10/10.
- NS5 (AC8): Reintroducing `"orch"` in a fenced JSON config example in either sdw-config reference doc must fail the product test suite.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
- `node --test tests/sdw_spec_dual_layer_areas.test.cjs tests/sdw_dag_ordered_steps.test.cjs tests/sdw_run_evidence_schema.test.cjs tests/sdw_fresh_context_judge.test.cjs tests/sdw_llm_profiles.test.cjs`
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`
- `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`
- `npm test`

## Memory Reconciliation

- Consulted: `sdw-memory.cjs query "negative scenarios invariants traceability drift sdw-watch-verify config reference docs judge review gate" --backend auto` returned constitution general, spec 00378 history, and `ship-pr-needs-gh-json-checks`; no existing spec covers this traceability enhancement, and spec 00378 keeps `sdw-verify` ad hoc and unwired from `sdw-run`.
- Fixed by this spec: n/a (new enhancement issue).
- Not fixed: n/a.
