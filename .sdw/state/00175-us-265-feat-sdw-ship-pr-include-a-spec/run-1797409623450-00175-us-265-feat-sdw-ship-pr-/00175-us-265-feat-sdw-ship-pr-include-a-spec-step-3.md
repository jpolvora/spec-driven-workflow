# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00175-us-265-feat-sdw-ship-pr-include-a-spec
- **Run ID:** run-1797409623450-00175-us-265-feat-sdw-ship-pr-
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Generated At:** 2026-12-16T08:27:04.355Z

## Complexity Analysis

- **Level:** standard
- **Acceptance Criteria Count:** 6
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00175-us-265-feat-sdw-ship-pr-include-a-spec — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | `tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-1-impl | 00175-us-265-feat-sdw-ship-pr-include-a-spec — Core Logic & Foundation | task-1-test | AC1, AC2, AC3 | `skills/sdw-ship-pr/references/ship_protocol.md`<br>`skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`<br>`scripts/build-site.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00175-us-265-feat-sdw-ship-pr-include-a-spec.md`<br>`skills/sdw-rules/scripts/sdw_rules.cjs` |
| task-2-test | 00175-us-265-feat-sdw-ship-pr-include-a-spec — Test Authoring (Workflows & Integration) | task-1-impl | AC4, AC5, AC6 | `tests/sdw_site.test.cjs`<br>`tests/sdw_site_interactions.test.cjs` |
| task-2-impl | 00175-us-265-feat-sdw-ship-pr-include-a-spec — Workflows & Integration | task-2-test | AC4, AC5, AC6 | `skills/sdw-ship-pr/references/ship_protocol.md`<br>`skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs`<br>`scripts/build-site.cjs`<br>`skills/sdw-spec/scripts/validate_spec.cjs`<br>`.sdw/specs/00175-us-265-feat-sdw-ship-pr-include-a-spec.md`<br>`skills/sdw-rules/scripts/sdw_rules.cjs` |

## Task Context Prompts

### Context Prompt: `00175-task-1-test` — 00175-us-265-feat-sdw-ship-pr-include-a-spec — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00175-us-265-feat-sdw-ship-pr-include-a-spec". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: When generating a pull-request body without an explicit body, the system shall render a delivery summary derived from the specification before the commit list.
- AC2: The delivery summary shall state the specification goal in one or two sentences, up to five user-visible change bullets, the acceptance-criteria count with a compact list or range, and the linked tracker item id when present.
- AC3: Where the delivering specification is a split child, the system shall name the parent specification and the delivered parent acceptance-criteria range.

Architectural Approach:
Generated pull-request bodies gain a short delivery summary derived from the specification: what the change delivers, which user-visible behaviour moves, how many acceptance criteria it satisfies, and where the work came from when it is a split child. Commit hashes stay available, but they stop being the only thing a reviewer can read.

Test Plan:
Specification file missing for the delivered slug: expect today's body with no empty summary heading.
```

### Context Prompt: `00175-task-1-impl` — 00175-us-265-feat-sdw-ship-pr-include-a-spec — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00175-us-265-feat-sdw-ship-pr-include-a-spec". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: When generating a pull-request body without an explicit body, the system shall render a delivery summary derived from the specification before the commit list.
- AC2: The delivery summary shall state the specification goal in one or two sentences, up to five user-visible change bullets, the acceptance-criteria count with a compact list or range, and the linked tracker item id when present.
- AC3: Where the delivering specification is a split child, the system shall name the parent specification and the delivered parent acceptance-criteria range.

Architectural Approach:
Generated pull-request bodies gain a short delivery summary derived from the specification: what the change delivers, which user-visible behaviour moves, how many acceptance criteria it satisfies, and where the work came from when it is a split child. Commit hashes stay available, but they stop being the only thing a reviewer can read.

Test Plan:
Specification file missing for the delivered slug: expect today's body with no empty summary heading.
```

### Context Prompt: `00175-task-2-test` — 00175-us-265-feat-sdw-ship-pr-include-a-spec — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00175-us-265-feat-sdw-ship-pr-include-a-spec". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: If a specification or one of its summary sections is absent or unreadable, then the system shall omit that part without leaving an empty heading and shall keep the remaining generated body unchanged.
- AC5: The system shall bound the delivery summary to at most 12 lines or 800 characters.
- AC6: When a caller supplies an explicit pull-request body, the system shall preserve it verbatim apart from the closing keyword and turbo disclosure.

Architectural Approach:
Generated pull-request bodies gain a short delivery summary derived from the specification: what the change delivers, which user-visible behaviour moves, how many acceptance criteria it satisfies, and where the work came from when it is a split child. Commit hashes stay available, but they stop being the only thing a reviewer can read.

Test Plan:
Specification file missing for the delivered slug: expect today's body with no empty summary heading.
```

### Context Prompt: `00175-task-2-impl` — 00175-us-265-feat-sdw-ship-pr-include-a-spec — Workflows & Integration

```markdown
You are implementing Task 2 for "00175-us-265-feat-sdw-ship-pr-include-a-spec". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: If a specification or one of its summary sections is absent or unreadable, then the system shall omit that part without leaving an empty heading and shall keep the remaining generated body unchanged.
- AC5: The system shall bound the delivery summary to at most 12 lines or 800 characters.
- AC6: When a caller supplies an explicit pull-request body, the system shall preserve it verbatim apart from the closing keyword and turbo disclosure.

Architectural Approach:
Generated pull-request bodies gain a short delivery summary derived from the specification: what the change delivers, which user-visible behaviour moves, how many acceptance criteria it satisfies, and where the work came from when it is a split child. Commit hashes stay available, but they stop being the only thing a reviewer can read.

Test Plan:
Specification file missing for the delivered slug: expect today's body with no empty summary heading.
```

