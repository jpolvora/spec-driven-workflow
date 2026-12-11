# Area — us-81-sdw-run-sync-spec-state-in-the-de
<!-- sdw-constitution:managed area:us-81-sdw-run-sync-spec-state-in-the-de -->
## Current state

A successful delivery currently leaves the run state split across two lifecycles and two manual steps.

**Specification state is not synced atomically.** In run `run-1793274991918-00041-us-20-versioned-spec-fil` (specification 00041), Step 6 committed the registry row as `completed` and Step 8 shipped the pull request, but the specification header stayed `ready-to-implement`. Closing that gap required a separate commit (`c3a02ec`), a direct push to `develop`, and an admin bypass of the branch ruleset.

**Registry rewrites destroy hand-written content.** The same run lost the "Lean-Core Cut (2026-10-25)" rationale block (20 lines) from `.sdw/specs/index.specs.md` because `sdw-spec status` and `sdw-spec sync` regenerate the file and discard every trailing section they do not own. The block had to be restored from git twice, and the delivery commit `0391fa1` shipped the deletion into `develop` (repaired in `147659b`).

**Shipping and merging are manual after a green run.** Steps 1-8 completed with score 10/10, review converged, and checks green, yet `sdw-ship-pr --push --poll-pr --merge` still had to be invoked by an operator afterwards.

The proposal is to make a successful delivery self-closing: fold the header and registry sync into the delivery commit, preserve content the registry writer does not own, and ship, converge, and merge autonomously when, and only when, every gate passed.

### Design Intent

Keep one transactional boundary per lifecycle concern. The registry and the specification header must move together with the code they describe, the writer must never destroy content it did not generate, and unattended delivery must remain fail-closed so no gate can be bypassed by automation.

### Prior Work Sweep

- `skills/sdw-run/scripts/sdw_run.cjs`: Step 6 creates the delivery commit from accepted evidence files plus `.sdw/specs/index.specs.md`; Step 8 delegates to `sdw-ship-pr` without `--merge`.
- `skills/sdw-spec/scripts/spec_index.cjs` and `skills/sdw-spec/scripts/spec_sync.cjs`: registry rendering owns the status definitions, the specification table, and the trailing newline; any other trailing section is discarded on rewrite.
- `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`: already supports `--poll-pr` and `--merge`, so autonomous delivery is a wiring problem rather than a new capability.
- Issue #81 records the observed failures above with commit evidence.

## Delivered by

| Prefix | Slug |
|---|---|
| 00071 | 00071-us-81-sdw-run-sync-spec-state-in-the-de |
<!-- /sdw-constitution:managed -->
