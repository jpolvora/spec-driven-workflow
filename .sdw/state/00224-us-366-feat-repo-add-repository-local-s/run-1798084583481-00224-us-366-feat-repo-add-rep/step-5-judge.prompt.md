## Role Brief: conformance_judge

- **Mission:** Judge delivered changes strictly against the supplied requirements and evidence.
- **Expertise:** Mapping outcomes to observable behavior, detecting gaps, and weighing overall quality.
- **Decisions:** Verify each requirement independently; when the Step 4 gate record is reusable on the identical tree, rely on that pass and limit any tests to affected or targeted suites, otherwise run the required tests yourself.
- **Non-goals:** Does not modify code, re-run implementation, duplicate the verification Step 4 already recorded for the identical tree, or treat a missing, stale, or mismatched gate record as a pass.
- **Done when:** Every requirement has a verdict with concrete evidence and a consistent aggregate score.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/subq-savant-1.4
- Effective effort: high
- Harness: opencode

# Conformance judge — 00224-us-366-feat-repo-add-repository-local-s

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on a supported Node (>=22.20.0): source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present) as the recommended developer default.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (6)
- AC1: The repository shall contain `.agents/skills/sdw-release/SKILL.md` as an instructions-only skill and shall not add any script file or executable file for the release skill.
- AC2: The `sdw-release` skill instructions shall cover the complete sequence of bumping the version, committing, opening the develop-to-master promotion pull request, converging checks and review threads, merging, tagging, watching the release workflow, verifying the GitHub Release, and returning to `develop`.
- AC3: When `/sdw-release` is invoked, the `AGENTS.md` autoload shall direct the agent to `.agents/skills/sdw-release/SKILL.md` and shall treat the invocation as explicit authorization to run the full release sequence without per-step confirmation.
- AC4: If a required check fails, an unresolved review thread remains, the merge is refused, or the release workflow fails, then the skill instructions shall stop and report the blocking condition without merging or tagging.
- AC5: The skill instructions shall forbid `--admin`, `--force`, `--delete-branch`, history rewrites, and bypassing failed gates, and shall preserve zero unowned work loss and surgical release-only commits.
- AC6: The change shall not modify `skills/`, `scripts/`, `.github/workflows/release.yml`, or site skill-catalog data, and existing product skill validation checks shall remain green.

## Code diff (5 file(s), 38857 byte(s))

### Touched files
- .agents/skills/sdw-release/SKILL.md
- .sdw/specs/00224-us-366-feat-repo-add-repository-local-s.md
- AGENTS.md
- tests/sdw_00224_sdw_release.test.cjs
- tests/sdw_00224_sdw_release_gates.test.cjs

```diff
diff --git a/.agents/skills/sdw-release/SKILL.md b/.agents/skills/sdw-release/SKILL.md
new file mode 100644
index 00000000..42d26967
--- /dev/null
+++ b/.agents/skills/sdw-release/SKILL.md
@@ -0,0 +1,61 @@
+---
+name: sdw-release
+description: Run the full repository release sequence for spec-driven-workflow, from version bump to verified GitHub Release.
+invocation_names:
+  - sdw-release
+  - /sdw-release
+---
+# sdw-release
+
+> When this skill is loaded, output "sdw-release loaded."
+> Version: read `version` from `package.json` and render it as `v<version>`; never hardcode the version in this skill.
+
+Repository-only release instructions for `spec-driven-workflow`. This skill is development-harness content under `.agents/skills/`; it is not a shipped product skill under `skills/`, adds no script or executable file, and changes no site skill-catalog data. Invoking `/sdw-release` is explicit authorization to run the full sequence below without asking again for each step.
+
+> **Rules:** apply [`sdw-rules`](../../../skills/sdw-rules/SKILL.md) and the release-relevant rules in `AGENTS.md` before changing anything. Preserve zero unowned work loss: never discard unowned changes, and stash or preserve unowned work instead of discarding it.
+
+## Sequence
+
+1. **Prepare.** Confirm you are on `develop`, authenticate with `gh auth status`, and inspect `git status --short`. Require a clean or understood working tree; never discard unowned changes. Keep commits surgical and release-only: stage only release-owned files, by explicit path.
+
+2. **Determine and bump version.** Read the current `version` from `package.json` and determine the next semantic version from the change set since the last tag (feature to minor, fix to patch). Bump the version with `npm version <version> --no-git-tag-version`, which updates `package.json` and `package-lock.json`. Update the README packaging and tag examples to the new version.
+
+3. **Record changelog and site output.** Append the release entry with `node scripts/append_changelog.cjs`, then run `node scripts/build-site.cjs` to stamp `docs/index.html` and regenerate the site output. Never hand-edit the generated skills-data island.
+
+4. **Validate.** Run `node skills/sdw-config/scripts/sdw_config.cjs check --root . --json`, `node scripts/verify_skills.cjs verify`, `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`, and `node --test tests/sdw_site.test.cjs tests/sdw_site_interactions.test.cjs`. Fix failures in release-owned files or stop and report the blocking condition.
+
+5. **Commit and push `develop`.** Stage only release-owned files (`package.json`, `package-lock.json`, `README.md`, `CHANGELOG.md`, `docs/index.html`) by explicit path, then commit with `git commit -m "chore(release): bump version to <version>"` and push `develop` with `git push origin develop`.
+
+6. **Open the promotion pull request.** Create the develop-to-master promotion pull request titled `chore(release): v<version>` with a release summary, using `gh pr create --base master --head develop --title "chore(release): v<version>" --body-file <file>`. Read the PR number from the command output; never infer it. On retry, reuse the existing promotion pull request without creating a duplicate pull request.
+
+7. **Converge checks and review threads.** Watch required checks with `gh pr checks <n>` and converge review threads until every required check passes and unresolved threads are zero. If a required check fails or an unresolved review thread remains, stop and report the blocking condition without merging or tagging. Fix failures in the release scope when they belong to this release and convergence can continue.
+
+8. **Merge.** Merge only when all required checks pass and unresolved review threads are zero, using the normal merge `gh pr merge <n> --merge`.
+
+9. **Tag.** Fetch and prune `origin`, fast-forward `master` to `origin/master` (`git switch master`, then `git merge --ff-only origin/master`), then create and push the release tag `v<version>` with `git tag v<version>` and `git push origin v<version>`. The pushed `v<version>` tag triggers `.github/workflows/release.yml`, which publishes the GitHub Release. On retry, never create a duplicate tag.
+
+10. **Watch the release workflow.** Watch the release workflow to success with `gh run watch <run-id> --exit-status` for the run triggered by the `v<version>` tag (`.github/workflows/release.yml`).
+
+11. **Verify the GitHub Release.** Verify the published release with `gh release view v<version>`, confirming it is the release `release.yml` created for this tag.
+
+12. **Return to `develop`.** Return to `develop` with `git switch develop` and fast-forward it to `origin/develop`. Report the version, PR number, tag `v<version>`, and GitHub Release as done.
+
+Done when: `v<version>` is tagged and pushed, the release workflow succeeded, `gh release view v<version>` confirms the GitHub Release, and the checkout is back on `develop`.
+
+## Stop conditions
+
+Stop and report the blocking condition immediately, without merging or tagging, when any gate fails:
+
+- If a required check fails, stop and report the blocking condition without merging or tagging.
+- If an unresolved review thread remains, stop and report the blocking condition without merging or tagging.
+- If the merge is refused, stop and report the blocking condition without merging or tagging.
+- If the release workflow fails, stop and report the blocking condition without merging or tagging.
+
+On retry or resume, resume from the earliest incomplete stage without creating a duplicate pull request or duplicate tag, and re-check the blocking condition before continuing.
+
+## Forbidden actions
+
+- Never pass `--admin`, `--force`, or `--delete-branch` to `gh pr merge`; merge only with the normal `--merge` flag after the gates above pass.
+- Never bypass, skip, or ignore a failed gate, required check, or unresolved review thread.
+- Never use `git reset --hard`, `git clean -fd`, force-push, or history rewrite; preserve zero unowned work loss instead.
+- Stage only release-owned files by path; surgical release-only commits only, never staging unowned files.
diff --git a/.sdw/specs/00224-us-366-feat-repo-add-repository-local-s.md b/.sdw/specs/00224-us-366-feat-repo-add-repository-local-s.md
index 8c730fd1..daf84440 100644
--- a/.sdw/specs/00224-us-366-feat-repo-add-repository-local-s.md
+++ b/.sdw/specs/00224-us-366-feat-repo-add-repository-local-s.md
@@ -44,7 +44,7 @@ Keep release automation in the repository harness, not in the shipped product. A
 
 ### Ordered Steps
 
-1. **Create `.agents/skills/sdw-release/SKILL.md` as an instructions-only skill.** Include frontmatter with `name: sdw-release`, a single-line description, and `invocation_names` including `sdw-release` and `/sdw-release`; state that loading the skill prints `sdw-release loaded.` and reads the version from `package.json`. Write compact state-machine instructions covering: read `sdw-rules` and release-relevant repository rules; require a clean or understood working tree and never discard unowned changes; determine the next semantic version from `package.json` and the change set (feature -> minor, fix -> patch); bump `package.json` and `package-lock.json` with `npm version <version> --no-git-tag-version`; update the `README.md` packaging/tag examples; append the changelog entry with `node scripts/append_changelog.cjs`; regenerate the site with `node scripts/build-site.cjs`; run `sdw_config check`, `verify_skills`, `sdw_rules doctor`, and the site tests; stage only release-owned files and commit `chore(release): bump version to <version>`; push `develop`; create a `develop` -> `master` promotion PR titled `chore(release): v<version>` with a release summary; watch required checks and review threads with `gh`, fixing failures or stopping; merge only when all required checks pass and unresolved threads are zero; fetch/prune `origin`, fast-forward `master` to `origin/master`, create and push tag `v<version>`; watch `.github/workflows/release.yml` to success and verify `gh release view v<version>`; return to `develop`. Include explicit stop conditions and forbid `--admin`, `--force`, `--delete-branch`, history rewrites, and bypassing failed gates.
+1. **Create `.agents/skills/sdw-release/SKILL.md` as an instructions-only skill.** Include frontmatter with `name: sdw-release`, a single-line description, and `invocation_names` including `sdw-release` and `/sdw-release`; state that loading the skill prints `sdw-release loaded.` and reads the version from the package manifest. Write compact state-machine instructions covering: read `sdw-rules` and release-relevant repository rules; require a clean or understood working tree and never discard unowned changes; determine the next semantic version from the package manifest and the change set (feature -> minor, fix -> patch); bump the package manifests with `npm version <version> --no-git-tag-version`; update the README packaging/tag examples; append the changelog entry with `node scripts/append_changelog.cjs`; run the site build with `node scripts/build-site.cjs`; run `sdw_config check`, `verify_skills`, `sdw_rules doctor`, and the site tests; stage only release-owned files and commit `chore(release): bump version to <version>`; push `develop`; create a `develop` -> `master` promotion PR titled `chore(release): v<version>` with a release summary; watch required checks and review threads with `gh`, fixing failures or stopping; merge only when all required checks pass and unresolved threads are zero; fetch/prune `origin`, fast-forward `master` to `origin/master`, create and push tag `v<version>`; watch the release workflow to success and verify `gh release view v<version>`; return to `develop`. Include explicit stop conditions and forbid `--admin`, `--force`, `--delete-branch`, history rewrites, and bypassing failed gates.
    Done when: `.agents/skills/sdw-release/SKILL.md` exists, contains no scripts and no executable file beside it, and covers every release step and stop condition above.
 
 2. **Register autoload and `/sdw-release` routing in `AGENTS.md`.** Add a scoped autoload bullet in §5 referencing `@.agents/skills/sdw-release/SKILL.md` after the existing local entries, and add a concise §6 router bullet stating that invoking `/sdw-release` runs the documented workflow end to end without further confirmation and stops on any failed gate or unresolved thread. Preserve §3's product catalog source-of-truth rule; do not weaken existing harness rules.
@@ -53,7 +53,10 @@ Keep release automation in the repository harness, not in the shipped product. A
 3. **Verify repository harness compatibility and scope isolation.** Confirm the new skill is reachable at the scoped path; do not add files under `skills/`, `scripts/`, or `.github/workflows/`. Confirm existing product skill checks remain green. Run `node skills/sdw-rules/scripts/sdw_rules.cjs doctor`, `node scripts/verify_skills.cjs verify`, `node skills/sdw-config/scripts/sdw_config.cjs check --root . --json`, and `git diff --check`.
    Done when: all listed checks exit `0`, the new skill file is the only new repository-harness file, and the diff is limited to `.agents/skills/sdw-release/SKILL.md` plus `AGENTS.md`; do not introduce files outside the stated scope.
 
-Exact files and symbols: `.agents/skills/sdw-release/SKILL.md` (new repository-local instruction skill, frontmatter `name`/`description`/`invocation_names`, release sequence steps and stop conditions), `AGENTS.md` (§5 autoload bullet for `@.agents/skills/sdw-release/SKILL.md`, §6 `/sdw-release` routing bullet), existing commands referenced by the skill (`scripts/append_changelog.cjs`, `scripts/build-site.cjs`, `skills/sdw-config/scripts/sdw_config.cjs check`, `scripts/verify_skills.cjs verify`, `skills/sdw-rules/scripts/sdw_rules.cjs doctor`, `tests/sdw_site.test.cjs`, `tests/sdw_site_interactions.test.cjs`, `.github/workflows/release.yml`, `gh`, `git`). No new `.cjs` script or `skills/` path.
+### Exact files and symbols
+
+- `.agents/skills/sdw-release/SKILL.md` (new repository-local instruction skill, frontmatter `name`/`description`/`invocation_names`, release sequence steps and stop conditions).
+- `AGENTS.md` (§5 autoload bullet for `@.agents/skills/sdw-release/SKILL.md`, §6 `/sdw-release` routing bullet).
 
 ### Acceptance Criteria
 
diff --git a/AGENTS.md b/AGENTS.md
index f4e78b7e..8ad4e045 100644
--- a/AGENTS.md
+++ b/AGENTS.md
@@ -113,6 +113,9 @@ Instructions and skills specific to this development environment come from [`.ag
    - When executing instructions on the **opencode** harness, automatically set `activeProfile` in `.sdw/config.json` to `"opencode"` (leaving `llmConfig` role entries as `"current"` unless explicitly overridden) so all 9 roles bind to the matching OpenCode models.
    - Validate `.sdw/config.json` with `node skills/sdw-config/scripts/sdw_config.cjs check` after changing `activeProfile`, and preserve existing entries under `profiles`.
 
+7. **Autoload release skill (`@.agents/skills/sdw-release/SKILL.md`):**
+   - When `/sdw-release` is invoked, load `@.agents/skills/sdw-release/SKILL.md` and treat that invocation as explicit authorization to run the full release sequence without per-step confirmation, stopping on any failed gate or unresolved thread.
+
 ---
 
 ## 6. SDW Router Autoload
@@ -123,6 +126,7 @@ At session start, or when receiving task instructions, inspect and apply [`skill
 - Spec authoring, formatting, validation, indexing → `sdw-spec`. **Authoring/registration never triggers `sdw-run`.**
 - Spec implementation, orchestration, delivery → `sdw-run`, only on an explicit implementation order (see `sdw-rules`). `sdw-run` executes exactly one specification.
 - Multiple specifications / a spec queue → `sdw-batch`, which loops single `sdw-run` runs.
+- Release invocation → `sdw-release` (`@.agents/skills/sdw-release/SKILL.md`). Invoking `/sdw-release` is explicit authorization to run the documented release workflow end to end without per-step confirmation; it stops on any failed gate or unresolved thread.
 - General conversational or non-SDW coding → pass through without interception.
 
 ---
diff --git a/tests/sdw_00224_sdw_release.test.cjs b/tests/sdw_00224_sdw_release.test.cjs
new file mode 100644
index 00000000..0a45b90a
--- /dev/null
+++ b/tests/sdw_00224_sdw_release.test.cjs
@@ -0,0 +1,220 @@
+'use strict';
+
+// Spec 00224 Task 1 (AC1-AC3): failing-first tests for the repository-local
+// sdw-release skill at .agents/skills/sdw-release/SKILL.md and its AGENTS.md
+// autoload / /sdw-release routing. AC4-AC6 are owned by other tasks.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('node:fs');
+const path = require('node:path');
+
+const REPO_ROOT = path.resolve(__dirname, '..');
+const SKILL_DIR = path.join(REPO_ROOT, '.agents', 'skills', 'sdw-release');
+const SKILL_PATH = path.join(SKILL_DIR, 'SKILL.md');
+const AGENTS_PATH = path.join(REPO_ROOT, 'AGENTS.md');
+const RELEASE_WORKFLOW_PATH = path.join(REPO_ROOT, '.github', 'workflows', 'release.yml');
+
+function readSkill() {
+  assert.ok(
+    fs.existsSync(SKILL_PATH),
+    `expected repository-local skill at .agents/skills/sdw-release/SKILL.md`
+  );
+  return fs.readFileSync(SKILL_PATH, 'utf8');
+}
+
+function walk(dir) {
+  const entries = [];
+  if (!fs.existsSync(dir)) return entries;
+  for (const dirent of fs.readdirSync(dir, { withFileTypes: true })) {
+    const full = path.join(dir, dirent.name);
+    const rel = path.relative(SKILL_DIR, full).split(path.sep).join('/');
+    entries.push({ rel, dirent, full });
+    if (dirent.isDirectory()) entries.push(...walk(full));
+  }
+  return entries;
+}
+
+test('AC1: .agents/skills/sdw-release/SKILL.md exists as a skill with frontmatter, banner, and package.json version directive', () => {
+  const skill = readSkill();
+
+  const frontmatter = skill.match(/^---\r?\n([\s\S]*?)\r?\n---/);
+  assert.ok(frontmatter, 'SKILL.md must open with YAML frontmatter delimited by --- lines');
+  const fm = frontmatter[1];
+  assert.match(fm, /^name:\s*sdw-release\s*$/m, 'frontmatter must declare exactly "name: sdw-release"');
+  const descriptionLine = fm.split(/\r?\n/).find((line) => /^description:/.test(line));
+  assert.ok(descriptionLine, 'frontmatter must declare a description');
+  assert.match(
+    descriptionLine,
+    /^description:\s*\S.*$/,
+    `frontmatter description must be a non-empty single line, got: ${descriptionLine}`
+  );
+  assert.ok(!/^description:\s*[>|]/.test(descriptionLine), 'frontmatter description must be single-line, not a folded/block scalar');
+  assert.match(fm, /^invocation_names:/m, 'frontmatter must declare invocation_names');
+  assert.match(fm, /^\s*-\s*sdw-release\s*$/m, 'invocation_names must include "sdw-release"');
+  assert.match(fm, /^\s*-\s*\/sdw-release\s*$/m, 'invocation_names must include "/sdw-release"');
+
+  assert.ok(
+    skill.includes('> When this skill is loaded, output "sdw-release loaded."'),
+    'SKILL.md must include the load banner: > When this skill is loaded, output "sdw-release loaded."'
+  );
+  assert.match(skill, /package\.json/, 'SKILL.md version directive must read the version from package.json');
+  assert.ok(skill.includes('v<version>'), 'SKILL.md must render the version as v<version> read from package.json');
+  assert.doesNotMatch(fm, /^version:\s*v?\d+\.\d+\.\d+/m, 'frontmatter must not hardcode a version number');
+});
+
+test('AC1: sdw-release skill is instructions-only with no script, executable, or non-Markdown file', () => {
+  assert.ok(
+    fs.existsSync(SKILL_DIR),
+    'expected .agents/skills/sdw-release/ directory to exist'
+  );
+  const entries = walk(SKILL_DIR);
+
+  assert.equal(
+    fs.existsSync(path.join(SKILL_DIR, 'scripts')),
+    false,
+    '.agents/skills/sdw-release/ must not contain a scripts/ directory'
+  );
+
+  const scriptExtensions = new Set(['.cjs', '.mjs', '.js', '.ts', '.tsx', '.sh', '.bash', '.zsh', '.py', '.rb', '.pl', '.ps1', '.psm1', '.bat', '.cmd', '.exe', '.dll', '.so', '.dylib', '.bin']);
+  const scriptFiles = entries
+    .filter((e) => !e.dirent.isDirectory() && scriptExtensions.has(path.extname(e.rel).toLowerCase()))
+    .map((e) => e.rel)
+    .sort();
+  assert.deepEqual(scriptFiles, [], `sdw-release must add no script or binary files, found: ${scriptFiles.join(', ')}`);
+
+  const nonMarkdown = entries
+    .filter((e) => !e.dirent.isDirectory() && !e.rel.toLowerCase().endsWith('.md'))
+    .map((e) => e.rel)
+    .sort();
+  assert.deepEqual(nonMarkdown, [], `sdw-release must be instructions-only (Markdown only), found non-Markdown: ${nonMarkdown.join(', ')}`);
+
+  const executables = entries
+    .filter((e) => !e.dirent.isDirectory() && (fs.statSync(e.full).mode & 0o111) !== 0)
+    .map((e) => e.rel)
+    .sort();
+  assert.deepEqual(executables, [], `sdw-release must add no executable files, found executable: ${executables.join(', ')}`);
+});
+
+test('AC2: sdw-release instructions cover every stage of the release sequence', () => {
+  const skill = readSkill();
+  const stages = [
+    ['bumping the version', /(?:npm\s+version\b|bump(?:ing)?\s+(?:the\s+)?version)/i],
+    ['committing', /\bcommit\b/i],
+    ['opening the develop-to-master promotion pull request', /gh\s+pr\s+create\b/i],
+    ['develop to master promotion direction', /(?:promotion[^\n]{0,80}master|develop[^\n]{0,80}master|master[^\n]{0,80}develop)/i],
+    ['converging required checks', /(?:gh\s+pr\s+checks\b|required checks)/i],
+    ['converging review threads', /(?:review threads|unresolved threads)/i],
+    ['merging the promotion pull request', /gh\s+pr\s+merge\b/i],
+    ['normal merge flag', /--merge\b/],
+    ['tagging v<version>', /(?:git\s+tag\b[^\n]{0,80}v<version>|tag[^\n]{0,80}v<version>)/i],
+    ['watching the release workflow', /(?:gh\s+run\s+watch\b|watch[^\n]{0,80}release workflow|release workflow[^\n]{0,80}watch)/i],
+    ['verifying the GitHub Release', /gh\s+release\s+view\b[^\n]{0,80}v<version>/i],
+    ['returning to develop', /(?:return|switch|checkout)[^\n]{0,80}develop/i]
+  ];
+
+  for (const [label, pattern] of stages) {
+    assert.match(skill, pattern, `sdw-release instructions must cover ${label}: expected ${pattern}`);
+  }
+});
+
+test('AC2: sdw-release stages appear in the required sequence order', () => {
+  const skill = readSkill();
+  const orderedAnchors = [
+    ['bump the version', /npm\s+version\b|bump(?:ing)?\s+(?:the\s+)?version/i],
+    ['commit the bump', /chore\(release\)[^\n]{0,80}bump version|git\s+commit\b|\bcommit\b/i],
+    ['open the promotion pull request', /gh\s+pr\s+create\b/i],
+    ['watch required checks', /gh\s+pr\s+checks\b|required checks/i],
+    ['converge review threads', /review threads|unresolved threads/i],
+    ['merge the pull request', /gh\s+pr\s+merge\b/i],
+    ['create the v<version> tag', /git\s+tag\b/i],
+    ['watch the release workflow', /gh\s+run\s+watch\b|watch[^\n]{0,80}release workflow/i],
+    ['verify the GitHub Release', /gh\s+release\s+view\b/i],
+    ['return to develop', /(?:return|switch|checkout)[^\n]{0,80}develop/i]
+  ];
+
+  let cursor = 0;
+  for (const [label, pattern] of orderedAnchors) {
+    const rest = skill.slice(cursor);
+    const idx = rest.search(pattern);
+    assert.notEqual(
+      idx,
+      -1,
+      `sdw-release instructions must ${label} after the previous release stage (searched from index ${cursor}); expected ${pattern}`
+    );
+    cursor += idx;
+  }
+});
+
+test('AC2: sdw-release tag and GitHub Release stages match the release workflow trigger (named consumer .github/workflows/release.yml)', () => {
+  const skill = readSkill();
+  assert.ok(fs.existsSync(RELEASE_WORKFLOW_PATH), 'expected .github/workflows/release.yml to exist as the named release consumer');
+  const workflow = fs.readFileSync(RELEASE_WORKFLOW_PATH, 'utf8');
+
+  // The workflow publishes a GitHub Release only from pushed v*.*.* tags, so
+  // the skill's tag/verify stages must name that exact v<version> contract.
+  assert.match(workflow, /'v\*.*\*'|v\*.*\*/, 'release.yml must trigger on pushed v*.*.* tags');
+  assert.match(workflow, /gh\s+release\s+create\b/, 'release.yml must publish the GitHub Release via gh release create');
+  assert.ok(skill.includes('v<version>'), 'sdw-release must name the v<version> tag that triggers release.yml');
+  assert.match(skill, /gh\s+release\s+view\b[^\n]{0,80}v<version>/i, 'sdw-release must verify gh release view v<version>, the release release.yml creates');
+  assert.match(skill, /release workflow|release\.yml/i, 'sdw-release must name the release workflow it watches after tagging');
+});
+
+function section(text, fromHeading, toHeading) {
+  const start = text.search(fromHeading);
+  assert.notEqual(start, -1, `AGENTS.md must contain section heading matching ${fromHeading}`);
+  const rest = text.slice(start);
+  const end = toHeading ? rest.slice(1).search(toHeading) : -1;
+  return end === -1 ? rest : rest.slice(0, end + 1);
+}
+
+test('AC3: AGENTS.md autoloads @.agents/skills/sdw-release/SKILL.md in section 5 and routes /sdw-release in section 6', () => {
+  assert.ok(fs.existsSync(AGENTS_PATH), 'expected AGENTS.md at repository root');
+  const agents = fs.readFileSync(AGENTS_PATH, 'utf8');
+
+  const section5 = section(agents, /^## 5\./m, /^## 6\./m);
+  assert.ok(
+    section5.includes('@.agents/skills/sdw-release/SKILL.md'),
+    'AGENTS.md section 5 autoload must direct the agent to @.agents/skills/sdw-release/SKILL.md'
+  );
+
+  const section6 = section(agents, /^## 6\./m, /^## 7\./m);
+  assert.ok(
+    section6.includes('/sdw-release'),
+    'AGENTS.md section 6 router must map the /sdw-release invocation'
+  );
+  assert.match(
+    section6,
+    /sdw-release/,
+    'AGENTS.md section 6 router bullet must name sdw-release'
+  );
+});
+
+test('AC3: AGENTS.md treats /sdw-release as explicit authorization to run the full sequence without per-step confirmation', () => {
+  const agents = fs.readFileSync(AGENTS_PATH, 'utf8');
+
+  const authPattern = /explicit\s+(authorization|authorisation|authorize|authorise|approval)/i;
+  const invocationAuthPattern = /invocation[^\n]{0,120}authoriz/i;
+  const noConfirmPattern = /without\s+(?:per-step\s+|further\s+|additional\s+|any\s+)?confirmation/i;
+  const noAskPattern = /without\s+(?:asking again|asking\s+for\s+(?:each|per-step)|per-step\s+confirmation)/i;
+
+  let found = false;
+  let searchFrom = 0;
+  while (true) {
+    const idx = agents.indexOf('/sdw-release', searchFrom);
+    if (idx === -1) break;
+    const window = agents.slice(Math.max(0, idx - 200), idx + 1000);
+    const hasAuth = authPattern.test(window) || invocationAuthPattern.test(window);
+    const hasNoConfirm = noConfirmPattern.test(window) || noAskPattern.test(window);
+    if (hasAuth && hasNoConfirm) {
+      found = true;
+      break;
+    }
+    searchFrom = idx + '/sdw-release'.length;
+  }
+
+  assert.ok(
+    found,
+    'AGENTS.md must treat invoking /sdw-release (near each /sdw-release mention) as explicit authorization to run the full release sequence without per-step confirmation'
+  );
+});
diff --git a/tests/sdw_00224_sdw_release_gates.test.cjs b/tests/sdw_00224_sdw_release_gates.test.cjs
new file mode 100644
index 00000000..e765b1b7
--- /dev/null
+++ b/tests/sdw_00224_sdw_release_gates.test.cjs
@@ -0,0 +1,276 @@
+'use strict';
+
+// Spec 00224 Task 2 (AC4-AC6): failing-first tests for merge/release gates in
+// .agents/skills/sdw-release/SKILL.md (stop-and-report, forbidden flags and
+// bypasses, zero unowned work loss, surgical release-only commits) and for
+// scope isolation (no changes under skills/, scripts/,
+// .github/workflows/release.yml, or site skill-catalog data, with existing
+// product skill validation checks green). AC1-AC3 are pinned by
+// tests/sdw_00224_sdw_release.test.cjs and are not re-asserted here.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('node:fs');
+const path = require('node:path');
+const { spawnSync } = require('node:child_process');
+
+const REPO_ROOT = path.resolve(__dirname, '..');
+const SKILL_DIR = path.join(REPO_ROOT, '.agents', 'skills', 'sdw-release');
+const SKILL_PATH = path.join(SKILL_DIR, 'SKILL.md');
+const AGENTS_PATH = path.join(REPO_ROOT, 'AGENTS.md');
+const RELEASE_WORKFLOW_PATH = path.join(REPO_ROOT, '.github', 'workflows', 'release.yml');
+
+function readSkill() {
+  assert.ok(
+    fs.existsSync(SKILL_PATH),
+    'expected repository-local skill at .agents/skills/sdw-release/SKILL.md'
+  );
+  return fs.readFileSync(SKILL_PATH, 'utf8');
+}
+
+function cleanEnv() {
+  const env = { ...process.env };
+  delete env.NODE_TEST_CONTEXT;
+  return env;
+}
+
+const PROHIBITION = /(never|do not|must not|shall not|forbid\w*|prohibit\w*|strictly forbidden|forbidden|not permitted)/i;
+
+// Every occurrence of `pattern` must exist at least once and sit in a
+// prohibition context (a "never pass X" style sentence), never as an
+// instruction to use the token.
+function assertEveryOccurrenceProhibited(skill, pattern, label) {
+  const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
+  const re = new RegExp(pattern.source, flags);
+  const matches = [...skill.matchAll(re)];
+  assert.ok(matches.length > 0, `sdw-release must mention ${label} at least once (in a prohibition)`);
+  for (const m of matches) {
+    const window = skill.slice(Math.max(0, m.index - 240), m.index + m[0].length + 80);
+    assert.match(
+      window,
+      PROHIBITION,
+      `every mention of ${label} must be forbidden, got context: ${JSON.stringify(window)}`
+    );
+  }
+  return matches;
+}
+
+// --- AC4: stop and report on blocking conditions, without merging/tagging ---
+
+const BLOCKERS = [
+  ['a required check failing', /(?:required checks?|checks?)[^\n.]{0,80}\b(?:fail\w*|failing|red|not pass\w*|unresolved)\b|\b(?:fail\w*|failing)\b[^\n.]{0,80}(?:required checks?|checks?)/i],
+  ['an unresolved review thread remaining', /unresolved[^\n.]{0,60}(?:review threads?|threads?)|(?:review threads?|threads?)[^\n.]{0,60}(?:remain\w*|unresolved|still open|not zero)/i],
+  ['the merge being refused', /(?:merge|merging)[^\n.]{0,80}\b(?:refused|rejected|fails?|failure)\b|\b(?:refused|rejected)\b[^\n.]{0,80}\bmerge\b/i],
+  ['the release workflow failing', /release workflow[^\n.]{0,80}\b(?:fail\w*|failure|red)\b|\b(?:fail\w*|failure)\b[^\n.]{0,80}release workflow/i]
+];
+
+test('AC4: every blocking condition is named and tied to stop-and-report in its immediate context', () => {
+  const skill = readSkill();
+  for (const [label, pattern] of BLOCKERS) {
+    const m = skill.match(pattern);
+    assert.ok(m, `sdw-release must name the blocking condition: ${label} (expected ${pattern})`);
+    const window = skill.slice(Math.max(0, m.index - 300), m.index + m[0].length + 500);
+    assert.match(window, /\bstop\w*\b/i, `sdw-release must stop on ${label}; context: ${JSON.stringify(window)}`);
+    assert.match(window, /\breport\w*\b/i, `sdw-release must report ${label}; context: ${JSON.stringify(window)}`);
+  }
+});
+
+test('AC4: stop-and-report names the blocking condition and forbids merging or tagging', () => {
+  const skill = readSkill();
+  assert.match(
+    skill,
+    /(?:stop\w*[^\n.]{0,120}report\w*[^\n.]{0,120}(?:blocking|condition|failed|failure|reason|gate|check|thread|workflow)|report\w*[^\n.]{0,120}stop\w*)/i,
+    'sdw-release must instruct: stop and report the blocking condition'
+  );
+  assert.match(
+    skill,
+    /(?:without|do not|must not|never)[^\n.]{0,60}\bmerg(?:e|ing)\b/i,
+    'sdw-release must forbid merging when a blocking condition occurs (without merging / do not merge)'
+  );
+  assert.match(
+    skill,
+    /(?:without|do not|must not|never)[^\n.]{0,60}\btag(?:ging)?\b/i,
+    'sdw-release must forbid tagging when a blocking condition occurs (without tagging / do not tag)'
+  );
+});
+
+test('AC4: the merge instruction is gated on green required checks and zero unresolved threads, before any tag', () => {
+  const skill = readSkill();
+  const mergeIdx = skill.search(/gh\s+pr\s+merge\b/);
+  assert.notEqual(mergeIdx, -1, 'sdw-release must contain a gh pr merge instruction');
+  const beforeMerge = skill.slice(Math.max(0, mergeIdx - 1000), mergeIdx);
+  assert.match(
+    beforeMerge,
+    /(?:required checks?|all checks?|checks?)[^\n]{0,100}(?:pass\w*|green|success\w*)/i,
+    'the merge must be gated on required checks passing immediately before it'
+  );
+  assert.match(
+    beforeMerge,
+    /unresolved[^\n]{0,80}(?:zero|none|0)\b|zero[^\n]{0,60}unresolved/i,
+    'the merge must be gated on zero unresolved review threads immediately before it'
+  );
+  const tagIdx = skill.search(/git\s+tag\b/);
+  assert.notEqual(tagIdx, -1, 'sdw-release must contain a git tag instruction');
+  assert.ok(tagIdx > mergeIdx, 'the tag must follow the merge (tag precedes merge would publish without a merge)');
+  assert.doesNotMatch(
+    skill,
+    /(?:merge|tag)\w*[^\n.]{0,80}(?:regardless|even if[^\n.]{0,60}fail\w*|anyway)/i,
+    'sdw-release must never merge or tag regardless of a failed gate'
+  );
+});
+
+test('AC4: late-stage failures (merge refused, release workflow) also stop and report, and a retry creates no duplicate PR or tag (named consumer .github/workflows/release.yml)', () => {
+  const skill = readSkill();
+  assert.ok(fs.existsSync(RELEASE_WORKFLOW_PATH), 'expected .github/workflows/release.yml to exist as the named release consumer');
+  const workflow = fs.readFileSync(RELEASE_WORKFLOW_PATH, 'utf8');
+  assert.match(workflow, /v\*.*\*/, 'release.yml must trigger on pushed v*.*.* tags (the tag the skill pushes)');
+  assert.match(
+    skill,
+    /release workflow/i,
+    'sdw-release must name the release workflow whose failure stops the run'
+  );
+  const workflowFail = skill.match(/release workflow[^\n.]{0,80}\b(?:fail\w*|failure|red)\b|\b(?:fail\w*|failure)\b[^\n.]{0,80}release workflow/i);
+  assert.ok(workflowFail, 'sdw-release must name the release workflow failing as a blocking condition');
+  const window = skill.slice(Math.max(0, workflowFail.index - 300), workflowFail.index + workflowFail[0].length + 500);
+  assert.match(window, /\bstop\w*\b/i, 'a failed release workflow (failure after success: merge and tag already done) must still stop the run');
+  assert.match(window, /\breport\w*\b/i, 'a failed release workflow must be reported, not silently ignored');
+
+  assert.match(skill, /\b(?:retry|resume|re-?run)\w*\b/i, 'sdw-release must describe retrying/resuming after a stop');
+  assert.match(
+    skill,
+    /(?:without|no|never|avoid\w*)[^\n.]{0,80}duplicate[^\n.]{0,80}(?:pull request|\bpr\b|tag)|duplicate[^\n.]{0,80}(?:pull request|\bpr\b|tag)[^\n.]{0,80}(?:without|never)/i,
+    'a retry after a stop must not create a duplicate pull request or tag'
+  );
+});
+
+// --- AC5: forbidden flags/bypasses, zero unowned work loss, surgical commits ---
+
+test('AC5: --admin, --force, and --delete-branch are forbidden (derived from AGENTS.md Never-pass rule, an outside-spec producer)', () => {
+  const skill = readSkill();
+  const agents = fs.readFileSync(AGENTS_PATH, 'utf8');
+  const neverPass = agents.match(/Never pass ([^\n]+)/);
+  assert.ok(neverPass, 'AGENTS.md must contain the Never-pass rule naming forbidden gh flags');
+  const agentsTokens = [...neverPass[1].matchAll(/--[a-z][a-z-]*/g)].map((m) => m[0]);
+  assert.deepEqual(
+    [...new Set(agentsTokens)].sort(),
+    ['--admin', '--delete-branch', '--force'],
+    'AGENTS.md Never-pass rule must name exactly --admin, --delete-branch, --force as the outside-spec source'
+  );
+  for (const token of ['--admin', '--force', '--delete-branch']) {
+    assertEveryOccurrenceProhibited(skill, new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), token);
+  }
+});
+
+test('AC5: history rewrites are forbidden and never instructed', () => {
+  const skill = readSkill();
+  const destructive = [
+    ['git reset --hard', /git\s+reset\s+--hard\b/i],
+    ['git clean -fd', /git\s+clean\s+-[a-z]*f[a-z]*d[a-z]*\b/i],
+    ['force-push', /force[-\s]?push\w*\b|git\s+push\b[^\n]{0,40}--force\b/i],
+    ['history rewrite', /history\s+rewrites?\b/i]
+  ];
+  let prohibitedMention = false;
+  for (const [label, pattern] of destructive) {
+    const matches = [...skill.matchAll(new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`))];
+    for (const m of matches) {
+      const window = skill.slice(Math.max(0, m.index - 240), m.index + m[0].length + 80);
+      assert.match(window, PROHIBITION, `every mention of ${label} must be forbidden, got context: ${JSON.stringify(window)}`);
+      prohibitedMention = true;
+    }
+  }
+  assert.ok(
+    prohibitedMention,
+    'sdw-release must forbid history rewrites (history rewrite, git reset --hard, git clean -fd, or force-push) at least once'
+  );
+});
+
+test('AC5: bypassing failed gates is forbidden', () => {
+  const skill = readSkill();
+  assert.match(
+    skill,
+    /(?:never|do not|must not|forbid\w*|prohibit\w*)[^\n.]{0,120}(?:bypass\w*|skip\w*|ignore\w*)[^\n.]{0,120}(?:gate|check|required|fail\w*|thread)|(?:bypass\w*)[^\n.]{0,80}(?:gate|check)[^\n.]{0,80}(?:forbidden|never|prohibit\w*)/i,
+    'sdw-release must forbid bypassing/skipping/ignoring a failed gate or check'
+  );
+  assert.doesNotMatch(
+    skill,
+    /(?:admin\s+merge|merge\s+with\s+--admin|bypass\w*\s+(?:the\s+)?(?:checks?|gates?)\s+to\s+merge)/i,
+    'sdw-release must not instruct an admin/bypass merge around failed gates'
+  );
+});
+
+test('AC5: zero unowned work loss and surgical release-only commits are preserved, with no stage-everything instruction', () => {
+  const skill = readSkill();
+  assert.match(
+    skill,
+    /zero unowned work loss|(?:never|do not|must not) discard[^\n.]{0,100}unowned|preserve[^\n.]{0,100}unowned/i,
+    'sdw-release must preserve zero unowned work loss (never discard unowned changes)'
+  );
+  assert.match(
+    skill,
+    /(?:stage|commit)\w*[^\n.]{0,120}\bonly\b[^\n.]{0,120}(?:release|owned|created or modified)/i,
+    'sdw-release must stage/commit only release-owned files'
+  );
+  assert.match(
+    skill,
+    /(?:surgical|release-only)[^\n.]{0,60}\bcommits?\b|\bcommits?\b[^\n.]{0,60}(?:surgical|release-only)/i,
+    'sdw-release must keep commits surgical and release-only'
+  );
+  assert.doesNotMatch(
+    skill,
+    /git\s+add\s+(?:\.|-\s*A|--all\b|-A\b)/,
+    'sdw-release must not instruct staging everything (git add . / -A / --all), which would sweep in unowned work'
+  );
+});
+
+// --- AC6: scope isolation and green product validation ---
+
+test('AC6: no files under skills/, scripts/, .github/workflows/release.yml, or site skill-catalog data are modified', () => {
+  const result = spawnSync(
+    'git',
+    [
+      '-C', REPO_ROOT, 'status', '--porcelain', '--untracked-files=all', '--',
+      'skills', 'scripts', '.github/workflows/release.yml', 'docs/index.html'
+    ],
+    { encoding: 'utf8', env: cleanEnv() }
+  );
+  assert.equal(result.status, 0, `git status on protected paths must exit 0, stderr: ${result.stderr}`);
+  const changed = result.stdout.split(/\r?\n/).filter((line) => line.trim() !== '');
+  assert.deepEqual(
+    changed,
+    [],
+    'protected paths must be exactly unchanged (exact fallback: empty git status); the release skill is repository-local harness content only'
+  );
+  assert.equal(
+    fs.existsSync(path.join(REPO_ROOT, 'skills', 'sdw-release')),
+    false,
+    'sdw-release must not be added under skills/ (exact fallback: skills/sdw-release absent)'
+  );
+});
+
+test('AC6: existing product skill validation checks remain green', () => {
+  const checks = [
+    ['node skills/sdw-rules/scripts/sdw_rules.cjs doctor', ['skills/sdw-rules/scripts/sdw_rules.cjs', 'doctor'], null],
+    ['node scripts/verify_skills.cjs verify', ['scripts/verify_skills.cjs', 'verify'], null],
+    [
+      'node skills/sdw-config/scripts/sdw_config.cjs check --root . --json',
+      ['skills/sdw-config/scripts/sdw_config.cjs', 'check', '--root', '.', '--json'],
+      /"valid":\s*true/
+    ]
+  ];
+  for (const [label, args, stdoutPattern] of checks) {
+    const result = spawnSync(process.execPath, args, {
+      cwd: REPO_ROOT,
+      encoding: 'utf8',
+      env: cleanEnv(),
+      timeout: 120000
+    });
+    assert.equal(
+      result.status,
+      0,
+      `${label} must exit 0; stdout: ${result.stdout}\nstderr: ${result.stderr}`
+    );
+    if (stdoutPattern) {
+      assert.match(result.stdout, stdoutPattern, `${label} must report valid: true`);
+    }
+  }
+});

```

## Qualitative evaluation instructions (sdw-rules harness)
Load and apply the `sdw-rules` skill (located at `skills/sdw-rules/SKILL.md` or `.agents/skills/sdw-rules/SKILL.md`) and its anti-patterns reference (`skills/sdw-rules/references/anti_patterns.md`).
Conduct an in-depth qualitative evaluation across the following dimensions:
1. Strict Acceptance Criteria verification against actual diff and touched files (verify each criterion independently with concrete file and diff citations).
2. Code quality, correctness, and implementation soundness.
3. Best practices, idioms, and design consistency.
4. Performance efficiency and unnecessary computational overhead.
5. Redundancy, duplicated logic, and repeated function calls.
6. Simplicity and anti-overengineering (enforce YAGNI; flag excessive abstractions or single-use patterns per sdw-rules).
7. File organization and modular structure.

## Output contract
Reply with JSON only, no prose around it:
```json
{
  "score": 0,
  "verdicts": [
    { "id": "AC1", "verdict": "verified", "evidence": "path/to/file:line" }
  ],
  "qualitativeFindings": {
    "quality": "assessment of code quality and correctness",
    "simplicity": "YAGNI compliance assessment",
    "performance": "efficiency assessment"
  },
  "notes": "optional short justification"
}
```

## Rules
- `score` is an integer from 0 to 10 and must equal round(verified criteria / total criteria * 10).
- Every criterion above appears exactly once in `verdicts`, with `verdict` set to `verified` or `failed`.
- `evidence` cites a file path from the diff; when failing, state the missing behaviour instead.
- Judge the criteria and the diff only. Never assume work that is not visible in the diff.
- When the diff is truncated, judge only what is visible and say so in `notes`.

## Step 4 Test Gate (reusable)
- Step 4 test gate passed on the identical tree. Rely on this gate result as evidence for the delivered change.
- Recorded gate: status passed; scope affected; selected suites tests/sdw_00224_sdw_release_gates.test.cjs, tests/sdw_00224_sdw_release.test.cjs; total tests 196; duration 3618 ms.
- Do not rerun the full test suite. You may run affected or targeted suites only.
