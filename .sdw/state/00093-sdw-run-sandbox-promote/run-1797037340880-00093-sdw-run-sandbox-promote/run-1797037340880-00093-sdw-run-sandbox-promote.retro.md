# Run Retrospective: run-1797037340880-00093-sdw-run-sandbox-promote

- **Specification:** 00093-sdw-run-sandbox-promote
- **Run status:** completed
- **State file:** `.sdw/state/run-1797037340880-00093-sdw-run-sandbox-promote.state.json`
- **Artifact directory:** `.sdw/state/00093-sdw-run-sandbox-promote/run-1797037340880-00093-sdw-run-sandbox-promote`
- **Generated at:** 2026-12-12T01:53:52.866Z

## Inputs

- `.sdw/state/00093-sdw-run-sandbox-promote/run-1797037340880-00093-sdw-run-sandbox-promote/00093-sdw-run-sandbox-promote-step-2.md`
- `.sdw/state/00093-sdw-run-sandbox-promote/run-1797037340880-00093-sdw-run-sandbox-promote/00093-sdw-run-sandbox-promote-step-3.md`
- `.sdw/state/00093-sdw-run-sandbox-promote/run-1797037340880-00093-sdw-run-sandbox-promote/00093-sdw-run-sandbox-promote-step-5.md`
- `.sdw/state/00093-sdw-run-sandbox-promote/run-1797037340880-00093-sdw-run-sandbox-promote/task-task-1-test.prompt.md`
- `.sdw/state/00093-sdw-run-sandbox-promote/run-1797037340880-00093-sdw-run-sandbox-promote/task-task-1-test.evidence.json`
- `.sdw/state/00093-sdw-run-sandbox-promote/run-1797037340880-00093-sdw-run-sandbox-promote/task-task-1-impl.prompt.md`
- `.sdw/state/00093-sdw-run-sandbox-promote/run-1797037340880-00093-sdw-run-sandbox-promote/task-task-1-impl.evidence.json`
- `.sdw/state/00093-sdw-run-sandbox-promote/run-1797037340880-00093-sdw-run-sandbox-promote/task-task-2-test.prompt.md`
- `.sdw/state/00093-sdw-run-sandbox-promote/run-1797037340880-00093-sdw-run-sandbox-promote/task-task-2-test.evidence.json`
- `.sdw/state/00093-sdw-run-sandbox-promote/run-1797037340880-00093-sdw-run-sandbox-promote/task-task-2-impl.prompt.md`
- `.sdw/state/00093-sdw-run-sandbox-promote/run-1797037340880-00093-sdw-run-sandbox-promote/task-task-2-impl.evidence.json`
- `.sdw/state/00093-sdw-run-sandbox-promote/run-1797037340880-00093-sdw-run-sandbox-promote/step-5-judge.prompt.md`
- `.sdw/state/00093-sdw-run-sandbox-promote/run-1797037340880-00093-sdw-run-sandbox-promote/step-5-judge.verdict.json`

## Signals

### Timestamps

| Step | Name | Status | Started | Completed |
|---|---|---|---|---|
| 1 | derivation | skipped | 2026-12-12T01:02:21.667Z | 2026-12-12T01:02:21.669Z |
| 2 | refinement | completed | 2026-12-12T01:02:21.671Z | 2026-12-12T01:02:21.681Z |
| 3 | dag_generation | completed | 2026-12-12T01:02:21.683Z | 2026-12-12T01:02:21.695Z |
| 4 | implementation | completed | - | 2026-12-12T01:22:02.200Z |
| 5 | scoring | completed | 2026-12-12T01:22:04.823Z | 2026-12-12T01:23:26.663Z |
| 6 | delivery_commit | completed | 2026-12-12T01:23:26.923Z | 2026-12-12T01:23:27.199Z |
| 7 | code_review | completed | - | - |
| 8 | pr_preparation | completed | - | 2026-12-12T01:53:52.745Z |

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

- Total: 2
- Open: 0
- `CR-001` (info, unknown) at unknown path:686 (#steps.7.output.findings[0])
- `CR-002` (info, unknown) at unknown path:984 (#steps.7.output.findings[1])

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
