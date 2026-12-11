# Area — sdw-ship-pr-native-pre-pr-enforcement-ga
<!-- sdw-constitution:managed area:sdw-ship-pr-native-pre-pr-enforcement-ga -->
## Current state

Add two deterministic pre-PR gates to `sdw-ship-pr`, plus one auditable report surface. Today the pre-PR step only executes configuration commands (`prePrCommand`, `requiredBuild`, `runAllTests`) and a worktree leak scan; it logs `prePrInstructions` and never inspects run evidence, so a consumer can ship a run whose conformance score never passed or whose review never ran, and obligations documented in `AGENTS.md` or `CONTRIBUTING.md` are ignored. Both new gates read files that already exist in every SDW consumer workspace, need no new dependency, and stay provider-agnostic.

### Design Intent

The skill's contract is "verify before publishing". Configuration commands cover what a consumer can express as a shell command, but two obligations are structural and identical for every consumer: the run under delivery must have passed its own gates, and the repository's documented before-push steps must be acknowledged. This specification makes both enforced, file-based, and visible in the report, without introducing heuristics that guess whether tests are adequate.

## Delivered by

| Prefix | Slug |
|---|---|
| 00050 | 00050-sdw-ship-pr-native-pre-pr-enforcement-ga |
<!-- /sdw-constitution:managed -->
