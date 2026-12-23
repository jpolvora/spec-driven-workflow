# Run Retrospective: run-1797381848090-00170-turbo-guardrail-resoluti

- **Specification:** 00170-turbo-guardrail-resolution-split-00159-a
- **Run status:** completed
- **State file:** `.sdw/state/run-1797381848090-00170-turbo-guardrail-resoluti.state.json`
- **Artifact directory:** `.sdw/state/00170-turbo-guardrail-resolution-split-00159-a/run-1797381848090-00170-turbo-guardrail-resoluti`
- **Generated at:** 2026-12-16T01:20:11.211Z

## Inputs

- `.sdw/state/00170-turbo-guardrail-resolution-split-00159-a/run-1797381848090-00170-turbo-guardrail-resoluti/00170-turbo-guardrail-resolution-split-00159-a-step-2.md`
- `.sdw/state/00170-turbo-guardrail-resolution-split-00159-a/run-1797381848090-00170-turbo-guardrail-resoluti/00170-turbo-guardrail-resolution-split-00159-a-step-3.md`
- `.sdw/state/00170-turbo-guardrail-resolution-split-00159-a/run-1797381848090-00170-turbo-guardrail-resoluti/00170-turbo-guardrail-resolution-split-00159-a-step-5.md`
- `.sdw/state/00170-turbo-guardrail-resolution-split-00159-a/run-1797381848090-00170-turbo-guardrail-resoluti/task-task-1-test.prompt.md`
- `.sdw/state/00170-turbo-guardrail-resolution-split-00159-a/run-1797381848090-00170-turbo-guardrail-resoluti/task-task-1-test.evidence.json`
- `.sdw/state/00170-turbo-guardrail-resolution-split-00159-a/run-1797381848090-00170-turbo-guardrail-resoluti/task-task-1-impl.prompt.md`
- `.sdw/state/00170-turbo-guardrail-resolution-split-00159-a/run-1797381848090-00170-turbo-guardrail-resoluti/task-task-1-impl.evidence.json`
- `.sdw/state/00170-turbo-guardrail-resolution-split-00159-a/run-1797381848090-00170-turbo-guardrail-resoluti/step-5-judge.prompt.md`
- `.sdw/state/00170-turbo-guardrail-resolution-split-00159-a/run-1797381848090-00170-turbo-guardrail-resoluti/step-5-judge.verdict.json`

## Signals

### Timestamps

| Step | Name | Status | Started | Completed |
|---|---|---|---|---|
| 1 | derivation | skipped | 2026-12-16T00:44:09.015Z | 2026-12-16T00:44:09.018Z |
| 2 | refinement | completed | 2026-12-16T00:44:09.020Z | 2026-12-16T00:44:09.032Z |
| 3 | dag_generation | completed | 2026-12-16T00:44:09.034Z | 2026-12-16T00:44:09.051Z |
| 4 | implementation | completed | - | 2026-12-16T00:54:19.956Z |
| 5 | scoring | completed | 2026-12-16T00:54:22.838Z | 2026-12-16T00:55:56.113Z |
| 6 | delivery_commit | completed | 2026-12-16T00:55:56.593Z | 2026-12-16T00:55:56.919Z |
| 7 | code_review | completed | - | - |
| 8 | pr_preparation | completed | - | 2026-12-16T01:20:11.050Z |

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

- Total: 3
- Open: 0
- `CR-004` (info, unknown) at unknown path:243 (#steps.7.output.findings[0])
- `CR-005` (info, unknown) at unknown path:74 (#steps.7.output.findings[1])
- `CR-006` (info, unknown) at unknown path:60 (#steps.7.output.findings[2])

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
