# Run Retrospective: run-1797960291252-00200-add-named-llm-configurat

- **Specification:** 00200-add-named-llm-configuration-profiles-def
- **Run status:** completed
- **State file:** `.sdw/state/run-1797960291252-00200-add-named-llm-configurat.state.json`
- **Artifact directory:** `.sdw/state/00200-add-named-llm-configuration-profiles-def/run-1797960291252-00200-add-named-llm-configurat`
- **Generated at:** 2026-12-22T19:02:18.486Z

## Inputs

- `.sdw/state/00200-add-named-llm-configuration-profiles-def/run-1797960291252-00200-add-named-llm-configurat/00200-add-named-llm-configuration-profiles-def-step-2.md`
- `.sdw/state/00200-add-named-llm-configuration-profiles-def/run-1797960291252-00200-add-named-llm-configurat/00200-add-named-llm-configuration-profiles-def-step-3.md`
- `.sdw/state/00200-add-named-llm-configuration-profiles-def/run-1797960291252-00200-add-named-llm-configurat/00200-add-named-llm-configuration-profiles-def-step-5.md`
- `.sdw/state/00200-add-named-llm-configuration-profiles-def/run-1797960291252-00200-add-named-llm-configurat/task-task-1-test.prompt.md`
- `.sdw/state/00200-add-named-llm-configuration-profiles-def/run-1797960291252-00200-add-named-llm-configurat/task-task-1-test.evidence.json`
- `.sdw/state/00200-add-named-llm-configuration-profiles-def/run-1797960291252-00200-add-named-llm-configurat/task-task-1-impl.prompt.md`
- `.sdw/state/00200-add-named-llm-configuration-profiles-def/run-1797960291252-00200-add-named-llm-configurat/task-task-1-impl.evidence.json`
- `.sdw/state/00200-add-named-llm-configuration-profiles-def/run-1797960291252-00200-add-named-llm-configurat/task-task-2-test.prompt.md`
- `.sdw/state/00200-add-named-llm-configuration-profiles-def/run-1797960291252-00200-add-named-llm-configurat/task-task-2-test.evidence.json`
- `.sdw/state/00200-add-named-llm-configuration-profiles-def/run-1797960291252-00200-add-named-llm-configurat/task-task-2-impl.prompt.md`
- `.sdw/state/00200-add-named-llm-configuration-profiles-def/run-1797960291252-00200-add-named-llm-configurat/task-task-2-impl.evidence.json`
- `.sdw/state/00200-add-named-llm-configuration-profiles-def/run-1797960291252-00200-add-named-llm-configurat/task-task-3-impl.prompt.md`
- `.sdw/state/00200-add-named-llm-configuration-profiles-def/run-1797960291252-00200-add-named-llm-configurat/task-task-3-impl.evidence.json`
- `.sdw/state/00200-add-named-llm-configuration-profiles-def/run-1797960291252-00200-add-named-llm-configurat/step-5-judge.prompt.md`
- `.sdw/state/00200-add-named-llm-configuration-profiles-def/run-1797960291252-00200-add-named-llm-configurat/step-5-judge.verdict.json`
- `/home/jone/.gemini/antigravity/brain/3edcbe83-0bd5-4786-8ff2-d40e079a4498/.system_generated/logs/transcript.jsonl` (transcript, 502 lines, host)

## Signals

### Timestamps

| Step | Name | Status | Started | Completed |
|---|---|---|---|---|
| 1 | derivation | skipped | 2026-12-22T17:24:52.366Z | 2026-12-22T17:24:52.369Z |
| 2 | refinement | completed | 2026-12-22T17:24:52.371Z | 2026-12-22T17:25:04.269Z |
| 3 | dag_generation | completed | 2026-12-22T17:25:04.273Z | - |
| 4 | implementation | completed | - | 2026-12-22T17:36:05.193Z |
| 5 | scoring | completed | 2026-12-22T17:36:14.630Z | 2026-12-22T17:38:08.486Z |
| 6 | delivery_commit | completed | 2026-12-22T17:38:09.031Z | 2026-12-22T17:38:09.359Z |
| 7 | code_review | completed | - | - |
| 8 | pr_preparation | completed | - | 2026-12-22T17:54:07.993Z |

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

- Total: 4
- Open: 0
- `CR-001` (info, unknown) at unknown path:2874 (#steps.7.output.findings[0])
- `CR-002` (info, unknown) at unknown path:6 (#steps.7.output.findings[1])
- `CR-003` (info, unknown) at unknown path:3375 (#steps.7.output.findings[2])
- `CR-004` (info, unknown) at unknown path:5 (#steps.7.output.findings[3])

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
