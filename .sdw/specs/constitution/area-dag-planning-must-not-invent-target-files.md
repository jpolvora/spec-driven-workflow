# Area — dag-planning-must-not-invent-target-files
<!-- sdw-constitution:managed area:dag-planning-must-not-invent-target-files -->
## Current state

DAG planning must never invent a target file that does not exist in the repository, and must refuse a synthesized slice before dispatching work.

`generateRefinementBlueprint` falls back to `skills/${slug}/scripts/${slug}.cjs` when a specification names no path and its slug is not one of the known buckets. That path is a fabrication: it does not exist, no task can satisfy it, and the worker either creates a nonsense file or stops for a fence change. In batch `batch-1792765277156` the planner produced that path for 00033 (task-1), 00065 (task-1), and 00066 (task-1), and 00064 in an earlier attempt, so every one of those runs needed a manual fence correction from the host. The defect is already recorded twice in memory (`dag-planner-invents-slug-shaped-target-file`, `derived-dag-target-files-fall-back-to-slug-template`) and keeps recurring.

### Design Intent

A plan is a promise that the named files can carry the work. A synthesized path cannot be verified, cannot be reviewed, and cannot be trusted, so the planner must draw from the repository's real files, from paths the specification names explicitly, or refuse with an actionable message. Refusal is cheaper than a wasted dispatch round.

## Delivered by

| Prefix | Slug |
|---|---|
| 00069 | 00069-dag-planning-must-not-invent-target-files |
<!-- /sdw-constitution:managed -->
