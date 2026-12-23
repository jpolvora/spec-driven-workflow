# Run Retrospective: run-1797343859983-00153-affected-file-test-selec

- **Specification:** 00153-affected-file-test-selection-completion-
- **Run status:** completed
- **State file:** `.sdw/state/run-1797343859983-00153-affected-file-test-selec.state.json`
- **Artifact directory:** `.sdw/state/00153-affected-file-test-selection-completion-/run-1797343859983-00153-affected-file-test-selec`
- **Generated at:** 2026-12-15T15:48:20.224Z

## Inputs

- `.sdw/state/00153-affected-file-test-selection-completion-/run-1797343859983-00153-affected-file-test-selec/00153-affected-file-test-selection-completion--step-2.md`
- `.sdw/state/00153-affected-file-test-selection-completion-/run-1797343859983-00153-affected-file-test-selec/00153-affected-file-test-selection-completion--step-3.md`
- `.sdw/state/00153-affected-file-test-selection-completion-/run-1797343859983-00153-affected-file-test-selec/00153-affected-file-test-selection-completion--step-5.md`
- `.sdw/state/00153-affected-file-test-selection-completion-/run-1797343859983-00153-affected-file-test-selec/task-task-1-test.prompt.md`
- `.sdw/state/00153-affected-file-test-selection-completion-/run-1797343859983-00153-affected-file-selec/task-task-1-test.evidence.json`
- `.sdw/state/00153-affected-file-test-selection-completion-/run-1797343859983-00153-affected-file-test-selec/task-task-1-impl.prompt.md`
- `.sdw/state/00153-affected-file-test-selection-completion-/run-1797343859983-00153-affected-file-selec/task-task-1-impl.evidence.json`
- `.sdw/state/00153-affected-file-test-selection-completion-/run-1797343859983-00153-affected-file-test-selec/step-5-judge.prompt.md`

## Signals

### Timestamps

| Step | Name | Status | Started | Completed |
|---|---|---|---|---|
| 1 | derivation | skipped | 2026-12-15T14:11:00.930Z | 2026-12-15T14:11:00.936Z |
| 2 | refinement | completed | 2026-12-15T14:11:00.937Z | 2026-12-15T14:11:00.954Z |
| 3 | dag_generation | completed | 2026-12-15T14:11:00.956Z | 2026-12-15T14:11:00.973Z |
| 4 | implementation | completed | - | 2026-12-15T14:35:19.601Z |
| 5 | scoring | completed | 2026-12-15T14:35:22.472Z | 2026-12-15T14:36:39.297Z |
| 6 | delivery_commit | completed | 2026-12-15T14:36:39.715Z | 2026-12-15T14:36:40.035Z |
| 7 | code_review | completed | - | - |
| 8 | pr_preparation | completed | - | 2026-12-15T15:48:20.054Z |

### Retries

- Score iterations: 2
- Review iterations: 0
- Review rounds: 2
- Dispatch abandonments: 0

### Abandoned Dispatches

None recorded.

### Score Iterations

- Score: 10
- Minimum score: 9
- Passed: true
- Iterations: 2

### Gate Repairs

None recorded.

### Review Findings

- Total: 0
- Open: 0

### Unresolved Threads

- Active: 0
- Resolved: 0

### Missing Artifacts

- `.sdw/state/00153-affected-file-test-selection-completion-/run-1797343859983-00153-affected-file-test-selec/step-5-judge.verdict.json` (expected by `steps.5.output.judgeVerdictPath`): absent. Content was not read or synthesized.

### Transcripts

No repeated run invocation or unreadable transcript was found.

### Leftover Runs

No sibling run is open for this specification.

## Candidates

No candidates recorded. A report with signals and no candidates is valid.

Candidate contract: fields `id`, `title`, `severity`, `category`, `evidence`, `proposedChange`; severity critical|high|medium|low; category memory|harness-directive|reviewer-standard|automated-check|navigation-pointer|no-op-deletion.

## Excluded Inputs

None.
