# Run Retrospective: run-1798007160561-00204-sdw-monitor-readonly-cor

- **Specification:** 00204-sdw-monitor-readonly-core-and-router
- **Run status:** completed
- **State file:** `.sdw/state/run-1798007160561-00204-sdw-monitor-readonly-cor.state.json`
- **Artifact directory:** `.sdw/state/00204-sdw-monitor-readonly-core-and-router/run-1798007160561-00204-sdw-monitor-readonly-cor`
- **Generated at:** 2026-12-23T07:19:54.660Z

## Inputs

- `.sdw/state/00204-sdw-monitor-readonly-core-and-router/run-1798007160561-00204-sdw-monitor-readonly-cor/00204-sdw-monitor-readonly-core-and-router-step-2.md`
- `.sdw/state/00204-sdw-monitor-readonly-core-and-router/run-1798007160561-00204-sdw-monitor-readonly-cor/00204-sdw-monitor-readonly-core-and-router-step-3.md`
- `.sdw/state/00204-sdw-monitor-readonly-core-and-router/run-1798007160561-00204-sdw-monitor-readonly-cor/00204-sdw-monitor-readonly-core-and-router-step-5.md`
- `.sdw/state/00204-sdw-monitor-readonly-core-and-router/run-1798007160561-00204-sdw-monitor-readonly-cor/task-task-1-test.prompt.md`
- `.sdw/state/00204-sdw-monitor-readonly-core-and-router/run-1798007160561-00204-sdw-monitor-readonly-cor/task-task-1-test.evidence.json`
- `.sdw/state/00204-sdw-monitor-readonly-core-and-router/run-1798007160561-00204-sdw-monitor-readonly-cor/task-task-1-impl.prompt.md`
- `.sdw/state/00204-sdw-monitor-readonly-core-and-router/run-1798007160561-00204-sdw-monitor-readonly-cor/task-task-1-impl.evidence.json`
- `.sdw/state/00204-sdw-monitor-readonly-core-and-router/run-1798007160561-00204-sdw-monitor-readonly-cor/task-task-2-test.prompt.md`
- `.sdw/state/00204-sdw-monitor-readonly-core-and-router/run-1798007160561-00204-sdw-monitor-readonly-cor/task-task-2-test.evidence.json`
- `.sdw/state/00204-sdw-monitor-readonly-core-and-router/run-1798007160561-00204-sdw-monitor-readonly-cor/task-task-2-impl.prompt.md`
- `.sdw/state/00204-sdw-monitor-readonly-core-and-router/run-1798007160561-00204-sdw-monitor-readonly-cor/task-task-2-impl.evidence.json`
- `.sdw/state/00204-sdw-monitor-readonly-core-and-router/run-1798007160561-00204-sdw-monitor-readonly-cor/task-task-3-test.prompt.md`
- `.sdw/state/00204-sdw-monitor-readonly-core-and-router/run-1798007160561-00204-sdw-monitor-readonly-cor/task-task-3-test.evidence.json`
- `.sdw/state/00204-sdw-monitor-readonly-core-and-router/run-1798007160561-00204-sdw-monitor-readonly-cor/task-task-3-impl.prompt.md`
- `.sdw/state/00204-sdw-monitor-readonly-core-and-router/run-1798007160561-00204-sdw-monitor-readonly-cor/task-task-3-impl.evidence.json`
- `.sdw/state/00204-sdw-monitor-readonly-core-and-router/run-1798007160561-00204-sdw-monitor-readonly-cor/task-task-4-impl.prompt.md`
- `.sdw/state/00204-sdw-monitor-readonly-core-and-router/run-1798007160561-00204-sdw-monitor-readonly-cor/task-task-4-impl.evidence.json`
- `.sdw/state/00204-sdw-monitor-readonly-core-and-router/run-1798007160561-00204-sdw-monitor-readonly-cor/task-task-5-impl.prompt.md`
- `.sdw/state/00204-sdw-monitor-readonly-core-and-router/run-1798007160561-00204-sdw-monitor-readonly-cor/task-task-5-impl.evidence.json`
- `.sdw/state/00204-sdw-monitor-readonly-core-and-router/run-1798007160561-00204-sdw-monitor-readonly-cor/task-task-6-impl.prompt.md`
- `.sdw/state/00204-sdw-monitor-readonly-core-and-router/run-1798007160561-00204-sdw-monitor-readonly-cor/task-task-6-impl.evidence.json`
- `.sdw/state/00204-sdw-monitor-readonly-core-and-router/run-1798007160561-00204-sdw-monitor-readonly-cor/task-task-7-impl.prompt.md`
- `.sdw/state/00204-sdw-monitor-readonly-core-and-router/run-1798007160561-00204-sdw-monitor-readonly-cor/task-task-7-impl.evidence.json`
- `.sdw/state/00204-sdw-monitor-readonly-core-and-router/run-1798007160561-00204-sdw-monitor-readonly-cor/step-5-judge.prompt.md`
- `.sdw/state/00204-sdw-monitor-readonly-core-and-router/run-1798007160561-00204-sdw-monitor-readonly-cor/step-5-judge.verdict.json`

## Signals

### Timestamps

| Step | Name | Status | Started | Completed |
|---|---|---|---|---|
| 1 | derivation | skipped | 2026-12-23T06:26:00.595Z | 2026-12-23T06:26:00.607Z |
| 2 | refinement | completed | 2026-12-23T06:26:00.613Z | 2026-12-23T06:26:12.875Z |
| 3 | dag_generation | completed | 2026-12-23T06:26:12.879Z | 2026-12-23T06:26:13.157Z |
| 4 | implementation | completed | - | 2026-12-23T06:54:58.292Z |
| 5 | scoring | completed | 2026-12-23T06:54:58.370Z | 2026-12-23T06:56:42.929Z |
| 6 | delivery_commit | completed | 2026-12-23T06:56:45.506Z | 2026-12-23T06:56:45.738Z |
| 7 | code_review | completed | - | - |
| 8 | pr_preparation | completed | - | 2026-12-23T07:19:54.429Z |

### Retries

- Score iterations: 2
- Review iterations: 0
- Review rounds: 2
- Dispatch abandonments: 2

### Abandoned Dispatches

- `task-1-test` at 2026-12-23T06:26:29.987Z: Switching activeProfile to antigravity per user request (#steps.4.dispatch.abandonments[0])
- `task-1-test` at 2026-12-23T06:27:07.798Z: Clearing shadowing llmConfig overrides so activeProfile antigravity takes effect (#steps.4.dispatch.abandonments[1])

### Score Iterations

- Score: 10
- Minimum score: 10
- Passed: true
- Iterations: 2

### Gate Repairs

None recorded.

### Review Findings

- Total: 4
- Open: 0
- `CR-001` (info, unknown) at unknown path:1403 (#steps.7.output.findings[0])
- `CR-002` (info, unknown) at unknown path:10 (#steps.7.output.findings[1])
- `CR-003` (info, unknown) at unknown path:1 (#steps.7.output.findings[2])
- `CR-004` (info, unknown) at unknown path:311 (#steps.7.output.findings[3])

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
