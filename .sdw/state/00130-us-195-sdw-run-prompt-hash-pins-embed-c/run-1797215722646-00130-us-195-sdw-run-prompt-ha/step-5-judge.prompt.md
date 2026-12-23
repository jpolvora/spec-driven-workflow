# Conformance judge — 00130-us-195-sdw-run-prompt-hash-pins-embed-c

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (3)
- AC1: When prompt hash pins are computed in tests, the system shall normalize checkout-absolute paths, including the rendered finish-command script path, before hashing.
- AC2: When the same fixture renders from two different checkout roots, the system shall produce identical normalized hashes for implementation, judge, reviewer, and fixer prompts.
- AC3: The system shall audit existing prompt hash and golden pins for absolute-path embedding and shall normalize every pin found to the same convention.

## Code diff (2 file(s), 16736 byte(s))

### Touched files
- skills/sdw-run/scripts/implementation_runner.cjs
- tests/sdw_run_prompt_templates.test.cjs

```diff
diff --git a/skills/sdw-run/scripts/implementation_runner.cjs b/skills/sdw-run/scripts/implementation_runner.cjs
index 71ff812..a532325 100644
--- a/skills/sdw-run/scripts/implementation_runner.cjs
+++ b/skills/sdw-run/scripts/implementation_runner.cjs
@@ -12,6 +12,35 @@ function normalizePath(p) {
   return p.replace(/\\/g, '/');
 }
 
+/**
+ * Strips checkout-absolute `<checkoutRoot>/` prefixes from prompt text before
+ * hashing (Spec 00130), so prompt hash pins stay machine-independent.
+ * The checkout root defaults to this script's repository root; a caller may
+ * pass an explicit checkoutRoot (for example a simulated second checkout).
+ */
+function normalizePromptPaths(text, checkoutRoot) {
+  if (typeof text !== 'string') {
+    throw new Error('normalizePromptPaths: prompt text must be a string');
+  }
+  if (checkoutRoot !== undefined && typeof checkoutRoot !== 'string') {
+    throw new Error('normalizePromptPaths: checkoutRoot must be a string when provided');
+  }
+  const roots = new Set();
+  const addRoot = (value) => {
+    const normalized = typeof value === 'string'
+      ? normalizePath(value).replace(/\/+$/, '')
+      : '';
+    if (normalized) roots.add(normalized);
+  };
+  addRoot(checkoutRoot);
+  addRoot(path.resolve(__dirname, '../../..'));
+  let normalizedText = text;
+  for (const root of roots) {
+    normalizedText = normalizedText.split(`${root}/`).join('');
+  }
+  return normalizedText;
+}
+
 /**
  * Renders the dispatch prompt for a DAG task (Spec 028).
  *
@@ -702,6 +731,7 @@ function executeTaskCommand(options) {
 }
 
 module.exports = {
+  normalizePromptPaths,
   renderTaskPrompt,
   collectModifiedPaths,
   captureDispatchBaseline,
diff --git a/tests/sdw_run_prompt_templates.test.cjs b/tests/sdw_run_prompt_templates.test.cjs
index 5a3bdf7..8da1660 100644
--- a/tests/sdw_run_prompt_templates.test.cjs
+++ b/tests/sdw_run_prompt_templates.test.cjs
@@ -4,6 +4,12 @@
 // skills/sdw-run/templates/ and render byte-identical to the pre-refactor
 // inline builders. Hash pins below were computed from the pre-refactor
 // golden captures; changing a prompt text deliberately must update them.
+//
+// Spec 00130 (US-195): every prompt hash pin below hashes text passed
+// through implementation_runner.normalizePromptPaths first — the shared
+// convention that strips the checkout-root prefix (the rendered
+// finish-command script path and absolute skillsRoot alike) so the pins
+// stay byte-exact on any checkout root, including CI.
 
 const test = require('node:test');
 const assert = require('node:assert/strict');
@@ -27,35 +33,41 @@ const ACS = [
   { id: 'AC3', text: 'The system shall not regress the third thing.' }
 ];
 
+// Shared fixture: the golden implementation prompt of spec 00127. Extracted
+// so the 00130 normalization tests hash the exact same bytes.
+function renderGoldenImplementationPrompt(base) {
+  const root = path.join(base, 'golden-root');
+  fs.mkdirSync(path.join(root, 'lib'), { recursive: true });
+  fs.writeFileSync(path.join(root, 'lib', 'a.cjs'), "'use strict';\n");
+  const rendered = implementationRunner.renderTaskPrompt({
+    targetRoot: root,
+    stateDir: path.join(base, 'golden-state', 'impl-testing-on'),
+    specSlug: '00127-golden',
+    runId: 'run-golden-impl-testing-on',
+    specPath: '.sdw/specs/00127-golden.md',
+    enableTestingFeatures: true,
+    task: {
+      id: 'task-1-impl', role: 'implementation', title: 'Implement the thing',
+      description: 'Build the thing described by assigned criteria.',
+      coveredAcs: ['AC1', 'AC2'], dependencies: ['task-1-test'],
+      targetFiles: ['lib/a.cjs'], contextPrompt: 'Architectural guidance: keep the loader deterministic.'
+    },
+    specAcs: ACS,
+    taskStates: { 'task-1-test': { status: 'completed', filesChanged: ['tests/a.test.cjs'], summary: 'Tests authored for AC1 and AC2.' } }
+  });
+  return fs.readFileSync(rendered.promptFileAbs, 'utf8');
+}
+
 test('AC3: implementation prompt hash matches the pre-refactor golden', () => {
   const base = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-golden-'));
   try {
-    const root = path.join(base, 'golden-root');
-    fs.mkdirSync(path.join(root, 'lib'), { recursive: true });
-    fs.writeFileSync(path.join(root, 'lib', 'a.cjs'), "'use strict';\n");
-    const rendered = implementationRunner.renderTaskPrompt({
-      targetRoot: root,
-      stateDir: path.join(base, 'golden-state', 'impl-testing-on'),
-      specSlug: '00127-golden',
-      runId: 'run-golden-impl-testing-on',
-      specPath: '.sdw/specs/00127-golden.md',
-      enableTestingFeatures: true,
-      task: {
-        id: 'task-1-impl', role: 'implementation', title: 'Implement the thing',
-        description: 'Build the thing described by assigned criteria.',
-        coveredAcs: ['AC1', 'AC2'], dependencies: ['task-1-test'],
-        targetFiles: ['lib/a.cjs'], contextPrompt: 'Architectural guidance: keep the loader deterministic.'
-      },
-      specAcs: ACS,
-      taskStates: { 'task-1-test': { status: 'completed', filesChanged: ['tests/a.test.cjs'], summary: 'Tests authored for AC1 and AC2.' } }
-    });
-    const prompt = fs.readFileSync(rendered.promptFileAbs, 'utf8');
     // The finish command embeds the checkout-absolute sdw_run.cjs path,
-    // which differs per machine (CI checkout path != local path); normalize
-    // it before hashing so the pin stays byte-exact everywhere else.
-    const scriptAbs = path.join(__dirname, '..', 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs').replace(/\\/g, '/');
-    const normalized = prompt.split(scriptAbs).join('skills/sdw-run/scripts/sdw_run.cjs');
-    assert.equal(sha256(normalized), '2d10e0f4d1dcd1c48dc37a05af5903118f3187732f49ee20d1b4fb1de104a198');
+    // which differs per machine (CI checkout path != local path);
+    // normalizePromptPaths strips the checkout root before hashing so the
+    // pin stays byte-exact everywhere else. The pin assertion inlines the
+    // normalization call so the AC3 audit below can verify it syntactically.
+    const raw = renderGoldenImplementationPrompt(base);
+    assert.equal(sha256(implementationRunner.normalizePromptPaths(raw)), '2d10e0f4d1dcd1c48dc37a05af5903118f3187732f49ee20d1b4fb1de104a198');
   } finally {
     fs.rmSync(base, { recursive: true, force: true });
   }
@@ -66,7 +78,7 @@ test('AC3: supplementary judge prompt hash matches the pre-refactor golden', ()
     slug: '00127-golden', label: 'supp-a', acs: [ACS[0]], criticity: 'strict', skillsRoot: 'skills',
     diff: { text: 'diff --git a/lib/a.cjs b/lib/a.cjs\n+const x = 1;\n... [diff truncated at 120000 bytes]', bytes: 120000, truncated: true, files: ['lib/a.cjs'] }
   });
-  assert.equal(sha256(result.prompt), '06ec81b79fb7245f4d05b3c997626abe3937b8ea72f05c277d613a713b8e7ec1');
+  assert.equal(sha256(implementationRunner.normalizePromptPaths(result.prompt)), '06ec81b79fb7245f4d05b3c997626abe3937b8ea72f05c277d613a713b8e7ec1');
 });
 
 test('AC3: reviewer prompt hash matches the pre-refactor golden', () => {
@@ -78,7 +90,7 @@ test('AC3: reviewer prompt hash matches the pre-refactor golden', () => {
     touchedFiles: ['lib/a.cjs'],
     acs: [{ id: 'AC1', text: 'The system shall do the first thing.' }]
   });
-  assert.equal(sha256(prompt), '0982acd354dd59ef9fe2079d79bca23e824ab0e5cecdd17dd2899538adc1c3ff');
+  assert.equal(sha256(implementationRunner.normalizePromptPaths(prompt)), '0982acd354dd59ef9fe2079d79bca23e824ab0e5cecdd17dd2899538adc1c3ff');
 });
 
 test('AC3: fixer prompt hash matches the pre-refactor golden', () => {
@@ -93,7 +105,7 @@ test('AC3: fixer prompt hash matches the pre-refactor golden', () => {
     }],
     targetFiles: ['lib/a.cjs', 'lib/b.cjs']
   });
-  assert.equal(sha256(prompt), '23325273a422bc5dbe8c47b2df58cfc77ac35b7e81f0a7bed4c605453ea1d40b');
+  assert.equal(sha256(implementationRunner.normalizePromptPaths(prompt)), '23325273a422bc5dbe8c47b2df58cfc77ac35b7e81f0a7bed4c605453ea1d40b');
 });
 
 test('AC1: template inventory present under skills/sdw-run/templates/', () => {
@@ -137,3 +149,157 @@ test('AC5: split-judge protocol moved behind a stub link', () => {
   assert.ok(splitRef.includes('Coverage-by-provenance guard'));
   assert.ok(splitRef.includes('Merged-field carry-through'));
 });
+
+// ---------------------------------------------------------------------------
+// Spec 00130 (US-195): prompt hash pins embed checkout-absolute paths and
+// fail on other machines. The shared convention under test is
+// implementation_runner.normalizePromptPaths(text, checkoutRoot?), which
+// strips the checkout-root prefix so pinned hashes are machine-independent.
+// ---------------------------------------------------------------------------
+
+test('00130 AC1: the finish-command script path is normalized out of the prompt before hashing', () => {
+  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-norm-'));
+  try {
+    const raw = renderGoldenImplementationPrompt(base);
+    const scriptAbs = path.join(__dirname, '..', 'skills', 'sdw-run', 'scripts', 'sdw_run.cjs').replace(/\\/g, '/');
+    const normalized = implementationRunner.normalizePromptPaths(raw);
+    assert.ok(
+      !normalized.includes(scriptAbs),
+      `checkout-absolute finish-command script path must be gone before hashing, found ${scriptAbs}`
+    );
+    assert.ok(
+      normalized.includes('node "skills/sdw-run/scripts/sdw_run.cjs" task finish --run-id run-golden-impl-testing-on --task task-1-impl'),
+      'exact fallback: the finish command names the project-relative script path'
+    );
+    assert.equal(
+      sha256(implementationRunner.normalizePromptPaths(raw)),
+      '2d10e0f4d1dcd1c48dc37a05af5903118f3187732f49ee20d1b4fb1de104a198',
+      'the golden pin is computed over the normalized prompt, not the raw checkout-bound bytes'
+    );
+  } finally {
+    fs.rmSync(base, { recursive: true, force: true });
+  }
+});
+
+test('00130 AC2: the same fixture from two checkout roots hashes identically for implementation, judge, reviewer, and fixer prompts', () => {
+  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-two-checkouts-'));
+  try {
+    const realRoot = path.resolve(__dirname, '..');
+    const checkouts = [path.join(base, 'checkout-a'), path.join(base, 'checkout-b')];
+    const raws = { implementation: [], judge: [], reviewer: [], fixer: [] };
+    const normalizedHashes = { implementation: [], judge: [], reviewer: [], fixer: [] };
+    for (const checkout of checkouts) {
+      // The same fixture rendered as if the checkout lived at `checkout`.
+      fs.mkdirSync(path.join(checkout, 'lib'), { recursive: true });
+      fs.writeFileSync(path.join(checkout, 'lib', 'a.cjs'), "'use strict';\n");
+      const rendered = implementationRunner.renderTaskPrompt({
+        targetRoot: checkout,
+        stateDir: path.join(checkout, '.sdw', 'state', 'impl-testing-on'),
+        specSlug: '00130-checkouts',
+        runId: 'run-checkout-parity',
+        specPath: '.sdw/specs/00130-checkouts.md',
+        enableTestingFeatures: true,
+        task: {
+          id: 'task-1-impl', role: 'implementation', title: 'Implement the thing',
+          description: 'Build the thing described by assigned criteria.',
+          coveredAcs: ['AC1'], targetFiles: ['lib/a.cjs']
+        },
+        specAcs: ACS,
+        taskStates: {}
+      });
+      // The rendered finish-command script path comes from the checkout that
+      // ran the renderer; re-root its single embedded occurrence (verified:
+      // exactly one) to model the same fixture rendered from `checkout`.
+      raws.implementation.push(
+        fs.readFileSync(rendered.promptFileAbs, 'utf8').split(realRoot).join(checkout));
+      raws.judge.push(scoreEvaluator.buildSupplementaryJudgePrompt({
+        slug: '00130-checkouts', label: 'supp-a', acs: [ACS[0]], criticity: 'strict',
+        skillsRoot: path.join(checkout, 'skills'),
+        diff: { text: 'diff --git a/lib/a.cjs b/lib/a.cjs\n+const x = 1;', bytes: 38, truncated: false, files: ['lib/a.cjs'] }
+      }).prompt);
+      raws.reviewer.push(reviewEvaluator.buildReviewerPrompt({
+        slug: '00130-checkouts', runId: 'run-checkout-parity', iteration: 1,
+        skillsRoot: path.join(checkout, 'skills'),
+        instructions: '# Project Instructions\n- Enforce strict YAGNI\n',
+        traps: [{ slug: 'avoid-regex', scenario: 'Parsing JSON with regex', recommendation: 'Use JSON.parse' }],
+        diff: { text: '+ const x = 1;', files: ['lib/a.cjs'], bytes: 15 },
+        touchedFiles: ['lib/a.cjs'],
+        acs: [ACS[0]]
+      }));
+      raws.fixer.push(reviewEvaluator.buildFixerPrompt({
+        slug: '00130-checkouts', runId: 'run-checkout-parity', iteration: 1,
+        skillsRoot: path.join(checkout, 'skills'),
+        instructions: '# Project Instructions\n- Enforce strict YAGNI\n',
+        traps: [{ slug: 'avoid-regex', scenario: 'Parsing JSON with regex', rule: 'Use JSON.parse' }],
+        findings: [{
+          id: 'CR-001', defectClass: 'missing-check', file: 'lib/a.cjs', line: 10,
+          evidence: 'Guard missing on empty input.', suggestedFix: '- old\n+ new',
+          otherLocations: [], severity: 'warning'
+        }],
+        targetFiles: ['lib/a.cjs']
+      }));
+      for (const kind of Object.keys(raws)) {
+        const last = raws[kind][raws[kind].length - 1];
+        const normalized = implementationRunner.normalizePromptPaths(last, checkout);
+        assert.ok(
+          !normalized.includes(checkout),
+          `${kind}: no checkout-absolute path may survive normalization (checkout ${checkout})`
+        );
+        normalizedHashes[kind].push(sha256(normalized));
+      }
+    }
+    // The judge/reviewer/fixer producers embed the absolute skillsRoot, so
+    // their raw prompts genuinely differ per checkout before normalization.
+    // The implementation prompt is re-rooted above to model its finish path.
+    assert.notEqual(raws.judge[0], raws.judge[1],
+      'setup: judge prompt embeds the checkout-specific skillsRoot before normalization');
+    assert.notEqual(raws.reviewer[0], raws.reviewer[1],
+      'setup: reviewer prompt embeds the checkout-specific skillsRoot before normalization');
+    assert.notEqual(raws.fixer[0], raws.fixer[1],
+      'setup: fixer prompt embeds the checkout-specific skillsRoot before normalization');
+    for (const kind of ['implementation', 'judge', 'reviewer', 'fixer']) {
+      assert.equal(
+        normalizedHashes[kind][0],
+        normalizedHashes[kind][1],
+        `${kind}: normalized hash must be identical across checkout roots`
+      );
+    }
+  } finally {
+    fs.rmSync(base, { recursive: true, force: true });
+  }
+});
+
+test('00130 AC3: audit every prompt hash pin in the suite and pin it to the shared normalization convention', () => {
+  const files = fs.readdirSync(__dirname).filter((name) => name.endsWith('.test.cjs')).sort();
+  const promptProducers = [
+    'renderTaskPrompt', 'buildSupplementaryJudgePrompt',
+    'buildReviewerPrompt', 'buildFixerPrompt'
+  ];
+  const pinPattern = /assert\.(?:equal|strictEqual|deepStrictEqual)\(\s*sha256\((.*?)\)\s*,\s*'([0-9a-f]{64})'\s*\)/g;
+  const violations = [];
+  let auditedPins = 0;
+  for (const file of files) {
+    const source = fs.readFileSync(path.join(__dirname, file), 'utf8');
+    if (!promptProducers.some((name) => source.includes(name))) continue;
+    for (const match of source.matchAll(pinPattern)) {
+      auditedPins += 1;
+      if (!match[1].includes('normalizePromptPaths(')) {
+        violations.push(`${file}: sha256(${match[1].trim()}) hashes a pre-image that was never normalized`);
+      }
+    }
+  }
+  assert.ok(auditedPins >= 4, `expected at least the four known prompt pins, audited ${auditedPins}`);
+  assert.deepEqual(violations, [],
+    'every prompt hash pin must hash through implementation_runner.normalizePromptPaths');
+});
+
+test('00130 input-rejection: normalizePromptPaths rejects malformed input with descriptive errors', () => {
+  const normalize = implementationRunner.normalizePromptPaths;
+  assert.equal(typeof normalize, 'function',
+    'implementation_runner must export the shared prompt normalizer');
+  assert.throws(() => normalize(), /string/i, 'missing prompt text is rejected with a descriptive error');
+  assert.throws(() => normalize(null), /string/i, 'non-string prompt text is rejected with a descriptive error');
+  assert.throws(() => normalize(123), /string/i, 'numeric prompt text is rejected with a descriptive error');
+  assert.throws(() => normalize('prompt text', 42), /checkout/i,
+    'a non-string checkoutRoot option is rejected with a descriptive error');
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
