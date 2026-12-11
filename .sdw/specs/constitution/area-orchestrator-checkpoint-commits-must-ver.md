# Area — orchestrator-checkpoint-commits-must-ver
<!-- sdw-constitution:managed area:orchestrator-checkpoint-commits-must-ver -->
## Current state

Orchestrator checkpoint commits must verify the run branch before committing.

Today task finish creates the per-task checkpoint commit on whatever branch is checked out. When a second session switches the shared checkout, accepted task work lands on the integration branch instead of the run feature branch, the feature branch stays empty, and Step 5 judges a zero-byte diff.

- When task finish accepts a task, the system shall assert that the checked-out branch equals the run feature branch recorded in run state before creating the checkpoint commit.
- If the checked-out branch differs from the run branch, then the system shall refuse the commit, leave the task dispatched, and exit non-zero naming both branches and the resume remedy.
- The system shall record the observed branch, the expected branch, and the refusal reason in steps[4].tasks[taskId].
- The system shall cover the guard with tests for a matching branch, a mismatched branch, and a detached HEAD.

### Design Intent

Establish deterministic architectural standards, test criteria, and automated verification boundaries for Orchestrator checkpoint commits must verify the run branch.

## Delivered by

| Prefix | Slug |
|---|---|
| 00063 | 00063-orchestrator-checkpoint-commits-must-ver |
<!-- /sdw-constitution:managed -->
