# Run Retrospective: run-1797352175874-00157-autoload-apply-insertion

- **Specification:** 00157-autoload-apply-insertion-idempotence-and
- **Run status:** completed
- **State file:** `.sdw/state/run-1797352175874-00157-autoload-apply-insertion.state.json`
- **Artifact directory:** `.sdw/state/00157-autoload-apply-insertion-idempotence-and/run-1797352175874-00157-autoload-apply-insertion`
- **Generated at:** 2026-12-15T17:36:11.591Z

## Inputs

- `.sdw/state/00157-autoload-apply-insertion-idempotence-and/run-1797352175874-00157-autoload-apply-insertion/00157-autoload-apply-insertion-idempotence-and-step-2.md`
- `.sdw/state/00157-autoload-apply-insertion-idempotence-and/run-1797352175874-00157-autoload-apply-insertion/00157-autoload-apply-insertion-idempotence-and-step-3.md`
- `.sdw/state/00157-autoload-apply-insertion-idempotence-and/run-1797352175874-00157-autoload-apply-insertion/00157-autoload-apply-insertion-idempotence-and-step-5.md`
- `.sdw/state/00157-autoload-apply-insertion-idempotence-and/run-1797352175874-00157-autoload-apply-insertion/task-task-1-test.prompt.md`
- `.sdw/state/00157-autoload-apply-insertion-idempotence-and/run-1797352175874-00157-autoload-apply-insertion/task-task-1-test.evidence.json`
- `.sdw/state/00157-autoload-apply-insertion-idempotence-and/run-1797352175874-00157-autoload-apply-insertion/task-task-1-impl.prompt.md`
- `.sdw/state/00157-autoload-apply-insertion-idempotence-and/run-1797352175874-00157-autoload-apply-insertion/task-task-1-impl.evidence.json`
- `.sdw/state/00157-autoload-apply-insertion-idempotence-and/run-1797352175874-00157-autoload-apply-insertion/step-5-judge.prompt.md`
- `.sdw/state/00157-autoload-apply-insertion-idempotence-and/run-1797352175874-00157-autoload-apply-insertion/step-5-judge.verdict.json`

## Signals

### Timestamps

| Step | Name | Status | Started | Completed |
|---|---|---|---|---|
| 1 | derivation | skipped | 2026-12-15T16:29:36.747Z | 2026-12-15T16:29:36.752Z |
| 2 | refinement | completed | 2026-12-15T16:29:36.754Z | 2026-12-15T16:29:36.767Z |
| 3 | dag_generation | completed | 2026-12-15T16:29:36.769Z | 2026-12-15T16:29:36.789Z |
| 4 | implementation | completed | - | 2026-12-15T16:45:21.143Z |
| 5 | scoring | completed | 2026-12-15T16:45:50.908Z | 2026-12-15T16:46:22.077Z |
| 6 | delivery_commit | completed | 2026-12-15T16:46:22.517Z | 2026-12-15T16:46:22.849Z |
| 7 | code_review | completed | - | - |
| 8 | pr_preparation | completed | - | 2026-12-15T17:36:11.416Z |

### Retries

- Score iterations: 2
- Review iterations: 0
- Review rounds: 3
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
