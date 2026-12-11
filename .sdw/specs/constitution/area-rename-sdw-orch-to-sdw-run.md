# Area — rename-sdw-orch-to-sdw-run
<!-- sdw-constitution:managed area:rename-sdw-orch-to-sdw-run -->
## Current state

The skill that drives one specification through the 8-step pipeline is named `sdw-orch`, a contraction of "orchestrator". Everything around it already speaks in runs: `run` is the entry subcommand, `--run-id` and `runId` identify an execution, the state file is `.sdw/state/{runId}.state.json`, `resume` continues a run, and `.sdw/sandbox/{runId}/` holds its clone. The skill folder and its entry script are the only surfaces that say "orch".

The rename is mechanical but wide: 64 live files and 511 matching lines (613 mentions) of `sdw-orch`, `sdw_orch`, or `sdwOrch`, of which 242 lines are in tests. It touches the skill directory, the entry script, module require paths, invocation names, log prefixes, error messages, the router routing table, the doctor expected-skill lists, batch delegation, the DAG fallback bucket, config schema descriptions, the package entry, root documentation, and seven test file names. Historical specifications (43 files, 318 occurrences) and the changelog (2) keep the old name because they record what was true when they were written.

### Design Intent

A tool name should describe what a user does with it. `sdw-run` reads as the action, sorts beside `sdw-rules`, `sdw-router`, and `sdw-spec`, and needs no glossary entry to decode. The product already pays for the current name twice: every delegation line carries a three-word path, and the `orch` shorthand collides with shell verbs and is mistyped in ad-hoc requests. This phase allows breaking renames, so the old name is removed outright rather than aliased.

## Delivered by

| Prefix | Slug |
|---|---|
| 00070 | 00070-rename-sdw-orch-to-sdw-run |
<!-- /sdw-constitution:managed -->
