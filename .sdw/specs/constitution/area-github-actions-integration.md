# Area — github-actions-integration
<!-- sdw-constitution:managed area:github-actions-integration -->
## Current state

The repository currently ships no `.github/` automation: pull requests receive no automated specification validation, no test gate, no review enforcement, and version tags publish nothing. This specification establishes the repository's GitHub Actions integration as three workflow files plus one review prompt asset, adapted from the proven `workflow-skills` project examples (`.github/workflows/ci.yml`, `agentic-code-review.yml`, `deploy-site.yml`).

1. **Continuous Integration (`.github/workflows/ci.yml`)**: triggers on pull requests and on pushes to the default branch. Runs Node.js 22, validates every specification in `.sdw/specs/` in authoring mode, executes `npm test`, and runs the skill packaging verification script once it exists (spec 006).
2. **Agentic Code Review (`.github/workflows/agentic-code-review.yml`)**: triggers on pull request lifecycle events and manual dispatch. Runs the external `agentic-code-reviewers` runner against the pull request diff with an engine, model, and variant selected through repository Variables (defaults documented in the workflow), posts findings as review comments, and blocks merge while unresolved review threads exist. When no engine credential secret is configured (fork pull requests, fresh clones), the workflow skips with a notice instead of failing.
3. **Release and Distribution (`.github/workflows/release.yml`)**: triggers on semantic version tags (`v*.*.*`) and manual dispatch. Repeats validation, tests, and packaging verification, then publishes the repository tag for discovery through the open `npx skills` ecosystem (`vercel-labs/skills` / skills.sh). No build output is produced: distributed skills are the plain Markdown and Node.js files in the repository, keeping distribution vendor-neutral.

Additionally, `.github/agentic-code-reviewers-prompt.md` encodes the SDW-specific review contract (EARS conformance, three-tier skill budgets, agent agnosticism, breaking-changes policy, and the no-unrequested-commit rule) as the custom prompt for the reviewer's Custom stack.

Ownership boundary: this specification owns all `.github/workflows/` YAML files and the review prompt asset; spec 006 retains ownership of the packaging format and the `scripts/verify_skills.cjs` verification helper that the workflows invoke.

### Design Intent

Reuse the battle-tested workflow shapes from `workflow-skills` (validated on a public repository) while stripping project-specific machinery that SDW does not need, such as the GitHub Pages catalog deployment. Workflow logic delegates to deterministic Node.js scripts already owned by the repository instead of embedding logic in YAML, keeping the automation agent- and harness-agnostic per AGENTS.md rule 5. The review engine stays configurable through repository Variables so no workflow hard-codes a vendor model, and credential-less environments degrade gracefully rather than blocking contributors.

## Delivered by

| Prefix | Slug |
|---|---|
| 00011 | 00011-github-actions-integration |
<!-- /sdw-constitution:managed -->
