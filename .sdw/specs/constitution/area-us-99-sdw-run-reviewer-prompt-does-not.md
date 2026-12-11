# Area — us-99-sdw-run-reviewer-prompt-does-not
<!-- sdw-constitution:managed area:us-99-sdw-run-reviewer-prompt-does-not -->
## Current state

The Step 7 reviewer prompt requires a `severity` per finding but never enumerates the allowed values. `review_evaluator.cjs` accepts only `critical|warning|info`; a reviewer emitted `nitpick` and `review submit` rejected the entire report, forcing an orchestrator edit and resubmission.

## Delivered by

| Prefix | Slug |
|---|---|
| 00081 | 00081-us-99-sdw-run-reviewer-prompt-does-not |
<!-- /sdw-constitution:managed -->
