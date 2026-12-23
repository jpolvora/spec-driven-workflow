# Run Retrospective: run-1796850562291-00087-repair-skill-eval-gate

- **Specification:** 00087-repair-skill-eval-gate
- **Run status:** completed
- **State file:** `.sdw/state/run-1796850562291-00087-repair-skill-eval-gate.state.json`
- **Artifact directory:** `.sdw/state/00087-repair-skill-eval-gate/run-1796850562291-00087-repair-skill-eval-gate`
- **Generated at:** 2026-12-09T21:49:30.394Z

## Inputs

- `.sdw/state/00087-repair-skill-eval-gate/run-1796850562291-00087-repair-skill-eval-gate/00087-repair-skill-eval-gate-step-2.md`
- `.sdw/state/00087-repair-skill-eval-gate/run-1796850562291-00087-repair-skill-eval-gate/00087-repair-skill-eval-gate-step-3.md`
- `.sdw/state/00087-repair-skill-eval-gate/run-1796850562291-00087-repair-skill-eval-gate/00087-repair-skill-eval-gate-step-5.md`
- `.sdw/state/00087-repair-skill-eval-gate/run-1796850562291-00087-repair-skill-eval-gate/task-task-1-test.prompt.md`
- `.sdw/state/00087-repair-skill-eval-gate/run-1796850562291-00087-repair-skill-eval-gate/task-task-1-test.evidence.json`
- `.sdw/state/00087-repair-skill-eval-gate/run-1796850562291-00087-repair-skill-eval-gate/task-task-1-impl.prompt.md`
- `.sdw/state/00087-repair-skill-eval-gate/run-1796850562291-00087-repair-skill-eval-gate/task-task-1-impl.evidence.json`
- `.sdw/state/00087-repair-skill-eval-gate/run-1796850562291-00087-repair-skill-eval-gate/task-task-2-test.prompt.md`
- `.sdw/state/00087-repair-skill-eval-gate/run-1796850562291-00087-repair-skill-eval-gate/task-task-2-test.evidence.json`
- `.sdw/state/00087-repair-skill-eval-gate/run-1796850562291-00087-repair-skill-eval-gate/task-task-2-impl.prompt.md`
- `.sdw/state/00087-repair-skill-eval-gate/run-1796850562291-00087-repair-skill-eval-gate/task-task-2-impl.evidence.json`
- `.sdw/state/00087-repair-skill-eval-gate/run-1796850562291-00087-repair-skill-eval-gate/step-5-judge.prompt.md`
- `.sdw/state/00087-repair-skill-eval-gate/run-1796850562291-00087-repair-skill-eval-gate/step-5-judge.verdict.json`

## Signals

### Timestamps

| Step | Name | Status | Started | Completed |
|---|---|---|---|---|
| 1 | derivation | skipped | 2026-12-09T21:09:22.987Z | 2026-12-09T21:09:22.990Z |
| 2 | refinement | completed | 2026-12-09T21:09:22.991Z | 2026-12-09T21:09:22.998Z |
| 3 | dag_generation | completed | 2026-12-09T21:09:22.999Z | 2026-12-09T21:09:23.006Z |
| 4 | implementation | completed | - | 2026-12-09T21:29:22.095Z |
| 5 | scoring | completed | 2026-12-09T21:29:30.335Z | 2026-12-09T21:31:32.440Z |
| 6 | delivery_commit | completed | 2026-12-09T21:31:32.595Z | 2026-12-09T21:31:32.802Z |
| 7 | code_review | completed | - | - |
| 8 | pr_preparation | completed | - | 2026-12-09T21:49:28.544Z |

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
- `CR-005` (info, unknown) at unknown path:2036 (#steps.7.output.findings[0])
- `CR-006` (info, unknown) at unknown path:11 (#steps.7.output.findings[1])
- `CR-007` (info, unknown) at unknown path:187 (#steps.7.output.findings[2])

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
