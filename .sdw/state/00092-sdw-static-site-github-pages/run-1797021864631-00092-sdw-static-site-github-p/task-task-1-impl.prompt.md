# Implementation Task Prompt: task-1-impl (00092-sdw-static-site-github-pages)

## Task Context
- **Task ID:** task-1-impl
- **Task Title:** 00092-sdw-static-site-github-pages — Core Logic & Foundation
- **Specification:** /home/jone/source/spec-driven-workflow/.sdw/specs/00092-sdw-static-site-github-pages.md
- **Specification Slug:** 00092-sdw-static-site-github-pages
- **Run ID:** run-1797021864631-00092-sdw-static-site-github-p
- **Working Directory:** `.`
- **Evidence File Destination:** `.sdw/state/00092-sdw-static-site-github-pages/run-1797021864631-00092-sdw-static-site-github-p/task-task-1-impl.evidence.json`

## Description
Implement core modules, state management, and baseline logic to satisfy test suite without modifying test files.

## Assigned Acceptance Criteria
- AC1: The system shall serve the SDW presentation site as static files from `docs/` at `https://jpolvora.github.io/spec-driven-workflow/` with no server-side runtime.
- AC2: When a commit lands on `master`, when a `v*.*.*` release tag is pushed, or when the workflow is dispatched manually, the system shall regenerate and deploy the site without a manual step.
- AC3: The system shall render a hero with a benefit-led headline, the conformance proof tag, Install and Explore calls to action, an install terminal with Project/Global scope tabs and a copy button, and a metrics strip carrying the headline stats (8-step pipeline, 15 skills, configurable conformance gate, zero runtime dependencies).
- AC4: The system shall render a features section of benefit-led cards whose claims trace to FEATURES.md and README.md and shall introduce no capability that neither document states.
- AC5: The system shall render the 8 `sdw-run` steps in order with the step names and gate outcomes stated in README.md section 2, with tabbed views for single run, batch, second-pass, and sandbox.
- AC6: The system shall provide dark and light themes switchable from the header toggle, defaulting to the stored preference or to `prefers-color-scheme` on first visit, and persisted across reloads.
- AC7: The system shall define typography through font tokens (Plus Jakarta Sans for text and display, JetBrains Mono for code, each with system fallbacks) and shall lay out responsively down to mobile widths without horizontal scrolling.
- AC8: The system shall generate skills catalog cards from `skills/*/SKILL.md` frontmatter showing name, description, invocation names, and group badge, so a skill change updates the catalog without a site edit.

## Remaining Acceptance Criteria (do not regress)
Other tasks own these criteria. Do not claim them and do not break them:
- AC9
- AC10
- AC11
- AC12
- AC13
- AC14
- AC15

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
- task-1-test: Created tests/sdw_site.test.cjs with 14 falsifiable node:test cases covering AC1-AC8: static docs/ site and assets, deploy workflow triggers and Pages steps, hero headline/proof/CTAs/terminal/metrics, FEATURES/README-traceable feature cards, the 8 sdw-run steps in README order with tabbed views, persisted theme toggle with prefers-color-scheme default, CSS font/light-theme/responsive tokens, and catalog generation from skills/*/SKILL.md frontmatter including a stdlib-only generator check against a scratch fixture tree under os.tmpdir(). All 14 cases fail against the current tree because the site, generator, and workflow have not been built yet; no production code was modified. — files: tests/sdw_site.test.cjs

## Architectural Guidance
You are implementing Task 1 (Core Logic) for "00092-sdw-static-site-github-pages". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The system shall serve the SDW presentation site as static files from `docs/` at `https://jpolvora.github.io/spec-driven-workflow/` with no server-side runtime.
- AC2: When a commit lands on `master`, when a `v*.*.*` release tag is pushed, or when the workflow is dispatched manually, the system shall regenerate and deploy the site without a manual step.
- AC3: The system shall render a hero with a benefit-led headline, the conformance proof tag, Install and Explore calls to action, an install terminal with Project/Global scope tabs and a copy button, and a metrics strip carrying the headline stats (8-step pipeline, 15 skills, configurable conformance gate, zero runtime dependencies).
- AC4: The system shall render a features section of benefit-led cards whose claims trace to FEATURES.md and README.md and shall introduce no capability that neither document states.
- AC5: The system shall render the 8 `sdw-run` steps in order with the step names and gate outcomes stated in README.md section 2, with tabbed views for single run, batch, second-pass, and sandbox.
- AC6: The system shall provide dark and light themes switchable from the header toggle, defaulting to the stored preference or to `prefers-color-scheme` on first visit, and persisted across reloads.
- AC7: The system shall define typography through font tokens (Plus Jakarta Sans for text and display, JetBrains Mono for code, each with system fallbacks) and shall lay out responsively down to mobile widths without horizontal scrolling.
- AC8: The system shall generate skills catalog cards from `skills/*/SKILL.md` frontmatter showing name, description, invocation names, and group badge, so a skill change updates the catalog without a site edit.

Architectural Approach:
The reference site proves the pattern inside the same author's ecosystem: Pages with `build_type: workflow`, source `docs/`, a catalog regenerated on every deploy (`node bin/build-site.js`, never `--bump` in CI), a footer-version check against `package.json`, one deploy at a time (`concurrency: pages`, `cancel-in-progress: false`), and a design system in `docs/assets/css/style.css` built on CSS custom-property tokens with `[data-theme="light"]` overrides, a persisted theme toggle, Google Fonts typography tokens with system fallbacks, responsive breakpoints down to 480px, `prefers-reduced-motion` support, sticky header with scrollspy dot-nav, skill cards with search/filter, and a modal that shows each skill's full text. SDW adopts the mechanism and design discipline, replacing the content: 15 skills instead of 62, an 8-step pipeline instead of 10, and a default conformance gate of 8/10 instead of 9.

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

## Evidence Schema (`.sdw/state/00092-sdw-static-site-github-pages/run-1797021864631-00092-sdw-static-site-github-p/task-task-1-impl.evidence.json`)
Write this file when the work is done. Fill every field honestly; no field is pre-filled:
```json
{
  "taskId": "task-1-impl",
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
node "/home/jone/source/spec-driven-workflow/skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-1797021864631-00092-sdw-static-site-github-p --task task-1-impl --evidence .sdw/state/00092-sdw-static-site-github-pages/run-1797021864631-00092-sdw-static-site-github-p/task-task-1-impl.evidence.json
```
