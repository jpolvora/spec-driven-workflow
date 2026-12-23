# Run Retrospective: run-1797389518236-00172-scm-issue-create-two-lay

- **Specification:** 00172-scm-issue-create-two-layer-active-routing-split-00160-a
- **Run status:** completed
- **State file:** `.sdw/state/run-1797389518236-00172-scm-issue-create-two-lay.state.json`
- **Artifact directory:** `.sdw/state/00172-scm-issue-create-two-layer-active-routing-split-00160-a/run-1797389518236-00172-scm-issue-create-two-lay`
- **Generated at:** 2026-12-16T07:49:17.259Z

## Inputs

- `.sdw/state/00172-scm-issue-create-two-layer-active-routing-split-00160-a/run-1797389518236-00172-scm-issue-create-two-lay/00172-scm-issue-create-two-layer-active-routing-split-00160-a-step-2.md`
- `.sdw/state/00172-scm-issue-create-two-layer-active-routing-split-00160-a/run-1797389518236-00172-scm-issue-create-two-lay/00172-scm-issue-create-two-layer-active-routing-split-00160-a-step-3.md`
- `.sdw/state/00172-scm-issue-create-two-layer-active-routing-split-00160-a/run-1797389518236-00172-scm-issue-create-two-lay/00172-scm-issue-create-two-layer-active-routing-split-00160-a-step-5.md`
- `.sdw/state/00172-scm-issue-create-two-layer-active-routing-split-00160-a/run-1797389518236-00172-scm-issue-create-two-lay/task-task-1-test.prompt.md`
- `.sdw/state/00172-scm-issue-create-two-layer-active-routing-split-00160-a/run-1797389518236-00172-scm-issue-create-two-lay/task-task-1-test.evidence.json`
- `.sdw/state/00172-scm-issue-create-two-layer-active-routing-split-00160-a/run-1797389518236-00172-scm-issue-create-two-lay/task-task-1-impl.prompt.md`
- `.sdw/state/00172-scm-issue-create-two-layer-active-routing-split-00160-a/run-1797389518236-00172-scm-issue-create-two-lay/task-task-1-impl.evidence.json`
- `.sdw/state/00172-scm-issue-create-two-layer-active-routing-split-00160-a/run-1797389518236-00172-scm-issue-create-two-lay/task-task-2-test.prompt.md`
- `.sdw/state/00172-scm-issue-create-two-layer-active-routing-split-00160-a/run-1797389518236-00172-scm-issue-create-two-lay/task-task-2-test.evidence.json`
- `.sdw/state/00172-scm-issue-create-two-layer-active-routing-split-00160-a/run-1797389518236-00172-scm-issue-create-two-lay/task-task-2-impl.prompt.md`
- `.sdw/state/00172-scm-issue-create-two-layer-active-routing-split-00160-a/run-1797389518236-00172-scm-issue-create-two-lay/task-task-2-impl.evidence.json`
- `.sdw/state/00172-scm-issue-create-two-layer-active-routing-split-00160-a/run-1797389518236-00172-scm-issue-create-two-lay/step-5-judge.prompt.md`
- `.sdw/state/00172-scm-issue-create-two-layer-active-routing-split-00160-a/run-1797389518236-00172-scm-issue-create-two-lay/step-5-judge.verdict.json`

## Signals

### Timestamps

| Step | Name | Status | Started | Completed |
|---|---|---|---|---|
| 1 | derivation | skipped | 2026-12-16T02:51:59.162Z | 2026-12-16T02:51:59.166Z |
| 2 | refinement | completed | 2026-12-16T02:51:59.169Z | 2026-12-16T02:51:59.180Z |
| 3 | dag_generation | completed | 2026-12-16T02:51:59.181Z | 2026-12-16T02:51:59.197Z |
| 4 | implementation | completed | - | 2026-12-16T03:11:57.889Z |
| 5 | scoring | completed | 2026-12-16T03:12:00.433Z | 2026-12-16T03:27:06.786Z |
| 6 | delivery_commit | completed | 2026-12-16T03:27:07.276Z | 2026-12-16T03:27:07.673Z |
| 7 | code_review | completed | - | - |
| 8 | pr_preparation | completed | - | 2026-12-16T07:49:17.072Z |

### Retries

- Score iterations: 4
- Review iterations: 0
- Review rounds: 2
- Dispatch abandonments: 0

### Abandoned Dispatches

None recorded.

### Score Iterations

- Score: 10
- Minimum score: 9
- Passed: true
- Iterations: 4

### Gate Repairs

None recorded.

### Review Findings

- Total: 1
- Open: 0
- `CR-006` (info, unknown) at unknown path:500 (#steps.7.output.findings[0])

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
