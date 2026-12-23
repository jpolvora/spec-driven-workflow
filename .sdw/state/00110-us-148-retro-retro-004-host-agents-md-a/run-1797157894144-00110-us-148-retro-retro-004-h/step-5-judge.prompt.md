# Conformance judge — 00110-us-148-retro-retro-004-host-agents-md-a

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (1)
- AC1: The system shall deliver requirements for remote work item #148: Retro RETRO-004: host AGENTS.md add website/docs sync and island regeneration rule (host-only, no product skill change)

## Code diff (2 file(s), 8363 byte(s))

### Touched files
- AGENTS.md
- tests/sdw_host_agents_website_sync.test.cjs

```diff
diff --git a/AGENTS.md b/AGENTS.md
index 7498181..631731d 100644
--- a/AGENTS.md
+++ b/AGENTS.md
@@ -122,6 +122,7 @@ At session start, or when receiving task instructions, inspect and apply [`skill
 
 - After every task, check whether documentation, instructions, routers, or references changed; keep paths, names, and references current.
 - When features change, keep [`README.md`](README.md), [`FEATURES.md`](FEATURES.md), and this file in sync.
+- When skills, docs, or claims (hero, meta, FAQ copy) change, update [`docs/index.html`](docs/index.html) copy to match, then regenerate the skills-data island with `node scripts/build-site.cjs` (never hand-edit the island); afterwards run the site tests (`tests/sdw_site.test.cjs`, `tests/sdw_site_interactions.test.cjs`).
 - Keep [`GLOSSARY.md`](GLOSSARY.md) authoritative: update it in the same change that introduces, renames, or redefines a concept.
 - Update [`.sdw/directory-structure.md`](.sdw/directory-structure.md) when the consumer layout changes.
 - Never use absolute OS paths in repo files; use project-relative paths or `{projectRoot}`-style tokens.
@@ -136,8 +137,9 @@ At session start, or when receiving task instructions, inspect and apply [`skill
 1. Branch `feature/<spec-slug>` from `develop`. Stage only your delivery, by path, with a `feat|fix|chore|test|docs(<spec-slug>): <intent>` subject.
 2. Ship with `node skills/sdw-ship-pr/scripts/sdw_ship_pr.cjs --spec <slug> --push --poll-pr`, adding `--run-id <runId>` when shipping an orchestrator run. It runs the gates, publishes the branch, creates or reuses the pull request, and converges review threads.
 3. Satisfy whatever the gate output names. When it stops on a documented prepare step, complete it and re-run; do not bypass a failing gate.
-4. Base is `develop`; `master` accepts only `develop`, `release/*`, or `hotfix/*`.
-5. Merge when `test` and `review` pass and no thread is open. Keep the branch; let the configured post-merge sync fast-forward `develop`.
+4. When skills, docs, or claims changed, update `docs/index.html` copy, regenerate the island with `node scripts/build-site.cjs` (never hand-edit it), and run the site tests (`tests/sdw_site.test.cjs`, `tests/sdw_site_interactions.test.cjs`) before merging.
+5. Base is `develop`; `master` accepts only `develop`, `release/*`, or `hotfix/*`.
+6. Merge when `test` and `review` pass and no thread is open. Keep the branch; let the configured post-merge sync fast-forward `develop`.
 
 Admins may push directly to `develop` for quick chores without a branch ([`.github/rulesets/develop.json`](.github/rulesets/develop.json)); feature work still goes through a pull request.
 
diff --git a/tests/sdw_host_agents_website_sync.test.cjs b/tests/sdw_host_agents_website_sync.test.cjs
new file mode 100644
index 0000000..fc401d8
--- /dev/null
+++ b/tests/sdw_host_agents_website_sync.test.cjs
@@ -0,0 +1,116 @@
+'use strict';
+
+// Spec 00110 (issue #148, RETRO-004): host AGENTS.md adds the website/docs
+// sync and island regeneration rule. Host-only scope: no product skill
+// change. The named outside producers/consumers are scripts/build-site.cjs
+// (generator), docs/index.html (regenerated island), and the site tests
+// (tests/sdw_site.test.cjs, tests/sdw_site_interactions.test.cjs).
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('node:fs');
+const path = require('node:path');
+
+const repoRoot = path.resolve(__dirname, '..');
+const agentsPath = path.join(repoRoot, 'AGENTS.md');
+const generatorRel = 'scripts/build-site.cjs';
+const generatorPath = path.join(repoRoot, generatorRel);
+const siteTestRels = ['tests/sdw_site.test.cjs', 'tests/sdw_site_interactions.test.cjs'];
+
+// Exact command the host rule must name; impl must use this string, not a paraphrase.
+const EXACT_REGEN_COMMAND = 'node scripts/build-site.cjs';
+
+function readAgents(label) {
+  assert.ok(fs.existsSync(agentsPath), `${label}: AGENTS.md must exist at repo root`);
+  return fs.readFileSync(agentsPath, 'utf8');
+}
+
+// Slice one `## <n>.` section up to the next `## <n+1>.` heading (or EOF).
+function section(text, num, label) {
+  const startRe = new RegExp(`^## ${num}\\.`, 'm');
+  const start = text.search(startRe);
+  assert.ok(start !== -1, `${label}: AGENTS.md must keep its ## ${num}. section heading`);
+  const rest = text.slice(start + 1);
+  const endMatch = rest.match(/^## \d+\./m);
+  const end = endMatch ? start + 1 + endMatch.index : text.length;
+  return text.slice(start, end);
+}
+
+function assertWebsiteSyncRule(sectionText, label) {
+  assert.ok(
+    sectionText.includes('docs/index.html'),
+    `${label}: must name docs/index.html (website copy/island surface)`
+  );
+  assert.ok(
+    sectionText.includes(EXACT_REGEN_COMMAND),
+    `${label}: must name the exact regeneration command "${EXACT_REGEN_COMMAND}"`
+  );
+  assert.match(sectionText, /island/i, `${label}: must describe regenerating the skills-data island`);
+  assert.match(sectionText, /regenerat/i, `${label}: must instruct regenerating the island, not hand-editing it`);
+  assert.match(
+    sectionText,
+    /site tests|sdw_site\.test\.cjs|sdw_site_interactions\.test\.cjs/i,
+    `${label}: must instruct running the site tests after regeneration`
+  );
+}
+
+test('AC1: AGENTS.md section 7 (Development Lifecycle Sync) gains the website sync bullet', () => {
+  const s7 = section(readAgents('AC1 section 7'), 7, 'AC1 section 7');
+  assertWebsiteSyncRule(s7, 'AC1 section 7');
+  // Trigger: the bullet applies when skills/docs/claims change.
+  assert.match(s7, /\bskills\b/i, 'AC1 section 7: sync trigger must cover skills changes');
+  assert.match(
+    s7,
+    /claims?|copy|prose|hero|FAQ/i,
+    'AC1 section 7: sync trigger must cover docs/claims (copy) changes, not only skill cards'
+  );
+  assert.match(
+    s7,
+    /update|sync|keep[^.]{0,40}in sync/i,
+    'AC1 section 7: must instruct updating/syncing docs/index.html copy'
+  );
+});
+
+test('AC1: AGENTS.md section 8 (PR Checklist) gains the same website sync step', () => {
+  const s8 = section(readAgents('AC1 section 8'), 8, 'AC1 section 8');
+  assertWebsiteSyncRule(s8, 'AC1 section 8');
+});
+
+test('AC1: a website mention outside sections 7/8 does not satisfy the rule (section-local pin)', () => {
+  const text = readAgents('AC1 section-local');
+  const s7 = section(text, 7, 'AC1 section 7');
+  const s8 = section(text, 8, 'AC1 section 8');
+  // Exact expected fallback for each required section: the exact command string.
+  assert.strictEqual(s7.includes(EXACT_REGEN_COMMAND), true, `section 7 must itself contain "${EXACT_REGEN_COMMAND}"`);
+  assert.strictEqual(s8.includes(EXACT_REGEN_COMMAND), true, `section 8 must itself contain "${EXACT_REGEN_COMMAND}"`);
+  // A lone docs/index.html mention without the regeneration command must fail:
+  // both tokens are required in the same section (checked by the two lines above
+  // against the real file; this guards against a future partial edit passing).
+  assert.ok(
+    !(s7.includes('docs/index.html') && !s7.includes(EXACT_REGEN_COMMAND)),
+    'section 7: docs/index.html without the regeneration command is an incomplete rule'
+  );
+  assert.ok(
+    !(s8.includes('docs/index.html') && !s8.includes(EXACT_REGEN_COMMAND)),
+    'section 8: docs/index.html without the regeneration command is an incomplete rule'
+  );
+});
+
+test('AC1: the named producer and site tests exist so the host command is real', () => {
+  assert.ok(fs.existsSync(generatorPath), `${generatorRel} (named producer) must exist`);
+  for (const rel of siteTestRels) {
+    assert.ok(fs.existsSync(path.join(repoRoot, rel)), `${rel} (named site test) must exist`);
+  }
+  const s7 = section(readAgents('AC1 producer'), 7, 'AC1 section 7');
+  assert.ok(
+    s7.includes(generatorRel),
+    `AC1 section 7: must point at the real generator ${generatorRel}, not an invented path`
+  );
+});
+
+test('AC1: section 7 keeps its existing lifecycle sync mandates (no replacement)', () => {
+  const s7 = section(readAgents('AC1 section 7 regression'), 7, 'AC1 section 7');
+  for (const token of ['README.md', 'FEATURES.md', 'GLOSSARY.md', '.sdw/directory-structure.md']) {
+    assert.ok(s7.includes(token), `AC1 section 7: existing sync mandate for ${token} must be preserved`);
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
