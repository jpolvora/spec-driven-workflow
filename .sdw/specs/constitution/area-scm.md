# Area — scm
<!-- sdw-constitution:managed area:scm -->
## Current state

<!-- sdw-constitution:agent-state area:scm -->
<!-- synthesized-through: 63 -->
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
- The static presentation site lives under `docs/` and is published through GitHub
  Pages: `scripts/build-site.cjs` stamps the packaging version from `package.json`
  into the footer, regenerates the skills-data island (never hand-edited), and renders
  the dedicated constitution page from the `.sdw/specs/constitution` sources.
<!-- /sdw-constitution:agent-state -->

## Delivered features

| Prefix | Feature |
|---|---|
| 00011 | GitHub Actions Integration — CI, Agentic Code Review, and Skills Distribution |
| 00012 | SCM Provider Selection — Explicit GitHub/Azure DevOps Routing with Safe Disable |
| 00051 | issue linkage: imported SCM issues close automatically when the implementing pull request references the source item id |
| 00080 | Always carry the SCM closing reference for specs imported from a provider (incl. cross-repo items) |
| 00092 | SDW static presentation site (GitHub Pages) mirroring workflow-skills |
<!-- /sdw-constitution:managed -->
