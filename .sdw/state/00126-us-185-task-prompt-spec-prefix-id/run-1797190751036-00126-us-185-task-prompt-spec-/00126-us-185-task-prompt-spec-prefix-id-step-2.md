# Step 2 Artifact: Refinement Result

- **Specification Slug:** 00126-us-185-task-prompt-spec-prefix-id
- **Run ID:** run-1797190751036-00126-us-185-task-prompt-spec-
- **Step:** 2 (Refinement)
- **Status:** completed
- **Generated At:** 2026-12-13T19:39:11.056Z

## Decision Gaps & Resolutions

Clean check: all decision dimensions covered. No gaps required resolution.

## Decision Tree Walk

- **Total Dimensions Checked:** 4
- **Covered Dimensions:** 4
- **Gaps Resolved:** 0

## Technical Blueprint

- **Architectural Approach:** A dispatched task prompt must identify its spec task at a glance from the heading alone, without renaming the canonical task identity that run state, CLI commands, evidence, and filenames key on.
- **Test Plan:** Slug without a leading numeric segment renders the bare task id in heading and Task ID field (no `undefined-`, no leading `-`, no crash).
- **Target Files:**
  - `skills/sdw-run/scripts/implementation_runner.cjs`
  - `skills/sdw-run/scripts/artifact_writer.cjs`
  - `tests/sdw_step_artifacts.test.cjs`

## Refined Spec Snapshot

```markdown
---
id: "185"
slug: 00126-us-185-task-prompt-spec-prefix-id
title: "Prefix generated task prompt ids with the spec number (e.g. 00124-task-1-impl)"
source: github
sourceIssue: 185
sourceRepo: jpolvora/spec-driven-workflow
sourceUrl: https://github.com/jpolvora/spec-driven-workflow/issues/185
type: feature
status: ready-to-implement
specDate: 2026-12-13
---
# Specification — Prefix generated task prompt ids with the spec number (e.g. 00124-task-1-impl)

## Description

Imported from GitHub issue #185. Generated task dispatch prompts should carry a spec-prefixed task identifier so a prompt file is self-describing when opened alone (editor tab, pasted snippet, log excerpt). Today `task-task-1-impl.prompt.md` opens with `# Implementation Task Prompt: task-1-impl (00124-us-179-llmconfig-xhigh-max-default-effort)` and `- **Task ID:** task-1-impl`: the headline identifier is the bare canonical task id, ambiguous across specs and runs.

Requested: render the task id with the spec number (the leading numeric segment of the spec slug) concatenated, e.g. `00124-task-1-impl`, in the prompt heading and the `Task ID` field, for all generated task prompts. Scope is pinned as **rendered identifier only**: canonical internal task ids stay unchanged so in-flight runs, resume, and tooling are unaffected.

Verified render sites. Owner: `renderTaskPrompt` in `skills/sdw-run/scripts/implementation_runner.cjs` (heading `:71`, Task ID field `:74`), which serves test-author and implementation tasks including refine/second-pass variants; `specSlug` is already in scope (`:24`). Second surface: `writeStep3Artifact` in `skills/sdw-run/scripts/artifact_writer.cjs` (`Context Prompt:` heading `:164`); `specSlug` also in scope there (`:125`). Derivation rule: take the leading numeric segment of `specSlug` (`00124` from `00124-us-179-...`, any width, derived generically, never hardcoded); when the slug has no leading numeric segment, render the bare task id.

### Design Intent

A dispatched task prompt must identify its spec task at a glance from the heading alone, without renaming the canonical task identity that run state, CLI commands, evidence, and filenames key on.

### Prior Work Sweep

Verified by grep this session: the only prompt heading / Task ID render sites are `implementation_runner.cjs:71,74`; the only other bare-id heading is `artifact_writer.cjs:164` (Step 3 artifact Context Prompt headings). Canonical-id consumers that must stay bare: prompt/evidence filenames `task-${task.id}.prompt.md` (`implementation_runner.cjs:50-51`), the rendered `task finish --task <id>` command (`:283`), evidence `taskId` (`:250`), and `SDW_TASK_ID` env (`:683`). Existing coverage referencing these surfaces: `tests/sdw_step_artifacts.test.cjs` (Context Prompt headings).

## Acceptance Criteria

- AC1: When a task prompt is rendered for a task under a spec slug with a leading numeric segment, the system shall render the heading as `# Implementation Task Prompt: <specNumber>-<taskId> (<specSlug>)`, for example `00124-task-1-impl` for task `task-1-impl` under spec `00124-us-179-llmconfig-xhigh-max-default-effort`.
- AC2: When a test-author or implementation task prompt is rendered under a numerically-prefixed spec slug, the system shall render the Task Context line as `- **Task ID:** <specNumber>-<taskId>`, for example `00124-task-1-test`.
- AC3: If the spec slug has no leading numeric segment, then the system shall render the bare canonical task id in the heading and the Task ID field, with no malformed prefix and no error.
- AC4: While any canonical identity surface is rendered or consumed, the system shall keep the bare task id unchanged in run state keys, `--task` CLI values, evidence `taskId` fields, `SDW_TASK_ID`, and prompt/evidence filenames.
- AC5: When the Step 3 artifact renders a Context Prompt heading for a numerically-prefixed spec slug, the system shall use the same `<specNumber>-<taskId>` identifier as the dispatched prompt.
- AC6: The system shall pin the rendering with regression tests covering a numeric-prefixed slug, a slug without a numeric prefix, and unchanged canonical identity surfaces.

## Invariants & Edge Cases

- Producers: `renderTaskPrompt` (`skills/sdw-run/scripts/implementation_runner.cjs`) for test-author, implementation, and refine/second-pass task prompts; `writeStep3Artifact` (`skills/sdw-run/scripts/artifact_writer.cjs`) for Step 3 artifact Context Prompt headings.
- Consumers: workers and hosts reading prompt files (display only); run state `taskStates` keyed by canonical task id; `task finish --task <id>` CLI; evidence validator `taskId`; prompt/evidence filename builders; `SDW_TASK_ID` environment. All consumers keep the bare canonical id.
- Ordering keys: n/a because the displayed identifier is a pure derivation from `specSlug` plus `task.id` at render time; no timestamps, mtimes, or sequence fields participate.
- Legacy data: prompt files and artifacts already rendered on disk keep their current bare-id rendering; only newly rendered prompts and artifacts change. In-flight runs are unaffected because canonical ids do not change.
- Multi-attempt and failure-after-success sequences: re-dispatch and refine second-pass renders derive the identical prefixed identifier deterministically from the same slug and task id; a failed render writes nothing, matching current behavior.

## Notes

- Imported from github as item #185.
- All helper scripts and tooling anchors must use Node.js CommonJS (.cjs) using standard library modules only.
- Adhere strictly to the 3-Tier skill authoring standard and EARS acceptance criteria conventions.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Renaming canonical task ids (`task.id`) or migrating run state | Display-only scope; a full rename would break in-flight runs, resume, and saved evidence references |
| Renaming prompt/evidence files (`task-<id>.prompt.md`) | Filenames are machine-consumed identity surfaces, not display text |
| Step 3 Task Decomposition table Task ID / Dependencies columns | Canonical cross-references to CLI and state ids; changing them would falsify identity references |

## Assumptions & Open Questions

| Assumption | Chosen default | Rationale | Confirmed |
|------------|----------------|-----------|-----------|
| Display vs identity scope | Rendered identifier only; canonical ids unchanged | Issue recommendation; zero migration risk for in-flight runs and tooling | y |
| Prefix derivation | Leading numeric segment of `specSlug`, any width, derived generically | Works for current 5-digit slugs and any future width without hardcoding | y |
| Slug without numeric prefix | Render bare task id | No spec number exists to prefix; avoids malformed identifiers | y |
| Workspace directory standards | Follow canonical .sdw workspace guidelines | Consistent developer ergonomics across projects | y |

## Definition of Ready (DoR)

| Readiness Item | Requirement | Verification Method |
|----------------|-------------|---------------------|
| Specification schema | YAML frontmatter and EARS acceptance criteria valid | Run validate_spec.cjs in authoring mode |
| Render sites confirmed | Heading, Task ID field, and Context Prompt heading located in current code | Grep `implementation_runner.cjs` / `artifact_writer.cjs` render lines |
| Directory layout | Target workspace directories exist and are writable | File system check |

## Validation & Observation Notes

### Telemetry & Observable Signals

- Rendered prompt heading and Task ID lines in `.sdw/state/<slug>/<runId>/task-<id>.prompt.md` files.
- Step 3 artifact `Context Prompt:` headings.
- Existing test suite output for prompt/artifact rendering (`tests/sdw_step_artifacts.test.cjs` and related sdw-run suites).

### Negative & Failing Test Scenarios

- Slug without a leading numeric segment renders the bare task id in heading and Task ID field (no `undefined-`, no leading `-`, no crash).
- Canonical identity regression: `task finish --task task-1-impl` still resolves after rendering; evidence `taskId` and prompt filenames remain bare.
- Existing artifact/prompt tests updated only where they assert the newly prefixed display lines for numeric slugs.
```
