# GitHub Actions Automation & CI/CD

This directory defines the automated GitHub Actions workflows, agentic code review integration, and distribution pipeline for **Spec-Driven Workflow (SDW)**.

---

## 1. Workflow Inventory

| Workflow File | Trigger Events | Primary Responsibilities | Minimal Permissions |
|---|---|---|---|
| [`.github/workflows/ci.yml`](workflows/ci.yml) | `pull_request` (`opened`, `synchronize`, `reopened`) on `main`/`master`/`develop`<br>`push` on `main`/`master`/`develop` | • Validates all specifications in `.sdw/specs/` in authoring mode<br>• Runs the unit test suite (`npm test`)<br>• Executes skill packaging verification when present (`scripts/verify_skills.cjs`) | `contents: read` |
| [`.github/workflows/agentic-code-review.yml`](workflows/agentic-code-review.yml) | `pull_request` (`opened`, `synchronize`, `reopened`, `ready_for_review`) on `main`/`master`/`develop`<br>`workflow_dispatch` with `pr_number` | • Delegates to the reusable `jpolvora/agentic-code-reviewers/.github/workflows/review-remote.yml@release` workflow<br>• Evaluates SDW conformance using [`.github/agentic-code-reviewers-prompt.md`](agentic-code-reviewers-prompt.md)<br>• Skips gracefully on missing credentials via `skip_on_missing_secrets: true` (fork-safe)<br>• Merge-gate job (named `review`) blocks merge if `open_bot_threads` is greater than `0` | `contents: read`<br>`pull-requests: write` |
| [`.github/workflows/release.yml`](workflows/release.yml) | `push` on tags matching `v*.*.*`<br>`workflow_dispatch` with `verify_only` option | • Runs authoring spec validation, unit tests, and packaging checks<br>• Publishes GitHub Release on tag push without build artifacts<br>• Keeps skills consumable directly via `npx skills` | `contents: write` |
| [`.github/workflows/production-promotion.yml`](workflows/production-promotion.yml) | `pull_request` targeting `master` (`opened`, `synchronize`, `reopened`, `edited`, `ready_for_review`) | • Allows only `develop`, `release/*`, or `hotfix/*` to merge into `master`<br>• Fails feature-branch promotions before review starts | `contents: read` |

---

## 2. Configuration & Repository Variables

Reviewer configuration is managed dynamically through repository variables (Settings → Secrets and variables → Actions → Variables) without requiring workflow edits:

| Variable Name | Default Value | Description |
|---|---|---|
| `SDW_CODE_REVIEW_ENGINE` | `opencode-v2` | Code review engine (`opencode-v2`, `opencode`, or `cursor-sdk`) |
| `SDW_CODE_REVIEW_MODEL` | `opencode-go/subq-savant-1.5` | Reviewer model identifier |
| `SDW_CODE_REVIEW_VARIANT` | `max` | Intensity / variant |
| `SDW_CODE_REVIEW_TIMEOUT_MS` | `180000` | Engine timeout in milliseconds |
| `SDW_CODE_REVIEW_MAX_ROUNDS` | `20` | PR review round budget before human handoff |
| `AGENTIC_CODE_REVIEWERS_VERBOSE` | `true` | Verbose runner logging |

The workflow calls the reusable `review-remote.yml@release` workflow from `jpolvora/agentic-code-reviewers`, which downloads the latest release runner and resolves, or installs, the CLI each engine needs: `opencode-v2` requires the OpenCode 2 CLI (`opencode2`, major >= 2; installed as `@opencode/cli` when absent), `opencode` requires the v1 CLI, and `cursor-sdk` uses the Cursor SDK. Manual runs pass `pr_number` from `workflow_dispatch` through to the reusable workflow.

---

## 3. Required Secrets

Configure repository secrets under Settings → Secrets and variables → Actions → Secrets:

| Secret Name | Required By | Description |
|---|---|---|
| `OPENCODE_API_KEY` | `agentic-code-review.yml` | API key required when using the default `opencode-v2` (or `opencode`) review engine |
| `CURSOR_API_KEY` | `agentic-code-review.yml` | API key required when using the `cursor-sdk` review engine |
| `AGENTIC_CODE_REVIEWERS_GITHUB_TOKEN` | `agentic-code-review.yml` | Optional PAT override for posting/resolving review threads; defaults to `github.token` |

### Fork Safety & Credential Fallback
The workflow sets `skip_on_missing_secrets: true`: when a pull request originates from a fork or runs in an environment where the engine secret is not configured, the reusable review job succeeds with `skipped=true`, the merge-gate job is skipped, and pull request status checks remain green rather than failing.

---

## 4. Branching Model & Branch Protection

The repository follows a gitflow lane model:

- `feature/*` integrates into `develop` through pull requests.
- `develop` is the protected integration lane.
- `master` is production and receives promotions from `develop` only; `release/*` and `hotfix/*` are the explicit exceptions.

### Rulesets as code

Branch protection is declared as JSON rulesets in [`.github/rulesets/`](rulesets/) and applied by [`.github/workflows/sync-rulesets.yml`](workflows/sync-rulesets.yml):

| Rule | `develop.json` | `master.json` |
|---|---|---|
| Pull request required | yes | yes |
| Approving reviews | 1 | 0 |
| Dismiss stale reviews on push | yes | yes |
| Required check `test` (`ci.yml`) | yes | yes |
| Required check `review` (`agentic-code-review.yml` merge-gate job, named `review`) | yes | yes |
| Required check `promotion-guard` (`production-promotion.yml`) | no | add after it lands on `master` |
| Conversation resolution | yes | yes |
| Force pushes and deletions | blocked | blocked |

Apply them with:

```bash
gh workflow run sync-rulesets.yml -f ruleset=all
```

The workflow needs a repository secret `RULESET_SYNC_TOKEN` with administration write access; the default `GITHUB_TOKEN` cannot manage rulesets. Rulesets and classic branch protection coexist, so after the rulesets are active, delete the classic rules (`gh api -X DELETE repos/{owner}/{repo}/branches/develop/protection`) to keep one source of truth.

`master` requires 0 approving reviews on purpose: the repository has a single maintainer and GitHub does not count self-approval, so a required human approval would block every production promotion. Promotion is still gated by the `review` and `test` checks, conversation resolution, and `promotion-guard` (once it lands on `master`). Raise the count to 1 after adding a second collaborator.

The merge-gate job in `agentic-code-review.yml` is named `review`, so it emits the stable `review` required status check context already declared in both rulesets, independent of the configured engine (the reusable job itself emits `review / Review (<engine>)`). It declares `needs: review` and fails when the reusable workflow reports `open_bot_threads` greater than `0`, so conversation resolution must stay enabled.

---

## 5. Skills Distribution via `npx skills`

Skills in this repository are distributed as plain Markdown and Node.js CommonJS files:
- There is no compiler, bundler, or build artifact step.
- When a semantic tag (`v*.*.*`) is pushed, `release.yml` creates a release record marking the git tag.
- Consumers install or use skills directly from the repository using `npx skills` (e.g. `npx skills add jpolvora/spec-driven-workflow`).
