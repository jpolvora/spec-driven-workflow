# Area — enable-testing-features-config-flag
<!-- sdw-constitution:managed area:enable-testing-features-config-flag -->
## Current state

In many software development contexts, projects are lightweight, prototyping-focused, or script-based where dedicated test suites, automated unit test generation, and segregated test-author subagents introduce unnecessary token overhead, execution latency, and workflow complexity. Previously, Spec 00073 introduced mandatory test authoring segregation (`segregateTests: true` by default), and pre-PR gates enforced test suite runs whenever test commands or `runAllTests` were present.

This specification introduces a global master configuration flag `enableTestingFeatures` in `.sdw/config.json`, defaulting to `false`. When disabled (`enableTestingFeatures: false`), the workflow skips all testing-related activities across all stages:
1. In Step 2 (Refinement), test plan authoring and test target file requirements are omitted.
2. In Step 3 (DAG Planning), test author tasks (`role: 'test_author'`) and test segregation pairs are not generated. Direct single implementation tasks are produced instead. Implementation prompts instruct workers to deliver acceptance criteria directly without referring to immutable test suites.
3. In Step 4 (Implementation & Integrated Tree Verification), test suite execution is skipped and recorded as skipped in the run state.
4. In Step 7 (Code Review) and `sdw-code-review`, review findings do not prescribe re-running test suites.
5. In Step 8 (Delivery & Pre-PR Verification) and `sdw-ship-pr`, pre-PR test suite gates and post-PR review-fix test execution loops are skipped, recording `skipped` on the pre-PR verification board.

When explicitly enabled (`enableTestingFeatures: true`), the system restores full test generation, test-author agent segregation, and test execution verification gates.

### Design Intent

Provide ultimate workflow adaptability and simplicity for simple, lean, or prototype projects. A developer building a utility script, document generator, or small internal tool should not be burdened with subagent test segregation or mandatory test suites. The default `enableTestingFeatures: false` ensures that the default workflow remains fast, lightweight, and focused purely on implementation, while projects requiring rigorous test guarantees can opt in via `enableTestingFeatures: true`.

## Delivered by

| Prefix | Slug |
|---|---|
| 00074 | 00074-enable-testing-features-config-flag |
<!-- /sdw-constitution:managed -->
