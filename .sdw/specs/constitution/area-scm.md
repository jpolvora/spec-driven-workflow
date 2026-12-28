# Area — scm
<!-- sdw-constitution:managed area:scm -->
<!-- sdw-constitution:agent-state area:scm -->
<!-- synthesized-through: 215 -->
## Current state

`scm` is the repository's explicit source-control and automation surface. A single configured provider routes GitHub (`gh`) or Azure DevOps (`az`) operations—tracker import, issue creation, pull-request creation and reuse, check watching, review-thread inspection, and merge—behind one unified contract, while `none` safely disables remote calls so local workflows continue undisturbed. Repository automation runs through GitHub Actions for pull-request CI, agentic code review, release verification, and GitHub Pages publishing of the static presentation site under `docs/`.

End to end, imported tracker items persist their provider coordinates in specification frontmatter, and remote issues created through `sdw-spec issue create` reuse the canonical specification body format (full title H1, human prose, and `## Implementation Plan`) so importing an authored issue round-trips narrative and acceptance criteria intact. During delivery, `sdw-ship-pr` reads those persisted coordinates to attach the provider closing reference exactly once on the pull request body—refusing to push if a tracker-backed specification resolves no closing reference unless explicitly waived.

Neighboring areas plug directly into this boundary: `sdw-config` validates `scmProvider` and reports CLI presence and authentication status without installing or logging in; `sdw-router` defaults spec/issue authoring to remote issue creation while an `sdw-run` or `sdw-batch` is active and SCM is available, falling back to a local draft with a one-line notice otherwise; `sdw-spec` consumes the provider contract for imports and issue creation; and `sdw-run` plus `sdw-batch` poll checks and converge pull requests through the resolved provider rather than guessing a CLI.

## Architecture & stack

- **Binding observable contracts:** the unified `ScmProvider` interface (`fetchWorkItem`, `queryWorkItems`, `createWorkItem`, `supportsNativeWatch`, `watchPrChecks`, `isPullRequestMerged`), the `scmProvider` config key, specification frontmatter coordinate keys, pull-request closing-reference syntax, GitHub Actions workflow triggers and permissions, static site build outputs, and non-zero failure exit codes must remain observable across rebuilds.
- Current stack choice: Node.js >=22.20.0 (replaceable); implemented using CommonJS `.cjs` modules and standard-library APIs, delegating remote calls to `gh` or `az` CLIs and publishing static HTML/CSS/JS assets from `docs/`.

## Business rules

- `scmProvider: none` disables every SCM-dependent operation, reports the skip, and leaves local-only workflows running without probing CLIs for execution beyond capability reporting.
- `github` uses only the `gh` CLI and `azure-devops` uses only the `az` CLI; the system never invokes a mismatched CLI, never falls back to another provider, and never installs, authenticates, or reconfigures a CLI on the user's behalf.
- Unsupported providers (including `none` passed to creation) fail closed with a named reason before any remote call.
- Remote issues created through the provider must carry a valid canonical two-layer body; malformed or partial markers fail closed before `createWorkItem` runs, and no local specification, registry row, or working-tree change is written.
- While an `sdw-run` or `sdw-batch` is active and SCM is configured and authenticated, authoring creates only the remote issue and leaves `git status` and the current branch unchanged; when SCM is unavailable it falls back to a local specification with a notice naming the reason and starts no interactive login. With no active run or batch, routing stays unchanged.
- Pull-request closing references derive strictly from persisted frontmatter coordinates (`Closes #<id>` for same-repo GitHub, `Closes <sourceRepo>#<sourceIssue>` for cross-repo GitHub, `Fixes AB#<sourceIssue>` for Azure DevOps) and appear at most once—stripping any existing closing line before appending, including when `--body` is supplied.
- Local and `null`/`none` specifications omit closing keywords and placeholders completely.
- A tracker-backed specification whose closing reference cannot be resolved blocks push and pull-request creation unless `--allow-missing-closing-reference` downgrades the failure to a recorded warning.
- GitHub Actions review and release workflows skip credentialed steps on fork pull requests or missing secrets instead of failing; unresolved review threads block merge, and any failed validation, test, or verification step cancels release publication.
- The `docs/` site build fails non-zero when any skill folder lacks `SKILL.md`, a required frontmatter field, or a group assignment, or when the stamped footer version diverges from `package.json`.

## Features / behavior

- **Unified provider contract:** normalizes work-item fetch, query, create, check watching, and merged-state checks across GitHub and Azure DevOps, keeping provider-specific commands behind the contract.
- **Remote issue authoring:** `sdw-spec issue create` validates the canonical body, optionally checks priority (`low`, `mid`, `high`, `urgent`), creates the remote item, and returns normalized coordinates (`id`, `title`, `url`, `state`).
- **Tracker import and closing linkage:** imports persist provider coordinates in frontmatter so `sdw-ship-pr` appends the matching closing reference when creating or reusing pull requests and records `issueLink` (`id`, `provider`, `keyword`, `present`) in JSON output.
- **Active-run routing:** checks run and batch state on every router turn (newest batch manifest by mtime, open runs sorted by `createdAt`); missing or unreadable state reads as inactive, and a fallback local spec created while offline stays local on later authenticated turns.
- **CI, review, and release automation:** workflows under `.github/workflows/` validate specifications in authoring mode, run `npm test`, execute packaging verification when present, run the agentic code reviewer with `.github/agentic-code-reviewers-prompt.md` using repository variables and defaults, and verify tags matching `v*.*.*` (supporting manual verification-only dispatch without publishing).
- **Static presentation site:** serves `docs/` on GitHub Pages with dark/light theme persistence, responsive layout, hero and install terminal (`npx skills` project/global commands with copy buttons), metrics strip, feature cards grounded in repository docs, tabbed `sdw-run` pipeline views, client-side skills catalog search and group filtering, accessible skill-detail modal with raw copy and GitHub link, and a rendered constitution page.

## Data & state

- Reads `scmProvider`, `scmCodeReviewEnabled`, and `branching.integrationBranch` from `.sdw/config.json`.
- Persists tracker coordinates in specification frontmatter: `id` (string item id or `null`), `source` (`github`, `azure-devops`, or `local`), `sourceIssue` (positive integer), `sourceRepo` (`owner/repo`), `sourceOrg`, `sourceProject`, and `sourceUrl` (absolute URL).
- Records resolved provider, skip reasons, and SCM errors in run state, and `issueLink` in ship-PR JSON reports.
- Keeps remote issue dedupe records under `.sdw/state/scm-created/`.
- Generates deterministic, byte-identical site data islands from `skills/*/SKILL.md` frontmatter and `.sdw/specs/constitution` sources via `scripts/build-site.cjs` (never hand-edited).

## Configuration

- `scmProvider`: allowed values `none` (default), `github`, and `azure-devops`; invalid values fail `sdw-config check` with a non-zero exit code.
- `scmCodeReviewEnabled`: enables pull-request review polling using the resolved provider when true; while `scmProvider` is `none`, polling reports disabled.
- `branching.integrationBranch`: supplies the provider base branch for pull requests.
- GitHub Actions review workflow reads engine, model, and variant from repository Variables with documented fallback defaults and uses official GitHub checkout, setup-node, and artifact actions with minimal permissions (read contents, write pull requests).

## Interfaces

- Contract and adapters: `skills/sdw-spec/scripts/scm_provider_contract.cjs`, `skills/sdw-spec/scripts/providers/github.cjs`, and `skills/sdw-spec/scripts/providers/ado.cjs`.
- Provider CLIs: `gh` (GitHub issues, checks, pull requests) and `az` (Azure DevOps work items and pull requests).
- Skill entry points: `sdw-spec import`, `sdw-spec issue create`, `sdw-config check`, and `sdw-ship-pr` (supporting `--dry-run`, `--body`, and `--allow-missing-closing-reference`).
- Site build: `node scripts/build-site.cjs` (exits non-zero on missing skill metadata, missing group, or version mismatch).
- Automation docs and review prompt: `.github/AUTOMATION.md` and `.github/agentic-code-reviewers-prompt.md`.

## Constraints

- Zero runtime npm dependencies on Node.js >=22.20.0 using CommonJS `.cjs` modules and standard-library APIs only.
- All file paths stay portable inside the project root.
- Provider credentials remain in user or CI environments; workflows never fail forks for missing secrets.
- Closing-reference presence does not guarantee merge closure unless the pull request targets the default branch, so the gate validates presence rather than merge outcome.

## Vocabulary

- **SCM provider**: the single configured remote tracker and pull-request backend (`github` or `azure-devops`), or `none` when disabled.
- **Closing reference**: the provider-specific pull-request keyword line (`Closes #N`, `Closes owner/repo#N`, or `Fixes AB#N`) linking delivery to an imported tracker item.
- **NormalizedWorkItem**: canonical work-item payload returned identically across providers (`id`, `title`, `description`, `acceptanceCriteria`, `source`, `repo`, `org`, `project`, `url`, `state`, `tags`).
- **Skills-data island**: build-generated catalog payload embedded into `docs/` from `skills/*/SKILL.md` frontmatter.

<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00011 | GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution |
| 00012 | SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable |
| 00051 | issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id |
| 00080 | Always carry the SCM closing reference for specs imported from a provider (incl. cross-repo items) |
| 00092 | SDW static presentation site (GitHub Pages) mirroring workflow-skills |
| 00172 | SCM issue create, two-layer issue bodies, and active-run routing (split 00160-a of issue 233) |
| 00173 | SCM routing fallback tests and documentation sync (split 00160-b of issue 233) |
| 00430 | Enforce risk traceability validation on unlabelled tracker draft specs |
<!-- /sdw-constitution:managed -->
