user: ok import issue to spec and implement
assistant: importing issue 312 as spec 00193 and implementing it
tool: sdw-run run .sdw/specs/00193-us-312-fix-sdw-ship-pr-already-merged-o.md
assistant: task-1-test authored four red assertions reproducing the PR 306/311 shadowing
assistant: task-1-impl implemented active-over-merged precedence and headRefOid in github adapter
assistant: task-2-test authored AC4 latest-merged adapter tests
assistant: task-2-impl implemented latest-merged selection in the adapter
assistant: Step 4 gates passed and Step 5 judge scored 10/10
assistant: Step 7 review clean round 1
assistant: Step 8 shipped PR 313 and merged it
assistant: post-run npm test green 2459 pass on Node 22
