# Area — sdw-branching-strategy
<!-- sdw-constitution:managed area:sdw-branching-strategy -->
## Current state

SDW assumes a single branch model today. `sdw-orch` creates `feature/{slug}` from the checked-out branch, `sdw-ship-pr` resolves the pull request base from `origin/HEAD` or an undocumented `config.baseBranch`, and nothing synchronizes the repository after a pull request merges. Repositories differ: some deliver straight to `main` (trunk-based, GitHub flow), some use `develop` as a staging lane and `master` as production, some merge feature branches into `develop` (Git Flow) and cut releases later, and some promote `main` through environment lanes (GitLab flow).

This specification makes the branch model a first-class configuration: a `branching.strategy` preset resolves the start lane, the pull request target, the pre-start update, and the post-merge synchronization, and any explicit key overrides the preset for repositories that need a different topology.

### Design Intent

Model every supported model as a relationship between two lanes plus a synchronization rule, not as hardcoded branch names:

- **work lane**: where feature branches start and where the repository returns after delivery.
- **integration lane**: where the pull request merges.

Presets name common relationships (`trunk`, `github`, `develop`, `gitflow`, `gitlab`); explicit keys name actual branches. That makes the sequence identical for every model: update the work lane, create the feature branch from it, deliver to the integration lane, then fast-forward the work lane to the merged integration lane. Git Flow releases, GitLab promotions, and maintenance branches use the same primitives with lane overrides, so no model needs a separate execution path.

## Delivered by

| Prefix | Slug |
|---|---|
| 00040 | 00040-sdw-branching-strategy |
<!-- /sdw-constitution:managed -->
