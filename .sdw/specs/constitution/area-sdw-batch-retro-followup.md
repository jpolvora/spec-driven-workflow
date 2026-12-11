# Area — sdw-batch-retro-followup
<!-- sdw-constitution:managed area:sdw-batch-retro-followup -->
## Current state

### Problem

`sdw-batch` runs a queue unattended, but everything a run learns stays inside that run's artifacts. With spec 00045 the retrospective runs automatically and writes candidates; inside a batch nobody reads them. A candidate that names a real defect (a duplicated run state, a missing guard, a prompt that lies) is written to a report and then forgotten, which is the same outcome as not running the retrospective at all.

The batch also has no policy for what to do with that knowledge, and a naive policy loops: every queued follow-up item produces its own run, whose retrospective can queue more items forever.

### Proposal

`sdw-batch` gains an explicit follow-up policy, driven by one config key:

1. After an item completes, read the `state.retro` record the orchestrator already wrote and summarize its candidates in the manifest.
2. Under the default `retro.followUp: "queue"`, turn every `critical` and `high` candidate into a draft specification through the `sdw-spec` CLI and append it to the same queue, after the operator's own items.
3. `"record"` writes a single follow-up report and creates nothing; `"none"` skips the work entirely.
4. Follow-up items carry `followUpDepth: 1` and are never used to generate further follow-ups, which bounds the queue.

No prompts, no halts, no direct edits: the batch routes knowledge into specs and keeps delivering.

### Scope

- `skills/sdw-batch/scripts/sdw_batch.cjs`: follow-up stage after an item completes, manifest fields, queued-item creation, summary output.
- `skills/sdw-batch/SKILL.md` and `skills/sdw-batch/references/batch_protocol.md`: policy, manifest fields, depth bound.
- `skills/sdw-retro/references/retro_protocol.md`: cross-reference the consumer of the candidate list.
- `skills/sdw-config/references/config_spec.md`, `.sdw/config.json`, `.sdw/config.schema.json`: `retro.followUp`.
- Tests: `tests/sdw_batch_retro.test.cjs`.

## Delivered by

| Prefix | Slug |
|---|---|
| 00046 | 00046-sdw-batch-retro-followup |
<!-- /sdw-constitution:managed -->
