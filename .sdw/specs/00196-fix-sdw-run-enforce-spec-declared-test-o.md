---
id: null
slug: 00196-fix-sdw-run-enforce-spec-declared-test-o
title: "fix(sdw-run): enforce spec-declared test obligations and exact-files list parsing"
source: local
type: bugfix
status: implemented
specDate: 2026-12-21
---
# fix(sdw-run): enforce spec-declared test obligations and exact-files list parsing

### Goal

Make specification-declared regression test obligations enforceable end to end in sdw-run: the Exact-files parser reads the canonical declaration shape refined specifications emit, task finish requires each declared test file to change and to pass, and worker prompts state that obligation plainly.

### Why

Verified on 2026-12-21 with Node 22 in this repository: `extractExactFiles` in `skills/sdw-run/scripts/dag_planner.cjs` parses an inline `Exact files and symbols: <paths>` line and an `### Exact files and symbols` heading paragraph, and returns an empty list for the canonical refined shape (a plain `Exact files and symbols:` label, a blank line, then a bullet list), which is the shape specs 00193, 00194, and 00195 emit. A host probe confirmed label-plus-bullets yields no files while the heading form yields the declared files.

Consequences verified for 00194 and 00195: `declaredRegressionTestFiles` returned an empty list, so the 00183 declared-test-file gate at task finish stayed idle, and both workers skipped their spec-declared regression test files (`tests/sdw_315_write_set_extension.test.cjs`, `tests/sdw_00195_generator_authoring_clean.test.cjs`, both absent on disk) while reporting acceptance-criterion success. Turbo ran the existing suite only. The turbo prompt also carried the implementation prohibition on test edits without its scoped exception, because the exception text renders only when the declared list is non-empty.

This is a declaration-shape mismatch rather than a worker-only failure: the specifications stated the obligation in canonical form and the runner failed to read it. Guidance alone leaves the gate idle, and a parser fix alone leaves workers with the prohibition and no passing-entry requirement, so the approved scope fixes parsing, the gate, guidance, and the two missing test files together.

### User-visible change

- A specification that lists its Exact files as a plain label followed by a bullet or numbered list sees those paths parsed in declaration order, feeding 00169 Exact-files coverage, declared-target resolution, and declared regression test detection alike.
- A turbo task whose specification declares regression test files finishes only when evidence changes each declared file and records a passing `tests[]` entry naming it; a deficient submission is rejected by name, the task stays dispatched, and no checkpoint commit is created.
- Worker prompts state that spec-declared regression test files are mandatory deliverables to create or update and run, and present the test-file prohibition as waived only for those declared files.
- The regression tests declared by 00194 and 00195 exist in the repository and run in the suite.
- Specifications declaring no regression test file, and non-turbo runs, keep today's dispatch and finish behavior.

### Scope

The change stays inside sdw-run: `extractExactFiles` in `skills/sdw-run/scripts/dag_planner.cjs`, the declared-file check in `skills/sdw-run/scripts/evidence_validator.cjs` reached through `cmdTaskFinish` in `skills/sdw-run/scripts/sdw_run.cjs`, prompt rendering in `skills/sdw-run/scripts/implementation_runner.cjs` and the five worker templates it renders, the Step 4 evidence contract in `skills/sdw-run/references/orchestrator_protocol.md`, the two backfilled test suites, and the existing suites that pin parsing, turbo dispatch, and prompt bytes.

### Out of scope

| Feature | Reason |
|---|---|
| New configuration flags for the gate | The approved design reuses the existing `declaredTestFiles` plumbing from 00183; a flag adds a second switch for one behavior |
| Advisory-only declared-test enforcement | A declared deliverable needs the same hard finish posture as the 00183 filesChanged check it extends |
| Extending the strengthened gate to non-turbo runs | Full mode routes test files through test-author tasks; widening the gate there needs a separate decision |
| Inferring test obligations from arbitrary prose | 00183 bounds declarations to ordered steps and the Exact-files list; AC prose and Validation commands stay excluded |
| Rewriting delivered 00194/00195 runs or evidence | Legacy records read as they are; this specification backfills their missing test files forward |
| Broadening role segregation for implementation tasks | The exception stays bounded to spec-declared files on tasks that carry them, per 00183 and 00194 |

### Human-owned decisions

- Approved default (option A, maintainer-approved): parser fix, strengthened passing-entry gate, worker guidance, and both backfilled suites land as one change. Rejected alternatives: guidance-only (the gate stays idle on canonical specs) and parser-only (workers keep the unscoped prohibition and no passing-entry requirement).
- Passing-entry matching: preferred default is the full normalized declared path contained in a `tests[]` entry `name` or `command`. A basename-only match is a plausible widening the maintainer may choose instead.
- Gate scope: preferred default keeps the existing turbo-only plumbing (`cmdTaskFinish` computes `declaredTestFiles` for turbo runs only). Extending the passing-entry requirement to full-mode tasks needs a separate decision.
- No further decision is open within this scope; the defaults above are the approved scope boundaries, and the frontmatter status stays `draft` until implementation is ordered explicitly.

### Design Intent

Keep one declared-files source of truth: extend `extractExactFiles` to the canonical list shape, reuse the existing `declaredTestFiles` plumbing in `validateEvidence` and `renderTaskPrompt`, and state the obligation in the worker templates. No new helper module, configuration flag, or second declaration syntax.

## Implementation Plan

### Prior Work Sweep

- Prior specifications read: 00105 (`.sdw/specs/00105-us-141-improve-spec-brief-quality-so-im.md`, invariant-rich spec sections), 00131 (`.sdw/specs/00131-us-194-sdw-spec-import-synthesized-acce.md`, preparation/authoring split behind 00195), 00169 (`.sdw/specs/00169-us-254-fix-sdw-run-dag-task-fences-can.md`, Exact-files coverage gate and the original `extractExactFiles` line parser), 00183 (`.sdw/specs/00183-us-287-fix-sdw-run-turbo-runs-persist-r.md`, `declaredRegressionTestFiles` and the turbo evidence gate), 00194 (`.sdw/specs/00194-us-315-sdw-run-dag-planner-task-write-s.md`, referenced-file derivation and bounded extensions; its Exact-files list uses the plain label plus bullets), and 00195 (`.sdw/specs/00195-fix-sdw-spec-generator-generated-specs-m.md`, generator authoring-clean gate; same list shape).
- Code read: `skills/sdw-run/scripts/dag_planner.cjs` (`normalizeExactFilePath` lines 507-516, `extractExactFiles` lines 528-576 with the inline regex at 563 and the heading loop at 566-574, `resolveDeclaredTargetFiles` lines 182-204, `extractSpecReferencedTargetFiles` lines 218-292); `skills/sdw-run/scripts/sdw_run.cjs` (`declaredRegressionTestFiles` lines 844-865, turbo dispatch and scoped exception lines 2456-2522, `cmdTaskFinish` declared plumbing lines 5475-5480 and 5509-5520, turbo completeness gate lines 5537-5543, write-set block lines 5562-5583, Exact-files coverage lines 5584-5619); `skills/sdw-run/scripts/evidence_validator.cjs` (`validateWriteSet` lines 61-105, `validateEvidence` line 150, role checks lines 296-301, the 00183 declared block lines 304-319, `tests[]` schema lines 322-344); `skills/sdw-run/scripts/implementation_runner.cjs` (`renderTaskPrompt` Scope Fence lines 242-257, `IMPL_INSTRUCTIONS` lines 310-314, `roleProhibition` lines 327-335, `evidenceExample` lines 340-365); templates `implementation-rules.md`, `implementation-instructions.md`, `test-discipline.md`, `evidence-notes.md`, `prohibited-actions.md`; `skills/sdw-run/references/orchestrator_protocol.md` Step 4 contract lines 180-195.
- Tests read: `tests/sdw_00169_write_set_coverage.test.cjs` (parser tests lines 63-88), `tests/sdw_00169_task_write_set.test.cjs`, `tests/sdw_dag_spec_named_target_files.test.cjs`, `tests/sdw_dag_target_files.test.cjs`, `tests/sdw_run_turbo.test.cjs` (00183 tests lines 1289-1484, 00186 canonical-heading tests lines 1496-1695), `tests/sdw_run_runtime.test.cjs` (00186 resolver tests lines 126-187), `tests/sdw_run_prompt_templates.test.cjs` (golden implementation pin line 76 and its 00130 twin line 182, both over `normalizePromptPaths`), `tests/sdw_run_evidence_schema.test.cjs`. A grep for `declaredRegressionTestFiles`, `declaredTestFiles`, and `extractExactFiles` under `tests/` returns only these suites.
- Verified on disk 2026-12-21: `tests/sdw_315_write_set_extension.test.cjs` and `tests/sdw_00195_generator_authoring_clean.test.cjs` do not exist, while `extractSpecReferencedTargetFiles`, `validateWriteSet`, `assertAuthoringClean`, and `SCAFFOLD_PENDING_AUTHORING_CODES` are present in the shipped code.
- Tracker check: no tracker item applies (`source: local`).

### Steps

1. **Parse the plain-label list shape in `extractExactFiles`.** In `dag_planner.cjs`, keep the inline loop and the heading loop unchanged and add a label-list scan: a line matching the existing inline label pattern is followed by optional blank lines and then bullet (`-`, `*`) or numbered (`1.`, `1)`) items, each processed through the existing `addFromSegment`/`normalizeExactFilePath` path so backticked and bare project-relative paths both parse and parenthetical symbol hints are stripped. The scan stops at the next heading or the first non-blank non-list line, deduplicates in declaration order, and processes any inline remainder on the label line through the same path. Update the `extractExactFiles` doc comment to name all three formats. Extend `tests/sdw_00169_write_set_coverage.test.cjs` with label-plus-bullets, numbered-list, bare-path, parenthetical-hint, stop-at-heading, stop-at-non-list-block, and duplicate cases, and extend the 00183 declaration test in `tests/sdw_run_turbo.test.cjs` with a label-plus-bullets fixture.
   Done when: `node --test tests/sdw_00169_write_set_coverage.test.cjs tests/sdw_run_runtime.test.cjs tests/sdw_run_turbo.test.cjs` passes, the new parser cases return the declared paths for the label-plus-bullets shape, and the inline and heading cases keep their current expectations unchanged.

2. **Require a passing entry naming each declared test file.** In `evidence_validator.cjs` `validateEvidence`, extend the existing 00183 declared block (lines 304-319) beside the filesChanged check: for each declared file, require at least one `tests[]` entry with status `passed` whose `name` or `command` (forward-slash normalized, leading `./` stripped) contains the normalized declared path, and otherwise push an error naming the file and the passing-entry requirement. Keep the plumbing in `sdw_run.cjs` `cmdTaskFinish` unchanged (turbo-only computation at lines 5478-5480, passed at line 5518) and keep the filesChanged error text. Update the 00183 accepted-evidence fixture in `tests/sdw_run_turbo.test.cjs` to record a passed entry naming `tests/turbo_regression.test.cjs` in its command, and update the 00186 `canonicalEvidence` fixture to record a passed entry naming `tests/turbo_exact.test.cjs`, without weakening any assertion: the first 00183 rejection still pins the filesChanged gate, and the 00186 rogue-file rejection still pins the write-set gate. Add cases for changed-but-untested (empty `tests[]`), a failed entry naming the file, a passed entry naming a different file, and passed entries naming the file in `name` only and in `command` only.
   Done when: `node --test tests/sdw_run_turbo.test.cjs tests/sdw_run_evidence_schema.test.cjs` passes, the changed-but-untested case rejects naming the declared file and the passing-entry requirement with the task left dispatched and no checkpoint tag, and the `name`-only and `command`-only passed cases are accepted on this gate.

3. **State the obligation in worker guidance.** Add the mandatory-deliverable rule to `implementation-rules.md` (spec-declared regression test files from ordered steps and the Exact-files list are deliverables to create or update and run), a focused-check sentence to `test-discipline.md` (run the declared test file itself; record the passed entry), and the passing-entry requirement to the `tests` bullet in `evidence-notes.md`. In `implementation_runner.cjs` `renderTaskPrompt`, when `task.declaredTestFiles` is non-empty, name those files in the rendered instructions (Scope Fence implementation branch, `IMPL_INSTRUCTIONS`, and the scoped `ROLE_PROHIBITION` rendered through `prohibited-actions.md`), state that the test-file prohibition is waived only for the named declared files, and reflect the requirement beside the `evidenceExample` tests shape following the existing conditional turbo-gate text pattern. Update the Step 4 evidence contract in `orchestrator_protocol.md` (filesChanged and tests bullets, lines 184-186). Recompute the implementation-prompt golden pin in `tests/sdw_run_prompt_templates.test.cjs` over `normalizePromptPaths` at every occurrence, leaving judge, reviewer, and fixer pins untouched.
   Done when: a `renderTaskPrompt` fixture carrying `declaredTestFiles` shows the declared paths, the mandatory create-or-update-and-run obligation, and the scoped prohibition in the instructions outside the `contextPrompt` guidance block, a fixture without the field shows none of it, and `node --test tests/sdw_run_prompt_templates.test.cjs tests/sdw_run_evidence_schema.test.cjs tests/sdw_00169_task_write_set.test.cjs` passes with the updated pin.

4. **Backfill the 00194 regression suite.** Add `tests/sdw_315_write_set_extension.test.cjs` pinning shipped 00194 behavior: `extractSpecReferencedTargetFiles` derives normative referenced files including endpoint, schema, and test-file paths; non-normative sections, fenced examples, prohibited clauses, command-like spans, the specification's own path, and `.sdw/state` paths stay excluded; `validateWriteSet` accepts a referenced-plus-declared extension and records it, rejects an unrelated file, an undeclared referenced file, and an empty-reason declaration by name, and rejects an implementation-task test file even when referenced and declared; `resolveDeclaredTargetFiles` returns the widened union including the widened set.
   Done when: `node --test tests/sdw_315_write_set_extension.test.cjs` passes on Node 22 standard library only, with one assertion set per behavior listed here.

5. **Backfill the 00195 regression suite.** Add `tests/sdw_00195_generator_authoring_clean.test.cjs` pinning shipped 00195 behavior: local `new` and tracker `import` scaffolds, with and without a source checklist, return only the allowed pending codes (`area2-acceptance-criteria`, `acceptance-criteria`, plus `invariants-scaffold` on tracker imports); structured complete input returns clean with zero errors and warnings; incomplete or non-EARS structured input refuses naming the missing-criteria code before any provider call; an Area 1/Area 2 pair sharing only generic document tokens passes while a pair sharing three non-generic tokens still reports `area-conflict`.
   Done when: `node --test tests/sdw_00195_generator_authoring_clean.test.cjs` passes deterministically with no network access, asserting exact codes rather than only a failing result.

6. **Regression sweep.** Run the focused suites and the full suite on Node 22; confirm the 00169 Exact-files coverage and write-set suites, the 00183 no-declaration cases, and the 00186 canonical-heading cases stay green; check `spec_standard.md` section 3 and README claims about the Exact-files declaration shape and update a claim only where it contradicts the new parser.
   Done when: the validation commands below pass, `npm test` passes on Node 22, and `node skills/sdw-rules/scripts/sdw_rules.cjs doctor` exits 0.

Exact files and symbols:

- `skills/sdw-run/scripts/dag_planner.cjs` (`extractExactFiles`, `normalizeExactFilePath`; consumers `resolveDeclaredTargetFiles` and `extractSpecReferencedTargetFiles` read-only)
- `skills/sdw-run/scripts/evidence_validator.cjs` (`validateEvidence` declared-file block; `validateWriteSet` read-only)
- `skills/sdw-run/scripts/sdw_run.cjs` (`declaredRegressionTestFiles`, `cmdTaskFinish` declared plumbing, turbo scoped exception text; read-mostly, alignment only)
- `skills/sdw-run/scripts/implementation_runner.cjs` (`renderTaskPrompt`, `evidenceExample`)
- `skills/sdw-run/templates/implementation-rules.md`
- `skills/sdw-run/templates/implementation-instructions.md`
- `skills/sdw-run/templates/test-discipline.md`
- `skills/sdw-run/templates/evidence-notes.md`
- `skills/sdw-run/templates/prohibited-actions.md` (rendered through the runner-supplied `ROLE_PROHIBITION` placeholder)
- `skills/sdw-run/references/orchestrator_protocol.md` (Step 4 evidence contract)
- `tests/sdw_00169_write_set_coverage.test.cjs`
- `tests/sdw_run_turbo.test.cjs`
- `tests/sdw_run_prompt_templates.test.cjs`
- `tests/sdw_315_write_set_extension.test.cjs` (new)
- `tests/sdw_00195_generator_authoring_clean.test.cjs` (new)
- Existing suites kept green: `tests/sdw_00169_task_write_set.test.cjs`, `tests/sdw_dag_spec_named_target_files.test.cjs`, `tests/sdw_dag_target_files.test.cjs`, `tests/sdw_run_runtime.test.cjs`, `tests/sdw_run_evidence_schema.test.cjs`, `tests/sdw_00169_dag_config_fixture.test.cjs`

### Acceptance Criteria

- AC1: When a specification declares Exact files with a plain label followed by a bullet or numbered list, the system shall return the declared paths in declaration order.
- AC2: The system shall strip parenthetical symbol hints from Exact-files list entries and return normalized project-relative paths.
- AC3: The system shall end Exact-files list parsing at the next heading or non-list block.
- AC4: When a specification uses the inline or heading Exact-files form, the system shall return the same declared paths as before this change.
- AC5: If turbo evidence leaves a spec-declared regression test file out of filesChanged, then the system shall reject the evidence naming that file.
- AC6: If turbo evidence changes a spec-declared regression test file without a passing tests entry naming it, then the system shall reject the evidence naming that file and the passing-entry requirement.
- AC7: When a passing tests entry names a spec-declared regression test file in its command or name and the evidence changes that file, the system shall pass the declared-file gate for that file.
- AC8: When a dispatched task carries declared regression test files, the system shall name those files in the rendered worker instructions.
- AC9: While a task carries declared regression test files, the system shall present each declared file as a mandatory deliverable requiring a passing tests entry.
- AC10: While a task carries declared regression test files, the system shall scope the implementation test-file prohibition to those declared files only.
- AC11: When a specification declares no regression test file or a run is not turbo, the system shall keep dispatch and task-finish behavior unchanged.
- AC12: The system shall pin the 00194 and 00195 backfill behaviors in tests/sdw_315_write_set_extension.test.cjs and tests/sdw_00195_generator_authoring_clean.test.cjs.
- AC13: The system shall pass the full npm test suite on Node 22.

## Invariants & Edge Cases

- Producers: `dagPlanner.extractExactFiles` produces the declared Exact-files set; `sdw_run.declaredRegressionTestFiles` filters it plus ordered-step files to test-pattern files; turbo task composition in `sdw_run.cjs` produces `declaredTestFiles`, `targetFiles`, and the scoped exception text; `renderTaskPrompt` produces the worker instructions; the worker produces `filesChanged` and `tests[]`; `validateEvidence` produces the declared-file rejections.
- Consumers: `resolveDeclaredTargetFiles` and the Step 3 Exact-files coverage decision (00169) and the finish-time Exact-files coverage block consume `extractExactFiles`; `cmdTaskFinish` passes `declaredTestFiles` into `validateEvidence` for turbo runs only; `checkpointTask` consumes accepted `filesChanged`; the Step 5 judge, Step 7 review, and Step 6 delivery consume the completed task record.
- Ordering keys: Exact-files paths are deduplicated in first-seen declaration order per form and normalized (forward slashes, no leading `./`, case-sensitive); `tests[]` entries are evaluated in array order; each declared file needs its own qualifying entry, and one entry whose command names two declared files satisfies both.
- Legacy data: specifications using the inline or heading forms parse identically; run states and task records written before this change keep their recorded fields, and finish recomputes declared files from the current specification text; delivered 00194/00195 code and records are read as they are, with their test files backfilled forward by this specification.
- Multi-attempt and failure-after-success: a declared-file rejection (either gate) leaves the task dispatched with no checkpoint commit or tag, and a corrected retry is evaluated fresh against the same declared set; after a successful finish the task accepts no further finish.
- Empty declaration: when no regression test file is declared, the validator block is skipped and turbo dispatch, prompts, and finish stay byte-identical to today (00183 AC3, 00186 AC3), including `tests: []` evidence.
- Non-turbo runs: `declaredTestFiles` is computed and passed only for turbo runs, so full-mode test-author segregation and the implementation test-file rejection are unchanged, including for a test file the specification declares.
- Passing-entry matching: name or command text is normalized before the containment check; `failed` and `skipped` entries naming the file, and passed entries naming a different file, do not qualify; the existing `tests[]` schema validation (non-empty name, status enum) still applies first in its own right.
- Parser boundaries: blank lines between the label and the first item and between items are skipped; the list ends at the next heading or the first non-blank non-list line, so a following Validation commands section (heading plus its own bullets) seeds nothing; an inline remainder on the label line keeps today's handling; root-file and symbol-token safeguards in `addFromSegment` and `normalizeExactFilePath` are retained rather than broadened.
- `noChange` and refine modes: empty-`filesChanged` allowances keep today's behavior; the strengthened check lives in the existing declared block reached with a non-empty changed set.
- Role segregation: an implementation task in full mode changing a test-pattern file stays rejected even when the specification declares it (00194 posture); the turbo exception exists only through the `declaredTestFiles` plumbing and names only the declared files.
- Prompt bytes: static template sentences change every rendered task prompt, so the golden implementation pin is recomputed over the normalized prompt; the conditional declared-file naming renders only when the task carries the declared list.
- Paths stay project-relative to the target root, and the parser keeps its `targetRoot` option for root-file existence checks; sandbox fence checks run ahead of this gate unchanged.

### Negative Scenarios

- Label-plus-bullets specification: pre-fix parsing returns an empty list; post-fix parsing returns every listed path in order.
- Exact-files list followed by a Validation commands heading and bullets: the validation paths are not declared.
- Declared file changed with `tests: []`: rejected naming the file and the passing-entry requirement, task stays dispatched, no checkpoint tag.
- Declared file changed with only a failed entry naming it, or a passed entry naming a different file: rejected the same way.
- Declared file absent from `filesChanged`: rejected naming the file (00183 behavior, now reached on canonical specs).
- Turbo specification with no declared test file: dispatch carries no `declaredTestFiles` field and evidence with `tests: []` still finishes.
- Non-turbo implementation task changing a spec-declared test file: still rejected by role segregation.
- Rendered prompt for a task without declared files: no declared-file obligation text and the unscoped prohibition stands.
- 00194 backfill: unrelated extension, missing declaration, and empty-reason declaration each reject by name; an implementation test file rejects even when referenced and declared.
- 00195 backfill: incomplete structured input refuses naming the missing-criteria code with no provider call; three shared non-generic tokens still report `area-conflict`.
- Inline-form and heading-form specifications: parse results unchanged, pinned by the existing 00169, 00186, and runtime suites.

### Validation commands

```bash
node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring .sdw/specs/00196-fix-sdw-run-enforce-spec-declared-test-o.md
node --test tests/sdw_00169_write_set_coverage.test.cjs tests/sdw_00169_task_write_set.test.cjs tests/sdw_dag_spec_named_target_files.test.cjs tests/sdw_dag_target_files.test.cjs tests/sdw_run_turbo.test.cjs tests/sdw_run_runtime.test.cjs tests/sdw_run_prompt_templates.test.cjs tests/sdw_run_evidence_schema.test.cjs tests/sdw_315_write_set_extension.test.cjs tests/sdw_00195_generator_authoring_clean.test.cjs
npm test
```

## Memory Reconciliation

- Consulted: `sdw-memory` query on 2026-12-21 for "spec generator synthesizeCanonicalSpec validation fails area-conflict scaffold" returned constitution/history hints and the trap `single-use-abstractions`; prior specifications 00131, 00169, 00183, 00194, and 00195 plus the code and tests named in the Prior Work Sweep were read.
- Fixed by this spec: n/a because no consulted trap describes the Exact-files parsing or declared-test gate defect; the constitution and history hints are applied through the parser-first, reuse-existing-plumbing design.
- Not fixed: the consulted trap `single-use-abstractions` stays a general design discipline. This specification honors it by extending `extractExactFiles` and the existing 00183 validator block instead of adding a per-shape helper or a new declaration syntax.
