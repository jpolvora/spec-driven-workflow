# Area — sdw-changelog-delivery-records
<!-- sdw-constitution:managed area:sdw-changelog-delivery-records -->
## Current state

Product delivery history for consumer repositories. This specification adds `sdw-changelog`, an append-only record of a completed task’s prompt, work, and result. It adapts the `ws-changelog` entry contract to SDW configuration and product guarantees. The changelog is project history, not agent memory, and it does not write to an external vault.

### Design Intent

Keep delivery history inspectable without changing delivery semantics. Changelog entries remain project data. The implementation resolves configuration and paths locally, preserves unrelated history exactly, and never calls host memory systems.

## Delivered by

| Prefix | Slug |
|---|---|
| 00036 | 00036-sdw-changelog-delivery-records |
<!-- /sdw-constitution:managed -->
