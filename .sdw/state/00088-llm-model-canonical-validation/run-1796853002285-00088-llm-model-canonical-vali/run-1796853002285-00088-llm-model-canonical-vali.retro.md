# Run Retrospective: run-1796853002285-00088-llm-model-canonical-vali

- **Specification:** 00088-llm-model-canonical-validation
- **Run status:** completed
- **State file:** `.sdw/state/run-1796853002285-00088-llm-model-canonical-vali.state.json`
- **Artifact directory:** `.sdw/state/00088-llm-model-canonical-validation/run-1796853002285-00088-llm-model-canonical-vali`
- **Generated at:** 2026-12-09T22:44:49.198Z

## Inputs

- `.sdw/state/00088-llm-model-canonical-validation/run-1796853002285-00088-llm-model-canonical-vali/00088-llm-model-canonical-validation-step-2.md`
- `.sdw/state/00088-llm-model-canonical-validation/run-1796853002285-00088-llm-model-canonical-vali/00088-llm-model-canonical-validation-step-3.md`
- `.sdw/state/00088-llm-model-canonical-validation/run-1796853002285-00088-llm-model-canonical-vali/00088-llm-model-canonical-validation-step-5.md`
- `.sdw/state/00088-llm-model-canonical-validation/run-1796853002285-00088-llm-model-canonical-vali/task-task-1-test.prompt.md`
- `.sdw/state/00088-llm-model-canonical-validation/run-1796853002285-00088-llm-model-canonical-vali/task-task-1-test.evidence.json`
- `.sdw/state/00088-llm-model-canonical-validation/run-1796853002285-00088-llm-model-canonical-vali/task-task-1-impl.prompt.md`
- `.sdw/state/00088-llm-model-canonical-validation/run-1796853002285-00088-llm-model-canonical-vali/task-task-1-impl.evidence.json`
- `.sdw/state/00088-llm-model-canonical-validation/run-1796853002285-00088-llm-model-canonical-vali/task-task-2-test.prompt.md`
- `.sdw/state/00088-llm-model-canonical-validation/run-1796853002285-00088-llm-model-canonical-vali/task-task-2-test.evidence.json`
- `.sdw/state/00088-llm-model-canonical-validation/run-1796853002285-00088-llm-model-canonical-vali/task-task-2-impl.prompt.md`
- `.sdw/state/00088-llm-model-canonical-validation/run-1796853002285-00088-llm-model-canonical-vali/task-task-2-impl.evidence.json`
- `.sdw/state/00088-llm-model-canonical-validation/run-1796853002285-00088-llm-model-canonical-vali/step-5-judge.prompt.md`
- `.sdw/state/00088-llm-model-canonical-validation/run-1796853002285-00088-llm-model-canonical-vali/step-5-judge.verdict.json`

## Signals

### Timestamps

| Step | Name | Status | Started | Completed |
|---|---|---|---|---|
| 1 | derivation | skipped | 2026-12-09T21:50:03.068Z | 2026-12-09T21:50:03.071Z |
| 2 | refinement | completed | 2026-12-09T21:50:03.072Z | 2026-12-09T21:50:03.080Z |
| 3 | dag_generation | completed | 2026-12-09T21:50:03.081Z | 2026-12-09T21:50:03.088Z |
| 4 | implementation | completed | - | 2026-12-09T22:18:46.896Z |
| 5 | scoring | completed | 2026-12-09T22:18:53.559Z | 2026-12-09T22:23:54.824Z |
| 6 | delivery_commit | completed | 2026-12-09T22:23:54.991Z | 2026-12-09T22:23:55.203Z |
| 7 | code_review | completed | - | - |
| 8 | pr_preparation | completed | - | 2026-12-09T22:44:48.299Z |

### Retries

- Score iterations: 2
- Review iterations: 0
- Review rounds: 2
- Dispatch abandonments: 0

### Abandoned Dispatches

None recorded.

### Score Iterations

- Score: 10
- Minimum score: 8
- Passed: true
- Iterations: 2

### Gate Repairs

None recorded.

### Review Findings

- Total: 3
- Open: 0
- `CR-201` (info, unknown) at unknown path:1563 (#steps.7.output.findings[0])
- `CR-202` (info, unknown) at unknown path:412 (#steps.7.output.findings[1])
- `CR-203` (info, unknown) at unknown path:1656 (#steps.7.output.findings[2])

### Unresolved Threads

- Active: 0
- Resolved: 0

### Missing Artifacts

Every declared artifact is present.

### Transcripts

No repeated run invocation or unreadable transcript was found.

### Leftover Runs

No sibling run is open for this specification.

## Candidates

No candidates recorded. A report with signals and no candidates is valid.

Candidate contract: fields `id`, `title`, `severity`, `category`, `evidence`, `proposedChange`; severity critical|high|medium|low; category memory|harness-directive|reviewer-standard|automated-check|navigation-pointer|no-op-deletion.

## Excluded Inputs

None.
