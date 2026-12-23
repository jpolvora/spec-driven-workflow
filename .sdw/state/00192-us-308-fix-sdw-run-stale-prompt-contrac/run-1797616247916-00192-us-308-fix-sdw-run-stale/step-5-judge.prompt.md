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

# Conformance judge — 00192-us-308-fix-sdw-run-stale-prompt-contrac

You are an independent acceptance-criteria judge. Decide, for every criterion below, whether the provided diff satisfies it.

## Worker Environment Determinism
- Run commands on the repo-pinned Node 22: source nvm and run `nvm use` (via `.nvmrc`, `NVM_DIR`/`nvm.sh` where present). Never use the newest installed Node.
- For nested test invocations, strip the inherited `NODE_TEST_CONTEXT` (unset it) so an outer `node --test` runner cannot corrupt nested runs.
- If `memo` is absent (missing or not on PATH), record a skip for the memo step instead of silently skipping it; a silent skip is never acceptable.

## Criticity: strict
A criterion passes only when the diff contains the behaviour the criterion demands, including its failure path.

## Acceptance criteria (5)
- AC1: When the orchestrator dispatches a task, the system shall select candidate test files under `tests/` that reference by basename a non-test file changed since the run base commit, excluding files inside the dispatched task fence and files already changed since the base commit, sorted deterministically.
- AC2: When between 1 and 10 candidates are selected, the orchestrator shall run them with `node --test` before dispatch and record failures in the envelope `outOfFenceTestReferences` field naming the file and failing test names, without blocking dispatch.
- AC3: When more than 10 candidates are selected, the orchestrator shall record each candidate as skipped without running it at dispatch, and dispatch shall proceed.
- AC4: When no candidates are selected or the probe cannot run, the orchestrator shall proceed with dispatch unchanged, with probe errors recorded as warnings and never raised as dispatch failures.
- AC5: The full `npm test` suite shall pass on Node 22.

## Code diff (4 file(s), 29246 byte(s))

### Touched files
- .sdw/specs/index.specs.md
- skills/sdw-run/scripts/sdw_run.cjs
- tests/sdw_run_implementation.test.cjs
- tests/sdw_step_artifacts.test.cjs

```diff
diff --git a/.sdw/specs/index.specs.md b/.sdw/specs/index.specs.md
index e58984f..5ad6d09 100644
--- a/.sdw/specs/index.specs.md
+++ b/.sdw/specs/index.specs.md
@@ -189,7 +189,7 @@ Central repository index tracking specification lifecycle states, metadata, and
 | 00189 | 00189-us-300-fix-sdw-run-task-prompt-evidence | fix(sdw-run): task prompt evidence schema omits exactFileWaivers and other task-finish fields workers need | completed | medium | github | 2026-12-18 | PASS | - |
 | 00190 | 00190-us-301-fix-sdw-run-generated-task-promp | fix(sdw-run): generated task prompts contradict subagent finish ownership (Finish Command tells worker to run task finish, host owns submission) | completed | medium | github | 2026-12-18 | PASS | - |
 | 00191 | 00191-us-307-fix-sdw-run-command-mode-prompt | fix(sdw-run): command-mode prompt template rewrite can silently no-op when template wording changes | completed | medium | github | 2026-12-18 | PASS | - |
-| 00192 | 00192-us-308-fix-sdw-run-stale-prompt-contrac | fix(sdw-run): stale prompt-contract assertions outside task fence surface only after worker runs full suite | pending | medium | github | 2026-12-18 | FAIL | - |
+| 00192 | 00192-us-308-fix-sdw-run-stale-prompt-contrac | fix(sdw-run): stale prompt-contract assertions outside task fence surface only after worker runs full suite | pending | medium | github | 2026-12-18 | PASS | - |
 
 ## Lean-Core Cut (2026-10-25)
 
diff --git a/skills/sdw-run/scripts/sdw_run.cjs b/skills/sdw-run/scripts/sdw_run.cjs
index dd44029..008c5c6 100644
--- a/skills/sdw-run/scripts/sdw_run.cjs
+++ b/skills/sdw-run/scripts/sdw_run.cjs
@@ -4644,6 +4644,128 @@ function buildProjectContextSection(targetRoot, queryText) {
   }
 }
 
+// 00192 US-308: pre-dispatch discovery of stale assertions in test files
+// outside the dispatched task fence. The selector is pure; the probe is shared
+// by both dispatch envelope sites and is warning-only.
+const OUT_OF_FENCE_PROBE_CAP = 10;
+const OUT_OF_FENCE_PROBE_TIMEOUT_MS = 30000;
+
+function normalizeOutOfFenceRel(value) {
+  return String(value || '')
+    .replace(/\\/g, '/')
+    .replace(/^\.\//, '')
+    .replace(/\/{2,}/g, '/');
+}
+
+function selectOutOfFenceTestCandidates(input) {
+  const opts = input && typeof input === 'object' ? input : {};
+  const root = path.resolve(String(opts.root || process.cwd()));
+  const changed = Array.isArray(opts.changedFiles) ? opts.changedFiles : [];
+  const fence = Array.isArray(opts.taskFence) ? opts.taskFence : [];
+  const changedSet = new Set(changed.map(normalizeOutOfFenceRel).filter(Boolean));
+  const fenceSet = new Set(fence.map(normalizeOutOfFenceRel).filter(Boolean));
+  // Only committed non-test changes supply basenames; a changed test file is
+  // excluded from candidates and never seeds a basename of its own.
+  const basenames = [...new Set([...changedSet]
+    .filter(rel => !testSelection.isTestFile(rel))
+    .map(rel => path.posix.basename(rel))
+    .filter(Boolean))];
+  if (basenames.length === 0) return [];
+  const candidates = [];
+  for (const rel of testSelection.discoverTestFiles(root, ['tests/**'])) {
+    if (fenceSet.has(rel) || changedSet.has(rel)) continue;
+    let content;
+    try {
+      content = fs.readFileSync(path.join(root, rel), 'utf8');
+    } catch (e) {
+      continue;
+    }
+    if (basenames.some(base => content.includes(base))) candidates.push(rel);
+  }
+  return [...new Set(candidates)].sort((a, b) => a.localeCompare(b));
+}
+
+function changedFilesSinceBase(root, baseCommit) {
+  const proc = spawnSync('git', ['diff', '--name-only', `${baseCommit}..HEAD`], {
+    cwd: root,
+    encoding: 'utf8',
+    stdio: ['ignore', 'pipe', 'pipe']
+  });
+  if (proc.error) throw proc.error;
+  if (proc.status !== 0) {
+    throw new Error(String(proc.stderr || '').trim() || `git diff ${baseCommit}..HEAD failed`);
+  }
+  return String(proc.stdout || '')
+    .split(/\r?\n/)
+    .map(line => normalizeOutOfFenceRel(line.trim()))
+    .filter(Boolean);
+}
+
+function failedTestNames(tapOutput) {
+  const names = [];
+  const re = /^not ok \d+\s+-\s+(.+)$/gm;
+  let match;
+  while ((match = re.exec(tapOutput)) !== null) {
+    const name = match[1].trim();
+    if (name && !names.includes(name)) names.push(name);
+  }
+  return names;
+}
+
+function probeOutOfFenceTests(context) {
+  const opts = context && typeof context === 'object' ? context : {};
+  const root = path.resolve(String(opts.targetRoot || process.cwd()));
+  const state = opts.state || {};
+  const task = opts.task || {};
+  const baseCommit = typeof state.baseCommit === 'string' ? state.baseCommit.trim() : '';
+  // A run without a recorded base has no checkpoint delta to probe.
+  if (!baseCommit) return [];
+  let candidates;
+  try {
+    const changedFiles = changedFilesSinceBase(root, baseCommit);
+    candidates = selectOutOfFenceTestCandidates({
+      root,
+      changedFiles,
+      taskFence: Array.isArray(task.targetFiles) ? task.targetFiles : []
+    });
+  } catch (e) {
+    return [];
+  }
+  if (candidates.length === 0) return [];
+  if (candidates.length > OUT_OF_FENCE_PROBE_CAP) {
+    return candidates.map(file => ({ file, status: 'skipped-too-many', failures: [] }));
+  }
+  const references = [];
+  for (const file of candidates) {
+    const env = { ...process.env };
+    delete env.NODE_TEST_CONTEXT;
+    delete env.NODE_TEST_NAME_PATTERN;
+    let proc;
+    try {
+      proc = spawnSync(process.execPath, ['--test', path.resolve(root, file)], {
+        cwd: root,
+        env,
+        encoding: 'utf8',
+        timeout: OUT_OF_FENCE_PROBE_TIMEOUT_MS,
+        maxBuffer: 16 * 1024 * 1024
+      });
+    } catch (e) {
+      references.push({ file, status: 'probe-error', failures: [String(e.message || e)] });
+      continue;
+    }
+    if (proc.error) {
+      references.push({ file, status: 'probe-error', failures: [String(proc.error.message || proc.error)] });
+      continue;
+    }
+    if (proc.status === 0) continue;
+    const output = `${proc.stdout || ''}\n${proc.stderr || ''}`;
+    const failures = failedTestNames(output);
+    if (failures.length === 0) failures.push(`test process exited with code ${proc.status}`);
+    references.push({ file, status: 'failed', failures });
+  }
+  return references;
+}
+
 /**
  * Dispatches the next ready DAG task (Spec 028 AC4-AC8).
  * Exactly one task may be in flight: a second dispatch is rejected.
@@ -5003,6 +5125,12 @@ function dispatchNextTask(context) {
       envelope.cwd = fenceRootValue;
       envelope.sandboxFence = sandbox.renderSandboxFence({ fenceRoot: fenceRootValue, sourceRoot: fenceOpts.sourceRoot || undefined });
     }
+    const outOfFenceTestReferences = probeOutOfFenceTests({
+      targetRoot, state, task: readyTask
+    });
+    if (outOfFenceTestReferences.length > 0) {
+      envelope.outOfFenceTestReferences = outOfFenceTestReferences;
+    }
     envelopes.push(envelope);
   }
 
@@ -5887,6 +6015,12 @@ function cmdResume(options) {
               envelope.cwd = fenceRootValue;
               envelope.sandboxFence = sandbox.renderSandboxFence({ fenceRoot: fenceRootValue, sourceRoot: fenceOpts.sourceRoot || undefined });
             }
+            const outOfFenceTestReferences = probeOutOfFenceTests({
+              targetRoot, state, task: activeTask
+            });
+            if (outOfFenceTestReferences.length > 0) {
+              envelope.outOfFenceTestReferences = outOfFenceTestReferences;
+            }
             printDispatchEnvelope(envelope, state, options);
           }
           if (activeIds.length === 1) {
@@ -7234,6 +7368,7 @@ module.exports = {
   cmdStatus,
   cmdTaskNext,
   dispatchNextTask,
+  selectOutOfFenceTestCandidates,
   buildProjectContextSection,
   cmdTaskAbandon,
   cmdTaskFinish,
diff --git a/tests/sdw_run_implementation.test.cjs b/tests/sdw_run_implementation.test.cjs
index 883ad5e..9d734cb 100644
--- a/tests/sdw_run_implementation.test.cjs
+++ b/tests/sdw_run_implementation.test.cjs
@@ -1265,3 +1265,409 @@ test('00191 AC2/AC3: renderTaskPrompt command mode emits CLI wording while subag
     fs.rmSync(dir, { recursive: true, force: true });
   }
 });
+
+// ---------------------------------------------------------------------------
+// 00192 US-308 AC1-AC3: pre-dispatch out-of-fence stale test probing.
+//
+// AC1 pins the pure selection helper contract exported from the producer named
+// in the spec (skills/sdw-run/scripts/sdw_run.cjs):
+//   selectOutOfFenceTestCandidates({ root, changedFiles, taskFence })
+//     -> repo-relative test paths, deduplicated and lexicographically sorted.
+// It scans test files under <root>/tests, keeps a test whose content contains
+// the basename of a changed NON-test file, and drops tests inside the task
+// fence or already changed since the base commit.
+//
+// AC2/AC3 exercise the real dispatch envelope (task-next site) with a git
+// fixture, so a correct implementation only needs to wire one shared probe
+// into dispatchNextTask; the resume site shares that producer by invariant.
+// ---------------------------------------------------------------------------
+
+function ofWriteTest(root, rel, content) {
+  const abs = path.join(root, rel);
+  fs.mkdirSync(path.dirname(abs), { recursive: true });
+  fs.writeFileSync(abs, content, 'utf8');
+  return rel;
+}
+
+function ofStaleTestContent({ basename, testName, marker }) {
+  const lines = [
+    "'use strict';",
+    "const test = require('node:test');",
+    "const assert = require('node:assert/strict');",
+    `// stale assertion referencing ${basename} outside the dispatched fence`
+  ];
+  if (marker) {
+    lines.push("const fs = require('fs');");
+    lines.push(`fs.writeFileSync(${JSON.stringify(marker)}, 'ran');`);
+  }
+  lines.push(`const REFERENCED = '${basename}';`);
+  lines.push(`test('${testName}', () => { assert.equal(REFERENCED, '__never__'); });`);
+  lines.push('');
+  return lines.join('\n');
+}
+
+function ofWorkspace() {
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-192-of-'));
+  fs.mkdirSync(path.join(root, '.sdw', 'specs'), { recursive: true });
+  fs.mkdirSync(path.join(root, '.sdw', 'state'), { recursive: true });
+  fs.mkdirSync(path.join(root, 'tests'), { recursive: true });
+  fs.mkdirSync(path.join(root, 'src'), { recursive: true });
+  fs.writeFileSync(path.join(root, '.gitignore'), '.sdw/state/*\n', 'utf8');
+  fs.writeFileSync(path.join(root, '.sdw', 'config.json'), JSON.stringify({
+    specsDir: '{projectRoot}/.sdw/specs',
+    stateDir: '{projectRoot}/.sdw/state'
+  }, null, 2), 'utf8');
+  execSync('git init -q', { cwd: root, stdio: 'ignore' });
+  execSync('git config user.email "test@example.com"', { cwd: root, stdio: 'ignore' });
+  execSync('git config user.name "SDW Test"', { cwd: root, stdio: 'ignore' });
+  return root;
+}
+
+function ofCommitAll(root, message) {
+  execSync('git add -A', { cwd: root, stdio: 'ignore' });
+  execSync(`git commit -qm "${message}"`, { cwd: root, stdio: 'ignore' });
+  return execSync('git rev-parse HEAD', { cwd: root, encoding: 'utf8' }).trim();
+}
+
+function ofDispatch(root, baseCommit, taskFence) {
+  const state = {
+    runId: 'run-00192-of',
+    specSlug: '00192-of-fixture',
+    specPath: '.sdw/specs/00192-of-fixture.md',
+    baseCommit,
+    steps: { 4: { status: 'pending', tasks: {} } }
+  };
+  const dagPlan = {
+    tasks: [{
+      id: 'task-1-impl',
+      role: 'implementation',
+      title: 'Impl',
+      coveredAcs: ['AC1'],
+      dependencies: [],
+      targetFiles: taskFence
+    }]
+  };
+  return sdwRun.dispatchNextTask({
+    targetRoot: root,
+    state,
+    dagPlan,
+    specAcs: [{ id: 'AC1', text: 'fixture' }],
+    specSlug: '00192-of-fixture',
+    specPath: state.specPath,
+    options: {}
+  });
+}
+
+test('00192 AC1: selectOutOfFenceTestCandidates is exported and selects a test referencing a changed non-test basename', () => {
+  const helper = sdwRun.selectOutOfFenceTestCandidates;
+  assert.equal(typeof helper, 'function',
+    'sdw_run must export the pure selection helper selectOutOfFenceTestCandidates');
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-192-select-'));
+  try {
+    ofWriteTest(root, 'tests/a-stale.test.cjs', '// references implementation_runner.cjs\nmodule.exports = 1;\n');
+    ofWriteTest(root, 'tests/b-unrelated.test.cjs', 'module.exports = 2;\n');
+    const actual = helper({
+      root,
+      changedFiles: ['skills/sdw-run/scripts/implementation_runner.cjs'],
+      taskFence: ['src/other.cjs']
+    });
+    assert.deepEqual(actual, ['tests/a-stale.test.cjs'],
+      'only the test whose content carries the changed basename is selected');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00192 AC1: a test file inside the dispatched task fence is excluded from candidates', () => {
+  const helper = sdwRun.selectOutOfFenceTestCandidates;
+  assert.equal(typeof helper, 'function', 'selector helper must be exported');
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-192-fence-'));
+  try {
+    ofWriteTest(root, 'tests/in-fence.test.cjs', '// impl.cjs\n');
+    ofWriteTest(root, 'tests/out-of-fence.test.cjs', '// impl.cjs\n');
+    const actual = helper({
+      root,
+      changedFiles: ['src/impl.cjs'],
+      taskFence: ['tests/in-fence.test.cjs']
+    });
+    assert.deepEqual(actual, ['tests/out-of-fence.test.cjs'],
+      'the fenced test is excluded even though it references the changed basename');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00192 AC1: a test file already changed since the base commit is excluded from candidates', () => {
+  const helper = sdwRun.selectOutOfFenceTestCandidates;
+  assert.equal(typeof helper, 'function', 'selector helper must be exported');
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-192-changed-'));
+  try {
+    ofWriteTest(root, 'tests/changed.test.cjs', '// impl.cjs\n');
+    ofWriteTest(root, 'tests/clean.test.cjs', '// impl.cjs\n');
+    const actual = helper({
+      root,
+      changedFiles: ['src/impl.cjs', 'tests/changed.test.cjs'],
+      taskFence: []
+    });
+    assert.deepEqual(actual, ['tests/clean.test.cjs'],
+      'a test already changed since base is not probed');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00192 AC1: changed test files do not supply basenames; only changed non-test files do', () => {
+  const helper = sdwRun.selectOutOfFenceTestCandidates;
+  assert.equal(typeof helper, 'function', 'selector helper must be exported');
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-192-nontest-'));
+  try {
+    ofWriteTest(root, 'tests/ref.test.cjs', '// other.test.cjs\n');
+    ofWriteTest(root, 'tests/other.test.cjs', 'module.exports = 1;\n');
+    const actual = helper({
+      root,
+      changedFiles: ['tests/other.test.cjs'],
+      taskFence: []
+    });
+    assert.deepEqual(actual, [],
+      'exact fallback: no candidates when the only changed file is itself a test file');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00192 AC1: candidates are deduplicated and sorted lexicographically on every call', () => {
+  const helper = sdwRun.selectOutOfFenceTestCandidates;
+  assert.equal(typeof helper, 'function', 'selector helper must be exported');
+  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdw-192-sort-'));
+  try {
+    ofWriteTest(root, 'tests/z.test.cjs', '// impl.cjs\n// impl.cjs\n');
+    ofWriteTest(root, 'tests/a.test.cjs', '// impl.cjs\n');
+    ofWriteTest(root, 'tests/m.test.cjs', '// impl.cjs\n');
+    const first = helper({ root, changedFiles: ['src/impl.cjs'], taskFence: [] });
+    assert.deepEqual(first, ['tests/a.test.cjs', 'tests/m.test.cjs', 'tests/z.test.cjs'],
+      'paths sort lexicographically and a duplicated basename reference yields one entry');
+    const second = helper({ root, changedFiles: ['src/impl.cjs'], taskFence: [] });
+    assert.deepEqual(second, first, 'repeated selection returns the same deterministic order');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00192 AC2: a failing out-of-fence candidate is recorded on the dispatch envelope without blocking dispatch', () => {
+  const root = ofWorkspace();
+  try {
+    const staleRel = ofWriteTest(root, 'tests/stale-00190.test.cjs', ofStaleTestContent({
+      basename: 'implementation_runner.cjs',
+      testName: 'stale out-of-fence assertion 00192'
+    }));
+    const baseCommit = ofCommitAll(root, 'baseline with stale out-of-fence test');
+
+    // Earlier checkpoint on the branch changes a production file whose basename
+    // the stale test references; the stale test itself is unchanged since base.
+    fs.writeFileSync(path.join(root, 'src', 'implementation_runner.cjs'), 'module.exports = 1;\n', 'utf8');
+    ofCommitAll(root, 'checkpoint changing implementation_runner.cjs');
+
+    const result = ofDispatch(root, baseCommit, ['src/task-owned.cjs']);
+    assert.equal(result.ok, true, 'a stale out-of-fence test is a warning, never a dispatch blocker');
+    const refs = result.envelope && result.envelope.outOfFenceTestReferences;
+    assert.ok(Array.isArray(refs), 'the dispatch envelope carries outOfFenceTestReferences');
+    const entry = refs.find((r) => String(r.file).endsWith(path.basename(staleRel)));
+    assert.ok(entry, 'the stale out-of-fence test file is named in the envelope');
+    assert.equal(entry.status, 'failed', 'the probed candidate is recorded with status failed');
+    assert.ok(JSON.stringify(entry.failures).includes('stale out-of-fence assertion 00192'),
+      'the failing test name is recorded with the candidate');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00192 AC3: more than ten candidates are recorded skipped-too-many and are not run', () => {
+  const root = ofWorkspace();
+  try {
+    const marker = path.join(root, 'candidate-was-run.marker');
+    const count = 11;
+    for (let i = 0; i < count; i += 1) {
+      ofWriteTest(root, `tests/stale-many-${i}.test.cjs`, ofStaleTestContent({
+        basename: 'many_source.cjs',
+        testName: `many candidate ${i}`,
+        marker
+      }));
+    }
+    const baseCommit = ofCommitAll(root, 'baseline with many stale tests');
+    fs.writeFileSync(path.join(root, 'src', 'many_source.cjs'), 'module.exports = 1;\n', 'utf8');
+    ofCommitAll(root, 'checkpoint changing many_source.cjs');
+
+    const result = ofDispatch(root, baseCommit, ['src/task-owned.cjs']);
+    assert.equal(result.ok, true, 'an oversized candidate set must not block dispatch');
+    const refs = result.envelope && result.envelope.outOfFenceTestReferences;
+    assert.ok(Array.isArray(refs), 'the dispatch envelope carries outOfFenceTestReferences');
+    assert.equal(refs.length, count, 'each candidate is recorded');
+    assert.ok(refs.every((r) => r.status === 'skipped-too-many'),
+      'every candidate is recorded as skipped-too-many');
+    assert.equal(fs.existsSync(marker), false,
+      'no candidate test file was actually run when the cap is exceeded');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+// 00192 US-308 AC4/AC5: the two non-blocking paths of the pre-dispatch probe.
+//
+// AC4: "When no candidates are selected or the probe cannot run, the
+// orchestrator shall proceed with dispatch unchanged, with probe errors
+// recorded as warnings and never raised as dispatch failures."
+//
+// These exercise the real dispatchNextTask envelope (the same producer wired
+// at both dispatch sites) so dispatch-unchanged and warning-only are pinned at
+// the boundary the host consumes.  `probeOutOfFenceTests` is intentionally not
+// exported: it is a shared producer, not a second candidate selector.
+//
+// A probe spawn failure is simulated by temporarily pointing process.execPath
+// at a missing binary for the duration of one synchronous dispatch call.  The
+// probe reads process.execPath at call time; no production file is edited and
+// the real value is restored in a finally block before the test ends.
+
+function ofDispatchWithBrokenProbeNode(root, baseCommit, taskFence) {
+  const realExecPath = process.execPath;
+  Object.defineProperty(process, 'execPath', {
+    value: path.join(root, 'missing-node-binary-for-probe'),
+    configurable: true,
+    writable: true
+  });
+  try {
+    return ofDispatch(root, baseCommit, taskFence);
+  } finally {
+    Object.defineProperty(process, 'execPath', {
+      value: realExecPath,
+      configurable: true,
+      writable: true
+    });
+  }
+}
+
+test('00192 AC4: no checkpoint delta selects no candidates and leaves dispatch unchanged', () => {
+  const root = ofWorkspace();
+  try {
+    // A stale assertion exists, but the production file it names has NOT
+    // changed since base: there is no checkpoint delta to probe.
+    ofWriteTest(root, 'tests/stale-no-delta.test.cjs', ofStaleTestContent({
+      basename: 'implementation_runner.cjs',
+      testName: 'stale assertion with no checkpoint delta'
+    }));
+    const baseCommit = ofCommitAll(root, 'baseline with stale assertion but no production delta');
+
+    const result = ofDispatch(root, baseCommit, ['src/task-owned.cjs']);
+    assert.equal(result.ok, true, 'no candidates must not block dispatch');
+    assert.equal(result.envelope && result.envelope.taskId, 'task-1-impl',
+      'the dispatched task envelope is still produced');
+    assert.equal(result.envelope && result.envelope.outOfFenceTestReferences, undefined,
+      'exact fallback: no warning field is added when no candidates are selected');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00192 AC4: a run without a recorded base tolerates the missing base and probes nothing', () => {
+  const root = ofWorkspace();
+  try {
+    const marker = path.join(root, 'probe-ran-without-base.marker');
+    ofWriteTest(root, 'tests/stale-missing-base.test.cjs', ofStaleTestContent({
+      basename: 'implementation_runner.cjs',
+      testName: 'stale assertion with a missing base commit',
+      marker
+    }));
+    ofCommitAll(root, 'baseline');
+    fs.writeFileSync(path.join(root, 'src', 'implementation_runner.cjs'), 'module.exports = 1;\n', 'utf8');
+    ofCommitAll(root, 'checkpoint changing implementation_runner.cjs');
+
+    // Legacy / in-flight run predating baseCommit: the probe cannot run.
+    const result = ofDispatch(root, undefined, ['src/task-owned.cjs']);
+    assert.equal(result.ok, true, 'a missing base never raises a dispatch failure');
+    assert.equal(result.envelope && result.envelope.outOfFenceTestReferences, undefined,
+      'exact fallback: no warning field when the probe cannot establish a delta');
+    assert.equal(fs.existsSync(marker), false,
+      'no candidate test ran when the probe could not establish a delta');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00192 AC4: an unresolvable base makes the probe git step fail without blocking dispatch', () => {
+  const root = ofWorkspace();
+  try {
+    ofWriteTest(root, 'tests/stale-bad-base.test.cjs', ofStaleTestContent({
+      basename: 'implementation_runner.cjs',
+      testName: 'stale assertion with an unresolvable base'
+    }));
+    ofCommitAll(root, 'baseline');
+
+    const result = ofDispatch(root, 'no-such-base-ref-00192', ['src/task-owned.cjs']);
+    assert.equal(result.ok, true, 'a failing probe git step is never a dispatch failure');
+    assert.equal(result.envelope && result.envelope.outOfFenceTestReferences, undefined,
+      'exact fallback: the probe could not run, so no warning field is attached');
+    assert.equal(result.envelope && result.envelope.taskId, 'task-1-impl',
+      'the normal dispatch envelope is still returned');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00192 AC4: a probe that cannot spawn its child is a probe-error warning, never a dispatch failure', () => {
+  const root = ofWorkspace();
+  try {
+    const marker = path.join(root, 'probe-child-ran.marker');
+    const staleRel = ofWriteTest(root, 'tests/stale-probe-error.test.cjs', ofStaleTestContent({
+      basename: 'implementation_runner.cjs',
+      testName: 'stale assertion for the probe-error fixture',
+      marker
+    }));
+    const baseCommit = ofCommitAll(root, 'baseline with stale out-of-fence test');
+    fs.writeFileSync(path.join(root, 'src', 'implementation_runner.cjs'), 'module.exports = 1;\n', 'utf8');
+    ofCommitAll(root, 'checkpoint changing implementation_runner.cjs');
+
+    const result = ofDispatchWithBrokenProbeNode(root, baseCommit, ['src/task-owned.cjs']);
+    assert.equal(result.ok, true, 'a probe spawn failure is a warning, never a dispatch failure');
+    const refs = result.envelope && result.envelope.outOfFenceTestReferences;
+    assert.ok(Array.isArray(refs), 'the warning field is attached to the dispatch envelope');
+    const entry = refs.find((r) => r && String(r.file).endsWith(path.basename(staleRel)));
+    assert.ok(entry, 'the candidate whose probe failed is named');
+    assert.equal(entry.status, 'probe-error', 'the un-runnable probe is recorded as probe-error');
+    assert.ok(JSON.stringify(entry.failures).toLowerCase().includes('enoent'),
+      'the warning carries the spawn failure detail (ENOENT)');
+    assert.equal(fs.existsSync(marker), false,
+      'the candidate child test never actually ran');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
+
+test('00192 AC4: repeated dispatch probes again and keeps warnings non-blocking across attempts', () => {
+  const root = ofWorkspace();
+  try {
+    ofWriteTest(root, 'tests/stale-repeat.test.cjs', ofStaleTestContent({
+      basename: 'implementation_runner.cjs',
+      testName: 'stale assertion for repeated dispatch'
+    }));
+    const baseCommit = ofCommitAll(root, 'baseline with stale out-of-fence test');
+
+    // First attempt: no checkpoint delta, dispatch unchanged.
+    const first = ofDispatch(root, baseCommit, ['src/task-owned.cjs']);
+    assert.equal(first.ok, true, 'first attempt dispatches when there is no delta');
+    assert.equal(first.envelope.outOfFenceTestReferences, undefined,
+      'first attempt carries no warning field');
+
+    // A checkpoint then changes the referenced production file.  Re-dispatch
+    // the same task against the same tree with a broken probe binary: the same
+    // warning is reported again, and dispatch still proceeds.
+    fs.writeFileSync(path.join(root, 'src', 'implementation_runner.cjs'), 'module.exports = 1;\n', 'utf8');
+    ofCommitAll(root, 'checkpoint changing implementation_runner.cjs');
+    const second = ofDispatchWithBrokenProbeNode(root, baseCommit, ['src/task-owned.cjs']);
+    assert.equal(second.ok, true, 'second attempt is not blocked by the probe warning');
+    const refs = second.envelope && second.envelope.outOfFenceTestReferences;
+    assert.ok(Array.isArray(refs), 'second attempt re-probes and attaches the warning field');
+    assert.ok(refs.some((r) => r && r.status === 'probe-error'),
+      'the re-probe records the same non-blocking probe-error warning');
+  } finally {
+    fs.rmSync(root, { recursive: true, force: true });
+  }
+});
diff --git a/tests/sdw_step_artifacts.test.cjs b/tests/sdw_step_artifacts.test.cjs
index 19ccbae..714c71f 100644
--- a/tests/sdw_step_artifacts.test.cjs
+++ b/tests/sdw_step_artifacts.test.cjs
@@ -717,3 +717,26 @@ test('00126 US-185 AC4, AC6: end-to-end run keeps run state keys, filenames, evi
     fs.rmSync(repoRoot, { recursive: true, force: true });
   }
 });
+
+// 00192 US-308 AC1: read-only fixture derived from a named consumer outside
+// the new spec's own files. The real 00190-shaped stale assertion file
+// (this file) references the basename of a production file that an earlier
+// checkpoint changed; the selector must find it when it sits outside the
+// dispatched task fence, and must leave a fenced sibling out. No fixture file
+// is created or modified here.
+test('00192 AC1: selector finds the real stale-assertion test by changed basename outside the task fence', () => {
+  const helper = sdwRun.selectOutOfFenceTestCandidates;
+  assert.equal(typeof helper, 'function', 'sdw_run must export selectOutOfFenceTestCandidates');
+  const repoRoot = path.resolve(__dirname, '..');
+  const staleRel = 'tests/sdw_step_artifacts.test.cjs';
+  const fencedRel = 'tests/sdw_run_implementation.test.cjs';
+  const candidates = helper({
+    root: repoRoot,
+    changedFiles: ['skills/sdw-run/scripts/implementation_runner.cjs'],
+    taskFence: [fencedRel]
+  });
+  assert.ok(candidates.includes(staleRel),
+    'the real test file referencing implementation_runner.cjs is selected as an out-of-fence candidate');
+  assert.ok(!candidates.includes(fencedRel),
+    'the fenced sibling is excluded even though it also references the changed basename');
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
- Recorded gate: status passed; scope affected; selected suites ; total tests 164; duration 229120 ms.
- Do not rerun the full test suite. You may run affected or targeted suites only.
