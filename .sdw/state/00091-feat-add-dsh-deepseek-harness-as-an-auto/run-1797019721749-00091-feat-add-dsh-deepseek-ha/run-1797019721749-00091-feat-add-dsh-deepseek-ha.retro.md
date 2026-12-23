# Run Retrospective: run-1797019721749-00091-feat-add-dsh-deepseek-ha

- **Specification:** 00091-feat-add-dsh-deepseek-harness-as-an-auto
- **Run status:** completed
- **State file:** `.sdw/state/run-1797019721749-00091-feat-add-dsh-deepseek-ha.state.json`
- **Artifact directory:** `.sdw/state/00091-feat-add-dsh-deepseek-harness-as-an-auto/run-1797019721749-00091-feat-add-dsh-deepseek-ha`
- **Generated at:** 2026-12-11T20:27:05.072Z

## Inputs

- `.sdw/state/00091-feat-add-dsh-deepseek-harness-as-an-auto/run-1797019721749-00091-feat-add-dsh-deepseek-ha/00091-feat-add-dsh-deepseek-harness-as-an-auto-step-2.md`
- `.sdw/state/00091-feat-add-dsh-deepseek-harness-as-an-auto/run-1797019721749-00091-feat-add-dsh-deepseek-ha/00091-feat-add-dsh-deepseek-harness-as-an-auto-step-3.md`
- `.sdw/state/00091-feat-add-dsh-deepseek-harness-as-an-auto/run-1797019721749-00091-feat-add-dsh-deepseek-ha/00091-feat-add-dsh-deepseek-harness-as-an-auto-step-5.md`
- `.sdw/state/00091-feat-add-dsh-deepseek-harness-as-an-auto/run-1797019721749-00091-feat-add-dsh-deepseek-ha/task-task-1-test.prompt.md`
- `.sdw/state/00091-feat-add-dsh-deepseek-harness-as-an-auto/run-1797019721749-00091-feat-add-dsh-deepseek-ha/task-task-1-test.evidence.json`
- `.sdw/state/00091-feat-add-dsh-deepseek-harness-as-an-auto/run-1797019721749-00091-feat-add-dsh-deepseek-ha/task-task-1-impl.prompt.md`
- `.sdw/state/00091-feat-add-dsh-deepseek-harness-as-an-auto/run-1797019721749-00091-feat-add-dsh-deepseek-ha/task-task-1-impl.evidence.json`
- `.sdw/state/00091-feat-add-dsh-deepseek-harness-as-an-auto/run-1797019721749-00091-feat-add-dsh-deepseek-ha/task-task-2-test.prompt.md`
- `.sdw/state/00091-feat-add-dsh-deepseek-harness-as-an-auto/run-1797019721749-00091-feat-add-dsh-deepseek-ha/task-task-2-test.evidence.json`
- `.sdw/state/00091-feat-add-dsh-deepseek-harness-as-an-auto/run-1797019721749-00091-feat-add-dsh-deepseek-ha/task-task-2-impl.prompt.md`
- `.sdw/state/00091-feat-add-dsh-deepseek-harness-as-an-auto/run-1797019721749-00091-feat-add-dsh-deepseek-ha/task-task-2-impl.evidence.json`
- `.sdw/state/00091-feat-add-dsh-deepseek-harness-as-an-auto/run-1797019721749-00091-feat-add-dsh-deepseek-ha/step-5-judge.prompt.md`
- `.sdw/state/00091-feat-add-dsh-deepseek-harness-as-an-auto/run-1797019721749-00091-feat-add-dsh-deepseek-ha/step-5-judge.verdict.json`

## Signals

### Timestamps

| Step | Name | Status | Started | Completed |
|---|---|---|---|---|
| 1 | derivation | skipped | 2026-12-11T20:08:41.755Z | 2026-12-11T20:08:41.758Z |
| 2 | refinement | completed | 2026-12-11T20:08:41.760Z | 2026-12-11T20:08:41.768Z |
| 3 | dag_generation | completed | 2026-12-11T20:08:41.769Z | 2026-12-11T20:08:41.779Z |
| 4 | implementation | completed | - | 2026-12-11T20:21:56.629Z |
| 5 | scoring | completed | 2026-12-11T20:21:56.697Z | 2026-12-11T20:23:28.744Z |
| 6 | delivery_commit | completed | 2026-12-11T20:23:29.012Z | 2026-12-11T20:23:29.222Z |
| 7 | code_review | completed | - | - |
| 8 | pr_preparation | completed | - | 2026-12-11T20:27:04.957Z |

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

- Total: 1
- Open: 0
- `CR-001` (info, unknown) at unknown path:135 (#steps.7.output.findings[0])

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
