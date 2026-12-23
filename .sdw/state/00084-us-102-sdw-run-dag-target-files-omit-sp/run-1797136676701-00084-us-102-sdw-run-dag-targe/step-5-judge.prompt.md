# Conformance judge — 00084-us-102-sdw-run-dag-target-files-omit-sp

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (1)
- AC1: The system shall deliver requirements for remote work item #102: sdw-run: DAG target files omit spec-named production files and documentation files required by doc ACs

## Code diff (2 file(s), 9433 byte(s))

### Touched files
- skills/sdw-run/scripts/dag_planner.cjs
- tests/sdw_dag_spec_named_target_files.test.cjs

```diff
diff --git a/skills/sdw-run/scripts/dag_planner.cjs b/skills/sdw-run/scripts/dag_planner.cjs
index e2c97d0..d768e11 100644
--- a/skills/sdw-run/scripts/dag_planner.cjs
+++ b/skills/sdw-run/scripts/dag_planner.cjs
@@ -84,6 +84,27 @@ function readDeclaredNewFiles(opts, specContent) {
   return specGrilling.extractDeclaredNewFiles(specContent);
 }
 
+/**
+ * Files the specification names outright: slash paths anywhere in the spec
+ * (the same set the pathless fallback already plans) plus root-level
+ * documentation files named by an acceptance criterion. Root docs such as
+ * `AGENTS.md` carry no directory prefix, so the path extractor misses them;
+ * a doc file is planned only when a criterion names it, never invented.
+ */
+function extractSpecNamedTargetFiles(specContent) {
+  const text = String(specContent || '');
+  const files = new Set(specGrilling.extractTargetFiles(text));
+  for (const ac of parseAcceptanceCriteria(text)) {
+    for (const match of ac.text.matchAll(/`([^`\n]+)`/g)) {
+      for (const token of match[1].trim().split(/\s+/)) {
+        const candidate = token.replace(/^[("'`\[]+/, '').replace(/[)"'`\],.;:]+$/, '');
+        if (/^[A-Za-z0-9][A-Za-z0-9._-]*\.md$/i.test(candidate)) files.add(candidate);
+      }
+    }
+  }
+  return [...files];
+}
+
 function parseAcceptanceCriteria(specContent) {
   const matches = [...specContent.matchAll(/^- (AC\d+):\s*(.+)$/gm)];
   return matches.map(m => ({
@@ -168,6 +189,14 @@ function generateDagPlan(specContent, options) {
     }
   }
 
+  // Heuristic, blueprint, and fallback-bucket targets union with the files
+  // the specification itself names, so an explicitly named production file or
+  // a documentation file a doc AC requires is never omitted from the fence.
+  const specNamedFiles = extractSpecNamedTargetFiles(specContent || '');
+  if (specNamedFiles.length > 0) {
+    defaultTargetFiles = [...new Set([...defaultTargetFiles, ...specNamedFiles])];
+  }
+
   // A specification that names no path and declares no new file plans no file
   // fence: the warning is recorded and the slice stays runnable, but no path is
   // ever synthesized from the slug.
diff --git a/tests/sdw_dag_spec_named_target_files.test.cjs b/tests/sdw_dag_spec_named_target_files.test.cjs
new file mode 100644
index 0000000..bc5536c
--- /dev/null
+++ b/tests/sdw_dag_spec_named_target_files.test.cjs
@@ -0,0 +1,179 @@
+'use strict';
+
+// Spec 00084 (issue 102): DAG target files must not omit files the
+// specification explicitly names. Heuristic, blueprint, or fallback-bucket
+// targets are unioned with (a) spec-named production files and (b) the
+// documentation files a documentation AC names (root docs such as
+// `AGENTS.md` have no directory prefix), so dispatch briefs and the scope
+// fence agree with the specification instead of forcing hand-authorization.
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+const path = require('path');
+
+const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
+
+const REPO_ROOT = path.resolve(__dirname, '..');
+const SLUG = '00084-wzp-chatbot-widget';
+
+function buildSpec(criteria, body = '') {
+  return [
+    '---',
+    `slug: ${SLUG}`,
+    'title: "wzp chatbot widget"',
+    '---',
+    '# Specification',
+    '',
+    '## Description',
+    'Exercises spec-named target-file union.',
+    '',
+    '## Acceptance Criteria',
+    ...criteria,
+    '',
+    body
+  ].join('\n');
+}
+
+function implTargetFiles(plan) {
+  const impl = plan.tasks.find((t) => t.role !== 'test_author');
+  assert.ok(impl, 'plan carries an implementation task');
+  return impl.targetFiles || [];
+}
+
+const HEURISTIC_FILES = [
+  'chatbots/responder.js',
+  'chatbots/prompt.js',
+  'chatbots/index.js'
+];
+
+test('AC1: blueprint targets union with the spec-named production file', () => {
+  const content = buildSpec([
+    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
+    '- AC2: The system shall keep responder behaviour unchanged.'
+  ]);
+
+  const plan = dagPlanner.generateDagPlan(content, {
+    slug: SLUG,
+    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
+    targetRoot: REPO_ROOT,
+    segregateTests: false
+  });
+
+  assert.ok(!plan.refused);
+  const files = implTargetFiles(plan);
+  for (const file of HEURISTIC_FILES) {
+    assert.ok(files.includes(file), `heuristic target ${file} retained`);
+  }
+  assert.ok(
+    files.includes('chatbots/evolutionService.js'),
+    'spec-named production file added to DAG targets'
+  );
+  assert.equal(
+    files.filter((f) => f === 'chatbots/evolutionService.js').length,
+    1,
+    'spec-named file is not duplicated'
+  );
+});
+
+test('AC1: documentation files named by a doc AC join the DAG targets', () => {
+  const content = buildSpec([
+    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
+    '- AC9: The system shall update `AGENTS.md` section 10.C and `README.md` for the new helper.'
+  ]);
+
+  const plan = dagPlanner.generateDagPlan(content, {
+    slug: SLUG,
+    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
+    targetRoot: REPO_ROOT,
+    segregateTests: false
+  });
+
+  assert.ok(!plan.refused);
+  const files = implTargetFiles(plan);
+  assert.ok(files.includes('chatbots/evolutionService.js'), 'named production file included');
+  assert.ok(files.includes('AGENTS.md'), 'AGENTS.md named by the doc AC included');
+  assert.ok(files.includes('README.md'), 'README.md named by the doc AC included');
+});
+
+test('AC1: without a blueprint, named production and documentation files are planned', () => {
+  const content = buildSpec([
+    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
+    '- AC2: The system shall update `AGENTS.md` and `README.md` documentation.'
+  ]);
+
+  const plan = dagPlanner.generateDagPlan(content, {
+    slug: SLUG,
+    targetRoot: REPO_ROOT,
+    segregateTests: false
+  });
+
+  assert.ok(!plan.refused);
+  const files = implTargetFiles(plan);
+  assert.ok(files.includes('chatbots/evolutionService.js'), 'named production file included');
+  assert.ok(files.includes('AGENTS.md'), 'named documentation file AGENTS.md included');
+  assert.ok(files.includes('README.md'), 'named documentation file README.md included');
+});
+
+test('AC1: fallback-bucket targets union with spec-named files', () => {
+  const content = buildSpec([
+    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
+    '- AC2: The system shall update `README.md` documentation.'
+  ]);
+
+  const plan = dagPlanner.generateDagPlan(content, {
+    slug: '00084-sdw-router-widget',
+    targetRoot: REPO_ROOT,
+    segregateTests: false
+  });
+
+  assert.ok(!plan.refused);
+  const files = implTargetFiles(plan);
+  assert.ok(files.includes('skills/sdw-router/SKILL.md'), 'bucket target retained');
+  assert.ok(files.includes('chatbots/evolutionService.js'), 'spec-named production file included');
+  assert.ok(files.includes('README.md'), 'spec-named documentation file included');
+});
+
+test('AC1: segregated implementation task carries named files, test-author task does not', () => {
+  const content = buildSpec([
+    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`.',
+    '- AC2: The system shall update `README.md` documentation.'
+  ]);
+
+  const plan = dagPlanner.generateDagPlan(content, {
+    slug: SLUG,
+    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
+    targetRoot: REPO_ROOT,
+    segregateTests: true
+  });
+
+  assert.ok(!plan.refused);
+  const impl = plan.tasks.find((t) => t.role === 'implementation');
+  const testAuthor = plan.tasks.find((t) => t.role === 'test_author');
+  assert.ok(impl, 'segregated plan carries an implementation task');
+  assert.ok(testAuthor, 'segregated plan carries a test-author task');
+  assert.ok(impl.targetFiles.includes('chatbots/evolutionService.js'), 'impl carries named production file');
+  assert.ok(impl.targetFiles.includes('README.md'), 'impl carries named documentation file');
+  assert.ok(!testAuthor.targetFiles.includes('chatbots/evolutionService.js'), 'test-author fence excludes production file');
+  assert.ok(!testAuthor.targetFiles.includes('README.md'), 'test-author fence excludes documentation file');
+});
+
+test('AC1 negative: no documentation AC invents no documentation targets, and globs are not targets', () => {
+  const content = buildSpec([
+    '- AC1: The system shall add `fetchGroupParticipants` in `chatbots/evolutionService.js`; the `chatbots/*.js` glob is illustrative only.',
+    '- AC2: The system shall keep responder behaviour unchanged.'
+  ]);
+
+  const plan = dagPlanner.generateDagPlan(content, {
+    slug: SLUG,
+    blueprint: { targetFiles: HEURISTIC_FILES.slice() },
+    targetRoot: REPO_ROOT,
+    segregateTests: false
+  });
+
+  assert.ok(!plan.refused);
+  const files = implTargetFiles(plan);
+  assert.ok(files.includes('chatbots/evolutionService.js'), 'named production file included');
+  assert.ok(!files.includes('AGENTS.md'), 'no invented AGENTS.md target without a doc AC');
+  assert.ok(!files.includes('README.md'), 'no invented README.md target without a doc AC');
+  assert.ok(files.every((f) => !f.includes('*')), 'glob pattern is not a literal target file');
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
