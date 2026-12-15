# Area — sdw-ship-pr
<!-- sdw-constitution:managed area:sdw-ship-pr -->
## Current state

<!-- sdw-constitution:agent-state area:sdw-ship-pr -->
<!-- synthesized-through: 102 -->
`sdw-ship-pr` owns the delivery tail: pre-PR verification gates, branch publishing,
pull-request creation or reuse, check polling, review-thread convergence, and merge
handoff.

- It runs standalone or as the `sdw-run` Step 8 delegate, carrying the active run id and
  specification slug into its gates and evidence.
- Pre-PR gates execute configured commands plus build and test requirements, scan the
  worktree for leaked out-of-scope files, and fail shipping on a failing gate.
- A run-state gate refuses to ship a run whose conformance score never passed or whose
  review never ran, reading the run evidence shipping is asked to trust.
- Prepare obligations discovered in consumer project documentation are surfaced as gates
  with their evidence, so documented local prerequisites are satisfied before publishing
  instead of after.
- When `constitution.enabled` is true, the gate runs `sdw-project update --spec <slug>`
  and the changed constitution files enter the delivery commit before push; when
  disabled, the gate writes nothing.
- Branch publishing and pull-request submission honor `pushDelivery` and `scmProvider`,
  including the `none` provider, which skips remote creation while still reporting the
  local gate board.
- `list-threads` prints full review-thread content (every comment body, author, and
  timestamp), and the fixer input carries that same full thread content to remediation.
- Review convergence polls checks and threads, delegates fixes to `sdw-fixer`, posts
  resolution comments for fixed threads, and converges when tests and review pass with
  no thread open.
- The closing-reference gate verifies that the pull-request body carries the imported
  tracker closing keyword exactly once before the pull request can merge-close its
  source item.
- Convergence never declares success or merges before CI checks reach a terminal
  state; a passing snapshot while checks are still running is not success.
- Resolution comments attribute the acting agent's canonical model, resolved through
  the shared role/envelope resolution; when no identity is detected the footer renders
  `LLM model: unknown - maybe <id> (detected in config.json)`, never a skill sentinel
  and never omitted.
- The GitHub native check watch derives Actions runs from the check rollup and
  bounds every watch with a timeout, falling back to bounded polling when no
  run watches successfully (00128); Azure DevOps always uses the bounded poll
  fallback, and Gitea is not a supported provider.
- Convergence waits emit segmented progress logging in both native-watch and
  poll modes, so healthy long waits never look like hangs (00132).
- PR-check waits map the `gh pr checks --json` buckets (`pass`, `fail`,
  `pending`, `skipping`, `cancel`) explicitly, and an empty or malformed
  (bucket-missing) rollup fails loudly after bounded retries with the raw
  output and stderr attached, in native-watch, bounded-poll, and merge-settle
  modes, instead of looping as pending (00137).
<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00024 | SDW Ship PR Skill — Standalone Delivery, SCM Submission, and Review Convergence |
| 00050 | sdw-ship-pr native pre-PR enforcement: gate shipping on run-state evidence and discovered consumer prepare obligations |
| 00059 | SDW Review Thread Fidelity — Full Thread Content in list-threads and the Fixer Input |
| 00099 | sdw-ship-pr convergence declares success before CI checks finish |
| 00108 | Retro RETRO-002: sdw-ship-pr merge must wait for required checks to settle (auto-merge semantics) |
| 00125 | sdw-ship-pr resolution comments show 'LLM model: sdw-ship-pr' instead of acting agent canonical model |
| 00128 | sdw-ship-pr native check watch never associates Actions runs on gh without pr checks --json and can block unbounded on a queued run |
| 00132 | sdw-ship-pr: convergence waits log no progress, so healthy native-watch and poll waits look like hangs |
| 00137 | fix: PR-check wait job must terminate on empty/malformed check rollup, not loop unbounded |
<!-- /sdw-constitution:managed -->
