# Conformance judge — 00102-us-132-review-fix-fence-rejects-regress

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (1)
- AC1: The system shall deliver requirements for remote work item #132: Review-fix fence rejects regression test files omitted from fixer envelope

## Code diff (3 file(s), 10196 byte(s))

### Touched files
- skills/sdw-run/scripts/review_evaluator.cjs
- skills/sdw-run/scripts/sdw_run.cjs
- tests/sdw_review_fix_fence_regression_tests.test.cjs

```diff
diff --git a/skills/sdw-run/scripts/review_evaluator.cjs b/skills/sdw-run/scripts/review_evaluator.cjs
index cec1076..1f100c0 100644
--- a/skills/sdw-run/scripts/review_evaluator.cjs
+++ b/skills/sdw-run/scripts/review_evaluator.cjs
@@ -4,6 +4,24 @@ const fs = require('fs');
 const path = require('path');
 const os = require('os');
 const { followUpRootFlag } = require('./harness_adapters.cjs');
+const { DEFAULT_TEST_PATTERNS, isTestFile } = require('./evidence_validator.cjs');
+
+// Spec 00102 (#132): regression test files added by the fixer for a finding
+// fix are omitted from the fixer envelope targetFiles (derived from finding
+// locations only), so the review fix scope fence must permit test files
+// matching the configured test patterns, plus test/** additions, while
+// still rejecting non-test files outside the envelope.
+function resolveFixerTestPatterns(input) {
+  let patterns = null;
+  if (Array.isArray(input)) {
+    patterns = input;
+  } else if (input && typeof input === 'object' && Array.isArray(input.testPatterns)) {
+    patterns = input.testPatterns;
+  }
+  const effective = [...((patterns && patterns.length > 0) ? patterns : DEFAULT_TEST_PATTERNS)];
+  if (!effective.includes('test/**')) effective.push('test/**');
+  return effective;
+}
 
 const DEFAULT_MODE = 'subagent';
 const DEFAULT_MAX_ITERATIONS = 5;
@@ -515,7 +533,9 @@ function buildFixerPrompt(options = {}) {
   lines.push('- **Permitted target files:**');
   targetFiles.forEach(f => lines.push(`  - \`${f}\``));
   lines.push('');
-  lines.push('- **FORBIDDEN:** Modifying any files outside the target files list is strictly prohibited.');
+  const fixerTestPatterns = resolveFixerTestPatterns(options);
+  lines.push(`- **Permitted regression test files:** Adding regression tests for a finding fix is permitted even when omitted from the target files list, for files matching ${fixerTestPatterns.map(p => `\`${p}\``).join(', ')}.`);
+  lines.push('- **FORBIDDEN:** Modifying any files outside the target files list (other than permitted regression test files above) is strictly prohibited.');
   lines.push('- **FORBIDDEN:** Do not run `git commit`, `git push`, or direct version control mutations.');
   lines.push('');
 
@@ -583,13 +603,18 @@ function buildFixerPrompt(options = {}) {
 
 /**
  * Validates that all modified files stay within the target finding scope fence (Spec 00076 AC11, AC12).
+ * Regression test files omitted from the fixer envelope are permitted
+ * (Spec 00102 AC1): files matching the configured test patterns (or
+ * test/**) do not count as violations; non-test files outside the
+ * envelope remain violations.
  */
-function validateFixScope(modifiedFiles = [], targetFiles = []) {
+function validateFixScope(modifiedFiles = [], targetFiles = [], testPatternsOrOptions) {
   const allowedSet = new Set(targetFiles.map(normalizePath));
+  const testPatterns = resolveFixerTestPatterns(testPatternsOrOptions);
   const violations = [];
   modifiedFiles.forEach(file => {
     const normalized = normalizePath(file);
-    if (!allowedSet.has(normalized)) {
+    if (!allowedSet.has(normalized) && !isTestFile(normalized, testPatterns)) {
       violations.push(normalized);
     }
   });
diff --git a/skills/sdw-run/scripts/sdw_run.cjs b/skills/sdw-run/scripts/sdw_run.cjs
index 4d91312..1213813 100644
--- a/skills/sdw-run/scripts/sdw_run.cjs
+++ b/skills/sdw-run/scripts/sdw_run.cjs
@@ -4606,6 +4606,7 @@ function cmdReviewSubmit(options) {
     skillsRoot: activeSkillsRoot,
     instructions,
     traps,
+    testPatterns: config.implementation && config.implementation.testPatterns,
     ...sandboxFenceOptionsFor(targetRoot, options)
   });
 
@@ -4684,14 +4685,16 @@ function cmdReviewFixFinish(options) {
     ? evidence.modifiedFiles
     : getStatusFiles(targetRoot);
 
-  const scopeValidation = reviewEvaluator.validateFixScope(modifiedFiles, targetFiles);
+  const config = loadProjectConfig(targetRoot, options);
+  const scopeValidation = reviewEvaluator.validateFixScope(modifiedFiles, targetFiles, {
+    testPatterns: config.implementation && config.implementation.testPatterns
+  });
   if (!scopeValidation.allowed) {
     console.error(`Error: Fixer modified files outside target scope fence:`);
     scopeValidation.violations.forEach(v => console.error(`  - ${v}`));
     return 1;
   }
 
-  const config = loadProjectConfig(targetRoot, options);
   if (Boolean(config.securityChecksEnabled) && !options.skipSecurity) {
     console.log(`[Step 7: Security Gate] Running pre-commit leak scan before review fix commit...`);
     const scanResult = runSecurityGate(targetRoot, { staged: false });
diff --git a/tests/sdw_review_fix_fence_regression_tests.test.cjs b/tests/sdw_review_fix_fence_regression_tests.test.cjs
new file mode 100644
index 0000000..eca6d86
--- /dev/null
+++ b/tests/sdw_review_fix_fence_regression_tests.test.cjs
@@ -0,0 +1,144 @@
+'use strict';
+
+const test = require('node:test');
+const assert = require('node:assert/strict');
+
+let reviewEvaluator;
+try {
+  reviewEvaluator = require('../skills/sdw-run/scripts/review_evaluator.cjs');
+} catch (e) {
+  reviewEvaluator = null;
+}
+
+// Regression scenario from spec 00102 (issue #132): the fixer envelope
+// targetFiles are derived from finding locations only, so the regression
+// tests the fixer adds are omitted from the envelope, and review
+// fix-finish then rejects them as outside the target scope fence.
+const FINDING_FILES = ['README.md', 'web/index.html'];
+const REGRESSION_TEST_FILES = [
+  'test/web-dashboard.test.mjs',
+  'test/worker-pull.test.mjs'
+];
+
+function sampleFindings() {
+  return [
+    {
+      id: 'CR-001',
+      defectClass: 'stale-dashboard-docs',
+      file: 'README.md',
+      line: 12,
+      evidence: 'Dashboard instructions no longer match the shipped web UI.',
+      suggestedFix: null,
+      otherLocations: ['web/index.html:40'],
+      severity: 'warning'
+    }
+  ];
+}
+
+function buildFixerEnvelope() {
+  assert.ok(reviewEvaluator, 'review_evaluator module must exist');
+  assert.equal(typeof reviewEvaluator.buildFixerEnvelope, 'function', 'buildFixerEnvelope must be exported');
+  return reviewEvaluator.buildFixerEnvelope({
+    slug: '00102-us-132-review-fix-fence-rejects-regress',
+    runId: 'run-test-00102',
+    targetRoot: process.cwd(),
+    iteration: 1,
+    findings: sampleFindings(),
+    skillsRoot: 'skills'
+  });
+}
+
+test('AC1: validateFixScope allows regression test files omitted from fixer envelope targetFiles', () => {
+  assert.ok(reviewEvaluator, 'review_evaluator module must exist');
+  assert.equal(typeof reviewEvaluator.validateFixScope, 'function', 'validateFixScope must be exported');
+
+  const result = reviewEvaluator.validateFixScope(
+    [...FINDING_FILES, ...REGRESSION_TEST_FILES],
+    FINDING_FILES
+  );
+
+  assert.equal(
+    result.allowed,
+    true,
+    `AC1: regression tests ${REGRESSION_TEST_FILES.join(', ')} omitted from the fixer envelope must not be rejected by the review-fix fence (violations: ${(result.violations || []).join(', ')})`
+  );
+  assert.deepEqual(result.violations, []);
+});
+
+test('AC1: fixer envelope chain allows regression tests added for a finding fix', () => {
+  const envelope = buildFixerEnvelope();
+  assert.ok(
+    envelope.targetFiles.includes('README.md'),
+    'Envelope targetFiles must still carry the finding files'
+  );
+
+  // The exact gate review fix-finish applies to the stored envelope.
+  const result = reviewEvaluator.validateFixScope(
+    ['README.md', ...REGRESSION_TEST_FILES],
+    envelope.targetFiles
+  );
+
+  assert.equal(
+    result.allowed,
+    true,
+    `AC1: review fix-finish must accept regression tests omitted from the fixer envelope (violations: ${(result.violations || []).join(', ')})`
+  );
+  assert.deepEqual(result.violations, []);
+});
+
+test('AC1: fixer brief permits regression test additions inside the scope fence', () => {
+  assert.ok(reviewEvaluator, 'review_evaluator module must exist');
+  assert.equal(typeof reviewEvaluator.buildFixerPrompt, 'function', 'buildFixerPrompt must be exported');
+
+  const envelope = buildFixerEnvelope();
+  const prompt = reviewEvaluator.buildFixerPrompt({
+    slug: '00102-us-132-review-fix-fence-rejects-regress',
+    runId: 'run-test-00102',
+    iteration: 1,
+    findings: sampleFindings(),
+    targetFiles: envelope.targetFiles,
+    skillsRoot: 'skills',
+    instructions: '',
+    traps: []
+  });
+
+  assert.match(
+    prompt,
+    /(test\/\*\*|tests\/\*\*|\*\.test\.\*|\*\.spec\.\*)/,
+    'AC1: fixer brief scope fence must state that test file additions (e.g. test/** or **/*.test.*) are permitted, so the fixer is not told regression tests are forbidden'
+  );
+});
+
+test('AC1: validateFixScope still rejects non-test files outside the fixer envelope', () => {
+  assert.ok(reviewEvaluator, 'review_evaluator module must exist');
+  assert.equal(typeof reviewEvaluator.validateFixScope, 'function', 'validateFixScope must be exported');
+
+  const result = reviewEvaluator.validateFixScope(
+    ['README.md', 'package.json', REGRESSION_TEST_FILES[0]],
+    FINDING_FILES
+  );
+
+  assert.equal(result.allowed, false, 'AC1: non-test files outside the target scope fence must still be rejected');
+  assert.deepEqual(
+    result.violations,
+    ['package.json'],
+    'AC1: only the non-test out-of-fence file may be reported as a violation; the regression test file must not be'
+  );
+});
+
+test('AC1: validateFixScope allows tests/ regression files matching configured test patterns', () => {
+  assert.ok(reviewEvaluator, 'review_evaluator module must exist');
+  assert.equal(typeof reviewEvaluator.validateFixScope, 'function', 'validateFixScope must be exported');
+
+  const result = reviewEvaluator.validateFixScope(
+    ['README.md', 'tests/review-fix-regression.test.cjs'],
+    FINDING_FILES
+  );
+
+  assert.equal(
+    result.allowed,
+    true,
+    `AC1: a tests/** regression file omitted from the envelope must be allowed by the configured test patterns (violations: ${(result.violations || []).join(', ')})`
+  );
+  assert.deepEqual(result.violations, []);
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
