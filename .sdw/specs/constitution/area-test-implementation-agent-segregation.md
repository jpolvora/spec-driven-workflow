# Area — test-implementation-agent-segregation
<!-- sdw-constitution:managed area:test-implementation-agent-segregation -->
## Current state

The current SDW orchestrator (`sdw-run`) dispatches a single worker per DAG task that writes both implementation code and verification tests in the same conversation turn. This creates an implementer bias where workers weaken test assertions, remove tests, or mock out components to achieve passing status before delivery.

This specification introduces strict context and role segregation between test authoring and code implementation. Step 4 supports paired test and implementation sub-tasks with non-overlapping scope fences. Test author agents write tests derived strictly from specification acceptance criteria without modifying production code. Implementation agents write production code against the immutable test suite and are strictly prohibited from modifying test files. The orchestrator enforces this boundary deterministically at the `task finish` gate.

### Design Intent

Preserve test objectivity and eliminate self-grading moral hazard. Tests must serve as an external, immutable contract derived from the specification. By executing test authoring and code implementation in separate subagent contexts with mutually exclusive file scope fences, the system guarantees that green tests reflect genuine specification conformance rather than adjusted test assertions.

## Delivered by

| Prefix | Slug |
|---|---|
| 00073 | 00073-test-implementation-agent-segregation |
<!-- /sdw-constitution:managed -->
