# Conformance judge — 00131-us-194-sdw-spec-import-synthesized-acce

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (4)
- AC1: When sdw-spec import or new prepares a specification, the system shall preserve each source checklist item verbatim in the Acceptance sketch section.
- AC2: When a host agent executes the sdw-spec import or new skill step, the system shall dispatch acceptance-criteria authoring to the configured refine model.
- AC3: When refine authoring completes for a prepared specification, the system shall pass authoring validation before the registry records a PASS validation status.
- AC4: When refine authoring is unavailable, the system shall preserve the source checklist verbatim and leave fabricated acceptance criteria absent from the prepared specification.

## Code diff (7 file(s), 32621 byte(s))

### Touched files
- skills/sdw-spec/references/spec_standard.md
- skills/sdw-spec/scripts/spec_creator.cjs
- tests/sdw_fix_round1_cli_wiring.test.cjs
- tests/sdw_fixer_reaudit_retro_hints.test.cjs
- tests/sdw_invariants_brief_quality.test.cjs
- tests/sdw_spec.test.cjs
- tests/sdw_spec_prepare_authoring_split.test.cjs

```diff
diff --git a/skills/sdw-spec/references/spec_standard.md b/skills/sdw-spec/references/spec_standard.md
index ef01696..58a87ff 100644
--- a/skills/sdw-spec/references/spec_standard.md
+++ b/skills/sdw-spec/references/spec_standard.md
@@ -73,6 +73,14 @@ A valid specification must contain the following section hierarchy in order:
     - `### Telemetry & Observable Signals`
     - `### Negative & Failing Test Scenarios` (at least one failing/error test case).
 
+### Preparation and refine authoring (`new` / `import`)
+
+Preparation (deterministic plumbing in `spec_creator.cjs`) and authoring (LLM work) are separate steps:
+
+- `sdw-spec new` and `sdw-spec import` prepare the specification file and register it as `draft` with validation `FAIL`. Preparation preserves each source checklist item verbatim in the `## Acceptance sketch` section, in source order, and fabricates no acceptance criteria; an item without a checklist gets an empty sketch, never a default criterion.
+- When a host agent executes the `sdw-spec` import or new skill step, it shall dispatch a fresh authoring subagent using the model and effort configured for the `refine` role in `llmConfig`. Point the authoring subagent at `references/spec_standard.md` (this file), the prepared specification file, and the fetched source. The author writes Description, Evidence, Impact, and EARS acceptance criteria in checklist order, replacing the Acceptance sketch, and invents no scope beyond the source.
+- The host then runs `validate_spec.cjs --mode=authoring`. Failures go back to the authoring step for correction; the registry records `PASS` only after authoring validation passes (for example through `sdw-spec sync`). Until refine authoring completes, the verbatim Acceptance sketch is the fallback content and no criterion is fabricated.
+
 ## 4. EARS Syntax Patterns
 
 Acceptance criteria must strictly match one of the 5 Easy Approach to Requirements Syntax (EARS) patterns:
diff --git a/skills/sdw-spec/scripts/spec_creator.cjs b/skills/sdw-spec/scripts/spec_creator.cjs
index 00003b0..2f5d5ed 100644
--- a/skills/sdw-spec/scripts/spec_creator.cjs
+++ b/skills/sdw-spec/scripts/spec_creator.cjs
@@ -37,45 +37,28 @@ function slugify(text) {
     .slice(0, 40) || 'spec';
 }
 
-const EARS_PATTERNS = [
-  /^the\s+.+\s+shall\s+.+/i,
-  /^when\s+.+,\s*the\s+.+\s+shall\s+.+/i,
-  /^while\s+.+,\s*the\s+.+\s+shall\s+.+/i,
-  /^where\s+.+,\s*the\s+.+\s+shall\s+.+/i,
-  /^if\s+.+,\s*then\s+the\s+.+\s+shall\s+.+/i,
-];
-
-function toEarsCriterion(text) {
-  const trimmed = text.trim().replace(/^[-*+]\s+/, '').replace(/^AC\d+:\s*/i, '').trim();
-  for (const p of EARS_PATTERNS) {
-    if (p.test(trimmed)) {
-      return trimmed;
+// Spec 00131: preparation preserves each source checklist item verbatim in
+// the Acceptance sketch. Turning checklist text into EARS criteria is
+// authoring work for the configured refine model, never string synthesis:
+// strip only the list marker (bullet, checkbox, AC-number prefix) a provider
+// or free-text input may carry, and keep the item text itself untouched.
+function sketchItems(acceptanceCriteria) {
+  if (!Array.isArray(acceptanceCriteria)) return [];
+  const items = [];
+  for (const entry of acceptanceCriteria) {
+    if (entry === null || entry === undefined) continue;
+    for (const line of String(entry).split('\n')) {
+      const trimmed = line.trim();
+      const hadBullet = /^[-*+]\s+/.test(trimmed);
+      let item = trimmed.replace(/^[-*+]\s+/, '');
+      // A checkbox marker is list syntax only after a bullet ("- [ ] ...");
+      // a bare "[ ] ..." item is source text and stays verbatim.
+      if (hadBullet) item = item.replace(/^\[[ xX]\]\s+/, '');
+      item = item.replace(/^AC\d+:\s*/i, '').trim();
+      if (item) items.push(item);
     }
   }
-
-  // Convert "When X, system will Y" or "When X then Y"
-  if (/^when\s+/i.test(trimmed)) {
-    const whenMatch = trimmed.match(/^when\s+([^,]+)(?:,\s*|\s+then\s+)(.+)$/i);
-    if (whenMatch) {
-      const condition = whenMatch[1].trim();
-      let outcome = whenMatch[2].trim().replace(/^the\s+system\s+(?:shall|should|will|must)\s+/i, '');
-      return `When ${condition}, the system shall ${outcome}`;
-    }
-  }
-
-  // Convert "If X then Y"
-  if (/^if\s+/i.test(trimmed)) {
-    const ifMatch = trimmed.match(/^if\s+([^,]+)(?:,\s*|\s+then\s+)(.+)$/i);
-    if (ifMatch) {
-      const condition = ifMatch[1].trim();
-      let outcome = ifMatch[2].trim().replace(/^the\s+system\s+(?:shall|should|will|must)\s+/i, '');
-      return `If ${condition}, then the system shall ${outcome}`;
-    }
-  }
-
-  // Convert imperative: "Create ...", "Validate ...", "Support ..."
-  const cleanedAction = trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
-  return `The system shall ${cleanedAction}`;
+  return items;
 }
 
 // Spec 00105 AC5: retro invariant/consumer hints are optional arrays of
@@ -107,9 +90,7 @@ function synthesizeCanonicalSpec(options) {
     isTracker = false
   } = options;
 
-  const acLines = (acceptanceCriteria.length > 0 ? acceptanceCriteria : [
-    `The system shall implement ${title} in accordance with architectural standards.`
-  ]).map((ac, idx) => `- AC${idx + 1}: ${toEarsCriterion(ac)}`).join('\n');
+  const sketchLines = sketchItems(acceptanceCriteria).map((item) => `- ${item}`);
 
   const priorWorkSweep = isTracker
     ? `\n### Prior Work Sweep\n\nReviewed existing workspace implementations and tracker references prior to specification formulation.\n`
@@ -173,9 +154,10 @@ ${description || `Implementation and lifecycle specification for ${title}.`}
 
 Establish deterministic architectural standards, test criteria, and automated verification boundaries for ${title}.
 ${priorWorkSweep}
-## Acceptance Criteria
+## Acceptance sketch
 
-${acLines}
+${sketchLines.join('\n')}
+## Acceptance Criteria
 ${invariantsSection}
 ## Notes
 
@@ -263,7 +245,9 @@ function createNewSpec(inputText, options = {}) {
 
   fs.writeFileSync(targetFile, specContent, 'utf8');
 
-  // Register in index.specs.md (AC12)
+  // Register in index.specs.md (AC12). Spec 00131: a prepared draft carries
+  // no authored criteria yet, so it registers FAIL; PASS is earned only
+  // after refine authoring passes authoring validation (see spec_sync).
   registerSpec({
     prefix,
     slug,
@@ -272,7 +256,7 @@ function createNewSpec(inputText, options = {}) {
     status: 'pending',
     source: 'local',
     specDate: new Date().toISOString().slice(0, 10),
-    validation: 'PASS'
+    validation: 'FAIL'
   }, options);
 
   return {
@@ -474,9 +458,9 @@ async function importRemoteSpec(options = {}) {
   const cleanTitleSlug = slugify(item.title || `us-${item.id}`);
   const slug = `${prefix}-us-${item.id}-${cleanTitleSlug}`.slice(0, 45).replace(/-+$/, '');
 
-  const acceptanceCriteria = item.acceptanceCriteria && item.acceptanceCriteria.length > 0
-    ? item.acceptanceCriteria
-    : [`The system shall deliver requirements for remote work item #${item.id}: ${item.title}`];
+  // Spec 00131: no checklist on the source means an empty sketch, never a
+  // fabricated default criterion.
+  const acceptanceCriteria = Array.isArray(item.acceptanceCriteria) ? item.acceptanceCriteria : [];
 
   // Spec 00105 AC5: lift retro hints from the retro candidate, the fetched
   // work item, or explicit import options, whichever source carries them.
@@ -509,7 +493,9 @@ async function importRemoteSpec(options = {}) {
   const targetFile = path.join(specsDir, `${slug}.md`);
   fs.writeFileSync(targetFile, specContent, 'utf8');
 
-  // Register in index.specs.md (AC12)
+  // Register in index.specs.md (AC12). Spec 00131: a prepared draft carries
+  // no authored criteria yet, so it registers FAIL; PASS is earned only
+  // after refine authoring passes authoring validation (see spec_sync).
   registerSpec({
     prefix,
     slug,
@@ -517,7 +503,7 @@ async function importRemoteSpec(options = {}) {
     status: 'pending',
     source: item.source,
     specDate: new Date().toISOString().slice(0, 10),
-    validation: 'PASS'
+    validation: 'FAIL'
   }, options);
 
   return {
@@ -533,7 +519,6 @@ async function importRemoteSpec(options = {}) {
 module.exports = {
   getNextPrefix,
   slugify,
-  toEarsCriterion,
   synthesizeCanonicalSpec,
   createNewSpec,
   createSpecRevision,
diff --git a/tests/sdw_fix_round1_cli_wiring.test.cjs b/tests/sdw_fix_round1_cli_wiring.test.cjs
index 594db38..f7b677a 100644
--- a/tests/sdw_fix_round1_cli_wiring.test.cjs
+++ b/tests/sdw_fix_round1_cli_wiring.test.cjs
@@ -107,8 +107,39 @@ test('CR-001: sdw-spec cmdImport lifts --candidate and flag hints from the CLI l
   for (const hint of [...CANDIDATE_INVARIANTS, ...CANDIDATE_CONSUMERS, 'flag invariant hint', 'flag consumer hint']) {
     assert.ok(section[1].includes(hint), `hint lifted verbatim into the section: ${hint}`);
   }
+  // Spec 00131 supersedes the old synthesized-AC contract: preparation keeps
+  // each source checklist item verbatim in the Acceptance sketch, authors no
+  // criteria, and registers FAIL until llmConfig.refine authoring passes
+  // authoring validation. A freshly imported draft must therefore not pass.
+  const sketch = content.match(/## Acceptance sketch([\s\S]*?)(?=\n## )/);
+  assert.ok(sketch, 'imported spec carries the Acceptance sketch');
+  assert.match(
+    sketch[1],
+    /^[ \t]*-[ \t]+The system shall persist the run marker\.[ \t]*$/m,
+    'the source checklist item is preserved verbatim in the Acceptance sketch'
+  );
+  assert.doesNotMatch(content, /^- AC\d+:/m, 'preparation fabricates no acceptance criteria');
+
   const val = validateFile(path.join(specsDir, specFile), { mode: 'authoring' });
-  assert.equal(val.ok, true, `hint-lifted imported spec passes authoring validation: ${JSON.stringify(val.errors)}`);
+  assert.equal(val.ok, false, `a prepared-only import does not pass authoring validation yet: ${JSON.stringify(val.errors)}`);
+  assert.ok(
+    (val.errors || []).some((error) => error.code === 'acceptance-criteria'),
+    `authoring validation reports the unauthored acceptance-criteria kind: ${JSON.stringify(val.errors)}`
+  );
+
+  const indexLines = fs.readFileSync(path.join(specsDir, 'index.specs.md'), 'utf8')
+    .split('\n')
+    .map((line) => line.trim());
+  const headerCells = indexLines.find((line) => /^\|.*\|/.test(line) && line.includes('Validation')).split('|').map((cell) => cell.trim());
+  const validationColumn = headerCells.indexOf('Validation');
+  assert.ok(validationColumn > 0, 'registry header carries the Validation column');
+  const registryRow = indexLines.find((line) => line.includes(specFile.replace(/\.md$/, '')));
+  assert.ok(registryRow, 'the prepared import is registered in index.specs.md');
+  assert.equal(
+    registryRow.split('|').map((cell) => cell.trim())[validationColumn],
+    'FAIL',
+    'a prepared-but-unauthored import registers FAIL, never PASS'
+  );
 });
 
 test('CR-001: cmdImport fails cleanly (exit 1) when the --candidate file is missing', async (t) => {
diff --git a/tests/sdw_fixer_reaudit_retro_hints.test.cjs b/tests/sdw_fixer_reaudit_retro_hints.test.cjs
index 0015c55..a850b9c 100644
--- a/tests/sdw_fixer_reaudit_retro_hints.test.cjs
+++ b/tests/sdw_fixer_reaudit_retro_hints.test.cjs
@@ -243,7 +243,11 @@ test('AC5: sdw-spec import lifts retro hints into the Invariants & Edge Cases se
   );
 
   const val = validateFile(imported.filePath, { mode: 'authoring' });
-  assert.equal(val.ok, true, `hint-lifted imported spec passes authoring validation: ${JSON.stringify(val.errors)}`);
+  assert.equal(val.ok, false, 'the prepared import awaits refine authoring');
+  assert.ok(
+    val.errors.some((error) => error.code === 'acceptance-criteria'),
+    `prepared import carries no authored acceptance criteria: ${JSON.stringify(val.errors)}`
+  );
 });
 
 // ---------------------------------------------------------------------------
diff --git a/tests/sdw_invariants_brief_quality.test.cjs b/tests/sdw_invariants_brief_quality.test.cjs
index efb516d..a286078 100644
--- a/tests/sdw_invariants_brief_quality.test.cjs
+++ b/tests/sdw_invariants_brief_quality.test.cjs
@@ -161,7 +161,11 @@ test('AC1: sdw-spec import scaffolds the Invariants & Edge Cases section and the
     }
 
     const val = validateFile(imported.filePath, { mode: 'authoring' });
-    assert.equal(val.ok, true, `scaffolded imported spec passes authoring validation: ${JSON.stringify(val.errors)}`);
+    assert.equal(val.ok, false, 'the prepared import awaits refine authoring');
+    assert.ok(
+      val.errors.some((error) => error.code === 'acceptance-criteria'),
+      `prepared import carries no authored acceptance criteria: ${JSON.stringify(val.errors)}`
+    );
   } finally {
     fs.rmSync(tmpDir, { recursive: true, force: true });
   }
diff --git a/tests/sdw_spec.test.cjs b/tests/sdw_spec.test.cjs
index 96c6fa6..ec971fd 100644
--- a/tests/sdw_spec.test.cjs
+++ b/tests/sdw_spec.test.cjs
@@ -248,15 +248,27 @@ test('AC11 & AC12: Free-Text Specification Synthesis (new)', () => {
     assert.equal(created.slug, '00001-session-management');
     assert.ok(fs.existsSync(created.filePath), 'Spec file created on disk');
 
-    // Verify it passes validation
+    // Spec 00131: preparation preserves the source checklist in the
+    // Acceptance sketch; content authoring and a PASS health belong to the
+    // configured refine model.
+    const content = fs.readFileSync(created.filePath, 'utf8');
+    const sketch = content.match(/^## Acceptance sketch\s*$([\s\S]*?)(?=^##\s)/m);
+    assert.ok(sketch, 'prepared spec carries an Acceptance sketch section');
+    assert.match(sketch[1], /^- Support login endpoint returning signed JWT$/m);
+    assert.match(sketch[1], /^- When token expires, the system shall reject requests with 401$/m);
+    assert.match(sketch[1], /^- If token signature is invalid, then the system shall abort authentication$/m);
+    assert.doesNotMatch(content, /^- AC\d+:/m, 'preparation synthesizes no acceptance criteria');
+
     const val = validateFile(created.filePath, { mode: 'authoring' });
-    assert.equal(val.ok, true, `Generated spec passes validation: ${JSON.stringify(val.errors)}`);
+    assert.equal(val.ok, false, 'the prepared draft awaits refine authoring');
+    assert.ok(val.errors.some(e => e.code === 'acceptance-criteria'), 'authoring validation awaits authored criteria');
 
     // AC12: Registered in index.specs.md with status pending
     const indexData = readIndex({ root: tmpDir });
     assert.equal(indexData.entries.length, 1);
     assert.equal(indexData.entries[0].slug, '00001-session-management');
     assert.equal(indexData.entries[0].status, 'pending');
+    assert.equal(indexData.entries[0].validation, 'FAIL', 'PASS is recorded only after authoring validation');
   } finally {
     fs.rmSync(tmpDir, { recursive: true, force: true });
   }
@@ -302,9 +314,18 @@ test('AC13, AC14, AC15, AC16 & AC17: Unified SCM Provider Contract & Remote Impo
     assert.ok(imported.slug.includes('1234'));
     assert.ok(fs.existsSync(imported.filePath));
 
-    // Validates with Prior Work Sweep present
+    // Spec 00131: preparation preserves the source checklist verbatim in the
+    // Acceptance sketch and fabricates no EARS criteria; authoring validation
+    // runs only after refine authoring.
+    const importedContent = fs.readFileSync(imported.filePath, 'utf8');
+    assert.match(importedContent, /^## Acceptance sketch\s*$/m);
+    assert.match(importedContent, /^- The system shall exchange authorization code for access token\.$/m);
+    assert.match(importedContent, /^- When login succeeds, the system shall issue session cookie\.$/m);
+    assert.match(importedContent, /^### Prior Work Sweep$/m);
     const val = validateFile(imported.filePath, { mode: 'authoring' });
-    assert.equal(val.ok, true, `Imported spec passes validation: ${JSON.stringify(val.errors)}`);
+    assert.equal(val.ok, false, 'the imported draft awaits refine authoring');
+    assert.ok(val.errors.some(e => e.code === 'acceptance-criteria'), 'authoring validation awaits authored criteria');
+    assert.equal(readIndex({ root: tmpDir }).entries[0].validation, 'FAIL');
 
     // AC16: Retrieval failure halts with actionable error without creating file
     await assert.rejects(async () => {
@@ -764,7 +785,7 @@ test('Spec revisions: update --force preserves the registry lifecycle and title'
     assert.equal(after.title, 'Human authored title', '--force must not replace the title with the slug');
     assert.equal(after.source, 'github', '--force must keep the source');
     assert.equal(after.specDate, '2026-01-02', '--force must keep the spec date');
-    assert.equal(after.validation, 'PASS', '--force refreshes validation');
+    assert.equal(after.validation, 'FAIL', '--force recomputes validation for the unprepared draft');
   } finally {
     fs.rmSync(tmpDir, { recursive: true, force: true });
   }
diff --git a/tests/sdw_spec_prepare_authoring_split.test.cjs b/tests/sdw_spec_prepare_authoring_split.test.cjs
new file mode 100644
index 0000000..ec73595
--- /dev/null
+++ b/tests/sdw_spec_prepare_authoring_split.test.cjs
@@ -0,0 +1,382 @@
+'use strict';
+
+// Spec 00131 (issue #194): sdw-spec import/new preparation is deterministic
+// plumbing and content authoring belongs to the configured refine model.
+// These tests pin the preparation/authoring split before it is implemented.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const fs = require('fs');
+const path = require('path');
+const os = require('os');
+
+const {
+  createNewSpec,
+  importRemoteSpec,
+  synthesizeCanonicalSpec
+} = require('../skills/sdw-spec/scripts/spec_creator.cjs');
+const { readIndex } = require('../skills/sdw-spec/scripts/spec_index.cjs');
+const { validateFile } = require('../skills/sdw-spec/scripts/validate_spec.cjs');
+const { syncIndex } = require('../skills/sdw-spec/scripts/spec_sync.cjs');
+const sdwSpecCli = require('../skills/sdw-spec/scripts/sdw_spec.cjs');
+
+const REPO_ROOT = path.join(__dirname, '..');
+
+function setupWorkspace() {
+  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-spec-split-'));
+  const sdwDir = path.join(tmpDir, '.sdw');
+  fs.mkdirSync(path.join(sdwDir, 'specs'), { recursive: true });
+  fs.mkdirSync(path.join(sdwDir, 'state'), { recursive: true });
+  fs.writeFileSync(path.join(sdwDir, 'config.json'), JSON.stringify({
+    specsDir: '{projectRoot}/.sdw/specs',
+    stateDir: '{projectRoot}/.sdw/state',
+    scoreMin: 8
+  }, null, 2), 'utf8');
+  return { tmpDir, specsDir: path.join(sdwDir, 'specs') };
+}
+
+function providerFor(item) {
+  return {
+    async fetchWorkItem(id) {
+      return { id: String(id), source: 'github', sourceUrl: `https://github.com/org/repo/issues/${id}`, ...item };
+    },
+    async queryWorkItems() { return []; }
+  };
+}
+
+function sectionBody(content, heading) {
+  const start = content.search(new RegExp(`^${heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'm'));
+  if (start < 0) return null;
+  const lines = content.slice(start).split('\n').slice(1);
+  const body = [];
+  for (const line of lines) {
+    if (/^##\s+/.test(line)) break;
+    body.push(line);
+  }
+  return body.join('\n');
+}
+
+// Tinged inputs: noun-phrase checklist items and pasted tracker prose that a
+// deterministic script cannot turn into EARS requirements.
+const CHECKLIST = [
+  'Baseline table reproduced with a documented, rerunnable method',
+  'Candidate F gated by prototype or desk check: records the decision and the fallback'
+];
+
+function sketchEntries(content) {
+  const body = sectionBody(content, '## Acceptance sketch');
+  if (body === null) return null;
+  const lines = body.split('\n').map((line) => line.trim()).filter(Boolean);
+  for (const line of lines) {
+    assert.match(line, /^[-*+]\s+\S/, `Acceptance sketch entry must be a checklist item: "${line}"`);
+  }
+  return lines.map((line) => line.replace(/^[-*+]\s+/, ''));
+}
+
+function registryEntry(root, slug) {
+  const { entries } = readIndex({ root });
+  const entry = entries.find((row) => row.slug === slug || (row.prefix && slug.startsWith(row.prefix)));
+  assert.ok(entry, `registry row exists for ${slug}`);
+  return entry;
+}
+
+// Simulate the refine authoring step: the author replaces the sketch with EARS
+// acceptance criteria in checklist order.
+function applyAuthoredCriteria(content, acLines) {
+  const withoutSketch = content.replace(/^## Acceptance sketch\s*$[\s\S]*?(?=^##\s)/m, '');
+  return withoutSketch.replace(
+    /(^## Acceptance Criteria\s*$)[\s\S]*?(?=^##\s)/m,
+    (heading) => `${heading}\n\n${acLines.join('\n')}\n\n`
+  );
+}
+
+test('00131 AC1: import preserves each source checklist item verbatim in the Acceptance sketch', async (t) => {
+  const { tmpDir } = setupWorkspace();
+  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));
+
+  const imported = await importRemoteSpec({
+    root: tmpDir,
+    provider: 'github',
+    id: '194',
+    title: 'Checklist-style issue',
+    scmProvider: providerFor({
+      title: 'Checklist-style issue',
+      description: 'Tracker item whose acceptance list is noun-phrase prose.',
+      acceptanceCriteria: [...CHECKLIST]
+    })
+  });
+
+  const content = fs.readFileSync(imported.filePath, 'utf8');
+  assert.deepEqual(
+    sketchEntries(content),
+    CHECKLIST,
+    'every source checklist item must be preserved verbatim, in checklist order'
+  );
+});
+
+test('00131 AC1: new preserves each free-text checklist item verbatim in the Acceptance sketch', (t) => {
+  const { tmpDir } = setupWorkspace();
+  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));
+
+  const created = createNewSpec([
+    'Session management baseline',
+    '- Support login endpoint returning signed JWT',
+    '- Rotate refresh tokens on every use'
+  ].join('\n'), { root: tmpDir, title: 'Session management' });
+
+  const content = fs.readFileSync(created.filePath, 'utf8');
+  assert.deepEqual(
+    sketchEntries(content),
+    ['Support login endpoint returning signed JWT', 'Rotate refresh tokens on every use'],
+    'free-text checklist items must survive preparation verbatim'
+  );
+});
+
+test('00131 AC1: repeated preparation of the same source stays byte-identical in the sketch', async (t) => {
+  const { tmpDir } = setupWorkspace();
+  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));
+
+  const options = {
+    root: tmpDir,
+    provider: 'github',
+    id: '194',
+    scmProvider: providerFor({
+      title: 'Checklist-style issue',
+      description: 'Deterministic re-import.',
+      acceptanceCriteria: [...CHECKLIST]
+    })
+  };
+  const first = await importRemoteSpec(options);
+  const firstSketch = sketchEntries(fs.readFileSync(first.filePath, 'utf8'));
+  assert.deepEqual(firstSketch, CHECKLIST, 'the first preparation preserves the source checklist');
+  const second = await importRemoteSpec({ ...options, force: true });
+  const secondSketch = sketchEntries(fs.readFileSync(second.filePath, 'utf8'));
+
+  assert.deepEqual(secondSketch, firstSketch, 're-import is deterministic for identical source input');
+});
+
+test('00131 AC2: sdw-spec documentation dispatches acceptance authoring to the configured refine model', () => {
+  const docs = [
+    path.join(REPO_ROOT, 'skills', 'sdw-spec', 'SKILL.md'),
+    path.join(REPO_ROOT, 'skills', 'sdw-spec', 'references', 'spec_standard.md')
+  ].map((file) => fs.readFileSync(file, 'utf8'));
+
+  const dispatching = docs.filter((doc) =>
+    /\brefine\b/i.test(doc) &&
+    /llmConfig/i.test(doc) &&
+    /\bauthor(?:ing|ed|s)?\b/i.test(doc) &&
+    /\b(?:dispatch|subagent)\b/i.test(doc) &&
+    /spec_standard\.md/.test(doc) &&
+    /Acceptance sketch/.test(doc)
+  );
+  assert.ok(
+    dispatching.length > 0,
+    'sdw-spec must instruct the host agent to dispatch acceptance-criteria authoring to the llmConfig refine role, pointed at references/spec_standard.md and the prepared Acceptance sketch'
+  );
+});
+
+test('00131 AC3: preparation records FAIL and only authoring validation earns a PASS', async (t) => {
+  const { tmpDir } = setupWorkspace();
+  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));
+
+  const imported = await importRemoteSpec({
+    root: tmpDir,
+    provider: 'github',
+    id: '194',
+    scmProvider: providerFor({
+      title: 'Checklist-style issue',
+      description: 'Prepared draft awaiting refine authoring.',
+      acceptanceCriteria: [...CHECKLIST]
+    })
+  });
+
+  assert.equal(
+    registryEntry(tmpDir, imported.slug).validation,
+    'FAIL',
+    'a prepared sketch cannot be registered as PASS before authoring validation runs'
+  );
+
+  const authored = applyAuthoredCriteria(fs.readFileSync(imported.filePath, 'utf8'), [
+    '- AC1: When a tracker checklist item is imported, the system shall preserve it verbatim in the Acceptance sketch.',
+    '- AC2: When refine authoring completes, the system shall pass authoring validation.'
+  ]);
+  fs.writeFileSync(imported.filePath, authored, 'utf8');
+  assert.equal(validateFile(imported.filePath, { mode: 'authoring' }).ok, true, 'the authored fixture passes authoring validation');
+
+  syncIndex({ root: tmpDir });
+  assert.equal(
+    registryEntry(tmpDir, imported.slug).validation,
+    'PASS',
+    'the registry records PASS only after the authored specification passes authoring validation'
+  );
+});
+
+test('00131 AC3: a malformed authored criterion keeps the registry at FAIL', async (t) => {
+  const { tmpDir } = setupWorkspace();
+  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));
+
+  const imported = await importRemoteSpec({
+    root: tmpDir,
+    provider: 'github',
+    id: '194',
+    scmProvider: providerFor({
+      title: 'Checklist-style issue',
+      description: 'Authoring output that is not EARS.',
+      acceptanceCriteria: [...CHECKLIST]
+    })
+  });
+
+  assert.equal(
+    registryEntry(tmpDir, imported.slug).validation,
+    'FAIL',
+    'preparation records FAIL before any authoring output exists'
+  );
+
+  const malformed = applyAuthoredCriteria(fs.readFileSync(imported.filePath, 'utf8'), [
+    '- AC1: Baseline table reproduced with a documented, rerunnable method.'
+  ]);
+  fs.writeFileSync(imported.filePath, malformed, 'utf8');
+  assert.equal(validateFile(imported.filePath, { mode: 'authoring' }).ok, false, 'non-EARS authoring fails authoring validation');
+
+  syncIndex({ root: tmpDir });
+  assert.equal(
+    registryEntry(tmpDir, imported.slug).validation,
+    'FAIL',
+    'the registry keeps FAIL while the authored criteria fail authoring validation'
+  );
+});
+
+test('00131 AC4: without refine authoring the source checklist stays verbatim and no criterion is fabricated', async (t) => {
+  const { tmpDir } = setupWorkspace();
+  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));
+
+  const imported = await importRemoteSpec({
+    root: tmpDir,
+    provider: 'github',
+    id: '194',
+    scmProvider: providerFor({
+      title: 'Checklist-style issue',
+      description: 'Refine authoring unavailable; preparation output is final.',
+      acceptanceCriteria: [...CHECKLIST]
+    })
+  });
+
+  const content = fs.readFileSync(imported.filePath, 'utf8');
+  assert.deepEqual(sketchEntries(content), CHECKLIST, 'the verbatim checklist is the fallback content');
+  assert.doesNotMatch(content, /^- AC\d+:/m, 'preparation emits no fabricated acceptance criteria');
+  assert.ok(
+    !content.includes('The system shall baseline table reproduced'),
+    'the old toEarsCriterion concatenation must be absent from the prepared specification'
+  );
+  assert.ok(
+    !content.includes('The system shall candidate F gated by prototype'),
+    'noun-phrase checklist items are never coerced into shall-form'
+  );
+  assert.equal(registryEntry(tmpDir, imported.slug).validation, 'FAIL', 'an unauthorized draft is not registered as PASS');
+});
+
+test('00131 AC4: a tracker item without acceptance criteria gets no fabricated default criterion', async (t) => {
+  const { tmpDir } = setupWorkspace();
+  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));
+
+  const imported = await importRemoteSpec({
+    root: tmpDir,
+    provider: 'github',
+    id: '195',
+    scmProvider: providerFor({
+      title: 'Issue without a checklist',
+      description: 'No acceptance criteria on the tracker item.',
+      acceptanceCriteria: []
+    })
+  });
+
+  const content = fs.readFileSync(imported.filePath, 'utf8');
+  assert.doesNotMatch(content, /^- AC\d+:/m, 'no default acceptance criterion is fabricated');
+  assert.ok(
+    !content.includes('The system shall deliver requirements for remote work item'),
+    'the old default shall-form fallback is absent'
+  );
+});
+
+test('00131 AC1-AC4: CLI new and import surfaces produce prepared drafts, not synthesized criteria', async (t) => {
+  const { tmpDir, specsDir } = setupWorkspace();
+  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));
+
+  const code = await sdwSpecCli.cmdNew({
+    target: 'CLI prepared draft\n- Checklist item preserved by the CLI',
+    root: tmpDir,
+    title: 'CLI prepared draft',
+    type: 'feature',
+    json: false
+  });
+  assert.equal(code, 0, 'sdw-spec new succeeds');
+  const created = fs.readdirSync(specsDir).find((f) => f.endsWith('.md') && f !== 'index.specs.md');
+  const createdContent = fs.readFileSync(path.join(specsDir, created), 'utf8');
+  assert.deepEqual(sketchEntries(createdContent), ['Checklist item preserved by the CLI']);
+  assert.doesNotMatch(createdContent, /^- AC\d+:/m);
+  assert.equal(registryEntry(tmpDir, created.replace(/\.md$/, '')).validation, 'FAIL');
+
+  const importCode = await sdwSpecCli.cmdImport({
+    provider: 'github',
+    id: '194',
+    root: tmpDir,
+    json: false,
+    scmProvider: providerFor({
+      title: 'CLI import checklist',
+      description: 'Imported through the CLI surface.',
+      acceptanceCriteria: [...CHECKLIST]
+    })
+  });
+  assert.equal(importCode, 0, 'sdw-spec import succeeds');
+  const importedFile = fs.readdirSync(specsDir).filter((f) => f.endsWith('.md') && f !== 'index.specs.md' && f !== created);
+  assert.equal(importedFile.length, 1, 'the import wrote exactly one specification file');
+  const importedContent = fs.readFileSync(path.join(specsDir, importedFile[0]), 'utf8');
+  assert.deepEqual(sketchEntries(importedContent), CHECKLIST);
+  assert.doesNotMatch(importedContent, /^- AC\d+:/m);
+});
+
+test('00131 input rejection: invalid inputs are rejected with descriptive errors', async (t) => {
+  const { tmpDir } = setupWorkspace();
+  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));
+
+  assert.throws(
+    () => createNewSpec('   ', { root: tmpDir }),
+    /Input text or requirements description is required/,
+    'empty free-text input is rejected descriptively'
+  );
+  assert.throws(
+    () => createNewSpec('Invalid type demo', { root: tmpDir, type: 'enhancement' }),
+    /Unrecognized specification type "enhancement". Allowed types:/,
+    'an unrecognized specification type names the allowed values'
+  );
+  await assert.rejects(
+    () => importRemoteSpec({ root: tmpDir, provider: 'github' }),
+    /Item identifier \(--id <itemId>\) is required for import/,
+    'import without an id is rejected descriptively'
+  );
+
+  const provider = providerFor({
+    title: 'Duplicate import',
+    description: 'Duplicate detection fixture.',
+    acceptanceCriteria: [...CHECKLIST]
+  });
+  await importRemoteSpec({ root: tmpDir, provider: 'github', id: '200', scmProvider: provider });
+  await assert.rejects(
+    () => importRemoteSpec({ root: tmpDir, provider: 'github', id: '200', scmProvider: provider, force: false }),
+    /already exists on disk.*Overwrite rejected without --force/,
+    'a repeated import is rejected with a distinct overwrite error'
+  );
+});
+
+test('00131 AC1: synthesizeCanonicalSpec emits an Acceptance sketch instead of EARS criteria', () => {
+  const content = synthesizeCanonicalSpec({
+    slug: '00099-prepared',
+    title: 'Prepared sketch',
+    description: 'Direct template fixture.',
+    acceptanceCriteria: [...CHECKLIST],
+    isTracker: true
+  });
+
+  assert.deepEqual(sketchEntries(content), CHECKLIST);
+  assert.doesNotMatch(content, /^- AC\d+:/m, 'the canonical template no longer synthesizes AC lines from the checklist');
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
