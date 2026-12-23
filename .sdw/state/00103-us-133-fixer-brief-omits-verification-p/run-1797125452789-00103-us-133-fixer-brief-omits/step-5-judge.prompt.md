# Conformance judge — 00103-us-133-fixer-brief-omits-verification-p

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (1)
- AC1: The system shall deliver requirements for remote work item #133: Fixer brief omits verification.passed evidence schema required by fix-finish

## Code diff (2 file(s), 6308 byte(s))

### Touched files
- skills/sdw-run/scripts/review_evaluator.cjs
- tests/sdw_fixer_brief_evidence_schema.test.cjs

```diff
diff --git a/skills/sdw-run/scripts/review_evaluator.cjs b/skills/sdw-run/scripts/review_evaluator.cjs
index d5cc5c4..2c7c02c 100644
--- a/skills/sdw-run/scripts/review_evaluator.cjs
+++ b/skills/sdw-run/scripts/review_evaluator.cjs
@@ -557,7 +557,26 @@ function buildFixerPrompt(options = {}) {
   lines.push('## Instructions');
   lines.push('1. Surgically edit only the permitted target files to resolve the reported findings.');
   lines.push('2. Run verification checks to confirm fixes are correct and no regressions exist.');
-  lines.push('3. Write the evidence JSON with changed files, verification results, and remediation summary.');
+  lines.push('3. Write the evidence JSON in the exact schema below; `review fix-finish` refuses evidence unless "verification": { "passed": true, "commands": [...] } and the modifiedFiles and findingsFixed fields are present.');
+  lines.push('');
+  lines.push('## Evidence Schema (required by review fix-finish)');
+  lines.push('Write the evidence JSON with this exact shape (replace the example values; keep the field names and types):');
+  lines.push('```json');
+  const exampleFindingIds = findings.map(f => f.id).filter(Boolean);
+  const evidenceExample = {
+    modifiedFiles: targetFiles.length > 0 ? targetFiles : ['path/to/modified-file.js'],
+    findingsFixed: exampleFindingIds.length > 0 ? exampleFindingIds : ['CR-001'],
+    verification: {
+      passed: true,
+      commands: ['<exact verification command you ran>']
+    },
+    summary: '<one-sentence remediation summary>'
+  };
+  lines.push(JSON.stringify(evidenceExample, null, 2));
+  lines.push('```');
+  lines.push('- "modifiedFiles": list every file you modified (must stay inside the scope fence above).');
+  lines.push('- "findingsFixed": list the finding ids you fixed.');
+  lines.push('- "verification": { "passed": true, "commands": [...] } where passed must be exactly true and commands lists each verification command you ran; fix-finish refuses to commit otherwise (evidence.verification.passed must be true).');
 
   return lines.join('\n');
 }
diff --git a/tests/sdw_fixer_brief_evidence_schema.test.cjs b/tests/sdw_fixer_brief_evidence_schema.test.cjs
new file mode 100644
index 0000000..d33674a
--- /dev/null
+++ b/tests/sdw_fixer_brief_evidence_schema.test.cjs
@@ -0,0 +1,109 @@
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
+function buildFixerPrompt() {
+  assert.ok(reviewEvaluator, 'review_evaluator module must exist');
+  assert.equal(typeof reviewEvaluator.buildFixerPrompt, 'function', 'buildFixerPrompt must be exported');
+  return reviewEvaluator.buildFixerPrompt({
+    slug: '00103-us-133-fixer-brief-omits-verification-p',
+    runId: 'run-test-00103',
+    iteration: 1,
+    findings: [
+      {
+        id: 'CR-001',
+        defectClass: 'missing-verification-schema',
+        file: 'skills/sdw-run/scripts/review_evaluator.cjs',
+        line: 560,
+        evidence: 'Fixer brief omits the verification.passed evidence schema required by fix-finish.',
+        suggestedFix: null,
+        otherLocations: [],
+        severity: 'warning'
+      }
+    ],
+    targetFiles: ['skills/sdw-run/scripts/review_evaluator.cjs'],
+    skillsRoot: 'skills',
+    instructions: '',
+    traps: []
+  });
+}
+
+test('AC1: fixer brief embeds the verification.passed and commands[] schema required by fix-finish', () => {
+  const prompt = buildFixerPrompt();
+
+  assert.match(
+    prompt,
+    /"?verification"?\s*:\s*\{[\s\S]{0,500}?"?passed"?\s*:\s*true\b/,
+    'AC1: fixer brief must state verification: { passed: true, ... } exactly as fix-finish requires (evidence.verification.passed must be true)'
+  );
+  assert.match(
+    prompt,
+    /"?commands"?\s*:\s*\[/,
+    'AC1: fixer brief must state verification commands[] (a commands array), not only vague "verification results" prose'
+  );
+});
+
+test('AC1: fixer brief documents modifiedFiles and findingsFixed fields', () => {
+  const prompt = buildFixerPrompt();
+
+  assert.ok(
+    prompt.includes('modifiedFiles'),
+    'AC1: fixer brief must name the exact "modifiedFiles" field consumed by review fix-finish'
+  );
+  assert.ok(
+    prompt.includes('findingsFixed'),
+    'AC1: fixer brief must name the exact "findingsFixed" field of the fix-evidence schema'
+  );
+});
+
+test('AC1: embedded fix-evidence example satisfies the fix-finish gate shape', () => {
+  const prompt = buildFixerPrompt();
+
+  const jsonBlocks = [...prompt.matchAll(/```json\s*\n([\s\S]*?)```/g)].map((m) => m[1]);
+  const candidates = [];
+  for (const block of jsonBlocks) {
+    try {
+      const parsed = JSON.parse(block);
+      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)
+        && (parsed.verification !== undefined || parsed.modifiedFiles !== undefined)) {
+        candidates.push(parsed);
+      }
+    } catch (_) {
+      // Unparseable blocks fall through to the prose-schema assertion below.
+    }
+  }
+
+  if (candidates.length > 0) {
+    const example = candidates[0];
+    assert.ok(
+      example.verification && example.verification.passed === true,
+      'AC1: embedded example must set verification.passed to true, or fix-finish refuses to commit'
+    );
+    assert.ok(
+      Array.isArray(example.verification.commands),
+      'AC1: embedded example must provide verification.commands as an array'
+    );
+    assert.ok(
+      Array.isArray(example.modifiedFiles),
+      'AC1: embedded example must provide modifiedFiles as an array'
+    );
+    return;
+  }
+
+  // Prose schema (no parseable JSON example): the brief must still state the
+  // exact fields fix-finish consumes, with array notation for the list fields.
+  assert.match(prompt, /"?verification"?\s*:\s*\{[\s\S]{0,500}?"?passed"?\s*:\s*true\b/,
+    'AC1: brief prose schema must state verification passed: true');
+  assert.match(prompt, /"?commands"?\s*:\s*\[/,
+    'AC1: brief prose schema must state commands[] as an array');
+  assert.match(prompt, /"?modifiedFiles"?\s*:\s*\[/,
+    'AC1: brief prose schema must state modifiedFiles as an array');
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
