# Step 3 Artifact: DAG Plan

- **Specification Slug:** 00224-us-366-feat-repo-add-repository-local-s
- **Run ID:** run-1798084583481-00224-us-366-feat-repo-add-rep
- **Step:** 3 (DAG Generation)
- **Status:** completed
- **Exec Mode:** sequential
- **Fallback Reason:** no-worktrees
- **Generated At:** 2026-12-24T03:57:28.168Z

## Complexity Analysis

- **Level:** standard
- **Acceptance Criteria Count:** 6
- **Detected Touchpoints:** cli, state, vcs, pr, ui

## Task Decomposition

| Task ID | Title | Dependencies | Covered ACs | Target Files |
|---|---|---|---|---|
| task-1-test | 00224-us-366-feat-repo-add-repository-local-s — Test Authoring (Core Logic & Foundation) | none | AC1, AC2, AC3 | inferred |
| task-1-impl | 00224-us-366-feat-repo-add-repository-local-s — Core Logic & Foundation | task-1-test, task-2-test | AC1, AC2, AC3 | `.agents/skills/sdw-release/SKILL.md`<br>`AGENTS.md` |
| task-2-test | 00224-us-366-feat-repo-add-repository-local-s — Test Authoring (Workflows & Integration) | none | AC4, AC5, AC6 | inferred |
| task-2-impl | 00224-us-366-feat-repo-add-repository-local-s — Workflows & Integration | task-2-test, task-1-impl | AC4, AC5, AC6 | `.agents/skills/sdw-release/SKILL.md` |

## Exact Files Coverage

| Path | Assigning Tasks | Status | Waiver Reason |
|---|---|---|---|
| `.agents/skills/sdw-release/SKILL.md` | task-1-impl, task-2-impl | assigned | - |
| `AGENTS.md` | task-1-impl | assigned | - |

## Ordered-step Coverage

| Step | Covering Task | Reason |
|---|---|---|
| 1 | task-1-impl | - |
| 2 | task-1-impl | - |
| 3 | task-1-impl | - |

## Task Context Prompts

### Context Prompt: `00224-task-1-test` — 00224-us-366-feat-repo-add-repository-local-s — Test Authoring (Core Logic & Foundation)

```markdown
You are authoring tests for Task 1 of "00224-us-366-feat-repo-add-repository-local-s". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC1: The repository shall contain `.agents/skills/sdw-release/SKILL.md` as an instructions-only skill and shall not add any script file or executable file for the release skill.
- AC2: The `sdw-release` skill instructions shall cover the complete sequence of bumping the version, committing, opening the develop-to-master promotion pull request, converging checks and review threads, merging, tagging, watching the release workflow, verifying the GitHub Release, and returning to `develop`.
- AC3: When `/sdw-release` is invoked, the `AGENTS.md` autoload shall direct the agent to `.agents/skills/sdw-release/SKILL.md` and shall treat the invocation as explicit authorization to run the full release sequence without per-step confirmation.

Architectural Approach:
Goal: Add a repository-only development skill at `.agents/skills/sdw-release/SKILL.md` that automates the full release sequence for `spec-driven-workflow`: bump the version, commit, open a promotion pull request to `master`, converge required checks and review threads, merge, and publish the release tag and GitHub Release. Register the skill in `AGENTS.md` so invoking `/sdw-release` runs the documented release workflow end to end without per-step confirmation.

Test Plan:
If `.agents/skills/sdw-release/` contains a script, binary, or `scripts/` directory, then the instructions-only requirement fails verification.
```

### Context Prompt: `00224-task-1-impl` — 00224-us-366-feat-repo-add-repository-local-s — Core Logic & Foundation

```markdown
You are implementing Task 1 for "00224-us-366-feat-repo-add-repository-local-s". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC1: The repository shall contain `.agents/skills/sdw-release/SKILL.md` as an instructions-only skill and shall not add any script file or executable file for the release skill.
- AC2: The `sdw-release` skill instructions shall cover the complete sequence of bumping the version, committing, opening the develop-to-master promotion pull request, converging checks and review threads, merging, tagging, watching the release workflow, verifying the GitHub Release, and returning to `develop`.
- AC3: When `/sdw-release` is invoked, the `AGENTS.md` autoload shall direct the agent to `.agents/skills/sdw-release/SKILL.md` and shall treat the invocation as explicit authorization to run the full release sequence without per-step confirmation.

Architectural Approach:
Goal: Add a repository-only development skill at `.agents/skills/sdw-release/SKILL.md` that automates the full release sequence for `spec-driven-workflow`: bump the version, commit, open a promotion pull request to `master`, converge required checks and review threads, merge, and publish the release tag and GitHub Release. Register the skill in `AGENTS.md` so invoking `/sdw-release` runs the documented release workflow end to end without per-step confirmation.

Test Plan:
If `.agents/skills/sdw-release/` contains a script, binary, or `scripts/` directory, then the instructions-only requirement fails verification.
```

### Context Prompt: `00224-task-2-test` — 00224-us-366-feat-repo-add-repository-local-s — Test Authoring (Workflows & Integration)

```markdown
You are authoring tests for Task 2 of "00224-us-366-feat-repo-add-repository-local-s". Write failing tests strictly asserting assigned acceptance criteria without modifying production code:
- AC4: If a required check fails, an unresolved review thread remains, the merge is refused, or the release workflow fails, then the skill instructions shall stop and report the blocking condition without merging or tagging.
- AC5: The skill instructions shall forbid `--admin`, `--force`, `--delete-branch`, history rewrites, and bypassing failed gates, and shall preserve zero unowned work loss and surgical release-only commits.
- AC6: The change shall not modify `skills/`, `scripts/`, `.github/workflows/release.yml`, or site skill-catalog data, and existing product skill validation checks shall remain green.

Architectural Approach:
Goal: Add a repository-only development skill at `.agents/skills/sdw-release/SKILL.md` that automates the full release sequence for `spec-driven-workflow`: bump the version, commit, open a promotion pull request to `master`, converge required checks and review threads, merge, and publish the release tag and GitHub Release. Register the skill in `AGENTS.md` so invoking `/sdw-release` runs the documented release workflow end to end without per-step confirmation.

Test Plan:
If `.agents/skills/sdw-release/` contains a script, binary, or `scripts/` directory, then the instructions-only requirement fails verification.
```

### Context Prompt: `00224-task-2-impl` — 00224-us-366-feat-repo-add-repository-local-s — Workflows & Integration

```markdown
You are implementing Task 2 for "00224-us-366-feat-repo-add-repository-local-s". Satisfy the existing test suite without modifying test files. Focus strictly on:
- AC4: If a required check fails, an unresolved review thread remains, the merge is refused, or the release workflow fails, then the skill instructions shall stop and report the blocking condition without merging or tagging.
- AC5: The skill instructions shall forbid `--admin`, `--force`, `--delete-branch`, history rewrites, and bypassing failed gates, and shall preserve zero unowned work loss and surgical release-only commits.
- AC6: The change shall not modify `skills/`, `scripts/`, `.github/workflows/release.yml`, or site skill-catalog data, and existing product skill validation checks shall remain green.

Architectural Approach:
Goal: Add a repository-only development skill at `.agents/skills/sdw-release/SKILL.md` that automates the full release sequence for `spec-driven-workflow`: bump the version, commit, open a promotion pull request to `master`, converge required checks and review threads, merge, and publish the release tag and GitHub Release. Register the skill in `AGENTS.md` so invoking `/sdw-release` runs the documented release workflow end to end without per-step confirmation.

Test Plan:
If `.agents/skills/sdw-release/` contains a script, binary, or `scripts/` directory, then the instructions-only requirement fails verification.
```

