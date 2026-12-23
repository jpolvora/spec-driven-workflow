## Role Brief: conformance_judge

- **Mission:** Judge delivered changes strictly against the supplied requirements and evidence.
- **Expertise:** Mapping outcomes to observable behavior, detecting gaps, and weighing overall quality.
- **Decisions:** Verify each requirement independently; when the Step 4 gate record is reusable on the identical tree, rely on that pass and limit any tests to affected or targeted suites, otherwise run the required tests yourself.
- **Non-goals:** Does not modify code, re-run implementation, duplicate the verification Step 4 already recorded for the identical tree, or treat a missing, stale, or mismatched gate record as a pass.
- **Done when:** Every requirement has a verdict with concrete evidence and a consistent aggregate score.

## Dispatch Identity
- Provider: opencode-go
- Model: opencode-go/subq-savant-1.4-free
- Effective effort: high
- Harness: opencode

# Conformance judge — 00186-us-293-fix-sdw-run-turbo-target-file-re

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (4)
- AC1: When a turbo specification declares files in its Exact files and symbols list, the system shall include every declared file in the synthetic task `targetFiles` write set.
- AC2: When turbo evidence changes only files inside the corrected write set, the system shall accept the task finish without any host correction of run state.
- AC3: When a turbo specification declares no Exact files, the system shall resolve target files exactly as it does today.
- AC4: When batch preflight counts declared targets for a specification, the system shall report the same count Step 3 records for the turbo guardrail.

## Code diff (4 file(s), 17299 byte(s))

### Touched files
- .sdw/config.json
- skills/sdw-run/scripts/dag_planner.cjs
- tests/sdw_run_runtime.test.cjs
- tests/sdw_run_turbo.test.cjs

```diff
diff --git a/.sdw/config.json b/.sdw/config.json
index 420f6bb..6e3dc89 100644
--- a/.sdw/config.json
+++ b/.sdw/config.json
@@ -164,7 +164,7 @@
     }
   },
   "harness": {
-    "adapter": "auto",
+    "adapter": "opencode",
     "subagent": {
       "defaultModel": "flash",
       "defaultEffort": "low"
diff --git a/skills/sdw-run/scripts/dag_planner.cjs b/skills/sdw-run/scripts/dag_planner.cjs
index 2ccfef9..054615f 100644
--- a/skills/sdw-run/scripts/dag_planner.cjs
+++ b/skills/sdw-run/scripts/dag_planner.cjs
@@ -429,9 +429,13 @@ function normalizeExactFilePath(raw) {
 
 /**
  * Extracts the specification's declared Exact files in declaration order.
- * Reads every `Exact files and symbols:` line, strips parenthetical symbol
- * hints, and normalizes paths (forward slashes, no leading `./`). A
- * specification without the line declares no Exact files.
+ * Reads both declaration formats: an inline `Exact files and symbols:` line,
+ * and an `### Exact files and symbols` heading whose following paragraph names
+ * the files in backticks (the canonical format imported specifications use).
+ * Parenthetical symbol hints are stripped and paths are normalized (forward
+ * slashes, no leading `./`). A specification with neither form declares none.
+ * A heading section stops at the next heading, so Validation commands and
+ * other sections never seed the set.
  */
 function extractExactFiles(specContent) {
   const text = String(specContent || '');
@@ -443,15 +447,30 @@ function extractExactFiles(specContent) {
     seen.add(normalized);
     files.push(normalized);
   };
-  for (const match of text.matchAll(/^[ \t]*(?:[-*]\s*)?Exact files and symbols:[ \t]*([^\r\n]*)$/gmi)) {
-    const segment = match[1].replace(/\([^)]*\)/g, ' ');
-    const withoutBackticks = segment.replace(/`([^`\n]+)`/g, (full, token) => {
-      add(token);
+  const addFromSegment = (segment, fileLikeOnly) => {
+    const stripped = String(segment || '').replace(/\([^)]*\)/g, ' ');
+    const withoutBackticks = stripped.replace(/`([^`\n]+)`/g, (full, token) => {
+      // A heading paragraph also names symbols ("— `DEFAULT_SCHEMA.retro`"),
+      // so only backticked spans that look like project paths are files there.
+      // The inline line keeps its original, more permissive handling.
+      if (!fileLikeOnly || specGrilling.looksLikeProjectPath(token)) add(token);
       return ' ';
     });
     for (const bare of withoutBackticks.matchAll(/(?:^|[\s,;:])((?:\.{0,2}\/)?(?:[A-Za-z0-9_.-]+\/)+[A-Za-z0-9_.-]+\.[A-Za-z0-9]+)(?=$|[\s,;:.])/g)) {
       add(bare[1]);
     }
+  };
+  for (const match of text.matchAll(/^[ \t]*(?:[-*]\s*)?Exact files and symbols:[ \t]*([^\r\n]*)$/gmi)) {
+    addFromSegment(match[1]);
+  }
+  const lines = text.split(/\r?\n/);
+  for (let i = 0; i < lines.length; i += 1) {
+    const heading = lines[i].match(/^\s{0,3}#{1,6}\s+(.+?)\s*$/);
+    if (!heading || !/^exact files and symbols\b/i.test(heading[1].trim())) continue;
+    for (let j = i + 1; j < lines.length; j += 1) {
+      if (/^\s{0,3}#{1,6}\s+/.test(lines[j])) break;
+      if (lines[j].trim()) addFromSegment(lines[j], true);
+    }
   }
   return files;
 }
diff --git a/tests/sdw_run_runtime.test.cjs b/tests/sdw_run_runtime.test.cjs
index fef1678..ea92b16 100644
--- a/tests/sdw_run_runtime.test.cjs
+++ b/tests/sdw_run_runtime.test.cjs
@@ -122,3 +122,116 @@ test('00184 AC4: an unavailable newest model falls back to the current session m
     fs.rmSync(root, { recursive: true, force: true });
   }
 });
+
+// ---------------------------------------------------------------------------
+// 00186 AC1/AC4: the shared declared-target resolver is the single count used
+// by turbo Step 3 and batch preflight. TDD-red: a canonical
+// `### Exact files and symbols` heading plus paragraph is invisible to
+// extractExactFiles, so both consumers undercount the declared files.
+// ---------------------------------------------------------------------------
+
+const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
+const stateManager = require('../skills/sdw-run/scripts/state_manager.cjs');
+const batchQueue = require('../skills/sdw-batch/scripts/batch_queue.cjs');
+const { execSync } = require('child_process');
+
+const CANONICAL_BATCH_FILES = [
+  'src/app.cjs',
+  'src/helper.cjs',
+  'skills/sdw-run/scripts/dag_planner.cjs',
+  'tests/turbo_exact.test.cjs',
+  'docs/index.html'
+];
+
+function canonicalBatchSpec(slug) {
+  return [
+    '---',
+    `slug: ${slug}`,
+    '---',
+    `# ${slug}`,
+    '',
+    'Canonical Exact-files fixture for batch and Step 3 agreement.',
+    '',
+    '## Implementation Plan',
+    '',
+    '### Acceptance Criteria',
+    '- AC1: The system shall resolve the greeting in `src/app.cjs`.',
+    '- AC2: The system shall format the greeting.',
+    '- AC3: The system shall preserve the turbo disclosure.',
+    '',
+    '### Exact files and symbols',
+    '',
+    '`src/app.cjs` (`resolveGreeting`), `src/helper.cjs` (`formatGreeting`), '
+      + '`skills/sdw-run/scripts/dag_planner.cjs` (`resolveDeclaredTargetFiles`), '
+      + '`tests/turbo_exact.test.cjs`, `docs/index.html`.',
+    '',
+    '### Validation commands',
+    '',
+    '- `node --test tests/turbo_exact.test.cjs`',
+    ''
+  ].join('\n');
+}
+
+test('00186 AC1 resolver: a canonical Exact-files heading yields every declared file', () => {
+  const content = canonicalBatchSpec('00186-resolver');
+  assert.deepEqual(
+    dagPlanner.extractExactFiles(content),
+    CANONICAL_BATCH_FILES,
+    'the canonical heading and paragraph declare all five files'
+  );
+  assert.deepEqual(
+    dagPlanner.resolveDeclaredTargetFiles(content, { targetRoot: process.cwd() }),
+    CANONICAL_BATCH_FILES,
+    'the shared resolver deduplicates the AC-prose path and returns the declared set'
+  );
+});
+
+test('00186 AC4: batch preflight and Step 3 both report the canonical Exact-files count', () => {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-00186-batch-'));
+  try {
+    const specDir = path.join(root, '.sdw', 'specs');
+    fs.mkdirSync(specDir, { recursive: true });
+    for (const file of CANONICAL_BATCH_FILES) {
+      const absolute = path.join(root, file);
+      fs.mkdirSync(path.dirname(absolute), { recursive: true });
+      fs.writeFileSync(absolute, `// fixture ${file}\n`, 'utf8');
+    }
+    const spec = path.join(specDir, '00186-batch-agree.md');
+    fs.writeFileSync(spec, canonicalBatchSpec('00186-batch-agree'), 'utf8');
+    fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({ turboBatch: 'auto' }, null, 2), 'utf8');
+    execSync('git init -q', { cwd: root, stdio: 'ignore' });
+    execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
+    execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
+    execSync('git add -A', { cwd: root, stdio: 'ignore' });
+    execSync('git commit -qm "baseline"', { cwd: root, stdio: 'ignore' });
+
+    const code = batchQueue.runBatch([spec], { root, noSync: true });
+    assert.equal(code, 4, 'a 3-AC, 5-file item is turbo-eligible and pauses at dispatch');
+
+    const manifest = batchQueue.loadManifest(batchQueue.loadConfig(root));
+    const item = manifest.queue[0];
+    assert.equal(item.modeDecision.mode, 'turbo', 'batch preflight selects turbo');
+    assert.equal(
+      item.modeDecision.targetFileCount,
+      CANONICAL_BATCH_FILES.length,
+      'batch preflight counts every declared Exact file'
+    );
+
+    const state = stateManager.findLatestRunState(root);
+    const output = state.steps[3].output;
+    assert.equal(state.mode, 'turbo', 'the delegated run stays in turbo mode');
+    assert.equal(output.targetFileCount, CANONICAL_BATCH_FILES.length, 'Step 3 counts the same declared set');
+    assert.deepEqual(
+      [...(output.targetFiles || [])].sort(),
+      [...CANONICAL_BATCH_FILES].sort(),
+      'the declared target set is recorded at Step 3'
+    );
+    assert.equal(
+      output.targetFileCount,
+      item.modeDecision.targetFileCount,
+      'the batch preflight count equals the Step 3 guardrail count'
+    );
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
diff --git a/tests/sdw_run_turbo.test.cjs b/tests/sdw_run_turbo.test.cjs
index 1e9e711..d36d461 100644
--- a/tests/sdw_run_turbo.test.cjs
+++ b/tests/sdw_run_turbo.test.cjs
@@ -1482,3 +1482,215 @@ test('00183 AC3: a turbo spec naming no test file dispatches and finishes as tod
     fs.rmSync(root, { recursive: true, force: true });
   }
 });
+
+// ---------------------------------------------------------------------------
+// 00186 AC1-AC3: turbo declared-target resolution must count the canonical
+// Exact-files declaration (an `### Exact files and symbols` heading followed
+// by a backticked paragraph), not just the one AC-prose backtick path.
+// TDD-red: dagPlanner.extractExactFiles only matches an inline
+// "Exact files and symbols:" line, so every declared file below except the
+// AC-prose path is missing from the synthetic task write set and task finish
+// rejects the specification's own work.
+// ---------------------------------------------------------------------------
+
+const CANONICAL_EXACT_FILES = [
+  'src/app.cjs',
+  'src/helper.cjs',
+  'skills/sdw-run/scripts/dag_planner.cjs',
+  'tests/turbo_exact.test.cjs',
+  'docs/index.html'
+];
+
+function canonicalExactFilesSpec() {
+  return [
+    '---',
+    'slug: turbo-demo',
+    '---',
+    '# turbo-demo',
+    '',
+    'Turbo target-file resolution fixture.',
+    '',
+    '## Implementation Plan',
+    '',
+    '### Acceptance Criteria',
+    '- AC1: The system shall resolve the greeting in `src/app.cjs`.',
+    '- AC2: The system shall format the greeting.',
+    '- AC3: The system shall preserve the turbo disclosure.',
+    '',
+    '### Exact files and symbols',
+    '',
+    '`src/app.cjs` (`resolveGreeting`), `src/helper.cjs` (`formatGreeting`), '
+      + '`skills/sdw-run/scripts/dag_planner.cjs` (`resolveDeclaredTargetFiles`), '
+      + '`tests/turbo_exact.test.cjs`, `docs/index.html`.',
+    '',
+    '### Validation commands',
+    '',
+    '- `node --test tests/turbo_exact.test.cjs`',
+    ''
+  ].join('\n');
+}
+
+function writeCanonicalExactFiles(root) {
+  for (const file of CANONICAL_EXACT_FILES) {
+    const absolute = path.join(root, file);
+    fs.mkdirSync(path.dirname(absolute), { recursive: true });
+    fs.writeFileSync(absolute, `// fixture ${file}\n`, 'utf8');
+  }
+}
+
+function dispatchCanonicalTurbo(root) {
+  return captureLogs(() => sdwRun.cmdRun({
+    root,
+    specPath: '.sdw/specs/turbo-demo.md',
+    turbo: true,
+    segregateTests: false
+  }));
+}
+
+function canonicalEvidence(overrides = {}) {
+  return {
+    taskId: 'task-turbo',
+    status: 'success',
+    acIds: ['AC1', 'AC2', 'AC3'],
+    filesChanged: [...CANONICAL_EXACT_FILES],
+    tests: [],
+    summary: 'turbo implementation of every declared Exact file',
+    acEvidence: { AC1: 'src/app.cjs', AC2: 'src/app.cjs::work', AC3: 'src/app.cjs:2' },
+    ...overrides
+  };
+}
+
+test('00186 AC1: canonical Exact-files declarations enter the turbo synthetic task targetFiles write set', () => {
+  const root = setupRepo(canonicalExactFilesSpec());
+  try {
+    writeCanonicalExactFiles(root);
+    const { result } = dispatchCanonicalTurbo(root);
+    assert.equal(result, 4, 'five declared targets fit the guardrail and dispatch');
+    const state = stateManager.findLatestRunState(root);
+    const task = state.dagTasks[0];
+    assert.deepEqual(
+      [...(task.targetFiles || [])].sort(),
+      [...CANONICAL_EXACT_FILES].sort(),
+      'the synthetic task write set is the declared Exact-files set, not only the AC-prose path'
+    );
+    assert.equal(state.steps[3].output.targetFileCount, CANONICAL_EXACT_FILES.length);
+    const prompt = fs.readFileSync(path.resolve(root, state.steps[4].tasks['task-turbo'].promptPath), 'utf8');
+    for (const file of CANONICAL_EXACT_FILES) {
+      assert.ok(prompt.includes(`- \`${file}\``), `the prompt Target Files section lists ${file}`);
+    }
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00186 AC2: turbo finish accepts evidence changing only the corrected declared write set', () => {
+  const root = setupRepo(canonicalExactFilesSpec());
+  try {
+    writeCanonicalExactFiles(root);
+    const { result } = dispatchCanonicalTurbo(root);
+    assert.equal(result, 4);
+    const runId = stateManager.findLatestRunState(root).runId;
+    for (const file of CANONICAL_EXACT_FILES) {
+      fs.appendFileSync(path.join(root, file), '// turbo work\n');
+    }
+    const accepted = captureLogs(() => sdwRun.cmdTaskFinish({
+      root,
+      runId,
+      taskId: 'task-turbo',
+      evidencePath: writeEvidence(root, runId, canonicalEvidence())
+    }));
+    assert.equal(
+      accepted.result,
+      0,
+      `the declared files are the write set, so no host correction is needed: ${accepted.logs.join('\n')}`
+    );
+    const done = stateManager.loadRunState(root, runId);
+    const finished = done.steps[4].tasks['task-turbo'];
+    assert.equal(finished.status, 'completed');
+    assert.ok(finished.checkpointTag, 'checkpoint saved like an uncorrected turbo finish');
+    assert.ok(
+      !Object.prototype.hasOwnProperty.call(finished, 'writeSetViolations'),
+      'no write-set violation was recorded against the declared files'
+    );
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00186 AC2 sequence: an undeclared production file is still rejected after a rejected finish', () => {
+  const root = setupRepo(canonicalExactFilesSpec());
+  try {
+    writeCanonicalExactFiles(root);
+    const { result } = dispatchCanonicalTurbo(root);
+    assert.equal(result, 4);
+    const state = stateManager.findLatestRunState(root);
+    const runId = state.runId;
+    fs.mkdirSync(path.join(root, 'src'), { recursive: true });
+    fs.writeFileSync(path.join(root, 'src', 'rogue.cjs'), '// undeclared work\n', 'utf8');
+    fs.appendFileSync(path.join(root, 'src', 'app.cjs'), '// declared work\n');
+    fs.appendFileSync(path.join(root, 'tests', 'turbo_exact.test.cjs'), '// declared test work\n');
+
+    const rejected = captureLogs(() => sdwRun.cmdTaskFinish({
+      root,
+      runId,
+      taskId: 'task-turbo',
+      evidencePath: writeEvidence(root, runId, canonicalEvidence({
+        filesChanged: ['src/app.cjs', 'tests/turbo_exact.test.cjs', 'src/rogue.cjs'],
+        summary: 'turbo implementation including an undeclared production file'
+      }))
+    }));
+    assert.equal(rejected.result, 1, 'the write-set gate still rejects an undeclared production file');
+    assert.match(rejected.logs.join('\n'), /src\/rogue\.cjs/, 'the rejection names the undeclared file');
+    const after = stateManager.loadRunState(root, runId);
+    assert.equal(after.steps[4].dispatch.activeTaskId, 'task-turbo', 'the rejected task stays dispatched');
+    assert.ok(
+      (after.steps[4].tasks['task-turbo'].writeSetViolations || []).includes('src/rogue.cjs'),
+      'the violation record names the undeclared file'
+    );
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00186 AC3: a turbo spec with no Exact-files declaration resolves and finishes exactly as today', () => {
+  const dagPlanner = require('../skills/sdw-run/scripts/dag_planner.cjs');
+  const root = setupRepo(SMALL_SPEC);
+  try {
+    assert.deepEqual(dagPlanner.extractExactFiles(SMALL_SPEC), [], 'no Exact files are declared');
+    assert.deepEqual(
+      dagPlanner.resolveDeclaredTargetFiles(SMALL_SPEC, { targetRoot: root, slug: 'turbo-demo' }),
+      ['src/app.cjs'],
+      'the no-declaration resolution stays the single AC-prose path'
+    );
+    const { result } = dispatchCanonicalTurbo(root);
+    assert.equal(result, 4);
+    const state = stateManager.findLatestRunState(root);
+    const runId = state.runId;
+    assert.deepEqual(state.dagTasks[0].targetFiles, ['src/app.cjs']);
+    assert.equal(state.steps[3].output.targetFileCount, 1);
+    assert.ok(
+      !Object.prototype.hasOwnProperty.call(state.dagTasks[0], 'declaredTestFiles'),
+      'no declared-test exception is synthesized without a declaration'
+    );
+
+    fs.appendFileSync(path.join(root, 'src', 'app.cjs'), '// turbo work\n');
+    const accepted = captureLogs(() => sdwRun.cmdTaskFinish({
+      root,
+      runId,
+      taskId: 'task-turbo',
+      evidencePath: writeEvidence(root, runId, {
+        taskId: 'task-turbo',
+        status: 'success',
+        acIds: ['AC1', 'AC2', 'AC3'],
+        filesChanged: ['src/app.cjs'],
+        tests: [],
+        summary: 'turbo implementation with no Exact-files declaration',
+        acEvidence: { AC1: 'src/app.cjs', AC2: 'src/app.cjs::work', AC3: 'src/app.cjs:2' }
+      })
+    }));
+    assert.equal(accepted.result, 0, 'today\'s evidence still finishes a spec with no declaration');
+    assert.equal(stateManager.loadRunState(root, runId).steps[4].tasks['task-turbo'].status, 'completed');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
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
- Recorded gate: status passed; scope affected; selected suites ; total tests 164; duration 172507 ms.
- Do not rerun the full test suite. You may run affected or targeted suites only.
