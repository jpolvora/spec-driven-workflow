# Area — sdw-retro-session-discovery
<!-- sdw-constitution:managed area:sdw-retro-session-discovery -->
## Current state

### Problem

Spec 00045 gives the retrospective a `--transcript` input, but nothing tells the agent where the current session transcript lives. That path is host-dependent and unknowable to a script:

- DeepSeek Harness stores `%DSH_HOME%\sessions\--<project>--\session-<DSH_SESSION_ID>\session.v4.jsonl.zstd`, compressed.
- Claude Code stores `~/.claude/projects/<slug>/<sessionId>.jsonl`.
- Codex stores `~/.codex/sessions/<date>/rollout-*.jsonl`.

A static lookup in `retro.cjs` would rot, would ship host knowledge into the product, and would still fail under a harness nobody anticipated. Yet without the transcript the retrospective cannot see the command slip that motivated spec 00045 in the first place.

### Proposal

Split the work by capability:

1. Model instructions in the skill: `sdw-retro` tells the agent how to find the current session transcript from host facts (environment variables, known layouts), and requires the path to be passed with `--transcript`.
2. Decompression handling: `retro.cjs` decodes zstd-compressed transcripts in memory with the standard library, including files made of many concatenated zstd frames, so the agent passes the path it found without shelling out to a codec.
3. Context fallback: when no supported transcript exists or it cannot be decoded, the agent writes the current session messages (one role-prefixed line each) to `.sdw/state/retro-session-{runId}.md` and passes that file.
4. Provenance: the report states which mode produced the transcript input, so a later reader knows whether it came from the host or from the agent's own context.

`retro.cjs` stays host-agnostic: it knows zstd framing, not one vendor's directory layout.

### Scope

- `skills/sdw-retro/SKILL.md`: the discovery procedure, the decompression rule, the fallback, and the provenance flag.
- `skills/sdw-retro/references/session_discovery.md` (new): per-host layouts, environment facts, and the exact commands to check them.
- `skills/sdw-retro/references/retro_protocol.md`: transcript provenance in the input section.
- `skills/sdw-retro/scripts/retro.cjs`: zstd frame decoding, `--transcript-mode <host|captured>` recorded in the report, non-text transcript produces `transcript_unreadable`.
- Tests: `tests/sdw_retro.test.cjs`.

## Delivered by

| Prefix | Slug |
|---|---|
| 00047 | 00047-sdw-retro-session-discovery |
<!-- /sdw-constitution:managed -->
