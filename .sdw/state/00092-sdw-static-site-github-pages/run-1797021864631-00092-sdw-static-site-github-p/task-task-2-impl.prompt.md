# Implementation Task Prompt: task-2-impl (00092-sdw-static-site-github-pages)

## Task Context
- **Task ID:** task-2-impl
- **Task Title:** 00092-sdw-static-site-github-pages — Workflows, Verification & PR Integration
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00092-sdw-static-site-github-pages.md
- **Specification Slug:** 00092-sdw-static-site-github-pages
- **Run ID:** run-1797021864631-00092-sdw-static-site-github-p
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00092-sdw-static-site-github-pages/run-1797021864631-00092-sdw-static-site-github-p/task-task-2-impl.evidence.json`

## Description
Implement downstream workflow loops, reviews, and integrations to satisfy test suite without modifying test files.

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
- `docs/index.html`
- `bin/build-site.js`
- `docs/assets/css/style.css`
- `.sdw/config.json`
- `docs/assets/js/site.js`
- `docs/llms.txt`
- `scripts/build-site.cjs`
- `.github/workflows/deploy-site.yml`

## Scope Fence
- **Permitted:** only production code files (the target files above, plus new production files required by the assigned criteria). All test files are explicitly excluded.
- **Forbidden:** modifying test files matching configured test file patterns (tests/**, **/*.test.*, **/*.spec.*). Test file modifications are strictly prohibited.
- **Forbidden:** files owned by other tasks, `.sdw/state/**`, task prompt and evidence files of other tasks, and `.git/**`.
- **Forbidden:** editing the specification (`/home/jone/source/spec-driven-workflow/.sdw/specs/00092-sdw-static-site-github-pages.md`); report a needed spec change instead.

## Dependency Context
Previously accepted tasks this task builds on:
- task-2-test: Created tests/sdw_site_interactions.test.cjs asserting AC9-AC15 offline and deterministically with tmp fixture roots (never mutating real skills/, docs/, or package.json): AC9 dialog markup/wiring plus embedded 15-key skills-data island (sdw-run verbatim) and a fixture generator island; AC10 search-input and group-pill filtering with data-name/data-group cards; AC11 fail-closed generator exits naming the skill for missing description, missing SKILL.md, and ungrouped skill, plus workflow no-deploy gating; AC12 committed and fixture-stamped footer version equals package.json and the deploy workflow exits 1 on mismatch before upload; AC13 README-matching project/global npx skills commands each with a data-copy button; AC15 byte-identical output across two generator runs. AC14 homepage setting is manual post-deploy only and is declared as a skipped test, not an executable assertion. No production files were modified; all executable AC9-AC13/AC15 assertions pass against task-1, so no genuine failures remain to report. — files: tests/sdw_site_interactions.test.cjs

## Architectural Guidance
You are implementing Task 2 (Workflows & Integration) for "00092-sdw-static-site-github-pages". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC9: When a visitor activates a card's View-skill action, the system shall open an accessible dialog showing the full `SKILL.md` text embedded at build time, with Copy Raw, a View-on-GitHub link, and close on Escape or backdrop click.
- AC10: Where a visitor types in the catalog search or selects a group filter pill, the system shall filter the skill cards client-side by name, description, and group without reloading the page.
- AC11: If any skill folder lacks `SKILL.md`, lacks a required frontmatter field, or lacks a group assignment, then the site build shall exit non-zero naming the skill and the workflow shall not deploy.
- AC12: The system shall stamp the `package.json` version into the site footer on every build and the deploy workflow shall fail when the displayed version differs from `package.json`.
- AC13: The system shall include project-scope and global-scope `npx skills` install commands matching the Quickstart in README.md, each with a copy button.
- AC14: When the first deploy succeeds, the system shall set the repository homepage to the Pages URL.
- AC15: When the build script runs twice on unchanged inputs, the system shall produce byte-identical generated output.

Test Plan:
Remove `description` from one `SKILL.md` frontmatter in a scratch copy: the generator exits non-zero naming the skill, and no Pages artifact is uploaded (AC11).

## Implementation Instructions
Satisfy the existing test suite. Modifying test files is strictly prohibited.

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
- Modifying test files is strictly prohibited. Test suite assertions must not be weakened or altered.
- Do not write run state, prompt files, or the specification.
- Do not record a test you did not execute.
- Do not report `status: "success"` while any assigned criterion is unmet.

## Evidence Schema (`.sdw/state/00092-sdw-static-site-github-pages/run-1797021864631-00092-sdw-static-site-github-p/task-task-2-impl.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-2-impl",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797021864631-00092-sdw-static-site-github-p --task task-2-impl --evidence .sdw/state/00092-sdw-static-site-github-pages/run-1797021864631-00092-sdw-static-site-github-p/task-task-2-impl.evidence.json
```
