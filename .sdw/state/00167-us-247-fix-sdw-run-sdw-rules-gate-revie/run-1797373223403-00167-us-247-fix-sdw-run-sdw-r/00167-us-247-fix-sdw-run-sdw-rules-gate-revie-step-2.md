# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00167-us-247-fix-sdw-run-sdw-rules-gate-revie
- **Run ID:** run-1797373223403-00167-us-247-fix-sdw-run-sdw-r
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-15T22:20:24.339Z

## Harness Reload

- **Previous Slug:** 00165-us-243-fix-sdw-config-publish-retro-can
- **Changed Files:**
  - `skills/sdw-config/references/config.schema.json`
- **At Head:** 4bb0465879062beffe257ed58dd984eea175bbdb

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** A `sdw-run` delivery should not reach Step 8 (ship) with a red full test suite caused by an earlier review-fix commit, and `sdw-rules doctor` should catch product-skill purity violations at authoring time instead of leaving them for the full suite at ship time.
- **Test Plan:** Mismatched evidence file from another run (00152 Step 7 round 2): evidence lists `tests/sdw_site.test.cjs` from spec 00114 while the real fixer files stay dirty and the listed file is unchanged. Expected: fix-finish refuses with a binding or membership error, prints no "Recorded fix commit", and the round stays at 2 (the incident advanced it and needed manual commit `db9dfe8`).
- **Target Files:**
  - `skills/sdw-project/SKILL.md`
  - `tests/sdw_site.test.cjs`
  - `skills/sdw-run/scripts/sdw_run.cjs`
  - `skills/sdw-rules/scripts/sdw_rules.cjs`
  - `skills/sdw-run/templates/fixer-scope-fence.md`
  - `tests/sdw_rules.test.cjs`
  - `skills/sdw-run/templates/fixer-instructions.md`
  - `scripts/build-site.cjs`
  - `skills/sdw-run/references/orchestrator_protocol.md`
  - `skills/sdw-rules/SKILL.md`
  - `sdw-rules/SKILL.md`
  - `skills/sdw-run/scripts/review_evaluator.cjs`
  - `skills/sdw-run/templates/fixer-evidence-schema.md`
  - `tests/sdw_review_fix_fence_regression_tests.test.cjs`
  - `tests/sdw_fixer_brief_evidence_schema.test.cjs`
  - `skills/sdw-spec/scripts/validate_spec.cjs`
  - `.sdw/specs/00167-us-247-fix-sdw-run-sdw-rules-gate-revie.md`

## Refined Spec Snapshot

```markdown
---
id: "247"
slug: 00167-us-247-fix-sdw-run-sdw-rules-gate-revie
title: "fix(sdw-run,sdw-rules): gate review-fix commits on verification; doctor must scan product-skill purity"
source: github
sourceIssue: 247
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/247
type: bugfix
status: draft
specDate: 2026-12-15
---

# Specification — fix(sdw-run,sdw-rules): gate review-fix commits on verification; doctor must scan product-skill purity

## Part 1 — For humans

### Goal

A `sdw-run` delivery should not reach Step 8 (ship) with a red full test suite caused by an earlier review-fix commit, and `sdw-rules doctor` should catch product-skill purity violations at authoring time instead of leaving them for the full suite at ship time.

### Why

On 2026-12-15, final batch item 00148 passed the judge and Step 7 review round 2 clean locally, then failed Step 8 twice at the pre-PR gate (`runAllTests failed: Command failed: npm test`). The diagnosis found one root defect and one process defect.

- Root defect: Step 7 fix round 1 rewrote a sentence in `skills/sdw-project/SKILL.md` and listed the consumer file by the literal name `AGENTS.md`. Product skills are self-contained: they describe consumers generically ("the consumer agent-instructions file") and carry no repository-root harness document names. The pre-existing purity test at `tests/sdw_rules.test.cjs:74` bans exactly that token in every `skills/*/SKILL.md`.
- Process defect: every lane between the introducing commit and Step 8 verified only focused tests. The fixer ran the touched file's suite plus `sdw-rules doctor`, but doctor has no purity scan. `review fix-finish` checked evidence scope and ran the security scan, with no test command before recording the fix commit. The last full-suite run predated the fix commit, so Step 8 was the first full execution to see the regression.
- Second incident (00152 Step 7 round 2): `review fix-finish` accepted a mismatched evidence file from another run (shape-only `findingsFixed`/`modifiedFiles` and a `tests/sdw_site.test.cjs` entry from spec 00114), printed "Recorded fix commit", advanced the round, and created no commit because the listed file was unchanged. The real fixer files stayed dirty and the orchestrator recovered by committing manually (`db9dfe8`). The evidence is not bound to the run or round, and round advancement does not depend on a commit that contains the listed files.

### User-visible change

- `review fix-finish` runs the configured verification before recording a fix commit, refuses to commit on failure with the failing tests named, and advances the review round only after a commit that contains the listed modified files.
- Fix evidence is rejected when it is not bound to the active run and round.
- `sdw-rules doctor` reports product-skill purity violations (root harness document tokens in `skills/*/SKILL.md`), so the always-on doctor that fixers already run catches them.
- Fixer/reviewer prompts state the rule explicitly: touching any `skills/*/SKILL.md` requires no root harness document tokens, docs island regeneration in the same commit when skill text changes, and purity plus site test results in verification evidence.

### Scope

In scope: the `cmdReviewFixFinish` verification and evidence-binding gate in `skills/sdw-run/scripts/sdw_run.cjs`; the `cmdDoctor` purity scan in `skills/sdw-rules/scripts/sdw_rules.cjs`; fixer prompt template wording; regression tests for both.

### Out of Scope

| Feature | Reason |
|---------|--------|
| Changing the product-skill purity rule | The rule is correct; this specification adds a second enforcement point |
| Step 8 pre-PR gate behavior | The full-suite ship gate stays the unchanged backstop |
| Affected-scope selection internals | Owned by spec 00152; this specification only consumes its widening |
| Fixer/reviewer model selection or dispatch limits | Unrelated to verification evidence |

### Human-owned decisions

- Full-suite gate on every fix commit versus affected scope with mandatory full fallback when `skills/**` changes: the issue recommends affected selection with shared-delta widening (spec 00152), because SKILL.md edits are shared-delta by definition and therefore widen to full. The maintainer confirms the exact default during grilling.
- Doctor purity scan severity: violation (doctor fails) versus warning. The issue recommends violation, matching the test.

### Prior Work Sweep

Existing enforcement lives in `tests/sdw_rules.test.cjs:74` (purity), `skills/sdw-rules/scripts/sdw_rules.cjs` `cmdDoctor`, and `skills/sdw-run/scripts/sdw_run.cjs` `cmdReviewFixFinish`. Prior specifications: 00076 defined the review-fix loop, scope fence, and commit message; 00102 allowed regression test files in fix scope; 00152 added affected-file test selection with shared-delta widening, reused here. No prior PR adds a verification gate inside `cmdReviewFixFinish` or a purity scan in `cmdDoctor`.

## Part 2 — For the implementing agent

### Evidence (verified in this repository, 2026-12-15)

- `cmdReviewFixFinish` (`skills/sdw-run/scripts/sdw_run.cjs:5420`): requires `evidence.verification.passed === true` (lines 5452-5455), requires Step 7 status `awaiting_review_fix` (5457-5461), validates scope through `reviewEvaluator.validateFixScope` (5472-5479, spec 00076 and spec 00102), runs only the pre-commit security scan (5481-5488), then calls `stageAndCommitOnly` (5494) and advances `codeReviewState.round` unconditionally (5502-5504). It executes no test command.
- `stageAndCommitOnly` (`sdw_run.cjs:527`) returns `{ committed, commitSha, files }` and returns `committed: false` when nothing is staged (lines 542-554). `cmdReviewFixFinish` ignores that result, which is how the 00152 round-2 incident advanced the round with no commit.
- `cmdDoctor` (`skills/sdw-rules/scripts/sdw_rules.cjs:84`): per skill it checks the 120-line budget, the announcement banner, and the `sdw-rules` cross-reference. It has no purity scan.
- Purity test `tests/sdw_rules.test.cjs:74` asserts `/\b(AGENTS|README|GLOSSARY|FEATURES)\.md\b/i` is absent from every `skills/*/SKILL.md`.
- Fixer prompt surfaces: `reviewEvaluator.buildFixerPrompt` (`skills/sdw-run/scripts/review_evaluator.cjs:485`) renders `skills/sdw-run/templates/fixer-scope-fence.md`, `fixer-instructions.md`, `fixer-reaudit.md`, and `fixer-evidence-schema.md`, with the evidence example at lines 551-560 (`modifiedFiles`, `findingsFixed`, `verification.passed`, `verification.commands`, `summary`).
- Spec 00152 machinery already resolves `verification.testScope`, `verification.affectedTestCommand`, and the `--full-tests` override in `sdw_run.cjs` (lines 643-700) and consumes them in `runVerificationGates` (line 855 onward). Step 8's pre-PR gate remains the full-suite backstop.
- Incident evidence from the issue comment (00152 Step 7 round 2): mismatched evidence from another run was accepted, "Recorded fix commit" printed, the round advanced, and no commit was created because the listed file was unchanged; recovery was manual commit `db9dfe8`.

### Ordered steps

1. **Doctor purity scan.** In `cmdDoctor` (`skills/sdw-rules/scripts/sdw_rules.cjs`), scan each `skills/*/SKILL.md` for `/\b(AGENTS|README|GLOSSARY|FEATURES)\.md\b/i` (the same expression as `tests/sdw_rules.test.cjs:74`) and push one violation per match with the skill name, the 1-based line, and a rule id such as `harness_document_reference`. Keep the scan inside the existing skills-dir resolution (canonical `skills/`, then `.agents/skills/`) and keep doctor deterministic and offline.
   Done when: doctor reports a violation on a fixture skill containing `AGENTS.md`, reports zero violations on the current tree, and the existing doctor assertions in `tests/sdw_rules.test.cjs` still pass additively.

2. **Evidence binding.** In `cmdReviewFixFinish` (`skills/sdw-run/scripts/sdw_run.cjs`), before scope validation, require the evidence to identify the active run and round: `evidence.runId` equals `state.runId`, `evidence.iteration` equals `codeReviewState.round`, and `evidence.findingsFixed` is a subset of the current round's finding ids. Reject with an error naming the first mismatched field.
   Done when: evidence copied from another run or round is refused with the mismatched field named, and matching evidence is accepted.

3. **Fix-finish verification gate and commit-result check.** In `cmdReviewFixFinish`, after scope validation and before `stageAndCommitOnly`, execute the configured verification through the existing spec 00152 resolution (`verification.testCommand`, `verification.testScope`, `verification.affectedTestCommand`, `--full-tests`), widening to the full suite when the delta touches `skills/**`, `skills/sdw-run/templates/**`, or docs island inputs. On a non-zero exit, refuse the commit, print the failing test names, and leave Step 7 in `awaiting_review_fix`. Capture the `stageAndCommitOnly` result and advance `codeReviewState.round` only when `committed` is true and the recorded commit contains at least one of the listed modified files.
   Done when: a fixture with red verification is refused and the round is unchanged; a fixture whose evidence lists an unchanged file prints no "Recorded fix commit" and does not advance; a clean fix commits and advances exactly as today.

4. **Fixer prompt and docs wording.** In `skills/sdw-run/templates/fixer-instructions.md` and `fixer-evidence-schema.md` (rendered by `buildFixerPrompt`), state the three rules: product skills carry no root harness document tokens; a `skills/*/SKILL.md` change regenerates the docs island (`node scripts/build-site.cjs`) in the same commit; evidence includes the purity and site test results when skill or docs text changes. Update the Step 7 fix-finish description in `skills/sdw-run/references/orchestrator_protocol.md` and the doctor subcommand description in `skills/sdw-rules/SKILL.md`.
   Done when: the rendered fixer prompt contains the three rules, the affected prompt tests are updated deliberately, and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` stays clean (the edited `sdw-rules/SKILL.md` keeps its line budget and purity).

Exact files and symbols: `skills/sdw-run/scripts/sdw_run.cjs` (`cmdReviewFixFinish`, `stageAndCommitOnly`, `resolveVerificationTestScope`, `resolveTestSelectionSummary`, `runVerificationGates`), `skills/sdw-rules/scripts/sdw_rules.cjs` (`cmdDoctor`), `skills/sdw-run/scripts/review_evaluator.cjs` (`buildFixerPrompt`, `validateFixScope`, `formatFixCommitMessage`), `skills/sdw-run/templates/fixer-instructions.md`, `skills/sdw-run/templates/fixer-evidence-schema.md`, `skills/sdw-run/references/orchestrator_protocol.md`, `skills/sdw-rules/SKILL.md`, `tests/sdw_rules.test.cjs`, `tests/sdw_review_fix_fence_regression_tests.test.cjs`, `tests/sdw_fixer_brief_evidence_schema.test.cjs`.

### Acceptance Criteria

Deviation note: the sketch has five bullets and this specification keeps five ACs. The issue comment's evidence-binding requirement is folded into AC1 (binding) and AC5 (round advancement), so no AC was added.

- AC1: When a review-fix commit is submitted, the system shall reject evidence that is not bound to the current run and round, execute the configured verification itself before committing, and refuse to commit when it fails, naming the failing tests.
- AC2: When the fix delta touches `skills/**`, templates, or island inputs, the system shall run the full test suite for review-fix verification instead of an affected selection (shared-delta widening applies).
- AC3: The `sdw-rules doctor` command shall report one violation naming the skill file and line when any `skills/*/SKILL.md` contains a root harness document token (`AGENTS.md`, `README.md`, `GLOSSARY.md`, or `FEATURES.md`).
- AC4: The fixer prompt shall state that product skills carry no root harness document tokens, that SKILL.md changes regenerate the docs island in the same commit, and that evidence includes the purity and site test results when skill or docs text changes.
- AC5: When a clean fix delta is submitted, the system shall commit through fix-finish with the existing commit message format and advance the review round only after a commit that contains the listed modified files.

## Invariants & Edge Cases

- Producers: `cmdReviewFixFinish` (`sdw_run.cjs`) produces the fix commit and the round transition; `cmdDoctor` (`sdw_rules.cjs`) produces the purity violations; `buildFixerPrompt` (`review_evaluator.cjs`) produces the fixer brief text.
- Consumers: fixers consume the brief and the doctor output; reviewers consume the advanced round state; the Step 8 pre-PR full-suite gate consumes the resulting commit as its unchanged backstop.
- Ordering keys: evidence binding compares `state.runId` and `codeReviewState.round` (monotonic, incremented only after a successful commit); `commitSha` returned by `stageAndCommitOnly` identifies the recorded commit; file membership is checked against that commit, not the working tree.
- Legacy data: evidence files written before this change lack `runId` and `iteration`; the binding gate refuses them and they must be regenerated for the current round. Run states without `codeReviewState.round` read as round 1 through the existing `|| 1` fallback.
- Multi-attempt and failure-after-success: a failed verification leaves Step 7 in `awaiting_review_fix`, so the same round is retryable; a successful commit followed by a later round failure never rolls back the recorded commit; a refused commit leaves the working tree intact (no reset, no clean).

### Negative scenarios

- Mismatched evidence file from another run (00152 Step 7 round 2): evidence lists `tests/sdw_site.test.cjs` from spec 00114 while the real fixer files stay dirty and the listed file is unchanged. Expected: fix-finish refuses with a binding or membership error, prints no "Recorded fix commit", and the round stays at 2 (the incident advanced it and needed manual commit `db9dfe8`).
- Fixer evidence claims green but the tree is red (stale or fabricated): the gate executes the suite itself and refuses, naming the failing test (for a SKILL.md purity regression, `Product skills do not reference repository-root harness documents`).
- Doctor purity scan in a consumer workspace where `skills/` does not resolve: doctor keeps the existing unavailable-root behavior and does not crash.
- Island regeneration produces diffs beyond the intended SKILL.md change: the site tests fail in the gate and the fixer regenerates in the same commit.
- A fix delta touching only an unrelated file: affected selection runs the subset, not the full suite (no shared-delta widening).

### Validation

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00167-us-247-fix-sdw-run-sdw-rules-gate-revie.md` exits 0.
- `npm test` full suite green, including the new doctor purity and fix-finish gate tests.
- Repro fixture: `skills/<name>/SKILL.md` containing `AGENTS.md` makes `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exit non-zero naming the file and line.
- `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exits 0 on this repository.

## Memory Reconciliation

- Consulted: `sdw_memory.cjs query "247 fix-finish verification doctor purity skill" --backend auto` returned the vault trap `sdw-spec-import-duplicate-ac-section`, the product constitution (`area-general.md`), and two history entries (`run-1796829048892-00086-skill-evals.state.json`, `00104 ... step-7-fix-round-1.prompt.md`). The trap guided this authoring to keep exactly one AC list instead of duplicating the issue body's Acceptance Criteria section.
- Fixed by this spec: n/a because no consulted trap describes the fix-finish verification/evidence-binding defect or the doctor purity gap.
- Not fixed: `sdw-spec-import-duplicate-ac-section` because it belongs to the `sdw-spec import` path, while this specification changes `sdw-run` fix-finish and `sdw-rules` doctor.
```
