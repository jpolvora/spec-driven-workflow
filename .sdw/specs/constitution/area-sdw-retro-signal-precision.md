# Area — sdw-retro-signal-precision
<!-- sdw-constitution:managed area:sdw-retro-signal-precision -->
## Current state

### Problem

Spec 00047 made the retrospective read host session transcripts. Measured against the real DeepSeek Harness session for this repository, the scanner produced a false positive on its first live run:

- `repeated_run_invocation` reported lines 6669 and 6676 for `00000-manual.md`. Those lines are agent messages that quote a tool command; neither is an orchestrator invocation.
- The reported specification name kept a trailing backtick, so it matches no specification file.

Cause: the scanner accepts any line that mentions `sdw_orch.cjs` and contains the word `run` somewhere, and it captures the `--spec` value including surrounding punctuation. Every agent message that quotes a command, and every transcript format that echoes a command inside its result, can therefore produce a signal.

A detector that reports the wrong thing is worse than no detector: the operator learns to ignore the signal that was built to catch a real slip.

### Proposal

1. Command shape: an invocation is a line where the orchestrator executable is immediately followed by the command word (`run` or `resume`), allowing a closing quote between them. A prose sentence that happens to contain `sdw_orch.cjs` and the word `run` is not an invocation.
2. Spec capture: strip surrounding quotes, backticks, and trailing punctuation from the `--spec` value before deriving the specification name.
3. Adjacent duplicates: two matching lines with identical normalized text within two lines count once, covering formats that echo a call in its own result.
4. Regression proof: fixtures built from the shapes that produced the false positive, including a quoted command inside a JSON message and a prose line containing both tokens.

### Scope

- `skills/sdw-retro/scripts/retro.cjs`: the invocation matcher, the spec normalization, and adjacent-duplicate collapsing.
- `skills/sdw-retro/references/retro_protocol.md`: the matching rule, stated exactly as implemented.
- Tests: `tests/sdw_retro.test.cjs`.

## Delivered by

| Prefix | Slug |
|---|---|
| 00048 | 00048-sdw-retro-signal-precision |
<!-- /sdw-constitution:managed -->
