# Area — sdw-retro-agnostic-discovery
<!-- sdw-constitution:managed area:sdw-retro-agnostic-discovery -->
## Current state

### Problem

Spec 00047 taught the retrospective to find the current session transcript by naming three hosts: DeepSeek Harness, Claude Code, and Codex. That violates the product rule that SDW depends on no specific agent, IDE, or harness, and it already fails for OpenCode, Antigravity, Cursor, and anything not in the list.

Two concrete symptoms:

- `skills/sdw-retro/references/session_discovery.md` is a vendor catalogue: `DSH_*`, `CLAUDE_CONFIG_DIR`, `CODEX_HOME`. Adding a fourth tool means editing a shipped document, and it still never covers the operator's actual tool.
- A host that ships no such variable gets the capture fallback even when its transcript is plainly on disk under a home or data directory it does export.

The product needs one procedure that works from facts every host can provide, bounded so it stays cheap.

### Proposal

1. A deterministic finder, `skills/sdw-retro/scripts/find_session_transcript.cjs`, with no vendor knowledge:
   - file-valued environment facts: any variable whose value is an existing file with a transcript-shaped extension;
   - session-identifier facts: any variable whose name carries a session or conversation identifier, used to match file names under candidate roots;
   - candidate roots: directories named by home, data, config, or profile environment variables that exist on disk.
2. Bounds: depth, entries scanned, and wall-clock budget, all reported, so the finder is cheap on a large home directory.
3. Instructions: run the finder first, pass what it returns with `--transcript`, and use the captured-context fallback only when it returns nothing.
4. Vendor neutrality is a shipped guarantee: no third-party agent, IDE, or harness name appears in the skill, its references, or its scripts.

### Scope

- `skills/sdw-retro/scripts/find_session_transcript.cjs` (new).
- `skills/sdw-retro/references/session_discovery.md`: rewritten as the generic procedure.
- `skills/sdw-retro/SKILL.md`, `skills/sdw-retro/references/retro_protocol.md`: vendor names removed, finder step added.
- Tests: `tests/sdw_retro_discovery.test.cjs`.

## Delivered by

| Prefix | Slug |
|---|---|
| 00049 | 00049-sdw-retro-agnostic-discovery |
<!-- /sdw-constitution:managed -->
