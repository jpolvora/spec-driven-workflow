# Area — issue-linkage-imported-scm-issues-close
<!-- sdw-constitution:managed area:issue-linkage-imported-scm-issues-close -->
## Current state

`sdw-spec import` already persists the tracker item id (`id`) and provider (`source`) in the specification frontmatter and rejects a second import of the same item. The linkage stops there: `sdw-ship-pr` assembles the pull request body from git context (`buildPrBody` in `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`), and that body never names the source item, so merging the pull request leaves the issue open. This specification closes the loop: the imported id is visible in the specification, and every pull request that delivers that specification carries the provider-specific closing keyword.

### Design Intent

A tracker id that is recorded but never referenced downstream is dead metadata. The provider already knows how to close an item when a merged pull request names it, so the product only has to emit the reference in the body it already builds. The change stays provider-agnostic at the call site and confines syntax to one mapping table.

## Delivered by

| Prefix | Slug |
|---|---|
| 00051 | 00051-issue-linkage-imported-scm-issues-close- |
<!-- /sdw-constitution:managed -->
