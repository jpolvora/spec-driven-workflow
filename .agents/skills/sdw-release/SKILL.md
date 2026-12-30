---
name: sdw-release
description: Run the full repository release sequence for spec-driven-workflow, from version bump to verified GitHub Release.
invocation_names:
  - sdw-release
  - /sdw-release
metadata:
  internal: true
---
# sdw-release

> When this skill is loaded, output "sdw-release loaded."
> Version: read `version` from `package.json` and render it as `v<version>`; never hardcode the version in this skill.

Repository-only release instructions for `spec-driven-workflow`. This skill lives at `.agents/skills/sdw-release/` with `metadata.internal: true`, so local agent harnesses discover it natively while default consumer discovery (`npx skills`) excludes it unless `INSTALL_INTERNAL_SKILLS=1` is set; it is not a shipped product skill, adds no script or executable file, and changes no site skill-catalog data. Invoking `/sdw-release` is explicit authorization to run the full sequence below without asking again for each step.

> **Rules:** apply [sdw-rules](../../../skills/sdw-rules/SKILL.md) and the release-relevant rules in `AGENTS.md` before changing anything. Preserve zero unowned work loss: never discard unowned changes, and stash or preserve unowned work instead of discarding it.

## Sequence

1. **Prepare.** Confirm you are on `develop`, authenticate with `gh auth status`, and inspect `git status --short`. Require a clean or understood working tree; never discard unowned changes. Keep commits surgical and release-only: stage only release-owned files, by explicit path.

2. **Determine and bump version.** Read the current `version` from `package.json` and determine the next semantic version from the change set since the last tag (feature to minor, fix to patch). Bump the version with `npm version <version> --no-git-tag-version`, which updates `package.json` and `package-lock.json`. Update the README packaging and tag examples to the new version.

3. **Record changelog and site output.** Append the release entry with `node scripts/append_changelog.cjs`, then run `node scripts/build-site.cjs` to stamp `docs/index.html` and regenerate the site output. Never hand-edit the generated skills-data island.

4. **Validate.** Run `node skills/sdw-config/scripts/sdw_config.cjs check --root . --json`, `node scripts/verify_skills.cjs verify`, `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`, and `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`. Fix failures in release-owned files or stop and report the blocking condition.

5. **Commit and push `develop`.** Stage only release-owned files (`package.json`, `package-lock.json`, `README.md`, `CHANGELOG.md`, `docs/index.html`) by explicit path, then commit with `git commit -m "chore(release): bump version to <version>"` and push `develop` with `git push origin develop`.

6. **Open the promotion pull request.** Create the develop-to-master promotion pull request titled `chore(release): v<version>` with a release summary, using `gh pr create --base master --head develop --title "chore(release): v<version>" --body-file <file>`. Read the PR number from the command output; never infer it. On retry, reuse the existing promotion pull request without creating a duplicate pull request.

7. **Converge checks and review threads.** Watch required checks with `gh pr checks <n>` and converge review threads until every required check passes and unresolved threads are zero. If a required check fails or an unresolved review thread remains, stop and report the blocking condition without merging or tagging. Fix failures in the release scope when they belong to this release and convergence can continue.

8. **Merge.** Merge only when all required checks pass and unresolved review threads are zero, using the normal merge `gh pr merge <n> --merge`.

9. **Tag.** Fetch and prune `origin`, fast-forward `master` to `origin/master` (`git switch master`, then `git merge --ff-only origin/master`), then create and push the release tag `v<version>` with `git tag v<version>` and `git push origin v<version>`. The pushed `v<version>` tag triggers `.github/workflows/release.yml`, which publishes the GitHub Release. On retry, never create a duplicate tag.

10. **Watch the release workflow.** Watch the release workflow to success with `gh run watch <run-id> --exit-status` for the run triggered by the `v<version>` tag (`.github/workflows/release.yml`).

11. **Verify the GitHub Release.** Verify the published release with `gh release view v<version>`, confirming it is the release `release.yml` created for this tag.

12. **Return to `develop`.** Return to `develop` with `git switch develop` and fast-forward it to `origin/develop`. Report the version, PR number, tag `v<version>`, and GitHub Release as done.

Done when: `v<version>` is tagged and pushed, the release workflow succeeded, `gh release view v<version>` confirms the GitHub Release, and the checkout is back on `develop`.

## Stop conditions

Stop and report the blocking condition immediately, without merging or tagging, when any gate fails:

- If a required check fails, stop and report the blocking condition without merging or tagging.
- If an unresolved review thread remains, stop and report the blocking condition without merging or tagging.
- If the merge is refused, stop and report the blocking condition without merging or tagging.
- If the release workflow fails, stop and report the blocking condition without merging or tagging.

On retry or resume, resume from the earliest incomplete stage without creating a duplicate pull request or duplicate tag, and re-check the blocking condition before continuing.

## Forbidden actions

- Never pass `--admin`, `--force`, or `--delete-branch` to `gh pr merge`; merge only with the normal `--merge` flag after the gates above pass.
- Never bypass, skip, or ignore a failed gate, required check, or unresolved review thread.
- Never use `git reset --hard`, `git clean -fd`, force-push, or history rewrite; preserve zero unowned work loss instead.
- Stage only release-owned files by path; surgical release-only commits only, never staging unowned files.
