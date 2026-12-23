# Run Retrospective: run-1797384021121-00171-turbo-guardrail-snapshot

- **Specification:** 00171-turbo-guardrail-snapshot-docs-split-00159-b
- **Run status:** completed
- **State file:** `.sdw/state/run-1797384021121-00171-turbo-guardrail-snapshot.state.json`
- **Artifact directory:** `.sdw/state/00171-turbo-guardrail-snapshot-docs-split-00159-b/run-1797384021121-00171-turbo-guardrail-snapshot`
- **Generated at:** 2026-12-16T01:53:54.105Z

## Inputs

- `.sdw/state/00171-turbo-guardrail-snapshot-docs-split-00159-b/run-1797384021121-00171-turbo-guardrail-snapshot/00171-turbo-guardrail-snapshot-docs-split-00159-b-step-2.md`
- `.sdw/state/00171-turbo-guardrail-snapshot-docs-split-00159-b/run-1797384021121-00171-turbo-guardrail-snapshot/00171-turbo-guardrail-snapshot-docs-split-00159-b-step-3.md`
- `.sdw/state/00171-turbo-guardrail-snapshot-docs-split-00159-b/run-1797384021121-00171-turbo-guardrail-snapshot/00171-turbo-guardrail-snapshot-docs-split-00159-b-step-5.md`
- `.sdw/state/00171-turbo-guardrail-snapshot-docs-split-00159-b/run-1797384021121-00171-turbo-guardrail-snapshot/task-task-1-test.prompt.md`
- `.sdw/state/00171-turbo-guardrail-snapshot-docs-split-00159-b/run-1797384021121-00171-turbo-guardrail-snapshot/task-task-1-test.evidence.json`
- `.sdw/state/00171-turbo-guardrail-snapshot-docs-split-00159-b/run-1797384021121-00171-turbo-guardrail-snapshot/task-task-1-impl.prompt.md`
- `.sdw/state/00171-turbo-guardrail-snapshot-docs-split-00159-b/run-1797384021121-00171-turbo-guardrail-snapshot/task-task-1-impl.evidence.json`
- `.sdw/state/00171-turbo-guardrail-snapshot-docs-split-00159-b/run-1797384021121-00171-turbo-guardrail-snapshot/step-5-judge.prompt.md`
- `.sdw/state/00171-turbo-guardrail-snapshot-docs-split-00159-b/run-1797384021121-00171-turbo-guardrail-snapshot/step-5-judge.verdict.json`

## Signals

### Timestamps

| Step | Name | Status | Started | Completed |
|---|---|---|---|---|
| 1 | derivation | skipped | 2026-12-16T01:20:22.111Z | 2026-12-16T01:20:22.114Z |
| 2 | refinement | completed | 2026-12-16T01:20:22.116Z | 2026-12-16T01:20:22.125Z |
| 3 | dag_generation | completed | 2026-12-16T01:20:22.127Z | 2026-12-16T01:20:22.150Z |
| 4 | implementation | completed | - | 2026-12-16T01:33:12.892Z |
| 5 | scoring | completed | 2026-12-16T01:33:15.732Z | 2026-12-16T01:34:41.626Z |
| 6 | delivery_commit | completed | 2026-12-16T01:34:42.115Z | 2026-12-16T01:34:42.459Z |
| 7 | code_review | completed | - | - |
| 8 | pr_preparation | completed | - | 2026-12-16T01:53:53.923Z |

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
- `CR-001` (info, unknown) at unknown path:613 (#steps.7.output.findings[0])
- `CR-002` (info, unknown) at unknown path:745 (#steps.7.output.findings[1])
- `CR-003` (info, unknown) at unknown path:376 (#steps.7.output.findings[2])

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
