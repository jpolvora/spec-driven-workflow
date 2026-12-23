# Conformance judge — 00104-us-134-constitution-area-inference-misa

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (1)
- AC1: The system shall deliver requirements for remote work item #134: Constitution area inference misassigns specs by incidental title keywords

## Code diff (4 file(s), 15322 byte(s))

### Touched files
- skills/sdw-project/SKILL.md
- skills/sdw-project/references/constitution_format.md
- skills/sdw-project/scripts/sdw_project.cjs
- tests/sdw_project_constitution_area_inference.test.cjs

```diff
diff --git a/skills/sdw-project/SKILL.md b/skills/sdw-project/SKILL.md
index 51e96eb..00b2e3f 100644
--- a/skills/sdw-project/SKILL.md
+++ b/skills/sdw-project/SKILL.md
@@ -59,7 +59,7 @@ Resolved from `.sdw/config.json` `constitution.*` (see [`sdw-config`](../sdw-con
 ## Format and area model
 
 - Router and area templates, managed markers, ledger and ordering rules: [`references/constitution_format.md`](references/constitution_format.md).
-- Each spec belongs to exactly one coarse area by precedence: existing ledger assignment, then Notes `- Area: <slug>` hint, then subsystem directory, then `sdw-*` token alias resolution over slug and title, then ordered keyword families, then `general`; the slug suffix is never used as an area. Area slugs are kebab-case and stable.
+- Each spec belongs to exactly one coarse area by precedence: existing ledger assignment, then Notes `- Area: <slug>` hint, then subsystem directory, then `sdw-*` token alias resolution over slug and title, then ordered keyword families over leading exact slug/title tokens (incidental trailing-clause or in-token substrings do not count), then `general`; the slug suffix is never used as an area. Area slugs are kebab-case and stable.
 - Each area serializes as a *Current state* section followed by a *Delivered features* table of prefix and spec title; the router area table shows the spec count per area and the ledger retains prefix, slug, title, processing order, and area for every folded spec.
 - Content derives only from implemented specification files; code-only or prose-only features stay absent.
 - Above `constitution.splitLines` the router keeps only summaries, counts, and relative links; full area content lives in `{areasDir}/area-<slug>.md` subfiles.
diff --git a/skills/sdw-project/references/constitution_format.md b/skills/sdw-project/references/constitution_format.md
index 50beb7c..b50d458 100644
--- a/skills/sdw-project/references/constitution_format.md
+++ b/skills/sdw-project/references/constitution_format.md
@@ -70,7 +70,7 @@ Each implemented specification belongs to exactly one coarse area. Assignment pr
 2. **Notes hint**: `- Area: <slug>` in the specification.
 3. **Subsystem directory**: `Subsystem directory: <name>` in the specification.
 4. **Skill token**: the first recognized `sdw-<name>` token in slug, then title, mapped through a small alias table to its current skill name or shared area (the legacy orchestrator alias and `sdw-implement` resolve to `sdw-run`; `sdw-router`, `sdw-rules` and `sdw-doctor` resolve to the shared `agent-entrypoints` area; `sdw-code-review` resolves to `review-quality`; other known `sdw-*` tokens keep their name).
-5. **Keyword family**: ordered word families over slug+title (`retro`, then `batch`, then `changelog`, then `security|secret|credential`, then `packag|install|hybrid`, then `scm|github|azure|tracker`, then `memory|memo|vault`) mapping to the area of the subsystem they name.
+5. **Keyword family**: ordered word families over the leading slug/title domain phrase (first three tokens, stopping at a trailing clause introduced by `with`/`for`/`and`/`while`/`via`/`using`), matching exact tokenized words only (`retro`, then `batch`, then `changelog`, then `security|secret|credentials`, then `packaging|install|hybrid`, then `scm|github|azure|tracker`, then `memory|memo|vault`), so a word inside a larger token (e.g. `secretary`) or only in a trailing clause does not assign the family area.
 6. **`general`**: nothing matched. The slug suffix is never used as an area.
 
 Area slugs are kebab-case and stable once created. A later specification touching an area rewrites its *Current state* (agent prose refreshed by the agent, or unmarked draft regenerated from the newest spec); the *Delivered features* table and the router ledger retain the full history. `update` never renames or deletes an area; `check` reports orphan area files and `stale area prose: <area>` when a block's `synthesized-through` is lower than the highest ledger order folded into that area (a missing marker or unmarked draft prose never flags). A non-force `bootstrap` prunes superseded managed `area-*.md` files after agent-side area merges.
diff --git a/skills/sdw-project/scripts/sdw_project.cjs b/skills/sdw-project/scripts/sdw_project.cjs
index c5e2e32..50edc27 100644
--- a/skills/sdw-project/scripts/sdw_project.cjs
+++ b/skills/sdw-project/scripts/sdw_project.cjs
@@ -226,16 +226,30 @@ const TOKEN_RESOLUTIONS = [
   ['sdw-spec', 'sdw-spec']
 ].sort((a, b) => b[0].length - a[0].length);
 
+// Spec 00104: keyword families match exact tokenized domain words in the
+// leading slug/title phrase only. A family word seen only as letters inside
+// a larger token (secretary is not secret) or only in a trailing clause
+// after with/for/and/while/via/using does not assign its area.
 const KEYWORD_AREAS = [
-  [/retro/, 'sdw-retro'],
-  [/batch/, 'sdw-batch'],
-  [/changelog/, 'sdw-changelog'],
-  [/security|secret|credential/, 'sdw-security-checks'],
-  [/packag|install|hybrid/, 'packaging'],
-  [/scm|github|azure|tracker/, 'scm'],
-  [/memory|memo|vault/, 'sdw-memory']
+  [['retro', 'retrospective', 'retrospectives'], 'sdw-retro'],
+  [['batch', 'batches'], 'sdw-batch'],
+  [['changelog', 'changelogs'], 'sdw-changelog'],
+  [['security', 'secret', 'secrets', 'credential', 'credentials'], 'sdw-security-checks'],
+  [['package', 'packages', 'packaging', 'packaged', 'install', 'installs', 'installed', 'installing', 'installer', 'installers', 'installation', 'installations', 'hybrid', 'hybrids'], 'packaging'],
+  [['scm', 'github', 'azure', 'tracker', 'trackers'], 'scm'],
+  [['memory', 'memo', 'memos', 'vault', 'vaults'], 'sdw-memory']
 ];
 
+const INCIDENTAL_CLAUSE_STARTERS = new Set(['with', 'for', 'and', 'while', 'via', 'using']);
+
+function leadingDomainTokens(text, dropNumericPrefix) {
+  const tokens = String(text || '').toLowerCase().match(/[a-z0-9]+/g) || [];
+  if (dropNumericPrefix && tokens.length > 0 && /^\d{5}$/.test(tokens[0])) tokens.shift();
+  const starterIndex = tokens.findIndex((token, index) => index > 0 && INCIDENTAL_CLAUSE_STARTERS.has(token));
+  const leading = starterIndex === -1 ? tokens : tokens.slice(0, starterIndex);
+  return leading.slice(0, 3);
+}
+
 function tokenArea(text) {
   const candidates = String(text || '').toLowerCase().match(/sdw-[a-z0-9]+(?:-[a-z0-9]+)*/g) || [];
   for (const candidate of candidates) {
@@ -257,9 +271,12 @@ function specArea(content, slug, title) {
   if (subsystemMatch) return slugify(subsystemMatch[1]);
   const token = tokenArea(slug) || tokenArea(title);
   if (token) return token;
-  const haystack = `${slug} ${title || ''}`.toLowerCase();
-  for (const [pattern, area] of KEYWORD_AREAS) {
-    if (pattern.test(haystack)) return area;
+  const domainTokens = new Set([
+    ...leadingDomainTokens(slug, true),
+    ...leadingDomainTokens(title || '', false)
+  ]);
+  for (const [tokens, area] of KEYWORD_AREAS) {
+    if (tokens.some((token) => domainTokens.has(token))) return area;
   }
   return 'general';
 }
diff --git a/tests/sdw_project_constitution_area_inference.test.cjs b/tests/sdw_project_constitution_area_inference.test.cjs
new file mode 100644
index 0000000..5dee447
--- /dev/null
+++ b/tests/sdw_project_constitution_area_inference.test.cjs
@@ -0,0 +1,229 @@
+'use strict';
+
+// Spec 00104 (remote work item #134, AC1): constitution area inference must
+// not misassign a specification to a keyword-family area by an incidental
+// title word. Observed misassignments: a worker-provisioning spec whose long
+// title ends in "credentials kept worker-local" folded into
+// `sdw-security-checks`, and an MVP first-functional-version spec folded
+// into `packaging`. Contract pinned here: a keyword-family word appearing
+// only in a trailing/incidental clause of a long title, or only as letters
+// inside a larger unrelated token, is not the specification's domain and
+// must not assign that family area. Leading slug/title domain keywords
+// still resolve to their family area, and stronger signals (Notes hint,
+// subsystem directory, sdw-* token) still win over free-text keywords.
+// Tests drive the sdw_project CLI as a black box against temporary
+// projects; no production code is touched here.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('node:fs');
+const os = require('node:os');
+const path = require('node:path');
+const { spawnSync } = require('node:child_process');
+
+const REPO_ROOT = path.resolve(__dirname, '..');
+const PROJECT_SCRIPT = path.join(REPO_ROOT, 'skills', 'sdw-project', 'scripts', 'sdw_project.cjs');
+
+function makeProject(t, label) {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), `sdw-00104-${label}-`));
+  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
+  const specsDir = path.join(root, '.sdw', 'specs');
+  fs.mkdirSync(specsDir, { recursive: true });
+  const config = {
+    specsDir: '{projectRoot}/.sdw/specs',
+    constitution: { enabled: true }
+  };
+  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify(config, null, 2) + '\n', 'utf8');
+  return { root, specsDir };
+}
+
+function writeSpec(specsDir, {
+  prefix,
+  suffix,
+  title,
+  summary,
+  description,
+  areaHint = null,
+  subsystem = null
+}) {
+  const slug = `${prefix}-${suffix}`;
+  const notes = [
+    ...(areaHint ? [`- Area: ${areaHint}`] : []),
+    ...(subsystem ? [`- Subsystem directory: ${subsystem}`] : [])
+  ];
+  const body = `---
+id: "${prefix}"
+slug: ${slug}
+title: ${JSON.stringify(title)}
+source: local
+status: implemented
+specDate: 2026-01-01
+---
+
+# Specification — ${title}
+
+## Summary
+
+${summary}
+
+## Description
+
+${description}
+
+## Acceptance Criteria
+
+- AC1: The system shall provide the behavior described by ${title}.
+
+## Notes
+
+${notes.join('\n') ? notes.join('\n') + '\n' : ''}`;
+  fs.writeFileSync(path.join(specsDir, `${slug}.md`), body, 'utf8');
+  return { prefix, slug, title, specDate: '2026-01-01', status: 'completed' };
+}
+
+function writeRegistry(specsDir, rows) {
+  const lines = [
+    '# Specification Index',
+    '',
+    '## Specifications',
+    '',
+    '| Prefix | Slug | Title | Status | Priority | Source | Spec Date | Validation | Archival Date |',
+    '|---|---|---|---|---|---|---|---|---|',
+    ...rows.map((r) => `| ${r.prefix} | ${r.slug} | ${r.title} | ${r.status} | medium | local | ${r.specDate} | PASS | - |`),
+    ''
+  ];
+  fs.writeFileSync(path.join(specsDir, 'index.specs.md'), lines.join('\n'), 'utf8');
+}
+
+function ledgerAreaBySlug(routerContent) {
+  const areas = new Map();
+  for (const line of routerContent.split(/\r?\n/)) {
+    if (!/^\|\s*\d+\s*\|/.test(line)) continue;
+    const cells = line.split('|').map((c) => c.trim());
+    areas.set(cells[3], cells[5] || '');
+  }
+  return areas;
+}
+
+function bootstrapAreas(t, label, specs) {
+  const { root, specsDir } = makeProject(t, label);
+  const rows = specs.map((spec) => writeSpec(specsDir, spec));
+  writeRegistry(specsDir, rows);
+  const result = spawnSync(process.execPath, [PROJECT_SCRIPT, 'bootstrap', '--root', root], {
+    cwd: root,
+    encoding: 'utf8'
+  });
+  assert.equal(result.status, 0, `bootstrap must exit 0: ${result.stdout || ''}${result.stderr || ''}`);
+  return { rows, areas: ledgerAreaBySlug(fs.readFileSync(path.join(specsDir, 'constitution.md'), 'utf8')) };
+}
+
+function specFor(prefix, suffix, title, extra = {}) {
+  return {
+    prefix,
+    suffix,
+    title,
+    summary: `${title} summary lead.`,
+    description: `${title} description body.`,
+    ...extra
+  };
+}
+
+test('AC1 (00104): incidental trailing credentials in a worker provisioning title does not fold into sdw-security-checks', (t) => {
+  const { rows, areas } = bootstrapAreas(t, 'provisioning-credentials', [
+    specFor(
+      '00007',
+      'worker-project-provisioning',
+      'Worker project provisioning with credentials kept worker-local'
+    )
+  ]);
+  const area = areas.get(rows[0].slug);
+  assert.ok(area, `${rows[0].slug} is assigned exactly one area`);
+  assert.notEqual(
+    area,
+    'sdw-security-checks',
+    'the provisioning domain, not the trailing "credentials" mention, decides the area'
+  );
+});
+
+test('AC1 (00104): incidental packaging words in an MVP title do not fold into packaging', (t) => {
+  const { rows, areas } = bootstrapAreas(t, 'mvp-packaging', [
+    specFor(
+      '00008',
+      'mvp-first-functional-version',
+      'MVP first functional version with hybrid packaging for local install'
+    )
+  ]);
+  const area = areas.get(rows[0].slug);
+  assert.ok(area, `${rows[0].slug} is assigned exactly one area`);
+  assert.notEqual(
+    area,
+    'packaging',
+    'the MVP product domain, not the trailing hybrid/packaging/install mention, decides the area'
+  );
+});
+
+test('AC1 (00104): a keyword seen only as letters inside a larger unrelated token does not assign the family area', (t) => {
+  const { rows, areas } = bootstrapAreas(t, 'secretary-token', [
+    specFor(
+      '00009',
+      'secretary-onboarding-workflow',
+      'Secretary onboarding workflow for new hires'
+    )
+  ]);
+  const area = areas.get(rows[0].slug);
+  assert.ok(area, `${rows[0].slug} is assigned exactly one area`);
+  assert.notEqual(
+    area,
+    'sdw-security-checks',
+    '"secretary" is one unrelated token, not the tokenized domain word "secret"'
+  );
+});
+
+test('AC1 (00104): a leading security domain keyword still folds into sdw-security-checks', (t) => {
+  const { rows, areas } = bootstrapAreas(t, 'security-lead', [
+    specFor('00015', 'security-delta-checks', 'Security delta checks')
+  ]);
+  assert.equal(areas.get(rows[0].slug), 'sdw-security-checks');
+});
+
+test('AC1 (00104): a leading packaging domain keyword still folds into packaging', (t) => {
+  const { rows, areas } = bootstrapAreas(t, 'packaging-lead', [
+    specFor('00016', 'packaging-installer-bundles', 'Packaging installer bundles')
+  ]);
+  assert.equal(areas.get(rows[0].slug), 'packaging');
+});
+
+test('AC1 (00104): a Notes area hint beats an incidental title keyword', (t) => {
+  const { rows, areas } = bootstrapAreas(t, 'hint-beats-keyword', [
+    specFor(
+      '00017',
+      'worker-project-provisioning',
+      'Worker project provisioning with credentials kept worker-local',
+      { areaHint: 'worker' }
+    )
+  ]);
+  assert.equal(areas.get(rows[0].slug), 'worker');
+});
+
+test('AC1 (00104): a subsystem directory beats an incidental title keyword', (t) => {
+  const { rows, areas } = bootstrapAreas(t, 'subsystem-beats-keyword', [
+    specFor(
+      '00018',
+      'worker-project-provisioning',
+      'Worker project provisioning with credentials kept worker-local',
+      { subsystem: 'worker-runtime' }
+    )
+  ]);
+  assert.equal(areas.get(rows[0].slug), 'worker-runtime');
+});
+
+test('AC1 (00104): an sdw-* slug token beats an incidental title keyword', (t) => {
+  const { rows, areas } = bootstrapAreas(t, 'token-beats-keyword', [
+    specFor(
+      '00019',
+      'sdw-run-worker-provisioning',
+      'Worker provisioning with credentials kept worker-local'
+    )
+  ]);
+  assert.equal(areas.get(rows[0].slug), 'sdw-run');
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
