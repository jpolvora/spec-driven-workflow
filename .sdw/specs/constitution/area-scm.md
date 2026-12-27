# Area — scm
<!-- sdw-constitution:managed area:scm -->
<!-- sdw-constitution:agent-state area:scm -->
<!-- synthesized-through: 135 -->
## Current state

`scm` is the explicit source-control surface: one configured provider drives GitHub or
Azure DevOps operations, repository automation runs through GitHub Actions, and imported
tracker items close through the delivering pull request.

- `scmProvider` in `.sdw/config.json` selects the active provider (`github` or
  `azure-devops`); `none` disables remote operations safely, and skills authenticate
  with the selected provider CLI instead of guessing whichever CLI exists.
- The provider contract exposes the same operations across providers: tracker import,
  pull-request creation and reuse, checks, review threads, and merge, with
  provider-specific commands kept behind the contract.
- GitHub Actions automation covers continuous integration on pull requests and pushes,
  the agentic code-review workflow, and skills-site deployment publication.
- Imported specifications persist their tracker coordinates in frontmatter: provider,
  item id, and the source repository for cross-repository items.
- The delivering pull request carries the provider closing reference exactly once, as
  `Closes #<id>` for same-repository items and `Closes <owner>/<repo>#<id>` for
  cross-repository items, so merging closes the originating tracker item.
- A declared tracker source that resolves no closing reference fails the shipping gate
  unless `--allow-missing-closing-reference` downgrades it to a recorded warning.
- Pull-request checks and review threads are read through the selected provider, so
  delivery convergence works identically in shape across GitHub and Azure DevOps
  workspaces.
- SCM issues are created in the same two-layer format as local specifications
  (`## Part 1 — For humans`, `## Part 2 — For the implementing agent`):
  `ScmProvider.createWorkItem` serves GitHub and Azure DevOps, unsupported providers
  are refused by name, and a malformed two-layer body is refused before any remote
  call; importing such an issue round-trips the narrative and criteria (00172).
- While an `sdw-run` or `sdw-batch` is active and SCM is configured and authenticated,
  spec/issue authoring creates only the remote issue and leaves `git status` and the
  branch byte-identical; when SCM is unavailable it falls back to a local specification
  with a one-line notice naming the reason and starts no interactive login, and with
  no active run routing is unchanged (00172, 00173).
- The static presentation site lives under `docs/` and is published through GitHub
  Pages: `scripts/build-site.cjs` stamps the packaging version from `package.json`
  into the footer, regenerates the skills-data island (never hand-edited), and renders
  the dedicated constitution page from the `.sdw/specs/constitution` sources.

## Requirements

- `none` (default): SCM integration is disabled. Every SCM-dependent operation is skipped or ignored where applicable, and the skip is reported to the user. The workflow proceeds with local-only behavior; no CLI is probed for execution beyond the capability report.
- `github`: only the GitHub implementation is used, exclusively through the `gh` CLI — importing and loading specifications from issues and querying pull request results. The `az` CLI is never invoked.
- `skills/sdw-spec/scripts/spec_creator.cjs` `importRemoteSpec` writes `id: String(item.id)` and `source: item.source`, and deduplicates imports by `id`.
- `skills/sdw-spec/scripts/providers/github.cjs` already returns `url`; `providers/ado.cjs` returns `data.url` or `_links.html.href`, from which organization and project are derivable.
- `skills/sdw-spec/scripts/validate_spec.cjs` (optional frontmatter keys)
- `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` (`resolveIssueLink`, `ISSUE_CLOSING_KEYWORDS`, `CLOSING_KEYWORD_LINE`, `buildPrBody`, `appendClosingKeyword`, pre-PR gate board)
- `skills/sdw-spec/references/scm_contract.md` and `skills/sdw-ship-pr/references/ship_protocol.md`
- `tests/sdw_ship_pr.test.cjs` already covers same-repo `Closes #N`; `tests/sdw_scm_provider.test.cjs` covers normalized provider output.
- `skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs` lines 89-97 hold the keyword map and the matcher; lines 112-130 read `id`/`source`; line 186 returns an explicit `--body` unchanged; lines 1155-1156 throw pre-PR gate failures before push.
- Vault traps applied: `closing-keyword-needs-default-branch` (a closing reference is inert unless the pull request targets the default branch, so the gate reasons about presence, not merge outcome) and `spec-id-collides-with-issue-number` (`id` must stay the provider item id).

## Acceptance criteria

- AC1: The system shall provide GitHub Actions workflow files under `.github/workflows/` covering continuous integration, agentic code review, and release distribution.
- AC2: When a pull request is opened, synchronized, or reopened, the CI workflow shall validate every specification in `.sdw/ in authoring mode.
- AC3: When a pull request is opened, synchronized, or reopened, the CI workflow shall execute the unit test suite via `npm test`.
- AC4: When the packaging verification script from spec 006 exists, the CI workflow shall execute it as part of the pull request checks.
- AC5: The CI workflow shall run on Node.js 22.20+ with no external npm dependencies beyond the repository's zero-dependency baseline.
- AC6: When a pull request requires review, the code review workflow shall execute the agentic code reviewer against the pull request diff.
- AC7: The code review workflow shall read engine, model, and variant selections from repository Variables with documented fallback defaults.
- AC8: If no review engine credential secret is configured, then the workflow shall skip the review with a notice instead of failing the pull request.
- AC9: When the agentic reviewer publishes findings, the code review workflow shall block merge while unresolved review threads remain.
- AC10: Where the SDW review prompt asset exists, the code review workflow shall pass it to the reviewer as the custom stack prompt.
- AC11: The system shall provide a review prompt asset at `.github/agentic-code-reviewers-prompt.md` encoding SDW conformance checks.
- AC12: When a tag matching `v*.*.*` is pushed, the release workflow shall run specification validation, tests, and packaging verification before publishing.
- AC13: Where the release workflow is dispatched manually, the system shall support verification-only execution without publishing a release.
- AC14: If any validation, test, or verification step fails, then the release workflow shall cancel publication.
- AC15: The system shall limit external workflow actions to official GitHub checkout, setup-node, and artifact actions.
- AC16: The code review workflow shall request minimal permissions consisting of read contents and write pull requests.
- AC17: When the review workflow is dispatched manually with a pull request number, the system shall resolve the pull request context via the GitHub CLI.
- AC18: The release workflow shall publish the repository tag without build artifacts, keeping distribution consumable via `npx skills` directly from the repository.
- AC19: The system shall document required secrets, variables, permissions, and branch protection expectations in the workflow file comments and `.github/AUTOMATION.md`.
- AC20: Where a pull request originates from a fork, the workflow shall skip credentialed steps without failing the check.
- AC1: The system shall support the `scmProvider` property in `.sdw/config.json` with allowed values `none`, `ado`, and `github`, defaulting to `none`.
- AC2: If `scmProvider` holds a value outside the allowed set, then the system shall reject configuration validation with a non-zero exit code.
- AC3: While `scmProvider` is `none`, the system shall skip SCM-dependent operations and report the skip to the user.
- AC5: When `scmProvider` is `ado`, the system shall route all work item and pull request operations exclusively through the `az` CLI.
- AC6: The system shall never invoke an SCM CLI that does not match the configured `scmProvider`.
- AC7: When `sdw-spec import` executes without an explicit provider argument, the system shall resolve the provider from the `scmProvider` configuration value.
- AC8: Where an explicit provider argument is supplied to import, the system shall reject values outside the allowed set with a non-zero exit code.
- AC9: While `scmProvider` is `none`, the system shall reject SCM import operations with an actionable message instructing how to enable a provider.
- AC11: If the configured provider CLI is not authenticated, then the system shall report an actionable error and skip the SCM operation.
- AC12: The system shall never install, authenticate, or reconfigure an SCM CLI on behalf of the user.
- AC13: If the configured provider is unavailable, then the system shall not fall back to another provider.
- AC14: When the orchestrator performs PR review polling while `scmCodeReviewEnabled` is true, the system shall poll using the resolved `scmProvider`.
- AC15: While `scmProvider` is `none`, the orchestrator shall report that polling is disabled instead of executing the polling loop.
- AC16: When `sdw-config check` executes, the system shall validate the `scmProvider` value and report provider CLI presence and authentication status.
- AC17: The system shall record the resolved provider, skip reasons, and SCM errors in the run state file.
- AC18: The system shall register `scmProvider` in `.sdw/config.schema.json` and in the configuration reference documentation.
- AC19: If an SCM-dependent import operation cannot execute, then the system shall fail with a non-zero exit code and an actionable message.
- AC20: When an auxiliary SCM step is skipped due to provider unavailability, the system shall continue the workflow while recording the reason in the run state.
- AC1: The system shall persist the imported tracker item id in the specification frontmatter `id` field and the provider in the `source` field.
- AC2: When `sdw-spec import` writes a specification, the system shall render one line naming the provider and item id under `## Notes`.
- AC4: When `sdw-ship-pr` assembles a pull request body for a specification whose `id` is not null and whose `source` is `azure-devops`, the system shall include `Fixes AB#<id>` in the body.
- AC5: When the specification `id` is null or the `source` is `local`, the system shall omit the closing keyword and every placeholder for it.
- AC6: When `sdw-ship-pr` reuses an existing open pull request, the system shall ensure the closing keyword appears exactly once in the body.
- AC7: When `--dry-run` is supplied, the system shall print the assembled body with the closing keyword without creating or editing a pull request.
- AC8: The system shall record `issueLink` in the JSON report with the fields `id`, `provider`, `keyword`, and `present`.
- AC9: If the specification file cannot be read or the provider is unsupported, then the system shall omit the closing keyword, record `issueLink.present` as `false`, and continue the ship without failing it.
- AC10: The system shall document the frontmatter `id`/`source` contract and the close-keyword mapping in `skills/sdw-spec/SKILL.md` and `skills/sdw-ship-pr/references/ship_protocol.md`.
- AC11: The system shall add tests for the GitHub keyword, the Azure DevOps keyword, a local specification, keyword reuse on an existing pull request, dry-run output, and a missing or unsupported provider.
- AC1: When the GitHub provider imports an issue, the system shall persist `sourceRepo` as `<owner>/<repo>` and `sourceIssue` as the item number in the specification frontmatter.
- AC2: When the Azure DevOps provider imports a work item, the system shall persist `sourceOrg`, `sourceProject`, and `sourceIssue` in the specification frontmatter.
- AC3: When any provider import succeeds, the system shall persist `sourceUrl` with the item URL returned by the provider.
- AC5: If a GitHub specification has no `sourceRepo`, then the system shall fall back to the `Closes #<id>` closing reference.
- AC6: Where a specification declares `source: azure-devops`, the system shall render the closing reference as `Fixes AB#<sourceIssue>`.
- AC7: When `--body` supplies the pull request body, the system shall append the resolved closing reference to that body.
- AC8: While a pull request body already contains a closing line, the system shall strip it before appending, including the qualified form `Closes <owner>/<repo>#<number>`.
- AC9: If a specification declares a tracker `source` and no closing reference resolves, then the system shall refuse to push or create the pull request.
- AC10: Where `--allow-missing-closing-reference` is passed, the system shall record the unresolved reference as a warning and continue shipping.
- AC11: If `sourceIssue` or `sourceRepo` is present with an invalid shape, then the specification validator shall report an error naming the offending key.
- AC12: The system shall document the new frontmatter keys and the fail-closed gate in `scm_contract.md` and `ship_protocol.md`.
- AC13: The system shall cover same-repo GitHub, cross-repo GitHub, Azure DevOps, duplicate suppression, and the fail-closed gate in automated tests.
- AC1: The system shall serve the SDW presentation site as static files from `docs/` at `https://jpolvora.github.io/spec-driven-workflow/` with no server-side runtime.
- AC2: When a commit lands on `master`, when a `v*.*.*` release tag is pushed, or when the workflow is dispatched manually, the system shall regenerate and deploy the site without a manual step.
- AC3: The system shall render a hero with a benefit-led headline, the conformance proof tag, Install and Explore calls to action, an install terminal with Project/Global scope tabs and a copy button, and a metrics strip carrying the headline stats (8-step pipeline, 15 skills, configurable conformance gate, zero runtime dependencies).
- AC4: The system shall render a features section of benefit-led cards whose claims trace to FEATURES.md and README.md and shall introduce no capability that neither document states.
- AC5: The system shall render the 8 `sdw-run` steps in order with the step names and gate outcomes stated in README.md section 2, with tabbed views for single run, batch, second-pass, and sandbox.
- AC6: The system shall provide dark and light themes switchable from the header toggle, defaulting to the stored preference or to `prefers-color-scheme` on first visit, and persisted across reloads.
- AC7: The system shall define typography through font tokens (Plus Jakarta Sans for text and display, JetBrains Mono for code, each with system fallbacks) and shall lay out responsively down to mobile widths without horizontal scrolling.
- AC8: The system shall generate skills catalog cards from `skills/*/SKILL.md` frontmatter showing name, description, invocation names, and group badge, so a skill change updates the catalog without a site edit.
- AC9: When a visitor activates a card's View-skill action, the system shall open an accessible dialog showing the full `SKILL.md` text embedded at build time, with Copy Raw, a View-on-GitHub link, and close on Escape or backdrop click.
- AC10: Where a visitor types in the catalog search or selects a group filter pill, the system shall filter the skill cards client-side by name, description, and group without reloading the page.
- AC11: If any skill folder lacks `SKILL.md`, lacks a required frontmatter field, or lacks a group assignment, then the site build shall exit non-zero naming the skill and the workflow shall not deploy.
- AC12: The system shall stamp the `package.json` version into the site footer on every build and the deploy workflow shall fail when the displayed version differs from `package.json`.
- AC13: The system shall include project-scope and global-scope `npx skills` install commands matching the Quickstart in README.md, each with a copy button.
- AC14: When the first deploy succeeds, the system shall set the repository homepage to the Pages URL.
- AC15: When the build script runs twice on unchanged inputs, the system shall produce byte-identical generated output.
- AC1: The system shall render SCM issue bodies through the existing two-layer scaffold and validator used by local specs, with the pinned area headings and normative criteria in Part 2, and shall introduce no new issue/spec template.
- AC2: If a would-be issue body carries malformed or partial two-layer area markers, then the system shall fail closed before creating the SCM issue and shall report the existing dual-layer near-miss validation error.
- AC3: When an issue written through the new path is imported by `sdw-spec import`, the system shall produce a dual-layer specification that preserves the Part 1 narrative and the Part 2 acceptance-criteria count, order, and wording, and that passes authoring validation on the dual-layer path.
- AC4: The `ScmProvider` contract shall include a create operation implemented for GitHub and Azure DevOps that returns the normalized item identifier and URL, and unsupported providers shall be refused with a named reason.
- AC5: When a spec or issue authoring request arrives while a run or batch is active and SCM is configured and authenticated, the system shall create only the remote SCM issue, keep git status and the current branch byte-identical, and reply with the issue URL.
- Producers: `ScmProvider.createWorkItem` (base, GitHub, Azure DevOps) produces the remote item; `synthesizeCanonicalSpec()` produces the dual-layer body; `isRunOrBatchActive(config)` produces the router signal; `checkScmCapability()` produces the authentication signal.
- Consumers: `sdw-spec` create path consumes the provider and validator; `sdw-router` consumes the active-run and capability signals; `sdw-spec import` later consumes the authored issue body; `sdw-run` and `sdw-batch` state readers are the sources the helper reads, and no consumer writes to them.
- Ordering keys: batch manifest discovery uses file mtime, newest first (`batch_queue.cjs` lines 260-265); open runs sort by `createdAt` (`findOpenRunsForSpec`). The fallback decision is re-read on every router turn, so a run completing between turns restores inactive routing on the next request.
- Legacy data: run states and batch manifests without new fields read exactly as today; an absent `scmProvider` reads as `none`; a missing or unreadable state directory reads as inactive, so authoring outside any run keeps today's routing.
- Multi-attempt and failure-after-success sequences: a stale non-terminal state file after a crashed process may read as active, which only routes authoring away from the tree, and the next router turn re-reads the file; a fallback local spec created during an unavailable-SCM window stays local, and a later authenticated request does not retroactively move it.
- A near-miss marker such as `## Part 1:` or an Area 2 missing: expect creation refused with `area-malformed` or `area-missing` before `gh issue create` runs.
- Provider create exits non-zero: expect a non-zero command exit naming the provider and stderr, with no local specification written.
- The active run completes between detection and creation: expect the issue still created remotely with no local write, and the URL reported.
- Multiple batch manifests exist: expect the newest by mtime to drive the active/inactive decision.
- Unsupported provider (`none` passed to the create path): expect refusal with a named reason and no remote item created. The active-run fallback presentation of this case (local spec plus notice) is pinned by companion 00173-b.
- AC1: While no run or batch is active, the system shall keep today's routing, sending issue wording to SCM in two-layer format and spec wording to a local specification.
- AC2: If SCM is unconfigured or unauthenticated during an active run or batch, then the system shall fall back to a local specification with a notice naming the reason and shall start no interactive authentication flow.
- AC3: The system shall provide router tests covering active with configured and authenticated SCM routing to an issue, active with unconfigured SCM routing to a local spec with a notice, and inactive routing unchanged.
- AC4: The system shall update `skills/sdw-router/SKILL.md` and its routing table, `skills/sdw-spec/SKILL.md` and `scm_contract.md`, `FEATURES.md`, and `docs/index.html` in the same change, regenerating the skills-data island and running the site tests.
- Producers: companion 00172-a produces the signals this split consumes (`isRunOrBatchActive(config)` produces the router signal; `checkScmCapability()` produces the authentication signal). This split produces no new signal; its producers are the regression tests and the documentation surfaces.
- Consumers: `sdw-router` consumes the active-run and capability signals to choose between the SCM issue path and local `sdw-spec new`; readers of `skills/sdw-router/SKILL.md`, the routing table, `scm_contract.md`, `FEATURES.md`, and the site consume the documented contract.
- `scmProvider: "none"` during an active run: expect a local specification and the notice `SCM provider is disabled (none)`, with no remote call.
- `gh` missing or `gh auth status` failing during an active run: expect a local specification and a notice naming the CLI or authentication reason, and no login prompt.
- No active run or batch with SCM configured and authenticated: expect today's routing unchanged (issue wording to SCM, spec wording local), with no active-run default applied.
- A document that still describes only local authoring, or a hand-edited skills-data island: expect the site tests or the build-site consistency check to fail.

## Architecture & stack

- Current stack choice: Node.js >=22.20.0; package dependencies: @opencode/cli; this current stack is replaceable by an equivalent stack.
- Binding observable contracts: CLI surface, configuration schema, interfaces, file formats, and exit codes must stay observable on a rebuild.

## Features / behavior

- Pin and document the routing behaviour around the new SCM issue creation path: while no run or batch is active, routing stays exactly as today (issue wording to SCM in two-layer format, spec wording to a local specification); while a run or batch is active but SCM is unconfigured or unauthenticated, authoring falls back to a local specification with a one-line notice naming the reason and no interactive login; and the router, spec, contract, feature, and site documentation describe that contract. This split (00160-b) delivers parent 00160 AC6-AC9, renumbered locally AC1-AC4; companion 00172-a delivers parent AC1-AC5 (provider create, remote-only authoring, active-run detection, router wiring, import round-trip).
- In scope, split from parent specification 00160 as its AC6-AC9 (renumbered AC1-AC4 in Part 2 with an explicit parent mapping): router regression tests in `tests/sdw_router_issue_default.test.cjs` for inactive routing unchanged and for the unconfigured/unauthenticated fallback with notice, consuming companion 00172-a's wiring; and the documentation sync from parent step 6 (`skills/sdw-router/SKILL.md`, `skills/sdw-router/references/routing_table.md`, `skills/sdw-spec/SKILL.md`, `skills/sdw-spec/references/scm_contract.md`, `FEATURES.md`, `docs/index.html`), including regenerating the skills-data island with `node scripts/build-site.cjs` and running the site tests.

## Configuration

- AC9: If the specification file cannot be read or the provider is unsupported, then the system shall omit the closing keyword, record `issueLink.present` as `false`, and continue the ship without failing it.
- `skills/sdw-spec/scripts/providers/github.cjs` already returns `url`; `providers/ado.cjs` returns `data.url` or `_links.html.href`, from which organization and project are derivable.
- Producers: `ScmProvider.createWorkItem` (base, GitHub, Azure DevOps) produces the remote item; `synthesizeCanonicalSpec()` produces the dual-layer body; `isRunOrBatchActive(config)` produces the router signal; `checkScmCapability()` produces the authentication signal.

## Business rules

- `scmProvider: none` disables every SCM-dependent operation, reports the skip, and leaves local workflows running.
- GitHub uses the `gh` CLI and Azure DevOps uses the `az` CLI exclusively; unsupported providers fail closed with a named reason.
- Provider base branch comes from `branching.integrationBranch`; closing references derive only from stored specification coordinates.

## Data & state

- Reads `.sdw/config.json` SCM settings and spec frontmatter coordinates (`id`, `source`, `sourceIssue`, `sourceRepo`, `sourceOrg`, `sourceProject`, `sourceUrl`); remote issue dedupe records live under `.sdw/state/scm-created/`.

## Interfaces

- `node skills/sdw-spec/scripts/scm_provider_contract.cjs` provider contract; GitHub/Azure DevOps adapters under `skills/sdw-spec/scripts/providers/`.
- Provider CLI calls: `gh issue ...` and `az boards work-item ...`; `sdw-spec import` and `sdw-spec issue create` consume the contract.

## Constraints

- Node.js >=22.20.0 with CommonJS `.cjs` modules and standard-library APIs only.
- Zero runtime npm dependencies and portable paths inside the project root.

## Vocabulary

- **scm**: product area documented in the Product Constitution.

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
