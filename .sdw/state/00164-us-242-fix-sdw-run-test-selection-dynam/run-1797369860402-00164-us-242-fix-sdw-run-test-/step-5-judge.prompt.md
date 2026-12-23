# Conformance judge — 00164-us-242-fix-sdw-run-test-selection-dynam

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (4)
- AC1: When a changed test file contains `require(` only inside string literals (including escaped-quote forms such as `require(\'fs\')`), the system shall select that test file with `mode: "affected"`, `fallbackReason: null`, and the file present in `selected`.
- AC2: When a fixture contains a genuine dynamic specifier in code (`require(variable)` or dynamic `import(variable)`), the system shall widen to the full suite with `fallbackReason: "shared-delta"`.
- AC3: While the existing affected-selection fixtures (direct, transitive, shared-delta, empty-selection, selection-too-broad, selector-error) are exercised, the system shall keep their recorded `fallbackReason` values.
- AC4: When the targeted 00152/00153 test files and the full `npm test` suite run on Node 22, the system shall report no test failures.

## Code diff (2 file(s), 15866 byte(s))

### Touched files
- skills/sdw-run/scripts/test_selection.cjs
- tests/sdw_refinement_gates.test.cjs

```diff
diff --git a/skills/sdw-run/scripts/test_selection.cjs b/skills/sdw-run/scripts/test_selection.cjs
index 9d15942..2bb99f9 100644
--- a/skills/sdw-run/scripts/test_selection.cjs
+++ b/skills/sdw-run/scripts/test_selection.cjs
@@ -238,10 +238,203 @@ function stemOf(file) {
     .replace(/\.[^.]+$/, '');
 }
 
+const REGEX_ALLOWED_KEYWORDS = new Set([
+  'return', 'typeof', 'instanceof', 'in', 'of', 'case', 'delete', 'void', 'new', 'yield', 'await', 'do', 'else'
+]);
+
+function stripStringsAndComments(content) {
+  const src = String(content);
+  let out = '';
+  let i = 0;
+  const stack = [{ template: false, interpolation: false, depth: 0, start: 0, outStart: 0 }];
+  const blank = (ch) => (ch === '\n' || ch === '\r' ? ch : ' ');
+  // Prev-token tracking decides regex literal vs division at a code '/'.
+  let lastSig = '';
+  let lastWord = '';
+  const noteSig = (ch) => {
+    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') return;
+    if (/[A-Za-z0-9_$]/.test(ch)) {
+      lastWord += ch;
+      lastSig = ch;
+    } else {
+      lastWord = '';
+      lastSig = ch;
+    }
+  };
+  const regexAllowed = () => {
+    if (!lastSig) return true;
+    if (/[A-Za-z0-9_$]/.test(lastSig)) return REGEX_ALLOWED_KEYWORDS.has(lastWord);
+    return '(,=:[!&|?{;+-*%^~<>/'.includes(lastSig);
+  };
+  const bailFrom = (startIdx, outStart) => out.slice(0, outStart) + src.slice(startIdx);
+
+  while (i < src.length) {
+    const frame = stack[stack.length - 1];
+    if (frame.template) {
+      const ch = src[i];
+      if (ch === '\\') {
+        if (i + 1 >= src.length) return bailFrom(frame.start, frame.outStart);
+        out += ` ${blank(src[i + 1])}`;
+        i += 2;
+      } else if (ch === '`') {
+        stack.pop();
+        out += '`';
+        i += 1;
+        noteSig('`');
+      } else if (ch === '$' && src[i + 1] === '{') {
+        out += '${';
+        i += 2;
+        stack.push({ template: false, interpolation: true, depth: 1, start: i, outStart: out.length });
+        lastSig = '{';
+        lastWord = '';
+      } else {
+        out += blank(ch);
+        i += 1;
+      }
+      continue;
+    }
+
+    const ch = src[i];
+    const next = src[i + 1];
+    if (ch === '/' && next === '/') {
+      out += '  ';
+      i += 2;
+      while (i < src.length && src[i] !== '\n' && src[i] !== '\r') {
+        out += ' ';
+        i += 1;
+      }
+    } else if (ch === '/' && next === '*') {
+      const startIdx = i;
+      const outStart = out.length;
+      out += '  ';
+      i += 2;
+      let closed = false;
+      while (i < src.length) {
+        if (src[i] === '*' && src[i + 1] === '/') {
+          out += '  ';
+          i += 2;
+          closed = true;
+          break;
+        }
+        out += blank(src[i]);
+        i += 1;
+      }
+      if (!closed) return bailFrom(startIdx, outStart);
+    } else if (ch === '/' && regexAllowed()) {
+      const startIdx = i;
+      const outStart = out.length;
+      out += ' ';
+      i += 1;
+      let inClass = false;
+      let closed = false;
+      let aborted = false;
+      while (i < src.length) {
+        const c = src[i];
+        if (c === '\\') {
+          if (i + 1 >= src.length) return bailFrom(startIdx, outStart);
+          out += '  ';
+          i += 2;
+        } else if (c === '\n' || c === '\r') {
+          aborted = true;
+          break;
+        } else if (c === '[') {
+          inClass = true;
+          out += ' ';
+          i += 1;
+        } else if (c === ']') {
+          inClass = false;
+          out += ' ';
+          i += 1;
+        } else if (c === '/' && !inClass) {
+          out += ' ';
+          i += 1;
+          closed = true;
+          break;
+        } else {
+          out += ' ';
+          i += 1;
+        }
+      }
+      if (aborted) {
+        out = out.slice(0, outStart);
+        out += '/';
+        i = startIdx + 1;
+        noteSig('/');
+      } else if (!closed) {
+        return bailFrom(startIdx, outStart);
+      } else {
+        while (i < src.length && /[a-z]/i.test(src[i])) {
+          out += ' ';
+          i += 1;
+        }
+        lastSig = ')';
+        lastWord = '';
+      }
+    } else if (ch === "'" || ch === '"') {
+      const quote = ch;
+      const startIdx = i;
+      const outStart = out.length;
+      out += quote;
+      i += 1;
+      let closed = false;
+      while (i < src.length) {
+        const c = src[i];
+        if (c === '\\') {
+          if (i + 1 >= src.length) return bailFrom(startIdx, outStart);
+          if (src[i + 1] === '\r' && src[i + 2] === '\n') {
+            out += ' \n';
+            i += 3;
+          } else {
+            out += ` ${blank(src[i + 1])}`;
+            i += 2;
+          }
+        } else if (c === quote) {
+          out += quote;
+          i += 1;
+          closed = true;
+          break;
+        } else if (c === '\n' || c === '\r' || c === '\u2028' || c === '\u2029') {
+          return bailFrom(startIdx, outStart);
+        } else {
+          out += ' ';
+          i += 1;
+        }
+      }
+      if (!closed) return bailFrom(startIdx, outStart);
+      noteSig(quote);
+    } else if (ch === '`') {
+      stack.push({ template: true, interpolation: false, depth: 0, start: i, outStart: out.length });
+      out += '`';
+      i += 1;
+    } else if (frame.interpolation && ch === '{') {
+      frame.depth += 1;
+      out += ch;
+      i += 1;
+      noteSig(ch);
+    } else if (frame.interpolation && ch === '}') {
+      frame.depth -= 1;
+      out += ch;
+      i += 1;
+      noteSig(ch);
+      if (frame.depth === 0) stack.pop();
+    } else {
+      out += ch;
+      i += 1;
+      noteSig(ch);
+    }
+  }
+  if (stack.length !== 1) {
+    const open = [...stack].reverse().find((f) => f.template);
+    if (open) return bailFrom(open.start, open.outStart);
+    return src;
+  }
+  return out;
+}
+
 function hasDynamicSpecifier(root, rel) {
   if (!SOURCE_EXTENSIONS.has(path.posix.extname(rel))) return false;
   try {
-    return DYNAMIC_RE.test(fs.readFileSync(path.join(root, rel), 'utf8'));
+    return DYNAMIC_RE.test(stripStringsAndComments(fs.readFileSync(path.join(root, rel), 'utf8')));
   } catch (e) {
     return false;
   }
diff --git a/tests/sdw_refinement_gates.test.cjs b/tests/sdw_refinement_gates.test.cjs
index 80c7b16..5153c2d 100644
--- a/tests/sdw_refinement_gates.test.cjs
+++ b/tests/sdw_refinement_gates.test.cjs
@@ -823,6 +823,191 @@ test('00152-AC2: selector never throws and returns exact fallbackReason selector
   }
 });
 
+// ---------------------------------------------------------------------------
+// 00164: dynamic-specifier signal must ignore require()/import() embedded in
+// string literals, template-literal text, and comments (issue #242). Genuine
+// dynamic specifiers in code still widen to full with shared-delta. The signal
+// is module-internal, so every assertion observes it through
+// selectAffectedTests; one test additionally pins the runVerificationGates
+// consumer named by the spec's invariant sweep.
+// ---------------------------------------------------------------------------
+
+function writeAffectedFixture(repoRoot, rel, body) {
+  const abs = path.join(repoRoot, rel);
+  fs.mkdirSync(path.dirname(abs), { recursive: true });
+  fs.writeFileSync(abs, body, 'utf8');
+}
+
+test('00164-AC1: changed test file with string-embedded require() selects itself (affected, null)', () => {
+  const selector = require('../skills/sdw-run/scripts/test_selection.cjs');
+  const repoRoot = setupAffectedRepo();
+  try {
+    // Only require( occurrences live inside a single-quoted string (escaped
+    // quotes) and comments. No genuine dynamic specifier exists in code.
+    const body = [
+      "'use strict';",
+      String.raw`const escaped = 'node -e "const fs = require(\'fs\'); console.log(fs)"';`,
+      "// require(someVariable) in a line comment is not a dynamic specifier",
+      "/* import(otherVariable) in a block comment is not a dynamic specifier */",
+      "module.exports = { escaped };",
+      ""
+    ].join("\n");
+    writeAffectedFixture(repoRoot, 'tests/embedded_require.test.cjs', body);
+
+    const r = selector.selectAffectedTests({ root: repoRoot, changed: ['tests/embedded_require.test.cjs'] });
+    assert.strictEqual(r.mode, 'affected', 'string-embedded require must not widen to full');
+    assert.strictEqual(r.fallbackReason, null, 'string-embedded require must have no fallback');
+    assert.ok(
+      r.selected.some(s => s.file === 'tests/embedded_require.test.cjs'),
+      'the changed test file must appear in selected'
+    );
+  } finally {
+    fs.rmSync(repoRoot, { recursive: true, force: true });
+  }
+});
+
+test('00164-AC1: runVerificationGates runs the affected command for a string-embedded require() test delta', () => {
+  const repoRoot = setupAffectedRepo();
+  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00164-gate-'));
+  try {
+    const fullMarker = path.join(scratch, 'full.marker');
+    const affectedMarker = path.join(scratch, 'affected.marker');
+    const recorder = writeAffectedRecorder(repoRoot, affectedMarker);
+    writeAffectedFixture(repoRoot, 'tests/gamma.test.cjs', [
+      "'use strict';",
+      String.raw`const escaped = 'node -e "const fs = require(\'fs\'); console.log(fs)"';`,
+      "module.exports = { escaped };",
+      ""
+    ].join("\n"));
+
+    const config = {
+      enableTestingFeatures: true,
+      runAllTests: true,
+      verification: {
+        testCommand: fullMarkerCommand(fullMarker),
+        testScope: 'affected',
+        affectedTestCommand: `node ${JSON.stringify(recorder)} {files}`
+      }
+    };
+    const res = sdwRun.runVerificationGates(repoRoot, config, { runAllTests: true });
+
+    assert.strictEqual(res.passed, true);
+    assert.strictEqual(res.gates.test.status, 'passed');
+    assert.strictEqual(res.gates.test.scope, 'affected');
+    assert.strictEqual(res.gates.test.fallbackReason, null, 'string-embedded require must not force a full-suite fallback');
+    assert.ok(fs.existsSync(affectedMarker), 'affected command must run');
+    assert.ok(fs.readFileSync(affectedMarker, 'utf8').includes('gamma.test.cjs'), 'changed test file must be selected');
+    assert.ok(!fs.existsSync(fullMarker), 'full suite must not run for a string-embedded require delta');
+  } finally {
+    fs.rmSync(repoRoot, { recursive: true, force: true });
+    fs.rmSync(scratch, { recursive: true, force: true });
+  }
+});
+
+test('00164-AC2: genuine require(variable) widens to full with exact fallbackReason shared-delta', () => {
+  const selector = require('../skills/sdw-run/scripts/test_selection.cjs');
+  const repoRoot = setupAffectedRepo();
+  try {
+    writeAffectedFixture(repoRoot, 'src/dynamic_require.cjs',
+      "const dep = process.env.DEP;\nmodule.exports = require(dep);\n");
+    const r = selector.selectAffectedTests({ root: repoRoot, changed: ['src/dynamic_require.cjs'] });
+    assert.strictEqual(r.mode, 'full');
+    assert.strictEqual(r.fallbackReason, 'shared-delta');
+  } finally {
+    fs.rmSync(repoRoot, { recursive: true, force: true });
+  }
+});
+
+test('00164-AC2: dynamic import(variable) widens to full with exact fallbackReason shared-delta', () => {
+  const selector = require('../skills/sdw-run/scripts/test_selection.cjs');
+  const repoRoot = setupAffectedRepo();
+  try {
+    writeAffectedFixture(repoRoot, 'src/dynamic_import.cjs',
+      "const spec = './gamma.cjs';\nPromise.resolve(import(spec));\n");
+    const r = selector.selectAffectedTests({ root: repoRoot, changed: ['src/dynamic_import.cjs'] });
+    assert.strictEqual(r.mode, 'full');
+    assert.strictEqual(r.fallbackReason, 'shared-delta');
+  } finally {
+    fs.rmSync(repoRoot, { recursive: true, force: true });
+  }
+});
+
+test('00164-AC2: string-embedded require plus a genuine dynamic require stays shared-delta', () => {
+  const selector = require('../skills/sdw-run/scripts/test_selection.cjs');
+  const repoRoot = setupAffectedRepo();
+  try {
+    const body = [
+      String.raw`const embedded = 'node -e "const fs = require(\'fs\')"';`,
+      "const realDep = process.env.DEP;",
+      "module.exports = { embedded, loaded: require(realDep) };",
+      ""
+    ].join("\n");
+    writeAffectedFixture(repoRoot, 'src/mixed_dynamic.cjs', body);
+    const r = selector.selectAffectedTests({ root: repoRoot, changed: ['src/mixed_dynamic.cjs'] });
+    assert.strictEqual(r.mode, 'full', 'the genuine dynamic specifier must win');
+    assert.strictEqual(r.fallbackReason, 'shared-delta');
+  } finally {
+    fs.rmSync(repoRoot, { recursive: true, force: true });
+  }
+});
+
+test('00164-AC2: template-literal interpolation keeps a genuine dynamic require detected', () => {
+  const selector = require('../skills/sdw-run/scripts/test_selection.cjs');
+  const repoRoot = setupAffectedRepo();
+  try {
+    // Literal text contains require(\'fs\'); the ${...} expression contains a
+    // real require(dep) that must survive stripping as code.
+    writeAffectedFixture(repoRoot, 'src/template_dynamic.cjs',
+      "const t = `literal require(\\'fs\\') ${require(dep)}`;\nmodule.exports = t;\n");
+    const r = selector.selectAffectedTests({ root: repoRoot, changed: ['src/template_dynamic.cjs'] });
+    assert.strictEqual(r.mode, 'full');
+    assert.strictEqual(r.fallbackReason, 'shared-delta');
+  } finally {
+    fs.rmSync(repoRoot, { recursive: true, force: true });
+  }
+});
+
+test('00164-AC2: unterminated string around require() stays fail-closed (shared-delta)', () => {
+  const selector = require('../skills/sdw-run/scripts/test_selection.cjs');
+  const repoRoot = setupAffectedRepo();
+  try {
+    writeAffectedFixture(repoRoot, 'src/unterminated.cjs',
+      "const s = 'unterminated require(\\'fs\\') here\nconst dep = process.env.DEP;\nmodule.exports = require(dep);\n");
+    const r = selector.selectAffectedTests({ root: repoRoot, changed: ['src/unterminated.cjs'] });
+    assert.strictEqual(r.mode, 'full', 'fail closed rather than narrowing incorrectly');
+    assert.strictEqual(r.fallbackReason, 'shared-delta');
+  } finally {
+    fs.rmSync(repoRoot, { recursive: true, force: true });
+  }
+});
+
+test('00164-AC3: existing affected-selection fixtures keep their exact fallbackReason values', () => {
+  const selector = require('../skills/sdw-run/scripts/test_selection.cjs');
+  const repoRoot = setupAffectedRepo();
+  try {
+    const direct = selector.selectAffectedTests({ root: repoRoot, changed: ['src/alpha.cjs'] });
+    assert.strictEqual(direct.mode, 'affected');
+    assert.strictEqual(direct.fallbackReason, null);
+    assert.ok(direct.selected.some(s => s.file.includes('beta.test.cjs')), 'transitive closure still present');
+
+    assert.strictEqual(selector.selectAffectedTests({ root: repoRoot, changed: ['package.json'] }).fallbackReason, 'shared-delta');
+    assert.strictEqual(selector.selectAffectedTests({ root: repoRoot, changed: ['src/lonely.cjs'] }).fallbackReason, 'empty-selection');
+    assert.strictEqual(
+      selector.selectAffectedTests({ root: repoRoot, changed: ['src/alpha.cjs', 'src/beta.cjs', 'src/gamma.cjs'] }).fallbackReason,
+      'selection-too-broad'
+    );
+
+    const plainDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00164-nogit-'));
+    try {
+      assert.strictEqual(selector.selectAffectedTests({ root: plainDir, changed: null }).fallbackReason, 'selector-error');
+    } finally {
+      fs.rmSync(plainDir, { recursive: true, force: true });
+    }
+  } finally {
+    fs.rmSync(repoRoot, { recursive: true, force: true });
+  }
+});
+
 // ---------------------------------------------------------------------------
 // 00152 affected-file test selection foundation (AC4: Step 8 exactly-once full)
 //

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
