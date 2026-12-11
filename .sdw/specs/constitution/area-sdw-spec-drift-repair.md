# Area — sdw-spec-drift-repair
<!-- sdw-constitution:managed area:sdw-spec-drift-repair -->
## Current state

Deterministic repair for specifications overtaken by direct implementation. This specification adds `sdw-spec update`, which compares working-tree, index, and untracked changes against a base commit, restricts attention to files already named by the target specification, shows a proposed Notes insertion and revision line, and writes that insertion only with explicit `--apply`.

### Design Intent

Repair drift without inventing intent. Exact path matching keeps the command conservative: related but unreferenced files remain visible as unmatched instead of being assigned to the wrong specification. The default behavior is read-only, while `--apply` records operator approval.

## Delivered by

| Prefix | Slug |
|---|---|
| 00038 | 00038-sdw-spec-drift-repair |
<!-- /sdw-constitution:managed -->
