---
id: "00009"
slug: "00009-review-quality"
title: "review-quality reverse specification"
source: "local"
status: "draft"
specDate: "2026-12-18"
type: "feature"
---
# review-quality reverse specification

`review-quality` is `sdw-code-review`, the standalone deep reviewer for committed and
uncommitted working-tree changes against an auto-detected base branch.

- `run` resolves its base from explicit `--base`, configured `baseBranch`, the tracking
remote, local `main`/`master`, or a merge-base fallback, and inventories committed
plus staged, unstaged, and untracked files.
- The deterministic scan flags debugger statements, unresolved TODOs, secret leaks,
Python in `skills/`, unrequested markers, and oversized diffs, each with a stable
`CR-001`-style id, severity, `file:line`, rule citation, and fix plan.
- The Markdown report is an executable fix plan, and the JSON result carries `passed`,
error, warning, and suggestion counts plus the findings list for orchestrator
consumption.
- `fix` applies surgical automatic fixes up to a configurable iteration ceiling (default
3) and records residual findings when the ceiling is reached with blocking findings
open.
- `run --dry-run` reviews and reports without applying fixes; `--json` selects
machine-readable output for pipeline callers.
- Under `sdw-run` Step 7, a fresh-context subagent or CLI runner executes the review,
and the orchestrator advances only when blocking findings reach zero or the ceiling
records its residual.
- `doctor` validates skill integrity, git availability, and configuration readability
before a caller depends on the review result.
- Reviewer and fixer stay separate roles: `sdw-code-review` reports, `sdw-fixer`
remediates, and neither approves its own output.

Goal: `review-quality` is `sdw-code-review`, the standalone deep reviewer for committed and

Why: The Product Constitution records the current behavior of review-quality.

User-visible change: `review-quality` is `sdw-code-review`, the standalone deep reviewer for committed and

Scope: Current-state behavior recorded in the Product Constitution for review-quality.

Out of scope: Superseded behavior, history, and implementation details not recorded in the Product Constitution.

Human-owned decisions: The Product Constitution for review-quality is the current-state source of truth.

## Implementation Plan

Provenance: experimentally generated from the Product Constitution.

### Design Intent

Establish a self-contained current-state specification for review-quality that a builder can use without the original material.

### Steps

1. Preserve the current-state behavior recorded in this specification as the acceptance target for a builder.
   Done when: the delivered behavior matches the current-state description and acceptance criteria.
2. Have a builder produce the recorded behavior as a separate deliverable, keeping this specification's acceptance criteria satisfied.
   Done when: the acceptance criteria and negative scenarios pass.
3. Keep the generated specification authoring-valid through validation.
   Done when: `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>` reports PASS.

Exact files and symbols:
- `skills/sdw-spec/scripts/validate_spec.cjs`

### Acceptance criteria

- The system shall provide a standalone skill sdw-code-review under skills/sdw-code-review/ adhering to the 3-Tier progressive disclosure standard.
- The system shall implement sdw-code-review using Node.js 22 CommonJS with zero external runtime npm dependencies.
- The system shall expose a CLI entrypoint for sdw-code-review supporting options for base reference, target root, report destination, automated fixes, and structured JSON output.
- When resolving the base comparison target without an explicit base reference, the system shall auto-detect the base branch using configured settings, tracking remotes, or standard default branches.
- The system shall inspect both uncommitted working directory changes and committed branch diffs against the resolved base reference.
- While analyzing diffs, the system shall evaluate code simplicity and anti-patterns derived from Karpathy Guidelines and sdw-rules.
- While inspecting source files, the system shall detect syntax hygiene defects including active debugger statements, unresolved TODO comments, and sensitive credentials.
- When code review findings are discovered, the system shall assign each finding a stable identifier, severity classification, precise file location, rule citation, and actionable fix prescription.
- The system shall format the review output into a structured report artifact usable as an executable plan for resolving identified issues.
- When invoked with the automated fix option, the system shall execute surgical fixes for fixable findings up to the configured iteration ceiling.
- While dry-run mode is active, the system shall simulate code review analysis and report planned fixes without modifying files on disk.
- While sdw-orch Step 7 executes, the orchestrator shall delegate code review by dispatching a subagent invoking sdw-code-review.
- When sdw-code-review finishes under sdw-orch, the orchestrator shall evaluate the generated report output to determine whether to advance, iterate on fixes, or pause.
- The orchestrator shall eliminate duplicated internal review instructions by referencing sdw-code-review as the sole code review authority.
- The system shall register sdw-code-review in sdw-router to dispatch code review user intents and slash commands.
- If critical or warning findings remain unresolved after maximum fix iterations, then the system shall return a non-zero exit code with the unresolved report.
- The system shall provide automated test coverage validating standalone execution, base branch auto-detection, report generation, and orchestrator delegation.

### Architecture & stack

- Current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

### Business rules

- Review findings cite concrete file and line evidence and separate blocking defects from suggestions. Review context is fenced to the target base, diff, and acceptance criteria; review never invents scope. Automated fixes remain bounded by configured review iterations.

### Features / behavior

- Provides standalone `sdw-code-review` review of committed or working-tree changes against a base reference. Emits structured findings and optional JSON reports for orchestrator or human consumption. Supports optional automated fix handoff within the review loop.

### Data & state

- Reads git diffs, target tree files, and optional reports; persists reports only to caller-selected paths with no dedicated state file.

### Configuration

- Review behavior and iteration limits are configured under `codeReview` in `.sdw/config.json`; `--review-max-iterations` overrides for a run.

### Interfaces

- `node skills/sdw-code-review/scripts/sdw_code_review.cjs` with base, target-root, report destination, auto-fix, and JSON options.

### Constraints

- Node.js >=22.20.0 <23 CommonJS with standard-library APIs only and zero runtime npm dependencies. Review stays read-only unless an explicit fix loop is requested.

### Vocabulary

- **Code review**: fresh-context review of a diff against acceptance criteria and quality rules.
- **Finding**: actionable defect or suggestion with severity and evidence.
- **Review base**: reference branch or commit the review diff starts from.

### Acceptance Criteria

- AC1: The system shall provide a standalone skill sdw-code-review under skills/sdw-code-review/ adhering to the 3-Tier progressive disclosure standard.
- AC2: The system shall implement sdw-code-review using Node.js 22 CommonJS with zero external runtime npm dependencies.
- AC3: The system shall expose a CLI entrypoint for sdw-code-review supporting options for base reference, target root, report destination, automated fixes, and structured JSON output.
- AC4: When resolving the base comparison target without an explicit base reference, the system shall auto-detect the base branch using configured settings, tracking remotes, or standard default branches.
- AC5: The system shall inspect both uncommitted working directory changes and committed branch diffs against the resolved base reference.
- AC6: While analyzing diffs, the system shall evaluate code simplicity and anti-patterns derived from Karpathy Guidelines and sdw-rules.
- AC7: While inspecting source files, the system shall detect syntax hygiene defects including active debugger statements, unresolved TODO comments, and sensitive credentials.
- AC8: When code review findings are discovered, the system shall assign each finding a stable identifier, severity classification, precise file location, rule citation, and actionable fix prescription.
- AC9: The system shall format the review output into a structured report artifact usable as an executable plan for resolving identified issues.
- AC10: When invoked with the automated fix option, the system shall execute surgical fixes for fixable findings up to the configured iteration ceiling.
- AC11: While dry-run mode is active, the system shall simulate code review analysis and report planned fixes without modifying files on disk.
- AC12: While sdw-orch Step 7 executes, the orchestrator shall delegate code review by dispatching a subagent invoking sdw-code-review.
- AC13: When sdw-code-review finishes under sdw-orch, the orchestrator shall evaluate the generated report output to determine whether to advance, iterate on fixes, or pause.
- AC14: The orchestrator shall eliminate duplicated internal review instructions by referencing sdw-code-review as the sole code review authority.
- AC15: The system shall register sdw-code-review in sdw-router to dispatch code review user intents and slash commands.
- AC16: If critical or warning findings remain unresolved after maximum fix iterations, then the system shall return a non-zero exit code with the unresolved report.
- AC17: The system shall provide automated test coverage validating standalone execution, base branch auto-detection, report generation, and orchestrator delegation.
- AC18: The review-quality system shall review findings cite concrete file and line evidence and separate blocking defects from suggestions. Review context is fenced to the target base, diff, and acceptance criteria; review never invents scope. Automated fixes remain bounded by configured review iterations.
- AC19: The review-quality system shall provides standalone `sdw-code-review` review of committed or working-tree changes against a base reference. Emits structured findings and optional JSON reports for orchestrator or human consumption. Supports optional automated fix handoff within the review loop.
- AC20: The review-quality system shall reads git diffs, target tree files, and optional reports; persists reports only to caller-selected paths with no dedicated state file.
- AC21: The review-quality system shall review behavior and iteration limits are configured under `codeReview` in `.sdw/config.json`; `--review-max-iterations` overrides for a run.
- AC22: The review-quality system shall `node skills/sdw-code-review/scripts/sdw_code_review.cjs` with base, target-root, report destination, auto-fix, and JSON options.
- AC23: The review-quality system shall node.js >=22.20.0 <23 CommonJS with standard-library APIs only and zero runtime npm dependencies. Review stays read-only unless an explicit fix loop is requested.
- AC24: The review-quality system shall code review: fresh-context review of a diff against acceptance criteria and quality rules.
- AC25: The review-quality system shall finding: actionable defect or suggestion with severity and evidence.
- AC26: The review-quality system shall review base: reference branch or commit the review diff starts from.
- AC27: The review-quality system shall current stack choice: Node.js >=22.20.0 <23; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- AC28: The review-quality system shall binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

### Invariants & Edge Cases

- Producers: the reverse-specs command generates this file from the Product Constitution bundle alone.
- Consumers: human experimenters reading the generated specifications.
- Ordering keys: router area order determines local numbering, with the project architecture specification first when present.
- Legacy data: summary-only constitution bundles still convert, with missing detail marked as gaps.
- Multi-attempt sequences: a repeated run without the force flag refuses untouched, and forced regeneration swaps only after successful generation.

### Negative scenarios

- A broken constitution link is reported as a gap and conversion continues from the readable remainder.
- A non-empty output directory without the force flag is refused untouched.
- A generated specification that fails authoring validation aborts before the output directory swap.

### Validation commands

- `node skills/sdw-spec/scripts/validate_spec.cjs --mode=authoring <spec>`
