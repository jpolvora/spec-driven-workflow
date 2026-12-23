# Implementation Task Prompt: task-2-test (00092-sdw-static-site-github-pages)

## Task Context
- **Task ID:** task-2-test
- **Task Title:** 00092-sdw-static-site-github-pages — Test Authoring (Workflows & Integration)
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00092-sdw-static-site-github-pages.md
- **Specification Slug:** 00092-sdw-static-site-github-pages
- **Run ID:** run-1797021864631-00092-sdw-static-site-github-p
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00092-sdw-static-site-github-pages/run-1797021864631-00092-sdw-static-site-github-p/task-task-2-test.evidence.json`

## Description
Author failing tests strictly asserting downstream workflow and integration criteria without modifying production code.

## Assigned Acceptance Criteria
- AC9: When a visitor activates a card's View-skill action, the system shall open an accessible dialog showing the full `SKILL.md` text embedded at build time, with Copy Raw, a View-on-GitHub link, and close on Escape or backdrop click.
- AC10: Where a visitor types in the catalog search or selects a group filter pill, the system shall filter the skill cards client-side by name, description, and group without reloading the page.
- AC11: If any skill folder lacks `SKILL.md`, lacks a required frontmatter field, or lacks a group assignment, then the site build shall exit non-zero naming the skill and the workflow shall not deploy.
- AC12: The system shall stamp the `package.json` version into the site footer on every build and the deploy workflow shall fail when the displayed version differs from `package.json`.
- AC13: The system shall include project-scope and global-scope `npx skills` install commands matching the Quickstart in README.md, each with a copy button.
- AC14: When the first deploy succeeds, the system shall set the repository homepage to the Pages URL.
- AC15: When the build script runs twice on unchanged inputs, the system shall produce byte-identical generated output.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC1
- AC2
- AC3
- AC4
- AC5
- AC6
- AC7
- AC8

## Target Files
- Test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).

## Scope Fence
- **Permitted:** only test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*).
- **Forbidden:** modifying production code files. All non-test files are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00092-sdw-static-site-github-pages.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-1-impl: Built the SDW static presentation site from docs/ (single-page index.html with hero terminal and metrics, FEATURES/README-traceable feature cards, the 8 sdw-run steps in README order with single-run/batch/second-pass/sandbox tabs, workflows, generated skills catalog, install, FAQ, and version-stamped footer), its dark/light token stylesheet with Plus Jakarta Sans and JetBrains Mono, and site.js with persisted theme, scope/how tabs, and copy buttons. Added the stdlib-only scripts/build-site.cjs generator (frontmatter parsing, spec group map, fail-naming-skill validation, deterministic catalog cards, embedded skills-data island, footer version stamping, --root support for fixture trees) and .github/workflows/deploy-site.yml (master push, v*.*.* tags, manual dispatch; pages concurrency without cancellation; least-privilege permissions; generate, verify footer version, upload docs/, deploy). — files: docs/index.html, docs/assets/css/style.css, docs/assets/js/site.js, docs/llms.txt, docs/.nojekyll, scripts/build-site.cjs, .github/workflows/deploy-site.yml

## Architectural Guidance
You are authoring tests for Task 2 (Workflows & Integration) of "00092-sdw-static-site-github-pages". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC9: When a visitor activates a card's View-skill action, the system shall open an accessible dialog showing the full `SKILL.md` text embedded at build time, with Copy Raw, a View-on-GitHub link, and close on Escape or backdrop click.
- AC10: Where a visitor types in the catalog search or selects a group filter pill, the system shall filter the skill cards client-side by name, description, and group without reloading the page.
- AC11: If any skill folder lacks `SKILL.md`, lacks a required frontmatter field, or lacks a group assignment, then the site build shall exit non-zero naming the skill and the workflow shall not deploy.
- AC12: The system shall stamp the `package.json` version into the site footer on every build and the deploy workflow shall fail when the displayed version differs from `package.json`.
- AC13: The system shall include project-scope and global-scope `npx skills` install commands matching the Quickstart in README.md, each with a copy button.
- AC14: When the first deploy succeeds, the system shall set the repository homepage to the Pages URL.
- AC15: When the build script runs twice on unchanged inputs, the system shall produce byte-identical generated output.

Test Plan:
Remove `description` from one `SKILL.md` frontmatter in a scratch copy: the generator exits non-zero naming the skill, and no Pages artifact is uploaded (AC11).

## Test Authoring Instructions
Write failing tests strictly asserting assigned acceptance criteria without modifying production code.

## Implementation Rules (sdw-rules)
Load and follow the shared `sdw-rules` skill before acting (installed under `.agents/skills/sdw-rules/` or `skills/sdw-rules/`). It is the canonical source for the rules below.
- **Simplicity first:** write the minimum code that satisfies the assigned criteria; no speculative abstraction, layering, or configurability.
- **Surgical changes:** touch only the scope fence; no drive-by refactors, renames, or formatting churn.
- **No unrequested features:** implement exactly what the assigned criteria require.

## Test Discipline
- **While iterating:** run only the focused check for the files you touched, such as the single test file that covers them, one case, or `node --check` for syntax; do not re-run the full suite after every edit.
- **Full suite only when required:** the change touches a shared helper, an area shared by several tasks, or a gate failure outside this task's scope; record the run and the reason in `tests`.
- **Before reporting:** run the full suite once and record that run in `tests`.

## Prohibited Actions
- Do not run `git commit`, `git push`, `git branch`, `git checkout`, `git worktree`, or `git tag`. The orchestrator owns version control.
- Do not spawn subagents or delegate this task to another agent.
- Do not modify files outside the scope fence.
- Modifying production code files is strictly prohibited. You may only create or modify test files.
- Do not write run state, prompt files, or the specification.
- Do not record a test you did not execute.
- Do not report `status: "success"` while any assigned criterion is unmet.

## Evidence Schema (`.sdw/state/00092-sdw-static-site-github-pages/run-1797021864631-00092-sdw-static-site-github-p/task-task-2-test.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-2-test",
  "status": "",
  "acIds": [],
  "filesChanged": [],
  "tests": [],
  "summary": ""
}
```
- `status`: `success` when every assigned criterion is met; otherwise `partial`, `failed`, or `blocked`.
- `acIds`: the assigned criteria this task satisfies.
- `filesChanged`: project-relative paths you actually modified or created.
- `tests`: only commands you actually ran, with their real result; `[]` when nothing is testable.
- `summary`: one or two sentences describing what changed.

## Report Contract
Reply to the parent agent with a compact report, not code and not logs:
1. `taskId` and `status` (`success`, `partial`, `failed`, or `blocked`).
2. The project-relative `filesChanged` list.
3. The acceptance criteria ids satisfied.
4. Each test command executed with its result.
5. Blockers, when any criterion could not be met.
When `status` is not `success`, do not write a success evidence file; the parent will abandon and re-dispatch.

## Finish Command
Run this once the evidence file exists:
```bash
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797021864631-00092-sdw-static-site-github-p --task task-2-test --evidence .sdw/state/00092-sdw-static-site-github-pages/run-1797021864631-00092-sdw-static-site-github-p/task-task-2-test.evidence.json
```
