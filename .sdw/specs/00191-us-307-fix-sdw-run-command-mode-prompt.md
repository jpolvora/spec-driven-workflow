---
id: "307"
slug: 00191-us-307-fix-sdw-run-command-mode-prompt
title: "fix(sdw-run): command-mode prompt template rewrite can silently no-op when template wording changes"
source: github
sourceIssue: 307
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/307
type: feature
status: implemented
specDate: 2026-12-18
---
# fix(sdw-run): command-mode prompt template rewrite can silently no-op when template wording changes

### Goal

Command-mode task prompts keep their mode-accurate Report Contract wording even if the shared report-contract template prose changes: a missing rewrite anchor stops rendering with an error instead of silently producing a subagent-worded prompt for a command-mode worker.

### Why

Verified during the retrospective for run `run-1797581501853-00190-us-301-fix-sdw-run-gener` (spec 00190, 2026-12-18), whose judge recorded this as a qualitative weakness in `step-5-judge.verdict.json`:

- Command-mode rendering rewrites two template substrings in place (`skills/sdw-run/scripts/implementation_runner.cjs` lines 355-357): `Reply to the parent agent` becomes `Reply to the CLI`, and `the parent will abandon` becomes `the CLI will abandon`, inside text loaded from `skills/sdw-run/templates/report-contract.md`.
- JavaScript `String.replace` with a string pattern is a silent no-op when the pattern is absent. If anyone edits the template prose (for example rewording the opening line), command-mode prompts would keep parent-agent wording while the Finish Command section simultaneously names the CLI as submitter, recreating exactly the internal inconsistency spec 00190 removed, with no failing test, because existing tests assert the final wording only while the anchors exist.
- The 00190 judge verdict (score 10/10) flagged this explicitly: the rewrite "would silently no-op if the template wording changes (a template parameter would be safer)". The retro recorded it as validated candidate RETRO-001 (medium, automated-check) in the run report.

### User-visible change

- Editing the report-contract template so an expected anchor disappears now fails prompt rendering loudly at dispatch time, naming the missing anchor, instead of emitting an inconsistent prompt.
- Command-mode, subagent-mode, and legacy no-mode prompt wording remain the wording spec 00190 shipped.

### Scope

- A small exported rewrite helper in `skills/sdw-run/scripts/implementation_runner.cjs` that applies both command-mode anchor replacements and throws when an anchor is missing, replacing the inline chained `.replace()` calls in `renderTaskPrompt` (lines 354-359).
- Direct helper tests plus the existing per-mode prompt contract tests in `tests/sdw_run_implementation.test.cjs`.

### Out of scope

| Feature | Reason |
|---|---|
| Editing `skills/sdw-run/templates/report-contract.md` wording or anchors | The anchors are the current contract; this issue makes their absence fail closed instead of blessing new prose |
| Changing subagent-mode or legacy no-mode rendering | Spec 00190 behavior stays byte-for-byte; golden pins prove it |
| Renaming the `## Finish Command` heading or deduplicating ownership sentences | Judge minor notes from 00190, not this candidate; separate follow-up if wanted |
| Template parameterization redesign | Fail-closed anchors fix the silent failure with far less churn than reworking template substitution |

### Human-owned decisions

- Failure mode: preferred default is a thrown rendering error naming the missing anchor. A warning-only fallback was considered and rejected for this candidate, because a warning still emits the inconsistent prompt that spec 00190 eliminated.
- Deferred judge notes: the retained Finish Command heading and duplicated ownership sentence from the 00190 verdict stay out of scope here; they need their own candidate if pursued.

## Implementation Plan

### Prior Work Sweep

Reviewed spec 00190 and its run artifacts: the judge verdict (`step-5-judge.verdict.json` qualitativeFindings, 10/10 with the silent-replace weakness named), `renderTaskPrompt` mode branch (`skills/sdw-run/scripts/implementation_runner.cjs` lines 349-374), the report-contract template (`skills/sdw-run/templates/report-contract.md` lines 1-8, both anchors present), per-mode contract tests (`tests/sdw_run_implementation.test.cjs` lines 960-1036), and retro candidate RETRO-001 in the 00190 retro report. No open duplicate issue for silent template rewrite failure (searched 2026-12-18).

### Steps

1. Extract the command-mode rewrite into an exported helper in `skills/sdw-run/scripts/implementation_runner.cjs` (for example `applyCommandModeReportContract(reportContract)`): it checks both expected anchors (`Reply to the parent agent`, `the parent will abandon`) before replacing, throws an error naming every missing anchor, and otherwise returns the rewritten text with today's exact replacements. Wire the `dispatchMode === 'command'` branch of `renderTaskPrompt` through the helper and export it beside `renderTaskPrompt`.
   Done when: command-mode rendering calls the helper, the helper is exported for direct unit tests, and rendered command prompts are unchanged.
2. Add direct helper tests in `tests/sdw_run_implementation.test.cjs`: present anchors rewrite to the CLI wording; text missing the first anchor throws naming it; text missing the second anchor throws naming it; text missing both throws naming both.
   Done when: the new tests fail against the old inline `.replace()` behavior (missing anchor silently passes through) and pass after step 1.
3. Regression sweep: per-mode contract suites and golden prompt hash pins pass with no pin changes; subagent and legacy renders stay byte-identical.
   Done when: named suites and `npm test` pass on Node 22 with `tests/sdw_run_prompt_templates.test.cjs` untouched.

Exact files and symbols:

- `skills/sdw-run/scripts/implementation_runner.cjs` (`renderTaskPrompt` command-mode branch lines 354-359; new helper `applyCommandModeReportContract`; `module.exports` beside `renderTaskPrompt`)
- `tests/sdw_run_implementation.test.cjs` (per-mode contract tests around lines 960-1036; new direct helper tests)
- `skills/sdw-run/templates/report-contract.md` (anchor source, read-only for this issue)

### Acceptance Criteria

- AC1: When the report contract text lacks an expected command-mode anchor, the rewrite helper shall throw an error naming each missing anchor instead of returning partially rewritten text.
- AC2: When both anchors are present, the helper shall return text with `Reply to the CLI` and `the CLI will abandon` wording that matches the current command-mode prompt byte-for-byte.
- AC3: The system shall keep subagent-mode and legacy no-mode prompt rendering unchanged, with golden prompt hash pins passing unmodified.
- AC4: The full `npm test` suite shall pass on Node 22.

## Invariants & Edge Cases

- Producers: `applyCommandModeReportContract` in `skills/sdw-run/scripts/implementation_runner.cjs` is the only place command-mode anchors are rewritten; `renderTaskPrompt` must not keep its own inline `.replace()` chain for these anchors.
- Consumers: `tests/sdw_run_implementation.test.cjs` per-mode contract tests and the golden determinism suites consume the rendered output; both call sites in `skills/sdw-run/scripts/sdw_run.cjs` (command dispatch and subagent dispatch) reach the helper only through `renderTaskPrompt`.
- Ordering keys: none; rendering stays pure string transformation with no I/O, clock, or environment input.
- Legacy data: prompt files already written under `.sdw/state/**` keep their rendered text; they are historical artifacts and are never re-rendered.
- Multi-attempt sequences: a re-dispatched task re-renders through the same helper; a template edited between attempts fails the later render loudly instead of mixing wordings.
- The anchor strings are exact substrings of `skills/sdw-run/templates/report-contract.md` lines 2 and 8; if the template prose is ever intentionally reworded, the anchors and this helper change together in the same specification.

### Negative Scenarios

- Template prose edited without updating anchors: rendering throws naming the missing anchor (AC1) rather than emitting a parent-worded command prompt.
- Only one anchor missing: the helper still throws and names that anchor; partial rewrites are never returned.
- A future caller passes command-mode text that legitimately contains neither anchor (for example a custom contract): it fails closed by design; callers needing custom prose must extend the anchor list deliberately.

### Validation commands

```bash
node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00191-us-307-fix-sdw-run-command-mode-prompt.md
node --test tests/sdw_run_implementation.test.cjs tests/sdw_run_evidence_schema.test.cjs tests/sdw_run_prompt_templates.test.cjs
npm test
```

## Memory Reconciliation

- Consulted: spec 00190 judge verdict and retro report (candidate RETRO-001), `renderTaskPrompt` mode branch, report-contract template, and per-mode prompt contract tests. No prior vault trap or decision on template rewrites was provided to this authoring session (`memo` absent from PATH on the authoring host).
- Fixed by this issue: silent no-op risk in the command-mode report-contract rewrite, made fail-closed with direct helper tests.
- Not fixed: Finish Command heading retention and ownership-sentence duplication noted by the 00190 judge; template parameterization redesign.
